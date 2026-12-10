/** Zing's face: an orange orb with a big spark and a small twinkling one. Decorative. */
export function ZingAvatar({ size = 40, pulse = false }: { size?: number; pulse?: boolean }) {
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }} aria-hidden="true">
      {pulse && <span className="zing-ring absolute inset-0 rounded-full" />}
      <svg viewBox="0 0 48 48" width={size} height={size} className="relative">
        <defs>
          <radialGradient id="zing-orb" cx="35%" cy="30%" r="85%">
            <stop offset="0" stopColor="#FFC285" />
            <stop offset="0.55" stopColor="#FC8019" />
            <stop offset="1" stopColor="#D9620A" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="23" fill="url(#zing-orb)" />
        <ellipse cx="17" cy="12" rx="9" ry="5" fill="#fff" opacity="0.22" />
        <path d="M24 9 L27.2 20.8 L39 24 L27.2 27.2 L24 39 L20.8 27.2 L9 24 L20.8 20.8 Z" fill="#fff" />
        <path className="zing-twinkle" d="M37 8 L38.2 11.8 L42 13 L38.2 14.2 L37 18 L35.8 14.2 L32 13 L35.8 11.8 Z" fill="#fff" />
      </svg>
    </span>
  );
}

/** Three bouncing dots shown while Zing is working. */
export function ZingTyping() {
  return (
    <div className="flex items-center gap-2" role="status" aria-label="Zing is thinking">
      <ZingAvatar size={28} />
      <span className="flex gap-1 rounded-2xl rounded-bl-sm bg-black/[0.04] px-4 py-3" aria-hidden="true">
        {[0, 1, 2].map((i) => <span key={i} className="zing-dot h-2 w-2 rounded-full bg-brand" style={{ animationDelay: `${i * 0.15}s` }} />)}
      </span>
    </div>
  );
}
