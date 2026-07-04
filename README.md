# SentientSupply: Autonomous IoT-Agent Logistics & Liquidity Protocol

SentientSupply is a production-grade Web3 and Agentic AI framework designed for the Casper Network. It bridges physical Real-World Assets (RWA) and decentralized finance (DeFi) by representing shipping cargo as autonomous AI agents capable of monitoring their environment, executing smart contracts, streaming micropayments, and triggering invoice factoring.

## Repository Structure

*   `contracts/`: Odra-based Rust smart contracts (`CargoEscrow`, `CargoNFT`).
*   `agent/`: Python-based AI agent representing the cargo, using Gemini and Casper MCP.
*   `backend/`: Node.js Express server caching indexed Casper block events and hosting the IoT telemetry simulator.
*   `frontend/`: Next.js React application with an interactive glassmorphism map, telemetry dashboard, and live Casper block explorer.

## Core Casper Technologies Used

*   **Odra Framework**: Rust smart contract framework.
*   **Casper MCP Server**: For AI agent-to-blockchain translation.
*   **x402 Micropayments**: Direct machine-to-machine streaming payments.
*   **CSPR.click**: Importer wallet authentication & operational delegation.
*   **CSPR.cloud**: Fast block indexing and real-time frontend event updates.

---

## Detailed Quickstart Instructions

Follow these steps to run each component of the protocol locally.

### 1. Backend Server (Telemetry Cache & Simulator)
The Express backend caches indexed events and serves telemetry endpoints to the frontend and agent.
```bash
cd backend
npm install
npm run dev
```
*Runs on [http://localhost:3001](http://localhost:3001).*

### 2. Frontend Web App (Next.js Dashboard)
The Next.js React client with an interactive map, metrics dashboard, and simulated Casper block explorer.
```bash
cd frontend
npm install
npm run dev
```
*Runs on [http://localhost:3000](http://localhost:3000).*

### 3. AI Agent (Casper MCP & Gemini Loop)
The autonomous cargo agent that polls telemetry and invokes smart contract entrypoints based on transit safety.
```bash
# Set Gemini API Key
export GEMINI_API_KEY="your-api-key"

cd agent
pip install google-genai requests
python agent.py
```

### 4. Smart Contracts (Odra Rust)
To build and test the Odra smart contracts locally:
```bash
cd contracts
cargo build
cargo test
```

### 5. Automated Demo Simulation Script
We provide a pre-configured scenario simulator script to demonstrate both successful logistics and temperature breach scenarios locally.
```bash
python run_demo_simulation.py
```

---
*Created for the Casper Agentic Buildathon 2026.*

## License & Copyright

Copyright © 2026 Divesh Singh Chauhan. All rights reserved.
