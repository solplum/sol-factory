pub mod cli_login;
pub mod i18n;
pub mod keychain;
pub mod notifications;
pub mod picker;
pub mod power;
pub mod sidecar;
pub mod theme;
pub mod tray;

use i18n::LocaleState;
use power::PowerGuardState;
use sidecar::{resolve_data_dir, SidecarState};
use tauri::{Manager, RunEvent};
use theme::ThemeState;
use tray::TrayState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let data_dir = resolve_data_dir().expect("Failed to resolve ~/.sol-factory data directory");
    let locale_state = LocaleState::new(&data_dir);
    let tray_state = TrayState::default();
    let theme_state =
        ThemeState::new(&data_dir).expect("Failed to initialize standalone Sol theme engine");
    let sidecar_state = SidecarState::new(data_dir);
    let power_state = PowerGuardState::default();

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .manage(locale_state)
        .manage(tray_state)
        .manage(theme_state)
        .manage(sidecar_state)
        .manage(power_state)
        .invoke_handler(tauri::generate_handler![
            sidecar::get_daemon_connection,
            i18n::get_locale,
            theme::list_themes,
            theme::get_active_theme,
            theme::set_active_theme,
            theme::open_themes_dir,
            keychain::keychain_set_secret,
            keychain::keychain_has_secret,
            keychain::keychain_delete_secret,
            tray::set_tray_badge,
            tray::set_locale,
            tray::get_tray_state,
            notifications::send_native_notification,
            power::set_night_shift_power_guard,
            picker::pick_directory,
            cli_login::launch_cli_login,
        ])
        .setup(|app| {
            let handle = app.handle().clone();

            if let Err(err) = tray::setup_tray(&handle) {
                eprintln!("[sol-shell] tray setup error: {}", err);
            }

            if let Some(theme_state) = app.try_state::<ThemeState>() {
                if let Err(err) = theme_state.start_watcher(handle.clone()) {
                    eprintln!("[sol-shell] theme watcher error: {}", err);
                }
            }

            if let Some(sidecar_state) = app.try_state::<SidecarState>() {
                match sidecar_state.start(handle.clone()) {
                    Ok(conn) => {
                        eprintln!(
                            "[sol-shell] Blood daemon ready on {} (pid {})",
                            conn.base_url, conn.pid
                        );
                    }
                    Err(err) => {
                        eprintln!("[sol-shell] Blood daemon failed to start: {}", err);
                        sidecar_state.record_startup_error(err);
                    }
                }
            }

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Failed to build Sol Software Factory Tauri application");

    app.run(|app_handle, event| {
        if let RunEvent::Exit = event {
            if let Some(power) = app_handle.try_state::<PowerGuardState>() {
                power.shutdown();
            }
            if let Some(sidecar) = app_handle.try_state::<SidecarState>() {
                sidecar.shutdown();
            }
        }
    });
}
