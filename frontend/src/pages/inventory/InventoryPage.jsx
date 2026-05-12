import { useState } from 'react';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { format } from 'date-fns';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import FilterBar from '../../components/ui/FilterBar';
import EmptyState from '../../components/ui/EmptyState';

const fmt = (n) => Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 });

const getDerivedStockStatus = (inv) => inv?.is_out_of_stock
    ? 'out_of_stock'
    : inv?.is_low_stock
        ? 'low_stock'
        : 'in_stock';

// ── Stock Detail Popup ─────────────────────────────────────

function StockDetailModal({ inv, isOpen, onClose, canEdit, onStockIn, onStockOut }) {
    const { data: recentTxns } = useQuery({
        queryKey: ['txn-recent', inv?.material],
        queryFn: () => api.get('/inventory/transactions/', {
            params: { material: inv?.material, limit: 8 }
        }).then(r => {
            const all = r.data?.results || r.data || [];
            return all.slice(0, 8);
        }),
        enabled: isOpen && !!inv,
    });

    if (!inv) return null;

    const stockStatus = getDerivedStockStatus(inv);
    const stockColor =
        stockStatus === 'out_of_stock' ? 'text-red-600 bg-red-50' :
            stockStatus === 'low_stock' ? 'text-yellow-700 bg-yellow-50' :
                'text-green-700 bg-green-50';

    const TXN_COLORS = {
        IN: 'text-green-600 bg-green-50',
        OUT: 'text-red-600 bg-red-50',
        ADJUSTMENT: 'text-blue-600 bg-blue-50',
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Stock Details" size="lg">
            <div className="space-y-5">
                {/* Material info */}
                <div className="flex items-start gap-4">
                    {inv.image_url ? (
                        <img src={inv.image_url} alt={inv.material_name}
                            className="w-20 h-20 object-cover rounded-xl border border-gray-200 flex-shrink-0" />
                    ) : (
                        <div className="w-20 h-20 bg-gray-100 rounded-xl flex items-center justify-center flex-shrink-0 text-3xl">📦</div>
                    )}
                    <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-gray-800 text-lg leading-snug">{inv.material_name}</h3>
                        {inv.sku && <p className="text-xs font-mono text-gray-400 mt-0.5">{inv.sku}</p>}
                        <p className="text-xs text-gray-500 mt-1">{inv.category_name}</p>
                        {inv.supplier_name && <p className="text-xs text-gray-500 mt-0.5">{inv.supplier_name}</p>}
                        {inv.material_description && (
                            <p className="text-xs text-gray-500 mt-2 leading-relaxed line-clamp-3">{inv.material_description}</p>
                        )}
                    </div>
                </div>

                {/* Stock metrics */}
                <div className="grid grid-cols-3 gap-3">
                    <div className={`text-center px-4 py-3 rounded-xl ${stockColor}`}>
                        <p className="text-xs font-semibold uppercase tracking-wide opacity-70 mb-1">Current Stock</p>
                        <p className="text-3xl font-bold">{inv.quantity}</p>
                        <p className="text-xs opacity-70">{inv.unit}</p>
                    </div>
                    <div className="text-center px-4 py-3 bg-gray-50 rounded-xl">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Reorder At</p>
                        <p className="text-2xl font-bold text-gray-700">{inv.reorder_level}</p>
                        <p className="text-xs text-gray-400">{inv.unit}</p>
                    </div>
                    <div className="text-center px-4 py-3 bg-gray-50 rounded-xl">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Status</p>
                        <p className={`text-sm font-bold mt-1 ${stockStatus === 'out_of_stock' ? 'text-red-600' :
                            stockStatus === 'low_stock' ? 'text-yellow-700' : 'text-green-700'
                            }`}>
                            {stockStatus === 'out_of_stock' ? 'Out of Stock' :
                                stockStatus === 'low_stock' ? 'Low Stock' : 'In Stock'}
                        </p>
                    </div>
                </div>

                {/* Pricing (for Admin/Warehouse only — these come from inv if serializer includes them) */}
                {(inv.selling_price != null) && (
                    <div className="grid grid-cols-3 gap-3 text-center text-sm">
                        <div className="px-3 py-2 bg-blue-50 rounded-xl">
                            <p className="text-xs text-blue-500 font-semibold">Cost Price</p>
                            <p className="font-bold text-blue-700 mt-0.5">₱{fmt(inv.current_cost || 0)}</p>
                        </div>
                        <div className="px-3 py-2 bg-green-50 rounded-xl">
                            <p className="text-xs text-green-500 font-semibold">Selling Price</p>
                            <p className="font-bold text-green-700 mt-0.5">₱{fmt(inv.selling_price || 0)}</p>
                        </div>
                        <div className="px-3 py-2 bg-amber-50 rounded-xl">
                            <p className="text-xs text-amber-500 font-semibold">Stock Value</p>
                            <p className="font-bold text-amber-700 mt-0.5">₱{fmt(inv.stock_value || 0)}</p>
                        </div>
                    </div>
                )}

                {/* Quick actions */}
                {canEdit && (
                    <div className="flex gap-3">
                        <button onClick={() => { onClose(); onStockIn(inv.material); }}
                            className="flex-1 py-2.5 bg-green-600 hover:bg-green-700 text-white text-sm font-bold rounded-xl transition-colors">
                            + Stock In
                        </button>
                        <button onClick={() => { onClose(); onStockOut(inv.material); }}
                            className="flex-1 py-2.5 bg-red-500 hover:bg-red-600 text-white text-sm font-bold rounded-xl transition-colors">
                            − Stock Out
                        </button>
                    </div>
                )}

                {/* Recent transactions */}
                <div>
                    <h4 className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-3">Recent Transactions</h4>
                    {!recentTxns?.length ? (
                        <p className="text-xs text-gray-400 text-center py-4">No transactions yet.</p>
                    ) : (
                        <div className="space-y-1.5 max-h-52 overflow-y-auto">
                            {recentTxns.map(txn => (
                                <div key={txn.id} className="flex items-center gap-3 px-3 py-2 bg-gray-50 rounded-lg text-xs">
                                    <span className={`px-2 py-0.5 rounded font-bold text-xs ${TXN_COLORS[txn.transaction_type] || 'bg-gray-100 text-gray-600'}`}>
                                        {txn.transaction_type}
                                    </span>
                                    <span className={`font-mono font-bold ${txn.transaction_type === 'IN' ? 'text-green-600' : txn.transaction_type === 'OUT' ? 'text-red-600' : 'text-blue-600'}`}>
                                        {txn.transaction_type === 'IN' ? '+' : txn.transaction_type === 'OUT' ? '-' : '±'}{txn.quantity}
                                    </span>
                                    <span className="text-gray-400 flex-1 truncate">{txn.remarks || '—'}</span>
                                    <span className="text-gray-400 flex-shrink-0">
                                        {txn.transaction_date ? format(new Date(txn.transaction_date), 'MMM d') : ''}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </Modal>
    );
}

// ── Stock Action Form ──────────────────────────────────────

function StockActionForm({ type, preselectedMaterialId, materials, onClose, onSuccess }) {
    const [form, setForm] = useState({
        material: preselectedMaterialId || '',
        quantity: '',
        reference_type: type === 'in' ? 'MANUAL' : 'MANUAL',
        remarks: '',
    });
    const [loading, setLoading] = useState(false);
    const [newQty, setNewQty] = useState('');

    const isAdjustment = type === 'adjustment';
    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const endpoint =
                type === 'in' ? '/inventory/stock-in/' :
                    type === 'out' ? '/inventory/stock-out/' :
                        '/inventory/adjustment/';

            const payload = isAdjustment
                ? { material: form.material, new_quantity: Number(newQty), reason: form.reference_type, remarks: form.remarks }
                : { ...form, quantity: Number(form.quantity) };

            await api.post(endpoint, payload);

            toast.success(
                type === 'in' ? `+${form.quantity} units added.` :
                    type === 'out' ? `-${form.quantity} units deducted.` :
                        `Stock adjusted to ${newQty} units.`
            );
            onSuccess();
        } catch (err) {
            toast.error(err.response?.data?.error || err.response?.data?.non_field_errors?.[0] || 'Failed.');
        } finally {
            setLoading(false);
        }
    };

    const typeConfig = {
        in: { color: 'bg-green-700', title: 'Record Stock In', icon: '↓' },
        out: { color: 'bg-red-600', title: 'Record Stock Out', icon: '↑' },
        adjustment: { color: 'bg-blue-700', title: 'Stock Adjustment', icon: '↕' },
    };
    const tc = typeConfig[type];

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className="px-4 py-3 rounded-xl text-white text-center font-bold text-sm" style={{ background: tc.color.replace('bg-', '') }}>
                {tc.icon} {tc.title}
            </div>

            <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Material <span className="text-red-500">*</span></label>
                <select className="form-input" value={form.material} onChange={e => set('material', e.target.value)} required>
                    <option value="">— Select Material —</option>
                    {materials.map(m => <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>)}
                </select>
            </div>

            {isAdjustment ? (
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Correct Quantity <span className="text-red-500">*</span></label>
                    <input type="number" min="0" className="form-input" value={newQty}
                        onChange={e => setNewQty(e.target.value)} required
                        placeholder="Enter the physically counted amount" />
                    <p className="text-xs text-gray-400 mt-1">System will calculate the difference automatically.</p>
                </div>
            ) : (
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Quantity <span className="text-red-500">*</span></label>
                    <input type="number" min="1" className="form-input" value={form.quantity}
                        onChange={e => set('quantity', e.target.value)} required />
                </div>
            )}

            <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Reference Type</label>
                <select className="form-input" value={form.reference_type} onChange={e => set('reference_type', e.target.value)}>
                    {isAdjustment ? (
                        <>
                            <option value="Physical recount">Physical Recount / Stocktake</option>
                            <option value="Spoilage / Damage">Spoilage or Damage</option>
                            <option value="Data entry correction">Data Entry Correction</option>
                            <option value="Theft / Loss">Theft or Loss</option>
                            <option value="Other">Other</option>
                        </>
                    ) : type === 'in' ? (
                        <>
                            <option value="PROCUREMENT">Procurement / Delivery</option>
                            <option value="RETURN">Return / Reversal</option>
                            <option value="INITIAL">Initial Stock</option>
                            <option value="MANUAL">Manual Entry</option>
                        </>
                    ) : (
                        <>
                            <option value="SALES_ORDER">Sales Order</option>
                            <option value="ARCH_REQUEST">Architecture Request</option>
                            <option value="MANUAL">Manual</option>
                        </>
                    )}
                </select>
            </div>

            <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Remarks</label>
                <textarea className="form-input" rows={2} value={form.remarks}
                    onChange={e => set('remarks', e.target.value)} placeholder="Optional notes..." />
            </div>

            <div className="flex gap-3 pt-2">
                <button type="submit" disabled={loading}
                    className={`flex-1 py-2.5 text-white font-bold text-sm rounded-xl transition-colors disabled:opacity-50 ${type === 'in' ? 'bg-green-600 hover:bg-green-700' :
                        type === 'out' ? 'bg-red-500 hover:bg-red-600' :
                            'bg-blue-600 hover:bg-blue-700'
                        }`}>
                    {loading ? 'Saving...' : 'Confirm'}
                </button>
                <button type="button" onClick={onClose}
                    className="flex-1 py-2.5 bg-gray-100 text-gray-700 font-semibold text-sm rounded-xl">
                    Cancel
                </button>
            </div>
        </form>
    );
}

// ── Stock Card ────────────────────────────────────────────

function StockCard({ inv, canEdit, onClick }) {
    const statusConfig = {
        out_of_stock: { border: 'border-red-300', bg: 'bg-white', textColor: 'text-red-600', badge: 'bg-red-100 text-red-700', barColor: 'bg-red-400', label: 'Out of Stock' },
        low_stock:    { border: 'border-yellow-300', bg: 'bg-white', textColor: 'text-yellow-600', badge: 'bg-yellow-100 text-yellow-700', barColor: 'bg-yellow-400', label: 'Low Stock' },
        in_stock:     { border: 'border-green-200', bg: 'bg-white', textColor: 'text-green-700', badge: 'bg-green-100 text-green-700', barColor: 'bg-green-400', label: 'In Stock' },
        untracked:    { border: 'border-gray-200', bg: 'bg-white', textColor: 'text-gray-500', badge: 'bg-gray-100 text-gray-500', barColor: 'bg-gray-300', label: 'Untracked' },
    };
    const stockStatus = getDerivedStockStatus(inv);
    const sc = statusConfig[stockStatus] || statusConfig.untracked;

    // Stock bar fill: how full relative to reorder level * 3 as a rough "full" ceiling
    const ceiling = Math.max(inv.reorder_level * 1, inv.quantity, 1);
    const barPct = Math.min(100, Math.round((inv.quantity / ceiling) * 100));

    return (
        <div
            onClick={onClick}
            className={`${sc.bg} rounded-xl border ${sc.border} shadow-sm overflow-hidden cursor-pointer hover:shadow-lg hover:scale-[1.01] hover:-translate-y-0.5 transition-all duration-150 group flex flex-col`}
        >
            {/* Image */}
            <div className="relative">
                {inv.image_url ? (
                    <img src={inv.image_url} alt={inv.material_name}
                        className="w-full h-40 object-cover"
                        onError={e => { e.target.style.display = 'none'; }}
                    />
                ) : (
                    <div className="w-full h-40 bg-gradient-to-br from-gray-50 to-gray-100 flex flex-col items-center justify-center gap-1">
                        <span className="text-4xl opacity-40">📦</span>
                        <span className="text-[10px] text-gray-400 font-medium">No image</span>
                    </div>
                )}

                {/* Status badge */}
                <span className={`absolute top-2 right-2 px-2 py-1 rounded-lg text-xs font-bold shadow-sm ${sc.badge}`}>
                    {sc.label}
                </span>

                {/* Category pill bottom-left */}
                {inv.category_name && (
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-black/40 text-white backdrop-blur-sm">
                        {inv.category_name}
                    </span>
                )}
            </div>

            {/* Body */}
            <div className="flex flex-col flex-1 px-3 pt-2.5 pb-3 gap-2">

                {/* Name */}
                <h3
                    className="font-bold text-gray-800 text-sm leading-snug group-hover:text-mitra-brown transition-colors"
                    style={{
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        minHeight: '2.8em',
                    }}
                >
                    {inv.material_name}
                </h3>

                {/* SKU */}
                {inv.sku && (
                    <p className="text-[11px] text-gray-400 font-mono -mt-1 truncate">{inv.sku}</p>
                )}

                {/* Supplier */}
                {inv.supplier_name && (
                    <div className="flex items-center gap-1.5">
                        {/* <svg className="w-3 h-3 text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                        </svg> */}
                        <span className="text-[11px] text-gray-500 truncate">{inv.supplier_name}</span>
                    </div>
                )}

                {/* Divider */}
                <div className="border-t border-gray-100 mt-0.5" />

                {/* Stock quantity row */}
                <div className="flex items-end justify-between">
                    <div>
                        <p className="text-[10px] text-gray-400 uppercase tracking-wide font-semibold mb-0.5">Stock</p>
                        <div className="flex items-baseline gap-1">
                            <span className={`text-2xl font-bold leading-none ${sc.textColor}`}>{inv.quantity}</span>
                            <span className="text-xs text-gray-400">{inv.unit}</span>
                        </div>
                    </div>
                    <div className="text-right">
                        <p className="text-[10px] text-gray-400 uppercase tracking-wide font-semibold mb-0.5">Reorder at</p>
                        <p className="text-sm font-bold text-gray-500">{inv.reorder_level} <span className="text-xs font-normal text-gray-400">{inv.unit}</span></p>
                    </div>
                </div>

                {/* Stock level bar */}
                <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
                    <div
                        className={`h-full rounded-full transition-all duration-500 ${sc.barColor}`}
                        style={{ width: `${barPct}%` }}
                    />
                </div>

                {/* Selling price + cost */}
                {(inv.selling_price != null || inv.current_cost != null) && (
                    <div className="flex items-center justify-between pt-0.5">
                        {inv.current_cost != null && (
                            <div>
                                <p className="text-[10px] text-gray-400 uppercase tracking-wide font-semibold">Cost</p>
                                <p className="text-xs font-semibold text-gray-600">₱{fmt(inv.current_cost)}</p>
                            </div>
                        )}
                        {inv.selling_price != null && (
                            <div className="text-right">
                                <p className="text-[10px] text-gray-400 uppercase tracking-wide font-semibold">Price</p>
                                <p className="text-xs font-semibold text-gray-700">₱{fmt(inv.selling_price)}</p>
                            </div>
                        )}
                    </div>
                )}

            </div>
        </div>
    );
}

// ── Main Page ─────────────────────────────────────────────

export default function InventoryPage() {
    const isRole = useAuthStore(s => s.isRole);
    const canEdit = isRole('Admin', 'Warehouse');
    const qc = useQueryClient();

    const [search, setSearch] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [modal, setModal] = useState(null);     // 'in' | 'out' | 'adjustment'
    const [preselectedMat, setPreselectedMat] = useState(null);
    const [detailInv, setDetailInv] = useState(null);     // clicked card

    const { data: inventoryData, isLoading } = useQuery({
        queryKey: ['inventory', search, categoryFilter, statusFilter],
        queryFn: () => api.get('/inventory/', {
            params: {
                search: search || undefined,
                category: categoryFilter || undefined,
                status: statusFilter || undefined,
            }
        }).then(r => r.data?.results || r.data || []),
        placeholderData: keepPreviousData,
    });

    const { data: categoriesData } = useQuery({
        queryKey: ['categories'],
        queryFn: () => api.get('/categories/').then(r => r.data?.results || r.data || []),
    });

    const { data: materialsData } = useQuery({
        queryKey: ['materials-active'],
        queryFn: () => api.get('/materials/?active=true').then(r => r.data?.results || r.data || []),
    });

    const inventory = inventoryData || [];
    const categories = categoriesData || [];
    const materials = materialsData || [];

    const summary = {
        total: inventory.length,
        out: inventory.filter(i => getDerivedStockStatus(i) === 'out_of_stock').length,
        low: inventory.filter(i => getDerivedStockStatus(i) === 'low_stock').length,
        ok: inventory.filter(i => getDerivedStockStatus(i) === 'in_stock').length,
    };

    const openStockAction = (type, materialId = null) => {
        setPreselectedMat(materialId);
        setModal(type);
    };

    const closeModal = () => { setModal(null); setPreselectedMat(null); };

    const handleActionSuccess = () => {
        qc.invalidateQueries(['inventory']);
        qc.invalidateQueries(['txn-recent']);
        closeModal();
    };

    return (
        <div className="space-y-5">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Stock Levels</h2>
                    <p className="text-sm text-gray-500 mt-0.5">{inventory.length} material{inventory.length !== 1 ? 's' : ''} tracked</p>
                </div>
                {canEdit && (
                    <div className="flex gap-2">
                        <button onClick={() => openStockAction('adjustment')}
                            className="px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100">
                            ↕ Adjust
                        </button>
                        <button onClick={() => openStockAction('out')}
                            className="px-3 py-2 text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100">
                            − Stock Out
                        </button>
                        <button onClick={() => openStockAction('in')}
                            className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-mitra-brown bg-mitra-gold hover:bg-mitra-gold-dark rounded-lg">
                            ↓ Stock In
                        </button>
                    </div>
                )}
            </div>

            {/* Alert banners */}
            {/* {summary.out > 0 && (
                <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl px-5 py-3.5">
                    <svg className="w-5 h-5 text-red-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <p className="text-sm font-semibold text-red-800">
                        {summary.out} material{summary.out !== 1 ? 's' : ''} out of stock —{' '}
                        <button onClick={() => setStatusFilter('out')} className="underline hover:no-underline">view</button>
                    </p>
                </div>
            )}
            {summary.low > 0 && (
                <div className="flex items-center gap-3 bg-yellow-50 border border-yellow-200 rounded-xl px-5 py-3.5">
                    <svg className="w-5 h-5 text-yellow-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p className="text-sm font-semibold text-yellow-800">
                        {summary.low} material{summary.low !== 1 ? 's' : ''} below reorder level —{' '}
                        <button onClick={() => setStatusFilter('low')} className="underline hover:no-underline">view</button>
                    </p>
                </div>
            )} */}

            {/* Summary cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                    { label: 'Total Materials', value: summary.total, color: 'text-gray-800', filter: '' },
                    { label: 'Out of Stock', value: summary.out, color: 'text-red-600', filter: 'out' },
                    { label: 'Low Stock', value: summary.low, color: 'text-yellow-600', filter: 'low' },
                    { label: 'In Stock', value: summary.ok, color: 'text-green-600', filter: 'ok' },
                ].map(stat => (
                    <button key={stat.label} onClick={() => setStatusFilter(stat.filter)}
                        className={`bg-white rounded-xl p-4 border text-center hover:shadow-md transition-all ${statusFilter === stat.filter ? 'border-mitra-gold shadow-md' : 'border-gray-100 shadow-sm'
                            }`}>
                        <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
                        <p className="text-xs text-gray-500 mt-1">{stat.label}</p>
                    </button>
                ))}
            </div>

            {/* Filter bar */}
            <FilterBar
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search material name or SKU..."
                filters={[
                    {
                        value: categoryFilter, onChange: setCategoryFilter,
                        placeholder: 'All Categories',
                        options: categories.map(c => ({ value: String(c.id), label: c.category_name })),
                    },
                    {
                        value: statusFilter, onChange: setStatusFilter,
                        placeholder: 'All Statuses',
                        options: [
                            { value: 'out', label: 'Out of Stock' },
                            { value: 'low', label: 'Low Stock' },
                            { value: 'ok', label: 'In Stock' },
                        ],
                    },
                ]}
                onClear={() => { setSearch(''); setCategoryFilter(''); setStatusFilter(''); }}
            />

            {/* Grid — clicking a card opens popup */}
            {isLoading && inventory.length === 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {[...Array(8)].map((_, i) => (
                        <div key={i} className="bg-white rounded-xl border border-gray-200 animate-pulse h-44">
                            <div className="h-full bg-gray-100 rounded-xl" />
                        </div>
                    ))}
                </div>
            ) : inventory.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                    <EmptyState icon="📦" title="No inventory records"
                        description={search || categoryFilter || statusFilter
                            ? 'Try adjusting your filters.'
                            : 'Add materials and record stock to get started.'}
                        action={canEdit && (
                            <button onClick={() => openStockAction('in')}
                                className="px-4 py-2 bg-mitra-gold text-mitra-brown text-sm font-semibold rounded-lg">
                                Record First Stock In
                            </button>
                        )}
                    />
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {inventory.map(inv => (
                        <StockCard
                            key={inv.id}
                            inv={inv}
                            canEdit={canEdit}
                            onClick={() => setDetailInv(inv)}
                        />
                    ))}
                </div>
            )}

            {/* Stock action modals */}
            {['in', 'out', 'adjustment'].map(type => (
                <Modal key={type} isOpen={modal === type} onClose={closeModal}
                    title={type === 'in' ? 'Record Stock In' : type === 'out' ? 'Record Stock Out' : 'Stock Adjustment'}
                    size="sm">
                    <StockActionForm
                        type={type}
                        preselectedMaterialId={preselectedMat}
                        materials={materials}
                        onClose={closeModal}
                        onSuccess={handleActionSuccess}
                    />
                </Modal>
            ))}

            {/* Stock detail popup (card click) */}
            <StockDetailModal
                inv={detailInv}
                isOpen={!!detailInv}
                onClose={() => setDetailInv(null)}
                canEdit={canEdit}
                onStockIn={(matId) => openStockAction('in', matId)}
                onStockOut={(matId) => openStockAction('out', matId)}
            />
        </div>
    );
}