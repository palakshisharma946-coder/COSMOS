/* ============================================================================
   COSMOS — Cinematic Frame-by-Frame Intro Controller
   - Preloads & decodes all PNG frames in exact numerical sequence
   - Concurrency-limited batch loader to prevent browser network saturation
   - Prioritizes the final frame so Skip Intro lands immediately with no flash
   - Preserves original 16:9 aspect ratio on a GPU-accelerated <canvas>
   - Releases decoded frame bitmaps after transition to free memory
   ============================================================================ */

(() => {
  'use strict';

  const DEFAULT_CONFIG = {
    framesDir: 'public/frames/Creating_space_sequence_video_60cc5258-png-frames',
    filePrefix: 'ezgif-frame-',
    fileExtension: '.png',
    padLength: 3,
    startFrame: 1,
    totalFrames: 96,
    fps: 24,
    concurrency: 6,
    revealDelayMs: 260,
    initialBlackHoldMs: 320,
    enterUrl: null,
    onEnter: null,
  };

  const config = Object.assign({}, DEFAULT_CONFIG, window.COSMOS_INTRO_CONFIG || {});

  // DOM references
  const root = document.getElementById('cosmos-intro');
  const canvas = document.getElementById('frame-canvas');
  const ctx = canvas ? canvas.getContext('2d', { alpha: false, desynchronized: true }) : null;
  const loaderBar = document.getElementById('loader-bar');
  const loaderEl = document.getElementById('loader');
  const skipBtn = document.getElementById('skip-btn');
  const enterBtn = document.getElementById('enter-btn');
  const replayBtn = document.getElementById('replay-btn');
  const fallbackEl = document.getElementById('transition-fallback');

  if (!root || !canvas || !ctx) {
    console.error('[COSMOS Intro] Required DOM elements not found.');
    return;
  }

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Build strictly ordered numerical frame URL list (001 .. 096)
  const frameCount = config.totalFrames;
  const frameUrls = Array.from({ length: frameCount }, (_, index) => {
    const num = config.startFrame + index;
    const padded = String(num).padStart(config.padLength, '0');
    return `${config.framesDir}/${config.filePrefix}${padded}${config.fileExtension}`;
  });

  // State
  const frames = new Array(frameCount).fill(null);
  const inFlightLoads = new Map();
  let loadedCount = 0;
  let lastDrawnIndex = -1;
  let rafId = null;
  let holdTimerId = null;
  let revealTimerId = null;
  let phase = 'loading'; // 'loading' | 'playing' | 'revealed' | 'exiting' | 'entered'
  let aborted = false;
  let skipRequested = false;
  let pausedAt = 0;
  let playbackStartTime = 0;
  let currentFrameIndex = 0;
  let loaderDone = false;

  // Paint deep black immediately
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Crop top/bottom baked-in letterbox bars inside the 1280x720 source frames
  // (measured active band: y=81..639, centered at y=360) without modifying files.
  const SOURCE_CROP_TOP = 81;
  const SOURCE_CROP_BOTTOM = 81;

  // Match canvas internal resolution to the viewport for crisp cover rendering
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(window.innerWidth * dpr));
    const height = Math.max(1, Math.round(window.innerHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const redrawIdx = lastDrawnIndex;
      lastDrawnIndex = -1;
      if (redrawIdx >= 0) {
        drawFrame(redrawIdx);
      } else {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
  }

  resizeCanvas();
  window.addEventListener('resize', resizeCanvas, { passive: true });
  window.addEventListener('orientationchange', resizeCanvas, { passive: true });

  /**
   * Draw a decoded frame edge-to-edge across the viewport (object-fit: cover),
   * keeping the animation centered, aspect-ratio preserved, and free of black bars.
   * Uses the nearest previous valid frame if an individual frame failed to load.
   */
  function drawFrame(index) {
    if (index === lastDrawnIndex) return;

    let img = frames[index];
    if (!img) {
      for (let i = index - 1; i >= 0; i--) {
        if (frames[i]) {
          img = frames[i];
          break;
        }
      }
    }
    if (!img) return;

    const fullW = img.naturalWidth || img.width || 1280;
    const fullH = img.naturalHeight || img.height || 720;

    // Exclude baked-in letterbox bars cleanly while keeping exact vertical center
    const srcX = 0;
    const srcY = Math.min(SOURCE_CROP_TOP, Math.floor(fullH * 0.12));
    const srcW = fullW;
    const srcH = Math.max(1, fullH - srcY - Math.min(SOURCE_CROP_BOTTOM, Math.floor(fullH * 0.12)));

    // Cover math: fill 100% of canvas width & height with centered cropping
    const scale = Math.max(canvas.width / srcW, canvas.height / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    const drawX = (canvas.width - drawW) * 0.5;
    const drawY = (canvas.height - drawH) * 0.5;

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, srcX, srcY, srcW, srcH, drawX, drawY, drawW, drawH);
    lastDrawnIndex = index;
  }

  /**
   * Update minimal bottom loading filament.
   */
  function updateProgress() {
    const pct = Math.min(100, Math.round((loadedCount / frameCount) * 100));
    if (loaderBar) loaderBar.style.width = `${pct}%`;
    if (loaderEl) loaderEl.setAttribute('aria-valuenow', String(pct));
  }

  /**
   * Load and pre-decode a single frame using Image.decode() for zero-jank playback.
   */
  function loadSingleFrame(index) {
    if (frames[index]) return Promise.resolve(frames[index]);
    if (inFlightLoads.has(index)) return inFlightLoads.get(index);

    const promise = new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = frameUrls[index];

      const finish = (ok) => {
        inFlightLoads.delete(index);
        if (ok && !aborted) {
          frames[index] = img;
        }
        loadedCount += 1;
        updateProgress();
        resolve(ok ? img : null);
      };

      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(() => finish(true))
          .catch(() => {
            // Fallback in case decode() rejects even though the image is readable
            if (img.complete && img.naturalWidth > 0) {
              finish(true);
            } else {
              img.onload = () => finish(true);
              img.onerror = () => finish(false);
            }
          });
      } else {
        img.onload = () => finish(true);
        img.onerror = () => finish(false);
      }
    });

    inFlightLoads.set(index, promise);
    return promise;
  }

  /**
   * Concurrency-limited preload queue.
   * Prioritizes the final frame (index frameCount - 1) and frame 0 first so
   * Skip Intro and playback start are always instantaneous.
   */
  async function preloadFrames() {
    const lastIdx = frameCount - 1;
    const queue = [lastIdx];
    for (let i = 0; i < lastIdx; i++) {
      queue.push(i);
    }

    const isMobile = window.innerWidth <= 768;
    const workerCount = Math.max(2, isMobile ? Math.min(4, config.concurrency) : config.concurrency);
    let cursor = 0;

    async function worker() {
      while (cursor < queue.length && !aborted && !skipRequested) {
        const nextIndex = queue[cursor++];
        if (phase === 'revealed' || phase === 'exiting' || phase === 'entered') {
          // Stop loading remaining middle frames once intro is skipped/finished
          break;
        }
        await loadSingleFrame(nextIndex);
      }
    }

    const workers = Array.from({ length: workerCount }, () => worker());
    await Promise.all(workers);
    loaderDone = true;
  }

  /**
   * Set root phase class cleanly.
   */
  function setPhase(nextPhase) {
    phase = nextPhase;
    root.classList.remove('is-loading', 'is-playing', 'is-revealed', 'is-exiting', 'is-entered');
    root.classList.add(`is-${nextPhase}`);
  }

  /**
   * Reveal COSMOS title, subtitle, and glowing button after the final frame.
   */
  function revealTitle() {
    if (phase === 'revealed' || phase === 'exiting' || phase === 'entered') return;
    skipRequested = true;
    cancelScheduledWork();
    const lastIdx = frameCount - 1;

    if (frames[lastIdx]) {
      drawFrame(lastIdx);
      setPhase('revealed');
    } else {
      // If skipped very early before frame 096 decoded, fetch it right now
      loadSingleFrame(lastIdx).then(() => {
        drawFrame(lastIdx);
        setPhase('revealed');
      });
    }
  }

  function cancelScheduledWork() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (holdTimerId !== null) {
      clearTimeout(holdTimerId);
      holdTimerId = null;
    }
    if (revealTimerId !== null) {
      clearTimeout(revealTimerId);
      revealTimerId = null;
    }
  }

  /**
   * Frame-accurate requestAnimationFrame sequence player.
   */
  function startPlayback() {
    if (phase !== 'loading') return;

    if (prefersReducedMotion) {
      revealTitle();
      return;
    }

    setPhase('playing');
    drawFrame(0);
    currentFrameIndex = 0;

    // Brief cinematic breath on pure black/first frame before motion kicks in
    const frameDurationMs = 1000 / Math.max(1, config.fps);
    playbackStartTime = performance.now();

    const step = (now) => {
      if (phase !== 'playing') return;

      const elapsed = Math.max(0, now - playbackStartTime);
      const targetIndex = Math.min(frameCount - 1, Math.floor(elapsed / frameDurationMs));

      if (targetIndex !== currentFrameIndex) {
        currentFrameIndex = targetIndex;
        drawFrame(currentFrameIndex);
      }

      if (currentFrameIndex >= frameCount - 1) {
        rafId = null;
        revealTimerId = window.setTimeout(() => {
          revealTitle();
        }, config.revealDelayMs);
        return;
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
  }

  /**
   * Release decoded frame image references to free memory for the main site.
   */
  function releaseFrameMemory() {
    for (let i = 0; i < frames.length; i++) {
      if (i !== frameCount - 1) {
        frames[i] = null;
      }
    }
  }

  /**
   * Smoothly transition out of the intro into the main Solar System website.
   */
  function enterUniverse() {
    if (phase !== 'revealed') return;
    setPhase('exiting');

    window.setTimeout(() => {
      setPhase('entered');
      releaseFrameMemory();

      // Emit standard integration hook
      window.dispatchEvent(new CustomEvent('cosmos:enter'));

      if (typeof config.onEnter === 'function') {
        config.onEnter();
        return;
      }

      if (config.enterUrl) {
        window.location.href = config.enterUrl;
        return;
      }

      // Standalone preview fallback when no main website URL is wired yet
      if (fallbackEl) {
        fallbackEl.hidden = false;
      }
    }, 900);
  }

  /**
   * Skip directly to the settled final frame and title reveal.
   */
  function skipIntro() {
    if (phase === 'revealed' || phase === 'exiting' || phase === 'entered') return;
    revealTitle();
  }

  /**
   * Replay the intro cleanly (used in standalone preview mode).
   */
  function replayIntro() {
    if (fallbackEl) fallbackEl.hidden = true;
    lastDrawnIndex = -1;
    currentFrameIndex = 0;
    aborted = false;
    skipRequested = false;

    const allReady = frames.every(Boolean);
    if (allReady) {
      setPhase('loading');
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      holdTimerId = window.setTimeout(() => startPlayback(), config.initialBlackHoldMs);
    } else {
      window.location.reload();
    }
  }

  // Event listeners
  if (skipBtn) {
    skipBtn.addEventListener('click', skipIntro);
  }
  if (enterBtn) {
    enterBtn.addEventListener('click', enterUniverse);
  }
  if (replayBtn) {
    replayBtn.addEventListener('click', replayIntro);
  }

  // Keyboard support: Escape skips intro
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && (phase === 'loading' || phase === 'playing')) {
      skipIntro();
    }
  });

  // Keep playback clock smooth if user switches tabs mid-intro
  document.addEventListener('visibilitychange', () => {
    if (phase !== 'playing') return;
    if (document.hidden) {
      pausedAt = performance.now();
    } else if (pausedAt > 0) {
      playbackStartTime += performance.now() - pausedAt;
      pausedAt = 0;
    }
  });

  // Expose minimal debug/control API for easy integration into an existing website
  window.CosmosIntro = {
    skip: skipIntro,
    enter: enterUniverse,
    replay: replayIntro,
    getState: () => ({ phase, loadedCount, totalFrames: frameCount, currentFrameIndex }),
  };

  // Boot sequence: start on deep black -> preload all frames -> play smoothly
  async function boot() {
    if (prefersReducedMotion) {
      await loadSingleFrame(frameCount - 1);
      revealTitle();
      return;
    }

    const startTime = performance.now();
    await preloadFrames();

    if (aborted || skipRequested || phase !== 'loading') return;

    const elapsed = performance.now() - startTime;
    const remainingBlackHold = Math.max(0, config.initialBlackHoldMs - elapsed);

    holdTimerId = window.setTimeout(() => {
      if (loaderDone && !skipRequested && phase === 'loading') {
        startPlayback();
      }
    }, remainingBlackHold);
  }

  boot();
})();
