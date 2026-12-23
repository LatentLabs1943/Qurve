import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import AdminLogin from './pages/AdminLogin';
import OwnerDashboard from './pages/OwnerDashboard';
import CustomerMenu from './pages/CustomerMenu';
import StaffPortal from './pages/StaffPortal';
import StaffLogin from './pages/StaffLogin';
import LandingPage from './pages/LandingPage';
import OwnerSignup from './pages/OwnerSignup';
import RestaurantOnboarding from './pages/RestaurantOnboarding';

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
      </div>
    </BrowserRouter>
  );
}

export default App;
