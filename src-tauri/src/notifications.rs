use tauri::{AppHandle, Emitter};
use tauri_plugin_notification::NotificationExt;

#[tauri::command]
pub fn send_native_notification(
    app: AppHandle,
    title: String,
    body: String,
    card_id: Option<String>,
) -> Result<(), String> {
    let t = title.trim();
    let b = body.trim();
    if t.is_empty() || b.is_empty() {
        return Err("Notification title and body must be non-empty".to_string());
    }

    app.notification()
        .builder()
        .title(t)
        .body(b)
        .show()
        .map_err(|e| format!("Failed to display macOS notification: {}", e))?;

    if let Some(id) = card_id {
        let _ = app.emit("notification-dispatched", id);
    }
    Ok(())
}
