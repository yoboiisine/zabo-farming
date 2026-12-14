import { cubicBezier, motion, useReducedMotion, type MotionProps } from 'framer-motion';
import { LineChart } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps
} from 'recharts';
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent';
import { type SensorReading } from '../App';
import { OPTIMAL_MAX, OPTIMAL_MIN, OPTIMAL_ZONE, moistureBand } from '../lib/moisture';

interface MoistureChartProps {
  readings: SensorReading[];
}

interface TooltipPoint {
  time: string;
  moisture: number;
}

const ease = cubicBezier(0.22, 1, 0.36, 1);
const AXIS_TICK = { fontSize: 10, fill: '#64748b', fontVariantNumeric: 'tabular-nums' } as const;

function MoistureTooltip({ active, payload }: TooltipProps<ValueType, NameType>) {
  if (!active || !payload || payload.length === 0) return null;

  const point = payload[0].payload as TooltipPoint;
  const band = moistureBand(point.moisture);

  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-lg shadow-slate-900/5 backdrop-blur-sm">
      <p className="text-[10.5px] font-medium tabular-nums text-slate-500">{point.time}</p>
      <p className="mt-0.5 flex items-baseline gap-1.5">
        <span className="text-[15px] font-semibold tabular-nums" style={{ color: band.ink }}>
          {point.moisture.toFixed(1)}
          <span className="text-[11px] font-medium">%</span>
        </span>
        <span className="text-[10.5px] font-semibold" style={{ color: band.chipInk }}>
          {band.label}
        </span>
      </p>
    </div>
  );
}

export default function MoistureChart({ readings }: MoistureChartProps) {
  const prefersReduced = useReducedMotion();

  // The plot fades in once, when it first has data.
  const reveal: MotionProps = prefersReduced
    ? {}
    : {
        initial: { opacity: 0, y: 6 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.5, ease }
      };

  if (readings.length === 0) {
    return (
      <motion.div
        key="empty"
        {...reveal}
        className="flex h-48 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-200 bg-slate-50/50"
      >
        <LineChart size={20} className="text-slate-300" />
        <p className="text-[13px] font-medium text-slate-500">Waiting for the first reading</p>
        <p className="text-[11px] text-slate-500">Data appears here as soon as the sensor reports.</p>
      </motion.div>
    );
  }

  const chartData = readings.map((r) => ({
    time: new Date(r.timestamp).toLocaleTimeString([], { minute: '2-digit', second: '2-digit' }),
    moisture: r.moisture
  }));

  // The series is coloured by the band the window is sitting in.
  const average = readings.reduce((sum, r) => sum + r.moisture, 0) / readings.length;
  const band = moistureBand(average);

  return (
    <motion.div key="chart" {...reveal} className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 6, right: 6, left: -6, bottom: 0 }}>
          <defs>
            <linearGradient id="moistureFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={band.ink} stopOpacity={0.22} />
              <stop offset="60%" stopColor={band.ink} stopOpacity={0.06} />
              <stop offset="100%" stopColor={band.ink} stopOpacity={0} />
            </linearGradient>
          </defs>

          <CartesianGrid vertical={false} stroke="#eef2f7" />

          {/* Target range. Named in the legend beneath the chart, never by colour alone. */}
          <ReferenceArea y1={OPTIMAL_MIN} y2={OPTIMAL_MAX} fill={OPTIMAL_ZONE} fillOpacity={0.06} stroke="none" />

          <XAxis
            dataKey="time"
            tick={AXIS_TICK}
            axisLine={{ stroke: '#e6ebf2' }}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={44}
            tickMargin={8}
          />
          <YAxis
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            tick={AXIS_TICK}
            axisLine={false}
            tickLine={false}
            width={44}
            tickMargin={4}
          />

          <Tooltip
            cursor={{ stroke: '#cbd5e1', strokeWidth: 1, strokeDasharray: '4 4' }}
            content={(props: TooltipProps<ValueType, NameType>) => <MoistureTooltip {...props} />}
          />

          {/*
            Animation stays off for the live stream: recharts keys its Animate node
            as `area-${animationId}` and updateId increments on every data change, so
            at 5Hz the area would remount and re-wipe from the baseline five times a
            second. The plot's entrance is handled by the motion wrapper above.
          */}
          <Area
            type="monotone"
            dataKey="moisture"
            stroke={band.ink}
            strokeWidth={2}
            fill="url(#moistureFill)"
            dot={false}
            activeDot={{ r: 4, fill: band.ink, stroke: '#ffffff', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </motion.div>
  );
}
