import { useState } from 'react';

// Five buttons. Keyboard users can Tab to each one. Each button announces its value.
export function RatingStars({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label} onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}
          aria-pressed={value === n}
          onMouseEnter={() => setHover(n)}
          onClick={() => onChange(n)}
          className={`grid h-11 w-11 place-items-center text-2xl ${n <= shown ? 'text-brand' : 'text-black/20'}`}
        >
          ★
        </button>
      ))}
      <span className="ml-2 text-sm text-ink-muted">{value ? `You rated ${value}/5` : 'Not rated yet'}</span>
    </div>
  );
}
