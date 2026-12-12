// Runs DO_NOT_RUN (the Rust/WASM dossier) in an iframe inside `host`.
// Returns { key, closed }: closed resolves true on a normal exit, false if it could not load.

import { mountView, button } from './scroll.js';

const SRC = 'do_not_run/index.html';
// Counted from the iframe's load event, so a slow wasm download isn't mistaken for a failure.
const READY_TIMEOUT_MS = 15000;
const FORWARD = new Set(['1', '2', '3', 'q', 'p', 'h', 'l', 'Escape']);

export function openDnr(host, { onFrameKey, onReady, onSecret, canFocus = () => true } = {}) {
  let key = () => false;
  let close = () => {};

  const closed = (async () => {
    try {
      const res = await fetch(SRC, { cache: 'no-store' });
      if (!res.ok) return false;
    } catch {
      return false;
    }

    let frame;
    const send = k => {
      frame.contentWindow?.postMessage({ dnr: 'key', key: k }, '*');
      frame.focus();
    };

    // Keys reach the parent only when focus left the iframe (e.g. after a button click).
    const view = mountView(host, 'dnr', e => {
      if (FORWARD.has(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); send(e.key); return true; }
      return false;
    }, { focus: canFocus() });
    key = view.key;
    close = view.close;
    frame = document.createElement('iframe');
    Object.assign(frame, { src: SRC, title: 'DO_NOT_RUN' });
    const loading = document.createElement('div');
    loading.className = 'loading dim';
    loading.textContent = 'loading DO_NOT_RUN …';
    view.body.append(frame, loading);
    for (const k of ['1', '2', '3']) view.footer.append(button(`[${k}]`, () => send(k)));
    view.footer.append(button('[q] quit', () => send('q')));

    let result = false;
    let timer;
    const onMessage = e => {
      if (e.source !== frame.contentWindow) return;
      if (e.data === 'dnr:ready') {
        clearTimeout(timer);
        loading.remove();
        if (canFocus()) frame.focus();
        onReady?.();
      } else if (e.data === 'dnr:secret') {
        onSecret?.();
      } else if (e.data === 'dnr:exit') {
        result = true;
        view.close();
      }
    };
    addEventListener('message', onMessage);
    frame.addEventListener('load', () => {
      if (canFocus()) frame.focus();
      // Same-origin frame: the desktop still sees its mod+… shortcuts.
      if (onFrameKey) frame.contentWindow.addEventListener('keydown', onFrameKey, true);
      if (loading.isConnected) timer = setTimeout(view.close, READY_TIMEOUT_MS);
    });

    await view.closed;
    clearTimeout(timer);
    removeEventListener('message', onMessage);
    return result;
  })();

  return { key: e => key(e), closed, close: () => close() };
}
