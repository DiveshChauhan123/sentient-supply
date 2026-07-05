#[cfg(test)]
mod tests {
    use crate::cargo_nft::{CargoNFTInitArgs, CargoNFTHostRef};
    use crate::{CargoEscrowHostRef, CargoEscrowInitArgs};
    use odra::casper_types::U512;
    use odra::host::{Deployer, HostRef};
    use odra::prelude::string::ToString;

    #[test]
    fn test_initialization() {
        let test_env = odra_test::env();
        let importer = test_env.get_account(0);
        let carrier = test_env.get_account(1);
        let agent = test_env.get_account(2);

        let escrow_amount = U512::from(10_000);
        let collateral_amount = U512::from(2_000);

        let init_args = CargoEscrowInitArgs {
            importer,
            carrier,
            agent,
            escrow_amount,
            collateral_amount,
            total_milestones: 3,
        };
        let contract = CargoEscrowHostRef::deploy(&test_env, init_args);

        assert_eq!(contract.get_status(), 0); // Created
        assert_eq!(contract.get_milestone_count(), 0);
        assert!(!contract.is_fully_funded());
    }

    #[test]
    fn test_funding_and_transit() {
        let test_env = odra_test::env();
        let importer = test_env.get_account(0);
        let carrier = test_env.get_account(1);
        let agent = test_env.get_account(2);

        let escrow_amount = U512::from(10_000);
        let collateral_amount = U512::from(2_000);

        let init_args = CargoEscrowInitArgs {
            importer,
            carrier,
            agent,
            escrow_amount,
            collateral_amount,
            total_milestones: 3,
        };
        let mut contract = CargoEscrowHostRef::deploy(&test_env, init_args);

        // Importer deposits escrow
        test_env.set_caller(importer);
        contract.with_tokens(escrow_amount).deposit_escrow();

        // Carrier deposits collateral
        test_env.set_caller(carrier);
        contract.with_tokens(collateral_amount).deposit_collateral();

        assert!(contract.is_fully_funded());
        assert_eq!(contract.get_status(), 1); // Transit
    }

    #[test]
    fn test_milestone_verification_and_success() {
        let test_env = odra_test::env();
        let importer = test_env.get_account(0);
        let carrier = test_env.get_account(1);
        let agent = test_env.get_account(2);

        let escrow_amount = U512::from(10_000);
        let collateral_amount = U512::from(2_000);

        let init_args = CargoEscrowInitArgs {
            importer,
            carrier,
            agent,
            escrow_amount,
            collateral_amount,
            total_milestones: 2, // Total 2 milestones
        };
        let mut contract = CargoEscrowHostRef::deploy(&test_env, init_args);

        // Fund
        test_env.set_caller(importer);
        contract.with_tokens(escrow_amount).deposit_escrow();
        test_env.set_caller(carrier);
        contract.with_tokens(collateral_amount).deposit_collateral();

        // Verify milestone 1
        test_env.set_caller(agent);
        contract.verify_milestone(1);
        assert_eq!(contract.get_milestone_count(), 1);

        // Verify milestone 2 (completes shipment)
        contract.verify_milestone(2);
        assert_eq!(contract.get_status(), 2); // Completed
    }

    #[test]
    fn test_breach_handling() {
        let test_env = odra_test::env();
        let importer = test_env.get_account(0);
        let carrier = test_env.get_account(1);
        let agent = test_env.get_account(2);

        let escrow_amount = U512::from(10_000);
        let collateral_amount = U512::from(2_000);

        let init_args = CargoEscrowInitArgs {
            importer,
            carrier,
            agent,
            escrow_amount,
            collateral_amount,
            total_milestones: 3,
        };
        let mut contract = CargoEscrowHostRef::deploy(&test_env, init_args);

        // Fund
        test_env.set_caller(importer);
        contract.with_tokens(escrow_amount).deposit_escrow();
        test_env.set_caller(carrier);
        contract.with_tokens(collateral_amount).deposit_collateral();

        // Trigger breach
        test_env.set_caller(agent);
        contract.flag_breach("Cold chain temperature limit exceeded".to_string());
        assert_eq!(contract.get_status(), 3); // Breached
    }
}
