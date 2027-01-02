use base64::engine::general_purpose::STANDARD as BASE64_STANDARD;
use base64::Engine as _;
use notify::{Event, RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::sync::mpsc;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, State};

pub const MAX_THEME_JSON_BYTES: u64 = 64 * 1024; // 64 KiB
pub const MAX_SVG_BYTES: u64 = 512 * 1024; // 512 KiB
pub const MAX_RASTER_BYTES: u64 = 4 * 1024 * 1024; // 4 MiB
pub const DEFAULT_THEME_ID: &str = "obsidian-forge-dark";
const ACTIVE_MARKER_FILE: &str = ".active";
const DEBOUNCE_MS: u64 = 200;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ThemeSeeds {
    pub background: String,
    pub foreground: String,
    pub primary: String,
    pub primary_foreground: String,
    pub sidebar: String,
    pub card: String,
    pub border: String,
    pub card_border: String,
    pub needs_you_bg: String,
    pub needs_you_border: String,
    pub redline: String,
    pub success: String,
    pub warning: String,
    pub link: String,
    pub terminal_bg: String,
    pub glow: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ThemeSyntax {
    pub comment: String,
    pub keyword: String,
    pub string: String,
    pub function: String,
    pub number: String,
    pub deleted: String,
    pub inserted: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ThemeWallpaperSpec {
    pub src: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub opacity: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub data_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ThemeWallpapers {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub factory_map: Option<ThemeWallpaperSpec>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub board: Option<ThemeWallpaperSpec>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ThemeWcagReport {
    pub body_contrast: f64,
    pub primary_contrast: f64,
    pub card_contrast: f64,
    pub passed: bool,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LoadedTheme {
    pub id: String,
    pub label: String,
    pub mode: String,
    pub seeds: ThemeSeeds,
    pub syntax: ThemeSyntax,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub wallpapers: Option<ThemeWallpapers>,
    pub wcag: ThemeWcagReport,
    pub source_dir: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ThemeSummary {
    pub id: String,
    pub label: String,
    pub mode: String,
    pub primary: String,
    pub background: String,
    pub passed: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RawThemeFile {
    id: Option<String>,
    label: String,
    mode: String,
    seeds: ThemeSeeds,
    syntax: ThemeSyntax,
    wallpapers: Option<ThemeWallpapers>,
}

pub struct ThemeState {
    pub themes_dir: PathBuf,
    active_id: Mutex<String>,
    _watcher: Mutex<Option<RecommendedWatcher>>,
}

impl ThemeState {
    /// Initializes the standalone Sol Software Factory themes directory strictly at
    /// `~/.sol-factory/themes/` (never reads or writes any external app directory).
    pub fn new(data_dir: &Path) -> Result<Self, String> {
        let themes_dir = data_dir.join("themes");
        fs::create_dir_all(&themes_dir)
            .map_err(|e| format!("Failed to create themes dir {}: {}", themes_dir.display(), e))?;
        seed_builtin_themes(&themes_dir)?;

        let active_id = read_active_theme_id(&themes_dir).unwrap_or_else(|| DEFAULT_THEME_ID.to_string());
        Ok(Self {
            themes_dir,
            active_id: Mutex::new(active_id),
            _watcher: Mutex::new(None),
        })
    }

    pub fn start_watcher(&self, app: AppHandle) -> Result<(), String> {
        let themes_dir = self.themes_dir.clone();
        let (tx, rx) = mpsc::channel::<Result<Event, notify::Error>>();
        let mut watcher = notify::recommended_watcher(tx)
            .map_err(|e| format!("Failed to create theme watcher: {}", e))?;
        watcher
            .watch(&themes_dir, RecursiveMode::Recursive)
            .map_err(|e| format!("Failed to watch {}: {}", themes_dir.display(), e))?;

        let app_clone = app.clone();
        let dir_clone = themes_dir.clone();
        std::thread::Builder::new()
            .name("sol-theme-watcher".into())
            .spawn(move || {
                let debounce = Duration::from_millis(DEBOUNCE_MS);
                let mut last_event: Option<Instant> = None;

                loop {
                    match rx.recv_timeout(Duration::from_millis(100)) {
                        Ok(Ok(event)) => {
                            let touches_marker = event
                                .paths
                                .iter()
                                .all(|p| p.file_name().and_then(|n| n.to_str()) == Some(ACTIVE_MARKER_FILE));
                            if !touches_marker {
                                last_event = Some(Instant::now());
                            }
                        }
                        Ok(Err(err)) => {
                            eprintln!("[sol-theme] watcher error: {}", err);
                        }
                        Err(mpsc::RecvTimeoutError::Timeout) => {
                            if let Some(t) = last_event {
                                if t.elapsed() >= debounce {
                                    last_event = None;
                                    let active_id = read_active_theme_id(&dir_clone)
                                        .unwrap_or_else(|| DEFAULT_THEME_ID.to_string());
                                    let payload = load_theme_by_id(&dir_clone, &active_id)
                                        .or_else(|_| load_theme_by_id(&dir_clone, DEFAULT_THEME_ID));
                                    if let Ok(theme) = payload {
                                        let _ = app_clone.emit("themes-updated", theme);
                                    }
                                }
                            }
                        }
                        Err(mpsc::RecvTimeoutError::Disconnected) => break,
                    }
                }
            })
            .map_err(|e| format!("Failed to spawn theme watcher thread: {}", e))?;

        let mut guard = self._watcher.lock().map_err(|_| "Theme watcher mutex poisoned".to_string())?;
        *guard = Some(watcher);
        Ok(())
    }
}

fn read_active_theme_id(themes_dir: &Path) -> Option<String> {
    let marker = themes_dir.join(ACTIVE_MARKER_FILE);
    let raw = fs::read_to_string(marker).ok()?;
    let trimmed = raw.trim();
    if is_valid_theme_id(trimmed) && themes_dir.join(trimmed).join("theme.json").is_file() {
        Some(trimmed.to_string())
    } else {
        None
    }
}

fn write_active_theme_id(themes_dir: &Path, id: &str) -> Result<(), String> {
    let marker = themes_dir.join(ACTIVE_MARKER_FILE);
    fs::write(&marker, format!("{}\n", id))
        .map_err(|e| format!("Failed to persist active theme marker {}: {}", marker.display(), e))
}

pub fn is_valid_theme_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 80
        && !id.starts_with('.')
        && !id.starts_with('-')
        && id.bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

pub fn seed_builtin_themes(themes_dir: &Path) -> Result<(), String> {
    let obsidian_dir = themes_dir.join("obsidian-forge-dark");
    let obsidian_path = obsidian_dir.join("theme.json");
    let should_write_obsidian = if !obsidian_path.exists() {
        true
    } else {
        fs::read_to_string(&obsidian_path)
            .map(|raw| raw.contains("\"#0B0C0F\"") && raw.contains("\"#F97316\""))
            .unwrap_or(false)
    };
    if should_write_obsidian {
        fs::create_dir_all(&obsidian_dir)
            .map_err(|e| format!("Failed to create {}: {}", obsidian_dir.display(), e))?;
        fs::write(&obsidian_path, BUILTIN_OBSIDIAN_FORGE_DARK)
            .map_err(|e| format!("Failed to write {}: {}", obsidian_path.display(), e))?;
    }

    let daylight_dir = themes_dir.join("daylight-studio-light");
    let daylight_path = daylight_dir.join("theme.json");
    let should_write_daylight = if !daylight_path.exists() {
        true
    } else {
        fs::read_to_string(&daylight_path)
            .map(|raw| raw.contains("\"#F6F7F9\"") && raw.contains("\"#C2410C\""))
            .unwrap_or(false)
    };
    if should_write_daylight {
        fs::create_dir_all(&daylight_dir)
            .map_err(|e| format!("Failed to create {}: {}", daylight_dir.display(), e))?;
        fs::write(&daylight_path, BUILTIN_DAYLIGHT_STUDIO_LIGHT)
            .map_err(|e| format!("Failed to write {}: {}", daylight_path.display(), e))?;
    }

    Ok(())
}

/// Strips JSONC `//` line comments, `/* ... */` block comments, and trailing commas
/// while preserving string literal contents verbatim.
pub fn strip_jsonc(input: &str) -> Result<String, String> {
    let bytes = input.as_bytes();
    let mut no_comments = String::with_capacity(input.len());
    let mut i = 0;
    let mut in_string = false;
    let mut escaped = false;

    while i < bytes.len() {
        let ch = bytes[i];
        if in_string {
            let slice_start = i;
            // Copy UTF-8 character safely
            let c = input[slice_start..].chars().next().unwrap();
            no_comments.push(c);
            i += c.len_utf8();
            if escaped {
                escaped = false;
            } else if c == '\\' {
                escaped = true;
            } else if c == '"' {
                in_string = false;
            }
            continue;
        }

        if ch == b'"' {
            in_string = true;
            no_comments.push('"');
            i += 1;
            continue;
        }

        if ch == b'/' && i + 1 < bytes.len() && bytes[i + 1] == b'/' {
            i += 2;
            while i < bytes.len() && bytes[i] != b'\n' {
                i += 1;
            }
            continue;
        }

        if ch == b'/' && i + 1 < bytes.len() && bytes[i + 1] == b'*' {
            i += 2;
            let mut closed = false;
            while i + 1 < bytes.len() {
                if bytes[i] == b'*' && bytes[i + 1] == b'/' {
                    i += 2;
                    closed = true;
                    break;
                }
                i += 1;
            }
            if !closed {
                return Err("Unterminated block comment in theme JSONC".to_string());
            }
            continue;
        }

        let c = input[i..].chars().next().unwrap();
        no_comments.push(c);
        i += c.len_utf8();
    }

    // Second pass: remove trailing commas before `}` or `]` outside strings.
    let mut out = String::with_capacity(no_comments.len());
    let chars: Vec<char> = no_comments.chars().collect();
    let mut j = 0;
    let mut in_str = false;
    let mut esc = false;

    while j < chars.len() {
        let c = chars[j];
        if in_str {
            out.push(c);
            if esc {
                esc = false;
            } else if c == '\\' {
                esc = true;
            } else if c == '"' {
                in_str = false;
            }
            j += 1;
            continue;
        }

        if c == '"' {
            in_str = true;
            out.push(c);
            j += 1;
            continue;
        }

        if c == ',' {
            let mut k = j + 1;
            while k < chars.len() && chars[k].is_whitespace() {
                k += 1;
            }
            if k < chars.len() && (chars[k] == '}' || chars[k] == ']') {
                j += 1;
                continue;
            }
        }

        out.push(c);
        j += 1;
    }

    Ok(out)
}

pub fn parse_hex_rgb(raw: &str) -> Result<(u8, u8, u8), String> {
    let s = raw.trim();
    let hex = s
        .strip_prefix('#')
        .ok_or_else(|| format!("Invalid hex color '{}': missing '#'", raw))?;
    if !hex.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err(format!("Invalid hex color '{}': non-hex character", raw));
    }
    match hex.len() {
        3 | 4 => {
            let r = u8::from_str_radix(&hex[0..1], 16).unwrap() * 17;
            let g = u8::from_str_radix(&hex[1..2], 16).unwrap() * 17;
            let b = u8::from_str_radix(&hex[2..3], 16).unwrap() * 17;
            Ok((r, g, b))
        }
        6 | 8 => {
            let r = u8::from_str_radix(&hex[0..2], 16).unwrap();
            let g = u8::from_str_radix(&hex[2..4], 16).unwrap();
            let b = u8::from_str_radix(&hex[4..6], 16).unwrap();
            Ok((r, g, b))
        }
        _ => Err(format!("Invalid hex color '{}': unsupported length {}", raw, hex.len())),
    }
}

fn srgb_channel_to_linear(channel: u8) -> f64 {
    let c = channel as f64 / 255.0;
    if c <= 0.04045 {
        c / 12.92
    } else {
        ((c + 0.055) / 1.055).powf(2.4)
    }
}

pub fn relative_luminance(rgb: (u8, u8, u8)) -> f64 {
    0.2126 * srgb_channel_to_linear(rgb.0)
        + 0.7152 * srgb_channel_to_linear(rgb.1)
        + 0.0722 * srgb_channel_to_linear(rgb.2)
}

pub fn wcag_contrast_ratio(fg: &str, bg: &str) -> Result<f64, String> {
    let l1 = relative_luminance(parse_hex_rgb(fg)?);
    let l2 = relative_luminance(parse_hex_rgb(bg)?);
    let (hi, lo) = if l1 >= l2 { (l1, l2) } else { (l2, l1) };
    let ratio = (hi + 0.05) / (lo + 0.05);
    Ok((ratio * 100.0).round() / 100.0)
}

pub fn compute_wcag_report(seeds: &ThemeSeeds) -> Result<ThemeWcagReport, String> {
    let body_contrast = wcag_contrast_ratio(&seeds.foreground, &seeds.background)?;
    let primary_contrast = wcag_contrast_ratio(&seeds.primary_foreground, &seeds.primary)?;
    let card_contrast = wcag_contrast_ratio(&seeds.foreground, &seeds.card)?;

    let mut warnings = Vec::new();
    if body_contrast < 4.5 {
        warnings.push(format!(
            "Body contrast {:.2}:1 is below WCAG AA 4.5:1 ({} on {})",
            body_contrast, seeds.foreground, seeds.background
        ));
    }
    if primary_contrast < 4.5 {
        warnings.push(format!(
            "Primary button contrast {:.2}:1 is below WCAG AA 4.5:1 ({} on {})",
            primary_contrast, seeds.primary_foreground, seeds.primary
        ));
    }
    if card_contrast < 4.5 {
        warnings.push(format!(
            "Card contrast {:.2}:1 is below WCAG AA 4.5:1 ({} on {})",
            card_contrast, seeds.foreground, seeds.card
        ));
    }

    Ok(ThemeWcagReport {
        body_contrast,
        primary_contrast,
        card_contrast,
        passed: warnings.is_empty(),
        warnings,
    })
}

/// Validates and embeds a wallpaper file strictly contained inside `theme_dir`.
/// Rejects path traversal (`..`), absolute paths, symlink escapes, unknown extensions,
/// and files exceeding size caps (SVG <= 512 KiB, raster <= 4 MiB).
pub fn resolve_wallpaper_data_url(theme_dir: &Path, spec: &mut ThemeWallpaperSpec) -> Result<(), String> {
    let src = spec.src.trim();
    if src.is_empty() {
        return Err("Wallpaper src cannot be empty".to_string());
    }
    if src.contains('\0') {
        return Err("Wallpaper src contains null byte".to_string());
    }
    if src.contains(':') && !src.starts_with("./") {
        // Blocks URLs (http:, file:, data:) and Windows drive letters (C:).
        return Err(format!("Wallpaper src must be a relative file path, got '{}'", src));
    }

    let rel = Path::new(src);
    if rel.is_absolute() {
        return Err(format!("Wallpaper src cannot be an absolute path: '{}'", src));
    }
    for comp in rel.components() {
        match comp {
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(format!("Wallpaper src escapes theme directory: '{}'", src));
            }
            Component::CurDir | Component::Normal(_) => {}
        }
    }

    let canonical_dir = theme_dir
        .canonicalize()
        .map_err(|e| format!("Failed to canonicalize theme dir {}: {}", theme_dir.display(), e))?;
    let joined = theme_dir.join(rel);
    let canonical_file = joined
        .canonicalize()
        .map_err(|e| format!("Wallpaper '{}' not accessible: {}", src, e))?;

    if !canonical_file.starts_with(&canonical_dir) {
        return Err(format!("Wallpaper '{}' escapes theme directory via symlink", src));
    }

    let meta = fs::metadata(&canonical_file)
        .map_err(|e| format!("Failed to stat wallpaper '{}': {}", src, e))?;
    if !meta.is_file() {
        return Err(format!("Wallpaper '{}' is not a regular file", src));
    }

    let ext = canonical_file
        .extension()
        .and_then(|s| s.to_str())
        .map(|s| s.to_ascii_lowercase())
        .ok_or_else(|| format!("Wallpaper '{}' must have a supported image extension", src))?;

    let (mime, cap) = match ext.as_str() {
        "svg" => ("image/svg+xml", MAX_SVG_BYTES),
        "png" => ("image/png", MAX_RASTER_BYTES),
        "jpg" | "jpeg" => ("image/jpeg", MAX_RASTER_BYTES),
        "webp" => ("image/webp", MAX_RASTER_BYTES),
        other => {
            return Err(format!(
                "Unsupported wallpaper extension '.{}' (allowed: svg, png, jpg, jpeg, webp)",
                other
            ));
        }
    };

    if meta.len() > cap {
        return Err(format!(
            "Wallpaper '{}' is {} bytes, exceeding limit of {} bytes",
            src,
            meta.len(),
            cap
        ));
    }

    let bytes = fs::read(&canonical_file)
        .map_err(|e| format!("Failed to read wallpaper '{}': {}", src, e))?;
    if let Some(op) = spec.opacity {
        if !(0.0..=1.0).contains(&op) {
            return Err(format!("Wallpaper opacity {} must be between 0.0 and 1.0", op));
        }
    }

    let b64 = BASE64_STANDARD.encode(bytes);
    spec.data_url = Some(format!("data:{};base64,{}", mime, b64));
    Ok(())
}

pub fn load_theme_by_id(themes_dir: &Path, id: &str) -> Result<LoadedTheme, String> {
    if !is_valid_theme_id(id) {
        return Err(format!("Invalid theme id '{}': must match [a-z0-9-]+", id));
    }

    let theme_dir = themes_dir.join(id);
    let theme_json_path = theme_dir.join("theme.json");
    if !theme_json_path.is_file() {
        return Err(format!("Theme '{}' not found at {}", id, theme_json_path.display()));
    }

    let meta = fs::metadata(&theme_json_path)
        .map_err(|e| format!("Failed to stat {}: {}", theme_json_path.display(), e))?;
    if meta.len() > MAX_THEME_JSON_BYTES {
        return Err(format!(
            "Theme '{}' theme.json is {} bytes, exceeding 64 KiB cap",
            id,
            meta.len()
        ));
    }

    let raw_text = fs::read_to_string(&theme_json_path)
        .map_err(|e| format!("Failed to read {}: {}", theme_json_path.display(), e))?;
    let clean_json = strip_jsonc(&raw_text)?;
    let parsed: RawThemeFile = serde_json::from_str(&clean_json)
        .map_err(|e| format!("Invalid theme JSON in {}: {}", theme_json_path.display(), e))?;

    if parsed.mode != "dark" && parsed.mode != "light" {
        return Err(format!(
            "Theme '{}' mode must be 'dark' or 'light', got '{}'",
            id, parsed.mode
        ));
    }

    if let Some(declared_id) = parsed.id.as_deref() {
        if !is_valid_theme_id(declared_id) {
            return Err(format!("Theme '{}' declares invalid id '{}'", id, declared_id));
        }
    }

    let wcag = compute_wcag_report(&parsed.seeds)?;

    let mut wallpapers = parsed.wallpapers;
    if let Some(ref mut wp) = wallpapers {
        if let Some(ref mut fm) = wp.factory_map {
            resolve_wallpaper_data_url(&theme_dir, fm)?;
        }
        if let Some(ref mut b) = wp.board {
            resolve_wallpaper_data_url(&theme_dir, b)?;
        }
    }

    Ok(LoadedTheme {
        id: id.to_string(),
        label: parsed.label,
        mode: parsed.mode,
        seeds: parsed.seeds,
        syntax: parsed.syntax,
        wallpapers,
        wcag,
        source_dir: theme_dir.display().to_string(),
    })
}

pub fn list_themes_in_dir(themes_dir: &Path) -> Result<Vec<ThemeSummary>, String> {
    let entries = fs::read_dir(themes_dir)
        .map_err(|e| format!("Failed to read themes dir {}: {}", themes_dir.display(), e))?;

    let mut by_id: BTreeMap<String, ThemeSummary> = BTreeMap::new();
    for entry in entries {
        let entry = entry.map_err(|e| format!("Failed to read themes dir entry: {}", e))?;
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if !is_valid_theme_id(name) || !path.join("theme.json").is_file() {
            continue;
        }
        match load_theme_by_id(themes_dir, name) {
            Ok(t) => {
                by_id.insert(
                    t.id.clone(),
                    ThemeSummary {
                        id: t.id,
                        label: t.label,
                        mode: t.mode,
                        primary: t.seeds.primary,
                        background: t.seeds.background,
                        passed: t.wcag.passed,
                    },
                );
            }
            Err(err) => {
                // Do not silently swallow invalid custom themes: surface warning on stderr.
                eprintln!("[sol-theme] skipping invalid theme '{}': {}", name, err);
            }
        }
    }

    Ok(by_id.into_values().collect())
}

#[tauri::command]
pub fn list_themes(state: State<'_, ThemeState>) -> Result<Vec<ThemeSummary>, String> {
    list_themes_in_dir(&state.themes_dir)
}

#[tauri::command]
pub fn get_active_theme(state: State<'_, ThemeState>) -> Result<LoadedTheme, String> {
    let id = state
        .active_id
        .lock()
        .map_err(|_| "Theme state mutex poisoned".to_string())?
        .clone();
    load_theme_by_id(&state.themes_dir, &id).or_else(|err| {
        if id != DEFAULT_THEME_ID {
            eprintln!("[sol-theme] active theme '{}' failed ({}), falling back to default", id, err);
            load_theme_by_id(&state.themes_dir, DEFAULT_THEME_ID)
        } else {
            Err(err)
        }
    })
}

#[tauri::command]
pub fn set_active_theme(
    app: AppHandle,
    state: State<'_, ThemeState>,
    id: String,
) -> Result<LoadedTheme, String> {
    let loaded = load_theme_by_id(&state.themes_dir, &id)?;
    write_active_theme_id(&state.themes_dir, &id)?;
    {
        let mut guard = state
            .active_id
            .lock()
            .map_err(|_| "Theme state mutex poisoned".to_string())?;
        *guard = id;
    }
    let _ = app.emit("themes-updated", loaded.clone());
    Ok(loaded)
}

#[tauri::command]
pub fn open_themes_dir(state: State<'_, ThemeState>) -> Result<(), String> {
    fs::create_dir_all(&state.themes_dir)
        .map_err(|e| format!("Failed to ensure themes dir: {}", e))?;
    let status = std::process::Command::new("open")
        .arg(&state.themes_dir)
        .status()
        .map_err(|e| format!("Failed to launch Finder for {}: {}", state.themes_dir.display(), e))?;
    if !status.success() {
        return Err(format!("open exited with status {}", status));
    }
    Ok(())
}

const BUILTIN_OBSIDIAN_FORGE_DARK: &str = r##"{
  // Sol Software Factory default dark theme — monochrome graphite with signal-only orange
  "id": "obsidian-forge-dark",
  "label": "Obsidian Forge",
  "mode": "dark",
  "seeds": {
    "background": "#0A0A0C",
    "foreground": "#F4F4F6",
    "primary": "#F07A1F",
    "primaryForeground": "#0B0B0E",
    "sidebar": "#0E0E11",
    "card": "#141418",
    "border": "#22222A",
    "cardBorder": "#2D2D37",
    "needsYouBg": "#1F140B",
    "needsYouBorder": "#F07A1F",
    "redline": "#F87171",
    "success": "#34D399",
    "warning": "#F59E0B",
    "link": "#60A5FA",
    "terminalBg": "#090A0D",
    "glow": "rgba(240, 122, 31, 0.20)"
  },
  "syntax": {
    "comment": "#8A8A98",
    "keyword": "#FB923C",
    "string": "#4ADE80",
    "function": "#60A5FA",
    "number": "#FBBF24",
    "deleted": "#F87171",
    "inserted": "#4ADE80"
  }
}
"##;

const BUILTIN_DAYLIGHT_STUDIO_LIGHT: &str = r##"{
  // Crisp monochrome porcelain light theme with accessible signal orange
  "id": "daylight-studio-light",
  "label": "Daylight Studio",
  "mode": "light",
  "seeds": {
    "background": "#F4F4F7",
    "foreground": "#121216",
    "primary": "#A13808",
    "primaryForeground": "#FFFFFF",
    "sidebar": "#ECECF0",
    "card": "#FFFFFF",
    "border": "#DCDCE3",
    "cardBorder": "#CFCFD8",
    "needsYouBg": "#FDF2EC",
    "needsYouBorder": "#A13808",
    "redline": "#B91C1C",
    "success": "#046C4E",
    "warning": "#92400E",
    "link": "#1D4ED8",
    "terminalBg": "#121216",
    "glow": "rgba(161, 56, 8, 0.14)"
  },
  "syntax": {
    "comment": "#5E5E6E",
    "keyword": "#A13808",
    "string": "#046C4E",
    "function": "#1D4ED8",
    "number": "#92400E",
    "deleted": "#B91C1C",
    "inserted": "#046C4E"
  }
}
"##;

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn make_temp_dir(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("sol-theme-test-{}-{}", label, nanos));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn strip_jsonc_handles_comments_trailing_commas_and_strings() {
        let raw = r#"{
            // single-line comment
            "id": "demo",
            "url": "https://example.com//not-a-comment", /* inline */
            "arr": [1, 2, 3,],
            /* multi-line
               comment */
            "note": "keep, }",
        }"#;
        let stripped = strip_jsonc(raw).expect("strip_jsonc should succeed");
        let val: serde_json::Value = serde_json::from_str(&stripped).expect("valid JSON");
        assert_eq!(val["url"], "https://example.com//not-a-comment");
        assert_eq!(val["note"], "keep, }");
        assert_eq!(val["arr"].as_array().unwrap().len(), 3);
    }

    #[test]
    fn wcag_contrast_math_matches_spec() {
        assert!((wcag_contrast_ratio("#FFFFFF", "#000000").unwrap() - 21.0).abs() < 0.01);
        assert!((wcag_contrast_ratio("#000000", "#000000").unwrap() - 1.0).abs() < 0.01);
        let dark_body = wcag_contrast_ratio("#F2F3F5", "#0B0C0F").unwrap();
        assert!(dark_body >= 15.0, "expected high obsidian contrast, got {}", dark_body);
        let light_primary = wcag_contrast_ratio("#FFFFFF", "#C2410C").unwrap();
        assert!(light_primary >= 4.5, "expected AA primary contrast, got {}", light_primary);
    }

    #[test]
    fn seed_and_load_builtin_themes_pass_wcag() {
        let root = make_temp_dir("builtins");
        seed_builtin_themes(&root).unwrap();

        let dark = load_theme_by_id(&root, "obsidian-forge-dark").unwrap();
        assert_eq!(dark.mode, "dark");
        assert!(dark.wcag.passed, "obsidian-forge-dark warnings: {:?}", dark.wcag.warnings);

        let light = load_theme_by_id(&root, "daylight-studio-light").unwrap();
        assert_eq!(light.mode, "light");
        assert!(light.wcag.passed, "daylight-studio-light warnings: {:?}", light.wcag.warnings);

        let summaries = list_themes_in_dir(&root).unwrap();
        assert_eq!(summaries.len(), 2);
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn rejects_path_traversal_and_symlink_escape() {
        let root = make_temp_dir("traversal");
        let theme_dir = root.join("safe-theme");
        let outside_file = root.join("secret.png");
        fs::create_dir_all(&theme_dir).unwrap();
        fs::write(&outside_file, b"\x89PNG\r\n\x1a\n").unwrap();

        // Parent traversal rejected
        let mut spec_dotdot = ThemeWallpaperSpec {
            src: "../secret.png".to_string(),
            opacity: Some(0.1),
            data_url: None,
        };
        assert!(resolve_wallpaper_data_url(&theme_dir, &mut spec_dotdot).is_err());

        // Absolute path rejected
        let mut spec_abs = ThemeWallpaperSpec {
            src: outside_file.display().to_string(),
            opacity: Some(0.1),
            data_url: None,
        };
        assert!(resolve_wallpaper_data_url(&theme_dir, &mut spec_abs).is_err());

        // Symlink escape rejected
        #[cfg(unix)]
        {
            let link_path = theme_dir.join("escape.png");
            std::os::unix::fs::symlink(&outside_file, &link_path).unwrap();
            let mut spec_sym = ThemeWallpaperSpec {
                src: "escape.png".to_string(),
                opacity: Some(0.1),
                data_url: None,
            };
            assert!(resolve_wallpaper_data_url(&theme_dir, &mut spec_sym).is_err());
        }

        // Valid relative SVG embeds as data URL
        let svg_path = theme_dir.join("grid.svg");
        fs::write(&svg_path, "<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>").unwrap();
        let mut spec_ok = ThemeWallpaperSpec {
            src: "grid.svg".to_string(),
            opacity: Some(0.12),
            data_url: None,
        };
        resolve_wallpaper_data_url(&theme_dir, &mut spec_ok).expect("valid svg should load");
        assert!(spec_ok
            .data_url
            .unwrap()
            .starts_with("data:image/svg+xml;base64,"));

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn enforces_theme_and_wallpaper_size_caps() {
        let root = make_temp_dir("caps");
        let theme_dir = root.join("huge-theme");
        fs::create_dir_all(&theme_dir).unwrap();

        // theme.json > 64 KiB rejected
        let oversized = format!("{{\"label\":\"x\",\"pad\":\"{}\"}}", "a".repeat(70_000));
        fs::write(theme_dir.join("theme.json"), oversized).unwrap();
        assert!(load_theme_by_id(&root, "huge-theme").is_err());

        // .svg > 512 KiB rejected
        let big_svg = vec![b' '; (MAX_SVG_BYTES + 1) as usize];
        fs::write(theme_dir.join("big.svg"), big_svg).unwrap();
        let mut spec = ThemeWallpaperSpec {
            src: "big.svg".to_string(),
            opacity: None,
            data_url: None,
        };
        assert!(resolve_wallpaper_data_url(&theme_dir, &mut spec).is_err());

        let _ = fs::remove_dir_all(&root);
    }
}
