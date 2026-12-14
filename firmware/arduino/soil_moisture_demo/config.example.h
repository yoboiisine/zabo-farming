/*
  Zabo Farming — Arduino Uno / Nano soil moisture demo configuration (EXAMPLE)

  Copy this file to config.h, then adjust the values you need:

      Copy-Item config.example.h config.h      (PowerShell)

  config.h is ignored by Git. This sketch holds no credentials or secrets, but
  the same pattern keeps board-specific settings out of the sketch source.
*/

#ifndef ZABO_ARDUINO_CONFIG_H
#define ZABO_ARDUINO_CONFIG_H

// ─── Sensor ─────────────────────────────────────────────────────────────────
// Analog input the sensor's AOUT is wired to. On an Uno/Nano use A0-A5.
// Keep SENSOR_PIN_NAME in sync — it is sent to the dashboard in the JSON line.
#define SENSOR_PIN       A0
#define SENSOR_PIN_NAME  "A0"

// ─── Serial ─────────────────────────────────────────────────────────────────
// Must match the baud rate selected in the dashboard's Connection panel.
#define SERIAL_BAUD 9600

// ─── Sampling ───────────────────────────────────────────────────────────────
// 250 ms = 4 readings/s and matches the dashboard's 5 Hz UI refresh.
// For 10 Hz, use SERIAL_BAUD 115200 on both sides and 100 ms here.
#define SAMPLE_INTERVAL_MS 250

// Median filter width. Must be odd; 7 rejects single-sample ADC spikes.
#define MEDIAN_SAMPLES 7

// Exponential moving average factor:
//   0 = very smooth but slow to react, 1 = no smoothing (raw jitter)
#define SMOOTHING 0.5

#endif  // ZABO_ARDUINO_CONFIG_H
