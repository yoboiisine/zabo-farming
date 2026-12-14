import { useState } from 'react';
import { type SerialPort } from '../App';

interface ConnectionPanelProps {
  ports: SerialPort[];
  isCollecting: boolean;
  onConnect: (portPath: string, baudRate: number) => void;
  onDisconnect: () => void;
  onRefreshPorts: () => void;
}

export default function ConnectionPanel({ ports, isCollecting, onConnect, onDisconnect, onRefreshPorts }: ConnectionPanelProps) {
  const [selectedPort, setSelectedPort] = useState('');
  const [baudRate, setBaudRate] = useState(9600);

  return (
    <div className="mb-8 p-5 bg-white rounded-xl border border-slate-200 shadow-sm slide-up">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-800">Serial Connection</h3>
        <button
          onClick={onRefreshPorts}
          className="text-xs text-slate-500 hover:text-slate-700 flex items-center gap-1 transition-colors"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="23 4 23 10 17 10"/>
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
          </svg>
          Refresh ports
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Serial Port</label>
          <select
            value={selectedPort}
            onChange={(e) => setSelectedPort(e.target.value)}
            disabled={isCollecting}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400 disabled:opacity-50"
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
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Baud Rate</label>
          <select
            value={baudRate}
            onChange={(e) => setBaudRate(parseInt(e.target.value))}
            disabled={isCollecting}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400 disabled:opacity-50"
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
              className="px-5 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Connect
            </button>
          ) : (
            <button
              onClick={onDisconnect}
              className="px-5 py-2 rounded-lg bg-rose-600 text-white text-sm font-medium hover:bg-rose-700 transition-colors"
            >
              Disconnect
            </button>
          )}
        </div>
      </div>

      {ports.length === 0 && (
        <p className="mt-3 text-xs text-slate-400">
          No serial ports detected. Make sure your Arduino is connected via USB.
        </p>
      )}
    </div>
  );
}
