// src/pages/materials/MaterialsInventoryPage.jsx
// Combined Materials Catalog + Stock Levels page.
// One card shows material info AND live stock.
// One detail modal shows description, pricing, recent transactions, and stock actions.

import { useState, useRef, useEffect } from 'react';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { format } from 'date-fns';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import FilterBar from '../../components/ui/FilterBar';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmDialog from '../../components/ui/ConfirmDialog';

const fmt = (n) => Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 });

// ─────────────────────────────────────────────────────────
// IMAGE UPLOAD (used inside MaterialForm)
// ─────────────────────────────────────────────────────────

function ImageUpload({ currentUrl, onChange }) {
    const inputRef = useRef();
    const [preview, setPreview] = useState(currentUrl || null);

    const handleFile = (file) => {
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) { toast.error('Image must be under 5MB.'); return; }
        onChange(file);
        const reader = new FileReader();
        reader.onloadend = () => setPreview(reader.result);
        reader.readAsDataURL(file);
    };

    return (
        <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                Product Image
            </label>
            <div
                onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f?.type.startsWith('image/')) handleFile(f); }}
                onDragOver={e => e.preventDefault()}
                onClick={() => inputRef.current?.click()}
                className="border-2 border-dashed border-gray-300 rounded-xl overflow-hidden cursor-pointer hover:border-mitra-gold transition-colors group"
            >
                {preview ? (
                    <div className="relative">
                        <img src={preview} alt="Preview" className="w-full h-52 object-cover" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <span className="text-white text-sm font-semibold">Change Image</span>
                        </div>
                    </div>
                ) : (
                    <div className="h-52 flex flex-col items-center justify-center gap-3 text-gray-400 group-hover:text-mitra-gold transition-colors">
                        <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                            <path d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <div className="text-center">
                            <p className="text-sm font-medium">Click or drag image here</p>
                            <p className="text-xs text-gray-300 mt-0.5">PNG, JPG, WEBP up to 5MB</p>
                        </div>
                    </div>
                )}
            </div>
            <input ref={inputRef} type="file" accept="image/*" className="hidden"
                onChange={e => handleFile(e.target.files[0])} />
            {preview && (
                <button type="button"
                    onClick={e => { e.stopPropagation(); setPreview(null); onChange(null); }}
                    className="mt-2 text-xs text-red-500 hover:text-red-700 font-semibold">
                    ✕ Remove image
                </button>
            )}
        </div>
    );
}

// ─────────────────────────────────────────────────────────
// MATERIAL FORM (add / edit)
// ─────────────────────────────────────────────────────────

function MaterialForm({ material, categories, suppliers, units, onClose, onSuccess }) {
    const isEdit = !!material;

    const [form, setForm] = useState({
        sku:               material?.sku               ?? '',
        name:              material?.name              ?? '',
        description:       material?.description       ?? '',
        category:          material?.category          ?? '',
        supplier:          material?.supplier          ?? '',
        unit:              material?.unit              ?? 'bag',
        current_cost:      material?.current_cost      ?? '',
        selling_price:     material?.selling_price     ?? '',
        reorder_level:     material?.reorder_level     ?? 10,
        is_sales_inventory: material?.is_sales_inventory ?? true,
        is_active:         material?.is_active         ?? true,
        initial_stock:     0,
    });
    const [imageFile, setImageFile] = useState(null);
    const [loading,   setLoading]   = useState(false);
    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    // Re-populate when editing a different material
    useEffect(() => {
        if (material) {
            setForm({
                sku:               material.sku               ?? '',
                name:              material.name              ?? '',
                description:       material.description       ?? '',
                category:          material.category          ?? '',
                supplier:          material.supplier          ?? '',
                unit:              material.unit              ?? 'bag',
                current_cost:      material.current_cost      ?? '',
                selling_price:     material.selling_price     ?? '',
                reorder_level:     material.reorder_level     ?? 10,
                is_sales_inventory: material.is_sales_inventory ?? true,
                is_active:         material.is_active         ?? true,
                initial_stock:     0,
            });
        }
    }, [material]);

    const margin = form.current_cost && form.selling_price
        ? (((Number(form.selling_price) - Number(form.current_cost)) / Number(form.current_cost)) * 100).toFixed(1)
        : null;

    const allUnits = units.length > 0
        ? units.map(u => u.name)
        : ['bag', 'pcs', 'liters', 'kg', 'gallons', 'rolls', 'boxes', 'sets', 'drums', 'sheets', 'lengths'];

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const fd = new FormData();
            ['sku', 'name', 'description', 'unit', 'current_cost', 'selling_price', 'reorder_level'].forEach(k => {
                fd.append(k, form[k] ?? '');
            });
            fd.append('category',           form.category);
            fd.append('supplier',           form.supplier);
            fd.append('is_sales_inventory', form.is_sales_inventory ? 'true' : 'false');
            fd.append('is_active',          form.is_active          ? 'true' : 'false');
            if (!isEdit && form.initial_stock > 0) fd.append('initial_stock', form.initial_stock);
            if (imageFile) fd.append('image', imageFile);

            const cfg = { headers: { 'Content-Type': 'multipart/form-data' } };
            if (isEdit) {
                await api.patch(`/materials/${material.id}/`, fd, cfg);
                toast.success('Material updated.');
            } else {
                await api.post('/materials/', fd, cfg);
                toast.success(form.initial_stock > 0
                    ? `Material added with ${form.initial_stock} ${form.unit} starting stock.`
                    : 'Material added to catalog.');
            }
            onSuccess();
        } catch (err) {
            const errors = err.response?.data;
            if (errors && typeof errors === 'object') {
                Object.entries(errors).forEach(([k, v]) =>
                    toast.error(`${k === 'non_field_errors' ? '' : k + ': '}${Array.isArray(v) ? v[0] : v}`)
                );
            } else {
                toast.error('Failed to save material.');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-5">
            <ImageUpload currentUrl={material?.image_url} onChange={setImageFile} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Material Name <span className="text-red-500">*</span>
                    </label>
                    <input className="form-input" value={form.name}
                        onChange={e => set('name', e.target.value)} required
                        placeholder="e.g. Buildrite Waterproofing 20kg" />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">SKU</label>
                    <input className="form-input" value={form.sku}
                        onChange={e => set('sku', e.target.value)} placeholder="e.g. BW-001" />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Unit <span className="text-red-500">*</span>
                    </label>
                    <select className="form-input" value={form.unit}
                        onChange={e => set('unit', e.target.value)} required>
                        {allUnits.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Category <span className="text-red-500">*</span>
                    </label>
                    <select className="form-input" value={form.category}
                        onChange={e => set('category', e.target.value)} required>
                        <option value="">— Select Category —</option>
                        {categories.map(c => <option key={c.id} value={c.id}>{c.category_name}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Supplier <span className="text-red-500">*</span>
                    </label>
                    <select className="form-input" value={form.supplier}
                        onChange={e => set('supplier', e.target.value)} required>
                        <option value="">— Select Supplier —</option>
                        {suppliers.map(s => <option key={s.id} value={s.id}>{s.company_name}</option>)}
                    </select>
                </div>
            </div>

            <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                    Description / Notes
                </label>
                <textarea className="form-input" rows={3} value={form.description}
                    onChange={e => set('description', e.target.value)}
                    placeholder="Product notes, specifications, usage instructions..." />
            </div>

            {/* Pricing */}
            <div className="border-t border-gray-100 pt-4">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Pricing</p>
                <div className="grid grid-cols-3 gap-4">
                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                            Cost (₱) <span className="text-red-500">*</span>
                        </label>
                        <input type="number" step="0.01" min="0" className="form-input"
                            value={form.current_cost}
                            onChange={e => set('current_cost', e.target.value)} required />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                            Price (₱) <span className="text-red-500">*</span>
                        </label>
                        <input type="number" step="0.01" min="0" className="form-input"
                            value={form.selling_price}
                            onChange={e => set('selling_price', e.target.value)} required />
                        {margin !== null && (
                            <p className={`text-xs mt-1 font-semibold ${
                                Number(margin) >= 20 ? 'text-green-600' :
                                Number(margin) >= 10 ? 'text-yellow-600' : 'text-red-500'
                            }`}>Margin: {margin}%</p>
                        )}
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                            Reorder At
                        </label>
                        <input type="number" min="0" className="form-input"
                            value={form.reorder_level}
                            onChange={e => set('reorder_level', e.target.value)} />
                    </div>
                </div>
            </div>

            {/* Initial stock — create only */}
            {!isEdit && (
                <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                    <p className="text-xs font-semibold text-green-800 mb-2 uppercase tracking-wide">
                        Starting Stock (optional)
                    </p>
                    <input type="number" min="0" className="form-input"
                        value={form.initial_stock}
                        onChange={e => set('initial_stock', Number(e.target.value))}
                        placeholder="0 — add stock later if preferred" />
                </div>
            )}

            {/* Toggles */}
            <div className="border-t border-gray-100 pt-4 space-y-3">
                {[
                    { key: 'is_sales_inventory', label: 'Sales Inventory', desc: 'Buildrite/Sinclair product stocked in warehouse' },
                    { key: 'is_active', label: 'Active', desc: 'Uncheck to hide without deleting records' },
                ].map(({ key, label, desc }) => (
                    <label key={key} className="flex items-center gap-3 cursor-pointer">
                        <div className="relative flex-shrink-0">
                            <input type="checkbox" checked={form[key]}
                                onChange={e => set(key, e.target.checked)} className="sr-only peer" />
                            <div className="w-10 h-5 bg-gray-200 peer-checked:bg-mitra-gold rounded-full transition-colors" />
                            <div className="absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow peer-checked:translate-x-5 transition-transform" />
                        </div>
                        <div>
                            <p className="text-sm font-semibold text-gray-700">{label}</p>
                            <p className="text-xs text-gray-400">{desc}</p>
                        </div>
                    </label>
                ))}
            </div>

            <div className="flex gap-3 pt-2">
                <button type="submit" disabled={loading}
                    className="px-6 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-lg disabled:opacity-50">
                    {loading ? 'Saving...' : (isEdit ? 'Save Changes' : 'Add Material')}
                </button>
                <button type="button" onClick={onClose}
                    className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-lg">
                    Cancel
                </button>
            </div>
        </form>
    );
}

// ─────────────────────────────────────────────────────────
// STOCK ACTION FORM (in / out / adjustment)
// ─────────────────────────────────────────────────────────

function StockActionForm({ type, preselectedMaterialId, materials, onClose, onSuccess }) {
    const [form, setForm] = useState({
        material:       preselectedMaterialId || '',
        quantity:       '',
        reference_type: 'MANUAL',
        remarks:        '',
    });
    const [newQty,   setNewQty]   = useState('');
    const [loading,  setLoading]  = useState(false);
    const isAdj = type === 'adjustment';
    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const endpoint =
                type === 'in'         ? '/inventory/stock-in/' :
                type === 'out'        ? '/inventory/stock-out/' :
                                        '/inventory/adjustment/';

            const payload = isAdj
                ? { material: form.material, new_quantity: Number(newQty), reason: form.reference_type, remarks: form.remarks }
                : { ...form, quantity: Number(form.quantity) };

            await api.post(endpoint, payload);
            toast.success(
                type === 'in'  ? `+${form.quantity} units added.` :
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

    const refOpts = isAdj
        ? [
            { value: 'Physical recount',       label: 'Physical Recount / Stocktake' },
            { value: 'Spoilage / Damage',       label: 'Spoilage or Damage' },
            { value: 'Data entry correction',   label: 'Data Entry Correction' },
            { value: 'Theft / Loss',            label: 'Theft or Loss' },
            { value: 'Other',                   label: 'Other' },
          ]
        : type === 'in'
        ? [
            { value: 'PROCUREMENT', label: 'Procurement / Delivery' },
            { value: 'RETURN',      label: 'Return / Reversal' },
            { value: 'INITIAL',     label: 'Initial Stock' },
            { value: 'MANUAL',      label: 'Manual Entry' },
          ]
        : [
            { value: 'SALES_ORDER',   label: 'Sales Order' },
            { value: 'ARCH_REQUEST',  label: 'Architecture Request' },
            { value: 'MANUAL',        label: 'Manual' },
          ];

    const headerStyle = {
        in:         'bg-green-700 text-white',
        out:        'bg-red-600 text-white',
        adjustment: 'bg-blue-700 text-white',
    }[type];

    const btnStyle = {
        in:         'bg-green-600 hover:bg-green-700 text-white',
        out:        'bg-red-500 hover:bg-red-600 text-white',
        adjustment: 'bg-blue-600 hover:bg-blue-700 text-white',
    }[type];

    const labels = {
        in:         { icon: '↓', title: 'Record Stock In' },
        out:        { icon: '↑', title: 'Record Stock Out' },
        adjustment: { icon: '↕', title: 'Stock Adjustment' },
    }[type];

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className={`px-4 py-3 rounded-xl text-center font-bold text-sm ${headerStyle}`}>
                {labels.icon} {labels.title}
            </div>

            <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                    Material <span className="text-red-500">*</span>
                </label>
                <select className="form-input" value={form.material}
                    onChange={e => set('material', e.target.value)} required>
                    <option value="">— Select Material —</option>
                    {materials.map(m => (
                        <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>
                    ))}
                </select>
            </div>

            {isAdj ? (
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Correct Quantity <span className="text-red-500">*</span>
                    </label>
                    <input type="number" min="0" className="form-input" value={newQty}
                        onChange={e => setNewQty(e.target.value)} required
                        placeholder="Enter the physically counted amount" />
                    <p className="text-xs text-gray-400 mt-1">
                        System will calculate the difference automatically.
                    </p>
                </div>
            ) : (
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Quantity <span className="text-red-500">*</span>
                    </label>
                    <input type="number" min="1" className="form-input" value={form.quantity}
                        onChange={e => set('quantity', e.target.value)} required />
                </div>
            )}

            <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                    Reference Type
                </label>
                <select className="form-input" value={form.reference_type}
                    onChange={e => set('reference_type', e.target.value)}>
                    {refOpts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
            </div>

            <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                    Remarks
                </label>
                <textarea className="form-input" rows={2} value={form.remarks}
                    onChange={e => set('remarks', e.target.value)}
                    placeholder="Optional notes..." />
            </div>

            <div className="flex gap-3 pt-2">
                <button type="submit" disabled={loading}
                    className={`flex-1 py-2.5 font-bold text-sm rounded-xl transition-colors disabled:opacity-50 ${btnStyle}`}>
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

// ─────────────────────────────────────────────────────────
// COMBINED DETAIL MODAL
// Shows: image, description, pricing, stock metrics,
//        recent transactions, and catalog + stock actions.
// ─────────────────────────────────────────────────────────

const TXN_COLORS = {
    IN:         'text-green-600 bg-green-50',
    OUT:        'text-red-600 bg-red-50',
    ADJUSTMENT: 'text-blue-600 bg-blue-50',
};

function DetailModal({ material, isOpen, onClose, canEdit, onEditMaterial, onDeleteMaterial, onStockIn, onStockOut, onToggleActive }) {
    const [activeTab, setActiveTab] = useState('info');

    // Fetch recent transactions only when Transactions tab is active
    const { data: recentTxns } = useQuery({
        queryKey: ['txn-recent', material?.id],
        queryFn: () => api.get('/inventory/transactions/', {
            params: { material: material?.id, limit: 10 }
        }).then(r => (r.data?.results || r.data || []).slice(0, 10)),
        enabled: isOpen && !!material && activeTab === 'transactions',
    });

    // Reset tab when modal opens/closes
    useEffect(() => { if (isOpen) setActiveTab('info'); }, [isOpen]);

    if (!material) return null;

    const stockStatus = material.stock_status ||
        (material.current_stock <= 0          ? 'out_of_stock'
       : material.current_stock < material.reorder_level ? 'low_stock' : 'in_stock');

    const stockLabel = { out_of_stock: 'Out of Stock', low_stock: 'Low Stock', in_stock: 'In Stock' }[stockStatus] || 'Untracked';

    const stockColors = {
        out_of_stock: { text: 'text-red-600',    bg: 'bg-red-50',     border: 'border-red-200'    },
        low_stock:    { text: 'text-yellow-700',  bg: 'bg-yellow-50',  border: 'border-yellow-200'  },
        in_stock:     { text: 'text-green-700',   bg: 'bg-green-50',   border: 'border-green-200'   },
        untracked:    { text: 'text-gray-500',    bg: 'bg-gray-50',    border: 'border-gray-200'    },
    }[stockStatus] || {};

    // Stock bar
    const ceiling = Math.max(material.reorder_level * 1.5, material.current_stock ?? 0, 1);
    const barPct  = Math.min(100, Math.round(((material.current_stock ?? 0) / ceiling) * 1));
    const barColor = { out_of_stock: 'bg-red-400', low_stock: 'bg-yellow-400', in_stock: 'bg-green-400' }[stockStatus] || 'bg-gray-300';

    const tabs = [
        { id: 'info',         label: 'Details' },
        { id: 'transactions', label: 'Transactions' },
    ];

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="" size="md">
            {/* ── Header (image + name) ── */}
            <div className="flex gap-4 pb-4 border-b border-gray-100 -mt-2">
                {/* Image */}
                <div className="flex-shrink-0">
                    {material.image_url ? (
                        <img src={material.image_url} alt={material.name}
                            className="w-24 h-24 object-cover rounded-xl border border-gray-100" />
                    ) : (
                        <div className="w-24 h-24 bg-gradient-to-br from-amber-50 to-gray-100 rounded-xl flex items-center justify-center text-3xl border border-gray-100">
                            📦
                        </div>
                    )}
                </div>

                {/* Name + badges */}
                <div className="flex-1 min-w-0">
                    <h2 className="font-bold text-gray-800 text-base leading-snug mb-1 break-words">
                        {material.name}
                    </h2>
                    {material.sku && (
                        <p className="text-xs font-mono text-gray-400 mb-1.5">{material.sku}</p>
                    )}
                    <p className="text-xs text-gray-500 mb-2">
                        {material.category_name}
                        {material.supplier_name && ` · ${material.supplier_name}`}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                        <span className={`px-2 py-0.5 rounded-lg text-xs font-bold border ${stockColors.bg} ${stockColors.text} ${stockColors.border}`}>
                            {stockLabel}
                        </span>
                        <span className={`px-2 py-0.5 rounded-lg text-xs font-bold ${
                            material.is_sales_inventory ? 'bg-blue-50 text-blue-700' : 'bg-gray-100 text-gray-500'
                        }`}>
                            {material.is_sales_inventory ? 'Sales' : 'External'}
                        </span>
                        {!material.is_active && (
                            <span className="px-2 py-0.5 rounded-lg text-xs font-bold bg-red-50 text-red-600">
                                Inactive
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* ── Tabs ── */}
            <div className="flex border-b border-gray-100 mb-4 mt-3 -mx-1">
                {tabs.map(t => (
                    <button key={t.id} onClick={() => setActiveTab(t.id)}
                        className={`px-4 py-2 text-xs font-bold transition-colors border-b-2 -mb-px ${
                            activeTab === t.id
                                ? 'border-mitra-gold text-mitra-brown'
                                : 'border-transparent text-gray-400 hover:text-gray-600'
                        }`}>
                        {t.label}
                    </button>
                ))}
            </div>

            {/* ── Details Tab ── */}
            {activeTab === 'info' && (
                <div className="space-y-4">

                    {/* Stock metrics */}
                    <div className="grid grid-cols-3 gap-3">
                        <div className={`text-center px-3 py-3 rounded-xl ${stockColors.bg} border ${stockColors.border}`}>
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Stock</p>
                            <p className={`text-2xl font-bold leading-none ${stockColors.text}`}>
                                {material.current_stock ?? 0}
                            </p>
                            <p className="text-[10px] text-gray-400 mt-0.5">{material.unit}</p>
                        </div>
                        <div className="text-center px-3 py-3 bg-gray-50 rounded-xl border border-gray-100">
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Reorder At</p>
                            <p className="text-2xl font-bold text-gray-700 leading-none">
                                {material.reorder_level}
                            </p>
                            <p className="text-[10px] text-gray-400 mt-0.5">{material.unit}</p>
                        </div>
                        <div className="text-center px-3 py-3 bg-gray-50 rounded-xl border border-gray-100">
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Margin</p>
                            <p className={`text-2xl font-bold leading-none ${
                                (material.margin_percentage ?? 0) >= 20 ? 'text-green-600' :
                                (material.margin_percentage ?? 0) >= 10 ? 'text-yellow-600' : 'text-red-500'
                            }`}>
                                {material.margin_percentage ?? 0}%
                            </p>
                        </div>
                    </div>



                    {/* Pricing */}
                    <div className="grid grid-cols-3 gap-3">
                        <div className="px-3 py-2.5 bg-blue-50 rounded-xl text-center">
                            <p className="text-[10px] text-blue-500 font-semibold uppercase tracking-wide mb-1">Cost</p>
                            <p className="text-sm font-bold text-blue-700">₱{fmt(material.current_cost || 0)}</p>
                        </div>
                        <div className="px-3 py-2.5 bg-green-50 rounded-xl text-center">
                            <p className="text-[10px] text-green-500 font-semibold uppercase tracking-wide mb-1">Price</p>
                            <p className="text-sm font-bold text-green-700">₱{fmt(material.selling_price || 0)}</p>
                        </div>
                        <div className="px-3 py-2.5 bg-amber-50 rounded-xl text-center">
                            <p className="text-[10px] text-amber-500 font-semibold uppercase tracking-wide mb-1">Stock Value</p>
                            <p className="text-sm font-bold text-amber-700">
                                ₱{fmt((material.current_stock ?? 0) * (material.current_cost || 0))}
                            </p>
                        </div>
                    </div>

                    {/* Description */}
                    {material.description && material.description.trim() && (
                        <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                            <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                                Description
                            </p>
                            <p className="text-xs text-gray-600 leading-relaxed">{material.description}</p>
                        </div>
                    )}

                    {/* Action buttons */}
                    {canEdit && (
                        <div className="grid grid-cols-2 gap-2 pt-1">
                            <button onClick={() => { onClose(); onEditMaterial(material); }}
                                className="py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold rounded-xl border border-blue-200 transition-colors">
                                ✏ Edit Material
                            </button>
                            <button onClick={() => { onClose(); onToggleActive(material); }}
                                className={`py-2.5 text-xs font-bold rounded-xl border transition-colors ${
                                    material.is_active
                                        ? 'bg-orange-50 hover:bg-orange-100 text-orange-600 border-orange-200'
                                        : 'bg-green-50 hover:bg-green-100 text-green-700 border-green-200'
                                }`}>
                                {material.is_active ? '⏸ Deactivate' : '✓ Restore'}
                            </button>
                            <button onClick={() => { onClose(); onStockIn(material.id); }}
                                className="py-2.5 bg-green-600 hover:bg-green-700 text-white text-xs font-bold rounded-xl transition-colors">
                                + Stock In
                            </button>
                            <button onClick={() => { onClose(); onStockOut(material.id); }}
                                className="py-2.5 bg-red-500 hover:bg-red-600 text-white text-xs font-bold rounded-xl transition-colors">
                                − Stock Out
                            </button>
                            <button onClick={() => { onClose(); onDeleteMaterial(material); }}
                                className="py-2.5 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold rounded-xl border border-red-200 transition-colors">
                                🗑️ Delete Material
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* ── Transactions Tab ── */}
            {activeTab === 'transactions' && (
                <div className="space-y-2">
                    {!recentTxns ? (
                        <div className="flex items-center justify-center py-8 text-gray-400 text-xs">
                            Loading transactions...
                        </div>
                    ) : recentTxns.length === 0 ? (
                        <div className="text-center py-8 text-gray-400 text-xs">
                            No transactions recorded yet.
                        </div>
                    ) : (
                        <div className="space-y-1.5 max-h-64 overflow-y-auto">
                            {recentTxns.map(txn => (
                                <div key={txn.id}
                                    className="flex items-center gap-3 px-3 py-2.5 bg-gray-50 rounded-xl text-xs border border-gray-100">
                                    <span className={`px-2 py-0.5 rounded-lg font-bold text-[10px] flex-shrink-0 ${TXN_COLORS[txn.transaction_type] || 'bg-gray-100 text-gray-600'}`}>
                                        {txn.transaction_type}
                                    </span>
                                    <span className={`font-mono font-bold flex-shrink-0 ${
                                        txn.transaction_type === 'IN'  ? 'text-green-600' :
                                        txn.transaction_type === 'OUT' ? 'text-red-600'   : 'text-blue-600'
                                    }`}>
                                        {txn.transaction_type === 'IN' ? '+' : txn.transaction_type === 'OUT' ? '−' : '±'}
                                        {txn.quantity}
                                    </span>
                                    <span className="text-gray-500 flex-1 truncate">{txn.remarks || '—'}</span>
                                    <span className="text-gray-400 flex-shrink-0">
                                        {txn.transaction_date
                                            ? format(new Date(txn.transaction_date), 'MMM d, yy')
                                            : '—'}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                    {/* Quick stock actions from transaction tab too */}
                    {canEdit && (
                        <div className="flex gap-2 pt-3 border-t border-gray-100">
                            <button onClick={() => { onClose(); onStockIn(material.id); }}
                                className="flex-1 py-2 bg-green-600 hover:bg-green-700 text-white text-xs font-bold rounded-xl transition-colors">
                                + Stock In
                            </button>
                            <button onClick={() => { onClose(); onStockOut(material.id); }}
                                className="flex-1 py-2 bg-red-500 hover:bg-red-600 text-white text-xs font-bold rounded-xl transition-colors">
                                − Stock Out
                            </button>
                        </div>
                    )}
                </div>
            )}
        </Modal>
    );
}

// ─────────────────────────────────────────────────────────
// UNIFIED MATERIAL + STOCK CARD
// ─────────────────────────────────────────────────────────

function MaterialStockCard({ material, canEdit, showPrices, onClick }) {
    const stockStatus = material.stock_status ||
        (material.current_stock <= 0            ? 'out_of_stock'
       : material.current_stock < material.reorder_level ? 'low_stock' : 'in_stock');

    const sc = {
        out_of_stock: {
            border: 'border-l-4 border-red-400',
            badge:  'bg-red-100 text-red-700',
            text:   'text-red-600',
            bar:    'bg-red-400',
            label:  'Out of Stock',
        },
        low_stock: {
            border: 'border-l-4 border-yellow-400',
            badge:  'bg-yellow-100 text-yellow-700',
            text:   'text-yellow-600',
            bar:    'bg-yellow-400',
            label:  'Low Stock',
        },
        in_stock: {
            border: 'border-l-4 border-green-400',
            badge:  'bg-green-100 text-green-700',
            text:   'text-green-700',
            bar:    'bg-green-400',
            label:  'In Stock',
        },
    }[stockStatus] || {
        border: 'border-l-4 border-gray-200',
        badge:  'bg-gray-100 text-gray-500',
        text:   'text-gray-500',
        bar:    'bg-gray-300',
        label:  'Untracked',
    };

    const ceiling = material.reorder_level || 1;
    const barPct  = Math.min(100, Math.round(((material.current_stock ?? 0) / ceiling) * 100));

    return (
        <div
            onClick={() => onClick(material)}
            className={`
                bg-white rounded-xl shadow-sm overflow-hidden
                cursor-pointer group flex flex-col
                border border-gray-100 ${sc.border}
                hover:shadow-lg hover:-translate-y-0.5 hover:scale-[1.01]
                transition-all duration-150
                ${!material.is_active ? 'opacity-60' : ''}
            `}
        >
            {/* Image */}
            <div className="relative flex-shrink-0">
                {material.image_url ? (
                    <img src={material.image_url} alt={material.name}
                        className="w-full h-40 object-cover" />
                ) : (
                    <div className="w-full h-40 bg-gradient-to-br from-amber-50 to-gray-100 flex flex-col items-center justify-center gap-1">
                        <span className="text-4xl opacity-40">📦</span>
                        <span className="text-[10px] text-gray-400">No image</span>
                    </div>
                )}

                {/* Stock status badge — top right */}
                <span className={`absolute top-2 right-2 px-2 py-0.5 rounded-lg text-[10px] font-bold shadow-sm ${sc.badge}`}>
                    {sc.label}
                </span>

                {/* Inactive overlay tag — top left */}
                <div className="absolute top-2 left-2 flex flex-col gap-1">
                    {!material.is_active && (
                        <span className="px-1.5 py-0.5 bg-red-600/80 text-white rounded text-[10px] font-bold">
                            Inactive
                        </span>
                    )}
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        material.is_sales_inventory
                            ? 'bg-mitra-brown/80 text-mitra-gold'
                            : 'bg-gray-800/70 text-white'
                    }`}>
                        {material.is_sales_inventory ? 'Sales' : 'External'}
                    </span>
                </div>

                {/* Category pill — bottom left */}
                {material.category_name && (
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-black/40 text-white backdrop-blur-sm">
                        {material.category_name}
                    </span>
                )}
            </div>

            {/* Body */}
            <div className="flex flex-col flex-1 px-3 pt-2.5 pb-3 gap-2">

                {/* Name — always 2 lines max */}
                <h3
                    className="font-bold text-gray-800 text-sm leading-snug group-hover:text-mitra-brown transition-colors break-words"
                    style={{
                        display:           '-webkit-box',
                        WebkitLineClamp:   2,
                        WebkitBoxOrient:   'vertical',
                        overflow:          'hidden',
                        minHeight:         '2.8em',
                    }}
                >
                    {material.name}
                </h3>

                {/* SKU + Supplier */}
                {material.sku && (
                    <p className="text-[11px] text-gray-400 font-mono -mt-1 truncate">{material.sku}</p>
                )}
                {material.supplier_name && (
                    <p className="text-[11px] text-gray-500 truncate">{material.supplier_name}</p>
                )}

                <div className="border-t border-gray-100 mt-0.5" />

                {/* Stock row */}
                <div className="flex items-end justify-between">
                    <div>
                        <p className="text-[10px] text-gray-400 uppercase tracking-wide font-semibold mb-0.5">Stock</p>
                        <div className="flex items-baseline gap-1">
                            <span className={`text-2xl font-bold leading-none ${sc.text}`}>
                                {material.current_stock ?? 0}
                            </span>
                            <span className="text-xs text-gray-400">{material.unit}</span>
                        </div>
                    </div>
                    <div className="text-right">
                        <p className="text-[10px] text-gray-400 uppercase tracking-wide font-semibold mb-0.5">Reorder at</p>
                        <p className="text-sm font-bold text-gray-500">
                            {material.reorder_level}
                            <span className="text-xs font-normal text-gray-400 ml-0.5">{material.unit}</span>
                        </p>
                    </div>
                </div>

                {/* Stock bar */}
                <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-500 ${sc.bar}`}
                        style={{ width: `${barPct}%` }} />
                </div>

                {/* Pricing row */}
                <div className="flex items-center justify-between pt-0.5">
                    {material.current_cost != null && showPrices && (
                        <div>
                            <p className="text-[10px] text-gray-400 uppercase font-semibold">Cost</p>
                            <p className="text-xs font-semibold text-gray-600">₱{fmt(material.current_cost)}</p>
                        </div>
                    )}
                    {material.selling_price != null && (
                        <div className={showPrices ? 'text-right' : ''}>
                            <p className="text-[10px] text-gray-400 uppercase font-semibold">Price</p>
                            <p className="text-xs font-bold text-gray-700">₱{fmt(material.selling_price)}</p>
                        </div>
                    )}
                </div>

                {/* Click hint */}
                <p className="text-[10px] text-gray-300 text-center pt-0.5 group-hover:text-mitra-gold transition-colors">
                    Click to view details
                </p>
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────
// MAIN COMBINED PAGE
// ─────────────────────────────────────────────────────────

export default function MaterialsInventoryPage() {
    const isRole     = useAuthStore(s => s.isRole);
    const canEdit    = isRole('Admin', 'Warehouse', 'Sales');
    const showPrices = isRole('Admin', 'Warehouse', 'Sales');
    const qc         = useQueryClient();

    // Filters
    const [search,         setSearch]         = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');
    const [typeFilter,     setTypeFilter]     = useState('');
    const [activeFilter,   setActiveFilter]   = useState('');
    const [statusFilter,   setStatusFilter]   = useState('');   // out / low / ok

    // Modals
    const [materialModal,  setMaterialModal]  = useState(false);
    const [editingMat,     setEditingMat]     = useState(null);
    const [stockModal,     setStockModal]     = useState(null); // 'in' | 'out' | 'adjustment'
    const [preselectedMat, setPreselectedMat] = useState(null);
    const [detailMat,      setDetailMat]      = useState(null);
    const [deletingMat,    setDeletingMat]    = useState(null);
    const [deleteLoading,  setDeleteLoading]  = useState(false);

    // ── Data fetching ─────────────────────────────────────

    const { data: materialsData, isLoading } = useQuery({
        queryKey: ['materials-inventory', search, categoryFilter, typeFilter, activeFilter, statusFilter],
        queryFn: () => api.get('/materials/', {
            params: {
                search:   search         || undefined,
                category: categoryFilter || undefined,
                type:     typeFilter     || undefined,
                active:   activeFilter === 'inactive' ? 'false'
                        : activeFilter === 'active'   ? 'true' : 'all',
                status:   statusFilter   || undefined,
            }
        }).then(r => r.data?.results || r.data || []),
        placeholderData: keepPreviousData,
    });

    const { data: categoriesData } = useQuery({
        queryKey: ['categories'],
        queryFn: () => api.get('/categories/').then(r => r.data?.results || r.data || []),
    });
    const { data: suppliersData } = useQuery({
        queryKey: ['suppliers'],
        queryFn: () => api.get('/suppliers/?status=Active').then(r => r.data?.results || r.data || []),
    });
    const { data: unitsData } = useQuery({
        queryKey: ['units'],
        queryFn: () => api.get('/units/?active=true').then(r => r.data?.results || r.data || []),
    });

    const materials  = materialsData  || [];
    const categories = categoriesData || [];
    const suppliers  = suppliersData  || [];
    const units      = unitsData      || [];

    const displayedMaterials = materials.filter((material) => {
        if (!statusFilter) return true;
        const stockStatus = material.stock_status ||
            (material.current_stock <= 0 ? 'out_of_stock' :
             material.current_stock < material.reorder_level ? 'low_stock' : 'in_stock');
        return statusFilter === 'out'
            ? stockStatus === 'out_of_stock'
            : statusFilter === 'low'
                ? stockStatus === 'low_stock'
                : statusFilter === 'ok'
                    ? stockStatus === 'in_stock'
                    : true;
    });

    // ── Summary counts (computed from current list) ───────

    const summary = {
        total: materials.length,
        out:   materials.filter(m => m.stock_status === 'out_of_stock').length,
        low:   materials.filter(m => m.stock_status === 'low_stock').length,
        ok:    materials.filter(m => m.stock_status === 'in_stock').length,
    };

    // ── Handlers ──────────────────────────────────────────

    const openCreate = () => { setEditingMat(null); setMaterialModal(true); };
    const openEdit   = (m) => { setEditingMat(m);   setMaterialModal(true); };
    const closeMatModal = () => { setMaterialModal(false); setEditingMat(null); };

    const openStockAction = (type, matId = null) => {
        setPreselectedMat(matId ? String(matId) : null);
        setStockModal(type);
    };
    const closeStockModal = () => { setStockModal(null); setPreselectedMat(null); };

    const handleActionSuccess = () => {
        qc.invalidateQueries(['materials-inventory']);
        qc.invalidateQueries(['txn-recent']);
        closeStockModal();
    };

    const handleToggleActive = async (material) => {
        try {
            const fd = new FormData();
            fd.append('is_active', material.is_active ? 'false' : 'true');
            await api.patch(`/materials/${material.id}/`, fd, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            qc.invalidateQueries(['materials-inventory']);
            toast.success(material.is_active
                ? `"${material.name}" deactivated.`
                : `"${material.name}" restored.`);
        } catch { toast.error('Failed to update status.'); }
    };

    const handleDelete = async () => {
        setDeleteLoading(true);
        try {
            await api.delete(`/materials/${deletingMat.id}/`);
            qc.invalidateQueries(['materials-inventory']);
            qc.invalidateQueries(['inventory']);
            toast.success(`"${deletingMat.name}" permanently deleted.`);
            setDeletingMat(null);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to delete.');
        } finally {
            setDeleteLoading(false);
        }
    };

    // Stock status stat card configs
    const STAT_CARDS = [
        { label: 'Total',        value: summary.total, color: 'text-gray-800', filter: '',    bg: 'bg-white',       border: 'border-gray-100'  },
        { label: 'Out of Stock', value: summary.out,   color: 'text-red-600',  filter: 'out', bg: 'bg-red-50',      border: 'border-red-200'   },
        { label: 'Low Stock',    value: summary.low,   color: 'text-yellow-600', filter: 'low', bg: 'bg-yellow-50', border: 'border-yellow-200' },
        { label: 'In Stock',     value: summary.ok,    color: 'text-green-600', filter: 'ok', bg: 'bg-green-50',   border: 'border-green-200' },
    ];

    return (
        <div className="space-y-5">

            {/* ── Header ── */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Materials & Stock</h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                        {isLoading ? '…' : `${displayedMaterials.length} material${displayedMaterials.length !== 1 ? 's' : ''}`}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {canEdit && (
                        <button onClick={openCreate}
                            className="flex items-center gap-1.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2 rounded-lg shadow-sm transition-colors flex-shrink-0">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path d="M12 4v16m8-8H4" />
                            </svg>
                            Add Material
                        </button>
                    )}
                </div>
            </div>

            {/* ── Quick links ── */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                    { to: '/inventory/history', icon: '📜', iconBg: 'bg-indigo-100', label: 'Transactions',   sub: 'View history'    },
                    { to: '/categories',         icon: '🏷️', iconBg: 'bg-amber-100',  label: 'Categories',     sub: 'Manage types'    },
                    { to: '/suppliers',          icon: '🏢', iconBg: 'bg-purple-100', label: 'Suppliers',      sub: 'Manage vendors'  },
                    { to: '/units',              icon: '📏', iconBg: 'bg-green-100',  label: 'Units',          sub: 'Manage measures' },
                ].map(l => (
                    <Link key={l.to} to={l.to}
                        className="flex items-center gap-2.5 p-3 bg-white border border-gray-200 rounded-xl hover:border-mitra-gold hover:bg-amber-50 transition-colors group shadow-sm">
                        <div className={`w-8 h-8 ${l.iconBg} rounded-lg flex items-center justify-center flex-shrink-0 transition-colors`}>
                            <span className="text-sm">{l.icon}</span>
                        </div>
                        <div>
                            <p className="text-xs font-bold text-gray-700">{l.label}</p>
                            <p className="text-xs text-gray-400">{l.sub}</p>
                        </div>
                    </Link>
                ))}
            </div>

            {/* ── Stat cards (clickable stock filter) ── */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {STAT_CARDS.map(s => (
                    <button key={s.label}
                        onClick={() => setStatusFilter(statusFilter === s.filter ? '' : s.filter)}
                        className={`rounded-xl p-4 border text-center hover:shadow-md transition-all ${
                            s.bg} ${s.border} ${statusFilter === s.filter ? 'ring-2 ring-mitra-gold shadow-md' : 'shadow-sm'
                        }`}>
                        <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                        <p className="text-xs text-gray-500 mt-1">{s.label}</p>
                    </button>
                ))}
            </div>

            {/* ── Filter bar ── */}
            <FilterBar
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search name or SKU..."
                filters={[
                    {
                        value: categoryFilter, onChange: setCategoryFilter,
                        placeholder: 'All Categories',
                        options: categories.map(c => ({ value: String(c.id), label: c.category_name })),
                    },
                    {
                        value: typeFilter, onChange: setTypeFilter,
                        placeholder: 'All Types',
                        options: [
                            { value: 'sales',    label: 'Sales Inventory' },
                            { value: 'external', label: 'External'        },
                        ],
                    },
                    {
                        value: statusFilter, onChange: setStatusFilter,
                        placeholder: 'All Stock Levels',
                        options: [
                            { value: 'out', label: 'Out of Stock' },
                            { value: 'low', label: 'Low Stock'    },
                            { value: 'ok',  label: 'In Stock'     },
                        ],
                    },
                    {
                        value: activeFilter, onChange: setActiveFilter,
                        placeholder: 'All Status',
                        options: [
                            { value: 'active',   label: 'Active'   },
                            { value: 'inactive', label: 'Inactive' },
                        ],
                    },
                ]}
                onClear={() => {
                    setSearch('');
                    setCategoryFilter('');
                    setTypeFilter('');
                    setStatusFilter('');
                    setActiveFilter('');
                }}
            />

            {/* ── Card Grid ── */}
            {isLoading && materials.length === 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {[...Array(8)].map((_, i) => (
                        <div key={i} className="bg-white rounded-xl border border-gray-200 animate-pulse overflow-hidden">
                            <div className="h-40 bg-gray-200" />
                            <div className="p-4 space-y-2">
                                <div className="h-4 bg-gray-200 rounded w-3/4" />
                                <div className="h-3 bg-gray-100 rounded w-1/2" />
                                <div className="h-3 bg-gray-100 rounded w-2/3" />
                            </div>
                        </div>
                    ))}
                </div>
            ) : displayedMaterials.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                    <EmptyState icon="📦" title="No materials found"
                        description={
                            search || categoryFilter || typeFilter || statusFilter
                                ? 'Try adjusting your filters.'
                                : activeFilter === 'inactive'
                                    ? 'No inactive materials.'
                                    : 'Add your first material to get started.'
                        }
                        action={canEdit && activeFilter !== 'inactive' && !search && (
                            <button onClick={openCreate}
                                className="px-4 py-2 bg-mitra-gold text-mitra-brown text-sm font-semibold rounded-lg">
                                Add First Material
                            </button>
                        )}
                    />
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {displayedMaterials.map(mat => (
                        <MaterialStockCard
                            key={mat.id}
                            material={mat}
                            canEdit={canEdit}
                            showPrices={showPrices}
                            onClick={setDetailMat}
                        />
                    ))}
                </div>
            )}

            {/* ── Material Form Modal ── */}
            <Modal isOpen={materialModal} onClose={closeMatModal}
                title={editingMat ? `Edit: ${editingMat.name}` : 'Add New Material'}
                size="lg">
                <MaterialForm
                    material={editingMat}
                    categories={categories}
                    suppliers={suppliers}
                    units={units}
                    onClose={closeMatModal}
                    onSuccess={() => {
                        qc.invalidateQueries(['materials-inventory']);
                        qc.invalidateQueries(['inventory']);
                        closeMatModal();
                    }}
                />
            </Modal>

            {/* ── Stock Action Modals ── */}
            {(['in', 'out', 'adjustment']).map(type => (
                <Modal key={type} isOpen={stockModal === type} onClose={closeStockModal}
                    title={type === 'in' ? 'Record Stock In' : type === 'out' ? 'Record Stock Out' : 'Stock Adjustment'}
                    size="sm">
                    <StockActionForm
                        type={type}
                        preselectedMaterialId={preselectedMat}
                        materials={materials}
                        onClose={closeStockModal}
                        onSuccess={handleActionSuccess}
                    />
                </Modal>
            ))}

            {/* ── Combined Detail Modal ── */}
            <DetailModal
                material={detailMat}
                isOpen={!!detailMat}
                onClose={() => setDetailMat(null)}
                canEdit={canEdit}
                onEditMaterial={(m) => { setDetailMat(null); openEdit(m); }}
                onDeleteMaterial={(m) => { setDetailMat(null); setDeletingMat(m); }}
                onStockIn={(id)    => { setDetailMat(null); openStockAction('in', id); }}
                onStockOut={(id)   => { setDetailMat(null); openStockAction('out', id); }}
                onToggleActive={(m) => { setDetailMat(null); handleToggleActive(m); }}
            />

            {/* ── Delete Confirm ── */}
            {deletingMat && (
                <ConfirmDialog
                    isOpen={!!deletingMat}
                    onClose={() => setDeletingMat(null)}
                    onConfirm={handleDelete}
                    title="Delete Material?"
                    message={`"${deletingMat?.name}" will be permanently deleted. This may fail if the material is linked to orders, BOQ items, or requests.`}
                    confirmLabel="Delete Permanently"
                    confirmColor="red"
                    loading={deleteLoading}
                />
            )}
        </div>
    );
}