// Ex commands for the read-only vim. Pure: what happens when the visitor types :<cmd><Enter>.

const EXITS = new Set(['q', 'q!', 'qa', 'qa!', 'quit', 'quit!', 'qall', 'x', 'xa', 'exit']);

export function exCommand(input, name) {
  const cmd = input.trim();
  if (!cmd) return { exit: false };
  if (EXITS.has(cmd)) return { exit: true };
  if (cmd === 'w' || cmd === 'wq' || cmd === 'wa') {
    return { exit: false, error: true, msg: "E45: 'readonly' option is set (add ! to override)" };
  }
  if (cmd === 'w!' || cmd === 'wq!') {
    return { exit: false, error: true, msg: `"${name}" E212: Can't open file for writing` };
  }
  return { exit: false, error: true, msg: `E492: Not an editor command: ${cmd}` };
}
