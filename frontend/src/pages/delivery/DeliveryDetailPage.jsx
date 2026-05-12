// src/pages/delivery/DeliveryDetailPage.jsx

import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { format } from 'date-fns';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { DeliveryStatusBadge, DeliveryTimeline } from '../../components/ui/StatusBadge';
import ExpandableText from '../../components/ui/ExpandableText';

// ── Completion Modal (for "Received") ─────────────────────

function CompletionModal({ delivery, isOpen, onClose, onSuccess }) {
    const [form, setForm] = useState({
        received_by: '',
        dr_number:   delivery?.dr_number || '',
        notes:       '',
    });
    const [loading, setLoading] = useState(false);

    const handleSubmit = async () => {
        setLoading(true);
        try {
            await api.post(`/deliveries/${delivery.id}/status/`, {
                new_status: 'Received',
                notes: form.notes,
            });
            await api.patch(`/deliveries/${delivery.id}/details/`, {
                received_by: form.received_by,
                dr_number:   form.dr_number,
            });
            toast.success('Delivery marked as received.');
            onSuccess();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to update.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Confirm Delivery Received" size="sm">
            <div className="space-y-4">
                <div className="p-3 bg-green-50 border border-green-200 rounded-xl">
                    <p className="text-sm font-semibold text-green-800">📦 Items delivered to {delivery?.end_location}</p>
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Received By</label>
                    <input className="form-input" value={form.received_by}
                        onChange={e => setForm(f => ({ ...f, received_by: e.target.value }))}
                        placeholder="Name of person who received" />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">DR / Delivery Receipt #</label>
                    <input className="form-input" value={form.dr_number}
                        onChange={e => setForm(f => ({ ...f, dr_number: e.target.value }))}
                        placeholder="Optional receipt number" />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Notes</label>
                    <textarea className="form-input" rows={2} value={form.notes}
                        onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                        placeholder="Any remarks about the delivery..." />
                </div>
                <div className="flex gap-3 pt-2">
                    <button onClick={handleSubmit} disabled={loading}
                        className="flex-1 py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold text-sm rounded-lg disabled:opacity-50">
                        {loading ? 'Saving...' : 'Confirm Received'}
                    </button>
                    <button onClick={onClose}
                        className="flex-1 py-2.5 bg-gray-100 text-gray-700 font-semibold text-sm rounded-lg">
                        Cancel
                    </button>
                </div>
            </div>
        </Modal>
    );
}

// ── Delay Modal ───────────────────────────────────────────

function DelayModal({ delivery, isOpen, onClose, onSuccess }) {
    const [form, setForm] = useState({
        weather_delay:            delivery?.weather_delay            || false,
        driver_unavailable_delay: delivery?.driver_unavailable_delay || false,
        closed_store_delay:       delivery?.closed_store_delay       || false,
        delay_remarks:            delivery?.delay_remarks            || '',
    });
    const [loading, setLoading] = useState(false);

    const handleSave = async () => {
        setLoading(true);
        try {
            await api.patch(`/deliveries/${delivery.id}/details/`, form);
            toast.success('Delay flags updated.');
            onSuccess();
        } catch { toast.error('Failed to update.'); }
        finally { setLoading(false); }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Report Delay" size="sm">
            <div className="space-y-4">
                {[
                    { key: 'weather_delay',            label: '🌧 Weather Delay' },
                    { key: 'driver_unavailable_delay', label: '👤 Driver Unavailable' },
                    { key: 'closed_store_delay',       label: '🔒 Closed Store / Client Not Available' },
                ].map(({ key, label }) => (
                    <label key={key} className="flex items-center gap-3 cursor-pointer">
                        <input type="checkbox" checked={form[key]}
                            onChange={e => setForm(f => ({ ...f, [key]: e.target.checked }))}
                            className="w-4 h-4 rounded border-gray-300 text-mitra-gold" />
                        <span className="text-sm font-semibold text-gray-700">{label}</span>
                    </label>
                ))}
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Remarks</label>
                    <textarea className="form-input" rows={2} value={form.delay_remarks}
                        onChange={e => setForm(f => ({ ...f, delay_remarks: e.target.value }))}
                        placeholder="Details about the delay..." />
                </div>
                <div className="flex gap-3 pt-2">
                    <button onClick={handleSave} disabled={loading}
                        className="flex-1 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-lg disabled:opacity-50">
                        {loading ? 'Saving...' : 'Save'}
                    </button>
                    <button onClick={onClose}
                        className="flex-1 py-2.5 bg-gray-100 text-gray-700 font-semibold text-sm rounded-lg">
                        Cancel
                    </button>
                </div>
            </div>
        </Modal>
    );
}

// ── Main Page ─────────────────────────────────────────────

export default function DeliveryDetailPage() {
    const { id }  = useParams();
    const isRole  = useAuthStore(s => s.isRole);
    const user    = useAuthStore(s => s.user);
    const canAct  = isRole('Admin', 'Sales', 'Warehouse', 'Driver');
    const qc      = useQueryClient();

    const [completionModal, setCompletionModal] = useState(false);
    const [delayModal, setDelayModal]           = useState(false);
    const [cancelDialog, setCancelDialog]       = useState(false);
    const [pendingStatus, setPendingStatus]     = useState(null);
    const [statusLoading, setStatusLoading]     = useState(false);

    const { data: delivery, isLoading } = useQuery({
        queryKey: ['delivery', id],
        queryFn: () => api.get(`/deliveries/${id}/`).then(r => r.data),
    });

    const refresh = () => qc.invalidateQueries(['delivery', id]);

    const handleStatusAdvance = async (newStatus) => {
        if (newStatus === 'Received') { setCompletionModal(true); setPendingStatus(null); return; }
        setStatusLoading(true);
        try {
            await api.post(`/deliveries/${id}/status/`, { new_status: newStatus });
            toast.success(`Delivery moved to "${newStatus}".`);
            refresh();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Status update failed.');
        } finally {
            setStatusLoading(false);
            setPendingStatus(null);
        }
    };

    const handleCancel = async () => {
        try {
            await api.post(`/deliveries/${id}/cancel/`);
            toast.success('Delivery cancelled.');
            refresh();
            setCancelDialog(false);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to cancel.');
        }
    };

    const nextStatusColor = (s) => {
        if (s === 'Cancelled')        return 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200';
        if (s === 'Received')         return 'bg-green-600 hover:bg-green-700 text-white';
        if (s === 'Out for Delivery') return 'bg-purple-600 hover:bg-purple-700 text-white';
        return 'bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown';
    };

    if (isLoading) return (
        <div className="flex items-center justify-center py-24">
            <p className="text-gray-400 text-sm">Loading delivery...</p>
        </div>
    );
    if (!delivery) return (
        <div className="text-center py-24">
            <p className="text-gray-500">Delivery not found.</p>
            <Link to="/deliveries" className="text-mitra-gold hover:underline mt-2 block">← Back</Link>
        </div>
    );

    const nextStatuses  = delivery.next_statuses || [];
    const isThisDriver  = delivery.driver === user?.id;

    return (
        <div className="space-y-5 max-w-5xl">

            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-xs text-gray-400">
                <Link to="/deliveries" className="hover:text-mitra-gold">Deliveries</Link>
                <span>›</span>
                <span className="text-gray-600">{delivery.delivery_number}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

                {/* ── Left: Main info ── */}
                <div className="lg:col-span-2 space-y-5">

                    {/* Header */}
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
                        <div className="flex items-start justify-between flex-wrap gap-3 mb-4">
                            <div>
                                <div className="flex items-center gap-3 flex-wrap mb-1">
                                    <h2 className="text-2xl font-bold text-gray-800">{delivery.delivery_number}</h2>
                                    <DeliveryStatusBadge status={delivery.status} />
                                    {delivery.is_delayed && (
                                        <span className="px-2.5 py-0.5 bg-yellow-100 text-yellow-700 rounded-full text-xs font-bold">
                                            ⚠ Delayed
                                        </span>
                                    )}
                                    {delivery.has_arrived && !['Received','Cancelled'].includes(delivery.status) && (
                                        <span className="px-2.5 py-0.5 bg-green-100 text-green-700 rounded-full text-xs font-bold">
                                            📍 At Destination
                                        </span>
                                    )}
                                </div>
                                <p className="text-sm text-gray-500">
                                    Scheduled: {delivery.schedule_date
                                        ? format(new Date(delivery.schedule_date), 'MMMM d, yyyy')
                                        : '—'}
                                </p>
                            </div>

                            {/* Map link */}
                            {delivery.status === 'Out for Delivery' && (
                                <Link to={`/deliveries/${id}/map`}
                                    className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold rounded-xl transition-colors">
                                    🗺 Live Map
                                </Link>
                            )}
                        </div>

                        {/* Info grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
                            <div className="col-span-2">
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Destination</p>
                                <p className="font-bold text-gray-800">{delivery.end_location}</p>
                                {delivery.route_notes && (
                                    <p className="text-xs text-gray-400 mt-1">
                                        <ExpandableText text={delivery.route_notes} maxLength={80} />
                                    </p>
                                )}
                            </div>
                            <div>
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Driver</p>
                                <p className="font-bold text-gray-800">{delivery.driver_name}</p>
                                <p className="text-xs text-gray-400">{delivery.delivery_team}</p>
                                {delivery.vehicle_plate && (
                                    <p className="text-xs font-mono text-gray-500">{delivery.vehicle_plate}</p>
                                )}
                            </div>

                            {delivery.order_client && (
                                <div>
                                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Client</p>
                                    <p className="font-semibold text-gray-700">{delivery.order_client}</p>
                                    {delivery.order_total && (
                                        <p className="text-xs text-gray-400">
                                            ₱{Number(delivery.order_total).toLocaleString('en-PH', { maximumFractionDigits: 0 })}
                                        </p>
                                    )}
                                </div>
                            )}

                            {delivery.request_project && (
                                <div>
                                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Project</p>
                                    <p className="font-semibold text-gray-700">{delivery.request_project}</p>
                                </div>
                            )}

                            {delivery.dr_number && (
                                <div>
                                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">DR #</p>
                                    <p className="font-mono font-bold text-gray-700">{delivery.dr_number}</p>
                                </div>
                            )}

                            {delivery.received_by && (
                                <div>
                                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Received By</p>
                                    <p className="font-semibold text-gray-700">{delivery.received_by}</p>
                                </div>
                            )}

                            {delivery.delivered_at && (
                                <div>
                                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Delivered At</p>
                                    <p className="font-semibold text-gray-700">
                                        {format(new Date(delivery.delivered_at), 'MMM d, h:mm a')}
                                    </p>
                                </div>
                            )}
                        </div>

                        {delivery.notes && (
                            <div className="mt-4 pt-4 border-t border-gray-100">
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Notes</p>
                                <p className="text-sm text-gray-600">
                                    <ExpandableText text={delivery.notes} maxLength={120} />
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Timeline */}
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                        <h3 className="font-bold text-gray-700 text-sm uppercase tracking-wide mb-4">Delivery Progress</h3>
                        <DeliveryTimeline currentStatus={delivery.status} />
                    </div>

                    {/* Status log */}
                    {delivery.status_logs?.length > 0 && (
                        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                            <div className="px-5 py-4 border-b border-gray-100">
                                <h3 className="font-bold text-gray-700">Activity Log</h3>
                            </div>
                            <div className="divide-y divide-gray-50">
                                {[...delivery.status_logs].reverse().map(log => (
                                    <div key={log.id} className="flex items-start gap-4 px-5 py-3.5">
                                        <div className="w-2 h-2 rounded-full bg-mitra-gold flex-shrink-0 mt-2" />
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                {log.old_status && (
                                                    <span className="text-xs text-gray-400">{log.old_status} →</span>
                                                )}
                                                <span className="text-xs font-bold text-gray-700">{log.new_status}</span>
                                                <span className="text-xs text-gray-400">by {log.changed_by_name || 'System'}</span>
                                            </div>
                                            {log.notes && (
                                                <p className="text-xs text-gray-500 mt-0.5">{log.notes}</p>
                                            )}
                                        </div>
                                        <span className="text-xs text-gray-400 flex-shrink-0">
                                            {log.changed_at ? format(new Date(log.changed_at), 'MMM d, h:mm a') : '—'}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* ── Right: Actions ── */}
                <div className="space-y-4">

                    {/* Status advance */}
                    {canAct && nextStatuses.length > 0 && (
                        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Update Status</p>
                            <div className="space-y-2">
                                {nextStatuses.map(ns => (
                                    <button key={ns}
                                        onClick={() => {
                                            if (ns === 'Cancelled') { setCancelDialog(true); return; }
                                            if (ns === 'Received')  { setCompletionModal(true); return; }
                                            setPendingStatus(ns);
                                        }}
                                        disabled={statusLoading}
                                        className={`w-full py-2.5 text-sm font-bold rounded-xl transition-colors disabled:opacity-50 ${nextStatusColor(ns)}`}>
                                        {ns === 'Out for Delivery' && '🚚 '}
                                        {ns === 'Arrived'          && '📍 '}
                                        {ns === 'Received'         && '✅ '}
                                        Move to: {ns}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Driver: Share location */}
                    {isThisDriver && delivery.status === 'Out for Delivery' && (
                        <Link to={`/deliveries/${id}/map`}
                            className="block text-center py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-bold text-sm rounded-xl transition-colors">
                            📍 Share My Location
                        </Link>
                    )}

                    {/* Report delay */}
                    {canAct && !['Received', 'Cancelled'].includes(delivery.status) && (
                        <button onClick={() => setDelayModal(true)}
                            className="w-full py-2.5 bg-yellow-50 hover:bg-yellow-100 text-yellow-700 border border-yellow-200 font-semibold text-sm rounded-xl transition-colors">
                            ⚠ {delivery.is_delayed ? 'Update Delay' : 'Report Delay'}
                        </button>
                    )}

                    {/* View map */}
                    {delivery.destination_latitude && (
                        <Link to={`/deliveries/${id}/map`}
                            className="block text-center py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-semibold text-sm rounded-xl transition-colors">
                            🗺 View on Map
                        </Link>
                    )}

                    {/* Linked order */}
                    {delivery.order && (
                        <Link to={`/orders/${delivery.order}`}
                            className="block text-center py-2.5 bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200 font-semibold text-sm rounded-xl transition-colors">
                            📋 View Linked Order
                        </Link>
                    )}

                    <Link to="/deliveries"
                        className="block text-center py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 font-semibold text-sm rounded-xl transition-colors">
                        ← Back to Deliveries
                    </Link>
                </div>
            </div>

            {/* Modals */}
            <CompletionModal
                delivery={delivery}
                isOpen={completionModal}
                onClose={() => setCompletionModal(false)}
                onSuccess={() => { refresh(); setCompletionModal(false); }}
            />

            <DelayModal
                delivery={delivery}
                isOpen={delayModal}
                onClose={() => setDelayModal(false)}
                onSuccess={() => { refresh(); setDelayModal(false); }}
            />

            <ConfirmDialog
                isOpen={!!pendingStatus}
                onClose={() => setPendingStatus(null)}
                onConfirm={() => handleStatusAdvance(pendingStatus)}
                title={`Move to "${pendingStatus}"?`}
                message={`Confirm: Move ${delivery.delivery_number} from "${delivery.status}" to "${pendingStatus}"?`}
                confirmLabel={`Move to ${pendingStatus}`}
                confirmColor="blue"
                loading={statusLoading}
            />

            <ConfirmDialog
                isOpen={cancelDialog}
                onClose={() => setCancelDialog(false)}
                onConfirm={handleCancel}
                title="Cancel Delivery?"
                message={`Cancel ${delivery.delivery_number}? This cannot be undone.`}
                confirmLabel="Cancel Delivery"
                confirmColor="red"
            />
        </div>
    );
}