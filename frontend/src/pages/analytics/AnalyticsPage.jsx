// src/pages/analytics/AnalyticsPage.jsx

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import SalesRevenueChart from '../../components/charts/SalesRevenueChart';
import TopClientsChart from '../../components/charts/TopClientsChart';
import OrderStatusChart from '../../components/charts/OrderStatusChart';
import { StockStatusChart, InventoryValueChart } from '../../components/charts/InventoryCharts';
import DeliveryChart from '../../components/charts/DeliveryChart';
import ChartCard from '../../components/charts/ChartCard';
import ForecastChart from '../../components/charts/ForecastChart';

// ── Procurement Spend Chart ────────────────────────────────

function ProcurementSpendChart() {
    const { data, isLoading } = useQuery({
        queryKey: ['procurement-spend-chart'],
        queryFn: () => api.get('/analytics/procurement/summary/?months=6').then(r => r.data),
    });

    const { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } = require('recharts');
    const chartData = data?.labels?.map((l, i) => ({ month: l, spend: data.spend[i], orders: data.orders[i] })) || [];

    return (
        <ChartCard title="Procurement Spend" subtitle="Last 6 months" loading={isLoading}>
            <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
                    <defs>
                        <linearGradient id="spendGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false} axisLine={false}
                        tickFormatter={v => `₱${(v / 1000).toFixed(0)}k`} width={40} />
                    <Tooltip formatter={(v) => [`₱${Number(v).toLocaleString('en-PH', { maximumFractionDigits: 0 })}`, 'Spend']} />
                    <Area type="monotone" dataKey="spend" stroke="#6366f1" strokeWidth={2}
                        fill="url(#spendGrad)"
                        dot={{ fill: '#6366f1', r: 3, strokeWidth: 0 }} name="Spend" />
                </AreaChart>
            </ResponsiveContainer>
        </ChartCard>
    );
}

// ── Forecast Panel ────────────────────────────────────────

function ForecastPanel() {
    const [selectedMaterial, setSelectedMaterial] = useState('');

    const { data: materials } = useQuery({
        queryKey: ['materials-active'],
        queryFn: () => api.get('/materials/?active=true').then(r => r.data?.results || r.data || []),
    });

    const { data: forecast, isLoading: forecastLoading } = useQuery({
        queryKey: ['forecast', selectedMaterial],
        queryFn: () => api.get(`/analytics/forecast/?material_id=${selectedMaterial}`).then(r => r.data),
        enabled: !!selectedMaterial,
    });

    return (
        <ChartCard
            title="Demand Forecast"
            subtitle="3-month moving average prediction"
            loading={false}
        >
            <div className="mb-4">
                <select className="form-input" value={selectedMaterial}
                    onChange={e => setSelectedMaterial(e.target.value)}>
                    <option value="">— Select a material to forecast —</option>
                    {(materials || []).map(m => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                </select>
            </div>

            {forecastLoading && (
                <div className="flex items-center justify-center h-40 text-gray-400 text-sm">
                    Calculating forecast...
                </div>
            )}

            {forecast && !forecastLoading && (
                <>
                    {/* Key metrics row */}
                    <div className="grid grid-cols-4 gap-3 mb-4">
                        {[
                            { label: 'In Stock',      value: `${forecast.current_stock} ${forecast.material_unit}`,    color: 'text-gray-800' },
                            { label: 'Reorder At',    value: `${forecast.reorder_level} ${forecast.material_unit}`,    color: 'text-gray-600' },
                            { label: 'Predicted Next Month', value: `${forecast.predicted_demand} ${forecast.material_unit}`, color: 'text-indigo-600' },
                            {
                                label: 'Months of Stock',
                                value: forecast.predicted_demand > 0
                                    ? `${(forecast.current_stock / forecast.predicted_demand).toFixed(1)} mo`
                                    : '∞',
                                color: forecast.reorder_recommended ? 'text-red-600' : 'text-green-600',
                            },
                        ].map(stat => (
                            <div key={stat.label} className="text-center px-3 py-2.5 bg-gray-50 rounded-xl">
                                <p className="text-xs text-gray-400 mb-0.5">{stat.label}</p>
                                <p className={`text-sm font-bold ${stat.color}`}>{stat.value}</p>
                            </div>
                        ))}
                    </div>

                    {/* Reorder alert */}
                    {forecast.reorder_recommended && (
                        <div className="flex items-center gap-3 mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl">
                            <span className="text-red-500 text-lg flex-shrink-0">⚠</span>
                            <p className="text-sm font-semibold text-red-700">
                                Reorder recommended — current stock ({forecast.current_stock} {forecast.material_unit}) 
                                may not cover next month's predicted demand ({forecast.predicted_demand} {forecast.material_unit}).
                            </p>
                        </div>
                    )}

                    <ForecastChart forecastData={forecast} unit={forecast.material_unit} />

                    <p className="text-xs text-gray-400 text-center mt-2">
                        Algorithm: {forecast.algorithm}
                    </p>
                </>
            )}

            {!selectedMaterial && !forecastLoading && (
                <div className="flex items-center justify-center h-40 text-gray-400 text-sm">
                    Select a material above to see its demand forecast
                </div>
            )}
        </ChartCard>
    );
}

// ── Forecast Table (All Materials) ────────────────────────

function ForecastTable() {
    const { data: forecasts, isLoading } = useQuery({
        queryKey: ['forecast-all'],
        queryFn: () => api.get('/analytics/forecast/all/').then(r => r.data),
    });

    const urgent = (forecasts || []).filter(f => f.reorder_recommended);

    return (
        <ChartCard
            title="Demand Forecast — All Materials"
            subtitle={`${urgent.length} material${urgent.length !== 1 ? 's' : ''} need reorder attention`}
            loading={isLoading}
        >
            {(forecasts || []).length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-6">No forecast data available yet.</p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-100">
                                {['Material', 'Category', 'In Stock', 'Reorder At', 'Predicted', 'Months Left', 'Action'].map(h => (
                                    <th key={h} className="text-left px-3 py-2.5 font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {(forecasts || []).map(f => (
                                <tr key={f.id} className={`hover:bg-gray-50 ${f.reorder_recommended ? 'bg-red-50/40' : ''}`}>
                                    <td className="px-3 py-2.5">
                                        <p className="font-semibold text-gray-800 max-w-40 truncate" title={f.name}>
                                            {f.name}
                                        </p>
                                    </td>
                                    <td className="px-3 py-2.5 text-gray-500">{f.category}</td>
                                    <td className={`px-3 py-2.5 font-mono font-bold ${
                                        f.current_stock <= 0            ? 'text-red-600' :
                                        f.current_stock <= f.reorder_level ? 'text-yellow-600' : 'text-gray-700'
                                    }`}>
                                        {f.current_stock} <span className="font-normal text-gray-400">{f.unit}</span>
                                    </td>
                                    <td className="px-3 py-2.5 font-mono text-gray-500">{f.reorder_level}</td>
                                    <td className="px-3 py-2.5 font-mono font-bold text-indigo-600">
                                        {f.predicted_demand}
                                        <span className="font-normal text-gray-400 ml-1">{f.unit}</span>
                                    </td>
                                    <td className="px-3 py-2.5">
                                        <span className={`font-bold ${
                                            f.months_of_stock == null            ? 'text-green-600' :
                                            f.months_of_stock < 1               ? 'text-red-600'   :
                                            f.months_of_stock < 1.5             ? 'text-yellow-600': 'text-green-600'
                                        }`}>
                                            {f.months_of_stock == null ? '∞' : `${f.months_of_stock} mo`}
                                        </span>
                                    </td>
                                    <td className="px-3 py-2.5">
                                        {f.reorder_recommended ? (
                                            <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs font-bold">
                                                ⚠ Reorder
                                            </span>
                                        ) : (
                                            <span className="text-green-600 text-xs">✓ OK</span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </ChartCard>
    );
}

// ── Main Analytics Page ───────────────────────────────────

export default function AnalyticsPage() {
    const isRole = useAuthStore(s => s.isRole);
    const [activeSection, setActiveSection] = useState('overview');

    const sections = [
        { value: 'overview',   label: '📊 Overview',   roles: ['Admin', 'Sales', 'Warehouse', 'Architect'] },
        { value: 'sales',      label: '💰 Sales',       roles: ['Admin', 'Sales'] },
        { value: 'inventory',  label: '📦 Inventory',   roles: ['Admin', 'Warehouse', 'Sales', 'Architect'] },
        { value: 'delivery',   label: '🚚 Delivery',    roles: ['Admin', 'Sales', 'Warehouse', 'Driver'] },
        { value: 'forecast',   label: '🔮 Forecast',    roles: ['Admin', 'Warehouse'] },
    ].filter(s => isRole(...s.roles));

    return (
        <div className="space-y-5">

            {/* Header */}
            <div>
                <h2 className="text-xl font-bold text-gray-800">Analytics</h2>
                <p className="text-sm text-gray-500 mt-0.5">Business insights and demand forecasting</p>
            </div>

            {/* Section tabs */}
            <div className="flex flex-wrap gap-2">
                {sections.map(s => (
                    <button key={s.value} onClick={() => setActiveSection(s.value)}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                            activeSection === s.value
                                ? 'bg-mitra-gold text-mitra-brown'
                                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                        }`}>
                        {s.label}
                    </button>
                ))}
            </div>

            {/* ── OVERVIEW ── */}
            {activeSection === 'overview' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {isRole('Admin', 'Sales') && <SalesRevenueChart months={6} />}
                    {isRole('Admin', 'Warehouse', 'Sales') && <StockStatusChart />}
                    {isRole('Admin', 'Sales', 'Warehouse', 'Driver') && <DeliveryChart />}
                    {isRole('Admin', 'Sales') && <OrderStatusChart />}
                    {isRole('Admin', 'Warehouse', 'Sales') && <InventoryValueChart />}
                    {isRole('Admin', 'Sales') && <TopClientsChart />}
                </div>
            )}

            {/* ── SALES ── */}
            {activeSection === 'sales' && (
                <div className="space-y-4">
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                        <SalesRevenueChart months={12} />
                        <TopClientsChart />
                    </div>
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                        <OrderStatusChart />
                        <PaymentStatusCard />
                    </div>
                </div>
            )}

            {/* ── INVENTORY ── */}
            {activeSection === 'inventory' && (
                <div className="space-y-4">
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                        <InventoryValueChart />
                        <StockStatusChart />
                    </div>
                    <CategoryStockSection />
                </div>
            )}

            {/* ── DELIVERY ── */}
            {activeSection === 'delivery' && (
                <div className="space-y-4">
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                        <DeliveryChart />
                        <DeliveryMonthlyChart />
                    </div>
                </div>
            )}

            {/* ── FORECAST ── */}
            {activeSection === 'forecast' && (
                <div className="space-y-4">
                    <ForecastPanel />
                    <ForecastTable />
                </div>
            )}
        </div>
    );
}

// ── Supporting sub-components ─────────────────────────────

function PaymentStatusCard() {
    const { data, isLoading } = useQuery({
        queryKey: ['payment-status-chart'],
        queryFn: () => api.get('/analytics/sales/payment-status/').then(r => r.data),
    });

    const { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } = require('recharts');
    const COLOR = data?.colors || { Paid: '#22c55e', Partial: '#f59e0b', Unpaid: '#ef4444' };

    const chartData = data?.labels?.map((l, i) => ({
        name:  l,
        value: data.counts[i],
        total: data.totals[i],
        color: COLOR[l] || '#9ca3af',
    })) || [];

    const grandTotal = chartData.reduce((s, d) => s + d.total, 0);

    return (
        <ChartCard title="Payment Status" subtitle="All active orders" loading={isLoading}>
            <div className="flex items-center gap-4">
                <ResponsiveContainer width="40%" height={140}>
                    <PieChart>
                        <Pie data={chartData} cx="50%" cy="50%"
                            innerRadius={32} outerRadius={55}
                            startAngle={90} endAngle={-270}
                            paddingAngle={3} dataKey="value">
                            {chartData.map((entry, i) => (
                                <Cell key={i} fill={entry.color} />
                            ))}
                        </Pie>
                        <Tooltip formatter={(v, n) => [v + ' orders', n]} />
                    </PieChart>
                </ResponsiveContainer>
                <div className="flex-1 space-y-2">
                    {chartData.map((d, i) => (
                        <div key={i}>
                            <div className="flex items-center justify-between mb-0.5">
                                <div className="flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full" style={{ background: d.color }} />
                                    <span className="text-xs text-gray-600">{d.name}</span>
                                </div>
                                <span className="text-xs font-bold text-gray-700">{d.value}</span>
                            </div>
                            <p className="text-xs text-gray-400 pl-3.5">
                                ₱{Number(d.total).toLocaleString('en-PH', { maximumFractionDigits: 0 })}
                            </p>
                        </div>
                    ))}
                    <div className="pt-2 border-t border-gray-100">
                        <p className="text-xs font-semibold text-gray-700">
                            Total: ₱{Number(grandTotal).toLocaleString('en-PH', { maximumFractionDigits: 0 })}
                        </p>
                    </div>
                </div>
            </div>
        </ChartCard>
    );
}

function DeliveryMonthlyChart() {
    const { data, isLoading } = useQuery({
        queryKey: ['delivery-monthly-chart'],
        queryFn: () => api.get('/analytics/delivery/monthly/?months=6').then(r => r.data),
    });

    const { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } = require('recharts');
    const chartData = data?.labels?.map((l, i) => ({ month: l, received: data.counts[i] })) || [];

    return (
        <ChartCard title="Monthly Completions" subtitle="Deliveries marked received" loading={isLoading}>
            <ResponsiveContainer width="100%" height={200}>
                <BarChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#9ca3af' }}
                        tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false}
                        axisLine={false} allowDecimals={false} width={25} />
                    <Tooltip formatter={(v) => [v + ' deliveries', 'Completed']}
                        cursor={{ fill: '#f9fafb' }} />
                    <Bar dataKey="received" fill="#8b5cf6" radius={[4, 4, 0, 0]} maxBarSize={32} />
                </BarChart>
            </ResponsiveContainer>
        </ChartCard>
    );
}

function CategoryStockSection() {
    const { data, isLoading } = useQuery({
        queryKey: ['category-stock-chart'],
        queryFn: () => api.get('/analytics/inventory/by-category/').then(r => r.data),
    });

    const { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } = require('recharts');
    const COLORS = ['#F5C518','#2C1810','#6366f1','#22c55e','#f59e0b','#3b82f6','#8b5cf6','#ec4899'];

    const chartData = data?.labels?.map((l, i) => ({
        name:  l.length > 18 ? l.slice(0, 18) + '…' : l,
        value: data.values[i],
        qty:   data.qty[i],
    })) || [];

    return (
        <ChartCard title="Stock Value by Category" subtitle="Total inventory value grouped by product category" loading={isLoading}>
            <ResponsiveContainer width="100%" height={220}>
                <BarChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#374151' }}
                        tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false} axisLine={false}
                        tickFormatter={v => `₱${(v / 1000).toFixed(0)}k`} width={45} />
                    <Tooltip formatter={(v) => [`₱${Number(v).toLocaleString('en-PH', { maximumFractionDigits: 0 })}`, 'Stock Value']}
                        cursor={{ fill: '#f9fafb' }} />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={36}>
                        {chartData.map((_, i) => (
                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </ChartCard>
    );
}