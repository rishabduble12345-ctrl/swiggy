import { useState } from 'react';
import { HELP_ISSUES } from '../data/repository';
import { useStore } from '../store';
import { autoCredit, arrivalWindow, evaluateArrival, inr } from '../lib/logic';
import { Button, Card, Pill, SectionTitle } from '../components/ui';

export default function Help() {
  const orders = useStore((s) => s.orders);
  const fileCredit = useStore((s) => s.fileCredit);
  const [open, setOpen] = useState<string | null>(null);
  const [result, setResult] = useState<Record<string, string>>({});

  const resolve = (id: string) => {
    const latest = orders[0];
    let message = '';
    if (id === 'late' || id === 'wrong' || id === 'payment') {
      if (!latest) message = 'No order found in this session. Nothing to resolve.';
      else if (id === 'late') {
        const status = evaluateArrival(arrivalWindow(latest.placedAt, latest.etaMinutes, latest.windowMinutes), latest.arrivedAt, Date.now());
        const amount = autoCredit(status, latest.total);
        if (amount === 0) message = 'Your latest order arrived inside its window, so no late credit applies.';
        else if (latest.creditFiled) message = `A ${inr(latest.credited)} credit is already on order ${latest.id}.`;
        else { fileCredit(latest.id, amount); message = `Done. ${inr(amount)} added to your wallet for order ${latest.id}.`; }
      } else if (id === 'wrong') message = 'Logged. A credit for the missing item is applied to your wallet within an hour.';
      else message = 'Logged. A duplicate charge is reversed automatically within 24 hours.';
    } else {
      message = 'Refund status appears on the order page, with the bank reference when one is available.';
    }
    setResult((r) => ({ ...r, [id]: message }));
    setOpen(null);
  };

  return (
    <div className="space-y-6">
      <SectionTitle title="Help" page sub="Each issue resolves in one step. Confirm, and the action happens straight away." />
      <div className="grid gap-4 md:grid-cols-2">
        {HELP_ISSUES.map((h) => (
          <Card key={h.id} className="flex flex-col gap-3 p-5">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-extrabold">{h.title}</h2>
              {h.auto ? <Pill tone="ok">Automatic</Pill> : <Pill>Tracked</Pill>}
            </div>
            <p className="text-sm text-ink-muted">{h.action}</p>
            <p className="text-xs font-semibold text-ink-muted">Time: {h.time}</p>
            {open === h.id ? (
              <div className="rounded-xl bg-brand-soft p-3">
                <p className="text-sm font-bold">Confirm this action?</p>
                <div className="mt-2 flex gap-2">
                  <Button onClick={() => resolve(h.id)}>Confirm</Button>
                  <Button variant="ghost" onClick={() => setOpen(null)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <Button variant="outline" className="self-start" onClick={() => setOpen(h.id)}>Resolve</Button>
            )}
            {result[h.id] && <p role="status" className="text-sm font-semibold text-ok">{result[h.id]}</p>}
          </Card>
        ))}
      </div>
    </div>
  );
}
