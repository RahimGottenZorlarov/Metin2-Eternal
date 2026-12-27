// ============================================================================
// EPIC 1000x1000 7-BIOME METIN2 WORLD — 100% Realistic PBR Village,
// Sohan Dağı Snow Highlands, Şeytan Kulesi Dark Citadel, Pagodas & Forests!
// ============================================================================
import * as THREE from 'three';
import { getTerrainHeight, NPCS } from './data.js';
import { assets } from './assets.js';

export class GameWorld3D {
  constructor(scene, textures) {
    this.scene = scene;
    this.tex = textures;
    this.npcRigs = [];
    this.colliders = [];
    this.cullProps = [];
    this.taverns = [];
    this.forgeLight = null;
    this.campfireLight = null;
    this._cullTick = 0;

    this._installUnifiedVolumetricFog();
    this._buildDaylightSkyAndFog();
    this._buildTerrain();
    this._buildMetin2Village();
    this._buildJinnoVillage();
    this._buildBattlefieldArena();
    this._buildWorldLandmarks();
    this._buildReal3DForests();
    this._buildDistantMountains();
    this._buildRealNPCs();
  }

  // TRUE AAA UNIFIED GPU VOLUMETRIC HEIGHT FOG + GOLDEN MIE SUN SCATTERING!
  // Patches Three.js's global fog chunks ONCE so terrain, trees, buildings, towers, mountains & characters
  // all share 100% IDENTICAL atmospheric depth (ZERO fake floating billboards, ZERO dark-tree mismatch, 80+ FPS!)
  _installUnifiedVolumetricFog() {
    if (THREE.ShaderChunk._m2eVolFogInstalled) return;
    THREE.ShaderChunk._m2eVolFogInstalled = true;

    THREE.ShaderChunk.fog_pars_vertex = `
      #ifdef USE_FOG
        varying float vFogDepth;
        varying vec3 vVolWorldPos;
      #endif
    `;
    THREE.ShaderChunk.fog_vertex = `
      #ifdef USE_FOG
        vFogDepth = - mvPosition.z;
        vVolWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
      #endif
    `;
    THREE.ShaderChunk.fog_pars_fragment = `
      #ifdef USE_FOG
        uniform vec3 fogColor;
        varying float vFogDepth;
        varying vec3 vVolWorldPos;
        #ifdef FOG_EXP2
          uniform float fogDensity;
        #else
          uniform float fogNear;
          uniform float fogFar;
        #endif
      #endif
    `;
    THREE.ShaderChunk.fog_fragment = `
      #ifdef USE_FOG
        vec3 vToCam = vVolWorldPos - cameraPosition;
        float vDist = length(vToCam);
        vec3 vDir = vToCam / max(vDist, 0.001);
        vec3 sunDir = normalize(vec3(0.66, 0.32, 0.44));

        // 100% razor-sharp foreground (0..46m), smooth exponential valley mist + horizon fade beyond!
        float dEff = max(0.0, vDist - 46.0);
        float valleyH = exp(-max(0.0, vVolWorldPos.y + 0.8) * 0.11);
        float volExt = 1.0 - exp(-dEff * (0.0042 + 0.0052 * valleyH));
        float farFade = smoothstep(fogNear, fogFar, vFogDepth);
        float fogFactor = clamp(max(volExt, farFade * 0.94), 0.0, 0.94);

        // Warm golden dusk Mie forward-scattering toward the sun, deep twilight slate away from sun
        float sunCos = max(dot(vDir, sunDir), 0.0);
        float mie = pow(sunCos, 6.0) * 0.56 + pow(sunCos, 28.0) * 0.44;
        vec3 warmScatter = vec3(0.76, 0.54, 0.34);
        vec3 finalFog = mix(fogColor, warmScatter, clamp(mie * smoothstep(38.0, 125.0, vDist), 0.0, 0.78));

        gl_FragColor.rgb = mix(gl_FragColor.rgb, finalFog, fogFactor);
      #endif
    `;
  }

  _buildDaylightSkyAndFog() {
    this.scene.background = new THREE.Color(0x2d3b4e);
    this.scene.fog = new THREE.Fog(0x2d3b4e, 64, 215);

    const skyGeo = new THREE.SphereGeometry(980, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor:    { value: new THREE.Color(0x131d31) },
        midColor:    { value: new THREE.Color(0x2d3b4e) },
        bottomColor: { value: new THREE.Color(0x7c5c44) },
        sunDir:      { value: new THREE.Vector3(0.66, 0.32, 0.44).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        uniform vec3 sunDir;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = dir.y;
          vec3 col = mix(bottomColor, midColor, smoothstep(-0.02, 0.24, h));
          col = mix(col, topColor, smoothstep(0.18, 0.68, h));
          // Volumetric Sunset Mie Halo + crisp golden sun disc matching our global volumetric fog!
          float sunDot = max(dot(dir, sunDir), 0.0);
          col += vec3(0.95, 0.64, 0.34) * (pow(sunDot, 7.0) * 0.42 + pow(sunDot, 48.0) * 0.65);
          col += vec3(1.0, 0.92, 0.75) * smoothstep(0.9965, 0.9992, sunDot) * 1.4;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));
  }

  _buildTerrain() {
    const size = 1160;
    const segs = 200;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();

    const colPlaza   = new THREE.Color(0x8c8070);
    const colArena   = new THREE.Color(0x6e5a49);
    const colRoad    = new THREE.Color(0x987f5d);
    const colMeadow  = new THREE.Color(0x748a68);
    const colForest  = new THREE.Color(0x7b563c);
    const colValley  = new THREE.Color(0x454852);
    const colFlame   = new THREE.Color(0x4b2a26);
    const colSnow    = new THREE.Color(0xcbd8e6); // Sohan Dağı frosted snow highlands!
    const colCitadel = new THREE.Color(0x2c2436); // Şeytan Kulesi cursed obsidian plateau!
    const sstep = (e0, e1, v) => {
      const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);

      const dist = Math.hypot(x, z);
      const dJinno = Math.hypot(x - 375, z + 375);
      const dArena = Math.hypot(x - 188, z + 188);
      c.copy(colMeadow);
      c.lerp(colForest, sstep(-16, -50, x));
      c.lerp(colValley, sstep(-52, -92, z) * sstep(260, 120, x));
      c.lerp(colFlame, sstep(88, 132, z));
      c.lerp(colSnow, sstep(-120, -172, x) * sstep(-92, -142, z));
      c.lerp(colCitadel, sstep(118, 170, x) * sstep(118, 170, z));

      // Main cardinal roads + diagonal War Highway connecting Shinsoo (0,0) -> Battlefield (188,-188) -> Jinno (375,-375)!
      const roadDist = Math.min(Math.abs(x), Math.abs(z));
      if (dist < 420) {
        c.lerp(colRoad, (1 - sstep(4.0, 8.0, roadDist)) * (1 - sstep(380, 420, dist)));
      }
      if (x >= -15 && x <= 390 && z <= 15 && z >= -390) {
        const diagDist = Math.abs(x + z) * 0.7071;
        c.lerp(colRoad, (1 - sstep(4.8, 9.5, diagDist)) * 0.85);
      }
      c.lerp(colPlaza, 1 - sstep(22.5, 29.0, dist));
      c.lerp(colPlaza, 1 - sstep(22.5, 29.0, dJinno));
      c.lerp(colArena, 1 - sstep(28.0, 38.0, dArena));

      const organic = 0.94 + Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.06;
      const shade = (0.86 + Math.min(0.20, Math.max(-0.18, y * 0.032))) * organic;
      c.multiplyScalar(shade);
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    this.tex.groundTex.repeat.set(92, 92);
    const mat = new THREE.MeshStandardMaterial({
      map: this.tex.groundTex,
      normalMap: this.tex.groundNormal,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: this.tex.groundRough,
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.02,
    });
    const terrain = new THREE.Mesh(geo, mat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);
    this.terrainMesh = terrain;

    const plazaGeo = new THREE.CircleGeometry(28.5, 48);
    plazaGeo.rotateX(-Math.PI / 2);
    const plazaMat = new THREE.MeshStandardMaterial({
      map: this.tex.plazaTex,
      normalMap: this.tex.plazaNormal,
      normalScale: new THREE.Vector2(1.85, 1.85),
      roughnessMap: this.tex.plazaRough,
      color: 0xc2b8aa,
      roughness: 0.92,
      metalness: 0.08,
    });
    // Shinsoo Base Plaza (0,0) + Jinno Base Plaza (375, -375)
    const plaza = new THREE.Mesh(plazaGeo, plazaMat);
    plaza.position.set(0, 0.04, 0);
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    const jinnoPlaza = new THREE.Mesh(plazaGeo, plazaMat);
    jinnoPlaza.position.set(375, 0.04, -375);
    jinnoPlaza.receiveShadow = true;
    this.scene.add(jinnoPlaza);
  }

  _place(key, height, x, z, rotY = 0, colRadius = 0, castShadow = true, cullDist = 0) {
    const obj = assets.cloneStatic(key, height);
    if (!castShadow) {
      obj.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    }
    obj.position.set(x, getTerrainHeight(x, z), z);
    obj.rotation.y = rotY;
    this.scene.add(obj);
    if (colRadius > 0) this.colliders.push({ x, z, r: colRadius });
    if (cullDist > 0) this.cullProps.push({ obj, x, z, maxD: cullDist });
    return obj;
  }

  resolveCollision(x, z, heroRad = 0.75) {
    let rx = x, rz = z;
    for (const c of this.colliders) {
      const dx = rx - c.x;
      const dz = rz - c.z;
      const minD = c.r + heroRad;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 1e-6) {
        const d = Math.sqrt(dSq);
        rx = c.x + (dx / d) * minD;
        rz = c.z + (dz / d) * minD;
      }
    }
    return { x: rx, z: rz };
  }

  _buildMetin2Village() {
    this._buildCapitalBase(0, 0, false);
  }

  // Exact 1-to-1 Capital Village Builder (Shinsoo Red Base at 0,0 & Jinno Blue Base Clone at 375,-375!)
  _buildCapitalBase(ox, oz, isJinno = false) {
    const cull = isJinno ? 150 : 0;
    const accentHex = isJinno ? 0x2563eb : 0xb91c1c;

    this._place('pbr_well', 3.3, ox, oz - 1.5, 0.3, 1.9, !isJinno, cull);
    this._place('pbr_campfire', 1.35, ox + 3.8, oz + 2.2, 0, 1.2, false, cull);
    this._place('pbr_cart', 2.0, ox - 5.6, oz + 3.8, 0.7, 1.6, false, cull);

    if (!isJinno) {
      this.campfireLight = new THREE.PointLight(0xff8c32, 9, 18, 1.5);
      this.campfireLight.position.set(ox + 3.8, 1.8, oz + 2.2);
      this.scene.add(this.campfireLight);
    }

    // Blacksmith Forge + Iron Anvil
    this._place('pbr_house3', 7.6, ox - 17.8, oz - 15.2, 0.75, 4.4, !isJinno, 130);
    this._place('pbr_anvil', 1.25, ox - 13.6, oz - 10.4, 0.4, 0.9, !isJinno, 95);
    if (!isJinno) {
      this.forgeLight = new THREE.PointLight(0xff6b22, 10, 18, 1.5);
      this.forgeLight.position.set(ox - 13.5, 2.4, oz - 10.8);
      this.scene.add(this.forgeLight);
    }

    // Market Stalls + 3-Story Inn + Stone Cottage + GRAND ENTERABLE WARRIOR TAVERN / BAR (cleanly clear of all gates!)
    this._place('market1', 3.8, ox + 14.4, oz - 9.8, -0.75, 2.0, !isJinno, 115);
    this._place('market2', 3.8, ox + 16.8, oz - 6.2, -1.1, 2.0, !isJinno, 115);
    this._place('pbr_inn', 10.6, ox + 19.8, oz - 16.8, -0.75, 5.0, !isJinno, 135);
    this._place('pbr_house1', 8.8, ox - 17.6, oz + 16.4, 2.35, 4.4, !isJinno, 130);
    this._buildEnterableTavern(ox + 14.6, oz + 13.8, -1, accentHex, isJinno);

    // 4 Cardinal Village Roads framed by Torii Gates, Stone Lanterns & Kingdom Banners!
    const gateSpecs = [
      { x: 0, z: -25.8, ry: 0,           l1: [-4.8, -22.2], l2: [4.8, -22.2], b1: [-6.4, -25.4], b2: [6.4, -25.4] },
      { x: 0, z: 25.8,  ry: Math.PI,     l1: [-4.8, 22.2],  l2: [4.8, 22.2],  b1: [-6.4, 25.4],  b2: [6.4, 25.4]  },
      { x: 25.8, z: 0,  ry: -Math.PI/2,  l1: [22.2, -4.8],  l2: [22.2, 4.8],  b1: [25.4, -6.4],  b2: [25.4, 6.4]  },
      { x: -25.8, z: 0, ry: Math.PI/2,   l1: [-22.2, -4.8], l2: [-22.2, 4.8], b1: [-25.4, -6.4], b2: [-25.4, 6.4] },
    ];
    for (const g of gateSpecs) {
      this._place('pbr_torii', 7.8, ox + g.x, oz + g.z, g.ry, 0, false, 145);
      this.colliders.push({ x: ox + g.b1[0], z: oz + g.b1[1], r: 1.5 });
      this.colliders.push({ x: ox + g.b2[0], z: oz + g.b2[1], r: 1.5 });
      this._place('pbr_lantern', 3.0, ox + g.l1[0], oz + g.l1[1], g.ry, 0.7, false, 105);
      this._place('pbr_lantern', 3.0, ox + g.l2[0], oz + g.l2[1], g.ry, 0.7, false, 105);
      const bObj1 = this._place('pbr_banner', 4.4, ox + g.b1[0], oz + g.b1[1], g.ry, 0, false, 105);
      const bObj2 = this._place('pbr_banner', 4.4, ox + g.b2[0], oz + g.b2[1], g.ry, 0, false, 105);
      if (isJinno) {
        const tintBlue = (obj) => obj.traverse((n) => {
          if (n.isMesh && n.material && n.material.color) {
            n.material = n.material.clone();
            n.material.color.lerp(new THREE.Color(0x2563eb), 0.72);
          }
        });
        tintBlue(bObj1); tintBlue(bObj2);
      }
    }

    // 4 Corner PBR Stone Gatehouse Towers
    this._place('pbr_gatehouse', 10.5, ox - 24, oz - 24, 0.8, 4.4, false, 165);
    this._place('pbr_gatehouse', 10.5, ox + 24, oz - 24, -0.8, 4.4, false, 165);
    this._place('pbr_gatehouse', 10.5, ox - 24, oz + 24, 2.4, 4.4, false, 165);
    this._place('pbr_gatehouse', 10.5, ox + 24, oz + 24, -2.4, 4.4, false, 165);

    // Perimeter Realistic Wooden Fences (skip SE tavern quadrant so zero posts ever overlap tavern!)
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + 0.25;
      if (Math.abs(Math.cos(ang)) > 0.84 || Math.abs(Math.sin(ang)) > 0.84) continue;
      const fx = Math.cos(ang) * 25.4, fz = Math.sin(ang) * 25.4;
      if (fx > 6.5 && fz > 6.5) continue;
      this._place('pbr_fence', 1.75, ox + fx, oz + fz, -ang + Math.PI / 2, 1.4, false, 115);
    }
  }

  // GRAND ENTERABLE MEDIEVAL WARRIOR TAVERN & BAR (14m x 12m — Rich Interior in BOTH Red & Blue Kingdoms!)
  // Features: Timber-framed stone hall, wide open arched entrance, hanging tavern sign, long oak bar counter
  // with bottle shelves & ale kegs, stone hearth fireplace, 4 candlelit feast tables + benches, iron chandelier & shields!
  _buildEnterableTavern(cx, cz, openDir = -1, accentHex = 0xb91c1c, isJinno = false) {
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    const W = 13.4, D = 11.4, H = 5.4;

    const stoneMat  = new THREE.MeshStandardMaterial({
      map: this.tex.tavernStoneTex, normalMap: this.tex.tavernStoneNormal, normalScale: new THREE.Vector2(1.9, 1.9),
      roughnessMap: this.tex.tavernStoneRough, color: 0xb8b0a4, roughness: 0.92, metalness: 0.06
    });
    const plasterMat= new THREE.MeshStandardMaterial({
      map: this.tex.plasterTex, normalMap: this.tex.plasterNormal, normalScale: new THREE.Vector2(1.3, 1.3),
      color: 0xd0c2aa, roughness: 0.90, metalness: 0.02
    });
    const floorMat  = new THREE.MeshStandardMaterial({
      map: this.tex.tavernWoodTex, normalMap: this.tex.tavernWoodNormal, normalScale: new THREE.Vector2(1.75, 1.75),
      roughnessMap: this.tex.tavernWoodRough, color: 0xc49c74, roughness: 0.84, metalness: 0.06
    });
    const woodMat   = new THREE.MeshStandardMaterial({
      map: this.tex.tavernWoodTex, normalMap: this.tex.tavernWoodNormal, normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: this.tex.tavernWoodRough, color: 0x9c724c, roughness: 0.80, metalness: 0.08
    });
    const darkWood  = new THREE.MeshStandardMaterial({
      map: this.tex.tavernWoodTex, normalMap: this.tex.tavernWoodNormal, normalScale: new THREE.Vector2(1.5, 1.5),
      color: 0x5c3c24, roughness: 0.86, metalness: 0.08
    });
    const roofMat   = new THREE.MeshStandardMaterial({
      map: this.tex.tavernRoofTex, normalMap: this.tex.tavernRoofNormal, normalScale: new THREE.Vector2(2.0, 2.0),
      roughnessMap: this.tex.tavernRoofRough, color: isJinno ? 0x58769c : 0x8f5b52, roughness: 0.84, metalness: 0.14
    });
    const ironMat   = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.45, metalness: 0.82 });
    const goldMat   = new THREE.MeshStandardMaterial({ color: 0xe0b24e, roughness: 0.28, metalness: 0.86 });
    const bottleMat = new THREE.MeshStandardMaterial({ color: 0x2a6f4e, roughness: 0.20, metalness: 0.15 });
    const wineMat   = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.22, metalness: 0.15 });
    const fireMat   = new THREE.MeshBasicMaterial({ color: 0xff7b1a });
    const candleMat = new THREE.MeshBasicMaterial({ color: 0xffe484 });
    const bannerMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.68, side: THREE.DoubleSide });

    // 1. Thick Textured Oak Plank Interior Floor (zero grass bleed-through!) + Stone Threshold Step
    const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.30, D), floorMat);
    floor.position.set(0, 0.15, 0);
    floor.receiveShadow = true;
    grp.add(floor);

    const step = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 4.4), stoneMat);
    step.position.set(openDir * (W / 2 + 0.4), 0.11, 0);
    step.receiveShadow = true;
    grp.add(step);

    // 2. Half-Timber Medieval Walls (Stone lower foundation + warm plaster upper + dark oak beams!)
    const backX = -openDir * (W / 2 - 0.25);
    const frontX = openDir * (W / 2 - 0.25);

    const addFramedWall = (x, z, w, d) => {
      const lower = new THREE.Mesh(new THREE.BoxGeometry(w, 1.9, d), stoneMat);
      lower.position.set(x, 0.95, z);
      lower.receiveShadow = true;
      const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, H - 1.9, d * 0.96), plasterMat);
      upper.position.set(x, 1.9 + (H - 1.9) / 2, z);
      const midBeam = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.24, d + 0.08), darkWood);
      midBeam.position.set(x, 1.92, z);
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(w + 0.10, 0.28, d + 0.10), darkWood);
      topBeam.position.set(x, H - 0.14, z);
      grp.add(lower, upper, midBeam, topBeam);
    };

    // Back wall & North/South side walls
    addFramedWall(backX, 0, 0.50, D);
    addFramedWall(0, -D / 2 + 0.25, W, 0.50);
    addFramedWall(0,  D / 2 - 0.25, W, 0.50);

    // Front wall with WIDE 4.2m Open Arched Entrance Doorway!
    const doorW = 4.2;
    const wingLen = (D - doorW) / 2;
    for (const s of [-1, 1]) {
      addFramedWall(frontX, s * (doorW / 2 + wingLen / 2), 0.50, wingLen);
      // Heavy carved oak doorway pillars + exterior torch sconces + faction wall banners
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.62, H + 0.15, 0.62), darkWood);
      post.position.set(frontX, H / 2, s * (doorW / 2 + 0.12));
      grp.add(post);

      const ban = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 2.8), bannerMat);
      ban.position.set(frontX + openDir * 0.34, 3.1, s * (doorW / 2 + 1.55));
      ban.rotation.y = openDir > 0 ? Math.PI / 2 : -Math.PI / 2;
      grp.add(ban);

      // Exterior glowing torch sconce beside entrance
      const sconce = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.45, 6), ironMat);
      sconce.position.set(frontX + openDir * 0.42, 2.75, s * (doorW / 2 + 0.42));
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), fireMat);
      flame.position.set(frontX + openDir * 0.42, 3.06, s * (doorW / 2 + 0.42));
      grp.add(sconce, flame);

      // Interior structural vertical wall beams
      for (const bx of [-3.6, 0, 3.6]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.32, H, 0.36), darkWood);
        rib.position.set(bx, H / 2, s * (D / 2 - 0.38));
        grp.add(rib);
      }
    }

    // Grand entrance lintel + hanging oak Tavern Signboard outside!
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.35, doorW + 0.8), darkWood);
    lintel.position.set(frontX, H - 0.68, 0);
    grp.add(lintel);
    const signBracket = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.12), ironMat);
    signBracket.position.set(frontX + openDir * 0.85, H - 0.85, 0);
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 2.4), woodMat);
    signBoard.position.set(frontX + openDir * 1.15, H - 1.45, 0);
    const signCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 12), goldMat);
    signCrest.rotation.z = Math.PI / 2;
    signCrest.position.set(frontX + openDir * 1.15, H - 1.45, 0);
    grp.add(signBracket, signBoard, signCrest);

    // 3. Vaulted Timber Roof Rafters & Steep Medieval Shingle Roof (auto-cutaway when hero walks inside!)
    const roofGroup = new THREE.Group();
    for (const rx of [-4.0, 0, 4.0]) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.30, D - 0.4), darkWood);
      rafter.position.set(rx, H - 0.15, 0);
      roofGroup.add(rafter);
    }
    const roofGeo = new THREE.ConeGeometry(Math.hypot(W, D) * 0.57, 3.8, 4);
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(0, H + 1.88, 0);
    roof.scale.set(W / D, 1, 1);
    roofGroup.add(roof);
    grp.add(roofGroup);

    // 4. GRAND OAK BAR COUNTER + BOTTLE SHELVES + STACKED ALE KEGS along Back Wall!
    const barX = -openDir * (W / 2 - 2.35);
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.16, 7.6), darkWood);
    barBase.position.set(barX, 0.66, 0);
    const barTop = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.14, 7.9), woodMat);
    barTop.position.set(barX, 1.28, 0);
    const barRail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 7.6, 8), goldMat);
    barRail.rotation.x = Math.PI / 2;
    barRail.position.set(barX + openDir * 0.68, 0.34, 0);
    grp.add(barBase, barTop, barRail);

    // Back-wall drink shelves with green/crimson bottles & golden mugs
    const shelfX = backX + openDir * 0.42;
    for (const sy of [1.85, 2.75]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.10, 6.8), woodMat);
      shelf.position.set(shelfX, sy, 0);
      grp.add(shelf);
      for (let i = -5; i <= 5; i++) {
        if (i % 2 === 0) {
          const btl = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.38, 7), (i % 4 === 0) ? bottleMat : wineMat);
          btl.position.set(shelfX, sy + 0.24, i * 0.56);
          grp.add(btl);
        } else {
          const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.22, 8), goldMat);
          mug.position.set(shelfX, sy + 0.16, i * 0.56);
          grp.add(mug);
        }
      }
    }
    // Tankards & bar stools along the bar front
    for (let i = -3; i <= 3; i++) {
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.22, 8), goldMat);
      mug.position.set(barX + openDir * 0.22, 1.46, i * 1.05);
      grp.add(mug);
      if (i % 2 !== 0) {
        const stoolTop = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.28, 0.09, 10), woodMat);
        stoolTop.position.set(barX + openDir * 1.15, 0.68, i * 1.05);
        const stoolLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.64, 8), darkWood);
        stoolLeg.position.set(barX + openDir * 1.15, 0.34, i * 1.05);
        grp.add(stoolTop, stoolLeg);
      }
    }
    // Stacked Oak Ale Kegs / Barrels in the two back corners!
    for (const bz of [-4.6, 4.6]) {
      const k1 = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.46, 1.25, 12), darkWood);
      k1.position.set(barX - openDir * 0.55, 0.72, bz);
      const k2 = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.44, 1.15, 12), woodMat);
      k2.rotation.z = Math.PI / 2;
      k2.position.set(barX - openDir * 0.55, 1.65, bz);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.51, 0.51, 0.10, 12), ironMat);
      band.position.set(barX - openDir * 0.55, 0.72, bz);
      grp.add(k1, k2, band);
    }

    // 5. CRACKLING STONE HEARTH FIREPLACE on the North Wall!
    const fpZ = -D / 2 + 0.85;
    const fpBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.3, 1.15), stoneMat);
    fpBase.position.set(openDir * 1.0, 1.15, fpZ);
    const fpChimney = new THREE.Mesh(new THREE.BoxGeometry(1.7, H - 2.2, 0.9), stoneMat);
    fpChimney.position.set(openDir * 1.0, 2.2 + (H - 2.2) / 2, fpZ);
    const fpMantel = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.22, 1.35), darkWood);
    fpMantel.position.set(openDir * 1.0, 2.34, fpZ);
    const fpFire = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.95, 7), fireMat);
    fpFire.position.set(openDir * 1.0, 0.62, fpZ + 0.35);
    grp.add(fpBase, fpChimney, fpMantel, fpFire);

    // Wall-mounted Kingdom Shield & Banner on South Wall
    const wallShield = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.50, 0.14, 12), bannerMat);
    wallShield.rotation.x = Math.PI / 2;
    wallShield.position.set(openDir * 1.0, 2.8, D / 2 - 0.58);
    const shieldRim = new THREE.Mesh(new THREE.TorusGeometry(0.60, 0.06, 8, 16), goldMat);
    shieldRim.position.set(openDir * 1.0, 2.8, D / 2 - 0.52);
    grp.add(wallShield, shieldRim);

    // 6. 4 LONG CANDLELIT FEAST TABLES + BENCHES (Mercenaries sit RIGHT HERE drinking until war begins!)
    const tableCoords = [
      { tx: openDir * 0.3,  tz: -2.8 },
      { tx: openDir * 0.3,  tz:  2.8 },
      { tx: openDir * 3.3,  tz: -3.0 },
      { tx: openDir * 3.3,  tz:  3.0 },
    ];
    for (const tc of tableCoords) {
      const tbl = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.14, 1.25), woodMat);
      tbl.position.set(tc.tx, 0.92, tc.tz);
      const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.86, 0.95), darkWood);
      l1.position.set(tc.tx - 0.72, 0.45, tc.tz);
      const l2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.86, 0.95), darkWood);
      l2.position.set(tc.tx + 0.72, 0.45, tc.tz);
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.10, 0.40), darkWood);
      b1.position.set(tc.tx, 0.50, tc.tz - 0.98);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.10, 0.40), darkWood);
      b2.position.set(tc.tx, 0.50, tc.tz + 0.98);
      const tMug1 = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.21, 8), goldMat);
      tMug1.position.set(tc.tx - 0.45, 1.09, tc.tz + 0.20);
      const tMug2 = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.21, 8), goldMat);
      tMug2.position.set(tc.tx + 0.52, 1.09, tc.tz - 0.22);
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.22, 6), candleMat);
      candle.position.set(tc.tx, 1.10, tc.tz);
      grp.add(tbl, l1, l2, b1, b2, tMug1, tMug2, candle);
    }

    // 7. HANGING WROUGHT-IRON CHANDELIER WITH GLOWING CANDLES + WARM INTERIOR LIGHT
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6), ironMat);
    chain.position.set(openDir * 0.6, H - 0.75, 0);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.08, 8, 20), ironMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(openDir * 0.6, H - 1.45, 0);
    grp.add(chain, wheel);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const cnd = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.24, 6), candleMat);
      cnd.position.set(openDir * 0.6 + Math.cos(a) * 1.25, H - 1.28, Math.sin(a) * 1.25);
      grp.add(cnd);
    }
    const lamp = new THREE.PointLight(0xffaa44, 15, 22, 1.35);
    lamp.position.set(openDir * 0.6, H - 1.55, 0);
    grp.add(lamp);

    this.scene.add(grp);
    this.cullProps.push({ obj: grp, x: cx, z: cz, maxD: 155 });
    this.taverns.push({
      minX: cx - W / 2 - 0.6, maxX: cx + W / 2 + 0.6,
      minZ: cz - D / 2 - 0.6, maxZ: cz + D / 2 + 0.6,
      roofGroup
    });

    // Precise Wall + Interior Furniture Colliders (4.2m doorway & feast aisles 100% WALKABLE; bar & hearth solid!)
    for (let zOff = -5.2; zOff <= 5.2; zOff += 1.75) {
      this.colliders.push({ x: cx + backX, z: cz + zOff, r: 0.75 });
    }
    for (let xOff = -5.8; xOff <= 5.8; xOff += 1.95) {
      this.colliders.push({ x: cx + xOff, z: cz - D / 2 + 0.25, r: 0.75 });
      this.colliders.push({ x: cx + xOff, z: cz + D / 2 - 0.25, r: 0.75 });
    }
    this.colliders.push({ x: cx + frontX, z: cz - 3.9, r: 1.05 });
    this.colliders.push({ x: cx + frontX, z: cz + 3.9, r: 1.05 });
    // Solid Oak Bar Counter & Hearth Fireplace colliders
    for (let bz = -3.4; bz <= 3.4; bz += 1.7) {
      this.colliders.push({ x: cx + barX, z: cz + bz, r: 0.68 });
    }
    this.colliders.push({ x: cx + openDir * 1.0, z: cz + fpZ + 0.15, r: 1.15 });
  }

  isInsideTavern(x, z) {
    for (const t of this.taverns) {
      if (x >= t.minX && x <= t.maxX && z >= t.minZ && z <= t.maxZ) return true;
    }
    return false;
  }

  // SECOND CAPITAL BASE: EXACT 1-to-1 BLUE CLONE OF SHINSOO BASE at (375, -375)!
  _buildJinnoVillage() {
    this._buildCapitalBase(375, -375, true);
  }

  // MIDPOINT BATTLEFIELD ARENA ("Kanlı Savaş Meydanı" at 188, -188 — 265m equidistant from both bases!)
  _buildBattlefieldArena() {
    const ax = 188, az = -188;
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7, side: THREE.DoubleSide });
    const bluMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.7, side: THREE.DoubleSide });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x4a3423, roughness: 0.85 });

    // Red vs Blue War Standards ringing the arena perimeter
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const bx = ax + Math.cos(ang) * 30;
      const bz = az + Math.sin(ang) * 30;
      const isShinsooSide = (bx - ax) < (bz - az);
      const grp = new THREE.Group();
      grp.position.set(bx, 0, bz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 6.2, 6), poleMat);
      pole.position.y = 3.1;
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.8), isShinsooSide ? redMat : bluMat);
      flag.position.set(0.75, 4.5, 0);
      grp.add(pole, flag);
      this.scene.add(grp);
      this.cullProps.push({ obj: grp, x: bx, z: bz, maxD: 150 });
    }
    this._place('pbr_torii', 10.2, ax - 24, az + 24, Math.PI * 0.25, 0, false, 175);
    this._place('pbr_torii', 10.2, ax + 24, az - 24, Math.PI * 0.25, 0, false, 175);
    this._place('pbr_campfire', 1.6, ax - 16, az - 16, 0, 1.2, false, 130);
    this._place('pbr_campfire', 1.6, ax + 16, az + 16, 0, 1.2, false, 130);
  }

  _buildWorldLandmarks() {
    // Eastern Biome Road Torii Gates
    this._place('pbr_torii', 9.6, 54, 0, Math.PI / 2, 0, true, 180);    // Yeşil Çayır
    this._place('pbr_torii', 9.6, -54, 0, Math.PI / 2, 0, true, 180);   // Kızıl Orman
    this._place('pbr_torii', 9.6, 0, -64, 0, 0, true, 180);             // Ork Vadisi
    this._place('pbr_torii', 9.6, 0, 92, 0, 0, true, 180);              // Alev Diyarı

    // Yeşil Çayır Eastern Pagoda Temple + Lanterns + Outpost Cottage
    this._place('pbr_pagoda', 19.5, 136, 46, -0.5, 5.4, true, 240);
    this._place('pbr_lantern', 3.4, 124, 42, 0, 0.7, false, 160);
    this._place('pbr_lantern', 3.4, 124, 50, 0, 0.7, false, 160);
    this._place('pbr_house2', 8.0, 96, -42, 0.9, 4.2, true, 190);
    this._place('pbr_campfire', 1.4, 92, -36, 0, 1.1, false, 150);

    // Kızıl Orman Crimson Sanctuary
    this._place('pbr_pagoda', 17.0, -124, -18, 0.8, 5.0, true, 240);
    this._place('pbr_torii', 9.0, -106, -14, Math.PI / 2, 0, true, 180);
    this._place('pbr_house3', 7.4, -84, 88, 1.8, 4.0, true, 190);

    // Ork Vadisi Dark Watchtowers & Camp
    this._place('pbr_tower', 20.0, 28, -162, 0.3, 4.2, true, 250);
    this._place('pbr_tower', 20.0, -38, -172, -0.4, 4.2, true, 250);
    this._place('pbr_campfire', 1.5, 6, -148, 0, 1.2, false, 160);

    // Alev Diyarı Volcanic Ruins
    this._place('pbr_tower', 22.0, -48, 184, 0.7, 4.5, true, 250);
    this._place('pbr_gatehouse', 13.0, 32, 198, 2.2, 5.0, true, 250);

    // NEW BIOME 6: Sohan Dağı (NW Snowy Highlands — Frozen Pagoda & Watchtower!)
    this._place('pbr_pagoda', 20.0, -238, -214, 0.6, 5.4, true, 260);
    this._place('pbr_torii', 9.4, -172, -148, 0.78, 0, true, 190);
    this._place('pbr_lantern', 3.4, -226, -206, 0, 0.7, false, 170);

    // NEW BIOME 7: Şeytan Kulesi (SE Cursed Citadel — Towering Dark Fantasy Castle!)
    this._place('pbr_dark_castle', 36.0, 252, 248, -2.35, 11.0, true, 320);
    this._place('pbr_tower', 22.0, 212, 224, 0.4, 4.4, true, 260);
    this._place('pbr_tower', 22.0, 226, 206, -0.6, 4.4, true, 260);
    this._place('pbr_banner', 5.2, 218, 215, -2.35, 0, false, 180);
  }

  _buildReal3DForests() {
    let seed = 13379;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    // 235 Photorealistic PBR Trees across the 1000x1000 7-Biome World (distance-culled at 152m -> 80+ FPS!)
    for (let i = 0; i < 245; i++) {
      const x = (rand() - 0.5) * 890;
      const z = (rand() - 0.5) * 890;
      const dist = Math.hypot(x, z);
      if (dist < 38 || dist > 445) continue;
      if (Math.hypot(x - 375, z + 375) < 42 || Math.hypot(x - 188, z + 188) < 42) continue;
      if (Math.abs(x) < 10.0 || Math.abs(z) < 10.0) continue;
      if (x > 0 && z < 0 && Math.abs(x + z) < 14) continue; // Keep diagonal War Highway open!
      // Keep landmark clearings open
      if (Math.hypot(x - 136, z - 46) < 20 || Math.hypot(x + 124, z + 18) < 20) continue;
      if (Math.hypot(x - 252, z - 248) < 34 || Math.hypot(x + 238, z + 214) < 24) continue;

      let key = 'pbr_pine';
      let h = 10.5 + rand() * 5.8;
      if (x < -140 && z < -112) {
        // Sohan Dağı: Snow-Covered Spruce Trees!
        key = rand() > 0.22 ? 'pbr_snow_spruce' : 'pbr_fir';
        h = 10.0 + rand() * 5.2;
      } else if (x > 140 && z > 140) {
        // Şeytan Kulesi: Dead Cursed Trees
        key = 'pbr_dead_tree';
        h = 9.5 + rand() * 5.0;
      } else if (z > 106) {
        // Alev Diyarı: Charred Volcanic Trees
        key = 'pbr_dead_tree';
        h = 8.8 + rand() * 4.6;
      } else if (z < -72) {
        // Ork Vadisi: Towering Dark Firs & Dead Trees
        key = rand() > 0.32 ? 'pbr_fir' : 'pbr_dead_tree';
        h = 11.2 + rand() * 5.2;
      } else if (x < -30) {
        // Kızıl Orman: Crimson Japanese Maples & Pines!
        key = rand() > 0.26 ? 'pbr_red_maple' : 'pbr_pine';
        h = 9.8 + rand() * 5.2;
      } else {
        // Yeşil Çayır: Realistic Tall Pines & Dark Firs (NO cartoonish blocky oak!)
        key = rand() > 0.35 ? 'pbr_pine' : 'pbr_fir';
        h = 10.2 + rand() * 5.5;
      }
      this._place(key, h, x, z, rand() * Math.PI * 2, 1.0, dist < 52, 76);
    }

    // 70 Photorealistic PBR Boulders & Volcanic Rocks (distance-culled at 64m for fast FPS!)
    for (let i = 0; i < 72; i++) {
      const x = (rand() - 0.5) * 880;
      const z = (rand() - 0.5) * 880;
      const dist = Math.hypot(x, z);
      if (dist < 36 || dist > 445) continue;
      if (Math.hypot(x - 375, z + 375) < 40 || Math.hypot(x - 188, z + 188) < 40) continue;
      if (Math.abs(x) < 9.0 || Math.abs(z) < 9.0) continue;
      const isSnowBiome = x < -135 && z < -105;
      const key = isSnowBiome ? 'pbr_boulder' : 'pbr_dark_rock';
      this._place(key, 2.0 + rand() * 3.0, x, z, rand() * Math.PI * 2, 1.5, false, 64);
    }
  }

  _buildDistantMountains() {
    // 16 Grounded Textured PBR Snowy Mountain Peaks encircling horizon — Jinno Kalesi (375,-375) tamamen acik!
    const count = 16;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const r = 640 + (i % 2) * 28;
      const mx = Math.cos(ang) * r;
      const mz = Math.sin(ang) * r;
      // Ikinci kalenin (Jinno 375,-375) ustune veya dibine asla dag koyma!
      if (Math.hypot(mx - 375, mz + 375) < 165) continue;
      const h = 92 + (i % 3) * 18;
      const m = assets.cloneStatic('pbr_mountain', h);
      m.scale.set(1.55, 1.0, 1.55);
      m.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      m.position.set(mx, -24, mz);
      m.rotation.y = i * 1.3;
      this.scene.add(m);
    }
  }

  _buildRealNPCs() {
    const npcSpec = {
      blacksmith: { key: 'npc_blacksmith', h: 2.04 },
      merchant:   { key: 'npc_merchant',   h: 1.90 },
      biologist:  { key: 'npc_biologist',  h: 2.02 },
      old_lady:   { key: 'npc_old_lady',   h: 1.92 },
    };
    this.npcIdleNodes = [];
    let idx = 0;
    for (const npc of NPCS) {
      const y = getTerrainHeight(npc.x, npc.z);
      const group = new THREE.Group();
      group.position.set(npc.x, y, npc.z);
      group.rotation.y = npc.rot;

      if (npc.kind === 'commander') {
        const isJinno = npc.id.endsWith('_j');
        const cmdRig = assets.cloneMixamoCharacter('mob_knight', 2.22, 'npc_cmd_' + npc.id, (m) => {
          if (m.color) m.color.lerp(new THREE.Color(isJinno ? 0x2563eb : 0xc81e2b), 0.35);
          m.metalness = 0.65; m.roughness = 0.34;
        }, 'wep_claymore');
        if (cmdRig) {
          group.add(cmdRig.root);
          cmdRig.play(['idle', 'breath']);
          this.npcRigs.push(cmdRig);
        }
      } else {
        const sp = npcSpec[npc.kind || npc.id] || { key: 'npc_biologist', h: 1.96 };
        const actor = assets.clonePbrActor(sp.key, sp.h, 0);
        if (actor) {
          group.add(actor.root);
          this.npcIdleNodes.push({ root: actor.root, phase: idx * 1.7 });
        }
      }
      idx++;

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1.05, 24),
        new THREE.MeshBasicMaterial({ color: npc.color, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      group.add(ring);

      group.userData = { npc };
      this.scene.add(group);
    }
  }

  update(dt, time, heroX = 0, heroZ = 0) {
    if (this.forgeLight) this.forgeLight.intensity = 9.5 + Math.sin(time * 10.5) * 2.0;
    if (this.campfireLight) this.campfireLight.intensity = 8.5 + Math.sin(time * 13.0) * 1.8;
    for (const r of this.npcRigs) r.mixer.update(dt);
    for (const n of (this.npcIdleNodes || [])) {
      const b = Math.sin(time * 1.9 + n.phase);
      n.root.scale.set(1 + b * 0.008, 1 + b * 0.014, 1 + b * 0.008);
      n.root.rotation.y = Math.sin(time * 0.65 + n.phase) * 0.09;
    }
    // Automatic Diablo/Lost Ark roof cutaway when player walks inside either Kingdom's Grand Tavern!
    for (const t of this.taverns) {
      const inside = heroX >= t.minX && heroX <= t.maxX && heroZ >= t.minZ && heroZ <= t.maxZ;
      if (t.roofGroup.visible === inside) t.roofGroup.visible = !inside;
    }

    this._cullTick += dt;
    if (this._cullTick >= 0.25) {
      this._cullTick = 0;
      for (const p of this.cullProps) {
        const dSq = (p.x - heroX) * (p.x - heroX) + (p.z - heroZ) * (p.z - heroZ);
        const vis = dSq < p.maxD * p.maxD;
        if (p.obj.visible !== vis) p.obj.visible = vis;
      }
    }
  }
}
