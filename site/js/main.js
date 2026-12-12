import * as content from './content.js';
import { createShell } from './shell.js';
import { createTerm } from './term.js';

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

startShell();
