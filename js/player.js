'use strict';

/**
 * HARPOON CLEPSYDRA
 * Playable fantasy skyfarer explorer character with original Canvas graphics,
 * smooth horizontal acceleration/deceleration, and animated idle/walk motion.
 */
class Player {
  /**
   * @param {Object} [config]
   * @param {number} [config.dockOffsetX=194] Horizontal offset from the hero dock anchor.
   * @param {number} [config.dockOffsetY=-24] Vertical offset from the hero dock anchor (pier top).
   */
  constructor(config = {}) {
    // Dock-anchored coordinates & world-space position
    this.dockOffsetX = config.dockOffsetX !== undefined ? config.dockOffsetX : 194;
    this.dockOffsetY = config.dockOffsetY !== undefined ? config.dockOffsetY : -24;
    this.x = 165 + this.dockOffsetX;
    this.y = 535 + this.dockOffsetY;

    // Kinematics & physics variables
    this.vx = 0;
    this.vy = 0;
    this.ax = 0;
    this.ay = 0;
    this.speed = 240;
    this.acceleration = 1850;
    this.deceleration = 1550;
    this.turnAcceleration = 2600;
    this.jumpForce = 460;
    this.gravity = 1100;

    // Collision bounds relative to (x, y) bottom-center feet anchor
    this.width = 42;
    this.height = 76;
    this.hitbox = {
      offsetX: -21,
      offsetY: -76,
      width: 42,
      height: 76,
    };

    // Character state flags
    this.facing = 1; // 1 = right, -1 = left
    this.isGrounded = true;
    this.isMoving = false;
    this.state = 'idle';
    this.canMove = true;
    this.input = {
      left: false,
      right: false,
      jump: false,
    };

    // Animation timers
    this.idleTime = 0;
    this.walkCycle = 0;
    this.moveBlend = 0;
    this.blinkTimer = 0;
    this.blinkInterval = 3.6;
    this.blinkDuration = 0.14;
    this.isBlinking = false;
  }

  /**
   * Return world-space axis-aligned bounding box for collision checks.
   * @returns {{left: number, right: number, top: number, bottom: number, width: number, height: number}}
   */
  getBounds() {
    const left = this.x + this.hitbox.offsetX;
    const top = this.y + this.hitbox.offsetY;
    return {
      left,
      right: left + this.hitbox.width,
      top,
      bottom: top + this.hitbox.height,
      width: this.hitbox.width,
      height: this.hitbox.height,
    };
  }

  /**
   * Update horizontal movement input flags.
   * @param {'left' | 'right'} direction
   * @param {boolean} active
   */
  setMoveInput(direction, active) {
    if (direction === 'left' || direction === 'right') {
      this.input[direction] = Boolean(active);
    }
  }

  /**
   * Reset all active movement inputs (e.g., on blur or scene exit).
   */
  clearInput() {
    this.input.left = false;
    this.input.right = false;
    this.input.jump = false;
  }

  /**
   * Synchronize world position with the gently bobbing floating cloud dock.
   * @param {{x: number, y: number}} dockAnchor
   */
  syncToDock(dockAnchor) {
    if (!dockAnchor) {
      return;
    }
    this.x = dockAnchor.x + this.dockOffsetX;
    this.y = dockAnchor.y + this.dockOffsetY;
  }

  /**
   * Advance movement physics, platform/canvas boundary clamping, and animations.
   * @param {number} dt Delta time in seconds.
   * @param {{x: number, y: number, platformMinLocalX?: number, platformMaxLocalX?: number, getSurfaceY?: function(number): number}} [dockAnchor]
   * @param {number} [worldWidth=1280] Virtual canvas width for edge clamping.
   */
  update(dt, dockAnchor, worldWidth = 1280) {
    this.idleTime += dt;
    this.blinkTimer += dt;

    if (this.blinkTimer >= this.blinkInterval) {
      this.blinkTimer -= this.blinkInterval;
    }
    this.isBlinking = this.blinkTimer < this.blinkDuration;

    // Horizontal input direction (-1, 0, or 1)
    const moveDir = this.canMove
      ? (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0)
      : 0;

    if (moveDir !== 0) {
      this.facing = moveDir;
      const targetVx = moveDir * this.speed;
      const reversing = this.vx !== 0 && Math.sign(this.vx) !== moveDir;
      const accel = reversing ? this.turnAcceleration : this.acceleration;
      this.ax = moveDir * accel;
      this.vx = this._moveToward(this.vx, targetVx, accel * dt);
    } else {
      this.ax = 0;
      this.vx = this._moveToward(this.vx, 0, this.deceleration * dt);
    }

    // Apply horizontal motion in dock-local space so platform parallax never drifts the player off
    this.dockOffsetX += this.vx * dt;

    // Clamp to both the starting platform edges and the virtual canvas edges
    const halfWidth = this.width * 0.5;
    const dockX = dockAnchor ? dockAnchor.x : 165;
    const platformMin = dockAnchor && dockAnchor.platformMinLocalX !== undefined
      ? dockAnchor.platformMinLocalX
      : -145;
    const platformMax = dockAnchor && dockAnchor.platformMaxLocalX !== undefined
      ? dockAnchor.platformMaxLocalX
      : 278;

    const minLocalX = Math.max(platformMin, halfWidth - dockX);
    const maxLocalX = Math.min(platformMax, worldWidth - halfWidth - dockX);

    if (this.dockOffsetX <= minLocalX) {
      this.dockOffsetX = minLocalX;
      if (this.vx < 0) {
        this.vx = 0;
      }
    } else if (this.dockOffsetX >= maxLocalX) {
      this.dockOffsetX = maxLocalX;
      if (this.vx > 0) {
        this.vx = 0;
      }
    }

    // Keep player grounded on the starting platform surface
    if (dockAnchor && typeof dockAnchor.getSurfaceY === 'function') {
      this.dockOffsetY = dockAnchor.getSurfaceY(this.dockOffsetX);
    }
    this.vy = 0;
    this.isGrounded = true;

    // Movement state & blended walk animation cycle
    const speedRatio = Math.min(1, Math.abs(this.vx) / this.speed);
    this.isMoving = Math.abs(this.vx) > 4;
    this.state = this.isMoving ? 'move' : 'idle';

    const blendEasing = 1 - Math.exp(-dt * 14);
    this.moveBlend += (speedRatio - this.moveBlend) * blendEasing;

    if (this.moveBlend > 0.02) {
      this.walkCycle += dt * (5.5 + 8.5 * this.moveBlend);
    } else {
      // Gently return walkCycle toward neutral stance when idle
      this.walkCycle = 0;
    }

    if (dockAnchor) {
      this.syncToDock(dockAnchor);
    }
  }

  /**
   * Move value toward target by at most maxDelta.
   * @private
   */
  _moveToward(current, target, maxDelta) {
    if (Math.abs(target - current) <= maxDelta) {
      return target;
    }
    return current + Math.sign(target - current) * maxDelta;
  }

  /**
   * Render the fantasy skyfarer explorer character at (this.x, this.y).
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    const move = this.moveBlend;
    const stride = Math.sin(this.walkCycle) * move;
    const stepBounce = Math.abs(Math.sin(this.walkCycle)) * 2.8 * move;

    const breath = Math.sin(this.idleTime * 2.5) * (1 - move * 0.6);
    const bodyBob = breath * 1.6 - stepBounce;
    const headBob = Math.sin(this.idleTime * 2.5 - 0.5) * 1.6 * (1 - move * 0.6) - stepBounce * 0.4;
    const headTilt = Math.sin(this.idleTime * 1.25) * 0.035 * (1 - move * 0.7) + 0.04 * move;
    const torsoLean = 0.065 * move;
    const staffBob = Math.sin(this.idleTime * 2.5 + 0.6) * 1.5 * (1 - move * 0.5) - stepBounce * 0.5;

    const windBoost = 1 + move * 1.15;
    const scarfWaveA = Math.sin(this.idleTime * 4.2 + this.walkCycle * 0.35) * 4.5 * windBoost;
    const scarfWaveB = Math.cos(this.idleTime * 3.6 + this.walkCycle * 0.35) * 5.5 * windBoost;
    const crystalPulse = 0.7 + 0.3 * Math.sin(this.idleTime * 3.2);

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.facing, 1);

    // Grounded contact shadow on the dock surface
    ctx.fillStyle = 'rgba(4, 10, 20, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 18 + move * 2, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flowing scarf tails fluttering behind the explorer
    this._renderScarfTails(ctx, bodyBob, scarfWaveA, scarfWaveB, move);

    // Legs & skyfarer boots with smooth walk stride
    this._renderBootsAndLegs(ctx, stride, move);

    // Upper body with subtle adventurous forward lean while moving
    ctx.save();
    ctx.translate(0, -18 + bodyBob);
    ctx.rotate(torsoLean);
    ctx.translate(0, 18 - bodyBob);

    this._renderTorso(ctx, bodyBob, crystalPulse);
    this._renderArmsAndStaff(ctx, bodyBob, staffBob, crystalPulse, stride, move);
    this._renderHeadAndHat(ctx, bodyBob + headBob, headTilt);
    ctx.restore();

    ctx.restore();
  }

  _renderScarfTails(ctx, bodyBob, waveA, waveB, move) {
    ctx.save();
    ctx.translate(0, bodyBob);

    const trailStretch = move * 8;
    const tailGrad = ctx.createLinearGradient(-34 - trailStretch, -44, -4, -30);
    tailGrad.addColorStop(0, '#c86f44');
    tailGrad.addColorStop(1, '#eaa05f');
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(-6, -42);
    ctx.quadraticCurveTo(-20 - trailStretch * 0.5, -40 + waveA * 0.5, -34 - trailStretch, -33 + waveA);
    ctx.quadraticCurveTo(-25 - trailStretch * 0.4, -26 + waveA * 0.7, -8, -34);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f2b472';
    ctx.beginPath();
    ctx.moveTo(-5, -43);
    ctx.quadraticCurveTo(-18 - trailStretch * 0.4, -46 + waveB * 0.4, -29 - trailStretch * 0.85, -42 + waveB);
    ctx.quadraticCurveTo(-18 - trailStretch * 0.3, -36 + waveB * 0.5, -6, -38);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  _renderBootsAndLegs(ctx, stride, move) {
    const leftSwingX = -stride * 7.5;
    const rightSwingX = stride * 7.5;
    const leftLiftY = -Math.max(0, -stride) * 4.2 * move;
    const rightLiftY = -Math.max(0, stride) * 4.2 * move;

    // Back leg + boot
    this._renderSingleLeg(ctx, -5.5 + leftSwingX, leftLiftY, -stride * 0.24, false);
    // Front leg + boot
    this._renderSingleLeg(ctx, 5.5 + rightSwingX, rightLiftY, stride * 0.24, true);
  }

  _renderSingleLeg(ctx, footX, footY, angle, isFront) {
    ctx.save();
    ctx.translate(footX, footY);
    ctx.rotate(angle);

    // Trouser leg
    ctx.fillStyle = isFront ? '#1c3249' : '#15273a';
    ctx.fillRect(-3.5, -22, 7, 13);

    // Leather boot
    const bootGrad = ctx.createLinearGradient(0, -13, 0, 0);
    bootGrad.addColorStop(0, isFront ? '#704935' : '#5e3d2c');
    bootGrad.addColorStop(1, '#3d251a');
    ctx.fillStyle = bootGrad;
    ctx.beginPath();
    ctx.roundRect(-4.5, -12, isFront ? 11 : 9.5, 12, [2, 4, 3, 2]);
    ctx.fill();

    // Boot cuff & brass buckle
    ctx.fillStyle = '#8b5e43';
    ctx.fillRect(-5, -13, 9.5, 3);
    ctx.fillStyle = '#e5be7a';
    ctx.fillRect(-1.5, -9, 3, 2);

    ctx.restore();
  }

  _renderTorso(ctx, bodyBob, crystalPulse) {
    ctx.save();
    ctx.translate(0, bodyBob);

    // Side satchel pouch peeking from hip
    ctx.fillStyle = '#5f3d2b';
    ctx.beginPath();
    ctx.roundRect(-14, -28, 8, 10, 2);
    ctx.fill();
    ctx.fillStyle = '#dfb56d';
    ctx.fillRect(-12, -24, 3, 2);

    // Adventurer tunic / flared coat
    const coatGrad = ctx.createLinearGradient(0, -45, 0, -18);
    coatGrad.addColorStop(0, '#2a6b8e');
    coatGrad.addColorStop(1, '#19415c');
    ctx.fillStyle = coatGrad;
    ctx.beginPath();
    ctx.moveTo(-9, -44);
    ctx.lineTo(9, -44);
    ctx.lineTo(13, -19);
    ctx.quadraticCurveTo(0, -16, -13, -19);
    ctx.closePath();
    ctx.fill();

    // Coat cream trim
    ctx.strokeStyle = 'rgba(232, 224, 206, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-12.5, -20);
    ctx.quadraticCurveTo(0, -17, 12.5, -20);
    ctx.stroke();

    // Leather belt
    ctx.fillStyle = '#4f3223';
    ctx.fillRect(-11, -30, 22, 4.5);

    // Brass Clepsydra hourglass belt buckle with cyan glow
    ctx.fillStyle = '#e6be78';
    ctx.beginPath();
    ctx.roundRect(-3.5, -31.5, 7, 7, 1.5);
    ctx.fill();
    ctx.fillStyle = `rgba(128, 244, 250, ${crystalPulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, -28, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Cozy neck scarf collar
    const collarGrad = ctx.createLinearGradient(-11, -46, 11, -38);
    collarGrad.addColorStop(0, '#df8a4e');
    collarGrad.addColorStop(1, '#f3b778');
    ctx.fillStyle = collarGrad;
    ctx.beginPath();
    ctx.roundRect(-11, -46, 22, 8, 4);
    ctx.fill();

    ctx.restore();
  }

  _renderArmsAndStaff(ctx, bodyBob, staffBob, crystalPulse, stride, move) {
    ctx.save();
    ctx.translate(0, bodyBob);

    // Back arm swings smoothly opposite to front leg while walking
    const backHandX = -11 + stride * 5.5;
    const backHandY = -23 - Math.abs(stride) * 1.5 * move;
    ctx.strokeStyle = '#1d4d6b';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -40);
    ctx.quadraticCurveTo(-13 + stride * 2.5, -32, backHandX, backHandY);
    ctx.stroke();
    ctx.fillStyle = '#f4ccb0';
    ctx.beginPath();
    ctx.arc(backHandX, backHandY, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Compact brass & cyan sky-harpoon staff held upright (tilts slightly when moving)
    const staffTilt = 0.14 * move + stride * 0.06;
    const handX = 15 - stride * 2.5;
    const handY = -30 + staffBob - bodyBob * 0.35;

    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(staffTilt);

    // Shaft centered around hand grasp
    ctx.strokeStyle = '#6f4b36';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-1, 24);
    ctx.lineTo(1, -28);
    ctx.stroke();

    // Brass collar fittings
    ctx.fillStyle = '#e5be78';
    ctx.fillRect(-2.2, -3, 4.4, 4);
    ctx.fillRect(-1.5, -30, 4.6, 5);

    // Glowing cyan crystal harpoon tip
    const tipGlow = ctx.createRadialGradient(1, -37, 1, 1, -37, 13 * crystalPulse);
    tipGlow.addColorStop(0, 'rgba(176, 252, 255, 0.95)');
    tipGlow.addColorStop(0.45, 'rgba(110, 232, 245, 0.45)');
    tipGlow.addColorStop(1, 'rgba(110, 232, 245, 0)');
    ctx.fillStyle = tipGlow;
    ctx.beginPath();
    ctx.arc(1, -37, 13 * crystalPulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#9ff4fa';
    ctx.beginPath();
    ctx.moveTo(1, -45);
    ctx.lineTo(5.5, -33);
    ctx.lineTo(1, -30);
    ctx.lineTo(-3.5, -33);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Front arm reaching across to clasp the staff
    ctx.strokeStyle = '#286486';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(8, -40);
    ctx.quadraticCurveTo(13, -34, handX, handY);
    ctx.stroke();

    ctx.fillStyle = '#f4ccb0';
    ctx.beginPath();
    ctx.arc(handX + 0.5, handY, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _renderHeadAndHat(ctx, offsetY, headTilt) {
    ctx.save();
    ctx.translate(0, -56 + offsetY);
    ctx.rotate(headTilt);

    // Back hair volume
    ctx.fillStyle = '#6a3c2c';
    ctx.beginPath();
    ctx.arc(-2, -1, 13.5, 0, Math.PI * 2);
    ctx.fill();

    // Face
    const skinGrad = ctx.createRadialGradient(-2, -2, 2, 0, 0, 13);
    skinGrad.addColorStop(0, '#fae0cb');
    skinGrad.addColorStop(1, '#ebbda0');
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.arc(1, 0, 12, 0, Math.PI * 2);
    ctx.fill();

    // Soft rosy cheeks
    ctx.fillStyle = 'rgba(232, 125, 118, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-3.5, 3.2, 2.6, 1.5, 0, 0, Math.PI * 2);
    ctx.ellipse(8.2, 3.2, 2.3, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute smile
    ctx.strokeStyle = '#8b4e43';
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(3.5, 3.8, 2.4, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // Expressive eyes with blink animation
    if (this.isBlinking) {
      ctx.strokeStyle = '#1b2436';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-2.5, -0.5);
      ctx.lineTo(1.2, -0.5);
      ctx.moveTo(5.6, -0.5);
      ctx.lineTo(9.1, -0.5);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#182438';
      ctx.beginPath();
      ctx.ellipse(-0.6, -0.6, 1.9, 2.5, 0, 0, Math.PI * 2);
      ctx.ellipse(7.2, -0.6, 1.8, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-1.1, -1.5, 0.85, 0, Math.PI * 2);
      ctx.arc(6.7, -1.5, 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wind-tousled hair bangs under hat brim
    ctx.fillStyle = '#7d4835';
    ctx.beginPath();
    ctx.moveTo(-10, -4);
    ctx.quadraticCurveTo(-5, -9, 1, -6);
    ctx.quadraticCurveTo(6, -10, 12, -5);
    ctx.quadraticCurveTo(5, -4, -10, -4);
    ctx.closePath();
    ctx.fill();

    // Adventurer skyfarer cap
    const hatGrad = ctx.createLinearGradient(0, -21, 0, -5);
    hatGrad.addColorStop(0, '#2e5878');
    hatGrad.addColorStop(1, '#1a364e');
    ctx.fillStyle = hatGrad;
    ctx.beginPath();
    ctx.arc(0, -8, 13.5, Math.PI * 0.96, Math.PI * 2.04);
    ctx.closePath();
    ctx.fill();

    // Cap brim
    ctx.fillStyle = '#533527';
    ctx.beginPath();
    ctx.ellipse(2, -7.5, 16.5, 3.6, -0.06, 0, Math.PI * 2);
    ctx.fill();

    // Hat feather accent
    ctx.fillStyle = '#78e6ec';
    ctx.beginPath();
    ctx.moveTo(-10, -11);
    ctx.quadraticCurveTo(-19, -18, -17, -23);
    ctx.quadraticCurveTo(-11, -18, -8, -12);
    ctx.closePath();
    ctx.fill();

    // Brass aviator goggles perched on the cap
    ctx.fillStyle = '#3f2a1f';
    ctx.fillRect(-11, -13.5, 22, 2.6);

    const goggleXs = [-2.2, 6.2];
    for (const gx of goggleXs) {
      ctx.fillStyle = '#e5be78';
      ctx.beginPath();
      ctx.arc(gx, -12.2, 4.1, 0, Math.PI * 2);
      ctx.fill();

      const lensGrad = ctx.createRadialGradient(gx - 1, -13.2, 0.5, gx, -12.2, 3);
      lensGrad.addColorStop(0, '#d6fbff');
      lensGrad.addColorStop(1, '#4ca6bd');
      ctx.fillStyle = lensGrad;
      ctx.beginPath();
      ctx.arc(gx, -12.2, 2.7, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
