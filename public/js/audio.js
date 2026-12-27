// ============================================================================
// GRITTY DARK-FANTASY WAR AUDIO ENGINE (Witcher 3 / Souls-like Acoustic Foley)
// - Convolution Battlefield Reverb + Analog Soft-Clip Saturation
// - Inharmonic Forged-Steel Plate Resonance (NO musical sine/arcade beeps!)
// - Sub-Bass Tectonic Impacts, Crackling Lightning, Raging Fire & Plate Clanks
// ============================================================================
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.dryBus = null;
    this.reverbBus = null;
    this.shaper = null;
    this.noiseBuf = null;
    this.brownBuf = null;
    this.crackleBuf = null;
    this.muted = false;
    this.shamanMuted = (() => {
      try { return localStorage.getItem('m2e_shaman_muted') === '1'; } catch { return false; }
    })();
    this.ambientStarted = false;
  }

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.56;

      // Punchy Studio Bus Limiter/Compressor
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 10;
      comp.ratio.value = 5;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;

      // Subtle Analog Tape/Tube Saturation Curve (adds visceral weight & grit)
      this.shaper = this.ctx.createWaveShaper();
      const curve = new Float32Array(256);
      for (let i = 0; i < 256; i++) {
        const x = (i * 2) / 256 - 1;
        curve[i] = Math.tanh(x * 1.9);
      }
      this.shaper.curve = curve;

      this.dryBus = this.ctx.createGain();
      this.dryBus.gain.value = 0.92;
      this.dryBus.connect(this.shaper);
      this.shaper.connect(comp);

      // Realistic Outdoor Courtyard / Valley Slapback Convolution Reverb
      const sr = this.ctx.sampleRate;
      const irLen = Math.floor(sr * 1.15);
      const irBuf = this.ctx.createBuffer(2, irLen, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = irBuf.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < irLen; i++) {
          const t = i / irLen;
          const env = Math.pow(1 - t, 3.1) * (i < sr * 0.018 ? i / (sr * 0.018) : 1.0);
          lp = lp * 0.65 + (Math.random() * 2 - 1) * 0.35;
          d[i] = lp * env;
        }
      }
      const convolver = this.ctx.createConvolver();
      convolver.buffer = irBuf;
      this.reverbBus = this.ctx.createGain();
      this.reverbBus.gain.value = 0.28;
      this.reverbBus.connect(convolver);
      convolver.connect(comp);

      comp.connect(this.master);
      this.master.connect(this.ctx.destination);

      // Noise Buffers: White (air/steel), Brown (earth/thunder/fire), Sparse Crackle (embers/debris)
      const len = sr * 2.0;
      this.noiseBuf = this.ctx.createBuffer(1, len, sr);
      this.brownBuf = this.ctx.createBuffer(1, len, sr);
      this.crackleBuf = this.ctx.createBuffer(1, len, sr);
      const w = this.noiseBuf.getChannelData(0);
      const b = this.brownBuf.getChannelData(0);
      const cr = this.crackleBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const r = Math.random() * 2 - 1;
        w[i] = r;
        last = (last + 0.032 * r) / 1.032;
        b[i] = Math.max(-1, Math.min(1, last * 3.6));
        cr[i] = Math.random() < 0.016 ? (Math.random() * 2 - 1) : 0;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.ambientStarted = true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this._curVoice) {
      try { this._curVoice.pause(); this._curVoice.currentTime = 0; } catch {}
    }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.56, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  toggleShamanMute() {
    this.shamanMuted = !this.shamanMuted;
    try { localStorage.setItem('m2e_shaman_muted', this.shamanMuted ? '1' : '0'); } catch {}
    if (this.shamanMuted && this._curVoice) {
      try { this._curVoice.pause(); this._curVoice.currentTime = 0; } catch {}
    }
    return this.shamanMuted;
  }

  setZoneAmbience() {}

  _route(node, reverbSend = 0.25) {
    node.connect(this.dryBus);
    if (reverbSend > 0.01) {
      const rv = this.ctx.createGain();
      rv.gain.value = reverbSend;
      node.connect(rv);
      rv.connect(this.reverbBus);
    }
  }

  _noise(dur, fStart, fEnd, q, vol, delay = 0, bufType = 'white', fType = 'bandpass', rev = 0.22) {
    if (this.muted) return;
    this.init();
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = bufType === 'brown' ? this.brownBuf : bufType === 'crackle' ? this.crackleBuf : this.noiseBuf;
    src.loop = true;

    const filt = this.ctx.createBiquadFilter();
    filt.type = fType;
    filt.Q.value = q;
    filt.frequency.setValueAtTime(Math.max(35, fStart), t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(35, fEnd), t + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, dur * 0.16));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(filt);
    filt.connect(g);
    this._route(g, rev);
    src.start(t, Math.random() * 1.3, dur + 0.05);
  }

  // Visceral Physical Sub-Bass Impact Thud (Earthquake / Heavy Blow / Shield Slam — ZERO tone!)
  _subImpact(fStart, fEnd, dur, vol, delay = 0, rev = 0.30) {
    if (this.muted) return;
    this.init();
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(22, fEnd), t + dur * 0.65);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 180;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(lp);
    lp.connect(g);
    this._route(g, rev);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  // REAL FORGED-STEEL RESONATOR: Noise impulse exciting inharmonic metal plate modes!
  // Sounds like authentic cold iron / broadsword clash — ZERO musical chime / arcade beep!
  _steelRing(baseHz, dur, vol, delay = 0, rev = 0.45) {
    if (this.muted) return;
    this.init();
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;

    const exciter = this.ctx.createGain();
    exciter.gain.setValueAtTime(vol * 3.8, t);
    exciter.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.055, dur * 0.25));
    src.connect(exciter);

    // True inharmonic tempered steel plate modal ratios (non-musical!)
    const ratios = [1.0, 1.43, 2.11, 2.87, 3.74];
    const sum = this.ctx.createGain();
    sum.gain.setValueAtTime(1.0, t);
    sum.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    ratios.forEach((r, idx) => {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(9500, baseHz * r * (0.97 + Math.random() * 0.06)), t);
      bp.Q.value = 24 + idx * 7;
      const mg = this.ctx.createGain();
      mg.gain.value = 1.0 / (1 + idx * 0.55);
      exciter.connect(bp);
      bp.connect(mg);
      mg.connect(sum);
    });

    this._route(sum, rev);
    src.start(t, Math.random() * 1.2, dur + 0.06);
  }

  // Raging Fire / Plasma Flame Gust + Ember Crackle
  _fireRoar(dur, vol, delay = 0, rev = 0.35) {
    this._noise(dur, 420, 1150, 0.75, vol * 0.75, delay, 'brown', 'bandpass', rev);
    this._noise(dur * 0.9, 1450, 280, 0.85, vol * 0.50, delay + 0.04, 'white', 'lowpass', rev);
    this._noise(dur * 0.85, 4200, 1600, 1.1, vol * 0.55, delay + 0.02, 'crackle', 'highpass', rev * 0.5);
  }

  // Crackling Natural Sky Thunder / Lightning Bolt Strike
  _thunderCrack(vol = 0.85, delay = 0) {
    // Instant electrical air-snap transient
    this._noise(0.09, 6800, 1100, 0.9, vol * 0.95, delay, 'white', 'bandpass', 0.55);
    this._noise(0.18, 4600, 900, 1.2, vol * 0.70, delay + 0.02, 'crackle', 'highpass', 0.55);
    // Rolling sub-bass thunder clap
    this._subImpact(135, 26, 0.55, vol * 0.95, delay + 0.01, 0.65);
    this._noise(0.95, 580, 75, 0.6, vol * 0.82, delay + 0.04, 'brown', 'lowpass', 0.75);
  }

  // Boot Footstep (Stone Cobblestone vs Grass/Dirt Crunch)
  footstep(onStone = false) {
    if (onStone) {
      this._noise(0.048, 1750 + Math.random() * 420, 480, 1.8, 0.16, 0, 'white', 'bandpass', 0.12);
      this._subImpact(135, 52, 0.045, 0.14, 0, 0.05);
    } else {
      this._noise(0.072, 740 + Math.random() * 220, 190, 1.0, 0.16, 0, 'brown', 'bandpass', 0.06);
      this._subImpact(92, 42, 0.055, 0.12, 0, 0.04);
    }
  }

  // Horse Hoofbeat Gallop (Heavy Earth Thud + Iron Horseshoe Clack)
  hoofbeat(onStone = false) {
    const j = Math.random() * 140;
    if (onStone) {
      this._noise(0.055, 2400 + j * 2, 620, 2.2, 0.28, 0, 'white', 'bandpass', 0.18);
      this._steelRing(1150 + j, 0.075, 0.14, 0, 0.15);
      this._subImpact(165, 55, 0.07, 0.25, 0, 0.08);
    } else {
      this._noise(0.095, 480 + j, 110, 0.8, 0.30, 0, 'brown', 'lowpass', 0.10);
      this._subImpact(115, 38, 0.085, 0.30, 0, 0.08);
    }
  }

  // Heavy Warhorse Trample Charge
  horseCharge() {
    this._noise(0.32, 1300, 260, 1.0, 0.44, 0, 'white', 'bandpass', 0.30);
    this._noise(0.46, 460, 75, 0.65, 0.58, 0.03, 'brown', 'lowpass', 0.35);
    this._subImpact(130, 32, 0.40, 0.55, 0.03, 0.35);
    this._steelRing(880, 0.24, 0.24, 0.02, 0.25);
    setTimeout(() => this.hoofbeat(false), 110);
  }

  // Heavy Greatsword Air-Cleave Whoosh + Cold Steel Edge Whistle
  slash(combo = 0) {
    const pitch = 980 + combo * 160 + Math.random() * 150;
    this._noise(0.19, pitch, 190, 1.25, 0.38, 0, 'white', 'bandpass', 0.18);
    this._noise(0.14, 420, 110, 0.8, 0.28, 0.01, 'brown', 'lowpass', 0.12);
    this._steelRing(1420 + combo * 180, 0.14, 0.16, 0.01, 0.18);
  }

  // Visceral Flesh/Armor Cleave, Forged Steel Crit Clash, or Obsidian Metin Fracture
  hit(crit = false, isMetin = false) {
    if (isMetin) {
      this._noise(0.18, 3200, 420, 1.4, crit ? 0.58 : 0.42, 0, 'white', 'bandpass', 0.35);
      this._noise(0.22, 4800, 1400, 1.0, crit ? 0.52 : 0.34, 0.01, 'crackle', 'highpass', 0.30);
      this._steelRing(1180 + Math.random() * 240, 0.24, crit ? 0.42 : 0.28, 0, 0.40);
      this._subImpact(140, 38, 0.20, crit ? 0.55 : 0.38, 0, 0.25);
    } else if (crit) {
      this._noise(0.22, 2600, 240, 1.0, 0.54, 0, 'white', 'bandpass', 0.35);
      this._steelRing(1560 + Math.random() * 320, 0.32, 0.44, 0, 0.45);
      this._subImpact(135, 34, 0.24, 0.58, 0, 0.32);
    } else {
      this._noise(0.13, 1450, 220, 0.95, 0.36, 0, 'white', 'bandpass', 0.16);
      this._noise(0.12, 360, 95, 0.8, 0.32, 0, 'brown', 'lowpass', 0.12);
      this._subImpact(115, 40, 0.13, 0.36, 0, 0.14);
    }
  }

  playerHurt() {
    this._noise(0.16, 680, 120, 0.85, 0.36, 0, 'brown', 'lowpass', 0.18);
    this._steelRing(620, 0.14, 0.24, 0, 0.20);
    this._subImpact(105, 36, 0.16, 0.38, 0, 0.16);
  }

  // [2] HAVA KILICI: Unsheathed Damascus Steel Ring + Sky Thunder Strike + Blazing Plasma Ignition!
  havaKilici() {
    this._steelRing(1840, 0.88, 0.72, 0.0, 0.62);
    this._noise(0.22, 6200, 1800, 2.2, 0.52, 0.0, 'white', 'bandpass', 0.45);
    this._thunderCrack(0.78, 0.04);
    this._fireRoar(0.78, 0.62, 0.08, 0.50);
  }

  // [1] KILIÇ ÇEVİRME: Triple Heavy Steel Vortex Slash + Swirling Flame Wind + Gravel Tear!
  whirlwind() {
    for (let i = 0; i < 3; i++) {
      const d = i * 0.115;
      this._noise(0.24, 2100 - i * 240, 240, 1.15, 0.48, d, 'white', 'bandpass', 0.35);
      this._steelRing(1320 + i * 210, 0.26, 0.36, d, 0.38);
      this._subImpact(125 - i * 10, 38, 0.18, 0.36, d, 0.25);
    }
    this._fireRoar(0.62, 0.52, 0.03, 0.42);
  }

  // [3] HAMLE: Armored Rush Wind-Tear + Earth-Shattering Impact Slam!
  hamle() {
    this._noise(0.24, 2600, 320, 1.0, 0.48, 0.0, 'white', 'bandpass', 0.30);
    this._subImpact(155, 28, 0.42, 0.78, 0.07, 0.50);
    this._steelRing(940, 0.38, 0.48, 0.07, 0.45);
    this._noise(0.38, 520, 85, 0.65, 0.62, 0.07, 'brown', 'lowpass', 0.45);
    this._noise(0.28, 3800, 900, 1.0, 0.42, 0.08, 'crackle', 'highpass', 0.35);
  }

  // [4] EJDERHA DARBESİ / ULTIMATE: Tectonic Fracture -> Cataclysmic Firestorm Shockwave!
  ultimate() {
    // Rising pressure vacuum -> massive earth-shattering detonation
    this._noise(0.18, 220, 1600, 0.9, 0.42, 0.0, 'brown', 'bandpass', 0.40);
    this._subImpact(140, 24, 0.85, 0.95, 0.12, 0.72);
    this._thunderCrack(0.82, 0.12);
    this._fireRoar(1.05, 0.76, 0.14, 0.65);
    this._steelRing(720, 0.55, 0.44, 0.13, 0.55);
  }

  skill(heavy = false) { if (heavy) this.ultimate(); else this.whirlwind(); }

  dash() {
    this._noise(0.17, 1700, 320, 1.1, 0.34, 0, 'white', 'bandpass', 0.18);
    this._noise(0.16, 420, 120, 0.8, 0.28, 0, 'brown', 'lowpass', 0.12);
  }

  mountHorse() {
    this._noise(0.22, 920, 260, 1.2, 0.30, 0, 'brown', 'bandpass', 0.18);
    this._steelRing(780, 0.16, 0.18, 0.03, 0.18);
    setTimeout(() => this.hoofbeat(false), 120);
  }

  buff() { this.havaKilici(); }

  // Realistic Glass Vial Uncork + Soft Liquid Swallow (ZERO synth beep!)
  potion() {
    this._noise(0.06, 2100, 800, 2.2, 0.14, 0.0, 'white', 'bandpass', 0.08);
    this._noise(0.14, 620, 280, 1.8, 0.18, 0.05, 'brown', 'bandpass', 0.06);
  }

  // Subtle Ethereal Wind-Chime Whisper (non-arcade)
  shamanSummon() {
    if (this.muted || this.shamanMuted) return;
    this._noise(0.42, 1800, 3200, 1.6, 0.14, 0.0, 'white', 'bandpass', 0.50);
    this._steelRing(1040, 0.55, 0.14, 0.04, 0.55);
  }

  shamanHeal() {
    if (this.muted || this.shamanMuted) return;
    this._noise(0.36, 1500, 2800, 1.8, 0.12, 0.0, 'white', 'bandpass', 0.45);
    this._steelRing(1240, 0.42, 0.12, 0.03, 0.50);
  }

  // Studio Turkish Female Neural Voice (tr-TR-EmelNeural MP3)
  playShamanVoice(clipKey) {
    if (this.muted || this.shamanMuted) return;
    try {
      if (this._curVoice) { this._curVoice.pause(); this._curVoice.currentTime = 0; }
      const a = new Audio(`/audio/${clipKey}.mp3`);
      a.volume = 0.85;
      this._curVoice = a;
      a.play().catch(() => {});
    } catch {}
  }

  // Realistic Martial Breath Exhalation & Armor Shift (NO robotic kazoo sawtooth oscillator!)
  heroAttackVoice(combo = 0) {
    if (combo === 2) {
      this._noise(0.16, 920, 380, 2.4, 0.24, 0, 'white', 'bandpass', 0.14);
      this._steelRing(960, 0.12, 0.12, 0, 0.12);
    } else if (Math.random() < 0.55) {
      this._noise(0.10, 780 + combo * 90, 340, 2.2, 0.16, 0, 'white', 'bandpass', 0.10);
    }
  }

  heroSkillWarcry(skillIdx = 0) {
    const dur = skillIdx === 3 ? 0.28 : 0.18;
    this._noise(dur, 1050, 320, 2.0, 0.26, 0.01, 'white', 'bandpass', 0.24);
    this._steelRing(1120, 0.18, 0.16, 0.0, 0.20);
  }

  shamanChime() {
    if (this.muted || this.shamanMuted) return;
    this._noise(0.24, 2100, 3400, 2.2, 0.07, 0.0, 'white', 'bandpass', 0.40);
  }

  uiClick() {
    this._noise(0.032, 2400, 820, 2.0, 0.12, 0, 'white', 'bandpass', 0.05);
    this._steelRing(1650, 0.045, 0.08, 0, 0.04);
  }

  // Authentic Metal Gold Coin Clink (Inharmonic brass clink — ZERO arcade ding!)
  coin() {
    this._steelRing(2950, 0.14, 0.20, 0.0, 0.18);
    this._steelRing(3480, 0.16, 0.16, 0.05, 0.18);
  }

  // Deep Resonant War-Bell & Flame Surge on Level Up (Dark Souls style — ZERO arcade jingle!)
  levelUp() {
    this._subImpact(110, 32, 0.65, 0.68, 0.0, 0.65);
    this._fireRoar(0.85, 0.46, 0.02, 0.55);
    this._steelRing(440, 1.35, 0.52, 0.02, 0.75);
    this._steelRing(660, 1.15, 0.32, 0.12, 0.70);
  }

  // Massive Obsidian Meteor Shatter
  metinBreak() {
    this._subImpact(125, 24, 0.72, 0.88, 0.0, 0.65);
    this._noise(0.75, 1600, 140, 0.55, 0.68, 0.0, 'brown', 'lowpass', 0.55);
    this._noise(0.55, 4400, 800, 1.0, 0.58, 0.02, 'crackle', 'highpass', 0.50);
    this._steelRing(980, 0.52, 0.44, 0.0, 0.50);
  }

  // Heavy Blacksmith Hammer on Steel Anvil
  anvilSuccess() {
    this._steelRing(1160, 0.75, 0.54, 0.0, 0.55);
    this._noise(0.14, 3800, 1200, 2.0, 0.34, 0.0, 'white', 'bandpass', 0.30);
    this._steelRing(1540, 0.68, 0.38, 0.18, 0.55);
  }

  anvilFail() {
    this._noise(0.45, 760, 150, 0.8, 0.42, 0, 'brown', 'lowpass', 0.35);
    this._steelRing(380, 0.45, 0.34, 0.03, 0.40);
  }

  telegraphBoom() {
    this._subImpact(118, 24, 0.58, 0.84, 0.0, 0.60);
    this._noise(0.55, 420, 85, 0.6, 0.62, 0.0, 'brown', 'lowpass', 0.55);
  }

  // DEEP MEDIEVAL BATTLE WARHORN (Low Brass + Breath Turbulence + Valley Reverb!)
  warHorn() {
    if (this.muted) return;
    this.init();
    const t = this.ctx.currentTime;
    const freqs = [98, 147, 196];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 0.94, t);
      osc.frequency.linearRampToValueAtTime(f, t + 0.28);
      osc.frequency.setValueAtTime(f, t + 1.45);
      osc.frequency.linearRampToValueAtTime(f * 0.91, t + 2.15);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(340, t);
      filt.frequency.linearRampToValueAtTime(640, t + 0.35);
      filt.frequency.linearRampToValueAtTime(280, t + 2.15);
      const amp = idx === 0 ? 0.36 : idx === 1 ? 0.20 : 0.10;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.24);
      g.gain.setValueAtTime(amp * 0.92, t + 1.45);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.25);
      osc.connect(filt);
      filt.connect(g);
      this._route(g, 0.75);
      osc.start(t);
      osc.stop(t + 2.3);
    });
    this._noise(1.85, 520, 260, 1.4, 0.22, 0.08, 'brown', 'bandpass', 0.70);
  }

  // Battlefield Steel-on-Steel Sword Clash & Shield Impact (distance-scaled)
  armyClash(gainScale = 0.7) {
    if (this.muted || gainScale <= 0.05) return;
    const s = Math.min(1.0, gainScale);
    const pitch = 1180 + Math.random() * 720;
    this._steelRing(pitch, 0.30, 0.42 * s, 0.0, 0.45);
    this._noise(0.14, 3400, 820, 1.8, 0.30 * s, 0.0, 'white', 'bandpass', 0.32);
    this._subImpact(135, 42, 0.14, 0.28 * s, 0.0, 0.22);
  }

  // Heavy Battlefield Charge Shout / Shield Bash
  armyWarcry(gainScale = 0.7) {
    if (this.muted || gainScale <= 0.05) return;
    const s = Math.min(1.0, gainScale);
    this._noise(0.24, 920 + Math.random() * 240, 260, 1.8, 0.28 * s, 0.0, 'white', 'bandpass', 0.40);
    this._subImpact(120, 46, 0.16, 0.24 * s, 0.0, 0.25);
  }
}

export const sfx = new SoundEngine();
