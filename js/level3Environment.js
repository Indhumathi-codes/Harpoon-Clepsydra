'use strict';

/**
 * HARPOON CLEPSYDRA
 * Level 3 – The Sky-Whale Heart environment:
 * Bioluminescent inner chamber of the colossal Sky-Whale featuring sweeping rib-vaults,
 * multi-height floating platforms, ancient water machinery, suspended vessels,
 * open gate landmarks, polarity pedestals, and the Sky-Whale Heart sanctum.
 * (Environment and navigation only; Level 3 puzzles and final challenge are deferred.)
 */
class LevelThreeEnvironment {
  constructor() {
    this.pointerX = 0;
    this.pointerY = 0;
    this.smoothPointerX = 0;
    this.smoothPointerY = 0;

    this.stars = this._createStars(72);
    this.spores = this._createBioSpores(56);
    this.ribArches = [
      { x: 185, topY: 42, spread: 210, thickness: 19, parallax: 0.14, phase: 0.2 },
      { x: 465, topY: 22, spread: 255, thickness: 22, parallax: 0.2, phase: 1.1 },
      { x: 775, topY: 16, spread: 270, thickness: 23, parallax: 0.24, phase: 2.0 },
      { x: 1090, topY: 36, spread: 235, thickness: 20, parallax: 0.18, phase: 2.9 },
    ];

    this.cloudLayers = [
      this._createCloudBank(8, 0.14, 24, 445, 585, 0.95, 0.42),
      this._createCloudBank(7, 0.34, 36, 530, 650, 1.15, 0.56),
      this._createCloudBank(6, 0.62, 46, 625, 710, 1.3, 0.44),
    ];

    this.skyWhales = [
      {
        x: 210,
        y: 165,
        scale: 0.62,
        speed: 16,
        parallax: 0.16,
        bobAmp: 7,
        bobSpeed: 0.72,
        phase: 0.9,
        alpha: 0.46,
        flip: false,
      },
      {
        x: 920,
        y: 148,
        scale: 0.88,
        speed: -18,
        parallax: 0.22,
        bobAmp: 9,
        bobSpeed: 0.8,
        phase: 2.6,
        alpha: 0.58,
        flip: true,
      },
    ];

    this.waterfallDrops = this._createWaterfallDrops(34);
  }

  _seeded(seed) {
    const x = Math.sin(seed * 149.3 + 271.9) * 43758.5453123;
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
        x: this._seeded(i + 11) * 1280,
        y: this._seeded(i + 111) * 290,
        radius: 0.6 + this._seeded(i + 211) * 1.4,
        baseAlpha: 0.2 + this._seeded(i + 311) * 0.58,
        speed: 0.9 + this._seeded(i + 411) * 2.1,
        phase: this._seeded(i + 511) * Math.PI * 2,
      });
    }
    return stars;
  }

  _createBioSpores(count) {
    const spores = [];
    for (let i = 0; i < count; i++) {
      spores.push({
        x: this._seeded(i + 701) * 1280,
        y: 70 + this._seeded(i + 801) * 615,
        radius: 1.2 + this._seeded(i + 901) * 2.3,
        vx: 7 + this._seeded(i + 1001) * 14,
        vy: -5 - this._seeded(i + 1101) * 10,
        parallax: 0.35 + this._seeded(i + 1201) * 0.6,
        phase: this._seeded(i + 1301) * Math.PI * 2,
        warm: this._seeded(i + 1401) > 0.55,
      });
    }
    return spores;
  }

  _createCloudBank(count, parallax, speed, minY, maxY, scale, alpha) {
    const clouds = [];
    for (let i = 0; i < count; i++) {
      const s = i * 31 + Math.round(parallax * 100);
      clouds.push({
        x: this._seeded(s + 1) * 1480 - 100,
        y: minY + this._seeded(s + 2) * (maxY - minY),
        width: (155 + this._seeded(s + 3) * 135) * scale,
        height: (42 + this._seeded(s + 4) * 30) * scale,
        speed: speed * (0.78 + this._seeded(s + 5) * 0.44),
        bobSpeed: 0.4 + this._seeded(s + 6) * 0.5,
        phase: this._seeded(s + 7) * Math.PI * 2,
        alpha: alpha * (0.76 + this._seeded(s + 8) * 0.28),
        parallax,
      });
    }
    return clouds;
  }

  _createWaterfallDrops(count) {
    const drops = [];
    for (let i = 0; i < count; i++) {
      drops.push({
        lane: (i % 5) / 4,
        t: this._seeded(i + 1701),
        speed: 0.72 + this._seeded(i + 1801) * 0.55,
        size: 1.6 + this._seeded(i + 1901) * 2.1,
      });
    }
    return drops;
  }

  /**
   * Advance ambient Level 3 clouds, drifting spores, waterfalls, and external sky-whales.
   * @param {number} dt
   * @param {number} elapsedTime
   */
  update(dt, elapsedTime) {
    const pointerEase = 1 - Math.exp(-dt * 4);
    this.smoothPointerX += (this.pointerX - this.smoothPointerX) * pointerEase;
    this.smoothPointerY += (this.pointerY - this.smoothPointerY) * pointerEase;

    for (const layer of this.cloudLayers) {
      for (const cloud of layer) {
        cloud.x += cloud.speed * dt;
        if (cloud.x - cloud.width > 1390) {
          cloud.x = -cloud.width - 75;
        }
      }
    }

    for (const spore of this.spores) {
      spore.x += spore.vx * dt;
      spore.y += (spore.vy + Math.sin(elapsedTime * 1.4 + spore.phase) * 4) * dt;
      if (spore.x > 1300) spore.x = -20;
      if (spore.y < 50) spore.y = 695;
    }

    for (const whale of this.skyWhales) {
      whale.x += whale.speed * dt;
      if (whale.speed > 0 && whale.x > 1470) {
        whale.x = -210;
      } else if (whale.speed < 0 && whale.x < -210) {
        whale.x = 1470;
      }
    }

    for (const drop of this.waterfallDrops) {
      drop.t = (drop.t + drop.speed * dt) % 1;
    }
  }

  _getParallaxOffset(layerFactor, elapsedTime) {
    const driftX = Math.sin(elapsedTime * 0.14) * 5 * layerFactor;
    const driftY = Math.cos(elapsedTime * 0.11) * 2.5 * layerFactor;
    return {
      x: this.smoothPointerX * 20 * layerFactor + driftX,
      y: this.smoothPointerY * 8 * layerFactor + driftY,
    };
  }

  _getHeartbeat(elapsedTime) {
    const beat1 = Math.pow(Math.max(0, Math.sin(elapsedTime * 2.4)), 6);
    const beat2 = Math.pow(Math.max(0, Math.sin(elapsedTime * 2.4 - 0.55)), 8) * 0.72;
    return Math.min(1, beat1 + beat2);
  }

  /**
   * Return the 7 multi-height floating dock platforms forming a connected playable route
   * from START · HEART DOCK to the SKY-WHALE HEART sanctum.
   * All vertical steps (<= 65px) and gaps (<= 40px) comfortably fit Player jump kinematics.
   * @param {number} elapsedTime
   */
  getPlatforms(elapsedTime) {
    const pMain = this._getParallaxOffset(0.75, elapsedTime);
    const pEdge = this._getParallaxOffset(0.8, elapsedTime);

    const defs = [
      {
        id: 'l3-start-dock',
        left: 18 + pMain.x,
        right: 225 + pMain.x,
        anchorX: 112 + pMain.x,
        anchorY: 540 + pMain.y + Math.sin(elapsedTime * 0.7 + 0.3) * 2.8,
      },
      {
        id: 'l3-lower-valve-deck',
        left: 265 + pMain.x,
        right: 445 + pMain.x,
        anchorX: 355 + pMain.x,
        anchorY: 495 + pMain.y + Math.sin(elapsedTime * 0.78 + 1.2) * 2.6,
      },
      {
        id: 'l3-mid-artery-west',
        left: 410 + pMain.x,
        right: 575 + pMain.x,
        anchorX: 492 + pMain.x,
        anchorY: 430 + pMain.y + Math.sin(elapsedTime * 0.86 + 2.0) * 2.5,
      },
      {
        id: 'l3-upper-vessel-loft',
        left: 615 + pMain.x,
        right: 805 + pMain.x,
        anchorX: 710 + pMain.x,
        anchorY: 365 + pMain.y + Math.sin(elapsedTime * 0.82 + 2.9) * 2.4,
      },
      {
        id: 'l3-core-crucible',
        left: 685 + pMain.x,
        right: 880 + pMain.x,
        anchorX: 782 + pMain.x,
        anchorY: 520 + pMain.y + Math.sin(elapsedTime * 0.74 + 3.7) * 2.8,
      },
      {
        id: 'l3-polarity-approach',
        left: 915 + pMain.x,
        right: 1050 + pMain.x,
        anchorX: 982 + pMain.x,
        anchorY: 460 + pMain.y + Math.sin(elapsedTime * 0.84 + 4.4) * 2.5,
      },
      {
        id: 'l3-heart-sanctum',
        left: 1090 + pEdge.x,
        right: 1265 + pEdge.x,
        anchorX: 1178 + pEdge.x,
        anchorY: 398 + pEdge.y + Math.sin(elapsedTime * 0.68 + 5.2) * 2.8,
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
   * Return the starting dock platform for Level 3 player spawning.
   * @param {number} elapsedTime
   */
  getStartPlatform(elapsedTime) {
    return this.getPlatforms(elapsedTime)[0];
  }

  /**
   * Return the Sky-Whale Heart destination anchor position for HUD/proximity feedback.
   * @param {number} elapsedTime
   */
  getHeartAnchor(elapsedTime) {
    const sanctum = this.getPlatforms(elapsedTime)[6];
    return {
      x: sanctum.left + 98,
      y: sanctum.anchorY,
    };
  }

  /**
   * Render the entire Level 3 Sky-Whale Heart chamber environment.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   * @param {number} elapsedTime
   */
  render(ctx, width, height, elapsedTime, options = {}) {
    const showPreviewProps = options.showPreviewProps !== false;
    const heartbeat = this._getHeartbeat(elapsedTime);

    this._renderChamberSky(ctx, width, height, elapsedTime, heartbeat);
    this._renderStars(ctx, elapsedTime);
    this._renderBioRibArches(ctx, height, elapsedTime, heartbeat);

    for (const whale of this.skyWhales) {
      this._renderDistantSkyWhale(ctx, whale, elapsedTime);
    }

    this._renderCloudLayer(ctx, this.cloudLayers[0], elapsedTime, '#2d2958', '#6879ad');
    this._renderDistantHeartMachinery(ctx, elapsedTime, heartbeat);
    this._renderCloudLayer(ctx, this.cloudLayers[1], elapsedTime, '#23244f', '#526598');

    const platforms = this.getPlatforms(elapsedTime);
    this._renderArterialPipes(ctx, platforms, elapsedTime, heartbeat);
    this._renderJumpRouteGuides(ctx, platforms, elapsedTime);

    this._renderStartDock(ctx, platforms[0], elapsedTime, showPreviewProps);
    this._renderValveDeck(ctx, platforms[1], elapsedTime, showPreviewProps);
    this._renderArteryGateDeck(ctx, platforms[2], elapsedTime, showPreviewProps);
    this._renderSuspendedVesselLoft(ctx, platforms[3], elapsedTime, heartbeat, showPreviewProps);
    this._renderCoreCrucibleDeck(ctx, platforms[4], elapsedTime, heartbeat, showPreviewProps);
    this._renderPolarityApproachDeck(ctx, platforms[5], elapsedTime, heartbeat, showPreviewProps);
    this._renderHeartSanctum(ctx, platforms[6], elapsedTime, heartbeat);

    this._renderCloudLayer(ctx, this.cloudLayers[2], elapsedTime, '#141c3c', '#3c4d7e');
    this._renderBioSpores(ctx, elapsedTime);
  }

  _renderChamberSky(ctx, width, height, elapsedTime, heartbeat) {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#070a1c');
    grad.addColorStop(0.28, '#16163a');
    grad.addColorStop(0.58, '#2b1e46');
    grad.addColorStop(0.84, '#24294a');
    grad.addColorStop(1, '#101830');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Bioluminescent heart-chamber ambient pulse centered toward the Sanctum
    const pulseAlpha = 0.14 + heartbeat * 0.14;
    const heartGlow = ctx.createRadialGradient(width * 0.82, height * 0.42, 30, width * 0.82, height * 0.42, 620);
    heartGlow.addColorStop(0, `rgba(255, 138, 112, ${pulseAlpha})`);
    heartGlow.addColorStop(0.45, `rgba(110, 224, 240, ${0.12 + heartbeat * 0.06})`);
    heartGlow.addColorStop(1, 'rgba(18, 22, 52, 0)');
    ctx.fillStyle = heartGlow;
    ctx.fillRect(0, 0, width, height);

    // Subtle upper cathedral light shaft
    const shaft = ctx.createLinearGradient(width * 0.35, 0, width * 0.55, height * 0.85);
    shaft.addColorStop(0, 'rgba(128, 236, 246, 0.09)');
    shaft.addColorStop(1, 'rgba(128, 236, 246, 0)');
    ctx.fillStyle = shaft;
    ctx.beginPath();
    ctx.moveTo(width * 0.25, 0);
    ctx.lineTo(width * 0.55, 0);
    ctx.lineTo(width * 0.72, height);
    ctx.lineTo(width * 0.18, height);
    ctx.closePath();
    ctx.fill();
  }

  _renderStars(ctx, elapsedTime) {
    ctx.save();
    for (const s of this.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(elapsedTime * s.speed + s.phase);
      ctx.fillStyle = `rgba(210, 238, 255, ${(s.baseAlpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderBioRibArches(ctx, height, elapsedTime, heartbeat) {
    ctx.save();
    for (const rib of this.ribArches) {
      const p = this._getParallaxOffset(rib.parallax, elapsedTime);
      const cx = rib.x + p.x;
      const topY = rib.topY + p.y;

      // Towering sky-whale rib-bone vault sweeping into the lower cloud abyss
      const ribGrad = ctx.createLinearGradient(cx - rib.spread, topY, cx + rib.spread, height);
      ribGrad.addColorStop(0, 'rgba(46, 62, 102, 0.58)');
      ribGrad.addColorStop(0.55, 'rgba(26, 36, 68, 0.68)');
      ribGrad.addColorStop(1, 'rgba(14, 20, 42, 0.25)');

      ctx.strokeStyle = ribGrad;
      ctx.lineWidth = rib.thickness;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - rib.spread, height + 20);
      ctx.quadraticCurveTo(cx - rib.spread * 0.55, topY + 25, cx, topY);
      ctx.quadraticCurveTo(cx + rib.spread * 0.55, topY + 25, cx + rib.spread, height + 20);
      ctx.stroke();

      // Inner bioluminescent arterial vein tracing each rib
      const veinAlpha = 0.22 + heartbeat * 0.24 + Math.sin(elapsedTime * 1.4 + rib.phase) * 0.06;
      ctx.strokeStyle = `rgba(125, 236, 248, ${veinAlpha.toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx - rib.spread * 0.94, height + 10);
      ctx.quadraticCurveTo(cx - rib.spread * 0.5, topY + 34, cx, topY + 8);
      ctx.quadraticCurveTo(cx + rib.spread * 0.5, topY + 34, cx + rib.spread * 0.94, height + 10);
      ctx.stroke();

      // Brass rib-clamp ring at crest
      ctx.fillStyle = '#9c7242';
      ctx.beginPath();
      ctx.roundRect(cx - 12, topY - 10, 24, 18, 4);
      ctx.fill();
      ctx.fillStyle = heartbeat > 0.35 ? '#ffb28f' : '#8ef4ff';
      ctx.beginPath();
      ctx.arc(cx, topY - 1, 3.6 + heartbeat * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderDistantSkyWhale(ctx, whale, elapsedTime) {
    const p = this._getParallaxOffset(whale.parallax, elapsedTime);
    const bob = Math.sin(elapsedTime * whale.bobSpeed + whale.phase) * whale.bobAmp;
    const fluke = Math.sin(elapsedTime * whale.bobSpeed * 2 + whale.phase) * 8;

    ctx.save();
    ctx.translate(whale.x + p.x, whale.y + p.y + bob);
    ctx.scale(whale.flip ? -whale.scale : whale.scale, whale.scale);
    ctx.globalAlpha = whale.alpha;

    ctx.fillStyle = '#1b2b4a';
    ctx.beginPath();
    ctx.moveTo(72, 2);
    ctx.bezierCurveTo(60, -22, 18, -30, -24, -16);
    ctx.bezierCurveTo(-56, -6, -80, -2, -100, fluke * 0.7 - 2);
    ctx.quadraticCurveTo(-120, fluke - 16, -130, fluke - 14);
    ctx.quadraticCurveTo(-108, fluke * 0.7, -105, fluke * 0.7 + 3);
    ctx.quadraticCurveTo(-114, fluke * 0.8 + 14, -126, fluke + 17);
    ctx.bezierCurveTo(-72, 12, -40, 20, -10, 22);
    ctx.bezierCurveTo(28, 24, 64, 18, 72, 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(130, 238, 248, 0.7)';
    for (const [dx, dy, r] of [[44, 2, 2], [24, -5, 1.6], [6, -7, 1.4]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderDistantHeartMachinery(ctx, elapsedTime, heartbeat) {
    const p = this._getParallaxOffset(0.32, elapsedTime);
    ctx.save();
    ctx.translate(p.x, p.y);

    // Distant rotating clockwork gear behind the upper gallery
    const gx = 540;
    const gy = 235;
    this._renderGearWheel(ctx, gx, gy, 54, 12, elapsedTime * 0.25, '#2b385a', '#6b5346', 0.55);
    this._renderGearWheel(ctx, gx + 76, gy + 38, 34, 9, -elapsedTime * 0.4, '#243052', '#7c604b', 0.55);

    // Distant hanging heart pendulum lantern
    const swing = Math.sin(elapsedTime * 0.9) * 0.05;
    ctx.save();
    ctx.translate(885, 28);
    ctx.rotate(swing);
    ctx.strokeStyle = 'rgba(176, 138, 92, 0.52)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 145);
    ctx.stroke();
    ctx.fillStyle = '#364468';
    ctx.beginPath();
    ctx.roundRect(-14, 145, 28, 34, 6);
    ctx.fill();
    this._renderGlow(ctx, 0, 162, 26 + heartbeat * 8, 'rgba(130, 238, 250, 0.65)', elapsedTime);
    ctx.restore();

    ctx.restore();
  }

  _renderCloudLayer(ctx, clouds, elapsedTime, darkHex, lightHex) {
    ctx.save();
    for (const cloud of clouds) {
      const p = this._getParallaxOffset(cloud.parallax, elapsedTime);
      const bob = Math.sin(elapsedTime * cloud.bobSpeed + cloud.phase) * 4;
      const cx = cloud.x + p.x;
      const cy = cloud.y + p.y + bob;

      ctx.globalAlpha = cloud.alpha;
      const grad = ctx.createLinearGradient(cx, cy - cloud.height * 0.6, cx, cy + cloud.height * 0.5);
      grad.addColorStop(0, lightHex);
      grad.addColorStop(1, darkHex);
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.ellipse(cx, cy, cloud.width * 0.5, cloud.height * 0.45, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - cloud.width * 0.26, cy + 4, cloud.width * 0.3, cloud.height * 0.36, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + cloud.width * 0.26, cy + 5, cloud.width * 0.32, cloud.height * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderArterialPipes(ctx, platforms, elapsedTime, heartbeat) {
    ctx.save();
    // Main upper arterial water pipe spanning from the valve deck into the Heart Sanctum
    const startX = platforms[1].anchorX + 20;
    const startY = platforms[1].anchorY + 26;
    const midX = platforms[3].anchorX;
    const midY = platforms[3].anchorY + 36;
    const heartX = platforms[6].anchorX - 18;
    const heartY = platforms[6].anchorY + 32;

    ctx.strokeStyle = '#384664';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(midX - 55, startY);
    ctx.lineTo(midX - 15, midY);
    ctx.lineTo(heartX - 75, midY);
    ctx.lineTo(heartX, heartY);
    ctx.stroke();

    // Animated bioluminescent flow pulse inside pipe
    ctx.strokeStyle = `rgba(110, 232, 248, ${(0.38 + heartbeat * 0.32).toFixed(3)})`;
    ctx.lineWidth = 3.5;
    ctx.setLineDash([12, 16]);
    ctx.lineDashOffset = -elapsedTime * 54;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(midX - 55, startY);
    ctx.lineTo(midX - 15, midY);
    ctx.lineTo(heartX - 75, midY);
    ctx.lineTo(heartX, heartY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  _renderJumpRouteGuides(ctx, platforms, elapsedTime) {
    // Readable glowing chevron trails between connected platform edges so navigation stays clear
    const links = [
      [platforms[0].right - 8, platforms[0].anchorY - 12, platforms[1].left + 8, platforms[1].anchorY - 12],
      [platforms[1].right - 22, platforms[1].anchorY - 14, platforms[2].left + 16, platforms[2].anchorY - 12],
      [platforms[2].right - 8, platforms[2].anchorY - 12, platforms[3].left + 8, platforms[3].anchorY - 12],
      [platforms[3].right - 34, platforms[3].anchorY + 8, platforms[4].left + 44, platforms[4].anchorY - 14],
      [platforms[4].right - 8, platforms[4].anchorY - 12, platforms[5].left + 8, platforms[5].anchorY - 12],
      [platforms[5].right - 8, platforms[5].anchorY - 12, platforms[6].left + 8, platforms[6].anchorY - 12],
    ];

    ctx.save();
    for (let i = 0; i < links.length; i++) {
      const [x1, y1, x2, y2] = links[i];
      const pulse = 0.28 + 0.2 * Math.sin(elapsedTime * 2.8 - i * 0.7);
      ctx.strokeStyle = `rgba(138, 240, 250, ${pulse.toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo((x1 + x2) * 0.5, Math.min(y1, y2) - 24, x2, y2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  _renderDockDeck(ctx, platform, options = {}) {
    const x = platform.left;
    const width = platform.right - platform.left;
    const y = platform.anchorY;
    const depth = options.depth || 36;
    const trim = options.trimColor || '#d7a461';
    const deckTop = options.deckTop || '#4a3d52';
    const hullBottom = options.hullBottom || '#1c233a';

    ctx.save();

    // Floating heart-chamber underside brass keel & stone ballast
    const hullGrad = ctx.createLinearGradient(0, y, 0, y + depth);
    hullGrad.addColorStop(0, deckTop);
    hullGrad.addColorStop(0.28, '#2d3352');
    hullGrad.addColorStop(1, hullBottom);

    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 4);
    ctx.lineTo(x + width - 4, y + 4);
    ctx.lineTo(x + width - 16, y + depth);
    ctx.lineTo(x + width * 0.5, y + depth + 11);
    ctx.lineTo(x + 16, y + depth);
    ctx.closePath();
    ctx.fill();

    // Walkable top timber / gilded bronze surface
    const topGrad = ctx.createLinearGradient(0, y - 4, 0, y + 10);
    topGrad.addColorStop(0, '#7a5c4f');
    topGrad.addColorStop(0.55, '#543c3c');
    topGrad.addColorStop(1, '#312634');
    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.roundRect(x, y, width, 11, 4);
    ctx.fill();

    // Crisp rim highlight for instant platform readability
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 3, y + 1);
    ctx.lineTo(x + width - 3, y + 1);
    ctx.stroke();

    // Underside glowing etheric crystal buoy
    const cx = x + width * 0.5;
    ctx.fillStyle = 'rgba(116, 236, 248, 0.72)';
    ctx.beginPath();
    ctx.moveTo(cx, y + depth + 16);
    ctx.lineTo(cx - 8, y + depth + 5);
    ctx.lineTo(cx + 8, y + depth + 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  _renderStartDock(ctx, platform, elapsedTime, showPreviewProps = true) {
    this._renderDockDeck(ctx, platform, { trimColor: '#88eef8', depth: 40 });
    const y = platform.anchorY;
    const beaconX = platform.left + 44;

    ctx.save();
    // Brass pressure valve + start beacon pillar
    ctx.fillStyle = '#3c4564';
    ctx.fillRect(beaconX - 8, y - 54, 16, 54);
    ctx.strokeStyle = '#d7a461';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(beaconX - 8, y - 54, 16, 54);

    this._renderGlow(ctx, beaconX, y - 62, 24, 'rgba(118, 242, 255, 0.85)', elapsedTime);
    this._renderBadge(ctx, beaconX + 36, y - 76, 'START · HEART DOCK', '#88eef8');

    if (showPreviewProps) {
      // Ancient intake wheel on right side of start dock
      this._renderGearWheel(ctx, platform.right - 36, y - 24, 18, 8, elapsedTime * 0.6, '#7a5a3a', '#d7a461', 0.9);
    }
    ctx.restore();
  }

  _renderValveDeck(ctx, platform, elapsedTime, showPreviewProps = true) {
    this._renderDockDeck(ctx, platform, { trimColor: '#e4b36a', depth: 38 });
    const y = platform.anchorY;
    const cx = platform.anchorX;

    ctx.save();
    // Waterfall stream cascading beneath deck
    this._renderWaterfall(ctx, cx - 22, y + 36, 14, 165, elapsedTime, 0.7);
    // Spinning hydro turbine wheel under deck
    this._renderGearWheel(ctx, cx + 28, y + 34, 22, 10, elapsedTime * 1.1, '#4b5a7a', '#e4b36a', 0.92);

    if (showPreviewProps) {
      // Ancient siphon manifold stand + Vessel preview
      this._renderAncientVessel(ctx, cx - 32, y, 'VESSEL Ω-1', 0.42, '#70e2f4', elapsedTime);
      this._renderValveStand(ctx, cx + 38, y, 'VALVE MANIFOLD', elapsedTime);
    }
    ctx.restore();
  }

  _renderArteryGateDeck(ctx, platform, elapsedTime, showPreviewProps = true) {
    this._renderDockDeck(ctx, platform, { trimColor: '#98e8f8', depth: 34 });
    const y = platform.anchorY;
    const gateX = platform.left + 84;

    if (showPreviewProps) {
      ctx.save();
      this._renderArchGatePreview(ctx, gateX, y, 'CHAMBER GATE I', '#80e8f8', elapsedTime);
      ctx.restore();
    }
  }

  _renderSuspendedVesselLoft(ctx, platform, elapsedTime, heartbeat, showPreviewProps = true) {
    this._renderDockDeck(ctx, platform, { trimColor: '#f2ba72', depth: 36 });
    const y = platform.anchorY;
    const leftVx = platform.left + 58;
    const rightVx = platform.right - 56;

    ctx.save();
    // Brass suspension chains from chamber ribs down to suspended vessels
    for (const vx of [leftVx, rightVx]) {
      ctx.strokeStyle = 'rgba(222, 178, 110, 0.65)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(vx, 32);
      ctx.lineTo(vx, y - 68);
      ctx.stroke();
    }

    if (showPreviewProps) {
      this._renderAncientVessel(ctx, leftVx, y - 8, 'VESSEL α', 0.64 + heartbeat * 0.04, '#88f0ff', elapsedTime);
      this._renderAncientVessel(ctx, rightVx, y - 8, 'VESSEL β', 0.35 + heartbeat * 0.04, '#ffb488', elapsedTime);
    }
    ctx.restore();
  }

  _renderCoreCrucibleDeck(ctx, platform, elapsedTime, heartbeat, showPreviewProps = true) {
    this._renderDockDeck(ctx, platform, { trimColor: '#f0b870', depth: 42 });
    const y = platform.anchorY;

    ctx.save();
    // Under-deck twin machinery wheels
    this._renderGearWheel(ctx, platform.left + 44, y + 32, 20, 8, -elapsedTime * 0.9, '#39476b', '#d7a461', 0.88);
    this._renderGearWheel(ctx, platform.right - 44, y + 32, 18, 8, elapsedTime * 1.05, '#39476b', '#d7a461', 0.88);

    if (showPreviewProps) {
      this._renderArchGatePreview(ctx, platform.left + 44, y, 'CHAMBER GATE II', '#f4bd78', elapsedTime);
      this._renderAncientVessel(ctx, platform.anchorX + 12, y, 'VESSEL γ', 0.52 + heartbeat * 0.03, '#88f0ff', elapsedTime);
      this._renderPolarityPedestal(ctx, platform.right - 34, y, 'POS (+)', '+', '#7deef8', elapsedTime);
    }
    ctx.restore();
  }

  _renderPolarityApproachDeck(ctx, platform, elapsedTime, heartbeat, showPreviewProps = true) {
    this._renderDockDeck(ctx, platform, { trimColor: '#88eef8', depth: 34 });
    const y = platform.anchorY;

    if (showPreviewProps) {
      ctx.save();
      this._renderPolarityPedestal(ctx, platform.left + 38, y, 'NEG (−)', '−', '#ffb284', elapsedTime);
      this._renderPolarityPedestal(ctx, platform.right - 34, y, 'CORE SOCKET', '◇', '#ffe29c', elapsedTime);

      // Etheric shimmer preview arc across the final gap toward the Sanctum
      const pulse = 0.25 + heartbeat * 0.32;
      ctx.strokeStyle = `rgba(255, 206, 134, ${pulse.toFixed(3)})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(platform.right - 10, y - 10);
      ctx.lineTo(platform.right + 44, y - 62);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  _renderHeartSanctum(ctx, platform, elapsedTime, heartbeat) {
    this._renderDockDeck(ctx, platform, {
      trimColor: '#ffd28e',
      deckTop: '#64445a',
      hullBottom: '#231c3d',
      depth: 48,
    });
    const y = platform.anchorY;
    const cx = platform.left + 98;
    const coreY = y - 82 + Math.sin(elapsedTime * 1.4) * 3;
    const pulseR = 32 + heartbeat * 6;

    ctx.save();
    // Grand Sanctum Altar & twin arterial pillars
    ctx.fillStyle = '#33294d';
    ctx.fillRect(cx - 46, y - 34, 92, 34);
    ctx.strokeStyle = '#e8b66c';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx - 46, y - 34, 92, 34);

    // Twin golden sanctuary columns
    for (const dx of [-52, 52]) {
      ctx.fillStyle = '#47365c';
      ctx.fillRect(cx + dx - 7, y - 134, 14, 134);
      ctx.strokeStyle = '#d7a461';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx + dx - 7, y - 134, 14, 134);
      this._renderGlow(ctx, cx + dx, y - 140, 18, 'rgba(130, 240, 250, 0.78)', elapsedTime);
    }

    // Crown arch connecting columns
    ctx.strokeStyle = '#e8b66c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, y - 134, 52, Math.PI, 0);
    ctx.stroke();

    // Outer rotating brass gyroscope rings cradling the Sky-Whale Heart
    ctx.save();
    ctx.translate(cx, coreY);
    ctx.rotate(elapsedTime * 0.42);
    ctx.strokeStyle = 'rgba(240, 192, 118, 0.82)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, pulseR + 18, pulseR + 5, 0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(-elapsedTime * 0.75);
    ctx.strokeStyle = 'rgba(124, 238, 250, 0.75)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, pulseR + 14, pulseR + 3, -0.65, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Colossal glowing Sky-Whale Heart core
    this._renderGlow(ctx, cx, coreY, 64 + heartbeat * 16, 'rgba(255, 142, 116, 0.85)', elapsedTime);
    const heartGrad = ctx.createRadialGradient(cx - 6, coreY - 8, 4, cx, coreY, pulseR);
    heartGrad.addColorStop(0, '#fff2dc');
    heartGrad.addColorStop(0.38, '#ff9c7e');
    heartGrad.addColorStop(0.76, '#c4466b');
    heartGrad.addColorStop(1, '#582452');

    ctx.fillStyle = heartGrad;
    ctx.beginPath();
    ctx.moveTo(cx, coreY + pulseR * 0.92);
    ctx.bezierCurveTo(
      cx - pulseR * 1.15,
      coreY + pulseR * 0.25,
      cx - pulseR * 1.1,
      coreY - pulseR * 0.85,
      cx,
      coreY - pulseR * 0.28
    );
    ctx.bezierCurveTo(
      cx + pulseR * 1.1,
      coreY - pulseR * 0.85,
      cx + pulseR * 1.15,
      coreY + pulseR * 0.25,
      cx,
      coreY + pulseR * 0.92
    );
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffe3a8';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Destination label badge clearly readable above the Sky-Whale Heart
    this._renderBadge(ctx, cx, y - 202, 'SKY-WHALE HEART · SANCTUM', '#ffd898');
    ctx.restore();
  }

  _renderAncientVessel(ctx, x, groundY, label, level, waterColor, elapsedTime) {
    const w = 34;
    const h = 58;
    const topY = groundY - h - 10;

    ctx.save();
    // Brass pedestal
    ctx.fillStyle = '#534139';
    ctx.fillRect(x - 18, groundY - 10, 36, 10);

    // Glass vessel tank
    ctx.fillStyle = 'rgba(18, 28, 52, 0.72)';
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, topY, w, h, 7);
    ctx.fill();

    // Animated water inside preview vessel
    const fillH = Math.max(8, (h - 6) * Math.min(0.95, level));
    const fillTop = topY + h - 3 - fillH;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5 + 3, topY + 3, w - 6, h - 6, 5);
    ctx.clip();
    ctx.fillStyle = waterColor;
    ctx.globalAlpha = 0.78;
    ctx.fillRect(x - w * 0.5 + 3, fillTop + Math.sin(elapsedTime * 3.1 + x) * 1.6, w - 6, fillH + 6);
    ctx.restore();

    ctx.strokeStyle = '#d7a461';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, topY, w, h, 7);
    ctx.stroke();

    this._renderBadge(ctx, x, topY - 14, label, waterColor);
    ctx.restore();
  }

  _renderValveStand(ctx, x, groundY, label, elapsedTime) {
    ctx.save();
    ctx.fillStyle = '#404864';
    ctx.fillRect(x - 4, groundY - 34, 8, 34);
    this._renderGearWheel(ctx, x, groundY - 36, 14, 6, elapsedTime * 0.9, '#6c4d3c', '#e4b36a', 1);
    this._renderBadge(ctx, x, groundY - 62, label, '#e4b36a');
    ctx.restore();
  }

  _renderArchGatePreview(ctx, x, groundY, label, glowHex, elapsedTime) {
    ctx.save();
    ctx.fillStyle = '#313a58';
    ctx.fillRect(x - 28, groundY - 76, 10, 76);
    ctx.fillRect(x + 18, groundY - 76, 10, 76);
    ctx.strokeStyle = '#d7a461';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, groundY - 76, 23, Math.PI, 0);
    ctx.stroke();

    // Open shimmer archway (non-blocking during environment phase)
    const shimmer = 0.16 + 0.1 * Math.sin(elapsedTime * 2.4 + x);
    ctx.fillStyle = glowHex;
    ctx.globalAlpha = shimmer;
    ctx.fillRect(x - 18, groundY - 74, 36, 74);
    ctx.globalAlpha = 1;

    this._renderBadge(ctx, x, groundY - 110, label, glowHex);
    ctx.restore();
  }

  _renderPolarityPedestal(ctx, x, groundY, label, symbol, accentHex, elapsedTime) {
    const hover = Math.sin(elapsedTime * 2.6 + x * 0.04) * 3;
    ctx.save();
    ctx.fillStyle = '#3a425e';
    ctx.beginPath();
    ctx.roundRect(x - 16, groundY - 18, 32, 18, 4);
    ctx.fill();
    ctx.strokeStyle = '#d7a461';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Floating holographic block emblem
    ctx.fillStyle = 'rgba(20, 32, 56, 0.88)';
    ctx.beginPath();
    ctx.roundRect(x - 13, groundY - 48 + hover, 26, 24, 5);
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = accentHex;
    ctx.font = 'bold 16px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol, x, groundY - 36 + hover);

    this._renderBadge(ctx, x, groundY - 64 + hover, label, accentHex);
    ctx.restore();
  }

  _renderGearWheel(ctx, x, y, radius, teeth, angle, fillHex, strokeHex, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fillHex;
    ctx.strokeStyle = strokeHex;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = strokeHex;
      ctx.fillRect(-3, -radius - 4, 6, 5);
      ctx.restore();
    }

    ctx.fillStyle = '#182038';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _renderWaterfall(ctx, x, y, width, height, elapsedTime, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const grad = ctx.createLinearGradient(0, y, 0, y + height);
    grad.addColorStop(0, 'rgba(130, 240, 250, 0.72)');
    grad.addColorStop(1, 'rgba(130, 240, 250, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, width, height);

    ctx.fillStyle = 'rgba(232, 252, 255, 0.8)';
    for (const drop of this.waterfallDrops) {
      const dx = x + 2 + drop.lane * (width - 4);
      const dy = y + drop.t * height;
      ctx.beginPath();
      ctx.arc(dx, dy, drop.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderGlow(ctx, x, y, radius, color, elapsedTime) {
    const pulse = 0.85 + 0.15 * Math.sin(elapsedTime * 3.1 + x * 0.03);
    ctx.save();
    const grad = ctx.createRadialGradient(x, y, 2, x, y, radius * pulse);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, color);
    grad.addColorStop(1, 'rgba(120, 220, 240, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _renderBadge(ctx, x, y, text, accentHex) {
    ctx.save();
    ctx.font = '700 10px "Inter", system-ui, sans-serif';
    const w = Math.max(76, ctx.measureText(text).width + 16);
    ctx.fillStyle = 'rgba(10, 16, 36, 0.86)';
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, y - 10, w, 20, 6);
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = '#f5f2ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  _renderBioSpores(ctx, elapsedTime) {
    ctx.save();
    for (const spore of this.spores) {
      const p = this._getParallaxOffset(spore.parallax, elapsedTime);
      const alpha = 0.35 + 0.45 * Math.sin(elapsedTime * 2 + spore.phase);
      ctx.fillStyle = spore.warm
        ? `rgba(255, 194, 128, ${Math.max(0.1, alpha).toFixed(3)})`
        : `rgba(122, 240, 252, ${Math.max(0.1, alpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(spore.x + p.x, spore.y + p.y, spore.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

window.LevelThreeEnvironment = LevelThreeEnvironment;
