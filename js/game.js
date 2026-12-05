'use strict';

/**
 * HARPOON CLEPSYDRA
 * Core canvas initialization, responsive viewport scaling, and game loop foundation.
 */
class GameEngine {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    if (!this.ctx) {
      throw new Error('Unable to acquire 2D rendering context.');
    }

    this.width = 0;
    this.height = 0;
    this.dpr = 1;

    this.isRunning = false;
    this.rafId = null;
    this.lastTimestamp = 0;
    this.elapsedTime = 0;
    this.maxDeltaTime = 0.1;

    this._onFrame = this._frame.bind(this);
    this._onResize = this.resize.bind(this);
    this._onVisibilityChange = this._handleVisibilityChange.bind(this);
  }

  /**
   * Attach listeners, size the canvas, and start the requestAnimationFrame loop.
   */
  init() {
    this.resize();
    window.addEventListener('resize', this._onResize);
    document.addEventListener('visibilitychange', this._onVisibilityChange);

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this._resizeObserver = new ResizeObserver(this._onResize);
      this._resizeObserver.observe(this.canvas.parentElement);
    }

    this.start();
  }

  /**
   * Synchronize the canvas backing buffer with its CSS display size and devicePixelRatio.
   */
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return;
    }

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;

    const targetWidth = Math.round(rect.width * this.dpr);
    const targetHeight = Math.round(rect.height * this.dpr);

    if (this.canvas.width !== targetWidth || this.canvas.height !== targetHeight) {
      this.canvas.width = targetWidth;
      this.canvas.height = targetHeight;
    }

    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  /**
   * Begin the game loop.
   */
  start() {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    this.lastTimestamp = performance.now();
    this.rafId = window.requestAnimationFrame(this._onFrame);
  }

  /**
   * Halt the game loop.
   */
  stop() {
    this.isRunning = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  /**
   * Clean up listeners and loop state.
   */
  destroy() {
    this.stop();
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
  }

  /**
   * Reset frame timing when returning to an inactive tab.
   */
  _handleVisibilityChange() {
    if (!document.hidden) {
      this.lastTimestamp = performance.now();
    }
  }

  /**
   * Internal requestAnimationFrame callback.
   * @param {number} timestamp
   */
  _frame(timestamp) {
    if (!this.isRunning) {
      return;
    }

    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    const dt = Math.min(Math.max(rawDt, 0), this.maxDeltaTime);
    this.lastTimestamp = timestamp;

    this.update(dt);
    this.render(this.ctx);

    this.rafId = window.requestAnimationFrame(this._onFrame);
  }

  /**
   * Advance non-gameplay ambient state.
   * @param {number} dt Delta time in seconds.
   */
  update(dt) {
    this.elapsedTime += dt;
  }

  /**
   * Render the base canvas backdrop and title frame.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    const { width, height, elapsedTime } = this;
    if (width === 0 || height === 0) {
      return;
    }

    // Atmospheric backdrop gradient
    const bg = ctx.createRadialGradient(
      width * 0.5,
      height * 0.42,
      width * 0.05,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72
    );
    bg.addColorStop(0, '#14263b');
    bg.addColorStop(0.6, '#0b1422');
    bg.addColorStop(1, '#060a11');

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle animated clepsydra pulse ring to verify the active loop
    const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * 1.6);
    const radius = Math.min(width, height) * (0.16 + pulse * 0.015);

    ctx.save();
    ctx.strokeStyle = `rgba(116, 206, 224, ${0.18 + pulse * 0.14})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(width * 0.5, height * 0.46, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Title watermark
    ctx.fillStyle = '#d9ecf7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleSize = Math.max(20, Math.round(Math.min(width, height) * 0.058));
    ctx.font = `600 ${titleSize}px "Cinzel", "Georgia", serif`;
    ctx.fillText('HARPOON CLEPSYDRA', width * 0.5, height * 0.46);

    // Subtitle status
    ctx.fillStyle = 'rgba(173, 212, 232, 0.65)';
    const subSize = Math.max(11, Math.round(titleSize * 0.34));
    ctx.font = `400 ${subSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillText('CANVAS INITIALIZED · READY', width * 0.5, height * 0.46 + titleSize * 0.95);
    ctx.restore();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    console.error('Missing #game-canvas element.');
    return;
  }

  const engine = new GameEngine(canvas);
  engine.init();

  window.HarpoonClepsydra = { engine };
});
