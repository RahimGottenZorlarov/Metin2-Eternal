// ============================================================================
// Witcher-Style Dark Fantasy Hero, Decollete Medea Healer Shaman, 7 Unique
// PBR Weapons, Mixamo-Rigged Armored Mobs & Full Photorealistic PBR World!
// ============================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const PLACEHOLDER_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';
const ABS_PATH_RE = /(^|\/)[A-Za-z]:[\\/]|^\\\\/;

const GLB_MANIFEST = {
  // 7 UNIQUE HIGH-DETAIL REALISTIC PBR WEAPONS (Each sword has its own 3D design!)
  wep_longsword: '/models/weapons/wep_longsword.glb',
  wep_claymore:  '/models/weapons/wep_claymore.glb',
  wep_scimitar:  '/models/weapons/wep_scimitar.glb',
  wep_battleaxe: '/models/weapons/wep_battleaxe.glb',
  wep_dagger:    '/models/weapons/wep_dagger.glb',
  wep_rapier:    '/models/weapons/wep_rapier.glb',
  wep_staff:     '/models/weapons/wep_staff.glb',
  wep_kdp:       '/models/weapons/wep_kdp.glb',
  wep_muharebe:  '/models/weapons/wep_muharebe.glb',
  wep_superisi:  '/models/weapons/wep_superisi.glb',
  wep_partizan:  '/models/weapons/wep_partizan.glb',
  wep_kanli:     '/models/weapons/wep_kanli.glb',
  wep_runik:     '/models/weapons/wep_runik.glb',
  wep_titan_axe: '/models/weapons/wep_titan_axe.glb',
  wep_eternal:   '/models/weapons/wep_eternal.glb',

  // Realistic High-Detail PBR Village NPCs
  npc_blacksmith: '/models/pbr/npc_blacksmith.glb',
  npc_merchant:   '/models/pbr/npc_merchant.glb',
  npc_biologist:  '/models/pbr/npc_biologist.glb',
  npc_old_lady:   '/models/pbr/npc_old_lady.glb',

  // REAL MIXAMO-RIGGED Animated Orc Mobs & Warhorse Mounts
  orc_rig:       '/models/rigged/goblin_orc.glb',
  horse:         '/models/horse.glb',
  horse_white:   '/models/horse_white.glb',
  spider_rig:    '/models/spider.glb',

  // Realistic High-Detail PBR Beasts & End-Game Bosses (7 Biomes!)
  mob_dog:         '/models/pbr/mob_dog.glb',
  mob_wolf:        '/models/pbr/mob_wolf.glb',
  mob_boar:        '/models/pbr/mob_boar.glb',
  mob_tiger:       '/models/pbr/mob_tiger.glb',
  mob_white_tiger: '/models/pbr/mob_white_tiger.glb',
  mob_bear:        '/models/pbr/mob_bear.glb',
  mob_lykos:       '/models/pbr/mob_lykos.glb',
  mob_flame_king:  '/models/pbr/mob_flame_king.glb',
  mob_white_wolf:  '/models/pbr/mob_white_wolf.glb',
  mob_polar_bear:  '/models/pbr/mob_polar_bear.glb',
  mob_frost_fox:   '/models/pbr/mob_frost_fox.glb',
  mob_azrail:      '/models/pbr/mob_azrail.glb',
  mob_savage:      '/models/pbr/mob_savage.glb',
  mob_dark_knight: '/models/pbr/mob_dark_knight.glb',
  mob_orc:         '/models/pbr/mob_orc.glb',
  mob_orc_mage:    '/models/pbr/mob_orc_mage.glb',
  mob_orc_chief:   '/models/pbr/mob_orc_chief.glb',
  mob_ext_dragon:    '/models/pbr/ext_dragon.glb',
  mob_ext_skel_war:  '/models/pbr/ext_skel_war.glb',
  mob_ext_skel_mage: '/models/pbr/ext_skel_mage.glb',
  mob_ext_skel_rog:  '/models/pbr/ext_skel_rog.glb',
  mob_ext_golem:     '/models/pbr/ext_golem.glb',

  // 100% REALISTIC PBR VILLAGE BUILDINGS, WELL, CAMPFIRE, CART, GATES & LANDMARKS!
  pbr_well:        '/models/env/pbr_well.glb',
  pbr_campfire:    '/models/env/pbr_campfire.glb',
  pbr_cart:        '/models/env/pbr_cart.glb',
  pbr_house1:      '/models/env/pbr_house1.glb',
  pbr_house2:      '/models/env/pbr_house2.glb',
  pbr_house3:      '/models/env/pbr_house3.glb',
  pbr_inn:         '/models/env/pbr_inn.glb',
  pbr_gatehouse:   '/models/env/pbr_gatehouse.glb',
  pbr_anvil:       '/models/env/pbr_anvil.glb',
  pbr_banner:      '/models/env/pbr_banner.glb',
  pbr_fence:       '/models/env/pbr_fence.glb',
  pbr_pine:        '/models/env/pbr_pine.glb',
  pbr_oak:         '/models/env/pbr_oak.glb',
  pbr_red_maple:   '/models/env/pbr_red_maple.glb',
  pbr_fir:         '/models/env/pbr_fir.glb',
  pbr_dead_tree:   '/models/env/pbr_dead_tree.glb',
  pbr_snow_spruce: '/models/env/pbr_snow_spruce.glb',
  pbr_boulder:     '/models/env/pbr_boulder.glb',
  pbr_dark_rock:   '/models/env/pbr_dark_rock.glb',
  pbr_torii:       '/models/env/pbr_torii.glb',
  pbr_pagoda:      '/models/env/pbr_pagoda.glb',
  pbr_lantern:     '/models/env/pbr_lantern.glb',
  pbr_tower:       '/models/env/pbr_tower.glb',
  pbr_dark_castle: '/models/env/pbr_dark_castle.glb',
  pbr_mountain:    '/models/env/pbr_mountain.glb',
  market1:         '/models/market1.glb',
  market2:         '/models/market2.glb',
};

const HERO_ANIM_FILES = {
  idle:    '/models/rigged/sword_idle.fbx',      // Authentic Witcher 2-hand / sword stance!
  breath:  '/models/rigged/breathing_idle.fbx',  // Clean natural relaxed unarmed stance for Shaman!
  cast:    '/models/rigged/casting_spell.fbx',   // Real Mixamo Healing Spell Cast animation!
  walk:    '/models/rigged/walk_anim.fbx',
  run:     '/models/hero/Run.fbx',
  sprint:  '/models/hero/Run.fbx',
  slash:   '/models/hero/Slash.fbx',
  jumpHit: '/models/hero/JumpHit.fbx',
  jump:    '/models/hero/Jump.fbx',
  f_idle:  '/models/rigged/female_idle.fbx',
  f_walk:  '/models/rigged/female_walk.fbx',
  f_run:   '/models/rigged/female_run.fbx',
};

function normName(s) {
  return String(s || '').toLowerCase().replace(/^mixamorig:?/, '').replace(/[^a-z0-9]/g, '');
}

function smoothMeshNormals(geo) {
  const pos = geo?.attributes?.position;
  if (!pos || pos.count > 40000) return;
  geo.computeVertexNormals();
  const norm = geo.attributes.normal;
  if (!norm) return;
  const map = new Map();
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 2000)},${Math.round(pos.getY(i) * 2000)},${Math.round(pos.getZ(i) * 2000)}`;
    let acc = map.get(k);
    if (!acc) { acc = [0, 0, 0, []]; map.set(k, acc); }
    acc[0] += norm.getX(i); acc[1] += norm.getY(i); acc[2] += norm.getZ(i); acc[3].push(i);
  }
  for (const [nx, ny, nz, idxs] of map.values()) {
    const l = Math.hypot(nx, ny, nz) || 1;
    const x = nx / l, y = ny / l, z = nz / l;
    for (const i of idxs) norm.setXYZ(i, x, y, z);
  }
  norm.needsUpdate = true;
}

// Convert FBX MeshPhongMaterial -> crisp PBR MeshStandardMaterial with proper sRGB maps!
function convertFbxToPbr(rootObj, opts = {}) {
  rootObj.traverse((n) => {
    if (!n.isMesh && !n.isSkinnedMesh) return;
    const low = (n.name || '').toLowerCase();
    if (opts.hideRe && opts.hideRe.test(low)) { n.visible = false; return; }
    n.castShadow = true;
    n.receiveShadow = true;
    n.frustumCulled = false;
    const fix = (m) => {
      if (!m) return m;
      const mn = (m.name || '').toLowerCase();
      if (m.map) { m.map.colorSpace = THREE.SRGBColorSpace; m.map.anisotropy = 4; m.map.needsUpdate = true; }
      const isLash = mn.includes('eyelash') || low.includes('eyelash');
      const isSkin = mn.includes('body') || mn.includes('skin') || mn.includes('face');
      const col = new THREE.Color(0xffffff);
      if (opts.tintHex && !isSkin) col.lerp(new THREE.Color(opts.tintHex), opts.tintMix ?? 0.3);
      return new THREE.MeshStandardMaterial({
        name: m.name || '',
        map: m.map || null,
        normalMap: m.normalMap || null,
        normalScale: new THREE.Vector2(0.85, 0.85),
        color: col,
        roughness: isSkin ? 0.58 : (opts.rough ?? 0.46),
        metalness: isSkin ? 0.04 : (opts.metal ?? 0.28),
        transparent: isLash,
        alphaTest: isLash ? 0.35 : 0,
        side: opts.isTrissShaman ? THREE.DoubleSide : THREE.FrontSide,
      });
    };
    n.material = Array.isArray(n.material) ? n.material.map(fix) : fix(n.material);
  });
}

function retargetMixamoClipsToSkeleton(targetRoot, rawAnimMap) {
  const boneMap = new Map();
  targetRoot.traverse((o) => {
    if (o.isBone && o.name) {
      boneMap.set(o.name, o);
      boneMap.set(normName(o.name), o);
    }
  });
  const hipsBone = boneMap.get('hips');
  const outClips = new Map();

  for (const [clipKey, srcClip] of rawAnimMap.entries()) {
    if (!srcClip) continue;
    const ratios = [];
    for (const tr of srcClip.tracks) {
      if (!tr.name.endsWith('.position') || tr.values.length < 3) continue;
      const parsed = THREE.PropertyBinding.parseTrackName(tr.name);
      const b = boneMap.get(parsed.nodeName) || boneMap.get(normName(parsed.nodeName));
      if (!b || b === hipsBone) continue;
      const cl = Math.hypot(tr.values[0], tr.values[1], tr.values[2]);
      const bl = b.position.length();
      if (cl > 1e-5 && bl > 1e-5) ratios.push(bl / cl);
    }
    ratios.sort((a, b) => a - b);
    let unitScale = ratios.length ? ratios[Math.floor(ratios.length / 2)] : 1;
    if (unitScale > 0.5 && unitScale < 2.0) unitScale = 1;

    const newTracks = [];
    for (const origTrack of srcClip.tracks) {
      const parsed = THREE.PropertyBinding.parseTrackName(origTrack.name);
      const targetBone = boneMap.get(parsed.nodeName) || boneMap.get(normName(parsed.nodeName));
      if (!targetBone) continue;
      const isPos = origTrack.name.endsWith('.position');
      if (isPos && targetBone !== hipsBone) continue;
      if (origTrack.name.endsWith('.scale')) continue;

      const tr = origTrack.clone();
      tr.name = `${targetBone.name}.${parsed.propertyName}`;
      if (isPos && targetBone === hipsBone) {
        const vals = tr.values;
        for (let i = 0; i < vals.length; i++) vals[i] *= unitScale;
        const bx = hipsBone.position.x;
        const bz = hipsBone.position.z;
        for (let i = 0; i < vals.length; i += 3) {
          vals[i] = bx;
          vals[i + 2] = bz;
        }
      }
      newTracks.push(tr);
    }
    if (newTracks.length) outClips.set(clipKey, new THREE.AnimationClip(clipKey, srcClip.duration, newTracks));
  }
  return outClips;
}

class AssetManager {
  constructor() {
    this.manager = new THREE.LoadingManager();
    this.manager.setURLModifier((url) =>
      (ABS_PATH_RE.test(url) || url.includes('/models/hero/Image_')) ? PLACEHOLDER_PNG : url
    );
    this.gltfLoader = new GLTFLoader(this.manager);
    this.fbxLoader = new FBXLoader(this.manager);

    this.cache = new Map();
    this.mixamoRigs = new Map();
    this.rawAnimMap = new Map();
    this.trissModel = null;
    this.loaded = false;
  }

  async preloadAll(onProgress) {
    const glbEntries = Object.entries(GLB_MANIFEST);
    const animEntries = Object.entries(HERO_ANIM_FILES);
    const fbxChars = [
      ['hero_witcher',   '/models/rigged/hero_witcher.fbx',   { tintHex: null, metal: 0.56, rough: 0.34 }],
      ['mob_guard',      '/models/rigged/mob_guard.fbx',      { tintHex: 0x7c5844, tintMix: 0.18, metal: 0.44, rough: 0.48 }],
      ['mob_knight',     '/models/rigged/mob_knight.fbx',     { tintHex: 0x2a2042, tintMix: 0.32, metal: 0.72, rough: 0.32 }],
      ['merc_berserker', '/models/rigged/enemy_warrior.fbx',  { tintHex: 0x5c3622, tintMix: 0.24, metal: 0.60, rough: 0.40 }],
      ['shaman_triss',   '/models/rigged/shaman_maria.fbx',   { tintHex: null, metal: 0.25, rough: 0.45 }],
      ['boss_lucifer',   '/models/rigged/shaman_vampire.fbx', { tintHex: null, metal: 0.48, rough: 0.34 }],
    ];
    const total = glbEntries.length + animEntries.length + fbxChars.length + 1;
    let done = 0;
    const step = () => { done++; if (onProgress) onProgress(done, total); };

    // 1. Load GLBs in parallel
    const glbPromise = Promise.all(glbEntries.map(async ([key, url]) => {
      try {
        const gltf = await this.gltfLoader.loadAsync(url);
        gltf.scene.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const size = new THREE.Vector3(); box.getSize(size);
        const smoothKeys = new Set(['horse', 'horse_white']);
        const isPbrChar = key.startsWith('mob_') || key.startsWith('npc_');
        const isWep = key.startsWith('wep_');
        const sharedFlashMats = new Map();

        gltf.scene.traverse((o) => {
          if (o.isMesh || o.isSkinnedMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            if (isPbrChar || key === 'orc_rig' || smoothKeys.has(key)) o.frustumCulled = false;
            if (smoothKeys.has(key) && o.geometry) smoothMeshNormals(o.geometry);
            if (o.material) {
              o.material.flatShading = false;
              if ((key.startsWith('pbr_') || isWep || isPbrChar) && o.material.map) {
                o.material.map.anisotropy = 12;
              }
              if (key.startsWith('pbr_') && o.material.roughness !== undefined) {
                o.material.roughness = Math.max(0.55, o.material.roughness);
              }
              if (key === 'market1' || key === 'market2') {
                if (o.material.color) o.material.color.multiplyScalar(0.74);
              }
              if (isWep) {
                if (o.material.metalness !== undefined) o.material.metalness = Math.max(0.65, o.material.metalness);
                if (o.material.roughness !== undefined) o.material.roughness = Math.min(0.32, o.material.roughness);
              }
              if (isPbrChar) {
                if (o.material.roughness !== undefined) o.material.roughness = Math.max(0.38, o.material.roughness);
                if (key.startsWith('mob_') && !sharedFlashMats.has(o.material)) {
                  const fm = o.material.clone();
                  if (fm.emissive) { fm.emissive.setHex(0xff3b1f); fm.emissiveIntensity = 1.05; }
                  sharedFlashMats.set(o.material, fm);
                }
              }
              o.material.needsUpdate = true;
            }
          }
        });
        this.cache.set(key, {
          gltf, baseHeight: Math.max(0.0001, size.y), baseMinY: box.min.y,
          baseSize: size.clone(), sharedFlashMats
        });
      } catch (e) {
        console.warn('[Assets] GLB fail:', key, e);
      } finally { step(); }
    }));

    // 2. Load Mixamo FBX Animations & 4 Native Mixamo Character Rigs in parallel!
    const fbxPromise = (async () => {
      const [animFbxs, charFbxs] = await Promise.all([
        Promise.all(animEntries.map(([, u]) => this.fbxLoader.loadAsync(u).then(r => { step(); return r; }).catch((e) => { console.warn('[Assets] Anim FBX fail:', u, e); step(); return null; }))),
        Promise.all(fbxChars.map(([, u]) => this.fbxLoader.loadAsync(u).then(r => { step(); return r; }).catch((e) => { console.warn('[Assets] Char FBX fail:', u, e); step(); return null; }))),
      ]);

      animEntries.forEach(([clipKey], idx) => {
        const clip = animFbxs[idx]?.animations?.[0];
        if (clip) this.rawAnimMap.set(clipKey, clip);
      });

      fbxChars.forEach(([rigId, , opts], idx) => {
        const obj = charFbxs[idx];
        if (!obj) return;
        convertFbxToPbr(obj, opts);
        obj.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(obj);
        const size = new THREE.Vector3(); box.getSize(size);
        if (!isFinite(size.y) || size.y < 0.05) {
          console.warn('[Assets] Skipping degenerate FBX rig:', rigId, size);
          return;
        }
        const clips = retargetMixamoClipsToSkeleton(obj, this.rawAnimMap);
        this.mixamoRigs.set(rigId, {
          model: obj, baseHeight: Math.max(0.01, size.y), baseMinY: box.min.y,
          clips, paletteCache: new Map()
        });
      });
    })();

    // 2b. Load User-Supplied 4K Original Witcher 3 Triss Merigold FBX + Textures!
    const trissPromise = (async () => {
      try {
        const texLoader = new THREE.TextureLoader();
        const base = '/models/rigged/triss_model/';
        const loadTex = (fn) => new Promise((res) => {
          texLoader.load(base + fn, (t) => {
            t.colorSpace = THREE.SRGBColorSpace;
            t.anisotropy = 12;
            res(t);
          }, undefined, () => res(null));
        });
        const [fbx, tDress, tBody, tSkirt, tNeck, tFace, tEyes, tMouth, tHair, tHairAlpha] = await Promise.all([
          this.fbxLoader.loadAsync(base + 'triss.fbx'),
          loadTex('dress_d.jpg'),
          loadTex('body.jpg'),
          loadTex('skirt.jpg'),
          loadTex('necklace.jpg'),
          loadTex('triss_face_color.jpg'),
          loadTex('eyes.jpg'),
          loadTex('mouth.jpg'),
          loadTex('hair.jpg'),
          loadTex('triss_hair2.jpg'),
        ]);
        const matMap = {
          Material_46: { map: tDress, rough: 0.52, metal: 0.22 },
          Material_47: { map: tBody,  rough: 0.60, metal: 0.03 },
          Material_48: { map: tSkirt, rough: 0.65, metal: 0.05 },
          Material_49: { map: tNeck,  rough: 0.35, metal: 0.68 },
          Material_50: { map: tDress, rough: 0.38, metal: 0.55 },
          Material_51: { map: tFace,  rough: 0.58, metal: 0.03 },
          Material_52: { map: tEyes,  rough: 0.18, metal: 0.10 },
          Material_53: { hide: true }, // solid black eyelash card without alpha PNG
          Material_54: { map: tMouth, rough: 0.45, metal: 0.05 },
          Material_55: { map: tHair,  rough: 0.44, metal: 0.12 },
          Material_56: { map: tHair,  alphaMap: tHairAlpha, alphaTest: 0.14, rough: 0.44, metal: 0.12 },
          Material_57: { hide: true }, // duplicate hair card layer
          Material_58: { hide: true }, // default [-1,1] Blender cube
        };
        const fixOne = (m) => {
          const spec = matMap[m?.name];
          if (!spec || spec.hide) return null;
          return new THREE.MeshStandardMaterial({
            name: m.name,
            map: spec.map || null,
            alphaMap: spec.alphaMap || null,
            alphaTest: spec.alphaTest || 0,
            color: 0xffffff,
            roughness: spec.rough ?? 0.55,
            metalness: spec.metal ?? 0.10,
            side: THREE.DoubleSide,
          });
        };
        fbx.traverse((o) => {
          if (!o.isMesh) return;
          const mName = Array.isArray(o.material) ? o.material[0]?.name : o.material?.name;
          // Only major body/dress meshes cast shadows -> huge FPS savings on 100K-tri Witcher 3 mesh!
          o.castShadow = (mName === 'Material_46' || mName === 'Material_47');
          o.receiveShadow = true;
          o.frustumCulled = false;
          if (Array.isArray(o.material)) {
            const mapped = o.material.map(fixOne);
            if (mapped.every(x => !x)) { o.visible = false; return; }
            o.material = mapped.map(x => x || new THREE.MeshStandardMaterial({ visible: false }));
          } else {
            const nm = fixOne(o.material);
            if (!nm) { o.visible = false; return; }
            o.material = nm;
          }
        });
        fbx.updateMatrixWorld(true);
        const box = new THREE.Box3();
        fbx.traverse((o) => { if (o.isMesh && o.visible) box.expandByObject(o); });
        const size = new THREE.Vector3(); box.getSize(size);
        const center = new THREE.Vector3(); box.getCenter(center);
        this.trissModel = {
          model: fbx,
          baseHeight: Math.max(0.01, size.y),
          baseMinY: box.min.y,
          baseCenterX: center.x,
          baseCenterZ: center.z,
          baseSize: size.clone(),
        };
      } catch (e) {
        console.warn('[Assets] Witcher 3 Triss FBX fail:', e);
      } finally { step(); }
    })();

    await Promise.all([glbPromise, fbxPromise, trissPromise]);

    // 3. Register Mixamo-Rigged GLB Orcs
    const orcEntry = this.cache.get('orc_rig');
    if (orcEntry) {
      const root = orcEntry.gltf.scene;
      const clips = retargetMixamoClipsToSkeleton(root, this.rawAnimMap);
      this.mixamoRigs.set('orc_mob', {
        model: root, baseHeight: orcEntry.baseHeight, baseMinY: orcEntry.baseMinY,
        clips, paletteCache: new Map()
      });
    }

    this.loaded = true;
  }

  has(key) { return this.cache.has(key); }

  cloneStatic(key, targetHeight = 4.0) {
    const entry = this.cache.get(key);
    if (!entry) return new THREE.Group();
    const wrapper = new THREE.Group();
    const clone = entry.gltf.scene.clone(true);
    const scale = targetHeight / entry.baseHeight;
    clone.scale.multiplyScalar(scale);
    clone.position.y = -entry.baseMinY * scale;
    wrapper.add(clone);
    return wrapper;
  }

  clonePbrActor(key, targetHeight = 2.0, rotYOffset = 0, gaitKind = 'beast', opts = null) {
    const entry = this.cache.get(key);
    if (!entry) return null;
    const pivot = new THREE.Group();
    const clone = entry.gltf.scene.clone(true);
    const scale = targetHeight / entry.baseHeight;
    clone.scale.multiplyScalar(scale);
    clone.position.y = -entry.baseMinY * scale;
    if (rotYOffset) clone.rotation.y = rotYOffset;

    // Optional snowy-white Bengal fur conversion (keeps black stripes & UV detail on straight +Z mob_tiger!)
    if (opts?.whiteTiger) {
      if (!this._whiteTigerMapCache) {
        let srcMap = null;
        clone.traverse((o) => { if (!srcMap && o.isMesh && o.material?.map?.image) srcMap = o.material.map; });
        if (srcMap && srcMap.image) {
          const img = srcMap.image;
          const cw = Math.min(1024, img.width || 512), ch = Math.min(1024, img.height || 512);
          const c = document.createElement('canvas'); c.width = cw; c.height = ch;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, cw, ch);
          const id = ctx.getImageData(0, 0, cw, ch);
          const d = id.data;
          for (let i = 0; i < d.length; i += 4) {
            const lum = 0.30 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
            // Dark stripes stay crisp dark charcoal; warm orange fur turns icy snow-white!
            const v = lum < 68 ? lum * 0.78 : Math.min(248, 128 + (lum - 68) * 1.12);
            d[i] = v * 0.96; d[i + 1] = v * 0.98; d[i + 2] = Math.min(255, v * 1.04);
          }
          ctx.putImageData(id, 0, 0);
          const wt = new THREE.CanvasTexture(c);
          wt.colorSpace = THREE.SRGBColorSpace;
          wt.flipY = srcMap.flipY;
          wt.anisotropy = 8;
          this._whiteTigerMapCache = wt;
        }
      }
      if (this._whiteTigerMapCache) {
        clone.traverse((o) => {
          if (o.isMesh && o.material && !Array.isArray(o.material)) {
            o.material = o.material.clone();
            o.material.map = this._whiteTigerMapCache;
            if (o.material.color) o.material.color.setHex(0xffffff);
            o.material.needsUpdate = true;
          }
        });
      }
    }

    const animUniforms = {
      uPhase: { value: 0 },
      uSpeed: { value: 0 },
      uAtk:   { value: 0 },
      uTime:  { value: 0 },
      uBiped: { value: gaitKind === 'biped' ? 1.0 : 0.0 },
    };

    const patchGaitMat = (mat, gBox) => {
      const m = mat.clone();
      const mn = gBox.min, mx = gBox.max;
      const uMinY  = { value: mn.y };
      const uH     = { value: Math.max(0.05, mx.y - mn.y) };
      const uMidX  = { value: (mn.x + mx.x) * 0.5 };
      const uHalfX = { value: Math.max(0.05, (mx.x - mn.x) * 0.5) };
      const uMidZ  = { value: (mn.z + mx.z) * 0.5 };
      const uHalfZ = { value: Math.max(0.05, (mx.z - mn.z) * 0.5) };
      m.customProgramCacheKey = () => 'pbr_mob_gait_v1';
      m.onBeforeCompile = (shader) => {
        shader.uniforms.uPhase = animUniforms.uPhase;
        shader.uniforms.uSpeed = animUniforms.uSpeed;
        shader.uniforms.uAtk   = animUniforms.uAtk;
        shader.uniforms.uTime  = animUniforms.uTime;
        shader.uniforms.uBiped = animUniforms.uBiped;
        shader.uniforms.uMinY  = uMinY;
        shader.uniforms.uH     = uH;
        shader.uniforms.uMidX  = uMidX;
        shader.uniforms.uHalfX = uHalfX;
        shader.uniforms.uMidZ  = uMidZ;
        shader.uniforms.uHalfZ = uHalfZ;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', `#include <common>
            uniform float uPhase, uSpeed, uAtk, uTime, uBiped;
            uniform float uMinY, uH, uMidX, uHalfX, uMidZ, uHalfZ;`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            float hNorm = clamp((transformed.y - uMinY) / uH, 0.0, 1.0);
            float xRel = (transformed.x - uMidX) / uHalfX;
            float zRel = (transformed.z - uMidZ) / uHalfZ;
            if (uBiped < 0.5) {
              float legMask = smoothstep(0.56, 0.06, hNorm);
              float isFront = smoothstep(-0.08, 0.22, zRel);
              float isRight = smoothstep(-0.08, 0.08, xRel);
              float legPhase = uPhase + isFront * 2.55 + isRight * 0.65;
              float swingZ = sin(legPhase) * (0.36 * uHalfZ) * legMask * uSpeed;
              float liftY  = max(0.0, cos(legPhase)) * (0.22 * uH) * legMask * uSpeed;
              float spineFlex = sin(uPhase + zRel * 1.4) * (0.055 * uH) * (1.0 - legMask) * uSpeed;
              float breath = sin(uTime * 2.4) * (0.015 * uH) * smoothstep(0.35, 0.75, hNorm);
              float pounce = uAtk * smoothstep(-0.2, 0.9, zRel) * (0.22 * uHalfZ);
              transformed.z += swingZ + pounce;
              transformed.y += liftY + spineFlex + breath + uAtk * isFront * (0.14 * uH);
            } else {
              float legMask = smoothstep(0.48, 0.04, hNorm);
              float sideSign = (xRel >= 0.0) ? 1.0 : -1.0;
              float legPhase = uPhase + (sideSign > 0.0 ? 0.0 : 3.14159);
              float swingZ = sin(legPhase) * (0.34 * uH) * legMask * uSpeed;
              float liftY  = max(0.0, cos(legPhase)) * (0.13 * uH) * legMask * uSpeed;
              float armMask = smoothstep(0.46, 0.72, hNorm) * smoothstep(0.28, 0.72, abs(xRel));
              float armZ = -sin(legPhase) * (0.24 * uH) * armMask * uSpeed;
              float atkSwing = uAtk * armMask * (0.35 * uH);
              float bobY = abs(sin(uPhase)) * (0.035 * uH) * (1.0 - legMask) * uSpeed;
              transformed.z += swingZ + armZ + atkSwing;
              transformed.y += liftY + bobY + sin(uTime * 2.2) * (0.012 * uH) * hNorm;
            }`);
      };
      return m;
    };

    const isMob = key.startsWith('mob_');
    const meshPairs = [];
    clone.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
        if (isMob && o.geometry && o.material && !Array.isArray(o.material)) {
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          const gBox = o.geometry.boundingBox;
          const baseMat = patchGaitMat(o.material, gBox);
          const flashMat = patchGaitMat(o.material, gBox);
          if (flashMat.emissive) { flashMat.emissive.setHex(0xff3b1f); flashMat.emissiveIntensity = 1.05; }
          o.material = baseMat;
          meshPairs.push({ mesh: o, baseMat, flashMat });
        } else {
          const baseMat = o.material;
          const flashMat = entry.sharedFlashMats?.get(baseMat) || baseMat;
          meshPairs.push({ mesh: o, baseMat, flashMat });
        }
      }
    });
    pivot.add(clone);
    return { root: pivot, model: clone, meshPairs, animUniforms };
  }

  // REAL MIXAMO-RIGGED TRISS SHAMAN (Zero distortion + real female_run / female_walk / female_idle / casting_spell!)
  cloneTrissShaman(targetHeight = 1.94) {
    const rig = this.cloneMixamoCharacter('shaman_triss', targetHeight, 'triss_shaman');
    if (rig) {
      rig.play(['breath', 'idle']);
      return { root: rig.root, mixer: rig.mixer, play: rig.play, bones: rig.bones || {}, isMixamoRigged: true };
    }
    const reg = this.trissModel;
    if (!reg) return null;
    const pivot = new THREE.Group();
    const srcClone = reg.model.clone(true);
    const tScale = targetHeight / reg.baseHeight;
    srcClone.scale.multiplyScalar(tScale);
    srcClone.position.set(-(reg.baseCenterX || 0) * tScale, -reg.baseMinY * tScale, -(reg.baseCenterZ || 0) * tScale);
    pivot.add(srcClone);
    return { root: pivot, mixer: { update() {} }, play: () => {}, bones: {}, isMixamoRigged: false };
  }

  _legacyUnusedTrissRig() {
    const reg = this.trissModel;
    const rigReg = this.mixamoRigs.get('hero_witcher') || this.mixamoRigs.get('mob_guard');
    if (!reg || !rigReg) return null;

    const pivot = new THREE.Group();

    // 1. Clone real Mixamo skeleton (strip template meshes, keep pure bone hierarchy + clips)
    const skelRoot = SkeletonUtils.clone(rigReg.model);
    const toRemove = [];
    skelRoot.traverse((o) => { if (o.isMesh) toRemove.push(o); });
    for (const m of toRemove) m.parent?.remove(m);

    const skelScale = targetHeight / rigReg.baseHeight;
    skelRoot.scale.multiplyScalar(skelScale);
    skelRoot.position.y = -rigReg.baseMinY * skelScale;
    pivot.add(skelRoot);
    pivot.updateMatrixWorld(true);

    const bones = [];
    const boneIdxByNorm = new Map();
    const bonePos = [];
    skelRoot.traverse((o) => {
      if (o.isBone) {
        const idx = bones.length;
        bones.push(o);
        const nm = normName(o.name);
        if (!boneIdxByNorm.has(nm)) boneIdxByNorm.set(nm, idx);
        bonePos.push(new THREE.Vector3().setFromMatrixPosition(o.matrixWorld));
      }
    });
    const skeleton = new THREE.Skeleton(bones);
    skeleton.calculateInverses();

    const getB = (names) => {
      for (const n of names) {
        if (boneIdxByNorm.has(n)) return boneIdxByNorm.get(n);
      }
      for (const [k, v] of boneIdxByNorm.entries()) {
        if (names.some(n => k.includes(n))) return v;
      }
      return 0;
    };

    const B = {
      hips:   getB(['hips']),
      spine:  getB(['spine']),
      spine1: getB(['spine1']),
      spine2: getB(['spine2']),
      neck:   getB(['neck']),
      head:   getB(['head']),
      lSh:    getB(['leftshoulder']),
      lArm:   getB(['leftarm']),
      lFore:  getB(['leftforearm']),
      lHand:  getB(['lefthand']),
      rSh:    getB(['rightshoulder']),
      rArm:   getB(['rightarm']),
      rFore:  getB(['rightforearm']),
      rHand:  getB(['righthand']),
      lUp:    getB(['leftupleg']),
      lLeg:   getB(['leftleg']),
      lFoot:  getB(['leftfoot']),
      lToe:   getB(['lefttoebase']),
      rUp:    getB(['rightupleg']),
      rLeg:   getB(['rightleg']),
      rFoot:  getB(['rightfoot']),
      rToe:   getB(['righttoebase']),
    };

    // Detect which X sign corresponds to LeftArm (+X in standard Mixamo facing +Z)
    const leftSign = bonePos[B.lArm].x >= 0 ? 1 : -1;
    const pLArm = bonePos[B.lArm], pRArm = bonePos[B.rArm];
    const pHips = bonePos[B.hips], pNeck = bonePos[B.neck], pHead = bonePos[B.head];
    const shY = (pLArm.y + pRArm.y) * 0.5;
    const shAbsX = Math.max(0.13, (Math.abs(pLArm.x) + Math.abs(pRArm.x)) * 0.5);

    // 2. Prepare normalized copy of Triss FBX in pivot-local meter space (0..1.94m, centered X/Z)
    const srcClone = reg.model.clone(true);
    const tScale = targetHeight / reg.baseHeight;
    srcClone.scale.multiplyScalar(tScale);
    srcClone.position.set(
      -(reg.baseCenterX || 0) * tScale,
      -reg.baseMinY * tScale,
      -(reg.baseCenterZ || 0) * tScale
    );
    srcClone.updateMatrixWorld(true);

    // Measure Triss's exact A-pose arm downward slope on left & right sides so T-pose alignment is millimeter-exact!
    const vTmp = new THREE.Vector3();
    let sumDxL = 0, sumDyL = 0, cntL = 0;
    let sumDxR = 0, sumDyR = 0, cntR = 0;
    srcClone.traverse((o) => {
      if (!o.isMesh || !o.visible || !o.geometry) return;
      const pos = o.geometry.attributes.position;
      if (!pos) return;
      for (let i = 0; i < pos.count; i += 3) {
        vTmp.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        if (vTmp.y > shY - 0.62 && vTmp.y < shY + 0.12) {
          if (vTmp.x * leftSign > shAbsX + 0.12) {
            sumDxL += Math.abs(vTmp.x - pLArm.x);
            sumDyL += (vTmp.y - pLArm.y);
            cntL++;
          } else if (vTmp.x * leftSign < -(shAbsX + 0.12)) {
            sumDxR += Math.abs(vTmp.x - pRArm.x);
            sumDyR += (vTmp.y - pRArm.y);
            cntR++;
          }
        }
      }
    });
    const liftAngL = cntL > 10 ? Math.max(0.2, Math.min(1.15, -Math.atan2(sumDyL / cntL, Math.max(0.05, sumDxL / cntL)))) : 0.78;
    const liftAngR = cntR > 10 ? Math.max(0.2, Math.min(1.15, -Math.atan2(sumDyR / cntR, Math.max(0.05, sumDxR / cntR)))) : 0.78;

    // Helper: distance from point (px,py,pz) to bone segment A->B
    const segDistSq = (px, py, pz, a, b) => {
      const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
      const apx = px - a.x,  apy = py - a.y,  apz = pz - a.z;
      const lenSq = abx * abx + aby * aby + abz * abz;
      const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / lenSq)) : 0;
      const dx = apx - abx * t, dy = apy - aby * t, dz = apz - abz * t;
      return dx * dx + dy * dy + dz * dz;
    };

    const headEnd = pHead.clone().add(new THREE.Vector3(0, 0.24, 0));
    const lHandEnd = bonePos[B.lHand].clone().add(new THREE.Vector3(leftSign * 0.14, 0, 0));
    const rHandEnd = bonePos[B.rHand].clone().add(new THREE.Vector3(-leftSign * 0.14, 0, 0));
    const lFootEnd = bonePos[B.lToe] ? bonePos[B.lToe] : bonePos[B.lFoot].clone().add(new THREE.Vector3(0, -0.05, 0.12));
    const rFootEnd = bonePos[B.rToe] ? bonePos[B.rToe] : bonePos[B.rFoot].clone().add(new THREE.Vector3(0, -0.05, 0.12));

    const torsoSegs = [
      [B.hips,   pHips,           bonePos[B.spine]],
      [B.spine,  bonePos[B.spine],  bonePos[B.spine1]],
      [B.spine1, bonePos[B.spine1], bonePos[B.spine2]],
      [B.spine2, bonePos[B.spine2], pNeck],
      [B.neck,   pNeck,           pHead],
      [B.head,   pHead,           headEnd],
    ];
    const lArmSegs = [
      [B.lSh,   bonePos[B.spine2], pLArm],
      [B.lArm,  pLArm,            bonePos[B.lFore]],
      [B.lFore, bonePos[B.lFore], bonePos[B.lHand]],
      [B.lHand, bonePos[B.lHand], lHandEnd],
    ];
    const rArmSegs = [
      [B.rSh,   bonePos[B.spine2], pRArm],
      [B.rArm,  pRArm,            bonePos[B.rFore]],
      [B.rFore, bonePos[B.rFore], bonePos[B.rHand]],
      [B.rHand, bonePos[B.rHand], rHandEnd],
    ];
    const lLegSegs = [
      [B.lUp,   bonePos[B.lUp],  bonePos[B.lLeg]],
      [B.lLeg,  bonePos[B.lLeg], bonePos[B.lFoot]],
      [B.lFoot, bonePos[B.lFoot], lFootEnd],
    ];
    const rLegSegs = [
      [B.rUp,   bonePos[B.rUp],  bonePos[B.rLeg]],
      [B.rLeg,  bonePos[B.rLeg], bonePos[B.rFoot]],
      [B.rFoot, bonePos[B.rFoot], rFootEnd],
    ];

    const smoothstep = (e0, e1, x) => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };

    const addWeight = (arr, boneIdx, w) => {
      if (w <= 1e-6) return;
      for (let i = 0; i < arr.length; i += 2) {
        if (arr[i] === boneIdx) { arr[i + 1] += w; return; }
      }
      arr.push(boneIdx, w);
    };

    const weightBySegs = (arr, px, py, pz, segs, sharp = 2.6, scaleW = 1.0) => {
      let tot = 0;
      const tmp = [];
      for (let i = 0; i < segs.length; i++) {
        const d2 = segDistSq(px, py, pz, segs[i][1], segs[i][2]) + 0.0018;
        const w = 1.0 / Math.pow(d2, sharp);
        tmp.push(segs[i][0], w);
        tot += w;
      }
      if (tot > 0) {
        for (let i = 0; i < tmp.length; i += 2) addWeight(arr, tmp[i], (tmp[i + 1] / tot) * scaleW);
      }
    };

    // 3. Bake each visible Triss mesh into T-pose pivot space, compute smooth 4-bone weights, bind as SkinnedMesh!
    const bindIdentity = new THREE.Matrix4();
    const headMats = new Set(['Material_51', 'Material_52', 'Material_54', 'Material_55', 'Material_56']);

    srcClone.traverse((o) => {
      if (!o.isMesh || !o.visible || !o.geometry) return;
      const mName = Array.isArray(o.material) ? o.material[0]?.name : o.material?.name;
      const isHeadMesh = headMats.has(mName);
      const isNecklace = mName === 'Material_49';
      const isOuterGown = mName === 'Material_46';

      const geo = o.geometry.clone();
      geo.applyMatrix4(o.matrixWorld);
      const pos = geo.attributes.position;
      const nVerts = pos.count;
      const skinIdx = new Uint16Array(nVerts * 4);
      const skinWts = new Float32Array(nVerts * 4);

      const cL = Math.cos(liftAngL), sL = Math.sin(liftAngL);
      const cR = Math.cos(liftAngR), sR = Math.sin(liftAngR);

      for (let i = 0; i < nVerts; i++) {
        let px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);

        // Classify arm region in original A-pose BEFORE rotating arm vertices into T-pose!
        const xSigned = px * leftSign;
        const inArmBandY = smoothstep(shY - 0.66, shY - 0.46, py) * (1 - smoothstep(shY + 0.06, shY + 0.16, py));
        const armMixL = (!isHeadMesh && !isNecklace) ? smoothstep(shAbsX + 0.00, shAbsX + 0.09, xSigned) * inArmBandY : 0;
        const armMixR = (!isHeadMesh && !isNecklace) ? smoothstep(shAbsX + 0.00, shAbsX + 0.09, -xSigned) * inArmBandY : 0;

        if (armMixL > 0.001) {
          const dx = Math.abs(px - pLArm.x);
          const dy = py - pLArm.y;
          const rOut = dx * cL - dy * sL;
          const rUp  = dx * sL + dy * cL;
          px = px + ((pLArm.x + leftSign * rOut) - px) * armMixL;
          py = py + ((pLArm.y + rUp) - py) * armMixL;
          pos.setXYZ(i, px, py, pz);
        } else if (armMixR > 0.001) {
          const dx = Math.abs(px - pRArm.x);
          const dy = py - pRArm.y;
          const rOut = dx * cR - dy * sR;
          const rUp  = dx * sR + dy * cR;
          px = px + ((pRArm.x - leftSign * rOut) - px) * armMixR;
          py = py + ((pRArm.y + rUp) - py) * armMixR;
          pos.setXYZ(i, px, py, pz);
        }

        const wArr = [];
        if (isHeadMesh) {
          const headW = smoothstep(pNeck.y - 0.03, pNeck.y + 0.06, py);
          addWeight(wArr, B.head, headW);
          addWeight(wArr, B.neck, 1 - headW);
        } else if (isNecklace) {
          const nkW = smoothstep(pNeck.y - 0.08, pNeck.y + 0.02, py);
          addWeight(wArr, B.neck, nkW);
          addWeight(wArr, B.spine2, 1 - nkW);
        } else if (armMixL > 0.001 || armMixR > 0.001) {
          const aMix = Math.max(armMixL, armMixR);
          weightBySegs(wArr, px, py, pz, armMixL > armMixR ? lArmSegs : rArmSegs, 2.8, aMix);
          if (aMix < 0.999) weightBySegs(wArr, px, py, pz, torsoSegs, 2.4, 1 - aMix);
        } else if (py >= pHips.y + 0.04) {
          weightBySegs(wArr, px, py, pz, torsoSegs, 2.5, 1.0);
        } else {
          // Lower body: separate REAL full-articulated Mixamo legs/boots from flowing outer gown!
          const hipBlend = smoothstep(pHips.y - 0.14, pHips.y + 0.04, py);
          const legPart = 1 - hipBlend;
          if (hipBlend > 0.001) addWeight(wArr, B.hips, hipBlend);

          if (legPart > 0.001) {
            if (isOuterGown) {
              // Outer emerald-gold gown follows Hips + UPPER THIGHS ONLY (NEVER lower shin/foot -> ZERO mermaid-tail curl!)
              const sideL = smoothstep(-0.14, 0.14, xSigned);
              const rearBias = smoothstep(-0.04, -0.18, pz);
              const effL = sideL * (1 - rearBias) + 0.5 * rearBias;
              const effR = (1 - sideL) * (1 - rearBias) + 0.5 * rearBias;
              const hipW = (0.42 + 0.26 * rearBias) * legPart;
              const thighW = legPart - hipW;
              addWeight(wArr, B.hips, hipW);
              addWeight(wArr, B.lUp, thighW * effL);
              addWeight(wArr, B.rUp, thighW * effR);
            } else {
              // Body, thighs, white underskirt & leather boots get FULL 3-bone Mixamo leg articulation (UpLeg + Leg + Foot)!
              const leftMix = smoothstep(-0.045, 0.045, xSigned);
              if (leftMix > 0.001) weightBySegs(wArr, px, py, pz, lLegSegs, 3.0, legPart * leftMix);
              if (1 - leftMix > 0.001) weightBySegs(wArr, px, py, pz, rLegSegs, 3.0, legPart * (1 - leftMix));
            }
          }
        }

        // Pick top 4 bone weights & normalize to 1.0
        const pairs = [];
        for (let k = 0; k < wArr.length; k += 2) pairs.push([wArr[k], wArr[k + 1]]);
        pairs.sort((a, b) => b[1] - a[1]);
        const top = pairs.slice(0, 4);
        let sum = 0;
        for (const p of top) sum += p[1];
        if (sum <= 1e-6) {
          skinIdx[i * 4] = B.hips; skinWts[i * 4] = 1;
        } else {
          for (let k = 0; k < top.length; k++) {
            skinIdx[i * 4 + k] = top[k][0];
            skinWts[i * 4 + k] = top[k][1] / sum;
          }
        }
      }

      geo.computeVertexNormals();
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdx, 4));
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWts, 4));

      const sm = new THREE.SkinnedMesh(geo, o.material);
      sm.castShadow = o.castShadow;
      sm.receiveShadow = true;
      sm.frustumCulled = false;
      sm.bind(skeleton, bindIdentity);
      pivot.add(sm);
    });

    // 4. Real Mixamo AnimationMixer + Clips (EXACT SAME mocap Sprint/Run/Idle/Cast as Hero!)
    const mixer = new THREE.AnimationMixer(skelRoot);
    const actions = new Map();
    for (const [k, clip] of rigReg.clips.entries()) {
      actions.set(k, mixer.clipAction(clip));
    }
    let currentKey = null;
    const play = (preferredKeys, { fade = 0.14, once = false, speed = 1.0 } = {}) => {
      const list = Array.isArray(preferredKeys) ? preferredKeys : [preferredKeys];
      let pick = null;
      for (const k of list) { if (actions.has(k)) { pick = k; break; } }
      if (!pick) pick = actions.keys().next().value;
      if (!pick) return;
      const act = actions.get(pick);
      if (currentKey === pick && !once) { act.timeScale = speed; return; }
      act.reset();
      act.timeScale = speed;
      act.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
      act.clampWhenFinished = once;
      if (currentKey && actions.has(currentKey)) actions.get(currentKey).crossFadeTo(act, fade, false);
      act.play();
      currentKey = pick;
    };

    const boneRefs = {
      lUp: bones[B.lUp], rUp: bones[B.rUp],
      lLeg: bones[B.lLeg], rLeg: bones[B.rLeg],
      lArm: bones[B.lArm], rArm: bones[B.rArm],
      spine: bones[B.spine1] || bones[B.spine],
    };
    play(['breath', 'idle']);

    return { root: pivot, mixer, play, bones: boneRefs, isMixamoRigged: true };
  }

  // Build ANY of our 7 unique realistic PBR weapons aligned to canonical Mixamo RightHand grip!
  buildWeaponAttachment(wepKey = 'wep_longsword', invScale = 1.0, lenMeters = 1.38) {
    const entry = this.cache.get(wepKey) || this.cache.get('wep_longsword');
    const holder = new THREE.Group();
    const weaponMaterials = [];
    let bladeAura = null;

    if (entry) {
      const model = entry.gltf.scene.clone(true);
      const bsz = entry.baseSize || new THREE.Vector3(0.2, entry.baseHeight, 0.2);
      const maxDim = Math.max(bsz.x, bsz.y, bsz.z, 0.0001);
      const s = lenMeters / maxDim;
      model.scale.setScalar(s);
      // Center hilt/grip (around bottom 22% of weapon length) at local (0,0,0) and point blade along +Z!
      const inner = new THREE.Group();
      if (wepKey === 'wep_scimitar') {
        // wep_scimitar.glb is authored at -45 deg diagonal in YZ (hilt at -Y,+Z, tip at +Y,-Z)
        const sDiag = lenMeters / (entry.baseHeight * 1.414);
        model.scale.setScalar(sDiag);
        const alignGrp = new THREE.Group();
        model.rotation.x = Math.PI / 4; // Align diagonal blade straight along +Y, hilt at -Y
        alignGrp.add(model);
        alignGrp.position.y = (entry.baseHeight * 1.414 * 0.28) * sDiag;
        inner.add(alignGrp);
        inner.rotation.x = Math.PI / 2;
      } else if (bsz.z > bsz.y * 1.3 && bsz.z >= bsz.x) {
        // Already lengthwise along Z: shift grip to 0 and point along +Z
        model.position.z = lenMeters * 0.28;
        inner.add(model);
      } else if (bsz.x > bsz.y * 1.3 && bsz.x > bsz.z) {
        model.position.x = lenMeters * 0.28;
        inner.add(model);
        inner.rotation.y = -Math.PI / 2;
      } else {
        model.position.y = -(entry.baseMinY + entry.baseHeight * 0.22) * s;
        inner.add(model);
        inner.rotation.x = Math.PI / 2;
      }

      const wepVisualTints = {
        wep_kdp:       { tint: 0xb91c1c, mix: 0.42, em: 0x7f1d1d, ei: 0.35 },
        wep_kanli:     { tint: 0xdc2626, mix: 0.38, em: 0x991b1b, ei: 0.40 },
        wep_superisi:  { tint: 0x38bdf8, mix: 0.45, em: 0x0284c7, ei: 0.45 },
        wep_muharebe:  { tint: 0xfbbf24, mix: 0.28, em: 0x92400e, ei: 0.25 },
        wep_partizan:  { tint: 0x94a3b8, mix: 0.25, em: 0x334155, ei: 0.22 },
        wep_runik:     { tint: 0xf97316, mix: 0.40, em: 0xea580c, ei: 0.55 },
        wep_titan_axe: { tint: 0xf59e0b, mix: 0.32, em: 0xb45309, ei: 0.40 },
        wep_eternal:   { tint: 0xfef08a, mix: 0.35, em: 0xf59e0b, ei: 0.60 },
      };
      const vt = wepVisualTints[wepKey];

      model.traverse((o) => {
        if (o.isMesh && o.material) {
          o.castShadow = true;
          o.material = o.material.clone();
          if (vt) {
            if (o.material.color) o.material.color.lerp(new THREE.Color(vt.tint), vt.mix);
            if (o.material.emissive) { o.material.emissive.setHex(vt.em); o.material.emissiveIntensity = vt.ei; }
          }
          weaponMaterials.push(o.material);
        }
      });
      holder.add(inner);

      // Tapered Blazing 3D Blade Aura aligned right along the weapon's +Z blade!
      bladeAura = new THREE.Group();
      const auraMatInner = new THREE.MeshBasicMaterial({
        color: 0x70f8ff, transparent: true, opacity: 0.78,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const auraMatOuter = new THREE.MeshBasicMaterial({
        color: 0x0088ff, transparent: true, opacity: 0.34,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const auraLen = lenMeters * 0.72;
      const coreGeo = new THREE.ConeGeometry(0.042, auraLen, 10, 1, true);
      coreGeo.rotateX(Math.PI / 2);
      const haloGeo = new THREE.ConeGeometry(0.09, auraLen * 1.06, 10, 1, true);
      haloGeo.rotateX(Math.PI / 2);
      const bladeCore = new THREE.Mesh(coreGeo, auraMatInner);
      bladeCore.position.set(0, 0, auraLen * 0.56);
      const bladeHalo = new THREE.Mesh(haloGeo, auraMatOuter);
      bladeHalo.position.set(0, 0, auraLen * 0.58);
      bladeAura.add(bladeCore, bladeHalo);
      bladeAura.userData = { auraMatInner, auraMatOuter, bladeHalo };
      bladeAura.visible = false;
      holder.add(bladeAura);
    }

    // Exact authored Mixamo RightHand grip alignment (upright glowing crystal tip UP for Healer Staff!)
    holder.scale.setScalar(invScale);
    if (wepKey === 'wep_staff') {
      holder.position.set(-0.02 * invScale, 0.08 * invScale, 0.02 * invScale);
      holder.rotation.set(
        THREE.MathUtils.degToRad(92),
        THREE.MathUtils.degToRad(-12),
        THREE.MathUtils.degToRad(-10)
      );
    } else {
      holder.position.set(-0.045 * invScale, 0.095 * invScale, 0.045 * invScale);
      holder.rotation.set(
        THREE.MathUtils.degToRad(-168.3),
        THREE.MathUtils.degToRad(84),
        THREE.MathUtils.degToRad(-0.8)
      );
    }
    return { holder, weaponMaterials, bladeAura };
  }

  // Clone Mixamo-Rigged Animated Character (Witcher Hero / Medea Healer / Castle Guard / Dark Knight / Orc!)
  cloneMixamoCharacter(rigId, targetHeight = 2.0, styleKey = 'default', matStyleFn = null, equipWepKey = null) {
    const reg = this.mixamoRigs.get(rigId);
    if (!reg) return null;

    const wrapper = new THREE.Group();
    const clone = SkeletonUtils.clone(reg.model);
    const scale = targetHeight / reg.baseHeight;
    clone.scale.multiplyScalar(scale);
    clone.position.set(
      -(reg.baseCenterX || 0) * scale,
      -reg.baseMinY * scale,
      -(reg.baseCenterZ || 0) * scale
    );

    let pal = reg.paletteCache.get(styleKey);
    if (!pal) {
      pal = { baseMap: new Map(), flashMap: new Map() };
      reg.paletteCache.set(styleKey, pal);
    }

    const shamanUniforms = rigId === 'shaman_girl' ? {
      uJigX: { value: 0 },
      uJigY: { value: 0 },
      uJigZ: { value: 0 },
      uSway: { value: 0 },
      uTime: { value: 0 },
    } : null;

    const patchTrissShader = (mat, gBox) => {
      const m = mat.clone();
      const mn = gBox.min, mx = gBox.max;
      const uMinY  = { value: mn.y };
      const uH     = { value: Math.max(0.05, mx.y - mn.y) };
      const uMidX  = { value: (mn.x + mx.x) * 0.5 };
      const uHalfX = { value: Math.max(0.05, (mx.x - mn.x) * 0.5) };
      const uMidZ  = { value: (mn.z + mx.z) * 0.5 };
      const uHalfZ = { value: Math.max(0.05, (mx.z - mn.z) * 0.5) };
      m.customProgramCacheKey = () => 'triss_arissa_gown_v3';
      m.onBeforeCompile = (shader) => {
        shader.uniforms.uJigX  = shamanUniforms.uJigX;
        shader.uniforms.uJigY  = shamanUniforms.uJigY;
        shader.uniforms.uJigZ  = shamanUniforms.uJigZ;
        shader.uniforms.uSway  = shamanUniforms.uSway;
        shader.uniforms.uTime  = shamanUniforms.uTime;
        shader.uniforms.uMinY  = uMinY;
        shader.uniforms.uH     = uH;
        shader.uniforms.uMidX  = uMidX;
        shader.uniforms.uHalfX = uHalfX;
        shader.uniforms.uMidZ  = uMidZ;
        shader.uniforms.uHalfZ = uHalfZ;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', `#include <common>
            uniform float uJigX, uJigY, uJigZ, uSway, uTime;
            uniform float uMinY, uH, uMidX, uHalfX, uMidZ, uHalfZ;
            varying float vShH;
            varying float vShX;
            varying float vShZ;`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            float shH = clamp((transformed.y - uMinY) / uH, 0.0, 1.0);
            float shX = (transformed.x - uMidX) / uHalfX;
            float shZ = (transformed.z - uMidZ) / uHalfZ;
            vShH = shH;
            vShX = shX;
            vShZ = shZ;
            // Secondary spring-physics jiggle on front bodice/chest (smooth, organic RPG motion)
            float chestY = smoothstep(0.66, 0.72, shH) * (1.0 - smoothstep(0.77, 0.82, shH));
            float chestF = smoothstep(0.05, 0.42, shZ) * (1.0 - smoothstep(0.35, 0.72, abs(shX)));
            float chestW = chestY * chestF;
            transformed.y += uJigY * chestW * (0.028 * uH);
            transformed.x += uJigX * chestW * (0.018 * uH);
            transformed.z += uJigZ * chestW * (0.020 * uH);
            // Flowing sorceress skirt & rear cloth wave
            float skirtW = smoothstep(0.50, 0.08, shH) * smoothstep(-0.1, 0.5, abs(shZ));
            float clothWave = sin(uTime * 5.2 - shH * 6.0) * (0.014 * uH) * (0.35 + uSway);
            transformed.z -= skirtW * (uSway * 0.038 * uH + clothWave);
            transformed.x += skirtW * 0.45 * uJigX * (0.022 * uH);`);
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', `#include <common>
            varying float vShH;
            varying float vShX;
            varying float vShZ;`)
          .replace('#include <map_fragment>', `#include <map_fragment>
            // TRISS MERIGOLD EMERALD-TEAL & GOLD EMBROIDERED GOWN (100% Natural Untouched Human Skin!)
            float pxLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
            float isSkin = smoothstep(0.05, 0.14, diffuseColor.r - diffuseColor.b) * smoothstep(0.18, 0.34, pxLuma);
            float isDarkCloth = (1.0 - isSkin) * (1.0 - smoothstep(0.14, 0.28, pxLuma));

            // 1. Hair scalp tint strictly at crown & rear + blend Arissa's eye-shadow & lower-face mask seamlessly in LINEAR skin space!
            float hairZone = max(smoothstep(0.945, 0.975, vShH), smoothstep(0.86, 0.93, vShH) * smoothstep(-0.08, -0.22, vShZ)) * (1.0 - isSkin * 0.95);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.018, 0.015), hairZone * 0.90);
            float faceZone = smoothstep(0.855, 0.880, vShH) * (1.0 - smoothstep(0.928, 0.952, vShH)) * smoothstep(-0.02, 0.12, vShZ);
            float pxSat = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
            float isMaskOrShadow = max(1.0 - smoothstep(0.08, 0.24, pxLuma), (1.0 - smoothstep(0.05, 0.14, pxSat)) * smoothstep(0.14, 0.35, pxLuma));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.20, 0.14), faceZone * isMaskOrShadow * 0.88);

            // 2. Royal Triss Merigold Emerald-Teal & Antique-Gold Elven Filigree on bodice, sleeves & skirt (h: 0.34..0.82)
            float gownZone = smoothstep(0.32, 0.40, vShH) * (1.0 - smoothstep(0.81, 0.85, vShH)) * isDarkCloth;
            float vine1 = sin(vShH * 62.0 + sin(vShX * 18.0 + vShZ * 12.0) * 2.2);
            float vine2 = cos(vShX * 38.0 - vShH * 28.0 + vShZ * 16.0);
            float filigree = smoothstep(0.75, 0.91, vine1 * vine2 * 0.5 + 0.5);
            vec3 tealSilk = vec3(0.035, 0.23, 0.23) + diffuseColor.rgb * 0.55;
            vec3 antiqueGold = vec3(0.76, 0.56, 0.22);
            vec3 gownCol = mix(tealSilk, antiqueGold, filigree * 0.78);

            // 3. Bronze-gold bracers on forearms + brown-gold leather boots below knees
            float bootZone = (1.0 - smoothstep(0.32, 0.38, vShH)) * isDarkCloth;
            float bootGoldTrim = smoothstep(0.30, 0.33, vShH) * (1.0 - smoothstep(0.34, 0.36, vShH));
            vec3 leatherBoot = mix(vec3(0.20, 0.12, 0.08) + diffuseColor.rgb * 0.5, antiqueGold, bootGoldTrim * 0.85);

            // 4. Braided brown & gold waist sash (h: 0.54..0.59)
            float sashZone = smoothstep(0.53, 0.555, vShH) * (1.0 - smoothstep(0.585, 0.61, vShH)) * isDarkCloth;
            vec3 sashCol = mix(vec3(0.28, 0.15, 0.09), antiqueGold, filigree * 0.55);

            diffuseColor.rgb = mix(diffuseColor.rgb, gownCol, gownZone * 0.94);
            diffuseColor.rgb = mix(diffuseColor.rgb, sashCol, sashZone * 0.90);
            diffuseColor.rgb = mix(diffuseColor.rgb, leatherBoot, bootZone * 0.90);`);
      };
      return m;
    };

    // Compute unified local body bounding box across visible Shaman meshes so shH (0=feet..1=head) is exact on Body + Skirt!
    let unifiedShamanBox = null;
    if (shamanUniforms) {
      unifiedShamanBox = new THREE.Box3();
      clone.traverse((o) => {
        if ((o.isMesh || o.isSkinnedMesh) && o.visible && o.geometry) {
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          unifiedShamanBox.union(o.geometry.boundingBox);
        }
      });
    }

    const meshPairs = [];
    clone.traverse((o) => {
      if (o.isMesh || o.isSkinnedMesh) {
        if (!o.visible) return;
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
        if (shamanUniforms && o.geometry && o.material && !Array.isArray(o.material)) {
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          const bm = patchTrissShader(o.material, unifiedShamanBox && !unifiedShamanBox.isEmpty() ? unifiedShamanBox : o.geometry.boundingBox);
          o.material = bm;
          meshPairs.push({ mesh: o, baseMat: bm, flashMat: bm });
          return;
        }
        const resolve = (orig) => {
          if (!orig) return orig;
          const mkey = orig.uuid;
          let bm = pal.baseMap.get(mkey);
          if (!bm) {
            bm = orig.clone();
            bm.flatShading = false;
            if (matStyleFn) matStyleFn(bm, orig.name || '');
            bm.needsUpdate = true;
            pal.baseMap.set(mkey, bm);
            const fm = bm.clone();
            if (fm.emissive) { fm.emissive.setHex(0xff3b1f); fm.emissiveIntensity = 1.0; }
            pal.flashMap.set(mkey, fm);
          }
          return bm;
        };
        if (Array.isArray(o.material)) {
          const origs = o.material;
          o.material = origs.map(resolve);
          meshPairs.push({ mesh: o, baseMat: o.material, flashMat: origs.map(m => pal.flashMap.get(m.uuid) || m) });
        } else {
          const orig = o.material;
          const bm = resolve(orig);
          o.material = bm;
          meshPairs.push({ mesh: o, baseMat: bm, flashMat: pal.flashMap.get(orig.uuid) || bm });
        }
      }
    });
    wrapper.add(clone);

    const mixer = new THREE.AnimationMixer(clone);
    const actions = new Map();
    for (const [name, clip] of reg.clips.entries()) actions.set(name, mixer.clipAction(clip));

    let currentName = null;
    const play = (nameList, { once = false, speed = 1.0, fade = 0.14, startTime = 0 } = {}) => {
      const list = Array.isArray(nameList) ? nameList : [nameList];
      let chosen = null;
      for (const n of list) { if (actions.has(n)) { chosen = n; break; } }
      if (!chosen) return false;
      if (currentName === chosen && !once) { actions.get(chosen).timeScale = speed; return true; }
      const prev = currentName ? actions.get(currentName) : null;
      const next = actions.get(chosen);
      next.reset();
      if (startTime > 0) next.time = startTime;
      next.timeScale = speed;
      if (once) { next.setLoop(THREE.LoopOnce, 1); next.clampWhenFinished = true; }
      else { next.setLoop(THREE.LoopRepeat, Infinity); }
      next.fadeIn(fade).play();
      if (prev && prev !== next) prev.fadeOut(fade);
      currentName = chosen;
      return true;
    };

    const findBone = (substrs) => {
      const list = Array.isArray(substrs) ? substrs : [substrs];
      let found = null;
      clone.traverse((o) => {
        if (!found && o.isBone && o.name) {
          const low = normName(o.name);
          if (list.some(s => low === s || low.includes(s))) found = o;
        }
      });
      return found;
    };

    const inv = 1 / scale;
    const rightHand = findBone(['righthand']);
    const leftHand = findBone(['lefthand']);
    let weaponSlot = null;
    let weaponMaterials = [];
    let bladeAura = null;

    const setWeapon = (wepKey, lenMeters = 1.42) => {
      if (!rightHand) return;
      if (weaponSlot) { rightHand.remove(weaponSlot); weaponSlot = null; }
      if (!wepKey) { weaponMaterials = []; bladeAura = null; return; }
      const built = this.buildWeaponAttachment(wepKey, inv, lenMeters);
      weaponSlot = built.holder;
      weaponMaterials = built.weaponMaterials;
      bladeAura = built.bladeAura;
      rightHand.add(weaponSlot);
    };

    if (equipWepKey) {
      const len = equipWepKey === 'wep_dagger' ? 0.82 : equipWepKey === 'wep_staff' ? 1.75 : equipWepKey === 'wep_claymore' ? 1.56 : 1.38;
      setWeapon(equipWepKey, len);
    }

    return {
      root: wrapper, model: clone, mixer, actions, meshPairs, play, findBone,
      setWeapon, rightHand, leftHand, inv, shamanUniforms,
      get weaponMaterials() { return weaponMaterials; },
      get bladeAura() { return bladeAura; },
      isMixamo: true
    };
  }

  // Clone Witcher-Style Dark Fantasy Hero customized per Metin2 Class + Dynamic 3D Weapon Swapping!
  cloneWitcherHero(targetHeight = 2.08, clsId = 'warrior', weaponKey = 'wep_longsword') {
    const classStyles = {
      warrior: (m) => {
        if (m.color) m.color.setHex(0xffffff);
        m.metalness = 0.42; m.roughness = 0.36;
        if (m.emissive) { m.emissive.setHex(0x1f2633); m.emissiveIntensity = 0.38; }
      },
      ninja:   (m) => { if (m.color) m.color.lerp(new THREE.Color(0x3c6370), 0.25); m.metalness = 0.38; m.roughness = 0.42; },
      sura:    (m) => { if (m.color) m.color.lerp(new THREE.Color(0x5b3488), 0.28); m.metalness = 0.48; m.roughness = 0.36; },
      shaman:  (m) => { if (m.color) m.color.setHex(0xffffff); m.metalness = 0.16; m.roughness = 0.48; },
    };
    const rigId = clsId === 'shaman' ? 'shaman_girl' : 'hero_witcher';
    const rig = this.cloneMixamoCharacter(rigId, targetHeight, `hero_${clsId}`, classStyles[clsId], weaponKey);
    if (!rig) return null;

    // Off-hand twin dagger for Ninja
    if (clsId === 'ninja' && rig.leftHand) {
      const off = this.buildWeaponAttachment('wep_dagger', rig.inv, 0.78);
      off.holder.position.x = -off.holder.position.x;
      off.holder.rotation.y = -off.holder.rotation.y;
      rig.leftHand.add(off.holder);
    }
    return rig;
  }

  // Clone Rigged GLB (Warhorse)
  cloneRigged(key, targetHeight = 2.0, tintColor = null) {
    const entry = this.cache.get(key);
    if (!entry) return null;

    const wrapper = new THREE.Group();
    const clone = SkeletonUtils.clone(entry.gltf.scene);
    const scale = targetHeight / entry.baseHeight;
    clone.scale.multiplyScalar(scale);
    clone.position.y = -entry.baseMinY * scale;

    const materials = [];
    clone.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
        if (obj.material) {
          obj.material = obj.material.clone();
          if (tintColor !== null) obj.material.color.lerp(new THREE.Color(tintColor), 0.36);
          materials.push(obj.material);
        }
      }
    });
    wrapper.add(clone);

    const mixer = new THREE.AnimationMixer(clone);
    const actions = new Map();
    for (const clip of entry.gltf.animations || []) actions.set(clip.name.toLowerCase(), mixer.clipAction(clip));

    let currentName = null;
    const play = (keywords, { once = false, speed = 1.0, fade = 0.14 } = {}) => {
      const list = Array.isArray(keywords) ? keywords : [keywords];
      let found = null;
      for (const kw of list) {
        for (const [name, act] of actions.entries()) {
          if (name === kw || name.includes(kw)) { found = { name, act }; break; }
        }
        if (found) break;
      }
      if (!found) return false;
      if (currentName === found.name && !once) { found.act.timeScale = speed; return true; }
      const prev = currentName ? actions.get(currentName) : null;
      const next = found.act;
      next.reset();
      next.timeScale = speed;
      if (once) { next.setLoop(THREE.LoopOnce, 1); next.clampWhenFinished = true; }
      else { next.setLoop(THREE.LoopRepeat, Infinity); }
      next.fadeIn(fade).play();
      if (prev && prev !== next) prev.fadeOut(fade);
      currentName = found.name;
      return true;
    };

    return { root: wrapper, model: clone, mixer, actions, materials, play };
  }
}

export const assets = new AssetManager();
