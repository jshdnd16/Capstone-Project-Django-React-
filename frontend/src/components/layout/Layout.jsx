// src/components/layout/Layout.jsx
// Fully responsive layout:
// - Desktop: fixed sidebar (always visible)
// - Mobile: sidebar hidden by default, opens via hamburger button
// - Scrollbar hidden on sidebar nav (scroll still works)
// - Active route highlighted with gold background
// - Audit log accessible in Admin section
// - Profile photo shown in header top-right with proper padding

import { useState, useEffect, useRef } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useQuery } from '@tanstack/react-query';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';

export default function Layout() {
    const user = useAuthStore((state) => state.user);
    const isRole = useAuthStore((state) => state.isRole);
    const logout = useAuthStore((state) => state.logout);
    const navigate = useNavigate();
    const location = useLocation();

    const [sidebarOpen, setSidebarOpen] = useState(false);
    const sidebarRef = useRef(null);

    useEffect(() => {
        setSidebarOpen(false);
    }, [location.pathname]);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (
                sidebarOpen &&
                sidebarRef.current &&
                !sidebarRef.current.contains(e.target)
            ) {
                setSidebarOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [sidebarOpen]);

    const { data: notifData } = useQuery({
        queryKey: ['unread-count'],
        queryFn: async () => {
            const res = await api.get('/auth/notifications/unread-count/');
            return res.data;
        },
        refetchInterval: 60000,
    });
    const unreadCount = notifData?.unread_count || 0;

    const handleLogout = async () => {
        try {
            const refresh = localStorage.getItem('refresh_token');
            await api.post('/auth/logout/', { refresh });
        } catch {
            // Fail silently
        }
        logout();
        navigate('/login');
        toast.success('Logged out successfully.');
    };

    const path = location.pathname;

    return (
        <div className="flex min-h-screen bg-mitra-bg">

            {/* ── MOBILE OVERLAY ────────────────────────── */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-30 lg:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* ── SIDEBAR ───────────────────────────────── */}
            <aside
                ref={sidebarRef}
                className={`
                    fixed left-0 top-0 h-screen w-64 bg-mitra-brown text-white
                    flex flex-col z-40 shadow-xl
                    transition-transform duration-300 ease-in-out
                    ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
                    lg:translate-x-0
                `}
            >
                {/* Logo */}
                <div className="px-5 py-5 border-b border-white/10 flex-shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-mitra-gold rounded-full flex items-center justify-center flex-shrink-0">
                            <span className="font-bold text-mitra-brown text-lg">M</span>
                        </div>
                        <div className="min-w-0">
                            <p className="font-bold text-mitra-gold text-sm leading-tight">MITRA</p>
                            <p className="text-gray-400 text-xs leading-tight truncate">
                                Planners & Builders
                            </p>
                        </div>
                    </div>
                </div>

                {/* User info pill */}
                <div className="px-4 py-3 border-b border-white/10 flex-shrink-0">
                    <p className="font-semibold text-sm truncate leading-tight">
                        {user?.fullname}
                    </p>
                    <span className="inline-block mt-1.5 text-xs px-2.5 py-0.5 rounded-full bg-mitra-gold text-mitra-brown font-semibold">
                        {user?.role_name}
                    </span>
                </div>

                {/* ── NAVIGATION ────────────────────────── */}
                <nav className="flex-1 overflow-y-auto hide-scrollbar py-3 px-3 space-y-0.5">

                    <NavItem
                        to="/dashboard"
                        label="Dashboard"
                        icon={<IconDashboard />}
                        current={path}
                    />

                    {/* ── SALES ── */}
                    {isRole('Admin', 'Sales', 'Warehouse') && (
                        <>
                            <SectionLabel>Sales</SectionLabel>
                            <NavItem to="/orders" label="Orders" icon={<IconOrders />} current={path} />
                            <NavItem to="/clients" label="Clients" icon={<IconClients />} current={path} />
                        </>
                    )}

                    {/* ── INVENTORY ── */}
                    {isRole('Admin', 'Warehouse', 'Sales', 'Architect') && (
                        <>
                            <SectionLabel>Inventory</SectionLabel>
                            <NavItem to="/materials" label="Materials & Stock" icon={<IconMaterials />} current={path} />
                            <NavItem to="/inventory/history" label="Transactions" icon={<IconHistory />} current={path} />
                        </>
                    )}

                    {isRole('Admin', 'Warehouse') && (
                        <NavItem to="/procurement" label="Procurement" icon={<IconCart />} current={path} />
                    )}

                    {/* ── LOGISTICS ── */}
                    {isRole('Admin', 'Sales', 'Driver') && (
                        <>
                            <SectionLabel>Logistics</SectionLabel>
                            <NavItem to="/deliveries" label="Deliveries" icon={<IconDelivery />} current={path} />
                            {isRole('Driver') && (
                                <NavItem to="/driver-dashboard" label="My Dashboard" icon={<IconMap />} current={path} />
                            )}
                        </>
                    )}

                    {/* ── ARCHITECTURE ── */}
                    {(isRole('Admin', 'Architect', 'Warehouse')) && (
                        <>
                            <SectionLabel>Architecture</SectionLabel>
                            <NavItem to="/projects" label="Projects" icon={<IconProjects />} current={path} />
                            <NavItem to="/material-requests" label="Material Requests" icon={<IconRequests />} current={path} />
                        </>
                    )}

                    {/* ── ANALYTICS ── */}
                    {isRole('Admin', 'Sales', 'Warehouse', 'Architect') && (
                        <>
                            <SectionLabel>Analytics</SectionLabel>
                            <NavItem to="/analytics" label="Analytics" icon={
                                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
                                    <path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                </svg>
                            } current={path} />
                        </>
                    )}

                    {/* ── ADMINISTRATION ── */}
                    {isRole('Admin') && (
                        <>
                            <SectionLabel>Administration</SectionLabel>
                            <NavItem to="/users" label="User Accounts" icon={<IconUsers />} current={path} />
                            <NavItem to="/audit-log" label="Audit Log" icon={<IconAudit />} current={path} />
                        </>
                    )}
                </nav>

                {/* Logout */}
                <div className="p-3 border-t border-white/10 flex-shrink-0">
                    <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-400 hover:bg-red-900/60 hover:text-white transition-colors group"
                    >
                        <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                        <span>Logout</span>
                    </button>
                </div>
            </aside>

            {/* ── MAIN CONTENT AREA ─────────────────────── */}
            <div className="flex-1 flex flex-col min-h-screen lg:ml-64">

                {/* Top Header Bar */}
                <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm">
                    <div className="flex items-center gap-3 px-4 py-3">

                        {/* Hamburger button — mobile only */}
                        <button
                            onClick={() => setSidebarOpen(true)}
                            className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors flex-shrink-0"
                            aria-label="Open menu"
                        >
                            <svg className="w-5 h-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>

                        {/* Page breadcrumb */}
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-gray-700 truncate">
                                {getPageTitle(path)}
                            </p>
                        </div>

                        {/* Notification bell */}
                        <Link
                            to="/notifications"
                            className="relative p-2 rounded-lg hover:bg-gray-100 transition-colors flex-shrink-0"
                            aria-label="Notifications"
                        >
                            <svg className="w-5 h-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                            </svg>
                            {unreadCount > 0 && (
                                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                                    {unreadCount > 9 ? '9+' : unreadCount}
                                </span>
                            )}
                        </Link>

                        {/* ── User avatar with profile photo + extra padding ── */}
                        <div className="flex items-center gap-2 flex-shrink-0">
                            {user?.profile_photo_url ? (
                                <img
                                    src={user.profile_photo_url}
                                    alt={user.fullname}
                                    className="w-8 h-8 rounded-full object-cover border-2 border-mitra-gold/40"
                                    onError={e => { e.target.style.display = 'none'; }}
                                />
                            ) : (
                                <div className="w-8 h-8 rounded-full bg-mitra-gold flex items-center justify-center flex-shrink-0">
                                    <span className="text-mitra-brown font-bold text-sm">
                                        {user?.fullname?.charAt(0)?.toUpperCase()}
                                    </span>
                                </div>
                            )}
                            <span className="text-sm font-medium text-gray-700 hidden sm:block">
                                {user?.fullname?.split(' ')[0]}
                            </span>
                        </div>
                    </div>
                </header>

                {/* Page Content */}
                <main className="flex-1 p-4 sm:p-6">
                    <Outlet />
                </main>

                {/* Footer */}
                <footer className="text-center text-xs text-gray-400 py-3 border-t border-gray-100 px-4">
                    Mitra Planners and Builders Corporation — Quezon Province
                </footer>
            </div>
        </div>
    );
}

// ── SUB-COMPONENTS ────────────────────────────────────────

function SectionLabel({ children }) {
    return (
        <p className="px-3 pt-4 pb-1.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">
            {children}
        </p>
    );
}

function NavItem({ to, label, icon, current }) {
    const isActive = current === to;

    return (
        <Link
            to={to}
            className={`
                flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm
                transition-all duration-150 group relative
                ${isActive
                    ? 'bg-mitra-gold text-mitra-brown font-semibold shadow-sm'
                    : 'text-gray-300 hover:bg-white/10 hover:text-white'
                }
            `}
        >
            {isActive && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-mitra-brown rounded-r-full" />
            )}
            <span className={`flex-shrink-0 w-4 h-4 transition-colors ${isActive ? 'text-mitra-brown' : 'text-gray-400 group-hover:text-white'
                }`}>
                {icon}
            </span>
            <span className="truncate">{label}</span>
        </Link>
    );
}

function getPageTitle(path) {
    const titles = {
        '/dashboard': 'Dashboard',
        '/orders': 'Sales Orders',
        '/clients': 'Clients',
        '/materials': 'Materials & Stock',
        '/inventory': 'Materials & Stock',
        '/inventory/history': 'Transaction History',
        '/procurement': 'Procurement',
        '/deliveries': 'Deliveries',
        '/driver-dashboard': 'Driver Dashboard',
        '/projects': 'Architecture Projects',
        '/material-requests': 'Material Requests',
        '/users': 'User Accounts',
        '/audit-log': 'Audit Log',
        '/notifications': 'Notifications',
        '/analytics': 'Analytics & Forecasting',
    };
    if (titles[path]) return titles[path];
    for (const [key, val] of Object.entries(titles)) {
        if (path.startsWith(key + '/')) return val;
    }
    return 'Mitra PWA';
}

// ── ICONS ──────────────────────────────────────────────────

const IconDashboard = () => (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
        <path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </svg>
);
const IconOrders = () => (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
        <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
);
const IconClients = () => (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
        <path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
);
const IconMaterials = () => (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
        <path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10" />
    </svg>
);
const IconStock = () => (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
        <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
    </svg>
);
const IconHistory = () => (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
        <path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
);
const IconCart = () => (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
        <path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
);
const IconDelivery = () => (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
        <path d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
    </svg>
);
const IconMap = () => (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
        <path d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
    </svg>
);
const IconProjects = () => (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
        <path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
    </svg>
);
const IconRequests = () => (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
        <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
    </svg>
);
const IconUsers = () => (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
        <path d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
    </svg>
);
const IconAudit = () => (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
        <path d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
);