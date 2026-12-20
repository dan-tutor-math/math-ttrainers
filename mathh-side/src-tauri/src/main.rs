#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod chrome;
mod agents;
mod acp;

use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

#[derive(Deserialize)]
struct Region {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    radius: f64,
    id: String,
}

impl Region {
    fn contains(&self, x: f64, y: f64) -> bool {
        let r = self
            .radius
            .min(self.width / 2.0)
            .min(self.height / 2.0)
            .max(0.0);
        let dx = ((x - self.x - self.width / 2.0).abs() - self.width / 2.0 + r).max(0.0);
        let dy = ((y - self.y - self.height / 2.0).abs() - self.height / 2.0 + r).max(0.0);
        dx * dx + dy * dy <= r * r
    }
}

#[derive(Default)]
struct Surface {
    areas: Vec<Region>,
    active: String,
    dragging: bool,
}

fn point_at(panel: &WebviewWindow, x: f64, y: f64) -> Option<String> {
    let state = panel.state::<Mutex<Surface>>();
    let mut surface = state.lock().ok()?;
    if surface.dragging {
        return None;
    }
    let target = surface
        .areas
        .iter()
        .find(|r| r.contains(x, y))
        .map(|r| r.id.as_str())
        .unwrap_or("");
    if target == surface.active {
        return None;
    }
    let next = target.to_owned();
    surface.active = next.clone();
    Some(next)
}

#[cfg(target_os = "macos")]
mod pointer {
    use super::*;
    use block2::RcBlock;
    use objc2::rc::Retained;
    use objc2_app_kit::{NSEvent, NSEventMask, NSWindow, NSWindowCollectionBehavior};
    use std::ptr::NonNull;

    // AppKit вызывает оба обработчика в главном потоке. Прозрачная часть
    // прямоугольного окна должна пропускать клики на рабочий стол.
    fn update(panel: &WebviewWindow, window: &NSWindow) {
        let p = window.mouseLocationOutsideOfEventStream();
        if let Some(target) = point_at(panel, p.x, window.frame().size.height - p.y) {
            window.setIgnoresMouseEvents(target.is_empty());
            let _ = panel.emit("pointer-area", target);
        }
    }

    pub fn native(panel: &WebviewWindow) -> Retained<NSWindow> {
        // Указатель принадлежит существующему окну Tauri. Мониторы держат
        // собственную ссылку, пока работает приложение.
        unsafe { Retained::retain(panel.ns_window().unwrap().cast::<NSWindow>()).unwrap() }
    }

    // Система может переставить окно после отключения монитора без смены масштаба.
    static APP: std::sync::OnceLock<AppHandle> = std::sync::OnceLock::new();
    #[link(name = "CoreGraphics", kind = "framework")]
    extern "C" {
        fn CGDisplayRegisterReconfigurationCallback(
            callback: extern "C" fn(u32, u32, *mut std::ffi::c_void),
            data: *mut std::ffi::c_void,
        ) -> i32;
    }
    extern "C" fn screens_changed(_: u32, flags: u32, _: *mut std::ffi::c_void) {
        if flags & 1 == 0 {
            if let Some(app) = APP.get() {
                let _ = app.emit("displays-changed", ());
            }
        }
    }

    pub fn install(panel: &WebviewWindow) {
        let _ = APP.set(panel.app_handle().clone());
        // Обработчик живёт до завершения приложения и не хранит указатель на окно.
        unsafe {
            CGDisplayRegisterReconfigurationCallback(screens_changed, std::ptr::null_mut());
        }
        let window = native(panel);
        window.setIgnoresMouseEvents(true);
        window.setAcceptsMouseMovedEvents(true);
        let mut behavior = window.collectionBehavior();
        behavior.remove(NSWindowCollectionBehavior::FullScreenPrimary);
        behavior.insert(NSWindowCollectionBehavior::FullScreenAuxiliary);
        window.setCollectionBehavior(behavior);
        let global_panel = panel.clone();
        let global_window = window.clone();
        let outside = RcBlock::new(move |_: NonNull<NSEvent>| {
            update(&global_panel, &global_window);
        });
        let local_panel = panel.clone();
        let inside = RcBlock::new(move |event: NonNull<NSEvent>| {
            update(&local_panel, &window);
            event.as_ptr()
        });
        let mask = NSEventMask::MouseMoved | NSEventMask::LeftMouseDragged;
        NSEvent::addGlobalMonitorForEventsMatchingMask_handler(mask, &outside);
        // Локальный обработчик возвращает исходное событие без замены.
        unsafe {
            NSEvent::addLocalMonitorForEventsMatchingMask_handler(mask, &inside);
        }
    }

    pub fn refresh(panel: &WebviewWindow) {
        let window = native(panel);
        update(panel, &window);
        if !window.isVisible() {
            window.orderFrontRegardless();
        }
    }
}

#[cfg(not(target_os = "macos"))]
mod pointer {
    use super::*;
    pub fn install(panel: &WebviewWindow) {
        let panel = panel.clone();
        let _ = panel.set_ignore_cursor_events(true);
        std::thread::spawn(move || {
            while let Ok(pos) = panel.cursor_position() {
                let Ok(origin) = panel.inner_position() else {
                    break;
                };
                let scale = panel.scale_factor().unwrap_or(1.0);
                let x = (pos.x - origin.x as f64) / scale;
                let y = (pos.y - origin.y as f64) / scale;
                if let Some(target) = point_at(&panel, x, y) {
                    let _ = panel.set_ignore_cursor_events(target.is_empty());
                    let _ = panel.emit("pointer-area", target);
                }
                std::thread::sleep(std::time::Duration::from_millis(32));
            }
        });
    }
    pub fn refresh(panel: &WebviewWindow) {
        if !panel.is_visible().unwrap_or(false) {
            let _ = panel.show();
        }
    }
}

#[tauri::command]
fn surface(window: WebviewWindow, areas: Vec<Region>) {
    if window.label() != "main" {
        return;
    }
    window.state::<Mutex<Surface>>().lock().unwrap().areas = areas;
    pointer::refresh(&window);
}

#[derive(Clone, Copy, PartialEq, Debug, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum Edge {
    Left,
    Right,
    Top,
    Bottom,
}

#[derive(Deserialize)]
struct Anchor {
    monitor: String,
    edge: Edge,
    fraction: f64,
    offset: f64,
}

struct Screen {
    name: String,
    left: f64,
    top: f64,
    width: f64,
    height: f64,
    scale: f64,
}

impl Screen {
    fn distance(&self, x: f64, y: f64) -> f64 {
        let dx = x - x.clamp(self.left, self.left + self.width);
        let dy = y - y.clamp(self.top, self.top + self.height);
        dx * dx + dy * dy
    }
}

#[derive(Serialize)]
struct Placement {
    monitor: String,
    edge: Edge,
    fraction: f64,
    along: f64,
    cross: f64,
    origin: (f64, f64),
    scale: f64,
    cursor: Option<(f64, f64)>,
}

fn layout(
    screens: &[Screen],
    anchor: Anchor,
    cursor: Option<(f64, f64)>,
    dragging: bool,
    size: (f64, f64),
) -> Option<Placement> {
    let screen = match cursor {
        Some((x, y)) => screens
            .iter()
            .min_by(|a, b| a.distance(x, y).total_cmp(&b.distance(x, y))),
        None => screens
            .iter()
            .find(|m| m.name == anchor.monitor)
            .or_else(|| screens.first()),
    }?;
    let (w, h) = (screen.width, screen.height);
    let mut edge = anchor.edge;
    let (mut x, mut y) = if let Some((px, py)) = cursor {
        let x = (px - screen.left).clamp(0.0, w);
        let y = (py - screen.top).clamp(0.0, h);
        if !dragging {
            let distances = [
                (Edge::Left, x),
                (Edge::Right, w - x),
                (Edge::Top, y),
                (Edge::Bottom, h - y),
            ];
            edge = distances.into_iter().min_by(|a, b| a.1.total_cmp(&b.1))?.0;
        }
        (x, y)
    } else {
        let fraction = anchor.fraction.clamp(0.0, 1.0);
        (w * fraction, h * fraction)
    };
    let horizontal = matches!(edge, Edge::Top | Edge::Bottom);
    if cursor.is_some() && horizontal == matches!(anchor.edge, Edge::Top | Edge::Bottom) {
        let shift = anchor.offset * screen.scale;
        if horizontal {
            x = (x - shift).clamp(0.0, w)
        } else {
            y = (y - shift).clamp(0.0, h)
        }
    }
    if !dragging {
        match edge {
            Edge::Left => x = 0.0,
            Edge::Right => x = w,
            Edge::Top => y = 0.0,
            Edge::Bottom => y = h,
        }
    }
    // Прямоугольник WebView целиком на дисплее. Возле углов двигается
    // сама панель внутри него, иначе её центр застрял бы в 260 точках от края.
    let ox = (x - size.0 / 2.0).clamp(0.0, (w - size.0).max(0.0)).round();
    let oy = (y - size.1 / 2.0).clamp(0.0, (h - size.1).max(0.0)).round();
    let (along, cross, fraction) = if horizontal {
        (x - ox, y - oy, x / w)
    } else {
        (y - oy, x - ox, y / h)
    };
    Some(Placement {
        monitor: screen.name.clone(),
        edge,
        fraction,
        along: along / screen.scale,
        cross: cross / screen.scale,
        origin: (screen.left + ox, screen.top + oy),
        scale: screen.scale,
        cursor,
    })
}

#[cfg(target_os = "macos")]
fn reposition(
    panel: &WebviewWindow,
    anchor: Anchor,
    follow: bool,
    dragging: bool,
    cursor: Option<(f64, f64)>,
    measure: bool,
) -> Option<Placement> {
    use objc2::MainThreadMarker;
    use objc2_app_kit::{NSEvent, NSScreen};
    let native = pointer::native(panel);
    let frame = native.frame();
    // Все координаты AppKit в точках. Инверсия Y работает и для экранов над основным.
    let displays = NSScreen::screens(MainThreadMarker::new()?);
    let mut screens = Vec::new();
    for screen in displays.iter() {
        let rect = screen.visibleFrame();
        let name = screen.localizedName().to_string();
        let index = screens
            .iter()
            .filter(|s: &&Screen| s.name.starts_with(&format!("{name}#")))
            .count();
        screens.push(Screen {
            name: format!("{name}#{index}"),
            left: rect.origin.x,
            top: -rect.origin.y - rect.size.height,
            width: rect.size.width,
            height: rect.size.height,
            scale: 1.0,
        });
    }
    let mouse = NSEvent::mouseLocation();
    let place = layout(
        &screens,
        anchor,
        cursor.or_else(|| follow.then_some((mouse.x, -mouse.y))),
        dragging,
        (frame.size.width, frame.size.height),
    )?;
    let mut origin = frame.origin;
    origin.x = place.origin.0;
    origin.y = -place.origin.1 - frame.size.height;
    if !measure && origin != frame.origin {
        native.setFrameOrigin(origin);
    }
    Some(place)
}

#[cfg(not(target_os = "macos"))]
fn reposition(
    panel: &WebviewWindow,
    anchor: Anchor,
    follow: bool,
    dragging: bool,
    cursor: Option<(f64, f64)>,
    measure: bool,
) -> Option<Placement> {
    let mut monitors = panel.available_monitors().ok()?;
    let primary = panel.primary_monitor().ok()??;
    monitors.sort_by_key(|monitor| monitor.position() != primary.position());
    let screens: Vec<_> = monitors
        .iter()
        .map(|m| {
            let rect = m.work_area();
            Screen {
                name: m.name().cloned().unwrap_or_default(),
                left: rect.position.x as f64,
                top: rect.position.y as f64,
                width: rect.size.width as f64,
                height: rect.size.height as f64,
                scale: m.scale_factor(),
            }
        })
        .collect();
    let mouse = panel.cursor_position().ok()?;
    let size = panel.outer_size().ok()?;
    let place = layout(
        &screens,
        anchor,
        cursor.or_else(|| follow.then_some((mouse.x, mouse.y))),
        dragging,
        (size.width as f64, size.height as f64),
    )?;
    let origin =
        tauri::PhysicalPosition::new(place.origin.0.round() as i32, place.origin.1.round() as i32);
    if !measure && panel.outer_position().ok() != Some(origin) {
        panel.set_position(origin).ok()?;
    }
    Some(place)
}

#[tauri::command]
fn position(
    window: WebviewWindow,
    anchor: Anchor,
    follow: bool,
    dragging: bool,
    cursor: Option<(f64, f64)>,
    measure: Option<bool>,
) -> Option<Placement> {
    // При расчёте места прилипания окно остаётся в точке отпускания.
    let measure = measure.unwrap_or(false);
    if !measure {
        window.state::<Mutex<Surface>>().lock().unwrap().dragging = dragging;
    }
    reposition(&window, anchor, follow, dragging, cursor, measure)
}

#[tauri::command]
fn grab(window: WebviewWindow, active: bool) {
    window.state::<Mutex<Surface>>().lock().unwrap().dragging = active;
    if !active {
        pointer::refresh(&window);
    }
}

#[tauri::command]
async fn settings(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("settings") {
        window.set_focus().map_err(|e| e.to_string())?;
    } else {
        WebviewWindowBuilder::new(
            &app,
            "settings",
            WebviewUrl::App("index.html?settings".into()),
        )
        .title("Mathh Side · Настройки")
        .inner_size(450.0, 660.0)
        .accept_first_mouse(true)
        .min_inner_size(370.0, 400.0)
        .center()
        .build()
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
async fn schedule(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("schedule") {
        window.show().map_err(|e| e.to_string())?;
        window.set_focus().map_err(|e| e.to_string())?;
    } else {
        WebviewWindowBuilder::new(&app, "schedule", WebviewUrl::App("schedule.html".into()))
            .title("Mathh Side · Расписание")
            .inner_size(1150.0, 780.0)
            .min_inner_size(560.0, 460.0)
            .center()
            .build()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn close_settings(window: WebviewWindow) {
    if window.label() == "settings" {
        let _ = window.close();
    }
}

#[tauri::command]
fn play_notice_sound(sound: String) {
    // Воспроизводим только выбранные короткие системные звуки. Отдельный
    // процесс на macOS не переводит фокус в приложение панели.
    #[cfg(target_os = "macos")]
    {
        let file = match sound.as_str() {
            "pop" => "/System/Library/Sounds/Pop.aiff",
            "glass" => "/System/Library/Sounds/Glass.aiff",
            _ => return,
        };
        std::thread::spawn(move || {
            let _ = std::process::Command::new("/usr/bin/afplay")
                .arg(file)
                .status();
        });
    }
    #[cfg(target_os = "windows")]
    {
        #[link(name = "user32")]
        extern "system" {
            fn MessageBeep(kind: u32) -> i32;
        }
        let kind = match sound.as_str() {
            "pop" => 0x40,
            "glass" => 0x20,
            _ => return,
        };
        unsafe {
            MessageBeep(kind);
        }
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    let _ = sound;
}

#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0)
}

fn main() {
    #[cfg(target_os = "macos")]
    if chrome::host_process() {
        return;
    }
    let builder = tauri::Builder::default();
    #[cfg(target_os = "macos")]
    let builder = builder.manage(chrome::Bridge::default());
    builder
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            let handle = app.clone();
            tauri::async_runtime::spawn(async move {
                let _ = settings(handle).await;
            });
        }))
        .manage(Mutex::new(Surface::default()))
        .manage(agents::Bridge::default())
        .invoke_handler(tauri::generate_handler![
            agents::agent_control,
            agents::agent_access,
            acp::acp_clients,
            surface,
            position,
            grab,
            settings,
            schedule,
            close_settings,
            play_notice_sound,
            quit,
            chrome::chrome_control,
            chrome::install_chrome,
            chrome::open_external
        ])
        .setup(|app| {
            #[cfg(target_os = "macos")]
            if let Err(error) = app.state::<chrome::Bridge>().start() {
                eprintln!("Связь с Chrome недоступна: {error}");
            }
            let panel = app.get_webview_window("main").unwrap();
            pointer::install(&panel);
            let handle = panel.clone();
            panel.on_window_event(move |event| {
                if matches!(
                    event,
                    tauri::WindowEvent::Moved(_) | tauri::WindowEvent::ScaleFactorChanged { .. }
                ) {
                    let _ = handle.emit("displays-changed", ());
                }
                if matches!(event, tauri::WindowEvent::Focused(false)) {
                    let _ = handle.emit("panel-blur", ());
                }
            });
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Ошибка запуска Mathh Side")
        .run(|app, event| match event {
            #[cfg(target_os = "macos")]
            tauri::RunEvent::Opened { urls } => {
                for url in urls {
                    agents::open(app, url.as_str());
                }
            }
            tauri::RunEvent::Exit => app.state::<agents::Bridge>().stop(),
            _ => {}
        });
}

#[cfg(test)]
mod tests {
    use super::*;

    fn screens() -> [Screen; 2] {
        [
            Screen {
                name: "wide".into(),
                left: -240.0,
                top: -1440.0,
                width: 2560.0,
                height: 1440.0,
                scale: 1.0,
            },
            Screen {
                name: "small".into(),
                left: 0.0,
                top: 0.0,
                width: 1440.0,
                height: 900.0,
                scale: 1.0,
            },
        ]
    }

    fn saved() -> Anchor {
        Anchor {
            monitor: "small".into(),
            edge: Edge::Right,
            fraction: 0.75,
            offset: 0.0,
        }
    }

    #[test]
    fn reconnect_after_lid_close() {
        let displays = screens();
        let size = (410., 520.);
        let before = layout(&displays, saved(), None, false, size).unwrap();
        assert_eq!(before.origin.0 + size.0, 1440.);
        let after = layout(&displays[..1], saved(), None, false, size).unwrap();
        assert_eq!(after.monitor, "wide");
        assert_eq!(after.origin.0 + size.0, 2320.);
        assert_eq!(after.origin.1 + after.along, -360.);
    }

    #[test]
    fn snap_uses_released_cursor_and_destination() {
        let displays = screens();
        let size = (410., 520.);
        let cursor = (2110., -700.);
        let dragged = layout(&displays, saved(), Some(cursor), true, size).unwrap();
        let target = layout(&displays, saved(), dragged.cursor, false, size).unwrap();
        assert_eq!(dragged.cursor, Some(cursor));
        assert_ne!(dragged.origin, target.origin);
        assert_eq!(target.edge, Edge::Right);
        assert_eq!(target.origin.0 + size.0, 2320.);
        let settled = layout(
            &displays,
            Anchor {
                monitor: target.monitor,
                edge: target.edge,
                fraction: target.fraction,
                offset: 0.0,
            },
            None,
            false,
            size,
        )
        .unwrap();
        assert_eq!(settled.origin, target.origin);
        assert!((settled.along - target.along).abs() < 0.001);
    }

    #[test]
    fn drag_across_all_edges() {
        let displays = screens();
        for (x, y, edge) in [
            (-230., -640., Edge::Left),
            (2300., -220., Edge::Right),
            (700., -1438., Edge::Top),
            (700., -15., Edge::Bottom),
        ] {
            let p = layout(&displays, saved(), Some((x, y)), false, (410., 520.)).unwrap();
            assert_eq!(p.edge, edge);
            assert_eq!(p.monitor, "wide");
            let (left, top) = p.origin;
            match edge {
                Edge::Left => assert_eq!(left, -240.),
                Edge::Right => assert_eq!(left + 410., 2320.),
                Edge::Top => assert_eq!(top, -1440.),
                Edge::Bottom => assert_eq!(top + 520., 0.),
            }
        }
    }
}
