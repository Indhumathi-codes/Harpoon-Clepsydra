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

    this.virtualWidth = 1280;
    this.virtualHeight = 720;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;

    this.isRunning = false;
    this.rafId = null;
    this.lastTimestamp = 0;
    this.elapsedTime = 0;
    this.maxDeltaTime = 0.1;

    this.skyEnvironment = new SkyEnvironment();

    this._onFrame = this._frame.bind(this);
    this._onResize = this.resize.bind(this);
    this._onVisibilityChange = this._handleVisibilityChange.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerLeave = this._handlePointerLeave.bind(this);
  }

  /**
   * Attach listeners, size the canvas, and start the requestAnimationFrame loop.
   */
  init() {
    this.resize();
    window.addEventListener('resize', this._onResize);
    document.addEventListener('visibilitychange', this._onVisibilityChange);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerleave', this._onPointerLeave);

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
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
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
   * Forward normalized pointer position for subtle background parallax depth.
   * @param {PointerEvent} event
   */
  _handlePointerMove(event) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return;
    }
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    this.skyEnvironment.setPointerOffset(nx, ny);
  }

  _handlePointerLeave() {
    this.skyEnvironment.setPointerOffset(0, 0);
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
    this.skyEnvironment.update(dt, this.elapsedTime);
  }

  /**
   * Render the sky-whale cloud dock environment and title overlay.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    const { width, height, virtualWidth, virtualHeight } = this;
    if (width === 0 || height === 0) {
      return;
    }

    ctx.save();
    ctx.scale(width / virtualWidth, height / virtualHeight);

    this.skyEnvironment.render(ctx, virtualWidth, virtualHeight, this.elapsedTime);
    this._renderTitleScreen(ctx, virtualWidth, virtualHeight);

    ctx.restore();
  }

  /**
   * Render the working title screen emblem over the sky backdrop.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   */
  _renderTitleScreen(ctx, width, height) {
    const centerX = width * 0.5;
    const centerY = height * 0.42;
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsedTime * 1.6);

    ctx.save();

    // Soft radial scrim behind title text so typography remains crisp over bright clouds
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.scale(1, 0.44);
    const scrim = ctx.createRadialGradient(0, 0, 30, 0, 0, 380);
    scrim.addColorStop(0, 'rgba(6, 14, 26, 0.48)');
    scrim.addColorStop(0.55, 'rgba(6, 14, 26, 0.18)');
    scrim.addColorStop(1, 'rgba(6, 14, 26, 0)');
    ctx.fillStyle = scrim;
    ctx.beginPath();
    ctx.arc(0, 0, 380, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Subtle animated clepsydra pulse ring
    const ringRadius = 104 + pulse * 8;
    ctx.strokeStyle = `rgba(148, 224, 238, ${(0.22 + pulse * 0.16).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(centerX, centerY, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Outer dashed astral ring
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(this.elapsedTime * 0.08);
    ctx.setLineDash([6, 14]);
    ctx.strokeStyle = 'rgba(232, 204, 152, 0.24)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Title text with subtle luminous shadow
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(5, 12, 24, 0.85)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 3;

    ctx.fillStyle = '#eef6fb';
    ctx.font = '600 54px "Cinzel", "Georgia", serif';
    ctx.fillText('HARPOON CLEPSYDRA', centerX, centerY);

    // Ornamental divider lines
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = 'rgba(222, 198, 152, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(centerX - 165, centerY + 38);
    ctx.lineTo(centerX - 24, centerY + 38);
    ctx.moveTo(centerX + 24, centerY + 38);
    ctx.lineTo(centerX + 165, centerY + 38);
    ctx.stroke();

    // Center diamond ornament
    ctx.fillStyle = 'rgba(154, 234, 242, 0.78)';
    ctx.beginPath();
    ctx.moveTo(centerX, centerY + 33);
    ctx.lineTo(centerX + 5, centerY + 38);
    ctx.lineTo(centerX, centerY + 43);
    ctx.lineTo(centerX - 5, centerY + 38);
    ctx.closePath();
    ctx.fill();

    // Subtitle status
    ctx.fillStyle = 'rgba(202, 231, 244, 0.86)';
    ctx.font = '400 15px system-ui, -apple-system, sans-serif';
    ctx.fillText('CANVAS INITIALIZED · READY', centerX, centerY + 62);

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
