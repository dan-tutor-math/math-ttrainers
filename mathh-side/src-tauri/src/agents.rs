// Мост получает только выбранный адрес Mathh. У него нет доступа к состоянию панели.
use serde::{Deserialize, Serialize};
use std::io::{BufRead, BufReader};
use std::path::PathBuf;
use std::process::{ChildStdin, Command, Stdio};
use std::sync::Mutex;
use tauri::{AppHandle, Manager};

#[derive(Default)]
pub(crate) struct Bridge(Mutex<Session>);

// Сохраняем только предпочтение. Билет конкретной вкладки живёт в памяти моста.
#[derive(Deserialize, Serialize, Debug, PartialEq)]
pub(crate) struct Access {
    minutes: u32,
    idle: bool,
}

fn access_file(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_config_dir()
        .map(|dir| dir.join("agent-access.json"))
        .map_err(|_| "Папка настроек недоступна.".to_string())
}

fn preferences(file: &std::path::Path, value: Option<Access>) -> Result<Access, String> {
    if let Some(value) = value {
        // Мост может прочитать файл как раз при смене срока. Публикуем значение целиком.
        let temporary = file.with_extension("tmp");
        let bytes = serde_json::to_vec(&value).map_err(|e| e.to_string())?;
        std::fs::create_dir_all(file.parent().ok_or("Нет папки настроек.")?)
            .and_then(|_| std::fs::write(&temporary, bytes))
            .and_then(|_| std::fs::rename(temporary, file))
            .map_err(|_| "Не удалось сохранить срок доступа.".to_string())?;
        return Ok(value);
    }
    match std::fs::read(file) {
        Ok(bytes) => {
            serde_json::from_slice(&bytes).map_err(|_| "Выберите срок доступа заново.".into())
        }
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Access {
            minutes: 60,
            idle: true,
        }),
        Err(_) => Err("Не удалось прочитать срок доступа.".into()),
    }
}

#[tauri::command]
pub(crate) fn agent_access(
    window: tauri::WebviewWindow,
    app: AppHandle,
    value: Option<Access>,
) -> Result<Access, String> {
    if window.label() != "settings" {
        return Err("Откройте настройки Mathh Side.".into());
    }
    preferences(&access_file(&app)?, value)
}

#[derive(Default)]
struct Session {
    running: bool,
    input: Option<ChildStdin>,
    ready: bool,
    preview: bool,
    error: Option<String>,
}

#[derive(Serialize)]
pub(crate) struct Status {
    state: &'static str,
    error: Option<String>,
}

impl Bridge {
    pub(crate) fn stop(&self) {
        // EOF также срабатывает при аварийном завершении панели.
        self.0.lock().unwrap().input.take();
    }

    fn status(&self) -> Status {
        let session = self.0.lock().unwrap();
        let state = if !cfg!(target_os = "macos") {
            "unsupported"
        } else if !session.running {
            "off"
        } else if session.input.is_none() {
            "stopping"
        } else if !session.ready {
            "starting"
        } else if session.preview {
            "preview"
        } else {
            "site"
        };
        Status {
            state,
            error: session.error.clone(),
        }
    }

    fn start(&self, app: &AppHandle, preview: bool) -> Result<(), String> {
        let mut session = self.0.lock().unwrap();
        if session.running {
            if session.preview != preview || session.input.is_none() {
                return Err(
                    "Остановите предыдущее подключение в настройках панели и повторите запуск."
                        .into(),
                );
            }
            return Ok(());
        }
        let directory = app
            .path()
            .resource_dir()
            .map_err(|_| "Переустановите Mathh Side.")?
            .join("agents");
        let script = directory.join("mathh-bridge/server.mjs");
        if !script.is_file() {
            return Err("Не найдены файлы подключения. Обновите Mathh Side.".into());
        }
        let mut paths = vec!["/opt/homebrew/bin".into(), "/usr/local/bin".into()];
        paths.push(
            app.path()
                .home_dir()
                .map_err(|_| "Нет доступа к домашней папке.")?
                .join(".local/bin"),
        );
        for path in [
            "/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS",
            "/Applications/Codex.app/Contents/Resources",
            "/usr/bin",
            "/bin",
        ] {
            paths.push(path.into());
        }
        let path = std::env::join_paths(&paths).map_err(|_| "Проверьте установку Node.js.")?;
        let node = paths
            .iter()
            .map(|p| p.join("node"))
            .find(|p| p.is_file())
            .ok_or("Установите Node.js 22 или новее с nodejs.org.")?;
        let mut child = Command::new(node)
            .current_dir(directory)
            .arg(script)
            .arg(if preview { "--side-preview" } else { "--side" })
            .env("PATH", path)
            .env("MATHH_ACCESS_FILE", access_file(app)?)
            .env("MATHH_ACP_REGISTRY", super::acp::path(app)?)
            .env_remove("NODE_OPTIONS")
            .env_remove("NODE_PATH")
            .env_remove("MATHH_CODEX_BIN")
            .env_remove("MATHH_CLAUDE_BIN")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|_| "Не удалось запустить Node.js. Проверьте установку.")?;
        *session = Session {
            running: true,
            input: child.stdin.take(),
            ready: false,
            preview,
            error: None,
        };
        let handle = app.clone();
        std::thread::spawn(move || {
            // До сигнала от сервера порт может оказаться занят другой программой.
            let bridge = handle.state::<Bridge>();
            let mut reader = BufReader::new(child.stdout.take().unwrap());
            let mut line = String::new();
            if reader.read_line(&mut line).is_ok() && line.trim() == "ready" {
                bridge.0.lock().unwrap().ready = true;
            }
            let success = child.wait().is_ok_and(|status| status.success());
            let mut session = bridge.0.lock().unwrap();
            let failed = !success && session.input.is_some();
            *session = Session::default();
            if failed {
                session.error = Some("Проверьте Node.js 22 или новее и закройте старое подключение Mathh AI, если оно запущено.".into());
                drop(session);
                show_settings(handle.clone());
            }
        });
        Ok(())
    }
}

fn show_settings(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let _ = super::settings(app).await;
    });
}

#[tauri::command]
pub(crate) fn agent_control(
    window: tauri::WebviewWindow,
    app: AppHandle,
    action: String,
) -> Result<Status, String> {
    if window.label() != "settings" {
        return Err("Откройте настройки Mathh Side.".into());
    }
    let bridge = app.state::<Bridge>();
    match action.as_str() {
        "start" if cfg!(target_os = "macos") => bridge.start(&app, false)?,
        "stop" => bridge.stop(),
        "status" => (),
        _ => return Err("Недоступная команда.".into()),
    }
    Ok(bridge.status())
}

#[cfg(target_os = "macos")]
#[derive(Debug, PartialEq)]
enum Route<'a> {
    Chat(bool),
    Qwen(&'a str),
}

#[cfg(target_os = "macos")]
fn route(url: &str) -> Option<Route<'_>> {
    match url {
        "mathh-side://agents/site" | "mathh-local-ai://agents/site" => Some(Route::Chat(false)),
        "mathh-side://agents/preview" | "mathh-local-ai://agents/preview" => {
            Some(Route::Chat(true))
        }
        _ => {
            let tag = url.strip_prefix("mathh-local-ai://connect/")?;
            (tag.len() == 64
                && tag
                    .bytes()
                    .all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c)))
            .then_some(Route::Qwen(tag))
        }
    }
}

#[cfg(target_os = "macos")]
pub(crate) fn open(app: &AppHandle, url: &str) {
    let bridge = app.state::<Bridge>();
    let result = match route(url) {
        Some(Route::Chat(preview)) => bridge.start(app, preview),
        Some(Route::Qwen(tag)) => {
            let Some(script) = app
                .path()
                .home_dir()
                .ok()
                .map(|h| h.join("Desktop/папка/output/Астра — живая проверка/from_menu.py"))
                .filter(|p| p.is_file())
            else {
                bridge.0.lock().unwrap().error =
                    Some("Локальная модель Qwen на этом Mac не настроена.".into());
                show_settings(app.clone());
                return;
            };
            let child = Command::new("/opt/homebrew/bin/python3")
                .arg("-Bu")
                .arg(script)
                .arg(tag)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn();
            child
                .map(|mut child| {
                    std::thread::spawn(move || {
                        let _ = child.wait();
                    });
                })
                .map_err(|_| "Проверьте установку Qwen на Mac.".to_string())
        }
        None => return,
    };
    if let Err(message) = result {
        bridge.0.lock().unwrap().error = Some(message);
        show_settings(app.clone());
    }
}

#[cfg(all(test, target_os = "macos"))]
mod tests {
    use super::*;
    #[test]
    fn remembers_duration_but_never_a_ticket() {
        let file = std::env::temp_dir().join(format!(
            "mathh-access-{}-{}.json",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        assert_eq!(
            preferences(&file, None).unwrap(),
            Access {
                minutes: 60,
                idle: true
            }
        );
        for (minutes, idle) in [(360, true), (135, false), (0, true), (0, false)] {
            preferences(&file, Some(Access { minutes, idle })).unwrap();
            assert_eq!(preferences(&file, None).unwrap(), Access { minutes, idle });
        }
        assert_eq!(
            std::fs::read_to_string(&file).unwrap(),
            r#"{"minutes":0,"idle":false}"#
        );
    }
    #[test]
    fn only_known_links() {
        assert_eq!(route("mathh-side://agents/site"), Some(Route::Chat(false)));
        assert_eq!(
            route("mathh-side://agents/preview"),
            Some(Route::Chat(true))
        );
        let tag = "f".repeat(64);
        assert_eq!(
            route(&format!("mathh-local-ai://connect/{tag}")),
            Some(Route::Qwen(&tag))
        );
        for bad in [
            "mathh-side://agents/site?x=1",
            "mathh-side://agents/site/more",
            "mathh-side://agents/stop",
            "mathh-side://agents/site#x",
            "mathh-local-ai://connect/no",
        ] {
            assert_eq!(route(bad), None);
        }
    }
}
