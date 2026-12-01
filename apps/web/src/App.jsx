import { useEffect, useState } from 'react';
import { STATUSES, computeStats, nextId } from 'radar-core';
import { folderStore, githubStore } from './store.js';
import { seal, unseal } from './crypto.js';
import './styles.css';

const today = () => new Date().toISOString().slice(0, 10);
const ls = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } }, del: (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } } };
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('radar', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const kvGet = async (k) => { try { const db = await idb(); return await new Promise((res) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); }); } catch { return null; } };
const kvSet = async (k, v) => { try { const db = await idb(); await new Promise((res) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = res; tx.onerror = res; }); } catch { /* ignore */ } };
const useMedia = (q) => {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const mq = window.matchMedia(q), f = () => setM(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, [q]);
  return m;
};
const counts = (ts) => ({
  done: ts.filter((t) => t.status === 'done').length,
  pending: ts.filter((t) => t.status === 'doing' || t.status === 'blocked').length,
  open: ts.filter((t) => t.status === 'todo').length,
});
const byId = (a, b) => String(a.id).localeCompare(String(b.id));

function Donut({ done, pending, open }) {
  const total = done + pending + open || 1, C = 2 * Math.PI * 60;
  let off = 0;
  return (
    <svg width="170" height="170" viewBox="0 0 170 170" role="img" aria-label={`${done} done, ${pending} pending, ${open} open`}>
      <g transform="rotate(-90 85 85)" fill="none" strokeWidth="26">
        {[[done, '#6fcf9f'], [pending, '#f5c06a'], [open, '#8fb4f5']].map(([n, c], i) => {
          const len = (C * n) / total;
          const el = <circle key={i} cx="85" cy="85" r="60" stroke={c} strokeDasharray={`${len} ${C}`} strokeDashoffset={-off} />;
          off += len;
          return el;
        })}
      </g>
      <text x="85" y="92" textAnchor="middle" fontSize="24" fontWeight="700" fill="#2d2347">{done + pending + open}</text>
    </svg>
  );
}

function TicketForm({ t, targets, onSave, onDelete, onClose }) {
  const [f, setF] = useState(t);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const sel = (k, opts) => <select value={f[k] || ''} onChange={set(k)}>{opts}</select>;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Ticket">
      <form className="card form" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
        <h2>{f.id ? `Edit ${f.id}` : 'New ticket'}</h2>
        <label>Title<input required value={f.title || ''} onChange={set('title')} /></label>
        <label>Target{sel('target', [<option key="" value="">None</option>, ...targets.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)])}</label>
        <label>Status{sel('status', STATUSES.map((s) => <option key={s}>{s}</option>))}</label>
        <label>Priority{sel('priority', ['low', 'medium', 'high'].map((s) => <option key={s}>{s}</option>))}</label>
        <label>Start<input type="date" value={f.start || ''} onChange={set('start')} /></label>
        <label>Due<input type="date" value={f.due || ''} onChange={set('due')} /></label>
        <label>Estimate (hours)<input type="number" min="0" step="0.5" value={f.estimate || ''} onChange={set('estimate')} /></label>
        <label>Notes<textarea rows="3" value={f.body || ''} onChange={set('body')} /></label>
        <div className="row"><div>{f.id && <button type="button" className="link bad" onClick={onDelete}>Delete</button>}</div>
          <div><button type="button" className="link" onClick={onClose}>Cancel</button> <button className="btn">Save</button></div></div>
      </form>
    </div>
  );
}

function Detail({ p, store, onChange, back, run, phone }) {
  const [form, setForm] = useState(null), [tab, setTab] = useState('todo');
  const s = computeStats(p.tickets, p.config.targets), c = counts(p.tickets);
  const hrs = (ts) => ts.reduce((a, t) => a + (+t.estimate || 0), 0);
  const doneH = hrs(p.tickets.filter((t) => t.status === 'done')), allH = hrs(p.tickets);
  const late = p.tickets.filter(s.isLate);
  const blank = { status: 'todo', priority: 'medium', target: p.config.targets[0]?.id || '' };
  const save = (t0) => run(async () => {
    const t = { ...t0 };
    if (!t.id) { t.id = nextId(p.tickets); t.created = today(); }
    if (t.status === 'done') t.done_on = t.done_on || today(); else delete t.done_on;
    const saved = await store.saveTicket(p, t);
    onChange({ ...p, tickets: [...p.tickets.filter((x) => x.id !== saved.id), saved].sort(byId) });
    setForm(null);
  });
  const remove = (t) => window.confirm(`Delete ${t.id}?`) && run(async () => {
    await store.removeTicket(p, t); onChange({ ...p, tickets: p.tickets.filter((x) => x.id !== t.id) }); setForm(null);
  });
  const addTarget = () => run(async () => {
    const name = window.prompt('Target name (for example: Beta launch)'); if (!name) return;
    const due = window.prompt('Deadline (YYYY-MM-DD, optional)') || '';
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'target';
    onChange({ ...p, ...(await store.saveConfig(p, { ...p.config, targets: [...p.config.targets, { id, name, due }] })) });
  });
  const cols = phone ? [tab] : STATUSES;
  return (<>
    <button className="link" onClick={back}>← All projects</button>
    <div className="row" style={{ marginTop: 6 }}><h1>{p.name}</h1>
      <div><button className="link" onClick={addTarget}>+ Target</button> {!phone && <button className="btn" onClick={() => setForm(blank)}>+ New ticket</button>}</div></div>
    <div className="grid g3">
      <div className="card"><h2>Tickets by status</h2>
        <div className="row" style={{ justifyContent: 'flex-start', gap: 20 }}><Donut {...c} />
          <div><div className="ok">{c.done} done</div><div className="warn">{c.pending} pending</div><div className="blue">{c.open} open</div></div></div></div>
      <div className="card"><h2>Targets</h2>
        {s.targets.length === 0 && <div className="mut">No targets yet. Use + Target.</div>}
        {s.targets.map((g) => (<div key={g.id}>{g.name} · {g.done}/{g.total}{g.due ? ` · due ${g.due} (${g.daysLeft}d)` : ''}
          <div className="bar"><i style={{ width: g.percent + '%' }} /></div></div>))}</div>
      <div className="card"><h2>Time</h2><div className="stat"><b>{doneH}h <span className="mut" style={{ fontSize: 15 }}>of {allH}h done</span></b></div>
        <div className="bar"><i style={{ width: (allH ? (doneH * 100) / allH : 0) + '%' }} /></div>
        <div className="mut">{s.hoursLeft}h left · {s.overdue} overdue</div></div>
      {late.length > 0 && <div className="card"><h2>Needs attention</h2>{late.map((t) => <div className="tk late" key={t.id}><b>{t.id}</b> {t.title}<small className="bad">Overdue · due {t.due}</small></div>)}</div>}
    </div>
    {phone && <div className="chips" role="tablist">{STATUSES.map((st) => <button key={st} role="tab" aria-selected={tab === st} className={'chip' + (tab === st ? ' on' : '')} onClick={() => setTab(st)}>{st} · {p.tickets.filter((t) => t.status === st).length}</button>)}</div>}
    <div className="grid g4">{cols.map((st) => (
      <section key={st}>{!phone && <h3>{st} · {p.tickets.filter((t) => t.status === st).length}</h3>}
        {p.tickets.filter((t) => t.status === st).map((t) => (
          <div className={'tk' + (s.isLate(t) ? ' late' : '')} key={t.id}>
            <button className="link" onClick={() => setForm(t)}><b>{t.id}</b> {t.title}</button>
            <small>{t.target}{t.due ? ` · due ${t.due}` : ''}{t.estimate ? ` · ${t.estimate}h` : ''}</small>
            <select aria-label={`Status of ${t.id}`} value={t.status} onChange={(e) => save({ ...t, status: e.target.value })}>{STATUSES.map((x) => <option key={x}>{x}</option>)}</select>
          </div>))}
      </section>))}</div>
    {phone && <button className="fab" aria-label="New ticket" onClick={() => setForm(blank)}>+</button>}
    {form && <TicketForm t={form} targets={p.config.targets} onSave={save} onDelete={() => remove(form)} onClose={() => setForm(null)} />}
  </>);
}

export default function App() {
  const [store, setStore] = useState(null), [saved, setSaved] = useState(null), [projects, setProjects] = useState([]);
  const [sel, setSel] = useState(null), [view, setView] = useState('projects'), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const [layout, setLayout] = useState(() => ls.get('radar-layout') || 'auto');
  const [init] = useState(() => { const g = ls.get('radar-gh') || {}; if (g.token) ls.del('radar-gh'); return g; }); // never keep a plaintext token
  const [vault, setVault] = useState(init.box ? init : null), [locked, setLocked] = useState(!!init.box), [pass, setPass] = useState('');
  const [gh, setGh] = useState({ owner: init.owner || '', repo: init.repo || '', branch: init.branch || 'main', token: '', pass: '', expires: init.expires || '' });
  const narrow = useMedia('(max-width: 760px)');
  const phone = layout === 'phone' || (layout === 'auto' && narrow);
  const run = async (fn) => { try { setErr(''); await fn(); } catch (e) { if (e.name !== 'AbortError') setErr(e.message); } };
  const connect = (s) => run(async () => {
    setBusy(true);
    try { const list = await s.load(); setStore(s); setProjects(list); setSel(list.length === 1 ? 0 : null); setView('projects'); setSaved(null); setLocked(false); } finally { setBusy(false); }
  });
  useEffect(() => { if (!vault) kvGet('root').then((h) => h && setSaved(h)); }, []); // eslint-disable-line
  const openFolder = () => run(async () => {
    if (!window.showDirectoryPicker) throw new Error('Folder access needs desktop Chrome or Edge. Use the GitHub option on this device.');
    const dir = await window.showDirectoryPicker({ mode: 'readwrite' }); await kvSet('root', dir); await connect(folderStore(dir));
  });
  const reopen = () => run(async () => {
    if ((await saved.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new Error('Permission was not granted.');
    await connect(folderStore(saved));
  });
  const connectGh = (e) => {
    e.preventDefault();
    run(async () => {
      if (gh.pass.length < 10) throw new Error('Use a passcode of at least 10 characters.');
      const cfg = { owner: gh.owner.trim(), repo: gh.repo.trim(), branch: gh.branch.trim() || 'main', expires: gh.expires };
      const token = gh.token.trim(), v = { ...cfg, box: await seal(gh.pass, token) };
      ls.set('radar-gh', v); setVault(v); setGh({ ...gh, token: '', pass: '' });
      await connect(githubStore({ ...cfg, token }));
    });
  };
  const unlock = (e) => {
    e.preventDefault();
    run(async () => { const token = await unseal(pass, vault.box); setPass(''); await connect(githubStore({ owner: vault.owner, repo: vault.repo, branch: vault.branch, token })); });
  };
  const lock = () => { setStore(null); setProjects([]); setSel(null); setView('projects'); setLocked(!!vault); };
  useEffect(() => { // auto-lock after 5 minutes without activity
    if (!store || !vault || !store.label.startsWith('GitHub')) return undefined;
    const evs = ['pointerdown', 'keydown', 'touchstart']; let t;
    const reset = () => { clearTimeout(t); t = setTimeout(lock, 5 * 60 * 1000); };
    evs.forEach((ev) => window.addEventListener(ev, reset)); reset();
    return () => { clearTimeout(t); evs.forEach((ev) => window.removeEventListener(ev, reset)); };
  }, [store, vault]); // eslint-disable-line
  const disconnect = () => { ls.del('radar-gh'); kvSet('root', null); setVault(null); setLocked(false); setStore(null); setProjects([]); setSel(null); setSaved(null); setView('projects'); };
  const newProject = () => run(async () => {
    const name = window.prompt('Project name'); if (!name) return;
    await store.newProject(name); setProjects(await store.load());
  });
  const pickLayout = (v) => { setLayout(v); ls.set('radar-layout', v); };
  const all = projects.flatMap((p) => p.tickets), tot = counts(all);
  const dl = vault && vault.expires ? Math.ceil((new Date(vault.expires) - new Date()) / 864e5) : null;
  return (
    <div className={'app ' + (phone ? 'phone' : 'desktop')}>
      <nav>
        <div className="brand"><svg width="30" height="30" viewBox="0 0 512 512" aria-hidden="true"><rect width="512" height="512" rx="112" fill="#5b3fc4" /><g fill="none" stroke="#c4b5fd" strokeWidth="22"><circle cx="256" cy="256" r="170" /><circle cx="256" cy="256" r="90" opacity=".6" /></g><path d="M256 256V86" stroke="#ede9fe" strokeWidth="22" strokeLinecap="round" /><circle cx="338" cy="176" r="26" fill="#fff" /></svg>Project Radar</div>
        <button className={view === 'projects' ? 'on' : ''} onClick={() => { setView('projects'); setSel(null); }}>Projects</button>
        <button className={view === 'settings' ? 'on' : ''} onClick={() => setView('settings')}>Settings</button>
        {store && vault && store.label.startsWith('GitHub') && <button onClick={lock}>Lock</button>}
        <div className="mut note" style={{ marginTop: 'auto', fontSize: 13 }}>{store ? store.label : 'Not connected'}</div>
      </nav>
      <main>
        {err && <p className="bad" role="alert">{err}</p>}
        {dl !== null && dl <= 14 && <p className="warn" role="status">{dl < 0 ? 'Your GitHub token has expired.' : `Your GitHub token expires in ${dl} days.`} Create a new one and reconnect.</p>}
        {busy && <p className="mut">Loading…</p>}
        {view === 'settings' && (<div className="card"><h1>Settings</h1>
          <h2 style={{ marginTop: 16 }}>Layout</h2>
          {[['auto', 'Auto (match screen size)'], ['phone', 'Phone layout'], ['desktop', 'Desktop layout']].map(([v, l]) => (
            <label key={v} style={{ display: 'block', margin: '8px 0' }}><input type="radio" name="layout" checked={layout === v} onChange={() => pickLayout(v)} /> {l}</label>))}
          <h2 style={{ marginTop: 16 }}>Storage</h2><p>{store ? store.label : 'Not connected'}</p>
          {store && <button className="btn" onClick={disconnect}>Disconnect</button>}
          <p className="mut">On a phone: open this site, then use your browser menu and choose Add to Home Screen. The GitHub token is stored in this browser only; use a token limited to one private repo and do not use it on shared devices.</p></div>)}
        {view === 'projects' && !store && !busy && locked && (<div className="card"><h1>Locked</h1><form onSubmit={unlock}><label className="field">Passcode<input required autoFocus type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" /></label><button className="btn">Unlock</button></form><p><button className="link" onClick={disconnect}>Forget this device</button></p></div>)}
        {view === 'projects' && !store && !busy && !locked && (<div className="card"><h1>Welcome</h1>
          <h2 style={{ marginTop: 16 }}>Connect a GitHub repo (works on phone and any browser)</h2>
          <form onSubmit={connectGh}>
            {[['owner', 'GitHub username', 'text'], ['repo', 'Private data repo name', 'text'], ['branch', 'Branch', 'text'], ['token', 'Fine-grained access token (Contents: read and write)', 'password'], ['pass', 'App passcode, 10+ characters (encrypts the token on this device)', 'password']].map(([k, l, ty]) => (
              <label className="field" key={k}>{l}<input required type={ty} value={gh[k]} onChange={(e) => setGh({ ...gh, [k]: e.target.value })} autoComplete="off" /></label>))}
            <label className="field">Token expiry date (optional, for a reminder)<input type="date" value={gh.expires} onChange={(e) => setGh({ ...gh, expires: e.target.value })} /></label><button className="btn">Connect</button></form>
          <h2 style={{ marginTop: 20 }}>Or open a folder (desktop Chrome or Edge)</h2>
          <button className="btn" onClick={openFolder}>Open workspace folder</button>
          {saved && <p><button className="link" onClick={reopen}>Reopen last folder ({saved.name})</button></p>}</div>)}
        {view === 'projects' && store && sel === null && (<>
          <div className="row"><div><h1>Projects</h1><div className="mut">{projects.length} projects · {all.length ? Math.round((tot.done * 100) / all.length) : 0}% overall</div></div>
            {store.canCreate && <button className="btn" onClick={newProject}>+ New project</button>}</div>
          <div className="grid g3">{projects.map((p, i) => { const c = counts(p.tickets), n = p.tickets.length, o = computeStats(p.tickets, p.config.targets).overdue;
            return (<button className="card pc" key={(p.dir || p.plan?.name || '') + i} onClick={() => setSel(i)}><h2>{p.name}</h2>
              <div className="bar"><i style={{ width: (n ? (c.done * 100) / n : 0) + '%' }} /></div>
              <div className="row"><span className="ok">{c.done} done</span><span className="warn">{c.pending} pending</span><span className="blue">{c.open} open</span></div>
              <div className={o ? 'bad' : 'ok'} style={{ marginTop: 8, fontSize: 13 }}>{o ? `${o} overdue` : 'On track'}</div></button>); })}</div>
          {!projects.length && <p className="mut">No projects yet. Tap + New project.</p>}
        </>)}
        {view === 'projects' && store && sel !== null && projects[sel] && (
          <Detail p={projects[sel]} store={store} phone={phone} run={run} back={() => setSel(null)}
            onChange={(np) => setProjects((ps) => ps.map((x, j) => (j === sel ? np : x)))} />)}
      </main>
    </div>
  );
}
