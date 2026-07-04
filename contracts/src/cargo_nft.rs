use odra::prelude::*;
use odra::Address;

#[odra::module]
pub struct CargoNFT {
    name: Var<String>,
    symbol: Var<String>,
    owner: Var<Address>,
    token_owners: Mapping<u64, Address>,
    token_metadata: Mapping<u64, String>, // Storing IPFS hashes of quality logs/metadata
    total_supply: Var<u64>,
}

#[odra::module]
impl CargoNFT {
    #[odra(init)]
    pub fn init(&mut self, name: String, symbol: String) {
        self.name.set(name);
        self.symbol.set(symbol);
        self.owner.set(odra::contract_env::caller());
        self.total_supply.set(0);
    }

    /// Mints a new Cargo Invoice NFT representing a completed/breached shipment
    pub fn mint(&mut self, to: Address, metadata_ipfs: String) -> u64 {
        let caller = odra::contract_env::caller();
        // For security, only the contract owner or delegated authority can mint invoices
        assert_eq!(caller, self.owner.get().unwrap(), "Only owner can mint");

        let token_id = self.total_supply.get().unwrap_or(0) + 1;
        self.token_owners.set(&token_id, to);
        self.token_metadata.set(&token_id, metadata_ipfs);
        self.total_supply.set(token_id);

        token_id
    }

    // Read-only getters
    pub fn get_owner_of(&self, token_id: u64) -> Option<Address> {
        self.token_owners.get(&token_id)
    }

    pub fn get_metadata(&self, token_id: u64) -> Option<String> {
        self.token_metadata.get(&token_id)
    }

    pub fn get_total_supply(&self) -> u64 {
        self.total_supply.get().unwrap_or(0)
    }
}
