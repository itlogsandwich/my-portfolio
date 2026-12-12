// The terminal on the page: renders shell output, owns the prompt line, keys and clicks.

import { glitch, Rng } from './effects.js';

export function createTerm(el, { onRun, onComplete, history, reduced = false }) {
  const out = document.createElement('div');
  const row = document.createElement('div');
  const ps = document.createElement('span');
  const input = document.createElement('input');
  row.className = 'row';
  ps.className = 'ps';
  Object.assign(input, { autocomplete: 'off', spellcheck: false, autocapitalize: 'off' });
  input.setAttribute('autocorrect', 'off');
  input.setAttribute('aria-label', 'command');
  input.setAttribute('enterkeyhint', 'go');
  row.append(ps, input);
  el.replaceChildren(out, row);

  // Touch screens: only a direct tap on the terminal opens the keyboard, never a command finishing.
  const coarse = matchMedia('(pointer: coarse)').matches;
  const rng = new Rng(Date.now());
  const glitchers = new Set();
  let busy = 0; // >0 while a command runs; user input is ignored meanwhile
  let enabled = true;
  let hIndex = history.length;

  if (!reduced) {
    setInterval(() => {
      for (const span of glitchers) {
        if (!span.isConnected) { glitchers.delete(span); continue; }
        span.textContent = rng.chance(0.05) ? glitch(span.dataset.text, 0.4, rng) : span.dataset.text;
      }
    }, 33);
  }

  function segEl(s) {
    let node;
    if (s.href) {
      node = document.createElement('a');
      Object.assign(node, { href: s.href, target: '_blank', rel: 'noopener' });
    } else if (s.cmd) {
      node = document.createElement('button');
      node.type = 'button';
      node.addEventListener('click', e => {
        e.stopPropagation();
        if (!busy && enabled) typeAndRun(s.cmd);
      });
    } else {
      node = document.createElement('span');
    }
    node.className = [s.cmd ? 'seg' : '', s.c ?? ''].join(' ').trim();
    if (s.fx === 'glitch') {
      // Screen readers get the static text; the flickering copy is hidden from them.
      const noise = document.createElement('span');
      noise.setAttribute('aria-hidden', 'true');
      noise.dataset.text = noise.textContent = s.t;
      const said = document.createElement('span');
      said.className = 'sr-only';
      said.textContent = s.t;
      node.append(noise, said);
      glitchers.add(noise);
    } else {
      node.textContent = s.t;
    }
    return node;
  }

  function scrollDown() {
    el.scrollTop = el.scrollHeight;
  }

  function print(lines) {
    for (const line of lines) {
      const div = document.createElement('div');
      div.className = 'line';
      div.append(...line.map(segEl));
      out.append(div);
    }
    scrollDown();
  }

  const echo = line => print([[{ t: ps.textContent, c: 'ps' }, { t: ' ' + line }]]);

  async function submit(line) {
    busy++;
    input.value = '';
    hIndex = history.length + 1;
    echo(line);
    try {
      await onRun(line);
    } finally {
      busy--;
      hIndex = history.length;
      scrollDown();
    }
  }

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  async function typeAndRun(cmd) {
    busy++;
    try {
      input.value = '';
      for (const ch of reduced ? [cmd] : cmd) {
        input.value += ch;
        await sleep(22);
      }
    } finally {
      busy--;
    }
    await submit(cmd);
    if (enabled && !coarse) focus();
  }

  function focus() {
    input.focus({ preventScroll: true });
    scrollDown();
  }

  input.addEventListener('keydown', e => {
    if (busy) { e.preventDefault(); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      submit(input.value);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const r = onComplete(input.value);
      if (r.options.length > 1) {
        echo(input.value);
        print([[{ t: r.options.join('  ') }]]);
      }
      input.value = r.line;
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      hIndex = Math.max(0, Math.min(history.length, hIndex + (e.key === 'ArrowUp' ? -1 : 1)));
      input.value = history[hIndex] ?? '';
    } else if (e.ctrlKey && e.key === 'c' && !window.getSelection().toString()) {
      e.preventDefault();
      echo(input.value + '^C');
      input.value = '';
      hIndex = history.length;
    } else if (e.ctrlKey && e.key === 'l') {
      e.preventDefault();
      clear();
    }
  });

  // Tapping the terminal opens the keyboard; keep text selection and links working.
  el.addEventListener('click', e => {
    if (!enabled || window.getSelection().toString()) return;
    // After a link opens its tab, Enter/arrows/Tab must reach the prompt, not the link.
    if (e.target.closest('a')) { if (!coarse) setTimeout(focus); return; }
    if (e.target.closest('button')) return;
    focus();
  });

  // Phones: keep the prompt above the on-screen keyboard (iOS ignores interactive-widget).
  window.visualViewport?.addEventListener('resize', () => {
    el.style.height = Math.round(visualViewport.height) + 'px';
    scrollDown();
  });

  // Focus wandered off (clicked text, came back from a new tab): typing still reaches the prompt.
  document.addEventListener('keydown', e => {
    if (!enabled || document.activeElement === input) return;
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) focus();
  });

  function clear() {
    out.replaceChildren();
  }

  return {
    print,
    clear,
    focus,
    typeAndRun,
    setPrompt(text) {
      ps.textContent = text;
    },
    setEnabled(on) {
      enabled = on;
      row.hidden = !on;
      input.disabled = !on;
      if (on && !coarse) focus();
    },
  };
}
