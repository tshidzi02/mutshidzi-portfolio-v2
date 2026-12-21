import { coursework, skills, experience, education } from '../data/portfolio';
import { SectionHead } from './Chrome';

export function Coursework() {
  return (
    <section className="section bg-paper" id="coursework">
      <SectionHead num="02" label="Academic" title="UNISA Coursework" />
      <p className="reveal mb-10 max-w-2xl font-serif text-[15px] italic leading-relaxed text-mid">
        Computer science and mathematics modules alongside building real products — here is what I implemented and solved in each.
      </p>
      <div className="grid gap-px border border-[var(--rule)] bg-[var(--rule)] sm:grid-cols-2 xl:grid-cols-4">
        {coursework.map((m) => (
          <div key={m.code} className="reveal flex flex-col bg-paper p-6 transition hover:bg-cream2">
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <span className="font-display text-[30px] leading-none text-rust">{m.code}</span>
              <span className="tag">{m.lang}</span>
            </div>
            <h3 className="mb-4 font-serif text-[13px] italic">{m.name}</h3>
            <ul className="dash-list">
              {m.work.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Skills() {
  return (
    <section className="section" id="skills">
      <SectionHead num="03" label="Skills" title="Toolkit" />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4">
        {skills.map((col, ci) => (
          <div key={col.title} className={`reveal border-[var(--rule)] p-6 md:p-8 ${ci < skills.length - 1 ? 'border-b lg:border-b-0 lg:border-r' : ''}`}>
            <h3 className="mb-5 border-b-2 border-ink pb-4 font-display text-[18px] tracking-[2px]">{col.title}</h3>
            <ul className="flex flex-col">
              {col.items.map((s) => (
                <li key={s} className="flex items-center justify-between border-b border-[var(--rule)] py-2.5 text-[11px] text-mid last:border-b-0">
                  {s}
                  <span className="h-1.5 w-1.5 rounded-full bg-rust" />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function Timeline({ heading, items }) {
  return (
    <div className="reveal">
      <h3 className="mb-6 font-display text-[28px] tracking-[1px]">{heading}</h3>
      <div className="flex flex-col">
        {items.map((it) => (
          <div key={it.title + it.org} className="grid grid-cols-[1fr_auto] gap-x-4 border-t border-[var(--rule)] py-5 last:border-b">
            <div>
              <div className="font-display text-[22px] leading-tight">{it.title}</div>
              <div className="font-serif text-[13px] italic text-mid">{it.org}</div>
            </div>
            <div className="eyebrow pt-1 text-right">{it.period}</div>
            {it.points && (
              <ul className="dash-list col-span-2 mt-3">
                {it.points.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            )}
            {it.note && <p className="col-span-2 mt-2 text-[11.5px] leading-relaxed text-mid">{it.note}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Journey() {
  return (
    <section className="section" id="journey">
      <SectionHead num="04" label="Journey" title="Experience & Education" />
      <div className="grid gap-16 lg:grid-cols-2">
        <Timeline heading="Experience" items={experience} />
        <Timeline heading="Education" items={education} />
      </div>
    </section>
  );
}
