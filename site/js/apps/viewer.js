// Project viewer window: the existing viewer view; closing it closes the window.

import { openViewer } from '../views/viewer.js';

export function createViewerApp(host, ctx, { project }) {
  const v = openViewer(host, project, { reduced: ctx.reduced });
  ctx.discover?.(`project:${project.id}`);
  v.closed.then(() => ctx.close());
  return {
    title: `${project.title} — viewer`,
    focus() { host.querySelector('.view')?.focus({ preventScroll: true }); },
    key: e => v.key(e),
    destroy() { v.close(); },
  };
}
