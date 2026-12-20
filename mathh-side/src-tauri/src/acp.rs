// Веб-страница не передаёт ни путь, ни флаги. Даже окно настроек получает только имя и отпечаток.
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

#[derive(Serialize, Deserialize)]
struct Agent {
    label: String,
    id: String,
    file: PathBuf,
}

#[derive(Default, Serialize, Deserialize)]
struct Registry {
    active: String,
    entries: Vec<Agent>,
}

pub(crate) fn path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app
        .path()
        .app_config_dir()
        .map_err(|_| "Нет папки настроек.")?
        .join("acp.json"))
}

fn inspect(file: &Path) -> Result<Agent, String> {
    use std::io::Read;
    let err = "Выберите исполняемый файл агента для Mac, который сам запускает ACP по stdio.";
    let file = file.canonicalize().map_err(|_| err)?;
    let meta = file.metadata().map_err(|_| err)?;
    if !meta.is_file() || meta.len() > 1024 * 1024 * 1024 {
        return Err(err.into());
    }
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        if meta.permissions().mode() & 0o111 == 0 {
            return Err(err.into());
        }
    }
    let mut source = std::fs::File::open(&file).map_err(|_| err)?;
    let mut magic = [0u8; 4];
    source.read_exact(&mut magic).map_err(|_| err)?;
    if !matches!(
        u32::from_be_bytes(magic),
        0xcffaedfe | 0xcafebabe | 0xcafebabf
    ) {
        return Err(err.into());
    }
    let mut hash = Sha256::new();
    hash.update(magic);
    let mut buf = [0; 65536];
    loop {
        let n = source.read(&mut buf).map_err(|_| err)?;
        if n == 0 {
            break;
        }
        hash.update(&buf[..n]);
    }
    let label: String = file
        .file_name()
        .and_then(|v| v.to_str())
        .ok_or(err)?
        .chars()
        .filter(|c| c.is_alphanumeric() || " ._-".contains(*c))
        .take(48)
        .collect();
    if label.trim().is_empty() {
        return Err(err.into());
    }
    Ok(Agent {
        file,
        id: hash.finalize().iter().map(|b| format!("{b:02x}")).collect(),
        label,
    })
}

fn change(path: PathBuf, action: String, id: Option<String>) -> Result<serde_json::Value, String> {
    let error = "Не удалось прочитать список агентов.";
    let mut data: Registry = match std::fs::read(&path) {
        Ok(bytes) => serde_json::from_slice(&bytes).map_err(|_| error)?,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Registry::default(),
        Err(_) => return Err(error.into()),
    };
    match action.as_str() {
        "add" if cfg!(target_os = "macos") => {
            let picked=std::process::Command::new("/usr/bin/osascript").args(["-e",
              r#"POSIX path of (choose file with prompt "Выберите исполняемый файл автономного агента ACP")"#])
                .output().map_err(|_|"Не удалось открыть выбор файла.")?;
            if !picked.status.success() {
                return Err("Добавление отменено.".into());
            }
            let raw = String::from_utf8(picked.stdout).map_err(|_| error)?;
            let entry = inspect(Path::new(raw.trim_end_matches('\n')))?;
            data.entries
                .retain(|v| v.id != entry.id && v.file != entry.file);
            data.active = entry.id.clone();
            data.entries.push(entry);
        }
        "select"
            if data
                .entries
                .iter()
                .any(|entry| Some(&entry.id) == id.as_ref()) =>
        {
            data.active = id.unwrap()
        }
        "list" => (),
        _ => return Err("Выберите добавленного агента.".into()),
    }
    if action != "list" {
        let temp = path.with_extension("tmp");
        std::fs::create_dir_all(path.parent().ok_or(error)?)
            .and_then(|_| std::fs::write(&temp, serde_json::to_vec(&data)?))
            .and_then(|_| std::fs::rename(temp, path))
            .map_err(|_| "Не удалось сохранить выбор агента.")?;
    }
    Ok(
        serde_json::json!({"active":data.active,"entries":data.entries.iter().map(|v|serde_json::json!({"id":v.id,"label":v.label})).collect::<Vec<_>>()}),
    )
}

#[tauri::command]
pub(crate) async fn acp_clients(
    window: tauri::WebviewWindow,
    app: AppHandle,
    action: String,
    id: Option<String>,
) -> Result<serde_json::Value, String> {
    if window.label() != "settings" {
        return Err("Откройте настройки Mathh Side.".into());
    }
    let file = path(&app)?;
    tauri::async_runtime::spawn_blocking(move || change(file, action, id))
        .await
        .map_err(|_| "Ошибка чтения файла.")?
}

#[cfg(all(test, target_os = "macos"))]
mod tests {
    use super::*;
    #[test]
    fn only_native_local_selection() {
        let own = std::env::current_exe().unwrap();
        let item = inspect(&own).unwrap();
        assert_eq!(item.id.len(), 64);
        assert!(inspect(Path::new("tauri.conf.json")).is_err());
        let registry =
            std::env::temp_dir().join(format!("mathh-test-acp-{}.json", std::process::id()));
        assert!(change(registry.clone(), "select".into(), Some("/bin/sh".into())).is_err());
        let id = item.id.clone();
        let data = Registry {
            active: id.clone(),
            entries: vec![item],
        };
        std::fs::write(&registry, serde_json::to_vec(&data).unwrap()).unwrap();
        let result = change(registry, "select".into(), Some(id)).unwrap();
        assert!(result["entries"][0].get("file").is_none());
    }
}
