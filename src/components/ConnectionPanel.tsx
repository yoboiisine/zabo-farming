import { useState } from 'react';
import { RefreshCw, Usb } from 'lucide-react';
import { type SerialPort } from '../App';

interface ConnectionPanelProps {
  ports: SerialPort[];
  isCollecting: boolean;
  onConnect: (portPath: string, baudRate: number) => void;
  onDisconnect: () => void;
  onRefreshPorts: () => void;
}

const SELECT_CLASS =
  'w-full rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-sm text-slate-800 transition-colors focus:border-emerald-400 focus:bg-white focus:outline-none disabled:opacity-50';

export default function ConnectionPanel({ ports, isCollecting, onConnect, onDisconnect, onRefreshPorts }: ConnectionPanelProps) {
  const [selectedPort, setSelectedPort] = useState('');
  const [baudRate, setBaudRate] = useState(9600);

  return (
    <section className="card mb-5 p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-[13px] font-semibold text-slate-800">
          <Usb size={15} className="text-slate-400" />
          Serial connection
        </h3>
        <button
          onClick={onRefreshPorts}
          className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 transition-colors hover:text-emerald-700"
        >
          <RefreshCw size={13} />
          Refresh ports
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <label className="mb-1.5 block text-[11px] font-medium text-slate-500">Serial port</label>
          <select
            value={selectedPort}
            onChange={(e) => setSelectedPort(e.target.value)}
            disabled={isCollecting}
            className={SELECT_CLASS}
          >
            <option value="">Select a port...</option>
            {ports.map((port) => (
              <option key={port.path} value={port.path}>
                {port.path} {port.manufacturer !== 'Unknown' ? `(${port.manufacturer})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="w-full sm:w-32">
          <label className="mb-1.5 block text-[11px] font-medium text-slate-500">Baud rate</label>
          <select
            value={baudRate}
            onChange={(e) => setBaudRate(parseInt(e.target.value))}
            disabled={isCollecting}
            className={SELECT_CLASS}
          >
            <option value={9600}>9600</option>
            <option value={19200}>19200</option>
            <option value={38400}>38400</option>
            <option value={57600}>57600</option>
            <option value={115200}>115200</option>
            <option value={230400}>230400</option>
          </select>
        </div>

        <div className="flex items-end">
          {!isCollecting ? (
            <button
              onClick={() => selectedPort && onConnect(selectedPort, baudRate)}
              disabled={!selectedPort}
              className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white shadow-sm shadow-emerald-600/20 transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Connect
            </button>
          ) : (
            <button
              onClick={onDisconnect}
              className="rounded-lg bg-rose-600 px-5 py-2 text-sm font-medium text-white shadow-sm shadow-rose-600/20 transition-colors hover:bg-rose-700"
            >
              Disconnect
            </button>
          )}
        </div>
      </div>

      {ports.length === 0 && (
        <p className="mt-3 text-[11px] text-slate-500">
          No serial ports detected. Make sure your Arduino is connected via USB.
        </p>
      )}
    </section>
  );
}
