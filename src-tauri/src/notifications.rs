use crate::i18n::{notification_display_error, notification_empty_error, LocaleState};
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_notification::NotificationExt;

#[tauri::command]
pub fn send_native_notification(
    app: AppHandle,
    locale_state: State<'_, LocaleState>,
    title: String,
    body: String,
    card_id: Option<String>,
) -> Result<(), String> {
    let locale = locale_state.current();
    let t = title.trim();
    let b = body.trim();
    if t.is_empty() || b.is_empty() {
        return Err(notification_empty_error(locale).to_string());
    }

    app.notification()
        .builder()
        .title(t)
        .body(b)
        .show()
        .map_err(|e| notification_display_error(locale, &e.to_string()))?;

    if let Some(id) = card_id {
        let _ = app.emit("notification-dispatched", id);
    }
    Ok(())
}
