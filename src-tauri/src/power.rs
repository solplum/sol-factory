use crate::i18n::{
    power_daemon_not_running_error, power_lock_error, power_spawn_error, Locale, LocaleState,
};
use crate::sidecar::SidecarState;
use crate::tray;
use serde::Serialize;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use tauri::{AppHandle, State};

#[derive(Debug, Serialize)]
pub struct PowerGuardStatus {
    pub active: bool,
}

pub struct PowerGuardState {
    child: Mutex<Option<Child>>,
    enabled: Mutex<bool>,
}

impl Default for PowerGuardState {
    fn default() -> Self {
        Self {
            child: Mutex::new(None),
            enabled: Mutex::new(false),
        }
    }
}

impl PowerGuardState {
    pub fn apply(&self, enabled: bool, daemon_pid: Option<u32>) -> Result<bool, String> {
        self.apply_localized(enabled, daemon_pid, Locale::EnUs)
    }

    pub fn apply_localized(
        &self,
        enabled: bool,
        daemon_pid: Option<u32>,
        locale: Locale,
    ) -> Result<bool, String> {
        let mut child_guard = self
            .child
            .lock()
            .map_err(|_| power_lock_error(locale).to_string())?;
        let mut flag_guard = self
            .enabled
            .lock()
            .map_err(|_| power_lock_error(locale).to_string())?;

        if let Some(mut existing) = child_guard.take() {
            let _ = existing.kill();
            let _ = existing.wait();
        }

        if !enabled {
            *flag_guard = false;
            return Ok(false);
        }

        let pid =
            daemon_pid.ok_or_else(|| power_daemon_not_running_error(locale).to_string())?;

        let spawned = Command::new("/usr/bin/caffeinate")
            .args(["-i", "-w", &pid.to_string()])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|e| power_spawn_error(locale, pid, &e.to_string()))?;

        *child_guard = Some(spawned);
        *flag_guard = true;
        Ok(true)
    }

    pub fn is_enabled(&self) -> bool {
        self.enabled.lock().map(|g| *g).unwrap_or(false)
    }

    pub fn shutdown(&self) {
        if let Ok(mut guard) = self.child.lock() {
            if let Some(mut c) = guard.take() {
                let _ = c.kill();
                let _ = c.wait();
            }
        }
        if let Ok(mut flag) = self.enabled.lock() {
            *flag = false;
        }
    }
}

#[tauri::command]
pub fn set_night_shift_power_guard(
    app: AppHandle,
    locale_state: State<'_, LocaleState>,
    power: State<'_, PowerGuardState>,
    sidecar: State<'_, SidecarState>,
    enabled: bool,
) -> Result<PowerGuardStatus, String> {
    let locale = locale_state.current();
    let pid = if enabled {
        sidecar.current_connection().ok().map(|c| c.pid)
    } else {
        None
    };
    let active = power.apply_localized(enabled, pid, locale)?;
    if let Err(err) = tray::set_sleep_guard_menu_state(&app, active) {
        eprintln!("[sol-power] tray menu sync warning: {}", err);
    }
    Ok(PowerGuardStatus { active })
}
