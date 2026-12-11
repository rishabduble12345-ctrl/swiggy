import { useCallback, useEffect, useState } from 'react';
import SupportBubbles from '../components/SupportBubbles';
import { Button, Card, Pill, SectionTitle } from '../components/ui';
import { TOPIC_LABELS, supportApi, type SupportThread } from '../lib/supportApi';

const KEY = 'swiggy-campus-desk';
type Application = { id: string; kitchen: string; owner: string; phone: string; area: string; campus: string; meals: string[]; veg: string; pricePerMeal: number; capacity: number; note: string; createdAt: number };

function KitchenApplications({ token }: { token: string }) {
  const [apps, setApps] = useState<Application[] | null>(null);
  useEffect(() => {
    let live = true;
    fetch('/api/kitchens/applications', { headers: { 'x-desk-token': token } }).then((r) => r.json()).then((d) => { if (live) setApps(d.applications ?? []); }).catch(() => { if (live) setApps([]); });
    return () => { live = false; };
  }, [token]);
  return (
    <Card className="space-y-2 p-3">
      <p className="px-1 text-xs font-bold uppercase tracking-wide text-ink-muted">Kitchen applications ({apps?.length ?? 0})</p>
      {apps && apps.length === 0 && <p className="p-2 text-sm text-ink-muted">No applications yet.</p>}
      {(apps ?? []).map((a) => (
        <div key={a.id} className="rounded-xl border border-black/10 p-3 text-sm">
          <p className="flex justify-between gap-2"><b>{a.kitchen}</b><span className="text-ink-muted">{a.id}</span></p>
          <p>{a.owner} · <a className="font-bold text-brand-dark" href={`tel:${a.phone}`}>{a.phone}</a></p>
          <p className="text-ink-muted">{a.area} · {a.campus} · {a.meals.join(', ')} · ₹{a.pricePerMeal} a meal · {a.capacity} a day · {a.veg === 'veg' ? 'pure veg' : 'veg and non-veg'}</p>
          {a.note && <p className="mt-1">{a.note}</p>}
        </div>
      ))}
    </Card>
  );
}

const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { token: string; name: string } | null; } catch { return null; } };

/** Team-only desk where customer executives answer students. Signed in with the desk PIN. */
export default function Executive() {
  const [me, setMe] = useState(read);
  const [pin, setPin] = useState('');
  const [name, setName] = useState('');
  const [list, setList] = useState<SupportThread[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');

  const out = () => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } setMe(null); setList([]); };

  const refresh = useCallback(async () => {
    if (!me) return;
    try { setList((await supportApi.deskList(me.token)).threads); setError(''); }
    catch (e) { const m = (e as Error).message; if (/sign in/i.test(m)) out(); else setError(m); }
  }, [me]);

  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => { void refresh(); }, 2500);
    return () => window.clearInterval(id);
  }, [refresh]);

  const act = async (fn: () => Promise<unknown>) => { try { await fn(); setError(''); await refresh(); } catch (e) { setError((e as Error).message); } };

  const login = async () => {
    try {
      const r = await supportApi.login(pin, name);
      try { sessionStorage.setItem(KEY, JSON.stringify(r)); } catch { /* ignore */ }
      setMe(r); setPin(''); setError('');
    } catch (e) { setError((e as Error).message); }
  };

  if (!me) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <SectionTitle page title="Customer team desk" sub="For Swiggy Campus customer executives only. Students: use Talk to a person." />
        <Card className="space-y-3 p-5">
          <label className="block text-sm font-bold">Your name (students will see it)
            <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="mt-1 min-h-[44px] w-full rounded-xl border border-black/10 px-3 font-normal" />
          </label>
          <label className="block text-sm font-bold">Desk PIN
            <input type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} className="mt-1 min-h-[44px] w-full rounded-xl border border-black/10 px-3 font-normal" />
          </label>
          {error && <p role="alert" className="text-sm font-bold text-late">{error}</p>}
          <Button onClick={login} disabled={!pin || !name.trim()}>Sign in</Button>
        </Card>
      </div>
    );
  }

  const sel = list.find((t) => t.id === open) ?? null;
  return (
    <div className="space-y-4">
      <SectionTitle page title="Customer team desk" sub={`Signed in as ${me.name}. Students see this name. You are shown as online while this page is open.`}
        action={<Button variant="outline" onClick={() => { void fetch('/api/support/desk/logout', { method: 'POST', headers: { 'x-desk-token': me.token } }); out(); }}>Sign out</Button>} />
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-bold text-late">{error}</p>}
      <KitchenApplications token={me.token} />
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card className="space-y-2 p-3">
          <p className="px-1 text-xs font-bold uppercase tracking-wide text-ink-muted">Queue ({list.filter((t) => t.status !== 'resolved').length})</p>
          {list.length === 0 && <p className="p-2 text-sm text-ink-muted">No chats yet.</p>}
          {list.map((t) => (
            <button key={t.id} type="button" onClick={() => setOpen(t.id)} aria-pressed={open === t.id}
              className={`block min-h-[44px] w-full rounded-xl border p-3 text-left text-sm ${open === t.id ? 'border-brand bg-brand-soft' : 'border-black/10 hover:border-brand'}`}>
              <span className="flex items-center justify-between gap-2"><b>{t.name}</b><Pill tone={t.status === 'waiting' ? 'late' : t.status === 'active' ? 'ok' : 'neutral'}>{t.status}</Pill></span>
              <span className="block text-ink-muted">{TOPIC_LABELS[t.topic]}{t.orderId ? ` · ${t.orderId}` : ''}</span>
              <span className="block truncate text-ink-muted">{t.messages.filter((m) => m.from !== 'system').at(-1)?.text}</span>
            </button>
          ))}
        </Card>
        <Card className="space-y-3 p-4">
          {!sel ? <p className="text-sm text-ink-muted">Pick a chat from the queue.</p> : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-extrabold">{sel.name} · {TOPIC_LABELS[sel.topic]}{sel.orderId ? ` · ${sel.orderId}` : ''}</p>
                <div className="flex gap-2">
                  {sel.status === 'waiting' && <Button onClick={() => act(() => supportApi.claim(me.token, sel.id))}>Take this chat</Button>}
                  {sel.status !== 'resolved' && <Button variant="outline" onClick={() => act(() => supportApi.resolve(me.token, sel.id))}>Mark resolved</Button>}
                </div>
              </div>
              <SupportBubbles messages={sel.messages} me="executive" label={`Chat with ${sel.name}`} />
              {sel.status === 'active' && sel.executive === me.name && (
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (reply.trim()) void act(async () => { await supportApi.reply(me.token, sel.id, reply); setReply(''); }); }}>
                  <input aria-label="Your reply" value={reply} maxLength={500} onChange={(e) => setReply(e.target.value)} className="min-h-[44px] flex-1 rounded-xl border border-black/10 px-3" />
                  <Button type="submit" disabled={!reply.trim()}>Reply</Button>
                </form>
              )}
              {sel.rating && <p className="text-sm">Student rating: {'★'.repeat(sel.rating)}</p>}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
