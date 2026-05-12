// src/pages/procurement/ProcurementDetailPage.jsx

import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { format } from 'date-fns';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { ProcurementStatusBadge, ProcurementTimeline } from '../../components/ui/StatusBadge';
import ExpandableText from '../../components/ui/ExpandableText';

const fmt = (n) => Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 });

// ── Edit Details Modal ────────────────────────────────────

function EditDetailsModal({ order, isOpen, onClose, onSuccess }) {
    const [form, setForm] = useState({
        notes:                  order?.notes     || '',
        dr_number:              order?.dr_number || '',
        expected_delivery_date: order?.expected_delivery_date || '',
    });
    const [loading, setLoading] = useState(false);

    const handleSave = async () => {
        setLoading(true);
        try {
            await api.patch(`/procurement/${order.id}/details/`, form);
            toast.success('Order details updated.');
            onSuccess();
        } catch { toast.error('Failed to update.'); }
        finally { setLoading(false); }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Edit Order Details" size="sm">
            <div className="space-y-4">
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">DR / Invoice Number</label>
                    <input className="form-input" value={form.dr_number}
                        onChange={e => setForm(f => ({ ...f, dr_number: e.target.value }))}
                        placeholder="Delivery receipt from supplier" />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Expected Delivery</label>
                    <input type="date" className="form-input" value={form.expected_delivery_date}
                        onChange={e => setForm(f => ({ ...f, expected_delivery_date: e.target.value }))} />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Notes</label>
                    <textarea className="form-input" rows={3} value={form.notes}
                        onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                        placeholder="Special instructions, remarks..." />
                </div>
                <div className="flex gap-3 pt-2">
                    <button onClick={handleSave} disabled={loading}
                        className="px-5 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-lg disabled:opacity-50">
                        {loading ? 'Saving...' : 'Save'}
                    </button>
                    <button onClick={onClose}
                        className="px-5 py-2.5 bg-gray-100 text-gray-700 font-semibold text-sm rounded-lg">
                        Cancel
                    </button>
                </div>
            </div>
        </Modal>
    );
}

// ── Received Qty Modal ────────────────────────────────────

function ReceivedQtyModal({ order, isOpen, onClose, onSuccess }) {
    const [quantities, setQuantities] = useState(
        Object.fromEntries((order?.items || []).map(i => [i.id, i.received_qty || i.ordered_qty]))
    );
    const [loading, setLoading] = useState(false);

    const handleSave = async () => {
        setLoading(true);
        try {
            await api.patch(`/procurement/${order.id}/received-qty/`, {
                items: Object.entries(quantities).map(([id, received_qty]) => ({
                    id: Number(id), received_qty: Number(received_qty)
                })),
            });
            toast.success('Received quantities updated.');
            onSuccess();
        } catch { toast.error('Failed to update quantities.'); }
        finally { setLoading(false); }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Set Received Quantities" size="md">
            <div className="space-y-3">
                <p className="text-xs text-gray-500">
                    Enter the actual quantity received from the supplier for each item.
                    These will be added to inventory when you mark the order as Received.
                </p>
                <div className="border border-gray-200 rounded-xl overflow-hidden">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-100">
                                <th className="text-left px-4 py-2.5 text-xs font-semibold text-gray-600 uppercase tracking-wide">Material</th>
                                <th className="text-center px-4 py-2.5 text-xs font-semibold text-gray-600 uppercase tracking-wide">Ordered</th>
                                <th className="text-center px-4 py-2.5 text-xs font-semibold text-gray-600 uppercase tracking-wide">Received</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {(order?.items || []).map(item => (
                                <tr key={item.id} className="hover:bg-gray-50">
                                    <td className="px-4 py-2.5">
                                        <p className="font-medium text-gray-800 text-xs">{item.material_name}</p>
                                        <p className="text-xs text-gray-400">{item.material_unit}</p>
                                    </td>
                                    <td className="px-4 py-2.5 text-center font-mono text-xs text-gray-500">
                                        {item.ordered_qty}
                                    </td>
                                    <td className="px-4 py-2.5">
                                        <input
                                            type="number" min="0"
                                            className={`form-input text-center text-sm font-bold w-24 mx-auto block ${
                                                Number(quantities[item.id]) < item.ordered_qty ? 'border-yellow-400 bg-yellow-50' :
                                                Number(quantities[item.id]) > item.ordered_qty ? 'border-blue-400 bg-blue-50' : ''
                                            }`}
                                            value={quantities[item.id] ?? item.ordered_qty}
                                            onChange={e => setQuantities(q => ({ ...q, [item.id]: e.target.value }))}
                                        />
                                        {Number(quantities[item.id]) < item.ordered_qty && (
                                            <p className="text-xs text-yellow-600 text-center mt-0.5 font-semibold">
                                                Short by {item.ordered_qty - Number(quantities[item.id])}
                                            </p>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="flex gap-3 pt-2">
                    <button onClick={handleSave} disabled={loading}
                        className="px-5 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-lg disabled:opacity-50">
                        {loading ? 'Saving...' : 'Save Quantities'}
                    </button>
                    <button onClick={onClose}
                        className="px-5 py-2.5 bg-gray-100 text-gray-700 font-semibold text-sm rounded-lg">
                        Cancel
                    </button>
                </div>
            </div>
        </Modal>
    );
}

// ── Main Page ─────────────────────────────────────────────

export default function ProcurementDetailPage() {
    const { id }     = useParams();
    const isRole     = useAuthStore(s => s.isRole);
    const canAct     = isRole('Admin', 'Warehouse');
    const qc         = useQueryClient();

    const [editModal, setEditModal]     = useState(false);
    const [qtyModal, setQtyModal]       = useState(false);
    const [pendingStatus, setPendingStatus] = useState(null);
    const [cancelDialog, setCancelDialog]   = useState(false);
    const [statusLoading, setStatusLoading] = useState(false);

    const { data: order, isLoading } = useQuery({
        queryKey: ['procurement', id],
        queryFn: () => api.get(`/procurement/${id}/`).then(r => r.data),
    });

    const refresh = () => qc.invalidateQueries(['procurement', id]);

    const handleStatusAdvance = async (newStatus) => {
        setStatusLoading(true);
        try {
            await api.post(`/procurement/${id}/status/`, { new_status: newStatus });
            toast.success(`Order moved to "${newStatus}".`);
            if (newStatus === 'Received') {
                toast.success('Stock has been added to inventory for all items.', { duration: 5000 });
            }
            qc.invalidateQueries(['procurement', id]);
            qc.invalidateQueries(['procurement']);
            qc.invalidateQueries(['inventory']);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Status update failed.');
        } finally {
            setStatusLoading(false);
            setPendingStatus(null);
        }
    };

    const handleCancel = async () => {
        try {
            await api.post(`/procurement/${id}/cancel/`);
            toast.success(`${order.po_number} cancelled.`);
            qc.invalidateQueries(['procurement', id]);
            qc.invalidateQueries(['procurement']);
            setCancelDialog(false);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to cancel.');
        }
    };

    const nextStatusColor = (s) => {
        if (s === 'Cancelled') return 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200';
        if (s === 'Received')  return 'bg-green-600 hover:bg-green-700 text-white';
        if (s === 'Shipped')   return 'bg-purple-600 hover:bg-purple-700 text-white';
        if (s === 'Confirmed') return 'bg-indigo-600 hover:bg-indigo-700 text-white';
        return 'bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown';
    };

    if (isLoading) return (
        <div className="flex items-center justify-center py-24">
            <p className="text-gray-400 text-sm">Loading order...</p>
        </div>
    );

    if (!order) return (
        <div className="text-center py-24">
            <p className="text-gray-500">Order not found.</p>
            <Link to="/procurement" className="text-mitra-gold hover:underline mt-2 block">← Back</Link>
        </div>
    );

    const nextStatuses = order.next_statuses || [];

    return (
        <div className="space-y-5 max-w-5xl">

            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-xs text-gray-400">
                <Link to="/procurement" className="hover:text-mitra-gold">Procurement</Link>
                <span>›</span>
                <span className="text-gray-600">{order.po_number}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

                {/* ── Left: Main info ── */}
                <div className="lg:col-span-2 space-y-5">

                    {/* Header card */}
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
                        <div className="flex items-start justify-between mb-4 flex-wrap gap-3">
                            <div>
                                <div className="flex items-center gap-3 flex-wrap mb-1">
                                    <h2 className="text-2xl font-bold text-gray-800">{order.po_number}</h2>
                                    <ProcurementStatusBadge status={order.status} />
                                </div>
                                <p className="text-sm text-gray-500">
                                    {order.order_date ? format(new Date(order.order_date), 'MMMM d, yyyy — h:mm a') : '—'}
                                </p>
                            </div>
                            {canAct && order.status !== 'Cancelled' && order.status !== 'Received' && (
                                <button onClick={() => setEditModal(true)}
                                    className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-700 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors">
                                    ✏ Edit Details
                                </button>
                            )}
                        </div>

                        {/* Supplier + Info */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                            <div className="col-span-2">
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Supplier</p>
                                <p className="font-bold text-gray-800">{order.supplier_name}</p>
                                <p className="text-xs text-gray-400">{order.supplier_phone || '—'}</p>
                                <p className="text-xs text-gray-400">{order.supplier_email || '—'}</p>
                            </div>
                            <div>
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Order Method</p>
                                <p className="text-sm font-semibold text-gray-700">{order.order_method}</p>
                            </div>
                            <div>
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Ordered By</p>
                                <p className="text-sm font-semibold text-gray-700">{order.ordered_by_name || '—'}</p>
                            </div>
                            {order.dr_number && (
                                <div>
                                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">DR / Invoice #</p>
                                    <p className="text-sm font-mono font-bold text-gray-700">{order.dr_number}</p>
                                </div>
                            )}
                            {order.expected_delivery_date && (
                                <div>
                                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Expected Delivery</p>
                                    <p className="text-sm font-semibold text-gray-700">
                                        {format(new Date(order.expected_delivery_date), 'MMM d, yyyy')}
                                    </p>
                                </div>
                            )}
                            {order.actual_delivery_date && (
                                <div>
                                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Received On</p>
                                    <p className="text-sm font-semibold text-green-700">
                                        {format(new Date(order.actual_delivery_date), 'MMM d, yyyy')}
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Notes */}
                        {order.notes && (
                            <div className="mt-4 pt-4 border-t border-gray-100">
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Notes</p>
                                <p className="text-sm text-gray-600">
                                    <ExpandableText text={order.notes} maxLength={120} />
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Timeline */}
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                        <h3 className="font-bold text-gray-700 text-sm uppercase tracking-wide mb-4">Order Progress</h3>
                        <ProcurementTimeline currentStatus={order.status} />
                    </div>

                    {/* Items table */}
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                            <h3 className="font-bold text-gray-700">Order Items</h3>
                            <div className="flex items-center gap-3">
                                {/* Short delivery warning */}
                                {order.items?.some(i => i.is_short_delivered && order.status === 'Received') && (
                                    <span className="text-xs font-semibold text-yellow-700 bg-yellow-100 px-2.5 py-1 rounded-full">
                                        ⚠ Short delivery detected
                                    </span>
                                )}
                                <span className="text-xs text-gray-400">
                                    {order.items?.length || 0} item{(order.items?.length || 0) !== 1 ? 's' : ''}
                                </span>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-100">
                                        <th className="text-left px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Material</th>
                                        <th className="text-right px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Ordered</th>
                                        <th className="text-right px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Received</th>
                                        <th className="text-right px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Unit Cost</th>
                                        <th className="text-right px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Subtotal</th>
                                        <th className="text-right px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">In Stock</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {(order.items || []).map(item => (
                                        <tr key={item.id} className={`hover:bg-gray-50 ${item.is_short_delivered && order.status === 'Received' ? 'bg-yellow-50/50' : ''}`}>
                                            <td className="px-5 py-3.5">
                                                <p className="font-semibold text-gray-800">{item.material_name}</p>
                                                {item.material_sku && <p className="text-xs text-gray-400 font-mono">{item.material_sku}</p>}
                                                <p className="text-xs text-gray-400">{item.material_unit}</p>
                                            </td>
                                            <td className="px-5 py-3.5 text-right font-mono text-sm font-semibold text-gray-700">
                                                {item.ordered_qty}
                                            </td>
                                            <td className="px-5 py-3.5 text-right">
                                                <span className={`font-mono text-sm font-semibold ${
                                                    item.is_short_delivered ? 'text-yellow-600' :
                                                    item.received_qty > item.ordered_qty ? 'text-blue-600' : 'text-gray-700'
                                                }`}>
                                                    {item.received_qty || '—'}
                                                </span>
                                                {item.is_short_delivered && (
                                                    <p className="text-xs text-yellow-600 font-semibold">
                                                        ({item.variance})
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-5 py-3.5 text-right font-mono text-xs text-gray-600">
                                                ₱{fmt(item.unit_cost)}
                                            </td>
                                            <td className="px-5 py-3.5 text-right font-mono font-bold text-gray-800">
                                                ₱{fmt(item.subtotal)}
                                            </td>
                                            <td className="px-5 py-3.5 text-right">
                                                <span className={`text-sm font-mono font-bold ${
                                                    item.current_stock <= 0 ? 'text-red-600' :
                                                    item.current_stock <= 20 ? 'text-yellow-600' : 'text-green-600'
                                                }`}>
                                                    {item.current_stock ?? 0}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="border-t-2 border-gray-200">
                                    <tr className="bg-gray-50">
                                        <td colSpan={4} className="px-5 py-3.5 text-right font-bold text-gray-700 uppercase text-sm tracking-wide">
                                            Order Total
                                        </td>
                                        <td className="px-5 py-3.5 text-right font-mono font-bold text-xl text-gray-900">
                                            ₱{fmt(order.total_amount)}
                                        </td>
                                        <td />
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>
                </div>

                {/* ── Right: Actions ── */}
                <div className="space-y-4">

                    {/* Total */}
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Order Total</p>
                        <p className="text-3xl font-bold text-gray-800">₱{fmt(order.total_amount)}</p>
                        {order.stock_received && (
                            <div className="flex items-center gap-2 mt-3 px-3 py-2 bg-green-50 border border-green-200 rounded-xl">
                                <span className="text-green-600">✓</span>
                                <p className="text-xs font-semibold text-green-700">Stock added to inventory</p>
                            </div>
                        )}
                    </div>

                    {/* Status actions */}
                    {canAct && nextStatuses.length > 0 && (
                        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Advance Status</p>
                            <div className="space-y-2">
                                {nextStatuses.map(ns => (
                                    <button key={ns}
                                        onClick={() => {
                                            if (ns === 'Cancelled') { setCancelDialog(true); return; }
                                            setPendingStatus(ns);
                                        }}
                                        disabled={statusLoading}
                                        className={`w-full py-2.5 text-sm font-bold rounded-xl transition-colors disabled:opacity-50 ${nextStatusColor(ns)}`}>
                                        {ns === 'Received' && '📦 '}
                                        {ns === 'Shipped'  && '🚚 '}
                                        Move to: {ns}
                                        {ns === 'Received' && (
                                            <span className="block text-xs font-normal opacity-80">Stock will be added to inventory</span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Set received quantities */}
                    {canAct && order.status === 'Shipped' && (
                        <button onClick={() => setQtyModal(true)}
                            className="w-full py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-semibold text-sm rounded-xl transition-colors">
                            📋 Set Received Quantities
                        </button>
                    )}

                    {/* Edit items — Draft only */}
                    {canAct && order.is_editable && (
                        <Link to={`/procurement/${order.id}/edit`}
                            className="block text-center py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-semibold text-sm rounded-xl transition-colors">
                            ✏ Edit Items
                        </Link>
                    )}

                    {/* Back */}
                    <Link to="/procurement"
                        className="block text-center py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 font-semibold text-sm rounded-xl transition-colors">
                        ← Back to Procurement
                    </Link>
                </div>
            </div>

            {/* Modals */}
            <EditDetailsModal
                order={order}
                isOpen={editModal}
                onClose={() => setEditModal(false)}
                onSuccess={() => { refresh(); setEditModal(false); }}
            />

            <ReceivedQtyModal
                order={order}
                isOpen={qtyModal}
                onClose={() => setQtyModal(false)}
                onSuccess={() => { refresh(); setQtyModal(false); }}
            />

            {/* Confirm status change */}
            <ConfirmDialog
                isOpen={!!pendingStatus}
                onClose={() => setPendingStatus(null)}
                onConfirm={() => handleStatusAdvance(pendingStatus)}
                title={`Move to "${pendingStatus}"?`}
                message={
                    pendingStatus === 'Received'
                        ? `Moving ${order.po_number} to "Received" will automatically add all item quantities to warehouse inventory. This cannot be undone.`
                        : `Confirm: Move ${order.po_number} from "${order.status}" to "${pendingStatus}"?`
                }
                confirmLabel={pendingStatus === 'Received' ? 'Confirm & Add to Inventory' : `Move to ${pendingStatus}`}
                confirmColor={pendingStatus === 'Received' ? 'gold' : 'blue'}
                loading={statusLoading}
            />

            {/* Cancel */}
            <ConfirmDialog
                isOpen={cancelDialog}
                onClose={() => setCancelDialog(false)}
                onConfirm={handleCancel}
                title="Cancel Order?"
                message={`Cancel ${order.po_number} from ${order.supplier_name}?`}
                confirmLabel="Cancel Order"
                confirmColor="red"
            />
        </div>
    );
}