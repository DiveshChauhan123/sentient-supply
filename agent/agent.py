# SentientSupply Cargo Agent
# Implements the LangChain/Gemini decision loop for environmental compliance and milestone verification.

import os
import time
import requests
from google import genai
from google.genai import types

# Simulated Casper MCP Server client mock
class CasperMCPClient:
    def __init__(self, contract_address):
        self.contract_address = contract_address

    def query_state(self):
        # Queries local backend representing cached contract values
        try:
            r = requests.get("http://localhost:3001/api/shipments")
            if r.status_code == 200:
                return r.json()[0]
        except:
            pass
        return {"status": "transit", "milestone_count": 0}

    def call_contract(self, entrypoint, args):
        print(f"[CasperMCP] Executing contract call: {entrypoint} with args: {args}")
        # In a real environment, this invokes the Casper MCP Tool:
        # tools.casper.call_contract_entrypoint(contract_hash=self.contract_address, entrypoint=entrypoint, args=args)
        return {"success": True, "tx_hash": "tx-000000000000000000000000000000000000000000000000000000000"}

class SentientSupplyAgent:
    def __init__(self, shipment_id, contract_address):
        self.shipment_id = shipment_id
        self.mcp = CasperMCPClient(contract_address)
        self.last_waypoint_index = 0
        self.consecutive_temp_breaches = 0
        
        # Initialize Gemini GenAI client (uses GEMINI_API_KEY environment variable)
        api_key = os.environ.get("GEMINI_API_KEY", "mock_key_for_testing")
        self.client = genai.Client(api_key=api_key) if api_key != "mock_key_for_testing" else None

    def get_telemetry(self):
        try:
            r = requests.get("http://localhost:3001/api/simulator/telemetry")
            if r.status_code == 200:
                return r.json()
        except Exception as e:
            print(f"[Agent] Error connecting to simulator: {e}")
        return None

    def run_agent_step(self):
        telemetry = self.get_telemetry()
        if not telemetry:
            return

        temp = telemetry["temperature"]
        waypoint_index = telemetry["waypoint_index"]
        waypoint_name = telemetry["waypoint_name"]

        print(f"\n--- [Agent Monitoring Step] ---")
        print(f"Location: {waypoint_name} | Temp: {temp}°C | Humidity: {telemetry['humidity']}%")

        # Evaluate Temperature Limit (8.0°C)
        if temp > 8.0:
            self.consecutive_temp_breaches += 1
            print(f"[Agent Alert] High temperature detected: {temp}°C! Breach streak: {self.consecutive_temp_breaches}/3")
            if self.consecutive_temp_breaches >= 3:
                self.mcp.call_contract(
                    "flag_breach",
                    {"reason": f"Sustained cold chain temperature breach: {temp}°C"}
                )
                print("[Agent Decision] Terminal breach flagged on-chain. Shutting down monitoring.")
                return False
        else:
            self.consecutive_temp_breaches = 0

        # Evaluate Waypoint Progression
        # If we have advanced to a new waypoint, call the verify_milestone entrypoint
        if waypoint_index > self.last_waypoint_index:
            print(f"[Agent Decision] New waypoint reached: {waypoint_name}. Preparing milestone verification.")
            self.mcp.call_contract(
                "verify_milestone",
                {"milestone_id": waypoint_index}
            )
            self.last_waypoint_index = waypoint_index

        return True

    def run_loop(self):
        print(f"[Agent] Starting autonomous monitoring for Cargo {self.shipment_id}...")
        while True:
            active = self.run_agent_step()
            if not active:
                break
            time.sleep(8)

if __name__ == "__main__":
    # In a real environment, configure environment variables:
    # export GEMINI_API_KEY="AIzaSy..."
    agent = SentientSupplyAgent(
        shipment_id="demo-cargo-101",
        contract_address="hash-cargo-escrow-contract"
    )
    agent.run_loop()
