import { useState, useEffect, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import Dashboard from './components/Dashboard';
import ModeSelector from './components/ModeSelector';
import ConnectionPanel from './components/ConnectionPanel';

export type OperatingMode = 'serial' | 'simulation' | 'esp32';

export interface SensorReading {
  moisture: number;
  raw: number | null;
  sensorPin: string;
  timestamp: number;
  source: 'serial' | 'simulation' | 'esp32';
}

// Backend origin: VITE_API_BASE_URL on Vercel (Render URL), empty locally
// (Vite proxy / same-origin serving handles /api and /socket.io).
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const apiUrl = (path: string) => `${API_BASE_URL}${path}`;

export interface SerialPort {
  path: string;
  manufacturer: string;
  vendorId?: string;
  productId?: string;
}

function App() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [mode, setMode] = useState<OperatingMode>('simulation');
  const [isCollecting, setIsCollecting] = useState(false);
  const [latestReading, setLatestReading] = useState<SensorReading | null>(null);
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serialPorts, setSerialPorts] = useState<SerialPort[]>([]);
  const maxReadings = 60; // Keep last 60 readings for chart
  const readingsRef = useRef<SensorReading[]>([]);
  const pendingReadingsRef = useRef<SensorReading[]>([]);

  // Initialize socket connection
  useEffect(() => {
    // Dev: Vite proxy / same origin. Deployed: VITE_API_BASE_URL (Render),
    // never the Vercel origin. Keep retrying indefinitely with backoff so a
    // sleeping free-tier backend / transient network drop recovers on its own.
    const newSocket = io(API_BASE_URL || window.location.origin, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: Infinity
    });

    newSocket.on('connect', () => {
      setConnected(true);
      setError(null);
    });

    newSocket.on('disconnect', () => {
      setConnected(false);
    });

    newSocket.on('connect_error', (err) => {
      setError(`Connection failed: ${err.message}`);
      setConnected(false);
    });

    newSocket.on('initial-state', (state) => {
      setMode(state.mode);
      setIsCollecting(state.isCollecting);
      if (state.latestReading) {
        setLatestReading(state.latestReading);
      }
    });

    newSocket.on('sensor-data', (reading: SensorReading) => {
      // Buffer incoming readings; the UI flushes them on a fixed cadence
      // so high-rate serial streams never queue up re-renders.
      pendingReadingsRef.current.push(reading);
    });

    newSocket.on('mode-changed', ({ mode: newMode, isCollecting: collecting }) => {
      setMode(newMode);
      setIsCollecting(collecting);
    });

    newSocket.on('serial-error', ({ message }) => {
      setError(message);
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, []);

  // Flush buffered readings to the UI at ~5 updates/sec (worst-case delay
  // 200ms), keeping the dashboard responsive even on fast serial streams.
  useEffect(() => {
    const FLUSH_INTERVAL_MS = 200;
    const id = window.setInterval(() => {
      const pending = pendingReadingsRef.current;
      if (pending.length === 0) return;
      pendingReadingsRef.current = [];
      setLatestReading(pending[pending.length - 1]);
      setReadings(prev => {
        const combined = prev.concat(pending);
        const next = combined.length > maxReadings
          ? combined.slice(combined.length - maxReadings)
          : combined;
        readingsRef.current = next;
        return next;
      });
    }, FLUSH_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, []);

  // Fetch serial ports
  const fetchSerialPorts = useCallback(async () => {
    try {
      const res = await fetch(apiUrl('/api/serial/ports'));
      const data = await res.json();
      setSerialPorts(data.ports || []);
    } catch (err) {
      console.error('Failed to fetch serial ports:', err);
    }
  }, []);

  // Change mode
  const changeMode = useCallback(async (newMode: OperatingMode) => {
    try {
      const res = await fetch(apiUrl('/api/mode'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: newMode })
      });
      const data = await res.json();
      if (data.success) {
        setMode(newMode);
        setError(null);
        if (newMode === 'serial') {
          fetchSerialPorts();
        }
      }
    } catch (err) {
      setError('Failed to change mode');
    }
  }, [fetchSerialPorts]);

  // Connect to serial port
  const connectSerial = useCallback(async (portPath: string, baudRate: number = 9600) => {
    try {
      setError(null);
      const res = await fetch(apiUrl('/api/serial/connect'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ portPath, baudRate })
      });
      const data = await res.json();
      if (data.success) {
        setMode('serial');
        setIsCollecting(true);
      } else {
        setError(data.error || 'Failed to connect');
      }
    } catch (err) {
      setError('Failed to connect to serial port');
    }
  }, []);

  // Disconnect serial
  const disconnectSerial = useCallback(async () => {
    try {
      const res = await fetch(apiUrl('/api/serial/disconnect'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (data.success) {
        setIsCollecting(false);
      }
    } catch (err) {
      setError('Failed to disconnect');
    }
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22c-4-3-8-6-8-10a8 8 0 0 1 16 0c0 4-4 7-8 10z"/>
                <circle cx="12" cy="12" r="3"/>
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-semibold text-slate-900 tracking-tight">Soil Monitor</h1>
              <p className="text-xs text-slate-400">Real-time moisture tracking</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium ${
              connected ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'
            }`}>
              <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-500 pulse-dot' : 'bg-rose-400'}`}></span>
              {connected ? 'Connected' : 'Disconnected'}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-6 py-8">
        {error && (
          <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-700 fade-in">
            <div className="flex items-center gap-2">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              {error}
            </div>
          </div>
        )}

        {/* Mode Selector */}
        <ModeSelector currentMode={mode} onModeChange={changeMode} disabled={!connected} />

        {/* Connection Panel for Serial Mode */}
        {mode === 'serial' && (
          <ConnectionPanel
            ports={serialPorts}
            isCollecting={isCollecting}
            onConnect={connectSerial}
            onDisconnect={disconnectSerial}
            onRefreshPorts={fetchSerialPorts}
          />
        )}

        {/* Dashboard */}
        <Dashboard
          reading={latestReading}
          readings={readings}
          mode={mode}
          isCollecting={isCollecting}
          connected={connected}
        />
      </main>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto px-6 py-6 text-center">
        <p className="text-xs text-slate-400">
          {mode === 'esp32' && (
            <span>ESP32 endpoint: <code className="bg-slate-100 px-2 py-0.5 rounded text-slate-600">POST /api/esp32/data</code> with <code className="bg-slate-100 px-2 py-0.5 rounded text-slate-600">{"{ \"moisture\": 0-100 }"}</code></span>
          )}
          {mode === 'simulation' && (
            <span>Generating realistic mock data for testing</span>
          )}
          {mode === 'serial' && (
            <span>Reading from Arduino via serial port</span>
          )}
        </p>
      </footer>
    </div>
  );
}

export default App;
