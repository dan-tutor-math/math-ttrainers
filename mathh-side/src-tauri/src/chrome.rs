use serde_json::{json, Value};
use tauri::AppHandle;

#[cfg(target_os = "macos")]
mod mac {
    use super::*;
    use std::{
        fs::{self, DirBuilder},
        io::{self, Read, Write},
        os::unix::{
            fs::{DirBuilderExt, PermissionsExt},
            net::{UnixListener, UnixStream},
        },
        path::PathBuf,
        process::Command,
        sync::{mpsc, Arc, Mutex},
        thread,
        time::Duration,
    };
    use tauri::Manager;

    const ORIGIN: &str = "chrome-extension://ofamoojnejpehdoafpimnbemnbjccjgd/";
    const LIMIT: usize = 1024 * 1024;
    struct Job(Value, mpsc::SyncSender<Result<Value, String>>);

    #[derive(Clone, Copy)]
    pub(crate) enum Browser {
        Chrome,
        Yandex,
    }

    impl Browser {
        pub(crate) fn parse(value: Option<&str>) -> Result<Self, String> {
            match value {
                None | Some("chrome") => Ok(Self::Chrome),
                Some("yandex") => Ok(Self::Yandex),
                _ => Err("Выберите поддерживаемый браузер.".into()),
            }
        }

        fn socket_directory(self) -> &'static str {
            match self {
                Self::Chrome => "Mathh Side Chrome",
                Self::Yandex => "Mathh Side Yandex",
            }
        }

        fn label(self) -> &'static str {
            match self {
                Self::Chrome => "Chrome",
                Self::Yandex => "Яндекс Браузер",
            }
        }
    }

    #[derive(Clone, Default)]
    struct Connection(Arc<Mutex<Option<mpsc::SyncSender<Job>>>>);

    #[derive(Clone, Default)]
    pub(crate) struct Bridge {
        chrome: Connection,
        yandex: Connection,
    }

    impl Bridge {
        pub(crate) fn start(&self) -> io::Result<()> {
            let chrome = self.chrome.start(Browser::Chrome);
            let yandex = self.yandex.start(Browser::Yandex);
            chrome.and(yandex)
        }

        pub(crate) fn send(&self, browser: Browser, request: Value) -> Result<Value, String> {
            let connection = match browser {
                Browser::Chrome => &self.chrome,
                Browser::Yandex => &self.yandex,
            };
            connection.send(browser, request)
        }
    }

    fn home() -> io::Result<PathBuf> {
        std::env::var_os("HOME")
            .map(PathBuf::from)
            .ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "Домашняя папка недоступна"))
    }

    fn socket_path(browser: Browser) -> io::Result<PathBuf> {
        Ok(home()?
            .join("Library/Application Support")
            .join(browser.socket_directory())
            .join("control.sock"))
    }

    fn read_message(reader: &mut impl Read) -> io::Result<Value> {
        let mut size = [0; 4];
        reader.read_exact(&mut size)?;
        let size = u32::from_ne_bytes(size) as usize;
        if size == 0 || size > LIMIT {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "Размер сообщения",
            ));
        }
        let mut bytes = vec![0; size];
        reader.read_exact(&mut bytes)?;
        Ok(serde_json::from_slice(&bytes)?)
    }

    fn write_message(writer: &mut impl Write, value: &Value) -> io::Result<()> {
        let bytes = serde_json::to_vec(value)?;
        if bytes.len() > LIMIT {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "Размер сообщения",
            ));
        }
        writer.write_all(&(bytes.len() as u32).to_ne_bytes())?;
        writer.write_all(&bytes)?;
        writer.flush()
    }

    pub(crate) fn host_process() -> bool {
        let mut args = std::env::args().skip(1);
        let browser = match args.next().as_deref() {
            Some(ORIGIN) => Browser::Chrome,
            Some("--mathh-side-yandex") if args.next().as_deref() == Some(ORIGIN) => {
                Browser::Yandex
            }
            _ => return false,
        };
        let Ok(path) = socket_path(browser) else {
            return true;
        };
        let mut input = io::stdin().lock();
        let mut output = io::stdout().lock();
        // Профиль браузера может остаться открытым после перезапуска панели.
        loop {
            let Ok(mut stream) = UnixStream::connect(&path) else {
                thread::sleep(Duration::from_millis(330));
                continue;
            };
            let mut heard = false;
            while let Ok(message) = read_message(&mut stream) {
                heard = true;
                if write_message(&mut output, &message).is_err() {
                    return true;
                }
                let Ok(response) = read_message(&mut input) else {
                    return true;
                };
                if write_message(&mut stream, &response).is_err() {
                    break;
                }
            }
            // Второй профиль в той же системе ждёт ручного подключения.
            if !heard {
                break;
            }
            thread::sleep(Duration::from_millis(330));
        }
        true
    }

    impl Connection {
        fn start(&self, browser: Browser) -> io::Result<()> {
            let path = socket_path(browser)?;
            let parent = path.parent().unwrap();
            DirBuilder::new()
                .recursive(true)
                .mode(0o700)
                .create(parent)?;
            fs::set_permissions(parent, fs::Permissions::from_mode(0o700))?;
            if path.exists() {
                if UnixStream::connect(&path).is_ok() {
                    return Ok(());
                }
                fs::remove_file(&path)?;
            }
            let listener = UnixListener::bind(&path)?;
            let bridge = self.clone();
            thread::spawn(move || {
                for socket in listener.incoming().flatten() {
                    let bridge = bridge.clone();
                    thread::spawn(move || bridge.serve(browser, socket));
                }
            });
            Ok(())
        }

        fn serve(&self, browser: Browser, mut socket: UnixStream) {
            let (send, receive) = mpsc::sync_channel::<Job>(8);
            {
                let mut active = self.0.lock().unwrap();
                // Для каждого браузера отвечают только окна одного подключённого профиля.
                if active.is_some() {
                    return;
                }
                *active = Some(send);
            }
            let _ = socket.set_read_timeout(Some(Duration::from_secs(14)));
            let _ = socket.set_write_timeout(Some(Duration::from_secs(2)));
            loop {
                let job = receive.recv_timeout(Duration::from_secs(1)).ok();
                let ping = json!({ "op": "ping" });
                let message = job.as_ref().map(|job| &job.0).unwrap_or(&ping);
                let response =
                    write_message(&mut socket, message).and_then(|_| read_message(&mut socket));
                let connected = response.is_ok();
                if let Some(Job(_, reply)) = job {
                    let answer = match response {
                        Ok(data) if data["ok"] == true => Ok(data["value"].clone()),
                        Ok(data) => Err(data["error"]
                            .as_str()
                            .unwrap_or("Ошибка браузера")
                            .to_owned()),
                        Err(_) => Err(format!(
                            "{} не подтвердил действие. Проверьте уже открытое окно.",
                            browser.label()
                        )),
                    };
                    let _ = reply.send(answer);
                }
                if !connected {
                    break;
                }
            }
            *self.0.lock().unwrap() = None;
        }

        fn send(&self, browser: Browser, request: Value) -> Result<Value, String> {
            let active = self.0.lock().map_err(|e| e.to_string())?.clone();
            let Some(active) = active else {
                return Ok(json!({ "connected": false }));
            };
            let (send, receive) = mpsc::sync_channel(1);
            active
                .try_send(Job(request, send))
                .map_err(|_| format!("{} занят. Повторите действие.", browser.label()))?;
            let value = receive
                .recv_timeout(Duration::from_secs(35))
                .map_err(|_| {
                    format!(
                        "{} не подтвердил действие. Проверьте уже открытое окно.",
                        browser.label()
                    )
                })??;
            Ok(json!({ "connected": true, "value": value }))
        }
    }

    pub(crate) fn register(app: AppHandle, browser: Browser) -> Result<String, String> {
        let (directory, bundle, page) = match browser {
            Browser::Chrome => ("Google/Chrome", "com.google.Chrome", "chrome://extensions/"),
            Browser::Yandex => (
                "Yandex/YandexBrowser",
                "ru.yandex.desktop.yandex-browser",
                "browser://extensions/",
            ),
        };
        let folder = home()
            .map_err(|e| e.to_string())?
            .join("Library/Application Support")
            .join(directory)
            .join("NativeMessagingHosts");
        fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
        let binary = std::env::current_exe().map_err(|e| e.to_string())?;
        let path = match browser {
            Browser::Chrome => binary,
            Browser::Yandex => {
                // Каждый браузер запускает свой мост. Все аргументы браузера
                // передаются исходному приложению для проверки origin расширения.
                let launcher = folder.join("app.mathh.side-host");
                let temp = folder.join("app.mathh.side-host.tmp");
                let executable = binary.to_str().ok_or("Путь к приложению недоступен.")?;
                let escaped = executable.replace('\'', "'\\''");
                fs::write(
                    &temp,
                    format!("#!/bin/sh\nexec '{escaped}' --mathh-side-yandex \"$@\"\n"),
                )
                .and_then(|_| fs::set_permissions(&temp, fs::Permissions::from_mode(0o700)))
                .and_then(|_| fs::rename(&temp, &launcher))
                .map_err(|e| e.to_string())?;
                launcher
            }
        };
        let manifest = json!({
            "name": "app.mathh.side", "description": "Mathh Side",
            "path": path, "type": "stdio", "allowed_origins": [ORIGIN],
        });
        let staged = folder.join("app.mathh.side.json.tmp");
        fs::write(&staged, manifest.to_string()).map_err(|e| e.to_string())?;
        fs::rename(staged, folder.join("app.mathh.side.json")).map_err(|e| e.to_string())?;
        let extension = app
            .path()
            .resource_dir()
            .map_err(|e| e.to_string())?
            .join("chrome");
        if !extension.join("manifest.json").is_file() {
            return Err("Папка расширения отсутствует. Откройте сборку Mathh Side.app.".into());
        }
        Command::new("open")
            .arg(&extension)
            .spawn()
            .map_err(|e| e.to_string())?;
        Command::new("open")
            .args(["-b", bundle, page])
            .spawn()
            .map_err(|e| e.to_string())?;
        Ok(extension.to_string_lossy().into())
    }
    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn commands_reach_only_the_selected_browser() {
            let bridge = Bridge::default();
            let links = [
                (Browser::Chrome, bridge.chrome.clone(), "chrome"),
                (Browser::Yandex, bridge.yandex.clone(), "yandex"),
            ];
            let mut workers = Vec::new();
            for (browser, connection, label) in links {
                let (server, mut client) = UnixStream::pair().unwrap();
                client
                    .set_read_timeout(Some(Duration::from_secs(5)))
                    .unwrap();
                let served = thread::spawn(move || connection.serve(browser, server));
                let (ready, wait) = mpsc::sync_channel(1);
                let worker = thread::spawn(move || {
                    while let Ok(message) = read_message(&mut client) {
                        let ping = message["op"] == "ping";
                        write_message(&mut client, &json!({ "ok": true, "value": label })).unwrap();
                        if ping {
                            let _ = ready.try_send(());
                        } else {
                            break;
                        }
                    }
                });
                wait.recv_timeout(Duration::from_secs(5)).unwrap();
                workers.push((served, worker, wait));
            }
            assert_eq!(
                bridge
                    .send(Browser::Yandex, json!({ "op": "probe" }))
                    .unwrap()["value"],
                "yandex"
            );
            assert_eq!(
                bridge
                    .send(Browser::Chrome, json!({ "op": "probe" }))
                    .unwrap()["value"],
                "chrome"
            );
            for (served, worker, _) in workers {
                worker.join().unwrap();
                served.join().unwrap();
            }
        }
    }
}

#[cfg(target_os = "macos")]
pub(crate) use mac::{host_process, Bridge};

#[tauri::command]
pub(crate) async fn chrome_control(
    app: AppHandle,
    request: Value,
    browser: Option<String>,
) -> Result<Value, String> {
    #[cfg(target_os = "macos")]
    {
        use tauri::Manager;
        let browser = mac::Browser::parse(browser.as_deref())?;
        let bridge = app.state::<Bridge>().inner().clone();
        tauri::async_runtime::spawn_blocking(move || bridge.send(browser, request))
            .await
            .map_err(|e| e.to_string())?
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (app, request, browser);
        Ok(json!({ "connected": false }))
    }
}

#[tauri::command]
pub(crate) fn install_chrome(app: AppHandle, browser: Option<String>) -> Result<String, String> {
    #[cfg(target_os = "macos")]
    {
        mac::register(app, mac::Browser::parse(browser.as_deref())?)
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (app, browser);
        Err("Управление окнами браузера доступно на macOS.".into())
    }
}

#[tauri::command]
pub(crate) fn open_external(url: String) -> Result<(), String> {
    let parsed = tauri::Url::parse(&url).map_err(|_| "Некорректная ссылка.")?;
    if !matches!(parsed.scheme(), "http" | "https")
        || !parsed.username().is_empty()
        || parsed.password().is_some()
    {
        return Err("Некорректная ссылка.".into());
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(parsed.as_str())
            .spawn()
            .map(|_| ())
            .map_err(|e| e.to_string())
    }
    #[cfg(not(target_os = "macos"))]
    Err("Открытие из панели доступно на macOS.".into())
}
