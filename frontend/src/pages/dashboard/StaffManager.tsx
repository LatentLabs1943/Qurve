import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, UserPlus, Trash2, Shield } from 'lucide-react';
import api from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';

interface Staff {
  id: number;
  name: string;
  email: string;
  role: string;
  active: boolean;
}

export default function StaffManager() {
  const { restaurantId } = useAuthStore();
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  
  const [newStaff, setNewStaff] = useState({
    name: '',
    email: '',
    password: '',
    role: 'waiter',
  });

  useEffect(() => {
    if (restaurantId) {
      loadStaff();
    }
  }, [restaurantId]);

  const loadStaff = async () => {
    setLoading(true);
    try {
      const res = await api.get('/staff');
      setStaffList(res.data);
    } catch (err) {
      console.error('Failed to load staff', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddStaff = async () => {
    if (!restaurantId) return;
    setAdding(true);
    try {
      await api.post('/staff', {
        restaurant_id: restaurantId,
        ...newStaff
      });
      alert('Staff member added successfully!');
      setNewStaff({ name: '', email: '', password: '', role: 'waiter' });
      loadStaff();
    } catch (err) {
      console.error('Failed to add staff', err);
      alert('Failed to add staff member. Make sure the email is unique.');
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to remove this staff member?')) return;
    
    try {
      await api.delete(`/staff/${id}`);
      setStaffList(staffList.filter(s => s.id !== id));
    } catch (err) {
      console.error('Failed to delete staff', err);
      alert('Failed to remove staff member.');
    }
  };

  return (
    <Card className="bg-zinc-900/40 border-zinc-800 shadow-xl">
      <CardHeader>
        <CardTitle className="text-zinc-100 flex items-center gap-2">
          <Shield className="w-5 h-5 text-emerald-500" /> Staff Management
        </CardTitle>
        <CardDescription className="text-zinc-400">Add and remove staff accounts for the live queue portal.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-8">
        
        {/* Add Staff Form */}
        <div className="p-5 rounded-xl border border-zinc-800 bg-zinc-950/50 space-y-4">
          <h3 className="font-semibold text-zinc-200">Add New Staff Member</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Name</Label>
              <Input 
                value={newStaff.name} 
                onChange={e => setNewStaff({...newStaff, name: e.target.value})}
                className="bg-zinc-900 border-zinc-800 text-white focus:border-emerald-500"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Email Address</Label>
              <Input 
                type="email"
                value={newStaff.email} 
                onChange={e => setNewStaff({...newStaff, email: e.target.value})}
                className="bg-zinc-900 border-zinc-800 text-white focus:border-emerald-500"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Password</Label>
              <Input 
                type="password"
                value={newStaff.password} 
                onChange={e => setNewStaff({...newStaff, password: e.target.value})}
                className="bg-zinc-900 border-zinc-800 text-white focus:border-emerald-500"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Role</Label>
              <select 
                value={newStaff.role}
                onChange={e => setNewStaff({...newStaff, role: e.target.value})}
                className="flex h-10 w-full items-center justify-between rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="waiter">Waiter</option>
                <option value="chef">Chef</option>
                <option value="manager">Manager</option>
              </select>
            </div>
          </div>
          <Button 
            onClick={handleAddStaff}
            disabled={adding || !newStaff.name || !newStaff.email || !newStaff.password}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {adding ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserPlus className="mr-2 h-4 w-4" />}
            Create Staff Account
          </Button>
        </div>

        {/* Staff List */}
        <div>
          <h3 className="font-semibold text-zinc-200 mb-4">Active Staff</h3>
          {loading ? (
            <div className="flex justify-center p-8"><Loader2 className="w-6 h-6 animate-spin text-zinc-500" /></div>
          ) : staffList.length === 0 ? (
            <p className="text-zinc-500 text-sm text-center py-4">No staff members found.</p>
          ) : (
            <div className="space-y-3">
              {staffList.map((staff) => (
                <div key={staff.id} className="flex items-center justify-between p-4 rounded-lg border border-zinc-800 bg-zinc-900/30">
                  <div>
                    <p className="font-medium text-zinc-200">{staff.name}</p>
                    <p className="text-xs text-zinc-500">{staff.email}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className={`text-xs px-2 py-1 rounded-full border ${
                      staff.role === 'manager' ? 'bg-purple-500/10 text-purple-400 border-purple-500/20' : 
                      staff.role === 'chef' ? 'bg-orange-500/10 text-orange-400 border-orange-500/20' : 
                      'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                    }`}>
                      {staff.role.toUpperCase()}
                    </span>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(staff.id)} className="text-zinc-500 hover:text-red-400 hover:bg-red-500/10">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </CardContent>
    </Card>
  );
}
