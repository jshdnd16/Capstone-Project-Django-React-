// src/App.jsx

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { useEffect } from 'react';

import useAuthStore from './store/authStore';
import api from './api/axios';

import Layout from './components/layout/Layout';
import LoginPage from './pages/auth/LoginPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import AuditLogPage from './pages/admin/AuditLogPage';
import MaterialsInventoryPage from './pages/materials/MaterialsInventoryPage';
import TransactionHistoryPage from './pages/inventory/TransactionHistoryPage';
import UserManagementPage from './pages/admin/UserManagementPage';

// Phase 3
import ClientsPage from './pages/sales/ClientsPage';
import OrderListPage from './pages/sales/OrderListPage';
import OrderCreatePage from './pages/sales/OrderCreatePage';
import OrderDetailPage from './pages/sales/OrderDetailPage';

import CategoriesPage from './pages/materials/CategoriesPage';
import SuppliersPage from './pages/materials/SuppliersPage';
import UnitsPage from './pages/materials/UnitsPage';
import OrderEditPage from './pages/sales/OrderEditPage';

// Phase 4
import ProjectsPage from './pages/architecture/ProjectsPage';
import ProjectDetailPage from './pages/architecture/ProjectDetailPage';
import MaterialRequestsPage from './pages/architecture/MaterialRequestsPage';

// Phase 4
import DeliveryListPage from './pages/delivery/DeliveryListPage';
import DeliveryDetailPage from './pages/delivery/DeliveryDetailPage';
import DeliveryCreatePage from './pages/delivery/DeliveryCreatePage';
import DeliveryMapPage from './pages/delivery/DeliveryMapPage';
import DriverDashboardPage from './pages/delivery/DriverDashboardPage';

// Phase 6
import ProcurementPage from './pages/procurement/ProcurementPage';
import ProcurementCreatePage from './pages/procurement/ProcurementCreatePage';
import ProcurementDetailPage from './pages/procurement/ProcurementDetailPage';
import ProcurementEditPage from './pages/procurement/ProcurementEditPage';
import AnalyticsPage from './pages/analytics/AnalyticsPage';


const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: 1, staleTime: 30000 } },
});

function PrivateRoute({ children }) {
    const isAuthenticated = useAuthStore((s) => s.isAuthenticated());
    return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function RoleRoute({ children, allowedRoles }) {
    const user = useAuthStore((s) => s.user);
    if (!user) return <Navigate to="/login" replace />;
    if (user.is_superuser || allowedRoles.includes(user.role_name)) return children;
    return <Navigate to="/dashboard" replace />;
}

function AppContent() {
    const setUser = useAuthStore((s) => s.setUser);
    const logout = useAuthStore((s) => s.logout);
    const user = useAuthStore((s) => s.user);

    useEffect(() => {
        const token = localStorage.getItem('access_token');
        if (token && !user) {
            api.get('/auth/me/')
                .then((res) => setUser(res.data))
                .catch(() => logout());
        }
    }, []);

    return (
        <BrowserRouter>
            <Toaster
                position="top-center"
                toastOptions={{
                    duration: 3500,
                    style: {
                        borderRadius: '12px',
                        fontSize: '14px',
                        fontWeight: '500',
                        maxWidth: '420px',
                        boxShadow: '0 10px 40px rgba(0,0,0,0.15)',
                    },
                    success: {
                        iconTheme: { primary: '#22c55e', secondary: '#fff' },
                    },
                    error: {
                        iconTheme: { primary: '#ef4444', secondary: '#fff' },
                    },
                }}
            />
            <Routes>
                <Route path="/login" element={<LoginPage />} />

                <Route path="/" element={
                    <PrivateRoute><Layout /></PrivateRoute>
                }>
                    <Route index element={<Navigate to="/dashboard" replace />} />
                    <Route path="dashboard" element={<DashboardPage />} />

                    {/* Admin */}
                    <Route path="audit-log" element={
                        <RoleRoute allowedRoles={['Admin']}>
                            <AuditLogPage />
                        </RoleRoute>
                    } />

                    {/* Phase 2 — Materials */}
                    {/* <Route path="materials" element={<MaterialsPage />} />
                    <Route path="categories" element={<ComingSoon title="Categories" />} />
                    <Route path="suppliers" element={<ComingSoon title="Suppliers" />} /> */}

                    {/* Phase 2 — Inventory */}
                    {/* <Route path="inventory" element={<InventoryPage />} />
                    <Route path="inventory/history" element={<TransactionHistoryPage />} /> */}

                    {/* Phase 3+ placeholders */}
                    {/* <Route path="orders/*" element={<ComingSoon title="Sales Orders" />} />
                    <Route path="clients/*" element={<ComingSoon title="Clients" />} />
                    <Route path="procurement/*" element={<ComingSoon title="Procurement" />} />
                    <Route path="deliveries/*" element={<ComingSoon title="Deliveries" />} />
                    <Route path="driver-dashboard" element={<ComingSoon title="Driver Dashboard" />} />
                    <Route path="projects/*" element={<ComingSoon title="Projects" />} />
                    <Route path="material-requests/*" element={<ComingSoon title="Material Requests" />} />
                    <Route path="users" element={
                        <RoleRoute allowedRoles={['Admin']}>
                            <UserManagementPage />
                        </RoleRoute>
                    } />
                    <Route path="notifications" element={<ComingSoon title="Notifications" />} /> */}

                    {/* Phase 2 */}
                    <Route path="materials" element={<MaterialsInventoryPage />} />
                    <Route path="inventory" element={<MaterialsInventoryPage />} />
                    <Route path="inventory/history" element={<TransactionHistoryPage />} />

                    {/* Phase 3 — Sales */}
                    <Route path="orders" element={<OrderListPage />} />
                    <Route path="orders/create" element={
                        <RoleRoute allowedRoles={['Admin', 'Sales']}>
                            <OrderCreatePage />
                        </RoleRoute>
                    } />
                    <Route path="orders/:id" element={<OrderDetailPage />} />

                    {/* Clients */}
                    <Route path="clients" element={<ClientsPage />} />

                    {/* Admin */}
                    <Route path="audit-log" element={
                        <RoleRoute allowedRoles={['Admin']}>
                            <AuditLogPage />
                        </RoleRoute>
                    } />
                    <Route path="users" element={
                        <RoleRoute allowedRoles={['Admin']}>
                            <UserManagementPage />
                        </RoleRoute>
                    } />

                    {/* Materials management pages */}
                    <Route path="categories" element={<CategoriesPage />} />
                    <Route path="suppliers" element={<SuppliersPage />} />
                    <Route path="units" element={<UnitsPage />} />

                    {/* Placeholders for later phases */}
                    {/* <Route path="procurement/*" element={<ComingSoon title="Procurement" />} /> */}
                    <Route path="procurement" element={
                        <RoleRoute allowedRoles={['Admin', 'Warehouse', 'Sales', 'Architect']}>
                            <ProcurementPage />
                        </RoleRoute>
                    } />
                    <Route path="procurement/create" element={
                        <RoleRoute allowedRoles={['Admin', 'Warehouse']}>
                            <ProcurementCreatePage />
                        </RoleRoute>
                    } />
                    <Route path="procurement/:id" element={
                        <RoleRoute allowedRoles={['Admin', 'Warehouse', 'Sales', 'Architect']}>
                            <ProcurementDetailPage />
                        </RoleRoute>
                    } />
                    <Route path="procurement/:id/edit" element={
                        <RoleRoute allowedRoles={['Admin', 'Warehouse']}>
                            <ProcurementEditPage />
                        </RoleRoute>
                    } />
                    {/* <Route path="deliveries/*" element={<ComingSoon title="Deliveries" />} />
                    <Route path="driver-dashboard" element={<ComingSoon title="Driver Dashboard" />} /> */}
                    <Route path="deliveries" element={<DeliveryListPage />} />
                    <Route path="deliveries/create" element={
                        <RoleRoute allowedRoles={['Admin', 'Sales', 'Warehouse']}>
                            <DeliveryCreatePage />
                        </RoleRoute>
                    } />
                    <Route path="deliveries/:id" element={<DeliveryDetailPage />} />
                    <Route path="deliveries/:id/map" element={<DeliveryMapPage />} />
                    <Route path="driver-dashboard" element={
                        <RoleRoute allowedRoles={['Driver', 'Admin']}>
                            <DriverDashboardPage />
                        </RoleRoute>
                    } />
                    {/* <Route path="projects/*" element={<ComingSoon title="Projects" />} /> */}
                    {/* <Route path="material-requests/*" element={<ComingSoon title="Material Requests" />} /> */}
                    <Route path="projects" element={<ProjectsPage />} />
                    <Route path="projects/:id" element={<ProjectDetailPage />} />
                    <Route path="material-requests" element={<MaterialRequestsPage />} />
                    <Route path="analytics" element={
                        <RoleRoute allowedRoles={['Admin', 'Sales', 'Warehouse', 'Architect']}>
                            <AnalyticsPage />
                        </RoleRoute>
                    } />
                    <Route path="notifications" element={<ComingSoon title="Notifications" />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </BrowserRouter>
    );
}

function ComingSoon({ title }) {
    return (
        <div className="flex flex-col items-center justify-center min-h-64 text-center">
            <div className="w-16 h-16 bg-mitra-gold/10 rounded-full flex items-center justify-center mb-4 text-3xl">
                🔧
            </div>
            <h3 className="text-lg font-bold text-gray-700 mb-2">{title}</h3>
            <p className="text-sm text-gray-400">This page is being built in the next phase.</p>
        </div>
    );
}

export default function App() {
    return (
        <QueryClientProvider client={queryClient}>
            <AppContent />
        </QueryClientProvider>
    );
}

// // src/App.jsx

// import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
// import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
// import { Toaster } from 'react-hot-toast';
// import { useEffect } from 'react';

// import useAuthStore from './store/authStore';
// import api from './api/axios';

// // Layout
// import Layout from './components/layout/Layout';

// // Auth
// import LoginPage from './pages/auth/LoginPage';

// // Dashboard
// import DashboardPage from './pages/dashboard/DashboardPage';

// // Admin
// import AuditLogPage from './pages/admin/AuditLogPage';

// const queryClient = new QueryClient({
//     defaultOptions: {
//         queries: { retry: 1, staleTime: 30000 },
//     },
// });

// function PrivateRoute({ children }) {
//     const isAuthenticated = useAuthStore((s) => s.isAuthenticated());
//     return isAuthenticated ? children : <Navigate to="/login" replace />;
// }

// function RoleRoute({ children, allowedRoles }) {
//     const user = useAuthStore((s) => s.user);
//     if (!user) return <Navigate to="/login" replace />;
//     if (user.is_superuser || allowedRoles.includes(user.role_name)) {
//         return children;
//     }
//     return <Navigate to="/dashboard" replace />;
// }

// function AppContent() {
//     const setUser = useAuthStore((s) => s.setUser);
//     const logout = useAuthStore((s) => s.logout);
//     const user = useAuthStore((s) => s.user);

//     useEffect(() => {
//         const token = localStorage.getItem('access_token');
//         if (token && !user) {
//             api.get('/auth/me/')
//                 .then((res) => setUser(res.data))
//                 .catch(() => logout());
//         }
//     }, []);

//     return (
//         <BrowserRouter>
//             <Toaster
//                 position="top-right"
//                 toastOptions={{
//                     duration: 3500,
//                     style: {
//                         borderRadius: '10px',
//                         fontSize: '14px',
//                     },
//                 }}
//             />
//             <Routes>
//                 {/* Public */}
//                 <Route path="/login" element={<LoginPage />} />

//                 {/* Protected */}
//                 <Route path="/" element={
//                     <PrivateRoute><Layout /></PrivateRoute>
//                 }>
//                     <Route index element={<Navigate to="/dashboard" replace />} />

//                     {/* Dashboard */}
//                     <Route path="dashboard" element={<DashboardPage />} />

//                     {/* Admin only */}
//                     <Route path="audit-log" element={
//                         <RoleRoute allowedRoles={['Admin']}>
//                             <AuditLogPage />
//                         </RoleRoute>
//                     } />

//                     {/* 
//                         Phase 2+ routes will be added here.
//                         Placeholder routes prevent 404 errors on navigation.
//                     */}
//                     <Route path="orders/*" element={<ComingSoon title="Sales Orders" />} />
//                     <Route path="clients/*" element={<ComingSoon title="Clients" />} />
//                     <Route path="materials/*" element={<ComingSoon title="Materials Catalog" />} />
//                     <Route path="inventory/*" element={<ComingSoon title="Inventory" />} />
//                     <Route path="procurement/*" element={<ComingSoon title="Procurement" />} />
//                     <Route path="deliveries/*" element={<ComingSoon title="Deliveries" />} />
//                     <Route path="projects/*" element={<ComingSoon title="Projects" />} />
//                     <Route path="material-requests/*" element={<ComingSoon title="Material Requests" />} />
//                     <Route path="users/*" element={
//                         <RoleRoute allowedRoles={['Admin']}>
//                             <ComingSoon title="User Accounts" />
//                         </RoleRoute>
//                     } />
//                     <Route path="notifications" element={<ComingSoon title="Notifications" />} />
//                 </Route>

//                 <Route path="*" element={<Navigate to="/" replace />} />
//             </Routes>
//         </BrowserRouter>
//     );
// }

// // Temporary placeholder for pages not built yet
// function ComingSoon({ title }) {
//     return (
//         <div className="flex flex-col items-center justify-center min-h-64 text-center">
//             <div className="w-16 h-16 bg-mitra-gold/10 rounded-full flex items-center justify-center mb-4">
//                 <span className="text-2xl">🔧</span>
//             </div>
//             <h3 className="text-lg font-bold text-gray-700 mb-2">{title}</h3>
//             <p className="text-sm text-gray-400">This page is being built in the next phase.</p>
//         </div>
//     );
// }

// export default function App() {
//     return (
//         <QueryClientProvider client={queryClient}>
//             <AppContent />
//         </QueryClientProvider>
//     );
// }