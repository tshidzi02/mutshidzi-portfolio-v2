import { profile, ticker, coursework } from '../data/portfolio';

export function Hero({ projects }) {
  const built = projects.filter((p) => p.status !== 'in-progress').length;
  const live = projects.filter((p) => p.status === 'live').length;

  const stats = [
    [built, '+', 'Projects Built'],
    [live, '', 'Live Sites'],
    [coursework.length, '', 'CS & Maths Modules'],
    ['∞', '', 'Problems Left'],
  ];

  return (
    <section id="top" className="relative grid min-h-screen grid-rows-[auto_1fr_auto] overflow-hidden rule-b px-6 pb-12 pt-[110px] md:px-12 md:pt-[120px]">
      <div
        aria-hidden
        className="pointer-events-none absolute left-[-20px] top-1/2 -translate-y-1/2 whitespace-nowrap font-display leading-none text-transparent"
        style={{ fontSize: 'clamp(140px,22vw,320px)', WebkitTextStroke: '1px rgba(10,10,8,0.06)', letterSpacing: '-5px' }}
      >
        DEVELOPER
      </div>

      <div className="relative z-[1] mb-10 flex items-start justify-between">
        <div className="eyebrow flex items-center gap-2">
          <span className="spin text-[12px] text-rust">◉</span> {profile.location}
        </div>
        <div className="eyebrow">Portfolio {new Date().getFullYear()}</div>
      </div>

      <div className="relative z-[1] grid items-end gap-10 lg:grid-cols-[1fr_auto]">
        <h1 className="reveal display" style={{ fontSize: 'clamp(64px,10vw,148px)', letterSpacing: '-2px', lineHeight: 0.88 }}>
          <span className="block">{profile.firstName}</span>
          <span className="block text-transparent" style={{ WebkitTextStroke: '2px var(--color-ink)' }}>
            {profile.lastName}
          </span>
        </h1>
        <div className="reveal flex max-w-full flex-col gap-6 pb-2 lg:max-w-[280px]">
          <p className="font-serif text-[18px] italic leading-snug">{profile.role}</p>
          <p className="text-[11px] leading-[1.8] text-mid">{profile.intro}</p>
          <div className="flex flex-wrap gap-3 border-t border-[var(--rule)] pt-3">
            <a href="#work" className="btn-ink">View Work</a>
            <a href={profile.github} className="btn-line" target="_blank" rel="noreferrer">GitHub ↗</a>
            {profile.cvUrl && (
              <a href={profile.cvUrl} className="btn-line" target="_blank" rel="noreferrer">CV ↓</a>
            )}
          </div>
        </div>
      </div>

      <div className="reveal relative z-[1] mt-10 flex items-center justify-between border-t border-[var(--rule)] pt-10">
        <div className="grid grid-cols-2 gap-x-12 gap-y-6 sm:flex">
          {stats.map(([n, suffix, label]) => (
            <div key={label}>
              <div className="font-display text-[44px] leading-none tracking-[-1px]">
                {n}
                <span className="text-rust">{suffix}</span>
              </div>
              <div className="mt-1 text-[9px] uppercase tracking-[0.18em] text-mid">{label}</div>
            </div>
          ))}
        </div>
        <div className="eyebrow hidden items-center gap-3 md:flex">
          Scroll to explore <span className="block h-px w-10 bg-mid" />
        </div>
      </div>
    </section>
  );
}

export function Ticker() {
  const items = [...ticker, ...ticker];
  return (
    <div className="ticker overflow-hidden rule-b bg-ink py-3" aria-label="Technologies">
      <div className="ticker-track">
        {items.map((t, i) => (
          <span key={i} className="flex items-center whitespace-nowrap font-display text-[15px] tracking-[4px] text-cream">
            <span className="px-7">{t}</span>
            <span className="text-rust">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}
