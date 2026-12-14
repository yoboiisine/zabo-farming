import { OPTIMAL_MAX, OPTIMAL_MIN, OPTIMAL_ZONE, moistureBand } from '../lib/moisture';

interface MoistureGaugeProps {
  value: number;
  isActive: boolean;
}

const CENTER = 100;
const RADIUS = 80;
const STROKE = 10;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Ticks every 10%; the ones at the 30/70 thresholds are drawn heavier. */
const TICKS = Array.from({ length: 11 }, (_, i) => i * 10);

/** Polar position for a 0-100 moisture value, with 12 o'clock as the origin. */
function polar(value: number, radius: number) {
  const angle = ((-90 + (value / 100) * 360) * Math.PI) / 180;
  return {
    x: CENTER + radius * Math.cos(angle),
    y: CENTER + radius * Math.sin(angle)
  };
}

export default function MoistureGauge({ value, isActive }: MoistureGaugeProps) {
  const clamped = Math.min(100, Math.max(0, value));
  const band = moistureBand(clamped);

  const zoneLength = ((OPTIMAL_MAX - OPTIMAL_MIN) / 100) * CIRCUMFERENCE;
  const arcOffset = CIRCUMFERENCE - (clamped / 100) * CIRCUMFERENCE;
  const ink = band.ink;

  return (
    <div className="dial-shell relative aspect-square w-full max-w-[240px]">
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 200 200"
        role="img"
        aria-label={
          isActive
            ? `Soil moisture ${Math.round(clamped)} percent, ${band.label.toLowerCase()}`
            : 'Soil moisture unavailable'
        }
      >
        <defs>
          <linearGradient id="gaugeArc" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={band.arcFrom} />
            <stop offset="100%" stopColor={band.arcTo} />
          </linearGradient>
        </defs>

        {/* Track */}
        <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" stroke="#eef2f7" strokeWidth={STROKE} />

        {/* Target band, aligned with the chart's 30-70% band */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          fill="none"
          stroke={OPTIMAL_ZONE}
          strokeOpacity={0.14}
          strokeWidth={STROKE}
          strokeDasharray={`${zoneLength} ${CIRCUMFERENCE - zoneLength}`}
          strokeDashoffset={-((OPTIMAL_MIN / 100) * CIRCUMFERENCE)}
          transform={`rotate(-90 ${CENTER} ${CENTER})`}
        />

        {/* Threshold ticks */}
        {TICKS.map((tick) => {
          const isThreshold = tick === OPTIMAL_MIN || tick === OPTIMAL_MAX;
          const inner = polar(tick, 90);
          const outer = polar(tick, isThreshold ? 98 : 94);
          return (
            <line
              key={tick}
              x1={inner.x}
              y1={inner.y}
              x2={outer.x}
              y2={outer.y}
              stroke={isThreshold ? '#cbd5e1' : '#e8edf3'}
              strokeWidth={isThreshold ? 2 : 1}
              strokeLinecap="round"
            />
          );
        })}

        {/* Progress arc */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          fill="none"
          stroke="url(#gaugeArc)"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={isActive ? arcOffset : CIRCUMFERENCE}
          strokeOpacity={isActive ? 1 : 0}
          transform={`rotate(-90 ${CENTER} ${CENTER})`}
          className="dial-arc"
          style={{ filter: isActive ? `drop-shadow(0 0 6px ${band.glow})` : 'none' }}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5">
        <div className="flex h-[60px] items-center justify-center">
          {isActive ? (
            <div className="flex items-baseline gap-0.5">
              <span
                className="dial-value font-semibold leading-none tracking-[-0.04em] tabular-nums transition-colors duration-300"
                style={{ color: ink }}
              >
                {Math.round(clamped)}
              </span>
              <span className="text-xl font-medium transition-colors duration-300" style={{ color: ink }}>
                %
              </span>
            </div>
          ) : (
            /* A light, small dash reads as an empty value; a 60px one reads as a glitch. */
            <span className="text-4xl font-medium leading-none text-slate-300">—</span>
          )}
        </div>

        {isActive ? (
          <span
            className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
            style={{
              backgroundColor: band.chipBg,
              color: band.chipInk,
              boxShadow: `inset 0 0 0 1px ${band.chipRing}`
            }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: band.ink }} />
            {band.label}
          </span>
        ) : (
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500">
            No data
          </span>
        )}
      </div>
    </div>
  );
}
