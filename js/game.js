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
    this.sound = new SoundManager();
    this.skyEnvironment = new SkyEnvironment();
    this.waterSiphon = new WaterSiphon({
      onDropletImpact: (fillLevel) => this.sound.playDroplet(fillLevel),
      onVesselFull: () => this.sound.playVesselFull(),
    });
    this.player = new Player();

    this._lastSiphonActive = null;
    this._lastSiphonNear = null;
    this._lastSiphonFull = null;
    this._lastWaterPercent = null;
    this.completedSteps = [false, false, false, false, false];
    this.currentObjectiveStep = 1;
    this._objectiveFeedbackTimer = 0;
    this._touchCleanups = [];

    this.ui = {
      stage: uiRefs.stage || canvas.parentElement,
      titleScreen: uiRefs.titleScreen || null,
      gameplayScreen: uiRefs.gameplayScreen || null,
      howToPlayPanel: uiRefs.howToPlayPanel || null,
      startBtn: uiRefs.startBtn || null,
      instructionsBtn: uiRefs.instructionsBtn || null,
      closeInstructionsBtn: uiRefs.closeInstructionsBtn || null,
      gameplayGuideBtn: uiRefs.gameplayGuideBtn || null,
      returnTitleBtn: uiRefs.returnTitleBtn || null,
      waterLevelIndicator: uiRefs.waterLevelIndicator || null,
      waterLevelBar: uiRefs.waterLevelBar || null,
      waterLevelValue: uiRefs.waterLevelValue || null,
      siphonStatusPill: uiRefs.siphonStatusPill || null,
      missionChecklist: uiRefs.missionChecklist || null,
      checklistToggleBtn: uiRefs.checklistToggleBtn || null,
      objectiveProgressPill: uiRefs.objectiveProgressPill || null,
      objectiveFeedback: uiRefs.objectiveFeedback || null,
      objectiveSteps: uiRefs.objectiveSteps || [],
      touchLeftBtn: uiRefs.touchLeftBtn || null,
      touchRightBtn: uiRefs.touchRightBtn || null,
      touchJumpBtn: uiRefs.touchJumpBtn || null,
      touchInteractBtn: uiRefs.touchInteractBtn || null,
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
    this._onChecklistToggleClick = () => this.toggleChecklist();
    this._onInteractClick = () => this.handleInteract();
    this._onBackdropClick = (event) => {
      if (event.target === this.ui.howToPlayPanel) {
        this.closeInstructions();
      }
    };
  }

  /**
   * Attach listeners, bind menu and touch controls, size the canvas, and start the loop.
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
    this._bindTouchControls();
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
    if (this.ui.gameplayGuideBtn) {
      this.ui.gameplayGuideBtn.addEventListener('click', this._onInstructionsClick);
    }
    if (this.ui.checklistToggleBtn) {
      this.ui.checklistToggleBtn.addEventListener('click', this._onChecklistToggleClick);
    }
    if (this.ui.returnTitleBtn) {
      this.ui.returnTitleBtn.addEventListener('click', this._onReturnTitleClick);
    }
    if (this.ui.howToPlayPanel) {
      this.ui.howToPlayPanel.addEventListener('click', this._onBackdropClick);
    }
  }

  _bindTouchControls() {
    this._bindHoldButton(this.ui.touchLeftBtn, (pressed) => {
      this.player.setMoveInput('left', pressed);
    });
    this._bindHoldButton(this.ui.touchRightBtn, (pressed) => {
      this.player.setMoveInput('right', pressed);
    });
    this._bindHoldButton(this.ui.touchJumpBtn, (pressed) => {
      this.player.setJumpInput(pressed);
    });

    if (this.ui.touchInteractBtn) {
      this.ui.touchInteractBtn.addEventListener('click', this._onInteractClick);
    }
  }

  _bindHoldButton(button, onStateChange) {
    if (!button) {
      return;
    }

    const press = (event) => {
      event.preventDefault();
      if (this.scene !== 'gameplay' || this.isInstructionsOpen) {
        return;
      }
      button.classList.add('is-pressed');
      onStateChange(true);
    };

    const release = () => {
      button.classList.remove('is-pressed');
      onStateChange(false);
    };

    button.addEventListener('pointerdown', press);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('pointerleave', release);

    this._touchCleanups.push(() => {
      button.removeEventListener('pointerdown', press);
      button.removeEventListener('pointerup', release);
      button.removeEventListener('pointercancel', release);
      button.removeEventListener('pointerleave', release);
    });
  }

  _clearTouchPressedStates() {
    const buttons = [
      this.ui.touchLeftBtn,
      this.ui.touchRightBtn,
      this.ui.touchJumpBtn,
    ];
    for (const btn of buttons) {
      if (btn) {
        btn.classList.remove('is-pressed');
      }
    }
  }

  /**
   * Trigger interaction with nearby dock machinery (Water Siphon).
   */
  handleInteract() {
    if (this.scene !== 'gameplay' || this.isInstructionsOpen) {
      return;
    }
    this.sound.unlock();
    const result = this.waterSiphon.tryInteract();
    if (result.toggled) {
      this.sound.playSiphonToggle(result.active);
    } else if (result.full && result.inRange) {
      this.sound.playVesselFull();
    }
    this._syncInteractionUI();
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
    this._clearTouchPressedStates();

    if (!isTitle && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    this._toggleOverlay(this.ui.titleScreen, isTitle);
    this._toggleOverlay(this.ui.gameplayScreen, !isTitle);

    if (!isTitle && this.isInstructionsOpen) {
      this.closeInstructions();
    }

    this._syncInteractionUI();
    window.requestAnimationFrame(() => this.resize());
  }

  /**
   * Mark a 1-indexed objective step as completed, advance highlight, and display feedback.
   * @param {number} stepNumber Step index in [1..5].
   * @param {string} [message] Optional completion feedback banner text.
   */
  completeObjectiveStep(stepNumber, message) {
    const idx = stepNumber - 1;
    if (idx < 0 || idx >= this.completedSteps.length || this.completedSteps[idx]) {
      return;
    }

    this.completedSteps[idx] = true;
    const nextPendingIdx = this.completedSteps.findIndex((done) => !done);
    this.currentObjectiveStep = nextPendingIdx === -1 ? 5 : nextPendingIdx + 1;

    if (this.ui.objectiveFeedback) {
      this.ui.objectiveFeedback.textContent = message || `✓ Step ${stepNumber} complete!`;
      this.ui.objectiveFeedback.hidden = false;
      this._objectiveFeedbackTimer = 2.8;
    }

    this._syncObjectiveHUD();
  }

  _syncObjectiveHUD() {
    const steps = this.ui.objectiveSteps;
    if (steps && steps.length) {
      for (let i = 0; i < steps.length; i++) {
        const el = steps[i];
        if (!el) continue;
        if (this.completedSteps[i]) {
          el.dataset.state = 'done';
        } else if (i + 1 === this.currentObjectiveStep) {
          el.dataset.state = 'active';
        } else {
          el.dataset.state = 'pending';
        }
      }
    }

    if (this.ui.objectiveProgressPill) {
      this.ui.objectiveProgressPill.textContent = `${this.currentObjectiveStep}/5`;
    }
  }

  /**
   * Collapse or expand the in-game objective checklist.
   * @param {boolean} collapsed
   */
  setChecklistCollapsed(collapsed) {
    if (!this.ui.missionChecklist) {
      return;
    }
    this.ui.missionChecklist.dataset.collapsed = String(Boolean(collapsed));
    if (this.ui.checklistToggleBtn) {
      this.ui.checklistToggleBtn.setAttribute('aria-expanded', String(!collapsed));
    }
  }

  toggleChecklist() {
    if (!this.ui.missionChecklist) {
      return;
    }
    const currentlyCollapsed = this.ui.missionChecklist.dataset.collapsed === 'true';
    this.setChecklistCollapsed(!currentlyCollapsed);
  }

  _toggleOverlay(element, visible) {
    if (!element) {
      return;
    }
    element.hidden = !visible;
    element.setAttribute('aria-hidden', String(!visible));
    element.classList.toggle('is-active', visible);
  }

  _syncInteractionUI() {
    const active = this.waterSiphon.isActive;
    const near = this.waterSiphon.isPlayerNear;
    const full = this.waterSiphon.isFull;
    const waterPct = this.waterSiphon.getWaterPercent();

    if (this._lastWaterPercent !== waterPct || this._lastSiphonFull !== full) {
      if (this.ui.waterLevelIndicator) {
        this.ui.waterLevelIndicator.dataset.full = String(full);
      }
      if (this.ui.waterLevelBar) {
        this.ui.waterLevelBar.style.width = `${waterPct}%`;
      }
      if (this.ui.waterLevelValue) {
        this.ui.waterLevelValue.textContent = `${waterPct}%`;
      }
    }

    if (this.ui.siphonStatusPill && (this._lastSiphonActive !== active || this._lastSiphonFull !== full)) {
      this.ui.siphonStatusPill.dataset.active = String(active);
      this.ui.siphonStatusPill.dataset.full = String(full);
      this.ui.siphonStatusPill.textContent = full
        ? 'VESSEL FULL'
        : (active ? 'SIPHON: FLOWING' : 'SIPHON: IDLE');
    }

    if (this.ui.touchInteractBtn) {
      if (this._lastSiphonNear !== near) {
        this.ui.touchInteractBtn.classList.toggle('is-in-range', near);
      }
      if (this._lastSiphonActive !== active) {
        this.ui.touchInteractBtn.classList.toggle('is-active', active);
      }
      if (this._lastSiphonFull !== full) {
        this.ui.touchInteractBtn.dataset.full = String(full);
        this.ui.touchInteractBtn.textContent = full ? 'FULL' : 'INTERACT';
      }
    }

    this._lastSiphonActive = active;
    this._lastSiphonNear = near;
    this._lastSiphonFull = full;
    this._lastWaterPercent = waterPct;

    if (active || this.waterSiphon.targetFillLevel > 0) {
      this.completeObjectiveStep(1, '✓ Step 1 complete! Fill the vessel.');
    }
    if (full) {
      this.completeObjectiveStep(2, '✓ Step 2 complete! Vessel filled (100%).');
    }
    this._syncObjectiveHUD();
  }

  /**
   * Transition from the title screen to the main gameplay scene.
   */
  startGame() {
    this.sound.unlock();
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
    this.player.clearInput();
    this._clearTouchPressedStates();
    this.isInstructionsOpen = true;

    if (this.ui.closeInstructionsBtn) {
      const labelEl = this.ui.closeInstructionsBtn.querySelector('.btn-label');
      if (labelEl) {
        labelEl.textContent = this.scene === 'gameplay' ? 'RESUME GAME' : 'BACK TO TITLE';
      }
    }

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
    if (this.ui.gameplayGuideBtn) {
      this.ui.gameplayGuideBtn.removeEventListener('click', this._onInstructionsClick);
    }
    if (this.ui.checklistToggleBtn) {
      this.ui.checklistToggleBtn.removeEventListener('click', this._onChecklistToggleClick);
    }
    if (this.ui.returnTitleBtn) {
      this.ui.returnTitleBtn.removeEventListener('click', this._onReturnTitleClick);
    }
    if (this.ui.howToPlayPanel) {
      this.ui.howToPlayPanel.removeEventListener('click', this._onBackdropClick);
    }
    if (this.ui.touchInteractBtn) {
      this.ui.touchInteractBtn.removeEventListener('click', this._onInteractClick);
    }
    for (const cleanup of this._touchCleanups) {
      cleanup();
    }
    this._touchCleanups = [];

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
    } else if ((event.code === 'KeyE' || key === 'e') && !event.repeat) {
      this.handleInteract();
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
    this._clearTouchPressedStates();
  }

  /**
   * Reset frame timing when returning to an inactive tab.
   */
  _handleVisibilityChange() {
    if (document.hidden) {
      this.player.clearInput();
      this._clearTouchPressedStates();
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
   * Advance sky environment, player physics, and water siphon simulation.
   * @param {number} dt Delta time in seconds.
   */
  update(dt) {
    this.elapsedTime += dt;
    this.skyEnvironment.update(dt, this.elapsedTime);

    const platforms = this.skyEnvironment.getPlatforms(this.elapsedTime);
    const dockAnchor = this.skyEnvironment.getHeroDockAnchor(this.elapsedTime);

    this.player.update(dt, platforms, this.virtualWidth, this.virtualHeight);
    this.waterSiphon.update(dt, dockAnchor, this.player);

    if (this._objectiveFeedbackTimer > 0) {
      this._objectiveFeedbackTimer = Math.max(0, this._objectiveFeedbackTimer - dt);
      if (this._objectiveFeedbackTimer === 0 && this.ui.objectiveFeedback) {
        this.ui.objectiveFeedback.hidden = true;
      }
    }

    this._syncInteractionUI();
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
      const focusX = Math.max(245, this.player.x + 20);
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
      this.waterSiphon.render(ctx);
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
    gameplayGuideBtn: document.getElementById('gameplay-guide-btn'),
    returnTitleBtn: document.getElementById('return-title-btn'),
    waterLevelIndicator: document.getElementById('water-level-indicator'),
    waterLevelBar: document.getElementById('water-level-bar'),
    waterLevelValue: document.getElementById('water-level-value'),
    siphonStatusPill: document.getElementById('siphon-status-pill'),
    missionChecklist: document.getElementById('mission-checklist'),
    checklistToggleBtn: document.getElementById('checklist-toggle-btn'),
    objectiveProgressPill: document.getElementById('objective-progress-pill'),
    objectiveFeedback: document.getElementById('objective-feedback'),
    objectiveSteps: [
      document.getElementById('obj-step-1'),
      document.getElementById('obj-step-2'),
      document.getElementById('obj-step-3'),
      document.getElementById('obj-step-4'),
      document.getElementById('obj-step-5'),
    ],
    touchLeftBtn: document.getElementById('touch-left-btn'),
    touchRightBtn: document.getElementById('touch-right-btn'),
    touchJumpBtn: document.getElementById('touch-jump-btn'),
    touchInteractBtn: document.getElementById('touch-interact-btn'),
  });
  engine.init();

  window.HarpoonClepsydra = {
    engine,
    player: engine.player,
    waterSiphon: engine.waterSiphon,
    sound: engine.sound,
  };
});
