import * as content from './content.js';
import { createShell } from './shell.js';
import { createTerm } from './term.js';
import { runBoot } from './views/boot.js';
import { HOME, buildFs, walk } from './fs.js';
import { runRmrf } from './views/rmrf.js';
import { openViewer } from './views/viewer.js';
import { openLess } from './views/less.js';
import { openVim } from './views/vim.js';
import { openDnr } from './views/dnr.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = document.getElementById('term');
const shell = createShell(content);
const term = createTerm(el, {
  onRun,
  onComplete: line => shell.complete(line),
  history: shell.history,
  reduced,
});

async function onRun(line) {
  const r = shell.exec(line);
  term.print(r.lines);
  if (r.action) await handleAction(r.action);
  term.setPrompt(shell.prompt());
}

async function handleAction(action) {
  switch (action.type) {
    case 'clear':
      term.clear();
      break;
    case 'close': // until the desktop exists (Task 8), closing the only terminal = log out
    case 'logout':
      setRooted(false);
      await boot();
      break;
    case 'viewer':
      await inView(() => openViewer(action.project, { reduced }));
      break;
    case 'less':
      await inView(() => openLess(action.name, action.lines));
      break;
    case 'vim':
      await inView(() => openVim(action.name, action.lines));
      break;
    case 'dnr': {
      term.print([[{ t: 'exec ./DO_NOT_RUN …', c: 'dim' }]]);
      let ran = false;
      await inView(async () => { ran = await openDnr(); });
      if (!ran) term.print([[{ t: 'bash: ./DO_NOT_RUN: cannot execute binary file', c: 'red' }]]);
      break;
    }
    case 'rmrf':
      term.setEnabled(false);
      await runRmrf({ paths: walk(buildFs(content)), print: term.print, screen: el, reduced });
      await boot(); // returning visitor: short path back in
      break;
    default:
      console.log('unknown action', action);
  }
}

// Full-screen views own the keyboard; the prompt comes back when they close.
async function inView(open) {
  term.setEnabled(false);
  try {
    await open();
  } finally {
    term.setEnabled(true);
  }
}

async function startShell() {
  term.setPrompt(shell.prompt());
  term.print(shell.banner());
  term.print([[]]);
  term.setEnabled(true);
  await term.typeAndRun('ls');
}

// localStorage can throw (privacy modes); then the full intro just replays.
const isRooted = () => { try { return localStorage.getItem('rooted') === '1'; } catch { return false; } };
const setRooted = on => {
  try { on ? localStorage.setItem('rooted', '1') : localStorage.removeItem('rooted'); } catch { /* ignore */ }
};

async function boot() {
  term.setEnabled(false);
  term.clear();
  shell.cwd = HOME;
  await runBoot(document.body, { returning: isRooted(), reduced });
  setRooted(true);
  await startShell();
}

boot();
