// src/components/charts/SalesRevenueChart.jsx

import { useQuery } from '@tanstack/react-query';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer, Legend, Area, AreaChart,
} from 'recharts';
import api from '../../api/axios';
import ChartCard from './ChartCard';

const fmt = (n) => `₱${Number(n).toLocaleString('en-PH', { maximumFractionDigits: 0 })}`;

const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
        <div className="bg-white border border-gray-200 rounded-xl shadow-lg px-4 py-3 text-sm">
            <p className="font-bold text-gray-700 mb-1.5">{label}</p>
            {payload.map(p => (
                <p key={p.dataKey} style={{ color: p.color }} className="font-semibold">
                    {p.name}: {p.dataKey === 'revenue' ? fmt(p.value) : p.value}
                </p>
            ))}
        </div>
    );
};

export default function SalesRevenueChart({ months = 6 }) {
    const { data, isLoading } = useQuery({
        queryKey: ['sales-revenue-chart', months],
        queryFn: () => api.get(`/analytics/sales/revenue/?months=${months}`).then(r => r.data),
    });

    const chartData = data?.labels?.map((label, i) => ({
        month:   label,
        revenue: data.revenue[i],
        orders:  data.order_count[i],
    })) || [];

    const maxRevenue = Math.max(...(data?.revenue || [0]));

    return (
        <ChartCard title="Sales Revenue" subtitle={`Last ${months} months`} loading={isLoading}>
            <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
                    <defs>
                        <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#F5C518" stopOpacity={0.25} />
                            <stop offset="95%" stopColor="#F5C518" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                    <XAxis
                        dataKey="month"
                        tick={{ fontSize: 11, fill: '#9ca3af' }}
                        tickLine={false}
                        axisLine={false}
                    />
                    <YAxis
                        tick={{ fontSize: 11, fill: '#9ca3af' }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={v => v === 0 ? '' : `₱${(v / 1000).toFixed(0)}k`}
                        width={48}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Area
                        type="monotone"
                        dataKey="revenue"
                        stroke="#F5C518"
                        strokeWidth={2.5}
                        fill="url(#revenueGrad)"
                        dot={{ fill: '#F5C518', r: 4, strokeWidth: 0 }}
                        activeDot={{ r: 6, strokeWidth: 0 }}
                        name="Revenue"
                    />
                    <Line
                        type="monotone"
                        dataKey="orders"
                        stroke="#6366f1"
                        strokeWidth={2}
                        dot={false}
                        name="Orders"
                        yAxisId={1}
                        hide
                    />
                </AreaChart>
            </ResponsiveContainer>

            {/* Summary row */}
            {data && (
                <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-gray-100">
                    <div className="text-center">
                        <p className="text-xs text-gray-400">Total Revenue</p>
                        <p className="font-bold text-gray-800 text-sm">
                            {fmt(data.revenue.reduce((s, v) => s + v, 0))}
                        </p>
                    </div>
                    <div className="text-center">
                        <p className="text-xs text-gray-400">Total Orders</p>
                        <p className="font-bold text-gray-800 text-sm">
                            {data.order_count.reduce((s, v) => s + v, 0)}
                        </p>
                    </div>
                    <div className="text-center">
                        <p className="text-xs text-gray-400">Best Month</p>
                        <p className="font-bold text-gray-800 text-sm">
                            {data.labels[data.revenue.indexOf(maxRevenue)] || '—'}
                        </p>
                    </div>
                </div>
            )}
        </ChartCard>
    );
}