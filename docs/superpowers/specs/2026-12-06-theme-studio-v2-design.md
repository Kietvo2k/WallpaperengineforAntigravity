# Custom Theme Studio v2 — Design Specification

Date: 2026-12-06
Project: `D:\WPPEFANTI` (`WallpaperengineforAntigravity`)

## 1. Goals & Constraints

- **Rewrite Custom Theme Studio (`engine/studio.js`) from scratch** as a right-hand **Side Drawer** (`400px` default, expandable to `520px`) with no dimmed full-screen backdrop so users see Antigravity update live while customizing.
- **Keep 100% Pure Rust Core (`src/*.rs`):** All HTTP media streaming, Wallpaper Engine discovery, Scene capture, config persistence, and CDP injection remain native Rust (`~1.8 MB` RAM daemon, zero Node/Python runtime dependencies).
- **Performance & Safety Invariants:**
  - Zero `:has()` selectors and zero live `backdrop-filter: blur(...)`.
  - Never modify Antigravity's `app.asar`.
  - Support long videos via HTTP `Range 206` 64 KiB streaming (constant RAM regardless of file size).
  - Eco Mode: auto-pause `<video>` and hide `<iframe id="agy-live-bg-web">` when `document.hidden` or (optionally) when window loses focus (`blur`).
  - Safe Mode 1-click button + auto-fallback to static `Midnight Obsidian` on media error/timeout.

## 2. Features

### 2.1 Wallpaper Engine Studio (Rust `src/we.rs` + `src/media.rs`)
- Auto-discover Steam `libraryfolders.vdf`, Workshop (`431960`), My Projects, Default Projects.
- **Built-in Clock Detection (`hasBuiltInClock`):** Inspect `project.json` (`title`, `tags`, `general.properties`) to flag wallpapers that already render a clock/time display so Antigravity's own Clock widget can auto-hide and avoid double-clock overlap.
- **Scene Loop Capture (6s – 60s) with Quality Presets:**
  - `eco`: `1280x720 @ 24fps`, CRF 24 (lowest GPU/RAM & file size for long loops).
  - `balanced`: `1280x720 @ 30fps`, CRF 21 (default).
  - `hd`: `1920x1080 @ 30fps`, CRF 20.
  - Uses `-playInWindow` placed at `HWND_BOTTOM` + `SWP_NOACTIVATE` + Win32 `PrintWindow(PW_RENDERFULLCONTENT)` piped to `ffmpeg`, with RAII `WeWindowGuard` cleanup and `trim_working_set()` on completion.
- **Live Resource Endpoint (`GET /we/stats`):** Returns daemon PID, WorkingSet/Private RAM (KB), active conversion status, and converted media count so the Studio drawer displays real-time resource usage.

### 2.2 Side Drawer UI (`engine/studio.js`) — 5 Clean Tabs + Peek Mode
1. **Nền & WE:** Wallpaper Engine library (filter `Tất cả / Scene / Video / Web / Sẵn sàng`, `Có sẵn đồng hồ` badge, duration `6s/10s/15s/30s/60s`, quality `Eco/Balanced/HD`, progress bar + cancel), mode switch (`Ảnh tĩnh / Video động / Web WE`), upload, Dimming, Pre-baked Blur, Eco pause-on-blur toggle, and Theme Presets.
2. **Đồng hồ:** Enable toggle, auto-hide when WE has built-in clock toggle, position (`Giữa màn trống Hero` / `Góc trên phải` / `Trên thanh chat`), `24h/12h`, show seconds, show date, font size, opacity, style (`Minimal` / `Glass Pill` / `Neon`).
3. **Thanh Chat:** Frame style (`Synced` / `Glass` / `Double Gold` / `Minimal` / `Neon`), border radius (`4–28px`), background opacity (`20–98%`), width (`Compact / Normal / Wide`), Accent color swatches + native color picker, border glow toggle.
4. **Giao diện:** User bubble style & radius, AI response card opacity (`25–95%`), chat font size (`13–18px`), User/Agent avatars (upload, size, radius), Sidebar/Header opacity, show/hide ornaments & stickers.
5. **Hiệu ứng:** Boot Intro, Sketch Reveal, Custom Greetings, Task Completion Voices, Export/Import JSON, Reset.

- **Wallpaper Peek Mode (`👁 Xem nền`):** 1-click toggle in the drawer header that temporarily fades Antigravity's chat cards, sidebar, and dimming overlay so the user can inspect the full animated wallpaper + Clock clearly, with a floating "Thoát xem nền" pill.

### 2.3 Extended Config Schema (`theme_config.json`, backward-compatible)
- `clockEnabled` (bool, default `false`), `clockAutoHideWe` (bool, default `true`), `clockPosition` (`"center" | "top-right" | "above-chat"`), `clockFormat24` (bool, default `true`), `clockShowSeconds` (bool, default `false`), `clockShowDate` (bool, default `true`), `clockStyle` (`"minimal" | "glass" | "neon"`), `clockSize` (number `14..64`, default `42`), `clockOpacity` (number `30..100`, default `95`).
- `composerRadius` (`4..28`), `composerOpacity` (`20..98`), `composerWidth` (`"compact" | "normal" | "wide"`), `accentColor` (hex string `""` = theme default), `composerGlow` (bool, default `true`).
- `bubbleRadius` (`4..24`), `aiCardOpacity` (`25..95`), `chatFontSize` (`13..18`), `sidebarOpacity` (`20..95`), `showOrnaments` (bool, default `true`).
- `ecoPauseOnBlur` (bool, default `true`).

## 3. Verification & Quality Gates

1. Dedicated **Rust Core Test Engineer** subagent writes comprehensive unit & integration tests across `src/*.rs` (`we.rs`, `media.rs`, `config.rs`, `builder.rs`, `cdp.rs`, `ws.rs`, `md5.rs`).
2. `cargo test` (100% pass) + `node --check` on `dist/theme_payload.js` and `dist/studio.js`.
3. Independent **Code Reviewer & Bug Hunter** subagent audits all Rust and JS changes for memory leaks, race conditions, FFI safety, path traversal, and CSS performance rules; all findings fixed.
4. `cargo build --release`, `agy-theme.exe build`, `agy-theme.exe install`, `agy-theme.exe verify` (`PASS: zero live blur, zero :has()`), and live HTTP endpoint checks.
