import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as content from '../site/js/content.js';
import { createShell } from '../site/js/shell.js';

const text = r => r.lines.map(l => l.map(s => s.t).join(''));
let sh;
beforeEach(() => { sh = createShell(content); });

test('pwd and prompt', () => {
  assert.deepEqual(text(sh.exec('pwd')), ['/root']);
  sh.exec('cd projects'); assert.equal(sh.prompt(), 'root@███:~/projects#');
  sh.exec('cd /');        assert.equal(sh.prompt(), 'root@███:/#');
  sh.exec('cd');          assert.equal(sh.cwd, '/root');
});

test('cd errors', () => {
  assert.deepEqual(text(sh.exec('cd about.txt')), ['bash: cd: about.txt: Not a directory']);
  assert.deepEqual(text(sh.exec('cd nope')), ['bash: cd: nope: No such file or directory']);
});

test('ls home: names, classes, click commands', () => {
  const segs = sh.exec('ls').lines[0].filter(s => s.t.trim());
  assert.deepEqual(segs.map(s => s.t), ['DO_NOT_RUN*', 'projects/', 'about.txt', 'contact.txt']);
  assert.deepEqual(segs.map(s => s.cmd), ['~/DO_NOT_RUN', 'cd ~/projects && ls', 'cat ~/about.txt', 'cat ~/contact.txt']);
  assert.equal(segs[0].c, 'exec'); assert.equal(segs[1].c, 'dir');
});

test('ls projects: open commands', () => {
  const segs = sh.exec('ls projects').lines[0].filter(s => s.t.trim());
  assert.equal(segs.find(s => s.t === 'aurora/').cmd, 'open ~/projects/aurora');
  assert.equal(segs.length, 7);
});

test('ls -a shows .bashrc, ls does not', () => {
  assert.ok(text(sh.exec('ls -a'))[0].includes('.bashrc'));
  assert.ok(!text(sh.exec('ls'))[0].includes('.bashrc'));
});

test('ls on a missing path', () =>
  assert.deepEqual(text(sh.exec('ls nope')), ["ls: cannot access 'nope': No such file or directory"]));

test('cat', () => {
  assert.deepEqual(text(sh.exec('cat about.txt')), content.ABOUT);
  assert.equal(sh.exec('cat projects/aurora/README.md').action.project.id, 'aurora');
  assert.equal(sh.exec('cat projects/aurora/screenshot.png').action.type, 'viewer');
  assert.equal(sh.exec('cat projects/stride-hub/LINKS').lines[0][0].href, 'https://github.com/itlogsandwich/stride-hub');
  assert.deepEqual(text(sh.exec('cat projects')), ['cat: projects: Is a directory']);
});

test('open / less / vim', () => {
  assert.equal(sh.exec('open projects/stride-hub').action.project.id, 'stride-hub');
  assert.equal(sh.exec('xdg-open ~/projects/aurora/').action.project.id, 'aurora');
  assert.deepEqual(sh.exec('less about.txt').action, { type: 'less', name: 'about.txt', lines: content.ABOUT });
  assert.equal(sh.exec('nvim about.txt').action.type, 'vim');
  assert.deepEqual(sh.exec('vim').action, { type: 'vim', name: '[No Name]', lines: [] });
});

test('DO_NOT_RUN variants', () => {
  for (const c of ['./DO_NOT_RUN', 'DO_NOT_RUN', 'bash DO_NOT_RUN', '~/DO_NOT_RUN'])
    assert.equal(sh.exec(c).action?.type, 'dnr', c);
  sh.exec('cd projects');
  assert.deepEqual(text(sh.exec('./DO_NOT_RUN')), ['bash: ./DO_NOT_RUN: No such file or directory']);
});

test('rm', () => {
  assert.deepEqual(text(sh.exec('rm -rf /')), [
    "rm: it is dangerous to operate recursively on '/'",
    'rm: use --no-preserve-root to override this failsafe']);
  assert.equal(sh.exec('rm -rf / --no-preserve-root').action.type, 'rmrf');
  assert.deepEqual(text(sh.exec('rm about.txt')), ["rm: cannot remove 'about.txt': Read-only file system"]);
});

test('jokes and misc', () => {
  assert.deepEqual(text(sh.exec('sudo')), ['you are already root. that should worry you.']);
  assert.deepEqual(text(sh.exec('sudo pwd')), ['you are already root. that should worry you.', '/root']);
  assert.ok(text(sh.exec('pacman -Syu'))[0].startsWith('error:'));
  assert.deepEqual(text(sh.exec('whoami')), ['root', '...for now.']);
  assert.deepEqual(text(sh.exec('echo a  "b c"')), ['a b c']);
  assert.deepEqual(text(sh.exec('foo')), ['bash: foo: command not found']);
  assert.equal(sh.exec('clear').action.type, 'clear');
  assert.equal(sh.exec('exit').action.type, 'close');
  assert.equal(sh.exec('logout').action.type, 'logout');
  assert.equal(sh.exec('reboot').action.type, 'logout');
  assert.ok(text(sh.exec('fastfetch')).some(l => l.includes('Arch Linux')));
  assert.ok(text(sh.exec('fastfetch')).some(l => l.includes('WM: Hyprland')));
});

test('banner: status glitches in red', () => {
  const status = sh.banner().flat().find(s => s.fx === 'glitch');
  assert.equal(status.t, 'Barely Surviving');
  assert.equal(status.c, 'red');
});

test('help: every command clickable', () =>
  assert.ok(sh.exec('help').lines.flat().filter(s => s.cmd).length >= 10));

test('chains stop on failure', () => {
  assert.ok(text(sh.exec('cd projects && ls')).join().includes('aurora/'));
  sh.exec('cd');
  assert.deepEqual(text(sh.exec('cd nope && ls')), ['bash: cd: nope: No such file or directory']);
});

test('history', () => {
  sh.exec('ls'); sh.exec(''); sh.exec('pwd');
  assert.deepEqual(sh.history, ['ls', 'pwd']);
  assert.deepEqual(text(sh.exec('history')).map(l => l.trim()), ['1  ls', '2  pwd', '3  history']);
});

test('complete', () => {
  assert.deepEqual(sh.complete('ca'), { line: 'cat ', options: [] });
  assert.deepEqual(sh.complete('reb'), { line: 'reboot ', options: [] });
  assert.deepEqual(sh.complete('cat ab'), { line: 'cat about.txt ', options: [] });
  assert.deepEqual(sh.complete('cd pro'), { line: 'cd projects/', options: [] });
  assert.deepEqual(sh.complete('open projects/st'), { line: 'open projects/stride-hub/', options: [] });
  const r = sh.complete('c');
  assert.equal(r.line, 'c'); assert.ok(['cat', 'cd', 'clear'].every(o => r.options.includes(o)));
});

test('sudo still runs the command: the classic easter egg phrasing works', () => {
  const r = sh.exec('sudo rm -rf / --no-preserve-root');
  assert.deepEqual(text(r), ['you are already root. that should worry you.']);
  assert.equal(r.action?.type, 'rmrf');
});

test('URLs inside any file are clickable', () => {
  const segs = sh.exec('cat contact.txt').lines.flat();
  const link = segs.find(s => s.href);
  assert.equal(link?.href, 'https://github.com/itlogsandwich');
  assert.equal(link.t, 'https://github.com/itlogsandwich');
  assert.deepEqual(text(sh.exec('cat contact.txt')), content.CONTACT);
});

test('cowsay: whatever you say, the eye says it sees you', () => {
  for (const cmd of ['cowsay hello world', 'cowsay', 'cowsay "moo"']) {
    const out = text(sh.exec(cmd));
    assert.ok(out.includes('< I see you >'), cmd);
    assert.ok(content.BANNER_ART.every(l => out.some(o => o.includes(l.trimEnd()))), `${cmd}: the eye is drawn`);
    assert.ok(!out.some(l => /hello|moo/.test(l)), `${cmd}: your words are ignored`);
  }
  assert.deepEqual(sh.complete('cows'), { line: 'cowsay ', options: [] });
});
