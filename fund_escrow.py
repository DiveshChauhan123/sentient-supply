"""Fund an already-deployed CargoEscrow contract on Casper Testnet."""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

from deploy_contracts import fund_escrow
from casper.casper_client import create_client, load_config, load_keys


def main() -> None:
    config = load_config()
    if not config.get("cargo_escrow", {}).get("package_hash"):
        raise SystemExit(
            "Missing config/contracts.json. Run: python deploy_contracts.py first."
        )

    client = create_client()
    private_key, _, _ = load_keys()
    fund_escrow(client, private_key, config)


if __name__ == "__main__":
    main()
