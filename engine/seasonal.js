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

  const c2d = canvas.getContext('2d', { alpha: true });
  if (!c2d) return;

  let W = 1280;
  let H = 720;
  function resize() {
    const r = shell.getBoundingClientRect();
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    W = Math.max(320, Math.round(r.width || window.innerWidth || 1280));
    H = Math.max(240, Math.round(r.height || window.innerHeight || 720));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    c2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  if (typeof ResizeObserver === 'function') {
    window.__AGY_SEASONAL_RO__ = new ResizeObserver(resize);
    window.__AGY_SEASONAL_RO__.observe(shell);
  }

  const countScale = density / 55;
  const rand = (a, b) => a + Math.random() * (b - a);
  const particles = [];
  const sparks = [];

  function initParticles() {
    particles.length = 0;
    sparks.length = 0;
    if (effect === 'aurora') return;
    const baseCounts = {
      snow: 75,
      sakura: 42,
      tet: 46,
      rain: 95,
      autumn: 34,
      firefly: 40,
      lantern: 18
    };
    const n = Math.max(8, Math.round((baseCounts[effect] || 45) * countScale));
    for (let i = 0; i < n; i++) {
      particles.push(spawnParticle(true));
    }
  }

  function spawnParticle(initial) {
    const x = rand(0, W);
    const y = initial ? rand(0, H) : (effect === 'lantern' ? H + rand(20, 120) : rand(-60, -8));
    if (effect === 'snow') {
      return { x, y, r: rand(1.4, 4.4), vy: rand(22, 65), vx: rand(-12, 12), phase: rand(0, 6.28), a: rand(0.35, 0.88) };
    }
    if (effect === 'sakura') {
      return { x, y, r: rand(5, 10), vy: rand(28, 62), vx: rand(-22, 14), rot: rand(0, 6.28), vr: rand(-2.2, 2.2), phase: rand(0, 6.28), a: rand(0.55, 0.92), c: Math.random() > 0.35 ? '#fbcfe8' : '#f472b6' };
    }
    if (effect === 'tet') {
      const isMai = Math.random() > 0.42;
      return { x, y, r: rand(5.5, 10.5), vy: rand(24, 58), vx: rand(-18, 18), rot: rand(0, 6.28), vr: rand(-2.0, 2.0), phase: rand(0, 6.28), a: rand(0.65, 0.95), c: isMai ? '#facc15' : '#fb7185', isMai };
    }
    if (effect === 'rain') {
      return { x, y, len: rand(14, 28), vy: rand(420, 680), vx: rand(-75, -45), a: rand(0.22, 0.58), c: Math.random() > 0.35 ? '#38bdf8' : '#c084fc' };
    }
    if (effect === 'autumn') {
      const cols = ['#f97316', '#ea580c', '#dc2626', '#d97706', '#f59e0b'];
      return { x, y, r: rand(7, 13), vy: rand(30, 68), vx: rand(-28, 18), rot: rand(0, 6.28), vr: rand(-2.4, 2.4), phase: rand(0, 6.28), a: rand(0.6, 0.92), c: cols[Math.floor(Math.random() * cols.length)] };
    }
    if (effect === 'firefly') {
      return { x: rand(0, W), y: rand(0, H), r: rand(1.8, 3.8), vx: rand(-18, 18), vy: rand(-14, 14), phase: rand(0, 6.28), pulse: rand(1.1, 2.4), c: Math.random() > 0.3 ? '#fde047' : '#6ee7b7' };
    }
    // lantern
    return { x, y, w: rand(14, 24), h: rand(20, 32), vy: rand(-28, -14), vx: rand(-8, 8), phase: rand(0, 6.28), a: rand(0.55, 0.9) };
  }

  function spawnFireworkBurst() {
    const cx = rand(W * 0.18, W * 0.82);
    const cy = rand(H * 0.12, H * 0.42);
    const cols = ['#fbbf24', '#f87171', '#fde047', '#fb7185', '#fef08a'];
    const c = cols[Math.floor(Math.random() * cols.length)];
    for (let i = 0; i < 22; i++) {
      const ang = (Math.PI * 2 * i) / 22 + rand(-0.1, 0.1);
      const spd = rand(45, 135);
      sparks.push({ x: cx, y: cy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 1.0, c });
    }
  }

  function drawFlower(x, y, r, rot, col, alpha) {
    c2d.save();
    c2d.translate(x, y);
    c2d.rotate(rot);
    c2d.globalAlpha = alpha;
    c2d.fillStyle = col;
    for (let i = 0; i < 5; i++) {
      c2d.rotate((Math.PI * 2) / 5);
      c2d.beginPath();
      c2d.ellipse(r * 0.45, 0, r * 0.42, r * 0.25, 0, 0, Math.PI * 2);
      c2d.fill();
    }
    c2d.fillStyle = '#fef9c3';
    c2d.beginPath();
    c2d.arc(0, 0, r * 0.18, 0, Math.PI * 2);
    c2d.fill();
    c2d.restore();
  }

  function drawPetal(x, y, r, rot, col, alpha, tilt) {
    c2d.save();
    c2d.translate(x, y);
    c2d.rotate(rot);
    c2d.scale(1, 0.45 + 0.55 * Math.abs(Math.cos(tilt)));
    c2d.globalAlpha = alpha;
    c2d.fillStyle = col;
    c2d.beginPath();
    c2d.moveTo(0, -r * 0.6);
    c2d.bezierCurveTo(r * 0.7, -r * 0.4, r * 0.6, r * 0.5, 0, r * 0.7);
    c2d.bezierCurveTo(-r * 0.6, r * 0.5, -r * 0.7, -r * 0.4, 0, -r * 0.6);
    c2d.fill();
    c2d.restore();
  }

  initParticles();
  let lastT = performance.now();
  let fwTimer = 1.6;
  let elapsed = 0;

  function frame(now) {
    window.__AGY_SEASONAL_RAF__ = requestAnimationFrame(frame);
    const cur = getState();
    if (document.hidden || (cur.ecoPauseOnBlur && !document.hasFocus())) {
      lastT = now;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.004, (now - lastT) / 1000)) * speedMul;
    lastT = now;
    elapsed += dt;

    c2d.clearRect(0, 0, W, H);

    if (effect === 'aurora') {
      const ribbons = [
        { y: H * 0.14, amp: 38, freq: 0.0028, spd: 0.45, col: 'rgba(0, 245, 212, 0.18)', h: H * 0.28 },
        { y: H * 0.2, amp: 46, freq: 0.0021, spd: -0.32, col: 'rgba(139, 92, 246, 0.16)', h: H * 0.32 },
        { y: H * 0.11, amp: 30, freq: 0.0034, spd: 0.25, col: 'rgba(56, 189, 248, 0.14)', h: H * 0.22 }
      ];
      for (const rb of ribbons) {
        const grad = c2d.createLinearGradient(0, rb.y - 20, 0, rb.y + rb.h);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.35, rb.col);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        c2d.fillStyle = grad;
        c2d.beginPath();
        c2d.moveTo(0, 0);
        for (let x = 0; x <= W; x += 40) {
          const yy = rb.y + Math.sin(x * rb.freq + elapsed * rb.spd) * rb.amp + Math.cos(x * rb.freq * 0.6 - elapsed * 0.2) * 18;
          c2d.lineTo(x, yy);
        }
        c2d.lineTo(W, rb.y + rb.h);
        c2d.lineTo(0, rb.y + rb.h);
        c2d.closePath();
        c2d.fill();
      }
      return;
    }

    if (effect === 'tet') {
      fwTimer -= dt;
      if (fwTimer <= 0) {
        fwTimer = rand(2.2, 4.8);
        spawnFireworkBurst();
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 85 * dt;
        s.life -= dt * 0.85;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        c2d.globalAlpha = Math.max(0, s.life * 0.85);
        c2d.fillStyle = s.c;
        c2d.beginPath();
        c2d.arc(s.x, s.y, 2.2, 0, Math.PI * 2);
        c2d.fill();
      }
      c2d.globalAlpha = 1;
    }

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (effect === 'snow') {
        p.phase += dt * 1.4;
        p.x += (p.vx + Math.sin(p.phase) * 16) * dt;
        p.y += p.vy * dt;
        if (p.y > H + 10) Object.assign(p, spawnParticle(false));
        if (p.x < -10) p.x = W + 8;
        if (p.x > W + 10) p.x = -8;
        c2d.globalAlpha = p.a;
        c2d.fillStyle = '#f8fafc';
        c2d.beginPath();
        c2d.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c2d.fill();
      } else if (effect === 'sakura' || effect === 'autumn') {
        p.phase += dt * 1.8;
        p.rot += p.vr * dt;
        p.x += (p.vx + Math.sin(p.phase) * 22) * dt;
        p.y += p.vy * dt;
        if (p.y > H + 20) Object.assign(p, spawnParticle(false));
        if (p.x < -20) p.x = W + 15;
        if (p.x > W + 20) p.x = -15;
        drawPetal(p.x, p.y, p.r, p.rot, p.c, p.a, p.phase);
      } else if (effect === 'tet') {
        p.phase += dt * 1.5;
        p.rot += p.vr * dt;
        p.x += (p.vx + Math.sin(p.phase) * 18) * dt;
        p.y += p.vy * dt;
        if (p.y > H + 20) Object.assign(p, spawnParticle(false));
        if (p.x < -20) p.x = W + 15;
        if (p.x > W + 20) p.x = -15;
        drawFlower(p.x, p.y, p.r, p.rot, p.c, p.a);
      } else if (effect === 'rain') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > H + 30 || p.x < -30) Object.assign(p, spawnParticle(false));
        c2d.globalAlpha = p.a;
        c2d.strokeStyle = p.c;
        c2d.lineWidth = 1.2;
        c2d.beginPath();
        c2d.moveTo(p.x, p.y);
        c2d.lineTo(p.x - p.vx * 0.04, p.y - p.len);
        c2d.stroke();
      } else if (effect === 'firefly') {
        p.phase += dt * p.pulse;
        p.x += (p.vx + Math.sin(p.phase * 0.7) * 12) * dt;
        p.y += (p.vy + Math.cos(p.phase * 0.6) * 10) * dt;
        if (p.x < -10) p.x = W + 8;
        if (p.x > W + 10) p.x = -8;
        if (p.y < -10) p.y = H + 8;
        if (p.y > H + 10) p.y = -8;
        const glowA = 0.18 + 0.72 * (0.5 + 0.5 * Math.sin(p.phase));
        const g = c2d.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, p.r * 3.4);
        g.addColorStop(0, p.c);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        c2d.globalAlpha = glowA;
        c2d.fillStyle = g;
        c2d.beginPath();
        c2d.arc(p.x, p.y, p.r * 3.4, 0, Math.PI * 2);
        c2d.fill();
      } else if (effect === 'lantern') {
        p.phase += dt * 0.9;
        p.x += (p.vx + Math.sin(p.phase) * 8) * dt;
        p.y += p.vy * dt;
        if (p.y < -50) Object.assign(p, spawnParticle(false));
        const g = c2d.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.h * 1.4);
        g.addColorStop(0, 'rgba(254, 240, 138, 0.75)');
        g.addColorStop(0.45, 'rgba(251, 146, 60, 0.35)');
        g.addColorStop(1, 'rgba(239, 68, 68, 0)');
        c2d.globalAlpha = p.a;
        c2d.fillStyle = g;
        c2d.beginPath();
        c2d.arc(p.x, p.y, p.h * 1.4, 0, Math.PI * 2);
        c2d.fill();
        c2d.fillStyle = '#fb923c';
        c2d.beginPath();
        c2d.roundRect ? c2d.roundRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, 5) : c2d.rect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
        c2d.fill();
        c2d.fillStyle = '#fef08a';
        c2d.beginPath();
        c2d.arc(p.x, p.y + p.h * 0.15, p.w * 0.24, 0, Math.PI * 2);
        c2d.fill();
      }
    }
    c2d.globalAlpha = 1;
  }

  window.__AGY_SEASONAL_RAF__ = requestAnimationFrame(frame);
};
