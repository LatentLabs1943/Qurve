import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, ChefHat } from 'lucide-react';
import api from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';

export default function StaffLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await api.post('/staff/login', { email, password });
      setAuth(res.data.token, res.data.user, res.data.role, res.data.restaurant_id);
      
      // Navigate to the staff portal for their restaurant slug
      navigate(`/staff/${res.data.slug}`);
    } catch (err: any) {
      setError('Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-950 p-4 font-sans selection:bg-emerald-500 selection:text-white">
      <Card className="w-full max-w-md bg-zinc-900/50 backdrop-blur-xl border-zinc-800 shadow-2xl rounded-3xl overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-emerald-500 to-teal-500 w-full" />
        <CardHeader className="text-center pt-8">
          <div className="mx-auto w-16 h-16 bg-zinc-800 rounded-full flex items-center justify-center mb-4 shadow-inner">
            <ChefHat className="w-8 h-8 text-emerald-500" />
          </div>
          <CardTitle className="text-3xl font-extrabold text-white tracking-tight">Staff Portal</CardTitle>
          <CardDescription className="text-zinc-400 mt-2">Sign in to access the Kitchen Display System.</CardDescription>
        </CardHeader>
        <CardContent className="px-8 pb-10">
          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <Label className="text-zinc-300 font-semibold ml-1">Email Address</Label>
              <Input 
                type="email" 
                value={email} 
                onChange={e => setEmail(e.target.value)} 
                required 
                className="bg-zinc-950 border-zinc-800 text-white rounded-xl focus:border-emerald-500 py-6"
                placeholder="chef@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-300 font-semibold ml-1">Password</Label>
              <Input 
                type="password" 
                value={password} 
                onChange={e => setPassword(e.target.value)} 
                required 
                className="bg-zinc-950 border-zinc-800 text-white rounded-xl focus:border-emerald-500 py-6"
                placeholder="••••••••"
              />
            </div>
            
            {error && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm font-medium text-center">
                {error}
              </div>
            )}

            <Button 
              type="submit" 
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-6 text-lg rounded-xl shadow-lg shadow-emerald-600/20 transition-all font-bold" 
              disabled={loading}
            >
              {loading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : 'Enter Kitchen'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
