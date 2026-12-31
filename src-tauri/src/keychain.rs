use crate::sidecar::SidecarState;
use keyring::{Entry, Error as KeyringError};
use serde::Serialize;
use tauri::State;

pub const KEYCHAIN_SERVICE: &str = "com.sol.software-factory";
pub const KEY_ANTHROPIC: &str = "ANTHROPIC_API_KEY";
pub const KEY_OPENAI: &str = "OPENAI_API_KEY";

#[derive(Debug, Serialize)]
pub struct OkResponse {
    pub ok: bool,
}

fn validate_secret_key(key: &str) -> Result<&'static str, String> {
    match key.trim() {
        KEY_ANTHROPIC => Ok(KEY_ANTHROPIC),
        KEY_OPENAI => Ok(KEY_OPENAI),
        other => Err(format!(
            "Unsupported secret key '{}' (allowed: {}, {})",
            other, KEY_ANTHROPIC, KEY_OPENAI
        )),
    }
}

fn entry_for(key: &str) -> Result<Entry, String> {
    Entry::new(KEYCHAIN_SERVICE, key)
        .map_err(|e| format!("Failed to open macOS Keychain entry for '{}': {}", key, e))
}

/// Reads a saved secret from macOS Keychain without exposing it over IPC or logs.
pub fn read_secret_internal(key: &str) -> Result<Option<String>, String> {
    let valid = validate_secret_key(key)?;
    let entry = entry_for(valid)?;
    match entry.get_password() {
        Ok(val) if !val.is_empty() => Ok(Some(val)),
        Ok(_) => Ok(None),
        Err(KeyringError::NoEntry) => Ok(None),
        Err(e) => Err(format!("Failed to read '{}' from macOS Keychain: {}", valid, e)),
    }
}

/// Collects all currently stored runtime secrets to forward in-memory to the daemon.
pub fn load_saved_runtime_secrets() -> (Option<String>, Option<String>) {
    let anthropic = match read_secret_internal(KEY_ANTHROPIC) {
        Ok(v) => v,
        Err(e) => {
            eprintln!("[sol-keychain] warning: {}", e);
            None
        }
    };
    let openai = match read_secret_internal(KEY_OPENAI) {
        Ok(v) => v,
        Err(e) => {
            eprintln!("[sol-keychain] warning: {}", e);
            None
        }
    };
    (anthropic, openai)
}

#[tauri::command]
pub fn keychain_set_secret(
    sidecar: State<'_, SidecarState>,
    key: String,
    value: String,
) -> Result<OkResponse, String> {
    let valid = validate_secret_key(&key)?;
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return Err(format!("Secret value for '{}' cannot be empty", valid));
    }

    let entry = entry_for(valid)?;
    entry
        .set_password(trimmed)
        .map_err(|e| format!("Failed to save '{}' to macOS Keychain: {}", valid, e))?;

    let (anthropic, openai) = if valid == KEY_ANTHROPIC {
        (Some(Some(trimmed.to_string())), None)
    } else {
        (None, Some(Some(trimmed.to_string())))
    };
    sidecar.push_runtime_secrets(anthropic, openai)?;

    Ok(OkResponse { ok: true })
}

#[tauri::command]
pub fn keychain_has_secret(key: String) -> Result<bool, String> {
    let valid = validate_secret_key(&key)?;
    Ok(read_secret_internal(valid)?.is_some())
}

#[tauri::command]
pub fn keychain_delete_secret(
    sidecar: State<'_, SidecarState>,
    key: String,
) -> Result<OkResponse, String> {
    let valid = validate_secret_key(&key)?;
    let entry = entry_for(valid)?;
    match entry.delete_credential() {
        Ok(()) | Err(KeyringError::NoEntry) => {}
        Err(e) => {
            return Err(format!(
                "Failed to delete '{}' from macOS Keychain: {}",
                valid, e
            ));
        }
    }

    let (anthropic, openai) = if valid == KEY_ANTHROPIC {
        (Some(None), None)
    } else {
        (None, Some(None))
    };
    sidecar.push_runtime_secrets(anthropic, openai)?;

    Ok(OkResponse { ok: true })
}
