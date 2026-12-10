import { Link } from 'react-router-dom';
import { RESTAURANTS, RULES } from '../data/repository';
import { formatClock, groupDiscount, inr, rankRestaurants } from '../lib/logic';
import RestaurantCard from '../components/RestaurantCard';
import { Button, Card, SectionTitle } from '../components/ui';

export default function Home() {
  const hour = new Date().getHours();
  const lateEvening = hour >= 19 || hour < 2;
  // Example basket: three students, ₹600 combined subtotal. Saving is computed, not promised.
  const exampleSubtotal = 600;
  const saving = groupDiscount(exampleSubtotal, 3);
  const picks = rankRestaurants(RESTAURANTS.filter((r) => r.campusPick), 'top').slice(0, 6);

  return (
    <div className="space-y-10">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand to-brand-dark p-6 text-white shadow-lg sm:p-10">
        <p className="text-sm font-bold uppercase tracking-wider text-white/80">Lakeview Campus</p>
        <h1 className="mt-2 max-w-2xl text-3xl font-black leading-tight sm:text-5xl">Order dinner together. Know when it arrives.</h1>
        <p className="mt-3 max-w-xl text-white/90">Hostel group orders close at {formatClock(RULES.cutoffHour, RULES.cutoffMinute)}, arrive in a set window, and pay credit automatically if we miss it.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/group" className="inline-flex min-h-[44px] items-center rounded-xl bg-white px-5 font-extrabold text-brand-dark hover:bg-brand-soft">Start a hostel group order</Link>
          <Link to="/discover" className="inline-flex min-h-[44px] items-center rounded-xl border-2 border-white/80 px-5 font-bold text-white hover:bg-white/10">Browse restaurants</Link>
        </div>
      </section>

      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-brand-dark">{lateEvening ? 'Late evening' : 'Cook or order?'}</p>
          <h2 className="mt-1 text-lg font-extrabold">Three of you, one order: about {inr(saving)} saved each dinner.</h2>
          <p className="mt-1 text-sm text-ink-muted">Example: ₹{exampleSubtotal} across three people gets a {Math.round((saving / exampleSubtotal) * 100)}% group discount. Exam weeks are when cooking costs the most time.</p>
        </div>
        <Link to="/group"><Button variant="outline">Plan a group order</Button></Link>
      </Card>

      <section>
        <SectionTitle title="Campus Picks" sub="Up to six restaurants, ranked by rating first. Each card shows why it ranks where it does." action={<Link to="/discover" className="text-sm font-bold text-brand-dark">See all</Link>} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {picks.map((r) => <RestaurantCard key={r.id} r={r} />)}
        </div>
      </section>
    </div>
  );
}
