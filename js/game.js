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
    this.maxDeltaTime = 0.05;

    this._heldLeftKeys = new Set();
    this._heldRightKeys = new Set();
    this._heldJumpKeys = new Set();
    this._touchResetCallbacks = [];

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
    this.level3Env = new LevelThreeEnvironment();
    this.level3 = new LevelThree({
      onTransferTick: (fillLevel) => this.sound.playDroplet(fillLevel),
      onVesselMatched: (vesselId, pct) => {
        this.sound.playVesselFull();
        if (vesselId === 'α') {
          this._showActionFeedback(`VESSEL α matched at ${pct}%! GATE I unlocked — press E at GATE I.`);
        } else if (vesselId === 'β') {
          const gDone = this.level3.vessels.gamma.matched;
          this._showActionFeedback(
            gDone
              ? `VESSEL β (${pct}%) matched! GATE II unlocked!`
              : `VESSEL β matched at ${pct}%! Drop down to match VESSEL γ (60%).`
          );
        } else if (vesselId === 'γ') {
          const bDone = this.level3.vessels.beta.matched;
          this._showActionFeedback(
            bDone
              ? `VESSEL γ (${pct}%) matched! GATE II unlocked — press E at GATE II.`
              : `VESSEL γ matched at ${pct}%! Climb to match VESSEL β (50%) to unlock GATE II.`
          );
        }
      },
      onGateOpened: (gateNum) => {
        this.sound.playGateOpen();
        if (gateNum === 1) {
          this._showActionFeedback('GATE I opened! Avoid Winch W1 and match VESSEL β (50%).');
        } else {
          this._showActionFeedback('GATE II opened! Cross carefully past Winch W3 to Core Socket.');
        }
      },
      onBridgeBuilt: (stage) => {
        this.sound.playBridgeLock();
        if (stage === 1) {
          this._showActionFeedback('Bridge 1 stabilized (+ ↔ −)! Cross to fill VESSEL Ω-1 via SIPHON 1.');
        } else {
          this._showActionFeedback('Heart Bridge stabilized (− ↔ +)! Cross to the Sky-Whale Heart & press E to awaken it!');
        }
      },
      onWinchWarning: () => {
        if (typeof this.sound.playWinchWarning === 'function') {
          this.sound.playWinchWarning();
        }
      },
      onWinchSnap: () => {
        if (typeof this.sound.playWinchSnap === 'function') {
          this.sound.playWinchSnap();
        }
      },
      onHazardHit: (msg) => {
        this._handlePlayerDamage(msg, false);
      },
      onHeartActivated: () => {
        if (typeof this.sound.playHeartAwaken === 'function') {
          this.sound.playHeartAwaken();
        }
        this.completeLevel();
      },
      onErrorFeedback: (msg) => {
        this.sound.playError();
        this._showActionFeedback(msg);
      },
      onActionFeedback: (msg) => {
        this._showActionFeedback(msg);
      },
    });

    this.level2 = new LevelTwo({
      onTransferTick: (fillLevel) => this.sound.playDroplet(fillLevel),
      onVesselMatched: (vesselKey, pct) => {
        this.sound.playVesselFull();
        if (vesselKey === 'B') {
          this._showActionFeedback(`VESSEL B matched at ${pct}%! UPPER GATE unlocked.`);
        } else if (vesselKey === 'C') {
          this._showActionFeedback(`VESSEL C matched at ${pct}%! LOWER GATE unlocked.`);
        } else if (vesselKey === 'D') {
          this._showActionFeedback(`VESSEL D matched at ${pct}%! Ensure both gates are open to exit.`);
        }
      },
      onGateOpened: (which) => {
        this.sound.playGateOpen();
        if (which === 'upper') {
          this._showActionFeedback('UPPER GATE opened! Jump right to SIPHON 4 (B → D).');
        } else {
          this._showActionFeedback('LOWER GATE opened! Pick up NEG (−) and pair it in the Bridge Socket.');
        }
      },
      onBridgeBuilt: () => {
        this.sound.playBridgeLock();
        this._showActionFeedback('Opposite polarities paired (− ↔ +)! Sky bridge stabilized.');
      },
      onWinchWarning: () => {
        if (typeof this.sound.playWinchWarning === 'function') {
          this.sound.playWinchWarning();
        }
      },
      onWinchSnap: () => {
        if (typeof this.sound.playWinchSnap === 'function') {
          this.sound.playWinchSnap();
        }
      },
      onHazardHit: (msg) => {
        this._handlePlayerDamage(msg, false);
      },
      onExitReached: () => {
        this.completeLevel();
      },
      onErrorFeedback: (msg) => {
        this.sound.playError();
        this._showActionFeedback(msg);
      },
      onActionFeedback: (msg) => {
        this._showActionFeedback(msg);
      },
    });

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
      level3Btn: uiRefs.level3Btn || null,
      level3BtnOrnament: uiRefs.level3BtnOrnament || null,
      level3BtnLabel: uiRefs.level3BtnLabel || null,
      levelLockNotice: uiRefs.levelLockNotice || null,
      hudSectorText: uiRefs.hudSectorText || null,
      statusBannerLabel: uiRefs.statusBannerLabel || null,
      levelIntroKicker: uiRefs.levelIntroKicker || null,
      levelIntroHeading: uiRefs.levelIntroHeading || null,
      levelIntroMission: uiRefs.levelIntroMission || null,
      levelIntroBadge1: uiRefs.levelIntroBadge1 || null,
      levelIntroTip1: uiRefs.levelIntroTip1 || null,
      levelIntroBadge2: uiRefs.levelIntroBadge2 || null,
      levelIntroTip2: uiRefs.levelIntroTip2 || null,
      levelFailedKicker: uiRefs.levelFailedKicker || null,
      levelFailedHeading: uiRefs.levelFailedHeading || null,
      levelCompleteKicker: uiRefs.levelCompleteKicker || null,
      levelCompleteHeading: uiRefs.levelCompleteHeading || null,
      levelCompleteSummary: uiRefs.levelCompleteSummary || null,
      waterMeterLabel: uiRefs.waterMeterLabel || null,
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

    this.level3Unlocked = this._loadLevel3Unlocked();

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
    this._onLevel3Click = () => this.startLevelThree();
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
    window.addEventListener('keydown', this._onKeyDown, { capture: true });
    window.addEventListener('keyup', this._onKeyUp, { capture: true });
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
      [this.ui.level3Btn, this._onLevel3Click],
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
    this._touchResetCallbacks = [];

    this._bindHoldButton(this.ui.touchLeftBtn, (pressed) => {
      this.player.setMoveInput('left', pressed || this._heldLeftKeys.size > 0);
    });
    this._bindHoldButton(this.ui.touchRightBtn, (pressed) => {
      this.player.setMoveInput('right', pressed || this._heldRightKeys.size > 0);
    });
    this._bindHoldButton(this.ui.touchJumpBtn, (pressed) => {
      this.player.setJumpInput(pressed || this._heldJumpKeys.size > 0);
    });

    this._bindTapButton(this.ui.touchInteractBtn, this._onInteractClick);
  }

  _bindHoldButton(button, onStateChange) {
    if (!button) {
      return;
    }

    const activePointers = new Set();

    const resetButton = () => {
      activePointers.clear();
      button.classList.remove('is-pressed');
      onStateChange(false);
    };
    this._touchResetCallbacks.push(resetButton);

    const press = (event) => {
      event.preventDefault();
      if (this.scene !== 'gameplay' || this.levelStatus !== 'playing' || this.isInstructionsOpen) {
        return;
      }
      if (event.pointerId !== undefined) {
        activePointers.add(event.pointerId);
        if (typeof button.setPointerCapture === 'function') {
          try {
            button.setPointerCapture(event.pointerId);
          } catch (_) {
            // Ignore capture errors for synthetic pointer events
          }
        }
      }
      button.classList.add('is-pressed');
      onStateChange(true);
    };

    const release = (event) => {
      if (event && event.pointerId !== undefined) {
        activePointers.delete(event.pointerId);
      } else {
        activePointers.clear();
      }
      if (activePointers.size === 0) {
        button.classList.remove('is-pressed');
        onStateChange(false);
      }
    };

    const onLeave = (event) => {
      if (
        event &&
        event.pointerId !== undefined &&
        typeof button.hasPointerCapture === 'function' &&
        button.hasPointerCapture(event.pointerId)
      ) {
        return;
      }
      release(event);
    };

    const preventMenu = (event) => event.preventDefault();

    button.addEventListener('pointerdown', press);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('pointerleave', onLeave);
    button.addEventListener('contextmenu', preventMenu);

    this._touchCleanups.push(() => {
      button.removeEventListener('pointerdown', press);
      button.removeEventListener('pointerup', release);
      button.removeEventListener('pointercancel', release);
      button.removeEventListener('lostpointercapture', release);
      button.removeEventListener('pointerleave', onLeave);
      button.removeEventListener('contextmenu', preventMenu);
    });
  }

  _bindTapButton(button, onActivate) {
    if (!button) {
      return;
    }

    let lastPointerTime = -Infinity;
    const resetVisual = () => {
      button.classList.remove('is-pressed');
    };
    this._touchResetCallbacks.push(resetVisual);

    const onPointerDown = (event) => {
      event.preventDefault();
      if (this.scene !== 'gameplay' || this.levelStatus !== 'playing' || this.isInstructionsOpen) {
        return;
      }
      lastPointerTime = performance.now();
      button.classList.add('is-pressed');
      onActivate();
    };

    const onClick = (event) => {
      if (performance.now() - lastPointerTime < 400) {
        event.preventDefault();
        return;
      }
      onActivate();
    };

    const preventMenu = (event) => event.preventDefault();

    button.addEventListener('pointerdown', onPointerDown);
    button.addEventListener('pointerup', resetVisual);
    button.addEventListener('pointercancel', resetVisual);
    button.addEventListener('lostpointercapture', resetVisual);
    button.addEventListener('pointerleave', resetVisual);
    button.addEventListener('click', onClick);
    button.addEventListener('contextmenu', preventMenu);

    this._touchCleanups.push(() => {
      button.removeEventListener('pointerdown', onPointerDown);
      button.removeEventListener('pointerup', resetVisual);
      button.removeEventListener('pointercancel', resetVisual);
      button.removeEventListener('lostpointercapture', resetVisual);
      button.removeEventListener('pointerleave', resetVisual);
      button.removeEventListener('click', onClick);
      button.removeEventListener('contextmenu', preventMenu);
    });
  }

  _clearTouchPressedStates() {
    this._heldLeftKeys.clear();
    this._heldRightKeys.clear();
    this._heldJumpKeys.clear();
    for (const resetCb of this._touchResetCallbacks) {
      resetCb();
    }
    const buttons = [
      this.ui.touchLeftBtn,
      this.ui.touchRightBtn,
      this.ui.touchJumpBtn,
      this.ui.touchInteractBtn,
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

  _loadLevel3Unlocked() {
    try {
      return window.localStorage.getItem('harpoon_clepsydra_l3_unlocked') === 'true';
    } catch (_) {
      return false;
    }
  }

  _unlockLevelThree() {
    this.level3Unlocked = true;
    try {
      window.localStorage.setItem('harpoon_clepsydra_l3_unlocked', 'true');
    } catch (_) {
      // Ignore storage failures in restricted contexts
    }
    if (this.ui.levelLockNotice) {
      this.ui.levelLockNotice.hidden = true;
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
    if (this.ui.level3Btn) {
      this.ui.level3Btn.dataset.unlocked = String(this.level3Unlocked);
      this.ui.level3Btn.setAttribute('aria-disabled', String(!this.level3Unlocked));
    }
    if (this.ui.level3BtnOrnament) {
      this.ui.level3BtnOrnament.textContent = this.level3Unlocked ? '◆' : '🔒';
    }
    if (this.ui.level3BtnLabel) {
      this.ui.level3BtnLabel.textContent = this.level3Unlocked
        ? 'LEVEL 3 · THE SKY-WHALE HEART'
        : 'LEVEL 3 · LOCKED (CLEAR LEVEL 2)';
    }
    if (this.level2Unlocked && this.level3Unlocked && this.ui.levelLockNotice) {
      this.ui.levelLockNotice.hidden = true;
    }
  }

  _applyLevelMetadata(levelNumber) {
    this.currentLevel = levelNumber;
    if (this.ui.stage) {
      this.ui.stage.dataset.level = String(levelNumber);
    }
    const label = levelNumber === 3
      ? 'LEVEL 3 · THE SKY-WHALE HEART'
      : (levelNumber === 2
        ? 'LEVEL 2 · THE SNAPPING WINCHES'
        : 'LEVEL 1 · THE CLOUD DOCK');
    if (this.ui.hudSectorText) {
      this.ui.hudSectorText.textContent = label;
    }
    if (this.ui.statusBannerLabel) {
      this.ui.statusBannerLabel.textContent = label;
    }
  }

  _configureLevelCopy(levelNumber) {
    const isL3 = levelNumber === 3;
    const isL2 = levelNumber === 2;
    const setText = (el, text) => {
      if (el) el.textContent = text;
    };
    const setHtml = (el, html) => {
      if (el) el.innerHTML = html;
    };

    if (isL3) {
      setText(this.ui.levelIntroKicker, 'LEVEL 3 · FINAL TRIAL');
      setText(this.ui.levelIntroHeading, 'THE SKY-WHALE HEART');
      setHtml(
        this.ui.levelIntroMission,
        'Power <strong>Bridge 1 (+ &harr; &minus;)</strong>, fill <strong>VESSEL &Omega;-1</strong>, synchronize ' +
        '<strong>&alpha; (70%)</strong>, <strong>&beta; (50%)</strong>, and <strong>&gamma; (60%)</strong> to unlock ' +
        '<strong>GATE I &amp; II</strong>, dodge snapping winch cables, form the <strong>Heart Bridge (&minus; &harr; +)</strong>, ' +
        'and awaken the <strong>Sky-Whale Heart</strong>!'
      );
      setText(this.ui.levelIntroBadge1, '← / → · Space · E');
      setText(this.ui.levelIntroTip1, 'Press E / INTERACT to toggle siphons, open gates, carry + / − polarity blocks, and awaken the Heart.');
      setText(this.ui.levelIntroBadge2, '3 LIVES · 03:30');
      setText(this.ui.levelIntroTip2, 'Watch overhead winch cables: step out of the dashed amber column before they snap!');
      if (this.ui.beginLevelBtn) {
        const lbl = this.ui.beginLevelBtn.querySelector('.btn-label');
        if (lbl) lbl.textContent = 'BEGIN LEVEL 3';
      }
      setText(this.ui.levelFailedKicker, 'LEVEL 3 FAILED');
      setText(this.ui.levelFailedHeading, 'THE HEART FELL SILENT');
      if (this.ui.retryLevelBtn) {
        const lbl = this.ui.retryLevelBtn.querySelector('.btn-label');
        if (lbl) lbl.textContent = 'RETRY LEVEL 3';
      }
      setText(this.ui.levelCompleteKicker, 'FINAL VICTORY · ALL 3 LEVELS CLEARED');
      setText(this.ui.levelCompleteHeading, 'THE SKY-WHALE HEART RESTORED');
      setText(
        this.ui.levelCompleteSummary,
        'From the Cloud Dock and the Snapping Winches to the Sky-Whale Heart, you conquered every clepsydra, polarity bridge, and winch hazard across all three levels!'
      );
      if (this.ui.continueNextLevelBtn) {
        this.ui.continueNextLevelBtn.hidden = false;
        this.ui.continueNextLevelBtn.style.display = '';
        const btnLabel = this.ui.continueNextLevelBtn.querySelector('.btn-label');
        if (btnLabel) btnLabel.textContent = 'PLAY AGAIN';
      }
      if (this.ui.replayLevelBtn) {
        this.ui.replayLevelBtn.hidden = true;
        this.ui.replayLevelBtn.style.display = 'none';
      }
      if (this.ui.successTitleBtn) {
        const titleLabel = this.ui.successTitleBtn.querySelector('.btn-label');
        if (titleLabel) titleLabel.textContent = 'MAIN MENU';
      }
      if (this.ui.continueNotice) {
        this.ui.continueNotice.textContent = '';
        this.ui.continueNotice.hidden = true;
      }
    } else if (isL2) {
      setText(this.ui.levelIntroKicker, 'LEVEL 2 · THE SNAPPING WINCHES');
      setText(this.ui.levelIntroHeading, 'THE SNAPPING WINCHES');
      setHtml(
        this.ui.levelIntroMission,
        'Fill <strong>VESSEL A</strong> via <strong>SIPHON 1</strong>, transfer water across ' +
        '<strong>A → B (70%)</strong>, <strong>B → C (50%)</strong>, and <strong>B → D (40%)</strong> to unlock both gates, ' +
        'pair <strong>NEG (−)</strong> with <strong>POS (+)</strong> to build the exit bridge, and dodge snapping winch cables!'
      );
      setText(this.ui.levelIntroBadge1, '← / → · Space · E');
      setText(this.ui.levelIntroTip1, 'Press E / INTERACT to operate siphons, open gates, and pick up or place + / − polarity blocks.');
      setText(this.ui.levelIntroBadge2, '3 LIVES · 03:00');
      setText(this.ui.levelIntroTip2, 'Step clear when overhead moving winch cables glow amber & chime before snapping!');
      if (this.ui.beginLevelBtn) {
        const lbl = this.ui.beginLevelBtn.querySelector('.btn-label');
        if (lbl) lbl.textContent = 'BEGIN LEVEL 2';
      }
      setText(this.ui.levelFailedKicker, 'LEVEL 2 FAILED');
      setText(this.ui.levelFailedHeading, 'THE CLEPSYDRA HALTED');
      if (this.ui.retryLevelBtn) {
        const lbl = this.ui.retryLevelBtn.querySelector('.btn-label');
        if (lbl) lbl.textContent = 'RETRY LEVEL 2';
      }
      setText(this.ui.levelCompleteKicker, 'SUCCESS · LEVEL 2 CLEARED');
      setText(this.ui.levelCompleteHeading, 'THE SNAPPING WINCHES COMPLETE');
      setText(
        this.ui.levelCompleteSummary,
        'All Level 2 puzzles completed! You balanced Vessels A–D, unlocked both gates, paired the opposite-polarity bridge (− ↔ +), and reached the Harpoon Arch exit.'
      );
      if (this.ui.continueNextLevelBtn) {
        this.ui.continueNextLevelBtn.hidden = false;
        this.ui.continueNextLevelBtn.style.display = '';
        const btnLabel = this.ui.continueNextLevelBtn.querySelector('.btn-label');
        if (btnLabel) {
          btnLabel.textContent = 'CONTINUE TO LEVEL 3';
        }
      }
      if (this.ui.replayLevelBtn) {
        this.ui.replayLevelBtn.hidden = false;
        this.ui.replayLevelBtn.style.display = '';
        const replayLabel = this.ui.replayLevelBtn.querySelector('.btn-label');
        if (replayLabel) {
          replayLabel.textContent = 'REPLAY LEVEL';
        }
      }
      if (this.ui.successTitleBtn) {
        const titleLabel = this.ui.successTitleBtn.querySelector('.btn-label');
        if (titleLabel) titleLabel.textContent = 'TITLE MENU';
      }
      if (this.ui.continueNotice) {
        this.ui.continueNotice.textContent = '';
        this.ui.continueNotice.hidden = true;
      }
    } else {
      setText(this.ui.levelIntroKicker, 'LEVEL 1 · BEGINNER DOCK');
      setText(this.ui.levelIntroHeading, 'THE CLOUD DOCK');
      setHtml(
        this.ui.levelIntroMission,
        'Navigate the calm sky-whale cloud docks and operate the winch-tether clepsydra. ' +
        'Match <strong>VESSEL A</strong> to <strong>VESSEL B (60%)</strong>, open the gate, ' +
        'pair opposite-polarity blocks (<strong>+</strong> &amp; <strong>&minus;</strong>), and reach the exit before time or lives run out.'
      );
      setText(this.ui.levelIntroBadge1, '← / → · Space · E');
      setText(this.ui.levelIntroTip1, 'Move, jump, and interact with siphons, gates & blocks (or use mobile touch buttons).');
      setText(this.ui.levelIntroBadge2, '3 LIVES · 02:00');
      setText(this.ui.levelIntroTip2, 'Stay on floating platforms and step clear when overhead winch cables glow amber!');
      if (this.ui.beginLevelBtn) {
        const lbl = this.ui.beginLevelBtn.querySelector('.btn-label');
        if (lbl) lbl.textContent = 'BEGIN LEVEL 1';
      }
      setText(this.ui.levelFailedKicker, 'LEVEL 1 FAILED');
      setText(this.ui.levelFailedHeading, 'THE CLEPSYDRA HALTED');
      if (this.ui.retryLevelBtn) {
        const lbl = this.ui.retryLevelBtn.querySelector('.btn-label');
        if (lbl) lbl.textContent = 'RETRY LEVEL 1';
      }
      setText(this.ui.levelCompleteKicker, 'SUCCESS · LEVEL 1 CLEARED');
      setText(this.ui.levelCompleteHeading, 'THE CLOUD DOCK COMPLETE');
      setText(
        this.ui.levelCompleteSummary,
        'All Level 1 objectives completed! You balanced Vessels A & B, unlocked the gate, paired the polarity bridge, and reached the Cloud Dock exit.'
      );
      if (this.ui.continueNextLevelBtn) {
        this.ui.continueNextLevelBtn.hidden = false;
        this.ui.continueNextLevelBtn.style.display = '';
        const btnLabel = this.ui.continueNextLevelBtn.querySelector('.btn-label');
        if (btnLabel) btnLabel.textContent = 'CONTINUE';
      }
      if (this.ui.replayLevelBtn) {
        this.ui.replayLevelBtn.hidden = false;
        this.ui.replayLevelBtn.style.display = '';
        const replayLabel = this.ui.replayLevelBtn.querySelector('.btn-label');
        if (replayLabel) replayLabel.textContent = 'REPLAY';
      }
      if (this.ui.successTitleBtn) {
        const titleLabel = this.ui.successTitleBtn.querySelector('.btn-label');
        if (titleLabel) titleLabel.textContent = 'TITLE MENU';
      }
      if (this.ui.continueNotice) {
        this.ui.continueNotice.hidden = true;
      }
    }

    const stepTexts = isL3
      ? [
          'Form Bridge 1 (+ ↔ −) & fill VESSEL Ω-1.',
          'Match VESSEL α (70%) & open GATE I.',
          'Match β (50%) & γ (60%) to open GATE II.',
          'Dodge winches & pair Heart Bridge (− ↔ +).',
          'Awaken the Sky-Whale Heart.',
        ]
      : (isL2
        ? [
            'Fill VESSEL A via SIPHON 1.',
            'Match VESSEL B (70%) & VESSEL C (50%).',
            'Open UPPER GATE & match VESSEL D (40%).',
            'Open LOWER GATE & pair (− ↔ +) bridge.',
            'Cross the bridge to the EXIT Arch.',
          ]
        : [
            'Find and operate the water siphon.',
            'Match the vessel water levels.',
            'Open the matching gate.',
            'Pair opposite-polarity blocks to create a stable bridge.',
            'Reach the exit.',
          ]);
    if (this.ui.objectiveSteps && this.ui.objectiveSteps.length) {
      for (let i = 0; i < this.ui.objectiveSteps.length; i++) {
        const stepEl = this.ui.objectiveSteps[i];
        const txtEl = stepEl ? stepEl.querySelector('.obj-step-text') : null;
        if (txtEl && stepTexts[i]) {
          txtEl.textContent = stepTexts[i];
        }
      }
    }
  }

  /**
   * Reset all Level 1 entities, lives, timer, and objective steps.
   */
  resetLevelOne() {
    this._applyLevelMetadata(1);
    this._configureLevelCopy(1);
    this.levelDuration = 120;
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
    if (this.ui.waterMeterLabel) {
      this.ui.waterMeterLabel.textContent = 'A / B';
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
    if (this.currentLevel === 3) {
      this._syncLevelThreeUI();
    } else if (this.currentLevel === 2) {
      this._syncLevelTwoUI();
    } else {
      this._syncInteractionUI();
    }
  }

  /**
   * Reset all Level 2 vessels, siphons, gates, lives, timer, and objective steps.
   */
  resetLevelTwo() {
    this._applyLevelMetadata(2);
    this._configureLevelCopy(2);
    this.levelDuration = 180;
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

    this.level2.reset();
    const l2Platforms = this.level2Env.getPlatforms(this.elapsedTime);
    this.level2.update(0, l2Platforms, null);
    const startPlat = l2Platforms[0];
    this.player.clearInput();
    this.player.invulnerabilityTimer = 0;
    this.player.isInvulnerable = false;
    this.player.facing = 1;
    this.player.respawnOnPlatform(startPlat, -15);

    this._lastSiphonActive = null;
    this._lastSiphonNear = null;
    this._lastSiphonMatched = null;
    this._lastSiphonOvershot = null;
    this._lastWaterText = null;
    this._lastLives = null;
    this._lastTimerText = null;
    this._lastHintText = null;

    this._syncObjectiveHUD();
    this._syncLevelTwoUI();
  }

  /**
   * Reset Level 3 environment state, spawn position, lives, timer, and chamber HUD.
   */
  resetLevelThree() {
    this._applyLevelMetadata(3);
    this._configureLevelCopy(3);
    this.levelDuration = 210;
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

    this.level3.reset();
    const l3Platforms = this.level3Env.getPlatforms(this.elapsedTime);
    this.level3.update(0, l3Platforms, null);
    const startPlat = l3Platforms[0];
    this.player.clearInput();
    this.player.invulnerabilityTimer = 0;
    this.player.isInvulnerable = false;
    this.player.facing = 1;
    this.player.respawnOnPlatform(startPlat, -18);

    this._lastSiphonActive = null;
    this._lastSiphonNear = null;
    this._lastSiphonMatched = null;
    this._lastSiphonOvershot = null;
    this._lastWaterText = null;
    this._lastLives = null;
    this._lastTimerText = null;
    this._lastHintText = null;

    this._syncObjectiveHUD();
    this._syncLevelThreeUI();
  }

  /**
   * Trigger interaction with the closest nearby interactive object in the active level.
   */
  handleInteract() {
    if (this.scene !== 'gameplay' || this.levelStatus !== 'playing' || this.isInstructionsOpen) {
      return;
    }
    this.sound.unlock();
    if (this.currentLevel === 3) {
      const outcome = this.level3.tryInteract(this.player);
      if (outcome.handled && outcome.kind === 'siphon' && outcome.toggled) {
        this.sound.playSiphonToggle(Boolean(outcome.active));
      }
      if (document.activeElement instanceof HTMLElement && document.activeElement !== this.canvas) {
        document.activeElement.blur();
      }
      this._syncLevelThreeUI();
      return;
    }
    if (this.currentLevel === 2) {
      const outcome = this.level2.tryInteract(this.player);
      if (outcome.handled && outcome.kind === 'siphon' && outcome.toggled) {
        this.sound.playSiphonToggle(Boolean(outcome.active));
      }
      this._syncLevelTwoUI();
      return;
    }
    const outcome = this.level1.tryInteract(this.player, this.waterSiphon);
    if (outcome.handled && outcome.kind === 'siphon' && outcome.result) {
      if (outcome.result.toggled && !outcome.result.overshot) {
        this.sound.playSiphonToggle(outcome.result.active);
      }
    }
    if (this.currentLevel === 3) {
      this._syncLevelThreeUI();
    } else if (this.currentLevel === 2) {
      this._syncLevelTwoUI();
    } else {
      this._syncInteractionUI();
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
    this._clearTouchPressedStates();
    this.player.canMove = !isTitle && this.levelStatus === 'playing';

    if (!isTitle && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
      if (this.canvas && typeof this.canvas.focus === 'function') {
        this.canvas.focus({ preventScroll: true });
      }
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

    if (this.currentLevel === 3) {
      this._syncLevelThreeUI();
    } else if (this.currentLevel === 2) {
      this._syncLevelTwoUI();
    } else {
      this._syncInteractionUI();
    }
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
    } else if (this.currentLevel === 2) {
      this.player.vx = 0;
      this.player.vy = -130;
      this.player.isGrounded = false;
      this.player.groundedPlatformId = null;
    } else {
      this.player.vy = -240;
      this.player.isGrounded = false;
      this.player.groundedPlatformId = null;
    }
    if (this.currentLevel === 3) {
      this._syncLevelThreeUI();
    } else if (this.currentLevel === 2) {
      this._syncLevelTwoUI();
    } else {
      this._syncInteractionUI();
    }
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

  _computeLevelTwoHint(progress) {
    if (this._actionFeedbackTimer > 0 && this._actionFeedbackText) {
      return this._actionFeedbackText;
    }
    const hintKey = this.level2.actionHint;
    const map = {
      s1: `Step 1: ${hintKey} at SIPHON 1 to fill VESSEL A (${this.level2.getVesselPercent('A')}%).`,
      s2: `Step 2: ${hintKey} at SIPHON 2 (A → B) to bring VESSEL B to 70% (now ${this.level2.getVesselPercent('B')}%).`,
      s3: `Step 2: ${hintKey} at SIPHON 3 (B → C) to match VESSEL C at 50% (now ${this.level2.getVesselPercent('C')}%).`,
      upperGate: `Step 3: Climb to the upper catwalk and ${hintKey} to open UPPER GATE!`,
      s4: `Step 3: ${hintKey} at SIPHON 4 (B → D) to match VESSEL D at 40% (now ${this.level2.getVesselPercent('D')}%).`,
      lowerGate: `Step 4: Drop to the lower sluice dock and ${hintKey} to open LOWER GATE!`,
      negBlock: `Step 4: Walk to the NEG (−) block and ${hintKey} to pick it up (opposite of +).`,
      bridgeSocket: `Step 4: Walk right to the Bridge Socket and ${hintKey} to lock the sky bridge (− ↔ +)!`,
      exit: 'Step 5: Cross the stabilized sky bridge into the EXIT Harpoon Arch!',
    };
    return map[progress.highlightId] || 'Balance Vessels A–D and open both gates to reach the EXIT.';
  }

  _syncLevelTwoUI() {
    const progress = this.level2.getProgressState();
    const activeSiphon = progress.anyActiveSiphon;
    const focusKey = progress.focusVessel;
    const focusVessel = this.level2.vessels[focusKey];
    const pct = this.level2.getVesselPercent(focusKey);
    const targetPct = focusVessel.targetMatch !== null ? Math.round(focusVessel.targetMatch * 100) : 100;
    const waterText = `${pct}% / ${targetPct}%`;
    const matched = focusVessel.matched;
    const nearAny = this.level2.hasNearbyInteraction();

    if (this.ui.waterMeterLabel) {
      this.ui.waterMeterLabel.textContent = focusVessel.targetMatch !== null ? `${focusKey} / ${targetPct}%` : 'VESSEL A';
    }
    if (this.ui.waterLevelIndicator) {
      this.ui.waterLevelIndicator.dataset.full = String(matched);
    }
    if (this.ui.waterLevelBar) {
      this.ui.waterLevelBar.style.width = `${pct}%`;
    }
    if (this.ui.waterLevelValue) {
      this.ui.waterLevelValue.textContent = waterText;
    }

    if (this.ui.siphonStatusPill) {
      const allMatched = this.level2.vessels.B.matched && this.level2.vessels.C.matched && this.level2.vessels.D.matched;
      this.ui.siphonStatusPill.dataset.active = String(Boolean(activeSiphon));
      this.ui.siphonStatusPill.dataset.full = String(allMatched && !activeSiphon);
      this.ui.siphonStatusPill.textContent = activeSiphon
        ? `${activeSiphon.label}: ${activeSiphon.flowLabel}`
        : (allMatched ? 'VESSELS BALANCED' : 'SIPHON: IDLE');
    }

    if (this.ui.touchInteractBtn) {
      this.ui.touchInteractBtn.classList.toggle('is-in-range', nearAny);
      this.ui.touchInteractBtn.classList.toggle('is-active', Boolean(activeSiphon));
    }

    if (this._lastLives !== this.lives) {
      if (this.ui.livesHearts) {
        this.ui.livesHearts.textContent = '♥'.repeat(this.lives) + '♡'.repeat(this.maxLives - this.lives);
      }
      if (this.ui.livesValue) {
        this.ui.livesValue.textContent = String(this.lives);
      }
      this._lastLives = this.lives;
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
      this._lastTimerText = timerText;
    }

    const hintText = this._computeLevelTwoHint(progress);
    if (this.ui.gameplayHintText && this._lastHintText !== hintText) {
      this.ui.gameplayHintText.textContent = hintText;
      this._lastHintText = hintText;
    }

    const stepMsgs = [
      '✓ Step 1 complete! Transfer water at SIPHON 2 & 3.',
      '✓ Step 2 complete! Open UPPER GATE & match D (40%).',
      '✓ Step 3 complete! Open LOWER GATE & pair (− ↔ +).',
      '✓ Step 4 complete! Cross the sky bridge to EXIT.',
      '✓ Level 2 complete!',
    ];
    for (let i = 0; i < 4; i++) {
      if (progress.completed[i] && !this.completedSteps[i]) {
        this.completeObjectiveStep(i + 1, stepMsgs[i]);
      }
    }
    this._syncObjectiveHUD();
  }

  _computeLevelThreeHint(progress) {
    if (this._actionFeedbackTimer > 0 && this._actionFeedbackText) {
      return this._actionFeedbackText;
    }
    const hintKey = this.level3.actionHint;
    const map = {
      b1Pos: `Step 1: ${hintKey} at POS (+) block, then place it in Dock Socket (facing −).`,
      b1Socket: `Step 1: Walk to Dock Socket and ${hintKey} to stabilize Bridge 1 (+ ↔ −)!`,
      s1: `Step 1: Cross Bridge 1 and ${hintKey} at SIPHON 1 to fill VESSEL Ω-1 (${this.level3.getVesselPercent('omega')}%).`,
      s2: `Step 2: Jump up and ${hintKey} at SIPHON 2 to match suspended VESSEL α at 70% (${this.level3.getVesselPercent('alpha')}%).`,
      gate1: `Step 2: Stand by GATE I and ${hintKey} to open the passage!`,
      s3: `Step 3: Avoid Winch W1 and ${hintKey} at SIPHON 3 to match VESSEL β at 50% (${this.level3.getVesselPercent('beta')}%).`,
      s4: `Step 3: Drop to Core Crucible (watch Winch W2!) and ${hintKey} at SIPHON 4 to match VESSEL γ at 60% (${this.level3.getVesselPercent('gamma')}%).`,
      gate2: `Step 3: Press ${hintKey} at GATE II to unlock the Polarity Approach!`,
      b2Neg: `Step 4: Watch Winch W3, pick up NEG (−) with ${hintKey}, and carry it to Core Socket.`,
      b2Socket: `Step 4: Place NEG (−) into Core Socket with ${hintKey} to lock the Heart Bridge (− ↔ +)!`,
      heart: `Step 5: Cross the Heart Bridge and ${hintKey} at the Sky-Whale Heart to awaken it!`,
    };
    return map[progress.highlightId] || 'Harmonize all vessels, form both polarity bridges, and awaken the Sky-Whale Heart!';
  }

  _syncLevelThreeUI() {
    const progress = this.level3.getProgressState();
    const activeSiphon = progress.anyActiveSiphon;
    const focusKey = progress.focusVessel;
    const focusVessel = this.level3.vessels[focusKey];
    const pct = this.level3.getVesselPercent(focusKey);
    const targetPct = focusVessel.targetMatch !== null ? Math.round(focusVessel.targetMatch * 100) : 100;
    const waterText = `${pct}% / ${targetPct}%`;
    const matched = focusVessel.matched;
    const nearAny = this.level3.hasNearbyInteraction();

    if (this.ui.waterMeterLabel) {
      this.ui.waterMeterLabel.textContent = focusVessel.targetMatch !== null ? `${focusVessel.id} / ${targetPct}%` : 'VESSEL Ω-1';
    }
    if (this.ui.waterLevelIndicator) {
      this.ui.waterLevelIndicator.dataset.full = String(matched);
    }
    if (this.ui.waterLevelBar) {
      this.ui.waterLevelBar.style.width = `${pct}%`;
    }
    if (this.ui.waterLevelValue) {
      this.ui.waterLevelValue.textContent = waterText;
    }
    if (this.ui.siphonStatusPill) {
      const allMatched =
        this.level3.vessels.alpha.matched &&
        this.level3.vessels.beta.matched &&
        this.level3.vessels.gamma.matched;
      this.ui.siphonStatusPill.dataset.active = String(Boolean(activeSiphon));
      this.ui.siphonStatusPill.dataset.full = String(allMatched && !activeSiphon);
      this.ui.siphonStatusPill.textContent = activeSiphon
        ? `${activeSiphon.label}: ${activeSiphon.flowLabel}`
        : (this.level3.heartActivated ? 'HEART AWAKENED' : (allMatched ? 'VESSELS BALANCED' : 'SIPHON: IDLE'));
    }

    if (this.ui.touchInteractBtn) {
      this.ui.touchInteractBtn.classList.toggle('is-in-range', nearAny);
      this.ui.touchInteractBtn.classList.toggle('is-active', Boolean(activeSiphon));
    }

    if (this._lastLives !== this.lives) {
      if (this.ui.livesHearts) {
        this.ui.livesHearts.textContent = '♥'.repeat(this.lives) + '♡'.repeat(this.maxLives - this.lives);
      }
      if (this.ui.livesValue) {
        this.ui.livesValue.textContent = String(this.lives);
      }
      this._lastLives = this.lives;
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
      this._lastTimerText = timerText;
    }

    const hintText = this._computeLevelThreeHint(progress);
    if (this.ui.gameplayHintText && this._lastHintText !== hintText) {
      this.ui.gameplayHintText.textContent = hintText;
      this._lastHintText = hintText;
    }

    const stepMsgs = [
      '✓ Step 1 complete! Match suspended VESSEL α (70%).',
      '✓ Step 2 complete! Avoid Winch W1 & match β (50%), γ (60%).',
      '✓ Step 3 complete! Form Heart Bridge (− ↔ +) past Winch W3.',
      '✓ Step 4 complete! Cross Heart Bridge & awaken the Sky-Whale Heart!',
      '✓ Sky-Whale Heart awakened!',
    ];
    for (let i = 0; i < 4; i++) {
      if (progress.completed[i] && !this.completedSteps[i]) {
        this.completeObjectiveStep(i + 1, stepMsgs[i]);
      }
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
    this._clearTouchPressedStates();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (this.canvas && typeof this.canvas.focus === 'function') {
      this.canvas.focus({ preventScroll: true });
    }
  }

  /**
   * Retry Level 1 immediately from Failure or Success screens.
   */
  retryLevel() {
    this.sound.unlock();
    this._setModalOpen(this.ui.levelFailedPanel, false);
    this._setModalOpen(this.ui.levelCompletePanel, false);
    if (this.currentLevel === 3) {
      this.resetLevelThree();
    } else if (this.currentLevel === 2) {
      this.resetLevelTwo();
    } else {
      this.resetLevelOne();
    }
    this.levelStatus = 'playing';
    this.player.canMove = true;
    this._clearTouchPressedStates();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (this.canvas && typeof this.canvas.focus === 'function') {
      this.canvas.focus({ preventScroll: true });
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
      this.ui.failReasonText.textContent = reason || `Level ${this.currentLevel} failed. Try again!`;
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
    if (this.currentLevel === 1) {
      if (this.ui.continueNextLevelBtn) {
        const btnLabel = this.ui.continueNextLevelBtn.querySelector('.btn-label');
        if (btnLabel) {
          btnLabel.textContent = 'CONTINUE';
        }
      }
      if (this.ui.replayLevelBtn) {
        const replayLabel = this.ui.replayLevelBtn.querySelector('.btn-label');
        if (replayLabel) {
          replayLabel.textContent = 'REPLAY';
        }
      }
    }
    if (this.currentLevel === 3) {
      if (!this.level3.isHeartUnlocked() || !this.level3.heartActivated) {
        return;
      }
      this.completeObjectiveStep(5, '✓ Sky-Whale Heart awakened!');
      this.levelStatus = 'completed';
      this.player.canMove = false;
      this.player.clearInput();
      this._clearTouchPressedStates();
      this.sound.playLevelComplete();

      if (this.ui.levelCompleteSummary) {
        this.ui.levelCompleteSummary.textContent =
          `From the Cloud Dock and the Snapping Winches to the Sky-Whale Heart, you conquered all three levels and restored the Sky-Whale Heart with ${this.lives} / ${this.maxLives} lives left!`;
      }
      if (this.ui.successLivesStat) {
        this.ui.successLivesStat.textContent = `${this.lives} / ${this.maxLives}`;
      }
      if (this.ui.successTimeStat) {
        this.ui.successTimeStat.textContent = this._formatTimer(this.timeRemaining);
      }
      this._setModalOpen(this.ui.levelCompletePanel, true);
      return;
    }
    if (this.currentLevel === 2) {
      const l2Done =
        this.level2.upperGateUnlocked &&
        this.level2.lowerGateUnlocked &&
        this.level2.upperGateOpen &&
        this.level2.lowerGateOpen &&
        this.level2.vessels.D.matched &&
        this.level2.bridgeStable;
      if (!l2Done) {
        return;
      }
      this.completeObjectiveStep(5, '✓ Level 2 complete!');
      this.levelStatus = 'completed';
      this.player.canMove = false;
      this.player.clearInput();
      this._clearTouchPressedStates();
      this.sound.playLevelComplete();
      this._unlockLevelThree();

      if (this.ui.levelCompleteSummary) {
        this.ui.levelCompleteSummary.textContent =
          `All 5 / 5 objectives cleared across the Sky-Whale Docks — multi-vessel siphons balanced, opposite-polarity bridge locked, and snapping winches survived with ${this.lives} / ${this.maxLives} lives left!`;
      }
      if (this.ui.successLivesStat) {
        this.ui.successLivesStat.textContent = `${this.lives} / ${this.maxLives}`;
      }
      if (this.ui.successTimeStat) {
        this.ui.successTimeStat.textContent = this._formatTimer(this.timeRemaining);
      }
      if (this.ui.continueNotice) {
        this.ui.continueNotice.textContent = '';
        this.ui.continueNotice.hidden = true;
      }
      this._setModalOpen(this.ui.levelCompletePanel, true);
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
    if (this.currentLevel === 1) {
      this.sound.playGateOpen();
      this._setModalOpen(this.ui.levelCompletePanel, false);
      this.startLevelTwo();
      return;
    }
    if (this.currentLevel === 3) {
      this.sound.playGateOpen();
      this._setModalOpen(this.ui.levelCompletePanel, false);
      this.startGame();
      return;
    }
    if (this.currentLevel === 2) {
      if (!this.level3Unlocked) {
        this.sound.playError();
        return;
      }
      this.sound.playGateOpen();
      this._setModalOpen(this.ui.levelCompletePanel, false);
      this.startLevelThree();
    }
  }

  /**
   * Open Level 2 – The Snapping Winches if Level 1 has been completed; otherwise remain locked.
   * @returns {boolean} True if Level 2 was entered.
   */
  startLevelTwo() {
    if (!this.level2Unlocked) {
      this.sound.playError();
      if (this.ui.levelLockNotice) {
        this.ui.levelLockNotice.textContent = 'Complete Level 1 to unlock Level 2 – The Snapping Winches.';
        this.ui.levelLockNotice.hidden = false;
      }
      return false;
    }

    this.sound.unlock();
    this.closeInstructions();
    if (this.ui.levelLockNotice) {
      this.ui.levelLockNotice.hidden = true;
    }
    this.resetLevelTwo();
    this.levelStatus = 'intro';
    this.setScene('gameplay');
    this._setModalOpen(this.ui.levelFailedPanel, false);
    this._setModalOpen(this.ui.levelCompletePanel, false);
    this._setModalOpen(this.ui.levelIntroPanel, true);
    return true;
  }

  /**
   * Open Level 3 – The Sky-Whale Heart only after Level 2 is completed; otherwise remain locked.
   * @returns {boolean} True if Level 3 was entered.
   */
  startLevelThree() {
    if (!this.level3Unlocked) {
      this.sound.playError();
      if (this.ui.levelLockNotice) {
        this.ui.levelLockNotice.textContent = 'Complete Level 2 – The Snapping Winches to unlock Level 3 – The Sky-Whale Heart.';
        this.ui.levelLockNotice.hidden = false;
      }
      return false;
    }

    this.sound.unlock();
    this.closeInstructions();
    if (this.ui.levelLockNotice) {
      this.ui.levelLockNotice.hidden = true;
    }
    this.resetLevelThree();
    this.levelStatus = 'intro';
    this.setScene('gameplay');
    this._setModalOpen(this.ui.levelFailedPanel, false);
    this._setModalOpen(this.ui.levelCompletePanel, false);
    this._setModalOpen(this.ui.levelIntroPanel, true);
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
    this.level2.actionHint = hint;
    this.level3.actionHint = hint;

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
    window.removeEventListener('keydown', this._onKeyDown, { capture: true });
    window.removeEventListener('keyup', this._onKeyUp, { capture: true });
    window.removeEventListener('blur', this._onWindowBlur);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);

    const pointerTarget = this.ui.stage || this.canvas;
    pointerTarget.removeEventListener('pointermove', this._onPointerMove);
    pointerTarget.removeEventListener('pointerleave', this._onPointerLeave);

    const clickMap = [
      [this.ui.startBtn, this._onStartClick],
      [this.ui.instructionsBtn, this._onInstructionsClick],
      [this.ui.level2Btn, this._onLevel2Click],
      [this.ui.level3Btn, this._onLevel3Click],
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
    for (const cleanup of this._touchCleanups) {
      cleanup();
    }
    this._touchCleanups = [];
    this._touchResetCallbacks = [];

    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
  }

  _resolveInputAction(event) {
    const code = event.code || '';
    const key = event.key ? event.key.toLowerCase() : '';
    if (code === 'ArrowLeft' || key === 'arrowleft') {
      return { action: 'left', token: 'ArrowLeft' };
    }
    if (code === 'ArrowRight' || key === 'arrowright') {
      return { action: 'right', token: 'ArrowRight' };
    }
    if (code === 'Space' || code === 'ArrowUp' || key === ' ' || key === 'arrowup') {
      return {
        action: 'jump',
        token: code === 'ArrowUp' || key === 'arrowup' ? 'ArrowUp' : 'Space',
      };
    }
    if (code === 'ArrowDown' || key === 'arrowdown') {
      return { action: 'scrollBlock', token: 'ArrowDown' };
    }
    if (code === 'KeyE' || key === 'e') {
      return { action: 'interact', token: 'KeyE' };
    }
    return null;
  }

  _handleKeyDown(event) {
    if (event.key === 'Escape' && this.isInstructionsOpen) {
      this.closeInstructions();
      return;
    }

    const resolved = this._resolveInputAction(event);
    if (this.scene === 'gameplay' && resolved && (resolved.token.startsWith('Arrow') || resolved.token === 'Space')) {
      event.preventDefault();
    }

    if (this.scene !== 'gameplay' || this.levelStatus !== 'playing' || this.isInstructionsOpen) {
      return;
    }

    if (!resolved) {
      return;
    }

    if (resolved.action === 'left') {
      this._heldLeftKeys.add(resolved.token);
      this.player.setMoveInput('left', true);
    } else if (resolved.action === 'right') {
      this._heldRightKeys.add(resolved.token);
      this.player.setMoveInput('right', true);
    } else if (resolved.action === 'jump') {
      this._heldJumpKeys.add(resolved.token);
      this.player.setJumpInput(true);
    } else if (resolved.action === 'interact' && !event.repeat) {
      event.preventDefault();
      this.handleInteract();
    }
  }

  _handleKeyUp(event) {
    const resolved = this._resolveInputAction(event);
    if (!resolved) {
      return;
    }

    if (resolved.action === 'left') {
      this._heldLeftKeys.delete(resolved.token);
      if (this._heldLeftKeys.size === 0 && !this.ui.touchLeftBtn?.classList.contains('is-pressed')) {
        this.player.setMoveInput('left', false);
      }
    } else if (resolved.action === 'right') {
      this._heldRightKeys.delete(resolved.token);
      if (this._heldRightKeys.size === 0 && !this.ui.touchRightBtn?.classList.contains('is-pressed')) {
        this.player.setMoveInput('right', false);
      }
    } else if (resolved.action === 'jump') {
      this._heldJumpKeys.delete(resolved.token);
      if (this._heldJumpKeys.size === 0 && !this.ui.touchJumpBtn?.classList.contains('is-pressed')) {
        this.player.setJumpInput(false);
      }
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
    this.level3Env.setPointerOffset(nx, ny);
  }

  _handlePointerLeave() {
    this.skyEnvironment.setPointerOffset(0, 0);
    this.level2Env.setPointerOffset(0, 0);
    this.level3Env.setPointerOffset(0, 0);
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

    if (this.scene === 'gameplay' && this.currentLevel === 3) {
      this.level3Env.update(dt, this.elapsedTime);
      const l3Platforms = this.level3Env.getPlatforms(this.elapsedTime);

      if (this.levelStatus === 'playing' && !this.isInstructionsOpen) {
        this.timeRemaining = Math.max(0, this.timeRemaining - dt);
        if (this.timeRemaining <= 0) {
          this.failLevel('Time expired! The Clepsydra sands ran dry.');
        }

        const activePlatforms = this.level3.getActivePlatforms(l3Platforms);
        this.player.update(dt, activePlatforms, this.virtualWidth, this.virtualHeight);
        this.level3.enforceGateBarriers(this.player);
        this.level3.update(dt, l3Platforms, this.player);
      } else {
        this.level3.update(0, l3Platforms, this.player);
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

      this._syncLevelThreeUI();
      return;
    }

    if (this.scene === 'gameplay' && this.currentLevel === 2) {
      this.level2Env.update(dt, this.elapsedTime);
      const l2Platforms = this.level2Env.getPlatforms(this.elapsedTime);

      if (this.levelStatus === 'playing' && !this.isInstructionsOpen) {
        this.timeRemaining = Math.max(0, this.timeRemaining - dt);
        if (this.timeRemaining <= 0) {
          this.failLevel('Time expired! The Clepsydra sands ran dry.');
        }

        const activePlatforms = this.level2.getActivePlatforms(l2Platforms);
        this.player.update(dt, activePlatforms, this.virtualWidth, this.virtualHeight);
        this.level2.enforceGateBarriers(this.player);
        this.level2.update(dt, l2Platforms, this.player);
      } else {
        this.level2.update(0, l2Platforms, this.player);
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

      this._syncLevelTwoUI();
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
      const minFocusX = this.currentLevel >= 2 ? 195 : 225;
      const focusX = Math.max(minFocusX, this.player.x + 20);
      offsetX = Math.max(minOffsetX, Math.min(0, width * 0.5 - focusX * scale));
    }
    const offsetY = (height - scaledHeight) * 0.5;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    if (this.scene === 'gameplay' && this.currentLevel === 3) {
      this.level3Env.render(ctx, virtualWidth, virtualHeight, this.elapsedTime, { showPreviewProps: false });
      this.level3.render(ctx, this.player);
      this.player.render(ctx);
    } else if (this.scene === 'gameplay' && this.currentLevel === 2) {
      this.level2Env.render(ctx, virtualWidth, virtualHeight, this.elapsedTime);
      this.level2.render(ctx, this.player);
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
    level3Btn: document.getElementById('level3-btn'),
    level3BtnOrnament: document.getElementById('level3-btn-ornament'),
    level3BtnLabel: document.getElementById('level3-btn-label'),
    levelLockNotice: document.getElementById('level-lock-notice'),
    hudSectorText: document.getElementById('hud-sector-text'),
    statusBannerLabel: document.getElementById('status-banner-label'),
    levelIntroKicker: document.getElementById('level-intro-kicker'),
    levelIntroHeading: document.getElementById('level-intro-heading'),
    levelIntroMission: document.getElementById('level-intro-mission'),
    levelIntroBadge1: document.getElementById('level-intro-badge-1'),
    levelIntroTip1: document.getElementById('level-intro-tip-1'),
    levelIntroBadge2: document.getElementById('level-intro-badge-2'),
    levelIntroTip2: document.getElementById('level-intro-tip-2'),
    levelFailedKicker: document.getElementById('level-failed-kicker'),
    levelFailedHeading: document.getElementById('level-failed-heading'),
    levelCompleteKicker: document.getElementById('level-complete-kicker'),
    levelCompleteHeading: document.getElementById('level-complete-heading'),
    levelCompleteSummary: document.getElementById('level-complete-summary'),
    waterMeterLabel: document.getElementById('water-meter-label'),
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
    level2: engine.level2,
    level2Env: engine.level2Env,
    level3: engine.level3,
    level3Env: engine.level3Env,
    sound: engine.sound,
  };
});
