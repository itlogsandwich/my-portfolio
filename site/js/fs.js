// Read-only virtual filesystem.

export const HOME = '/root';

const dir = (children = {}, extra = {}) => ({ kind: 'dir', children, ...extra });
const file = (lines, extra = {}) => ({ kind: 'file', lines, ...extra });

function projectDir(p) {
  const links = [p.repo, p.site].filter(Boolean);
  const children = {
    'README.md': file([p.title, '', ...p.blurb, '', `stack: ${p.stack}`], { project: p.id }),
    LINKS: file(links.length ? links : ['[ RESTRICTED ]'], { link: true, project: p.id }),
  };
  if (p.img) children[p.logo ? 'logo.png' : 'screenshot.png'] = { kind: 'image', project: p.id };
  return dir(children, { project: p.id });
}

export function buildFs(content) {
  const projects = Object.fromEntries(content.PROJECTS.map(p => [p.id, projectDir(p)]));
  return dir({
    bin: dir(), etc: dir(), home: dir(), usr: dir(), var: dir(),
    root: dir({
      DO_NOT_RUN: { kind: 'exec' },
      'about.txt': file(content.ABOUT),
      'contact.txt': file(content.CONTACT),
      '.bashrc': file(content.BASHRC),
      projects: dir(projects),
    }),
  });
}

export function resolve(cwd, path) {
  if (path === '~' || path.startsWith('~/')) path = HOME + path.slice(1);
  const parts = path.startsWith('/') ? [] : cwd.split('/').filter(Boolean);
  for (const seg of path.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return '/' + parts.join('/');
}

export function lookup(root, abs) {
  let node = root;
  for (const seg of abs.split('/').filter(Boolean)) {
    if (node.kind !== 'dir' || !Object.hasOwn(node.children, seg)) return null;
    node = node.children[seg];
  }
  return node;
}

export function displayPath(abs) {
  if (abs === HOME) return '~';
  return abs.startsWith(HOME + '/') ? '~' + abs.slice(HOME.length) : abs;
}

export function walk(node, path = '') {
  if (node.kind !== 'dir') return [path];
  return Object.entries(node.children).flatMap(([name, child]) => [
    ...(child.kind === 'dir' ? [`${path}/${name}`] : []),
    ...walk(child, `${path}/${name}`),
  ]);
}
