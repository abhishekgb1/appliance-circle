import { Link, useLocation } from 'wouter';
import { Activity, ArrowUpRight, CalendarDays, CircleUserRound, ClipboardList, Home, LogOut, Menu, ReceiptIndianRupee, ShieldCheck, Sparkles, Wrench, X, ListTodo } from 'lucide-react';
import { getHealthCheckQueryKey, useHealthCheck } from '@workspace/api-client-react';
import { useEffect, useState, type ReactNode } from 'react';

const navItems = [
  { href: '/', label: 'Book a repair', icon: Home, roles: ['customer'] },
  { href: '/dashboard', label: 'My service', icon: Activity, roles: ['customer'] },
  { href: '/plans', label: 'Appliance protection', icon: ShieldCheck, roles: ['customer', 'admin'] },
  { href: '/bookings', label: 'Operations', icon: ClipboardList, roles: ['admin'] },
  { href: '/tasks', label: 'Tasks & customers', icon: ListTodo, roles: ['admin'] },
  { href: '/technicians', label: 'Technicians & plumbers', icon: Wrench, roles: ['admin'] },
];

export function AppShell({ children }: { children: ReactNode }) {
  const [location, navigate] = useLocation();
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [user, setUser] = useState<{ name: string; role: 'admin' | 'customer' } | null>(null);
  const [signOutError, setSignOutError] = useState('');
  const health = useHealthCheck({ query: { retry: 0, queryKey: getHealthCheckQueryKey() } });
  useEffect(() => {
    const apiBase = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
    fetch(`${apiBase}/api/auth/me`, { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Your sign-in could not be verified.');
        return response.json() as Promise<{ name: string; role: 'admin' | 'customer' }>;
      })
      .then(setUser)
      .catch(() => setUser(null));
  }, []);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const signOut = async () => {
    const apiBase = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
    setSignOutError('');
    try {
      const response = await fetch(`${apiBase}/api/auth/logout`, { method: 'POST', credentials: 'include' });
      if (!response.ok) throw new Error('Could not end your session. Please try again.');
      setUser(null);
      navigate('/login');
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : 'Could not end your session.');
    }
  };

  return (
    <div className="dark noise min-h-[100dvh] bg-background text-foreground md:flex">
      <aside className={`fixed inset-y-0 left-0 z-40 w-[278px] -translate-x-full bg-sidebar px-5 py-6 text-sidebar-foreground transition-transform duration-300 md:static md:translate-x-0 ${open ? 'translate-x-0' : ''}`}>
        <div className="flex h-full flex-col">
          <div className="mb-12 flex items-center justify-between px-2">
            <Link href="/" className="flex items-center gap-3" data-testid="link-logo">
              <span className="grid size-10 place-items-center rounded-[14px] bg-secondary text-primary">
                <Wrench size={20} strokeWidth={2.5} />
              </span>
              <span>
                <span className="block font-display text-[23px] leading-none text-sidebar-foreground">Appliance</span>
                <span className="block font-mono-ui text-[10px] uppercase tracking-[.22em] text-sidebar-foreground/60">circle</span>
              </span>
            </Link>
            <button className="rounded-lg p-2 text-sidebar-foreground/70 hover:bg-sidebar-accent md:hidden" onClick={() => setOpen(false)} data-testid="button-close-navigation">
              <X size={19} />
            </button>
          </div>
          <div className="mb-4 px-3 font-mono-ui text-[10px] uppercase tracking-[.2em] text-sidebar-foreground/40">Workspace</div>
          <nav className="space-y-1" aria-label="Main navigation">
            {navItems.filter((item) => user && item.roles.includes(user.role)).map(({ href, label, icon: Icon }) => {
              const active = href === '/' ? location === '/' : location.startsWith(href);
              return (
                <Link key={href} href={href} onClick={() => setOpen(false)} className={`group flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors ${active ? 'bg-sidebar-accent text-secondary' : 'text-sidebar-foreground/65 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground'}`} data-testid={`link-nav-${label.toLowerCase().replaceAll(' ', '-')}`}>
                  <Icon size={17} strokeWidth={active ? 2.4 : 1.8} />
                  <span>{label}</span>
                  {active && <span className="ml-auto size-1.5 rounded-full bg-secondary" />}
                </Link>
              );
            })}
          </nav>
          <div className="mt-auto">
            <div className="mb-5 rounded-2xl border border-sidebar-border bg-sidebar-accent/70 p-4">
              <div className="mb-3 flex items-center gap-2 text-secondary"><Sparkles size={15} /><span className="font-mono-ui text-[10px] uppercase tracking-[.16em]">The circle promise</span></div>
              <p className="text-[13px] leading-5 text-sidebar-foreground/65">Good people. Clear pricing. No waiting around wondering what happens next.</p>
              <Link href="/plans" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-secondary hover:underline" data-testid="link-sidebar-plans">Choose a booking plan <ArrowUpRight size={13} /></Link>
            </div>
            <div className="flex items-center gap-3 border-t border-sidebar-border px-2 pt-5">
              <span className="grid size-9 place-items-center rounded-full bg-[#28574f] text-secondary"><CircleUserRound size={18} /></span>
              <div className="min-w-0"><p className="truncate text-sm font-semibold">{user?.name ?? 'Account'}</p><p className="font-mono-ui text-[10px] uppercase text-sidebar-foreground/45">{user?.role ?? 'Checking account'}</p></div>
              <button onClick={() => void signOut()} className="ml-auto rounded-lg p-2 text-sidebar-foreground/65 hover:bg-sidebar-accent hover:text-sidebar-foreground" aria-label="Sign out"><LogOut size={16} /></button>
            </div>
          </div>
        </div>
      </aside>
      {open && <button className="fixed inset-0 z-30 bg-primary/35 md:hidden" onClick={() => setOpen(false)} aria-label="Close navigation" data-testid="button-navigation-overlay" />}
      <main className="min-w-0 flex-1">
        <header className="flex h-[74px] items-center justify-between border-b border-border/70 px-5 md:px-10">
          <button className="rounded-lg p-2 text-muted-foreground hover:bg-muted md:hidden" onClick={() => setOpen(true)} data-testid="button-open-navigation"><Menu size={21} /></button>
          <div className="hidden items-center gap-2 text-xs text-muted-foreground md:flex"><Activity size={14} className={health.isError ? 'text-destructive' : 'text-[#5da57b]'} /><span data-testid="status-system">{health.isLoading ? 'Connecting to Circle…' : health.isError ? 'Service needs attention' : 'Circle is online'}</span></div>
          <div className="ml-auto flex items-center gap-4">
            <span className="hidden font-mono-ui text-[10px] uppercase tracking-[.14em] text-muted-foreground sm:inline" data-testid="text-current-date">{now.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</span>
            <span className="grid size-8 place-items-center rounded-full bg-accent text-primary"><CalendarDays size={15} /></span>
            <span className="hidden max-w-36 truncate text-xs font-medium text-foreground sm:inline">{user?.name}</span>
          </div>
        </header>
        {signOutError && <p role="alert" className="mx-5 mt-4 rounded-xl border border-red-400/20 bg-red-500/10 px-4 py-3 text-sm text-red-200 md:mx-10">{signOutError}</p>}
        <div className="mx-auto max-w-[1440px] px-5 py-8 md:px-10 md:py-10">{children}</div>
      </main>
    </div>
  );
}

export function PublicSiteShell({ children }: { children: ReactNode }) {
  return <div className="dark auth-backdrop min-h-screen text-foreground"><header className="flex h-16 items-center justify-between border-b border-white/10 bg-slate-950/45 px-5 backdrop-blur-xl md:px-10"><Link href="/login" className="font-display text-xl text-white">Appliance Circle</Link><nav className="flex items-center gap-4 text-sm"><a href="#about-title" className="hidden text-slate-300 hover:text-white sm:inline">About</a><Link href="/login" className="font-semibold text-slate-200 hover:text-white">Sign in</Link><Link href="/signup" className="rounded-lg bg-blue-600 px-3 py-2 font-semibold text-white transition hover:bg-blue-500">Create account</Link></nav></header>{children}</div>;
}

export function PageTitle({ eyebrow, title, description, action }: { eyebrow: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
    <div className="rise-in"><p className="mb-2 font-mono-ui text-[10px] uppercase tracking-[.2em] text-muted-foreground">{eyebrow}</p><h1 className="font-display text-4xl leading-[.95] tracking-[-.03em] text-primary md:text-5xl">{title}</h1>{description && <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>}</div>
    {action}
  </div>;
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-muted ${className}`} />;
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return <div className="grid min-h-56 place-items-center rounded-2xl border border-dashed border-border bg-card/60 p-8 text-center"><div><div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-accent text-primary"><Sparkles size={21} /></div><h3 className="font-display text-2xl text-primary">{title}</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">{text}</p>{action && <div className="mt-5">{action}</div>}</div></div>;
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return <div className="rounded-2xl border border-[#e3b6ab] bg-[#fff0eb] p-8 text-center"><p className="font-display text-2xl text-primary">The circle hit a snag.</p><p className="mt-2 text-sm text-muted-foreground">We could not load this view right now. Give it another try.</p><button onClick={onRetry} className="mt-5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-transform hover:-translate-y-0.5" data-testid="button-retry">Try again</button></div>;
}

export function StatusPill({ status }: { status: string }) {
  const labels: Record<string, string> = { new: 'New lead', scheduled: 'Scheduled', in_progress: 'In progress', completed: 'Completed' };
  const colors: Record<string, string> = { new: 'bg-[#f6dfaa] text-[#76531b]', scheduled: 'bg-[#c9e6df] text-[#245b52]', in_progress: 'bg-[#d9d6ee] text-[#514d83]', completed: 'bg-[#d3e4cb] text-[#416138]' };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 font-mono-ui text-[10px] uppercase tracking-[.07em] ${colors[status] ?? 'bg-muted text-muted-foreground'}`} data-testid={`status-pill-${status}`}>{labels[status] ?? status}</span>;
}

export function formatMoney(value: number | null | undefined) {
  return value == null ? '—' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
}
