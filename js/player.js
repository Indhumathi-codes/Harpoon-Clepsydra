'use strict';

/**
 * HARPOON CLEPSYDRA
 * Playable fantasy skyfarer explorer character with original Canvas graphics,
 * animated idle motion, and state prepared for future movement/collision.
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

    // Kinematics & physics variables prepared for future movement/collision
    this.vx = 0;
    this.vy = 0;
    this.ax = 0;
    this.ay = 0;
    this.speed = 220;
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
    this.canMove = false;
    this.input = {
      left: false,
      right: false,
      jump: false,
    };

    // Idle animation timers
    this.idleTime = 0;
    this.blinkTimer = 0;
    this.blinkInterval = 3.6;
    this.blinkDuration = 0.14;
    this.isBlinking = false;
  }

  /**
   * Return world-space axis-aligned bounding box for future collision checks.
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
   * Advance idle animation timers (breathing, scarf flutter, eye blinking).
   * @param {number} dt Delta time in seconds.
   * @param {{x: number, y: number}} [dockAnchor]
   */
  update(dt, dockAnchor) {
    this.idleTime += dt;
    this.blinkTimer += dt;

    if (this.blinkTimer >= this.blinkInterval) {
      this.blinkTimer -= this.blinkInterval;
    }
    this.isBlinking = this.blinkTimer < this.blinkDuration;

    if (dockAnchor) {
      this.syncToDock(dockAnchor);
    }
  }

  /**
   * Render the fantasy skyfarer explorer character at (this.x, this.y).
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    const breath = Math.sin(this.idleTime * 2.5);
    const bodyBob = breath * 1.6;
    const headBob = Math.sin(this.idleTime * 2.5 - 0.5) * 1.8;
    const headTilt = Math.sin(this.idleTime * 1.25) * 0.035;
    const staffBob = Math.sin(this.idleTime * 2.5 + 0.6) * 1.5;
    const scarfWaveA = Math.sin(this.idleTime * 4.2) * 4.5;
    const scarfWaveB = Math.cos(this.idleTime * 3.6) * 5.5;
    const crystalPulse = 0.7 + 0.3 * Math.sin(this.idleTime * 3.2);

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.facing, 1);

    // Grounded contact shadow on the wooden dock planks
    ctx.fillStyle = 'rgba(4, 10, 20, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 18, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flowing scarf tails fluttering behind the explorer
    this._renderScarfTails(ctx, bodyBob, scarfWaveA, scarfWaveB);

    // Legs & skyfarer boots (planted on the dock)
    this._renderBootsAndLegs(ctx);

    // Explorer coat / tunic & clepsydra belt
    this._renderTorso(ctx, bodyBob, crystalPulse);

    // Left resting arm & right arm holding compact brass harpoon-staff
    this._renderArmsAndStaff(ctx, bodyBob, staffBob, crystalPulse);

    // Head, expressive face, hair tufts, hat & brass goggles
    this._renderHeadAndHat(ctx, bodyBob + headBob, headTilt);

    ctx.restore();
  }

  _renderScarfTails(ctx, bodyBob, waveA, waveB) {
    ctx.save();
    ctx.translate(0, bodyBob);

    // Lower trailing scarf ribbon
    const tailGrad = ctx.createLinearGradient(-34, -44, -4, -30);
    tailGrad.addColorStop(0, '#c86f44');
    tailGrad.addColorStop(1, '#eaa05f');
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(-6, -42);
    ctx.quadraticCurveTo(-20, -40 + waveA * 0.5, -34, -33 + waveA);
    ctx.quadraticCurveTo(-25, -26 + waveA * 0.7, -8, -34);
    ctx.closePath();
    ctx.fill();

    // Upper shorter scarf ribbon
    ctx.fillStyle = '#f2b472';
    ctx.beginPath();
    ctx.moveTo(-5, -43);
    ctx.quadraticCurveTo(-18, -46 + waveB * 0.4, -29, -42 + waveB);
    ctx.quadraticCurveTo(-18, -36 + waveB * 0.5, -6, -38);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  _renderBootsAndLegs(ctx) {
    // Trousers
    ctx.fillStyle = '#182b3f';
    ctx.fillRect(-9, -22, 7, 13);
    ctx.fillRect(2, -22, 7, 13);

    // Leather skyfarer boots
    const bootGrad = ctx.createLinearGradient(0, -13, 0, 0);
    bootGrad.addColorStop(0, '#6a4532');
    bootGrad.addColorStop(1, '#3d251a');
    ctx.fillStyle = bootGrad;

    // Back (left) boot
    ctx.beginPath();
    ctx.roundRect(-10, -12, 8, 12, [2, 2, 3, 3]);
    ctx.fill();
    // Front (right) boot with toe cap
    ctx.beginPath();
    ctx.roundRect(1, -12, 11, 12, [2, 4, 3, 2]);
    ctx.fill();

    // Boot cuffs & brass buckles
    ctx.fillStyle = '#8b5e43';
    ctx.fillRect(-10.5, -13, 9, 3);
    ctx.fillRect(0.5, -13, 9.5, 3);

    ctx.fillStyle = '#e5be7a';
    ctx.fillRect(-7, -9, 3, 2);
    ctx.fillRect(4, -9, 3, 2);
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

    // Coat cream trim & center placket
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

  _renderArmsAndStaff(ctx, bodyBob, staffBob, crystalPulse) {
    ctx.save();
    ctx.translate(0, bodyBob);

    // Back arm resting gently at side
    ctx.strokeStyle = '#1d4d6b';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -40);
    ctx.quadraticCurveTo(-13, -32, -11, -24);
    ctx.stroke();
    ctx.fillStyle = '#f4ccb0';
    ctx.beginPath();
    ctx.arc(-11, -23, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Compact brass & cyan sky-harpoon staff held upright on right
    ctx.save();
    ctx.translate(15, staffBob - bodyBob * 0.35);

    // Wooden & brass shaft resting near the dock planks
    ctx.strokeStyle = '#6f4b36';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.lineTo(2, -58);
    ctx.stroke();

    // Brass collar fittings
    ctx.fillStyle = '#e5be78';
    ctx.fillRect(-1.2, -32, 4.4, 4);
    ctx.fillRect(-0.8, -59, 4.6, 5);

    // Glowing cyan crystal harpoon tip
    const tipGlow = ctx.createRadialGradient(2, -66, 1, 2, -66, 13 * crystalPulse);
    tipGlow.addColorStop(0, 'rgba(176, 252, 255, 0.95)');
    tipGlow.addColorStop(0.45, 'rgba(110, 232, 245, 0.45)');
    tipGlow.addColorStop(1, 'rgba(110, 232, 245, 0)');
    ctx.fillStyle = tipGlow;
    ctx.beginPath();
    ctx.arc(2, -66, 13 * crystalPulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#9ff4fa';
    ctx.beginPath();
    ctx.moveTo(2, -74);
    ctx.lineTo(6.5, -62);
    ctx.lineTo(2, -59);
    ctx.lineTo(-2.5, -62);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Front arm reaching across to clasp the staff
    ctx.strokeStyle = '#286486';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(8, -40);
    ctx.quadraticCurveTo(13, -34, 15, -30 + staffBob - bodyBob * 0.35);
    ctx.stroke();

    // Hand
    ctx.fillStyle = '#f4ccb0';
    ctx.beginPath();
    ctx.arc(15.5, -30 + staffBob - bodyBob * 0.35, 3, 0, Math.PI * 2);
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
      // Eye bases
      ctx.fillStyle = '#182438';
      ctx.beginPath();
      ctx.ellipse(-0.6, -0.6, 1.9, 2.5, 0, 0, Math.PI * 2);
      ctx.ellipse(7.2, -0.6, 1.8, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Catchlights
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
