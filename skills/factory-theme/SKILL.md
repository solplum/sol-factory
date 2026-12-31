---
name: factory-theme
description: Design, contrast-check, generate, and hot-reload standalone themes for Sol Software Factory stored exclusively in ~/.sol-factory/themes/<id>/theme.json (never modifies ~/.gemini/ or Antigravity).
---

# Sol Software Factory Theme Studio (`/factory-theme`)

Use this standalone skill when the user wants to create, customize, preview, or audit a visual theme for **Sol Software Factory**.

> **Isolation guarantee**: This skill reads and writes **only** `~/.sol-factory/themes/<id>/`. It never reads, modifies, or references `~/.gemini/`, Antigravity plugins, or any other application's theme files.

## Theme Directory Layout

Each theme lives in its own folder under `~/.sol-factory/themes/`:

```text
~/.sol-factory/themes/
├── obsidian-forge-dark/        # Built-in default (seeded on first launch)
│   └── theme.json
├── daylight-studio-light/      # Built-in light studio theme (seeded on first launch)
│   └── theme.json
└── <your-theme-id>/            # Custom theme (kebab-case: [a-z0-9-]+)
    ├── theme.json              # Required (<= 64 KiB, JSON or JSONC with // comments & trailing commas)
    ├── factory-map.svg         # Optional wallpaper (<= 512 KiB SVG, or <= 4 MiB PNG/JPEG/WebP)
    └── board.webp              # Optional wallpaper (relative path only, no '..' or absolute paths)
```

Sol Software Factory watches `~/.sol-factory/themes/` with a 200ms debounce and emits `themes-updated` for instant zero-restart hot-reload in the running app.

## Workflow

### Step 1: Interview the User (Keep it Short)
Ask at most 3 focused choices (or infer sensible defaults if the user already described a vibe):
1. **Mode**: `dark` or `light`
2. **Palette direction**: primary forge accent (e.g., Forge Orange `#F97316`, Glacier Cyan `#38BDF8`, Moss Jade `#10B981`, Studio Plum `#A855F7`) and canvas tone (obsidian, slate, warm paper, porcelain).
3. **Optional ambient wallpaper**: subtle geometric SVG mesh, blueprint grid, soft radial nebula, or raster PNG/JPEG/WebP — plus desired opacity (`0.04`–`0.18`).

### Step 2: Check WCAG AA Contrast Before Writing
Verify these exact ratios using relative luminance (`L = 0.2126*R + 0.7152*G + 0.0722*B` in linearized sRGB; `ratio = (max(L1,L2) + 0.05) / (min(L1,L2) + 0.05)`):
- **`bodyContrast`**: `foreground` vs `background` — **>= 4.5:1** (target `>= 9.0:1` for comfortable long coding sessions)
- **`primaryContrast`**: `primaryForeground` vs `primary` — **>= 4.5:1**
- **`cardContrast`**: `foreground` vs `card` — **>= 4.5:1**

If any ratio falls below `4.5:1`, adjust luminance before writing the file and report the exact ratios.

### Step 3: Compose `theme.json` (JSON or JSONC)
Match the exact schema validated by Sol Software Factory's Tauri theme engine:

```jsonc
{
  // Kebab-case unique identifier matching the folder name
  "id": "midnight-amber-dark",
  "label": "Midnight Amber",
  "mode": "dark",
  "seeds": {
    "background": "#0B0C0F",
    "foreground": "#F2F3F5",
    "primary": "#F97316",
    "primaryForeground": "#0B0C0F",
    "sidebar": "#0E1015",
    "card": "#13161C",
    "border": "#222630",
    "cardBorder": "#2A2F3A",
    "needsYouBg": "#1F140B",
    "needsYouBorder": "#F97316",
    "redline": "#EF4444",
    "success": "#22C55E",
    "warning": "#F59E0B",
    "link": "#60A5FA",
    "terminalBg": "#090B0E",
    "glow": "rgba(249, 115, 22, 0.22)",
  },
  "syntax": {
    "comment": "#6B7280",
    "keyword": "#FB923C",
    "string": "#4ADE80",
    "function": "#60A5FA",
    "number": "#FBBF24",
    "deleted": "#F87171",
    "inserted": "#4ADE80",
  },
  "wallpapers": {
    // Optional — relative filenames inside this theme folder only
    "factoryMap": { "src": "factory-map.svg", "opacity": 0.12 },
    "board": { "src": "board.svg", "opacity": 0.08 },
  },
}
```

#### Hard Validation Rules
- `theme.json` must be `<= 64 KiB` (65,536 bytes).
- Wallpaper `src` must be a relative path confined inside `~/.sol-factory/themes/<id>/` (no `..`, no leading `/`, no symlinks escaping the folder).
- Supported wallpaper extensions & size limits:
  - `.svg` `<= 512 KiB`
  - `.png`, `.jpg`, `.jpeg`, `.webp` `<= 4 MiB`
- All `seeds` and `syntax` color fields must be valid hex strings (`#RGB`, `#RRGGBB`, or `#RRGGBBAA`) — `glow` may also be `rgba(...)`.

### Step 4: Write Theme Files & Verify Hot-Reload
1. Write `~/.sol-factory/themes/<id>/theme.json` (and optional wallpaper asset inside the same folder).
2. Confirm Sol Software Factory picks it up automatically via the Theme Studio modal (watch for the WCAG AA badge showing `PASS` and exact contrast ratios).
3. If the user wants to generate a subtle SVG wallpaper, keep it lightweight, non-distracting, low-opacity, and free of external URLs or scripts (`<script>`, `xlink:href="http..."`).

### Step 5: Report Summary
Share:
- Theme ID, mode, and exact file path (`~/.sol-factory/themes/<id>/theme.json`).
- Computed WCAG contrast ratios (`bodyContrast`, `primaryContrast`, `cardContrast`).
- Any wallpaper asset created and its byte size.
- Quick reminder that clicking the theme in **Theme Studio** applies it immediately (or deleting its folder reverts cleanly).
