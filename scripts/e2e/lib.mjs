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

/** A browser that has already broken in once: lands straight in the shell. */
export async function rooted(ctx, opts) {
  const b = await ctx.launch(opts);
  await b.go(ctx.base);
  await b.eval(`localStorage.setItem('rooted', '1')`);
  await b.go(ctx.base);
  await b.until(SETTLED, 8000);
  return b;
}

export async function run(b, cmd) {
  await b.until(READY, 5000);
  await b.keys(cmd);
  await b.keys([KEY.Enter]);
  await b.sleep(250);
}

export const tail = async (b, n) => (await b.eval(LINES)).slice(-n);
