// less: a plain pager.

import { mountView, createScrollKeys, button } from './scroll.js';

export function openLess(host, name, lines) {
  let scrollKeys;
  const view = mountView(host, 'less', e => {
    if (e.key === 'q' || e.key === 'Escape') { e.preventDefault(); view.close(); return; }
    scrollKeys(e);
  });
  const { body, footer } = view;
  scrollKeys = createScrollKeys(body);
  body.textContent = lines.join('\n');

  const status = document.createElement('span');
  status.className = 'status';
  const update = () => {
    const atEnd = body.scrollTop + body.clientHeight >= body.scrollHeight - 2;
    status.textContent = atEnd ? '(END)' : body.scrollTop === 0 ? name : ':';
  };
  body.addEventListener('scroll', update);
  footer.append(status, button('[q] back', () => view.close()));
  update();

  return { key: view.key, closed: view.closed, close: view.close };
}
