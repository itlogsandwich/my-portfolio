pub const GLYPHS: &[char] = &[
    '#', '$', '%', '&', '@', '*', '+', '=', '?', '/', '\\', '|', '<', '>', '~', '░', '▒', '▓',
];

/// xorshift64: enough randomness for visual noise, no `rand` dependency.
pub struct Rng(u64);

impl Rng {
    pub fn new(seed: u64) -> Rng {
        Rng(if seed == 0 { 0x9E37_79B9_7F4A_7C15 } else { seed })
    }

    pub fn next(&mut self) -> u64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        self.0
    }

    pub fn glyph(&mut self) -> char {
        GLYPHS[(self.next() % GLYPHS.len() as u64) as usize]
    }

    pub fn chance(&mut self, p: f32) -> bool {
        (self.next() % 10_000) as f32 / 10_000.0 < p
    }
}

pub fn decrypt(text: &str, progress: f32, rng: &mut Rng) -> String {
    let n = text.chars().count();
    let shown = (progress.clamp(0.0, 1.0) * n as f32).round() as usize;
    text.chars()
        .enumerate()
        .map(|(i, c)| if i < shown || c == ' ' { c } else { rng.glyph() })
        .collect()
}

pub fn redaction(len: usize, flicker: bool, rng: &mut Rng) -> String {
    (0..len)
        .map(|_| if flicker && rng.chance(0.3) { rng.glyph() } else { '█' })
        .collect()
}

pub fn glitch(text: &str, intensity: f32, rng: &mut Rng) -> String {
    text.chars()
        .map(|c| if c != ' ' && rng.chance(intensity) { rng.glyph() } else { c })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decrypt_zero_is_all_glyphs() {
        let mut r = Rng::new(1);
        let out = decrypt("Barely Surviving", 0.0, &mut r);
        assert_eq!(out.chars().count(), 16);
        assert_eq!(out.chars().nth(6), Some(' '));
        assert!(out.chars().filter(|c| *c != ' ').all(|c| GLYPHS.contains(&c)));
    }

    #[test]
    fn decrypt_one_is_exact() {
        assert_eq!(decrypt("Hansen", 1.0, &mut Rng::new(1)), "Hansen");
    }

    #[test]
    fn decrypt_half_reveals_prefix() {
        assert!(decrypt("abcdef", 0.5, &mut Rng::new(1)).starts_with("abc"));
    }

    #[test]
    fn decrypt_handles_multibyte() {
        assert_eq!(decrypt("█░x", 0.4, &mut Rng::new(1)).chars().count(), 3);
    }

    #[test]
    fn redaction_keeps_length() {
        let mut r = Rng::new(7);
        assert_eq!(redaction(5, false, &mut r), "█████");
        assert_eq!(redaction(5, true, &mut r).chars().count(), 5);
    }

    #[test]
    fn glitch_keeps_length_and_spaces() {
        let out = glitch("a b c", 1.0, &mut Rng::new(3));
        assert_eq!(out.chars().count(), 5);
        assert_eq!(out.chars().nth(1), Some(' '));
    }

    #[test]
    fn rng_zero_seed_is_not_stuck() {
        let mut r = Rng::new(0);
        assert_ne!(r.next(), r.next());
    }
}
