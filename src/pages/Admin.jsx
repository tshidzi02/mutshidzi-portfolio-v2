import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getFirebase, getAuthTools, ADMIN_EMAIL } from '../lib/firebase';
import { projects as bundledProjects, categories } from '../data/portfolio';
import { newCode, prettyCode } from '../lib/access';

// ── helpers to turn form text <-> project fields ──
const toForm = (p) => ({
  id: p.id || '',
  title: p.title || '',
  subtitle: p.subtitle || '',
  status: p.status || 'built',
  featured: !!p.featured,
  hasDemo: !!p.hasDemo,
  visible: p.visible !== false,
  categories: (p.categories || []).join(', '),
  tags: (p.tags || []).join(', '),
  points: (p.points || []).join('\n'),
  links: (p.links || []).map((l) => `${l.label} | ${l.url}`).join('\n'),
  order: p.order ?? 999,
});
const fromForm = (f) => ({
  title: f.title.trim(),
  subtitle: f.subtitle.trim(),
  status: f.status,
  featured: f.featured,
  hasDemo: f.hasDemo,
  visible: f.visible,
  categories: f.categories.split(',').map((s) => s.trim()).filter(Boolean),
  tags: f.tags.split(',').map((s) => s.trim()).filter(Boolean),
  points: f.points.split('\n').map((s) => s.trim()).filter(Boolean),
  links: f.links
    .split('\n')
    .map((line) => line.split('|').map((s) => s.trim()))
    .filter(([label, url]) => label && url)
    .map(([label, url]) => ({ label, url })),
  order: Number(f.order) || 0,
});
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `project-${Date.now()}`;

function Messages({ db, fs }) {
  const [msgs, setMsgs] = useState(null);

  useEffect(() => {
    const q = fs.query(fs.collection(db, 'messages'), fs.orderBy('createdAt', 'desc'));
    return fs.onSnapshot(q, (snap) => setMsgs(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => alert(e.message));
  }, [db, fs]);

  if (!msgs) return <p className="eyebrow">Loading messages…</p>;
  if (!msgs.length) return <p className="text-mid">No messages yet. When someone uses the contact form, it lands here.</p>;

  return (
    <div className="flex flex-col gap-3">
      {msgs.map((m) => (
        <div key={m.id} className={`border p-5 ${m.read ? 'border-[var(--rule)] bg-paper' : 'border-rust bg-white'}`}>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <b>{m.name}</b> · <a className="text-rust underline" href={`mailto:${m.email}?subject=Re: your message`}>{m.email}</a>
            </div>
            <span className="eyebrow">{m.createdAt?.toDate ? m.createdAt.toDate().toLocaleString() : ''}</span>
          </div>
          <p className="mb-4 whitespace-pre-wrap text-[12px]">{m.message}</p>
          <div className="flex gap-2">
            <button className="btn-line !px-3 !py-1.5" onClick={() => fs.updateDoc(fs.doc(db, 'messages', m.id), { read: !m.read })}>
              Mark {m.read ? 'unread' : 'read'}
            </button>
            <button
              className="btn-line !px-3 !py-1.5"
              onClick={() => confirm('Delete this message permanently?') && fs.deleteDoc(fs.doc(db, 'messages', m.id))}
            >
              Delete
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function ProjectEditor({ initial, onSave, onCancel, onDelete }) {
  const [f, setF] = useState(initial);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const field = (k, label, props = {}) => (
    <label className="flex flex-col gap-1">
      <span className="eyebrow">{label}</span>
      {props.rows ? <textarea className="ainput" value={f[k]} onChange={set(k)} {...props} /> : <input className="ainput" value={f[k]} onChange={set(k)} {...props} />}
    </label>
  );
  return (
    <div className="grid gap-3 border-2 border-ink bg-white p-5 md:grid-cols-2">
      {field('title', 'Title')}
      {field('subtitle', 'Subtitle')}
      <label className="flex flex-col gap-1">
        <span className="eyebrow">Status</span>
        <select className="ainput" value={f.status} onChange={set('status')}>
          <option value="live">Live</option>
          <option value="built">Built</option>
          <option value="in-progress">In progress</option>
          <option value="academic">Study project</option>
        </select>
      </label>
      {field('order', 'Order (lower = higher up)', { type: 'number' })}
      {field('categories', `Categories (${categories.filter((c) => c.key !== 'all').map((c) => c.key).join(', ')})`)}
      {field('tags', 'Tags (comma separated)')}
      <div className="md:col-span-2">{field('points', 'Bullet points (one per line)', { rows: 6 })}</div>
      <div className="md:col-span-2">{field('links', 'Links (one per line:  Label | https://url)', { rows: 3 })}</div>
      <div className="flex gap-6 md:col-span-2">
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.featured} onChange={set('featured')} /> Featured</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.visible} onChange={set('visible')} /> Visible on site</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.hasDemo} onChange={set('hasDemo')} /> Needs a demo login</label>
      </div>
      <div className="flex flex-wrap gap-2 md:col-span-2">
        <button className="btn-ink" onClick={() => onSave(f)}>Save</button>
        <button className="btn-line" onClick={onCancel}>Cancel</button>
        {onDelete && <button className="btn-line ml-auto" onClick={onDelete}>Delete project</button>}
      </div>
    </div>
  );
}

function Projects({ db, fs }) {
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null); // id | 'new' | null
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const q = fs.query(fs.collection(db, 'projects'), fs.orderBy('order'));
    return fs.onSnapshot(q, (snap) => setList(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => alert(e.message));
  }, [db, fs]);

  const seed = useCallback(async () => {
    if (list?.length && !confirm('This replaces every project in Firestore with the ones in src/data/portfolio.js. Continue?')) return;
    setBusy(true);
    const batch = fs.writeBatch(db);
    list?.forEach((p) => batch.delete(fs.doc(db, 'projects', p.id)));
    bundledProjects.forEach((p, i) => {
      const { id, ...rest } = p;
      batch.set(fs.doc(db, 'projects', id), { ...rest, order: i * 10, visible: true });
    });
    await batch.commit();
    setBusy(false);
  }, [db, fs, list]);

  const save = async (f, id) => {
    const data = fromForm(f);
    if (!data.title) return alert('Title is required');
    await fs.setDoc(fs.doc(db, 'projects', id || slug(data.title)), data);
    setEditing(null);
  };

  const move = async (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    // renumber everything so orders never clash
    const batch = fs.writeBatch(db);
    next.forEach((p, idx) => {
      if (p.order !== idx * 10) batch.update(fs.doc(db, 'projects', p.id), { order: idx * 10 });
    });
    await batch.commit();
  };

  if (!list) return <p className="eyebrow">Loading projects…</p>;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-ink" onClick={() => setEditing('new')}>+ Add project</button>
        <button className="btn-line" onClick={seed} disabled={busy}>
          {busy ? 'Working…' : list.length ? 'Reset from file' : 'Seed from file'}
        </button>
        <span className="text-[11px] text-mid">
          {list.length
            ? `${list.length} projects live in Firestore — edits show on the site instantly.`
            : 'Firestore is empty, so the site is showing the projects from src/data/portfolio.js. Press "Seed from file" to manage them here.'}
        </span>
      </div>

      {editing === 'new' && <ProjectEditor initial={toForm({ order: (list.at(-1)?.order ?? 0) + 10 })} onSave={(f) => save(f)} onCancel={() => setEditing(null)} />}

      {list.map((p, i) =>
        editing === p.id ? (
          <ProjectEditor
            key={p.id}
            initial={toForm(p)}
            onSave={(f) => save(f, p.id)}
            onCancel={() => setEditing(null)}
            onDelete={() => confirm(`Delete "${p.title}"?`) && fs.deleteDoc(fs.doc(db, 'projects', p.id)).then(() => setEditing(null))}
          />
        ) : (
          <div key={p.id} className={`flex items-center gap-3 border border-[var(--rule)] bg-paper p-3 ${p.visible === false ? 'opacity-50' : ''}`}>
            <div className="flex flex-col">
              <button aria-label="Move up" className="px-2 text-[11px]" onClick={() => move(i, -1)}>▲</button>
              <button aria-label="Move down" className="px-2 text-[11px]" onClick={() => move(i, 1)}>▼</button>
            </div>
            <div className="flex-1">
              <div className="font-display text-[22px] leading-none">{p.title}</div>
              <div className="text-[11px] text-mid">
                {p.status}{p.featured ? ' · featured' : ''}{p.visible === false ? ' · hidden' : ''}
              </div>
            </div>
            <button className="btn-line !px-3 !py-1.5" onClick={() => setEditing(p.id)}>Edit</button>
          </div>
        )
      )}
    </div>
  );
}


const EMPTY_CRED = { projectId: '', demoUrl: '', loginUrl: '', username: '', password: '', note: '' };

function AccessAdmin({ db, fs }) {
  const [creds, setCreds] = useState(null);
  const [codes, setCodes] = useState([]);
  const [label, setLabel] = useState('');
  const [msg, setMsg] = useState('');
  const projectOptions = bundledProjects.map((p) => ({ id: p.id, title: p.title }));

  useEffect(() => {
    fs.getDoc(fs.doc(db, 'private', 'demo')).then((snap) => setCreds(snap.exists() ? snap.data().credentials || [] : []));
    return fs.onSnapshot(fs.collection(db, 'access'), (snap) =>
      setCodes(snap.docs.map((d) => ({ code: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)))
    );
  }, [db, fs]);

  const clean = (list) => list.filter((c) => c.projectId && (c.demoUrl || c.loginUrl || c.username || c.password || c.note));

  async function saveCreds() {
    const list = clean(creds);
    await fs.setDoc(fs.doc(db, 'private', 'demo'), { credentials: list });
    // copy the logins into every code so people with a code see the new ones
    const batch = fs.writeBatch(db);
    codes.forEach((c) => batch.update(fs.doc(db, 'access', c.code), { credentials: list }));
    await batch.commit();
    setMsg(`Saved. ${codes.length} code(s) updated.`);
    setTimeout(() => setMsg(''), 3000);
  }

  async function createCode() {
    const code = newCode();
    await fs.setDoc(fs.doc(db, 'access', code), {
      label: label.trim(),
      active: true,
      createdAt: fs.serverTimestamp(),
      credentials: clean(creds || []),
    });
    setLabel('');
  }

  const link = (code) => `${window.location.origin}/?code=${prettyCode(code)}`;
  const setRow = (i, k, v) => setCreds((list) => list.map((c, j) => (j === i ? { ...c, [k]: v } : c)));

  if (!creds) return <p className="eyebrow">Loading…</p>;

  return (
    <div className="flex flex-col gap-10">
      <section>
        <h2 className="mb-1 font-display text-[28px]">1. Demo logins</h2>
        <p className="mb-4 text-[11px] text-mid">
          Make a separate demo account in each app that has a sign-in (never your real account), then put its details here.
          Only people with an access code can see these.
        </p>
        <div className="flex flex-col gap-3">
          {creds.map((c, i) => (
            <div key={i} className="grid gap-2 border border-[var(--rule)] bg-white p-4 md:grid-cols-2">
              <select className="ainput" value={c.projectId} onChange={(e) => setRow(i, 'projectId', e.target.value)}>
                <option value="">Choose project…</option>
                {projectOptions.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
              <input className="ainput md:col-span-2" placeholder="One-click demo link (signs straight in), e.g. https://frontendjobs.co.za/demo?code=…" value={c.demoUrl || ''} onChange={(e) => setRow(i, 'demoUrl', e.target.value)} />
              <input className="ainput" placeholder="…or a sign-in page URL" value={c.loginUrl || ''} onChange={(e) => setRow(i, 'loginUrl', e.target.value)} />
              <input className="ainput" placeholder="Username / email" value={c.username} onChange={(e) => setRow(i, 'username', e.target.value)} />
              <input className="ainput" placeholder="Password or code" value={c.password} onChange={(e) => setRow(i, 'password', e.target.value)} />
              <input className="ainput md:col-span-2" placeholder="Note (e.g. 'Click Sign in, then Demo project')" value={c.note} onChange={(e) => setRow(i, 'note', e.target.value)} />
              <button className="btn-line !px-3 !py-1.5 justify-self-start" onClick={() => setCreds((l) => l.filter((_, j) => j !== i))}>Remove</button>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button className="btn-line" onClick={() => setCreds((l) => [...l, { ...EMPTY_CRED }])}>+ Add login</button>
          <button className="btn-ink" onClick={saveCreds}>Save logins</button>
          {msg && <span className="text-[11px] text-sage">{msg}</span>}
        </div>
      </section>

      <section>
        <h2 className="mb-1 font-display text-[28px]">2. Access codes</h2>
        <p className="mb-4 text-[11px] text-mid">
          Make one code per company or recruiter, so you can switch off a single code without affecting the others.
          Send them the link, or the code to type in.
        </p>
        <div className="mb-4 flex flex-wrap gap-3">
          <input className="ainput max-w-xs" placeholder="Who is it for? e.g. Acme recruiter" value={label} onChange={(e) => setLabel(e.target.value)} />
          <button className="btn-ink" onClick={createCode}>Create code</button>
        </div>
        <div className="flex flex-col gap-2">
          {codes.map((c) => (
            <div key={c.code} className={`flex flex-wrap items-center gap-3 border border-[var(--rule)] bg-paper p-3 ${c.active ? '' : 'opacity-50'}`}>
              <code className="font-bold tracking-[0.15em]">{prettyCode(c.code)}</code>
              <span className="flex-1 text-[11px] text-mid">{c.label || '(no label)'}{c.active ? '' : ' · switched off'}</span>
              <button className="btn-line !px-3 !py-1.5" onClick={() => navigator.clipboard?.writeText(link(c.code))}>Copy link</button>
              <button className="btn-line !px-3 !py-1.5" onClick={() => fs.updateDoc(fs.doc(db, 'access', c.code), { active: !c.active })}>
                {c.active ? 'Switch off' : 'Switch on'}
              </button>
              <button className="btn-line !px-3 !py-1.5" onClick={() => confirm('Delete this code?') && fs.deleteDoc(fs.doc(db, 'access', c.code))}>Delete</button>
            </div>
          ))}
          {!codes.length && <p className="text-[11px] text-mid">No codes yet.</p>}
        </div>
      </section>
    </div>
  );
}

export default function Admin() {
  const [ctx, setCtx] = useState({ state: 'loading' });
  const [tab, setTab] = useState('messages');

  useEffect(() => {
    let unsub = () => {};
    (async () => {
      const [fb, authTools] = await Promise.all([getFirebase(), getAuthTools()]);
      if (!fb || !authTools) return setCtx({ state: 'no-firebase' });
      const fs = await import('firebase/firestore');
      unsub = authTools.onAuthStateChanged(authTools.auth, (user) => setCtx({ state: 'ready', user, fb, fs, authTools }));
    })();
    return () => unsub();
  }, []);

  const shell = (children) => (
    <div className="min-h-screen bg-cream px-6 py-10 md:px-12">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex items-center justify-between rule-b pb-4">
          <h1 className="font-display text-[40px] leading-none">Portfolio Admin</h1>
          <Link to="/" className="btn-line">← Site</Link>
        </div>
        {children}
      </div>
    </div>
  );

  if (ctx.state === 'loading') return shell(<p className="eyebrow">Connecting to Firebase…</p>);
  if (ctx.state === 'no-firebase')
    return shell(<p>Firebase isn't configured yet. Run <code>scripts\setup-firebase.ps1</code> (see README) and restart the dev server.</p>);

  const { user, fb, fs, authTools } = ctx;
  const signIn = () => authTools.signInWithPopup(authTools.auth, new authTools.GoogleAuthProvider()).catch((e) => alert(e.message));
  const signOut = () => authTools.signOut(authTools.auth);

  if (!user) return shell(<button className="btn-ink" onClick={signIn}>Sign in with Google</button>);
  if (user.email?.toLowerCase() !== ADMIN_EMAIL)
    return shell(
      <div className="flex flex-col items-start gap-4">
        <p>Signed in as {user.email}, which isn't the admin account.</p>
        <button className="btn-line" onClick={signOut}>Sign out</button>
      </div>
    );

  return shell(
    <>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {['messages', 'projects', 'access'].map((t) => (
          <button key={t} className={`filter-btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
        <span className="ml-auto text-[11px] text-mid">{user.email}</span>
        <button className="btn-line !px-3 !py-1.5" onClick={signOut}>Sign out</button>
      </div>
      {tab === 'messages' && <Messages db={fb.db} fs={fs} />}
      {tab === 'projects' && <Projects db={fb.db} fs={fs} />}
      {tab === 'access' && <AccessAdmin db={fb.db} fs={fs} />}
    </>
  );
}
