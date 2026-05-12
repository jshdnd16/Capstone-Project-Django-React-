// src/pages/procurement/ProcurementCreatePage.jsx

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import api from '../../api/axios';

const fmt = (n) => Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 });

function ItemRow({ index, item, materials, onChange, onRemove, canRemove }) {
    const subtotal = (Number(item.ordered_qty) || 0) * (Number(item.unit_cost) || 0);

    const handleMaterialChange = (matId) => {
        const mat = materials.find(m => m.id === Number(matId));
        onChange(index, {
            ...item,
            material:  matId,
            unit_cost: mat ? String(mat.current_cost) : '',
        });
    };

    return (
        <div className="grid grid-cols-12 gap-2 items-center py-2 px-4 border-b border-gray-50 last:border-0">
            {/* Material */}
            <div className="col-span-12 sm:col-span-5">
                <select className="form-input text-xs py-1.5" value={item.material}
                    onChange={e => handleMaterialChange(e.target.value)} required>
                    <option value="">— Select Material —</option>
                    {materials.map(m => (
                        <option key={m.id} value={m.id}>
                            {m.name} ({m.unit})
                            {m.current_stock != null ? ` · Stock: ${m.current_stock}` : ''}
                        </option>
                    ))}
                </select>
            </div>

            {/* Qty */}
            <div className="col-span-4 sm:col-span-2">
                <input type="number" min="1" placeholder="Qty" className="form-input text-xs py-1.5 text-center"
                    value={item.ordered_qty}
                    onChange={e => onChange(index, { ...item, ordered_qty: e.target.value })}
                    required />
            </div>

            {/* Unit cost */}
            <div className="col-span-4 sm:col-span-3">
                <div className="relative">
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-xs">₱</span>
                    <input type="number" min="0.01" step="0.01" placeholder="0.00"
                        className="form-input text-xs py-1.5 pl-5"
                        value={item.unit_cost}
                        onChange={e => onChange(index, { ...item, unit_cost: e.target.value })}
                        required />
                </div>
            </div>

            {/* Subtotal */}
            <div className="col-span-3 sm:col-span-1 text-right font-mono text-xs font-bold text-gray-600">
                {subtotal > 0 ? `₱${Math.round(subtotal).toLocaleString()}` : '—'}
            </div>

            {/* Remove */}
            <div className="col-span-1 flex justify-center">
                {canRemove && (
                    <button type="button" onClick={() => onRemove(index)}
                        className="w-5 h-5 flex items-center justify-center text-gray-300 hover:text-red-500 rounded transition-colors">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                )}
            </div>
        </div>
    );
}

export default function ProcurementCreatePage() {
    const navigate  = useNavigate();

    const [form, setForm] = useState({
        supplier:               '',
        order_method:           'Email',
        expected_delivery_date: '',
        notes:                  '',
    });
    const [items, setItems]     = useState([{ material: '', ordered_qty: '', unit_cost: '' }]);
    const [loading, setLoading] = useState(false);

    const { data: suppliersData } = useQuery({
        queryKey: ['suppliers-active'],
        queryFn: () => api.get('/suppliers/?status=Active').then(r => r.data?.results || r.data || []),
    });
    const { data: materialsData } = useQuery({
        queryKey: ['materials-active'],
        queryFn: () => api.get('/materials/?active=true').then(r => r.data?.results || r.data || []),
    });

    const suppliers = suppliersData || [];
    const materials = materialsData || [];
    const setF = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const addItem    = ()  => setItems(p => [...p, { material: '', ordered_qty: '', unit_cost: '' }]);
    const removeItem = (i) => setItems(p => p.filter((_, idx) => idx !== i));
    const updateItem = (i, updated) => setItems(p => p.map((item, idx) => idx === i ? updated : item));

    const grandTotal = items.reduce((s, i) => s + (Number(i.ordered_qty) || 0) * (Number(i.unit_cost) || 0), 0);

    const handleSubmit = async (e) => {
        e.preventDefault();
        const validItems = items.filter(i => i.material && i.ordered_qty && i.unit_cost);
        if (!validItems.length) { toast.error('Add at least one item with material, qty, and cost.'); return; }
        setLoading(true);
        try {
            const res = await api.post('/procurement/create/', {
                ...form,
                expected_delivery_date: form.expected_delivery_date || null,
                items: validItems.map(i => ({
                    material:    Number(i.material),
                    ordered_qty: Number(i.ordered_qty),
                    unit_cost:   Number(i.unit_cost),
                })),
            });
            toast.success(`${res.data.po_number} created as Draft.`);
            navigate(`/procurement/${res.data.id}`);
        } catch (err) {
            const errors = err.response?.data;
            if (errors && typeof errors === 'object') {
                Object.values(errors).flat().forEach(m => toast.error(String(m)));
            } else {
                toast.error('Failed to create order.');
            }
        } finally {
            setLoading(false);
        }
    };

    const selectedSupplier = suppliers.find(s => s.id === Number(form.supplier));

    return (
        <div className="max-w-5xl">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-xs text-gray-400 mb-4">
                <Link to="/procurement" className="hover:text-mitra-gold">Procurement</Link>
                <span>›</span>
                <span className="text-gray-600">New Order</span>
            </div>

            <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">

                    {/* ── Sidebar ── */}
                    <div className="lg:col-span-2">
                        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden lg:sticky lg:top-4">
                            <div className="bg-mitra-brown px-4 py-3">
                                <h3 className="font-bold text-white text-sm">Order Details</h3>
                            </div>
                            <div className="p-4 space-y-3">

                                {/* Supplier */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">
                                        Supplier <span className="text-red-500">*</span>
                                    </label>
                                    <select className="form-input text-sm" value={form.supplier}
                                        onChange={e => setF('supplier', e.target.value)} required>
                                        <option value="">— Select Supplier —</option>
                                        {suppliers.map(s => (
                                            <option key={s.id} value={s.id}>
                                                {s.company_name}
                                                {s.is_primary ? ' ★' : ''}
                                            </option>
                                        ))}
                                    </select>
                                    {selectedSupplier && (
                                        <p className="text-xs text-gray-400 mt-1">
                                            📞 {selectedSupplier.phone || '—'} · {selectedSupplier.supplier_type}
                                        </p>
                                    )}
                                </div>

                                {/* Order method */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Order Method</label>
                                    <select className="form-input text-sm" value={form.order_method}
                                        onChange={e => setF('order_method', e.target.value)}>
                                        {['Email', 'Phone', 'Website', 'In-person'].map(m => (
                                            <option key={m} value={m}>{m}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Expected delivery */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Expected Delivery</label>
                                    <input type="date" className="form-input text-sm"
                                        value={form.expected_delivery_date}
                                        onChange={e => setF('expected_delivery_date', e.target.value)} />
                                </div>

                                {/* Notes */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Notes</label>
                                    <textarea className="form-input text-sm" rows={2}
                                        value={form.notes}
                                        onChange={e => setF('notes', e.target.value)}
                                        placeholder="Special instructions..." />
                                </div>

                                {/* Total */}
                                <div className="bg-mitra-brown rounded-xl px-4 py-3 text-white">
                                    <p className="text-xs text-gray-400 uppercase tracking-wide mb-0.5">Order Total</p>
                                    <p className="text-2xl font-bold">
                                        ₱{grandTotal.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                                    </p>
                                    <p className="text-xs text-gray-400 mt-0.5">
                                        {items.filter(i => i.material).length} item{items.filter(i => i.material).length !== 1 ? 's' : ''}
                                    </p>
                                </div>

                                <button type="submit" disabled={loading}
                                    className="w-full py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-xl disabled:opacity-50">
                                    {loading ? 'Creating...' : 'Create Draft Order'}
                                </button>
                                <Link to="/procurement"
                                    className="block text-center py-2 bg-gray-100 hover:bg-gray-200 text-gray-600 font-semibold text-sm rounded-xl">
                                    Cancel
                                </Link>
                            </div>
                        </div>
                    </div>

                    {/* ── Items ── */}
                    <div className="lg:col-span-3">
                        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                            {/* Header */}
                            <div className="flex items-center justify-between bg-gray-50 border-b border-gray-100 px-4 py-3">
                                <h3 className="font-bold text-gray-700 text-sm">
                                    Items
                                    <span className="ml-2 text-xs font-normal text-gray-400">
                                        ({items.filter(i => i.material).length} selected)
                                    </span>
                                </h3>
                                <button type="button" onClick={addItem}
                                    className="flex items-center gap-1.5 text-xs font-semibold text-mitra-brown bg-mitra-gold hover:bg-mitra-gold-dark px-3 py-1.5 rounded-lg">
                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                        <path d="M12 4v16m8-8H4" />
                                    </svg>
                                    Add Item
                                </button>
                            </div>

                            {/* Column headers */}
                            <div className="hidden sm:grid grid-cols-12 gap-2 px-4 py-2 bg-gray-50 border-b border-gray-50 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                <div className="col-span-5">Material</div>
                                <div className="col-span-2 text-center">Qty</div>
                                <div className="col-span-3">Unit Cost</div>
                                <div className="col-span-1 text-right">Total</div>
                                <div className="col-span-1" />
                            </div>

                            {/* Rows */}
                            <div className="max-h-96 overflow-y-auto">
                                {items.map((item, i) => (
                                    <ItemRow key={i} index={i} item={item} materials={materials}
                                        onChange={updateItem} onRemove={removeItem} canRemove={items.length > 1} />
                                ))}
                            </div>

                            {/* Footer */}
                            <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-t border-gray-100">
                                <button type="button" onClick={addItem}
                                    className="text-xs text-mitra-gold hover:text-mitra-gold-dark font-semibold">
                                    + Add another item
                                </button>
                                <p className="text-sm font-bold text-gray-800 font-mono">
                                    ₱{grandTotal.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                                </p>
                            </div>
                        </div>

                        {/* Low stock hint */}
                        {materials.filter(m => m.stock_status === 'low_stock' || m.stock_status === 'out_of_stock').length > 0 && (
                            <div className="mt-3 bg-yellow-50 border border-yellow-200 rounded-xl p-3">
                                <p className="text-xs font-semibold text-yellow-800 mb-2">⚠ Items needing restock</p>
                                <div className="flex flex-wrap gap-2">
                                    {materials
                                        .filter(m => m.stock_status === 'out_of_stock' || m.stock_status === 'low_stock')
                                        .slice(0, 6)
                                        .map(m => (
                                            <button key={m.id} type="button"
                                                onClick={() => {
                                                    const emptySlot = items.findIndex(i => !i.material);
                                                    if (emptySlot >= 0) {
                                                        updateItem(emptySlot, { material: String(m.id), ordered_qty: '50', unit_cost: String(m.current_cost) });
                                                    } else {
                                                        setItems(p => [...p, { material: String(m.id), ordered_qty: '50', unit_cost: String(m.current_cost) }]);
                                                    }
                                                }}
                                                className="px-2.5 py-1 bg-white border border-yellow-300 text-yellow-800 rounded-lg text-xs font-medium hover:bg-yellow-50 transition-colors">
                                                + {m.name}
                                                <span className={`ml-1 ${m.stock_status === 'out_of_stock' ? 'text-red-500' : 'text-yellow-600'}`}>
                                                    ({m.current_stock ?? 0})
                                                </span>
                                            </button>
                                        ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </form>
        </div>
    );
}