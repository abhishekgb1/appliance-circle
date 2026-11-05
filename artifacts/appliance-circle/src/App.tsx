import { type ReactNode, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import Home from '@/pages/home';
import Bookings from '@/pages/bookings';
import Plans from '@/pages/plans';
import Technicians from '@/pages/technicians';
import AuthPage from '@/pages/auth';
import Tasks from '@/pages/tasks';
import {
  Route,
  Switch,
  useLocation,
  Router as WouterRouter,
} from 'wouter';

const queryClient = new QueryClient();

function Router() {
  return (
    // Keep a shared shell (sidebar, navbar) outside the boundary so it
    // survives a page crash.
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/login">{() => <AuthPage mode="login" />}</Route>
        <Route path="/signup">{() => <AuthPage mode="signup" />}</Route>
        <Route path="/">{() => <RequireRole roles={['customer']}><Home /></RequireRole>}</Route>
        <Route path="/bookings">{() => <RequireRole roles={['admin']}><Bookings /></RequireRole>}</Route>
        <Route path="/plans">{() => <RequireRole roles={['admin', 'customer']}><Plans /></RequireRole>}</Route>
        <Route path="/technicians">{() => <RequireRole roles={['admin']}><Technicians /></RequireRole>}</Route>
        <Route path="/dashboard">{() => <RequireRole roles={['customer']}><Tasks /></RequireRole>}</Route>
        <Route path="/tasks">{() => <RequireRole roles={['admin']}><Tasks /></RequireRole>}</Route>
        <Route>{() => <RequireRole roles={['admin', 'customer']}><NotFound /></RequireRole>}</Route>
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RequireRole({ children, roles }: { children: ReactNode; roles: Array<'admin' | 'customer'> }) {
  const [location, navigate] = useLocation();
  const [role, setRole] = useState<'admin' | 'customer' | null>(null);
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    let active = true;
    const apiBase = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
    fetch(`${apiBase}/api/auth/me`, { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) return null;
        return response.json() as Promise<{ role?: 'admin' | 'customer' }>;
      })
      .then((user) => {
        if (!active) return;
        const nextRole = user?.role && ['admin', 'customer'].includes(user.role) ? user.role : null;
        setRole(nextRole);
        if (!nextRole) navigate('/login');
        else if (!roles.includes(nextRole)) navigate(nextRole === 'admin' ? '/bookings' : '/dashboard');
      })
      .catch(() => { if (active) navigate('/login'); })
      .finally(() => { if (active) setChecked(true); });
    return () => { active = false; };
  }, [location, navigate, roles]);
  if (!checked || !role || !roles.includes(role)) return <div className="grid min-h-screen place-items-center bg-slate-950 text-sm text-slate-200">Checking your secure sign-in…</div>;
  return children;
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
