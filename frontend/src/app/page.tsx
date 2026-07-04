'use client';

import React, { useState, useEffect } from 'react';
import { 
  Shield, 
  MapPin, 
  Thermometer, 
  Droplets, 
  Activity, 
  RefreshCw, 
  AlertTriangle, 
  CheckCircle, 
  TrendingUp, 
  Coins, 
  Sliders,
  Home as HomeIcon,
  BookOpen,
  HelpCircle,
  Cpu,
  Mail,
  Copy,
  ArrowRight,
  ExternalLink,
  Layers,
  Check,
  Search,
  Code
} from 'lucide-react';

export default function Home() {
  const [activeTab, setActiveTab] = useState<'home' | 'console' | 'about' | 'support'>('home');
  const [copied, setCopied] = useState(false);
  const [hoveredNode, setHoveredNode] = useState<number | null>(null);
  const [selectedTx, setSelectedTx] = useState<any>(null);

  const [telemetry, setTelemetry] = useState<any>({
    shipment_id: 'demo-cargo-101',
    latitude: 52.379189,
    longitude: 4.899431,
    waypoint_name: 'Amsterdam Port (Start)',
    waypoint_index: 0,
    temperature: 4.2,
    humidity: 45.0,
    is_anomaly: false,
    timestamp: new Date().toISOString()
  });

  const [agentLogs, setAgentLogs] = useState<string[]>([
    '[System] Cargo Agent initialized.',
    '[System] Wallet delegation key weight: 1 (Delegated).',
    '[System] Waiting for contract deposits...'
  ]);

  const [transactions, setTransactions] = useState<any[]>([
    {
      hash: 'cspr-tx-e17f03224ba8921b771e3cf556271c77f03bc102ad92ff9b10',
      entrypoint: 'init_escrow',
      gas: '15.0 CSPR',
      caller: 'cspr_user...9a2f',
      status: 'SUCCESS',
      timestamp: new Date(Date.now() - 3600000).toISOString(),
      payload: {
        importer: 'hash-importer-wallet-address',
        carrier: 'hash-carrier-wallet-address',
        shipment_id: 'demo-cargo-101',
        importer_deposit: '10000 CSPR',
        carrier_deposit: '2000 CSPR',
        sla_constraints: {
          temperature_limit_c: 8.0,
          humidity_range: '40-50%',
          checkpoints: ['AMS', 'UTR', 'COL', 'FRA', 'MUN']
        }
      }
    }
  ]);

  const [isConnected, setIsConnected] = useState(false);
  const [isDelegated, setIsDelegated] = useState(false);
  const [escrowState, setEscrowState] = useState({
    status: 'Created',
    isFunded: false,
    isCollateralDeposited: false
  });

  // Fetch current simulator telemetry
  const fetchTelemetry = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/simulator/telemetry');
      if (res.ok) {
        const data = await res.json();
        setTelemetry(data);
      }
    } catch (e) {
      console.log('Telemetry simulator backend offline, using frontend mock state.');
    }
  };

  // Simulator controls
  const handleTick = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/simulator/tick', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setTelemetry(data.state);
        
        // Log action
        const newLog = `[Agent Decision] New location reached: ${data.state.waypoint_name}. Checking constraints...`;
        setAgentLogs(prev => [...prev, newLog]);

        if (data.state.waypoint_index > 0) {
          setAgentLogs(prev => [...prev, `[CasperMCP] Calling: CargoEscrow.verify_milestone(milestone_id: ${data.state.waypoint_index})`]);
          
          // Add transaction
          const txHash = 'cspr-tx-tick-' + Math.random().toString(36).substring(2, 12) + Math.random().toString(36).substring(2, 12);
          setTransactions(prev => [
            {
              hash: txHash,
              entrypoint: 'verify_milestone',
              gas: '5.2 CSPR',
              caller: 'cspr_agent...101a',
              status: 'SUCCESS',
              timestamp: new Date().toISOString(),
              payload: {
                milestone_id: data.state.waypoint_index,
                waypoint: data.state.waypoint_name,
                coordinates: {
                  lat: data.state.latitude,
                  lng: data.state.longitude
                },
                temperature: data.state.temperature,
                humidity: data.state.humidity,
                payout_released: '2000 CSPR'
              }
            },
            ...prev
          ]);
        }
      }
    } catch {
      // Offline fallback
      setTelemetry((prev: any) => {
        const nextIndex = Math.min(prev.waypoint_index + 1, 4);
        const locations = ['Amsterdam Port', 'Utrecht Checkpoint', 'Cologne Checkpoint', 'Frankfurt Checkpoint', 'Munich Cold Storage'];
        const nextName = locations[nextIndex];
        const nextTemp = prev.is_anomaly ? 14.5 : 4.0 + (Math.random() * 2 - 1);
        const finalTemp = parseFloat(nextTemp.toFixed(1));
        
        setAgentLogs(l => [
          ...l, 
          `[Agent Decision] Waypoint reached: ${nextName}. Coordinates: (${(prev.latitude + 0.8).toFixed(3)}, ${(prev.longitude + 1.2).toFixed(3)})`,
          `[CasperMCP] Calling CargoEscrow.verify_milestone(milestone_id: ${nextIndex})`
        ]);

        if (nextIndex > 0) {
          const txHash = 'cspr-tx-tick-' + Math.random().toString(36).substring(2, 12) + Math.random().toString(36).substring(2, 12);
          setTransactions(t => [
            {
              hash: txHash,
              entrypoint: 'verify_milestone',
              gas: '5.2 CSPR',
              caller: 'cspr_agent...101a',
              status: 'SUCCESS',
              timestamp: new Date().toISOString(),
              payload: {
                milestone_id: nextIndex,
                waypoint: nextName,
                coordinates: {
                  lat: parseFloat((prev.latitude + 0.8).toFixed(6)),
                  lng: parseFloat((prev.longitude + 1.2).toFixed(6))
                },
                temperature: finalTemp,
                humidity: prev.humidity,
                payout_released: '2000 CSPR'
              }
            },
            ...t
          ]);
        }

        return {
          ...prev,
          waypoint_index: nextIndex,
          waypoint_name: nextName,
          latitude: prev.latitude + 0.8,
          longitude: prev.longitude + 1.2,
          temperature: finalTemp
        };
      });
    }
  };

  const handleAnomaly = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/simulator/anomaly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: true })
      });
      if (res.ok) {
        const data = await res.json();
        setTelemetry(data.state);
        setAgentLogs(prev => [
          ...prev,
          `[Agent Alert] CRITICAL: Temperature spiked to ${data.state.temperature}°C!`,
          `[Agent Decision] Temperature exceeded threshold limit (8.0°C). Streak: 1/3.`
        ]);

        // Add transaction
        const txHash = 'cspr-tx-anomaly-' + Math.random().toString(36).substring(2, 12) + Math.random().toString(36).substring(2, 12);
        setTransactions(prev => [
          {
            hash: txHash,
            entrypoint: 'flag_breach',
            gas: '8.5 CSPR',
            caller: 'cspr_agent...101a',
            status: 'FLAGGED',
            timestamp: new Date().toISOString(),
            payload: {
              breach_reason: `Sustained temperature breach: ${data.state.temperature}°C`,
              carrier_collateral_action: 'LOCK_CLAIMABLE',
              contract: 'CargoEscrow',
              shipment_status: 'BREACHED'
            }
          },
          ...prev
        ]);
      }
    } catch {
      setTelemetry((prev: any) => {
        setAgentLogs(l => [
          ...l,
          `[Agent Alert] CRITICAL: Temperature spiked to 14.5°C!`,
          `[Agent Decision] Temperature exceeded threshold limit (8.0°C). Streak: 1/3.`,
          `[Agent Decision] Streak: 2/3...`,
          `[Agent Decision] Streak: 3/3. SUSTAINED BREACH CONFIRMED.`,
          `[CasperMCP] Calling CargoEscrow.flag_breach("Sustained temperature breach: 14.5°C")`
        ]);

        const txHash = 'cspr-tx-anomaly-' + Math.random().toString(36).substring(2, 12) + Math.random().toString(36).substring(2, 12);
        setTransactions(t => [
          {
            hash: txHash,
            entrypoint: 'flag_breach',
            gas: '8.5 CSPR',
            caller: 'cspr_agent...101a',
            status: 'FLAGGED',
            timestamp: new Date().toISOString(),
            payload: {
              breach_reason: 'Sustained cold chain temperature breach: 14.5°C',
              carrier_collateral_action: 'LOCK_CLAIMABLE',
              contract: 'CargoEscrow',
              shipment_status: 'BREACHED'
            }
          },
          ...t
        ]);
        return { ...prev, temperature: 14.5, is_anomaly: true };
      });
    }
  };

  const handleReset = async () => {
    try {
      await fetch('http://localhost:3001/api/simulator/reset', { method: 'POST' });
      fetchTelemetry();
      setAgentLogs([
        '[System] Simulator reset.',
        '[System] Cargo Agent tracking restarted.'
      ]);
    } catch {
      setTelemetry({
        shipment_id: 'demo-cargo-101',
        latitude: 52.379189,
        longitude: 4.899431,
        waypoint_name: 'Amsterdam Port (Start)',
        waypoint_index: 0,
        temperature: 4.2,
        humidity: 45.0,
        is_anomaly: false,
        timestamp: new Date().toISOString()
      });
      setAgentLogs(['[System] Local fallback simulation reset.']);
    }

    setTransactions([
      {
        hash: 'cspr-tx-e17f03224ba8921b771e3cf556271c77f03bc102ad92ff9b10',
        entrypoint: 'init_escrow',
        gas: '15.0 CSPR',
        caller: 'cspr_user...9a2f',
        status: 'SUCCESS',
        timestamp: new Date().toISOString(),
        payload: {
          importer: 'hash-importer-wallet-address',
          carrier: 'hash-carrier-wallet-address',
          shipment_id: 'demo-cargo-101',
          importer_deposit: '10000 CSPR',
          carrier_deposit: '2000 CSPR',
          sla_constraints: {
            temperature_limit_c: 8.0,
            humidity_range: '40-50%',
            checkpoints: ['AMS', 'UTR', 'COL', 'FRA', 'MUN']
          }
        }
      }
    ]);
  };

  const handleConnectClick = () => {
    setIsConnected(true);
    setAgentLogs(prev => [...prev, '[CSPR.click] Importer wallet connected successfully.']);

    const txHash = 'cspr-tx-conn-' + Math.random().toString(36).substring(2, 12);
    setTransactions(prev => [
      {
        hash: txHash,
        entrypoint: 'wallet_connect',
        gas: '0.00 CSPR',
        caller: 'cspr_user...9a2f',
        status: 'SUCCESS',
        timestamp: new Date().toISOString(),
        payload: {
          wallet: 'CSPR.click Extension',
          connection: 'authorized',
          account_hash: 'account-hash-9a2fd202e88a032...'
        }
      },
      ...prev
    ]);
  };

  const handleDelegateClick = () => {
    setIsDelegated(true);
    setEscrowState({
      status: 'Transit',
      isFunded: true,
      isCollateralDeposited: true
    });
    setAgentLogs(prev => [
      ...prev,
      '[CSPR.click] Importer signed key-weight delegation contract.',
      '[CargoEscrow] Importer deposited 10,000 CSPR.',
      '[CargoEscrow] Carrier deposited 2,000 CSPR.',
      '[CargoEscrow] Escrow state shifted to: TRANSIT.'
    ]);

    const txHash = 'cspr-tx-delg-' + Math.random().toString(36).substring(2, 12);
    setTransactions(prev => [
      {
        hash: txHash,
        entrypoint: 'delegate_key',
        gas: '2.5 CSPR',
        caller: 'cspr_user...9a2f',
        status: 'SUCCESS',
        timestamp: new Date().toISOString(),
        payload: {
          delegated_key: 'cspr_agent...101a',
          weight: 1,
          contract: 'CargoEscrow',
          action: 'importer_carrier_deposit',
          importer_deposit: '10,000 CSPR',
          carrier_collateral: '2,000 CSPR'
        }
      },
      ...prev
    ]);
  };

  const handleCopyEmail = () => {
    navigator.clipboard.writeText('diveshchauuhan792004@gmail.com');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  useEffect(() => {
    fetchTelemetry();
    const interval = setInterval(fetchTelemetry, 5000);
    return () => clearInterval(interval);
  }, []);

  const nodeDetails = [
    {
      title: "1. Cargo Sensor (IoT)",
      detail: "Represents physical telemetry trackers. Constantly polls temperature and relative humidity thresholds, formatting sensor packets for transit relays."
    },
    {
      title: "2. Backend Cache (Express Node.js)",
      detail: "Serves as a caching middleware. Indexes Casper blockchain logs via CSPR.cloud SSE event connections and serves high-fidelity state REST endpoints."
    },
    {
      title: "3. AI Agent (Google Gemini)",
      detail: "The autonomous LangChain reasoning core. Evaluates the cargo's telemetry against escrow contracts, choosing when to verification milestone or claim breaches."
    },
    {
      title: "4. Casper MCP Gateway",
      detail: "Provides the interface toolset for the LLM. Exposes secure methods to assemble deploys, compile runtime parameters, and invoke contract hashes."
    },
    {
      title: "5. Odra Escrow (Rust Smart Contracts)",
      detail: "The decentralized core built on Casper. Manages the locked CSPR funds, releases payments milestone-by-milestone, or locks collateral on cold-chain breach."
    }
  ];

  // View Renders
  const renderHomeView = () => (
    <div style={styles.homeContainer}>
      <section style={styles.heroSection}>
        <div style={styles.heroBadge}>Casper Agentic Buildathon 2026</div>
        <h2 style={styles.heroTitle}>Autonomous IoT-Agent Logistics & Liquidity</h2>
        <p style={styles.heroSubtitle}>
          SentientSupply bridges physical Real-World Assets (RWA) and Decentralized Finance (DeFi) on the Casper Network. 
          We represent shipping cargo as autonomous AI agents capable of monitoring their environment, executing smart contracts, 
          streaming micropayments, and triggering decentralized escrow releases.
        </p>
        <button onClick={() => setActiveTab('console')} style={styles.heroCtaBtn}>
          Open Agent Console <ArrowRight size={18} />
        </button>
      </section>

      {/* Protocol Diagram */}
      <section style={styles.diagramContainer}>
        <h3 style={styles.diagramTitle}>SentientSupply Protocol Architecture</h3>
        <p style={{ fontSize: '13px', color: '#9CA3AF', textAlign: 'center', marginTop: '-16px', marginBottom: '24px' }}>
          Hover over each node block to inspect its technical details.
        </p>
        <div style={styles.diagramFlow}>
          {nodeDetails.map((node, idx) => (
            <React.Fragment key={idx}>
              <div 
                style={{
                  ...styles.diagramNode, 
                  ...((hoveredNode === idx || hoveredNode === null) ? styles.diagramNodeActive : {}),
                  transform: hoveredNode === idx ? 'scale(1.04)' : 'scale(1)',
                  borderColor: hoveredNode === idx ? '#00F5D4' : 'rgba(255, 255, 255, 0.08)'
                }}
                onMouseEnter={() => setHoveredNode(idx)}
                onMouseLeave={() => setHoveredNode(null)}
              >
                <div style={styles.diagramNodeTitle}>{node.title.split('. ')[1]}</div>
                <p style={styles.diagramNodeDesc}>Hover for specifications</p>
              </div>
              {idx < nodeDetails.length - 1 && (
                <div style={styles.diagramArrow}><ArrowRight size={20} /></div>
              )}
            </React.Fragment>
          ))}
        </div>

        {/* Hover Detail Overlay Box */}
        <div style={{
          marginTop: '28px',
          background: 'rgba(7, 10, 16, 0.6)',
          border: '1px solid rgba(0, 245, 212, 0.2)',
          borderRadius: '12px',
          padding: '16px 20px',
          minHeight: '80px',
          transition: 'all 0.3s ease',
          boxShadow: 'inset 0 0 10px rgba(0, 245, 212, 0.05)'
        }}>
          {hoveredNode !== null ? (
            <div>
              <div style={{ fontWeight: 700, color: '#00F5D4', fontSize: '14px', marginBottom: '4px' }}>
                {nodeDetails[hoveredNode].title}
              </div>
              <p style={{ fontSize: '13px', color: '#E5E7EB', margin: 0, lineHeight: '1.5' }}>
                {nodeDetails[hoveredNode].detail}
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '48px', color: '#9CA3AF', fontSize: '13px' }}>
              <Code size={16} style={{ marginRight: '8px' }} /> Roll cursor over nodes to explore specifications
            </div>
          )}
        </div>
      </section>

      {/* Features Grid */}
      <section style={styles.featureGrid}>
        <div style={styles.featureCard} onClick={() => setActiveTab('console')}>
          <div style={styles.featureIconContainer}><Cpu size={24} /></div>
          <h4 style={styles.featureTitle}>Autonomous AI Agent</h4>
          <p style={styles.featureDesc}>
            Powered by Google Gemini and Casper MCP. Cargo acts as its own autonomous micro-business, managing its escrow keys, validating milestones, and enforcing SLAs.
          </p>
        </div>
        <div style={styles.featureCard} onClick={() => setActiveTab('about')}>
          <div style={styles.featureIconContainer}><Coins size={24} /></div>
          <h4 style={styles.featureTitle}>Smart Contract Escrow</h4>
          <p style={styles.featureDesc}>
            Built with Odra on Casper. Release funds milestone-by-milestone, or lock Carrier collateral automatically upon sensor threshold breaches.
          </p>
        </div>
        <div style={styles.featureCard} onClick={() => setActiveTab('support')}>
          <div style={styles.featureIconContainer}><Sliders size={24} /></div>
          <h4 style={styles.featureTitle}>Dynamic Simulation</h4>
          <p style={styles.featureDesc}>
            Step through shipments waypoint-by-waypoint, inject temperature spikes to simulate failures, and monitor how the AI agent responds and updates the ledger.
          </p>
        </div>
      </section>
    </div>
  );

  const renderConsoleView = () => (
    <main style={styles.mainGrid}>
      {/* Left Side: Map & Simulator & Casper Explorer */}
      <section style={styles.leftCol}>
        {/* Route map card */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <MapPin color="#0072FF" size={20} />
            <h2 style={styles.cardTitle}>Live Route Map Tracker</h2>
          </div>
          
          {/* Visual Route Track */}
          <div style={styles.mapMock}>
            <div style={styles.routeLine}></div>
            {[0, 1, 2, 3, 4].map((idx) => {
              const waypointNames = ['AMS', 'UTR', 'COL', 'FRA', 'MUN'];
              const isPassed = telemetry.waypoint_index >= idx;
              const isActive = telemetry.waypoint_index === idx;
              
              return (
                <div key={idx} style={{
                  ...styles.waypointNode,
                  background: isActive ? '#0072FF' : isPassed ? '#00F5D4' : '#1F2A40',
                  border: isActive ? '3px solid #FFF' : '1px solid #2A3B5C',
                  boxShadow: isActive ? '0 0 15px #0072FF' : 'none'
                }}>
                  <span style={styles.waypointLabel}>{waypointNames[idx]}</span>
                </div>
              );
            })}
            <div style={styles.transitText}>
              Active Checkpoint: <strong style={{ color: '#00F5D4' }}>{telemetry.waypoint_name}</strong>
            </div>
          </div>
        </div>

        {/* Simulator Control Panel */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <Sliders color="#00F5D4" size={20} />
            <h2 style={styles.cardTitle}>IoT Simulator Controls</h2>
          </div>
          <div style={styles.simulatorControls}>
            <button onClick={handleTick} style={styles.controlBtn}>
              <Activity size={16} /> Advance Waypoint
            </button>
            <button onClick={handleAnomaly} style={{ ...styles.controlBtn, borderColor: '#FF4757', color: '#FF4757' }}>
              <AlertTriangle size={16} /> Inject Temp Breach
            </button>
            <button onClick={handleReset} style={{ ...styles.controlBtn, borderColor: '#6B7280', color: '#9CA3AF' }}>
              <RefreshCw size={16} /> Reset Simulation
            </button>
          </div>
        </div>

        {/* Casper Explorer Panel (Hackathon addition) */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <Search color="#00F5D4" size={20} />
            <h2 style={styles.cardTitle}>Casper Live Block Explorer (CSPR.cloud)</h2>
          </div>
          <p style={{ fontSize: '12px', color: '#9CA3AF', margin: '0 0 14px 0', lineHeight: '1.4' }}>
            Click on transactions to review parameters, gas fees, and event signatures.
          </p>
          <div style={styles.explorerContainer}>
            {transactions.map((tx) => (
              <div key={tx.hash} style={styles.txRow} onClick={() => setSelectedTx(tx)}>
                <div style={styles.txHeader}>
                  <div style={styles.txStatusIcon}>
                    {tx.entrypoint === 'flag_breach' ? (
                      <AlertTriangle size={14} color="#FF4757" />
                    ) : (
                      <CheckCircle size={14} color="#00F5D4" />
                    )}
                  </div>
                  <div>
                    <div style={styles.txTitle}>{tx.entrypoint}</div>
                    <div style={styles.txHash}>{tx.hash.substring(0, 18)}...</div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={styles.txCost}>{tx.gas}</span>
                  <span style={tx.status === 'SUCCESS' ? styles.txBadgeSuccess : styles.txBadgeFailure}>
                    {tx.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Right Side: Telemetry, AI Console & DeFi */}
      <section style={styles.rightCol}>
        
        {/* Telemetry Status Cards */}
        <div style={styles.telemetryGrid}>
          <div style={styles.statCard}>
            <div style={styles.statHeader}>
              <Thermometer color={telemetry.temperature > 8.0 ? '#FF4757' : '#00F5D4'} size={20} />
              <span style={styles.statLabel}>Cargo Temperature</span>
            </div>
            <span style={{ 
              ...styles.statValue, 
              color: telemetry.temperature > 8.0 ? '#FF4757' : '#FFF' 
            }}>
              {telemetry.temperature}°C
            </span>
            <span style={styles.statSubText}>Limit: 8.0°C Max</span>
          </div>

          <div style={styles.statCard}>
            <div style={styles.statHeader}>
              <Droplets color="#00F5D4" size={20} />
              <span style={styles.statLabel}>Cargo Humidity</span>
            </div>
            <span style={styles.statValue}>{telemetry.humidity}%</span>
            <span style={styles.statSubText}>Ideal: 40-50%</span>
          </div>
        </div>

        {/* Escrow Status & Factoring */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <Coins color="#FFD700" size={20} />
            <h2 style={styles.cardTitle}>Odra CargoEscrow Ledger</h2>
          </div>
          <div style={styles.escrowDetails}>
            <div style={styles.escrowRow}>
              <span>Escrow State:</span>
              <span style={{ 
                color: escrowState.status === 'Transit' ? '#00F5D4' : '#9CA3AF',
                fontWeight: 'bold'
              }}>
                {escrowState.status.toUpperCase()}
              </span>
            </div>
            <div style={styles.escrowRow}>
              <span>Importer Funded (10k CSPR):</span>
              <span>{escrowState.isFunded ? <CheckCircle size={16} color="#00F5D4" /> : 'Pending'}</span>
            </div>
            <div style={styles.escrowRow}>
              <span>Carrier Collateral (2k CSPR):</span>
              <span>{escrowState.isCollateralDeposited ? <CheckCircle size={16} color="#00F5D4" /> : 'Pending'}</span>
            </div>
          </div>
        </div>

        {/* AI Agent Console Logs */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <Activity color="#00F5D4" size={20} />
            <h2 style={styles.cardTitle}>Autonomous AI Agent Console</h2>
          </div>
          <div style={styles.consoleLogs}>
            {agentLogs.map((log, i) => (
              <div key={i} style={styles.logLine}>
                {log}
              </div>
            ))}
          </div>
        </div>

      </section>
    </main>
  );

  const renderAboutView = () => (
    <div style={styles.aboutContainer}>
      <section style={styles.aboutHeader}>
        <h2 style={styles.aboutTitle}>What is SentientSupply?</h2>
        <p style={styles.aboutSubtitle}>A high-level view of our technology stack, architecture, and features.</p>
      </section>

      <div style={styles.aboutContentGrid}>
        <div style={styles.aboutTextSection}>
          <div style={styles.card}>
            <h3 style={styles.aboutHeading}>The Logistics Problem</h3>
            <p style={styles.aboutParagraph}>
              Cold chain logistics (pharmaceuticals, perishable foods) is highly sensitive. Standard transport relies on passive tracking: if cargo temperatures exceed safe thresholds, the damage is only discovered after delivery. Standard dispute resolution is slow, manual, and expensive.
            </p>
          </div>

          <div style={styles.card}>
            <h3 style={styles.aboutHeading}>Our Solution: Sentient Cargo</h3>
            <p style={styles.aboutParagraph}>
              SentientSupply creates an active entity out of the cargo. By equipping cargo with IoT sensors, linking it to a Gemini-powered autonomous agent, and delegating specific cryptographic permissions on the Casper Network, the cargo itself monitors its transit quality.
            </p>
            <p style={{...styles.aboutParagraph, marginTop: '12px'}}>
              If the cargo travels safely, the AI agent uses Casper MCP tools to invoke the `verify_milestone` entrypoint, triggering micro-payments to the carrier. If temperature breaches persist, the agent logs the breach on-chain, pausing the escrow and locking carrier collateral for dispute claims.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={styles.card}>
            <h3 style={styles.aboutHeading}>Core Technology</h3>
            <div style={styles.techBadgeContainer}>
              <div style={styles.techBadge}>
                <Shield size={20} color="#00F5D4" />
                <div>
                  <h4 style={styles.techBadgeTitle}>Casper Network</h4>
                  <p style={{ fontSize: '11px', color: '#9CA3AF', margin: 0 }}>Decentralized Web3 ledger</p>
                </div>
              </div>
              <div style={styles.techBadge}>
                <Cpu size={20} color="#00F5D4" />
                <div>
                  <h4 style={styles.techBadgeTitle}>Casper MCP</h4>
                  <p style={{ fontSize: '11px', color: '#9CA3AF', margin: 0 }}>AI agent-to-blockchain</p>
                </div>
              </div>
              <div style={styles.techBadge}>
                <Layers size={20} color="#00F5D4" />
                <div>
                  <h4 style={styles.techBadgeTitle}>Odra Framework</h4>
                  <p style={{ fontSize: '11px', color: '#9CA3AF', margin: 0 }}>Rust smart contracts</p>
                </div>
              </div>
              <div style={styles.techBadge}>
                <Coins size={20} color="#00F5D4" />
                <div>
                  <h4 style={styles.techBadgeTitle}>CSPR.click</h4>
                  <p style={{ fontSize: '11px', color: '#9CA3AF', margin: 0 }}>Wallet & signature delegation</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderSupportView = () => (
    <div style={styles.aboutContainer}>
      <section style={styles.aboutHeader}>
        <h2 style={styles.aboutTitle}>How to Use SentientSupply</h2>
        <p style={styles.aboutSubtitle}>Follow these step-by-step instructions to simulate and verify autonomous logistics.</p>
      </section>

      <div style={styles.supportGrid}>
        <div style={styles.stepContainer}>
          <div style={styles.stepCard}>
            <div style={styles.stepNumber}>1</div>
            <div style={styles.stepContent}>
              <h3 style={styles.stepTitle}>Start the Backend Telemetry Server</h3>
              <p style={styles.stepDesc}>
                The Express backend simulates real-time IoT events and coordinates simulated CSPR.cloud event streams.
              </p>
              <pre style={styles.codeSnippet}>
                cd backend{"\n"}
                npm install{"\n"}
                npm run dev
              </pre>
            </div>
          </div>

          <div style={styles.stepCard}>
            <div style={styles.stepNumber}>2</div>
            <div style={styles.stepContent}>
              <h3 style={styles.stepTitle}>Launch the Next.js Frontend</h3>
              <p style={styles.stepDesc}>
                This brings up the interactive glassmorphism telemetry dashboard.
              </p>
              <pre style={styles.codeSnippet}>
                cd frontend{"\n"}
                npm install{"\n"}
                npm run dev
              </pre>
            </div>
          </div>

          <div style={styles.stepCard}>
            <div style={styles.stepNumber}>3</div>
            <div style={styles.stepContent}>
              <h3 style={styles.stepTitle}>Authorize Wallet & Delegate Credentials</h3>
              <p style={styles.stepDesc}>
                In the **Agent Console** tab, click **Connect Wallet (CSPR.click)**. Once connected, click **Delegate Operational Key**. This acts as carrier-importer agreement to hand off operational signing weights to the cargo's autonomous agent.
              </p>
            </div>
          </div>

          <div style={styles.stepCard}>
            <div style={styles.stepNumber}>4</div>
            <div style={styles.stepContent}>
              <h3 style={styles.stepTitle}>Run the Autonomous AI Agent</h3>
              <p style={styles.stepDesc}>
                Start the Python monitoring agent, which polls sensor telemetry and triggers smart contract events based on environmental SLAs.
              </p>
              <pre style={styles.codeSnippet}>
                export GEMINI_API_KEY="your-api-key"{"\n"}
                cd agent{"\n"}
                python agent.py
              </pre>
            </div>
          </div>

          <div style={styles.stepCard}>
            <div style={styles.stepNumber}>5</div>
            <div style={styles.stepContent}>
              <h3 style={styles.stepTitle}>Simulate Shipments</h3>
              <p style={styles.stepDesc}>
                Use the **IoT Simulator Controls** panel in the **Agent Console** to click **Advance Waypoint** (simulates traveling) or **Inject Temp Breach** (spikes temperature above 8°C). Watch the agent logs catch the breach and register updates directly into the escrow ledger.
              </p>
            </div>
          </div>
        </div>

        <div style={styles.contactCard}>
          <h3 style={styles.contactTitle}>Queries & Support</h3>
          <p style={styles.contactText}>
            Experiencing issues or want to learn more about the integration? Feel free to contact our developer support team directly.
          </p>
          <div style={styles.emailBox}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Mail size={18} color="#00F5D4" />
              <span style={styles.emailText}>diveshchauuhan792004@gmail.com</span>
            </div>
            <button onClick={handleCopyEmail} style={styles.emailBtn} title="Copy email address">
              {copied ? <Check size={16} color="#00F5D4" /> : <Copy size={16} />}
            </button>
          </div>
          {copied && <span style={{ fontSize: '11px', color: '#00F5D4', alignSelf: 'flex-end', marginTop: '-10px' }}>Email copied to clipboard!</span>}
          
          <div style={styles.actionBtns}>
            <a 
              href="mailto:diveshchauuhan792004@gmail.com?subject=SentientSupply%20Support%20Query" 
              style={{ textDecoration: 'none' }}
            >
              <button style={{ ...styles.primaryBtn, width: '100%' }}>
                <Mail size={16} /> Open Email Client
              </button>
            </a>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div style={styles.container}>
      {/* Top Banner */}
      <header style={styles.header}>
        <div style={{ ...styles.logoGroup, cursor: 'pointer' }} onClick={() => setActiveTab('home')}>
          <Shield color="#00F5D4" size={28} />
          <h1 style={styles.title}>SentientSupply</h1>
          <span style={styles.badge}>Agentic RWA Protocol</span>
        </div>

        {/* Dynamic Navigation Bar Menu */}
        <nav style={styles.navMenu}>
          <button 
            onClick={() => setActiveTab('home')} 
            style={{ ...styles.navItem, ...(activeTab === 'home' ? styles.activeNavItem : {}) }}
          >
            <HomeIcon size={14} /> Home
          </button>
          <button 
            onClick={() => setActiveTab('console')} 
            style={{ ...styles.navItem, ...(activeTab === 'console' ? styles.activeNavItem : {}) }}
          >
            <Cpu size={14} /> Agent Console
          </button>
          <button 
            onClick={() => setActiveTab('about')} 
            style={{ ...styles.navItem, ...(activeTab === 'about' ? styles.activeNavItem : {}) }}
          >
            <BookOpen size={14} /> About
          </button>
          <button 
            onClick={() => setActiveTab('support')} 
            style={{ ...styles.navItem, ...(activeTab === 'support' ? styles.activeNavItem : {}) }}
          >
            <HelpCircle size={14} /> Support
          </button>
        </nav>

        <div style={styles.authGroup}>
          {!isConnected ? (
            <button onClick={handleConnectClick} style={styles.connectBtn}>
              Connect Wallet (CSPR.click)
            </button>
          ) : (
            <div style={styles.connectedDetails}>
              <span style={styles.walletDot}></span>
              <span style={styles.walletText}>cspr_user...9a2f</span>
              {!isDelegated && (
                <button onClick={handleDelegateClick} style={styles.delegateBtn}>
                  Delegate Operational Key
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Render selected view */}
      {activeTab === 'home' && renderHomeView()}
      {activeTab === 'console' && renderConsoleView()}
      {activeTab === 'about' && renderAboutView()}
      {activeTab === 'support' && renderSupportView()}

      {/* Casper transaction detail modal overlay */}
      {selectedTx && (
        <div style={styles.modalOverlay} onClick={() => setSelectedTx(null)}>
          <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalTitle}>
              <span>Deploy Details ({selectedTx.entrypoint})</span>
              <button style={styles.modalCloseBtn} onClick={() => setSelectedTx(null)}>✕</button>
            </div>
            <div style={styles.modalBody}>
              <div style={{ marginBottom: '12px' }}>
                <div style={styles.modalLabel}>Deploy Hash</div>
                <div style={{ fontFamily: 'monospace', fontSize: '11px', color: '#9CA3AF', wordBreak: 'break-all', background: 'rgba(0, 0, 0, 0.2)', padding: '6px', borderRadius: '4px' }}>
                  {selectedTx.hash}
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                <div>
                  <div style={styles.modalLabel}>Gas Fee Limit</div>
                  <div>{selectedTx.gas}</div>
                </div>
                <div>
                  <div style={styles.modalLabel}>Caller Principal</div>
                  <div style={{ fontFamily: 'monospace' }}>{selectedTx.caller}</div>
                </div>
              </div>
              <div style={{ marginBottom: '12px' }}>
                <div style={styles.modalLabel}>Timestamp</div>
                <div>{new Date(selectedTx.timestamp).toLocaleString()}</div>
              </div>
              <div>
                <div style={styles.modalLabel}>Deploy Runtime Parameters (JSON)</div>
                <pre style={styles.modalCode}>
                  {JSON.stringify(selectedTx.payload, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Inline Glassmorphism Styling System
const styles: { [key: string]: React.CSSProperties } = {
  container: {
    backgroundColor: '#0B0F19',
    color: '#FFF',
    fontFamily: '"Outfit", "Inter", sans-serif',
    minHeight: '100vh',
    padding: '24px'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid #1F2A40',
    paddingBottom: '16px',
    marginBottom: '24px'
  },
  logoGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px'
  },
  title: {
    fontSize: '24px',
    fontWeight: 700,
    margin: 0,
    background: 'linear-gradient(45deg, #0072FF, #00F5D4)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent'
  },
  badge: {
    background: '#1F2A40',
    color: '#00F5D4',
    fontSize: '11px',
    fontWeight: 600,
    padding: '4px 8px',
    borderRadius: '12px',
    textTransform: 'uppercase',
    letterSpacing: '0.5px'
  },
  navMenu: {
    display: 'flex',
    gap: '6px',
    background: 'rgba(25, 35, 56, 0.4)',
    border: '1px solid rgba(255, 255, 255, 0.05)',
    borderRadius: '24px',
    padding: '4px',
    backdropFilter: 'blur(10px)'
  },
  navItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    background: 'transparent',
    border: 'none',
    color: '#9CA3AF',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 500,
    padding: '8px 16px',
    borderRadius: '20px',
    transition: 'all 0.2s ease',
    outline: 'none'
  },
  activeNavItem: {
    background: 'linear-gradient(135deg, rgba(0, 114, 255, 0.25) 0%, rgba(0, 245, 212, 0.2) 100%)',
    color: '#00F5D4',
    border: '1px solid rgba(0, 245, 212, 0.25)',
    boxShadow: '0 0 12px rgba(0, 245, 212, 0.15)',
    fontWeight: 600
  },
  authGroup: {
    display: 'flex',
    alignItems: 'center'
  },
  connectBtn: {
    background: 'linear-gradient(135deg, #0072FF 0%, #00F5D4 100%)',
    border: 'none',
    borderRadius: '8px',
    color: '#FFF',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 600,
    padding: '10px 18px',
    boxShadow: '0 4px 15px rgba(0, 114, 255, 0.4)',
    transition: 'transform 0.2s ease'
  },
  connectedDetails: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    background: '#121926',
    border: '1px solid #1F2A40',
    padding: '6px 12px',
    borderRadius: '20px'
  },
  walletDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    backgroundColor: '#00F5D4'
  },
  walletText: {
    fontSize: '13px',
    color: '#9CA3AF'
  },
  delegateBtn: {
    background: '#1F2A40',
    border: '1px solid #00F5D4',
    color: '#00F5D4',
    cursor: 'pointer',
    fontSize: '11px',
    fontWeight: 600,
    padding: '4px 10px',
    borderRadius: '12px',
    marginLeft: '8px'
  },
  mainGrid: {
    display: 'grid',
    gridTemplateColumns: '1.2fr 1fr',
    gap: '24px'
  },
  leftCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px'
  },
  rightCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px'
  },
  card: {
    background: 'rgba(25, 35, 56, 0.4)',
    backdropFilter: 'blur(10px)',
    border: '1px solid rgba(255, 255, 255, 0.05)',
    borderRadius: '16px',
    padding: '20px'
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
    paddingBottom: '12px',
    marginBottom: '16px'
  },
  cardTitle: {
    fontSize: '16px',
    fontWeight: 600,
    margin: 0
  },
  mapMock: {
    height: '240px',
    background: '#090D16',
    borderRadius: '12px',
    border: '1px solid #1F2A40',
    position: 'relative',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0 40px'
  },
  routeLine: {
    position: 'absolute',
    left: '40px',
    right: '40px',
    height: '4px',
    backgroundColor: '#1F2A40',
    zIndex: 1
  },
  waypointNode: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    zIndex: 2,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    transition: 'all 0.3s ease'
  },
  waypointLabel: {
    position: 'absolute',
    bottom: '-24px',
    fontSize: '11px',
    color: '#9CA3AF',
    fontWeight: 500
  },
  transitText: {
    position: 'absolute',
    top: '16px',
    left: '16px',
    fontSize: '12px',
    color: '#9CA3AF'
  },
  simulatorControls: {
    display: 'flex',
    gap: '12px'
  },
  controlBtn: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    background: 'transparent',
    border: '1px solid #0072FF',
    color: '#0072FF',
    borderRadius: '8px',
    padding: '12px',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.2s ease'
  },
  telemetryGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '16px'
  },
  statCard: {
    background: 'rgba(25, 35, 56, 0.4)',
    border: '1px solid rgba(255, 255, 255, 0.05)',
    borderRadius: '16px',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  statHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
  },
  statLabel: {
    fontSize: '12px',
    color: '#9CA3AF',
    fontWeight: 500
  },
  statValue: {
    fontSize: '32px',
    fontWeight: 700,
    letterSpacing: '-0.5px'
  },
  statSubText: {
    fontSize: '11px',
    color: '#6B7280'
  },
  escrowDetails: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px'
  },
  escrowRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '13px',
    color: '#E5E7EB',
    borderBottom: '1px solid rgba(255, 255, 255, 0.03)',
    paddingBottom: '8px'
  },
  consoleLogs: {
    height: '140px',
    backgroundColor: '#070A10',
    border: '1px solid #1F2A40',
    borderRadius: '8px',
    padding: '12px',
    fontFamily: '"Courier New", Courier, monospace',
    fontSize: '11px',
    color: '#39FF14',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  logLine: {
    lineHeight: '1.4'
  },
  
  // Home View Styles
  homeContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px'
  },
  heroSection: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    padding: '64px 24px',
    background: 'radial-gradient(circle at 50% 50%, rgba(0, 114, 255, 0.12) 0%, transparent 70%)',
    borderRadius: '24px',
    border: '1px solid rgba(255, 255, 255, 0.03)'
  },
  heroBadge: {
    background: 'rgba(0, 245, 212, 0.1)',
    color: '#00F5D4',
    border: '1px solid rgba(0, 245, 212, 0.2)',
    fontSize: '12px',
    fontWeight: 600,
    padding: '6px 14px',
    borderRadius: '20px',
    marginBottom: '16px',
    letterSpacing: '1px',
    textTransform: 'uppercase'
  },
  heroTitle: {
    fontSize: '44px',
    fontWeight: 800,
    lineHeight: '1.2',
    margin: '0 0 16px 0',
    background: 'linear-gradient(135deg, #FFF 30%, #9CA3AF 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    letterSpacing: '-1px'
  },
  heroSubtitle: {
    fontSize: '16px',
    color: '#9CA3AF',
    maxWidth: '720px',
    margin: '0 auto 32px auto',
    lineHeight: '1.6'
  },
  heroCtaBtn: {
    background: 'linear-gradient(135deg, #0072FF 0%, #00F5D4 100%)',
    color: '#FFF',
    border: 'none',
    borderRadius: '24px',
    padding: '14px 32px',
    fontSize: '15px',
    fontWeight: 600,
    cursor: 'pointer',
    boxShadow: '0 4px 20px rgba(0, 114, 255, 0.4)',
    transition: 'all 0.3s ease',
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
  },
  featureGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '24px'
  },
  featureCard: {
    background: 'rgba(25, 35, 56, 0.4)',
    backdropFilter: 'blur(10px)',
    border: '1px solid rgba(255, 255, 255, 0.05)',
    borderRadius: '16px',
    padding: '24px',
    transition: 'all 0.3s ease',
    cursor: 'pointer'
  },
  featureIconContainer: {
    width: '48px',
    height: '48px',
    borderRadius: '12px',
    background: 'rgba(0, 114, 255, 0.1)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '16px',
    color: '#00F5D4'
  },
  featureTitle: {
    fontSize: '18px',
    fontWeight: 600,
    margin: '0 0 8px 0',
    color: '#FFF'
  },
  featureDesc: {
    fontSize: '14px',
    color: '#9CA3AF',
    lineHeight: '1.5',
    margin: 0
  },
  diagramContainer: {
    background: 'rgba(25, 35, 56, 0.2)',
    border: '1px solid rgba(255, 255, 255, 0.04)',
    borderRadius: '20px',
    padding: '32px'
  },
  diagramTitle: {
    fontSize: '20px',
    fontWeight: 700,
    textAlign: 'center',
    marginBottom: '28px',
    background: 'linear-gradient(45deg, #0072FF, #00F5D4)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent'
  },
  diagramFlow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '16px'
  },
  diagramNode: {
    flex: '1 1 160px',
    background: 'rgba(25, 35, 56, 0.8)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: '12px',
    padding: '16px',
    textAlign: 'center',
    boxShadow: '0 4px 10px rgba(0, 0, 0, 0.3)',
    cursor: 'pointer',
    transition: 'all 0.3s ease'
  },
  diagramNodeActive: {
    border: '1px solid rgba(0, 245, 212, 0.25)',
    boxShadow: '0 0 12px rgba(0, 245, 212, 0.08)'
  },
  diagramNodeTitle: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#00F5D4',
    marginBottom: '4px',
    textTransform: 'uppercase',
    letterSpacing: '0.5px'
  },
  diagramNodeDesc: {
    fontSize: '11px',
    color: '#9CA3AF',
    margin: 0
  },
  diagramArrow: {
    color: '#00F5D4',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },

  // About View Styles
  aboutContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '32px'
  },
  aboutHeader: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  aboutTitle: {
    fontSize: '28px',
    fontWeight: 700,
    margin: 0,
    background: 'linear-gradient(45deg, #0072FF, #00F5D4)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent'
  },
  aboutSubtitle: {
    fontSize: '15px',
    color: '#9CA3AF',
    margin: 0
  },
  aboutContentGrid: {
    display: 'grid',
    gridTemplateColumns: '1.4fr 1fr',
    gap: '24px'
  },
  aboutTextSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px'
  },
  aboutHeading: {
    fontSize: '18px',
    fontWeight: 600,
    margin: '0 0 12px 0',
    color: '#00F5D4'
  },
  aboutParagraph: {
    fontSize: '14px',
    color: '#E5E7EB',
    lineHeight: '1.6',
    margin: 0
  },
  techBadgeContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px'
  },
  techBadge: {
    background: 'rgba(25, 35, 56, 0.5)',
    border: '1px solid rgba(255, 255, 255, 0.05)',
    borderRadius: '12px',
    padding: '16px',
    display: 'flex',
    alignItems: 'center',
    gap: '14px'
  },
  techBadgeTitle: {
    fontSize: '14px',
    fontWeight: 600,
    color: '#FFF',
    margin: '0 0 2px 0'
  },

  // Support View Styles
  supportGrid: {
    display: 'grid',
    gridTemplateColumns: '1.5fr 1fr',
    gap: '24px'
  },
  stepContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px'
  },
  stepCard: {
    background: 'rgba(25, 35, 56, 0.4)',
    border: '1px solid rgba(255, 255, 255, 0.05)',
    borderRadius: '16px',
    padding: '24px',
    display: 'flex',
    gap: '20px'
  },
  stepNumber: {
    width: '36px',
    height: '36px',
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #0072FF 0%, #00F5D4 100%)',
    color: '#FFF',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '16px',
    fontWeight: 700,
    flexShrink: 0
  },
  stepContent: {
    flex: 1
  },
  stepTitle: {
    fontSize: '17px',
    fontWeight: 600,
    margin: '0 0 6px 0',
    color: '#FFF'
  },
  stepDesc: {
    fontSize: '14px',
    color: '#9CA3AF',
    margin: '0 0 12px 0',
    lineHeight: '1.5'
  },
  codeSnippet: {
    background: '#070A10',
    border: '1px solid #1F2A40',
    borderRadius: '8px',
    padding: '12px 16px',
    fontFamily: '"Courier New", Courier, monospace',
    fontSize: '12px',
    color: '#39FF14',
    overflowX: 'auto',
    margin: '8px 0 0 0',
    lineHeight: '1.4'
  },
  contactCard: {
    background: 'rgba(25, 35, 56, 0.4)',
    backdropFilter: 'blur(10px)',
    border: '1px solid rgba(255, 255, 255, 0.05)',
    borderRadius: '16px',
    padding: '28px 24px',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    height: 'fit-content'
  },
  contactTitle: {
    fontSize: '20px',
    fontWeight: 700,
    margin: 0,
    color: '#00F5D4'
  },
  contactText: {
    fontSize: '14px',
    color: '#9CA3AF',
    lineHeight: '1.6',
    margin: 0
  },
  emailBox: {
    background: 'rgba(0, 0, 0, 0.25)',
    border: '1px solid rgba(255, 255, 255, 0.06)',
    borderRadius: '10px',
    padding: '14px 16px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px'
  },
  emailText: {
    fontSize: '13px',
    color: '#E5E7EB',
    fontWeight: 500,
    wordBreak: 'break-all'
  },
  emailBtn: {
    background: 'transparent',
    border: 'none',
    color: '#00F5D4',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '6px',
    borderRadius: '6px',
    transition: 'background 0.2s ease'
  },
  actionBtns: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    marginTop: '6px'
  },
  primaryBtn: {
    background: 'linear-gradient(135deg, #0072FF 0%, #00F5D4 100%)',
    color: '#FFF',
    border: 'none',
    borderRadius: '8px',
    padding: '12px',
    fontSize: '14px',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    boxShadow: '0 4px 15px rgba(0, 114, 255, 0.3)',
    transition: 'all 0.3s ease'
  },

  // Casper Block Explorer styles
  explorerContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    maxHeight: '260px',
    overflowY: 'auto',
    paddingRight: '4px'
  },
  txRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    background: 'rgba(7, 10, 16, 0.4)',
    border: '1px solid rgba(255, 255, 255, 0.04)',
    borderRadius: '10px',
    padding: '10px 14px',
    cursor: 'pointer',
    transition: 'all 0.2s ease'
  },
  txStatusIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '24px',
    height: '24px',
    borderRadius: '50%',
    background: 'rgba(255, 255, 255, 0.03)'
  },
  txHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px'
  },
  txTitle: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#E5E7EB'
  },
  txHash: {
    fontSize: '11px',
    color: '#6B7280',
    fontFamily: '"Courier New", Courier, monospace',
    marginTop: '2px'
  },
  txCost: {
    fontSize: '12px',
    color: '#00F5D4',
    fontWeight: 600
  },
  txBadgeSuccess: {
    background: 'rgba(0, 245, 212, 0.1)',
    color: '#00F5D4',
    fontSize: '10px',
    padding: '2px 8px',
    borderRadius: '12px',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.5px'
  },
  txBadgeFailure: {
    background: 'rgba(255, 71, 87, 0.15)',
    color: '#FF4757',
    fontSize: '10px',
    padding: '2px 8px',
    borderRadius: '12px',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.5px'
  },

  // Modal styles
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(7, 10, 16, 0.85)',
    backdropFilter: 'blur(4px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: '16px'
  },
  modalContent: {
    background: '#0D1322',
    border: '1px solid #1F2A40',
    borderRadius: '16px',
    padding: '24px',
    width: '100%',
    maxWidth: '520px',
    boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)'
  },
  modalTitle: {
    fontSize: '18px',
    fontWeight: 700,
    margin: '0 0 20px 0',
    color: '#00F5D4',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  modalCloseBtn: {
    background: 'rgba(255, 255, 255, 0.05)',
    border: 'none',
    color: '#9CA3AF',
    cursor: 'pointer',
    width: '28px',
    height: '28px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'background 0.2s'
  },
  modalBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px'
  },
  modalLabel: {
    fontSize: '12px',
    fontWeight: 600,
    color: '#9CA3AF',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginBottom: '6px'
  },
  modalCode: {
    background: '#070A10',
    border: '1px solid #1F2A40',
    borderRadius: '8px',
    padding: '16px',
    fontFamily: '"Courier New", Courier, monospace',
    fontSize: '12px',
    color: '#39FF14',
    overflowY: 'auto',
    maxHeight: '220px',
    margin: 0,
    lineHeight: '1.4'
  }
};
