// src/pages/architecture/MaterialRequestsPage.jsx
// Global view — all requests across all projects.
// Warehouse staff sees all; Architects see only their own.

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { format } from 'date-fns';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import Badge from '../../components/ui/Badge';
import FilterBar from '../../components/ui/FilterBar';
import EmptyState from '../../components/ui/EmptyState';

const STATUS_COLORS   = { Pending:'yellow', Approved:'blue', Rejected:'red', Issued:'green', Cancelled:'gray' };
const URGENCY_COLORS  = { Low:'gray', Normal:'blue', High:'yellow', Critical:'red' };

export default function MaterialRequestsPage() {
    const isRole     = useAuthStore(s => s.isRole);
    const canApprove = isRole('Admin', 'Warehouse');
    const qc         = useQueryClient();

    const [statusFilter, setStatusFilter]   = useState('');
    const [urgencyFilter, setUrgencyFilter] = useState('');
    const [search, setSearch]               = useState('');

    const { data, isLoading } = useQuery({
        queryKey: ['all-material-requests', statusFilter, urgencyFilter],
        queryFn: () => api.get('/material-requests/', {
            params: {
                status:  statusFilter  || undefined,
                urgency: urgencyFilter || undefined,
            }
        }).then(r => r.data?.results || r.data || []),
    });

    const requests = (data || []).filter(r =>
        !search ||
        r.project_name?.toLowerCase().includes(search.toLowerCase()) ||
        r.project_code?.toLowerCase().includes(search.toLowerCase()) ||
        r.requested_by_name?.toLowerCase().includes(search.toLowerCase())
    );

    const handleApprove = async (reqId, action) => {
        try {
            await api.post(`/material-requests/${reqId}/approve/`, { action });
            toast.success(`Request ${action === 'approve' ? 'approved' : 'rejected'}.`);
            qc.invalidateQueries(['all-material-requests']);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Action failed.');
        }
    };

    const handleIssue = async (reqId) => {
        try {
            await api.post(`/material-requests/${reqId}/issue/`);
            toast.success('Materials issued. Stock deducted from inventory.');
            qc.invalidateQueries(['all-material-requests']);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to issue materials.');
        }
    };

    const statusCounts = {
        '':         (data || []).length,
        'Pending':  (data || []).filter(r => r.status === 'Pending').length,
        'Approved': (data || []).filter(r => r.status === 'Approved').length,
        'Issued':   (data || []).filter(r => r.status === 'Issued').length,
        'Rejected': (data || []).filter(r => r.status === 'Rejected').length,
    };

    return (
        <div className="space-y-5">

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Material Requests</h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                        {canApprove ? 'All requests across projects' : 'Your submitted requests'}
                    </p>
                </div>
                <Link to="/projects"
                    className="flex items-center gap-1.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2.5 rounded-lg transition-colors shadow-sm">
                    🏗️ View Projects
                </Link>
            </div>

            {/* Status tabs */}
            <div className="flex flex-wrap gap-2">
                {[
                    { value: '',         label: 'All' },
                    { value: 'Pending',  label: 'Pending' },
                    { value: 'Approved', label: 'Approved' },
                    { value: 'Issued',   label: 'Issued' },
                    { value: 'Rejected', label: 'Rejected' },
                ].map(tab => (
                    <button key={tab.value} onClick={() => setStatusFilter(tab.value)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                            statusFilter === tab.value
                                ? 'bg-mitra-gold text-mitra-brown'
                                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                        }`}>
                        {tab.label}
                        <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-xs ${statusFilter === tab.value ? 'bg-mitra-brown/20' : 'bg-gray-100'}`}>
                            {statusCounts[tab.value] ?? 0}
                        </span>
                    </button>
                ))}
            </div>

            <FilterBar
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search project or requester..."
                filters={[
                    {
                        value: urgencyFilter, onChange: setUrgencyFilter,
                        placeholder: 'All Urgency',
                        options: [
                            { value: 'Critical', label: '🔴 Critical' },
                            { value: 'High',     label: '🟡 High' },
                            { value: 'Normal',   label: '🔵 Normal' },
                            { value: 'Low',      label: '⚫ Low' },
                        ],
                    },
                ]}
                onClear={() => { setSearch(''); setUrgencyFilter(''); }}
            />

            {/* List */}
            {isLoading ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex items-center justify-center py-16">
                    <p className="text-gray-400 text-sm">Loading requests...</p>
                </div>
            ) : requests.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                    <EmptyState icon="📦" title="No material requests"
                        description={statusFilter ? `No ${statusFilter} requests.` : 'No material requests yet.'} />
                </div>
            ) : (
                <div className="space-y-3">
                    {requests.map(req => (
                        <div key={req.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                            <div className="flex items-start justify-between flex-wrap gap-3 mb-3">
                                <div>
                                    <div className="flex items-center gap-2 flex-wrap mb-1">
                                        <span className="font-bold text-gray-800">Request #{req.id}</span>
                                        <Badge color={STATUS_COLORS[req.status] || 'gray'}>{req.status}</Badge>
                                        <Badge color={URGENCY_COLORS[req.urgency] || 'blue'}>{req.urgency}</Badge>
                                    </div>
                                    <Link to={`/projects/${req.project}`}
                                        className="text-xs text-mitra-gold hover:underline font-semibold">
                                        🏗️ {req.project_code} — {req.project_name}
                                    </Link>
                                    <p className="text-xs text-gray-400 mt-0.5">
                                        Requested by {req.requested_by_name} · {req.requested_date ? format(new Date(req.requested_date), 'MMM d, yyyy') : '—'}
                                    </p>
                                </div>

                                {/* Actions */}
                                <div className="flex gap-2">
                                    {canApprove && req.status === 'Pending' && (
                                        <>
                                            <button onClick={() => handleApprove(req.id, 'approve')}
                                                className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white text-xs font-bold rounded-lg">
                                                ✓ Approve
                                            </button>
                                            <button onClick={() => handleApprove(req.id, 'reject')}
                                                className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold rounded-lg border border-red-200">
                                                ✕ Reject
                                            </button>
                                        </>
                                    )}
                                    {canApprove && req.status === 'Approved' && (
                                        <button onClick={() => handleIssue(req.id)}
                                            className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-lg">
                                            📤 Issue Materials
                                        </button>
                                    )}
                                </div>
                            </div>

                            {req.purpose && (
                                <p className="text-xs text-gray-500 italic mb-3">Purpose: {req.purpose}</p>
                            )}

                            {/* Items summary */}
                            <div className="flex flex-wrap gap-2">
                                {req.items?.map(item => (
                                    <span key={item.id}
                                        className="px-2.5 py-1 bg-gray-100 text-gray-700 rounded-lg text-xs font-medium">
                                        {item.material_name} × {item.quantity_needed} {item.material_unit}
                                    </span>
                                ))}
                            </div>

                            {req.admin_notes && (
                                <p className="text-xs text-gray-500 mt-3 px-3 py-2 bg-gray-50 rounded-lg">
                                    <span className="font-semibold">Note:</span> {req.admin_notes}
                                </p>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}