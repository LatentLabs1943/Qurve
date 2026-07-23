import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { UploadCloud, Loader2, Sparkles, Plus, Save, GripVertical, Trash2, UtensilsCrossed } from 'lucide-react';
import api from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';

interface MenuItem {
  name: string;
  description: string | null;
  price: number;
}

interface MenuCategory {
  name: string;
  items: MenuItem[];
}

export default function MenuEditor() {
  const [file, setFile] = useState<File | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const { restaurantId } = useAuthStore();
  const [isSaving, setIsSaving] = useState(false);

  const handleUpload = async () => {
    if (!file) {
        alert("Please select a file first.");
        return;
    }
    if (!restaurantId) {
        alert("You don't have a restaurant assigned yet. Please contact support or create one.");
        return;
    }
    
    setIsExtracting(true);
    const formData = new FormData();
    formData.append('menu_image', file);
    formData.append('restaurant_id', restaurantId.toString());

    try {
      const res = await api.post('/menu/extract', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (res.data.categories) {
        setCategories(res.data.categories);
      }
    } catch (err) {
      console.error('Failed to extract menu', err);
      // Fallback for testing visual editor if API key is absent
      alert("Failed to extract or API key missing. Check backend logs.");
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSave = async () => {
    if (!restaurantId) return;
    setIsSaving(true);
    try {
      await api.post('/menu/bulk-save', {
        restaurant_id: restaurantId,
        categories
      });
      alert('Menu saved successfully! 🚀');
    } catch (err) {
      console.error(err);
      alert('Failed to save menu');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
      {/* AI Extraction Panel */}
      <div className="xl:col-span-1 space-y-6">
        <Card className="bg-zinc-900/40 border-zinc-800 shadow-xl overflow-hidden relative group">
          <div className="absolute inset-0 bg-gradient-to-br from-rose-500/5 to-orange-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-zinc-100">
              <Sparkles className="w-5 h-5 text-rose-500" /> AI Menu Magic
            </CardTitle>
            <CardDescription className="text-zinc-400">
              Upload a photo of your physical menu, and our Gemini AI will instantly convert it into a digital structure.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 relative">
            <div className="border-2 border-dashed border-zinc-800 rounded-xl p-8 text-center hover:bg-zinc-800/20 transition-colors">
              <Input 
                type="file" 
                accept="image/*" 
                className="hidden" 
                id="menu-upload"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
              <Label htmlFor="menu-upload" className="cursor-pointer flex flex-col items-center gap-4">
                <div className="h-16 w-16 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-500">
                  <UploadCloud className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <p className="text-zinc-200 font-medium">{file ? file.name : 'Click to select menu photo'}</p>
                  <p className="text-zinc-500 text-sm">JPG, PNG up to 10MB</p>
                </div>
              </Label>
            </div>
            
            <Button 
              className="w-full bg-gradient-to-r from-rose-500 to-orange-500 hover:from-rose-600 hover:to-orange-600 text-white border-0 shadow-lg shadow-rose-500/20 transition-all hover:scale-[1.02]"
              disabled={!file || isExtracting}
              onClick={handleUpload}
            >
              {isExtracting ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Analyzing Image...</>
              ) : (
                <>Extract Menu Items</>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Visual Editor Panel */}
      <div className="xl:col-span-2">
        <Card className="bg-zinc-900/40 border-zinc-800 shadow-xl min-h-[600px]">
          <CardHeader className="flex flex-row items-center justify-between border-b border-zinc-800/50 pb-6">
            <div>
              <CardTitle className="text-zinc-100">Digital Menu Editor</CardTitle>
              <CardDescription className="text-zinc-400">Review, edit, and organize your categories and items.</CardDescription>
            </div>
            <Button 
              onClick={handleSave} 
              disabled={isSaving || categories.length === 0}
              className="bg-white text-zinc-950 hover:bg-zinc-200 shadow-lg shadow-white/10"
            >
              {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Publish Menu
            </Button>
          </CardHeader>
          <CardContent className="p-6">
            {categories.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-zinc-500 space-y-4">
                <UtensilsCrossed className="w-12 h-12 opacity-20" />
                <p>Upload an image or add categories manually to begin.</p>
                <Button variant="outline" className="border-zinc-800 text-zinc-300 hover:bg-zinc-800 hover:text-white" onClick={() => setCategories([{ name: 'New Category', items: [] }])}>
                  <Plus className="mr-2 h-4 w-4" /> Add Category Manually
                </Button>
              </div>
            ) : (
              <div className="space-y-8 animate-in fade-in duration-500">
                {categories.map((cat, cIdx) => (
                  <div key={cIdx} className="bg-zinc-950/50 rounded-xl border border-zinc-800/80 p-4 shadow-sm relative group">
                    <div className="flex items-center gap-3 mb-4 pb-3 border-b border-zinc-800/50">
                      <GripVertical className="text-zinc-600 cursor-grab active:cursor-grabbing w-5 h-5 opacity-0 group-hover:opacity-100 transition-opacity" />
                      <Input 
                        value={cat.name} 
                        onChange={(e) => {
                          const newCats = [...categories];
                          newCats[cIdx].name = e.target.value;
                          setCategories(newCats);
                        }}
                        className="font-bold text-lg text-white bg-transparent border-transparent hover:border-zinc-700 focus:border-rose-500 focus:ring-1 focus:ring-rose-500 h-10 px-2 max-w-[300px]"
                      />
                      <div className="flex-1" />
                      <Button variant="ghost" size="icon" className="text-zinc-500 hover:text-red-400 hover:bg-red-500/10" onClick={() => setCategories(categories.filter((_, i) => i !== cIdx))}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>

                    <div className="space-y-3 px-8">
                      {cat.items.map((item, iIdx) => (
                        <div key={iIdx} className="flex gap-4 items-start bg-zinc-900/80 p-3 rounded-lg border border-zinc-800/50 hover:border-zinc-700 transition-colors group/item">
                          <GripVertical className="text-zinc-600 cursor-grab active:cursor-grabbing w-4 h-4 mt-3 opacity-0 group-hover/item:opacity-100 transition-opacity" />
                          <div className="flex-1 space-y-2">
                            <Input 
                              value={item.name} 
                              placeholder="Item Name"
                              onChange={(e) => {
                                const newCats = [...categories];
                                newCats[cIdx].items[iIdx].name = e.target.value;
                                setCategories(newCats);
                              }}
                              className="font-medium text-white bg-zinc-950 border-zinc-800 focus:border-rose-500"
                            />
                            <Input 
                              value={item.description || ''} 
                              placeholder="Description (optional)"
                              onChange={(e) => {
                                const newCats = [...categories];
                                newCats[cIdx].items[iIdx].description = e.target.value;
                                setCategories(newCats);
                              }}
                              className="text-sm bg-zinc-950 border-zinc-800 focus:border-rose-500 text-zinc-400"
                            />
                          </div>
                          <div className="w-28 relative">
                            <span className="absolute left-3 top-2.5 text-zinc-500">$</span>
                            <Input 
                              type="number"
                              value={item.price} 
                              onChange={(e) => {
                                const newCats = [...categories];
                                newCats[cIdx].items[iIdx].price = parseFloat(e.target.value);
                                setCategories(newCats);
                              }}
                              className="pl-7 text-white bg-zinc-950 border-zinc-800 focus:border-emerald-500 font-mono"
                            />
                          </div>
                          <Button variant="ghost" size="icon" className="text-zinc-600 hover:text-red-400 hover:bg-red-500/10 mt-1" onClick={() => {
                            const newCats = [...categories];
                            newCats[cIdx].items = newCats[cIdx].items.filter((_, i) => i !== iIdx);
                            setCategories(newCats);
                          }}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                      
                      <Button variant="ghost" size="sm" className="text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 mt-2" onClick={() => {
                        const newCats = [...categories];
                        newCats[cIdx].items.push({ name: 'New Item', description: '', price: 0 });
                        setCategories(newCats);
                      }}>
                        <Plus className="w-4 h-4 mr-2" /> Add Item
                      </Button>
                    </div>
                  </div>
                ))}
                
                <Button variant="outline" className="w-full border-dashed border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-800 hover:border-zinc-700 h-14" onClick={() => setCategories([...categories, { name: 'New Category', items: [] }])}>
                  <Plus className="mr-2 h-5 w-5" /> Add New Category
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
