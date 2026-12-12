// Port of the dossier's effects.rs: same glyphs, same xorshift, same behaviour.

export const GLYPHS = [
  '#', '$', '%', '&', '@', '*', '+', '=', '?', '/', '\\', '|', '<', '>', '~', '░', '▒', '▓',
];

const M = (1n << 64n) - 1n;

/** xorshift64: enough randomness for visual noise. */
export class Rng {
  constructor(seed) {
    const s = BigInt(seed) & M;
    this.s = s === 0n ? 0x9E3779B97F4A7C15n : s;
  }

  next() {
    let x = this.s;
    x ^= (x << 13n) & M;
    x ^= x >> 7n;
    x ^= (x << 17n) & M;
    return (this.s = x);
  }

  glyph() {
    return GLYPHS[Number(this.next() % BigInt(GLYPHS.length))];
  }

  chance(p) {
    return Number(this.next() % 10000n) / 10000 < p;
  }
}

export function decrypt(text, progress, rng) {
  const chars = [...text];
  const shown = Math.round(Math.min(Math.max(progress, 0), 1) * chars.length);
  return chars.map((c, i) => (i < shown || c === ' ' ? c : rng.glyph())).join('');
}

export function redaction(len, flicker, rng) {
  let out = '';
  for (let i = 0; i < len; i++) out += flicker && rng.chance(0.3) ? rng.glyph() : '█';
  return out;
}

export function glitch(text, intensity, rng) {
  return [...text].map(c => (c !== ' ' && rng.chance(intensity) ? rng.glyph() : c)).join('');
}
