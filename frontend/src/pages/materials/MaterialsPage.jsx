// src/pages/materials/MaterialsPage.jsx

import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import FilterBar from '../../components/ui/FilterBar';

// ── Helpers ───────────────────────────────────────────────

const fmt = (n) =>
    Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function StockStatusBadge({ status }) {
    if (status === 'out_of_stock') return <Badge color="red">Out of Stock</Badge>;
    if (status === 'low_stock') return <Badge color="yellow">Low Stock</Badge>;
    if (status === 'untracked') return <Badge color="gray">No Stock Data</Badge>;
    return <Badge color="green">In Stock</Badge>;
}

function MaterialImage({ url, name, size = 'md' }) {
    const sizes = { sm: 'h-24', md: 'h-40', lg: 'h-48' };
    if (url) {
        return (
            <img
                src={url}
                alt={name}
                className={`w-full ${sizes[size]} object-cover`}
                onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
            />
        );
    }
    return (
        <div className={`w-full ${sizes[size]} bg-gradient-to-br from-mitra-gold/10 to-mitra-gold/5 flex items-center justify-center`}>
            <span className="text-4xl">📦</span>
        </div>
    );
}

// ── Material Card Component ───────────────────────────────

function MaterialCard({ material, canEdit, onEdit, onDelete, showPrices }) {
    const [descExpanded, setDescExpanded] = useState(false);
    const stockColor = {
        out_of_stock: 'border-red-300',
        low_stock: 'border-yellow-300',
        in_stock: 'border-green-200',
        untracked: 'border-gray-200',
    }[material.stock_status] || 'border-gray-200';

    return (
        <div className={`bg-white rounded-xl border ${stockColor} shadow-sm overflow-hidden hover:shadow-md transition-all duration-200 flex flex-col`}>
            {/* Image area */}
            <div className="relative">
                <MaterialImage url={material.image_url} name={material.name} size="md" />
                {/* Placeholder fallback — hidden by default, shown if img errors */}
                <div className="w-full h-40 bg-gradient-to-br from-mitra-gold/10 to-mitra-gold/5 items-center justify-center hidden">
                    <span className="text-4xl">📦</span>
                </div>

                {/* Stock badge overlay */}
                <div className="absolute top-2 right-2">
                    <StockStatusBadge status={material.stock_status} />
                </div>

                {/* Type badge */}
                <div className="absolute top-2 left-2">
                    {material.is_sales_inventory
                        ? <span className="px-2 py-0.5 bg-mitra-brown/80 text-mitra-gold rounded text-xs font-semibold">Sales</span>
                        : <span className="px-2 py-0.5 bg-gray-800/70 text-white rounded text-xs font-semibold">External</span>
                    }
                </div>
            </div>

            {/* Content */}
            <div className="p-4 flex flex-col flex-1">
                <div className="flex-1">
                    <h3 className="font-bold text-gray-800 text-sm leading-tight mb-1 line-clamp-2" title={material.name}>
                        {material.name}
                    </h3>
                    {material.sku && (
                        <p className="text-xs text-gray-400 font-mono mb-1">{material.sku}</p>
                    )}
                    <p className="text-xs text-gray-500 mb-2">{material.category_name}</p>

                    {/* Description */}
                    {material.description && (
                        <div className="mb-3">
                            <p className={`text-xs text-gray-500 leading-relaxed ${!descExpanded ? 'line-clamp-2' : ''}`}>
                                {material.description}
                            </p>
                            {material.description.length > 80 && (
                                <button
                                    type="button"
                                    onClick={() => setDescExpanded(e => !e)}
                                    className="text-xs text-blue-500 hover:text-blue-700 font-semibold mt-0.5"
                                >
                                    {descExpanded ? 'See less' : 'See more'}
                                </button>
                            )}
                        </div>
                    )}

                    {/* Stock quantity */}
                    <div className="flex items-center gap-2 mb-3 p-2 bg-gray-50 rounded-lg">
                        <svg className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                        </svg>
                        <span className="text-xs text-gray-500">Stock:</span>
                        <span className={`text-sm font-bold ${material.stock_status === 'out_of_stock' ? 'text-red-600' :
                            material.stock_status === 'low_stock' ? 'text-yellow-600' : 'text-gray-800'
                            }`}>
                            {material.current_stock ?? 0} {material.unit}
                        </span>
                    </div>

                    {/* Pricing */}
                    <div className="space-y-1">
                        <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-500">Selling Price</span>
                            <span className="text-sm font-bold text-gray-800">
                                ₱{fmt(material.selling_price)}
                            </span>
                        </div>
                        {showPrices && (
                            <>
                                <div className="flex items-center justify-between">
                                    <span className="text-xs text-gray-500">Cost</span>
                                    <span className="text-xs text-gray-600">₱{fmt(material.current_cost)}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-xs text-gray-500">Margin</span>
                                    <span className={`text-xs font-semibold ${material.margin_percentage >= 20 ? 'text-green-600' :
                                        material.margin_percentage >= 10 ? 'text-yellow-600' : 'text-red-500'
                                        }`}>
                                        {material.margin_percentage}%
                                    </span>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* Actions */}
                {canEdit && (
                    <div className="flex gap-2 mt-4 pt-3 border-t border-gray-100">
                        <button
                            onClick={() => onEdit(material)}
                            className="flex-1 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                        >
                            Edit
                        </button>
                        <button
                            onClick={() => onDelete(material)}
                            className="flex-1 py-1.5 text-xs font-semibold text-red-500 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                        >
                            Remove
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

// ── Image Upload Component ────────────────────────────────

function ImageUpload({ value, onChange, currentUrl }) {
    const inputRef = useRef();
    const [preview, setPreview] = useState(currentUrl || null);

    const handleFile = (file) => {
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
            toast.error('Image must be smaller than 5MB.');
            return;
        }
        onChange(file);
        const reader = new FileReader();
        reader.onloadend = () => setPreview(reader.result);
        reader.readAsDataURL(file);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) handleFile(file);
    };

    return (
        <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                Product Image
            </label>
            <div
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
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
                    <div className="h-44 flex flex-col items-center justify-center gap-2 text-gray-400 group-hover:text-mitra-gold transition-colors">
                        <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                            <path d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <p className="text-xs text-center px-4">
                            Click or drag to upload<br />
                            <span className="text-gray-300">PNG, JPG up to 5MB</span>
                        </p>
                    </div>
                )}
            </div>
            <input
                ref={inputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFile(e.target.files[0])}
            />
            {preview && (
                <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setPreview(null); onChange(null); }}
                    className="mt-1.5 text-xs text-red-500 hover:text-red-700"
                >
                    Remove image
                </button>
            )}
        </div>
    );
}

// ── Material Form ─────────────────────────────────────────

function MaterialForm({ material, categories, suppliers, onClose, onSuccess }) {
    const isEdit = !!material;
    const [form, setForm] = useState({
        sku: material?.sku || '',
        name: material?.name || '',
        description: material?.description || '',
        category: material?.category || '',
        supplier: material?.supplier || '',
        unit: material?.unit || 'bag',
        current_cost: material?.current_cost || '',
        selling_price: material?.selling_price || '',
        reorder_level: material?.reorder_level || 10,
        is_sales_inventory: material?.is_sales_inventory ?? true,
        is_active: material?.is_active ?? true,
        initial_stock: '',   // New field — only for create
    });
    const [imageFile, setImageFile] = useState(null);
    const [loading, setLoading] = useState(false);

    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const margin = form.current_cost && form.selling_price
        ? (((Number(form.selling_price) - Number(form.current_cost)) / Number(form.current_cost)) * 100).toFixed(1)
        : null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            // Use FormData so we can upload the image file
            const fd = new FormData();
            Object.entries(form).forEach(([k, v]) => {
                if (k === 'initial_stock' && isEdit) return; // skip on edit
                // Always include description (even if empty) so it can be cleared
                if (k === 'description') {
                    fd.append(k, v || '');
                } else if (v !== null && v !== undefined && v !== '') {
                    fd.append(k, k === 'initial_stock' ? Number(v) || 0 : v);
                }
            });
            if (imageFile) fd.append('image', imageFile);

            const config = { headers: { 'Content-Type': 'multipart/form-data' } };

            if (isEdit) {
                await api.patch(`/materials/${material.id}/`, fd, config);
                toast.success('Material updated.');
            } else {
                await api.post('/materials/', fd, config);
                toast.success(
                    Number(form.initial_stock) > 0
                        ? `Material added with ${Number(form.initial_stock)} ${form.unit} initial stock.`
                        : 'Material added to catalog.'
                );
            }
            onSuccess();
        } catch (err) {
            const errors = err.response?.data;
            if (errors && typeof errors === 'object') {
                Object.entries(errors).forEach(([k, msgs]) => {
                    const m = Array.isArray(msgs) ? msgs[0] : msgs;
                    toast.error(`${k}: ${m}`);
                });
            } else {
                toast.error('Failed to save material.');
            }
        } finally {
            setLoading(false);
        }
    };

    const UNITS = ['bag', 'pcs', 'liters', 'kg', 'gallons', 'rolls', 'boxes', 'sets', 'drums', 'sheets', 'lengths'];

    return (
        <form onSubmit={handleSubmit} className="space-y-5">

            {/* Image upload */}
            <ImageUpload
                currentUrl={material?.image_url}
                onChange={setImageFile}
            />

            {/* Basic info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                    <FormLabel required>Material Name</FormLabel>
                    <input className="form-input" value={form.name}
                        onChange={e => set('name', e.target.value)} required
                        placeholder="e.g. Buildrite Waterproofing 20kg" />
                </div>
                <div>
                    <FormLabel>SKU / Product Code</FormLabel>
                    <input className="form-input" value={form.sku}
                        onChange={e => set('sku', e.target.value)}
                        placeholder="e.g. BW-001" />
                </div>
                <div>
                    <FormLabel required>Unit of Measure</FormLabel>
                    <select className="form-input" value={form.unit}
                        onChange={e => set('unit', e.target.value)} required>
                        {UNITS.map(u => (
                            <option key={u} value={u}>
                                {u.charAt(0).toUpperCase() + u.slice(1)}
                            </option>
                        ))}
                    </select>
                </div>
                <div>
                    <FormLabel required>Category</FormLabel>
                    <select className="form-input" value={form.category}
                        onChange={e => set('category', e.target.value)} required>
                        <option value="">— Select Category —</option>
                        {categories.map(c => (
                            <option key={c.id} value={c.id}>{c.category_name}</option>
                        ))}
                    </select>
                </div>
                <div>
                    <FormLabel required>Supplier</FormLabel>
                    <select className="form-input" value={form.supplier}
                        onChange={e => set('supplier', e.target.value)} required>
                        <option value="">— Select Supplier —</option>
                        {suppliers.map(s => (
                            <option key={s.id} value={s.id}>{s.company_name}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Pricing */}
            <div className="border-t border-gray-100 pt-4">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Pricing</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                        <FormLabel required>Cost Price (₱)</FormLabel>
                        <input type="number" step="0.01" min="0" className="form-input"
                            value={form.current_cost}
                            onChange={e => set('current_cost', e.target.value)}
                            required placeholder="0.00" />
                    </div>
                    <div>
                        <FormLabel required>Selling Price (₱)</FormLabel>
                        <input type="number" step="0.01" min="0" className="form-input"
                            value={form.selling_price}
                            onChange={e => set('selling_price', e.target.value)}
                            required placeholder="0.00" />
                        {margin !== null && (
                            <p className={`text-xs mt-1 font-semibold ${Number(margin) >= 20 ? 'text-green-600' :
                                Number(margin) >= 10 ? 'text-yellow-600' : 'text-red-500'
                                }`}>
                                Margin: {margin}%
                            </p>
                        )}
                    </div>
                    <div>
                        <FormLabel>Reorder Level</FormLabel>
                        <input type="number" min="0" className="form-input"
                            value={form.reorder_level}
                            onChange={e => set('reorder_level', e.target.value)} />
                        <p className="text-xs text-gray-400 mt-1">Alert when stock falls below</p>
                    </div>
                </div>
            </div>

            {/* Initial stock — only when creating */}
            {!isEdit && (
                <div className="border-t border-gray-100 pt-4">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                        Initial Stock
                    </p>
                    <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-xl">
                        <svg className="w-5 h-5 text-green-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                        </svg>
                        <div className="flex-1">
                            <p className="text-xs font-semibold text-green-800 mb-1">
                                Starting Quantity ({form.unit || 'units'})
                            </p>
                            <input
                                type="number"
                                min="0"
                                className="form-input"
                                value={form.initial_stock}
                                onChange={e => set('initial_stock', e.target.value)}
                                placeholder="Leave at 0 to add stock later"
                            />
                        </div>
                    </div>
                </div>
            )}

            {/* Description */}
            <div className="border-t border-gray-100 pt-4">
                <FormLabel>Description / Notes</FormLabel>
                <textarea className="form-input" rows={3}
                    value={form.description}
                    onChange={e => set('description', e.target.value)}
                    placeholder="Optional product notes, specifications..." />
            </div>

            {/* Flags */}
            <div className="border-t border-gray-100 pt-4 space-y-3">
                <ToggleField
                    checked={form.is_sales_inventory}
                    onChange={v => set('is_sales_inventory', v)}
                    label="Sales Inventory"
                    description="Check for Buildrite/Sinclair products stocked in the warehouse"
                />
                <ToggleField
                    checked={form.is_active}
                    onChange={v => set('is_active', v)}
                    label="Active"
                    description="Uncheck to hide without deleting historical records"
                />
            </div>

            {/* Buttons */}
            <div className="flex gap-3 pt-2">
                <button type="submit" disabled={loading}
                    className="px-6 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-lg transition-colors disabled:opacity-50">
                    {loading ? 'Saving...' : (isEdit ? 'Save Changes' : 'Add Material')}
                </button>
                <button type="button" onClick={onClose}
                    className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-lg transition-colors">
                    Cancel
                </button>
            </div>
        </form>
    );
}

// ── Main Page ─────────────────────────────────────────────

export default function MaterialsPage() {
    const isRole = useAuthStore((s) => s.isRole);
    const canEdit = isRole('Admin', 'Warehouse');
    const showPrices = isRole('Admin', 'Warehouse');
    const qc = useQueryClient();

    const [search, setSearch] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');
    const [typeFilter, setTypeFilter] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingMaterial, setEditingMaterial] = useState(null);

    const { data: materialsData, isLoading } = useQuery({
        queryKey: ['materials', search, categoryFilter, typeFilter],
        queryFn: () => api.get('/materials/', {
            params: {
                search: search || undefined,
                category: categoryFilter || undefined,
                type: typeFilter || undefined,
            }
        }).then(r => r.data?.results || r.data || []),
    });

    const { data: categoriesData } = useQuery({
        queryKey: ['categories'],
        queryFn: () => api.get('/categories/').then(r => r.data?.results || r.data || []),
    });

    const { data: suppliersData } = useQuery({
        queryKey: ['suppliers'],
        queryFn: () => api.get('/suppliers/?status=Active').then(r => r.data?.results || r.data || []),
    });

    const materials = materialsData || [];
    const categories = categoriesData || [];
    const suppliers = suppliersData || [];

    const handleDelete = (material) => {
        if (window.confirm(`Remove "${material.name}" from the catalog?`)) {
            api.delete(`/materials/${material.id}/`)
                .then(() => {
                    qc.invalidateQueries(['materials']);
                    toast.success('Material removed from catalog.');
                })
                .catch(() => toast.error('Failed to remove material.'));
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
                        {isLoading ? '...' : `${materials.length} active material${materials.length !== 1 ? 's' : ''}`}
                    </p>
                </div>
                {canEdit && (
                    <button
                        onClick={openCreate}
                        className="flex items-center gap-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2.5 rounded-lg transition-colors shadow-sm flex-shrink-0"
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path d="M12 4v16m8-8H4" />
                        </svg>
                        Add Material
                    </button>
                )}
            </div>

            {/* Quick links */}
            <div className="flex flex-wrap gap-2">
                <QuickLink to="/inventory">📊 Stock Levels</QuickLink>
                <QuickLink to="/categories">🏷️ Categories</QuickLink>
                <QuickLink to="/suppliers">🏢 Suppliers</QuickLink>
            </div>

            {/* ── FILTERS ──────────────────────────────── */}
            <FilterBar
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search name or SKU..."
                filters={[
                    {
                        value: categoryFilter,
                        onChange: setCategoryFilter,
                        placeholder: 'All Categories',
                        options: categories.map(c => ({ value: String(c.id), label: c.category_name })),
                    },
                    {
                        value: typeFilter,
                        onChange: setTypeFilter,
                        placeholder: 'All Types',
                        options: [
                            { value: 'sales', label: 'Sales Inventory' },
                            { value: 'external', label: 'External' },
                        ],
                    },
                ]}
                onClear={() => { setSearch(''); setCategoryFilter(''); setTypeFilter(''); }}
            />

            {/* Materials grid */}
            {isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {[...Array(8)].map((_, i) => <SkeletonCard key={i} />)}
                </div>
            ) : materials.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                    <EmptyState
                        icon="📦"
                        title="No materials found"
                        description={
                            search || categoryFilter || typeFilter
                                ? 'Try adjusting your filters.'
                                : 'Add your first material to get started.'
                        }
                        action={canEdit && (
                            <button onClick={openCreate}
                                className="px-4 py-2 bg-mitra-gold text-mitra-brown text-sm font-semibold rounded-lg">
                                Add First Material
                            </button>
                        )}
                    />
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {materials.map((mat) => (
                        <MaterialCard
                            key={mat.id}
                            material={mat}
                            canEdit={canEdit}
                            showPrices={showPrices}
                            onEdit={openEdit}
                            onDelete={handleDelete}
                        />
                    ))}
                </div>
            )}

            {/* Modal */}
            <Modal
                isOpen={isModalOpen}
                onClose={closeModal}
                title={editingMaterial ? `Edit: ${editingMaterial.name}` : 'Add New Material'}
                size="lg"
            >
                <MaterialForm
                    material={editingMaterial}
                    categories={categories}
                    suppliers={suppliers}
                    onClose={closeModal}
                    onSuccess={() => {
                        qc.invalidateQueries(['materials']);
                        qc.invalidateQueries(['inventory']);
                        closeModal();
                    }}
                />
            </Modal>
        </div>
    );
}

// ── Small helpers ─────────────────────────────────────────

function FormLabel({ children, required }) {
    return (
        <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
            {children}{required && <span className="text-red-500 ml-0.5">*</span>}
        </label>
    );
}

function ToggleField({ checked, onChange, label, description }) {
    return (
        <label className="flex items-start gap-3 cursor-pointer">
            <div className="relative mt-0.5 flex-shrink-0">
                <input type="checkbox" checked={checked}
                    onChange={e => onChange(e.target.checked)}
                    className="sr-only peer" />
                <div className="w-10 h-5 bg-gray-200 peer-checked:bg-mitra-gold rounded-full transition-colors" />
                <div className="absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow peer-checked:translate-x-5 transition-transform" />
            </div>
            <div>
                <span className="text-sm font-semibold text-gray-700">{label}</span>
                {description && <p className="text-xs text-gray-400 mt-0.5">{description}</p>}
            </div>
        </label>
    );
}

function QuickLink({ to, children }) {
    return (
        <a href={to}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-50 transition-colors shadow-sm">
            {children}
        </a>
    );
}

function SkeletonCard() {
    return (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden animate-pulse">
            <div className="h-40 bg-gray-200" />
            <div className="p-4 space-y-2">
                <div className="h-4 bg-gray-200 rounded w-3/4" />
                <div className="h-3 bg-gray-100 rounded w-1/2" />
                <div className="h-3 bg-gray-100 rounded w-2/3" />
            </div>
        </div>
    );
}