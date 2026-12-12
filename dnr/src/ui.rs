use crate::app::{App, Screen, Tab, BOOT_TICKS};
use crate::content::{Seg, FIELDS, FILE_ID, INCIDENTS, NOTES, SECRET, STATUS, TITLE};
use crate::effects::{decrypt, glitch, redaction, Rng};
use ratatui::{
    layout::{Constraint, Layout, Rect},
    style::{Style, Stylize},
    text::{Line, Span},
    widgets::{Block, BorderType, Clear, Gauge, Paragraph, Tabs, Wrap},
    Frame,
};

pub const MIN_W: u16 = 64;
pub const MIN_H: u16 = 18;

/// Ticks of "ACCESS GRANTED" at the end of the boot screen.
const GRANTED_TICKS: u64 = 15;

pub fn draw(frame: &mut Frame, app: &mut App) {
    let area = frame.area();
    if area.width < MIN_W || area.height < MIN_H {
        let msg = ["TERMINAL", "TOO SMALL", "TO CONTAIN SUBJECT"].map(|s| Line::from(s.red().bold()));
        frame.render_widget(Paragraph::new(msg.to_vec()).centered(), centered(area, area.width, 3));
        return;
    }
    match app.screen() {
        Screen::Boot => draw_boot(frame, app, area),
        Screen::Dossier => draw_dossier(frame, app, area),
    }
}

fn draw_boot(frame: &mut Frame, app: &mut App, area: Rect) {
    let [text, gauge] = Layout::vertical([Constraint::Length(2), Constraint::Length(1)]).areas(centered(area, 44, 3));
    let ratio = (app.tick as f64 / (BOOT_TICKS - GRANTED_TICKS) as f64).min(1.0);
    let line = if ratio < 1.0 {
        let mut spans = vec![Span::raw("ACCESSING FILE ")];
        spans.extend(segs(FILE_ID, 1.0, &mut app.rng));
        spans.push(Span::raw(" ..."));
        Line::from(spans)
    } else {
        Line::from("ACCESS GRANTED".red().bold())
    };
    frame.render_widget(Paragraph::new(line).centered(), text);
    frame.render_widget(Gauge::default().gauge_style(Style::new().red()).ratio(ratio).label(""), gauge);
}

fn draw_dossier(frame: &mut Frame, app: &mut App, area: Rect) {
    let block = Block::bordered()
        .border_type(BorderType::Double)
        .border_style(Style::new().red())
        .title(Line::from(TITLE.bold()).centered());
    let inner = block.inner(area);
    frame.render_widget(block, area);

    let [tabs, body, status] =
        Layout::vertical([Constraint::Length(2), Constraint::Min(0), Constraint::Length(1)]).areas(inner.inner(ratatui::layout::Margin::new(2, 1)));

    let selected = Tab::ALL.iter().position(|t| *t == app.tab).unwrap_or(0);
    let titles = Tab::ALL.iter().enumerate().map(|(i, t)| format!("[{}] {}", i + 1, t.title()));
    frame.render_widget(Tabs::new(titles).select(selected).dim().highlight_style(Style::new().red().bold().not_dim()), tabs);

    let lines = match app.tab {
        Tab::Profile => profile(app),
        Tab::Notes => NOTES
            .iter()
            .enumerate()
            .map(|(i, n)| {
                let p = app.progress(i as u64 * 10, 30);
                Line::from(vec!["> ".red(), decrypt(n, p, &mut app.rng).into()])
            })
            .collect(),
        Tab::Incidents => INCIDENTS
            .iter()
            .enumerate()
            .map(|(i, (ts, msg))| {
                let p = app.progress(i as u64 * 8, 25);
                Line::from(vec![format!("[{ts}] ").red(), decrypt(msg, p, &mut app.rng).into()])
            })
            .collect(),
    };
    frame.render_widget(Paragraph::new(lines).wrap(Wrap { trim: true }), body);

    let intensity = if app.rng.chance(0.05) { 0.4 } else { 0.0 };
    let [left, right] = Layout::horizontal([Constraint::Min(0), Constraint::Length(26)]).areas(status);
    let status_line = Line::from(vec!["Status: ".bold(), glitch(STATUS, intensity, &mut app.rng).red().bold()]);
    frame.render_widget(Paragraph::new(status_line), left);
    frame.render_widget(Paragraph::new("[1-3 ←→] file  [q] quit".dim()).right_aligned(), right);

    if app.secret {
        let w = SECRET.iter().map(|s| s.chars().count()).max().unwrap_or(0) as u16 + 6;
        let popup = centered(area, w, SECRET.len() as u16 + 2);
        frame.render_widget(Clear, popup);
        let block = Block::bordered().border_style(Style::new().red()).title(" ███ ");
        frame.render_widget(Paragraph::new(SECRET.iter().map(|s| Line::from(*s)).collect::<Vec<_>>()).centered().block(block), popup);
    }
}

fn profile(app: &mut App) -> Vec<Line<'static>> {
    let mut lines = vec![Line::from({
        let mut s = vec!["FILE ".dim()];
        s.extend(segs(FILE_ID, 1.0, &mut app.rng));
        s
    }), Line::raw("")];
    for (i, (label, value)) in FIELDS.iter().enumerate() {
        let p = app.progress(i as u64 * 8, 25);
        let mut spans = vec![format!("{label}: ").bold()];
        spans.extend(segs(value, p, &mut app.rng));
        lines.push(Line::from(spans));
    }
    lines
}

fn segs(value: &[Seg], progress: f32, rng: &mut Rng) -> Vec<Span<'static>> {
    value
        .iter()
        .map(|s| match s {
            Seg::Text(t) => Span::raw(decrypt(t, progress, rng)),
            Seg::Bar(n) => {
                let flicker = rng.chance(0.03);
                Span::raw(redaction(*n, flicker, rng))
            }
        })
        .collect()
}

fn centered(area: Rect, w: u16, h: u16) -> Rect {
    let w = w.min(area.width);
    let h = h.min(area.height);
    Rect::new(area.x + (area.width - w) / 2, area.y + (area.height - h) / 2, w, h)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::app::{App, BOOT_TICKS};
    use crate::content::SECRET;
    use ratatui::{backend::TestBackend, Terminal};

    fn render(w: u16, h: u16, secret: bool) -> String {
        let mut app = App::new(1);
        for _ in 0..BOOT_TICKS + 200 {
            app.on_tick();
        }
        app.secret = secret;
        let mut t = Terminal::new(TestBackend::new(w, h)).unwrap();
        t.draw(|f| draw(f, &mut app)).unwrap();
        t.backend().buffer().content().iter().map(|c| c.symbol()).collect()
    }

    #[test]
    fn min_size_shows_whole_words() {
        let mut app = App::new(1);
        for _ in 0..BOOT_TICKS + 200 {
            app.on_tick();
        }
        for (key, words) in [('2', ["compulsive", "Rust.", "unknown.", "midnight."]), ('3', ["blink.", "is'.", "failed.", "personally."])] {
            app.on_key(ratzilla::event::KeyCode::Char(key));
            for _ in 0..200 {
                app.on_tick();
            }
            let mut t = Terminal::new(TestBackend::new(MIN_W, MIN_H)).unwrap();
            t.draw(|f| draw(f, &mut app)).unwrap();
            let s: String = t.backend().buffer().content().iter().map(|c| c.symbol()).collect();
            assert!(s.contains("Incident Log"), "tab row cut off");
            for w in words {
                assert!(s.contains(w), "{w} cut off");
            }
        }
    }

    #[test]
    fn tiny_terminal_shows_warning() {
        assert!(render(20, 5, false).contains("TOO SMALL"));
    }

    #[test]
    fn dossier_renders_title_and_status() {
        let s = render(100, 30, false);
        assert!(s.contains("Do not perceive me"));
        assert!(s.contains("Status:"));
    }

    #[test]
    fn secret_hidden_until_p() {
        assert!(!render(100, 30, false).contains(SECRET[0]));
        assert!(render(100, 30, true).contains(SECRET[0]));
    }
}
