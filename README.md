# SentientSupply: Autonomous IoT-Agent Logistics & Liquidity Protocol

SentientSupply is a production-grade Web3 and Agentic AI framework designed for the Casper Network. It bridges physical Real-World Assets (RWA) and decentralized finance (DeFi) by representing shipping cargo as autonomous AI agents capable of monitoring their environment, executing smart contracts, streaming micropayments, and triggering invoice factoring.

## Repository Structure

*   `contracts/`: Odra-based Rust smart contracts (`CargoEscrow`, `CargoNFT`).
*   `agent/`: Python-based AI agent representing the cargo, using Gemini and Casper MCP.
*   `backend/`: Node.js Express server caching indexed Casper block events and hosting the IoT telemetry simulator.
*   `frontend/`: Next.js React application with an interactive glassmorphism map and telemetry monitoring dashboard.

## Core Casper Technologies Used

*   **Odra Framework**: Rust smart contract framework.
*   **Casper MCP Server**: For AI agent-to-blockchain translation.
*   **x402 Micropayments**: Direct machine-to-machine streaming payments.
*   **CSPR.click**: Importer wallet authentication & operational delegation.
*   **CSPR.cloud**: Fast block indexing and real-time frontend event updates.

## Getting Started

Detailed quickstart instructions for each component will be placed in their respective folders.

---
*Created for the Casper Agentic Buildathon 2026.*
