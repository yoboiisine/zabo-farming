# 🌱 Soil Moisture Monitor

A premium, minimal soil-moisture monitoring web application with real-time data visualization.

## Features

- **Three operating modes:**
  - **Arduino Serial** — Read live sensor data from Arduino/microcontrollers via USB serial
  - **Simulation** — Generate realistic, continuously changing mock sensor readings
  - **ESP32 Wi-Fi** — Receive live readings wirelessly via HTTP POST endpoint

- **Real-time dashboard** with:
  - Circular moisture gauge with color-coded status
  - Live area chart showing moisture fluctuations
  - Connection status and mode indicators
  - Moisture status (Dry / Moderate / Wet)
  - Last updated timestamp

- **WebSocket-powered** real-time data broadcast to all connected clients

## Architecture

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────┐
│   Arduino   │────▶│                  │────▶│  Dashboard  │
│   (Serial)  │     │   Node.js        │     │  (React)    │
└─────────────┘     │   Backend        │     └─────────────┘
                    │                  │           ▲
┌─────────────┐     │  • Express API   │           │
│ Simulation  │────▶│  • Socket.IO     │───────────┘
│  (Internal) │     │  • Serial Port   │   WebSocket
└─────────────┘     │  • Data Router   │
                    └──────────────────┘
                           ▲
┌─────────────┐            │
│   ESP32     │────────────┘
│  (HTTP POST)│     POST /api/esp32/data
└─────────────┘
```

## Quick Start

### Prerequisites

- Node.js 18+
- npm

### Installation

```bash
# Install dependencies
npm install
```

### Running

You need to run both the backend server and the frontend dev server:

**Terminal 1 — Backend:**
```bash
npm run server
```
Server starts on `http://localhost:3001`

**Terminal 2 — Frontend (development):**
```bash
npm run dev
```
Frontend starts on `http://localhost:3000`

The frontend is configured to proxy API and WebSocket requests to the backend.

### Production

Split deployment (recommended; see `vercel.json`, `render.yaml`,
`.env.example`):

- **Vercel** serves the Vite frontend (`npm run build` → `dist/`) with
  `VITE_API_BASE_URL` set to the Render backend URL.
- **Render** runs the API only (`NODE_ENV=production`, `DEPLOY_MODE=esp32`,
  `SERVE_FRONTEND=false`), listens on `$PORT`/`0.0.0.0`, exposes `/healthz`,
  allows the Vercel origin via CORS, and requires the `ESP32_TOKEN` device
  token (`X-Device-Token` header) on `POST /api/esp32/data`. Simulation,
  serial and mode-switching endpoints return 403 in production.

Single-process alternative:

```bash
# Build frontend
npm run build

# Run server (serves built frontend + API)
npm start
```

## API Reference

### REST Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/status` | Get current system status |
| POST | `/api/mode` | Set operating mode |
| GET | `/api/serial/ports` | List available serial ports |
| POST | `/api/serial/connect` | Connect to a serial port |
| POST | `/api/serial/disconnect` | Disconnect serial port |
| POST | `/api/esp32/data` | Submit ESP32 sensor reading |

### WebSocket Events

| Event | Direction | Description |
|-------|-----------|-------------|
| `sensor-data` | Server → Client | New sensor reading |
| `initial-state` | Server → Client | Current state on connect |
| `mode-changed` | Server → Client | Mode was changed |
| `serial-error` | Server → Client | Serial port error |

### ESP32 Integration

Send sensor readings to the backend:

```http
POST /api/esp32/data
Content-Type: application/json

{
  "moisture": 45.2,
  "raw": 487,
  "sensorPin": "A0"
}
```

**Required fields:**
- `moisture` — Moisture percentage (0-100)

**Optional fields:**
- `raw` — Raw ADC value (0-1023 on Arduino Uno, 0-4095 on ESP32)
- `sensorPin` — Pin identifier (default: "A0")

> Ready-to-flash ESP32 firmware (Wi-Fi + HTTP), wiring, calibration and
> troubleshooting: [`firmware/esp32/README.md`](firmware/esp32/README.md).

### Arduino Serial Format

The backend accepts three serial data formats:

1. **JSON format:**
   ```json
   {"moisture": 45.2, "raw": 487, "pin": "A0"}
   ```

2. **Labeled format:**
   ```
   MOISTURE:45.2
   ```

3. **Raw ADC value** (0-1023, auto-converted to percentage):
   ```
   487
   ```

### Raw ADC calibration

When a reading includes a `raw` value, the backend treats it as the source of
truth and derives the moisture percentage itself. This keeps the dashboard
correct even when the sketch's own `map()` is mis-calibrated.

```
moisture = clamp(((dry - raw) / (dry - wet)) * 100, 0, 100)
```

Defaults are `dry = 1000` and `wet = 300` (10-bit ADC). Override them for your
sensor without editing code:

```bash
# Terminal 1 — backend
MOISTURE_DRY_RAW=650 MOISTURE_WET_RAW=300 npm run server
```

Soak the sensor in water and note the raw value for `wet`; let it dry in air and
note the raw value for `dry`.

### Example Arduino Sketch

The demo-ready sketch lives in
[`firmware/arduino/soil_moisture_demo/soil_moisture_demo.ino`](firmware/arduino/soil_moisture_demo/soil_moisture_demo.ino).
Upload it to an Arduino Uno/Nano, wire the sensor output to `A0`, and it emits
a smoothed raw ADC reading every 250 ms:

```json
{"raw":512,"pin":"A0"}
```

Pin, baud rate, sample interval and filtering live in `config.h` (copy it from
`config.example.h`; it is git-ignored — the same configuration pattern as the
ESP32 firmware). The baud rate must match the dashboard's selection; the
default is 9600.

It uses a median filter plus a light EMA so the gauge moves smoothly instead of
jittering, and lets the backend do the raw → percentage conversion (no `map()`
constants to keep in sync).

Expected demo behaviour with the default calibration (dry = 1000, wet = 300):

| Sensor state | Raw ADC | Dashboard |
|--------------|---------|-----------|
| In air (dry) | ~950–1020 | ~0 % |
| In water / wet soil | ~300–450 | ~80–100 % |
| Back in air | rises again | drops back to ~0 % |

### Example ESP32 Sketch

The maintained, uploadable firmware lives in
[`firmware/esp32/`](firmware/esp32/README.md). It targets the ESP32 DevKit V1,
reads GPIO34 at 12-bit resolution, converts raw ADC to a calibrated percentage
on the device, and POSTs one reading per second to `/api/esp32/data`:

```json
{"moisture":45.2,"raw":2048,"sensorPin":"GPIO34"}
```

It also handles Wi-Fi reconnection, mode errors and HTTP failures with Serial
Monitor diagnostics. See the firmware README for wiring, the ADC voltage-safety
warning, calibration steps and upload instructions.

## Firmware (compile and upload)

Both sketches live in this repo. Each one reads a local `config.h` that is
git-ignored, so create it once from the example before the first build:

```powershell
Copy-Item firmware/esp32/esp32_soil_monitor/config.example.h firmware/esp32/esp32_soil_monitor/config.h
Copy-Item firmware/arduino/soil_moisture_demo/config.example.h firmware/arduino/soil_moisture_demo/config.h
```

Then edit `config.h` for your Wi-Fi credentials, backend IP, pin and
calibration. **Never commit `config.h`** — it holds real credentials.

One-time prerequisites, then list the boards to find your port:

```powershell
arduino-cli core install esp32:esp32
arduino-cli board list
```

### ESP32 — Wi-Fi + HTTP

```powershell
arduino-cli compile --fqbn esp32:esp32:esp32 firmware/esp32/esp32_soil_monitor
arduino-cli upload  --fqbn esp32:esp32:esp32 -p COM4 firmware/esp32/esp32_soil_monitor
arduino-cli monitor -p COM4 -c baudrate=115200
```

### Arduino Uno — USB serial

```powershell
arduino-cli compile --fqbn arduino:avr:uno firmware/arduino/soil_moisture_demo
arduino-cli upload  --fqbn arduino:avr:uno -p COM5 firmware/arduino/soil_moisture_demo
arduino-cli monitor -p COM5 -c baudrate=9600
```

### ESP32 — read-only ADC probe (diagnostic)

Not product firmware: it prints the chip model and every ADC-capable pin so you
can tell an unconnected pin from a mis-wired one. Use it when raw values are
stuck at `0` or never react, then re-flash `esp32_soil_monitor`.

```powershell
arduino-cli compile --fqbn esp32:esp32:esp32 firmware/esp32/adc_probe
arduino-cli upload  --fqbn esp32:esp32:esp32 -p COM4 firmware/esp32/adc_probe
arduino-cli monitor -p COM4 -c baudrate=115200
```

### Notes

- Replace `COM4`/`COM5` with the port from `arduino-cli board list`.
- Close the Serial Monitor (and the backend, if it owns that port in serial mode)
  before uploading.
- The Arduino CLI commands above are equivalent to opening the `.ino` in the
  Arduino IDE, selecting the board and port, and pressing *Upload*.
- `arduino-cli compile --fqbn <fqbn> --warnings all <sketch dir>` gives the full
  compiler output if a build fails.

## Sensor Data Format

All readings follow a consistent format regardless of source:

```typescript
{
  moisture: number;    // 0-100 percentage
  raw: number | null;  // Raw ADC value
  sensorPin: string;   // Pin identifier
  timestamp: number;   // Unix timestamp (ms)
  source: 'serial' | 'simulation' | 'esp32'
}
```

## Moisture Levels

| Range | Status | Color |
|-------|--------|-------|
| 0-29% | Dry | 🟡 Amber |
| 30-69% | Moderate | 🟢 Green |
| 70-100% | Wet | 🔵 Blue |

## Tech Stack

- **Backend:** Node.js, Express, Socket.IO, serialport
- **Frontend:** React, TypeScript, Tailwind CSS, Recharts
- **Communication:** WebSockets (real-time), REST API (control)
