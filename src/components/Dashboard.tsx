import { Activity, Clock, Cpu, Signal } from 'lucide-react';
import { type SensorReading, type OperatingMode } from '../App';
import MoistureGauge from './MoistureGauge';
import MoistureChart from './MoistureChart';
import StatusCard from './StatusCard';
import { OPTIMAL_MAX, OPTIMAL_MIN } from '../lib/moisture';

interface DashboardProps {
  reading: SensorReading | null;
  readings: SensorReading[];
  mode: OperatingMode;
  isCollecting: boolean;
  deviceLive: boolean;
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

/** Min / avg / max across the readings currently on screen. */
function getWindowRange(readings: SensorReading[]) {
  if (readings.length === 0) return null;
  const values = readings.map((r) => r.moisture);
  const avg = values.reduce((sum, v) => sum + v, 0) / values.length;
  return {
    min: String(Math.round(Math.min(...values))),
    avg: avg.toFixed(1),
    max: String(Math.round(Math.max(...values)))
  };
}

function RangeStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-2">
      <p className="text-[11px] font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-semibold tabular-nums text-slate-700">{value}</p>
    </div>
  );
}

export default function Dashboard({ reading, readings, mode, isCollecting, deviceLive }: DashboardProps) {
  const range = getWindowRange(readings);
  // Only animate the gauge as "live" while the device is actually reporting;
  // isCollecting alone stays true for the whole esp32 mode.
  const isLive = isCollecting && deviceLive;

  return (
    <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
      {/* Left column - dial */}
      <div className="min-w-0 lg:col-span-1">
        <div className="card card-hero flex h-full flex-col p-5 sm:p-6">
          {/* Between the phone and desktop layouts the card is wider than it is
              tall, so the dial and its stats are held in a centred column
              instead of being flung to the card's edges. */}
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center py-2">
            <MoistureGauge value={reading?.moisture ?? 0} isActive={isLive} />
          </div>

          <div className="mx-auto mt-5 w-full max-w-md border-t border-slate-100 pt-4">
            <div className="grid grid-cols-3 divide-x divide-slate-100 text-center">
              <RangeStat label="Min" value={range ? `${range.min}%` : '—'} />
              <RangeStat label="Avg" value={range ? `${range.avg}%` : '—'} />
              <RangeStat label="Max" value={range ? `${range.max}%` : '—'} />
            </div>
          </div>
        </div>
      </div>

      {/* Right column - trend + session tiles */}
      <div className="flex min-w-0 flex-col gap-4 sm:gap-5 lg:col-span-2">
        <div className="card flex-1 p-5 sm:p-6">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h3 className="min-w-0 text-[13px] font-semibold text-slate-800">Moisture over time</h3>
            <span className="shrink-0 text-[11px] font-medium tabular-nums text-slate-500">
              {readings.length} readings
            </span>
          </div>

          <MoistureChart readings={readings} />

          <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
            <span className="h-2 w-4 rounded-sm bg-emerald-500/15 ring-1 ring-inset ring-emerald-500/25" />
            <span className="text-[11px] font-medium text-slate-500">
              {OPTIMAL_MIN}–{OPTIMAL_MAX}% target range
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatusCard
            label="Mode"
            value={getModeLabel(mode)}
            icon={<Cpu size={15} strokeWidth={2} />}
          />
          <StatusCard
            label="Status"
            value={deviceLive ? 'Collecting' : 'Idle'}
            icon={<Activity size={15} strokeWidth={2} />}
            active={deviceLive}
          />
          <StatusCard
            label="Last updated"
            value={reading ? formatTime(reading.timestamp) : '—'}
            icon={<Clock size={15} strokeWidth={2} />}
          />
          <StatusCard
            label="Raw ADC"
            value={reading?.raw !== null && reading?.raw !== undefined ? String(reading.raw) : '—'}
            icon={<Signal size={15} strokeWidth={2} />}
            active={reading?.raw !== null && reading?.raw !== undefined}
          />
        </div>
      </div>
    </div>
  );
}
