use crate::i18n::{picker_default_title, Locale, LocaleState};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, State};

#[cfg(target_os = "macos")]
use crate::i18n::{picker_dispatch_error, picker_main_thread_error};
#[cfg(not(target_os = "macos"))]
use crate::i18n::picker_unsupported_os_error;

pub fn resolve_picker_title(locale: Locale, title: Option<&str>) -> String {
    match title.map(str::trim).filter(|s| !s.is_empty()) {
        Some(custom) => custom.to_string(),
        None => picker_default_title(locale).to_string(),
    }
}

pub fn resolve_default_picker_dir(default_path: Option<&str>) -> Option<PathBuf> {
    let raw = default_path?.trim();
    if raw.is_empty() {
        return None;
    }

    let expanded = if raw == "~" {
        PathBuf::from(std::env::var_os("HOME")?)
    } else if let Some(rest) = raw.strip_prefix("~/") {
        PathBuf::from(std::env::var_os("HOME")?).join(rest)
    } else {
        PathBuf::from(raw)
    };

    if expanded.is_dir() {
        Some(expanded)
    } else if expanded.is_file() {
        expanded
            .parent()
            .filter(|p| p.is_dir())
            .map(Path::to_path_buf)
    } else {
        None
    }
}

#[tauri::command]
pub async fn pick_directory(
    app: AppHandle,
    locale_state: State<'_, LocaleState>,
    title: Option<String>,
    default_path: Option<String>,
) -> Result<Option<String>, String> {
    let locale = locale_state.current();

    #[cfg(target_os = "macos")]
    {
        use objc2::MainThreadMarker;
        use objc2_app_kit::{NSModalResponseOK, NSOpenPanel};
        use objc2_foundation::{NSString, NSURL};

        let resolved_title = resolve_picker_title(locale, title.as_deref());
        let resolved_dir = resolve_default_picker_dir(default_path.as_deref());
        let (tx, rx) = tokio::sync::oneshot::channel::<Result<Option<String>, String>>();

        app.run_on_main_thread(move || {
            let outcome = (|| -> Result<Option<String>, String> {
                let mtm = MainThreadMarker::new()
                    .ok_or_else(|| picker_main_thread_error(locale).to_string())?;
                let panel = NSOpenPanel::openPanel(mtm);
                panel.setCanChooseDirectories(true);
                panel.setCanChooseFiles(false);
                panel.setAllowsMultipleSelection(false);
                panel.setCanCreateDirectories(true);

                let title_ns = NSString::from_str(&resolved_title);
                panel.setTitle(Some(&title_ns));

                if let Some(dir) = resolved_dir {
                    let dir_ns = NSString::from_str(&dir.to_string_lossy());
                    let url = NSURL::fileURLWithPath(&dir_ns);
                    panel.setDirectoryURL(Some(&url));
                }

                let response = panel.runModal();
                if response == NSModalResponseOK {
                    let selected = panel
                        .URL()
                        .and_then(|url| url.path())
                        .map(|path| path.to_string());
                    Ok(selected)
                } else {
                    Ok(None)
                }
            })();
            let _ = tx.send(outcome);
        })
        .map_err(|e| picker_dispatch_error(locale, &e.to_string()))?;

        rx.await
            .map_err(|e| picker_dispatch_error(locale, &e.to_string()))?
    }

    #[cfg(not(target_os = "macos"))]
    {
        let _ = (app, title, default_path);
        Err(picker_unsupported_os_error(locale).to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn unique_temp_dir(prefix: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("{}-{}-{}", prefix, std::process::id(), nanos));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn resolves_default_picker_dir_for_valid_and_invalid_paths() {
        let dir = unique_temp_dir("sol-picker-test");
        let file = dir.join("sample.txt");
        fs::write(&file, "hello").unwrap();
        let missing = dir.join("does-not-exist");

        assert_eq!(
            resolve_default_picker_dir(Some(dir.to_str().unwrap())),
            Some(dir.clone())
        );
        assert_eq!(
            resolve_default_picker_dir(Some(file.to_str().unwrap())),
            Some(dir.clone())
        );
        assert_eq!(
            resolve_default_picker_dir(Some(missing.to_str().unwrap())),
            None
        );
        assert_eq!(resolve_default_picker_dir(Some("   ")), None);
        assert_eq!(resolve_default_picker_dir(None), None);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn resolves_localized_picker_titles() {
        assert_eq!(
            resolve_picker_title(Locale::ZhCn, None),
            "选择本地项目文件夹"
        );
        assert_eq!(
            resolve_picker_title(Locale::EnUs, None),
            "Choose Local Project Folder"
        );
        assert_eq!(
            resolve_picker_title(Locale::ZhCn, Some("   ")),
            "选择本地项目文件夹"
        );
        assert_eq!(
            resolve_picker_title(Locale::EnUs, Some("  Pick Workspace  ")),
            "Pick Workspace"
        );
    }
}
