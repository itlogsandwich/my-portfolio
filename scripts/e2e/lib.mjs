// Shared selectors and steps for the checks. When the UI's structure changes, change it here.
import { KEY } from './drive.mjs';

export const INPUT = `document.querySelector('.win.focused .row input')`;
export const LINES = `[...document.querySelectorAll('.win.focused .term .line')].map(l => l.textContent)`;
/** The prompt is visible, focused and empty. */
export const READY = `!document.querySelector('.boot') && !!${INPUT} && !${INPUT}.closest('.row').hidden && document.activeElement === ${INPUT} && !${INPUT}.value`;
/** READY, and the automatic `ls` has finished. */
export const SETTLED = `${READY} && [...document.querySelectorAll('button.seg')].some(e => e.textContent === 'DO_NOT_RUN*')`;
export const seg = text => `[...document.querySelectorAll('.win.focused button.seg')].filter(e => e.textContent === ${JSON.stringify(text)}).at(-1)`;
export const WINS = `[...document.querySelectorAll('.win:not([hidden])')]`;

/** The landing layout is up: terminal (auto `ls` done) | Files, Files focused. */
export const LANDED = `!document.querySelector('.boot') && !!document.querySelector('.win.focused .files') && [...document.querySelectorAll('button.seg')].some(e => e.textContent === 'DO_NOT_RUN*')`;
export const TERM_INPUT = `[...document.querySelectorAll('.win:not([hidden])')].find(w => w.querySelector('.term'))?.querySelector('.row input')`;
export const TERM_LINES = `[...[...document.querySelectorAll('.win:not([hidden])')].find(w => w.querySelector('.term'))?.querySelectorAll('.term .line') ?? []].map(l => l.textContent)`;

/** Click into the landing terminal and wait until its prompt is ready. */
export async function focusTerminal(b) {
  await b.click(`[...document.querySelectorAll('.win:not([hidden])')].find(w => w.querySelector('.term')).querySelector('.term')`);
  return b.until(SETTLED, 4000);
}

/** A browser that has already broken in once: lands straight on the desktop. */
export async function rooted(ctx, opts, { terminal = true } = {}) {
  const b = await ctx.launch(opts);
  await b.go(ctx.base);
  await b.eval(`localStorage.setItem('rooted', '1')`);
  await b.go(ctx.base);
  // landing: terminal (auto `ls`) | Files (focused). Most checks want the terminal focused.
  await b.until(LANDED, 8000);
  if (terminal) await focusTerminal(b);
  return b;
}

export async function run(b, cmd) {
  await b.until(READY, 5000);
  await b.keys(cmd);
  await b.keys([KEY.Enter]);
  await b.sleep(250);
}

export const tail = async (b, n) => (await b.eval(LINES)).slice(-n);
