// Proactive suggestions. Pure functions of the time and settings, so they are easy to test.
import { inr, formatClock, groupDiscount } from './logic';

export type Nudge = { key: string; title: string; body: string; href: string; saving: number };

/** "Cook or order?": late evenings and exam weeks, with the group saving on a sample basket. */
export function cookOrOrderNudge(now: Date, examWeek: boolean): Nudge | null {
  const hour = now.getHours();
  const late = hour >= 21 || hour < 2;
  if (!late && !examWeek) return null;
  const saving = groupDiscount(600, 4);
  const day = now.toDateString();
  if (examWeek) {
    return {
      key: `nudge-${day}-exam`,
      title: 'Exam week',
      body: `It's exam week. A group order of four on a ₹600 basket saves ${inr(saving)}. Start one?`,
      href: '/group',
      saving,
    };
  }
  return {
    key: `nudge-${day}-late`,
    title: 'Late night',
    body: `It's ${formatClock(hour, now.getMinutes())}. Cook less, share more: a group of four on a ₹600 basket saves ${inr(saving)}.`,
    href: '/group',
    saving,
  };
}

export function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}
