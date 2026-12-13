import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { PRIORITIES, PRIORITY_COLORS } from '../utils/format'

const axis = { fontSize: 12, fill: '#8a94a6' }
const tooltipStyle = { borderRadius: 10, border: '1px solid #e4e8ef', fontSize: 13, boxShadow: '0 8px 24px -8px rgb(23 32 51 / .18)' }

export function TrendChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        <CartesianGrid stroke="#eef1f5" vertical={false} />
        <XAxis axisLine={false} tickLine={false} dataKey="date" tick={axis} tickFormatter={(d) => d.slice(5)} interval="preserveStartEnd" minTickGap={24} />
        <YAxis axisLine={false} tickLine={false} tick={axis} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v) => [v, 'Tickets created']} />
        <Line isAnimationActive={false} type="linear" dataKey="count" stroke="#3557e6" strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} />
      </LineChart>
    </ResponsiveContainer>
  )
}

export function PriorityChart({ byPriority }) {
  const data = PRIORITIES.map((p) => ({ name: p, count: byPriority[p] || 0 }))
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        <CartesianGrid stroke="#eef1f5" vertical={false} />
        <XAxis axisLine={false} tickLine={false} dataKey="name" tick={axis} />
        <YAxis axisLine={false} tickLine={false} tick={axis} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#f4f6fa' }} formatter={(v) => [v, 'Tickets']} />
        <Bar isAnimationActive={false} dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={56}>
          {data.map((d) => <Cell key={d.name} fill={PRIORITY_COLORS[d.name]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export function CategoryChart({ byCategory }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, byCategory.length * 36)}>
      <BarChart data={byCategory} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
        <CartesianGrid stroke="#eef1f5" horizontal={false} />
        <XAxis type="number" tick={axis} allowDecimals={false} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="name" tick={{ ...axis, fill: "#5f6b7e" }} width={128} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#f4f6fa' }} formatter={(v) => [v, 'Tickets']} />
        <Bar isAnimationActive={false} dataKey="count" fill="#3557e6" radius={[0, 6, 6, 0]} barSize={18} />
      </BarChart>
    </ResponsiveContainer>
  )
}
