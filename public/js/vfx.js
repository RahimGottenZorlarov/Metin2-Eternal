// ============================================================================
// DARK-FANTASY CINEMATIC 3D COMBAT VFX (Witcher 3 / Elden Ring / Metin2)
// - Textured Frayed Blade Ribbons, Volcanic Ground Fissure Decals,
//   Crossed Natural Jagged Lightning Bolts, Volumetric Ash/Smoke Plumes &
//   Pooled Needle Sparks (ZERO plastic Roblox toruses / cartoon cylinders!)
// ============================================================================
import * as THREE from 'three';
import { getTerrainHeight } from './data.js';

export class VFXManager {
  constructor(scene, textures) {
    this.scene = scene;
    this.tex = textures;
    this.effects = [];
    this.telegraphs = new Map();

    // Shared geometries (high FPS, zero per-hit geometry allocation!)
    this.groundQuad = new THREE.PlaneGeometry(2, 2);
    this.groundQuad.rotateX(-Math.PI / 2);

    this.billboardQuad = new THREE.PlaneGeometry(1.6, 1.6);

    // Sweeping horizontal frayed blade-wave ribbon cylinder (open-ended tapered band!)
    this.slashRibbonGeo = new THREE.CylinderGeometry(1.05, 0.72, 0.72, 28, 1, true);
    // Razor-thin directional sword-cleave arc ribbon for crisp 3-hit melee combo trails!
    this.bladeArcGeo = new THREE.CylinderGeometry(2.15, 1.55, 0.24, 18, 1, true, -Math.PI * 0.42, Math.PI * 0.84);

    // Tall tapered flame/lightning vortex funnel
    this.vortexGeo = new THREE.CylinderGeometry(1.35, 0.55, 7.5, 20, 1, true);

    // Crossed vertical lightning bolt planes (16m tall sky strike!)
    const lg1 = new THREE.PlaneGeometry(2.6, 16.0);
    const lg2 = new THREE.PlaneGeometry(2.6, 16.0);
    lg2.rotateY(Math.PI / 2);
    this.boltPlaneA = lg1;
    this.boltPlaneB = lg2;

    // Razor-thin flying steel/ember needle spark
    this.sparkGeo = new THREE.BoxGeometry(0.028, 0.028, 0.38);
    this._sparkMats = new Map();

    this.burstLight = new THREE.PointLight(0xff8c32, 0, 26, 1.45);
    this.scene.add(this.burstLight);
    this.lightLife = 0;
  }

  flashLight(x, z, colorHex, intensity = 22, duration = 0.36) {
    const y = getTerrainHeight(x, z) + 2.2;
    this.burstLight.position.set(x, y, z);
    this.burstLight.color.setHex(colorHex);
    this.burstLight.intensity = intensity;
    this.lightLife = duration;
    this.lightMax = duration;
    this.lightStart = intensity;
  }

  // Soft billowing volumetric dust / ash / fire-smoke puffs (dark-fantasy weight!)
  spawnSmokePuffs(x, z, count = 6, colorHex = 0x2b2420, spread = 2.6, rise = 2.4, scale = 1.6, additive = false) {
    if (this.effects.length > 95 || !this.tex.smokeTex) return;
    const baseY = getTerrainHeight(x, z) + 0.55;
    const n = Math.min(count, 8);
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.tex.smokeTex,
        color: colorHex,
        transparent: true,
        opacity: additive ? 0.55 : 0.48,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(this.billboardQuad, mat);
      const ang = Math.random() * Math.PI * 2;
      const r = Math.random() * spread * 0.55;
      m.position.set(x + Math.cos(ang) * r, baseY + Math.random() * 0.5, z + Math.sin(ang) * r);
      const s0 = scale * (0.65 + Math.random() * 0.55);
      m.scale.setScalar(s0);
      m.rotation.z = Math.random() * Math.PI * 2;
      this.scene.add(m);
      this.effects.push({
        mesh: m,
        life: 0.55 + Math.random() * 0.42,
        maxLife: 0.95,
        type: 'smoke',
        vx: Math.cos(ang) * (spread * 0.7 + Math.random() * 1.4),
        vy: rise * (0.6 + Math.random() * 0.65),
        vz: Math.sin(ang) * (spread * 0.7 + Math.random() * 1.4),
        s0,
        s1: s0 * 2.15,
        baseOp: additive ? 0.55 : 0.48,
      });
    }
  }

  // Cracked scorched-earth / magma ground fissure decal
  _spawnCrater(x, z, radius, colorHex, dur = 0.95) {
    const y = getTerrainHeight(x, z) + 0.11;
    const mat = new THREE.MeshBasicMaterial({
      map: this.tex.craterTex || this.tex.runeTex,
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(this.groundQuad, mat);
    m.position.set(x, y, z);
    m.rotation.y = Math.random() * Math.PI * 2;
    m.scale.setScalar(radius * 0.72);
    this.scene.add(m);
    this.effects.push({ mesh: m, life: dur, maxLife: dur, type: 'crater', targetScale: radius * 1.12 });
  }

  // Jagged expanding dust/fire ground shockwave (textured, noise-eroded — NOT a clean geometric ring!)
  _spawnShockwave(x, z, radius, colorHex, dur = 0.46, yOff = 0.16) {
    const y = getTerrainHeight(x, z) + yOff;
    const mat = new THREE.MeshBasicMaterial({
      map: this.tex.shockTex || this.tex.runeTex,
      color: colorHex,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(this.groundQuad, mat);
    m.position.set(x, y, z);
    m.rotation.y = Math.random() * Math.PI * 2;
    m.scale.setScalar(0.5);
    this.scene.add(m);
    this.effects.push({ mesh: m, life: dur, maxLife: dur, type: 'shock', targetScale: radius * 1.15 });
  }

  // Crossed Jagged Natural Sky Lightning Bolt (replaces cartoon fat cylinder!)
  _spawnLightningStrike(x, z, colorHex = 0x7dd3fc, dur = 0.34, scaleX = 1.0) {
    const y = getTerrainHeight(x, z);
    const grp = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      map: this.tex.lightningTex || this.tex.glowTex,
      color: colorHex,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const pA = new THREE.Mesh(this.boltPlaneA, mat);
    const pB = new THREE.Mesh(this.boltPlaneB, mat);
    grp.add(pA, pB);
    grp.position.set(x, y + 8.0, z);
    grp.rotation.y = Math.random() * Math.PI;
    grp.scale.set(scaleX, 1.0, scaleX);
    this.scene.add(grp);
    this.effects.push({ mesh: grp, mat, life: dur, maxLife: dur, type: 'bolt' });
  }

  // Razor-thin frayed metallic-ember blade swing trail matching each of Hero's 3 sword combo arcs!
  spawnSwordTrail(x, z, rot, combo = 0, colorHex = 0xdbe6f5) {
    if (this.effects.length > 95) return;
    const y = getTerrainHeight(x, z) + 1.35;
    const mat = new THREE.MeshBasicMaterial({
      map: this.tex.slashTex || this.tex.glowTex,
      color: colorHex,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(this.bladeArcGeo, mat);
    m.position.set(x + Math.sin(rot) * 0.35, y, z + Math.cos(rot) * 0.35);
    m.rotation.order = 'YXZ';
    m.rotation.y = rot;
    if (combo === 0) { m.rotation.z = -0.22; }
    else if (combo === 1) { m.rotation.z = 0.28; }
    else { m.rotation.z = Math.PI * 0.48; m.position.y += 0.28; }
    m.scale.setScalar(combo === 2 ? 1.15 : 0.96);
    this.scene.add(m);
    this.effects.push({
      mesh: m,
      life: 0.19,
      maxLife: 0.19,
      type: 'bladeTrail',
      spinDir: combo === 1 ? -1 : 1,
      isVert: combo === 2,
    });
  }

  // [1] KILIÇ ÇEVİRME / WHIRLWIND: Frayed Fiery Blade Cleave Ribbon + Ash Smoke + Steel Sparks!
  spawnWhirlwind(x, z, radius = 5.4, colorHex = 0xe85d24) {
    const y = getTerrainHeight(x, z);
    this.flashLight(x, z, colorHex, 24, 0.42);
    this._spawnCrater(x, z, radius * 0.85, colorHex, 0.85);
    this._spawnShockwave(x, z, radius, 0xffaa44, 0.42, 0.18);

    // 2 tilted frayed fiery slash ribbons spinning aggressively around the warrior
    for (let i = 0; i < 2; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.tex.slashTex || this.tex.shockTex,
        color: i === 0 ? colorHex : 0xffd080,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const rib = new THREE.Mesh(this.slashRibbonGeo, mat);
      rib.position.set(x, y + 1.15 + i * 0.42, z);
      rib.rotation.x = (i === 0 ? 0.16 : -0.18);
      rib.rotation.z = (i === 0 ? -0.14 : 0.15);
      rib.scale.set(radius * 0.55, 1.15, radius * 0.55);
      this.scene.add(rib);
      this.effects.push({ mesh: rib, life: 0.46, maxLife: 0.46, type: 'whirl', targetScale: radius * (0.92 + i * 0.14) });
    }
    this.spawnSmokePuffs(x, z, 6, 0x261e1a, radius * 0.65, 2.2, 1.7, false);
    this.spawnBurst(x, z, 0xffb347, 14, 9.2);
    this.spawnBurst(x, z, colorHex, 10, 7.5);
  }

  // [2] HAVA KILICI / BUFF: Jagged Sky Lightning Strike + Scorched Fissure + Swirling Storm Mist!
  spawnHavaBurst(x, z, colorHex = 0x5cc8ff) {
    this.flashLight(x, z, colorHex, 30, 0.52);
    this._spawnLightningStrike(x, z, 0xd8f3ff, 0.30, 1.15);
    this._spawnLightningStrike(x + 0.4, z - 0.3, colorHex, 0.38, 0.78);
    this._spawnCrater(x, z, 3.8, colorHex, 1.05);
    this._spawnShockwave(x, z, 5.4, colorHex, 0.48, 0.16);
    this.spawnSmokePuffs(x, z, 6, 0x3b4d63, 3.2, 2.6, 1.65, false);
    this.spawnSmokePuffs(x, z, 4, colorHex, 1.8, 3.4, 1.35, true);
    this.spawnBurst(x, z, 0xc8f0ff, 14, 8.2);
  }

  // [3] HAMLE / DASH CHARGE: Billowing Earth-Dust Trail + Heavy Cracked Impact Crater!
  spawnDashTrail(x1, z1, x2, z2, colorHex = 0xe89b2d) {
    const steps = 4;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = x1 + (x2 - x1) * t;
      const cz = z1 + (z2 - z1) * t;
      this.spawnSmokePuffs(cx, cz, 2, 0x3a3028, 1.2, 1.8, 1.3 + t * 0.5, false);
      if (i > 0) this.spawnBurst(cx, cz, colorHex, 4, 5.0);
    }
    this.flashLight(x2, z2, colorHex, 24, 0.40);
    this._spawnCrater(x2, z2, 4.4, colorHex, 0.95);
    this._spawnShockwave(x2, z2, 5.2, 0xffd080, 0.42, 0.16);
    this.spawnSmokePuffs(x2, z2, 6, 0x2a221c, 3.4, 2.8, 1.85, false);
    this.spawnBurst(x2, z2, 0xffd166, 14, 9.0);
  }

  // [4] EJDERHA DARBESİ / ULTIMATE: Volcanic Tectonic Fissure + Turbulent Flame Vortex + Dark Ash Cloud!
  spawnUltimate(x, z, radius = 7.5, colorHex = 0xe63918) {
    const y = getTerrainHeight(x, z);
    this.flashLight(x, z, colorHex, 38, 0.72);
    this._spawnCrater(x, z, radius * 1.05, colorHex, 1.45);
    this._spawnShockwave(x, z, radius * 1.15, 0xffae34, 0.52, 0.18);
    this._spawnShockwave(x, z, radius * 0.85, colorHex, 0.68, 0.34);
    this._spawnLightningStrike(x, z, 0xffd89b, 0.36, 1.45);

    // Rising organic fiery-ember flame plumes & ash burst (ZERO hard-edged geometric cone!)
    this._spawnLightningStrike(x + 0.6, z - 0.5, colorHex, 0.44, 1.15);
    this.spawnSmokePuffs(x, z, 8, 0x1c1512, radius * 0.85, 3.8, 2.5, false);
    this.spawnSmokePuffs(x, z, 7, colorHex, radius * 0.50, 5.2, 2.6, true);
    this.spawnSmokePuffs(x, z, 5, 0xffb347, radius * 0.32, 6.2, 2.0, true);
    this.spawnBurst(x, z, colorHex, 14, 12.0);
    this.spawnBurst(x, z, 0xffd166, 12, 9.5);
  }

  spawnSkillAoE(x, z, radius, colorHex, heavy = false) {
    if (heavy) { this.spawnUltimate(x, z, radius, colorHex); return; }
    this.flashLight(x, z, colorHex, 20, 0.36);
    this._spawnCrater(x, z, radius * 0.9, colorHex, 0.85);
    this._spawnShockwave(x, z, radius, colorHex, 0.44, 0.16);
    this.spawnSmokePuffs(x, z, 5, 0x2a231e, radius * 0.65, 2.2, 1.55, false);
    this.spawnBurst(x, z, colorHex, 12, 7.2);
  }

  _getSparkMat(colorHex) {
    let m = this._sparkMats.get(colorHex);
    if (!m) {
      m = new THREE.MeshBasicMaterial({
        color: colorHex, transparent: true, opacity: 0.94, blending: THREE.AdditiveBlending, depthWrite: false
      });
      this._sparkMats.set(colorHex, m);
    }
    return m;
  }

  spawnBurst(x, z, colorHex, count = 10, speed = 6.0) {
    if (this.effects.length > 95) return;
    const y = getTerrainHeight(x, z) + 1.15;
    const n = Math.min(count, 14);
    const mat = this._getSparkMat(colorHex);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.sparkGeo, mat);
      m.position.set(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.9) * speed;
      const vy = 2.6 + Math.random() * speed * 0.95;
      this.scene.add(m);
      this.effects.push({
        mesh: m, life: 0.34 + Math.random() * 0.28, maxLife: 0.62,
        type: 'spark', sharedMat: true, vx: Math.cos(ang) * spd, vy, vz: Math.sin(ang) * spd
      });
    }
  }

  // Soft Glowing Ember/Spell Bolt (Corona Sprite — NOT a bare plastic sphere!)
  spawnProjectile(sx, sz, tx, tz, colorHex = 0xffae42) {
    const sy = getTerrainHeight(sx, sz) + 1.35;
    const ty = getTerrainHeight(tx, tz) + 1.25;
    const mat = new THREE.MeshBasicMaterial({
      map: this.tex.glowTex,
      color: colorHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(this.billboardQuad, mat);
    m.scale.setScalar(0.68);
    m.position.set(sx, sy, sz);
    this.scene.add(m);
    this.effects.push({ mesh: m, life: 0.22, maxLife: 0.22, type: 'proj', sx, sy, sz, tx, ty, tz, colorHex });
  }

  spawnLevelUp(x, z) {
    this.flashLight(x, z, 0xffc857, 28, 0.65);
    this._spawnCrater(x, z, 4.2, 0xffc857, 1.25);
    this._spawnShockwave(x, z, 5.5, 0xffd97d, 0.55, 0.16);
    this.spawnSmokePuffs(x, z, 5, 0xffd166, 2.2, 3.6, 1.5, true);
    this.spawnBurst(x, z, 0xffd166, 14, 8.5);
  }

  spawnShamanSummon(x, z) {
    this._spawnShockwave(x, z, 3.2, 0x34d399, 0.45, 0.14);
    this.spawnSmokePuffs(x, z, 4, 0x34d399, 1.8, 2.4, 1.2, true);
  }

  spawnHealBeam() {} // Clean zero-clutter healing

  startTelegraph(mobId, tg) {
    this.clearTelegraph(mobId);
    const group = new THREE.Group();
    const y = getTerrainHeight(tg.x, tg.z) + 0.14;
    group.position.set(tg.x, y, tg.z);

    let outerGeo, innerGeo;
    if (tg.shape === 'circle') {
      outerGeo = new THREE.CircleGeometry(tg.radius, 36); outerGeo.rotateX(-Math.PI / 2); innerGeo = outerGeo.clone();
    } else if (tg.shape === 'ring') {
      outerGeo = new THREE.RingGeometry(tg.inner, tg.radius, 36); outerGeo.rotateX(-Math.PI / 2); innerGeo = outerGeo.clone();
    } else {
      const ang = tg.angle || 1.15;
      outerGeo = new THREE.CircleGeometry(tg.radius, 24, -ang / 2, ang);
      outerGeo.rotateX(-Math.PI / 2); outerGeo.rotateY(tg.rot - Math.PI / 2);
      innerGeo = outerGeo.clone();
    }

    const outerMesh = new THREE.Mesh(outerGeo, new THREE.MeshBasicMaterial({ color: 0xb91c1c, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }));
    const fillMesh = new THREE.Mesh(innerGeo, new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.56, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    fillMesh.position.y = 0.03; fillMesh.scale.setScalar(0.05);
    group.add(outerMesh, fillMesh);
    this.scene.add(group);
    this.telegraphs.set(mobId, { group, fillMesh, elapsed: 0, duration: tg.duration || 1.6, tg });
  }

  clearTelegraph(mobId) {
    const t = this.telegraphs.get(mobId);
    if (t) { this.scene.remove(t.group); this.telegraphs.delete(mobId); }
  }

  boomTelegraph(mobId, tg) {
    this.clearTelegraph(mobId);
    this.spawnUltimate(tg.x, tg.z, tg.radius || 5.8, 0xdc2626);
  }

  update(dt, camera = null) {
    if (this.lightLife > 0) {
      this.lightLife = Math.max(0, this.lightLife - dt);
      this.burstLight.intensity = this.lightStart * (this.lightLife / this.lightMax);
    }

    for (const [mid, t] of this.telegraphs.entries()) {
      t.elapsed += dt;
      const pct = Math.min(1, t.elapsed / t.duration);
      t.fillMesh.scale.setScalar(0.08 + pct * 0.92);
      if (t.elapsed > t.duration + 0.35) this.clearTelegraph(mid);
    }

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.life -= dt;
      if (e.life <= 0) {
        this.scene.remove(e.mesh);
        if (e.mat) e.mat.dispose();
        else if (!e.sharedMat && e.mesh.material) e.mesh.material.dispose();
        if (e.type === 'proj') {
          this.spawnBurst(e.tx, e.tz, e.colorHex, 6, 4.6);
          this.spawnSmokePuffs(e.tx, e.tz, 2, 0x2b221e, 1.0, 1.5, 1.0, false);
        }
        this.effects.splice(i, 1);
        continue;
      }
      const p = 1 - e.life / e.maxLife;
      if (e.type === 'bladeTrail') {
        if (e.isVert) e.mesh.rotation.x += dt * 7.5;
        else e.mesh.rotation.y += dt * 9.5 * e.spinDir;
        e.mesh.material.opacity = (1 - p) * (1 - p) * 0.85;
      } else if (e.type === 'whirl') {
        e.mesh.rotation.y += dt * 16.5;
        const s = 0.55 + Math.min(1, p * 2.4) * (e.targetScale - 0.55);
        e.mesh.scale.set(s, 1.1 + p * 0.45, s);
        e.mesh.material.opacity = (1 - p) * 0.92;
      } else if (e.type === 'vortex') {
        e.mesh.rotation.y += dt * 10.5;
        const s = e.targetScale * (0.65 + p * 0.55);
        e.mesh.scale.set(s, 0.85 + p * 0.65, s);
        e.mesh.material.opacity = Math.sin(Math.min(1, p * 1.15) * Math.PI) * 0.86;
      } else if (e.type === 'crater') {
        const s = e.targetScale * (0.72 + Math.min(1, p * 4.5) * 0.28);
        e.mesh.scale.setScalar(s);
        e.mesh.material.opacity = p < 0.55 ? 0.90 : Math.max(0, (1 - p) / 0.45) * 0.90;
      } else if (e.type === 'shock') {
        e.mesh.scale.setScalar(0.5 + p * e.targetScale);
        e.mesh.rotation.y += dt * 2.2;
        e.mesh.material.opacity = (1 - p) * (1 - p) * 0.88;
      } else if (e.type === 'bolt') {
        // High-frequency lightning flicker!
        e.mat.opacity = (1 - p) * (0.55 + Math.random() * 0.45);
        e.mesh.rotation.y += dt * 12.0;
      } else if (e.type === 'smoke') {
        e.mesh.position.x += e.vx * dt;
        e.mesh.position.y += e.vy * dt;
        e.mesh.position.z += e.vz * dt;
        e.vx *= (1 - dt * 1.8);
        e.vz *= (1 - dt * 1.8);
        e.mesh.scale.setScalar(e.s0 + (e.s1 - e.s0) * p);
        e.mesh.material.opacity = Math.sin(p * Math.PI) * e.baseOp;
        if (camera) e.mesh.quaternion.copy(camera.quaternion);
      } else if (e.type === 'spark') {
        e.vy -= 19 * dt;
        const nx = e.mesh.position.x + e.vx * dt;
        const ny = Math.max(0.15, e.mesh.position.y + e.vy * dt);
        const nz = e.mesh.position.z + e.vz * dt;
        e.mesh.lookAt(nx, ny, nz);
        e.mesh.position.set(nx, ny, nz);
        const fade = Math.max(0.05, e.life / e.maxLife);
        e.mesh.scale.set(fade, fade, 0.38 + fade * 1.0);
      } else if (e.type === 'proj') {
        e.mesh.position.set(
          e.sx + (e.tx - e.sx) * p,
          e.sy + (e.ty - e.sy) * p + Math.sin(p * Math.PI) * 0.55,
          e.sz + (e.tz - e.sz) * p
        );
        if (camera) e.mesh.quaternion.copy(camera.quaternion);
      }
    }
  }
}
