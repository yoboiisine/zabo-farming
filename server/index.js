import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { SerialService } from './services/serial.js';
import { SimulatorService } from './services/simulator.js';
import path from 'path';
import { fileURLToPath } from 'url';
import { timingSafeEqual } from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ─── Deployment configuration ────────────────────────────────────────────────
// Local dev defaults preserve the original behaviour (simulation mode, static
// dist serving). Production (Render) sets NODE_ENV=production,
// DEPLOY_MODE=esp32, SERVE_FRONTEND=false, CORS_ORIGINS and ESP32_TOKEN.
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const SERVE_FRONTEND = process.env.SERVE_FRONTEND !== 'false';
const DEPLOY_MODE = (process.env.DEPLOY_MODE || process.env.DEFAULT_MODE || '').toLowerCase();
const JOINED_MODES = ['serial', 'simulation', 'esp32'];
const INITIAL_MODE = JOINED_MODES.includes(DEPLOY_MODE)
  ? DEPLOY_MODE
  : (IS_PRODUCTION ? 'esp32' : 'simulation');
const ESP32_TOKEN = process.env.ESP32_TOKEN || process.env.DEVICE_TOKEN || '';

const CORS_ORIGINS = (process.env.CORS_ORIGINS || process.env.ALLOWED_ORIGINS || '')
  .split(',').map((o) => o.trim()).filter(Boolean);

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (CORS_ORIGINS.includes('*') && !IS_PRODUCTION) return true;
  if (CORS_ORIGINS.includes(origin)) return true;
  // Deployed Vercel frontends (production + preview) and local dev servers.
  if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  return false;
}

const corsOrigin = (origin, callback) => {
  // Disallowed origins get no CORS headers (browser blocks them) instead of
  // an error, which would turn expected rejects into 500 responses.
  callback(null, isAllowedOrigin(origin));
};

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST']
  }
});

app.use(cors({ origin: corsOrigin }));
app.use(express.json());

// Health check for Render (must not sit behind the SPA/static fallback).
app.get(['/healthz', '/api/health'], (req, res) => {
  res.json({ status: 'ok', mode: currentMode, isCollecting, timestamp: Date.now() });
});

// Serve static frontend only when not running as API-only (local prod build).
if (SERVE_FRONTEND) {
  app.use(express.static(path.join(__dirname, '../dist')));
}

function tokensMatch(provided) {
  if (!provided || !ESP32_TOKEN) return false;
  const a = Buffer.from(String(provided));
  const b = Buffer.from(ESP32_TOKEN);
  return a.length === b.length && timingSafeEqual(a, b);
}

function requireDeviceToken(req, res, next) {
  if (!ESP32_TOKEN) {
    // Fail closed in production; stay permissive for local development.
    if (IS_PRODUCTION) {
      return res.status(503).json({ error: 'ESP32 token not configured on server' });
    }
    return next();
  }
  const headerToken = req.get('x-device-token')
    || (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!tokensMatch(headerToken)) {
    return res.status(401).json({ error: 'Unauthorized: invalid device token' });
  }
  return next();
}

// Simulation, serial and mode-switching are local/machine features only.
function productionGuard(req, res, next) {
  if (IS_PRODUCTION) {
    return res.status(403).json({ error: 'Disabled in production (ESP32 mode)' });
  }
  return next();
}

// ─── State ───────────────────────────────────────────────────────────────────
let currentMode = INITIAL_MODE; // 'serial' | 'simulation' | 'esp32'
let latestReading = null;
let isCollecting = false;

const serialService = new SerialService();
const simulatorService = new SimulatorService();

// ─── Data broadcast ──────────────────────────────────────────────────────────
function broadcastReading(reading) {
  latestReading = reading;
  io.emit('sensor-data', reading);
}

// ─── Serial service callbacks ────────────────────────────────────────────────
serialService.on('data', (reading) => {
  if (currentMode === 'serial' && isCollecting) {
    broadcastReading(reading);
  }
});

serialService.on('error', (error) => {
  io.emit('serial-error', { message: error });
});

// ─── Simulator service callbacks ─────────────────────────────────────────────
simulatorService.onData((reading) => {
  if (currentMode === 'simulation' && isCollecting) {
    broadcastReading(reading);
  }
});

// ─── Mode switching ──────────────────────────────────────────────────────────
function setMode(mode) {
  // Stop current services
  serialService.stop();
  simulatorService.stop();

  currentMode = mode;
  isCollecting = true;

  switch (mode) {
    case 'serial':
      // Serial will be started when a port is selected
      isCollecting = false;
      break;
    case 'simulation':
      simulatorService.start();
      break;
    case 'esp32':
      // ESP32 mode waits for incoming HTTP POST requests
      isCollecting = true;
      break;
  }

  io.emit('mode-changed', { mode, isCollecting });
}

// ─── API Routes ──────────────────────────────────────────────────────────────

// Get current status
app.get('/api/status', (req, res) => {
  res.json({
    mode: currentMode,
    isCollecting,
    latestReading,
    serialPorts: IS_PRODUCTION ? [] : serialService.getAvailablePorts(),
    production: IS_PRODUCTION
  });
});

// Set operating mode
app.post('/api/mode', productionGuard, (req, res) => {
  const { mode } = req.body;
  if (!['serial', 'simulation', 'esp32'].includes(mode)) {
    return res.status(400).json({ error: 'Invalid mode' });
  }
  setMode(mode);
  res.json({ success: true, mode });
});

// List available serial ports
app.get('/api/serial/ports', productionGuard, async (req, res) => {
  try {
    const ports = await serialService.listPorts();
    res.json({ ports });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Connect to serial port
app.post('/api/serial/connect', productionGuard, async (req, res) => {
  const { portPath, baudRate = 9600 } = req.body;
  if (!portPath) {
    return res.status(400).json({ error: 'Port path required' });
  }
  try {
    await serialService.connect(portPath, baudRate);
    currentMode = 'serial';
    isCollecting = true;
    io.emit('mode-changed', { mode: 'serial', isCollecting: true });
    res.json({ success: true, port: portPath });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Disconnect serial
app.post('/api/serial/disconnect', productionGuard, (req, res) => {
  serialService.disconnect();
  isCollecting = false;
  io.emit('mode-changed', { mode: currentMode, isCollecting: false });
  res.json({ success: true });
});

// ESP32 endpoint - receives sensor readings via HTTP POST (device-token protected)
app.post('/api/esp32/data', requireDeviceToken, (req, res) => {
  if (currentMode !== 'esp32') {
    return res.status(400).json({ error: 'Not in ESP32 mode. Switch to ESP32 mode first.' });
  }

  const { moisture, raw, sensorPin } = req.body;

  // Validate reading
  if (moisture === undefined || moisture === null) {
    return res.status(400).json({ error: 'Moisture value required' });
  }

  const moistureValue = parseFloat(moisture);
  if (isNaN(moistureValue) || moistureValue < 0 || moistureValue > 100) {
    return res.status(400).json({ error: 'Moisture must be between 0 and 100' });
  }

  const reading = {
    moisture: moistureValue,
    raw: raw !== undefined ? parseInt(raw) : null,
    sensorPin: sensorPin || 'A0',
    timestamp: Date.now(),
    source: 'esp32'
  };

  broadcastReading(reading);
  res.json({ success: true });
});

// ─── WebSocket connection ────────────────────────────────────────────────────
io.on('connection', (socket) => {
  console.log('Dashboard client connected:', socket.id);

  // Send current state on connect
  socket.emit('initial-state', {
    mode: currentMode,
    isCollecting,
    latestReading
  });

  socket.on('disconnect', () => {
    console.log('Dashboard client disconnected:', socket.id);
  });
});

// ─── SPA fallback (only when serving the frontend from this process) ───────
if (SERVE_FRONTEND) {
  app.use((req, res) => {
    res.sendFile(path.join(__dirname, '../dist/index.html'));
  });
} else {
  app.use((req, res) => {
    res.status(404).json({ error: 'Not found (API-only deployment)' });
  });
}

// ─── Start server ────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || '0.0.0.0';
httpServer.listen(PORT, HOST, () => {
  console.log(`\n🌱 Soil Moisture Monitor Backend`);
  console.log(`   Server running on http://${HOST}:${PORT}`);
  console.log(`   ESP32 endpoint: POST http://localhost:${PORT}/api/esp32/data`);
  console.log(`   Health check: GET /healthz`);
  console.log(`   Frontend serving: ${SERVE_FRONTEND ? 'yes' : 'no (API-only)'}`);
  console.log(`\n   Modes available: serial | simulation | esp32\n`);

  // Production deployments start in ESP32 mode; local dev keeps simulation.
  setMode(INITIAL_MODE);
});
