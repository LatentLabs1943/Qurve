import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/store/authStore';
import api from '@/lib/axios';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { setAuth } = useAuthStore();
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      const res = await api.post('/owner/login', { email, password });
      // We also need the restaurant ID. A user might have many, but let's fetch the first one.
      const authData = res.data;
      
      setAuth(authData.token, authData.user, authData.role);
      
      // Fetch restaurant
      const restRes = await api.get('/restaurants', {
        headers: { Authorization: `Bearer ${authData.token}` }
      });
      
      if (restRes.data.length > 0) {
        setAuth(authData.token, authData.user, authData.role, restRes.data[0].id);
        navigate('/dashboard');
      } else {
        navigate('/onboarding');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 selection:bg-rose-500 selection:text-white font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="mx-auto h-16 w-16 rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 flex items-center justify-center shadow-2xl shadow-rose-500/20 mb-6">
          <span className="font-bold text-white text-3xl">Q</span>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-zinc-50 tracking-tight">
          Sign in to Qurve
        </h2>
        <p className="mt-2 text-center text-sm text-zinc-400">
          Manage your interactive restaurant experience.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <Card className="bg-zinc-900/50 border-zinc-800 shadow-2xl backdrop-blur-xl">
          <CardHeader>
            <CardTitle className="text-zinc-100">Welcome Back</CardTitle>
            <CardDescription className="text-zinc-400">Enter your owner credentials.</CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <div className="mb-4 p-3 rounded bg-red-500/10 border border-red-500/50 text-red-500 text-sm">
                {error}
              </div>
            )}
            <form className="space-y-6" onSubmit={handleLogin}>
              <div>
                <label className="block text-sm font-medium text-zinc-300">Email address</label>
                <div className="mt-1">
                  <Input 
                    type="email" 
                    required 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="bg-zinc-950 border-zinc-800 text-zinc-100 focus:border-rose-500 focus:ring-rose-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-300">Password</label>
                <div className="mt-1">
                  <Input 
                    type="password" 
                    required 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-zinc-950 border-zinc-800 text-zinc-100 focus:border-rose-500 focus:ring-rose-500"
                  />
                </div>
              </div>

              <Button 
                type="submit" 
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-lg shadow-rose-500/20 text-sm font-medium text-white bg-gradient-to-r from-rose-500 to-orange-500 hover:from-rose-600 hover:to-orange-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-rose-500 focus:ring-offset-zinc-900 transition-all hover:scale-[1.02]"
                disabled={loading}
              >
                {loading ? <Loader2 className="animate-spin h-5 w-5" /> : 'Sign in'}
              </Button>
            </form>
            <p className="mt-6 text-center text-sm text-zinc-400">New to Qurve? <Link to="/signup" className="font-semibold text-orange-400 hover:underline">Create an account</Link></p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
