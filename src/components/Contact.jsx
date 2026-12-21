import { useState } from 'react';
import { profile } from '../data/portfolio';
import { sendMessage } from '../lib/data';
import { SectionHead } from './Chrome';

function ContactForm() {
  const [form, setForm] = useState({ name: '', email: '', message: '', website: '' });
  const [state, setState] = useState('idle'); // idle | sending | sent | error | offline

  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    if (form.website) return setState('sent'); // honeypot: bots fill hidden fields
    setState('sending');
    try {
      await sendMessage(form);
      setState('sent');
      setForm({ name: '', email: '', message: '', website: '' });
    } catch (err) {
      setState(err.message === 'NO_FIREBASE' ? 'offline' : 'error');
    }
  }

  const mailto = `mailto:${profile.email}?subject=${encodeURIComponent('Hello from your portfolio')}&body=${encodeURIComponent(form.message)}`;

  if (state === 'sent') {
    return (
      <div className="bg-ink p-10 text-cream">
        <div className="mb-3 font-display text-[32px]">Message sent ✦</div>
        <p className="text-[11px] leading-[1.9] text-cream/60">Thank you — I'll get back to you soon.</p>
        <button className="btn-rust mt-6" onClick={() => setState('idle')}>Send another</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6 border-2 border-ink bg-paper p-8 md:p-10" noValidate={false}>
      <div className="font-display text-[32px] leading-none">Send a message</div>
      <label className="flex flex-col gap-1">
        <span className="eyebrow">Name</span>
        <input className="field" required maxLength={100} value={form.name} onChange={update('name')} autoComplete="name" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="eyebrow">Email</span>
        <input className="field" type="email" required maxLength={200} value={form.email} onChange={update('email')} autoComplete="email" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="eyebrow">Message</span>
        <textarea className="field" required maxLength={5000} value={form.message} onChange={update('message')} />
      </label>
      {/* honeypot — hidden from people */}
      <input type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={update('website')} className="hidden" aria-hidden />
      <div className="flex flex-wrap items-center gap-4">
        <button className="btn-ink" disabled={state === 'sending'}>
          {state === 'sending' ? 'Sending…' : 'Send Message →'}
        </button>
        {state === 'error' && <span className="text-[11px] text-rust">Couldn't send — please email me directly.</span>}
        {state === 'offline' && (
          <a className="text-[11px] text-rust underline" href={mailto}>
            Form isn't connected yet — click to email instead
          </a>
        )}
      </div>
    </form>
  );
}

export default function Contact() {
  const rows = [
    ['GitHub', profile.githubLabel, profile.github],
    ['Email', profile.email, `mailto:${profile.email}`],
    ['Phone', profile.phone, profile.phoneHref],
    ['Location', profile.location],
    ['Availability', profile.availability],
  ];
  return (
    <section className="section" id="contact">
      <SectionHead num="05" label="Contact" title="Get In Touch" />
      <div className="grid items-start gap-16 lg:grid-cols-2">
        <div className="reveal">
          <h3 className="display mb-10" style={{ fontSize: 'clamp(56px,7vw,104px)', letterSpacing: '-2px', lineHeight: 0.85 }}>
            Let's
            <br />
            Build
            <br />
            <span className="text-transparent" style={{ WebkitTextStroke: '2px var(--color-ink)' }}>Something</span>
            <br />
            Real.
          </h3>
          <div className="flex flex-col">
            {rows.map(([label, val, href]) => (
              <div key={label} className="flex items-center justify-between gap-4 border-b border-[var(--rule)] py-5 first:border-t">
                <span className="eyebrow text-[9px]">{label}</span>
                {href ? (
                  <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="text-right text-[12px] transition hover:text-rust">
                    {val}
                  </a>
                ) : (
                  <span className="text-right text-[12px]">{val}</span>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="reveal flex flex-col gap-6">
          <div className="bg-ink p-8 text-cream md:p-10">
            <div className="mb-4 font-display text-[32px] tracking-[1px]">Available for Hire</div>
            <p className="mb-7 text-[11px] leading-[1.9] text-cream/60">{profile.hireText}</p>
            <div className="flex flex-wrap gap-2">
              {profile.hireTags.map((t) => (
                <span key={t} className="border border-cream/20 px-3 py-1.5 text-[9px] uppercase tracking-[0.15em] text-cream/70">{t}</span>
              ))}
            </div>
          </div>
          <ContactForm />
        </div>
      </div>
    </section>
  );
}
