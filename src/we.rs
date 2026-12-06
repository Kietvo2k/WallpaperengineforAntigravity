//! Wallpaper Engine integration for Antigravity Custom Theme Studio.
//! - Auto-discovers Steam / Wallpaper Engine installation & Workshop / Default / MyProjects libraries.
//! - Safely resolves thumbnails & Video/Web files for local HTTP serving (independent of Desktop wallpaper).
//! - Captures proprietary `.pkg`/`scene.json` Scene wallpapers into smooth H.264 MP4 loops using
//!   Wallpaper Engine's `-playInWindow` + Win32 `PrintWindow(PW_RENDERFULLCONTENT)` piped to `ffmpeg`,
//!   without altering the user's Desktop wallpaper.

use crate::paths::AppPaths;
use crate::Result;
use serde_json::{json, Value};
use std::fs;
use std::io::Write;
use std::path::{Component, Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::thread;
use std::time::{Duration, Instant};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Debug, Clone)]
pub struct WeItem {
    pub id: String,
    pub source: &'static str,
    pub dir: PathBuf,
    pub title: String,
    pub kind: String,
    pub file: String,
    pub preview: String,
    pub tags: Vec<String>,
    pub has_built_in_clock: bool,
    pub converted_url: Option<String>,
}

#[derive(Debug, Clone)]
pub struct WeEnvironment {
    pub we_dir: Option<PathBuf>,
    pub exe_path: Option<PathBuf>,
    pub workshop_dirs: Vec<PathBuf>,
    pub project_dirs: Vec<(&'static str, PathBuf)>,
    pub ffmpeg_path: Option<PathBuf>,
}

#[derive(Debug, Clone, Default)]
pub struct ConvertStatus {
    pub running: bool,
    pub id: String,
    pub title: String,
    pub stage: String,
    pub progress: u8,
    pub url: String,
    pub error: String,
}

static CONVERT_STATE: OnceLock<Arc<Mutex<ConvertStatus>>> = OnceLock::new();
static CONVERT_CANCEL: AtomicBool = AtomicBool::new(false);
static FFMPEG_CACHE: OnceLock<Option<PathBuf>> = OnceLock::new();
static WE_SCAN_CACHE: OnceLock<Mutex<Option<(Instant, PathBuf, Option<String>, WeEnvironment, Vec<WeItem>)>>> =
    OnceLock::new();

const WE_CACHE_TTL: Duration = Duration::from_secs(15);

pub fn invalidate_we_cache() {
    if let Some(lock) = WE_SCAN_CACHE.get() {
        let mut guard = lock.lock().unwrap_or_else(|e| e.into_inner());
        *guard = None;
    }
}

fn convert_state() -> &'static Arc<Mutex<ConvertStatus>> {
    CONVERT_STATE.get_or_init(|| Arc::new(Mutex::new(ConvertStatus::default())))
}

pub fn get_convert_status() -> Value {
    let st = convert_state()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone();
    json!({
        "ok": true,
        "running": st.running,
        "id": st.id,
        "title": st.title,
        "stage": st.stage,
        "progress": st.progress,
        "url": st.url,
        "error": st.error,
    })
}

pub fn cancel_convert() -> Value {
    CONVERT_CANCEL.store(true, Ordering::SeqCst);
    let mut st = convert_state().lock().unwrap_or_else(|e| e.into_inner());
    if st.running {
        st.stage = "cancelling".into();
    }
    json!({ "ok": true, "cancelling": st.running })
}

fn find_ffmpeg() -> Option<PathBuf> {
    FFMPEG_CACHE
        .get_or_init(|| {
            let mut cmd = Command::new("ffmpeg");
            cmd.arg("-version")
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null());
            #[cfg(windows)]
            cmd.creation_flags(CREATE_NO_WINDOW);
            if cmd.status().is_ok_and(|s| s.success()) {
                Some(PathBuf::from("ffmpeg"))
            } else {
                None
            }
        })
        .clone()
}

fn parse_steam_library_folders(vdf_path: &Path) -> Vec<PathBuf> {
    let mut out = Vec::new();
    let Ok(text) = fs::read_to_string(vdf_path) else {
        return out;
    };
    for line in text.lines() {
        let trimmed = line.trim();
        if !trimmed.starts_with("\"path\"") {
            continue;
        }
        let rest = trimmed["\"path\"".len()..].trim();
        if let Some(stripped) = rest.strip_prefix('"').and_then(|s| s.strip_suffix('"')) {
            let unescaped = stripped.replace("\\\\", "\\");
            let p = PathBuf::from(unescaped);
            if p.is_dir() && !out.contains(&p) {
                out.push(p);
            }
        }
    }
    out
}

pub fn discover_we_env(paths: &AppPaths) -> WeEnvironment {
    let mut steam_roots: Vec<PathBuf> = Vec::new();
    let push_unique = |p: PathBuf, list: &mut Vec<PathBuf>| {
        let p_str = p.to_string_lossy().to_string();
        if p.is_dir() && !list.iter().any(|x| x.to_string_lossy().eq_ignore_ascii_case(&p_str)) {
            list.push(p);
        }
    };

    // Check explicit env override first
    let mut explicit_we_dir: Option<PathBuf> = std::env::var("AGY_WE_DIR")
        .ok()
        .map(|s| PathBuf::from(s.trim()))
        .filter(|p| p.is_dir());

    if explicit_we_dir.is_none() {
        let cfg = crate::config::read_config(&paths.config_json);
        if let Some(custom_dir) = cfg.get("wePath").and_then(Value::as_str) {
            let p = PathBuf::from(custom_dir.trim());
            if p.is_dir() {
                explicit_we_dir = Some(p);
            }
        }
    }

    // Standard Steam install locations + libraryfolders.vdf parsing
    let default_steam_roots = [
        r"C:\Program Files (x86)\Steam",
        r"C:\Program Files\Steam",
        r"C:\SteamLibrary",
        r"D:\Steam",
        r"D:\SteamLibrary",
        r"E:\Steam",
        r"E:\SteamLibrary",
        r"F:\Steam",
        r"F:\SteamLibrary",
        r"G:\Steam",
        r"G:\SteamLibrary",
    ];
    for root in default_steam_roots {
        let p = PathBuf::from(root);
        if p.is_dir() {
            let vdf = p.join("steamapps").join("libraryfolders.vdf");
            if vdf.is_file() {
                for lib in parse_steam_library_folders(&vdf) {
                    push_unique(lib, &mut steam_roots);
                }
            }
            push_unique(p, &mut steam_roots);
        }
    }

    let mut we_dir = explicit_we_dir;
    let mut workshop_dirs = Vec::new();

    for lib in &steam_roots {
        let candidate_we = lib.join("steamapps").join("common").join("wallpaper_engine");
        if we_dir.is_none() && candidate_we.is_dir() {
            we_dir = Some(candidate_we);
        }
        let candidate_ws = lib
            .join("steamapps")
            .join("workshop")
            .join("content")
            .join("431960");
        if candidate_ws.is_dir()
            && !workshop_dirs.iter().any(|x: &PathBuf| {
                x.to_string_lossy()
                    .eq_ignore_ascii_case(&candidate_ws.to_string_lossy())
            })
        {
            workshop_dirs.push(candidate_ws);
        }
    }

    let exe_path = we_dir.as_ref().and_then(|d| {
        let x64 = d.join("wallpaper64.exe");
        if x64.is_file() {
            Some(x64)
        } else {
            let x32 = d.join("wallpaper32.exe");
            if x32.is_file() {
                Some(x32)
            } else {
                None
            }
        }
    });

    let mut project_dirs = Vec::new();
    if let Some(ref d) = we_dir {
        let my_p = d.join("projects").join("myprojects");
        if my_p.is_dir() {
            project_dirs.push(("my", my_p));
        }
        let def_p = d.join("projects").join("defaultprojects");
        if def_p.is_dir() {
            project_dirs.push(("default", def_p));
        }
    }

    WeEnvironment {
        we_dir,
        exe_path,
        workshop_dirs,
        project_dirs,
        ffmpeg_path: find_ffmpeg(),
    }
}

pub fn detect_built_in_clock(project_val: &Value, title: &str, tags: &[String]) -> bool {
    const TITLE_KEYWORDS: &[&str] = &[
        "clock",
        "digital clock",
        "analog clock",
        "time & date",
        "time and date",
        "watch face",
        "24h",
        "12h",
        "đồng hồ",
    ];
    const PROP_KEYWORDS: &[&str] = &[
        "clock",
        "showtime",
        "show_time",
        "showclock",
        "show_clock",
        "use24h",
        "use_24h",
        "clockformat",
        "clock_format",
        "timeformat",
        "time_format",
        "dateformat",
        "date_format",
        "24hour",
        "12hour",
        "24_hour",
        "12_hour",
        "đồng hồ",
    ];
    let has_any = |s: &str, list: &[&str]| {
        let low = s.to_lowercase();
        list.iter().any(|k| low.contains(k))
    };
    if has_any(title, TITLE_KEYWORDS) {
        return true;
    }
    if tags.iter().any(|t| {
        let low = t.to_lowercase();
        low == "clock" || low == "time" || low == "calendar" || has_any(&low, TITLE_KEYWORDS)
    }) {
        return true;
    }
    if let Some(props) = project_val
        .get("general")
        .and_then(|g| g.get("properties"))
        .and_then(Value::as_object)
    {
        for (k, v) in props {
            let kl = k.to_lowercase();
            if has_any(&kl, PROP_KEYWORDS) {
                return true;
            }
            if let Some(txt) = v.get("text").and_then(Value::as_str) {
                let tl = txt.to_lowercase();
                if has_any(&tl, TITLE_KEYWORDS)
                    || tl.contains("24h")
                    || tl.contains("12h")
                    || tl.contains("24-hour")
                    || tl.contains("12-hour")
                {
                    return true;
                }
            }
        }
    }
    false
}

fn encode_rel_url_path(rel: &str) -> String {
    const HEX: &[u8; 16] = b"0123456789ABCDEF";
    rel.split('/')
        .map(|seg| {
            let mut out = String::with_capacity(seg.len());
            for &b in seg.as_bytes() {
                let safe = b.is_ascii_alphanumeric()
                    || matches!(b, b'-' | b'_' | b'.' | b'~');
                if safe {
                    out.push(b as char);
                } else {
                    out.push('%');
                    out.push(HEX[(b >> 4) as usize] as char);
                    out.push(HEX[(b & 0x0f) as usize] as char);
                }
            }
            out
        })
        .collect::<Vec<_>>()
        .join("/")
}

fn infer_we_kind(raw_type: &str, file: &str) -> String {
    let t = raw_type.trim().to_ascii_lowercase();
    if matches!(t.as_str(), "scene" | "video" | "web" | "application") {
        return t;
    }
    let lower = file.trim().to_ascii_lowercase();
    if lower.ends_with(".mp4")
        || lower.ends_with(".webm")
        || lower.ends_with(".mov")
        || lower.ends_with(".mkv")
        || lower.ends_with(".m4v")
    {
        return "video".into();
    }
    if lower.ends_with(".html") || lower.ends_with(".htm") {
        return "web".into();
    }
    if lower.ends_with(".json") || lower.ends_with(".pkg") {
        return "scene".into();
    }
    "unknown".into()
}

fn find_converted_url(user_media_dir: &Path, id: &str) -> Option<String> {
    let prefix_v2 = format!("we_{id}__");
    let prefix_v1 = format!("we_{id}_");
    let entries = fs::read_dir(user_media_dir).ok()?;
    let mut best: Option<(u128, String)> = None;
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        let matched = name.starts_with(&prefix_v2) || name.starts_with(&prefix_v1);
        if !matched {
            continue;
        }
        let lower = name.to_ascii_lowercase();
        if !(lower.ends_with(".mp4") || lower.ends_with(".webm")) {
            continue;
        }
        let Ok(meta) = entry.metadata() else { continue };
        if !meta.is_file() || meta.len() < 1024 {
            continue;
        }
        let mtime = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_millis())
            .unwrap_or(0);
        if best.as_ref().map_or(true, |(bm, _)| mtime > *bm) {
            best = Some((mtime, format!("user_media/{name}")));
        }
    }
    best.map(|(_, url)| url)
}

fn scan_dir_items(
    parent: &Path,
    source: &'static str,
    user_media_dir: &Path,
    out: &mut Vec<WeItem>,
) {
    let Ok(entries) = fs::read_dir(parent) else {
        return;
    };
    for entry in entries.flatten() {
        let dir = entry.path();
        if !dir.is_dir() {
            continue;
        }
        let pj = dir.join("project.json");
        if !pj.is_file() {
            continue;
        }
        let Ok(raw) = fs::read_to_string(&pj) else {
            continue;
        };
        let Ok(val) = serde_json::from_str::<Value>(raw.trim_start_matches('\u{FEFF}')) else {
            continue;
        };
        let folder_name = entry.file_name().to_string_lossy().into_owned();
        let safe_folder: String = folder_name
            .chars()
            .map(|c| {
                if c.is_ascii_alphanumeric() || matches!(c, '-' | '_') {
                    c
                } else {
                    '_'
                }
            })
            .collect();
        let id = format!("{source}_{safe_folder}");
        let title = val
            .get("title")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| folder_name.clone());
        let mut file = val
            .get("file")
            .and_then(Value::as_str)
            .unwrap_or("")
            .trim()
            .replace('\\', "/");
        while let Some(stripped) = file.strip_prefix("./") {
            file = stripped.to_string();
        }
        let raw_type = val.get("type").and_then(Value::as_str).unwrap_or("");
        let kind = infer_we_kind(raw_type, &file);
        if kind == "unknown" || kind == "application" {
            continue;
        }
        let mut preview = val
            .get("preview")
            .and_then(Value::as_str)
            .unwrap_or("")
            .trim()
            .replace('\\', "/");
        while let Some(stripped) = preview.strip_prefix("./") {
            preview = stripped.to_string();
        }
        let tags = val
            .get("tags")
            .and_then(Value::as_array)
            .map(|arr| {
                arr.iter()
                    .filter_map(Value::as_str)
                    .map(|s| s.to_string())
                    .collect::<Vec<_>>()
            })
            .unwrap_or_default();
        let has_built_in_clock = detect_built_in_clock(&val, &title, &tags);
        let converted_url = if kind == "scene" {
            find_converted_url(user_media_dir, &id)
        } else {
            None
        };

        out.push(WeItem {
            id,
            source,
            dir,
            title,
            kind,
            file,
            preview,
            tags,
            has_built_in_clock,
            converted_url,
        });
    }
}

pub fn scan_we_items_cached(paths: &AppPaths, force_refresh: bool) -> (WeEnvironment, Vec<WeItem>) {
    let env_we_dir = std::env::var("AGY_WE_DIR").ok();
    let cache = WE_SCAN_CACHE.get_or_init(|| Mutex::new(None));
    if !force_refresh {
        let guard = cache.lock().unwrap_or_else(|e| e.into_inner());
        if let Some((ts, cached_root, cached_env_dir, env, items)) = guard.as_ref() {
            if ts.elapsed() < WE_CACHE_TTL
                && *cached_root == paths.root
                && *cached_env_dir == env_we_dir
            {
                return (env.clone(), items.clone());
            }
        }
    }
    let (env, items) = scan_we_items(paths);
    {
        let mut guard = cache.lock().unwrap_or_else(|e| e.into_inner());
        *guard = Some((
            Instant::now(),
            paths.root.clone(),
            env_we_dir,
            env.clone(),
            items.clone(),
        ));
    }
    (env, items)
}

pub fn scan_we_items(paths: &AppPaths) -> (WeEnvironment, Vec<WeItem>) {
    let env = discover_we_env(paths);
    let mut items = Vec::new();
    for ws in &env.workshop_dirs {
        scan_dir_items(ws, "workshop", &paths.user_media_dir, &mut items);
    }
    for (src, dir) in &env.project_dirs {
        scan_dir_items(dir, src, &paths.user_media_dir, &mut items);
    }
    items.sort_by(|a, b| {
        let rank = |s: &str| match s {
            "workshop" => 0,
            "my" => 1,
            _ => 2,
        };
        rank(a.source)
            .cmp(&rank(b.source))
            .then_with(|| a.title.to_ascii_lowercase().cmp(&b.title.to_ascii_lowercase()))
    });
    (env, items)
}

pub fn build_we_list_json_opts(paths: &AppPaths, force_refresh: bool) -> Value {
    let (env, items) = scan_we_items_cached(paths, force_refresh);
    let json_items: Vec<Value> = items
        .iter()
        .map(|it| {
            let direct_url = if it.kind == "video" || it.kind == "web" {
                if !it.file.is_empty() {
                    Some(format!("we/file/{}/{}", it.id, encode_rel_url_path(&it.file)))
                } else {
                    None
                }
            } else {
                None
            };
            json!({
                "id": it.id,
                "source": it.source,
                "title": it.title,
                "kind": it.kind,
                "file": it.file,
                "previewUrl": if it.preview.is_empty() { Value::Null } else { Value::String(format!("we/preview/{}", it.id)) },
                "directUrl": direct_url,
                "convertedUrl": it.converted_url,
                "hasBuiltInClock": it.has_built_in_clock,
                "tags": it.tags,
            })
        })
        .collect();

    json!({
        "ok": true,
        "installed": env.we_dir.is_some(),
        "exeFound": env.exe_path.is_some(),
        "ffmpegFound": env.ffmpeg_path.is_some(),
        "count": json_items.len(),
        "items": json_items,
    })
}

pub fn build_we_list_json(paths: &AppPaths) -> Value {
    build_we_list_json_opts(paths, false)
}

pub fn find_we_item(paths: &AppPaths, id: &str) -> Option<(WeEnvironment, WeItem)> {
    let (env, items) = scan_we_items_cached(paths, false);
    items.into_iter().find(|it| it.id == id).map(|it| (env, it))
}

fn safe_join_inside(base: &Path, rel: &str) -> Option<PathBuf> {
    if rel.is_empty() || rel.contains('\0') {
        return None;
    }
    let rel_path = Path::new(rel);
    for comp in rel_path.components() {
        match comp {
            Component::Normal(_) => {}
            _ => return None,
        }
    }
    let base_canon = fs::canonicalize(base).ok()?;
    let target_canon = fs::canonicalize(base.join(rel_path)).ok()?;
    if target_canon.starts_with(&base_canon) && target_canon.is_file() {
        Some(target_canon)
    } else {
        None
    }
}

pub fn resolve_we_preview(paths: &AppPaths, id: &str) -> Option<PathBuf> {
    let (_, item) = find_we_item(paths, id)?;
    if !item.preview.is_empty() {
        if let Some(p) = safe_join_inside(&item.dir, &item.preview) {
            return Some(p);
        }
    }
    for fallback in ["preview.jpg", "preview.png", "preview.gif", "preview.webp"] {
        if let Some(p) = safe_join_inside(&item.dir, fallback) {
            return Some(p);
        }
    }
    None
}

pub fn resolve_we_file(paths: &AppPaths, id: &str, rel: &str) -> Option<PathBuf> {
    let (_, item) = find_we_item(paths, id)?;
    if item.kind != "video" && item.kind != "web" {
        return None;
    }
    safe_join_inside(&item.dir, rel)
}

fn slugify(s: &str) -> String {
    let mut out = String::new();
    let mut prev_us = false;
    for c in s.chars() {
        if c.is_ascii_alphanumeric() {
            out.push(c.to_ascii_lowercase());
            prev_us = false;
        } else if !prev_us && !out.is_empty() {
            out.push('_');
            prev_us = true;
        }
        if out.len() >= 36 {
            break;
        }
    }
    let trimmed = out.trim_matches('_').to_string();
    if trimmed.is_empty() {
        "scene".into()
    } else {
        trimmed
    }
}

/// Builds a Wallpaper Engine `applyProperties` JSON object that disables any built-in
/// hardcoded clock/time/date boolean properties so captured Scene loops never freeze an old timestamp.
pub fn build_clock_hide_properties_json(project_val: &Value) -> Option<String> {
    let props = project_val
        .get("general")
        .and_then(|g| g.get("properties"))
        .and_then(Value::as_object)?;
    let mut out = serde_json::Map::new();
    for (k, v) in props {
        let ptype = v
            .get("type")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_ascii_lowercase();
        if ptype != "bool" {
            continue;
        }
        let kl = k.to_lowercase();
        let tl = v
            .get("text")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_lowercase();
        // Skip format-only toggles (e.g. 24h vs 12h) that don't hide the clock itself
        let is_format_only = (kl.contains("24h") || kl.contains("12h") || tl == "24hr" || tl == "24h" || tl == "12h")
            && !kl.contains("show");
        if is_format_only {
            continue;
        }
        let is_clock_vis = kl == "time"
            || kl == "clock"
            || kl == "date"
            || kl.contains("clock")
            || kl.contains("showtime")
            || kl.contains("show_time")
            || kl.contains("showdate")
            || kl.contains("show_date")
            || kl.contains("righttime")
            || kl.contains("lefttime")
            || kl.contains("centertime")
            || kl.contains("toptime")
            || kl.contains("bottomtime")
            || tl.contains("clock")
            || tl == "time"
            || tl == "date"
            || tl.contains("right time")
            || tl.contains("left time")
            || tl.contains("center time")
            || tl.contains("show time")
            || tl.contains("show date");
        if is_clock_vis {
            out.insert(k.clone(), Value::Bool(false));
        }
    }
    if out.is_empty() {
        None
    } else {
        serde_json::to_string(&Value::Object(out)).ok()
    }
}

/// Downsamples a top-down BGRA frame into a 32x18 luma fingerprint (576 bytes)
/// for ultra-fast, zero-allocation-per-pixel loop boundary detection.
pub fn downsample_bgra_luma_32x18(bgra: &[u8], width: u32, height: u32) -> Vec<u8> {
    const GW: usize = 32;
    const GH: usize = 18;
    let mut out = vec![0u8; GW * GH];
    if width == 0 || height == 0 || bgra.len() < (width as usize) * (height as usize) * 4 {
        return out;
    }
    let w = width as usize;
    let h = height as usize;
    for gy in 0..GH {
        let sy = (gy * h + h / 2) / GH;
        let row = sy.min(h - 1) * w;
        for gx in 0..GW {
            let sx = (gx * w + w / 2) / GW;
            let idx = (row + sx.min(w - 1)) * 4;
            let b = bgra[idx] as u32;
            let g = bgra[idx + 1] as u32;
            let r = bgra[idx + 2] as u32;
            out[gy * GW + gx] = ((r * 77 + g * 150 + b * 29) >> 8) as u8;
        }
    }
    out
}

/// Computes Mean Absolute Difference (0.0..=255.0) between two equal-length luma fingerprints.
pub fn luma_mad(a: &[u8], b: &[u8]) -> f32 {
    if a.is_empty() || a.len() != b.len() {
        return 255.0;
    }
    let sum: u64 = a
        .iter()
        .zip(b.iter())
        .map(|(&x, &y)| x.abs_diff(y) as u64)
        .sum();
    (sum as f32) / (a.len() as f32)
}

/// Probes media file duration in seconds using `ffprobe` if available on PATH.
pub fn probe_media_duration_secs(file_path: &Path) -> Option<f64> {
    let mut cmd = Command::new("ffprobe");
    cmd.args([
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
    ])
    .arg(file_path)
    .stdin(Stdio::null())
    .stdout(Stdio::piped())
    .stderr(Stdio::null());
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);
    let out = cmd.output().ok()?;
    if !out.status.success() {
        return None;
    }
    let txt = String::from_utf8_lossy(&out.stdout).trim().to_string();
    txt.parse::<f64>().ok().filter(|d| d.is_finite() && *d > 0.5)
}

/// Probes a Wallpaper Engine item's directory for embedded video/audio duration hints.
pub fn probe_we_item_duration(paths: &AppPaths, id: &str) -> Value {
    let Some((_, item)) = find_we_item(paths, id) else {
        return json!({ "ok": false, "error": "Item not found" });
    };
    let mut detected_sec: Option<f64> = None;
    let mut source_kind = "auto_frame_match";

    if !item.file.is_empty() {
        let p = item.dir.join(&item.file);
        let lower = item.file.to_ascii_lowercase();
        if (lower.ends_with(".mp4") || lower.ends_with(".webm") || lower.ends_with(".mov") || lower.ends_with(".mkv"))
            && p.is_file()
        {
            if let Some(d) = probe_media_duration_secs(&p) {
                detected_sec = Some(d);
                source_kind = "video_metadata";
            }
        }
    }

    if detected_sec.is_none() {
        // Scan top-level or sounds/ folder for audio/video loop hints
        let scan_dirs = [item.dir.clone(), item.dir.join("sounds"), item.dir.join("audio")];
        for sd in scan_dirs {
            if let Ok(entries) = fs::read_dir(&sd) {
                for e in entries.flatten() {
                    let p = e.path();
                    if !p.is_file() {
                        continue;
                    }
                    let ext = p
                        .extension()
                        .and_then(|s| s.to_str())
                        .map(|s| s.to_ascii_lowercase())
                        .unwrap_or_default();
                    if matches!(ext.as_str(), "mp4" | "webm" | "mp3" | "ogg" | "wav") {
                        if let Some(d) = probe_media_duration_secs(&p) {
                            if d >= 4.0 && d <= 300.0 {
                                detected_sec = Some(d);
                                source_kind = "embedded_media";
                                break;
                            }
                        }
                    }
                }
            }
            if detected_sec.is_some() {
                break;
            }
        }
    }

    json!({
        "ok": true,
        "id": item.id,
        "kind": item.kind,
        "detectedSec": detected_sec.map(|d| d.round() as u32),
        "source": source_kind,
    })
}

pub fn resolve_quality_preset(quality: &str, width: Option<u32>, height: Option<u32>, fps: Option<u32>) -> (u32, u32, u32, u32) {
    let (def_w, def_h, def_fps, crf) = match quality.trim().to_ascii_lowercase().as_str() {
        "eco" => (1280, 720, 24, 24),
        "hd" => (1920, 1080, 30, 20),
        _ => (1280, 720, 30, 21),
    };
    let w = (width.unwrap_or(def_w).clamp(640, 1920) / 2) * 2;
    let h = (height.unwrap_or(def_h).clamp(360, 1080) / 2) * 2;
    let f = fps.unwrap_or(def_fps).clamp(15, 60);
    (w, h, f, crf)
}

pub fn start_scene_convert(
    paths: Arc<AppPaths>,
    id: String,
    duration_sec: u32,
    quality: String,
    hide_clock: bool,
    width: Option<u32>,
    height: Option<u32>,
    fps: Option<u32>,
) -> std::result::Result<Value, (String, String)> {
    // duration_sec == 0 enables Smart Auto Loop Detection (4s..=30s visual cycle match)
    let auto_loop = duration_sec == 0;
    let duration_sec = if auto_loop { 25 } else { duration_sec.clamp(4, 300) };
    let (width, height, fps, crf) = resolve_quality_preset(&quality, width, height, fps);

    let Some((env, item)) = find_we_item(&paths, &id) else {
        return Err(("404 Not Found".into(), format!("Wallpaper Engine item not found: {id}")));
    };
    if item.kind != "scene" {
        return Err((
            "400 Bad Request".into(),
            format!("Item '{}' is type '{}', only 'scene' requires loop capture.", item.title, item.kind),
        ));
    }
    let Some(exe_path) = env.exe_path else {
        return Err((
            "400 Bad Request".into(),
            "wallpaper64.exe / wallpaper32.exe not found.".into(),
        ));
    };
    if env.ffmpeg_path.is_none() {
        return Err((
            "400 Bad Request".into(),
            "ffmpeg not found on PATH.".into(),
        ));
    }

    {
        let mut st = convert_state().lock().unwrap_or_else(|e| e.into_inner());
        if st.running {
            return Err((
                "409 Conflict".into(),
                format!("Already converting '{}'", st.title),
            ));
        }
        CONVERT_CANCEL.store(false, Ordering::SeqCst);
        *st = ConvertStatus {
            running: true,
            id: item.id.clone(),
            title: item.title.clone(),
            stage: "opening".into(),
            progress: 5,
            url: String::new(),
            error: String::new(),
        };
    }

    let title_clone = item.title.clone();
    let id_clone = item.id.clone();

    let spawn_res = thread::Builder::new()
        .name("agy-we-convert".into())
        .spawn(move || {
            let res = run_scene_capture(
                &paths,
                &exe_path,
                &item,
                duration_sec,
                auto_loop,
                width,
                height,
                fps,
                crf,
                hide_clock,
            );
            invalidate_we_cache();
            crate::sys::trim_working_set();
            let mut st = convert_state().lock().unwrap_or_else(|e| e.into_inner());
            st.running = false;
            match res {
                Ok(url) => {
                    st.stage = "done".into();
                    st.progress = 100;
                    st.url = url;
                    st.error.clear();
                }
                Err(e) => {
                    st.stage = if CONVERT_CANCEL.load(Ordering::SeqCst) {
                        "cancelled".into()
                    } else {
                        "error".into()
                    };
                    st.error = e.to_string();
                }
            }
        });

    if let Err(e) = spawn_res {
        let mut st = convert_state().lock().unwrap_or_else(|e| e.into_inner());
        st.running = false;
        st.stage = "error".into();
        st.error = e.to_string();
        return Err(("500 Internal Server Error".into(), e.to_string()));
    }

    Ok(json!({
        "ok": true,
        "started": true,
        "id": id_clone,
        "title": title_clone,
        "durationSec": duration_sec,
        "width": width,
        "height": height,
        "fps": fps,
    }))
}

#[cfg(windows)]
mod win_capture {
    use std::ffi::c_void;
    use std::ptr;

    pub type HWND = *mut c_void;
    pub type HDC = *mut c_void;
    pub type HBITMAP = *mut c_void;
    pub type HGDIOBJ = *mut c_void;

    pub const PW_RENDERFULLCONTENT: u32 = 0x0000_0002;
    pub const WM_CLOSE: u32 = 0x0010;
    pub const BI_RGB: u32 = 0;
    pub const DIB_RGB_COLORS: u32 = 0;
    pub const SWP_NOSIZE: u32 = 0x0001;
    pub const SWP_NOMOVE: u32 = 0x0002;
    pub const SWP_NOACTIVATE: u32 = 0x0010;
    pub const HWND_BOTTOM: HWND = 1isize as HWND;

    #[repr(C)]
    pub struct BITMAPINFOHEADER {
        pub bi_size: u32,
        pub bi_width: i32,
        pub bi_height: i32,
        pub bi_planes: u16,
        pub bi_bit_count: u16,
        pub bi_compression: u32,
        pub bi_size_image: u32,
        pub bi_x_pels_per_meter: i32,
        pub bi_y_pels_per_meter: i32,
        pub bi_clr_used: u32,
        pub bi_clr_important: u32,
    }

    #[repr(C)]
    pub struct BITMAPINFO {
        pub bmi_header: BITMAPINFOHEADER,
        pub bmi_colors: [u32; 1],
    }

    #[link(name = "user32")]
    extern "system" {
        pub fn FindWindowW(lp_class_name: *const u16, lp_window_name: *const u16) -> HWND;
        pub fn PrintWindow(hwnd: HWND, hdc_blt: HDC, n_flags: u32) -> i32;
        pub fn PostMessageW(hwnd: HWND, msg: u32, wparam: usize, lparam: isize) -> i32;
        pub fn SetWindowPos(
            hwnd: HWND,
            hwnd_insert_after: HWND,
            x: i32,
            y: i32,
            cx: i32,
            cy: i32,
            u_flags: u32,
        ) -> i32;
        pub fn GetDC(hwnd: HWND) -> HDC;
        pub fn ReleaseDC(hwnd: HWND, hdc: HDC) -> i32;
    }

    #[link(name = "gdi32")]
    extern "system" {
        pub fn CreateCompatibleDC(hdc: HDC) -> HDC;
        pub fn DeleteDC(hdc: HDC) -> i32;
        pub fn CreateDIBSection(
            hdc: HDC,
            pbmi: *const BITMAPINFO,
            usage: u32,
            ppv_bits: *mut *mut c_void,
            h_section: *mut c_void,
            offset: u32,
        ) -> HBITMAP;
        pub fn SelectObject(hdc: HDC, h: HGDIOBJ) -> HGDIOBJ;
        pub fn DeleteObject(ho: HGDIOBJ) -> i32;
    }

    pub fn to_wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    pub struct DibCapture {
        mem_dc: HDC,
        bmp: HBITMAP,
        old_obj: HGDIOBJ,
        bits: *mut u8,
        byte_len: usize,
    }

    impl DibCapture {
        pub fn new(width: u32, height: u32) -> Result<Self, String> {
            unsafe {
                let screen_dc = GetDC(ptr::null_mut());
                if screen_dc.is_null() {
                    return Err("GetDC failed".into());
                }
                let mem_dc = CreateCompatibleDC(screen_dc);
                ReleaseDC(ptr::null_mut(), screen_dc);
                if mem_dc.is_null() {
                    return Err("CreateCompatibleDC failed".into());
                }
                let bmi = BITMAPINFO {
                    bmi_header: BITMAPINFOHEADER {
                        bi_size: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                        bi_width: width as i32,
                        bi_height: -(height as i32), // top-down BGRA
                        bi_planes: 1,
                        bi_bit_count: 32,
                        bi_compression: BI_RGB,
                        bi_size_image: 0,
                        bi_x_pels_per_meter: 0,
                        bi_y_pels_per_meter: 0,
                        bi_clr_used: 0,
                        bi_clr_important: 0,
                    },
                    bmi_colors: [0],
                };
                let mut bits: *mut c_void = ptr::null_mut();
                let bmp = CreateDIBSection(
                    mem_dc,
                    &bmi,
                    DIB_RGB_COLORS,
                    &mut bits,
                    ptr::null_mut(),
                    0,
                );
                if bmp.is_null() || bits.is_null() {
                    if !bmp.is_null() {
                        DeleteObject(bmp);
                    }
                    DeleteDC(mem_dc);
                    return Err("CreateDIBSection failed".into());
                }
                let old_obj = SelectObject(mem_dc, bmp);
                Ok(Self {
                    mem_dc,
                    bmp,
                    old_obj,
                    bits: bits as *mut u8,
                    byte_len: (width as usize) * (height as usize) * 4,
                })
            }
        }

        pub fn capture_window(&mut self, hwnd: HWND) -> Option<&[u8]> {
            unsafe {
                let ok = PrintWindow(hwnd, self.mem_dc, PW_RENDERFULLCONTENT);
                if ok == 0 {
                    return None;
                }
                Some(std::slice::from_raw_parts(self.bits, self.byte_len))
            }
        }
    }

    impl Drop for DibCapture {
        fn drop(&mut self) {
            unsafe {
                if !self.mem_dc.is_null() {
                    if !self.old_obj.is_null() {
                        SelectObject(self.mem_dc, self.old_obj);
                    }
                    if !self.bmp.is_null() {
                        DeleteObject(self.bmp);
                    }
                    DeleteDC(self.mem_dc);
                }
            }
        }
    }
}

#[cfg(windows)]
struct WeWindowGuard {
    exe_path: PathBuf,
    win_title: String,
    hwnd: win_capture::HWND,
}

#[cfg(windows)]
impl Drop for WeWindowGuard {
    fn drop(&mut self) {
        let mut hwnd = self.hwnd;
        if hwnd.is_null() {
            let cls_w = win_capture::to_wide("WPEOverlappedWallpaper");
            let title_w = win_capture::to_wide(&self.win_title);
            hwnd = unsafe { win_capture::FindWindowW(cls_w.as_ptr(), title_w.as_ptr()) };
        }
        if !hwnd.is_null() {
            unsafe {
                win_capture::PostMessageW(hwnd, win_capture::WM_CLOSE, 0, 0);
            }
        }
        let mut close_cmd = Command::new(&self.exe_path);
        close_cmd
            .args(["-control", "closeWallpaper", "-location", &self.win_title])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .creation_flags(CREATE_NO_WINDOW);
        let _ = close_cmd.status();
    }
}

#[cfg(windows)]
fn run_scene_capture(
    paths: &AppPaths,
    exe_path: &Path,
    item: &WeItem,
    duration_sec: u32,
    auto_loop: bool,
    width: u32,
    height: u32,
    fps: u32,
    crf: u32,
    hide_clock: bool,
) -> Result<String> {
    let win_title = format!("AGY_WE_CAP_{}", item.id);
    let project_json = item.dir.join("project.json");

    let mut open_cmd = Command::new(exe_path);
    open_cmd
        .args([
            "-control",
            "openWallpaper",
            "-file",
            &project_json.to_string_lossy(),
            "-playInWindow",
            &win_title,
            "-width",
            &width.to_string(),
            "-height",
            &height.to_string(),
            "-borderless",
        ])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .creation_flags(CREATE_NO_WINDOW);
    open_cmd.spawn()?;

    let mut guard = WeWindowGuard {
        exe_path: exe_path.to_path_buf(),
        win_title: win_title.clone(),
        hwnd: std::ptr::null_mut(),
    };

    let cls_w = win_capture::to_wide("WPEOverlappedWallpaper");
    let title_w = win_capture::to_wide(&win_title);
    let wait_start = Instant::now();
    while wait_start.elapsed() < Duration::from_secs(10) {
        if CONVERT_CANCEL.load(Ordering::SeqCst) {
            return Err("Cancelled by user".into());
        }
        let hwnd = unsafe { win_capture::FindWindowW(cls_w.as_ptr(), title_w.as_ptr()) };
        if !hwnd.is_null() {
            guard.hwnd = hwnd;
            break;
        }
        thread::sleep(Duration::from_millis(150));
    }
    if guard.hwnd.is_null() {
        return Err("Timed out waiting for Wallpaper Engine preview window (is Wallpaper Engine running?)".into());
    }

    // Push behind Antigravity without stealing focus
    unsafe {
        win_capture::SetWindowPos(
            guard.hwnd,
            win_capture::HWND_BOTTOM,
            0,
            0,
            0,
            0,
            win_capture::SWP_NOMOVE | win_capture::SWP_NOSIZE | win_capture::SWP_NOACTIVATE,
        );
    }

    // Automatically hide hardcoded built-in clock/date properties before recording so loops stay clean
    if hide_clock {
        if let Ok(raw_pj) = fs::read_to_string(&project_json) {
            if let Ok(pj_val) = serde_json::from_str::<Value>(raw_pj.trim_start_matches('\u{FEFF}')) {
                if let Some(props_json) = build_clock_hide_properties_json(&pj_val) {
                    let raw_prop_arg = format!("RAW~{props_json}~END");
                    let mut prop_cmd = Command::new(exe_path);
                    prop_cmd
                        .args([
                            "-control",
                            "applyProperties",
                            "-properties",
                            &raw_prop_arg,
                            "-location",
                            &win_title,
                        ])
                        .stdin(Stdio::null())
                        .stdout(Stdio::null())
                        .stderr(Stdio::null())
                        .creation_flags(CREATE_NO_WINDOW);
                    let _ = prop_cmd.status();
                }
            }
        }
    }

    // Give shaders/textures ~1.2s to warm up
    for _ in 0..12 {
        if CONVERT_CANCEL.load(Ordering::SeqCst) {
            return Err("Cancelled by user".into());
        }
        thread::sleep(Duration::from_millis(100));
    }

    {
        let mut st = convert_state().lock().unwrap_or_else(|e| e.into_inner());
        st.stage = "recording".into();
        st.progress = 10;
    }

    fs::create_dir_all(&paths.user_media_dir)?;
    let slug = slugify(&item.title);
    let final_name = format!("we_{}__{}.mp4", item.id, slug);
    let final_path = paths.user_media_dir.join(&final_name);
    let tmp_path = paths.user_media_dir.join(format!(".{final_name}.tmp.mp4"));

    let mut dib = win_capture::DibCapture::new(width, height)?;

    let size_arg = format!("{width}x{height}");
    let fps_arg = fps.to_string();
    let crf_arg = crf.to_string();
    let mut ffmpeg = Command::new("ffmpeg")
        .args([
            "-y",
            "-loglevel",
            "error",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "bgra",
            "-s",
            &size_arg,
            "-r",
            &fps_arg,
            "-i",
            "pipe:0",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            &crf_arg,
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            &tmp_path.to_string_lossy(),
        ])
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()?;

    let mut stdin = ffmpeg.stdin.take().ok_or("Failed to open ffmpeg stdin")?;
    let stderr_handle = ffmpeg.stderr.take().map(|mut err_pipe| {
        thread::spawn(move || {
            let mut buf = Vec::new();
            let _ = std::io::Read::read_to_end(&mut err_pipe, &mut buf);
            String::from_utf8_lossy(&buf).trim().to_string()
        })
    });
    let total_frames = duration_sec * fps;
    let min_auto_frames = 4 * fps;
    let frame_period = Duration::from_secs_f64(1.0 / (fps as f64));
    let capture_start = Instant::now();
    let mut ref_luma: Option<Vec<u8>> = None;
    let mut saw_motion = false;
    let mut loop_hits: u32 = 0;

    for i in 0..total_frames {
        if CONVERT_CANCEL.load(Ordering::SeqCst) {
            drop(stdin);
            let _ = ffmpeg.kill();
            let _ = ffmpeg.wait();
            if let Some(h) = stderr_handle { let _ = h.join(); }
            let _ = fs::remove_file(&tmp_path);
            return Err("Cancelled by user".into());
        }
        let Some(frame) = dib.capture_window(guard.hwnd) else {
            drop(stdin);
            let _ = ffmpeg.kill();
            let _ = ffmpeg.wait();
            if let Some(h) = stderr_handle { let _ = h.join(); }
            let _ = fs::remove_file(&tmp_path);
            return Err("PrintWindow failed while capturing Scene".into());
        };
        if auto_loop {
            if i == 0 {
                ref_luma = Some(downsample_bgra_luma_32x18(frame, width, height));
            } else if i % 3 == 0 {
                if let Some(ref r_luma) = ref_luma {
                    let cur_luma = downsample_bgra_luma_32x18(frame, width, height);
                    let mad = luma_mad(r_luma, &cur_luma);
                    if mad > 4.5 {
                        saw_motion = true;
                    }
                    if i >= min_auto_frames && saw_motion && mad <= 2.4 {
                        loop_hits += 1;
                        if loop_hits >= 2 {
                            // Natural loop boundary detected cleanly!
                            break;
                        }
                    } else {
                        loop_hits = 0;
                    }
                }
            }
        }
        if let Err(e) = stdin.write_all(frame) {
            drop(stdin);
            let _ = ffmpeg.kill();
            let _ = ffmpeg.wait();
            if let Some(h) = stderr_handle { let _ = h.join(); }
            let _ = fs::remove_file(&tmp_path);
            return Err(format!("ffmpeg pipe write failed: {e}").into());
        }
        if i % 5 == 0 || i + 1 == total_frames {
            let pct = 10 + (((i + 1) as f64 / total_frames as f64) * 80.0) as u8;
            let mut st = convert_state().lock().unwrap_or_else(|e| e.into_inner());
            st.progress = pct.min(90);
        }
        let target_time = frame_period.mul_f64((i + 1) as f64);
        let elapsed = capture_start.elapsed();
        if target_time > elapsed {
            thread::sleep(target_time - elapsed);
        }
    }

    drop(stdin);
    // Close preview window immediately while ffmpeg finishes moov atom
    drop(guard);

    {
        let mut st = convert_state().lock().unwrap_or_else(|e| e.into_inner());
        st.stage = "finalizing".into();
        st.progress = 93;
    }

    let status = ffmpeg.wait()?;
    let err_msg = stderr_handle
        .and_then(|h| h.join().ok())
        .unwrap_or_default();
    if !status.success() {
        let _ = fs::remove_file(&tmp_path);
        return Err(format!("ffmpeg exited with error: {err_msg}").into());
    }

    let meta = fs::metadata(&tmp_path)?;
    if meta.len() < 1024 {
        let _ = fs::remove_file(&tmp_path);
        return Err("Captured video is empty".into());
    }

    // Remove older conversions for the same WE item to avoid duplicates
    let prefix_v2 = format!("we_{}__", item.id);
    if let Ok(entries) = fs::read_dir(&paths.user_media_dir) {
        for entry in entries.flatten() {
            let n = entry.file_name().to_string_lossy().into_owned();
            if n.starts_with(&prefix_v2) && n != final_name {
                let _ = fs::remove_file(entry.path());
            }
        }
    }

    if fs::rename(&tmp_path, &final_path).is_err() {
        fs::copy(&tmp_path, &final_path)?;
        let _ = fs::remove_file(&tmp_path);
    }

    Ok(format!("user_media/{final_name}"))
}

#[cfg(not(windows))]
fn run_scene_capture(
    _paths: &AppPaths,
    _exe_path: &Path,
    _item: &WeItem,
    _duration_sec: u32,
    _auto_loop: bool,
    _width: u32,
    _height: u32,
    _fps: u32,
    _crf: u32,
    _hide_clock: bool,
) -> Result<String> {
    Err("Scene capture is only supported on Windows with Wallpaper Engine".into())
}
