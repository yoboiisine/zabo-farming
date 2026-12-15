# ESP32 Soil Monitor Firmware

Arduino firmware for the **ESP32 DevKit V1** that reads an analog soil-moisture
sensor and sends readings to the Zabo Farming backend over Wi-Fi (HTTP POST).

```
firmware/esp32/
├── README.md                      ← this file
└── esp32_soil_monitor/            ← Arduino sketch folder (name must match the .ino)
    ├── esp32_soil_monitor.ino
    ├── config.example.h           ← committed template
    ├── config.h                   ← local only, ignored by Git
    └── .gitignore
```

> Arduino requires the sketch folder to have the same name as the `.ino` file,
> which is why the sketch lives in `esp32_soil_monitor/` rather than directly in
> `firmware/esp32/`. Open `esp32_soil_monitor.ino` in the Arduino IDE.

---

## 1. Supported board

| Item | Value |
|---|---|
| Board | ESP32 DevKit V1 |
| Module | ESP32-WROOM-32 |
| Chip | ESP32-D0WD-V3 (dual-core, 240 MHz) |
| Core | ESP32 Arduino core (tested with `esp32:esp32` 4.0.0) |
| FQBN | `esp32:esp32:esp32` (Tools → Board → **ESP32 Dev Module**) |
| Wi-Fi | 2.4 GHz only |

## 2. Required hardware

- ESP32 DevKit V1 board
- Analog soil-moisture sensor (capacitive probe recommended; resistive modules work)
- Jumper wires
- USB cable (data-capable) for flashing
- 2.4 GHz Wi-Fi network (phone hotspot is fine)

## 3. Wiring

| Soil-moisture sensor | ESP32 DevKit V1 |
|---|---|
| VCC | 3V3 (see the safety note below) |
| GND | GND |
| AO (analog out) | **GPIO34** |

- GPIO34 is **input-only**, has no boot-strapping or flash role, and belongs to
  **ADC1** (ADC2 pins conflict with Wi-Fi on the ESP32). It is the default pin.
- Change `SENSOR_PIN` / `SENSOR_PIN_NAME` in `config.h` if you use another ADC1
  pin (32, 33, 34, 35, 36, 39). Update the name too — it is sent as `sensorPin`.
- Do not connect the sensor to pins 6–11 (flash) or to 0/2/12/15 unless you know
  how they affect boot mode.

## 4. ADC voltage safety — read this first

**ESP32 GPIOs are not 5 V tolerant.** The ADC accepts roughly **0–3.3 V**
(`ADC_11db` attenuation, which the sketch sets explicitly). Anything above that
can damage the pin, and negative voltages are never safe.

- Many cheap soil sensors are labelled "3.3–5 V" but output a voltage that
  tracks their **supply**. Powered from 5 V, `AO` can reach ~4.5 V.
- If your sensor requires 5 V:
  - power VCC from 5 V (VIN/USB) **and**
  - put a voltage divider on `AO` (e.g. 10 kΩ + 20 kΩ) so a full-scale output
    becomes ≈ 2/3 of its original value, or
  - power the sensor from **3V3** if the module supports it (most capacitive
    probes do, with reduced range).
- Verify with a multimeter: measure `AO` in air and in water before connecting it
  to the ESP32.
- Calibration must be redone after changing the supply or adding a divider,
  because the raw counts change.

## 5. Board and port selection

**Arduino IDE**

1. Install the ESP32 core: *File → Preferences → Additional Board Manager URLs*
   → add `https://espressif.github.io/arduino-esp32/package_esp32_index.json`,
   then *Boards Manager → esp32 → Install*.
2. *Tools → Board → esp32 → **ESP32 Dev Module***.
3. *Tools → Port →* the port that appeared when you plugged the board in
   (`COM5`, `/dev/ttyUSB0`, …).
4. *Tools → Upload Speed → 921600* is fine; drop to 115200 if uploads fail.

**Arduino CLI**

```powershell
arduino-cli core install esp32:esp32
arduino-cli board list
```

## 6. Required libraries

Nothing to install. `WiFi.h` and `HTTPClient.h` ship with the ESP32 Arduino
core. No third-party JSON or HTTP library is used.

## 7. Configuration

`config.h` is **not committed** (see the sketch's `.gitignore`). It holds your
Wi-Fi credentials and laptop IP.

```powershell
cd firmware\esp32\esp32_soil_monitor
Copy-Item config.example.h config.h
```

Then edit `config.h`:

```cpp
#define WIFI_SSID     "YOUR_HOTSPOT_NAME"
#define WIFI_PASSWORD "YOUR_HOTSPOT_PASSWORD"

#define API_BASE_URL "https://zabo-farming-backend.onrender.com"
#define API_PATH     "/api/esp32/data"
#define ESP32_DEVICE_TOKEN "same value as ESP32_TOKEN on the backend"
#define API_CA_CERT /* Render's WE1 + GlobalSign R4 PEM chain - see config.example.h */

#define SENSOR_PIN       34
#define SENSOR_PIN_NAME  "GPIO34"

#define CAL_DRY_RAW 3000
#define CAL_WET_RAW 1200
```

`config.example.h` documents every option. The sketch refuses to compile if
`config.h` is missing (`#error` with a copy instruction) and if `WIFI_SSID`,
`WIFI_PASSWORD`, `API_BASE_URL` or `API_PATH` is undefined.

| Setting | Default | Meaning |
|---|---|---|
| `READ_INTERVAL_MS` | `1000` | One reading per second. Use `250` for the fast demo cadence. |
| `SAMPLE_COUNT` | `8` | ADC samples averaged per reading |
| `SAMPLE_GAP_US` | `200` | Settle time between ADC samples |
| `HTTP_TIMEOUT_MS` | `3000` | Connect/read timeout per request |
| `WAKE_TIMEOUT_MS` | `8000` | Connect/read timeout for wake-up POSTs while a sleeping backend boots (optional; defaults in the sketch) |
| `WAKE_RETRY_INTERVAL_MS` | `5000` | Delay between wake-up POST attempts (optional; defaults in the sketch) |
| `WIFI_RETRY_INTERVAL_MS` | `5000` | Minimum delay between reconnect attempts |
| `WIFI_CONNECT_TIMEOUT_MS` | `15000` | Boot-time wait before falling back to background retries |

## 8. Wi-Fi / hotspot notes

- The ESP32 is **2.4 GHz only**. If your phone hotspot is 5 GHz-only, enable the
  2.4 GHz band or a compatibility mode.
- The laptop and the ESP32 must be on the **same network**.
- Find the laptop's IPv4 address:

  ```powershell
  ipconfig | Select-String "IPv4"
  ```

  Put it in `API_BASE_URL`.
- **The hotspot may hand the laptop a new IP after reconnecting**, and a phone
  hotspot also reassigns addresses after restarts. If the dashboard stops
  updating while the Serial Monitor shows transport errors, re-check the IP and
  update `config.h`.

## 9. Start the backend

```powershell
npm run server
```

Listens on `http://localhost:3001` (override with `PORT`).

## 10. Start the frontend

```powershell
npm run dev
```

Opens on `http://localhost:3000` and proxies API/WebSocket traffic to the
backend. For a production build use `npm run build` then `npm start`
(the backend serves `dist/` on port 3001).

## 11. Backend mode — required

The backend starts in **simulation** mode, and `/api/esp32/data` returns
**HTTP 400** unless the current mode is `esp32`.

- **Dashboard:** select **ESP32** mode before or right after booting the board.
- **API:**

  ```powershell
  Invoke-RestMethod -Method Post -Uri http://localhost:3001/api/mode `
    -ContentType 'application/json' -Body '{"mode":"esp32"}'
  ```

  ```bash
  curl -X POST http://localhost:3001/api/mode \
    -H "Content-Type: application/json" -d '{"mode":"esp32"}'
  ```

The firmware **does not** switch the backend mode itself, and it does not retry
mode errors. It prints a clear diagnostic instead, so a mode problem is never
mistaken for a Wi-Fi problem:

```text
[HTTP] Status: 400
[HTTP] Response: {"error":"Not in ESP32 mode. Switch to ESP32 mode first."}
[HTTP] Backend is not in ESP32 mode - open the dashboard and select ESP32,
[HTTP] or run: POST /api/mode {"mode":"esp32"}
```

## 12. API endpoint and payload

```http
POST /api/esp32/data
Content-Type: application/json

{
  "moisture": 45.2,
  "raw": 2048,
  "sensorPin": "GPIO34"
}
```

| Field | Required | Type | Notes |
|---|---|---|---|
| `moisture` | yes | number 0–100 | Derived on the device from `raw` + calibration |
| `raw` | no | integer | 12-bit ADC value, 0–4095 |
| `sensorPin` | no | string | `GPIO34`; backend defaults to `A0` when omitted |

The backend validates `moisture` (numeric, 0–100), coerces `raw` to an integer,
defaults `sensorPin`, then adds `timestamp` (`Date.now()`) and
`source: 'esp32'`, broadcasts the reading over Socket.IO (`sensor-data`) and
returns `{ "success": true }` with **HTTP 200**. Extra fields are discarded.
Note the key is `sensorPin`, **not** `pin` (that key belongs to the serial
protocol).

### Backend REST reference

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/status` | Current mode, collection status, latest reading, serial ports |
| `POST` | `/api/mode` | Change mode: `serial`, `simulation` or `esp32` |
| `GET` | `/api/serial/ports` | List available serial ports |
| `POST` | `/api/serial/connect` | Connect a serial port (`{ "portPath", "baudRate" }`) |
| `POST` | `/api/serial/disconnect` | Disconnect serial input |
| `POST` | `/api/esp32/data` | Submit an ESP32 reading |

### WebSocket events (server → dashboard)

| Event | Purpose |
|---|---|
| `sensor-data` | New sensor reading |
| `initial-state` | Current state when a client connects |
| `mode-changed` | Operating mode changed |
| `serial-error` | Serial error notification |

The ESP32 uses **HTTP POST only**. Socket.IO broadcasting is handled server-side;
the firmware does not need (and must not implement) a WebSocket client.

## 13. Sensor calibration

`moisture` is computed on the device:

```
percent = (raw - CAL_DRY_RAW) / (CAL_WET_RAW - CAL_DRY_RAW) * 100   (clamped 0–100)
```

The same formula supports both sensor directions automatically:

- capacitive probes: **dry = high** counts, **wet = low** counts
- some resistive modules: **dry = low**, **wet = high**

Procedure:

1. Flash the sketch and open the Serial Monitor at **115200**.
2. Hold the probe **in air**, away from your hand. Note the `Raw:` value for
   ~10 s → that is your dry value.
3. Dip the probe in a cup of water to the marked line (or saturated soil).
   Note the stable `Raw:` value → that is your wet value.
4. Put them into `config.h`:

   ```cpp
   #define CAL_DRY_RAW 2874   // measured in air
   #define CAL_WET_RAW 1150   // measured in water
   ```

5. Re-flash. Verify: air ≈ 0–5 %, water ≈ 95–100 %.

Guidelines:

- Use a 100–300 count margin so normal sensor drift does not saturate the scale:
  if air reads ~2900 and water ~1200, `CAL_DRY_RAW 3000` / `CAL_WET_RAW 1200`
  is often better than the exact readings.
- `CAL_DRY_RAW` must differ from `CAL_WET_RAW`; the sketch detects equality,
  prints a configuration error and refuses to send readings.
- **Do not reuse the Arduino Uno calibration values** (0–1023, e.g. 1000/300).
  The ESP32 ADC is 12-bit (0–4095) and has different endpoints.
- Readings are clamped to 0–100, so over-range values cannot produce invalid
  JSON.
- If your sensor's output direction is unusual, the formula still handles it as
  long as the two calibration points are correct.

## 14. Upload

**Arduino IDE:** open `esp32_soil_monitor.ino` → select board and port → *Upload*.

**Arduino CLI:**

```powershell
# find the port (ESP32 DevKit V1 usually appears as a CP210x or CH340)
arduino-cli board list

arduino-cli compile --fqbn esp32:esp32:esp32 firmware/esp32/esp32_soil_monitor
arduino-cli upload  --fqbn esp32:esp32:esp32 -p COM4 firmware/esp32/esp32_soil_monitor
arduino-cli monitor -p COM4 -c baudrate=115200
```

Replace `COM4` with your board's port. Close the Serial Monitor before
uploading — an open monitor holds the port. If the upload fails, hold the
**BOOT** button while the "Connecting…" dots appear, then release.

The command line has to be run from the repository root, because the sketch
paths above are relative to it.

If you have never built for ESP32 on this machine, install the core once:

```powershell
arduino-cli core install esp32:esp32
```

`--warnings all` after the fqbn prints the full compiler diagnostics.

## 15. Serial Monitor baud rate

**115200** (set in `Serial.begin(115200)` and in the IDE's Serial Monitor).

## 16. Expected successful output

```text
[BOOT] Zabo Farming ESP32 Soil Monitor
[CONFIG] Sensor: GPIO34 | ADC: 12-bit | Interval: 1000 ms
[CONFIG] Calibration: dry=3000 wet=1200
[API] Target: http://192.168.1.50:3001/api/esp32/data
[API] Backend must be in "esp32" mode (POST /api/mode {"mode":"esp32"})
[WIFI] Connecting to "MyHotspot".....
[WIFI] Connected
[WIFI] IP: 192.168.1.83
[SENSOR] GPIO34 | Raw: 2871 | Moisture: 3.8%
[HTTP] POST /api/esp32/data
[HTTP] Status: 200
[HTTP] Response: {"success":true}
[HTTP] Reading accepted
[SENSOR] GPIO34 | Raw: 1195 | Moisture: 100.0%
[HTTP] POST /api/esp32/data
[HTTP] Status: 200
[HTTP] Reading accepted
```

One `[SENSOR]` line per `READ_INTERVAL_MS` (default once per second); no other
periodic output, so the monitor stays readable.

### Sleeping backend (Render free tier)

Render's free tier spins down after 15 minutes without traffic and boots on
the next inbound request (~1 min). If a reading gets no response, the sketch
does not print a transport/`-11` error — the POST itself wakes the instance,
and the sketch keeps sending wake-up POSTs until it answers, then resumes:

```text
[SENSOR] GPIO34 | Raw: 2871 | Moisture: 3.8%
[HTTP] POST /api/esp32/data
[WAKE] Backend unavailable - sending wake-up POSTs and waiting for it to come up...
[WAKE] Wake-up POST /api/esp32/data (attempt 1)...
[WAKE] Wake-up POST /api/esp32/data (attempt 2)...
...
[WAKE] Backend is awake (HTTP 200) - resuming normal readings
[SENSOR] GPIO34 | Raw: 2870 | Moisture: 3.9%
[HTTP] POST /api/esp32/data
[HTTP] Status: 200
[HTTP] Response: {"success":true}
[HTTP] Reading accepted
```

Each wake attempt uses `WAKE_TIMEOUT_MS` and is spaced `WAKE_RETRY_INTERVAL_MS`
apart (defaults 8 s / 5 s). The dashboard reconnects on its own while this
happens.

## 17. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| `[WIFI] Disconnected` repeats | Wrong SSID/password, 5 GHz-only hotspot, or out of range. Credentials are case-sensitive; the ESP32 cannot use WPA3-only networks in some core versions. |
| `[WAKE] ...` lines repeat for more than ~1 minute, then the hint about `API_BASE_URL`/CA chain | Backend unreachable: wrong IP/host, server not running, Windows Firewall blocking port 3001, or the CA chain no longer matches the host. |
| Serial shows `[WAKE]` retries after the laptop reconnects | Laptop IP changed. Run `ipconfig`, update `API_BASE_URL`, re-flash. |
| `[HTTP] Status: 400` + `Not in ESP32 mode` | Backend still in simulation/serial mode. Select **ESP32** in the dashboard or `POST /api/mode`. |
| `[HTTP] Status: 400` + other body | Payload rejected (moisture missing/out of range). Check calibration values and that `READ_INTERVAL_MS` is not `0`. |
| `[HTTP] Status: 404` | Path mismatch. `API_PATH` must be `/api/esp32/data`; no double slash in `API_BASE_URL`. |
| `[HTTP] Status: 500` | Backend exception — check the `npm run server` console. |
| Dashboard shows no data although HTTP 200 appears | Dashboard connected to a different backend/mode, or you are looking at a cached page; reload and check `GET /api/status`. |
| Wi-Fi drops are re-attempted but never succeed until reboot | Hotspot client limit / isolation. Disable **AP isolation** on the hotspot, reconnect the laptop. |
| Raw value stuck at `0`, `4095`, or jumps wildly | Sensor powered incorrectly, AO floating, or voltage divider missing. Measure AO with a multimeter; check the GND connection is shared. |
| Raw changes when you touch the probe | Normal for capacitive probes; readings are averaged, not filtered heavily. |
| Upload fails / port busy | Close the Arduino Serial Monitor and any other program using the COM port (including the backend serial mode), then retry. |
| Nothing on the Serial Monitor | Wrong baud rate (must be 115200) or wrong port selected. |

### Isolating a dead or miswired ADC pin

If `[SENSOR]` keeps reporting `Raw: 0` (or a value that never reacts to the
probe) even though the module has power and the sketch reports `HTTP 200`, flash
the read-only diagnostic in `adc_probe/`:

```powershell
arduino-cli compile --fqbn esp32:esp32:esp32 firmware/esp32/adc_probe
arduino-cli upload  --fqbn esp32:esp32:esp32 -p COM4 firmware/esp32/adc_probe
arduino-cli monitor -p COM4 -c baudrate=115200
```

It prints the chip model and, twice a second, raw counts plus millivolts for
every ADC1 pin (`34, 35, 32, 33, 36, 39`). It never drives a pin, so the sensor
can stay connected while it runs.

| What the scan shows | Meaning |
|---|---|
| The column matching `SENSOR_PIN` tracks the probe | Wiring and ADC are fine; the problem is calibration. |
| A different column tracks the probe | AO is on another header pin — move the wire or change `SENSOR_PIN`. |
| `Chip:` is not a classic ESP32 (e.g. S3/C3) | GPIO34 is not an ADC pin on that chip; use an ADC1 pin the scan shows reacting. |
| Every column stays flat/`0` | AO is not reaching the board, or the module output is dead. |

On a classic ESP32 the input-only pins (`34/35/36/39`) read `0` when nothing is
connected — that is expected, not a fault. Unconnected `32/33` show small
floating values. `adc_probe` is a diagnostic only; re-flash
`esp32_soil_monitor` afterwards.

### Windows Firewall

If `localhost` works on the laptop but the ESP32 gets timeouts, allow inbound
TCP 3001:

```powershell
New-NetFirewallRule -DisplayName "Zabo Farming backend" -Direction Inbound `
  -Protocol TCP -LocalPort 3001 -Action Allow -Profile Private
```

Also confirm the network profile is **Private**, not Public.

## Security

The ingestion endpoint is protected by a device token: the backend requires
`ESP32_TOKEN` (set in Render) and the firmware sends it as the
`X-Device-Token` header from `ESP32_DEVICE_TOKEN` in `config.h`. Use a long
random token and never commit it. For the deployed HTTPS backend the sketch
verifies the certificate with the CA chain in `API_CA_CERT` (`config.h`) via
`WiFiClientSecure::setCACert()` — never `setInsecure()`. Render currently
serves a Google Trust Services "WE1" chain anchored at GlobalSign ECC Root
CA - R4, so `config.example.h` ships that intermediate + root pair. If the
error is a TLS handshake failure, re-extract the chain with
`openssl s_client -connect <host>:443 -servername <host> -showcerts`.
Wi-Fi credentials live only in the untracked `config.h`, and the firmware
never prints the password or the token.
