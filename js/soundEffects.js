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
}
