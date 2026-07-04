// SentientSupply Express Backend & Event Indexer Caching Service
import express from 'express';
import cors from 'cors';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Simulated cargo route: Amsterdam Port to Munich Cold Storage
const WAYPOINTS = [
  { id: 0, name: 'Amsterdam Port (Start)', lat: 52.379189, lng: 4.899431 },
  { id: 1, name: 'Utrecht Checkpoint', lat: 52.090737, lng: 5.121420 },
  { id: 2, name: 'Cologne Checkpoint', lat: 50.937531, lng: 6.960279 },
  { id: 3, name: 'Frankfurt Checkpoint', lat: 50.110922, lng: 8.682127 },
  { id: 4, name: 'Munich Cold Storage (Finish)', lat: 48.135125, lng: 11.581980 }
];

// Internal simulator state
let currentWaypointIndex = 0;
let temperature = 4.2; // Celsius (safe range)
let humidity = 45.0;
let isAnomalyActive = false;

// Current telemetry snapshot
function getTelemetrySnapshot() {
  const currentWaypoint = WAYPOINTS[currentWaypointIndex];
  return {
    shipment_id: 'demo-cargo-101',
    latitude: currentWaypoint.lat,
    longitude: currentWaypoint.lng,
    waypoint_name: currentWaypoint.name,
    waypoint_index: currentWaypointIndex,
    temperature: parseFloat(temperature.toFixed(1)),
    humidity: parseFloat(humidity.toFixed(1)),
    is_anomaly: isAnomalyActive,
    timestamp: new Date().toISOString()
  };
}

// REST Endpoints

// 1. Fetch current telemetry
app.get('/api/simulator/telemetry', (req, res) => {
  res.json(getTelemetrySnapshot());
});

// 2. Trigger next simulation step (advance to next waypoint)
app.post('/api/simulator/tick', (req, res) => {
  if (currentWaypointIndex < WAYPOINTS.length - 1) {
    currentWaypointIndex++;
    // Add small random noise to temperature/humidity under normal conditions
    if (!isAnomalyActive) {
      temperature = 4.0 + (Math.random() * 1.5 - 0.75); // stays around 4°C
      humidity = 45.0 + (Math.random() * 4.0 - 2.0);
    }
  }
  res.json({ success: true, message: 'Simulation ticked', state: getTelemetrySnapshot() });
});

// 3. Trigger temperature anomaly
app.post('/api/simulator/anomaly', (req, res) => {
  const { active } = req.body;
  isAnomalyActive = active ?? !isAnomalyActive;
  if (isAnomalyActive) {
    temperature = 14.5; // Breaches 8°C limit
  } else {
    temperature = 4.2;
  }
  res.json({ success: true, message: `Anomaly state: ${isAnomalyActive}`, state: getTelemetrySnapshot() });
});

// 4. Reset simulation
app.post('/api/simulator/reset', (req, res) => {
  currentWaypointIndex = 0;
  temperature = 4.2;
  humidity = 45.0;
  isAnomalyActive = false;
  res.json({ success: true, message: 'Simulation reset to Waypoint 0', state: getTelemetrySnapshot() });
});

// 5. Fetch shipments list
app.get('/api/shipments', (req, res) => {
  res.json([
    {
      id: 'demo-cargo-101',
      importer: 'hash-importer-wallet-address',
      carrier: 'hash-carrier-wallet-address',
      status: currentWaypointIndex === WAYPOINTS.length - 1 ? 'completed' : isAnomalyActive ? 'breached' : 'transit',
      current_waypoint: WAYPOINTS[currentWaypointIndex].name,
      rules: { temp_max: 8.0 }
    }
  ]);
});

// 6. CSPR.cloud SSE event listener subscription simulation
app.get('/api/events/subscribe', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  console.log('[Indexer] Client subscribed to CSPR.cloud indexed events stream');

  // Periodically send simulated contract events
  const intervalId = setInterval(() => {
    const data = JSON.stringify({
      event_type: 'ContractEvent',
      contract: 'CargoEscrow',
      deploy_hash: 'deploy-12345...',
      data: {
        current_waypoint: WAYPOINTS[currentWaypointIndex].name,
        status: isAnomalyActive ? 'Breached' : 'Transit'
      },
      timestamp: new Date().toISOString()
    });
    res.write(`data: ${data}\n\n`);
  }, 10000);

  req.on('close', () => {
    clearInterval(intervalId);
    console.log('[Indexer] Client disconnected from event stream');
  });
});

app.listen(PORT, () => {
  console.log(`[Backend] SentientSupply simulator and cache listening on port ${PORT}`);
});
