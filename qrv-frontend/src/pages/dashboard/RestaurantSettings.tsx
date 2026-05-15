import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Save } from 'lucide-react';
import api from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';

export default function RestaurantSettings() {
  const { restaurantId } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    description: '',
    address: '',
    phone: '',
  });

  useEffect(() => {
    if (restaurantId) {
      loadProfile();
    }
  }, [restaurantId]);

  const loadProfile = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/restaurants/${restaurantId}`);
      setFormData({
        name: res.data.name || '',
        slug: res.data.slug || '',
        description: res.data.description || '',
        address: res.data.address || '',
        phone: res.data.phone || '',
      });
    } catch (err) {
      console.error('Failed to load restaurant profile', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!restaurantId) return;
    setSaving(true);
    try {
      await api.patch(`/restaurants/${restaurantId}`, formData);
      alert('Profile updated successfully!');
    } catch (err) {
      console.error('Failed to save profile', err);
      alert('Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 flex justify-center"><Loader2 className="animate-spin w-8 h-8 text-zinc-500" /></div>;
  }

  return (
    <Card className="bg-zinc-900/40 border-zinc-800 shadow-xl">
      <CardHeader>
        <CardTitle className="text-zinc-100">Restaurant Profile</CardTitle>
        <CardDescription className="text-zinc-400">Update your restaurant's public details and branding.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label htmlFor="name" className="text-zinc-300">Restaurant Name</Label>
            <Input 
              id="name"
              value={formData.name} 
              onChange={(e) => setFormData({...formData, name: e.target.value})}
              className="bg-zinc-950 border-zinc-800 focus:border-rose-500 text-white" 
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="slug" className="text-zinc-300">URL Slug</Label>
            <Input 
              id="slug"
              value={formData.slug} 
              onChange={(e) => setFormData({...formData, slug: e.target.value})}
              className="bg-zinc-950 border-zinc-800 focus:border-rose-500 text-white font-mono" 
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="description" className="text-zinc-300">Description</Label>
          <Input 
            id="description"
            value={formData.description} 
            onChange={(e) => setFormData({...formData, description: e.target.value})}
            className="bg-zinc-950 border-zinc-800 focus:border-rose-500 text-white" 
            placeholder="A short description of your restaurant"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label htmlFor="address" className="text-zinc-300">Address</Label>
            <Input 
              id="address"
              value={formData.address} 
              onChange={(e) => setFormData({...formData, address: e.target.value})}
              className="bg-zinc-950 border-zinc-800 focus:border-rose-500 text-white" 
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone" className="text-zinc-300">Phone Number</Label>
            <Input 
              id="phone"
              value={formData.phone} 
              onChange={(e) => setFormData({...formData, phone: e.target.value})}
              className="bg-zinc-950 border-zinc-800 focus:border-rose-500 text-white" 
            />
          </div>
        </div>

        <Button 
          onClick={handleSave} 
          disabled={saving}
          className="bg-gradient-to-r from-rose-500 to-orange-500 hover:from-rose-600 hover:to-orange-600 text-white border-0 mt-4"
        >
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Save Changes
        </Button>
      </CardContent>
    </Card>
  );
}
