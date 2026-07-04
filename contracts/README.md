# Odra Smart Contracts

This folder contains the smart contracts for the SentientSupply protocol built using the Odra Framework for Rust on the Casper Network.

## Smart Contracts

1.  **CargoEscrow**: Manages shipment status, holds CSPR in escrow, and processes payouts or slashes based on Cargo Agent decisions.
2.  **CargoNFT**: CEP-78 compliant dynamic NFT representing the cargo shipping bill and invoice.

## Prerequisites

*   Rust & Cargo
*   `odra` CLI: `cargo install odra`
*   Casper compiler backend

## Development

```bash
# Build contracts
cargo build --release

# Run unit tests
cargo test
```
