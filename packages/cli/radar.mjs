#!/usr/bin/env node
// Project Radar: git-native project targets, tasks/tickets, deadlines and a static dashboard.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(process.cwd(), '.plan');
const TD = path.join(ROOT, 'tickets');
const CFG = path.join(ROOT, 'config.json');
const STATUSES = ['todo', 'doing', 'blocked', 'done'];
const today = () => new Date().toISOString().slice(0, 10);
const die = (m) => { console.error('Error: ' + m); process.exit(1); };
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(new Date(d));
const checkDate = (k, v) => { if (v && !isDate(v)) die(`${k} must be YYYY-MM-DD`); return v || ''; };

const cfg = () => fs.existsSync(CFG) ? JSON.parse(fs.readFileSync(CFG, 'utf8')) : die('Run "radar init <name>" first.');
const saveCfg = (c) => fs.writeFileSync(CFG, JSON.stringify(c, null, 2) + '\n');

function parse(txt) {
  const m = txt.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const t = {};
  if (!m) return { body: txt };
  for (const l of m[1].split('\n')) {
    const i = l.indexOf(':');
    if (i > 0) t[l.slice(0, i).trim()] = l.slice(i + 1).trim();
  }
  t.body = m[2].trim();
  return t;
}
const KEYS = ['id', 'title', 'status', 'target', 'priority', 'start', 'due', 'estimate', 'created', 'done_on'];
const ser = (t) => '---\n' + KEYS.filter((k) => t[k]).map((k) => `${k}: ${t[k]}`).join('\n') + '\n---\n' + (t.body || '') + '\n';
const load = () => fs.existsSync(TD)
  ? fs.readdirSync(TD).filter((f) => f.endsWith('.md')).sort().map((f) => parse(fs.readFileSync(path.join(TD, f), 'utf8')))
  : [];
const save = (t) => fs.writeFileSync(path.join(TD, t.id + '.md'), ser(t));

function args(a) {
  const p = [], f = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith('--')) f[a[i].slice(2)] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true;
    else p.push(a[i]);
  }
  return { p, f };
}

function addTicket(title, f, c) {
  if (!title) die('Title required.');
  if (f.target && !c.targets.find((x) => x.id === f.target)) die(`Unknown target "${f.target}". Add it with: radar target add <id> "<name>"`);
  const n = load().reduce((m, t) => Math.max(m, +String(t.id).slice(2) || 0), 0) + 1;
  const t = {
    id: 'T-' + String(n).padStart(3, '0'), title, status: f.status || 'todo', target: f.target || '',
    priority: f.priority || 'medium', start: checkDate('start', f.start), due: checkDate('due', f.due),
    estimate: f.est || '', created: today(), body: typeof f.note === 'string' ? f.note : '',
  };
  if (!STATUSES.includes(t.status)) die('status must be one of ' + STATUSES.join(', '));
  save(t);
  return t;
}

// Import checklist items ("- [ ] task" / "- [x] task (due: 2026-12-20)") from any .md file.
function importMd(file, f, c) {
  if (!fs.existsSync(file)) die('File not found: ' + file);
  const have = new Set(load().map((t) => t.title));
  let n = 0;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*[-*]\s+\[( |x|X)\]\s+(.+)$/);
    if (!m) continue;
    let title = m[2].trim(), due = '';
    const d = title.match(/\(due:\s*(\d{4}-\d{2}-\d{2})\)/i);
    if (d) { due = d[1]; title = title.replace(d[0], '').trim(); }
    if (have.has(title)) continue;
    const t = addTicket(title, { target: f.target, due: due || f.due, status: m[1] === ' ' ? 'todo' : 'done' }, c);
    if (t.status === 'done') { t.done_on = today(); save(t); }
    have.add(title); n++;
  }
  console.log(`Imported ${n} ticket(s) from ${file}`);
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const daysTo = (d) => Math.ceil((new Date(d) - new Date(today())) / 864e5);

function dashboard(out) {
  const c = cfg(), ts = load(), now = today();
  const late = (t) => t.due && t.due < now && t.status !== 'done';
  const done = ts.filter((t) => t.status === 'done').length;
  const pct = (a, b) => (b ? Math.round((a * 100) / b) : 0);
  const hrs = ts.filter((t) => t.status !== 'done').reduce((s, t) => s + (+t.estimate || 0), 0);
  const card = (t) => `<div class="card${late(t) ? ' late' : ''}"><b>${esc(t.id)}</b> ${esc(t.title)}<small>${esc(t.target)}${t.due ? ' · due ' + esc(t.due) : ''}${t.estimate ? ' · ' + esc(t.estimate) + 'h' : ''}${t.priority === 'high' ? ' · high' : ''}</small></div>`;
  const groups = [...c.targets, ...(ts.some((t) => !t.target) ? [{ id: '', name: 'Unassigned' }] : [])];
  const rows = groups.map((g) => {
    const mine = ts.filter((t) => t.target === g.id), d = mine.filter((t) => t.status === 'done').length;
    const left = g.due ? daysTo(g.due) : null;
    const when = g.due ? `${esc(g.due)} (${left < 0 ? -left + 'd overdue' : left + 'd left'})` : '-';
    return `<tr><td>${esc(g.name)}</td><td>${d}/${mine.length}</td><td><div class="bar"><i style="width:${pct(d, mine.length)}%"></i></div></td><td class="${g.due && left < 0 && d < mine.length ? 'bad' : ''}">${when}</td></tr>`;
  }).join('');
  const cols = STATUSES.map((s) => {
    const items = ts.filter((t) => t.status === s);
    return `<section><h3>${s} <span>${items.length}</span></h3>${items.map(card).join('') || '<p class="mute">empty</p>'}</section>`;
  }).join('');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(c.name)} - Project Radar</title><style>
:root{--bg:#f6f7f9;--fg:#1b1f24;--card:#fff;--line:#d9dde3;--mute:#6b7280;--acc:#2563eb;--bad:#dc2626;color-scheme:light}
@media(prefers-color-scheme:dark){:root{--bg:#0f1318;--fg:#e6e9ee;--card:#1a2029;--line:#2a323d;--mute:#9aa4b2;--acc:#60a5fa;--bad:#f87171;color-scheme:dark}}
body{margin:0;padding:20px;background:var(--bg);color:var(--fg);font:15px/1.4 system-ui,sans-serif}
h1{margin:0 0 4px}.mute,small{color:var(--mute)}small{display:block;margin-top:4px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:16px 0}
.stat{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px}.stat b{font-size:24px;display:block}
table{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--line);border-radius:10px;overflow:hidden}
td,th{padding:9px 12px;text-align:left;border-bottom:1px solid var(--line)}.bar{height:8px;background:var(--line);border-radius:4px;min-width:90px}.bar i{display:block;height:100%;background:var(--acc);border-radius:4px}
.bad{color:var(--bad);font-weight:600}.board{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:20px}
h3{text-transform:capitalize;margin:0 0 8px}h3 span{color:var(--mute);font-weight:400}.card{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:10px;margin-bottom:8px}.card.late{border-color:var(--bad)}
.wrap{overflow-x:auto}</style></head><body>
<h1>${esc(c.name)}</h1><div class="mute">Updated ${now}</div>
<div class="stats"><div class="stat"><b>${pct(done, ts.length)}%</b>complete</div><div class="stat"><b>${ts.length}</b>tickets</div><div class="stat"><b>${ts.filter((t) => t.status === 'doing').length}</b>in progress</div><div class="stat"><b class="${ts.some(late) ? 'bad' : ''}">${ts.filter(late).length}</b>overdue</div><div class="stat"><b>${hrs}h</b>estimated left</div></div>
<div class="wrap"><table><tr><th>Target</th><th>Done</th><th>Progress</th><th>Deadline</th></tr>${rows}</table></div>
<div class="board">${cols}</div></body></html>`;
  fs.writeFileSync(out, html);
  console.log('Dashboard written to ' + out);
}

const HELP = `Project Radar - git-native project planning

  radar init <name>                         create .plan/ in this repo
  radar target add <id> "<name>" [--due D]  add a target/milestone
  radar add "<title>" [--target id] [--start D] [--due D] [--est hours] [--priority high|medium|low] [--note text]
  radar import <file.md> [--target id]      create tickets from "- [ ] task" checklists
  radar list [--status s] [--target id]     list tickets
  radar set <id> key=value ...              e.g. status=doing due=2026-12-20
  radar done <id>                           mark done
  radar status                              progress summary
  radar dashboard [out.html]                generate dashboard (default .plan/dashboard.html)

Dates are YYYY-MM-DD. Statuses: ${STATUSES.join(', ')}.`;

const [cmd, ...rest] = process.argv.slice(2);
const { p, f } = args(rest);
const find = (id) => load().find((t) => t.id.toLowerCase() === String(id).toLowerCase()) || die('No ticket ' + id);
const line = (t) => `${t.id}  [${t.status.padEnd(7)}] ${t.title}${t.target ? '  @' + t.target : ''}${t.due ? '  due ' + t.due : ''}${t.due && t.due < today() && t.status !== 'done' ? '  OVERDUE' : ''}`;

switch (cmd) {
  case 'init':
    fs.mkdirSync(TD, { recursive: true });
    if (!fs.existsSync(CFG)) saveCfg({ name: p[0] || path.basename(process.cwd()), targets: [] });
    console.log('Initialised .plan/ - commit it to git.');
    break;
  case 'target': {
    if (p[0] !== 'add' || !p[1] || !p[2]) die('Usage: radar target add <id> "<name>" [--due D]');
    const c = cfg();
    if (c.targets.find((x) => x.id === p[1])) die('Target exists.');
    c.targets.push({ id: p[1], name: p[2], due: checkDate('due', f.due) });
    saveCfg(c);
    console.log('Target added: ' + p[1]);
    break;
  }
  case 'add': console.log('Created ' + addTicket(p[0], f, cfg()).id); break;
  case 'import': if (!p[0]) die('Usage: radar import <file.md> [--target id]'); importMd(p[0], f, cfg()); break;
  case 'list':
    cfg();
    load().filter((t) => (!f.status || t.status === f.status) && (!f.target || t.target === f.target)).forEach((t) => console.log(line(t)));
    break;
  case 'set': {
    const t = find(p[0]);
    for (const kv of p.slice(1)) {
      const i = kv.indexOf('=');
      if (i < 1) die('Use key=value');
      const k = kv.slice(0, i), v = kv.slice(i + 1);
      if (!KEYS.includes(k) || k === 'id') die('Cannot set ' + k);
      if (k === 'status' && !STATUSES.includes(v)) die('Bad status');
      if (['start', 'due'].includes(k)) checkDate(k, v);
      t[k] = v;
    }
    if (t.status === 'done' && !t.done_on) t.done_on = today();
    if (t.status !== 'done') delete t.done_on;
    save(t);
    console.log(line(t));
    break;
  }
  case 'done': { const t = find(p[0]); t.status = 'done'; t.done_on = today(); save(t); console.log(line(t)); break; }
  case 'status': {
    const c = cfg(), ts = load();
    console.log(`${c.name}: ${ts.filter((t) => t.status === 'done').length}/${ts.length} done`);
    for (const g of c.targets) {
      const m = ts.filter((t) => t.target === g.id);
      console.log(`  ${g.name}: ${m.filter((t) => t.status === 'done').length}/${m.length}${g.due ? '  due ' + g.due : ''}`);
    }
    break;
  }
  case 'dashboard': dashboard(p[0] || path.join(ROOT, 'dashboard.html')); break;
  default: console.log(HELP);
}
