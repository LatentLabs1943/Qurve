import RestaurantSettings from '@/pages/dashboard/RestaurantSettings';
import StaffManager from '@/pages/dashboard/StaffManager';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import MenuEditor from '@/pages/dashboard/MenuEditor';
import TableManager from '@/pages/dashboard/TableManager';
import OrdersHistory from '@/pages/dashboard/OrdersHistory';
import OverviewTab from '@/pages/dashboard/OverviewTab';
import { useAuthStore } from '@/store/authStore';
import api from '@/lib/axios';
import {
  LogOut, LayoutDashboard, UtensilsCrossed,
  QrCode, Settings, ClipboardList,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function OwnerDashboard() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50 font-sans selection:bg-rose-500 selection:text-white">
      {/* Navbar */}
      <header className="sticky top-0 z-50 border-b border-zinc-800/50 bg-zinc-950/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-rose-500 to-orange-500 flex items-center justify-center shadow-lg shadow-rose-500/20">
              <span className="font-bold text-white text-lg">Q</span>
            </div>
            <h1 className="text-xl font-bold tracking-tight">Qurve</h1>
          </div>

          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2 text-sm text-zinc-400">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              {user?.name || 'Owner'}
            </div>
            <button
              onClick={handleLogout}
              className="text-zinc-400 hover:text-white transition-colors p-2 hover:bg-zinc-800/50 rounded-md"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="mb-10">
          <h2 className="text-3xl font-bold tracking-tight mb-2">Dashboard</h2>
          <p className="text-zinc-400">Manage your restaurant menu, tables, and track orders.</p>
        </div>

        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="bg-zinc-900/50 border border-zinc-800 p-1 rounded-xl mb-8 flex flex-wrap gap-2">
            <TabsTrigger
              value="overview"
              className="text-zinc-400 hover:text-white rounded-lg data-[state=active]:bg-zinc-800 data-[state=active]:text-rose-500 transition-all"
            >
              <LayoutDashboard className="w-4 h-4 mr-2" /> Overview
            </TabsTrigger>
            <TabsTrigger
              value="menu"
              className="text-zinc-400 hover:text-white rounded-lg data-[state=active]:bg-zinc-800 data-[state=active]:text-rose-500 transition-all"
            >
              <UtensilsCrossed className="w-4 h-4 mr-2" /> Menu &amp; AI Editor
            </TabsTrigger>
            <TabsTrigger
              value="tables"
              className="text-zinc-400 hover:text-white rounded-lg data-[state=active]:bg-zinc-800 data-[state=active]:text-rose-500 transition-all"
            >
              <QrCode className="w-4 h-4 mr-2" /> Tables &amp; QRs
            </TabsTrigger>
            <TabsTrigger
              value="history"
              className="text-zinc-400 hover:text-white rounded-lg data-[state=active]:bg-zinc-800 data-[state=active]:text-rose-500 transition-all"
            >
              <ClipboardList className="w-4 h-4 mr-2" /> Orders History
            </TabsTrigger>
            <TabsTrigger
              value="settings"
              className="text-zinc-400 hover:text-white rounded-lg data-[state=active]:bg-zinc-800 data-[state=active]:text-rose-500 transition-all"
            >
              <Settings className="w-4 h-4 mr-2" /> Billing &amp; Settings
            </TabsTrigger>
          </TabsList>

          {/* ─── Overview ─── */}
          <TabsContent value="overview" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <OverviewTab />
          </TabsContent>

          {/* ─── Menu Editor ─── */}
          <TabsContent value="menu" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <MenuEditor />
          </TabsContent>

          {/* ─── Tables & QRs ─── */}
          <TabsContent value="tables" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <TableManager />
          </TabsContent>

          {/* ─── Orders History ─── */}
          <TabsContent value="history" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="mb-6">
              <h3 className="text-xl font-bold text-zinc-100 mb-1">Orders History</h3>
              <p className="text-zinc-500 text-sm">
                Full log of all orders. Use filters to find specific transactions. Mark cash orders as paid from here.
              </p>
            </div>
            <OrdersHistory />
          </TabsContent>

          {/* ─── Billing & Settings ─── */}
          <TabsContent value="settings" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="space-y-8">
              <RestaurantSettings />
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                <StaffManager />
                <div className="p-8 rounded-3xl bg-zinc-900/50 border border-zinc-800 shadow-xl self-start">
                  <h3 className="text-2xl font-bold mb-2">Qurve Pro Subscription</h3>
                  <p className="text-zinc-400 mb-6">Unlock unlimited AI menu extractions and priority support.</p>
                  <div className="flex items-end gap-2 mb-8">
                    <span className="text-4xl font-bold">$29</span>
                    <span className="text-zinc-500 mb-1">/month</span>
                  </div>
                  <button
                    onClick={async () => {
                      try {
                        const res = await api.post('/owner/subscribe');
                        if (res.data.url) window.location.href = res.data.url;
                      } catch {
                        alert('Failed to initialize billing. Check API keys.');
                      }
                    }}
                    className="w-full bg-[#635BFF] hover:bg-[#5249e5] text-white py-4 rounded-xl font-bold shadow-lg shadow-[#635BFF]/30 transition-transform hover:scale-[1.02]"
                  >
                    Subscribe via Stripe
                  </button>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
