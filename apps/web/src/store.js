import { parseTicket, serializeTicket } from 'radar-core';

const byId = (a, b) => String(a.id).localeCompare(String(b.id));
const slugOf = (n) => n.trim().replace(/[^\w-]+/g, '-');
const configText = (c) => JSON.stringify(c, null, 2) + '\n';

// ---------------- Folder storage (desktop Chrome / Edge) ----------------
const text = async (dir, name) => (await (await dir.getFileHandle(name)).getFile()).text();
const put = async (dir, name, content) => { const w = await (await dir.getFileHandle(name, { create: true })).createWritable(); await w.write(content); await w.close(); };
async function readPlan(plan, fallback) {
  const config = JSON.parse(await text(plan, 'config.json'));
  config.targets = config.targets || [];
  const tickets = [];
  const td = await plan.getDirectoryHandle('tickets', { create: true });
  for await (const [n, h] of td.entries()) if (n.endsWith('.md')) tickets.push(parseTicket(await (await h.getFile()).text()));
  return { name: config.name || fallback, config, tickets: tickets.sort(byId), plan };
}
const projectIn = async (dir) => { try { return await readPlan(await dir.getDirectoryHandle('.plan'), dir.name); } catch { return null; } };
async function scan(root) {
  const found = [], self = await projectIn(root);
  if (self) found.push(self);
  for await (const [n, h] of root.entries()) {
    if (h.kind === 'directory' && !n.startsWith('.') && n !== 'node_modules') { const p = await projectIn(h); if (p) found.push(p); }
  }
  return found;
}
const tdir = (p) => p.plan.getDirectoryHandle('tickets', { create: true });

export const folderStore = (root) => ({
  label: 'Folder: ' + root.name,
  canCreate: root.name !== '.plan',
  load: async () => (root.name === '.plan' ? [await readPlan(root, 'Project')] : scan(root)),
  saveTicket: async (p, t) => { await put(await tdir(p), t.id + '.md', serializeTicket(t)); return t; },
  removeTicket: async (p, t) => { await (await tdir(p)).removeEntry(t.id + '.md'); },
  saveConfig: async (p, cfg) => { await put(p.plan, 'config.json', configText(cfg)); return { config: cfg }; },
  newProject: async (name) => {
    const plan = await (await root.getDirectoryHandle(slugOf(name), { create: true })).getDirectoryHandle('.plan', { create: true });
    await plan.getDirectoryHandle('tickets', { create: true });
    await put(plan, 'config.json', configText({ name: name.trim(), targets: [] }));
  },
});

// ---------------- GitHub storage (works on any device) ----------------
export const githubStore = (c) => {
  const ep = (p) => p.split('/').map(encodeURIComponent).join('/');
  const api = async (path, opt = {}) => {
    const r = await fetch(`https://api.github.com/repos/${c.owner}/${c.repo}/${path}`, {
      ...opt, headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${c.token}`, ...(opt.headers || {}) },
    });
    if (!r.ok) throw new Error(`GitHub ${r.status}: ${(await r.json().catch(() => ({}))).message || r.statusText}`);
    return r.status === 204 ? null : r.json();
  };
  const dec = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), (ch) => ch.charCodeAt(0)));
  const enc = (s) => { let bin = ''; new TextEncoder().encode(s).forEach((x) => { bin += String.fromCharCode(x); }); return btoa(bin); };
  const read = async (path) => { const j = await api(`contents/${ep(path)}?ref=${encodeURIComponent(c.branch)}`); return { text: dec(j.content), sha: j.sha }; };
  const write = async (path, body, sha, msg) => (await api(`contents/${ep(path)}`, {
    method: 'PUT', body: JSON.stringify({ message: msg, content: enc(body), branch: c.branch, ...(sha ? { sha } : {}) }),
  })).content.sha;
  return {
    label: `GitHub: ${c.owner}/${c.repo}`,
    canCreate: true,
    async load() {
      const tree = await api(`git/trees/${encodeURIComponent(c.branch)}?recursive=1`);
      const paths = tree.tree.filter((x) => x.type === 'blob').map((x) => x.path);
      const dirs = paths.filter((p) => /(^|\/)\.plan\/config\.json$/.test(p)).map((p) => p.replace(/\.plan\/config\.json$/, ''));
      return Promise.all(dirs.map(async (d) => {
        const cf = await read(d + '.plan/config.json');
        const config = JSON.parse(cf.text); config.targets = config.targets || [];
        const tickets = await Promise.all(paths.filter((p) => p.startsWith(d + '.plan/tickets/') && p.endsWith('.md'))
          .map(async (p) => { const f = await read(p); return { ...parseTicket(f.text), _sha: f.sha }; }));
        return { name: config.name || d.replace(/\/$/, '') || c.repo, config, tickets: tickets.sort(byId), dir: d, csha: cf.sha };
      }));
    },
    saveTicket: async (p, t) => ({ ...t, _sha: await write(`${p.dir}.plan/tickets/${t.id}.md`, serializeTicket(t), t._sha, `Radar: ${t._sha ? 'update' : 'add'} ${t.id}`) }),
    removeTicket: async (p, t) => { await api(`contents/${ep(`${p.dir}.plan/tickets/${t.id}.md`)}`, { method: 'DELETE', body: JSON.stringify({ message: `Radar: delete ${t.id}`, sha: t._sha, branch: c.branch }) }); },
    saveConfig: async (p, cfg) => ({ config: cfg, csha: await write(`${p.dir}.plan/config.json`, configText(cfg), p.csha, 'Radar: update targets') }),
    newProject: async (name) => { await write(`${slugOf(name)}/.plan/config.json`, configText({ name: name.trim(), targets: [] }), null, 'Radar: new project'); },
  };
};
