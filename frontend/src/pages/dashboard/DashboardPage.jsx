// // src/pages/dashboard/DashboardPage.jsx
// // Phase 1 version — simple welcome page.
// // Charts and stats will be added in Phase 7.

// import { useQuery } from '@tanstack/react-query';
// import api from '../../api/axios';
// import useAuthStore from '../../store/authStore';

// export default function DashboardPage() {
//     const user = useAuthStore((state) => state.user);

//     // This will call the analytics endpoint later
//     // For now it shows a simple welcome screen
//     const { data: stats } = useQuery({
//         queryKey: ['dashboard-stats'],
//         queryFn: async () => {
//             // Analytics endpoint doesn't exist yet — will return empty for now
//             try {
//                 const res = await api.get('/analytics/dashboard/');
//                 return res.data;
//             } catch {
//                 return {};
//             }
//         },
//     });

//     return (
//         <div className="max-w-4xl">
//             {/* Welcome banner */}
//             <div className="bg-mitra-brown rounded-2xl p-8 text-white mb-6">
//                 <h2 className="text-2xl font-bold mb-1">
//                     Good day, {user?.fullname} 👋
//                 </h2>
//                 <p className="text-gray-400 text-sm">
//                     Welcome to the Mitra Management System.
//                 </p>
//                 <div className="mt-4 flex items-center gap-3">
//                     <span className="px-3 py-1 bg-mitra-gold text-mitra-brown rounded-full text-sm font-bold">
//                         {user?.role_name}
//                     </span>
//                     <span className="text-gray-400 text-sm">
//                         {user?.department} Department
//                     </span>
//                 </div>
//             </div>

//             {/* System status */}
//             <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
//                 <h3 className="font-bold text-gray-700 mb-4 flex items-center gap-2">
//                     <span className="w-6 h-6 bg-mitra-gold rounded flex items-center justify-center">
//                         <svg className="w-3.5 h-3.5 text-mitra-brown" fill="none" viewBox="0 0 24 24"
//                             stroke="currentColor" strokeWidth={2.5}>
//                             <path d="M5 13l4 4L19 7" />
//                         </svg>
//                     </span>
//                     System Status — Phase 1
//                 </h3>
//                 <div className="space-y-3">
//                     {[
//                         { label: 'Authentication & User Management', done: true },
//                         { label: 'Role-based Access Control', done: true },
//                         { label: 'Audit Logging', done: true },
//                         { label: 'Materials & Inventory', done: false },
//                         { label: 'Customer Sales & Orders', done: false },
//                         { label: 'Delivery & Live Tracking', done: false },
//                         { label: 'Architecture & BOQ', done: false },
//                         { label: 'Procurement', done: false },
//                         { label: 'Analytics & Forecasting', done: false },
//                     ].map((item, i) => (
//                         <div key={i} className="flex items-center gap-3 text-sm">
//                             <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
//                                 item.done ? 'bg-green-500' : 'bg-gray-300'
//                             }`} />
//                             <span className={item.done ? 'text-gray-700' : 'text-gray-400'}>
//                                 {item.label}
//                             </span>
//                             {item.done && (
//                                 <span className="ml-auto text-xs font-semibold text-green-600">
//                                     ✓ Complete
//                                 </span>
//                             )}
//                         </div>
//                     ))}
//                 </div>
//             </div>
//         </div>
//     );
// }

// src/pages/dashboard/DashboardPage.jsx

import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import SalesRevenueChart from '../../components/charts/SalesRevenueChart';
import { StockStatusChart } from '../../components/charts/InventoryCharts';
import DeliveryChart from '../../components/charts/DeliveryChart';
import OrderStatusChart from '../../components/charts/OrderStatusChart';

const fmt    = (n) => `₱${Number(n).toLocaleString('en-PH', { maximumFractionDigits: 0 })}`;
const fmtFull = (n) => `₱${Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;

function StatCard({ title, value, sub, color = 'default', icon, to, change }) {
    const colors = {
        default: { bg: 'bg-white',      text: 'text-gray-800',   border: 'border-gray-100' },
        red:     { bg: 'bg-red-50',     text: 'text-red-600',    border: 'border-red-200'  },
        yellow:  { bg: 'bg-yellow-50',  text: 'text-yellow-600', border: 'border-yellow-200' },
        green:   { bg: 'bg-green-50',   text: 'text-green-700',  border: 'border-green-200' },
        gold:    { bg: 'bg-amber-50',   text: 'text-amber-700',  border: 'border-amber-200' },
        blue:    { bg: 'bg-blue-50',    text: 'text-blue-700',   border: 'border-blue-200'  },
        purple:  { bg: 'bg-purple-50',  text: 'text-purple-700', border: 'border-purple-200' },
    };
    const c = colors[color] || colors.default;
    const card = (
        <div className={`${c.bg} rounded-xl p-4 border ${c.border} shadow-sm hover:shadow-md transition-all`}>
            <div className="flex items-start justify-between mb-2">
                <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{title}</p>
                    <p className={`text-2xl font-bold mt-1 ${c.text}`}>{value ?? '—'}</p>
                </div>
                {icon && (
                    <span className={`text-2xl opacity-80`}>{icon}</span>
                )}
            </div>
            {sub && <p className="text-xs text-gray-400">{sub}</p>}
            {change != null && (
                <p className={`text-xs font-semibold mt-1 ${change >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                    {change >= 0 ? '▲' : '▼'} {Math.abs(change)}% vs last month
                </p>
            )}
        </div>
    );
    return to ? <Link to={to}>{card}</Link> : card;
}

export default function DashboardPage() {
    const user   = useAuthStore(s => s.user);
    const isRole = useAuthStore(s => s.isRole);

    const { data: stats } = useQuery({
        queryKey: ['dashboard-stats'],
        queryFn: () => api.get('/analytics/dashboard/').then(r => r.data),
        refetchInterval: 60_000,
    });

    const today = new Date().toLocaleDateString('en-PH', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });

    return (
        <div className="space-y-6">

            {/* Welcome banner */}
            <div className="bg-mitra-brown rounded-2xl px-6 py-5 flex items-center justify-between flex-wrap gap-4">
                <div>
                    <h2 className="text-xl font-bold text-white">
                        Good day, {user?.fullname?.split(' ')[0]} 👋
                    </h2>
                    <p className="text-gray-400 text-sm mt-0.5">{today}</p>
                    <span className="inline-block mt-2 px-3 py-0.5 bg-mitra-gold text-mitra-brown text-xs font-bold rounded-full">
                        {user?.role_name}
                    </span>
                </div>
                <div className="flex gap-2 flex-wrap">
                    {isRole('Admin', 'Sales') && (
                        <Link to="/orders/create"
                            className="px-3 py-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown text-xs font-bold rounded-lg transition-colors">
                            + New Order
                        </Link>
                    )}
                    {isRole('Admin', 'Warehouse') && (
                        <Link to="/procurement/create"
                            className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-lg transition-colors">
                            🛒 New PO
                        </Link>
                    )}
                    <Link to="/analytics"
                        className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-lg transition-colors">
                        📊 Analytics
                    </Link>
                </div>
            </div>

            {/* Stat cards — role-based */}
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">

                {isRole('Admin', 'Sales') && (
                    <>
                        <StatCard
                            title="Month Revenue"
                            value={stats?.month_revenue != null ? fmt(stats.month_revenue) : null}
                            sub="Completed orders this month"
                            color="gold"
                            icon="💰"
                            to="/orders"
                            change={stats?.revenue_change_pct}
                        />
                        <StatCard
                            title="Pending Orders"
                            value={stats?.pending_orders}
                            sub="Awaiting confirmation"
                            color={stats?.pending_orders > 10 ? 'yellow' : 'default'}
                            icon="📋"
                            to="/orders?status=Pending"
                        />
                        <StatCard
                            title="Today's Orders"
                            value={stats?.today_orders}
                            sub="Created today"
                            color="blue"
                            icon="📅"
                            to="/orders"
                        />
                        <StatCard
                            title="Unpaid Orders"
                            value={stats?.unpaid_count}
                            sub="Awaiting payment"
                            color={stats?.unpaid_count > 5 ? 'red' : 'default'}
                            icon="💸"
                            to="/orders"
                        />
                    </>
                )}

                {isRole('Admin', 'Warehouse', 'Sales', 'Architect') && (
                    <>
                        <StatCard
                            title="Out of Stock"
                            value={stats?.out_of_stock_count}
                            sub="Need immediate reorder"
                            color={stats?.out_of_stock_count > 0 ? 'red' : 'default'}
                            icon="🚨"
                            to="/inventory"
                        />
                        <StatCard
                            title="Low Stock"
                            value={stats?.low_stock_count}
                            sub="Below reorder level"
                            color={stats?.low_stock_count > 3 ? 'yellow' : 'default'}
                            icon="⚠️"
                            to="/inventory"
                        />
                        {isRole('Admin', 'Warehouse') && (
                            <StatCard
                                title="Stock Value"
                                value={stats?.total_stock_value != null ? fmt(stats.total_stock_value) : null}
                                sub="Total inventory worth"
                                color="green"
                                icon="📦"
                                to="/inventory"
                            />
                        )}
                    </>
                )}

                {isRole('Admin', 'Sales', 'Driver', 'Warehouse') && (
                    <>
                        <StatCard
                            title="Today's Deliveries"
                            value={stats?.todays_deliveries}
                            sub="Scheduled or in transit"
                            color="purple"
                            icon="🚚"
                            to="/deliveries"
                        />
                        {stats?.deliveries_received > 0 && (
                            <StatCard
                                title="Received Today"
                                value={stats.deliveries_received}
                                sub="Delivered successfully"
                                color="green"
                                icon="✅"
                                to="/deliveries"
                            />
                        )}
                    </>
                )}

                {isRole('Admin', 'Architect') && (
                    <>
                        <StatCard
                            title="Active Projects"
                            value={stats?.active_projects}
                            sub="Currently in progress"
                            color="blue"
                            icon="🏗️"
                            to="/projects"
                        />
                        <StatCard
                            title="Pending Requests"
                            value={stats?.pending_requests}
                            sub="Awaiting approval"
                            color={stats?.pending_requests > 0 ? 'yellow' : 'default'}
                            icon="📝"
                            to="/material-requests"
                        />
                    </>
                )}

                {isRole('Admin', 'Warehouse') && (
                    <>
                        <StatCard
                            title="Active POs"
                            value={stats?.active_procurement}
                            sub="Draft to Shipped"
                            color="blue"
                            icon="🛒"
                            to="/procurement"
                        />
                        {stats?.pending_receipt > 0 && (
                            <StatCard
                                title="Pending Receipt"
                                value={stats.pending_receipt}
                                sub="Shipped, awaiting receipt"
                                color="yellow"
                                icon="📬"
                                to="/procurement"
                            />
                        )}
                    </>
                )}
            </div>

            {/* Charts — role-based */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {isRole('Admin', 'Sales')                          && <SalesRevenueChart months={6} />}
                {isRole('Admin', 'Warehouse', 'Sales', 'Architect') && <StockStatusChart />}
                {isRole('Admin', 'Sales', 'Warehouse', 'Driver')    && <DeliveryChart />}
                {isRole('Admin', 'Sales')                           && <OrderStatusChart />}
            </div>

            {/* Quick links section */}
            <div>
                <h3 className="text-sm font-bold text-gray-700 mb-3 uppercase tracking-wide">Quick Actions</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
                    {[
                        { to: '/orders/create',      icon: '📋', label: 'New Order',      roles: ['Admin','Sales'] },
                        { to: '/clients',            icon: '👥', label: 'Clients',         roles: ['Admin','Sales'] },
                        { to: '/inventory',          icon: '📦', label: 'Stock Levels',    roles: ['Admin','Warehouse','Sales','Architect'] },
                        { to: '/deliveries/create',  icon: '🚚', label: 'Schedule Del.',   roles: ['Admin','Sales','Warehouse'] },
                        { to: '/procurement/create', icon: '🛒', label: 'New PO',          roles: ['Admin','Warehouse'] },
                        { to: '/projects',           icon: '🏗️', label: 'Projects',        roles: ['Admin','Architect'] },
                        { to: '/material-requests',  icon: '📝', label: 'Mat. Requests',   roles: ['Admin','Architect','Warehouse'] },
                        { to: '/analytics',          icon: '📊', label: 'Analytics',       roles: ['Admin','Sales','Warehouse','Architect'] },
                        { to: '/inventory/history',  icon: '📜', label: 'Transactions',    roles: ['Admin','Warehouse','Sales'] },
                        { to: '/audit-log',          icon: '🔍', label: 'Audit Log',       roles: ['Admin'] },
                        { to: '/users',              icon: '👤', label: 'Users',            roles: ['Admin'] },
                        { to: '/driver-dashboard',   icon: '🗺️', label: 'My Deliveries',   roles: ['Driver'] },
                    ].filter(l => isRole(...l.roles)).map(l => (
                        <Link key={l.to} to={l.to}
                            className="flex flex-col items-center gap-2 px-3 py-3 bg-white border border-gray-100 rounded-xl hover:border-mitra-gold hover:bg-amber-50 transition-all shadow-sm group">
                            <span className="text-2xl">{l.icon}</span>
                            <span className="text-xs font-semibold text-gray-600 group-hover:text-mitra-brown text-center leading-tight">
                                {l.label}
                            </span>
                        </Link>
                    ))}
                </div>
            </div>
        </div>
    );
}