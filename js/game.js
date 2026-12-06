'use strict';

/**
 * HARPOON CLEPSYDRA
 * Core canvas initialization, responsive viewport scaling, Level 1 state machine, and game loop.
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
    this.currentLevel = 1;
    this.levelStatus = 'idle'; // 'idle' | 'intro' | 'playing' | 'failed' | 'completed'
    this.isInstructionsOpen = false;
    this.level2Unlocked = this._loadLevel2Unlocked();

    this.maxLives = 3;
    this.lives = this.maxLives;
    this.levelDuration = 120;
    this.timeRemaining = this.levelDuration;

    this.sound = new SoundManager();
    this.skyEnvironment = new SkyEnvironment();
    this.level2Env = new LevelTwoEnvironment();

    this.waterSiphon = new WaterSiphon({
      targetLevelB: 0.6,
      onDropletImpact: (fillLevel) => this.sound.playDroplet(fillLevel),
      onVesselsMatched: () => {
        this.sound.playVesselFull();
        this.completeObjectiveStep(2, '✓ Step 2 complete! Open the Gate.');
        this._showActionFeedback('Vessels matched at 60%! Head right to open the Gate.');
      },
      onErrorFeedback: (msg) => {
        this.sound.playError();
        this._showActionFeedback(msg);
      },
    });

    this.level1 = new LevelOne({
      onGateOpened: () => {
        this.sound.playGateOpen();
        this.completeObjectiveStep(3, '✓ Step 3 complete! Cross the docks.');
        this._showActionFeedback('Gate opened! Jump across the floating docks.');
      },
      onBridgeBuilt: () => {
        this.sound.playBridgeLock();
        this.completeObjectiveStep(4, '✓ Step 4 complete! Reach the Exit.');
        this._showActionFeedback('Opposite polarities paired (+ ↔ −)! Bridge stabilized.');
      },
      onExitReached: () => {
        this.completeLevel();
      },
      onHazardHit: (msg) => {
        this._handlePlayerDamage(msg, false);
      },
      onErrorFeedback: (msg) => {
        this.sound.playError();
        this._showActionFeedback(msg);
      },
    });

    this.player = new Player({
      dockOffsetX: 165,
      onAbyssFall: (platforms) => {
        if (this.currentLevel === 2) {
          this.player.respawnAtLastSafe(platforms);
          return;
        }
        this._handlePlayerDamage('Fell off the floating docks! -1 Life', true, platforms);
      },
    });

    this._lastSiphonActive = null;
    this._lastSiphonNear = null;
    this._lastSiphonMatched = null;
    this._lastSiphonOvershot = null;
    this._lastWaterText = null;
    this._lastLives = null;
    this._lastTimerText = null;
    this._lastHintText = null;

    this.completedSteps = [false, false, false, false, false];
    this.currentObjectiveStep = 1;
    this._objectiveFeedbackTimer = 0;
    this._actionFeedbackTimer = 0;
    this._actionFeedbackText = '';
    this._damageFlashTimer = 0;
    this._touchCleanups = [];

    this.ui = {
      stage: uiRefs.stage || canvas.parentElement,
      titleScreen: uiRefs.titleScreen || null,
      gameplayScreen: uiRefs.gameplayScreen || null,
      howToPlayPanel: uiRefs.howToPlayPanel || null,
      levelIntroPanel: uiRefs.levelIntroPanel || null,
      levelFailedPanel: uiRefs.levelFailedPanel || null,
      levelCompletePanel: uiRefs.levelCompletePanel || null,
      startBtn: uiRefs.startBtn || null,
      instructionsBtn: uiRefs.instructionsBtn || null,
      level2Btn: uiRefs.level2Btn || null,
      level2BtnOrnament: uiRefs.level2BtnOrnament || null,
      level2BtnLabel: uiRefs.level2BtnLabel || null,
      levelLockNotice: uiRefs.levelLockNotice || null,
      hudSectorText: uiRefs.hudSectorText || null,
      statusBannerLabel: uiRefs.statusBannerLabel || null,
      closeInstructionsBtn: uiRefs.closeInstructionsBtn || null,
      beginLevelBtn: uiRefs.beginLevelBtn || null,
      introTitleBtn: uiRefs.introTitleBtn || null,
      retryLevelBtn: uiRefs.retryLevelBtn || null,
      failTitleBtn: uiRefs.failTitleBtn || null,
      continueNextLevelBtn: uiRefs.continueNextLevelBtn || null,
      replayLevelBtn: uiRefs.replayLevelBtn || null,
      successTitleBtn: uiRefs.successTitleBtn || null,
      continueNotice: uiRefs.continueNotice || null,
      failReasonText: uiRefs.failReasonText || null,
      failStepsStat: uiRefs.failStepsStat || null,
      failTimeStat: uiRefs.failTimeStat || null,
      successLivesStat: uiRefs.successLivesStat || null,
      successTimeStat: uiRefs.successTimeStat || null,
      gameplayGuideBtn: uiRefs.gameplayGuideBtn || null,
      returnTitleBtn: uiRefs.returnTitleBtn || null,
      livesIndicator: uiRefs.livesIndicator || null,
      livesHearts: uiRefs.livesHearts || null,
      livesValue: uiRefs.livesValue || null,
      timerIndicator: uiRefs.timerIndicator || null,
      timerValue: uiRefs.timerValue || null,
      waterLevelIndicator: uiRefs.waterLevelIndicator || null,
      waterLevelBar: uiRefs.waterLevelBar || null,
      waterLevelValue: uiRefs.waterLevelValue || null,
      siphonStatusPill: uiRefs.siphonStatusPill || null,
      missionChecklist: uiRefs.missionChecklist || null,
      checklistToggleBtn: uiRefs.checklistToggleBtn || null,
      objectiveProgressPill: uiRefs.objectiveProgressPill || null,
      objectiveFeedback: uiRefs.objectiveFeedback || null,
      objectiveSteps: uiRefs.objectiveSteps || [],
      gameplayHintText: uiRefs.gameplayHintText || null,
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
    this._onLevel2Click = () => this.startLevelTwo();
    this._onCloseInstructionsClick = () => this.closeInstructions();
    this._onBeginLevelClick = () => this.beginLevel();
    this._onRetryLevelClick = () => this.retryLevel();
    this._onContinueClick = () => this.handleContinueNextLevel();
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
    this._syncLevelProgressionUI();
    this.setScene('title');
    this.start();
  }

  _bindMenuControls() {
    const clickMap = [
      [this.ui.startBtn, this._onStartClick],
      [this.ui.instructionsBtn, this._onInstructionsClick],
      [this.ui.level2Btn, this._onLevel2Click],
      [this.ui.closeInstructionsBtn, this._onCloseInstructionsClick],
      [this.ui.beginLevelBtn, this._onBeginLevelClick],
      [this.ui.introTitleBtn, this._onReturnTitleClick],
      [this.ui.retryLevelBtn, this._onRetryLevelClick],
      [this.ui.failTitleBtn, this._onReturnTitleClick],
      [this.ui.continueNextLevelBtn, this._onContinueClick],
      [this.ui.replayLevelBtn, this._onRetryLevelClick],
      [this.ui.successTitleBtn, this._onReturnTitleClick],
      [this.ui.gameplayGuideBtn, this._onInstructionsClick],
      [this.ui.checklistToggleBtn, this._onChecklistToggleClick],
      [this.ui.returnTitleBtn, this._onReturnTitleClick],
    ];
    for (const [el, handler] of clickMap) {
      if (el) {
        el.addEventListener('click', handler);
      }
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
      if (this.scene !== 'gameplay' || this.levelStatus !== 'playing' || this.isInstructionsOpen) {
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
   * Read persisted Level 2 unlock flag safely; defaults to false (locked).
   * @private
   */
  _loadLevel2Unlocked() {
    try {
      return window.localStorage.getItem('harpoon_clepsydra_l2_unlocked') === 'true';
    } catch (_) {
      return false;
    }
  }

  _unlockLevelTwo() {
    this.level2Unlocked = true;
    try {
      window.localStorage.setItem('harpoon_clepsydra_l2_unlocked', 'true');
    } catch (_) {
      // Ignore storage failures in restricted contexts
    }
    this._syncLevelProgressionUI();
  }

  _syncLevelProgressionUI() {
    if (this.ui.level2Btn) {
      this.ui.level2Btn.dataset.unlocked = String(this.level2Unlocked);
      this.ui.level2Btn.setAttribute('aria-disabled', String(!this.level2Unlocked));
    }
    if (this.ui.level2BtnOrnament) {
      this.ui.level2BtnOrnament.textContent = this.level2Unlocked ? '◆' : '🔒';
    }
    if (this.ui.level2BtnLabel) {
      this.ui.level2BtnLabel.textContent = this.level2Unlocked
        ? 'LEVEL 2 · THE SNAPPING WINCHES'
        : 'LEVEL 2 · LOCKED (CLEAR LEVEL 1)';
    }
    if (this.level2Unlocked && this.ui.levelLockNotice) {
      this.ui.levelLockNotice.hidden = true;
    }
  }

  _applyLevelMetadata(levelNumber) {
    this.currentLevel = levelNumber;
    if (this.ui.stage) {
      this.ui.stage.dataset.level = String(levelNumber);
    }
    const label = levelNumber === 2
      ? 'LEVEL 2 · THE SNAPPING WINCHES'
      : 'LEVEL 1 · THE CLOUD DOCK';
    if (this.ui.hudSectorText) {
      this.ui.hudSectorText.textContent = label;
    }
    if (this.ui.statusBannerLabel) {
      this.ui.statusBannerLabel.textContent = label;
    }
  }

  /**
   * Reset all Level 1 entities, lives, timer, and objective steps.
   */
  resetLevelOne() {
    this._applyLevelMetadata(1);
    this.lives = this.maxLives;
    this.timeRemaining = this.levelDuration;
    this.completedSteps = [false, false, false, false, false];
    this.currentObjectiveStep = 1;
    this._objectiveFeedbackTimer = 0;
    this._actionFeedbackTimer = 0;
    this._actionFeedbackText = '';
    this._damageFlashTimer = 0;

    if (this.ui.objectiveFeedback) {
      this.ui.objectiveFeedback.hidden = true;
    }
    if (this.ui.continueNotice) {
      this.ui.continueNotice.hidden = true;
    }

    this.waterSiphon.reset();
    this.level1.reset();
    const platforms = this.skyEnvironment.getPlatforms(this.elapsedTime);
    this.player.clearInput();
    this.player.invulnerabilityTimer = 0;
    this.player.isInvulnerable = false;
    this.player.respawnOnDock(platforms);

    this._lastSiphonActive = null;
    this._lastSiphonNear = null;
    this._lastSiphonMatched = null;
    this._lastSiphonOvershot = null;
    this._lastWaterText = null;
    this._lastLives = null;
    this._lastTimerText = null;
    this._lastHintText = null;

    this._syncObjectiveHUD();
    this._syncInteractionUI();
  }

  /**
   * Trigger interaction with the closest nearby interactive object (Siphon, Gate, or Polarity Block).
   */
  handleInteract() {
    if (
      this.scene !== 'gameplay' ||
      this.levelStatus !== 'playing' ||
      this.isInstructionsOpen ||
      this.currentLevel !== 1
    ) {
      return;
    }
    this.sound.unlock();
    const outcome = this.level1.tryInteract(this.player, this.waterSiphon);
    if (outcome.handled && outcome.kind === 'siphon' && outcome.result) {
      if (outcome.result.toggled && !outcome.result.overshot) {
        this.sound.playSiphonToggle(outcome.result.active);
      }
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
    this._clearTouchPressedStates();
    this.player.canMove = !isTitle && this.levelStatus === 'playing';

    if (!isTitle && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    this._toggleOverlay(this.ui.titleScreen, isTitle);
    this._toggleOverlay(this.ui.gameplayScreen, !isTitle);

    if (isTitle) {
      this.levelStatus = 'idle';
      this._setModalOpen(this.ui.levelIntroPanel, false);
      this._setModalOpen(this.ui.levelFailedPanel, false);
      this._setModalOpen(this.ui.levelCompletePanel, false);
      this._syncLevelProgressionUI();
    }

    if (!isTitle && this.isInstructionsOpen) {
      this.closeInstructions();
    }

    this._syncInteractionUI();
    window.requestAnimationFrame(() => this.resize());
  }

  _setModalOpen(panel, open) {
    if (!panel) {
      return;
    }
    if (open) {
      panel.hidden = false;
      panel.setAttribute('aria-hidden', 'false');
      window.requestAnimationFrame(() => {
        panel.classList.add('is-open');
      });
    } else {
      panel.classList.remove('is-open');
      panel.hidden = true;
      panel.setAttribute('aria-hidden', 'true');
    }
  }

  _showActionFeedback(message) {
    this._actionFeedbackText = message;
    this._actionFeedbackTimer = 2.6;
  }

  _handlePlayerDamage(reason, fellIntoAbyss, platforms) {
    if (this.levelStatus !== 'playing') {
      return;
    }
    this.lives = Math.max(0, this.lives - 1);
    this._damageFlashTimer = 0.7;
    this.sound.playDamage();
    this._showActionFeedback(reason);

    if (this.lives <= 0) {
      this.failLevel(reason);
      return;
    }

    this.player.triggerInvulnerability(1.6);
    if (fellIntoAbyss) {
      this.player.respawnAtLastSafe(platforms);
    } else {
      this.player.vy = -240;
      this.player.isGrounded = false;
      this.player.groundedPlatformId = null;
    }
    this._syncInteractionUI();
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

  _formatTimer(seconds) {
    const clamped = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  _computeContextualHint() {
    if (this._actionFeedbackTimer > 0 && this._actionFeedbackText) {
      return this._actionFeedbackText;
    }
    if (!this.completedSteps[0]) {
      return 'Step 1: Walk left to the Water Siphon and press E (or INTERACT) to start flow.';
    }
    if (!this.completedSteps[1]) {
      if (this.waterSiphon.isOvershot) {
        return 'Overshot 60%! Press E (or INTERACT) to drain VESSEL A and try again.';
      }
      if (this.waterSiphon.isInMatchZone()) {
        return 'Match zone reached (60%)! Press E (or INTERACT) now to lock the match!';
      }
      return 'Step 2: Watch VESSEL A fill and press E (or INTERACT) at 60% to match VESSEL B.';
    }
    if (!this.completedSteps[2]) {
      return 'Step 3: Walk right to the Gate on the pier and press E (or INTERACT) to open it.';
    }
    if (!this.completedSteps[3]) {
      return 'Step 4: Jump across the docks (avoid taut cables!) and flip Block − to + with E / INTERACT.';
    }
    return 'Step 5: Cross the stabilized sky bridge and step into the EXIT portal!';
  }

  _syncInteractionUI() {
    const active = this.waterSiphon.isActive;
    const matched = this.waterSiphon.isMatched;
    const overshot = this.waterSiphon.isOvershot;
    const nearAny = this.level1.hasNearbyInteraction(this.waterSiphon);
    const waterPct = this.waterSiphon.getWaterPercent();
    const targetPct = this.waterSiphon.getTargetPercent();
    const waterText = `${waterPct}% / ${targetPct}%`;

    if (this._lastWaterText !== waterText || this._lastSiphonMatched !== matched) {
      if (this.ui.waterLevelIndicator) {
        this.ui.waterLevelIndicator.dataset.full = String(matched);
      }
      if (this.ui.waterLevelBar) {
        this.ui.waterLevelBar.style.width = `${waterPct}%`;
      }
      if (this.ui.waterLevelValue) {
        this.ui.waterLevelValue.textContent = waterText;
      }
    }

    if (
      this.ui.siphonStatusPill &&
      (this._lastSiphonActive !== active ||
        this._lastSiphonMatched !== matched ||
        this._lastSiphonOvershot !== overshot)
    ) {
      this.ui.siphonStatusPill.dataset.active = String(active);
      this.ui.siphonStatusPill.dataset.full = String(matched);
      this.ui.siphonStatusPill.textContent = matched
        ? 'VESSELS MATCHED'
        : (overshot ? 'SIPHON: OVERSHOT' : (active ? 'SIPHON: FLOWING' : 'SIPHON: IDLE'));
    }

    if (this.ui.touchInteractBtn) {
      if (this._lastSiphonNear !== nearAny) {
        this.ui.touchInteractBtn.classList.toggle('is-in-range', nearAny);
      }
      if (this._lastSiphonActive !== active) {
        this.ui.touchInteractBtn.classList.toggle('is-active', active);
      }
    }

    if (this._lastLives !== this.lives) {
      if (this.ui.livesHearts) {
        this.ui.livesHearts.textContent = '♥'.repeat(this.lives) + '♡'.repeat(this.maxLives - this.lives);
      }
      if (this.ui.livesValue) {
        this.ui.livesValue.textContent = String(this.lives);
      }
    }
    if (this.ui.livesIndicator) {
      this.ui.livesIndicator.dataset.damaged = String(this._damageFlashTimer > 0);
    }

    const timerText = this._formatTimer(this.timeRemaining);
    if (this._lastTimerText !== timerText) {
      if (this.ui.timerValue) {
        this.ui.timerValue.textContent = timerText;
      }
      if (this.ui.timerIndicator) {
        this.ui.timerIndicator.dataset.urgent = String(this.timeRemaining <= 20);
      }
    }

    const hintText = this._computeContextualHint();
    if (this.ui.gameplayHintText && this._lastHintText !== hintText) {
      this.ui.gameplayHintText.textContent = hintText;
      this._lastHintText = hintText;
    }

    this._lastSiphonActive = active;
    this._lastSiphonNear = nearAny;
    this._lastSiphonMatched = matched;
    this._lastSiphonOvershot = overshot;
    this._lastWaterText = waterText;
    this._lastLives = this.lives;
    this._lastTimerText = timerText;

    if (active || this.waterSiphon.targetFillLevel > 0 || matched) {
      this.completeObjectiveStep(1, '✓ Step 1 complete! Match VESSEL A to 60%.');
    }
    this._syncObjectiveHUD();
  }

  /**
   * Transition from Title Screen into Level 1 Introduction card.
   */
  startGame() {
    this.sound.unlock();
    this.closeInstructions();
    if (this.ui.levelLockNotice) {
      this.ui.levelLockNotice.hidden = true;
    }
    this.resetLevelOne();
    this.levelStatus = 'intro';
    this.setScene('gameplay');
    this._setModalOpen(this.ui.levelFailedPanel, false);
    this._setModalOpen(this.ui.levelCompletePanel, false);
    this._setModalOpen(this.ui.levelIntroPanel, true);
  }

  /**
   * Begin active Level 1 gameplay from the Introduction card.
   */
  beginLevel() {
    this.sound.unlock();
    this._setModalOpen(this.ui.levelIntroPanel, false);
    this.levelStatus = 'playing';
    this.player.canMove = true;
    this.player.clearInput();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  /**
   * Retry Level 1 immediately from Failure or Success screens.
   */
  retryLevel() {
    this.sound.unlock();
    this._setModalOpen(this.ui.levelFailedPanel, false);
    this._setModalOpen(this.ui.levelCompletePanel, false);
    this.resetLevelOne();
    this.levelStatus = 'playing';
    this.player.canMove = true;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  /**
   * End Level 1 with failure screen and retry option.
   * @param {string} reason
   */
  failLevel(reason) {
    if (this.levelStatus === 'failed' || this.levelStatus === 'completed') {
      return;
    }
    this.levelStatus = 'failed';
    this.player.canMove = false;
    this.player.clearInput();
    this._clearTouchPressedStates();

    const doneCount = this.completedSteps.filter(Boolean).length;
    if (this.ui.failReasonText) {
      this.ui.failReasonText.textContent = reason || 'Level 1 failed. Try again!';
    }
    if (this.ui.failStepsStat) {
      this.ui.failStepsStat.textContent = `${doneCount} / 5`;
    }
    if (this.ui.failTimeStat) {
      this.ui.failTimeStat.textContent = this._formatTimer(this.timeRemaining);
    }

    this._setModalOpen(this.ui.levelFailedPanel, true);
  }

  /**
   * Complete Level 1 only after all objectives are done and open the Success screen.
   */
  completeLevel() {
    if (this.levelStatus !== 'playing') {
      return;
    }
    const prereqsDone =
      this.waterSiphon.isMatched &&
      this.level1.gateOpen &&
      this.level1.bridgeStable;
    if (!prereqsDone) {
      return;
    }

    this.completeObjectiveStep(5, '✓ Level 1 complete!');
    this.levelStatus = 'completed';
    this.player.canMove = false;
    this.player.clearInput();
    this._clearTouchPressedStates();
    this._unlockLevelTwo();
    this.sound.playLevelComplete();

    if (this.ui.successLivesStat) {
      this.ui.successLivesStat.textContent = `${this.lives} / ${this.maxLives}`;
    }
    if (this.ui.successTimeStat) {
      this.ui.successTimeStat.textContent = this._formatTimer(this.timeRemaining);
    }
    if (this.ui.continueNotice) {
      this.ui.continueNotice.hidden = true;
    }

    this._setModalOpen(this.ui.levelCompletePanel, true);
  }

  /**
   * Transition from Level 1 Success screen into Level 2 – The Snapping Winches.
   */
  handleContinueNextLevel() {
    this.sound.playGateOpen();
    this._setModalOpen(this.ui.levelCompletePanel, false);
    this.startLevelTwo();
  }

  /**
   * Open Level 2 – The Snapping Winches if Level 1 has been completed; otherwise remain locked.
   * @returns {boolean} True if Level 2 was entered.
   */
  startLevelTwo() {
    if (!this.level2Unlocked) {
      this.sound.playError();
      if (this.ui.levelLockNotice) {
        this.ui.levelLockNotice.hidden = false;
      }
      return false;
    }

    this.sound.unlock();
    this.closeInstructions();
    if (this.ui.levelLockNotice) {
      this.ui.levelLockNotice.hidden = true;
    }
    this._setModalOpen(this.ui.levelIntroPanel, false);
    this._setModalOpen(this.ui.levelFailedPanel, false);
    this._setModalOpen(this.ui.levelCompletePanel, false);

    this._applyLevelMetadata(2);
    this.levelStatus = 'playing';

    const startPlat = this.level2Env.getStartPlatform(this.elapsedTime);
    this.player.clearInput();
    this.player.invulnerabilityTimer = 0;
    this.player.isInvulnerable = false;
    this.player.facing = 1;
    this.player.respawnOnPlatform(startPlat, -15);
    this.player.canMove = true;

    this.setScene('gameplay');
    if (this.ui.gameplayHintText) {
      const hint = 'Explore the storm-amber dockyard from START across the Upper Winch Gantry or Lower Aqueduct routes to the EXIT arch.';
      this.ui.gameplayHintText.textContent = hint;
      this._lastHintText = hint;
    }
    return true;
  }

  /**
   * Return from gameplay/modals to the title screen.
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

    this._setModalOpen(this.ui.howToPlayPanel, true);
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
    this._setModalOpen(this.ui.howToPlayPanel, false);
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

    const isMobileControls =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 900px), (hover: none) and (pointer: coarse)').matches;
    const hint = isMobileControls ? 'Tap INTERACT' : 'Press E';
    this.waterSiphon.actionHint = hint;
    this.level1.actionHint = hint;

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

    const clickMap = [
      [this.ui.startBtn, this._onStartClick],
      [this.ui.instructionsBtn, this._onInstructionsClick],
      [this.ui.level2Btn, this._onLevel2Click],
      [this.ui.closeInstructionsBtn, this._onCloseInstructionsClick],
      [this.ui.beginLevelBtn, this._onBeginLevelClick],
      [this.ui.introTitleBtn, this._onReturnTitleClick],
      [this.ui.retryLevelBtn, this._onRetryLevelClick],
      [this.ui.failTitleBtn, this._onReturnTitleClick],
      [this.ui.continueNextLevelBtn, this._onContinueClick],
      [this.ui.replayLevelBtn, this._onRetryLevelClick],
      [this.ui.successTitleBtn, this._onReturnTitleClick],
      [this.ui.gameplayGuideBtn, this._onInstructionsClick],
      [this.ui.checklistToggleBtn, this._onChecklistToggleClick],
      [this.ui.returnTitleBtn, this._onReturnTitleClick],
    ];
    for (const [el, handler] of clickMap) {
      if (el) {
        el.removeEventListener('click', handler);
      }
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

    if (this.scene !== 'gameplay' || this.levelStatus !== 'playing' || this.isInstructionsOpen) {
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
    this.level2Env.setPointerOffset(nx, ny);
  }

  _handlePointerLeave() {
    this.skyEnvironment.setPointerOffset(0, 0);
    this.level2Env.setPointerOffset(0, 0);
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
   * Advance active level environment, timer, player physics, siphon, and puzzle objects.
   * @param {number} dt Delta time in seconds.
   */
  update(dt) {
    this.elapsedTime += dt;

    if (this.scene === 'gameplay' && this.currentLevel === 2) {
      this.level2Env.update(dt, this.elapsedTime);
      if (this.levelStatus === 'playing' && !this.isInstructionsOpen) {
        const l2Platforms = this.level2Env.getPlatforms(this.elapsedTime);
        this.player.update(dt, l2Platforms, this.virtualWidth, this.virtualHeight);
      }
      return;
    }

    this.skyEnvironment.update(dt, this.elapsedTime);

    const basePlatforms = this.skyEnvironment.getPlatforms(this.elapsedTime);
    const dockAnchor = this.skyEnvironment.getHeroDockAnchor(this.elapsedTime);

    if (this.scene === 'gameplay' && this.levelStatus === 'playing' && !this.isInstructionsOpen) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.failLevel('Time expired! The Clepsydra sands ran dry.');
      }

      const activePlatforms = this.level1.getActivePlatforms(basePlatforms);
      this.player.update(dt, activePlatforms, this.virtualWidth, this.virtualHeight);
      this.level1.enforceGateBarrier(this.player);
      this.waterSiphon.update(dt, dockAnchor, this.player);
      this.level1.update(dt, basePlatforms, this.player, this.waterSiphon);
    } else {
      // Keep dock synchronization smoothly aligned while paused in intro/guide/end modals
      this.waterSiphon.update(0, dockAnchor, this.player);
      this.level1.update(0, basePlatforms, this.player, this.waterSiphon);
    }

    if (this._objectiveFeedbackTimer > 0) {
      this._objectiveFeedbackTimer = Math.max(0, this._objectiveFeedbackTimer - dt);
      if (this._objectiveFeedbackTimer === 0 && this.ui.objectiveFeedback) {
        this.ui.objectiveFeedback.hidden = true;
      }
    }
    if (this._actionFeedbackTimer > 0) {
      this._actionFeedbackTimer = Math.max(0, this._actionFeedbackTimer - dt);
    }
    if (this._damageFlashTimer > 0) {
      this._damageFlashTimer = Math.max(0, this._damageFlashTimer - dt);
    }

    if (this.scene === 'gameplay' && this.currentLevel === 1) {
      this._syncInteractionUI();
    }
  }

  /**
   * Render the active sky-whale cloud dock environment and entities.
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
      const minFocusX = this.currentLevel === 2 ? 195 : 225;
      const focusX = Math.max(minFocusX, this.player.x + 20);
      offsetX = Math.max(minOffsetX, Math.min(0, width * 0.5 - focusX * scale));
    }
    const offsetY = (height - scaledHeight) * 0.5;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    if (this.scene === 'gameplay' && this.currentLevel === 2) {
      this.level2Env.render(ctx, virtualWidth, virtualHeight, this.elapsedTime);
      this.player.render(ctx);
    } else {
      this.skyEnvironment.render(ctx, virtualWidth, virtualHeight, this.elapsedTime);
      if (this.scene === 'title') {
        this._renderTitleBackdropMotif(ctx, virtualWidth, virtualHeight);
      } else if (this.scene === 'gameplay') {
        this.waterSiphon.render(ctx);
        this.level1.render(ctx);
        this.player.render(ctx);
      }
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
    levelIntroPanel: document.getElementById('level-intro-panel'),
    levelFailedPanel: document.getElementById('level-failed-panel'),
    levelCompletePanel: document.getElementById('level-complete-panel'),
    startBtn: document.getElementById('start-game-btn'),
    instructionsBtn: document.getElementById('instructions-btn'),
    level2Btn: document.getElementById('level2-btn'),
    level2BtnOrnament: document.getElementById('level2-btn-ornament'),
    level2BtnLabel: document.getElementById('level2-btn-label'),
    levelLockNotice: document.getElementById('level-lock-notice'),
    hudSectorText: document.getElementById('hud-sector-text'),
    statusBannerLabel: document.getElementById('status-banner-label'),
    closeInstructionsBtn: document.getElementById('close-instructions-btn'),
    beginLevelBtn: document.getElementById('begin-level-btn'),
    introTitleBtn: document.getElementById('intro-title-btn'),
    retryLevelBtn: document.getElementById('retry-level-btn'),
    failTitleBtn: document.getElementById('fail-title-btn'),
    continueNextLevelBtn: document.getElementById('continue-next-level-btn'),
    replayLevelBtn: document.getElementById('replay-level-btn'),
    successTitleBtn: document.getElementById('success-title-btn'),
    continueNotice: document.getElementById('continue-notice'),
    failReasonText: document.getElementById('fail-reason-text'),
    failStepsStat: document.getElementById('fail-steps-stat'),
    failTimeStat: document.getElementById('fail-time-stat'),
    successLivesStat: document.getElementById('success-lives-stat'),
    successTimeStat: document.getElementById('success-time-stat'),
    gameplayGuideBtn: document.getElementById('gameplay-guide-btn'),
    returnTitleBtn: document.getElementById('return-title-btn'),
    livesIndicator: document.getElementById('lives-indicator'),
    livesHearts: document.getElementById('lives-hearts'),
    livesValue: document.getElementById('lives-value'),
    timerIndicator: document.getElementById('timer-indicator'),
    timerValue: document.getElementById('timer-value'),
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
    gameplayHintText: document.getElementById('gameplay-hint-text'),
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
    level1: engine.level1,
    level2Env: engine.level2Env,
    sound: engine.sound,
  };
});
