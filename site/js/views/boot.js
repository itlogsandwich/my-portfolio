// Plymouth-style unlock → ACCESS DENIED → exploit log. Resolves when the shell may start.

import { BOOT_LOG, SYSTEMD } from '../content.js';
import { redaction, Rng } from '../effects.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const IDLE_HINT_MS = 4000;

function logLine(text) {
  const div = document.createElement('div');
  div.className = 'line';
  const m = text.match(/^(\[[^\]]*\])(.*?)( OK)?$/);
  const tag = document.createElement('span');
  tag.className = /!!/.test(m[1]) ? 'red' : /OK/.test(m[1]) ? 'ok' : 'dim';
  const rest = document.createElement('span');
  const ok = document.createElement('span');
  ok.className = 'ok';
  div.append(tag, rest, ok);
  const parts = [[tag, m[1]], [rest, m[2]], [ok, m[3] ?? '']];
  return { div, parts };
}

/**
 * mode 'full': passphrase → ACCESS DENIED → exploit log. 'returning': one cached-exploit line.
 * 'lock': the passphrase screen alone, over the live desktop; any passphrase unlocks.
 */
export async function runBoot(host, { mode = 'full', reduced }) {
  const root = document.createElement('div');
  root.className = 'boot';
  host.append(root);
  try {
    if (mode === 'lock') {
      await unlock(root, reduced, { deny: false });
      return;
    }
    if (mode === 'returning') {
      root.classList.add('log');
      const { div, parts } = logLine('[ OK ] root shell obtained (cached exploit)');
      for (const [el, t] of parts) el.textContent = t;
      root.append(div);
      await sleep(reduced ? 300 : 700);
      return;
    }
    await unlock(root, reduced);
    await exploitLog(root, reduced);
  } finally {
    root.remove();
  }
}

function unlock(root, reduced, { deny = true } = {}) {
  root.innerHTML = `
    <div class="plymouth">
      <div class="logo" aria-hidden="true"></div>
      <button type="button" class="field" aria-label="passphrase"><span class="dots"></span><span class="cursor">▌</span></button>
      <div class="caption">Enter passphrase for /dev/███</div>
      <div class="hint dim" hidden>(type anything, press Enter)</div>
      <div class="denied red" hidden>ACCESS DENIED</div>
      <input class="sink" aria-label="passphrase" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">
    </div>`;
  const $ = s => root.querySelector(s);
  const logo = $('.logo');
  const field = $('.field');
  const dotsEl = $('.dots');
  const hint = $('.hint');
  const sink = $('.sink');
  const rng = new Rng(Date.now());
  let dots = 0;
  let idle;

  const drawLogo = () => {
    const bar = n => redaction(n, !reduced && rng.chance(0.03), rng);
    logo.textContent = `▐${bar(1)}▌ ${bar(3)} ▐${bar(1)}▌`;
  };
  drawLogo();
  const flicker = reduced ? null : setInterval(drawLogo, 66);

  const resetIdle = () => {
    hint.hidden = true;
    clearTimeout(idle);
    idle = setTimeout(() => { hint.hidden = false; }, IDLE_HINT_MS);
  };
  resetIdle();
  sink.focus({ preventScroll: true });

  return new Promise(resolve => {
    const draw = () => { dotsEl.textContent = '•'.repeat(Math.min(dots, 24)); };

    async function submit() {
      if (dots === 0) return;
      sink.disabled = true;
      clearTimeout(idle);
      hint.hidden = true;
      if (deny) {
        field.classList.add('shake');
        $('.denied').hidden = false;
        await sleep(reduced ? 300 : 900);
      }
      clearInterval(flicker);
      document.removeEventListener('keydown', refocus, true);
      resolve();
    }

    // Phones send 'input' events (keydown is often 'Unidentified'); desktops send both.
    sink.addEventListener('input', e => {
      dots = e.inputType === 'deleteContentBackward' ? Math.max(0, dots - 1) : dots + 1;
      sink.value = '';
      draw();
      resetIdle();
    });
    sink.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
      else if (e.key === 'Backspace' && !sink.value) { dots = Math.max(0, dots - 1); draw(); }
    });
    const addDot = () => { dots++; draw(); resetIdle(); };
    // A tap is a keystroke too (mouse-only and phone visitors); a tap on a filled field submits.
    field.addEventListener('click', () => {
      if (dots > 0) submit();
      else addDot();
      sink.focus({ preventScroll: true });
    });
    root.addEventListener('pointerdown', e => {
      if (sink.disabled || e.target.closest('.field')) return;
      addDot();
      setTimeout(() => sink.focus({ preventScroll: true }));
    });
    const refocus = () => { if (!sink.disabled && document.activeElement !== sink) sink.focus({ preventScroll: true }); };
    document.addEventListener('keydown', refocus, true);
  });
}

async function exploitLog(root, reduced) {
  root.replaceChildren();
  root.classList.add('log');
  let skip = reduced;
  const ff = () => { skip = true; };
  document.addEventListener('keydown', ff, true);
  root.addEventListener('pointerdown', ff);
  try {
    for (const text of BOOT_LOG) {
      const { div, parts } = logLine(text);
      root.append(div);
      for (const [el, t] of parts) {
        for (const ch of t) {
          el.textContent += ch;
          if (!skip) await sleep(9);
        }
      }
      if (!skip) await sleep(140);
    }
    for (const text of SYSTEMD) {
      const { div, parts } = logLine(text);
      for (const [el, t] of parts) el.textContent = t;
      root.append(div);
      if (!skip) await sleep(110);
    }
    await sleep(skip ? 150 : 450);
  } finally {
    document.removeEventListener('keydown', ff, true);
  }
}
