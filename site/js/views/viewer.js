// Project viewer: decrypting title, blurb, screenshot (or a redaction), links.

import { decrypt, Rng } from '../effects.js';
import { mountView, createScrollKeys, button } from './scroll.js';

export function openViewer(host, project, { reduced }) {
  const links = [
    project.repo && { key: 'r', label: '[r] repo', href: project.repo },
    project.site && { key: 'w', label: '[w] website', href: project.site },
  ].filter(Boolean);

  let scrollKeys;
  const view = mountView(host, 'viewer', e => {
    if (e.key === 'q' || e.key === 'Escape') { e.preventDefault(); view.close(); return; }
    const link = links.find(l => l.key === e.key && !e.ctrlKey && !e.metaKey);
    if (link) { e.preventDefault(); window.open(link.href, '_blank', 'noopener'); return; }
    scrollKeys(e);
  });
  const { body, footer } = view;
  scrollKeys = createScrollKeys(body);

  const path = document.createElement('div');
  path.className = 'dim';
  path.textContent = `~/projects/${project.id}/README.md`;
  const title = document.createElement('h1');
  title.className = 'title red';
  const blurb = document.createElement('div');
  blurb.className = 'blurb';
  blurb.textContent = project.blurb.join('\n');
  const stack = document.createElement('div');
  stack.className = 'dim';
  stack.textContent = `stack: ${project.stack}`;

  const figure = document.createElement('figure');
  if (project.img) {
    const img = document.createElement('img');
    Object.assign(img, { src: project.img, alt: `${project.title} ${project.logo ? 'logo' : 'screenshot'}`, loading: 'lazy' });
    if (project.logo) img.className = 'logo';
    figure.append(img);
  } else {
    figure.className = 'redacted';
    figure.textContent = '[ IMAGE PENDING DECLASSIFICATION ]';
  }
  body.append(path, title, blurb, stack, figure);

  for (const l of links) {
    const a = document.createElement('a');
    Object.assign(a, { href: l.href, target: '_blank', rel: 'noopener', className: 'key', textContent: l.label });
    footer.append(a);
  }
  if (!links.length) {
    const r = document.createElement('span');
    r.className = 'red';
    r.textContent = '[ LINKS RESTRICTED ]';
    footer.append(r);
  }
  footer.append(button('[q] back', () => view.close()));

  // Title decrypts in over ~1 s.
  const rng = new Rng(Date.now());
  const start = performance.now();
  const tick = () => {
    const p = reduced ? 1 : (performance.now() - start) / 1000;
    title.textContent = decrypt(project.title, p, rng);
    if (p < 1 && title.isConnected) requestAnimationFrame(tick);
  };
  tick();

  return { key: view.key, closed: view.closed, close: view.close };
}
