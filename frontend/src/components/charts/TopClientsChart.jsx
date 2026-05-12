// src/components/charts/TopClientsChart.jsx

import { useQuery } from '@tanstack/react-query';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import api from '../../api/axios';
import ChartCard from './ChartCard';

const COLORS = ['#F5C518','#6366f1','#22c55e','#f59e0b','#3b82f6','#8b5cf6','#ec4899','#14b8a6'];

const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
        <div className="bg-white border border-gray-200 rounded-xl shadow-lg px-4 py-3 text-sm">
            <p className="font-bold text-gray-700 mb-1 truncate max-w-48">{label}</p>
            <p className="text-mitra-brown font-semibold">
                ₱{Number(payload[0]?.value).toLocaleString('en-PH', { maximumFractionDigits: 0 })}
            </p>
        </div>
    );
};

export default function TopClientsChart() {
    const { data, isLoading } = useQuery({
        queryKey: ['top-clients-chart'],
        queryFn: () => api.get('/analytics/sales/by-client/?limit=6').then(r => r.data),
    });

    const chartData = data?.labels?.map((label, i) => ({
        name:    label.length > 16 ? label.slice(0, 16) + '…' : label,
        fullName: label,
        revenue: data.revenue[i],
        orders:  data.orders[i],
    })) || [];

    return (
        <ChartCard title="Top Clients" subtitle="By completed order revenue" loading={isLoading}>
            <ResponsiveContainer width="100%" height={240}>
                <BarChart data={chartData} layout="vertical"
                    margin={{ top: 0, right: 10, bottom: 0, left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
                    <XAxis
                        type="number"
                        tick={{ fontSize: 10, fill: '#9ca3af' }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={v => `₱${(v / 1000).toFixed(0)}k`}
                    />
                    <YAxis
                        type="category"
                        dataKey="name"
                        tick={{ fontSize: 11, fill: '#374151' }}
                        tickLine={false}
                        axisLine={false}
                        width={90}
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: '#f9fafb' }} />
                    <Bar dataKey="revenue" radius={[0, 6, 6, 0]} maxBarSize={22}>
                        {chartData.map((_, i) => (
                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </ChartCard>
    );
}