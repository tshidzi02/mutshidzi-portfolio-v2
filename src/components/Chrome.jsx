import { useEffect, useRef, useState } from 'react';
import { profile } from '../data/portfolio';

/** Fades in every .reveal element as it scrolls into view. Re-runs when deps change. */
export function useReveal(deps = []) {
  useEffect(() => {
    const els = document.querySelectorAll('.reveal:not(.show)');
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('show'));
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e, i) => {
          if (e.isIntersecting) {
            setTimeout(() => e.target.classList.add('show'), i * 60);
            obs.unobserve(e.target);
          }
        });
      },
      { threshold: 0.06, rootMargin: '0px 0px -32px 0px' }
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export function Cursor() {
  const dot = useRef(null);
  const ring = useRef(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || calm) return;
    setEnabled(true);
    document.body.classList.add('has-cursor');

    const move = (e) => {
      dot.current?.classList.add('on');
      ring.current?.classList.add('on');
      if (dot.current) dot.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
      setTimeout(() => {
        if (ring.current) ring.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
      }, 70);
    };
    const over = (e) => {
      const big = !!e.target.closest('a, button, input, textarea, select');
      dot.current?.classList.toggle('big', big);
      ring.current?.classList.toggle('big', big);
    };
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseover', over);
    return () => {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseover', over);
      document.body.classList.remove('has-cursor');
    };
  }, []);

  if (!enabled) return null;
  return (
    <>
      <div className="cursor" ref={dot} />
      <div className="cursor-ring" ref={ring} />
    </>
  );
}

const links = [
  ['#work', 'Work'],
  ['#coursework', 'Coursework'],
  ['#skills', 'Skills'],
  ['#journey', 'Experience'],
  ['#contact', 'Contact'],
];

export function Nav() {
  const [open, setOpen] = useState(false);
  return (
    <nav className="fixed inset-x-0 top-0 z-[200] bg-cream rule-b">
      <div className="flex items-center justify-between px-6 py-4 md:px-12">
        <a href="#top" className="font-display text-[22px] tracking-[3px] no-underline">
          M<span className="text-rust">.</span>Madzivhandila
        </a>
        <ul className="hidden gap-8 lg:flex">
          {links.map(([href, label]) => (
            <li key={href}>
              <a href={href} className="border-b border-transparent pb-0.5 text-[10px] uppercase tracking-[0.2em] text-mid transition hover:border-rust hover:text-ink">
                {label}
              </a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-3">
          {profile.openToWork && (
            <a href="#contact" className="hidden bg-rust px-3.5 py-1.5 sm:inline-block text-[9px] uppercase tracking-[0.15em] text-cream">
              Open to Work
            </a>
          )}
          <button
            className="border border-ink px-3 py-1.5 text-[10px] uppercase tracking-[0.15em] lg:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label="Menu"
          >
            {open ? 'Close' : 'Menu'}
          </button>
        </div>
      </div>
      {open && (
        <ul className="flex flex-col border-t border-[var(--rule)] px-6 pb-4 lg:hidden">
          {links.map(([href, label]) => (
            <li key={href}>
              <a href={href} onClick={() => setOpen(false)} className="block border-b border-[var(--rule)] py-3 text-[11px] uppercase tracking-[0.2em]">
                {label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}

export function SectionHead({ num, label, title }) {
  return (
    <div className="section-head reveal">
      <span className="section-num">
        {num} — {label}
      </span>
      <div className="section-line" />
      <h2 className="section-title">{title}</h2>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="flex flex-col items-center justify-between gap-2 px-6 py-6 text-center text-[10px] uppercase tracking-[0.12em] text-mid md:flex-row md:px-12 md:text-left">
      <span>
        {profile.firstName} {profile.lastName} — Developer &amp; Co-Founder · {new Date().getFullYear()}
      </span>
      <span>Built with React, Vite &amp; Firebase · {profile.location}</span>
    </footer>
  );
}
