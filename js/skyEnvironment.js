'use strict';

/**
 * HARPOON CLEPSYDRA
 * Procedural 2D HTML5 Canvas fantasy sky-whale cloud dock environment.
 */
class SkyEnvironment {
  constructor() {
    this.pointerX = 0;
    this.pointerY = 0;
    this.smoothPointerX = 0;
    this.smoothPointerY = 0;

    this.stars = this._createStars(56);
    this.motes = this._createMotes(38);
    this.godRays = this._createGodRays();
    this.farMountainPoints = this._createMountainRidge(16, 468, 92, 11);
    this.midMountainPoints = this._createMountainRidge(18, 520, 115, 29);

    this.cloudLayers = [
      this._createCloudBank(9, 0.14, 16, 420, 560, 0.85, 0.42),
      this._createCloudBank(8, 0.32, 26, 485, 625, 1.05, 0.62),
      this._createCloudBank(6, 0.62, 38, 595, 705, 1.28, 0.48),
    ];

    this.skyWhales = [
      {
        x: 980,
        y: 225,
        scale: 0.62,
        speed: -18,
        parallax: 0.2,
        bobAmp: 7,
        bobSpeed: 0.7,
        phase: 0.4,
        alpha: 0.48,
        flip: true,
        glow: false,
      },
      {
        x: 340,
        y: 190,
        scale: 1.02,
        speed: 25,
        parallax: 0.38,
        bobAmp: 10,
        bobSpeed: 0.9,
        phase: 2.1,
        alpha: 0.82,
        flip: false,
        glow: true,
      },
      {
        x: 860,
        y: 415,
        scale: 0.44,
        speed: 14,
        parallax: 0.28,
        bobAmp: 5,
        bobSpeed: 1.15,
        phase: 4.0,
        alpha: 0.64,
        flip: false,
        glow: true,
      },
    ];

    this.waterfallDrops = this._createWaterfallDrops(34);
  }

  /**
   * Deterministic pseudo-random helper for reproducible procedural details.
   * @param {number} seed
   * @returns {number} Value in [0, 1).
   */
  _seeded(seed) {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  /**
   * Update normalized pointer target in [-1, 1] for subtle parallax depth.
   * @param {number} normX
   * @param {number} normY
   */
  setPointerOffset(normX, normY) {
    this.pointerX = Math.max(-1, Math.min(1, normX));
    this.pointerY = Math.max(-1, Math.min(1, normY));
  }

  _createStars(count) {
    const stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: this._seeded(i + 1) * 1280,
        y: this._seeded(i + 101) * 340,
        radius: 0.6 + this._seeded(i + 201) * 1.4,
        baseAlpha: 0.25 + this._seeded(i + 301) * 0.55,
        speed: 0.8 + this._seeded(i + 401) * 2.1,
        phase: this._seeded(i + 501) * Math.PI * 2,
      });
    }
    return stars;
  }

  _createMotes(count) {
    const motes = [];
    for (let i = 0; i < count; i++) {
      motes.push({
        x: this._seeded(i + 701) * 1280,
        y: 120 + this._seeded(i + 801) * 580,
        radius: 1.1 + this._seeded(i + 901) * 2.4,
        vx: 5 + this._seeded(i + 1001) * 14,
        vy: -4 - this._seeded(i + 1101) * 10,
        parallax: 0.4 + this._seeded(i + 1201) * 0.55,
        phase: this._seeded(i + 1301) * Math.PI * 2,
        warm: this._seeded(i + 1401) > 0.45,
      });
    }
    return motes;
  }

  _createGodRays() {
    return [
      { x: 180, width: 150, angle: 0.34, alpha: 0.032, speed: 0.35, phase: 0 },
      { x: 320, width: 220, angle: 0.38, alpha: 0.026, speed: 0.28, phase: 1.8 },
      { x: 520, width: 130, angle: 0.31, alpha: 0.022, speed: 0.42, phase: 3.1 },
    ];
  }

  _createMountainRidge(segments, baseY, maxHeight, seedOffset) {
    const points = [];
    const span = 1600;
    const startX = -160;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const x = startX + t * span;
      const ridgeWave = Math.sin(t * Math.PI * 3.2 + seedOffset) * 0.35 + 0.65;
      const jagged = this._seeded(i * 13 + seedOffset);
      const y = baseY - (0.25 + ridgeWave * jagged) * maxHeight;
      points.push({ x, y });
    }
    return points;
  }

  _createCloudBank(count, parallax, speed, minY, maxY, scaleBase, alpha) {
    const clouds = [];
    for (let i = 0; i < count; i++) {
      const lobes = [];
      const lobeCount = 4 + Math.floor(this._seeded(i * 17 + speed) * 3);
      for (let j = 0; j < lobeCount; j++) {
        lobes.push({
          ox: (j - (lobeCount - 1) * 0.5) * 34 + (this._seeded(i * 31 + j) - 0.5) * 14,
          oy: (this._seeded(i * 47 + j) - 0.5) * 16 - (j === Math.floor(lobeCount / 2) ? 10 : 0),
          rx: 32 + this._seeded(i * 61 + j) * 26,
          ry: 16 + this._seeded(i * 73 + j) * 14,
        });
      }
      clouds.push({
        x: -220 + (i / count) * 1720 + this._seeded(i * 19 + minY) * 90,
        y: minY + this._seeded(i * 23 + maxY) * (maxY - minY),
        scale: scaleBase * (0.8 + this._seeded(i * 29 + speed) * 0.55),
        speed: speed * (0.85 + this._seeded(i * 37 + minY) * 0.3),
        parallax,
        alpha: alpha * (0.8 + this._seeded(i * 41 + maxY) * 0.3),
        lobes,
      });
    }
    return clouds;
  }

  _createWaterfallDrops(count) {
    const drops = [];
    for (let i = 0; i < count; i++) {
      drops.push({
        offset: this._seeded(i + 1501),
        lane: (this._seeded(i + 1601) - 0.5) * 2,
        speed: 0.45 + this._seeded(i + 1701) * 0.55,
        size: 1.2 + this._seeded(i + 1801) * 2.2,
      });
    }
    return drops;
  }

  /**
   * Advance ambient background animations (clouds, whales, motes, parallax smoothing).
   * @param {number} dt Delta time in seconds.
   * @param {number} elapsedTime Total elapsed time in seconds.
   */
  update(dt, elapsedTime) {
    const easing = 1 - Math.exp(-dt * 3.5);
    this.smoothPointerX += (this.pointerX - this.smoothPointerX) * easing;
    this.smoothPointerY += (this.pointerY - this.smoothPointerY) * easing;

    const wrapSpan = 1760;
    const minX = -240;

    for (const layer of this.cloudLayers) {
      for (const cloud of layer) {
        cloud.x += cloud.speed * dt;
        if (cloud.x > minX + wrapSpan) {
          cloud.x -= wrapSpan;
        }
      }
    }

    for (const whale of this.skyWhales) {
      whale.x += whale.speed * dt;
      if (whale.speed > 0 && whale.x > 1520) {
        whale.x = -260;
      } else if (whale.speed < 0 && whale.x < -260) {
        whale.x = 1520;
      }
    }

    for (const mote of this.motes) {
      mote.x += mote.vx * dt;
      mote.y += mote.vy * dt + Math.sin(elapsedTime * 1.4 + mote.phase) * 4 * dt;
      if (mote.x > 1340) mote.x = -60;
      if (mote.y < 60) mote.y = 710;
    }
  }

  /**
   * Compute horizontal and vertical parallax shift for a given depth factor.
   * @param {number} factor Depth factor in [0, 1].
   * @param {number} elapsedTime
   * @returns {{x: number, y: number}}
   */
  _getParallaxOffset(factor, elapsedTime) {
    const ambientX = Math.sin(elapsedTime * 0.18) * 22;
    const ambientY = Math.cos(elapsedTime * 0.14) * 8;
    return {
      x: (ambientX - this.smoothPointerX * 36) * factor,
      y: (ambientY - this.smoothPointerY * 16) * factor,
    };
  }

  /**
   * Render all layered sky-whale cloud dock scenery into a 1280x720 virtual canvas.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   * @param {number} elapsedTime
   */
  render(ctx, width, height, elapsedTime) {
    this._renderSkyDome(ctx, width, height, elapsedTime);
    this._renderStars(ctx, elapsedTime);
    this._renderCelestialBodies(ctx, elapsedTime);
    this._renderGodRays(ctx, height, elapsedTime);

    this._renderMountains(
      ctx,
      height,
      this.farMountainPoints,
      this._getParallaxOffset(0.06, elapsedTime),
      '#243d60',
      'rgba(143, 197, 224, 0.24)'
    );
    this._renderMountains(
      ctx,
      height,
      this.midMountainPoints,
      this._getParallaxOffset(0.13, elapsedTime),
      '#182e4c',
      'rgba(167, 212, 228, 0.2)'
    );

    this._renderHorizonMist(ctx, width, height);

    // Far clouds + far sky-whale
    this._renderCloudLayer(ctx, this.cloudLayers[0], elapsedTime, '#d6e7f2', '#4c7193');
    this._renderSkyWhale(ctx, this.skyWhales[0], elapsedTime);

    // Mid-distance floating sanctuary islands & waterfalls
    this._renderDistantSanctuaryIsland(ctx, elapsedTime);
    this._renderRightSpireIsland(ctx, elapsedTime);

    // Mid clouds + mid-ground sky-whales
    this._renderSkyWhale(ctx, this.skyWhales[2], elapsedTime);
    this._renderCloudLayer(ctx, this.cloudLayers[1], elapsedTime, '#eaf2f6', '#5c81a4');
    this._renderSkyWhale(ctx, this.skyWhales[1], elapsedTime);

    // Hero foreground cloud dock island, stepping platforms & right outcrop
    this._renderHeroCloudDockIsland(ctx, elapsedTime);
    this._renderSteppingPlatforms(ctx, elapsedTime);
    this._renderForegroundRightOutcrop(ctx, elapsedTime);

    // Foreground mist clouds & glowing ether motes
    this._renderCloudLayer(ctx, this.cloudLayers[2], elapsedTime, '#f3f7fa', '#6b8eb1');
    this._renderMotes(ctx, elapsedTime);
    this._renderAtmosphereVignette(ctx, width, height);
  }

  _renderSkyDome(ctx, width, height, elapsedTime) {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#071122');
    sky.addColorStop(0.28, '#102847');
    sky.addColorStop(0.58, '#235174');
    sky.addColorStop(0.82, '#5a8b9d');
    sky.addColorStop(1, '#d8b994');

    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Warm atmospheric glow near upper-left sky source
    const p = this._getParallaxOffset(0.03, elapsedTime);
    const sunBloom = ctx.createRadialGradient(
      260 + p.x,
      205 + p.y,
      15,
      260 + p.x,
      205 + p.y,
      460
    );
    sunBloom.addColorStop(0, 'rgba(255, 224, 178, 0.34)');
    sunBloom.addColorStop(0.35, 'rgba(130, 212, 224, 0.14)');
    sunBloom.addColorStop(1, 'rgba(16, 40, 71, 0)');
    ctx.fillStyle = sunBloom;
    ctx.fillRect(0, 0, width, height);
  }

  _renderStars(ctx, elapsedTime) {
    const p = this._getParallaxOffset(0.02, elapsedTime);
    ctx.save();
    for (const star of this.stars) {
      const twinkle = 0.65 + 0.35 * Math.sin(elapsedTime * star.speed + star.phase);
      ctx.fillStyle = `rgba(225, 243, 255, ${(star.baseAlpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(star.x + p.x, star.y + p.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderCelestialBodies(ctx, elapsedTime) {
    const p = this._getParallaxOffset(0.04, elapsedTime);
    const cx = 1015 + p.x;
    const cy = 128 + p.y;

    ctx.save();
    // Outer astral moon halo
    const halo = ctx.createRadialGradient(cx, cy, 18, cx, cy, 125);
    halo.addColorStop(0, 'rgba(182, 237, 250, 0.32)');
    halo.addColorStop(0.5, 'rgba(116, 198, 224, 0.1)');
    halo.addColorStop(1, 'rgba(116, 198, 224, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 125, 0, Math.PI * 2);
    ctx.fill();

    // Tilted celestial ring
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.28);
    ctx.strokeStyle = 'rgba(186, 236, 248, 0.25)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 64, 16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Luminous moon disc
    const moonGrad = ctx.createRadialGradient(cx - 8, cy - 8, 4, cx, cy, 32);
    moonGrad.addColorStop(0, '#f4fbff');
    moonGrad.addColorStop(0.75, '#b6e1ee');
    moonGrad.addColorStop(1, '#7eb4cc');
    ctx.fillStyle = moonGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _renderGodRays(ctx, height, elapsedTime) {
    const p = this._getParallaxOffset(0.08, elapsedTime);
    ctx.save();
    for (const ray of this.godRays) {
      const shimmer = 0.72 + 0.28 * Math.sin(elapsedTime * ray.speed + ray.phase);
      const x0 = ray.x + p.x;
      const spread = Math.tan(ray.angle) * height;
      const grad = ctx.createLinearGradient(x0, 0, x0 + spread * 0.5, height * 0.88);
      grad.addColorStop(0, `rgba(255, 228, 186, ${(ray.alpha * shimmer).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(148, 224, 232, ${(ray.alpha * 0.5 * shimmer).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(148, 224, 232, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x0, -20);
      ctx.lineTo(x0 + ray.width, -20);
      ctx.lineTo(x0 + ray.width + spread, height);
      ctx.lineTo(x0 + spread * 0.72, height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _renderMountains(ctx, height, points, offset, fillColor, rimColor) {
    ctx.save();
    ctx.translate(offset.x, offset.y);

    const grad = ctx.createLinearGradient(0, 360, 0, height);
    grad.addColorStop(0, fillColor);
    grad.addColorStop(1, 'rgba(20, 42, 66, 0.12)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(points[0].x, height + 40);
    for (const pt of points) {
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.lineTo(points[points.length - 1].x, height + 40);
    ctx.closePath();
    ctx.fill();

    // Subtle sunlit ridge highlight
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }

  _renderHorizonMist(ctx, width, height) {
    const mist = ctx.createLinearGradient(0, height * 0.55, 0, height);
    mist.addColorStop(0, 'rgba(176, 214, 224, 0)');
    mist.addColorStop(0.55, 'rgba(196, 219, 224, 0.22)');
    mist.addColorStop(1, 'rgba(228, 206, 178, 0.36)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, height * 0.55, width, height * 0.45);
  }

  _renderCloudLayer(ctx, clouds, elapsedTime, topColor, bottomColor) {
    ctx.save();
    for (const cloud of clouds) {
      const p = this._getParallaxOffset(cloud.parallax, elapsedTime);
      const cx = cloud.x + p.x;
      const cy = cloud.y + p.y + Math.sin(elapsedTime * 0.4 + cloud.x * 0.01) * 3;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(cloud.scale, cloud.scale);
      ctx.globalAlpha = cloud.alpha;

      const grad = ctx.createLinearGradient(0, -34, 0, 26);
      grad.addColorStop(0, topColor);
      grad.addColorStop(0.55, 'rgba(154, 183, 203, 0.72)');
      grad.addColorStop(1, 'rgba(76, 113, 147, 0.12)');
      ctx.fillStyle = grad;

      ctx.beginPath();
      for (const lobe of cloud.lobes) {
        ctx.moveTo(lobe.ox + lobe.rx, lobe.oy);
        ctx.ellipse(lobe.ox, lobe.oy, lobe.rx, lobe.ry, 0, 0, Math.PI * 2);
      }
      ctx.fill();

      // Soft inner highlight puff for volumetric cloud warmth
      ctx.globalAlpha = cloud.alpha * 0.45;
      ctx.fillStyle = topColor;
      ctx.beginPath();
      for (let k = 0; k < cloud.lobes.length; k += 2) {
        const lobe = cloud.lobes[k];
        ctx.moveTo(lobe.ox + lobe.rx * 0.7, lobe.oy - 4);
        ctx.ellipse(lobe.ox, lobe.oy - 4, lobe.rx * 0.7, lobe.ry * 0.65, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  _renderSkyWhale(ctx, whale, elapsedTime) {
    const p = this._getParallaxOffset(whale.parallax, elapsedTime);
    const bob = Math.sin(elapsedTime * whale.bobSpeed + whale.phase) * whale.bobAmp;
    const flukeSwing = Math.sin(elapsedTime * whale.bobSpeed * 2.1 + whale.phase) * 9;
    const finSwing = Math.cos(elapsedTime * whale.bobSpeed * 1.4 + whale.phase) * 5;

    ctx.save();
    ctx.translate(whale.x + p.x, whale.y + p.y + bob);
    if (whale.flip) {
      ctx.scale(-whale.scale, whale.scale);
    } else {
      ctx.scale(whale.scale, whale.scale);
    }
    ctx.globalAlpha = whale.alpha;

    // Gentle etheric mist wake behind the whale
    const wakeGrad = ctx.createLinearGradient(-150, 0, -55, 0);
    wakeGrad.addColorStop(0, 'rgba(130, 224, 238, 0)');
    wakeGrad.addColorStop(1, 'rgba(164, 238, 248, 0.24)');
    ctx.strokeStyle = wakeGrad;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-148, flukeSwing * 0.4 - 4);
    ctx.quadraticCurveTo(-105, -6, -78, 0);
    ctx.stroke();

    // Whale body gradient
    const bodyGrad = ctx.createLinearGradient(0, -34, 0, 34);
    bodyGrad.addColorStop(0, '#2a4c70');
    bodyGrad.addColorStop(0.55, '#19324e');
    bodyGrad.addColorStop(1, '#102138');
    ctx.fillStyle = bodyGrad;

    // Main streamlined silhouette + animated tail fluke
    ctx.beginPath();
    ctx.moveTo(76, 2);
    ctx.bezierCurveTo(68, -24, 22, -32, -24, -18);
    ctx.bezierCurveTo(-58, -8, -82, -2, -104, flukeSwing * 0.7 - 2);
    ctx.quadraticCurveTo(-124, flukeSwing - 18, -134, flukeSwing - 16);
    ctx.quadraticCurveTo(-114, flukeSwing * 0.7, -110, flukeSwing * 0.7 + 2);
    ctx.quadraticCurveTo(-118, flukeSwing * 0.8 + 15, -132, flukeSwing + 18);
    ctx.quadraticCurveTo(-112, flukeSwing * 0.7 + 8, -102, flukeSwing * 0.7 + 5);
    ctx.bezierCurveTo(-76, 12, -46, 20, -14, 22);
    ctx.bezierCurveTo(28, 25, 68, 20, 76, 2);
    ctx.closePath();
    ctx.fill();

    // Rim highlight on the dorsal ridge
    ctx.strokeStyle = 'rgba(176, 234, 246, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(72, -2);
    ctx.bezierCurveTo(56, -24, 16, -28, -28, -16);
    ctx.stroke();

    // Long sweeping pectoral fin
    ctx.fillStyle = '#152b44';
    ctx.beginPath();
    ctx.moveTo(22, 12);
    ctx.quadraticCurveTo(6, 36 + finSwing, -22, 42 + finSwing);
    ctx.quadraticCurveTo(-6, 24 + finSwing * 0.4, 2, 14);
    ctx.closePath();
    ctx.fill();

    // Bioluminescent markings & eye glow
    if (whale.glow) {
      ctx.fillStyle = 'rgba(128, 238, 244, 0.78)';
      const dots = [
        [48, 3, 2.2],
        [30, -4, 1.8],
        [15, -6, 1.5],
        [-2, -5, 1.5],
        [-19, -3, 1.3],
      ];
      for (const [dx, dy, r] of dots) {
        ctx.beginPath();
        ctx.arc(dx, dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  _renderDistantSanctuaryIsland(ctx, elapsedTime) {
    const p = this._getParallaxOffset(0.32, elapsedTime);
    const hover = Math.sin(elapsedTime * 0.68 + 0.7) * 5;
    const x = 210 + p.x;
    const y = 370 + p.y + hover;

    ctx.save();
    ctx.translate(x, y);

    // Magical waterfall spilling off the right edge
    this._renderWaterfall(ctx, 64, 4, 16, 178, elapsedTime, 0.72);

    // Craggy floating rock underside
    const rockGrad = ctx.createLinearGradient(0, -10, 0, 118);
    rockGrad.addColorStop(0, '#32485c');
    rockGrad.addColorStop(0.5, '#1e3043');
    rockGrad.addColorStop(1, '#111d2b');
    ctx.fillStyle = rockGrad;
    ctx.beginPath();
    ctx.moveTo(-98, 0);
    ctx.lineTo(86, 0);
    ctx.lineTo(74, 34);
    ctx.lineTo(40, 74);
    ctx.lineTo(14, 114);
    ctx.lineTo(-10, 82);
    ctx.lineTo(-34, 102);
    ctx.lineTo(-68, 52);
    ctx.closePath();
    ctx.fill();

    // Lush mossy crown
    const grassGrad = ctx.createLinearGradient(0, -24, 0, 12);
    grassGrad.addColorStop(0, '#498b78');
    grassGrad.addColorStop(1, '#26534f');
    ctx.fillStyle = grassGrad;
    ctx.beginPath();
    ctx.moveTo(-102, 2);
    ctx.quadraticCurveTo(-50, -24, 0, -16);
    ctx.quadraticCurveTo(48, -22, 90, 2);
    ctx.quadraticCurveTo(45, 12, 0, 8);
    ctx.quadraticCurveTo(-52, 13, -102, 2);
    ctx.closePath();
    ctx.fill();

    // Ancient stone arch & glowing beacon
    ctx.fillStyle = '#24374a';
    ctx.fillRect(-38, -42, 9, 28);
    ctx.fillRect(-16, -42, 9, 28);
    ctx.beginPath();
    ctx.arc(-22.5, -42, 15.5, Math.PI, 0);
    ctx.fill();

    this._renderLanternGlow(ctx, -22.5, -34, 24, 'rgba(128, 240, 232, 0.8)', elapsedTime);
    ctx.restore();
  }

  _renderRightSpireIsland(ctx, elapsedTime) {
    const p = this._getParallaxOffset(0.42, elapsedTime);
    const hover = Math.sin(elapsedTime * 0.58 + 2.4) * 6;
    const x = 1045 + p.x;
    const y = 325 + p.y + hover;

    ctx.save();
    ctx.translate(x, y);

    // Dual magical waterfalls
    this._renderWaterfall(ctx, -56, 8, 13, 195, elapsedTime, 0.68);
    this._renderWaterfall(ctx, 48, 12, 10, 165, elapsedTime, 0.56);

    // Underside crag
    const rockGrad = ctx.createLinearGradient(0, -10, 0, 136);
    rockGrad.addColorStop(0, '#2d455b');
    rockGrad.addColorStop(0.55, '#192b3f');
    rockGrad.addColorStop(1, '#0e1928');
    ctx.fillStyle = rockGrad;
    ctx.beginPath();
    ctx.moveTo(-88, 4);
    ctx.lineTo(88, 6);
    ctx.lineTo(66, 54);
    ctx.lineTo(28, 92);
    ctx.lineTo(8, 138);
    ctx.lineTo(-18, 96);
    ctx.lineTo(-56, 68);
    ctx.closePath();
    ctx.fill();

    // Grass terrace
    ctx.fillStyle = '#366c63';
    ctx.beginPath();
    ctx.moveTo(-92, 6);
    ctx.quadraticCurveTo(-24, -18, 24, -14);
    ctx.quadraticCurveTo(64, -12, 92, 7);
    ctx.quadraticCurveTo(10, 16, -92, 6);
    ctx.closePath();
    ctx.fill();

    // Fantasy spire lighthouse
    ctx.fillStyle = '#203347';
    ctx.beginPath();
    ctx.moveTo(-14, -12);
    ctx.lineTo(-8, -76);
    ctx.lineTo(8, -76);
    ctx.lineTo(15, -12);
    ctx.closePath();
    ctx.fill();

    // Spire roof
    ctx.fillStyle = '#2f5068';
    ctx.beginPath();
    ctx.moveTo(-13, -76);
    ctx.lineTo(0, -106);
    ctx.lineTo(13, -76);
    ctx.closePath();
    ctx.fill();

    this._renderLanternGlow(ctx, 0, -68, 30, 'rgba(255, 206, 128, 0.88)', elapsedTime);
    ctx.restore();
  }

  /**
   * Solve y for a horizontal x on a monotonic quadratic Bezier curve.
   * @private
   */
  _quadBezierYAtX(x, x0, y0, x1, y1, x2, y2) {
    const a = x0 - 2 * x1 + x2;
    const b = 2 * (x1 - x0);
    const c = x0 - x;
    let t;
    if (Math.abs(a) < 1e-5) {
      t = -c / b;
    } else {
      const disc = Math.max(0, b * b - 4 * a * c);
      t = (-b + Math.sqrt(disc)) / (2 * a);
    }
    t = Math.max(0, Math.min(1, t));
    const mt = 1 - t;
    return mt * mt * y0 + 2 * mt * t * y1 + t * t * y2;
  }

  /**
   * Compute dock-local ground Y along the starting floating island and wooden pier.
   * @param {number} localX
   * @returns {number}
   */
  getHeroPlatformSurfaceY(localX) {
    if (localX >= 112) {
      return -24;
    }
    const grassY = localX <= -32
      ? this._quadBezierYAtX(localX, -200, -4, -115, -36, -32, -24)
      : this._quadBezierYAtX(localX, -32, -24, 64, -30, 156, -4);

    if (localX > 92) {
      const blend = (localX - 92) / (112 - 92);
      const smooth = blend * blend * (3 - 2 * blend);
      return grassY + (-24 - grassY) * smooth;
    }
    return grassY;
  }

  /**
   * Compute the hero floating cloud dock anchor and walkable platform bounds in virtual coordinates.
   * @param {number} elapsedTime
   * @returns {{x: number, y: number, pierSurfaceY: number, pierMinX: number, pierMaxX: number, platformMinLocalX: number, platformMaxLocalX: number, getSurfaceY: function(number): number}}
   */
  getHeroDockAnchor(elapsedTime) {
    const p = this._getParallaxOffset(0.76, elapsedTime);
    const hover = Math.sin(elapsedTime * 0.72 + 1.2) * 4;
    const x = 165 + p.x;
    const y = 535 + p.y + hover;
    return {
      x,
      y,
      pierSurfaceY: y - 24,
      pierMinX: x + 108,
      pierMaxX: x + 294,
      platformMinLocalX: -145,
      platformMaxLocalX: 278,
      getSurfaceY: (localX) => this.getHeroPlatformSurfaceY(localX),
    };
  }

  _renderHeroCloudDockIsland(ctx, elapsedTime) {
    const anchor = this.getHeroDockAnchor(elapsedTime);

    ctx.save();
    ctx.translate(anchor.x, anchor.y);

    // Floating island rocky body
    const cliffGrad = ctx.createLinearGradient(-150, -20, 40, 195);
    cliffGrad.addColorStop(0, '#394f63');
    cliffGrad.addColorStop(0.42, '#223347');
    cliffGrad.addColorStop(1, '#0f1a29');
    ctx.fillStyle = cliffGrad;
    ctx.beginPath();
    ctx.moveTo(-195, -8);
    ctx.lineTo(150, -6);
    ctx.lineTo(126, 48);
    ctx.lineTo(86, 98);
    ctx.lineTo(36, 152);
    ctx.lineTo(-18, 195);
    ctx.lineTo(-68, 145);
    ctx.lineTo(-128, 108);
    ctx.lineTo(-175, 48);
    ctx.closePath();
    ctx.fill();

    // Rock strata facets for depth
    ctx.fillStyle = 'rgba(130, 185, 212, 0.08)';
    ctx.beginPath();
    ctx.moveTo(-110, 6);
    ctx.lineTo(-28, 2);
    ctx.lineTo(-52, 86);
    ctx.lineTo(-120, 64);
    ctx.closePath();
    ctx.fill();

    // Broad glowing magical waterfall cascading down the foreground cliff face
    this._renderWaterfall(ctx, -38, -8, 30, 205, elapsedTime, 0.94);

    // Lush mossy top surface
    const mossGrad = ctx.createLinearGradient(0, -34, 0, 14);
    mossGrad.addColorStop(0, '#50967f');
    mossGrad.addColorStop(1, '#26534d');
    ctx.fillStyle = mossGrad;
    ctx.beginPath();
    ctx.moveTo(-200, -4);
    ctx.quadraticCurveTo(-115, -36, -32, -24);
    ctx.quadraticCurveTo(64, -30, 156, -4);
    ctx.quadraticCurveTo(68, 12, -24, 8);
    ctx.quadraticCurveTo(-116, 12, -200, -4);
    ctx.closePath();
    ctx.fill();

    // Sky-Whale Cloud Dock wooden pier extending right
    this._renderCloudDockStructure(ctx, elapsedTime);

    ctx.restore();
  }

  _renderCloudDockStructure(ctx, elapsedTime) {
    // Support struts anchored firmly into the cliff face beneath the pier
    ctx.strokeStyle = '#3b2c25';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(126, 16);
    ctx.lineTo(182, -16);
    ctx.moveTo(116, 38);
    ctx.lineTo(232, -16);
    ctx.stroke();

    // Main timber pier deck
    const deckGrad = ctx.createLinearGradient(110, -26, 110, -10);
    deckGrad.addColorStop(0, '#78553d');
    deckGrad.addColorStop(1, '#483125');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(108, -24, 186, 11);

    // Pier railing & vertical posts
    ctx.fillStyle = '#5c3f2e';
    const posts = [122, 168, 216, 264, 288];
    for (const px of posts) {
      ctx.fillRect(px, -44, 5, 22);
    }
    ctx.strokeStyle = '#8b664b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(122, -40);
    ctx.lineTo(291, -40);
    ctx.stroke();

    // Mooring crane / derrick at pier end
    ctx.strokeStyle = '#4e392e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(246, -22);
    ctx.lineTo(256, -98);
    ctx.lineTo(312, -76);
    ctx.stroke();

    // Brass pulley accent & hanging rope + swaying lantern
    const sway = Math.sin(elapsedTime * 1.9) * 3.5;
    ctx.strokeStyle = 'rgba(218, 198, 164, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(310, -76);
    ctx.lineTo(310 + sway, -46);
    ctx.stroke();

    this._renderLanternGlow(ctx, 310 + sway, -42, 34, 'rgba(130, 245, 238, 0.92)', elapsedTime);
    this._renderLanternGlow(ctx, 124, -48, 24, 'rgba(255, 202, 124, 0.85)', elapsedTime);
  }

  /**
   * Compute anchor positions for the floating stepping platforms between the Cloud Dock and right outcrop.
   * @private
   */
  _getSteppingPlatformAnchors(elapsedTime) {
    const p = this._getParallaxOffset(0.76, elapsedTime);
    return [
      {
        id: 'step-1',
        variant: 'timber',
        x: 575 + p.x,
        y: 496 + p.y + Math.sin(elapsedTime * 0.85 + 2.0) * 3.2,
        halfWidth: 68,
      },
      {
        id: 'step-2',
        variant: 'stone',
        x: 780 + p.x,
        y: 532 + p.y + Math.sin(elapsedTime * 0.78 + 3.5) * 3.5,
        halfWidth: 73,
      },
      {
        id: 'step-3',
        variant: 'timber',
        x: 970 + p.x,
        y: 504 + p.y + Math.sin(elapsedTime * 0.82 + 5.1) * 3.0,
        halfWidth: 61,
      },
    ];
  }

  /**
   * Compute anchor for the foreground right outcrop island.
   * @private
   */
  _getRightOutcropAnchor(elapsedTime) {
    const p = this._getParallaxOffset(0.82, elapsedTime);
    const hover = Math.sin(elapsedTime * 0.64 + 3.8) * 3.5;
    return {
      x: 1145 + p.x,
      y: 585 + p.y + hover,
    };
  }

  /**
   * Return all solid walkable/landable platform descriptors in virtual 1280x720 world coordinates.
   * @param {number} elapsedTime
   * @returns {Array<{id: string, anchorX: number, anchorY: number, left: number, right: number, getSurfaceY: function(number): number}>}
   */
  getPlatforms(elapsedTime) {
    const dock = this.getHeroDockAnchor(elapsedTime);
    const steps = this._getSteppingPlatformAnchors(elapsedTime);
    const outcrop = this._getRightOutcropAnchor(elapsedTime);

    const platforms = [
      {
        id: 'hero-dock',
        anchorX: dock.x,
        anchorY: dock.y,
        left: dock.x - 160,
        right: dock.pierMaxX,
        getSurfaceY: (worldX) => dock.y + this.getHeroPlatformSurfaceY(worldX - dock.x),
      },
    ];

    for (const step of steps) {
      platforms.push({
        id: step.id,
        anchorX: step.x,
        anchorY: step.y,
        left: step.x - step.halfWidth,
        right: step.x + step.halfWidth,
        getSurfaceY: () => step.y,
      });
    }

    platforms.push({
      id: 'outcrop',
      anchorX: outcrop.x,
      anchorY: outcrop.y,
      left: outcrop.x - 110,
      right: outcrop.x + 135,
      getSurfaceY: (worldX) =>
        outcrop.y + this._quadBezierYAtX(worldX - outcrop.x, -114, 7, 10, -20, 138, -2),
    });

    return platforms;
  }

  /**
   * Render floating stepping platforms connecting the Cloud Dock across the sky.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} elapsedTime
   */
  _renderSteppingPlatforms(ctx, elapsedTime) {
    const steps = this._getSteppingPlatformAnchors(elapsedTime);
    for (const step of steps) {
      ctx.save();
      ctx.translate(step.x, step.y);
      const hw = step.halfWidth;

      // Craggy floating rock underside
      const rockGrad = ctx.createLinearGradient(0, 0, 0, 52);
      rockGrad.addColorStop(0, '#324a60');
      rockGrad.addColorStop(0.55, '#1d3044');
      rockGrad.addColorStop(1, '#0e1928');
      ctx.fillStyle = rockGrad;
      ctx.beginPath();
      ctx.moveTo(-hw + 4, 4);
      ctx.lineTo(hw - 4, 4);
      ctx.lineTo(hw * 0.65, 28);
      ctx.lineTo(hw * 0.12, 50);
      ctx.lineTo(-hw * 0.28, 34);
      ctx.lineTo(-hw * 0.7, 24);
      ctx.closePath();
      ctx.fill();

      if (step.variant === 'timber') {
        // Timber dock plank surface
        const deckGrad = ctx.createLinearGradient(0, 0, 0, 9);
        deckGrad.addColorStop(0, '#7c583f');
        deckGrad.addColorStop(1, '#4b3326');
        ctx.fillStyle = deckGrad;
        ctx.beginPath();
        ctx.roundRect(-hw, 0, hw * 2, 9, 3);
        ctx.fill();

        // Subtle plank trim & glowing cyan underside crystal
        ctx.fillStyle = 'rgba(230, 195, 135, 0.35)';
        ctx.fillRect(-hw + 8, 2, hw * 2 - 16, 1.5);
        this._renderLanternGlow(ctx, 0, 26, 18, 'rgba(126, 240, 236, 0.72)', elapsedTime);
      } else {
        // Moss-capped ancient stone terrace
        const mossGrad = ctx.createLinearGradient(0, -4, 0, 9);
        mossGrad.addColorStop(0, '#4c917b');
        mossGrad.addColorStop(1, '#26534d');
        ctx.fillStyle = mossGrad;
        ctx.beginPath();
        ctx.roundRect(-hw, -2, hw * 2, 10, 4);
        ctx.fill();

        // Small warm beacon post at right edge
        ctx.fillStyle = '#4e372a';
        ctx.fillRect(hw - 16, -24, 4, 23);
        this._renderLanternGlow(ctx, hw - 14, -26, 20, 'rgba(255, 202, 124, 0.85)', elapsedTime);
      }

      ctx.restore();
    }
  }

  _renderForegroundRightOutcrop(ctx, elapsedTime) {
    const { x, y } = this._getRightOutcropAnchor(elapsedTime);

    ctx.save();
    ctx.translate(x, y);

    // Rock outcrop
    const grad = ctx.createLinearGradient(-100, -10, 40, 150);
    grad.addColorStop(0, '#30475c');
    grad.addColorStop(1, '#0e1926');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-110, 6);
    ctx.lineTo(135, -4);
    ctx.lineTo(118, 145);
    ctx.lineTo(-42, 150);
    ctx.lineTo(-88, 72);
    ctx.closePath();
    ctx.fill();

    // Moss cap
    ctx.fillStyle = '#33665d';
    ctx.beginPath();
    ctx.moveTo(-114, 7);
    ctx.quadraticCurveTo(10, -20, 138, -2);
    ctx.quadraticCurveTo(22, 14, -114, 7);
    ctx.closePath();
    ctx.fill();

    // Mooring post + warm beacon lantern
    ctx.fillStyle = '#4f382c';
    ctx.fillRect(-52, -32, 6, 36);
    this._renderLanternGlow(ctx, -49, -36, 28, 'rgba(255, 198, 118, 0.88)', elapsedTime);
    ctx.restore();
  }

  _renderWaterfall(ctx, x, y, width, height, elapsedTime, intensity) {
    ctx.save();

    // Glowing aqua-cyan stream base
    const streamGrad = ctx.createLinearGradient(x, y, x, y + height);
    streamGrad.addColorStop(0, `rgba(170, 248, 255, ${(0.88 * intensity).toFixed(2)})`);
    streamGrad.addColorStop(0.55, `rgba(104, 218, 236, ${(0.58 * intensity).toFixed(2)})`);
    streamGrad.addColorStop(1, 'rgba(104, 218, 236, 0)');

    ctx.fillStyle = streamGrad;
    ctx.beginPath();
    ctx.moveTo(x - width * 0.5, y);
    ctx.lineTo(x + width * 0.5, y);
    ctx.lineTo(x + width * 0.65, y + height);
    ctx.lineTo(x - width * 0.65, y + height);
    ctx.closePath();
    ctx.fill();

    // Animated falling shimmer ribbons
    ctx.strokeStyle = `rgba(225, 252, 255, ${(0.45 * intensity).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const rx = x + ((i - 1.5) / 2) * (width * 0.55);
      const offset = ((elapsedTime * (72 + i * 18)) % 46);
      ctx.beginPath();
      ctx.setLineDash([18, 28]);
      ctx.lineDashOffset = -offset;
      ctx.moveTo(rx, y + 2);
      ctx.lineTo(rx, y + height * 0.9);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Crest foam & lower mist bloom
    const crestGlow = ctx.createRadialGradient(x, y + 4, 2, x, y + 4, width * 0.85);
    crestGlow.addColorStop(0, `rgba(220, 254, 255, ${(0.75 * intensity).toFixed(2)})`);
    crestGlow.addColorStop(1, 'rgba(130, 232, 244, 0)');
    ctx.fillStyle = crestGlow;
    ctx.beginPath();
    ctx.arc(x, y + 4, width * 0.85, 0, Math.PI * 2);
    ctx.fill();

    const mistGlow = ctx.createRadialGradient(
      x,
      y + height * 0.82,
      4,
      x,
      y + height * 0.82,
      width * 1.45
    );
    mistGlow.addColorStop(0, `rgba(182, 244, 250, ${(0.34 * intensity).toFixed(2)})`);
    mistGlow.addColorStop(1, 'rgba(182, 244, 250, 0)');
    ctx.fillStyle = mistGlow;
    ctx.beginPath();
    ctx.arc(x, y + height * 0.82, width * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Falling water droplets
    ctx.fillStyle = `rgba(218, 252, 255, ${(0.7 * intensity).toFixed(2)})`;
    for (const drop of this.waterfallDrops) {
      const progress = (drop.offset + elapsedTime * drop.speed) % 1;
      const dx = x + drop.lane * width * (0.45 + progress * 0.35);
      const dy = y + progress * height * 0.92;
      ctx.globalAlpha = (1 - progress) * 0.75 * intensity;
      ctx.beginPath();
      ctx.arc(dx, dy, drop.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _renderLanternGlow(ctx, x, y, radius, color, elapsedTime) {
    const flicker = 0.88 + 0.12 * Math.sin(elapsedTime * 5.2 + x);
    ctx.save();
    const glow = ctx.createRadialGradient(x, y, 1, x, y, radius * flicker);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.22, color);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, radius * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _renderMotes(ctx, elapsedTime) {
    ctx.save();
    for (const mote of this.motes) {
      const p = this._getParallaxOffset(mote.parallax, elapsedTime);
      const pulse = 0.45 + 0.55 * Math.sin(elapsedTime * 2.2 + mote.phase);
      const mx = mote.x + p.x;
      const my = mote.y + p.y;

      ctx.fillStyle = mote.warm
        ? `rgba(255, 224, 160, ${(0.58 * pulse).toFixed(3)})`
        : `rgba(148, 245, 248, ${(0.58 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, mote.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderAtmosphereVignette(ctx, width, height) {
    const vignette = ctx.createRadialGradient(
      width * 0.5,
      height * 0.48,
      width * 0.25,
      width * 0.5,
      height * 0.5,
      width * 0.72
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(4, 9, 18, 0.42)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }
}
