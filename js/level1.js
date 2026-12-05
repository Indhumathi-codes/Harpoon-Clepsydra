'use strict';

/**
 * HARPOON CLEPSYDRA
 * Level 1 – The Cloud Dock interactive puzzle objects:
 * Matching Gate, Winch-Cable Tension Hazard, Opposite-Polarity Bridge (+ / −), and Exit Portal.
 */
class LevelOne {
  /**
   * @param {Object} [callbacks]
   * @param {function(): void} [callbacks.onGateOpened]
   * @param {function(): void} [callbacks.onBridgeBuilt]
   * @param {function(): void} [callbacks.onExitReached]
   * @param {function(string): void} [callbacks.onHazardHit]
   * @param {function(string): void} [callbacks.onErrorFeedback]
   */
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.reset();
  }

  /**
   * Reset all Level 1 interactive puzzle states for fresh start or retry.
   */
  reset() {
    this.elapsedTime = 0;
    this.actionHint = 'Press E';

    // Matching Gate state
    this.gateUnlocked = false;
    this.gateOpen = false;
    this.gateOpenAnim = 0;
    this.gateUnlockBurst = 0;
    this.isNearGate = false;
    this.gateFeedbackTimer = 0;
    this.gateFeedbackMessage = '';

    // Polarity Bridge state
    this.leftPolarity = '-'; // Flips between '-' and '+'
    this.rightPolarity = '-'; // Fixed '-' on outcrop
    this.bridgeStable = false;
    this.bridgeAnim = 0;
    this.bridgeLockBurst = 0;
    this.isNearPolarityBlock = false;
    this.polarityFeedbackTimer = 0;

    // Winch Cable tension hazard above step-1
    this.winchTimer = 0;
    this.winchCycle = 5.0; // 0..3.1 calm, 3.1..4.5 warning, 4.5..5.0 snap
    this.winchPhase = 'calm';
    this.winchHitCooldown = 0;

    // Exit portal
    this.exitTriggered = false;

    // Live world positions synced each frame from SkyEnvironment platforms
    this.gatePos = { x: 423, y: 511 };
    this.block1Pos = { x: 823, y: 522 };
    this.block2Pos = { x: 1058, y: 572 };
    this.bridgeSpan = { left: 842, right: 1044, leftY: 524, rightY: 574 };
    this.winchPos = { x: 575, y: 496 };
    this.exitPos = { x: 1185, y: 568 };
  }

  /**
   * Sync world coordinates with floating platforms, update animations, and evaluate hazards/exit.
   * @param {number} dt
   * @param {Array} basePlatforms
   * @param {Player} player
   * @param {WaterSiphon} waterSiphon
   */
  update(dt, basePlatforms, player, waterSiphon) {
    this.elapsedTime += dt;

    const dock = basePlatforms.find((p) => p.id === 'hero-dock');
    const step1 = basePlatforms.find((p) => p.id === 'step-1');
    const step2 = basePlatforms.find((p) => p.id === 'step-2');
    const outcrop = basePlatforms.find((p) => p.id === 'outcrop');

    if (dock) {
      this.gatePos.x = dock.anchorX + 258;
      this.gatePos.y = dock.anchorY - 24;
    }

    if (step1) {
      this.winchPos.x = step1.anchorX;
      this.winchPos.y = step1.anchorY;
    }

    if (step2 && outcrop) {
      this.block1Pos.x = step2.anchorX + 46;
      this.block1Pos.y = step2.anchorY - 2;

      const outcropLeftX = outcrop.left + 18;
      this.block2Pos.x = outcropLeftX;
      this.block2Pos.y = outcrop.getSurfaceY(outcropLeftX);

      this.bridgeSpan.left = step2.right - 16;
      this.bridgeSpan.right = outcrop.left + 14;
      this.bridgeSpan.leftY = step2.anchorY;
      this.bridgeSpan.rightY = outcrop.getSurfaceY(this.bridgeSpan.right);
    }

    if (outcrop) {
      const ex = outcrop.anchorX + 58;
      this.exitPos.x = ex;
      this.exitPos.y = outcrop.getSurfaceY(ex);
    }

    this.gateUnlocked = Boolean(waterSiphon && waterSiphon.isMatched);

    const animEase = 1 - Math.exp(-dt * 9);
    this.gateOpenAnim += ((this.gateOpen ? 1 : 0) - this.gateOpenAnim) * animEase;
    this.bridgeAnim += ((this.bridgeStable ? 1 : 0) - this.bridgeAnim) * animEase;

    if (this.gateFeedbackTimer > 0) {
      this.gateFeedbackTimer = Math.max(0, this.gateFeedbackTimer - dt);
    }
    if (this.gateUnlockBurst > 0) {
      this.gateUnlockBurst = Math.max(0, this.gateUnlockBurst - dt * 1.4);
    }
    if (this.polarityFeedbackTimer > 0) {
      this.polarityFeedbackTimer = Math.max(0, this.polarityFeedbackTimer - dt);
    }
    if (this.bridgeLockBurst > 0) {
      this.bridgeLockBurst = Math.max(0, this.bridgeLockBurst - dt * 1.3);
    }
    if (this.winchHitCooldown > 0) {
      this.winchHitCooldown = Math.max(0, this.winchHitCooldown - dt);
    }

    // Proximity checks for interactive objects
    if (player) {
      this.isNearGate =
        Math.abs(player.x - this.gatePos.x) <= 68 &&
        Math.abs(player.y - this.gatePos.y) <= 76;

      this.isNearPolarityBlock =
        Math.abs(player.x - this.block1Pos.x) <= 74 &&
        Math.abs(player.y - this.block1Pos.y) <= 74;
    } else {
      this.isNearGate = false;
      this.isNearPolarityBlock = false;
    }

    // Winch cable hazard cycle (calm -> taut warning -> brief snap)
    this.winchTimer = (this.winchTimer + dt) % this.winchCycle;
    if (this.winchTimer < 3.1) {
      this.winchPhase = 'calm';
    } else if (this.winchTimer < 4.55) {
      this.winchPhase = 'warning';
    } else {
      this.winchPhase = 'snap';
    }

    if (
      player &&
      this.winchPhase === 'snap' &&
      this.winchHitCooldown <= 0 &&
      !player.isInvulnerable
    ) {
      const hitX = Math.abs(player.x - this.winchPos.x) <= 22;
      const hitY = player.y > this.winchPos.y - 68 && player.y - player.height < this.winchPos.y;
      if (hitX && hitY) {
        this.winchHitCooldown = 1.6;
        if (typeof this.callbacks.onHazardHit === 'function') {
          this.callbacks.onHazardHit('Snapping winch cable! Step clear when glowing amber.');
        }
      }
    }

    // Exit portal detection (only succeeds once all Level 1 prerequisites are complete)
    if (
      player &&
      !this.exitTriggered &&
      this.gateUnlocked &&
      this.gateOpen &&
      this.bridgeStable
    ) {
      const nearExit =
        Math.abs(player.x - this.exitPos.x) <= 34 &&
        Math.abs(player.y - this.exitPos.y) <= 60;
      if (nearExit) {
        this.exitTriggered = true;
        if (typeof this.callbacks.onExitReached === 'function') {
          this.callbacks.onExitReached();
        }
      }
    }
  }

  /**
   * Append the stabilized opposite-polarity bridge platform when paired.
   * @param {Array} basePlatforms
   * @returns {Array}
   */
  getActivePlatforms(basePlatforms) {
    if (!this.bridgeStable) {
      return basePlatforms;
    }
    const { left, right, leftY, rightY } = this.bridgeSpan;
    const span = Math.max(1, right - left);
    const bridgePlatform = {
      id: 'polarity-bridge',
      anchorX: (left + right) * 0.5,
      anchorY: leftY,
      left,
      right,
      getSurfaceY: (worldX) => {
        const t = Math.max(0, Math.min(1, (worldX - left) / span));
        return leftY + (rightY - leftY) * t;
      },
    };
    return [...basePlatforms, bridgePlatform];
  }

  /**
   * Prevent the player from passing the closed Matching Gate.
   * @param {Player} player
   */
  enforceGateBarrier(player) {
    if (this.gateOpen || !player) {
      return;
    }
    const barrierX = this.gatePos.x - 14 - player.width * 0.5;
    if (player.x > barrierX) {
      player.x = barrierX;
      if (player.vx > 0) {
        player.vx = 0;
      }
      if (this.gateFeedbackTimer <= 0 && !this.gateUnlocked) {
        this.gateFeedbackTimer = 1.6;
        this.gateFeedbackMessage = 'LOCKED! MATCH VESSEL A & B (60%)';
        if (typeof this.callbacks.onErrorFeedback === 'function') {
          this.callbacks.onErrorFeedback('Gate locked! Match VESSEL A and VESSEL B (60%) first.');
        }
      }
    }
  }

  /**
   * Return whether the player is near any Level 1 interactive object.
   * @param {WaterSiphon} waterSiphon
   * @returns {boolean}
   */
  hasNearbyInteraction(waterSiphon) {
    return Boolean(
      (waterSiphon && waterSiphon.isPlayerNear) ||
      (this.isNearGate && !this.gateOpen) ||
      (this.isNearPolarityBlock && !this.bridgeStable)
    );
  }

  /**
   * Handle E / INTERACT against the closest nearby interactive object.
   * @param {Player} player
   * @param {WaterSiphon} waterSiphon
   * @returns {{handled: boolean, kind: string, result?: Object}}
   */
  tryInteract(player, waterSiphon) {
    const candidates = [];
    if (waterSiphon && waterSiphon.isPlayerNear) {
      candidates.push({ kind: 'siphon', dist: Math.abs(player.x - waterSiphon.x) });
    }
    if (this.isNearGate && !this.gateOpen) {
      candidates.push({ kind: 'gate', dist: Math.abs(player.x - this.gatePos.x) });
    }
    if (this.isNearPolarityBlock && !this.bridgeStable) {
      candidates.push({ kind: 'polarity', dist: Math.abs(player.x - this.block1Pos.x) });
    }

    if (candidates.length === 0) {
      return { handled: false, kind: 'none' };
    }

    candidates.sort((a, b) => a.dist - b.dist);
    const chosen = candidates[0].kind;

    if (chosen === 'siphon') {
      return { handled: true, kind: 'siphon', result: waterSiphon.tryInteract() };
    }

    if (chosen === 'gate') {
      if (!this.gateUnlocked) {
        this.gateFeedbackTimer = 1.9;
        this.gateFeedbackMessage = 'LOCKED! MATCH VESSEL A & B FIRST';
        if (typeof this.callbacks.onErrorFeedback === 'function') {
          this.callbacks.onErrorFeedback('Gate locked! Match VESSEL A and VESSEL B to 60% first.');
        }
        return { handled: true, kind: 'gate', result: { opened: false, locked: true } };
      }
      this.gateOpen = true;
      this.gateUnlockBurst = 1;
      this.gateFeedbackTimer = 2.0;
      this.gateFeedbackMessage = 'GATE OPENED!';
      if (typeof this.callbacks.onGateOpened === 'function') {
        this.callbacks.onGateOpened();
      }
      return { handled: true, kind: 'gate', result: { opened: true, locked: false } };
    }

    if (chosen === 'polarity') {
      this.leftPolarity = this.leftPolarity === '-' ? '+' : '-';
      this.bridgeStable = this.leftPolarity !== this.rightPolarity;
      if (this.bridgeStable) {
        this.bridgeLockBurst = 1;
      }
      this.polarityFeedbackTimer = 2.2;
      if (this.bridgeStable && typeof this.callbacks.onBridgeBuilt === 'function') {
        this.callbacks.onBridgeBuilt();
      }
      return {
        handled: true,
        kind: 'polarity',
        result: { stable: this.bridgeStable, leftPolarity: this.leftPolarity },
      };
    }

    return { handled: false, kind: 'none' };
  }

  /**
   * Render all Level 1 interactive objects (Gate, Winch Cable, Polarity Blocks & Bridge, Exit Portal).
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    this._renderMatchingGate(ctx);
    this._renderWinchCableHazard(ctx);
    this._renderPolarityBridgeAndBlocks(ctx);
    this._renderExitPortal(ctx);
  }

  _renderMatchingGate(ctx) {
    const { x, y } = this.gatePos;
    const barrierFactor = 1 - this.gateOpenAnim;

    ctx.save();
    ctx.translate(x, y);

    // Ornate stone & brass gate pillars
    const pillarGrad = ctx.createLinearGradient(-12, -88, 12, 0);
    pillarGrad.addColorStop(0, '#445e78');
    pillarGrad.addColorStop(1, '#203144');
    ctx.fillStyle = pillarGrad;
    ctx.fillRect(-13, -84, 7, 84);
    ctx.fillRect(6, -84, 7, 84);

    // Archway crown
    ctx.fillStyle = '#c49b5c';
    ctx.beginPath();
    ctx.roundRect(-16, -92, 32, 10, 4);
    ctx.fill();

    // Gate status rune jewel at top
    const jewelColor = this.gateOpen
      ? '#9ff8ff'
      : (this.gateUnlocked ? '#7be8ee' : '#f09464');
    ctx.fillStyle = jewelColor;
    ctx.beginPath();
    ctx.arc(0, -87, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Glowing vertical barrier field while closed
    if (barrierFactor > 0.04) {
      const h = 80 * barrierFactor;
      const pulse = 0.55 + 0.45 * Math.sin(this.elapsedTime * 5);
      const beamGrad = ctx.createLinearGradient(-5, -h, 5, 0);
      if (this.gateUnlocked) {
        beamGrad.addColorStop(0, `rgba(128, 246, 255, ${(0.55 * barrierFactor).toFixed(2)})`);
        beamGrad.addColorStop(1, `rgba(72, 198, 224, ${(0.35 * barrierFactor).toFixed(2)})`);
      } else {
        beamGrad.addColorStop(0, `rgba(255, 148, 108, ${((0.45 + pulse * 0.25) * barrierFactor).toFixed(2)})`);
        beamGrad.addColorStop(1, `rgba(218, 92, 68, ${(0.32 * barrierFactor).toFixed(2)})`);
      }
      ctx.fillStyle = beamGrad;
      ctx.fillRect(-5, -h, 10, h);

      ctx.strokeStyle = this.gateUnlocked ? 'rgba(176, 252, 255, 0.85)' : 'rgba(255, 182, 136, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -h);
      ctx.lineTo(0, 0);
      ctx.stroke();
    }

    // Subtle proximity highlight frame when player approaches closed Gate
    if (this.isNearGate && !this.gateOpen) {
      const ringPulse = 0.55 + 0.45 * Math.sin(this.elapsedTime * 4.5);
      ctx.strokeStyle = this.gateUnlocked
        ? `rgba(148, 248, 255, ${(0.4 + ringPulse * 0.4).toFixed(2)})`
        : `rgba(255, 168, 128, ${(0.35 + ringPulse * 0.35).toFixed(2)})`;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.roundRect(-20, -96, 40, 98, 6);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Expanding burst ring when Gate opens
    if (this.gateUnlockBurst > 0) {
      const p = 1 - this.gateUnlockBurst;
      ctx.strokeStyle = `rgba(164, 252, 255, ${(this.gateUnlockBurst * 0.85).toFixed(2)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -45, 22 + p * 54, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Contextual gate label & action hint
    if ((this.isNearGate && !this.gateOpen) || this.gateFeedbackTimer > 0) {
      const label = this.gateFeedbackTimer > 0
        ? this.gateFeedbackMessage
        : (this.gateUnlocked ? `${this.actionHint} to open Gate` : 'Locked · Match Vessel A & B');
      this._renderBadge(
        ctx,
        0,
        -112,
        label,
        this.gateUnlocked ? '#a8f8fd' : '#ffb89c',
        this.gateUnlocked ? 'rgba(128, 244, 250, 0.88)' : 'rgba(255, 148, 114, 0.88)'
      );
    } else if (!this.gateOpen) {
      this._renderBadge(
        ctx,
        0,
        -108,
        this.gateUnlocked ? 'GATE READY' : 'GATE · LOCKED',
        this.gateUnlocked ? '#a8f8fd' : '#f2c89c',
        this.gateUnlocked ? 'rgba(128, 244, 250, 0.72)' : 'rgba(230, 195, 135, 0.6)'
      );
    }

    ctx.restore();
  }

  _renderWinchCableHazard(ctx) {
    const { x, y } = this.winchPos;
    const isWarn = this.winchPhase === 'warning';
    const isSnap = this.winchPhase === 'snap';
    const jitter = isWarn ? Math.sin(this.elapsedTime * 42) * 2.2 : 0;

    ctx.save();
    ctx.translate(x, y);

    // Overhead winch pulley mount in sky
    ctx.fillStyle = '#4e392e';
    ctx.beginPath();
    ctx.roundRect(-10, -138, 20, 10, 3);
    ctx.fill();
    ctx.fillStyle = '#d9b06a';
    ctx.beginPath();
    ctx.arc(0, -128, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Suspended winch cable down toward step-1
    ctx.strokeStyle = isSnap
      ? 'rgba(255, 118, 92, 0.96)'
      : (isWarn ? 'rgba(255, 198, 96, 0.88)' : 'rgba(148, 214, 232, 0.42)');
    ctx.lineWidth = isSnap ? 3.2 : (isWarn ? 2.4 : 1.6);
    ctx.beginPath();
    ctx.moveTo(0, -126);
    ctx.lineTo(jitter, -62);
    if (isSnap) {
      ctx.lineTo(-8, -32);
      ctx.lineTo(6, -6);
    }
    ctx.stroke();

    // Cable weight bob
    ctx.fillStyle = isSnap ? '#ff8b70' : (isWarn ? '#ffcf7a' : '#8aaec6');
    ctx.beginPath();
    ctx.arc(jitter, -62, 5, 0, Math.PI * 2);
    ctx.fill();

    if (isWarn || isSnap) {
      // Clear hazard zone shimmer on platform during warning & snap
      const glow = ctx.createRadialGradient(0, -24, 4, 0, -24, 34);
      glow.addColorStop(0, isSnap ? 'rgba(255, 104, 82, 0.55)' : 'rgba(255, 198, 96, 0.25)');
      glow.addColorStop(1, 'rgba(255, 104, 82, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -24, 34, 0, Math.PI * 2);
      ctx.fill();

      this._renderBadge(
        ctx,
        0,
        -88,
        isSnap ? 'WINCH SNAP!' : 'CABLE TAUT!',
        isSnap ? '#ffb09e' : '#ffe2a6',
        isSnap ? 'rgba(255, 116, 92, 0.9)' : 'rgba(255, 198, 96, 0.82)'
      );
    }

    ctx.restore();
  }

  _renderPolarityBridgeAndBlocks(ctx) {
    const { left, right, leftY, rightY } = this.bridgeSpan;
    const span = right - left;

    // Sky bridge planks (shattered/floating apart until paired, solid aligned bridge when paired)
    const plankCount = 6;
    for (let i = 0; i < plankCount; i++) {
      const t = (i + 0.5) / plankCount;
      const targetX = left + span * t;
      const targetY = leftY + (rightY - leftY) * t;
      const targetAngle = Math.atan2(rightY - leftY, span);

      const brokenOffsetY = (i % 2 === 0 ? -38 : 34) + Math.sin(this.elapsedTime * 2 + i) * 5;
      const brokenAngle = (i % 2 === 0 ? -0.32 : 0.28);

      const px = targetX;
      const py = targetY + brokenOffsetY * (1 - this.bridgeAnim);
      const angle = targetAngle + brokenAngle * (1 - this.bridgeAnim);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.globalAlpha = 0.55 + this.bridgeAnim * 0.45;

      const plankGrad = ctx.createLinearGradient(0, -2, 0, 8);
      plankGrad.addColorStop(0, this.bridgeStable ? '#825d42' : '#4a3c42');
      plankGrad.addColorStop(1, '#3b2822');
      ctx.fillStyle = plankGrad;
      ctx.beginPath();
      ctx.roundRect(-16, 0, 32, 8, 2);
      ctx.fill();

      ctx.fillStyle = this.bridgeStable ? 'rgba(148, 246, 255, 0.72)' : 'rgba(255, 148, 128, 0.35)';
      ctx.fillRect(-13, 2, 26, 2);
      ctx.restore();
    }

    // Magnetic energy tether linking Block 1 and Block 2
    ctx.save();
    if (this.bridgeStable) {
      ctx.strokeStyle = 'rgba(136, 244, 255, 0.85)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(this.block1Pos.x, this.block1Pos.y - 16);
      ctx.lineTo(this.block2Pos.x, this.block2Pos.y - 16);
      ctx.stroke();

      // Traveling luminous energy pulse along paired bridge tether
      const pulseT = (this.elapsedTime * 0.9) % 1;
      const px = this.block1Pos.x + (this.block2Pos.x - this.block1Pos.x) * pulseT;
      const py = (this.block1Pos.y - 16) + ((this.block2Pos.y - 16) - (this.block1Pos.y - 16)) * pulseT;
      ctx.fillStyle = '#e0feff';
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.setLineDash([5, 6]);
      ctx.strokeStyle = 'rgba(255, 148, 118, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(this.block1Pos.x, this.block1Pos.y - 16);
      ctx.lineTo(this.block2Pos.x, this.block2Pos.y - 16);
      ctx.stroke();
    }
    ctx.restore();

    // Expanding magnetic lock burst when opposite polarities pair
    if (this.bridgeLockBurst > 0) {
      const p = 1 - this.bridgeLockBurst;
      ctx.save();
      ctx.strokeStyle = `rgba(156, 248, 255, ${(this.bridgeLockBurst * 0.88).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(this.block1Pos.x, this.block1Pos.y - 16, 18 + p * 48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle proximity highlight ring around Block 1 when player approaches
    if (this.isNearPolarityBlock && !this.bridgeStable) {
      const ringPulse = 0.55 + 0.45 * Math.sin(this.elapsedTime * 4.5);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 224, 146, ${(0.42 + ringPulse * 0.4).toFixed(2)})`;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.roundRect(this.block1Pos.x - 19, this.block1Pos.y - 35, 38, 38, 8);
      ctx.stroke();
      ctx.restore();
    }

    // Render Block 1 (interactive on step-2) and Block 2 (fixed '-' on outcrop)
    this._renderPolarityBlock(ctx, this.block1Pos.x, this.block1Pos.y, this.leftPolarity, true);
    this._renderPolarityBlock(ctx, this.block2Pos.x, this.block2Pos.y, this.rightPolarity, false);

    // Contextual prompt over Block 1
    if ((this.isNearPolarityBlock && !this.bridgeStable) || this.polarityFeedbackTimer > 0) {
      const label = this.bridgeStable
        ? 'BRIDGE ACTIVE (+ ↔ −)'
        : `${this.actionHint} · Flip − to +`;
      this._renderBadge(
        ctx,
        this.block1Pos.x + 24,
        this.block1Pos.y - 96,
        label,
        this.bridgeStable ? '#a8f8fd' : '#ffe8aa',
        this.bridgeStable ? 'rgba(128, 244, 250, 0.88)' : 'rgba(230, 195, 135, 0.9)'
      );
    } else if (!this.bridgeStable) {
      this._renderBadge(
        ctx,
        (left + right) * 0.5,
        leftY - 56,
        'REPELLED (− / −) · PAIR + & −',
        '#ffb8a6',
        'rgba(255, 132, 110, 0.78)'
      );
    }
  }

  _renderPolarityBlock(ctx, x, y, polarity, interactive) {
    const isPlus = polarity === '+';
    const pulse = 0.7 + 0.3 * Math.sin(this.elapsedTime * 3.5);

    ctx.save();
    ctx.translate(x, y - 16);

    // Glow behind polarity block
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 28 * pulse);
    glow.addColorStop(0, isPlus ? 'rgba(116, 238, 255, 0.62)' : 'rgba(255, 148, 122, 0.56)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 28 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // High-contrast block frame distinguishing Positive (+) vs Negative (-)
    ctx.fillStyle = isPlus ? '#0f5a86' : '#7a243d';
    ctx.strokeStyle = isPlus ? '#8ef6ff' : '#ff9c88';
    ctx.lineWidth = interactive ? 2.2 : 1.8;
    ctx.beginPath();
    ctx.roundRect(-14, -14, 28, 28, 5);
    ctx.fill();
    ctx.stroke();

    // Crisp '+' or '−' polarity symbol
    ctx.fillStyle = isPlus ? '#e6feff' : '#ffe6de';
    ctx.font = '800 19px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isPlus ? '+' : '−', 0, 1);

    // Clear POS / NEG micro-tag below block
    ctx.font = '700 8px system-ui, -apple-system, sans-serif';
    const tag = isPlus ? 'POS +' : 'NEG −';
    const tw = 34;
    ctx.fillStyle = 'rgba(5, 14, 28, 0.9)';
    ctx.beginPath();
    ctx.roundRect(-tw * 0.5, 16, tw, 13, 4);
    ctx.fill();
    ctx.fillStyle = isPlus ? '#8ef6ff' : '#ffb2a0';
    ctx.fillText(tag, 0, 22.5);

    ctx.restore();
  }

  _renderExitPortal(ctx) {
    const { x, y } = this.exitPos;
    const ready = this.gateOpen && this.bridgeStable;
    const pulse = 0.65 + 0.35 * Math.sin(this.elapsedTime * 3);

    ctx.save();
    ctx.translate(x, y);

    // Radiant exit portal glow
    const portalGlow = ctx.createRadialGradient(0, -34, 6, 0, -34, ready ? 52 * pulse : 30);
    portalGlow.addColorStop(0, ready ? 'rgba(164, 252, 255, 0.75)' : 'rgba(130, 180, 210, 0.25)');
    portalGlow.addColorStop(1, 'rgba(100, 220, 240, 0)');
    ctx.fillStyle = portalGlow;
    ctx.beginPath();
    ctx.arc(0, -34, ready ? 52 * pulse : 30, 0, Math.PI * 2);
    ctx.fill();

    // Brass & stone exit archway
    ctx.fillStyle = '#25394f';
    ctx.fillRect(-20, -56, 7, 56);
    ctx.fillRect(13, -56, 7, 56);
    ctx.beginPath();
    ctx.arc(0, -56, 20, Math.PI, 0);
    ctx.fill();

    // Portal vortex interior
    const vortexGrad = ctx.createLinearGradient(0, -64, 0, 0);
    if (ready) {
      vortexGrad.addColorStop(0, 'rgba(246, 226, 158, 0.88)');
      vortexGrad.addColorStop(0.5, 'rgba(128, 246, 255, 0.82)');
      vortexGrad.addColorStop(1, 'rgba(34, 134, 174, 0.78)');
    } else {
      vortexGrad.addColorStop(0, 'rgba(42, 68, 94, 0.6)');
      vortexGrad.addColorStop(1, 'rgba(20, 38, 56, 0.7)');
    }
    ctx.fillStyle = vortexGrad;
    ctx.beginPath();
    ctx.arc(0, -52, 13, Math.PI, 0);
    ctx.lineTo(13, 0);
    ctx.lineTo(-13, 0);
    ctx.closePath();
    ctx.fill();

    // Swirling vortex rings inside active Exit Portal
    if (ready) {
      const ringY = -28 + Math.sin(this.elapsedTime * 3.5) * 6;
      ctx.strokeStyle = 'rgba(255, 244, 196, 0.72)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, ringY, 9, 3.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    this._renderBadge(
      ctx,
      0,
      -88,
      ready ? 'EXIT · STEP IN!' : 'EXIT',
      ready ? '#ffe8aa' : '#dbeefa',
      ready ? 'rgba(240, 206, 134, 0.94)' : 'rgba(148, 214, 238, 0.65)'
    );

    ctx.restore();
  }

  _renderBadge(ctx, x, y, text, textColor, borderColor) {
    ctx.save();
    ctx.font = '700 11px system-ui, -apple-system, sans-serif';
    const w = ctx.measureText(text).width + 22;
    const h = 23;
    ctx.fillStyle = 'rgba(5, 14, 28, 0.94)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, y - h * 0.5, w, h, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }
}
