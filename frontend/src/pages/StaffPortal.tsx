import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, ChefHat, LogOut, CheckCircle2, Clock, Lock, X, Bell } from 'lucide-react';
import api from '@/lib/axios';
import { createEcho } from '@/lib/echo';
import { useAuthStore } from '@/store/authStore';
import { useNavigate } from 'react-router-dom';

// ─── Toast types ────────────────────────────────────────────────────────────
interface StaffToast {
  id: number;
  orderId: number;
  tableNum: string;
  message: string;
}

// ─── Main Component ──────────────────────────────────────────────────────────
export default function StaffPortal() {
  const { user, role, logout } = useAuthStore();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<StaffToast[]>([]);
  const [actionError, setActionError] = useState('');
  let toastCounter = 0;

  // ── Toast helpers ──────────────────────────────────────────────────────────
  const addToast = useCallback((toast: Omit<StaffToast, 'id'>) => {
    const id = ++toastCounter;
    setToasts(prev => [...prev, { ...toast, id }]);
    // Auto-dismiss after 6s
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 6000);
  }, []);

  const dismissToast = (id: number) =>
    setToasts(prev => prev.filter(t => t.id !== id));

  // ── Data fetching ──────────────────────────────────────────────────────────
  const fetchOrders = async () => {
    try {
      const res = await api.get('/orders');
      setOrders(res.data);
    } catch (err) {
      console.error('Failed to load orders', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    const refresh = setInterval(fetchOrders, 10000);
    const echo = createEcho();

    if (!user?.restaurant_id || !echo) return () => clearInterval(refresh);

    // Join the restaurant-specific private channel
    const channel = echo.private(`restaurant.${user.restaurant_id}.orders`);

    // New order arrives
    channel.listen('.OrderPlaced', (e: any) => {
      setOrders(prev => [e.order, ...prev]);
      new Audio('/bell.mp3').play().catch(() => {});
    });

    // Any status update
    channel.listen('.OrderStatusUpdated', (e: any) => {
      setOrders(prev => prev.map(o => o.id === e.order.id ? e.order : o));
    });

    // Customer confirmed receipt
    channel.listen('.OrderReceivedByCustomer', (e: any) => {
      const tableNum = e.order?.table?.number ?? '?';
      addToast({
        orderId: e.order.id,
        tableNum,
        message: `Table ${tableNum} confirmed receipt of Order #${e.order.id}`,
      });
      // Also update the order in local state so the "Mark Delivered" button unlocks
      setOrders(prev => prev.map(o => o.id === e.order.id ? { ...o, received_at: e.order.received_at } : o));
    });

    return () => {
      clearInterval(refresh);
      echo.leave(`restaurant.${user.restaurant_id}.orders`);
      echo.disconnect();
    };
  }, [user?.restaurant_id]);

  // ── Status updates ─────────────────────────────────────────────────────────
  const handleUpdateOrderStatus = async (orderId: number, newStatus: string) => {
    try {
      setActionError('');
      const res = await api.patch(`/orders/${orderId}`, { status: newStatus });
      setOrders(prev => prev.map(o => o.id === orderId ? res.data : o));
    } catch (err) {
      setActionError('Order could not advance. Refresh the board and check its current status.');
      fetchOrders();
    }
  };

  const handleMarkPaid = async (orderId: number) => {
    try {
      setActionError('');
      const res = await api.post(`/owner/orders/${orderId}/mark-paid`);
      setOrders(prev => prev.map(o => o.id === orderId ? res.data : o));
    } catch (err) {
      setActionError('Cash payment could not be recorded. Refresh the board and try again.');
      fetchOrders();
    }
  };

  const handleUpdateItemStatus = async (
    orderId: number,
    itemId: number,
    currentStatus: string,
  ) => {
    const nextStatus = currentStatus === 'pending' ? 'preparing' : 'done';

    // Optimistic update
    setOrders(prev => prev.map(o => {
      if (o.id !== orderId) return o;
      return { ...o, items: o.items.map((i: any) => i.id === itemId ? { ...i, status: nextStatus } : i) };
    }));

    try {
      setActionError('');
      await api.patch(`/orders/${orderId}/items/${itemId}`, { status: nextStatus });
    } catch {
      setActionError('Item could not advance. The board has been refreshed.');
      fetchOrders(); // revert on failure
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/staff/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-12 h-12 animate-spin text-emerald-500" />
      </div>
    );
  }

  const activeOrders = orders.filter(o =>
    o.status !== 'cancelled' && (o.status !== 'delivered' || o.payment_status === 'unpaid')
  );

  return (
    <div className="min-h-screen bg-zinc-950 font-sans text-zinc-100">

      {/* ── Toast Notifications ───────────────────────────────────────────── */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-3 pointer-events-none">
        {toasts.map(toast => (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 bg-zinc-900 border border-emerald-500/40 shadow-[0_0_30px_rgba(16,185,129,0.2)] text-white px-4 py-3.5 rounded-2xl w-80 animate-in slide-in-from-right-8 fade-in duration-300"
          >
            <div className="shrink-0 p-1.5 bg-emerald-500/20 rounded-xl border border-emerald-500/30 mt-0.5">
              <Bell className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-400 mb-0.5">
                Customer Received
              </p>
              <p className="text-sm text-zinc-200 leading-snug">{toast.message}</p>
            </div>
            <button
              onClick={() => dismissToast(toast.id)}
              className="shrink-0 text-zinc-500 hover:text-white transition-colors mt-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* ── Header ────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-zinc-900 border-b border-zinc-800 px-6 py-4 flex items-center justify-between shadow-xl">
        <div className="flex items-center gap-4">
          <div className="bg-emerald-500/20 p-2 rounded-xl border border-emerald-500/30">
            <ChefHat className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Kitchen Display System</h1>
            <p className="text-sm text-zinc-400 font-medium">
              {user?.name} • {role?.toUpperCase()}
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          onClick={handleLogout}
          className="text-zinc-400 hover:text-white hover:bg-red-500/20"
        >
          <LogOut className="w-5 h-5 mr-2" /> Logout
        </Button>
      </header>

      {actionError && <div role="alert" className="mx-6 mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{actionError}</div>}

      {/* ── Kanban Board ──────────────────────────────────────────────────── */}
      <div className="p-6 h-[calc(100vh-80px)] overflow-x-auto flex gap-6">

        {/* NEW ORDERS */}
        <KanbanColumn
          title="New Tickets"
          badgeColor="bg-orange-500"
          orders={activeOrders.filter(o => o.status === 'placed')}
          onStatusChange={handleUpdateOrderStatus}
          onItemStatusChange={handleUpdateItemStatus}
          nextStatus="in_progress"
          actionLabel="Start Cooking"
          accentColor="bg-orange-500"
        />

        {/* IN PROGRESS */}
        <KanbanColumn
          title="In Progress"
          badgeColor="bg-amber-500"
          orders={activeOrders.filter(o => o.status === 'in_progress')}
          onStatusChange={handleUpdateOrderStatus}
          onItemStatusChange={handleUpdateItemStatus}
          nextStatus="ready"
          actionLabel="Mark Ready"
          accentColor="bg-amber-500"
        />

        {/* READY */}
        <KanbanColumn
          title="Ready to Serve"
          badgeColor="bg-emerald-500"
          orders={activeOrders.filter(o => o.status === 'ready')}
          onStatusChange={handleUpdateOrderStatus}
          onItemStatusChange={handleUpdateItemStatus}
          nextStatus="delivered"
          actionLabel="Mark Delivered"
          accentColor="bg-emerald-500"
        />

        {/* WAITING FOR PAYMENT */}
        <KanbanColumn
          title="Waiting for Payment"
          badgeColor="bg-rose-600"
          orders={activeOrders.filter(o => o.status === 'delivered' && o.payment_status === 'unpaid')}
          onStatusChange={handleMarkPaid}
          onItemStatusChange={handleUpdateItemStatus}
          nextStatus="paid" // This is a special flag for our Card component
          actionLabel="Mark Paid (Cash)"
          accentColor="bg-rose-600"
        />
      </div>
    </div>
  );
}

// ─── Kanban Column ───────────────────────────────────────────────────────────
function KanbanColumn({ title, badgeColor, orders, ...cardProps }: any) {
  return (
    <div className="flex-shrink-0 w-96 flex flex-col gap-4">
      <div className="flex items-center justify-between px-2">
        <h2 className="text-lg font-bold text-zinc-300">{title}</h2>
        <span className={`${badgeColor} text-white text-xs font-bold px-3 py-1 rounded-full`}>
          {orders.length}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto space-y-4 pb-12">
        {orders.map((order: any) => (
          <OrderCard key={order.id} order={order} {...cardProps} />
        ))}
      </div>
    </div>
  );
}

// ─── Order Card ──────────────────────────────────────────────────────────────
function OrderCard({ order, onStatusChange, onItemStatusChange, nextStatus, actionLabel, accentColor }: any) {
  // Items can only be individually tracked once cooking has started
  const itemsLocked = order.status !== 'in_progress';

  return (
    <Card className="bg-zinc-900 border-zinc-800 shadow-xl overflow-hidden flex flex-col">
      <div className={`h-1.5 w-full ${accentColor}`} />

      <CardHeader className="bg-zinc-900/50 pb-3">
        <div className="flex justify-between items-start mb-2">
          <div>
            <CardTitle className="text-xl font-black text-white">#{order.id}</CardTitle>
            <p className="text-zinc-400 font-medium text-sm mt-1">
              Table {order.table?.number}
            </p>
          </div>
          <div className="text-right">
            <span className={`px-2 py-1 text-[10px] font-bold uppercase rounded border ${
              order.payment_status === 'paid'
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                : 'bg-red-500/10 text-red-400 border-red-500/20'
            }`}>
              {order.payment_status}
            </span>
            <div className="text-zinc-500 text-xs mt-2 flex items-center justify-end gap-1 font-mono">
              <Clock className="w-3 h-3" />
              {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>
        {order.notes && (
          <div className="p-2 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-200 text-sm italic">
            "{order.notes}"
          </div>
        )}
      </CardHeader>

      <CardContent className="flex-1 pt-2 pb-4">
        {/* Lock banner — shown when order hasn't been started */}
        {itemsLocked && (
          <div className="flex items-center gap-2 mb-3 px-3 py-2 bg-zinc-800/80 border border-zinc-700 rounded-xl text-zinc-400 text-xs font-medium">
            <Lock className="w-3.5 h-3.5 shrink-0 text-zinc-500" />
            <span>Click <span className="text-orange-400 font-bold">Start Cooking</span> to track individual items</span>
          </div>
        )}

        <ul className="space-y-3">
          {order.items?.map((item: any) => (
            <li
              key={item.id}
              className="rounded-xl border border-zinc-800 bg-zinc-950"
            >
              <button type="button" disabled={itemsLocked || item.status === 'done'}
                onClick={() => onItemStatusChange(order.id, item.id, item.status)}
                className="flex w-full items-start gap-3 p-3 text-left transition-colors enabled:hover:bg-zinc-800 disabled:opacity-60"
                aria-label={`${item.menu_item.name}: ${item.status}${!itemsLocked && item.status !== 'done' ? ', advance status' : ''}`}>
              <div className="font-bold text-lg text-white bg-zinc-800 w-8 h-8 flex items-center justify-center rounded-lg shrink-0">
                {item.quantity}
              </div>
              <div className="flex-1">
                <p className="font-medium text-zinc-100 leading-tight">{item.menu_item.name}</p>
                {item.special_note && (
                  <p className="text-rose-400 text-xs mt-1 font-medium bg-rose-500/10 px-2 py-1 rounded w-max">
                    Note: {item.special_note}
                  </p>
                )}
              </div>
              <div className="shrink-0">
                {itemsLocked ? (
                  <Lock className="w-4 h-4 text-zinc-600" />
                ) : (
                  <>
                    {item.status === 'pending'   && <span className="w-6 h-6 rounded-full border-2 border-zinc-600 flex" />}
                    {item.status === 'preparing' && <div className="w-6 h-6 rounded-full border-2 border-amber-500 border-t-transparent animate-spin" />}
                    {item.status === 'done'      && <CheckCircle2 className="w-6 h-6 text-emerald-500" />}
                  </>
                )}
              </div>
              </button>
            </li>
          ))}
        </ul>
      </CardContent>

      <div className="p-4 bg-zinc-900 border-t border-zinc-800 space-y-2">
        {nextStatus === 'ready' && order.items?.some((i: any) => i.status !== 'done') && (
          <p className="text-[10px] text-amber-500 font-bold uppercase text-center">
            Finish all items to mark Ready
          </p>
        )}
        {nextStatus === 'paid' && (
          <p className="text-[10px] text-rose-400 font-bold uppercase text-center">
            Collect payment from customer
          </p>
        )}
        <Button
          className={`w-full font-bold text-white shadow-lg hover:brightness-110 ${accentColor}`}
          onClick={() => {
            if (nextStatus === 'paid') {
              onStatusChange(order.id); // calls handleMarkPaid
            } else {
              onStatusChange(order.id, nextStatus); // calls handleUpdateOrderStatus
            }
          }}
          disabled={
            nextStatus === 'ready' && order.items?.some((i: any) => i.status !== 'done')
          }
        >
          {actionLabel}
        </Button>
      </div>
    </Card>
  );
}
