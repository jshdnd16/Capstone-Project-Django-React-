// src/pages/procurement/ProcurementPage.jsx

import { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import FilterBar from '../../components/ui/FilterBar';
import EmptyState from '../../components/ui/EmptyState';
import { ProcurementStatusBadge } from '../../components/ui/StatusBadge';

const fmt = (n) => Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 });

const STATUS_TABS = [
    { value: '',          label: 'All' },
    { value: 'Draft',     label: 'Draft' },
    { value: 'Submitted', label: 'Submitted' },
    { value: 'Confirmed', label: 'Confirmed' },
    { value: 'Shipped',   label: 'Shipped' },
    { value: 'Received',  label: 'Received' },
    { value: 'Cancelled', label: 'Cancelled' },
];

const COUNT_KEY = {
    '':          'all',
    'Draft':     'draft',
    'Submitted': 'submitted',
    'Confirmed': 'confirmed',
    'Shipped':   'shipped',
    'Received':  'received',
    'Cancelled': 'cancelled',
};

export default function ProcurementPage() {
    const isRole    = useAuthStore(s => s.isRole);
    const canCreate = isRole('Admin', 'Warehouse');

    const [activeTab, setActiveTab] = useState('');
    const [search, setSearch]       = useState('');

    const { data, isLoading } = useQuery({
        queryKey: ['procurement', activeTab, search],
        queryFn: () => api.get('/procurement/', {
            params: {
                status: activeTab || undefined,
                search: search    || undefined,
            }
        }).then(r => r.data),
        placeholderData: keepPreviousData,
    });

    const { data: suppliersData } = useQuery({
        queryKey: ['suppliers'],
        queryFn: () => api.get('/suppliers/?status=Active').then(r => r.data?.results || r.data || []),
    });

    const orders    = data?.results || (Array.isArray(data) ? data : []);
    const counts    = data?.counts  || {};
    const suppliers = suppliersData || [];

    return (
        <div className="space-y-5">

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Procurement Orders</h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                        {counts.all != null ? `${counts.all} total orders` : ''}
                    </p>
                </div>
                {canCreate && (
                    <Link to="/procurement/create"
                        className="flex items-center gap-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2.5 rounded-lg shadow-sm transition-colors flex-shrink-0">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path d="M12 4v16m8-8H4" />
                        </svg>
                        New Order
                    </Link>
                )}
            </div>

            {/* Status tabs */}
            <div className="flex flex-wrap gap-2">
                {STATUS_TABS.map(tab => {
                    const count  = counts[COUNT_KEY[tab.value]];
                    const active = activeTab === tab.value;
                    return (
                        <button key={tab.value} onClick={() => setActiveTab(tab.value)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                active
                                    ? 'bg-mitra-gold text-mitra-brown'
                                    : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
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

            {/* Filter bar */}
            <FilterBar
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search supplier or DR number..."
                filters={[]}
                onClear={() => setSearch('')}
            />

            {/* Table */}
            {isLoading && orders.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex items-center justify-center py-16">
                    <p className="text-gray-400 text-sm">Loading orders...</p>
                </div>
            ) : orders.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                    <EmptyState icon="🛒" title="No procurement orders"
                        description={activeTab ? `No ${activeTab} orders.` : 'Create your first procurement order.'}
                        action={canCreate && (
                            <Link to="/procurement/create"
                                className="px-4 py-2 bg-mitra-gold text-mitra-brown text-sm font-semibold rounded-lg">
                                Create First Order
                            </Link>
                        )}
                    />
                </div>
            ) : (
                <>
                    {/* Desktop */}
                    <div className="hidden md:block bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-gray-50 border-b border-gray-100">
                                    {['PO #', 'Supplier', 'Date', 'Items', 'Total', 'Status', 'DR #', ''].map(h => (
                                        <th key={h} className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {orders.map(o => (
                                    <tr key={o.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-5 py-3.5 font-mono font-bold text-gray-600 text-xs">
                                            {o.po_number}
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <p className="font-semibold text-gray-800">{o.supplier_name}</p>
                                            <p className="text-xs text-gray-400">{o.order_method}</p>
                                        </td>
                                        <td className="px-5 py-3.5 text-xs text-gray-500">
                                            {o.order_date ? format(new Date(o.order_date), 'MMM d, yyyy') : '—'}
                                        </td>
                                        <td className="px-5 py-3.5 text-center text-xs text-gray-500">
                                            {o.item_count}
                                        </td>
                                        <td className="px-5 py-3.5 font-mono font-bold text-gray-800">
                                            ₱{fmt(o.total_amount)}
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <ProcurementStatusBadge status={o.status} />
                                        </td>
                                        <td className="px-5 py-3.5 text-xs text-gray-500 font-mono">
                                            {o.dr_number || '—'}
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <Link to={`/procurement/${o.id}`}
                                                className="text-xs text-blue-600 hover:text-blue-800 font-semibold">
                                                View →
                                            </Link>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile */}
                    <div className="md:hidden space-y-3">
                        {orders.map(o => (
                            <Link key={o.id} to={`/procurement/${o.id}`}
                                className="block bg-white rounded-xl border border-gray-100 shadow-sm p-4 hover:shadow-md transition-shadow">
                                <div className="flex items-start justify-between mb-2">
                                    <div>
                                        <p className="font-bold text-gray-800">{o.supplier_name}</p>
                                        <p className="text-xs font-mono text-gray-400">{o.po_number}</p>
                                    </div>
                                    <ProcurementStatusBadge status={o.status} />
                                </div>
                                <div className="flex items-center justify-between mt-2">
                                    <span className="text-xs text-gray-400">
                                        {o.item_count} item{o.item_count !== 1 ? 's' : ''} ·{' '}
                                        {o.order_date ? format(new Date(o.order_date), 'MMM d, yyyy') : '—'}
                                    </span>
                                    <span className="font-bold text-gray-800 font-mono">₱{fmt(o.total_amount)}</span>
                                </div>
                            </Link>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}