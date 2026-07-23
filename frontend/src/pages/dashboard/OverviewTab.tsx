import { useState, useEffect } from 'react';
import api from '@/lib/axios';
import { TrendingUp, ShoppingBag, LayoutGrid, RefreshCcw, Loader2 } from 'lucide-react';

interface Stats {
  today_revenue: number;
  active_orders: number;
  total_tables: number;
}
interface RecentOrder {
  id: number;
  table: { number: string } | null;
  status: string;
  payment_status: string;
  total: string;
  created_at: string;
}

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

export default function OverviewTab() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<RecentOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  const fetchData = async () => {
    try {
      const [sRes, oRes] = await Promise.all([
        api.get('/owner/stats'),
        api.get('/owner/orders', { params: { per_page: 10 } }),
      ]);
      setStats(sRes.data);
      setRecent(oRes.data.data ?? []);
      setLastUpdated(new Date());
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const iv = setInterval(fetchData, 30_000);
    return () => clearInterval(iv);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-rose-500" />
      </div>
    );
  }

  const kpis = [
    {
      label: "Today's Revenue",
      value: `$${(stats?.today_revenue ?? 0).toFixed(2)}`,
      icon: TrendingUp,
      color: 'rose',
      badge: 'Today',
      pulse: false,
    },
    {
      label: 'Active Orders',
      value: stats?.active_orders ?? 0,
      icon: ShoppingBag,
      color: 'amber',
      badge: 'Live',
      pulse: true,
    },
    {
      label: 'Total Tables',
      value: stats?.total_tables ?? 0,
      icon: LayoutGrid,
      color: 'emerald',
      badge: null,
      pulse: false,
    },
  ];

  return (
    <div className="space-y-8">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {kpis.map(k => (
          <div
            key={k.label}
            className={`p-6 rounded-2xl bg-zinc-900/50 border border-zinc-800 hover:border-${k.color}-500/30 transition-colors group relative overflow-hidden`}
          >
            <div className={`absolute -top-6 -right-6 w-24 h-24 bg-${k.color}-500/5 rounded-full group-hover:bg-${k.color}-500/10 transition-colors`} />
            <div className="flex items-start justify-between mb-4">
              <div className={`p-2 bg-${k.color}-500/10 rounded-xl border border-${k.color}-500/20`}>
                <k.icon className={`w-5 h-5 text-${k.color}-400`} />
              </div>
              {k.badge && (
                <span className="flex items-center gap-1.5 text-xs text-zinc-500 font-medium">
                  {k.pulse && <span className={`w-1.5 h-1.5 rounded-full bg-${k.color}-400 animate-pulse`} />}
                  {k.badge}
                </span>
              )}
            </div>
            <p className="text-zinc-400 text-sm font-medium mb-1">{k.label}</p>
            <p className="text-3xl font-bold text-white">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Recent Transactions */}
      <div className="rounded-2xl bg-zinc-900/50 border border-zinc-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-800/50 flex items-center justify-between">
          <h3 className="font-bold text-zinc-100">Recent Transactions</h3>
          <button
            onClick={fetchData}
            className="text-zinc-500 hover:text-zinc-300 transition-colors p-1.5 rounded-lg hover:bg-zinc-800"
          >
            <RefreshCcw className="w-4 h-4" />
          </button>
        </div>

        {recent.length === 0 ? (
          <div className="h-48 flex items-center justify-center text-zinc-600 text-sm">
            No orders yet.
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/50">
            {recent.map(o => (
              <div
                key={o.id}
                className="px-6 py-3.5 flex items-center justify-between hover:bg-zinc-800/20 transition-colors"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <span className="font-mono text-zinc-500 text-sm w-10 shrink-0">#{o.id}</span>
                  <span className="text-zinc-300 text-sm shrink-0">
                    {o.table ? `Table ${o.table.number}` : '—'}
                  </span>
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border shrink-0 ${statusStyle(o.status)}`}>
                    {o.status.replace('_', ' ')}
                  </span>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${
                    o.payment_status === 'paid'
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                      : 'bg-red-500/10 text-red-400 border-red-500/20'
                  }`}>
                    {o.payment_status}
                  </span>
                  <span className="font-bold text-white">${parseFloat(o.total).toFixed(2)}</span>
                  <span className="text-zinc-600 text-xs hidden sm:block">
                    {new Date(o.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="px-6 py-3 border-t border-zinc-800/50">
          <p className="text-xs text-zinc-600">
            Last updated {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} · Auto-refreshes every 30s
          </p>
        </div>
      </div>
    </div>
  );
}
