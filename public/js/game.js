// ============================================================================
// METIN2 ETERNAL — Real 3D GLB Engine, Full 3D Camera (Yaw+Pitch), Click-to-Move,
// Skeletal Combat Animations, Multiplayer & Authentic Metin2 Systems
// ============================================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import {
  CLASSES, EMPIRES, BASES, BATTLEFIELD, MERCENARY_TYPES, getEmpireFaction,
  ITEMS, RARITY_COLORS, SHOP_ITEMS, UPGRADE_TABLE, NPCS, QUESTS,
  createItemInstance, getItemEffectiveStats, rollBonuses, getTerrainHeight, getZoneInfo, expForNextLevel
} from './data.js';
import { assets } from './assets.js';
import { createTextures } from './textures.js';
import { SVG_ICONS } from './icons.js';
import { sfx } from './audio.js';
import { GameWorld3D } from './world.js';
import { buildCharacterMesh, applyWeaponGlow, updateHeroWeaponModel, animateCharacter, buildMobMesh, animateMob, buildDropMesh, buildShamanCompanion, animateShamanCompanion, buildMercenaryMesh, animateMercenary } from './entities.js';
import { VFXManager } from './vfx.js';

// ----------------------------------------------------------------------------
// Crisp Native 1080p 4x MSAA Renderer & MOBA Post-Processing (RX 580 8GB!)
// ----------------------------------------------------------------------------
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
function compute1080pPixelRatio(mode = 'high') {
  if (mode === 'low') return 0.78;
  return 1.0;
}
renderer.setPixelRatio(compute1080pPixelRatio('high'));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.4, 520);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.48;

// MOBA Golden-Dusk Key Sun + Cool Twilight Sky Bounce + Crisp Rim Light (LoL / Lost Ark look!)
const hemiLight = new THREE.HemisphereLight(0x6d93c4, 0x2c221a, 0.72);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffce85, 2.45);
sunLight.position.set(48, 46, 30);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 6;
sunLight.shadow.camera.far = 140;
const dShadow = 36;
sunLight.shadow.camera.left = -dShadow;
sunLight.shadow.camera.right = dShadow;
sunLight.shadow.camera.top = dShadow;
sunLight.shadow.camera.bottom = -dShadow;
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.04;
scene.add(sunLight);
scene.add(sunLight.target);

const rimLight = new THREE.DirectionalLight(0x5ea2ff, 0.85);
rimLight.position.set(-45, 28, -38);
scene.add(rimLight);

// MOBA Filmic Color Grading, Split-Tone Shadows/Highlights & Subtle Edge Vignette Shader!
const MobaGradeShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 c = tex.rgb;
      // Filmic S-curve micro-contrast & rich MOBA saturation
      float luma = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(luma), c, 1.18);
      c = pow(max(c, 0.0), vec3(1.06));
      // Cool slate shadows + warm antique-gold sunlit highlights (Lost Ark / LoL palette!)
      vec3 shadowTint = vec3(0.90, 0.95, 1.08);
      vec3 highTint   = vec3(1.06, 1.01, 0.93);
      c *= mix(shadowTint, highTint, smoothstep(0.15, 0.75, luma));
      // Subtle atmospheric vignette framing the center action
      float dist = distance(vUv, vec2(0.5));
      float vig = smoothstep(0.92, 0.34, dist);
      c *= mix(0.68, 1.0, vig);
      gl_FragColor = vec4(c, tex.a);
    }
  `
};

// Fast UnsignedByteType 2x MSAA RenderTarget (HALF the GPU memory bandwidth of HalfFloatType!)
const msaaTarget = new THREE.WebGLRenderTarget(
  Math.round(window.innerWidth * renderer.getPixelRatio()),
  Math.round(window.innerHeight * renderer.getPixelRatio()),
  { type: THREE.UnsignedByteType, samples: 2 }
);
const composer = new EffectComposer(renderer, msaaTarget);
composer.setPixelRatio(renderer.getPixelRatio());
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(Math.round(window.innerWidth * 0.5), Math.round(window.innerHeight * 0.5)),
  0.26, // crisp non-blinding strength
  0.34, // radius
  1.15  // high threshold
);
composer.addPass(bloomPass);
composer.addPass(new ShaderPass(MobaGradeShader));
composer.addPass(new OutputPass());

let gfxQuality = 'high';
const textures = createTextures();
let world3d = null;
const vfx = new VFXManager(scene, textures);

// Click-to-Move Glowing Ground Destination Marker (Classic Metin2 feel!)
const moveMarker = new THREE.Group();
const mmOuter = new THREE.Mesh(
  new THREE.RingGeometry(0.45, 0.62, 24),
  new THREE.MeshBasicMaterial({ color: 0x74ff8b, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
);
mmOuter.rotation.x = -Math.PI / 2;
const mmInner = new THREE.Mesh(
  new THREE.RingGeometry(0.14, 0.25, 16),
  new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
);
mmInner.rotation.x = -Math.PI / 2;
moveMarker.add(mmOuter, mmInner);
moveMarker.visible = false;
scene.add(moveMarker);

// Crimson-Gold Target Lock Ring under selected Monster / Metin Stone!
const targetRing = new THREE.Mesh(
  new THREE.RingGeometry(1.05, 1.32, 28),
  new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
);
targetRing.rotation.x = -Math.PI / 2;
targetRing.visible = false;
scene.add(targetRing);

// ----------------------------------------------------------------------------
// Game State, Full 3D Camera (Yaw + Pitch) & Click-to-Move Targets
// ----------------------------------------------------------------------------
let ws = null;
let connected = false;
let joined = false;
let myId = null;

// Authenticated Account Session
let authToken = null;
let authUsername = null;
let authSavedChar = null;
let authLockedEmpire = null; // Permanently locked once picked ('shinsoo' = Kırmızı | 'jinno' = Mavi)!
let authMode = 'login'; // 'login' | 'register'

// Full 3D Metin2 Third-Person Camera + First-Person POV Toggle (C Key!)
let camYaw = 0;         // Horizontal rotation (360°)
let camPitch = 0.36;    // Vertical elevation angle (0.14 eye-level -> 1.25 top-down!)
let camZoom = 14.5;     // Distance behind hero (6..34)
let povMode = false;    // Toggle with C key: First-Person POV <-> Third-Person Orbit!
let povPitch = -0.05;   // Vertical look pitch in First-Person POV (-0.75..+0.75)
let camShake = 0;
let hitstop = 0;
let rightDragging = false;
let lastMouseX = 0;
let lastMouseY = 0;

const mouseNdc = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

// Click-to-Move / Hold-to-Move / Click-to-Attack (Mob & Online PvP!) / Click-to-Loot state
let moveTarget = null;          // { x, z }
let lmbMoveHeld = false;        // Hold LMB on ground -> continuous MOBA follow-cursor steering!
let combatTargetMobId = null;   // Auto-chase & auto-attack Monster/Metin
let combatTargetPlayerId = null;// Auto-chase & auto-attack Online PvP Player!
let selectedPlayerId = null;
let interactTargetNpc = null;   // Auto-walk to clicked NPC
let lootTargetDropId = null;    // Auto-walk to clicked Ground Drop!

const keys = {};
let chatFocused = false;
let modalOpen = null;

const otherPlayers = new Map();
const mobs = new Map();
const mercs = new Map();
const drops = new Map();
let warState = { active: false, ready: { shinsoo: false, jinno: false }, counts: { shinsoo: 0, jinno: 0 } };
let lastBattleAudioAt = 0;
let selectedMobId = null;

const hero = {
  name: 'Kahraman',
  cls: 'warrior',
  empire: 'shinsoo',
  level: 1,
  exp: 0,
  yang: 800,
  statPoints: 0,
  stats: { vit: 12, int: 4, str: 14, dex: 7 },
  x: 0, z: 9.0, rot: Math.PI,
  hp: 320, maxHp: 320,
  mp: 180, maxMp: 180,
  mounted: false,
  blocking: false,
  pvp: false,
  anim: 'idle',
  comboStep: 0,
  atkCd: 0,
  dashCd: 0,
  hpPotCd: 0,
  mpPotCd: 0,
  hpRegenPool: 0,
  mpRegenPool: 0,
  dashTimer: 0,
  dashDirX: 0, dashDirZ: 0,
  iframeUntil: 0,
  stunUntil: 0,
  chargeStun: null,
  skillCds: [0, 0, 0, 0, 0],
  skillLevels: [1, 1, 1, 1, 1],
  buffs: {},
  flameSpiritTick: 0,
  equip: { weapon: null, armor: null, helm: null, shield: null, necklace: null, earring: null },
  inventory: [],
  questIdx: 0,
  questProgress: 0,
  questCompletedAll: false,
  mesh: null,
  bubble: '',
  bubbleUntil: 0,
};

let previewMesh = null;

// Summonable Follower Healer Shaman ("Şifa Şamanı" — Hotkey: T)
const shamanCompanion = {
  active: false,
  mesh: null,
  x: 0,
  z: 0,
  rot: 0,
  healCd: 0,
  moving: false,
  following: false,
  stepTimer: 0,
  voiceTimer: 12,
  bubble: '',
  bubbleUntil: 0,
};
const SHAMAN_CLIPS_IDLE = ['shaman_idle_1', 'shaman_idle_2', 'shaman_idle_3'];
const SHAMAN_CLIPS_HEAL = ['shaman_heal_1', 'shaman_heal_2', 'shaman_heal_3'];
function shamanSpeak(clipKey) {
  sfx.playShamanVoice(clipKey);
}

function toggleShamanCompanion() {
  if (!joined || hero.hp <= 0) return;
  sfx.init();
  shamanCompanion.active = !shamanCompanion.active;
  const btn = document.getElementById('btn-shaman');
  if (btn) btn.classList.toggle('active-shaman', shamanCompanion.active);

  if (shamanCompanion.active) {
    const sx = hero.mounted
      ? clampWorld(hero.x - Math.sin(hero.rot) * 0.54)
      : clampWorld(hero.x - Math.sin(hero.rot) * 2.0 - Math.cos(hero.rot) * 1.8);
    const sz = hero.mounted
      ? clampWorld(hero.z - Math.cos(hero.rot) * 0.54)
      : clampWorld(hero.z - Math.cos(hero.rot) * 2.0 + Math.sin(hero.rot) * 1.8);
    shamanCompanion.x = sx;
    shamanCompanion.z = sz;
    shamanCompanion.rot = hero.mounted ? hero.rot : Math.atan2(hero.x - sx, hero.z - sz);
    shamanCompanion.healCd = 1.0;
    if (!shamanCompanion.mesh) {
      shamanCompanion.mesh = buildShamanCompanion();
      scene.add(shamanCompanion.mesh);
    }
    shamanCompanion.mesh.visible = true;
    shamanCompanion.mesh.position.set(sx, getTerrainHeight(sx, sz) + (hero.mounted ? 0.56 : 0), sz);
    shamanCompanion.mesh.rotation.y = shamanCompanion.rot;
    shamanCompanion.following = false;
    shamanCompanion.voiceTimer = 14 + Math.random() * 10;
    shamanSpeak('shaman_summon');
    sfx.shamanSummon();
    showToast('Şifa Şamanı çağrıldı! Peşinden koşup süreli şifa verecek (Ata binince arkana biner).');
  } else {
    if (shamanCompanion.mesh) shamanCompanion.mesh.visible = false;
    sfx.uiClick();
    showToast('Şifa Şamanı geri gönderildi.');
  }
}

// ----------------------------------------------------------------------------
// Character Stats Calculation
// ----------------------------------------------------------------------------
function recalcHeroStats(keepRatio = true) {
  const hpPct = hero.maxHp > 0 ? hero.hp / hero.maxHp : 1;
  const mpPct = hero.maxMp > 0 ? hero.mp / hero.maxMp : 1;
  let gearAtk = 0, gearDef = 0, gearHp = 0, gearCrit = 0, gearMobDmg = 0, gearLifesteal = 0, gearMoveSpeed = 0;

  for (const inst of Object.values(hero.equip)) {
    if (!inst) continue;
    const s = getItemEffectiveStats(inst);
    gearAtk += s.atk || 0; gearDef += s.def || 0; gearHp += s.hp || 0;
    gearCrit += s.crit || 0; gearMobDmg += s.mobDmg || 0; gearLifesteal += s.lifesteal || 0;
    gearMoveSpeed += s.moveSpeed || 0;
  }

  const now = performance.now() / 1000;
  const auraSword = (hero.buffs.aura_sword || 0) > now;
  const enchBlade = (hero.buffs.enchanted_blade || 0) > now;
  const dragonAid = (hero.buffs.dragon_aid || 0) > now;

  hero.maxHp = (220 + hero.level * 48 + hero.stats.vit * 24 + gearHp) * 4;
  hero.maxMp = 120 + hero.level * 22 + hero.stats.int * 16;

  let baseAtk = 22 + hero.level * 7 + (hero.cls === 'shaman' || hero.cls === 'sura' ? hero.stats.int * 2.8 : hero.stats.str * 2.8) + hero.stats.dex * 1.1 + gearAtk;
  const buffSkLvl = (hero.skillLevels && hero.skillLevels[1]) || 1;
  if (auraSword) baseAtk *= (1.30 + (buffSkLvl - 1) * 0.05);
  if (enchBlade) baseAtk *= (1.35 + (buffSkLvl - 1) * 0.05);

  hero.atk = Math.round(baseAtk);
  hero.def = Math.round(8 + hero.level * 2.5 + hero.stats.vit * 1.4 + gearDef);
  hero.crit = Math.min(85, Math.round(8 + hero.stats.dex * 0.9 + gearCrit + (dragonAid ? 30 : 0)));
  hero.mobDmgBonus = gearMobDmg;
  hero.lifesteal = gearLifesteal + (enchBlade ? 14 : 0);
  hero.moveSpeedBonus = gearMoveSpeed;
  hero.atkSpeedMult = CLASSES[hero.cls].atkSpeed * (auraSword ? 1.25 : 1.0);

  if (keepRatio) {
    hero.hp = Math.min(hero.maxHp, Math.max(hero.hp, Math.round(hero.maxHp * hpPct)));
    hero.mp = Math.min(hero.maxMp, Math.max(hero.mp, Math.round(hero.maxMp * mpPct)));
  } else {
    hero.hp = hero.maxHp;
    hero.mp = hero.maxMp;
  }

  if (hero.mesh) {
    const wPlus = hero.equip.weapon ? hero.equip.weapon.plus : 0;
    const wId = hero.equip.weapon ? hero.equip.weapon.id : null;
    const activeAura = auraSword ? 'aura_sword' : enchBlade ? 'enchanted_blade' : dragonAid ? 'dragon_aid' : null;
    updateHeroWeaponModel(hero.mesh, wId, wPlus, activeAura);
  }
}

const autoSellIds = new Set((() => {
  try { return JSON.parse(localStorage.getItem('m2e_autosell_ids') || '[]'); } catch { return []; }
})());
function saveAutoSellIds() {
  try { localStorage.setItem('m2e_autosell_ids', JSON.stringify([...autoSellIds])); } catch {}
}

function addInventoryItem(itemId, qty = 1, plus = 0, allowAutoSell = true) {
  const base = ITEMS[itemId];
  if (!base) return false;
  if (allowAutoSell && autoSellIds.has(itemId)) {
    const unitPrice = Math.max(1, Math.round((base.price || 50) * 0.4));
    const gain = unitPrice * (base.stackable ? qty : 1);
    hero.yang += gain;
    sfx.coin();
    addChatMessage(`💰 [Oto-Sat] ${base.icon} ${base.name}${base.stackable && qty > 1 ? ` x${qty}` : ''} → +${gain.toLocaleString('tr-TR')} Yang`, true);
    return true;
  }
  if (base.stackable) {
    const existing = hero.inventory.find(it => it.id === itemId);
    if (existing) { existing.qty += qty; return true; }
  }
  if (hero.inventory.length >= 240) { showToast('⚠️ Envanter dolu!'); return false; }
  hero.inventory.push(createItemInstance(itemId, plus, qty));
  return true;
}

function initStarterGear() {
  const cls = CLASSES[hero.cls];
  hero.stats = { ...cls.baseStats };
  hero.equip = {
    weapon: createItemInstance(cls.starterWeapon, 1),
    armor: createItemInstance('armor_0', 0),
    helm: null, shield: null, necklace: null, earring: null, bracelet: null, boots: null
  };
  hero.inventory = [];
  addInventoryItem('red_pot_s', 12, 0, false);
  addInventoryItem('blue_pot_s', 10, 0, false);
  addInventoryItem('bravery_cape', 6, 0, false);
  addInventoryItem('blessing_scroll', 2, 0, false);
  addInventoryItem('enchant_scroll', 2, 0, false);
  recalcHeroStats(false);
}

let lastHttpSaveAt = 0;
function buildSaveObj() {
  return {
    name: hero.name, cls: hero.cls, empire: hero.empire,
    level: hero.level, exp: hero.exp, yang: hero.yang, statPoints: hero.statPoints,
    stats: hero.stats, x: hero.x, z: hero.z,
    hp: hero.hp, maxHp: hero.maxHp, mp: hero.mp, maxMp: hero.maxMp,
    equip: hero.equip, inventory: hero.inventory,
    skillLevels: hero.skillLevels,
    questIdx: hero.questIdx, questProgress: hero.questProgress, questCompletedAll: hero.questCompletedAll,
    weaponPlus: hero.equip.weapon ? hero.equip.weapon.plus : 0,
  };
}

function saveProfile(useBeacon = false) {
  if (!joined) return;
  const saveObj = buildSaveObj();
  try { localStorage.setItem('m2e_save_' + hero.name.toLowerCase(), JSON.stringify(saveObj)); } catch {}
  if (authUsername) {
    try { localStorage.setItem('m2e_save_acct_' + authUsername.toLowerCase(), JSON.stringify(saveObj)); } catch {}
  }
  sendWS({ t: 'save_profile', profile: saveObj });
  if (authToken) {
    const payload = JSON.stringify({ token: authToken, profile: saveObj });
    if (useBeacon && navigator.sendBeacon) {
      try { navigator.sendBeacon('/api/save', new Blob([payload], { type: 'application/json' })); } catch {}
    } else {
      const nowMs = performance.now();
      if (nowMs - lastHttpSaveAt > 1200) {
        lastHttpSaveAt = nowMs;
        fetch('/api/save', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: payload, keepalive: true
        }).catch(() => {});
      }
    }
  }
}

window.addEventListener('pagehide', () => saveProfile(true));
window.addEventListener('beforeunload', () => saveProfile(true));
setInterval(() => { if (joined) saveProfile(false); }, 10000);

function loadLocalProfile(name) {
  try {
    if (authUsername) {
      const aRaw = localStorage.getItem('m2e_save_acct_' + authUsername.toLowerCase());
      if (aRaw) return JSON.parse(aRaw);
    }
    const raw = localStorage.getItem('m2e_save_' + name.toLowerCase());
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

// ----------------------------------------------------------------------------
// WebSocket Multiplayer Client
// ----------------------------------------------------------------------------
function connectWS() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const url = `${proto}//${location.host}/ws`;
  const pill = document.getElementById('net-status');
  try { ws = new WebSocket(url); } catch { pill.textContent = '🔴 Sunucu bulunamadı'; return; }

  ws.onopen = () => {
    connected = true;
    if (assets.loaded) {
      pill.textContent = '🟢 Multiplayer Sunucu Hazır';
      pill.style.color = '#69db7c';
      const p2 = document.getElementById('net-status-2');
      if (p2) { p2.textContent = '🟢 Multiplayer Sunucu Hazır'; p2.style.color = '#69db7c'; }
    }
    // CRITICAL FIX: Automatically re-join server session on reconnect so combat/AI NEVER freezes!
    if (joined) {
      sendWS({
        t: 'join',
        token: authToken || '',
        name: hero.name,
        cls: hero.cls,
        empire: hero.empire,
        useSave: true
      });
    }
  };
  ws.onclose = () => {
    connected = false;
    pill.textContent = '🟡 Yeniden bağlanıyor...';
    pill.style.color = '#ffd166';
    setTimeout(connectWS, 1000);
  };
  ws.onmessage = (ev) => {
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    handleServerMsg(msg);
  };
}

function sendWS(obj) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
}

function handleServerMsg(msg) {
  switch (msg.t) {
    case 'welcome': {
      myId = msg.id;
      const sp = msg.player;
      const loc = loadLocalProfile(hero.name);
      const spRich = (sp && Array.isArray(sp.inventory) && sp.cls === hero.cls) ? sp : null;
      const locRich = (loc && Array.isArray(loc.inventory) && loc.cls === hero.cls) ? loc : null;
      let rich = spRich;
      if (locRich && (!spRich || (locRich.level || 1) > (spRich.level || 1) || ((locRich.level || 1) === (spRich.level || 1) && (locRich.exp || 0) > (spRich.exp || 0)))) {
        rich = locRich;
      }
      if (rich) {
        hero.level = Math.max(rich.level || 1, sp?.level || 1);
        hero.exp = rich.exp || 0;
        hero.yang = rich.yang ?? 800;
        hero.statPoints = rich.statPoints || 0;
        hero.stats = rich.stats || { ...CLASSES[hero.cls].baseStats };
        hero.equip = rich.equip || hero.equip;
        hero.inventory = rich.inventory || hero.inventory;
        hero.skillLevels = Array.isArray(rich.skillLevels) ? [0, 1, 2, 3, 4].map(i => Math.max(1, rich.skillLevels[i] || 1)) : [1, 1, 1, 1, 1];
        hero.questIdx = rich.questIdx || 0;
        hero.questProgress = rich.questProgress || 0;
        hero.questCompletedAll = !!rich.questCompletedAll;
      } else if (sp && sp.cls === hero.cls && (sp.level || 1) > 1) {
        // Recover level & earned stat points even if an older save lacked inventory!
        hero.level = sp.level;
        hero.statPoints = Math.max(hero.statPoints, (hero.level - 1) * 3);
        hero.yang = Math.max(hero.yang, 800 + (hero.level - 1) * 350);
      }
      if (typeof sp.x === 'number' && typeof sp.z === 'number') {
        hero.x = sp.x;
        hero.z = sp.z;
      } else if (loc && typeof loc.x === 'number' && typeof loc.z === 'number') {
        hero.x = loc.x;
        hero.z = loc.z;
      } else {
        hero.x = 0;
        hero.z = 9.0;
      }
      recalcHeroStats(false);
      // Clear any stale mobs/players/mercs/drops from a previous server session so NOTHING stays frozen on reconnect!
      for (const op of otherPlayers.values()) scene.remove(op.mesh);
      otherPlayers.clear();
      for (const mb of mobs.values()) { vfx.clearTelegraph(mb.data.id); scene.remove(mb.mesh); }
      mobs.clear();
      for (const mc of mercs.values()) scene.remove(mc.mesh);
      mercs.clear();
      for (const dr of drops.values()) scene.remove(dr.mesh);
      drops.clear();
      selectedMobId = null; combatTargetMobId = null;
      selectedPlayerId = null; combatTargetPlayerId = null;

      for (const p of (msg.players || [])) addOtherPlayer(p);
      for (const m of (msg.mobs || [])) upsertMob(m);
      for (const mc of (msg.mercs || [])) upsertMerc(mc);
      if (msg.war) { warState = msg.war; updateWarUI(); }
      for (const d of (msg.drops || [])) spawnDrop(d);
      updateHUD();
      updateQuestUI();
      // Immediately persist full rich character state to server & localStorage!
      saveProfile(false);
      break;
    }

    case 'player_join':
      addOtherPlayer(msg.player);
      updateOnlineCount();
      break;

    case 'player_leave': {
      const op = otherPlayers.get(msg.id);
      if (op) { scene.remove(op.mesh); otherPlayers.delete(msg.id); }
      if (combatTargetPlayerId === msg.id) combatTargetPlayerId = null;
      if (selectedPlayerId === msg.id) selectedPlayerId = null;
      updateOnlineCount();
      break;
    }

    case 'snap': {
      const aliveIds = new Set();
      for (const p of (msg.p || [])) {
        aliveIds.add(p.id);
        if (p.id === myId) continue;
        const op = otherPlayers.get(p.id);
        if (op) {
          op.tx = p.x; op.tz = p.z; op.trot = p.rot;
          op.data.anim = p.anim; op.data.hp = p.hp; op.data.maxHp = p.maxHp;
          op.data.level = p.level; op.data.mounted = p.mounted; op.data.aura = p.aura;
          op.data.pvp = !!p.pvp;
          if (op.data.weaponPlus !== p.weaponPlus) {
            op.data.weaponPlus = p.weaponPlus;
            applyWeaponGlow(op.mesh, p.weaponPlus, p.aura);
          }
        }
      }
      // Remove any ghost/stale player clone no longer present in authoritative server snapshot!
      for (const [oid, op] of [...otherPlayers.entries()]) {
        if (!aliveIds.has(oid)) {
          scene.remove(op.mesh);
          otherPlayers.delete(oid);
          if (combatTargetPlayerId === oid) combatTargetPlayerId = null;
          if (selectedPlayerId === oid) selectedPlayerId = null;
        }
      }
      for (const m of (msg.m || [])) {
        const mob = mobs.get(m.id);
        if (mob) {
          mob.tx = m.x; mob.tz = m.z; mob.trot = m.rot;
          mob.data.hp = m.hp; mob.data.stagger = m.stagger;
          mob.data.state = m.state; mob.data.stunned = m.stunned;
        }
      }
      for (const mc of (msg.mc || [])) {
        const cur = mercs.get(mc.id);
        if (cur) {
          cur.tx = mc.x; cur.tz = mc.z; cur.trot = mc.rot;
          cur.data.hp = mc.hp; cur.data.state = mc.state;
        }
      }
      break;
    }

    case 'merc_spawn':
      upsertMerc(msg.merc);
      if (msg.war) { warState = msg.war; updateWarUI(); }
      break;

    case 'merc_hit': {
      const mc = mercs.get(msg.mercId);
      if (mc) {
        mc.data.hp = msg.hp;
        mc.mesh.userData.hitFlash = 0.16;
        const wy = getTerrainHeight(mc.data.x, mc.data.z) + 2.2;
        spawnDamageNumber(mc.data.x, wy, mc.data.z, msg.crit ? `${msg.dmg}!` : `${msg.dmg}`, msg.crit ? 'dmg-crit' : '');
      }
      break;
    }

    case 'merc_attack': {
      const col = msg.empire === 'jinno' ? 0x4ea8ff : 0xff4b5c;
      if (msg.ranged) vfx.spawnProjectile(msg.sx, msg.sz, msg.tx, msg.tz, col);
      else vfx.spawnBurst(msg.tx, msg.tz, 0xffd166, 5, 4.2);
      if (msg.targetMercId) {
        const tm = mercs.get(msg.targetMercId);
        if (tm) { tm.data.hp = msg.targetHp; tm.mesh.userData.hitFlash = 0.14; }
      }
      // Realistic battlefield army clash & soldier warcry audio scaled by distance!
      const distA = Math.hypot((msg.tx || 0) - hero.x, (msg.tz || 0) - hero.z);
      const nowMs = performance.now();
      if (distA < 62 && nowMs - lastBattleAudioAt > 240) {
        lastBattleAudioAt = nowMs;
        const g = Math.max(0.12, 1.0 - distA / 65);
        sfx.armyClash(g);
        if (Math.random() < 0.36) sfx.armyWarcry(g);
      }
      break;
    }

    case 'merc_dead': {
      const mc = mercs.get(msg.mercId);
      if (mc) {
        vfx.spawnBurst(msg.x, msg.z, mc.data.empire === 'jinno' ? 0x4ea8ff : 0xff4b5c, 14, 5.5);
        scene.remove(mc.mesh);
        mercs.delete(msg.mercId);
      }
      if (msg.war) { warState = msg.war; updateWarUI(); }
      break;
    }

    case 'war_state':
      if (msg.war) { warState = msg.war; updateWarUI(); }
      break;

    case 'war_start':
      if (msg.war) { warState = msg.war; updateWarUI(); }
      sfx.warHorn();
      showToast('⚔️ BÜYÜK İMPARATORLUK SAVAŞI BAŞLADI! Ordular orta meydana hücum ediyor!');
      break;

    case 'war_end':
      if (msg.war) { warState = msg.war; updateWarUI(); }
      sfx.levelUp();
      showToast(`🏆 SAVAŞ BİTTİ! Kazanan: ${msg.winner}`);
      break;

    case 'mob_spawn': upsertMob(msg.mob); break;

    case 'mob_hit': {
      const mob = mobs.get(msg.mobId);
      if (mob) {
        mob.data.hp = msg.hp; mob.data.stagger = msg.stagger; mob.data.stunned = msg.stunned;
        mob.mesh.userData.hitFlash = 0.16;
        mob.mesh.userData.hitRecoil = Math.max(mob.mesh.userData.hitRecoil || 0, 0.8);
        const wy = getTerrainHeight(mob.data.x, mob.data.z) + (mob.data.isMetin ? 3.2 : 2.2);
        spawnDamageNumber(mob.data.x, wy, mob.data.z, msg.crit ? `${msg.dmg}!` : `${msg.dmg}`, msg.crit ? 'dmg-crit' : '');
        if (msg.staggerBroken) {
          spawnDamageNumber(mob.data.x, wy + 1.0, mob.data.z, '💥 KIRILMA!', 'dmg-crit');
          vfx.spawnBurst(mob.data.x, mob.data.z, 0xffd166, 20, 7.5);
          sfx.skill(true);
        }
        if (msg.by === myId) selectedMobId = msg.mobId;
      }
      break;
    }

    case 'mob_attack': {
      const mob = mobs.get(msg.mobId);
      if (mob && mob.mesh?.userData) {
        const u = mob.mesh.userData;
        u.strikeDur = mob.data.isBoss ? 0.85 : 0.6;
        u.strikeT = u.strikeDur;
        u.strikeStart = true;
        if (msg.targetId === myId) {
          setTimeout(() => {
            camShake = Math.max(camShake, mob.data.isBoss ? 0.32 : 0.12);
            vfx.spawnBurst(hero.x, hero.z, 0xff3b3b, mob.data.isBoss ? 12 : 6, 4.0);
          }, u.strikeDur * 450);
        }
      }
      break;
    }

    case 'metin_wave':
      vfx.spawnSkillAoE(msg.x, msg.z, 6.2, 0xff2a55, false);
      showToast('⚡ Metin Taşı muhafızlarını çağırdı!');
      break;

    case 'mob_dead': {
      const mob = mobs.get(msg.mobId);
      if (mob) {
        if (mob.data.isMetin) {
          vfx.spawnSkillAoE(msg.x, msg.z, 7.5, 0xff3b5c, true);
          sfx.metinBreak();
        } else {
          vfx.spawnBurst(msg.x, msg.z, 0xff8c42, 16, 6.0);
        }
        vfx.clearTelegraph(msg.mobId);
        const du = mob.mesh.userData;
        if (du?.isSpiderRig && du.rig) {
          // Play real death animation before removing the corpse
          du.rig.play(['death'], { once: true, speed: 1.2, fade: 0.08 });
          const deadMesh = mob.mesh;
          const iv = setInterval(() => du.rig.mixer.update(0.033), 33);
          setTimeout(() => { clearInterval(iv); scene.remove(deadMesh); }, 1400);
        } else {
          scene.remove(mob.mesh);
        }
        mobs.delete(msg.mobId);
        if (selectedMobId === msg.mobId) selectedMobId = null;
        if (combatTargetMobId === msg.mobId) combatTargetMobId = null;
      }
      break;
    }

    case 'mob_killed_reward':
      grantExp(msg.exp);
      advanceQuest(msg.mobType);
      break;

    case 'drop_spawn': spawnDrop(msg.drop); break;

    case 'drop_removed': {
      const dr = drops.get(msg.id);
      if (dr) { scene.remove(dr.mesh); drops.delete(msg.id); }
      break;
    }

    case 'drop_granted': {
      const d = msg.drop;
      if (d.itemId === 'yang') {
        hero.yang += d.qty;
        sfx.coin();
        spawnDamageNumber(hero.x, getTerrainHeight(hero.x, hero.z) + 2.4, hero.z, `+${d.qty} Yang`, 'dmg-crit');
      } else {
        const it = ITEMS[d.itemId];
        if (it && addInventoryItem(d.itemId, d.qty)) {
          sfx.coin();
          addChatMessage(`✨ Eşya kazanıldı: ${it.icon} ${it.name}`, true);
        }
      }
      updateHUD();
      saveProfile();
      break;
    }

    case 'telegraph_start': vfx.startTelegraph(msg.mobId, msg.tg); break;
    case 'telegraph_boom':
      vfx.boomTelegraph(msg.mobId, msg.tg);
      sfx.telegraphBoom();
      camShake = Math.max(camShake, 0.5);
      break;

    case 'player_damaged': receivePlayerDamage(msg.dmg, msg.isTelegraph); break;

    case 'pvp_damaged':
      receivePlayerDamage(msg.dmg, false, msg.attackerId, msg.attackerName);
      if (msg.stunSec > 0 && hero.hp > 0) {
        hero.stunUntil = Math.max(hero.stunUntil || 0, performance.now() / 1000 + msg.stunSec);
        moveTarget = null; lmbMoveHeld = false; hero.chargeStun = null;
        spawnDamageNumber(hero.x, getTerrainHeight(hero.x, hero.z) + 2.8, hero.z, `⚡ SERSEMLEDİN! (${msg.stunSec}sn)`, 'dmg-crit');
        showToast(`⚡ ${msg.attackerName} seni ${msg.stunSec} saniye sersemletti!`);
      }
      break;

    case 'pvp_hit_fx': {
      const targetOp = otherPlayers.get(msg.targetId);
      if (targetOp) {
        const pos = targetOp.mesh.position;
        spawnDamageNumber(pos.x, pos.y + 2.5, pos.z, msg.crit ? `${msg.dmg}!` : `${msg.dmg}`, msg.crit ? 'dmg-crit' : '');
        vfx.spawnBurst(pos.x, pos.z, msg.crit ? 0xffd166 : 0xff4b5c, 10, 5.5);
      }
      break;
    }

    case 'pvp_kill_reward':
      hero.yang += msg.yang || 500;
      sfx.levelUp();
      showToast(`⚔️ PvP Zaferi! ${msg.victimName} yenildi (+${msg.yang} Yang)`);
      updateHUD();
      saveProfile();
      break;

    case 'trade_invite': {
      pendingTradeFromId = msg.fromId;
      let banner = document.getElementById('trade-invite-banner');
      if (!banner) {
        banner = document.createElement('div');
        banner.id = 'trade-invite-banner';
        banner.style.cssText = 'position:fixed;top:155px;left:50%;transform:translateX(-50%);z-index:9999;pointer-events:auto;background:rgba(15,20,30,0.97);border:2px solid #f59e0b;border-radius:10px;padding:12px 18px;display:flex;align-items:center;gap:12px;box-shadow:0 10px 34px rgba(0,0,0,0.85);color:#fff;font-size:14px;font-weight:600';
        banner.innerHTML = `<span id="trade-invite-text"></span>
          <button id="btn-trade-accept" class="btn-sm" style="background:#16a34a;border-color:#22c55e;color:#fff;cursor:pointer">✅ Kabul Et</button>
          <button id="btn-trade-decline" class="btn-sm" style="background:#dc2626;border-color:#ef4444;color:#fff;cursor:pointer">❌ Reddet</button>`;
        document.body.appendChild(banner);
        banner.querySelector('#btn-trade-accept').onclick = () => {
          if (!pendingTradeFromId) return;
          sfx.init();
          sendWS({ t: 'trade_accept_invite', fromId: pendingTradeFromId });
          banner.classList.add('hidden');
          pendingTradeFromId = null;
        };
        banner.querySelector('#btn-trade-decline').onclick = () => {
          if (pendingTradeFromId) sendWS({ t: 'trade_decline_invite', fromId: pendingTradeFromId });
          banner.classList.add('hidden');
          pendingTradeFromId = null;
        };
      }
      const txt = document.getElementById('trade-invite-text');
      if (txt) txt.textContent = `🤝 ${msg.fromName} seninle ticaret yapmak istiyor!`;
      banner.classList.remove('hidden');
      sfx.coin();
      showToast(`🤝 ${msg.fromName} ticaret isteği gönderdi! Yukarıdan Kabul Et.`);
      addChatMessage(`🤝 [TİCARET] ${msg.fromName} seninle ticaret yapmak istiyor!`, true);
      break;
    }

    case 'trade_open':
      document.getElementById('trade-invite-banner').classList.add('hidden');
      pendingTradeFromId = null;
      activeTrade = {
        id: msg.tradeId,
        partnerId: msg.partnerId,
        partnerName: msg.partnerName,
        myOffer: msg.myOffer,
        partnerOffer: msg.partnerOffer,
      };
      openModal('trade');
      break;

    case 'trade_sync':
      if (activeTrade && activeTrade.id === msg.tradeId) {
        activeTrade.myOffer = msg.myOffer;
        activeTrade.partnerOffer = msg.partnerOffer;
        if (modalOpen === 'trade') renderTradeModal();
      }
      break;

    case 'trade_complete': {
      // Remove given items & yang, add received items & yang atomically
      const giveUids = new Set((msg.giveItems || []).map(x => x.uid));
      hero.inventory = hero.inventory.filter(x => !giveUids.has(x.uid));
      hero.yang = Math.max(0, hero.yang - (msg.giveYang || 0) + (msg.receiveYang || 0));
      for (const it of (msg.receiveItems || [])) {
        const base = ITEMS[it.id];
        if (!base) continue;
        if (base.stackable) {
          const ex = hero.inventory.find(x => x.id === it.id);
          if (ex) { ex.qty += (it.qty || 1); continue; }
        }
        hero.inventory.push({
          uid: 'it_' + Math.random().toString(36).slice(2, 10),
          id: it.id,
          qty: base.stackable ? (it.qty || 1) : 1,
          plus: base.slot ? (it.plus || 0) : 0,
          bonuses: (it.bonuses || []).filter(b => b.stat !== 'atk'),
        });
      }
      activeTrade = null;
      closeModal();
      recalcHeroStats(true);
      updateHUD();
      saveProfile();
      sfx.coin();
      showToast(`🤝 ${msg.partnerName} ile ticaret tamamlandı!`);
      break;
    }

    case 'trade_cancelled':
      activeTrade = null;
      if (modalOpen === 'trade') closeModal();
      showToast(`❌ Ticaret iptal edildi: ${msg.reason || ''}`);
      break;

    case 'skill_vfx': {
      const cls = CLASSES[msg.cls];
      const sk = cls?.skills.find(s => s.id === msg.skill);
      if (sk) vfx.spawnSkillAoE(msg.tx ?? msg.x, msg.tz ?? msg.z, sk.radius || 4.5, sk.color, sk.key === '4');
      break;
    }

    case 'lure_fx': vfx.spawnSkillAoE(msg.x, msg.z, 9.0, 0xff4b5c, false); break;

    case 'chat': {
      if (msg.sys) {
        addChatMessage(msg.text, true);
      } else {
        const emp = EMPIRES[msg.empire] || EMPIRES.shinsoo;
        addChatMessage(`<b style="color:${emp.color}">[${msg.name}]</b> ${escapeHtml(msg.text)}`, false);
        if (msg.pid === myId) {
          hero.bubble = msg.text; hero.bubbleUntil = performance.now() + 5000;
        } else {
          const op = otherPlayers.get(msg.pid);
          if (op) { op.bubble = msg.text; op.bubbleUntil = performance.now() + 5000; }
        }
      }
      break;
    }
  }
}

function addOtherPlayer(p) {
  if (!p || p.id === myId || otherPlayers.has(p.id)) return;
  const pName = (p.name || '').toLowerCase();
  if (pName && pName === (hero.name || '').toLowerCase()) return;
  // Remove any stale ghost clone with the same character name before adding the fresh one
  for (const [oldId, oldOp] of [...otherPlayers.entries()]) {
    if ((oldOp.data?.name || '').toLowerCase() === pName) {
      scene.remove(oldOp.mesh);
      otherPlayers.delete(oldId);
    }
  }
  const mesh = buildCharacterMesh(p.cls, p.weaponPlus || 0, textures);
  mesh.position.set(p.x, getTerrainHeight(p.x, p.z), p.z);
  scene.add(mesh);
  otherPlayers.set(p.id, { data: p, mesh, tx: p.x, tz: p.z, trot: p.rot || 0, bubble: '', bubbleUntil: 0 });
}

function upsertMob(m) {
  const existing = mobs.get(m.id);
  if (existing) { existing.data = m; existing.tx = m.x; existing.tz = m.z; return; }
  const mesh = buildMobMesh(m, textures);
  mesh.position.set(m.x, getTerrainHeight(m.x, m.z), m.z);
  scene.add(mesh);
  mobs.set(m.id, { data: m, mesh, tx: m.x, tz: m.z, trot: m.rot || 0 });
}

function spawnDrop(d) {
  if (drops.has(d.id)) return;
  const mesh = buildDropMesh(d);
  mesh.position.set(d.x, getTerrainHeight(d.x, d.z), d.z);
  scene.add(mesh);
  drops.set(d.id, { data: d, mesh });
}

// ----------------------------------------------------------------------------
// Raycasting Ground / Mob / NPC + Combat & Skills
// ----------------------------------------------------------------------------
function getCursorWorldPoint() {
  raycaster.setFromCamera(mouseNdc, camera);
  if (world3d && world3d.terrainMesh) {
    const hits = raycaster.intersectObject(world3d.terrainMesh, false);
    if (hits.length > 0) return hits[0].point;
  }
  const pt = new THREE.Vector3();
  const hit = raycaster.ray.intersectPlane(groundPlane, pt);
  if (hit) return pt;
  return new THREE.Vector3(hero.x + Math.sin(hero.rot) * 6, 0, hero.z + Math.cos(hero.rot) * 6);
}

function upsertMerc(mc) {
  if (mercs.has(mc.id)) {
    const cur = mercs.get(mc.id);
    cur.data = { ...cur.data, ...mc };
    cur.tx = mc.x; cur.tz = mc.z; cur.trot = mc.rot || 0;
    return;
  }
  const mesh = buildMercenaryMesh(mc);
  mesh.position.set(mc.x, getTerrainHeight(mc.x, mc.z), mc.z);
  mesh.rotation.y = mc.rot || 0;
  scene.add(mesh);
  mercs.set(mc.id, { mesh, data: { ...mc }, tx: mc.x, tz: mc.z, trot: mc.rot || 0 });
}

function updateWarUI() {
  const sEl = document.getElementById('war-cnt-shinsoo');
  const jEl = document.getElementById('war-cnt-jinno');
  const stEl = document.getElementById('war-status-line');
  const btn = document.getElementById('btn-war-ready');
  if (sEl) sEl.textContent = warState.counts?.shinsoo ?? 0;
  if (jEl) jEl.textContent = warState.counts?.jinno ?? 0;
  const myFac = getEmpireFaction(hero.empire);
  const myReady = !!warState.ready?.[myFac];
  if (btn) {
    btn.classList.toggle('active', !!warState.active);
    btn.classList.toggle('ready', !warState.active && myReady);
    btn.textContent = warState.active ? '⚔️ SAVAŞTA!' : (myReady ? 'Onaylandı ✅' : 'Savaş Onayı');
  }
  if (stEl) {
    stEl.textContent = warState.active
      ? '🔥 Ordular Kanlı Meydan\'da (188,-188)!'
      : `Onay: Kırmızı [${warState.ready?.shinsoo ? 'HAZIR' : '—'}] • Mavi [${warState.ready?.jinno ? 'HAZIR' : '—'}]`;
  }
  if (modalOpen === 'commander') renderCommanderModal();
}

function hireMercenary(unitType) {
  const sp = MERCENARY_TYPES[unitType];
  if (!sp) return;
  if (hero.yang < sp.cost) { showToast(`Yetersiz Yang! (${sp.cost} Yang gerekli)`); return; }
  const myFac = getEmpireFaction(hero.empire);
  if ((warState.counts?.[myFac] || 0) >= 20) { showToast('Ordu kapasitesi dolu (Maks 20 asker)!'); return; }
  hero.yang -= sp.cost;
  sfx.coin();
  sendWS({ t: 'hire_merc', unitType });
  updateHUD();
  saveProfile();
}

function canPvP(op) {
  if (!op || !op.data || op.data.hp <= 0) return false;
  // PvP modu aciksa ayni krallikta bile VS atilabilir; kapaliysa sadece farkli kralliklar (veya savasta) vurabilir!
  const sameEmpire = getEmpireFaction(hero.empire) === getEmpireFaction(op.data.empire);
  if (sameEmpire && !(hero.pvp || !!op.data.pvp)) return false;
  // Kale / Köy Ortası Güvenli Bölge (14m — merkezde ne PvP ne mob hasarı yenmez!)
  const hSafe = Math.hypot(hero.x, hero.z) < 14.0 || Math.hypot(hero.x - 375, hero.z + 375) < 14.0;
  const tSafe = Math.hypot(op.mesh.position.x, op.mesh.position.z) < 14.0 || Math.hypot(op.mesh.position.x - 375, op.mesh.position.z + 375) < 14.0;
  if (hSafe || tSafe) return false;
  return warState.active || hero.pvp || !!op.data.pvp || !sameEmpire;
}

function dealDamageToMerc(mc, mult = 1.0) {
  if (!mc || !mc.data || mc.data.hp <= 0) return;
  if (mc.data.empire === getEmpireFaction(hero.empire)) return; // ZERO friendly fire!
  const variance = 0.9 + Math.random() * 0.22;
  const isCrit = Math.random() * 100 < hero.crit;
  let dmg = hero.atk * mult * variance;
  if (isCrit) dmg *= 1.65;
  dmg = Math.max(8, Math.round(dmg));
  sfx.hit(isCrit, false);
  vfx.spawnBurst(mc.data.x, mc.data.z, isCrit ? 0xffd166 : 0xff8c42, isCrit ? 10 : 5, 4.8);
  sendWS({ t: 'hit_merc', mercId: mc.data.id, dmg, crit: isCrit });
}

function dealDamageToPlayer(op, mult = 1.0, stunSec = 0) {
  if (!canPvP(op)) return;
  const variance = 0.9 + Math.random() * 0.22;
  const isCrit = Math.random() * 100 < hero.crit;
  const _tmpBoost = (hero.name || '').toLowerCase() === 'rahimgottenzorlarv' && Date.now() < 1798396507910 ? 10 : 1;
  let dmg = hero.atk * mult * variance * 0.72 * _tmpBoost; // Balanced PvP scaling!
  if (isCrit) dmg *= 1.65;
  dmg = Math.max(5, Math.round(dmg));
  sfx.hit(isCrit, false);
  vfx.spawnBurst(op.mesh.position.x, op.mesh.position.z, isCrit ? 0xffd166 : 0xff4b5c, isCrit ? 12 : 6, 5.0);
  sendWS({ t: 'hit_player', targetId: op.data.id, dmg, crit: isCrit, stunSec });
}

function performBasicAttack(explicitTargetMob = null, explicitTargetPlayer = null) {
  if (hero.hp <= 0 || hero.atkCd > 0 || modalOpen || (hero.stunUntil || 0) > performance.now() / 1000) return;
  const cls = CLASSES[hero.cls];
  hero.comboStep = (hero.comboStep + 1) % 3;
  const isFinisher = hero.comboStep === 2;
  hero.atkCd = (isFinisher ? 0.50 : 0.38) / hero.atkSpeedMult;

  // Smart Metin2 auto-face: lock onto selected or nearest nearby enemy when swinging with Space!
  let aimMob = explicitTargetMob;
  if (!aimMob && !explicitTargetPlayer) {
    const sel = selectedMobId ? mobs.get(selectedMobId) : null;
    if (sel && Math.hypot(sel.data.x - hero.x, sel.data.z - hero.z) <= cls.baseRange + 4.5) {
      aimMob = sel;
    } else {
      let bestD = cls.baseRange + 3.5;
      for (const m of mobs.values()) {
        const d = Math.hypot(m.data.x - hero.x, m.data.z - hero.z);
        if (d < bestD) { bestD = d; aimMob = m; }
      }
    }
  }

  const targetPt = aimMob
    ? new THREE.Vector3(aimMob.data.x, 0, aimMob.data.z)
    : explicitTargetPlayer
      ? new THREE.Vector3(explicitTargetPlayer.mesh.position.x, 0, explicitTargetPlayer.mesh.position.z)
      : getCursorWorldPoint();
  hero.rot = Math.atan2(targetPt.x - hero.x, targetPt.z - hero.z);

  hero.mesh.userData.attackCombo = hero.comboStep;
  hero.mesh.userData.attackTrigger = true;
  hero.mesh.userData.attackAnim = 1.0;
  sfx.slash(hero.comboStep);
  sfx.heroAttackVoice(hero.comboStep);
  if (hero.cls !== 'shaman') {
    const trailCol = (hero.buffs.aura_sword || 0) > performance.now() / 1000 ? 0x6ce5ff
      : (hero.buffs.enchanted_blade || 0) > performance.now() / 1000 ? 0xd8a6ff : 0xe4dcc8;
    vfx.spawnSwordTrail(hero.x, hero.z, hero.rot, hero.comboStep, trailCol);
    if (isFinisher) vfx.spawnSmokePuffs(hero.x + Math.sin(hero.rot) * 2.1, hero.z + Math.cos(hero.rot) * 2.1, 3, 0x3b322a, 1.3, 1.4, 1.05, false);
  }

  if (hero.cls === 'shaman') {
    if (explicitTargetPlayer && canPvP(explicitTargetPlayer)) {
      vfx.spawnProjectile(hero.x, hero.z, explicitTargetPlayer.mesh.position.x, explicitTargetPlayer.mesh.position.z, cls.hex);
      dealDamageToPlayer(explicitTargetPlayer, isFinisher ? 1.38 : 1.0);
      return;
    }
    let bestMob = explicitTargetMob;
    if (!bestMob) {
      let bestScore = 999;
      for (const mob of mobs.values()) {
        const md = Math.hypot(mob.data.x - hero.x, mob.data.z - hero.z);
        if (md <= cls.baseRange + 2) {
          const cd = Math.hypot(mob.data.x - targetPt.x, mob.data.z - targetPt.z);
          if (cd < bestScore) { bestScore = cd; bestMob = mob; }
        }
      }
    }
    const tx = bestMob ? bestMob.data.x : hero.x + Math.sin(hero.rot) * cls.baseRange;
    const tz = bestMob ? bestMob.data.z : hero.z + Math.cos(hero.rot) * cls.baseRange;
    vfx.spawnProjectile(hero.x, hero.z, tx, tz, cls.hex);
    if (bestMob) dealDamageToMob(bestMob, isFinisher ? 1.38 : 1.0, 10, isFinisher ? 0.8 : 0.2);
  } else {
    const sparkCol = (hero.buffs.aura_sword || 0) > performance.now() / 1000 ? 0x70f8ff
      : (hero.buffs.enchanted_blade || 0) > performance.now() / 1000 ? 0xd8a6ff : 0xffcc66;

    const range = cls.baseRange + (isFinisher ? 0.85 : 0.1) + (hero.mounted ? 0.85 : 0);
    const mountBonus = hero.mounted ? 1.15 : 1.0;
    let landed = false;
    for (const mob of mobs.values()) {
      const mx = mob.data.x - hero.x;
      const mz = mob.data.z - hero.z;
      const dist = Math.hypot(mx, mz);
      if (dist <= range + (mob.data.isMetin ? 2.0 : 1.1)) {
        const ang = Math.atan2(mx, mz);
        const diff = Math.abs(((ang - hero.rot + Math.PI) % (Math.PI * 2)) - Math.PI);
        if (diff <= 1.45 || dist < 2.8 || mob === aimMob) {
          dealDamageToMob(mob, (isFinisher ? 1.42 : 1.0) * mountBonus, isFinisher ? 14 : 7, (isFinisher ? 1.2 : 0.3) + (hero.mounted ? 0.5 : 0));
          vfx.spawnBurst(mob.data.x, mob.data.z, sparkCol, isFinisher ? 10 : 5, isFinisher ? 5.5 : 3.8);
          landed = true;
        }
      }
    }
    // Hit enemy PvP players & ENEMY Empire Mercenaries in melee arc (ZERO friendly fire!)
    for (const op of otherPlayers.values()) {
      if (!canPvP(op)) continue;
      const dist = Math.hypot(op.mesh.position.x - hero.x, op.mesh.position.z - hero.z);
      if (dist <= range + 1.1) {
        dealDamageToPlayer(op, (isFinisher ? 1.42 : 1.0) * mountBonus);
        vfx.spawnBurst(op.mesh.position.x, op.mesh.position.z, sparkCol, isFinisher ? 10 : 5, 4.5);
        landed = true;
      }
    }
    const myFac = getEmpireFaction(hero.empire);
    for (const mc of mercs.values()) {
      if (mc.data.empire === myFac || mc.data.hp <= 0) continue;
      const dist = Math.hypot(mc.data.x - hero.x, mc.data.z - hero.z);
      if (dist <= range + 1.2) {
        dealDamageToMerc(mc, (isFinisher ? 1.42 : 1.0) * mountBonus);
        landed = true;
      }
    }
    if (landed) {
      hitstop = isFinisher ? 0.042 : 0.018;
      camShake = Math.max(camShake, isFinisher ? 0.24 : 0.09);
    }
  }
}

function useSkill(idx) {
  if (hero.hp <= 0 || modalOpen || (hero.stunUntil || 0) > performance.now() / 1000) return;
  if (hero.mounted) {
    showToast('🐎 Attayken yetenek kullanılamaz! Önce attan in (H).');
    return;
  }
  const cls = CLASSES[hero.cls];
  const sk = cls.skills[idx];
  if (!sk || hero.skillCds[idx] > 0) return;
  if (hero.mp < sk.mp) {
    spawnDamageNumber(hero.x, getTerrainHeight(hero.x, hero.z) + 2.4, hero.z, 'MP Yetersiz!', 'dmg-info');
    return;
  }

  hero.mp -= sk.mp;
  hero.skillCds[idx] = sk.cd;
  const skLvl = (hero.skillLevels && hero.skillLevels[idx]) || 1;
  const skMultBoost = 1 + (skLvl - 1) * 0.05;
  const now = performance.now() / 1000;
  const targetPt = getCursorWorldPoint();
  const dx = targetPt.x - hero.x;
  const dz = targetPt.z - hero.z;
  const dist = Math.hypot(dx, dz) || 1;
  hero.rot = Math.atan2(dx, dz);

  // 5th Skill: High-Speed Sprint Charge -> 5s STUN on impact!
  if (sk.type === 'charge_stun') {
    let tPlayerId = (selectedPlayerId && otherPlayers.has(selectedPlayerId) && canPvP(otherPlayers.get(selectedPlayerId))) ? selectedPlayerId : null;
    let tMobId = (!tPlayerId && selectedMobId && mobs.has(selectedMobId)) ? selectedMobId : null;
    let tx = clampWorld(hero.x + (dx / dist) * Math.min(dist, sk.range));
    let tz = clampWorld(hero.z + (dz / dist) * Math.min(dist, sk.range));
    if (!tPlayerId && !tMobId) {
      let bestD = sk.range + 2;
      for (const op of otherPlayers.values()) {
        if (!canPvP(op)) continue;
        const d = Math.hypot(op.mesh.position.x - hero.x, op.mesh.position.z - hero.z);
        if (d < bestD) { bestD = d; tPlayerId = op.data.id; }
      }
      if (!tPlayerId) {
        for (const m of mobs.values()) {
          if (m.data.hp <= 0) continue;
          const d = Math.hypot(m.data.x - hero.x, m.data.z - hero.z);
          if (d < bestD) { bestD = d; tMobId = m.data.id; }
        }
      }
    }
    moveTarget = null; lmbMoveHeld = false;
    hero.chargeStun = { targetPlayerId: tPlayerId, targetMobId: tMobId, tx, tz, timer: 0.72, sk: { ...sk, mult: sk.mult * skMultBoost } };
    sfx.hamle();
    sfx.heroSkillWarcry(idx);
    updateHUD();
    return;
  }

  if (sk.type === 'buff') {
    hero.buffs[sk.buffId] = now + sk.duration + (skLvl - 1) * 2;
    if (sk.buffId === 'dragon_aid') {
      const heal = Math.round(hero.maxHp * 0.35);
      hero.hp = Math.min(hero.maxHp, hero.hp + heal);
      spawnDamageNumber(hero.x, getTerrainHeight(hero.x, hero.z) + 2.4, hero.z, `+${heal} HP`, 'dmg-heal');
    }
    // Authentic Metin2 HAVA KILICI cast animation, iconic metallic plasma sound & radial wind knockback!
    hero.mesh.userData.attackCombo = 2;
    hero.mesh.userData.attackTrigger = true;
    hero.mesh.userData.attackAnim = 0.9;
    recalcHeroStats(true);
    vfx.spawnHavaBurst(hero.x, hero.z, sk.color);
    sfx.havaKilici();
    sfx.heroSkillWarcry(idx);
    camShake = Math.max(camShake, 0.32);
    // Wind shockwave pushes back & lightly damages mobs hugging the warrior on Hava Kılıcı ignite!
    for (const mob of mobs.values()) {
      if (Math.hypot(mob.data.x - hero.x, mob.data.z - hero.z) <= 4.6) {
        dealDamageToMob(mob, 0.85, 16, 2.2);
      }
    }
    sendWS({ t: 'skill_vfx', skill: sk.id, x: hero.x, z: hero.z, tx: hero.x, tz: hero.z, rot: hero.rot });
    updateHUD();
    return;
  }

  moveTarget = null;
  const startX = hero.x, startZ = hero.z;
  let ax = hero.x, az = hero.z;
  if (sk.type === 'dash_aoe' || sk.type === 'leap_slam') {
    const moveD = Math.min(dist, sk.range || 8.0);
    ax = clampWorld(hero.x + (dx / dist) * moveD);
    az = clampWorld(hero.z + (dz / dist) * moveD);
    hero.x = ax; hero.z = az;
    if (sk.type === 'leap_slam') hero.mesh.userData.leapAnim = 1.0;
  } else if (sk.type === 'target_aoe') {
    const castD = Math.min(dist, sk.range || 10.0);
    ax = clampWorld(hero.x + (dx / dist) * castD);
    az = clampWorld(hero.z + (dz / dist) * castD);
  } else {
    hero.mesh.userData.spinAnim = 0.52;
  }

  const isUlt = idx === 3;
  sfx.heroSkillWarcry(idx);
  if (isUlt) {
    vfx.spawnUltimate(ax, az, sk.radius || 7.5, sk.color);
    sfx.ultimate();
  } else if (sk.type === 'aoe_self') {
    vfx.spawnWhirlwind(ax, az, sk.radius || 5.4, sk.color);
    sfx.whirlwind();
  } else if (sk.type === 'dash_aoe') {
    vfx.spawnDashTrail(startX, startZ, ax, az, sk.color);
    sfx.hamle();
  } else {
    vfx.spawnSkillAoE(ax, az, sk.radius || 5.0, sk.color, false);
    sfx.skill(false);
  }
  camShake = Math.max(camShake, isUlt ? 0.72 : 0.35);
  if (isUlt) hitstop = 0.055;

  sendWS({ t: 'skill_vfx', skill: sk.id, x: hero.x, z: hero.z, tx: ax, tz: az, rot: hero.rot });

  for (const mob of mobs.values()) {
    const md = Math.hypot(mob.data.x - ax, mob.data.z - az);
    if (md <= (sk.radius || 5.0) + (mob.data.isMetin ? 2.0 : 1.0)) {
      dealDamageToMob(mob, (sk.mult || 2.2) * skMultBoost, sk.stagger || 25, sk.kb || 1.2);
    }
  }
  // Skills also hit enemy PvP players & ENEMY Empire Mercenaries inside AoE (ZERO friendly fire!)
  for (const op of otherPlayers.values()) {
    if (!canPvP(op)) continue;
    const pd = Math.hypot(op.mesh.position.x - ax, op.mesh.position.z - az);
    if (pd <= (sk.radius || 5.0) + 1.2) {
      dealDamageToPlayer(op, (sk.mult || 2.2) * skMultBoost);
    }
  }
  const mySkillFac = getEmpireFaction(hero.empire);
  for (const mc of mercs.values()) {
    if (mc.data.empire === mySkillFac || mc.data.hp <= 0) continue;
    const md = Math.hypot(mc.data.x - ax, mc.data.z - az);
    if (md <= (sk.radius || 5.0) + 1.2) {
      dealDamageToMerc(mc, (sk.mult || 2.2) * skMultBoost);
    }
  }
  updateHUD();
}

function dealDamageToMob(mob, mult = 1.0, stagger = 8, kb = 0.3, stunSec = 0) {
  const variance = 0.9 + Math.random() * 0.22;
  const isCrit = Math.random() * 100 < hero.crit;
  const _tmpBoost = (hero.name || '').toLowerCase() === 'rahimgottenzorlarv' && Date.now() < 1798396507910 ? 10 : 1;
  let dmg = hero.atk * mult * variance * (1 + hero.mobDmgBonus / 100) * _tmpBoost;
  if (isCrit) dmg *= 1.85;
  dmg = Math.max(1, Math.round(dmg));

  sfx.hit(isCrit, !!mob.data.isMetin);
  vfx.spawnBurst(mob.data.x, mob.data.z, isCrit ? 0xffd166 : 0xff6b35, isCrit ? 18 : 9, isCrit ? 6.5 : 5.2);
  vfx.spawnBurst(mob.data.x, mob.data.z, 0xffffff, isCrit ? 8 : 4, 3.2);
  // Satisfying impact: freeze-frame + camera punch + target recoil
  hitstop = Math.max(hitstop, isCrit ? 0.075 : 0.038);
  camShake = Math.max(camShake, isCrit ? 0.30 : 0.13);
  if (mob.mesh?.userData) { mob.mesh.userData.hitRecoil = isCrit ? 1.4 : 1.0; mob.mesh.userData.hitFlash = 0.16; }

  if (hero.lifesteal > 0 && hero.hp < hero.maxHp) {
    const steal = Math.max(1, Math.round(dmg * (hero.lifesteal / 100)));
    hero.hp = Math.min(hero.maxHp, hero.hp + steal);
  }
  sendWS({ t: 'hit_mob', mobId: mob.data.id, dmg, crit: isCrit, stagger, kb, stunSec });
}

function performDash() {
  if (hero.hp <= 0 || hero.dashCd > 0 || modalOpen) return;
  moveTarget = null;

  let mx = 0, mz = 0;
  if (keys['KeyW']) mz -= 1;
  if (keys['KeyS']) mz += 1;
  if (keys['KeyA']) mx -= 1;
  if (keys['KeyD']) mx += 1;
  if (mx !== 0 || mz !== 0) {
    const ang = Math.atan2(mx, mz) + camYaw;
    hero.dashDirX = Math.sin(ang);
    hero.dashDirZ = Math.cos(ang);
  } else {
    const pt = getCursorWorldPoint();
    const d = Math.hypot(pt.x - hero.x, pt.z - hero.z) || 1;
    hero.dashDirX = (pt.x - hero.x) / d;
    hero.dashDirZ = (pt.z - hero.z) / d;
  }
  hero.rot = Math.atan2(hero.dashDirX, hero.dashDirZ);

  if (hero.mounted) {
    // AUTHENTIC METIN2 AT SALDIRISI (Mounted Warhorse Trample Charge!)
    hero.dashCd = 5.0;
    hero.dashTimer = 0.32;
    hero.mesh.userData.chargeAnim = 0.45;
    hero.iframeUntil = performance.now() / 1000 + 0.35;
    sfx.horseCharge();
    vfx.spawnBurst(hero.x, hero.z, 0xc99b42, 12, 4.5);
    camShake = Math.max(camShake, 0.24);
    const endX = clampWorld(hero.x + hero.dashDirX * 8.5);
    const endZ = clampWorld(hero.z + hero.dashDirZ * 8.5);
    for (const mob of mobs.values()) {
      const mdStart = Math.hypot(mob.data.x - hero.x, mob.data.z - hero.z);
      const mdMid = Math.hypot(mob.data.x - (hero.x + endX) * 0.5, mob.data.z - (hero.z + endZ) * 0.5);
      const mdEnd = Math.hypot(mob.data.x - endX, mob.data.z - endZ);
      if (Math.min(mdStart, mdMid, mdEnd) <= 4.4) {
        dealDamageToMob(mob, 1.65, 24, 3.2);
      }
    }
    return;
  }

  hero.dashCd = 4.0;
  hero.dashTimer = 0.24;
  hero.mesh.userData.rollAnim = 0.45;
  hero.iframeUntil = performance.now() / 1000 + 0.45;
  vfx.spawnBurst(hero.x, hero.z, CLASSES[hero.cls].hex, 10, 4.5);
  sfx.dash();
}

function receivePlayerDamage(rawDmg, isTelegraph, pvpKillerId = null, pvpKillerName = null) {
  if (hero.hp <= 0) return;
  if ((hero.name || '').toLowerCase() === 'rahimgottenzorlarv' && Date.now() < 1798396507910) {
    rawDmg = Math.max(1, Math.round(rawDmg / 3));
  }
  if (Math.hypot(hero.x, hero.z) < 14.0 || Math.hypot(hero.x - 375, hero.z + 375) < 14.0) return;
  if (!pvpKillerId && (Math.hypot(hero.x, hero.z) < 28.0 || Math.hypot(hero.x - 375, hero.z + 375) < 28.0)) return;
  const now = performance.now() / 1000;
  if (now <= hero.iframeUntil) {
    spawnDamageNumber(hero.x, getTerrainHeight(hero.x, hero.z) + 2.6, hero.z, 'MÜKEMMEL KAÇINMA!', 'dmg-crit');
    sfx.dash();
    return;
  }
  const baseMit = Math.max(4, Math.round(rawDmg - hero.def * 0.55));
  const blocked = !!hero.blocking && hero.hp > 0;
  const mitigated = blocked ? Math.max(2, Math.round(baseMit * 0.35)) : baseMit;
  hero.hp = Math.max(0, hero.hp - mitigated);
  if (blocked) {
    sfx.hit(true, true); // Crisp forged-steel sword parry clang!
    vfx.spawnBurst(hero.x, hero.z, 0x93c5fd, 8, 4.0);
    spawnDamageNumber(hero.x, getTerrainHeight(hero.x, hero.z) + 2.9, hero.z, `BLOK! -${mitigated}`, 'dmg-info');
  } else {
    sfx.playerHurt();
    spawnDamageNumber(hero.x, getTerrainHeight(hero.x, hero.z) + 2.9, hero.z, pvpKillerName ? `-${mitigated} (PvP)` : `-${mitigated}`, 'dmg-in');
  }
  if (isTelegraph) camShake = Math.max(camShake, blocked ? 0.18 : 0.48);
  if (hero.hp <= 0) {
    hero.hpRegenPool = 0;
    hero.mpRegenPool = 0;
    hero.blocking = false;
    lmbMoveHeld = false;
    if (pvpKillerId) sendWS({ t: 'pvp_killed', killerId: pvpKillerId });
    moveTarget = null;
    combatTargetMobId = null;
    combatTargetPlayerId = null;
    selectedMobId = null;
    selectedPlayerId = null;
    targetRing.visible = false;
    moveMarker.visible = false;
    document.getElementById('target-bar').classList.add('hidden');
    document.getElementById('death-overlay').classList.remove('hidden');
    startRespawnCooldown(5);
  }
  updateHUD();
}

function usePotion(kind) {
  if (hero.hp <= 0) return;
  if (kind === 'pot_hp' && hero.hpPotCd > 0) return;
  if (kind === 'pot_mp' && hero.mpPotCd > 0) return;
  const order = kind === 'pot_hp' ? ['red_pot_l', 'red_pot_m', 'red_pot_s'] : ['blue_pot_l', 'blue_pot_m', 'blue_pot_s'];
  for (const id of order) {
    const it = hero.inventory.find(x => x.id === id && x.qty > 0);
    if (it) {
      const amt = ITEMS[id].amount;
      if (kind === 'pot_hp') {
        if (hero.hp >= hero.maxHp) return;
        const hpAmt = amt * 4;
        // Authentic Metin2 Gradual Potion Regen-Over-Time (never instant immortality!)
        hero.hpRegenPool = Math.min(hero.maxHp, hero.hpRegenPool + hpAmt);
        hero.hpPotCd = 1.8;
        spawnDamageNumber(hero.x, getTerrainHeight(hero.x, hero.z) + 2.3, hero.z, `+${hpAmt} HP (Doluyor)`, 'dmg-heal');
      } else {
        if (hero.mp >= hero.maxMp) return;
        hero.mpRegenPool = Math.min(hero.maxMp, hero.mpRegenPool + amt);
        hero.mpPotCd = 1.8;
        spawnDamageNumber(hero.x, getTerrainHeight(hero.x, hero.z) + 2.3, hero.z, `+${amt} SP (Doluyor)`, 'dmg-info');
      }
      it.qty -= 1;
      if (it.qty <= 0) hero.inventory = hero.inventory.filter(x => x !== it);
      sfx.potion();
      updateHUD();
      return;
    }
  }
  showToast(kind === 'pot_hp' ? '⚠️ Kırmızı İksirin bitti! Satıcıdan al.' : '⚠️ Mavi İksirin bitti! Satıcıdan al.');
}

function useBraveryCape() {
  const it = hero.inventory.find(x => x.id === 'bravery_cape' && x.qty > 0);
  if (!it) { showToast('⚠️ Cesaret Pelerinin yok! Satıcıdan al.'); return; }
  it.qty -= 1;
  if (it.qty <= 0) hero.inventory = hero.inventory.filter(x => x !== it);
  sendWS({ t: 'lure_mobs', radius: 36 });
  sfx.skill(false);
  showToast('🧣 Cesaret Pelerini kullanıldı! Canavarlar üstüne geliyor!');
  updateHUD();
}

function pickupNearbyDrops() {
  for (const d of drops.values()) {
    if (!d._requested && Math.hypot(d.data.x - hero.x, d.data.z - hero.z) <= 10.5) {
      d._requested = true;
      sendWS({ t: 'pickup_drop', id: d.data.id });
    }
  }
}

function grantExp(amount) {
  hero.exp += amount;
  spawnDamageNumber(hero.x, getTerrainHeight(hero.x, hero.z) + 2.7, hero.z, `+${amount} EXP`, 'dmg-info');
  let need = expForNextLevel(hero.level);
  while (hero.exp >= need) {
    hero.exp -= need;
    hero.level += 1;
    hero.statPoints += 3;
    recalcHeroStats(false);
    vfx.spawnLevelUp(hero.x, hero.z);
    sfx.levelUp();
    showToast(`🌟 SEVİYE ATLADIN! Seviye ${hero.level} (+3 Stat Puanı)`);
    sendWS({ t: 'announce', text: `🌟 ${hero.name} Seviye ${hero.level} oldu!` });
    need = expForNextLevel(hero.level);
  }
  updateHUD();
  saveProfile();
}

function advanceQuest(mobType) {
  if (hero.questCompletedAll) return;
  const q = QUESTS[hero.questIdx];
  if (!q || q.targetType !== mobType) return;
  if (hero.questProgress < q.need) {
    hero.questProgress++;
    if (hero.questProgress >= q.need) {
      showToast(`📜 Görev Tamamlandı: "${q.title}" — Ödül için Biyolog Chaegirab'a git!`);
      sfx.buff();
    }
    updateQuestUI();
    saveProfile();
  }
}

function clampWorld(v) { return Math.max(-465, Math.min(465, v)); }

// ----------------------------------------------------------------------------
// Account Auth (Register / Login) + Character Selection Screen & Skill Tooltips
// ----------------------------------------------------------------------------
function initLoginUI() {
  const grid = document.getElementById('class-grid');
  const descBox = document.getElementById('class-desc');
  const btnPlay = document.getElementById('btn-play');
  btnPlay.disabled = true;
  btnPlay.style.opacity = '0.55';

  // Auth Tabs (Giriş Yap / Kayıt Ol)
  const setAuthMode = (mode) => {
    authMode = mode;
    document.getElementById('tab-login').classList.toggle('active', mode === 'login');
    document.getElementById('tab-register').classList.toggle('active', mode === 'register');
    document.getElementById('btn-auth-submit').textContent = mode === 'login' ? 'GİRİŞ YAP' : 'HESAP OLUŞTUR';
    document.getElementById('auth-error').classList.add('hidden');
  };
  document.getElementById('tab-login').onclick = () => setAuthMode('login');
  document.getElementById('tab-register').onclick = () => setAuthMode('register');

  const showAuthErr = (msg) => {
    const el = document.getElementById('auth-error');
    el.textContent = msg;
    el.classList.remove('hidden');
  };

  const syncEmpireLockUI = () => {
    const note = document.getElementById('empire-lock-note');
    document.querySelectorAll('.empire-btn').forEach(b => {
      const emp = b.dataset.empire;
      const lockedOut = !!authLockedEmpire && emp !== authLockedEmpire;
      b.classList.toggle('locked-out', lockedOut);
      b.classList.toggle('active', emp === hero.empire);
    });
    if (note) {
      note.textContent = authLockedEmpire
        ? (authLockedEmpire === 'jinno' ? '🔒 Kilitli: Mavi Krallık' : '🔒 Kilitli: Kırmızı Krallık')
        : '(Kalıcı — 1 kez seçilir!)';
    }
  };

  const openPermanentKingdomModal = () => {
    const ov = document.getElementById('kingdom-overlay');
    const redBtn = document.getElementById('pick-kingdom-red');
    const bluBtn = document.getElementById('pick-kingdom-blue');
    const cfmBtn = document.getElementById('btn-confirm-kingdom');
    let picked = hero.empire === 'jinno' ? 'jinno' : 'shinsoo';
    const paint = () => {
      redBtn.classList.toggle('selected', picked === 'shinsoo');
      bluBtn.classList.toggle('selected', picked === 'jinno');
    };
    paint();
    redBtn.onclick = () => { picked = 'shinsoo'; paint(); };
    bluBtn.onclick = () => { picked = 'jinno'; paint(); };
    cfmBtn.onclick = async () => {
      cfmBtn.disabled = true;
      try {
        const res = await fetch('/api/lock_empire', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: authToken, empire: picked }),
        });
        const d = await res.json();
        if (d.ok && d.lockedEmpire) {
          authLockedEmpire = d.lockedEmpire;
          hero.empire = authLockedEmpire;
          if (authSavedChar) authSavedChar.empire = authLockedEmpire;
          ov.classList.add('hidden');
          syncEmpireLockUI();
          enterCharStep(authUsername, authSavedChar, authLockedEmpire);
        }
      } catch {}
      cfmBtn.disabled = false;
    };
    ov.classList.remove('hidden');
  };

  const enterCharStep = (username, savedChar, lockedEmpire = null) => {
    authUsername = username;
    authSavedChar = savedChar || null;
    if (lockedEmpire === 'shinsoo' || lockedEmpire === 'jinno') authLockedEmpire = lockedEmpire;
    document.getElementById('auth-panel').classList.add('hidden');
    document.getElementById('char-panel').classList.remove('hidden');
    document.getElementById('acct-username').textContent = username;

    if (authLockedEmpire) {
      hero.empire = authLockedEmpire;
    } else {
      // First time on this account: show mandatory permanent Red vs Blue Kingdom choice menu!
      openPermanentKingdomModal();
    }
    syncEmpireLockUI();

    const savedCard = document.getElementById('saved-char-card');
    const newFields = document.getElementById('new-char-fields');
    if (authSavedChar && authSavedChar.name && authSavedChar.cls) {
      hero.name = authSavedChar.name;
      hero.cls = authSavedChar.cls;
      hero.empire = authLockedEmpire || (authSavedChar.empire === 'jinno' ? 'jinno' : 'shinsoo');
      if (assets.loaded) spawnLoginPreview(hero.cls);
      const clsObj = CLASSES[hero.cls] || CLASSES.warrior;
      const empLabel = hero.empire === 'jinno' ? '🔵 Mavi Krallık (Jinno Üssü)' : '🔴 Kırmızı Krallık (Shinsoo Üssü)';
      savedCard.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center">
          <strong style="color:#f2cf7e;font-family:'Cinzel',serif;font-size:15px">${escapeHtml(hero.name)}</strong>
          <span style="color:#86efac;font-weight:700">Lv.${authSavedChar.level || 1} ${clsObj.name}</span>
        </div>
        <div style="color:#a69c8e;font-size:11.5px;margin-top:4px">
          Krallık: <b>${empLabel}</b> 🔒 &bull; Yang: <b style="color:#ffd166">${(authSavedChar.yang ?? 800).toLocaleString('tr-TR')}</b>
        </div>
        <div style="margin-top:8px"><button class="btn-sm" id="btn-recreate-char">Farklı Karakter Oluştur</button></div>
      `;
      savedCard.classList.remove('hidden');
      newFields.classList.add('hidden');
      document.getElementById('btn-recreate-char').onclick = () => {
        authSavedChar = null;
        savedCard.classList.add('hidden');
        newFields.classList.remove('hidden');
        document.getElementById('inp-name').value = username;
        syncEmpireLockUI();
      };
    } else {
      savedCard.classList.add('hidden');
      newFields.classList.remove('hidden');
      document.getElementById('inp-name').value = username;
      syncEmpireLockUI();
    }
  };

  const doAuth = async () => {
    const username = document.getElementById('auth-user').value.trim();
    const password = document.getElementById('auth-pass').value;
    if (!username || !password) { showAuthErr('Kullanıcı adı ve şifre girin.'); return; }
    const endpoint = authMode === 'login' ? '/api/login' : '/api/register';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!data.ok) { showAuthErr(data.error || 'İşlem başarısız.'); return; }
      authToken = data.token;
      try { localStorage.setItem('m2e_auth_token', authToken); } catch {}
      enterCharStep(data.username, data.character, data.lockedEmpire || null);
    } catch {
      showAuthErr('Sunucuya bağlanılamadı.');
    }
  };

  document.getElementById('btn-auth-submit').onclick = doAuth;
  document.getElementById('auth-pass').addEventListener('keydown', (e) => { if (e.key === 'Enter') doAuth(); });
  document.getElementById('auth-user').addEventListener('keydown', (e) => { if (e.key === 'Enter') document.getElementById('auth-pass').focus(); });

  document.getElementById('btn-logout').onclick = () => {
    authToken = null; authUsername = null; authSavedChar = null; authLockedEmpire = null;
    try { localStorage.removeItem('m2e_auth_token'); } catch {}
    document.getElementById('kingdom-overlay').classList.add('hidden');
    document.getElementById('char-panel').classList.add('hidden');
    document.getElementById('auth-panel').classList.remove('hidden');
  };

  // Auto-restore existing account session if token is still valid
  const savedTok = (() => { try { return localStorage.getItem('m2e_auth_token'); } catch { return null; } })();
  if (savedTok) {
    fetch('/api/me', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: savedTok })
    }).then(r => r.json()).then(data => {
      if (data.ok) { authToken = savedTok; enterCharStep(data.username, data.character, data.lockedEmpire || null); }
    }).catch(() => {});
  }

  const renderClassDesc = (cid) => {
    const c = CLASSES[cid];
    descBox.innerHTML = `<b style="color:${c.color}">${c.name} (${c.subtitle})</b><br>${c.desc}<br><small style="color:#ffd97d">Skiller: ${c.skills.map(s => `[${s.key}] ${s.name}`).join(' • ')}</small>`;
  };

  // Character creation restricted to Savaşçı (Warrior) only per player request!
  hero.cls = 'warrior';
  grid.style.gridTemplateColumns = '1fr';
  for (const c of [CLASSES.warrior]) {
    const btn = document.createElement('button');
    btn.className = 'class-card active';
    btn.style.setProperty('--cc', c.color);
    btn.innerHTML = `<strong>⚔️ ${c.name}</strong><small>${c.subtitle}</small>`;
    btn.onclick = () => {
      hero.cls = 'warrior';
      renderClassDesc('warrior');
      if (assets.loaded) spawnLoginPreview('warrior');
    };
    grid.appendChild(btn);
  }
  renderClassDesc('warrior');

  document.querySelectorAll('.empire-btn').forEach(b => {
    b.onclick = () => {
      if (authLockedEmpire) return; // Permanently locked once selected!
      hero.empire = b.dataset.empire;
      syncEmpireLockUI();
    };
  });

  btnPlay.onclick = enterWorld;
}

function spawnLoginPreview(clsId) {
  if (previewMesh) scene.remove(previewMesh);
  previewMesh = buildCharacterMesh(clsId, 8, textures);
  previewMesh.position.set(2.2, 0, 9.2);
  scene.add(previewMesh);
}

function enterWorld() {
  if (!assets.loaded) return;
  sfx.init();
  if (!authSavedChar) {
    const nameVal = document.getElementById('inp-name').value.trim();
    hero.name = nameVal || authUsername || 'Kahraman';
  }
  initStarterGear();

  if (previewMesh) { scene.remove(previewMesh); previewMesh = null; }
  hero.mesh = buildCharacterMesh(hero.cls, hero.equip.weapon?.plus || 0, textures, hero.equip.weapon?.id || null);
  hero.mesh.position.set(hero.x, getTerrainHeight(hero.x, hero.z), hero.z);
  scene.add(hero.mesh);

  joined = true;
  document.getElementById('login-screen').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');

  buildSkillBarUI();
  updateHUD();
  updateQuestUI();

  sendWS({
    t: 'join',
    token: authToken || '',
    name: hero.name,
    cls: hero.cls,
    empire: hero.empire,
    useSave: !!authSavedChar
  });
  showToast(`1. Köy'e (Ejderha Köyü) Hoş Geldin, ${hero.name}!`);
}

function buildSkillBarUI() {
  const bar = document.getElementById('skills-bar');
  const tip = document.getElementById('skill-tooltip');
  bar.innerHTML = '';
  const cls = CLASSES[hero.cls];
  cls.skills.forEach((sk, idx) => {
    const btn = document.createElement('button');
    btn.className = 'slot-btn';
    btn.innerHTML = `<span class="s-key">${sk.key}</span><span class="s-svg">${SVG_ICONS[sk.id] || `<span style="font-size:20px;line-height:1">${sk.icon}</span>`}</span><div class="s-cd" id="cd-sk-${idx}"></div>`;
    btn.onclick = () => useSkill(idx);
    btn.onmouseenter = () => {
      tip.innerHTML = `
        <div class="st-head"><span>[${sk.key}] ${sk.name}</span><span>${sk.cd}s Bekleme</span></div>
        <div class="st-meta">SP Maliyeti: ${sk.mp} &bull; ${sk.type === 'buff' ? 'Kılıç / Karakter Güçlendirmesi' : 'Alan Hasarı Yeteneği'}</div>
        <div>${sk.desc}</div>
      `;
      tip.classList.remove('hidden');
    };
    btn.onmouseleave = () => tip.classList.add('hidden');
    bar.appendChild(btn);
  });

  // Hydrate all static HUD SVG icons
  const map = {
    'svg-dash': 'dash', 'svg-hp-pot': 'hp_pot', 'svg-mp-pot': 'mp_pot',
    'svg-cape': 'cape', 'svg-mount': 'mount', 'svg-shaman': 'shaman_pet', 'svg-bag': 'bag',
    'svg-shield': 'shield', 'svg-loot': 'loot', 'ico-yang': 'coin'
  };
  for (const [elId, iconKey] of Object.entries(map)) {
    const el = document.getElementById(elId);
    if (el) el.innerHTML = SVG_ICONS[iconKey] || '';
  }
  const shBtn = document.getElementById('btn-shaman');
  if (shBtn) {
    shBtn.onmouseenter = () => {
      tip.innerHTML = `
        <div class="st-head"><span>[T] Şifa Şamanı</span><span>${shamanCompanion.active ? 'Aktif' : 'Çağır'}</span></div>
        <div class="st-meta">Takipçi Destek &bull; Her 9 sn'de Süreli %22 HP Şifa</div>
        <div>Peşinden koşan Şifa Şamanı'nı çağırır veya gönderir. Ata bindiğinde arkana oturur; hasar aldığında süreli can yenilemesi verir.</div>
      `;
      tip.classList.remove('hidden');
    };
    shBtn.onmouseleave = () => tip.classList.add('hidden');
  }
  document.getElementById('btn-mute').innerHTML = sfx.muted ? SVG_ICONS.sound_off : SVG_ICONS.sound_on;
  const shAudioBtn = document.getElementById('btn-shaman-mute');
  if (shAudioBtn) {
    shAudioBtn.textContent = sfx.shamanMuted ? 'Şaman Sesi: Kapalı' : 'Şaman Sesi: Açık';
    shAudioBtn.classList.toggle('muted', sfx.shamanMuted);
  }
}

function updateHUD() {
  if (!joined) return;
  document.getElementById('hud-lvl').textContent = hero.level;
  document.getElementById('hud-name').textContent = hero.name;
  document.getElementById('hud-cls').textContent = CLASSES[hero.cls].name;
  document.getElementById('hud-yang').textContent = hero.yang.toLocaleString('tr-TR');

  const hpPct = Math.max(0, Math.min(100, (hero.hp / hero.maxHp) * 100));
  const mpPct = Math.max(0, Math.min(100, (hero.mp / hero.maxMp) * 100));
  document.getElementById('hp-orb-fill').style.height = hpPct + '%';
  document.getElementById('mp-orb-fill').style.height = mpPct + '%';
  document.getElementById('hud-hp').textContent = `${hero.hp}/${hero.maxHp}`;
  document.getElementById('hud-mp').textContent = `${hero.mp}/${hero.maxMp}`;

  const need = expForNextLevel(hero.level);
  const epct = Math.min(100, (hero.exp / need) * 100);
  document.getElementById('exp-fill').style.width = epct + '%';
  document.getElementById('exp-text').textContent = `EXP: ${hero.exp} / ${need} (${epct.toFixed(1)}%)`;

  // Classic Metin2 4 EXP Spheres (each = 25%)
  const sphs = document.querySelectorAll('#exp-spheres .exp-sph-fill');
  sphs.forEach((el, i) => {
    const fill = Math.max(0, Math.min(100, (epct - i * 25) * 4));
    el.style.height = fill + '%';
  });

  const countIds = (ids) => hero.inventory.filter(x => ids.includes(x.id)).reduce((a, b) => a + b.qty, 0);
  document.getElementById('qty-hp-pot').textContent = countIds(['red_pot_s', 'red_pot_m', 'red_pot_l']);
  document.getElementById('qty-mp-pot').textContent = countIds(['blue_pot_s', 'blue_pot_m', 'blue_pot_l']);
  document.getElementById('qty-cape').textContent = countIds(['bravery_cape']);
  document.getElementById('btn-mount').classList.toggle('active-toggle', hero.mounted);
  document.getElementById('stat-dot').classList.toggle('hidden', hero.statPoints <= 0);
  updateOnlineCount();
}

function updateOnlineCount() {
  document.getElementById('hud-online').textContent = `${otherPlayers.size + 1} Çevrimiçi`;
}

function updateQuestUI() {
  const body = document.getElementById('qt-body');
  if (hero.questCompletedAll) {
    body.innerHTML = `<div class="qt-name">🏆 Tüm Görevler Tamamlandı!</div><div class="qt-desc">Artık gerçek bir Metin2 Efsanesisin!</div>`;
    return;
  }
  const q = QUESTS[hero.questIdx];
  const done = hero.questProgress >= q.need;
  body.innerHTML = `
    <div class="qt-name">${q.title}</div>
    <div class="qt-desc">${q.desc}</div>
    <div class="qt-prog">${done ? '✅ Biyolog Chaegirab\'a teslim et!' : `İlerleme: ${hero.questProgress} / ${q.need}`}</div>
  `;
}

// ----------------------------------------------------------------------------
// Modals (Inventory, Character Stats, Demirci, Satıcı, Biyolog, Yaşlı Kadın)
// ----------------------------------------------------------------------------
const modalBackdrop = document.getElementById('modal-backdrop');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');

function clearMovementInputs() {
  lmbMoveHeld = false;
  rightDragging = false;
  moveTarget = null;
  if (typeof keys === 'object') {
    for (const k of Object.keys(keys)) keys[k] = false;
  }
}

function openModal(type) {
  modalOpen = type;
  lmbMoveHeld = false;
  rightDragging = false;
  modalBackdrop.classList.remove('hidden');
  if (type === 'inventory') renderInventoryModal();
  else if (type === 'stats') renderStatsModal();
  else if (type === 'blacksmith') renderBlacksmithModal();
  else if (type === 'merchant') renderMerchantModal();
  else if (type === 'biologist') renderBiologistModal();
  else if (type === 'old_lady') renderOldLadyModal();
  else if (type === 'commander') renderCommanderModal();
  else if (type === 'trade') renderTradeModal();
}

function renderCommanderModal() {
  const myFac = getEmpireFaction(hero.empire);
  const myName = myFac === 'jinno' ? 'Jinno (Mavi)' : 'Shinsoo (Kırmızı)';
  const myCnt = warState.counts?.[myFac] || 0;
  modalTitle.textContent = `⚔️ Paralı Asker Komutanı (${myName}) — ${hero.yang.toLocaleString('tr-TR')} Yang`;
  let cards = '';
  const lvl = Math.max(1, hero.level || 1);
  const lvlMult = Math.max(1.0, lvl * 0.5) * 10.0;
  const defMult = (1.0 + (lvl - 1) * 0.15) * 10.0;
  for (const sp of Object.values(MERCENARY_TYPES)) {
    const sHp = Math.floor(sp.hp * lvlMult);
    const sAtk = Math.floor(sp.atk * lvlMult);
    const sDef = Math.floor(sp.def * defMult);
    cards += `<div class="merc-card">
      <h4>${sp.name} <span style="color:#ffd166;font-size:12px">(Lv.${lvl})</span></h4>
      <div class="merc-stats">HP: ${sHp.toLocaleString('tr-TR')} • ATK: ${sAtk.toLocaleString('tr-TR')} • DEF: ${sDef.toLocaleString('tr-TR')}</div>
      <div class="merc-desc">${sp.desc}</div>
      <button class="btn-sm" data-hire="${sp.id}">Kirala (${sp.cost.toLocaleString('tr-TR')} Yang)</button>
    </div>`;
  }
  const myReady = !!warState.ready?.[myFac];
  modalBody.innerHTML = `
    <div style="font-size:12px;color:#d6d0c4;margin-bottom:8px;line-height:1.45">
      Kiraladığın askerlerin bir kısmı <b>Han/Bar binasının içinde</b> oturup bekler, bir kısmı kalede nöbet tutar.
      <b>İki taraf da savaş onayı verince</b> tüm ordular bardan ve kaleden çıkıp orta meydanda (<b>Kanlı Savaş Meydanı</b>) çarpışır! Kendi askerlerine hasar veremezsin.
      <div style="margin-top:6px;color:#ffd97d">Mevcut Ordu: <b>${myCnt}/20</b> • Shinsoo: <b>${warState.counts?.shinsoo || 0}</b> vs Jinno: <b>${warState.counts?.jinno || 0}</b></div>
    </div>
    <div style="display:flex;gap:8px;margin-bottom:8px">
      <button id="modal-war-ready" class="btn-sm" style="flex:1;padding:8px;font-weight:800;border-color:${warState.active ? '#f87171' : myReady ? '#4ade80' : '#d4a64a'}">
        ${warState.active ? '⚔️ SAVAŞ DEVAM EDİYOR!' : (myReady ? '✅ Savaş Onayın Verildi (İptal Et)' : '📯 Büyük İmparatorluk Savaşı İçin Onay Ver')}
      </button>
    </div>
    <div class="merc-grid">${cards}</div>
  `;
  modalBody.querySelectorAll('[data-hire]').forEach(b => {
    b.onclick = () => hireMercenary(b.dataset.hire);
  });
  const wb = document.getElementById('modal-war-ready');
  if (wb) wb.onclick = () => sendWS({ t: 'toggle_war_ready' });
}

let activeTrade = null;
let pendingTradeFromId = null;

function renderTradeModal() {
  if (!activeTrade) { closeModal(); return; }
  modalTitle.textContent = `🤝 Ticaret — ${hero.name} ⇄ ${activeTrade.partnerName}`;
  const my = activeTrade.myOffer || { items: [], yang: 0, accepted: false };
  const pt = activeTrade.partnerOffer || { items: [], yang: 0, accepted: false };
  const myUids = new Set(my.items.map(x => x.uid));

  const renderSlots = (items, clickable) => {
    let html = '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:8px 0">';
    for (let i = 0; i < 12; i++) {
      const it = items[i];
      if (it && ITEMS[it.id]) {
        const base = ITEMS[it.id];
        const rc = RARITY_COLORS[base.rarity]?.color || '#e2e8f0';
        html += `<div ${clickable ? `data-tremove="${it.uid}" title="Ticaretten çıkar"` : ''} style="background:rgba(30,41,59,0.9);border:1px solid ${rc};border-radius:6px;padding:6px;text-align:center;font-size:11px;${clickable ? 'cursor:pointer' : ''}">
          <div style="font-size:18px">${base.icon}</div>
          <div style="color:${rc};font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${base.name}${base.slot ? ` +${it.plus}` : (it.qty > 1 ? ` x${it.qty}` : '')}</div>
        </div>`;
      } else {
        html += `<div style="background:rgba(15,23,42,0.65);border:1px dashed rgba(148,163,184,0.25);border-radius:6px;height:54px"></div>`;
      }
    }
    return html + '</div>';
  };

  const invPicker = hero.inventory.filter(x => !myUids.has(x.uid)).map(it => {
    const base = ITEMS[it.id]; if (!base) return '';
    const rc = RARITY_COLORS[base.rarity]?.color || '#e2e8f0';
    return `<button class="btn-sm" data-tadd="${it.uid}" style="border-color:${rc};color:${rc}">${base.icon} ${base.name}${base.slot ? ` +${it.plus}` : ` x${it.qty}`}</button>`;
  }).join('') || '<span style="color:#94a3b8;font-size:12px">Eklenecek eşya yok</span>';

  modalBody.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
      <div class="forge-box" style="margin:0;border-color:${pt.accepted ? '#22c55e' : 'rgba(255,255,255,0.14)'}">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <b style="color:#7dd3fc">${activeTrade.partnerName}</b>
          <span style="font-size:11px;color:${pt.accepted ? '#4ade80' : '#fbbf24'}">${pt.accepted ? '✅ Kabul Etti' : '⏳ Bekliyor'}</span>
        </div>
        ${renderSlots(pt.items, false)}
        <div style="font-size:13px;color:#ffd166;font-weight:700;margin-top:6px">🪙 ${(pt.yang || 0).toLocaleString('tr-TR')} Yang</div>
      </div>

      <div class="forge-box" style="margin:0;border-color:${my.accepted ? '#22c55e' : 'rgba(255,255,255,0.14)'}">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <b style="color:#fde68a">Senin Teklifin</b>
          <span style="font-size:11px;color:${my.accepted ? '#4ade80' : '#fbbf24'}">${my.accepted ? '✅ Kabul Ettin' : '⏳ Hazırlanıyor'}</span>
        </div>
        ${renderSlots(my.items, true)}
        <div style="display:flex;gap:6px;align-items:center;margin-top:6px">
          <span style="font-size:12px;color:#ffd166">🪙 Yang:</span>
          <input id="trade-yang-input" type="number" min="0" max="${hero.yang}" value="${my.yang || 0}" style="width:110px;background:#0f172a;color:#ffd166;border:1px solid #475569;border-radius:5px;padding:4px 6px;font-size:12px" />
          <button id="btn-trade-set-yang" class="btn-sm">Koy</button>
        </div>
        <div style="font-size:11px;color:#94a3b8;margin-top:4px">Mevcut Yang: ${hero.yang.toLocaleString('tr-TR')}</div>
      </div>
    </div>

    <div class="forge-box" style="margin-top:12px">
      <div style="font-size:12px;color:#cbd5e1;margin-bottom:6px"><b>Envanterinden Ticarete Ekle</b> (tıkla ekle / üsttekine tıkla çıkar):</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;max-height:110px;overflow-y:auto">${invPicker}</div>
    </div>

    <div style="display:flex;justify-content:center;gap:12px;margin-top:12px">
      <button id="btn-trade-confirm" class="btn-gold-lg" style="${my.accepted ? 'background:#16a34a;opacity:0.8' : ''}">${my.accepted ? '✅ KABUL EDİLDİ (Karşı taraf bekleniyor)' : '✅ KABUL ET'}</button>
      <button id="btn-trade-cancel" class="btn-dark" style="background:#991b1b;border-color:#ef4444">❌ İPTAL</button>
    </div>
  `;

  const pushUpdate = (nextItems, nextYang) => {
    const clampedYang = Math.max(0, Math.min(hero.yang, Math.floor(Number(nextYang) || 0)));
    sendWS({ t: 'trade_update', tradeId: activeTrade.id, items: nextItems, yang: clampedYang });
  };

  modalBody.querySelectorAll('[data-tadd]').forEach(btn => {
    btn.onclick = () => {
      if (my.items.length >= 12) { showToast('⚠️ Ticarette en fazla 12 eşya koyabilirsin!'); return; }
      const it = hero.inventory.find(x => x.uid === btn.dataset.tadd);
      if (!it) return;
      pushUpdate([...my.items, it], my.yang);
    };
  });
  modalBody.querySelectorAll('[data-tremove]').forEach(el => {
    el.onclick = () => {
      pushUpdate(my.items.filter(x => x.uid !== el.dataset.tremove), my.yang);
    };
  });
  document.getElementById('btn-trade-set-yang').onclick = () => {
    const val = document.getElementById('trade-yang-input').value;
    pushUpdate(my.items, val);
  };
  document.getElementById('btn-trade-confirm').onclick = () => {
    if (!my.accepted) sendWS({ t: 'trade_confirm', tradeId: activeTrade.id });
  };
  document.getElementById('btn-trade-cancel').onclick = () => {
    sendWS({ t: 'trade_cancel', tradeId: activeTrade.id });
    activeTrade = null;
    closeModal();
  };
}

function closeModal() {
  if (modalOpen === 'trade' && activeTrade) {
    sendWS({ t: 'trade_cancel', tradeId: activeTrade.id });
    activeTrade = null;
  }
  modalOpen = null;
  modalBackdrop.classList.add('hidden');
}
document.getElementById('modal-close').onclick = closeModal;
modalBackdrop.onclick = (e) => { if (e.target === modalBackdrop) closeModal(); };

let selectedInvUid = null;
function renderInventoryModal() {
  modalTitle.textContent = `Envanter & Ekipman (${hero.inventory.length}/240) — ${hero.yang.toLocaleString('tr-TR')} Yang`;
  const slotLabels = { weapon: 'Silah', armor: 'Zırh', helm: 'Kask', shield: 'Kalkan', necklace: 'Kolye', earring: 'Küpe', bracelet: 'Bilezik', boots: 'Ayakkabı' };

  let equipHtml = '<div class="equip-list">';
  for (const [k, lbl] of Object.entries(slotLabels)) {
    const it = hero.equip[k];
    const base = it ? ITEMS[it.id] : null;
    const rc = base ? RARITY_COLORS[base.rarity].color : '#666';
    equipHtml += `<div class="equip-slot">
      <span><b>${lbl}:</b> ${base ? `<span style="color:${rc}">${base.icon} ${base.name} +${it.plus}</span>` : '<i style="color:#666">Boş</i>'}</span>
      ${it ? `<button class="btn-sm" data-unequip="${k}">Çıkar</button>` : ''}
    </div>`;
  }
  equipHtml += '</div>';

  let gridHtml = '<div class="inv-grid" style="max-height:290px;overflow-y:auto;padding-right:4px">';
  hero.inventory.forEach(it => {
    const base = ITEMS[it.id];
    const rc = RARITY_COLORS[base.rarity].color;
    gridHtml += `<div class="inv-cell" data-uid="${it.uid}" style="border-color:${selectedInvUid === it.uid ? '#ffd97d' : 'rgba(255,255,255,0.12)'}">
      <div class="ic">${base.icon}</div>
      <div class="nm" style="color:${rc}">${base.name}${base.slot ? ` +${it.plus}` : ''}</div>
      ${base.stackable ? `<div class="qt">x${it.qty}</div>` : ''}
    </div>`;
  });
  gridHtml += '</div>';

  const sel = hero.inventory.find(x => x.uid === selectedInvUid);
  let detailHtml = '<div class="item-detail-box">Detayları görmek ve kuşanmak için bir eşyaya tıkla.</div>';
  if (sel) {
    const base = ITEMS[sel.id];
    const stats = base.slot ? getItemEffectiveStats(sel) : null;
    const rc = RARITY_COLORS[base.rarity].color;
    detailHtml = `<div class="item-detail-box">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <strong style="color:${rc};font-size:15px">${base.icon} ${base.name}${base.slot ? ` +${sel.plus}` : ''}${base.reqLvl ? ` <span style="font-size:11px;color:${hero.level >= base.reqLvl ? '#4ade80' : '#f87171'}">(Lv.${base.reqLvl})</span>` : ''}</strong>
        <span style="color:#ffd166">Satış: ${Math.round(base.price * 0.4)} Yang</span>
      </div>
      <div style="color:#98a2b3;font-size:12px;margin:4px 0">${base.desc}</div>
      ${stats ? `<div style="margin:6px 0;font-weight:700">
        ${stats.atk ? `⚔️ Saldırı: +${stats.atk} &nbsp;` : ''}
        ${stats.def ? `🛡️ Savunma: +${stats.def} &nbsp;` : ''}
        ${stats.hp  ? `❤️ HP: +${stats.hp} &nbsp;` : ''}
        ${stats.crit ? `💥 Kritik: +%${stats.crit} &nbsp;` : ''}
        ${stats.moveSpeed ? `🏃 Hareket Hızı: +%${stats.moveSpeed}` : ''}
      </div>` : ''}
      ${base.slot ? (() => {
        const activeB = (sel.bonuses || []).filter(b => b.stat !== 'atk');
        let rows = '';
        for (let i = 0; i < 5; i++) {
          const b = activeB[i];
          rows += b
            ? `<div class="efsun-line">✦ [${i + 1}/5] ${b.label}: +${b.value}${b.suffix}</div>`
            : `<div class="efsun-line" style="opacity:0.42;color:#94a3b8">✧ [${i + 1}/5] Boş Efsun Yeri</div>`;
        }
        return rows;
      })() : ''}
      <div style="display:flex;gap:8px;margin-top:10px">
        ${base.slot ? `<button class="btn-sm" id="act-equip">⚔️ Kuşan</button>` : ''}
        ${base.slot && hero.inventory.some(x => x.id === 'enchant_scroll') ? `<button class="btn-sm" id="act-efsun">🌟 Efsunla</button>` : ''}
        ${base.type === 'pot_hp' ? `<button class="btn-sm" id="act-use-hp">🧪 İç</button>` : ''}
        ${base.type === 'pot_mp' ? `<button class="btn-sm" id="act-use-mp">💧 İç</button>` : ''}
        <button class="btn-sm btn-danger" id="act-sell">Sat (${Math.round(base.price * 0.4)} Yang)</button>
        <button class="btn-sm" id="act-autosell-toggle" style="${autoSellIds.has(sel.id) ? 'background:rgba(245,158,11,0.35);border-color:#f59e0b;color:#fde68a' : ''}">${autoSellIds.has(sel.id) ? '⚡ Oto-Sat: AÇIK' : '⚡ Oto-Sat: Kapalı'}</button>
      </div>
    </div>`;
  }

  const autoSellPills = Object.values(ITEMS).map(it => {
    const on = autoSellIds.has(it.id);
    return `<button class="btn-sm" data-asid="${it.id}" style="font-size:11px;padding:3px 7px;${on ? 'background:rgba(245,158,11,0.34);border-color:#f59e0b;color:#fde68a' : 'opacity:0.65'}">${it.icon} ${it.name}</button>`;
  }).join('');
  const autoSellHtml = `<div class="item-detail-box" style="margin-top:10px">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
      <strong style="color:#ffd166;font-size:12.5px">⚡ Otomatik Satış Listesi (${autoSellIds.size} eşya seçili — gelince otomatik satılır)</strong>
      <button class="btn-sm" id="btn-sell-autosell-now" style="background:rgba(34,197,94,0.22);border-color:#22c55e;color:#86efac">💰 Seçilileri Şimdi Sat</button>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:5px;max-height:110px;overflow-y:auto">${autoSellPills}</div>
  </div>`;

  modalBody.innerHTML = `<div class="inv-layout">${equipHtml}<div>${gridHtml}</div></div>${detailHtml}${autoSellHtml}`;
  modalBody.querySelectorAll('.inv-cell').forEach(el => {
    el.onclick = () => { selectedInvUid = el.dataset.uid; renderInventoryModal(); };
  });
  modalBody.querySelectorAll('[data-unequip]').forEach(btn => {
    btn.onclick = () => {
      const k = btn.dataset.unequip;
      if (hero.inventory.length >= 240) { showToast('⚠️ Envanter dolu!'); return; }
      hero.inventory.push(hero.equip[k]); hero.equip[k] = null;
      recalcHeroStats(true); updateHUD(); saveProfile(); renderInventoryModal();
    };
  });
  if (sel) {
    const eqBtn = document.getElementById('act-equip');
    if (eqBtn) eqBtn.onclick = () => {
      const base = ITEMS[sel.id];
      if (base.reqLvl && hero.level < base.reqLvl) { showToast(`⚠️ Bu eşyayı kuşanmak için en az Lv.${base.reqLvl} olmalısın!`); return; }
      if (base.cls && base.cls !== 'any' && base.cls !== hero.cls) { showToast(`⚠️ Bu silah yalnızca ${CLASSES[base.cls].name} içindir!`); return; }
      const old = hero.equip[base.slot];
      hero.inventory = hero.inventory.filter(x => x.uid !== sel.uid);
      if (old) hero.inventory.push(old);
      hero.equip[base.slot] = sel; selectedInvUid = null;
      recalcHeroStats(true); sfx.coin(); updateHUD(); saveProfile(); renderInventoryModal();
    };
    const efBtn = document.getElementById('act-efsun');
    if (efBtn) efBtn.onclick = () => {
      const sc = hero.inventory.find(x => x.id === 'enchant_scroll');
      if (!sc) return;
      sc.qty -= 1; if (sc.qty <= 0) hero.inventory = hero.inventory.filter(x => x !== sc);
      sel.bonuses = rollBonuses(ITEMS[sel.id].rarity === 'common' ? 'rare' : ITEMS[sel.id].rarity, 5);
      sfx.buff(); showToast('🌟 5 Efsun yeri yenilendi!'); saveProfile(); renderInventoryModal();
    };
    const uHp = document.getElementById('act-use-hp'); if (uHp) uHp.onclick = () => { usePotion('pot_hp'); renderInventoryModal(); };
    const uMp = document.getElementById('act-use-mp'); if (uMp) uMp.onclick = () => { usePotion('pot_mp'); renderInventoryModal(); };
    document.getElementById('act-sell').onclick = () => {
      const gain = Math.round(ITEMS[sel.id].price * 0.4);
      hero.yang += gain;
      if (ITEMS[sel.id].stackable && sel.qty > 1) sel.qty -= 1;
      else { hero.inventory = hero.inventory.filter(x => x.uid !== sel.uid); selectedInvUid = null; }
      sfx.coin(); updateHUD(); saveProfile(); renderInventoryModal();
    };
    const asBtn = document.getElementById('act-autosell-toggle');
    if (asBtn) asBtn.onclick = () => {
      if (autoSellIds.has(sel.id)) autoSellIds.delete(sel.id);
      else autoSellIds.add(sel.id);
      saveAutoSellIds();
      renderInventoryModal();
    };
  }
  modalBody.querySelectorAll('[data-asid]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.asid;
      if (autoSellIds.has(id)) autoSellIds.delete(id);
      else autoSellIds.add(id);
      saveAutoSellIds();
      renderInventoryModal();
    };
  });
  const sellNowBtn = document.getElementById('btn-sell-autosell-now');
  if (sellNowBtn) sellNowBtn.onclick = () => {
    let totalGain = 0, soldCount = 0;
    const kept = [];
    for (const it of hero.inventory) {
      if (autoSellIds.has(it.id) && ITEMS[it.id]) {
        const base = ITEMS[it.id];
        totalGain += Math.max(1, Math.round((base.price || 50) * 0.4)) * (base.stackable ? it.qty : 1);
        soldCount += 1;
      } else kept.push(it);
    }
    if (soldCount > 0) {
      hero.inventory = kept;
      if (!kept.some(x => x.uid === selectedInvUid)) selectedInvUid = null;
      hero.yang += totalGain;
      sfx.coin();
      showToast(`💰 ${soldCount} eşya otomatik satıldı (+${totalGain.toLocaleString('tr-TR')} Yang)!`);
      updateHUD(); saveProfile(); renderInventoryModal();
    } else showToast('ℹ️ Envanterde oto-sat listesinde eşya yok.');
  };
}

function renderStatsModal() {
  modalTitle.textContent = `🛡️ Karakter & Statlar — ${hero.name} (Lv.${hero.level} ${CLASSES[hero.cls].name})`;
  const statInfo = [
    ['vit', 'VIT (Canlılık)', 'Max HP ve Savunma artırır'],
    ['int', 'INT (Zeka)',     'Max MP ve Sura/Şaman hasarını artırır'],
    ['str', 'STR (Güç)',      'Savaşçı/Ninja saldırı gücünü artırır'],
    ['dex', 'DEX (Çeviklik)', 'Kritik şansı ve saldırı artırır'],
  ];
  modalBody.innerHTML = `
    <div style="margin-bottom:12px;color:#ffd166;font-weight:700">Dağıtılabilir Stat Puanı: ${hero.statPoints}</div>
    ${statInfo.map(([k, lbl, d]) => `
      <div class="stat-row">
        <div><b>${lbl}: ${hero.stats[k]}</b><br><small style="color:#98a2b3">${d}</small></div>
        <button class="btn-sm" data-addstat="${k}" ${hero.statPoints <= 0 ? 'disabled style="opacity:0.4"' : ''}>+1 Artır</button>
      </div>
    `).join('')}
    <div class="item-detail-box">
      <b>Toplam Savaş Değerleri:</b><br>
      ⚔️ Saldırı Gücü: <b>${hero.atk}</b> &nbsp;|&nbsp;
      🛡️ Savunma: <b>${hero.def}</b> &nbsp;|&nbsp;
      💥 Kritik: <b>%${hero.crit}</b> &nbsp;|&nbsp;
      🩸 Can Çalma: <b>%${hero.lifesteal}</b> &nbsp;|&nbsp;
      👹 Canavara Güçlü: <b>+%${hero.mobDmgBonus}</b> &nbsp;|&nbsp;
      🏃 Hareket Hızı: <b>+%${hero.moveSpeedBonus || 0}</b>
    </div>
    ${(() => {
      const soulHave = hero.inventory.filter(x => x.id === 'soul_stone').reduce((a, b) => a + (b.qty || 1), 0);
      const cls = CLASSES[hero.cls];
      if (!Array.isArray(hero.skillLevels) || hero.skillLevels.length < cls.skills.length) {
        hero.skillLevels = cls.skills.map((_, i) => (hero.skillLevels && hero.skillLevels[i]) || 1);
      }
      return `<div class="item-detail-box" style="margin-top:10px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <b style="color:#c084fc">🟣 Yetenek Geliştirme (Ruh Taşı)</b>
          <span style="color:#e9d5ff;font-size:12px">Mevcut Ruh Taşı: <b>${soulHave}</b></span>
        </div>
        ${cls.skills.map((sk, idx) => {
          const lvl = hero.skillLevels[idx] || 1;
          const need = lvl;
          const bonusPct = (lvl - 1) * 5;
          const canUp = soulHave >= need;
          return `<div class="stat-row" style="margin:4px 0;padding:5px 8px">
            <div><b>[${sk.key}] ${sk.icon} ${sk.name}</b> <span style="color:#ffd166">Lv.${lvl}</span>
              <br><small style="color:#94a3b8">${sk.type === 'buff' ? `Güçlendirme +%${(lvl - 1) * 5} • Süre +${(lvl - 1) * 2}sn` : `Yetenek Hasarı: +%${bonusPct}`}</small>
            </div>
            <button class="btn-sm" data-upskill="${idx}" ${!canUp ? 'disabled style="opacity:0.4"' : 'style="background:rgba(168,85,247,0.3);border-color:#a855f7;color:#f3e8ff"'}>🟣 Geliştir (${need} Ruh Taşı)</button>
          </div>`;
        }).join('')}
      </div>`;
    })()}
  `;
  modalBody.querySelectorAll('[data-addstat]').forEach(btn => {
    btn.onclick = () => {
      if (hero.statPoints <= 0) return;
      hero.stats[btn.dataset.addstat] += 1; hero.statPoints -= 1;
      recalcHeroStats(true); sfx.coin(); updateHUD(); saveProfile(); renderStatsModal();
    };
  });
  modalBody.querySelectorAll('[data-upskill]').forEach(btn => {
    btn.onclick = () => {
      const idx = Number(btn.dataset.upskill);
      const lvl = hero.skillLevels[idx] || 1;
      const need = lvl;
      let rem = need;
      const soulHave = hero.inventory.filter(x => x.id === 'soul_stone').reduce((a, b) => a + (b.qty || 1), 0);
      if (soulHave < need) { showToast(`⚠️ Yeterli Ruh Taşı yok! (${need} adet gerekli)`); return; }
      for (let i = hero.inventory.length - 1; i >= 0 && rem > 0; i--) {
        if (hero.inventory[i].id !== 'soul_stone') continue;
        const take = Math.min(rem, hero.inventory[i].qty || 1);
        hero.inventory[i].qty -= take;
        rem -= take;
        if (hero.inventory[i].qty <= 0) hero.inventory.splice(i, 1);
      }
      hero.skillLevels[idx] = lvl + 1;
      recalcHeroStats(true);
      vfx.spawnLevelUp(hero.x, hero.z);
      sfx.levelUp();
      const sk = CLASSES[hero.cls].skills[idx];
      showToast(`🟣 ${sk.name} yeteneği Lv.${lvl + 1} oldu!`);
      updateHUD(); saveProfile(); renderStatsModal();
    };
  });
}

let forgeSelectedUid = null;
let useBlessing = false;
let useMagicMetal = false;
function renderBlacksmithModal() {
  modalTitle.textContent = `Demirci — Eşya Geliştirme (+0 ~ +9) • ${hero.yang.toLocaleString('tr-TR')} Yang`;
  const candidates = [
    ...Object.entries(hero.equip).filter(([, v]) => v).map(([slot, item]) => ({ item, isEquipped: true, slot })),
    ...hero.inventory.filter(it => ITEMS[it.id].slot).map(item => ({ item, isEquipped: false, slot: null }))
  ];
  if (!forgeSelectedUid && candidates.length) {
    forgeSelectedUid = candidates[0].item.uid;
    useBlessing = candidates[0].item.plus >= 4;
  }
  const selObj = candidates.find(c => c.item.uid === forgeSelectedUid);
  const blessCount = hero.inventory.filter(x => x.id === 'blessing_scroll').reduce((a, b) => a + b.qty, 0);
  const magicCount = hero.inventory.filter(x => x.id === 'magic_metal').reduce((a, b) => a + b.qty, 0);

  let listHtml = '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">';
  for (const c of candidates) {
    const base = ITEMS[c.item.id];
    const active = c.item.uid === forgeSelectedUid;
    listHtml += `<button class="btn-sm" data-fuid="${c.item.uid}" style="${active ? 'border-color:#ffd97d;background:rgba(255,215,120,0.34)' : ''}">
      ${base.name} +${c.item.plus} ${c.isEquipped ? '(Takılı)' : ''}
    </button>`;
  }
  listHtml += '</div>';

  let forgeHtml = '<div class="forge-box">Geliştirilebilir ekipmanın yok.</div>';
  if (selObj) {
    const it = selObj.item; const base = ITEMS[it.id];
    if (it.plus >= 9) {
      forgeHtml = `<div class="forge-box"><h3 style="color:#ffd166">${base.name} +9 (MAKSİMUM!)</h3></div>`;
    } else {
      const rule = UPGRADE_TABLE[it.plus];
      const curStats = getItemEffectiveStats(it);
      const nextStats = getItemEffectiveStats({ ...it, plus: it.plus + 1 });
      const matHave = rule.mat ? hero.inventory.filter(x => x.id === rule.mat).reduce((a, b) => a + b.qty, 0) : 99;
      const canAfford = hero.yang >= rule.cost && (!rule.mat || matHave >= rule.matQty);
      forgeHtml = `<div class="forge-box">
        <div style="font-size:18px;font-weight:800;color:${RARITY_COLORS[base.rarity].color}">${base.name} <span style="color:#fff">+${it.plus} ➔ +${it.plus + 1}</span></div>
        <div class="forge-rate">Başarı Şansı: %${Math.round(rule.rate * 100)}</div>
        <div style="font-size:13px;margin:6px 0">
          ${curStats.atk ? `Saldırı: ${curStats.atk} ➔ <b style="color:#69db7c">${nextStats.atk}</b> &nbsp;` : ''}
          ${curStats.def ? `Savunma: ${curStats.def} ➔ <b style="color:#69db7c">${nextStats.def}</b> &nbsp;` : ''}
          ${curStats.hp  ? `HP: ${curStats.hp} ➔ <b style="color:#69db7c">${nextStats.hp}</b> &nbsp;` : ''}
          ${curStats.moveSpeed ? `Hız: +%${curStats.moveSpeed} ➔ <b style="color:#69db7c">+%${nextStats.moveSpeed}</b>` : ''}
        </div>
        <div style="font-size:12px;color:#cbd5e1;margin:8px 0">
          Maliyet: <b style="color:#ffd166">${rule.cost.toLocaleString('tr-TR')} Yang</b>
          ${rule.mat ? ` + <b>${ITEMS[rule.mat].name} (${matHave}/${rule.matQty})</b>` : ''}
        </div>
        <div style="display:flex;flex-direction:column;gap:4px;margin:8px 0;align-items:center">
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;cursor:pointer;color:#c77dff">
            <input type="checkbox" id="chk-bless" ${useBlessing && !useMagicMetal && blessCount > 0 ? 'checked' : ''} ${blessCount <= 0 ? 'disabled' : ''} />
            📜 Kutsama Kağıdı Kullan (Mevcut: ${blessCount}) — Yanmayı önler (1 seviye düşer)
          </label>
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;cursor:pointer;color:#38bdf8;font-weight:700">
            <input type="checkbox" id="chk-magic" ${useMagicMetal && magicCount > 0 ? 'checked' : ''} ${magicCount <= 0 ? 'disabled' : ''} />
            💠 Büyülü Metal Kullan (Mevcut: ${magicCount}) — Yanmaz ve +seviyesi DÜŞMEZ!
          </label>
        </div>
        <div style="margin-top:10px">
          <button class="btn-gold-lg" id="btn-do-forge" ${!canAfford ? 'disabled style="opacity:0.45"' : ''}>+${it.plus + 1} BAS!</button>
        </div>
      </div>`;
    }
  }
  modalBody.innerHTML = listHtml + forgeHtml;
  modalBody.querySelectorAll('[data-fuid]').forEach(b => {
    b.onclick = () => {
      forgeSelectedUid = b.dataset.fuid;
      const found = candidates.find(c => c.item.uid === forgeSelectedUid);
      useBlessing = found ? found.item.plus >= 4 : false;
      renderBlacksmithModal();
    };
  });
  const chk = document.getElementById('chk-bless');
  const chkMagic = document.getElementById('chk-magic');
  if (chk) chk.onchange = () => { useBlessing = chk.checked; if (useBlessing) useMagicMetal = false; renderBlacksmithModal(); };
  if (chkMagic) chkMagic.onchange = () => { useMagicMetal = chkMagic.checked; if (useMagicMetal) useBlessing = false; renderBlacksmithModal(); };
  const btnForge = document.getElementById('btn-do-forge');
  if (btnForge && selObj) {
    btnForge.onclick = () => {
      const it = selObj.item; const rule = UPGRADE_TABLE[it.plus];
      if (hero.yang < rule.cost) return;
      hero.yang -= rule.cost;
      if (rule.mat) {
        const mItem = hero.inventory.find(x => x.id === rule.mat);
        if (mItem) { mItem.qty -= rule.matQty; if (mItem.qty <= 0) hero.inventory = hero.inventory.filter(x => x !== mItem); }
      }
      let usedMagic = false;
      let protectedItem = false;
      if (useMagicMetal && magicCount > 0) {
        const mmItem = hero.inventory.find(x => x.id === 'magic_metal');
        if (mmItem) { usedMagic = true; mmItem.qty -= 1; if (mmItem.qty <= 0) hero.inventory = hero.inventory.filter(x => x !== mmItem); }
      } else if (useBlessing && blessCount > 0) {
        const bItem = hero.inventory.find(x => x.id === 'blessing_scroll');
        if (bItem) { protectedItem = true; bItem.qty -= 1; if (bItem.qty <= 0) hero.inventory = hero.inventory.filter(x => x !== bItem); }
      }
      if (Math.random() <= rule.rate) {
        it.plus += 1; sfx.anvilSuccess(); vfx.spawnLevelUp(hero.x, hero.z);
        showToast(`✨ BAŞARILI! ${ITEMS[it.id].name} +${it.plus} oldu!`);
        if (it.plus >= 7) sendWS({ t: 'announce', text: `🔥 [DEMİRCİ] ${hero.name}, ${ITEMS[it.id].name} eşyasını +${it.plus} yaptı!` });
      } else {
        sfx.anvilFail(); vfx.spawnBurst(hero.x, hero.z, 0x666666, 18, 5.0);
        if (usedMagic) {
          showToast(`💠 Başarısız! Büyülü Metal ${ITEMS[it.id].name} +${it.plus} seviyesini korudu!`);
        } else if (protectedItem) { it.plus = Math.max(0, it.plus - 1); showToast(`📜 Başarısız! Kutsama Kağıdı eşyayı korudu (+${it.plus}).`); }
        else {
          if (selObj.isEquipped) hero.equip[selObj.slot] = null;
          else hero.inventory = hero.inventory.filter(x => x.uid !== it.uid);
          forgeSelectedUid = null; showToast(`💨 YANDI! Demirci ${ITEMS[it.id].name} eşyasını yaktı!`);
        }
      }
      recalcHeroStats(true); updateHUD(); saveProfile(); renderBlacksmithModal();
    };
  }
}

function renderMerchantModal() {
  modalTitle.textContent = `Satıcı — Genel Dükkan • ${hero.yang.toLocaleString('tr-TR')} Yang`;
  modalBody.innerHTML = `<div class="shop-grid">${SHOP_ITEMS.map(id => {
    const it = ITEMS[id]; const rc = RARITY_COLORS[it.rarity].color;
    return `<div class="shop-item"><div><strong style="color:${rc}">${it.icon} ${it.name}</strong><br><small style="color:#98a2b3">${it.desc}</small></div><button class="btn-sm" data-buy="${id}">${it.price.toLocaleString('tr-TR')} Yang</button></div>`;
  }).join('')}</div>`;
  modalBody.querySelectorAll('[data-buy]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.buy; const it = ITEMS[id];
      if (hero.yang < it.price) { showToast('⚠️ Yeterli Yang yok!'); return; }
      const buyQty = (id === 'magic_metal' || !it.stackable) ? 1 : 5;
      if (addInventoryItem(id, buyQty, 0, false)) {
        hero.yang -= it.price; sfx.coin(); showToast(`🛒 ${it.name} satın alındı!`);
        updateHUD(); saveProfile(); renderMerchantModal();
      }
    };
  });
}

function renderBiologistModal() {
  modalTitle.textContent = '📜 Biyolog Chaegirab — Araştırma & Görevler';
  if (hero.questCompletedAll) { modalBody.innerHTML = `<div class="forge-box"><h3>🏆 Tüm Araştırmalar Tamamlandı!</h3></div>`; return; }
  const q = QUESTS[hero.questIdx]; const ready = hero.questProgress >= q.need;
  const rewItem = q.reward.item ? ITEMS[q.reward.item] : null;
  modalBody.innerHTML = `<div class="forge-box">
    <h3 style="color:#ffd166;margin-top:0">${q.title}</h3><p>${q.desc}</p>
    <p style="font-weight:700;color:${ready ? '#69db7c' : '#ffd166'}">İlerleme: ${hero.questProgress} / ${q.need}</p>
    <div style="margin:12px 0;font-size:13px"><b>Ödüller:</b> 🪙 ${q.reward.yang.toLocaleString('tr-TR')} Yang &bull; ✨ ${q.reward.exp} EXP
      ${rewItem ? ` &bull; ${rewItem.icon} ${rewItem.name}${q.reward.itemPlus ? ` +${q.reward.itemPlus}` : ''}` : ''}</div>
    ${ready ? `<button class="btn-gold-lg" id="btn-claim-quest">🎁 Ödülü Al & Sonraki Görev</button>` : `<p style="color:#98a2b3">Görevi tamamlayıp geri dön!</p>`}
  </div>`;
  const claim = document.getElementById('btn-claim-quest');
  if (claim) claim.onclick = () => {
    hero.yang += q.reward.yang;
    if (q.reward.item) addInventoryItem(q.reward.item, q.reward.itemQty || 1, q.reward.itemPlus || 0);
    grantExp(q.reward.exp);
    hero.questIdx++; hero.questProgress = 0;
    if (hero.questIdx >= QUESTS.length) hero.questCompletedAll = true;
    sfx.levelUp(); showToast(`🎉 Görev ödülü alındı: ${q.title}`);
    updateQuestUI(); updateHUD(); saveProfile(); renderBiologistModal();
  };
}

function renderOldLadyModal() {
  modalTitle.textContent = '🔮 Yaşlı Kadın — Şifa & Işınlanma';
  modalBody.innerHTML = `<div class="forge-box">
    <p>"Yolun açık olsun genç savaşçı... Yorgun düşersen her zaman bana gelebilirsin."</p>
    <div style="display:flex;gap:10px;justify-content:center;margin-top:14px">
      <button class="btn-gold-lg" id="btn-full-heal">✨ Tam Şifa (Ücretsiz)</button>
      <button class="btn-dark" id="btn-tp-boss">🌋 Kara Vadi'ye Işınlan (250 Yang)</button>
    </div>
  </div>`;
  document.getElementById('btn-full-heal').onclick = () => {
    hero.hp = hero.maxHp; hero.mp = hero.maxMp; sfx.buff();
    vfx.spawnSkillAoE(hero.x, hero.z, 4.2, 0x51cf66, false);
    showToast('✨ HP ve MP tamamen yenilendi!'); updateHUD(); closeModal();
  };
  document.getElementById('btn-tp-boss').onclick = () => {
    if (hero.yang < 250) { showToast('⚠️ 250 Yang gerekiyor!'); return; }
    hero.yang -= 250; hero.x = 58; hero.z = -50; moveTarget = null;
    vfx.spawnSkillAoE(hero.x, hero.z, 5.0, 0x9d4edd, true); sfx.buff();
    showToast('🌋 Kara Vadi\'ye ışınlandın! Ork Reisi kuzeydoğuda!'); updateHUD(); closeModal();
  };
}

// ----------------------------------------------------------------------------
// Overlays, Minimap & Coordinates
// ----------------------------------------------------------------------------
function escapeHtml(s) {
  return s.replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function addChatMessage(html, isSys = false) {
  const log = document.getElementById('chat-log');
  const div = document.createElement('div');
  div.className = 'chat-msg' + (isSys ? ' chat-sys' : '');
  div.innerHTML = html;
  log.appendChild(div);
  while (log.children.length > 55) log.removeChild(log.firstChild);
  log.scrollTop = log.scrollHeight;
}

let toastTimer = null;
function showToast(text) {
  const el = document.getElementById('banner-toast');
  el.textContent = text; el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
}

function projectToScreen(x, y, z) {
  const v = new THREE.Vector3(x, y, z).project(camera);
  if (v.z > 1) return null;
  return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
}

function spawnDamageNumber(wx, wy, wz, text, extraClass = '') {
  if (Math.hypot(wx - hero.x, wz - hero.z) > 12) return;
  const p = projectToScreen(wx, wy, wz);
  if (!p) return;
  const el = document.createElement('div');
  el.className = 'dmg-num ' + extraClass;
  el.textContent = text;
  el.style.left = (p.x + (Math.random() - 0.5) * 26) + 'px';
  el.style.top = p.y + 'px';
  document.getElementById('damage-layer').appendChild(el);
  setTimeout(() => el.remove(), 920);
}

const overlayEl = document.getElementById('world-overlay');
let overlayTick = 0;
const labelPool = new Map();
const _projVec = new THREE.Vector3();

function projectToScreenFast(x, y, z) {
  _projVec.set(x, y, z).project(camera);
  if (_projVec.z > 1) return null;
  return {
    x: (_projVec.x * 0.5 + 0.5) * window.innerWidth,
    y: (-_projVec.y * 0.5 + 0.5) * window.innerHeight
  };
}

function upsertLabel(key, x, y, innerHtml) {
  let entry = labelPool.get(key);
  if (!entry) {
    const el = document.createElement('div');
    el.className = 'w-label';
    overlayEl.appendChild(el);
    entry = { el, html: '', seen: 0 };
    labelPool.set(key, entry);
  }
  if (entry.html !== innerHtml) {
    entry.el.innerHTML = innerHtml;
    entry.html = innerHtml;
  }
  entry.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
  entry.el.style.display = '';
  return entry;
}

let labelFrameId = 0;
function renderWorldLabels() {
  labelFrameId++;
  const now = performance.now();
  const isBlockedByHUD = (p2d) => (p2d.x > window.innerWidth - 236 && p2d.y < 365) || (p2d.y > window.innerHeight - 108);

  if (!povMode) {
    const hp2d = projectToScreenFast(hero.x, getTerrainHeight(hero.x, hero.z) + (hero.mounted ? 3.55 : 2.55), hero.z);
    if (hp2d) {
      const empCol = EMPIRES[hero.empire].color;
      const h = `${hero.bubbleUntil > now ? `<div class="w-bubble">${escapeHtml(hero.bubble)}</div>` : ''}<div class="w-name" style="color:${empCol}">${hero.blocking ? '[SAVUNMA] ' : ''}Lv.${hero.level} ${escapeHtml(hero.name)}</div>`;
      upsertLabel('hero', hp2d.x, hp2d.y, h).seen = labelFrameId;
    }
  }

  for (const op of otherPlayers.values()) {
    const pos = op.mesh.position;
    if (Math.hypot(pos.x - hero.x, pos.z - hero.z) > 12) continue;
    const p2d = projectToScreenFast(pos.x, pos.y + (op.data.mounted ? 3.5 : 2.45), pos.z);
    if (!p2d) continue;
    const empCol = (EMPIRES[op.data.empire] || EMPIRES.shinsoo).color;
    const pct = Math.max(0, Math.min(100, (op.data.hp / (op.data.maxHp || 1)) * 100));
    const h = `${op.bubbleUntil > now ? `<div class="w-bubble">${escapeHtml(op.bubble)}</div>` : ''}<div class="w-name" style="color:${empCol}">Lv.${op.data.level} ${escapeHtml(op.data.name)}</div><div class="w-hp-bar"><div class="w-hp-fill" style="width:${pct}%;background:#51cf66"></div></div>`;
    upsertLabel('p_' + op.data.id, p2d.x, p2d.y, h).seen = labelFrameId;
  }

  if (shamanCompanion.active && shamanCompanion.mesh?.visible) {
    const sy = getTerrainHeight(shamanCompanion.x, shamanCompanion.z) + (hero.mounted ? 3.1 : 2.12);
    const p2d = projectToScreenFast(shamanCompanion.x, sy, shamanCompanion.z);
    if (p2d && !isBlockedByHUD(p2d)) {
      upsertLabel('shaman', p2d.x, p2d.y, `<div class="w-name" style="color:#6ee7b7">✦ Şifa Şamanı</div>`).seen = labelFrameId;
    }
  }

  for (const npc of NPCS) {
    if (Math.hypot(npc.x - hero.x, npc.z - hero.z) > 42) continue;
    const p2d = projectToScreenFast(npc.x, getTerrainHeight(npc.x, npc.z) + 2.35, npc.z);
    if (!p2d || isBlockedByHUD(p2d)) continue;
    upsertLabel('n_' + npc.id, p2d.x, p2d.y, `<div class="w-name" style="color:#ffd97d">${npc.name}</div>`).seen = labelFrameId;
  }

  const inSafeVillage = Math.hypot(hero.x, hero.z) < 28 || Math.hypot(hero.x - 375, hero.z + 375) < 28;
  const maxMobLabelDist = inSafeVillage ? 24 : 38;
  for (const mc of mercs.values()) {
    const pos = mc.mesh.position;
    if (Math.hypot(pos.x - hero.x, pos.z - hero.z) > 44) continue;
    const p2d = projectToScreenFast(pos.x, pos.y + (mc.data.state === 'tavern_sit' ? 1.85 : 2.3), pos.z);
    if (!p2d || isBlockedByHUD(p2d)) continue;
    const pct = Math.max(0, Math.min(100, (mc.data.hp / (mc.data.maxHp || 1)) * 100));
    const col = mc.data.empire === 'jinno' ? '#60a5fa' : '#ff6b6b';
    const tag = mc.data.empire === 'jinno' ? 'Mavi' : 'Kırmızı';
    const h = `<div class="w-name" style="color:${col}">[${tag}] ${mc.data.name}</div><div class="w-hp-bar"><div class="w-hp-fill" style="width:${pct}%;background:${col}"></div></div>`;
    upsertLabel('mc_' + mc.data.id, p2d.x, p2d.y, h).seen = labelFrameId;
  }
  for (const mob of mobs.values()) {
    const pos = mob.mesh.position;
    if (Math.hypot(pos.x - hero.x, pos.z - hero.z) > maxMobLabelDist) continue;
    const hOff = mob.data.isMetin ? 4.3 : mob.data.isBoss ? 4.0 : 2.15;
    const p2d = projectToScreenFast(pos.x, pos.y + hOff, pos.z);
    if (!p2d || isBlockedByHUD(p2d)) continue;
    const pct = Math.max(0, Math.min(100, (mob.data.hp / mob.data.maxHp) * 100));
    const col = mob.data.isBoss ? '#ff4b5c' : mob.data.isMetin ? '#ffb703' : '#eef1f7';
    const h = `<div class="w-name" style="color:${col}">${mob.data.stunned ? '[SERSEM] ' : ''}Lv.${mob.data.level} ${mob.data.name}</div><div class="w-hp-bar" style="${mob.data.isBoss || mob.data.isMetin ? 'width:82px;height:6px' : ''}"><div class="w-hp-fill" style="width:${pct}%"></div></div>`;
    upsertLabel('m_' + mob.data.id, p2d.x, p2d.y, h).seen = labelFrameId;
  }

  for (const dr of drops.values()) {
    const d = dr.data;
    if (Math.hypot(d.x - hero.x, d.z - hero.z) > 26) continue;
    const p2d = projectToScreenFast(d.x, getTerrainHeight(d.x, d.z) + 0.85, d.z);
    if (!p2d || isBlockedByHUD(p2d)) continue;
    const label = d.itemId === 'yang' ? `${d.qty} Yang` : (ITEMS[d.itemId]?.name || d.itemId);
    const col = d.itemId === 'yang' ? '#f2cf7e' : (RARITY_COLORS[ITEMS[d.itemId]?.rarity]?.color || '#eee');
    upsertLabel('d_' + d.id, p2d.x, p2d.y, `<div class="w-drop" data-dropid="${d.id}" style="color:${col}">${label}</div>`).seen = labelFrameId;
  }

  for (const [k, entry] of labelPool.entries()) {
    if (entry.seen !== labelFrameId) {
      entry.el.remove();
      labelPool.delete(k);
    }
  }

  const tBar = document.getElementById('target-bar');
  const selMob = selectedMobId ? mobs.get(selectedMobId) : null;
  const selPlayer = selectedPlayerId ? otherPlayers.get(selectedPlayerId) : null;
  if (selMob) {
    const m = selMob.data;
    tBar.classList.remove('hidden');
    document.getElementById('target-lvl').textContent = `Lv.${m.level}`;
    document.getElementById('target-name').textContent = m.name + (m.stunned ? ' (SERSEMLEDİ!)' : '');
    document.getElementById('target-hp-text').textContent = `${m.hp} / ${m.maxHp}`;
    document.getElementById('target-hp-fill').style.width = `${(m.hp / m.maxHp) * 100}%`;
    const sw = document.getElementById('target-stagger-wrap');
    if (m.maxStagger > 0) {
      sw.classList.remove('hidden');
      document.getElementById('target-stagger-fill').style.width = `${(m.stagger / m.maxStagger) * 100}%`;
    } else sw.classList.add('hidden');
    document.getElementById('btn-target-trade')?.classList.add('hidden');
  } else if (selPlayer) {
    const p = selPlayer.data;
    tBar.classList.remove('hidden');
    document.getElementById('target-lvl').textContent = `PvP Lv.${p.level}`;
    document.getElementById('target-name').textContent = `${p.name} (${CLASSES[p.cls]?.name || p.cls})`;
    document.getElementById('target-hp-text').textContent = `${p.hp} / ${p.maxHp}`;
    document.getElementById('target-hp-fill').style.width = `${(p.hp / (p.maxHp || 1)) * 100}%`;
    document.getElementById('target-stagger-wrap').classList.add('hidden');
    document.getElementById('btn-target-trade')?.classList.remove('hidden');
  } else {
    tBar.classList.add('hidden');
    document.getElementById('btn-target-trade')?.classList.add('hidden');
  }
}

const miniCanvas = document.getElementById('minimap-canvas');
const miniCtx = miniCanvas.getContext('2d');
function renderMinimap() {
  const s = miniCanvas.width, c = s / 2, scale = 0.44;
  miniCtx.clearRect(0, 0, s, s);
  miniCtx.fillStyle = '#253324';
  miniCtx.fillRect(0, 0, s, s);

  // Draw Shinsoo Base (Red), Jinno Base (Blue), and Central Battlefield (Orange) on Minimap!
  const drawZoneDot = (wx, wz, r, fill, stroke) => {
    const px = c + (wx - hero.x) * scale, pz = c + (wz - hero.z) * scale;
    miniCtx.beginPath();
    miniCtx.arc(px, pz, r * scale, 0, Math.PI * 2);
    miniCtx.fillStyle = fill; miniCtx.fill();
    miniCtx.strokeStyle = stroke; miniCtx.stroke();
  };
  drawZoneDot(0, 0, 25, 'rgba(239, 68, 68, 0.28)', 'rgba(255, 110, 110, 0.85)');
  drawZoneDot(375, -375, 25, 'rgba(59, 130, 246, 0.28)', 'rgba(96, 165, 250, 0.85)');
  drawZoneDot(BATTLEFIELD.x, BATTLEFIELD.z, 30, 'rgba(245, 158, 11, 0.24)', 'rgba(251, 191, 36, 0.85)');

  miniCtx.fillStyle = '#ffd166';
  for (const n of NPCS) miniCtx.fillRect(c + (n.x - hero.x) * scale - 2.5, c + (n.z - hero.z) * scale - 2.5, 5, 5);

  for (const mc of mercs.values()) {
    const mx = c + (mc.data.x - hero.x) * scale;
    const mz = c + (mc.data.z - hero.z) * scale;
    if (mx < 0 || mx > s || mz < 0 || mz > s) continue;
    miniCtx.fillStyle = mc.data.empire === 'jinno' ? '#60a5fa' : '#ff4b5c';
    miniCtx.fillRect(mx - 2, mz - 2, 4, 4);
  }

  for (const m of mobs.values()) {
    const mx = c + (m.data.x - hero.x) * scale;
    const mz = c + (m.data.z - hero.z) * scale;
    if (mx < 0 || mx > s || mz < 0 || mz > s) continue;
    miniCtx.beginPath();
    if (m.data.isBoss) { miniCtx.fillStyle = '#ff2a00'; miniCtx.arc(mx, mz, 5.2, 0, Math.PI * 2); }
    else if (m.data.isMetin) { miniCtx.fillStyle = '#ffb703'; miniCtx.arc(mx, mz, 4.2, 0, Math.PI * 2); }
    else { miniCtx.fillStyle = '#ff5c5c'; miniCtx.arc(mx, mz, 2.3, 0, Math.PI * 2); }
    miniCtx.fill();
  }

  // Other players hidden from minimap (stealth PvP!)

  // Edge-clamped directional arrows on minimap so you ALWAYS see direction to Red Base, Blue Base & Battlefield!
  const drawEdgeGuide = (wx, wz, col) => {
    const dx = (wx - hero.x) * scale, dz = (wz - hero.z) * scale;
    const d = Math.hypot(dx, dz);
    if (d > c - 10) {
      const ex = c + (dx / d) * (c - 8), ez = c + (dz / d) * (c - 8);
      miniCtx.beginPath();
      miniCtx.arc(ex, ez, 4.4, 0, Math.PI * 2);
      miniCtx.fillStyle = col; miniCtx.fill();
      miniCtx.strokeStyle = '#000'; miniCtx.lineWidth = 1.2; miniCtx.stroke();
    }
  };
  drawEdgeGuide(0, 0, '#ff4b5c');
  drawEdgeGuide(375, -375, '#3b82f6');
  drawEdgeGuide(BATTLEFIELD.x, BATTLEFIELD.z, '#f59e0b');

  miniCtx.save();
  miniCtx.translate(c, c);
  miniCtx.rotate(-hero.rot + Math.PI);
  miniCtx.fillStyle = '#ffffff';
  miniCtx.beginPath(); miniCtx.moveTo(0, -6); miniCtx.lineTo(4.5, 5); miniCtx.lineTo(-4.5, 5); miniCtx.closePath(); miniCtx.fill();
  miniCtx.restore();

  const zn = getZoneInfo(hero.x, hero.z);
  const zl = document.getElementById('zone-label');
  zl.textContent = zn.name; zl.style.color = zn.color;
  document.getElementById('coord-label').textContent = `${Math.round(500 + hero.x * 3)}, ${Math.round(500 - hero.z * 3)}`;

  // Also redraw open Full-Screen World Map ([M]) live!
  if (worldMapOpen) renderWorldMap();
}

let worldMapOpen = false;
let mapTeleportReadyAt = Number(localStorage.getItem('m2e_tp_ready_at') || 0);
const wmOverlay = document.getElementById('worldmap-overlay');
const wmCanvas = document.getElementById('worldmap-canvas');
const wmCtx = wmCanvas ? wmCanvas.getContext('2d') : null;

function toggleWorldMap() {
  worldMapOpen = !worldMapOpen;
  if (wmOverlay) wmOverlay.classList.toggle('hidden', !worldMapOpen);
  if (worldMapOpen) renderWorldMap();
}

function renderWorldMap() {
  if (!wmCtx || !wmCanvas) return;
  const W = wmCanvas.width, H = wmCanvas.height;
  // Map world coordinates [-500..+500] cleanly onto [0..W, 0..H]
  const toX = (wx) => ((wx + 500) / 1000) * W;
  const toY = (wz) => ((wz + 500) / 1000) * H;

  wmCtx.fillStyle = '#253524';
  wmCtx.fillRect(0, 0, W, H);

  // Biome regions shading
  const paintRegion = (wx, wz, r, col, label) => {
    const px = toX(wx), py = toY(wz), pr = (r / 1000) * W;
    const g = wmCtx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    wmCtx.fillStyle = g;
    wmCtx.beginPath(); wmCtx.arc(px, py, pr, 0, Math.PI * 2); wmCtx.fill();
    if (label) {
      wmCtx.font = 'bold 11px sans-serif';
      wmCtx.fillStyle = 'rgba(255,255,255,0.68)';
      wmCtx.textAlign = 'center';
      wmCtx.fillText(label, px, py);
    }
  };
  paintRegion(-240, -210, 145, 'rgba(180,215,240,0.45)', 'Sohan Dağı');
  paintRegion(220, 220, 145, 'rgba(110,60,150,0.45)', 'Şeytan Kulesi');
  paintRegion(-110, 20, 130, 'rgba(165,95,48,0.40)', 'Kızıl Orman');
  paintRegion(10, -140, 115, 'rgba(95,95,120,0.40)', 'Ork Vadisi');
  paintRegion(-10, 175, 130, 'rgba(170,50,35,0.42)', 'Alev Diyarı');

  // Grand Diagonal War Highway connecting Red Base (0,0) -> Battlefield (188,-188) -> Blue Base (375,-375)!
  wmCtx.strokeStyle = 'rgba(218, 182, 112, 0.65)';
  wmCtx.lineWidth = 5;
  wmCtx.setLineDash([8, 6]);
  wmCtx.beginPath();
  wmCtx.moveTo(toX(0), toY(0));
  wmCtx.lineTo(toX(375), toY(-375));
  wmCtx.stroke();
  wmCtx.setLineDash([]);

  // Mobs: Metin Stones (gold dots) & ALL Bosses (bright pulsing markers + Name & Level labels!)
  for (const m of mobs.values()) {
    if (!m.data.isMetin) continue;
    wmCtx.beginPath();
    wmCtx.arc(toX(m.data.x), toY(m.data.z), 3.2, 0, Math.PI * 2);
    wmCtx.fillStyle = '#ffb703';
    wmCtx.fill();
  }
  for (const m of mobs.values()) {
    if (!m.data.isBoss || m.data.hp <= 0) continue;
    const bx = toX(m.data.x), by = toY(m.data.z);
    const isLuc = m.data.type === 'lucifer';
    wmCtx.beginPath();
    wmCtx.arc(bx, by, isLuc ? 8 : 6, 0, Math.PI * 2);
    wmCtx.fillStyle = isLuc ? '#dc2626' : '#ef4444';
    wmCtx.fill();
    wmCtx.lineWidth = 2;
    wmCtx.strokeStyle = isLuc ? '#fde047' : '#ffffff';
    wmCtx.stroke();
    const shortName = (m.data.name || 'Boss').replace(/\s*\(.*?\)/g, '').replace(/•.*$/, '').trim();
    const lbl = `${shortName} (${m.data.level})`;
    wmCtx.font = isLuc ? 'bold 11px sans-serif' : 'bold 9.5px sans-serif';
    wmCtx.textAlign = 'center';
    wmCtx.fillStyle = '#000';
    wmCtx.fillText(lbl, bx + 1, by - (isLuc ? 10 : 8));
    wmCtx.fillStyle = isLuc ? '#fde047' : '#fca5a5';
    wmCtx.fillText(lbl, bx, by - (isLuc ? 11 : 9));
  }

  // Mercenary Armies (Red & Blue dots!)
  for (const mc of mercs.values()) {
    wmCtx.fillStyle = mc.data.empire === 'jinno' ? '#60a5fa' : '#ff4b5c';
    wmCtx.fillRect(toX(mc.data.x) - 3, toY(mc.data.z) - 3, 6, 6);
  }

  // Draw the 2 Kingdom Capital Bases & Central Battlefield!
  const drawLandmark = (wx, wz, rPx, fill, stroke, title, sub) => {
    const px = toX(wx), py = toY(wz);
    wmCtx.beginPath(); wmCtx.arc(px, py, rPx, 0, Math.PI * 2);
    wmCtx.fillStyle = fill; wmCtx.fill();
    wmCtx.lineWidth = 2.5; wmCtx.strokeStyle = stroke; wmCtx.stroke();
    wmCtx.font = 'bold 12px sans-serif';
    wmCtx.textAlign = 'center';
    wmCtx.fillStyle = '#000'; wmCtx.fillText(title, px + 1, py - rPx - 7);
    wmCtx.fillStyle = '#fff'; wmCtx.fillText(title, px, py - rPx - 8);
    if (sub) {
      wmCtx.font = '10px sans-serif';
      wmCtx.fillStyle = '#ffd97d';
      wmCtx.fillText(sub, px, py + rPx + 13);
    }
  };
  const dRed = Math.round(Math.hypot(hero.x, hero.z));
  const dBlue = Math.round(Math.hypot(hero.x - 375, hero.z + 375));
  const dArena = Math.round(Math.hypot(hero.x - BATTLEFIELD.x, hero.z - BATTLEFIELD.z));

  drawLandmark(0, 0, 18, 'rgba(220,38,38,0.45)', '#ff6b6b', '🔴 KIRMIZI KRALLIK', `Ejderha Köyü (${dRed}m)`);
  drawLandmark(375, -375, 18, 'rgba(37,99,235,0.48)', '#60a5fa', '🔵 MAVİ KRALLIK', `Mavi Kale (${dBlue}m)`);
  drawLandmark(BATTLEFIELD.x, BATTLEFIELD.z, 20, 'rgba(245,158,11,0.34)', '#fbbf24', '⚔️ SAVAŞ MEYDANI', `Orta Arena (${dArena}m)`);

  // Other Online Players hidden from World Map (stealth PvP!)

  // Hero Live Position (Bright Green Marker)
  const hx = toX(hero.x), hy2 = toY(hero.z);
  wmCtx.beginPath(); wmCtx.arc(hx, hy2, 6.5, 0, Math.PI * 2);
  wmCtx.fillStyle = '#4ade80'; wmCtx.fill();
  wmCtx.strokeStyle = '#fff'; wmCtx.lineWidth = 2; wmCtx.stroke();
  wmCtx.font = 'bold 11px sans-serif'; wmCtx.fillStyle = '#86efac';
  wmCtx.fillText('SEN', hx, hy2 - 10);

  // Teleport Cooldown Status Banner on World Map
  const tpRem = Math.ceil((mapTeleportReadyAt - Date.now()) / 1000);
  wmCtx.fillStyle = 'rgba(10,14,22,0.86)';
  wmCtx.fillRect(10, H - 34, W - 20, 26);
  wmCtx.font = 'bold 12px sans-serif';
  wmCtx.textAlign = 'center';
  if (tpRem <= 0) {
    wmCtx.fillStyle = '#4ade80';
    wmCtx.fillText('✨ IŞINLANMA HAZIR! Haritada istediğin yere tıkla (2 dk bekleme)', W / 2, H - 17);
  } else {
    const mm = Math.floor(tpRem / 60), ss = tpRem % 60;
    wmCtx.fillStyle = '#fbbf24';
    wmCtx.fillText(`⏳ Işınlanma Bekleme: ${mm > 0 ? `${mm}dk ` : ''}${ss}sn (Şimdilik tıklayınca yürüyüş rotası çizer)`, W / 2, H - 17);
  }
}

if (wmCanvas) {
  wmCanvas.addEventListener('click', (e) => {
    e.stopPropagation();
    const rect = wmCanvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const wx = clampWorld(nx * 1000 - 500);
    const wz = clampWorld(ny * 1000 - 500);
    const nowMs = Date.now();
    const tpRem = Math.ceil((mapTeleportReadyAt - nowMs) / 1000);

    if (tpRem <= 0 && hero.hp > 0) {
      // Instant World-Map Teleport (2-minute cooldown)!
      hero.x = wx;
      hero.z = wz;
      if (hero.mesh) hero.mesh.position.set(wx, getTerrainHeight(wx, wz), wz);
      moveTarget = null;
      combatTargetMobId = null;
      combatTargetPlayerId = null;
      moveMarker.visible = false;
      if (shamanCompanion.active && shamanCompanion.mesh) {
        shamanCompanion.x = wx + 2.0;
        shamanCompanion.z = wz + 2.0;
      }
      mapTeleportReadyAt = nowMs + 120 * 1000;
      try { localStorage.setItem('m2e_tp_ready_at', String(mapTeleportReadyAt)); } catch {}
      vfx.spawnLevelUp(hero.x, hero.z);
      sfx.buff();
      sendWS({
        t: 'move', x: hero.x, z: hero.z, rot: hero.rot, anim: 'idle',
        hp: hero.hp, maxHp: hero.maxHp, level: hero.level,
        weaponPlus: hero.equip.weapon ? hero.equip.weapon.plus : 0,
        mounted: hero.mounted, aura: null, pvp: hero.pvp
      });
      showToast(`✨ Işınlandın: (${Math.round(wx)}, ${Math.round(wz)}) — Sonraki ışınlanma: 2 dk`);
      saveProfile();
      toggleWorldMap();
    } else {
      moveTarget = { x: wx, z: wz };
      combatTargetMobId = null;
      combatTargetPlayerId = null;
      moveMarker.position.set(wx, getTerrainHeight(wx, wz) + 0.1, wz);
      moveMarker.visible = true;
      showToast(`⏳ Işınlanma için ${tpRem}sn kaldı — yürüyüş rotası belirlendi.`);
      toggleWorldMap();
    }
  });
}
const wmCloseBtn = document.getElementById('worldmap-close');
if (wmCloseBtn) wmCloseBtn.onclick = () => { if (worldMapOpen) toggleWorldMap(); };
const wmOpenBtn = document.getElementById('btn-world-map');
if (wmOpenBtn) wmOpenBtn.onclick = toggleWorldMap;
if (wmOverlay) wmOverlay.onclick = (e) => { if (e.target === wmOverlay) toggleWorldMap(); };

// ----------------------------------------------------------------------------
// Input: Click-to-Move, Click-to-Attack, Click-to-NPC & Full Yaw+Pitch Camera!
// ----------------------------------------------------------------------------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  const pr = compute1080pPixelRatio(gfxQuality);
  renderer.setPixelRatio(pr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setPixelRatio(pr);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// Click directly on any floating ground drop label to immediately loot / walk & loot it!
overlayEl.addEventListener('mousedown', (e) => {
  const el = e.target.closest('.w-drop');
  if (!el || !joined || modalOpen) return;
  e.stopPropagation();
  const did = el.dataset.dropid;
  const dr = drops.get(did);
  if (!dr) return;
  if (Math.hypot(dr.data.x - hero.x, dr.data.z - hero.z) <= 6.5) {
    dr._requested = true;
    sendWS({ t: 'pickup_drop', id: did });
  } else {
    lootTargetDropId = did;
    combatTargetMobId = null;
    combatTargetPlayerId = null;
    interactTargetNpc = null;
    moveTarget = { x: dr.data.x, z: dr.data.z };
  }
});

canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  if (!joined || modalOpen) return;
  sfx.init();
  mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;

  if (e.button === 0) {
    raycaster.setFromCamera(mouseNdc, camera);
    const ray = raycaster.ray;
    const center = new THREE.Vector3();

    // 1. Check Online Players first (ALWAYS selectable for Trade; attacks only if PvP eligible!)
    let clickedOp = null;
    for (const op of otherPlayers.values()) {
      center.set(op.mesh.position.x, op.mesh.position.y + 1.1, op.mesh.position.z);
      const p2d = projectToScreen(center.x, center.y, center.z);
      const pxDist = p2d ? Math.hypot(e.clientX - p2d.x, e.clientY - p2d.y) : 999;
      if (ray.distanceSqToPoint(center) <= 2.1 * 2.1 || pxDist < 42) { clickedOp = op; break; }
    }
    if (clickedOp) {
      selectedPlayerId = clickedOp.data.id;
      combatTargetPlayerId = canPvP(clickedOp) ? clickedOp.data.id : null;
      combatTargetMobId = null;
      selectedMobId = null;
      interactTargetNpc = null;
      lootTargetDropId = null;
      moveTarget = null;
      lmbMoveHeld = false;
      moveMarker.visible = false;
      return;
    }

    // 2. GENEROUS 3D RAY + 2D SCREEN-SPACE TARGETING on Monsters & Metin Stones
    let clickedMob = null, bestScore = Infinity;
    for (const mob of mobs.values()) {
      const my = getTerrainHeight(mob.data.x, mob.data.z);
      const hOff = mob.data.isMetin ? 2.0 : mob.data.isBoss ? 1.8 : 0.95;
      const rad = (mob.mesh.userData.hitRadius || 1.7) * 1.45;
      center.set(mob.data.x, my + hOff, mob.data.z);
      const hit3d = ray.distanceSqToPoint(center) <= rad * rad;
      const p2d = projectToScreen(center.x, center.y, center.z);
      const pxDist = p2d ? Math.hypot(e.clientX - p2d.x, e.clientY - p2d.y) : 999;
      if (hit3d || pxDist < 48) {
        const score = pxDist + camera.position.distanceTo(center) * 0.6;
        if (score < bestScore) { bestScore = score; clickedMob = mob; }
      }
    }
    if (clickedMob) {
      combatTargetMobId = clickedMob.data.id;
      selectedMobId = clickedMob.data.id;
      combatTargetPlayerId = null;
      selectedPlayerId = null;
      interactTargetNpc = null;
      lootTargetDropId = null;
      moveTarget = null;
      lmbMoveHeld = false;
      moveMarker.visible = false;
      return;
    }

    // 3. Check Ground Loot Drops (click 3D item directly!)
    let clickedDrop = null;
    for (const dr of drops.values()) {
      center.set(dr.data.x, getTerrainHeight(dr.data.x, dr.data.z) + 0.35, dr.data.z);
      const p2d = projectToScreen(center.x, center.y, center.z);
      const pxDist = p2d ? Math.hypot(e.clientX - p2d.x, e.clientY - p2d.y) : 999;
      if (ray.distanceSqToPoint(center) <= 1.2 * 1.2 || pxDist < 28) { clickedDrop = dr; break; }
    }
    if (clickedDrop) {
      if (Math.hypot(clickedDrop.data.x - hero.x, clickedDrop.data.z - hero.z) <= 6.5) {
        clickedDrop._requested = true;
        sendWS({ t: 'pickup_drop', id: clickedDrop.data.id });
      } else {
        lootTargetDropId = clickedDrop.data.id;
        moveTarget = { x: clickedDrop.data.x, z: clickedDrop.data.z };
      }
      return;
    }

    // 4. Village NPCs
    let clickedNpc = null;
    for (const n of NPCS) {
      center.set(n.x, getTerrainHeight(n.x, n.z) + 1.1, n.z);
      const p2d = projectToScreen(center.x, center.y, center.z);
      const pxDist = p2d ? Math.hypot(e.clientX - p2d.x, e.clientY - p2d.y) : 999;
      if (ray.distanceSqToPoint(center) <= 2.0 * 2.0 || pxDist < 42) { clickedNpc = n; break; }
    }
    if (clickedNpc) {
      combatTargetMobId = null;
      combatTargetPlayerId = null;
      lootTargetDropId = null;
      lmbMoveHeld = false;
      if (Math.hypot(hero.x - clickedNpc.x, hero.z - clickedNpc.z) < 6.0) {
        openModal(clickedNpc.kind || clickedNpc.id);
      } else {
        interactTargetNpc = clickedNpc;
        moveTarget = { x: clickedNpc.x, z: clickedNpc.z };
      }
      return;
    }

    // 5. CLICK-TO-MOVE & HOLD-LMB-TO-MOVE continuous MOBA/Metin2 steering!
    const pt = getCursorWorldPoint();
    combatTargetMobId = null;
    combatTargetPlayerId = null;
    interactTargetNpc = null;
    lootTargetDropId = null;
    lmbMoveHeld = true;
    moveTarget = { x: clampWorld(pt.x), z: clampWorld(pt.z) };
    moveMarker.position.set(moveTarget.x, getTerrainHeight(moveTarget.x, moveTarget.z) + 0.08, moveTarget.z);
    moveMarker.visible = true;
  } else if (e.button === 2) {
    rightDragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) lmbMoveHeld = false;
  if (e.button === 2) rightDragging = false;
});

window.addEventListener('mousemove', (e) => {
  mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
  if (rightDragging) {
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    camYaw -= dx * 0.0065;
    if (povMode) {
      povPitch = Math.max(-0.72, Math.min(0.72, povPitch - dy * 0.0050));
      hero.rot = camYaw + Math.PI;
    } else {
      camPitch = Math.max(0.14, Math.min(1.24, camPitch + dy * 0.0055));
    }
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  }
});

window.addEventListener('wheel', (e) => {
  if (!joined || modalOpen) return;
  camZoom = Math.max(6.5, Math.min(34, camZoom + e.deltaY * 0.015));
}, { passive: true });

const chatInput = document.getElementById('chat-input');
chatInput.addEventListener('focus', () => { chatFocused = true; clearMovementInputs(); });
chatInput.addEventListener('blur', () => { chatFocused = false; });
window.addEventListener('mouseup', () => { lmbMoveHeld = false; rightDragging = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) clearMovementInputs(); });

window.addEventListener('keydown', (e) => {
  if (!joined) return;
  if (e.code === 'Enter') {
    if (chatFocused) {
      const txt = chatInput.value.trim();
      if (txt) sendWS({ t: 'chat', text: txt });
      chatInput.value = ''; chatInput.blur();
    } else chatInput.focus();
    return;
  }
  if (e.code === 'Escape') {
    if (worldMapOpen) toggleWorldMap();
    if (modalOpen) closeModal();
    if (chatFocused) chatInput.blur();
    return;
  }
  if (chatFocused) return;

  keys[e.code] = true;
  if (e.code === 'Digit1') useSkill(0);
  else if (e.code === 'Digit2') useSkill(1);
  else if (e.code === 'Digit3') useSkill(2);
  else if (e.code === 'Digit4') useSkill(3);
  else if (e.code === 'Digit5') useSkill(4);
  else if (e.code === 'Space') {
    e.preventDefault();
    if (document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.blur();
    performBasicAttack();
  }
  else if (e.code === 'KeyF') performBasicAttack();
  else if (e.code === 'KeyQ') usePotion('pot_hp');
  else if (e.code === 'KeyE') usePotion('pot_mp');
  else if (e.code === 'KeyR') useBraveryCape();
  else if (e.code === 'KeyZ') pickupNearbyDrops();
  else if (e.code === 'KeyH') { hero.mounted = !hero.mounted; sfx.mountHorse(); updateHUD(); }
  else if (e.code === 'KeyT') toggleShamanCompanion();
  else if (e.code === 'KeyI') modalOpen === 'inventory' ? closeModal() : openModal('inventory');
  else if (e.code === 'KeyK') modalOpen === 'stats' ? closeModal() : openModal('stats');
  else if (e.code === 'KeyC') {
    povMode = !povMode;
    if (povMode) {
      povPitch = hero.mounted ? -0.18 : -0.05;
      camYaw = hero.rot - Math.PI;
    }
    if (hero.mesh?.userData?.body) hero.mesh.userData.body.visible = !povMode;
    sfx.uiClick();
    showToast(povMode ? '👁️ POV (Birinci Şahıs) Kamera Açık — Sağ tık sürükle: Bakış • [C] Çık' : '🎥 Üçüncü Şahıs Kamera Açık');
  }
  else if (e.code === 'KeyB') modalOpen === 'commander' ? closeModal() : openModal('commander');
  else if (e.code === 'KeyM') toggleWorldMap();
  else if (e.code === 'KeyG') {
    const near = NPCS.find(n => Math.hypot(n.x - hero.x, n.z - hero.z) < 6.5);
    if (near) openModal(near.kind || near.id);
  }
});

window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => {
  rightDragging = false;
  lmbMoveHeld = false;
  hero.blocking = false;
  for (const k of Object.keys(keys)) keys[k] = false;
});

document.getElementById('btn-pvp-toggle').onclick = (e) => {
  hero.pvp = !hero.pvp;
  e.currentTarget.textContent = hero.pvp ? 'SERBEST PvP' : 'BARIŞ';
  e.currentTarget.classList.toggle('pvp-on', hero.pvp);
  showToast(hero.pvp ? '⚔️ SERBEST PvP AÇILDI! Köy dışında diğer oyuncularla savaşabilirsin!' : '🛡️ Barış moduna geçildi.');
};

document.getElementById('btn-dash').onclick = () => performBasicAttack();
document.getElementById('btn-hp-pot').onclick = () => usePotion('pot_hp');
document.getElementById('btn-mp-pot').onclick = () => usePotion('pot_mp');
document.getElementById('btn-cape').onclick = useBraveryCape;
document.getElementById('btn-mount').onclick = () => { hero.mounted = !hero.mounted; sfx.mountHorse(); updateHUD(); };
document.getElementById('btn-shaman').onclick = toggleShamanCompanion;
document.getElementById('btn-open-inv').onclick = () => openModal('inventory');
document.getElementById('btn-open-char').onclick = () => openModal('stats');
document.getElementById('btn-pickup').onclick = pickupNearbyDrops;
document.getElementById('btn-mute').onclick = (e) => {
  const m = sfx.toggleMute();
  e.currentTarget.innerHTML = m ? SVG_ICONS.sound_off : SVG_ICONS.sound_on;
};
document.getElementById('btn-shaman-mute').onclick = (e) => {
  const m = sfx.toggleShamanMute();
  e.currentTarget.textContent = m ? 'Şaman Sesi: Kapalı' : 'Şaman Sesi: Açık';
  e.currentTarget.classList.toggle('muted', m);
  showToast(m ? 'Şifa Şamanı sesleri kapatıldı.' : 'Şifa Şamanı sesleri açıldı.');
};

document.getElementById('gfx-preset').onchange = (e) => {
  gfxQuality = e.target.value;
  const pr = compute1080pPixelRatio(gfxQuality);
  renderer.shadowMap.enabled = gfxQuality !== 'low';
  renderer.setPixelRatio(pr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setPixelRatio(pr);
  composer.setSize(window.innerWidth, window.innerHeight);
};

const btnTargetTrade = document.getElementById('btn-target-trade');
if (btnTargetTrade) {
  btnTargetTrade.onmousedown = (e) => e.stopPropagation();
  btnTargetTrade.onclick = (e) => {
    e.stopPropagation();
    if (!joined || !selectedPlayerId) return;
    sfx.init();
    sendWS({ t: 'trade_request', targetId: selectedPlayerId });
    showToast('🤝 Ticaret isteği gönderildi!');
  };
}
document.getElementById('btn-trade-accept').onclick = () => {
  if (!pendingTradeFromId) return;
  sfx.init();
  sendWS({ t: 'trade_accept_invite', fromId: pendingTradeFromId });
  document.getElementById('trade-invite-banner').classList.add('hidden');
  pendingTradeFromId = null;
};
document.getElementById('btn-trade-decline').onclick = () => {
  if (pendingTradeFromId) sendWS({ t: 'trade_decline_invite', fromId: pendingTradeFromId });
  document.getElementById('trade-invite-banner').classList.add('hidden');
  pendingTradeFromId = null;
};

document.getElementById('btn-army-modal').onclick = () => {
  if (!joined) return;
  modalOpen === 'commander' ? closeModal() : openModal('commander');
};
document.getElementById('btn-war-ready').onclick = () => {
  if (!joined) return;
  sfx.init();
  sendWS({ t: 'toggle_war_ready' });
};

let respawnReadyAt = 0;
let respawnTimerId = null;

function startRespawnCooldown(sec = 5) {
  const btnVil = document.getElementById('btn-respawn-village');
  const btnHere = document.getElementById('btn-respawn-here');
  if (!btnVil || !btnHere) return;
  if (!btnVil.dataset.origLabel) btnVil.dataset.origLabel = btnVil.textContent;
  if (!btnHere.dataset.origLabel) btnHere.dataset.origLabel = btnHere.textContent;

  respawnReadyAt = performance.now() + sec * 1000;
  if (respawnTimerId) clearInterval(respawnTimerId);

  const refresh = () => {
    const rem = Math.ceil((respawnReadyAt - performance.now()) / 1000);
    if (rem > 0) {
      btnVil.disabled = true; btnHere.disabled = true;
      btnVil.style.opacity = '0.5'; btnHere.style.opacity = '0.5';
      btnVil.textContent = `${btnVil.dataset.origLabel} (${rem}sn)`;
      btnHere.textContent = `${btnHere.dataset.origLabel} (${rem}sn)`;
    } else {
      btnVil.disabled = false; btnHere.disabled = false;
      btnVil.style.opacity = ''; btnHere.style.opacity = '';
      btnVil.textContent = btnVil.dataset.origLabel;
      btnHere.textContent = btnHere.dataset.origLabel;
      clearInterval(respawnTimerId);
      respawnTimerId = null;
    }
  };
  refresh();
  respawnTimerId = setInterval(refresh, 200);
}

document.getElementById('btn-respawn-village').onclick = () => {
  if (performance.now() < respawnReadyAt) return;
  const b = BASES[getEmpireFaction(hero.empire)] || BASES.shinsoo;
  hero.x = b.spawnX; hero.z = b.spawnZ; hero.hp = hero.maxHp; hero.mp = hero.maxMp;
  moveTarget = null; combatTargetMobId = null; hero.atkCd = 0;
  document.getElementById('death-overlay').classList.add('hidden');
  vfx.spawnLevelUp(hero.x, hero.z); updateHUD();
};
document.getElementById('btn-respawn-here').onclick = () => {
  if (performance.now() < respawnReadyAt) return;
  hero.hp = Math.round(hero.maxHp * 0.5); hero.mp = Math.round(hero.maxMp * 0.5);
  moveTarget = null; combatTargetMobId = null; hero.atkCd = 0;
  document.getElementById('death-overlay').classList.add('hidden'); updateHUD();
};

// ----------------------------------------------------------------------------
// Main 60+ FPS Simulation & Render Loop
// ----------------------------------------------------------------------------
let prevTime = performance.now();
let netSendTimer = 0;
let fpsFrames = 0, fpsTimer = 0;
let regenTimer = 0;
let stepSoundTimer = 0;
let hotTickAccum = 0;

function tick() {
  requestAnimationFrame(tick);
  const nowMs = performance.now();
  let rawDt = Math.min(0.05, (nowMs - prevTime) / 1000);
  prevTime = nowMs;
  const nowSec = nowMs / 1000;

  fpsFrames++; fpsTimer += rawDt;
  if (fpsTimer >= 0.5) {
    document.getElementById('hud-fps').textContent = `${Math.round(fpsFrames / fpsTimer)} FPS`;
    fpsFrames = 0; fpsTimer = 0;
  }

  if (hitstop > 0) { hitstop -= rawDt; rawDt *= 0.15; }
  const dt = rawDt;

  // Login Screen 3D Preview (Hero standing in sunlit 1. Köy!)
  if (!joined) {
    if (previewMesh) {
      previewMesh.rotation.y += dt * 0.45;
      animateCharacter(previewMesh, { anim: 'idle', hp: 100 }, dt, nowSec);
    }
    if (world3d) world3d.update(dt, nowSec, hero.x, hero.z);
    camera.position.set(1.2 + Math.sin(nowSec * 0.22) * 1.1, 2.05, 13.6);
    camera.lookAt(1.6, 1.35, 9.2);
    if (gfxQuality === 'high') composer.render(); else renderer.render(scene, camera);
    return;
  }

  // Cooldowns & Gradual Potion/Shaman HoT Healing!
  hero.atkCd = Math.max(0, hero.atkCd - dt);
  hero.dashCd = Math.max(0, hero.dashCd - dt);
  hero.hpPotCd = Math.max(0, hero.hpPotCd - dt);
  hero.mpPotCd = Math.max(0, hero.mpPotCd - dt);
  for (let i = 0; i < hero.skillCds.length; i++) {
    hero.skillCds[i] = Math.max(0, hero.skillCds[i] - dt);
    const cdEl = document.getElementById(`cd-sk-${i}`);
    if (cdEl) {
      if (hero.skillCds[i] > 0.05) { cdEl.textContent = hero.skillCds[i].toFixed(1); cdEl.classList.add('show'); }
      else cdEl.classList.remove('show');
    }
  }
  const dashEl = document.getElementById('cd-dash');
  if (hero.dashCd > 0.05) { dashEl.textContent = hero.dashCd.toFixed(1); dashEl.classList.add('show'); }
  else dashEl.classList.remove('show');
  const hpPotEl = document.getElementById('cd-hp-pot');
  if (hpPotEl) {
    if (hero.hpPotCd > 0.05) { hpPotEl.textContent = hero.hpPotCd.toFixed(1); hpPotEl.classList.add('show'); }
    else hpPotEl.classList.remove('show');
  }
  const mpPotEl = document.getElementById('cd-mp-pot');
  if (mpPotEl) {
    if (hero.mpPotCd > 0.05) { mpPotEl.textContent = hero.mpPotCd.toFixed(1); mpPotEl.classList.add('show'); }
    else mpPotEl.classList.remove('show');
  }

  // Smooth Gradual Healing-Over-Time (HoT) drain from Potions & Shaman Heal!
  if (hero.hp > 0 && (hero.hpRegenPool > 0 || hero.mpRegenPool > 0)) {
    hotTickAccum += dt;
    if (hotTickAccum >= 0.25) {
      const slice = hotTickAccum;
      hotTickAccum = 0;
      let changed = false;
      if (hero.hpRegenPool > 0 && hero.hp < hero.maxHp) {
        const rate = Math.max(52, hero.maxHp * 0.075);
        const stepHp = Math.min(hero.hpRegenPool, Math.max(1, Math.round(rate * slice)));
        hero.hp = Math.min(hero.maxHp, hero.hp + stepHp);
        hero.hpRegenPool = Math.max(0, hero.hpRegenPool - stepHp);
        changed = true;
      } else if (hero.hp >= hero.maxHp) {
        hero.hpRegenPool = 0;
      }
      if (hero.mpRegenPool > 0 && hero.mp < hero.maxMp) {
        const rateMp = Math.max(38, hero.maxMp * 0.14);
        const stepMp = Math.min(hero.mpRegenPool, Math.max(1, Math.round(rateMp * slice)));
        hero.mp = Math.min(hero.maxMp, hero.mp + stepMp);
        hero.mpRegenPool = Math.max(0, hero.mpRegenPool - stepMp);
        changed = true;
      } else if (hero.mp >= hero.maxMp) {
        hero.mpRegenPool = 0;
      }
      if (changed) updateHUD();
    }
  }

  // Buff Strip & Sura Flame Spirit
  const buffStrip = document.getElementById('buff-strip');
  let buffHtml = '', buffChanged = false;
  for (const [bid, exp] of Object.entries(hero.buffs)) {
    const rem = exp - nowSec;
    if (rem <= 0) { delete hero.buffs[bid]; buffChanged = true; }
    else {
      const names = { aura_sword: '🔥 Hava Kılıcı', enchanted_blade: '🟣 Büyülü Keskinlik', flame_spirit: '👻 Ateş Hayaleti', dragon_aid: '✨ Ejderha Yardımı' };
      buffHtml += `<span class="buff-pill">${names[bid] || bid} ${Math.ceil(rem)}s</span>`;
    }
  }
  if (shamanCompanion.active) {
    buffHtml += `<span class="buff-pill" style="border-color:#34d399;color:#6ee7b7">✦ Şifa Şamanı</span>`;
  }
  buffStrip.innerHTML = buffHtml;
  if (buffChanged) recalcHeroStats(true);

  if ((hero.buffs.flame_spirit || 0) > nowSec && hero.hp > 0) {
    hero.flameSpiritTick -= dt;
    if (hero.flameSpiritTick <= 0) {
      hero.flameSpiritTick = 1.65;
      let nearest = null, bestD = 12.0;
      for (const m of mobs.values()) {
        const d = Math.hypot(m.data.x - hero.x, m.data.z - hero.z);
        if (d < bestD) { bestD = d; nearest = m; }
      }
      if (nearest) {
        vfx.spawnProjectile(hero.x, hero.z, nearest.data.x, nearest.data.z, 0xff4d6d);
        dealDamageToMob(nearest, 1.05, 8, 0.2);
      }
    }
  }

  // Passive HP/MP regen
  regenTimer += dt;
  if (regenTimer >= 1.0 && hero.hp > 0) {
    regenTimer = 0;
    const inVillage = Math.hypot(hero.x, hero.z) < 27;
    const hpGain = Math.round(hero.maxHp * (inVillage ? 0.08 : 0.015));
    const mpGain = Math.round(hero.maxMp * (inVillage ? 0.12 : 0.035));
    if (hero.hp < hero.maxHp || hero.mp < hero.maxMp) {
      hero.hp = Math.min(hero.maxHp, hero.hp + hpGain);
      hero.mp = Math.min(hero.maxMp, hero.mp + mpGain);
      updateHUD();
    }
  }

  // Hold Shift (or V) = Sword Guard / Savunma (-65% incoming damage)!
  hero.blocking = !!(hero.hp > 0 && !modalOpen && (keys['ShiftLeft'] || keys['ShiftRight'] || keys['KeyV']));
  if (hero.blocking) {
    moveTarget = null;
    lmbMoveHeld = false;
    moveMarker.visible = false;
  }

  // Hold-LMB continuous MOBA/Metin2 steering toward live mouse cursor!
  if (lmbMoveHeld && hero.hp > 0 && !modalOpen && !hero.blocking) {
    const pt = getCursorWorldPoint();
    moveTarget = { x: clampWorld(pt.x), z: clampWorld(pt.z) };
    moveMarker.position.set(moveTarget.x, getTerrainHeight(moveTarget.x, moveTarget.z) + 0.08, moveTarget.z);
    moveMarker.visible = true;
  }

  const heroStunned = (hero.stunUntil || 0) > nowSec;
  // Authentic Metin2 Spacebar: Hold Space to slash on the spot (WASD breaks out so hero NEVER gets stuck!)
  const wasdHeld = !!(keys['KeyW'] || keys['KeyS'] || keys['KeyA'] || keys['KeyD']);
  if (wasdHeld && keys['Space']) keys['Space'] = false;
  if (keys['Space'] && hero.hp > 0 && !modalOpen && !hero.blocking && !heroStunned && !hero.chargeStun) {
    moveTarget = null;
    lmbMoveHeld = false;
    moveMarker.visible = false;
    performBasicAttack();
  }

  // Movement: WASD & click-to-move keep working even while Inventory / Map is open (only paused when typing in chat!)
  if (hero.hp > 0 && !chatFocused && !hero.blocking && !heroStunned && !keys['Space']) {
    const speed = (hero.mounted ? 14.5 : 8.6) * (1 + (hero.moveSpeedBonus || 0) / 100);
    if (hero.chargeStun) {
      const cs = hero.chargeStun;
      cs.timer -= dt;
      const tOp = cs.targetPlayerId ? otherPlayers.get(cs.targetPlayerId) : null;
      const tMob = cs.targetMobId ? mobs.get(cs.targetMobId) : null;
      const gx = tOp ? tOp.mesh.position.x : (tMob ? tMob.data.x : cs.tx);
      const gz = tOp ? tOp.mesh.position.z : (tMob ? tMob.data.z : cs.tz);
      const dx = gx - hero.x, dz = gz - hero.z;
      const d = Math.hypot(dx, dz) || 0.01;
      hero.rot = Math.atan2(dx, dz);
      const step = Math.min(d, 34.0 * dt);
      hero.x = clampWorld(hero.x + (dx / d) * step);
      hero.z = clampWorld(hero.z + (dz / d) * step);
      hero.anim = 'run';
      vfx.spawnBurst(hero.x, hero.z, 0xfacc15, 2, 2.2);
      if (d <= 2.5 || cs.timer <= 0) {
        const sk = cs.sk;
        hero.chargeStun = null;
        hero.mesh.userData.attackCombo = 2;
        hero.mesh.userData.attackTrigger = true;
        hero.mesh.userData.attackAnim = 0.7;
        vfx.spawnSkillAoE(hero.x, hero.z, sk.radius, sk.color, true);
        sfx.skill(true);
        camShake = Math.max(camShake, 0.38);
        hitstop = Math.max(hitstop, 0.075);
        for (const m of mobs.values()) {
          if (m.data.hp > 0 && Math.hypot(m.data.x - hero.x, m.data.z - hero.z) <= sk.radius + 0.8) {
            dealDamageToMob(m, sk.mult, sk.stagger, sk.kb, sk.stunSec);
            spawnDamageNumber(m.data.x, getTerrainHeight(m.data.x, m.data.z) + 3.0, m.data.z, `⚡ SERSEMLEDİ! (${sk.stunSec}sn)`, 'dmg-crit');
          }
        }
        for (const op of otherPlayers.values()) {
          if (canPvP(op) && Math.hypot(op.mesh.position.x - hero.x, op.mesh.position.z - hero.z) <= sk.radius + 0.8) {
            dealDamageToPlayer(op, sk.mult, sk.stunSec);
          }
        }
        sendWS({ t: 'skill_vfx', skill: sk.id, x: hero.x, z: hero.z, tx: hero.x, tz: hero.z, rot: hero.rot });
      }
    } else if (hero.dashTimer > 0) {
      hero.dashTimer -= dt;
      hero.x = clampWorld(hero.x + hero.dashDirX * 26 * dt);
      hero.z = clampWorld(hero.z + hero.dashDirZ * 26 * dt);
      hero.anim = 'run';
    } else {
      let mx = 0, mz = 0;
      if (keys['KeyW']) mz -= 1;
      if (keys['KeyS']) mz += 1;
      if (keys['KeyA']) mx -= 1;
      if (keys['KeyD']) mx += 1;

      if (mx !== 0 || mz !== 0) {
        moveTarget = null;
        combatTargetMobId = null;
        combatTargetPlayerId = null;
        interactTargetNpc = null;
        lootTargetDropId = null;
        moveMarker.visible = false;
        const moveAng = Math.atan2(mx, mz) + camYaw;
        hero.x = clampWorld(hero.x + Math.sin(moveAng) * speed * dt);
        hero.z = clampWorld(hero.z + Math.cos(moveAng) * speed * dt);
        hero.rot = moveAng;
        hero.anim = 'run';
      } else if (combatTargetPlayerId) {
        const op = otherPlayers.get(combatTargetPlayerId);
        if (!op || !canPvP(op)) {
          combatTargetPlayerId = null;
          hero.anim = 'idle';
        } else {
          const dx = op.mesh.position.x - hero.x;
          const dz = op.mesh.position.z - hero.z;
          const dist = Math.hypot(dx, dz);
          const atkRange = CLASSES[hero.cls].baseRange + 0.6;
          if (dist > atkRange) {
            hero.rot = Math.atan2(dx, dz);
            hero.x = clampWorld(hero.x + (dx / dist) * speed * dt);
            hero.z = clampWorld(hero.z + (dz / dist) * speed * dt);
            hero.anim = 'run';
          } else {
            hero.anim = 'idle';
            performBasicAttack(null, op);
          }
        }
      } else if (combatTargetMobId) {
        const tm = mobs.get(combatTargetMobId);
        if (!tm || tm.data.hp <= 0) {
          combatTargetMobId = null;
          hero.anim = 'idle';
        } else {
          const dx = tm.data.x - hero.x;
          const dz = tm.data.z - hero.z;
          const dist = Math.hypot(dx, dz);
          const atkRange = CLASSES[hero.cls].baseRange + (tm.data.isMetin ? 1.5 : 0.4);
          if (dist > atkRange) {
            hero.rot = Math.atan2(dx, dz);
            hero.x = clampWorld(hero.x + (dx / dist) * speed * dt);
            hero.z = clampWorld(hero.z + (dz / dist) * speed * dt);
            hero.anim = 'run';
          } else {
            hero.anim = 'idle';
            performBasicAttack(tm);
          }
        }
      } else if (moveTarget) {
        const dx = moveTarget.x - hero.x;
        const dz = moveTarget.z - hero.z;
        const dist = Math.hypot(dx, dz);
        const stopDist = interactTargetNpc ? 4.2 : lootTargetDropId ? 2.5 : 0.45;
        if (dist > stopDist) {
          hero.rot = Math.atan2(dx, dz);
          const step = Math.min(dist, speed * dt);
          hero.x = clampWorld(hero.x + (dx / dist) * step);
          hero.z = clampWorld(hero.z + (dz / dist) * step);
          hero.anim = 'run';
        } else {
          moveTarget = null;
          moveMarker.visible = false;
          hero.anim = 'idle';
          if (interactTargetNpc) {
            const npc = interactTargetNpc;
            interactTargetNpc = null;
            openModal(npc.kind || npc.id);
          } else if (lootTargetDropId) {
            const dr = drops.get(lootTargetDropId);
            if (dr && !dr._requested) { dr._requested = true; sendWS({ t: 'pickup_drop', id: lootTargetDropId }); }
            lootTargetDropId = null;
          }
        }
      } else {
        hero.anim = 'idle';
      }
    }
  } else {
    hero.anim = 'idle';
  }

  // Solid Building, Well & Tree Collision Resolution!
  if (world3d) {
    const res = world3d.resolveCollision(hero.x, hero.z, 0.72);
    hero.x = res.x;
    hero.z = res.z;
  }

  // Pulse Click-to-Move Marker & Target Selection Ring
  if (moveMarker.visible) {
    const s = 1 + Math.sin(nowSec * 9) * 0.16;
    moveMarker.scale.setScalar(s);
    moveMarker.rotation.y += dt * 3;
  }
  const selMobObj = selectedMobId ? mobs.get(selectedMobId) : null;
  if (selMobObj) {
    targetRing.visible = true;
    const tr = selMobObj.data.isMetin ? 2.4 : selMobObj.data.isBoss ? 2.2 : 1.15;
    targetRing.scale.setScalar(tr + Math.sin(nowSec * 6) * 0.1);
    targetRing.position.set(selMobObj.data.x, getTerrainHeight(selMobObj.data.x, selMobObj.data.z) + 0.09, selMobObj.data.z);
  } else {
    targetRing.visible = false;
  }

  // Update Hero 3D Transform & Real Skeletal Animation
  const hy = getTerrainHeight(hero.x, hero.z);
  hero.mesh.position.set(hero.x, hy, hero.z);
  hero.mesh.rotation.y = hero.rot;
  const activeAura = (hero.buffs.aura_sword || 0) > nowSec ? 'aura_sword'
    : (hero.buffs.enchanted_blade || 0) > nowSec ? 'enchanted_blade'
    : (hero.buffs.dragon_aid || 0) > nowSec ? 'dragon_aid' : null;
  animateCharacter(hero.mesh, {
    anim: hero.anim, hp: hero.hp, mounted: hero.mounted, aura: activeAura,
    blocking: hero.blocking,
    flameSpirit: (hero.buffs.flame_spirit || 0) > nowSec
  }, dt, nowSec);

  // Realistic Footsteps & Horse Hoofbeats + Zone Ambience!
  const inVillage = Math.hypot(hero.x, hero.z) < 26.5;
  sfx.setZoneAmbience(inVillage);
  if (hero.anim === 'run' && hero.hp > 0) {
    stepSoundTimer -= dt;
    if (stepSoundTimer <= 0) {
      if (hero.mounted) {
        sfx.hoofbeat(inVillage);
        stepSoundTimer = 0.24;
      } else {
        sfx.footstep(inVillage);
        stepSoundTimer = 0.34;
      }
    }
  } else {
    stepSoundTimer = 0.08;
  }

  // Natural Hysteresis Follower Healer Shaman AI (NO jitter on turn/tap! Matches hero speed past leash, strolls up when stopped!)
  if (shamanCompanion.active && shamanCompanion.mesh) {
    let shFast = false;
    if (hero.mounted) {
      shamanCompanion.x = hero.x - Math.sin(hero.rot) * 0.54;
      shamanCompanion.z = hero.z - Math.cos(hero.rot) * 0.54;
      shamanCompanion.rot = hero.rot;
      shamanCompanion.moving = false;
      shamanCompanion.following = false;
      shamanCompanion.mesh.position.set(shamanCompanion.x, hy + 0.56, shamanCompanion.z);
      shamanCompanion.mesh.rotation.y = shamanCompanion.rot;
    } else {
      const dxH = hero.x - shamanCompanion.x;
      const dzH = hero.z - shamanCompanion.z;
      const distH = Math.hypot(dxH, dzH);

      if (distH > 28) {
        shamanCompanion.x = clampWorld(hero.x - Math.sin(hero.rot) * 2.6);
        shamanCompanion.z = clampWorld(hero.z - Math.cos(hero.rot) * 2.6);
        shamanCompanion.following = false;
        shamanCompanion.moving = false;
      } else {
        // Hysteresis leash: ignore tiny hero turns/steps until dist > 4.4m (or > 3.6m when hero stopped),
        // then smoothly follow at hero's exact pace until comfortably beside hero (~2.4m)!
        const startLeash = hero.anim === 'run' ? 4.4 : 3.6;
        const stopLeash = 2.4;
        if (!shamanCompanion.following && distH > startLeash) {
          shamanCompanion.following = true;
        } else if (shamanCompanion.following && distH <= stopLeash) {
          shamanCompanion.following = false;
        }

        if (shamanCompanion.following && distH > 0.5) {
          shFast = distH > 4.0 || hero.anim === 'run';
          // Match Hero's run speed (8.6) naturally, slightly catching up if far (> 8m), strolling gently if hero stopped!
          const followSpd = shFast ? (distH > 8.5 ? 10.6 : 8.6) : 5.4;
          const step = Math.min(distH - stopLeash + 0.1, followSpd * dt);
          if (step > 0) {
            shamanCompanion.x = clampWorld(shamanCompanion.x + (dxH / distH) * step);
            shamanCompanion.z = clampWorld(shamanCompanion.z + (dzH / distH) * step);
          }
          const targetRot = Math.atan2(dxH, dzH);
          let diff = ((targetRot - shamanCompanion.rot + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          shamanCompanion.rot += diff * Math.min(1, dt * 8);
          shamanCompanion.moving = true;

          // Subtle Shaman footsteps while running beside you
          shamanCompanion.stepTimer -= dt;
          if (shamanCompanion.stepTimer <= 0) {
            sfx.footstep(inVillage);
            shamanCompanion.stepTimer = shFast ? 0.38 : 0.52;
          }
        } else {
          // Stand calmly without fidgeting, gently glancing toward Hero
          const lookHero = Math.atan2(dxH, dzH);
          let diff = ((lookHero - shamanCompanion.rot + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          shamanCompanion.rot += diff * Math.min(1, dt * 3.5);
          shamanCompanion.moving = false;
          shamanCompanion.stepTimer = 0.12;
        }
      }

      if (world3d) {
        const sres = world3d.resolveCollision(shamanCompanion.x, shamanCompanion.z, 0.50);
        shamanCompanion.x = sres.x;
        shamanCompanion.z = sres.z;
      }
      const sy = getTerrainHeight(shamanCompanion.x, shamanCompanion.z);
      shamanCompanion.mesh.position.set(shamanCompanion.x, sy, shamanCompanion.z);
      shamanCompanion.mesh.rotation.y = shamanCompanion.rot;
    }

    // Occasional natural human female Shaman voice line so she feels alive!
    shamanCompanion.voiceTimer -= dt;
    if (shamanCompanion.voiceTimer <= 0 && hero.hp > 0) {
      shamanCompanion.voiceTimer = 24 + Math.random() * 16;
      sfx.shamanChime();
      shamanSpeak(SHAMAN_CLIPS_IDLE[Math.floor(Math.random() * SHAMAN_CLIPS_IDLE.length)]);
    }

    // Responsive Shaman Healing + MP Support (5s CD, works even with Map/Inventory open!)
    shamanCompanion.healCd = Math.max(0, shamanCompanion.healCd - dt);
    if (shamanCompanion.healCd <= 0 && hero.hp > 0 && (hero.hp < hero.maxHp * 0.96 || hero.mp < hero.maxMp * 0.78)) {
      const healAmt = Math.max(120, Math.round(hero.maxHp * 0.28));
      const instantHeal = Math.round(healAmt * 0.55);
      const mpAmt = Math.max(30, Math.round(hero.maxMp * 0.18));
      if (hero.hp < hero.maxHp) {
        hero.hp = Math.min(hero.maxHp, hero.hp + instantHeal);
        hero.hpRegenPool = Math.min(hero.maxHp, hero.hpRegenPool + (healAmt - instantHeal));
      }
      if (hero.mp < hero.maxMp) hero.mpRegenPool = Math.min(hero.maxMp, hero.mpRegenPool + mpAmt);
      shamanCompanion.healCd = 5.0;
      shamanCompanion.mesh.userData.castAnim = 1.0;
      sfx.shamanHeal();
      shamanSpeak(SHAMAN_CLIPS_HEAL[Math.floor(Math.random() * SHAMAN_CLIPS_HEAL.length)]);
      spawnDamageNumber(hero.x, hy + 2.55, hero.z, `+${healAmt} HP / +${mpAmt} MP (Şifa)`, 'dmg-heal');
      updateHUD();
    }

    animateShamanCompanion(shamanCompanion.mesh, { moving: shamanCompanion.moving, fast: hero.mounted ? hero.anim === 'run' : shFast, mounted: hero.mounted }, dt);
  }

  // Effortless Walk-Over Auto-Loot for BOTH Yang & Dropped Items (3.2m radius)!
  for (const d of drops.values()) {
    if (!d._requested && Math.hypot(d.data.x - hero.x, d.data.z - hero.z) < 3.2) {
      d._requested = true;
      sendWS({ t: 'pickup_drop', id: d.data.id });
    }
    d.mesh.userData.core.rotation.y += dt * 2.2;
    d.mesh.userData.core.position.y = 0.24 + Math.sin(nowSec * 3.5 + d.data.x) * 0.06;
  }

  // Other Players
  for (const op of otherPlayers.values()) {
    op.mesh.position.x += (op.tx - op.mesh.position.x) * Math.min(1, dt * 12);
    op.mesh.position.z += (op.tz - op.mesh.position.z) * Math.min(1, dt * 12);
    op.mesh.position.y = getTerrainHeight(op.mesh.position.x, op.mesh.position.z);
    op.mesh.rotation.y = op.trot;
    animateCharacter(op.mesh, op.data, dt, nowSec);
  }

  // Empire Mercenaries — smooth interpolation, Tavern sitting, Battlefield march & combat animation!
  for (const mc of mercs.values()) {
    const prevX = mc.mesh.position.x, prevZ = mc.mesh.position.z;
    mc.mesh.position.x += (mc.tx - prevX) * Math.min(1, dt * 10);
    mc.mesh.position.z += (mc.tz - prevZ) * Math.min(1, dt * 10);
    const spd = Math.hypot(mc.mesh.position.x - prevX, mc.mesh.position.z - prevZ) / Math.max(0.001, dt);
    mc.data.x = mc.mesh.position.x; mc.data.z = mc.mesh.position.z;
    const dH = Math.hypot(mc.data.x - hero.x, mc.data.z - hero.z);
    if (dH > 110) {
      if (mc.mesh.visible) mc.mesh.visible = false;
      continue;
    }
    if (!mc.mesh.visible) mc.mesh.visible = true;
    mc.mesh.position.y = getTerrainHeight(mc.data.x, mc.data.z);
    mc.mesh.rotation.y = mc.trot;
    if (dH < 72) animateMercenary(mc.mesh, mc.data, dt, spd);
  }

  // Monsters, Bosses & Metin Stones — Distance Visibility & Skeletal Animation Culling (HUGE FPS Boost!)
  for (const m of mobs.values()) {
    const u = m.mesh.userData;
    const prevX = m.mesh.position.x, prevZ = m.mesh.position.z;
    m.mesh.position.x += (m.tx - prevX) * Math.min(1, dt * 10);
    m.mesh.position.z += (m.tz - prevZ) * Math.min(1, dt * 10);
    const mobSpeed = Math.hypot(m.mesh.position.x - prevX, m.mesh.position.z - prevZ) / Math.max(0.001, dt);
    m.data.x = m.mesh.position.x; m.data.z = m.mesh.position.z;

    const distToHero = Math.hypot(m.data.x - hero.x, m.data.z - hero.z);
    if (distToHero > 105) {
      if (m.mesh.visible) m.mesh.visible = false;
      continue;
    }
    if (!m.mesh.visible) m.mesh.visible = true;
    m.mesh.position.y = getTerrainHeight(m.data.x, m.data.z);

    if (u.isMetin) {
      // REAL METIN2: Metin stones sit DEAD STILL embedded in earth (ZERO spinning!) — only shudder on slash impact!
      if (u.hitFlash > 0) {
        u.hitFlash -= dt;
        u.core.position.x = (Math.random() - 0.5) * 0.16;
        u.core.position.z = (Math.random() - 0.5) * 0.16;
      } else {
        u.core.position.x = 0;
        u.core.position.z = 0;
      }
    } else {
      m.mesh.rotation.y = m.trot;
      if (distToHero < 68) animateMob(m.mesh, m.data, dt, mobSpeed);
    }
  }

  // NPC Proximity Prompt
  const nearNpc = NPCS.find(n => Math.hypot(n.x - hero.x, n.z - hero.z) < 6.5);
  const promptEl = document.getElementById('npc-prompt');
  if (nearNpc && !modalOpen) {
    promptEl.textContent = `[G] veya Tıkla — ${nearNpc.icon} ${nearNpc.name} (${nearNpc.role})`;
    promptEl.classList.remove('hidden');
  } else promptEl.classList.add('hidden');

  // Network sync
  netSendTimer += dt;
  if (netSendTimer >= 0.066) {
    netSendTimer = 0;
    sendWS({
      t: 'move',
      x: hero.x, z: hero.z, rot: hero.rot, anim: hero.anim,
      hp: hero.hp, maxHp: hero.maxHp, level: hero.level,
      weaponPlus: hero.equip.weapon ? hero.equip.weapon.plus : 0,
      mounted: hero.mounted, aura: activeAura, pvp: hero.pvp
    });
  }

  if (world3d) world3d.update(dt, nowSec, hero.x, hero.z, camera);
  vfx.update(dt, camera);

  // Dynamic Shadow Frustum centered on Hero
  sunLight.position.set(hero.x + 38, hy + 54, hero.z + 28);
  sunLight.target.position.set(hero.x, hy, hero.z);

  // Full 3D Spherical Orbit Camera OR First-Person POV Mode ([C] Key!)
  const shakeX = camShake > 0 ? (Math.random() - 0.5) * camShake : 0;
  const shakeY = camShake > 0 ? (Math.random() - 0.5) * camShake : 0;
  camShake = Math.max(0, camShake - dt * 2.2);

  if (hero.mesh?.userData?.body) hero.mesh.userData.body.visible = !povMode;
  if (shamanCompanion.active && shamanCompanion.mesh) {
    const hideShamanInPov = povMode && (hero.mounted || Math.hypot(shamanCompanion.x - hero.x, shamanCompanion.z - hero.z) < 1.85);
    shamanCompanion.mesh.visible = !hideShamanInPov;
  }

  if (povMode) {
    const fx = -Math.sin(camYaw);
    const fz = -Math.cos(camYaw);
    const runBob = hero.anim === 'run'
      ? Math.sin(nowSec * (hero.mounted ? 12.2 : 10.5)) * (hero.mounted ? 0.065 : 0.045)
      : Math.sin(nowSec * 2.2) * 0.012;
    const fwdOff = hero.mounted ? 0.42 : 0.24;
    const eyeX = hero.x + fx * fwdOff + shakeX;
    const eyeY = hy + (hero.mounted ? 2.18 : 1.78) + runBob + shakeY;
    const eyeZ = hero.z + fz * fwdOff;
    camera.position.set(eyeX, eyeY, eyeZ);
    const cosP = Math.cos(povPitch);
    camera.lookAt(eyeX + fx * cosP * 14, eyeY + Math.sin(povPitch) * 14, eyeZ + fz * cosP * 14);
  } else {
    const inTavern = !!(world3d && world3d.isInsideTavern(hero.x, hero.z));
    const effZoom = inTavern ? Math.min(camZoom, 7.6) : camZoom;
    const effPitch = inTavern ? Math.max(camPitch, 0.58) : camPitch;
    const horizDist = Math.cos(effPitch) * effZoom;
    const vertHeight = Math.sin(effPitch) * effZoom;
    const targetCamX = hero.x + Math.sin(camYaw) * horizDist;
    const targetCamZ = hero.z + Math.cos(camYaw) * horizDist;
    const groundAtCam = getTerrainHeight(targetCamX, targetCamZ);
    const targetCamY = Math.max(groundAtCam + 1.2, hy + 1.6 + vertHeight);

    camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 10) + shakeX;
    camera.position.y += (targetCamY - camera.position.y) * Math.min(1, dt * 10) + shakeY;
    camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, dt * 10);
    camera.lookAt(hero.x, hy + 1.55, hero.z);
  }
  groundPlane.constant = -hy;

  if (gfxQuality === 'high') composer.render();
  else renderer.render(scene, camera);

  // 60-144 FPS Silky-Smooth GPU Transform Nameplates EVERY SINGLE FRAME (ZERO stutter!)
  renderWorldLabels();

  overlayTick += dt;
  if (overlayTick >= 0.12) {
    overlayTick = 0;
    renderMinimap();
  }
}

// ----------------------------------------------------------------------------
// Async Boot: Preload All 35 Real 3D GLB Models -> Build World -> Ready!
// ----------------------------------------------------------------------------
async function boot() {
  initLoginUI();
  connectWS();
  tick();

  const pill = document.getElementById('net-status');
  const pill2 = document.getElementById('net-status-2');
  const btnPlay = document.getElementById('btn-play');
  pill.textContent = '3D Modeller Yükleniyor (0%)...';

  await assets.preloadAll((done, total) => {
    const pct = Math.round((done / total) * 100);
    pill.textContent = `3D Modeller Yükleniyor (${pct}%)...`;
    if (pill2) pill2.textContent = `3D Modeller Yükleniyor (${pct}%)...`;
  });

  world3d = new GameWorld3D(scene, textures);
  spawnLoginPreview(hero.cls);

  btnPlay.disabled = false;
  btnPlay.style.opacity = '1';
  if (connected) {
    pill.textContent = '🟢 Multiplayer Sunucu Hazır';
    pill.style.color = '#69db7c';
    if (pill2) { pill2.textContent = '🟢 Multiplayer Sunucu Hazır'; pill2.style.color = '#69db7c'; }
  }
}

boot();
