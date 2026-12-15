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
// Deployed backend (Render, HTTPS). No trailing slash. For local laptop dev
// use http://<laptop LAN IP>:3001 instead — the sketch picks HTTP vs HTTPS
// (with certificate verification) from this URL.
#define API_BASE_URL "https://zabo-farming-backend.onrender.com"
#define API_PATH     "/api/esp32/data"

// Device token: must match ESP32_TOKEN set on the backend (Render dashboard).
// Sent as the X-Device-Token header on every POST. Never commit a real value.
#define ESP32_DEVICE_TOKEN "REPLACE_WITH_DEVICE_TOKEN_FROM_RENDER"

// Certificate chain for verifying the HTTPS backend. Render serves a Google
// Trust Services "WE1" chain anchored at GlobalSign ECC Root CA - R4, so the
// bundle below is that intermediate + root. They are public certificates,
// not secrets. The sketch verifies with them via
// WiFiClientSecure::setCACert() and never uses setInsecure().
// If the host changes CA, re-extract the chain:
//   openssl s_client -connect <host>:443 -servername <host> -showcerts
// and rebuild this macro. Verify with a real request, not setInsecure().
#define API_CA_CERT \
  "-----BEGIN CERTIFICATE-----\n" \
  "MIICjjCCAjOgAwIBAgIQf/NXaJvCTjAtkOGKQb0OHzAKBggqhkjOPQQDAjBQMSQwIgYDVQQLExtH\n" \
  "bG9iYWxTaWduIEVDQyBSb290IENBIC0gUjQxEzARBgNVBAoTCkdsb2JhbFNpZ24xEzARBgNVBAMT\n" \
  "Ckdsb2JhbFNpZ24wHhcNMjMxMjEzMDkwMDAwWhcNMjkwMjIwMTQwMDAwWjA7MQswCQYDVQQGEwJV\n" \
  "UzEeMBwGA1UEChMVR29vZ2xlIFRydXN0IFNlcnZpY2VzMQwwCgYDVQQDEwNXRTEwWTATBgcqhkjO\n" \
  "PQIBBggqhkjOPQMBBwNCAARvzTr+Z1dHTCEDhUDCR127WEcPQMFcF4XGGTfn1XzthkubgdnXGhOl\n" \
  "CgP4mMTG6J7/EFmPLCaY9eYmJbsPAvpWo4IBAjCB/zAOBgNVHQ8BAf8EBAMCAYYwHQYDVR0lBBYw\n" \
  "FAYIKwYBBQUHAwEGCCsGAQUFBwMCMBIGA1UdEwEB/wQIMAYBAf8CAQAwHQYDVR0OBBYEFJB3kjVn\n" \
  "xP+ozKnme9mAeXvMk/k4MB8GA1UdIwQYMBaAFFSwe61FuOJAf/sKbvu+M8k8o4TVMDYGCCsGAQUF\n" \
  "BwEBBCowKDAmBggrBgEFBQcwAoYaaHR0cDovL2kucGtpLmdvb2cvZ3NyNC5jcnQwLQYDVR0fBCYw\n" \
  "JDAioCCgHoYcaHR0cDovL2MucGtpLmdvb2cvci9nc3I0LmNybDATBgNVHSAEDDAKMAgGBmeBDAEC\n" \
  "ATAKBggqhkjOPQQDAgNJADBGAiEAokJL0LgR6SOLR02WWxccAq3ndXp4EMRveXMUVUxMWSMCIQDs\n" \
  "pFWa3fj7nLgouSdkcPy1SdOR2AGm9OQWs7veyXsBwA==\n" \
  "-----END CERTIFICATE-----\n" \
  "-----BEGIN CERTIFICATE-----\n" \
  "MIIB3DCCAYOgAwIBAgINAgPlfvU/k/2lCSGypjAKBggqhkjOPQQDAjBQMSQwIgYDVQQLExtHbG9i\n" \
  "YWxTaWduIEVDQyBSb290IENBIC0gUjQxEzARBgNVBAoTCkdsb2JhbFNpZ24xEzARBgNVBAMTCkds\n" \
  "b2JhbFNpZ24wHhcNMTIxMTEzMDAwMDAwWhcNMzgwMTE5MDMxNDA3WjBQMSQwIgYDVQQLExtHbG9i\n" \
  "YWxTaWduIEVDQyBSb290IENBIC0gUjQxEzARBgNVBAoTCkdsb2JhbFNpZ24xEzARBgNVBAMTCkds\n" \
  "b2JhbFNpZ24wWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAAS4xnnTj2wlDp8uORkcA6SumuU5BwkW\n" \
  "ymOxuYb4ilfBV85C+nOh92VC/x7BALJucw7/xyHlGKSq2XE/qNS5zowdo0IwQDAOBgNVHQ8BAf8E\n" \
  "BAMCAYYwDwYDVR0TAQH/BAUwAwEB/zAdBgNVHQ4EFgQUVLB7rUW44kB/+wpu+74zyTyjhNUwCgYI\n" \
  "KoZIzj0EAwIDRwAwRAIgIk90crlgr/HmnKAWBVBfw147bmF0774BxL4YSFlhgjICICadVGNA3jdg\n" \
  "UM/I2O2dgq43mLyjj0xMqTQrbO/7lZsm\n" \
  "-----END CERTIFICATE-----\n"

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
#define WAKE_TIMEOUT_MS         8000  // connect/read timeout for wake-up POSTs
#define WAKE_RETRY_INTERVAL_MS  5000  // delay between wake-up attempts while the server boots
#define WIFI_RETRY_INTERVAL_MS  5000  // throttled Wi-Fi reconnect attempts

#endif  // ZABO_CONFIG_H
