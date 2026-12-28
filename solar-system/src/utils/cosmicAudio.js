/**
 * COSMOS Procedural Web Audio Sound-Design System.
 * - Pure Web Audio synthesis: zero large audio downloads, zero licensing/CORS
 *   risk, seamless infinite loop, and zero interference with 3D rendering.
 * - Muted by default; activates only on explicit user interaction.
 * - Single-instance guard prevents duplicate ambient beds.
 * - Suspends AudioContext after smooth fade-out so muted state uses zero CPU.
 * - Remembers preference for the current session via sessionStorage.
 */

const SESSION_KEY = 'cosmos-sound-enabled';

// Subtle Lydian-inspired frequencies giving every world a distinct calm resonance
const BODY_FREQUENCIES = {
  sun: 146.83,     // D3 — warm foundational tone
  mercury: 220.0,  // A3
  venus: 246.94,   // B3
  earth: 293.66,   // D4 — serene home fifth
  mars: 329.63,    // E4
  jupiter: 196.0,  // G3 — vast deep resonance
  saturn: 261.63,  // C4 — poised luminous tone
  uranus: 369.99,  // F#4 — airy cyan sheen
  neptune: 440.0,  // A4 — distant azure shimmer
};

function safeGetSessionPref() {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === 'true';
  } catch {
    return false;
  }
}

function safeSetSessionPref(enabled) {
  try {
    window.sessionStorage.setItem(SESSION_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota or privacy-mode failures
  }
}

class CosmicAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.ambientGain = null;
    this.sfxGain = null;
    this.reverbNode = null;
    this.enabled = false;
    this.initialized = false;
    this.suspendTimer = null;
    this.lastSfxTime = {};
  }

  hasSavedSessionPreference() {
    return safeGetSessionPref();
  }

  /**
   * Generate a silky algorithmic deep-space convolution impulse response
   * (~2.6s soft tail) so SFX and pads sit inside a vast cosmic hall.
   */
  createSpaceImpulse(ctx) {
    const duration = 2.6;
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const channel = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2.8);
        channel[i] = (Math.random() * 2 - 1) * decay * 0.42;
      }
    }
    return impulse;
  }

  /**
   * Build a seamlessly cross-faded pink-noise buffer so the solar-wind loop
   * never clicks or pops at the boundary.
   */
  createSeamlessWindBuffer(ctx) {
    const duration = 6;
    const length = ctx.sampleRate * duration;
    const fadeLen = Math.floor(ctx.sampleRate * 0.6);
    const raw = new Float32Array(length + fadeLen);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < raw.length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      raw[i] = (b0 + b1 + b2 + white * 0.012) * 0.16;
    }

    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      if (i < fadeLen) {
        const t = i / fadeLen;
        out[i] = raw[i] * t + raw[length + i] * (1 - t);
      } else {
        out[i] = raw[i];
      }
    }
    return buffer;
  }

  init() {
    if (this.initialized) return true;

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;

      const ctx = new AudioCtx();

      // Master bus
      const master = ctx.createGain();
      master.gain.value = 0.0;
      master.connect(ctx.destination);

      // Subtle shared space reverb bus
      const reverb = ctx.createConvolver();
      reverb.buffer = this.createSpaceImpulse(ctx);
      const reverbGain = ctx.createGain();
      reverbGain.gain.value = 0.34;
      reverb.connect(reverbGain);
      reverbGain.connect(master);

      // Ambient bed bus
      const ambientBus = ctx.createGain();
      ambientBus.gain.value = 0.56;
      ambientBus.connect(master);
      ambientBus.connect(reverb);

      // SFX bus (slightly brighter, delicate presence)
      const sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.42;
      sfxBus.connect(master);
      sfxBus.connect(reverb);

      // Warm breathing low-pass filter for deep-space drone
      const padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 285;
      padFilter.Q.value = 0.75;
      padFilter.connect(ambientBus);

      const filterLfo = ctx.createOscillator();
      const filterLfoGain = ctx.createGain();
      filterLfo.type = 'sine';
      filterLfo.frequency.value = 0.048;
      filterLfoGain.gain.value = 115;
      filterLfo.connect(filterLfoGain);
      filterLfoGain.connect(padFilter.frequency);
      filterLfo.start();

      // Layered deep-space harmonic chord (D open-fifth + subtle ninth)
      const voices = [
        { freq: 36.71, type: 'sine', gain: 0.24, detune: 0 },     // D1 sub warmth
        { freq: 73.42, type: 'sine', gain: 0.22, detune: -3 },    // D2
        { freq: 110.0, type: 'triangle', gain: 0.11, detune: 4 }, // A2
        { freq: 146.83, type: 'sine', gain: 0.085, detune: -5 },  // D3
        { freq: 220.0, type: 'sine', gain: 0.045, detune: 6 },    // A3
        { freq: 164.81, type: 'sine', gain: 0.032, detune: 2.5 }, // E3 faint mystery
      ];

      voices.forEach((v, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = v.type;
        osc.frequency.value = v.freq;
        osc.detune.value = v.detune;
        g.gain.value = v.gain;

        // Very slow breathing modulation on upper harmonics
        if (idx >= 3) {
          const swell = ctx.createOscillator();
          const swellGain = ctx.createGain();
          swell.type = 'sine';
          swell.frequency.value = 0.03 + idx * 0.011;
          swellGain.gain.value = v.gain * 0.45;
          swell.connect(swellGain);
          swellGain.connect(g.gain);
          swell.start();
        }

        osc.connect(g);
        g.connect(padFilter);
        osc.start();
      });

      // Seamless pink-noise solar wind layer
      const wind = ctx.createBufferSource();
      wind.buffer = this.createSeamlessWindBuffer(ctx);
      wind.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 210;
      windFilter.Q.value = 0.65;

      const windGain = ctx.createGain();
      windGain.gain.value = 0.14;

      wind.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(ambientBus);
      wind.start();

      this.ctx = ctx;
      this.masterGain = master;
      this.ambientGain = ambientBus;
      this.sfxGain = sfxBus;
      this.reverbNode = reverb;
      this.initialized = true;
      return true;
    } catch {
      return false;
    }
  }

  canPlaySfx(tag, cooldownMs = 90) {
    if (!this.enabled || !this.ctx || !this.sfxGain) return false;
    const now = performance.now();
    const prev = this.lastSfxTime[tag] || 0;
    if (now - prev < cooldownMs) return false;
    this.lastSfxTime[tag] = now;
    return true;
  }

  setEnabled(next, { persist = true } = {}) {
    this.enabled = Boolean(next);
    if (persist) {
      safeSetSessionPref(this.enabled);
    }

    if (this.suspendTimer) {
      clearTimeout(this.suspendTimer);
      this.suspendTimer = null;
    }

    if (this.enabled) {
      if (!this.init()) {
        this.enabled = false;
        return false;
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.3, now + 1.25);
      this.playToggleOn();
    } else if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.0, now + 0.72);
      // Suspend once faded out to save CPU while muted
      this.suspendTimer = window.setTimeout(() => {
        if (!this.enabled && this.ctx && this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      }, 820);
    }

    return this.enabled;
  }

  playToggleOn() {
    if (!this.ctx || !this.sfxGain) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(293.66, now);
      osc.frequency.exponentialRampToValueAtTime(440.0, now + 0.28);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.6);
    } catch {
      // Ignore Web Audio transient errors
    }
  }

  /** Soft harmonic chime tuned per celestial body */
  playSelectPlanet(bodyId) {
    if (!this.canPlaySfx('select', 100)) return;
    try {
      const baseFreq = BODY_FREQUENCIES[bodyId] || 293.66;
      const now = this.ctx.currentTime;

      [1, 1.5].forEach((mult, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq * mult, now);

        const peak = i === 0 ? 0.16 : 0.065;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak, now + 0.03 + i * 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.68 + i * 0.22);

        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.95);
      });
    } catch {
      // Graceful silence
    }
  }

  /** Gentle rising cinematic breath when entering Planet Exploration Mode */
  playEnterExploration() {
    if (!this.canPlaySfx('explore', 180)) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(73.42, now);
      osc.frequency.exponentialRampToValueAtTime(110.0, now + 0.72);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(180, now);
      filter.frequency.exponentialRampToValueAtTime(520, now + 0.55);
      filter.frequency.exponentialRampToValueAtTime(160, now + 1.15);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 1.25);
    } catch {
      // Graceful silence
    }
  }

  /** Smooth dissolving downward tone when returning to full Solar System View */
  playReturnOverview() {
    if (!this.canPlaySfx('overview', 180)) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(146.83, now);
      osc.frequency.exponentialRampToValueAtTime(73.42, now + 0.78);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.85);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.92);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.96);
    } catch {
      // Graceful silence
    }
  }

  /** Whisper-soft panel glass shimmer on open */
  playPanelOpen() {
    if (!this.canPlaySfx('panel-open', 140)) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.18);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.36);
    } catch {
      // Graceful silence
    }
  }

  /** Soft settling tone when closing the info panel */
  playPanelClose() {
    if (!this.canPlaySfx('panel-close', 140)) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(392.0, now);
      osc.frequency.exponentialRampToValueAtTime(261.63, now + 0.22);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.045, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);

      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.32);
    } catch {
      // Graceful silence
    }
  }

  /** Crisp minimal tactile tick for navigation & simulation buttons */
  playNavClick() {
    if (!this.canPlaySfx('nav', 60)) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.055);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.075, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.09);
    } catch {
      // Graceful silence
    }
  }
}

export const cosmicAudio = new CosmicAudioEngine();
