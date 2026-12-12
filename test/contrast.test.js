import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// WCAG 2.2 AA 1.4.3: small text needs 4.5:1. Backgrounds: the darkest one, and the wallpaper's
// red glow showing through the translucent windows.
const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
const BACKGROUNDS = ['#070708', '#1a0d10'];

const lum = hex => {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const token = name => css.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`))[1];
const rule = (selector, prop = 'color') => {
  const block = css.match(new RegExp(`${selector.replace(/[.[\]"()]/g, '\\$&')}\\s*\\{([^}]*)\\}`))[1];
  return block.match(new RegExp(`(?:^|[;\\s])${prop}:\\s*(#[0-9a-fA-F]{6})`))[1];
};

const TEXT = {
  '--fg': () => token('--fg'),
  '--dim': () => token('--dim'),
  '--red-text (prompt, errors, titles)': () => token('--red-text'),
  '--blue (folders)': () => token('--blue'),
  '--green (executables)': () => token('--green'),
  '--violet (images)': () => token('--violet'),
  'bar text / occupied workspace': () => rule('.ws.occupied'),
  'empty workspace number': () => rule('.ws'),
  'hint buttons': () => rule('.hint-btn'),
  'Files path, count, status line': () => rule('.files .count'),
  'launcher hints': () => rule('.launcher .hint'),
};

for (const [name, get] of Object.entries(TEXT)) {
  test(`contrast: ${name} ≥ 4.5:1`, () => {
    const fg = get();
    for (const bg of BACKGROUNDS) assert.ok(ratio(fg, bg) >= 4.5, `${name} ${fg} on ${bg}: ${ratio(fg, bg).toFixed(2)}:1`);
  });
}

test('red text is not red alone: every `color:` that uses the accent uses the text variant', () => {
  assert.equal(/(?:^|[;{\s])color:\s*var\(--red\)/.test(css), false);
});
