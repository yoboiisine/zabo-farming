interface MoistureGaugeProps {
  value: number;
  isActive: boolean;
}

export default function MoistureGauge({ value, isActive }: MoistureGaugeProps) {
  const radius = 80;
  const strokeWidth = 10;
  const circumference = 2 * Math.PI * radius;
  const progress = (value / 100) * circumference;
  const offset = circumference - progress;

  // Color based on moisture level
  const getColor = () => {
    if (value < 30) return { stroke: '#f59e0b', text: '#d97706' };
    if (value < 70) return { stroke: '#10b981', text: '#059669' };
    return { stroke: '#0ea5e9', text: '#0284c7' };
  };

  const color = getColor();

  return (
    <div className="relative">
      <svg width="200" height="200" viewBox="0 0 200 200" className="transform -rotate-90">
        {/* Background circle */}
        <circle
          cx="100"
          cy="100"
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={strokeWidth}
        />
        {/* Progress circle */}
        <circle
          cx="100"
          cy="100"
          r={radius}
          fill="none"
          stroke={isActive ? color.stroke : '#cbd5e1'}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={isActive ? offset : circumference}
          strokeLinecap="round"
          className="gauge-ring"
        />
      </svg>
      
      {/* Center text */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span 
          className="text-4xl font-bold tracking-tight transition-colors duration-150"
          style={{ color: isActive ? color.text : '#94a3b8' }}
        >
          {isActive ? Math.round(value) : '—'}
        </span>
        <span className="text-sm text-slate-400 mt-1">
          {isActive ? '% moisture' : 'no data'}
        </span>
      </div>
    </div>
  );
}
