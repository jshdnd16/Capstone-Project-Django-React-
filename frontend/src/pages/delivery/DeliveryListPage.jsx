// src/pages/delivery/DeliveryListPage.jsx

import { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import FilterBar from '../../components/ui/FilterBar';
import EmptyState from '../../components/ui/EmptyState';
import { DeliveryStatusBadge } from '../../components/ui/StatusBadge';

const STATUS_TABS = [
    { value: '',                  label: 'All' },
    { value: 'Scheduled',         label: 'Scheduled' },
    { value: 'Out for Delivery',  label: 'In Transit' },
    { value: 'Arrived',           label: 'Arrived' },
    { value: 'Received',          label: 'Received' },
    { value: 'Cancelled',         label: 'Cancelled' },
];

const COUNT_KEY = {
    '':                 'all',
    'Scheduled':        'scheduled',
    'Out for Delivery': 'out_for_delivery',
    'Arrived':          'arrived',
    'Received':         'received',
    'Cancelled':        'cancelled',
};

export default function DeliveryListPage() {
    const isRole    = useAuthStore(s => s.isRole);
    const canCreate = isRole('Admin', 'Sales', 'Warehouse');

    const [activeTab, setActiveTab] = useState('');
    const [search, setSearch]       = useState('');
    const [dateFilter, setDateFilter] = useState('');

    const { data, isLoading } = useQuery({
        queryKey: ['deliveries', activeTab, search, dateFilter],
        queryFn: () => api.get('/deliveries/', {
            params: {
                status: activeTab || undefined,
                search: search    || undefined,
                date:   dateFilter || undefined,
            }
        }).then(r => r.data),
        placeholderData: keepPreviousData,
    });

    const deliveries = data?.results || (Array.isArray(data) ? data : []);
    const counts     = data?.counts  || {};

    const today = new Date().toISOString().split('T')[0];

    return (
        <div className="space-y-5">

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Deliveries</h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                        {counts.all != null ? `${counts.all} total deliveries` : ''}
                    </p>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => setDateFilter(dateFilter === today ? '' : today)}
                        className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors border ${
                            dateFilter === today
                                ? 'bg-mitra-gold text-mitra-brown border-mitra-gold'
                                : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                        }`}>
                        📅 Today
                    </button>
                    {canCreate && (
                        <Link to="/deliveries/create"
                            className="flex items-center gap-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2.5 rounded-lg shadow-sm transition-colors">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path d="M12 4v16m8-8H4" />
                            </svg>
                            Schedule Delivery
                        </Link>
                    )}
                </div>
            </div>

            {/* Status tabs */}
            <div className="flex flex-wrap gap-2">
                {STATUS_TABS.map(tab => {
                    const count  = counts[COUNT_KEY[tab.value]];
                    const active = activeTab === tab.value;
                    return (
                        <button key={tab.value} onClick={() => setActiveTab(tab.value)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                active ? 'bg-mitra-gold text-mitra-brown' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                            }`}>
                            {tab.label}
                            {count != null && (
                                <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-xs ${active ? 'bg-mitra-brown/20' : 'bg-gray-100'}`}>
                                    {count}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            <FilterBar
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search driver, location, DR#..."
                filters={[]}
                onClear={() => { setSearch(''); setDateFilter(''); }}
            />

            {/* List */}
            {isLoading && deliveries.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex items-center justify-center py-16">
                    <p className="text-gray-400 text-sm">Loading deliveries...</p>
                </div>
            ) : deliveries.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                    <EmptyState icon="🚚" title="No deliveries found"
                        description={activeTab ? `No ${activeTab} deliveries.` : 'Schedule your first delivery.'}
                        action={canCreate && (
                            <Link to="/deliveries/create"
                                className="px-4 py-2 bg-mitra-gold text-mitra-brown text-sm font-semibold rounded-lg">
                                Schedule Delivery
                            </Link>
                        )}
                    />
                </div>
            ) : (
                <>
                    {/* Desktop table */}
                    <div className="hidden md:block bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-gray-50 border-b border-gray-100">
                                    {['DEL #', 'Driver', 'Destination', 'Date', 'Linked To', 'Status', ''].map(h => (
                                        <th key={h} className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {deliveries.map(d => (
                                    <tr key={d.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-5 py-3.5 font-mono font-bold text-gray-600 text-xs">
                                            {d.delivery_number}
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <p className="font-semibold text-gray-800">{d.driver_name}</p>
                                            <p className="text-xs text-gray-400">{d.delivery_team}</p>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <p className="text-sm text-gray-700 max-w-xs truncate">{d.end_location}</p>
                                        </td>
                                        <td className="px-5 py-3.5 text-xs text-gray-500">
                                            {d.schedule_date ? format(new Date(d.schedule_date), 'MMM d, yyyy') : '—'}
                                        </td>
                                        <td className="px-5 py-3.5 text-xs text-gray-500">
                                            {d.order_number || '—'}
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <div className="flex items-center gap-2">
                                                <DeliveryStatusBadge status={d.status} />
                                                {d.has_arrived && !['Received','Cancelled'].includes(d.status) && (
                                                    <span className="text-xs text-green-600 font-semibold">📍 At destination</span>
                                                )}
                                                {d.is_delayed && (
                                                    <span className="text-xs text-yellow-600">⚠</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-5 py-3.5 flex items-center gap-2">
                                            <Link to={`/deliveries/${d.id}`}
                                                className="text-xs text-blue-600 hover:text-blue-800 font-semibold">
                                                View →
                                            </Link>
                                            {d.status === 'Out for Delivery' && (
                                                <Link to={`/deliveries/${d.id}/map`}
                                                    className="text-xs text-purple-600 hover:text-purple-800 font-semibold">
                                                    🗺 Map
                                                </Link>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile cards */}
                    <div className="md:hidden space-y-3">
                        {deliveries.map(d => (
                            <Link key={d.id} to={`/deliveries/${d.id}`}
                                className="block bg-white rounded-xl border border-gray-100 shadow-sm p-4 hover:shadow-md transition-shadow">
                                <div className="flex items-start justify-between mb-2">
                                    <div>
                                        <p className="font-bold text-gray-800">{d.driver_name}</p>
                                        <p className="text-xs font-mono text-gray-400">{d.delivery_number}</p>
                                    </div>
                                    <DeliveryStatusBadge status={d.status} />
                                </div>
                                <p className="text-xs text-gray-600 truncate mb-1">📍 {d.end_location}</p>
                                <div className="flex items-center justify-between mt-2">
                                    <span className="text-xs text-gray-400">
                                        {d.schedule_date ? format(new Date(d.schedule_date), 'MMM d, yyyy') : '—'}
                                    </span>
                                    {d.is_delayed && <span className="text-xs text-yellow-600 font-semibold">⚠ Delayed</span>}
                                </div>
                            </Link>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}