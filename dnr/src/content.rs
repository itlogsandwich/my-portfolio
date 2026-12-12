//! All user-facing copy. Edit freely. Redactions are lengths only: the repo is public.

pub enum Seg {
    Text(&'static str),
    Bar(usize),
}

pub const TITLE: &str = "[Do not perceive me.]";

pub const FILE_ID: &[Seg] = &[Seg::Bar(3), Seg::Text("-"), Seg::Bar(4)];

pub const FIELDS: &[(&str, &[Seg])] = &[
    ("Subject Name", &[Seg::Bar(3), Seg::Text(" Hansen "), Seg::Bar(3)]),
    ("Subject Class", &[Seg::Bar(5)]),
    ("Containment", &[Seg::Text("Terminal window, "), Seg::Bar(6)]),
    ("Language of Choice", &[Seg::Text("Rust (non-negotiable)")]),
];

pub const STATUS: &str = "Barely Surviving";

pub const NOTES: &[&str] = &[
    "Subject exhibits compulsive urge to rewrite things in Rust.",
    "Has negotiated a ceasefire with the borrow checker. Terms unknown.",
    "`unsafe` blocks on record: 0 (subject's claim, unverified).",
    "Do not ask the subject about lifetimes after midnight.",
];

pub const INCIDENTS: &[(&str, &str)] = &[
    ("02:14", "cargo build exceeded 40 minutes. Subject did not blink."),
    ("03:07", "Subject muttered 'it compiles, therefore it is'."),
    ("03:55", "Attempted containment via JavaScript. Containment failed."),
    ("04:20", "Clippy issued 37 warnings. Subject thanked it personally."),
    ("██:██", "[DATA EXPUNGED]"),
];

pub const SECRET: &[&str] = &[
    "You perceived me.",
    "That was not a request. It was a warning.",
    "Close this terminal and tell no one.",
];
