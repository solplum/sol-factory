use crate::i18n::{notification_display_error, notification_empty_error, LocaleState};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_notification::NotificationExt;

pub fn should_dispatch_notification(
    window_focused: bool,
    is_redline: Option<bool>,
    prev_needs_you: Option<u32>,
    next_needs_you: Option<u32>,
) -> bool {
    if window_focused {
        return false;
    }
    if is_redline == Some(true) {
        return true;
    }
    if let (Some(prev), Some(next)) = (prev_needs_you, next_needs_you) {
        return prev == 0 && next > 0;
    }
    true
}

#[tauri::command]
pub fn send_native_notification(
    app: AppHandle,
    locale_state: State<'_, LocaleState>,
    title: String,
    body: String,
    card_id: Option<String>,
    is_redline: Option<bool>,
    prev_needs_you: Option<u32>,
    next_needs_you: Option<u32>,
) -> Result<(), String> {
    let locale = locale_state.current();
    let t = title.trim();
    let b = body.trim();
    if t.is_empty() || b.is_empty() {
        return Err(notification_empty_error(locale).to_string());
    }

    let window_focused = app
        .get_webview_window("main")
        .and_then(|w| w.is_focused().ok())
        .unwrap_or(false);
    if !should_dispatch_notification(window_focused, is_redline, prev_needs_you, next_needs_you) {
        return Ok(());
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn suppresses_all_notifications_when_window_focused() {
        assert!(!should_dispatch_notification(true, Some(true), Some(0), Some(1)));
        assert!(!should_dispatch_notification(true, Some(false), Some(0), Some(1)));
        assert!(!should_dispatch_notification(true, None, None, None));
    }

    #[test]
    fn dispatches_redlines_when_unfocused_regardless_of_counts() {
        assert!(should_dispatch_notification(false, Some(true), Some(0), Some(0)));
        assert!(should_dispatch_notification(false, Some(true), Some(1), Some(2)));
        assert!(should_dispatch_notification(false, Some(true), None, None));
    }

    #[test]
    fn dispatches_non_redline_only_on_zero_to_positive_needs_you_transition() {
        assert!(should_dispatch_notification(false, Some(false), Some(0), Some(1)));
        assert!(should_dispatch_notification(false, None, Some(0), Some(3)));
        assert!(!should_dispatch_notification(false, Some(false), Some(1), Some(2)));
        assert!(!should_dispatch_notification(false, None, Some(2), Some(2)));
        assert!(!should_dispatch_notification(false, Some(false), Some(0), Some(0)));
        assert!(!should_dispatch_notification(false, Some(false), Some(1), Some(0)));
    }

    #[test]
    fn dispatches_when_unfocused_and_counts_not_provided() {
        assert!(should_dispatch_notification(false, None, None, None));
        assert!(should_dispatch_notification(false, Some(false), Some(0), None));
        assert!(should_dispatch_notification(false, Some(false), None, Some(1)));
    }
}
