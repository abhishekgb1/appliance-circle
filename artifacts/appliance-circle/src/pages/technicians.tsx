import { useMemo, useState } from 'react';
import { Check, MapPin, Plus, Search, Star, Trash2, Wrench, X } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { getListTechniciansQueryKey, useCreateTechnician, useDeleteTechnician, useListTechnicians } from '@workspace/api-client-react';
import { AppShell, EmptyState, ErrorState, PageTitle, Skeleton } from '@/components/app-shell';
import { demoTechnicians } from '@/lib/demo-data';

type Trade = 'appliance' | 'plumbing';
const initialForm = { name: '', trade: 'appliance' as Trade, specialty: '', rating: '5', jobsCompleted: '0', serviceArea: '', availability: 'Available today' };

export default function Technicians() {
  const technicians = useListTechnicians();
  const createTechnician = useCreateTechnician();
  const deleteTechnician = useDeleteTechnician();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [availability, setAvailability] = useState('all');
  const [trade, setTrade] = useState('all');
  const [selected, setSelected] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [feedback, setFeedback] = useState('');
  const [localTechnicians, setLocalTechnicians] = useState(demoTechnicians);
  const availableTechnicians = Array.isArray(technicians.data) ? technicians.data : localTechnicians;
  const list = useMemo(() => availableTechnicians.filter((tech) => {
    const matchesSearch = `${tech.name} ${tech.specialty} ${tech.serviceArea}`.toLowerCase().includes(search.toLowerCase());
    const matchesAvailability = availability === 'all' || tech.availability.toLowerCase().includes(availability);
    const matchesTrade = trade === 'all' || tech.trade === trade;
    return matchesSearch && matchesAvailability && matchesTrade;
  }), [availableTechnicians, search, availability, trade]);
  const profile = availableTechnicians.find((tech) => tech.id === selected);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setFeedback('');
    if (!form.name.trim() || !form.specialty.trim() || !form.serviceArea.trim()) {
      setFeedback('Add the name, specialty, and service area.');
      return;
    }
    createTechnician.mutate({ data: { ...form, rating: Number(form.rating), jobsCompleted: Number(form.jobsCompleted) } }, {
      onSuccess: () => {
        setAdding(false);
        setForm(initialForm);
        setFeedback('Technician or plumber added.');
        queryClient.invalidateQueries({ queryKey: getListTechniciansQueryKey() });
      },
      onError: () => {
        setLocalTechnicians((current) => [...current, { ...form, id: Date.now(), rating: Number(form.rating), jobsCompleted: Number(form.jobsCompleted) }]);
        setAdding(false);
        setForm(initialForm);
        setFeedback('Added in demo mode. Connect the API to persist this change.');
      },
    });
  };

  const remove = (id: number) => {
    if (!window.confirm('Remove this technician or plumber from the Circle?')) return;
    deleteTechnician.mutate({ id }, {
      onSuccess: () => {
        setSelected(null);
        setFeedback('Technician or plumber removed.');
        queryClient.invalidateQueries({ queryKey: getListTechniciansQueryKey() });
      },
      onError: () => {
        setLocalTechnicians((current) => current.filter((technician) => technician.id !== id));
        setSelected(null);
        setFeedback('Removed in demo mode.');
      },
    });
  };

  return <AppShell>
    <PageTitle eyebrow="The Circle / People doing the work" title="Good hands, close by." description="Manage the local network of independent technicians and plumbers who receive qualified leads." action={<button onClick={() => { setFeedback(''); setAdding(true); }} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground" data-testid="button-add-technician"><Plus size={16} />Add technician or plumber</button>} />
    {technicians.isLoading ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-72 rounded-2xl" />)}</div> : <div className="space-y-5">
      {feedback && <p className={`rounded-xl px-4 py-3 text-xs ${feedback.includes('could not') ? 'bg-[#fff0eb] text-[#984c3a]' : 'bg-[#eff8ef] text-[#416138]'}`} data-testid="status-technician-feedback">{feedback}</p>}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3"><label className="relative flex-1"><Search size={16} className="absolute left-3 top-3 text-muted-foreground" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, specialty, or area" className="w-full rounded-xl bg-background py-2.5 pl-9 pr-3 text-sm outline-none ring-1 ring-border focus:ring-primary" data-testid="input-technician-search" /></label><div className="flex flex-wrap gap-2"><button onClick={() => setTrade('all')} className={`rounded-xl px-3 py-2 text-xs font-semibold ${trade === 'all' ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:text-primary'}`} data-testid="button-filter-trade-all">All trades</button><button onClick={() => setTrade('appliance')} className={`rounded-xl px-3 py-2 text-xs font-semibold ${trade === 'appliance' ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:text-primary'}`} data-testid="button-filter-trade-appliance">Appliance</button><button onClick={() => setTrade('plumbing')} className={`rounded-xl px-3 py-2 text-xs font-semibold ${trade === 'plumbing' ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:text-primary'}`} data-testid="button-filter-trade-plumbing">Plumbing</button><span className="hidden h-8 w-px bg-border sm:block" /><button onClick={() => setAvailability('all')} className={`rounded-xl px-3 py-2 text-xs font-semibold ${availability === 'all' ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:text-primary'}`} data-testid="button-filter-all">Everyone</button><button onClick={() => setAvailability('open')} className={`rounded-xl px-3 py-2 text-xs font-semibold ${availability === 'open' ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:text-primary'}`} data-testid="button-filter-open">Available now</button></div></div>
      {list.length === 0 ? <EmptyState title="No one by that name" text="Try a wider search or clear the trade and availability filters." action={<button onClick={() => { setSearch(''); setAvailability('all'); setTrade('all'); }} className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground" data-testid="button-clear-technician-filters">Clear filters</button>} /> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{list.map((tech, index) => <article key={tech.id} className="group rounded-[24px] border border-border bg-card p-5 transition-all hover:-translate-y-1 hover:border-[#9bcdbd] hover:shadow-[0_14px_35px_rgba(41,64,56,.08)]" data-testid={`card-technician-${tech.id}`}><div className="flex items-start justify-between"><div className="relative grid size-14 place-items-center rounded-2xl bg-[#e2eee6] font-display text-2xl text-primary">{tech.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}<span className={`absolute -bottom-1 -right-1 size-3 rounded-full border-2 border-card ${tech.availability.toLowerCase().includes('open') ? 'bg-[#5da57b]' : 'bg-[#d9a45a]'}`} /></div><span className="font-mono-ui text-[10px] text-muted-foreground">0{index + 1}</span></div><div className="mt-5"><h2 className="font-display text-2xl text-primary">{tech.name}</h2><div className="mt-1 flex items-center gap-2"><p className="text-sm text-[#478a7b]">{tech.specialty}</p><span className={`rounded-full px-2 py-1 text-[9px] font-semibold uppercase tracking-[.1em] ${tech.trade === 'plumbing' ? 'bg-[#fff0eb] text-[#984c3a]' : 'bg-accent text-[#416138]'}`}>{tech.trade === 'plumbing' ? 'Plumber' : 'Appliance'}</span></div></div><div className="mt-5 grid grid-cols-2 gap-3 border-y border-border py-4"><div><p className="flex items-center gap-1 text-sm font-semibold text-primary"><Star size={14} className="fill-[#d9a45a] text-[#d9a45a]" />{tech.rating.toFixed(1)}</p><p className="mt-1 text-[11px] text-muted-foreground">neighbor rating</p></div><div><p className="text-sm font-semibold text-primary">{tech.jobsCompleted.toLocaleString()}</p><p className="mt-1 text-[11px] text-muted-foreground">jobs completed</p></div></div><div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground"><MapPin size={14} className="text-[#478a7b]" />{tech.serviceArea}</div><div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><Wrench size={14} className="text-[#478a7b]" />{tech.availability}</div><button onClick={() => setSelected(tech.id)} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-border py-2.5 text-xs font-semibold text-primary transition-colors hover:bg-accent" data-testid={`button-view-technician-${tech.id}`}>View profile <span className="transition-transform group-hover:translate-x-1">→</span></button></article>)}</div>}
    </div>}
    {adding && <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-primary/40 p-5" role="dialog" aria-modal="true"><form onSubmit={submit} className="w-full max-w-lg rounded-[24px] border border-border bg-card p-6 shadow-2xl"><div className="mb-6 flex items-start justify-between"><div><p className="font-mono-ui text-[10px] uppercase tracking-[.16em] text-[#bd784f]">Network management</p><h2 className="mt-2 font-display text-3xl text-primary">Add a service pro</h2></div><button type="button" onClick={() => setAdding(false)} className="text-sm text-muted-foreground hover:text-primary" data-testid="button-close-add-technician">Close</button></div><div className="grid gap-4 sm:grid-cols-2"><Field label="Name" value={form.name} onChange={(value) => setForm({ ...form, name: value })} placeholder="Full name" /><label className="block"><span className="mb-2 block text-xs font-semibold text-primary">Trade</span><select value={form.trade} onChange={(e) => setForm({ ...form, trade: e.target.value as Trade })} className="w-full rounded-xl border border-input bg-background px-3.5 py-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-secondary"><option value="appliance">Appliance technician</option><option value="plumbing">Plumber</option></select></label><Field label="Specialty" value={form.specialty} onChange={(value) => setForm({ ...form, specialty: value })} placeholder="e.g. Refrigeration" /><Field label="Service area" value={form.serviceArea} onChange={(value) => setForm({ ...form, serviceArea: value })} placeholder="e.g. North + East" /><Field label="Rating" value={form.rating} onChange={(value) => setForm({ ...form, rating: value })} placeholder="5" /><Field label="Jobs completed" value={form.jobsCompleted} onChange={(value) => setForm({ ...form, jobsCompleted: value })} placeholder="0" /></div>{feedback && <p className="mt-4 rounded-lg bg-[#fff0eb] px-3 py-2.5 text-xs text-[#984c3a]">{feedback}</p>}<button disabled={createTechnician.isPending} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60" data-testid="button-submit-technician">{createTechnician.isPending ? 'Adding…' : 'Add to Circle'} <Plus size={16} /></button></form></div>}
    {profile && <div className="fixed inset-0 z-50 grid place-items-center bg-primary/40 p-5" role="dialog" aria-modal="true"><div className="relative w-full max-w-lg overflow-hidden rounded-[26px] border border-border bg-card shadow-2xl"><div className="h-24 bg-primary paper-grid" /><button onClick={() => setSelected(null)} className="absolute right-5 top-5 rounded-full bg-primary/30 p-2 text-primary-foreground hover:bg-primary/50" data-testid="button-close-technician-profile"><X size={17} /></button><div className="-mt-7 px-6 pb-6"><div className="grid size-14 place-items-center rounded-2xl border-4 border-card bg-secondary font-display text-2xl text-primary">{profile.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</div><h2 className="mt-4 font-display text-3xl text-primary">{profile.name}</h2><p className="mt-1 text-sm text-[#478a7b]">{profile.specialty} · {profile.trade === 'plumbing' ? 'Plumber' : 'Appliance technician'}</p><div className="mt-5 grid grid-cols-3 gap-3"><SmallStat label="Rating" value={`${profile.rating.toFixed(1)} / 5`} /><SmallStat label="Completed" value={profile.jobsCompleted.toLocaleString()} /><SmallStat label="Area" value={profile.serviceArea} /></div><div className="mt-6 rounded-2xl bg-background p-4"><p className="flex items-center gap-2 text-xs font-semibold text-primary"><Check size={15} className="text-[#478a7b]" />Currently {profile.availability.toLowerCase()}</p><p className="mt-2 text-sm leading-6 text-muted-foreground">A trusted Circle partner with a track record of clear communication, tidy work, and showing up when promised.</p></div><div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]"><button onClick={() => setSelected(null)} className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground" data-testid="button-close-profile">Done</button><button onClick={() => remove(profile.id)} disabled={deleteTechnician.isPending} className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#e3b6ab] px-4 py-3 text-sm font-semibold text-[#984c3a] hover:bg-[#fff0eb] disabled:opacity-60" data-testid="button-remove-technician"><Trash2 size={16} />Remove</button></div></div></div></div>}
  </AppShell>;
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder: string }) {
  return <label className="block"><span className="mb-2 block text-xs font-semibold text-primary">{label}</span><input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full rounded-xl border border-input bg-background px-3.5 py-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-secondary" /></label>;
}

function SmallStat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-background p-3"><p className="font-mono-ui text-[9px] uppercase tracking-[.12em] text-muted-foreground">{label}</p><p className="mt-2 truncate text-sm font-semibold text-primary">{value}</p></div>;
}