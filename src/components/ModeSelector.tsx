import { type OperatingMode } from '../App';

interface ModeSelectorProps {
  currentMode: OperatingMode;
  onModeChange: (mode: OperatingMode) => void;
  disabled: boolean;
}

const modes: { id: OperatingMode; label: string; description: string; icon: string }[] = [
  {
    id: 'serial',
    label: 'Arduino Serial',
    description: 'USB serial connection',
    icon: '⚡'
  },
  {
    id: 'simulation',
    label: 'Simulation',
    description: 'Mock sensor data',
    icon: '🧪'
  },
  {
    id: 'esp32',
    label: 'ESP32 Wi-Fi',
    description: 'Wireless HTTP endpoint',
    icon: '📡'
  }
];

export default function ModeSelector({ currentMode, onModeChange, disabled }: ModeSelectorProps) {
  return (
    <div className="mb-8 slide-up">
      <div className="flex items-center gap-2 mb-3">
        <h2 className="text-sm font-medium text-slate-500 uppercase tracking-wider">Operating Mode</h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {modes.map((mode) => {
          const isActive = currentMode === mode.id;
          return (
            <button
              key={mode.id}
              onClick={() => onModeChange(mode.id)}
              disabled={disabled}
              className={`
                relative p-4 rounded-xl border-2 text-left transition-all duration-200
                ${isActive 
                  ? 'border-emerald-500 bg-emerald-50/50 shadow-sm shadow-emerald-100' 
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm'
                }
                ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
              `}
            >
              <div className="flex items-start gap-3">
                <span className="text-xl">{mode.icon}</span>
                <div>
                  <div className={`text-sm font-semibold ${isActive ? 'text-emerald-800' : 'text-slate-800'}`}>
                    {mode.label}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">{mode.description}</div>
                </div>
              </div>
              {isActive && (
                <div className="absolute top-3 right-3">
                  <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
