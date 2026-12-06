window.__AGY_LAZY_SEASONAL__ = function(ctx, opts) {
  const { findActiveShell, getState } = ctx;
  const effect = (opts && opts.effect) || 'none';
  const density = Math.max(20, Math.min(100, Number(opts && opts.density) || 55));
  const speedMul = Math.max(0.4, Math.min(2.2, (Number(opts && opts.speed) || 100) / 100));

  function stopExisting() {
    if (window.__AGY_SEASONAL_RAF__) {
      cancelAnimationFrame(window.__AGY_SEASONAL_RAF__);
      window.__AGY_SEASONAL_RAF__ = 0;
    }
    if (window.__AGY_SEASONAL_RO__) {
      try { window.__AGY_SEASONAL_RO__.disconnect(); } catch (e) {}
      window.__AGY_SEASONAL_RO__ = null;
    }
    const old = document.getElementById('agy-seasonal-canvas');
    if (old) {
      old.width = 0;
      old.height = 0;
      old.remove();
    }
    window.__AGY_SEASONAL_KEY__ = '';
  }
  window.__AGY_SEASONAL_STOP__ = stopExisting;

  if (!effect || effect === 'none') {
    stopExisting();
    return;
  }

  const shell = findActiveShell();
  if (!shell) return;

  const key = `${effect}|${density}|${speedMul.toFixed(2)}`;
  const existingCanvas = document.getElementById('agy-seasonal-canvas');
  if (existingCanvas && existingCanvas.parentElement === shell && window.__AGY_SEASONAL_KEY__ === key && window.__AGY_SEASONAL_RAF__) {
    return;
  }

  stopExisting();
  window.__AGY_SEASONAL_KEY__ = key;

  const canvas = document.createElement('canvas');
  canvas.id = 'agy-seasonal-canvas';
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;display:block;';
  const liveLayer = document.getElementById('agy-live-bg-layer');
  if (liveLayer && liveLayer.parentElement === shell) {
    shell.insertBefore(canvas, liveLayer.nextSibling);
  } else {
    shell.insertBefore(canvas, shell.firstChild);
  }

  const c2d = canvas.getContext('2d', { alpha: true, desynchronized: true });
  if (!c2d) return;

  // Low-res buffer for Aurora (GPU bilinear upscale = silky smooth + ~30x less fill rate)
  let auroraBuf = null;
  let auroraCtx = null;
  if (effect === 'aurora') {
    auroraBuf = document.createElement('canvas');
    auroraBuf.width = 320;
    auroraBuf.height = 180;
    auroraCtx = auroraBuf.getContext('2d', { alpha: true });
  }

  let W = 1280;
  let H = 720;
  function resize() {
    const r = shell.getBoundingClientRect();
    W = Math.max(320, Math.round(r.width || window.innerWidth || 1280));
    H = Math.max(240, Math.round(r.height || window.innerHeight || 720));
    // DPR=1 keeps ambient overlays razor-light on 120Hz/4K displays
    canvas.width = W;
    canvas.height = H;
  }
  resize();
  if (typeof ResizeObserver === 'function') {
    window.__AGY_SEASONAL_RO__ = new ResizeObserver(resize);
    window.__AGY_SEASONAL_RO__.observe(shell);
  }

  // ==================== PRE-BAKED OFFSCREEN SPRITE ATLAS ====================
  function makeSprite(size, drawFn) {
    const sc = document.createElement('canvas');
    sc.width = size;
    sc.height = size;
    const g = sc.getContext('2d');
    if (g) drawFn(g, size);
    return sc;
  }

  function buildSprites(kind) {
    if (kind === 'snow') {
      // 0: Soft glowing bokeh orb, 1: Crisp 6-point ice crystal
      const bokeh = makeSprite(32, (g, s) => {
        const half = s / 2;
        const gr = g.createRadialGradient(half, half, 1, half, half, half);
        gr.addColorStop(0, 'rgba(255,255,255,0.95)');
        gr.addColorStop(0.45, 'rgba(224,242,254,0.55)');
        gr.addColorStop(1, 'rgba(186,230,253,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(half, half, half, 0, Math.PI * 2);
        g.fill();
      });
      const crystal = makeSprite(40, (g, s) => {
        const half = s / 2;
        g.translate(half, half);
        g.strokeStyle = 'rgba(240,249,255,0.92)';
        g.lineCap = 'round';
        g.lineWidth = 1.6;
        for (let i = 0; i < 6; i++) {
          g.rotate(Math.PI / 3);
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(0, -14);
          g.moveTo(0, -7);
          g.lineTo(-4, -10.5);
          g.moveTo(0, -7);
          g.lineTo(4, -10.5);
          g.stroke();
        }
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(0, 0, 2.2, 0, Math.PI * 2);
        g.fill();
      });
      return [bokeh, crystal];
    }

    if (kind === 'sakura') {
      const palettes = [
        ['#fff1f2', '#fbcfe8', '#f472b6'],
        ['#fdf2f8', '#f9a8d4', '#ec4899'],
        ['#ffffff', '#fce7f3', '#f9a8d4']
      ];
      return palettes.map(([c0, c1, c2]) => makeSprite(36, (g, s) => {
        const h = s / 2;
        g.translate(h, h);
        const gr = g.createRadialGradient(0, -4, 1, 0, 2, 15);
        gr.addColorStop(0, c0);
        gr.addColorStop(0.55, c1);
        gr.addColorStop(1, c2);
        g.fillStyle = gr;
        // Notched sakura petal silhouette
        g.beginPath();
        g.moveTo(0, 13);
        g.bezierCurveTo(11, 7, 13, -6, 4, -13);
        g.lineTo(0, -9);
        g.lineTo(-4, -13);
        g.bezierCurveTo(-13, -6, -11, 7, 0, 13);
        g.closePath();
        g.fill();
      }));
    }

    if (kind === 'tet') {
      // 0: Golden 5-petal Hoa Mai, 1: Blush-Pink 5-petal Hoa Dao, 2: Glowing spark
      const drawBlossom = (cInner, cOuter, stamen) => makeSprite(40, (g, s) => {
        const h = s / 2;
        g.translate(h, h);
        for (let i = 0; i < 5; i++) {
          g.rotate((Math.PI * 2) / 5);
          const gr = g.createRadialGradient(0, -7, 1, 0, -8, 10);
          gr.addColorStop(0, cInner);
          gr.addColorStop(1, cOuter);
          g.fillStyle = gr;
          g.beginPath();
          g.ellipse(0, -8.5, 5.4, 7.2, 0, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = stamen;
        g.beginPath();
        g.arc(0, 0, 3.2, 0, Math.PI * 2);
        g.fill();
      });
      const mai = drawBlossom('#fef08a', '#eab308', '#b45309');
      const dao = drawBlossom('#ffe4e6', '#fb7185', '#fde047');
      const spark = makeSprite(20, (g, s) => {
        const h = s / 2;
        const gr = g.createRadialGradient(h, h, 0.5, h, h, h);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.35, 'rgba(253,224,71,0.85)');
        gr.addColorStop(1, 'rgba(245,158,11,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(h, h, h, 0, Math.PI * 2);
        g.fill();
      });
      return [mai, dao, spark];
    }

    if (kind === 'autumn') {
      const cols = [
        ['#fed7aa', '#ea580c'],
        ['#fca5a5', '#b91c1c'],
        ['#fde68a', '#d97706'],
        ['#fdba74', '#c2410c']
      ];
      return cols.map(([c0, c1]) => makeSprite(42, (g, s) => {
        const h = s / 2;
        g.translate(h, h);
        const gr = g.createLinearGradient(0, -16, 0, 16);
        gr.addColorStop(0, c0);
        gr.addColorStop(1, c1);
        g.fillStyle = gr;
        // 5-lobed maple leaf
        g.beginPath();
        g.moveTo(0, -16);
        g.lineTo(4, -7); g.lineTo(14, -9); g.lineTo(8, -1);
        g.lineTo(15, 5); g.lineTo(5, 6); g.lineTo(2, 11);
        g.lineTo(0, 16); g.lineTo(-2, 11); g.lineTo(-5, 6);
        g.lineTo(-15, 5); g.lineTo(-8, -1); g.lineTo(-14, -9);
        g.lineTo(-4, -7);
        g.closePath();
        g.fill();
      }));
    }

    if (kind === 'firefly') {
      const makeOrb = (c0, c1, c2) => makeSprite(44, (g, s) => {
        const h = s / 2;
        const gr = g.createRadialGradient(h, h, 0.8, h, h, h);
        gr.addColorStop(0, c0);
        gr.addColorStop(0.28, c1);
        gr.addColorStop(1, c2);
        g.fillStyle = gr;
        g.beginPath();
        g.arc(h, h, h, 0, Math.PI * 2);
        g.fill();
      });
      return [
        makeOrb('#ffffff', 'rgba(253,224,71,0.78)', 'rgba(250,204,21,0)'),
        makeOrb('#ffffff', 'rgba(110,231,183,0.72)', 'rgba(16,185,129,0)'),
        makeOrb('#fef9c3', 'rgba(251,191,36,0.65)', 'rgba(245,158,11,0)')
      ];
    }

    if (kind === 'lantern') {
      return [makeSprite(64, (g, s) => {
        const cx = s / 2;
        const cy = s / 2;
        // Soft volumetric warm halo
        const halo = g.createRadialGradient(cx, cy + 2, 4, cx, cy, 31);
        halo.addColorStop(0, 'rgba(254,240,138,0.65)');
        halo.addColorStop(0.45, 'rgba(251,146,60,0.28)');
        halo.addColorStop(1, 'rgba(239,68,68,0)');
        g.fillStyle = halo;
        g.beginPath();
        g.arc(cx, cy, 31, 0, Math.PI * 2);
        g.fill();
        // Paper lantern body
        const body = g.createLinearGradient(cx, cy - 16, cx, cy + 14);
        body.addColorStop(0, '#dc2626');
        body.addColorStop(0.55, '#f97316');
        body.addColorStop(1, '#fef08a');
        g.fillStyle = body;
        g.beginPath();
        g.moveTo(cx - 8, cy - 14);
        g.quadraticCurveTo(cx - 13, cy - 2, cx - 7, cy + 12);
        g.lineTo(cx + 7, cy + 12);
        g.quadraticCurveTo(cx + 13, cy - 2, cx + 8, cy - 14);
        g.closePath();
        g.fill();
        // Inner flame glow
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(cx, cy + 7, 3.2, 0, Math.PI * 2);
        g.fill();
      })];
    }

    return [];
  }

  const sprites = buildSprites(effect);
  const rand = (a, b) => a + Math.random() * (b - a);
  const countScale = density / 55;
  const particles = [];
  const sparks = [];
  const ripples = [];
  const stars = [];

  function spawnParticle(initial) {
    const depth = rand(0.45, 1.15);
    const x = rand(0, W);
    const y = initial ? rand(0, H) : (effect === 'lantern' ? H + rand(30, 140) : rand(-60, -10));
    if (effect === 'snow') {
      const isCrystal = depth > 0.9 && Math.random() > 0.55;
      return { x, y, size: (isCrystal ? rand(14, 22) : rand(6, 16)) * depth, vy: rand(22, 58) * depth, vx: rand(-10, 14) * depth, rot: rand(0, 6.28), vr: rand(-0.8, 0.8), phase: rand(0, 6.28), a: rand(0.32, 0.88) * Math.min(1, depth + 0.15), sp: isCrystal ? 1 : 0 };
    }
    if (effect === 'sakura') {
      return { x, y, size: rand(12, 22) * depth, vy: rand(24, 54) * depth, vx: rand(-26, 8) * depth, rot: rand(0, 6.28), vr: rand(-1.9, 1.9), phase: rand(0, 6.28), a: rand(0.48, 0.92), sp: Math.floor(Math.random() * sprites.length) };
    }
    if (effect === 'tet') {
      const sp = Math.random() > 0.42 ? 0 : 1;
      return { x, y, size: rand(14, 24) * depth, vy: rand(20, 50) * depth, vx: rand(-18, 16) * depth, rot: rand(0, 6.28), vr: rand(-1.6, 1.6), phase: rand(0, 6.28), a: rand(0.55, 0.95), sp };
    }
    if (effect === 'rain') {
      return { x, y, len: rand(18, 36) * depth, vy: rand(520, 820) * depth, vx: rand(-110, -70) * depth, a: rand(0.18, 0.52) * depth, c: Math.random() > 0.35 ? '#38bdf8' : '#e879f9' };
    }
    if (effect === 'autumn') {
      return { x, y, size: rand(16, 28) * depth, vy: rand(26, 62) * depth, vx: rand(-30, 14) * depth, rot: rand(0, 6.28), vr: rand(-2.1, 2.1), phase: rand(0, 6.28), a: rand(0.55, 0.92), sp: Math.floor(Math.random() * sprites.length) };
    }
    if (effect === 'firefly') {
      return { x: rand(0, W), y: rand(0, H), size: rand(14, 30) * depth, vx: rand(-16, 16), vy: rand(-12, 12), phase: rand(0, 6.28), pulse: rand(1.0, 2.2), sp: Math.floor(Math.random() * sprites.length) };
    }
    // lantern
    return { x, y, size: rand(34, 58) * depth, vy: rand(-26, -12) * depth, vx: rand(-7, 7), phase: rand(0, 6.28), a: rand(0.48, 0.92) * Math.min(1, depth + 0.1), sp: 0 };
  }

  function init() {
    particles.length = 0;
    sparks.length = 0;
    ripples.length = 0;
    stars.length = 0;
    if (effect === 'aurora') {
      const starN = Math.round(48 * countScale);
      for (let i = 0; i < starN; i++) {
        stars.push({ x: rand(0, W), y: rand(0, H * 0.6), r: rand(0.7, 1.8), phase: rand(0, 6.28), spd: rand(1.0, 2.8) });
      }
      return;
    }
    const baseCounts = { snow: 68, sakura: 38, tet: 40, rain: 85, autumn: 32, firefly: 36, lantern: 16 };
    const n = Math.max(8, Math.round((baseCounts[effect] || 40) * countScale));
    for (let i = 0; i < n; i++) particles.push(spawnParticle(true));
  }

  function spawnFireworkBurst() {
    const cx = rand(W * 0.16, W * 0.84);
    const cy = rand(H * 0.12, H * 0.42);
    const count = 24;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + rand(-0.08, 0.08);
      const spd = rand(55, 145);
      sparks.push({ x: cx, y: cy, px: cx, py: cy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 1.0, size: rand(7, 13) });
    }
  }

  init();

  // Smart 36 FPS pacing keeps animations silky while slashing GPU/CPU by ~65% on 120Hz/144Hz monitors
  const MIN_FRAME_MS = 1000 / 36;
  let lastRender = 0;
  let lastT = performance.now();
  let fwTimer = 1.4;
  let elapsed = 0;

  function frame(now) {
    window.__AGY_SEASONAL_RAF__ = requestAnimationFrame(frame);
    if (now - lastRender < MIN_FRAME_MS) return;
    lastRender = now;

    const cur = getState();
    if (document.hidden || (cur.ecoPauseOnBlur && !document.hasFocus())) {
      lastT = now;
      return;
    }
    const dt = Math.min(0.06, Math.max(0.008, (now - lastT) / 1000)) * speedMul;
    lastT = now;
    elapsed += dt;

    c2d.clearRect(0, 0, W, H);

    if (effect === 'aurora' && auroraCtx && auroraBuf) {
      // Draw silky aurora curtains at 320x180 then GPU-upscale
      const aw = auroraBuf.width;
      const ah = auroraBuf.height;
      auroraCtx.clearRect(0, 0, aw, ah);
      auroraCtx.globalCompositeOperation = 'lighter';
      const bands = [
        { y: ah * 0.24, amp: 16, f: 0.018, s: 0.55, c1: 'rgba(0,245,212,0.22)', c2: 'rgba(16,185,129,0.06)', h: ah * 0.42 },
        { y: ah * 0.32, amp: 20, f: 0.013, s: -0.38, c1: 'rgba(139,92,246,0.20)', c2: 'rgba(236,72,153,0.05)', h: ah * 0.46 },
        { y: ah * 0.18, amp: 13, f: 0.022, s: 0.28, c1: 'rgba(56,189,248,0.18)', c2: 'rgba(0,245,212,0.04)', h: ah * 0.34 }
      ];
      for (const b of bands) {
        const g = auroraCtx.createLinearGradient(0, b.y - 12, 0, b.y + b.h);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.28, b.c1);
        g.addColorStop(0.75, b.c2);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        auroraCtx.fillStyle = g;
        auroraCtx.beginPath();
        auroraCtx.moveTo(0, ah);
        for (let x = 0; x <= aw; x += 16) {
          const yy = b.y + Math.sin(x * b.f + elapsed * b.s) * b.amp + Math.cos(x * b.f * 0.55 - elapsed * 0.25) * 7;
          auroraCtx.lineTo(x, yy);
        }
        auroraCtx.lineTo(aw, ah);
        auroraCtx.closePath();
        auroraCtx.fill();
      }
      c2d.imageSmoothingEnabled = true;
      c2d.drawImage(auroraBuf, 0, 0, W, H);
      // Twinkling polar stars
      c2d.fillStyle = '#e0f2fe';
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        st.phase += dt * st.spd;
        c2d.globalAlpha = 0.2 + 0.65 * (0.5 + 0.5 * Math.sin(st.phase));
        c2d.fillRect(st.x, st.y, st.r, st.r);
      }
      c2d.globalAlpha = 1;
      return;
    }

    if (effect === 'tet') {
      fwTimer -= dt;
      if (fwTimer <= 0) {
        fwTimer = rand(2.6, 5.2);
        spawnFireworkBurst();
      }
      if (sparks.length > 0) {
        c2d.save();
        c2d.globalCompositeOperation = 'lighter';
        const spSprite = sprites[2];
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.px = s.x;
          s.py = s.y;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vx *= 0.985;
          s.vy = s.vy * 0.985 + 78 * dt;
          s.life -= dt * 0.78;
          if (s.life <= 0) { sparks.splice(i, 1); continue; }
          c2d.globalAlpha = Math.max(0, s.life * 0.9);
          c2d.strokeStyle = '#fde047';
          c2d.lineWidth = 1.4;
          c2d.beginPath();
          c2d.moveTo(s.px, s.py);
          c2d.lineTo(s.x, s.y);
          c2d.stroke();
          c2d.drawImage(spSprite, s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
        }
        c2d.restore();
      }
    }

    if (effect === 'rain') {
      c2d.lineWidth = 1.25;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > H - 6) {
          if (ripples.length < 18 && Math.random() > 0.55) {
            ripples.push({ x: p.x, y: H - rand(6, 22), r: 1, maxR: rand(10, 22), a: 0.45, c: p.c });
          }
          Object.assign(p, spawnParticle(false));
        } else if (p.x < -30) {
          p.x = W + 20;
        }
        c2d.globalAlpha = p.a;
        c2d.strokeStyle = p.c;
        c2d.beginPath();
        c2d.moveTo(p.x, p.y);
        c2d.lineTo(p.x - p.vx * 0.032, p.y - p.len);
        c2d.stroke();
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 34 * dt;
        rp.a -= 0.95 * dt;
        if (rp.a <= 0 || rp.r >= rp.maxR) { ripples.splice(i, 1); continue; }
        c2d.globalAlpha = rp.a;
        c2d.strokeStyle = rp.c;
        c2d.beginPath();
        c2d.ellipse(rp.x, rp.y, rp.r, rp.r * 0.32, 0, 0, Math.PI * 2);
        c2d.stroke();
      }
      c2d.globalAlpha = 1;
      return;
    }

    if (effect === 'firefly' || effect === 'lantern') {
      c2d.save();
      if (effect === 'firefly') c2d.globalCompositeOperation = 'lighter';
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (effect === 'firefly') {
          p.phase += dt * p.pulse;
          p.x += (p.vx + Math.sin(p.phase * 0.7) * 14) * dt;
          p.y += (p.vy + Math.cos(p.phase * 0.6) * 12) * dt;
          if (p.x < -20) p.x = W + 15;
          if (p.x > W + 20) p.x = -15;
          if (p.y < -20) p.y = H + 15;
          if (p.y > H + 20) p.y = -15;
          c2d.globalAlpha = 0.16 + 0.76 * (0.5 + 0.5 * Math.sin(p.phase));
          c2d.drawImage(sprites[p.sp], p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        } else {
          p.phase += dt * 0.85;
          p.x += (p.vx + Math.sin(p.phase) * 9) * dt;
          p.y += p.vy * dt;
          if (p.y < -70) Object.assign(p, spawnParticle(false));
          c2d.globalAlpha = p.a * (0.85 + 0.15 * Math.sin(p.phase * 2));
          c2d.drawImage(sprites[0], p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
      }
      c2d.restore();
      c2d.globalAlpha = 1;
      return;
    }

    // Sprite-based drifting/tumbling particles: snow, sakura, tet, autumn
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.phase += dt * 1.5;
      p.rot += p.vr * dt;
      p.x += (p.vx + Math.sin(p.phase) * 18) * dt;
      p.y += p.vy * dt;
      if (p.y > H + 28) Object.assign(p, spawnParticle(false));
      if (p.x < -28) p.x = W + 22;
      if (p.x > W + 28) p.x = -22;

      const sp = sprites[p.sp] || sprites[0];
      c2d.globalAlpha = p.a;
      if (effect === 'snow' && p.sp === 0) {
        c2d.drawImage(sp, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      } else {
        c2d.save();
        c2d.translate(p.x, p.y);
        c2d.rotate(p.rot);
        if (effect === 'sakura' || effect === 'autumn') {
          c2d.scale(1, 0.42 + 0.58 * Math.abs(Math.cos(p.phase)));
        }
        c2d.drawImage(sp, -p.size / 2, -p.size / 2, p.size, p.size);
        c2d.restore();
      }
    }
    c2d.globalAlpha = 1;
  }

  window.__AGY_SEASONAL_RAF__ = requestAnimationFrame(frame);
};
