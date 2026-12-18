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

    #[derive(Clone, Default)]
    pub(crate) struct Bridge(Arc<Mutex<Option<mpsc::SyncSender<Job>>>>);

    fn home() -> io::Result<PathBuf> {
        std::env::var_os("HOME")
            .map(PathBuf::from)
            .ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "Домашняя папка недоступна"))
    }

    fn socket_path() -> io::Result<PathBuf> {
        Ok(home()?.join("Library/Application Support/Mathh Side Chrome/control.sock"))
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
        if std::env::args().nth(1).as_deref() != Some(ORIGIN) {
            return false;
        }
        let Ok(path) = socket_path() else { return true };
        let mut input = io::stdin().lock();
        let mut output = io::stdout().lock();
        // Профиль Chrome может остаться открытым после перезапуска панели.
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

    impl Bridge {
        pub(crate) fn start(&self) -> io::Result<()> {
            let path = socket_path()?;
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
                    thread::spawn(move || bridge.serve(socket));
                }
            });
            Ok(())
        }

        fn serve(&self, mut socket: UnixStream) {
            let (send, receive) = mpsc::sync_channel::<Job>(8);
            {
                let mut active = self.0.lock().unwrap();
                // Подключён только один профиль Chrome, чтобы открытие не дублировалось.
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
                        Ok(data) => {
                            Err(data["error"].as_str().unwrap_or("Ошибка Chrome").to_owned())
                        }
                        Err(_) => Err(
                            "Chrome не подтвердил действие. Проверьте уже открытое окно.".into(),
                        ),
                    };
                    let _ = reply.send(answer);
                }
                if !connected {
                    break;
                }
            }
            *self.0.lock().unwrap() = None;
        }

        pub(crate) fn send(&self, request: Value) -> Result<Value, String> {
            let active = self.0.lock().map_err(|e| e.to_string())?.clone();
            let Some(active) = active else {
                return Ok(json!({ "connected": false }));
            };
            let (send, receive) = mpsc::sync_channel(1);
            active
                .try_send(Job(request, send))
                .map_err(|_| "Chrome занят. Повторите действие.")?;
            let value = receive
                .recv_timeout(Duration::from_secs(35))
                .map_err(|_| "Chrome не подтвердил действие. Проверьте уже открытое окно.")??;
            Ok(json!({ "connected": true, "value": value }))
        }
    }

    pub(crate) fn register(app: AppHandle) -> Result<String, String> {
        let folder = home()
            .map_err(|e| e.to_string())?
            .join("Library/Application Support/Google/Chrome/NativeMessagingHosts");
        fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
        let path = std::env::current_exe().map_err(|e| e.to_string())?;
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
            .args(["-a", "Google Chrome", "chrome://extensions/"])
            .spawn()
            .map_err(|e| e.to_string())?;
        Ok(extension.to_string_lossy().into())
    }
}

#[cfg(target_os = "macos")]
pub(crate) use mac::{host_process, Bridge};

#[tauri::command]
pub(crate) async fn chrome_control(app: AppHandle, request: Value) -> Result<Value, String> {
    #[cfg(target_os = "macos")]
    {
        use tauri::Manager;
        let bridge = app.state::<Bridge>().inner().clone();
        tauri::async_runtime::spawn_blocking(move || bridge.send(request))
            .await
            .map_err(|e| e.to_string())?
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (app, request);
        Ok(json!({ "connected": false }))
    }
}

#[tauri::command]
pub(crate) fn install_chrome(app: AppHandle) -> Result<String, String> {
    #[cfg(target_os = "macos")]
    {
        mac::register(app)
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = app;
        Err("Управление Chrome доступно на macOS.".into())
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
