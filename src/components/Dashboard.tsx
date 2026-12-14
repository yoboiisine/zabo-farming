import { type SensorReading, type OperatingMode } from '../App';
import MoistureGauge from './MoistureGauge';
import MoistureChart from './MoistureChart';
import StatusCard from './StatusCard';

interface DashboardProps {
  reading: SensorReading | null;
  readings: SensorReading[];
  mode: OperatingMode;
  isCollecting: boolean;
  connected: boolean;
}

function getMoistureStatus(moisture: number): { label: string; color: string; bgColor: string } {
  if (moisture < 30) return { label: 'Dry', color: 'text-amber-600', bgColor: 'bg-amber-50 border-amber-200' };
  if (moisture < 70) return { label: 'Moderate', color: 'text-emerald-600', bgColor: 'bg-emerald-50 border-emerald-200' };
  return { label: 'Wet', color: 'text-sky-600', bgColor: 'bg-sky-50 border-sky-200' };
}

function getModeLabel(mode: OperatingMode): string {
  switch (mode) {
    case 'serial': return 'Arduino Serial';
    case 'simulation': return 'Simulation';
    case 'esp32': return 'ESP32 Wi-Fi';
  }
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export default function Dashboard({ reading, readings, mode, isCollecting, connected }: DashboardProps) {
  const status = reading ? getMoistureStatus(reading.moisture) : null;

  return (
    <div className="fade-in">
      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Gauge */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col items-center">
            <MoistureGauge
              value={reading?.moisture ?? 0}
              isActive={isCollecting && connected}
            />
            
            {/* Status Indicator */}
            <div className="mt-4 w-full">
              {status && reading ? (
                <div className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border ${status.bgColor}`}>
                  <div className={`w-2.5 h-2.5 rounded-full ${
                    reading.moisture < 30 ? 'bg-amber-400' : 
                    reading.moisture < 70 ? 'bg-emerald-400' : 'bg-sky-400'
                  }`}></div>
                  <span className={`text-sm font-semibold ${status.color}`}>
                    {status.label}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-center px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-sm text-slate-400">No data</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column - Chart + Info */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          {/* Chart */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex-1">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-700">Moisture Over Time</h3>
              <span className="text-xs text-slate-400">
                {readings.length} readings
              </span>
            </div>
            <MoistureChart readings={readings} />
          </div>

          {/* Status Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <StatusCard
              label="Mode"
              value={getModeLabel(mode)}
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="3"/>
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
                </svg>
              }
            />
            <StatusCard
              label="Status"
              value={isCollecting ? 'Collecting' : 'Idle'}
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 12h-4l-3 9L9 3l-3 9H2"/>
                </svg>
              }
              active={isCollecting}
            />
            <StatusCard
              label="Last Updated"
              value={reading ? formatTime(reading.timestamp) : '—'}
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <polyline points="12 6 12 12 16 14"/>
                </svg>
              }
            />
            <StatusCard
              label="Raw ADC"
              value={reading?.raw !== null && reading?.raw !== undefined ? String(reading.raw) : '—'}
              active={reading?.raw !== null && reading?.raw !== undefined}
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
                </svg>
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}
