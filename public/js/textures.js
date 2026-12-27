// ============================================================================
// AAA 1024px PBR World & Tavern Textures (Diffuse + Tangent Normal + Roughness)
// + Gritty Dark-Fantasy Combat VFX Maps & Volumetric Mist Textures
// ============================================================================
import * as THREE from 'three';

function createCanvas(size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

function heightToNormalTexture(heightCanvas, strength = 2.6, repeat = 1) {
  const s = heightCanvas.width;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, s, s).data;
  const outCanvas = createCanvas(s);
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(s, s);
  const dst = outImg.data;
  const sample = (x, y) => src[(((y + s) % s) * s + ((x + s) % s)) * 4] / 255.0;

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const tl = sample(x - 1, y - 1), t = sample(x, y - 1), tr = sample(x + 1, y - 1);
      const l  = sample(x - 1, y),                           r  = sample(x + 1, y);
      const bl = sample(x - 1, y + 1), b = sample(x, y + 1), br = sample(x + 1, y + 1);
      const nx = -((tr + 2 * r + br) - (tl + 2 * l + bl)) * strength;
      const ny = -((bl + 2 * b + br) - (tl + 2 * t + tr)) * strength;
      const nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      const idx = (y * s + x) * 4;
      dst[idx]     = Math.round((nx / len * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny / len * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz / len * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 12;
  return tex;
}

function finalizeTex(canvas, repeat = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 12;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTextures() {
  const texLoader = new THREE.TextureLoader();

  const loadPBRSet = (baseName, rx, ry, mirrored = false) => {
    const wrap = mirrored ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
    const cfg = (path, isColor) => {
      const t = texLoader.load(path);
      t.wrapS = t.wrapT = wrap;
      t.repeat.set(rx, ry);
      t.anisotropy = 16;
      if (isColor) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    return {
      map:   cfg(`/textures/${baseName}.jpg`, true),
      nrm:   cfg(`/textures/${baseName}_nrm.jpg`, false),
      rough: cfg(`/textures/${baseName}_rough.jpg`, false),
    };
  };

  // 1. AAA 1024px World Terrain & Village Cobblestone Plaza PBR Sets (Diffuse + Normal + Roughness!)
  const groundSet = loadPBRSet('metin_grass', 92, 92, true);
  const plazaSet  = loadPBRSet('metin_stone', 7, 7, false);

  // 2. AAA 1024px Grand Tavern PBR Sets (Aged Oak Planks, Medieval Masonry Stone, Chiseled Slate Roof!)
  const tavernWoodSet  = loadPBRSet('tavern_wood', 3.5, 3.0, false);
  const tavernStoneSet = loadPBRSet('tavern_stone', 2.4, 1.4, false);
  const tavernRoofSet  = loadPBRSet('tavern_roof', 4.0, 3.0, false);

  // 3. Hand-Troweled Aged Medieval Tavern Lime Plaster + Normal Map
  const plDiff = createCanvas(512);
  const plHeight = createCanvas(512);
  const pd = plDiff.getContext('2d');
  const ph = plHeight.getContext('2d');
  pd.fillStyle = '#b9a68b'; pd.fillRect(0, 0, 512, 512);
  ph.fillStyle = '#909090'; ph.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 4 + Math.random() * 24;
    const delta = Math.floor((Math.random() - 0.5) * 34);
    pd.fillStyle = `rgba(${182 + delta},${163 + delta},${136 + delta},0.22)`;
    pd.beginPath(); pd.arc(x, y, r, 0, Math.PI * 2); pd.fill();
    const hv = 110 + Math.floor(Math.random() * 80);
    ph.fillStyle = `rgba(${hv},${hv},${hv},0.24)`;
    ph.beginPath(); ph.arc(x, y, r, 0, Math.PI * 2); ph.fill();
  }
  for (let i = 0; i < 18; i++) {
    let cx = Math.random() * 512, cy = Math.random() * 512;
    pd.strokeStyle = 'rgba(72,58,44,0.34)'; pd.lineWidth = 1.4;
    ph.strokeStyle = '#303030'; ph.lineWidth = 2.2;
    pd.beginPath(); ph.beginPath();
    pd.moveTo(cx, cy); ph.moveTo(cx, cy);
    for (let k = 0; k < 5; k++) {
      cx += (Math.random() - 0.5) * 52; cy += (Math.random() - 0.5) * 52;
      pd.lineTo(cx, cy); ph.lineTo(cx, cy);
    }
    pd.stroke(); ph.stroke();
  }
  const plasterTex = finalizeTex(plDiff, 2, true);
  const plasterNormal = heightToNormalTexture(plHeight, 2.4, 2);

  // 4. Metin Stone Obsidian + Deep Molten Lava Veins + Normal Map
  const mDiff = createCanvas(512);
  const mEmit = createCanvas(512);
  const mHeight = createCanvas(512);
  const md = mDiff.getContext('2d');
  const me = mEmit.getContext('2d');
  const mh = mHeight.getContext('2d');

  md.fillStyle = '#19151f'; md.fillRect(0, 0, 512, 512);
  me.fillStyle = '#000000'; me.fillRect(0, 0, 512, 512);
  mh.fillStyle = '#b4b4b4'; mh.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 5 + Math.random() * 18;
    const v = 18 + Math.floor(Math.random() * 38);
    md.fillStyle = `rgba(${v},${v - 2},${v + 8},0.42)`;
    md.beginPath(); md.arc(x, y, r, 0, Math.PI * 2); md.fill();
    const hv = 90 + Math.floor(Math.random() * 145);
    mh.fillStyle = `rgba(${hv},${hv},${hv},0.38)`;
    mh.beginPath(); mh.arc(x, y, r, 0, Math.PI * 2); mh.fill();
  }
  for (let i = 0; i < 22; i++) {
    const pts = [];
    let cx = Math.random() * 512, cy = Math.random() * 512;
    pts.push([cx, cy]);
    for (let k = 0; k < 7; k++) {
      cx += (Math.random() - 0.5) * 95; cy += (Math.random() - 0.5) * 95;
      pts.push([cx, cy]);
    }
    const draw = (ctx) => {
      ctx.beginPath();
      pts.forEach(([px, py], idx) => idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py));
      ctx.stroke();
    };
    mh.strokeStyle = '#050505'; mh.lineWidth = 11; draw(mh);
    md.strokeStyle = '#ff3b1f'; md.lineWidth = 5; draw(md);
    me.strokeStyle = '#ff3b1f'; me.shadowColor = '#ff1a00'; me.shadowBlur = 16; me.lineWidth = 6; draw(me);
    me.strokeStyle = '#fff0b8'; me.shadowBlur = 6; me.lineWidth = 2; draw(me);
  }
  const metinTex = finalizeTex(mDiff, 1, true);
  const metinEmissive = finalizeTex(mEmit, 1, true);
  const metinNormal = heightToNormalTexture(mHeight, 4.2, 1);

  // 5. Soft Radial Corona Glow Sprite
  const glowCan = createCanvas(128);
  const gc = glowCan.getContext('2d');
  const gg = gc.createRadialGradient(64, 64, 2, 64, 64, 64);
  gg.addColorStop(0.0, 'rgba(255,255,255,1)');
  gg.addColorStop(0.24, 'rgba(255,235,190,0.85)');
  gg.addColorStop(0.58, 'rgba(255,150,70,0.22)');
  gg.addColorStop(1.0, 'rgba(0,0,0,0)');
  gc.fillStyle = gg; gc.fillRect(0, 0, 128, 128);
  const glowTex = finalizeTex(glowCan, 1, true);
  glowTex.wrapS = glowTex.wrapT = THREE.ClampToEdgeWrapping;

  // 6. GRITTY DARK-FANTASY VFX MAPS (ZERO clean Roblox geometric circles!)
  // 6a. Cracked Volcanic Earth Fissure Decal (craterTex)
  const crCan = createCanvas(512);
  const cc = crCan.getContext('2d');
  const crBg = cc.createRadialGradient(256, 256, 12, 256, 256, 240);
  crBg.addColorStop(0.0, 'rgba(255,240,190,0.85)');
  crBg.addColorStop(0.26, 'rgba(255,140,55,0.48)');
  crBg.addColorStop(0.65, 'rgba(180,60,20,0.12)');
  crBg.addColorStop(1.0, 'rgba(0,0,0,0)');
  cc.fillStyle = crBg; cc.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16; i++) {
    let ang = (i / 16) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
    let r = 14;
    let px = 256 + Math.cos(ang) * r, py = 256 + Math.sin(ang) * r;
    const segs = 6 + Math.floor(Math.random() * 4);
    for (let s = 0; s < segs; s++) {
      ang += (Math.random() - 0.5) * 0.52;
      r += 22 + Math.random() * 22;
      const nx = 256 + Math.cos(ang) * Math.min(242, r);
      const ny = 256 + Math.sin(ang) * Math.min(242, r);
      const fade = Math.max(0, 1 - s / segs);
      cc.strokeStyle = `rgba(255,220,140,${0.95 * fade})`;
      cc.shadowColor = 'rgba(255,120,40,0.9)'; cc.shadowBlur = 10;
      cc.lineWidth = Math.max(1.2, 6.5 * fade);
      cc.beginPath(); cc.moveTo(px, py); cc.lineTo(nx, ny); cc.stroke();
      // Branching sub-crack
      if (s === 2 || s === 4) {
        const bang = ang + (Math.random() > 0.5 ? 0.55 : -0.55);
        cc.lineWidth = Math.max(1.0, 3.0 * fade);
        cc.beginPath(); cc.moveTo(nx, ny);
        cc.lineTo(nx + Math.cos(bang) * 44, ny + Math.sin(bang) * 44);
        cc.stroke();
      }
      px = nx; py = ny;
    }
  }
  const craterTex = finalizeTex(crCan, 1, true);
  craterTex.wrapS = craterTex.wrapT = THREE.ClampToEdgeWrapping;

  // 6b. Frayed Fiery/Steel Blade-Wave Ribbon (slashTex — wraps around whirlwind & vortex!)
  const slCan = createCanvas(512);
  const sc = slCan.getContext('2d');
  sc.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 42; i++) {
    const y = 85 + Math.random() * 342;
    const h = 5 + Math.random() * 26;
    const x0 = Math.random() * 240;
    const w = 160 + Math.random() * 320;
    const g = sc.createLinearGradient(x0, y, x0 + w, y);
    const alpha = 0.25 + Math.random() * 0.55;
    g.addColorStop(0.0, 'rgba(255,255,255,0)');
    g.addColorStop(0.25, `rgba(255,235,190,${alpha})`);
    g.addColorStop(0.65, `rgba(255,255,255,${alpha * 0.95})`);
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    sc.fillStyle = g;
    sc.fillRect(x0, y, w, h);
    if (x0 + w > 512) sc.fillRect(x0 - 512, y, w, h);
  }
  // Sharp razor white-hot core streak along mid-height
  const coreG = sc.createLinearGradient(0, 175, 0, 335);
  coreG.addColorStop(0.0, 'rgba(255,255,255,0)');
  coreG.addColorStop(0.5, 'rgba(255,255,255,0.78)');
  coreG.addColorStop(1.0, 'rgba(255,255,255,0)');
  sc.fillStyle = coreG;
  sc.fillRect(0, 175, 512, 160);
  const slashTex = finalizeTex(slCan, 1, true);
  slashTex.wrapS = THREE.RepeatWrapping;
  slashTex.wrapT = THREE.ClampToEdgeWrapping;

  // 6c. Turbulent Noise-Eroded Ground Impact Shockwave Ring (shockTex)
  const shCan = createCanvas(512);
  const shc = shCan.getContext('2d');
  shc.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 240; i++) {
    const a = (i / 240) * Math.PI * 2;
    const r = 175 + Math.sin(a * 7) * 14 + Math.cos(a * 13) * 10 + (Math.random() - 0.5) * 18;
    const px = 256 + Math.cos(a) * r;
    const py = 256 + Math.sin(a) * r;
    const rad = 14 + Math.random() * 24;
    const rg = shc.createRadialGradient(px, py, 1, px, py, rad);
    rg.addColorStop(0.0, 'rgba(255,248,230,0.42)');
    rg.addColorStop(0.5, 'rgba(255,210,150,0.16)');
    rg.addColorStop(1.0, 'rgba(0,0,0,0)');
    shc.fillStyle = rg;
    shc.beginPath(); shc.arc(px, py, rad, 0, Math.PI * 2); shc.fill();
  }
  const shockTex = finalizeTex(shCan, 1, true);
  shockTex.wrapS = shockTex.wrapT = THREE.ClampToEdgeWrapping;

  // 6d. Natural Jagged Branching Sky Lightning Bolt (lightningTex)
  const ltCan = createCanvas(512);
  const lc = ltCan.getContext('2d');
  lc.clearRect(0, 0, 512, 512);
  const drawBolt = (sx, sy, ex, ey, width, alpha, depth) => {
    const pts = [[sx, sy]];
    const steps = 11;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const jitter = (1 - Math.abs(t - 0.5) * 1.4) * (depth === 0 ? 58 : 26);
      pts.push([sx + (ex - sx) * t + (Math.random() - 0.5) * jitter, sy + (ey - sy) * t]);
    }
    pts.push([ex, ey]);
    lc.save();
    lc.lineCap = 'round'; lc.lineJoin = 'round';
    lc.strokeStyle = `rgba(180,235,255,${alpha * 0.55})`;
    lc.shadowColor = '#ffffff'; lc.shadowBlur = 22;
    lc.lineWidth = width * 2.4;
    lc.beginPath();
    pts.forEach(([x, y], idx) => idx === 0 ? lc.moveTo(x, y) : lc.lineTo(x, y));
    lc.stroke();
    lc.strokeStyle = `rgba(255,255,255,${alpha})`;
    lc.shadowBlur = 8;
    lc.lineWidth = width;
    lc.stroke();
    lc.restore();
    if (depth === 0) {
      for (let i = 2; i < steps - 1; i += 2) {
        const [bx, by] = pts[i];
        const dir = Math.random() > 0.5 ? 1 : -1;
        drawBolt(bx, by, bx + dir * (40 + Math.random() * 85), by + 55 + Math.random() * 85, width * 0.42, alpha * 0.72, 1);
      }
    }
  };
  drawBolt(256, 8, 256, 504, 7.5, 1.0, 0);
  drawBolt(248, 12, 264, 496, 3.5, 0.75, 1);
  const lightningTex = finalizeTex(ltCan, 1, true);
  lightningTex.wrapS = lightningTex.wrapT = THREE.ClampToEdgeWrapping;

  // 6e. Soft Multi-Lobe Volumetric Ash / Dust Smoke Puff (smokeTex)
  const smCan = createCanvas(256);
  const smc = smCan.getContext('2d');
  smc.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + Math.random() * 0.4;
    const dist = Math.random() * 52;
    const px = 128 + Math.cos(a) * dist;
    const py = 128 + Math.sin(a) * dist;
    const r = 42 + Math.random() * 44;
    const g = smc.createRadialGradient(px, py, 2, px, py, r);
    g.addColorStop(0.0, 'rgba(255,255,255,0.34)');
    g.addColorStop(0.55, 'rgba(230,225,220,0.14)');
    g.addColorStop(1.0, 'rgba(200,200,200,0)');
    smc.fillStyle = g;
    smc.beginPath(); smc.arc(px, py, r, 0, Math.PI * 2); smc.fill();
  }
  const smokeTex = finalizeTex(smCan, 1, true);
  smokeTex.wrapS = smokeTex.wrapT = THREE.ClampToEdgeWrapping;

  // 6f. Ultra-Soft Volumetric Valley Mist & God-Ray Wisp Texture (mistTex)
  const msCan = createCanvas(256);
  const msc = msCan.getContext('2d');
  msc.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 12; i++) {
    const px = 128 + (Math.random() - 0.5) * 90;
    const py = 128 + (Math.random() - 0.5) * 70;
    const r = 64 + Math.random() * 52;
    const g = msc.createRadialGradient(px, py, 4, px, py, r);
    g.addColorStop(0.0, 'rgba(255,255,255,0.26)');
    g.addColorStop(0.6, 'rgba(235,242,255,0.08)');
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    msc.fillStyle = g;
    msc.beginPath(); msc.arc(px, py, r, 0, Math.PI * 2); msc.fill();
  }
  const mistTex = finalizeTex(msCan, 1, true);
  mistTex.wrapS = mistTex.wrapT = THREE.ClampToEdgeWrapping;

  // 7. Organic Fur / Hide Normal Map
  const fHeight = createCanvas(256);
  const fh = fHeight.getContext('2d');
  fh.fillStyle = '#808080'; fh.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    const v = Math.random() > 0.5 ? 210 : 48;
    fh.strokeStyle = `rgba(${v},${v},${v},0.38)`;
    fh.lineWidth = 1.2;
    fh.beginPath(); fh.moveTo(x, y); fh.lineTo(x + (Math.random() - 0.5) * 3, y + 5 + Math.random() * 6); fh.stroke();
  }
  const furNormal = heightToNormalTexture(fHeight, 2.3, 4);

  // 8. Painted Realistic Bengal Tiger & White Tiger Fur Stripe Textures
  const makeTigerTex = (baseHex, bellyHex, stripeHex) => {
    const tc = createCanvas(512);
    const ctx = tc.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, baseHex);
    grad.addColorStop(0.65, baseHex);
    grad.addColorStop(1, bellyHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = stripeHex;
    for (let i = 0; i < 24; i++) {
      const x = (i / 24) * 512 + (Math.random() - 0.5) * 10;
      const w = 7 + Math.random() * 11;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + (Math.random() - 0.5) * 32, 240, x + (Math.random() - 0.5) * 18, 430 + Math.random() * 80);
      ctx.lineTo(x + w, 420 + Math.random() * 80);
      ctx.quadraticCurveTo(x + w + (Math.random() - 0.5) * 28, 240, x + w, 0);
      ctx.closePath();
      ctx.fill();
    }
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,245,225,0.14)' : 'rgba(15,10,8,0.16)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 6);
    }
    return finalizeTex(tc, 2, true);
  };
  const tigerTex = makeTigerTex('#d97218', '#f2dec2', '#1a120c');
  const whiteTigerTex = makeTigerTex('#e6e8ec', '#ffffff', '#23262e');

  return {
    groundTex: groundSet.map, groundNormal: groundSet.nrm, groundRough: groundSet.rough,
    plazaTex: plazaSet.map, plazaNormal: plazaSet.nrm, plazaRough: plazaSet.rough,
    tavernWoodTex: tavernWoodSet.map, tavernWoodNormal: tavernWoodSet.nrm, tavernWoodRough: tavernWoodSet.rough,
    tavernStoneTex: tavernStoneSet.map, tavernStoneNormal: tavernStoneSet.nrm, tavernStoneRough: tavernStoneSet.rough,
    tavernRoofTex: tavernRoofSet.map, tavernRoofNormal: tavernRoofSet.nrm, tavernRoofRough: tavernRoofSet.rough,
    plasterTex, plasterNormal,
    metinTex, metinEmissive, metinNormal,
    glowTex, runeTex: craterTex,
    craterTex, slashTex, shockTex, lightningTex, smokeTex, mistTex,
    furNormal, tigerTex, whiteTigerTex,
  };
}
