'use strict';

/**
 * HARPOON CLEPSYDRA
 * Procedural Web Audio synthesizer for siphon valve, water droplet, and full-vessel chime feedback.
 */
class SoundManager {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  /**
   * Initialize or resume the AudioContext following a user gesture.
   * @returns {AudioContext | null}
   */
  unlock() {
    if (!this.enabled) {
      return null;
    }

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        return null;
      }

      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch (_) {
      return null;
    }
  }

  /**
   * Play mechanical brass valve toggle feedback when activating or pausing the siphon.
   * @param {boolean} active
   */
  playSiphonToggle(active) {
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') {
      return;
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    const startFreq = active ? 260 : 390;
    const endFreq = active ? 460 : 210;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.12);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /**
   * Play a gentle water droplet plink whose pitch rises as the vessel fills.
   * @param {number} fillLevel Normalized level in [0, 1].
   */
  playDroplet(fillLevel = 0) {
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') {
      return;
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const baseFreq = 520 + Math.max(0, Math.min(1, fillLevel)) * 440;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * 0.85, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.28, now + 0.065);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /**
   * Play a luminous harmonic fantasy chime when the water collection vessel reaches 100%.
   */
  playVesselFull() {
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') {
      return;
    }

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5]; // C5, E5, G5, B5, C6

    notes.forEach((freq, index) => {
      const start = now + index * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.07, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.58);
    });
  }

  /**
   * Play brass/aqua gate unlock chime.
   */
  playGateOpen() {
    this._playArpeggio([392.0, 523.25, 659.25], 0.06, 0.065, 'triangle');
  }

  /**
   * Play magnetic polarity-bridge lock chime.
   */
  playBridgeLock() {
    this._playArpeggio([440.0, 554.37, 659.25, 880.0], 0.055, 0.065, 'sine');
  }

  /**
   * Play triumphant fanfare when completing Level 1.
   */
  playLevelComplete() {
    this._playArpeggio([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.08, 0.08, 'sine');
  }

  /**
   * Play subtle error tone for locked gate or water overshoot.
   */
  playError() {
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') {
      return;
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.linearRampToValueAtTime(140, now + 0.16);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /**
   * Play impact thud when losing a life.
   */
  playDamage() {
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') {
      return;
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.26);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  /**
   * Play metallic tension warning chime before a winch cable snaps.
   */
  playWinchWarning() {
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') {
      return;
    }
    this._playArpeggio([440.0, 587.33], 0.08, 0.04, 'triangle');
  }

  /**
   * Play crisp percussive snap when a taut winch cable releases.
   */
  playWinchSnap() {
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') {
      return;
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /**
   * Play triumphant harmonic chord when the Sky-Whale Heart awakens.
   */
  playHeartAwaken() {
    this._playArpeggio([392.0, 493.88, 587.33, 783.99, 987.77, 1174.66], 0.085, 0.075, 'triangle');
  }

  /**
   * Helper for clean multi-note fantasy arpeggios.
   * @private
   */
  _playArpeggio(freqs, stepSec, peakGain, type) {
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') {
      return;
    }
    const now = ctx.currentTime;
    freqs.forEach((freq, idx) => {
      const start = now + idx * stepSec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(peakGain, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  }
}
