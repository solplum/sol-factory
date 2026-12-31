use crate::sidecar::SidecarState;
use serde::Serialize;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use tauri::State;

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
        let mut child_guard = self
            .child
            .lock()
            .map_err(|_| "PowerGuard child mutex poisoned".to_string())?;
        let mut flag_guard = self
            .enabled
            .lock()
            .map_err(|_| "PowerGuard flag mutex poisoned".to_string())?;

        // Always stop any existing caffeinate instance first.
        if let Some(mut existing) = child_guard.take() {
            let _ = existing.kill();
            let _ = existing.wait();
        }

        if !enabled {
            *flag_guard = false;
            return Ok(false);
        }

        let pid = daemon_pid.ok_or_else(|| {
            "Cannot enable Night Shift power guard: Blood daemon is not running".to_string()
        })?;

        let spawned = Command::new("/usr/bin/caffeinate")
            .args(["-i", "-w", &pid.to_string()])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|e| format!("Failed to spawn caffeinate -i -w {}: {}", pid, e))?;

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
    power: State<'_, PowerGuardState>,
    sidecar: State<'_, SidecarState>,
    enabled: bool,
) -> Result<PowerGuardStatus, String> {
    let pid = if enabled {
        Some(sidecar.current_connection()?.pid)
    } else {
        None
    };
    let active = power.apply(enabled, pid)?;
    Ok(PowerGuardStatus { active })
}
