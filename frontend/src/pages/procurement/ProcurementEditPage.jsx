// src/pages/procurement/ProcurementEditPage.jsx
// Edit items on a Draft procurement order.

import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import api from '../../api/axios';

const fmt = (n) => `₱${Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;

export default function ProcurementEditPage() {
    const { id }    = useParams();
    const navigate  = useNavigate();
    const [items, setItems]     = useState([]);
    const [loading, setLoading] = useState(false);

    const { data: order, isLoading } = useQuery({
        queryKey: ['procurement', id],
        queryFn: () => api.get(`/procurement/${id}/`).then(r => r.data),
    });

    const { data: materialsData } = useQuery({
        queryKey: ['materials-active'],
        queryFn: () => api.get('/materials/?active=true').then(r => r.data?.results || r.data || []),
    });
    const materials = materialsData || [];

    useEffect(() => {
        if (order?.items?.length) {
            setItems(order.items.map(i => ({
                material:    String(i.material),
                ordered_qty: String(i.ordered_qty),
                unit_cost:   String(i.unit_cost),
            })));
        }
    }, [order]);

    const addItem    = ()  => setItems(p => [...p, { material: '', ordered_qty: '', unit_cost: '' }]);
    const removeItem = (i) => setItems(p => p.filter((_, idx) => idx !== i));
    const updateItem = (i, k, v) => setItems(p => p.map((item, idx) => {
        if (idx !== i) return item;
        const updated = { ...item, [k]: v };
        if (k === 'material') {
            const mat = materials.find(m => m.id === Number(v));
            if (mat) updated.unit_cost = String(mat.current_cost);
        }
        return updated;
    }));

    const grandTotal = items.reduce((s, i) => s + (Number(i.ordered_qty) || 0) * (Number(i.unit_cost) || 0), 0);

    const handleSubmit = async (e) => {
        e.preventDefault();
        const validItems = items.filter(i => i.material && i.ordered_qty && i.unit_cost);
        if (!validItems.length) { toast.error('Add at least one item.'); return; }
        setLoading(true);
        try {
            await api.patch(`/procurement/${id}/items/`, {
                items: validItems.map(i => ({
                    material:    Number(i.material),
                    ordered_qty: Number(i.ordered_qty),
                    unit_cost:   Number(i.unit_cost),
                })),
            });
            toast.success('Order items updated.');
            navigate(`/procurement/${id}`);
        } catch (err) {
            const errors = err.response?.data;
            if (errors && typeof errors === 'object') {
                Object.values(errors).flat().forEach(m => toast.error(String(m)));
            } else {
                toast.error('Failed to update items.');
            }
        } finally {
            setLoading(false);
        }
    };

    if (isLoading) return <div className="flex items-center justify-center py-24"><p className="text-gray-400 text-sm">Loading...</p></div>;
    if (!order?.is_editable) return (
        <div className="max-w-lg mx-auto mt-12 bg-white rounded-xl border border-red-200 p-8 text-center">
            <p className="text-red-600 font-semibold mb-2">Cannot Edit Items</p>
            <p className="text-sm text-gray-500 mb-4">Only Draft orders can have items edited.</p>
            <Link to={`/procurement/${id}`} className="text-mitra-gold hover:underline text-sm font-semibold">← Back to Order</Link>
        </div>
    );

    return (
        <div className="max-w-3xl space-y-5">
            <div className="flex items-center gap-2 text-xs text-gray-400">
                <Link to="/procurement" className="hover:text-mitra-gold">Procurement</Link>
                <span>›</span>
                <Link to={`/procurement/${id}`} className="hover:text-mitra-gold">{order.po_number}</Link>
                <span>›</span>
                <span className="text-gray-600">Edit Items</span>
            </div>

            <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-800">Edit Items — {order.po_number}</h2>
                <span className="px-3 py-1 bg-gray-100 text-gray-600 text-xs font-bold rounded-full">
                    {order.supplier_name} · Draft
                </span>
            </div>

            <form onSubmit={handleSubmit}>
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className="flex items-center justify-between bg-gray-50 border-b border-gray-100 px-4 py-3">
                        <h3 className="font-bold text-gray-700 text-sm">Items</h3>
                        <button type="button" onClick={addItem}
                            className="flex items-center gap-1.5 text-xs font-semibold text-mitra-brown bg-mitra-gold hover:bg-mitra-gold-dark px-3 py-1.5 rounded-lg">
                            + Add Item
                        </button>
                    </div>

                    <div className="hidden sm:grid grid-cols-12 gap-2 px-4 py-2 bg-gray-50 border-b text-xs font-semibold text-gray-500 uppercase tracking-wide">
                        <div className="col-span-5">Material</div>
                        <div className="col-span-2 text-center">Qty</div>
                        <div className="col-span-3">Unit Cost</div>
                        <div className="col-span-1 text-right">Total</div>
                        <div className="col-span-1" />
                    </div>

                    <div className="max-h-96 overflow-y-auto">
                        {items.map((item, i) => {
                            const subtotal = (Number(item.ordered_qty) || 0) * (Number(item.unit_cost) || 0);
                            return (
                                <div key={i} className="grid grid-cols-12 gap-2 items-center py-2 px-4 border-b border-gray-50 last:border-0">
                                    <div className="col-span-12 sm:col-span-5">
                                        <select className="form-input text-xs py-1.5" value={item.material}
                                            onChange={e => updateItem(i, 'material', e.target.value)} required>
                                            <option value="">— Select —</option>
                                            {materials.map(m => (
                                                <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="col-span-4 sm:col-span-2">
                                        <input type="number" min="1" className="form-input text-xs py-1.5 text-center"
                                            value={item.ordered_qty}
                                            onChange={e => updateItem(i, 'ordered_qty', e.target.value)} />
                                    </div>
                                    <div className="col-span-4 sm:col-span-3">
                                        <div className="relative">
                                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-xs">₱</span>
                                            <input type="number" min="0.01" step="0.01" className="form-input text-xs py-1.5 pl-5"
                                                value={item.unit_cost}
                                                onChange={e => updateItem(i, 'unit_cost', e.target.value)} />
                                        </div>
                                    </div>
                                    <div className="col-span-3 sm:col-span-1 text-right font-mono text-xs font-bold text-gray-600">
                                        {subtotal > 0 ? `₱${Math.round(subtotal).toLocaleString()}` : '—'}
                                    </div>
                                    <div className="col-span-1 flex justify-center">
                                        {items.length > 1 && (
                                            <button type="button" onClick={() => removeItem(i)}
                                                className="w-5 h-5 flex items-center justify-center text-gray-300 hover:text-red-500 rounded">
                                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                                    <path d="M6 18L18 6M6 6l12 12" />
                                                </svg>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-t border-gray-100">
                        <p className="text-xs text-gray-400">{items.filter(i => i.material).length} items</p>
                        <p className="text-sm font-bold text-gray-800 font-mono">{fmt(grandTotal)}</p>
                    </div>
                </div>

                <div className="flex gap-3 mt-4">
                    <button type="submit" disabled={loading}
                        className="px-6 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-xl disabled:opacity-50">
                        {loading ? 'Saving...' : 'Save Changes'}
                    </button>
                    <Link to={`/procurement/${id}`}
                        className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-xl">
                        Cancel
                    </Link>
                </div>
            </form>
        </div>
    );
}