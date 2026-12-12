import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TrendPoint } from '../lib/api';
import { formatLongDate, formatShortDate } from '../lib/dates';

export function TrendChart({ data }: { data: TrendPoint[] }) {
  return (
    <div className="h-72 w-full" role="img" aria-label="Line chart of daily average, highest and lowest glucose values">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={formatShortDate}
            tick={{ fontSize: 12, fill: '#64748b' }}
            tickLine={false}
            axisLine={{ stroke: '#cbd5e1' }}
            minTickGap={16}
          />
          <YAxis
            domain={[(min: number) => Math.max(0, Math.floor((min - 10) / 20) * 20), (max: number) => Math.ceil((max + 10) / 20) * 20]}
            tickCount={6}
            allowDecimals={false}
            tick={{ fontSize: 12, fill: '#64748b' }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) => String(Math.max(0, Math.round(v)))}
          />
          <Tooltip
            labelFormatter={(label) => formatLongDate(String(label))}
            formatter={(value, name) => [`${value} mg/dl`, name]}
            contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 13 }}
          />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 13, paddingTop: 8 }} />
          <Line type="monotone" dataKey="average" name="Daily average" stroke="#0f766e" strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
          <Line type="monotone" dataKey="highest" name="Highest" stroke="#f59e0b" strokeWidth={1.5} dot={false} strokeDasharray="4 3" isAnimationActive={false} />
          <Line type="monotone" dataKey="lowest" name="Lowest" stroke="#0ea5e9" strokeWidth={1.5} dot={false} strokeDasharray="4 3" isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
