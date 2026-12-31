use crate::i18n::{
    keychain_delete_error, keychain_empty_value_error, keychain_open_error, keychain_read_error,
    keychain_save_error, keychain_unsupported_key_error, Locale, LocaleState,
};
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

fn validate_secret_key(key: &str, locale: Locale) -> Result<&'static str, String> {
    match key.trim() {
        KEY_ANTHROPIC => Ok(KEY_ANTHROPIC),
        KEY_OPENAI => Ok(KEY_OPENAI),
        other => Err(keychain_unsupported_key_error(
            locale,
            other,
            KEY_ANTHROPIC,
            KEY_OPENAI,
        )),
    }
}

fn entry_for(key: &str, locale: Locale) -> Result<Entry, String> {
    Entry::new(KEYCHAIN_SERVICE, key)
        .map_err(|e| keychain_open_error(locale, key, &e.to_string()))
}

pub fn read_secret_internal(key: &str) -> Result<Option<String>, String> {
    read_secret_localized(key, Locale::EnUs)
}

fn read_secret_localized(key: &str, locale: Locale) -> Result<Option<String>, String> {
    let valid = validate_secret_key(key, locale)?;
    let entry = entry_for(valid, locale)?;
    match entry.get_password() {
        Ok(val) if !val.is_empty() => Ok(Some(val)),
        Ok(_) => Ok(None),
        Err(KeyringError::NoEntry) => Ok(None),
        Err(e) => Err(keychain_read_error(locale, valid, &e.to_string())),
    }
}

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
    locale_state: State<'_, LocaleState>,
    sidecar: State<'_, SidecarState>,
    key: String,
    value: String,
) -> Result<OkResponse, String> {
    let locale = locale_state.current();
    let valid = validate_secret_key(&key, locale)?;
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return Err(keychain_empty_value_error(locale, valid));
    }

    let entry = entry_for(valid, locale)?;
    entry
        .set_password(trimmed)
        .map_err(|e| keychain_save_error(locale, valid, &e.to_string()))?;

    let (anthropic, openai) = if valid == KEY_ANTHROPIC {
        (Some(Some(trimmed.to_string())), None)
    } else {
        (None, Some(Some(trimmed.to_string())))
    };
    sidecar.push_runtime_secrets(anthropic, openai)?;

    Ok(OkResponse { ok: true })
}

#[tauri::command]
pub fn keychain_has_secret(
    locale_state: State<'_, LocaleState>,
    key: String,
) -> Result<bool, String> {
    let locale = locale_state.current();
    let valid = validate_secret_key(&key, locale)?;
    Ok(read_secret_localized(valid, locale)?.is_some())
}

#[tauri::command]
pub fn keychain_delete_secret(
    locale_state: State<'_, LocaleState>,
    sidecar: State<'_, SidecarState>,
    key: String,
) -> Result<OkResponse, String> {
    let locale = locale_state.current();
    let valid = validate_secret_key(&key, locale)?;
    let entry = entry_for(valid, locale)?;
    match entry.delete_credential() {
        Ok(()) | Err(KeyringError::NoEntry) => {}
        Err(e) => {
            return Err(keychain_delete_error(locale, valid, &e.to_string()));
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
