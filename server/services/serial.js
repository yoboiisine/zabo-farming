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

export class SerialService extends EventEmitter {
  constructor() {
    super();
    this.port = null;
    this.parser = null;
    this.connected = false;
    this.availablePorts = [];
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
        this.port = new SerialPort({
          path: portPath,
          baudRate: parseInt(baudRate),
          autoOpen: false
        });

        this.parser = this.port.pipe(new ReadlineParser({ delimiter: '\n' }));

        this.port.on('open', () => {
          this.connected = true;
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

    // Try JSON first
    try {
      const json = JSON.parse(line);
      if (json.moisture !== undefined) {
        return {
          moisture: parseFloat(json.moisture),
          raw: json.raw || null,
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
      // Convert raw ADC to percentage (typical capacitive sensor)
      // Dry = ~600-700, Wet = ~250-350 (varies by sensor)
      const dryValue = 650;
      const wetValue = 300;
      const moisture = Math.round(
        ((dryValue - rawValue) / (dryValue - wetValue)) * 100
      );
      return {
        moisture: Math.min(100, Math.max(0, moisture)),
        raw: rawValue,
        sensorPin: 'A0',
        timestamp: Date.now(),
        source: 'serial'
      };
    }

    return null;
  }

  disconnect() {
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
