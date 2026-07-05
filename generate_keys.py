import os
from cryptography.hazmat.primitives.asymmetric import ed25519
from cryptography.hazmat.primitives import serialization

def main():
    keys_dir = os.path.join(os.getcwd(), "keys")
    os.makedirs(keys_dir, exist_ok=True)

    print("[System] Generating ED25519 keypair for Casper Network...")
    
    # Generate Ed25519 private key
    private_key = ed25519.Ed25519PrivateKey.generate()
    
    # Get public key
    public_key = private_key.public_key()
    
    # 1. Format private key as PKCS8 PEM
    private_pem = private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption()
    )
    
    # 2. Format public key as SubjectPublicKeyInfo PEM
    public_pem = public_key.public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo
    )
    
    # 3. Format Casper public key hex ("01" prefix + raw public bytes)
    raw_public_bytes = public_key.public_bytes(
        encoding=serialization.Encoding.Raw,
        format=serialization.PublicFormat.Raw
    )
    casper_public_hex = "01" + raw_public_bytes.hex()
    
    # Write files
    secret_path = os.path.join(keys_dir, "secret_key.pem")
    public_path = os.path.join(keys_dir, "public_key.pem")
    hex_path = os.path.join(keys_dir, "public_key_hex")
    
    with open(secret_path, "wb") as f:
        f.write(private_pem)
    with open(public_path, "wb") as f:
        f.write(public_pem)
    with open(hex_path, "w") as f:
        f.write(casper_public_hex)
        
    print(f"\n[Success] Keypair generated successfully under: {keys_dir}")
    print(f"----------------------------------------------------------------")
    print(f"Casper Public Key Hex: {casper_public_hex}")
    print(f"----------------------------------------------------------------")
    print(f"Files created:")
    print(f"  - secret_key.pem   (Private key used for signing transactions)")
    print(f"  - public_key.pem   (Public key in standard PEM format)")
    print(f"  - public_key_hex   (Casper-compatible public key string)")
    print(f"\nUse this hex to request test tokens from the Casper Faucet.")

if __name__ == "__main__":
    main()
