'use strict';

/**
 * HARPOON CLEPSYDRA
 * Core canvas initialization, responsive viewport scaling, scene state, and game loop.
 */
class GameEngine {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {Object} [uiRefs]
   */
  constructor(canvas, uiRefs = {}) {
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

    this.scene = 'title';
    this.isInstructionsOpen = false;
    this.skyEnvironment = new SkyEnvironment();
    this.player = new Player();

    this.ui = {
      stage: uiRefs.stage || canvas.parentElement,
      titleScreen: uiRefs.titleScreen || null,
      gameplayScreen: uiRefs.gameplayScreen || null,
      howToPlayPanel: uiRefs.howToPlayPanel || null,
      startBtn: uiRefs.startBtn || null,
      instructionsBtn: uiRefs.instructionsBtn || null,
      closeInstructionsBtn: uiRefs.closeInstructionsBtn || null,
      returnTitleBtn: uiRefs.returnTitleBtn || null,
    };

    this._onFrame = this._frame.bind(this);
    this._onResize = this.resize.bind(this);
    this._onVisibilityChange = this._handleVisibilityChange.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerLeave = this._handlePointerLeave.bind(this);
    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onWindowBlur = this._handleWindowBlur.bind(this);
    this._onStartClick = () => this.startGame();
    this._onInstructionsClick = () => this.openInstructions();
    this._onCloseInstructionsClick = () => this.closeInstructions();
    this._onReturnTitleClick = () => this.returnToTitle();
    this._onBackdropClick = (event) => {
      if (event.target === this.ui.howToPlayPanel) {
        this.closeInstructions();
      }
    };
  }

  /**
   * Attach listeners, bind menu controls, size the canvas, and start the loop.
   */
  init() {
    this.resize();
    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onWindowBlur);
    document.addEventListener('visibilitychange', this._onVisibilityChange);

    const pointerTarget = this.ui.stage || this.canvas;
    pointerTarget.addEventListener('pointermove', this._onPointerMove);
    pointerTarget.addEventListener('pointerleave', this._onPointerLeave);

    if (typeof ResizeObserver !== 'undefined' && this.ui.stage) {
      this._resizeObserver = new ResizeObserver(this._onResize);
      this._resizeObserver.observe(this.ui.stage);
    }

    this._bindMenuControls();
    this.setScene('title');
    this.start();
  }

  _bindMenuControls() {
    if (this.ui.startBtn) {
      this.ui.startBtn.addEventListener('click', this._onStartClick);
    }
    if (this.ui.instructionsBtn) {
      this.ui.instructionsBtn.addEventListener('click', this._onInstructionsClick);
    }
    if (this.ui.closeInstructionsBtn) {
      this.ui.closeInstructionsBtn.addEventListener('click', this._onCloseInstructionsClick);
    }
    if (this.ui.returnTitleBtn) {
      this.ui.returnTitleBtn.addEventListener('click', this._onReturnTitleClick);
    }
    if (this.ui.howToPlayPanel) {
      this.ui.howToPlayPanel.addEventListener('click', this._onBackdropClick);
    }
  }

  /**
   * Switch active scene between 'title' and 'gameplay'.
   * @param {'title' | 'gameplay'} nextScene
   */
  setScene(nextScene) {
    this.scene = nextScene;
    if (this.ui.stage) {
      this.ui.stage.dataset.scene = nextScene;
    }

    const isTitle = nextScene === 'title';
    this.player.clearInput();
    this.player.canMove = !isTitle;

    if (!isTitle && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    this._toggleOverlay(this.ui.titleScreen, isTitle);
    this._toggleOverlay(this.ui.gameplayScreen, !isTitle);

    if (!isTitle && this.isInstructionsOpen) {
      this.closeInstructions();
    }
  }

  _toggleOverlay(element, visible) {
    if (!element) {
      return;
    }
    element.hidden = !visible;
    element.setAttribute('aria-hidden', String(!visible));
    element.classList.toggle('is-active', visible);
  }

  /**
   * Transition from the title screen to the main gameplay scene.
   */
  startGame() {
    this.closeInstructions();
    this.setScene('gameplay');
  }

  /**
   * Return from the gameplay scene to the title screen.
   */
  returnToTitle() {
    this.setScene('title');
  }

  /**
   * Display the How To Play modal section.
   */
  openInstructions() {
    if (!this.ui.howToPlayPanel) {
      return;
    }
    this.isInstructionsOpen = true;
    this.ui.howToPlayPanel.hidden = false;
    this.ui.howToPlayPanel.setAttribute('aria-hidden', 'false');
    window.requestAnimationFrame(() => {
      if (this.ui.howToPlayPanel) {
        this.ui.howToPlayPanel.classList.add('is-open');
      }
    });
    if (this.ui.instructionsBtn) {
      this.ui.instructionsBtn.setAttribute('aria-expanded', 'true');
    }
  }

  /**
   * Hide the How To Play modal section.
   */
  closeInstructions() {
    if (!this.ui.howToPlayPanel) {
      return;
    }
    this.isInstructionsOpen = false;
    this.ui.howToPlayPanel.classList.remove('is-open');
    this.ui.howToPlayPanel.hidden = true;
    this.ui.howToPlayPanel.setAttribute('aria-hidden', 'true');
    if (this.ui.instructionsBtn) {
      this.ui.instructionsBtn.setAttribute('aria-expanded', 'false');
    }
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
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onWindowBlur);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);

    const pointerTarget = this.ui.stage || this.canvas;
    pointerTarget.removeEventListener('pointermove', this._onPointerMove);
    pointerTarget.removeEventListener('pointerleave', this._onPointerLeave);

    if (this.ui.startBtn) {
      this.ui.startBtn.removeEventListener('click', this._onStartClick);
    }
    if (this.ui.instructionsBtn) {
      this.ui.instructionsBtn.removeEventListener('click', this._onInstructionsClick);
    }
    if (this.ui.closeInstructionsBtn) {
      this.ui.closeInstructionsBtn.removeEventListener('click', this._onCloseInstructionsClick);
    }
    if (this.ui.returnTitleBtn) {
      this.ui.returnTitleBtn.removeEventListener('click', this._onReturnTitleClick);
    }
    if (this.ui.howToPlayPanel) {
      this.ui.howToPlayPanel.removeEventListener('click', this._onBackdropClick);
    }
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
  }

  _handleKeyDown(event) {
    if (event.key === 'Escape' && this.isInstructionsOpen) {
      this.closeInstructions();
      return;
    }

    if (this.scene !== 'gameplay' || this.isInstructionsOpen) {
      return;
    }

    const key = event.key.toLowerCase();
    if (event.code === 'KeyA' || key === 'a') {
      this.player.setMoveInput('left', true);
    } else if (event.code === 'KeyD' || key === 'd') {
      this.player.setMoveInput('right', true);
    } else if (event.code === 'Space' || event.key === ' ') {
      event.preventDefault();
      this.player.setJumpInput(true);
    }
  }

  _handleKeyUp(event) {
    const key = event.key.toLowerCase();
    if (event.code === 'KeyA' || key === 'a') {
      this.player.setMoveInput('left', false);
    } else if (event.code === 'KeyD' || key === 'd') {
      this.player.setMoveInput('right', false);
    } else if (event.code === 'Space' || event.key === ' ') {
      this.player.setJumpInput(false);
    }
  }

  _handleWindowBlur() {
    this.player.clearInput();
  }

  /**
   * Reset frame timing when returning to an inactive tab.
   */
  _handleVisibilityChange() {
    if (document.hidden) {
      this.player.clearInput();
    } else {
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
   * Advance non-gameplay ambient state and character idle animation.
   * @param {number} dt Delta time in seconds.
   */
  update(dt) {
    this.elapsedTime += dt;
    this.skyEnvironment.update(dt, this.elapsedTime);

    const platforms = this.skyEnvironment.getPlatforms(this.elapsedTime);
    this.player.update(dt, platforms, this.virtualWidth, this.virtualHeight);
  }

  /**
   * Render the sky-whale cloud dock environment and active scene entities.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    const { width, height, virtualWidth, virtualHeight } = this;
    if (width === 0 || height === 0) {
      return;
    }

    const scale = Math.max(width / virtualWidth, height / virtualHeight);
    const scaledWidth = virtualWidth * scale;
    const scaledHeight = virtualHeight * scale;
    const minOffsetX = width - scaledWidth;

    let offsetX = (width - scaledWidth) * 0.5;
    if (this.scene === 'gameplay' && scaledWidth > width + 1) {
      const focusX = this.player.x + 40;
      offsetX = Math.max(minOffsetX, Math.min(0, width * 0.5 - focusX * scale));
    }
    const offsetY = (height - scaledHeight) * 0.5;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    this.skyEnvironment.render(ctx, virtualWidth, virtualHeight, this.elapsedTime);
    if (this.scene === 'title') {
      this._renderTitleBackdropMotif(ctx, virtualWidth, virtualHeight);
    } else if (this.scene === 'gameplay') {
      this.player.render(ctx);
    }

    ctx.restore();
  }

  /**
   * Render subtle animated clepsydra rings behind the HTML title overlay.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   */
  _renderTitleBackdropMotif(ctx, width, height) {
    const centerX = width * 0.5;
    const centerY = height * 0.42;
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsedTime * 1.6);

    ctx.save();
    const ringRadius = 112 + pulse * 8;
    ctx.strokeStyle = `rgba(148, 224, 238, ${(0.18 + pulse * 0.14).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(centerX, centerY, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.translate(centerX, centerY);
    ctx.rotate(this.elapsedTime * 0.08);
    ctx.setLineDash([6, 14]);
    ctx.strokeStyle = 'rgba(232, 204, 152, 0.22)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    console.error('Missing #game-canvas element.');
    return;
  }

  const engine = new GameEngine(canvas, {
    stage: document.getElementById('game-stage'),
    titleScreen: document.getElementById('title-screen'),
    gameplayScreen: document.getElementById('gameplay-screen'),
    howToPlayPanel: document.getElementById('how-to-play-panel'),
    startBtn: document.getElementById('start-game-btn'),
    instructionsBtn: document.getElementById('instructions-btn'),
    closeInstructionsBtn: document.getElementById('close-instructions-btn'),
    returnTitleBtn: document.getElementById('return-title-btn'),
  });
  engine.init();

  window.HarpoonClepsydra = { engine, player: engine.player };
});
