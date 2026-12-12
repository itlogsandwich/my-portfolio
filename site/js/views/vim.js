// A read-only vim that is, faithfully, hard to leave.

import { exCommand } from '../vimcmd.js';
import { mountView, createScrollKeys, button } from './scroll.js';

const CTRL_C_HINT = 'Type  :qa  and press <Enter> to exit Vim';
const TRAPPED = '[CONTAINMENT NOTE] Subject is trapped in vim. Do not assist.';

export function openVim(host, name, lines, { onTrapped } = {}) {
  let scrollKeys;
  let cmd = null; // null = normal mode, string = typing after ':'
  let lastZ = false;
  let failures = 0;

  const view = mountView(host, 'vim', onKey);
  const { body, footer } = view;
  scrollKeys = createScrollKeys(body);

  const width = String(Math.max(lines.length, 1)).length + 1;
  body.textContent = '';
  lines.forEach((text, i) => {
    const row = document.createElement('div');
    const ln = document.createElement('span');
    ln.className = 'ln';
    ln.textContent = String(i + 1).padStart(width) + ' ';
    row.append(ln, text);
    body.append(row);
  });
  const filler = document.createElement('div');
  filler.className = 'tilde';
  body.append(filler);
  const fill = () => {
    const lh = parseFloat(getComputedStyle(body).lineHeight) || 20;
    const rows = Math.max(0, Math.floor(body.clientHeight / lh) - lines.length - 1);
    filler.textContent = '~\n'.repeat(rows).trimEnd();
  };
  requestAnimationFrame(fill);

  const note = document.createElement('div');
  note.className = 'red note';
  note.hidden = true;
  note.textContent = TRAPPED;
  const status = document.createElement('div');
  status.className = 'status-bar';
  const statusText = document.createElement('span');
  statusText.textContent = `"${name}" [readonly] ${lines.length}L`;
  status.append(statusText, button('[:q]', () => view.close()));
  const cmdline = document.createElement('div');
  cmdline.className = 'cmdline';
  footer.append(note, status, cmdline);

  const message = (text, error = false) => {
    cmdline.textContent = text;
    cmdline.classList.toggle('red', error);
  };
  const fail = () => {
    failures++;
    if (failures >= 3 && note.hidden) {
      note.hidden = false;
      onTrapped?.();
    }
  };

  function onKey(e) {
    if (e.key === 'Shift') return; // ZZ is typed with Shift held or re-pressed
    if (e.ctrlKey && e.key === 'c') {
      e.preventDefault();
      cmd = null;
      message(CTRL_C_HINT);
      fail();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (cmd !== null) {
      e.preventDefault();
      if (e.key === 'Enter') {
        const r = exCommand(cmd, name);
        cmd = null;
        if (r.exit) { view.close(); return; }
        message(r.msg ?? '', r.error);
        if (r.error) fail();
      } else if (e.key === 'Escape') {
        cmd = null;
        message('');
      } else if (e.key === 'Backspace') {
        if (!cmd) { cmd = null; message(''); } else { cmd = cmd.slice(0, -1); message(':' + cmd); }
      } else if (e.key.length === 1) {
        cmd += e.key;
        message(':' + cmd);
      }
      return;
    }
    if (e.key === ':') { e.preventDefault(); cmd = ''; message(':'); return; }
    if (e.key === 'Z' && lastZ) { e.preventDefault(); view.close(); return; }
    if (e.key === 'Q' && lastZ) { e.preventDefault(); view.close(); return; }
    lastZ = e.key === 'Z';
    if (e.key === 'Escape') { e.preventDefault(); fail(); return; }
    scrollKeys(e);
  }

  return { key: view.key, closed: view.closed, close: view.close };
}
