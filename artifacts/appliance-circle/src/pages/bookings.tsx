import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowUpRight, BriefcaseBusiness, CircleDollarSign, RefreshCw, SlidersHorizontal, UsersRound } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { getGetDashboardSummaryQueryKey, getListBookingsQueryKey, useGetDashboardSummary, useListBookings, useUpdateBookingStatus } from '@workspace/api-client-react';
import { AppShell, EmptyState, ErrorState, formatMoney, PageTitle, Skeleton, StatusPill } from '@/components/app-shell';
import { trackEvent } from '@/lib/analytics';

export default function Bookings() {
  const summary = useGetDashboardSummary();
  const bookings = useListBookings();
  const queryClient = useQueryClient();
  const updateStatus = useUpdateBookingStatus();
  const [filter, setFilter] = useState('all');
  const [feedback, setFeedback] = useState('');
  const [technicians, setTechnicians] = useState<Array<{ id: number; name: string }>>([]);
  const apiBase = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
  const bookingData = Array.isArray(bookings.data) ? bookings.data : [];
  useEffect(() => {
    let active = true;
    fetch(`${apiBase}/api/technicians`, { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load the technician directory.');
        return response.json() as Promise<Array<{ id: number; name: string }>>;
      })
      .then((result) => { if (active) setTechnicians(result); })
      .catch((error: unknown) => { if (active) setFeedback(error instanceof Error ? error.message : 'Could not load technicians.'); });
    return () => { active = false; };
  }, [apiBase]);
  const rows = useMemo(() => bookingData.filter((booking) => filter === 'all' || booking.status === filter), [bookingData, filter]);
  const summaryData = summary.data;
  const update = (id: number, status: 'new' | 'scheduled' | 'in_progress' | 'completed') => {
    setFeedback('');
    updateStatus.mutate({ id, data: { status } }, {
      onSuccess: () => {
        if (status === 'completed') trackEvent('booking_completed', { booking_id: id });
        setFeedback('Booking status updated.');
        queryClient.invalidateQueries({ queryKey: getListBookingsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
      onError: () => {
        setFeedback('Could not update the booking. Check the API connection and try again.');
      },
    });
  };
  const assign = async (id: number, technicianName: string) => {
    try {
      const response = await fetch(`${apiBase}/api/bookings/${id}/assign`, { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ technicianName }) });
      if (!response.ok) {
        const body = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(body.error ?? 'Could not assign this task.');
      }
      setFeedback(technicianName ? 'Technician assignment saved.' : 'Technician unassigned.');
      await queryClient.invalidateQueries({ queryKey: getListBookingsQueryKey() });
    } catch (error) { setFeedback(error instanceof Error ? error.message : 'Could not save assignment.'); }
  };
  const loading = summary.isLoading || bookings.isLoading;
  const failed = summary.isError || bookings.isError || !summaryData;

  return <AppShell>
    <PageTitle eyebrow="Owner operations / Thursday" title="Work worth following through on." description="A living view of every neighbor who trusted the Circle with a broken appliance." action={<button onClick={() => { summary.refetch(); bookings.refetch(); }} className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-primary hover:bg-muted" data-testid="button-refresh-bookings"><RefreshCw size={15} />Refresh view</button>} />
    {failed ? <ErrorState onRetry={() => { summary.refetch(); bookings.refetch(); }} /> : loading ? <DashboardSkeleton /> : summaryData && <div className="space-y-7">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Commission today" value={formatMoney(summaryData.revenueToday)} note="earned from completed work" icon={<CircleDollarSign size={18} />} />
        <Metric label="This month" value={formatMoney(summaryData.monthlyRevenue)} note={`${summaryData.commissionRate}% Circle commission`} icon={<ArrowUpRight size={18} />} positive />
        <Metric label="Leads to place" value={String(summaryData.pendingLeads)} note="waiting for a technician" icon={<UsersRound size={18} />} />
        <Metric label="Booking plans" value={String(summaryData.activeProtectionPlans)} note="customers ready to book" icon={<BriefcaseBusiness size={18} />} positive />
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.4fr_.6fr]">
        <RevenueChart points={summaryData.revenueTrend} />
        <StatusPanel breakdown={summaryData.statusBreakdown} />
      </div>
      <section className="rounded-2xl border border-border bg-card">
        <div className="flex flex-col justify-between gap-4 border-b border-border p-5 sm:flex-row sm:items-center"><div><p className="font-mono-ui text-[10px] uppercase tracking-[.18em] text-muted-foreground">Lead desk</p><h2 className="mt-1 font-display text-2xl text-primary">Recent bookings</h2></div><div className="flex flex-wrap items-center gap-2"><SlidersHorizontal size={15} className="text-muted-foreground" /><select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-lg border border-input bg-background px-3 py-2 text-xs font-semibold text-primary outline-none" data-testid="select-booking-filter"><option value="all">All statuses</option><option value="new">New leads</option><option value="scheduled">Scheduled</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select></div></div>
        {feedback && <p className={`border-b px-5 py-3 text-xs ${/could not|unable|failed|error/i.test(feedback) ? 'border-red-400/20 bg-red-500/10 text-red-200' : 'border-blue-400/20 bg-blue-500/10 text-blue-200'}`} data-testid="status-booking-feedback">{feedback}</p>}
         {rows.length === 0 ? <div className="p-5"><EmptyState title={filter === 'all' ? 'No bookings yet' : 'No bookings in this lane'} text={filter === 'all' ? 'New repair requests will land here as neighbors reach out.' : 'Try another status filter to see more of the desk.'} action={filter !== 'all' ? <button onClick={() => setFilter('all')} className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground" data-testid="button-clear-booking-filter">See all bookings</button> : undefined} /></div> :
           <div className="overflow-x-auto"><table className="w-full min-w-[840px] text-left"><thead><tr className="font-mono-ui text-[10px] uppercase tracking-[.13em] text-muted-foreground"><th className="px-5 py-4 font-normal">Neighbor / service</th><th className="px-5 py-4 font-normal">When</th><th className="px-5 py-4 font-normal">Technician</th><th className="px-5 py-4 font-normal">Value</th><th className="px-5 py-4 font-normal">Status</th><th className="px-5 py-4 font-normal"><span className="sr-only">Update</span></th></tr></thead><tbody>{rows.map((booking) => <tr key={booking.id} className="border-t border-border/70 transition-colors hover:bg-background/65" data-testid={`row-booking-${booking.id}`}><td className="px-5 py-4"><p className="text-sm font-semibold text-primary" data-testid={`text-customer-${booking.id}`}>{booking.customerName}</p><p className="mt-1"><span className={`rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-[.1em] ${booking.serviceCategory === 'plumbing' ? 'bg-[#fff0eb] text-[#984c3a]' : 'bg-accent text-[#416138]'}`}>{booking.serviceCategory === 'plumbing' ? 'Plumbing' : 'Appliance repair'}</span></p><p className="mt-2 text-xs text-muted-foreground">{booking.applianceType} · {booking.issue}</p><p className="mt-1 text-[11px] text-muted-foreground/75">{booking.address}</p></td><td className="px-5 py-4"><p className="text-sm text-primary">{new Date(booking.serviceDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p><p className="mt-1 text-xs text-muted-foreground">{booking.timeSlot.split('·')[0]}</p></td><td className="px-5 py-4 text-sm text-primary"><select aria-label={`Assign technician to booking ${booking.id}`} value={booking.technicianName ?? ''} onChange={(event) => void assign(booking.id, event.target.value)} className="max-w-40 rounded-md border border-input bg-background px-2 py-2 text-xs text-foreground" data-testid={`select-technician-${booking.id}`}><option value="">Unassigned</option>{booking.technicianName && !technicians.some((technician) => technician.name === booking.technicianName) && <option value={booking.technicianName}>{booking.technicianName} · not in directory</option>}{technicians.map((technician) => <option key={technician.id} value={technician.name}>{technician.name}</option>)}</select></td><td className="px-5 py-4"><p className="text-sm font-semibold text-primary">{formatMoney(booking.estimatedTotal ?? booking.diagnosisFee)}</p><p className="mt-1 text-xs text-[#478a7b]">+{formatMoney(booking.commission)} Circle</p></td><td className="px-5 py-4"><StatusPill status={booking.status} /></td><td className="px-5 py-4"><select aria-label={`Update booking ${booking.id}`} value={booking.status} disabled={updateStatus.isPending} onChange={(e) => update(booking.id, e.target.value as 'new' | 'scheduled' | 'in_progress' | 'completed')} className="rounded-lg border border-input bg-background px-2 py-2 text-xs text-primary outline-none hover:border-primary" data-testid={`select-booking-status-${booking.id}`}><option value="new">New lead</option><option value="scheduled">Scheduled</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select></td></tr>)}</tbody></table></div>}
      </section>
    </div>}
  </AppShell>;
}

function Metric({ label, value, note, icon, positive }: { label: string; value: string; note: string; icon: ReactNode; positive?: boolean }) {
  return <div className="rounded-2xl border border-border bg-card p-5"><div className="flex items-start justify-between"><p className="font-mono-ui text-[10px] uppercase tracking-[.16em] text-muted-foreground">{label}</p><span className={`grid size-8 place-items-center rounded-lg ${positive ? 'bg-accent text-[#478a7b]' : 'bg-secondary text-primary'}`}>{icon}</span></div><p className="mt-5 font-display text-3xl text-primary" data-testid={`metric-${label.toLowerCase().replaceAll(' ', '-')}`}>{value}</p><p className="mt-1 text-xs text-muted-foreground">{note}</p></div>;
}

function RevenueChart({ points }: { points: { month: string; revenue: number; jobs: number }[] }) {
  const max = Math.max(...points.map((point) => point.revenue), 1);
  return <div className="rounded-2xl border border-border bg-card p-5 sm:p-6"><div className="flex items-start justify-between"><div><p className="font-mono-ui text-[10px] uppercase tracking-[.18em] text-muted-foreground">Revenue rhythm</p><h2 className="mt-1 font-display text-2xl text-primary">A healthy little curve.</h2></div><div className="flex items-center gap-2 text-xs text-muted-foreground"><span className="size-2 rounded-full bg-[#5da57b]" />Revenue</div></div>{points.length === 0 ? <div className="grid h-48 place-items-center text-sm text-muted-foreground">Revenue trend will appear after the first booking.</div> : <div className="mt-7 flex h-48 items-end gap-2 sm:gap-4">{points.map((point) => <div key={point.month} className="group flex h-full flex-1 flex-col items-center justify-end gap-2"><div className="relative flex w-full flex-1 items-end"><div className="w-full rounded-t-lg bg-[#9bcdbd] transition-all duration-500 group-hover:bg-[#5da57b]" style={{ height: `${Math.max((point.revenue / max) * 100, 7)}%` }}><span className="absolute -top-6 left-1/2 -translate-x-1/2 font-mono-ui text-[10px] text-primary opacity-0 transition-opacity group-hover:opacity-100">{formatMoney(point.revenue)}</span></div></div><span className="font-mono-ui text-[10px] uppercase text-muted-foreground">{point.month}</span></div>)}</div>}</div>;
}

function StatusPanel({ breakdown }: { breakdown: { status: string; count: number }[] }) {
  const total = breakdown.reduce((sum, item) => sum + item.count, 0) || 1;
  return <div className="rounded-2xl border border-border bg-card p-5 sm:p-6"><p className="font-mono-ui text-[10px] uppercase tracking-[.18em] text-muted-foreground">Booking pulse</p><h2 className="mt-1 font-display text-2xl text-primary">Where the work sits.</h2><div className="mt-7 space-y-5">{breakdown.map((item) => <div key={item.status}><div className="mb-2 flex items-center justify-between text-xs"><StatusPill status={item.status} /><span className="font-mono-ui text-muted-foreground">{item.count}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all duration-700" style={{ width: `${(item.count / total) * 100}%` }} /></div></div>)}</div></div>;
}

function DashboardSkeleton() {
  return <div className="space-y-7"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}</div><div className="grid gap-5 xl:grid-cols-[1.4fr_.6fr]"><Skeleton className="h-72 rounded-2xl" /><Skeleton className="h-72 rounded-2xl" /></div><Skeleton className="h-96 rounded-2xl" /></div>;
}
