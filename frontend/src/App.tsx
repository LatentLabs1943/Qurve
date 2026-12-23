import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { useAuthStore } from './store/authStore';
import LandingPage from './pages/LandingPage';

const AdminLogin = lazy(() => import('./pages/AdminLogin'));
const OwnerDashboard = lazy(() => import('./pages/OwnerDashboard'));
const CustomerMenu = lazy(() => import('./pages/CustomerMenu'));
const StaffPortal = lazy(() => import('./pages/StaffPortal'));
const StaffLogin = lazy(() => import('./pages/StaffLogin'));
const OwnerSignup = lazy(() => import('./pages/OwnerSignup'));
const RestaurantOnboarding = lazy(() => import('./pages/RestaurantOnboarding'));

// Protected route wrapper
const ProtectedRoute = ({ children, allowedRoles }: { children: React.ReactNode, allowedRoles: string[] }) => {
    const { token, role } = useAuthStore();
    
    if (!token) return <Navigate to="/admin/login" replace />;
    if (role && !allowedRoles.includes(role)) return <Navigate to="/" replace />;
    
    return <>{children}</>;
};

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900">
        <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-zinc-950 text-sm text-zinc-300">Loading Qurve…</div>}>
        <Routes>
          {/* Public Customer Portal (Accessed via QR) */}
          <Route path="/r/:slug/:tableToken" element={<CustomerMenu />} />
          
          {/* Staff Portal */}
          <Route path="/staff/login" element={<StaffLogin />} />
          <Route path="/staff/:slug" element={
            <ProtectedRoute allowedRoles={['staff', 'chef', 'waiter', 'manager']}>
              <StaffPortal />
            </ProtectedRoute>
          } />

          {/* Admin & Owner Portal */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/signup" element={<OwnerSignup />} />
          <Route path="/onboarding" element={
            <ProtectedRoute allowedRoles={['owner', 'admin']}>
              <RestaurantOnboarding />
            </ProtectedRoute>
          } />
          <Route path="/dashboard/*" element={
            <ProtectedRoute allowedRoles={['owner', 'admin']}>
              <OwnerDashboard />
            </ProtectedRoute>
          } />
          
          <Route path="/" element={<LandingPage />} />
        </Routes>
        </Suspense>
      </div>
    </BrowserRouter>
  );
}

export default App;
