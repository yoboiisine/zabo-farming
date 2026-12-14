/*
  Soil Moisture Demo — Arduino Uno / Nano (ATmega328P, 10-bit ADC)

  Demo script:
    - Sensor in air      -> raw ~950-1020 -> dashboard ~0-6 %  (reading DROPS)
    - Sensor in water    -> raw ~300-450  -> dashboard ~80-100 % (reading RISES)
    - Back into air      -> reading falls again

  Wiring:
    Sensor VCC  -> 5V
    Sensor GND  -> GND
    Sensor AOUT -> A0

  Serial protocol: 9600 8N1, one JSON line every 250 ms (4 updates/sec):
    {"raw":512,"pin":"A0"}

  The backend derives the moisture percentage from "raw" using its own
  calibration, so this sketch contains no map()/magic numbers. If your
  dashboard reads 0 % in water or 100 % in air, adjust the server instead:

    MOISTURE_DRY_RAW=1000 MOISTURE_WET_RAW=300 npm run server

  Board settings (pin, baud rate, interval, filtering) live in config.h — copy
  config.example.h to config.h before uploading. Keep the baud rate here and in
  the dashboard identical. For a faster refresh (10 Hz), use 115200 on both
  sides and set SAMPLE_INTERVAL_MS to 100.
*/

#if __has_include("config.h")
  #include "config.h"
#else
  #error "Missing config.h. Copy config.example.h to config.h, then upload again."
#endif

#ifndef SENSOR_PIN
  #error "config.h must define SENSOR_PIN"
#endif
#ifndef SENSOR_PIN_NAME
  #error "config.h must define SENSOR_PIN_NAME"
#endif
#ifndef SERIAL_BAUD
  #error "config.h must define SERIAL_BAUD"
#endif

#if (MEDIAN_SAMPLES % 2) == 0
  #error "MEDIAN_SAMPLES must be an odd number"
#endif

uint16_t smoothedRaw = 0;

// Take several ADC samples and return the median. The median throws away
// single-sample spikes and the odd floating-reading glitch, which makes the
// gauge move smoothly instead of jumping around.
uint16_t readMedianRaw() {
  uint16_t samples[MEDIAN_SAMPLES];

  for (uint8_t i = 0; i < MEDIAN_SAMPLES; i++) {
    samples[i] = analogRead(SENSOR_PIN);
    delay(2);
  }

  // Insertion sort (tiny array, no library needed)
  for (uint8_t i = 1; i < MEDIAN_SAMPLES; i++) {
    uint16_t key = samples[i];
    int8_t j = i - 1;
    while (j >= 0 && samples[j] > key) {
      samples[j + 1] = samples[j];
      j--;
    }
    samples[j + 1] = key;
  }

  return samples[MEDIAN_SAMPLES / 2];
}

void setup() {
  Serial.begin(SERIAL_BAUD);
  pinMode(SENSOR_PIN, INPUT);

  // Prime the filter so the very first published value is already stable.
  smoothedRaw = readMedianRaw();
}

void loop() {
  static uint32_t lastSampleMs = 0;

  if (millis() - lastSampleMs < SAMPLE_INTERVAL_MS) {
    return;
  }
  lastSampleMs = millis();

  uint16_t raw = readMedianRaw();

  // Exponential moving average: responsive to a real dip, steady in air.
  smoothedRaw = (uint16_t)(SMOOTHING * raw + (1.0 - SMOOTHING) * smoothedRaw + 0.5);

  // The dashboard uses "raw" as the source of truth.
  Serial.print(F("{\"raw\":"));
  Serial.print(smoothedRaw);
  Serial.print(F(",\"pin\":\""));
  Serial.print(SENSOR_PIN_NAME);
  Serial.println(F("\"}"));
}
