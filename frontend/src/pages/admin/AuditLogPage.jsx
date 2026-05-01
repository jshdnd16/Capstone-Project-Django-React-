// src/pages/admin/AuditLogPage.jsx
// Full audit trail — Admin only.
// Shows every recorded action: who, what, when, from where.

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import api from '../../api/axios';
import FilterBar from '../../components/ui/FilterBar';

const ACTION_COLORS = {
    LOGIN:                   'bg-green-100 text-green-700',
    LOGOUT:                  'bg-gray-100 text-gray-600',
    CREATE_USER:             'bg-blue-100 text-blue-700',
    CREATE_ORDER:            'bg-indigo-100 text-indigo-700',
    UPDATE_ORDER:            'bg-purple-100 text-purple-700',
    CREATE_MATERIAL_REQUEST: 'bg-cyan-100 text-cyan-700',
    UPDATE_INVENTORY:        'bg-orange-100 text-orange-700',
    CREATE_PROCUREMENT:      'bg-teal-100 text-teal-700',
    UPDATE_DELIVERY:         'bg-violet-100 text-violet-700',
    CREATE_PROJECT:          'bg-sky-100 text-sky-700',
    APPROVE:                 'bg-emerald-100 text-emerald-700',
    DELETE:                  'bg-red-100 text-red-700',
    OTHER:                   'bg-yellow-100 text-yellow-700',
};

export default function AuditLogPage() {
    const [search, setSearch] = useState('');
    const [actionFilter, setActionFilter] = useState('');

    const { data, isLoading, error } = useQuery({
        queryKey: ['audit-log'],
        queryFn: async () => {
            const res = await api.get('/auth/audit-log/');
            return res.data;
        },
        refetchInterval: 30000, // Auto-refresh every 30 seconds
    });

    const logs = data?.results || data || [];

    // Client-side filtering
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

            {/* Page header */}
            <div>
                <h2 className="text-xl font-bold text-gray-800">Audit Log</h2>
                <p className="text-sm text-gray-500 mt-0.5">
                    Complete record of all system activity — read only.
                </p>
            </div>

            {/* Filters */}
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

            {/* Results count */}
            <p className="text-xs text-gray-500">
                Showing {filtered.length} of {logs.length} entries
                {(search || actionFilter) && ' (filtered)'}
            </p>

            {/* Log table */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">

                {isLoading ? (
                    <div className="flex items-center justify-center py-16">
                        <div className="flex items-center gap-3 text-gray-400">
                            <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10"
                                    stroke="currentColor" strokeWidth="4" fill="none" />
                                <path className="opacity-75" fill="currentColor"
                                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                            Loading logs...
                        </div>
                    </div>
                ) : error ? (
                    <div className="py-16 text-center text-red-500 text-sm">
                        Failed to load audit log.
                    </div>
                ) : (
                    <>
                        {/* Desktop table */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-100">
                                        <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide w-40">
                                            Date & Time
                                        </th>
                                        <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">
                                            User
                                        </th>
                                        <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">
                                            Action
                                        </th>
                                        <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">
                                            Description
                                        </th>
                                        <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide w-32">
                                            IP Address
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {filtered.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-5 py-12 text-center text-gray-400">
                                                No log entries found.
                                            </td>
                                        </tr>
                                    ) : (
                                        filtered.map((log) => (
                                            <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                                                <td className="px-5 py-3 text-xs text-gray-500 font-mono whitespace-nowrap">
                                                    {log.created_at
                                                        ? format(new Date(log.created_at), 'MMM d, h:mm a')
                                                        : '—'}
                                                </td>
                                                <td className="px-5 py-3">
                                                    <p className="font-medium text-gray-800 text-xs">
                                                        {log.user_fullname || 'System'}
                                                    </p>
                                                    <p className="text-xs text-gray-400">
                                                        {log.user_role || ''}
                                                    </p>
                                                </td>
                                                <td className="px-5 py-3">
                                                    <span className={`
                                                        inline-block px-2 py-0.5 rounded text-xs font-semibold
                                                        ${ACTION_COLORS[log.action_type] || 'bg-gray-100 text-gray-600'}
                                                    `}>
                                                        {log.action_type?.replace(/_/g, ' ')}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3 text-xs text-gray-600 max-w-xs">
                                                    <p className="truncate" title={log.description}>
                                                        {log.description || '—'}
                                                    </p>
                                                </td>
                                                <td className="px-5 py-3 text-xs text-gray-400 font-mono">
                                                    {log.ip_address || '—'}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile cards */}
                        <div className="md:hidden divide-y divide-gray-100">
                            {filtered.length === 0 ? (
                                <div className="py-12 text-center text-gray-400 text-sm">
                                    No log entries found.
                                </div>
                            ) : (
                                filtered.map((log) => (
                                    <div key={log.id} className="p-4 hover:bg-gray-50">
                                        <div className="flex items-start justify-between gap-2 mb-2">
                                            <span className={`
                                                inline-block px-2 py-0.5 rounded text-xs font-semibold flex-shrink-0
                                                ${ACTION_COLORS[log.action_type] || 'bg-gray-100 text-gray-600'}
                                            `}>
                                                {log.action_type?.replace(/_/g, ' ')}
                                            </span>
                                            <span className="text-xs text-gray-400 font-mono whitespace-nowrap">
                                                {log.created_at
                                                    ? format(new Date(log.created_at), 'MMM d, h:mm a')
                                                    : '—'}
                                            </span>
                                        </div>
                                        <p className="text-sm font-medium text-gray-800">
                                            {log.user_fullname || 'System'}
                                        </p>
                                        <p className="text-xs text-gray-500 mt-1">
                                            {log.description || '—'}
                                        </p>
                                        {log.ip_address && (
                                            <p className="text-xs text-gray-400 font-mono mt-1">
                                                IP: {log.ip_address}
                                            </p>
                                        )}
                                    </div>
                                ))
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}