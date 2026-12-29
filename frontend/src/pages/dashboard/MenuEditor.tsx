import { useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { UploadCloud, Loader2, Sparkles, Plus, Save, Trash2, UtensilsCrossed, RotateCcw } from 'lucide-react';
import api from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';

type Item = { name: string; description: string; price: string; available: boolean };
type Category = { name: string; items: Item[] };
type MenuPayload = {
  restaurant: { currency: string };
  menu_version: number;
  categories: Array<{ name: string; items: Array<{ name: string; description: string | null; price: string | number | null; available?: boolean }> }>;
};

function toDraft(categories: MenuPayload['categories']): Category[] {
  return categories.map((category) => ({
    name: category.name,
    items: category.items.map((item) => ({
      name: item.name, description: item.description ?? '',
      price: item.price == null ? '' : String(item.price), available: item.available ?? true,
    })),
  }));
}

function requestError(error: unknown, fallback: string): string {
  return isAxiosError(error) ? error.response?.data?.message ?? fallback : fallback;
}

export default function MenuEditor() {
  const { restaurantId } = useAuthStore();
  const [file, setFile] = useState<File | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [version, setVersion] = useState<number | null>(null);
  const [currency, setCurrency] = useState('USD');
  const [loading, setLoading] = useState(true);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [replaceDraft, setReplaceDraft] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reloadOpen, setReloadOpen] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadLiveMenu = async () => {
    if (!restaurantId) { setError('Create a restaurant before editing its menu.'); setLoading(false); return; }
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get<MenuPayload>('/menu', { params: { restaurant_id: restaurantId } });
      setCategories(toDraft(data.categories));
      setVersion(data.menu_version);
      setCurrency(data.restaurant.currency);
      setDirty(false);
      setWarnings([]);
      setReplaceDraft(false);
    } catch (cause) { setError(requestError(cause, 'Could not load the live menu. Please retry.')); }
    finally { setLoading(false); }
  };

  useEffect(() => { void loadLiveMenu(); }, [restaurantId]);

  const edit = (change: (draft: Category[]) => Category[]) => {
    setCategories((current) => change(structuredClone(current)));
    setDirty(true);
    setNotice('');
    setReplaceDraft(false);
  };

  const extract = async () => {
    if (!file || !restaurantId) return;
    if (dirty && !replaceDraft) {
      setReplaceDraft(true);
      setError('You have unsaved edits. Click “Replace draft and extract” to discard them.');
      return;
    }
    setError(''); setNotice(''); setExtracting(true);
    const form = new FormData();
    form.append('menu_image', file);
    form.append('restaurant_id', String(restaurantId));
    try {
      const { data } = await api.post<{ categories: MenuPayload['categories']; warnings: string[] }>('/menu/extract', form);
      setCategories(toDraft(data.categories));
      setWarnings(data.warnings ?? []);
      setDirty(true);
      setReplaceDraft(false);
      setNotice('Draft extracted. Check every item and price before publishing.');
    } catch (cause) { setError(requestError(cause, 'Could not extract this menu. Try a clearer photo or add items manually.')); }
    finally { setExtracting(false); }
  };

  const requestPublish = () => {
    if (!restaurantId || version === null) return;
    if (!categories.length || categories.some((category) => !category.name.trim() || !category.items.length || category.items.some((item) =>
      !item.name.trim() || !/^\d+(?:\.\d{1,2})?$/.test(item.price) || Number(item.price) > 999999.99
    ))) {
      setError('Give every category at least one named item and review each price (up to two decimals).');
      return;
    }
    setError(''); setConfirmOpen(true);
  };

  const publish = async () => {
    if (!restaurantId || version === null) return;
    setSaving(true); setError('');
    try {
      const { data } = await api.post<MenuPayload>('/menu/bulk-save', {
        restaurant_id: restaurantId, menu_version: version,
        categories: categories.map((category) => ({
          name: category.name.trim(),
          items: category.items.map((item) => ({
            name: item.name.trim(), description: item.description.trim(),
            price: Number(item.price), available: item.available,
          })),
        })),
      });
      setCategories(toDraft(data.categories));
      setVersion(data.menu_version);
      setWarnings([]); setDirty(false); setConfirmOpen(false);
      setNotice('Menu published. Guests at your QR tables now see these items.');
    } catch (cause) {
      setConfirmOpen(false);
      setError(requestError(cause, 'Menu could not be published. Your draft is still here.'));
    } finally { setSaving(false); }
  };

  const itemCount = categories.reduce((sum, category) => sum + category.items.length, 0);

  return <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
    <div className="xl:col-span-1 space-y-6">
      <Card className="bg-zinc-900/40 border-zinc-800 shadow-xl overflow-hidden relative">
        <div className="absolute inset-0 bg-gradient-to-br from-rose-500/5 to-orange-500/5 pointer-events-none" />
        <CardHeader className="relative">
          <CardTitle className="flex items-center gap-2 text-zinc-100"><Sparkles className="w-5 h-5 text-rose-500" /> Import from a menu photo</CardTitle>
          <CardDescription className="text-zinc-400">AI reads a JPG, PNG, or WebP image into a draft. Review every item and price before guests see it.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 relative">
          <div className="border-2 border-dashed border-zinc-800 rounded-xl p-7 text-center hover:bg-zinc-800/20 transition-colors">
            <Input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" id="menu-upload" onChange={(event) => {
              const selected = event.target.files?.[0] ?? null;
              setReplaceDraft(false);
              if (selected && (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type) || selected.size > 10 * 1024 * 1024)) {
                setFile(null); setError('Choose a JPG, PNG, or WebP image up to 10 MB.'); return;
              }
              setFile(selected); setError('');
            }} />
            <Label htmlFor="menu-upload" className="cursor-pointer flex flex-col items-center gap-4">
              <div className="h-16 w-16 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-500"><UploadCloud className="w-8 h-8" /></div>
              <div className="space-y-1"><p className="text-zinc-200 font-medium break-all">{file ? file.name : 'Select a menu photo'}</p><p className="text-zinc-500 text-sm">JPG, PNG, or WebP · up to 10 MB</p></div>
            </Label>
          </div>
          <Button className="w-full bg-gradient-to-r from-rose-500 to-orange-500 hover:from-rose-600 hover:to-orange-600 text-white border-0" disabled={!file || !restaurantId || extracting || loading} onClick={extract}>
            {extracting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Reading photo…</> : replaceDraft ? 'Replace draft and extract' : 'Extract draft'}
          </Button>
          <p className="text-xs text-zinc-500">The image is sent to Gemini for extraction. It is not published or saved as a menu photo.</p>
        </CardContent>
      </Card>
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5 space-y-3">
        <p className="text-sm font-semibold text-zinc-100">Before publishing</p>
        <p className="text-sm text-zinc-400">Check names, descriptions, prices, and availability. Missing prices must be entered manually.</p>
        {warnings.map((warning) => <p key={warning} className="text-sm text-amber-300">{warning}</p>)}
      </div>
    </div>

    <div className="xl:col-span-2">
      <Card className="bg-zinc-900/40 border-zinc-800 shadow-xl min-h-[600px]">
        <CardHeader className="border-b border-zinc-800/50 pb-6 gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div><CardTitle className="text-zinc-100">Digital menu editor</CardTitle><CardDescription className="text-zinc-400">{loading ? 'Loading live menu…' : `${categories.length} categories · ${itemCount} items · ${currency}`}</CardDescription></div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => dirty ? setReloadOpen(true) : void loadLiveMenu()} disabled={loading || saving} className="border-zinc-700 text-zinc-200"><RotateCcw className="mr-2 h-4 w-4" /> Reload live</Button>
            <Button onClick={requestPublish} disabled={loading || saving || !dirty || !categories.length} className="bg-white text-zinc-950 hover:bg-zinc-200"><Save className="mr-2 h-4 w-4" /> Review publish</Button>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {error && <p role="alert" className="mb-5 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</p>}
          {notice && <p role="status" className="mb-5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">{notice}</p>}
          {dirty && <p className="mb-5 text-sm text-amber-300">Unpublished draft. Guests still see the current live menu.</p>}
          {loading ? <div className="h-64 flex items-center justify-center text-zinc-400"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading menu</div> : categories.length === 0 ?
            <div className="flex flex-col items-center justify-center h-64 text-zinc-500 space-y-4"><UtensilsCrossed className="w-12 h-12 opacity-30" /><p>Import a photo or add your first category.</p><Button variant="outline" className="border-zinc-700 text-zinc-200" onClick={() => edit(() => [{ name: 'New category', items: [] }])}><Plus className="mr-2 h-4 w-4" /> Add category</Button></div> :
            <div className="space-y-6">
              {categories.map((category, ci) => <div key={ci} className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-4 space-y-4">
                <div className="flex items-center gap-3 border-b border-zinc-800 pb-4"><Input aria-label={`Category ${ci + 1} name`} value={category.name} onChange={(event) => edit((draft) => { draft[ci].name = event.target.value; return draft; })} className="font-bold text-lg text-white bg-zinc-950 border-zinc-700 max-w-sm" /><Button aria-label={`Remove ${category.name} category`} variant="ghost" size="icon" className="ml-auto text-zinc-400 hover:text-red-400" onClick={() => edit((draft) => draft.filter((_, index) => index !== ci))}><Trash2 className="h-4 w-4" /></Button></div>
                <div className="space-y-3">
                  {category.items.map((item, ii) => <div key={ii} className="rounded-lg border border-zinc-800 bg-zinc-900/80 p-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem_auto]">
                    <div className="space-y-2 min-w-0"><Input aria-label={`Item ${ii + 1} name in ${category.name}`} value={item.name} placeholder="Item name" onChange={(event) => edit((draft) => { draft[ci].items[ii].name = event.target.value; return draft; })} className="text-white bg-zinc-950 border-zinc-800" /><Input aria-label={`Description for ${item.name}`} value={item.description} placeholder="Description (optional)" onChange={(event) => edit((draft) => { draft[ci].items[ii].description = event.target.value; return draft; })} className="text-zinc-200 bg-zinc-950 border-zinc-800" /></div>
                    <div className="space-y-2"><Label className="text-xs text-zinc-400">Price · {currency}</Label><Input aria-label={`Price for ${item.name} in ${currency}`} type="number" min="0" max="999999.99" step="0.01" value={item.price} placeholder="Required" onChange={(event) => edit((draft) => { draft[ci].items[ii].price = event.target.value; return draft; })} className={`bg-zinc-950 text-white ${item.price === '' ? 'border-amber-500/70' : 'border-zinc-800'}`} /></div>
                    <div className="flex items-center gap-1 sm:flex-col sm:items-end sm:justify-between"><Button type="button" variant="outline" size="sm" onClick={() => edit((draft) => { draft[ci].items[ii].available = !item.available; return draft; })} className={`text-xs ${item.available ? 'border-emerald-500/40 text-emerald-300' : 'border-zinc-700 text-zinc-400'}`}>{item.available ? 'Available' : 'Hidden'}</Button><Button aria-label={`Remove ${item.name}`} variant="ghost" size="icon" className="text-zinc-400 hover:text-red-400" onClick={() => edit((draft) => { draft[ci].items.splice(ii, 1); return draft; })}><Trash2 className="h-4 w-4" /></Button></div>
                  </div>)}
                  <Button variant="ghost" size="sm" className="text-zinc-300 hover:text-rose-300" onClick={() => edit((draft) => { draft[ci].items.push({ name: '', description: '', price: '', available: true }); return draft; })}><Plus className="mr-2 h-4 w-4" /> Add item</Button>
                </div>
              </div>)}
              <Button variant="outline" className="w-full border-dashed border-zinc-700 text-zinc-300 h-12" onClick={() => edit((draft) => [...draft, { name: '', items: [] }])}><Plus className="mr-2 h-4 w-4" /> Add category</Button>
            </div>}
        </CardContent>
      </Card>
    </div>

    <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
      <DialogContent className="bg-zinc-900 text-zinc-100 border border-zinc-700"><DialogHeader><DialogTitle>Publish this menu?</DialogTitle><DialogDescription className="text-zinc-400">This replaces the live QR menu with {categories.length} categories and {itemCount} items. Past orders keep their original item references. Review all AI extracted details first.</DialogDescription></DialogHeader><DialogFooter className="border-zinc-700 bg-zinc-900"><Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={saving}>Keep editing</Button><Button onClick={() => void publish()} disabled={saving} className="bg-rose-500 text-white hover:bg-rose-600">{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Publish menu</Button></DialogFooter></DialogContent>
    </Dialog>
    <Dialog open={reloadOpen} onOpenChange={setReloadOpen}>
      <DialogContent className="bg-zinc-900 text-zinc-100 border border-zinc-700"><DialogHeader><DialogTitle>Discard this draft?</DialogTitle><DialogDescription className="text-zinc-400">Your unsaved menu edits will be replaced by the current live menu.</DialogDescription></DialogHeader><DialogFooter className="border-zinc-700 bg-zinc-900"><Button variant="outline" onClick={() => setReloadOpen(false)}>Keep editing</Button><Button className="bg-rose-500 text-white hover:bg-rose-600" onClick={() => { setReloadOpen(false); void loadLiveMenu(); }}>Discard and reload</Button></DialogFooter></DialogContent>
    </Dialog>
  </div>;
}
