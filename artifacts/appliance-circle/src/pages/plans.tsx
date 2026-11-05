import { useState, type FormEvent } from 'react';
import { ArrowRight, Check, CreditCard, Mail, Sparkles } from 'lucide-react';
import { useListProtectionPlans, useSubscribeToPlan } from '@workspace/api-client-react';
import { AppShell, EmptyState, ErrorState, formatMoney, PageTitle, Skeleton } from '@/components/app-shell';
import { demoPlans } from '@/lib/demo-data';
import { trackEvent } from '@/lib/analytics';

export default function Plans() {
  const plans = useListProtectionPlans();
  const activate = useSubscribeToPlan();
  const [selected, setSelected] = useState<number | null>(null);
  const [form, setForm] = useState({ customerName: '', email: '' });
  const [message, setMessage] = useState('');
  const [paying, setPaying] = useState(false);
  const availablePlans = Array.isArray(plans.data) ? plans.data : demoPlans;
  const selectedPlan = availablePlans.find((plan) => plan.id === selected);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedPlan || !form.customerName.trim() || !form.email.trim()) {
      setMessage('Add your name and email so we can activate the booking plan.');
      return;
    }
    setMessage('');
    setPaying(true);
    try {
      const apiBase = import.meta.env.VITE_API_BASE_URL || '';
      const orderResponse = await fetch(`${apiBase}/api/payments/razorpay/order`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planId: selectedPlan.id, email: form.email }) });
      const order = await orderResponse.json();
      if (!orderResponse.ok) throw new Error(order.error || 'Could not start Razorpay checkout.');
      if (order.discountInr > 0) setMessage(`First plan offer applied â€” you save ${formatMoney(order.discountInr)}.`);
      await new Promise<void>((resolve, reject) => {
        const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout]');
        const openCheckout = () => {
          const RazorpayCheckout = (window as any).Razorpay;
          if (!RazorpayCheckout) { reject(new Error('Razorpay checkout could not load.')); return; }
          const checkout = new RazorpayCheckout({ key: order.keyId, amount: order.amount, currency: order.currency, name: 'Appliance Circle', description: selectedPlan.name, order_id: order.orderId, prefill: { name: form.customerName, email: form.email }, theme: { color: '#28574f' }, handler: async (result: any) => {
            try {
              const verifyResponse = await fetch(`${apiBase}/api/payments/razorpay/verify`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId: result.razorpay_order_id, paymentId: result.razorpay_payment_id, signature: result.razorpay_signature }) });
              const verification = await verifyResponse.json();
              if (!verifyResponse.ok || !verification.verified) throw new Error(verification.error || 'Payment verification failed.');
              trackEvent('payment_verified', { payment_provider: 'razorpay', plan_name: selectedPlan.name, amount_inr: order.amount / 100 });
              resolve();
            } catch (error) {
              reject(error instanceof Error ? error : new Error('Payment verification failed.'));
            }
          }, modal: { ondismiss: () => reject(new Error('Checkout closed before payment completed.')) } });
          checkout.on('payment.failed', (failure: { error?: { description?: string } }) => {
            reject(new Error(failure.error?.description || 'Razorpay payment failed. Please try again.'));
          });
          checkout.open();
        };
        if (existing && (window as any).Razorpay) openCheckout();
        else {
          const script = existing ?? document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.async = true;
          script.dataset.razorpayCheckout = 'true';
          script.onload = openCheckout;
          script.onerror = () => reject(new Error('Could not load Razorpay checkout.'));
          if (!existing) document.body.appendChild(script);
        }
      });
    } catch (error) {
      setPaying(false);
      setMessage(error instanceof Error ? error.message : 'Payment could not be completed.');
      return;
    }
    activate.mutate({ id: selectedPlan.id, data: form }, {
      onSuccess: () => {
        trackEvent('plan_selected', { plan_name: selectedPlan.name, plan_cadence: selectedPlan.cadence, plan_price: selectedPlan.price });
        setMessage(`Payment submitted. ${selectedPlan.name} is ready for booking.`);
        setSelected(null);
        setForm({ customerName: '', email: '' });
        setPaying(false);
      },
      onError: () => {
        trackEvent('plan_selected', { plan_name: selectedPlan.name, plan_cadence: selectedPlan.cadence, plan_price: selectedPlan.price });
        setMessage('Your payment was verified, but the plan could not be activated. Please contact the Circle with your Razorpay payment receipt.');
        setPaying(false);
      },
    });
  };

  return <AppShell>
      <PageTitle
      eyebrow="Booking plans / Secure checkout"
      title="Book help when you need it."
      description="Choose a booking plan and pay securely with Razorpay. Your plan activates after payment verification."
    />
    {message && !selectedPlan && <p role="status" className="mb-5 rounded-xl bg-[#eff8ef] px-4 py-3 text-sm text-[#416138]">{message}</p>}
    {plans.isLoading ? <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-80 rounded-2xl" /><Skeleton className="h-80 rounded-2xl" /></div> : <div className="grid gap-5 lg:grid-cols-[1.5fr_.5fr]">
      <div className="grid gap-4 md:grid-cols-2">{availablePlans.map((plan, index) => <article key={plan.id} className={`relative overflow-hidden rounded-[24px] border p-6 transition-all hover:-translate-y-1 ${index === 0 ? 'border-primary bg-primary text-primary-foreground shadow-[0_18px_45px_rgba(23,58,53,.18)]' : 'border-border bg-card text-primary'}`} data-testid={`card-plan-${plan.id}`}>
        {index === 0 && <div className="absolute right-5 top-5 rounded-full bg-secondary px-2.5 py-1 font-mono-ui text-[9px] uppercase tracking-[.1em] text-primary">Most chosen</div>}
        <div className={`mb-8 grid size-11 place-items-center rounded-2xl ${index === 0 ? 'bg-[#28574f] text-secondary' : 'bg-accent text-primary'}`}><CreditCard size={22} /></div>
        <h2 className={`font-display text-3xl ${index === 0 ? 'text-primary-foreground' : 'text-primary'}`}>{plan.name}</h2>
        <p className={`mt-3 min-h-12 text-sm leading-6 ${index === 0 ? 'text-primary-foreground/65' : 'text-muted-foreground'}`}>{plan.description}</p>
        <div className={`mt-7 border-y py-4 ${index === 0 ? 'border-sidebar-border' : 'border-border'}`}><span className="font-display text-4xl">{formatMoney(plan.price)}</span><span className={`ml-2 text-xs ${index === 0 ? 'text-primary-foreground/60' : 'text-muted-foreground'}`}>/{plan.cadence === 'month' ? 'month' : 'year'}</span></div>
        <ul className="mt-6 space-y-3">{plan.benefits.map((benefit) => <li key={benefit} className="flex items-start gap-2.5 text-sm"><Check size={16} className={`mt-0.5 shrink-0 ${index === 0 ? 'text-secondary' : 'text-[#478a7b]'}`} /><span className={index === 0 ? 'text-primary-foreground/75' : 'text-muted-foreground'}>{benefit}</span></li>)}</ul>
        <button onClick={() => { trackEvent('plan_viewed', { plan_name: plan.name, plan_cadence: plan.cadence, plan_price: plan.price }); setMessage(''); setSelected(plan.id); }} className={`mt-8 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-transform hover:-translate-y-0.5 ${index === 0 ? 'bg-secondary text-primary' : 'bg-primary text-primary-foreground'}`} data-testid={`button-booking-plan-${plan.id}`}>Choose {plan.name} <ArrowRight size={16} /></button>
        <p className={`mt-3 text-center font-mono-ui text-[10px] uppercase tracking-[.1em] ${index === 0 ? 'text-primary-foreground/45' : 'text-muted-foreground'}`}>{plan.subscriberCount.toLocaleString()} neighbors booked</p>
      </article>)}</div>
      <aside className="flex flex-col gap-4">
        <div className="paper-grid rounded-[24px] border border-border bg-[#e2eee6] p-6"><Sparkles size={20} className="text-[#478a7b]" /><h3 className="mt-7 font-display text-3xl leading-[.95] text-primary">Pay with confidence.</h3><p className="mt-4 text-sm leading-6 text-muted-foreground">Razorpay supports UPI, cards, and netbanking. We verify the payment before activating your booking plan.</p></div>
        <div className="rounded-[24px] border border-border bg-card p-6"><p className="font-mono-ui text-[10px] uppercase tracking-[.16em] text-muted-foreground">Booking plan details</p><div className="mt-5 space-y-4"><Note title="â‚¹99 monthly" text="Flexible booking access month to month." /><Note title="â‚¹1,000 yearly" text="One annual payment for the best value." /><Note title="Appliance + plumbing" text="Use your plan for either trade." /></div></div>
      </aside>
    </div>}
    {selectedPlan && <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-primary/40 p-5" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-[24px] border border-border bg-card p-6 shadow-2xl">
        <div className="mb-5 flex items-start justify-between"><div><p className="font-mono-ui text-[10px] uppercase tracking-[.16em] text-[#bd784f]">Secure Razorpay checkout</p><h2 className="mt-2 font-display text-3xl text-primary">{selectedPlan.name}</h2></div><button onClick={() => setSelected(null)} className="text-sm text-muted-foreground hover:text-primary" data-testid="button-close-plan-modal">Close</button></div>
        <div className="rounded-2xl border border-border bg-background p-4"><p className="text-sm text-muted-foreground">Plan total</p><p className="mt-1 font-display text-3xl text-primary">{formatMoney(selectedPlan.price)}</p><p className="mt-2 text-[11px] text-muted-foreground">Pay by UPI, card, or netbanking in Razorpay.</p></div>
        <form onSubmit={submit} className="mt-5 space-y-4"><label className="block"><span className="mb-2 block text-xs font-semibold text-primary">Your name</span><input value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="w-full rounded-xl border border-input bg-background px-3.5 py-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-secondary" placeholder="First and last name" data-testid="input-plan-name" /></label><label className="block"><span className="mb-2 block text-xs font-semibold text-primary">Email address</span><div className="relative"><Mail size={16} className="absolute left-3 top-3.5 text-muted-foreground" /><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-input bg-background py-3 pl-9 pr-3.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-secondary" placeholder="you@example.com" data-testid="input-plan-email" /></div></label>{message && <p className="rounded-lg bg-[#fff0eb] px-3 py-2.5 text-xs leading-5 text-[#984c3a]" data-testid="status-booking-plan">{message}</p>}<button disabled={paying || activate.isPending} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground disabled:opacity-60" data-testid="button-confirm-booking-plan">{paying ? 'Opening secure checkoutâ€¦' : `Pay ${formatMoney(selectedPlan.price)} with Razorpay`}<ArrowRight size={16} /></button></form>
      </div>
    </div>}
  </AppShell>;
}

function Note({ title, text }: { title: string; text: string }) {
  return <div className="flex gap-3"><span className="mt-1 size-2 shrink-0 rounded-full bg-secondary" /><div><p className="text-sm font-semibold text-primary">{title}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{text}</p></div></div>;
}
