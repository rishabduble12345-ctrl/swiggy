import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CAFES, CAMPUSES, getCampus } from '../data/repository';
import type { Cafe } from '../data/types';
import { imageUrl } from '../data/images';
import { useStore } from '../store';
import { inr } from '../lib/logic';
import { BOOKING_FEE, MAX_GUESTS, availableSlots, bookableDates, bookingFee, validateBooking } from '../lib/dineout';
import { dayKey } from '../lib/pass';
import { FoodImage } from '../components/FoodImage';
import { Button, Card, Pill, SectionTitle } from '../components/ui';
import { useToast } from '../components/Toast';

/** Dineout is for students, so the booking-fee waiver applies to every booking in this build. */
const IS_STUDENT = true;

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={`min-h-[44px] rounded-full border px-4 text-sm font-bold ${on ? 'border-brand bg-brand-soft text-brand-dark' : 'border-black/10 bg-white hover:border-brand'}`}
    >
      {children}
    </button>
  );
}

function BookingPanel({ cafe, now }: { cafe: Cafe; now: Date }) {
  const addBooking = useStore((s) => s.addBooking);
  const toast = useToast();
  const dates = bookableDates(now);
  const [dateKey, setDateKey] = useState(dates[0].key);
  const slots = availableSlots(cafe, dateKey, now);
  const [time, setTime] = useState<string | null>(null);
  const [guests, setGuests] = useState(2);
  const [deal, setDeal] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const fee = bookingFee(IS_STUDENT);

  const confirm = () => {
    const chosen = time ?? '';
    const check = validateBooking({ cafe, dateKey, time: chosen, guests, deal }, now);
    if (!check.ok) { setError(check.reason); setDone(null); return; }
    const b = addBooking({ cafeId: cafe.id, cafeName: cafe.name, dateKey, time: chosen, guests, deal, fee });
    toast(`Table booked at ${cafe.name}, ${chosen}`);
    setError('');
    setDone(`Booked ${cafe.name} for ${guests} at ${chosen}. Reference ${b.id}. See it in Orders.`);
    setTime(null);
    setDeal(null);
  };

  return (
    <div className="mt-4 space-y-4 border-t border-black/5 pt-4">
      <div>
        <p className="mb-2 text-sm font-bold">Date</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Booking date">
          {dates.map((d) => (
            <Choice key={d.key} on={dateKey === d.key} onClick={() => { setDateKey(d.key); setTime(null); }}>{d.label}</Choice>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-bold">Time</p>
        {slots.length === 0 ? (
          <p className="text-sm text-ink-muted">No slots left on this day. Pick another date.</p>
        ) : (
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Booking time">
            {slots.map((s) => <Choice key={s} on={time === s} onClick={() => setTime(s)}>{s}</Choice>)}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <p className="text-sm font-bold">Guests</p>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Remove one guest" disabled={guests <= 1} onClick={() => setGuests((g) => Math.max(1, g - 1))} className="grid h-11 w-11 place-items-center rounded-full border border-black/10 bg-white font-black disabled:opacity-40">−</button>
          <span className="w-8 text-center font-bold tabular-nums" aria-live="polite">{guests}</span>
          <button type="button" aria-label="Add one guest" disabled={guests >= MAX_GUESTS} onClick={() => setGuests((g) => Math.min(MAX_GUESTS, g + 1))} className="grid h-11 w-11 place-items-center rounded-full border border-black/10 bg-white font-black disabled:opacity-40">+</button>
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-bold">Pre-book deal (optional)</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Pre-book deal">
          <Choice on={deal === null} onClick={() => setDeal(null)}>No deal</Choice>
          {cafe.deals.map((d) => <Choice key={d} on={deal === d} onClick={() => setDeal(d)}>{d}</Choice>)}
        </div>
        <p className="mt-2 text-xs text-ink-muted">The café confirms any deal when it holds your table.</p>
      </div>
      <div className="rounded-xl bg-black/[0.03] p-4 text-sm">
        <div className="flex justify-between"><span>Booking fee</span><span className="tabular-nums"><s>{inr(BOOKING_FEE)}</s></span></div>
        <div className="flex justify-between font-bold"><span>Student waiver</span><span className="tabular-nums">{inr(fee)} to pay</span></div>
      </div>
      {error && <p role="alert" className="text-sm font-bold text-late">{error}</p>}
      {done && <p role="status" className="rounded-xl bg-brand-soft px-4 py-3 text-sm font-bold text-brand-dark">{done}</p>}
      <Button onClick={confirm} disabled={!time}>Confirm table booking</Button>
    </div>
  );
}

export default function Dineout() {
  const campusId = useStore((s) => s.campusId);
  const campus = getCampus(campusId) ?? CAMPUSES[0];
  const [openId, setOpenId] = useState<string | null>(null);
  const now = new Date();
  const today = dayKey(now);

  // Cafés on the selected campus first, then the rest, each group by rating.
  const cafes = useMemo(
    () => [...CAFES].sort((a, b) => (a.campusId === campusId ? 0 : 1) - (b.campusId === campusId ? 0 : 1) || b.rating - a.rating),
    [campusId],
  );

  return (
    <div className="space-y-6">
      <SectionTitle
        title="Dineout"
        page
        sub={`Book a table at fictional campus cafés. Booking fee ${inr(BOOKING_FEE)}, waived for students. Bookings show in Orders. Today is ${today}.`}
      />
      <p className="text-sm text-ink-muted">Cafés near {campus.name} are listed first.</p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {cafes.map((c) => {
          const open = openId === c.id;
          return (
            <Card key={c.id} className="overflow-hidden">
              <FoodImage src={imageUrl('cafes', c.id)} alt={c.name} colors={c.colors} className="h-40 w-full" />
              <div className="space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-lg font-black">{c.name}</h2>
                    <p className="text-sm text-ink-muted">{c.cuisine}</p>
                  </div>
                  <Pill tone="ok">★ {c.rating.toFixed(1)}</Pill>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Pill>Cost for two {inr(c.costForTwo)}</Pill>
                  {c.campusId === campusId && <Pill tone="brand">Near {campus.name}</Pill>}
                </div>
                <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
                  {c.deals.map((d) => <li key={d}>{d}</li>)}
                </ul>
                <Button variant="outline" aria-expanded={open} onClick={() => setOpenId(open ? null : c.id)}>
                  {open ? 'Close booking' : 'Book a table'}
                </Button>
                {open && <BookingPanel cafe={c} now={now} />}
              </div>
            </Card>
          );
        })}
      </div>
      <p className="text-sm text-ink-muted">Need a table already booked? <Link className="font-bold text-brand-dark" to="/orders">See your bookings in Orders</Link>.</p>
    </div>
  );
}
