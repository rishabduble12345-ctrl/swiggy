import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { inr } from '../lib/logic';
import { HELP_ISSUES, resolveHelp, type HelpIssue } from '../lib/help';
import { Button, Card, Pill, SectionTitle } from '../components/ui';

const when = (ms: number) => new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });

export default function Help() {
  const orders = useStore((s) => s.orders);
  const fileCredit = useStore((s) => s.fileCredit);
  const addHelpCase = useStore((s) => s.addHelpCase);
  const helpCases = useStore((s) => s.helpCases);
  const [orderId, setOrderId] = useState<string>(orders[0]?.id ?? '');
  const [confirming, setConfirming] = useState<string | null>(null);
  const [result, setResult] = useState<{ issue: string; tone: 'ok' | 'neutral'; text: string } | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  // If the picked order disappears (for example after a reset), fall back to the latest one.
  const order = orders.find((o) => o.id === orderId) ?? orders[0] ?? null;

  const act = (issue: HelpIssue) => {
    const outcome = resolveHelp(issue.id, order, now);
    setConfirming(null);
    if (outcome.kind === 'credit') {
      fileCredit(order!.id, outcome.amount);
      setResult({ issue: issue.id, tone: 'ok', text: `Done. ${inr(outcome.amount)} added to your wallet for order ${order!.id}.` });
      return;
    }
    if (outcome.kind === 'claim') {
      addHelpCase({ issue: issue.id, orderId: order?.id ?? null, text: outcome.text });
      setResult({ issue: issue.id, tone: 'ok', text: outcome.text });
      return;
    }
    setResult({ issue: issue.id, tone: 'neutral', text: outcome.text });
  };

  return (
    <div className="space-y-8">
      <SectionTitle
        title="Help"
        page
        sub="Pick an order, then the issue. Each action says what it does and when you will see it."
      />

      <Card className="flex flex-wrap items-center gap-3 p-4">
        {orders.length === 0 ? (
          <p className="text-sm text-ink-muted">You have no orders yet. Issues with an order can be raised once you place one.</p>
        ) : (
          <label className="flex w-full min-w-0 flex-wrap items-center gap-3">
            <span className="text-sm font-bold">This is about</span>
            <select value={order?.id ?? ''} onChange={(e) => { setOrderId(e.target.value); setResult(null); setConfirming(null); }} className="min-h-[44px] w-full min-w-0 max-w-full rounded-xl border border-black/10 bg-white px-3 py-2 font-semibold outline-none focus:border-brand sm:w-auto">
              {orders.map((o) => <option key={o.id} value={o.id}>{o.restaurantName} · {o.id} · {when(o.placedAt)}</option>)}
            </select>
          </label>
        )}
      </Card>

      <ul className="grid gap-4 md:grid-cols-2">
        {HELP_ISSUES.map((h) => {
          const isOpen = confirming === h.id;
          const res = result?.issue === h.id ? result : null;
          return (
            <li key={h.id}>
              <Card className="flex h-full flex-col gap-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-extrabold">{h.title}</h2>
                  <Pill tone={h.kind === 'credit' ? 'ok' : 'neutral'}>{h.kind === 'credit' ? 'Automatic' : h.kind === 'claim' ? 'Recorded' : 'Status'}</Pill>
                </div>
                <p className="text-sm text-ink-muted">{h.what}</p>
                <p className="text-xs font-semibold text-ink-muted">When: {h.when}</p>
                {isOpen ? (
                  <div className="rounded-xl bg-brand-soft p-3">
                    <p className="text-sm font-bold">{h.kind === 'info' ? 'Show status for this order?' : 'Confirm?'} {order ? `(${order.id})` : ''}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button onClick={() => act(h)} disabled={!order && h.kind !== 'info'}>Confirm</Button>
                      <Button variant="ghost" onClick={() => setConfirming(null)}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <Button variant="outline" className="mt-auto self-start" onClick={() => setConfirming(h.id)}>
                    {h.kind === 'info' ? 'Show status' : 'Continue'}
                  </Button>
                )}
                {res && <p role="status" className={`text-sm font-semibold ${res.tone === 'ok' ? 'text-ok' : 'text-ink-muted'}`}>{res.text}</p>}
              </Card>
            </li>
          );
        })}
      </ul>

      <Card className="space-y-3 p-5">
        <h2 className="font-extrabold">Cases on this device</h2>
        {helpCases.length === 0 ? (
          <p className="text-sm text-ink-muted">No cases recorded yet.</p>
        ) : (
          <ul className="divide-y divide-black/5 text-sm">
            {helpCases.map((c) => (
              <li key={c.id} className="py-3">
                <p className="font-bold">{c.id} · {HELP_ISSUES.find((h) => h.id === c.issue)?.title ?? c.issue}{c.orderId ? ` · ${c.orderId}` : ''}</p>
                <p className="text-ink-muted">{c.text}</p>
                <p className="text-xs text-ink-muted">{when(c.at)}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <p className="text-sm text-ink-muted">
        Want a human instead? <Link className="font-bold text-brand-dark" to="/support">Talk to a person</Link> on the customer team. Or ask the <Link className="font-bold text-brand-dark" to="/assistant">assistant</Link> a question in your own words.
      </p>
    </div>
  );
}
