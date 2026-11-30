// Shared logic used by the web app, desktop app and (soon) the CLI.
export const STATUSES = ['todo', 'doing', 'blocked', 'done'];
const KEYS = ['id', 'title', 'status', 'target', 'priority', 'start', 'due', 'estimate', 'created', 'done_on'];

export function parseTicket(txt) {
  const m = txt.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { body: txt };
  const t = {};
  for (const l of m[1].split('\n')) {
    const i = l.indexOf(':');
    if (i > 0) t[l.slice(0, i).trim()] = l.slice(i + 1).trim();
  }
  t.body = m[2].trim();
  return t;
}

export const serializeTicket = (t) =>
  '---\n' + KEYS.filter((k) => t[k]).map((k) => `${k}: ${t[k]}`).join('\n') + '\n---\n' + (t.body || '') + '\n';

export function computeStats(tickets, targets = [], now = new Date().toISOString().slice(0, 10)) {
  const late = (t) => t.due && t.due < now && t.status !== 'done';
  const pct = (a, b) => (b ? Math.round((a * 100) / b) : 0);
  const done = tickets.filter((t) => t.status === 'done').length;
  return {
    total: tickets.length,
    done,
    percent: pct(done, tickets.length),
    overdue: tickets.filter(late).length,
    hoursLeft: tickets.filter((t) => t.status !== 'done').reduce((s, t) => s + (+t.estimate || 0), 0),
    targets: targets.map((g) => {
      const m = tickets.filter((t) => t.target === g.id);
      const d = m.filter((t) => t.status === 'done').length;
      return { ...g, total: m.length, done: d, percent: pct(d, m.length), daysLeft: g.due ? Math.ceil((new Date(g.due) - new Date(now)) / 864e5) : null };
    }),
    isLate: late,
  };
}

export const nextId = (tickets) =>
  'T-' + String(tickets.reduce((m, t) => Math.max(m, +String(t.id).slice(2) || 0), 0) + 1).padStart(3, '0');
