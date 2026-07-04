pub mod cargo_nft;
pub mod tests;

use odra::prelude::*;
use odra::Address;
use odra::types::U512;

/// Status of the Cargo shipment
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum ShipmentStatus {
    Created = 0,
    Transit = 1,
    Completed = 2,
    Breached = 3,
}

impl From<u8> for ShipmentStatus {
    fn from(value: u8) -> Self {
        match value {
            0 => ShipmentStatus::Created,
            1 => ShipmentStatus::Transit,
            2 => ShipmentStatus::Completed,
            3 => ShipmentStatus::Breached,
            _ => ShipmentStatus::Created,
        }
    }
}

#[odra::module]
pub struct CargoEscrow {
    importer: Var<Address>,
    carrier: Var<Address>,
    agent: Var<Address>,
    escrow_amount: Var<U512>,
    collateral_amount: Var<U512>,
    is_funded: Var<bool>,
    is_collateral_deposited: Var<bool>,
    status: Var<u8>,
    milestone_count: Var<u32>,
    total_milestones: Var<u32>,
}

#[odra::module]
impl CargoEscrow {
    #[odra(init)]
    pub fn init(
        &mut self,
        importer: Address,
        carrier: Address,
        agent: Address,
        escrow_amount: U512,
        collateral_amount: U512,
        total_milestones: u32,
    ) {
        self.importer.set(importer);
        self.carrier.set(carrier);
        self.agent.set(agent);
        self.escrow_amount.set(escrow_amount);
        self.collateral_amount.set(collateral_amount);
        self.is_funded.set(false);
        self.is_collateral_deposited.set(false);
        self.status.set(ShipmentStatus::Created as u8);
        self.milestone_count.set(0);
        self.total_milestones.set(total_milestones);
    }

    /// Importer deposits the cargo price into the escrow contract
    pub fn deposit_escrow(&mut self) {
        let caller = odra::contract_env::caller();
        assert_eq!(caller, self.importer.get().unwrap(), "Only importer can deposit escrow");
        
        let attached_value = odra::contract_env::attached_value();
        assert_eq!(
            attached_value,
            self.escrow_amount.get().unwrap(),
            "Incorrect escrow amount deposited"
        );

        self.is_funded.set(true);
        self.update_transit_status();
    }

    /// Carrier deposits safety collateral into the contract
    pub fn deposit_collateral(&mut self) {
        let caller = odra::contract_env::caller();
        assert_eq!(caller, self.carrier.get().unwrap(), "Only carrier can deposit collateral");

        let attached_value = odra::contract_env::attached_value();
        assert_eq!(
            attached_value,
            self.collateral_amount.get().unwrap(),
            "Incorrect collateral amount deposited"
        );

        self.is_collateral_deposited.set(true);
        self.update_transit_status();
    }

    /// Evaluated by the Cargo Agent when a milestone checkpoint is successfully verified
    pub fn verify_milestone(&mut self, milestone_id: u32) {
        let caller = odra::contract_env::caller();
        assert_eq!(caller, self.agent.get().unwrap(), "Only delegated Cargo Agent can verify milestones");
        assert_eq!(self.status.get().unwrap(), ShipmentStatus::Transit as u8, "Shipment is not in transit");

        let next_milestone = self.milestone_count.get().unwrap() + 1;
        assert_eq!(milestone_id, next_milestone, "Invalid milestone sequence");

        self.milestone_count.set(next_milestone);

        // If all milestones are verified, complete the shipment and trigger payout
        if next_milestone == self.total_milestones.get().unwrap() {
            self.status.set(ShipmentStatus::Completed as u8);
            self.payout_success();
        }
    }

    /// Triggered by the Cargo Agent if environmental compliance is violated (e.g. cold chain breach)
    pub fn flag_breach(&mut self, reason: String) {
        let caller = odra::contract_env::caller();
        assert_eq!(caller, self.agent.get().unwrap(), "Only delegated Cargo Agent can flag breaches");
        assert_eq!(self.status.get().unwrap(), ShipmentStatus::Transit as u8, "Shipment is not in transit");

        self.status.set(ShipmentStatus::Breached as u8);
        self.payout_breach(reason);
    }

    // Helper: transition status to Transit once both parties fund the contract
    fn update_transit_status(&mut self) {
        if self.is_funded.get().unwrap_or(false) && self.is_collateral_deposited.get().unwrap_or(false) {
            self.status.set(ShipmentStatus::Transit as u8);
        }
    }

    // Payout logic on success: Release escrow + return collateral to carrier
    fn payout_success(&mut self) {
        let carrier = self.carrier.get().unwrap();
        let total_payout = self.escrow_amount.get().unwrap() + self.collateral_amount.get().unwrap();
        
        // Transfer all contract funds to the carrier
        odra::contract_env::transfer_tokens(&carrier, &total_payout);
    }

    // Payout logic on breach: Slash carrier collateral, refund importer
    fn payout_breach(&mut self, _reason: String) {
        let importer = self.importer.get().unwrap();
        let carrier = self.carrier.get().unwrap();

        let escrow = self.escrow_amount.get().unwrap();
        let collateral = self.collateral_amount.get().unwrap();

        // 50% of carrier collateral is slashed and sent to importer as compensation
        let slash_amount = collateral / U512::from(2);
        let refund_to_importer = escrow + slash_amount;
        let return_to_carrier = collateral - slash_amount;

        // Execute transfers
        odra::contract_env::transfer_tokens(&importer, &refund_to_importer);
        odra::contract_env::transfer_tokens(&carrier, &return_to_carrier);
    }

    // Read-only getters
    pub fn get_status(&self) -> u8 {
        self.status.get().unwrap_or(ShipmentStatus::Created as u8)
    }

    pub fn get_milestone_count(&self) -> u32 {
        self.milestone_count.get().unwrap_or(0)
    }

    pub fn is_fully_funded(&self) -> bool {
        self.is_funded.get().unwrap_or(false) && self.is_collateral_deposited.get().unwrap_or(false)
    }
}
