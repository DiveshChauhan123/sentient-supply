"""Deploy SentientSupply Odra contracts to Casper Testnet."""

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

import pycspr
from casper.casper_client import (
    DEFAULT_NODE_HOST,
    create_client,
    explorer_url,
    extract_hashes_from_deploy,
    get_named_key_hash,
    invoke_payable_via_proxy,
    load_config,
    load_keys,
    odra_deploy_args,
    save_config,
    send_module_deploy,
    wait_for_deploy,
)


def deploy_contract(
    client,
    private_key,
    account_key,
    public_key_hex,
    wasm_path: Path,
    package_hash_key_name: str,
    init_args: dict,
    label: str,
) -> dict:
    print(f"\n--- Deploying {label} ---")
    args = odra_deploy_args(package_hash_key_name, init_args)
    deploy_hash = send_module_deploy(client, private_key, wasm_path, args)
    print(f"[Success] {label} deploy submitted: {deploy_hash}")
    print(f"Explorer: {explorer_url(deploy_hash)}")

    print("[System] Waiting for deploy finalization...")
    deploy_result = wait_for_deploy(client, deploy_hash)
    hashes = extract_hashes_from_deploy(deploy_result)

    named_package = get_named_key_hash(client, public_key_hex, package_hash_key_name)
    if named_package:
        hashes["package_hash"] = named_package

    print(f"[Success] {label} contract hash: {hashes.get('contract_hash')}")
    print(f"[Success] {label} package hash: {hashes.get('package_hash')}")
    return {"deploy_hash": deploy_hash, **hashes}


def fund_escrow(client, private_key, config: dict) -> None:
    escrow = config["cargo_escrow"]
    if escrow.get("funded"):
        print("[System] Escrow already marked as funded in config.")
        return

    package_hash = escrow.get("package_hash")
    if not package_hash:
        raise ValueError("Missing cargo_escrow.package_hash in config.")

    print("\n--- Funding CargoEscrow ---")
    deposit_hash = invoke_payable_via_proxy(
        client,
        private_key,
        package_hash,
        "deposit_escrow",
        escrow["escrow_amount"],
    )
    print(f"[Success] deposit_escrow submitted: {deposit_hash}")
    print(f"Explorer: {explorer_url(deposit_hash)}")
    wait_for_deploy(client, deposit_hash)

    collateral_hash = invoke_payable_via_proxy(
        client,
        private_key,
        package_hash,
        "deposit_collateral",
        escrow["collateral_amount"],
    )
    print(f"[Success] deposit_collateral submitted: {collateral_hash}")
    print(f"Explorer: {explorer_url(collateral_hash)}")
    wait_for_deploy(client, collateral_hash)

    escrow["funded"] = True
    escrow["fund_deploy_hashes"] = [deposit_hash, collateral_hash]
    save_config(config)
    print("[Success] Escrow funded and contract should be in Transit status.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Deploy SentientSupply contracts")
    parser.add_argument(
        "--fund",
        action="store_true",
        help="Fund escrow after deployment (requires testnet CSPR balance)",
    )
    parser.add_argument(
        "--skip-deploy",
        action="store_true",
        help="Skip deploy and only fund using existing config",
    )
    args = parser.parse_args()

    print(f"[System] Connecting to Casper Testnet RPC at http://{DEFAULT_NODE_HOST}:7777...")
    client = create_client()
    private_key, account_key, public_key_hex = load_keys()
    print(f"[System] Deployer account: {public_key_hex}")

    config = load_config()
    config.setdefault("network", "casper-test")
    config.setdefault("node_host", DEFAULT_NODE_HOST)
    config["deployer_public_key"] = public_key_hex

    if not args.skip_deploy:
        nft = deploy_contract(
            client,
            private_key,
            account_key,
            public_key_hex,
            ROOT / "contracts" / "wasm" / "CargoNFT.wasm",
            "cargo_nft_package_hash",
            {
                "name": pycspr.types.CL_String("SentientCargoInvoice"),
                "symbol": pycspr.types.CL_String("SCI"),
            },
            "CargoNFT",
        )
        config["cargo_nft"] = {
            **nft,
            "package_hash_key_name": "cargo_nft_package_hash",
        }

        escrow = deploy_contract(
            client,
            private_key,
            account_key,
            public_key_hex,
            ROOT / "contracts" / "wasm" / "CargoEscrow.wasm",
            "cargo_escrow_package_hash",
            {
                "importer": account_key,
                "carrier": account_key,
                "agent": account_key,
                "escrow_amount": pycspr.types.CL_U512(10000),
                "collateral_amount": pycspr.types.CL_U512(2000),
                "total_milestones": pycspr.types.CL_U32(4),
            },
            "CargoEscrow",
        )
        config["cargo_escrow"] = {
            **escrow,
            "package_hash_key_name": "cargo_escrow_package_hash",
            "escrow_amount": 10000,
            "collateral_amount": 2000,
            "total_milestones": 4,
            "funded": False,
        }
        save_config(config)

    if args.fund:
        fund_escrow(client, private_key, config)

    print("\n---------------------------------------------------------")
    print(f"Config saved to: {ROOT / 'config' / 'contracts.json'}")
    print("Next: start localhost stack and run the agent with CHAIN_ENABLED=true")
    print("---------------------------------------------------------")


if __name__ == "__main__":
    main()
