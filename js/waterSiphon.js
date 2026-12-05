'use strict';

/**
 * HARPOON CLEPSYDRA
 * Interactive fantasy water-drip siphon machine and Clepsydra collection vessel.
 */
class WaterSiphon {
  /**
   * @param {Object} [config]
   * @param {number} [config.localX=48] Center offset relative to the hero dock anchor.
   * @param {number} [config.localY=-22] Vertical offset relative to the hero dock anchor.
   */
  constructor(config = {}) {
    this.localX = config.localX !== undefined ? config.localX : 48;
    this.localY = config.localY !== undefined ? config.localY : -22;

    this.x = 165 + this.localX;
    this.y = 535 + this.localY;
    this.interactRadius = 82;

    // Interactive & visual state
    this.isActive = false;
    this.isPlayerNear = false;
    this.fillLevel = 0.14; // Starting baseline water in vessel (0..1)
    this.fillRate = 0.085;
    this.leverBlend = 0;
    this.flowIntensity = 0;
    this.gearAngle = 0;
    this.dripCharge = 0;
    this.activationPulse = 0;
    this.statusFlashTimer = 0;
    this.statusMessage = '';
    this.elapsedTime = 0;

    // Animated droplets & splashes
    this.pipeBeads = [0, 0.2, 0.4, 0.6, 0.8];
    this.fallingDrops = [];
    this.splashes = [];
    this.vesselBubbles = this._createBubbles(7);
  }

  _createBubbles(count) {
    const bubbles = [];
    for (let i = 0; i < count; i++) {
      bubbles.push({
        offsetX: ((i * 37) % 18) - 9,
        progress: (i / count),
        speed: 0.38 + (i % 3) * 0.14,
        radius: 1.1 + (i % 2) * 0.7,
      });
    }
    return bubbles;
  }

  /**
   * Toggle the siphon on or off when the player is within interaction range.
   * @returns {{toggled: boolean, active: boolean, inRange: boolean}}
   */
  tryInteract() {
    if (!this.isPlayerNear) {
      this.statusFlashTimer = 1.6;
      this.statusMessage = 'Move closer to the Siphon';
      return { toggled: false, active: this.isActive, inRange: false };
    }

    this.isActive = !this.isActive;
    if (this.isActive) {
      this.activationPulse = 1;
      this.dripCharge = 0.65;
      this.statusFlashTimer = 1.8;
      this.statusMessage = 'SIPHON ACTIVATED';
    } else {
      this.statusFlashTimer = 1.4;
      this.statusMessage = 'SIPHON PAUSED';
    }
    return { toggled: true, active: this.isActive, inRange: true };
  }

  /**
   * Update dock synchronization, proximity, flow beads, falling droplets, and vessel fill.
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
    this.flowIntensity += ((this.isActive ? 1 : 0) - this.flowIntensity) * (1 - Math.exp(-dt * 5));

    if (this.activationPulse > 0) {
      this.activationPulse = Math.max(0, this.activationPulse - dt * 1.8);
    }
    if (this.statusFlashTimer > 0) {
      this.statusFlashTimer = Math.max(0, this.statusFlashTimer - dt);
    }

    // Rotate brass flywheel gear
    const gearSpeed = 0.35 + this.flowIntensity * 4.4;
    this.gearAngle += gearSpeed * dt;

    // Advance luminous water beads along the curved glass siphon conduit
    if (this.flowIntensity > 0.02) {
      const beadSpeed = 0.65 * this.flowIntensity;
      for (let i = 0; i < this.pipeBeads.length; i++) {
        this.pipeBeads[i] = (this.pipeBeads[i] + beadSpeed * dt) % 1;
      }
    }

    // Generate swelling and falling droplets from the nozzle when active
    if (this.isActive) {
      this.dripCharge += dt * 2.1;
      if (this.dripCharge >= 1) {
        this.dripCharge -= 1;
        this.fallingDrops.push({
          xOffset: 30,
          yOffset: -54,
          vy: 42,
          radius: 3.1,
        });
      }
    } else {
      this.dripCharge = Math.max(0, this.dripCharge - dt * 1.5);
    }

    // Update falling droplets & check collision with the vessel's internal water surface
    const vesselBottomY = -8;
    const maxWaterHeight = 38;
    const waterSurfaceY = vesselBottomY - this.fillLevel * maxWaterHeight;

    for (let i = this.fallingDrops.length - 1; i >= 0; i--) {
      const drop = this.fallingDrops[i];
      drop.vy += 420 * dt;
      drop.yOffset += drop.vy * dt;

      if (drop.yOffset >= waterSurfaceY) {
        this._spawnSplash(drop.xOffset, waterSurfaceY);
        if (this.isActive) {
          this.fillLevel = Math.min(1, this.fillLevel + this.fillRate * 0.42);
        }
        this.fallingDrops.splice(i, 1);
      }
    }

    // Smooth continuous fill contribution while stream is flowing
    if (this.isActive && this.fillLevel < 1) {
      this.fillLevel = Math.min(1, this.fillLevel + this.fillRate * 0.35 * dt);
    }

    // Update vessel bubbles
    for (const b of this.vesselBubbles) {
      b.progress = (b.progress + b.speed * (0.5 + this.flowIntensity * 0.9) * dt) % 1;
    }

    // Update splash ripples
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const s = this.splashes[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.splashes.splice(i, 1);
        continue;
      }
      s.xOffset += s.vx * dt;
      s.yOffset += s.vy * dt;
      s.vy += 120 * dt;
    }
  }

  _spawnSplash(xOffset, yOffset) {
    for (let i = 0; i < 4; i++) {
      const dir = i % 2 === 0 ? -1 : 1;
      this.splashes.push({
        xOffset,
        yOffset,
        vx: dir * (12 + i * 5),
        vy: -26 - (i % 2) * 14,
        life: 0,
        maxLife: 0.32,
        radius: 1.6,
      });
    }
  }

  /**
   * Evaluate point along the cubic Bezier siphon tube in siphon-local coordinates.
   * Pump outlet: (-30, -56) -> Nozzle: (30, -56)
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
   * Render the siphon machine, curved glass conduit, flowing droplets, collection vessel, and prompt.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Subtle proximity / active aura beneath the machinery
    if (this.isPlayerNear || this.isActive) {
      const auraPulse = 0.55 + 0.45 * Math.sin(this.elapsedTime * 3.4);
      const auraAlpha = this.isActive ? 0.24 + auraPulse * 0.1 : 0.16 + auraPulse * 0.08;
      const aura = ctx.createRadialGradient(0, -28, 12, 0, -28, 72);
      aura.addColorStop(0, `rgba(120, 242, 248, ${auraAlpha.toFixed(3)})`);
      aura.addColorStop(1, 'rgba(120, 242, 248, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -28, 72, 0, Math.PI * 2);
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

    // Shared carved stone & brass pedestal base
    this._renderPedestal(ctx);

    // Curved glass siphon conduit & flowing beads
    this._renderSiphonPipe(ctx);

    // Brass siphon pump & interactive valve lever (left side: x = -30)
    this._renderPumpMechanism(ctx);

    // Falling drip droplets & Clepsydra water collection vessel (right side: x = 30)
    this._renderDropletsAndVessel(ctx);

    // Contextual floating prompt / status feedback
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
    // Outer glass tube shadow/border
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(148, 218, 236, 0.36)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-30, -55);
    ctx.bezierCurveTo(-26, -98, 28, -98, 30, -56);
    ctx.stroke();

    // Inner glass tube core
    ctx.strokeStyle = this.isActive
      ? 'rgba(92, 226, 242, 0.42)'
      : 'rgba(42, 86, 114, 0.38)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-30, -55);
    ctx.bezierCurveTo(-26, -98, 28, -98, 30, -56);
    ctx.stroke();

    // Animated glowing water beads flowing through the pipe
    if (this.flowIntensity > 0.03) {
      for (const t of this.pipeBeads) {
        const pt = this._evalSiphonTube(t);
        const beadGlow = ctx.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, 7);
        beadGlow.addColorStop(0, `rgba(218, 254, 255, ${(0.95 * this.flowIntensity).toFixed(2)})`);
        beadGlow.addColorStop(0.5, `rgba(110, 238, 248, ${(0.6 * this.flowIntensity).toFixed(2)})`);
        beadGlow.addColorStop(1, 'rgba(110, 238, 248, 0)');
        ctx.fillStyle = beadGlow;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(210, 254, 255, ${(0.9 * this.flowIntensity).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Specular glass highlight along top arch
    ctx.strokeStyle = 'rgba(235, 250, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-29, -58);
    ctx.bezierCurveTo(-24, -95, 26, -95, 29, -59);
    ctx.stroke();

    // Brass pipe collar fittings & drip nozzle
    ctx.fillStyle = '#dfb56e';
    ctx.beginPath();
    ctx.roundRect(-36, -59, 12, 6, 2);
    ctx.roundRect(24, -60, 12, 6, 2);
    ctx.fill();

    // Tapered drip spout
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

    // Brass intake housing base
    const housingGrad = ctx.createLinearGradient(-15, -45, 15, 0);
    housingGrad.addColorStop(0, '#c89b58');
    housingGrad.addColorStop(0.5, '#8c6434');
    housingGrad.addColorStop(1, '#5c3f22');
    ctx.fillStyle = housingGrad;
    ctx.beginPath();
    ctx.roundRect(-14, -42, 28, 42, 5);
    ctx.fill();

    // Glowing glass siphon chamber window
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

    // Spinning brass flywheel gear on side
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

    // Pressure gauge dial on front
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

    // Brass top cap
    ctx.fillStyle = '#e5be78';
    ctx.beginPath();
    ctx.roundRect(-11, -48, 22, 6, 2);
    ctx.fill();

    ctx.restore();
  }

  _renderDropletsAndVessel(ctx) {
    // Swelling pendant drop at nozzle tip
    if (this.dripCharge > 0.15) {
      const swell = Math.min(1, this.dripCharge);
      ctx.fillStyle = 'rgba(164, 248, 255, 0.92)';
      ctx.beginPath();
      ctx.arc(30, -49 + swell * 2.5, 1.4 + swell * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Falling water droplets
    for (const drop of this.fallingDrops) {
      ctx.save();
      ctx.translate(drop.xOffset, drop.yOffset);
      const dropGlow = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 7);
      dropGlow.addColorStop(0, 'rgba(210, 254, 255, 0.95)');
      dropGlow.addColorStop(1, 'rgba(104, 232, 246, 0)');
      ctx.fillStyle = dropGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();

      // Teardrop silhouette
      ctx.fillStyle = '#b4f8ff';
      ctx.beginPath();
      ctx.moveTo(0, -drop.radius * 1.6);
      ctx.quadraticCurveTo(drop.radius, 0, 0, drop.radius);
      ctx.quadraticCurveTo(-drop.radius, 0, 0, -drop.radius * 1.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Water Collection Vessel (x = 30)
    ctx.save();
    ctx.translate(30, -7);

    // Vessel interior dark glass
    ctx.fillStyle = 'rgba(10, 26, 44, 0.72)';
    ctx.beginPath();
    ctx.roundRect(-14, -40, 28, 40, 5);
    ctx.fill();

    // Glowing collected water level inside the vessel
    const maxWaterH = 38;
    const waterH = Math.max(3, this.fillLevel * maxWaterH);
    const surfaceY = -waterH;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-13, -39, 26, 38, 4);
    ctx.clip();

    const waterGrad = ctx.createLinearGradient(0, surfaceY, 0, 0);
    waterGrad.addColorStop(0, 'rgba(136, 246, 252, 0.88)');
    waterGrad.addColorStop(0.5, 'rgba(72, 198, 224, 0.84)');
    waterGrad.addColorStop(1, 'rgba(32, 128, 168, 0.92)');
    ctx.fillStyle = waterGrad;

    const waveAmp = 1.2 + this.flowIntensity * 1.1;
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.lineTo(-14, surfaceY);
    for (let wx = -14; wx <= 14; wx += 4) {
      const wy = surfaceY + Math.sin(this.elapsedTime * 5 + wx * 0.35) * waveAmp;
      ctx.lineTo(wx, wy);
    }
    ctx.lineTo(14, 2);
    ctx.closePath();
    ctx.fill();

    // Rising bubbles inside collected water
    ctx.fillStyle = 'rgba(225, 254, 255, 0.65)';
    for (const b of this.vesselBubbles) {
      const by = -2 - b.progress * Math.max(2, waterH - 4);
      if (by > surfaceY + 2) {
        ctx.beginPath();
        ctx.arc(b.offsetX, by, b.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Splash particles on the water surface
    for (const s of this.splashes) {
      const alpha = (1 - s.life / s.maxLife) * 0.9;
      ctx.fillStyle = `rgba(205, 254, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.xOffset - 30, s.yOffset + 7, s.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glass frame, measurement tick marks, and brass collars
    ctx.strokeStyle = 'rgba(182, 236, 248, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-14, -40, 28, 40, 5);
    ctx.stroke();

    // Measurement ticks along glass
    ctx.strokeStyle = 'rgba(235, 214, 172, 0.55)';
    ctx.lineWidth = 1.1;
    for (let t = 1; t <= 3; t++) {
      const ty = -t * 9.5;
      ctx.beginPath();
      ctx.moveTo(-12, ty);
      ctx.lineTo(-6, ty);
      ctx.stroke();
    }

    // Specular vertical highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(-10, -37, 4, 34);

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

  _renderPrompt(ctx) {
    const showPrompt = this.isPlayerNear || this.statusFlashTimer > 0;
    if (!showPrompt) {
      return;
    }

    const bob = Math.sin(this.elapsedTime * 3.2) * 2.5;
    const py = -114 + bob;
    const label = this.statusFlashTimer > 0
      ? this.statusMessage
      : (this.isActive ? '[E] PAUSE SIPHON' : '[E] ACTIVATE SIPHON');

    ctx.save();
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    const textWidth = ctx.measureText(label).width;
    const boxW = textWidth + 24;
    const boxH = 24;

    ctx.fillStyle = 'rgba(7, 18, 34, 0.88)';
    ctx.strokeStyle = this.isActive
      ? 'rgba(128, 244, 250, 0.82)'
      : 'rgba(230, 195, 135, 0.78)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-boxW * 0.5, py - boxH * 0.5, boxW, boxH, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = this.isActive ? '#a8f8fd' : '#f4e2bc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, py + 0.5);
    ctx.restore();
  }
}
