#[cfg(test)]
mod tests {
    use super::*;
    use odra::test_env;

    #[test]
    fn test_initialization() {
        // Initialize mock test environment
        let importer = test_env::get_account(0);
        let carrier = test_env::get_account(1);
        let agent = test_env::get_account(2);

        let escrow_amount = U512::from(10_000);
        let collateral_amount = U512::from(2_000);

        // Deploy contract
        let mut contract = CargoEscrowDeployer::init(
            importer,
            carrier,
            agent,
            escrow_amount,
            collateral_amount,
            3
        );

        assert_eq!(contract.get_status(), 0); // Created
        assert_eq!(contract.get_milestone_count(), 0);
        assert!(!contract.is_fully_funded());
    }

    #[test]
    fn test_funding_and_transit() {
        let importer = test_env::get_account(0);
        let carrier = test_env::get_account(1);
        let agent = test_env::get_account(2);

        let escrow_amount = U512::from(10_000);
        let collateral_amount = U512::from(2_000);

        let mut contract = CargoEscrowDeployer::init(
            importer,
            carrier,
            agent,
            escrow_amount,
            collateral_amount,
            3
        );

        // Importer deposits escrow
        test_env::set_caller(importer);
        contract.with_tokens(escrow_amount).deposit_escrow();

        // Carrier deposits collateral
        test_env::set_caller(carrier);
        contract.with_tokens(collateral_amount).deposit_collateral();

        assert!(contract.is_fully_funded());
        assert_eq!(contract.get_status(), 1); // Transit
    }

    #[test]
    fn test_milestone_verification_and_success() {
        let importer = test_env::get_account(0);
        let carrier = test_env::get_account(1);
        let agent = test_env::get_account(2);

        let escrow_amount = U512::from(10_000);
        let collateral_amount = U512::from(2_000);

        let mut contract = CargoEscrowDeployer::init(
            importer,
            carrier,
            agent,
            escrow_amount,
            collateral_amount,
            2 // Total 2 milestones
        );

        // Fund
        test_env::set_caller(importer);
        contract.with_tokens(escrow_amount).deposit_escrow();
        test_env::set_caller(carrier);
        contract.with_tokens(collateral_amount).deposit_collateral();

        // Verify milestone 1
        test_env::set_caller(agent);
        contract.verify_milestone(1);
        assert_eq!(contract.get_milestone_count(), 1);

        // Verify milestone 2 (completes shipment)
        contract.verify_milestone(2);
        assert_eq!(contract.get_status(), 2); // Completed
    }

    #[test]
    fn test_breach_handling() {
        let importer = test_env::get_account(0);
        let carrier = test_env::get_account(1);
        let agent = test_env::get_account(2);

        let escrow_amount = U512::from(10_000);
        let collateral_amount = U512::from(2_000);

        let mut contract = CargoEscrowDeployer::init(
            importer,
            carrier,
            agent,
            escrow_amount,
            collateral_amount,
            3
        );

        // Fund
        test_env::set_caller(importer);
        contract.with_tokens(escrow_amount).deposit_escrow();
        test_env::set_caller(carrier);
        contract.with_tokens(collateral_amount).deposit_collateral();

        // Trigger breach
        test_env::set_caller(agent);
        contract.flag_breach("Cold chain temperature limit exceeded".to_string());
        assert_eq!(contract.get_status(), 3); // Breached
    }
}
