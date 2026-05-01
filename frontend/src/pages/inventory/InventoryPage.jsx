// src/pages/inventory/InventoryPage.jsx

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import FilterBar from '../../components/ui/FilterBar';

const fmt = (n) => Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 });

// ── Expandable text for long descriptions ─────────────────

function ExpandableText({ text, maxLength = 60 }) {
    const [expanded, setExpanded] = useState(false);
    if (!text || text.length <= maxLength) return <span className="text-xs text-gray-500">{text || '—'}</span>;
    return (
        <span>
            {expanded ? <span className="text-xs text-gray-500">{text}</span> : <span className="text-xs text-gray-500">{text.slice(0, maxLength)}...</span>}
            <button
                type="button"
                onClick={() => setExpanded(e => !e)}
                className="ml-1 text-blue-500 hover:text-blue-700 font-semibold text-xs"
            >
                {expanded ? 'See less' : 'See more'}
            </button>
        </span>
    );
}

// ── Material Image ────────────────────────────────────────

function MatImage({ url, name }) {
    if (url) {
        return (
            <img src={url} alt={name}
                className="w-full h-28 object-cover"
                onError={e => { e.target.style.display = 'none'; }}
            />
        );
    }
    return (
        <div className="w-full h-28 bg-gradient-to-br from-gray-100 to-gray-50 flex items-center justify-center">
            <span className="text-3xl">📦</span>
        </div>
    );
}

// ── Stock Card ────────────────────────────────────────────

function StockCard({ inv, canEdit, onAction }) {
    const borderColor =
        inv.is_out_of_stock ? 'border-red-300' :
            inv.is_low_stock ? 'border-yellow-300' : 'border-gray-200';

    const stockColor =
        inv.is_out_of_stock ? 'text-red-600' :
            inv.is_low_stock ? 'text-yellow-600' : 'text-gray-800';

    return (
        <div className={`bg-white rounded-xl border ${borderColor} shadow-sm overflow-hidden hover:shadow-md transition-all duration-200 flex flex-col`}>
            {/* Image */}
            <div className="relative">
                <MatImage url={inv.image_url} name={inv.material_name} />

                {/* Stock status badge overlay */}
                <div className="absolute top-2 right-2">
                    {inv.is_out_of_stock
                        ? <Badge color="red">Out</Badge>
                        : inv.is_low_stock
                            ? <Badge color="yellow">Low</Badge>
                            : <Badge color="green">OK</Badge>
                    }
                </div>
            </div>

            {/* Content */}
            <div className="p-3 flex flex-col flex-1">
                <p className="font-bold text-gray-800 text-sm leading-tight mb-0.5 line-clamp-2">
                    {inv.material_name}
                </p>
                {inv.material_sku && (
                    <p className="text-xs text-gray-400 font-mono mb-1">{inv.material_sku}</p>
                )}
                <p className="text-xs text-gray-500 mb-2">{inv.category_name}</p>

                {/* Description */}
                {inv.material_description && (
                    <div className="mb-3">
                        <ExpandableText text={inv.material_description} maxLength={60} />
                    </div>
                )}

                {/* Big stock number */}
                <div className="text-center py-2 mb-3 bg-gray-50 rounded-lg">
                    <span className={`text-3xl font-bold ${stockColor}`}>
                        {inv.quantity}
                    </span>
                    <span className="text-sm text-gray-400 ml-1">{inv.material_unit}</span>
                    <p className="text-xs text-gray-400 mt-0.5">
                        Reorder at: {inv.reorder_level}
                    </p>
                </div>

                {/* Actions */}
                {canEdit && (
                    <div className="flex gap-1.5 mt-auto">
                        <button onClick={() => onAction('in', inv)}
                            className="flex-1 py-1.5 text-xs font-semibold text-green-700 bg-green-50 hover:bg-green-100 rounded-lg transition-colors">
                            + In
                        </button>
                        <button onClick={() => onAction('out', inv)}
                            className="flex-1 py-1.5 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors">
                            − Out
                        </button>
                        <button onClick={() => onAction('adjustment', inv)}
                            className="flex-1 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors">
                            Adj
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

// ── Stock Action Modal Form ───────────────────────────────

function StockActionForm({ type, inv, onClose, onSuccess }) {
    const [quantity, setQuantity] = useState('');
    const [newQuantity, setNewQuantity] = useState('');
    const [refType, setRefType] = useState(type === 'in' ? 'MANUAL' : 'MANUAL');
    const [refId, setRefId] = useState('');
    const [remarks, setRemarks] = useState('');
    const [reason, setReason] = useState('Physical recount');
    const [loading, setLoading] = useState(false);

    // Fetch all materials for the dropdown (when no inv is preselected)
    const { data: matsData } = useQuery({
        queryKey: ['materials-all'],
        queryFn: () => api.get('/materials/').then(r => r.data?.results || r.data || []),
        enabled: !inv,
    });
    const [selectedMaterial, setSelectedMaterial] = useState(inv?.material || '');

    const materialId = inv ? inv.material : selectedMaterial;
    const currentQty = inv ? inv.quantity : null;

    const titles = { in: 'Record Stock In', out: 'Record Stock Out', adjustment: 'Stock Adjustment' };
    const headerColors = {
        in: 'bg-green-700',
        out: 'bg-red-700',
        adjustment: 'bg-blue-700',
    };
    const inRefTypes = [
        { value: 'PROCUREMENT', label: 'Procurement / Supplier Delivery' },
        { value: 'RETURN', label: 'Return / Reversal' },
        { value: 'INITIAL', label: 'Initial Stock Entry' },
        { value: 'MANUAL', label: 'Other / Manual Entry' },
    ];
    const outRefTypes = [
        { value: 'SALES_ORDER', label: 'Sales Order' },
        { value: 'ARCH_REQUEST', label: 'Architecture Request' },
        { value: 'MANUAL', label: 'Other / Manual Issue' },
    ];
    const adjReasons = [
        'Physical recount', 'Spoilage / Damage',
        'Data entry correction', 'Theft / Loss', 'Other'
    ];

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!materialId) { toast.error('Please select a material.'); return; }

        setLoading(true);
        try {
            let endpoint, payload;

            if (type === 'adjustment') {
                endpoint = '/inventory/adjustment/';
                payload = { material: materialId, new_quantity: Number(newQuantity), reason, remarks };
            } else if (type === 'in') {
                endpoint = '/inventory/stock-in/';
                payload = { material: materialId, quantity: Number(quantity), reference_type: refType, reference_id: refId || undefined, remarks };
            } else {
                endpoint = '/inventory/stock-out/';
                payload = { material: materialId, quantity: Number(quantity), reference_type: refType, reference_id: refId || undefined, remarks };
            }

            const res = await api.post(endpoint, payload);
            toast.success(res.data.message || 'Stock updated successfully.');
            onSuccess();
        } catch (err) {
            const msg = err.response?.data?.error || err.response?.data?.detail || 'Failed to update stock.';
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">

            {/* Header */}
            <div className={`${headerColors[type]} text-white rounded-xl p-4 mb-4 -mt-1 -mx-1`}>
                <p className="font-bold text-sm">{titles[type]}</p>
                {inv && (
                    <p className="text-xs opacity-80 mt-0.5">
                        {inv.material_name} — Current: {inv.quantity} {inv.material_unit}
                    </p>
                )}
            </div>

            {/* Material selector (only when no inv is pre-selected) */}
            {!inv && (
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Material <span className="text-red-500">*</span>
                    </label>
                    <select className="form-input" value={selectedMaterial}
                        onChange={e => setSelectedMaterial(e.target.value)} required>
                        <option value="">— Select Material —</option>
                        {(matsData || []).map(m => (
                            <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>
                        ))}
                    </select>
                </div>
            )}

            {/* Quantity or New Quantity */}
            {type === 'adjustment' ? (
                <>
                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                            Actual Count (Correct Quantity) <span className="text-red-500">*</span>
                        </label>
                        <input type="number" min="0" className="form-input text-lg font-bold"
                            value={newQuantity} onChange={e => setNewQuantity(e.target.value)}
                            required placeholder="Enter what you physically counted" />
                        {currentQty !== null && newQuantity !== '' && (
                            <p className={`text-xs mt-1.5 font-semibold ${Number(newQuantity) > currentQty ? 'text-green-600' :
                                Number(newQuantity) < currentQty ? 'text-red-600' : 'text-gray-500'
                                }`}>
                                Change: {Number(newQuantity) >= currentQty ? '+' : ''}
                                {Number(newQuantity) - currentQty} {inv?.material_unit || 'units'}
                            </p>
                        )}
                        <p className="text-xs text-gray-400 mt-1">
                            Enter what you physically counted. System will calculate the difference.
                        </p>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Reason</label>
                        <select className="form-input" value={reason} onChange={e => setReason(e.target.value)}>
                            {adjReasons.map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                    </div>
                </>
            ) : (
                <>
                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                            Quantity {type === 'in' ? 'Received' : 'to Issue'} <span className="text-red-500">*</span>
                        </label>
                        <input type="number" min="1" className="form-input text-lg font-bold"
                            value={quantity} onChange={e => setQuantity(e.target.value)}
                            required placeholder="e.g. 50" />
                        {currentQty !== null && quantity && type === 'out' && (
                            <p className={`text-xs mt-1.5 font-semibold ${Number(quantity) > currentQty ? 'text-red-600' : 'text-gray-500'
                                }`}>
                                Remaining after: {currentQty - Number(quantity)} {inv?.material_unit}
                                {Number(quantity) > currentQty && ' ⚠ Exceeds available stock!'}
                            </p>
                        )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Reference Type</label>
                            <select className="form-input" value={refType} onChange={e => setRefType(e.target.value)}>
                                {(type === 'in' ? inRefTypes : outRefTypes).map(r => (
                                    <option key={r.value} value={r.value}>{r.label}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Reference ID</label>
                            <input type="number" className="form-input" value={refId}
                                onChange={e => setRefId(e.target.value)} placeholder="Optional" />
                        </div>
                    </div>
                </>
            )}

            {/* Remarks */}
            <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Remarks</label>
                <textarea className="form-input" rows={2} value={remarks}
                    onChange={e => setRemarks(e.target.value)}
                    placeholder="Optional notes..." />
            </div>

            {/* Buttons */}
            <div className="flex gap-3 pt-2">
                <button type="submit" disabled={loading}
                    className={`px-6 py-2.5 text-white font-bold text-sm rounded-lg transition-all disabled:opacity-50 ${type === 'in' ? 'bg-green-600 hover:bg-green-700' :
                        type === 'out' ? 'bg-red-600 hover:bg-red-700' :
                            'bg-blue-600 hover:bg-blue-700'
                        }`}>
                    {loading ? 'Saving...' : titles[type]}
                </button>
                <button type="button" onClick={onClose}
                    className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-lg transition-colors">
                    Cancel
                </button>
            </div>
        </form>
    );
}

// ── Main Inventory Page ───────────────────────────────────

export default function InventoryPage() {
    const isRole = useAuthStore((s) => s.isRole);
    const canEdit = isRole('Admin', 'Warehouse');
    const showValue = isRole('Admin', 'Warehouse');
    const qc = useQueryClient();

    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');
    const [modal, setModal] = useState(null); // 'in' | 'out' | 'adjustment'
    const [selectedInv, setSelectedInv] = useState(null);

    const { data, isLoading } = useQuery({
        queryKey: ['inventory', search, statusFilter, categoryFilter],
        queryFn: () => api.get('/inventory/', {
            params: {
                search: search || undefined,
                status: statusFilter || undefined,
                category: categoryFilter || undefined,
            }
        }).then(r => r.data),
    });

    const { data: categoriesData } = useQuery({
        queryKey: ['categories'],
        queryFn: () => api.get('/categories/').then(r => r.data?.results || r.data || []),
    });

    // The inventory endpoint returns both a results array and a summary object
    const rawData = data?.results || data;
    const inventoryList = Array.isArray(rawData) ? rawData : [];
    const summary = data?.summary || {};
    const categories = categoriesData || [];

    const openAction = (type, inv = null) => {
        setSelectedInv(inv);
        setModal(type);
    };
    const closeModal = () => { setModal(null); setSelectedInv(null); };
    const handleSuccess = () => {
        qc.invalidateQueries(['inventory']);
        qc.invalidateQueries(['materials']);
        closeModal();
    };

    return (
        <div className="space-y-5">

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Stock Overview</h2>
                    <p className="text-sm text-gray-500 mt-0.5">Current inventory levels</p>
                </div>
                {canEdit && (
                    <div className="flex flex-wrap gap-2">
                        <button onClick={() => openAction('adjustment')}
                            className="px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-sm font-semibold rounded-lg transition-colors">
                            ⚖️ Adjust
                        </button>
                        <button onClick={() => openAction('out')}
                            className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-sm font-semibold rounded-lg transition-colors">
                            − Stock Out
                        </button>
                        <button onClick={() => openAction('in')}
                            className="px-4 py-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm rounded-lg transition-colors shadow-sm">
                            + Stock In
                        </button>
                    </div>
                )}
            </div>

            {/* Quick links */}
            <div className="flex flex-wrap gap-2">
                <Link to="/inventory/history"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-50 shadow-sm">
                    📜 Transaction History
                </Link>
                <Link to="/materials"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-50 shadow-sm">
                    📦 Materials Catalog
                </Link>
            </div>

            {/* Alert banners */}
            {summary.out_of_stock > 0 && (
                <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                    <span className="text-red-500 flex-shrink-0">⚠️</span>
                    <p className="text-sm font-semibold text-red-800 flex-1">
                        {summary.out_of_stock} material{summary.out_of_stock !== 1 ? 's' : ''} out of stock
                    </p>
                    <button onClick={() => setStatusFilter('out')}
                        className="text-xs text-red-600 underline hover:no-underline flex-shrink-0">
                        View
                    </button>
                </div>
            )}
            {summary.low_stock > 0 && (
                <div className="flex items-center gap-3 bg-yellow-50 border border-yellow-200 rounded-xl px-4 py-3">
                    <span className="text-yellow-500 flex-shrink-0">ℹ️</span>
                    <p className="text-sm font-semibold text-yellow-800 flex-1">
                        {summary.low_stock} material{summary.low_stock !== 1 ? 's' : ''} below reorder level
                    </p>
                    <button onClick={() => setStatusFilter('low')}
                        className="text-xs text-yellow-700 underline hover:no-underline flex-shrink-0">
                        View
                    </button>
                </div>
            )}

            {/* Summary cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <SummaryCard label="Total Materials" value={summary.total_materials ?? '—'} />
                <SummaryCard label="Out of Stock" value={summary.out_of_stock ?? '—'} color="red" />
                <SummaryCard label="Low Stock" value={summary.low_stock ?? '—'} color="yellow" />
                {showValue && (
                    <SummaryCard
                        label="Total Stock Value"
                        value={summary.total_stock_value != null
                            ? `₱${Number(summary.total_stock_value).toLocaleString('en-PH', { maximumFractionDigits: 0 })}`
                            : '—'
                        }
                        color="green"
                    />
                )}
            </div>

            {/* Filters */}
            <FilterBar
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search name or SKU..."
                filters={[
                    {
                        value: statusFilter,
                        onChange: setStatusFilter,
                        placeholder: 'All Statuses',
                        options: [
                            { value: 'out', label: 'Out of Stock' },
                            { value: 'low', label: 'Low Stock' },
                            { value: 'ok',  label: 'In Stock (OK)' },
                        ],
                    },
                    {
                        value: categoryFilter,
                        onChange: setCategoryFilter,
                        placeholder: 'All Categories',
                        options: categories.map(c => ({ value: String(c.id), label: c.category_name })),
                    },
                ]}
                onClear={() => { setSearch(''); setStatusFilter(''); setCategoryFilter(''); }}
            />

            {/* Inventory grid */}
            {isLoading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                    {[...Array(10)].map((_, i) => <SkeletonCard key={i} />)}
                </div>
            ) : inventoryList.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                    <EmptyState icon="📊" title="No inventory records" description="No stock records match your filters." />
                </div>
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                    {inventoryList.map((inv) => (
                        <StockCard
                            key={inv.id}
                            inv={inv}
                            canEdit={canEdit}
                            onAction={openAction}
                        />
                    ))}
                </div>
            )}

            {/* Stock action modal */}
            <Modal
                isOpen={!!modal}
                onClose={closeModal}
                title={modal === 'in' ? 'Stock In' : modal === 'out' ? 'Stock Out' : 'Stock Adjustment'}
                size="sm"
            >
                {modal && (
                    <StockActionForm
                        type={modal}
                        inv={selectedInv}
                        onClose={closeModal}
                        onSuccess={handleSuccess}
                    />
                )}
            </Modal>
        </div>
    );
}

// ── Sub-components ────────────────────────────────────────

function SummaryCard({ label, value, color = 'default' }) {
    const colors = {
        default: 'text-gray-800',
        red: 'text-red-600',
        yellow: 'text-yellow-600',
        green: 'text-green-700',
    };
    return (
        <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm text-center">
            <p className={`text-2xl font-bold ${colors[color]}`}>{value}</p>
            <p className="text-xs text-gray-500 mt-1">{label}</p>
        </div>
    );
}

function SkeletonCard() {
    return (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden animate-pulse">
            <div className="h-28 bg-gray-200" />
            <div className="p-3 space-y-2">
                <div className="h-3 bg-gray-200 rounded w-3/4" />
                <div className="h-3 bg-gray-100 rounded w-1/2" />
                <div className="h-8 bg-gray-100 rounded" />
            </div>
        </div>
    );
}