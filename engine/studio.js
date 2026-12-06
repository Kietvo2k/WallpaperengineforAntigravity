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
    playOneShotTaskAudio,
    playRandomTaskVoice,
    mountBootSequence,
    triggerSketchBloomReveal,
  } = ctx;

  const mediaBase = () => (window.__AGY_MEDIA_BASE_URL__ ? String(window.__AGY_MEDIA_BASE_URL__).replace(/\/+$/, '') : '');

  const ACCENT_PRESETS = ['#f59e0b', '#38bdf8', '#a855f7', '#10b981', '#f43f5e', '#ec4899', '#eab308', '#6366f1'];

  const weState = window.__AGY_WE_CACHE__ || (window.__AGY_WE_CACHE__ = {
    loaded: false,
    loading: false,
    installed: false,
    exeFound: false,
    ffmpegFound: false,
    items: [],
    filter: 'all',
    search: '',
    durationSec: 10,
    quality: 'balanced',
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
          const natW = img.naturalWidth || size;
          const natH = img.naturalHeight || size;
          const side = Math.min(natW, natH);
          const sx = Math.max(0, Math.floor((natW - side) / 2));
          const sy = Math.max(0, Math.floor((natH - side) / 2));
          c2d.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          const out = canvas.toDataURL('image/webp', 0.88);
          canvas.width = 0;
          canvas.height = 0;
          callback(out && out.startsWith('data:image/webp') ? out : '');
        } catch (e) {
          callback(String(reader.result || ''));
        }
      };
      img.onerror = () => callback(String(reader.result || ''));
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }

  function compressWallpaperImageFile(file, maxDim = 2560) {
    if (!file || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return Promise.resolve(file);
    }
    const lowerName = String(file.name || '').toLowerCase();
    const lowerType = String(file.type || '').toLowerCase();
    if (lowerType === 'image/gif' || lowerType === 'image/svg+xml' || /\.(gif|svg)$/i.test(lowerName)) {
      return Promise.resolve(file);
    }
    return new Promise((resolve) => {
      const objUrl = URL.createObjectURL(file);
      const img = new Image();
      const cleanup = () => { try { URL.revokeObjectURL(objUrl); } catch (e) {} };
      img.onload = () => {
        try {
          const natW = img.naturalWidth || 0;
          const natH = img.naturalHeight || 0;
          const longest = Math.max(natW, natH);
          if (!longest || (longest <= maxDim && file.size <= 1.5 * 1024 * 1024)) {
            cleanup();
            resolve(file);
            return;
          }
          const scale = longest > maxDim ? (maxDim / longest) : 1;
          const targetW = Math.max(1, Math.round(natW * scale));
          const targetH = Math.max(1, Math.round(natH * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const c2d = canvas.getContext('2d');
          if (!c2d) { cleanup(); resolve(file); return; }
          c2d.drawImage(img, 0, 0, targetW, targetH);
          cleanup();
          if (typeof canvas.toBlob === 'function') {
            canvas.toBlob((blob) => {
              canvas.width = 0;
              canvas.height = 0;
              if (blob && blob.size > 0 && (longest > maxDim || blob.size < file.size)) {
                const base = String(file.name || 'wallpaper').replace(/\.[^.]+$/, '');
                resolve(new File([blob], `${base}.webp`, { type: 'image/webp' }));
              } else {
                resolve(file);
              }
            }, 'image/webp', 0.88);
          } else {
            canvas.width = 0;
            canvas.height = 0;
            resolve(file);
          }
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
    if (bd) bd.style.display = 'none';
    if (typeof setWallpaperPeekMode === 'function') setWallpaperPeekMode(false);
    stopWePoll();
  }

  function openCustomThemeModal() {
    let backdrop = document.getElementById('agy-custom-theme-modal-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'agy-custom-theme-modal-backdrop';
      backdrop.style.cssText = 'position:fixed;inset:0;z-index:99999;pointer-events:none;display:flex;justify-content:flex-end;align-items:stretch;';
      backdrop.innerHTML = `
        <aside id="agy-custom-theme-modal-dialog" style="pointer-events:auto;width:410px;max-width:94vw;height:100vh;display:flex;flex-direction:column;background:rgba(11,13,20,0.95);border-left:1px solid rgba(255,255,255,0.14);box-shadow:-16px 0 48px rgba(0,0,0,0.72);font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#f4f4f5;transition:width 0.18s ease;">
          <div id="agy-custom-theme-modal-header" style="display:flex;justify-content:space-between;align-items:center;padding:13px 16px;border-bottom:1px solid rgba(255,255,255,0.09);gap:8px;flex-shrink:0;">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              <span style="font-size:14.5px;font-weight:700;color:#ffffff;letter-spacing:-0.2px;white-space:nowrap;">Theme Studio</span>
              <span id="agy-custom-theme-badge" style="font-size:10.5px;padding:2px 7px;border-radius:9999px;font-weight:600;border:1px solid rgba(255,255,255,0.16);white-space:nowrap;">v2</span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <button id="agy-peek-wp-btn" type="button" title="Ẩn tạm khung chat để ngắm toàn bộ hình nền" style="padding:4px 9px;border-radius:7px;background:rgba(56,189,248,0.14);border:1px solid rgba(56,189,248,0.35);color:#bae6fd;font-size:11.5px;font-weight:500;cursor:pointer;white-space:nowrap;">👁 Xem nền</button>
              <button id="agy-drawer-wide-btn" type="button" title="Mở rộng / Thu gọn bảng" style="width:28px;height:28px;border-radius:7px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);color:#d4d4d8;font-size:12px;cursor:pointer;">↔</button>
              <button id="agy-theme-modal-close-btn" type="button" title="Đóng (Esc)" style="width:28px;height:28px;border-radius:7px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);color:#d4d4d8;font-size:13px;cursor:pointer;">✕</button>
            </div>
          </div>
          <div id="agy-studio-tabs" style="display:flex;gap:3px;padding:8px 12px 0 12px;border-bottom:1px solid rgba(255,255,255,0.09);flex-shrink:0;overflow-x:auto;"></div>
          <div id="agy-studio-status-bar" style="display:none;padding:6px 14px;font-size:11.5px;color:#93c5fd;background:rgba(15,23,42,0.75);border-bottom:1px solid rgba(255,255,255,0.06);flex-shrink:0;"></div>
          <div id="agy-theme-modal-body" style="flex:1;overflow-y:auto;padding:14px 16px 24px 16px;"></div>
          <div id="agy-studio-footer" style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-top:1px solid rgba(255,255,255,0.09);background:rgba(7,9,15,0.88);gap:8px;flex-shrink:0;">
            <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:#a1a1aa;min-width:0;">
              <span style="color:#34d399;">●</span>
              <span id="agy-studio-ram-text" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Rust Live</span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <button id="agy-safe-fallback-btn" type="button" title="Khôi phục nhanh về nền tĩnh Midnight Obsidian an toàn" style="padding:4px 9px;border-radius:7px;background:rgba(245,158,11,0.15);border:1px solid rgba(245,158,11,0.38);color:#fcd34d;font-size:11.5px;font-weight:500;cursor:pointer;">Safe Mode</button>
            </div>
          </div>
        </aside>
      `;
      document.body.appendChild(backdrop);

      backdrop.querySelector('#agy-theme-modal-close-btn').addEventListener('click', closeDrawer);
      backdrop.querySelector('#agy-drawer-wide-btn').addEventListener('click', () => {
        const dlg = document.getElementById('agy-custom-theme-modal-dialog');
        if (!dlg) return;
        window.__AGY_DRAWER_WIDE__ = !window.__AGY_DRAWER_WIDE__;
        dlg.style.width = window.__AGY_DRAWER_WIDE__ ? '540px' : '410px';
      });
      backdrop.querySelector('#agy-peek-wp-btn').addEventListener('click', () => {
        const next = !window.__AGY_PEEK_ACTIVE__;
        if (typeof setWallpaperPeekMode === 'function') setWallpaperPeekMode(next);
        backdrop.style.display = next ? 'none' : 'flex';
      });
      backdrop.querySelector('#agy-safe-fallback-btn').addEventListener('click', async () => {
        const base = mediaBase();
        if (base) {
          try { await fetch(`${base}/we/safe_reset`, { method: 'POST' }); } catch (e) {}
        }
        if (typeof triggerSafeFallback === 'function') {
          triggerSafeFallback('Manual Safe Mode');
        }
        setStatusMsg('Đã bật Safe Mode — về nền tĩnh Midnight Obsidian an toàn ✓');
        renderActiveTab();
      });

      if (window.__AGY_MODAL_AC__) {
        try { window.__AGY_MODAL_AC__.abort(); } catch (e) {}
      }
      window.__AGY_MODAL_AC__ = new AbortController();
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && backdrop.style.display !== 'none') {
          closeDrawer();
        }
      }, { signal: window.__AGY_MODAL_AC__.signal });
    }

    backdrop.style.display = 'flex';
    renderShell();
    refreshAllServerData(false);
  }

  function setStatusMsg(msg) {
    const bar = document.getElementById('agy-studio-status-bar');
    if (!bar) return;
    if (!msg) {
      bar.style.display = 'none';
      bar.textContent = '';
      return;
    }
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
      if (!bd || bd.style.display === 'none') {
        stopWePoll();
        return;
      }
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
        if ((window.__AGY_STUDIO_TAB__ || 'wallpaper') === 'wallpaper') {
          renderActiveTab();
        }
      } catch (e) {} finally {
        inFlight = false;
      }
    }, 600);
  }

  async function startWeConvert(item) {
    const base = mediaBase();
    if (!base || !item) return;
    setStatusMsg(`Đang khởi động quay Scene "${item.title}" (${weState.durationSec}s · ${weState.quality})...`);
    try {
      const resp = await fetch(`${base}/we/convert`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          durationSec: weState.durationSec || 10,
          quality: weState.quality || 'balanced'
        })
      });
      const info = await resp.json().catch(() => ({}));
      if (!resp.ok || !info.ok) {
        setStatusMsg(`Lỗi convert: ${info.error || resp.statusText}`);
        return;
      }
      weState.convert = { running: true, id: item.id, title: item.title, stage: 'opening', progress: 5, url: '', error: '' };
      renderActiveTab();
      startWePoll();
    } catch (e) {
      setStatusMsg(`Lỗi kết nối Media Server: ${e.message}`);
    }
  }

  const TABS = [
    ['wallpaper', 'Nền & WE'],
    ['clock', 'Đồng hồ'],
    ['chat', 'Thanh Chat'],
    ['ui', 'Giao diện'],
    ['fx', 'Hiệu ứng']
  ];

  function renderShell() {
    const activeTab = window.__AGY_STUDIO_TAB__ || 'wallpaper';
    const st = getState();
    const mainTheme = THEMES[st.themeName] || THEMES[DEFAULT_THEME_KEY] || {};
    const accent = (st.accentColor && /^#[0-9a-f]{6}$/i.test(st.accentColor)) ? st.accentColor : (mainTheme.primary || '#38bdf8');
    const tabHost = document.getElementById('agy-studio-tabs');
    if (tabHost) {
      tabHost.innerHTML = TABS.map(([id, label]) => {
        const active = activeTab === id;
        return `<button type="button" class="agy-tab-btn" data-tab="${id}" style="padding:7px 9px;font-size:12px;font-weight:${active ? '600' : '400'};color:${active ? '#ffffff' : '#a1a1aa'};background:${active ? 'rgba(255,255,255,0.08)' : 'transparent'};border:none;border-bottom:2px solid ${active ? accent : 'transparent'};border-radius:7px 7px 0 0;cursor:pointer;white-space:nowrap;">${label}</button>`;
      }).join('');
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

  function cardBox(title, subtitle, innerHtml) {
    return `
      <div style="border:1px solid rgba(255,255,255,0.1);background:rgba(20,23,34,0.72);border-radius:11px;padding:12px 13px;margin-bottom:12px;">
        ${title ? `<div style="font-size:13px;font-weight:600;color:#ffffff;margin-bottom:${subtitle ? '2px' : '10px'};">${title}</div>` : ''}
        ${subtitle ? `<div style="font-size:11.5px;color:#a1a1aa;margin-bottom:10px;line-height:1.4;">${subtitle}</div>` : ''}
        ${innerHtml}
      </div>
    `;
  }

  function sliderRow(id, label, min, max, val, unit, accent) {
    return `
      <div style="margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;font-size:12px;color:#d4d4d8;margin-bottom:4px;">
          <span>${label}</span>
          <span id="${id}-val" style="font-family:ui-monospace,Consolas,monospace;color:#ffffff;">${val}${unit}</span>
        </div>
        <input id="${id}" type="range" min="${min}" max="${max}" value="${val}" style="width:100%;cursor:pointer;accent-color:${accent};height:5px;" />
      </div>
    `;
  }

  function toggleRow(id, label, desc, checked, accent) {
    return `
      <label style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:7px 10px;border-radius:8px;background:rgba(0,0,0,0.28);border:1px solid rgba(255,255,255,0.08);margin-bottom:8px;cursor:pointer;">
        <div style="min-width:0;">
          <div style="font-size:12.5px;font-weight:500;color:#f4f4f5;">${label}</div>
          ${desc ? `<div style="font-size:11px;color:#a1a1aa;margin-top:1px;">${desc}</div>` : ''}
        </div>
        <input id="${id}" type="checkbox" ${checked ? 'checked' : ''} style="accent-color:${accent};width:15px;height:15px;cursor:pointer;flex-shrink:0;" />
      </label>
    `;
  }

  function renderActiveTab() {
    const body = document.getElementById('agy-theme-modal-body');
    if (!body) return;
    const tab = window.__AGY_STUDIO_TAB__ || 'wallpaper';
    const st = getState();
    const mainTheme = THEMES[st.themeName] || THEMES[DEFAULT_THEME_KEY] || {};
    const accent = (st.accentColor && /^#[0-9a-f]{6}$/i.test(st.accentColor)) ? st.accentColor : (mainTheme.primary || '#38bdf8');

    if (tab === 'wallpaper') renderWallpaperTab(body, st, mainTheme, accent);
    else if (tab === 'clock') renderClockTab(body, st, accent);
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
      opening: 'Đang mở cửa sổ Scene...',
      recording: 'Đang quay vòng lặp (không đổi Desktop)...',
      finalizing: 'Đang nén MP4 H.264...',
      cancelling: 'Đang hủy...',
      done: 'Hoàn tất ✓',
      error: 'Lỗi',
      cancelled: 'Đã hủy'
    };
    const convBanner = conv.running
      ? `
        <div style="margin-bottom:10px;padding:9px 11px;border-radius:9px;border:1px solid rgba(56,189,248,0.4);background:rgba(12,24,42,0.88);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
            <span style="font-size:11.5px;font-weight:600;color:#e0f2fe;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(conv.title || conv.id)} · ${conv.progress || 0}%</span>
            <button id="agy-we-cancel-btn" type="button" style="padding:2px 8px;border-radius:6px;border:1px solid rgba(248,113,113,0.45);background:rgba(239,68,68,0.18);color:#fca5a5;font-size:11px;cursor:pointer;">Hủy</button>
          </div>
          <div style="font-size:11px;color:#93c5fd;margin-bottom:5px;">${escapeHtml(stageLabels[conv.stage] || conv.stage)}</div>
          <div style="height:5px;border-radius:9999px;background:rgba(255,255,255,0.1);overflow:hidden;">
            <div style="height:100%;width:${Math.max(4, Math.min(100, Number(conv.progress) || 0))}%;background:${accent};transition:width 0.25s ease;"></div>
          </div>
        </div>
      `
      : (conv.error && conv.stage === 'error'
        ? `<div style="margin-bottom:8px;padding:7px 10px;border-radius:8px;border:1px solid rgba(239,68,68,0.4);background:rgba(69,10,10,0.55);color:#fecaca;font-size:11.5px;">Lỗi: ${escapeHtml(conv.error)}</div>`
        : '');

    const weCardsHtml = (!weState.installed && items.length === 0 && weState.loaded)
      ? `
        <div style="padding:12px;border-radius:10px;border:1px dashed rgba(56,189,248,0.4);background:rgba(14,24,42,0.55);font-size:12px;color:#e0f2fe;line-height:1.5;">
          <div style="font-weight:600;margin-bottom:4px;">Không tìm thấy Wallpaper Engine trên máy này</div>
          <div style="color:#a1a1aa;font-size:11.5px;margin-bottom:8px;">Không sao cả! Bạn vẫn có thể tải trực tiếp <b>Video (.mp4/.webm)</b> hoặc <b>Ảnh nền</b> từ máy lên để dùng làm nền động cho Antigravity trên Windows, macOS và Linux.</div>
          <button id="agy-no-we-upload-btn" type="button" style="padding:5px 11px;border-radius:7px;background:${accent};color:#090d16;font-weight:600;font-size:11.5px;border:none;cursor:pointer;">+ Tải Video / Ảnh từ máy lên ngay</button>
        </div>
      `
      : (filtered.length === 0
      ? `<div style="padding:14px;text-align:center;color:#a1a1aa;font-size:12px;">${weState.loaded ? 'Không tìm thấy wallpaper khớp bộ lọc.' : 'Đang quét thư viện Wallpaper Engine...'}</div>`
      : `
        <div style="display:grid;grid-template-columns:1fr;gap:10px;max-height:330px;overflow-y:auto;padding-right:2px;">
          ${filtered.map((it) => {
            const isSelected = Boolean(
              (st.weActiveId && st.weActiveId === it.id && (st.wpMode === 'video' || st.wpMode === 'web'))
              || (it.convertedUrl && st.wpMode === 'video' && isSameMediaUrl(st.customVideo, it.convertedUrl))
              || (it.directUrl && st.wpMode === 'web' && isSameMediaUrl(st.customWeb, it.directUrl))
              || (it.directUrl && st.wpMode === 'video' && isSameMediaUrl(st.customVideo, it.directUrl))
            );
            const thumbUrl = it.previewUrl && base ? `${base}/${it.previewUrl}` : '';
            const bannerBg = thumbUrl
              ? `linear-gradient(180deg, rgba(0,0,0,0.12) 0%, rgba(12,13,18,0.88) 100%), url('${sanitizeCssUrl(thumbUrl)}')`
              : 'linear-gradient(135deg, rgba(30,41,59,0.9), rgba(15,23,42,0.95))';
            const badgeText = it.kind === 'scene' ? (it.convertedUrl ? 'SCENE • MP4' : 'SCENE') : it.kind.toUpperCase();
            const clockTag = it.hasBuiltInClock ? `<span style="font-size:9.5px;padding:1.5px 6px;border-radius:9999px;background:rgba(245,158,11,0.28);border:1px solid rgba(251,191,36,0.5);color:#fef08a;font-weight:600;">Có đồng hồ</span>` : '';
            let actionBtn = '';
            if (it.kind === 'video' || it.kind === 'web' || it.convertedUrl) {
              actionBtn = `
                <div style="display:flex;gap:5px;flex-shrink:0;">
                  <button type="button" class="agy-we-apply-btn" data-id="${escapeHtml(it.id)}" style="padding:4px 10px;border-radius:7px;border:1px solid ${accent};background:${isSelected ? accent : 'rgba(255,255,255,0.08)'};color:${isSelected ? '#090d16' : '#f4f4f5'};font-size:11px;font-weight:600;cursor:pointer;">${isSelected ? 'Đang dùng ✓' : 'Áp dụng'}</button>
                  ${it.kind === 'scene' ? `<button type="button" class="agy-we-convert-btn" data-id="${escapeHtml(it.id)}" ${conv.running ? 'disabled' : ''} title="Quay lại vòng lặp" style="padding:4px 7px;border-radius:7px;border:1px solid rgba(255,255,255,0.16);background:rgba(255,255,255,0.05);color:#d4d4d8;font-size:11px;cursor:pointer;">↻</button>` : ''}
                </div>
              `;
            } else {
              const canConv = weState.exeFound && weState.ffmpegFound && !conv.running;
              actionBtn = `<button type="button" class="agy-we-convert-btn" data-id="${escapeHtml(it.id)}" ${canConv ? '' : 'disabled'} style="padding:4px 10px;border-radius:7px;border:1px solid rgba(251,191,36,0.45);background:rgba(245,158,11,0.18);color:#fde68a;font-size:11px;font-weight:500;cursor:${canConv ? 'pointer' : 'not-allowed'};opacity:${canConv ? '1' : '0.45'};flex-shrink:0;">Quay ${weState.durationSec}s → MP4</button>`;
            }
            return `
              <div style="border-radius:11px;border:${isSelected ? `1.5px solid #f4f4f5` : '1px solid rgba(255,255,255,0.14)'};background:rgba(12,13,18,0.92);overflow:hidden;display:flex;flex-direction:column;">
                <div style="height:76px;width:100%;background-image:${bannerBg};background-size:cover;background-position:center;background-repeat:no-repeat;position:relative;display:flex;align-items:flex-end;padding:8px 12px;">
                  <div style="position:absolute;top:7px;left:9px;display:flex;gap:5px;align-items:center;">
                    <span style="font-size:9.5px;font-weight:700;padding:1.5px 6px;border-radius:9999px;background:rgba(9,11,18,0.78);border:1px solid rgba(255,255,255,0.2);color:#e4e4e7;">${badgeText}</span>
                    ${clockTag}
                  </div>
                  <span style="position:relative;z-index:2;font-size:13px;font-weight:600;color:#ffffff;text-shadow:0 1px 6px rgba(0,0,0,0.9);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%;">${escapeHtml(it.title)}</span>
                </div>
                <div style="padding:8px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <span style="font-size:11px;color:#a1a1aa;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${it.kind === 'web' ? 'Web iframe • Độc lập Desktop' : (it.kind === 'video' ? 'Video stream • Độc lập Desktop' : (it.convertedUrl ? 'MP4 vòng lặp sẵn sàng' : 'Scene 3D/Shader • Cần quay MP4'))}</span>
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
      ${cardBox('Chế độ nền & Hiệu năng (Eco)', 'Tách biệt hoàn toàn với nền Desktop. Hỗ trợ video dài không tốn RAM.', `
        <div style="display:flex;gap:6px;margin-bottom:10px;">
          ${[['image', 'Ảnh tĩnh'], ['video', 'Video động'], ['web', 'Web WE']].map(([m, l]) => `
            <button type="button" class="agy-mode-pick" data-mode="${m}" style="flex:1;padding:6px 8px;border-radius:8px;font-size:12px;font-weight:${st.wpMode === m ? '600' : '400'};cursor:pointer;border:1px solid ${st.wpMode === m ? accent : 'rgba(255,255,255,0.12)'};background:${st.wpMode === m ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.28)'};color:${st.wpMode === m ? '#ffffff' : '#a1a1aa'};">${l}</button>
          `).join('')}
        </div>
        <div style="display:flex;gap:8px;margin-bottom:8px;">
          <label style="flex:1;text-align:center;padding:6px 10px;border-radius:8px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.16);color:#f4f4f5;font-size:12px;cursor:pointer;">
            + Tải Ảnh / Video dài (tới 500 MB)
            <input id="agy-wp-upload" type="file" accept="image/*,video/mp4,video/webm,video/quicktime,video/*" style="display:none;" />
          </label>
        </div>
        <div style="margin-bottom:10px;padding:7px 10px;border-radius:8px;border:1px solid rgba(245,158,11,0.3);background:rgba(245,158,11,0.09);color:#fde68a;font-size:11px;line-height:1.45;">
          ⚠ <b>Lưu ý tài nguyên:</b> Video 4K/60fps, video dung lượng lớn (&gt;50 MB) hoặc WebGL nặng có thể tăng mức dùng GPU/pin trên máy cấu hình thấp. Khuyên bật <b>Eco Mode</b> bên dưới (hoặc dùng <b>Safe Mode</b> nếu thấy giật).
        </div>
        ${toggleRow('agy-wp-toggle', 'Bật hình nền tùy chỉnh', '', st.wpEnabled, accent)}
        ${toggleRow('agy-eco-blur-toggle', 'Eco Mode: Tự dừng video khi chuyển app khác', 'Giảm GPU về 0% khi bạn rời cửa sổ Antigravity', st.ecoPauseOnBlur, accent)}
        ${sliderRow('agy-dim-slider', 'Độ tối nền (Dimming)', 15, 92, st.dimming, '%', accent)}
        ${sliderRow('agy-blur-slider', 'Độ mờ kính Pre-baked (120fps)', 0, 16, st.glassBlur, 'px', accent)}
      `)}

      ${cardBox('Wallpaper Engine Studio', 'Độc lập Desktop · Hỗ trợ quay Scene dài tới 60s với preset tiết kiệm GPU.', `
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <input id="agy-we-search" type="text" value="${escapeHtml(weState.search)}" placeholder="Tìm wallpaper..." style="flex:1;padding:5px 9px;border-radius:7px;background:rgba(0,0,0,0.38);border:1px solid rgba(255,255,255,0.14);color:#f4f4f5;font-size:12px;" />
          <button id="agy-we-refresh-btn" type="button" style="padding:5px 9px;border-radius:7px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.14);color:#f4f4f5;font-size:11.5px;cursor:pointer;">↻</button>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;">
          <select id="agy-we-dur" style="background:rgba(0,0,0,0.45);color:#f4f4f5;border:1px solid rgba(255,255,255,0.14);border-radius:7px;padding:4px 7px;font-size:11.5px;">
            ${[6, 10, 15, 30, 60].map((s) => `<option value="${s}" ${weState.durationSec === s ? 'selected' : ''}>Quay Scene: ${s} giây</option>`).join('')}
          </select>
          <select id="agy-we-qual" style="background:rgba(0,0,0,0.45);color:#f4f4f5;border:1px solid rgba(255,255,255,0.14);border-radius:7px;padding:4px 7px;font-size:11.5px;">
            <option value="eco" ${weState.quality === 'eco' ? 'selected' : ''}>Eco (720p · 24fps)</option>
            <option value="balanced" ${weState.quality === 'balanced' ? 'selected' : ''}>Cân bằng (720p · 30fps)</option>
            <option value="hd" ${weState.quality === 'hd' ? 'selected' : ''}>HD (1080p · 30fps)</option>
          </select>
        </div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:9px;">
          ${[['all', `Tất cả (${counts.all})`], ['scene', `Scene (${counts.scene})`], ['video', `Video (${counts.video})`], ['web', `Web (${counts.web})`], ['ready', `Sẵn sàng (${counts.ready})`]].map(([k, l]) => `
            <button type="button" class="agy-we-filter-btn" data-filter="${k}" style="padding:3px 8px;border-radius:6px;font-size:11px;cursor:pointer;border:1px solid ${weState.filter === k ? accent : 'rgba(255,255,255,0.12)'};background:${weState.filter === k ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.28)'};color:${weState.filter === k ? '#ffffff' : '#a1a1aa'};">${l}</button>
          `).join('')}
        </div>
        ${convBanner}
        ${weCardsHtml}
      `)}

      ${cardBox('Theme Presets & Media đã lưu', '', `
        <div style="display:grid;grid-template-columns:1fr;gap:10px;margin-bottom:${savedList.length && !isWeb ? '12px' : '0'};">
          ${THEME_KEYS.map((name) => {
            const th = THEMES[name];
            const sel = name === st.themeName && !st.customVideo && !st.customWp && !st.customWeb;
            const wpThumb = resolveMediaUrl(th.wallpaper);
            const thumbBg = wpThumb
              ? `linear-gradient(180deg, rgba(0,0,0,0.12) 0%, rgba(12,13,18,0.88) 100%), url('${sanitizeCssUrl(wpThumb)}')`
              : (th.pureBg || th.bg);
            return `
              <button type="button" class="agy-preset-pick" data-name="${escapeHtml(name)}" style="text-align:left;padding:0;border-radius:11px;border:${sel ? '1.5px solid #f4f4f5' : '1px solid rgba(255,255,255,0.14)'};background:rgba(12,13,18,0.92);overflow:hidden;cursor:pointer;display:flex;flex-direction:column;width:100%;">
                <div style="height:72px;width:100%;background-image:${thumbBg};background-size:cover;background-position:${th.bgPosition || 'center'};background-repeat:no-repeat;position:relative;display:flex;align-items:flex-end;padding:8px 12px;">
                  <span style="font-size:13.5px;font-weight:600;color:#ffffff;text-shadow:0 1px 6px rgba(0,0,0,0.85);">${escapeHtml(name)}</span>
                </div>
                <div style="padding:8px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;">
                  <span style="font-size:11.5px;color:#a1a1aa;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(th.concept || (th.wallpaperVideo ? 'Live Video' : 'Static Preset'))}</span>
                  <span style="flex-shrink:0;">${sel ? CHECK_SVG : ''}</span>
                </div>
              </button>
            `;
          }).join('')}
        </div>
        ${(!isWeb && savedList.length > 0) ? `
          <div style="font-size:11.5px;color:#a1a1aa;margin-bottom:6px;">${isVid ? 'Video đã lưu / đã convert:' : 'Ảnh đã lưu:'}</div>
          <div style="display:flex;flex-direction:column;gap:6px;max-height:150px;overflow-y:auto;">
            ${savedList.map((it) => {
              const sel = isVid ? isSameMediaUrl(st.customVideo, it.url) : isSameMediaUrl(st.customWp, it.url);
              return `
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:6px 8px;border-radius:8px;border:${sel ? `1px solid ${accent}` : '1px solid rgba(255,255,255,0.1)'};background:rgba(0,0,0,0.3);">
                  <button type="button" class="agy-saved-pick" data-url="${escapeHtml(it.url)}" data-kind="${isVid ? 'video' : 'image'}" style="flex:1;text-align:left;background:none;border:none;color:${sel ? '#ffffff' : '#d4d4d8'};font-size:11.5px;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(it.name || deriveMediaName(it.url))}</button>
                  <button type="button" class="agy-saved-del" data-url="${escapeHtml(it.url)}" data-kind="${isVid ? 'video' : 'image'}" style="background:none;border:none;color:#fca5a5;font-size:12px;cursor:pointer;padding:0 4px;">✕</button>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
      `)}
    `;

    body.querySelectorAll('.agy-mode-pick').forEach((b) => b.addEventListener('click', () => {
      applyTheme({ wpMode: b.dataset.mode, wpEnabled: true });
      renderActiveTab();
    }));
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
    body.querySelector('#agy-no-we-upload-btn')?.addEventListener('click', () => {
      body.querySelector('#agy-wp-upload')?.click();
    });
    body.querySelector('#agy-wp-upload')?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const isVideo = (file.type && file.type.startsWith('video/')) || /\.(mp4|webm|mov|m4v)$/i.test(file.name || '');
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      const heavyWarn = (isVideo && file.size > 35 * 1024 * 1024)
        ? ` ⚠ File lớn (${mb} MB) có thể tốn GPU/pin — nên bật Eco Mode.`
        : '';
      setStatusMsg((isVideo ? `Đang stream nạp video (${mb} MB)...` : 'Đang nén WebP & nạp ảnh...') + heavyWarn);
      const prepared = isVideo ? file : await compressWallpaperImageFile(file, 2560);
      const uploaded = await uploadMediaToServer(prepared, isVideo ? 'custom.mp4' : 'custom.webp');
      if (uploaded && uploaded.url) {
        upsertSavedMedia(isVideo ? 'video' : 'image', { url: uploaded.url, name: uploaded.name || prepared.name });
        if (isVideo) {
          applyTheme({ wpMode: 'video', customVideo: uploaded.url, customWeb: '', weActiveId: '', weActiveHasClock: false, wpEnabled: true });
        } else {
          applyTheme({ wpMode: 'image', customWp: uploaded.url, customWeb: '', weActiveId: '', weActiveHasClock: false, wpEnabled: true });
        }
        setStatusMsg(`Đã nạp "${uploaded.name || prepared.name}" ✓`);
        renderActiveTab();
      } else {
        setStatusMsg('Không tải được file (vượt 500 MB hoặc Media Server chưa phản hồi).');
      }
      e.target.value = '';
    });
    body.querySelector('#agy-we-search')?.addEventListener('input', (e) => {
      weState.search = e.target.value;
      renderActiveTab();
      const inp = body.querySelector('#agy-we-search');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    body.querySelector('#agy-we-refresh-btn')?.addEventListener('click', () => refreshAllServerData(true));
    body.querySelector('#agy-we-dur')?.addEventListener('change', (e) => {
      weState.durationSec = parseInt(e.target.value, 10) || 10;
      renderActiveTab();
    });
    body.querySelector('#agy-we-qual')?.addEventListener('change', (e) => {
      weState.quality = e.target.value || 'balanced';
      renderActiveTab();
    });
    body.querySelectorAll('.agy-we-filter-btn').forEach((b) => b.addEventListener('click', () => {
      weState.filter = b.dataset.filter || 'all';
      renderActiveTab();
    }));
    body.querySelector('#agy-we-cancel-btn')?.addEventListener('click', async () => {
      const b = mediaBase();
      if (b) { try { await fetch(`${b}/we/convert_cancel`, { method: 'POST' }); } catch (e) {} }
      setStatusMsg('Đang hủy quay Scene...');
    });
    body.querySelectorAll('.agy-we-apply-btn').forEach((btn) => btn.addEventListener('click', () => {
      const item = items.find((x) => x.id === btn.dataset.id);
      if (!item) return;
      const hasClk = Boolean(item.hasBuiltInClock);
      if (item.kind === 'web' && item.directUrl) {
        applyTheme({ wpMode: 'web', customWeb: item.directUrl, customVideo: '', weActiveId: item.id, weActiveHasClock: hasClk, wpEnabled: true });
      } else if (item.kind === 'video' && item.directUrl) {
        applyTheme({ wpMode: 'video', customVideo: item.directUrl, customWeb: '', weActiveId: item.id, weActiveHasClock: hasClk, wpEnabled: true });
      } else if (item.convertedUrl) {
        applyTheme({ wpMode: 'video', customVideo: item.convertedUrl, customWeb: '', weActiveId: item.id, weActiveHasClock: hasClk, wpEnabled: true });
      }
      setStatusMsg(hasClk ? `Đang dùng "${item.title}" (tự ẩn đồng hồ phụ vì nền đã có đồng hồ) ✓` : `Đang dùng "${item.title}" ✓`);
      renderActiveTab();
    }));
    body.querySelectorAll('.agy-we-convert-btn').forEach((btn) => btn.addEventListener('click', () => {
      const item = items.find((x) => x.id === btn.dataset.id);
      if (item) startWeConvert(item);
    }));
    body.querySelectorAll('.agy-preset-pick').forEach((btn) => btn.addEventListener('click', () => {
      const name = btn.dataset.name;
      const th = THEMES[name] || {};
      applyTheme({
        themeName: name,
        bubbleName: name,
        wpMode: th.wallpaperVideo ? 'video' : 'image',
        customWp: '',
        customVideo: '',
        customWeb: '',
        weActiveId: '',
        weActiveHasClock: false,
        wpEnabled: true
      });
      renderShell();
    }));
    body.querySelectorAll('.agy-saved-pick').forEach((btn) => btn.addEventListener('click', () => {
      const url = btn.dataset.url;
      const kind = btn.dataset.kind;
      if (kind === 'video') applyTheme({ wpMode: 'video', customVideo: url, customWeb: '', weActiveId: '', weActiveHasClock: false, wpEnabled: true });
      else applyTheme({ wpMode: 'image', customWp: url, customWeb: '', weActiveId: '', weActiveHasClock: false, wpEnabled: true });
      renderActiveTab();
    }));
    body.querySelectorAll('.agy-saved-del').forEach((btn) => btn.addEventListener('click', () => {
      deleteSavedMediaItem(btn.dataset.kind, btn.dataset.url, () => renderActiveTab());
    }));
  }

  function renderClockTab(body, st, accent) {
    const weClockNotice = (st.weActiveHasClock && st.clockAutoHideWe && (st.wpMode === 'video' || st.wpMode === 'web'))
      ? `<div style="margin-bottom:10px;padding:8px 10px;border-radius:8px;border:1px solid rgba(245,158,11,0.4);background:rgba(245,158,11,0.12);color:#fde68a;font-size:11.5px;">Nền Wallpaper Engine hiện tại đã có sẵn đồng hồ, nên đồng hồ Antigravity đang tự ẩn để tránh chồng chữ. Bạn có thể tắt mục Tự ẩn bên dưới nếu vẫn muốn hiện.</div>`
      : '';

    body.innerHTML = `
      ${weClockNotice}
      ${cardBox('Widget Thời gian (Đồng hồ)', 'Tự dừng cập nhật khi ẩn cửa sổ (0% CPU nền).', `
        ${toggleRow('agy-clk-en', 'Hiển thị Đồng hồ', 'Hiển thị giờ & ngày trực tiếp trên giao diện Antigravity', st.clockEnabled, accent)}
        ${toggleRow('agy-clk-autohide', 'Tự ẩn khi nền WE đã có đồng hồ', 'Tránh trùng 2 đồng hồ trên cùng màn hình', st.clockAutoHideWe, accent)}
        <div style="margin-top:8px;margin-bottom:10px;">
          <div style="font-size:12px;color:#d4d4d8;margin-bottom:5px;">Vị trí hiển thị</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
            ${[['center', 'Giữa màn trống'], ['top-right', 'Góc trên phải'], ['above-chat', 'Góc dưới phải']].map(([pos, label]) => `
              <button type="button" class="agy-clk-pos" data-pos="${pos}" style="padding:6px 6px;border-radius:8px;font-size:11.5px;cursor:pointer;border:1px solid ${st.clockPosition === pos ? accent : 'rgba(255,255,255,0.12)'};background:${st.clockPosition === pos ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.28)'};color:${st.clockPosition === pos ? '#ffffff' : '#a1a1aa'};font-weight:${st.clockPosition === pos ? '600' : '400'};">${label}</button>
            `).join('')}
          </div>
        </div>
        <div style="margin-bottom:10px;">
          <div style="font-size:12px;color:#d4d4d8;margin-bottom:5px;">Phong cách hiển thị</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
            ${[['minimal', 'Minimal'], ['glass', 'Glass Pill'], ['neon', 'Neon Accent']].map(([styleKey, label]) => `
              <button type="button" class="agy-clk-style" data-style="${styleKey}" style="padding:6px 6px;border-radius:8px;font-size:11.5px;cursor:pointer;border:1px solid ${st.clockStyle === styleKey ? accent : 'rgba(255,255,255,0.12)'};background:${st.clockStyle === styleKey ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.28)'};color:${st.clockStyle === styleKey ? '#ffffff' : '#a1a1aa'};font-weight:${st.clockStyle === styleKey ? '600' : '400'};">${label}</button>
            `).join('')}
          </div>
        </div>
        ${toggleRow('agy-clk-24h', 'Định dạng 24 giờ', 'Tắt để dùng 12h AM/PM', st.clockFormat24, accent)}
        ${toggleRow('agy-clk-sec', 'Hiển thị giây (:ss)', '', st.clockShowSeconds, accent)}
        ${toggleRow('agy-clk-date', 'Hiển thị thứ & ngày tháng', '', st.clockShowDate, accent)}
        ${sliderRow('agy-clk-size', 'Cỡ chữ đồng hồ', 14, 64, st.clockSize, 'px', accent)}
        ${sliderRow('agy-clk-opa', 'Độ rõ đồng hồ', 30, 100, st.clockOpacity, '%', accent)}
      `)}
    `;

    body.querySelector('#agy-clk-en')?.addEventListener('change', (e) => { applyTheme({ clockEnabled: e.target.checked }); renderActiveTab(); });
    body.querySelector('#agy-clk-autohide')?.addEventListener('change', (e) => { applyTheme({ clockAutoHideWe: e.target.checked }); renderActiveTab(); });
    body.querySelectorAll('.agy-clk-pos').forEach((b) => b.addEventListener('click', () => { applyTheme({ clockPosition: b.dataset.pos }); renderActiveTab(); }));
    body.querySelectorAll('.agy-clk-style').forEach((b) => b.addEventListener('click', () => { applyTheme({ clockStyle: b.dataset.style }); renderActiveTab(); }));
    body.querySelector('#agy-clk-24h')?.addEventListener('change', (e) => applyTheme({ clockFormat24: e.target.checked }));
    body.querySelector('#agy-clk-sec')?.addEventListener('change', (e) => applyTheme({ clockShowSeconds: e.target.checked }));
    body.querySelector('#agy-clk-date')?.addEventListener('change', (e) => applyTheme({ clockShowDate: e.target.checked }));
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
      ${cardBox('Thanh Chat (Composer)', 'Tùy chỉnh khung nhập liệu trực tiếp mà không ảnh hưởng phím tắt.', `
        <div style="margin-bottom:10px;">
          <div style="font-size:12px;color:#d4d4d8;margin-bottom:5px;">Kiểu khung Composer</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            ${Object.entries(INPUT_STYLES).map(([k, item]) => `
              <button type="button" class="agy-input-pick" data-style="${k}" style="text-align:left;padding:7px 9px;border-radius:8px;cursor:pointer;border:1px solid ${st.inputStyle === k ? accent : 'rgba(255,255,255,0.12)'};background:${st.inputStyle === k ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.28)'};">
                <div style="font-size:12px;font-weight:600;color:#ffffff;">${escapeHtml(item.label)}</div>
              </button>
            `).join('')}
          </div>
        </div>
        <div style="margin-bottom:10px;">
          <div style="font-size:12px;color:#d4d4d8;margin-bottom:5px;">Độ rộng Thanh Chat</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
            ${[['compact', 'Gọn (680px)'], ['normal', 'Chuẩn (860px)'], ['wide', 'Rộng (100%)']].map(([w, l]) => `
              <button type="button" class="agy-comp-w" data-w="${w}" style="padding:6px 6px;border-radius:8px;font-size:11.5px;cursor:pointer;border:1px solid ${st.composerWidth === w ? accent : 'rgba(255,255,255,0.12)'};background:${st.composerWidth === w ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.28)'};color:${st.composerWidth === w ? '#ffffff' : '#a1a1aa'};">${l}</button>
            `).join('')}
          </div>
        </div>
        ${sliderRow('agy-comp-rad', 'Bo góc Thanh Chat', 4, 28, st.composerRadius, 'px', accent)}
        ${sliderRow('agy-comp-opa', 'Độ đục nền Thanh Chat', 20, 98, st.composerOpacity, '%', accent)}
        ${toggleRow('agy-comp-glow', 'Phát sáng viền (Glow)', 'Tạo quầng sáng quanh thanh chat & bong bóng', st.composerGlow, accent)}
      `)}

      ${cardBox('Màu nhấn toàn cục (Accent Color)', 'Đổi màu viền, nút và hiệu ứng Neon đồng bộ toàn bộ giao diện.', `
        <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
          ${ACCENT_PRESETS.map((hex) => `
            <button type="button" class="agy-acc-pick" data-hex="${hex}" style="width:26px;height:26px;border-radius:9999px;background:${hex};border:2px solid ${st.accentColor.toLowerCase() === hex ? '#ffffff' : 'transparent'};cursor:pointer;"></button>
          `).join('')}
          <input id="agy-acc-custom" type="color" value="${/^#[0-9a-f]{6}$/i.test(st.accentColor) ? st.accentColor : accent}" title="Chọn màu bất kỳ" style="width:28px;height:28px;border:none;background:none;cursor:pointer;padding:0;" />
          <button id="agy-acc-reset" type="button" style="padding:4px 8px;border-radius:6px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.14);color:#d4d4d8;font-size:11px;cursor:pointer;">Theo Preset</button>
        </div>
      `)}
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
    body.querySelector('#agy-acc-custom')?.addEventListener('input', (e) => { applyTheme({ accentColor: e.target.value }, { debounceSave: true }); });
    body.querySelector('#agy-acc-reset')?.addEventListener('click', () => { applyTheme({ accentColor: '' }); renderShell(); });
  }

  function renderUiTab(body, st, mainTheme, accent) {
    const effUserAv = st.userAvatar === 'none' ? '' : (st.userAvatar || mainTheme.userAvatar || '');
    const effAgentAv = st.agentAvatar === 'none' ? '' : (st.agentAvatar || mainTheme.agentAvatar || '');

    body.innerHTML = `
      ${cardBox('Tin nhắn, Thẻ AI & Sidebar', 'Cân chỉnh độ dễ đọc và độ trong suốt từng lớp giao diện.', `
        ${sliderRow('agy-bub-rad', 'Bo góc Bong bóng & Thẻ AI', 4, 24, st.bubbleRadius, 'px', accent)}
        ${sliderRow('agy-ai-opa', 'Độ đục nền Thẻ trả lời AI', 25, 95, st.aiCardOpacity, '%', accent)}
        ${sliderRow('agy-chat-fs', 'Cỡ chữ nội dung Chat', 13, 18, st.chatFontSize, 'px', accent)}
        ${sliderRow('agy-side-opa', 'Độ đục nền Sidebar', 20, 95, st.sidebarOpacity, '%', accent)}
        ${toggleRow('agy-orn-toggle', 'Hiển thị Sticker & Hoa văn góc', 'Tắt để khung chat và bong bóng tối giản nhất', st.showOrnaments, accent)}
      `)}

      ${cardBox('Phong cách Bong bóng User', '', `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          ${THEME_KEYS.map((name) => `
            <button type="button" class="agy-bub-pick" data-name="${escapeHtml(name)}" style="padding:7px 9px;border-radius:8px;text-align:left;cursor:pointer;border:1px solid ${st.bubbleName === name ? accent : 'rgba(255,255,255,0.12)'};background:${st.bubbleName === name ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.28)'};color:#f4f4f5;font-size:12px;font-weight:${st.bubbleName === name ? '600' : '400'};">${escapeHtml(name)}</button>
          `).join('')}
        </div>
      `)}

      ${cardBox('Ảnh đại diện Chat (Avatar)', 'Tự nén WebP nhẹ RAM.', `
        <div style="display:flex;justify-content:space-between;gap:10px;margin-bottom:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:7px;">
            <div style="width:28px;height:28px;border-radius:${st.avatarRadius}%;border:1.5px solid ${accent};background:rgba(255,255,255,0.06) ${effUserAv ? `url('${sanitizeCssUrl(resolveMediaUrl(effUserAv))}') center/cover` : ''};display:flex;align-items:center;justify-content:center;font-size:10px;">${effUserAv ? '' : 'U'}</div>
            <label style="padding:4px 8px;border-radius:6px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.14);font-size:11.5px;cursor:pointer;">User<input id="agy-user-av-up" type="file" accept="image/*" style="display:none;" /></label>
            <button id="agy-user-av-off" type="button" style="padding:4px 7px;border-radius:6px;background:none;border:1px solid rgba(255,255,255,0.14);color:#a1a1aa;font-size:11px;cursor:pointer;">Tắt</button>
          </div>
          <div style="display:flex;align-items:center;gap:7px;">
            <div style="width:28px;height:28px;border-radius:${st.avatarRadius}%;border:1.5px solid ${accent};background:rgba(255,255,255,0.06) ${effAgentAv ? `url('${sanitizeCssUrl(resolveMediaUrl(effAgentAv))}') center/cover` : ''};display:flex;align-items:center;justify-content:center;font-size:10px;">${effAgentAv ? '' : 'AI'}</div>
            <label style="padding:4px 8px;border-radius:6px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.14);font-size:11.5px;cursor:pointer;">Agent<input id="agy-agent-av-up" type="file" accept="image/*" style="display:none;" /></label>
            <button id="agy-agent-av-off" type="button" style="padding:4px 7px;border-radius:6px;background:none;border:1px solid rgba(255,255,255,0.14);color:#a1a1aa;font-size:11px;cursor:pointer;">Tắt</button>
          </div>
        </div>
        ${sliderRow('agy-av-sz', 'Kích thước Avatar', 22, 52, st.avatarSize, 'px', accent)}
        ${sliderRow('agy-av-rd', 'Bo tròn Avatar', 0, 50, st.avatarRadius, '%', accent)}
      `)}
    `;

    body.querySelector('#agy-bub-rad')?.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      body.querySelector('#agy-bub-rad-val').textContent = `${v}px`;
      applyTheme({ bubbleRadius: v }, { debounceSave: true });
    });
    body.querySelector('#agy-ai-opa')?.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      body.querySelector('#agy-ai-opa-val').textContent = `${v}%`;
      applyTheme({ aiCardOpacity: v }, { debounceSave: true });
    });
    body.querySelector('#agy-chat-fs')?.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      body.querySelector('#agy-chat-fs-val').textContent = `${v}px`;
      applyTheme({ chatFontSize: v }, { debounceSave: true });
    });
    body.querySelector('#agy-side-opa')?.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      body.querySelector('#agy-side-opa-val').textContent = `${v}%`;
      applyTheme({ sidebarOpacity: v }, { debounceSave: true });
    });
    body.querySelector('#agy-orn-toggle')?.addEventListener('change', (e) => applyTheme({ showOrnaments: e.target.checked }));
    body.querySelectorAll('.agy-bub-pick').forEach((b) => b.addEventListener('click', () => { applyTheme({ bubbleName: b.dataset.name }); renderActiveTab(); }));
    body.querySelector('#agy-user-av-up')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (f) compressAvatarFile(f, (u) => { applyTheme({ userAvatar: u }); renderActiveTab(); });
    });
    body.querySelector('#agy-agent-av-up')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (f) compressAvatarFile(f, (u) => { applyTheme({ agentAvatar: u }); renderActiveTab(); });
    });
    body.querySelector('#agy-user-av-off')?.addEventListener('click', () => { applyTheme({ userAvatar: 'none' }); renderActiveTab(); });
    body.querySelector('#agy-agent-av-off')?.addEventListener('click', () => { applyTheme({ agentAvatar: 'none' }); renderActiveTab(); });
    body.querySelector('#agy-av-sz')?.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      body.querySelector('#agy-av-sz-val').textContent = `${v}px`;
      applyTheme({ avatarSize: v }, { debounceSave: true });
    });
    body.querySelector('#agy-av-rd')?.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      body.querySelector('#agy-av-rd-val').textContent = `${v}%`;
      applyTheme({ avatarRadius: v }, { debounceSave: true });
    });
  }

  function renderFxTab(body, st, accent) {
    const voices = getMediaLibrary('audio');
    body.innerHTML = `
      ${cardBox('Hiệu ứng & Màn hình khởi động', '', `
        ${toggleRow('agy-fx-boot', 'Boot Intro + Voice', '', st.bootIntro, accent)}
        ${toggleRow('agy-fx-sketch', 'Hiệu ứng Vẽ nét → Loang màu', '', st.sketchReveal, accent)}
        ${toggleRow('agy-fx-greet', 'Câu chào Custom (Font Mali)', '', st.tawaGreeting, accent)}
        ${toggleRow('agy-fx-tvoice', 'Voice báo hoàn thành Task', '', st.taskVoiceEnabled, accent)}
        <div style="display:flex;gap:6px;margin-top:8px;">
          <button id="agy-replay-boot" type="button" style="flex:1;padding:6px;border-radius:7px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.14);color:#f4f4f5;font-size:11.5px;cursor:pointer;">Replay Intro</button>
          <button id="agy-replay-rev" type="button" style="flex:1;padding:6px;border-radius:7px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.14);color:#f4f4f5;font-size:11.5px;cursor:pointer;">Replay Vẽ Nền</button>
        </div>
      `)}

      ${cardBox('Voice xong Task & Câu chào', '', `
        ${sliderRow('agy-tv-vol', 'Âm lượng Voice', 0, 100, st.taskVoiceVol, '%', accent)}
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <button id="agy-tv-test" type="button" style="padding:5px 9px;border-radius:7px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.14);color:#f4f4f5;font-size:11.5px;cursor:pointer;">🎲 Test Voice</button>
          <label style="padding:5px 9px;border-radius:7px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.14);color:#f4f4f5;font-size:11.5px;cursor:pointer;">+ Thêm Voice<input id="agy-tv-up" type="file" multiple accept="audio/*" style="display:none;" /></label>
        </div>
        ${voices.length ? `<div style="display:flex;flex-direction:column;gap:4px;max-height:90px;overflow-y:auto;margin-bottom:10px;">
          ${voices.map((v) => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 8px;border-radius:6px;background:rgba(0,0,0,0.3);font-size:11.5px;">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(v.name || deriveMediaName(v.url))}</span>
              <button type="button" class="agy-tv-del" data-url="${escapeHtml(v.url)}" style="background:none;border:none;color:#fca5a5;cursor:pointer;">✕</button>
            </div>
          `).join('')}
        </div>` : ''}
        <textarea id="agy-greet-txt" rows="3" placeholder="Câu chào riêng (mỗi dòng 1 câu)..." style="width:100%;background:rgba(0,0,0,0.38);color:#f4f4f5;border:1px solid rgba(255,255,255,0.14);border-radius:7px;padding:7px;font-size:11.5px;resize:vertical;">${escapeHtml((st.customGreetings || []).join('\n'))}</textarea>
        <div style="display:flex;justify-content:flex-end;margin-top:6px;">
          <button id="agy-greet-save" type="button" style="padding:5px 11px;border-radius:7px;background:${accent};color:#090d16;font-weight:600;font-size:11.5px;border:none;cursor:pointer;">Lưu câu chào</button>
        </div>
      `)}

      ${cardBox('Tự động cập nhật (Auto-Update + Rollback)', 'Tự động sao lưu config & dist trước khi cập nhật; tự hoàn tác nếu gặp lỗi để không xung đột Antigravity.', `
        <div id="agy-upd-info" style="font-size:11.5px;color:#d4d4d8;margin-bottom:8px;line-height:1.45;">
          ${weState.updateInfo
            ? (weState.updateInfo.updateAvailable
              ? `Có phiên bản mới <b>${escapeHtml(weState.updateInfo.remoteCommit || '')}</b> (hiện tại: ${escapeHtml(weState.updateInfo.currentCommit || '')}) — ${escapeHtml(weState.updateInfo.latestSummary || '')}`
              : (weState.updateInfo.reason ? escapeHtml(weState.updateInfo.reason) : `Đang ở bản mới nhất (${escapeHtml(weState.updateInfo.currentCommit || weState.updateInfo.version || 'v1')}) ✓`))
            : 'Bấm "Kiểm tra bản mới" để đối chiếu với GitHub.'}
        </div>
        <div style="display:flex;gap:6px;">
          <button id="agy-upd-check" type="button" ${weState.updating ? 'disabled' : ''} style="flex:1;padding:6px;border-radius:7px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.16);color:#f4f4f5;font-size:11.5px;cursor:pointer;">Kiểm tra bản mới</button>
          <button id="agy-upd-apply" type="button" ${(weState.updating || !(weState.updateInfo && weState.updateInfo.updateAvailable)) ? 'disabled' : ''} style="flex:1;padding:6px;border-radius:7px;background:${(weState.updateInfo && weState.updateInfo.updateAvailable) ? accent : 'rgba(255,255,255,0.06)'};color:${(weState.updateInfo && weState.updateInfo.updateAvailable) ? '#090d16' : '#71717a'};font-weight:600;font-size:11.5px;border:none;cursor:${(weState.updateInfo && weState.updateInfo.updateAvailable) ? 'pointer' : 'not-allowed'};">Cập nhật an toàn</button>
        </div>
      `)}

      ${cardBox('Sao lưu JSON & Khôi phục', '', `
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <button id="agy-exp-json" type="button" style="flex:1;padding:6px;border-radius:7px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.14);color:#f4f4f5;font-size:11.5px;cursor:pointer;">Export JSON</button>
          <button id="agy-reset-all" type="button" style="flex:1;padding:6px;border-radius:7px;background:rgba(239,68,68,0.15);border:1px solid rgba(239,68,68,0.4);color:#fca5a5;font-size:11.5px;cursor:pointer;">Reset mặc định</button>
        </div>
        <textarea id="agy-imp-txt" rows="3" placeholder="Dán JSON cấu hình vào đây để Import..." style="width:100%;background:rgba(0,0,0,0.38);color:#f4f4f5;border:1px solid rgba(255,255,255,0.14);border-radius:7px;padding:7px;font-family:monospace;font-size:11px;resize:vertical;"></textarea>
        <div style="display:flex;justify-content:flex-end;margin-top:6px;">
          <button id="agy-imp-apply" type="button" style="padding:5px 11px;border-radius:7px;background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.2);color:#ffffff;font-size:11.5px;cursor:pointer;">Apply JSON</button>
        </div>
      `)}
    `;

    body.querySelector('#agy-fx-boot')?.addEventListener('change', (e) => applyTheme({ bootIntro: e.target.checked }));
    body.querySelector('#agy-fx-sketch')?.addEventListener('change', (e) => applyTheme({ sketchReveal: e.target.checked }));
    body.querySelector('#agy-fx-greet')?.addEventListener('change', (e) => applyTheme({ tawaGreeting: e.target.checked }));
    body.querySelector('#agy-fx-tvoice')?.addEventListener('change', (e) => applyTheme({ taskVoiceEnabled: e.target.checked }));
    body.querySelector('#agy-replay-boot')?.addEventListener('click', () => { closeDrawer(); mountBootSequence(true); });
    body.querySelector('#agy-replay-rev')?.addEventListener('click', () => { closeDrawer(); setTimeout(() => triggerSketchBloomReveal(false), 120); });
    body.querySelector('#agy-tv-vol')?.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      body.querySelector('#agy-tv-vol-val').textContent = `${v}%`;
      applyTheme({ taskVoiceVol: v }, { debounceSave: true });
    });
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
    body.querySelector('#agy-upd-check')?.addEventListener('click', async () => {
      const b = mediaBase();
      if (!b) return;
      setStatusMsg('Đang kiểm tra bản cập nhật từ GitHub...');
      try {
        const resp = await fetch(`${b}/we/update_check`);
        const info = await resp.json();
        weState.updateInfo = info;
        setStatusMsg(info.updateAvailable ? `Có bản cập nhật mới (${info.remoteCommit})!` : 'Đang dùng bản mới nhất ✓');
        renderActiveTab();
      } catch (err) {
        setStatusMsg(`Lỗi kiểm tra cập nhật: ${err.message}`);
      }
    });
    body.querySelector('#agy-upd-apply')?.addEventListener('click', async () => {
      const b = mediaBase();
      if (!b) return;
      weState.updating = true;
      setStatusMsg('Đang sao lưu & cập nhật an toàn (có Auto-Rollback)...');
      renderActiveTab();
      try {
        const resp = await fetch(`${b}/we/update_apply`, { method: 'POST' });
        const info = await resp.json();
        weState.updating = false;
        if (info && info.ok) {
          weState.updateInfo = { ...weState.updateInfo, updateAvailable: false, currentCommit: info.newCommit };
          setStatusMsg(info.message || 'Cập nhật hoàn tất ✓');
        } else {
          setStatusMsg(`Cập nhật thất bại${info && info.rolledBack ? ' (đã tự Rollback an toàn)' : ''}: ${(info && info.error) || 'Unknown error'}`);
        }
        renderActiveTab();
      } catch (err) {
        weState.updating = false;
        setStatusMsg(`Lỗi cập nhật: ${err.message}`);
        renderActiveTab();
      }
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
        for (const k of allowedKeys) {
          if (parsed[k] !== undefined) safeObj[k] = parsed[k];
        }
        if (typeof safeObj.customWeb === 'string' && safeObj.customWeb.trim() !== '') {
          const cw = safeObj.customWeb.trim();
          if (!/^(?:we\/file\/|https?:\/\/127\.0\.0\.1:\d+\/we\/file\/)/i.test(cw)) {
            throw new Error('customWeb chỉ chấp nhận đường dẫn Wallpaper Engine cục bộ');
          }
        }
        applyTheme(safeObj);
        setStatusMsg('Đã áp dụng cấu hình JSON ✓');
        renderShell();
      } catch (err) {
        setStatusMsg(`Lỗi JSON: ${err.message}`);
      }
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
      setStatusMsg('Đã reset toàn bộ cấu hình về mặc định ✓');
      renderShell();
    });
  }

  return openCustomThemeModal();
};
