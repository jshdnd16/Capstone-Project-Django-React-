// src/pages/sales/OrderListPage.jsx

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import FilterBar from '../../components/ui/FilterBar';
import EmptyState from '../../components/ui/EmptyState';
import { OrderStatusBadge, PaymentBadge } from '../../components/ui/StatusBadge';

const fmt = (n) => Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 });

const STATUS_TABS = [
    { value: '',                label: 'All' },
    { value: 'Pending',         label: 'Pending' },
    { value: 'Confirmed',       label: 'Confirmed' },
    { value: 'Preparing',       label: 'Preparing' },
    { value: 'Out for Delivery',label: 'Out for Delivery' },
    { value: 'Completed',       label: 'Completed' },
    { value: 'Cancelled',       label: 'Cancelled' },
];

export default function OrderListPage() {
    const isRole = useAuthStore(s => s.isRole);
    const canCreate = isRole('Admin', 'Sales');

    const [activeTab, setActiveTab] = useState('');
    const [search, setSearch]       = useState('');
    const [paymentFilter, setPaymentFilter] = useState('');
    const [typeFilter, setTypeFilter]       = useState('');

    const { data, isLoading } = useQuery({
        queryKey: ['orders', activeTab, search, paymentFilter, typeFilter],
        queryFn: () => api.get('/orders/', {
            params: {
                status:  activeTab || undefined,
                search:  search    || undefined,
                payment: paymentFilter || undefined,
                type:    typeFilter || undefined,
            }
        }).then(r => r.data),
    });

    const orders = data?.results || data?.orders ||
        (Array.isArray(data) ? data : []);
    const counts = data?.counts || {};

    return (
        <div className="space-y-5">

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Sales Orders</h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                        {counts.all != null ? `${counts.all} total order${counts.all !== 1 ? 's' : ''}` : ''}
                    </p>
                </div>
                <div className="flex gap-2">
                    <Link to="/clients"
                        className="flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm px-3 py-2.5 rounded-lg transition-colors">
                        👥 Clients
                    </Link>
                    {canCreate && (
                        <Link to="/orders/create"
                            className="flex items-center gap-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2.5 rounded-lg transition-colors shadow-sm">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path d="M12 4v16m8-8H4" />
                            </svg>
                            New Order
                        </Link>
                    )}
                </div>
            </div>

            {/* Status tabs */}
            <div className="flex flex-wrap gap-2">
                {STATUS_TABS.map(tab => {
                    const count = tab.value ? counts[tab.value.toLowerCase().replace(/\s/g, '_')] : counts.all;
                    const isActive = activeTab === tab.value;
                    return (
                        <button key={tab.value} onClick={() => setActiveTab(tab.value)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                isActive
                                    ? 'bg-mitra-gold text-mitra-brown'
                                    : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                            }`}>
                            {tab.label}
                            {count != null && (
                                <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-xs ${isActive ? 'bg-mitra-brown/20' : 'bg-gray-100'}`}>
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
                searchPlaceholder="Search client or order #..."
                filters={[
                    {
                        value: paymentFilter, onChange: setPaymentFilter,
                        placeholder: 'All Payments',
                        options: [
                            { value: 'Unpaid',  label: 'Unpaid' },
                            { value: 'Partial', label: 'Partial' },
                            { value: 'Paid',    label: 'Paid' },
                        ],
                    },
                    {
                        value: typeFilter, onChange: setTypeFilter,
                        placeholder: 'All Types',
                        options: [
                            { value: 'Regular',  label: 'Regular' },
                            { value: 'Preorder', label: 'Pre-order' },
                            { value: 'Bulk',     label: 'Bulk' },
                        ],
                    },
                ]}
                onClear={() => { setSearch(''); setPaymentFilter(''); setTypeFilter(''); }}
            />

            {/* Table */}
            {isLoading ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex items-center justify-center py-16">
                    <p className="text-gray-400 text-sm">Loading orders...</p>
                </div>
            ) : orders.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                    <EmptyState icon="📋" title="No orders found"
                        description={activeTab ? `No ${activeTab} orders.` : 'No orders yet.'}
                        action={canCreate && (
                            <Link to="/orders/create"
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
                                    {['Order #', 'Client', 'Date', 'Items', 'Total', 'Status', 'Payment', ''].map(h => (
                                        <th key={h} className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {orders.map(o => (
                                    <tr key={o.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-5 py-3.5 font-mono text-xs font-bold text-gray-500">
                                            #{o.id}
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <p className="font-semibold text-gray-800">{o.client_name}</p>
                                            <p className="text-xs text-gray-400">{o.order_type}</p>
                                        </td>
                                        <td className="px-5 py-3.5 text-xs text-gray-500">
                                            {o.order_date ? format(new Date(o.order_date), 'MMM d, yyyy') : '—'}
                                        </td>
                                        <td className="px-5 py-3.5 text-xs text-gray-500 text-center">
                                            {o.item_count}
                                        </td>
                                        <td className="px-5 py-3.5 font-mono font-bold text-gray-800">
                                            ₱{fmt(o.total_amount)}
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <OrderStatusBadge status={o.status} />
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <PaymentBadge status={o.payment_status} />
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <Link to={`/orders/${o.id}`}
                                                className="text-xs text-blue-600 hover:text-blue-800 font-semibold whitespace-nowrap">
                                                View →
                                            </Link>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile cards */}
                    <div className="md:hidden space-y-3">
                        {orders.map(o => (
                            <Link key={o.id} to={`/orders/${o.id}`}
                                className="block bg-white rounded-xl border border-gray-100 shadow-sm p-4 hover:shadow-md transition-shadow">
                                <div className="flex items-start justify-between mb-2">
                                    <div>
                                        <p className="font-bold text-gray-800">{o.client_name}</p>
                                        <p className="text-xs text-gray-400 font-mono">#{o.id} · {o.order_type}</p>
                                    </div>
                                    <OrderStatusBadge status={o.status} />
                                </div>
                                <div className="flex items-center justify-between mt-2">
                                    <div className="flex items-center gap-3">
                                        <PaymentBadge status={o.payment_status} />
                                        <span className="text-xs text-gray-400">{o.item_count} item{o.item_count !== 1 ? 's' : ''}</span>
                                    </div>
                                    <span className="font-bold text-gray-800 font-mono text-sm">₱{fmt(o.total_amount)}</span>
                                </div>
                            </Link>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}