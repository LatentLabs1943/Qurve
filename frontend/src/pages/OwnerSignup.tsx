import { useState } from 'react';
import { isAxiosError } from 'axios';
import { ArrowLeft, ArrowRight, Loader2, QrCode } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import api from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';

export default function OwnerSignup() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const register = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password !== confirmation) {
      setError('Passwords do not match.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/owner/register', {
        name: name.trim(), email: email.trim(), password, password_confirmation: confirmation,
      });
      setAuth(data.token, data.user, data.role);
      navigate('/onboarding', { replace: true });
    } catch (caught) {
      const errors = isAxiosError(caught) ? caught.response?.data?.errors : null;
      setError((errors && Object.values(errors).flat()[0] as string) || 'Could not create the account. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="grid min-h-screen bg-[#f5f0e8] text-[#25251f] lg:grid-cols-[.9fr_1.1fr]">
      <aside className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-16 lg:py-12">
        <Link to="/" className="inline-flex items-center gap-3 text-2xl font-black tracking-tight">
          <span className="flex size-10 items-center justify-center rounded-xl bg-[#e95d34] text-white">Q</span> qurve<span className="-ml-3 text-[#e95d34]">.</span>
        </Link>
        <div className="max-w-lg py-16">
          <div className="mb-8 flex size-14 items-center justify-center rounded-2xl bg-[#fbe3d4] text-[#b94c2c]"><QrCode className="size-7" /></div>
          <h1 className="font-serif text-5xl leading-tight tracking-tight sm:text-6xl">Set the table for better service.</h1>
          <p className="mt-7 max-w-md text-lg leading-8 text-[#625e55]">Create your account, add your restaurant, then build a menu and table QR codes from one dashboard.</p>
        </div>
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#625e55] hover:text-[#e95d34]"><ArrowLeft className="size-4" /> Back to Qurve</Link>
      </aside>

      <section className="flex items-center justify-center bg-[#282820] px-6 py-12 text-white sm:px-12">
        <div className="w-full max-w-md">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#ed9b71]">Step 1 of 2</p>
          <h2 className="mt-3 font-serif text-4xl">Create your account</h2>
          <p className="mt-3 text-[#b4b0a7]">Already have one? <Link to="/admin/login" className="font-semibold text-[#ffad80] hover:underline">Sign in</Link></p>
          {error && <p role="alert" className="mt-6 rounded-xl border border-red-400/40 bg-red-500/10 p-4 text-sm text-red-200">{error}</p>}
          <form onSubmit={register} className="mt-9 space-y-5">
            <label className="block text-sm font-medium">Your name
              <input autoComplete="name" required maxLength={255} value={name} onChange={(e) => setName(e.target.value)} className="mt-2 w-full rounded-xl border border-white/15 bg-white/[.06] px-4 py-3 text-white outline-none focus:border-[#ed9b71]" />
            </label>
            <label className="block text-sm font-medium">Email address
              <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-2 w-full rounded-xl border border-white/15 bg-white/[.06] px-4 py-3 text-white outline-none focus:border-[#ed9b71]" />
            </label>
            <label className="block text-sm font-medium">Password
              <input type="password" autoComplete="new-password" required minLength={12} value={password} onChange={(e) => setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-white/15 bg-white/[.06] px-4 py-3 text-white outline-none focus:border-[#ed9b71]" />
              <span className="mt-1 block text-xs font-normal text-[#b4b0a7]">Use at least 12 characters.</span>
            </label>
            <label className="block text-sm font-medium">Confirm password
              <input type="password" autoComplete="new-password" required minLength={12} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} className="mt-2 w-full rounded-xl border border-white/15 bg-white/[.06] px-4 py-3 text-white outline-none focus:border-[#ed9b71]" />
            </label>
            <button type="submit" disabled={saving} className="flex w-full items-center justify-center gap-3 rounded-xl bg-[#e95d34] px-5 py-4 font-bold text-white transition hover:bg-[#cf4f2a] disabled:opacity-60">
              {saving ? <Loader2 className="size-5 animate-spin" /> : <>Continue to restaurant setup <ArrowRight className="size-5" /></>}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
