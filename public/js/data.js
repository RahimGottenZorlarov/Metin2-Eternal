// ============================================================================
// METIN2 ETERNAL — Classes, 8 Unique 3D Weapons, 5 Armor Tiers, 9 Quests,
// 7 Progression Biomes (Lv.1-42) across the 1000x1000 Open World!
// ============================================================================

export const EMPIRES = {
  shinsoo: { id: 'shinsoo', name: 'Shinsoo (Kırmızı)', color: '#ff4b5c', hex: 0xff4b5c },
  chunjo:  { id: 'chunjo',  name: 'Chunjo (Sarı)',     color: '#ffd166', hex: 0xffd166 },
  jinno:   { id: 'jinno',   name: 'Jinno (Mavi)',      color: '#4ea8ff', hex: 0x4ea8ff },
};

// Two Far-Apart Empire Capital Bases (~530m apart -> ~62s on foot, ~42s gallop!) + Central Battlefield!
export const BASES = {
  shinsoo: {
    id: 'shinsoo', name: 'Ejderha Köyü (Shinsoo Üssü)',
    x: 0, z: 0, spawnX: 0, spawnZ: 9,
    tavern: { cx: 18.5, cz: 6.0, openDir: -1 },
  },
  jinno: {
    id: 'jinno', name: 'Mavi Kale Köyü (Jinno Üssü)',
    x: 375, z: -375, spawnX: 375, spawnZ: -366,
    tavern: { cx: 356.5, cz: -369.0, openDir: 1 },
  },
};
export const BATTLEFIELD = { x: 188, z: -188, radius: 34 };

export function getEmpireFaction(empId) {
  return empId === 'jinno' ? 'jinno' : 'shinsoo';
}

export const MERCENARY_TYPES = {
  footman:    { id: 'footman',    name: 'Piyade Muhafız',  cost: 400,  hp: 1650, atk: 115, def: 36, speed: 7.4, range: 3.1,  desc: 'Dengeli kılıçlı piyade muhafız.' },
  knight:     { id: 'knight',     name: 'Ağır Şövalye',    cost: 950,  hp: 3400, atk: 175, def: 72, speed: 6.6, range: 3.4,  desc: 'Yüksek zırh ve cana sahip öncü şövalye.' },
  berserker:  { id: 'berserker',  name: 'Vahşi Baltacı',   cost: 1300, hp: 2400, atk: 275, def: 44, speed: 8.0, range: 3.5,  desc: 'Savaş baltasıyla yüksek hasar vuran elit savaşçı.' },
  battlemage: { id: 'battlemage', name: 'Savaş Büyücüsü',  cost: 1500, hp: 1850, atk: 245, def: 30, speed: 7.1, range: 11.5, desc: 'Uzaktan büyü küreleri atan elit büyücü.' },
};

export const CLASSES = {
  warrior: {
    id: 'warrior',
    name: 'Savaşçı',
    subtitle: 'Canavar Avcısı • Bedensel',
    desc: 'Witcher tarzı karanlık zırhlı kılıç ustası. Hava Kılıcı, Kılıç Çevirme, Hamle ve Ejderha Darbesi.',
    color: '#ff595e',
    hex: 0xff595e,
    accentHex: 0xffb703,
    baseStats: { vit: 12, int: 4, str: 14, dex: 7 },
    baseRange: 3.8,
    atkSpeed: 1.0,
    starterWeapon: 'sword_0',
    skills: [
      {
        key: '1', id: 'sword_spin', name: 'Kılıç Çevirme', icon: '🌪️',
        desc: '360° ateşli kılıç fırtınasıyla etrafındaki tüm düşmanları biçer ve geri iter.',
        cd: 5.0, mp: 20, mult: 2.35, range: 5.4, radius: 5.4, stagger: 28, kb: 1.8, type: 'aoe_self', color: 0xff5a1f
      },
      {
        key: '2', id: 'aura_sword', name: 'Hava Kılıcı', icon: '🔥',
        desc: '60 sn boyunca kılıcını mavi ejderha aleviyle tutuşturur (+%30 Saldırı Gücü, +%25 Hız).',
        cd: 62.0, mp: 35, duration: 60, type: 'buff', buffId: 'aura_sword', color: 0x38d9ff
      },
      {
        key: '3', id: 'dash_strike', name: 'Hamle', icon: '⚡',
        desc: 'Yıldırım hızıyla hedefe atılıp ağır darbe vurur ve düşmanları sersemletir.',
        cd: 7.5, mp: 26, mult: 2.6, range: 9.0, radius: 4.0, stagger: 42, kb: 2.2, type: 'dash_aoe', color: 0xffb703
      },
      {
        key: '4', id: 'dragon_slam', name: 'Ejderha Darbesi', icon: '☄️',
        desc: 'ULTİMATE: Havaya sıçrayıp yeri volkanik patlamayla yarar, devasa hasar ve sersemletme verir.',
        cd: 16.0, mp: 50, mult: 4.2, range: 9.5, radius: 7.4, stagger: 75, kb: 3.4, type: 'leap_slam', color: 0xff2a00
      }
    ]
  },
  ninja: {
    id: 'ninja',
    name: 'Ninja',
    subtitle: 'Bıçakçı Suikastçı',
    desc: 'Yüksek kritik şansı, ışık hızında hançer komboları ve ölümcül zehir bulutları.',
    color: '#00f5d4',
    hex: 0x00f5d4,
    accentHex: 0x80ffdb,
    baseStats: { vit: 9, int: 5, str: 8, dex: 15 },
    baseRange: 3.4,
    atkSpeed: 1.24,
    starterWeapon: 'dagger_0',
    skills: [
      {
        key: '1', id: 'ambush', name: 'Suikast', icon: '🗡️',
        desc: 'Hedefe gölge adımı atarak yüksek kritik şanslı ölümcül darbe indirir.',
        cd: 5.5, mp: 22, mult: 2.8, range: 7.5, radius: 3.4, stagger: 25, kb: 0.6, type: 'dash_aoe', color: 0x00f5d4
      },
      {
        key: '2', id: 'rolling_dagger', name: 'Bıçak Çevirme', icon: '🌪️',
        desc: 'Öne doğru dönerek çoklu hançer fırtınasıyla yolundaki düşmanları biçer.',
        cd: 7.5, mp: 26, mult: 2.5, range: 8.0, radius: 4.2, stagger: 30, kb: 1.5, type: 'aoe_self', color: 0x48bfe3
      },
      {
        key: '3', id: 'poison_cloud', name: 'Zehirli Bulut', icon: '☠️',
        desc: 'İmleç noktasına zümrüt zehir bulutu patlatır, geniş alanda ağır hasar verir.',
        cd: 9.0, mp: 32, mult: 2.4, range: 11.0, radius: 5.5, stagger: 26, kb: 0.4, type: 'target_aoe', color: 0x38b000
      },
      {
        key: '4', id: 'shadow_storm', name: 'Gölge Fırtınası', icon: '🌑',
        desc: 'ULTİMATE: Etrafındaki tüm düşmanları sayısız hayalet kesiğiyle paramparça eder.',
        cd: 16.0, mp: 50, mult: 4.3, range: 6.0, radius: 7.5, stagger: 65, kb: 1.2, type: 'aoe_self', color: 0x00f5d4
      }
    ]
  },
  sura: {
    id: 'sura',
    name: 'Sura',
    subtitle: 'Büyülü Silah & Kara Büyü',
    desc: 'Şeytani kolun lanetli gücü ve rün kılıcı. Can çalma, karanlık küreler ve ateş hayaleti.',
    color: '#9d4edd',
    hex: 0x9d4edd,
    accentHex: 0xe0aaff,
    baseStats: { vit: 9, int: 15, str: 10, dex: 7 },
    baseRange: 3.6,
    atkSpeed: 1.08,
    starterWeapon: 'sura_blade_0',
    skills: [
      {
        key: '1', id: 'finger_strike', name: 'Parmak Darbesi', icon: '🔮',
        desc: 'Önüne doğru karanlık enerji şok dalgası fırlatır, zırh deler.',
        cd: 5.5, mp: 24, mult: 2.45, range: 9.0, radius: 4.5, stagger: 32, kb: 1.8, type: 'target_aoe', color: 0xc77dff
      },
      {
        key: '2', id: 'enchanted_blade', name: 'Büyülü Keskinlik', icon: '🟣',
        desc: '20 sn boyunca +35% Saldırı Gücü ve vuruşlardan %14 Can Çalma kazanır.',
        cd: 22.0, mp: 35, duration: 20, type: 'buff', buffId: 'enchanted_blade', color: 0x9d4edd
      },
      {
        key: '3', id: 'flame_spirit', name: 'Ateş Hayaleti', icon: '👻',
        desc: '18 sn etrafında dönen ve yakındaki düşmanlara otomatik kara alev atan ruh çağırır.',
        cd: 20.0, mp: 40, duration: 18, type: 'buff', buffId: 'flame_spirit', color: 0xff4d6d
      },
      {
        key: '4', id: 'dark_orb', name: 'Karanlık Küre', icon: '🕳️',
        desc: 'ULTİMATE: Devasa kara delik küresi fırlatıp patlatır, muazzam büyü hasarı verir.',
        cd: 17.0, mp: 55, mult: 4.4, range: 13.0, radius: 7.2, stagger: 70, kb: 2.2, type: 'target_aoe', color: 0x7209b7
      }
    ]
  },
  shaman: {
    id: 'shaman',
    name: 'Şaman',
    subtitle: 'Ejderha Gücü Rahibi',
    desc: 'Menzilli enerji saldırıları, Ejderha Kükremesi, kritik kutsama ve şifa gücü.',
    color: '#ffd166',
    hex: 0xffd166,
    accentHex: 0xfff3b0,
    baseStats: { vit: 9, int: 16, str: 5, dex: 10 },
    baseRange: 10.5,
    atkSpeed: 1.05,
    starterWeapon: 'fan_0',
    skills: [
      {
        key: '1', id: 'dragon_roar', name: 'Ejderha Kükremesi', icon: '🐉',
        desc: 'Yerden altın-kızıl ejderha çemberi patlatarak etraftaki düşmanları kavurur.',
        cd: 6.0, mp: 26, mult: 2.5, radius: 6.2, stagger: 35, kb: 2.0, type: 'aoe_self', color: 0xff9e00
      },
      {
        key: '2', id: 'dragon_aid', name: 'Ejderha Yardımı', icon: '✨',
        desc: 'Süreli %35 HP yeniler ve 20 sn boyunca +30% Kritik Şansı verir.',
        cd: 18.0, mp: 35, duration: 20, type: 'buff', buffId: 'dragon_aid', color: 0xffd166
      },
      {
        key: '3', id: 'flying_talisman', name: 'Uçan Tılsım', icon: '📜',
        desc: 'İmleç bölgesine kutsal ejderha tılsımları yağdırır.',
        cd: 7.0, mp: 28, mult: 2.6, range: 14.0, radius: 4.8, stagger: 30, kb: 1.0, type: 'target_aoe', color: 0xffaa00
      },
      {
        key: '4', id: 'sky_dragon', name: 'Gök Ejderhası', icon: '⚡',
        desc: 'ULTİMATE: Gökten ikiz yıldırım-alev ejderha sütunları indirir!',
        cd: 17.0, mp: 55, mult: 4.3, range: 14.0, radius: 7.5, stagger: 75, kb: 2.5, type: 'target_aoe', color: 0xffd166
      }
    ]
  }
};

export const RARITY_COLORS = {
  common:    { name: 'Sıradan',   color: '#d9dde6' },
  rare:      { name: 'Nadir',     color: '#4ea8ff' },
  epic:      { name: 'Epik',      color: '#c77dff' },
  legendary: { name: 'Efsanevi',  color: '#ffb703' },
};

// 5th Skill for EVERY class: High-Speed Sprint Charge + 5s STUN!
for (const _c of Object.values(CLASSES)) {
  _c.skills.push({
    key: '5', id: 'blitz_stun', name: 'Yıldırım Hücumu', icon: '⚡',
    desc: 'Çok yüksek hızla rakibe koşup çarpar ve 3 saniye SERSEMLETİR (Stun)!',
    cd: 12.0, mp: 30, mult: 2.2, range: 18.0, radius: 4.0, stagger: 120, kb: 1.0,
    type: 'charge_stun', stunSec: 3.0, color: 0xfacc15
  });
}

export const ITEMS = {
  // 8 UNIQUE 3D WEAPON DESIGNS (Each weapon renders its own distinct PBR 3D mesh in your hand!)
  sword_0:      { id: 'sword_0',      modelKey: 'wep_longsword', name: 'Witcher Çelik Kılıcı',    slot: 'weapon', cls: 'warrior', atk: 24,  rarity: 'common',    icon: '⚔️', price: 450,   desc: 'Dövme çelikten klasik uzun avcı kılıcı.' },
  silver_sword: { id: 'silver_sword', modelKey: 'wep_rapier',    name: 'Gümüş Canavar Kılıcı',    slot: 'weapon', cls: 'any',     atk: 38,  rarity: 'rare',      icon: '🗡️', price: 1650,  desc: 'Canavarlara karşı işlenmiş saf gümüş ince kılıç.' },
  dagger_0:     { id: 'dagger_0',     modelKey: 'wep_dagger',    name: 'Elf Hançeri',             slot: 'weapon', cls: 'ninja',   atk: 24,  rarity: 'common',    icon: '🗡️', price: 450,   desc: 'Altın kabzalı keskin ve hızlı suikast hançeri.' },
  sura_blade_0: { id: 'sura_blade_0', modelKey: 'wep_rapier',    name: 'Hortlak Dişi Kılıcı',     slot: 'weapon', cls: 'sura',    atk: 26,  rarity: 'common',    icon: '🔮', price: 480,   desc: 'Kara büyü rünleriyle dövülmüş ince kılıç.' },
  fan_0:        { id: 'fan_0',        modelKey: 'wep_staff',     name: 'Kristal Ejderha Asası',   slot: 'weapon', cls: 'shaman',  atk: 25,  rarity: 'common',    icon: '🪄', price: 460,   desc: 'Ejderha şifası ve yıldırım odaklayan kristal asa.' },
  moon_sword:   { id: 'moon_sword',   modelKey: 'wep_claymore',  name: 'Dolunay Kılıcı',          slot: 'weapon', cls: 'any',     atk: 56,  rarity: 'epic',      icon: '🌙', price: 3200,  desc: 'Metin2 efsanesi! Geniş çift elli gümüş-çelik ağır kılıç.' },
  kdp_sword:    { id: 'kdp_sword',    modelKey: 'wep_kdp',       name: 'Kırmızı Demir Pala',      slot: 'weapon', cls: 'warrior', atk: 62,  rarity: 'epic',      icon: '🩸', price: 3800,  desc: 'KDP! Mistiklerin ve savaşçıların efsanevi ağır palası.' },
  kanli_kilic:  { id: 'kanli_kilic',  modelKey: 'wep_kanli',     name: 'Kanlı Kılıç',             slot: 'weapon', cls: 'warrior', atk: 68,  rarity: 'rare',      icon: '⚔️', price: 4600,  desc: 'Kızıl çelikten dövülmüş keskin savaşçı kılıcı.' },
  su_perisi:    { id: 'su_perisi',    modelKey: 'wep_superisi',  name: 'Su Perisi Kılıcı',        slot: 'weapon', cls: 'warrior', atk: 76,  rarity: 'epic',      icon: '💧', price: 6200,  desc: 'Hızlı ve parlak mavimsi çelikten savaşçı kılıcı.' },
  poison_sword: { id: 'poison_sword', modelKey: 'wep_scimitar',  name: 'Zehir Kılıcı',            slot: 'weapon', cls: 'any',     atk: 82,  rarity: 'epic',      icon: '☠️', price: 6800,  desc: 'Kıvrık geniş ağızlı zehirli pala. Sohan Dağı fatihlerinin silahı!' },
  muharebe:     { id: 'muharebe',     modelKey: 'wep_muharebe',  name: 'Muharebe Kılıcı',         slot: 'weapon', cls: 'warrior', atk: 96,  rarity: 'epic',      icon: '🗡️', price: 11000, desc: 'Metin2 savaşçılarının vazgeçilmez 65 seviye efsane kılıcı!' },
  partizan:     { id: 'partizan',     modelKey: 'wep_partizan',  name: 'Partizan',                slot: 'weapon', cls: 'warrior', atk: 102, rarity: 'epic',      icon: '🪓', price: 12000, desc: 'Ağır çift elli mızrak-balta! Tek vuruşta zırh yarar.' },
  yari_insan:   { id: 'yari_insan',   modelKey: 'wep_kdp',       name: 'Yarı İnsan Kılıcı',       slot: 'weapon', cls: 'warrior', atk: 114, rarity: 'legendary', icon: '⚡', price: 16500, desc: 'PvP ve boss savaşlarının korkulan efsanevi kılıcı!' },
  dragon_blade: { id: 'dragon_blade', modelKey: 'wep_battleaxe', name: 'Ejderha Tanrısı Baltası', slot: 'weapon', cls: 'any',     atk: 118, rarity: 'legendary', icon: '🐉', price: 14500, desc: 'Rünlü antik savaş baltası! Şeytan Kulesi ve Alev Diyarı efsanesi.' },
  triton_sword: { id: 'triton_sword', modelKey: 'wep_superisi',  name: 'Triton (Sirius) Kılıcı',  slot: 'weapon', cls: 'warrior', atk: 136, reqLvl: 40,  rarity: 'legendary', icon: '🔱', price: 24000, desc: 'Muharebe Kılıcı\'nın kadim dönüşümü! Parlayan mavi çelik.' },
  runik_sword:  { id: 'runik_sword',  modelKey: 'wep_runik',     name: 'Rünik Kılıç',             slot: 'weapon', cls: 'warrior', atk: 162, reqLvl: 70,  rarity: 'legendary', icon: '🔥', price: 38000, desc: 'Lv.50 Ejderha fatihlerinin taşıdığı kadim rünlü kılıç!' },
  void_blade:       { id: 'void_blade',       modelKey: 'wep_runik',     name: 'Hiçlik Kılıcı',            slot: 'weapon', cls: 'any', atk: 215, reqLvl: 105, rarity: 'legendary', icon: '🌑', price: 68000,  desc: 'Lv.210+ Hiçlik İskeletlerinden düşen karanlık rün kılıcı!' },
  titan_greatsword: { id: 'titan_greatsword', modelKey: 'wep_titan_axe', name: 'Antik Titan Baltası',      slot: 'weapon', cls: 'any', atk: 275, reqLvl: 125, rarity: 'legendary', icon: '🪓', price: 115000, desc: 'Lv.250+ Antik Titan Golemlerinden düşen devasa savaş baltası!' },
  eternal_blade:    { id: 'eternal_blade',    modelKey: 'wep_eternal',   name: 'Sonsuzluk Ejderha Kılıcı', slot: 'weapon', cls: 'any', atk: 360, reqLvl: 148, rarity: 'legendary', icon: '🐉', price: 220000, desc: 'Lv.295+ Sonsuzluk Ejderhası\'nın nihai efsanevi kılıcı!' },

  // Armors & Accessories (Full Metin2 Warrior & Inner Item Tiers!)
  armor_0:        { id: 'armor_0',        name: 'Kurt Okulu Deri Zırhı',   slot: 'armor',    def: 18,  hp: 95,   rarity: 'common',    icon: '🛡️', price: 500,   desc: 'Çevik ve dayanıklı avcı deri zırhı.' },
  kaplan_plaka:   { id: 'kaplan_plaka',   name: 'Kaplan Plaka Zırh',       slot: 'armor',    def: 28,  hp: 160,  rarity: 'common',    icon: '🐯', price: 1100,  desc: 'Klasik Metin2 başlangıç savaşçı plaka zırhı.' },
  aslan_plaka:    { id: 'aslan_plaka',    name: 'Aslan Plaka Zırh',        slot: 'armor',    def: 36,  hp: 220,  rarity: 'rare',      icon: '🦁', price: 1800,  desc: 'Altın işlemeli dayanıklı savaşçı zırhı.' },
  armor_1:        { id: 'armor_1',        name: 'Ölümcül Plaka Zırh',      slot: 'armor',    def: 44,  hp: 280,  rarity: 'rare',      icon: '🥋', price: 2400,  desc: 'Sertleştirilmiş koyu çelik zırh.' },
  ejderha_plaka:  { id: 'ejderha_plaka',  name: 'Ejderha Plaka Zırh',      slot: 'armor',    def: 58,  hp: 410,  rarity: 'rare',      icon: '🐲', price: 4200,  desc: 'Ejderha pullarıyla güçlendirilmiş plaka zırh.' },
  altin_tas:      { id: 'altin_tas',      name: 'Altın Taş Zırh',          slot: 'armor',    def: 68,  hp: 510,  rarity: 'epic',      icon: '🟨', price: 6400,  desc: 'Altın alaşımlı ağır savaşçı zırhı.' },
  ejderha_tanrisi:{ id: 'ejderha_tanrisi',name: 'Ejderha Tanrısı Zırhı',   slot: 'armor',    def: 76,  hp: 580,  rarity: 'epic',      icon: '🔶', price: 7800,  desc: 'Ejderha Tanrısı\'nın kutsadığı efsanevi zırh.' },
  armor_2:        { id: 'armor_2',        name: 'Siyah Çelik Zırh',        slot: 'armor',    def: 82,  hp: 620,  rarity: 'epic',      icon: '🖤', price: 8500,  desc: 'Karanlık enerjiyle dövülmüş elit savaşçı zırhı.' },
  armor_3:        { id: 'armor_3',        name: 'Mavi Çelik Zırh',         slot: 'armor',    def: 128, hp: 1050, reqLvl: 40,  rarity: 'legendary', icon: '💠', price: 18500,  desc: 'Sohan Dağı buzul cevheriyle işlenmiş efsanevi zırh.' },
  armor_4:        { id: 'armor_4',        name: 'Kraliyet Hvang Zırhı',    slot: 'armor',    def: 185, hp: 1650, reqLvl: 70,  rarity: 'legendary', icon: '👑', price: 36000,  desc: 'Azrail fatihlerinin giydiği imparatorluk zırhı!' },
  void_armor:     { id: 'void_armor',     name: 'Hiçlik Şövalye Zırhı',    slot: 'armor',    def: 265, hp: 2600, reqLvl: 105, rarity: 'legendary', icon: '🖤', price: 72000,  desc: 'Lv.210+ Hiçlik ordularından düşen efsanevi zırh!' },
  titan_armor:    { id: 'titan_armor',    name: 'Antik Titan Plaka Zırhı', slot: 'armor',    def: 360, hp: 3800, reqLvl: 134, rarity: 'legendary', icon: '🗿', price: 135000, desc: 'Lv.260+ Titan Golemlerinden düşen yenilmez plaka zırh!' },
  eternal_armor:  { id: 'eternal_armor',  name: 'Sonsuzluk Ejderha Zırhı', slot: 'armor',    def: 490, hp: 5600, reqLvl: 148, rarity: 'legendary', icon: '🐉', price: 260000, desc: 'Lv.295+ Sonsuzluk Ejderhası pullarıyla dövülmüş nihai zırh!' },
  void_helm:      { id: 'void_helm',      name: 'Hiçlik Kaskı',            slot: 'helm',     def: 135, hp: 1100, crit: 10, reqLvl: 108, rarity: 'legendary', icon: '💀', price: 54000, desc: 'Lv.215+ Kadim İskeletlerden düşen karanlık miğfer!' },
  void_shield:    { id: 'void_shield',    name: 'Hiçlik Kalkanı',          slot: 'shield',   def: 165, hp: 1400, reqLvl: 110, rarity: 'legendary', icon: '🛡️', price: 62000, desc: 'Lv.220+ Hiçlik koruyucularından düşen kadim kalkan!' },
  titan_necklace: { id: 'titan_necklace', name: 'Titan Rün Kolyesi',       slot: 'necklace', atk: 54,  crit: 18, hp: 1150, reqLvl: 125, rarity: 'legendary', icon: '📿', price: 88000, desc: 'Lv.250+ Titanlardan düşen kadim rün kolyesi!' },
  titan_earring:  { id: 'titan_earring',  name: 'Titan Yakut Küpesi',      slot: 'earring',  atk: 62,  crit: 16, hp: 1250, reqLvl: 130, rarity: 'legendary', icon: '♦️', price: 92000, desc: 'Lv.255+ Titanlardan düşen efsanevi küpe!' },
  eternal_bracelet:{ id:'eternal_bracelet',name:'Sonsuzluk Ejder Bileziği',slot: 'bracelet', atk: 75,  crit: 22, hp: 2200, reqLvl: 145, rarity: 'legendary', icon: '🌀', price: 145000, desc: 'Lv.290+ Sonsuzluk Ejderhası ve Metinlerinden düşen bilezik!' },
  eternal_boots:  { id: 'eternal_boots',  name: 'Sonsuzluk Ejder Çizmesi', slot: 'boots',    def: 155, atk: 58,  hp: 2100, moveSpeed: 8, reqLvl: 145, rarity: 'legendary', icon: '🔥', price: 145000, desc: 'Lv.290+ Sonsuzluk Ejderhası\'ndan düşen nihai çizme!' },

  // Helmets (Kasklar)
  helm_0:           { id: 'helm_0',           name: 'Demir Kask',            slot: 'helm',     def: 14,  hp: 60,   rarity: 'common',    icon: '⛑️', price: 420,   desc: 'Sağlam dövme demir miğfer.' },
  hayalet_maske:    { id: 'hayalet_maske',    name: 'Hayalet Maske Başlık',  slot: 'helm',     def: 32,  hp: 180,  rarity: 'rare',      icon: '🎭', price: 2200,  desc: 'Korkusuz savaşçıların çelik maskeli başlığı.' },
  korku_maskesi:    { id: 'korku_maskesi',    name: 'Korku Maskesi',         slot: 'helm',     def: 54,  hp: 380,  crit: 5, rarity: 'epic',      icon: '👹', price: 6200,  desc: 'Düşmanlara korku salan efsanevi savaşçı miğferi.' },
  usta_savasci_kask:{ id: 'usta_savasci_kask',name: 'Usta Savaşçı Kaskı',    slot: 'helm',     def: 84,  hp: 650,  crit: 8, rarity: 'legendary', icon: '🪖', price: 14000, desc: 'Usta savaşçıların taşıdığı en üst düzey miğfer.' },

  // Shields (Kalkanlar)
  shield_0:       { id: 'shield_0',       name: 'Beşgen Kalkan',           slot: 'shield',   def: 26,  hp: 100,  rarity: 'rare',      icon: '🔰', price: 1100,  desc: 'Ağır darbelere dayanıklı kalkan.' },
  siyah_yuvarlak: { id: 'siyah_yuvarlak', name: 'Siyah Yuvarlak Kalkan',   slot: 'shield',   def: 42,  hp: 220,  rarity: 'rare',      icon: '⚫', price: 2800,  desc: 'Koyu çelikten dövülmüş dengeli kalkan.' },
  shield_1:       { id: 'shield_1',       name: 'Şahin Kalkanı',           slot: 'shield',   def: 58,  hp: 340,  rarity: 'epic',      icon: '🦅', price: 5400,  desc: 'Savaşçı ve boss darbelerini emen elit kalkan.' },
  kaplan_kalkan:  { id: 'kaplan_kalkan',  name: 'Kaplan Kalkanı',          slot: 'shield',   def: 62,  hp: 360,  rarity: 'epic',      icon: '🐯', price: 5800,  desc: 'Kaplan armalı yüksek savunmalı kalkan.' },
  aslan_agzi:     { id: 'aslan_agzi',     name: 'Aslan Ağzı Kalkan',       slot: 'shield',   def: 66,  hp: 390,  rarity: 'epic',      icon: '🦁', price: 6200,  desc: 'Sura ve büyü darbelerine dirençli kalkan.' },
  titan_kalkan:   { id: 'titan_kalkan',   name: 'Titan Kalkanı',           slot: 'shield',   def: 98,  hp: 780,  rarity: 'legendary', icon: '🛡️', price: 16500, desc: 'Beceri hasarına dirençli efsanevi Titan Kalkanı!' },

  // Necklaces (Kolyeler)
  altin_kolye:        { id: 'altin_kolye',        name: 'Altın Kolye',          slot: 'necklace', atk: 10, hp: 180,  rarity: 'rare',      icon: '🟡', price: 1400,  desc: 'Ok ve fiziksel direnç veren saf altın kolye.' },
  beyaz_altin_kolye:  { id: 'beyaz_altin_kolye',  name: 'Beyaz Altın Kolye',    slot: 'necklace', atk: 14, hp: 280,  rarity: 'rare',      icon: '⚪', price: 2100,  desc: 'Dengeli güç ve can veren zarif kolye.' },
  necklace_1:         { id: 'necklace_1',         name: 'Cennetin Gözü Kolye',  slot: 'necklace', atk: 16, crit: 9,  rarity: 'epic',      icon: '📿', price: 2800,  desc: 'Kritik vuruş şansını artıran kadim kolye.' },
  mor_yakut_kolye:    { id: 'mor_yakut_kolye',    name: 'Mor Yakut Kolye',      slot: 'necklace', atk: 20, crit: 11, hp: 340, rarity: 'epic',      icon: '🔮', price: 6500,  desc: 'HP yenileme ve saldırı gücü veren yakut kolye.' },
  ruh_kristali_kolye: { id: 'ruh_kristali_kolye', name: 'Ruh Kristali Kolye',   slot: 'necklace', atk: 28, crit: 14, hp: 520, rarity: 'legendary', icon: '💠', price: 14500, desc: 'Boss fatihlerinin taktığı efsanevi kristal kolye!' },

  // Earrings (Küpeler)
  gumus_kupe:         { id: 'gumus_kupe',         name: 'Gümüş Küpe',           slot: 'earring',  atk: 10, hp: 140,  rarity: 'common',    icon: '🪙', price: 900,   desc: 'Basit ama etkili gümüş savaşçı küpesi.' },
  beyaz_altin_kupe:   { id: 'beyaz_altin_kupe',   name: 'Beyaz Altın Küpe',     slot: 'earring',  atk: 15, hp: 220,  rarity: 'rare',      icon: '✨', price: 1900,  desc: 'Zeka ve dayanıklılık veren küpe.' },
  earring_1:          { id: 'earring_1',          name: 'Abanoz Küpe',          slot: 'earring',  atk: 18, hp: 260,  rarity: 'epic',      icon: '💎', price: 2800,  desc: 'Güç ve canlılık bahşeden efsanevi küpe.' },
  cennetin_gozu_kupe: { id: 'cennetin_gozu_kupe', name: 'Cennetin Gözü Küpe',   slot: 'earring',  atk: 22, crit: 10, hp: 240, rarity: 'epic',      icon: '🔹', price: 6400,  desc: 'Kritik vuruş ve saldırı veren kutsal küpe.' },
  yakut_kupe:         { id: 'yakut_kupe',         name: 'Yakut Küpe',           slot: 'earring',  atk: 32, crit: 12, hp: 460, rarity: 'legendary', icon: '♦️', price: 15000, desc: 'En üst seviye savaşçıların taktığı efsanevi yakut küpe!' },

  // Bracelets (Bilezikler — İç İtem!)
  gumus_bilezik:        { id: 'gumus_bilezik',        name: 'Gümüş Bilezik',        slot: 'bracelet', atk: 8,  hp: 240,  rarity: 'common',    icon: '⌚', price: 950,   desc: 'Klasik Metin2 can veren gümüş bilezik.' },
  beyaz_altin_bilezik:  { id: 'beyaz_altin_bilezik',  name: 'Beyaz Altın Bilezik',  slot: 'bracelet', atk: 12, hp: 480,  rarity: 'rare',      icon: '🤍', price: 2400,  desc: 'Yüksek Max HP sağlayan beyaz altın bilezik.' },
  cennetin_gozu_bilezik:{ id: 'cennetin_gozu_bilezik',name: 'Cennetin Gözü Bilezik',slot: 'bracelet', atk: 18, hp: 580,  crit: 12, rarity: 'epic',      icon: '💙', price: 6800,  desc: 'Kritik şansı ve yüksek HP veren efsanevi bilezik!' },
  ruh_kristali_bilezik: { id: 'ruh_kristali_bilezik', name: 'Ruh Kristali Bilezik', slot: 'bracelet', atk: 26, hp: 920,  crit: 15, rarity: 'legendary', icon: '🌀', price: 16000, desc: 'Beran-Setaou ve Azrail fatihlerinin bileziği!' },

  // Boots (Ayakkabılar — İç İtem! + her + seviyesinde +2% Hareket Hızı!)
  deri_cizme:       { id: 'deri_cizme',       name: 'Deri Çizme',        slot: 'boots',    def: 16, hp: 150, moveSpeed: 2,  rarity: 'common',    icon: '🥾', price: 850,   desc: 'Ok direnci ve hareket hızı sağlayan klasik deri çizme.' },
  anka_ayakkabi:    { id: 'anka_ayakkabi',    name: 'Anka Ayakkabı',     slot: 'boots',    def: 38, hp: 420, crit: 7, moveSpeed: 4, rarity: 'epic',      icon: '🔥', price: 5900,  desc: 'Yakın dövüş bloklama, kritik ve hareket hızı veren Anka Ayakkabı!' },
  kirin_ayakkabi:   { id: 'kirin_ayakkabi',   name: 'Kirin Ayakkabı',    slot: 'boots',    def: 64, hp: 780, crit: 10, moveSpeed: 5, rarity: 'legendary', icon: '⚡', price: 14500, desc: 'Anka Ayakkabı\'nın efsanevi dönüşümü! (+0: %5, her +: +%2 Hız)' },
  ates_kusu_cizme:  { id: 'ates_kusu_cizme',  name: 'Ateş Kuşu Çizmesi', slot: 'boots',    def: 72, hp: 850, atk: 24, moveSpeed: 6, rarity: 'legendary', icon: '🦅', price: 17500, desc: 'Yüksek savunma, saldırı ve hareket hızı veren efsanevi çizme!' },

  // Consumables
  red_pot_s:       { id: 'red_pot_s',       name: 'Kırmızı İksir (K)',  type: 'pot_hp', amount: 150, stackable: true, rarity: 'common',    icon: '🧪', price: 60,   desc: 'Süreli 150 HP yeniler.' },
  red_pot_m:       { id: 'red_pot_m',       name: 'Kırmızı İksir (O)',  type: 'pot_hp', amount: 360, stackable: true, rarity: 'rare',      icon: '❤️', price: 150,  desc: 'Süreli 360 HP yeniler.' },
  red_pot_l:       { id: 'red_pot_l',       name: 'Kırmızı İksir (B)',  type: 'pot_hp', amount: 820, stackable: true, rarity: 'epic',      icon: '🍷', price: 320,  desc: 'Süreli 820 HP yeniler.' },
  blue_pot_s:      { id: 'blue_pot_s',      name: 'Mavi İksir (K)',     type: 'pot_mp', amount: 110, stackable: true, rarity: 'common',    icon: '💧', price: 60,   desc: 'Süreli 110 SP yeniler.' },
  blue_pot_m:      { id: 'blue_pot_m',      name: 'Mavi İksir (O)',     type: 'pot_mp', amount: 260, stackable: true, rarity: 'rare',      icon: '🔷', price: 150,  desc: 'Süreli 260 SP yeniler.' },
  blue_pot_l:      { id: 'blue_pot_l',      name: 'Mavi İksir (B)',     type: 'pot_mp', amount: 560, stackable: true, rarity: 'epic',      icon: '💎', price: 320,  desc: 'Süreli 560 SP yeniler.' },
  bravery_cape:    { id: 'bravery_cape',    name: 'Cesaret Pelerini',   type: 'cape',   stackable: true, rarity: 'rare',      icon: '🧣', price: 250,  desc: 'Etraftaki tüm canavarları üstüne çeker! (R)' },
  blessing_scroll: { id: 'blessing_scroll', name: 'Kutsama Kağıdı',     type: 'scroll', stackable: true, rarity: 'epic',      icon: '📜', price: 1800,    desc: 'Demircide +basarken eşyanın yanıp yok olmasını önler (seviye 1 düşer).' },
  magic_metal:     { id: 'magic_metal',     name: 'Büyülü Metal',       type: 'scroll', stackable: true, rarity: 'legendary', icon: '💠', price: 10000000, desc: 'Demircide +basarken eşya yanmaz ve başarısız olsa bile +seviyesi DÜŞMEZ!' },
  enchant_scroll:  { id: 'enchant_scroll',  name: 'Efsun Nesnesi',      type: 'enchant',stackable: true, rarity: 'epic',      icon: '🌟', price: 1600, desc: 'Seçili ekipmanın efsunlarını yeniden karıştırır!' },

  // Upgrade & Quest Materials
  wolf_claw:   { id: 'wolf_claw',   name: 'Kurt Pençesi', type: 'mat', stackable: true, rarity: 'common',    icon: '🐾', price: 120,  desc: 'Demircide +4/+5 basımında kullanılır.' },
  bear_gall:   { id: 'bear_gall',   name: 'Ayı Safrası',  type: 'mat', stackable: true, rarity: 'rare',      icon: '🟢', price: 280,  desc: 'Demircide +6/+7 basımında kullanılır.' },
  orc_tooth:   { id: 'orc_tooth',   name: 'Ork Dişi',     type: 'mat', stackable: true, rarity: 'epic',      icon: '🦷', price: 550,  desc: 'Demircide +8/+9 basımında kullanılır.' },
  ice_crystal: { id: 'ice_crystal', name: 'Buz Kristali', type: 'mat', stackable: true, rarity: 'epic',      icon: '❄️', price: 950,  desc: 'Sohan Dağı canavarlarından düşen nadir kristal.' },
  soul_stone:  { id: 'soul_stone',  name: 'Ruh Taşı',     type: 'mat', stackable: true, rarity: 'legendary', icon: '🟣', price: 2400, desc: 'Şeytan Kulesi ve dünya bosslarından düşen kadim taş.' },
};

// 3x stats for all weapons and shields!
for (const _it of Object.values(ITEMS)) {
  if (_it.slot === 'weapon' || _it.slot === 'shield') {
    if (_it.atk) _it.atk = Math.round(_it.atk * 3);
    if (_it.def) _it.def = Math.round(_it.def * 3);
    if (_it.hp)  _it.hp  = Math.round(_it.hp * 3);
  }
}

export const SHOP_ITEMS = [
  'red_pot_s', 'red_pot_m', 'red_pot_l',
  'blue_pot_s', 'blue_pot_m', 'blue_pot_l',
  'bravery_cape', 'blessing_scroll', 'magic_metal', 'enchant_scroll'
];

export const UPGRADE_TABLE = [
  { cost: 200,   rate: 0.90, mat: null,        matQty: 0 },
  { cost: 400,   rate: 0.82, mat: null,        matQty: 0 },
  { cost: 700,   rate: 0.74, mat: null,        matQty: 0 },
  { cost: 1100,  rate: 0.66, mat: 'wolf_claw', matQty: 1 },
  { cost: 1800,  rate: 0.58, mat: 'wolf_claw', matQty: 2 },
  { cost: 2800,  rate: 0.50, mat: 'bear_gall', matQty: 1 },
  { cost: 4500,  rate: 0.42, mat: 'bear_gall', matQty: 2 },
  { cost: 7200,  rate: 0.34, mat: 'orc_tooth', matQty: 1 },
  { cost: 12000, rate: 0.26, mat: 'orc_tooth', matQty: 2 },
];

export const EFSUN_POOL = [
  { stat: 'crit',     label: 'Kritik Vuruş Şansı', min: 4,   max: 14,  suffix: '%' },
  { stat: 'hp',       label: 'Max HP',             min: 80,  max: 450, suffix: ''  },
  { stat: 'mobDmg',   label: 'Canavarlara Güçlü',  min: 6,   max: 20,  suffix: '%' },
  { stat: 'lifesteal',label: 'HP Absorbe',         min: 3,   max: 10,  suffix: '%' },
  { stat: 'def',      label: 'Savunma',            min: 5,   max: 24,  suffix: ''  },
];

export function rollBonuses(rarity, count = 5) {
  const picked = [];
  const pool = [...EFSUN_POOL];
  for (let i = 0; i < count && pool.length; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    const e = pool.splice(idx, 1)[0];
    const mult = rarity === 'legendary' ? 1.0 : rarity === 'epic' ? 0.88 : 0.72;
    const val = Math.round(e.min + Math.random() * (e.max - e.min) * mult);
    picked.push({ stat: e.stat, label: e.label, value: val, suffix: e.suffix });
  }
  return picked;
}

export function createItemInstance(itemId, plus = 0, qty = 1) {
  const base = ITEMS[itemId];
  if (!base) return null;
  return {
    uid: 'it_' + Math.random().toString(36).slice(2, 10),
    id: itemId,
    qty: base.stackable ? qty : 1,
    plus: base.slot ? plus : 0,
    bonuses: [],
  };
}

export function getItemEffectiveStats(inst) {
  const base = ITEMS[inst.id];
  if (!base) return {};
  const mult = 1 + (inst.plus || 0) * 0.19 + (inst.plus >= 7 ? (inst.plus - 6) * 0.14 : 0);
  const out = {
    atk: base.atk ? Math.round(base.atk * mult) : 0,
    def: base.def ? Math.round(base.def * mult) : 0,
    hp:  base.hp  ? Math.round(base.hp * mult)  : 0,
    crit: base.crit || 0,
    moveSpeed: base.moveSpeed ? base.moveSpeed + (inst.plus || 0) * 2 : 0,
    mobDmg: 0,
    lifesteal: 0,
  };
  for (const b of (inst.bonuses || [])) {
    if (b.stat === 'atk') continue;
    out[b.stat] = (out[b.stat] || 0) + b.value;
  }
  return out;
}

export const NPCS = [
  // Shinsoo Base (0, 0)
  { id: 'blacksmith', name: 'Demirci',                 kind: 'blacksmith', role: 'Eşya Geliştirme (+0 ~ +9)', x: -12,  z: -9,   rot: 0.7,  color: 0xff6b35, icon: '🔨' },
  { id: 'merchant',   name: 'Satıcı',                  kind: 'merchant',   role: 'İksir & Silah Dükkanı',     x: 12,   z: -8,   rot: -0.7, color: 0x38d9a9, icon: '🛒' },
  { id: 'biologist',  name: 'Biyolog Chaegirab',       kind: 'biologist',  role: 'Görevler & Araştırma',      x: -10,  z: 12,   rot: 2.4,  color: 0xffd166, icon: '📜' },
  { id: 'old_lady',   name: 'Yaşlı Kadın',             kind: 'old_lady',   role: 'Şans Kutsaması & Şifa',     x: -8.5, z: 7.2,  rot: 1.9,  color: 0xc77dff, icon: '🔮' },
  { id: 'commander',  name: 'Paralı Asker Komutanı',   kind: 'commander',  role: 'Ordu Kur & Savaş Başlat',   x: 6.4,  z: 10.6, rot: -1.1, color: 0xff4b5c, icon: '⚔️' },

  // Jinno Base (375, -375) — EXACT 1-to-1 Clone of Shinsoo Capital Village!
  { id: 'blacksmith_j', name: 'Mavi Demirci',          kind: 'blacksmith', role: 'Eşya Geliştirme (+0 ~ +9)', x: 363,   z: -384,   rot: 0.7,  color: 0xff6b35, icon: '🔨' },
  { id: 'merchant_j',   name: 'Mavi Satıcı',           kind: 'merchant',   role: 'İksir & Silah Dükkanı',     x: 387,   z: -383,   rot: -0.7, color: 0x38d9a9, icon: '🛒' },
  { id: 'biologist_j',  name: 'Mavi Biyolog',          kind: 'biologist',  role: 'Görevler & Araştırma',      x: 365,   z: -363,   rot: 2.4,  color: 0xffd166, icon: '📜' },
  { id: 'old_lady_j',   name: 'Mavi Yaşlı Kadın',      kind: 'old_lady',   role: 'Şans Kutsaması & Şifa',     x: 366.5, z: -367.8, rot: 1.9,  color: 0xc77dff, icon: '🔮' },
  { id: 'commander_j',  name: 'Mavi Ordu Komutanı',    kind: 'commander',  role: 'Ordu Kur & Savaş Başlat',   x: 381.4, z: -364.4, rot: -1.1, color: 0x4ea8ff, icon: '⚔️' },
];

export const QUESTS = [
  { id: 'q1_dogs',      title: 'Köyün Huzuru',             giver: 'Biyolog Chaegirab', desc: 'Yeşil Çayır\'da 5 Yabani Köpek avla.',                   targetType: 'dog',          need: 5, reward: { yang: 900,   exp: 260,   item: 'red_pot_m',       itemQty: 5 } },
  { id: 'q2_metin',     title: 'İlk Metin Taşı',           giver: 'Biyolog Chaegirab', desc: 'Doğu çayırlarına düşen 1 Üzüntü Metini parçala!',       targetType: 'metin_sorrow', need: 1, reward: { yang: 2200,  exp: 650,   item: 'silver_sword',    itemPlus: 2 } },
  { id: 'q3_bears',     title: 'Kızıl Orman Avı',          giver: 'Biyolog Chaegirab', desc: 'Batıdaki Kızıl Orman\'da 5 Siyah Ayı yen.',             targetType: 'bear',         need: 5, reward: { yang: 3800,  exp: 1300,  item: 'moon_sword',      itemPlus: 2 } },
  { id: 'q4_lykos',     title: 'Sürünün Lideri: Lykos',    giver: 'Biyolog Chaegirab', desc: 'Kızıl Orman\'ın korkulu lideri Lykos\'u yen!',          targetType: 'lykos',        need: 1, reward: { yang: 7000,  exp: 2600,  item: 'armor_1',         itemPlus: 3 } },
  { id: 'q5_orc_chief', title: 'Seungryong Fatihi',        giver: 'Biyolog Chaegirab', desc: 'Kuzey Ork Vadisi\'ndeki Ork Reisi\'ni yok et!',         targetType: 'orc_chief',    need: 1, reward: { yang: 16000, exp: 5800,  item: 'armor_2',         itemPlus: 3 } },
  { id: 'q6_flame',     title: 'Alev Diyarı Sınavı',       giver: 'Biyolog Chaegirab', desc: 'Güney Alev Diyarı\'nda Alev Kralı\'nı devir!',          targetType: 'flame_king',   need: 1, reward: { yang: 28000, exp: 11000, item: 'poison_sword',    itemPlus: 4 } },
  { id: 'q7_sohan',     title: 'Sohan Dağı Buz Avı',       giver: 'Biyolog Chaegirab', desc: 'Kuzeybatı Sohan Dağı\'nda 6 Buz Ayısı yen.',            targetType: 'polar_bear',   need: 6, reward: { yang: 34000, exp: 14500, item: 'armor_3',         itemPlus: 3 } },
  { id: 'q8_ninetails', title: 'Dokuz Kuyruk Efsanesi',    giver: 'Biyolog Chaegirab', desc: 'Sohan Dağı zirvesindeki Dokuz Kuyruk\'u yen!',          targetType: 'frost_fox',    need: 1, reward: { yang: 52000, exp: 24000, item: 'dragon_blade',    itemPlus: 5 } },
  { id: 'q9_azrail',    title: 'Şeytan Kulesi: Azrail',    giver: 'Biyolog Chaegirab', desc: 'Güneydoğu Şeytan Kulesi\'nde Ölüm Meleği Azrail\'i yen!',targetType: 'azrail',       need: 1, reward: { yang: 95000, exp: 48000, item: 'armor_4',         itemPlus: 6 } },
];

export const ZONES = [
  { name: 'Ejderha Köyü (Shinsoo Üssü • Güvenli)',  check: (x, z) => Math.hypot(x, z) < 29,                  color: '#ff6b6b' },
  { name: 'Mavi Kale Köyü (Jinno Üssü • Güvenli)',  check: (x, z) => Math.hypot(x - 375, z + 375) < 29,      color: '#4ea8ff' },
  { name: 'Kanlı Savaş Meydanı (Ordu Arenası)',     check: (x, z) => Math.hypot(x - 188, z + 188) < 42,      color: '#ff9f1c' },
  { name: 'Şeytan Kulesi (Lv.35-42 • Azrail)',      check: (x, z) => x > 140 && z > 140,                     color: '#e0aaff' },
  { name: 'Sohan Dağı (Lv.28-34 • Buzul Zirvesi)',  check: (x, z) => x < -145 && z < -115,                   color: '#7dd3fc' },
  { name: 'Alev Diyarı (Lv.21-27 • World Boss)',    check: (x, z) => z > 110,                                color: '#ff595e' },
  { name: 'Ork Vadisi (Lv.14-20 • Boss)',           check: (x, z) => z < -72,                                color: '#c77dff' },
  { name: 'Kızıl Orman (Lv.7-13)',                  check: (x, z) => x < -30,                                color: '#ff924c' },
  { name: 'Yeşil Çayır (Lv.1-6)',                   check: () => true,                                       color: '#8ac926' },
];

export function getZoneInfo(x, z) {
  for (const zn of ZONES) {
    if (zn.check(x, z)) return zn;
  }
  return ZONES[ZONES.length - 1];
}

// Smooth, dramatic terrain across the EPIC 1160x1160 Open World (flat Shinsoo Base, Jinno Base & Battlefield!)
export function getTerrainHeight(x, z) {
  const dShinsoo = Math.hypot(x, z);
  const dJinno   = Math.hypot(x - 375, z + 375);
  const dArena   = Math.hypot(x - 188, z + 188);
  if (dShinsoo < 29 || dJinno < 29 || dArena < 34) return 0;
  const b1 = Math.min(1, (dShinsoo - 29) / 22);
  const b2 = Math.min(1, (dJinno - 29) / 22);
  const b3 = Math.min(1, (dArena - 34) / 20);
  const blend = b1 * b2 * b3;
  const hills =
    Math.sin(x * 0.019) * Math.cos(z * 0.017) * 4.2 +
    Math.sin(x * 0.048 + z * 0.042) * 1.35 +
    Math.cos(x * 0.010 - z * 0.013) * 2.6;
  const snowLift = (x < -140 && z < -110) ? Math.min(8.5, Math.hypot(x + 140, z + 110) * 0.045) : 0;
  const edge = Math.max(Math.abs(x), Math.abs(z));
  const borderRise = Math.max(0, (edge - 485) * 0.45);
  return hills * blend + snowLift + borderRise;
}

export function expForNextLevel(level) {
  return Math.round(120 * Math.pow(1.30, Math.max(0, level - 1)));
}
