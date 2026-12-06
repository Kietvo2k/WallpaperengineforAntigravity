use agy_theme::builder::compact_js;
use agy_theme::cdp::decode_chunked;
use agy_theme::config::{atomic_write, read_config, save_config_merge};
use agy_theme::md5::md5_hex;
use agy_theme::media::{Md5Cache, MediaServer};
use agy_theme::paths::AppPaths;
use agy_theme::we::{detect_built_in_clock, resolve_quality_preset};
use serde_json::{json, Map, Value};
use std::collections::HashMap;
use std::fs;
use std::io::{Read, Write};
use std::net::TcpStream;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

static TEST_SEQ: AtomicU64 = AtomicU64::new(1);

struct TempDirGuard {
    path: PathBuf,
}

impl TempDirGuard {
    fn new(prefix: &str) -> Self {
        let stamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos();
        let seq = TEST_SEQ.fetch_add(1, Ordering::Relaxed);
        let path = std::env::temp_dir().join(format!("{prefix}_{stamp}_{seq}"));
        fs::create_dir_all(&path).expect("create temp test dir");
        Self { path }
    }

    fn path(&self) -> &Path {
        &self.path
    }
}

impl Drop for TempDirGuard {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.path);
    }
}

fn http_raw(port: u16, req_bytes: &[u8]) -> (u16, String, Vec<u8>) {
    let mut stream = TcpStream::connect(("127.0.0.1", port)).expect("connect loopback HTTP");
    stream
        .set_read_timeout(Some(Duration::from_secs(5)))
        .expect("set read timeout");
    stream.write_all(req_bytes).expect("write HTTP request");

    let mut resp = Vec::new();
    stream.read_to_end(&mut resp).expect("read HTTP response");
    let hdr_end = resp
        .windows(4)
        .position(|w| w == b"\r\n\r\n")
        .expect("HTTP header terminator");
    let headers = String::from_utf8_lossy(&resp[..hdr_end]).into_owned();
    let status: u16 = headers
        .lines()
        .next()
        .and_then(|line| line.split_whitespace().nth(1))
        .and_then(|code| code.parse().ok())
        .expect("HTTP status code");
    (status, headers, resp[hdr_end + 4..].to_vec())
}

fn http_get(port: u16, path: &str, extra_headers: &str) -> (u16, String, Vec<u8>) {
    let req = format!(
        "GET {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\n{extra_headers}Connection: close\r\n\r\n"
    );
    http_raw(port, req.as_bytes())
}

fn http_post_json(port: u16, path: &str, body: &Value) -> (u16, String, Vec<u8>) {
    let bytes = serde_json::to_vec(body).expect("serialize JSON body");
    let req = [
        format!(
            "POST {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
            bytes.len()
        )
        .into_bytes(),
        bytes,
    ]
    .concat();
    http_raw(port, &req)
}

// ---------------------------------------------------------------------------
// we.rs unit tests
// ---------------------------------------------------------------------------

#[test]
fn we_detect_built_in_clock_titles_tags_properties_and_false_positives() {
    let empty = json!({});

    // Title matches (ASCII + Unicode Vietnamese)
    assert!(detect_built_in_clock(&empty, "Neon Digital Clock 4K", &[]));
    assert!(detect_built_in_clock(&empty, "Minimal 24H HUD", &[]));
    assert!(detect_built_in_clock(&empty, "Time & Date Rain", &[]));
    assert!(detect_built_in_clock(&empty, "Đồng Hồ Anime", &[]));
    assert!(detect_built_in_clock(&empty, "ĐỒNG HỒ TỐI GIẢN", &[]));

    // Tag matches
    assert!(detect_built_in_clock(&empty, "Night City", &["Anime".into(), "Clock".into()]));
    assert!(detect_built_in_clock(&empty, "Night City", &["Time".into()]));
    assert!(detect_built_in_clock(&empty, "Night City", &["Calendar".into()]));
    assert!(detect_built_in_clock(&empty, "Night City", &["Analog Clock".into()]));

    // general.properties key & text matches
    let prop_key = json!({
        "general": {
            "properties": {
                "clock_format": { "type": "combo", "text": "Format" }
            }
        }
    });
    assert!(detect_built_in_clock(&prop_key, "Abstract Waves", &[]));

    let prop_time = json!({
        "general": {
            "properties": {
                "show_time": { "type": "bool", "value": true }
            }
        }
    });
    assert!(detect_built_in_clock(&prop_time, "Abstract Waves", &[]));

    let prop_date = json!({
        "general": {
            "properties": {
                "date_format": { "type": "textinput", "value": "YYYY-MM-DD" }
            }
        }
    });
    assert!(detect_built_in_clock(&prop_date, "Abstract Waves", &[]));

    let prop_text = json!({
        "general": {
            "properties": {
                "opt1": { "type": "bool", "text": "Enable 12h display" }
            }
        }
    });
    assert!(detect_built_in_clock(&prop_text, "Abstract Waves", &[]));

    // False positives must return false
    let non_clock_props = json!({
        "general": {
            "properties": {
                "bloom": { "type": "slider", "text": "Bloom Intensity" },
                "playback_rate": { "type": "slider", "text": "Animation Speed" }
            }
        }
    });
    assert!(!detect_built_in_clock(
        &non_clock_props,
        "Furina Live Wallpaper 4K",
        &["Anime".into(), "Genshin".into(), "Audio Responsive".into()]
    ));
    assert!(!detect_built_in_clock(
        &empty,
        "Rainy Night in Tokyo",
        &["Cyberpunk".into(), "Relaxing".into()]
    ));
}

#[test]
fn we_resolve_quality_preset_presets_clamping_and_even_dimensions() {
    assert_eq!(resolve_quality_preset("eco", None, None, None), (1280, 720, 24, 24));
    assert_eq!(resolve_quality_preset("balanced", None, None, None), (1280, 720, 30, 21));
    assert_eq!(resolve_quality_preset("unknown", None, None, None), (1280, 720, 30, 21));
    assert_eq!(resolve_quality_preset(" HD ", None, None, None), (1920, 1080, 30, 20));

    // Clamping below minimum
    assert_eq!(
        resolve_quality_preset("eco", Some(100), Some(120), Some(1)),
        (640, 360, 15, 24)
    );
    // Clamping above maximum
    assert_eq!(
        resolve_quality_preset("hd", Some(3840), Some(2160), Some(144)),
        (1920, 1080, 60, 20)
    );
    // Odd dimensions rounded down to even (H.264 yuv420p requirement)
    assert_eq!(
        resolve_quality_preset("balanced", Some(1281), Some(721), Some(30)),
        (1280, 720, 30, 21)
    );
    assert_eq!(
        resolve_quality_preset("balanced", Some(641), Some(361), Some(25)),
        (640, 360, 25, 21)
    );
}

// ---------------------------------------------------------------------------
// we.rs + media.rs HTTP integration tests
// ---------------------------------------------------------------------------

#[test]
fn we_http_scan_list_preview_file_traversal_stats_reset_and_convert_errors() {
    let tmp = TempDirGuard::new("agy_core_we");
    let root = tmp.path();
    let user_media_dir = root.join("themes").join("user_media");
    fs::create_dir_all(&user_media_dir).unwrap();

    // Fake Wallpaper Engine installation under temp dir
    let we_dir = root.join("fake_we");
    let my_projects = we_dir.join("projects").join("myprojects");
    fs::create_dir_all(&my_projects).unwrap();
    fs::write(we_dir.join("secret_outside.txt"), b"OUTSIDE_SECRET").unwrap();

    // 1. Video wallpaper with spaces & '#' in filename, UTF-8 BOM in project.json, leading './' in preview
    let vid_dir = my_projects.join("vid_special");
    fs::create_dir_all(&vid_dir).unwrap();
    let vid_bytes = b"0123456789ABCDEF_VIDEO_SPECIAL";
    fs::write(vid_dir.join("my clip #1.mp4"), vid_bytes).unwrap();
    fs::write(vid_dir.join("preview.png"), b"\x89PNG_PREVIEW").unwrap();
    let vid_proj = format!(
        "\u{FEFF}{}",
        json!({
            "title": "Special Video #1",
            "type": "video",
            "file": "./my clip #1.mp4",
            "preview": "./preview.png",
            "tags": ["Anime"]
        })
    );
    fs::write(vid_dir.join("project.json"), vid_proj).unwrap();

    // 2. Web wallpaper with clock property and nested asset
    let web_dir = my_projects.join("web_clock");
    fs::create_dir_all(web_dir.join("js")).unwrap();
    fs::write(web_dir.join("index.html"), b"<!doctype html><h1>Clock</h1>").unwrap();
    fs::write(web_dir.join("js").join("app.js"), b"console.log('ok');").unwrap();
    fs::write(web_dir.join("preview.jpg"), b"\xFF\xD8\xFF_JPG_FALLBACK").unwrap();
    fs::write(
        web_dir.join("project.json"),
        json!({
            "title": "Minimal Web",
            "type": "web",
            "file": "index.html",
            "general": { "properties": { "show_time": { "type": "bool", "value": true } } }
        })
        .to_string(),
    )
    .unwrap();

    // 3. Scene wallpaper (must be blocked from /we/file/, and detects converted MP4)
    let scene_dir = my_projects.join("scene_pack");
    fs::create_dir_all(&scene_dir).unwrap();
    fs::write(scene_dir.join("scene.json"), b"{\"camera\":{}}").unwrap();
    fs::write(scene_dir.join("preview.jpg"), b"\xFF\xD8\xFF_SCENE_PREV").unwrap();
    fs::write(
        scene_dir.join("project.json"),
        json!({
            "title": "Cosmic Scene",
            "type": "scene",
            "file": "scene.json",
            "preview": "preview.jpg"
        })
        .to_string(),
    )
    .unwrap();
    // Seed a converted MP4 >= 1024 bytes in user_media for this scene
    fs::write(user_media_dir.join("we_my_scene_pack_cosmic.mp4"), vec![0xAAu8; 2048]).unwrap();

    // 4. Application wallpaper (should be ignored) and malformed project.json (should be ignored)
    let app_dir = my_projects.join("app_ignored");
    fs::create_dir_all(&app_dir).unwrap();
    fs::write(
        app_dir.join("project.json"),
        json!({ "title": "Exe App", "type": "application", "file": "app.exe" }).to_string(),
    )
    .unwrap();
    let bad_dir = my_projects.join("bad_json");
    fs::create_dir_all(&bad_dir).unwrap();
    fs::write(bad_dir.join("project.json"), b"{not valid json").unwrap();

    // Point config wePath to fake_we
    agy_theme::we::invalidate_we_cache();
    let paths = Arc::new(AppPaths::discover(Some(root)));
    let mut cfg = Map::new();
    cfg.insert("wePath".into(), json!(we_dir.to_string_lossy().to_string()));
    cfg.insert("themeName".into(), json!("Furina Live"));
    cfg.insert("weActiveId".into(), json!("my_vid_special"));
    cfg.insert("clockEnabled".into(), json!(true));
    save_config_merge(&paths.config_json, &cfg).unwrap();

    let cache: Md5Cache = Arc::new(Mutex::new(HashMap::new()));
    let mut srv = MediaServer::start(Arc::clone(&paths), cache, 0).unwrap();
    let port = srv.port();

    // GET /we/list
    let (st_list, _, body_list) = http_get(port, "/we/list", "");
    assert_eq!(st_list, 200);
    let j_list: Value = serde_json::from_slice(&body_list).unwrap();
    assert_eq!(j_list["ok"], true);
    assert_eq!(j_list["installed"], true);
    let items = j_list["items"].as_array().unwrap();

    let vid_item = items.iter().find(|it| it["id"] == "my_vid_special").expect("vid_special in list");
    assert_eq!(vid_item["kind"], "video");
    assert_eq!(vid_item["hasBuiltInClock"], false);
    assert_eq!(vid_item["directUrl"], "we/file/my_vid_special/my%20clip%20%231.mp4");
    assert_eq!(vid_item["previewUrl"], "we/preview/my_vid_special");

    let web_item = items.iter().find(|it| it["id"] == "my_web_clock").expect("web_clock in list");
    assert_eq!(web_item["kind"], "web");
    assert_eq!(web_item["hasBuiltInClock"], true);
    assert_eq!(web_item["directUrl"], "we/file/my_web_clock/index.html");

    let scene_item = items.iter().find(|it| it["id"] == "my_scene_pack").expect("scene_pack in list");
    assert_eq!(scene_item["kind"], "scene");
    assert!(scene_item["directUrl"].is_null());
    assert_eq!(scene_item["convertedUrl"], "user_media/we_my_scene_pack_cosmic.mp4");

    assert!(items.iter().all(|it| it["id"] != "my_app_ignored"));
    assert!(items.iter().all(|it| it["id"] != "my_bad_json"));

    // GET /we/preview/{id} (explicit preview & fallback preview.jpg)
    let (st_p1, hdr_p1, body_p1) = http_get(port, "/we/preview/my_vid_special", "");
    assert_eq!(st_p1, 200);
    assert!(hdr_p1.contains("image/png"));
    assert_eq!(body_p1, b"\x89PNG_PREVIEW");

    let (st_p2, hdr_p2, body_p2) = http_get(port, "/we/preview/my_web_clock", "");
    assert_eq!(st_p2, 200);
    assert!(hdr_p2.contains("image/jpeg"));
    assert_eq!(body_p2, b"\xFF\xD8\xFF_JPG_FALLBACK");

    // GET /we/file/{id}/{url_encoded_name} with spaces & '#' + Range 206
    let (st_f1, hdr_f1, body_f1) = http_get(port, "/we/file/my_vid_special/my%20clip%20%231.mp4", "");
    assert_eq!(st_f1, 200);
    assert!(hdr_f1.contains("video/mp4"));
    assert_eq!(body_f1, vid_bytes);

    let (st_f1_rng, hdr_f1_rng, body_f1_rng) = http_get(
        port,
        "/we/file/my_vid_special/my%20clip%20%231.mp4",
        "Range: bytes=0-9\r\n",
    );
    assert_eq!(st_f1_rng, 206);
    assert!(hdr_f1_rng.contains("Content-Range: bytes 0-9/30"));
    assert_eq!(body_f1_rng, b"0123456789");

    // Nested web file serving
    let (st_web, hdr_web, body_web) = http_get(port, "/we/file/my_web_clock/js/app.js", "");
    assert_eq!(st_web, 200);
    assert!(hdr_web.contains("application/javascript"));
    assert_eq!(body_web, b"console.log('ok');");

    // Traversal & security blocking on /we/file/
    for blocked in [
        "/we/file/my_vid_special/../../secret_outside.txt",
        "/we/file/my_vid_special/%2e%2e/%2e%2e/secret_outside.txt",
        "/we/file/my_vid_special/%2e%2e%2f%2e%2e%2fsecret_outside.txt",
        "/we/file/my_web_clock/index.html%00.png",
        "/we/file/my_scene_pack/scene.json",
        "/we/file/my_scene_pack/preview.jpg",
    ] {
        let (st, _, _) = http_get(port, blocked, "");
        assert_eq!(st, 404, "Expected 404 for blocked WE file path: {blocked}");
    }

    // GET /we/stats
    let (st_stats, _, body_stats) = http_get(port, "/we/stats", "");
    assert_eq!(st_stats, 200);
    let j_stats: Value = serde_json::from_slice(&body_stats).unwrap();
    assert_eq!(j_stats["ok"], true);
    assert!(j_stats["pid"].as_u64().unwrap_or(0) > 0);
    assert_eq!(j_stats["convertedCount"], 1);
    assert_eq!(j_stats["convert"]["ok"], true);

    // GET /we/convert_status & POST /we/convert_cancel
    let (st_cs, _, body_cs) = http_get(port, "/we/convert_status", "");
    assert_eq!(st_cs, 200);
    let j_cs: Value = serde_json::from_slice(&body_cs).unwrap();
    assert_eq!(j_cs["ok"], true);

    let (st_cc, _, body_cc) = http_post_json(port, "/we/convert_cancel", &json!({}));
    assert_eq!(st_cc, 200);
    let j_cc: Value = serde_json::from_slice(&body_cc).unwrap();
    assert_eq!(j_cc["ok"], true);

    // POST /we/convert error handling: missing id (400), unknown id (404), non-scene (400)
    let (st_c_empty, _, _) = http_post_json(port, "/we/convert", &json!({}));
    assert_eq!(st_c_empty, 400);

    let (st_c_404, _, body_c_404) = http_post_json(port, "/we/convert", &json!({ "id": "does_not_exist_999" }));
    assert_eq!(st_c_404, 404);
    let j_c_404: Value = serde_json::from_slice(&body_c_404).unwrap();
    assert_eq!(j_c_404["ok"], false);

    let (st_c_vid, _, body_c_vid) = http_post_json(port, "/we/convert", &json!({ "id": "my_vid_special" }));
    assert_eq!(st_c_vid, 400);
    let j_c_vid: Value = serde_json::from_slice(&body_c_vid).unwrap();
    assert_eq!(j_c_vid["ok"], false);

    // POST /we/safe_reset
    let (st_reset, _, body_reset) = http_post_json(port, "/we/safe_reset", &json!({}));
    assert_eq!(st_reset, 200);
    let j_reset: Value = serde_json::from_slice(&body_reset).unwrap();
    assert_eq!(j_reset["ok"], true);
    assert_eq!(j_reset["config"]["themeName"], "Midnight Obsidian");
    assert_eq!(j_reset["config"]["weActiveId"], "");
    assert_eq!(j_reset["config"]["clockEnabled"], false);

    let persisted = read_config(&paths.config_json);
    assert_eq!(persisted.get("themeName"), Some(&json!("Midnight Obsidian")));
    assert_eq!(persisted.get("weActiveId"), Some(&json!("")));
    assert_eq!(persisted.get("clockEnabled"), Some(&json!(false)));

    srv.stop();
}

// ---------------------------------------------------------------------------
// media.rs HTTP Range, HEAD, CORS, large streaming, dedup & cleanup tests
// ---------------------------------------------------------------------------

#[test]
fn media_range_edges_head_cors_large_stream_and_double_decode_safety() {
    let tmp = TempDirGuard::new("agy_core_media_range");
    let assets_dir = tmp.path().join("themes").join("assets");
    fs::create_dir_all(&assets_dir).unwrap();

    // 100-byte file for range edge cases
    let small: Vec<u8> = (0..100u8).collect();
    fs::write(assets_dir.join("small.bin"), &small).unwrap();
    // Empty file
    fs::write(assets_dir.join("empty.bin"), b"").unwrap();
    // Literal percent-encoded filename on disk (must not be double-decoded)
    fs::write(assets_dir.join("100%25_ok.txt"), b"PERCENT_LITERAL").unwrap();
    // Large 300 KiB file (> 4x 64 KiB streaming chunks)
    let large: Vec<u8> = (0..307_200u32)
        .map(|i| ((i.wrapping_mul(37) ^ (i >> 4)) & 0xFF) as u8)
        .collect();
    let large_md5 = md5_hex(&large);
    fs::write(assets_dir.join("large.mp4"), &large).unwrap();

    let paths = Arc::new(AppPaths::discover(Some(tmp.path())));
    let cache: Md5Cache = Arc::new(Mutex::new(HashMap::new()));
    let mut srv = MediaServer::start(paths, cache, 0).unwrap();
    let port = srv.port();

    // Open-ended range: bytes=80-
    let (st, hdr, body) = http_get(port, "/assets/small.bin", "Range: bytes=80-\r\n");
    assert_eq!(st, 206);
    assert!(hdr.contains("Content-Range: bytes 80-99/100"));
    assert_eq!(body, &small[80..100]);

    // Suffix range: bytes=-10
    let (st, hdr, body) = http_get(port, "/assets/small.bin", "Range: bytes=-10\r\n");
    assert_eq!(st, 206);
    assert!(hdr.contains("Content-Range: bytes 90-99/100"));
    assert_eq!(body, &small[90..100]);

    // Suffix range larger than file: bytes=-500 -> whole file
    let (st, hdr, body) = http_get(port, "/assets/small.bin", "Range: bytes=-500\r\n");
    assert_eq!(st, 206);
    assert!(hdr.contains("Content-Range: bytes 0-99/100"));
    assert_eq!(body, small);

    // End beyond EOF: bytes=90-9999 -> clamped to 90-99 per RFC 9110
    let (st, hdr, body) = http_get(port, "/assets/small.bin", "Range: bytes=90-9999\r\n");
    assert_eq!(st, 206);
    assert!(hdr.contains("Content-Range: bytes 90-99/100"));
    assert_eq!(body, &small[90..100]);

    // Invalid ranges -> 416
    for bad_range in [
        "Range: bytes=100-110\r\n",
        "Range: bytes=50-20\r\n",
        "Range: bytes=-0\r\n",
        "Range: bytes=abc-def\r\n",
    ] {
        let (st, hdr, _) = http_get(port, "/assets/small.bin", bad_range);
        assert_eq!(st, 416, "Expected 416 for {bad_range}");
        assert!(hdr.contains("Content-Range: bytes */100"));
    }
    let (st_empty_rng, hdr_empty_rng, _) = http_get(port, "/assets/empty.bin", "Range: bytes=0-0\r\n");
    assert_eq!(st_empty_rng, 416);
    assert!(hdr_empty_rng.contains("Content-Range: bytes */0"));

    // HEAD on full & partial range
    let (st_h200, hdr_h200, body_h200) = http_raw(
        port,
        format!("HEAD /assets/small.bin HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\n\r\n")
            .as_bytes(),
    );
    assert_eq!(st_h200, 200);
    assert!(hdr_h200.contains("Content-Length: 100"));
    assert!(body_h200.is_empty());

    let (st_h206, hdr_h206, body_h206) = http_raw(
        port,
        format!("HEAD /assets/small.bin HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nRange: bytes=10-19\r\nConnection: close\r\n\r\n")
            .as_bytes(),
    );
    assert_eq!(st_h206, 206);
    assert!(hdr_h206.contains("Content-Range: bytes 10-19/100"));
    assert!(hdr_h206.contains("Content-Length: 10"));
    assert!(body_h206.is_empty());

    // CORS OPTIONS
    let (st_opt, hdr_opt, body_opt) = http_raw(
        port,
        format!("OPTIONS /we/list HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\n\r\n")
            .as_bytes(),
    );
    assert_eq!(st_opt, 204);
    assert!(hdr_opt.contains("Access-Control-Allow-Origin: *"));
    assert!(hdr_opt.contains("Access-Control-Allow-Methods: GET, POST, OPTIONS"));
    assert!(body_opt.is_empty());

    // Double-decode safety: %2525 decodes once to %25 -> matches "100%25_ok.txt"
    let (st_pct, _, body_pct) = http_get(port, "/assets/100%2525_ok.txt", "");
    assert_eq!(st_pct, 200);
    assert_eq!(body_pct, b"PERCENT_LITERAL");

    // Large streaming integrity (full 200 + cross-chunk 206)
    let (st_lg, _, body_lg) = http_get(port, "/assets/large.mp4", "");
    assert_eq!(st_lg, 200);
    assert_eq!(body_lg.len(), large.len());
    assert_eq!(md5_hex(&body_lg), large_md5);

    let (st_lg_p, hdr_lg_p, body_lg_p) = http_get(port, "/assets/large.mp4", "Range: bytes=65500-199999\r\n");
    assert_eq!(st_lg_p, 206);
    assert!(hdr_lg_p.contains("Content-Range: bytes 65500-199999/307200"));
    assert_eq!(md5_hex(&body_lg_p), md5_hex(&large[65500..=199999]));

    srv.stop();
}

#[test]
fn media_upload_concurrent_dedup_voice_cleanup_and_bad_chunk_status() {
    let tmp = TempDirGuard::new("agy_core_media_up");
    fs::create_dir_all(tmp.path().join("themes").join("user_media")).unwrap();
    let paths = Arc::new(AppPaths::discover(Some(tmp.path())));
    let cache: Md5Cache = Arc::new(Mutex::new(HashMap::new()));
    let mut srv = MediaServer::start(Arc::clone(&paths), cache, 0).unwrap();
    let port = srv.port();

    // Concurrent uploads of distinct audio payloads (verifies no temp-file race)
    let handles: Vec<_> = (0..4u8)
        .map(|idx| {
            thread::spawn(move || {
                let payload = vec![0x40 + idx; 4096];
                let req = [
                    format!(
                        "POST /upload?name=voice_{idx}.mp3 HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                        payload.len()
                    )
                    .into_bytes(),
                    payload,
                ]
                .concat();
                let (st, _, body) = http_raw(port, &req);
                assert_eq!(st, 200);
                let j: Value = serde_json::from_slice(&body).unwrap();
                assert_eq!(j["ok"], true);
                assert_eq!(j["kind"], "audio");
                j["url"].as_str().unwrap().to_string()
            })
        })
        .collect();

    let urls: Vec<String> = handles.into_iter().map(|h| h.join().unwrap()).collect();
    assert_eq!(urls.len(), 4);

    // Verify duplicate upload of idx=0 returns duplicate: true
    let dup_payload = vec![0x40u8; 4096];
    let dup_req = [
        format!(
            "POST /upload?name=voice_dup.mp3 HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
            dup_payload.len()
        )
        .into_bytes(),
        dup_payload,
    ]
    .concat();
    let (st_dup, _, body_dup) = http_raw(port, &dup_req);
    assert_eq!(st_dup, 200);
    let j_dup: Value = serde_json::from_slice(&body_dup).unwrap();
    assert_eq!(j_dup["duplicate"], true);
    assert_eq!(j_dup["url"], urls[0]);

    // Seed customVoice + taskVoices in config and delete urls[0]
    let mut patch = Map::new();
    patch.insert("customVoice".into(), Value::String(urls[0].clone()));
    patch.insert("taskVoices".into(), json!([{ "url": urls[0] }, { "url": urls[1] }]));
    save_config_merge(&paths.config_json, &patch).unwrap();

    let (st_del, _, body_del) = http_post_json(port, "/delete_media", &json!({ "url": urls[0] }));
    assert_eq!(st_del, 200);
    let j_del: Value = serde_json::from_slice(&body_del).unwrap();
    assert_eq!(j_del["ok"], true);
    assert_eq!(j_del["media"]["audios"].as_array().unwrap().len(), 3);

    let cfg_after = read_config(&paths.config_json);
    assert_eq!(cfg_after.get("customVoice"), Some(&Value::String(String::new())));
    assert_eq!(
        cfg_after.get("taskVoices").and_then(Value::as_array).unwrap().len(),
        1
    );

    // Malformed chunked body on /delete_media must return 400 (not 413)
    let bad_chunk_req = format!(
        "POST /delete_media HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nTransfer-Encoding: chunked\r\nConnection: close\r\n\r\nZZZZ\r\n"
    );
    let (st_bad, _, _) = http_raw(port, bad_chunk_req.as_bytes());
    assert_eq!(st_bad, 400);

    srv.stop();
}

// ---------------------------------------------------------------------------
// config.rs, builder.rs, cdp.rs unit tests
// ---------------------------------------------------------------------------

#[test]
fn config_corrupted_json_recovery_bom_and_concurrent_atomic_write() {
    let tmp = TempDirGuard::new("agy_core_cfg");
    let cfg_path = tmp.path().join("theme_config.json");

    // Corrupted JSON -> recovers cleanly to empty map
    fs::write(&cfg_path, b"{corrupted: [json").unwrap();
    assert!(read_config(&cfg_path).is_empty());

    // Non-object JSON -> recovers cleanly to empty map
    fs::write(&cfg_path, b"[1, 2, 3]").unwrap();
    assert!(read_config(&cfg_path).is_empty());

    // UTF-8 BOM prefixed JSON -> parses cleanly
    fs::write(&cfg_path, "\u{FEFF}{\"themeName\":\"WLOP Cosmic\",\"dimming\":30}").unwrap();
    let bom_map = read_config(&cfg_path);
    assert_eq!(bom_map.get("themeName"), Some(&json!("WLOP Cosmic")));
    assert_eq!(bom_map.get("dimming"), Some(&json!(30)));

    // Atomic merge preserves existing keys & leaves no .tmp files
    let mut patch = Map::new();
    patch.insert("dimming".into(), json!(42));
    patch.insert("wpMode".into(), json!("video"));
    let merged = save_config_merge(&cfg_path, &patch).unwrap();
    assert_eq!(merged.get("themeName"), Some(&json!("WLOP Cosmic")));
    assert_eq!(merged.get("dimming"), Some(&json!(42)));
    assert_eq!(merged.get("wpMode"), Some(&json!("video")));

    // Concurrent atomic_write calls must never corrupt target file or leave temp files
    let shared_path = Arc::new(tmp.path().join("concurrent.json"));
    let writers: Vec<_> = (0..8u32)
        .map(|i| {
            let p = Arc::clone(&shared_path);
            thread::spawn(move || {
                let payload = json!({ "writer": i, "ok": true }).to_string();
                atomic_write(&p, payload.as_bytes()).unwrap();
            })
        })
        .collect();
    for w in writers {
        w.join().unwrap();
    }
    let final_map = read_config(&shared_path);
    assert_eq!(final_map.get("ok"), Some(&json!(true)));

    let leftover_tmps: Vec<_> = fs::read_dir(tmp.path())
        .unwrap()
        .flatten()
        .filter(|e| e.file_name().to_string_lossy().ends_with(".tmp"))
        .collect();
    assert!(leftover_tmps.is_empty(), "Leftover .tmp files found");
}

#[test]
fn builder_compact_js_preserves_code_semantics() {
    let src = r#"
        // Header comment
        //==== Section ====
        //---- Divider ----
        //
        const apiUrl = "http://127.0.0.1:8787/assets/bg.webp";
        const regex = /https?:\/\/127\.0\.0\.1:\d+/;
        function compute(a, b) {
            // inline comment line
            return a + b;
        }
    "#;
    let compacted = compact_js(src);
    assert!(!compacted.contains("Header comment"));
    assert!(!compacted.contains("Section"));
    assert!(!compacted.contains("Divider"));
    assert!(!compacted.contains("inline comment line"));
    assert!(compacted.contains(r#"const apiUrl = "http://127.0.0.1:8787/assets/bg.webp";"#));
    assert!(compacted.contains(r#"const regex = /https?:\/\/127\.0\.0\.1:\d+/;"#));
    assert!(compacted.contains("return a + b;"));

    // Verify compacted JS is syntactically valid with node --check (when Node.js is installed)
    let tmp = TempDirGuard::new("agy_core_compact");
    let js_path = tmp.path().join("sample.js");
    fs::write(&js_path, &compacted).unwrap();
    if let Ok(status) = std::process::Command::new("node")
        .arg("--check")
        .arg(&js_path)
        .status()
    {
        assert!(status.success(), "compact_js output failed node --check");
    }
}

#[test]
fn cdp_decode_chunked_extensions_and_overflow_safety() {
    let with_ext = b"4;ext=val\r\nWiki\r\n5\r\npedia\r\n0\r\n\r\n";
    assert_eq!(decode_chunked(with_ext).unwrap(), b"Wikipedia");

    // Malformed huge chunk length must return Err, never panic on integer overflow
    let overflow = b"ffffffffffffffff\r\nabc\r\n";
    assert!(decode_chunked(overflow).is_err());
}

#[test]
fn we_detect_built_in_clock_no_false_positives_on_generic_time_props() {
    let sci_fi_props = json!({
        "general": {
            "properties": {
                "time": { "type": "slider", "text": "Animation Speed" },
                "timeline_speed": { "type": "slider", "text": "Timeline Speed" },
                "daytime_tint": { "type": "color", "text": "Tint" }
            }
        }
    });
    assert!(!detect_built_in_clock(
        &sci_fi_props,
        "4K SCI-FI Black Hole",
        &["Sci-Fi".into(), "Space".into()]
    ));
    assert!(!detect_built_in_clock(
        &sci_fi_props,
        "Angled Waves",
        &["Abstract".into()]
    ));
    assert!(!detect_built_in_clock(
        &json!({}),
        "[JJK] Yuji Itadori",
        &["Anime".into()]
    ));
}

#[test]
fn config_migration_v1_to_v2_preserves_existing_values_and_is_idempotent() {
    use agy_theme::config::{migrate_config_map, CURRENT_SCHEMA_VERSION};

    let mut v1 = Map::new();
    v1.insert("themeName".into(), json!("WLOP Cosmic"));
    v1.insert("dimming".into(), json!(42));
    v1.insert("ecoPauseOnBlur".into(), json!(false));

    migrate_config_map(&mut v1);
    assert_eq!(v1.get("schemaVersion"), Some(&json!(CURRENT_SCHEMA_VERSION)));
    assert_eq!(v1.get("themeName"), Some(&json!("WLOP Cosmic")));
    assert_eq!(v1.get("dimming"), Some(&json!(42)));
    // Must not overwrite explicit user preference
    assert_eq!(v1.get("ecoPauseOnBlur"), Some(&json!(false)));
    assert_eq!(v1.get("clockAutoHideWe"), Some(&json!(true)));

    // Idempotent second run
    let snap = v1.clone();
    migrate_config_map(&mut v1);
    assert_eq!(v1, snap);
}

#[test]
fn updater_handles_non_git_directory_safely_without_modifying_files() {
    use agy_theme::updater::{apply_safe_update, check_for_update};

    let tmp = TempDirGuard::new("agy_updater_nongit");
    let paths = AppPaths::discover(Some(tmp.path()));

    let chk = check_for_update(&paths);
    assert_eq!(chk["ok"], true);
    assert_eq!(chk["canAutoUpdate"], false);
    assert_eq!(chk["updateAvailable"], false);

    let app = apply_safe_update(&paths);
    assert_eq!(app["ok"], false);
    assert!(app["error"].as_str().unwrap_or("").contains("git"));
}

#[test]
fn we_scan_cache_hits_and_invalidates_cleanly() {
    use agy_theme::we::{invalidate_we_cache, scan_we_items_cached};

    let tmp = TempDirGuard::new("agy_we_cache_test");
    let root = tmp.path();
    let we_dir = root.join("we");
    let my_p = we_dir.join("projects").join("myprojects");
    fs::create_dir_all(my_p.join("item1")).unwrap();
    fs::write(
        my_p.join("item1").join("project.json"),
        json!({ "title": "First", "type": "web", "file": "index.html" }).to_string(),
    )
    .unwrap();

    let paths = AppPaths::discover(Some(root));
    let mut cfg = Map::new();
    cfg.insert("wePath".into(), json!(we_dir.to_string_lossy().to_string()));
    save_config_merge(&paths.config_json, &cfg).unwrap();

    invalidate_we_cache();
    let (_, items1) = scan_we_items_cached(&paths, false);
    assert!(items1.iter().any(|i| i.id == "my_item1"));

    // Add a second item on disk; cached call stays fast until invalidated or force_refresh=true
    fs::create_dir_all(my_p.join("item2")).unwrap();
    fs::write(
        my_p.join("item2").join("project.json"),
        json!({ "title": "Second", "type": "web", "file": "index.html" }).to_string(),
    )
    .unwrap();

    let (_, items_refreshed) = scan_we_items_cached(&paths, true);
    assert!(items_refreshed.iter().any(|i| i.id == "my_item2"));
}

#[test]
fn we_build_clock_hide_properties_disables_only_clock_visibility_bools() {
    use agy_theme::we::build_clock_hide_properties_json;

    let black_hole_pj = json!({
        "general": {
            "properties": {
                "_24hr": { "type": "bool", "value": true, "text": "24hr" },
                "bottomrighttime": { "type": "bool", "value": true, "text": "Bottom Right Time" },
                "centertime": { "type": "bool", "value": false, "text": "Center Time" },
                "time": { "type": "bool", "value": true, "text": "Time" },
                "bloom": { "type": "bool", "value": true, "text": "Bloom" },
                "clockcolor": { "type": "color", "value": "1 1 1", "text": "Clock Color" }
            }
        }
    });
    let raw = build_clock_hide_properties_json(&black_hole_pj).expect("should emit hide JSON");
    let parsed: Value = serde_json::from_str(&raw).unwrap();
    assert_eq!(parsed["bottomrighttime"], false);
    assert_eq!(parsed["centertime"], false);
    assert_eq!(parsed["time"], false);
    assert!(parsed.get("_24hr").is_none());
    assert!(parsed.get("bloom").is_none());
    assert!(parsed.get("clockcolor").is_none());

    let no_clock_pj = json!({
        "general": { "properties": { "bloom": { "type": "bool", "value": true, "text": "Bloom" } } }
    });
    assert!(build_clock_hide_properties_json(&no_clock_pj).is_none());
}

#[test]
fn we_auto_loop_luma_fingerprint_and_mad_detects_similarity() {
    use agy_theme::we::{downsample_bgra_luma_32x18, luma_mad};

    let w = 64u32;
    let h = 36u32;
    let frame_a = vec![100u8; (w * h * 4) as usize];
    let frame_b = vec![102u8; (w * h * 4) as usize];
    let frame_diff = vec![220u8; (w * h * 4) as usize];

    let fa = downsample_bgra_luma_32x18(&frame_a, w, h);
    let fb = downsample_bgra_luma_32x18(&frame_b, w, h);
    let fd = downsample_bgra_luma_32x18(&frame_diff, w, h);

    assert_eq!(fa.len(), 32 * 18);
    assert!(luma_mad(&fa, &fa) < 0.001);
    assert!(luma_mad(&fa, &fb) <= 2.4);
    assert!(luma_mad(&fa, &fd) > 50.0);
}
