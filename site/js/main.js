import * as content from './content.js';
import { createShell } from './shell.js';
import { createTerm } from './term.js';
import { runBoot } from './views/boot.js';
import { HOME } from './fs.js';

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
    case 'reboot':
      setRooted(false);
      await boot();
      break;
    default:
      console.log('TODO', action);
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
