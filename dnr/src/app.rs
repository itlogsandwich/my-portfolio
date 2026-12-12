use crate::effects::Rng;
use ratzilla::event::KeyCode;

/// ~2 s at 30 fps.
pub const BOOT_TICKS: u64 = 60;

pub enum Screen {
    Boot,
    Dossier,
}

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Tab {
    Profile,
    Notes,
    Incidents,
}

impl Tab {
    pub const ALL: [Tab; 3] = [Tab::Profile, Tab::Notes, Tab::Incidents];

    pub fn title(self) -> &'static str {
        match self {
            Tab::Profile => "Profile",
            Tab::Notes => "Containment Notes",
            Tab::Incidents => "Incident Log",
        }
    }

    fn index(self) -> usize {
        Tab::ALL.iter().position(|t| *t == self).unwrap()
    }
}

pub struct App {
    pub tick: u64,
    pub tab: Tab,
    pub tab_since: u64,
    pub secret: bool,
    pub quit: bool,
    pub rng: Rng,
}

impl App {
    pub fn new(seed: u64) -> App {
        App { tick: 0, tab: Tab::Profile, tab_since: BOOT_TICKS, secret: false, quit: false, rng: Rng::new(seed) }
    }

    pub fn on_tick(&mut self) {
        self.tick += 1;
    }

    pub fn screen(&self) -> Screen {
        if self.tick < BOOT_TICKS { Screen::Boot } else { Screen::Dossier }
    }

    /// 0..=1 progress of an animation starting `delay` ticks after the tab opened.
    pub fn progress(&self, delay: u64, dur: u64) -> f32 {
        let elapsed = self.tick.saturating_sub(self.tab_since + delay);
        (elapsed as f32 / dur.max(1) as f32).min(1.0)
    }

    pub fn on_key(&mut self, code: KeyCode) {
        if matches!(code, KeyCode::Char('q') | KeyCode::Esc) {
            self.quit = true;
            return;
        }
        if matches!(self.screen(), Screen::Boot) {
            return;
        }
        let i = self.tab.index();
        let next = match code {
            KeyCode::Char(c @ '1'..='3') => Tab::ALL[c as usize - '1' as usize],
            KeyCode::Left => Tab::ALL[(i + 2) % 3],
            KeyCode::Right => Tab::ALL[(i + 1) % 3],
            KeyCode::Char('p') => {
                self.secret = !self.secret;
                return;
            }
            _ => return,
        };
        if next != self.tab {
            self.tab = next;
            self.tab_since = self.tick;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use ratzilla::event::KeyCode;

    fn booted() -> App {
        let mut a = App::new(1);
        for _ in 0..BOOT_TICKS {
            a.on_tick();
        }
        a
    }

    #[test]
    fn boot_then_dossier() {
        let mut a = App::new(1);
        assert!(matches!(a.screen(), Screen::Boot));
        for _ in 0..BOOT_TICKS {
            a.on_tick();
        }
        assert!(matches!(a.screen(), Screen::Dossier));
    }

    #[test]
    fn number_keys_select_tabs() {
        let mut a = booted();
        a.on_key(KeyCode::Char('3'));
        assert_eq!(a.tab, Tab::Incidents);
        a.on_key(KeyCode::Char('1'));
        assert_eq!(a.tab, Tab::Profile);
    }

    #[test]
    fn arrows_wrap() {
        let mut a = booted();
        a.on_key(KeyCode::Left);
        assert_eq!(a.tab, Tab::Incidents);
        a.on_key(KeyCode::Right);
        assert_eq!(a.tab, Tab::Profile);
    }

    #[test]
    fn tab_change_restarts_decrypt() {
        let mut a = booted();
        a.on_key(KeyCode::Char('2'));
        assert_eq!(a.tab_since, a.tick);
        assert_eq!(a.progress(0, 30), 0.0);
    }

    #[test]
    fn p_toggles_secret_and_q_quits() {
        let mut a = booted();
        a.on_key(KeyCode::Char('p'));
        assert!(a.secret);
        a.on_key(KeyCode::Char('p'));
        assert!(!a.secret);
        a.on_key(KeyCode::Esc);
        assert!(a.quit);
    }

    #[test]
    fn keys_ignored_during_boot_except_quit() {
        let mut a = App::new(1);
        a.on_key(KeyCode::Char('2'));
        assert_eq!(a.tab, Tab::Profile);
        a.on_key(KeyCode::Char('q'));
        assert!(a.quit);
    }
}
