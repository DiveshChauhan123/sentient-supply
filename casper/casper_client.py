"""Shared Casper testnet client for SentientSupply deploy and contract calls."""

from __future__ import annotations

import json
import os
import pathlib
import time
import urllib.request
from typing import Any

import pycspr

ROOT = pathlib.Path(__file__).resolve().parent.parent
CONFIG_PATH = ROOT / "config" / "contracts.json"
KEYS_DIR = ROOT / "keys"
PROXY_CALLER_PATH = ROOT / "contracts" / "wasm" / "proxy_caller.wasm"
PROXY_CALLER_URL = (
    "https://raw.githubusercontent.com/odradev/odra/master/odra-casper/proxy_caller.wasm"
)

DEFAULT_NODE_HOST = os.environ.get("CASPER_NODE_HOST", "185.170.112.40")
DEFAULT_CHAIN_NAME = os.environ.get("CASPER_CHAIN_NAME", "casper-test")
DEFAULT_PAYMENT = int(os.environ.get("CASPER_DEPLOY_PAYMENT", "300000000000"))
EXPLORER_BASE = os.environ.get(
    "CASPER_EXPLORER_BASE", "https://testnet.cspr.live/deploy"
)


def load_config() -> dict[str, Any]:
    if CONFIG_PATH.exists():
        with open(CONFIG_PATH, "r", encoding="utf-8") as handle:
            return json.load(handle)
    return {}


def save_config(config: dict[str, Any]) -> None:
    CONFIG_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(CONFIG_PATH, "w", encoding="utf-8") as handle:
        json.dump(config, handle, indent=2)
        handle.write("\n")


def load_keys() -> tuple[Any, Any, str]:
    secret_key_path = pathlib.Path(
        os.environ.get("CASPER_SECRET_KEY_PATH", KEYS_DIR / "secret_key.pem")
    )
    public_key_hex_path = pathlib.Path(
        os.environ.get("CASPER_PUBLIC_KEY_HEX_PATH", KEYS_DIR / "public_key_hex")
    )

    private_key = pycspr.factory.parse_private_key(secret_key_path)
    with open(public_key_hex_path, "r", encoding="utf-8") as handle:
        public_key_hex = handle.read().strip()

    pub_key_bytes = bytes.fromhex(public_key_hex)[1:]
    public_key = pycspr.factory.parse_public_key_bytes(pub_key_bytes, "ED25519")
    account_key = pycspr.types.CL_Key(
        public_key.account_hash, pycspr.types.CL_KeyType.ACCOUNT
    )
    return private_key, account_key, public_key_hex


def create_client(node_host: str | None = None) -> pycspr.NodeClient:
    host = node_host or DEFAULT_NODE_HOST
    return pycspr.NodeClient(pycspr.NodeConnection(host=host))


def odra_deploy_args(
    package_hash_key_name: str, init_args: dict[str, pycspr.types.CL_Value]
) -> dict[str, pycspr.types.CL_Value]:
    return {
        "odra_cfg_package_hash_key_name": pycspr.types.CL_String(package_hash_key_name),
        "odra_cfg_allow_key_override": pycspr.types.CL_Bool(True),
        "odra_cfg_is_upgradable": pycspr.types.CL_Bool(True),
        "odra_cfg_is_upgrade": pycspr.types.CL_Bool(False),
        **init_args,
    }


def send_module_deploy(
    client: pycspr.NodeClient,
    private_key: Any,
    wasm_path: pathlib.Path,
    args: dict[str, pycspr.types.CL_Value],
    chain_name: str | None = None,
    payment: int | None = None,
) -> str:
    with open(wasm_path, "rb") as handle:
        wasm_bytes = handle.read()

    payment = payment or DEFAULT_PAYMENT
    session = pycspr.types.ModuleBytes(args=args, module_bytes=wasm_bytes)
    params = pycspr.factory.create_deploy_parameters(
        account=private_key, chain_name=chain_name or DEFAULT_CHAIN_NAME
    )
    deploy = pycspr.factory.create_deploy(
        params, pycspr.factory.create_standard_payment(payment), session
    )
    deploy.approve(private_key)
    deploy_hash = client.send_deploy(deploy)
    return deploy_hash.hex() if hasattr(deploy_hash, "hex") else deploy_hash


def wait_for_deploy(
    client: pycspr.NodeClient, deploy_hash: str, timeout_seconds: int = 180
) -> dict[str, Any]:
    deadline = time.time() + timeout_seconds
    last_error = None

    while time.time() < deadline:
        try:
            result = client.get_deploy(bytes.fromhex(deploy_hash))
            execution_results = result.get("execution_results", [])
            if execution_results:
                return result
        except Exception as exc:  # noqa: BLE001 - node may not have indexed deploy yet
            last_error = exc
        time.sleep(3)

    raise TimeoutError(
        f"Deploy {deploy_hash} not finalized within {timeout_seconds}s: {last_error}"
    )


def _parse_key_reference(value: str) -> bytes:
    return bytes.fromhex(value.split("-")[-1])


def extract_hashes_from_deploy(deploy_result: dict[str, Any]) -> dict[str, str]:
    contract_hash = None
    package_hash = None

    for execution in deploy_result.get("execution_results", []):
        result = execution.get("result", {})
        success = result.get("Success") or result.get("success")
        if not success:
            continue
        transforms = success.get("effect", {}).get("transforms", [])
        for transform in transforms:
            if "WriteContract" in transform:
                contract_hash = transform["WriteContract"]["hash"]
            if "WriteContractPackage" in transform:
                package_hash = transform["WriteContractPackage"]["hash"]

    if not contract_hash and not package_hash:
        raise ValueError("Could not extract contract or package hash from deploy result")

    return {
        "contract_hash": contract_hash,
        "package_hash": package_hash,
    }


def get_named_key_hash(client: pycspr.NodeClient, public_key_hex: str, name: str) -> str | None:
    account_info = client.get_account_info(public_key_hex)
    for named_key in account_info.get("named_keys", []):
        if named_key["name"] == name:
            return named_key["key"]
    return None


def invoke_contract_entrypoint(
    client: pycspr.NodeClient,
    private_key: Any,
    contract_hash: str,
    entry_point: str,
    args: dict[str, pycspr.types.CL_Value] | None = None,
    chain_name: str | None = None,
    payment: int | None = None,
) -> str:
    payment = payment or int(os.environ.get("CASPER_INVOKE_PAYMENT", "5000000000"))
    contract_id = _parse_key_reference(contract_hash)
    session = pycspr.types.StoredContractByHash(
        args=args or {},
        entry_point=entry_point,
        hash=contract_id,
    )
    params = pycspr.factory.create_deploy_parameters(
        account=private_key, chain_name=chain_name or DEFAULT_CHAIN_NAME
    )
    deploy = pycspr.factory.create_deploy(
        params, pycspr.factory.create_standard_payment(payment), session
    )
    deploy.approve(private_key)
    deploy_hash = client.send_deploy(deploy)
    return deploy_hash.hex() if hasattr(deploy_hash, "hex") else deploy_hash


def _empty_runtime_args_bytes() -> bytes:
    return bytes([0, 0, 0, 0])


def _serialize_runtime_args_list(runtime_args_bytes: bytes) -> pycspr.types.CL_List:
    return pycspr.types.CL_List(
        vector=[pycspr.types.CL_U8(byte) for byte in runtime_args_bytes]
    )


def ensure_proxy_caller() -> pathlib.Path:
    if PROXY_CALLER_PATH.exists() and PROXY_CALLER_PATH.stat().st_size > 0:
        return PROXY_CALLER_PATH

    PROXY_CALLER_PATH.parent.mkdir(parents=True, exist_ok=True)
    print(f"[System] Downloading Odra proxy_caller.wasm to {PROXY_CALLER_PATH}...")
    urllib.request.urlretrieve(PROXY_CALLER_URL, PROXY_CALLER_PATH)
    return PROXY_CALLER_PATH


def invoke_payable_via_proxy(
    client: pycspr.NodeClient,
    private_key: Any,
    package_hash: str,
    entry_point: str,
    attached_value: int,
    entry_args: dict[str, pycspr.types.CL_Value] | None = None,
    chain_name: str | None = None,
    payment: int | None = None,
) -> str:
    proxy_path = ensure_proxy_caller()
    runtime_args = _serialize_runtime_args_list(_empty_runtime_args_bytes())
    if entry_args:
        runtime_args = _serialize_runtime_args_list(_serialize_named_args(entry_args))

    proxy_args = {
        "contract_package_hash": pycspr.types.CL_ByteArray(
            _parse_key_reference(package_hash)
        ),
        "entry_point": pycspr.types.CL_String(entry_point),
        "args": runtime_args,
        "attached_value": pycspr.types.CL_U512(attached_value),
        "amount": pycspr.types.CL_U512(attached_value),
    }

    with open(proxy_path, "rb") as handle:
        wasm_bytes = handle.read()

    payment = payment or DEFAULT_PAYMENT
    session = pycspr.types.ModuleBytes(args=proxy_args, module_bytes=wasm_bytes)
    params = pycspr.factory.create_deploy_parameters(
        account=private_key, chain_name=chain_name or DEFAULT_CHAIN_NAME
    )
    deploy = pycspr.factory.create_deploy(
        params, pycspr.factory.create_standard_payment(payment), session
    )
    deploy.approve(private_key)
    deploy_hash = client.send_deploy(deploy)
    return deploy_hash.hex() if hasattr(deploy_hash, "hex") else deploy_hash


def _serialize_named_args(args: dict[str, pycspr.types.CL_Value]) -> bytes:
    """Minimal RuntimeArgs serializer for small Odra entrypoint arg sets."""
    chunks = bytearray()
    chunks.extend(len(args).to_bytes(4, "little"))
    for name, value in args.items():
        name_bytes = name.encode("utf-8")
        chunks.extend(len(name_bytes).to_bytes(4, "little"))
        chunks.extend(name_bytes)
        chunks.extend(_serialize_cl_value(value))
    return bytes(chunks)


def _serialize_cl_value(value: pycspr.types.CL_Value) -> bytes:
    if isinstance(value, pycspr.types.CL_String):
        encoded = value.value.encode("utf-8")
        return bytes([pycspr.types.CL_TypeKey.STRING.value]) + len(encoded).to_bytes(
            4, "little"
        ) + encoded
    if isinstance(value, pycspr.types.CL_U32):
        return bytes([pycspr.types.CL_TypeKey.U32.value]) + value.value.to_bytes(
            4, "little"
        )
    raise TypeError(f"Unsupported CL value type for serialization: {type(value)}")


def explorer_url(deploy_hash: str) -> str:
    return f"{EXPLORER_BASE}/{deploy_hash}"
