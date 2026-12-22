import { useMemo, useState } from 'react';
import { categories } from '../data/portfolio';
import { SectionHead, useReveal } from './Chrome';

function CopyButton({ text }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="ml-2 border border-ink px-2 py-0.5 text-[9px] uppercase tracking-[0.15em] transition hover:bg-ink hover:text-cream"
      onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}
    >
      {done ? 'Copied' : 'Copy'}
    </button>
  );
}

function DemoLogins({ list }) {
  return (
    <div className="mt-5 border-2 border-sage bg-paper p-4">
      <div className="mb-2 text-[9px] uppercase tracking-[0.2em] text-sage">Live demo</div>
      {list.map((c, i) => (
        <div key={i} className={`text-[11.5px] leading-relaxed ${i ? 'mt-3 border-t border-[var(--rule)] pt-3' : ''}`}>
          {c.demoUrl && (
            <a href={c.demoUrl} target="_blank" rel="noreferrer"
              className="inline-block bg-sage px-4 py-2 text-[10px] uppercase tracking-[0.2em] text-cream transition hover:bg-rust">
              Open the demo ↗
            </a>
          )}
          {!c.demoUrl && c.loginUrl && (
            <div>
              <span className="text-mid">Sign in at: </span>
              <a href={c.loginUrl} target="_blank" rel="noreferrer" className="break-all underline hover:text-rust">{c.loginUrl}</a>
            </div>
          )}
          {c.username && (
            <div className="mt-1 flex flex-wrap items-center">
              <span className="text-mid">Username:&nbsp;</span><code className="break-all">{c.username}</code><CopyButton text={c.username} />
            </div>
          )}
          {c.password && (
            <div className="mt-1 flex flex-wrap items-center">
              <span className="text-mid">Password:&nbsp;</span><code className="break-all">{c.password}</code><CopyButton text={c.password} />
            </div>
          )}
          {c.note && <p className="mt-1 text-mid">{c.note}</p>}
        </div>
      ))}
    </div>
  );
}

function AccessBar({ access }) {
  const [code, setCode] = useState('');
  if (access.status === 'granted') {
    return (
      <div className="reveal mb-8 flex flex-wrap items-center justify-between gap-3 border-2 border-sage bg-paper px-5 py-4">
        <div className="text-[11.5px]">
          <span className="mr-2 bg-sage px-2 py-1 text-[9px] uppercase tracking-[0.15em] text-cream">Access granted</span>
          {access.label ? `Welcome, ${access.label}. ` : ''}Every project with a live demo now has an "Open the demo" button. It signs you straight in, no account needed.
        </div>
        <button className="btn-line !px-3 !py-1.5" onClick={access.lock}>Hide logins</button>
      </div>
    );
  }
  return (
    <form
      className="reveal mb-8 flex flex-wrap items-end gap-3 border border-[var(--rule)] bg-paper px-5 py-4"
      onSubmit={(e) => { e.preventDefault(); access.unlock(code); }}
    >
      <label className="flex min-w-[220px] flex-1 flex-col gap-1">
        <span className="eyebrow">Have an access code? Unlock the live demos</span>
        <input
          className="field uppercase tracking-[0.2em]"
          placeholder="XXXX-XXXX-XXXX"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <button className="btn-ink" disabled={access.status === 'checking'}>
        {access.status === 'checking' ? 'Checking…' : 'Unlock'}
      </button>
      <p className="w-full text-[11px] text-mid">
        {access.status === 'invalid'
          ? <span className="text-rust">That code isn't valid or has expired. </span>
          : null}
        One code opens a ready-made demo of every app, with no sign-up. <a href="#contact" className="underline hover:text-rust">Ask me for a code</a>.
      </p>
    </form>
  );
}


const STATUS = {
  live: { label: 'Live', cls: 'bg-sage text-cream' },
  built: { label: 'Built', cls: 'bg-ink text-cream' },
  'in-progress': { label: 'In Progress', cls: 'border border-rust text-rust' },
  academic: { label: 'Study Project', cls: 'border border-ink text-ink' },
};
const TAG_TONES = ['', 'sage', '', 'gold'];

function ProjectRow({ p, index, creds, locked }) {
  const status = STATUS[p.status];
  return (
    <article className="project-row reveal">
      <div className="pr-4 pt-8 font-display text-[32px] tracking-[-1px] text-rust-light md:pr-6">
        {String(index + 1).padStart(2, '0')}
      </div>
      <div className="py-8 pr-2 md:pr-10">
        <header className="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h3 className="font-display leading-none tracking-[-0.5px]" style={{ fontSize: 'clamp(26px,3vw,40px)' }}>
            {p.title}
          </h3>
          <span className="font-serif text-[13px] italic text-mid">{p.subtitle}</span>
        </header>
        <div className="mb-4 flex flex-wrap gap-1.5">
          {p.featured && <span className="tag rust">Featured</span>}
          {status && <span className={`px-2.5 py-1 text-[9px] uppercase tracking-[0.15em] ${status.cls}`}>{status.label}</span>}
          {(p.tags || []).map((t, i) => (
            <span key={t} className={`tag ${TAG_TONES[i % TAG_TONES.length]}`}>{t}</span>
          ))}
        </div>
        <ul className="dash-list">
          {(p.points || []).map((pt, i) => (
            <li key={i}>{pt}</li>
          ))}
        </ul>
        {creds?.length > 0 && <DemoLogins list={creds} />}
        {!creds?.length && p.hasDemo && locked && (
          <p className="mt-4 text-[10px] uppercase tracking-[0.15em] text-sage">✦ One-click live demo with an access code</p>
        )}
        {/* links on mobile */}
        {p.links?.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-4 md:hidden">
            {p.links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="border-b border-ink pb-0.5 text-[10px] uppercase tracking-[0.2em]">
                {l.label} ↗
              </a>
            ))}
          </div>
        )}
      </div>
      <div className="hidden flex-col items-center justify-center gap-4 border-l border-[var(--rule)] px-4 py-8 md:flex">
        {p.status === 'live' && p.featured && (
          <div className="font-display text-[11px] tracking-[4px] text-rust opacity-60" style={{ writingMode: 'vertical-rl' }}>
            LIVE PRODUCT
          </div>
        )}
        {(creds || []).filter((c) => c.demoUrl).slice(0, 1).map((c) => (
          <a key="demo" href={c.demoUrl} target="_blank" rel="noreferrer" className="whitespace-nowrap bg-sage px-2 py-1 text-[9px] uppercase tracking-[0.2em] text-cream transition hover:bg-rust">
            Open Demo ↗
          </a>
        ))}
        {p.links?.length ? (
          p.links.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="whitespace-nowrap border-b border-ink pb-0.5 text-[9px] uppercase tracking-[0.2em] transition hover:border-rust hover:text-rust">
              {l.label} ↗
            </a>
          ))
        ) : (
          <span className="text-center text-[9px] uppercase tracking-[0.2em] text-mid">Demo on request</span>
        )}
      </div>
    </article>
  );
}

export default function Work({ projects, access }) {
  const [filter, setFilter] = useState('all');

  const list = useMemo(() => {
    const ordered = [...projects].sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
    if (filter === 'all') return ordered.filter((p) => p.status !== 'in-progress');
    return ordered.filter((p) => (p.categories || []).includes(filter));
  }, [projects, filter]);

  const counts = useMemo(() => {
    const c = { all: projects.filter((p) => p.status !== 'in-progress').length };
    categories.forEach(({ key }) => {
      if (key !== 'all') c[key] = projects.filter((p) => (p.categories || []).includes(key)).length;
    });
    return c;
  }, [projects]);

  useReveal([filter, projects]);

  return (
    <section className="section" id="work">
      <SectionHead num="01" label="Work" title="Selected Projects" />
      {access && <AccessBar access={access} />}
      <div className="reveal mb-8 flex flex-wrap gap-2" role="tablist" aria-label="Filter projects">
        {categories
          .filter(({ key }) => counts[key] > 0)
          .map(({ key, label }) => (
            <button
              key={key}
              role="tab"
              aria-selected={filter === key}
              className={`filter-btn ${filter === key ? 'active' : ''}`}
              onClick={() => setFilter(key)}
            >
              {label} <span className="opacity-60">({counts[key]})</span>
            </button>
          ))}
      </div>
      <div>
        {list.map((p, i) => (
          <ProjectRow key={p.id} p={p} index={i} creds={access?.creds?.[p.id]} locked={access?.status !== 'granted'} />
        ))}
      </div>
    </section>
  );
}
