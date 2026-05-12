// src/components/charts/ForecastChart.jsx

import {
    ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer, ReferenceLine, Legend,
} from 'recharts';
import ChartCard from './ChartCard';

const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
        <div className="bg-white border border-gray-200 rounded-xl shadow-lg px-4 py-3 text-sm">
            <p className="font-bold text-gray-700 mb-1">{label}</p>
            {payload.map(p => (
                <p key={p.dataKey} style={{ color: p.color }} className="font-semibold">
                    {p.name}: {p.value} {p.dataKey === 'predicted' ? '(predicted)' : ''}
                </p>
            ))}
        </div>
    );
};

export default function ForecastChart({ forecastData, unit }) {
    if (!forecastData) return null;

    const { labels, historical_demand, next_month_label, predicted_demand } = forecastData;

    // Build chart data: 6 historical + 1 predicted
    const chartData = labels.map((label, i) => ({
        month:    label,
        demand:   historical_demand[i],
        predicted: null,
    }));

    // Add predicted point
    chartData.push({
        month:    next_month_label,
        demand:   null,
        predicted: predicted_demand,
    });

    // 3-month moving avg line overlay
    const movingAvg = labels.map((label, i) => {
        if (i < 2) return { month: label, avg: null };
        const avg = Math.round((historical_demand[i] + historical_demand[i-1] + historical_demand[i-2]) / 3);
        return { month: label, avg };
    });
    movingAvg.push({ month: next_month_label, avg: predicted_demand });

    // Merge
    const merged = chartData.map((d, i) => ({
        ...d,
        avg: movingAvg[i]?.avg ?? null,
    }));

    return (
        <ResponsiveContainer width="100%" height={220}>
            <ComposedChart data={merged} margin={{ top: 10, right: 10, bottom: 5, left: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#9ca3af' }}
                    tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }}
                    tickLine={false} axisLine={false}
                    label={{ value: unit, angle: -90, position: 'insideLeft', fontSize: 10, fill: '#9ca3af' }}
                    width={35} />
                <Tooltip content={<CustomTooltip />} />
                <Legend iconSize={8} wrapperStyle={{ fontSize: '11px' }} />

                {/* Actual demand bars */}
                <Bar dataKey="demand" name="Actual Demand" fill="#2C1810"
                    radius={[3, 3, 0, 0]} maxBarSize={30} opacity={0.8} />

                {/* Predicted demand bar */}
                <Bar dataKey="predicted" name="Predicted" fill="#F5C518"
                    radius={[3, 3, 0, 0]} maxBarSize={30} />

                {/* Moving average line */}
                <Line type="monotone" dataKey="avg" name="3-Month Avg"
                    stroke="#6366f1" strokeWidth={2} dot={false} strokeDasharray="5 3" />

                {/* Reference line at predicted */}
                {predicted_demand > 0 && (
                    <ReferenceLine y={predicted_demand} stroke="#F5C518"
                        strokeDasharray="4 3" strokeWidth={1.5} />
                )}
            </ComposedChart>
        </ResponsiveContainer>
    );
}