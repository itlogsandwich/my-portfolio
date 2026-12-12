// The fake bash: pure logic, no DOM. exec() returns lines of segments plus an optional action
// (open a view, clear, reboot, …) that the page carries out.

import { buildFs, resolve, lookup, displayPath, HOME } from './fs.js';
import { tokenize, splitChain, classifyRm } from './parse.js';

const COMMANDS = [
  'ls', 'cd', 'pwd', 'cat', 'less', 'vim', 'vi', 'nvim', 'open', 'xdg-open', 'fastfetch', 'help',
  'clear', 'history', 'echo', 'whoami', 'sudo', 'pacman', 'rm', 'exit', 'logout', 'reboot', 'cowsay',
];

const HELP = [
  ['ls', 'list files', 'ls'],
  ['cd', 'change directory', 'cd ~/projects && ls'],
  ['cat', 'print a file', 'cat ~/about.txt'],
  ['open', 'open a project', 'open ~/projects/stride-hub'],
  ['less', 'page through a file', 'less ~/about.txt'],
  ['vim', 'read a file. good luck leaving', 'vim ~/about.txt'],
  ['DO_NOT_RUN', 'do not', '~/DO_NOT_RUN'],
  ['fastfetch', 'system info', 'fastfetch'],
  ['whoami', 'identity check', 'whoami'],
  ['history', 'what you typed', 'history'],
  ['echo', 'say something', 'echo hello'],
  ['clear', 'clear the screen', 'clear'],
  ['exit', 'close this terminal', 'exit'],
  ['reboot', 'log out and break in again', 'reboot'],
];

const plain = t => [{ t }];
// A text line with any http(s) URLs turned into links.
const linked = t => t.split(/(https?:\/\/\S+)/).filter(Boolean).map(p => (/^https?:\/\//.test(p) ? { t: p, href: p } : { t: p }));
const red = t => [{ t, c: 'red' }];
const ok = (lines = [], action) => ({ lines, action, ok: true });
const fail = (...msgs) => ({ lines: msgs.map(red), ok: false });

export function createShell(content) {
  const root = buildFs(content);
  const host = content.HOST;
  const projectById = id => content.PROJECTS.find(p => p.id === id);
  const at = path => lookup(root, resolve(sh.cwd, path));
  const viewer = id => ({ type: 'viewer', project: projectById(id) });

  function entrySeg(name, node, abs) {
    const disp = displayPath(abs);
    if (node.kind === 'dir') {
      return { t: name + '/', c: 'dir', cmd: node.project ? `open ${disp}` : `cd ${disp} && ls` };
    }
    if (node.kind === 'exec') return { t: name + '*', c: 'exec', cmd: disp };
    return { t: name, c: node.kind === 'image' ? 'image' : undefined, cmd: `cat ${disp}` };
  }

  // Executables first, then directories, then files: what a visitor wants is up front.
  const rank = n => (n.kind === 'exec' ? 0 : n.kind === 'dir' ? 1 : 2);

  function ls(args) {
    const flags = args.filter(a => a.startsWith('-')).join('');
    const target = args.find(a => !a.startsWith('-')) ?? '.';
    const abs = resolve(sh.cwd, target);
    const node = lookup(root, abs);
    if (!node) return fail(`ls: cannot access '${target}': No such file or directory`);
    const entries = node.kind === 'dir'
      ? Object.entries(node.children)
        .filter(([name]) => flags.includes('a') || !name.startsWith('.'))
        .sort(([a, x], [b, y]) => rank(x) - rank(y) || a.localeCompare(b))
        .map(([name, child]) => entrySeg(name, child, abs === '/' ? `/${name}` : `${abs}/${name}`))
      : [entrySeg(target, node, abs)];
    if (!entries.length) return ok();
    if (flags.includes('l')) {
      return ok(entries.map(s => {
        const mode = s.c === 'dir' ? 'dr-xr-xr-x' : s.c === 'exec' ? '-r-xr-xr-x' : '-r--r--r--';
        return [{ t: `${mode} 1 root root  4096 Dec 12 03:14 `, c: 'dim' }, s];
      }));
    }
    return ok([entries.flatMap((s, i) => (i ? [{ t: '  ' }, s] : [s]))]);
  }

  function cd(args) {
    const target = args[0] ?? '~';
    const abs = resolve(sh.cwd, target);
    const node = lookup(root, abs);
    if (!node) return fail(`bash: cd: ${target}: No such file or directory`);
    if (node.kind !== 'dir') return fail(`bash: cd: ${target}: Not a directory`);
    sh.cwd = abs;
    return ok();
  }

  function cat(args) {
    const lines = [];
    for (const target of args) {
      const node = at(target);
      if (!node || node.kind === 'dir') {
        lines.push(red(`cat: ${target}: ${node ? 'Is a directory' : 'No such file or directory'}`));
        return { lines, ok: false };
      }
      if (node.kind === 'image' || (node.project && !node.link)) return ok(lines, viewer(node.project));
      if (node.kind === 'exec') lines.push([{ t: '████████ [BINARY DATA EXPUNGED] ████████', c: 'red' }]);
      else if (node.link) {
        lines.push(...node.lines.map(l => (l.startsWith('http') ? [{ t: l, href: l }] : red(l))));
      } else lines.push(...node.lines.map(l => (l ? linked(l) : plain(l))));
    }
    return ok(lines);
  }

  function open(args) {
    const target = args[0];
    if (!target) return fail('usage: xdg-open { file | URL }');
    const node = at(target);
    if (!node) return fail(`xdg-open: file '${target}' does not exist`);
    if (node.project) return ok([], viewer(node.project));
    return fail(`xdg-open: no method available for opening '${target}'`);
  }

  function pager(type, args) {
    const target = args[0];
    if (!target) {
      return type === 'vim' ? ok([], { type, name: '[No Name]', lines: [] }) : fail('Missing filename ("less --help" for help)');
    }
    const node = at(target);
    if (!node) return type === 'vim' ? ok([], { type, name: target, lines: [] }) : fail(`${target}: No such file or directory`);
    if (node.kind === 'dir') return fail(`${target} is a directory`);
    const lines = node.lines ?? ['[BINARY DATA EXPUNGED]'];
    return ok([], { type, name: target, lines });
  }

  function runPath(cmd) {
    const node = at(cmd);
    if (!node) return fail(`bash: ${cmd}: No such file or directory`);
    if (node.kind === 'dir') return fail(`bash: ${cmd}: Is a directory`);
    if (node.kind !== 'exec') return fail(`bash: ${cmd}: Permission denied`);
    return ok([], { type: 'dnr' });
  }

  function rm(argv) {
    const kind = classifyRm(argv);
    if (kind === 'nuke') return ok([], { type: 'rmrf' });
    if (kind === 'refuse') {
      return fail("rm: it is dangerous to operate recursively on '/'", 'rm: use --no-preserve-root to override this failsafe');
    }
    const target = argv.slice(1).find(a => !a.startsWith('-'));
    if (!target) return fail('rm: missing operand');
    return fail(`rm: cannot remove '${target}': Read-only file system`);
  }

  function banner() {
    const art = content.BANNER_ART;
    const width = Math.max(...art.map(l => [...l].length)) + 4;
    const title = `root@${host}`;
    const info = [
      [{ t: title, c: 'red bold' }],
      [{ t: '-'.repeat([...title].length) }],
      ...content.FASTFETCH.map(([k, v]) => [
        { t: `${k}: `, c: 'red bold' },
        k === 'Status' ? { t: v, c: 'red', fx: 'glitch' } : { t: v },
      ]),
    ];
    const rows = Math.max(art.length, info.length);
    return Array.from({ length: rows }, (_, i) => [
      { t: (art[i] ?? '').padEnd(width), c: 'dim art' },
      ...(info[i] ?? []),
    ]);
  }

  function run(argv) {
    const [cmd, ...args] = argv;
    switch (cmd) {
      case 'ls': return ls(args);
      case 'cd': return cd(args);
      case 'pwd': return ok([plain(sh.cwd)]);
      case 'cat': return cat(args);
      case 'open': case 'xdg-open': return open(args);
      case 'less': return pager('less', args);
      case 'vim': case 'vi': case 'nvim': return pager('vim', args);
      case 'fastfetch': return ok(banner());
      case 'help':
        return ok(HELP.map(([name, desc, example]) => [
          { t: name.padEnd(12), c: 'bold', cmd: example },
          { t: desc, c: 'dim' },
        ]));
      case 'clear': return ok([], { type: 'clear' });
      case 'history':
        return ok(sh.history.map((h, i) => plain(`${String(i + 1).padStart(5)}  ${h}`)));
      case 'echo': return ok([plain(args.join(' '))]);
      case 'whoami': return ok([plain('root'), [{ t: '...for now.', c: 'dim' }]]);
      case 'cowsay': // whatever they say, the eye answers
        return ok([
          plain(' ___________'),
          plain('< I see you >'),
          plain(' -----------'),
          plain('        \\'),
          plain('         \\'),
          ...content.BANNER_ART.map(l => [{ t: '      ' + l, c: 'red' }]),
        ]);
      case 'sudo': {
        const joke = plain('you are already root. that should worry you.');
        if (!args.length) return ok([joke]);
        const r = run(args);
        return { ...r, lines: [joke, ...r.lines] };
      }
      case 'pacman':
        return fail('error: failed to synchronize all databases (subject refuses updates)');
      case 'rm': return rm(argv);
      case 'exit': return ok([], { type: 'close' });
      case 'logout': case 'reboot': return ok([], { type: 'logout' });
      case 'DO_NOT_RUN': return ok([], { type: 'dnr' });
      case 'bash': case 'sh':
        return args[0] ? runPath(args[0]) : ok([plain('already running. obviously.')]);
      default:
        if (cmd.includes('/')) return runPath(cmd);
        return fail(`bash: ${cmd}: command not found`);
    }
  }

  function exec(input) {
    const line = input.trim();
    if (!line) return { lines: [] };
    sh.history.push(line);
    const lines = [];
    let action;
    for (const part of splitChain(line)) {
      const argv = tokenize(part);
      if (!argv.length) continue;
      const r = run(argv);
      lines.push(...r.lines);
      if (r.action) action = r.action;
      if (!r.ok) break;
    }
    return action ? { lines, action } : { lines };
  }

  function complete(line) {
    const cut = line.lastIndexOf(' ') + 1;
    const head = line.slice(0, cut);
    const word = line.slice(cut);
    const isCommand = !head.trim() && !/[/~.]/.test(word[0] ?? '');

    let names;
    if (isCommand) {
      names = COMMANDS.filter(c => c.startsWith(word)).sort().map(c => ({ name: c, done: c + ' ' }));
    } else {
      const slash = word.lastIndexOf('/') + 1;
      const dirPart = word.slice(0, slash);
      const base = word.slice(slash);
      const dir = lookup(root, resolve(sh.cwd, dirPart || '.'));
      if (!dir || dir.kind !== 'dir') return { line, options: [] };
      names = Object.entries(dir.children)
        .filter(([n]) => n.startsWith(base) && (base.startsWith('.') || !n.startsWith('.')))
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([n, node]) => ({ name: n, done: dirPart + n + (node.kind === 'dir' ? '/' : ' ') }));
      names.forEach(e => { e.prefix = dirPart; });
    }

    if (names.length === 0) return { line, options: [] };
    if (names.length === 1) return { line: head + names[0].done, options: [] };
    const common = names.map(e => e.name).reduce((a, b) => {
      let i = 0;
      while (i < a.length && a[i] === b[i]) i++;
      return a.slice(0, i);
    });
    const prefix = names[0].prefix ?? '';
    return { line: head + prefix + common, options: names.map(e => e.name) };
  }

  const sh = {
    cwd: HOME,
    history: [],
    prompt: () => `root@${host}:${displayPath(sh.cwd)}#`,
    banner,
    exec,
    complete,
  };
  return sh;
}
