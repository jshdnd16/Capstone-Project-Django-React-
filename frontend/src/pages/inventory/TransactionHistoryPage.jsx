// // src/pages/inventory/TransactionHistoryPage.jsx
// // UPDATED: Modal-based details view consistent with Audit Log.

// import { useState } from 'react';
// import { useQuery, keepPreviousData } from '@tanstack/react-query';
// import { Link } from 'react-router-dom';
// import { format } from 'date-fns';
// import api from '../../api/axios';
// import FilterBar from '../../components/ui/FilterBar';
// import EmptyState from '../../components/ui/EmptyState';
// import Modal from '../../components/ui/Modal';

// const TXN_COLORS = {
//     IN: 'bg-green-100 text-green-700',
//     OUT: 'bg-red-100 text-red-700',
//     ADJUSTMENT: 'bg-blue-100 text-blue-700',
// };

// // ── Detail Modal ──────────────────────────────────────────

// function DetailModal({ txn, onClose }) {
//     if (!txn) return null;

//     const fields = [
//         { label: 'Date & Time', value: txn.transaction_date ? format(new Date(txn.transaction_date), 'MMMM d, yyyy — h:mm a') : '—' },
//         { label: 'Material', value: txn.material_name },
//         { label: 'Type', value: txn.transaction_type },
//         { label: 'User', value: txn.user_fullname || txn.user_name || '—' },
//         { label: 'Reference', value: `${txn.reference_type}${txn.reference_id ? ` #${txn.reference_id}` : ''}` },
//     ];

//     return (
//         <Modal isOpen={!!txn} onClose={onClose} title="Transaction Details" size="md">
//             <div className="space-y-5">
//                 {/* Status Badge */}
//                 <div className="flex items-center justify-between p-3.5 bg-gray-50 rounded-xl border border-gray-100">
//                     <span className={`px-3 py-1 rounded text-xs font-bold uppercase tracking-wide ${TXN_COLORS[txn.transaction_type] || 'bg-gray-100 text-gray-600'}`}>
//                         {txn.transaction_type}
//                     </span>
//                     <span className="text-xs text-gray-400 font-mono">
//                         TXN ID: #{txn.id}
//                     </span>
//                 </div>

//                 {/* Stock Changes */}
//                 <div className="grid grid-cols-3 gap-3">
//                     <div className="p-3 bg-white border border-gray-100 rounded-xl shadow-sm text-center">
//                         <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Before</p>
//                         <p className="font-mono font-bold text-gray-600">{txn.quantity_before}</p>
//                     </div>
//                     <div className="p-3 bg-mitra-gold/5 border border-mitra-gold/20 rounded-xl shadow-sm text-center">
//                         <p className="text-[10px] font-semibold text-mitra-gold uppercase tracking-wider mb-1">Change</p>
//                         <p className={`font-mono font-bold ${txn.transaction_type === 'IN' ? 'text-green-600' :
//                             txn.transaction_type === 'OUT' ? 'text-red-600' : 'text-blue-600'
//                             }`}>
//                             {txn.transaction_type === 'IN' ? '+' : txn.transaction_type === 'OUT' ? '-' : '±'}{txn.quantity}
//                         </p>
//                     </div>
//                     <div className="p-3 bg-white border border-gray-100 rounded-xl shadow-sm text-center">
//                         <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">After</p>
//                         <p className="font-mono font-bold text-gray-800">{txn.quantity_after}</p>
//                     </div>
//                 </div>

//                 {/* Info List */}
//                 <div className="space-y-3 px-1">
//                     {fields.map(f => (
//                         <div key={f.label} className="flex gap-4 items-start">
//                             <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide flex-shrink-0 pt-0.5">
//                                 {f.label}
//                             </span>
//                             <span className="text-sm text-gray-700 font-medium flex-1 break-words">
//                                 {f.value}
//                             </span>
//                         </div>
//                     ))}
//                 </div>

//                 {/* Remarks */}
//                 {txn.remarks && (
//                     <div className="border-t border-gray-100 pt-4">
//                         <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2 px-1">Remarks</p>
//                         <div className="bg-gray-50 border border-gray-100 rounded-xl p-4">
//                             <p className="text-sm text-gray-600 leading-relaxed italic">
//                                 "{txn.remarks}"
//                             </p>
//                         </div>
//                     </div>
//                 )}

//                 {/* Action */}
//                 <div className="pt-2">
//                     <button
//                         onClick={onClose}
//                         className="w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-sm rounded-xl transition-colors"
//                     >
//                         Close Details
//                     </button>
//                 </div>
//             </div>
//         </Modal>
//     );
// }

// // ── Transaction Row ───────────────────────────────────────

// function TxnRow({ txn, onView }) {
//     return (
//         <tr className="hover:bg-gray-50 transition-colors group">
//             <td className="px-5 py-3.5 text-xs text-gray-500 font-mono whitespace-nowrap">
//                 {txn.transaction_date ? format(new Date(txn.transaction_date), 'MMM d, h:mm a') : '—'}
//             </td>
//             <td className="px-5 py-3.5">
//                 <p className="text-sm font-semibold text-gray-800 leading-snug truncate" title={txn.material_name}>{txn.material_name}</p>
//                 <p className="text-[10px] text-gray-400 font-mono mt-0.5">#{txn.id}</p>
//             </td>
//             <td className="px-5 py-3.5">
//                 <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase ${TXN_COLORS[txn.transaction_type] || 'bg-gray-100 text-gray-600'}`}>
//                     {txn.transaction_type}
//                 </span>
//             </td>
//             <td className="px-5 py-3.5 text-right font-mono font-bold text-sm">
//                 <span className={
//                     txn.transaction_type === 'IN' ? 'text-green-600' :
//                         txn.transaction_type === 'OUT' ? 'text-red-600' : 'text-blue-600'
//                 }>
//                     {txn.transaction_type === 'IN' ? '+' : txn.transaction_type === 'OUT' ? '-' : '±'}{txn.quantity}
//                 </span>
//             </td>
//             <td className="px-5 py-3.5 text-right text-xs font-mono font-bold text-gray-700">
//                 {txn.quantity_after}
//                 <span className="ml-1 text-[10px] text-gray-400 font-normal uppercase">{txn.unit || txn.material_unit}</span>
//             </td>
//             <td className="px-5 py-3.5 text-center">
//                 <button
//                     onClick={() => onView(txn)}
//                     className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-mitra-gold hover:text-mitra-brown text-gray-500 text-xs font-bold rounded-lg transition-all"
//                 >
//                     <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
//                         <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
//                         <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
//                     </svg>
//                     View
//                 </button>
//             </td>
//         </tr>
//     );
// }

// export default function TransactionHistoryPage() {
//     const [search, setSearch] = useState('');
//     const [typeFilter, setTypeFilter] = useState('');
//     const [materialFilter, setMaterialFilter] = useState('');
//     const [selectedTxn, setSelectedTxn] = useState(null);

//     const { data: txnsData, isLoading } = useQuery({
//         queryKey: ['transactions', search, typeFilter, materialFilter],
//         queryFn: () => api.get('/inventory/transactions/', {
//             params: {
//                 search: search || undefined,
//                 type: typeFilter || undefined,
//                 material: materialFilter || undefined,
//                 limit: 300,
//             }
//         }).then(r => r.data?.results || r.data || []),
//         placeholderData: keepPreviousData,
//     });

//     const { data: materialsData } = useQuery({
//         queryKey: ['materials-active'],
//         queryFn: () => api.get('/materials/?active=true').then(r => r.data?.results || r.data || []),
//     });

//     const transactions = txnsData || [];
//     const materials = materialsData || [];

//     return (
//         <div className="space-y-5">
//             <div className="flex items-center justify-between">
//                 <div>
//                     <h2 className="text-xl font-bold text-gray-800">Transaction History</h2>
//                     <p className="text-sm text-gray-500 mt-0.5">
//                         {transactions.length} record{transactions.length !== 1 ? 's' : ''} · Full trail of inventory movements
//                     </p>
//                 </div>
//                 <Link to="/inventory"
//                     className="flex items-center gap-1.5 bg-white hover:bg-gray-50 text-gray-600 border border-gray-200 font-bold text-xs px-4 py-2 rounded-xl shadow-sm transition-all flex-shrink-0">
//                     ← Back to Stock
//                 </Link>
//             </div>

//             <FilterBar
//                 search={search} onSearchChange={setSearch}
//                 searchPlaceholder="Search material or remarks..."
//                 filters={[
//                     {
//                         value: typeFilter, onChange: setTypeFilter,
//                         placeholder: 'All Types',
//                         options: [
//                             { value: 'IN', label: 'Stock In' },
//                             { value: 'OUT', label: 'Stock Out' },
//                             { value: 'ADJUSTMENT', label: 'Adjustment' },
//                         ],
//                     },
//                     {
//                         value: materialFilter, onChange: setMaterialFilter,
//                         placeholder: 'All Materials',
//                         options: materials.map(m => ({ value: String(m.id), label: m.name })),
//                     },
//                 ]}
//                 onClear={() => { setSearch(''); setTypeFilter(''); setMaterialFilter(''); }}
//             />

//             {isLoading && transactions.length === 0 ? (
//                 <div className="bg-white rounded-2xl border border-gray-100 shadow-sm flex items-center justify-center py-20">
//                     <div className="flex items-center gap-3 text-gray-400">
//                         <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24">
//                             <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
//                             <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
//                         </svg>
//                         <span className="text-sm font-medium">Loading history...</span>
//                     </div>
//                 </div>
//             ) : transactions.length === 0 ? (
//                 <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
//                     <EmptyState icon="📋" title="No transactions found" message="Try adjusting your search or filters." />
//                 </div>
//             ) : (
//                 <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
//                     <div className="overflow-x-auto">
//                         <table className="w-full text-sm">
//                             <thead>
//                                 <tr className="bg-gray-50/50 border-b border-gray-100">
//                                     {['Date & Time', 'Material', 'Type', 'Qty', 'New Balance', ''].map(h => (
//                                         <th key={h} className={`px-5 py-4 font-semibold text-gray-600 text-xs uppercase tracking-wide ${h === 'Qty' || h === 'New Balance' ? 'text-right' :
//                                             h === '' ? 'text-center' : 'text-left'
//                                             }`}>{h}</th>
//                                     ))}
//                                 </tr>
//                             </thead>
//                             <tbody className="divide-y divide-gray-50">
//                                 {transactions.map(txn => (
//                                     <TxnRow key={txn.id} txn={txn} onView={setSelectedTxn} />
//                                 ))}
//                             </tbody>
//                         </table>
//                     </div>
//                 </div>
//             )}

//             {/* Detail Modal */}
//             <DetailModal txn={selectedTxn} onClose={() => setSelectedTxn(null)} />
//         </div>
//     );
// }

// src/pages/inventory/TransactionHistoryPage.jsx

import { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import api from '../../api/axios';
import FilterBar from '../../components/ui/FilterBar';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';

const TXN_COLORS = {
    IN: 'bg-green-100 text-green-700',
    OUT: 'bg-red-100 text-red-700',
    ADJUSTMENT: 'bg-blue-100 text-blue-700',
};

// ── Detail Modal ──────────────────────────────────────────

function DetailModal({ txn, onClose }) {
    if (!txn) return null;

    const fields = [
        { label: 'Date & Time', value: txn.transaction_date ? format(new Date(txn.transaction_date), 'MMMM d, yyyy — h:mm a') : '—' },
        { label: 'Material', value: txn.material_name },
        { label: 'Type', value: txn.transaction_type },
        { label: 'User', value: txn.user_fullname || txn.user_name || '—' },
        { label: 'Reference', value: `${txn.reference_type}${txn.reference_id ? ` #${txn.reference_id}` : ''}` },
    ];

    return (
        <Modal isOpen={!!txn} onClose={onClose} title="Transaction Details" size="md">
            <div className="space-y-5">
                {/* Status Badge */}
                <div className="flex items-center justify-between p-3.5 bg-gray-50 rounded-xl border border-gray-100">
                    <span className={`px-3 py-1 rounded text-xs font-bold uppercase tracking-wide ${TXN_COLORS[txn.transaction_type] || 'bg-gray-100 text-gray-600'}`}>
                        {txn.transaction_type}
                    </span>
                    <span className="text-xs text-gray-400 font-mono">
                        TXN ID: #{txn.id}
                    </span>
                </div>

                {/* Stock Changes */}
                <div className="grid grid-cols-3 gap-3">
                    <div className="p-3 bg-white border border-gray-100 rounded-xl shadow-sm text-center">
                        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Before</p>
                        <p className="font-mono font-bold text-gray-600">{txn.quantity_before}</p>
                    </div>
                    <div className="p-3 bg-mitra-gold/5 border border-mitra-gold/20 rounded-xl shadow-sm text-center">
                        <p className="text-[10px] font-semibold text-mitra-gold uppercase tracking-wider mb-1">Change</p>
                        <p className={`font-mono font-bold ${txn.transaction_type === 'IN' ? 'text-green-600' :
                            txn.transaction_type === 'OUT' ? 'text-red-600' : 'text-blue-600'
                            }`}>
                            {txn.transaction_type === 'IN' ? '+' : txn.transaction_type === 'OUT' ? '-' : '±'}{txn.quantity}
                        </p>
                    </div>
                    <div className="p-3 bg-white border border-gray-100 rounded-xl shadow-sm text-center">
                        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">After</p>
                        <p className="font-mono font-bold text-gray-800">{txn.quantity_after}</p>
                    </div>
                </div>

                {/* Info Grid — fixed-width labels so values align consistently */}
                <div
                    style={{ display: 'grid', gridTemplateColumns: '100px 1fr', gap: '8px 12px', alignItems: 'start' }}
                >
                    {fields.map(f => (
                        <>
                            <span
                                key={f.label + '-l'}
                                className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide pt-0.5"
                            >
                                {f.label}
                            </span>
                            <span
                                key={f.label + '-v'}
                                className="text-sm text-gray-700 font-medium break-words"
                            >
                                {f.value}
                            </span>
                        </>
                    ))}
                </div>

                {/* Remarks */}
                {txn.remarks && (
                    <div className="border-t border-gray-100 pt-4">
                        <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-2">Remarks</p>
                        <div className="bg-gray-50 border border-gray-100 rounded-xl p-4">
                            <p className="text-sm text-gray-600 leading-relaxed italic">
                                "{txn.remarks}"
                            </p>
                        </div>
                    </div>
                )}

                {/* Action */}
                <div className="pt-2">
                    <button
                        onClick={onClose}
                        className="w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-sm rounded-xl transition-colors"
                    >
                        Close Details
                    </button>
                </div>
            </div>
        </Modal>
    );
}

// ── Transaction Row ───────────────────────────────────────

function TxnRow({ txn, onView }) {
    return (
        <tr className="hover:bg-gray-50 transition-colors group">
            {/* Date */}
            <td className="px-5 py-3.5 text-xs text-gray-500 font-mono whitespace-nowrap">
                {txn.transaction_date ? format(new Date(txn.transaction_date), 'MMM d, h:mm a') : '—'}
            </td>

            {/* Material */}
            <td className="px-5 py-3.5 max-w-[180px]">
                <p className="text-sm font-semibold text-gray-800 leading-snug truncate" title={txn.material_name}>
                    {txn.material_name}
                </p>
                <p className="text-[11px] text-gray-400 font-mono mt-0.5">#{txn.id}</p>
            </td>

            {/* Type */}
            <td className="px-5 py-3.5 whitespace-nowrap">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase ${TXN_COLORS[txn.transaction_type] || 'bg-gray-100 text-gray-600'}`}>
                    {txn.transaction_type}
                </span>
            </td>

            {/* Qty — right-aligned, monospaced */}
            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                <span className={`font-mono font-bold text-sm ${
                    txn.transaction_type === 'IN' ? 'text-green-600' :
                    txn.transaction_type === 'OUT' ? 'text-red-600' : 'text-blue-600'
                }`}>
                    {txn.transaction_type === 'IN' ? '+' : txn.transaction_type === 'OUT' ? '-' : '±'}{txn.quantity}
                </span>
            </td>

            {/* New Balance — number right-aligned, unit as muted suffix */}
            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                <span className="font-mono font-bold text-sm text-gray-700">{txn.quantity_after}</span>
                <span className="ml-1 text-[11px] text-gray-400 font-normal">{txn.unit || txn.material_unit}</span>
            </td>

            {/* View button */}
            <td className="px-5 py-3.5 text-center">
                <button
                    onClick={() => onView(txn)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-mitra-gold hover:text-mitra-brown text-gray-500 text-xs font-bold rounded-lg transition-all"
                >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    View
                </button>
            </td>
        </tr>
    );
}

// ── Main Page ─────────────────────────────────────────────

export default function TransactionHistoryPage() {
    const [search, setSearch] = useState('');
    const [typeFilter, setTypeFilter] = useState('');
    const [materialFilter, setMaterialFilter] = useState('');
    const [selectedTxn, setSelectedTxn] = useState(null);

    const { data: txnsData, isLoading } = useQuery({
        queryKey: ['transactions', search, typeFilter, materialFilter],
        queryFn: () => api.get('/inventory/transactions/', {
            params: {
                search: search || undefined,
                type: typeFilter || undefined,
                material: materialFilter || undefined,
                limit: 300,
            }
        }).then(r => r.data?.results || r.data || []),
        placeholderData: keepPreviousData,
    });

    const { data: materialsData } = useQuery({
        queryKey: ['materials-active'],
        queryFn: () => api.get('/materials/?active=true').then(r => r.data?.results || r.data || []),
    });

    const transactions = txnsData || [];
    const materials = materialsData || [];

    return (
        <div className="space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Transaction History</h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                        {transactions.length} record{transactions.length !== 1 ? 's' : ''} · Full trail of inventory movements
                    </p>
                </div>
                <Link to="/inventory"
                    className="flex items-center gap-1.5 bg-white hover:bg-gray-50 text-gray-600 border border-gray-200 font-bold text-xs px-4 py-2 rounded-xl shadow-sm transition-all flex-shrink-0">
                    ← Back to Stock
                </Link>
            </div>

            {/* Filters */}
            <FilterBar
                search={search} onSearchChange={setSearch}
                searchPlaceholder="Search material or remarks..."
                filters={[
                    {
                        value: typeFilter, onChange: setTypeFilter,
                        placeholder: 'All Types',
                        options: [
                            { value: 'IN', label: 'Stock In' },
                            { value: 'OUT', label: 'Stock Out' },
                            { value: 'ADJUSTMENT', label: 'Adjustment' },
                        ],
                    },
                    {
                        value: materialFilter, onChange: setMaterialFilter,
                        placeholder: 'All Materials',
                        // options: materials.map(m => ({ value: String(m.id), label: m.name })),
                        options: materials.map(m => ({
                            value: String(m.id),
                            label: m.name.length > 25 ? m.name.slice(0, 25) + '…' : m.name
                        })),
                    },
                ]}
                onClear={() => { setSearch(''); setTypeFilter(''); setMaterialFilter(''); }}
            />

            {/* Table */}
            {isLoading && transactions.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm flex items-center justify-center py-20">
                    <div className="flex items-center gap-3 text-gray-400">
                        <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        <span className="text-sm font-medium">Loading history...</span>
                    </div>
                </div>
            ) : transactions.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                    <EmptyState icon="📋" title="No transactions found" message="Try adjusting your search or filters." />
                </div>
            ) : (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-gray-50/50 border-b border-gray-100">
                                    {[
                                        { label: 'Date & Time', align: 'text-left' },
                                        { label: 'Material',    align: 'text-left' },
                                        { label: 'Type',        align: 'text-left' },
                                        { label: 'Qty',         align: 'text-right' },
                                        { label: 'New Balance', align: 'text-right' },
                                        { label: '',            align: 'text-center' },
                                    ].map(h => (
                                        <th
                                            key={h.label}
                                            className={`px-5 py-4 font-semibold text-gray-600 text-xs uppercase tracking-wide whitespace-nowrap ${h.align}`}
                                        >
                                            {h.label}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {transactions.map(txn => (
                                    <TxnRow key={txn.id} txn={txn} onView={setSelectedTxn} />
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Detail Modal */}
            <DetailModal txn={selectedTxn} onClose={() => setSelectedTxn(null)} />
        </div>
    );
}