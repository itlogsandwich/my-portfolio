// Launcher (Walker-style): what can be opened, and how a query ranks it. Pure.

export function launcherEntries(content) {
  return [
    { id: 'terminal', label: 'Terminal', hint: 'a new shell', action: { type: 'terminal' } },
    { id: 'files', label: 'Files', hint: 'browse ~/projects', action: { type: 'files', path: '/root/projects' } },
    { id: 'dnr', label: 'DO_NOT_RUN', hint: 'do not', action: { type: 'dnr' } },
    ...content.PROJECTS.map(p => ({ id: `project:${p.id}`, label: p.id, hint: p.stack, action: { type: 'viewer', project: p } })),
    { id: 'about', label: 'About', hint: '~/about.txt', action: { type: 'less', path: '/root/about.txt' } },
    { id: 'contact', label: 'Contact', hint: '~/contact.txt', action: { type: 'less', path: '/root/contact.txt' } },
  ];
}

const isSubsequence = (q, s) => {
  let i = 0;
  for (const ch of s) if (ch === q[i]) i++;
  return i === q.length;
};

/** 0 = prefix, 1 = a word in the label starts with it, 2 = subsequence of label, 3 = of hint. */
function rank(entry, q) {
  const label = entry.label.toLowerCase();
  if (label.startsWith(q)) return 0;
  if (label.split(/[^a-z0-9]+/).some(w => w.startsWith(q))) return 1;
  if (isSubsequence(q, label)) return 2;
  if (isSubsequence(q, entry.hint.toLowerCase())) return 3;
  return -1;
}

export function filterEntries(entries, query) {
  const q = query.trim().toLowerCase();
  if (!q) return entries;
  return entries
    .map((e, i) => ({ e, i, r: rank(e, q) }))
    .filter(x => x.r >= 0)
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map(x => x.e);
}
