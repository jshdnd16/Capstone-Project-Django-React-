// src/pages/inventory/TransactionHistoryPage.jsx

import { useState } from 'react';

// ── Expandable text for long remarks ──────────────────────
function ExpandableText({ text, maxLength = 60 }) {
    const [expanded, setExpanded] = useState(false);
    if (!text || text.length <= maxLength) return <span>{text || '—'}</span>;
    return (
        <span>
            {expanded ? text : text.slice(0, maxLength) + '...'}
            <button
                type="button"
                onClick={() => setExpanded(e => !e)}
                className="ml-1 text-blue-500 hover:text-blue-700 font-semibold"
            >
                {expanded ? 'See less' : 'See more'}
            </button>
        </span>
    );
}
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import api from '../../api/axios';
import Badge from '../../components/ui/Badge';
import FilterBar from '../../components/ui/FilterBar';

const TYPE_COLORS = {
    IN: 'green',
    OUT: 'red',
    ADJUSTMENT: 'blue',
};

export default function TransactionHistoryPage() {
    const [search, setSearch] = useState('');
    const [typeFilter, setTypeFilter] = useState('');
    const [materialFilter, setMaterialFilter] = useState('');

    const { data, isLoading } = useQuery({
        queryKey: ['transactions', search, typeFilter, materialFilter],
        queryFn: () => api.get('/inventory/transactions/', {
            params: {
                search: search || undefined,
                type: typeFilter || undefined,
                material: materialFilter || undefined,
            }
        }).then(r => r.data?.results || r.data || []),
    });

    const { data: materialsData } = useQuery({
        queryKey: ['materials-simple'],
        queryFn: () => api.get('/materials/').then(r => r.data?.results || r.data || []),
    });

    const transactions = data || [];
    const materials = materialsData || [];

    return (
        <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Transaction History</h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                        All stock movements — last 300 entries
                    </p>
                </div>
                <Link to="/inventory"
                    className="flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm px-3 py-2 rounded-lg transition-colors flex-shrink-0">
                    ← Stock Overview
                </Link>
            </div>

            {/* Filters */}
            <FilterBar
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search material or remarks..."
                filters={[
                    {
                        value: typeFilter,
                        onChange: setTypeFilter,
                        placeholder: 'All Types',
                        options: [
                            { value: 'IN',         label: 'Stock In' },
                            { value: 'OUT',        label: 'Stock Out' },
                            { value: 'ADJUSTMENT', label: 'Adjustment' },
                        ],
                    },
                    {
                        value: materialFilter,
                        onChange: setMaterialFilter,
                        placeholder: 'All Materials',
                        options: materials.map(m => ({ value: String(m.id), label: m.name })),
                    },
                ]}
                onClear={() => { setSearch(''); setTypeFilter(''); setMaterialFilter(''); }}
            />

            {/* Table */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                {isLoading ? (
                    <div className="flex items-center justify-center py-16 text-gray-400">
                        <svg className="animate-spin w-5 h-5 mr-3" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        Loading transactions...
                    </div>
                ) : (
                    <>
                        {/* Desktop */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-100">
                                        {['Date & Time', 'Material', 'Type', 'Qty', 'Before', 'After', 'Remarks', 'By'].map(h => (
                                            <th key={h} className={`text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide ${h === 'Qty' ? 'text-center' : ''}`}>{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {transactions.length === 0 ? (
                                        <tr><td colSpan={8} className="px-5 py-10 text-center text-gray-400">No transactions found.</td></tr>
                                    ) : transactions.map(txn => (
                                        <tr key={txn.id} className="hover:bg-gray-50">
                                            <td className="px-5 py-3 text-xs text-gray-500 font-mono whitespace-nowrap">
                                                {txn.transaction_date ? format(new Date(txn.transaction_date), 'MMM d, h:mm a') : '—'}
                                            </td>
                                            <td className="px-5 py-3">
                                                <p className="font-medium text-gray-800 text-xs">{txn.material_name}</p>
                                            </td>
                                            <td className="px-5 py-3">
                                                <Badge color={TYPE_COLORS[txn.transaction_type] || 'gray'}>
                                                    {txn.transaction_type}
                                                </Badge>
                                            </td>
                                            <td className={`px-5 py-3 text-center font-mono text-sm font-semibold ${txn.transaction_type === 'IN' ? 'text-green-600' :
                                                txn.transaction_type === 'OUT' ? 'text-red-600' : 'text-blue-600'
                                                }`}>
                                                {txn.transaction_type === 'IN' ? '+' : txn.transaction_type === 'OUT' ? '-' : '±'}
                                                {txn.quantity}
                                            </td>
                                            <td className="px-5 py-3 font-mono text-xs text-gray-400">{txn.quantity_before}</td>
                                            <td className="px-5 py-3 font-mono text-xs font-semibold text-gray-700">{txn.quantity_after}</td>
                                            <td className="px-5 py-3 text-xs text-gray-500 max-w-sm">
                                                <ExpandableText text={txn.remarks} maxLength={60} />
                                            </td>
                                            <td className="px-5 py-3 text-xs text-gray-500">
                                                {txn.user_fullname || '—'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile */}
                        <div className="md:hidden divide-y divide-gray-100">
                            {transactions.length === 0 ? (
                                <div className="py-10 text-center text-gray-400 text-sm">No transactions found.</div>
                            ) : transactions.map(txn => (
                                <div key={txn.id} className="p-4">
                                    <div className="flex items-center justify-between mb-1">
                                        <Badge color={TYPE_COLORS[txn.transaction_type] || 'gray'}>{txn.transaction_type}</Badge>
                                        <span className="text-xs text-gray-400 font-mono">
                                            {txn.transaction_date ? format(new Date(txn.transaction_date), 'MMM d, h:mm a') : '—'}
                                        </span>
                                    </div>
                                    <p className="font-semibold text-gray-800 text-sm">{txn.material_name}</p>
                                    <div className="flex items-center gap-4 mt-1">
                                        <span className={`font-bold text-lg ${txn.transaction_type === 'IN' ? 'text-green-600' :
                                            txn.transaction_type === 'OUT' ? 'text-red-600' : 'text-blue-600'
                                            }`}>
                                            {txn.transaction_type === 'IN' ? '+' : txn.transaction_type === 'OUT' ? '-' : '±'}
                                            {txn.quantity}
                                        </span>
                                        <span className="text-xs text-gray-400">
                                            {txn.quantity_before} → {txn.quantity_after}
                                        </span>
                                    </div>
                                    {txn.remarks && <p className="text-xs text-gray-500 mt-1"><ExpandableText text={txn.remarks} maxLength={80} /></p>}
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}