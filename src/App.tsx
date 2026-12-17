import { useState, useEffect, useCallback, useRef } from 'react';
import { AnimatePresence, cubicBezier, motion, useReducedMotion, type Variants } from 'framer-motion';
import { AlertTriangle, Droplet } from 'lucide-react';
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

// The ESP32 posts every READ_INTERVAL_MS (250-1000 ms). A gap longer than this
// means the device stopped reporting; the backend keeps isCollecting = true
// for the whole esp32 mode, so freshness of the readings is the only reliable
// liveness signal. 10 s tolerates brief Wi-Fi/network stalls.
const DEVICE_STALE_MS = 10000;

export interface SerialPort {
  path: string;
  manufacturer: string;
  vendorId?: string;
  productId?: string;
}

const easeOut = cubicBezier(0.22, 1, 0.36, 1);

function App() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [mode, setMode] = useState<OperatingMode>('simulation');
  const [isCollecting, setIsCollecting] = useState(false);
  const [latestReading, setLatestReading] = useState<SensorReading | null>(null);
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [connected, setConnected] = useState(false);
  // Client-side arrival time of the last reading received over the socket. Not
  // taken from reading.timestamp, which comes from the server clock and would
  // break if the viewer's clock is skewed.
  const [lastReadingAt, setLastReadingAt] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const [serialPorts, setSerialPorts] = useState<SerialPort[]>([]);
  // null = not known yet; hidden until we confirm the backend allows switching,
  // so dead buttons never flash while /api/status is in flight (e.g. cold start).
  const [isProduction, setIsProduction] = useState<boolean | null>(null);
  const maxReadings = 60; // Keep last 60 readings for chart
  const readingsRef = useRef<SensorReading[]>([]);
  const pendingReadingsRef = useRef<SensorReading[]>([]);
  const prefersReduced = useReducedMotion();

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
      setLastReadingAt(Date.now());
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

  // Tick once a second so the liveness badge expires on its own when readings
  // stop arriving, even if no further socket events occur. Background tabs
  // throttle timers, so also re-check when the tab becomes visible again.
  useEffect(() => {
    const tick = () => setNowMs(Date.now());
    const id = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  // Production deployments are ESP32-only: the backend refuses mode switches
  // with 403, so hide the selector instead of showing dead buttons.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(apiUrl('/api/status'));
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setIsProduction(Boolean(data.production));
      } catch (err) {
        console.error('Failed to fetch deployment status:', err);
      }
    })();
    return () => {
      cancelled = true;
    };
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
      } else {
        setError(data.error || 'Failed to change mode');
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

  // One orchestrated page-load reveal; no per-card animation after that.
  const containerVariants: Variants = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: prefersReduced ? 0 : 0.07,
        delayChildren: prefersReduced ? 0 : 0.05
      }
    }
  };

  const itemVariants: Variants = {
    hidden: prefersReduced ? { opacity: 1 } : { opacity: 0, y: 10 },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: prefersReduced ? 0 : 0.5, ease: easeOut }
    }
  };

  // Device liveness is freshness of readings, not the socket: the backend
  // reports isCollecting = true for the whole esp32 mode, even with no device.
  const deviceLive =
    connected && lastReadingAt !== null && nowMs - lastReadingAt < DEVICE_STALE_MS;

  return (
    <div>
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-slate-200/70 bg-white/75 backdrop-blur-xl">
        <div className="shell flex items-center justify-between gap-3 py-3 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-emerald-500 to-emerald-600 text-white shadow-sm shadow-emerald-600/25 ring-1 ring-inset ring-white/20">
              <Droplet size={17} strokeWidth={2.25} />
            </span>
            <div className="min-w-0 leading-tight">
              <h1 className="text-[15px] font-semibold tracking-tight text-slate-900">Soil Monitor</h1>
              {/* Decorative, and it wraps the header to two rows on a phone. */}
              <p className="hidden truncate text-[11px] font-medium text-slate-500 sm:block">Real-time moisture tracking</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <div
              className={`flex items-center gap-2 whitespace-nowrap rounded-full border px-2.5 py-1.5 text-[11px] font-semibold sm:px-3 ${
                deviceLive
                  ? 'border-emerald-200 bg-emerald-50/80 text-emerald-700'
                  : connected
                    ? 'border-amber-200 bg-amber-50/80 text-amber-700'
                    : 'border-rose-200 bg-rose-50/80 text-rose-600'
              }`}
              title={
                deviceLive
                  ? 'The device is sending readings'
                  : connected
                    ? 'The server is reachable but no readings are arriving'
                    : 'The server is unreachable'
              }
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  deviceLive
                    ? 'live-dot bg-emerald-500'
                    : connected
                      ? 'bg-amber-400'
                      : 'bg-rose-400'
                }`}
              />
              {deviceLive ? 'Connected' : connected ? 'Waiting for device' : 'Disconnected'}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="shell py-6 sm:py-8">
        <AnimatePresence initial={false}>
          {error && (
            <motion.div
              key="error"
              role="alert"
              initial={prefersReduced ? false : { opacity: 0, y: -6, height: 0 }}
              animate={{ opacity: 1, y: 0, height: 'auto' }}
              exit={{ opacity: 0, y: -6, height: 0 }}
              transition={{ duration: prefersReduced ? 0 : 0.28, ease: easeOut }}
              className="overflow-hidden"
            >
              <div className="mb-4 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 px-4 py-3.5 text-sm text-rose-700 sm:mb-5">
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-rose-500" />
                <p className="min-w-0 leading-relaxed [overflow-wrap:anywhere]">{error}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div variants={containerVariants} initial="hidden" animate="show">
          {isProduction === false && (
            <motion.div variants={itemVariants}>
              <ModeSelector currentMode={mode} onModeChange={changeMode} disabled={!connected} />
            </motion.div>
          )}

          {mode === 'serial' && (
            <motion.div variants={itemVariants}>
              <ConnectionPanel
                ports={serialPorts}
                isCollecting={isCollecting}
                onConnect={connectSerial}
                onDisconnect={disconnectSerial}
                onRefreshPorts={fetchSerialPorts}
              />
            </motion.div>
          )}

          <motion.div variants={itemVariants}>
            <Dashboard
              reading={latestReading}
              readings={readings}
              mode={mode}
              isCollecting={isCollecting}
              deviceLive={deviceLive}
            />
          </motion.div>
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="shell safe-bottom pt-2">
        <div className="border-t border-slate-200/70 pt-5 text-center">
          <p className="text-[11px] font-medium text-slate-500 [overflow-wrap:anywhere]">
            {mode === 'esp32' && (
              <span>ESP32 endpoint: <code className="rounded-md border border-slate-200 bg-slate-100/80 px-1.5 py-0.5 font-mono text-[10.5px] text-slate-600">POST /api/esp32/data</code> with <code className="rounded-md border border-slate-200 bg-slate-100/80 px-1.5 py-0.5 font-mono text-[10.5px] text-slate-600">{"{ \"moisture\": 0-100 }"}</code></span>
            )}
            {mode === 'simulation' && (
              <span>Generating realistic mock data for testing</span>
            )}
            {mode === 'serial' && (
              <span>Reading from Arduino via serial port</span>
            )}
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
