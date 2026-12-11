import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { getCampus } from '../data/repository';
import { FOODS, findFood, termsFromText } from '../lib/foodfinder';
import RestaurantCard from '../components/RestaurantCard';
import { Button, Card, SectionTitle } from '../components/ui';
import { inr } from '../lib/logic';

/** Shrinks the picture in the browser first, so only a small JPEG ever leaves the device. */
async function shrink(file: File, max = 768): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}

export default function Snap() {
  const campusId = useStore((s) => s.campusId);
  const deals = useStore((s) => s.deals);
  const campus = getCampus(campusId);
  const [preview, setPreview] = useState('');
  const [params] = useSearchParams();
  const [picked, setPicked] = useState<string[]>(() => FOODS.filter((f) => f.id === params.get('food')).map((f) => f.id));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const handle = useCallback(async (file: File | undefined | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setNote('That is not a picture. Try a screenshot or photo.'); return; }
    setBusy(true); setNote('');
    try {
      const url = await shrink(file);
      setPreview(url);
      const guess = termsFromText(file.name);
      let terms: string[] = guess;
      try {
        const res = await fetch('/api/snap', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image: url }) });
        const data = await res.json();
        if (!res.ok) { setNote(data.error ?? 'Could not read that photo.'); }
        else if (data.fallback) setNote(guess.length ? 'Reading photos is not switched on here, so we used the file name. Tap what you see to change it.' : 'Reading photos is not switched on for this site yet. Tap what you see in the picture below.');
        else { terms = data.terms; setNote(terms.length ? '' : 'We could not spot a food we serve. Tap what you see below.'); }
      } catch { setNote('Could not reach the server. Tap what you see below.'); }
      setPicked(terms);
    } catch { setNote('Could not open that picture. Try a JPEG or PNG.'); }
    finally { setBusy(false); }
  }, []);

  // Paste a screenshot straight from the clipboard.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/')); if (f) void handle(f); };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handle]);

  const matches = useMemo(() => findFood(picked, campusId, deals), [picked, campusId, deals]);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-3)));

  return (
    <div className="space-y-6">
      <SectionTitle page title="📸 Snap & Eat" sub="Saw something tasty on Reels or Shorts? Drop the screenshot here and we will find who serves it on your campus, best deal first." />
      <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start">
        <Card className="space-y-4 p-4">
          <div
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); void handle(e.dataTransfer.files[0]); }}
            className={`flex min-h-[200px] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-4 text-center ${over ? 'border-brand bg-brand-soft' : 'border-black/15'}`}>
            {preview ? <img src={preview} alt="Your uploaded food picture" className="max-h-64 rounded-xl object-contain" /> : <span className="text-5xl" aria-hidden="true">🍜</span>}
            <p className="text-sm text-ink-muted">Drag a picture here, paste a screenshot, or choose one.</p>
            <input ref={input} type="file" accept="image/*" className="sr-only" aria-label="Choose a food picture" onChange={(e) => void handle(e.target.files?.[0])} />
            <Button onClick={() => input.current?.click()} disabled={busy}>{busy ? 'Looking…' : preview ? 'Try another picture' : 'Choose a picture'}</Button>
          </div>
          <p className="text-xs text-ink-muted">Your picture is shrunk on your device, used once to spot the food and not saved. Do not upload pictures of people or documents.</p>
          {note && <p role="status" className="rounded-xl bg-brand-soft p-3 text-sm font-bold">{note}</p>}
        </Card>

        <div className="min-w-0 space-y-4">
          <div>
            <p className="mb-2 text-sm font-extrabold">What is in the picture? <span className="font-normal text-ink-muted">(pick up to 3)</span></p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Food types">
              {FOODS.filter((f) => f.id !== 'chicken').map((f) => (
                <button key={f.id} type="button" aria-pressed={picked.includes(f.id)} onClick={() => toggle(f.id)}
                  className={`min-h-[40px] rounded-full border px-3 text-sm font-bold ${picked.includes(f.id) ? 'border-brand bg-brand text-white' : 'border-black/10 bg-white hover:border-brand'}`}>{f.label}</button>
              ))}
            </div>
          </div>

          {picked.length === 0 ? (
            <Card className="p-6 text-center text-sm text-ink-muted">Add a picture or tap a food above to see where to get it on {campus?.name ?? 'your campus'}.</Card>
          ) : matches.length === 0 ? (
            <Card className="p-6 text-center text-sm text-ink-muted">No restaurant on {campus?.name} serves that right now. <Link to="/discover" className="font-bold text-brand-dark underline">Browse everything</Link>.</Card>
          ) : (
            <>
              <p className="text-sm text-ink-muted" aria-live="polite">{matches.length} restaurants serve this on {campus?.name}. Best deal first, using your Jugaad Mode priorities.</p>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {matches.slice(0, 9).map((m, i) => (
                  <div key={m.r.id} className="space-y-2">
                    <RestaurantCard r={m.r} deal={m.deal} showWhy={false} pinned={i === 0} />
                    <ul className="space-y-1 rounded-xl bg-white p-3 text-sm shadow-card">
                      {m.dishes.map((d) => <li key={d.id} className="flex justify-between gap-2"><span className="truncate">{d.name}</span><b>{inr(d.price)}</b></li>)}
                    </ul>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
