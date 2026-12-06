'use strict';

/**
 * HARPOON CLEPSYDRA
 * Level 3 – The Sky-Whale Heart Gameplay Engine:
 * Combines Clepsydra water-timing across supply & suspended vessels (Ω-1, α, β, γ),
 * two opposite-polarity bridges (+ ↔ −), three moving & snapping overhead winch hazards,
 * dual gated chambers (GATE I & GATE II), and final Sky-Whale Heart activation.
 */
class LevelThree {
  /**
   * @param {Object} [callbacks]
   */
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.actionHint = 'Press E';
    this.matchTolerance = 0.06; // +-6% target window
    this.reset();
  }

  /**
   * Reset all Level 3 vessels, siphons, polarity bridges, gates, winches, and Heart state.
   */
  reset() {
    this.elapsedTime = 0;

    // 4 Vessels: Ω-1 supply + suspended α (70%), β (50%), and lower γ (60%)
    this.vessels = {
      omega: this._makeVessel('Ω-1', 'SUPPLY', 0, null, 0),
      alpha: this._makeVessel('α', '70%', 0, 0.7, 0),
      beta: this._makeVessel('β', '50%', 0, 0.5, 0),
      gamma: this._makeVessel('γ', '60%', 0, 0.6, 0),
    };

    // 4 Siphons
    this.siphons = {
      s1: this._makeSiphon('s1', 'SIPHON 1', 'HEART -> Ω-1', 'source', 'omega'),
      s2: this._makeSiphon('s2', 'SIPHON 2', 'Ω-1 -> α', 'omega', 'alpha'),
      s3: this._makeSiphon('s3', 'SIPHON 3', 'MANIFOLD -> β', 'source', 'beta'),
      s4: this._makeSiphon('s4', 'SIPHON 4', 'SPRING -> γ', 'source', 'gamma'),
    };

    // Gates & Sanctum seal
    this.gate1Unlocked = false;
    this.gate1Open = false;
    this.gate1Anim = 0;
    this.gate1Burst = 0;
    this.gate1FeedbackTimer = 0;
    this.isNearGate1 = false;

    this.gate2Unlocked = false;
    this.gate2Open = false;
    this.gate2Anim = 0;
    this.gate2Burst = 0;
    this.gate2FeedbackTimer = 0;
    this.isNearGate2 = false;

    // Polarity Bridge 1 (Dock -> Valve Deck: Socket facing Anchor −, requires +)
    // Polarity Bridge 2 (Approach -> Sanctum: Socket facing Anchor +, requires −)
    this.carriedBlock = null; // null | { stage: 1 | 2, kind: 'pos' | 'neg' }
    this.socket1Block = null; // null | 'pos' | 'neg'
    this.socket2Block = null; // null | 'pos' | 'neg'
    this.bridge1Stable = false;
    this.bridge1Anim = 0;
    this.bridge1Burst = 0;
    this.bridge1RepelTimer = 0;
    this.bridge1FeedbackTimer = 0;

    this.bridge2Stable = false;
    this.bridge2Anim = 0;
    this.bridge2Burst = 0;
    this.bridge2RepelTimer = 0;
    this.polarityFeedbackTimer = 0;
    this.nearPolarityTarget = null; // null | { stage: 1|2, id: 'posBlock'|'negBlock'|'socket' }

    // Final Sky-Whale Heart activation
    this.isNearHeart = false;
    this.heartActivated = false;
    this.heartBurst = 0;
    this.heartFeedbackTimer = 0;

    // Three timed overhead winch hazards along upper loft, core crucible, and polarity approach
    this.winches = [
      this._makeWinch('w1', 710, 52, 195, 365, 4.1, 2.6, 3.6, 0.3, 1.05),
      this._makeWinch('w2', 758, 38, 392, 520, 4.3, 2.7, 3.75, 1.7, 1.15),
      this._makeWinch('w3', 982, 34, 290, 460, 4.0, 2.5, 3.5, 2.6, 1.2),
    ];
    this.winchHitCooldown = 0;

    this.droplets = [];
    this.dropletEmitTimers = { s1: 0, s2: 0, s3: 0, s4: 0 };
    this.magicParticles = [];

    // Dynamic world coordinates synced each frame from LevelThreeEnvironment platforms
    this.pos = {
      b1Neg: { x: 110, y: 540 },
      b1Pos: { x: 150, y: 540 },
      b1Socket: { x: 204, y: 540 },
      b1Anchor: { x: 279, y: 495 },
      omega: { x: 325, y: 495 },
      s1: { x: 388, y: 495 },
      s2: { x: 448, y: 430 },
      gate1: { x: 516, y: 430 },
      alpha: { x: 673, y: 353 },
      s3: { x: 710, y: 365 },
      beta: { x: 753, y: 353 },
      gamma: { x: 725, y: 520 },
      s4: { x: 779, y: 520 },
      gate2: { x: 839, y: 520 },
      b2Pos: { x: 937, y: 460 },
      b2Neg: { x: 977, y: 460 },
      b2Socket: { x: 1027, y: 460 },
      b2Anchor: { x: 1104, y: 398 },
      heart: { x: 1188, y: 398 },
    };
    this.bridge1Span = { left: 206, right: 277, leftY: 540, rightY: 495 };
    this.bridge2Span = { left: 1029, right: 1102, leftY: 460, rightY: 398 };
  }

  _makeVessel(id, subtitle, initialLevel, targetMatch, resetLevel) {
    return {
      id,
      subtitle,
      fillLevel: initialLevel,
      targetFillLevel: initialLevel,
      targetMatch,
      resetLevel,
      matched: false,
      overshot: false,
      burstTimer: 0,
      statusTimer: 0,
      statusText: '',
    };
  }

  _makeSiphon(id, label, flowLabel, fromKey, toKey) {
    return {
      id,
      label,
      flowLabel,
      fromKey,
      toKey,
      active: false,
      flowIntensity: 0,
      leverBlend: 0,
      gearAngle: 0,
      isPlayerNear: false,
      pulseTimer: 0,
    };
  }

  _makeWinch(id, centerX, range, railY, groundY, cycle, calmEnd, warnEnd, initialTimer, sweepSpeed) {
    return {
      id,
      centerX,
      range,
      railY,
      groundY,
      cycle,
      calmEnd,
      warnEnd,
      timer: initialTimer,
      sweepSpeed,
      sweepPhase: initialTimer * sweepSpeed,
      x: centerX + Math.sin(initialTimer * sweepSpeed) * range,
      phase: 'calm',
      gearAngle: 0,
      snapBurst: 0,
    };
  }

  /**
   * Return integer percentage [0..100] for a vessel key ('omega'|'alpha'|'beta'|'gamma').
   */
  getVesselPercent(key) {
    const v = this.vessels[key];
    if (!v) return 0;
    return Math.round(Math.max(0, Math.min(1, v.fillLevel)) * 100);
  }

  /**
   * Check whether all puzzle objectives prior to Heart activation are complete.
   */
  isHeartUnlocked() {
    return (
      this.bridge1Stable &&
      this.vessels.alpha.matched &&
      this.vessels.beta.matched &&
      this.vessels.gamma.matched &&
      this.gate1Open &&
      this.gate2Open &&
      this.bridge2Stable
    );
  }

  /**
   * Compute step completion (1..5), next interactive highlight, and focus vessel for HUD.
   */
  getProgressState() {
    const step1Done = this.bridge1Stable && this.vessels.omega.targetFillLevel >= 0.45;
    const step2Done = this.vessels.alpha.matched && this.gate1Open;
    const step3Done = this.vessels.beta.matched && this.vessels.gamma.matched && this.gate2Open;
    const step4Done = this.bridge2Stable;
    const step5Done = this.heartActivated;

    let highlightId = 'b1Pos';
    let focusVessel = 'omega';

    if (!this.bridge1Stable) {
      const carryingPos = this.carriedBlock && this.carriedBlock.stage === 1 && this.carriedBlock.kind === 'pos';
      highlightId = carryingPos ? 'b1Socket' : 'b1Pos';
      focusVessel = 'omega';
    } else if (!step1Done && !this.vessels.alpha.matched && !this.siphons.s2.active) {
      highlightId = 's1';
      focusVessel = 'omega';
    } else if (!this.vessels.alpha.matched) {
      if (this.vessels.omega.targetFillLevel < 0.15 && !this.siphons.s2.active) {
        highlightId = 's1';
        focusVessel = 'omega';
      } else {
        highlightId = 's2';
        focusVessel = 'alpha';
      }
    } else if (!this.gate1Open) {
      highlightId = 'gate1';
      focusVessel = 'alpha';
    } else if (!this.vessels.beta.matched) {
      highlightId = 's3';
      focusVessel = 'beta';
    } else if (!this.vessels.gamma.matched) {
      highlightId = 's4';
      focusVessel = 'gamma';
    } else if (!this.gate2Open) {
      highlightId = 'gate2';
      focusVessel = 'gamma';
    } else if (!this.bridge2Stable) {
      const carryingNeg = this.carriedBlock && this.carriedBlock.stage === 2 && this.carriedBlock.kind === 'neg';
      highlightId = carryingNeg ? 'b2Socket' : 'b2Neg';
      focusVessel = 'gamma';
    } else {
      highlightId = 'heart';
      focusVessel = 'gamma';
    }

    let anyActiveSiphon = null;
    for (const key of ['s1', 's2', 's3', 's4']) {
      if (this.siphons[key].active) {
        anyActiveSiphon = this.siphons[key];
        break;
      }
    }

    return {
      completed: [step1Done, step2Done, step3Done, step4Done, step5Done],
      highlightId,
      focusVessel,
      anyActiveSiphon,
      heartReady: this.isHeartUnlocked(),
    };
  }

  /**
   * Sync world positions from Level 3 platforms, update siphons, winches, particles, and proximity checks.
   */
  update(dt, l3Platforms, player) {
    this.elapsedTime += dt;
    this._syncPositions(l3Platforms);

    const animEase = 1 - Math.exp(-dt * 9);
    this.gate1Anim += ((this.gate1Open ? 1 : 0) - this.gate1Anim) * animEase;
    this.gate2Anim += ((this.gate2Open ? 1 : 0) - this.gate2Anim) * animEase;
    this.bridge1Anim += ((this.bridge1Stable ? 1 : 0) - this.bridge1Anim) * animEase;
    this.bridge2Anim += ((this.bridge2Stable ? 1 : 0) - this.bridge2Anim) * animEase;

    for (const timerKey of [
      'gate1FeedbackTimer',
      'gate2FeedbackTimer',
      'bridge1FeedbackTimer',
      'polarityFeedbackTimer',
      'heartFeedbackTimer',
    ]) {
      if (this[timerKey] > 0) this[timerKey] = Math.max(0, this[timerKey] - dt);
    }
    for (const decayKey of ['gate1Burst', 'gate2Burst', 'bridge1Burst', 'bridge2Burst', 'heartBurst']) {
      if (this[decayKey] > 0) this[decayKey] = Math.max(0, this[decayKey] - dt * 1.3);
    }
    if (this.bridge1RepelTimer > 0) this.bridge1RepelTimer = Math.max(0, this.bridge1RepelTimer - dt);
    if (this.bridge2RepelTimer > 0) this.bridge2RepelTimer = Math.max(0, this.bridge2RepelTimer - dt);

    // Update proximity flags
    if (player) {
      for (const key of ['s1', 's2', 's3', 's4']) {
        const p = this.pos[key];
        this.siphons[key].isPlayerNear =
          Math.abs(player.x - p.x) <= 38 && Math.abs(player.y - p.y) <= 72;
      }
      this.isNearGate1 =
        Math.abs(player.x - this.pos.gate1.x) <= 64 && Math.abs(player.y - this.pos.gate1.y) <= 74;
      this.isNearGate2 =
        Math.abs(player.x - this.pos.gate2.x) <= 64 && Math.abs(player.y - this.pos.gate2.y) <= 74;
      this.nearPolarityTarget = this._findNearestPolarityTarget(player);
      this.isNearHeart =
        !this.heartActivated &&
        Math.abs(player.x - this.pos.heart.x) <= 58 &&
        Math.abs(player.y - this.pos.heart.y) <= 76;
    }

    this._updateSiphonFlows(dt);
    this._updateVesselsVisual(dt);
    this._updateParticles(dt);
    this._updateWinches(dt, player);
  }

  _syncPositions(l3Platforms) {
    if (!l3Platforms || l3Platforms.length < 7) return;
    const [p0, p1, p2, p3, p4, p5, p6] = l3Platforms;

    this.pos.b1Neg = { x: p0.left + 92, y: p0.anchorY };
    this.pos.b1Pos = { x: p0.left + 132, y: p0.anchorY };
    this.pos.b1Socket = { x: p0.left + 186, y: p0.anchorY };
    this.pos.b1Anchor = { x: p1.left + 14, y: p1.anchorY };
    this.bridge1Span = {
      left: this.pos.b1Socket.x + 2,
      right: this.pos.b1Anchor.x - 2,
      leftY: p0.anchorY,
      rightY: p1.anchorY,
    };

    this.pos.omega = { x: p1.anchorX - 30, y: p1.anchorY };
    this.pos.s1 = { x: p1.anchorX + 34, y: p1.anchorY };

    this.pos.s2 = { x: p2.left + 32, y: p2.anchorY };
    this.pos.gate1 = { x: p2.left + 114, y: p2.anchorY };

    this.pos.alpha = { x: p3.left + 58, y: p3.anchorY - 12 };
    this.pos.s3 = { x: p3.anchorX, y: p3.anchorY };
    this.pos.beta = { x: p3.right - 52, y: p3.anchorY - 12 };

    this.pos.gamma = { x: p4.left + 36, y: p4.anchorY };
    this.pos.s4 = { x: p4.left + 80, y: p4.anchorY };
    this.pos.gate2 = { x: p4.left + 158, y: p4.anchorY };

    this.pos.b2Pos = { x: p5.left + 22, y: p5.anchorY };
    this.pos.b2Neg = { x: p5.left + 62, y: p5.anchorY };
    this.pos.b2Socket = { x: p5.left + 112, y: p5.anchorY };
    this.pos.b2Anchor = { x: p6.left + 14, y: p6.anchorY };
    this.bridge2Span = {
      left: this.pos.b2Socket.x + 2,
      right: this.pos.b2Anchor.x - 2,
      leftY: p5.anchorY,
      rightY: p6.anchorY,
    };

    this.pos.heart = { x: p6.left + 98, y: p6.anchorY };

    // Sync winch centers & ground heights dynamically with subtle platform hover
    this.winches[0].centerX = p3.anchorX;
    this.winches[0].groundY = p3.anchorY;
    this.winches[0].railY = p3.anchorY - 170;

    this.winches[1].centerX = p4.left + 74;
    this.winches[1].groundY = p4.anchorY;
    this.winches[1].railY = p4.anchorY - 126;

    this.winches[2].centerX = p5.anchorX;
    this.winches[2].groundY = p5.anchorY;
    this.winches[2].railY = p5.anchorY - 170;
  }

  /**
   * Return base platforms plus any stabilized Level 3 polarity bridges.
   */
  getActivePlatforms(l3Platforms) {
    const active = [...l3Platforms];
    if (this.bridge1Stable) {
      active.push(
        this._makeBridgePlatform('l3-bridge-1', this.bridge1Span)
      );
    }
    if (this.bridge2Stable) {
      active.push(
        this._makeBridgePlatform('l3-bridge-2', this.bridge2Span)
      );
    }
    return active;
  }

  _makeBridgePlatform(id, span) {
    return {
      id,
      anchorX: (span.left + span.right) * 0.5,
      anchorY: (span.leftY + span.rightY) * 0.5,
      left: span.left,
      right: span.right,
      getSurfaceY: (playerX) => {
        const width = Math.max(1, span.right - span.left);
        const t = Math.max(0, Math.min(1, (playerX - span.left) / width));
        return span.leftY + (span.rightY - span.leftY) * t;
      },
    };
  }

  /**
   * Prevent skipping unfinished Bridge 1, closed Gate I, closed Gate II, or Sanctum before Heart Bridge.
   */
  enforceGateBarriers(player) {
    if (!player) return;

    if (!this.bridge1Stable) {
      const gx = this.pos.b1Socket.x + 14;
      const gy = this.pos.b1Socket.y;
      const barrierX = gx - player.width * 0.5;
      if (player.y > gy - 155 && player.y < gy + 65 && player.x > barrierX && player.x < gx + 48) {
        player.x = barrierX;
        if (player.vx > 0) player.vx = 0;
        if (this.bridge1FeedbackTimer <= 0) {
          this.bridge1FeedbackTimer = 1.6;
          this._emitError('Bridge 1 unpowered! Pair POS (+) in the Dock Socket facing NEG (−).');
        }
      }
    }

    if (!this.gate1Open) {
      const gx = this.pos.gate1.x;
      const gy = this.pos.gate1.y;
      const barrierX = gx - 14 - player.width * 0.5;
      if (player.y > gy - 165 && player.y < gy + 65 && player.x > barrierX && player.x < gx + 40) {
        player.x = barrierX;
        if (player.vx > 0) player.vx = 0;
        if (this.gate1FeedbackTimer <= 0 && !this.gate1Unlocked) {
          this.gate1FeedbackTimer = 1.6;
          this._emitError(
            `GATE I locked! Match VESSEL α to 70% first (currently ${this.getVesselPercent('alpha')}%).`
          );
        }
      }
    }

    if (!this.gate2Open) {
      const gx = this.pos.gate2.x;
      const gy = this.pos.gate2.y;
      const barrierX = gx - 14 - player.width * 0.5;
      if (player.y > gy - 175 && player.y < gy + 65 && player.x > barrierX && player.x < gx + 40) {
        player.x = barrierX;
        if (player.vx > 0) player.vx = 0;
        if (this.gate2FeedbackTimer <= 0 && !this.gate2Unlocked) {
          this.gate2FeedbackTimer = 1.6;
          const bPct = this.getVesselPercent('beta');
          const gPct = this.getVesselPercent('gamma');
          this._emitError(
            `GATE II locked! Match VESSEL β (${bPct}% / 50%) & VESSEL γ (${gPct}% / 60%) first.`
          );
        }
      }
    }

    if (!this.isHeartUnlocked()) {
      const gx = this.pos.b2Anchor.x - 8;
      const gy = this.pos.b2Anchor.y;
      const barrierX = gx - player.width * 0.5;
      if (player.y > gy - 165 && player.y < gy + 85 && player.x > barrierX && player.x < gx + 65) {
        player.x = barrierX;
        if (player.vx > 0) player.vx = 0;
        if (this.heartFeedbackTimer <= 0) {
          this.heartFeedbackTimer = 1.6;
          this._emitError('Sanctum sealed! Connect NEG (−) to CORE SOCKET to form the Heart Bridge.');
        }
      }
    }
  }

  _findNearestPolarityTarget(player) {
    if (!player) return null;

    // Stage 1: Dock Polarity Bridge (+ -> Anchor −)
    if (!this.bridge1Stable && Math.abs(player.y - this.pos.b1Socket.y) <= 74) {
      const candidates = [];
      const posHolding = this.carriedBlock && this.carriedBlock.stage === 1 && this.carriedBlock.kind === 'pos';
      const negHolding = this.carriedBlock && this.carriedBlock.stage === 1 && this.carriedBlock.kind === 'neg';

      candidates.push({ stage: 1, id: 'negBlock', dist: Math.abs(player.x - this.pos.b1Neg.x) + (negHolding ? 16 : 0) });
      candidates.push({ stage: 1, id: 'posBlock', dist: Math.abs(player.x - this.pos.b1Pos.x) + (posHolding ? 16 : 0) });
      if (posHolding || negHolding || this.socket1Block !== null) {
        const sd = Math.abs(player.x - this.pos.b1Socket.x);
        candidates.push({ stage: 1, id: 'socket', dist: sd - 4 });
      }
      const best = candidates.filter((c) => c.dist <= 26).sort((a, b) => a.dist - b.dist)[0];
      if (best) return { stage: best.stage, id: best.id };
    }

    // Stage 2: Sanctum Polarity Bridge (− -> Anchor +)
    if (this.gate2Open && !this.bridge2Stable && Math.abs(player.y - this.pos.b2Socket.y) <= 74) {
      const candidates = [];
      const posHolding = this.carriedBlock && this.carriedBlock.stage === 2 && this.carriedBlock.kind === 'pos';
      const negHolding = this.carriedBlock && this.carriedBlock.stage === 2 && this.carriedBlock.kind === 'neg';

      candidates.push({ stage: 2, id: 'posBlock', dist: Math.abs(player.x - this.pos.b2Pos.x) + (posHolding ? 16 : 0) });
      candidates.push({ stage: 2, id: 'negBlock', dist: Math.abs(player.x - this.pos.b2Neg.x) + (negHolding ? 16 : 0) });
      if (posHolding || negHolding || this.socket2Block !== null) {
        const sd = Math.abs(player.x - this.pos.b2Socket.x);
        candidates.push({ stage: 2, id: 'socket', dist: sd - 4 });
      }
      const best = candidates.filter((c) => c.dist <= 26).sort((a, b) => a.dist - b.dist)[0];
      if (best) return { stage: best.stage, id: best.id };
    }

    return null;
  }

  /**
   * Whether the player is within interaction range of any siphon, closed gate, polarity object, or unlocked Heart.
   */
  hasNearbyInteraction() {
    for (const key of ['s1', 's2', 's3', 's4']) {
      if (this.siphons[key].isPlayerNear) return true;
    }
    if (this.isNearGate1 && !this.gate1Open) return true;
    if (this.isNearGate2 && !this.gate2Open) return true;
    if (this.nearPolarityTarget !== null) return true;
    if (this.isNearHeart && this.isHeartUnlocked() && !this.heartActivated) return true;
    return false;
  }

  /**
   * Trigger interaction with the closest nearby interactive object in Level 3.
   */
  tryInteract(player) {
    if (!player) return { handled: false, kind: 'none' };

    const candidates = [];
    for (const key of ['s1', 's2', 's3', 's4']) {
      if (this.siphons[key].isPlayerNear) {
        const s = this.siphons[key];
        const dest = this.vessels[s.toKey];
        const donePenalty = dest && dest.matched && !dest.overshot ? 60 : 0;
        candidates.push({
          kind: 'siphon',
          key,
          dist: Math.abs(player.x - this.pos[key].x) + donePenalty,
        });
      }
    }
    if (this.isNearGate1 && !this.gate1Open) {
      const bonus = this.gate1Unlocked || player.x >= this.pos.gate1.x - 48 ? 28 : 0;
      candidates.push({ kind: 'gate1', dist: Math.abs(player.x - this.pos.gate1.x) - bonus });
    }
    if (this.isNearGate2 && !this.gate2Open) {
      const bonus = this.gate2Unlocked || player.x >= this.pos.gate2.x - 48 ? 28 : 0;
      candidates.push({ kind: 'gate2', dist: Math.abs(player.x - this.pos.gate2.x) - bonus });
    }
    if (this.nearPolarityTarget) {
      const targetPos = this._getPolarityWorldPos(this.nearPolarityTarget);
      candidates.push({
        kind: 'polarity',
        target: this.nearPolarityTarget,
        dist: Math.abs(player.x - targetPos.x) - 4,
      });
    }
    if (this.isNearHeart && !this.heartActivated) {
      candidates.push({ kind: 'heart', dist: Math.abs(player.x - this.pos.heart.x) - 6 });
    }

    if (candidates.length === 0) return { handled: false, kind: 'none' };
    candidates.sort((a, b) => a.dist - b.dist);
    const chosen = candidates[0];

    if (chosen.kind === 'heart') {
      return this._handleHeartInteract();
    }
    if (chosen.kind === 'polarity') {
      return this._handlePolarityInteract(chosen.target);
    }
    if (chosen.kind === 'gate1') {
      if (!this.gate1Unlocked) {
        this.gate1FeedbackTimer = 1.8;
        const aPct = this.getVesselPercent('alpha');
        this._emitError(
          `GATE I locked! VESSEL α is at ${aPct}% — match it to 70% at SIPHON 2 first.`
        );
        return { handled: true, kind: 'gate1', opened: false };
      }
      this.gate1Open = true;
      this.gate1Burst = 1;
      this._spawnMagicBurst(this.pos.gate1.x, this.pos.gate1.y - 42, '#7df8be', 18);
      if (typeof this.callbacks.onGateOpened === 'function') {
        this.callbacks.onGateOpened(1);
      }
      return { handled: true, kind: 'gate1', opened: true };
    }
    if (chosen.kind === 'gate2') {
      if (!this.gate2Unlocked) {
        this.gate2FeedbackTimer = 1.8;
        const bPct = this.getVesselPercent('beta');
        const gPct = this.getVesselPercent('gamma');
        const missingParts = [];
        if (!this.vessels.beta.matched) missingParts.push(`VESSEL β: ${bPct}% / 50%`);
        if (!this.vessels.gamma.matched) missingParts.push(`VESSEL γ: ${gPct}% / 60%`);
        this._emitError(`GATE II locked! Still needed: ${missingParts.join(' & ')}.`);
        return { handled: true, kind: 'gate2', opened: false };
      }
      this.gate2Open = true;
      this.gate2Burst = 1;
      this._spawnMagicBurst(this.pos.gate2.x, this.pos.gate2.y - 42, '#7df8be', 18);
      if (typeof this.callbacks.onGateOpened === 'function') {
        this.callbacks.onGateOpened(2);
      }
      return { handled: true, kind: 'gate2', opened: true };
    }

    return this._toggleSiphon(chosen.key);
  }

  _getPolarityWorldPos(target) {
    if (target.stage === 1) {
      if (target.id === 'negBlock') return this.pos.b1Neg;
      if (target.id === 'posBlock') return this.pos.b1Pos;
      return this.pos.b1Socket;
    }
    if (target.id === 'posBlock') return this.pos.b2Pos;
    if (target.id === 'negBlock') return this.pos.b2Neg;
    return this.pos.b2Socket;
  }

  _handleHeartInteract() {
    if (!this.isHeartUnlocked()) {
      this._emitError('Sky-Whale Heart sealed! Complete all water gauges, gates, and bridges first.');
      return { handled: true, kind: 'heart', activated: false };
    }
    this.heartActivated = true;
    this.heartBurst = 1;
    this._spawnMagicBurst(this.pos.heart.x, this.pos.heart.y - 78, '#ffd48c', 26);
    if (typeof this.callbacks.onHeartActivated === 'function') {
      this.callbacks.onHeartActivated();
    }
    return { handled: true, kind: 'heart', activated: true };
  }

  _handlePolarityInteract(target) {
    const { stage, id } = target;
    const neededKind = stage === 1 ? 'pos' : 'neg';
    const anchorSymbol = stage === 1 ? '−' : '+';
    const socketPos = stage === 1 ? this.pos.b1Socket : this.pos.b2Socket;

    if (id === 'posBlock' || id === 'negBlock') {
      const pickedKind = id === 'posBlock' ? 'pos' : 'neg';
      if (this.carriedBlock && this.carriedBlock.stage === stage && this.carriedBlock.kind === pickedKind) {
        this.carriedBlock = null;
        this._emitFeedback(`Returned ${pickedKind === 'pos' ? 'POS (+)' : 'NEG (−)'} block to its cradle.`);
        return { handled: true, kind: 'polarity' };
      }
      this.carriedBlock = { stage, kind: pickedKind };
      if (stage === 1) this.socket1Block = null;
      else this.socket2Block = null;

      if (pickedKind === neededKind) {
        this._emitFeedback(
          `Picked up ${pickedKind === 'pos' ? 'POS (+)' : 'NEG (−)'}! Place it in the Socket facing ${anchorSymbol}.`
        );
      } else {
        this._emitFeedback(
          `Picked up ${pickedKind === 'pos' ? 'POS (+)' : 'NEG (−)'} — note: like poles repel (${pickedKind === 'pos' ? '+ ↔ +' : '− ↔ −'})!`
        );
      }
      return { handled: true, kind: 'polarity' };
    }

    // Placing into socket
    if (id === 'socket' && this.carriedBlock && this.carriedBlock.stage === stage) {
      const placed = this.carriedBlock.kind;
      this.carriedBlock = null;

      if (placed === neededKind) {
        if (stage === 1) {
          this.socket1Block = placed;
          this.bridge1Stable = true;
          this.bridge1Burst = 1;
          this._spawnMagicBurst(socketPos.x, socketPos.y - 16, '#88f4ff', 18);
        } else {
          this.socket2Block = placed;
          this.bridge2Stable = true;
          this.bridge2Burst = 1;
          this._spawnMagicBurst(socketPos.x, socketPos.y - 16, '#ffd28e', 20);
        }
        if (typeof this.callbacks.onBridgeBuilt === 'function') {
          this.callbacks.onBridgeBuilt(stage);
        }
        return { handled: true, kind: 'polarity', stable: true };
      }

      // Like-polarity repulsion feedback
      if (stage === 1) {
        this.bridge1RepelTimer = 1.05;
        this.bridge1FeedbackTimer = 2.0;
      } else {
        this.bridge2RepelTimer = 1.05;
        this.polarityFeedbackTimer = 2.0;
      }
      this._spawnMagicBurst(socketPos.x, socketPos.y - 18, '#ff8e72', 14);
      const errText =
        stage === 1
          ? '− ↔ − REPELLED! Place POS (+) in the Dock Socket to pair with NEG (−).'
          : '+ ↔ + REPELLED! Place NEG (−) in the Core Socket to pair with POS (+).';
      this._emitError(errText);
      return { handled: true, kind: 'polarity', repelled: true };
    }

    return { handled: false, kind: 'polarity' };
  }

  _toggleSiphon(key) {
    const s = this.siphons[key];
    const dest = this.vessels[s.toKey];

    // Recover cleanly if destination overshot its target band
    if (dest.overshot) {
      s.active = false;
      dest.targetFillLevel = dest.resetLevel;
      dest.overshot = false;
      dest.matched = false;
      dest.statusTimer = 1.4;
      dest.statusText = 'DRAINED';
      this._emitFeedback(`Drained VESSEL ${dest.id} back to 0%. Start ${s.label} again!`);
      return { handled: true, kind: 'siphon', key, toggled: true, active: false };
    }

    if (dest.matched) {
      s.active = false;
      this._emitFeedback(`VESSEL ${dest.id} is already matched at ${dest.subtitle}!`);
      return { handled: true, kind: 'siphon', key, toggled: false, active: false };
    }

    if (s.fromKey === 'omega' && !s.active && this.vessels.omega.targetFillLevel < 0.25) {
      this._emitError('VESSEL Ω-1 too low! Activate SIPHON 1 on the Valve Deck below to refill.');
      return { handled: true, kind: 'siphon', key, toggled: false, active: false };
    }

    if (s.active) {
      s.active = false;
      if (dest.targetMatch !== null) {
        if (Math.abs(dest.targetFillLevel - dest.targetMatch) <= this.matchTolerance) {
          this._lockVesselMatch(dest);
        } else if (dest.targetFillLevel < dest.targetMatch - this.matchTolerance) {
          this._emitFeedback(
            `Paused ${s.label} at ${Math.round(dest.targetFillLevel * 100)}% (target ${dest.subtitle}).`
          );
        }
      }
      return { handled: true, kind: 'siphon', key, toggled: true, active: false };
    }

    // Activate selected siphon; turn off others cleanly
    for (const other of ['s1', 's2', 's3', 's4']) {
      this.siphons[other].active = other === key;
    }
    this._emitFeedback(
      s.toKey === 'omega'
        ? 'SIPHON 1 flowing! Fill VESSEL Ω-1, then head up to SIPHON 2.'
        : `${s.label} active! Press ${this.actionHint} inside the ${dest.subtitle} target zone!`
    );
    return { handled: true, kind: 'siphon', key, toggled: true, active: true };
  }

  _lockVesselMatch(vessel) {
    vessel.targetFillLevel = vessel.targetMatch;
    vessel.matched = true;
    vessel.overshot = false;
    vessel.burstTimer = 1;
    vessel.statusTimer = 2.0;
    vessel.statusText = 'MATCHED!';

    if (vessel.id === 'α') {
      this.gate1Unlocked = true;
    }
    if (this.vessels.beta.matched && this.vessels.gamma.matched) {
      this.gate2Unlocked = true;
    }

    const vPos = this.pos[vessel.id === 'α' ? 'alpha' : vessel.id === 'β' ? 'beta' : 'gamma'];
    this._spawnMagicBurst(vPos.x, vPos.y - 38, '#7af5b8', 18);
    if (typeof this.callbacks.onVesselMatched === 'function') {
      this.callbacks.onVesselMatched(vessel.id, Math.round(vessel.targetMatch * 100));
    }
  }

  _updateSiphonFlows(dt) {
    for (const key of ['s1', 's2', 's3', 's4']) {
      const s = this.siphons[key];
      const flowEase = 1 - Math.exp(-dt * 10);
      s.flowIntensity += ((s.active ? 1 : 0) - s.flowIntensity) * flowEase;
      s.leverBlend += ((s.active ? 1 : 0) - s.leverBlend) * (1 - Math.exp(-dt * 11));
      if (s.active) {
        s.gearAngle += dt * 4.2;
        s.pulseTimer += dt;
      }

      if (!s.active || dt <= 0) continue;

      const dest = this.vessels[s.toKey];
      const rate = key === 's1' ? 0.28 : (key === 's2' ? 0.17 : (key === 's3' ? 0.17 : 0.19));
      const delta = rate * dt;

      if (s.fromKey === 'omega') {
        if (this.vessels.omega.targetFillLevel <= 0.01) {
          s.active = false;
          this._emitError('VESSEL Ω-1 emptied! Refill at SIPHON 1 below.');
          continue;
        }
        const actual = Math.min(delta, this.vessels.omega.targetFillLevel);
        this.vessels.omega.targetFillLevel = Math.max(0, this.vessels.omega.targetFillLevel - actual);
        dest.targetFillLevel = Math.min(1, dest.targetFillLevel + actual);
      } else {
        dest.targetFillLevel = Math.min(1, dest.targetFillLevel + delta);
      }

      this.dropletEmitTimers[key] += dt;
      if (this.dropletEmitTimers[key] >= 0.085) {
        this.dropletEmitTimers[key] = 0;
        const p = this.pos[key];
        this.droplets.push({
          x: p.x - 10 + (Math.random() - 0.5) * 6,
          y: p.y - 30,
          vx: (Math.random() - 0.5) * 18,
          vy: -24 - Math.random() * 14,
          life: 0,
          maxLife: 0.42,
        });
        if (typeof this.callbacks.onTransferTick === 'function') {
          this.callbacks.onTransferTick(dest.fillLevel);
        }
      }

      if (key === 's1' && dest.targetFillLevel >= 0.995) {
        dest.targetFillLevel = 1;
        s.active = false;
        dest.statusTimer = 1.4;
        dest.statusText = 'FULL (100%)';
        this._emitFeedback('VESSEL Ω-1 full! Jump up to SIPHON 2 to match VESSEL α (70%).');
      } else if (dest.targetMatch !== null && dest.targetFillLevel > dest.targetMatch + this.matchTolerance) {
        s.active = false;
        dest.overshot = true;
        dest.statusTimer = 1.8;
        dest.statusText = 'OVERSHOT!';
        this._emitError(`VESSEL ${dest.id} overshot ${dest.subtitle}! Press ${this.actionHint} at ${s.label} to drain.`);
      }
    }
  }

  _updateVesselsVisual(dt) {
    const smooth = 1 - Math.exp(-dt * 12);
    for (const v of Object.values(this.vessels)) {
      v.fillLevel += (v.targetFillLevel - v.fillLevel) * smooth;
      if (v.burstTimer > 0) v.burstTimer = Math.max(0, v.burstTimer - dt * 1.4);
      if (v.statusTimer > 0) v.statusTimer = Math.max(0, v.statusTimer - dt);
    }
  }

  _updateParticles(dt) {
    for (let i = this.droplets.length - 1; i >= 0; i--) {
      const d = this.droplets[i];
      d.life += dt;
      if (d.life >= d.maxLife) {
        this.droplets.splice(i, 1);
        continue;
      }
      d.vy += 180 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }

    for (let i = this.magicParticles.length - 1; i >= 0; i--) {
      const m = this.magicParticles[i];
      m.life += dt;
      if (m.life >= m.maxLife) {
        this.magicParticles.splice(i, 1);
        continue;
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
    }
  }

  _updateWinches(dt, player) {
    if (this.winchHitCooldown > 0) {
      this.winchHitCooldown = Math.max(0, this.winchHitCooldown - dt);
    }

    for (const w of this.winches) {
      const prevPhase = w.phase;
      if (dt > 0) {
        w.timer = (w.timer + dt) % w.cycle;
        if (w.timer < w.calmEnd) {
          w.phase = 'calm';
          w.sweepPhase += dt * w.sweepSpeed;
        } else if (w.timer < w.warnEnd) {
          w.phase = 'warning';
        } else {
          w.phase = 'snap';
        }
      }

      w.x = w.centerX + Math.sin(w.sweepPhase) * w.range;
      w.gearAngle += dt * (w.phase === 'warning' ? 5.6 : (w.phase === 'snap' ? 8.8 : 1.5));
      if (w.snapBurst > 0) {
        w.snapBurst = Math.max(0, w.snapBurst - dt * 2.2);
      }

      if (dt > 0 && prevPhase !== w.phase) {
        const nearby = !player || Math.abs(player.x - w.x) <= 460;
        if (w.phase === 'warning' && nearby && typeof this.callbacks.onWinchWarning === 'function') {
          this.callbacks.onWinchWarning();
        } else if (w.phase === 'snap') {
          w.snapBurst = 1;
          if (nearby && typeof this.callbacks.onWinchSnap === 'function') {
            this.callbacks.onWinchSnap();
          }
        }
      }

      if (
        dt > 0 &&
        player &&
        w.phase === 'snap' &&
        this.winchHitCooldown <= 0 &&
        !player.isInvulnerable
      ) {
        const pb = player.getBounds();
        const hitX = pb.right > w.x - 15 && pb.left < w.x + 15;
        const hitY = pb.bottom > w.railY + 20 && pb.top < w.groundY - 2;
        if (hitX && hitY) {
          this.winchHitCooldown = 1.8;
          if (typeof this.callbacks.onHazardHit === 'function') {
            this.callbacks.onHazardHit('Snapping winch cable! Step clear when glowing amber.');
          }
        }
      }
    }
  }

  /**
   * Render all Level 3 interactive gameplay vessels, siphons, gates, bridges, winches, and Heart prompt.
   */
  render(ctx, player) {
    // 1. Live water vessels (Ω-1, suspended α & β, lower γ)
    this._renderVessel(ctx, this.pos.omega, this.vessels.omega, false);
    this._renderVessel(ctx, this.pos.alpha, this.vessels.alpha, true);
    this._renderVessel(ctx, this.pos.beta, this.vessels.beta, true);
    this._renderVessel(ctx, this.pos.gamma, this.vessels.gamma, false);

    // 2. Live siphons
    this._renderSiphon(ctx, this.pos.s1, this.siphons.s1);
    this._renderSiphon(ctx, this.pos.s2, this.siphons.s2);
    this._renderSiphon(ctx, this.pos.s3, this.siphons.s3);
    this._renderSiphon(ctx, this.pos.s4, this.siphons.s4);

    // 3. Polarity Bridges & Seals
    this._renderPolarityStage1(ctx, player);
    this._renderPolarityStage2(ctx, player);

    // 4. Gates I & II + Sanctum seal
    this._renderGate(ctx, this.pos.gate1, 'GATE I', 'α:70%', this.gate1Unlocked, this.gate1Open, this.gate1Anim, this.gate1Burst, this.isNearGate1);
    this._renderGate(ctx, this.pos.gate2, 'GATE II', 'β:50% γ:60%', this.gate2Unlocked, this.gate2Open, this.gate2Anim, this.gate2Burst, this.isNearGate2);
    this._renderSanctumSeal(ctx);

    // 5. Winches, droplets/particles, Heart activation prompt, and golden next-objective chevron
    this._renderWinches(ctx);
    this._renderParticles(ctx);
    this._renderHeartActivation(ctx);
    this._renderNextHighlight(ctx);
  }

  _renderVessel(ctx, pos, vessel, suspended) {
    const w = 38;
    const h = 64;
    const x = pos.x;
    const groundY = pos.y;
    const topY = groundY - h - (suspended ? 4 : 8);

    ctx.save();
    if (!suspended) {
      ctx.fillStyle = '#4c3a34';
      ctx.fillRect(x - 20, groundY - 8, 40, 8);
    }

    // Tank body
    ctx.fillStyle = 'rgba(14, 22, 44, 0.82)';
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, topY, w, h, 7);
    ctx.fill();

    // Animated fill liquid
    const pct = Math.max(0, Math.min(1, vessel.fillLevel));
    if (pct > 0.005) {
      const fillH = (h - 6) * pct;
      const fillTop = topY + h - 3 - fillH;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x - w * 0.5 + 3, topY + 3, w - 6, h - 6, 5);
      ctx.clip();
      const liqGrad = ctx.createLinearGradient(0, fillTop, 0, topY + h);
      liqGrad.addColorStop(0, vessel.overshot ? '#ff967a' : (vessel.matched ? '#7df8be' : '#7aeaff'));
      liqGrad.addColorStop(1, vessel.overshot ? '#a63434' : (vessel.matched ? '#1c8c6c' : '#1b729c'));
      ctx.fillStyle = liqGrad;
      ctx.fillRect(x - w * 0.5 + 3, fillTop + Math.sin(this.elapsedTime * 3.4 + x) * 1.4, w - 6, fillH + 8);
      ctx.restore();
    }

    // Target tolerance marker band
    if (vessel.targetMatch !== null) {
      const ty = topY + h - 3 - (h - 6) * vessel.targetMatch;
      const bandHalf = (h - 6) * this.matchTolerance;
      ctx.fillStyle = vessel.matched ? 'rgba(122, 250, 186, 0.25)' : 'rgba(255, 224, 130, 0.22)';
      ctx.fillRect(x - w * 0.5 + 2, ty - bandHalf, w - 4, bandHalf * 2);

      ctx.strokeStyle = vessel.matched ? '#7df8be' : '#ffe082';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.5 - 3, ty);
      ctx.lineTo(x + w * 0.5 + 3, ty);
      ctx.stroke();
    }

    // Brass rim
    ctx.strokeStyle = vessel.matched ? '#7df8be' : (vessel.overshot ? '#ff9878' : '#e4b36a');
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, topY, w, h, 7);
    ctx.stroke();

    // Match burst halo
    if (vessel.burstTimer > 0) {
      ctx.strokeStyle = `rgba(125, 248, 190, ${vessel.burstTimer.toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x - w * 0.5 - (1 - vessel.burstTimer) * 14, topY - (1 - vessel.burstTimer) * 14, w + (1 - vessel.burstTimer) * 28, h + (1 - vessel.burstTimer) * 28, 10);
      ctx.stroke();
    }

    // Live percentage label & title badge
    const pctText = `${Math.round(pct * 100)}%`;
    const sub = vessel.targetMatch !== null ? `${vessel.id} · ${pctText}/${vessel.subtitle}` : `${vessel.id} · ${pctText}`;
    this._renderBadge(ctx, x, topY - 14, sub, vessel.matched ? '#7df8be' : '#88eef8');
    ctx.restore();
  }

  _renderSiphon(ctx, pos, siphon) {
    const x = pos.x;
    const y = pos.y;
    ctx.save();
    // Brass valve body
    ctx.fillStyle = '#394563';
    ctx.fillRect(x - 6, y - 34, 12, 34);
    ctx.strokeStyle = siphon.active ? '#7ef0ff' : '#d7a461';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 6, y - 34, 12, 34);

    // Valve wheel spinning when active
    ctx.save();
    ctx.translate(x, y - 34);
    ctx.rotate(siphon.gearAngle);
    ctx.strokeStyle = siphon.active ? '#7ef0ff' : '#e4b36a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.moveTo(-12, 0);
    ctx.lineTo(12, 0);
    ctx.moveTo(0, -12);
    ctx.lineTo(0, 12);
    ctx.stroke();
    ctx.restore();

    if (siphon.isPlayerNear) {
      this._renderBadge(ctx, x, y - 58, `${siphon.label} · ${this.actionHint}`, '#ffe28e');
    } else {
      this._renderBadge(ctx, x, y - 54, siphon.label, siphon.active ? '#7ef0ff' : '#c9d7ee');
    }
    ctx.restore();
  }

  _renderGate(ctx, pos, label, reqText, unlocked, open, anim, burst, near) {
    const x = pos.x;
    const y = pos.y;
    const rise = anim * 68;

    ctx.save();
    ctx.fillStyle = '#303956';
    ctx.fillRect(x - 26, y - 78, 10, 78);
    ctx.fillRect(x + 16, y - 78, 10, 78);
    ctx.strokeStyle = unlocked ? '#7df8be' : '#e4b36a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(x, y - 78, 21, Math.PI, 0);
    ctx.stroke();

    // Sliding barrier bars
    if (!open || anim < 0.98) {
      ctx.fillStyle = unlocked ? 'rgba(110, 232, 180, 0.45)' : 'rgba(255, 130, 108, 0.45)';
      ctx.fillRect(x - 16, y - 74 - rise, 32, Math.max(0, 74 - rise));
      ctx.strokeStyle = unlocked ? '#7df8be' : '#ff987c';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 16, y - 74 - rise, 32, Math.max(0, 74 - rise));
    }

    // Mounted brass gate valve wheel (spins open when gate activates)
    ctx.save();
    ctx.translate(x - 24, y - 36);
    ctx.rotate(anim * Math.PI * 1.5);
    ctx.fillStyle = '#28334e';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = open ? '#7df8be' : (near ? '#ffe28e' : '#e4b36a');
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(9, 0);
    ctx.moveTo(0, -9);
    ctx.lineTo(0, 9);
    ctx.stroke();
    ctx.restore();

    if (burst > 0) {
      ctx.strokeStyle = `rgba(125, 248, 190, ${burst.toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y - 40, 28 + (1 - burst) * 24, 0, Math.PI * 2);
      ctx.stroke();
    }

    const badge = open
      ? `${label} · OPEN`
      : (unlocked
        ? `${label} · ${this.actionHint}`
        : (near ? `${label} (${reqText}) · ${this.actionHint}` : `${label} (${reqText})`));
    this._renderBadge(ctx, x, y - 110, badge, open ? '#7df8be' : (unlocked || near ? '#ffe28e' : '#ff987c'));
    ctx.restore();
  }

  _renderPolarityStage1(ctx, player) {
    this._renderPolarityCradle(ctx, this.pos.b1Neg, '−', '#ffb284', this.carriedBlock?.stage === 1 && this.carriedBlock.kind === 'neg');
    this._renderPolarityCradle(ctx, this.pos.b1Pos, '+', '#7deef8', this.carriedBlock?.stage === 1 && this.carriedBlock.kind === 'pos');
    this._renderPolaritySocket(
      ctx,
      this.pos.b1Socket,
      this.socket1Block === 'pos' ? '+' : (this.bridge1RepelTimer > 0 ? '!' : '◇'),
      this.bridge1Stable ? '#7df8be' : (this.bridge1RepelTimer > 0 ? '#ff8a6c' : '#ffe28e'),
      this.bridge1Stable ? 'BRIDGE 1 LOCKED' : 'SOCKET (NEED +)'
    );
    this._renderPolarityAnchor(ctx, this.pos.b1Anchor, '−', '#ffb284');

    if (this.bridge1Anim > 0.02) {
      this._renderStabilizedBridge(ctx, this.bridge1Span, this.bridge1Anim, '#7eeeff');
    } else {
      // Dock etheric seal until Bridge 1 stabilized
      const sealX = this.pos.b1Socket.x + 14;
      const y = this.pos.b1Socket.y;
      ctx.save();
      ctx.strokeStyle = 'rgba(130, 232, 250, 0.55)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(sealX, y - 4);
      ctx.lineTo(sealX, y - 92);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    if (this.carriedBlock && this.carriedBlock.stage === 1 && player) {
      this._renderCarriedBlock(ctx, player, this.carriedBlock.kind);
    }
  }

  _renderPolarityStage2(ctx, player) {
    this._renderPolarityCradle(ctx, this.pos.b2Pos, '+', '#7deef8', this.carriedBlock?.stage === 2 && this.carriedBlock.kind === 'pos');
    this._renderPolarityCradle(ctx, this.pos.b2Neg, '−', '#ffb284', this.carriedBlock?.stage === 2 && this.carriedBlock.kind === 'neg');
    this._renderPolaritySocket(
      ctx,
      this.pos.b2Socket,
      this.socket2Block === 'neg' ? '−' : (this.bridge2RepelTimer > 0 ? '!' : '◇'),
      this.bridge2Stable ? '#ffd28e' : (this.bridge2RepelTimer > 0 ? '#ff8a6c' : '#ffe28e'),
      this.bridge2Stable ? 'HEART BRIDGE' : 'CORE SOCKET (NEED −)'
    );
    this._renderPolarityAnchor(ctx, this.pos.b2Anchor, '+', '#7deef8');

    if (this.bridge2Anim > 0.02) {
      this._renderStabilizedBridge(ctx, this.bridge2Span, this.bridge2Anim, '#ffd28e');
    }

    if (this.carriedBlock && this.carriedBlock.stage === 2 && player) {
      this._renderCarriedBlock(ctx, player, this.carriedBlock.kind);
    }
  }

  _renderSanctumSeal(ctx) {
    if (this.isHeartUnlocked()) return;
    const x = this.pos.b2Anchor.x - 8;
    const y = this.pos.b2Anchor.y;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 166, 128, 0.65)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 115);
    ctx.stroke();
    ctx.setLineDash([]);
    this._renderBadge(ctx, x, y - 124, 'SEALED (PAIR − ↔ +)', '#ff9e7d');
    ctx.restore();
  }

  _renderPolarityCradle(ctx, pos, symbol, color, isCarried) {
    const x = pos.x;
    const y = pos.y;
    ctx.save();
    ctx.fillStyle = '#3a425e';
    ctx.fillRect(x - 13, y - 10, 26, 10);
    if (!isCarried) {
      const hover = Math.sin(this.elapsedTime * 2.8 + x * 0.05) * 2.5;
      ctx.fillStyle = 'rgba(18, 28, 52, 0.9)';
      ctx.beginPath();
      ctx.roundRect(x - 12, y - 34 + hover, 24, 22, 5);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = 'bold 15px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(symbol, x, y - 23 + hover);
    }
    ctx.restore();
  }

  _renderPolaritySocket(ctx, pos, symbol, color, label) {
    const x = pos.x;
    const y = pos.y;
    ctx.save();
    ctx.fillStyle = '#3c344c';
    ctx.beginPath();
    ctx.roundRect(x - 15, y - 34, 30, 34, 5);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = 'bold 15px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol, x, y - 17);
    this._renderBadge(ctx, x, y - 48, label, color);
    ctx.restore();
  }

  _renderPolarityAnchor(ctx, pos, symbol, color) {
    const x = pos.x;
    const y = pos.y;
    ctx.save();
    ctx.fillStyle = '#2d3756';
    ctx.beginPath();
    ctx.roundRect(x - 13, y - 30, 26, 30, 5);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = 'bold 14px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol, x, y - 15);
    ctx.restore();
  }

  _renderCarriedBlock(ctx, player, kind) {
    const bx = player.x;
    const by = player.y - 84;
    const color = kind === 'pos' ? '#7deef8' : '#ffb284';
    const symbol = kind === 'pos' ? '+' : '−';
    ctx.save();
    ctx.fillStyle = 'rgba(18, 28, 52, 0.92)';
    ctx.beginPath();
    ctx.roundRect(bx - 12, by - 12, 24, 24, 5);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = 'bold 15px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol, bx, by);
    ctx.restore();
  }

  _renderStabilizedBridge(ctx, span, anim, color) {
    const endX = span.left + (span.right - span.left) * anim;
    const endY = span.leftY + (span.rightY - span.leftY) * anim;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(span.left, span.leftY + 4);
    ctx.lineTo(endX, endY + 4);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(span.left, span.leftY + 2);
    ctx.lineTo(endX, endY + 2);
    ctx.stroke();
    ctx.restore();
  }

  _renderWinches(ctx) {
    for (const w of this.winches) {
      const isWarn = w.phase === 'warning';
      const isSnap = w.phase === 'snap';
      const jitter = isWarn ? Math.sin(this.elapsedTime * 44) * 2.2 : 0;

      ctx.save();
      const railL = w.centerX - w.range - 20;
      const railR = w.centerX + w.range + 20;
      ctx.fillStyle = '#253352';
      ctx.strokeStyle = '#d7a461';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(railL, w.railY - 9, railR - railL, 9, 3);
      ctx.fill();
      ctx.stroke();

      if (isWarn || isSnap) {
        ctx.fillStyle = isSnap ? 'rgba(255, 108, 86, 0.3)' : 'rgba(255, 200, 98, 0.16)';
        ctx.fillRect(w.x - 15, w.railY + 12, 30, w.groundY - (w.railY + 12));
        ctx.strokeStyle = isSnap ? 'rgba(255, 126, 98, 0.8)' : 'rgba(255, 206, 114, 0.65)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(w.x - 15, w.railY + 14);
        ctx.lineTo(w.x - 15, w.groundY);
        ctx.moveTo(w.x + 15, w.railY + 14);
        ctx.lineTo(w.x + 15, w.groundY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Carriage
      ctx.fillStyle = '#6f4e2f';
      ctx.beginPath();
      ctx.roundRect(w.x - 12, w.railY - 2, 24, 14, 4);
      ctx.fill();

      // Cable
      const bobY = w.groundY - 40;
      ctx.strokeStyle = isSnap ? '#ff7c62' : (isWarn ? '#ffd07a' : 'rgba(138, 224, 244, 0.58)');
      ctx.lineWidth = isSnap ? 3 : (isWarn ? 2.4 : 1.7);
      ctx.beginPath();
      ctx.moveTo(w.x, w.railY + 12);
      ctx.lineTo(w.x + jitter, bobY);
      if (isSnap) {
        ctx.lineTo(w.x - 8, w.groundY - 18);
        ctx.lineTo(w.x + 7, w.groundY - 2);
      }
      ctx.stroke();

      if (isWarn) {
        this._renderBadge(ctx, w.x, w.railY - 18, 'CABLE TAUT!', '#ffd07a');
      } else if (isSnap) {
        this._renderBadge(ctx, w.x, w.railY - 18, 'WINCH SNAP!', '#ff886e');
      }
      ctx.restore();
    }
  }

  _renderHeartActivation(ctx) {
    const x = this.pos.heart.x;
    const y = this.pos.heart.y;
    const ready = this.isHeartUnlocked();

    if (this.heartBurst > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 220, 140, ${this.heartBurst.toFixed(2)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y - 82, 34 + (1 - this.heartBurst) * 65, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (this.heartActivated) {
      this._renderBadge(ctx, x, y - 42, 'HEART AWAKENED!', '#ffe49e');
    } else if (ready) {
      this._renderBadge(ctx, x, y - 42, `ACTIVATE HEART · ${this.actionHint}`, '#ffe28e');
    } else {
      this._renderBadge(ctx, x, y - 42, 'HEART LOCKED', '#ff9e7d');
    }
  }

  _renderNextHighlight(ctx) {
    if (this.heartActivated) return;
    const { highlightId } = this.getProgressState();
    const pos = this.pos[highlightId];
    if (!pos) return;
    const bob = Math.sin(this.elapsedTime * 5) * 4;
    const cy = pos.y - (highlightId === 'alpha' || highlightId === 'beta' ? 96 : (highlightId === 'gate1' || highlightId === 'gate2' ? 132 : 82)) + bob;

    ctx.save();
    ctx.fillStyle = '#ffe28a';
    ctx.strokeStyle = '#332210';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pos.x, cy + 12);
    ctx.lineTo(pos.x - 9, cy);
    ctx.lineTo(pos.x + 9, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _renderParticles(ctx) {
    ctx.save();
    for (const d of this.droplets) {
      const a = 1 - d.life / d.maxLife;
      ctx.fillStyle = `rgba(130, 240, 255, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const m of this.magicParticles) {
      const a = 1 - m.life / m.maxLife;
      ctx.fillStyle = m.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderBadge(ctx, x, y, text, accentHex) {
    ctx.save();
    ctx.font = '700 10px "Inter", system-ui, sans-serif';
    const w = Math.max(66, ctx.measureText(text).width + 14);
    ctx.fillStyle = 'rgba(10, 16, 36, 0.88)';
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, y - 10, w, 19, 6);
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#f5f2ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  _spawnMagicBurst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const spd = 40 + Math.random() * 85;
      this.magicParticles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        color,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.3,
      });
    }
  }

  _emitError(msg) {
    if (typeof this.callbacks.onErrorFeedback === 'function') {
      this.callbacks.onErrorFeedback(msg);
    }
  }

  _emitFeedback(msg) {
    if (typeof this.callbacks.onActionFeedback === 'function') {
      this.callbacks.onActionFeedback(msg);
    }
  }
}

window.LevelThree = LevelThree;
