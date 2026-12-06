'use strict';

/**
 * HARPOON CLEPSYDRA
 * Level 2 – The Snapping Winches interactive multi-vessel water puzzle system:
 * 4 labelled Vessels (A, B, C, D), 4 connected Siphons (Intake + Transfer valves),
 * 2 puzzle-locked Gates (Upper Gate & Lower Gate), interactive Opposite-Polarity Bridge (+ / −),
 * 3 moving & snapping Winch Cable hazards, Exit Harpoon Arch, and next-object highlighting.
 */
class LevelTwo {
  /**
   * @param {Object} [callbacks]
   * @param {function(number): void} [callbacks.onTransferTick]
   * @param {function(string, number): void} [callbacks.onVesselMatched]
   * @param {function(string): void} [callbacks.onGateOpened]
   * @param {function(): void} [callbacks.onBridgeBuilt]
   * @param {function(): void} [callbacks.onWinchWarning]
   * @param {function(): void} [callbacks.onWinchSnap]
   * @param {function(string): void} [callbacks.onHazardHit]
   * @param {function(): void} [callbacks.onExitReached]
   * @param {function(string): void} [callbacks.onErrorFeedback]
   * @param {function(string): void} [callbacks.onActionFeedback]
   */
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.actionHint = 'Press E';
    this.pipeBeads = [0, 0.25, 0.5, 0.75];
    this.bubbles = this._createBubbles(8);
    this.reset();
  }

  /**
   * Reset all Level 2 vessels, siphons, gates, and animations for start or retry.
   */
  reset() {
    this.elapsedTime = 0;
    this.matchTolerance = 0.045;
    this.fillRate = 0.16; // 16% per second
    this.transferRate = 0.14; // 14% per second

    this.vessels = {
      A: this._makeVessel('A', 'SUPPLY', 0, null, 0),
      B: this._makeVessel('B', 'TARGET 70%', 0.1, 0.7, 0.1),
      C: this._makeVessel('C', 'TARGET 50%', 0.2, 0.5, 0.2),
      D: this._makeVessel('D', 'TARGET 40%', 0, 0.4, 0),
    };

    this.siphons = {
      s1: this._makeSiphon('s1', 'SIPHON 1', 'FILL A', null, 'A'),
      s2: this._makeSiphon('s2', 'SIPHON 2', 'A → B', 'A', 'B'),
      s3: this._makeSiphon('s3', 'SIPHON 3', 'B → C', 'B', 'C'),
      s4: this._makeSiphon('s4', 'SIPHON 4', 'B → D', 'B', 'D'),
    };

    this.upperGateUnlocked = false;
    this.upperGateOpen = false;
    this.upperGateAnim = 0;
    this.upperGateBurst = 0;
    this.isNearUpperGate = false;
    this.upperGateFeedbackTimer = 0;

    this.lowerGateUnlocked = false;
    this.lowerGateOpen = false;
    this.lowerGateAnim = 0;
    this.lowerGateBurst = 0;
    this.isNearLowerGate = false;
    this.lowerGateFeedbackTimer = 0;

    // Opposite-Polarity Bridge state (pair NEG − into socket opposite fixed POS + anchor)
    this.carriedBlock = null; // null | 'pos' | 'neg'
    this.socketBlock = null; // null | 'pos' | 'neg'
    this.anchorPolarity = '+';
    this.bridgeStable = false;
    this.bridgeAnim = 0;
    this.bridgeLockBurst = 0;
    this.bridgeRepelTimer = 0;
    this.polarityFeedbackTimer = 0;
    this.polarityFeedbackMsg = '';
    this.nearPolarityTarget = null; // 'posBlock' | 'negBlock' | 'bridgeSocket' | null

    this.exitTriggered = false;
    this.winchIntroShown = false;
    this.winchHitCooldown = 0;
    this.dripTimer = 0;
    this.transferAudioTimer = 0;
    this.fallingDrops = [];
    this.magicParticles = [];

    // 3 Moving & Snapping Winch Cable Hazards across Upper Water Route, Lower Aqueduct, and Polarity Zone
    this.winches = [
      this._makeWinch('w1', 792, 54, 252, 395, 5.4, 3.3, 4.85, 0.4, 1.35, false),
      this._makeWinch('w2', 662, 50, 390, 545, 5.6, 3.45, 5.0, 2.0, 1.25, true),
      this._makeWinch('w3', 946, 36, 310, 515, 5.8, 3.6, 5.2, 3.5, 1.45, true),
    ];

    // World positions synced every frame from LevelTwoEnvironment platforms
    this.pos = {
      s1: { x: 167, y: 525 },
      A: { x: 221, y: 525 },
      s2: { x: 348, y: 485 },
      B: { x: 394, y: 485 },
      C: { x: 451, y: 485 },
      s3: { x: 497, y: 485 },
      upperGate: { x: 600, y: 420 },
      s4: { x: 758, y: 395 },
      D: { x: 827, y: 395 },
      lowerGate: { x: 885, y: 515 },
      posBlock: { x: 919, y: 515 },
      negBlock: { x: 951, y: 515 },
      bridgeSocket: { x: 989, y: 515 },
      anchorBlock: { x: 1163, y: 440 },
      exit: { x: 1232, y: 440 },
    };
    this.bridgeSpan = { left: 993, right: 1157, leftY: 515, rightY: 440 };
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

  _makeWinch(id, centerX, range, railY, groundY, cycle, calmEnd, warnEnd, initialTimer, sweepSpeed, drawOwnRail) {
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
      drawOwnRail,
    };
  }

  _createBubbles(count) {
    const bubbles = [];
    for (let i = 0; i < count; i++) {
      bubbles.push({
        offsetX: ((i * 31) % 16) - 8,
        progress: i / count,
        speed: 0.4 + (i % 3) * 0.15,
        radius: 1.1 + (i % 2) * 0.7,
      });
    }
    return bubbles;
  }

  /**
   * Return integer percentage [0..100] for a named vessel ('A' | 'B' | 'C' | 'D').
   */
  getVesselPercent(key) {
    const v = this.vessels[key];
    if (!v) return 0;
    return Math.round(Math.max(0, Math.min(1, v.fillLevel)) * 100);
  }

  /**
   * Check whether a vessel's current target level is inside its match window.
   */
  isVesselInMatchZone(key) {
    const v = this.vessels[key];
    if (!v || v.targetMatch === null) return false;
    return Math.abs(v.targetFillLevel - v.targetMatch) <= this.matchTolerance;
  }

  /**
   * Determine the next puzzle step (1..5), the current active/next vessel for HUD,
   * and the next interactive object id to highlight on the canvas.
   */
  getProgressState() {
    const vA = this.vessels.A;
    const vB = this.vessels.B;
    const vC = this.vessels.C;
    const vD = this.vessels.D;

    const aHasWater = vA.targetFillLevel >= 0.45 || vB.matched || vC.matched || vD.matched;
    const step1Done = aHasWater;
    const step2Done = this.upperGateUnlocked && this.lowerGateUnlocked;
    const step3Done = this.upperGateOpen && vD.matched;
    const step4Done = this.lowerGateOpen && this.bridgeStable;
    const step5Done = this.exitTriggered;

    let highlightId = 's1';
    let focusVessel = 'A';

    if (!step1Done && !vB.matched && !this.siphons.s2.active) {
      highlightId = 's1';
      focusVessel = 'A';
    } else if (!this.upperGateUnlocked) {
      if (vA.targetFillLevel <= 0.02 && vB.targetFillLevel < vB.targetMatch - this.matchTolerance) {
        highlightId = 's1';
        focusVessel = 'A';
      } else {
        highlightId = 's2';
        focusVessel = 'B';
      }
    } else if (!this.lowerGateUnlocked) {
      if (vB.targetFillLevel <= 0.02 && vC.targetFillLevel < vC.targetMatch - this.matchTolerance) {
        highlightId = vA.targetFillLevel <= 0.02 ? 's1' : 's2';
        focusVessel = vA.targetFillLevel <= 0.02 ? 'A' : 'B';
      } else {
        highlightId = 's3';
        focusVessel = 'C';
      }
    } else if (!this.upperGateOpen) {
      highlightId = 'upperGate';
      focusVessel = 'B';
    } else if (!vD.matched) {
      if (vB.targetFillLevel <= 0.02 && vD.targetFillLevel < vD.targetMatch - this.matchTolerance) {
        highlightId = vA.targetFillLevel <= 0.02 ? 's1' : 's2';
        focusVessel = vA.targetFillLevel <= 0.02 ? 'A' : 'B';
      } else {
        highlightId = 's4';
        focusVessel = 'D';
      }
    } else if (!this.lowerGateOpen) {
      highlightId = 'lowerGate';
      focusVessel = 'C';
    } else if (!this.bridgeStable) {
      highlightId = this.carriedBlock === 'neg' ? 'bridgeSocket' : 'negBlock';
      focusVessel = 'D';
    } else {
      highlightId = 'exit';
      focusVessel = 'D';
    }

    return {
      completed: [step1Done, step2Done, step3Done, step4Done, step5Done],
      highlightId,
      focusVessel,
      anyActiveSiphon: this._getActiveSiphon(),
      exitReady: this.upperGateOpen && this.lowerGateOpen && vD.matched && this.bridgeStable,
    };
  }

  _getActiveSiphon() {
    for (const key of ['s1', 's2', 's3', 's4']) {
      if (this.siphons[key].active) {
        return this.siphons[key];
      }
    }
    return null;
  }

  /**
   * Sync world positions from Level 2 platforms, animate water levels/transfers, and check exit.
   */
  update(dt, l2Platforms, player) {
    this.elapsedTime += dt;
    this._syncPositions(l2Platforms);

    const animEase = 1 - Math.exp(-dt * 9);
    this.upperGateAnim += ((this.upperGateOpen ? 1 : 0) - this.upperGateAnim) * animEase;
    this.lowerGateAnim += ((this.lowerGateOpen ? 1 : 0) - this.lowerGateAnim) * animEase;
    this.bridgeAnim += ((this.bridgeStable ? 1 : 0) - this.bridgeAnim) * animEase;

    if (this.upperGateBurst > 0) this.upperGateBurst = Math.max(0, this.upperGateBurst - dt * 1.4);
    if (this.lowerGateBurst > 0) this.lowerGateBurst = Math.max(0, this.lowerGateBurst - dt * 1.4);
    if (this.upperGateFeedbackTimer > 0) this.upperGateFeedbackTimer = Math.max(0, this.upperGateFeedbackTimer - dt);
    if (this.lowerGateFeedbackTimer > 0) this.lowerGateFeedbackTimer = Math.max(0, this.lowerGateFeedbackTimer - dt);
    if (this.bridgeLockBurst > 0) this.bridgeLockBurst = Math.max(0, this.bridgeLockBurst - dt * 1.3);
    if (this.bridgeRepelTimer > 0) this.bridgeRepelTimer = Math.max(0, this.bridgeRepelTimer - dt);
    if (this.polarityFeedbackTimer > 0) this.polarityFeedbackTimer = Math.max(0, this.polarityFeedbackTimer - dt);
    if ((this.exitFeedbackTimer || 0) > 0) {
      this.exitFeedbackTimer = Math.max(0, this.exitFeedbackTimer - dt);
    }

    // Update proximity checks
    if (player) {
      for (const key of ['s1', 's2', 's3', 's4']) {
        const sPos = this.pos[key];
        this.siphons[key].isPlayerNear =
          Math.abs(player.x - sPos.x) <= 56 &&
          Math.abs(player.y - sPos.y) <= 74;
      }
      this.isNearUpperGate =
        Math.abs(player.x - this.pos.upperGate.x) <= 68 &&
        Math.abs(player.y - this.pos.upperGate.y) <= 76;
      this.isNearLowerGate =
        Math.abs(player.x - this.pos.lowerGate.x) <= 68 &&
        Math.abs(player.y - this.pos.lowerGate.y) <= 76;

      this.nearPolarityTarget = this._findNearestPolarityTarget(player);
    } else {
      for (const key of ['s1', 's2', 's3', 's4']) {
        this.siphons[key].isPlayerNear = false;
      }
      this.isNearUpperGate = false;
      this.isNearLowerGate = false;
      this.nearPolarityTarget = null;
    }

    // Advance siphons & active transfers
    this._updateSiphonFlows(dt);

    // Explain winch hazard cleanly right before the player's first encounter
    if (dt > 0 && player && !this.winchIntroShown && player.x >= 490) {
      this.winchIntroShown = true;
      this._emitAction('Caution: Moving winch cables ahead glow amber & chime before snapping — step clear!');
    }

    // Advance moving & snapping winch cables + player collision
    this._updateWinches(dt, player);

    // Smooth visual vessel levels, bubbles, and status timers
    const fillEase = 1 - Math.exp(-dt * 11);
    for (const key of ['A', 'B', 'C', 'D']) {
      const v = this.vessels[key];
      v.fillLevel += (v.targetFillLevel - v.fillLevel) * fillEase;
      if (v.matched && v.targetMatch !== null && Math.abs(v.fillLevel - v.targetMatch) < 0.004) {
        v.fillLevel = v.targetMatch;
      }
      if (v.burstTimer > 0) v.burstTimer = Math.max(0, v.burstTimer - dt);
      if (v.statusTimer > 0) v.statusTimer = Math.max(0, v.statusTimer - dt);
    }

    for (const b of this.bubbles) {
      b.progress = (b.progress + b.speed * dt) % 1;
    }

    const activeSiphon = this._getActiveSiphon();
    const beadSpeed = activeSiphon ? 0.85 : 0.2;
    for (let i = 0; i < this.pipeBeads.length; i++) {
      this.pipeBeads[i] = (this.pipeBeads[i] + beadSpeed * dt) % 1;
    }

    // Falling droplets into VESSEL A when SIPHON 1 is active
    this._updateDropletsAndParticles(dt);

    // Check EXIT Harpoon Arch completion (require all Level 2 objectives)
    if (player && !this.exitTriggered) {
      const nearExit =
        Math.abs(player.x - this.pos.exit.x) <= 36 &&
        Math.abs(player.y - this.pos.exit.y) <= 62;
      const allObjectivesComplete =
        this.upperGateUnlocked &&
        this.lowerGateUnlocked &&
        this.upperGateOpen &&
        this.lowerGateOpen &&
        this.vessels.D.matched &&
        this.bridgeStable;

      if (nearExit && allObjectivesComplete) {
        this.exitTriggered = true;
        if (typeof this.callbacks.onExitReached === 'function') {
          this.callbacks.onExitReached();
        }
      } else if (nearExit && !allObjectivesComplete && (this.exitFeedbackTimer || 0) <= 0) {
        this.exitFeedbackTimer = 2.0;
        const missing = !this.upperGateOpen
          ? 'Open the UPPER GATE'
          : !this.vessels.D.matched
            ? 'Match VESSEL D to 40%'
            : !this.lowerGateOpen
              ? 'Open the LOWER GATE'
              : 'Pair − & + to lock the Polarity Bridge';
        this._emitError(`EXIT locked! Complete remaining objective: ${missing}.`);
      }
    }
  }

  /**
   * Append the stabilized opposite-polarity sky bridge platform when paired.
   * @param {Array} basePlatforms
   * @returns {Array}
   */
  getActivePlatforms(basePlatforms) {
    if (!this.bridgeStable) {
      return basePlatforms;
    }
    const { left, right, leftY, rightY } = this.bridgeSpan;
    const rampStart = left + 8;
    const rampEnd = right - 4;
    const span = Math.max(1, rampEnd - rampStart);
    const bridgePlatform = {
      id: 'l2-polarity-bridge',
      anchorX: (left + right) * 0.5,
      anchorY: leftY,
      left: left - 18,
      right: right + 18,
      getSurfaceY: (worldX) => {
        const t = Math.max(0, Math.min(1, (worldX - rampStart) / span));
        return leftY + (rightY - leftY) * t;
      },
    };
    return [...basePlatforms, bridgePlatform];
  }

  _syncPositions(l2Platforms) {
    if (!l2Platforms || !l2Platforms.length) return;
    const byId = {};
    for (const p of l2Platforms) byId[p.id] = p;

    const start = byId['l2-start-dock'];
    const hub = byId['l2-manifold-deck'];
    const uw = byId['l2-upper-west'];
    const ue = byId['l2-upper-east'];
    const le = byId['l2-lower-east'];
    const exit = byId['l2-exit-dock'];

    if (start) {
      this.pos.s1 = { x: start.right - 88, y: start.anchorY };
      this.pos.A = { x: start.right - 34, y: start.anchorY };
    }
    if (hub) {
      this.pos.s2 = { x: hub.left + 28, y: hub.anchorY };
      this.pos.B = { x: hub.left + 74, y: hub.anchorY };
      this.pos.C = { x: hub.right - 74, y: hub.anchorY };
      this.pos.s3 = { x: hub.right - 28, y: hub.anchorY };
    }
    if (uw) {
      this.pos.upperGate = { x: uw.anchorX + 18, y: uw.anchorY };
    }
    if (ue) {
      this.pos.s4 = { x: ue.left + 48, y: ue.anchorY };
      this.pos.D = { x: ue.right - 48, y: ue.anchorY };
      const w1 = this.winches[0];
      w1.centerX = ue.anchorX;
      w1.railY = 252 + Math.sin(this.elapsedTime * 0.7) * 1.5;
      w1.groundY = ue.anchorY;
    }
    const lw = byId['l2-lower-west'];
    if (lw) {
      const w2 = this.winches[1];
      w2.centerX = lw.anchorX;
      w2.railY = lw.anchorY - 155;
      w2.groundY = lw.anchorY;
    }
    if (le) {
      this.pos.lowerGate = { x: le.left + 100, y: le.anchorY };
      this.pos.posBlock = { x: le.left + 134, y: le.anchorY };
      this.pos.negBlock = { x: le.left + 166, y: le.anchorY };
      this.pos.bridgeSocket = { x: le.right - 16, y: le.anchorY };
      const w3 = this.winches[2];
      w3.centerX = le.left + 150;
      w3.railY = le.anchorY - 195;
      w3.groundY = le.anchorY;
    }
    if (exit) {
      this.pos.anchorBlock = { x: exit.left + 18, y: exit.anchorY };
      this.pos.exit = { x: exit.right - 40, y: exit.anchorY };
    }
    if (le && exit) {
      this.bridgeSpan = {
        left: le.right - 2,
        right: exit.left + 2,
        leftY: le.anchorY,
        rightY: exit.anchorY,
      };
    }
  }

  _updateSiphonFlows(dt) {
    const ease = 1 - Math.exp(-dt * 10);
    let anyTransferring = false;

    for (const key of ['s1', 's2', 's3', 's4']) {
      const s = this.siphons[key];
      s.leverBlend += ((s.active ? 1 : 0) - s.leverBlend) * ease;
      s.flowIntensity += ((s.active ? 1 : 0) - s.flowIntensity) * (1 - Math.exp(-dt * 6));
      s.gearAngle += (0.35 + s.flowIntensity * 4.8) * dt;
      if (s.pulseTimer > 0) s.pulseTimer = Math.max(0, s.pulseTimer - dt * 1.8);

      if (!s.active) continue;

      if (key === 's1') {
        const vA = this.vessels.A;
        if (vA.targetFillLevel >= 1) {
          vA.targetFillLevel = 1;
          s.active = false;
          vA.statusTimer = 2.0;
          vA.statusText = 'VESSEL A FULL (100%)';
          this._emitAction('VESSEL A is 100% full! Head right to SIPHON 2 (A → B).');
        } else {
          vA.targetFillLevel = Math.min(1, vA.targetFillLevel + this.fillRate * dt);
          this.dripTimer += dt * 3.0;
          if (this.dripTimer >= 1) {
            this.dripTimer -= 1;
            this.fallingDrops.push({
              x: this.pos.A.x,
              y: this.pos.A.y - 54,
              targetY: this.pos.A.y - 8 - vA.fillLevel * 40,
              vy: 60,
            });
            if (typeof this.callbacks.onTransferTick === 'function') {
              this.callbacks.onTransferTick(vA.targetFillLevel);
            }
          }
        }
      } else {
        const fromV = this.vessels[s.fromKey];
        const toV = this.vessels[s.toKey];

        if (fromV.targetFillLevel <= 0.002) {
          fromV.targetFillLevel = 0;
          s.active = false;
          if (this.isVesselInMatchZone(s.toKey)) {
            this._lockVesselMatch(s.toKey);
          } else {
            fromV.statusTimer = 2.2;
            fromV.statusText = `VESSEL ${s.fromKey} EMPTY`;
            this._emitError(`VESSEL ${s.fromKey} is empty! Refill ${s.fromKey === 'A' ? 'A at SIPHON 1' : 'B at SIPHON 2'}.`);
          }
          continue;
        }
        if (toV.targetFillLevel >= 0.998) {
          toV.targetFillLevel = 1;
          s.active = false;
          if (fromV.id === 'B' && this.isVesselInMatchZone('B')) {
            this._lockVesselMatch('B');
          }
          toV.statusTimer = 2.2;
          toV.statusText = `VESSEL ${s.toKey} FULL (100%)`;
          this._emitError(`VESSEL ${s.toKey} reached 100%! ${s.toKey === 'B' ? 'Transfer B → C or D.' : `Press E at ${s.label} to vent.`}`);
          continue;
        }

        const delta = Math.min(this.transferRate * dt, fromV.targetFillLevel, 1 - toV.targetFillLevel);
        fromV.targetFillLevel = Math.max(0, fromV.targetFillLevel - delta);
        toV.targetFillLevel = Math.min(1, toV.targetFillLevel + delta);
        anyTransferring = true;

        // Re-evaluate overshoot state dynamically while moving
        if (toV.targetMatch !== null) {
          toV.overshot = toV.targetFillLevel > toV.targetMatch + this.matchTolerance;
          if (toV.matched && Math.abs(toV.targetFillLevel - toV.targetMatch) > this.matchTolerance) {
            toV.matched = false;
          }
        }
        if (fromV.targetMatch !== null && fromV.matched && Math.abs(fromV.targetFillLevel - fromV.targetMatch) > this.matchTolerance) {
          fromV.matched = false;
        }
      }
    }

    if (anyTransferring) {
      this.transferAudioTimer += dt;
      if (this.transferAudioTimer >= 0.34) {
        this.transferAudioTimer = 0;
        const active = this._getActiveSiphon();
        const level = active ? this.vessels[active.toKey].targetFillLevel : 0.5;
        if (typeof this.callbacks.onTransferTick === 'function') {
          this.callbacks.onTransferTick(level);
        }
      }
    } else {
      this.transferAudioTimer = 0.25;
    }
  }

  _updateDropletsAndParticles(dt) {
    for (let i = this.fallingDrops.length - 1; i >= 0; i--) {
      const d = this.fallingDrops[i];
      d.vy += 420 * dt;
      d.y += d.vy * dt;
      if (d.y >= d.targetY) {
        this.fallingDrops.splice(i, 1);
      }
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

  /**
   * Prevent player from walking past closed Upper Gate or Lower Gate barriers.
   */
  enforceGateBarriers(player) {
    if (!player) return;

    if (!this.upperGateOpen) {
      const gx = this.pos.upperGate.x;
      const gy = this.pos.upperGate.y;
      const barrierX = gx - 14 - player.width * 0.5;
      if (player.y > gy - 140 && player.y < gy + 65 && player.x > barrierX && player.x < gx + 36) {
        player.x = barrierX;
        if (player.vx > 0) player.vx = 0;
        if (this.upperGateFeedbackTimer <= 0 && !this.upperGateUnlocked) {
          this.upperGateFeedbackTimer = 1.6;
          this._emitError('UPPER GATE locked! Match VESSEL B to 70% first.');
        }
      }
    }

    if (!this.lowerGateOpen) {
      const gx = this.pos.lowerGate.x;
      const gy = this.pos.lowerGate.y;
      const barrierX = gx - 14 - player.width * 0.5;
      if (player.y > gy - 155 && player.y < gy + 65 && player.x > barrierX && player.x < gx + 36) {
        player.x = barrierX;
        if (player.vx > 0) player.vx = 0;
        if (this.lowerGateFeedbackTimer <= 0 && !this.lowerGateUnlocked) {
          this.lowerGateFeedbackTimer = 1.6;
          this._emitError('LOWER GATE locked! Match VESSEL C to 50% first.');
        }
      }
    }
  }

  _findNearestPolarityTarget(player) {
    if (!player || this.bridgeStable || !this.lowerGateOpen) {
      return null;
    }
    if (Math.abs(player.y - this.pos.bridgeSocket.y) > 74) {
      return null;
    }

    const candidates = [];
    const posInCradle = this.carriedBlock !== 'pos' && this.socketBlock !== 'pos';
    const negInCradle = this.carriedBlock !== 'neg' && this.socketBlock !== 'neg';

    if (posInCradle) {
      const d = Math.abs(player.x - this.pos.posBlock.x);
      if (d <= 26) candidates.push({ id: 'posBlock', dist: d });
    } else if (this.carriedBlock === 'pos') {
      const d = Math.abs(player.x - this.pos.posBlock.x);
      if (d <= 22) candidates.push({ id: 'posBlock', dist: d + 8 });
    }

    if (negInCradle) {
      const d = Math.abs(player.x - this.pos.negBlock.x);
      if (d <= 28) candidates.push({ id: 'negBlock', dist: d });
    } else if (this.carriedBlock === 'neg') {
      const d = Math.abs(player.x - this.pos.negBlock.x);
      if (d <= 22) candidates.push({ id: 'negBlock', dist: d + 8 });
    }

    if (this.carriedBlock !== null || this.socketBlock !== null) {
      const d = Math.abs(player.x - this.pos.bridgeSocket.x);
      if (d <= 36) {
        candidates.push({ id: 'bridgeSocket', dist: this.carriedBlock !== null ? d - 6 : d });
      }
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => a.dist - b.dist);
    return candidates[0].id;
  }

  /**
   * Whether the player is within interaction range of any active Level 2 siphon, closed gate, or polarity object.
   */
  hasNearbyInteraction() {
    for (const key of ['s1', 's2', 's3', 's4']) {
      if (this.siphons[key].isPlayerNear) return true;
    }
    if (this.isNearUpperGate && !this.upperGateOpen) return true;
    if (this.isNearLowerGate && !this.lowerGateOpen) return true;
    if (this.nearPolarityTarget !== null) return true;
    return false;
  }

  /**
   * Interact with the closest nearby siphon, gate, or polarity block/socket.
   * @returns {{handled: boolean, kind: string, active?: boolean, stable?: boolean, repelled?: boolean}}
   */
  tryInteract(player) {
    if (!player) return { handled: false, kind: 'none' };

    const candidates = [];
    for (const key of ['s1', 's2', 's3', 's4']) {
      if (this.siphons[key].isPlayerNear) {
        candidates.push({ kind: 'siphon', key, dist: Math.abs(player.x - this.pos[key].x) });
      }
    }
    if (this.isNearUpperGate && !this.upperGateOpen) {
      candidates.push({ kind: 'upperGate', dist: Math.abs(player.x - this.pos.upperGate.x) });
    }
    if (this.isNearLowerGate && !this.lowerGateOpen) {
      candidates.push({ kind: 'lowerGate', dist: Math.abs(player.x - this.pos.lowerGate.x) });
    }
    if (this.nearPolarityTarget !== null) {
      candidates.push({
        kind: 'polarity',
        target: this.nearPolarityTarget,
        dist: Math.abs(player.x - this.pos[this.nearPolarityTarget].x),
      });
    }

    if (candidates.length === 0) {
      return { handled: false, kind: 'none' };
    }

    candidates.sort((a, b) => a.dist - b.dist);
    const chosen = candidates[0];

    if (chosen.kind === 'upperGate') {
      return this._interactGate('upper');
    }
    if (chosen.kind === 'lowerGate') {
      return this._interactGate('lower');
    }
    if (chosen.kind === 'polarity') {
      return this._interactPolarity(chosen.target);
    }
    return this._interactSiphon(chosen.key);
  }

  _interactPolarity(target) {
    if (target === 'posBlock' || target === 'negBlock') {
      const picked = target === 'posBlock' ? 'pos' : 'neg';
      if (this.carriedBlock === picked) {
        this.carriedBlock = null;
        this.polarityFeedbackTimer = 1.6;
        this.polarityFeedbackMsg = `Returned ${picked === 'pos' ? 'POS +' : 'NEG −'}`;
        this._emitAction(`Placed ${picked === 'pos' ? 'POS +' : 'NEG −'} back in its cradle.`);
        return { handled: true, kind: 'polarity', stable: false, repelled: false };
      }
      this.carriedBlock = picked;
      this.polarityFeedbackTimer = 2.0;
      this.polarityFeedbackMsg = picked === 'neg' ? 'CARRYING NEG − · PLACE IN SOCKET' : 'CARRYING POS +';
      this._emitAction(
        picked === 'neg'
          ? `Picked up NEG (−)! Walk right to the Bridge Socket and ${this.actionHint} to pair (− ↔ +).`
          : `Picked up POS (+). Place it in the Bridge Socket to test or grab NEG (−) instead.`
      );
      return { handled: true, kind: 'polarity', stable: false, repelled: false };
    }

    if (target === 'bridgeSocket') {
      if (this.carriedBlock === null && this.socketBlock !== null) {
        const removed = this.socketBlock;
        this.socketBlock = null;
        this.polarityFeedbackTimer = 1.8;
        this.polarityFeedbackMsg = `REMOVED ${removed === 'pos' ? 'POS +' : 'NEG −'}`;
        this._emitAction('Removed POS (+) from socket. Pick up NEG (−) to pair with POS (+)!');
        return { handled: true, kind: 'polarity', stable: false, repelled: false };
      }

      if (this.carriedBlock !== null) {
        const placed = this.carriedBlock;
        this.socketBlock = placed;
        this.carriedBlock = null;

        if (placed === 'neg') {
          this.bridgeStable = true;
          this.bridgeLockBurst = 1;
          this.bridgeRepelTimer = 0;
          this.polarityFeedbackTimer = 2.6;
          this.polarityFeedbackMsg = 'BRIDGE LOCKED (− ↔ +)';
          if (typeof this.callbacks.onBridgeBuilt === 'function') {
            this.callbacks.onBridgeBuilt();
          }
          return { handled: true, kind: 'polarity', stable: true, repelled: false };
        }

        // Incorrect same-polarity pairing (+ / +)
        this.bridgeStable = false;
        this.bridgeRepelTimer = 1.6;
        this.polarityFeedbackTimer = 2.4;
        this.polarityFeedbackMsg = 'REPELLED (+ / +) · SWAP TO −';
        this._emitError('Repelled (+ / +)! Same polarities push apart — swap for NEG (−)!');
        return { handled: true, kind: 'polarity', stable: false, repelled: true };
      }
    }

    return { handled: false, kind: 'polarity', stable: this.bridgeStable, repelled: false };
  }

  _interactGate(which) {
    if (which === 'upper') {
      if (!this.upperGateUnlocked) {
        this.upperGateFeedbackTimer = 1.8;
        this._emitError('UPPER GATE locked! Match VESSEL B to 70% first.');
        return { handled: true, kind: 'gate', opened: false };
      }
      this.upperGateOpen = true;
      this.upperGateBurst = 1;
      if (typeof this.callbacks.onGateOpened === 'function') {
        this.callbacks.onGateOpened('upper');
      }
      return { handled: true, kind: 'gate', opened: true };
    }

    if (!this.lowerGateUnlocked) {
      this.lowerGateFeedbackTimer = 1.8;
      this._emitError('LOWER GATE locked! Match VESSEL C to 50% first.');
      return { handled: true, kind: 'gate', opened: false };
    }
    this.lowerGateOpen = true;
    this.lowerGateBurst = 1;
    if (typeof this.callbacks.onGateOpened === 'function') {
      this.callbacks.onGateOpened('lower');
    }
    return { handled: true, kind: 'gate', opened: true };
  }

  _interactSiphon(key) {
    const s = this.siphons[key];

    // If pausing an active siphon, evaluate match/overshoot on target (and source if applicable)
    if (s.active) {
      s.active = false;
      this._evaluateAfterPause(s);
      return { handled: true, kind: 'siphon', active: false, toggled: true };
    }

    // Pause any other currently active siphon so only one conduit runs cleanly at a time
    for (const otherKey of ['s1', 's2', 's3', 's4']) {
      if (otherKey !== key && this.siphons[otherKey].active) {
        this.siphons[otherKey].active = false;
      }
    }

    // Handle quick vent/drain if destination vessel overshot its target (or supply A is full)
    if (key === 's1') {
      const vA = this.vessels.A;
      if (vA.targetFillLevel >= 0.995) {
        vA.targetFillLevel = 0;
        vA.statusTimer = 1.6;
        vA.statusText = 'VESSEL A VENTED';
        this._emitAction('VESSEL A drained to 0%. Press E / INTERACT again to fill.');
        return { handled: true, kind: 'siphon', active: false, toggled: true };
      }
      s.active = true;
      s.pulseTimer = 1;
      this._emitAction('Filling VESSEL A via SIPHON 1...');
      return { handled: true, kind: 'siphon', active: true, toggled: true };
    }

    const fromV = this.vessels[s.fromKey];
    const toV = this.vessels[s.toKey];

    // For s3 (C target 50%) and s4 (D target 40%): if overshot, allow clean 1-press vent
    if ((key === 's3' || key === 's4') && toV.overshot) {
      toV.targetFillLevel = toV.resetLevel;
      toV.overshot = false;
      toV.matched = false;
      toV.statusTimer = 1.8;
      toV.statusText = `VENTED TO ${Math.round(toV.resetLevel * 100)}%`;
      this._emitAction(`VESSEL ${toV.id} vented to ${Math.round(toV.resetLevel * 100)}%! Press ${this.actionHint} to transfer again.`);
      return { handled: true, kind: 'siphon', active: false, toggled: true };
    }

    // For s2 (B target 70%): if B reached 100% full, pressing E vents B to 10% (unless user walks to s3/s4 to transfer out)
    if (key === 's2' && toV.targetFillLevel >= 0.995) {
      toV.targetFillLevel = toV.resetLevel;
      toV.overshot = false;
      toV.matched = false;
      toV.statusTimer = 1.8;
      toV.statusText = 'VENTED TO 10%';
      this._emitAction('VESSEL B vented to 10%. Press E / INTERACT to refill from A.');
      return { handled: true, kind: 'siphon', active: false, toggled: true };
    }

    if (fromV.targetFillLevel <= 0.01) {
      this._emitError(`VESSEL ${s.fromKey} is empty! Fill ${s.fromKey === 'A' ? 'VESSEL A at SIPHON 1' : 'VESSEL B at SIPHON 2'} first.`);
      return { handled: true, kind: 'siphon', active: false, toggled: false };
    }

    s.active = true;
    s.pulseTimer = 1;
    this._emitAction(`Transferring ${s.flowLabel}... Watch levels and press ${this.actionHint} to stop at target!`);
    return { handled: true, kind: 'siphon', active: true, toggled: true };
  }

  _evaluateAfterPause(s) {
    if (s.id === 's1') {
      const pct = Math.round(this.vessels.A.targetFillLevel * 100);
      this._emitAction(`VESSEL A at ${pct}%. Head to SIPHON 2 (A → B).`);
      return;
    }

    const toV = this.vessels[s.toKey];
    const fromV = this.vessels[s.fromKey];

    // Check if source vessel B landed cleanly in 70% zone after draining into C or D
    if (fromV.id === 'B' && this.isVesselInMatchZone('B')) {
      this._lockVesselMatch('B');
    }

    if (this.isVesselInMatchZone(toV.id)) {
      this._lockVesselMatch(toV.id);
      return;
    }

    if (toV.targetMatch !== null && toV.targetFillLevel > toV.targetMatch + this.matchTolerance) {
      toV.overshot = true;
      const targetPct = Math.round(toV.targetMatch * 100);
      if (toV.id === 'B') {
        toV.statusTimer = 2.4;
        toV.statusText = `HIGH (>${targetPct}%) · USE B→C`;
        this._emitAction(`VESSEL B is above ${targetPct}% — use SIPHON 3 (B → C) to transfer excess into C!`);
      } else {
        toV.statusTimer = 2.4;
        toV.statusText = `OVERSHOT ${targetPct}% · VENT`;
        this._emitError(`VESSEL ${toV.id} overshot ${targetPct}%! Press ${this.actionHint} at ${s.label} to vent ${toV.id}.`);
      }
      return;
    }

    const pct = Math.round(toV.targetFillLevel * 100);
    const targetPct = toV.targetMatch !== null ? Math.round(toV.targetMatch * 100) : 100;
    toV.statusTimer = 1.6;
    toV.statusText = `${pct}% / ${targetPct}%`;
  }

  _lockVesselMatch(key) {
    const v = this.vessels[key];
    if (!v || v.targetMatch === null) return;
    v.targetFillLevel = v.targetMatch;
    v.matched = true;
    v.overshot = false;
    v.burstTimer = 1.3;
    v.statusTimer = 2.4;
    const pct = Math.round(v.targetMatch * 100);
    v.statusText = `MATCHED · ${pct}% ✓`;

    const p = this.pos[key];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.magicParticles.push({
        x: p.x + Math.cos(a) * 8,
        y: p.y - 32 + Math.sin(a) * 4,
        vx: Math.cos(a) * (18 + (i % 3) * 8),
        vy: -22 + Math.sin(a) * 10,
        life: 0,
        maxLife: 0.85,
        radius: 1.8 + (i % 2),
      });
    }

    if (key === 'B') this.upperGateUnlocked = true;
    if (key === 'C') this.lowerGateUnlocked = true;

    if (typeof this.callbacks.onVesselMatched === 'function') {
      this.callbacks.onVesselMatched(key, pct);
    }
  }

  _emitError(msg) {
    if (typeof this.callbacks.onErrorFeedback === 'function') {
      this.callbacks.onErrorFeedback(msg);
    }
  }

  _emitAction(msg) {
    if (typeof this.callbacks.onActionFeedback === 'function') {
      this.callbacks.onActionFeedback(msg);
    }
  }

  /**
   * Render all Level 2 interactive vessels, siphons, conduits, gates, polarity bridge, exit, and objective beacon.
   */
  render(ctx, player) {
    this._renderTransferConduits(ctx);
    this._renderSiphonPump(ctx, 's1', this.pos.s1, 'A');
    this._renderSiphonPump(ctx, 's2', this.pos.s2, 'B');
    this._renderSiphonPump(ctx, 's3', this.pos.s3, 'C');
    this._renderSiphonPump(ctx, 's4', this.pos.s4, 'D');

    this._renderVessel(ctx, 'A', this.pos.A);
    this._renderVessel(ctx, 'B', this.pos.B);
    this._renderVessel(ctx, 'C', this.pos.C);
    this._renderVessel(ctx, 'D', this.pos.D);

    this._renderDropletsAndParticles(ctx);

    this._renderPuzzleGate(
      ctx,
      this.pos.upperGate,
      'UPPER GATE',
      'B:70%',
      this.upperGateUnlocked,
      this.upperGateOpen,
      this.upperGateAnim,
      this.upperGateBurst,
      this.isNearUpperGate,
      this.upperGateFeedbackTimer
    );

    this._renderPuzzleGate(
      ctx,
      this.pos.lowerGate,
      'LOWER GATE',
      'C:50%',
      this.lowerGateUnlocked,
      this.lowerGateOpen,
      this.lowerGateAnim,
      this.lowerGateBurst,
      this.isNearLowerGate,
      this.lowerGateFeedbackTimer
    );

    this._renderPolarityPuzzle(ctx, player);
    this._renderWinchHazards(ctx);
    this._renderExitPortal(ctx);
    this._renderNextObjectiveHighlight(ctx);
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
      w.gearAngle += dt * (w.phase === 'warning' ? 5.5 : (w.phase === 'snap' ? 8.5 : 1.4));
      if (w.snapBurst > 0) {
        w.snapBurst = Math.max(0, w.snapBurst - dt * 2.2);
      }

      if (dt > 0 && prevPhase !== w.phase) {
        const nearbyForAudio = !player || Math.abs(player.x - w.x) <= 460;
        if (w.phase === 'warning' && nearbyForAudio && typeof this.callbacks.onWinchWarning === 'function') {
          this.callbacks.onWinchWarning();
        } else if (w.phase === 'snap') {
          w.snapBurst = 1;
          if (nearbyForAudio && typeof this.callbacks.onWinchSnap === 'function') {
            this.callbacks.onWinchSnap();
          }
        }
      }

      // Accurate player AABB collision against active snapping cable
      if (
        dt > 0 &&
        player &&
        w.phase === 'snap' &&
        this.winchHitCooldown <= 0 &&
        !player.isInvulnerable
      ) {
        const pb = player.getBounds();
        const hitX = pb.right > w.x - 15 && pb.left < w.x + 15;
        const hitY = pb.bottom > w.railY + 24 && pb.top < w.groundY - 2;
        if (hitX && hitY) {
          this.winchHitCooldown = 1.8;
          if (typeof this.callbacks.onHazardHit === 'function') {
            this.callbacks.onHazardHit('Snapping winch cable! Step clear when glowing amber.');
          }
        }
      }
    }
  }

  _renderWinchHazards(ctx) {
    for (const w of this.winches) {
      const isWarn = w.phase === 'warning';
      const isSnap = w.phase === 'snap';
      const jitter = isWarn ? Math.sin(this.elapsedTime * 44) * 2.3 : 0;

      ctx.save();

      // Overhead steel rail for lower/east winches (w1 rides on WINCH GANTRY)
      if (w.drawOwnRail) {
        const railL = w.centerX - w.range - 22;
        const railR = w.centerX + w.range + 22;
        ctx.fillStyle = '#253548';
        ctx.strokeStyle = '#8b6a46';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(railL, w.railY - 10, railR - railL, 10, 3);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#c89b58';
        ctx.fillRect(railL + 4, w.railY - 2, railR - railL - 8, 2);
      }

      // Active vertical danger column during warning & snap
      if (isWarn || isSnap) {
        const colGrad = ctx.createLinearGradient(w.x, w.railY + 14, w.x, w.groundY);
        colGrad.addColorStop(0, isSnap ? 'rgba(255, 104, 82, 0.24)' : 'rgba(255, 198, 96, 0.14)');
        colGrad.addColorStop(1, isSnap ? 'rgba(255, 104, 82, 0.36)' : 'rgba(255, 198, 96, 0.2)');
        ctx.fillStyle = colGrad;
        ctx.fillRect(w.x - 15, w.railY + 14, 30, w.groundY - (w.railY + 14));

        ctx.strokeStyle = isSnap ? 'rgba(255, 126, 98, 0.72)' : 'rgba(255, 204, 112, 0.56)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(w.x - 15, w.railY + 16);
        ctx.lineTo(w.x - 15, w.groundY);
        ctx.moveTo(w.x + 15, w.railY + 16);
        ctx.lineTo(w.x + 15, w.groundY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Rolling brass winch trolley carriage
      ctx.fillStyle = '#6f4e2f';
      ctx.beginPath();
      ctx.roundRect(w.x - 13, w.railY - 2, 26, 16, 4);
      ctx.fill();
      ctx.save();
      ctx.translate(w.x, w.railY + 6);
      ctx.rotate(w.gearAngle);
      ctx.fillStyle = isSnap ? '#ff9c82' : (isWarn ? '#ffd480' : '#dfb46e');
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillRect(-1.4, -6, 2.8, 12);
      }
      ctx.restore();

      // Winch cable from trolley down toward platform
      const bobY = w.groundY - 46;
      ctx.strokeStyle = isSnap
        ? 'rgba(255, 118, 92, 0.96)'
        : (isWarn ? 'rgba(255, 198, 96, 0.92)' : 'rgba(156, 208, 228, 0.56)');
      ctx.lineWidth = isSnap ? 3.2 : (isWarn ? 2.4 : 1.7);
      ctx.beginPath();
      ctx.moveTo(w.x, w.railY + 14);
      ctx.lineTo(w.x + jitter, bobY);
      if (isSnap) {
        ctx.lineTo(w.x - 9, w.groundY - 22);
        ctx.lineTo(w.x + 7, w.groundY - 3);
      }
      ctx.stroke();

      // Cable counterweight bob
      ctx.fillStyle = isSnap ? '#ff8b70' : (isWarn ? '#ffcf7a' : '#9bb8cc');
      ctx.beginPath();
      ctx.arc(w.x + jitter, bobY, 4.6, 0, Math.PI * 2);
      ctx.fill();

      // Ground impact burst during snap
      if (w.snapBurst > 0) {
        const p = 1 - w.snapBurst;
        ctx.strokeStyle = `rgba(255, 128, 102, ${(w.snapBurst * 0.85).toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(w.x, w.groundY - 2, 14 + p * 28, 4 + p * 6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (isWarn || isSnap) {
        this._renderBadge(
          ctx,
          w.x,
          w.railY + 38,
          isSnap ? 'WINCH SNAP!' : 'CABLE TAUT!',
          isSnap ? '#ffb09e' : '#ffe2a6',
          isSnap ? 'rgba(255, 116, 92, 0.9)' : 'rgba(255, 198, 96, 0.85)'
        );
      }

      ctx.restore();
    }
  }

  _renderTransferConduits(ctx) {
    const drawPipe = (p1, p2, archLift, isActive, color) => {
      const midX = (p1.x + p2.x) * 0.5;
      const midY = Math.min(p1.y, p2.y) - archLift;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = isActive ? 'rgba(136, 244, 255, 0.45)' : 'rgba(92, 68, 42, 0.72)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.quadraticCurveTo(midX, midY, p2.x, p2.y);
      ctx.stroke();

      ctx.strokeStyle = isActive ? 'rgba(128, 246, 255, 0.92)' : color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.quadraticCurveTo(midX, midY, p2.x, p2.y);
      ctx.stroke();

      if (isActive) {
        for (const t of this.pipeBeads) {
          const mt = 1 - t;
          const bx = mt * mt * p1.x + 2 * mt * t * midX + t * t * p2.x;
          const by = mt * mt * p1.y + 2 * mt * t * midY + t * t * p2.y;
          ctx.fillStyle = '#e0feff';
          ctx.beginPath();
          ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };

    // s1 -> A nozzle
    drawPipe(
      { x: this.pos.s1.x, y: this.pos.s1.y - 46 },
      { x: this.pos.A.x, y: this.pos.A.y - 54 },
      34,
      this.siphons.s1.active,
      'rgba(116, 206, 224, 0.35)'
    );

    // A -> s2 -> B
    drawPipe(
      { x: this.pos.A.x + 12, y: this.pos.A.y - 16 },
      { x: this.pos.s2.x - 10, y: this.pos.s2.y - 24 },
      -26,
      this.siphons.s2.active,
      'rgba(116, 206, 224, 0.32)'
    );
    drawPipe(
      { x: this.pos.s2.x, y: this.pos.s2.y - 46 },
      { x: this.pos.B.x, y: this.pos.B.y - 52 },
      28,
      this.siphons.s2.active,
      'rgba(116, 206, 224, 0.35)'
    );

    // B -> s3 -> C (bridging over manifold)
    drawPipe(
      { x: this.pos.B.x + 10, y: this.pos.B.y - 52 },
      { x: this.pos.C.x - 6, y: this.pos.C.y - 52 },
      24,
      this.siphons.s3.active,
      'rgba(220, 184, 122, 0.45)'
    );

    // B -> s4 -> D (elevated copper transfer pipe to upper-east)
    drawPipe(
      { x: this.pos.B.x, y: this.pos.B.y - 52 },
      { x: this.pos.s4.x, y: this.pos.s4.y - 44 },
      112,
      this.siphons.s4.active,
      'rgba(220, 184, 122, 0.32)'
    );
    drawPipe(
      { x: this.pos.s4.x, y: this.pos.s4.y - 46 },
      { x: this.pos.D.x, y: this.pos.D.y - 52 },
      30,
      this.siphons.s4.active,
      'rgba(116, 206, 224, 0.35)'
    );
  }

  _renderSiphonPump(ctx, key, pos, targetVesselKey) {
    const s = this.siphons[key];
    const v = this.vessels[targetVesselKey];

    ctx.save();
    ctx.translate(pos.x, pos.y);

    // Base plate
    ctx.fillStyle = '#33485c';
    ctx.beginPath();
    ctx.roundRect(-16, -6, 32, 6, 2);
    ctx.fill();

    // Brass pump housing
    const housingGrad = ctx.createLinearGradient(-13, -44, 13, -6);
    housingGrad.addColorStop(0, '#c89b58');
    housingGrad.addColorStop(0.55, '#8c6434');
    housingGrad.addColorStop(1, '#583b20');
    ctx.fillStyle = housingGrad;
    ctx.beginPath();
    ctx.roundRect(-13, -44, 26, 38, 4);
    ctx.fill();

    // Pressure core
    ctx.fillStyle = s.active ? 'rgba(148, 248, 255, 0.92)' : 'rgba(62, 148, 182, 0.56)';
    ctx.beginPath();
    ctx.roundRect(-6, -37, 12, 22, 3);
    ctx.fill();

    // Spinning brass flywheel gear
    ctx.save();
    ctx.translate(-12, -24);
    ctx.rotate(s.gearAngle);
    ctx.fillStyle = '#e5be78';
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.fillRect(-1.3, -8, 2.6, 16);
    }
    ctx.fillStyle = s.active ? '#8ef6ff' : '#734f29';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Interactive valve lever
    ctx.save();
    ctx.translate(12, -20);
    ctx.rotate(-0.42 + s.leverBlend * 0.84);
    ctx.strokeStyle = '#dfb56e';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(8, -11);
    ctx.stroke();
    ctx.fillStyle = s.active ? '#8ef6ff' : '#f0b872';
    ctx.beginPath();
    ctx.arc(8, -11, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Expanding activation pulse
    if (s.pulseTimer > 0) {
      const p = 1 - s.pulseTimer;
      ctx.strokeStyle = `rgba(148, 248, 255, ${(s.pulseTimer * 0.78).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -24, 16 + p * 34, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Proximity focus outline & contextual prompt
    if (s.isPlayerNear) {
      const pulse = 0.55 + 0.45 * Math.sin(this.elapsedTime * 4.5);
      ctx.strokeStyle = `rgba(148, 248, 255, ${(0.45 + pulse * 0.4).toFixed(2)})`;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.roundRect(-18, -50, 36, 48, 7);
      ctx.stroke();
      ctx.setLineDash([]);

      let prompt = `${this.actionHint} · ${s.flowLabel}`;
      if (s.active) {
        prompt = this.isVesselInMatchZone(targetVesselKey)
          ? `${this.actionHint} · LOCK ${Math.round(v.targetMatch * 100)}%!`
          : `${this.actionHint} · Pause ${s.flowLabel}`;
      } else if ((key === 's3' || key === 's4') && v.overshot) {
        prompt = `${this.actionHint} · Vent ${targetVesselKey}`;
      } else if (key === 's2' && v.targetFillLevel >= 0.995) {
        prompt = `${this.actionHint} · Vent B`;
      }
      this._renderBadge(ctx, 0, -76, prompt, '#b8fcff', 'rgba(128, 244, 250, 0.9)');
    } else {
      const shortTag = `${s.id.toUpperCase()} · ${s.flowLabel.replace(/\s+/g, '')}`;
      this._renderMicroTag(ctx, 0, 26, shortTag, s.active ? '#8ef6ff' : '#e6cfa0');
    }

    ctx.restore();
  }

  _renderVessel(ctx, key, pos) {
    const v = this.vessels[key];
    const pct = this.getVesselPercent(key);
    const inZone = this.isVesselInMatchZone(key);
    const highlightGold = v.matched || inZone;

    ctx.save();
    ctx.translate(pos.x, pos.y);

    // Glass background
    ctx.fillStyle = 'rgba(16, 44, 70, 0.44)';
    ctx.beginPath();
    ctx.roundRect(-15, -52, 30, 46, 5);
    ctx.fill();

    // Animated liquid fill
    const maxH = 42;
    const waterH = Math.max(0, Math.min(1, v.fillLevel)) * maxH;
    const surfaceY = -6 - waterH;

    if (waterH > 0.5) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-13.5, -50, 27, 44, 4);
      ctx.clip();

      const grad = ctx.createLinearGradient(0, surfaceY, 0, -6);
      if (v.overshot && key !== 'B') {
        grad.addColorStop(0, 'rgba(255, 168, 128, 0.94)');
        grad.addColorStop(1, 'rgba(176, 56, 48, 0.94)');
      } else if (v.overshot && key === 'B') {
        grad.addColorStop(0, 'rgba(255, 214, 124, 0.94)');
        grad.addColorStop(1, 'rgba(182, 112, 38, 0.94)');
      } else {
        grad.addColorStop(0, 'rgba(148, 248, 255, 0.94)');
        grad.addColorStop(0.5, 'rgba(58, 198, 232, 0.9)');
        grad.addColorStop(1, 'rgba(20, 108, 152, 0.94)');
      }
      ctx.fillStyle = grad;

      const waveAmp = 1.2 + (this._getActiveSiphon() ? 0.6 : 0);
      ctx.beginPath();
      ctx.moveTo(-14, -4);
      for (let wx = -14; wx <= 14; wx += 3) {
        const wy = surfaceY + Math.sin(this.elapsedTime * 4.2 + wx * 0.28 + pos.x) * waveAmp;
        ctx.lineTo(wx, wy);
      }
      ctx.lineTo(14, -4);
      ctx.closePath();
      ctx.fill();

      // Rising bubbles
      ctx.fillStyle = 'rgba(228, 254, 255, 0.72)';
      for (let i = 0; i < 4; i++) {
        const b = this.bubbles[(i * 2 + key.charCodeAt(0)) % this.bubbles.length];
        ctx.beginPath();
        ctx.arc(b.offsetX * 0.8, -6 - b.progress * waterH, b.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Target zone band & dashed marker line on vessels B, C, D
    if (v.targetMatch !== null) {
      const targetY = -6 - v.targetMatch * maxH;
      const bandH = this.matchTolerance * 2 * maxH;
      ctx.fillStyle = highlightGold ? 'rgba(255, 224, 138, 0.25)' : 'rgba(230, 195, 135, 0.14)';
      ctx.fillRect(-14, targetY - bandH * 0.5, 28, bandH);

      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = highlightGold ? '#ffe89c' : 'rgba(235, 202, 146, 0.85)';
      ctx.lineWidth = highlightGold ? 1.8 : 1.3;
      ctx.beginPath();
      ctx.moveTo(-17, targetY);
      ctx.lineTo(17, targetY);
      ctx.stroke();
      ctx.restore();
    }

    // Glass frame & brass caps
    ctx.strokeStyle = v.matched
      ? '#ffe49e'
      : (v.overshot ? '#ff9d82' : 'rgba(164, 232, 246, 0.82)');
    ctx.lineWidth = v.matched || inZone ? 2.1 : 1.5;
    ctx.beginPath();
    ctx.roundRect(-15, -52, 30, 46, 5);
    ctx.stroke();

    ctx.fillStyle = '#c89b58';
    ctx.fillRect(-16, -54, 32, 4);
    ctx.fillRect(-16, -6, 32, 4);

    // Match burst ring
    if (v.burstTimer > 0) {
      const p = 1 - v.burstTimer / 1.3;
      ctx.strokeStyle = `rgba(255, 232, 152, ${((v.burstTimer / 1.3) * 0.88).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -28, 18 + p * 36, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Percentage readout right inside/above vessel + Vessel Label below
    ctx.font = '800 10.5px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const pctText = `${pct}%`;
    ctx.fillStyle = 'rgba(5, 14, 28, 0.86)';
    ctx.beginPath();
    ctx.roundRect(-16, -69, 32, 14, 4);
    ctx.fill();
    ctx.fillStyle = v.matched ? '#ffe89c' : (v.overshot ? '#ffb29a' : '#d8fbff');
    ctx.fillText(pctText, 0, -61.5);

    const tagText = v.targetMatch !== null
      ? `${key}:${Math.round(v.targetMatch * 100)}%`
      : `VESSEL ${key}`;
    this._renderMicroTag(ctx, 0, 14, tagText, v.matched ? '#ffe89c' : '#cdeefb');

    if (v.statusTimer > 0 && v.statusText) {
      this._renderBadge(
        ctx,
        0,
        -88,
        v.statusText,
        v.matched ? '#ffe89c' : (v.overshot ? '#ffb8a0' : '#b8fcff'),
        v.matched ? 'rgba(240, 206, 134, 0.9)' : 'rgba(138, 224, 242, 0.88)'
      );
    }

    ctx.restore();
  }

  _renderDropletsAndParticles(ctx) {
    ctx.save();
    for (const d of this.fallingDrops) {
      ctx.fillStyle = '#bffaff';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const m of this.magicParticles) {
      const alpha = 1 - m.life / m.maxLife;
      ctx.fillStyle = `rgba(255, 230, 152, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderPuzzleGate(ctx, pos, title, reqText, unlocked, open, anim, burst, isNear, feedbackTimer) {
    const barrierFactor = 1 - anim;
    ctx.save();
    ctx.translate(pos.x, pos.y);

    // Stone & brass gate pillars
    const pillarGrad = ctx.createLinearGradient(-12, -84, 12, 0);
    pillarGrad.addColorStop(0, '#445c74');
    pillarGrad.addColorStop(1, '#202f40');
    ctx.fillStyle = pillarGrad;
    ctx.fillRect(-15, -80, 7, 80);
    ctx.fillRect(8, -80, 7, 80);

    ctx.fillStyle = '#c89b58';
    ctx.beginPath();
    ctx.roundRect(-19, -88, 38, 9, 3);
    ctx.fill();

    // Jewel indicator
    ctx.fillStyle = open ? '#9ff8ff' : (unlocked ? '#7be8ee' : '#f09464');
    ctx.beginPath();
    ctx.arc(0, -83.5, 4, 0, Math.PI * 2);
    ctx.fill();

    // Energy barrier while closed
    if (barrierFactor > 0.04) {
      const h = 76 * barrierFactor;
      const pulse = 0.55 + 0.45 * Math.sin(this.elapsedTime * 5);
      const beamGrad = ctx.createLinearGradient(-5, -h, 5, 0);
      if (unlocked) {
        beamGrad.addColorStop(0, `rgba(128, 246, 255, ${(0.58 * barrierFactor).toFixed(2)})`);
        beamGrad.addColorStop(1, `rgba(72, 198, 224, ${(0.35 * barrierFactor).toFixed(2)})`);
      } else {
        beamGrad.addColorStop(0, `rgba(255, 148, 108, ${((0.45 + pulse * 0.25) * barrierFactor).toFixed(2)})`);
        beamGrad.addColorStop(1, `rgba(218, 92, 68, ${(0.32 * barrierFactor).toFixed(2)})`);
      }
      ctx.fillStyle = beamGrad;
      ctx.fillRect(-5, -h, 10, h);
    }

    if (isNear && !open) {
      const ringPulse = 0.55 + 0.45 * Math.sin(this.elapsedTime * 4.5);
      ctx.strokeStyle = unlocked
        ? `rgba(148, 248, 255, ${(0.45 + ringPulse * 0.4).toFixed(2)})`
        : `rgba(255, 168, 128, ${(0.4 + ringPulse * 0.35).toFixed(2)})`;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.roundRect(-21, -92, 42, 94, 6);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (burst > 0) {
      const p = 1 - burst;
      ctx.strokeStyle = `rgba(164, 252, 255, ${(burst * 0.85).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -42, 20 + p * 48, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (!open) {
      let badgeText = unlocked ? `${title} · READY!` : `${title} · ${reqText}`;
      if (isNear) {
        badgeText = unlocked ? `${this.actionHint} · Open ${title}` : `LOCKED · ${reqText}`;
      } else if (feedbackTimer > 0) {
        badgeText = `LOCKED · ${reqText}`;
      }
      const badgeX = title === 'LOWER GATE' ? 28 : 0;
      this._renderBadge(
        ctx,
        badgeX,
        -106,
        badgeText,
        unlocked ? '#a8f8fd' : '#ffb89c',
        unlocked ? 'rgba(128, 244, 250, 0.88)' : 'rgba(255, 148, 114, 0.88)'
      );
    } else {
      const badgeX = title === 'LOWER GATE' ? 28 : 0;
      this._renderBadge(ctx, badgeX, -104, `${title} · OPEN`, '#a8f8fd', 'rgba(128, 244, 250, 0.72)');
    }

    ctx.restore();
  }

  _renderPolarityPuzzle(ctx, player) {
    const { left, right, leftY, rightY } = this.bridgeSpan;
    const span = right - left;
    const isRepelling = this.socketBlock === 'pos' || this.bridgeRepelTimer > 0;
    const shakeX = this.bridgeRepelTimer > 0 ? Math.sin(this.elapsedTime * 52) * 3.5 : 0;

    // 1. Bridge planks (shattered/repelling until opposite polarities pair)
    const plankCount = 7;
    for (let i = 0; i < plankCount; i++) {
      const t = (i + 0.5) / plankCount;
      const targetX = left + span * t;
      const targetY = leftY + (rightY - leftY) * t;
      const targetAngle = Math.atan2(rightY - leftY, span);

      const repelPush = isRepelling ? (i % 2 === 0 ? -10 : 12) : 0;
      const brokenOffsetY = (i % 2 === 0 ? -32 : 30) + Math.sin(this.elapsedTime * 2.1 + i) * 5 + repelPush;
      const brokenAngle = (i % 2 === 0 ? -0.34 : 0.3) + (isRepelling ? 0.14 : 0);

      const px = targetX + shakeX * (1 - this.bridgeAnim);
      const py = targetY + brokenOffsetY * (1 - this.bridgeAnim);
      const angle = targetAngle + brokenAngle * (1 - this.bridgeAnim);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.globalAlpha = 0.56 + this.bridgeAnim * 0.44;

      const plankGrad = ctx.createLinearGradient(0, -2, 0, 8);
      plankGrad.addColorStop(0, this.bridgeStable ? '#8a6346' : (isRepelling ? '#5e3138' : '#463a42'));
      plankGrad.addColorStop(1, '#342420');
      ctx.fillStyle = plankGrad;
      ctx.beginPath();
      ctx.roundRect(-14, 0, 28, 8, 2);
      ctx.fill();

      ctx.fillStyle = this.bridgeStable
        ? 'rgba(148, 246, 255, 0.8)'
        : (isRepelling ? 'rgba(255, 118, 96, 0.6)' : 'rgba(230, 195, 135, 0.35)');
      ctx.fillRect(-11, 2, 22, 2);
      ctx.restore();
    }

    // 2. Magnetic tether / repulsion arc across chasm
    const sockX = this.pos.bridgeSocket.x;
    const sockY = this.pos.bridgeSocket.y - 16;
    const anchX = this.pos.anchorBlock.x;
    const anchY = this.pos.anchorBlock.y - 16;

    ctx.save();
    if (this.bridgeStable) {
      ctx.strokeStyle = 'rgba(136, 244, 255, 0.88)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(sockX, sockY);
      ctx.lineTo(anchX, anchY);
      ctx.stroke();

      const pulseT = (this.elapsedTime * 0.95) % 1;
      ctx.fillStyle = '#e8feff';
      ctx.beginPath();
      ctx.arc(sockX + (anchX - sockX) * pulseT, sockY + (anchY - sockY) * pulseT, 3.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (isRepelling) {
      // Jagged coral repulsion spark line
      ctx.strokeStyle = 'rgba(255, 128, 102, 0.88)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sockX, sockY);
      for (let s = 1; s <= 5; s++) {
        const st = s / 6;
        const jx = sockX + (anchX - sockX) * st;
        const jy = sockY + (anchY - sockY) * st + Math.sin(this.elapsedTime * 36 + s * 2.1) * 9;
        ctx.lineTo(jx, jy);
      }
      ctx.lineTo(anchX, anchY);
      ctx.stroke();
    } else {
      ctx.setLineDash([5, 6]);
      ctx.strokeStyle = 'rgba(230, 195, 135, 0.48)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sockX, sockY);
      ctx.lineTo(anchX, anchY);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    if (this.bridgeLockBurst > 0) {
      const p = 1 - this.bridgeLockBurst;
      ctx.save();
      ctx.strokeStyle = `rgba(156, 248, 255, ${(this.bridgeLockBurst * 0.88).toFixed(2)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(sockX, sockY, 18 + p * 54, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (this.bridgeRepelTimer > 0) {
      const p = 1 - this.bridgeRepelTimer / 1.6;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 126, 98, ${((this.bridgeRepelTimer / 1.6) * 0.85).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(sockX, sockY, 16 + p * 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Cradles, Blocks (+ and −), Bridge Socket, and Far-Side Anchor (+)
    this._renderBlockCradle(ctx, this.pos.posBlock, '+');
    this._renderBlockCradle(ctx, this.pos.negBlock, '-');

    if (this.carriedBlock !== 'pos' && this.socketBlock !== 'pos') {
      this._renderPolarityBlock(ctx, this.pos.posBlock.x, this.pos.posBlock.y, '+', this.nearPolarityTarget === 'posBlock');
    }
    if (this.carriedBlock !== 'neg' && this.socketBlock !== 'neg') {
      this._renderPolarityBlock(ctx, this.pos.negBlock.x, this.pos.negBlock.y, '-', this.nearPolarityTarget === 'negBlock');
    }

    // Bridge Socket at edge of l2-lower-east
    this._renderBridgeSocket(ctx, this.pos.bridgeSocket);
    if (this.socketBlock !== null) {
      this._renderPolarityBlock(
        ctx,
        this.pos.bridgeSocket.x,
        this.pos.bridgeSocket.y,
        this.socketBlock === 'pos' ? '+' : '-',
        this.nearPolarityTarget === 'bridgeSocket'
      );
    }

    // Far-side fixed POS (+) anchor on l2-exit-dock
    this._renderPolarityBlock(ctx, this.pos.anchorBlock.x, this.pos.anchorBlock.y, '+', false);

    // Carried block hovering cleanly above player
    if (this.carriedBlock && player) {
      const floatY = player.y - 80 + Math.sin(this.elapsedTime * 5) * 3;
      this._renderPolarityBlock(ctx, player.x, floatY, this.carriedBlock === 'pos' ? '+' : '-', true);
    }

    // 4. Short visual instruction & live feedback above chasm / targeted block
    const midX = (left + right) * 0.5;
    const midY = (leftY + rightY) * 0.5;
    if (this.nearPolarityTarget) {
      const pPos = this.pos[this.nearPolarityTarget];
      let prompt = '';
      if (this.nearPolarityTarget === 'posBlock') {
        prompt = this.carriedBlock === 'pos' ? `${this.actionHint} · Drop +` : `${this.actionHint} · Pick +`;
      } else if (this.nearPolarityTarget === 'negBlock') {
        prompt = this.carriedBlock === 'neg' ? `${this.actionHint} · Drop −` : `${this.actionHint} · Pick −`;
      } else if (this.nearPolarityTarget === 'bridgeSocket') {
        if (this.carriedBlock === 'neg') prompt = `${this.actionHint} · Pair − ↔ +`;
        else if (this.carriedBlock === 'pos') prompt = `${this.actionHint} · Slot +`;
        else prompt = `${this.actionHint} · Remove ${this.socketBlock === 'pos' ? '+' : '−'}`;
      }
      this._renderBadge(ctx, pPos.x, pPos.y - 52, prompt, '#ffe8aa', 'rgba(230, 195, 135, 0.92)');
    }

    if (this.bridgeStable) {
      this._renderBadge(ctx, midX, midY - 46, 'BRIDGE ACTIVE (− ↔ +)', '#a8f8fd', 'rgba(128, 244, 250, 0.88)');
    } else if (this.socketBlock === 'pos' || this.bridgeRepelTimer > 0) {
      this._renderBadge(ctx, midX, midY - 56, 'REPELLED (+ / +) · NEED −', '#ffb8a6', 'rgba(255, 132, 110, 0.9)');
    } else if (this.lowerGateOpen) {
      this._renderBadge(ctx, midX, midY - 56, 'PAIR OPPOSITE (− ↔ +)', '#ffe4b0', 'rgba(230, 195, 135, 0.82)');
    }
  }

  _renderBlockCradle(ctx, pos, polarity) {
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.fillStyle = '#2b3e52';
    ctx.fillRect(-13, -4, 26, 4);
    ctx.strokeStyle = polarity === '+' ? 'rgba(128, 238, 255, 0.35)' : 'rgba(255, 156, 136, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    ctx.strokeRect(-12, -28, 24, 24);
    ctx.restore();
  }

  _renderBridgeSocket(ctx, pos) {
    const pulse = 0.55 + 0.45 * Math.sin(this.elapsedTime * 4);
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.fillStyle = '#364d63';
    ctx.beginPath();
    ctx.roundRect(-16, -6, 32, 6, 2);
    ctx.fill();

    if (this.socketBlock === null) {
      ctx.strokeStyle = this.carriedBlock === 'neg'
        ? `rgba(148, 248, 255, ${(0.5 + pulse * 0.45).toFixed(2)})`
        : 'rgba(230, 195, 135, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.roundRect(-14, -30, 28, 28, 5);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(255, 228, 166, 0.85)';
      ctx.font = '800 13px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, -16);
      this._renderMicroTag(ctx, 0, 13, 'SOCKET', '#ffe4b0');
    }
    ctx.restore();
  }

  _renderPolarityBlock(ctx, x, y, polarity, highlighted) {
    const isPlus = polarity === '+';
    const pulse = 0.72 + 0.28 * Math.sin(this.elapsedTime * 3.5);

    ctx.save();
    ctx.translate(x, y - 16);

    const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 24 * pulse);
    glow.addColorStop(0, isPlus ? 'rgba(116, 238, 255, 0.62)' : 'rgba(255, 148, 122, 0.56)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 24 * pulse, 0, Math.PI * 2);
    ctx.fill();

    if (highlighted) {
      ctx.strokeStyle = '#ffe89c';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.roundRect(-17, -17, 34, 34, 7);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = isPlus ? '#0f5a86' : '#7a243d';
    ctx.strokeStyle = isPlus ? '#8ef6ff' : '#ff9c88';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-12, -12, 24, 24, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isPlus ? '#e6feff' : '#ffe6de';
    ctx.font = '800 17px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isPlus ? '+' : '−', 0, 1);

    this._renderMicroTag(ctx, 0, 22, isPlus ? 'POS +' : 'NEG −', isPlus ? '#8ef6ff' : '#ffb2a0');
    ctx.restore();
  }

  _renderExitPortal(ctx) {
    const { x, y } = this.pos.exit;
    const ready = this.upperGateOpen && this.lowerGateOpen && this.vessels.D.matched && this.bridgeStable;
    const pulse = 0.65 + 0.35 * Math.sin(this.elapsedTime * 3);

    ctx.save();
    ctx.translate(x, y);

    const portalGlow = ctx.createRadialGradient(0, -38, 8, 0, -38, ready ? 58 * pulse : 32);
    portalGlow.addColorStop(0, ready ? 'rgba(164, 252, 255, 0.78)' : 'rgba(120, 172, 204, 0.25)');
    portalGlow.addColorStop(1, 'rgba(100, 220, 240, 0)');
    ctx.fillStyle = portalGlow;
    ctx.beginPath();
    ctx.arc(0, -38, ready ? 58 * pulse : 32, 0, Math.PI * 2);
    ctx.fill();

    // Twin winch-armored gate pillars
    ctx.fillStyle = '#2b3d52';
    ctx.fillRect(-24, -68, 9, 68);
    ctx.fillRect(15, -68, 9, 68);
    ctx.beginPath();
    ctx.arc(0, -68, 24, Math.PI, 0);
    ctx.fill();

    ctx.fillStyle = '#d6a964';
    ctx.beginPath();
    ctx.roundRect(-28, -74, 56, 7, 3);
    ctx.fill();

    const vortexGrad = ctx.createLinearGradient(0, -64, 0, 0);
    if (ready) {
      vortexGrad.addColorStop(0, 'rgba(255, 226, 152, 0.9)');
      vortexGrad.addColorStop(0.5, 'rgba(128, 246, 255, 0.85)');
      vortexGrad.addColorStop(1, 'rgba(34, 134, 174, 0.8)');
    } else {
      vortexGrad.addColorStop(0, 'rgba(42, 68, 94, 0.62)');
      vortexGrad.addColorStop(1, 'rgba(20, 38, 56, 0.72)');
    }
    ctx.fillStyle = vortexGrad;
    ctx.beginPath();
    ctx.arc(0, -60, 15, Math.PI, 0);
    ctx.lineTo(15, 0);
    ctx.lineTo(-15, 0);
    ctx.closePath();
    ctx.fill();

    if (ready) {
      const ringY = -30 + Math.sin(this.elapsedTime * 3.5) * 6;
      ctx.strokeStyle = 'rgba(255, 244, 196, 0.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, ringY, 10, 3.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    this._renderBadge(
      ctx,
      0,
      -104,
      ready ? 'EXIT · STEP IN!' : 'EXIT · LOCKED',
      ready ? '#ffe8aa' : '#dbeefa',
      ready ? 'rgba(240, 206, 134, 0.94)' : 'rgba(148, 214, 238, 0.65)'
    );
    ctx.restore();
  }

  /**
   * Highlight the next recommended interactive object with an animated pulsing beacon & pointer.
   */
  _renderNextObjectiveHighlight(ctx) {
    const progress = this.getProgressState();
    const targetPos = this.pos[progress.highlightId];
    if (!targetPos) return;

    const bob = Math.sin(this.elapsedTime * 4.5) * 5;
    const pulse = 0.55 + 0.45 * Math.sin(this.elapsedTime * 4);
    const isTall = progress.highlightId === 'exit' || progress.highlightId.includes('Gate');
    const isShort = progress.highlightId === 'negBlock' || progress.highlightId === 'bridgeSocket';
    const beaconY = targetPos.y - (isTall ? 132 : (isShort ? 66 : 98)) + bob;

    ctx.save();
    // Soft luminous ground/object ring
    ctx.strokeStyle = `rgba(255, 224, 132, ${(0.35 + pulse * 0.45).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(targetPos.x, targetPos.y - 2, 24 + pulse * 4, 6, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Floating golden chevron pointer above the next interactive object
    ctx.translate(targetPos.x, beaconY);
    ctx.fillStyle = '#ffe59a';
    ctx.strokeStyle = 'rgba(5, 14, 28, 0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-9, -4);
    ctx.lineTo(-3, -4);
    ctx.lineTo(-3, -12);
    ctx.lineTo(3, -12);
    ctx.lineTo(3, -4);
    ctx.lineTo(9, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _renderMicroTag(ctx, x, y, text, color) {
    ctx.save();
    ctx.font = '700 8.5px system-ui, -apple-system, sans-serif';
    const w = ctx.measureText(text).width + 10;
    ctx.fillStyle = 'rgba(5, 14, 28, 0.9)';
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, y - 6.5, w, 13, 4);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  _renderBadge(ctx, x, y, text, textColor, borderColor) {
    ctx.save();
    ctx.font = '700 10.5px system-ui, -apple-system, sans-serif';
    const w = ctx.measureText(text).width + 20;
    const h = 21;
    ctx.fillStyle = 'rgba(5, 14, 28, 0.94)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.25;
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
