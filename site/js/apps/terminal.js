// Terminal window: a shell of its own. less, vim and DO_NOT_RUN are terminal programs, so they
// run inside this window; GUI things (the project viewer) open as windows of their own.

import { createShell } from '../shell.js';
import { createTerm } from '../term.js';
import { displayPath } from '../fs.js';
import { openLess } from '../views/less.js';
import { openVim } from '../views/vim.js';
import { openDnr } from '../views/dnr.js';

/**
 * @param opts.autoLs     type `ls` after the banner (the landing terminal)
 * @param opts.run        type this command on start (Files and the launcher use it)
 * @param opts.closeOnExit close the window once `run` has finished
 */
export function createTerminalApp(host, ctx, { autoLs = false, run = null, closeOnExit = false } = {}) {
  const shell = createShell(ctx.content);
  const el = document.createElement('div');
  el.className = 'term';
  el.tabIndex = -1;
  host.append(el);
  let sub = null; // the program running inside (less, vim, DO_NOT_RUN): it gets the keys
  let alive = true;

  const title = () => `terminal — ${displayPath(shell.cwd)}`;
  const term = createTerm(el, {
    onRun,
    onComplete: line => shell.complete(line),
    history: shell.history,
    reduced: ctx.reduced,
    coarse: ctx.coarse,
    canFocus: () => ctx.isFocused(),
  });

  async function onRun(line) {
    const r = shell.exec(line);
    term.print(r.lines);
    if (r.action) await handle(r.action);
    if (!alive) return;
    term.setPrompt(shell.prompt());
    ctx.setTitle(title());
  }

  async function inside(open) {
    term.setEnabled(false);
    try {
      sub = open();
      return await sub.closed;
    } finally {
      sub = null;
      if (alive) term.setEnabled(true, { focus: ctx.isFocused() });
    }
  }

  async function handle(action) {
    switch (action.type) {
      case 'clear': term.clear(); break;
      case 'close': ctx.close(); break;
      case 'logout': ctx.logout(); break;
      case 'viewer': ctx.open('viewer', { project: action.project }); break;
      case 'less': await inside(() => openLess(host, action.name, action.lines)); break;
      case 'vim': await inside(() => openVim(host, action.name, action.lines)); break;
      case 'dnr': {
        term.print([[{ t: 'exec ./DO_NOT_RUN …', c: 'dim' }]]);
        const ran = await inside(() => openDnr(host, { onFrameKey: ctx.frameKey }));
        if (!ran && alive) term.print([[{ t: 'bash: ./DO_NOT_RUN: cannot execute binary file', c: 'red' }]]);
        break;
      }
      case 'rmrf': await ctx.rmrf({ print: term.print, screen: el }); break;
      default: console.log('unknown action', action);
    }
  }

  async function start() {
    term.setPrompt(shell.prompt());
    if (!run) {
      term.print(shell.banner());
      term.print([[]]);
    }
    term.setEnabled(true, { focus: ctx.isFocused() });
    if (autoLs) await term.typeAndRun('ls');
    if (run) {
      await term.typeAndRun(run);
      if (closeOnExit && alive) ctx.close();
    }
  }
  start();

  return {
    title: title(),
    focus() {
      if (sub) host.querySelector('.view')?.focus({ preventScroll: true });
      else if (ctx.coarse) el.focus({ preventScroll: true }); // only a direct tap opens the phone keyboard
      else term.focus();
    },
    key(e) {
      return sub ? sub.key(e) : term.key(e);
    },
    destroy() {
      alive = false;
      sub?.close();
      term.destroy();
    },
  };
}
