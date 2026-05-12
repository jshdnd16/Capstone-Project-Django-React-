// src/pages/sales/OrderDetailPage.jsx

import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { format } from 'date-fns';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import { OrderStatusBadge, PaymentBadge, StatusTimeline } from '../../components/ui/StatusBadge';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import Modal from '../../components/ui/Modal';

const fmt = (n) => Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 });

// ── Status action button colors ───────────────────────────
function nextStatusColor(s) {
    if (s === 'Cancelled') return 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200';
    if (s === 'Preparing') return 'bg-orange-500 hover:bg-orange-600 text-white';
    if (s === 'Completed') return 'bg-green-600 hover:bg-green-700 text-white';
    if (s === 'Out for Delivery') return 'bg-purple-600 hover:bg-purple-700 text-white';
    return 'bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown';
}

// ── Edit Notes Modal ──────────────────────────────────────
function EditNotesModal({ order, isOpen, onClose, onSuccess }) {
    const [notes, setNotes] = useState(order?.notes || '');
    const [loading, setLoading] = useState(false);

    const handleSave = async () => {
        setLoading(true);
        try {
            await api.patch(`/orders/${order.id}/notes/`, { notes });
            toast.success('Notes updated.');
            onSuccess();
        } catch { toast.error('Failed to update notes.'); }
        finally { setLoading(false); }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Edit Order Notes" size="sm">
            <div className="space-y-4">
                <textarea className="form-input" rows={4} value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="Delivery notes, special instructions..." />
                <div className="flex gap-3">
                    <button onClick={handleSave} disabled={loading}
                        className="px-5 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-lg disabled:opacity-50">
                        {loading ? 'Saving...' : 'Save Notes'}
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

// ── Main Component ────────────────────────────────────────

export default function OrderDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const isRole = useAuthStore(s => s.isRole);
    const canAct = isRole('Admin', 'Sales');
    const qc = useQueryClient();

    const [pendingStatus, setPendingStatus] = useState(null);
    const [cancelDialog, setCancelDialog] = useState(false);
    const [notesModal, setNotesModal] = useState(false);
    const [paymentLoading, setPaymentLoading] = useState(false);
    const [statusLoading, setStatusLoading] = useState(false);

    const { data: order, isLoading, error } = useQuery({
        queryKey: ['order', id],
        queryFn: () => api.get(`/orders/${id}/`).then(r => r.data),
    });

    const refresh = () => qc.invalidateQueries(['order', id]);

    // ── Status advance ────────────────────────────────────
    const handleStatusAdvance = async (newStatus) => {
        setStatusLoading(true);
        try {
            await api.post(`/orders/${id}/status/`, { new_status: newStatus });
            toast.success(`Order moved to "${newStatus}".`);
            if (newStatus === 'Preparing') {
                toast.success('Stock has been deducted from inventory.');
            }
            refresh();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Status update failed.');
        } finally {
            setStatusLoading(false); setPendingStatus(null);
        }
    };

    // ── Cancel ────────────────────────────────────────────
    const handleCancel = async () => {
        try {
            const res = await api.post(`/orders/${id}/cancel/`);
            toast.success(res.data.message);
            if (res.data.stock_restored) {
                toast.success(
                    `✓ Stock restored: ${res.data.restored_items?.join(', ')}`,
                    { duration: 5000 }
                );
            }
            refresh();
            setCancelDialog(false);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to cancel order.');
        }
    };

    // ── Payment update ────────────────────────────────────
    const handlePayment = async (newPayment) => {
        setPaymentLoading(true);
        try {
            await api.patch(`/orders/${id}/payment/`, { payment_status: newPayment });
            toast.success(`Payment status updated to "${newPayment}".`);
            refresh();
        } catch { toast.error('Failed to update payment.'); }
        finally { setPaymentLoading(false); }
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-24">
                <div className="flex items-center gap-3 text-gray-400">
                    <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Loading order...
                </div>
            </div>
        );
    }

    if (error || !order) {
        return (
            <div className="text-center py-24">
                <p className="text-gray-500">Order not found.</p>
                <Link to="/orders" className="text-mitra-gold hover:underline mt-2 block">← Back to Orders</Link>
            </div>
        );
    }

    const nextStatuses = order.next_statuses || [];

    return (
        <div className="space-y-5 max-w-5xl">

            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-xs text-gray-400">
                <Link to="/orders" className="hover:text-mitra-gold">Orders</Link>
                <span>›</span>
                <span className="text-gray-600">Order #{order.id}</span>
            </div>

            {/* Main grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

                {/* ── Left: Order info ── */}
                <div className="lg:col-span-2 space-y-5">

                    {/* Header card */}
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
                        <div className="flex items-start justify-between mb-5">
                            <div>
                                <h2 className="text-2xl font-bold text-gray-800">Order #{order.id}</h2>
                                <p className="text-sm text-gray-500 mt-0.5">
                                    {order.order_date ? format(new Date(order.order_date), 'MMMM d, yyyy — h:mm a') : '—'}
                                </p>
                            </div>
                            <OrderStatusBadge status={order.status} />
                        </div>

                        <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Client</p>
                                <p className="font-bold text-gray-800">{order.client_name}</p>
                                <p className="text-xs text-gray-400">{order.client_phone}</p>
                                {order.client_zone && (
                                    <p className="text-xs text-gray-400">{order.client_zone}</p>
                                )}
                            </div>
                            <div>
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Created By</p>
                                <p className="font-semibold text-gray-700">{order.created_by_name || '—'}</p>
                                <p className="text-xs text-gray-400">{order.order_type}</p>
                            </div>
                            {order.client_address && (
                                <div className="col-span-2">
                                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Delivery Address</p>
                                    <p className="text-sm text-gray-600">{order.client_address}</p>
                                </div>
                            )}
                        </div>

                        {/* Notes */}
                        {(order.notes || canAct) && (
                            <div className="mt-4 pt-4 border-t border-gray-100">
                                <div className="flex items-center justify-between mb-1">
                                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Notes</p>
                                    {canAct && order.status !== 'Cancelled' && (
                                        <button onClick={() => setNotesModal(true)}
                                            className="text-xs text-mitra-gold hover:underline">
                                            {order.notes ? 'Edit' : 'Add notes'}
                                        </button>
                                    )}
                                </div>
                                <p className="text-sm text-gray-600">{order.notes || <span className="text-gray-400 italic">No notes</span>}</p>
                            </div>
                        )}
                    </div>

                    {/* Status timeline */}
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                        <h3 className="font-bold text-gray-700 text-sm uppercase tracking-wide mb-4">Order Timeline</h3>
                        <StatusTimeline currentStatus={order.status} />
                    </div>

                    {/* Items table */}
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                            <h3 className="font-bold text-gray-700">Order Items</h3>
                            <span className="text-xs text-gray-400">
                                {order.items?.length || 0} item{(order.items?.length || 0) !== 1 ? 's' : ''}
                            </span>
                        </div>

                        {/* Desktop */}
                        <div className="hidden sm:block overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-100">
                                        {['Material', 'Category', 'Qty', 'Price / Unit', 'Subtotal'].map(h => (
                                            <th key={h} className={`px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide ${h === 'Subtotal' || h === 'Qty' || h === 'Price / Unit' ? 'text-right' : 'text-left'}`}>{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {(order.items || []).map(item => (
                                        <tr key={item.id} className="hover:bg-gray-50">
                                            <td className="px-5 py-3.5">
                                                <p className="font-semibold text-gray-800">{item.material_name}</p>
                                                {item.material_sku && (
                                                    <p className="text-xs text-gray-400 font-mono">{item.material_sku}</p>
                                                )}
                                            </td>
                                            <td className="px-5 py-3.5 text-xs text-gray-500">{item.category_name}</td>
                                            <td className="px-5 py-3.5 text-right font-semibold text-gray-700">
                                                {item.quantity} <span className="text-xs text-gray-400 font-normal">{item.material_unit}</span>
                                            </td>
                                            <td className="px-5 py-3.5 text-right font-mono text-xs text-gray-600">
                                                ₱{fmt(item.price_at_sale)}
                                            </td>
                                            <td className="px-5 py-3.5 text-right font-mono font-bold text-gray-800">
                                                ₱{fmt(item.subtotal)}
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
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        {/* Mobile */}
                        <div className="sm:hidden divide-y divide-gray-100">
                            {(order.items || []).map(item => (
                                <div key={item.id} className="p-4">
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <p className="font-semibold text-gray-800 text-sm">{item.material_name}</p>
                                            <p className="text-xs text-gray-400">{item.category_name}</p>
                                        </div>
                                        <p className="font-bold text-gray-800 font-mono">₱{fmt(item.subtotal)}</p>
                                    </div>
                                    <p className="text-xs text-gray-500 mt-1">
                                        {item.quantity} {item.material_unit} × ₱{fmt(item.price_at_sale)}
                                    </p>
                                </div>
                            ))}
                            <div className="p-4 bg-gray-50 flex justify-between items-center">
                                <span className="font-bold text-gray-700">Total</span>
                                <span className="font-bold text-xl text-gray-900 font-mono">₱{fmt(order.total_amount)}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── Right: Actions ── */}
                <div className="space-y-4">

                    {/* Total + Payment */}
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Order Total</p>
                        <p className="text-3xl font-bold text-gray-800 mb-2">₱{fmt(order.total_amount)}</p>
                        <PaymentBadge status={order.payment_status} />

                        {/* Payment update */}
                        {canAct && order.status !== 'Cancelled' && (
                            <div className="mt-4 border-t border-gray-100 pt-4">
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Update Payment</p>
                                <div className="flex gap-2">
                                    {['Unpaid', 'Partial', 'Paid'].map(p => (
                                        <button key={p} onClick={() => handlePayment(p)}
                                            disabled={paymentLoading || order.payment_status === p}
                                            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors disabled:opacity-40 ${order.payment_status === p
                                                    ? 'bg-mitra-gold text-mitra-brown'
                                                    : 'bg-gray-100 hover:bg-gray-200 text-gray-600'
                                                }`}>
                                            {p}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Status advance buttons */}
                    {canAct && nextStatuses.length > 0 && (
                        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Advance Status</p>
                            <div className="space-y-2">
                                {nextStatuses.map(ns => (
                                    <button key={ns}
                                        onClick={() => {
                                            if (ns === 'Cancelled') { setCancelDialog(true); return; }
                                            setPendingStatus(ns);  // Show confirm for ALL status changes
                                        }}
                                        disabled={statusLoading}
                                        className={`w-full py-2.5 text-sm font-bold rounded-xl transition-colors disabled:opacity-50 ${nextStatusColor(ns)}`}>
                                        {ns === 'Preparing' ? '⚠ ' : ''}
                                        Move to: {ns}
                                        {ns === 'Preparing' && (
                                            <span className="block text-xs font-normal opacity-80">Stock will be deducted</span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Edit items — Pending only */}
                    {canAct && order.can_edit_items && (
                        <Link to={`/orders/${order.id}/edit`}
                            className="block text-center py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 text-sm font-semibold rounded-xl transition-colors border border-blue-200">
                            ✏ Edit Items
                        </Link>
                    )}

                    {/* Schedule delivery */}
                    {order.status === 'Preparing' && canAct && (
                        <Link to={`/deliveries/create?order=${order.id}`}
                            className="block text-center py-2.5 bg-purple-50 hover:bg-purple-100 text-purple-700 text-sm font-semibold rounded-xl transition-colors border border-purple-200">
                            🚚 Schedule Delivery
                        </Link>
                    )}

                    {/* Back link */}
                    <Link to="/orders"
                        className="block text-center py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 text-sm font-semibold rounded-xl transition-colors">
                        ← Back to Orders
                    </Link>
                </div>
            </div>

            {/* Modals & Dialogs */}
            <EditNotesModal
                order={order}
                isOpen={notesModal}
                onClose={() => setNotesModal(false)}
                onSuccess={() => { refresh(); setNotesModal(false); }}
            />

            <ConfirmDialog
                isOpen={!!pendingStatus}
                onClose={() => setPendingStatus(null)}
                onConfirm={() => handleStatusAdvance(pendingStatus)}
                title={`Move to "${pendingStatus}"?`}
                message={
                    pendingStatus === 'Preparing'
                        ? `Moving Order #${order.id} to "Preparing" will immediately deduct all item quantities from warehouse inventory. This cannot be undone.`
                        : `Confirm: Move Order #${order.id} from "${order.status}" to "${pendingStatus}"?`
                }
                confirmLabel={pendingStatus === 'Preparing' ? 'Yes, Deduct Stock' : `Move to ${pendingStatus}`}
                confirmColor={pendingStatus === 'Cancelled' ? 'red' : pendingStatus === 'Preparing' ? 'gold' : 'blue'}
                loading={statusLoading}
            />

            {/* Confirm Cancel */}
            <ConfirmDialog
                isOpen={cancelDialog}
                onClose={() => setCancelDialog(false)}
                onConfirm={handleCancel}
                title="Cancel Order?"
                message={`Cancel Order #${order.id} for ${order.client_name}?${order.stock_deducted ? ' Note: Stock was already deducted. You will need to create a manual Stock In adjustment.' : ''}`}
                confirmLabel="Cancel Order"
                confirmColor="red"
            />
        </div>
    );
}