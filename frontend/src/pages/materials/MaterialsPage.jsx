// src/pages/materials/MaterialsPage.jsx
// UPDATED: Quick buttons work, description pre-fills on edit,
// material name wraps to 2 lines, anti-flicker, active/inactive tabs.

import { useState, useRef } from 'react';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import FilterBar from '../../components/ui/FilterBar';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import ActiveStatusTabs from '../../components/ui/ActiveStatusTabs';

const fmt = (n) => Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 });

// ── Image Upload ──────────────────────────────────────────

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
                        <img src={preview} alt="Preview" className="w-full h-56 object-cover" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <span className="text-white text-sm font-semibold">Change Image</span>
                        </div>
                    </div>
                ) : (
                    <div className="h-56 flex flex-col items-center justify-center gap-3 text-gray-400 group-hover:text-mitra-gold transition-colors">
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

// ── Material Card ─────────────────────────────────────────

function MaterialCard({ material, canEdit, showPrices, onEdit, onDelete, onToggleActive }) {
    const MAX_DESC = 70;
    const [descExpanded, setDescExpanded] = useState(false);

    const stockColor = {
        out_of_stock: 'border-red-300',
        low_stock: 'border-yellow-300',
        in_stock: 'border-green-200',
    }[material.stock_status] || 'border-gray-200';

    const StockBadge = () => {
        const map = {
            out_of_stock: ['red', 'Out of Stock'],
            low_stock: ['yellow', 'Low Stock'],
            in_stock: ['green', 'In Stock'],
            untracked: ['gray', 'No Stock Data'],
        };
        const [color, label] = map[material.stock_status] || ['gray', 'Unknown'];
        return <Badge color={color}>{label}</Badge>;
    };

    return (
        <div className={`bg-white rounded-xl border ${stockColor} shadow-sm hover:shadow-md transition-all duration-200 flex flex-col ${!material.is_active ? 'opacity-55' : ''}`}>
            {/* Image */}
            <div className="relative flex-shrink-0">
                {material.image_url ? (
                    <img src={material.image_url} alt={material.name} className="w-full h-40 object-cover rounded-t-xl" />
                ) : (
                    <div className="w-full h-40 bg-gradient-to-br from-amber-50 to-gray-50 flex items-center justify-center rounded-t-xl">
                        <span className="text-4xl">📦</span>
                    </div>
                )}
                <div className="absolute top-2 right-2"><StockBadge /></div>
                <div className="absolute top-2 left-2 flex flex-col gap-1">
                    {!material.is_active && (
                        <span className="px-2 py-0.5 bg-red-600/80 text-white rounded text-xs font-semibold">Inactive</span>
                    )}
                    {material.is_sales_inventory
                        ? <span className="px-2 py-0.5 bg-mitra-brown/80 text-mitra-gold rounded text-xs font-semibold">Sales</span>
                        : <span className="px-2 py-0.5 bg-gray-800/70 text-white rounded text-xs font-semibold">External</span>
                    }
                </div>
            </div>

            {/* Content */}
            <div className="p-4 flex flex-col flex-1">
                {/* ── Name: allows 2-line wrap, no truncation ── */}
                <h3 className="font-bold text-gray-800 text-sm leading-snug mb-1 line-clamp-2">
                    {material.name}
                </h3>
                {material.sku && <p className="text-xs text-gray-400 font-mono mb-0.5">{material.sku}</p>}
                <p className="text-xs text-gray-500 mb-2">{material.category_name}</p>

                {/* Description — collapsed by default, expandable */}
                {material.description && (
                    <p className="text-xs text-gray-500 mb-3 leading-relaxed">
                        {descExpanded || material.description.length <= MAX_DESC
                            ? material.description
                            : `${material.description.slice(0, MAX_DESC)}…`
                        }
                        {material.description.length > MAX_DESC && (
                            <button onClick={() => setDescExpanded(e => !e)}
                                className="ml-1 text-mitra-gold hover:text-mitra-gold-dark text-xs font-semibold underline decoration-dotted">
                                {descExpanded ? 'less' : 'more'}
                            </button>
                        )}
                    </p>
                )}

                {/* Stock */}
                <div className="flex items-center gap-2 mb-3 px-2.5 py-2 bg-gray-50 rounded-lg">
                    <span className="text-xs text-gray-500">Stock:</span>
                    <span className={`text-sm font-bold ${material.stock_status === 'out_of_stock' ? 'text-red-600' :
                        material.stock_status === 'low_stock' ? 'text-yellow-600' : 'text-gray-800'
                        }`}>
                        {material.current_stock ?? 0} {material.unit}
                    </span>
                </div>

                {/* Pricing */}
                <div className="space-y-1 mb-3">
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500">Price</span>
                        <span className="text-sm font-bold text-gray-800">₱{fmt(material.selling_price)}</span>
                    </div>
                    {showPrices && (
                        <>
                            <div className="flex items-center justify-between">
                                <span className="text-xs text-gray-500">Cost</span>
                                <span className="text-xs text-gray-500">₱{fmt(material.current_cost)}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-xs text-gray-500">Margin</span>
                                <span className={`text-xs font-semibold ${material.margin_percentage >= 20 ? 'text-green-600' :
                                    material.margin_percentage >= 10 ? 'text-yellow-600' : 'text-red-500'
                                    }`}>{material.margin_percentage}%</span>
                            </div>
                        </>
                    )}
                </div>

                {/* Actions */}
                {canEdit && (
                    <div className="mt-auto flex gap-1.5 pt-3 border-t border-gray-100">
                        <button onClick={() => onEdit(material)}
                            className="flex-1 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors">
                            Edit
                        </button>
                        {material.is_active ? (
                            <button onClick={() => onDelete(material)}
                                className="flex-1 py-1.5 text-xs font-semibold text-red-500 bg-red-50 hover:bg-red-100 rounded-lg transition-colors">
                                Remove
                            </button>
                        ) : (
                            <button onClick={() => onToggleActive(material)}
                                className="flex-1 py-1.5 text-xs font-semibold text-green-600 bg-green-50 hover:bg-green-100 rounded-lg transition-colors">
                                Restore
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

// ── Material Form ─────────────────────────────────────────

function MaterialForm({ material, categories, suppliers, units, onClose, onSuccess }) {
    const isEdit = !!material;

    // ── Pre-fill ALL fields including description ──────────
    const [form, setForm] = useState({
        sku: material?.sku ?? '',
        name: material?.name ?? '',
        description: material?.description ?? '',  // ← Always pre-filled
        category: material?.category ?? '',
        supplier: material?.supplier ?? '',
        unit: material?.unit ?? 'bag',
        current_cost: material?.current_cost ?? '',
        selling_price: material?.selling_price ?? '',
        reorder_level: material?.reorder_level ?? 10,
        is_sales_inventory: material?.is_sales_inventory ?? true,
        is_active: material?.is_active ?? true,
        initial_stock: 0,
    });
    const [imageFile, setImageFile] = useState(null);
    const [loading, setLoading] = useState(false);

    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const margin = form.current_cost && form.selling_price
        ? (((Number(form.selling_price) - Number(form.current_cost)) / Number(form.current_cost)) * 100).toFixed(1)
        : null;

    // Combine built-in units with custom units from DB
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
            fd.append('category', form.category);
            fd.append('supplier', form.supplier);
            fd.append('is_sales_inventory', form.is_sales_inventory ? 'true' : 'false');
            fd.append('is_active', form.is_active ? 'true' : 'false');
            if (!isEdit && form.initial_stock > 0) fd.append('initial_stock', form.initial_stock);
            if (imageFile) fd.append('image', imageFile);

            const config = { headers: { 'Content-Type': 'multipart/form-data' } };
            if (isEdit) {
                await api.patch(`/materials/${material.id}/`, fd, config);
                toast.success('Material updated.');
            } else {
                await api.post('/materials/', fd, config);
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
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Unit <span className="text-red-500">*</span></label>
                    <select className="form-input" value={form.unit} onChange={e => set('unit', e.target.value)} required>
                        {allUnits.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Category <span className="text-red-500">*</span></label>
                    <select className="form-input" value={form.category} onChange={e => set('category', e.target.value)} required>
                        <option value="">— Select Category —</option>
                        {categories.map(c => <option key={c.id} value={c.id}>{c.category_name}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Supplier <span className="text-red-500">*</span></label>
                    <select className="form-input" value={form.supplier} onChange={e => set('supplier', e.target.value)} required>
                        <option value="">— Select Supplier —</option>
                        {suppliers.map(s => <option key={s.id} value={s.id}>{s.company_name}</option>)}
                    </select>
                </div>
            </div>

            {/* Description — ALWAYS pre-filled on edit */}
            <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Description / Notes</label>
                <textarea className="form-input" rows={3} value={form.description}
                    onChange={e => set('description', e.target.value)}
                    placeholder="Product notes, specifications, usage instructions..." />
            </div>

            {/* Pricing */}
            <div className="border-t border-gray-100 pt-4">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Pricing</p>
                <div className="grid grid-cols-3 gap-4">
                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Cost (₱) <span className="text-red-500">*</span></label>
                        <input type="number" step="0.01" min="0" className="form-input"
                            value={form.current_cost} onChange={e => set('current_cost', e.target.value)} required />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Price (₱) <span className="text-red-500">*</span></label>
                        <input type="number" step="0.01" min="0" className="form-input"
                            value={form.selling_price} onChange={e => set('selling_price', e.target.value)} required />
                        {margin !== null && (
                            <p className={`text-xs mt-1 font-semibold ${Number(margin) >= 20 ? 'text-green-600' : Number(margin) >= 10 ? 'text-yellow-600' : 'text-red-500'}`}>
                                Margin: {margin}%
                            </p>
                        )}
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Reorder At</label>
                        <input type="number" min="0" className="form-input"
                            value={form.reorder_level} onChange={e => set('reorder_level', e.target.value)} />
                    </div>
                </div>
            </div>

            {/* Initial stock — create only */}
            {!isEdit && (
                <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                    <p className="text-xs font-semibold text-green-800 mb-2 uppercase tracking-wide">Starting Stock (optional)</p>
                    <input type="number" min="0" className="form-input"
                        value={form.initial_stock}
                        onChange={e => set('initial_stock', Number(e.target.value))}
                        placeholder="0 — add stock later if preferred" />
                </div>
            )}

            {/* Toggles */}
            <div className="border-t border-gray-100 pt-4 space-y-3">
                {[
                    { key: 'is_sales_inventory', label: 'Sales Inventory', desc: 'Buildrite/Sinclair products stocked in warehouse' },
                    { key: 'is_active', label: 'Active', desc: 'Uncheck to hide without deleting records' },
                ].map(({ key, label, desc }) => (
                    <label key={key} className="flex items-center gap-3 cursor-pointer">
                        <div className="relative flex-shrink-0">
                            <input type="checkbox" checked={form[key]} onChange={e => set(key, e.target.checked)} className="sr-only peer" />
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

// ── Main Component ────────────────────────────────────────

export default function MaterialsPage() {
    const isRole = useAuthStore(s => s.isRole);
    const canEdit = isRole('Admin', 'Warehouse');
    const showPrices = isRole('Admin', 'Warehouse');
    const qc = useQueryClient();

    const [search, setSearch] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');
    const [typeFilter, setTypeFilter] = useState('');
    const [activeFilter, setActiveFilter] = useState('active');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingMaterial, setEditingMaterial] = useState(null);
    const [deletingMaterial, setDeletingMaterial] = useState(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    const { data: materialsData, isLoading } = useQuery({
        queryKey: ['materials', search, categoryFilter, typeFilter, activeFilter],
        queryFn: () => api.get('/materials/', {
            params: {
                search: search || undefined,
                category: categoryFilter || undefined,
                type: typeFilter || undefined,
                active: activeFilter === 'inactive' ? 'false'
                    : activeFilter === 'all' ? 'all' : 'true',
            }
        }).then(r => r.data?.results || r.data || []),
        placeholderData: keepPreviousData,  // ← no flicker on filter change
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

    const materials = materialsData || [];
    const categories = categoriesData || [];
    const suppliers = suppliersData || [];
    const units = unitsData || [];

    // Counts for tabs
    const activeCounts = {
        active: materials.filter(m => m.is_active).length + (activeFilter !== 'active' ? 0 : 0),
        inactive: materials.filter(m => !m.is_active).length + (activeFilter !== 'inactive' ? 0 : 0),
        all: materials.length,
    };

    const handleToggleActive = async (material) => {
        try {
            const fd = new FormData();
            fd.append('is_active', 'true');
            await api.patch(`/materials/${material.id}/`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
            qc.invalidateQueries(['materials']);
            toast.success(`"${material.name}" restored to catalog.`);
        } catch { toast.error('Failed to restore material.'); }
    };

    const handleDelete = async () => {
        setDeleteLoading(true);
        try {
            await api.delete(`/materials/${deletingMaterial.id}/`);
            qc.invalidateQueries(['materials']);
            qc.invalidateQueries(['inventory']);
            toast.success(`"${deletingMaterial.name}" permanently deleted.`);
            setDeletingMaterial(null);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to delete material.');
        } finally {
            setDeleteLoading(false);
        }
    };

    const openCreate = () => { setEditingMaterial(null); setIsModalOpen(true); };
    const openEdit = (m) => { setEditingMaterial(m); setIsModalOpen(true); };
    const closeModal = () => { setIsModalOpen(false); setEditingMaterial(null); };

    return (
        <div className="space-y-5">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Materials Catalog</h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                        {isLoading ? '...' : `${materials.length} material${materials.length !== 1 ? 's' : ''}`}
                    </p>
                </div>
                {canEdit && (
                    <button onClick={openCreate}
                        className="flex items-center gap-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2.5 rounded-lg shadow-sm flex-shrink-0">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path d="M12 4v16m8-8H4" />
                        </svg>
                        Add Material
                    </button>
                )}
            </div>

            {/* ── Quick Access Buttons (all working) ── */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Link to="/inventory"
                    className="flex items-center gap-2.5 p-3 bg-white border border-gray-200 rounded-xl hover:border-mitra-gold hover:bg-amber-50 transition-colors group shadow-sm">
                    <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0 group-hover:bg-blue-200 transition-colors">
                        <svg className="w-4 h-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                        </svg>
                    </div>
                    <div>
                        <p className="text-xs font-bold text-gray-700">Stock Levels</p>
                        <p className="text-xs text-gray-400">View inventory</p>
                    </div>
                </Link>

                <Link to="/categories"
                    className="flex items-center gap-2.5 p-3 bg-white border border-gray-200 rounded-xl hover:border-mitra-gold hover:bg-amber-50 transition-colors group shadow-sm">
                    <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center flex-shrink-0 group-hover:bg-amber-200 transition-colors">
                        <span className="text-sm">🏷️</span>
                    </div>
                    <div>
                        <p className="text-xs font-bold text-gray-700">Categories</p>
                        <p className="text-xs text-gray-400">Manage types</p>
                    </div>
                </Link>

                <Link to="/suppliers"
                    className="flex items-center gap-2.5 p-3 bg-white border border-gray-200 rounded-xl hover:border-mitra-gold hover:bg-amber-50 transition-colors group shadow-sm">
                    <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0 group-hover:bg-purple-200 transition-colors">
                        <span className="text-sm">🏢</span>
                    </div>
                    <div>
                        <p className="text-xs font-bold text-gray-700">Suppliers</p>
                        <p className="text-xs text-gray-400">Manage vendors</p>
                    </div>
                </Link>

                <Link to="/units"
                    className="flex items-center gap-2.5 p-3 bg-white border border-gray-200 rounded-xl hover:border-mitra-gold hover:bg-amber-50 transition-colors group shadow-sm">
                    <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0 group-hover:bg-green-200 transition-colors">
                        <span className="text-sm">📏</span>
                    </div>
                    <div>
                        <p className="text-xs font-bold text-gray-700">Add Unit</p>
                        <p className="text-xs text-gray-400">Manage measures</p>
                    </div>
                </Link>
            </div>

            {/* Active/Inactive tabs */}
            <ActiveStatusTabs
                value={activeFilter}
                onChange={setActiveFilter}
                counts={activeCounts}
            />

            {/* Filter bar */}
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
                            { value: 'sales', label: 'Sales Inventory' },
                            { value: 'external', label: 'External' },
                        ],
                    },
                ]}
                onClear={() => { setSearch(''); setCategoryFilter(''); setTypeFilter(''); }}
            />

            {/* Grid */}
            {isLoading && materials.length === 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {[...Array(8)].map((_, i) => (
                        <div key={i} className="bg-white rounded-xl border border-gray-200 animate-pulse overflow-hidden">
                            <div className="h-40 bg-gray-200" />
                            <div className="p-4 space-y-2">
                                <div className="h-4 bg-gray-200 rounded w-3/4" />
                                <div className="h-3 bg-gray-100 rounded w-1/2" />
                            </div>
                        </div>
                    ))}
                </div>
            ) : materials.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                    <EmptyState icon="📦" title="No materials found"
                        description={search || categoryFilter || typeFilter
                            ? 'Try adjusting your filters.'
                            : activeFilter === 'inactive' ? 'No inactive materials.' : 'Add your first material.'}
                        action={canEdit && activeFilter === 'active' && !search && (
                            <button onClick={openCreate}
                                className="px-4 py-2 bg-mitra-gold text-mitra-brown text-sm font-semibold rounded-lg">
                                Add First Material
                            </button>
                        )}
                    />
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {materials.map(mat => (
                        <MaterialCard
                            key={mat.id}
                            material={mat}
                            canEdit={canEdit}
                            showPrices={showPrices}
                            onEdit={openEdit}
                            onDelete={setDeletingMaterial}
                            onToggleActive={handleToggleActive}
                        />
                    ))}
                </div>
            )}

            {/* Create/Edit Modal */}
            <Modal isOpen={isModalOpen} onClose={closeModal}
                title={editingMaterial ? `Edit: ${editingMaterial.name}` : 'Add New Material'}
                size="lg">
                <MaterialForm
                    material={editingMaterial}
                    categories={categories}
                    suppliers={suppliers}
                    units={units}
                    onClose={closeModal}
                    onSuccess={() => {
                        qc.invalidateQueries(['materials']);
                        qc.invalidateQueries(['inventory']);
                        closeModal();
                    }}
                />
            </Modal>

            {/* Delete dialog */}
            {deletingMaterial && (
                <ConfirmDialog
                    isOpen={!!deletingMaterial}
                    onClose={() => setDeletingMaterial(null)}
                    onConfirm={handleDelete}
                    title="Delete Material?"
                    message={`"${deletingMaterial?.name}" will be permanently deleted. Historical records are preserved.`}
                    confirmLabel="Delete Permanently"
                    confirmColor="red"
                    loading={deleteLoading}
                />
            )}
        </div>
    );
}

// // src/pages/materials/MaterialsPage.jsx

// import { useState, useRef } from 'react';
// import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
// import { toast } from 'react-hot-toast';
// import api from '../../api/axios';
// import useAuthStore from '../../store/authStore';
// import Badge from '../../components/ui/Badge';
// import Modal from '../../components/ui/Modal';
// import EmptyState from '../../components/ui/EmptyState';
// import FilterBar from '../../components/ui/FilterBar';

// // ── Helpers ───────────────────────────────────────────────

// const fmt = (n) =>
//     Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// function StockStatusBadge({ status }) {
//     if (status === 'out_of_stock') return <Badge color="red">Out of Stock</Badge>;
//     if (status === 'low_stock') return <Badge color="yellow">Low Stock</Badge>;
//     if (status === 'untracked') return <Badge color="gray">No Stock Data</Badge>;
//     return <Badge color="green">In Stock</Badge>;
// }

// function MaterialImage({ url, name, size = 'md' }) {
//     const sizes = { sm: 'h-24', md: 'h-40', lg: 'h-48' };
//     if (url) {
//         return (
//             <img
//                 src={url}
//                 alt={name}
//                 className={`w-full ${sizes[size]} object-cover`}
//                 onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
//             />
//         );
//     }
//     return (
//         <div className={`w-full ${sizes[size]} bg-gradient-to-br from-mitra-gold/10 to-mitra-gold/5 flex items-center justify-center`}>
//             <span className="text-4xl">📦</span>
//         </div>
//     );
// }

// // ── Delete Confirmation Modal ─────────────────────────────

// function DeleteConfirmModal({ material, onConfirm, onClose }) {
//     const [loading, setLoading] = useState(false);

//     if (!material) return null;

//     const handleConfirm = async () => {
//         setLoading(true);
//         await onConfirm();
//         setLoading(false);
//     };

//     return (
//         <Modal isOpen={!!material} onClose={onClose} title="Remove Material" size="sm">
//             <div className="space-y-4">
//                 {/* Icon + message */}
//                 <div className="flex flex-col items-center text-center gap-3 py-3">
//                     <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center">
//                         <svg className="w-7 h-7 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
//                             <path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
//                         </svg>
//                     </div>
//                     <div>
//                         <p className="font-bold text-gray-800 text-base">Remove this material?</p>
//                         <p className="text-sm text-gray-500 mt-1">
//                             <span className="font-semibold text-gray-700">"{material.name}"</span> will be deactivated and hidden from the catalog.
//                         </p>
//                         <p className="text-xs text-gray-400 mt-2">
//                             Historical records linked to this material will not be affected.
//                         </p>
//                     </div>
//                 </div>

//                 {/* Buttons */}
//                 <div className="flex gap-3 pt-1">
//                     <button
//                         onClick={handleConfirm}
//                         disabled={loading}
//                         className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-sm rounded-lg transition-colors disabled:opacity-50"
//                     >
//                         {loading ? 'Removing...' : 'Yes, Remove'}
//                     </button>
//                     <button
//                         onClick={onClose}
//                         className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-lg transition-colors"
//                     >
//                         Cancel
//                     </button>
//                 </div>
//             </div>
//         </Modal>
//     );
// }

// // ── Material Card Component ───────────────────────────────

// function MaterialCard({ material, canEdit, onEdit, onDelete, onToggleStatus, showPrices }) {
//     const stockColor = {
//         out_of_stock: 'border-red-300',
//         low_stock: 'border-yellow-300',
//         in_stock: 'border-green-200',
//         untracked: 'border-gray-200',
//     }[material.stock_status] || 'border-gray-200';

//     return (
//         <div className={`bg-white rounded-xl border ${stockColor} shadow-sm overflow-hidden hover:shadow-md transition-all duration-200 flex flex-col`}>
//             {/* Image area */}
//             <div className="relative">
//                 <MaterialImage url={material.image_url} name={material.name} size="md" />
//                 <div className="w-full h-40 bg-gradient-to-br from-mitra-gold/10 to-mitra-gold/5 items-center justify-center hidden">
//                     <span className="text-4xl">📦</span>
//                 </div>
//                 {/* Stock badge overlay */}
//                 <div className="absolute top-2 right-2">
//                     <StockStatusBadge status={material.stock_status} />
//                 </div>
//                 {/* Type badge */}
//                 <div className="absolute top-2 left-2">
//                     {material.is_sales_inventory
//                         ? <span className="px-2 py-0.5 bg-mitra-brown/80 text-mitra-gold rounded text-xs font-semibold">Sales</span>
//                         : <span className="px-2 py-0.5 bg-gray-800/70 text-white rounded text-xs font-semibold">External</span>
//                     }
//                 </div>
//                 {/* Active/Inactive badge */}
//                 {!material.is_active && (
//                     <div className="absolute bottom-2 left-2">
//                         <span className="px-2 py-0.5 bg-red-600/90 text-white rounded text-xs font-semibold">Inactive</span>
//                     </div>
//                 )}
//             </div>

//             {/* Content */}
//             <div className="p-4 flex flex-col flex-1">
//                 <div className="flex-1">
//                     <h3 className="font-bold text-gray-800 text-sm leading-tight mb-1 line-clamp-2" title={material.name}>
//                         {material.name}
//                     </h3>
//                     {material.sku && (
//                         <p className="text-xs text-gray-400 font-mono mb-1">{material.sku}</p>
//                     )}
//                     <p className="text-xs text-gray-500 mb-2">{material.category_name}</p>

//                     {/* Stock quantity */}
//                     <div className="flex items-center gap-2 mb-3 p-2 bg-gray-50 rounded-lg">
//                         <svg className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
//                             <path d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
//                         </svg>
//                         <span className="text-xs text-gray-500">Stock:</span>
//                         <span className={`text-sm font-bold ${material.stock_status === 'out_of_stock' ? 'text-red-600' :
//                             material.stock_status === 'low_stock' ? 'text-yellow-600' : 'text-gray-800'
//                             }`}>
//                             {material.current_stock ?? 0} {material.unit}
//                         </span>
//                     </div>

//                     {/* Pricing */}
//                     <div className="space-y-1">
//                         <div className="flex items-center justify-between">
//                             <span className="text-xs text-gray-500">Selling Price</span>
//                             <span className="text-sm font-bold text-gray-800">₱{fmt(material.selling_price)}</span>
//                         </div>
//                         {showPrices && (
//                             <>
//                                 <div className="flex items-center justify-between">
//                                     <span className="text-xs text-gray-500">Cost</span>
//                                     <span className="text-xs text-gray-600">₱{fmt(material.current_cost)}</span>
//                                 </div>
//                                 <div className="flex items-center justify-between">
//                                     <span className="text-xs text-gray-500">Margin</span>
//                                     <span className={`text-xs font-semibold ${material.margin_percentage >= 20 ? 'text-green-600' :
//                                         material.margin_percentage >= 10 ? 'text-yellow-600' : 'text-red-500'
//                                         }`}>
//                                         {material.margin_percentage}%
//                                     </span>
//                                 </div>
//                             </>
//                         )}
//                     </div>
//                 </div>

//                 {/* Actions */}
//                 {canEdit && (
//                     <div className="mt-4 pt-3 border-t border-gray-100 space-y-2">
//                         <div className="flex gap-2">
//                             <button
//                                 onClick={() => onEdit(material)}
//                                 className="flex-1 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
//                             >
//                                 Edit
//                             </button>
//                             <button
//                                 onClick={() => onDelete(material)}
//                                 className="flex-1 py-1.5 text-xs font-semibold text-red-500 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
//                             >
//                                 Remove
//                             </button>
//                         </div>
//                         {/* Status toggle */}
//                         <button
//                             onClick={() => onToggleStatus(material)}
//                             className={`w-full py-1.5 text-xs font-semibold rounded-lg transition-colors ${
//                                 material.is_active
//                                     ? 'text-orange-600 bg-orange-50 hover:bg-orange-100'
//                                     : 'text-green-600 bg-green-50 hover:bg-green-100'
//                             }`}
//                         >
//                             {material.is_active ? 'Deactivate' : 'Activate'}
//                         </button>
//                     </div>
//                 )}
//             </div>
//         </div>
//     );
// }

// // ── Image Upload Component ────────────────────────────────

// function ImageUpload({ value, onChange, currentUrl }) {
//     const inputRef = useRef();
//     const [preview, setPreview] = useState(currentUrl || null);

//     const handleFile = (file) => {
//         if (!file) return;
//         if (file.size > 5 * 1024 * 1024) { toast.error('Image must be smaller than 5MB.'); return; }
//         onChange(file);
//         const reader = new FileReader();
//         reader.onloadend = () => setPreview(reader.result);
//         reader.readAsDataURL(file);
//     };

//     const handleDrop = (e) => {
//         e.preventDefault();
//         const file = e.dataTransfer.files[0];
//         if (file && file.type.startsWith('image/')) handleFile(file);
//     };

//     return (
//         <div>
//             <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
//                 Product Image
//             </label>
//             <div
//                 onDrop={handleDrop}
//                 onDragOver={(e) => e.preventDefault()}
//                 onClick={() => inputRef.current?.click()}
//                 className="border-2 border-dashed border-gray-300 rounded-xl overflow-hidden cursor-pointer hover:border-mitra-gold transition-colors group"
//             >
//                 {preview ? (
//                     <div className="relative">
//                         <img src={preview} alt="Preview" className="w-full h-56 object-cover" />
//                         <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
//                             <span className="text-white text-sm font-semibold">Change Image</span>
//                         </div>
//                     </div>
//                 ) : (
//                     <div className="h-44 flex flex-col items-center justify-center gap-2 text-gray-400 group-hover:text-mitra-gold transition-colors">
//                         <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
//                             <path d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
//                         </svg>
//                         <p className="text-xs text-center px-4">
//                             Click or drag to upload<br />
//                             <span className="text-gray-300">PNG, JPG up to 5MB</span>
//                         </p>
//                     </div>
//                 )}
//             </div>
//             <input
//                 ref={inputRef}
//                 type="file"
//                 accept="image/*"
//                 className="hidden"
//                 onChange={(e) => handleFile(e.target.files[0])}
//             />
//             {preview && (
//                 <button
//                     type="button"
//                     onClick={(e) => { e.stopPropagation(); setPreview(null); onChange(null); }}
//                     className="mt-1.5 text-xs text-red-500 hover:text-red-700"
//                 >
//                     Remove image
//                 </button>
//             )}
//         </div>
//     );
// }

// // ── Material Form ─────────────────────────────────────────

// function MaterialForm({ material, categories, suppliers, onClose, onSuccess }) {
//     const isEdit = !!material;
//     const [form, setForm] = useState({
//         sku: material?.sku || '',
//         name: material?.name || '',
//         // Pre-fill description from existing material
//         description: material?.description || '',
//         category: material?.category || '',
//         supplier: material?.supplier || '',
//         unit: material?.unit || 'bag',
//         current_cost: material?.current_cost || '',
//         selling_price: material?.selling_price || '',
//         reorder_level: material?.reorder_level ?? 10,
//         is_sales_inventory: material?.is_sales_inventory ?? true,
//         is_active: material?.is_active ?? true,
//         initial_stock: '',   // blank by default, not 0
//     });
//     const [imageFile, setImageFile] = useState(null);
//     const [loading, setLoading] = useState(false);

//     const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

//     const margin = form.current_cost && form.selling_price
//         ? (((Number(form.selling_price) - Number(form.current_cost)) / Number(form.current_cost)) * 100).toFixed(1)
//         : null;

//     const handleSubmit = async (e) => {
//         e.preventDefault();
//         setLoading(true);
//         try {
//             const fd = new FormData();

//             // SKU: only append if not empty string (avoid unique constraint on empty)
//             if (form.sku && form.sku.trim() !== '') {
//                 fd.append('sku', form.sku.trim());
//             }

//             fd.append('name', form.name);
//             fd.append('description', form.description || '');
//             fd.append('unit', form.unit);
//             fd.append('current_cost', form.current_cost);
//             fd.append('selling_price', form.selling_price);
//             fd.append('reorder_level', form.reorder_level);
//             fd.append('is_sales_inventory', form.is_sales_inventory);
//             fd.append('is_active', form.is_active);

//             if (form.category) fd.append('category', form.category);
//             if (form.supplier) fd.append('supplier', form.supplier);

//             if (!isEdit) {
//                 // initial_stock: if blank or empty, send 0
//                 const stock = form.initial_stock === '' ? 0 : Number(form.initial_stock);
//                 fd.append('initial_stock', stock);
//             }

//             if (imageFile) fd.append('image', imageFile);

//             const config = { headers: { 'Content-Type': 'multipart/form-data' } };

//             if (isEdit) {
//                 await api.patch(`/materials/${material.id}/`, fd, config);
//                 toast.success('Material updated.');
//             } else {
//                 await api.post('/materials/', fd, config);
//                 const stock = form.initial_stock === '' ? 0 : Number(form.initial_stock);
//                 toast.success(
//                     stock > 0
//                         ? `Material added with ${stock} ${form.unit} initial stock.`
//                         : 'Material added to catalog.'
//                 );
//             }
//             onSuccess();
//         } catch (err) {
//             const errors = err.response?.data;
//             if (errors && typeof errors === 'object') {
//                 // Handle SKU unique constraint error specifically
//                 if (errors.sku) {
//                     const msg = Array.isArray(errors.sku) ? errors.sku[0] : errors.sku;
//                     toast.error(`SKU: ${msg}`);
//                 } else {
//                     Object.entries(errors).forEach(([k, msgs]) => {
//                         const m = Array.isArray(msgs) ? msgs[0] : msgs;
//                         toast.error(`${k}: ${m}`);
//                     });
//                 }
//             } else {
//                 toast.error('Failed to save material.');
//             }
//         } finally {
//             setLoading(false);
//         }
//     };

//     const UNITS = ['bag', 'pcs', 'liters', 'kg', 'gallons', 'rolls', 'boxes', 'sets', 'drums', 'sheets', 'lengths'];

//     return (
//         <form onSubmit={handleSubmit} className="space-y-5">

//             {/* Image upload */}
//             <ImageUpload
//                 currentUrl={material?.image_url}
//                 onChange={setImageFile}
//             />

//             {/* Basic info */}
//             <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//                 <div className="sm:col-span-2">
//                     <FormLabel required>Material Name</FormLabel>
//                     <input className="form-input" value={form.name}
//                         onChange={e => set('name', e.target.value)} required
//                         placeholder="e.g. Buildrite Waterproofing 20kg" />
//                 </div>
//                 <div>
//                     <FormLabel>SKU / Product Code</FormLabel>
//                     <input className="form-input" value={form.sku}
//                         onChange={e => set('sku', e.target.value)}
//                         placeholder="e.g. BW-001 (must be unique or leave blank)" />
//                     <p className="text-xs text-gray-400 mt-1">Leave blank if no SKU — duplicates are not allowed.</p>
//                 </div>
//                 <div>
//                     <FormLabel required>Unit of Measure</FormLabel>
//                     <select className="form-input" value={form.unit}
//                         onChange={e => set('unit', e.target.value)} required>
//                         {UNITS.map(u => (
//                             <option key={u} value={u}>
//                                 {u.charAt(0).toUpperCase() + u.slice(1)}
//                             </option>
//                         ))}
//                     </select>
//                 </div>
//                 <div>
//                     <FormLabel required>Category</FormLabel>
//                     <select className="form-input" value={form.category}
//                         onChange={e => set('category', e.target.value)} required>
//                         <option value="">— Select Category —</option>
//                         {categories.map(c => (
//                             <option key={c.id} value={c.id}>{c.category_name}</option>
//                         ))}
//                     </select>
//                 </div>
//                 <div>
//                     <FormLabel required>Supplier</FormLabel>
//                     <select className="form-input" value={form.supplier}
//                         onChange={e => set('supplier', e.target.value)} required>
//                         <option value="">— Select Supplier —</option>
//                         {suppliers.map(s => (
//                             <option key={s.id} value={s.id}>{s.company_name}</option>
//                         ))}
//                     </select>
//                 </div>
//             </div>

//             {/* Pricing */}
//             <div className="border-t border-gray-100 pt-4">
//                 <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Pricing</p>
//                 <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
//                     <div>
//                         <FormLabel required>Cost Price (₱)</FormLabel>
//                         <input type="number" step="0.01" min="0" className="form-input"
//                             value={form.current_cost}
//                             onChange={e => set('current_cost', e.target.value)}
//                             required placeholder="0.00" />
//                     </div>
//                     <div>
//                         <FormLabel required>Selling Price (₱)</FormLabel>
//                         <input type="number" step="0.01" min="0" className="form-input"
//                             value={form.selling_price}
//                             onChange={e => set('selling_price', e.target.value)}
//                             required placeholder="0.00" />
//                         {margin !== null && (
//                             <p className={`text-xs mt-1 font-semibold ${Number(margin) >= 20 ? 'text-green-600' :
//                                 Number(margin) >= 10 ? 'text-yellow-600' : 'text-red-500'
//                                 }`}>
//                                 Margin: {margin}%
//                             </p>
//                         )}
//                     </div>
//                     <div>
//                         <FormLabel>Reorder Level</FormLabel>
//                         <input type="number" min="0" className="form-input"
//                             value={form.reorder_level}
//                             onChange={e => set('reorder_level', e.target.value)} />
//                         <p className="text-xs text-gray-400 mt-1">Alert when stock falls below</p>
//                     </div>
//                 </div>
//             </div>

//             {/* Initial stock — only when creating */}
//             {!isEdit && (
//                 <div className="border-t border-gray-100 pt-4">
//                     <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
//                         Initial Stock
//                     </p>
//                     <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-xl">
//                         <svg className="w-5 h-5 text-green-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
//                             <path d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
//                         </svg>
//                         <div className="flex-1">
//                             <p className="text-xs font-semibold text-green-800 mb-1">
//                                 Starting Quantity ({form.unit || 'units'})
//                             </p>
//                             <input
//                                 type="number"
//                                 min="0"
//                                 className="form-input"
//                                 value={form.initial_stock}
//                                 onChange={e => set('initial_stock', e.target.value)}
//                                 placeholder="Leave blank to start at 0"
//                             />
//                             <p className="text-xs text-green-700 mt-1 opacity-70">
//                                 Leave blank or empty to record as 0 stock.
//                             </p>
//                         </div>
//                     </div>
//                 </div>
//             )}

//             {/* Description — pre-filled from existing material */}
//             <div className="border-t border-gray-100 pt-4">
//                 <FormLabel>Description / Notes</FormLabel>
//                 <textarea className="form-input" rows={3}
//                     value={form.description}
//                     onChange={e => set('description', e.target.value)}
//                     placeholder="Optional product notes, specifications..." />
//             </div>

//             {/* Flags */}
//             <div className="border-t border-gray-100 pt-4 space-y-3">
//                 <ToggleField
//                     checked={form.is_sales_inventory}
//                     onChange={v => set('is_sales_inventory', v)}
//                     label="Sales Inventory"
//                     description="Check for Buildrite/Sinclair products stocked in the warehouse"
//                 />
//                 <ToggleField
//                     checked={form.is_active}
//                     onChange={v => set('is_active', v)}
//                     label="Active"
//                     description="Uncheck to hide without deleting historical records"
//                 />
//             </div>

//             {/* Buttons */}
//             <div className="flex gap-3 pt-2">
//                 <button type="submit" disabled={loading}
//                     className="px-6 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-lg transition-colors disabled:opacity-50">
//                     {loading ? 'Saving...' : (isEdit ? 'Save Changes' : 'Add Material')}
//                 </button>
//                 <button type="button" onClick={onClose}
//                     className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-lg transition-colors">
//                     Cancel
//                 </button>
//             </div>
//         </form>
//     );
// }

// // ── Main Page ─────────────────────────────────────────────

// export default function MaterialsPage() {
//     const isRole = useAuthStore((s) => s.isRole);
//     const canEdit = isRole('Admin', 'Warehouse');
//     const showPrices = isRole('Admin', 'Warehouse');
//     const qc = useQueryClient();

//     const [search, setSearch] = useState('');
//     const [categoryFilter, setCategoryFilter] = useState('');
//     const [typeFilter, setTypeFilter] = useState('');
//     const [statusFilter, setStatusFilter] = useState('');
//     const [isModalOpen, setIsModalOpen] = useState(false);
//     const [editingMaterial, setEditingMaterial] = useState(null);
//     const [deletingMaterial, setDeletingMaterial] = useState(null);

//     const { data: materialsData, isLoading } = useQuery({
//         queryKey: ['materials', search, categoryFilter, typeFilter, statusFilter],
//         queryFn: () => api.get('/materials/', {
//             params: {
//                 search: search || undefined,
//                 category: categoryFilter || undefined,
//                 type: typeFilter || undefined,
//                 active: statusFilter === 'inactive' ? 'false' : undefined,
//             }
//         }).then(r => {
//             const results = r.data?.results || r.data || [];
//             // Client-side filter for active status if needed
//             if (statusFilter === 'active') return results.filter(m => m.is_active);
//             if (statusFilter === 'inactive') return results.filter(m => !m.is_active);
//             return results;
//         }),
//     });

//     const { data: categoriesData } = useQuery({
//         queryKey: ['categories'],
//         queryFn: () => api.get('/categories/').then(r => r.data?.results || r.data || []),
//     });

//     const { data: suppliersData } = useQuery({
//         queryKey: ['suppliers'],
//         queryFn: () => api.get('/suppliers/?status=Active').then(r => r.data?.results || r.data || []),
//     });

//     const materials = materialsData || [];
//     const categories = categoriesData || [];
//     const suppliers = suppliersData || [];

//     const handleDeleteConfirm = async () => {
//         if (!deletingMaterial) return;
//         try {
//             await api.delete(`/materials/${deletingMaterial.id}/`);
//             qc.invalidateQueries(['materials']);
//             toast.success('Material removed from catalog.');
//         } catch {
//             toast.error('Failed to remove material.');
//         } finally {
//             setDeletingMaterial(null);
//         }
//     };

//     const handleToggleStatus = async (material) => {
//         try {
//             await api.patch(`/materials/${material.id}/`, {
//                 is_active: !material.is_active,
//             });
//             qc.invalidateQueries(['materials']);
//             toast.success(`"${material.name}" ${material.is_active ? 'deactivated' : 'activated'}.`);
//         } catch {
//             toast.error('Failed to update status.');
//         }
//     };

//     const openCreate = () => { setEditingMaterial(null); setIsModalOpen(true); };
//     const openEdit = (m) => { setEditingMaterial(m); setIsModalOpen(true); };
//     const closeModal = () => { setIsModalOpen(false); setEditingMaterial(null); };

//     return (
//         <div className="space-y-5">

//             {/* Header */}
//             <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
//                 <div>
//                     <h2 className="text-xl font-bold text-gray-800">Materials Catalog</h2>
//                     <p className="text-sm text-gray-500 mt-0.5">
//                         {isLoading ? '...' : `${materials.length} material${materials.length !== 1 ? 's' : ''}`}
//                     </p>
//                 </div>
//                 {canEdit && (
//                     <button
//                         onClick={openCreate}
//                         className="flex items-center gap-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2.5 rounded-lg transition-colors shadow-sm flex-shrink-0"
//                     >
//                         <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
//                             <path d="M12 4v16m8-8H4" />
//                         </svg>
//                         Add Material
//                     </button>
//                 )}
//             </div>

//             {/* Quick links */}
//             <div className="flex flex-wrap gap-2">
//                 <QuickLink to="/inventory">📊 Stock Levels</QuickLink>
//                 <QuickLink to="/categories">🏷️ Categories</QuickLink>
//                 <QuickLink to="/suppliers">🏢 Suppliers</QuickLink>
//             </div>

//             {/* Filters */}
//             <FilterBar
//                 search={search}
//                 onSearchChange={setSearch}
//                 searchPlaceholder="Search name or SKU..."
//                 filters={[
//                     {
//                         value: categoryFilter,
//                         onChange: setCategoryFilter,
//                         placeholder: 'All Categories',
//                         options: categories.map(c => ({ value: String(c.id), label: c.category_name })),
//                     },
//                     {
//                         value: typeFilter,
//                         onChange: setTypeFilter,
//                         placeholder: 'All Types',
//                         options: [
//                             { value: 'sales', label: 'Sales Inventory' },
//                             { value: 'external', label: 'External' },
//                         ],
//                     },
//                     {
//                         value: statusFilter,
//                         onChange: setStatusFilter,
//                         placeholder: 'All Statuses',
//                         options: [
//                             { value: 'active', label: 'Active' },
//                             { value: 'inactive', label: 'Inactive' },
//                         ],
//                     },
//                 ]}
//                 onClear={() => { setSearch(''); setCategoryFilter(''); setTypeFilter(''); setStatusFilter(''); }}
//             />

//             {/* Materials grid */}
//             {isLoading ? (
//                 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
//                     {[...Array(8)].map((_, i) => <SkeletonCard key={i} />)}
//                 </div>
//             ) : materials.length === 0 ? (
//                 <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
//                     <EmptyState
//                         icon="📦"
//                         title="No materials found"
//                         description={
//                             search || categoryFilter || typeFilter || statusFilter
//                                 ? 'Try adjusting your filters.'
//                                 : 'Add your first material to get started.'
//                         }
//                         action={canEdit && (
//                             <button onClick={openCreate}
//                                 className="px-4 py-2 bg-mitra-gold text-mitra-brown text-sm font-semibold rounded-lg">
//                                 Add First Material
//                             </button>
//                         )}
//                     />
//                 </div>
//             ) : (
//                 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
//                     {materials.map((mat) => (
//                         <MaterialCard
//                             key={mat.id}
//                             material={mat}
//                             canEdit={canEdit}
//                             showPrices={showPrices}
//                             onEdit={openEdit}
//                             onDelete={setDeletingMaterial}
//                             onToggleStatus={handleToggleStatus}
//                         />
//                     ))}
//                 </div>
//             )}

//             {/* Add/Edit Modal */}
//             <Modal
//                 isOpen={isModalOpen}
//                 onClose={closeModal}
//                 title={editingMaterial ? `Edit: ${editingMaterial.name}` : 'Add New Material'}
//                 size="lg"
//             >
//                 <MaterialForm
//                     material={editingMaterial}
//                     categories={categories}
//                     suppliers={suppliers}
//                     onClose={closeModal}
//                     onSuccess={() => {
//                         qc.invalidateQueries(['materials']);
//                         qc.invalidateQueries(['inventory']);
//                         closeModal();
//                     }}
//                 />
//             </Modal>

//             {/* Delete Confirmation Modal */}
//             <DeleteConfirmModal
//                 material={deletingMaterial}
//                 onConfirm={handleDeleteConfirm}
//                 onClose={() => setDeletingMaterial(null)}
//             />
//         </div>
//     );
// }

// // ── Small helpers ─────────────────────────────────────────

// function FormLabel({ children, required }) {
//     return (
//         <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
//             {children}{required && <span className="text-red-500 ml-0.5">*</span>}
//         </label>
//     );
// }

// function ToggleField({ checked, onChange, label, description }) {
//     return (
//         <label className="flex items-start gap-3 cursor-pointer">
//             <div className="relative mt-0.5 flex-shrink-0">
//                 <input type="checkbox" checked={checked}
//                     onChange={e => onChange(e.target.checked)}
//                     className="sr-only peer" />
//                 <div className="w-10 h-5 bg-gray-200 peer-checked:bg-mitra-gold rounded-full transition-colors" />
//                 <div className="absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow peer-checked:translate-x-5 transition-transform" />
//             </div>
//             <div>
//                 <span className="text-sm font-semibold text-gray-700">{label}</span>
//                 {description && <p className="text-xs text-gray-400 mt-0.5">{description}</p>}
//             </div>
//         </label>
//     );
// }

// function QuickLink({ to, children }) {
//     return (
//         <a href={to}
//             className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-50 transition-colors shadow-sm">
//             {children}
//         </a>
//     );
// }

// function SkeletonCard() {
//     return (
//         <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden animate-pulse">
//             <div className="h-40 bg-gray-200" />
//             <div className="p-4 space-y-2">
//                 <div className="h-4 bg-gray-200 rounded w-3/4" />
//                 <div className="h-3 bg-gray-100 rounded w-1/2" />
//                 <div className="h-3 bg-gray-100 rounded w-2/3" />
//             </div>
//         </div>
//     );
// }

// // src/pages/materials/MaterialsPage.jsx

// import { useState, useRef } from 'react';
// import { useQuery, useQueryClient } from '@tanstack/react-query';
// import { toast } from 'react-hot-toast';
// import api from '../../api/axios';
// import useAuthStore from '../../store/authStore';
// import Badge from '../../components/ui/Badge';
// import Modal from '../../components/ui/Modal';
// import EmptyState from '../../components/ui/EmptyState';
// import FilterBar from '../../components/ui/FilterBar';
// import ConfirmDialog from '../../components/ui/ConfirmDialog';
// import ExpandableText from '../../components/ui/ExpandableText';
// import { PasswordPair } from '../../components/ui/PasswordPair';

// const fmt = (n) => Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// // ── Image Upload ──────────────────────────────────────────

// function ImageUpload({ currentUrl, onChange }) {
//     const inputRef = useRef();
//     const [preview, setPreview] = useState(currentUrl || null);

//     const handleFile = (file) => {
//         if (!file) return;
//         if (file.size > 5 * 1024 * 1024) { toast.error('Image must be under 5MB.'); return; }
//         onChange(file);
//         const reader = new FileReader();
//         reader.onloadend = () => setPreview(reader.result);
//         reader.readAsDataURL(file);
//     };

//     const handleDrop = (e) => {
//         e.preventDefault();
//         const file = e.dataTransfer.files[0];
//         if (file?.type.startsWith('image/')) handleFile(file);
//     };

//     return (
//         <div>
//             <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
//                 Product Image
//             </label>
//             <div
//                 onDrop={handleDrop}
//                 onDragOver={e => e.preventDefault()}
//                 onClick={() => inputRef.current?.click()}
//                 className="border-2 border-dashed border-gray-300 rounded-xl overflow-hidden cursor-pointer hover:border-mitra-gold transition-colors group"
//             >
//                 {preview ? (
//                     <div className="relative">
//                         {/* Taller image preview */}
//                         <img src={preview} alt="Preview" className="w-full h-56 object-cover" />
//                         <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
//                             <span className="text-white text-sm font-semibold">Change Image</span>
//                         </div>
//                     </div>
//                 ) : (
//                     <div className="h-56 flex flex-col items-center justify-center gap-3 text-gray-400 group-hover:text-mitra-gold transition-colors">
//                         <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
//                             <path d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
//                         </svg>
//                         <div className="text-center">
//                             <p className="text-sm font-medium">Click or drag image here</p>
//                             <p className="text-xs text-gray-300 mt-0.5">PNG, JPG, WEBP up to 5MB</p>
//                         </div>
//                     </div>
//                 )}
//             </div>
//             <input ref={inputRef} type="file" accept="image/*" className="hidden"
//                 onChange={e => handleFile(e.target.files[0])} />
//             {preview && (
//                 <button type="button"
//                     onClick={e => { e.stopPropagation(); setPreview(null); onChange(null); }}
//                     className="mt-2 text-xs text-red-500 hover:text-red-700 font-semibold">
//                     ✕ Remove image
//                 </button>
//             )}
//         </div>
//     );
// }

// // ── Material Card ─────────────────────────────────────────

// function MaterialCard({ material, canEdit, showPrices, onEdit, onDelete, onToggleActive }) {
//     const [descExpanded, setDescExpanded] = useState(false);
//     const MAX_DESC = 80;

//     const stockColor = {
//         out_of_stock: 'border-red-300',
//         low_stock:    'border-yellow-300',
//         in_stock:     'border-green-200',
//         untracked:    'border-gray-200',
//     }[material.stock_status] || 'border-gray-200';

//     const StockBadge = () => {
//         if (material.stock_status === 'out_of_stock') return <Badge color="red">Out of Stock</Badge>;
//         if (material.stock_status === 'low_stock')    return <Badge color="yellow">Low Stock</Badge>;
//         if (material.stock_status === 'untracked')    return <Badge color="gray">No Stock Data</Badge>;
//         return <Badge color="green">In Stock</Badge>;
//     };

//     return (
//         <div className={`bg-white rounded-xl border ${stockColor} shadow-sm overflow-hidden hover:shadow-md transition-all duration-200 flex flex-col ${!material.is_active ? 'opacity-60' : ''}`}>

//             {/* Image */}
//             <div className="relative flex-shrink-0">
//                 {material.image_url ? (
//                     <img src={material.image_url} alt={material.name}
//                         className="w-full h-44 object-cover" />
//                 ) : (
//                     <div className="w-full h-44 bg-gradient-to-br from-mitra-gold/10 to-gray-50 flex items-center justify-center">
//                         <span className="text-5xl">📦</span>
//                     </div>
//                 )}
//                 {/* Overlays */}
//                 <div className="absolute top-2 right-2">
//                     <StockBadge />
//                 </div>
//                 <div className="absolute top-2 left-2 flex flex-col gap-1">
//                     {material.is_sales_inventory
//                         ? <span className="px-2 py-0.5 bg-mitra-brown/80 text-mitra-gold rounded text-xs font-semibold">Sales</span>
//                         : <span className="px-2 py-0.5 bg-gray-800/70 text-white rounded text-xs font-semibold">External</span>
//                     }
//                     {!material.is_active && (
//                         <span className="px-2 py-0.5 bg-red-600/80 text-white rounded text-xs font-semibold">Inactive</span>
//                     )}
//                 </div>
//             </div>

//             {/* Content */}
//             <div className="p-4 flex flex-col flex-1">
//                 {/* Name — 2 lines max, ellipsis */}
//                 <h3
//                     className="font-bold text-gray-800 text-sm leading-snug mb-1 overflow-hidden"
//                     style={{
//                         display: '-webkit-box',
//                         WebkitLineClamp: 2,
//                         WebkitBoxOrient: 'vertical',
//                         overflow: 'hidden',
//                     }}
//                     title={material.name}
//                 >
//                     {material.name}
//                 </h3>

//                 {material.sku && (
//                     <p className="text-xs text-gray-400 font-mono mb-1">{material.sku}</p>
//                 )}
//                 <p className="text-xs text-gray-500 mb-2">{material.category_name}</p>

//                 {/* Description with see more */}
//                 {material.description && (
//                     <div className="mb-3">
//                         <p className="text-xs text-gray-500 leading-relaxed">
//                             {descExpanded || material.description.length <= MAX_DESC
//                                 ? material.description
//                                 : `${material.description.slice(0, MAX_DESC)}…`
//                             }
//                             {material.description.length > MAX_DESC && (
//                                 <button
//                                     onClick={() => setDescExpanded(e => !e)}
//                                     className="ml-1 text-mitra-gold hover:text-mitra-gold-dark text-xs font-semibold underline decoration-dotted underline-offset-2"
//                                 >
//                                     {descExpanded ? 'see less' : 'see more'}
//                                 </button>
//                             )}
//                         </p>
//                     </div>
//                 )}

//                 {/* Stock */}
//                 <div className="flex items-center gap-2 mb-3 px-2.5 py-2 bg-gray-50 rounded-lg">
//                     <svg className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
//                         <path d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8" />
//                     </svg>
//                     <span className="text-xs text-gray-500">Stock:</span>
//                     <span className={`text-sm font-bold ${
//                         material.stock_status === 'out_of_stock' ? 'text-red-600' :
//                         material.stock_status === 'low_stock' ? 'text-yellow-600' : 'text-gray-800'
//                     }`}>
//                         {material.current_stock ?? 0} {material.unit}
//                     </span>
//                 </div>

//                 {/* Pricing */}
//                 <div className="space-y-1 mb-3">
//                     <div className="flex items-center justify-between">
//                         <span className="text-xs text-gray-500">Price</span>
//                         <span className="text-sm font-bold text-gray-800">₱{fmt(material.selling_price)}</span>
//                     </div>
//                     {showPrices && (
//                         <>
//                             <div className="flex items-center justify-between">
//                                 <span className="text-xs text-gray-500">Cost</span>
//                                 <span className="text-xs text-gray-500">₱{fmt(material.current_cost)}</span>
//                             </div>
//                             <div className="flex items-center justify-between">
//                                 <span className="text-xs text-gray-500">Margin</span>
//                                 <span className={`text-xs font-semibold ${
//                                     material.margin_percentage >= 20 ? 'text-green-600' :
//                                     material.margin_percentage >= 10 ? 'text-yellow-600' : 'text-red-500'
//                                 }`}>
//                                     {material.margin_percentage}%
//                                 </span>
//                             </div>
//                         </>
//                     )}
//                 </div>

//                 {/* Actions */}
//                 {canEdit && (
//                     <div className="mt-auto flex gap-1.5 pt-3 border-t border-gray-100">
//                         <button onClick={() => onEdit(material)}
//                             className="flex-1 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors">
//                             Edit
//                         </button>
//                         {material.is_active ? (
//                             <button onClick={() => onDelete(material)}
//                                 className="flex-1 py-1.5 text-xs font-semibold text-red-500 bg-red-50 hover:bg-red-100 rounded-lg transition-colors">
//                                 Remove
//                             </button>
//                         ) : (
//                             <button onClick={() => onToggleActive(material)}
//                                 className="flex-1 py-1.5 text-xs font-semibold text-green-600 bg-green-50 hover:bg-green-100 rounded-lg transition-colors">
//                                 Restore
//                             </button>
//                         )}
//                     </div>
//                 )}
//             </div>
//         </div>
//     );
// }

// // ── Toggle field ──────────────────────────────────────────

// function ToggleField({ checked, onChange, label, description }) {
//     return (
//         <label className="flex items-start gap-3 cursor-pointer">
//             <div className="relative mt-0.5 flex-shrink-0">
//                 <input type="checkbox" checked={checked}
//                     onChange={e => onChange(e.target.checked)} className="sr-only peer" />
//                 <div className="w-10 h-5 bg-gray-200 peer-checked:bg-mitra-gold rounded-full transition-colors" />
//                 <div className="absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow peer-checked:translate-x-5 transition-transform" />
//             </div>
//             <div>
//                 <span className="text-sm font-semibold text-gray-700">{label}</span>
//                 {description && <p className="text-xs text-gray-400 mt-0.5">{description}</p>}
//             </div>
//         </label>
//     );
// }

// // ── FormLabel ─────────────────────────────────────────────

// function FormLabel({ children, required }) {
//     return (
//         <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
//             {children}{required && <span className="text-red-500 ml-0.5">*</span>}
//         </label>
//     );
// }

// // ── Material Form ─────────────────────────────────────────

// function MaterialForm({ material, categories, suppliers, onClose, onSuccess }) {
//     const isEdit = !!material;
//     const [form, setForm] = useState({
//         sku:                material?.sku          || '',
//         name:               material?.name         || '',
//         description:        material?.description  || '',
//         category:           material?.category     || '',
//         supplier:           material?.supplier     || '',
//         unit:               material?.unit         || 'bag',
//         current_cost:       material?.current_cost || '',
//         selling_price:      material?.selling_price || '',
//         reorder_level:      material?.reorder_level || 10,
//         is_sales_inventory: material?.is_sales_inventory ?? true,
//         is_active:          material?.is_active ?? true,
//         initial_stock:      0,
//     });
//     const [imageFile, setImageFile] = useState(null);
//     const [loading, setLoading] = useState(false);

//     const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

//     const margin = form.current_cost && form.selling_price
//         ? (((Number(form.selling_price) - Number(form.current_cost)) / Number(form.current_cost)) * 100).toFixed(1)
//         : null;

//     const handleSubmit = async (e) => {
//         e.preventDefault();
//         setLoading(true);
//         try {
//             const fd = new FormData();

//             // Always append even if empty string — fixes description not saving
//             ['sku', 'name', 'description', 'unit', 'current_cost',
//              'selling_price', 'reorder_level'].forEach(k => {
//                 fd.append(k, form[k] ?? '');
//             });

//             fd.append('category',          form.category);
//             fd.append('supplier',          form.supplier);
//             fd.append('is_sales_inventory', form.is_sales_inventory ? 'true' : 'false');
//             fd.append('is_active',          form.is_active ? 'true' : 'false');

//             if (!isEdit && form.initial_stock > 0) {
//                 fd.append('initial_stock', form.initial_stock);
//             }
//             if (imageFile) fd.append('image', imageFile);

//             const config = { headers: { 'Content-Type': 'multipart/form-data' } };

//             if (isEdit) {
//                 await api.patch(`/materials/${material.id}/`, fd, config);
//                 toast.success('Material updated.');
//             } else {
//                 await api.post('/materials/', fd, config);
//                 toast.success(form.initial_stock > 0
//                     ? `Material added with ${form.initial_stock} ${form.unit} starting stock.`
//                     : 'Material added to catalog.');
//             }
//             onSuccess();
//         } catch (err) {
//             const errors = err.response?.data;
//             if (errors && typeof errors === 'object') {
//                 Object.entries(errors).forEach(([k, msgs]) => {
//                     toast.error(`${k === 'non_field_errors' ? '' : k + ': '}${Array.isArray(msgs) ? msgs[0] : msgs}`);
//                 });
//             } else {
//                 toast.error('Failed to save material.');
//             }
//         } finally {
//             setLoading(false);
//         }
//     };

//     const UNITS = ['bag', 'pcs', 'liters', 'kg', 'gallons', 'rolls', 'boxes', 'sets', 'drums', 'sheets', 'lengths'];

//     return (
//         <form onSubmit={handleSubmit} className="space-y-5">

//             {/* Image */}
//             <ImageUpload currentUrl={material?.image_url} onChange={setImageFile} />

//             {/* Basic info */}
//             <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//                 <div className="sm:col-span-2">
//                     <FormLabel required>Material Name</FormLabel>
//                     <input className="form-input" value={form.name}
//                         onChange={e => set('name', e.target.value)} required
//                         placeholder="e.g. Buildrite Waterproofing 20kg" />
//                 </div>
//                 <div>
//                     <FormLabel>SKU / Product Code</FormLabel>
//                     <input className="form-input" value={form.sku}
//                         onChange={e => set('sku', e.target.value)} placeholder="e.g. BW-001" />
//                 </div>
//                 <div>
//                     <FormLabel required>Unit of Measure</FormLabel>
//                     <select className="form-input" value={form.unit}
//                         onChange={e => set('unit', e.target.value)} required>
//                         {UNITS.map(u => <option key={u} value={u}>{u.charAt(0).toUpperCase() + u.slice(1)}</option>)}
//                     </select>
//                 </div>
//                 <div>
//                     <FormLabel required>Category</FormLabel>
//                     <select className="form-input" value={form.category}
//                         onChange={e => set('category', e.target.value)} required>
//                         <option value="">— Select Category —</option>
//                         {categories.map(c => <option key={c.id} value={c.id}>{c.category_name}</option>)}
//                     </select>
//                 </div>
//                 <div>
//                     <FormLabel required>Supplier</FormLabel>
//                     <select className="form-input" value={form.supplier}
//                         onChange={e => set('supplier', e.target.value)} required>
//                         <option value="">— Select Supplier —</option>
//                         {suppliers.map(s => <option key={s.id} value={s.id}>{s.company_name}</option>)}
//                     </select>
//                 </div>
//             </div>

//             {/* Description */}
//             <div>
//                 <FormLabel>Description / Notes</FormLabel>
//                 <textarea className="form-input" rows={3}
//                     value={form.description}
//                     onChange={e => set('description', e.target.value)}
//                     placeholder="Product notes, specifications, usage instructions..." />
//             </div>

//             {/* Pricing */}
//             <div className="border-t border-gray-100 pt-4">
//                 <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Pricing</p>
//                 <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
//                     <div>
//                         <FormLabel required>Cost Price (₱)</FormLabel>
//                         <input type="number" step="0.01" min="0" className="form-input"
//                             value={form.current_cost} onChange={e => set('current_cost', e.target.value)}
//                             required placeholder="0.00" />
//                     </div>
//                     <div>
//                         <FormLabel required>Selling Price (₱)</FormLabel>
//                         <input type="number" step="0.01" min="0" className="form-input"
//                             value={form.selling_price} onChange={e => set('selling_price', e.target.value)}
//                             required placeholder="0.00" />
//                         {margin !== null && (
//                             <p className={`text-xs mt-1 font-semibold ${Number(margin) >= 20 ? 'text-green-600' : Number(margin) >= 10 ? 'text-yellow-600' : 'text-red-500'}`}>
//                                 Margin: {margin}%
//                             </p>
//                         )}
//                     </div>
//                     <div>
//                         <FormLabel>Reorder Level</FormLabel>
//                         <input type="number" min="0" className="form-input"
//                             value={form.reorder_level} onChange={e => set('reorder_level', e.target.value)} />
//                         <p className="text-xs text-gray-400 mt-1">Alert threshold</p>
//                     </div>
//                 </div>
//             </div>

//             {/* Initial stock — create only */}
//             {!isEdit && (
//                 <div className="border-t border-gray-100 pt-4">
//                     <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Initial Stock</p>
//                     <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-xl">
//                         <svg className="w-5 h-5 text-green-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
//                             <path d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
//                         </svg>
//                         <div className="flex-1">
//                             <p className="text-xs font-semibold text-green-800 mb-1.5">
//                                 Starting Quantity ({form.unit || 'units'})
//                             </p>
//                             <input type="number" min="0" className="form-input"
//                                 value={form.initial_stock}
//                                 onChange={e => set('initial_stock', Number(e.target.value))}
//                                 placeholder="Leave empty to add stock later" />
//                         </div>
//                     </div>
//                 </div>
//             )}

//             {/* Flags */}
//             <div className="border-t border-gray-100 pt-4 space-y-3">
//                 <ToggleField checked={form.is_sales_inventory} onChange={v => set('is_sales_inventory', v)}
//                     label="Sales Inventory" description="Check for Buildrite/Sinclair products stocked in warehouse" />
//                 <ToggleField checked={form.is_active} onChange={v => set('is_active', v)}
//                     label="Active" description="Uncheck to hide without deleting historical records" />
//             </div>

//             {/* Buttons */}
//             <div className="flex gap-3 pt-2">
//                 <button type="submit" disabled={loading}
//                     className="px-6 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-lg transition-colors disabled:opacity-50">
//                     {loading ? 'Saving...' : (isEdit ? 'Save Changes' : 'Add Material')}
//                 </button>
//                 <button type="button" onClick={onClose}
//                     className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-lg transition-colors">
//                     Cancel
//                 </button>
//             </div>
//         </form>
//     );
// }

// // ── Delete Confirmation ───────────────────────────────────

// function DeleteMaterialDialog({ material, isOpen, onClose, onSuccess }) {
//     const [loading, setLoading] = useState(false);

//     const handleDelete = async () => {
//         setLoading(true);
//         try {
//             // Permanent delete
//             await api.delete(`/materials/${material.id}/`);
//             toast.success(`"${material.name}" permanently deleted.`);
//             onSuccess();
//         } catch (err) {
//             toast.error(err.response?.data?.error || 'Failed to delete material.');
//         } finally {
//             setLoading(false);
//         }
//     };

//     return (
//         <ConfirmDialog
//             isOpen={isOpen}
//             onClose={onClose}
//             onConfirm={handleDelete}
//             title="Delete Material?"
//             message={`"${material?.name}" will be permanently deleted. This cannot be undone. All historical order records referencing this material will be preserved.`}
//             confirmLabel="Delete Permanently"
//             confirmColor="red"
//             loading={loading}
//         />
//     );
// }

// // ── Main Component ────────────────────────────────────────

// export default function MaterialsPage() {
//     const isRole   = useAuthStore(s => s.isRole);
//     const canEdit  = isRole('Admin', 'Warehouse');
//     const showPrices = isRole('Admin', 'Warehouse');
//     const qc = useQueryClient();

//     const [search, setSearch]             = useState('');
//     const [categoryFilter, setCategoryFilter] = useState('');
//     const [typeFilter, setTypeFilter]     = useState('');
//     const [activeFilter, setActiveFilter] = useState('active'); // 'active' | 'inactive' | 'all'
//     const [isModalOpen, setIsModalOpen]   = useState(false);
//     const [editingMaterial, setEditingMaterial] = useState(null);
//     const [deletingMaterial, setDeletingMaterial] = useState(null);

//     const { data: materialsData, isLoading } = useQuery({
//         queryKey: ['materials', search, categoryFilter, typeFilter, activeFilter],
//         queryFn: () => api.get('/materials/', {
//             params: {
//                 search:   search || undefined,
//                 category: categoryFilter || undefined,
//                 type:     typeFilter || undefined,
//                 // Show inactive too when filter is 'inactive' or 'all'
//                 active:   activeFilter === 'inactive' ? 'false' : activeFilter === 'all' ? undefined : 'true',
//             }
//         }).then(r => {
//             const all = r.data?.results || r.data || [];
//             // Client-side filter for inactive
//             if (activeFilter === 'inactive') return all.filter(m => !m.is_active);
//             return all;
//         }),
//     });

//     const { data: categoriesData } = useQuery({
//         queryKey: ['categories'],
//         queryFn: () => api.get('/categories/').then(r => r.data?.results || r.data || []),
//     });

//     const { data: suppliersData } = useQuery({
//         queryKey: ['suppliers'],
//         queryFn: () => api.get('/suppliers/?status=Active').then(r => r.data?.results || r.data || []),
//     });

//     const materials  = materialsData  || [];
//     const categories = categoriesData || [];
//     const suppliers  = suppliersData  || [];

//     // Restore material (set is_active = true)
//     const handleToggleActive = async (material) => {
//         try {
//             const fd = new FormData();
//             fd.append('is_active', 'true');
//             await api.patch(`/materials/${material.id}/`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
//             qc.invalidateQueries(['materials']);
//             toast.success(`"${material.name}" restored to catalog.`);
//         } catch {
//             toast.error('Failed to restore material.');
//         }
//     };

//     const openCreate = () => { setEditingMaterial(null); setIsModalOpen(true); };
//     const openEdit   = (m) => { setEditingMaterial(m);   setIsModalOpen(true); };
//     const closeModal = ()  => { setIsModalOpen(false); setEditingMaterial(null); };

//     return (
//         <div className="space-y-5">

//             {/* Header */}
//             <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
//                 <div>
//                     <h2 className="text-xl font-bold text-gray-800">Materials Catalog</h2>
//                     <p className="text-sm text-gray-500 mt-0.5">
//                         {isLoading ? '...' : `${materials.length} material${materials.length !== 1 ? 's' : ''}`}
//                     </p>
//                 </div>
//                 {canEdit && (
//                     <button onClick={openCreate}
//                         className="flex items-center gap-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2.5 rounded-lg transition-colors shadow-sm flex-shrink-0">
//                         <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
//                             <path d="M12 4v16m8-8H4" />
//                         </svg>
//                         Add Material
//                     </button>
//                 )}
//             </div>

//             {/* Quick links */}
//             <div className="flex flex-wrap gap-2">
//                 <a href="/inventory" className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-50 shadow-sm">📊 Stock Levels</a>
//                 <a href="/categories" className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-50 shadow-sm">🏷️ Categories</a>
//                 <a href="/suppliers" className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-50 shadow-sm">🏢 Suppliers</a>
//             </div>

//             {/* Active/Inactive tabs */}
//             <div className="flex gap-2">
//                 {[
//                     { value: 'active',   label: 'Active' },
//                     { value: 'inactive', label: 'Inactive' },
//                     { value: 'all',      label: 'All' },
//                 ].map(tab => (
//                     <button key={tab.value} onClick={() => setActiveFilter(tab.value)}
//                         className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
//                             activeFilter === tab.value
//                                 ? 'bg-mitra-gold text-mitra-brown'
//                                 : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
//                         }`}>
//                         {tab.label}
//                     </button>
//                 ))}
//             </div>

//             {/* Filter bar */}
//             <FilterBar
//                 search={search}
//                 onSearchChange={setSearch}
//                 searchPlaceholder="Search name or SKU..."
//                 filters={[
//                     {
//                         value: categoryFilter,
//                         onChange: setCategoryFilter,
//                         placeholder: 'All Categories',
//                         options: categories.map(c => ({ value: String(c.id), label: c.category_name })),
//                     },
//                     {
//                         value: typeFilter,
//                         onChange: setTypeFilter,
//                         placeholder: 'All Types',
//                         options: [
//                             { value: 'sales',    label: 'Sales Inventory' },
//                             { value: 'external', label: 'External' },
//                         ],
//                     },
//                 ]}
//                 onClear={() => { setSearch(''); setCategoryFilter(''); setTypeFilter(''); }}
//             />

//             {/* Grid */}
//             {isLoading ? (
//                 <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
//                     {[...Array(8)].map((_, i) => (
//                         <div key={i} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden animate-pulse">
//                             <div className="h-44 bg-gray-200" />
//                             <div className="p-4 space-y-2">
//                                 <div className="h-4 bg-gray-200 rounded w-3/4" />
//                                 <div className="h-3 bg-gray-100 rounded w-1/2" />
//                             </div>
//                         </div>
//                     ))}
//                 </div>
//             ) : materials.length === 0 ? (
//                 <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
//                     <EmptyState icon="📦" title="No materials found"
//                         description={search || categoryFilter || typeFilter
//                             ? 'Try adjusting your filters.'
//                             : activeFilter === 'inactive'
//                                 ? 'No inactive materials.'
//                                 : 'Add your first material to get started.'}
//                         action={canEdit && activeFilter === 'active' && (
//                             <button onClick={openCreate}
//                                 className="px-4 py-2 bg-mitra-gold text-mitra-brown text-sm font-semibold rounded-lg">
//                                 Add First Material
//                             </button>
//                         )}
//                     />
//                 </div>
//             ) : (
//                 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
//                     {materials.map(mat => (
//                         <MaterialCard
//                             key={mat.id}
//                             material={mat}
//                             canEdit={canEdit}
//                             showPrices={showPrices}
//                             onEdit={openEdit}
//                             onDelete={setDeletingMaterial}
//                             onToggleActive={handleToggleActive}
//                         />
//                     ))}
//                 </div>
//             )}

//             {/* Create/Edit Modal */}
//             <Modal
//                 isOpen={isModalOpen}
//                 onClose={closeModal}
//                 title={editingMaterial ? `Edit: ${editingMaterial.name}` : 'Add New Material'}
//                 size="lg"
//             >
//                 <MaterialForm
//                     material={editingMaterial}
//                     categories={categories}
//                     suppliers={suppliers}
//                     onClose={closeModal}
//                     onSuccess={() => {
//                         qc.invalidateQueries(['materials']);
//                         qc.invalidateQueries(['inventory']);
//                         closeModal();
//                     }}
//                 />
//             </Modal>

//             {/* Delete confirmation dialog */}
//             {deletingMaterial && (
//                 <DeleteMaterialDialog
//                     material={deletingMaterial}
//                     isOpen={!!deletingMaterial}
//                     onClose={() => setDeletingMaterial(null)}
//                     onSuccess={() => {
//                         qc.invalidateQueries(['materials']);
//                         qc.invalidateQueries(['inventory']);
//                         setDeletingMaterial(null);
//                     }}
//                 />
//             )}
//         </div>
//     );
// }