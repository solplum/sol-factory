use crate::power::PowerGuardState;
use crate::sidecar::SidecarState;
use crate::theme::ThemeState;
use tauri::image::Image;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager};

pub const TRAY_ID: &str = "sol-factory-tray";

pub fn setup_tray(app: &AppHandle) -> Result<(), String> {
    let open_map = MenuItem::with_id(app, "open_factory_map", "Open Factory Map", true, None::<&str>)
        .map_err(|e| format!("Failed to create tray item: {}", e))?;
    let briefing = MenuItem::with_id(app, "morning_briefing", "Morning Briefing", true, None::<&str>)
        .map_err(|e| format!("Failed to create tray item: {}", e))?;
    let night_shift = MenuItem::with_id(app, "toggle_night_shift", "Toggle Night Shift", true, None::<&str>)
        .map_err(|e| format!("Failed to create tray item: {}", e))?;
    let open_themes = MenuItem::with_id(app, "open_themes_dir", "Open Themes Folder", true, None::<&str>)
        .map_err(|e| format!("Failed to create tray item: {}", e))?;
    let sep = PredefinedMenuItem::separator(app)
        .map_err(|e| format!("Failed to create tray separator: {}", e))?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)
        .map_err(|e| format!("Failed to create tray quit item: {}", e))?;

    let menu = Menu::with_items(
        app,
        &[&open_map, &briefing, &night_shift, &open_themes, &sep, &quit],
    )
    .map_err(|e| format!("Failed to build tray menu: {}", e))?;

    let icon_bytes = include_bytes!("../icons/tray-icon@2x.png");
    let icon = Image::from_bytes(icon_bytes)
        .map_err(|e| format!("Failed to decode tray icon PNG: {}", e))?;

    TrayIconBuilder::with_id(TRAY_ID)
        .icon_templated(icon)
        .tooltip("Sol Software Factory")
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

#[tauri::command]
pub fn set_tray_badge(
    app: AppHandle,
    working: u32,
    needs_you: u32,
    redlines: u32,
) -> Result<(), String> {
    let Some(tray) = app.tray_by_id(TRAY_ID) else {
        return Err("Menu bar tray icon is not initialized".to_string());
    };

    let title = if working == 0 && needs_you == 0 && redlines == 0 {
        String::new()
    } else if redlines > 0 {
        format!(" {} · !{}", needs_you, redlines)
    } else if needs_you > 0 {
        format!(" {} · {}", working, needs_you)
    } else {
        format!(" {}", working)
    };

    let tooltip = format!(
        "Sol Software Factory — {} working · {} need you · {} redline",
        working, needs_you, redlines
    );

    tray.set_title(Some(&title))
        .map_err(|e| format!("Failed to update tray title: {}", e))?;
    tray.set_tooltip(Some(&tooltip))
        .map_err(|e| format!("Failed to update tray tooltip: {}", e))?;
    Ok(())
}
