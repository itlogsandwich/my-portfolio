// Minimal Firefox WebDriver BiDi driver for the browser checks. No dependencies: Node 24's
// built-in WebSocket talks to Firefox's --remote-debugging-port.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const FIREFOX = process.env.FIREFOX || 'C:/Program Files/Mozilla Firefox/firefox.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));

export const KEY = {
  Enter: '\uE007', Tab: '\uE004', Esc: '\uE00C', Up: '\uE013', Down: '\uE015', Left: '\uE012',
  Right: '\uE014', Ctrl: '\uE009', Alt: '\uE00A', Shift: '\uE008', Backspace: '\uE003',
};

/** Every Firefox this process started, so the runner can kill them after a hang. */
export const launched = new Set();

export function killAll() {
  for (const p of launched) { try { p.kill(); } catch { /* gone */ } }
  launched.clear();
}

export function freePort() {
  return new Promise((res, rej) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); });
    s.on('error', rej);
  });
}

const SEND_TIMEOUT_MS = 30000; // Firefox that stops answering fails the step instead of hanging the run

/** Starts headless Firefox; a launch that doesn't answer (it happens under load) is retried. */
export async function launch(opts = {}) {
  let last;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await launchOnce(opts);
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

async function launchOnce({ width = 1100, height = 700 } = {}) {
  const port = await freePort();
  const profile = mkdtempSync(join(tmpdir(), 'ffp-'));
  const proc = spawn(FIREFOX, ['--headless', '--remote-debugging-port', String(port), '--profile', profile, '--no-remote'], { stdio: 'ignore' });
  launched.add(proc);
  proc.on('exit', () => launched.delete(proc));
  let ws;
  for (let i = 0; i < 100; i++) {
    try {
      ws = new WebSocket(`ws://127.0.0.1:${port}/session`);
      await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
      break;
    } catch { ws = null; await sleep(200); }
  }
  if (!ws) { proc.kill(); throw new Error(`could not connect to Firefox (${FIREFOX})`); }
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = m => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.type === 'error' ? rej(new Error(msg.error + ': ' + msg.message)) : res(msg.result);
    } else events.push(msg);
  };
  ws.onclose = () => { for (const { rej } of pending.values()) rej(new Error('Firefox connection closed')); pending.clear(); };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const n = ++id;
    const timer = setTimeout(() => { pending.delete(n); rej(new Error(`${method}: no answer in ${SEND_TIMEOUT_MS / 1000} s`)); }, SEND_TIMEOUT_MS);
    pending.set(n, { res: v => { clearTimeout(timer); res(v); }, rej: e => { clearTimeout(timer); rej(e); } });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  let context;
  try {
    await send('session.new', { capabilities: {} });
    await send('session.subscribe', { events: ['log.entryAdded'] });
    ({ context } = await send('browsingContext.create', { type: 'tab' }));
    await send('browsingContext.setViewport', { context, viewport: { width, height } });
  } catch (e) {
    try { ws.close(); } catch { /* already closed */ }
    proc.kill();
    throw e;
  }

  const pointer = actions => send('input.performActions', {
    context, actions: [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions }],
  });

  const b = {
    events,
    send,
    sleep,
    async go(url) { await send('browsingContext.navigate', { context, url, wait: 'complete' }); },
    async eval(expression) {
      const wrapped = `(async () => JSON.stringify(await (${expression})) ?? 'null')()`;
      const r = await send('script.evaluate', { expression: wrapped, target: { context }, awaitPromise: true, resultOwnership: 'none' });
      if (r.type === 'exception') throw new Error('page exception: ' + JSON.stringify(r.exceptionDetails.text) + ' in ' + expression.slice(0, 120));
      return JSON.parse(r.result.value);
    },
    async until(expr, ms = 10000) {
      const t = Date.now();
      while (Date.now() - t < ms) {
        if (await b.eval(expr)) return true;
        await sleep(50);
      }
      return false;
    },
    async keys(seq) {
      const actions = [];
      for (const k of Array.isArray(seq) ? seq : [...seq]) actions.push({ type: 'keyDown', value: k }, { type: 'keyUp', value: k });
      await send('input.performActions', { context, actions: [{ type: 'key', id: 'kb', actions }] });
    },
    /** Press modifiers (array or one) together with key, e.g. chord(KEY.Alt, 'q') or chord([KEY.Alt, KEY.Shift], '3'). */
    async chord(mods, key) {
      const ms = Array.isArray(mods) ? mods : [mods];
      await send('input.performActions', { context, actions: [{ type: 'key', id: 'kb', actions: [
        ...ms.map(m => ({ type: 'keyDown', value: m })), { type: 'keyDown', value: key }, { type: 'keyUp', value: key },
        ...ms.reverse().map(m => ({ type: 'keyUp', value: m })),
      ] }] });
    },
    async click(selector, { double = false } = {}) {
      const r = await b.eval(`(() => { const e = ${selector}; if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
      if (!r) throw new Error('no element: ' + selector);
      const [x, y] = r.map(v => Math.round(v));
      const press = [{ type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }];
      await pointer([{ type: 'pointerMove', x, y }, ...press, ...(double ? press : [])]);
    },
    async move(x, y) { await pointer([{ type: 'pointerMove', x: Math.round(x), y: Math.round(y) }]); },
    async shot(path) {
      const r = await send('browsingContext.captureScreenshot', { context });
      writeFileSync(path, Buffer.from(r.data, 'base64'));
    },
    async viewport(width, height) { await send('browsingContext.setViewport', { context, viewport: { width, height } }); },
    async addPreload(fnSource) { await send('script.addPreloadScript', { functionDeclaration: fnSource }); },
    consoleErrors() {
      return events.filter(e => e.method === 'log.entryAdded' && e.params.level === 'error').map(e => e.params.text);
    },
    async close() {
      try { await send('browser.close'); } catch { /* already gone */ }
      proc.kill();
      try { rmSync(profile, { recursive: true, force: true }); } catch { /* Firefox may still hold it */ }
    },
  };
  return b;
}
