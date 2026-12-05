'use strict';

/**
 * HARPOON CLEPSYDRA
 * Interactive fantasy water-drip siphon machine and transparent Clepsydra collection vessel.
 */
class WaterSiphon {
  /**
   * @param {Object} [config]
   * @param {number} [config.localX=48] Center offset relative to the hero dock anchor.
   * @param {number} [config.localY=-22] Vertical offset relative to the hero dock anchor.
   * @param {function(number): void} [config.onDropletImpact] Callback when a droplet hits vessel water.
   * @param {function(): void} [config.onVesselFull] Callback when vessel reaches 100% capacity.
   */
  constructor(config = {}) {
    this.localX = config.localX !== undefined ? config.localX : 48;
    this.localY = config.localY !== undefined ? config.localY : -22;
    this.onDropletImpact = config.onDropletImpact || null;
    this.onVesselFull = config.onVesselFull || null;

    this.x = 165 + this.localX;
    this.y = 535 + this.localY;
    this.interactRadius = 82;

    // Collection & capacity state
    this.maxCapacity = 100;
    this.isActive = false;
    this.isFull = false;
    this.isPlayerNear = false;
    this.fillLevel = 0;
    this.targetFillLevel = 0;
    this.dropFillAmount = 0.04; // 25 droplets to reach 100% capacity

    // Mechanical & animation state
    this.leverBlend = 0;
    this.flowIntensity = 0;
    this.gearAngle = 0;
    this.dripCharge = 0;
    this.dripRate = 2.6;
    this.activationPulse = 0;
    this.fullBurstTimer = 0;
    this.statusFlashTimer = 0;
    this.statusMessage = '';
    this.elapsedTime = 0;

    // Particles & ripples
    this.pipeBeads = [0, 0.2, 0.4, 0.6, 0.8];
    this.fallingDrops = [];
    this.surfaceRipples = [];
    this.splashes = [];
    this.magicParticles = [];
    this.vesselBubbles = this._createBubbles(8);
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
   * Return rounded percentage [0..100] of collected water.
   * @returns {number}
   */
  getWaterPercent() {
    return Math.round(Math.max(0, Math.min(1, this.fillLevel)) * 100);
  }

  /**
   * Return numerical water amount in [0..maxCapacity].
   * @returns {number}
   */
  getWaterAmount() {
    return Math.round(Math.max(0, Math.min(1, this.fillLevel)) * this.maxCapacity);
  }

  /**
   * Activate or deactivate the siphon when the player is within interaction range.
   * Stops collection automatically once full capacity is reached.
   * @returns {{toggled: boolean, active: boolean, inRange: boolean, full: boolean}}
   */
  tryInteract() {
    if (!this.isPlayerNear) {
      this.statusFlashTimer = 1.6;
      this.statusMessage = 'Move closer to the Siphon';
      return { toggled: false, active: this.isActive, inRange: false, full: this.isFull };
    }

    if (this.isFull) {
      this.isActive = false;
      this.fullBurstTimer = Math.max(this.fullBurstTimer, 0.7);
      this.statusFlashTimer = 2.0;
      this.statusMessage = 'VESSEL FULL · 100%';
      return { toggled: false, active: false, inRange: true, full: true };
    }

    this.isActive = !this.isActive;
    if (this.isActive) {
      this.activationPulse = 1;
      this.dripCharge = Math.max(this.dripCharge, 0.7);
      this.statusFlashTimer = 1.7;
      this.statusMessage = 'SIPHON ACTIVATED';
    } else {
      this.statusFlashTimer = 1.4;
      this.statusMessage = 'SIPHON PAUSED';
    }
    return { toggled: true, active: this.isActive, inRange: true, full: false };
  }

  /**
   * Advance siphon mechanics, droplets, ripples, particles, and vessel water level.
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
    if (this.isFull && this.fillLevel > 0.995) {
      this.fillLevel = 1;
    }

    if (this.activationPulse > 0) {
      this.activationPulse = Math.max(0, this.activationPulse - dt * 1.8);
    }
    if (this.fullBurstTimer > 0) {
      this.fullBurstTimer = Math.max(0, this.fullBurstTimer - dt);
    }
    if (this.statusFlashTimer > 0) {
      this.statusFlashTimer = Math.max(0, this.statusFlashTimer - dt);
    }

    // Rotate brass flywheel gear smoothly
    const gearSpeed = 0.35 + this.flowIntensity * 4.6;
    this.gearAngle += gearSpeed * dt;

    // Advance luminous water beads along the curved glass siphon conduit
    if (this.flowIntensity > 0.02) {
      const beadSpeed = 0.72 * this.flowIntensity;
      for (let i = 0; i < this.pipeBeads.length; i++) {
        this.pipeBeads[i] = (this.pipeBeads[i] + beadSpeed * dt) % 1;
      }
    }

    // Continuously emit droplets while active and below maximum capacity
    if (this.isActive && !this.isFull) {
      this.dripCharge += dt * this.dripRate;
      if (this.dripCharge >= 1) {
        this.dripCharge -= 1;
        this.fallingDrops.push({
          xOffset: 30,
          yOffset: -52,
          vy: 48,
          radius: 3.1,
        });
      }
    } else {
      this.dripCharge = Math.max(0, this.dripCharge - dt * 2.4);
    }

    // Update falling droplets & trigger surface ripples + collection on impact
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

        if (!this.isFull) {
          this.targetFillLevel = Math.min(1, this.targetFillLevel + this.dropFillAmount);
          if (typeof this.onDropletImpact === 'function') {
            this.onDropletImpact(this.targetFillLevel);
          }

          if (this.targetFillLevel >= 1) {
            this._handleVesselReachedCapacity();
          }
        }
        this.fallingDrops.splice(i, 1);
      }
    }

    // Ambient gentle shimmer particles rising from glowing water
    if ((this.isActive || this.isFull) && this.fillLevel > 0.08 && this.magicParticles.length < 22) {
      if (Math.random() < dt * (this.isFull ? 9 : 4.5)) {
        this.magicParticles.push({
          xOffset: 30 + (Math.random() - 0.5) * 24,
          yOffset: waterSurfaceY - 2,
          vx: (Math.random() - 0.5) * 14,
          vy: -18 - Math.random() * 20,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.45,
          radius: 1.3 + Math.random() * 1.4,
          gold: this.isFull && Math.random() > 0.45,
        });
      }
    }

    // Update bubbles, ripples, splashes, and magical particles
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

  _handleVesselReachedCapacity() {
    this.isFull = true;
    this.isActive = false;
    this.targetFillLevel = 1;
    this.dripCharge = 0;
    this.fullBurstTimer = 1.4;
    this.statusFlashTimer = 2.6;
    this.statusMessage = 'VESSEL FULL · 100%';

    // Celebratory magical burst particles above the vessel crown
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      this.magicParticles.push({
        xOffset: 30 + Math.cos(angle) * 6,
        yOffset: -46 + Math.sin(angle) * 4,
        vx: Math.cos(angle) * (20 + (i % 3) * 10),
        vy: -24 + Math.sin(angle) * 14,
        life: 0,
        maxLife: 0.9 + (i % 3) * 0.2,
        radius: 1.8 + (i % 2) * 1.1,
        gold: i % 2 === 0,
      });
    }

    if (typeof this.onVesselFull === 'function') {
      this.onVesselFull();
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
   * Evaluate point along the cubic Bezier siphon tube in siphon-local coordinates.
   * @private
   */
  _evalSiphonTube(t) {
    const p0x = -30;
    const p0y = -55;
    const p1x = -26;
    const p1y = -98;
    const p2x = 28;
    const p2y = -98;
    const p3x = 30;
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
   * Render the siphon machine, curved glass conduit, transparent vessel, ripples, and indicators.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Subtle proximity / active / full aura
    if (this.isPlayerNear || this.isActive || this.isFull) {
      const auraPulse = 0.55 + 0.45 * Math.sin(this.elapsedTime * 3.4);
      const auraAlpha = this.isFull
        ? 0.26 + auraPulse * 0.1
        : (this.isActive ? 0.22 + auraPulse * 0.1 : 0.15 + auraPulse * 0.08);
      const aura = ctx.createRadialGradient(0, -28, 12, 0, -28, 76);
      aura.addColorStop(0, this.isFull
        ? `rgba(240, 206, 134, ${auraAlpha.toFixed(3)})`
        : `rgba(120, 242, 248, ${auraAlpha.toFixed(3)})`);
      aura.addColorStop(1, 'rgba(120, 242, 248, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -28, 76, 0, Math.PI * 2);
      ctx.fill();
    }

    // Expanding activation ring burst
    if (this.activationPulse > 0) {
      const progress = 1 - this.activationPulse;
      ctx.strokeStyle = `rgba(148, 248, 255, ${(this.activationPulse * 0.75).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(-30, -34, 18 + progress * 48, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Full-vessel celebratory shimmer burst
    if (this.fullBurstTimer > 0) {
      const norm = this.fullBurstTimer / 1.4;
      const expand = (1 - norm) * 58;
      ctx.strokeStyle = `rgba(246, 224, 152, ${(norm * 0.85).toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(30, -28, 18 + expand, 0, Math.PI * 2);
      ctx.stroke();
    }

    this._renderPedestal(ctx);
    this._renderSiphonPipe(ctx);
    this._renderPumpMechanism(ctx);
    this._renderDropletsAndVessel(ctx);
    this._renderMagicParticles(ctx);
    this._renderVesselNumericalReadout(ctx);
    this._renderPrompt(ctx);

    ctx.restore();
  }

  _renderPedestal(ctx) {
    const stoneGrad = ctx.createLinearGradient(0, -6, 0, 8);
    stoneGrad.addColorStop(0, '#445d74');
    stoneGrad.addColorStop(1, '#223346');
    ctx.fillStyle = stoneGrad;
    ctx.beginPath();
    ctx.roundRect(-52, -6, 104, 12, 4);
    ctx.fill();

    ctx.fillStyle = '#c49b5c';
    ctx.fillRect(-48, -7, 96, 2.5);
  }

  _renderSiphonPipe(ctx) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(148, 218, 236, 0.36)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-30, -55);
    ctx.bezierCurveTo(-26, -98, 28, -98, 30, -56);
    ctx.stroke();

    ctx.strokeStyle = this.isActive
      ? 'rgba(92, 226, 242, 0.44)'
      : 'rgba(42, 86, 114, 0.28)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-30, -55);
    ctx.bezierCurveTo(-26, -98, 28, -98, 30, -56);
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
    ctx.moveTo(-29, -58);
    ctx.bezierCurveTo(-24, -95, 26, -95, 29, -59);
    ctx.stroke();

    ctx.fillStyle = '#dfb56e';
    ctx.beginPath();
    ctx.roundRect(-36, -59, 12, 6, 2);
    ctx.roundRect(24, -60, 12, 6, 2);
    ctx.fill();

    ctx.fillStyle = '#b98c49';
    ctx.beginPath();
    ctx.moveTo(27, -54);
    ctx.lineTo(33, -54);
    ctx.lineTo(31, -49);
    ctx.lineTo(29, -49);
    ctx.closePath();
    ctx.fill();
  }

  _renderPumpMechanism(ctx) {
    ctx.save();
    ctx.translate(-30, -7);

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

  /**
   * Compute surface wave offset at vessel-local horizontal x from ambient slosh + droplet ripples.
   * @private
   */
  _evalSurfaceWave(wx, baseAmp) {
    let offset = Math.sin(this.elapsedTime * 4.2 + wx * 0.3) * baseAmp;
    for (const r of this.surfaceRipples) {
      const progress = r.age / r.maxAge;
      const dist = Math.abs(wx - r.xOffset);
      const envelope = (1 - progress) * Math.exp(-dist * 0.12);
      offset += Math.cos(dist * 0.65 - r.age * 16) * r.amplitude * envelope;
    }
    return offset;
  }

  _renderDropletsAndVessel(ctx) {
    // Swelling pendant droplet at nozzle tip
    if (this.dripCharge > 0.15) {
      const swell = Math.min(1, this.dripCharge);
      ctx.fillStyle = 'rgba(176, 250, 255, 0.94)';
      ctx.beginPath();
      ctx.arc(30, -49 + swell * 2.5, 1.4 + swell * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Falling water droplets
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

    // Transparent Glass Water Collection Vessel (x = 30)
    ctx.save();
    ctx.translate(30, -7);

    // Transparent back glass tint so background clouds/sky remain subtly visible through empty glass
    const glassBackGrad = ctx.createLinearGradient(-14, -40, 14, 0);
    glassBackGrad.addColorStop(0, 'rgba(140, 212, 238, 0.14)');
    glassBackGrad.addColorStop(0.5, 'rgba(16, 48, 76, 0.2)');
    glassBackGrad.addColorStop(1, 'rgba(120, 204, 234, 0.16)');
    ctx.fillStyle = glassBackGrad;
    ctx.beginPath();
    ctx.roundRect(-14, -40, 28, 40, 5);
    ctx.fill();

    // Glowing collected water inside the vessel
    const maxWaterH = 38;
    const waterH = this.fillLevel * maxWaterH;
    const surfaceY = -waterH;

    if (waterH > 0.5) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-13, -39, 26, 38, 4);
      ctx.clip();

      const waterGlow = ctx.createRadialGradient(0, surfaceY + waterH * 0.45, 2, 0, surfaceY + waterH * 0.45, 22);
      waterGlow.addColorStop(0, 'rgba(130, 246, 255, 0.42)');
      waterGlow.addColorStop(1, 'rgba(32, 138, 178, 0)');
      ctx.fillStyle = waterGlow;
      ctx.fillRect(-14, -40, 28, 40);

      const waterGrad = ctx.createLinearGradient(0, surfaceY, 0, 0);
      waterGrad.addColorStop(0, 'rgba(148, 248, 255, 0.92)');
      waterGrad.addColorStop(0.45, 'rgba(66, 204, 234, 0.88)');
      waterGrad.addColorStop(1, 'rgba(24, 118, 162, 0.94)');
      ctx.fillStyle = waterGrad;

      const baseAmp = 0.55 + this.flowIntensity * 0.8;
      ctx.beginPath();
      ctx.moveTo(-14, 2);
      for (let wx = -14; wx <= 14; wx += 2) {
        ctx.lineTo(wx, surfaceY + this._evalSurfaceWave(wx, baseAmp));
      }
      ctx.lineTo(14, 2);
      ctx.closePath();
      ctx.fill();

      // Glowing meniscus highlight curve along the top water surface
      ctx.strokeStyle = 'rgba(222, 254, 255, 0.88)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let wx = -13; wx <= 13; wx += 2) {
        const wy = surfaceY + this._evalSurfaceWave(wx, baseAmp);
        if (wx === -13) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      // Expanding concentric elliptical surface ripple rings
      for (const r of this.surfaceRipples) {
        const progress = r.age / r.maxAge;
        const rx = 2 + progress * 11;
        const ry = rx * 0.28;
        const alpha = (1 - progress) * 0.85;
        ctx.strokeStyle = `rgba(224, 254, 255, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(r.xOffset, surfaceY + 0.5, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Rising bubbles inside collected water
      ctx.fillStyle = 'rgba(228, 254, 255, 0.72)';
      for (const b of this.vesselBubbles) {
        const by = -2 - b.progress * Math.max(2, waterH - 4);
        if (by > surfaceY + 2) {
          ctx.beginPath();
          ctx.arc(b.offsetX, by, b.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Splash droplets on the water surface
    for (const s of this.splashes) {
      const alpha = (1 - s.life / s.maxLife) * 0.9;
      ctx.fillStyle = `rgba(212, 254, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.xOffset - 30, s.yOffset + 7, s.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Double-walled transparent glass outline & reflections
    ctx.strokeStyle = this.isFull
      ? 'rgba(242, 222, 162, 0.82)'
      : 'rgba(186, 240, 252, 0.68)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.roundRect(-14, -40, 28, 40, 5);
    ctx.stroke();

    // Specular glass reflections
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(-11, -37, 3.2, 34);
    ctx.fillStyle = 'rgba(210, 248, 255, 0.14)';
    ctx.fillRect(8.5, -36, 1.8, 32);

    // Brass graduation tick marks along glass
    ctx.strokeStyle = 'rgba(242, 218, 172, 0.68)';
    ctx.lineWidth = 1.1;
    for (let t = 1; t <= 3; t++) {
      const ty = -t * 9.5;
      ctx.beginPath();
      ctx.moveTo(-13, ty);
      ctx.lineTo(-6.5, ty);
      ctx.stroke();
    }

    // Brass base & open funnel crown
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

  _renderVesselNumericalReadout(ctx) {
    const pct = this.getWaterPercent();
    const label = this.isFull ? '100% FULL' : `${pct}%`;

    ctx.save();
    ctx.font = '700 10.5px system-ui, -apple-system, sans-serif';
    const w = Math.max(36, ctx.measureText(label).width + 12);
    const h = 18;
    const rx = 30;
    const ry = 16;

    ctx.fillStyle = 'rgba(7, 18, 34, 0.88)';
    ctx.strokeStyle = this.isFull
      ? 'rgba(240, 206, 134, 0.85)'
      : 'rgba(128, 232, 244, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(rx - w * 0.5, ry - h * 0.5, w, h, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = this.isFull ? '#ffe8aa' : '#aef6fc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, rx, ry + 0.5);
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
    } else if (this.isFull) {
      label = 'VESSEL FULL · 100%';
    } else {
      label = this.isActive ? '[E] PAUSE SIPHON' : '[E] ACTIVATE SIPHON';
    }

    ctx.save();
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    const textWidth = ctx.measureText(label).width;
    const boxW = textWidth + 24;
    const boxH = 24;

    ctx.fillStyle = 'rgba(7, 18, 34, 0.88)';
    ctx.strokeStyle = this.isFull
      ? 'rgba(240, 206, 134, 0.88)'
      : (this.isActive ? 'rgba(128, 244, 250, 0.82)' : 'rgba(230, 195, 135, 0.78)');
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-boxW * 0.5, py - boxH * 0.5, boxW, boxH, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = this.isFull ? '#ffe8aa' : (this.isActive ? '#a8f8fd' : '#f4e2bc');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, py + 0.5);
    ctx.restore();
  }
}
