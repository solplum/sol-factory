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
    pub sleep_guard: &'static str,
    pub open_themes_dir: &'static str,
    pub quit: &'static str,
}

pub fn sleep_guard_menu_label(locale: Locale, active: bool) -> &'static str {
    match (locale, active) {
        (Locale::ZhCn, true) => "✓ 防休眠：已开启",
        (Locale::ZhCn, false) => "防休眠：已关闭",
        (Locale::EnUs, true) => "✓ Sleep Guard: On",
        (Locale::EnUs, false) => "Sleep Guard: Off",
    }
}

pub fn tray_strings(locale: Locale, sleep_guard_active: bool) -> TrayStrings {
    match locale {
        Locale::ZhCn => TrayStrings {
            open_factory_map: "打开工厂地图",
            morning_briefing: "早安简报",
            sleep_guard: sleep_guard_menu_label(locale, sleep_guard_active),
            open_themes_dir: "打开主题目录",
            quit: "退出",
        },
        Locale::EnUs => TrayStrings {
            open_factory_map: "Open Factory Map",
            morning_briefing: "Morning Briefing",
            sleep_guard: sleep_guard_menu_label(locale, sleep_guard_active),
            open_themes_dir: "Open Themes Folder",
            quit: "Quit",
        },
    }
}

pub fn tray_menu_labels(locale: Locale, sleep_guard_active: bool) -> Vec<String> {
    let s = tray_strings(locale, sleep_guard_active);
    vec![
        s.open_factory_map.to_string(),
        s.morning_briefing.to_string(),
        s.sleep_guard.to_string(),
        s.open_themes_dir.to_string(),
        s.quit.to_string(),
    ]
}

pub fn format_tray_tooltip(locale: Locale, working: u32, needs_you: u32, redlines: u32) -> String {
    match locale {
        Locale::ZhCn => format!(
            "Sol Software Factory — {} 运行中 · {} 待确认 · {} 红线",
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

pub fn picker_default_title(locale: Locale) -> &'static str {
    match locale {
        Locale::ZhCn => "选择本地项目文件夹",
        Locale::EnUs => "Choose Local Project Folder",
    }
}

pub fn picker_unsupported_os_error(locale: Locale) -> &'static str {
    match locale {
        Locale::ZhCn => "当前平台不支持原生文件夹选择器",
        Locale::EnUs => "Native folder picker is only supported on macOS",
    }
}

pub fn picker_main_thread_error(locale: Locale) -> &'static str {
    match locale {
        Locale::ZhCn => "无法在主线程打开系统文件夹选择器",
        Locale::EnUs => "Failed to open native folder picker on the main thread",
    }
}

pub fn picker_dispatch_error(locale: Locale, err: &str) -> String {
    match locale {
        Locale::ZhCn => format!("调起系统文件夹选择器失败：{}", err),
        Locale::EnUs => format!("Failed to dispatch native folder picker: {}", err),
    }
}

pub fn power_daemon_not_running_error(locale: Locale) -> &'static str {
    match locale {
        Locale::ZhCn => "无法开启防休眠：后台服务尚未运行",
        Locale::EnUs => "Cannot enable Sleep Guard: background service is not running",
    }
}

pub fn power_spawn_error(locale: Locale, pid: u32, err: &str) -> String {
    match locale {
        Locale::ZhCn => format!("启动防休眠失败（PID {}）：{}", pid, err),
        Locale::EnUs => format!("Failed to start Sleep Guard (PID {}): {}", pid, err),
    }
}

pub fn power_lock_error(locale: Locale) -> &'static str {
    match locale {
        Locale::ZhCn => "防休眠状态锁异常",
        Locale::EnUs => "Sleep Guard state lock poisoned",
    }
}

pub fn keychain_unsupported_key_error(
    locale: Locale,
    key: &str,
    allowed_a: &str,
    allowed_b: &str,
) -> String {
    match locale {
        Locale::ZhCn => format!(
            "不支持的密钥名称「{}」（允许：{}、{}）",
            key, allowed_a, allowed_b
        ),
        Locale::EnUs => format!(
            "Unsupported secret key '{}' (allowed: {}, {})",
            key, allowed_a, allowed_b
        ),
    }
}

pub fn keychain_empty_value_error(locale: Locale, key: &str) -> String {
    match locale {
        Locale::ZhCn => format!("密钥「{}」的值不能为空", key),
        Locale::EnUs => format!("Secret value for '{}' cannot be empty", key),
    }
}

pub fn keychain_open_error(locale: Locale, key: &str, err: &str) -> String {
    match locale {
        Locale::ZhCn => format!("无法打开 macOS 钥匙串条目「{}」：{}", key, err),
        Locale::EnUs => format!("Failed to open macOS Keychain entry for '{}': {}", key, err),
    }
}

pub fn keychain_read_error(locale: Locale, key: &str, err: &str) -> String {
    match locale {
        Locale::ZhCn => format!("从 macOS 钥匙串读取「{}」失败：{}", key, err),
        Locale::EnUs => format!("Failed to read '{}' from macOS Keychain: {}", key, err),
    }
}

pub fn keychain_save_error(locale: Locale, key: &str, err: &str) -> String {
    match locale {
        Locale::ZhCn => format!("保存「{}」到 macOS 钥匙串失败：{}", key, err),
        Locale::EnUs => format!("Failed to save '{}' to macOS Keychain: {}", key, err),
    }
}

pub fn keychain_delete_error(locale: Locale, key: &str, err: &str) -> String {
    match locale {
        Locale::ZhCn => format!("从 macOS 钥匙串删除「{}」失败：{}", key, err),
        Locale::EnUs => format!("Failed to delete '{}' from macOS Keychain: {}", key, err),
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
        for active in [false, true] {
            let zh = tray_menu_labels(Locale::ZhCn, active);
            let en = tray_menu_labels(Locale::EnUs, active);
            assert_eq!(zh.len(), 5);
            assert_eq!(en.len(), 5);
            for (z, e) in zh.iter().zip(en.iter()) {
                assert!(!z.trim().is_empty());
                assert!(!e.trim().is_empty());
                assert_ne!(z, e);
            }
        }

        let tip_zh = format_tray_tooltip(Locale::ZhCn, 2, 3, 1);
        let tip_en = format_tray_tooltip(Locale::EnUs, 2, 3, 1);
        assert!(tip_zh.contains("2 运行中") && tip_zh.contains("3 待确认") && tip_zh.contains("1 红线"));
        assert!(tip_en.contains("2 working") && tip_en.contains("3 need you") && tip_en.contains("1 redline"));
        assert_ne!(tip_zh, tip_en);
    }

    #[test]
    fn sleep_guard_menu_labels_reflect_locale_and_active_state() {
        assert_eq!(sleep_guard_menu_label(Locale::ZhCn, false), "防休眠：已关闭");
        assert_eq!(sleep_guard_menu_label(Locale::ZhCn, true), "✓ 防休眠：已开启");
        assert_eq!(sleep_guard_menu_label(Locale::EnUs, false), "Sleep Guard: Off");
        assert_eq!(sleep_guard_menu_label(Locale::EnUs, true), "✓ Sleep Guard: On");
        assert_eq!(tray_menu_labels(Locale::ZhCn, false)[2], "防休眠：已关闭");
        assert_eq!(tray_menu_labels(Locale::ZhCn, true)[2], "✓ 防休眠：已开启");
        assert_eq!(tray_menu_labels(Locale::EnUs, false)[2], "Sleep Guard: Off");
        assert_eq!(tray_menu_labels(Locale::EnUs, true)[2], "✓ Sleep Guard: On");
    }

    #[test]
    fn localized_power_and_keychain_errors_match_locale() {
        assert_eq!(
            power_daemon_not_running_error(Locale::ZhCn),
            "无法开启防休眠：后台服务尚未运行"
        );
        assert_eq!(
            power_daemon_not_running_error(Locale::EnUs),
            "Cannot enable Sleep Guard: background service is not running"
        );
        assert!(keychain_empty_value_error(Locale::ZhCn, "OPENAI_API_KEY").contains("不能为空"));
        assert!(keychain_empty_value_error(Locale::EnUs, "OPENAI_API_KEY").contains("cannot be empty"));
    }
}
