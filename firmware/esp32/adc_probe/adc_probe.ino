/*
  Zabo Farming — ESP32 ADC diagnostic (read-only tool, not product firmware)

  Reads every ADC1-capable pin on a classic ESP32 and prints raw counts plus
  millivolts twice a second. Nothing is written to any pin, so it is safe to
  leave the sensor wired wherever it is.

  Use it to answer two questions:
    1. Which chip is this really? (ESP32 / S3 / C3 have different ADC pins)
    2. Which pin does the sensor's AO actually reach?

  Move the AO jumper between D34, D35, D32, D33, D36/VP, D39/VN while it runs.
  The column that changes with soil moisture is the pin you should put in
  config.h. A column that stays 0000(0000mV) is not receiving the signal.

  Flash it, read the Serial Monitor at 115200, then re-flash the real sketch.

  Arduino CLI:
    arduino-cli compile --fqbn esp32:esp32:esp32 firmware/esp32/adc_probe
    arduino-cli upload  --fqbn esp32:esp32:esp32 -p COM4 firmware/esp32/adc_probe
*/

#include <Arduino.h>

// ADC1 pins on a classic ESP32. GPIO34/35/36/39 are input-only, 32/33 are not.
static const uint8_t PINS[] = {34, 35, 32, 33, 36, 39};
static const size_t  PIN_COUNT = sizeof(PINS) / sizeof(PINS[0]);

void setup() {
  Serial.begin(115200);
  delay(300);

  Serial.println();
  Serial.println("[DIAG] Zabo Farming ADC probe");
  Serial.printf("[DIAG] Chip: %s  rev=%d  cores=%d\n",
                ESP.getChipModel(), ESP.getChipRevision(), ESP.getChipCores());
  Serial.printf("[DIAG] SDK: %s\n", ESP.getSdkVersion());
  Serial.printf("[DIAG] CPU: %u MHz  Flash: %u MB\n",
                (unsigned)ESP.getCpuFreqMHz(), (unsigned)(ESP.getFlashChipSize() / (1024 * 1024)));

  analogReadResolution(12);
  for (size_t i = 0; i < PIN_COUNT; i++) {
    analogSetPinAttenuation(PINS[i], ADC_11db);
  }

  Serial.println("[DIAG] Read-only scan every 500 ms. No pin is driven.");
  Serial.println("[DIAG] Move the sensor AO between D34/D35/D32/D33/D36/D39;");
  Serial.println("[DIAG] the column that follows the moisture is the live pin.");
  Serial.println();
}

void loop() {
  Serial.print("[DIAG]");

  for (size_t i = 0; i < PIN_COUNT; i++) {
    // MilliVolts first (it re-samples internally), then plain raw counts.
    const int mv  = analogReadMilliVolts(PINS[i]);
    const int raw = analogRead(PINS[i]);
    Serial.printf("  GPIO%02u=%4d(%4dmV)", (unsigned)PINS[i], raw, mv);
  }

  Serial.println();
  delay(500);
}
