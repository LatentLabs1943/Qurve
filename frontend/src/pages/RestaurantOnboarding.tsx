import { useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import { ArrowRight, Loader2, MapPin, Store } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import api from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';

const toSlug = (value: string) => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

export default function RestaurantOnboarding() {
  const navigate = useNavigate();
  const { token, user, role, setAuth } = useAuthStore();
  const [checking, setChecking] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/restaurants').then(({ data }) => {
      if (data.length && token && user && role) {
        setAuth(token, user, role, data[0].id);
        navigate('/dashboard', { replace: true });
      }
    }).catch(() => setError('Could not check your restaurants. Refresh and try again.'))
      .finally(() => setChecking(false));
  }, [navigate, role, setAuth, token, user]);

  const createRestaurant = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      setError('Use lowercase letters, numbers, and hyphens for the URL.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/restaurants', { name: name.trim(), slug, address: address.trim() || null, description: description.trim() || null });
      if (token && user && role) setAuth(token, user, role, data.id);
      navigate('/dashboard', { replace: true });
    } catch (caught) {
      const errors = isAxiosError(caught) ? caught.response?.data?.errors : null;
      setError((errors && Object.values(errors).flat()[0] as string) || 'Could not save the restaurant. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f5f0e8] px-6 py-10 text-[#25251f] sm:py-16">
      <div className="mx-auto max-w-3xl">
        <Link to="/" className="inline-flex items-center gap-3 text-2xl font-black tracking-tight"><span className="flex size-10 items-center justify-center rounded-xl bg-[#e95d34] text-white">Q</span> qurve<span className="-ml-3 text-[#e95d34]">.</span></Link>
        <div className="mt-16 grid gap-10 md:grid-cols-[.85fr_1.15fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-[#a4502e]">Step 2 of 2</p>
            <h1 className="mt-4 font-serif text-5xl leading-tight tracking-tight">Tell us about your place.</h1>
            <p className="mt-5 leading-7 text-[#625e55]">This name appears on your guest menu. You can add your menu and table QR codes after setup.</p>
            <div className="mt-9 flex items-start gap-3 rounded-2xl border border-[#d8d0c4] bg-white/60 p-5 text-sm leading-6 text-[#625e55]"><MapPin className="mt-1 size-5 shrink-0 text-[#a4502e]" /> Use a short, memorable URL name. It will be part of each guest menu link.</div>
          </div>
          <div className="rounded-3xl border border-[#d8d0c4] bg-white p-7 shadow-[0_25px_60px_-38px_#766150] sm:p-9">
            <div className="mb-7 flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-xl bg-[#fbe3d4] text-[#b94c2c]"><Store className="size-5" /></span><h2 className="font-serif text-2xl">Restaurant details</h2></div>
            {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
            {checking ? <div className="flex items-center gap-3 py-10 text-[#625e55]"><Loader2 className="size-5 animate-spin" /> Checking your account…</div> : (
              <form onSubmit={createRestaurant} className="space-y-5">
                <label className="block text-sm font-semibold">Restaurant name
                  <input required maxLength={255} value={name} onChange={(e) => { setName(e.target.value); if (!slugEdited) setSlug(toSlug(e.target.value)); }} placeholder="e.g. Highland House" className="mt-2 w-full rounded-xl border border-[#d8d0c4] bg-[#faf8f4] px-4 py-3 outline-none focus:border-[#e95d34]" />
                </label>
                <label className="block text-sm font-semibold">Menu URL name
                  <input required maxLength={80} value={slug} onChange={(e) => { setSlug(e.target.value.toLowerCase()); setSlugEdited(true); }} placeholder="highland-house" className="mt-2 w-full rounded-xl border border-[#d8d0c4] bg-[#faf8f4] px-4 py-3 font-mono text-sm outline-none focus:border-[#e95d34]" />
                  <span className="mt-1 block text-xs font-normal text-[#777168]">Lowercase letters, numbers, and hyphens only.</span>
                </label>
                <label className="block text-sm font-semibold">Address <span className="font-normal text-[#777168]">(optional)</span>
                  <input maxLength={255} value={address} onChange={(e) => setAddress(e.target.value)} className="mt-2 w-full rounded-xl border border-[#d8d0c4] bg-[#faf8f4] px-4 py-3 outline-none focus:border-[#e95d34]" />
                </label>
                <label className="block text-sm font-semibold">Short description <span className="font-normal text-[#777168]">(optional)</span>
                  <textarea rows={3} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} className="mt-2 w-full resize-none rounded-xl border border-[#d8d0c4] bg-[#faf8f4] px-4 py-3 outline-none focus:border-[#e95d34]" />
                </label>
                <button type="submit" disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#e95d34] px-5 py-4 font-bold text-white transition hover:bg-[#cf4f2a] disabled:opacity-60">
                  {saving ? <Loader2 className="size-5 animate-spin" /> : <>Open dashboard <ArrowRight className="size-5" /></>}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
