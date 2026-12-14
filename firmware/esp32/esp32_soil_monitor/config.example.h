/*
  Zabo Farming — ESP32 soil monitor configuration (EXAMPLE)

  Copy this file to config.h, then fill in your own values:

      Copy-Item config.example.h config.h      (PowerShell)

  config.h is ignored by Git and must never be committed. Do not put real
  Wi-Fi credentials, tokens or secrets in this example file either.
*/

#ifndef ZABO_CONFIG_H
#define ZABO_CONFIG_H

// ─── Wi-Fi ──────────────────────────────────────────────────────────────────
// Phone hotspot or any 2.4 GHz router. The ESP32 DevKit V1 is 2.4 GHz only;
// it cannot see 5 GHz-only SSIDs.
#define WIFI_SSID     "YOUR_HOTSPOT_NAME"
#define WIFI_PASSWORD "YOUR_HOTSPOT_PASSWORD"

// How long setup() waits for the first Wi-Fi association before giving up and
// letting loop() keep retrying in the background.
#define WIFI_CONNECT_TIMEOUT_MS 15000

// ─── Backend ────────────────────────────────────────────────────────────────
// Laptop's LAN IPv4 address (ipconfig) plus the backend port. No trailing
// slash. Re-check this whenever the laptop rejoins the hotspot.
#define API_BASE_URL "http://10.208.152.40:3001"
#define API_PATH     "/api/esp32/data"

// ─── Sensor ─────────────────────────────────────────────────────────────────
// GPIO34 is input-only and has no boot-strapping / flash role, which makes it
// a safe analog input on the DevKit V1. Keep SENSOR_PIN_NAME in sync.
#define SENSOR_PIN       34
#define SENSOR_PIN_NAME  "GPIO34"
#define ADC_RESOLUTION_BITS 12      // 0..4095

// ─── Calibration ────────────────────────────────────────────────────────────
// Raw ADC counts measured on YOUR sensor at 12-bit resolution:
//   CAL_DRY_RAW = reading in air (dry)
//   CAL_WET_RAW = reading in a cup of water / saturated soil (wet)
// Either direction works: capacitive probes fall in water, resistive modules
// often rise. The sketch derives the direction from these two numbers.
//
// The defaults below are conservative for a 3.3 V capacitive probe. Measure
// your own values — see README.md, "Sensor calibration".
#define CAL_DRY_RAW 3000
#define CAL_WET_RAW 1200

// ─── Timing ─────────────────────────────────────────────────────────────────
#define READ_INTERVAL_MS        1000  // 1 reading/s; 250 matches the serial demo
#define SAMPLE_COUNT            8     // ADC samples averaged per reading
#define SAMPLE_GAP_US           200   // settle time between ADC samples (µs)
#define HTTP_TIMEOUT_MS         3000  // per-request connect/read timeout
#define WIFI_RETRY_INTERVAL_MS  5000  // throttled Wi-Fi reconnect attempts

#endif  // ZABO_CONFIG_H
