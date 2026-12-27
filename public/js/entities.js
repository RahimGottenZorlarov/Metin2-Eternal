// ============================================================================
// Witcher-Style Dark Fantasy Hero, Sleek Zero-Clipping Warhorse + Saddle,
// Decollete Medea Healer Shaman (with Crystal Staff & Clean Hands),
// Unique Dynamic 3D Swords, Animated Armored Mobs & Static Molten Metin Stones
// ============================================================================
import * as THREE from 'three';
import { CLASSES, ITEMS } from './data.js';
import { assets } from './assets.js';

let METIN_METEOR_GEO = null;
function getMetinMeteorGeo() {
  if (!METIN_METEOR_GEO) {
    const geo = new THREE.IcosahedronGeometry(1.85, 3);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n1 = Math.sin(v.x * 2.4 + v.y * 1.9) * Math.cos(v.z * 2.2);
      const n2 = Math.sin(v.x * 5.2 - v.z * 4.8) * 0.14;
      const spire = v.y > 0 ? 1.0 - v.y * 0.12 : 1.08;
      const disp = (1.0 + n1 * 0.22 + n2) * spire;
      v.x *= disp; v.z *= disp; v.y *= 1.52 + Math.abs(n1) * 0.15;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    METIN_METEOR_GEO = geo;
  }
  return METIN_METEOR_GEO;
}

export function buildCharacterMesh(clsId = 'warrior', weaponPlus = 0, textures = null, weaponId = null) {
  const cls = CLASSES[clsId] || CLASSES.warrior;
  const root = new THREE.Group();

  // SLEEK ANATOMICALLY ACCURATE WARHORSE (No bloated barrel -> ZERO rider leg/hip clipping!)
  const horseKey = clsId === 'shaman' || clsId === 'ninja' ? 'horse_white' : 'horse';
  const horseRig = assets.cloneRigged(horseKey, 2.34, clsId === 'warrior' ? 0x241d1f : null);
  const mountGroup = new THREE.Group();
  mountGroup.visible = false;
  if (horseRig) {
    horseRig.root.scale.set(1.04, 1.04, 1.12);
    if (textures?.furNormal) {
      for (const m of horseRig.materials) {
        m.normalMap = textures.furNormal;
        m.normalScale = new THREE.Vector2(0.45, 0.45);
        m.roughness = 0.60;
        m.flatShading = false;
      }
    }
    mountGroup.add(horseRig.root);
    horseRig.play(['idle']);
  }
  root.add(mountGroup);

  // WITCHER-STYLE DARK FANTASY HERO with UNIQUE 3D PBR WEAPON!
  const wepItem = weaponId ? ITEMS[weaponId] : ITEMS[cls.starterWeapon];
  const wepKey = wepItem?.modelKey || 'wep_longsword';
  const heroRig = assets.cloneWitcherHero(2.08, clsId, wepKey);
  const body = new THREE.Group();
  if (heroRig) {
    body.add(heroRig.root);
    heroRig.play(['idle', 'breath']);
  }
  root.add(body);

  // Buff Aura Magic Sigil Ring (only visible while Hava Kılıcı / Büyülü Keskinlik active)
  const auraRing = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.5),
    new THREE.MeshBasicMaterial({
      map: textures?.runeTex || null, color: cls.hex, transparent: true, opacity: 0.0,
      blending: THREE.AdditiveBlending, depthWrite: false
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.08;
  root.add(auraRing);

  const spiritOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 1),
    new THREE.MeshStandardMaterial({ color: 0xff4d6d, emissive: 0xff0055, emissiveIntensity: 2.6 })
  );
  spiritOrb.visible = false;
  root.add(spiritOrb);

  const plusSparks = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.045, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    sp.position.set(Math.cos(i * Math.PI / 3) * 0.62, 0.9 + (i % 3) * 0.35, Math.sin(i * Math.PI / 3) * 0.62);
    plusSparks.add(sp);
  }
  plusSparks.visible = false;
  body.add(plusSparks);

  const heroBones = heroRig ? {
    lUp: heroRig.findBone(['leftupleg']),
    rUp: heroRig.findBone(['rightupleg']),
    lLeg: heroRig.findBone(['leftleg']),
    rLeg: heroRig.findBone(['rightleg']),
    rArm: heroRig.findBone(['rightarm']),
    rFore: heroRig.findBone(['rightforearm']),
    rHand: heroRig.findBone(['righthand']),
    lArm: heroRig.findBone(['leftarm']),
    lFore: heroRig.findBone(['leftforearm']),
    spine: heroRig.findBone(['spine1', 'spine']),
    spine2: heroRig.findBone(['spine2']),
  } : {};

  root.userData = {
    clsId, body, heroRig, horseRig, mountGroup, heroBones,
    currentWepKey: wepKey,
    plusSparks, auraRing, spiritOrb,
    attackAnim: 0, attackCombo: 0, attackTrigger: false,
    spinAnim: 0, leapAnim: 0, rollAnim: 0, chargeAnim: 0
  };

  applyWeaponGlow(root, weaponPlus);
  return root;
}

// Dynamically swap the 3D PBR weapon in the Hero's hand whenever equipment changes!
export function updateHeroWeaponModel(charMesh, weaponId, plus = 0, buffAura = null) {
  const u = charMesh?.userData;
  if (!u || !u.heroRig) return;
  const item = weaponId ? ITEMS[weaponId] : null;
  const newKey = item?.modelKey || (CLASSES[u.clsId]?.starterWeapon ? ITEMS[CLASSES[u.clsId].starterWeapon]?.modelKey : 'wep_longsword');
  if (newKey !== u.currentWepKey) {
    const len = newKey === 'wep_dagger' ? 0.82
      : newKey === 'wep_staff' || newKey === 'wep_partizan' ? 1.85
      : newKey === 'wep_claymore' || newKey === 'wep_kdp' || newKey === 'wep_runik' || newKey === 'wep_eternal' ? 1.65
      : newKey === 'wep_battleaxe' || newKey === 'wep_titan_axe' ? 1.58
      : 1.42;
    u.heroRig.setWeapon(newKey, len);
    u.currentWepKey = newKey;
  }
  applyWeaponGlow(charMesh, plus, buffAura);
}

export function applyWeaponGlow(charMesh, plus = 0, buffAura = null) {
  const u = charMesh?.userData;
  if (!u) return;
  if (u.plusSparks) u.plusSparks.visible = plus >= 7 || !!buffAura;

  let col = 0x000000, outerCol = 0x000000, inten = 0, showBladeFlame = false;
  if (buffAura === 'aura_sword') {
    col = 0x70f8ff; outerCol = 0x0084ff; inten = 2.8; showBladeFlame = true;
  } else if (buffAura === 'enchanted_blade') {
    col = 0xe0aaff; outerCol = 0x9d4edd; inten = 2.8; showBladeFlame = true;
  } else if (plus >= 9) {
    col = 0xff5544; outerCol = 0xff1e00; inten = 2.6; showBladeFlame = true;
  } else if (plus === 8) {
    col = 0xffa62b; outerCol = 0xff5500; inten = 2.0; showBladeFlame = true;
  } else if (plus === 7) {
    col = 0xffe066; outerCol = 0xff9f1c; inten = 1.4; showBladeFlame = true;
  } else if (plus >= 4) {
    col = 0x4ea8ff; outerCol = 0x1d4ed8; inten = 0.7;
  }

  const wMats = u.heroRig?.weaponMaterials || [];
  for (const m of wMats) {
    if (m.emissive) { m.emissive.setHex(col); m.emissiveIntensity = inten; }
  }

  const bladeAura = u.heroRig?.bladeAura;
  if (bladeAura) {
    bladeAura.visible = showBladeFlame;
    if (showBladeFlame && bladeAura.userData) {
      bladeAura.userData.auraMatInner.color.setHex(col);
      bladeAura.userData.auraMatOuter.color.setHex(outerCol);
    }
  }
}

export function animateCharacter(mesh, state, dt, time) {
  const u = mesh.userData;
  if (!u) return;

  u.mountGroup.visible = !!state.mounted;
  const galloping = !!state.mounted && state.anim === 'run';
  const gallopBob = galloping ? Math.sin(time * 12.2) * 0.065 : (state.mounted ? Math.sin(time * 2.4) * 0.015 : 0);
  // Seated FLUSH in the Warhorse's saddle (pelvis right on spine y≈1.42m — ZERO floating in mid-air!)
  u.body.position.y = state.mounted ? (0.58 + gallopBob) : 0;
  u.body.position.z = state.mounted ? (0.24 + (galloping ? Math.cos(time * 12.2) * 0.035 : 0)) : 0;

  if (u.horseRig) {
    u.horseRig.mixer.update(dt);
    if (state.mounted) {
      if (u.chargeAnim > 0) {
        u.chargeAnim = Math.max(0, u.chargeAnim - dt);
        u.horseRig.play(['gallop_jump', 'attack_headbutt', 'gallop'], { speed: 1.55 });
        u.mountGroup.rotation.x = -Math.sin((u.chargeAnim / 0.45) * Math.PI) * 0.22;
      } else if (state.anim === 'run') {
        u.horseRig.play(['gallop'], { speed: 1.28 });
        u.mountGroup.rotation.x *= 0.85;
      } else {
        u.horseRig.play(['idle'], { speed: 1.0 });
        u.mountGroup.rotation.x *= 0.85;
      }
    }
  }

  if (u.heroRig) {
    u.heroRig.mixer.update(dt);

    if (state.hp <= 0) {
      u.body.rotation.x = Math.PI / 2;
      u.body.position.y = 0.28;
    } else {
      u.body.rotation.x = state.mounted ? (state.anim === 'run' ? 0.12 : 0.03) : u.body.rotation.x * 0.8;
      if (state.blocking) {
        u.heroRig.play(['idle', 'breath'], { speed: 0.4 });
        if (u.heroBones?.rArm) { u.heroBones.rArm.rotation.x += -0.65; u.heroBones.rArm.rotation.z += -0.35; }
        if (u.heroBones?.lArm) { u.heroBones.lArm.rotation.x += -0.45; u.heroBones.lArm.rotation.z += 0.35; }
        if (u.heroBones?.spine) u.heroBones.spine.rotation.x += 0.14;
      } else if (u.spinAnim > 0) {
        u.spinAnim = Math.max(0, u.spinAnim - dt);
        u.body.rotation.y += dt * 18;
        u.heroRig.play(['slash'], { speed: 1.5 });
      } else if (u.attackAnim > 0) {
        const combo = u.attackCombo || 0;
        const speed = combo === 2 ? 1.95 : 2.55;
        u.attackAnim = Math.max(0, u.attackAnim - dt * speed);
        const p = 1.0 - Math.min(1, u.attackAnim);
        // Snappy martial whip curve: quick windup (0..0.22) -> explosive slash (0.22..0.52) -> smooth settle (0.52..1.0)!
        const easeOut = (t) => 1 - (1 - t) * (1 - t) * (1 - t);
        const easeInOut = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const fadeOut = p > 0.56 ? (1 - easeInOut((p - 0.56) / 0.44)) : 1.0;

        u.heroRig.play(['idle', 'breath'], { speed: 0.45, fade: 0.06 });
        const hb = u.heroBones || {};
        const baseZ = state.mounted ? 0.24 : 0;

        if (combo === 0) {
          // HIT 1: Wide Explosive Right-to-Left Horizontal Greatsword Cleave!
          const sw = p < 0.22 ? -(p / 0.22) * 0.45
                   : p < 0.54 ? -0.45 + easeOut((p - 0.22) / 0.32) * 1.45
                   : 1.0 * fadeOut;
          const strikeEnv = p < 0.54 ? 1.0 : fadeOut;
          u.body.rotation.y = sw * 0.56;
          u.body.position.z = baseZ + Math.max(0, sw) * 0.22;
          if (hb.spine)  { hb.spine.rotation.y  += sw * 0.48; hb.spine.rotation.x += 0.14 * strikeEnv; }
          if (hb.spine2) { hb.spine2.rotation.y += sw * 0.32; }
          if (hb.rArm)   {
            hb.rArm.rotation.x += (-0.95 - 0.25 * Math.sin(p * Math.PI)) * strikeEnv;
            hb.rArm.rotation.y += (-0.85 + (sw + 0.45) * 1.38) * strikeEnv;
            hb.rArm.rotation.z += (-0.42 + sw * 0.35) * strikeEnv;
          }
          if (hb.rFore)  { hb.rFore.rotation.x += (-0.32 + Math.max(0, sw) * 0.22) * strikeEnv; }
          if (hb.lArm)   { hb.lArm.rotation.x  += -0.45 * strikeEnv; hb.lArm.rotation.y += -sw * 0.45; }
        } else if (combo === 1) {
          // HIT 2: Snappy Reverse Left-to-Right Diagonal Backhand Slash!
          const sw = p < 0.20 ? (p / 0.20) * 0.48
                   : p < 0.52 ? 0.48 - easeOut((p - 0.20) / 0.32) * 1.48
                   : -1.0 * fadeOut;
          const strikeEnv = p < 0.52 ? 1.0 : fadeOut;
          u.body.rotation.y = sw * 0.56;
          u.body.position.z = baseZ + Math.max(0, -sw) * 0.24;
          if (hb.spine)  { hb.spine.rotation.y  += sw * 0.50; hb.spine.rotation.x += 0.12 * strikeEnv; }
          if (hb.spine2) { hb.spine2.rotation.y += sw * 0.30; }
          if (hb.rArm)   {
            hb.rArm.rotation.x += (-1.15 + Math.max(0, -sw) * 0.65) * strikeEnv;
            hb.rArm.rotation.y += (0.95 + (sw - 0.48) * 1.35) * strikeEnv;
            hb.rArm.rotation.z += (0.28 + sw * 0.42) * strikeEnv;
          }
          if (hb.rFore)  { hb.rFore.rotation.x += -0.28 * strikeEnv; }
          if (hb.lArm)   { hb.lArm.rotation.x  += -0.35 * strikeEnv; hb.lArm.rotation.y += -sw * 0.42; }
        } else {
          // HIT 3 (FINISHER): Heavy Two-Handed Overhead Greatsword Execution Slam!
          const slam = p < 0.28 ? -(p / 0.28)
                     : p < 0.56 ? -1.0 + easeOut((p - 0.28) / 0.28) * 2.0
                     : 1.0 * fadeOut;
          const strikeEnv = p < 0.56 ? 1.0 : fadeOut;
          const hop = (!state.mounted && p < 0.48) ? Math.sin((p / 0.48) * Math.PI) * 0.16 : 0;
          u.body.position.y = (state.mounted ? (0.58 + gallopBob) : 0) + hop;
          u.body.rotation.y = slam * 0.16;
          u.body.position.z = baseZ + Math.max(0, slam) * 0.34;
          if (hb.spine)  { hb.spine.rotation.x  += (-0.28 + (slam + 1.0) * 0.36) * strikeEnv; }
          if (hb.spine2) { hb.spine2.rotation.x += (-0.18 + (slam + 1.0) * 0.22) * strikeEnv; }
          if (hb.rArm)   {
            hb.rArm.rotation.x += (-2.05 + (slam + 1.0) * 1.25) * strikeEnv;
            hb.rArm.rotation.y += 0.22 * strikeEnv;
            hb.rArm.rotation.z += -0.18 * strikeEnv;
          }
          if (hb.rFore)  { hb.rFore.rotation.x += (-0.52 + Math.max(0, slam) * 0.45) * strikeEnv; }
          if (hb.lArm)   {
            hb.lArm.rotation.x += (-1.75 + (slam + 1.0) * 1.02) * strikeEnv;
            hb.lArm.rotation.z += 0.32 * strikeEnv;
          }
        }
      } else {
        u.body.rotation.y *= 0.82;
        if (state.anim === 'run' && !state.mounted) {
          u.heroRig.play(['sprint', 'run', 'walk'], { speed: 0.92 });
          // Tuck legs slightly inward so stride runs straight forward (ZERO wide side-splayed legs!)
          if (u.heroBones?.lUp) u.heroBones.lUp.rotation.z -= 0.11;
          if (u.heroBones?.rUp) u.heroBones.rUp.rotation.z += 0.11;
        } else {
          u.heroRig.play(state.mounted ? ['breath', 'idle'] : ['idle', 'breath'], { speed: 1.0 });
        }
      }

      // Natural grounded horseback saddle posture: pelvis flush on spine, thighs hugging saddle, knees bent down into stirrups!
      if (state.mounted && u.heroBones?.lUp && u.heroBones?.rUp) {
        const gCycle = galloping ? Math.sin(time * 12.2) : Math.sin(time * 2.4) * 0.25;
        u.body.rotation.x = galloping ? (0.16 + gCycle * 0.05) : (0.03 + gCycle * 0.015);
        u.body.rotation.z = galloping ? Math.cos(time * 6.1) * 0.035 : 0;
        u.heroBones.lUp.rotation.x += -0.48 + gCycle * 0.03;
        u.heroBones.lUp.rotation.z += 0.30;
        u.heroBones.rUp.rotation.x += -0.48 + gCycle * 0.03;
        u.heroBones.rUp.rotation.z += -0.30;
        if (u.heroBones.lLeg) { u.heroBones.lLeg.rotation.x += -0.92; u.heroBones.lLeg.rotation.z += -0.14; }
        if (u.heroBones.rLeg) { u.heroBones.rLeg.rotation.x += -0.92; u.heroBones.rLeg.rotation.z += 0.14; }
        if (u.heroBones.spine) {
          u.heroBones.spine.rotation.x += galloping ? (0.12 + gCycle * 0.05) : 0.02;
        }
        // Left hand reaches naturally toward reins; right arm relaxed at side with sword ready (zero stiff splay!)
        if (u.attackAnim <= 0 && !state.blocking) {
          if (u.heroBones.lArm) {
            u.heroBones.lArm.rotation.x += -0.44 + gCycle * 0.05;
          }
          if (u.heroBones.rArm) {
            u.heroBones.rArm.rotation.x += -0.18 - gCycle * 0.04;
          }
        }
      } else {
        u.body.rotation.z *= 0.82;
      }
    }
  }

  if (u.plusSparks && u.plusSparks.visible) u.plusSparks.rotation.y += dt * 2.8;

  const bladeAura = u.heroRig?.bladeAura;
  if (bladeAura && bladeAura.visible && bladeAura.userData?.bladeHalo) {
    const pulse = 1.0 + Math.sin(time * 14) * 0.18;
    bladeAura.userData.bladeHalo.scale.set(pulse, 1.0, pulse);
  }

  if (state.aura) {
    u.auraRing.material.opacity = 0.42 + Math.sin(time * 5.5) * 0.12;
    u.auraRing.rotation.z += dt * 1.3;
    if (state.aura === 'aura_sword') u.auraRing.material.color.setHex(0x38d9ff);
    else if (state.aura === 'enchanted_blade') u.auraRing.material.color.setHex(0xc77dff);
    else if (state.aura === 'dragon_aid') u.auraRing.material.color.setHex(0xffd166);
  } else {
    u.auraRing.material.opacity = 0;
  }

  u.spiritOrb.visible = !!state.flameSpirit;
  if (state.flameSpirit) {
    u.spiritOrb.position.set(Math.cos(time * 4.4) * 1.65, 1.7 + Math.sin(time * 6) * 0.25, Math.sin(time * 4.4) * 1.65);
    u.spiritOrb.rotation.y += dt * 5;
  }
}

// ============================================================================
// Monsters (Mixamo-Rigged Running Armored Soldiers/Knights/Orcs + PBR Beasts)
// & STATIC HEAVY METIN STONES (Zero Spinning!)
// ============================================================================
export function buildMobMesh(mob, textures) {
  const g = new THREE.Group();

  if (mob.isMetin) {
    const scale = mob.type === 'metin_doom' ? 0.94 : mob.type === 'metin_death' ? 0.88 : mob.type === 'metin_shadow' ? 0.84 : mob.type === 'metin_battle' ? 0.78 : mob.type === 'metin_combat' ? 0.70 : 0.62;
    const glowColor = mob.type === 'metin_doom' ? 0xff0055 : mob.type === 'metin_death' ? 0x38bdf8 : mob.type === 'metin_shadow' ? 0x9d4edd : mob.type === 'metin_battle' ? 0xff2a00 : mob.type === 'metin_combat' ? 0xff6b00 : 0xff3b1f;

    const stoneMat = new THREE.MeshStandardMaterial({
      map: textures.metinTex,
      normalMap: textures.metinNormal,
      normalScale: new THREE.Vector2(2.2, 2.2),
      emissive: new THREE.Color(glowColor),
      emissiveMap: textures.metinEmissive,
      emissiveIntensity: 2.3,
      roughness: 0.44,
      metalness: 0.38,
      flatShading: true,
    });

    const core = new THREE.Group();
    const mainSpire = new THREE.Mesh(getMetinMeteorGeo(), stoneMat);
    mainSpire.scale.set(0.88 * scale, 1.18 * scale, 0.88 * scale);
    mainSpire.position.set(0, 1.55 * scale, 0);
    mainSpire.rotation.set(0.16, 0.35, 0.12);
    mainSpire.castShadow = true;
    mainSpire.receiveShadow = true;
    core.add(mainSpire);

    const darkCrystalMat = new THREE.MeshStandardMaterial({
      color: 0x16121c, emissive: glowColor, emissiveIntensity: 0.45, roughness: 0.42, metalness: 0.55, flatShading: true
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.36 * scale, 1.5 * scale, 5), darkCrystalMat);
      horn.position.set(Math.cos(a) * 0.95 * scale, 0.55 * scale, Math.sin(a) * 0.95 * scale);
      horn.rotation.z = -Math.cos(a) * 0.45;
      horn.rotation.x = Math.sin(a) * 0.45;
      horn.castShadow = true;
      core.add(horn);
    }
    g.add(core);

    // Subtle floating rock embers only (Metin monolith itself stays DEAD STILL embedded in earth!)
    g.userData = { isMetin: true, core, shards: [], hitFlash: 0, baseScale: scale, hitRadius: 2.0 * scale };
    return g;
  }

  // 1. REAL MIXAMO-RIGGED TEXTURED ARMORED HUMANOID MOBS (with guaranteed PBR GLB fallback so ZERO mobs are ever invisible!)
  const mixamoMobMap = {
    savage:           { rig: 'mob_guard',  fb: 'mob_savage',      h: 2.06, rad: 1.75, wep: 'wep_longsword', style: null },
    dark_knight:      { rig: 'mob_knight', fb: 'mob_dark_knight', h: 2.34, rad: 2.00, wep: 'wep_claymore',  style: null },
    setaou_soldier:   { rig: 'mob_knight', fb: 'mob_dark_knight', h: 2.48, rad: 2.10, wep: 'wep_longsword', style: (m) => { if (m.color) m.color.lerp(new THREE.Color(0x0284c7), 0.45); m.metalness = 0.65; } },
    setaou_mage:      { rig: 'shaman_triss', fb: 'mob_orc_mage',  h: 2.20, rad: 1.95, wep: 'wep_staff',     style: (m) => { if (m.color) m.color.lerp(new THREE.Color(0x38bdf8), 0.45); } },
    general_yonghan:  { rig: 'mob_knight', fb: 'mob_dark_knight', h: 3.45, rad: 2.95, wep: 'wep_claymore',  style: (m) => { if (m.color) m.color.lerp(new THREE.Color(0x0ea5e9), 0.55); m.metalness = 0.78; } },
    en_tai_warrior:   { rig: 'orc_mob',    fb: 'mob_orc',         h: 2.68, rad: 2.20, wep: 'wep_battleaxe', style: (m) => { if (m.color) m.color.lerp(new THREE.Color(0x15803d), 0.50); } },
    en_tai_destroyer: { rig: 'orc_mob',    fb: 'mob_orc_chief',   h: 3.05, rad: 2.55, wep: 'wep_battleaxe', style: (m) => { if (m.color) m.color.lerp(new THREE.Color(0x166534), 0.60); } },
    jotun_thrym:      { rig: 'orc_mob',    fb: 'mob_orc_chief',   h: 4.35, rad: 3.60, wep: 'wep_battleaxe', style: (m) => { if (m.color) m.color.lerp(new THREE.Color(0x22c55e), 0.48); m.metalness = 0.5; } },
    abyss_knight:     { rig: 'mob_knight', fb: 'mob_dark_knight', h: 2.75, rad: 2.25, wep: 'wep_claymore',  style: (m) => { if (m.color) m.color.lerp(new THREE.Color(0x7e22ce), 0.55); m.metalness = 0.75; } },
    orc:              { rig: 'orc_mob',    fb: 'mob_orc',         h: 2.42, rad: 2.05, wep: 'wep_battleaxe', style: (m) => { if (m.color) m.color.multiplyScalar(0.84); m.roughness = 0.62; } },
    orc_mage:    { rig: 'orc_mob',    fb: 'mob_orc_mage',    h: 2.05, rad: 1.85, wep: 'wep_staff',     style: (m) => { if (m.color) m.color.lerp(new THREE.Color(0x4a226e), 0.42); m.roughness = 0.55; } },
    orc_chief:   { rig: 'orc_mob',    fb: 'mob_orc_chief',   h: 3.35, rad: 2.85, wep: 'wep_battleaxe', style: (m) => { if (m.color) m.color.lerp(new THREE.Color(0x521810), 0.38); m.metalness = 0.35; m.roughness = 0.48; } },
  };

  if (mixamoMobMap[mob.type]) {
    const ms = mixamoMobMap[mob.type];
    const rig = assets.cloneMixamoCharacter(ms.rig, ms.h, mob.type, ms.style, ms.wep);
    if (rig) {
      g.add(rig.root);
      rig.play(['idle', 'breath']);
      if (mob.isBoss) {
        const bossRing = new THREE.Mesh(
          new THREE.PlaneGeometry(5.2, 5.2),
          new THREE.MeshBasicMaterial({
            map: textures?.runeTex || null, color: 0xff2a00, transparent: true, opacity: 0.45,
            blending: THREE.AdditiveBlending, depthWrite: false
          })
        );
        bossRing.rotation.x = -Math.PI / 2;
        bossRing.position.y = 0.08;
        g.add(bossRing);
      }
      g.userData = { isMetin: false, isBoss: !!mob.isBoss, isMixamoMob: true, rig, flashing: false, hitFlash: 0, hitRadius: ms.rad };
      return g;
    }
    // Bulletproof fallback to photorealistic PBR GLB if Mixamo FBX failed to load!
    const fbActor = assets.clonePbrActor(ms.fb, ms.h, 0, 'biped');
    if (fbActor) {
      g.add(fbActor.root);
      g.userData = { isMetin: false, isBoss: !!mob.isBoss, isPbr: true, kind: 'biped', actor: fbActor, phase: Math.random() * Math.PI * 2, animSpeed: 0, gaitPhase: 0, atkAmt: 0, flashing: false, hitFlash: 0, hitRadius: ms.rad };
      return g;
    }
  }

  // 2. REALISTIC PHOTOREALISTIC PBR BEASTS & WORLD BOSSES (7 Biomes!)
  // REAL RIGGED & ANIMATED 3D Spider (Walk/Attack/Idle/Death skeletal animations!)
  if ((mob.type === 'spider_guard' || mob.type === 'baroness') && assets.cache?.get('spider_rig')) {
    const isBoss = mob.type === 'baroness';
    const rig = assets.cloneRigged('spider_rig', 1.0);
    if (rig) {
      // Precise skinned measurement & ground placement
      rig.root.updateMatrixWorld(true);
      rig.model.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.update(); });
      const box = new THREE.Box3().setFromObject(rig.root, true);
      const sz = box.getSize(new THREE.Vector3());
      const targetLen = isBoss ? 6.4 : 2.9;
      const k = targetLen / Math.max(sz.x, sz.z, 0.0001);
      rig.root.scale.setScalar(k);
      rig.root.position.y = -box.min.y * k;

      // Auto-face forward (+Z): compare front vs back leg bones
      let fz = null, bz = null;
      const tmpV = new THREE.Vector3();
      rig.model.traverse((o) => {
        if (!o.isBone) return;
        const n = o.name.toLowerCase();
        if (fz === null && n.startsWith('frontleg')) { o.getWorldPosition(tmpV); fz = tmpV.z; }
        if (bz === null && n.startsWith('backleg')) { o.getWorldPosition(tmpV); bz = tmpV.z; }
      });
      const flip = new THREE.Group();
      if (fz !== null && bz !== null && fz < bz) flip.rotation.y = Math.PI;
      flip.add(rig.root);

      // Venomous chitin look
      rig.materials.forEach((m, i) => {
        const isMain = i === 0 || /^material$/i.test(m.name || '');
        if (isMain) {
          m.color.setHex(isBoss ? 0x2b0f3f : 0x1c1814);
          m.roughness = 0.42; m.metalness = 0.28;
          if (m.emissive) { m.emissive.setHex(isBoss ? 0x3b0764 : 0x14240a); m.emissiveIntensity = 0.35; }
        } else {
          m.color.setHex(isBoss ? 0x22ff88 : 0x9dff3a);
          m.roughness = 0.25; m.metalness = 0.1;
          if (m.emissive) { m.emissive.setHex(isBoss ? 0x10b981 : 0x65a30d); m.emissiveIntensity = 1.6; }
        }
        m.userData.baseEmissive = m.emissive ? m.emissive.getHex() : 0;
        m.userData.baseEI = m.emissiveIntensity ?? 0;
        m.needsUpdate = true;
      });
      g.add(flip);

      // Ground venom aura
      const aura = new THREE.Mesh(
        new THREE.PlaneGeometry(isBoss ? 9.0 : 3.4, isBoss ? 9.0 : 3.4),
        new THREE.MeshBasicMaterial({ map: textures?.runeTex || null, color: isBoss ? 0x10b981 : 0x65a30d, transparent: true, opacity: isBoss ? 0.55 : 0.22, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      aura.rotation.x = -Math.PI / 2; aura.position.y = 0.06;
      g.add(aura);

      rig.play(['idle']);
      g.userData = {
        isMetin: false, isBoss, isSpiderRig: true, rig, aura,
        phase: Math.random() * Math.PI * 2, hitFlash: 0, flashing: false, hitRadius: isBoss ? 3.8 : 2.0
      };
      return g;
    }
  }

  // Custom Handcrafted 3D Spider & Örümcek Barones (8-legged venomous arachnid!)
  if (mob.type === 'spider_guard' || mob.type === 'baroness') {
    const isBoss = mob.type === 'baroness';
    const sc = isBoss ? 1.85 : 0.92;
    const body = new THREE.Group();
    const chitinMat = new THREE.MeshStandardMaterial({ color: isBoss ? 0x2e1065 : 0x1e1b2e, roughness: 0.35, metalness: 0.45 });
    const sacMat    = new THREE.MeshStandardMaterial({ color: isBoss ? 0x10b981 : 0x4d7c0f, roughness: 0.3, metalness: 0.25, emissive: isBoss ? 0x059669 : 0x365314, emissiveIntensity: 0.65 });
    const eyeMat    = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 2.5 });

    const abdomen = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 12), sacMat);
    abdomen.scale.set(1.0, 0.85, 1.35);
    abdomen.position.set(0, 1.15, -1.05);
    abdomen.castShadow = true;
    body.add(abdomen);

    const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 10), chitinMat);
    thorax.scale.set(1.0, 0.78, 1.15);
    thorax.position.set(0, 1.0, 0.55);
    body.add(thorax);

    // 6 glowing spider eyes + fangs
    for (const [ex, ey, ez] of [[-0.25, 1.18, 1.18], [0.25, 1.18, 1.18], [-0.42, 1.12, 1.08], [0.42, 1.12, 1.08], [-0.1, 1.24, 1.22], [0.1, 1.24, 1.22]]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), eyeMat);
      eye.position.set(ex, ey, ez);
      body.add(eye);
    }
    for (const side of [-1, 1]) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.52, 6), eyeMat);
      fang.position.set(side * 0.24, 0.72, 1.28);
      fang.rotation.x = Math.PI * 0.88;
      body.add(fang);
    }

    // 8 articulated spider legs
    const legs = [];
    for (let i = 0; i < 4; i++) {
      const zOff = 0.65 - i * 0.45;
      for (const side of [-1, 1]) {
        const legGrp = new THREE.Group();
        legGrp.position.set(side * 0.58, 0.95, zOff);
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.35, 6), chitinMat);
        upper.position.set(side * 0.55, 0.35, 0);
        upper.rotation.z = side * -0.95;
        const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 1.65, 6), chitinMat);
        lower.position.set(side * 1.28, -0.32, 0);
        lower.rotation.z = side * 0.25;
        legGrp.add(upper, lower);
        body.add(legGrp);
        legs.push({ grp: legGrp, side, idx: i });
      }
    }

    body.scale.setScalar(sc);
    g.add(body);
    if (isBoss) {
      const bossRing = new THREE.Mesh(
        new THREE.PlaneGeometry(8.2, 8.2),
        new THREE.MeshBasicMaterial({ map: textures?.runeTex || null, color: 0x10b981, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      bossRing.rotation.x = -Math.PI / 2; bossRing.position.y = 0.08;
      g.add(bossRing);
    }
    g.userData = {
      isMetin: false, isBoss, isCustomBoss: 'spider',
      body, legs, phase: Math.random() * Math.PI * 2, hitFlash: 0, hitRadius: isBoss ? 3.8 : 2.1
    };
    return g;
  }

  // ULTIMATE Lv.300 WORLD BOSS: LUCIFER (16MB Mixamo Demon Lord + Animated Fallen Angel Wings + Halo + Hellfire Rune!)
  if (mob.type === 'lucifer') {
    const lucStyle = (m) => {
      if (m.color) m.color.lerp(new THREE.Color(0x2a0810), 0.22);
      m.metalness = 0.55; m.roughness = 0.32;
      if (m.emissive) { m.emissive.setHex(0x6b0014); m.emissiveIntensity = 0.35; }
    };
    const rig = assets.cloneMixamoCharacter('boss_lucifer', 5.2, 'boss_lucifer', lucStyle, 'wep_eternal');
    if (rig) {
      // Scale his weapon up to match his 5.2m giant stature!
      if (rig.rightHand && rig.rightHand.children.length) {
        for (const ch of rig.rightHand.children) ch.scale.multiplyScalar(2.4);
      }
      g.add(rig.root);

      // Giant Animated Fallen Angel Wings (obsidian + glowing crimson veins)
      const wingGrp = new THREE.Group();
      wingGrp.position.set(0, 3.6, -0.45);
      const wingMat = new THREE.MeshStandardMaterial({
        color: 0x1a0508, emissive: 0xdc2626, emissiveIntensity: 0.85,
        roughness: 0.3, metalness: 0.5, transparent: true, opacity: 0.9, side: THREE.DoubleSide
      });
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0);
      wingShape.quadraticCurveTo(1.8, 2.2, 4.4, 2.6);
      wingShape.quadraticCurveTo(3.6, 0.8, 3.9, -0.5);
      wingShape.quadraticCurveTo(2.4, -0.2, 2.1, -1.6);
      wingShape.quadraticCurveTo(1.0, -0.7, 0, -1.1);
      wingShape.closePath();
      const wingGeo = new THREE.ShapeGeometry(wingShape);
      const wingL = new THREE.Mesh(wingGeo, wingMat);
      wingL.position.set(0.35, 0, 0);
      const wingR = new THREE.Mesh(wingGeo, wingMat);
      wingR.position.set(-0.35, 0, 0);
      wingR.scale.x = -1;
      wingGrp.add(wingL, wingR);
      g.add(wingGrp);

      // Floating Glowing Crimson Crown Halo above Lucifer's head
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.09, 10, 28),
        new THREE.MeshBasicMaterial({ color: 0xff2a3c, transparent: true, opacity: 0.92 })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.set(0, 5.65, 0);
      g.add(halo);

      // Dual Rotating Hellfire Boss Rune Circle on ground
      const bossRing = new THREE.Mesh(
        new THREE.PlaneGeometry(11.5, 11.5),
        new THREE.MeshBasicMaterial({
          map: textures?.runeTex || null, color: 0xff1e2d,
          transparent: true, opacity: 0.68, blending: THREE.AdditiveBlending, depthWrite: false
        })
      );
      bossRing.rotation.x = -Math.PI / 2; bossRing.position.y = 0.08;
      g.add(bossRing);

      rig.play(['idle', 'breath']);
      g.userData = {
        isMetin: false, isBoss: true, isMixamoMob: true, isLucifer: true,
        rig, wingL, wingR, halo, bossRing,
        phase: Math.random() * Math.PI * 2, hitFlash: 0, flashing: false, hitRadius: 4.8
      };
      return g;
    }
  }

  // REAL RIGGED EXTERNAL 3D MONSTERS (Lv.200-300 + Real 3D Dragons!)
  const extRigMap = {
    void_skeleton:  { key: 'mob_ext_skel_war',  h: 2.55, rad: 2.15 },
    lich_mage:      { key: 'mob_ext_skel_mage', h: 2.45, rad: 2.05 },
    shadow_reaper:  { key: 'mob_ext_skel_rog',  h: 2.50, rad: 2.10 },
    titan_golem:    { key: 'mob_ext_golem',     h: 3.85, rad: 3.10 },
    eternal_dragon: { key: 'mob_ext_dragon',    h: 5.40, rad: 4.80 },
    blue_dragon:    { key: 'mob_ext_dragon',    h: 4.40, rad: 4.20 },
  };
  if (extRigMap[mob.type] && assets.cache?.get(extRigMap[mob.type].key)) {
    const es = extRigMap[mob.type];
    const rig = assets.cloneRigged(es.key, es.h);
    if (rig) {
      g.add(rig.root);
      if (mob.isBoss) {
        const bossRing = new THREE.Mesh(
          new THREE.PlaneGeometry(es.rad * 2.1, es.rad * 2.1),
          new THREE.MeshBasicMaterial({
            map: textures?.runeTex || null,
            color: mob.type === 'blue_dragon' ? 0x38bdf8 : 0xf59e0b,
            transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false
          })
        );
        bossRing.rotation.x = -Math.PI / 2; bossRing.position.y = 0.08;
        g.add(bossRing);
      }
      rig.play(['idle', 'fly', 'walk']);
      g.userData = {
        isMetin: false, isBoss: !!mob.isBoss, isExtRig: true, rig,
        phase: Math.random() * Math.PI * 2, hitFlash: 0, flashing: false, hitRadius: es.rad
      };
      return g;
    }
  }

  // Custom Handcrafted 3D Boss: Dev Çöl Kaplumbağası (Iconic Metin2 Lv.45 Boss!)
  if (mob.type === 'desert_tortoise') {
    const body = new THREE.Group();
    const shellMat = new THREE.MeshStandardMaterial({ color: 0x6b4f2d, roughness: 0.72, metalness: 0.25 });
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x9c7238, roughness: 0.55, metalness: 0.35, emissive: 0x3b2205, emissiveIntensity: 0.35 });
    const skinMat  = new THREE.MeshStandardMaterial({ color: 0x4b5336, roughness: 0.85, metalness: 0.1 });
    const spikeMat = new THREE.MeshStandardMaterial({ color: 0xd9b36c, roughness: 0.4, metalness: 0.45 });
    const eyeMat   = new THREE.MeshStandardMaterial({ color: 0xffae00, emissive: 0xff6600, emissiveIntensity: 2.2 });

    // Giant domed carapace
    const shell = new THREE.Mesh(new THREE.SphereGeometry(2.55, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), shellMat);
    shell.scale.set(1.05, 0.82, 1.25);
    shell.position.y = 1.05;
    shell.castShadow = true;
    body.add(shell);

    // Hexagonal rim & golden desert plates
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.26, 8, 18), plateMat);
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1.05, 1.25, 1.0);
    rim.position.y = 1.08;
    body.add(rim);

    // Dorsal spikes along the shell
    const spikeGeo = new THREE.ConeGeometry(0.28, 0.95, 6);
    const spikePos = [
      [0, 3.05, 0], [0, 2.75, 1.25], [0, 2.75, -1.25],
      [1.25, 2.45, 0.5], [-1.25, 2.45, 0.5], [1.25, 2.45, -0.7], [-1.25, 2.45, -0.7]
    ];
    for (const [sx, sy, sz] of spikePos) {
      const sp = new THREE.Mesh(spikeGeo, spikeMat);
      sp.position.set(sx, sy, sz);
      sp.rotation.z = sx * -0.18;
      sp.rotation.x = sz * 0.16;
      body.add(sp);
    }

    // Thick belly plate
    const belly = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.1, 0.55, 12), skinMat);
    belly.position.y = 0.85;
    belly.scale.set(1.0, 1.0, 1.2);
    body.add(belly);

    // Head & neck (front = +Z)
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.15, 2.7);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.62, 1.25, 10), skinMat);
    neck.rotation.x = Math.PI / 2.2;
    neck.position.set(0, 0.1, 0.45);
    headPivot.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 1.35), skinMat);
    head.position.set(0, 0.25, 1.15);
    headPivot.add(head);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), eyeMat);
    eyeL.position.set(0.42, 0.42, 1.65);
    const eyeR = eyeL.clone(); eyeR.position.x = -0.42;
    headPivot.add(eyeL, eyeR);
    body.add(headPivot);

    // 4 heavy stomping legs
    const legs = [];
    const legOffsets = [[1.75, 0.72, 1.7], [-1.75, 0.72, 1.7], [1.75, 0.72, -1.7], [-1.75, 0.72, -1.7]];
    for (const [lx, ly, lz] of legOffsets) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.58, 1.45, 8), skinMat);
      leg.position.set(lx, ly, lz);
      leg.castShadow = true;
      body.add(leg);
      legs.push(leg);
    }

    // Spiked tail
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.6, 6), skinMat);
    tail.rotation.x = -Math.PI / 2.3;
    tail.position.set(0, 0.9, -3.2);
    body.add(tail);

    g.add(body);
    const bossRing = new THREE.Mesh(
      new THREE.PlaneGeometry(8.2, 8.2),
      new THREE.MeshBasicMaterial({ map: textures?.runeTex || null, color: 0xf59e0b, transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    bossRing.rotation.x = -Math.PI / 2; bossRing.position.y = 0.08;
    g.add(bossRing);

    g.userData = {
      isMetin: false, isBoss: true, isCustomBoss: 'desert_tortoise',
      body, headPivot, legs, phase: Math.random() * Math.PI * 2, hitFlash: 0, hitRadius: 4.2
    };
    return g;
  }

  // Custom Handcrafted 3D Boss: Beran-Setaou (Lv.50 World Boss!)
  if (mob.type === 'blue_dragon') {
    const isAlastor = false;
    const body = new THREE.Group();
    const scaleMat = new THREE.MeshStandardMaterial({ color: isAlastor ? 0xf8fafc : 0x0ea5e9, roughness: 0.3, metalness: 0.55, emissive: isAlastor ? 0x94a3b8 : 0x0369a1, emissiveIntensity: 0.55 });
    const darkMat  = new THREE.MeshStandardMaterial({ color: isAlastor ? 0xcbd5e1 : 0x0c4a6e, roughness: 0.4, metalness: 0.6 });
    const wingMat  = new THREE.MeshStandardMaterial({ color: isAlastor ? 0xe0f2fe : 0x38bdf8, roughness: 0.25, metalness: 0.35, emissive: isAlastor ? 0xbae6fd : 0x0284c7, emissiveIntensity: 0.65, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const eyeMat   = new THREE.MeshStandardMaterial({ color: isAlastor ? 0xfef08a : 0xe0f2fe, emissive: isAlastor ? 0xf59e0b : 0x7dd3fc, emissiveIntensity: 2.8 });
    if (isAlastor) body.scale.setScalar(1.35);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 2.8, 8, 12), scaleMat);
    torso.rotation.x = Math.PI / 2.2;
    torso.position.set(0, 2.55, 0);
    torso.castShadow = true;
    body.add(torso);

    // Long horned neck & dragon head
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 3.1, 1.75);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 2.1, 8), scaleMat);
    neck.rotation.x = Math.PI / 4;
    neck.position.set(0, 0.7, 0.65);
    headPivot.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.8), darkMat);
    head.position.set(0, 1.45, 1.55);
    headPivot.add(head);
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.25, 6), eyeMat);
    hornL.position.set(0.42, 2.05, 1.1); hornL.rotation.x = -0.65; hornL.rotation.z = -0.25;
    const hornR = hornL.clone(); hornR.position.x = -0.42; hornR.rotation.z = 0.25;
    headPivot.add(hornL, hornR);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), eyeMat);
    eyeL.position.set(0.42, 1.6, 2.25);
    const eyeR = eyeL.clone(); eyeR.position.x = -0.42;
    headPivot.add(eyeL, eyeR);
    body.add(headPivot);

    // Flapping giant wings
    const wingGeo = new THREE.PlaneGeometry(4.4, 2.6);
    wingGeo.translate(2.2, 0, 0);
    const wingL = new THREE.Mesh(wingGeo, wingMat);
    wingL.position.set(0.95, 3.2, 0.2);
    const wingR = new THREE.Mesh(wingGeo, wingMat);
    wingR.position.set(-0.95, 3.2, 0.2);
    wingR.scale.x = -1;
    body.add(wingL, wingR);

    // Spiked tail
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.55, 4.2, 7), darkMat);
    tail.rotation.x = -Math.PI / 2.15;
    tail.position.set(0, 2.1, -3.4);
    body.add(tail);

    g.add(body);
    const bossRing = new THREE.Mesh(
      new THREE.PlaneGeometry(9.2, 9.2),
      new THREE.MeshBasicMaterial({ map: textures?.runeTex || null, color: 0x38bdf8, transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    bossRing.rotation.x = -Math.PI / 2; bossRing.position.y = 0.08;
    g.add(bossRing);

    g.userData = {
      isMetin: false, isBoss: true, isCustomBoss: 'blue_dragon',
      body, headPivot, wingL, wingR, phase: Math.random() * Math.PI * 2, hitFlash: 0, hitRadius: 4.6
    };
    return g;
  }

  const pbrMobMap = {
    dog:         { key: 'mob_dog',         h: 1.02, rad: 1.65, kind: 'beast' },
    wolf:        { key: 'mob_wolf',        h: 1.18, rad: 1.75, kind: 'beast' },
    boar:        { key: 'mob_boar',        h: 1.14, rad: 1.75, kind: 'beast' },
    tiger:       { key: 'mob_tiger',       h: 1.32, rad: 1.90, kind: 'beast' },
    white_tiger: { key: 'mob_tiger',       h: 1.44, rad: 2.05, kind: 'beast', opts: { whiteTiger: true } },
    yellow_tiger:{ key: 'mob_tiger',       h: 3.35, rad: 3.10, kind: 'beast' },
    bear:        { key: 'mob_bear',        h: 1.68, rad: 2.15, kind: 'beast' },
    white_wolf:  { key: 'mob_white_wolf',  h: 1.38, rad: 1.90, kind: 'beast' },
    polar_bear:  { key: 'mob_polar_bear',  h: 1.95, rad: 2.25, kind: 'beast' },
    frost_fox:   { key: 'mob_frost_fox',   h: 2.65, rad: 2.65, kind: 'beast' },
    lykos:       { key: 'mob_lykos',       h: 3.15, rad: 2.55, kind: 'biped' },
    flame_king:  { key: 'mob_flame_king',  h: 4.15, rad: 3.25, kind: 'biped' },
    azrail:      { key: 'mob_azrail',      h: 4.45, rad: 3.40, kind: 'biped' },
    red_dryad:   { key: 'mob_lykos',       h: 2.85, rad: 2.40, kind: 'biped' },
    lava_golem:  { key: 'mob_orc_chief',   h: 3.15, rad: 2.65, kind: 'biped' },
    frost_lord:  { key: 'mob_polar_bear',  h: 2.95, rad: 2.55, kind: 'beast' },
    razador:     { key: 'mob_flame_king',  h: 4.85, rad: 3.85, kind: 'biped' },
    alastor:     { key: 'mob_azrail',      h: 5.50, rad: 4.50, kind: 'biped' },
  };

  const spec = pbrMobMap[mob.type] || { key: 'mob_wolf', h: 1.2, rad: 1.7, kind: 'beast' };
  const actor = assets.clonePbrActor(spec.key, spec.h, 0, spec.kind, spec.opts || null);
  if (actor) g.add(actor.root);

  if (mob.isBoss) {
    const bossRing = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 5.2),
      new THREE.MeshBasicMaterial({
        map: textures?.runeTex || null, color: mob.type === 'frost_fox' ? 0x38bdf8 : mob.type === 'azrail' ? 0xa855f7 : 0xff2a00,
        transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false
      })
    );
    bossRing.rotation.x = -Math.PI / 2;
    bossRing.position.y = 0.08;
    g.add(bossRing);
  }

  g.userData = {
    isMetin: false, isBoss: !!mob.isBoss, isPbr: true, kind: spec.kind,
    actor, phase: Math.random() * Math.PI * 2, animSpeed: 0, gaitPhase: 0, atkAmt: 0,
    flashing: false, hitFlash: 0, hitRadius: spec.rad
  };
  return g;
}

export function animateMob(mesh, mobData, dt, moveSpeed = 0) {
  const u = mesh.userData;
  if (!u || u.isMetin) return;

  const isMoving = mobData.state === 'chase' || mobData.state === 'return' || moveSpeed > 0.35;
  const isAttacking = mobData.state === 'attack' || mobData.state === 'cast';

  // Discrete strike animation curve: wind-up (lean back) -> fast lunge -> recover
  let strikeF = 0;
  if (u.strikeT > 0) {
    u.strikeT = Math.max(0, u.strikeT - dt);
    const p = 1 - u.strikeT / (u.strikeDur || 0.6);
    strikeF = p < 0.35 ? -0.5 * (p / 0.35) : p < 0.55 ? -0.5 + 1.5 * ((p - 0.35) / 0.2) : 1 - (p - 0.55) / 0.45;
  }
  if (u.hitRecoil > 0) u.hitRecoil = Math.max(0, u.hitRecoil - dt * 5.5);
  const recoil = u.hitRecoil || 0;

  // External rigged 3D monsters (Lv.200-300 Skeletons, Golem, Dragons!)
  if (u.isExtRig && u.rig) {
    u.rig.mixer.update(dt);
    if (mobData.stunned) u.rig.play(['idle', 'hit'], { speed: 0.35 });
    else if (u.strikeT > 0) {
      if (u.strikeStart) { u.rig.play(['attack', 'bite', 'slash', 'spell', 'punch', 'hit'], { once: true, speed: 1.35, fade: 0.08 }); u.strikeStart = false; }
    } else if (isMoving) u.rig.play(['run', 'walk', 'fly', 'flying'], { speed: 1.15 });
    else u.rig.play(['idle', 'fly', 'breath'], { speed: 1.0 });
    u.rig.root.position.z = strikeF * 0.45 - recoil * 0.25;
    u.rig.root.rotation.x = strikeF * 0.14 - recoil * 0.10;
    if (u.hitFlash > 0) {
      u.hitFlash = Math.max(0, u.hitFlash - dt);
      if (!u.flashing) {
        for (const m of u.rig.materials) {
          if (m.emissive) {
            if (m.userData._be === undefined) { m.userData._be = m.emissive.getHex(); m.userData._bei = m.emissiveIntensity ?? 0; }
            m.emissive.setHex(0xff3b1f); m.emissiveIntensity = 1.25;
          }
        }
        u.flashing = true;
      }
    } else if (u.flashing) {
      for (const m of u.rig.materials) {
        if (m.emissive && m.userData._be !== undefined) { m.emissive.setHex(m.userData._be); m.emissiveIntensity = m.userData._bei; }
      }
      u.flashing = false;
    }
    return;
  }

  // Rigged skeletal spider: real Walk / Attack / Idle animations
  if (u.isSpiderRig && u.rig) {
    u.rig.mixer.update(dt);
    if (mobData.stunned) u.rig.play(['idle'], { speed: 0.3 });
    else if (u.strikeT > 0) {
      if (u.strikeStart) { u.rig.play(['attack'], { once: true, speed: 1.45, fade: 0.08 }); u.strikeStart = false; }
    } else if (isMoving) u.rig.play(['walk'], { speed: u.isBoss ? 1.25 : 1.7 });
    else u.rig.play(['idle'], { speed: 1.0 });
    u.rig.root.parent.position.z = -recoil * (u.isBoss ? 0.45 : 0.3);
    u.rig.root.parent.rotation.x = -recoil * 0.1;
    if (u.aura) u.aura.rotation.z += dt * 0.6;
    if (u.hitFlash > 0) {
      u.hitFlash = Math.max(0, u.hitFlash - dt);
      if (!u.flashing) { for (const m of u.rig.materials) if (m.emissive) { m.emissive.setHex(0xff3b1f); m.emissiveIntensity = 1.4; } u.flashing = true; }
    } else if (u.flashing) {
      for (const m of u.rig.materials) if (m.emissive) { m.emissive.setHex(m.userData.baseEmissive); m.emissiveIntensity = m.userData.baseEI; }
      u.flashing = false;
    }
    return;
  }

  if (u.isMixamoMob && u.rig) {
    u.rig.mixer.update(dt);
    if (mobData.stunned) u.rig.play(['breath', 'idle'], { speed: 0.35 });
    else if (u.strikeT > 0) {
      if (u.strikeStart) { u.rig.play(['slash', 'jumpHit', 'attack'], { once: true, speed: 1.35, fade: 0.08 }); u.strikeStart = false; }
    }
    else if (isMoving) u.rig.play(['sprint', 'run', 'walk'], { speed: 0.94 });
    else u.rig.play(['idle', 'breath'], { speed: 0.92 });
    if (u.rig.root) {
      u.rig.root.position.z = strikeF * 0.35 - recoil * 0.22;
      u.rig.root.rotation.x = -recoil * 0.12;
    }
    if (u.isLucifer) {
      const t = performance.now() / 1000 + (u.phase || 0);
      const flap = Math.sin(t * (u.strikeT > 0 ? 10.0 : isMoving ? 5.5 : 2.6));
      if (u.wingL) u.wingL.rotation.y = -0.35 + flap * 0.42;
      if (u.wingR) u.wingR.rotation.y = 0.35 - flap * 0.42;
      if (u.halo) { u.halo.rotation.z += dt * 1.6; u.halo.position.y = 5.65 + Math.sin(t * 3.0) * 0.12; }
      if (u.bossRing) u.bossRing.rotation.z -= dt * 0.55;
    }

    if (u.hitFlash > 0) {
      u.hitFlash = Math.max(0, u.hitFlash - dt);
      if (!u.flashing) { for (const p of u.rig.meshPairs) p.mesh.material = p.flashMat; u.flashing = true; }
    } else if (u.flashing) {
      for (const p of u.rig.meshPairs) p.mesh.material = p.baseMat;
      u.flashing = false;
    }
    return;
  }

  if (u.isCustomBoss && u.body) {
    const t = performance.now() / 1000 + u.phase;
    if (u.isCustomBoss === 'desert_tortoise') {
      const walk = isMoving ? Math.sin(t * 7.5) : 0;
      u.body.position.y = Math.abs(walk) * 0.14;
      if (u.headPivot) u.headPivot.rotation.x = isAttacking ? Math.sin(t * 12) * 0.25 : Math.sin(t * 2.2) * 0.08;
      if (u.legs) {
        u.legs[0].position.y = 0.72 + Math.max(0, walk) * 0.25;
        u.legs[3].position.y = 0.72 + Math.max(0, walk) * 0.25;
        u.legs[1].position.y = 0.72 + Math.max(0, -walk) * 0.25;
        u.legs[2].position.y = 0.72 + Math.max(0, -walk) * 0.25;
      }
    } else if (u.isCustomBoss === 'blue_dragon') {
      const flap = Math.sin(t * (isAttacking ? 8.5 : 4.2));
      u.body.position.y = 0.45 + flap * 0.28;
      if (u.wingL) u.wingL.rotation.z = 0.25 + flap * 0.55;
      if (u.wingR) u.wingR.rotation.z = -0.25 - flap * 0.55;
      if (u.headPivot) u.headPivot.rotation.x = isAttacking ? Math.sin(t * 10) * 0.22 : Math.sin(t * 2.5) * 0.08;
    } else if (u.isCustomBoss === 'spider') {
      const spd = isMoving ? 14.0 : 3.5;
      u.body.position.y = isMoving ? Math.abs(Math.sin(t * spd)) * 0.14 : Math.sin(t * 2.5) * 0.04;
      for (const lg of (u.legs || [])) {
        const ph = t * spd + lg.idx * 1.4 + (lg.side > 0 ? 0 : Math.PI);
        lg.grp.rotation.y = Math.sin(ph) * (isMoving ? 0.36 : 0.08);
        lg.grp.rotation.z = Math.max(0, Math.cos(ph)) * (isMoving ? 0.22 : 0.04) * lg.side;
      }
    } else if (u.isCustomBoss === 'treant' || u.isCustomBoss === 'golem') {
      const swing = Math.sin(t * (isAttacking ? 11.0 : isMoving ? 6.5 : 2.2));
      u.body.position.y = isMoving ? Math.abs(swing) * 0.16 : Math.sin(t * 2.0) * 0.06;
      if (u.armL) u.armL.rotation.x = isAttacking ? -0.9 + swing * 0.85 : swing * 0.35;
      if (u.armR) u.armR.rotation.x = isAttacking ? -0.9 - swing * 0.85 : -swing * 0.35;
      if (u.core) u.core.rotation.y += dt * 1.8;
    }
    // Boss/custom strike overlay + hit recoil
    if (strikeF !== 0 || recoil > 0) {
      u.body.position.z = strikeF * 0.75 - recoil * 0.28;
      u.body.rotation.x = strikeF * 0.22 - recoil * 0.08;
      if (u.headPivot) u.headPivot.rotation.x += strikeF * 0.45;
      if (u.armL) u.armL.rotation.x = -1.3 * Math.max(0, strikeF) + 0.6 * Math.min(0, strikeF);
      if (u.armR) u.armR.rotation.x = -1.3 * Math.max(0, strikeF) + 0.6 * Math.min(0, strikeF);
    } else {
      u.body.position.z *= 0.85;
      u.body.rotation.x *= 0.85;
    }
    return;
  }

  if (u.isPbr && u.actor) {
    const t = performance.now() / 1000 + u.phase;
    const pivot = u.actor.root;
    const uni = u.actor.animUniforms;

    const targetSpd = (!mobData.stunned && isMoving) ? 1.0 : 0.0;
    u.animSpeed = (u.animSpeed || 0) + (targetSpd - (u.animSpeed || 0)) * Math.min(1, dt * 10);
    const freq = u.kind === 'beast' ? 12.0 : 9.2;
    u.gaitPhase = (u.gaitPhase || u.phase) + dt * freq * (0.2 + u.animSpeed * 0.8);
    const targetAtk = (!mobData.stunned && u.strikeT > 0) ? Math.max(0, strikeF) : 0;
    u.atkAmt = (u.atkAmt || 0) + (targetAtk - (u.atkAmt || 0)) * Math.min(1, dt * 14);

    if (uni) {
      uni.uPhase.value = u.gaitPhase;
      uni.uSpeed.value = u.animSpeed;
      uni.uAtk.value = u.atkAmt;
      uni.uTime.value = t;
    }

    if (mobData.stunned) {
      pivot.position.y *= 0.85; pivot.position.z *= 0.85;
      pivot.rotation.z = Math.sin(t * 12) * 0.10; pivot.rotation.x = -0.06;
    } else if (u.strikeT > 0) {
      // Wind-up rears back & up, then snaps forward into a bite/claw/slam
      pivot.position.z = strikeF * 0.55;
      pivot.position.y = Math.max(0, -strikeF) * 0.28 + Math.max(0, strikeF) * 0.05;
      pivot.rotation.x = strikeF * 0.32;
      pivot.rotation.y *= 0.8;
    } else if (u.animSpeed > 0.05) {
      pivot.position.y = Math.abs(Math.sin(u.gaitPhase)) * 0.07 * u.animSpeed;
      pivot.position.z *= 0.85;
      pivot.rotation.x = Math.sin(u.gaitPhase) * 0.08 * u.animSpeed;
      pivot.rotation.z = Math.cos(u.gaitPhase) * 0.04 * u.animSpeed;
      pivot.rotation.y *= 0.85;
    } else {
      pivot.position.y *= 0.85; pivot.position.z *= 0.85;
      pivot.rotation.x *= 0.85; pivot.rotation.z *= 0.85;
      pivot.rotation.y = Math.sin(t * 1.1) * 0.05;
    }

    if (u.hitFlash > 0) {
      u.hitFlash = Math.max(0, u.hitFlash - dt);
      pivot.position.z -= 0.10 * (u.hitFlash / 0.14);
    }
    if (recoil > 0) {
      pivot.position.z -= recoil * 0.22;
      pivot.rotation.x -= recoil * 0.14;
    }
    if (u.hitFlash > 0) {
      if (!u.flashing) { for (const p of u.actor.meshPairs) p.mesh.material = p.flashMat; u.flashing = true; }
    } else if (u.flashing) {
      for (const p of u.actor.meshPairs) p.mesh.material = p.baseMat;
      u.flashing = false;
    }
  }
}

export function buildDropMesh(drop) {
  const g = new THREE.Group();
  const isYang = drop.itemId === 'yang';
  const item = ITEMS[drop.itemId];
  const rarity = isYang ? 'common' : (item ? item.rarity : 'common');
  const col = isYang ? 0xd9a83e : (rarity === 'legendary' ? 0xe89c1e : rarity === 'epic' ? 0xa364d9 : rarity === 'rare' ? 0x4589d6 : 0x8c6239);

  const core = new THREE.Group();
  if (isYang) {
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xe5b94c, emissive: 0x8c6414, emissiveIntensity: 0.22, metalness: 0.88, roughness: 0.22
    });
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.055, 16), coinMat);
    coin.castShadow = true;
    core.add(coin);
    core.position.y = 0.08;
  } else {
    // Ornate Dark-Leather & Brass ARPG Loot Satchel / Lockbox (ZERO plain grey cubes!)
    const bodyMat = new THREE.MeshStandardMaterial({
      color: rarity === 'common' ? 0x5c3d28 : col,
      emissive: col,
      emissiveIntensity: rarity === 'legendary' ? 0.48 : rarity === 'epic' ? 0.34 : 0.14,
      metalness: rarity === 'common' ? 0.28 : 0.65,
      roughness: 0.38
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xd9a84a, metalness: 0.85, roughness: 0.26
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.24), bodyMat);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.34, 10, 1, false, 0, Math.PI), bodyMat);
    lid.rotation.z = Math.PI / 2;
    lid.position.y = 0.09;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.26), trimMat);
    band.position.y = 0.02;
    base.castShadow = true;
    core.add(base, lid, band);
    core.position.y = 0.16;
  }
  g.add(core);

  if (!isYang && (rarity === 'epic' || rarity === 'legendary')) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.30, 0.42, 18),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    g.add(ring);
  }
  g.userData = { core, drop };
  return g;
}

// ============================================================================
// REAL MIXAMO SKELETAL-RIGGED WITCHER 3 TRISS MERIGOLD SORCERESS SHAMAN!
// - Authentic Witcher 3 alternate emerald-teal & gold gown, red hair, face & boots
// - Driven by REAL Motion-Captured Mixamo Sprint/Run/Idle/Cast + Horseback Bones!
// ============================================================================
export function buildShamanCompanion() {
  const root = new THREE.Group();
  const triss = assets.cloneTrissShaman(1.94);
  if (triss) root.add(triss.root);
  root.userData = { triss, castAnim: 0 };
  return root;
}

export function animateShamanCompanion(mesh, state, dt) {
  const u = mesh.userData;
  if (!u || !u.triss) return;

  const tr = u.triss;
  if (u.castAnim > 0) u.castAnim = Math.max(0, u.castAnim - dt);
  tr.mixer.update(dt);

  const nowT = performance.now() * 0.001;
  const galloping = !!state.mounted && !!state.fast;
  const b = tr.bones || {};

  if (!tr.isMixamoRigged) {
    // Temiz orijinal 4K Triss: nefes alma, yururken zarif adim/suzulme, buyude havalanma
    if (u.castAnim > 0.15) {
      tr.root.position.y = 0.22 + Math.sin(nowT * 9.0) * 0.06;
      tr.root.rotation.x = -0.06;
      tr.root.rotation.z = Math.sin(nowT * 6.0) * 0.03;
    } else if (state.moving) {
      const freq = state.fast ? 11.5 : 8.2;
      tr.root.position.y = Math.abs(Math.sin(nowT * freq)) * (state.fast ? 0.12 : 0.07);
      tr.root.rotation.x = state.fast ? 0.12 : 0.06;
      tr.root.rotation.z = Math.sin(nowT * freq * 0.5) * 0.045;
    } else {
      tr.root.position.y = Math.sin(nowT * 2.2) * 0.025;
      tr.root.rotation.x = 0;
      tr.root.rotation.z = Math.sin(nowT * 1.4) * 0.015;
    }
    return;
  }

  if (state.mounted) {
    tr.play(['breath', 'idle'], { speed: 1.0 });
    const gCycle = galloping ? Math.sin(nowT * 12.2) : Math.sin(nowT * 2.4) * 0.25;
    tr.root.rotation.x = galloping ? (0.14 + gCycle * 0.05) : (0.03 + gCycle * 0.015);
    tr.root.rotation.z = galloping ? Math.cos(nowT * 6.1) * 0.035 : 0;
    tr.root.position.y = galloping ? Math.sin(nowT * 12.2) * 0.06 : Math.sin(nowT * 2.4) * 0.015;
    // EXACT SAME real Mixamo horseback sitting bones as Hero (flush on horse's croup, knees bent downward!)
    if (b.lUp && b.rUp) {
      b.lUp.rotation.x += -0.48 + gCycle * 0.03;
      b.lUp.rotation.z += 0.30;
      b.rUp.rotation.x += -0.48 + gCycle * 0.03;
      b.rUp.rotation.z += -0.30;
    }
    if (b.lLeg) { b.lLeg.rotation.x += -0.92; b.lLeg.rotation.z += -0.14; }
    if (b.rLeg) { b.rLeg.rotation.x += -0.92; b.rLeg.rotation.z += 0.14; }
    if (b.spine) b.spine.rotation.x += galloping ? (0.10 + gCycle * 0.04) : 0.02;
    if (b.lArm) b.lArm.rotation.x += -0.36;
    if (b.rArm) b.rArm.rotation.x += -0.36;
  } else {
    tr.root.rotation.x = 0;
    tr.root.rotation.z = 0;
    tr.root.position.y = 0;
    if (u.castAnim > 0.15) {
      tr.play(['cast', 'breath', 'idle'], { speed: 1.25 });
    } else if (state.moving) {
      // Hero ile birebir ayni calisan Run.fbx / walk_anim.fbx (bacaklar yerde, insan gibi kosar!)
      tr.play(state.fast ? ['run', 'sprint', 'walk'] : ['walk', 'run'], { speed: state.fast ? 1.0 : 0.95 });
    } else {
      tr.play(['breath', 'idle'], { speed: 0.95 });
    }
  }
}

// ============================================================================
// HIGH-QUALITY MIXAMO-RIGGED EMPIRE MERCENARY ARMY UNITS (Shinsoo vs Jinno!)
// - 4 distinct high-poly armored/mage models + unique 3D weapons + faction glow
// - Supports tavern sitting pose, base patrolling, marching, & melee/magic combat!
// ============================================================================
export function buildMercenaryMesh(merc) {
  const root = new THREE.Group();
  const isShinsoo = merc.empire === 'shinsoo';
  const factionHex = isShinsoo ? 0xc81e2b : 0x2563eb;
  const specMap = {
    footman:   { rig: 'hero_witcher', h: 2.02, wep: 'wep_longsword' },
    knight:    { rig: 'mob_knight',   h: 2.24, wep: 'wep_claymore'  },
    berserker: { rig: 'hero_witcher', h: 2.22, wep: 'wep_battleaxe' },
    battlemage:{ rig: 'shaman_triss', h: 1.98, wep: 'wep_staff'     },
  };
  const sp = specMap[merc.unitType] || specMap.footman;
  const styleKey = `merc_${merc.empire}_${merc.unitType}`;
  const styleFn = (m) => {
    if (m.color) m.color.lerp(new THREE.Color(factionHex), merc.unitType === 'knight' ? 0.36 : 0.30);
    m.metalness = merc.unitType === 'battlemage' ? 0.24 : 0.56;
    m.roughness = 0.38;
  };
  const rig = assets.cloneMixamoCharacter(sp.rig, sp.h, styleKey, styleFn, sp.wep)
           || assets.cloneMixamoCharacter('hero_witcher', sp.h, styleKey, styleFn, sp.wep);
  let bones = {};
  if (rig) {
    // Only main armor/body casts shadow for crisp performance in large army clashes
    root.add(rig.root);
    rig.play(['idle', 'breath']);
    bones = {
      lUp: rig.findBone(['leftupleg']),
      rUp: rig.findBone(['rightupleg']),
      lLeg: rig.findBone(['leftleg']),
      rLeg: rig.findBone(['rightleg']),
      spine: rig.findBone(['spine1', 'spine']),
    };
  }
  // Subtle faction emblem ring on ground so friendly vs enemy troops are instantly readable in big wars!
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.72, 18),
    new THREE.MeshBasicMaterial({
      color: isShinsoo ? 0xff4b5c : 0x4ea8ff, transparent: true, opacity: 0.55,
      side: THREE.DoubleSide, depthWrite: false
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  root.add(ring);

  root.userData = {
    rig, bones, ring, empire: merc.empire, unitType: merc.unitType,
    hitFlash: 0, flashing: false, hitRadius: 1.75
  };
  return root;
}

export function animateMercenary(mesh, data, dt, moveSpeed = 0) {
  const u = mesh.userData;
  if (!u || !u.rig) return;
  u.rig.mixer.update(dt);

  const sitting = data.state === 'tavern_sit';
  const attacking = data.state === 'attack';
  const moving = data.state === 'march' || data.state === 'chase' || moveSpeed > 0.35;

  if (sitting) {
    u.rig.play(['breath', 'idle'], { speed: 0.85 });
    u.rig.root.position.y = -0.32;
    if (u.bones.lUp && u.bones.rUp) {
      u.bones.lUp.rotation.x += -1.24;
      u.bones.rUp.rotation.x += -1.24;
      // Negative X bends Mixamo knees cleanly DOWNWARD onto the tavern floor (ZERO legs lifted into air!)
      if (u.bones.lLeg) u.bones.lLeg.rotation.x += -1.42;
      if (u.bones.rLeg) u.bones.rLeg.rotation.x += -1.42;
    }
  } else {
    u.rig.root.position.y = 0;
    if (attacking) {
      u.rig.play(u.unitType === 'battlemage' ? ['cast', 'slash'] : ['slash', 'jumpHit'], { speed: 1.45 });
    } else if (moving) {
      u.rig.play(['sprint', 'run', 'walk'], { speed: 0.94 });
      if (u.bones.lUp) u.bones.lUp.rotation.z -= 0.10;
      if (u.bones.rUp) u.bones.rUp.rotation.z += 0.10;
    } else {
      u.rig.play(['idle', 'breath'], { speed: 0.95 });
    }
  }

  if (u.hitFlash > 0) {
    u.hitFlash = Math.max(0, u.hitFlash - dt);
    if (!u.flashing) { for (const p of u.rig.meshPairs) p.mesh.material = p.flashMat; u.flashing = true; }
  } else if (u.flashing) {
    for (const p of u.rig.meshPairs) p.mesh.material = p.baseMat;
    u.flashing = false;
  }
}
