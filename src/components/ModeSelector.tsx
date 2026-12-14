import { Check, FlaskConical, Usb, Wifi, type LucideIcon } from 'lucide-react';
import { type OperatingMode } from '../App';

interface ModeSelectorProps {
  currentMode: OperatingMode;
  onModeChange: (mode: OperatingMode) => void;
  disabled: boolean;
}

const modes: { id: OperatingMode; label: string; description: string; icon: LucideIcon }[] = [
  {
    id: 'serial',
    label: 'Arduino Serial',
    description: 'USB serial connection',
    icon: Usb
  },
  {
    id: 'simulation',
    label: 'Simulation',
    description: 'Mock sensor data',
    icon: FlaskConical
  },
  {
    id: 'esp32',
    label: 'ESP32 Wi-Fi',
    description: 'Wireless HTTP endpoint',
    icon: Wifi
  }
];

export default function ModeSelector({ currentMode, onModeChange, disabled }: ModeSelectorProps) {
  return (
    <section className="mb-5">
      <h2 className="mb-3 text-[11px] font-medium text-slate-500">Operating mode</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {modes.map((mode) => {
          const isActive = currentMode === mode.id;
          const Icon = mode.icon;
          return (
            <button
              key={mode.id}
              onClick={() => onModeChange(mode.id)}
              disabled={disabled}
              aria-pressed={isActive}
              className={`
                relative rounded-2xl border p-4 text-left transition-colors duration-200
                ${
                  isActive
                    ? 'border-emerald-500/60 bg-emerald-50/50 shadow-[0_10px_26px_-18px_rgba(5,150,105,0.45)]'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                }
                ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}
              `}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    isActive ? 'bg-emerald-100/70 text-emerald-700' : 'bg-slate-100/80 text-slate-500'
                  }`}
                >
                  <Icon size={16} strokeWidth={2} />
                </span>
                <div className="min-w-0">
                  <div className={`text-[13px] font-semibold ${isActive ? 'text-emerald-900' : 'text-slate-800'}`}>
                    {mode.label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">{mode.description}</div>
                </div>
              </div>
              {isActive && (
                <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
