import type {
  ActiveSynergyStatus,
  ChromeProfile,
  ChromeRuntimeState,
  ChromeSlot,
  ChromeSpec,
  SynergyTag,
} from './types';

export const CHROME_SLOTS: {
  slot: ChromeSlot;
  label: string;
  bodyX: number; // SVG 0..200 coordinate for interactive body silhouette
  bodyY: number; // SVG 0..320 coordinate
  short: string;
}[] = [
  { slot: 'cortex', label: 'FRONTAL CORTEX', bodyX: 100, bodyY: 28, short: 'CTX' },
  { slot: 'optics', label: 'OCULAR OPTICS', bodyX: 142, bodyY: 46, short: 'OPT' },
  { slot: 'spine', label: 'SPINE / OS [Q]', bodyX: 100, bodyY: 96, short: 'OS' },
  { slot: 'nervous', label: 'NERVOUS SYSTEM', bodyX: 54, bodyY: 84, short: 'NRV' },
  { slot: 'circulatory', label: 'CIRCULATORY', bodyX: 136, bodyY: 118, short: 'CRC' },
  { slot: 'skeleton', label: 'SKELETON FRAME', bodyX: 60, bodyY: 144, short: 'SKL' },
  { slot: 'skin', label: 'INTEGUMENT [F]', bodyX: 146, bodyY: 168, short: 'SKN' },
  { slot: 'arms', label: 'ARMS & HANDS', bodyX: 34, bodyY: 182, short: 'ARM' },
  { slot: 'legs', label: 'LEGS & THRUST [V]', bodyX: 100, bodyY: 256, short: 'LEG' },
];

// =========================================================================
// 36 ORIGINAL, COPYRIGHT-SAFE CYBERWARE IMPLANTS (4 PER BODY SLOT)
// =========================================================================
export const CHROME_SPECS: ChromeSpec[] = [
  // 1. SPINE / OPERATING SYSTEM (4) — Active Key [Q]
  {
    id: 'os_chrono_mk2',
    slot: 'spine',
    name: 'Chrono-Spine Mk.II',
    shortCode: 'CHR2',
    cost: 220,
    capacityCost: 18,
    tags: ['CHRONO', 'PISTOL'],
    kind: 'ACTIVE',
    keyHint: 'Q',
    summary: 'Slows world time to 45% for 6s while keeping you fast (+25% move, +25% crit).',
    gimmick: 'Starter time-dilation spine. Cyan scanline overlay. 15s cooldown.',
  },
  {
    id: 'os_tachyon',
    slot: 'spine',
    name: 'Apex Tachyon Spine',
    shortCode: 'TACH',
    cost: 520,
    capacityCost: 30,
    tags: ['CHRONO', 'PISTOL', 'BLADE'],
    kind: 'ACTIVE',
    keyHint: 'Q',
    summary: 'Deep 22% slow-mo for 7s, +48% speed, +65% pistol/blade crit dmg.',
    gimmick: 'Every kill inside Tachyon extends duration by +0.85s! Golden/cyan warp. 18s CD.',
  },
  {
    id: 'os_fury',
    slot: 'spine',
    name: 'Adrenal Fury Core',
    shortCode: 'FURY',
    cost: 420,
    capacityCost: 26,
    tags: ['BLADE', 'TITAN'],
    kind: 'ACTIVE',
    keyHint: 'Q',
    summary: '8s overdrive: 55% dmg resist, +85% melee dmg, +35% swing speed, +15 HP/kill.',
    gimmick: 'Crimson rage HUD vignette & heavy speed boost. Unstoppable with Katana. 17s CD.',
  },
  {
    id: 'os_emp',
    slot: 'spine',
    name: 'Synapse EMP Rig',
    shortCode: 'EMP',
    cost: 400,
    capacityCost: 24,
    tags: ['VOLT'],
    kind: 'ACTIVE',
    keyHint: 'Q',
    summary: 'Unleashes an 18m 3D shockwave ring stunning Hypergamies for 3.6s + 45 arc dmg.',
    gimmick: 'Stunned monoliths take +50% header crit damage and drop reload surges. 14s CD.',
  },

  // 2. FRONTAL CORTEX (4) — Cooldown & Crit Loops
  {
    id: 'ctx_overclock',
    slot: 'cortex',
    name: 'Overclock Capacitor',
    shortCode: 'OVRC',
    cost: 190,
    capacityCost: 12,
    tags: ['CHRONO', 'VOLT'],
    kind: 'PASSIVE',
    summary: '-25% cooldown on all active implants ([Q] OS, [F] Aux, [V] Dash).',
    gimmick: 'Core engine for nonstop ability uptime.',
  },
  {
    id: 'ctx_siphon',
    slot: 'cortex',
    name: 'Feedback Siphon',
    shortCode: 'SPHN',
    cost: 240,
    capacityCost: 14,
    tags: ['VOLT', 'CHRONO'],
    kind: 'PASSIVE',
    summary: 'Every neutralization refunds 15% of active [Q] and [F] cooldowns.',
    gimmick: 'Chain kills rapidly to loop Tachyon Spine or EMP pulses.',
  },
  {
    id: 'ctx_killclock',
    slot: 'cortex',
    name: 'Kill-Clock Sync',
    shortCode: 'KCLK',
    cost: 260,
    capacityCost: 15,
    tags: ['CHRONO', 'PISTOL'],
    kind: 'PASSIVE',
    summary: 'Header critical hits extend active [Q] OS duration by +0.65s.',
    gimmick: 'Stay in near-infinite slow-mo as long as you pop HYPERGAMY headers.',
  },
  {
    id: 'ctx_firststrike',
    slot: 'cortex',
    name: 'First-Strike Solver',
    shortCode: '1STK',
    cost: 300,
    capacityCost: 16,
    tags: ['PISTOL', 'PHANTOM'],
    kind: 'PASSIVE',
    summary: '+75% damage on the first 2 shots of every fresh magazine.',
    gimmick: 'Insane one-shot synergy with REX-50 Hand Cannon, Railgun, and Fast Mag.',
  },

  // 3. OCULAR OPTICS (4) — Visual Passives & Crit Gimmicks
  {
    id: 'opt_visor',
    slot: 'optics',
    name: 'Threat-Highlight Visor',
    shortCode: 'VISR',
    cost: 160,
    capacityCost: 10,
    tags: ['PHANTOM', 'PISTOL'],
    kind: 'VISUAL',
    summary: 'Projects live tactical diamond brackets over every active Hypergamy.',
    gimmick: 'Shows distance, HP ticks, and amber surge warnings through dark fog.',
  },
  {
    id: 'opt_headlock',
    slot: 'optics',
    name: 'Header Lock-On Lens',
    shortCode: 'HLOK',
    cost: 250,
    capacityCost: 14,
    tags: ['PISTOL', 'CHRONO'],
    kind: 'VISUAL',
    summary: '+40% header crit multiplier & amber crosshair lock flash on headers.',
    gimmick: 'Turns the printed HYPERGAMY title bar into an instant execution zone.',
  },
  {
    id: 'opt_thermal',
    slot: 'optics',
    name: 'Thermal Target Overlay',
    shortCode: 'THRM',
    cost: 185,
    capacityCost: 12,
    tags: ['PHANTOM', 'TITAN'],
    kind: 'VISUAL',
    summary: 'Super-brightens enemy chart luminescence & edges in dark corridors.',
    gimmick: 'Zero missed flankers even across unlocked wings + +10% base damage.',
  },
  {
    id: 'opt_ricochet',
    slot: 'optics',
    name: 'Ricochet Trajectory Eye',
    shortCode: 'RICO',
    cost: 340,
    capacityCost: 18,
    tags: ['PISTOL', 'VOLT'],
    kind: 'VISUAL',
    summary: 'Critical hits bounce a glowing cyan tracer into a second Hypergamy (12m).',
    gimmick: 'Ricochet hits deal 65% of the crit damage—double-kills with one revolver shot!',
  },

  // 4. NERVOUS SYSTEM (4) — Reactive Time-Dilation
  {
    id: 'nrv_dodgeclock',
    slot: 'nervous',
    name: 'Reflex Dodge-Clock',
    shortCode: 'DCLK',
    cost: 260,
    capacityCost: 16,
    tags: ['CHRONO', 'BLADE'],
    kind: 'VISUAL',
    summary: 'Crouching or Thruster-Dashing triggers 1.5s of 45% slow-mo (6.5s CD).',
    gimmick: 'Dash sideways with [V], slice or headshot mid-drift in slow motion.',
  },
  {
    id: 'nrv_reloadwarp',
    slot: 'nervous',
    name: 'Reload Time-Warp',
    shortCode: 'RWRP',
    cost: 230,
    capacityCost: 14,
    tags: ['CHRONO', 'PISTOL'],
    kind: 'VISUAL',
    summary: 'Starting a reload warps world time to 52% for 1.7s + 22% faster reload.',
    gimmick: 'Turns the Hypergamy reload-rush AI right back against them!',
  },
  {
    id: 'nrv_zerohes',
    slot: 'nervous',
    name: 'Zero-Hesitation Nerve',
    shortCode: 'ZHSN',
    cost: 195,
    capacityCost: 12,
    tags: ['PISTOL', 'PHANTOM'],
    kind: 'PASSIVE',
    summary: '+45% ADS snap speed and -30% hip-fire spread across all firearms.',
    gimmick: 'Instant cowboy quick-scope feel on Revolver, DMR, and Railgun.',
  },
  {
    id: 'nrv_lastbreath',
    slot: 'nervous',
    name: 'Last-Breath Stasis',
    shortCode: 'STAS',
    cost: 280,
    capacityCost: 16,
    tags: ['CHRONO', 'TITAN'],
    kind: 'VISUAL',
    summary: 'Dropping below 28 HP auto-triggers 2.6s of deep slow-mo (22s CD).',
    gimmick: 'Clutch panic-saver giving you time to heal, deflect, or dash out.',
  },

  // 5. CIRCULATORY SYSTEM (4) — HP Sustain & Speed Tempo
  {
    id: 'crc_vamp',
    slot: 'circulatory',
    name: 'Vampiric Nanite Pump',
    shortCode: 'VAMP',
    cost: 290,
    capacityCost: 16,
    tags: ['BLADE', 'TITAN'],
    kind: 'PASSIVE',
    summary: 'Melee kills restore +22 HP; firearm kills restore +7 HP.',
    gimmick: 'Stay perpetually full health inside chaotic Katana / Twin-Blade fights.',
  },
  {
    id: 'crc_secondwind',
    slot: 'circulatory',
    name: 'Second-Wind Defib',
    shortCode: 'DFIB',
    cost: 360,
    capacityCost: 20,
    tags: ['TITAN'],
    kind: 'PASSIVE',
    summary: 'Prevents fatal damage once every 2 waves—revives to 55 HP + EMP burst.',
    gimmick: 'Automatic cheat-death capacitor with shockwave knockback.',
  },
  {
    id: 'crc_adren',
    slot: 'circulatory',
    name: 'Adrenaline Surge Valve',
    shortCode: 'ADRN',
    cost: 250,
    capacityCost: 14,
    tags: ['BLADE', 'PISTOL'],
    kind: 'PASSIVE',
    summary: 'Kills grant +14% move speed & +12% reload speed stacking 3× for 4.5s.',
    gimmick: 'Pure speedster momentum across the whole lab.',
  },
  {
    id: 'crc_glass',
    slot: 'circulatory',
    name: 'Glass-Cannon Injector',
    shortCode: 'GLSS',
    cost: 320,
    capacityCost: 18,
    tags: ['PISTOL', 'PHANTOM'],
    kind: 'PASSIVE',
    summary: '-28 Max HP in exchange for +38% ALL weapon & melee damage!',
    gimmick: 'High-risk one-shot amplifier. Pair with Phase-Cloak or Tachyon Spine.',
  },

  // 6. SKELETON FRAME (4) — Capacity, Armor, Recoil & Slam
  {
    id: 'skl_titanium',
    slot: 'skeleton',
    name: 'Titanium Myo-Frame',
    shortCode: 'TITN',
    cost: 220,
    capacityCost: 14,
    tags: ['TITAN', 'BLADE'],
    kind: 'PASSIVE',
    summary: '+50 Max HP and +22% melee forward lunge distance.',
    gimmick: 'Heavy bruiser core for tanking Apex suppression.',
  },
  {
    id: 'skl_gyro',
    slot: 'skeleton',
    name: 'Recoil Gyro-Braces',
    shortCode: 'GYRO',
    cost: 210,
    capacityCost: 13,
    tags: ['PISTOL', 'TITAN'],
    kind: 'PASSIVE',
    summary: '-38% vertical & horizontal weapon recoil across all guns.',
    gimmick: 'Turns MG-88 LMG, AA-16 Auto-Shotgun, and REX-50 into laser beams.',
  },
  {
    id: 'skl_capbus',
    slot: 'skeleton',
    name: 'Bionic Capacity Bus',
    shortCode: 'CAP+',
    cost: 270,
    capacityCost: 0,
    tags: ['CHRONO', 'VOLT'],
    kind: 'PASSIVE',
    summary: '+40 Maximum Neural Capacity! Consumes 0 capacity itself.',
    gimmick: 'Install to cram top-tier chrome into every single body slot.',
  },
  {
    id: 'skl_slam',
    slot: 'skeleton',
    name: 'Kinetic Slam Ribs',
    shortCode: 'SLAM',
    cost: 240,
    capacityCost: 14,
    tags: ['TITAN', 'BLADE'],
    kind: 'VISUAL',
    summary: 'Press [C] mid-air to crash down with a 7.5m shockwave (65 dmg + stun).',
    gimmick: 'Combo with Hydraulic Double-Jump for aerial ground-slam engagements!',
  },

  // 7. INTEGUMENTARY / SKIN (4) — Armor & Aux Active [F]
  {
    id: 'skn_cloak',
    slot: 'skin',
    name: 'Phase-Cloak Weave',
    shortCode: 'CLOK',
    cost: 340,
    capacityCost: 18,
    tags: ['PHANTOM', 'BLADE'],
    kind: 'ACTIVE',
    keyHint: 'F',
    summary: '5.5s optical stealth: enemies lose lock & viewmodel turns holographic.',
    gimmick: 'First shot or blade slash out of cloak deals +135% ambush damage! 16s CD.',
  },
  {
    id: 'skn_arcweave',
    slot: 'skin',
    name: 'Reactive Arc-Weave',
    shortCode: 'ARCW',
    cost: 275,
    capacityCost: 15,
    tags: ['VOLT', 'TITAN'],
    kind: 'VISUAL',
    summary: 'Taking damage auto-fires jagged chain lightning zapping nearby foes.',
    gimmick: 'Stuns flankers for 1.0s and arcs 32 dmg across up to 3 Hypergamies.',
  },
  {
    id: 'skn_ceramic',
    slot: 'skin',
    name: 'Subdermal Ceramic Plate',
    shortCode: 'CRMC',
    cost: 240,
    capacityCost: 14,
    tags: ['TITAN'],
    kind: 'PASSIVE',
    summary: 'Flat 25% incoming damage reduction from all Hypergamy plasma bolts.',
    gimmick: 'Stacks cleanly with Adrenal Fury Core for massive survivability.',
  },
  {
    id: 'skn_nova',
    slot: 'skin',
    name: 'Static Charge Shell',
    shortCode: 'NOVA',
    cost: 310,
    capacityCost: 17,
    tags: ['VOLT', 'BLADE'],
    kind: 'ACTIVE',
    keyHint: 'F',
    summary: 'Discharges a 10m electric nova dealing 60 dmg + 2.0s stun + chain arcs.',
    gimmick: 'Instant panic peel when surrounded in tight wings. 13s CD.',
  },

  // 8. ARMS & HANDS (4) — Weapon & Blade Gimmicks
  {
    id: 'arm_magswap',
    slot: 'arms',
    name: 'Magnetic Quick-Swap',
    shortCode: 'MSWP',
    cost: 190,
    capacityCost: 11,
    tags: ['PISTOL', 'CHRONO'],
    kind: 'PASSIVE',
    summary: 'Holstered guns auto-reload after 1.8s + 28% faster active reloads.',
    gimmick: 'Never stop firing—swap Revolver <-> SMG or Katana seamlessly.',
  },
  {
    id: 'arm_smartpalm',
    slot: 'arms',
    name: 'Smart-Lock Palm Link',
    shortCode: 'SMRT',
    cost: 250,
    capacityCost: 14,
    tags: ['PISTOL', 'VOLT'],
    kind: 'PASSIVE',
    summary: '-35% hip-fire spread & +20% pistol/revolver crit multiplier.',
    gimmick: 'Run-and-gun hip-fire headshots at full speedster velocity.',
  },
  {
    id: 'arm_edgeservo',
    slot: 'arms',
    name: 'Ballistic Edge Servos',
    shortCode: 'EDGE',
    cost: 265,
    capacityCost: 15,
    tags: ['BLADE'],
    kind: 'PASSIVE',
    summary: '+38% melee attack speed, +25% blade damage, & wider cleave arc.',
    gimmick: 'Turns K-09 Katana and V-22 Twin Blades into a literal blender.',
  },
  {
    id: 'arm_parry',
    slot: 'arms',
    name: 'Counter-Parry Forearms',
    shortCode: 'PRRY',
    cost: 280,
    capacityCost: 14,
    tags: ['BLADE', 'TITAN'],
    kind: 'VISUAL',
    summary: 'Doubles RMB blade deflect window & bounced bolts deal 2.4× shock dmg!',
    gimmick: 'Deflecting a bolt also restores +12 HP and triggers a crisp clang flash.',
  },

  // 9. LEGS & THRUSTERS (4) — Movement & Dash Key [V]
  {
    id: 'leg_dbljump',
    slot: 'legs',
    name: 'Hydraulic Double-Jump',
    shortCode: '2JMP',
    cost: 195,
    capacityCost: 12,
    tags: ['BLADE', 'PHANTOM'],
    kind: 'ACTIVE',
    keyHint: 'SPACE',
    summary: 'Press [SPACE] mid-air for a crisp second pneumatic jump.',
    gimmick: 'Vault barriers, reach the West Sniper Catwalk faster, or set up Kinetic Slams.',
  },
  {
    id: 'leg_dash',
    slot: 'legs',
    name: 'Vector Thruster Dash',
    shortCode: 'DASH',
    cost: 245,
    capacityCost: 14,
    tags: ['BLADE', 'CHRONO', 'PISTOL'],
    kind: 'ACTIVE',
    keyHint: 'V',
    summary: 'Press [V] for an explosive directional thruster dash (2.6s CD).',
    gimmick: 'Triggers Reflex Dodge-Clock slow-mo! Grants brief dodge i-frames.',
  },
  {
    id: 'leg_lynx',
    slot: 'legs',
    name: 'Lynx Stride Dampers',
    shortCode: 'LYNX',
    cost: 185,
    capacityCost: 11,
    tags: ['PHANTOM', 'PISTOL'],
    kind: 'PASSIVE',
    summary: '+24% base move speed & dampened footsteps shrink reload-surge radius.',
    gimmick: 'Half the Hypergamies will not even hear you reload.',
  },
  {
    id: 'leg_hover',
    slot: 'legs',
    name: 'Charged Hover-Spring',
    shortCode: 'HOVR',
    cost: 230,
    capacityCost: 13,
    tags: ['PISTOL', 'CHRONO'],
    kind: 'PASSIVE',
    summary: '+28% jump height & holding RMB mid-air slows gravity for aerial shots.',
    gimmick: 'Float over cover in Tachyon slow-mo and snipe headers from above!',
  },
];

export const CHROME_BY_ID: Record<string, ChromeSpec> = Object.fromEntries(
  CHROME_SPECS.map((c) => [c.id, c]),
);

export function getChromeForSlot(slot: ChromeSlot): ChromeSpec[] {
  return CHROME_SPECS.filter((c) => c.slot === slot);
}

export const SYNERGY_INFO: Record<
  SynergyTag,
  { label: string; color: string; tier1: string; tier2: string }
> = {
  CHRONO: {
    label: 'CHRONO',
    color: '#22d3ee',
    tier1: '2pc: -12% OS Cooldown',
    tier2: '3pc: +28% Crit Dmg in Slow-Mo',
  },
  BLADE: {
    label: 'BLADE',
    color: '#f97316',
    tier1: '2pc: +18% Melee Damage',
    tier2: '3pc: Blade Kills Reset [V] Dash',
  },
  PISTOL: {
    label: 'GUNSLINGER',
    color: '#f59e0b',
    tier1: '2pc: +18% Reload Speed',
    tier2: '3pc: +35% Pistol Header Crit',
  },
  VOLT: {
    label: 'VOLTAIC',
    color: '#38bdf8',
    tier1: '2pc: +1 Chain-Lightning Target',
    tier2: '3pc: +2 Targets & -15% EMP/Nova CD',
  },
  PHANTOM: {
    label: 'PHANTOM',
    color: '#a78bfa',
    tier1: '2pc: +10% Move Speed',
    tier2: '3pc: +22% All Critical Damage',
  },
  TITAN: {
    label: 'TITAN',
    color: '#94a3b8',
    tier1: '2pc: +25 Max HP',
    tier2: '3pc: +12% Damage Reduction',
  },
};

export interface BuildBlueprint {
  id: string;
  name: string;
  tagline: string;
  recommendedWeapon: string;
  chromeIds: string[];
}

export const BUILD_BLUEPRINTS: BuildBlueprint[] = [
  {
    id: 'speedster_pistol',
    name: 'SPEEDSTER ONESHOT',
    tagline: 'Slow-mo revolver headshots that ricochet & extend time forever.',
    recommendedWeapon: 'REX-50 Hand Cannon',
    chromeIds: [
      'os_tachyon',
      'ctx_firststrike',
      'opt_ricochet',
      'nrv_reloadwarp',
      'crc_glass',
      'arm_smartpalm',
      'leg_dash',
    ],
  },
  {
    id: 'katana_ninja',
    name: 'KATANA CYBER-BLADE',
    tagline: 'Hyper-fast melee cleave, bolt deflection, dash resets & lifesteal.',
    recommendedWeapon: 'K-09 Thermal Katana',
    chromeIds: [
      'os_fury',
      'ctx_siphon',
      'nrv_dodgeclock',
      'crc_vamp',
      'skl_titanium',
      'arm_edgeservo',
      'leg_dash',
    ],
  },
  {
    id: 'voltaic_emp',
    name: 'VOLTAIC EMP OVERCLOCK',
    tagline: 'Stun entire rooms, chain arc lightning & pierce lines with Railgun.',
    recommendedWeapon: 'VOLT-X Railgun',
    chromeIds: [
      'os_emp',
      'ctx_siphon',
      'opt_visor',
      'skl_capbus',
      'skn_nova',
      'arm_magswap',
      'leg_dbljump',
    ],
  },
  {
    id: 'phantom_assassin',
    name: 'PHANTOM AMBUSH',
    tagline: 'Optical cloak invisibility + massive ambush critical executions.',
    recommendedWeapon: 'MK-14 DMR / V-22 Blades',
    chromeIds: [
      'os_chrono_mk2',
      'ctx_firststrike',
      'opt_headlock',
      'nrv_zerohes',
      'crc_glass',
      'skn_cloak',
      'leg_lynx',
    ],
  },
];

export function createInitialChromeState(): ChromeRuntimeState {
  return {
    owned: [],
    equipped: {},
  };
}

export function computeChromeProfile(state: ChromeRuntimeState): ChromeProfile {
  const equippedIds = Object.values(state.equipped).filter(Boolean) as string[];
  const has = (id: string) => equippedIds.includes(id);

  let usedCapacity = 0;
  let bonusCapacity = 0;

  const tagCounts: Record<SynergyTag, number> = {
    CHRONO: 0,
    BLADE: 0,
    PISTOL: 0,
    VOLT: 0,
    PHANTOM: 0,
    TITAN: 0,
  };

  for (const id of equippedIds) {
    const spec = CHROME_BY_ID[id];
    if (!spec) continue;
    usedCapacity += spec.capacityCost;
    for (const t of spec.tags) tagCounts[t]++;
  }

  if (has('skl_capbus')) bonusCapacity += 40;

  // Build active synergy list
  const synergies: ActiveSynergyStatus[] = [];
  (Object.keys(tagCounts) as SynergyTag[]).forEach((tag) => {
    const count = tagCounts[tag];
    if (count < 2) return;
    const tier: 1 | 2 = count >= 3 ? 2 : 1;
    const info = SYNERGY_INFO[tag];
    synergies.push({
      tag,
      count,
      tier,
      label: info.label,
      bonusText: tier === 2 ? `${info.tier1} · ${info.tier2}` : info.tier1,
    });
  });

  // Operating System [Q]
  let osActive: ChromeProfile['osActive'] = 'NONE';
  let osDuration = 0;
  let osCooldown = 0;
  let osTimeScale = 1;
  if (has('os_chrono_mk2')) {
    osActive = 'CHRONO_MK2';
    osDuration = 6.0;
    osCooldown = 15.0;
    osTimeScale = 0.45;
  } else if (has('os_tachyon')) {
    osActive = 'TACHYON';
    osDuration = 7.0;
    osCooldown = 18.0;
    osTimeScale = 0.22;
  } else if (has('os_fury')) {
    osActive = 'FURY';
    osDuration = 8.0;
    osCooldown = 17.0;
    osTimeScale = 1.0;
  } else if (has('os_emp')) {
    osActive = 'EMP';
    osDuration = 0.6;
    osCooldown = 14.0;
    osTimeScale = 1.0;
  }

  // Aux Active [F]
  let auxActive: ChromeProfile['auxActive'] = 'NONE';
  let auxDuration = 0;
  let auxCooldown = 0;
  if (has('skn_cloak')) {
    auxActive = 'CLOAK';
    auxDuration = 5.5;
    auxCooldown = 16.0;
  } else if (has('skn_nova')) {
    auxActive = 'STATIC_NOVA';
    auxDuration = 0.5;
    auxCooldown = 13.0;
  }

  let maxHpBonus = 0;
  if (has('skl_titanium')) maxHpBonus += 50;
  if (has('crc_glass')) maxHpBonus -= 28;
  if (tagCounts.TITAN >= 2) maxHpBonus += 25;

  let damageMult = 1;
  if (has('crc_glass')) damageMult *= 1.38;
  if (has('opt_thermal')) damageMult *= 1.1;

  let meleeDamageMult = 1;
  if (has('arm_edgeservo')) meleeDamageMult *= 1.25;
  if (tagCounts.BLADE >= 2) meleeDamageMult *= 1.18;

  let meleeSpeedMult = 1;
  if (has('arm_edgeservo')) meleeSpeedMult *= 1.38;

  let moveSpeedMult = 1;
  if (has('leg_lynx')) moveSpeedMult *= 1.24;
  if (tagCounts.PHANTOM >= 2) moveSpeedMult *= 1.1;

  let reloadSpeedMult = 1;
  if (has('nrv_reloadwarp')) reloadSpeedMult *= 1.22;
  if (has('arm_magswap')) reloadSpeedMult *= 1.28;
  if (tagCounts.PISTOL >= 2) reloadSpeedMult *= 1.18;

  let cooldownMult = 1;
  if (has('ctx_overclock')) cooldownMult *= 0.75;
  if (tagCounts.CHRONO >= 2) cooldownMult *= 0.88;
  if (tagCounts.VOLT >= 3 && (osActive === 'EMP' || auxActive === 'STATIC_NOVA')) {
    cooldownMult *= 0.85;
  }

  let damageResist = 0;
  if (has('skn_ceramic')) damageResist += 0.25;
  if (tagCounts.TITAN >= 3) damageResist += 0.12;

  let critMultBonus = 0;
  if (has('opt_headlock')) critMultBonus += 0.4;
  if (tagCounts.PHANTOM >= 3) critMultBonus += 0.22;

  let pistolCritBonus = 0;
  if (has('arm_smartpalm')) pistolCritBonus += 0.2;
  if (tagCounts.PISTOL >= 3) pistolCritBonus += 0.35;

  return {
    usedCapacity,
    bonusCapacity,
    osActive,
    osDuration,
    osCooldown: osCooldown * cooldownMult,
    osTimeScale,
    auxActive,
    auxDuration,
    auxCooldown: auxCooldown * cooldownMult,
    maxHpBonus,
    damageMult,
    meleeDamageMult,
    meleeSpeedMult,
    meleeArcBonus: has('arm_edgeservo') ? 0.14 : 0,
    meleeLungeBonus: has('skl_titanium') ? 0.22 : 0,
    pistolCritBonus,
    critMultBonus,
    moveSpeedMult,
    recoilMult: has('skl_gyro') ? 0.62 : 1.0,
    reloadSpeedMult,
    adsSpeedMult: has('nrv_zerohes') ? 1.45 : 1.0,
    hipSpreadMult: (has('nrv_zerohes') ? 0.7 : 1.0) * (has('arm_smartpalm') ? 0.65 : 1.0),
    damageResist: Math.min(0.65, damageResist),
    cooldownMult,
    killCooldownRefund: has('ctx_siphon') ? 0.15 : 0,
    critExtendsOs: has('ctx_killclock') ? 0.65 : 0,
    killExtendsOs: has('os_tachyon') ? 0.85 : 0,
    firstStrikeBonus: has('ctx_firststrike') ? 0.75 : 0,
    hasThreatVisor: has('opt_visor'),
    hasHeaderLockOn: has('opt_headlock'),
    hasThermalOverlay: has('opt_thermal'),
    hasRicochetCrit: has('opt_ricochet'),
    hasReflexDodgeSlow: has('nrv_dodgeclock'),
    hasReloadTimeWarp: has('nrv_reloadwarp'),
    hasLastBreathStasis: has('nrv_lastbreath'),
    hasVampiricPump: has('crc_vamp'),
    hasSecondWind: has('crc_secondwind'),
    hasAdrenalineValve: has('crc_adren'),
    hasKineticSlam: has('skl_slam'),
    hasReactiveArc: has('skn_arcweave'),
    hasAutoHolsterReload: has('arm_magswap'),
    hasSmartPalm: has('arm_smartpalm'),
    hasCounterParry: has('arm_parry'),
    hasDoubleJump: has('leg_dbljump'),
    hasThrusterDash: has('leg_dash'),
    hasSilentSteps: has('leg_lynx'),
    hasHoverSpring: has('leg_hover'),
    extraArcTargets: tagCounts.VOLT >= 3 ? 2 : tagCounts.VOLT >= 2 ? 1 : 0,
    bladeKillResetsDash: tagCounts.BLADE >= 3,
    chronoSlowCritBonus: tagCounts.CHRONO >= 3 ? 0.28 : 0,
    synergies,
  };
}
