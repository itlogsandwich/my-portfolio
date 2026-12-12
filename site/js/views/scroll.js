// Shared bits for views: the overlay itself and vim-style scrolling keys.

/**
 * Mounts a view filling `host`; resolves `closed` after close(). It adds no global listeners:
 * whoever owns the keyboard calls `key(e)` while the view is open.
 */
export function mountView(host, className, onKey = () => false, { focus = true } = {}) {
  const root = document.createElement('div');
  root.className = `view ${className}`;
  root.tabIndex = -1;
  const body = document.createElement('div');
  body.className = 'body';
  const footer = document.createElement('div');
  footer.className = 'footer';
  root.append(body, footer);
  host.append(root);
  if (focus) root.focus({ preventScroll: true });

  let done;
  let open = true;
  const closed = new Promise(r => { done = r; });
  const close = () => {
    if (!open) return;
    open = false;
    root.remove();
    done();
  };
  const key = e => (open ? onKey(e) !== false : false);
  return { root, body, footer, close, closed, key };
}

/** j/k/arrows one line, space/PageDown/PageUp/b a page, gg top, G bottom. */
export function createScrollKeys(scroller) {
  let lastG = 0;
  return e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    const line = parseFloat(getComputedStyle(scroller).lineHeight) || 20;
    const page = scroller.clientHeight - line;
    switch (e.key) {
      case 'j': case 'ArrowDown': scroller.scrollTop += line; break;
      case 'k': case 'ArrowUp': scroller.scrollTop -= line; break;
      case ' ': case 'f': case 'PageDown': scroller.scrollTop += page; break;
      case 'b': case 'PageUp': scroller.scrollTop -= page; break;
      case 'G': case 'End': scroller.scrollTop = scroller.scrollHeight; break;
      case 'Home': scroller.scrollTop = 0; break;
      case 'g':
        if (Date.now() - lastG < 500) { scroller.scrollTop = 0; lastG = 0; } else lastG = Date.now();
        break;
      default: return false;
    }
    e.preventDefault();
    return true;
  };
}

export function button(label, onClick, className = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `key ${className}`.trim();
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}
