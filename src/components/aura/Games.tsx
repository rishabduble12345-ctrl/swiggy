import { useEffect, useState } from 'react';
import { useStore } from '../../store';
import { Button, Card, Pill } from '../ui';
import { useToast } from '../Toast';
import { FOODLE_TRIES, MIX_MISTAKES, checkMix, foodleAnswer, foodlePoints, mixBoard, mixPoints, mixPuzzle, rarityLabel, scoreGuess, takeFor, today, validGuess, type Tile } from '../../lib/games';
import { dayStreak } from '../../lib/aura';
import { gameApi } from '../../lib/gameApi';

const tileCls: Record<Tile | 'empty', string> = {
  hit: 'bg-ok text-white border-ok', near: 'bg-amber-400 text-ink border-amber-400', miss: 'bg-neutral-300 text-ink border-neutral-300', empty: 'bg-white border-black/15',
};
const GROUP_COLORS = ['bg-amber-200', 'bg-emerald-200', 'bg-sky-200', 'bg-fuchsia-200'];

function Foodle() {
  const day = today();
  const saved = useStore((s) => s.games?.[day]?.foodle);
  const save = useStore((s) => s.saveGame);
  const finish = useStore((s) => s.finishGame);
  const toast = useToast();
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const answer = foodleAnswer(day);
  const guesses = saved?.guesses ?? [];
  const done = saved?.done ?? false;
  const rows = guesses.map((g) => ({ g, t: scoreGuess(g, answer) }));
  const letters: Record<string, Tile> = {};
  for (const r of rows) r.g.split('').forEach((ch, i) => { const cur = letters[ch], nx = r.t[i]; if (!cur || cur === 'miss' || (cur === 'near' && nx === 'hit')) letters[ch] = nx; });

  const submit = () => {
    setMsg('');
    const g = text.toUpperCase();
    if (!validGuess(g)) return setMsg('Type a 5-letter word.');
    if (guesses.includes(g)) return setMsg('You already tried that one.');
    const next = [...guesses, g];
    const solved = g === answer;
    const over = solved || next.length >= FOODLE_TRIES;
    setText('');
    if (over) {
      const pts = finish(day, 'foodle', { guesses: next, done: true, solved }, foodlePoints(solved, next.length), solved ? `Foodle solved in ${next.length}` : 'Foodle played');
      toast(solved ? `Solved! +${pts} Aura` : `The word was ${answer}. +${pts} Aura for playing`, solved ? 'ok' : 'info');
    } else save(day, 'foodle', { guesses: next, done: false, solved: false });
  };
  return (
    <Card className="space-y-4 p-4 sm:p-5">
      <div><h3 className="text-lg font-black">🔤 Foodle</h3><p className="text-sm text-ink-muted">Guess today’s food word in {FOODLE_TRIES} tries. Green is right, yellow is in the wrong spot. Solve it early for up to 120 Aura.</p></div>
      <div className="mx-auto grid max-w-[320px] gap-1.5" role="grid" aria-label="Foodle board">
        {Array.from({ length: FOODLE_TRIES }, (_, r) => (
          <div key={r} className="grid grid-cols-5 gap-1.5" role="row">
            {Array.from({ length: 5 }, (_, c) => {
              const row = rows[r];
              const t = row?.t[c];
              return <div key={c} role="gridcell" aria-label={row ? `${row.g[c]} ${t}` : 'empty'} className={`grid aspect-square place-items-center rounded-lg border-2 text-xl font-black ${tileCls[t ?? 'empty']}`}>{row?.g[c] ?? ''}</div>;
            })}
          </div>
        ))}
      </div>
      {done ? (
        <p className="text-center font-bold">{saved?.solved ? `🎉 Solved in ${guesses.length}! Come back tomorrow for a new word.` : `Today’s word was ${answer}. New word tomorrow.`}</p>
      ) : (
        <form className="mx-auto flex max-w-[320px] gap-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <input aria-label="Your guess" value={text} maxLength={5} autoCapitalize="characters" autoComplete="off" onChange={(e) => setText(e.target.value.replace(/[^A-Za-z]/g, '').toUpperCase())}
            className="min-h-[44px] w-full rounded-xl border border-black/15 px-3 text-center text-lg font-black uppercase tracking-[0.3em]" placeholder="GUESS" />
          <Button type="submit">Go</Button>
        </form>
      )}
      {msg && <p role="alert" className="text-center text-sm font-bold text-late">{msg}</p>}
      <div className="flex flex-wrap justify-center gap-1" aria-hidden="true">
        {'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((ch) => <span key={ch} className={`grid h-7 w-7 place-items-center rounded text-xs font-bold ${letters[ch] ? tileCls[letters[ch]] : 'bg-black/5'}`}>{ch}</span>)}
      </div>
    </Card>
  );
}

function MixMatch() {
  const day = today();
  const saved = useStore((s) => s.games?.[day]?.mix);
  const save = useStore((s) => s.saveGame);
  const finish = useStore((s) => s.finishGame);
  const toast = useToast();
  const [picked, setPicked] = useState<string[]>([]);
  const [hint, setHint] = useState('');
  const groups = mixPuzzle(day);
  const found = saved?.found ?? [];
  const mistakes = saved?.mistakes ?? 0;
  const done = saved?.done ?? false;
  const board = mixBoard(day).filter((it) => !found.some((gi) => groups[gi].items.includes(it)));
  const toggle = (it: string) => { setHint(''); setPicked((p) => (p.includes(it) ? p.filter((x) => x !== it) : p.length < 4 ? [...p, it] : p)); };
  const submit = () => {
    const res = checkMix(picked, day);
    setPicked([]);
    if (res.kind === 'group') {
      const nf = [...found, res.index];
      if (nf.length === 4) { const pts = finish(day, 'mix', { found: nf, mistakes, done: true }, mixPoints(4, mistakes), 'Mix & Match cleared'); toast(`All four groups! +${pts} Aura`, 'ok'); }
      else { save(day, 'mix', { found: nf, mistakes, done: false }); setHint(`✅ ${groups[res.index].name}!`); }
    } else {
      const nm = mistakes + 1;
      setHint(res.kind === 'close' ? 'So close! One of those belongs elsewhere.' : 'Not a group. Try again.');
      if (nm >= MIX_MISTAKES) { const pts = finish(day, 'mix', { found, mistakes: nm, done: true }, mixPoints(found.length, nm), 'Mix & Match played'); toast(`Out of lives. +${pts} Aura for playing`, 'info'); }
      else save(day, 'mix', { found, mistakes: nm, done: false });
    }
  };
  const shown = done ? groups.map((_, i) => i) : found;
  return (
    <Card className="space-y-4 p-4 sm:p-5">
      <div><h3 className="text-lg font-black">🧩 Mix &amp; Match</h3><p className="text-sm text-ink-muted">Sort the 16 foods into 4 groups of 4. You have {MIX_MISTAKES} lives. A clean sweep earns the most Aura.</p></div>
      <div className="space-y-2">{shown.map((gi, k) => <div key={gi} className={`rounded-xl p-3 text-center ${GROUP_COLORS[k % 4]}`}><p className="text-xs font-black uppercase tracking-wide">{groups[gi].name}</p><p className="text-sm font-bold">{groups[gi].items.join(' · ')}</p></div>)}</div>
      {!done && (
        <>
          <div className="grid grid-cols-4 gap-2" role="group" aria-label="Foods">
            {board.map((it) => <button key={it} type="button" aria-pressed={picked.includes(it)} onClick={() => toggle(it)} className={`flex min-h-[56px] items-center justify-center rounded-xl border-2 p-1 text-center text-[11px] font-black leading-tight sm:text-sm ${picked.includes(it) ? 'border-ink bg-ink text-white' : 'border-black/10 bg-white hover:border-brand'}`}>{it}</button>)}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold" aria-label={`${MIX_MISTAKES - mistakes} lives left`}>{'❤️'.repeat(MIX_MISTAKES - mistakes)}{'🤍'.repeat(mistakes)}</p>
            <div className="flex gap-2"><Button variant="ghost" onClick={() => setPicked([])} disabled={!picked.length}>Clear</Button><Button onClick={submit} disabled={picked.length !== 4}>Check</Button></div>
          </div>
          {hint && <p role="status" className="text-center text-sm font-bold">{hint}</p>}
        </>
      )}
      {done && <p className="text-center font-bold">{found.length === 4 ? '🎉 Cleared! New puzzle tomorrow.' : 'That was the board. New puzzle tomorrow.'}</p>}
    </Card>
  );
}

function RareTake() {
  const day = today();
  const saved = useStore((s) => s.games?.[day]?.take);
  const finish = useStore((s) => s.finishGame);
  const deviceId = useStore((s) => s.deviceId);
  const toast = useToast();
  const take = takeFor(day);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // If this browser already answered today but the app forgot (cleared storage), ask the server.
  useEffect(() => {
    if (saved) return;
    gameApi.today(deviceId).then((r) => { if (r) finish(day, 'take', { choice: r.choice, points: r.points, shares: r.shares, votes: r.votes, done: true }, r.points, 'Rare Take'); }).catch(() => undefined);
  }, [saved, deviceId, day, finish]);
  const vote = async (i: number) => {
    setBusy(true); setError('');
    try {
      const r = await gameApi.vote(deviceId, i);
      const pts = finish(day, 'take', { choice: r.choice, points: r.points, shares: r.shares, votes: r.votes, done: true }, r.points, 'Rare Take');
      toast(`${rarityLabel(r.share)}! +${pts} Aura`, 'ok');
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Card className="space-y-4 p-4 sm:p-5">
      <div><h3 className="text-lg font-black">🎯 Rare Take</h3><p className="text-sm text-ink-muted">One question a day for the whole campus. The rarer your answer, the more Aura you earn (25 to 125).</p></div>
      <p className="text-xl font-black">{take.q}</p>
      <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Options">
        {take.options.map((o, i) => {
          const share = saved?.shares[i];
          const mine = saved?.choice === i;
          return (
            <button key={o} type="button" disabled={!!saved || busy} onClick={() => void vote(i)} className={`relative min-h-[56px] overflow-hidden rounded-xl border-2 px-4 py-3 text-left font-bold ${mine ? 'border-brand' : 'border-black/10 hover:border-brand'} disabled:cursor-default`}>
              {share !== undefined && <span aria-hidden="true" className={`absolute inset-y-0 left-0 ${mine ? 'bg-brand/25' : 'bg-black/5'}`} style={{ width: `${Math.round(share * 100)}%` }} />}
              <span className="relative flex justify-between gap-2"><span>{o}</span>{share !== undefined && <span className="tabular-nums">{Math.round(share * 100)}%</span>}</span>
            </button>
          );
        })}
      </div>
      {saved && <p className="rounded-xl bg-brand-soft p-3 text-sm font-bold">You picked “{take.options[saved.choice]}”: {rarityLabel(saved.shares[saved.choice])}. That is +{saved.points} base Aura. {saved.votes} people have answered so far. Shares start from our estimate and move as real votes come in.</p>}
      {error && <p role="alert" className="text-sm font-bold text-late">{error}</p>}
    </Card>
  );
}

/** The three daily games, a streak and today's checklist. */
export default function Games() {
  const day = today();
  const [game, setGame] = useState<'foodle' | 'mix' | 'take'>('foodle');
  const days = useStore((s) => s.gameDays ?? []);
  const state = useStore((s) => s.games?.[day]);
  const streak = dayStreak(days, day);
  const doneOf = { foodle: !!state?.foodle?.done, mix: !!state?.mix?.done, take: !!state?.take?.done };
  const tabs = [['foodle', '🔤 Foodle'], ['mix', '🧩 Mix & Match'], ['take', '🎯 Rare Take']] as const;
  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div><p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Daily streak</p><p className="text-3xl font-black">{streak} {streak > 0 ? '🔥' : ''}<span className="ml-2 text-sm font-bold text-ink-muted">{streak ? `+${Math.min(10, streak) * 5}% Aura boost` : 'Play one game to start it'}</span></p></div>
        <p className="text-sm text-ink-muted">Play any game each day to keep the streak. Every game is about food.</p>
      </Card>
      <div role="tablist" aria-label="Daily games" className="flex flex-wrap gap-2">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={game === id} onClick={() => setGame(id)} className={`min-h-[44px] rounded-full px-4 text-sm font-extrabold ${game === id ? 'bg-ink text-white' : 'border border-black/10 bg-white hover:border-brand'}`}>{label} {doneOf[id] && <Pill tone="ok">done</Pill>}</button>
        ))}
      </div>
      {game === 'foodle' ? <Foodle /> : game === 'mix' ? <MixMatch /> : <RareTake />}
    </div>
  );
}
