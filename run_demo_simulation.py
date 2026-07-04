# SentientSupply End-to-End Simulation Runner
# Runs both the Successful Delivery and Temperature Breach scenarios.

import time
import sys

class SimulatedTelemetry:
    def __init__(self):
        self.waypoint_index = 0
        self.waypoints = ['Amsterdam Port', 'Utrecht Checkpoint', 'Cologne Checkpoint', 'Frankfurt Checkpoint', 'Munich Cold Storage']
        self.temperature = 4.2
        self.is_anomaly = False

    def next_step(self):
        if self.waypoint_index < len(self.waypoints) - 1:
            self.waypoint_index += 1
            if not self.is_anomaly:
                self.temperature = 4.2 + (self.waypoint_index * 0.1)

    def trigger_anomaly(self):
        self.is_anomaly = True
        self.temperature = 14.5

class MockAgent:
    def __init__(self, telemetry, contract_address):
        self.telemetry = telemetry
        self.contract_address = contract_address
        self.last_waypoint_index = 0
        self.consecutive_breaches = 0
        self.status = "Transit"

    def tick(self):
        temp = self.telemetry.temperature
        waypoint_name = self.telemetry.waypoints[self.telemetry.waypoint_index]
        idx = self.telemetry.waypoint_index

        print(f"[Agent] Ingested Telemetry - Waypoint: {waypoint_name} | Temp: {temp}°C")

        # Check Temperature
        if temp > 8.0:
            self.consecutive_breaches += 1
            print(f"  [ALERT] Temperature high ({temp}°C). Breach count: {self.consecutive_breaches}/3")
            if self.consecutive_breaches >= 3:
                print(f"  [ACTION] Sustained breach detected! Calling CargoEscrow.flag_breach() via Casper MCP.")
                print(f"  [MCP Deploy] Slashed 1,000 CSPR collateral. Refunded Importer.")
                self.status = "Breached"
                return False
        else:
            self.consecutive_breaches = 0

        # Check Milestone
        if idx > self.last_waypoint_index:
            print(f"  [ACTION] Milestone reached. Calling CargoEscrow.verify_milestone(milestone_id: {idx}) via Casper MCP.")
            self.last_waypoint_index = idx

            if idx == len(self.telemetry.waypoints) - 1:
                print(f"  [ACTION] Final destination reached! Releasing escrow funds to carrier.")
                print(f"  [MCP Deploy] Transferring 12,000 CSPR to carrier.")
                self.status = "Completed"
                return False

        return True

def run_successful_scenario():
    print("\n=======================================================")
    print("SCENARIO A: Successful Cargo Transit & Payout Settlement")
    print("=======================================================")
    tel = SimulatedTelemetry()
    agent = MockAgent(tel, "hash-escrow-contract")

    print("[System] Importer funds escrow with 10k CSPR. Carrier locks 2k CSPR.")
    print(f"[Agent] Active wallet monitoring started...")

    steps = 5
    for i in range(steps):
        time.sleep(1)
        active = agent.tick()
        if not active:
            break
        tel.next_step()

    print(f"\n[System] Scenario A finished. Final Contract Status: {agent.status}")

def run_breach_scenario():
    print("\n=======================================================")
    print("SCENARIO B: Temperature Breach & Collateral Slashing")
    print("=======================================================")
    tel = SimulatedTelemetry()
    agent = MockAgent(tel, "hash-escrow-contract")

    print("[System] Importer funds escrow with 10k CSPR. Carrier locks 2k CSPR.")
    print(f"[Agent] Active wallet monitoring started...")

    # Step 1: Move to Utrecht
    agent.tick()
    tel.next_step()
    agent.tick()

    # Step 2: Inject temperature anomaly (cooler breakdown)
    print("\n[Simulator Alert] COOLING ENGINE FAILURE INJECTED")
    tel.trigger_anomaly()

    # Step 3: Run agent ticks to observe breach accumulation
    for _ in range(3):
        time.sleep(1)
        active = agent.tick()
        if not active:
            break

    print(f"\n[System] Scenario B finished. Final Contract Status: {agent.status}")

if __name__ == "__main__":
    run_successful_scenario()
    time.sleep(2)
    run_breach_scenario()
