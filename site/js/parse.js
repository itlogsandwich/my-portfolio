// Command-line parsing: words with quotes, `&&` chains, and spotting `rm -rf /`.

export function tokenize(line) {
  const out = [];
  let cur = null;
  let quote = null;
  for (const ch of line) {
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      cur ??= '';
    } else if (/\s/.test(ch)) {
      if (cur !== null) out.push(cur);
      cur = null;
    } else {
      cur = (cur ?? '') + ch;
    }
  }
  if (cur !== null) out.push(cur);
  return out;
}

export function splitChain(line) {
  const parts = [];
  let start = 0;
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '&' && line[i + 1] === '&') {
      parts.push(line.slice(start, i));
      start = i + 2;
      i++;
    }
  }
  parts.push(line.slice(start));
  return parts.map(p => p.trim()).filter(Boolean);
}

/** 'nuke' = the easter egg, 'refuse' = GNU's failsafe message, 'other' = anything else. */
export function classifyRm(argv) {
  const args = argv.slice(1);
  const recursive = args.some(a => a === '--recursive' || /^-[a-zA-Z]*[rR]/.test(a));
  if (!recursive) return 'other';
  const targets = args.filter(a => !a.startsWith('-'));
  if (targets.includes('/*')) return 'nuke';
  if (!targets.includes('/')) return 'other';
  return args.includes('--no-preserve-root') ? 'nuke' : 'refuse';
}
