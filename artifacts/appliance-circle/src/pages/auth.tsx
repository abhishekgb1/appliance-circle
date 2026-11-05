import { useState, type FormEvent, type ReactNode } from 'react';
import { ArrowRight, CalendarCheck2, ClipboardList, ShieldCheck, UserRound, Wrench } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { PublicSiteShell } from '@/components/app-shell';

const apiBase = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export default function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const [, navigate] = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      const response = await fetch(`${apiBase}/api/auth/${mode === 'login' ? 'login' : 'signup'}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const responseBody = await response.text();
      let data: { role?: string; error?: string };
      try {
        data = responseBody ? JSON.parse(responseBody) as { role?: string; error?: string } : {};
      } catch {
        throw new Error(`The service returned a non-API response (HTTP ${response.status}). Check VITE_API_BASE_URL and make sure the API server is running.`);
      }
      if (!responseBody) {
        throw new Error(response.ok
          ? 'The service returned an empty response. Please try again.'
          : `The service is unavailable (HTTP ${response.status}). Check VITE_API_BASE_URL, start the API server, and verify database configuration.`);
      }
      if (!response.ok) throw new Error(data.error ?? 'Unable to continue.');
      navigate(data.role === 'admin' ? '/bookings' : '/dashboard');
    } catch (requestError) {
      setError(requestError instanceof TypeError
        ? 'Cannot reach the service API. Make sure the API server is running and its database is configured.'
        : requestError instanceof Error ? requestError.message : 'Unable to continue.');
    } finally {
      setPending(false);
    }
  };

  return <PublicSiteShell>
    <main className="mx-auto grid min-h-[calc(100dvh-4rem)] max-w-[1120px] items-center gap-10 px-4 py-10 sm:px-7 md:grid-cols-[.92fr_1.08fr] lg:px-10">
      <div className="relative hidden min-h-[580px] overflow-hidden rounded-[2rem] border border-white/10 bg-white/[.04] text-white shadow-2xl shadow-blue-950/30 backdrop-blur-xl md:block">
        <img src="/appliance-service.png" alt="A home appliance technician helping a customer with a washing machine" className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/45 to-slate-950/5" />
        <div className="absolute inset-x-0 bottom-0 p-8 lg:p-10">
          <ShieldCheck className="text-blue-200" size={30} />
          <p className="mt-6 text-[10px] font-bold uppercase tracking-[.24em] text-blue-200">Appliance Circle · Service desk</p>
          <h1 className="mt-4 text-4xl font-extrabold tracking-[-.05em] lg:text-5xl">Care that keeps your home moving.</h1>
          <p className="mt-4 max-w-md text-sm leading-7 text-slate-200">Book repairs, follow every update, and connect with local technicians and plumbers.</p>
          <div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold text-white"><span className="rounded-full border border-white/20 bg-slate-950/40 px-3 py-2">Private accounts</span><span className="rounded-full border border-white/20 bg-slate-950/40 px-3 py-2">Clear repair progress</span><span className="rounded-full border border-white/20 bg-slate-950/40 px-3 py-2">Trusted local service</span></div>
        </div>
      </div>
      <div className="mx-auto w-full max-w-[510px]">
        <div className="rounded-[2rem] border border-white/15 bg-slate-900/45 p-6 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-9">
          <div className="relative mb-5 h-36 overflow-hidden rounded-2xl md:hidden"><img src="/appliance-service.png" alt="A local technician helping with a home appliance repair" className="size-full object-cover" /><div className="absolute inset-0 bg-gradient-to-r from-slate-950/70 to-transparent" /><span className="absolute bottom-3 left-3 text-xs font-bold text-white">Home care, made simple</span></div>
          <div className="grid size-11 place-items-center rounded-2xl border border-blue-300/20 bg-blue-500/10 text-blue-300"><UserRound size={23} /></div>
          <p className="mt-6 text-[10px] font-extrabold uppercase tracking-[.18em] text-blue-300">{mode === 'login' ? 'Welcome back' : 'Create your account'}</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-[-.05em] text-white">{mode === 'login' ? 'Sign in to your account' : 'Join Appliance Circle'}</h2>
          <p className="mt-2 text-sm text-slate-400">{mode === 'login' ? 'Enter your details to continue to your service desk.' : 'Create an account to book repairs and track progress.'}</p>
          <form onSubmit={submit} className="mt-7 space-y-4">
            {mode === 'signup' && <label className="block"><span className="mb-2 block text-xs font-bold text-slate-200">Full name</span><input required minLength={2} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="w-full rounded-xl border border-white/10 bg-slate-950/55 px-3.5 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20" /></label>}
            <label className="block"><span className="mb-2 block text-xs font-bold text-slate-200">Email</span><input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="w-full rounded-xl border border-white/10 bg-slate-950/55 px-3.5 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20" /></label>
            <label className="block"><span className="mb-2 block text-xs font-bold text-slate-200">Password</span><input required={mode === 'signup'} minLength={mode === 'signup' ? 8 : undefined} type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="w-full rounded-xl border border-white/10 bg-slate-950/55 px-3.5 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20" />{mode === 'signup' && <span className="mt-1 block text-[11px] text-slate-400">At least 8 characters.</span>}</label>
            {error && <p role="alert" className="rounded-xl border border-red-400/20 bg-red-500/10 px-3 py-2 text-xs leading-5 text-red-200">{error}</p>}
            <button disabled={pending} className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-950/40 transition hover:bg-blue-500 disabled:opacity-60">{pending ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}<ArrowRight size={16} /></button>
          </form>
          <p className="mt-6 text-center text-xs text-slate-400">{mode === 'login' ? <>No account? <Link href="/signup" className="font-bold text-blue-300 hover:text-blue-200">Create one</Link></> : <>Already registered? <Link href="/login" className="font-bold text-blue-300 hover:text-blue-200">Sign in</Link></>}</p>
          <a href="#about-title" className="mt-3 block text-center text-xs font-semibold text-blue-300 hover:text-blue-200">About Appliance Circle ↓</a>
        </div>
        <section aria-labelledby="about-title" className="mt-5 rounded-2xl border border-white/10 bg-white/[.04] p-5 backdrop-blur-xl">
          <h2 id="about-title" className="text-sm font-bold text-white">What you can do with Appliance Circle</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <AboutFeature icon={<Wrench size={17} />} title="Book a service" text="Request appliance repair or plumbing." image="/home-appliances.png" alt="Home appliances ready for service" />
            <AboutFeature icon={<CalendarCheck2 size={17} />} title="Track progress" text="See booking status and technician assignment." image="/repair-at-home-hero.png" alt="Technician working at a customer's home" />
            <AboutFeature icon={<ClipboardList size={17} />} title="Coordinate work" text="Admins manage bookings and service teams." image="/appliance-service.png" alt="Technician coordinating an appliance repair" />
          </div>
          <p className="mt-4 border-t border-white/10 pt-3 text-xs leading-5 text-slate-400">Customer accounts can be created here. Administrator access is configured separately and cannot be created through customer signup. <a className="font-semibold text-blue-300 hover:text-blue-200" href={`https://wa.me/919353096739?text=${encodeURIComponent('Hello, I would like information about appliance insurance and available coverage.')}`} target="_blank" rel="noopener noreferrer">Ask about appliance insurance on WhatsApp</a>.</p>
        </section>
      </div>
    </main>
  </PublicSiteShell>;
}

function AboutFeature({ icon, title, text, image, alt }: { icon: ReactNode; title: string; text: string; image: string; alt: string }) {
  return <div className="overflow-hidden rounded-xl border border-white/10 bg-slate-950/35"><img src={image} alt={alt} loading="lazy" className="h-24 w-full object-cover" /><div className="p-3"><span className="text-blue-300">{icon}</span><h3 className="mt-2 text-xs font-semibold text-slate-100">{title}</h3><p className="mt-1 text-[11px] leading-4 text-slate-400">{text}</p></div></div>;
}
