/*
  Zabo Farming — ESP32 soil-moisture monitor

  Board:   ESP32 DevKit V1 (ESP32-WROOM-32 / ESP32-D0WD-V3)
  Sensor:  analog soil-moisture probe, AO -> GPIO34
  Backend: Zabo Farming Node.js server, POST /api/esp32/data

  Behaviour
  ---------
  • Samples GPIO34 with the 12-bit ADC, averages a few samples, converts the
    raw value to a 0-100 % moisture figure using config.h calibration, and
    POSTs one JSON reading per READ_INTERVAL_MS (default 1000 ms).
  • Scheduling uses millis(), not delay(), so Wi-Fi reconnection and other
    work stay responsive.
  • Wi-Fi drops are retried (throttled) without restarting the board.
  • If the backend does not answer (Render's free tier sleeps after 15 min of
    inactivity), the sketch keeps sending wake-up POSTs every
    WAKE_RETRY_INTERVAL_MS and waits for the instance to boot (~1 min)
    instead of logging connection/read-timeout (-11) errors. When the
    backend answers again, normal readings resume automatically.
  • HTTP error responses (4xx/5xx) are reported with their status and body;
    the sketch never reboots because of a failed request.

  The backend must be in "esp32" mode before it will accept readings
  (POST /api/mode {"mode":"esp32"}, or pick ESP32 in the dashboard).
  This sketch does not change the backend mode by itself.

  Wiring and calibration: see README.md in this directory.
*/

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>

#if __has_include("config.h")
  #include "config.h"
#else
  #error "Missing config.h. Copy config.example.h to config.h, then fill in your Wi-Fi credentials and API_BASE_URL."
#endif

#ifndef WIFI_SSID
  #error "config.h must define WIFI_SSID"
#endif
#ifndef WIFI_PASSWORD
  #error "config.h must define WIFI_PASSWORD"
#endif
#ifndef API_BASE_URL
  #error "config.h must define API_BASE_URL"
#endif
#ifndef API_PATH
  #error "config.h must define API_PATH"
#endif
#ifndef ESP32_DEVICE_TOKEN
  #error "config.h must define ESP32_DEVICE_TOKEN (same value as ESP32_TOKEN on the backend)"
#endif
#ifndef API_CA_CERT
  #error "config.h must define API_CA_CERT (PEM chain for the HTTPS backend, e.g. Render)"
#endif

// ─── Wake-up defaults (override in config.h if needed) ──────────────────────
// WAKE_TIMEOUT_MS: connect/read timeout for each wake-up POST.
// WAKE_RETRY_INTERVAL_MS: minimum wait between wake-up attempts.
#ifndef WAKE_TIMEOUT_MS
  #define WAKE_TIMEOUT_MS 8000
#endif
#ifndef WAKE_RETRY_INTERVAL_MS
  #define WAKE_RETRY_INTERVAL_MS 5000
#endif

// ─── Derived configuration ──────────────────────────────────────────────────
static String buildEndpoint() {
  String base = API_BASE_URL;
  while (base.endsWith("/")) {
    base.remove(base.length() - 1);
  }
  return base + API_PATH;
}

static String gEndpoint;

// ─── State ──────────────────────────────────────────────────────────────────
static unsigned long gLastSampleMs      = 0;
static unsigned long gLastWifiAttemptMs = 0;
static bool          gWifiWasConnected  = false;
static bool          gCalibrationWarned = false;
static bool          gBackendAwake      = true;
static unsigned long gLastWakeAttemptMs = 0;
static unsigned int  gWakeAttempts      = 0;

// ─── Calibration ────────────────────────────────────────────────────────────
// One formula covers both sensor directions:
//   wet > dry  -> higher raw counts mean wetter soil
//   wet < dry  -> lower raw counts mean wetter soil (capacitive probes)
static bool calibrationIsValid() {
  return CAL_DRY_RAW != CAL_WET_RAW;
}

static float rawToMoisturePercent(int raw) {
  const long span = (long)CAL_WET_RAW - (long)CAL_DRY_RAW;
  if (span == 0) {
    return NAN;  // caller guards this; never serialise NaN as JSON
  }

  float percent = ((float)((long)raw - (long)CAL_DRY_RAW) * 100.0f) / (float)span;
  if (percent < 0.0f)   percent = 0.0f;
  if (percent > 100.0f) percent = 100.0f;
  return percent;
}

// ─── Sensor sampling ────────────────────────────────────────────────────────
// A handful of samples with a short settle gap removes most ADC noise without
// adding noticeable latency (8 samples x 200 µs ≈ 1.6 ms).
static int readAveragedRaw() {
  uint32_t sum = 0;

  for (int i = 0; i < SAMPLE_COUNT; i++) {
    sum += (uint32_t)analogRead(SENSOR_PIN);
    if (SAMPLE_GAP_US > 0 && i + 1 < SAMPLE_COUNT) {
      delayMicroseconds(SAMPLE_GAP_US);
    }
  }

  return (int)((sum + (uint32_t)(SAMPLE_COUNT / 2)) / (uint32_t)SAMPLE_COUNT);
}

// ─── Wi-Fi ──────────────────────────────────────────────────────────────────
static void logWifiConnected() {
  Serial.printf("[WIFI] Connected\n[WIFI] IP: %s\n", WiFi.localIP().toString().c_str());
}

// Initial association attempt. Waits at most WIFI_CONNECT_TIMEOUT_MS so a
// missing hotspot cannot hang the boot forever; loop() keeps retrying.
static void beginWifi() {
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);  // lower per-request latency; irrelevant for a mains prototype

  Serial.printf("[WIFI] Connecting to \"%s\"", WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  const unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < WIFI_CONNECT_TIMEOUT_MS) {
    delay(250);
    Serial.print('.');
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    gWifiWasConnected = true;
    logWifiConnected();
  } else {
    gWifiWasConnected = false;
    Serial.println("[WIFI] Not connected yet - retrying in the background");
  }

  gLastWifiAttemptMs = millis();
}

// Called every loop pass. Reports transitions and retries in a throttled way
// instead of calling WiFi.begin() on every iteration.
static void maintainWifi() {
  if (WiFi.status() == WL_CONNECTED) {
    if (!gWifiWasConnected) {
      gWifiWasConnected = true;
      logWifiConnected();
    }
    return;
  }

  if (gWifiWasConnected) {
    gWifiWasConnected = false;
    Serial.println("[WIFI] Disconnected");
  }

  const unsigned long now = millis();
  if (now - gLastWifiAttemptMs < WIFI_RETRY_INTERVAL_MS) {
    return;
  }
  gLastWifiAttemptMs = now;

  Serial.printf("[WIFI] Reconnecting to \"%s\"...\n", WIFI_SSID);
  WiFi.disconnect();  // drop a half-open association before retrying
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
}

// ─── HTTP ───────────────────────────────────────────────────────────────────
// Sends one JSON reading. Returns the HTTP status (>0) or a negative HTTPClient
// error code when the request did not complete. With `quiet` true nothing is
// logged (wake-up attempts while the backend is booting). Transport failures
// are handled in loop(), so no raw -11 read-timeout text is printed.
static int postReading(int raw, float moisture, unsigned long timeoutMs, bool quiet) {
  char payload[160];
  snprintf(payload, sizeof(payload),
           "{\"moisture\":%.1f,\"raw\":%d,\"sensorPin\":\"%s\"}",
           moisture, raw, SENSOR_PIN_NAME);

  HTTPClient http;
  http.setConnectTimeout(timeoutMs);
  http.setTimeout(timeoutMs);

  // HTTPS (deployed Render backend): verify with the CA chain in config.h
  // (GlobalSign ECC Root CA - R4, via the Google Trust Services WE1
  // intermediate). Never fall back to setInsecure(). Plain HTTP still works
  // for the local laptop backend.
  static WiFiClientSecure secureClient;
  static WiFiClient plainClient;
  const bool useHttps = gEndpoint.startsWith("https://");
  bool began;
  if (useHttps) {
    secureClient.setCACert(API_CA_CERT);
    began = http.begin(secureClient, gEndpoint);
  } else {
    began = http.begin(plainClient, gEndpoint);
  }
  if (!began) {
    if (!quiet) {
      Serial.println("[HTTP] begin() failed - check API_BASE_URL / API_PATH");
    }
    return -1;
  }

  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Token", ESP32_DEVICE_TOKEN);

  const int status = http.POST((uint8_t *)payload, strlen(payload));

  if (status > 0 && !quiet) {
    Serial.printf("[HTTP] Status: %d\n", status);

    String body = http.getString();
    body.trim();
    if (body.length() > 160) {
      body = body.substring(0, 160) + "...";
    }
    if (body.length() > 0) {
      Serial.printf("[HTTP] Response: %s\n", body.c_str());
    }

    if (status >= 200 && status < 300) {
      Serial.println("[HTTP] Reading accepted");
    } else if (status == 400) {
      if (body.indexOf("Not in ESP32 mode") >= 0) {
        Serial.println("[HTTP] Backend is not in ESP32 mode - open the dashboard and select ESP32,");
        Serial.println("[HTTP] or run: POST /api/mode {\"mode\":\"esp32\"}");
      } else {
        Serial.println("[HTTP] Reading rejected - check the payload/calibration above");
      }
    } else if (status == 401 || status == 403) {
      Serial.println("[HTTP] Rejected - check ESP32_DEVICE_TOKEN in config.h matches the backend");
    } else if (status == 404) {
      Serial.println("[HTTP] Endpoint not found - check API_BASE_URL and API_PATH");
    } else if (status >= 500) {
      Serial.println("[HTTP] Backend error - check the server console");
    }
  }

  http.end();
  return status;
}

// ─── Arduino entry points ───────────────────────────────────────────────────
void setup() {
  Serial.begin(115200);

  Serial.println();
  Serial.println("[BOOT] Zabo Farming ESP32 Soil Monitor");

  gEndpoint = buildEndpoint();

  analogReadResolution(ADC_RESOLUTION_BITS);
  analogSetPinAttenuation(SENSOR_PIN, ADC_11db);  // ~0-3.3 V input range

  Serial.printf("[CONFIG] Sensor: %s | ADC: %d-bit | Interval: %d ms\n",
                SENSOR_PIN_NAME, ADC_RESOLUTION_BITS, READ_INTERVAL_MS);
  Serial.printf("[CONFIG] Calibration: dry=%d wet=%d\n", CAL_DRY_RAW, CAL_WET_RAW);
  Serial.printf("[API] Target: %s\n", gEndpoint.c_str());
  Serial.println("[API] Backend must be in \"esp32\" mode (POST /api/mode {\"mode\":\"esp32\"})");

  if (!calibrationIsValid()) {
    gCalibrationWarned = true;
    Serial.println("[CONFIG] Invalid calibration: CAL_DRY_RAW equals CAL_WET_RAW.");
    Serial.println("[CONFIG] Edit config.h with real measured values; readings will not be sent.");
  }

  beginWifi();

  gLastSampleMs = millis();  // send the first reading after one full interval
}

void loop() {
  maintainWifi();

  // Without Wi-Fi there is nothing to send; maintainWifi() already reports
  // transitions and retries, so stay quiet here instead of logging per POST.
  if (WiFi.status() != WL_CONNECTED) {
    return;
  }

  if (!calibrationIsValid()) {
    if (!gCalibrationWarned) {
      gCalibrationWarned = true;
      Serial.println("[CONFIG] Invalid calibration: CAL_DRY_RAW equals CAL_WET_RAW. No readings sent.");
    }
    return;
  }

  const unsigned long now = millis();

  if (!gBackendAwake) {
    // Render's free tier spins down after 15 min without traffic and boots on
    // the next inbound request (~1 min). Each POST below is that wake-up
    // request; retry quietly until the backend answers instead of surfacing
    // connection / read-timeout (-11) errors.
    if (now - gLastWakeAttemptMs < WAKE_RETRY_INTERVAL_MS) {
      return;
    }
    gLastWakeAttemptMs = now;
    gWakeAttempts++;

    const int raw = readAveragedRaw();
    const float moisture = rawToMoisturePercent(raw);
    Serial.printf("[WAKE] Wake-up POST /api/esp32/data (attempt %u)...\n", gWakeAttempts);
    const int status = postReading(raw, moisture, WAKE_TIMEOUT_MS, true);
    if (status > 0 && status < 500) {
      gBackendAwake = true;
      Serial.printf("[WAKE] Backend is awake (HTTP %d) - resuming normal readings\n", status);
      gLastSampleMs = millis();
    } else if (gWakeAttempts == 12) {
      Serial.println("[WAKE] Still waiting for the backend. If this persists, check API_BASE_URL, Wi-Fi and the CA chain.");
    }
    return;
  }

  if (now - gLastSampleMs < READ_INTERVAL_MS) {
    return;
  }
  gLastSampleMs = now;

  const int raw = readAveragedRaw();
  const float moisture = rawToMoisturePercent(raw);
  Serial.printf("[SENSOR] %s | Raw: %d | Moisture: %.1f%%\n",
                SENSOR_PIN_NAME, raw, moisture);

  Serial.println("[HTTP] POST /api/esp32/data");
  const int status = postReading(raw, moisture, HTTP_TIMEOUT_MS, false);
  if (status <= 0 || status >= 500) {
    gBackendAwake = false;
    gWakeAttempts = 0;
    gLastWakeAttemptMs = millis();
    Serial.println("[WAKE] Backend unavailable - sending wake-up POSTs and waiting for it to come up...");
  }
}
