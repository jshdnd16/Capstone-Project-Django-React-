// src/components/charts/OrderStatusChart.jsx

import { useQuery } from '@tanstack/react-query';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import api from '../../api/axios';
import ChartCard from './ChartCard';

const RADIAN = Math.PI / 180;
const renderLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
    if (percent < 0.05) return null;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);
    return (
        <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central"
            fontSize={11} fontWeight={600}>
            {`${(percent * 100).toFixed(0)}%`}
        </text>
    );
};

export default function OrderStatusChart() {
    const { data, isLoading } = useQuery({
        queryKey: ['order-status-chart'],
        queryFn: () => api.get('/analytics/sales/by-status/').then(r => r.data),
    });

    const chartData = data?.labels?.map((label, i) => ({
        name:  label,
        value: data.counts[i],
        color: data.colors[i],
    })).filter(d => d.value > 0) || [];

    const total = chartData.reduce((s, d) => s + d.value, 0);

    return (
        <ChartCard title="Orders by Status" subtitle="All time distribution" loading={isLoading}>
            <div className="flex items-center gap-4">
                <ResponsiveContainer width="50%" height={180}>
                    <PieChart>
                        <Pie
                            data={chartData}
                            cx="50%" cy="50%"
                            innerRadius={45} outerRadius={75}
                            paddingAngle={2}
                            dataKey="value"
                            labelLine={false}
                            label={renderLabel}
                        >
                            {chartData.map((entry, i) => (
                                <Cell key={i} fill={entry.color} />
                            ))}
                        </Pie>
                        <Tooltip formatter={(v, n) => [v, n]} />
                    </PieChart>
                </ResponsiveContainer>

                {/* Legend */}
                <div className="flex-1 space-y-1.5">
                    {chartData.map((d, i) => (
                        <div key={i} className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: d.color }} />
                                <span className="text-xs text-gray-600 truncate">{d.name}</span>
                            </div>
                            <span className="text-xs font-bold text-gray-700 flex-shrink-0">{d.value}</span>
                        </div>
                    ))}
                    <div className="pt-1.5 border-t border-gray-100 flex items-center justify-between">
                        <span className="text-xs text-gray-400">Total</span>
                        <span className="text-xs font-bold text-gray-800">{total}</span>
                    </div>
                </div>
            </div>
        </ChartCard>
    );
}