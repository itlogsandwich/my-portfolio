// File manager model: browses the same virtual filesystem as the shell. Pure.

import { buildFs, lookup } from './fs.js';

const KIND_RANK = { exec: 0, project: 1, dir: 1, image: 2, file: 2 };

const kindOf = node =>
  node.kind === 'dir' ? (node.project ? 'project' : 'dir') : node.kind === 'image' ? 'image' : node.kind === 'exec' ? 'exec' : 'file';

const join = (dir, name) => (dir === '/' ? `/${name}` : `${dir}/${name}`);
const parentOf = path => path.replace(/\/[^/]*$/, '') || '/';

export function createFilesModel(content, start = '/root/projects') {
  const root = buildFs(content);
  const project = id => content.PROJECTS.find(p => p.id === id) ?? null;
  let past = [];
  let future = [];

  const m = {
    path: start,
    selected: -1,

    entries() {
      const dir = lookup(root, m.path);
      return Object.entries(dir.children)
        .filter(([name]) => !name.startsWith('.'))
        .map(([name, node]) => ({ name, kind: kindOf(node), path: join(m.path, name), node }))
        .sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind] || a.name.localeCompare(b.name))
        .map(({ node, ...e }) => e);
    },

    go(path) {
      const node = lookup(root, path);
      if (!node || node.kind !== 'dir' || path === m.path) return;
      past.push(m.path);
      future = [];
      m.path = path;
      m.selected = -1;
    },
    up() { m.go(parentOf(m.path)); },
    back() {
      if (!past.length) return;
      future.push(m.path);
      m.path = past.pop();
      m.selected = -1;
    },
    forward() {
      if (!future.length) return;
      past.push(m.path);
      m.path = future.pop();
      m.selected = -1;
    },
    canBack: () => past.length > 0,
    canForward: () => future.length > 0,

    crumbs() {
      const parts = m.path.split('/').filter(Boolean);
      return [{ name: '/', path: '/' }, ...parts.map((name, i) => ({ name, path: '/' + parts.slice(0, i + 1).join('/') }))];
    },

    select(i) {
      const n = m.entries().length;
      m.selected = i >= 0 && i < n ? i : -1;
    },
    move(delta) {
      const n = m.entries().length;
      if (!n) return;
      m.selected = m.selected < 0 ? 0 : Math.max(0, Math.min(n - 1, m.selected + delta));
    },

    /** The project to show in the preview pane: the selected project folder, or the one we're inside. */
    preview() {
      const e = m.entries()[m.selected];
      if (e?.kind === 'project') return project(lookup(root, e.path).project);
      return project(lookup(root, m.path).project);
    },

    activate(i = m.selected) {
      const e = m.entries()[i];
      if (!e) return null;
      if (e.kind === 'dir' || e.kind === 'project') {
        m.go(e.path);
        return { type: 'cd' };
      }
      if (e.kind === 'exec') return { type: 'dnr' };
      const node = lookup(root, e.path);
      if (e.kind === 'image' || (e.name === 'README.md' && node.project)) return { type: 'viewer', project: project(node.project) };
      return { type: 'less', path: e.path };
    },
  };
  return m;
}
