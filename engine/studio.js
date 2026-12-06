window.__AGY_LAZY_STUDIO__ = function(ctx) {
  const {
    THEMES,
    THEME_KEYS,
    DEFAULT_THEME_KEY,
    STORAGE_THEME,
    STORAGE_BUBBLE,
    STORAGE_INPUT,
    STORAGE_DIMMING,
    STORAGE_WP_ENABLED,
    STORAGE_WP_MODE,
    STORAGE_CUSTOM_WP,
    STORAGE_CUSTOM_VIDEO,
    STORAGE_CUSTOM_WEB,
    STORAGE_WE_ACTIVE_ID,
    STORAGE_WE_ACTIVE_HAS_CLOCK,
    STORAGE_ECO_PAUSE_ON_BLUR,
    STORAGE_CLOCK_ENABLED,
    STORAGE_CLOCK_AUTOHIDE_WE,
    STORAGE_CLOCK_POSITION,
    STORAGE_CLOCK_24H,
    STORAGE_CLOCK_SECONDS,
    STORAGE_CLOCK_DATE,
    STORAGE_CLOCK_STYLE,
    STORAGE_CLOCK_SIZE,
    STORAGE_CLOCK_OPACITY,
    STORAGE_COMPOSER_RADIUS,
    STORAGE_COMPOSER_OPACITY,
    STORAGE_COMPOSER_WIDTH,
    STORAGE_ACCENT_COLOR,
    STORAGE_COMPOSER_GLOW,
    STORAGE_BUBBLE_RADIUS,
    STORAGE_AI_CARD_OPACITY,
    STORAGE_CHAT_FONT_SIZE,
    STORAGE_SIDEBAR_OPACITY,
    STORAGE_SHOW_ORNAMENTS,
    STORAGE_TASK_VOICE_ENABLED,
    STORAGE_TASK_VOICE_VOL,
    STORAGE_CUSTOM_GREETINGS,
    STORAGE_USER_AVATAR,
    STORAGE_AGENT_AVATAR,
    STORAGE_GLASS_BLUR,
    STORAGE_AVATAR_SIZE,
    STORAGE_AVATAR_RADIUS,
    STORAGE_BOOT_INTRO,
    STORAGE_SKETCH_REVEAL,
    STORAGE_TAWA_GREETING,
    CHECK_SVG,
    INPUT_STYLES,
    escapeHtml,
    isSameMediaUrl,
    deriveMediaName,
    getMediaLibrary,
    upsertSavedMedia,
    removeSavedMediaFromStore,
    normalizeGreetingLines,
    getState,
    resolveMediaUrl,
    sanitizeCssUrl,
    applyTheme,
    triggerSafeFallback,
    setWallpaperPeekMode,
    invalidateStateCache,
    syncEmptyGreeting,
    playRandomTaskVoice,
    mountBootSequence,
    triggerSketchBloomReveal,
  } = ctx;

  const mediaBase = () => (window.__AGY_MEDIA_BASE_URL__ ? String(window.__AGY_MEDIA_BASE_URL__).replace(/\/+$/, '') : '');
  const ACCENT_PRESETS = ['#0a84ff', '#38bdf8', '#bf5af2', '#ff375f', '#ff9f0a', '#30d158', '#64d2ff', '#ffd60a'];

  const weState = window.__AGY_WE_CACHE__ || (window.__AGY_WE_CACHE__ = {
    loaded: false,
    loading: false,
    installed: false,
    exeFound: false,
    ffmpegFound: false,
    items: [],
    filter: 'all',
    search: '',
    showCaptureOpts: false,
    durationSec: 10,
    quality: 'balanced',
    hideClockOnCapture: true,
    convert: { running: false, id: '', title: '', stage: '', progress: 0, url: '', error: '' },
    ramLabel: '',
    updateInfo: null,
    updating: false
  });

  function stopWePoll() {
    if (window.__AGY_WE_POLL__) {
      clearInterval(window.__AGY_WE_POLL__);
      window.__AGY_WE_POLL__ = 0;
    }
  }

  function ensureStudioStyles(accent) {
    let style = document.getElementById('agy-studio-apple-css');
    if (!style) {
      style = document.createElement('style');
      style.id = 'agy-studio-apple-css';
      (document.head || document.documentElement).appendChild(style);
    }
    style.textContent = `
      @keyframes agyDrawerIn {
        from { opacity: 0; transform: translateX(26px) scale(0.985); }
        to { opacity: 1; transform: translateX(0) scale(1); }
      }
      @keyframes agyTabFade {
        from { opacity: 0; transform: translateY(5px); }
        to { opacity: 1; transform: translateY(0); }
      }
      #agy-custom-theme-modal-dialog {
        --agy-acc: ${accent};
        animation: agyDrawerIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        will-change: transform, opacity;
      }
      #agy-custom-theme-modal-dialog.agy-closing {
        opacity: 0 !important;
        transform: translateX(24px) scale(0.985) !important;
        transition: transform 0.2s cubic-bezier(0.4, 0, 1, 1), opacity 0.18s ease !important;
      }
      #agy-custom-theme-modal-dialog * { box-sizing: border-box; }
      #agy-theme-modal-body {
        scrollbar-width: thin;
        scrollbar-color: rgba(255,255,255,0.18) transparent;
      }
      #agy-theme-modal-body::-webkit-scrollbar { width: 5px; }
      #agy-theme-modal-body::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.18); border-radius: 999px; }
      .agy-tab-pane { animation: agyTabFade 0.22s cubic-bezier(0.22, 1, 0.36, 1); }
      .agy-apple-group {
        background: rgba(28, 30, 38, 0.86);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 14px;
        overflow: hidden;
        margin-bottom: 14px;
      }
      .agy-apple-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 11px 14px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        transition: background-color 0.15s ease;
      }
      .agy-apple-row:last-child { border-bottom: none; }
      .agy-apple-section-title {
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: rgba(235, 235, 245, 0.55);
        margin: 4px 0 7px 6px;
      }
      .agy-ios-switch {
        position: relative;
        width: 40px;
        height: 23px;
        flex-shrink: 0;
        display: inline-block;
        cursor: pointer;
      }
      .agy-ios-switch input { opacity: 0; width: 0; height: 0; position: absolute; }
      .agy-ios-track {
        position: absolute;
        inset: 0;
        border-radius: 999px;
        background: rgba(120, 120, 128, 0.38);
        transition: background-color 0.22s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .agy-ios-track::after {
        content: "";
        position: absolute;
        top: 2px;
        left: 2px;
        width: 19px;
        height: 19px;
        border-radius: 50%;
        background: #ffffff;
        box-shadow: 0 2px 5px rgba(0, 0, 0, 0.35);
        transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .agy-ios-switch input:checked + .agy-ios-track { background: var(--agy-acc); }
      .agy-ios-switch input:checked + .agy-ios-track::after { transform: translateX(17px); }
      .agy-seg {
        display: flex;
        padding: 3px;
        border-radius: 10px;
        background: rgba(118, 118, 128, 0.22);
        gap: 2px;
      }
      .agy-seg-btn {
        flex: 1;
        padding: 6px 8px;
        border: none;
        border-radius: 8px;
        background: transparent;
        color: rgba(235, 235, 245, 0.72);
        font-size: 12px;
        font-weight: 500;
        cursor: pointer;
        transition: background-color 0.18s ease, color 0.18s ease, transform 0.12s ease;
        white-space: nowrap;
      }
      .agy-seg-btn:active { transform: scale(0.97); }
      .agy-seg-btn.is-active {
        background: rgba(255, 255, 255, 0.16);
        color: #ffffff;
        font-weight: 600;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.32);
      }
      .agy-slider {
        -webkit-appearance: none;
        appearance: none;
        width: 100%;
        height: 4px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.14);
        outline: none;
        cursor: pointer;
      }
      .agy-slider::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #ffffff;
        box-shadow: 0 1px 6px rgba(0, 0, 0, 0.48), 0 0 0 1px rgba(0, 0, 0, 0.12);
        transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .agy-slider::-webkit-slider-thumb:hover { transform: scale(1.14); }
      .agy-media-card {
        border-radius: 13px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        background: rgba(22, 24, 32, 0.94);
        overflow: hidden;
        display: flex;
        flex-direction: column;
        transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.18s ease, box-shadow 0.2s ease;
      }
      .agy-media-card:hover {
        transform: translateY(-1.5px);
        border-color: rgba(255, 255, 255, 0.26);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.42);
      }
      .agy-media-card.is-selected {
        border-color: var(--agy-acc);
        box-shadow: 0 0 0 1px var(--agy-acc), 0 8px 24px rgba(0, 0, 0, 0.45);
      }
      .agy-media-banner {
        height: 82px;
        width: 100%;
        position: relative;
        overflow: hidden;
        display: flex;
        align-items: flex-end;
        padding: 8px 11px;
        background-color: #141722;
      }
      .agy-media-banner-bg {
        position: absolute;
        inset: 0;
        background-size: cover;
        background-position: center;
        transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .agy-media-card:hover .agy-media-banner-bg { transform: scale(1.045); }
      .agy-pill-btn {
        padding: 5px 11px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: rgba(255, 255, 255, 0.08);
        color: #f5f5f7;
        font-size: 11.5px;
        font-weight: 500;
        cursor: pointer;
        transition: background-color 0.16s ease, transform 0.12s ease, border-color 0.16s ease;
        white-space: nowrap;
      }
      .agy-pill-btn:hover { background: rgba(255, 255, 255, 0.15); }
      .agy-pill-btn:active { transform: scale(0.96); }
      .agy-pill-btn.is-primary {
        background: var(--agy-acc);
        border-color: var(--agy-acc);
        color: #090d16;
        font-weight: 600;
      }
      .agy-pill-btn:disabled { opacity: 0.42; cursor: not-allowed; }
    `;
  }

  function compressAvatarFile(file, callback) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const size = 192;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const c2d = canvas.getContext('2d');
          const side = Math.min(img.naturalWidth || size, img.naturalHeight || size);
          const sx = Math.max(0, Math.floor(((img.naturalWidth || size) - side) / 2));
          const sy = Math.max(0, Math.floor(((img.naturalHeight || size) - side) / 2));
          c2d.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          const out = canvas.toDataURL('image/webp', 0.88);
          canvas.width = 0;
          canvas.height = 0;
          callback(out && out.startsWith('data:image/webp') ? out : '');
        } catch (e) { callback(String(reader.result || '')); }
      };
      img.onerror = () => callback(String(reader.result || ''));
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }

  function compressWallpaperImageFile(file, maxDim = 2560) {
    if (!file || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return Promise.resolve(file);
    const lowerName = String(file.name || '').toLowerCase();
    const lowerType = String(file.type || '').toLowerCase();
    if (lowerType === 'image/gif' || lowerType === 'image/svg+xml' || /\.(gif|svg)$/i.test(lowerName)) return Promise.resolve(file);
    return new Promise((resolve) => {
      const objUrl = URL.createObjectURL(file);
      const img = new Image();
      const cleanup = () => { try { URL.revokeObjectURL(objUrl); } catch (e) {} };
      img.onload = () => {
        try {
          const longest = Math.max(img.naturalWidth || 0, img.naturalHeight || 0);
          if (!longest || (longest <= maxDim && file.size <= 1.5 * 1024 * 1024)) { cleanup(); resolve(file); return; }
          const scale = longest > maxDim ? (maxDim / longest) : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
          canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
          const c2d = canvas.getContext('2d');
          if (!c2d) { cleanup(); resolve(file); return; }
          c2d.drawImage(img, 0, 0, canvas.width, canvas.height);
          cleanup();
          canvas.toBlob((blob) => {
            canvas.width = 0; canvas.height = 0;
            if (blob && blob.size > 0 && (longest > maxDim || blob.size < file.size)) {
              resolve(new File([blob], `${String(file.name || 'wallpaper').replace(/\.[^.]+$/, '')}.webp`, { type: 'image/webp' }));
            } else resolve(file);
          }, 'image/webp', 0.88);
        } catch (e) { cleanup(); resolve(file); }
      };
      img.onerror = () => { cleanup(); resolve(file); };
      img.src = objUrl;
    });
  }

  async function uploadMediaToServer(file, fallbackName) {
    const base = mediaBase();
    if (!base) return null;
    try {
      const resp = await fetch(`${base}/upload?name=${encodeURIComponent(file.name || fallbackName)}`, {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'application/octet-stream' },
        body: file
      });
      if (resp.ok) {
        const info = await resp.json();
        if (info && info.url) return info;
      }
    } catch (e) {}
    return null;
  }

  async function deleteSavedMediaItem(kind, url, onDone) {
    removeSavedMediaFromStore(kind, url);
    const cur = getState();
    if (kind === 'video' && isSameMediaUrl(cur.customVideo, url)) {
      applyTheme({ customVideo: '', weActiveId: '', weActiveHasClock: false });
    } else if (kind === 'image' && isSameMediaUrl(cur.customWp, url)) {
      applyTheme({ customWp: '' });
    } else if (kind === 'audio') {
      applyTheme({ taskVoices: getMediaLibrary('audio') });
    }
    const base = mediaBase();
    if (base && String(url || '').includes('user_media/')) {
      try {
        await fetch(`${base}/delete_media`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url })
        });
      } catch (e) {}
    }
    if (typeof onDone === 'function') onDone();
  }

  function closeDrawer() {
    const bd = document.getElementById('agy-custom-theme-modal-backdrop');
    const dlg = document.getElementById('agy-custom-theme-modal-dialog');
    if (typeof setWallpaperPeekMode === 'function') setWallpaperPeekMode(false);
    stopWePoll();
    if (dlg && bd && bd.style.display !== 'none') {
      dlg.classList.add('agy-closing');
      setTimeout(() => {
        dlg.classList.remove('agy-closing');
        bd.style.display = 'none';
      }, 190);
    } else if (bd) {
      bd.style.display = 'none';
    }
  }

  function openCustomThemeModal() {
    const st = getState();
    const mainTheme = THEMES[st.themeName] || THEMES[DEFAULT_THEME_KEY] || {};
    const accent = (st.accentColor && /^#[0-9a-f]{6}$/i.test(st.accentColor)) ? st.accentColor : (mainTheme.primary || '#0a84ff');
    ensureStudioStyles(accent);

    let backdrop = document.getElementById('agy-custom-theme-modal-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'agy-custom-theme-modal-backdrop';
      backdrop.style.cssText = 'position:fixed;inset:0;z-index:99999;pointer-events:none;display:flex;justify-content:flex-end;align-items:stretch;padding:12px;';
      backdrop.innerHTML = `
        <aside id="agy-custom-theme-modal-dialog" style="pointer-events:auto;width:430px;max-width:calc(100vw - 24px);height:calc(100vh - 24px);border-radius:18px;display:flex;flex-direction:column;background:rgba(18,20,28,0.96);border:1px solid rgba(255,255,255,0.13);box-shadow:0 24px 64px rgba(0,0,0,0.75), inset 0 1px 0 rgba(255,255,255,0.08);font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Segoe UI',system-ui,sans-serif;color:#f5f5f7;overflow:hidden;transition:width 0.24s cubic-bezier(0.22,1,0.36,1);">
          <div id="agy-custom-theme-modal-header" style="display:flex;justify-content:space-between;align-items:center;padding:14px 16px 12px 18px;border-bottom:1px solid rgba(255,255,255,0.07);gap:8px;flex-shrink:0;">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              <span style="font-size:15px;font-weight:700;color:#ffffff;letter-spacing:-0.02em;">Theme Studio</span>
              <span id="agy-custom-theme-badge" style="font-size:10px;padding:2px 7px;border-radius:999px;font-weight:600;background:rgba(255,255,255,0.1);color:rgba(255,255,255,0.8);">v2</span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <button id="agy-peek-wp-btn" type="button" class="agy-pill-btn" title="Ẩn tạm khung chat để ngắm toàn bộ hình nền">👁 Xem nền</button>
              <button id="agy-drawer-wide-btn" type="button" class="agy-pill-btn" style="padding:5px 8px;" title="Mở rộng / Thu gọn">↔</button>
              <button id="agy-theme-modal-close-btn" type="button" class="agy-pill-btn" style="padding:5px 9px;" title="Đóng (Esc)">✕</button>
            </div>
          </div>
          <div id="agy-studio-tabs" style="padding:10px 14px 8px 14px;flex-shrink:0;"></div>
          <div id="agy-studio-status-bar" style="display:none;margin:0 14px 8px 14px;padding:7px 11px;border-radius:10px;font-size:11.5px;color:#bae6fd;background:rgba(14,165,233,0.14);border:1px solid rgba(56,189,248,0.28);flex-shrink:0;"></div>
          <div id="agy-theme-modal-body" style="flex:1;overflow-y:auto;padding:4px 14px 20px 14px;"></div>
          <div id="agy-studio-footer" style="display:flex;justify-content:space-between;align-items:center;padding:10px 16px;border-top:1px solid rgba(255,255,255,0.07);background:rgba(12,14,20,0.92);gap:8px;flex-shrink:0;">
            <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:rgba(235,235,245,0.58);">
              <span style="width:7px;height:7px;border-radius:50%;background:#30d158;display:inline-block;"></span>
              <span id="agy-studio-ram-text">Rust Live</span>
            </div>
            <button id="agy-safe-fallback-btn" type="button" class="agy-pill-btn" style="border-color:rgba(255,159,10,0.4);background:rgba(255,159,10,0.14);color:#ffd60a;" title="Khôi phục nhanh về nền tĩnh Midnight Obsidian an toàn">Safe Mode</button>
          </div>
        </aside>
      `;
      document.body.appendChild(backdrop);

      backdrop.querySelector('#agy-theme-modal-close-btn').addEventListener('click', closeDrawer);
      backdrop.querySelector('#agy-drawer-wide-btn').addEventListener('click', () => {
        const dlg = document.getElementById('agy-custom-theme-modal-dialog');
        if (!dlg) return;
        window.__AGY_DRAWER_WIDE__ = !window.__AGY_DRAWER_WIDE__;
        dlg.style.width = window.__AGY_DRAWER_WIDE__ ? '560px' : '430px';
      });
      backdrop.querySelector('#agy-peek-wp-btn').addEventListener('click', () => {
        const next = !window.__AGY_PEEK_ACTIVE__;
        if (typeof setWallpaperPeekMode === 'function') setWallpaperPeekMode(next);
        backdrop.style.display = next ? 'none' : 'flex';
      });
      backdrop.querySelector('#agy-safe-fallback-btn').addEventListener('click', async () => {
        const base = mediaBase();
        if (base) { try { await fetch(`${base}/we/safe_reset`, { method: 'POST' }); } catch (e) {} }
        if (typeof triggerSafeFallback === 'function') triggerSafeFallback('Manual Safe Mode');
        setStatusMsg('Đã bật Safe Mode — về nền tĩnh Midnight Obsidian ✓');
        renderShell();
      });

      if (window.__AGY_MODAL_AC__) { try { window.__AGY_MODAL_AC__.abort(); } catch (e) {} }
      window.__AGY_MODAL_AC__ = new AbortController();
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && backdrop.style.display !== 'none') closeDrawer();
      }, { signal: window.__AGY_MODAL_AC__.signal });
    }

    backdrop.style.display = 'flex';
    renderShell();
    refreshAllServerData(false);
  }

  function setStatusMsg(msg) {
    const bar = document.getElementById('agy-studio-status-bar');
    if (!bar) return;
    if (!msg) { bar.style.display = 'none'; bar.textContent = ''; return; }
    bar.style.display = 'block';
    bar.textContent = msg;
  }

  async function refreshAllServerData(force = false) {
    const base = mediaBase();
    if (!base) return;
    try {
      const [umResp, weResp, stResp] = await Promise.all([
        fetch(`${base}/user_media_list`),
        fetch(`${base}/we/list${force ? '?refresh=1' : ''}`),
        fetch(`${base}/we/stats`)
      ]);
      if (umResp.ok) {
        const um = await umResp.json();
        if (um && um.ok) {
          window.__AGY_USER_MEDIA__ = {
            images: Array.isArray(um.images) ? um.images : [],
            videos: Array.isArray(um.videos) ? um.videos : [],
            audios: Array.isArray(um.audios) ? um.audios : []
          };
        }
      }
      if (weResp.ok) {
        const info = await weResp.json();
        if (info && info.ok) {
          weState.loaded = true;
          weState.installed = Boolean(info.installed);
          weState.exeFound = Boolean(info.exeFound);
          weState.ffmpegFound = Boolean(info.ffmpegFound);
          weState.items = Array.isArray(info.items) ? info.items : [];
        }
      }
      if (stResp.ok) {
        const stInfo = await stResp.json();
        if (stInfo && stInfo.ok) {
          const mb = stInfo.workingSetKb ? (stInfo.workingSetKb / 1024).toFixed(1) : '';
          weState.ramLabel = mb ? `Rust ${mb} MB` : 'Rust Live';
          const ramEl = document.getElementById('agy-studio-ram-text');
          if (ramEl) ramEl.textContent = weState.ramLabel;
          if (stInfo.convert && stInfo.convert.ok) {
            weState.convert = stInfo.convert;
            if (stInfo.convert.running) startWePoll();
          }
        }
      }
    } catch (e) {}
    if (force || document.getElementById('agy-custom-theme-modal-backdrop')?.style.display !== 'none') {
      renderActiveTab();
    }
  }

  function startWePoll() {
    stopWePoll();
    const base = mediaBase();
    if (!base) return;
    let inFlight = false;
    window.__AGY_WE_POLL__ = setInterval(async () => {
      const bd = document.getElementById('agy-custom-theme-modal-backdrop');
      if (!bd || bd.style.display === 'none') { stopWePoll(); return; }
      if (inFlight) return;
      inFlight = true;
      try {
        const resp = await fetch(`${base}/we/convert_status`);
        if (!resp.ok) return;
        const stInfo = await resp.json();
        if (!stInfo || !stInfo.ok) return;
        weState.convert = stInfo;
        if (!stInfo.running) {
          stopWePoll();
          if (stInfo.stage === 'done' && stInfo.url) {
            const matched = (weState.items || []).find((x) => x.id === stInfo.id);
            upsertSavedMedia('video', { url: stInfo.url, name: `${stInfo.title} (WE)` });
            applyTheme({
              wpMode: 'video',
              customVideo: stInfo.url,
              customWeb: '',
              weActiveId: stInfo.id,
              weActiveHasClock: Boolean(matched && matched.hasBuiltInClock),
              wpEnabled: true
            });
            setStatusMsg(`Đã quay & áp dụng "${stInfo.title}" ✓`);
            await refreshAllServerData(true);
            return;
          }
        }
        if ((window.__AGY_STUDIO_TAB__ || 'wallpaper') === 'wallpaper') renderActiveTab();
      } catch (e) {} finally { inFlight = false; }
    }, 600);
  }

  async function startWeConvert(item) {
    const base = mediaBase();
    if (!base || !item) return;
    setStatusMsg(`Đang quay Scene "${item.title}" (${weState.durationSec}s · ${weState.quality})...`);
    try {
      const resp = await fetch(`${base}/we/convert`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          durationSec: weState.durationSec || 10,
          quality: weState.quality || 'balanced',
          hideClock: weState.hideClockOnCapture !== false
        })
      });
      const info = await resp.json().catch(() => ({}));
      if (!resp.ok || !info.ok) { setStatusMsg(`Lỗi convert: ${info.error || resp.statusText}`); return; }
      weState.convert = { running: true, id: item.id, title: item.title, stage: 'opening', progress: 5, url: '', error: '' };
      renderActiveTab();
      startWePoll();
    } catch (e) { setStatusMsg(`Lỗi kết nối Media Server: ${e.message}`); }
  }

  const TABS = [
    ['wallpaper', 'Nền & WE'],
    ['clock', 'Đồng hồ'],
    ['chat', 'Thanh Chat'],
    ['ui', 'Giao diện'],
    ['fx', 'Hệ thống']
  ];

  function renderShell() {
    const activeTab = window.__AGY_STUDIO_TAB__ || 'wallpaper';
    const st = getState();
    const mainTheme = THEMES[st.themeName] || THEMES[DEFAULT_THEME_KEY] || {};
    const accent = (st.accentColor && /^#[0-9a-f]{6}$/i.test(st.accentColor)) ? st.accentColor : (mainTheme.primary || '#0a84ff');
    ensureStudioStyles(accent);

    const tabHost = document.getElementById('agy-studio-tabs');
    if (tabHost) {
      tabHost.innerHTML = `<div class="agy-seg">${TABS.map(([id, label]) => `<button type="button" class="agy-seg-btn agy-tab-btn ${activeTab === id ? 'is-active' : ''}" data-tab="${id}">${label}</button>`).join('')}</div>`;
      tabHost.querySelectorAll('.agy-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.__AGY_STUDIO_TAB__ = btn.dataset.tab;
          renderShell();
        });
      });
    }
    const ramEl = document.getElementById('agy-studio-ram-text');
    if (ramEl && weState.ramLabel) ramEl.textContent = weState.ramLabel;
    renderActiveTab();
  }

  function iosToggleRow(id, label, desc, checked) {
    return `
      <div class="agy-apple-row">
        <div style="min-width:0;">
          <div style="font-size:13px;font-weight:500;color:#f5f5f7;">${label}</div>
          ${desc ? `<div style="font-size:11px;color:rgba(235,235,245,0.52);margin-top:2px;">${desc}</div>` : ''}
        </div>
        <label class="agy-ios-switch">
          <input id="${id}" type="checkbox" ${checked ? 'checked' : ''} />
          <span class="agy-ios-track"></span>
        </label>
      </div>
    `;
  }

  function appleSliderRow(id, label, min, max, val, unit) {
    return `
      <div class="agy-apple-row" style="flex-direction:column;align-items:stretch;gap:7px;">
        <div style="display:flex;justify-content:space-between;font-size:12.5px;color:#f5f5f7;">
          <span>${label}</span>
          <span id="${id}-val" style="font-variant-numeric:tabular-nums;color:rgba(235,235,245,0.68);font-weight:500;">${val}${unit}</span>
        </div>
        <input id="${id}" class="agy-slider" type="range" min="${min}" max="${max}" value="${val}" />
      </div>
    `;
  }

  function renderActiveTab() {
    const body = document.getElementById('agy-theme-modal-body');
    if (!body) return;
    const tab = window.__AGY_STUDIO_TAB__ || 'wallpaper';
    const st = getState();
    const mainTheme = THEMES[st.themeName] || THEMES[DEFAULT_THEME_KEY] || {};
    const accent = (st.accentColor && /^#[0-9a-f]{6}$/i.test(st.accentColor)) ? st.accentColor : (mainTheme.primary || '#0a84ff');

    if (tab === 'wallpaper') renderWallpaperTab(body, st, mainTheme, accent);
    else if (tab === 'clock') renderClockTab(body, st);
    else if (tab === 'chat') renderChatTab(body, st, accent);
    else if (tab === 'ui') renderUiTab(body, st, mainTheme, accent);
    else renderFxTab(body, st, accent);
  }

  function renderWallpaperTab(body, st, mainTheme, accent) {
    const base = mediaBase();
    const items = weState.items || [];
    const q = (weState.search || '').trim().toLowerCase();
    const counts = {
      all: items.length,
      scene: items.filter((i) => i.kind === 'scene').length,
      video: items.filter((i) => i.kind === 'video').length,
      web: items.filter((i) => i.kind === 'web').length,
      ready: items.filter((i) => i.kind === 'video' || i.kind === 'web' || Boolean(i.convertedUrl)).length
    };
    const filtered = items.filter((it) => {
      if (q && !String(it.title || '').toLowerCase().includes(q)) return false;
      if (weState.filter === 'all') return true;
      if (weState.filter === 'ready') return it.kind === 'video' || it.kind === 'web' || Boolean(it.convertedUrl);
      return it.kind === weState.filter;
    });

    const conv = weState.convert || {};
    const stageLabels = {
      opening: 'Đang mở cửa sổ Scene độc lập...',
      recording: 'Đang quay vòng lặp mượt (không đổi Desktop)...',
      finalizing: 'Đang nén MP4 H.264...',
      cancelling: 'Đang hủy...',
      done: 'Hoàn tất ✓',
      error: 'Lỗi',
      cancelled: 'Đã hủy'
    };
    const convBanner = conv.running
      ? `
        <div style="margin-bottom:10px;padding:10px 12px;border-radius:12px;border:1px solid rgba(56,189,248,0.35);background:rgba(14,24,42,0.88);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:5px;">
            <span style="font-size:12px;font-weight:600;color:#e0f2fe;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(conv.title || conv.id)} · ${conv.progress || 0}%</span>
            <button id="agy-we-cancel-btn" type="button" class="agy-pill-btn" style="padding:2px 9px;border-color:rgba(255,69,58,0.45);background:rgba(255,69,58,0.16);color:#ff6961;">Hủy</button>
          </div>
          <div style="font-size:11px;color:#93c5fd;margin-bottom:6px;">${escapeHtml(stageLabels[conv.stage] || conv.stage)}</div>
          <div style="height:4px;border-radius:999px;background:rgba(255,255,255,0.12);overflow:hidden;">
            <div style="height:100%;width:${Math.max(4, Math.min(100, Number(conv.progress) || 0))}%;background:${accent};transition:width 0.25s ease;"></div>
          </div>
        </div>
      `
      : (conv.error && conv.stage === 'error'
        ? `<div style="margin-bottom:10px;padding:8px 11px;border-radius:10px;background:rgba(255,69,58,0.14);border:1px solid rgba(255,69,58,0.35);color:#ff8a80;font-size:11.5px;">Lỗi: ${escapeHtml(conv.error)}</div>`
        : '');

    const weGridHtml = (!weState.installed && items.length === 0 && weState.loaded)
      ? `
        <div style="padding:14px;border-radius:13px;border:1px dashed rgba(56,189,248,0.38);background:rgba(14,24,42,0.5);text-align:center;">
          <div style="font-size:13px;font-weight:600;color:#ffffff;margin-bottom:4px;">Chưa cài Wallpaper Engine</div>
          <div style="font-size:11.5px;color:rgba(235,235,245,0.65);margin-bottom:10px;line-height:1.45;">Bạn vẫn có thể tải trực tiếp Video (.mp4/.webm) hoặc Ảnh nền từ máy lên để custom hoàn chỉnh trên mọi hệ điều hành.</div>
          <button id="agy-no-we-upload-btn" type="button" class="agy-pill-btn is-primary">+ Tải Video / Ảnh lên ngay</button>
        </div>
      `
      : (filtered.length === 0
        ? `<div style="padding:16px;text-align:center;color:rgba(235,235,245,0.5);font-size:12px;">${weState.loaded ? 'Không tìm thấy wallpaper phù hợp.' : 'Đang quét thư viện Wallpaper Engine...'}</div>`
        : `
          <div style="display:grid;grid-template-columns:1fr;gap:10px;max-height:340px;overflow-y:auto;padding-right:2px;">
            ${filtered.map((it) => {
              const isSelected = Boolean(
                (st.weActiveId && st.weActiveId === it.id && (st.wpMode === 'video' || st.wpMode === 'web'))
                || (it.convertedUrl && st.wpMode === 'video' && isSameMediaUrl(st.customVideo, it.convertedUrl))
                || (it.directUrl && st.wpMode === 'web' && isSameMediaUrl(st.customWeb, it.directUrl))
                || (it.directUrl && st.wpMode === 'video' && isSameMediaUrl(st.customVideo, it.directUrl))
              );
              const thumbUrl = it.previewUrl && base ? `${base}/${it.previewUrl}` : '';
              const badgeText = it.kind === 'scene' ? (it.convertedUrl ? 'SCENE • MP4' : 'SCENE') : it.kind.toUpperCase();
              const clockTag = it.hasBuiltInClock ? `<span style="font-size:9.5px;padding:2px 7px;border-radius:999px;background:rgba(255,159,10,0.28);border:1px solid rgba(255,214,10,0.45);color:#ffd60a;font-weight:600;">Có đồng hồ</span>` : '';
              let actionBtn = '';
              if (it.kind === 'video' || it.kind === 'web' || it.convertedUrl) {
                actionBtn = `
                  <div style="display:flex;gap:5px;flex-shrink:0;">
                    <button type="button" class="agy-pill-btn agy-we-apply-btn ${isSelected ? 'is-primary' : ''}" data-id="${escapeHtml(it.id)}">${isSelected ? 'Đang dùng ✓' : 'Áp dụng'}</button>
                    ${it.kind === 'scene' ? `<button type="button" class="agy-pill-btn agy-we-convert-btn" data-id="${escapeHtml(it.id)}" ${conv.running ? 'disabled' : ''} style="padding:5px 8px;" title="Quay lại vòng lặp">↻</button>` : ''}
                  </div>
                `;
              } else {
                const canConv = weState.exeFound && weState.ffmpegFound && !conv.running;
                actionBtn = `<button type="button" class="agy-pill-btn agy-we-convert-btn" data-id="${escapeHtml(it.id)}" ${canConv ? '' : 'disabled'} style="border-color:rgba(255,159,10,0.45);background:rgba(255,159,10,0.16);color:#ffd60a;">Quay ${weState.durationSec}s</button>`;
              }
              return `
                <div class="agy-media-card ${isSelected ? 'is-selected' : ''}">
                  <div class="agy-media-banner">
                    <div class="agy-media-banner-bg" style="${thumbUrl ? `background-image:url('${sanitizeCssUrl(thumbUrl)}');` : 'background:linear-gradient(135deg,#1e293b,#0f172a);'}"></div>
                    <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0.1) 0%,rgba(14,16,24,0.88) 100%);pointer-events:none;"></div>
                    <div style="position:absolute;top:8px;left:10px;display:flex;gap:5px;align-items:center;z-index:2;">
                      <span style="font-size:9.5px;font-weight:700;padding:2px 7px;border-radius:999px;background:rgba(10,12,20,0.72);border:1px solid rgba(255,255,255,0.18);color:#f5f5f7;">${badgeText}</span>
                      ${clockTag}
                    </div>
                    <span style="position:relative;z-index:2;font-size:13.5px;font-weight:600;color:#ffffff;text-shadow:0 1px 6px rgba(0,0,0,0.9);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%;">${escapeHtml(it.title)}</span>
                  </div>
                  <div style="padding:8px 11px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                    <span style="font-size:11px;color:rgba(235,235,245,0.58);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;">${it.kind === 'web' ? 'Web độc lập Desktop' : (it.kind === 'video' ? 'Video stream trực tiếp' : (it.convertedUrl ? 'MP4 vòng lặp sẵn sàng' : 'Scene 3D • Quay vòng lặp MP4'))}</span>
                    ${actionBtn}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `);

    const savedVideos = getMediaLibrary('video');
    const savedImages = getMediaLibrary('image');
    const isVid = st.wpMode === 'video';
    const isWeb = st.wpMode === 'web';
    const savedList = isVid ? savedVideos : savedImages;

    body.innerHTML = `
      <div class="agy-tab-pane">
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:12px;">
          <div class="agy-seg" style="flex:1;">
            ${[['image', 'Ảnh tĩnh'], ['video', 'Video động'], ['web', 'Web WE']].map(([m, l]) => `<button type="button" class="agy-seg-btn agy-mode-pick ${st.wpMode === m ? 'is-active' : ''}" data-mode="${m}">${l}</button>`).join('')}
          </div>
          <label class="agy-pill-btn" style="padding:7px 11px;flex-shrink:0;" title="Tải ảnh hoặc video dài tới 500 MB">
            + Tải lên
            <input id="agy-wp-upload" type="file" accept="image/*,video/mp4,video/webm,video/quicktime,video/*" style="display:none;" />
          </label>
        </div>

        <div class="agy-apple-section-title">Wallpaper Engine (Độc lập Desktop)</div>
        <div style="margin-bottom:14px;">
          <div style="display:flex;gap:6px;margin-bottom:8px;">
            <input id="agy-we-search" type="text" value="${escapeHtml(weState.search)}" placeholder="Tìm trong ${counts.all} wallpaper..." style="flex:1;padding:7px 11px;border-radius:10px;background:rgba(118,118,128,0.2);border:1px solid rgba(255,255,255,0.08);color:#ffffff;font-size:12.5px;outline:none;" />
            <button id="agy-we-opts-toggle" type="button" class="agy-pill-btn" style="border-radius:10px;padding:6px 9px;" title="Tùy chọn quay Scene">⚙</button>
            <button id="agy-we-refresh-btn" type="button" class="agy-pill-btn" style="border-radius:10px;padding:6px 9px;" title="Làm mới thư viện">↻</button>
          </div>
          ${weState.showCaptureOpts ? `
            <div class="agy-apple-group" style="margin-bottom:8px;">
              <div class="agy-apple-row">
                <span style="font-size:12px;color:#f5f5f7;">Độ dài quay Scene (tới 5 phút)</span>
                <select id="agy-we-dur" style="background:rgba(255,255,255,0.1);color:#fff;border:none;border-radius:7px;padding:4px 8px;font-size:11.5px;outline:none;">
                  ${[6, 10, 15, 30, 60, 120, 180, 300].map((s) => `<option value="${s}" style="background:#161822;" ${weState.durationSec === s ? 'selected' : ''}>${s >= 60 ? `${s / 60} phút (${s}s)` : `${s} giây`}</option>`).join('')}
                </select>
              </div>
              <div class="agy-apple-row">
                <span style="font-size:12px;color:#f5f5f7;">Chất lượng & GPU</span>
                <select id="agy-we-qual" style="background:rgba(255,255,255,0.1);color:#fff;border:none;border-radius:7px;padding:4px 8px;font-size:11.5px;outline:none;">
                  <option value="eco" style="background:#161822;" ${weState.quality === 'eco' ? 'selected' : ''}>Eco (720p · 24fps)</option>
                  <option value="balanced" style="background:#161822;" ${weState.quality === 'balanced' ? 'selected' : ''}>Cân bằng (720p · 30fps)</option>
                  <option value="hd" style="background:#161822;" ${weState.quality === 'hd' ? 'selected' : ''}>HD (1080p · 30fps)</option>
                </select>
              </div>
              ${iosToggleRow('agy-we-hide-clk', 'Tự tắt đồng hồ cứng trong Scene khi quay', 'Tránh dính giờ chết vào vòng lặp MP4', weState.hideClockOnCapture !== false)}
            </div>
          ` : ''}
          <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:9px;">
            ${[['all', `Tất cả (${counts.all})`], ['scene', `Scene (${counts.scene})`], ['video', `Video (${counts.video})`], ['web', `Web (${counts.web})`], ['ready', `Sẵn sàng (${counts.ready})`]].map(([k, l]) => `
              <button type="button" class="agy-pill-btn agy-we-filter-btn ${weState.filter === k ? 'is-primary' : ''}" data-filter="${k}" style="padding:3.5px 9px;font-size:11px;">${l}</button>
            `).join('')}
          </div>
          ${convBanner}
          ${weGridHtml}
        </div>

        <div class="agy-apple-section-title">Theme Presets mặc định</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">
          ${THEME_KEYS.map((name) => {
            const th = THEMES[name];
            const sel = name === st.themeName && !st.customVideo && !st.customWp && !st.customWeb;
            const wpThumb = resolveMediaUrl(th.wallpaper);
            const bannerStyle = wpThumb
              ? `background-image:url('${sanitizeCssUrl(wpThumb)}');background-position:${th.bgPosition || 'center'};`
              : `background:${th.pureBg || th.bg};`;
            return `
              <button type="button" class="agy-media-card agy-preset-pick ${sel ? 'is-selected' : ''}" data-name="${escapeHtml(name)}" style="padding:0;text-align:left;cursor:pointer;width:100%;">
                <div class="agy-media-banner" style="height:76px;">
                  <div class="agy-media-banner-bg" style="${bannerStyle}"></div>
                  <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0.08) 0%,rgba(14,16,24,0.88) 100%);pointer-events:none;"></div>
                  <span style="position:relative;z-index:2;font-size:13px;font-weight:600;color:#ffffff;text-shadow:0 1px 6px rgba(0,0,0,0.9);">${escapeHtml(name)}</span>
                </div>
                <div style="padding:7px 10px;display:flex;justify-content:space-between;align-items:center;gap:6px;width:100%;">
                  <span style="font-size:10.5px;color:rgba(235,235,245,0.58);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(th.concept || (th.wallpaperVideo ? 'Live Video' : 'Static'))}</span>
                  <span style="flex-shrink:0;">${sel ? CHECK_SVG : ''}</span>
                </div>
              </button>
            `;
          }).join('')}
        </div>

        ${(!isWeb && savedList.length > 0) ? `
          <div class="agy-apple-section-title">${isVid ? 'Video đã lưu / đã convert' : 'Ảnh nền đã lưu'} (${savedList.length})</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">
            ${savedList.map((it) => {
              const sel = isVid ? isSameMediaUrl(st.customVideo, it.url) : isSameMediaUrl(st.customWp, it.url);
              const resolved = resolveMediaUrl(it.url);
              return `
                <div class="agy-media-card ${sel ? 'is-selected' : ''}" style="cursor:pointer;">
                  <div class="agy-media-banner agy-saved-pick" data-url="${escapeHtml(it.url)}" data-kind="${isVid ? 'video' : 'image'}" style="height:72px;">
                    ${isVid
                      ? `<video class="agy-saved-vid-thumb" src="${escapeHtml(resolved)}#t=0.5" muted loop playsinline preload="metadata" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;"></video>`
                      : `<div class="agy-media-banner-bg" style="background-image:url('${sanitizeCssUrl(resolved)}');"></div>`}
                    <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0.12) 0%,rgba(14,16,24,0.88) 100%);pointer-events:none;"></div>
                    <button type="button" class="agy-saved-del" data-url="${escapeHtml(it.url)}" data-kind="${isVid ? 'video' : 'image'}" title="Xóa" style="position:absolute;top:6px;right:6px;z-index:3;width:22px;height:22px;border-radius:50%;border:none;background:rgba(0,0,0,0.65);color:#ff6961;font-size:11px;cursor:pointer;">✕</button>
                    <span style="position:relative;z-index:2;font-size:11.5px;font-weight:600;color:#ffffff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%;">${escapeHtml(it.name || deriveMediaName(it.url))}</span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}

        <div class="agy-apple-section-title">Tinh chỉnh nền & Tiết kiệm GPU</div>
        <div class="agy-apple-group">
          ${iosToggleRow('agy-wp-toggle', 'Hiển thị hình nền', '', st.wpEnabled)}
          ${iosToggleRow('agy-eco-blur-toggle', 'Eco Mode (Tự dừng khi rời cửa sổ)', 'Đưa GPU decode về 0% khi chuyển app khác', st.ecoPauseOnBlur)}
          ${appleSliderRow('agy-dim-slider', 'Độ tối nền (Dimming)', 15, 92, st.dimming, '%')}
          ${appleSliderRow('agy-blur-slider', 'Độ mờ kính Pre-baked', 0, 16, st.glassBlur, 'px')}
        </div>
        <div style="padding:9px 12px;border-radius:11px;background:rgba(255,159,10,0.1);border:1px solid rgba(255,159,10,0.25);color:rgba(255,214,10,0.9);font-size:11px;line-height:1.45;">
          ⚠ Video 4K/60fps hoặc dung lượng &gt;50 MB có thể tăng tiêu thụ GPU/pin. Khuyên bật <b>Eco Mode</b> hoặc dùng preset <b>Eco 720p</b>.
        </div>
      </div>
    `;

    body.querySelectorAll('.agy-mode-pick').forEach((b) => b.addEventListener('click', () => { applyTheme({ wpMode: b.dataset.mode, wpEnabled: true }); renderActiveTab(); }));
    body.querySelector('#agy-no-we-upload-btn')?.addEventListener('click', () => body.querySelector('#agy-wp-upload')?.click());
    body.querySelector('#agy-wp-toggle')?.addEventListener('change', (e) => applyTheme({ wpEnabled: e.target.checked }));
    body.querySelector('#agy-eco-blur-toggle')?.addEventListener('change', (e) => applyTheme({ ecoPauseOnBlur: e.target.checked }));
    body.querySelector('#agy-dim-slider')?.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      body.querySelector('#agy-dim-slider-val').textContent = `${v}%`;
      applyTheme({ dimming: v }, { debounceSave: true });
    });
    body.querySelector('#agy-blur-slider')?.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      body.querySelector('#agy-blur-slider-val').textContent = `${v}px`;
      applyTheme({ glassBlur: v }, { debounceSave: true });
    });
    body.querySelector('#agy-wp-upload')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const isVideo = (file.type && file.type.startsWith('video/')) || /\.(mp4|webm|mov|m4v)$/i.test(file.name || '');
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      const warn = (isVideo && file.size > 35 * 1024 * 1024) ? ` ⚠ File lớn (${mb} MB) — khuyên bật Eco Mode.` : '';
      setStatusMsg((isVideo ? `Đang nạp video (${mb} MB)...` : 'Đang tối ưu WebP...') + warn);
      const prepared = isVideo ? file : await compressWallpaperImageFile(file, 2560);
      const uploaded = await uploadMediaToServer(prepared, isVideo ? 'custom.mp4' : 'custom.webp');
      if (uploaded && uploaded.url) {
        upsertSavedMedia(isVideo ? 'video' : 'image', { url: uploaded.url, name: uploaded.name || prepared.name });
        if (isVideo) applyTheme({ wpMode: 'video', customVideo: uploaded.url, customWeb: '', weActiveId: '', weActiveHasClock: false, wpEnabled: true });
        else applyTheme({ wpMode: 'image', customWp: uploaded.url, customWeb: '', weActiveId: '', weActiveHasClock: false, wpEnabled: true });
        setStatusMsg(`Đã nạp "${uploaded.name || prepared.name}" ✓`);
        renderActiveTab();
      } else setStatusMsg('Không tải được file (vượt 500 MB hoặc Media Server chưa phản hồi).');
      e.target.value = '';
    });
    body.querySelector('#agy-we-search')?.addEventListener('input', (e) => {
      weState.search = e.target.value;
      renderActiveTab();
      const inp = body.querySelector('#agy-we-search');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    body.querySelector('#agy-we-opts-toggle')?.addEventListener('click', () => { weState.showCaptureOpts = !weState.showCaptureOpts; renderActiveTab(); });
    body.querySelector('#agy-we-refresh-btn')?.addEventListener('click', () => refreshAllServerData(true));
    body.querySelector('#agy-we-dur')?.addEventListener('change', (e) => { weState.durationSec = parseInt(e.target.value, 10) || 10; renderActiveTab(); });
    body.querySelector('#agy-we-qual')?.addEventListener('change', (e) => { weState.quality = e.target.value || 'balanced'; renderActiveTab(); });
    body.querySelector('#agy-we-hide-clk')?.addEventListener('change', (e) => { weState.hideClockOnCapture = e.target.checked; });
    body.querySelectorAll('.agy-we-filter-btn').forEach((b) => b.addEventListener('click', () => { weState.filter = b.dataset.filter || 'all'; renderActiveTab(); }));
    body.querySelector('#agy-we-cancel-btn')?.addEventListener('click', async () => {
      const b = mediaBase();
      if (b) { try { await fetch(`${b}/we/convert_cancel`, { method: 'POST' }); } catch (e) {} }
      setStatusMsg('Đang hủy quay Scene...');
    });
    body.querySelectorAll('.agy-we-apply-btn').forEach((btn) => btn.addEventListener('click', () => {
      const item = items.find((x) => x.id === btn.dataset.id);
      if (!item) return;
      const hasClk = Boolean(item.hasBuiltInClock);
      if (item.kind === 'web' && item.directUrl) applyTheme({ wpMode: 'web', customWeb: item.directUrl, customVideo: '', weActiveId: item.id, weActiveHasClock: hasClk, wpEnabled: true });
      else if (item.kind === 'video' && item.directUrl) applyTheme({ wpMode: 'video', customVideo: item.directUrl, customWeb: '', weActiveId: item.id, weActiveHasClock: hasClk, wpEnabled: true });
      else if (item.convertedUrl) applyTheme({ wpMode: 'video', customVideo: item.convertedUrl, customWeb: '', weActiveId: item.id, weActiveHasClock: hasClk, wpEnabled: true });
      setStatusMsg(hasClk ? `Đang dùng "${item.title}" (tự ẩn đồng hồ phụ) ✓` : `Đang dùng "${item.title}" ✓`);
      renderActiveTab();
    }));
    body.querySelectorAll('.agy-we-convert-btn').forEach((btn) => btn.addEventListener('click', () => {
      const item = items.find((x) => x.id === btn.dataset.id);
      if (item) startWeConvert(item);
    }));
    body.querySelectorAll('.agy-preset-pick').forEach((btn) => btn.addEventListener('click', () => {
      const name = btn.dataset.name;
      const th = THEMES[name] || {};
      applyTheme({ themeName: name, bubbleName: name, wpMode: th.wallpaperVideo ? 'video' : 'image', customWp: '', customVideo: '', customWeb: '', weActiveId: '', weActiveHasClock: false, wpEnabled: true });
      renderShell();
    }));
    body.querySelectorAll('.agy-saved-pick').forEach((el) => {
      const vid = el.querySelector('.agy-saved-vid-thumb');
      if (vid) {
        el.addEventListener('mouseenter', () => vid.play().catch(() => {}));
        el.addEventListener('mouseleave', () => vid.pause());
      }
      el.addEventListener('click', () => {
        if (el.dataset.kind === 'video') applyTheme({ wpMode: 'video', customVideo: el.dataset.url, customWeb: '', weActiveId: '', weActiveHasClock: false, wpEnabled: true });
        else applyTheme({ wpMode: 'image', customWp: el.dataset.url, customWeb: '', weActiveId: '', weActiveHasClock: false, wpEnabled: true });
        renderActiveTab();
      });
    });
    body.querySelectorAll('.agy-saved-del').forEach((btn) => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteSavedMediaItem(btn.dataset.kind, btn.dataset.url, () => renderActiveTab());
    }));
  }

  function renderClockTab(body, st) {
    const weClockNotice = (st.weActiveHasClock && st.clockAutoHideWe && (st.wpMode === 'video' || st.wpMode === 'web'))
      ? `<div style="margin-bottom:12px;padding:9px 12px;border-radius:11px;border:1px solid rgba(255,159,10,0.38);background:rgba(255,159,10,0.12);color:#ffd60a;font-size:11.5px;line-height:1.45;">Nền Wallpaper Engine hiện tại đã có sẵn đồng hồ, nên đồng hồ Antigravity đang tự ẩn để tránh chồng chữ.</div>`
      : '';

    body.innerHTML = `
      <div class="agy-tab-pane">
        ${weClockNotice}
        <div class="agy-apple-section-title">Hiển thị Đồng hồ</div>
        <div class="agy-apple-group">
          ${iosToggleRow('agy-clk-en', 'Bật Widget Đồng hồ', 'Tự dừng timer khi ẩn cửa sổ (0% CPU)', st.clockEnabled)}
          ${iosToggleRow('agy-clk-autohide', 'Tự ẩn khi nền WE có đồng hồ', 'Tránh trùng 2 đồng hồ trên màn hình', st.clockAutoHideWe)}
          ${iosToggleRow('agy-clk-24h', 'Định dạng 24 giờ', '', st.clockFormat24)}
          ${iosToggleRow('agy-clk-sec', 'Hiển thị giây (:ss)', '', st.clockShowSeconds)}
          ${iosToggleRow('agy-clk-date', 'Hiển thị thứ & ngày tháng', '', st.clockShowDate)}
        </div>

        <div class="agy-apple-section-title">Vị trí & Phong cách</div>
        <div class="agy-apple-group">
          <div class="agy-apple-row" style="flex-direction:column;align-items:stretch;gap:7px;">
            <span style="font-size:12px;color:rgba(235,235,245,0.68);">Vị trí</span>
            <div class="agy-seg">
              ${[['center', 'Giữa màn trống'], ['top-right', 'Góc trên phải'], ['above-chat', 'Góc dưới phải']].map(([pos, l]) => `<button type="button" class="agy-seg-btn agy-clk-pos ${st.clockPosition === pos ? 'is-active' : ''}" data-pos="${pos}">${l}</button>`).join('')}
            </div>
          </div>
          <div class="agy-apple-row" style="flex-direction:column;align-items:stretch;gap:7px;">
            <span style="font-size:12px;color:rgba(235,235,245,0.68);">Kiểu hiển thị</span>
            <div class="agy-seg">
              ${[['minimal', 'Minimal'], ['glass', 'Glass Pill'], ['neon', 'Neon Accent']].map(([k, l]) => `<button type="button" class="agy-seg-btn agy-clk-style ${st.clockStyle === k ? 'is-active' : ''}" data-style="${k}">${l}</button>`).join('')}
            </div>
          </div>
          ${appleSliderRow('agy-clk-size', 'Cỡ chữ đồng hồ', 14, 64, st.clockSize, 'px')}
          ${appleSliderRow('agy-clk-opa', 'Độ rõ đồng hồ', 30, 100, st.clockOpacity, '%')}
        </div>
      </div>
    `;

    body.querySelector('#agy-clk-en')?.addEventListener('change', (e) => { applyTheme({ clockEnabled: e.target.checked }); renderActiveTab(); });
    body.querySelector('#agy-clk-autohide')?.addEventListener('change', (e) => { applyTheme({ clockAutoHideWe: e.target.checked }); renderActiveTab(); });
    body.querySelector('#agy-clk-24h')?.addEventListener('change', (e) => applyTheme({ clockFormat24: e.target.checked }));
    body.querySelector('#agy-clk-sec')?.addEventListener('change', (e) => applyTheme({ clockShowSeconds: e.target.checked }));
    body.querySelector('#agy-clk-date')?.addEventListener('change', (e) => applyTheme({ clockShowDate: e.target.checked }));
    body.querySelectorAll('.agy-clk-pos').forEach((b) => b.addEventListener('click', () => { applyTheme({ clockPosition: b.dataset.pos }); renderActiveTab(); }));
    body.querySelectorAll('.agy-clk-style').forEach((b) => b.addEventListener('click', () => { applyTheme({ clockStyle: b.dataset.style }); renderActiveTab(); }));
    body.querySelector('#agy-clk-size')?.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      body.querySelector('#agy-clk-size-val').textContent = `${v}px`;
      applyTheme({ clockSize: v }, { debounceSave: true });
    });
    body.querySelector('#agy-clk-opa')?.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      body.querySelector('#agy-clk-opa-val').textContent = `${v}%`;
      applyTheme({ clockOpacity: v }, { debounceSave: true });
    });
  }

  function renderChatTab(body, st, accent) {
    body.innerHTML = `
      <div class="agy-tab-pane">
        <div class="agy-apple-section-title">Khung Thanh Chat (Composer)</div>
        <div class="agy-apple-group">
          <div class="agy-apple-row" style="flex-direction:column;align-items:stretch;gap:7px;">
            <span style="font-size:12px;color:rgba(235,235,245,0.68);">Kiểu viền</span>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              ${Object.entries(INPUT_STYLES).map(([k, item]) => `<button type="button" class="agy-pill-btn agy-input-pick ${st.inputStyle === k ? 'is-primary' : ''}" data-style="${k}" style="border-radius:9px;padding:7px 9px;text-align:left;">${escapeHtml(item.label)}</button>`).join('')}
            </div>
          </div>
          <div class="agy-apple-row" style="flex-direction:column;align-items:stretch;gap:7px;">
            <span style="font-size:12px;color:rgba(235,235,245,0.68);">Độ rộng Thanh Chat</span>
            <div class="agy-seg">
              ${[['compact', 'Gọn (680px)'], ['normal', 'Chuẩn'], ['wide', 'Toàn chiều rộng']].map(([w, l]) => `<button type="button" class="agy-seg-btn agy-comp-w ${st.composerWidth === w ? 'is-active' : ''}" data-w="${w}">${l}</button>`).join('')}
            </div>
          </div>
          ${appleSliderRow('agy-comp-rad', 'Bo góc Thanh Chat', 4, 28, st.composerRadius, 'px')}
          ${appleSliderRow('agy-comp-opa', 'Độ đục nền Thanh Chat', 20, 98, st.composerOpacity, '%')}
          ${iosToggleRow('agy-comp-glow', 'Phát sáng viền (Glow)', '', st.composerGlow)}
        </div>

        <div class="agy-apple-section-title">Màu nhấn toàn cục (Accent)</div>
        <div class="agy-apple-group">
          <div class="agy-apple-row" style="flex-wrap:wrap;gap:8px;justify-content:flex-start;">
            ${ACCENT_PRESETS.map((hex) => `<button type="button" class="agy-acc-pick" data-hex="${hex}" style="width:26px;height:26px;border-radius:50%;background:${hex};border:2.5px solid ${st.accentColor.toLowerCase() === hex ? '#ffffff' : 'transparent'};cursor:pointer;transition:transform 0.14s ease;"></button>`).join('')}
            <input id="agy-acc-custom" type="color" value="${/^#[0-9a-f]{6}$/i.test(st.accentColor) ? st.accentColor : accent}" style="width:28px;height:28px;border:none;background:none;cursor:pointer;padding:0;" />
            <button id="agy-acc-reset" type="button" class="agy-pill-btn" style="margin-left:auto;">Theo Preset</button>
          </div>
        </div>
      </div>
    `;

    body.querySelectorAll('.agy-input-pick').forEach((b) => b.addEventListener('click', () => { applyTheme({ inputStyle: b.dataset.style }); renderActiveTab(); }));
    body.querySelectorAll('.agy-comp-w').forEach((b) => b.addEventListener('click', () => { applyTheme({ composerWidth: b.dataset.w }); renderActiveTab(); }));
    body.querySelector('#agy-comp-rad')?.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      body.querySelector('#agy-comp-rad-val').textContent = `${v}px`;
      applyTheme({ composerRadius: v }, { debounceSave: true });
    });
    body.querySelector('#agy-comp-opa')?.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      body.querySelector('#agy-comp-opa-val').textContent = `${v}%`;
      applyTheme({ composerOpacity: v }, { debounceSave: true });
    });
    body.querySelector('#agy-comp-glow')?.addEventListener('change', (e) => applyTheme({ composerGlow: e.target.checked }));
    body.querySelectorAll('.agy-acc-pick').forEach((b) => b.addEventListener('click', () => { applyTheme({ accentColor: b.dataset.hex }); renderShell(); }));
    body.querySelector('#agy-acc-custom')?.addEventListener('input', (e) => applyTheme({ accentColor: e.target.value }, { debounceSave: true }));
    body.querySelector('#agy-acc-reset')?.addEventListener('click', () => { applyTheme({ accentColor: '' }); renderShell(); });
  }

  function renderUiTab(body, st, mainTheme, accent) {
    const effUserAv = st.userAvatar === 'none' ? '' : (st.userAvatar || mainTheme.userAvatar || '');
    const effAgentAv = st.agentAvatar === 'none' ? '' : (st.agentAvatar || mainTheme.agentAvatar || '');

    body.innerHTML = `
      <div class="agy-tab-pane">
        <div class="agy-apple-section-title">Tin nhắn, Thẻ AI & Sidebar</div>
        <div class="agy-apple-group">
          ${appleSliderRow('agy-bub-rad', 'Bo góc Bong bóng & Thẻ AI', 4, 24, st.bubbleRadius, 'px')}
          ${appleSliderRow('agy-ai-opa', 'Độ đục nền Thẻ trả lời AI', 25, 95, st.aiCardOpacity, '%')}
          ${appleSliderRow('agy-chat-fs', 'Cỡ chữ nội dung Chat', 13, 18, st.chatFontSize, 'px')}
          ${appleSliderRow('agy-side-opa', 'Độ đục nền Sidebar', 20, 95, st.sidebarOpacity, '%')}
          ${iosToggleRow('agy-orn-toggle', 'Sticker & Hoa văn góc', '', st.showOrnaments)}
        </div>

        <div class="agy-apple-section-title">Phong cách Bong bóng User</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-bottom:14px;">
          ${THEME_KEYS.map((name) => `<button type="button" class="agy-pill-btn agy-bub-pick ${st.bubbleName === name ? 'is-primary' : ''}" data-name="${escapeHtml(name)}" style="border-radius:10px;padding:8px 10px;text-align:left;">${escapeHtml(name)}</button>`).join('')}
        </div>

        <div class="agy-apple-section-title">Ảnh đại diện Chat (Avatar)</div>
        <div class="agy-apple-group">
          <div class="agy-apple-row">
            <div style="display:flex;align-items:center;gap:8px;">
              <div style="width:30px;height:30px;border-radius:${st.avatarRadius}%;border:1.5px solid ${accent};background:rgba(255,255,255,0.08) ${effUserAv ? `url('${sanitizeCssUrl(resolveMediaUrl(effUserAv))}') center/cover` : ''};display:flex;align-items:center;justify-content:center;font-size:10px;">${effUserAv ? '' : 'U'}</div>
              <span style="font-size:12.5px;">User</span>
            </div>
            <div style="display:flex;gap:6px;">
              <label class="agy-pill-btn">Đổi<input id="agy-user-av-up" type="file" accept="image/*" style="display:none;" /></label>
              <button id="agy-user-av-off" type="button" class="agy-pill-btn">Tắt</button>
            </div>
          </div>
          <div class="agy-apple-row">
            <div style="display:flex;align-items:center;gap:8px;">
              <div style="width:30px;height:30px;border-radius:${st.avatarRadius}%;border:1.5px solid ${accent};background:rgba(255,255,255,0.08) ${effAgentAv ? `url('${sanitizeCssUrl(resolveMediaUrl(effAgentAv))}') center/cover` : ''};display:flex;align-items:center;justify-content:center;font-size:10px;">${effAgentAv ? '' : 'AI'}</div>
              <span style="font-size:12.5px;">AI Agent</span>
            </div>
            <div style="display:flex;gap:6px;">
              <label class="agy-pill-btn">Đổi<input id="agy-agent-av-up" type="file" accept="image/*" style="display:none;" /></label>
              <button id="agy-agent-av-off" type="button" class="agy-pill-btn">Tắt</button>
            </div>
          </div>
          ${appleSliderRow('agy-av-sz', 'Kích thước Avatar', 22, 52, st.avatarSize, 'px')}
          ${appleSliderRow('agy-av-rd', 'Bo tròn Avatar', 0, 50, st.avatarRadius, '%')}
        </div>
      </div>
    `;

    body.querySelector('#agy-bub-rad')?.addEventListener('input', (e) => { const v = parseInt(e.target.value, 10); body.querySelector('#agy-bub-rad-val').textContent = `${v}px`; applyTheme({ bubbleRadius: v }, { debounceSave: true }); });
    body.querySelector('#agy-ai-opa')?.addEventListener('input', (e) => { const v = parseInt(e.target.value, 10); body.querySelector('#agy-ai-opa-val').textContent = `${v}%`; applyTheme({ aiCardOpacity: v }, { debounceSave: true }); });
    body.querySelector('#agy-chat-fs')?.addEventListener('input', (e) => { const v = parseInt(e.target.value, 10); body.querySelector('#agy-chat-fs-val').textContent = `${v}px`; applyTheme({ chatFontSize: v }, { debounceSave: true }); });
    body.querySelector('#agy-side-opa')?.addEventListener('input', (e) => { const v = parseInt(e.target.value, 10); body.querySelector('#agy-side-opa-val').textContent = `${v}%`; applyTheme({ sidebarOpacity: v }, { debounceSave: true }); });
    body.querySelector('#agy-orn-toggle')?.addEventListener('change', (e) => applyTheme({ showOrnaments: e.target.checked }));
    body.querySelectorAll('.agy-bub-pick').forEach((b) => b.addEventListener('click', () => { applyTheme({ bubbleName: b.dataset.name }); renderActiveTab(); }));
    body.querySelector('#agy-user-av-up')?.addEventListener('change', (e) => { const f = e.target.files?.[0]; if (f) compressAvatarFile(f, (u) => { applyTheme({ userAvatar: u }); renderActiveTab(); }); });
    body.querySelector('#agy-agent-av-up')?.addEventListener('change', (e) => { const f = e.target.files?.[0]; if (f) compressAvatarFile(f, (u) => { applyTheme({ agentAvatar: u }); renderActiveTab(); }); });
    body.querySelector('#agy-user-av-off')?.addEventListener('click', () => { applyTheme({ userAvatar: 'none' }); renderActiveTab(); });
    body.querySelector('#agy-agent-av-off')?.addEventListener('click', () => { applyTheme({ agentAvatar: 'none' }); renderActiveTab(); });
    body.querySelector('#agy-av-sz')?.addEventListener('input', (e) => { const v = parseInt(e.target.value, 10); body.querySelector('#agy-av-sz-val').textContent = `${v}px`; applyTheme({ avatarSize: v }, { debounceSave: true }); });
    body.querySelector('#agy-av-rd')?.addEventListener('input', (e) => { const v = parseInt(e.target.value, 10); body.querySelector('#agy-av-rd-val').textContent = `${v}%`; applyTheme({ avatarRadius: v }, { debounceSave: true }); });
  }

  function renderFxTab(body, st) {
    const voices = getMediaLibrary('audio');
    body.innerHTML = `
      <div class="agy-tab-pane">
        <div class="agy-apple-section-title">Tự động cập nhật (Auto-Rollback)</div>
        <div class="agy-apple-group">
          <div class="agy-apple-row" style="flex-direction:column;align-items:stretch;gap:8px;">
            <div style="font-size:12px;color:rgba(235,235,245,0.78);line-height:1.45;">
              ${weState.updateInfo
                ? (weState.updateInfo.updateAvailable
                  ? `Có bản mới <b>${escapeHtml(weState.updateInfo.remoteCommit || '')}</b> — ${escapeHtml(weState.updateInfo.latestSummary || '')}`
                  : (weState.updateInfo.reason ? escapeHtml(weState.updateInfo.reason) : `Đang ở bản mới nhất (${escapeHtml(weState.updateInfo.currentCommit || weState.updateInfo.version || 'v2')}) ✓`))
                : 'Sao lưu tự động config & dist trước khi cập nhật, tự hoàn tác nếu gặp lỗi.'}
            </div>
            <div style="display:flex;gap:7px;">
              <button id="agy-upd-check" type="button" class="agy-pill-btn" style="flex:1;" ${weState.updating ? 'disabled' : ''}>Kiểm tra bản mới</button>
              <button id="agy-upd-apply" type="button" class="agy-pill-btn ${(weState.updateInfo && weState.updateInfo.updateAvailable) ? 'is-primary' : ''}" style="flex:1;" ${(weState.updating || !(weState.updateInfo && weState.updateInfo.updateAvailable)) ? 'disabled' : ''}>Cập nhật an toàn</button>
            </div>
          </div>
        </div>

        <div class="agy-apple-section-title">Hiệu ứng & Âm thanh</div>
        <div class="agy-apple-group">
          ${iosToggleRow('agy-fx-boot', 'Boot Intro + Voice', '', st.bootIntro)}
          ${iosToggleRow('agy-fx-sketch', 'Hiệu ứng Vẽ nét → Loang màu', '', st.sketchReveal)}
          ${iosToggleRow('agy-fx-greet', 'Câu chào Custom (Font Mali)', '', st.tawaGreeting)}
          ${iosToggleRow('agy-fx-tvoice', 'Voice báo xong Task', '', st.taskVoiceEnabled)}
          ${appleSliderRow('agy-tv-vol', 'Âm lượng Voice', 0, 100, st.taskVoiceVol, '%')}
          <div class="agy-apple-row" style="gap:6px;flex-wrap:wrap;">
            <button id="agy-replay-boot" type="button" class="agy-pill-btn">Replay Intro</button>
            <button id="agy-replay-rev" type="button" class="agy-pill-btn">Replay Vẽ Nền</button>
            <button id="agy-tv-test" type="button" class="agy-pill-btn">🎲 Test Voice</button>
            <label class="agy-pill-btn">+ Voice<input id="agy-tv-up" type="file" multiple accept="audio/*" style="display:none;" /></label>
          </div>
          ${voices.length ? `<div class="agy-apple-row" style="flex-direction:column;align-items:stretch;gap:5px;">
            ${voices.map((v) => `<div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:rgba(235,235,245,0.75);"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(v.name || deriveMediaName(v.url))}</span><button type="button" class="agy-tv-del" data-url="${escapeHtml(v.url)}" style="background:none;border:none;color:#ff6961;cursor:pointer;">✕</button></div>`).join('')}
          </div>` : ''}
        </div>

        <div class="agy-apple-section-title">Câu chào & Sao lưu JSON</div>
        <div class="agy-apple-group">
          <div class="agy-apple-row" style="flex-direction:column;align-items:stretch;gap:7px;">
            <textarea id="agy-greet-txt" rows="2" placeholder="Câu chào riêng (mỗi dòng 1 câu)..." style="width:100%;background:rgba(0,0,0,0.3);color:#fff;border:1px solid rgba(255,255,255,0.1);border-radius:9px;padding:8px;font-size:12px;resize:vertical;outline:none;">${escapeHtml((st.customGreetings || []).join('\n'))}</textarea>
            <div style="display:flex;justify-content:flex-end;">
              <button id="agy-greet-save" type="button" class="agy-pill-btn is-primary">Lưu câu chào</button>
            </div>
          </div>
          <div class="agy-apple-row" style="flex-direction:column;align-items:stretch;gap:7px;">
            <textarea id="agy-imp-txt" rows="2" placeholder="Dán JSON cấu hình để Import..." style="width:100%;background:rgba(0,0,0,0.3);color:#fff;border:1px solid rgba(255,255,255,0.1);border-radius:9px;padding:8px;font-family:monospace;font-size:11px;resize:vertical;outline:none;"></textarea>
            <div style="display:flex;gap:6px;">
              <button id="agy-exp-json" type="button" class="agy-pill-btn" style="flex:1;">Export JSON</button>
              <button id="agy-imp-apply" type="button" class="agy-pill-btn" style="flex:1;">Import JSON</button>
              <button id="agy-reset-all" type="button" class="agy-pill-btn" style="border-color:rgba(255,69,58,0.4);background:rgba(255,69,58,0.14);color:#ff6961;">Reset</button>
            </div>
          </div>
        </div>
      </div>
    `;

    body.querySelector('#agy-upd-check')?.addEventListener('click', async () => {
      const b = mediaBase();
      if (!b) return;
      setStatusMsg('Đang kiểm tra bản cập nhật...');
      try {
        const resp = await fetch(`${b}/we/update_check`);
        const info = await resp.json();
        weState.updateInfo = info;
        setStatusMsg(info.updateAvailable ? `Có bản mới (${info.remoteCommit})!` : 'Đang ở bản mới nhất ✓');
        renderActiveTab();
      } catch (err) { setStatusMsg(`Lỗi kiểm tra: ${err.message}`); }
    });
    body.querySelector('#agy-upd-apply')?.addEventListener('click', async () => {
      const b = mediaBase();
      if (!b) return;
      weState.updating = true;
      setStatusMsg('Đang sao lưu & cập nhật an toàn (Auto-Rollback)...');
      renderActiveTab();
      try {
        const resp = await fetch(`${b}/we/update_apply`, { method: 'POST' });
        const info = await resp.json();
        weState.updating = false;
        if (info && info.ok) {
          weState.updateInfo = { ...weState.updateInfo, updateAvailable: false, currentCommit: info.newCommit };
          setStatusMsg(info.message || 'Cập nhật hoàn tất ✓');
        } else {
          setStatusMsg(`Thất bại${info && info.rolledBack ? ' (đã Rollback an toàn)' : ''}: ${(info && info.error) || 'Unknown'}`);
        }
        renderActiveTab();
      } catch (err) { weState.updating = false; setStatusMsg(`Lỗi: ${err.message}`); renderActiveTab(); }
    });
    body.querySelector('#agy-fx-boot')?.addEventListener('change', (e) => applyTheme({ bootIntro: e.target.checked }));
    body.querySelector('#agy-fx-sketch')?.addEventListener('change', (e) => applyTheme({ sketchReveal: e.target.checked }));
    body.querySelector('#agy-fx-greet')?.addEventListener('change', (e) => applyTheme({ tawaGreeting: e.target.checked }));
    body.querySelector('#agy-fx-tvoice')?.addEventListener('change', (e) => applyTheme({ taskVoiceEnabled: e.target.checked }));
    body.querySelector('#agy-tv-vol')?.addEventListener('input', (e) => { const v = parseInt(e.target.value, 10); body.querySelector('#agy-tv-vol-val').textContent = `${v}%`; applyTheme({ taskVoiceVol: v }, { debounceSave: true }); });
    body.querySelector('#agy-replay-boot')?.addEventListener('click', () => { closeDrawer(); mountBootSequence(true); });
    body.querySelector('#agy-replay-rev')?.addEventListener('click', () => { closeDrawer(); setTimeout(() => triggerSketchBloomReveal(false), 180); });
    body.querySelector('#agy-tv-test')?.addEventListener('click', () => playRandomTaskVoice(true));
    body.querySelector('#agy-tv-up')?.addEventListener('change', async (e) => {
      for (const f of Array.from(e.target.files || [])) {
        const up = await uploadMediaToServer(f, 'voice.mp3');
        if (up && up.url) upsertSavedMedia('audio', { url: up.url, name: up.name || f.name });
      }
      applyTheme({ taskVoices: getMediaLibrary('audio') });
      renderActiveTab();
    });
    body.querySelectorAll('.agy-tv-del').forEach((b) => b.addEventListener('click', () => deleteSavedMediaItem('audio', b.dataset.url, () => renderActiveTab())));
    body.querySelector('#agy-greet-save')?.addEventListener('click', () => {
      const lines = normalizeGreetingLines(String(body.querySelector('#agy-greet-txt')?.value || '').split('\n'));
      applyTheme({ customGreetings: lines });
      syncEmptyGreeting();
      setStatusMsg(`Đã lưu ${lines.length} câu chào ✓`);
    });
    body.querySelector('#agy-exp-json')?.addEventListener('click', () => {
      const json = JSON.stringify(getState(), null, 2);
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(json).catch(() => {});
      const ta = body.querySelector('#agy-imp-txt');
      if (ta) ta.value = json;
      setStatusMsg('Đã copy JSON cấu hình ✓');
    });
    body.querySelector('#agy-imp-apply')?.addEventListener('click', () => {
      try {
        const parsed = JSON.parse(String(body.querySelector('#agy-imp-txt')?.value || '').trim());
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('JSON không hợp lệ');
        const allowedKeys = [
          'themeName', 'bubbleName', 'inputStyle', 'dimming', 'wpEnabled', 'wpMode',
          'customWp', 'customVideo', 'customWeb', 'weActiveId', 'weActiveHasClock',
          'ecoPauseOnBlur', 'clockEnabled', 'clockAutoHideWe', 'clockPosition',
          'clockFormat24', 'clockShowSeconds', 'clockShowDate', 'clockStyle',
          'clockSize', 'clockOpacity', 'composerRadius', 'composerOpacity',
          'composerWidth', 'accentColor', 'composerGlow', 'bubbleRadius',
          'aiCardOpacity', 'chatFontSize', 'sidebarOpacity', 'showOrnaments',
          'savedImages', 'savedVideos', 'taskVoices', 'taskVoiceEnabled',
          'taskVoiceVol', 'customGreetings', 'userAvatar', 'agentAvatar',
          'glassBlur', 'avatarSize', 'avatarRadius', 'bootIntro', 'sketchReveal', 'tawaGreeting'
        ];
        const safeObj = {};
        for (const k of allowedKeys) { if (parsed[k] !== undefined) safeObj[k] = parsed[k]; }
        if (typeof safeObj.customWeb === 'string' && safeObj.customWeb.trim() !== '') {
          if (!/^(?:we\/file\/|https?:\/\/127\.0\.0\.1:\d+\/we\/file\/)/i.test(safeObj.customWeb.trim())) {
            throw new Error('customWeb chỉ chấp nhận đường dẫn Wallpaper Engine cục bộ');
          }
        }
        applyTheme(safeObj);
        setStatusMsg('Đã áp dụng cấu hình JSON ✓');
        renderShell();
      } catch (err) { setStatusMsg(`Lỗi JSON: ${err.message}`); }
    });
    body.querySelector('#agy-reset-all')?.addEventListener('click', () => {
      [
        STORAGE_THEME, STORAGE_BUBBLE, STORAGE_INPUT, STORAGE_DIMMING, STORAGE_WP_ENABLED,
        STORAGE_WP_MODE, STORAGE_CUSTOM_WP, STORAGE_CUSTOM_VIDEO, STORAGE_CUSTOM_WEB,
        STORAGE_WE_ACTIVE_ID, STORAGE_WE_ACTIVE_HAS_CLOCK, STORAGE_ECO_PAUSE_ON_BLUR,
        STORAGE_CLOCK_ENABLED, STORAGE_CLOCK_AUTOHIDE_WE, STORAGE_CLOCK_POSITION,
        STORAGE_CLOCK_24H, STORAGE_CLOCK_SECONDS, STORAGE_CLOCK_DATE, STORAGE_CLOCK_STYLE,
        STORAGE_CLOCK_SIZE, STORAGE_CLOCK_OPACITY, STORAGE_COMPOSER_RADIUS,
        STORAGE_COMPOSER_OPACITY, STORAGE_COMPOSER_WIDTH, STORAGE_ACCENT_COLOR,
        STORAGE_COMPOSER_GLOW, STORAGE_BUBBLE_RADIUS, STORAGE_AI_CARD_OPACITY,
        STORAGE_CHAT_FONT_SIZE, STORAGE_SIDEBAR_OPACITY, STORAGE_SHOW_ORNAMENTS,
        STORAGE_USER_AVATAR, STORAGE_AGENT_AVATAR, STORAGE_GLASS_BLUR, STORAGE_AVATAR_SIZE,
        STORAGE_AVATAR_RADIUS, STORAGE_BOOT_INTRO, STORAGE_SKETCH_REVEAL,
        STORAGE_TAWA_GREETING, STORAGE_TASK_VOICE_ENABLED, STORAGE_TASK_VOICE_VOL,
        STORAGE_CUSTOM_GREETINGS
      ].forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} });
      window.__AGY_INITIAL_CONFIG__ = {};
      if (typeof invalidateStateCache === 'function') invalidateStateCache();
      if (typeof triggerSafeFallback === 'function') triggerSafeFallback('Full Reset');
      setStatusMsg('Đã reset toàn bộ cấu hình ✓');
      renderShell();
    });
  }

  return openCustomThemeModal();
};
