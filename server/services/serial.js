import { EventEmitter } from 'events';

let SerialPort, ReadlineParser;
let serialportAvailable = false;

try {
  const serialportModule = await import('serialport');
  const parserModule = await import('@serialport/parser-readline');
  SerialPort = serialportModule.SerialPort;
  ReadlineParser = parserModule.ReadlineParser;
  serialportAvailable = true;
} catch (e) {
  console.warn('⚠️  Serialport module not available. Serial mode will be disabled.');
  console.warn('   Install with: npm install serialport @serialport/parser-readline');
}

// ─── Raw ADC -> moisture calibration ────────────────────────────────────────
// 10-bit ADC (Arduino Uno). Override with env vars for other sensors/boards:
//   MOISTURE_DRY_RAW=1000 MOISTURE_WET_RAW=300
const parseCalibration = (value, fallback) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const DRY_RAW = parseCalibration(process.env.MOISTURE_DRY_RAW, 1000);
const WET_RAW = parseCalibration(process.env.MOISTURE_WET_RAW, 300);
const CALIBRATION_VALID = DRY_RAW > WET_RAW;
const EFFECTIVE_DRY_RAW = CALIBRATION_VALID ? DRY_RAW : 1000;
const EFFECTIVE_WET_RAW = CALIBRATION_VALID ? WET_RAW : 300;

export function rawToMoisture(raw) {
  const percentage =
    ((EFFECTIVE_DRY_RAW - raw) / (EFFECTIVE_DRY_RAW - EFFECTIVE_WET_RAW)) * 100;
  return Math.round(Math.min(100, Math.max(0, percentage)) * 10) / 10;
}

export class SerialService extends EventEmitter {
  constructor() {
    super();
    this.port = null;
    this.parser = null;
    this.connected = false;
    this.availablePorts = [];
    this.baudRate = 9600;
    this.kickTimer = null;
  }

  async listPorts() {
    if (!serialportAvailable) {
      return [];
    }
    try {
      const ports = await SerialPort.list();
      this.availablePorts = ports.map(p => ({
        path: p.path,
        manufacturer: p.manufacturer || 'Unknown',
        vendorId: p.vendorId,
        productId: p.productId
      }));
      return this.availablePorts;
    } catch (error) {
      console.error('Error listing ports:', error.message);
      return [];
    }
  }

  getAvailablePorts() {
    return this.availablePorts;
  }

  async connect(portPath, baudRate = 9600) {
    if (!serialportAvailable) {
      throw new Error('Serialport module not available. Install with: npm install serialport @serialport/parser-readline');
    }

    if (this.port && this.connected) {
      this.disconnect();
    }

    return new Promise((resolve, reject) => {
      try {
        this.baudRate = parseInt(baudRate);
        this.port = new SerialPort({
          path: portPath,
          baudRate: this.baudRate,
          autoOpen: false
        });

        this.parser = this.port.pipe(new ReadlineParser({ delimiter: '\n' }));

        this.port.on('open', () => {
          this.connected = true;
          this.startReadKeepAlive();
          console.log(`Serial port opened: ${portPath} at ${baudRate} baud`);
          resolve();
        });

        this.port.on('error', (err) => {
          console.error('Serial port error:', err.message);
          this.emit('error', err.message);
          this.connected = false;
          reject(err);
        });

        this.port.on('close', () => {
          this.connected = false;
          this.stopReadKeepAlive();
          console.log('Serial port closed');
        });

        // Parse incoming data
        this.parser.on('data', (data) => {
          const line = data.toString().trim();
          if (!line) return;

          const reading = this.parseLine(line);
          if (reading) {
            this.emit('data', reading);
          }
        });

        this.port.open();
      } catch (error) {
        reject(error);
      }
    });
  }

  parseLine(line) {
    // Expected format from Arduino: "MOISTURE:XX" or just a number (raw ADC value)
    // Also support JSON format: {"moisture": XX, "raw": XXXX}
    // When a raw ADC value is present it is the source of truth: many sketches
    // ship a hardcoded map() that reports 0% for out-of-range dry readings.

    // Try JSON first
    try {
      const json = JSON.parse(line);
      const raw = Number.isFinite(Number(json.raw)) && json.raw !== null
        ? Number(json.raw)
        : null;

      if (raw !== null) {
        return {
          moisture: rawToMoisture(raw),
          raw,
          sensorPin: json.pin || 'A0',
          timestamp: Date.now(),
          source: 'serial'
        };
      }

      if (json.moisture !== undefined) {
        return {
          moisture: Math.min(100, Math.max(0, parseFloat(json.moisture))),
          raw: null,
          sensorPin: json.pin || 'A0',
          timestamp: Date.now(),
          source: 'serial'
        };
      }
    } catch (e) {
      // Not JSON, continue parsing
    }

    // Try "MOISTURE:XX" format
    const match = line.match(/MOISTURE[:\s=]+(\d+\.?\d*)/i);
    if (match) {
      const moisture = parseFloat(match[1]);
      return {
        moisture: Math.min(100, Math.max(0, moisture)),
        raw: null,
        sensorPin: 'A0',
        timestamp: Date.now(),
        source: 'serial'
      };
    }

    // Try plain number (raw ADC value, 0-1023)
    const rawValue = parseInt(line);
    if (!isNaN(rawValue) && rawValue >= 0 && rawValue <= 1023) {
      return {
        moisture: rawToMoisture(rawValue),
        raw: rawValue,
        sensorPin: 'A0',
        timestamp: Date.now(),
        source: 'serial'
      };
    }

    return null;
  }

  // ─── Windows read keep-alive ───────────────────────────────────────────────
  // usbser.sys / some USB-serial bridges can leave overlapped reads pending
  // until *any* other COM call is made, which delays RX data by 10-30s (the
  // serial monitor shows data normally in the meantime). Issuing a no-op
  // SetCommState keeps the read completions flowing. Tune or disable with
  // SERIAL_READ_KICK_MS (0 disables), Windows only.
  startReadKeepAlive() {
    this.stopReadKeepAlive();
    if (process.platform !== 'win32') return;

    const kickMs = Number.parseInt(process.env.SERIAL_READ_KICK_MS ?? '250', 10);
    if (!Number.isFinite(kickMs) || kickMs <= 0) return;

    this.kickTimer = setInterval(() => {
      const port = this.port;
      if (!port || !port.isOpen) return;
      port.update({ baudRate: this.baudRate }, () => {});
    }, kickMs);
  }

  stopReadKeepAlive() {
    if (this.kickTimer) {
      clearInterval(this.kickTimer);
      this.kickTimer = null;
    }
  }

  disconnect() {
    this.stopReadKeepAlive();
    if (this.port) {
      try {
        this.port.close();
      } catch (e) {
        // Port might already be closed
      }
      this.port = null;
      this.parser = null;
      this.connected = false;
    }
  }

  stop() {
    this.disconnect();
  }
}
