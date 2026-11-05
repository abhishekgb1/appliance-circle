import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowRight, Check, ShieldCheck, Sparkles, Star, Wrench, CalendarDays, NotebookTabs } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useCreateBooking, getListBookingsQueryKey } from '@workspace/api-client-react';
import { AppShell } from '@/components/app-shell';
import { trackEvent } from '@/lib/analytics';
import { Link } from 'wouter';

type ServiceCategory = 'appliance' | 'plumbing';
const initialForm = { customerName: '', serviceCategory: 'appliance' as ServiceCategory, applianceType: 'Refrigerator', issue: '', address: '', serviceDate: '', timeSlot: 'Morning · 8am–12pm' };

export default function Home() {
  const [form, setForm] = useState(initialForm);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [today, setToday] = useState(() => new Date());
  const [accountName, setAccountName] = useState('');
  const [applianceName, setApplianceName] = useState('');
  const [reminder, setReminder] = useState('');
  const [savedAppliances, setSavedAppliances] = useState<string[]>(() => JSON.parse(localStorage.getItem('circle-appliances') || '[]'));
  const [savedReminders, setSavedReminders] = useState<string[]>(() => JSON.parse(localStorage.getItem('circle-reminders') || '[]'));
  const queryClient = useQueryClient();
  const createBooking = useCreateBooking();
  useEffect(() => {
    const timer = window.setInterval(() => setToday(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    const apiBase = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
    fetch(`${apiBase}/api/auth/me`, { credentials: 'include' })
      .then(async (response) => response.ok ? response.json() as Promise<{ name?: string }> : null)
      .then((user) => {
        if (user?.name) {
          setAccountName(user.name);
          setForm((current) => ({ ...current, customerName: current.customerName || user.name || '' }));
        }
      })
      .catch(() => undefined);
  }, []);
  const todayInput = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const update = (field: keyof typeof initialForm, value: string) => setForm((current) => ({ ...current, [field]: value }));
  const isPlumbing = form.serviceCategory === 'plumbing';
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!form.customerName.trim() || !form.issue.trim() || !form.address.trim() || !form.serviceDate) {
      setError('A few details are still missing. Add them so we can find the right person.');
      return;
    }
    trackEvent('booking_created', { service_category: form.serviceCategory, appliance_type: form.applianceType });
    createBooking.mutate({ data: form }, {
      onSuccess: () => {
        setSent(true);
        setForm({ ...initialForm, customerName: accountName });
        queryClient.invalidateQueries({ queryKey: getListBookingsQueryKey() });
      },
      onError: () => setError('We could not send that through. Please try once more.'),
    });
  };

  return <AppShell>
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1.08fr)_minmax(420px,.92fr)] lg:gap-16">
      <section className="pt-3 lg:pt-12">
        <div className="rise-in inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 font-mono-ui text-[10px] uppercase tracking-[.17em] text-muted-foreground"><span className="size-1.5 rounded-full bg-blue-400" />Appliance Circle · Service desk</div>
        <h1 className="rise-in delay-1 mt-7 max-w-3xl font-display text-[clamp(3.6rem,7vw,6.7rem)] leading-[.87] tracking-[-.055em] text-primary">Home repairs, with <em className="text-blue-400">clear next steps.</em></h1>
          <p className="rise-in delay-2 mt-7 max-w-xl text-lg leading-8 text-muted-foreground">Request appliance repair or plumbing service, then follow your booking status and technician assignment from your account.</p>
        <div className="mt-10 grid max-w-xl grid-cols-3 border-y border-border py-5">
          <div><p className="font-display text-xl text-primary">Appliances</p><p className="mt-1 text-xs text-muted-foreground">Repair requests</p></div>
          <div className="border-l border-border pl-4"><p className="font-display text-xl text-primary">Plumbing</p><p className="mt-1 text-xs text-muted-foreground">Service requests</p></div>
          <div className="border-l border-border pl-4"><p className="font-display text-xl text-primary">My service</p><p className="mt-1 text-xs text-muted-foreground">Status & assignment</p></div>
        </div>
        <div className="mt-9 flex flex-wrap gap-3 text-xs text-muted-foreground"><span className="flex items-center gap-2"><ShieldCheck size={15} className="text-blue-300" />Account-linked requests</span><span className="flex items-center gap-2"><CalendarDays size={15} className="text-blue-300" />Preferred service window</span><span className="flex items-center gap-2"><NotebookTabs size={15} className="text-blue-300" />Progress tracking</span></div>
      </section>

      <section className="rise-in delay-2 relative">
        <div className="absolute -right-3 -top-4 hidden size-20 rounded-full border border-blue-400/40 lg:block" />
        <div className="relative rounded-[26px] border border-border bg-card p-5 shadow-[0_18px_55px_rgba(41,64,56,.10)] sm:p-8">
          {sent ? <div className="flex min-h-[560px] flex-col items-center justify-center text-center"><div className="mb-6 grid size-16 place-items-center rounded-full bg-accent text-primary"><Check size={30} /></div><p className="font-mono-ui text-[10px] uppercase tracking-[.2em] text-muted-foreground">Request received</p><h2 className="mt-3 font-display text-4xl leading-none text-primary">You are in good hands.</h2><p className="mt-4 max-w-sm text-sm leading-6 text-muted-foreground">Your request is saved. Follow its status and technician assignment from your service dashboard.</p><Link href="/dashboard" className="mt-5 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">Track my repair</Link><button className="mt-3 rounded-xl border border-border px-5 py-3 text-sm font-semibold text-primary hover:bg-muted" onClick={() => setSent(false)} data-testid="button-create-another-booking">Book another repair</button></div> :
            <>
              <div className="mb-7 flex items-start justify-between"><div><p className="font-mono-ui text-[10px] uppercase tracking-[.18em] text-blue-300">Start here</p><h2 className="mt-2 font-display text-3xl leading-none text-primary">What needs attention?</h2></div><div className="grid size-10 place-items-center rounded-xl bg-secondary/60 text-primary"><Wrench size={19} /></div></div>
              <form onSubmit={submit} className="space-y-4">
                 <Field label="Your name" value={form.customerName} onChange={(value) => update('customerName', value)} placeholder="How should we greet you?" testId="input-customer-name" />
                 <label className="block"><span className="mb-2 block text-xs font-semibold text-primary">What kind of help?</span><select value={form.serviceCategory} onChange={(e) => { const serviceCategory = e.target.value as ServiceCategory; setForm((current) => ({ ...current, serviceCategory, applianceType: serviceCategory === 'plumbing' ? 'Leak repair' : 'Refrigerator' })); }} className="w-full rounded-xl border border-input bg-background px-3.5 py-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-secondary" data-testid="select-service-category"><option value="appliance">Appliance repair</option><option value="plumbing">Plumber / plumbing service</option></select></label>
                 <label className="block"><span className="mb-2 block text-xs font-semibold text-primary">{isPlumbing ? 'Plumbing service' : 'Appliance'}</span><select value={form.applianceType} onChange={(e) => update('applianceType', e.target.value)} className="w-full rounded-xl border border-input bg-background px-3.5 py-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-secondary" data-testid="select-appliance-type">{isPlumbing ? <><option>Leak repair</option><option>Drain blockage</option><option>Water heater</option><option>Pipe fitting</option><option>Tap repair</option></> : <><option>Refrigerator</option><option>Washer / dryer</option><option>Oven or range</option><option>Dishwasher</option><option>Other appliance</option></>}</select></label>
                 <label className="block"><span className="mb-2 block text-xs font-semibold text-primary">What is it doing?</span><textarea value={form.issue} onChange={(e) => update('issue', e.target.value)} rows={3} placeholder={isPlumbing ? 'A few words is plenty — leaking pipe, slow drain, no hot water…' : 'A few words is plenty — strange noise, no heat, leaking…'} className="w-full resize-none rounded-xl border border-input bg-background px-3.5 py-3 text-sm outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-secondary" data-testid="textarea-issue" /></label>
                <Field label="Home address" value={form.address} onChange={(value) => update('address', value)} placeholder="Street, city, ZIP" testId="input-address" />
                 <div className="grid gap-4 sm:grid-cols-2"><label className="block"><span className="mb-2 block text-xs font-semibold text-primary">Preferred day</span><input type="date" min={todayInput} value={form.serviceDate} onChange={(e) => update('serviceDate', e.target.value)} className="w-full rounded-xl border border-input bg-background px-3.5 py-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-secondary" data-testid="input-service-date" /></label><label className="block"><span className="mb-2 block text-xs font-semibold text-primary">Time window</span><select value={form.timeSlot} onChange={(e) => update('timeSlot', e.target.value)} className="w-full rounded-xl border border-input bg-background px-3.5 py-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-secondary" data-testid="select-time-slot"><option>Morning · 8am–12pm</option><option>Afternoon · 12pm–4pm</option><option>Early evening · 4pm–7pm</option></select></label></div>
                {!isPlumbing && <a href={`https://wa.me/919353096739?text=${encodeURIComponent('Hello, I would like information about appliance insurance and available coverage.')}`} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 rounded-xl border border-blue-400/25 bg-blue-500/10 p-3.5 transition hover:bg-blue-500/15"><ShieldCheck size={18} className="mt-0.5 shrink-0 text-blue-300"/><span><span className="block text-xs font-semibold text-foreground">Ask about appliance insurance</span><span className="mt-1 block text-[11px] leading-5 text-muted-foreground">Message us on WhatsApp for information. Coverage and eligibility are confirmed by the insurer.</span></span></a>}
                {error && <p className="rounded-lg bg-[#fff0eb] px-3 py-2.5 text-xs leading-5 text-[#984c3a]" data-testid="status-booking-error">{error}</p>}
                <button type="submit" disabled={createBooking.isPending} className="group mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground transition-all hover:-translate-y-0.5 hover:bg-blue-500 disabled:cursor-wait disabled:opacity-60" data-testid="button-submit-booking">{createBooking.isPending ? 'Sending request…' : 'Request a repair'}<ArrowRight size={17} className="transition-transform group-hover:translate-x-1" /></button>
                 <p className="text-center text-[11px] leading-5 text-muted-foreground">Submitting creates a repair request. Its booking status and technician assignment appear on your service dashboard.</p>
              </form>
            </>}
        </div>
      </section>
    </div>
    <section className="mt-20 grid gap-4 border-t border-border pt-7 md:grid-cols-[1fr_1.8fr]">
      <div><p className="font-mono-ui text-[10px] uppercase tracking-[.2em] text-muted-foreground">A clearer service flow</p><h2 className="mt-3 max-w-sm font-display text-3xl leading-tight text-primary">One place for your next steps.</h2></div>
      <div className="grid gap-3 sm:grid-cols-3"><MiniBenefit icon={<Star size={17} />} title="Request service" text="Send appliance repair or plumbing details through your account." /><MiniBenefit icon={<Sparkles size={17} />} title="See progress" text="Check booking status and whether a technician has been assigned." /><MiniBenefit icon={<ShieldCheck size={17} />} title="Private access" text="Customer and operations screens are separated by account role." /></div>
    </section>
    <section className="mt-16 grid gap-5 lg:grid-cols-2">
      <div className="rounded-[24px] border border-border bg-card p-6 sm:p-8"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-accent text-primary"><NotebookTabs size={19}/></span><div><p className="font-mono-ui text-[10px] uppercase tracking-[.16em] text-blue-300">Optional tool</p><h2 className="font-display text-2xl text-primary">Your appliance book</h2></div></div><p className="mt-3 text-sm leading-6 text-muted-foreground">Keep a simple list of appliances in this browser.</p><form className="mt-5 flex gap-2" onSubmit={(event) => { event.preventDefault(); if (!applianceName.trim()) return; const next = [...savedAppliances, applianceName.trim()]; setSavedAppliances(next); localStorage.setItem('circle-appliances', JSON.stringify(next)); setApplianceName(''); trackEvent('appliance_saved'); }}><input value={applianceName} onChange={(event) => setApplianceName(event.target.value)} placeholder="e.g. Kitchen refrigerator" className="min-w-0 flex-1 rounded-xl border border-input bg-background px-3.5 py-3 text-sm"/><button className="rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">Save</button></form>{savedAppliances.length > 0 && <ul className="mt-4 space-y-2">{savedAppliances.map((item, index) => <li key={`${item}-${index}`} className="rounded-lg bg-background px-3 py-2 text-sm text-primary">{item}</li>)}</ul>}<p className="mt-3 text-[11px] text-muted-foreground">Saved locally in this browser. No account sync yet.</p></div>
      <div className="rounded-[24px] border border-border bg-card p-6 sm:p-8"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-accent text-primary"><CalendarDays size={19}/></span><div><p className="font-mono-ui text-[10px] uppercase tracking-[.16em] text-blue-300">Optional tool</p><h2 className="font-display text-2xl text-primary">Maintenance reminders</h2></div></div><p className="mt-3 text-sm leading-6 text-muted-foreground">Add a date for your next filter change, appliance check, or seasonal service.</p><form className="mt-5 flex gap-2" onSubmit={(event) => { event.preventDefault(); if (!reminder) return; const next = [...savedReminders, reminder]; setSavedReminders(next); localStorage.setItem('circle-reminders', JSON.stringify(next)); setReminder(''); trackEvent('maintenance_reminder_saved'); }}><input type="date" min={todayInput} value={reminder} onChange={(event) => setReminder(event.target.value)} className="min-w-0 flex-1 rounded-xl border border-input bg-background px-3.5 py-3 text-sm"/><button className="rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">Add</button></form>{savedReminders.length > 0 && <ul className="mt-4 space-y-2">{savedReminders.map((item, index) => <li key={`${item}-${index}`} className="rounded-lg bg-background px-3 py-2 text-sm text-primary">Service reminder · {item}</li>)}</ul>}<p className="mt-3 text-[11px] text-muted-foreground">Reminders are stored in this browser and do not send notifications.</p></div>
    </section>
  </AppShell>;
}

function Field({ label, value, onChange, placeholder, testId }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; testId: string }) {
  return <label className="block"><span className="mb-2 block text-xs font-semibold text-primary">{label}</span><input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full rounded-xl border border-input bg-background px-3.5 py-3 text-sm outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-secondary" data-testid={testId} /></label>;
}

function MiniBenefit({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return <div className="rounded-2xl border border-border bg-card p-4"><div className="mb-4 grid size-8 place-items-center rounded-lg bg-secondary text-primary">{icon}</div><h3 className="text-sm font-semibold text-primary">{title}</h3><p className="mt-2 text-xs leading-5 text-muted-foreground">{text}</p></div>;
}
