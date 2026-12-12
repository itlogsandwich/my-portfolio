// Runs DO_NOT_RUN (the Rust/WASM dossier) in an iframe. Resolves true on a normal exit,
// false if it could not be loaded.

import { mountView, button } from './scroll.js';

const SRC = 'do_not_run/index.html';
// Counted from the iframe's load event, so a slow wasm download isn't mistaken for a failure.
const READY_TIMEOUT_MS = 15000;
const FORWARD = new Set(['1', '2', '3', 'q', 'p', 'h', 'l', 'Escape']);

export async function openDnr() {
  try {
    const res = await fetch(SRC, { cache: 'no-store' });
    if (!res.ok) return false;
  } catch {
    return false;
  }

  let frame;
  const send = key => {
    frame.contentWindow?.postMessage({ dnr: 'key', key }, '*');
    frame.focus();
  };

  // Keys reach the parent only when focus left the iframe (e.g. after a button click).
  const view = mountView('dnr', e => {
    if (FORWARD.has(e.key) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); send(e.key); }
  });
  frame = document.createElement('iframe');
  Object.assign(frame, { src: SRC, title: 'DO_NOT_RUN' });
  const loading = document.createElement('div');
  loading.className = 'loading dim';
  loading.textContent = 'loading DO_NOT_RUN …';
  view.body.append(frame, loading);
  for (const key of ['1', '2', '3']) view.footer.append(button(`[${key}]`, () => send(key)));
  view.footer.append(button('[q] quit', () => send('q')));

  let result = false;
  let timer;
  const onMessage = e => {
    if (e.source !== frame.contentWindow) return;
    if (e.data === 'dnr:ready') {
      clearTimeout(timer);
      loading.remove();
      frame.focus();
    } else if (e.data === 'dnr:exit') {
      result = true;
      view.close();
    }
  };
  addEventListener('message', onMessage);
  frame.addEventListener('load', () => {
    frame.focus();
    if (loading.isConnected) timer = setTimeout(view.close, READY_TIMEOUT_MS);
  });

  await view.closed;
  clearTimeout(timer);
  removeEventListener('message', onMessage);
  return result;
}
