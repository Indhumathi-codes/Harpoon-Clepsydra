'use strict';

/**
 * HARPOON CLEPSYDRA
 * Level 2 – The Snapping Winches environment:
 * Advanced storm-amber sky-whale dockyard with multi-tier dock platforms,
 * visible water machinery, upper & lower routes, gates, and clear Start / Exit locations.
 * (Visual environment & navigation only; water puzzles and snapping hazards are deferred.)
 */
class LevelTwoEnvironment {
  constructor() {
    this.pointerX = 0;
    this.pointerY = 0;
    this.smoothPointerX = 0;
    this.smoothPointerY = 0;

    this.stars = this._createStars(64);
    this.motes = this._createMotes(44);
    this.stormStreaks = this._createStormStreaks();
    this.farMountainPoints = this._createMountainRidge(18, 476, 108, 43);
    this.midMountainPoints = this._createMountainRidge(20, 535, 132, 71);

    this.cloudLayers = [
      this._createCloudBank(9, 0.14, 22, 405, 550, 0.9, 0.44),
      this._createCloudBank(8, 0.32, 34, 480, 625, 1.08, 0.62),
      this._createCloudBank(6, 0.58, 48, 600, 705, 1.25, 0.46),
    ];

    this.skyWhales = [
      {
        x: 240,
        y: 175,
        scale: 0.72,
        speed: 20,
        parallax: 0.22,
        bobAmp: 8,
        bobSpeed: 0.75,
        phase: 1.1,
        alpha: 0.62,
        flip: false,
        harnessed: true,
      },
      {
        x: 920,
        y: 225,
        scale: 1.08,
        speed: -24,
        parallax: 0.36,
        bobAmp: 10,
        bobSpeed: 0.85,
        phase: 3.2,
        alpha: 0.86,
        flip: true,
        harnessed: true,
      },
      {
        x: 610,
        y: 350,
        scale: 0.46,
        speed: 15,
        parallax: 0.26,
        bobAmp: 5,
        bobSpeed: 1.1,
        phase: 0.5,
        alpha: 0.54,
        flip: false,
        harnessed: false,
      },
    ];

    this.waterfallDrops = this._createWaterfallDrops(30);
    this.pipeBubbles = this._createPipeBubbles(14);
  }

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
        x: this._seeded(i + 21) * 1280,
        y: this._seeded(i + 121) * 320,
        radius: 0.6 + this._seeded(i + 221) * 1.4,
        baseAlpha: 0.22 + this._seeded(i + 321) * 0.55,
        speed: 1.0 + this._seeded(i + 421) * 2.2,
        phase: this._seeded(i + 521) * Math.PI * 2,
      });
    }
    return stars;
  }

  _createMotes(count) {
    const motes = [];
    for (let i = 0; i < count; i++) {
      motes.push({
        x: this._seeded(i + 721) * 1280,
        y: 90 + this._seeded(i + 821) * 600,
        radius: 1.1 + this._seeded(i + 921) * 2.2,
        vx: 10 + this._seeded(i + 1021) * 18,
        vy: -3 - this._seeded(i + 1121) * 9,
        parallax: 0.4 + this._seeded(i + 1221) * 0.55,
        phase: this._seeded(i + 1321) * Math.PI * 2,
        amber: this._seeded(i + 1421) > 0.4,
      });
    }
    return motes;
  }

  _createStormStreaks() {
    return [
      { x: 140, width: 170, angle: 0.42, alpha: 0.036, speed: 0.44, phase: 0.3 },
      { x: 510, width: 210, angle: 0.45, alpha: 0.028, speed: 0.36, phase: 2.1 },
      { x: 880, width: 150, angle: 0.39, alpha: 0.03, speed: 0.5, phase: 4.2 },
    ];
  }

  _createMountainRidge(segments, baseY, maxHeight, seedOffset) {
    const points = [];
    const span = 1600;
    const startX = -160;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const x = startX + t * span;
      const ridgeWave = Math.sin(t * Math.PI * 3.6 + seedOffset) * 0.35 + 0.65;
      const jagged = this._seeded(i * 17 + seedOffset);
      const y = baseY - (0.28 + ridgeWave * jagged) * maxHeight;
      points.push({ x, y });
    }
    return points;
  }

  _createCloudBank(count, parallax, speed, minY, maxY, scaleBase, alpha) {
    const clouds = [];
    for (let i = 0; i < count; i++) {
      const lobes = [];
      const lobeCount = 4 + Math.floor(this._seeded(i * 19 + speed) * 3);
      for (let j = 0; j < lobeCount; j++) {
        lobes.push({
          ox: (j - (lobeCount - 1) * 0.5) * 35 + (this._seeded(i * 33 + j) - 0.5) * 14,
          oy: (this._seeded(i * 49 + j) - 0.5) * 16 - (j === Math.floor(lobeCount / 2) ? 10 : 0),
          rx: 34 + this._seeded(i * 63 + j) * 26,
          ry: 16 + this._seeded(i * 77 + j) * 14,
        });
      }
      clouds.push({
        x: -220 + (i / count) * 1720 + this._seeded(i * 21 + minY) * 85,
        y: minY + this._seeded(i * 25 + maxY) * (maxY - minY),
        scale: scaleBase * (0.8 + this._seeded(i * 31 + speed) * 0.55),
        speed: speed * (0.85 + this._seeded(i * 39 + minY) * 0.3),
        parallax,
        alpha: alpha * (0.8 + this._seeded(i * 43 + maxY) * 0.3),
        lobes,
      });
    }
    return clouds;
  }

  _createWaterfallDrops(count) {
    const drops = [];
    for (let i = 0; i < count; i++) {
      drops.push({
        offset: this._seeded(i + 1521),
        lane: (this._seeded(i + 1621) - 0.5) * 2,
        speed: 0.5 + this._seeded(i + 1721) * 0.55,
        size: 1.2 + this._seeded(i + 1821) * 2.1,
      });
    }
    return drops;
  }

  _createPipeBubbles(count) {
    const bubbles = [];
    for (let i = 0; i < count; i++) {
      bubbles.push({
        progress: i / count,
        offsetX: ((i * 29) % 14) - 7,
        speed: 0.35 + (i % 4) * 0.12,
        radius: 1.3 + (i % 2) * 0.8,
      });
    }
    return bubbles;
  }

  /**
   * Advance ambient Level 2 atmosphere animations.
   * @param {number} dt
   * @param {number} elapsedTime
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
      mote.y += mote.vy * dt + Math.sin(elapsedTime * 1.6 + mote.phase) * 5 * dt;
      if (mote.x > 1340) mote.x = -60;
      if (mote.y < 50) mote.y = 710;
    }

    for (const b of this.pipeBubbles) {
      b.progress = (b.progress + b.speed * dt) % 1;
    }
  }

  _getParallaxOffset(factor, elapsedTime) {
    const ambientX = Math.sin(elapsedTime * 0.2) * 18;
    const ambientY = Math.cos(elapsedTime * 0.16) * 7;
    return {
      x: (ambientX - this.smoothPointerX * 32) * factor,
      y: (ambientY - this.smoothPointerY * 14) * factor,
    };
  }

  /**
   * Compute live platform descriptors for Level 2 in 1280x720 virtual coordinates.
   * @param {number} elapsedTime
   * @returns {Array<{id: string, anchorX: number, anchorY: number, left: number, right: number, getSurfaceY: function(number): number}>}
   */
  getPlatforms(elapsedTime) {
    const pMain = this._getParallaxOffset(0.76, elapsedTime);
    const pEdge = this._getParallaxOffset(0.8, elapsedTime);

    const defs = [
      {
        id: 'l2-start-dock',
        left: 20 + pMain.x,
        right: 255 + pMain.x,
        anchorX: 110 + pMain.x,
        anchorY: 525 + pMain.y + Math.sin(elapsedTime * 0.72 + 0.4) * 3.0,
      },
      {
        id: 'l2-manifold-deck',
        left: 320 + pMain.x,
        right: 525 + pMain.x,
        anchorX: 422 + pMain.x,
        anchorY: 485 + pMain.y + Math.sin(elapsedTime * 0.8 + 1.5) * 2.8,
      },
      {
        id: 'l2-upper-west',
        left: 505 + pMain.x,
        right: 660 + pMain.x,
        anchorX: 582 + pMain.x,
        anchorY: 420 + pMain.y + Math.sin(elapsedTime * 0.92 + 2.3) * 2.4,
      },
      {
        id: 'l2-upper-east',
        left: 735 + pMain.x,
        right: 930 + pMain.x,
        anchorX: 832 + pMain.x,
        anchorY: 395 + pMain.y + Math.sin(elapsedTime * 0.88 + 3.4) * 2.6,
      },
      {
        id: 'l2-lower-west',
        left: 590 + pMain.x,
        right: 765 + pMain.x,
        anchorX: 678 + pMain.x,
        anchorY: 545 + pMain.y + Math.sin(elapsedTime * 0.76 + 2.8) * 3.0,
      },
      {
        id: 'l2-lower-east',
        left: 830 + pMain.x,
        right: 985 + pMain.x,
        anchorX: 908 + pMain.x,
        anchorY: 515 + pMain.y + Math.sin(elapsedTime * 0.84 + 4.1) * 2.8,
      },
      {
        id: 'l2-exit-dock',
        left: 1035 + pEdge.x,
        right: 1255 + pEdge.x,
        anchorX: 1145 + pEdge.x,
        anchorY: 455 + pEdge.y + Math.sin(elapsedTime * 0.68 + 5.0) * 3.0,
      },
    ];

    return defs.map((d) => ({
      id: d.id,
      anchorX: d.anchorX,
      anchorY: d.anchorY,
      left: d.left,
      right: d.right,
      getSurfaceY: () => d.anchorY,
    }));
  }

  /**
   * Return the starting dock platform for Level 2 player spawning.
   * @param {number} elapsedTime
   */
  getStartPlatform(elapsedTime) {
    return this.getPlatforms(elapsedTime)[0];
  }

  /**
   * Render the entire Level 2 advanced sky-whale dockyard scene.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   * @param {number} elapsedTime
   */
  render(ctx, width, height, elapsedTime) {
    this._renderSkyDome(ctx, width, height, elapsedTime);
    this._renderStars(ctx, elapsedTime);
    this._renderCelestialBodies(ctx, elapsedTime);
    this._renderStormStreaks(ctx, height, elapsedTime);

    this._renderMountains(
      ctx,
      height,
      this.farMountainPoints,
      this._getParallaxOffset(0.06, elapsedTime),
      '#222c46',
      'rgba(232, 166, 114, 0.28)'
    );
    this._renderMountains(
      ctx,
      height,
      this.midMountainPoints,
      this._getParallaxOffset(0.13, elapsedTime),
      '#162138',
      'rgba(128, 206, 224, 0.22)'
    );

    this._renderHorizonMist(ctx, width, height);

    // Distant clouds + harnessed dockyard sky-whales + industrial islands
    this._renderCloudLayer(ctx, this.cloudLayers[0], elapsedTime, '#d7c8bc', '#3c526e');
    this._renderSkyWhale(ctx, this.skyWhales[0], elapsedTime);
    this._renderDistantAqueductBastion(ctx, elapsedTime);
    this._renderDistantCraneCitadel(ctx, elapsedTime);

    this._renderSkyWhale(ctx, this.skyWhales[2], elapsedTime);
    this._renderCloudLayer(ctx, this.cloudLayers[1], elapsedTime, '#e6d8cc', '#4b637f');
    this._renderSkyWhale(ctx, this.skyWhales[1], elapsedTime);

    // Foreground Level 2 dockyard architecture, routes, machinery & gates
    const platforms = this.getPlatforms(elapsedTime);
    const byId = {};
    for (const plat of platforms) {
      byId[plat.id] = plat;
    }

    this._renderOverheadWinchGantry(ctx, byId, elapsedTime);
    this._renderRouteGuides(ctx, byId, elapsedTime);
    this._renderAqueductPipes(ctx, byId, elapsedTime);

    this._renderStartBastion(ctx, byId['l2-start-dock'], elapsedTime);
    this._renderManifoldDeck(ctx, byId['l2-manifold-deck'], elapsedTime);
    this._renderUpperCatwalk(ctx, byId['l2-upper-west'], elapsedTime);
    this._renderUpperCraneDeck(ctx, byId['l2-upper-east'], elapsedTime);
    this._renderLowerAqueductPier(ctx, byId['l2-lower-west'], elapsedTime);
    this._renderLowerSluiceDock(ctx, byId['l2-lower-east'], elapsedTime);
    this._renderExitBastion(ctx, byId['l2-exit-dock'], elapsedTime);

    this._renderCloudLayer(ctx, this.cloudLayers[2], elapsedTime, '#eedfd2', '#5b728c');
    this._renderMotes(ctx, elapsedTime);
    this._renderAtmosphereVignette(ctx, width, height);
  }

  _renderSkyDome(ctx, width, height, elapsedTime) {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#070c19');
    sky.addColorStop(0.28, '#13243b');
    sky.addColorStop(0.56, '#23455c');
    sky.addColorStop(0.8, '#6a5b5f');
    sky.addColorStop(1, '#c88b5a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    const p = this._getParallaxOffset(0.03, elapsedTime);
    const stormGlow = ctx.createRadialGradient(
      980 + p.x,
      195 + p.y,
      20,
      980 + p.x,
      195 + p.y,
      500
    );
    stormGlow.addColorStop(0, 'rgba(255, 194, 130, 0.28)');
    stormGlow.addColorStop(0.45, 'rgba(98, 198, 218, 0.14)');
    stormGlow.addColorStop(1, 'rgba(14, 28, 48, 0)');
    ctx.fillStyle = stormGlow;
    ctx.fillRect(0, 0, width, height);
  }

  _renderStars(ctx, elapsedTime) {
    const p = this._getParallaxOffset(0.02, elapsedTime);
    ctx.save();
    for (const star of this.stars) {
      const twinkle = 0.6 + 0.4 * Math.sin(elapsedTime * star.speed + star.phase);
      ctx.fillStyle = `rgba(255, 236, 210, ${(star.baseAlpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(star.x + p.x, star.y + p.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderCelestialBodies(ctx, elapsedTime) {
    const p = this._getParallaxOffset(0.04, elapsedTime);
    const cx = 240 + p.x;
    const cy = 118 + p.y;

    ctx.save();
    const halo = ctx.createRadialGradient(cx, cy, 16, cx, cy, 130);
    halo.addColorStop(0, 'rgba(255, 214, 152, 0.36)');
    halo.addColorStop(0.5, 'rgba(216, 146, 98, 0.12)');
    halo.addColorStop(1, 'rgba(216, 146, 98, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 130, 0, Math.PI * 2);
    ctx.fill();

    // Twin tilted astrolabe rings
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(0.24);
    ctx.strokeStyle = 'rgba(246, 206, 148, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 72, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(-0.46);
    ctx.strokeStyle = 'rgba(136, 224, 240, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 56, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const moonGrad = ctx.createRadialGradient(cx - 8, cy - 8, 4, cx, cy, 31);
    moonGrad.addColorStop(0, '#fff4dc');
    moonGrad.addColorStop(0.7, '#e8b982');
    moonGrad.addColorStop(1, '#a97752');
    ctx.fillStyle = moonGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _renderStormStreaks(ctx, height, elapsedTime) {
    const p = this._getParallaxOffset(0.08, elapsedTime);
    ctx.save();
    for (const ray of this.stormStreaks) {
      const shimmer = 0.72 + 0.28 * Math.sin(elapsedTime * ray.speed + ray.phase);
      const x0 = ray.x + p.x;
      const spread = Math.tan(ray.angle) * height;
      const grad = ctx.createLinearGradient(x0, 0, x0 + spread * 0.5, height * 0.9);
      grad.addColorStop(0, `rgba(255, 204, 146, ${(ray.alpha * shimmer).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(118, 214, 232, ${(ray.alpha * 0.55 * shimmer).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(118, 214, 232, 0)');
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
    const grad = ctx.createLinearGradient(0, 350, 0, height);
    grad.addColorStop(0, fillColor);
    grad.addColorStop(1, 'rgba(16, 26, 44, 0.14)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(points[0].x, height + 40);
    for (const pt of points) {
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.lineTo(points[points.length - 1].x, height + 40);
    ctx.closePath();
    ctx.fill();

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
    const mist = ctx.createLinearGradient(0, height * 0.54, 0, height);
    mist.addColorStop(0, 'rgba(182, 166, 162, 0)');
    mist.addColorStop(0.55, 'rgba(204, 162, 134, 0.22)');
    mist.addColorStop(1, 'rgba(222, 162, 112, 0.36)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, height * 0.54, width, height * 0.46);
  }

  _renderCloudLayer(ctx, clouds, elapsedTime, topColor, bottomColor) {
    ctx.save();
    for (const cloud of clouds) {
      const p = this._getParallaxOffset(cloud.parallax, elapsedTime);
      const cx = cloud.x + p.x;
      const cy = cloud.y + p.y + Math.sin(elapsedTime * 0.45 + cloud.x * 0.01) * 3;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(cloud.scale, cloud.scale);
      ctx.globalAlpha = cloud.alpha;

      const grad = ctx.createLinearGradient(0, -34, 0, 26);
      grad.addColorStop(0, topColor);
      grad.addColorStop(0.55, bottomColor);
      grad.addColorStop(1, 'rgba(34, 48, 68, 0.12)');
      ctx.fillStyle = grad;

      ctx.beginPath();
      for (const lobe of cloud.lobes) {
        ctx.moveTo(lobe.ox + lobe.rx, lobe.oy);
        ctx.ellipse(lobe.ox, lobe.oy, lobe.rx, lobe.ry, 0, 0, Math.PI * 2);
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
    ctx.scale(whale.flip ? -whale.scale : whale.scale, whale.scale);
    ctx.globalAlpha = whale.alpha;

    const wakeGrad = ctx.createLinearGradient(-150, 0, -55, 0);
    wakeGrad.addColorStop(0, 'rgba(235, 190, 128, 0)');
    wakeGrad.addColorStop(1, 'rgba(138, 228, 244, 0.25)');
    ctx.strokeStyle = wakeGrad;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-148, flukeSwing * 0.4 - 4);
    ctx.quadraticCurveTo(-105, -6, -78, 0);
    ctx.stroke();

    const bodyGrad = ctx.createLinearGradient(0, -34, 0, 34);
    bodyGrad.addColorStop(0, '#324a68');
    bodyGrad.addColorStop(0.55, '#1d2f49');
    bodyGrad.addColorStop(1, '#101d31');
    ctx.fillStyle = bodyGrad;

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

    // Brass dockyard harness & trailing tow-cable on working sky-whales
    if (whale.harnessed) {
      ctx.strokeStyle = '#d4a35d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(24, -22);
      ctx.quadraticCurveTo(18, 2, 22, 22);
      ctx.moveTo(-12, -20);
      ctx.quadraticCurveTo(-16, 2, -10, 22);
      ctx.stroke();

      // Harness saddle & glowing mooring lantern
      ctx.fillStyle = '#5c4132';
      ctx.beginPath();
      ctx.roundRect(-8, -28, 26, 9, 3);
      ctx.fill();
      ctx.fillStyle = '#8ef6ff';
      ctx.beginPath();
      ctx.arc(5, -28, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Trailing tether line
      ctx.strokeStyle = 'rgba(232, 198, 138, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(-14, 20);
      ctx.quadraticCurveTo(-48, 38, -86, 52 + finSwing * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Pectoral fin
    ctx.fillStyle = '#162940';
    ctx.beginPath();
    ctx.moveTo(22, 12);
    ctx.quadraticCurveTo(6, 36 + finSwing, -22, 42 + finSwing);
    ctx.quadraticCurveTo(-6, 24 + finSwing * 0.4, 2, 14);
    ctx.closePath();
    ctx.fill();

    // Bioluminescent markings
    ctx.fillStyle = 'rgba(136, 240, 248, 0.78)';
    for (const [dx, dy, r] of [[48, 3, 2.2], [30, -4, 1.7], [14, -6, 1.5], [-4, -5, 1.4]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderDistantAqueductBastion(ctx, elapsedTime) {
    const p = this._getParallaxOffset(0.3, elapsedTime);
    const hover = Math.sin(elapsedTime * 0.65 + 0.8) * 5;
    const x = 195 + p.x;
    const y = 305 + p.y + hover;

    ctx.save();
    ctx.translate(x, y);
    this._renderWaterfall(ctx, -40, 6, 14, 185, elapsedTime, 0.65);
    this._renderWaterfall(ctx, 48, 8, 12, 165, elapsedTime, 0.55);

    const rockGrad = ctx.createLinearGradient(0, -10, 0, 118);
    rockGrad.addColorStop(0, '#364458');
    rockGrad.addColorStop(1, '#121b2b');
    ctx.fillStyle = rockGrad;
    ctx.beginPath();
    ctx.moveTo(-90, 2);
    ctx.lineTo(86, 2);
    ctx.lineTo(66, 52);
    ctx.lineTo(22, 98);
    ctx.lineTo(-14, 84);
    ctx.lineTo(-42, 108);
    ctx.lineTo(-76, 48);
    ctx.closePath();
    ctx.fill();

    // Distant stone aqueduct arches & brass water tank silhouette
    ctx.fillStyle = '#253347';
    ctx.fillRect(-52, -38, 104, 40);
    ctx.fillStyle = '#152031';
    ctx.beginPath();
    ctx.arc(-24, -10, 12, Math.PI, 0);
    ctx.arc(24, -10, 12, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#9c7343';
    ctx.fillRect(-10, -68, 20, 30);
    this._renderLanternGlow(ctx, 0, -72, 24, 'rgba(128, 240, 248, 0.78)', elapsedTime);
    ctx.restore();
  }

  _renderDistantCraneCitadel(ctx, elapsedTime) {
    const p = this._getParallaxOffset(0.38, elapsedTime);
    const hover = Math.sin(elapsedTime * 0.56 + 2.5) * 6;
    const x = 1075 + p.x;
    const y = 275 + p.y + hover;

    ctx.save();
    ctx.translate(x, y);

    const rockGrad = ctx.createLinearGradient(0, -10, 0, 130);
    rockGrad.addColorStop(0, '#344257');
    rockGrad.addColorStop(1, '#101826');
    ctx.fillStyle = rockGrad;
    ctx.beginPath();
    ctx.moveTo(-84, 4);
    ctx.lineTo(86, 4);
    ctx.lineTo(64, 58);
    ctx.lineTo(14, 122);
    ctx.lineTo(-24, 92);
    ctx.lineTo(-64, 62);
    ctx.closePath();
    ctx.fill();

    // Distant gantry crane & rotating flywheel
    ctx.strokeStyle = '#3b4b5f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-24, 4);
    ctx.lineTo(-10, -78);
    ctx.lineTo(54, -64);
    ctx.moveTo(-10, -48);
    ctx.lineTo(36, -68);
    ctx.stroke();

    ctx.save();
    ctx.translate(-10, -78);
    ctx.rotate(elapsedTime * 0.7);
    ctx.strokeStyle = '#b48a52';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.moveTo(-12, 0);
    ctx.lineTo(12, 0);
    ctx.moveTo(0, -12);
    ctx.lineTo(0, 12);
    ctx.stroke();
    ctx.restore();

    this._renderLanternGlow(ctx, 54, -62, 26, 'rgba(255, 198, 118, 0.85)', elapsedTime);
    ctx.restore();
  }

  /**
   * Render overhead steel winch truss & static cable rigging above the Upper Route.
   */
  _renderOverheadWinchGantry(ctx, byId, elapsedTime) {
    const upperWest = byId['l2-upper-west'];
    const upperEast = byId['l2-upper-east'];
    if (!upperWest || !upperEast) {
      return;
    }

    const leftX = upperWest.left + 20;
    const rightX = upperEast.right - 20;
    const beamY = 236 + Math.sin(elapsedTime * 0.7) * 1.5;

    ctx.save();
    // Main horizontal gantry truss beam
    ctx.fillStyle = '#26364a';
    ctx.strokeStyle = '#8b6a46';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(leftX - 18, beamY, rightX - leftX + 36, 16, 4);
    ctx.fill();
    ctx.stroke();

    // Truss diagonal cross-bracing
    ctx.strokeStyle = 'rgba(182, 152, 112, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let tx = leftX; tx < rightX - 24; tx += 36) {
      ctx.moveTo(tx, beamY + 2);
      ctx.lineTo(tx + 18, beamY + 14);
      ctx.lineTo(tx + 36, beamY + 2);
    }
    ctx.stroke();

    // Three heavy brass winch drums suspended along the gantry (visual rigging only)
    const winchSpecs = [
      { x: upperWest.anchorX - 38, targetY: upperWest.anchorY, label: false },
      { x: upperEast.anchorX - 42, targetY: upperEast.anchorY, label: true },
      { x: upperEast.anchorX + 54, targetY: upperEast.anchorY, label: false },
    ];

    for (let i = 0; i < winchSpecs.length; i++) {
      const w = winchSpecs[i];
      const sway = Math.sin(elapsedTime * 1.6 + i * 1.4) * 3;

      // Brass winch drum housing
      ctx.fillStyle = '#6f4e2f';
      ctx.beginPath();
      ctx.roundRect(w.x - 14, beamY + 14, 28, 16, 4);
      ctx.fill();
      ctx.fillStyle = '#dfB46e';
      ctx.beginPath();
      ctx.arc(w.x, beamY + 22, 6, 0, Math.PI * 2);
      ctx.fill();

      // Calm idle winch cable & counter-weight bob (NOT an active hazard in this task)
      ctx.strokeStyle = 'rgba(156, 208, 228, 0.45)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(w.x, beamY + 30);
      ctx.quadraticCurveTo(w.x + sway, (beamY + 30 + w.targetY - 76) * 0.5, w.x + sway * 0.5, w.targetY - 78);
      ctx.stroke();

      ctx.fillStyle = '#9bb8cc';
      ctx.beginPath();
      ctx.arc(w.x + sway * 0.5, w.targetY - 78, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    this._renderBadge(
      ctx,
      (leftX + rightX) * 0.5,
      beamY - 14,
      'WINCH GANTRY',
      '#e9cfa2',
      'rgba(218, 178, 118, 0.72)'
    );
    ctx.restore();
  }

  /**
   * Render subtle directional route arcs so upper & lower paths are immediately readable.
   */
  _renderRouteGuides(ctx, byId, elapsedTime) {
    const start = byId['l2-start-dock'];
    const hub = byId['l2-manifold-deck'];
    const uw = byId['l2-upper-west'];
    const ue = byId['l2-upper-east'];
    const lw = byId['l2-lower-west'];
    const le = byId['l2-lower-east'];
    const exit = byId['l2-exit-dock'];
    if (!start || !hub || !uw || !ue || !lw || !le || !exit) {
      return;
    }

    const dashOffset = -(elapsedTime * 22) % 18;
    ctx.save();
    ctx.setLineDash([5, 7]);
    ctx.lineDashOffset = dashOffset;
    ctx.lineWidth = 1.6;

    // Start -> Hub
    ctx.strokeStyle = 'rgba(136, 236, 246, 0.42)';
    ctx.beginPath();
    ctx.moveTo(start.right - 12, start.anchorY - 18);
    ctx.quadraticCurveTo((start.right + hub.left) * 0.5, start.anchorY - 56, hub.left + 12, hub.anchorY - 18);
    ctx.stroke();

    // Upper Route arcs (warm amber-gold)
    ctx.strokeStyle = 'rgba(244, 202, 132, 0.44)';
    ctx.beginPath();
    ctx.moveTo(hub.right - 22, hub.anchorY - 20);
    ctx.quadraticCurveTo(hub.right - 8, uw.anchorY - 38, uw.left + 16, uw.anchorY - 18);
    ctx.moveTo(uw.right - 10, uw.anchorY - 18);
    ctx.quadraticCurveTo((uw.right + ue.left) * 0.5, uw.anchorY - 48, ue.left + 14, ue.anchorY - 18);
    ctx.moveTo(ue.right - 10, ue.anchorY - 18);
    ctx.quadraticCurveTo((ue.right + exit.left) * 0.5, ue.anchorY - 36, exit.left + 18, exit.anchorY - 22);
    ctx.stroke();

    // Lower Route arcs (aqua-cyan)
    ctx.strokeStyle = 'rgba(128, 236, 248, 0.42)';
    ctx.beginPath();
    ctx.moveTo(hub.right - 10, hub.anchorY - 12);
    ctx.quadraticCurveTo((hub.right + lw.left) * 0.5, hub.anchorY - 18, lw.left + 16, lw.anchorY - 18);
    ctx.moveTo(lw.right - 10, lw.anchorY - 18);
    ctx.quadraticCurveTo((lw.right + le.left) * 0.5, lw.anchorY - 52, le.left + 16, le.anchorY - 18);
    ctx.moveTo(le.right - 10, le.anchorY - 18);
    ctx.quadraticCurveTo((le.right + exit.left) * 0.5, exit.anchorY - 38, exit.left + 14, exit.anchorY - 14);
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Render connecting copper/glass water machinery pipes linking dock platforms.
   */
  _renderAqueductPipes(ctx, byId, elapsedTime) {
    const start = byId['l2-start-dock'];
    const hub = byId['l2-manifold-deck'];
    const lw = byId['l2-lower-west'];
    const le = byId['l2-lower-east'];
    const exit = byId['l2-exit-dock'];
    if (!start || !hub || !lw || !le || !exit) {
      return;
    }

    ctx.save();
    // Underslung aqueduct conduit: Start -> Manifold -> Lower Pier -> Lower Sluice -> Exit
    const links = [
      [start.right - 16, start.anchorY + 12, hub.left + 16, hub.anchorY + 14],
      [hub.right - 16, hub.anchorY + 14, lw.left + 16, lw.anchorY + 14],
      [lw.right - 14, lw.anchorY + 14, le.left + 14, le.anchorY + 14],
      [le.right - 14, le.anchorY + 12, exit.left + 18, exit.anchorY + 14],
    ];

    for (let i = 0; i < links.length; i++) {
      const [x1, y1, x2, y2] = links[i];
      const midX = (x1 + x2) * 0.5;
      const sag = Math.max(y1, y2) + 18;

      ctx.strokeStyle = '#5c4129';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(midX, sag, x2, y2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(118, 232, 246, 0.5)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(midX, sag, x2, y2);
      ctx.stroke();

      // Animated luminous flow pulse along pipe
      const t = (elapsedTime * 0.55 + i * 0.25) % 1;
      const mt = 1 - t;
      const px = mt * mt * x1 + 2 * mt * t * midX + t * t * x2;
      const py = mt * mt * y1 + 2 * mt * t * sag + t * t * y2;
      ctx.fillStyle = '#c8fbff';
      ctx.beginPath();
      ctx.arc(px, py, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Shared helper to render reinforced industrial dock platforms.
   */
  _renderDockChassis(ctx, plat, options = {}) {
    const left = plat.left;
    const right = plat.right;
    const width = right - left;
    const y = plat.anchorY;
    const depth = options.depth || 56;
    const accent = options.accent || '#e0b370';
    const deckTop = options.deckTop || '#71513b';
    const deckBot = options.deckBot || '#422c20';

    ctx.save();
    // Craggy basalt underside hull
    const rockGrad = ctx.createLinearGradient(0, y + 6, 0, y + depth);
    rockGrad.addColorStop(0, '#324256');
    rockGrad.addColorStop(0.55, '#1d293a');
    rockGrad.addColorStop(1, '#0e1624');
    ctx.fillStyle = rockGrad;
    ctx.beginPath();
    ctx.moveTo(left + 6, y + 8);
    ctx.lineTo(right - 6, y + 8);
    ctx.lineTo(right - width * 0.16, y + depth * 0.65);
    ctx.lineTo(left + width * 0.56, y + depth);
    ctx.lineTo(left + width * 0.34, y + depth * 0.72);
    ctx.lineTo(left + width * 0.14, y + depth * 0.55);
    ctx.closePath();
    ctx.fill();

    // Iron support brackets underneath deck
    ctx.strokeStyle = '#4c5e72';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(left + 18, y + 26);
    ctx.lineTo(left + 38, y + 10);
    ctx.moveTo(right - 18, y + 26);
    ctx.lineTo(right - 38, y + 10);
    ctx.stroke();

    // Main walkable timber & brass-trimmed platform deck
    const deckGrad = ctx.createLinearGradient(0, y, 0, y + 12);
    deckGrad.addColorStop(0, deckTop);
    deckGrad.addColorStop(1, deckBot);
    ctx.fillStyle = deckGrad;
    ctx.beginPath();
    ctx.roundRect(left, y, width, 12, 3);
    ctx.fill();

    // Crisp top-edge highlight so every platform edge is unmistakable
    ctx.fillStyle = accent;
    ctx.fillRect(left + 3, y, width - 6, 2.5);

    // Brass rivets along front face
    ctx.fillStyle = 'rgba(235, 202, 146, 0.65)';
    for (let rx = left + 14; rx < right - 10; rx += 28) {
      ctx.beginPath();
      ctx.arc(rx, y + 6.5, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _renderStartBastion(ctx, plat, elapsedTime) {
    if (!plat) return;
    const x = plat.anchorX;
    const y = plat.anchorY;

    ctx.save();
    this._renderWaterfall(ctx, x - 34, y + 14, 24, 170, elapsedTime, 0.85);
    this._renderDockChassis(ctx, plat, {
      depth: 120,
      accent: '#8ef6ff',
      deckTop: '#6c5240',
      deckBot: '#3c2a21',
    });

    // Left mooring post & glowing START beacon
    const postX = plat.left + 34;
    ctx.fillStyle = '#3f2e25';
    ctx.fillRect(postX - 4, y - 52, 8, 52);
    ctx.fillStyle = '#d6a964';
    ctx.fillRect(postX - 7, y - 54, 14, 5);
    this._renderLanternGlow(ctx, postX, y - 62, 26, 'rgba(136, 246, 255, 0.92)', elapsedTime);

    // Visible Intake Siphon Pump on right half of starting dock
    const pumpX = plat.right - 52;
    ctx.fillStyle = '#33485c';
    ctx.fillRect(pumpX - 24, y - 6, 48, 6);
    const housingGrad = ctx.createLinearGradient(pumpX - 12, y - 44, pumpX + 12, y - 6);
    housingGrad.addColorStop(0, '#c89b58');
    housingGrad.addColorStop(1, '#5c3f22');
    ctx.fillStyle = housingGrad;
    ctx.beginPath();
    ctx.roundRect(pumpX - 12, y - 42, 24, 36, 4);
    ctx.fill();

    // Glowing aqua pressure core inside intake pump
    ctx.fillStyle = 'rgba(128, 244, 255, 0.78)';
    ctx.beginPath();
    ctx.roundRect(pumpX - 6, y - 34, 12, 20, 3);
    ctx.fill();

    // Spinning flywheel gear on pump
    ctx.save();
    ctx.translate(pumpX - 12, y - 24);
    ctx.rotate(elapsedTime * 1.4);
    ctx.fillStyle = '#e5be78';
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.fillRect(-1.4, -8, 2.8, 16);
    }
    ctx.restore();

    this._renderBadge(ctx, Math.max(plat.left + 84, postX + 44), y - 88, 'START · MOORING DECK', '#b4fbff', 'rgba(128, 244, 250, 0.85)');
    ctx.restore();
  }

  _renderManifoldDeck(ctx, plat, elapsedTime) {
    if (!plat) return;
    const x = plat.anchorX;
    const y = plat.anchorY;

    ctx.save();
    this._renderDockChassis(ctx, plat, {
      depth: 74,
      accent: '#e6c387',
      deckTop: '#644a38',
      deckBot: '#39271d',
    });

    // Dual-Chamber Clepsydra Regulator (Visible Water Machinery centerpiece)
    ctx.save();
    ctx.translate(x - 10, y);

    // Stone & brass machinery plinth
    ctx.fillStyle = '#364d63';
    ctx.beginPath();
    ctx.roundRect(-52, -8, 104, 8, 3);
    ctx.fill();

    // Overhead copper manifold header bridging both cylinders
    ctx.strokeStyle = '#c89b58';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-26, -54);
    ctx.lineTo(-26, -68);
    ctx.lineTo(26, -68);
    ctx.lineTo(26, -54);
    ctx.stroke();

    // Twin glass water cylinders with animated fluid & bubbles
    this._renderMachineryTank(ctx, -26, -8, 0.68, elapsedTime);
    this._renderMachineryTank(ctx, 26, -8, 0.44, elapsedTime + 1.2);

    // Center brass turbine wheel & pressure dial
    ctx.save();
    ctx.translate(0, -34);
    ctx.rotate(elapsedTime * 1.8);
    ctx.strokeStyle = '#e6c387';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.moveTo(Math.cos(a) * -11, Math.sin(a) * -11);
      ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
    }
    ctx.stroke();
    ctx.fillStyle = '#8ef6ff';
    ctx.beginPath();
    ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // Route split signpost on right edge of hub
    const signX = plat.right - 22;
    ctx.fillStyle = '#4e392d';
    ctx.fillRect(signX - 2, y - 48, 4, 48);
    this._renderLanternGlow(ctx, signX, y - 50, 18, 'rgba(255, 210, 128, 0.85)', elapsedTime);

    this._renderBadge(ctx, x - 22, y - 92, 'WATER MACHINERY', '#e8f9ff', 'rgba(136, 232, 246, 0.78)');
    this._renderBadge(ctx, signX - 24, y - 66, 'ROUTES: UPPER / LOWER', '#ffe4b0', 'rgba(230, 195, 135, 0.82)');
    ctx.restore();
  }

  _renderMachineryTank(ctx, offsetX, baseY, fillRatio, elapsedTime) {
    ctx.save();
    ctx.translate(offsetX, baseY);

    ctx.fillStyle = 'rgba(18, 46, 72, 0.48)';
    ctx.strokeStyle = 'rgba(164, 232, 246, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-13, -48, 26, 48, 4);
    ctx.fill();
    ctx.stroke();

    const waterH = 44 * fillRatio;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-11.5, -46, 23, 44, 3);
    ctx.clip();

    const grad = ctx.createLinearGradient(0, -waterH, 0, 0);
    grad.addColorStop(0, 'rgba(148, 248, 255, 0.92)');
    grad.addColorStop(1, 'rgba(28, 126, 172, 0.94)');
    ctx.fillStyle = grad;
    const wave = Math.sin(elapsedTime * 3.5 + offsetX) * 1.6;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(-12, -waterH + wave);
    ctx.quadraticCurveTo(0, -waterH - wave, 12, -waterH + wave);
    ctx.lineTo(12, 0);
    ctx.closePath();
    ctx.fill();

    // Rising bubbles
    ctx.fillStyle = 'rgba(230, 254, 255, 0.75)';
    for (let i = 0; i < 4; i++) {
      const b = this.pipeBubbles[(i * 3 + (offsetX > 0 ? 1 : 0)) % this.pipeBubbles.length];
      ctx.beginPath();
      ctx.arc(b.offsetX * 0.7, -b.progress * waterH, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Brass caps
    ctx.fillStyle = '#c89b58';
    ctx.fillRect(-14, -51, 28, 4);
    ctx.fillRect(-14, -2, 28, 4);
    ctx.restore();
  }

  _renderUpperCatwalk(ctx, plat, elapsedTime) {
    if (!plat) return;
    ctx.save();
    this._renderDockChassis(ctx, plat, {
      depth: 38,
      accent: '#f2c67c',
      deckTop: '#5b4c46',
      deckBot: '#322b2c',
    });

    // Open Gate Archway #1 (Upper Winch Gate)
    const gateX = plat.anchorX + 18;
    this._renderEnvironmentalGate(ctx, gateX, plat.anchorY, 'UPPER GATE', '#ffd89a', 'rgba(242, 198, 124, 0.85)', elapsedTime);
    ctx.restore();
  }

  _renderUpperCraneDeck(ctx, plat, elapsedTime) {
    if (!plat) return;
    const y = plat.anchorY;

    ctx.save();
    this._renderDockChassis(ctx, plat, {
      depth: 44,
      accent: '#f2c67c',
      deckTop: '#5e4c43',
      deckBot: '#342926',
    });

    // Overhead water-conduit pipe bridging along upper deck right edge
    ctx.strokeStyle = '#b4874b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(plat.left + 18, y);
    ctx.lineTo(plat.left + 18, y - 42);
    ctx.lineTo(plat.right - 22, y - 42);
    ctx.lineTo(plat.right - 22, y);
    ctx.stroke();

    // Mooring winch post with coiled rope & warm lantern
    const bollardX = plat.anchorX + 12;
    ctx.fillStyle = '#4f3a2e';
    ctx.fillRect(bollardX - 5, y - 26, 10, 26);
    ctx.fillStyle = '#d4a35d';
    ctx.fillRect(bollardX - 8, y - 28, 16, 4);
    this._renderLanternGlow(ctx, bollardX, y - 34, 22, 'rgba(255, 206, 128, 0.88)', elapsedTime);
    ctx.restore();
  }

  _renderLowerAqueductPier(ctx, plat, elapsedTime) {
    if (!plat) return;
    const x = plat.anchorX;
    const y = plat.anchorY;

    ctx.save();
    this._renderWaterfall(ctx, x + 36, y + 10, 18, 145, elapsedTime, 0.78);
    this._renderDockChassis(ctx, plat, {
      depth: 52,
      accent: '#7feef8',
      deckTop: '#4c5f68',
      deckBot: '#293844',
    });

    // Underslung Brass Waterwheel (Visible Water Machinery)
    ctx.save();
    ctx.translate(x - 24, y + 26);
    ctx.rotate(elapsedTime * 1.25);
    ctx.strokeStyle = '#c89b58';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 23, Math.sin(a) * 23);
    }
    ctx.stroke();
    ctx.fillStyle = '#8ef6ff';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Aqueduct valve stanchion on deck
    ctx.fillStyle = '#425b70';
    ctx.fillRect(x - 30, y - 34, 12, 34);
    ctx.strokeStyle = '#e0b56d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(x - 24, y - 26, 8, 0, Math.PI * 2);
    ctx.stroke();
    this._renderLanternGlow(ctx, x + 44, y - 24, 20, 'rgba(130, 245, 238, 0.85)', elapsedTime);
    ctx.restore();
  }

  _renderLowerSluiceDock(ctx, plat, elapsedTime) {
    if (!plat) return;
    ctx.save();
    this._renderDockChassis(ctx, plat, {
      depth: 48,
      accent: '#7feef8',
      deckTop: '#4c5e66',
      deckBot: '#293640',
    });

    // Open Gate Archway #2 (Lower Aqueduct Gate)
    const gateX = plat.anchorX + 8;
    this._renderEnvironmentalGate(ctx, gateX, plat.anchorY, 'LOWER GATE', '#a8f8fd', 'rgba(128, 244, 250, 0.85)', elapsedTime);
    ctx.restore();
  }

  _renderExitBastion(ctx, plat, elapsedTime) {
    if (!plat) return;
    const x = plat.anchorX;
    const y = plat.anchorY;

    ctx.save();
    this._renderWaterfall(ctx, x + 44, y + 12, 22, 190, elapsedTime, 0.8);
    this._renderDockChassis(ctx, plat, {
      depth: 112,
      accent: '#ffe39e',
      deckTop: '#6b5342',
      deckBot: '#392820',
    });

    // Grand Harpoon-Winch Exit Archway
    const exitX = plat.right - 68;
    ctx.save();
    ctx.translate(exitX, y);

    const pulse = 0.65 + 0.35 * Math.sin(elapsedTime * 3.0);
    const portalGlow = ctx.createRadialGradient(0, -38, 8, 0, -38, 56 * pulse);
    portalGlow.addColorStop(0, 'rgba(255, 224, 146, 0.56)');
    portalGlow.addColorStop(0.55, 'rgba(128, 244, 255, 0.25)');
    portalGlow.addColorStop(1, 'rgba(128, 244, 255, 0)');
    ctx.fillStyle = portalGlow;
    ctx.beginPath();
    ctx.arc(0, -38, 56 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Twin winch-armored gate pillars
    ctx.fillStyle = '#2b3d52';
    ctx.fillRect(-24, -68, 9, 68);
    ctx.fillRect(15, -68, 9, 68);
    ctx.beginPath();
    ctx.arc(0, -68, 24, Math.PI, 0);
    ctx.fill();

    // Brass harpoon crest & crown
    ctx.fillStyle = '#d6a964';
    ctx.beginPath();
    ctx.roundRect(-28, -74, 56, 7, 3);
    ctx.fill();

    // Standby luminous exit portal field
    const vortexGrad = ctx.createLinearGradient(0, -64, 0, 0);
    vortexGrad.addColorStop(0, 'rgba(255, 226, 152, 0.82)');
    vortexGrad.addColorStop(0.5, 'rgba(124, 238, 250, 0.72)');
    vortexGrad.addColorStop(1, 'rgba(34, 118, 160, 0.72)');
    ctx.fillStyle = vortexGrad;
    ctx.beginPath();
    ctx.arc(0, -60, 15, Math.PI, 0);
    ctx.lineTo(15, 0);
    ctx.lineTo(-15, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 244, 198, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, -30 + Math.sin(elapsedTime * 3.2) * 5, 10, 3.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();

    this._renderLanternGlow(ctx, plat.left + 28, y - 28, 22, 'rgba(255, 206, 128, 0.85)', elapsedTime);
    ctx.fillStyle = '#4e392d';
    ctx.fillRect(plat.left + 26, y - 24, 4, 24);

    this._renderBadge(ctx, exitX, y - 104, 'EXIT · HARPOON ARCH', '#ffe8aa', 'rgba(240, 206, 134, 0.94)');
    ctx.restore();
  }

  /**
   * Render an open passable mechanical gate archway (non-blocking visual landmark).
   */
  _renderEnvironmentalGate(ctx, x, y, label, textColor, borderColor, elapsedTime) {
    ctx.save();
    ctx.translate(x, y);

    const pillarGrad = ctx.createLinearGradient(-12, -82, 12, 0);
    pillarGrad.addColorStop(0, '#445c74');
    pillarGrad.addColorStop(1, '#202f40');
    ctx.fillStyle = pillarGrad;
    ctx.fillRect(-15, -78, 7, 78);
    ctx.fillRect(8, -78, 7, 78);

    // Brass crossbar & counterweight pulley
    ctx.fillStyle = '#c89b58';
    ctx.beginPath();
    ctx.roundRect(-19, -86, 38, 9, 3);
    ctx.fill();

    // Subtle open archway shimmer
    const pulse = 0.35 + 0.25 * Math.sin(elapsedTime * 3.2);
    ctx.strokeStyle = `rgba(148, 242, 255, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(-7, -76, 14, 74);
    ctx.setLineDash([]);

    ctx.fillStyle = textColor;
    ctx.beginPath();
    ctx.arc(0, -81.5, 3.5, 0, Math.PI * 2);
    ctx.fill();

    this._renderBadge(ctx, 0, -104, label, textColor, borderColor);
    ctx.restore();
  }

  _renderWaterfall(ctx, x, y, width, height, elapsedTime, intensity) {
    ctx.save();
    const streamGrad = ctx.createLinearGradient(x, y, x, y + height);
    streamGrad.addColorStop(0, `rgba(170, 248, 255, ${(0.86 * intensity).toFixed(2)})`);
    streamGrad.addColorStop(0.55, `rgba(104, 218, 236, ${(0.56 * intensity).toFixed(2)})`);
    streamGrad.addColorStop(1, 'rgba(104, 218, 236, 0)');
    ctx.fillStyle = streamGrad;
    ctx.beginPath();
    ctx.moveTo(x - width * 0.5, y);
    ctx.lineTo(x + width * 0.5, y);
    ctx.lineTo(x + width * 0.65, y + height);
    ctx.lineTo(x - width * 0.65, y + height);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = `rgba(225, 252, 255, ${(0.45 * intensity).toFixed(2)})`;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const rx = x + ((i - 1) / 1.5) * (width * 0.48);
      const offset = (elapsedTime * (74 + i * 18)) % 46;
      ctx.beginPath();
      ctx.setLineDash([18, 28]);
      ctx.lineDashOffset = -offset;
      ctx.moveTo(rx, y + 2);
      ctx.lineTo(rx, y + height * 0.9);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    ctx.fillStyle = `rgba(218, 252, 255, ${(0.68 * intensity).toFixed(2)})`;
    for (const drop of this.waterfallDrops) {
      const progress = (drop.offset + elapsedTime * drop.speed) % 1;
      const dx = x + drop.lane * width * (0.45 + progress * 0.35);
      const dy = y + progress * height * 0.92;
      ctx.globalAlpha = (1 - progress) * 0.72 * intensity;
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
    glow.addColorStop(0.24, color);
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
      const pulse = 0.45 + 0.55 * Math.sin(elapsedTime * 2.4 + mote.phase);
      ctx.fillStyle = mote.amber
        ? `rgba(255, 206, 136, ${(0.58 * pulse).toFixed(3)})`
        : `rgba(148, 245, 248, ${(0.58 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mote.x + p.x, mote.y + p.y, mote.radius, 0, Math.PI * 2);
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
    vignette.addColorStop(1, 'rgba(4, 8, 16, 0.44)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }

  _renderBadge(ctx, x, y, text, textColor, borderColor) {
    ctx.save();
    ctx.font = '700 10.5px system-ui, -apple-system, sans-serif';
    const w = ctx.measureText(text).width + 20;
    const h = 21;
    ctx.fillStyle = 'rgba(5, 14, 28, 0.92)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.2;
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
