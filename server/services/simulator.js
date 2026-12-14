export class SimulatorService {
  constructor() {
    this.interval = null;
    this.dataCallback = null;
    this.currentMoisture = 45; // Start at moderate level
    this.targetMoisture = 50;
    this.trend = 0;
    this.noiseLevel = 0.3;
    this.lastChangeTime = Date.now();
    this.cycleDuration = 30000; // 30 second cycle for trends
  }

  start() {
    if (this.interval) {
      this.stop();
    }

    console.log('Simulator started - generating mock soil moisture data');

    // Generate readings every 1.5 seconds
    this.interval = setInterval(() => {
      this.generateReading();
    }, 1500);

    // Generate initial reading immediately
    this.generateReading();
  }

  generateReading() {
    const now = Date.now();

    // Change target moisture periodically (simulates watering/drying cycles)
    if (now - this.lastChangeTime > this.cycleDuration) {
      this.lastChangeTime = now;
      // New target: could be watering (high) or drying (low)
      this.targetMoisture = 20 + Math.random() * 60; // 20-80%
      this.cycleDuration = 20000 + Math.random() * 40000; // 20-60s
    }

    // Move towards target with some randomness
    const diff = this.targetMoisture - this.currentMoisture;
    const moveSpeed = 0.02 + Math.random() * 0.03;
    this.currentMoisture += diff * moveSpeed;

    // Add natural noise (sensor fluctuation)
    const noise = (Math.random() - 0.5) * this.noiseLevel * 2;
    this.currentMoisture += noise;

    // Occasional larger fluctuations (e.g., water droplet)
    if (Math.random() < 0.02) {
      this.currentMoisture += (Math.random() - 0.3) * 3;
    }

    // Clamp to valid range
    this.currentMoisture = Math.max(0, Math.min(100, this.currentMoisture));

    // Simulate raw ADC value (inversely proportional to moisture for capacitive sensor)
    const dryADC = 650;
    const wetADC = 300;
    const rawADC = Math.round(dryADC - (this.currentMoisture / 100) * (dryADC - wetADC));

    const reading = {
      moisture: Math.round(this.currentMoisture * 10) / 10,
      raw: rawADC + Math.round((Math.random() - 0.5) * 10),
      sensorPin: 'A0',
      timestamp: now,
      source: 'simulation'
    };

    if (this.dataCallback) {
      this.dataCallback(reading);
    }
  }

  stop() {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
      console.log('Simulator stopped');
    }
  }

  onData(callback) {
    this.dataCallback = callback;
  }
}
