// Launcher (Walker-style): a search box over everything that can be opened.

import { filterEntries } from '../launcher.js';

/** Opens the launcher in `root`. Returns { key(e), close() }; onPick(entry) fires on Enter or click. */
export function openLauncher(root, entries, { onPick, onClose }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'launcher-backdrop';
  const panel = document.createElement('div');
  panel.className = 'launcher';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Launcher');
  const input = document.createElement('input');
  Object.assign(input, { type: 'text', autocomplete: 'off', spellcheck: false, placeholder: 'search…' });
  input.setAttribute('aria-label', 'Search');
  const list = document.createElement('ul');
  list.setAttribute('role', 'listbox');
  panel.append(input, list);
  backdrop.append(panel);
  root.append(backdrop);

  let shown = entries;
  let selected = 0;
  let open = true;

  function render() {
    list.replaceChildren(...shown.map((entry, i) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(i === selected));
      const b = document.createElement('button');
      b.type = 'button';
      b.tabIndex = -1;
      const label = document.createElement('span');
      label.className = 'label';
      label.textContent = entry.label;
      const hint = document.createElement('span');
      hint.className = 'hint';
      hint.textContent = entry.hint;
      b.append(label, hint);
      b.addEventListener('click', () => pick(entry));
      li.append(b);
      return li;
    }));
    list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }

  function close() {
    if (!open) return;
    open = false;
    backdrop.remove();
    onClose();
  }
  function pick(entry) {
    close();
    onPick(entry);
  }

  input.addEventListener('input', () => {
    shown = filterEntries(entries, input.value);
    selected = 0;
    render();
  });
  backdrop.addEventListener('pointerdown', e => { if (e.target === backdrop) close(); });
  render();
  input.focus({ preventScroll: true });

  return {
    close,
    key(e) {
      const down = e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'j');
      const up = e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'k');
      if (down || up) {
        selected = shown.length ? (selected + (down ? 1 : -1) + shown.length) % shown.length : 0;
        render();
      } else if (e.key === 'Enter') {
        if (shown[selected]) pick(shown[selected]);
      } else if (e.key === 'Escape' || (e.altKey && e.code === 'KeyD')) {
        close();
      } else {
        if (document.activeElement !== input) input.focus({ preventScroll: true });
        return false; // typing goes to the search box
      }
      e.preventDefault();
      e.stopPropagation();
      return true;
    },
  };
}
