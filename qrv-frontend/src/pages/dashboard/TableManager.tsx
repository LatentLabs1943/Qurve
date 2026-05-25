import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { QrCode, Plus, Download, Trash2, Loader2, ExternalLink } from 'lucide-react';
import api from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';

interface RestaurantTable {
  id: number;
  number: string;
  label: string | null;
  qr_token: string;
}

export default function TableManager() {
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [restaurantSlug, setRestaurantSlug] = useState<string>('demo');
  const [loading, setLoading] = useState(true);
  const [newTableNum, setNewTableNum] = useState('');
  const { restaurantId } = useAuthStore();

  const fetchTablesAndSlug = async () => {
    if (!restaurantId) return;
    try {
      const [tableRes, restRes] = await Promise.all([
        api.get('/tables', { params: { restaurant_id: restaurantId } }),
        api.get(`/restaurants/${restaurantId}`)
      ]);
      setTables(tableRes.data);
      if (restRes.data.slug) setRestaurantSlug(restRes.data.slug);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTablesAndSlug();
  }, [restaurantId]);

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTableNum || !restaurantId) return;
    try {
      await api.post('/tables', { restaurant_id: restaurantId, number: newTableNum });
      setNewTableNum('');
      fetchTablesAndSlug();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDownloadQr = async (table: RestaurantTable) => {
    try {
      const res = await api.get(`/tables/${table.id}/qr`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'image/svg+xml' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Table-${table.number}-QR.svg`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
      <div className="xl:col-span-1">
        <Card className="bg-zinc-900/40 border-zinc-800 shadow-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-zinc-100">
              <Plus className="w-5 h-5 text-emerald-500" /> Add New Table
            </CardTitle>
            <CardDescription className="text-zinc-400">
              Create a new physical table to generate a unique QR code for ordering.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddTable} className="space-y-4">
              <div className="space-y-2">
                <Input 
                  placeholder="Table Number (e.g., '12' or 'Patio-A')" 
                  value={newTableNum}
                  onChange={(e) => setNewTableNum(e.target.value)}
                  className="bg-zinc-950 border-zinc-800 focus:border-emerald-500"
                />
              </div>
              <Button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-500/20" disabled={!newTableNum}>
                Create Table
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="xl:col-span-2">
        <Card className="bg-zinc-900/40 border-zinc-800 shadow-xl overflow-hidden">
          <CardHeader className="border-b border-zinc-800/50 bg-zinc-900/20 pb-4">
            <CardTitle className="text-zinc-100 flex items-center gap-2">
              <QrCode className="w-5 h-5" /> Restaurant Tables
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="h-64 flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-zinc-500" />
              </div>
            ) : tables.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-zinc-500 gap-2">
                <QrCode className="w-12 h-12 opacity-20" />
                <p>No tables created yet.</p>
              </div>
            ) : (
              <Table>
                <TableHeader className="bg-zinc-950">
                  <TableRow className="border-zinc-800 hover:bg-transparent">
                    <TableHead className="text-zinc-400">Table No.</TableHead>
                    <TableHead className="text-zinc-400">QR URL Link</TableHead>
                    <TableHead className="text-right text-zinc-400">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tables.map((t) => (
                    <TableRow key={t.id} className="border-zinc-800 hover:bg-zinc-800/30 transition-colors">
                      <TableCell className="font-medium text-zinc-200">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded bg-zinc-800 flex items-center justify-center text-xs font-bold">
                            {t.number}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-zinc-500 font-mono text-sm max-w-[200px] truncate">
                        <a href={`/r/${restaurantSlug}/${t.qr_token}`} target="_blank" rel="noreferrer" className="hover:text-rose-500 transition-colors">
                          /r/{restaurantSlug}/{t.qr_token.substring(0,8)}...
                        </a>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="mr-2 border-zinc-700 bg-zinc-900 hover:bg-zinc-800 hover:text-white"
                          onClick={() => window.open(`/r/${restaurantSlug}/${t.qr_token}`, '_blank')}
                        >
                          <ExternalLink className="w-4 h-4 mr-2" /> Preview Menu
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="mr-2 border-zinc-700 bg-zinc-900 hover:bg-zinc-800 hover:text-white"
                          onClick={() => handleDownloadQr(t)}
                        >
                          <Download className="w-4 h-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="text-zinc-500 hover:text-red-400 hover:bg-red-500/10"
                          onClick={async () => {
                            await api.delete(`/tables/${t.id}`);
                            fetchTablesAndSlug();
                          }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
