import { useEffect, useState } from 'react';
import { AppShell, PageTitle, Skeleton, EmptyState } from '@/components/app-shell';
import { Button } from '@/components/ui/button';

type Task = { id: string; title: string; description: string; customerId: string; customerName?: string | null; customerEmail?: string | null; status: string; priority: string; dueAt?: string | null; assigneeName?: string | null };
type Customer = { id: string; name: string; email: string };
type Booking = { id: number; serviceCategory: string; applianceType: string; issue: string; serviceDate: string; status: string; technicianName?: string | null };
type TaskHistory = { id: number; status: string; note?: string | null; actorName?: string | null; createdAt: string };
const apiBase = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
async function api(path: string, init?: RequestInit) {
  const response = await fetch(`${apiBase}/api${path}`, { ...init, credentials: 'include', headers: { 'Content-Type': 'application/json', ...init?.headers } });
  if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.error ?? 'Could not complete the request.'); }
  return response.status === 204 ? null : response.json();
}

export default function Tasks() {
  const [user, setUser] = useState<{ role: string; name: string } | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [customerSearch, setCustomerSearch] = useState('');
  const [history, setHistory] = useState<Record<string, TaskHistory[]>>({});
  const [openHistory, setOpenHistory] = useState<string | null>(null);
  const [title, setTitle] = useState(''); const [description, setDescription] = useState('');
  const [customerId, setCustomerId] = useState(''); const [priority, setPriority] = useState('normal'); const [dueAt, setDueAt] = useState('');
  async function refresh() {
    setLoading(true); setError('');
    try {
      const who = await api('/auth/me');
      setUser(who);
      const [nextTasks, nextBookings] = await Promise.all([
        api('/tasks'),
        who.role === 'customer' ? api('/my/bookings') : Promise.resolve([]),
      ]);
      setTasks(nextTasks);
      setBookings(nextBookings);
    }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to load tasks.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { void refresh(); }, []);
  useEffect(() => {
    if (user?.role !== 'admin') return;
    let cancelled = false;
    const timer = setTimeout(() => {
      api(`/customers?search=${encodeURIComponent(customerSearch)}`)
        .then((result: Customer[]) => { if (!cancelled) setCustomers(result); })
        .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : 'Could not search customers.'); });
    }, 200);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [user, customerSearch]);
  const visibleTasks = tasks.filter(task => statusFilter === 'all' || task.status === statusFilter);
  async function update(id: string, status: string) {
    try { await api(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }); setHistory(current => { const next = { ...current }; delete next[id]; return next; }); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Update failed.'); }
  }
  async function toggleHistory(id: string) {
    if (openHistory === id) { setOpenHistory(null); return; }
    setOpenHistory(id);
    if (history[id]) return;
    try { const entries: TaskHistory[] = await api(`/tasks/${id}/history`); setHistory(current => ({ ...current, [id]: entries })); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load task history.'); }
  }
  async function create(event: React.FormEvent) {
    event.preventDefault(); setError('');
    try { await api('/tasks', { method: 'POST', body: JSON.stringify({ title, description, customerId, priority, dueAt: dueAt || null }) }); setTitle(''); setDescription(''); setDueAt(''); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not create task.'); }
  }
  const counts = { pending: tasks.filter(t => t.status === 'pending').length, active: tasks.filter(t => t.status === 'in_progress').length, done: tasks.filter(t => t.status === 'completed').length };
  return <AppShell><>
    <PageTitle eyebrow={user?.role === 'admin' ? 'Service operations' : 'Your account'} title={user?.role === 'admin' ? 'Task center' : 'Your tasks'} description={user?.role === 'admin' ? 'Allocate work, set deadlines, and follow every service task.' : 'See your assigned work and keep its progress up to date.'} />
    {error && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">{[['To do', counts.pending], ['In progress', counts.active], ['Completed', counts.done]].map(([label, n]) => <div key={label} className="rounded-2xl border border-border bg-card p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 font-display text-4xl text-primary">{loading ? '—' : n}</p></div>)}</div>
    {user?.role === 'admin' && <form onSubmit={create} className="mb-7 grid gap-3 rounded-2xl border border-border bg-card p-5 md:grid-cols-2">
      <h2 className="font-display text-2xl md:col-span-2">Assign a task</h2>
      <input required minLength={2} maxLength={180} value={title} onChange={e => setTitle(e.target.value)} placeholder="Task title" className="rounded-xl border border-input bg-background px-3 py-2" />
      <div className="grid gap-2"><input type="search" value={customerSearch} onChange={e => setCustomerSearch(e.target.value)} placeholder="Search customers by name or email" aria-label="Search customers" className="rounded-xl border border-input bg-background px-3 py-2" /><select required value={customerId} onChange={e => setCustomerId(e.target.value)} className="rounded-xl border border-input bg-background px-3 py-2"><option value="">Choose customer</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name} · {c.email}</option>)}</select></div>
      <textarea required value={description} onChange={e => setDescription(e.target.value)} placeholder="Task description" className="min-h-20 rounded-xl border border-input bg-background px-3 py-2" />
      <div className="grid grid-cols-2 gap-3"><select value={priority} onChange={e => setPriority(e.target.value)} className="rounded-xl border border-input bg-background px-3 py-2"><option value="low">Low priority</option><option value="normal">Normal priority</option><option value="high">High priority</option><option value="urgent">Urgent</option></select><input type="date" value={dueAt} onChange={e => setDueAt(e.target.value)} className="rounded-xl border border-input bg-background px-3 py-2" /></div>
      <Button type="submit" className="md:col-span-2 md:justify-self-start">Create task</Button>
    </form>}
    {user?.role === 'customer' && <section className="mb-8">
      <h2 className="mb-4 font-display text-2xl">Repair requests</h2>
      {loading ? <Skeleton className="h-28" /> : bookings.length === 0 ? <EmptyState title="No repair requests yet" text="Your repair bookings and technician assignments will appear here." /> : <div className="space-y-3">
        {bookings.map((booking) => <article key={booking.id} className="rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div><p className="font-semibold">{booking.applianceType} · {booking.serviceCategory === 'plumbing' ? 'Plumbing' : 'Repair'}</p><p className="mt-1 text-sm text-muted-foreground">{booking.issue}</p><p className="mt-2 text-xs text-muted-foreground">Requested for {new Date(`${booking.serviceDate}T00:00:00`).toLocaleDateString()}</p></div>
            <div className="sm:text-right"><span className="inline-flex rounded-full bg-accent px-3 py-1 text-xs font-semibold capitalize">{booking.status.replace('_', ' ')}</span><p className="mt-2 text-sm text-muted-foreground">{booking.technicianName ? `Assigned to ${booking.technicianName}` : 'Waiting for technician assignment'}</p></div>
          </div>
        </article>)}
      </div>}
    </section>}
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-2xl">Task list</h2><label className="flex items-center gap-2 text-sm"><span>Status</span><select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="rounded-lg border border-input bg-background px-3 py-2"><option value="all">All statuses</option><option value="pending">To do</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select></label></div>
    <div className="space-y-3">{loading ? <Skeleton className="h-40" /> : visibleTasks.length === 0 ? <EmptyState title="Nothing on your list" text={tasks.length === 0 ? (user?.role === 'admin' ? 'Create the first task to start tracking customer work.' : 'New tasks assigned to you will appear here.') : 'No tasks match this status filter.'} /> : visibleTasks.map(task => <article key={task.id} className="rounded-2xl border border-border bg-card p-5 transition-shadow hover:shadow-md"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{task.title}</h2><span className="rounded-full bg-accent px-2.5 py-1 text-xs capitalize">{task.priority}</span><span className="rounded-full bg-muted px-2.5 py-1 text-xs">{task.status.replace('_', ' ')}</span></div><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{task.description}</p>{user?.role === 'admin' && <p className="mt-2 text-xs text-muted-foreground">{task.customerName ?? 'Customer unavailable'}{task.customerEmail ? ` · ${task.customerEmail}` : ''}</p>}<p className="mt-3 text-xs text-muted-foreground">{task.assigneeName ? `Assigned to ${task.assigneeName} · ` : ''}{task.dueAt ? `Due ${new Date(task.dueAt).toLocaleDateString()}` : 'No deadline'}</p></div><div className="flex items-center gap-2"><select aria-label={`Update ${task.title} status`} value={task.status} onChange={e => void update(task.id, e.target.value)} className="rounded-lg border border-input bg-background px-3 py-2 text-sm"><option value="pending">To do</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select><Button type="button" variant="outline" onClick={() => void toggleHistory(task.id)}>{openHistory === task.id ? 'Hide history' : 'History'}</Button></div></div>{openHistory === task.id && <ol className="mt-4 space-y-3 border-l border-border pl-4">{(history[task.id] ?? []).length === 0 ? <li className="text-sm text-muted-foreground">No status history yet.</li> : history[task.id].map(entry => <li key={entry.id} className="text-sm"><p className="font-medium capitalize">{entry.status.replace('_', ' ')}{entry.actorName ? ` · ${entry.actorName}` : ''}</p><p className="text-xs text-muted-foreground">{entry.note || 'Status updated'} · {new Date(entry.createdAt).toLocaleString()}</p></li>)}</ol>}</article>)}</div>
  </></AppShell>;
}
