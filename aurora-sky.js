// aurora-sky.js — Boréale/Aurore-style night sky (curtains + stars).
// Adapted from aurore.boreale.dev/assets/chrome.js (Apache-2.0 / borealis lineage).
// Only runs while the Aurora theme is active.
// Options: { curtains: true } (default) or { curtains: false } for stars-only.

(function (global) {
  const ABYSS = '#0b1424';
  const CURTAINS = [
    { rgb: [0, 255, 204], y: 0.34, amp: 0.08, freq: 1.2, speed: 0.00012, height: 0.42, alpha: 0.34 },
    { rgb: [51, 187, 255], y: 0.26, amp: 0.06, freq: 1.7, speed: -0.00009, height: 0.34, alpha: 0.26 },
    { rgb: [138, 92, 255], y: 0.18, amp: 0.05, freq: 0.9, speed: 0.00007, height: 0.3, alpha: 0.26 },
  ];
  // Tuned for a short sidebar header band (~160px): brighter, lower in the band.
  const HEADER_CURTAINS = [
    { rgb: [0, 255, 204], y: 0.72, amp: 0.12, freq: 1.15, speed: 0.00016, height: 0.7, alpha: 0.42 },
    { rgb: [51, 187, 255], y: 0.58, amp: 0.1, freq: 1.6, speed: -0.00012, height: 0.62, alpha: 0.34 },
    { rgb: [138, 92, 255], y: 0.48, amp: 0.08, freq: 0.95, speed: 0.0001, height: 0.55, alpha: 0.32 },
  ];

  /** @type {Map<Element, object>} */
  const mounts = new Map();
  let perfFps = 15; // default Balanced (0 = static, 15 = balanced, 30 = full)
  let globalPaused = false; // hard-pause (e.g. sidebar closed) — keeps last frame

  function createMount(canvas, opts) {
    const curtainsOn = opts?.curtains !== false;
    const curtainSet = opts?.headerBand ? HEADER_CURTAINS : CURTAINS;
    const clearBg = opts?.clearBg === true; // transparent abyss so stars underneath show
    const ctx = canvas.getContext('2d', { alpha: !!clearBg });
    if (!ctx) return null;
    const glow = document.createElement('canvas');
    const gtx = glow.getContext('2d', { alpha: true });
    const soft = document.createElement('canvas');
    const stx = soft.getContext('2d');
    const starBuf = document.createElement('canvas');
    const sbtx = starBuf.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let w = 0, h = 0;
    let frame = 0, last = 0, seen = true, resizing = 0, enabled = false;

    function size() {
      w = Math.max(1, canvas.clientWidth || canvas.parentElement?.clientWidth || 1);
      h = Math.max(1, canvas.clientHeight || canvas.parentElement?.clientHeight || 1);
      canvas.width = w;
      canvas.height = h;
      glow.width = Math.max(1, Math.round(w / 4));
      glow.height = Math.max(1, Math.round(h / 4));
      soft.width = glow.width;
      soft.height = glow.height;
      // Pre-render static starfield once per resize instead of redrawing arcs every frame
      starBuf.width = w;
      starBuf.height = h;
      sbtx.clearRect(0, 0, w, h);
      if (!opts?.skipStars) {
        let seed = 7;
        const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const dens = curtainsOn ? 2600 : 1800;
        const density = Math.max(18, Math.round((w * h) / dens));
        for (let i = 0; i < density; i++) {
          const sx = random() * w;
          const sy = random() * h * (curtainsOn ? 0.78 : 1);
          const sr = random() * 1.1 + 0.2;
          const sa = random() * 0.6 + 0.25;
          sbtx.fillStyle = `rgba(232,238,247,${sa})`;
          sbtx.beginPath();
          sbtx.arc(sx, sy, sr, 0, Math.PI * 2);
          sbtx.fill();
        }
      }
    }

    function drawCurtains(t) {
      const gw = glow.width, gh = glow.height;
      gtx.globalCompositeOperation = 'source-over';
      gtx.clearRect(0, 0, gw, gh);
      gtx.globalCompositeOperation = 'lighter';
      const step = Math.max(2, gw / 120);
      for (const c of curtainSet) {
        const [r, g, b] = c.rgb;
        const phase = t * c.speed;
        for (let x = -step; x < gw + step; x += step) {
          const u = x / gw;
          const base = gh * (c.y + c.amp * Math.sin((u * c.freq + phase) * 2 * Math.PI) + 0.03 * Math.sin(u * 17 + phase * 20));
          const length = gh * c.height * (0.6 + 0.4 * Math.sin(u * 9 + phase * 11));
          const flicker = 0.65 + 0.35 * Math.sin(u * 31 + phase * 40);
          const fill = gtx.createLinearGradient(0, base - length, 0, base);
          fill.addColorStop(0, `rgba(${r},${g},${b},0)`);
          fill.addColorStop(0.75, `rgba(${r},${g},${b},${c.alpha * flicker * 0.6})`);
          fill.addColorStop(1, `rgba(${r},${g},${b},${c.alpha * flicker})`);
          gtx.fillStyle = fill;
          gtx.fillRect(x, base - length, step + 1, length);
        }
      }
      // Soft blur keeps curtains seamless (without it, columns look shuttered when upscaled)
      stx.clearRect(0, 0, gw, gh);
      try { stx.filter = 'blur(0.8px)'; } catch (_) {}
      stx.drawImage(glow, 0, 0);
      try { stx.filter = 'none'; } catch (_) {}
      ctx.drawImage(soft, 0, 0, w, h);
    }

    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      if (!clearBg) {
        ctx.fillStyle = ABYSS;
        ctx.fillRect(0, 0, w, h);
      }
      if (curtainsOn) drawCurtains(t);
      if (!opts?.skipStars) ctx.drawImage(starBuf, 0, 0);
    }

    function loop(t) {
      if (!enabled || globalPaused) return;
      const interval = perfFps > 0 ? 1000 / perfFps : 1000;
      if (t - last >= interval - 1) { last = t; draw(t); }
      frame = requestAnimationFrame(loop);
    }

    function start() {
      cancelAnimationFrame(frame);
      frame = 0;
      if (!enabled) return;
      // Stars-only, Minimal, paused, hidden, or off-screen: paint once (and on resize).
      if (!curtainsOn || perfFps <= 0 || globalPaused || still.matches || document.hidden || !seen) {
        draw(last || performance.now());
        return;
      }
      frame = requestAnimationFrame(loop);
    }

    function onResize() {
      cancelAnimationFrame(resizing);
      resizing = requestAnimationFrame(() => {
        const nw = Math.max(1, canvas.clientWidth || canvas.parentElement?.clientWidth || 1);
        const nh = Math.max(1, canvas.clientHeight || canvas.parentElement?.clientHeight || 1);
        if (nw === w && nh === h && w > 1 && h > 1) return; // skip redundant redraw
        size();
        draw(last || performance.now());
      });
    }

    const onVis = () => start();
    const onStill = () => start();
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVis);
    if (still.addEventListener) still.addEventListener('change', onStill);
    else if (still.addListener) still.addListener(onStill);

    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver((entries) => {
        seen = entries[entries.length - 1].isIntersecting;
        start();
      });
      io.observe(canvas);
    }

    return {
      curtains: curtainsOn,
      headerBand: !!opts?.headerBand,
      enable() {
        enabled = true;
        canvas.parentElement?.classList.add('is-on');
        size();
        start();
      },
      disable() {
        enabled = false;
        cancelAnimationFrame(frame);
        canvas.parentElement?.classList.remove('is-on');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      },
      resize: onResize,
      restart: start,
      destroy() {
        enabled = false;
        cancelAnimationFrame(frame);
        cancelAnimationFrame(resizing);
        window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVis);
        if (still.removeEventListener) still.removeEventListener('change', onStill);
        else if (still.removeListener) still.removeListener(onStill);
        if (io) io.disconnect();
        canvas.parentElement?.classList.remove('is-on');
      }
    };
  }

  function ensureWrap(host) {
    let wrap = host.querySelector(':scope > .bml-sky');
    if (wrap) return wrap;
    wrap = document.createElement('div');
    wrap.className = 'bml-sky';
    wrap.setAttribute('aria-hidden', 'true');
    const canvas = document.createElement('canvas');
    canvas.className = 'bml-sky-canvas';
    wrap.appendChild(canvas);
    host.insertBefore(wrap, host.firstChild);
    return wrap;
  }

  /**
   * Attach / toggle the night sky for Aurora.
   * @param {Element} host
   * @param {boolean} on
   * @param {{ curtains?: boolean }} [opts] - curtains default true; false = stars only
   */
  function mountKey(host, opts) {
    return (opts?.headerBand ? 'hdr|' : 'sky|') + (opts?.curtains === false ? 'stars' : 'curtains');
  }

  function bmlSyncAuroraSky(host, on, opts) {
    if (!host) return;
    const wantCurtains = opts?.curtains !== false;
    const wrap = ensureWrap(host);
    if (opts?.headerBand) wrap.classList.add('bml-sky-header');
    const canvas = wrap.querySelector('canvas');
    let mount = mounts.get(host);
    const key = mountKey(host, { curtains: wantCurtains, headerBand: opts?.headerBand });
    // Recreate if mode changed (stars vs curtains / header band).
    if (mount && (mount.curtains !== wantCurtains || !!mount.headerBand !== !!opts?.headerBand)) {
      mount.destroy();
      mounts.delete(host);
      mount = null;
    }
    if (!mount) {
      mount = createMount(canvas, {
        curtains: wantCurtains,
        headerBand: !!opts?.headerBand,
        clearBg: !!opts?.clearBg,
        skipStars: !!opts?.skipStars
      });
      if (!mount) return;
      mount._key = key;
      mounts.set(host, mount);
    }
    if (on) mount.enable();
    else mount.disable();
  }

  function bmlRefreshAuroraSkies() {
    for (const mount of mounts.values()) {
      try { mount.resize(); } catch (_) {}
    }
  }

  function bmlDestroyAuroraSky(host) {
    const mount = mounts.get(host);
    if (!mount) return;
    mount.destroy();
    mounts.delete(host);
    host.querySelector(':scope > .bml-sky')?.remove();
  }

  function bmlSetAuroraPerf(level) {
    perfFps = level === 'minimal' ? 0 : (level === 'full' ? 30 : 15);
    for (const mount of mounts.values()) {
      try { mount.restart(); } catch (_) {}
    }
  }

  /** Hard-pause all aurora loops (keeps last painted frame). Used when sidebar is closed. */
  function bmlSetAuroraPaused(paused) {
    globalPaused = !!paused;
    for (const mount of mounts.values()) {
      try { mount.restart(); } catch (_) {}
    }
  }

  global.bmlSyncAuroraSky = bmlSyncAuroraSky;
  global.bmlRefreshAuroraSkies = bmlRefreshAuroraSkies;
  global.bmlDestroyAuroraSky = bmlDestroyAuroraSky;
  global.bmlSetAuroraPerf = bmlSetAuroraPerf;
  global.bmlSetAuroraPaused = bmlSetAuroraPaused;
})(typeof globalThis !== 'undefined' ? globalThis : window);
