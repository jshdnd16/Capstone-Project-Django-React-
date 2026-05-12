// src/pages/sales/OrderEditPage.jsx
// Allows editing items on a Pending order.

import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import api from '../../api/axios';

const fmt = (n) => `₱${Number(n).toLocaleString('en-PH', { minimumFractionDigits: 0 })}`;

function ItemRow({ index, item, materials, onChange, onRemove, canRemove }) {
    const subtotal = (Number(item.quantity) || 0) * (Number(item.price_at_sale) || 0);

    const handleMaterialChange = (matId) => {
        const mat = materials.find(m => m.id === Number(matId));
        onChange(index, { ...item, material: matId, price_at_sale: mat ? String(mat.selling_price) : item.price_at_sale });
    };

    return (
        <div className="grid grid-cols-12 gap-2 items-center py-2.5 px-4 border-b border-gray-50 last:border-0">
            <div className="col-span-12 sm:col-span-5">
                <select className="form-input text-sm" value={item.material}
                    onChange={e => handleMaterialChange(e.target.value)} required>
                    <option value="">— Select Material —</option>
                    {materials.map(m => (
                        <option key={m.id} value={m.id}>{m.name} ({m.unit}){m.current_stock != null ? ` · ${m.current_stock}` : ''}</option>
                    ))}
                </select>
            </div>
            <div className="col-span-4 sm:col-span-2">
                <input type="number" min="1" placeholder="Qty" className="form-input text-sm"
                    value={item.quantity} onChange={e => onChange(index, { ...item, quantity: e.target.value })} required />
            </div>
            <div className="col-span-4 sm:col-span-3">
                <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs">₱</span>
                    <input type="number" min="0.01" step="0.01" placeholder="0.00" className="form-input text-sm pl-6"
                        value={item.price_at_sale} onChange={e => onChange(index, { ...item, price_at_sale: e.target.value })} required />
                </div>
            </div>
            <div className="col-span-3 sm:col-span-1 text-right font-mono text-xs font-bold text-gray-600">
                {subtotal > 0 ? fmt(subtotal) : '—'}
            </div>
            <div className="col-span-1 flex justify-center">
                {canRemove && (
                    <button type="button" onClick={() => onRemove(index)}
                        className="w-6 h-6 flex items-center justify-center text-gray-300 hover:text-red-500 hover:bg-red-50 rounded transition-colors">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                )}
            </div>
        </div>
    );
}

export default function OrderEditPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(false);

    const { data: order, isLoading: orderLoading } = useQuery({
        queryKey: ['order', id],
        queryFn: () => api.get(`/orders/${id}/`).then(r => r.data),
    });

    const { data: materialsData } = useQuery({
        queryKey: ['materials-active'],
        queryFn: () => api.get('/materials/?active=true').then(r => r.data?.results || r.data || []),
    });
    const materials = materialsData || [];

    // Pre-populate with existing order items
    useEffect(() => {
        if (order?.items?.length) {
            setItems(order.items.map(item => ({
                material: String(item.material),
                quantity: String(item.quantity),
                price_at_sale: String(item.price_at_sale),
            })));
        }
    }, [order]);

    const addItem = () => setItems(p => [...p, { material: '', quantity: '', price_at_sale: '' }]);
    const removeItem = (i) => setItems(p => p.filter((_, idx) => idx !== i));
    const updateItem = (i, updated) => setItems(p => p.map((item, idx) => idx === i ? updated : item));

    const grandTotal = items.reduce((sum, item) =>
        sum + (Number(item.quantity) || 0) * (Number(item.price_at_sale) || 0), 0
    );

    const handleSubmit = async (e) => {
        e.preventDefault();
        const validItems = items.filter(i => i.material && i.quantity && i.price_at_sale);
        if (!validItems.length) { toast.error('Add at least one item.'); return; }

        setLoading(true);
        try {
            await api.patch(`/orders/${id}/items/`, {
                items: validItems.map(i => ({
                    material: Number(i.material),
                    quantity: Number(i.quantity),
                    price_at_sale: Number(i.price_at_sale),
                })),
            });
            toast.success('Order items updated.');
            navigate(`/orders/${id}`);
        } catch (err) {
            const errors = err.response?.data;
            if (errors && typeof errors === 'object') {
                Object.entries(errors).forEach(([k, v]) =>
                    toast.error(`${Array.isArray(v) ? v[0] : v}`)
                );
            } else {
                toast.error('Failed to update items.');
            }
        } finally {
            setLoading(false);
        }
    };

    if (orderLoading) return (
        <div className="flex items-center justify-center py-24">
            <p className="text-gray-400 text-sm">Loading order...</p>
        </div>
    );

    if (!order) return <div className="text-center py-24"><p className="text-gray-500">Order not found.</p></div>;

    if (!order.can_edit_items) return (
        <div className="max-w-lg mx-auto mt-12 bg-white rounded-xl border border-red-200 p-8 text-center">
            <p className="text-red-600 font-semibold mb-2">Cannot Edit Items</p>
            <p className="text-sm text-gray-500 mb-4">Order #{id} is "{order.status}". Only Pending orders can have items edited.</p>
            <Link to={`/orders/${id}`} className="text-mitra-gold hover:underline text-sm font-semibold">← Back to Order</Link>
        </div>
    );

    return (
        <div className="max-w-3xl space-y-5">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-xs text-gray-400">
                <Link to="/orders" className="hover:text-mitra-gold">Orders</Link>
                <span>›</span>
                <Link to={`/orders/${id}`} className="hover:text-mitra-gold">Order #{id}</Link>
                <span>›</span>
                <span className="text-gray-600">Edit Items</span>
            </div>

            <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-800">Edit Items — Order #{id}</h2>
                <span className="px-3 py-1 bg-yellow-100 text-yellow-800 text-xs font-bold rounded-full">
                    {order.status} · {order.client_name}
                </span>
            </div>

            <form onSubmit={handleSubmit}>
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                    {/* Header */}
                    <div className="flex items-center justify-between bg-gray-50 border-b border-gray-100 px-4 py-3.5">
                        <h3 className="font-bold text-gray-700 text-sm">Order Items</h3>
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
                        <div className="col-span-2">Qty</div>
                        <div className="col-span-3">Price/Unit</div>
                        <div className="col-span-1 text-right">Subtotal</div>
                        <div className="col-span-1" />
                    </div>

                    {/* Item rows */}
                    <div>
                        {items.map((item, i) => (
                            <ItemRow key={i} index={i} item={item} materials={materials}
                                onChange={updateItem} onRemove={removeItem} canRemove={items.length > 1} />
                        ))}
                    </div>

                    {/* Footer total */}
                    <div className="px-4 py-3 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
                        <p className="text-xs text-gray-400">
                            {items.filter(i => i.material).length} item{items.filter(i => i.material).length !== 1 ? 's' : ''}
                        </p>
                        <p className="text-sm text-gray-600">
                            Total: <span className="font-bold text-gray-900 font-mono">
                                ₱{grandTotal.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                            </span>
                        </p>
                    </div>
                </div>

                <div className="flex gap-3 mt-4">
                    <button type="submit" disabled={loading}
                        className="px-6 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-xl disabled:opacity-50">
                        {loading ? 'Saving...' : 'Save Changes'}
                    </button>
                    <Link to={`/orders/${id}`}
                        className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-xl">
                        Cancel
                    </Link>
                </div>
            </form>
        </div>
    );
}