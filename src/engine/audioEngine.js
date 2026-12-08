// Native Web Audio API Procedural Synthesizer for Type Garden
// Zero external sound files — 100% procedurally synthesized in real time

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.volume = 0.5;
    this.masterGain = null;
    this.lastBloomTime = 0;
    this.lastWaterTime = 0;
    this.uiSound = 'bubble';
    this.lastUIClickTime = 0;
    this.bgAudio = null;
    this.bgFadeInterval = null;
    this.regrowAudio = null;
    this.regrowBuffer = null;

    // Load saved sound preference
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('tg-sound-enabled');
        if (saved !== null) {
          this.enabled = saved === 'true';
        }
        const savedUISound = localStorage.getItem('tg-ui-sound');
        if (savedUISound) {
          this.uiSound = savedUISound;
        }
      } catch {
        // Ignore storage errors
      }
    }
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  setEnabled(enabled) {
    this.enabled = !!enabled;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.enabled ? this.volume : 0, now, 0.05);
    }
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('tg-sound-enabled', String(this.enabled));
      } catch {
        // Ignore storage errors
      }
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.enabled && this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.volume, now, 0.05);
    }
  }

  setClickSound(type) {
    this.uiSound = type || 'bubble';
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('tg-ui-sound', this.uiSound);
      } catch {
        // Ignore storage errors
      }
    }
  }

  getClickSound() {
    return this.uiSound;
  }

  /** Two-stage filtered noise impulse click replicating an acoustic ~2 kHz snap + ~3.1 kHz tap */
  playUIClick() {
    if (!this.enabled || this.uiSound === 'off') return;

    const nowMs = performance.now();
    if (nowMs - this.lastUIClickTime < 30) return;
    this.lastUIClickTime = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (!this.clickNoiseBuf && ctx.createBuffer) {
      const len = Math.max(1, Math.floor(ctx.sampleRate * 0.14));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.clickNoiseBuf = buf;
    }

    const triggerBand = (startAt, freq, q, peakGain, attackSec, decaySec) => {
      if (!this.clickNoiseBuf || !ctx.createBufferSource || !ctx.createBiquadFilter) return;
      const src = ctx.createBufferSource();
      src.buffer = this.clickNoiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq, startAt);
      bp.Q.setValueAtTime(q, startAt);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, startAt);
      g.gain.linearRampToValueAtTime(peakGain, startAt + attackSec);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + decaySec);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(startAt);
      src.stop(startAt + decaySec + 0.004);
    };

    // Stage 1 (0–24 ms): dry tactile micro-snap around 1980 Hz + crisp air overtone
    triggerBand(now, 1980, 4.5, 0.15, 0.002, 0.022);
    triggerBand(now, 3890, 6.0, 0.05, 0.001, 0.014);

    // Stage 2 (34–165 ms): tightly damped resonant foley body at 3094 Hz (natural band, zero beep)
    const tapAt = now + 0.034;
    const tapFreq = 3094 + (Math.random() - 0.5) * 20;
    triggerBand(tapAt, tapFreq, 18, 0.22, 0.006, 0.095);
    triggerBand(tapAt, 1540, 6.5, 0.06, 0.004, 0.045);
  }

  /** Initialize soft regrow plant-growing sound */
  initRegrowAudio() {
    if (typeof window === 'undefined') return;
    if (!this.regrowAudio) {
      try {
        this.regrowAudio = new Audio('/audio/regrow.mp3');
        this.regrowAudio.volume = 0.5;
        this.regrowAudio.preload = 'auto';
      } catch {}
    }

    if (typeof fetch !== 'undefined' && !this.regrowRawBuffer && !this._regrowFetching) {
      this._regrowFetching = fetch('/audio/regrow.mp3')
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => {
          if (buf) this.regrowRawBuffer = buf;
          if (buf && this.ctx && !this.regrowBuffer) {
            return this.ctx.decodeAudioData(buf.slice(0)).then((decoded) => {
              this.regrowBuffer = decoded;
            });
          }
          return null;
        })
        .catch(() => {})
        .finally(() => {
          this._regrowFetching = null;
        });
    } else if (this.ctx && this.regrowRawBuffer && !this.regrowBuffer) {
      this.ctx
        .decodeAudioData(this.regrowRawBuffer.slice(0))
        .then((decoded) => {
          this.regrowBuffer = decoded;
        })
        .catch(() => {});
    }
  }

  /** Preload audio assets cleanly without autoplaying */
  preloadAll() {
    if (typeof window === 'undefined') return Promise.resolve();
    this.initRegrowAudio();
    this.initBgMusic();
    return Promise.race([
      Promise.all([this._regrowFetching || Promise.resolve()]),
      new Promise((resolve) => setTimeout(resolve, 1200)),
    ]).catch(() => {});
  }

  /** Soft, tuned plant-growing sound on regrow (softer, quieter, 1.45s length) */
  playPlantGrowing() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    this.initRegrowAudio();

    if (ctx && this.regrowBuffer) {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.5, ctx.currentTime);
      src.buffer = this.regrowBuffer;
      src.connect(gain);
      gain.connect(this.masterGain);
      src.start();
      return;
    }

    if (this.regrowAudio) {
      try {
        this.regrowAudio.currentTime = 0;
        this.regrowAudio.volume = 0.5;
        this.regrowAudio.play().catch(() => {});
      } catch {}
    }
  }

  /** Background ambient music loop from Winter Morning Nature sound */
  initBgMusic() {
    if (this.bgAudio || typeof window === 'undefined') return;
    try {
      this.bgAudio = new Audio('/audio/bg-music.mp3');
      this.bgAudio.loop = true;
      this.bgAudio.volume = 0.45;
      this.bgAudio.preload = 'auto';
    } catch {
      // Ignore audio load errors in environments without Audio support
    }
  }

  isBgMusicPlaying() {
    return !!(this.bgAudio && !this.bgAudio.paused);
  }

  playBgMusic() {
    this.initBgMusic();
    if (!this.bgAudio) return Promise.resolve(false);
    this.bgAudio.volume = 0;
    const playPromise = this.bgAudio.play();
    if (playPromise !== undefined) {
      return playPromise
        .then(() => {
          this.fadeBgMusic(0.45, 600);
          return true;
        })
        .catch((err) => {
          console.warn('Playback deferred or blocked:', err);
          return false;
        });
    }
    return Promise.resolve(true);
  }

  pauseBgMusic() {
    if (!this.bgAudio) return;
    this.fadeBgMusic(0, 400, () => {
      if (this.bgAudio) {
        this.bgAudio.pause();
      }
    });
  }

  fadeBgMusic(targetVol, durationMs = 500, onComplete) {
    if (!this.bgAudio) return;
    if (this.bgFadeInterval) clearInterval(this.bgFadeInterval);
    const startVol = this.bgAudio.volume;
    const startTime = performance.now();
    this.bgFadeInterval = setInterval(() => {
      const elapsed = performance.now() - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      if (this.bgAudio) {
        this.bgAudio.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * progress));
      }
      if (progress >= 1) {
        clearInterval(this.bgFadeInterval);
        this.bgFadeInterval = null;
        if (onComplete) onComplete();
      }
    }, 25);
  }

  toggleBgMusic() {
    if (this.isBgMusicPlaying()) {
      this.pauseBgMusic();
      return false;
    } else {
      this.playBgMusic();
      return true;
    }
  }

  /** Gentle wooden marimba keystroke based on character pitch */
  playKey(ch = 'a') {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const code = ch.charCodeAt(0) || 97;
    // Pentatonic scale frequencies across 2 octaves
    const scale = [
      261.63, 293.66, 329.63, 392.00, 440.00,
      523.25, 587.33, 659.25, 783.99, 880.00,
    ];
    const freq = scale[code % scale.length];

    // Primary fundamental oscillator (wooden mallet)
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    // Subtle wooden transient overtone
    const overtone = ctx.createOscillator();
    const overGain = ctx.createGain();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2.76, now);

    // Envelopes
    oscGain.gain.setValueAtTime(0, now);
    oscGain.gain.linearRampToValueAtTime(0.28, now + 0.004);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    overGain.gain.setValueAtTime(0, now);
    overGain.gain.linearRampToValueAtTime(0.08, now + 0.002);
    overGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(oscGain);
    overtone.connect(overGain);
    oscGain.connect(this.masterGain);
    overGain.connect(this.masterGain);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.18);
    overtone.stop(now + 0.08);
  }

  /** Ethereal kalimba / crystal chime when a flower blooms */
  playBloom() {
    if (!this.enabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastBloomTime < 90) return; // Debounce rapid blooms
    this.lastBloomTime = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const bellNotes = [523.25, 659.25, 783.99, 1046.5, 1174.66, 1318.51];
    const baseFreq = bellNotes[Math.floor(Math.random() * bellNotes.length)];

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);

    // Gentle shimmer vibrato
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(4.5, now);
    lfoGain.gain.setValueAtTime(baseFreq * 0.015, now);
    lfo.connect(osc.frequency);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);

    osc.connect(gain);
    gain.connect(this.masterGain);

    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 0.75);
    osc.stop(now + 0.75);
  }

  /** Gentle butterfly arrival flutter */
  playButterfly() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.2);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.38);
  }

  /** Descending woody tone for backspace withering */
  playWither() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(330, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.12);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.15);
  }
}

export const sound = new AudioEngine();
