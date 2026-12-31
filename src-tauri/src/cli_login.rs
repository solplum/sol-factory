use serde::Serialize;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct LaunchCliLoginResponse {
    pub launched: bool,
    pub command: String,
}

/// Strict allowlist mapping engine identifiers to exact official CLI login commands.
/// Rejects any unknown engine or shell injection attempt (Fail-Fast).
pub fn official_login_command(engine: &str) -> Result<&'static str, String> {
    match engine.trim().to_ascii_lowercase().as_str() {
        "agy" | "agy_acp" | "agy_headless" => Ok("agy login"),
        "codex" => Ok("codex login"),
        "claude" => Ok("claude auth login"),
        other => Err(format!(
            "Unsupported engine for CLI login: '{}'. Expected one of: agy, codex, claude.",
            other
        )),
    }
}

/// Builds the macOS AppleScript that activates Terminal.app and executes the official login command.
pub fn build_terminal_applescript(command: &str) -> String {
    let escaped = command.replace('\\', "\\\\").replace('"', "\\\"");
    format!(
        "tell application \"Terminal\"\n    activate\n    do script \"{}\"\nend tell",
        escaped
    )
}

#[tauri::command]
pub fn launch_cli_login(engine: String) -> Result<LaunchCliLoginResponse, String> {
    let command = official_login_command(&engine)?;

    #[cfg(target_os = "macos")]
    {
        let script = build_terminal_applescript(command);
        let output = std::process::Command::new("osascript")
            .arg("-e")
            .arg(&script)
            .output()
            .map_err(|e| format!("Failed to invoke osascript for Terminal.app: {}", e))?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
            let detail = if stderr.is_empty() {
                format!("osascript exited with status {}", output.status)
            } else {
                stderr
            };
            return Err(format!(
                "Failed to launch Terminal.app for `{}`: {}",
                command, detail
            ));
        }

        Ok(LaunchCliLoginResponse {
            launched: true,
            command: command.to_string(),
        })
    }

    #[cfg(not(target_os = "macos"))]
    {
        Err(format!(
            "Terminal.app CLI login launch is only supported on macOS. Run `{}` manually.",
            command
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_official_engines_to_exact_login_commands() {
        assert_eq!(official_login_command("agy").unwrap(), "agy login");
        assert_eq!(official_login_command("agy_acp").unwrap(), "agy login");
        assert_eq!(official_login_command("agy_headless").unwrap(), "agy login");
        assert_eq!(official_login_command("  CODEX  ").unwrap(), "codex login");
        assert_eq!(official_login_command("claude").unwrap(), "claude auth login");
    }

    #[test]
    fn rejects_unknown_engines_and_injection_attempts() {
        assert!(official_login_command("").is_err());
        assert!(official_login_command("zcode").is_err());
        assert!(official_login_command("agy; rm -rf /").is_err());
        assert!(official_login_command("claude && id").is_err());
    }

    #[test]
    fn builds_exact_terminal_app_applescript() {
        let agy_script = build_terminal_applescript("agy login");
        assert!(agy_script.contains("tell application \"Terminal\""));
        assert!(agy_script.contains("activate"));
        assert!(agy_script.contains("do script \"agy login\""));

        let claude_script = build_terminal_applescript("claude auth login");
        assert!(claude_script.contains("do script \"claude auth login\""));
    }

    #[test]
    fn serializes_launch_response_matching_daemon_contract() {
        let resp = LaunchCliLoginResponse {
            launched: true,
            command: "codex login".to_string(),
        };
        let json = serde_json::to_string(&resp).unwrap();
        assert_eq!(json, "{\"launched\":true,\"command\":\"codex login\"}");
    }
}
