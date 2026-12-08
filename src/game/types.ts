export type GamePhase =
  | 'TITLE'
  | 'PLAYING'
  | 'INTERMISSION'
  | 'ARMORY'
  | 'PAUSED'
  | 'GAME_OVER';

export type WeaponId =
  | 'pistol'
  | 'revolver'
  | 'katana'
  | 'twinblades'
  | 'smg'
  | 'rifle'
  | 'burst'
  | 'shotgun'
  | 'autoshot'
  | 'dmr'
  | 'railgun'
  | 'lmg';

export type AttachmentSlot = 'optic' | 'muzzle' | 'mag' | 'underbarrel';

export type OpticId = 'iron' | 'reflex' | 'holo' | 'scope';
export type MuzzleId = 'standard' | 'suppressor' | 'compensator' | 'brake';
export type MagId = 'std_mag' | 'fast_mag' | 'ext_mag';
export type UnderbarrelId = 'none' | 'angled' | 'vertical' | 'laser';

export type AttachmentId = OpticId | MuzzleId | MagId | UnderbarrelId;

export interface EquippedAttachments {
  optic: OpticId;
  muzzle: MuzzleId;
  mag: MagId;
  underbarrel: UnderbarrelId;
}

export interface AttachmentModifiers {
  damageMult?: number;
  recoilPitchMult?: number;
  recoilYawMult?: number;
  hipSpreadMult?: number;
  adsSpreadMult?: number;
  adsSpeedMult?: number;
  adsFovMult?: number;
  reloadTimeMult?: number;
  magSizeMult?: number;
  suppressed?: boolean;
  hasLaser?: boolean;
}

export interface AttachmentSpec {
  id: AttachmentId;
  slot: AttachmentSlot;
  name: string;
  shortCode: string;
  cost: number;
  summary: string;
  modifiers: AttachmentModifiers;
}

export type BladeEdgeModId = 'edge_std' | 'edge_thermal' | 'edge_arc' | 'edge_vamp';

export interface BladeEdgeModSpec {
  id: BladeEdgeModId;
  name: string;
  shortCode: string;
  cost: number;
  summary: string;
  damageMult: number;
  speedMult: number;
  shockChain: boolean;
  lifestealBonus: number;
  edgeColor: number;
}

export type FireMode = 'SEMI' | 'AUTO' | 'BURST' | 'MELEE' | 'RAIL';

export interface WeaponSpec {
  id: WeaponId;
  slotIndex: number; // 1..12
  hotkeyLabel: string;
  name: string;
  code: string;
  category: string;
  cost: number;
  description: string;
  fireMode: FireMode;
  isMelee?: boolean;
  isPistolClass?: boolean;
  piercing?: boolean;
  burstCount?: number;
  meleeRange?: number;
  meleeArcDot?: number;
  meleeLunge?: number;
  canDeflect?: boolean;
  damage: number;
  critMultiplier: number;
  pellets: number;
  rpm: number;
  range: number;
  hipSpread: number;
  adsSpread: number;
  adsFov: number;
  adsSpeed: number;
  recoilPitch: number;
  recoilYaw: number;
  recoilKickZ: number;
  recoilRecovery: number;
  reloadTime: number;
  emptyReloadTime: number;
  magSize: number;
  maxReserve: number;
  moveSpeedMult: number;
  heavyImpact: boolean;
  audioProfile: {
    baseFreq: number;
    endFreq: number;
    noiseFreq: number;
    noiseQ: number;
    duration: number;
    punchGain: number;
    crackGain: number;
    shellPitch: number;
  };
}

export interface ComputedWeaponStats {
  damage: number;
  critMultiplier: number;
  pellets: number;
  rpm: number;
  hipSpread: number;
  adsSpread: number;
  adsFov: number;
  adsSpeed: number;
  recoilPitch: number;
  recoilYaw: number;
  recoilKickZ: number;
  recoilRecovery: number;
  reloadTime: number;
  emptyReloadTime: number;
  magSize: number;
  maxReserve: number;
  suppressed: boolean;
  hasLaser: boolean;
  edgeColor: number;
  shockChain: boolean;
  lifestealBonus: number;
}

export type ReloadPhase = 'IDLE' | 'MAG_OUT' | 'MAG_IN' | 'RACK';

export interface WeaponRuntimeState {
  id: WeaponId;
  unlocked: boolean;
  ammoInMag: number;
  ammoReserve: number;
  equipped: EquippedAttachments;
  ownedAttachments: AttachmentId[];
  bladeMod: BladeEdgeModId;
  ownedBladeMods: BladeEdgeModId[];
}

// ==========================================================
// CYBERWARE / CHROME SYSTEM (36 Implants, 9 Body Slots)
// ==========================================================
export type ChromeSlot =
  | 'spine'
  | 'cortex'
  | 'optics'
  | 'nervous'
  | 'circulatory'
  | 'skeleton'
  | 'skin'
  | 'arms'
  | 'legs';

export type SynergyTag =
  | 'CHRONO'
  | 'BLADE'
  | 'PISTOL'
  | 'VOLT'
  | 'PHANTOM'
  | 'TITAN';

export type OsActiveKind = 'NONE' | 'CHRONO_MK2' | 'TACHYON' | 'FURY' | 'EMP';
export type AuxActiveKind = 'NONE' | 'CLOAK' | 'STATIC_NOVA';

export interface ChromeSpec {
  id: string;
  slot: ChromeSlot;
  name: string;
  shortCode: string;
  cost: number;
  capacityCost: number; // Can be 0 for Bionic Capacity Bus
  tags: SynergyTag[];
  kind: 'ACTIVE' | 'PASSIVE' | 'VISUAL';
  keyHint?: 'Q' | 'F' | 'V' | 'SPACE';
  summary: string;
  gimmick: string;
}

export interface ChromeRuntimeState {
  owned: string[];
  equipped: Partial<Record<ChromeSlot, string>>;
}

export interface ActiveSynergyStatus {
  tag: SynergyTag;
  count: number;
  tier: 0 | 1 | 2; // 1 = 2+ pieces, 2 = 3+ pieces
  label: string;
  bonusText: string;
}

export interface ChromeProfile {
  usedCapacity: number;
  bonusCapacity: number;
  osActive: OsActiveKind;
  osDuration: number;
  osCooldown: number;
  osTimeScale: number;
  auxActive: AuxActiveKind;
  auxDuration: number;
  auxCooldown: number;
  // Stat multipliers & flags
  maxHpBonus: number;
  damageMult: number;
  meleeDamageMult: number;
  meleeSpeedMult: number;
  meleeArcBonus: number;
  meleeLungeBonus: number;
  pistolCritBonus: number;
  critMultBonus: number;
  moveSpeedMult: number;
  recoilMult: number;
  reloadSpeedMult: number;
  adsSpeedMult: number;
  hipSpreadMult: number;
  damageResist: number;
  cooldownMult: number;
  killCooldownRefund: number;
  critExtendsOs: number;
  killExtendsOs: number;
  firstStrikeBonus: number;
  // Gimmick flags
  hasThreatVisor: boolean;
  hasHeaderLockOn: boolean;
  hasThermalOverlay: boolean;
  hasRicochetCrit: boolean;
  hasReflexDodgeSlow: boolean;
  hasReloadTimeWarp: boolean;
  hasLastBreathStasis: boolean;
  hasVampiricPump: boolean;
  hasSecondWind: boolean;
  hasAdrenalineValve: boolean;
  hasKineticSlam: boolean;
  hasReactiveArc: boolean;
  hasAutoHolsterReload: boolean;
  hasSmartPalm: boolean;
  hasCounterParry: boolean;
  hasDoubleJump: boolean;
  hasThrusterDash: boolean;
  hasSilentSteps: boolean;
  hasHoverSpring: boolean;
  // Synergy chain bonus
  extraArcTargets: number;
  bladeKillResetsDash: boolean;
  chronoSlowCritBonus: number;
  synergies: ActiveSynergyStatus[];
}

// ==========================================================
// UNLOCKABLE RESEARCH FACILITY WINGS (4 Blast Doors)
// ==========================================================
export type WingId = 'north' | 'east' | 'south' | 'west';

export interface WingStatus {
  id: WingId;
  name: string;
  cost: number;
  perkLabel: string;
  unlocked: boolean;
}

export interface InteractPrompt {
  key: 'E';
  label: string;
  sublabel: string;
  cost?: number;
  canAfford: boolean;
  kind: 'DOOR' | 'AMMO_CRATE' | 'RIPPER_BENCH';
  targetId: string;
}

// ==========================================================
// ENEMIES & ARENA
// ==========================================================
export type EnemyArchetype = 'STANDARD' | 'OUTLIER' | 'APEX';

export type EnemyAIState =
  | 'APPROACH'
  | 'FLANK'
  | 'SEEK_COVER'
  | 'IN_COVER'
  | 'PEEK_FIRE'
  | 'RELOAD_PUSH'
  | 'BREACH_CORE';

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  blocksSight: boolean;
  isLowCover?: boolean;
  doorWingId?: WingId; // Removed dynamically when wing unlocks
}

export interface CoverNode {
  id: number;
  x: number;
  z: number;
  normalX: number;
  normalZ: number;
  isLow: boolean;
  lane: 'N' | 'S' | 'E' | 'W' | 'NE' | 'NW' | 'SE' | 'SW';
  occupiedBy: number | null;
  wingId?: WingId; // Only active once wing unlocked
}

export type FpsCapOption = 60 | 120 | 0; // 0 = Unlimited (native display refresh)
export type QualityPreset = 'LOW' | 'MEDIUM' | 'HIGH';

export interface GameSettings {
  sensitivity: number;
  fov: number;
  muted: boolean;
  fpsCap: FpsCapOption;
  qualityPreset: QualityPreset;
  resolutionScale: number; // 0.6 .. 1.0
  shadows: boolean;
  reducedParticles: boolean;
}

export interface HitMarkerState {
  type: 'NONE' | 'BODY' | 'CRIT' | 'KILL' | 'PARRY';
  alpha: number;
}

export interface DamageIndicator {
  angle: number;
  alpha: number;
}

export interface WaveBonusSummary {
  wave: number;
  clearBonus: number;
  coreBonus: number;
  totalAwarded: number;
}

export interface VisorMarker {
  id: number;
  x: number; // 0..100 viewport %
  y: number; // 0..100 viewport %
  hpRatio: number;
  isStunned: boolean;
  isSurging: boolean;
  dist: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  workbenchTab: 'ARMORY' | 'CHROME';
  pointerLocked: boolean;
  wave: number;
  bestWave: number;
  enemiesRemaining: number;
  enemiesTotal: number;
  intermissionTimer: number;
  coreIntegrity: number;
  coreUnderAttack: boolean;
  playerHp: number;
  playerMaxHp: number;
  isCrouching: boolean;
  isSprinting: boolean;
  isDeflecting: boolean;
  adsBlend: number;
  crosshairSpread: number;
  aimingAtHeader: boolean;
  credits: number;
  shopDiscountPct: number;
  creditBonusPct: number;
  activeWeaponId: WeaponId;
  ammoInMag: number;
  ammoReserve: number;
  magSize: number;
  reloadPhase: ReloadPhase;
  reloadProgress: number;
  reloadSurgeActive: boolean;
  reloadSurgeCount: number;
  hitMarker: HitMarkerState;
  damageFlash: number;
  damageIndicators: DamageIndicator[];
  waveBanner: string | null;
  killFeedText: string | null;
  lastWaveBonus: WaveBonusSummary | null;
  // Chrome active states & visual flags
  worldTimeScale: number;
  osActive: OsActiveKind;
  osTimeLeft: number;
  osMaxDuration: number;
  osCooldownLeft: number;
  osMaxCooldown: number;
  auxActive: AuxActiveKind;
  auxTimeLeft: number;
  auxMaxDuration: number;
  auxCooldownLeft: number;
  auxMaxCooldown: number;
  dashCooldownLeft: number;
  dashMaxCooldown: number;
  hasDash: boolean;
  reflexSlowActive: boolean;
  adrenalineStacks: number;
  secondWindReady: boolean;
  usedCapacity: number;
  maxCapacity: number;
  chrome: ChromeRuntimeState;
  synergies: ActiveSynergyStatus[];
  visorMarkers: VisorMarker[];
  thermalActive: boolean;
  // Unlockable wings & [E] interact
  wings: Record<WingId, WingStatus>;
  ammoCrateReady: boolean;
  interactPrompt: InteractPrompt | null;
  weapons: Record<WeaponId, WeaponRuntimeState>;
  stats: {
    kills: number;
    crits: number;
    shotsFired: number;
    shotsHit: number;
    deflects: number;
    causeOfLoss: 'PLAYER' | 'CORE' | null;
  };
  settings: GameSettings;
}

export const HYPERGAMY_IMAGE_URL =
  '/assets/aistudio/what-is-this-chart-and-what-is-hypergamy-i-see-it-a-lot-of-v0-zg49k8sqojzh1_e061e191.webp';
