import { Link } from 'wouter';
import { ArrowLeft, CircleAlert } from 'lucide-react';

export default function NotFound() {
  return <div className="paper-grid flex min-h-[100dvh] items-center justify-center bg-background p-6 text-primary"><div className="max-w-md text-center"><CircleAlert size={30} className="mx-auto text-[#bd784f]" /><p className="mt-5 font-mono-ui text-[10px] uppercase tracking-[.2em] text-muted-foreground">Wrong turn</p><h1 className="mt-3 font-display text-5xl leading-none">That page is not in the Circle.</h1><p className="mt-4 text-sm leading-6 text-muted-foreground">The link may have moved, but the useful stuff is still close by.</p><Link href="/" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground" data-testid="link-back-home"><ArrowLeft size={16} />Back to booking</Link></div></div>;
}
