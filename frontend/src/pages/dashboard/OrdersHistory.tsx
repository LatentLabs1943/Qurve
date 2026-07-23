import { useState, useEffect, useCallback } from 'react';
import api from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { Loader2, DollarSign, ChevronLeft, ChevronRight, Filter } from 'lucide-react';

interface OrderItem {
  quantity: number;
  menu_item: { name: string };
}
interface HistoryOrder {
  id: number;
  table: { number: string } | null;
  status: string;
  payment_status: string;
  payment_method: string | null;
  total: string;
  items: OrderItem[];
  created_at: string;
}
interface Paginated {
  data: HistoryOrder[];
  current_page: number;
  last_page: number;
  total: number;
}

const STATUS_OPTS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'placed', label: 'Placed' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'ready', label: 'Ready' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];
const DATE_OPTS = [
  { value: 'all', label: 'All Time' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'This Month' },
];

const statusStyle = (s: string) => {
  const map: Record<string, string> = {
    placed: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
    in_progress: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    ready: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    delivered: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    cancelled: 'bg-red-500/15 text-red-400 border-red-500/30',
  };
  return map[s] ?? 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30';
};

export default function OrdersHistory() {
  const [result, setResult] = useState<Paginated | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('all');
  const [dateRange, setDateRange] = useState('all');
  const [page, setPage] = useState(1);
  const [markingPaid, setMarkingPaid] = useState<number | null>(null);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/owner/orders', {
        params: { status, date_range: dateRange, page },
      });
      setResult(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [status, dateRange, page]);

  useEffect(() => { fetch(); }, [fetch]);
  // Reset to page 1 when filters change
  useEffect(() => { setPage(1); }, [status, dateRange]);

  const handleMarkPaid = async (orderId: number) => {
    setMarkingPaid(orderId);
    try {
      await api.post(`/owner/orders/${orderId}/mark-paid`, { payment_method: 'cash' });
      fetch();
    } catch (e) {
      console.error(e);
    } finally {
      setMarkingPaid(null);
    }
  };

  const selectCls = "bg-zinc-900 border border-zinc-700 text-zinc-300 text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-rose-500 transition-colors";

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 p-4 bg-zinc-900/50 rounded-2xl border border-zinc-800">
        <Filter className="w-4 h-4 text-zinc-500 shrink-0" />
        <select value={status} onChange={e => setStatus(e.target.value)} className={selectCls}>
          {STATUS_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <select value={dateRange} onChange={e => setDateRange(e.target.value)} className={selectCls}>
          {DATE_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        {result && (
          <span className="ml-auto text-sm text-zinc-500">{result.total} orders</span>
        )}
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-zinc-900/50 border border-zinc-800 overflow-hidden">
        {loading ? (
          <div className="h-64 flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-zinc-500" />
          </div>
        ) : !result || result.data.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-zinc-600 gap-2">
            <DollarSign className="w-10 h-10 opacity-20" />
            <p>No orders match your filters.</p>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="hidden md:grid grid-cols-[60px_80px_1fr_100px_90px_110px_80px] gap-4 px-6 py-3 bg-zinc-950/50 border-b border-zinc-800 text-xs font-bold uppercase tracking-widest text-zinc-500">
              <span>#</span><span>Table</span><span>Items</span>
              <span>Total</span><span>Payment</span><span>Status</span><span>Time</span>
            </div>
            <div className="divide-y divide-zinc-800/50">
              {result.data.map(order => (
                <div
                  key={order.id}
                  className="grid grid-cols-1 md:grid-cols-[60px_80px_1fr_100px_90px_110px_80px] gap-3 md:gap-4 px-6 py-4 hover:bg-zinc-800/20 transition-colors items-center"
                >
                  <span className="font-mono text-zinc-400 text-sm">#{order.id}</span>
                  <span className="text-zinc-300 text-sm">
                    {order.table ? `T-${order.table.number}` : '—'}
                  </span>
                  <span className="text-zinc-400 text-sm truncate">
                    {order.items.map(i => `${i.quantity}× ${i.menu_item.name}`).join(', ')}
                  </span>
                  <span className="font-bold text-white">${parseFloat(order.total).toFixed(2)}</span>
                  <span>
                    {order.payment_status === 'unpaid' ? (
                      <button
                        onClick={() => handleMarkPaid(order.id)}
                        disabled={markingPaid === order.id}
                        className="text-xs font-bold px-2.5 py-1 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-50"
                      >
                        {markingPaid === order.id ? '...' : 'Unpaid'}
                      </button>
                    ) : (
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        {order.payment_method ?? 'Paid'}
                      </span>
                    )}
                  </span>
                  <span>
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full border ${statusStyle(order.status)}`}>
                      {order.status.replace('_', ' ')}
                    </span>
                  </span>
                  <span className="text-zinc-600 text-xs font-mono">
                    {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {result.last_page > 1 && (
              <div className="flex items-center justify-between px-6 py-4 border-t border-zinc-800/50">
                <span className="text-sm text-zinc-500">
                  Page {result.current_page} of {result.last_page}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => p - 1)}
                    disabled={page === 1}
                    className="border-zinc-700 bg-zinc-900 hover:bg-zinc-800"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => p + 1)}
                    disabled={page === result.last_page}
                    className="border-zinc-700 bg-zinc-900 hover:bg-zinc-800"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
