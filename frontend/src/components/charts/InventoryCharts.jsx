// src/components/charts/InventoryCharts.jsx

import { useQuery } from '@tanstack/react-query';
import {
    PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
    BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from 'recharts';
import api from '../../api/axios';
import ChartCard from './ChartCard';

// ── Stock Status Donut ────────────────────────────────────

export function StockStatusChart() {
    const { data, isLoading } = useQuery({
        queryKey: ['stock-status-chart'],
        queryFn: () => api.get('/analytics/inventory/status/').then(r => r.data),
    });

    const chartData = data?.labels?.map((label, i) => ({
        name:  label,
        value: data.counts[i],
        color: data.colors[i],
    })) || [];

    const total = chartData.reduce((s, d) => s + d.value, 0);

    return (
        <ChartCard title="Stock Levels" subtitle="Current material status" loading={isLoading}>
            <div className="flex items-center gap-4">
                <ResponsiveContainer width="50%" height={160}>
                    <PieChart>
                        <Pie data={chartData} cx="50%" cy="50%"
                            innerRadius={40} outerRadius={68}
                            paddingAngle={3} dataKey="value"
                            startAngle={90} endAngle={-270}>
                            {chartData.map((entry, i) => (
                                <Cell key={i} fill={entry.color} />
                            ))}
                        </Pie>
                        <Tooltip formatter={(v, n) => [v + ' materials', n]} />
                    </PieChart>
                </ResponsiveContainer>
                <div className="flex-1 space-y-2">
                    {chartData.map((d, i) => (
                        <div key={i} className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }} />
                                <span className="text-xs text-gray-600">{d.name}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="h-1.5 rounded-full" style={{
                                    width: `${total ? (d.value / total * 60) : 0}px`,
                                    background: d.color,
                                    minWidth: '4px',
                                }} />
                                <span className="text-xs font-bold text-gray-700 w-6 text-right">{d.value}</span>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </ChartCard>
    );
}

// ── Top Materials by Stock Value ──────────────────────────

export function InventoryValueChart() {
    const { data, isLoading } = useQuery({
        queryKey: ['inventory-value-chart'],
        queryFn: () => api.get('/analytics/inventory/value/?limit=8').then(r => r.data),
    });

    const chartData = data?.labels?.map((label, i) => ({
        name:  label.length > 18 ? label.slice(0, 18) + '…' : label,
        value: data.values[i],
        qty:   data.quantities[i],
    })) || [];

    return (
        <ChartCard title="Top Materials by Value" subtitle="Stock quantity × cost price" loading={isLoading}>
            <ResponsiveContainer width="100%" height={220}>
                <BarChart data={chartData} layout="vertical"
                    margin={{ top: 0, right: 10, bottom: 0, left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: '#9ca3af' }}
                        tickLine={false} axisLine={false}
                        tickFormatter={v => `₱${(v / 1000).toFixed(0)}k`} />
                    <YAxis type="category" dataKey="name"
                        tick={{ fontSize: 10, fill: '#374151' }}
                        tickLine={false} axisLine={false} width={110} />
                    <Tooltip formatter={(v) => [`₱${Number(v).toLocaleString('en-PH', { maximumFractionDigits: 0 })}`, 'Stock Value']}
                        cursor={{ fill: '#f9fafb' }} />
                    <Bar dataKey="value" fill="#2C1810" radius={[0, 6, 6, 0]} maxBarSize={18} />
                </BarChart>
            </ResponsiveContainer>
        </ChartCard>
    );
}