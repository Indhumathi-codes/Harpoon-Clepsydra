'use strict';

/**
 * HARPOON CLEPSYDRA
 * Interactive winch-tether water siphon machine with dual transparent vessels
 * (VESSEL A & VESSEL B) and level-matching logic for Level 1.
 */
class WaterSiphon {
  /**
   * @param {Object} [config]
   * @param {number} [config.localX=46] Center offset relative to the hero dock anchor.
   * @param {number} [config.localY=-22] Vertical offset relative to the hero dock anchor.
   * @param {number} [config.targetLevelB=0.6] Target water level in VESSEL B (0..1).
   * @param {function(number): void} [config.onDropletImpact] Callback when a droplet hits VESSEL A.
   * @param {function(): void} [config.onVesselsMatched] Callback when VESSEL A matches VESSEL B.
   * @param {function(string): void} [config.onErrorFeedback] Callback when flow overshoots target.
   */
  constructor(config = {}) {
    this.localX = config.localX !== undefined ? config.localX : 46;
    this.localY = config.localY !== undefined ? config.localY : -22;
    this.targetLevelB = config.targetLevelB !== undefined ? config.targetLevelB : 0.6;
    this.onDropletImpact = config.onDropletImpact || null;
    this.onVesselsMatched = config.onVesselsMatched || null;
    this.onErrorFeedback = config.onErrorFeedback || null;

    this.x = 165 + this.localX;
    this.y = 535 + this.localY;
    this.interactRadius = 92;

    // Collection & matching state
    this.maxCapacity = 100;
    this.dropFillAmount = 0.04; // 4% per droplet
    this.matchTolerance = 0.045; // 56%..64% matches 60%
    this.dripRate = 2.2;

    // Mechanical & animation timers
    this.leverBlend = 0;
    this.flowIntensity = 0;
    this.gearAngle = 0;
    this.elapsedTime = 0;
    this.actionHint = 'Press E';

    this.pipeBeads = [0, 0.2, 0.4, 0.6, 0.8];
    this.vesselBubbles = this._createBubbles(8);

    this.reset();
  }

  /**
   * Reset VESSEL A and siphon state for level start or retry.
   */
  reset() {
    this.isActive = false;
    this.isFull = false;
    this.isMatched = false;
    this.isOvershot = false;
    this.isPlayerNear = false;
    this.fillLevel = 0;
    this.targetFillLevel = 0;
    this.dripCharge = 0;
    this.activationPulse = 0;
    this.matchBurstTimer = 0;
    this.statusFlashTimer = 0;
    this.statusMessage = '';
    this.fallingDrops = [];
    this.surfaceRipples = [];
    this.splashes = [];
    this.magicParticles = [];
  }

  _createBubbles(count) {
    const bubbles = [];
    for (let i = 0; i < count; i++) {
      bubbles.push({
        offsetX: ((i * 37) % 18) - 9,
        progress: i / count,
        speed: 0.38 + (i % 3) * 0.14,
        radius: 1.1 + (i % 2) * 0.7,
      });
    }
    return bubbles;
  }

  /**
   * Return rounded percentage [0..100] of VESSEL A.
   * @returns {number}
   */
  getWaterPercent() {
    return Math.round(Math.max(0, Math.min(1, this.fillLevel)) * 100);
  }

  /**
   * Return rounded target percentage [0..100] of VESSEL B.
   * @returns {number}
   */
  getTargetPercent() {
    return Math.round(Math.max(0, Math.min(1, this.targetLevelB)) * 100);
  }

  /**
   * Whether VESSEL A is currently inside the acceptable match window of VESSEL B.
   * @returns {boolean}
   */
  isInMatchZone() {
    return Math.abs(this.targetFillLevel - this.targetLevelB) <= this.matchTolerance;
  }

  /**
   * Interact with the siphon valve: start, pause/match, or drain on overshoot.
   * @returns {{toggled: boolean, active: boolean, inRange: boolean, matched: boolean, overshot: boolean, drained: boolean}}
   */
  tryInteract() {
    if (!this.isPlayerNear) {
      this.statusFlashTimer = 1.6;
      this.statusMessage = 'Move closer to the Siphon';
      return {
        toggled: false,
        active: this.isActive,
        inRange: false,
        matched: this.isMatched,
        overshot: false,
        drained: false,
      };
    }

    if (this.isMatched) {
      this.isActive = false;
      this.matchBurstTimer = Math.max(this.matchBurstTimer, 0.7);
      this.statusFlashTimer = 1.8;
      this.statusMessage = `MATCHED! (${this.getTargetPercent()}%)`;
      return {
        toggled: false,
        active: false,
        inRange: true,
        matched: true,
        overshot: false,
        drained: false,
      };
    }

    // Drain VESSEL A smoothly when overshot so player can immediately retry
    if (!this.isActive && this.isOvershot) {
      this.targetFillLevel = 0;
      this.isOvershot = false;
      this.isFull = false;
      this.fallingDrops = [];
      this.statusFlashTimer = 1.7;
      this.statusMessage = 'VESSEL A DRAINED — TRY AGAIN';
      return {
        toggled: true,
        active: false,
        inRange: true,
        matched: false,
        overshot: false,
        drained: true,
      };
    }

    this.isActive = !this.isActive;

    if (this.isActive) {
      this.activationPulse = 1;
      this.dripCharge = Math.max(this.dripCharge, 0.72);
      this.statusFlashTimer = 1.8;
      this.statusMessage = `FILLING A TO MATCH ${this.getTargetPercent()}%`;
      return {
        toggled: true,
        active: true,
        inRange: true,
        matched: false,
        overshot: false,
        drained: false,
      };
    }

    // Siphon paused — evaluate match against VESSEL B
    this.fallingDrops = [];
    if (this.isInMatchZone()) {
      this._lockVesselMatch();
      return {
        toggled: true,
        active: false,
        inRange: true,
        matched: true,
        overshot: false,
        drained: false,
      };
    }

    if (this.targetFillLevel > this.targetLevelB + this.matchTolerance) {
      this.isOvershot = true;
      this.statusFlashTimer = 2.4;
      this.statusMessage = `OVERSHOT ${this.getTargetPercent()}%! PRESS [E] TO DRAIN`;
      if (typeof this.onErrorFeedback === 'function') {
        this.onErrorFeedback('Overshot VESSEL B target! Press E / INTERACT to drain VESSEL A.');
      }
      return {
        toggled: true,
        active: false,
        inRange: true,
        matched: false,
        overshot: true,
        drained: false,
      };
    }

    this.statusFlashTimer = 1.6;
    this.statusMessage = `PAUSED (${this.getWaterPercent()}%) — TARGET ${this.getTargetPercent()}%`;
    return {
      toggled: true,
      active: false,
      inRange: true,
      matched: false,
      overshot: false,
      drained: false,
    };
  }

  _lockVesselMatch() {
    this.isActive = false;
    this.isMatched = true;
    this.isOvershot = false;
    this.targetFillLevel = this.targetLevelB;
    this.dripCharge = 0;
    this.matchBurstTimer = 1.4;
    this.statusFlashTimer = 2.6;
    this.statusMessage = `VESSELS MATCHED · ${this.getTargetPercent()}%`;

    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      this.magicParticles.push({
        xOffset: Math.cos(angle) * 8,
        yOffset: -36 + Math.sin(angle) * 4,
        vx: Math.cos(angle) * (20 + (i % 3) * 8),
        vy: -24 + Math.sin(angle) * 12,
        life: 0,
        maxLife: 0.9,
        radius: 1.8 + (i % 2),
        gold: i % 2 === 0,
      });
    }

    if (typeof this.onVesselsMatched === 'function') {
      this.onVesselsMatched();
    }
  }

  /**
   * Advance siphon flow, droplets, ripples, particles, and VESSEL A level.
   * @param {number} dt
   * @param {{x: number, y: number}} dockAnchor
   * @param {{x: number, y: number}} player
   */
  update(dt, dockAnchor, player) {
    this.elapsedTime += dt;

    if (dockAnchor) {
      this.x = dockAnchor.x + this.localX;
      this.y = dockAnchor.y + this.localY;
    }

    if (player) {
      const dx = Math.abs(player.x - this.x);
      const dy = Math.abs(player.y - this.y);
      this.isPlayerNear = dx <= this.interactRadius && dy <= 76;
    } else {
      this.isPlayerNear = false;
    }

    const easing = 1 - Math.exp(-dt * 10);
    this.leverBlend += ((this.isActive ? 1 : 0) - this.leverBlend) * easing;
    this.flowIntensity += ((this.isActive ? 1 : 0) - this.flowIntensity) * (1 - Math.exp(-dt * 6));
    this.fillLevel += (this.targetFillLevel - this.fillLevel) * (1 - Math.exp(-dt * 11));
    if (this.isMatched && Math.abs(this.fillLevel - this.targetLevelB) < 0.005) {
      this.fillLevel = this.targetLevelB;
    }

    if (this.activationPulse > 0) {
      this.activationPulse = Math.max(0, this.activationPulse - dt * 1.8);
    }
    if (this.matchBurstTimer > 0) {
      this.matchBurstTimer = Math.max(0, this.matchBurstTimer - dt);
    }
    if (this.statusFlashTimer > 0) {
      this.statusFlashTimer = Math.max(0, this.statusFlashTimer - dt);
    }

    const gearSpeed = 0.35 + this.flowIntensity * 4.6;
    this.gearAngle += gearSpeed * dt;

    if (this.flowIntensity > 0.02) {
      const beadSpeed = 0.72 * this.flowIntensity;
      for (let i = 0; i < this.pipeBeads.length; i++) {
        this.pipeBeads[i] = (this.pipeBeads[i] + beadSpeed * dt) % 1;
      }
    }

    if (this.isActive && !this.isFull && !this.isMatched) {
      this.dripCharge += dt * this.dripRate;
      if (this.dripCharge >= 1) {
        this.dripCharge -= 1;
        this.fallingDrops.push({
          xOffset: 0,
          yOffset: -52,
          vy: 48,
          radius: 3.0,
        });
      }
    } else {
      this.dripCharge = Math.max(0, this.dripCharge - dt * 2.4);
    }

    // Update falling droplets into VESSEL A (local x = 0)
    const vesselBottomY = -8;
    const maxWaterHeight = 38;
    const waterSurfaceY = vesselBottomY - this.fillLevel * maxWaterHeight;

    for (let i = this.fallingDrops.length - 1; i >= 0; i--) {
      const drop = this.fallingDrops[i];
      drop.vy += 450 * dt;
      drop.yOffset += drop.vy * dt;

      if (drop.yOffset >= waterSurfaceY) {
        this._spawnSplash(drop.xOffset, waterSurfaceY);
        this._spawnRipple(0);

        if (!this.isFull && !this.isMatched) {
          this.targetFillLevel = Math.min(1, this.targetFillLevel + this.dropFillAmount);
          if (typeof this.onDropletImpact === 'function') {
            this.onDropletImpact(this.targetFillLevel);
          }

          if (this.targetFillLevel >= 1) {
            this.isFull = true;
            this.isActive = false;
            this.isOvershot = true;
            this.dripCharge = 0;
            this.statusFlashTimer = 2.6;
            this.statusMessage = 'OVERFLOW! PRESS [E] TO DRAIN A';
            if (typeof this.onErrorFeedback === 'function') {
              this.onErrorFeedback('VESSEL A overflowed! Press E / INTERACT to drain and match 60%.');
            }
          }
        }
        this.fallingDrops.splice(i, 1);
      }
    }

    // Shimmer particles above vessels
    if ((this.isActive || this.isMatched) && this.fillLevel > 0.08 && this.magicParticles.length < 22) {
      if (Math.random() < dt * (this.isMatched ? 8 : 4.5)) {
        this.magicParticles.push({
          xOffset: (Math.random() - 0.5) * 22,
          yOffset: waterSurfaceY - 2,
          vx: (Math.random() - 0.5) * 14,
          vy: -18 - Math.random() * 20,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.45,
          radius: 1.3 + Math.random() * 1.4,
          gold: this.isMatched && Math.random() > 0.4,
        });
      }
    }

    for (const b of this.vesselBubbles) {
      b.progress = (b.progress + b.speed * (0.45 + this.flowIntensity * 0.9) * dt) % 1;
    }

    for (let i = this.surfaceRipples.length - 1; i >= 0; i--) {
      const r = this.surfaceRipples[i];
      r.age += dt;
      if (r.age >= r.maxAge) {
        this.surfaceRipples.splice(i, 1);
      }
    }

    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const s = this.splashes[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.splashes.splice(i, 1);
        continue;
      }
      s.xOffset += s.vx * dt;
      s.yOffset += s.vy * dt;
      s.vy += 130 * dt;
    }

    for (let i = this.magicParticles.length - 1; i >= 0; i--) {
      const m = this.magicParticles[i];
      m.life += dt;
      if (m.life >= m.maxLife) {
        this.magicParticles.splice(i, 1);
        continue;
      }
      m.xOffset += m.vx * dt + Math.sin(this.elapsedTime * 4 + i) * 6 * dt;
      m.yOffset += m.vy * dt;
    }
  }

  _spawnRipple(localX) {
    this.surfaceRipples.push({
      xOffset: localX,
      age: 0,
      maxAge: 0.65,
      amplitude: 2.3,
    });
  }

  _spawnSplash(xOffset, yOffset) {
    for (let i = 0; i < 5; i++) {
      const dir = i % 2 === 0 ? -1 : 1;
      this.splashes.push({
        xOffset,
        yOffset,
        vx: dir * (10 + i * 4.5),
        vy: -24 - (i % 3) * 11,
        life: 0,
        maxLife: 0.34,
        radius: 1.5,
      });
    }
  }

  /**
   * Cubic Bezier siphon pipe from pump (-46, -55) to VESSEL A nozzle (0, -56).
   * @private
   */
  _evalSiphonTube(t) {
    const p0x = -46;
    const p0y = -55;
    const p1x = -42;
    const p1y = -98;
    const p2x = -4;
    const p2y = -98;
    const p3x = 0;
    const p3y = -56;

    const mt = 1 - t;
    const mt2 = mt * mt;
    const t2 = t * t;
    return {
      x: mt2 * mt * p0x + 3 * mt2 * t * p1x + 3 * mt * t2 * p2x + t2 * t * p3x,
      y: mt2 * mt * p0y + 3 * mt2 * t * p1y + 3 * mt * t2 * p2y + t2 * t * p3y,
    };
  }

  /**
   * Render pedestal, siphon pump, conduit pipe, VESSEL A, VESSEL B, labels, and prompt.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    if (this.isPlayerNear || this.isActive || this.isMatched) {
      const auraPulse = 0.55 + 0.45 * Math.sin(this.elapsedTime * 3.4);
      const auraAlpha = this.isMatched
        ? 0.25 + auraPulse * 0.1
        : (this.isActive ? 0.2 + auraPulse * 0.1 : 0.14 + auraPulse * 0.08);
      const aura = ctx.createRadialGradient(0, -28, 14, 0, -28, 92);
      aura.addColorStop(0, this.isMatched
        ? `rgba(240, 206, 134, ${auraAlpha.toFixed(3)})`
        : `rgba(120, 242, 248, ${auraAlpha.toFixed(3)})`);
      aura.addColorStop(1, 'rgba(120, 242, 248, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -28, 92, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.activationPulse > 0) {
      const progress = 1 - this.activationPulse;
      ctx.strokeStyle = `rgba(148, 248, 255, ${(this.activationPulse * 0.75).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(-46, -34, 18 + progress * 48, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (this.matchBurstTimer > 0) {
      const norm = this.matchBurstTimer / 1.4;
      const expand = (1 - norm) * 56;
      ctx.strokeStyle = `rgba(246, 224, 152, ${(norm * 0.85).toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(23, -28, 22 + expand, 0, Math.PI * 2);
      ctx.stroke();
    }

    this._renderPedestal(ctx);
    this._renderSiphonPipe(ctx);
    this._renderPumpMechanism(ctx);
    this._renderDroplets(ctx);

    // Subtle proximity highlight ring around pump when player approaches
    if (this.isPlayerNear && !this.isMatched) {
      const ringPulse = 0.55 + 0.45 * Math.sin(this.elapsedTime * 4.5);
      ctx.save();
      ctx.strokeStyle = `rgba(148, 248, 255, ${(0.35 + ringPulse * 0.35).toFixed(2)})`;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.roundRect(-63, -58, 34, 54, 8);
      ctx.stroke();
      ctx.restore();
    }

    // VESSEL A (x = 0) and VESSEL B (x = 46)
    const inMatchZone = this.isInMatchZone();
    this._renderVesselUnit(ctx, 0, 'VESSEL A', this.fillLevel, this.isMatched || (this.isActive && inMatchZone), true);
    this._renderVesselUnit(ctx, 46, 'VESSEL B', this.targetLevelB, this.isMatched, false);

    // Target alignment guide bridging VESSEL B's waterline onto VESSEL A
    const targetLineY = -7 - this.targetLevelB * 38;
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = this.isMatched || inMatchZone
      ? 'rgba(255, 232, 152, 0.92)'
      : 'rgba(230, 195, 135, 0.55)';
    ctx.lineWidth = this.isMatched || inMatchZone ? 1.5 : 1.1;
    ctx.beginPath();
    ctx.moveTo(-13, targetLineY);
    ctx.lineTo(32, targetLineY);
    ctx.stroke();
    ctx.restore();

    // Brass balance conduit linking VESSEL A and VESSEL B & SIPHON label
    ctx.fillStyle = this.isMatched ? '#8ef6fc' : '#9c7844';
    ctx.fillRect(14, -14, 18, 4);
    this._renderTagBadge(ctx, -46, 12, 'SIPHON', this.isActive ? '#a8f8fd' : '#e6d3ad');

    this._renderMagicParticles(ctx);
    this._renderPrompt(ctx);

    ctx.restore();
  }

  _renderPedestal(ctx) {
    const stoneGrad = ctx.createLinearGradient(0, -6, 0, 8);
    stoneGrad.addColorStop(0, '#445d74');
    stoneGrad.addColorStop(1, '#223346');
    ctx.fillStyle = stoneGrad;
    ctx.beginPath();
    ctx.roundRect(-68, -6, 136, 12, 4);
    ctx.fill();

    ctx.fillStyle = '#c49b5c';
    ctx.fillRect(-64, -7, 128, 2.5);
  }

  _renderSiphonPipe(ctx) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(148, 218, 236, 0.36)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-46, -55);
    ctx.bezierCurveTo(-42, -98, -4, -98, 0, -56);
    ctx.stroke();

    ctx.strokeStyle = this.isActive
      ? 'rgba(92, 226, 242, 0.44)'
      : 'rgba(42, 86, 114, 0.28)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-46, -55);
    ctx.bezierCurveTo(-42, -98, -4, -98, 0, -56);
    ctx.stroke();

    if (this.flowIntensity > 0.03) {
      for (const t of this.pipeBeads) {
        const pt = this._evalSiphonTube(t);
        const beadGlow = ctx.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, 7.5);
        beadGlow.addColorStop(0, `rgba(218, 254, 255, ${(0.95 * this.flowIntensity).toFixed(2)})`);
        beadGlow.addColorStop(0.5, `rgba(110, 238, 248, ${(0.6 * this.flowIntensity).toFixed(2)})`);
        beadGlow.addColorStop(1, 'rgba(110, 238, 248, 0)');
        ctx.fillStyle = beadGlow;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 7.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(210, 254, 255, ${(0.9 * this.flowIntensity).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.strokeStyle = 'rgba(235, 250, 255, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-45, -58);
    ctx.bezierCurveTo(-40, -95, -6, -95, -1, -59);
    ctx.stroke();

    ctx.fillStyle = '#dfb56e';
    ctx.beginPath();
    ctx.roundRect(-52, -59, 12, 6, 2);
    ctx.roundRect(-6, -60, 12, 6, 2);
    ctx.fill();

    ctx.fillStyle = '#b98c49';
    ctx.beginPath();
    ctx.moveTo(-3, -54);
    ctx.lineTo(3, -54);
    ctx.lineTo(1, -49);
    ctx.lineTo(-1, -49);
    ctx.closePath();
    ctx.fill();
  }

  _renderPumpMechanism(ctx) {
    ctx.save();
    ctx.translate(-46, -7);

    const housingGrad = ctx.createLinearGradient(-15, -45, 15, 0);
    housingGrad.addColorStop(0, '#c89b58');
    housingGrad.addColorStop(0.5, '#8c6434');
    housingGrad.addColorStop(1, '#5c3f22');
    ctx.fillStyle = housingGrad;
    ctx.beginPath();
    ctx.roundRect(-14, -42, 28, 42, 5);
    ctx.fill();

    ctx.fillStyle = '#0d2236';
    ctx.beginPath();
    ctx.roundRect(-8, -36, 16, 26, 4);
    ctx.fill();

    const coreAlpha = 0.38 + this.flowIntensity * 0.52;
    const chamberGrad = ctx.createLinearGradient(0, -36, 0, -10);
    chamberGrad.addColorStop(0, `rgba(148, 248, 255, ${coreAlpha.toFixed(2)})`);
    chamberGrad.addColorStop(1, `rgba(42, 162, 198, ${(coreAlpha + 0.15).toFixed(2)})`);
    ctx.fillStyle = chamberGrad;
    ctx.beginPath();
    ctx.roundRect(-6.5, -34, 13, 22, 3);
    ctx.fill();

    // Spinning brass flywheel gear
    ctx.save();
    ctx.translate(-12, -22);
    ctx.rotate(this.gearAngle);
    ctx.fillStyle = '#e5be78';
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.fillRect(-1.5, -9, 3, 18);
    }
    ctx.fillStyle = '#734f29';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = this.isActive ? '#8ff4fa' : '#d6b172';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Pressure gauge dial
    ctx.fillStyle = '#eef5fa';
    ctx.beginPath();
    ctx.arc(8, -30, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6f4e2a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const needleAngle = -2.2 + this.flowIntensity * 2.4 + Math.sin(this.elapsedTime * 14) * 0.08 * this.flowIntensity;
    ctx.strokeStyle = '#c84b3e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(8, -30);
    ctx.lineTo(8 + Math.cos(needleAngle) * 4, -30 + Math.sin(needleAngle) * 4);
    ctx.stroke();

    // Interactive valve lever
    const leverAngle = -0.45 + this.leverBlend * 0.9;
    ctx.save();
    ctx.translate(14, -18);
    ctx.rotate(leverAngle);
    ctx.strokeStyle = '#dfb56e';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(10, -13);
    ctx.stroke();

    ctx.fillStyle = this.isActive ? '#8ef6fc' : '#f0b872';
    ctx.beginPath();
    ctx.arc(10, -13, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#e5be78';
    ctx.beginPath();
    ctx.roundRect(-11, -48, 22, 6, 2);
    ctx.fill();

    ctx.restore();
  }

  _evalSurfaceWave(wx, baseAmp, includeRipples) {
    let offset = Math.sin(this.elapsedTime * 4.2 + wx * 0.3) * baseAmp;
    if (includeRipples) {
      for (const r of this.surfaceRipples) {
        const progress = r.age / r.maxAge;
        const dist = Math.abs(wx - r.xOffset);
        const envelope = (1 - progress) * Math.exp(-dist * 0.12);
        offset += Math.cos(dist * 0.65 - r.age * 16) * r.amplitude * envelope;
      }
    }
    return offset;
  }

  _renderDroplets(ctx) {
    if (this.dripCharge > 0.15) {
      const swell = Math.min(1, this.dripCharge);
      ctx.fillStyle = 'rgba(176, 250, 255, 0.94)';
      ctx.beginPath();
      ctx.arc(0, -49 + swell * 2.5, 1.4 + swell * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const drop of this.fallingDrops) {
      ctx.save();
      ctx.translate(drop.xOffset, drop.yOffset);
      const dropGlow = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 7.5);
      dropGlow.addColorStop(0, 'rgba(218, 254, 255, 0.96)');
      dropGlow.addColorStop(1, 'rgba(104, 232, 246, 0)');
      ctx.fillStyle = dropGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#bbf9ff';
      ctx.beginPath();
      ctx.moveTo(0, -drop.radius * 1.65);
      ctx.quadraticCurveTo(drop.radius, 0, 0, drop.radius);
      ctx.quadraticCurveTo(-drop.radius, 0, 0, -drop.radius * 1.65);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  /**
   * Render a transparent labeled Clepsydra glass vessel (VESSEL A or VESSEL B).
   * @private
   */
  _renderVesselUnit(ctx, offsetX, label, level, highlightGold, isVesselA) {
    ctx.save();
    ctx.translate(offsetX, -7);

    // Transparent glass background
    const glassBackGrad = ctx.createLinearGradient(-14, -40, 14, 0);
    glassBackGrad.addColorStop(0, 'rgba(140, 212, 238, 0.14)');
    glassBackGrad.addColorStop(0.5, 'rgba(16, 48, 76, 0.2)');
    glassBackGrad.addColorStop(1, 'rgba(120, 204, 234, 0.16)');
    ctx.fillStyle = glassBackGrad;
    ctx.beginPath();
    ctx.roundRect(-14, -40, 28, 40, 5);
    ctx.fill();

    // Glowing water column
    const maxWaterH = 38;
    const waterH = Math.max(0, Math.min(1, level)) * maxWaterH;
    const surfaceY = -waterH;

    if (waterH > 0.5) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-13, -39, 26, 38, 4);
      ctx.clip();

      const waterGrad = ctx.createLinearGradient(0, surfaceY, 0, 0);
      if (isVesselA && this.isOvershot) {
        waterGrad.addColorStop(0, 'rgba(255, 168, 128, 0.92)');
        waterGrad.addColorStop(1, 'rgba(168, 56, 48, 0.92)');
      } else {
        waterGrad.addColorStop(0, 'rgba(148, 248, 255, 0.92)');
        waterGrad.addColorStop(0.45, 'rgba(66, 204, 234, 0.88)');
        waterGrad.addColorStop(1, 'rgba(24, 118, 162, 0.94)');
      }
      ctx.fillStyle = waterGrad;

      const baseAmp = isVesselA ? 0.55 + this.flowIntensity * 0.8 : 0.45;
      ctx.beginPath();
      ctx.moveTo(-14, 2);
      for (let wx = -14; wx <= 14; wx += 2) {
        ctx.lineTo(wx, surfaceY + this._evalSurfaceWave(wx, baseAmp, isVesselA));
      }
      ctx.lineTo(14, 2);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(222, 254, 255, 0.88)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let wx = -13; wx <= 13; wx += 2) {
        const wy = surfaceY + this._evalSurfaceWave(wx, baseAmp, isVesselA);
        if (wx === -13) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      if (isVesselA) {
        for (const r of this.surfaceRipples) {
          const progress = r.age / r.maxAge;
          const rx = 2 + progress * 11;
          const ry = rx * 0.28;
          ctx.strokeStyle = `rgba(224, 254, 255, ${((1 - progress) * 0.85).toFixed(2)})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(r.xOffset, surfaceY + 0.5, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = 'rgba(228, 254, 255, 0.72)';
        for (const b of this.vesselBubbles) {
          const by = -2 - b.progress * Math.max(2, waterH - 4);
          if (by > surfaceY + 2) {
            ctx.beginPath();
            ctx.arc(b.offsetX, by, b.radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }

    // Target alignment guide line on VESSEL A
    if (isVesselA && !this.isMatched) {
      const targetY = -this.targetLevelB * maxWaterH;
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = this.isInMatchZone() ? 'rgba(255, 232, 152, 0.95)' : 'rgba(230, 195, 135, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-13, targetY);
      ctx.lineTo(13, targetY);
      ctx.stroke();
      ctx.restore();
    }

    if (isVesselA) {
      for (const s of this.splashes) {
        const alpha = (1 - s.life / s.maxLife) * 0.9;
        ctx.fillStyle = `rgba(212, 254, 255, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.xOffset, s.yOffset + 7, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Glass frame & reflections
    ctx.strokeStyle = highlightGold
      ? 'rgba(242, 222, 162, 0.92)'
      : 'rgba(186, 240, 252, 0.68)';
    ctx.lineWidth = highlightGold ? 2 : 1.6;
    ctx.beginPath();
    ctx.roundRect(-14, -40, 28, 40, 5);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(-11, -37, 3.2, 34);

    // Brass base & open/capped crown
    ctx.fillStyle = '#d9b06a';
    ctx.beginPath();
    ctx.roundRect(-16, -3, 32, 5, 2);
    ctx.fill();

    ctx.fillStyle = '#c49650';
    ctx.beginPath();
    ctx.moveTo(-17, -43);
    ctx.lineTo(17, -43);
    ctx.lineTo(14, -38);
    ctx.lineTo(-14, -38);
    ctx.closePath();
    ctx.fill();

    // Clear Vessel Label (VESSEL A / VESSEL B) & Percentage Pill below
    const pct = Math.round(Math.max(0, Math.min(1, level)) * 100);
    this._renderTagBadge(
      ctx,
      0,
      12,
      label,
      highlightGold ? '#ffe8aa' : '#e2f4fc'
    );

    // Numerical percentage pill
    const pctText = `${pct}%`;
    ctx.font = '700 10px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const pw = 36;
    const ph = 16;
    ctx.fillStyle = 'rgba(5, 14, 28, 0.94)';
    ctx.strokeStyle = highlightGold
      ? 'rgba(240, 206, 134, 0.9)'
      : (isVesselA && this.isOvershot ? 'rgba(255, 132, 114, 0.88)' : 'rgba(128, 232, 244, 0.62)');
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-pw * 0.5, 21, pw, ph, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = highlightGold ? '#ffe8aa' : (isVesselA && this.isOvershot ? '#ffae9e' : '#aef6fc');
    ctx.fillText(pctText, 0, 29);

    ctx.restore();
  }

  _renderTagBadge(ctx, x, y, text, color) {
    ctx.save();
    ctx.font = '700 8.5px system-ui, -apple-system, sans-serif';
    const w = ctx.measureText(text).width + 10;
    const h = 14;
    ctx.fillStyle = 'rgba(5, 14, 28, 0.88)';
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, y - h * 0.5, w, h, 4);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  _renderMagicParticles(ctx) {
    if (this.magicParticles.length === 0) {
      return;
    }
    ctx.save();
    for (const m of this.magicParticles) {
      const alpha = (1 - m.life / m.maxLife) * 0.85;
      ctx.fillStyle = m.gold
        ? `rgba(255, 226, 148, ${alpha.toFixed(2)})`
        : `rgba(156, 248, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(m.xOffset, m.yOffset, m.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderPrompt(ctx) {
    const showPrompt = this.isPlayerNear || this.statusFlashTimer > 0;
    if (!showPrompt) {
      return;
    }

    const bob = Math.sin(this.elapsedTime * 3.2) * 2.5;
    const py = -114 + bob;
    let label;
    if (this.statusFlashTimer > 0) {
      label = this.statusMessage;
    } else if (this.isMatched) {
      label = `MATCHED (${this.getTargetPercent()}%) · OPEN GATE`;
    } else if (this.isOvershot) {
      label = `${this.actionHint} to drain Vessel A`;
    } else if (this.isActive && this.isInMatchZone()) {
      label = `${this.actionHint} now to match ${this.getTargetPercent()}%!`;
    } else {
      label = this.isActive
        ? `${this.actionHint} to pause at ${this.getTargetPercent()}%`
        : `${this.actionHint} · Fill Vessel A`;
    }

    ctx.save();
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    const textWidth = ctx.measureText(label).width;
    const boxW = textWidth + 24;
    const boxH = 24;

    ctx.fillStyle = 'rgba(7, 18, 34, 0.9)';
    ctx.strokeStyle = this.isMatched || (this.isActive && this.isInMatchZone())
      ? 'rgba(240, 206, 134, 0.92)'
      : (this.isOvershot ? 'rgba(255, 132, 114, 0.88)' : 'rgba(128, 244, 250, 0.82)');
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-boxW * 0.5, py - boxH * 0.5, boxW, boxH, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = this.isMatched || (this.isActive && this.isInMatchZone())
      ? '#ffe8aa'
      : (this.isOvershot ? '#ffb2a4' : '#a8f8fd');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, py + 0.5);
    ctx.restore();
  }
}
