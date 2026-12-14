import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { type SensorReading } from '../App';

interface MoistureChartProps {
  readings: SensorReading[];
}

export default function MoistureChart({ readings }: MoistureChartProps) {
  if (readings.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center">
        <div className="text-center">
          <div className="text-slate-300 mb-2">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto">
              <path d="M3 3v18h18"/>
              <path d="M18 17V9"/>
              <path d="M13 17V5"/>
              <path d="M8 17v-3"/>
            </svg>
          </div>
          <p className="text-sm text-slate-400">Waiting for sensor data...</p>
        </div>
      </div>
    );
  }

  const chartData = readings.map((r, i) => ({
    time: new Date(r.timestamp).toLocaleTimeString([], { minute: '2-digit', second: '2-digit' }),
    moisture: r.moisture,
    index: i
  }));

  // Determine gradient color based on average moisture
  const avgMoisture = readings.reduce((sum, r) => sum + r.moisture, 0) / readings.length;
  const gradientColor = avgMoisture < 30 ? '#f59e0b' : avgMoisture < 70 ? '#10b981' : '#0ea5e9';

  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="moistureGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={gradientColor} stopOpacity={0.15}/>
              <stop offset="95%" stopColor={gradientColor} stopOpacity={0}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
          <XAxis 
            dataKey="time" 
            tick={{ fontSize: 10, fill: '#94a3b8' }}
            axisLine={{ stroke: '#e2e8f0' }}
            tickLine={false}
            interval="preserveStartEnd"
          />
          <YAxis 
            domain={[0, 100]} 
            tick={{ fontSize: 10, fill: '#94a3b8' }}
            axisLine={{ stroke: '#e2e8f0' }}
            tickLine={false}
            tickCount={5}
          />
          <Tooltip
            contentStyle={{
              background: 'white',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              fontSize: '12px',
              boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)'
            }}
            labelStyle={{ color: '#64748b', fontWeight: 500 }}
            formatter={(value: number) => [`${value.toFixed(1)}%`, 'Moisture']}
          />
          <Area
            type="monotone"
            dataKey="moisture"
            stroke={gradientColor}
            strokeWidth={2}
            fill="url(#moistureGradient)"
            dot={false}
            isAnimationActive={false}
            activeDot={{ r: 4, fill: gradientColor, stroke: 'white', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
