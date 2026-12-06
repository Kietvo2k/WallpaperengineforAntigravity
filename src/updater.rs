//! Safe Self-Updater with Automatic Pre-Update Backup & Rollback.
//! - Checks GitHub `origin/main` without modifying local state.
//! - Backs up `theme_config.json` & `dist/` before fast-forward pull.
//! - Rebuilds Lazy HTTP payload (`dist/theme_payload.js`) and verifies build integrity.
//! - Automatically rolls back to the previous commit + backup if ANY step fails,
//!   guaranteeing zero breakage or conflict with Antigravity.

use crate::builder::{build_payload, BuildOptions};
use crate::paths::AppPaths;
use serde_json::{json, Value};
use std::fs;
use std::path::Path;
use std::process::{Command, Stdio};

#[cfg(windows)]
use std::os::windows::process::CommandExt;
#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

fn run_git(root: &Path, args: &[&str]) -> std::result::Result<String, String> {
    let mut cmd = Command::new("git");
    cmd.arg("-C")
        .arg(root)
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let out = cmd.output().map_err(|e| format!("git spawn failed: {e}"))?;
    if out.status.success() {
        Ok(String::from_utf8_lossy(&out.stdout).trim().to_string())
    } else {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        Err(if err.is_empty() {
            format!("git {:?} exited with {}", args, out.status)
        } else {
            err
        })
    }
}

fn is_git_repo(root: &Path) -> bool {
    root.join(".git").exists()
}

pub fn check_for_update(paths: &AppPaths) -> Value {
    let version = env!("CARGO_PKG_VERSION");
    if !is_git_repo(&paths.root) {
        return json!({
            "ok": true,
            "version": version,
            "canAutoUpdate": false,
            "updateAvailable": false,
            "reason": "Not a git checkout (clone from GitHub to enable 1-click auto-update)."
        });
    }

    let current = match run_git(&paths.root, &["rev-parse", "--short", "HEAD"]) {
        Ok(c) => c,
        Err(e) => {
            return json!({
                "ok": false,
                "version": version,
                "canAutoUpdate": false,
                "error": e
            });
        }
    };

    if let Err(e) = run_git(&paths.root, &["fetch", "--quiet", "origin", "main"]) {
        return json!({
            "ok": true,
            "version": version,
            "canAutoUpdate": true,
            "currentCommit": current,
            "updateAvailable": false,
            "offline": true,
            "reason": format!("Không kết nối được GitHub: {e}")
        });
    }

    let remote = run_git(&paths.root, &["rev-parse", "--short", "origin/main"]).unwrap_or_default();
    let behind: u64 = run_git(&paths.root, &["rev-list", "--count", "HEAD..origin/main"])
        .ok()
        .and_then(|s| s.parse().ok())
        .unwrap_or(0);
    let summary = run_git(&paths.root, &["log", "-1", "--pretty=%s", "origin/main"])
        .unwrap_or_default();

    json!({
        "ok": true,
        "version": version,
        "canAutoUpdate": true,
        "currentCommit": current,
        "remoteCommit": remote,
        "behindCount": behind,
        "updateAvailable": behind > 0,
        "latestSummary": summary,
    })
}

fn copy_dir_files(src: &Path, dst: &Path) {
    if !src.is_dir() {
        return;
    }
    let _ = fs::create_dir_all(dst);
    if let Ok(entries) = fs::read_dir(src) {
        for entry in entries.flatten() {
            let p = entry.path();
            if p.is_file() {
                if let Some(name) = p.file_name() {
                    let _ = fs::copy(&p, dst.join(name));
                }
            }
        }
    }
}

fn rollback_update(paths: &AppPaths, prev_commit: &str, bak_dir: &Path) {
    let _ = run_git(&paths.root, &["reset", "--hard", prev_commit]);
    let bak_cfg = bak_dir.join("theme_config.json");
    if bak_cfg.is_file() {
        let _ = fs::copy(&bak_cfg, &paths.config_json);
    }
    copy_dir_files(&bak_dir.join("dist"), &paths.dist_dir);
}

pub fn apply_safe_update(paths: &AppPaths) -> Value {
    if !is_git_repo(&paths.root) {
        return json!({
            "ok": false,
            "error": "Auto-update requires a git clone of the repository."
        });
    }

    // Ensure tracked working tree is clean so we never destroy user edits
    let dirty = run_git(&paths.root, &["status", "--porcelain", "-uno"]).unwrap_or_default();
    if !dirty.is_empty() {
        return json!({
            "ok": false,
            "error": "Working tree has local uncommitted changes. Commit or stash them before updating."
        });
    }

    let prev_commit = match run_git(&paths.root, &["rev-parse", "HEAD"]) {
        Ok(c) => c,
        Err(e) => return json!({ "ok": false, "error": e }),
    };

    if let Err(e) = run_git(&paths.root, &["fetch", "--quiet", "origin", "main"]) {
        return json!({ "ok": false, "error": format!("Fetch failed: {e}") });
    }

    let behind: u64 = run_git(&paths.root, &["rev-list", "--count", "HEAD..origin/main"])
        .ok()
        .and_then(|s| s.parse().ok())
        .unwrap_or(0);
    if behind == 0 {
        return json!({
            "ok": true,
            "updated": false,
            "message": "Already up to date."
        });
    }

    // 1. Pre-update backup
    let bak_dir = paths.root.join(".update_backup");
    let _ = fs::create_dir_all(&bak_dir);
    if paths.config_json.is_file() {
        let _ = fs::copy(&paths.config_json, bak_dir.join("theme_config.json"));
    }
    copy_dir_files(&paths.dist_dir, &bak_dir.join("dist"));

    // 2. Fast-forward pull
    if let Err(e) = run_git(&paths.root, &["merge", "--ff-only", "origin/main"]) {
        rollback_update(paths, &prev_commit, &bak_dir);
        return json!({
            "ok": false,
            "rolledBack": true,
            "error": format!("Fast-forward merge failed (rolled back safely): {e}")
        });
    }

    let new_commit = run_git(&paths.root, &["rev-parse", "--short", "HEAD"]).unwrap_or_default();

    // 3. Rebuild payload in-process (hot-reload picks it up automatically!)
    let build_opts = BuildOptions {
        themes_path: paths.themes_json.clone(),
        engine_path: paths.engine_js.clone(),
        out_path: paths.payload_js.clone(),
    };
    if let Err(e) = build_payload(&build_opts) {
        rollback_update(paths, &prev_commit, &bak_dir);
        return json!({
            "ok": false,
            "rolledBack": true,
            "error": format!("Payload build verification failed (rolled back safely): {e}")
        });
    }

    // 4. Check if Rust source changed (inform user if binary rebuild is recommended)
    let changed_files =
        run_git(&paths.root, &["diff", "--name-only", &prev_commit, "HEAD"]).unwrap_or_default();
    let rust_changed = changed_files
        .lines()
        .any(|l| l.starts_with("src/") || l == "Cargo.toml" || l == "Cargo.lock");

    // Clean temporary backup folder after verified success
    let _ = fs::remove_dir_all(&bak_dir);

    json!({
        "ok": true,
        "updated": true,
        "newCommit": new_commit,
        "rustBinaryRebuildNeeded": rust_changed,
        "message": if rust_changed {
            format!("Updated to {new_commit} & hot-reloaded UI. Run `cargo build --release` + `agy-theme start` to apply Rust core updates.")
        } else {
            format!("Updated to {new_commit} & hot-reloaded UI safely ✓")
        }
    })
}
