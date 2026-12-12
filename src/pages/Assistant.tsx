import { useNavigate } from 'react-router-dom';
import { markGesture } from '../lib/voice/session';
import ZingActions from '../components/ZingActions';
import { ASSISTANT_NAME } from '../lib/brand';
import { useStore } from '../store';
import { cookOrOrderNudge } from '../lib/nudge';
import { inr } from '../lib/logic';
import { Button, Card, SectionTitle } from '../components/ui';
import { ChatPanel } from '../components/ChatPanel';
import { useAssistant } from '../components/AssistantProvider';

export default function Assistant() {
  const store = useStore();
  const a = useAssistant();
  const navigate = useNavigate();
  const minimize = () => { a.setOpen(true); if ((window.history.state?.idx ?? 0) > 0) navigate(-1); else navigate('/'); };
  const nudge = cookOrOrderNudge(new Date(), store.examWeek);
  const showNudge = nudge !== null && !store.dismissed[nudge.key];
  const suggestions = ['Find biryani near me', 'Add 2 items from my favourite restaurant', 'Where is my order?', 'Should I cook or order for 4?', 'बिरयानी खोजो'];

  return (
    <div className="space-y-6">
      <SectionTitle
        title={`${ASSISTANT_NAME}, your campus assistant`}
        page
        sub={`Ask in English or Hindi. ${ASSISTANT_NAME} looks things up for you and asks you to confirm any change before it happens.`}
      />

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={minimize} className="inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 border-black/10 bg-white px-4 text-sm font-extrabold transition hover:border-brand active:scale-95">↙ Minimize to chat bubble</button>
        <button type="button" onClick={() => { markGesture(); useStore.getState().setVoice({ voiceOnly: true }); }} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-violet-600 px-4 text-sm font-extrabold text-white transition hover:bg-violet-700 active:scale-95">🎙️ Voice only</button>
      </div>

      <Card className="overflow-hidden"><ZingActions /></Card>

      {showNudge && nudge && (
        <Card role="status" className="flex flex-wrap items-center justify-between gap-3 border-brand/30 bg-brand-soft/60 p-4">
          <p className="min-w-0 font-bold">{nudge.body}</p>
          <div className="flex gap-2">
            <Button onClick={() => void a.ask('Should I cook or order for 4?')}>Ask about it</Button>
            <Button variant="ghost" onClick={() => store.dismiss(nudge.key)} aria-label="Dismiss this suggestion">Dismiss</Button>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
        <ChatPanel inputId="assistant-input" suggestions={suggestions} className="min-h-[420px] rounded-2xl border border-black/5 bg-white shadow-card" />

        <aside className="space-y-4">
          <Card className="space-y-3 p-4">
            <h2 className="font-extrabold">Replies</h2>
            <label className="flex min-h-[44px] items-center gap-3 text-sm font-bold">
              <input type="checkbox" checked={a.speak} onChange={(e) => a.setSpeak(e.target.checked)} className="h-5 w-5 accent-brand" />
              Read replies aloud
            </label>
            <p className="text-xs text-ink-muted">Replies follow the language you write or say in: Hindi for Devanagari, English otherwise.</p>
            {!a.voiceSupported && <p className="text-xs text-ink-muted">Voice input is not available in this browser. Typing works everywhere.</p>}
          </Card>

          <Card className="space-y-3 p-4">
            <h2 className="font-extrabold">Memory</h2>
            <p className="text-sm">Diet: <b>{store.memory.diet === 'veg' ? 'Vegetarian only' : 'Any food'}</b></p>
            <p className="text-sm">Budget per person: <b>{store.memory.budget ? `up to ${inr(store.memory.budget)}` : 'no limit'}</b></p>
            <p className="text-xs text-ink-muted">Stored on this device. Change them in Profile.</p>
            <Button variant="outline" onClick={() => store.forgetMe()}>Forget me</Button>
          </Card>

          <Card className="space-y-2 p-4">
            <h2 className="font-extrabold">What it can do</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
              <li>Find restaurants and menus</li>
              <li>Build a cart and apply campus codes</li>
              <li>Start or join a group order</li>
              <li>Check arrivals and record claims</li>
              <li>Book Dineout tables</li>
              <li>Compare prices and suggest cook-or-order</li>
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}
