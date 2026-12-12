// All user-facing copy. Edit freely. Never name private repos or orgs here.

export const HOST = '███';

// DRAFT: owner to edit (blurbs drafted from each README / public site).
export const PROJECTS = [
  {
    id: 'phantom-route',
    title: 'Phantom Route',
    blurb: [
      'Finals school project, built with Kyle.',
      'A privacy-obsessed site: messages between users are hashed and encrypted,',
      'and so are their emails. Unusual. Intentional.',
      'Once hosted by hand over ngrok. Currently offline.',
    ],
    stack: 'PHP · MySQL/MariaDB · Apache',
    repo: 'https://github.com/itlogsandwich/phantom-route',
    img: 'assets/projects/phantom-route.png',
  },
  {
    id: 'stride-hub',
    title: 'Stride',
    blurb: [
      'A cozy, keyboard-first app launcher for Windows, inspired by Walker.',
      'Win+Space, a few letters, Enter. Finds apps, files and windows, does maths,',
      'runs commands, searches the web. Vim keys: jk for normal mode.',
    ],
    stack: 'Rust · Tauri',
    repo: 'https://github.com/itlogsandwich/stride-hub',
    img: 'assets/projects/stride-hub.png',
  },
  {
    id: 'click-dat',
    title: 'click dat',
    blurb: [
      'An auto-clicker that clicks dat. Whatever dat is.',
      '1 to 50 clicks per second, F6 from anywhere, precise pacing.',
      'Minimises on start so the first click never lands on itself.',
    ],
    stack: 'Rust',
    repo: 'https://github.com/itlogsandwich/click-dat',
    img: 'assets/projects/click-dat.png',
  },
  {
    id: 'nix-files',
    title: 'NixFiles',
    blurb: [
      '"Open a Nix by name. If it isn\'t there, it simply isn\'t."',
      'Anonymous markdown notes by URL, no sign-in required: auto-save,',
      'passwords, expiring notes, tags, version history, image paste.',
    ],
    stack: 'ASP.NET Core MVC · C#',
    repo: 'https://github.com/itlogsandwich/NixFiles',
    img: 'assets/projects/nix-files.png',
  },
  {
    id: 'block-deez-chains',
    title: 'block-deez-chains',
    blurb: [
      'A blockchain sandbox, built to find out how chains really work.',
      'Peers connect and mine alongside each other; forks and races resolve',
      'themselves. Persistence is plain JSON.',
    ],
    stack: 'Rust · tokio · libp2p',
    repo: 'https://github.com/itlogsandwich/block-deez-chains',
    img: 'assets/projects/block-deez-chains.png',
  },
  {
    id: 'aurora',
    title: 'SKLoud Aurora',
    blurb: [
      'Para sa Sangguniang Kabataan. Its AI assistant, Kubi, drafts the annual',
      'plan (ABYIP) in minutes instead of weeks. Every payment is sealed on the',
      'blockchain, so the council stays audit-ready all year.',
      'Team project. Source access: team only.',
    ],
    stack: 'Web · AI · Blockchain',
    site: 'https://aurora.skloud.app',
    img: 'assets/projects/aurora.png',
  },
  {
    id: 'philip',
    title: 'PHILIP',
    blurb: [
      'Philippine Hazard Intelligence and Response Platform. Capstone.',
      'Personalised, location-specific disaster alerts: individual risk scores',
      'from live GPS, elevation and distance to active hazards, instead of one',
      'broadcast for a whole city. LGU console, citizen app, ML risk service.',
    ],
    stack: 'Rust/Axum · PostGIS · Nuxt 4 · Capacitor (Android) · Python/FastAPI',
    img: 'assets/projects/philip.png',
    logo: true, // a logo, not a screenshot: shown small
  },
];

// DRAFT: owner to edit.
export const ABOUT = [
  'SUBJECT: ███ Hansen ███',
  'CLASS:   █████',
  '',
  'Writes software. Prefers Rust. Lives in a terminal.',
  'Builds the tools they want to use, then keeps building them.',
  '',
  'Projects on file: ~/projects',
  'Do not run ~/DO_NOT_RUN.',
];

// DRAFT: owner to edit.
export const CONTACT = [
  'github   https://github.com/itlogsandwich',
  '',
  'Other channels: [REDACTED]',
];

// Placeholder art: an eye. It's watching. (≤ 24 columns)
export const BANNER_ART = [
  '      .-""""""-.',
  "    .'  .--.   '.",
  '   /   /    \\    \\',
  '  |   |  ██  |   |',
  '   \\   \\    /    /',
  "    '.  '--'   .'",
  "      '-......-'",
];

// DRAFT: owner to edit.
export const FASTFETCH = [
  ['OS', 'Arch Linux x86_64'],
  ['Host', '███-████'],
  ['Kernel', '6.12.4-arch1-1'],
  ['WM', 'Hyprland'],
  ['Shell', 'bash'],
  ['Languages', 'Rust, TypeScript, PHP, C#, Python'],
  ['Status', 'Barely Surviving'],
  ['Hint', 'alt+D launcher · click anything'],
];

export const BASHRC = [
  '#',
  '# ~/.bashrc',
  '#',
  '',
  '[[ $- != *i* ]] && return',
  '',
  "alias ls='ls -F --color=auto'",
  "PS1='\\u@███:\\w\\$ '",
  '',
  '# do not perceive me',
  'fastfetch',
];

export const BOOT_LOG = [
  '[ !! ] LUKS header: authentication failed',
  '[ .. ] injecting key slot 7 .............. OK',
  '[ .. ] escalating privileges ............. OK',
  '[ OK ] root shell obtained',
];

export const SYSTEMD = [
  '[  OK  ] Started Journal Service.',
  '[  OK  ] Mounted /root (read-only).',
  '[  OK  ] Started Containment Monitor.',
  '[  OK  ] Reached target Multi-User System.',
];

export const PANIC = [
  'Kernel panic - not syncing: Attempted to kill init! exitcode=0x00000009',
  'CPU: 0 PID: 1 Comm: systemd Not tainted 6.12.4-arch1-1 #1',
  'Call Trace:',
  ' <TASK>',
  ' dump_stack_lvl+0x5d/0x80',
  ' panic+0x118/0x2e0',
  ' do_exit.cold+0x15/0x15',
  ' </TASK>',
  '---[ end Kernel panic - not syncing: Attempted to kill init! ]---',
];

export const RESTORED = 'Subject has restored the filesystem. This incident has been logged.';
