// rm -rf / --no-preserve-root: deletion log → the screen eats itself → kernel panic → restored.

import { PANIC, RESTORED } from '../content.js';
import { decrypt, glitch, Rng } from '../effects.js';

const SYSTEM = [
  '/boot/vmlinuz-linux', '/boot/initramfs-linux.img', '/etc/fstab', '/etc/passwd', '/etc/shadow',
  '/etc/hostname', '/etc/pacman.conf', '/etc/systemd/system', '/usr/bin/bash', '/usr/bin/pacman',
  '/usr/bin/sudo', '/usr/bin/nvim', '/usr/bin/cargo', '/usr/bin/rustc', '/usr/lib/libc.so.6',
  '/usr/lib/libstdc++.so.6', '/usr/lib/systemd/systemd', '/usr/share/fonts', '/usr/share/man',
  '/var/log/journal', '/var/cache/pacman/pkg', '/var/lib/pacman/local', '/home', '/opt', '/srv',
  '/tmp', '/mnt', '/dev/sda1', '/proc/1/status', '/sys/firmware',
];

const sleep = ms => new Promise(r => setTimeout(r, ms));

/** `print(lines)` is the terminal's printer; `screen` is the element holding its lines. */
/** `windows`: the desktop's window frames, oldest first; `bar`: Waybar. Both are taken down too. */
export async function runRmrf({ paths, print, screen, windows = [], bar = null, reduced }) {
  let skip = false; // set by any key or tap: jump to the restore notice
  const ff = () => { skip = true; };
  document.addEventListener('keydown', ff, true);
  document.addEventListener('pointerdown', ff, true);
  const rng = new Rng(Date.now());
  const overlay = document.createElement('div');
  overlay.className = 'boot log rmrf';

  try {
    // 1. Deletion log: files before their directories, like rm -r.
    if (!skip && !reduced) {
      const all = [...paths].reverse().concat(SYSTEM);
      const isDir = p => all.some(q => q.startsWith(p + '/'));
      const removed = all.map(p => [{ t: `removed ${isDir(p) ? 'directory ' : ''}'${p}'`, c: 'dim' }]);
      for (let i = 0; i < removed.length && !skip; i += 3) {
        print(removed.slice(i, i + 3));
        await sleep(16);
      }
    }

    // 2. The screen eats itself, bottom-up.
    if (!skip && !reduced) {
      const lines = [...screen.querySelectorAll('.line')];
      for (let frame = 0; lines.length && !skip; frame++) {
        const n = Math.max(1, Math.ceil(lines.length / 12));
        for (const line of lines.splice(-n)) line.remove();
        for (const line of lines.slice(-40)) line.textContent = glitch(line.textContent, 0.25, rng);
        await sleep(33);
      }
    }

    // 2b. Then the desktop: each window glitches out, newest first, then the bar.
    for (const frame of [...windows].reverse()) {
      if (!frame.hidden && !skip && !reduced) {
        for (let i = 0; i < 6 && !skip; i++) {
          for (const n of frame.querySelectorAll('.line, .name, .t, .blurb')) n.textContent = glitch(n.textContent, 0.3, rng);
          frame.style.opacity = String(1 - i / 6);
          await sleep(40);
        }
      }
      frame.remove();
    }
    if (bar) bar.style.visibility = 'hidden';

    // 3. Kernel panic.
    document.body.append(overlay);
    if (!skip) {
      for (const text of PANIC) {
        const div = document.createElement('div');
        div.className = 'line red';
        div.textContent = text;
        overlay.append(div);
        if (!reduced) await sleep(skip ? 0 : 70);
      }
      for (let i = 0; i < 24 && !skip; i++) await sleep(50);
    }

    // 4. Black, then the restore notice decrypts in.
    overlay.replaceChildren();
    overlay.className = 'boot rmrf';
    const msg = document.createElement('div');
    msg.className = 'restored';
    overlay.append(msg);
    const start = performance.now();
    for (;;) {
      const p = skip || reduced ? 1 : (performance.now() - start) / 1500;
      msg.textContent = decrypt(RESTORED, p, rng);
      if (p >= 1) break;
      await sleep(33);
    }
    await sleep(1200);
  } finally {
    document.removeEventListener('keydown', ff, true);
    document.removeEventListener('pointerdown', ff, true);
    overlay.remove();
  }
}
