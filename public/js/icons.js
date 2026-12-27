// ============================================================================
// Hand-Painted AAA Metin2 x Lost Ark Skill, Potion, Mount & Action Icons!
// ============================================================================

const IMG = (name) => `<img class="ico-img" src="/icons/${name}.png" alt="" draggable="false" />`;

export const SVG_ICONS = {
  // === SAVAŞÇI (WARRIOR) — Hand-Painted AAA Skill Art ===
  sword_spin:  IMG('sword_spin'),
  aura_sword:  IMG('aura_sword'),
  dash_strike: IMG('dash_strike'),
  dragon_slam: IMG('dragon_slam'),

  // === NİNJA / SURA / ŞAMAN (Fallback Painted/Styled) ===
  ambush: `<svg viewBox="0 0 40 40" fill="none">
    <rect width="40" height="40" rx="5" fill="#071f22"/>
    <circle cx="20" cy="20" r="14" fill="#00f5d4" opacity=".18"/>
    <path d="M9 31L30 10M21 9l10 1-1 10" stroke="#80ffdb" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M12 16l12 12" stroke="#2ec4b6" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`,
  rolling_dagger: `<svg viewBox="0 0 40 40" fill="none">
    <rect width="40" height="40" rx="5" fill="#081a24"/>
    <path d="M9 20a11 11 0 0 1 20-6.5" stroke="#48bfe3" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M31 20a11 11 0 0 1-20 6.5" stroke="#80ffdb" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M14 26L26 14M14 14l12 12" stroke="#e0fbfc" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`,
  poison_cloud: `<svg viewBox="0 0 40 40" fill="none">
    <rect width="40" height="40" rx="5" fill="#091f0a"/>
    <circle cx="15" cy="23" r="8" fill="#2b9348" opacity=".75"/>
    <circle cx="25" cy="22" r="7" fill="#55a630" opacity=".75"/>
    <circle cx="20" cy="15" r="7.5" fill="#80b918" opacity=".88"/>
    <circle cx="17" cy="15" r="2" fill="#081c08"/><circle cx="23" cy="15" r="2" fill="#081c08"/>
    <path d="M17 21h6" stroke="#081c08" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  shadow_storm: `<svg viewBox="0 0 40 40" fill="none">
    <rect width="40" height="40" rx="5" fill="#071821"/>
    <path d="M6 12l28 16M6 28L34 12M20 5v30" stroke="#64dfdf" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="20" cy="20" r="6.5" fill="#0b132b" stroke="#80ffdb" stroke-width="2.4"/>
  </svg>`,
  finger_strike: `<svg viewBox="0 0 40 40" fill="none">
    <rect width="40" height="40" rx="5" fill="#1a0929"/>
    <path d="M7 32L31 8" stroke="#e0aaff" stroke-width="4" stroke-linecap="round"/>
    <path d="M16 9l15-1-1 15" stroke="#9d4edd" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="27" cy="12" r="3.5" fill="#ffffff"/>
  </svg>`,
  enchanted_blade: `<svg viewBox="0 0 40 40" fill="none">
    <rect width="40" height="40" rx="5" fill="#1c082e"/>
    <path d="M20 4c6 6 10 11 8 19-1 5-4 7-8 8-4-1-7-3-8-8-2-8 2-13 8-19z" fill="#9d4edd" opacity=".6"/>
    <path d="M20 7l3 15-3 4-3-4 3-15z" fill="#f3d9ff" stroke="#c77dff" stroke-width="1.2"/>
    <path d="M13 26h14M20 26v9" stroke="#e5b85b" stroke-width="2.8" stroke-linecap="round"/>
  </svg>`,
  flame_spirit: `<svg viewBox="0 0 40 40" fill="none">
    <rect width="40" height="40" rx="5" fill="#210818"/>
    <circle cx="20" cy="20" r="13" stroke="#c77dff" stroke-width="2.2" stroke-dasharray="7 4"/>
    <circle cx="20" cy="20" r="8" fill="#ff4d6d"/>
    <circle cx="20" cy="20" r="4" fill="#fff0f3"/>
  </svg>`,
  dark_orb: `<svg viewBox="0 0 40 40" fill="none">
    <rect width="40" height="40" rx="5" fill="#140524"/>
    <circle cx="20" cy="20" r="11" fill="#10002b" stroke="#c77dff" stroke-width="2.6"/>
    <circle cx="20" cy="20" r="5.5" fill="#9d4edd"/>
    <ellipse cx="20" cy="20" rx="16" ry="5" transform="rotate(-22 20 20)" stroke="#e0aaff" stroke-width="1.8"/>
  </svg>`,
  dragon_roar: IMG('dragon_slam'),
  dragon_aid:  IMG('shaman_pet'),
  flying_talisman: IMG('dash_strike'),
  sky_dragon:  IMG('aura_sword'),

  // === UTILITY, POTIONS, MOUNT & COMPANION — Hand-Painted AAA Icons ===
  dash:       IMG('dash'),
  hp_pot:     IMG('hp_pot'),
  mp_pot:     IMG('mp_pot'),
  cape:       IMG('cape'),
  mount:      IMG('mount'),
  shaman_pet: IMG('shaman_pet'),
  bag:        IMG('bag'),
  shield:     IMG('shield'),
  loot: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 4l3 9 9 3-9 3-3 9-3-9-9-3 9-3 3-9z" fill="#ffd166" stroke="#fff3b0" stroke-width="1.2"/></svg>`,
  sound_on: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="#e5b85b"/><path d="M16 9a4 4 0 010 6M19 6a8 8 0 010 12" stroke="#e5b85b" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  sound_off: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="#64748b"/><path d="M16 9l5 6M21 9l-5 6" stroke="#ef4444" stroke-width="2" stroke-linecap="round"/></svg>`,
  coin: `<svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="8" fill="#d99b26" stroke="#ffe08a" stroke-width="1.6"/><rect x="7.5" y="7.5" width="5" height="5" fill="#5c3a06" stroke="#ffe08a" stroke-width="1"/></svg>`,
};
