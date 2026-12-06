'use strict';

/**
 * HARPOON CLEPSYDRA
 * Playable fantasy skyfarer explorer character with original Canvas graphics,
 * smooth horizontal movement, gravity/jumping physics, and platform collision.
 */
class Player {
  /**
   * @param {Object} [config]
   * @param {number} [config.dockOffsetX=194] Initial horizontal offset from the hero dock anchor.
   * @param {number} [config.dockOffsetY=-24] Initial vertical offset from the hero dock anchor.
   */
  constructor(config = {}) {
    this.spawnDockOffsetX = config.dockOffsetX !== undefined ? config.dockOffsetX : 165;
    this.spawnDockOffsetY = config.dockOffsetY !== undefined ? config.dockOffsetY : -24;
    this.onAbyssFall = config.onAbyssFall || null;

    this.x = 165 + this.spawnDockOffsetX;
    this.y = 535 + this.spawnDockOffsetY;

    // Kinematics & jumping physics
    this.vx = 0;
    this.vy = 0;
    this.ax = 0;
    this.ay = 0;
    this.speed = 240;
    this.acceleration = 2600;
    this.deceleration = 2400;
    this.turnAcceleration = 3600;
    this.jumpForce = 490;
    this.gravity = 1280;
    this.maxFallSpeed = 760;

    // Collision bounds relative to (x, y) bottom-center feet anchor
    this.width = 42;
    this.height = 76;
    this.footHalfWidth = 12;
    this.hitbox = {
      offsetX: -21,
      offsetY: -76,
      width: 42,
      height: 76,
    };

    // Character & platform grounding state
    this.facing = 1; // 1 = right, -1 = left
    this.isGrounded = true;
    this.isMoving = false;
    this.state = 'idle';
    this.canMove = false;
    this.groundedPlatformId = 'hero-dock';
    this.lastSafePlatformId = 'hero-dock';
    this.lastPlatformAnchorX = 165;
    this.invulnerabilityTimer = 0;
    this.isInvulnerable = false;

    this.input = {
      left: false,
      right: false,
      jump: false,
    };
    this.jumpJustPressed = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;

    // Animation & particle timers
    this.idleTime = 0;
    this.walkCycle = 0;
    this.moveBlend = 0;
    this.airBlend = 0;
    this.jumpStretchTimer = 0;
    this.landSquashTimer = 0;
    this.blinkTimer = 0;
    this.blinkInterval = 3.6;
    this.blinkDuration = 0.14;
    this.isBlinking = false;
    this.landingParticles = [];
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
   * Update jump input state without permitting unlimited air jumps.
   * @param {boolean} active
   */
  setJumpInput(active) {
    const next = Boolean(active);
    if (next && !this.input.jump && this.canMove) {
      this.jumpJustPressed = true;
      this.jumpBufferTimer = 0.11;
    }
    this.input.jump = next;
  }

  /**
   * Reset all active movement and jump inputs.
   */
  clearInput() {
    this.input.left = false;
    this.input.right = false;
    this.input.jump = false;
    this.jumpJustPressed = false;
    this.jumpBufferTimer = 0;
  }

  /**
   * Grant brief post-damage invulnerability.
   * @param {number} [duration=1.6]
   */
  triggerInvulnerability(duration = 1.6) {
    this.invulnerabilityTimer = Math.max(this.invulnerabilityTimer, duration);
    this.isInvulnerable = true;
  }

  /**
   * Return the player safely to the starting Cloud Dock platform.
   * @param {Array} platforms
   */
  respawnOnDock(platforms) {
    const dock = platforms && platforms.find((p) => p.id === 'hero-dock');
    const anchorX = dock ? dock.anchorX : 165;
    this.x = anchorX + this.spawnDockOffsetX;
    this.y = dock ? dock.getSurfaceY(this.x) : 535 + this.spawnDockOffsetY;
    this.vx = 0;
    this.vy = 0;
    this.isGrounded = true;
    this.groundedPlatformId = dock ? dock.id : 'hero-dock';
    this.lastSafePlatformId = this.groundedPlatformId;
    this.lastPlatformAnchorX = anchorX;
    this.state = 'idle';
    this.landSquashTimer = 0.14;
    this._spawnLandingDust(this.x, this.y);
  }

  /**
   * Place the player safely on a specific platform descriptor.
   * @param {Object} platform
   * @param {number} [offsetX=0]
   */
  respawnOnPlatform(platform, offsetX = 0) {
    if (!platform) {
      return;
    }
    const clampedX = Math.max(platform.left + 20, Math.min(platform.right - 20, platform.anchorX + offsetX));
    this.x = clampedX;
    this.y = platform.getSurfaceY(clampedX);
    this.vx = 0;
    this.vy = 0;
    this.isGrounded = true;
    this.groundedPlatformId = platform.id;
    this.lastSafePlatformId = platform.id;
    this.lastPlatformAnchorX = platform.anchorX;
    this.state = 'idle';
    this.landSquashTimer = 0.14;
    this._spawnLandingDust(this.x, this.y);
  }

  /**
   * Respawn safely on the last safe platform visited (or hero dock).
   * @param {Array} platforms
   */
  respawnAtLastSafe(platforms) {
    const safeId = this.lastSafePlatformId || 'hero-dock';
    const target = platforms && platforms.find((p) => p.id === safeId);
    if (!target || target.id === 'hero-dock') {
      const dock = platforms && platforms.find((p) => p.id === 'hero-dock');
      if (dock) {
        this.respawnOnDock(platforms);
      } else if (platforms && platforms.length > 0) {
        this.respawnOnPlatform(platforms[0], 0);
      }
      return;
    }
    this.x = target.id === 'step-1' ? target.anchorX - 36 : target.anchorX;
    this.y = target.getSurfaceY(this.x);
    this.vx = 0;
    this.vy = 0;
    this.isGrounded = true;
    this.groundedPlatformId = target.id;
    this.lastPlatformAnchorX = target.anchorX;
    this.state = 'idle';
    this.landSquashTimer = 0.14;
    this._spawnLandingDust(this.x, this.y);
  }

  /**
   * Advance movement physics, gravity, platform collisions, and animations.
   * @param {number} dt Delta time in seconds.
   * @param {Array<{id: string, anchorX: number, anchorY: number, left: number, right: number, getSurfaceY: function(number): number}>} [platforms=[]]
   * @param {number} [worldWidth=1280]
   * @param {number} [worldHeight=720]
   */
  update(dt, platforms = [], worldWidth = 1280, worldHeight = 720) {
    this.idleTime += dt;
    this.blinkTimer += dt;
    if (this.blinkTimer >= this.blinkInterval) {
      this.blinkTimer -= this.blinkInterval;
    }
    this.isBlinking = this.blinkTimer < this.blinkDuration;

    if (this.jumpStretchTimer > 0) {
      this.jumpStretchTimer = Math.max(0, this.jumpStretchTimer - dt);
    }
    if (this.landSquashTimer > 0) {
      this.landSquashTimer = Math.max(0, this.landSquashTimer - dt);
    }
    if (this.invulnerabilityTimer > 0) {
      this.invulnerabilityTimer = Math.max(0, this.invulnerabilityTimer - dt);
      this.isInvulnerable = this.invulnerabilityTimer > 0;
    } else {
      this.isInvulnerable = false;
    }
    this._updateLandingParticles(dt);

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }
    if (this.isGrounded) {
      this.coyoteTimer = 0.09;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    // Build quick lookup for the currently grounded platform
    let groundedPlatform = null;
    if (this.isGrounded && this.groundedPlatformId) {
      groundedPlatform = platforms.find((p) => p.id === this.groundedPlatformId) || null;
      if (groundedPlatform) {
        // Carry player smoothly with the platform's gentle parallax/hover motion
        this.x += groundedPlatform.anchorX - this.lastPlatformAnchorX;
        this.lastPlatformAnchorX = groundedPlatform.anchorX;
      } else {
        this.isGrounded = false;
        this.groundedPlatformId = null;
      }
    }

    // Horizontal acceleration and deceleration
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

    // Handle buffered + coyote-aware jump without permitting mid-air double jumps
    const wantsJump = this.jumpJustPressed || this.jumpBufferTimer > 0;
    const canCoyoteJump = this.isGrounded || this.coyoteTimer > 0;
    if (wantsJump && canCoyoteJump && this.canMove) {
      this.vy = -this.jumpForce;
      this.isGrounded = false;
      this.groundedPlatformId = null;
      groundedPlatform = null;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.jumpStretchTimer = 0.16;
      this.landSquashTimer = 0;
      this._spawnLandingDust(this.x, this.y);
    }
    this.jumpJustPressed = false;

    // Horizontal integration & canvas left/right boundary clamping
    const halfWidth = this.width * 0.5;
    this.x += this.vx * dt;
    if (this.x < halfWidth) {
      this.x = halfWidth;
      if (this.vx < 0) this.vx = 0;
    } else if (this.x > worldWidth - halfWidth) {
      this.x = worldWidth - halfWidth;
      if (this.vx > 0) this.vx = 0;
    }

    // Vertical grounding or gravity + swept platform landing collision
    if (this.isGrounded && groundedPlatform) {
      const overlapsHorizontally =
        this.x + this.footHalfWidth > groundedPlatform.left &&
        this.x - this.footHalfWidth < groundedPlatform.right;

      if (overlapsHorizontally) {
        this.y = groundedPlatform.getSurfaceY(this.x);
        this.vy = 0;
      } else {
        this.isGrounded = false;
        this.groundedPlatformId = null;
      }
    }

    if (!this.isGrounded) {
      const prevY = this.y;
      this.ay = this.gravity;
      this.vy = Math.min(this.maxFallSpeed, this.vy + this.gravity * dt);
      let nextY = this.y + this.vy * dt;

      // Top canvas ceiling clamp
      if (nextY - this.height < 0) {
        nextY = this.height;
        if (this.vy < 0) {
          this.vy = 0;
        }
      }

      // Swept top-surface collision prevents falling/tunneling through platforms
      let landedPlatform = null;
      let landedY = Infinity;

      if (this.vy >= 0) {
        for (const platform of platforms) {
          const overlapsX =
            this.x + this.footHalfWidth > platform.left &&
            this.x - this.footHalfWidth < platform.right;
          if (!overlapsX) {
            continue;
          }

          const surfaceY = platform.getSurfaceY(this.x);
          const crossedSurface = prevY <= surfaceY + 10 && nextY >= surfaceY - 2;
          if (crossedSurface && surfaceY < landedY) {
            landedY = surfaceY;
            landedPlatform = platform;
          }
        }
      }

      if (landedPlatform) {
        this.y = landedY;
        this.vy = 0;
        this.ay = 0;
        this.isGrounded = true;
        this.groundedPlatformId = landedPlatform.id;
        if (landedPlatform.id !== 'polarity-bridge' && landedPlatform.id !== 'l2-polarity-bridge') {
          this.lastSafePlatformId = landedPlatform.id;
        }
        this.lastPlatformAnchorX = landedPlatform.anchorX;
        this.landSquashTimer = 0.16;
        this.jumpStretchTimer = 0;
        this._spawnLandingDust(this.x, this.y);
      } else {
        this.y = nextY;
      }

      // Bottom sky-cloud safety net notifies game engine (for life deduction) or respawns safely
      if (this.y > worldHeight + 48) {
        if (typeof this.onAbyssFall === 'function') {
          this.onAbyssFall(platforms);
        } else {
          this.respawnAtLastSafe(platforms);
        }
      }
    }

    // Update animation state & smooth blend curves
    this.isMoving = Math.abs(this.vx) > 4;
    if (!this.isGrounded) {
      this.state = this.vy < 0 ? 'jump' : 'fall';
    } else {
      this.state = this.isMoving ? 'move' : 'idle';
    }

    const speedRatio = this.isGrounded ? Math.min(1, Math.abs(this.vx) / this.speed) : 0;
    const blendEasing = 1 - Math.exp(-dt * 14);
    this.moveBlend += (speedRatio - this.moveBlend) * blendEasing;
    this.airBlend += ((this.isGrounded ? 0 : 1) - this.airBlend) * blendEasing;

    if (this.moveBlend > 0.02 && this.isGrounded) {
      this.walkCycle += dt * (5.5 + 8.5 * this.moveBlend);
    } else {
      this.walkCycle = 0;
    }
  }

  _spawnLandingDust(x, y) {
    for (let i = 0; i < 6; i++) {
      const dir = i % 2 === 0 ? -1 : 1;
      const spread = 14 + (i * 9);
      this.landingParticles.push({
        x: x + dir * (4 + i * 2),
        y: y - 1,
        vx: dir * spread,
        vy: -12 - (i % 3) * 8,
        life: 0,
        maxLife: 0.34 + (i % 2) * 0.1,
        radius: 2.2 + (i % 3) * 1.1,
      });
    }
  }

  _updateLandingParticles(dt) {
    for (let i = this.landingParticles.length - 1; i >= 0; i--) {
      const p = this.landingParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.landingParticles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-dt * 4);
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
   * Render landing dust particles and the fantasy skyfarer explorer at (this.x, this.y).
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    this._renderLandingParticles(ctx);

    const move = this.moveBlend;
    const air = this.airBlend;
    const stride = Math.sin(this.walkCycle) * move;
    const stepBounce = Math.abs(Math.sin(this.walkCycle)) * 2.8 * move;

    // Squash & stretch for jump takeoff and landing recovery
    let scaleX = 1;
    let scaleY = 1;
    if (this.jumpStretchTimer > 0) {
      const t = this.jumpStretchTimer / 0.16;
      scaleX = 1 - 0.08 * t;
      scaleY = 1 + 0.1 * t;
    } else if (this.landSquashTimer > 0) {
      const t = Math.sin((this.landSquashTimer / 0.16) * Math.PI);
      scaleX = 1 + 0.14 * t;
      scaleY = 1 - 0.12 * t;
    }

    const breath = Math.sin(this.idleTime * 2.5) * (1 - move * 0.6) * (1 - air);
    const bodyBob = breath * 1.6 - stepBounce;
    const headBob = Math.sin(this.idleTime * 2.5 - 0.5) * 1.6 * (1 - move * 0.6) * (1 - air) - stepBounce * 0.4;
    const headTilt = Math.sin(this.idleTime * 1.25) * 0.035 * (1 - move * 0.7) * (1 - air) + 0.04 * move - (this.vy / this.jumpForce) * 0.08 * air;
    const torsoLean = 0.065 * move + (this.vy < 0 ? -0.05 : 0.06) * air;
    const staffBob = Math.sin(this.idleTime * 2.5 + 0.6) * 1.5 * (1 - move * 0.5) - stepBounce * 0.5;

    const windBoost = 1 + move * 1.15 + air * 1.3;
    const airScarfLift = Math.max(-10, Math.min(14, (this.vy / this.jumpForce) * 10)) * air;
    const scarfWaveA = Math.sin(this.idleTime * 4.2 + this.walkCycle * 0.35) * 4.5 * windBoost + airScarfLift;
    const scarfWaveB = Math.cos(this.idleTime * 3.6 + this.walkCycle * 0.35) * 5.5 * windBoost + airScarfLift * 0.85;
    const crystalPulse = 0.7 + 0.3 * Math.sin(this.idleTime * 3.2);

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.facing * scaleX, scaleY);
    if (this.isInvulnerable && Math.floor(this.invulnerabilityTimer * 14) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    // Subtle skyfarer rim halo so the explorer separates crisply from dark backgrounds
    const playerAura = ctx.createRadialGradient(0, -38, 6, 0, -38, 42);
    playerAura.addColorStop(0, 'rgba(156, 240, 252, 0.24)');
    playerAura.addColorStop(0.55, 'rgba(116, 208, 232, 0.08)');
    playerAura.addColorStop(1, 'rgba(116, 208, 232, 0)');
    ctx.fillStyle = playerAura;
    ctx.beginPath();
    ctx.arc(0, -38, 42, 0, Math.PI * 2);
    ctx.fill();

    // Contact shadow fades when jumping high above a platform
    const shadowAlpha = Math.max(0.12, 0.42 * (1 - air * 0.65));
    ctx.fillStyle = `rgba(4, 10, 20, ${shadowAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(0, 1, (18 + move * 2) * (1 - air * 0.25), 4.5 * (1 - air * 0.3), 0, 0, Math.PI * 2);
    ctx.fill();

    // Flowing scarf tails
    this._renderScarfTails(ctx, bodyBob, scarfWaveA, scarfWaveB, move + air * 0.6);

    // Legs & skyfarer boots (walk stride or tucked airborne pose)
    this._renderBootsAndLegs(ctx, stride, move, air);

    // Upper body
    ctx.save();
    ctx.translate(0, -18 + bodyBob);
    ctx.rotate(torsoLean);
    ctx.translate(0, 18 - bodyBob);

    this._renderTorso(ctx, bodyBob, crystalPulse);
    this._renderArmsAndStaff(ctx, bodyBob, staffBob, crystalPulse, stride, move, air);
    this._renderHeadAndHat(ctx, bodyBob + headBob, headTilt);
    ctx.restore();

    ctx.restore();
  }

  _renderLandingParticles(ctx) {
    if (this.landingParticles.length === 0) {
      return;
    }
    ctx.save();
    for (const p of this.landingParticles) {
      const alpha = (1 - p.life / p.maxLife) * 0.55;
      ctx.fillStyle = `rgba(196, 240, 248, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * (1 + (p.life / p.maxLife) * 0.8), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderScarfTails(ctx, bodyBob, waveA, waveB, energy) {
    ctx.save();
    ctx.translate(0, bodyBob);

    const trailStretch = energy * 8;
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

  _renderBootsAndLegs(ctx, stride, move, air) {
    const rising = this.vy < 0 ? 1 : 0;
    const airLeftY = air * (-3 - rising * 2);
    const airRightY = air * (-6 - rising * 3);
    const airLeftAngle = air * (rising ? 0.25 : 0.14);
    const airRightAngle = air * (rising ? -0.35 : -0.18);

    const leftSwingX = -stride * 7.5 * (1 - air) - air * 3;
    const rightSwingX = stride * 7.5 * (1 - air) + air * 3;
    const leftLiftY = -Math.max(0, -stride) * 4.2 * move * (1 - air) + airLeftY;
    const rightLiftY = -Math.max(0, stride) * 4.2 * move * (1 - air) + airRightY;

    this._renderSingleLeg(ctx, -5.5 + leftSwingX, leftLiftY, -stride * 0.24 * (1 - air) + airLeftAngle, false);
    this._renderSingleLeg(ctx, 5.5 + rightSwingX, rightLiftY, stride * 0.24 * (1 - air) + airRightAngle, true);
  }

  _renderSingleLeg(ctx, footX, footY, angle, isFront) {
    ctx.save();
    ctx.translate(footX, footY);
    ctx.rotate(angle);

    ctx.fillStyle = isFront ? '#1c3249' : '#15273a';
    ctx.fillRect(-3.5, -22, 7, 13);

    const bootGrad = ctx.createLinearGradient(0, -13, 0, 0);
    bootGrad.addColorStop(0, isFront ? '#704935' : '#5e3d2c');
    bootGrad.addColorStop(1, '#3d251a');
    ctx.fillStyle = bootGrad;
    ctx.beginPath();
    ctx.roundRect(-4.5, -12, isFront ? 11 : 9.5, 12, [2, 4, 3, 2]);
    ctx.fill();

    ctx.fillStyle = '#8b5e43';
    ctx.fillRect(-5, -13, 9.5, 3);
    ctx.fillStyle = '#e5be7a';
    ctx.fillRect(-1.5, -9, 3, 2);

    ctx.restore();
  }

  _renderTorso(ctx, bodyBob, crystalPulse) {
    ctx.save();
    ctx.translate(0, bodyBob);

    ctx.fillStyle = '#5f3d2b';
    ctx.beginPath();
    ctx.roundRect(-14, -28, 8, 10, 2);
    ctx.fill();
    ctx.fillStyle = '#dfb56d';
    ctx.fillRect(-12, -24, 3, 2);

    const coatGrad = ctx.createLinearGradient(0, -45, 0, -18);
    coatGrad.addColorStop(0, '#3684ad');
    coatGrad.addColorStop(1, '#1f4f6f');
    ctx.fillStyle = coatGrad;
    ctx.beginPath();
    ctx.moveTo(-9, -44);
    ctx.lineTo(9, -44);
    ctx.lineTo(13, -19);
    ctx.quadraticCurveTo(0, -16, -13, -19);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(186, 236, 250, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(248, 232, 198, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-12.5, -20);
    ctx.quadraticCurveTo(0, -17, 12.5, -20);
    ctx.stroke();

    ctx.fillStyle = '#4f3223';
    ctx.fillRect(-11, -30, 22, 4.5);

    ctx.fillStyle = '#e6be78';
    ctx.beginPath();
    ctx.roundRect(-3.5, -31.5, 7, 7, 1.5);
    ctx.fill();
    ctx.fillStyle = `rgba(128, 244, 250, ${crystalPulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, -28, 1.8, 0, Math.PI * 2);
    ctx.fill();

    const collarGrad = ctx.createLinearGradient(-11, -46, 11, -38);
    collarGrad.addColorStop(0, '#df8a4e');
    collarGrad.addColorStop(1, '#f3b778');
    ctx.fillStyle = collarGrad;
    ctx.beginPath();
    ctx.roundRect(-11, -46, 22, 8, 4);
    ctx.fill();

    ctx.restore();
  }

  _renderArmsAndStaff(ctx, bodyBob, staffBob, crystalPulse, stride, move, air) {
    ctx.save();
    ctx.translate(0, bodyBob);

    const backHandX = -11 + stride * 5.5 - air * 4;
    const backHandY = -23 - Math.abs(stride) * 1.5 * move - air * 8;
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

    const staffTilt = 0.14 * move + stride * 0.06 + (this.vy < 0 ? -0.18 : 0.22) * air;
    const handX = 15 - stride * 2.5 + air * 2;
    const handY = -30 + staffBob - bodyBob * 0.35 - air * 5;

    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(staffTilt);

    ctx.strokeStyle = '#6f4b36';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-1, 24);
    ctx.lineTo(1, -28);
    ctx.stroke();

    ctx.fillStyle = '#e5be78';
    ctx.fillRect(-2.2, -3, 4.4, 4);
    ctx.fillRect(-1.5, -30, 4.6, 5);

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

    ctx.fillStyle = '#6a3c2c';
    ctx.beginPath();
    ctx.arc(-2, -1, 13.5, 0, Math.PI * 2);
    ctx.fill();

    const skinGrad = ctx.createRadialGradient(-2, -2, 2, 0, 0, 13);
    skinGrad.addColorStop(0, '#fae0cb');
    skinGrad.addColorStop(1, '#ebbda0');
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.arc(1, 0, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(232, 125, 118, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-3.5, 3.2, 2.6, 1.5, 0, 0, Math.PI * 2);
    ctx.ellipse(8.2, 3.2, 2.3, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#8b4e43';
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(3.5, 3.8, 2.4, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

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

    ctx.fillStyle = '#7d4835';
    ctx.beginPath();
    ctx.moveTo(-10, -4);
    ctx.quadraticCurveTo(-5, -9, 1, -6);
    ctx.quadraticCurveTo(6, -10, 12, -5);
    ctx.quadraticCurveTo(5, -4, -10, -4);
    ctx.closePath();
    ctx.fill();

    const hatGrad = ctx.createLinearGradient(0, -21, 0, -5);
    hatGrad.addColorStop(0, '#3a6f96');
    hatGrad.addColorStop(1, '#214563');
    ctx.fillStyle = hatGrad;
    ctx.beginPath();
    ctx.arc(0, -8, 13.5, Math.PI * 0.96, Math.PI * 2.04);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(186, 238, 252, 0.48)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.fillStyle = '#533527';
    ctx.beginPath();
    ctx.ellipse(2, -7.5, 16.5, 3.6, -0.06, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#78e6ec';
    ctx.beginPath();
    ctx.moveTo(-10, -11);
    ctx.quadraticCurveTo(-19, -18, -17, -23);
    ctx.quadraticCurveTo(-11, -18, -8, -12);
    ctx.closePath();
    ctx.fill();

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
