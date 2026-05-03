// src/pages/admin/AuditLogPage.jsx

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import api from '../../api/axios';
import FilterBar from '../../components/ui/FilterBar';
import Modal from '../../components/ui/Modal';

const ACTION_COLORS = {
    LOGIN: 'bg-green-100 text-green-700',
    LOGOUT: 'bg-gray-100 text-gray-600',
    CREATE_USER: 'bg-blue-100 text-blue-700',
    CREATE_ORDER: 'bg-indigo-100 text-indigo-700',
    UPDATE_ORDER: 'bg-purple-100 text-purple-700',
    CREATE_MATERIAL_REQUEST: 'bg-cyan-100 text-cyan-700',
    UPDATE_INVENTORY: 'bg-orange-100 text-orange-700',
    CREATE_PROCUREMENT: 'bg-teal-100 text-teal-700',
    UPDATE_DELIVERY: 'bg-violet-100 text-violet-700',
    CREATE_PROJECT: 'bg-sky-100 text-sky-700',
    APPROVE: 'bg-emerald-100 text-emerald-700',
    DELETE: 'bg-red-100 text-red-700',
    OTHER: 'bg-yellow-100 text-yellow-700',
};

function DetailModal({ log, onClose }) {
    if (!log) return null;

    const fields = [
        { label: 'Date & Time', value: log.created_at ? format(new Date(log.created_at), 'MMMM d, yyyy — h:mm:ss a') : '—' },
        { label: 'User', value: log.user_fullname || 'System' },
        { label: 'Role', value: log.user_role || '—' },
        { label: 'Action Type', value: log.action_type?.replace(/_/g, ' ') || '—' },
        { label: 'Table Affected', value: log.table_affected || '—' },
        { label: 'Record ID', value: log.record_id ?? '—' },
        { label: 'IP Address', value: log.ip_address || '—' },
    ];

    return (
        <Modal isOpen={!!log} onClose={onClose} title="Audit Log Details" size="md">
            <div className="space-y-4">
                {/* Action badge */}
                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100">
                    <span className={`inline-block px-3 py-1 rounded text-xs font-bold uppercase tracking-wide ${ACTION_COLORS[log.action_type] || 'bg-gray-100 text-gray-600'}`}>
                        {log.action_type?.replace(/_/g, ' ')}
                    </span>
                    <span className="text-xs text-gray-400 font-mono ml-auto">
                        #{log.id}
                    </span>
                </div>

                {/* Fields grid */}
                <div className="grid grid-cols-1 gap-3">
                    {fields.map(f => (
                        <div key={f.label} className="flex gap-3 items-start">
                            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide w-32 flex-shrink-0 pt-0.5">
                                {f.label}
                            </span>
                            <span className="text-sm text-gray-800 font-mono flex-1 break-all">
                                {f.value}
                            </span>
                        </div>
                    ))}
                </div>

                {/* Description — full, no truncation */}
                <div className="border-t border-gray-100 pt-4">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Description</p>
                    <div className="bg-gray-50 border border-gray-100 rounded-xl p-4">
                        <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap break-words">
                            {log.description || '(No description provided)'}
                        </p>
                    </div>
                </div>

                {/* Close button */}
                <div className="flex justify-end pt-2">
                    <button
                        onClick={onClose}
                        className="px-5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-lg transition-colors"
                    >
                        Close
                    </button>
                </div>
            </div>
        </Modal>
    );
}

export default function AuditLogPage() {
    const [search, setSearch] = useState('');
    const [actionFilter, setActionFilter] = useState('');
    const [selectedLog, setSelectedLog] = useState(null);

    const { data, isLoading, error } = useQuery({
        queryKey: ['audit-log'],
        queryFn: async () => {
            const res = await api.get('/auth/audit-log/');
            return res.data;
        },
        refetchInterval: 30000,
    });

    const logs = data?.results || data || [];

    const filtered = logs.filter((log) => {
        const matchSearch =
            !search ||
            log.user_fullname?.toLowerCase().includes(search.toLowerCase()) ||
            log.description?.toLowerCase().includes(search.toLowerCase()) ||
            log.ip_address?.includes(search);
        const matchAction = !actionFilter || log.action_type === actionFilter;
        return matchSearch && matchAction;
    });

    const actionTypes = [...new Set(logs.map((l) => l.action_type))].sort();

    return (
        <div className="space-y-5">
            <div>
                <h2 className="text-xl font-bold text-gray-800">Audit Log</h2>
                <p className="text-sm text-gray-500 mt-0.5">
                    Complete record of all system activity — read only.
                </p>
            </div>

            <FilterBar
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search user, description, IP..."
                filters={[
                    {
                        value: actionFilter,
                        onChange: setActionFilter,
                        placeholder: 'All Actions',
                        options: actionTypes.map(a => ({
                            value: a,
                            label: a.replace(/_/g, ' '),
                        })),
                    },
                ]}
                onClear={() => { setSearch(''); setActionFilter(''); }}
            />

            <p className="text-xs text-gray-500">
                Showing {filtered.length} of {logs.length} entries
                {(search || actionFilter) && ' (filtered)'}
            </p>

            <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                {isLoading ? (
                    <div className="flex items-center justify-center py-16">
                        <div className="flex items-center gap-3 text-gray-400">
                            <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                            Loading logs...
                        </div>
                    </div>
                ) : error ? (
                    <div className="py-16 text-center text-red-500 text-sm">Failed to load audit log.</div>
                ) : (
                    <>
                        {/* Desktop table */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-100">
                                        <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide w-40">Date & Time</th>
                                        <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">User</th>
                                        <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">Action</th>
                                        <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">Description</th>
                                        <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide w-32">IP Address</th>
                                        <th className="text-center px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide w-24">Details</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {filtered.length === 0 ? (
                                        <tr><td colSpan={6} className="px-5 py-12 text-center text-gray-400">No log entries found.</td></tr>
                                    ) : filtered.map((log) => (
                                        <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-5 py-3 text-xs text-gray-500 font-mono whitespace-nowrap">
                                                {log.created_at ? format(new Date(log.created_at), 'MMM d, h:mm a') : '—'}
                                            </td>
                                            <td className="px-5 py-3">
                                                <p className="font-medium text-gray-800 text-xs">{log.user_fullname || 'System'}</p>
                                                <p className="text-xs text-gray-400">{log.user_role || ''}</p>
                                            </td>
                                            <td className="px-5 py-3">
                                                <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${ACTION_COLORS[log.action_type] || 'bg-gray-100 text-gray-600'}`}>
                                                    {log.action_type?.replace(/_/g, ' ')}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3 text-xs text-gray-600 max-w-xs">
                                                <p className="truncate" title={log.description}>
                                                    {log.description || '—'}
                                                </p>
                                            </td>
                                            <td className="px-5 py-3 text-xs text-gray-400 font-mono">{log.ip_address || '—'}</td>
                                            <td className="px-5 py-3 text-center">
                                                <button
                                                    onClick={() => setSelectedLog(log)}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-mitra-gold/10 hover:bg-mitra-gold/20 text-mitra-brown text-xs font-semibold rounded-lg transition-colors"
                                                >
                                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                        <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                        <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                    </svg>
                                                    View
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile cards */}
                        <div className="md:hidden divide-y divide-gray-100">
                            {filtered.length === 0 ? (
                                <div className="py-12 text-center text-gray-400 text-sm">No log entries found.</div>
                            ) : filtered.map((log) => (
                                <div key={log.id} className="p-4 hover:bg-gray-50">
                                    <div className="flex items-start justify-between gap-2 mb-2">
                                        <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold flex-shrink-0 ${ACTION_COLORS[log.action_type] || 'bg-gray-100 text-gray-600'}`}>
                                            {log.action_type?.replace(/_/g, ' ')}
                                        </span>
                                        <span className="text-xs text-gray-400 font-mono whitespace-nowrap">
                                            {log.created_at ? format(new Date(log.created_at), 'MMM d, h:mm a') : '—'}
                                        </span>
                                    </div>
                                    <p className="text-sm font-medium text-gray-800">{log.user_fullname || 'System'}</p>
                                    <p className="text-xs text-gray-500 mt-1 line-clamp-2">{log.description || '—'}</p>
                                    <div className="flex items-center justify-between mt-2">
                                        {log.ip_address && (
                                            <p className="text-xs text-gray-400 font-mono">IP: {log.ip_address}</p>
                                        )}
                                        <button
                                            onClick={() => setSelectedLog(log)}
                                            className="ml-auto flex items-center gap-1 px-2.5 py-1 bg-mitra-gold/10 hover:bg-mitra-gold/20 text-mitra-brown text-xs font-semibold rounded-lg transition-colors"
                                        >
                                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                            </svg>
                                            View Details
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>

            {/* Detail Modal */}
            <DetailModal log={selectedLog} onClose={() => setSelectedLog(null)} />
        </div>
    );
}

// // src/pages/admin/AuditLogPage.jsx
// // Full audit trail — Admin only.
// // Shows every recorded action: who, what, when, from where.

// import { useState } from 'react';
// import { useQuery } from '@tanstack/react-query';
// import { format } from 'date-fns';
// import api from '../../api/axios';
// import FilterBar from '../../components/ui/FilterBar';
// import Modal from '../../components/ui/Modal';

// const ACTION_COLORS = {
//     LOGIN: 'bg-green-100 text-green-700',
//     LOGOUT: 'bg-gray-100 text-gray-600',
//     CREATE_USER: 'bg-blue-100 text-blue-700',
//     CREATE_ORDER: 'bg-indigo-100 text-indigo-700',
//     UPDATE_ORDER: 'bg-purple-100 text-purple-700',
//     CREATE_MATERIAL_REQUEST: 'bg-cyan-100 text-cyan-700',
//     UPDATE_INVENTORY: 'bg-orange-100 text-orange-700',
//     CREATE_PROCUREMENT: 'bg-teal-100 text-teal-700',
//     UPDATE_DELIVERY: 'bg-violet-100 text-violet-700',
//     CREATE_PROJECT: 'bg-sky-100 text-sky-700',
//     APPROVE: 'bg-emerald-100 text-emerald-700',
//     DELETE: 'bg-red-100 text-red-700',
//     OTHER: 'bg-yellow-100 text-yellow-700',
// };

// // ── Expandable Description Cell ───────────────────────────

// function ExpandableDesc({ text, maxLength = 80 }) {
//     const [expanded, setExpanded] = useState(false);
//     if (!text) return <span className="text-gray-400">—</span>;
//     if (text.length <= maxLength) return <span>{text}</span>;
//     return (
//         <span>
//             {expanded ? text : text.slice(0, maxLength) + '...'}
//             {' '}
//             <button
//                 type="button"
//                 onClick={() => setExpanded(e => !e)}
//                 className="text-blue-500 hover:text-blue-700 font-semibold text-xs whitespace-nowrap"
//             >
//                 {expanded ? 'See less' : 'See more'}
//             </button>
//         </span>
//     );
// }

// export default function AuditLogPage() {
//     const [search, setSearch] = useState('');
//     const [actionFilter, setActionFilter] = useState('');
//     const [selectedLog, setSelectedLog] = useState(null);

//     const { data, isLoading, error } = useQuery({
//         queryKey: ['audit-log'],
//         queryFn: async () => {
//             const res = await api.get('/auth/audit-log/');
//             return res.data;
//         },
//         refetchInterval: 30000,
//     });

//     const logs = data?.results || data || [];

//     // Client-side filtering
//     const filtered = logs.filter((log) => {
//         const matchSearch =
//             !search ||
//             log.user_fullname?.toLowerCase().includes(search.toLowerCase()) ||
//             log.description?.toLowerCase().includes(search.toLowerCase()) ||
//             log.ip_address?.includes(search);

//         const matchAction = !actionFilter || log.action_type === actionFilter;

//         return matchSearch && matchAction;
//     });

//     const actionTypes = [...new Set(logs.map((l) => l.action_type))].sort();

//     return (
//         <div className="space-y-5">

//             {/* Page header */}
//             <div>
//                 <h2 className="text-xl font-bold text-gray-800">Audit Log</h2>
//                 <p className="text-sm text-gray-500 mt-0.5">
//                     Complete record of all system activity — read only.
//                 </p>
//             </div>

//             {/* Filters */}
//             <FilterBar
//                 search={search}
//                 onSearchChange={setSearch}
//                 searchPlaceholder="Search user, description, IP..."
//                 filters={[
//                     {
//                         value: actionFilter,
//                         onChange: setActionFilter,
//                         placeholder: 'All Actions',
//                         options: actionTypes.map(a => ({
//                             value: a,
//                             label: a.replace(/_/g, ' '),
//                         })),
//                     },
//                 ]}
//                 onClear={() => { setSearch(''); setActionFilter(''); }}
//             />

//             {/* Results count */}
//             <p className="text-xs text-gray-500">
//                 Showing {filtered.length} of {logs.length} entries
//                 {(search || actionFilter) && ' (filtered)'}
//             </p>

//             {/* Log table */}
//             <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">

//                 {isLoading ? (
//                     <div className="flex items-center justify-center py-16">
//                         <div className="flex items-center gap-3 text-gray-400">
//                             <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24">
//                                 <circle className="opacity-25" cx="12" cy="12" r="10"
//                                     stroke="currentColor" strokeWidth="4" fill="none" />
//                                 <path className="opacity-75" fill="currentColor"
//                                     d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
//                             </svg>
//                             Loading logs...
//                         </div>
//                     </div>
//                 ) : error ? (
//                     <div className="py-16 text-center text-red-500 text-sm">
//                         Failed to load audit log.
//                     </div>
//                 ) : (
//                     <>
//                         {/* Desktop table */}
//                         <div className="hidden md:block overflow-x-auto">
//                             <table className="w-full text-sm">
//                                 <thead>
//                                     <tr className="bg-gray-50 border-b border-gray-100">
//                                         <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide w-40">
//                                             Date & Time
//                                         </th>
//                                         <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">
//                                             User
//                                         </th>
//                                         <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">
//                                             Action
//                                         </th>
//                                         <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">
//                                             Description
//                                         </th>
//                                         <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide w-32">
//                                             IP Address
//                                         </th>
//                                     </tr>
//                                 </thead>
//                                 <tbody className="divide-y divide-gray-50">
//                                     {filtered.length === 0 ? (
//                                         <tr>
//                                             <td colSpan={5} className="px-5 py-12 text-center text-gray-400">
//                                                 No log entries found.
//                                             </td>
//                                         </tr>
//                                     ) : (
//                                         filtered.map((log) => (
//                                             <tr key={log.id} className="hover:bg-gray-50 transition-colors">
//                                                 <td className="px-5 py-3 text-xs text-gray-500 font-mono whitespace-nowrap">
//                                                     {log.created_at
//                                                         ? format(new Date(log.created_at), 'MMM d, h:mm a')
//                                                         : '—'}
//                                                 </td>
//                                                 <td className="px-5 py-3">
//                                                     <p className="font-medium text-gray-800 text-xs">
//                                                         {log.user_fullname || 'System'}
//                                                     </p>
//                                                     <p className="text-xs text-gray-400">
//                                                         {log.user_role || ''}
//                                                     </p>
//                                                 </td>
//                                                 <td className="px-5 py-3">
//                                                     <span className={`
//                                                         inline-block px-2 py-0.5 rounded text-xs font-semibold
//                                                         ${ACTION_COLORS[log.action_type] || 'bg-gray-100 text-gray-600'}
//                                                     `}>
//                                                         {log.action_type?.replace(/_/g, ' ')}
//                                                     </span>
//                                                 </td>
//                                                 <td className="px-5 py-3 text-xs text-gray-600" style={{ maxWidth: '280px' }}>
//                                                     <div className="flex items-center gap-2">
//                                                         <span className="truncate flex-1">{log.description || '—'}</span>
//                                                         <button
//                                                             onClick={() => setSelectedLog(log)}
//                                                             className="text-blue-500 hover:text-blue-700 font-semibold text-xs whitespace-nowrap"
//                                                         >
//                                                             View
//                                                         </button>
//                                                     </div>
//                                                 </td>
//                                                 <td className="px-5 py-3 text-xs text-gray-400 font-mono">
//                                                     {log.ip_address || '—'}
//                                                 </td>
//                                             </tr>
//                                         ))
//                                     )}
//                                 </tbody>
//                             </table>
//                         </div>

//                         {/* Mobile cards */}
//                         <div className="md:hidden divide-y divide-gray-100">
//                             {filtered.length === 0 ? (
//                                 <div className="py-12 text-center text-gray-400 text-sm">
//                                     No log entries found.
//                                 </div>
//                             ) : (
//                                 filtered.map((log) => (
//                                     <div key={log.id} className="p-4 hover:bg-gray-50">
//                                         <div className="flex items-start justify-between gap-2 mb-2">
//                                             <span className={`
//                                                 inline-block px-2 py-0.5 rounded text-xs font-semibold flex-shrink-0
//                                                 ${ACTION_COLORS[log.action_type] || 'bg-gray-100 text-gray-600'}
//                                             `}>
//                                                 {log.action_type?.replace(/_/g, ' ')}
//                                             </span>
//                                             <span className="text-xs text-gray-400 font-mono whitespace-nowrap">
//                                                 {log.created_at
//                                                     ? format(new Date(log.created_at), 'MMM d, h:mm a')
//                                                     : '—'}
//                                             </span>
//                                         </div>
//                                         <p className="text-sm font-medium text-gray-800">
//                                             {log.user_fullname || 'System'}
//                                         </p> 
//                                         <div className="flex items-center gap-2 mt-1">
//                                             <p className="text-xs text-gray-500 flex-1 truncate">{log.description || '—'}</p>
//                                             <button
//                                                 onClick={() => setSelectedLog(log)}
//                                                 className="text-blue-500 hover:text-blue-700 font-semibold text-xs whitespace-nowrap"
//                                             >
//                                                 View
//                                             </button>
//                                         </div>
//                                         {log.ip_address && (
//                                             <p className="text-xs text-gray-400 font-mono mt-1">
//                                                 IP: {log.ip_address}
//                                             </p>
//                                         )}
//                                     </div>
//                                 ))
//                             )}
//                         </div>
//                     </>
//                 )}
//             </div>

//             {/* Log Details Modal */}
//             <Modal
//                 isOpen={!!selectedLog}
//                 onClose={() => setSelectedLog(null)}
//                 title="Audit Log Details"
//             >
//                 {selectedLog && (
//                     <div className="space-y-4">
//                         <div>
//                             <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Date & Time</p>
//                             <p className="text-sm text-gray-800 font-mono">
//                                 {selectedLog.created_at ? format(new Date(selectedLog.created_at), 'MMMM d, yyyy h:mm:ss a') : '—'}
//                             </p>
//                         </div>
//                         <div>
//                             <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">User</p>
//                             <p className="text-sm text-gray-800">{selectedLog.user_fullname || 'System'}</p>
//                             {selectedLog.user_role && <p className="text-xs text-gray-500">{selectedLog.user_role}</p>}
//                         </div>
//                         <div>
//                             <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Action</p>
//                             <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${ACTION_COLORS[selectedLog.action_type] || 'bg-gray-100 text-gray-600'}`}>
//                                 {selectedLog.action_type?.replace(/_/g, ' ')}
//                             </span>
//                         </div>
//                         <div>
//                             <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Description</p>
//                             <p className="text-sm text-gray-700 whitespace-pre-wrap">{selectedLog.description || '—'}</p>
//                         </div>
//                         <div>
//                             <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">IP Address</p>
//                             <p className="text-sm text-gray-600 font-mono">{selectedLog.ip_address || '—'}</p>
//                         </div>
//                         <div className="pt-2">
//                             <button
//                                 onClick={() => setSelectedLog(null)}
//                                 className="w-full py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-lg transition-colors"
//                             >
//                                 Close
//                             </button>
//                         </div>
//                     </div>
//                 )}
//             </Modal>
//         </div>
//     );
// }