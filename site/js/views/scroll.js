// Shared bits for full-screen views: the overlay itself and vim-style scrolling keys.

/** Mounts a full-screen view; resolves `closed` after close(). Keys go to onKey while open. */
export function mountView(className, onKey) {
  const root = document.createElement('div');
  root.className = `view ${className}`;
  root.tabIndex = -1;
  const body = document.createElement('div');
  body.className = 'body';
  const footer = document.createElement('div');
  footer.className = 'footer';
  root.append(body, footer);
  document.body.append(root);
  root.focus({ preventScroll: true });

  let done;
  const closed = new Promise(r => { done = r; });
  const listener = e => onKey(e);
  document.addEventListener('keydown', listener, true);
  const close = () => {
    document.removeEventListener('keydown', listener, true);
    root.remove();
    done();
  };
  return { root, body, footer, close, closed };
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
