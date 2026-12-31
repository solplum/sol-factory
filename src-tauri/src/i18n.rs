use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Mutex;
use tauri::State;

pub const LOCALE_FILE_NAME: &str = "locale";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum Locale {
    #[serde(rename = "zh-CN")]
    ZhCn,
    #[serde(rename = "en-US")]
    EnUs,
}

impl Locale {
    pub fn as_str(self) -> &'static str {
        match self {
            Locale::ZhCn => "zh-CN",
            Locale::EnUs => "en-US",
        }
    }

    pub fn from_str_strict(raw: &str) -> Result<Self, String> {
        match raw.trim() {
            "zh-CN" => Ok(Locale::ZhCn),
            "en-US" => Ok(Locale::EnUs),
            other => Err(format!(
                "Unsupported locale '{}'. Expected 'zh-CN' or 'en-US'.",
                other
            )),
        }
    }

    pub fn from_hint(raw: &str) -> Self {
        let lower = raw.trim().to_ascii_lowercase();
        if lower.starts_with("zh") {
            Locale::ZhCn
        } else {
            Locale::EnUs
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct TrayStrings {
    pub open_factory_map: &'static str,
    pub morning_briefing: &'static str,
    pub toggle_night_shift: &'static str,
    pub open_themes_dir: &'static str,
    pub quit: &'static str,
}

pub fn tray_strings(locale: Locale) -> TrayStrings {
    match locale {
        Locale::ZhCn => TrayStrings {
            open_factory_map: "打开工厂地图",
            morning_briefing: "早安简报",
            toggle_night_shift: "切换夜班模式",
            open_themes_dir: "打开主题目录",
            quit: "退出",
        },
        Locale::EnUs => TrayStrings {
            open_factory_map: "Open Factory Map",
            morning_briefing: "Morning Briefing",
            toggle_night_shift: "Toggle Night Shift",
            open_themes_dir: "Open Themes Folder",
            quit: "Quit",
        },
    }
}

pub fn tray_menu_labels(locale: Locale) -> Vec<String> {
    let s = tray_strings(locale);
    vec![
        s.open_factory_map.to_string(),
        s.morning_briefing.to_string(),
        s.toggle_night_shift.to_string(),
        s.open_themes_dir.to_string(),
        s.quit.to_string(),
    ]
}

pub fn format_tray_tooltip(locale: Locale, working: u32, needs_you: u32, redlines: u32) -> String {
    match locale {
        Locale::ZhCn => format!(
            "Sol Software Factory — {} 运行中 · {} 待拍板 · {} 红线",
            working, needs_you, redlines
        ),
        Locale::EnUs => format!(
            "Sol Software Factory — {} working · {} need you · {} redline",
            working, needs_you, redlines
        ),
    }
}

pub fn notification_empty_error(locale: Locale) -> &'static str {
    match locale {
        Locale::ZhCn => "通知标题和内容不能为空",
        Locale::EnUs => "Notification title and body must be non-empty",
    }
}

pub fn notification_display_error(locale: Locale, err: &str) -> String {
    match locale {
        Locale::ZhCn => format!("显示 macOS 原生通知失败：{}", err),
        Locale::EnUs => format!("Failed to display macOS notification: {}", err),
    }
}

pub fn detect_system_locale() -> Locale {
    for key in ["LC_ALL", "LANG"] {
        if let Ok(val) = std::env::var(key) {
            let trimmed = val.trim();
            if !trimmed.is_empty() && trimmed != "C" && trimmed != "POSIX" {
                return Locale::from_hint(trimmed);
            }
        }
    }
    if let Ok(output) = Command::new("defaults")
        .args(["read", "-g", "AppleLocale"])
        .output()
    {
        if output.status.success() {
            let raw = String::from_utf8_lossy(&output.stdout);
            if !raw.trim().is_empty() {
                return Locale::from_hint(&raw);
            }
        }
    }
    Locale::EnUs
}

pub struct LocaleState {
    locale_file: PathBuf,
    current: Mutex<Locale>,
}

impl LocaleState {
    pub fn new(data_dir: &Path) -> Self {
        let _ = fs::create_dir_all(data_dir);
        let locale_file = data_dir.join(LOCALE_FILE_NAME);
        let initial = fs::read_to_string(&locale_file)
            .ok()
            .and_then(|s| Locale::from_str_strict(&s).ok())
            .unwrap_or_else(detect_system_locale);
        Self {
            locale_file,
            current: Mutex::new(initial),
        }
    }

    pub fn current(&self) -> Locale {
        *self.current.lock().unwrap_or_else(|e| e.into_inner())
    }

    pub fn set(&self, locale: Locale) -> Result<Locale, String> {
        if let Some(parent) = self.locale_file.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create locale parent directory: {}", e))?;
        }
        let tmp_path = self.locale_file.with_extension("tmp");
        fs::write(&tmp_path, format!("{}\n", locale.as_str()))
            .map_err(|e| format!("Failed to write temp locale file: {}", e))?;
        fs::rename(&tmp_path, &self.locale_file)
            .map_err(|e| format!("Failed to persist locale file: {}", e))?;
        *self.current.lock().unwrap_or_else(|e| e.into_inner()) = locale;
        Ok(locale)
    }
}

#[tauri::command]
pub fn get_locale(state: State<'_, LocaleState>) -> String {
    state.current().as_str().to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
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
    fn locale_persistence_round_trip() {
        let dir = unique_temp_dir("sol-locale-test");
        let state = LocaleState::new(&dir);
        state.set(Locale::ZhCn).unwrap();
        assert_eq!(state.current(), Locale::ZhCn);

        let reloaded = LocaleState::new(&dir);
        assert_eq!(reloaded.current(), Locale::ZhCn);

        reloaded.set(Locale::EnUs).unwrap();
        let reloaded_en = LocaleState::new(&dir);
        assert_eq!(reloaded_en.current(), Locale::EnUs);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn rejects_invalid_locale_tag() {
        assert!(Locale::from_str_strict("fr-FR").is_err());
        assert!(Locale::from_str_strict("zh").is_err());
        assert_eq!(Locale::from_str_strict("zh-CN").unwrap(), Locale::ZhCn);
        assert_eq!(Locale::from_str_strict("en-US").unwrap(), Locale::EnUs);
    }

    #[test]
    fn tray_labels_and_tooltips_are_distinct_and_non_empty() {
        let zh = tray_menu_labels(Locale::ZhCn);
        let en = tray_menu_labels(Locale::EnUs);
        assert_eq!(zh.len(), 5);
        assert_eq!(en.len(), 5);
        for (z, e) in zh.iter().zip(en.iter()) {
            assert!(!z.trim().is_empty());
            assert!(!e.trim().is_empty());
            assert_ne!(z, e);
        }

        let tip_zh = format_tray_tooltip(Locale::ZhCn, 2, 3, 1);
        let tip_en = format_tray_tooltip(Locale::EnUs, 2, 3, 1);
        assert!(tip_zh.contains("2 运行中") && tip_zh.contains("3 待拍板") && tip_zh.contains("1 红线"));
        assert!(tip_en.contains("2 working") && tip_en.contains("3 need you") && tip_en.contains("1 redline"));
        assert_ne!(tip_zh, tip_en);
    }
}
