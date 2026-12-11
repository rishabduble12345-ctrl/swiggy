import { useCallback, useEffect, useMemo, useState } from 'react';
import { ASSISTANT_NAME } from '../lib/brand';
import { useStore } from '../store';
import { useAssistant } from '../components/AssistantProvider';
import SupportBubbles from '../components/SupportBubbles';
import { Button, Card, Pill, SectionTitle } from '../components/ui';
import { TOPIC_LABELS, supportApi, type SupportStatus, type SupportThread, type Topic } from '../lib/supportApi';

const POLL_MS = 2500;
const TOPICS = Object.keys(TOPIC_LABELS) as Topic[];

function Presence({ s }: { s: SupportStatus | null }) {
  if (!s) return <Pill>Checking the team…</Pill>;
  return s.executivesOnline > 0
    ? <Pill tone="ok">{s.executivesOnline} {s.executivesOnline === 1 ? 'person' : 'people'} on the customer team right now · {s.waiting} waiting</Pill>
    : <Pill tone="late">No one is online right now. Leave a message and the team will reply when they are back.</Pill>;
}

export default function Support() {
  const chat = useStore((s) => s.supportChat);
  const setChat = useStore((s) => s.setSupportChat);
  const orders = useStore((s) => s.orders);
  const memberName = useStore((s) => s.memberName);
  const { entries } = useAssistant();
  const zingContext = useMemo(
    () => entries.flatMap((e) => (e.role === 'user' ? [e.text] : [])).slice(-3).join(' | '),
    [entries],
  );

  const [thread, setThread] = useState<SupportThread | null>(null);
  const [status, setStatus] = useState<SupportStatus | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(memberName);
  const [topic, setTopic] = useState<Topic>('order');
  const [orderId, setOrderId] = useState('');
  const [message, setMessage] = useState('');
  const [share, setShare] = useState(true);
  const [reply, setReply] = useState('');
  const [rating, setRating] = useState(0);

  const refresh = useCallback(async () => {
    try {
      if (chat) {
        const r = await supportApi.get(chat.id, chat.token);
        setThread(r.thread); setStatus({ executivesOnline: r.executivesOnline, waiting: r.waiting });
      } else setStatus(await supportApi.status());
      setError('');
    } catch (e) {
      const m = (e as Error).message;
      if (chat && /not found|expired/i.test(m)) { setChat(null); setThread(null); } else setError(m);
    }
  }, [chat, setChat]);

  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => { if (!document.hidden) void refresh(); }, POLL_MS);
    return () => window.clearInterval(id);
  }, [refresh]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const start = () => run(async () => {
    const r = await supportApi.create({ name, topic, orderId, message, context: share ? zingContext : '' });
    setChat({ id: r.thread.id, token: r.token }); setThread(r.thread); setMessage('');
  });
  const send = () => chat && run(async () => {
    const r = await supportApi.send(chat.id, chat.token, reply); setThread(r.thread); setReply('');
  });
  const end = () => chat && run(async () => {
    const r = await supportApi.end(chat.id, chat.token, rating || null); setThread(r.thread);
  });
  const fresh = () => { setChat(null); setThread(null); setRating(0); };

  return (
    <div className="space-y-6">
      <SectionTitle page title="Talk to a person" sub="Real people on the customer team, not a bot. Tell us what went wrong and a human will pick it up." />
      <div aria-live="polite"><Presence s={status} /></div>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-bold text-late">{error}</p>}

      {!chat || !thread ? (
        <Card className="space-y-4 p-5">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block text-sm font-bold">Your first name
              <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="mt-1 min-h-[44px] w-full rounded-xl border border-black/10 px-3 font-normal" autoComplete="given-name" />
            </label>
            <label className="block text-sm font-bold">Which order? (optional)
              <select value={orderId} onChange={(e) => setOrderId(e.target.value)} className="mt-1 min-h-[44px] w-full rounded-xl border border-black/10 bg-white px-3 font-normal">
                <option value="">Not about an order</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.id} · {o.restaurantName}</option>)}
              </select>
            </label>
          </div>
          <div>
            <p className="mb-2 text-sm font-bold">What is it about?</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Topic">
              {TOPICS.map((t) => (
                <button key={t} type="button" aria-pressed={topic === t} onClick={() => setTopic(t)}
                  className={`min-h-[44px] rounded-full border px-4 text-sm font-bold ${topic === t ? 'border-brand bg-brand-soft text-brand-dark' : 'border-black/10 bg-white hover:border-brand'}`}>{TOPIC_LABELS[t]}</button>
              ))}
            </div>
          </div>
          <label className="block text-sm font-bold">Tell us what happened
            <textarea value={message} maxLength={500} rows={4} onChange={(e) => setMessage(e.target.value)} placeholder="Hindi, English or both is fine." className="mt-1 w-full rounded-xl border border-black/10 p-3 font-normal" />
            <span className="text-xs font-normal text-ink-muted">{message.length}/500</span>
          </label>
          {zingContext && (
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} className="mt-1 h-4 w-4" />
              <span>Share what I asked {ASSISTANT_NAME} so I do not have to repeat myself: <i className="text-ink-muted">{zingContext.slice(0, 120)}</i></span></label>
          )}
          <p className="text-xs text-ink-muted">Never share card numbers, UPI PINs or OTPs. The team will never ask for them.</p>
          <Button onClick={start} disabled={busy || !message.trim()}>{busy ? 'Starting…' : status && status.executivesOnline > 0 ? 'Start chat with the team' : 'Leave a message for the team'}</Button>
        </Card>
      ) : (
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-extrabold">{TOPIC_LABELS[thread.topic]}{thread.orderId ? ` · ${thread.orderId}` : ''}</p>
              <p className="text-sm text-ink-muted">
                {thread.status === 'waiting' && 'Waiting for someone from the customer team to join. You can keep this page closed; your chat is saved on this device.'}
                {thread.status === 'active' && `${thread.executive} from the customer team is with you.`}
                {thread.status === 'resolved' && 'This chat has ended.'}
              </p>
            </div>
            <Pill tone={thread.status === 'active' ? 'ok' : thread.status === 'waiting' ? 'brand' : 'neutral'}>{thread.status === 'waiting' ? 'Waiting' : thread.status === 'active' ? 'Connected' : 'Ended'}</Pill>
          </div>
          <SupportBubbles messages={thread.messages} me="student" label="Chat with the customer team" />
          {thread.status !== 'resolved' ? (
            <>
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (reply.trim()) void send(); }}>
                <input aria-label="Your message" value={reply} maxLength={500} onChange={(e) => setReply(e.target.value)} placeholder="Type a message" className="min-h-[44px] flex-1 rounded-xl border border-black/10 px-3" />
                <Button type="submit" disabled={busy || !reply.trim()}>Send</Button>
              </form>
              <div className="flex flex-wrap items-center gap-2 border-t border-black/5 pt-3">
                <span className="text-sm font-bold">Sorted out?</span>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" aria-label={`${n} star${n > 1 ? 's' : ''}`} aria-pressed={rating === n} onClick={() => setRating(n)} className={`min-h-[44px] min-w-[44px] rounded-full text-lg ${rating >= n ? 'text-brand' : 'text-black/20'}`}>★</button>
                ))}
                <Button variant="outline" onClick={end} disabled={busy}>End chat</Button>
              </div>
            </>
          ) : (
            <Button onClick={fresh}>Start a new chat</Button>
          )}
        </Card>
      )}
    </div>
  );
}
