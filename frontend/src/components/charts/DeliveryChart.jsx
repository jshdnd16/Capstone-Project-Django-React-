// src/components/charts/DeliveryChart.jsx

import { useQuery } from '@tanstack/react-query';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import api from '../../api/axios';
import ChartCard from './ChartCard';

export default function DeliveryChart() {
    const { data, isLoading } = useQuery({
        queryKey: ['delivery-perf-chart'],
        queryFn: () => api.get('/analytics/delivery/performance/').then(r => r.data),
    });

    const chartData = data?.labels?.map((label, i) => ({
        name:  label,
        value: data.counts[i],
        color: data.colors[i],
    })).filter(d => d.value > 0) || [];

    const total     = chartData.reduce((s, d) => s + d.value, 0);
    const onTimePct = total > 0 ? Math.round((chartData[0]?.value || 0) / total * 100) : 0;

    return (
        <ChartCard title="Delivery Performance" subtitle="Last 30 days" loading={isLoading}>
            <div className="flex items-center gap-4">
                <div className="relative flex-shrink-0">
                    <ResponsiveContainer width={130} height={130}>
                        <PieChart>
                            <Pie data={chartData} cx="50%" cy="50%"
                                innerRadius={40} outerRadius={58}
                                startAngle={90} endAngle={-270}
                                paddingAngle={2} dataKey="value">
                                {chartData.map((entry, i) => (
                                    <Cell key={i} fill={entry.color} />
                                ))}
                            </Pie>
                            <Tooltip formatter={(v, n) => [v, n]} />
                        </PieChart>
                    </ResponsiveContainer>
                    {/* Center label */}
                    <div className="absolute inset-0 flex items-center justify-center">
                        <div className="text-center">
                            <p className="text-xl font-bold text-gray-800">{onTimePct}%</p>
                            <p className="text-xs text-gray-400">on time</p>
                        </div>
                    </div>
                </div>

                <div className="flex-1 space-y-2">
                    {chartData.map((d, i) => (
                        <div key={i} className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                                    style={{ background: d.color }} />
                                <span className="text-xs text-gray-600">{d.name}</span>
                            </div>
                            <span className="text-xs font-bold text-gray-700">{d.value}</span>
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