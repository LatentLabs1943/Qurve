import { ArrowRight, ChefHat, ClipboardList, QrCode, Sparkles, UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router-dom';

const steps = [
  { icon: QrCode, title: 'A menu on every table', detail: 'Create a table, print its QR code, and let guests browse without waiting for a paper menu.' },
  { icon: UtensilsCrossed, title: 'Orders with context', detail: 'Guests send their choices and notes from the table. The kitchen sees the right items and table.' },
  { icon: ClipboardList, title: 'A clear service queue', detail: 'Staff move orders from placed to prepared and delivered while guests can check progress.' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#f5f0e8] text-[#25251f] selection:bg-orange-300">
      <header className="border-b border-[#d8d0c4]">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-10" aria-label="Main navigation">
          <Link to="/" className="flex items-center gap-3 text-2xl font-black tracking-tight">
            <span className="flex size-10 items-center justify-center rounded-xl bg-[#e95d34] text-white">Q</span>
            qurve<span className="text-[#e95d34]">.</span>
          </Link>
          <div className="flex items-center gap-4 text-sm font-semibold sm:gap-7">
            <Link to="/staff/login" className="hidden text-[#615e56] hover:text-[#25251f] sm:inline">Staff access</Link>
            <Link to="/admin/login" className="text-[#615e56] hover:text-[#25251f]">Sign in</Link>
            <Link to="/signup" className="rounded-full bg-[#25251f] px-5 py-3 text-white transition hover:bg-[#e95d34]">Get started</Link>
          </div>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 lg:grid-cols-[1.05fr_.95fr] lg:px-10 lg:py-28">
          <div>
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#d8d0c4] bg-white/60 px-4 py-2 text-xs font-bold uppercase tracking-[.18em] text-[#a4502e]">
              <Sparkles className="size-4" /> Better service, from first scan
            </div>
            <h1 className="max-w-3xl font-serif text-6xl leading-[1.02] tracking-[-.045em] sm:text-7xl lg:text-[5.5rem]">
              Less waiting.<br /><em className="font-normal text-[#e95d34]">More dining.</em>
            </h1>
            <p className="mt-8 max-w-xl text-lg leading-8 text-[#625e55]">
              Qurve brings your menu, table orders, and kitchen queue together. Give guests a smooth start and keep your team in step through every course.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-5">
              <Link to="/signup" className="inline-flex items-center gap-3 rounded-full bg-[#e95d34] px-7 py-4 font-bold text-white shadow-[0_16px_35px_-16px_#b54224] transition hover:-translate-y-1 hover:bg-[#cf4f2a]">
                Create your restaurant <ArrowRight className="size-5" />
              </Link>
              <a href="#how-it-works" className="border-b-2 border-[#25251f] pb-1 font-bold">See how it works</a>
            </div>
            <p className="mt-6 text-sm text-[#777168]">Free demo access. Online checkout is not enabled.</p>
          </div>

          <div className="relative mx-auto w-full max-w-lg">
            <div className="absolute -left-5 -top-5 size-32 rounded-full bg-[#e8ae7d]/40 blur-3xl" aria-hidden="true" />
            <div className="absolute -bottom-8 -right-8 size-44 rounded-full bg-[#e95d34]/20 blur-3xl" aria-hidden="true" />
            <div className="relative overflow-hidden rounded-[2rem] border border-[#d7c9b6] bg-[#282820] p-5 text-[#f8f1e7] shadow-[0_40px_90px_-35px_#4d3829] sm:p-8">
              <div className="flex items-center justify-between border-b border-white/10 pb-6">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-[.22em] text-[#ed9b71]">Table experience</span>
                  <h2 className="mt-2 font-serif text-3xl">A menu that moves.</h2>
                </div>
                <div className="flex size-12 items-center justify-center rounded-2xl bg-[#e95d34]"><QrCode className="size-6" /></div>
              </div>
              <div className="space-y-3 py-6" aria-label="Illustrative ordering flow">
                {[['01', 'Guest scans the table code'], ['02', 'Order lands in the kitchen'], ['03', 'Team updates each course']].map(([number, label]) => (
                  <div key={number} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[.05] px-5 py-4">
                    <span className="font-mono text-sm text-[#ed9b71]">{number}</span>
                    <span className="font-medium">{label}</span>
                    <ArrowRight className="ml-auto size-4 text-[#ed9b71]" />
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-3 rounded-2xl bg-[#e95d34] px-5 py-4 font-semibold text-white">
                <ChefHat className="size-5" /> One shared view from table to team
              </div>
            </div>
            <span className="absolute -bottom-6 -left-4 rounded-xl border border-[#d8d0c4] bg-white px-5 py-3 text-sm font-bold shadow-lg sm:-left-8">Made for the rush, too.</span>
          </div>
        </section>

        <section id="how-it-works" className="border-t border-[#d8d0c4] bg-[#ede5da] px-6 py-20 lg:px-10">
          <div className="mx-auto max-w-7xl">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.2em] text-[#a4502e]">From table to kitchen</p>
                <h2 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">One calmer service flow.</h2>
              </div>
              <Link to="/signup" className="inline-flex items-center gap-2 font-bold text-[#a4502e] hover:text-[#e95d34]">Start setting up <ArrowRight className="size-4" /></Link>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {steps.map(({ icon: Icon, title, detail }) => (
                <article key={title} className="rounded-3xl border border-[#d8d0c4] bg-[#f8f4ed] p-8">
                  <div className="mb-8 flex size-12 items-center justify-center rounded-xl bg-[#fbe3d4] text-[#bb4d2c]"><Icon className="size-6" /></div>
                  <h3 className="font-serif text-2xl">{title}</h3>
                  <p className="mt-4 leading-7 text-[#625e55]">{detail}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#d8d0c4] px-6 py-8 text-sm text-[#777168] lg:px-10">
        <span>© {new Date().getFullYear()} Qurve</span>
        <span>Built for thoughtful hospitality.</span>
      </footer>
    </div>
  );
}
