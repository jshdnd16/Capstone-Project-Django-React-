// src/pages/sales/OrderCreatePage.jsx

import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import api from '../../api/axios';

const fmt = (n) => `₱${Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;

// ── Line Item Row ─────────────────────────────────────────

function ItemRow({ index, item, materials, onChange, onRemove, canRemove }) {
    const selectedMat = materials.find(m => m.id === Number(item.material));
    const subtotal    = (Number(item.quantity) || 0) * (Number(item.price_at_sale) || 0);

    const handleMaterialChange = (matId) => {
        const mat = materials.find(m => m.id === Number(matId));
        onChange(index, {
            ...item,
            material:      matId,
            price_at_sale: mat ? String(mat.selling_price) : '',
        });
    };

    return (
        <div className="grid grid-cols-12 gap-2 items-center py-3 px-4 border-b border-gray-50 last:border-0">
            {/* Material select */}
            <div className="col-span-12 sm:col-span-5">
                <select
                    className="form-input text-sm"
                    value={item.material}
                    onChange={e => handleMaterialChange(e.target.value)}
                    required
                >
                    <option value="">— Select Material —</option>
                    {materials.map(m => (
                        <option key={m.id} value={m.id}>
                            {m.name} ({m.unit})
                            {m.current_stock != null ? ` · Stock: ${m.current_stock}` : ''}
                        </option>
                    ))}
                </select>
            </div>

            {/* Quantity */}
            <div className="col-span-4 sm:col-span-2">
                <input
                    type="number" min="1" placeholder="Qty"
                    className="form-input text-sm"
                    value={item.quantity}
                    onChange={e => onChange(index, { ...item, quantity: e.target.value })}
                    required
                />
            </div>

            {/* Price */}
            <div className="col-span-4 sm:col-span-3">
                <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₱</span>
                    <input
                        type="number" min="0.01" step="0.01" placeholder="0.00"
                        className="form-input text-sm pl-7"
                        value={item.price_at_sale}
                        onChange={e => onChange(index, { ...item, price_at_sale: e.target.value })}
                        required
                    />
                </div>
            </div>

            {/* Subtotal */}
            <div className="col-span-3 sm:col-span-1 text-right font-mono text-sm font-bold text-gray-700">
                {subtotal > 0 ? `₱${Number(subtotal).toLocaleString('en-PH', { maximumFractionDigits: 0 })}` : '—'}
            </div>

            {/* Remove */}
            <div className="col-span-1 flex justify-center">
                {canRemove && (
                    <button type="button" onClick={() => onRemove(index)}
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-300 hover:text-red-500 hover:bg-red-50 transition-colors">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                )}
            </div>
        </div>
    );
}

// ── Main Component ────────────────────────────────────────

export default function OrderCreatePage() {
    const navigate       = useNavigate();
    const [params]       = useSearchParams();
    const preselectedClientId = params.get('client');

    const [form, setForm] = useState({
        client:         preselectedClientId || '',
        order_type:     'Regular',
        payment_status: 'Unpaid',
        notes:          '',
    });
    const [items, setItems] = useState([
        { material: '', quantity: '', price_at_sale: '' }
    ]);
    const [loading, setLoading] = useState(false);

    const { data: clientsData } = useQuery({
        queryKey: ['clients-active'],
        queryFn: () => api.get('/clients/?active=true').then(r => r.data?.results || r.data || []),
    });

    const { data: materialsData } = useQuery({
        queryKey: ['materials-active'],
        queryFn: () => api.get('/materials/?active=true').then(r => r.data?.results || r.data || []),
    });

    const clients   = clientsData  || [];
    const materials = materialsData || [];

    const setFormField = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const addItem = () => setItems(prev => [...prev, { material: '', quantity: '', price_at_sale: '' }]);

    const removeItem = (i) => setItems(prev => prev.filter((_, idx) => idx !== i));

    const updateItem = (i, updated) => setItems(prev => prev.map((item, idx) => idx === i ? updated : item));

    const grandTotal = items.reduce((sum, item) => {
        const sub = (Number(item.quantity) || 0) * (Number(item.price_at_sale) || 0);
        return sum + sub;
    }, 0);

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Validate items
        const validItems = items.filter(item => item.material && item.quantity && item.price_at_sale);
        if (validItems.length === 0) {
            toast.error('Add at least one item with material, quantity, and price.');
            return;
        }

        setLoading(true);
        try {
            const payload = {
                ...form,
                items: validItems.map(item => ({
                    material:      Number(item.material),
                    quantity:      Number(item.quantity),
                    price_at_sale: Number(item.price_at_sale),
                })),
            };
            const res = await api.post('/orders/create/', payload);
            toast.success(`Order #${res.data.id} created for ${res.data.client_name}.`);
            navigate(`/orders/${res.data.id}`);
        } catch (err) {
            const errors = err.response?.data;
            if (errors && typeof errors === 'object') {
                const msgs = Object.entries(errors).flatMap(([k, v]) =>
                    Array.isArray(v) ? v : [v]
                );
                msgs.forEach(m => toast.error(String(m)));
            } else {
                toast.error('Failed to create order.');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-4xl space-y-5">

            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-xs text-gray-400">
                <Link to="/orders" className="hover:text-mitra-gold transition-colors">Orders</Link>
                <span>›</span>
                <span className="text-gray-600">New Order</span>
            </div>

            <h2 className="text-xl font-bold text-gray-800">Create New Order</h2>

            <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

                    {/* Left: Order header */}
                    <div className="lg:col-span-1 space-y-4">

                        {/* Header card */}
                        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                            <div className="bg-mitra-brown px-5 py-4">
                                <h3 className="font-bold text-white text-sm">Order Details</h3>
                            </div>
                            <div className="p-5 space-y-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                                        Client <span className="text-red-500">*</span>
                                    </label>
                                    <select className="form-input" value={form.client}
                                        onChange={e => setFormField('client', e.target.value)} required>
                                        <option value="">— Select Client —</option>
                                        {clients.map(c => (
                                            <option key={c.id} value={c.id}>{c.client_name}</option>
                                        ))}
                                    </select>
                                    <Link to="/clients/create" className="text-xs text-mitra-gold hover:underline mt-1 inline-block">
                                        + Add new client
                                    </Link>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Order Type</label>
                                    <select className="form-input" value={form.order_type}
                                        onChange={e => setFormField('order_type', e.target.value)}>
                                        <option value="Regular">Regular</option>
                                        <option value="Preorder">Pre-order</option>
                                        <option value="Bulk">Bulk Order</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Payment Status</label>
                                    <select className="form-input" value={form.payment_status}
                                        onChange={e => setFormField('payment_status', e.target.value)}>
                                        <option value="Unpaid">Unpaid</option>
                                        <option value="Partial">Partial</option>
                                        <option value="Paid">Paid</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Notes</label>
                                    <textarea className="form-input" rows={3}
                                        value={form.notes}
                                        onChange={e => setFormField('notes', e.target.value)}
                                        placeholder="Delivery instructions, special requests..." />
                                </div>
                            </div>
                        </div>

                        {/* Running total */}
                        <div className="bg-mitra-brown rounded-xl p-5 text-white">
                            <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Order Total</p>
                            <p className="text-3xl font-bold">
                                ₱{grandTotal.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                            </p>
                            <p className="text-xs text-gray-400 mt-2">
                                {items.filter(i => i.material).length} item{items.filter(i => i.material).length !== 1 ? 's' : ''}
                            </p>
                        </div>

                        <button type="submit" disabled={loading}
                            className="w-full py-3 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-xl transition-colors disabled:opacity-50">
                            {loading ? 'Creating Order...' : 'Create Order'}
                        </button>
                        <Link to="/orders"
                            className="block w-full py-3 text-center bg-white hover:bg-gray-50 text-gray-600 font-semibold text-sm rounded-xl transition-colors border border-gray-200">
                            Cancel
                        </Link>
                    </div>

                    {/* Right: Items */}
                    <div className="lg:col-span-2">
                        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">

                            {/* Header */}
                            <div className="bg-gray-50 border-b border-gray-100 px-4 py-3.5 flex items-center justify-between">
                                <h3 className="font-bold text-gray-700 text-sm">Order Items</h3>
                                <button type="button" onClick={addItem}
                                    className="flex items-center gap-1.5 text-xs font-semibold text-mitra-brown bg-mitra-gold hover:bg-mitra-gold-dark px-3 py-1.5 rounded-lg transition-colors">
                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                        <path d="M12 4v16m8-8H4" />
                                    </svg>
                                    Add Item
                                </button>
                            </div>

                            {/* Column headers */}
                            <div className="hidden sm:grid grid-cols-12 gap-2 px-4 py-2 bg-gray-50 border-b border-gray-50 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                <div className="col-span-5">Material</div>
                                <div className="col-span-2">Qty</div>
                                <div className="col-span-3">Price / Unit</div>
                                <div className="col-span-1 text-right">Subtotal</div>
                                <div className="col-span-1" />
                            </div>

                            {/* Items */}
                            <div className="divide-y divide-gray-50">
                                {items.map((item, i) => (
                                    <ItemRow
                                        key={i}
                                        index={i}
                                        item={item}
                                        materials={materials}
                                        onChange={updateItem}
                                        onRemove={removeItem}
                                        canRemove={items.length > 1}
                                    />
                                ))}
                            </div>

                            {/* Footer total */}
                            <div className="px-4 py-3 bg-gray-50 border-t border-gray-100 flex justify-end">
                                <span className="text-sm text-gray-500">
                                    Total:{' '}
                                    <span className="font-bold text-gray-800 text-base">
                                        ₱{grandTotal.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                                    </span>
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </form>
        </div>
    );
}