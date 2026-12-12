//! Web entry for DO_NOT_RUN: the itlogsandwich dossier rendered with ratzilla, inside an iframe.
//! Talks to the parent page with postMessage: "dnr:ready", "dnr:exit", and {dnr: "key", key}.

mod app;
mod content;
mod effects;
mod ui;

use std::{cell::RefCell, rc::Rc};

use ratzilla::{
    event::{KeyCode, KeyEvent, MouseEvent},
    ratatui::{
        backend::{Backend, ClearType, WindowSize},
        buffer::Cell,
        layout::{Position, Size},
        Terminal,
    },
    DomBackend, WebEventHandler, WebRenderer,
};
use wasm_bindgen::{closure::Closure, JsCast, JsValue};

/// DomBackend, but `size()` reports the grid it actually measured from the page's font.
/// ratzilla 0.3.1's own `size()` guesses 10×20 px cells from the window (from the physical
/// screen on mobile), so a phone gets ~39 columns and the dossier shows "TOO SMALL".
// ponytail: drop this wrapper once ratzilla's size() uses its measured cell size.
struct MeasuredDom {
    inner: DomBackend,
    size: Size,
}

impl MeasuredDom {
    fn new() -> Result<Self, ratzilla::error::Error> {
        let mut inner = DomBackend::new()?;
        let size = inner.window_size().map(|w| w.columns_rows).unwrap_or_default();
        Ok(Self { inner, size })
    }
}

impl Backend for MeasuredDom {
    type Error = std::io::Error;

    fn draw<'a, I>(&mut self, content: I) -> std::io::Result<()>
    where
        I: Iterator<Item = (u16, u16, &'a Cell)>,
    {
        self.inner.draw(content)?;
        // DomBackend re-measures on resize inside draw(); pick it up for the next frame.
        self.size = self.inner.window_size()?.columns_rows;
        Ok(())
    }
    fn hide_cursor(&mut self) -> std::io::Result<()> {
        self.inner.hide_cursor()
    }
    fn show_cursor(&mut self) -> std::io::Result<()> {
        self.inner.show_cursor()
    }
    fn get_cursor_position(&mut self) -> std::io::Result<Position> {
        self.inner.get_cursor_position()
    }
    fn set_cursor_position<P: Into<Position>>(&mut self, position: P) -> std::io::Result<()> {
        self.inner.set_cursor_position(position)
    }
    fn clear(&mut self) -> std::io::Result<()> {
        self.inner.clear()
    }
    fn clear_region(&mut self, clear_type: ClearType) -> std::io::Result<()> {
        self.inner.clear_region(clear_type)
    }
    fn size(&self) -> std::io::Result<Size> {
        // One cell of slack, as ratzilla does: sub-pixel rounding can clip the last column.
        Ok(Size::new(self.size.width.saturating_sub(1), self.size.height.saturating_sub(1)))
    }
    fn window_size(&mut self) -> std::io::Result<WindowSize> {
        self.inner.window_size()
    }
    fn flush(&mut self) -> std::io::Result<()> {
        self.inner.flush()
    }
}

impl WebEventHandler for MeasuredDom {
    fn on_mouse_event<F: FnMut(MouseEvent) + 'static>(&mut self, cb: F) -> Result<(), ratzilla::error::Error> {
        self.inner.on_mouse_event(cb)
    }
    fn clear_mouse_events(&mut self) {
        self.inner.clear_mouse_events()
    }
    fn on_key_event<F: FnMut(KeyEvent) + 'static>(&mut self, cb: F) -> Result<(), ratzilla::error::Error> {
        self.inner.on_key_event(cb)
    }
    fn clear_key_events(&mut self) {
        self.inner.clear_key_events()
    }
}

/// Same tick as the terminal app (~30 fps).
const TICK_MS: f64 = 33.0;

fn post_to_parent(msg: &str) {
    if let Some(parent) = web_sys::window().and_then(|w| w.parent().ok().flatten()) {
        let _ = parent.post_message(&JsValue::from_str(msg), "*");
    }
}

/// Keys injected by the parent page's buttons: `{dnr: "key", key: "1" | "2" | "3" | "q" | "Escape"}`.
fn injected_key(data: &JsValue) -> Option<KeyCode> {
    let get = |k: &str| js_sys::Reflect::get(data, &JsValue::from_str(k)).ok()?.as_string();
    if get("dnr")? != "key" {
        return None;
    }
    let key = get("key")?;
    if key == "Escape" {
        return Some(KeyCode::Esc);
    }
    let mut chars = key.chars();
    match (chars.next(), chars.next()) {
        (Some(c), None) => Some(KeyCode::Char(c)),
        _ => None,
    }
}

/// h/l switch tabs like ←/→ (the portfolio's vim motions); the copied app stays untouched.
fn vim_keys(code: KeyCode) -> KeyCode {
    match code {
        KeyCode::Char('h') => KeyCode::Left,
        KeyCode::Char('l') => KeyCode::Right,
        other => other,
    }
}

fn focus_grid() {
    let grid = web_sys::window()
        .and_then(|w| w.document())
        .and_then(|d| d.get_element_by_id("grid"))
        .and_then(|e| e.dyn_into::<web_sys::HtmlElement>().ok());
    if let Some(grid) = grid {
        let _ = grid.focus();
    }
}

/// Is our iframe the portfolio's focused element? A top-level page (no frame) always is.
fn wanted_focus() -> bool {
    let Some(window) = web_sys::window() else { return false };
    match window.frame_element() {
        Ok(Some(frame)) => window
            .parent()
            .ok()
            .flatten()
            .and_then(|p| p.document())
            .and_then(|d| d.active_element())
            .is_some_and(|active| active == frame),
        _ => true,
    }
}

fn grid_focused() -> bool {
    web_sys::window()
        .and_then(|w| w.document())
        .and_then(|d| d.active_element())
        .is_some_and(|a| a.id() == "grid")
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    console_error_panic_hook_set();
    let seed = js_sys::Date::now() as u64;
    let app = Rc::new(RefCell::new(app::App::new(seed)));

    let mut terminal = Terminal::new(MeasuredDom::new()?)?;
    terminal.on_key_event({
        let app = app.clone();
        move |e| app.borrow_mut().on_key(vim_keys(e.code))
    })?;

    let window = web_sys::window().ok_or("no window")?;
    let on_message = Closure::<dyn FnMut(web_sys::MessageEvent)>::new({
        let app = app.clone();
        move |e: web_sys::MessageEvent| {
            if let Some(code) = injected_key(&e.data()) {
                app.borrow_mut().on_key(vim_keys(code));
                focus_grid();
            }
        }
    });
    window.add_event_listener_with_callback("message", on_message.as_ref().unchecked_ref()).map_err(js_err)?;
    on_message.forget();

    // Keys are only delivered to the focused grid; take focus whenever the frame gets it.
    let on_focus = Closure::<dyn FnMut()>::new(focus_grid);
    window.add_event_listener_with_callback("focus", on_focus.as_ref().unchecked_ref()).map_err(js_err)?;
    on_focus.forget();

    // Keys that reach our document but not the grid (focus left on <body>, which happens under
    // load however hard we refocus) still drive the app. Grid keys go through ratzilla above.
    let on_doc_key = Closure::<dyn FnMut(web_sys::KeyboardEvent)>::new({
        let app = app.clone();
        move |e: web_sys::KeyboardEvent| {
            let on_grid = e
                .target()
                .and_then(|t| t.dyn_into::<web_sys::Element>().ok())
                .is_some_and(|el| el.id() == "grid");
            if !on_grid {
                let key: KeyEvent = e.into();
                app.borrow_mut().on_key(vim_keys(key.code));
                focus_grid();
            }
        }
    });
    window.add_event_listener_with_callback("keydown", on_doc_key.as_ref().unchecked_ref()).map_err(js_err)?;
    on_doc_key.forget();

    let mut last = js_sys::Date::now();
    let mut frames = 0u32;
    let mut exited = false;
    let mut secret_seen = false;
    terminal.draw_web(move |f| {
        let now = js_sys::Date::now();
        if now - last > 1000.0 {
            last = now; // tab was hidden: don't replay seconds of ticks
        }
        let mut app = app.borrow_mut();
        while now - last >= TICK_MS {
            app.on_tick();
            last += TICK_MS;
        }
        ui::draw(f, &mut app);
        // The grid joins the DOM only after the first frame is flushed, so focus on the second.
        frames = frames.saturating_add(1);
        // Whenever the portfolio has focused our iframe (or we're the top-level page), the grid
        // holds focus; never otherwise, since a same-origin iframe calling focus() would pull it
        // away from the window the visitor moved to. Checked every frame: the parent's focus calls
        // land at unpredictable moments and can leave focus on our <body>.
        if frames >= 2 && wanted_focus() && !grid_focused() {
            focus_grid();
        }
        if frames == 2 {
            post_to_parent("dnr:ready");
        }
        // The portfolio's wallpaper eye counts finding the secret as a discovery.
        if app.secret && !secret_seen {
            secret_seen = true;
            post_to_parent("dnr:secret");
        }
        if app.quit && !exited {
            exited = true;
            post_to_parent("dnr:exit");
        }
    });
    Ok(())
}

/// Panics show up in the browser console instead of vanishing.
fn console_error_panic_hook_set() {
    std::panic::set_hook(Box::new(|info| {
        web_sys::console::error_1(&JsValue::from_str(&info.to_string()));
    }));
}

fn js_err(e: JsValue) -> String {
    format!("{e:?}")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn h_and_l_switch_tabs() {
        let mut app = app::App::new(1);
        for _ in 0..app::BOOT_TICKS {
            app.on_tick();
        }
        app.on_key(vim_keys(KeyCode::Char('l')));
        assert_eq!(app.tab, app::Tab::Notes);
        app.on_key(vim_keys(KeyCode::Char('h')));
        assert_eq!(app.tab, app::Tab::Profile);
    }
}
