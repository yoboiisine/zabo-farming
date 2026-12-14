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
- `raw` — Raw ADC value (0-1023)
- `sensorPin` — Pin identifier (default: "A0")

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

### Example Arduino Sketch

```cpp
const int SENSOR_PIN = A0;

void setup() {
  Serial.begin(9600);
}

void loop() {
  int rawValue = analogRead(SENSOR_PIN);
  
  // Send as JSON
  Serial.print("{\"moisture\":");
  Serial.print(map(rawValue, 300, 650, 100, 0));
  Serial.print(",\"raw\":");
  Serial.print(rawValue);
  Serial.println("}");
  
  delay(1500);
}
```

### Example ESP32 Sketch

```cpp
#include <WiFi.h>
#include <HTTPClient.h>

const char* ssid = "YOUR_WIFI";
const char* password = "YOUR_PASSWORD";
const char* serverUrl = "http://YOUR_SERVER_IP:3001/api/esp32/data";
const int SENSOR_PIN = 34;

void setup() {
  Serial.begin(115200);
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nConnected to WiFi");
}

void loop() {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(serverUrl);
    http.addHeader("Content-Type", "application/json");
    
    int rawValue = analogRead(SENSOR_PIN);
    int moisture = map(rawValue, 0, 4095, 100, 0);
    
    String payload = "{\"moisture\":" + String(moisture) + 
                     ",\"raw\":" + String(rawValue) + 
                     ",\"sensorPin\":\"GPIO34\"}";
    
    int httpCode = http.POST(payload);
    Serial.printf("HTTP Response: %d\n", httpCode);
    http.end();
  }
  delay(5000);
}
```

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
