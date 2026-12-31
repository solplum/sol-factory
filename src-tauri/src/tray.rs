use crate::i18n::{format_tray_tooltip, tray_menu_labels, tray_strings, Locale, LocaleState};
use crate::power::PowerGuardState;
use crate::sidecar::SidecarState;
use crate::theme::ThemeState;
use serde::Serialize;
use std::sync::Mutex;
use tauri::image::Image;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager, State, Wry};

pub const TRAY_ID: &str = "sol-factory-tray";

#[derive(Debug, Clone, Default)]
pub struct TraySnapshot {
    pub working: u32,
    pub needs_you: u32,
    pub redlines: u32,
    pub title: String,
    pub tooltip: String,
    pub sleep_guard_active: bool,
}

#[derive(Default)]
pub struct TrayState {
    snapshot: Mutex<TraySnapshot>,
}

impl TrayState {
    pub fn snapshot(&self) -> TraySnapshot {
        self.snapshot
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clone()
    }

    pub fn update(
        &self,
        working: u32,
        needs_you: u32,
        redlines: u32,
        title: String,
        tooltip: String,
    ) {
        let mut guard = self.snapshot.lock().unwrap_or_else(|e| e.into_inner());
        guard.working = working;
        guard.needs_you = needs_you;
        guard.redlines = redlines;
        guard.title = title;
        guard.tooltip = tooltip;
    }

    pub fn set_sleep_guard_active(&self, active: bool) {
        let mut guard = self.snapshot.lock().unwrap_or_else(|e| e.into_inner());
        guard.sleep_guard_active = active;
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrayLocaleReport {
    pub locale: String,
    pub menu_labels: Vec<String>,
    pub title: String,
    pub tooltip: String,
    pub working: u32,
    pub needs_you: u32,
    pub redlines: u32,
    pub sleep_guard_active: bool,
}

pub fn format_badge_title(working: u32, needs_you: u32, redlines: u32) -> String {
    let _ = working;
    if needs_you == 0 && redlines == 0 {
        String::new()
    } else if redlines > 0 {
        if needs_you > 0 {
            format!(" {} · !{}", needs_you, redlines)
        } else {
            format!(" !{}", redlines)
        }
    } else {
        format!(" {}", needs_you)
    }
}

fn build_localized_menu(
    app: &AppHandle,
    locale: Locale,
    sleep_guard_active: bool,
) -> Result<Menu<Wry>, String> {
    let s = tray_strings(locale, sleep_guard_active);
    let open_map = MenuItem::with_id(app, "open_factory_map", s.open_factory_map, true, None::<&str>)
        .map_err(|e| format!("Failed to create tray item: {}", e))?;
    let briefing = MenuItem::with_id(app, "morning_briefing", s.morning_briefing, true, None::<&str>)
        .map_err(|e| format!("Failed to create tray item: {}", e))?;
    let sleep_guard =
        MenuItem::with_id(app, "toggle_night_shift", s.sleep_guard, true, None::<&str>)
            .map_err(|e| format!("Failed to create tray item: {}", e))?;
    let open_themes = MenuItem::with_id(app, "open_themes_dir", s.open_themes_dir, true, None::<&str>)
        .map_err(|e| format!("Failed to create tray item: {}", e))?;
    let sep = PredefinedMenuItem::separator(app)
        .map_err(|e| format!("Failed to create tray separator: {}", e))?;
    let quit = MenuItem::with_id(app, "quit", s.quit, true, None::<&str>)
        .map_err(|e| format!("Failed to create tray quit item: {}", e))?;

    Menu::with_items(
        app,
        &[&open_map, &briefing, &sleep_guard, &open_themes, &sep, &quit],
    )
    .map_err(|e| format!("Failed to build tray menu: {}", e))
}

pub fn setup_tray(app: &AppHandle) -> Result<(), String> {
    let locale = app
        .try_state::<LocaleState>()
        .map(|s| s.current())
        .unwrap_or(Locale::EnUs);
    let sleep_guard_active = app
        .try_state::<PowerGuardState>()
        .map(|p| p.is_enabled())
        .unwrap_or(false);
    let menu = build_localized_menu(app, locale, sleep_guard_active)?;
    let tooltip = format_tray_tooltip(locale, 0, 0, 0);

    if let Some(tray_state) = app.try_state::<TrayState>() {
        tray_state.update(0, 0, 0, String::new(), tooltip.clone());
        tray_state.set_sleep_guard_active(sleep_guard_active);
    }

    let icon_bytes = include_bytes!("../icons/tray-icon@2x.png");
    let icon = Image::from_bytes(icon_bytes)
        .map_err(|e| format!("Failed to decode tray icon PNG: {}", e))?;

    TrayIconBuilder::with_id(TRAY_ID)
        .icon_templated(icon)
        .tooltip(&tooltip)
        .menu(&menu)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open_factory_map" => {
                focus_main_window(app);
                let _ = app.emit("tray-action", "open_factory_map");
            }
            "morning_briefing" => {
                focus_main_window(app);
                let _ = app.emit("tray-action", "morning_briefing");
            }
            "toggle_night_shift" => {
                focus_main_window(app);
                let _ = app.emit("tray-action", "toggle_night_shift");
            }
            "open_themes_dir" => {
                if let Some(theme_state) = app.try_state::<ThemeState>() {
                    let _ = std::process::Command::new("open")
                        .arg(&theme_state.themes_dir)
                        .status();
                }
            }
            "quit" => {
                if let Some(power) = app.try_state::<PowerGuardState>() {
                    power.shutdown();
                }
                if let Some(sidecar) = app.try_state::<SidecarState>() {
                    sidecar.shutdown();
                }
                app.exit(0);
            }
            _ => {}
        })
        .build(app)
        .map_err(|e| format!("Failed to build menu bar tray: {}", e))?;

    Ok(())
}

fn focus_main_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
}

pub fn rebuild_tray_for_locale(app: &AppHandle, locale: Locale) -> Result<TrayLocaleReport, String> {
    let tray = app
        .tray_by_id(TRAY_ID)
        .ok_or_else(|| "Menu bar tray icon is not initialized".to_string())?;

    let snap = app
        .try_state::<TrayState>()
        .map(|s| s.snapshot())
        .unwrap_or_default();
    let title = format_badge_title(snap.working, snap.needs_you, snap.redlines);
    let tooltip = format_tray_tooltip(locale, snap.working, snap.needs_you, snap.redlines);
    let menu = build_localized_menu(app, locale, snap.sleep_guard_active)?;

    tray.set_menu(Some(menu))
        .map_err(|e| format!("Failed to update tray menu: {}", e))?;
    tray.set_title(Some(&title))
        .map_err(|e| format!("Failed to update tray title: {}", e))?;
    tray.set_tooltip(Some(&tooltip))
        .map_err(|e| format!("Failed to update tray tooltip: {}", e))?;

    if let Some(tray_state) = app.try_state::<TrayState>() {
        tray_state.update(
            snap.working,
            snap.needs_you,
            snap.redlines,
            title.clone(),
            tooltip.clone(),
        );
    }

    Ok(TrayLocaleReport {
        locale: locale.as_str().to_string(),
        menu_labels: tray_menu_labels(locale, snap.sleep_guard_active),
        title,
        tooltip,
        working: snap.working,
        needs_you: snap.needs_you,
        redlines: snap.redlines,
        sleep_guard_active: snap.sleep_guard_active,
    })
}

pub fn set_sleep_guard_menu_state(app: &AppHandle, active: bool) -> Result<(), String> {
    if let Some(tray_state) = app.try_state::<TrayState>() {
        tray_state.set_sleep_guard_active(active);
    }

    let tray = app
        .tray_by_id(TRAY_ID)
        .ok_or_else(|| "Menu bar tray icon is not initialized".to_string())?;
    let locale = app
        .try_state::<LocaleState>()
        .map(|s| s.current())
        .unwrap_or(Locale::EnUs);
    let menu = build_localized_menu(app, locale, active)?;

    tray.set_menu(Some(menu))
        .map_err(|e| format!("Failed to update tray menu: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn set_tray_badge(
    app: AppHandle,
    locale_state: State<'_, LocaleState>,
    tray_state: State<'_, TrayState>,
    working: u32,
    needs_you: u32,
    redlines: u32,
) -> Result<(), String> {
    let Some(tray) = app.tray_by_id(TRAY_ID) else {
        return Err("Menu bar tray icon is not initialized".to_string());
    };

    let title = format_badge_title(working, needs_you, redlines);
    let tooltip = format_tray_tooltip(locale_state.current(), working, needs_you, redlines);

    tray.set_title(Some(&title))
        .map_err(|e| format!("Failed to update tray title: {}", e))?;
    tray.set_tooltip(Some(&tooltip))
        .map_err(|e| format!("Failed to update tray tooltip: {}", e))?;
    tray_state.update(working, needs_you, redlines, title, tooltip);
    Ok(())
}

#[tauri::command]
pub fn set_locale(
    app: AppHandle,
    locale_state: State<'_, LocaleState>,
    locale: String,
) -> Result<TrayLocaleReport, String> {
    let parsed = Locale::from_str_strict(&locale)?;
    locale_state.set(parsed)?;
    let report = rebuild_tray_for_locale(&app, parsed)?;
    eprintln!(
        "[sol-shell] locale={} menu={:?} tooltip={}",
        report.locale, report.menu_labels, report.tooltip
    );
    let _ = app.emit("locale-updated", report.locale.clone());
    Ok(report)
}

#[tauri::command]
pub fn get_tray_state(
    locale_state: State<'_, LocaleState>,
    tray_state: State<'_, TrayState>,
) -> TrayLocaleReport {
    let locale = locale_state.current();
    let snap = tray_state.snapshot();
    TrayLocaleReport {
        locale: locale.as_str().to_string(),
        menu_labels: tray_menu_labels(locale, snap.sleep_guard_active),
        title: snap.title,
        tooltip: snap.tooltip,
        working: snap.working,
        needs_you: snap.needs_you,
        redlines: snap.redlines,
        sleep_guard_active: snap.sleep_guard_active,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tray_source_contains_no_hardcoded_ui_labels() {
        let src = include_str!("tray.rs");
        let code_only = src.split("#[cfg(test)]").next().unwrap_or(src);
        let forbidden = [
            "\"Open Factory Map\"",
            "\"Morning Briefing\"",
            "\"Toggle Night Shift\"",
            "\"Open Themes Folder\"",
            "\"Quit\"",
            "Sleep Guard",
            "防休眠",
            "working ·",
            "need you",
        ];
        for needle in forbidden {
            assert!(
                !code_only.contains(needle),
                "tray.rs must not contain hardcoded UI label: {}",
                needle
            );
        }
    }

    #[test]
    fn badge_title_is_silent_when_only_working() {
        assert_eq!(format_badge_title(0, 0, 0), "");
        assert_eq!(format_badge_title(4, 0, 0), "");
        assert_eq!(format_badge_title(12, 0, 0), "");
    }

    #[test]
    fn badge_title_shows_needs_you_and_redlines_only() {
        assert_eq!(format_badge_title(0, 2, 0), " 2");
        assert_eq!(format_badge_title(5, 2, 0), " 2");
        assert_eq!(format_badge_title(3, 2, 1), " 2 · !1");
        assert_eq!(format_badge_title(0, 0, 1), " !1");
        assert_eq!(format_badge_title(4, 0, 2), " !2");
    }

    #[test]
    fn tooltip_always_reports_all_three_stats_in_both_locales() {
        let zh = format_tray_tooltip(Locale::ZhCn, 4, 2, 1);
        let en = format_tray_tooltip(Locale::EnUs, 4, 2, 1);
        assert!(zh.contains("4 运行中") && zh.contains("2 待拍板") && zh.contains("1 红线"));
        assert!(en.contains("4 working") && en.contains("2 need you") && en.contains("1 redline"));

        let zh_idle = format_tray_tooltip(Locale::ZhCn, 4, 0, 0);
        let en_idle = format_tray_tooltip(Locale::EnUs, 4, 0, 0);
        assert!(zh_idle.contains("4 运行中") && zh_idle.contains("0 待拍板") && zh_idle.contains("0 红线"));
        assert!(en_idle.contains("4 working") && en_idle.contains("0 need you") && en_idle.contains("0 redline"));
    }

    #[test]
    fn tray_locale_report_serializes_sleep_guard_active_as_camel_case() {
        let report = TrayLocaleReport {
            locale: "zh-CN".to_string(),
            menu_labels: tray_menu_labels(Locale::ZhCn, true),
            title: String::new(),
            tooltip: format_tray_tooltip(Locale::ZhCn, 1, 0, 0),
            working: 1,
            needs_you: 0,
            redlines: 0,
            sleep_guard_active: true,
        };
        let json = serde_json::to_value(&report).unwrap();
        assert_eq!(json["sleepGuardActive"], serde_json::json!(true));
        assert_eq!(json["menuLabels"][2], serde_json::json!("✓ 防休眠：已开启"));
    }
}
