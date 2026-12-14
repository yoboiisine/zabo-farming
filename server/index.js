import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { SerialService } from './services/serial.js';
import { SimulatorService } from './services/simulator.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

app.use(cors());
app.use(express.json());

// Serve static frontend in production
app.use(express.static(path.join(__dirname, '../dist')));

// ─── State ───────────────────────────────────────────────────────────────────
let currentMode = 'simulation'; // 'serial' | 'simulation' | 'esp32'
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
    serialPorts: serialService.getAvailablePorts()
  });
});

// Set operating mode
app.post('/api/mode', (req, res) => {
  const { mode } = req.body;
  if (!['serial', 'simulation', 'esp32'].includes(mode)) {
    return res.status(400).json({ error: 'Invalid mode' });
  }
  setMode(mode);
  res.json({ success: true, mode });
});

// List available serial ports
app.get('/api/serial/ports', async (req, res) => {
  try {
    const ports = await serialService.listPorts();
    res.json({ ports });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Connect to serial port
app.post('/api/serial/connect', async (req, res) => {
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
app.post('/api/serial/disconnect', (req, res) => {
  serialService.disconnect();
  isCollecting = false;
  io.emit('mode-changed', { mode: currentMode, isCollecting: false });
  res.json({ success: true });
});

// ESP32 endpoint - receives sensor readings via HTTP POST
app.post('/api/esp32/data', (req, res) => {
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

// ─── SPA fallback ────────────────────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../dist/index.html'));
});

// ─── Start server ────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`\n🌱 Soil Moisture Monitor Backend`);
  console.log(`   Server running on http://localhost:${PORT}`);
  console.log(`   ESP32 endpoint: POST http://localhost:${PORT}/api/esp32/data`);
  console.log(`\n   Modes available: serial | simulation | esp32\n`);
  
  // Auto-start simulation mode
  setMode('simulation');
});
