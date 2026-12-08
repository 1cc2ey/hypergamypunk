import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  AttachmentId,
  BladeEdgeModId,
  ChromeProfile,
  ChromeRuntimeState,
  ChromeSlot,
  DamageIndicator,
  EnemyArchetype,
  GamePhase,
  GameSettings,
  HitMarkerState,
  HudSnapshot,
  InteractPrompt,
  ReloadPhase,
  VisorMarker,
  WaveBonusSummary,
  WeaponId,
  WeaponRuntimeState,
  WingId,
  WingStatus,
} from './types';
import {
  ATTACHMENT_SPECS,
  BLADE_EDGE_MODS,
  WEAPON_ORDER,
  WEAPON_SPECS,
  computeWeaponStats,
  createInitialWeaponsState,
} from './weaponsData';
import {
  CHROME_BY_ID,
  computeChromeProfile,
  createInitialChromeState,
} from './chromeData';
import {
  buildFacilityArena,
  createInitialWingsState,
  type FacilityArena,
} from './facility';
import { WeaponViewmodel } from './weaponViewmodel';
import { HypergamyEnemyManager, type HypergamyEnemy } from './enemyManager';
import { ParticlePool } from './particles';
import { TacticalAudio } from './audio';

const STORAGE_BEST_WAVE = 'sector09_best_wave_v1';
const STORAGE_SETTINGS = 'sector09_settings_v2';

const BASE_EYE_HEIGHT = 1.68;
const CROUCH_EYE_HEIGHT = 1.06;
const PLAYER_RADIUS = 0.52;
const BASE_MOVE_SPEED = 6.6;
const SPRINT_MULT = 1.48;
const CROUCH_MULT = 0.56;
const JUMP_VELOCITY = 6.8;
const GRAVITY = 18.5;
const STARTING_CREDITS = 320;
const BASE_CAPACITY = 100;
const CAPACITY_PER_WAVE = 16;

const HOTKEY_MAP: Record<string, WeaponId> = {
  Digit1: 'pistol',
  Digit2: 'revolver',
  Digit3: 'katana',
  Digit4: 'twinblades',
  Digit5: 'smg',
  Digit6: 'rifle',
  Digit7: 'burst',
  Digit8: 'shotgun',
  Digit9: 'autoshot',
  Digit0: 'dmr',
  Minus: 'railgun',
  Equal: 'lmg',
};

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl =
      (c.getContext('webgl2') as WebGLRenderingContext | null) ||
      (c.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
      : String(gl.getParameter(gl.RENDERER));
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer);
  } catch {
    return false;
  }
}

export class HypergamyGameEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: HudSnapshot) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;
  private isSoftwareGl: boolean;

  private facility: FacilityArena;
  private viewmodel: WeaponViewmodel;
  private enemyMgr: HypergamyEnemyManager;
  private particles: ParticlePool;
  private audio = new TacticalAudio();

  private disposed = false;
  private rafId = 0;
  private timeoutId = 0;
  private lastTime = 0;
  private lastRenderTime = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;
  private headerCheckAccum = 0;

  // Game phase & wave state
  private phase: GamePhase = 'TITLE';
  private workbenchTab: 'ARMORY' | 'CHROME' = 'ARMORY';
  private pointerLocked = false;
  private wave = 1;
  private bestWave = 1;
  private spawnQueue: EnemyArchetype[] = [];
  private spawnTimer = 0;
  private enemiesTotalInWave = 0;
  private intermissionTimer = 0;
  private waveBanner: string | null = null;
  private waveBannerTimer = 0;
  private killFeedText: string | null = null;
  private killFeedTimer = 0;
  private lastWaveBonus: WaveBonusSummary | null = null;

  // Core & economy
  private coreIntegrity = 100;
  private coreAttackTimer = 0;
  private coreWarnCooldown = 0;
  private credits = STARTING_CREDITS;
  private wings: Record<WingId, WingStatus> = createInitialWingsState();
  private ammoCrateReady = true;
  private interactPrompt: InteractPrompt | null = null;

  // Player kinematics & survival
  private playerPos = new THREE.Vector3(0, BASE_EYE_HEIGHT, 12.5);
  private playerVel = new THREE.Vector3();
  private playerFloorY = 0;
  private yaw = 0;
  private pitch = 0;
  private eyeHeight = BASE_EYE_HEIGHT;
  private isGrounded = true;
  private airJumpsLeft = 0;
  private isCrouching = false;
  private isSlamming = false;
  private playerHp = 100;
  private playerMaxHp = 100;
  private invulnTimer = 0;
  private damageFlash = 0;
  private damageIndicators: DamageIndicator[] = [];
  private hitMarker: HitMarkerState = { type: 'NONE', alpha: 0 };
  private screenShake = 0;

  // Weapons & shooting state
  private weapons: Record<WeaponId, WeaponRuntimeState> = createInitialWeaponsState();
  private activeWeaponId: WeaponId = 'rifle';
  private shotsSinceReload = 0;
  private fireCooldown = 0;
  private burstRemaining = 0;
  private burstTimer = 0;
  private meleeCombo = 0;
  private meleeComboResetTimer = 0;
  private adsBlend = 0;
  private isDeflecting = false;
  private aimingAtHeader = false;
  private recoilPitchOffset = 0;
  private recoilYawOffset = 0;
  private dynamicSpread = 0;
  private reloadPhase: ReloadPhase = 'IDLE';
  private reloadElapsed = 0;
  private reloadDuration = 1.8;
  private reloadIsEmpty = false;
  private holsterTimers: Partial<Record<WeaponId, number>> = {};

  // Cyberware / Chrome state
  private chrome: ChromeRuntimeState = createInitialChromeState();
  private chromeProfile: ChromeProfile = computeChromeProfile(this.chrome);
  private worldTimeScale = 1.0;
  private osTimeLeft = 0;
  private osCooldownLeft = 0;
  private auxTimeLeft = 0;
  private auxCooldownLeft = 0;
  private dashCooldownLeft = 0;
  private reflexSlowTimer = 0;
  private reflexSlowCd = 0;
  private lastBreathCd = 0;
  private secondWindWavesCd = 0;
  private adrenalineStacks = 0;
  private adrenalineDecayTimer = 0;
  private reactiveArcCd = 0;
  private visorMarkers: VisorMarker[] = [];

  // Input tracking
  private keys = new Set<string>();
  private mouseDownLeft = false;
  private mouseDownRight = false;
  private semiLocked = false;
  private wasCrouchPressed = false;

  // Stats & settings
  private stats = {
    kills: 0,
    crits: 0,
    shotsFired: 0,
    shotsHit: 0,
    deflects: 0,
    causeOfLoss: null as 'PLAYER' | 'CORE' | null,
  };
  private settings: GameSettings = {
    sensitivity: 1.0,
    fov: 76,
    muted: false,
    fpsCap: 60,
    qualityPreset: 'HIGH',
    resolutionScale: 1.0,
    shadows: true,
    reducedParticles: false,
  };

  // Scratch vectors & raycaster
  private raycaster = new THREE.Raycaster();
  private _fwd = new THREE.Vector3();
  private _right = new THREE.Vector3();
  private _up = new THREE.Vector3(0, 1, 0);
  private _muzzle = new THREE.Vector3();
  private _eject = new THREE.Vector3();
  private _proj = new THREE.Vector3();

  constructor(container: HTMLElement, onSnapshot: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.loadPersisted();

    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isSoftwareGl ? 1 : 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090f17);
    this.scene.fog = new THREE.FogExp2(0x090f17, 0.017);

    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, aspect, 0.06, 160);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // IBL environment on every device so brushed steel reflects crisply
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.72;

    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.facility = buildFacilityArena(maxAniso, this.isSoftwareGl);
    this.scene.add(this.facility.group);

    this.enemyMgr = new HypergamyEnemyManager(maxAniso);
    this.scene.add(this.enemyMgr.group);

    this.particles = new ParticlePool();
    this.scene.add(this.particles.group);

    this.viewmodel = new WeaponViewmodel();
    this.camera.add(this.viewmodel.root);
    this.rebuildViewmodel();
    this.viewmodel.root.visible = false;

    this.spawnTitleDemoEnemies();
    this.audio.setMuted(this.settings.muted);
    this.applyGraphicsSettings();

    this.bindEvents();
    this.lastTime = performance.now();
    this.lastRenderTime = this.lastTime;
    this.emitSnapshot();
    this.scheduleNextFrame();
  }

  private loadPersisted(): void {
    try {
      const bw = Number(localStorage.getItem(STORAGE_BEST_WAVE));
      if (Number.isFinite(bw) && bw >= 1) this.bestWave = Math.floor(bw);
      const raw = localStorage.getItem(STORAGE_SETTINGS);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<GameSettings>;
        if (typeof parsed.sensitivity === 'number') {
          this.settings.sensitivity = THREE.MathUtils.clamp(parsed.sensitivity, 0.25, 2.5);
        }
        if (typeof parsed.fov === 'number') {
          this.settings.fov = THREE.MathUtils.clamp(parsed.fov, 60, 100);
        }
        if (typeof parsed.muted === 'boolean') {
          this.settings.muted = parsed.muted;
        }
        if (parsed.fpsCap === 60 || parsed.fpsCap === 120 || parsed.fpsCap === 0) {
          this.settings.fpsCap = parsed.fpsCap;
        }
        if (
          parsed.qualityPreset === 'LOW' ||
          parsed.qualityPreset === 'MEDIUM' ||
          parsed.qualityPreset === 'HIGH'
        ) {
          this.settings.qualityPreset = parsed.qualityPreset;
        }
        if (typeof parsed.resolutionScale === 'number') {
          this.settings.resolutionScale = THREE.MathUtils.clamp(parsed.resolutionScale, 0.6, 1.0);
        }
        if (typeof parsed.shadows === 'boolean') {
          this.settings.shadows = parsed.shadows;
        }
        if (typeof parsed.reducedParticles === 'boolean') {
          this.settings.reducedParticles = parsed.reducedParticles;
        }
      }
    } catch {
      // Ignore storage failures
    }
  }

  private applyGraphicsSettings(): void {
    const preset = this.settings.qualityPreset;
    const maxDpr = this.isSoftwareGl ? 1 : preset === 'LOW' ? 1 : preset === 'MEDIUM' ? 1.5 : 2;
    const baseDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const effectiveDpr = Math.max(0.5, baseDpr * this.settings.resolutionScale);
    this.renderer.setPixelRatio(effectiveDpr);

    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);

    const allowShadows = this.settings.shadows && !this.isSoftwareGl;
    const shadowSize = preset === 'LOW' ? 512 : preset === 'MEDIUM' ? 1024 : 2048;
    this.renderer.shadowMap.enabled = allowShadows;
    this.facility.setQuality(allowShadows, shadowSize, preset === 'LOW');

    const maxParticles = this.settings.reducedParticles
      ? 48
      : preset === 'LOW'
        ? 60
        : preset === 'MEDIUM'
          ? 115
          : 185;
    const shellsEnabled = !this.settings.reducedParticles && preset !== 'LOW';
    this.particles.setBudget(maxParticles, shellsEnabled);

    this.scene.environmentIntensity = preset === 'LOW' ? 0.42 : preset === 'MEDIUM' ? 0.58 : 0.72;
    const nextFar = preset === 'LOW' ? 105 : preset === 'MEDIUM' ? 132 : 160;
    if (this.camera.far !== nextFar) {
      this.camera.far = nextFar;
      this.camera.updateProjectionMatrix();
    }
  }

  private savePersisted(): void {
    try {
      localStorage.setItem(STORAGE_BEST_WAVE, String(this.bestWave));
      localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(this.settings));
    } catch {
      // Ignore storage failures
    }
  }

  private spawnTitleDemoEnemies(): void {
    this.enemyMgr.clearAll(this.facility.coverNodes);
    this.enemyMgr.spawn('STANDARD', new THREE.Vector3(6.5, 0, 2), 1, true);
    this.enemyMgr.spawn('OUTLIER', new THREE.Vector3(-7.2, 0, -4), 1, true);
    this.enemyMgr.spawn('APEX', new THREE.Vector3(1.2, 0, -9.2), 1, true);
  }

  private getMaxCapacity(): number {
    return (
      BASE_CAPACITY +
      (this.wave - 1) * CAPACITY_PER_WAVE +
      (this.wings.east.unlocked ? 35 : 0) +
      this.chromeProfile.bonusCapacity
    );
  }

  private getDiscountedCost(baseCost: number): number {
    if (baseCost <= 0) return 0;
    return this.wings.south.unlocked ? Math.round(baseCost * 0.85) : baseCost;
  }

  private refreshChromeProfile(): void {
    const prevMax = this.playerMaxHp;
    this.chromeProfile = computeChromeProfile(this.chrome);
    this.playerMaxHp = Math.max(45, 100 + this.chromeProfile.maxHpBonus);
    if (this.playerMaxHp > prevMax) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + (this.playerMaxHp - prevMax));
    } else {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp);
    }
  }

  private rebuildViewmodel(): void {
    const rt = this.weapons[this.activeWeaponId];
    const stats = computeWeaponStats(this.activeWeaponId, rt.equipped, rt.bladeMod);
    this.viewmodel.build(this.activeWeaponId, rt.equipped, stats.edgeColor);
  }

  // ==========================================================
  // PUBLIC API FOR REACT SHELL
  // ==========================================================
  public deploy(): void {
    this.audio.unlock();
    this.audio.playUiClick(true);
    this.resetRunState();
    this.phase = 'PLAYING';
    this.viewmodel.root.visible = true;
    this.startWave(1);
    this.requestPointerLock();
    this.emitSnapshot();
  }

  public restart(): void {
    this.deploy();
  }

  public resume(): void {
    this.audio.unlock();
    this.audio.playUiClick(true);
    if (this.phase === 'PAUSED') {
      this.phase = this.intermissionTimer > 0 && this.enemyMgr.enemies.length === 0 && this.spawnQueue.length === 0
        ? 'INTERMISSION'
        : 'PLAYING';
    } else if (this.phase === 'ARMORY') {
      this.phase = this.intermissionTimer > 0 && this.enemyMgr.enemies.length === 0 && this.spawnQueue.length === 0
        ? 'INTERMISSION'
        : 'PLAYING';
    }
    this.requestPointerLock();
    this.emitSnapshot();
  }

  public pause(): void {
    if (this.phase === 'PLAYING' || this.phase === 'INTERMISSION') {
      this.phase = 'PAUSED';
      this.releaseInput();
      this.exitPointerLock();
      this.emitSnapshot();
    }
  }

  public openWorkbench(tab: 'ARMORY' | 'CHROME' = 'ARMORY'): void {
    if (this.phase !== 'PLAYING' && this.phase !== 'INTERMISSION' && this.phase !== 'ARMORY') return;
    this.audio.unlock();
    this.audio.playUiClick(true);
    this.workbenchTab = tab;
    this.phase = 'ARMORY';
    this.releaseInput();
    this.exitPointerLock();
    this.emitSnapshot();
  }

  public setWorkbenchTab(tab: 'ARMORY' | 'CHROME'): void {
    this.workbenchTab = tab;
    this.audio.playUiClick(true);
    this.emitSnapshot();
  }

  public startNextWave(): void {
    if (this.phase !== 'INTERMISSION' && this.phase !== 'ARMORY') return;
    this.audio.unlock();
    this.audio.playUiClick(true);
    const next = this.wave + 1;
    this.phase = 'PLAYING';
    this.intermissionTimer = 0;
    this.startWave(next);
    this.requestPointerLock();
    this.emitSnapshot();
  }

  public buyOrSelectWeapon(id: WeaponId): void {
    const rt = this.weapons[id];
    const spec = WEAPON_SPECS[id];
    if (!rt.unlocked) {
      const cost = this.getDiscountedCost(spec.cost);
      if (this.credits < cost) {
        this.audio.playUiClick(false);
        return;
      }
      this.credits -= cost;
      rt.unlocked = true;
      const stats = computeWeaponStats(id, rt.equipped, rt.bladeMod);
      rt.ammoInMag = stats.magSize;
      rt.ammoReserve = stats.maxReserve;
    }
    this.selectWeapon(id);
    this.audio.playUiClick(true);
    this.emitSnapshot();
  }

  public buyOrEquipAttachment(weaponId: WeaponId, attachmentId: AttachmentId): void {
    const rt = this.weapons[weaponId];
    if (!rt.unlocked || WEAPON_SPECS[weaponId].isMelee) return;
    const spec = ATTACHMENT_SPECS[attachmentId];
    if (!rt.ownedAttachments.includes(attachmentId)) {
      const cost = this.getDiscountedCost(spec.cost);
      if (this.credits < cost) {
        this.audio.playUiClick(false);
        return;
      }
      this.credits -= cost;
      rt.ownedAttachments.push(attachmentId);
    }
    rt.equipped = { ...rt.equipped, [spec.slot]: attachmentId };
    const newStats = computeWeaponStats(weaponId, rt.equipped, rt.bladeMod);
    if (spec.slot === 'mag') {
      rt.ammoInMag = newStats.magSize;
      rt.ammoReserve = Math.max(rt.ammoReserve, newStats.maxReserve);
    }
    if (weaponId === this.activeWeaponId) {
      this.cancelReload();
      this.rebuildViewmodel();
    }
    this.audio.playUiClick(true);
    this.emitSnapshot();
  }

  public buyOrEquipBladeMod(weaponId: WeaponId, modId: BladeEdgeModId): void {
    const rt = this.weapons[weaponId];
    if (!rt.unlocked || !WEAPON_SPECS[weaponId].isMelee) return;
    const mod = BLADE_EDGE_MODS[modId];
    if (!rt.ownedBladeMods.includes(modId)) {
      const cost = this.getDiscountedCost(mod.cost);
      if (this.credits < cost) {
        this.audio.playUiClick(false);
        return;
      }
      this.credits -= cost;
      rt.ownedBladeMods.push(modId);
    }
    rt.bladeMod = modId;
    if (weaponId === this.activeWeaponId) {
      this.rebuildViewmodel();
    }
    this.audio.playUiClick(true);
    this.emitSnapshot();
  }

  public buyOrEquipChrome(chromeId: string): void {
    const spec = CHROME_BY_ID[chromeId];
    if (!spec) return;

    const alreadyOwned = this.chrome.owned.includes(chromeId);
    if (!alreadyOwned) {
      const cost = this.getDiscountedCost(spec.cost);
      if (this.credits < cost) {
        this.audio.playUiClick(false);
        return;
      }
      this.credits -= cost;
      this.chrome.owned.push(chromeId);
    }

    // Check Neural Capacity swap delta
    const currentIdInSlot = this.chrome.equipped[spec.slot];
    if (currentIdInSlot === chromeId) {
      this.audio.playUiClick(true);
      this.emitSnapshot();
      return;
    }
    const prevCost = currentIdInSlot ? CHROME_BY_ID[currentIdInSlot]?.capacityCost ?? 0 : 0;
    const prevBonus = currentIdInSlot === 'skl_capbus' ? 40 : 0;
    const nextBonus = chromeId === 'skl_capbus' ? 40 : 0;
    const nextUsed = this.chromeProfile.usedCapacity - prevCost + spec.capacityCost;
    const nextMax = this.getMaxCapacity() - prevBonus + nextBonus;

    if (nextUsed > nextMax) {
      this.audio.playUiClick(false);
      this.setKillFeed('CAPACITY EXCEEDED — UNLOCK EAST WING OR UNEQUIP A SLOT');
      this.emitSnapshot();
      return;
    }

    this.chrome.equipped = { ...this.chrome.equipped, [spec.slot]: chromeId };
    this.refreshChromeProfile();
    this.osCooldownLeft = Math.min(this.osCooldownLeft, this.chromeProfile.osCooldown);
    this.auxCooldownLeft = Math.min(this.auxCooldownLeft, this.chromeProfile.auxCooldown);
    this.audio.playUiClick(true);
    this.emitSnapshot();
  }

  public unequipChromeSlot(slot: ChromeSlot): void {
    const currentId = this.chrome.equipped[slot];
    if (!currentId) return;
    // Prevent unequipping Bionic Capacity Bus if remaining gear exceeds lower cap
    if (currentId === 'skl_capbus') {
      const nextMax = this.getMaxCapacity() - 40;
      if (this.chromeProfile.usedCapacity > nextMax) {
        this.audio.playUiClick(false);
        this.setKillFeed('UNEQUIP OTHER CHROME BEFORE REMOVING CAPACITY BUS');
        this.emitSnapshot();
        return;
      }
    }
    const next = { ...this.chrome.equipped };
    delete next[slot];
    this.chrome.equipped = next;
    this.refreshChromeProfile();
    this.audio.playUiClick(true);
    this.emitSnapshot();
  }

  public repairCore(): void {
    const cost = this.getDiscountedCost(120);
    if (this.coreIntegrity >= 100 || this.credits < cost) {
      this.audio.playUiClick(false);
      return;
    }
    this.credits -= cost;
    this.coreIntegrity = Math.min(100, this.coreIntegrity + 25);
    this.audio.playUiClick(true);
    this.emitSnapshot();
  }

  public refillAllAmmo(): void {
    const cost = this.getDiscountedCost(90);
    if (this.credits < cost) {
      this.audio.playUiClick(false);
      return;
    }
    this.credits -= cost;
    this.doRefillAllAmmo();
    this.audio.playUiClick(true);
    this.emitSnapshot();
  }

  private doRefillAllAmmo(): void {
    for (const id of WEAPON_ORDER) {
      const rt = this.weapons[id];
      if (!rt.unlocked || WEAPON_SPECS[id].isMelee) continue;
      const st = computeWeaponStats(id, rt.equipped, rt.bladeMod);
      rt.ammoInMag = st.magSize;
      rt.ammoReserve = st.maxReserve;
    }
    this.shotsSinceReload = 0;
  }

  public healPlayer(): void {
    const cost = this.getDiscountedCost(80);
    if (this.playerHp >= this.playerMaxHp || this.credits < cost) {
      this.audio.playUiClick(false);
      return;
    }
    this.credits -= cost;
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 45);
    this.audio.playUiClick(true);
    this.emitSnapshot();
  }

  public updateSettings(patch: Partial<GameSettings>): void {
    const next = { ...this.settings, ...patch };
    // Auto-apply sensible defaults when switching overall preset
    if (patch.qualityPreset && patch.qualityPreset !== this.settings.qualityPreset) {
      if (patch.qualityPreset === 'LOW') {
        next.shadows = false;
        next.reducedParticles = true;
        next.resolutionScale = 0.75;
      } else if (patch.qualityPreset === 'MEDIUM') {
        next.shadows = true;
        next.reducedParticles = false;
        next.resolutionScale = 0.9;
      } else {
        next.shadows = true;
        next.reducedParticles = false;
        next.resolutionScale = 1.0;
      }
    }
    this.settings = next;
    this.audio.setMuted(this.settings.muted);
    if (
      patch.qualityPreset !== undefined ||
      patch.resolutionScale !== undefined ||
      patch.shadows !== undefined ||
      patch.reducedParticles !== undefined
    ) {
      this.applyGraphicsSettings();
    }
    this.savePersisted();
    this.emitSnapshot();
  }

  public toggleMute(): void {
    this.updateSettings({ muted: !this.settings.muted });
  }

  public requestPointerLock(): void {
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Ignore iframe lock errors
    }
  }

  private exitPointerLock(): void {
    try {
      if (document.pointerLockElement) document.exitPointerLock?.();
    } catch {
      // Ignore
    }
  }

  private releaseInput(): void {
    this.keys.clear();
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.semiLocked = false;
    this.isDeflecting = false;
  }

  private resetRunState(): void {
    this.wave = 1;
    this.coreIntegrity = 100;
    this.coreAttackTimer = 0;
    this.credits = STARTING_CREDITS;
    this.wings = createInitialWingsState();
    this.facility.resetWings();
    this.ammoCrateReady = true;
    this.interactPrompt = null;

    this.weapons = createInitialWeaponsState();
    this.activeWeaponId = 'rifle';
    this.shotsSinceReload = 0;
    this.holsterTimers = {};

    this.chrome = createInitialChromeState();
    this.refreshChromeProfile();
    this.playerMaxHp = 100;
    this.playerHp = 100;
    this.worldTimeScale = 1;
    this.osTimeLeft = 0;
    this.osCooldownLeft = 0;
    this.auxTimeLeft = 0;
    this.auxCooldownLeft = 0;
    this.dashCooldownLeft = 0;
    this.reflexSlowTimer = 0;
    this.reflexSlowCd = 0;
    this.lastBreathCd = 0;
    this.secondWindWavesCd = 0;
    this.adrenalineStacks = 0;
    this.adrenalineDecayTimer = 0;
    this.reactiveArcCd = 0;
    this.visorMarkers = [];

    this.playerPos.set(0, BASE_EYE_HEIGHT, 12.5);
    this.playerVel.set(0, 0, 0);
    this.playerFloorY = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.eyeHeight = BASE_EYE_HEIGHT;
    this.isGrounded = true;
    this.isCrouching = false;
    this.isSlamming = false;
    this.invulnTimer = 0;
    this.damageFlash = 0;
    this.damageIndicators = [];
    this.hitMarker = { type: 'NONE', alpha: 0 };
    this.screenShake = 0;
    this.adsBlend = 0;
    this.isDeflecting = false;
    this.burstRemaining = 0;
    this.cancelReload();
    this.lastWaveBonus = null;
    this.killFeedText = null;
    this.killFeedTimer = 0;

    this.stats = {
      kills: 0,
      crits: 0,
      shotsFired: 0,
      shotsHit: 0,
      deflects: 0,
      causeOfLoss: null,
    };

    this.enemyMgr.clearAll(this.facility.coverNodes);
    this.rebuildViewmodel();
    this.viewmodel.triggerEquip();
  }

  private startWave(waveNum: number): void {
    this.wave = waveNum;
    if (this.wave > this.bestWave) {
      this.bestWave = this.wave;
      this.savePersisted();
    }
    this.ammoCrateReady = true;
    if (this.secondWindWavesCd > 0) this.secondWindWavesCd--;

    const total = Math.round(5 + waveNum * 2.4);
    const queue: EnemyArchetype[] = [];
    for (let i = 0; i < total; i++) {
      const r = Math.random();
      if (waveNum >= 3 && r < Math.min(0.28, 0.08 + (waveNum - 3) * 0.04)) {
        queue.push('APEX');
      } else if (waveNum >= 2 && r < 0.48) {
        queue.push('OUTLIER');
      } else {
        queue.push('STANDARD');
      }
    }
    this.spawnQueue = queue;
    this.enemiesTotalInWave = queue.length;
    this.spawnTimer = 0.55;
    this.waveBanner = `WAVE ${String(waveNum).padStart(2, '0')} // BREACH DETECTED`;
    this.waveBannerTimer = 2.8;
    this.audio.playWaveStart();
  }

  private pickSpawnPoint(): THREE.Vector3 {
    const pts = [...this.facility.baseSpawnPoints];
    (['north', 'east', 'south', 'west'] as WingId[]).forEach((id) => {
      if (this.wings[id].unlocked) {
        pts.push(...this.facility.wingSpawnPoints[id]);
      }
    });
    return pts[Math.floor(Math.random() * pts.length)].clone();
  }

  private setKillFeed(text: string): void {
    this.killFeedText = text;
    this.killFeedTimer = 2.4;
  }

  // ==========================================================
  // WEAPON SWITCHING, RELOADING, ABILITIES & INTERACTION
  // ==========================================================
  private selectWeapon(id: WeaponId): void {
    if (!this.weapons[id].unlocked || id === this.activeWeaponId) return;
    // Start holster auto-reload timer for the weapon being stowed
    if (this.chromeProfile.hasAutoHolsterReload && !WEAPON_SPECS[this.activeWeaponId].isMelee) {
      this.holsterTimers[this.activeWeaponId] = 1.8;
    }
    this.activeWeaponId = id;
    delete this.holsterTimers[id];
    this.burstRemaining = 0;
    this.shotsSinceReload = 0;
    this.cancelReload();
    this.rebuildViewmodel();
    this.viewmodel.triggerEquip();
    this.audio.playWeaponSwap();
  }

  private cycleWeapon(delta: number): void {
    const unlocked = WEAPON_ORDER.filter((id) => this.weapons[id].unlocked);
    if (unlocked.length <= 1) return;
    const idx = unlocked.indexOf(this.activeWeaponId);
    const nextIdx = (idx + (delta > 0 ? 1 : -1) + unlocked.length) % unlocked.length;
    this.selectWeapon(unlocked[nextIdx]);
  }

  private startReload(): void {
    if (this.reloadPhase !== 'IDLE') return;
    const spec = WEAPON_SPECS[this.activeWeaponId];
    if (spec.isMelee) return;
    const rt = this.weapons[this.activeWeaponId];
    const stats = computeWeaponStats(this.activeWeaponId, rt.equipped, rt.bladeMod);
    if (rt.ammoInMag >= stats.magSize || rt.ammoReserve <= 0) return;

    this.burstRemaining = 0;
    this.reloadIsEmpty = rt.ammoInMag === 0;
    const baseDur = this.reloadIsEmpty ? stats.emptyReloadTime : stats.reloadTime;
    this.reloadDuration = Math.max(0.38, baseDur / this.chromeProfile.reloadSpeedMult);
    this.reloadElapsed = 0;
    this.reloadPhase = 'MAG_OUT';
    this.audio.playReloadStep('MAG_OUT');

    // Notify nearby Hypergamies so they break cover and surge!
    const surgeRadius = this.chromeProfile.hasSilentSteps ? 15 : 32;
    const surged = this.enemyMgr.notifyPlayerReload(
      this.playerPos,
      this.facility.coverNodes,
      surgeRadius,
    );
    if (surged > 0) {
      this.audio.playEnemySurgeChirp();
    }

    // Reload Time-Warp implant slows world time during reload
    if (this.chromeProfile.hasReloadTimeWarp) {
      this.reflexSlowTimer = Math.max(this.reflexSlowTimer, Math.min(2.2, this.reloadDuration));
    }
  }

  private cancelReload(): void {
    this.reloadPhase = 'IDLE';
    this.reloadElapsed = 0;
  }

  private triggerOsAbility(): void {
    const kind = this.chromeProfile.osActive;
    if (kind === 'NONE' || this.osCooldownLeft > 0 || this.osTimeLeft > 0) return;

    this.osCooldownLeft = this.chromeProfile.osCooldown;
    if (kind === 'CHRONO_MK2') {
      this.osTimeLeft = this.chromeProfile.osDuration;
      this.audio.playChronoStart(false);
      this.setKillFeed('CHRONO-SPINE MK.II ENGAGED // 0.45x TIME');
    } else if (kind === 'TACHYON') {
      this.osTimeLeft = this.chromeProfile.osDuration;
      this.audio.playChronoStart(true);
      this.setKillFeed('APEX TACHYON SPINE ENGAGED // 0.22x TIME');
    } else if (kind === 'FURY') {
      this.osTimeLeft = this.chromeProfile.osDuration;
      this.audio.playFuryRoar();
      this.setKillFeed('ADRENAL FURY CORE // +85% MELEE & 55% RESIST');
    } else if (kind === 'EMP') {
      this.osTimeLeft = 0.5;
      this.audio.playEmpBlast();
      this.particles.spawnShockwaveRing(
        new THREE.Vector3(this.playerPos.x, this.playerFloorY + 0.3, this.playerPos.z),
        18,
        0x38bdf8,
        0.55,
      );
      this.screenShake = Math.max(this.screenShake, 0.35);
      const targets = this.enemyMgr.getEnemiesInRadius(this.playerPos, 18);
      for (const e of [...targets]) {
        this.enemyMgr.applyStun(e.id, 3.6);
        this.particles.spawnLightningArc(
          new THREE.Vector3(this.playerPos.x, this.playerPos.y - 0.35, this.playerPos.z),
          new THREE.Vector3(e.pos.x, e.pos.y + 1.4, e.pos.z),
        );
        this.damageEnemyWithEffects(
          e.id,
          Math.round(45 * this.chromeProfile.damageMult),
          false,
          new THREE.Vector3(e.pos.x - this.playerPos.x, 0, e.pos.z - this.playerPos.z).normalize(),
          new THREE.Vector3(e.pos.x, e.pos.y + 1.4, e.pos.z),
          false,
          true,
        );
      }
      this.setKillFeed(`SYNAPSE EMP DISCHARGE // ${targets.length} STUNNED`);
    }
  }

  private triggerAuxAbility(): void {
    const kind = this.chromeProfile.auxActive;
    if (kind === 'NONE' || this.auxCooldownLeft > 0 || this.auxTimeLeft > 0) return;

    this.auxCooldownLeft = this.chromeProfile.auxCooldown;
    if (kind === 'CLOAK') {
      this.auxTimeLeft = this.chromeProfile.auxDuration;
      this.audio.playCloakShimmer();
      this.setKillFeed('PHASE-CLOAK WEAVE ACTIVE // +135% AMBUSH HIT');
    } else if (kind === 'STATIC_NOVA') {
      this.auxTimeLeft = 0.45;
      this.audio.playEmpBlast();
      this.particles.spawnShockwaveRing(
        new THREE.Vector3(this.playerPos.x, this.playerFloorY + 0.35, this.playerPos.z),
        10.5,
        0x22d3ee,
        0.42,
      );
      const targets = this.enemyMgr.getEnemiesInRadius(this.playerPos, 10.5);
      for (const e of [...targets]) {
        this.enemyMgr.applyStun(e.id, 2.0);
        this.particles.spawnLightningArc(
          new THREE.Vector3(this.playerPos.x, this.playerPos.y - 0.3, this.playerPos.z),
          new THREE.Vector3(e.pos.x, e.pos.y + 1.4, e.pos.z),
        );
        this.damageEnemyWithEffects(
          e.id,
          Math.round(60 * this.chromeProfile.damageMult),
          false,
          new THREE.Vector3(e.pos.x - this.playerPos.x, 0, e.pos.z - this.playerPos.z).normalize(),
          new THREE.Vector3(e.pos.x, e.pos.y + 1.4, e.pos.z),
          false,
          true,
        );
      }
      this.setKillFeed(`STATIC DISCHARGE NOVA // ${targets.length} HIT`);
    }
  }

  private triggerDash(): void {
    if (!this.chromeProfile.hasThrusterDash || this.dashCooldownLeft > 0) return;
    this.dashCooldownLeft = 2.6 * this.chromeProfile.cooldownMult;
    this.invulnTimer = Math.max(this.invulnTimer, 0.24);

    // Move along held WASD direction or forward if none
    const moveFwd = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
    const moveRight = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    this._fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const dir = new THREE.Vector3();
    if (moveFwd !== 0 || moveRight !== 0) {
      dir.addScaledVector(this._fwd, moveFwd).addScaledVector(this._right, moveRight).normalize();
    } else {
      dir.copy(this._fwd);
    }

    this.playerVel.x = dir.x * 22;
    this.playerVel.z = dir.z * 22;
    this.audio.playDash();

    if (this.chromeProfile.hasReflexDodgeSlow && this.reflexSlowCd <= 0) {
      this.reflexSlowTimer = Math.max(this.reflexSlowTimer, 2.0);
      this.reflexSlowCd = 6.5 * this.chromeProfile.cooldownMult;
      this.audio.playChronoStart(false);
    }
  }

  private updateInteractPrompt(): void {
    this.interactPrompt = null;
    if (this.phase !== 'PLAYING' && this.phase !== 'INTERMISSION') return;

    // 1. Nearby locked blast doors
    for (const d of this.facility.doors) {
      if (this.wings[d.wingId].unlocked) continue;
      const dist = Math.hypot(this.playerPos.x - d.pos.x, this.playerPos.z - d.pos.z);
      if (dist < 4.6) {
        this.interactPrompt = {
          key: 'E',
          label: `UNLOCK ${d.name}`,
          sublabel: d.perkLabel,
          cost: d.cost,
          canAfford: this.credits >= d.cost,
          kind: 'DOOR',
          targetId: d.wingId,
        };
        return;
      }
    }

    // 2. East Wing Ripper Bench (open Chrome Rig anytime!)
    if (this.wings.east.unlocked) {
      const dist = Math.hypot(
        this.playerPos.x - this.facility.ripperBenchPos.x,
        this.playerPos.z - this.facility.ripperBenchPos.z,
      );
      if (dist < 3.6) {
        this.interactPrompt = {
          key: 'E',
          label: 'CHROME RIPPER BENCH',
          sublabel: 'Open Implant Rig immediately',
          canAfford: true,
          kind: 'RIPPER_BENCH',
          targetId: 'east_bench',
        };
        return;
      }
    }

    // 3. South Wing Free Ammo Crate (once per wave)
    if (this.wings.south.unlocked) {
      const dist = Math.hypot(
        this.playerPos.x - this.facility.ammoCratePos.x,
        this.playerPos.z - this.facility.ammoCratePos.z,
      );
      if (dist < 3.6) {
        this.interactPrompt = {
          key: 'E',
          label: this.ammoCrateReady ? 'CLAIM CRYO AMMO CRATE' : 'AMMO CRATE DEPLETED',
          sublabel: this.ammoCrateReady
            ? 'Free full refill for all unlocked weapons'
            : 'Restocks automatically next wave',
          canAfford: this.ammoCrateReady,
          kind: 'AMMO_CRATE',
          targetId: 'south_crate',
        };
      }
    }
  }

  private triggerInteract(): void {
    this.updateInteractPrompt();
    const p = this.interactPrompt;
    if (!p) return;

    if (p.kind === 'DOOR') {
      const wingId = p.targetId as WingId;
      const w = this.wings[wingId];
      if (w.unlocked) return;
      if (this.credits < w.cost) {
        this.audio.playUiClick(false);
        this.setKillFeed(`NEED ${w.cost} CR TO UNLOCK ${w.name}`);
        return;
      }
      this.credits -= w.cost;
      w.unlocked = true;
      this.facility.unlockWing(wingId);
      this.audio.playDoorUnlock();
      this.setKillFeed(`SECTOR OPENED: ${w.name} // ${w.perkLabel.toUpperCase()}`);
      this.emitSnapshot();
    } else if (p.kind === 'RIPPER_BENCH') {
      this.openWorkbench('CHROME');
    } else if (p.kind === 'AMMO_CRATE') {
      if (!this.ammoCrateReady) {
        this.audio.playUiClick(false);
        return;
      }
      this.ammoCrateReady = false;
      this.doRefillAllAmmo();
      this.audio.playUiClick(true);
      this.setKillFeed('CRYO AMMO CRATE CLAIMED // ALL WEAPONS REFILLED');
      this.emitSnapshot();
    }
  }

  // ==========================================================
  // FIRING, MELEE CLEAVE, RAILGUN & DAMAGE PIPELINE
  // ==========================================================
  private tryFireWeapon(): void {
    const spec = WEAPON_SPECS[this.activeWeaponId];
    const rt = this.weapons[this.activeWeaponId];
    const stats = computeWeaponStats(this.activeWeaponId, rt.equipped, rt.bladeMod);

    if (spec.isMelee) {
      this.executeMeleeSlash(spec, stats);
      return;
    }

    if (this.reloadPhase !== 'IDLE') return;
    if (rt.ammoInMag <= 0) {
      this.audio.playDryFire();
      this.semiLocked = true;
      if (rt.ammoReserve > 0) this.startReload();
      return;
    }

    if (spec.fireMode === 'BURST') {
      this.fireSingleRound();
      this.burstRemaining = Math.max(0, (spec.burstCount ?? 3) - 1);
      this.burstTimer = 0.062;
      this.fireCooldown = 60 / stats.rpm;
      this.semiLocked = true;
      return;
    }

    this.fireSingleRound();
    this.fireCooldown = 60 / stats.rpm;
    if (spec.fireMode === 'SEMI' || spec.fireMode === 'RAIL') {
      this.semiLocked = true;
    }
  }

  private executeMeleeSlash(
    spec: (typeof WEAPON_SPECS)[WeaponId],
    stats: ReturnType<typeof computeWeaponStats>,
  ): void {
    const furyActive = this.chromeProfile.osActive === 'FURY' && this.osTimeLeft > 0;
    const speedMult = this.chromeProfile.meleeSpeedMult * (furyActive ? 1.35 : 1.0);
    const cd = 60 / Math.max(30, stats.rpm * speedMult);
    this.fireCooldown = cd;
    this.viewmodel.triggerMeleeSlash(this.meleeCombo, Math.min(0.28, cd * 0.9));
    this.meleeCombo = (this.meleeCombo + 1) % 3;
    this.meleeComboResetTimer = 1.2;
    this.audio.playBladeSlash(this.activeWeaponId === 'twinblades');

    // Forward lunge toward camera horizontal facing
    const lunge = (spec.meleeLunge ?? 6.5) * (1 + this.chromeProfile.meleeLungeBonus);
    this.camera.getWorldDirection(this._fwd);
    const flatFwd = new THREE.Vector3(this._fwd.x, 0, this._fwd.z).normalize();
    this.playerVel.x += flatFwd.x * lunge * 0.72;
    this.playerVel.z += flatFwd.z * lunge * 0.72;

    const range = (spec.meleeRange ?? 3.6) + (furyActive ? 0.5 : 0);
    const minDot = (spec.meleeArcDot ?? 0.35) - this.chromeProfile.meleeArcBonus;
    const isAmbush = this.chromeProfile.auxActive === 'CLOAK' && this.auxTimeLeft > 0;

    let hitAny = false;
    const candidates = this.enemyMgr.getEnemiesInRadius(this.playerPos, range + 0.7);
    for (const e of [...candidates]) {
      const toE = new THREE.Vector3(
        e.pos.x - this.playerPos.x,
        0,
        e.pos.z - this.playerPos.z,
      );
      const dist = toE.length();
      if (dist > range + 0.55) continue;
      if (dist > 0.05) {
        toE.divideScalar(dist);
        if (toE.dot(flatFwd) < minDot) continue;
      }

      hitAny = true;
      const isCrit = this.pitch > 0.04 || this.meleeCombo === 0;
      let dmg =
        stats.damage *
        this.chromeProfile.damageMult *
        this.chromeProfile.meleeDamageMult *
        (furyActive ? 1.85 : 1.0) *
        (1 + this.adrenalineStacks * 0.08);
      if (isCrit) {
        dmg *=
          stats.critMultiplier +
          this.chromeProfile.critMultBonus +
          (this.worldTimeScale < 0.9 ? this.chromeProfile.chronoSlowCritBonus : 0);
      }
      if (isAmbush) dmg *= 2.35;

      const hitPos = new THREE.Vector3(e.pos.x, e.pos.y + 1.45, e.pos.z);
      this.particles.spawnImpactSparks(hitPos, flatFwd.clone().negate(), isCrit ? 9 : 6, isCrit, stats.shockChain);

      this.damageEnemyWithEffects(
        e.id,
        Math.round(dmg),
        isCrit,
        flatFwd,
        hitPos,
        true,
        false,
      );

      if (stats.lifestealBonus > 0) {
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + stats.lifestealBonus);
      }

      if (stats.shockChain) {
        this.chainLightningFrom(hitPos, e.id, 1 + this.chromeProfile.extraArcTargets, Math.round(dmg * 0.42));
      }
    }

    if (hitAny && isAmbush) {
      this.auxTimeLeft = 0;
      this.setKillFeed('PHANTOM AMBUSH EXECUTION!');
    }
  }

  private fireSingleRound(): void {
    const spec = WEAPON_SPECS[this.activeWeaponId];
    const rt = this.weapons[this.activeWeaponId];
    const stats = computeWeaponStats(this.activeWeaponId, rt.equipped, rt.bladeMod);
    if (rt.ammoInMag <= 0) return;

    rt.ammoInMag--;
    this.shotsSinceReload++;
    this.stats.shotsFired++;

    if (spec.fireMode === 'RAIL') {
      this.audio.playRailgunShot();
    } else {
      this.audio.playGunshot(this.activeWeaponId, stats.suppressed);
    }

    const recMult = this.chromeProfile.recoilMult * (this.isCrouching ? 0.78 : 1.0);
    const pitchKick = stats.recoilPitch * recMult * (0.85 + Math.random() * 0.3);
    const yawKick = stats.recoilYaw * recMult * (Math.random() - 0.5) * 2;
    this.recoilPitchOffset += pitchKick;
    this.recoilYawOffset += yawKick;
    this.pitch = THREE.MathUtils.clamp(this.pitch + pitchKick * 0.45, -1.45, 1.45);
    this.yaw += yawKick * 0.35;
    this.dynamicSpread = Math.min(0.08, this.dynamicSpread + stats.recoilPitch * 0.35);
    this.screenShake = Math.max(this.screenShake, spec.heavyImpact ? 0.16 : 0.055);

    this.viewmodel.triggerShot(stats.recoilKickZ * recMult, pitchKick, stats.suppressed);
    this.viewmodel.getMuzzleWorldPosition(this._muzzle);

    if (spec.audioProfile.shellPitch > 0 && this.activeWeaponId !== 'revolver') {
      this.viewmodel.getEjectWorldPosition(this._eject);
      this._right.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
      this.particles.spawnShellCasing(this._eject, this._right, this._up);
    }

    const baseSpread = THREE.MathUtils.lerp(
      stats.hipSpread * this.chromeProfile.hipSpreadMult,
      stats.adsSpread,
      this.adsBlend,
    );
    const totalSpread = (baseSpread + this.dynamicSpread * (1 - this.adsBlend * 0.65)) * (this.isCrouching ? 0.78 : 1);

    const enemyMeshes = this.enemyMgr.getAllHitMeshes();
    const isAmbush = this.chromeProfile.auxActive === 'CLOAK' && this.auxTimeLeft > 0;
    const isFirstStrike =
      this.chromeProfile.firstStrikeBonus > 0 && this.shotsSinceReload <= 2;

    let hitAnyEnemy = false;

    for (let p = 0; p < stats.pellets; p++) {
      this.camera.getWorldDirection(this._fwd);
      if (totalSpread > 0.0001) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.sqrt(Math.random()) * totalSpread;
        this._right.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
        const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
        this._fwd
          .addScaledVector(this._right, Math.cos(ang) * rad)
          .addScaledVector(camUp, Math.sin(ang) * rad)
          .normalize();
      }

      this.raycaster.set(this.camera.position, this._fwd);
      this.raycaster.far = spec.range;

      const wallHits = this.raycaster.intersectObjects(this.facility.raycastMeshes, false);
      let wallDist = spec.range;
      let wallHitPoint: THREE.Vector3 | null = null;
      let wallNormal = this._fwd.clone().negate();
      for (const wh of wallHits) {
        // Skip unlocked sliding blast doors that moved out of the way (Three raycasts current transform automatically)
        wallDist = wh.distance;
        wallHitPoint = wh.point.clone();
        if (wh.face) wallNormal = wh.face.normal.clone();
        break;
      }

      const enemyHits = this.raycaster.intersectObjects(enemyMeshes, false);

      if (spec.piercing) {
        // Piercing Railgun: hit EVERY distinct enemy along the beam up to wallDist!
        const hitIds = new Set<number>();
        const endPt = wallHitPoint ?? this.camera.position.clone().addScaledVector(this._fwd, spec.range);
        this.particles.spawnRailBeam(this._muzzle, endPt, 0x22d3ee);
        if (wallHitPoint) {
          this.particles.spawnImpactSparks(wallHitPoint, wallNormal, 8, false, true);
        }
        for (const eh of enemyHits) {
          if (eh.distance > wallDist) break;
          const enemyId = eh.object.userData.enemyId as number | undefined;
          if (!enemyId || hitIds.has(enemyId)) continue;
          hitIds.add(enemyId);
          hitAnyEnemy = true;
          const isCrit = Boolean(eh.object.userData.isCrit);
          const dmg = this.computeShotDamage(spec, stats, isCrit, isAmbush, isFirstStrike);
          this.particles.spawnImpactSparks(eh.point, this._fwd.clone().negate(), 10, isCrit, true);
          this.damageEnemyWithEffects(enemyId, dmg, isCrit, this._fwd, eh.point, false, false);
        }
        continue;
      }

      // Standard single-hit projectile ray
      const firstEnemy = enemyHits.find((h) => h.distance < wallDist);
      if (firstEnemy && firstEnemy.object.userData.enemyId) {
        hitAnyEnemy = true;
        const enemyId = firstEnemy.object.userData.enemyId as number;
        const isCrit = Boolean(firstEnemy.object.userData.isCrit);
        const dmg = this.computeShotDamage(spec, stats, isCrit, isAmbush, isFirstStrike);

        this.particles.spawnTracer(this._muzzle, firstEnemy.point, stats.suppressed);
        this.particles.spawnImpactSparks(
          firstEnemy.point,
          this._fwd.clone().negate(),
          isCrit ? 8 : 5,
          isCrit,
        );
        this.damageEnemyWithEffects(enemyId, dmg, isCrit, this._fwd, firstEnemy.point, false, false);

        // Ricochet Trajectory Eye: crits bounce to another enemy within 12m!
        if (isCrit && this.chromeProfile.hasRicochetCrit) {
          this.tryRicochetFrom(firstEnemy.point, enemyId, Math.round(dmg * 0.65));
        }
      } else {
        const endPt = wallHitPoint ?? this.camera.position.clone().addScaledVector(this._fwd, spec.range);
        this.particles.spawnTracer(this._muzzle, endPt, stats.suppressed);
        if (wallHitPoint && p % 2 === 0) {
          this.particles.spawnImpactSparks(wallHitPoint, wallNormal, 3, false);
        }
      }
    }

    if (hitAnyEnemy) {
      this.stats.shotsHit++;
      if (isAmbush) {
        this.auxTimeLeft = 0;
        this.setKillFeed('PHANTOM AMBUSH CRITICAL!');
      }
    }

    if (rt.ammoInMag === 0 && rt.ammoReserve > 0) {
      this.startReload();
    }
  }

  private computeShotDamage(
    spec: (typeof WEAPON_SPECS)[WeaponId],
    stats: ReturnType<typeof computeWeaponStats>,
    isCrit: boolean,
    isAmbush: boolean,
    isFirstStrike: boolean,
  ): number {
    let dmg =
      stats.damage *
      this.chromeProfile.damageMult *
      (1 + this.adrenalineStacks * 0.08);
    if (isFirstStrike) dmg *= 1 + this.chromeProfile.firstStrikeBonus;
    if (isCrit) {
      let cMult = stats.critMultiplier + this.chromeProfile.critMultBonus;
      if (spec.isPistolClass) cMult += this.chromeProfile.pistolCritBonus;
      if (this.worldTimeScale < 0.9) cMult += this.chromeProfile.chronoSlowCritBonus;
      dmg *= cMult;
    }
    if (isAmbush) dmg *= 2.35;
    return Math.round(dmg);
  }

  private tryRicochetFrom(origin: THREE.Vector3, excludeId: number, dmg: number): void {
    let best: HypergamyEnemy | null = null;
    let bestD = 12.5;
    for (const e of this.enemyMgr.enemies) {
      if (e.isDemo || e.id === excludeId) continue;
      const d = e.pos.distanceTo(origin);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    if (!best) return;
    const dst = new THREE.Vector3(best.pos.x, best.pos.y + 1.45, best.pos.z);
    this.particles.spawnRicochetBeam(origin, dst);
    this.particles.spawnImpactSparks(dst, new THREE.Vector3(0, 1, 0), 6, true);
    this.damageEnemyWithEffects(
      best.id,
      dmg,
      false,
      dst.clone().sub(origin).normalize(),
      dst,
      false,
      false,
    );
  }

  private chainLightningFrom(
    origin: THREE.Vector3,
    excludeId: number,
    maxTargets: number,
    dmg: number,
  ): void {
    const nearby = this.enemyMgr
      .getEnemiesInRadius(origin, 9.5)
      .filter((e) => e.id !== excludeId)
      .slice(0, maxTargets);
    if (nearby.length === 0) return;
    this.audio.playArcZap();
    for (const e of nearby) {
      const dst = new THREE.Vector3(e.pos.x, e.pos.y + 1.4, e.pos.z);
      this.particles.spawnLightningArc(origin, dst);
      this.enemyMgr.applyStun(e.id, 0.7);
      this.damageEnemyWithEffects(
        e.id,
        dmg,
        false,
        dst.clone().sub(origin).normalize(),
        dst,
        false,
        true,
      );
    }
  }

  private damageEnemyWithEffects(
    enemyId: number,
    damage: number,
    isCrit: boolean,
    knockDir: THREE.Vector3,
    hitPos: THREE.Vector3,
    isMelee: boolean,
    isArc: boolean,
  ): void {
    const res = this.enemyMgr.applyDamage(
      enemyId,
      damage,
      isCrit,
      knockDir,
      this.facility.coverNodes,
    );
    if (!res.enemy) return;

    if (isCrit) {
      this.stats.crits++;
      if (this.osTimeLeft > 0 && this.chromeProfile.critExtendsOs > 0) {
        this.osTimeLeft = Math.min(
          this.chromeProfile.osDuration + 4,
          this.osTimeLeft + this.chromeProfile.critExtendsOs,
        );
      }
    }

    if (res.killed) {
      this.stats.kills++;
      const bonusMult = this.wings.north.unlocked ? 1.25 : 1.0;
      const critBonus = isCrit ? 15 : 0;
      const awarded = Math.round((res.enemy.creditReward + critBonus) * bonusMult);
      this.credits += awarded;

      this.particles.spawnMonolithShatter(hitPos);
      this.audio.playEnemyShatter();
      this.audio.playHitMarker('KILL');
      this.hitMarker = { type: 'KILL', alpha: 1.0 };
      this.setKillFeed(
        `${res.enemy.label} CONTAINED +${awarded} CR${isCrit ? ' [HEADER CRIT]' : ''}`,
      );

      // Kill-triggered Cyberware hooks
      if (this.chromeProfile.hasVampiricPump) {
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 14);
      }
      if (this.chromeProfile.osActive === 'FURY' && this.osTimeLeft > 0) {
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 15);
      }
      if (this.chromeProfile.killExtendsOs > 0 && this.osTimeLeft > 0) {
        this.osTimeLeft = Math.min(
          this.chromeProfile.osDuration + 6,
          this.osTimeLeft + this.chromeProfile.killExtendsOs,
        );
      }
      if (this.chromeProfile.killCooldownRefund > 0) {
        this.osCooldownLeft = Math.max(
          0,
          this.osCooldownLeft - this.chromeProfile.osCooldown * this.chromeProfile.killCooldownRefund,
        );
        this.auxCooldownLeft = Math.max(
          0,
          this.auxCooldownLeft - this.chromeProfile.auxCooldown * this.chromeProfile.killCooldownRefund,
        );
      }
      if (this.chromeProfile.hasAdrenalineValve) {
        this.adrenalineStacks = Math.min(3, this.adrenalineStacks + 1);
        this.adrenalineDecayTimer = 5.5;
      }
      if (isMelee && this.chromeProfile.bladeKillResetsDash) {
        this.dashCooldownLeft = 0;
      }
    } else if (!isArc) {
      this.audio.playHitMarker(isCrit ? 'CRIT' : 'BODY');
      this.hitMarker = { type: isCrit ? 'CRIT' : 'BODY', alpha: 1.0 };
    }
  }

  private handlePlayerHit(rawDamage: number, sourcePos: THREE.Vector3): void {
    if (this.phase !== 'PLAYING' || this.invulnTimer > 0) return;
    const furyResist =
      this.chromeProfile.osActive === 'FURY' && this.osTimeLeft > 0 ? 0.55 : 0;
    const totalResist = Math.min(0.78, this.chromeProfile.damageResist + furyResist);
    const dmg = Math.max(1, Math.round(rawDamage * (1 - totalResist)));

    this.playerHp = Math.max(0, this.playerHp - dmg);
    this.damageFlash = Math.min(1, this.damageFlash + 0.65);
    this.screenShake = Math.max(this.screenShake, 0.14);
    this.audio.playPlayerHit();

    // Directional indicator angle relative to player yaw
    const dx = sourcePos.x - this.playerPos.x;
    const dz = sourcePos.z - this.playerPos.z;
    const worldAngle = Math.atan2(dx, -dz);
    this.damageIndicators.push({ angle: worldAngle + this.yaw, alpha: 1.0 });

    // Reactive Arc-Weave zaps nearby foes when hit
    if (this.chromeProfile.hasReactiveArc && this.reactiveArcCd <= 0) {
      this.reactiveArcCd = 2.6;
      this.chainLightningFrom(
        new THREE.Vector3(this.playerPos.x, this.playerPos.y - 0.3, this.playerPos.z),
        -1,
        2 + this.chromeProfile.extraArcTargets,
        34,
      );
    }

    // Last-Breath Stasis slow-mo when dropping below 28 HP
    if (
      this.playerHp > 0 &&
      this.playerHp < 28 &&
      this.chromeProfile.hasLastBreathStasis &&
      this.lastBreathCd <= 0
    ) {
      this.reflexSlowTimer = Math.max(this.reflexSlowTimer, 3.2);
      this.lastBreathCd = 22 * this.chromeProfile.cooldownMult;
      this.audio.playChronoStart(true);
      this.setKillFeed('LAST-BREATH STASIS TRIGGERED!');
    }

    // Second-Wind Defib cheat death!
    if (this.playerHp <= 0) {
      if (this.chromeProfile.hasSecondWind && this.secondWindWavesCd <= 0) {
        this.playerHp = Math.round(this.playerMaxHp * 0.55);
        this.invulnTimer = 1.6;
        this.secondWindWavesCd = 2;
        this.audio.playEmpBlast();
        this.particles.spawnShockwaveRing(
          new THREE.Vector3(this.playerPos.x, this.playerFloorY + 0.3, this.playerPos.z),
          9,
          0xf59e0b,
          0.45,
        );
        this.setKillFeed('SECOND-WIND DEFIB // LIFE RESTORED!');
        return;
      }

      this.stats.causeOfLoss = 'PLAYER';
      this.phase = 'GAME_OVER';
      this.releaseInput();
      this.exitPointerLock();
      this.emitSnapshot();
    }
  }

  private handleCoreHit(rawDamage: number): void {
    if (this.phase !== 'PLAYING') return;
    const mult = this.wings.west.unlocked ? 0.7 : 1.0;
    this.coreIntegrity = Math.max(0, this.coreIntegrity - rawDamage * 0.42 * mult);
    this.coreAttackTimer = 1.2;
    if (this.coreWarnCooldown <= 0) {
      this.audio.playCoreWarning();
      this.coreWarnCooldown = 1.4;
    }
    if (this.coreIntegrity <= 0) {
      this.stats.causeOfLoss = 'CORE';
      this.phase = 'GAME_OVER';
      this.releaseInput();
      this.exitPointerLock();
      this.emitSnapshot();
    }
  }

  // ==========================================================
  // FRAME LOOP & PHYSICS
  // ==========================================================
  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.loop(performance.now());
      });
    } else {
      this.rafId = requestAnimationFrame((now) => this.loop(now));
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (sync) {
        gl.flush();
        const poll = () => {
          if (this.disposed) {
            gl.deleteSync(sync);
            return;
          }
          const status = gl.clientWaitSync(sync, 0, 0);
          if (status === gl.WAIT_FAILED || status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
            gl.deleteSync(sync);
            this.timeoutId = window.setTimeout(cb, 80);
          } else {
            this.timeoutId = window.setTimeout(poll, 16);
          }
        };
        this.timeoutId = window.setTimeout(poll, 16);
        return;
      }
    }
    this.timeoutId = window.setTimeout(cb, 80);
  }

  private loop(now: number): void {
    if (this.disposed) return;

    // Optional hardware WebGL framerate cap (60 FPS / 120 FPS / 0 = Unlimited)
    if (!this.isSoftwareGl && this.settings.fpsCap > 0) {
      const minFrameMs = 1000 / this.settings.fpsCap - 0.8;
      if (now - this.lastRenderTime < minFrameMs) {
        this.scheduleNextFrame();
        return;
      }
    }

    this.lastRenderTime = now;
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += rawDt;

    this.step(rawDt);
    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitSnapshot();
    }

    this.scheduleNextFrame();
  }

  private step(dt: number): void {
    // Title screen orbital showcase
    if (this.phase === 'TITLE') {
      const ang = this.elapsed * 0.22;
      this.camera.position.set(Math.cos(ang) * 14.5, 4.6, Math.sin(ang) * 14.5);
      this.camera.lookAt(0, 1.8, 0);
      this.facility.update(dt, this.elapsed, 100, false);
      this.enemyMgr.update(
        dt,
        this.elapsed,
        this.camera.position,
        this.camera.position,
        this.facility.corePosition,
        this.facility.colliders,
        this.facility.coverNodes,
        this.facility.raycastMeshes,
        this.wings,
        false,
        false,
        (x, z) => this.facility.getActiveBoundsCheck(x, z, this.wings),
        {
          onEnemyShoot: () => {},
          onHitPlayer: () => {},
          onHitCore: () => {},
        },
      );
      return;
    }

    if (this.phase === 'PAUSED' || this.phase === 'ARMORY' || this.phase === 'GAME_OVER') {
      this.facility.update(dt * 0.2, this.elapsed, this.coreIntegrity, false);
      return;
    }

    // Active combat or intermission dual-clock computation
    if (this.osTimeLeft > 0) this.osTimeLeft = Math.max(0, this.osTimeLeft - dt);
    if (this.osCooldownLeft > 0) this.osCooldownLeft = Math.max(0, this.osCooldownLeft - dt);
    if (this.auxTimeLeft > 0) this.auxTimeLeft = Math.max(0, this.auxTimeLeft - dt);
    if (this.auxCooldownLeft > 0) this.auxCooldownLeft = Math.max(0, this.auxCooldownLeft - dt);
    if (this.dashCooldownLeft > 0) this.dashCooldownLeft = Math.max(0, this.dashCooldownLeft - dt);
    if (this.reflexSlowTimer > 0) this.reflexSlowTimer = Math.max(0, this.reflexSlowTimer - dt);
    if (this.reflexSlowCd > 0) this.reflexSlowCd = Math.max(0, this.reflexSlowCd - dt);
    if (this.lastBreathCd > 0) this.lastBreathCd = Math.max(0, this.lastBreathCd - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.reactiveArcCd > 0) this.reactiveArcCd = Math.max(0, this.reactiveArcCd - dt);
    if (this.coreAttackTimer > 0) this.coreAttackTimer = Math.max(0, this.coreAttackTimer - dt);
    if (this.coreWarnCooldown > 0) this.coreWarnCooldown = Math.max(0, this.coreWarnCooldown - dt);
    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer -= dt;
      if (this.waveBannerTimer <= 0) this.waveBanner = null;
    }
    if (this.killFeedTimer > 0) {
      this.killFeedTimer -= dt;
      if (this.killFeedTimer <= 0) this.killFeedText = null;
    }
    if (this.adrenalineStacks > 0) {
      this.adrenalineDecayTimer -= dt;
      if (this.adrenalineDecayTimer <= 0) {
        this.adrenalineStacks--;
        this.adrenalineDecayTimer = 3.2;
      }
    }

    // Determine world time scale (lowest active slow-mo wins)
    let targetScale = 1.0;
    if (
      this.osTimeLeft > 0 &&
      (this.chromeProfile.osActive === 'CHRONO_MK2' || this.chromeProfile.osActive === 'TACHYON')
    ) {
      targetScale = Math.min(targetScale, this.chromeProfile.osTimeScale);
    }
    if (this.reflexSlowTimer > 0) {
      targetScale = Math.min(targetScale, 0.42);
    }
    this.worldTimeScale = THREE.MathUtils.damp(this.worldTimeScale, targetScale, 12, dt);
    const worldDt = dt * this.worldTimeScale;

    // Auto-reload holstered guns (Magnetic Quick-Swap)
    if (this.chromeProfile.hasAutoHolsterReload) {
      for (const id of Object.keys(this.holsterTimers) as WeaponId[]) {
        const t = (this.holsterTimers[id] ?? 0) - dt;
        if (t <= 0) {
          delete this.holsterTimers[id];
          const rt = this.weapons[id];
          const st = computeWeaponStats(id, rt.equipped, rt.bladeMod);
          const need = st.magSize - rt.ammoInMag;
          if (need > 0 && rt.ammoReserve > 0) {
            const take = Math.min(need, rt.ammoReserve);
            rt.ammoInMag += take;
            rt.ammoReserve -= take;
          }
        } else {
          this.holsterTimers[id] = t;
        }
      }
    }

    this.stepPlayerMovement(dt);
    this.stepWeapons(dt);
    this.updateInteractPrompt();

    // Intermission countdown or wave spawning
    if (this.phase === 'INTERMISSION') {
      this.intermissionTimer -= dt;
      if (this.intermissionTimer <= 0) {
        this.startNextWave();
      }
    } else if (this.phase === 'PLAYING') {
      if (this.spawnQueue.length > 0) {
        this.spawnTimer -= worldDt;
        const maxAlive = Math.min(18, 6 + Math.floor(this.wave * 1.4));
        if (this.spawnTimer <= 0 && this.enemyMgr.enemies.length < maxAlive) {
          const arch = this.spawnQueue.shift()!;
          this.enemyMgr.spawn(arch, this.pickSpawnPoint(), this.wave);
          this.spawnTimer = Math.max(0.55, 1.55 - this.wave * 0.08);
        }
      } else if (this.enemyMgr.enemies.length === 0) {
        // Wave cleared!
        const clearBonus = 110 + this.wave * 40;
        const coreBonus = Math.round(this.coreIntegrity * 1.2);
        const totalAwarded = clearBonus + coreBonus;
        this.credits += totalAwarded;
        this.lastWaveBonus = { wave: this.wave, clearBonus, coreBonus, totalAwarded };
        this.phase = 'INTERMISSION';
        this.intermissionTimer = 18;
        this.waveBanner = `WAVE ${String(this.wave).padStart(2, '0')} CLEARED // +${totalAwarded} CR`;
        this.waveBannerTimer = 3.2;
        this.audio.playWaveClear();
        this.emitSnapshot();
      }
    }

    // Update arena, enemies & particles on worldDt
    this.facility.update(worldDt, this.elapsed, this.coreIntegrity, this.coreAttackTimer > 0);

    const playerCloaked = this.chromeProfile.auxActive === 'CLOAK' && this.auxTimeLeft > 0;
    this.enemyMgr.update(
      worldDt,
      this.elapsed,
      this.playerPos,
      this.camera.position,
      this.facility.corePosition,
      this.facility.colliders,
      this.facility.coverNodes,
      this.facility.raycastMeshes,
      this.wings,
      playerCloaked,
      this.chromeProfile.hasThermalOverlay,
      (x, z) => this.facility.getActiveBoundsCheck(x, z, this.wings),
      {
        onEnemyShoot: () => this.audio.playEnemyShot(),
        onHitPlayer: (dmg, src) => this.handlePlayerHit(dmg, src),
        onHitCore: (dmg) => this.handleCoreHit(dmg),
        onReflectedHitEnemy: (eid, dmg, pos, dir) => {
          this.particles.spawnImpactSparks(pos, dir.clone().negate(), 10, true, true);
          this.damageEnemyWithEffects(eid, dmg, true, dir, pos, false, false);
        },
      },
    );

    this.particles.update(worldDt);

    // Visual feedback decay
    this.damageFlash = THREE.MathUtils.damp(this.damageFlash, 0, 5.5, dt);
    this.hitMarker.alpha = Math.max(0, this.hitMarker.alpha - dt * 4.2);
    if (this.hitMarker.alpha <= 0) this.hitMarker.type = 'NONE';
    for (let i = this.damageIndicators.length - 1; i >= 0; i--) {
      this.damageIndicators[i].alpha -= dt * 1.4;
      if (this.damageIndicators[i].alpha <= 0) this.damageIndicators.splice(i, 1);
    }

    // Threat-Highlight Visor 2D projections
    if (this.chromeProfile.hasThreatVisor) {
      const markers: VisorMarker[] = [];
      for (const e of this.enemyMgr.enemies) {
        if (e.isDemo) continue;
        this._proj.set(e.pos.x, e.pos.y + 1.55, e.pos.z);
        this._proj.project(this.camera);
        if (this._proj.z > 1 || this._proj.z < -1) continue;
        const sx = (this._proj.x * 0.5 + 0.5) * 100;
        const sy = (-this._proj.y * 0.5 + 0.5) * 100;
        if (sx < 2 || sx > 98 || sy < 2 || sy > 98) continue;
        markers.push({
          id: e.id,
          x: sx,
          y: sy,
          hpRatio: Math.max(0, e.hp / e.maxHp),
          isStunned: e.stunTimer > 0,
          isSurging: e.state === 'RELOAD_PUSH',
          dist: Math.round(e.pos.distanceTo(this.playerPos)),
        });
      }
      this.visorMarkers = markers;
    } else if (this.visorMarkers.length > 0) {
      this.visorMarkers = [];
    }

    // Header Lock-On Optics detection (throttled to ~16 Hz to save raycasts at 120 FPS)
    if (this.chromeProfile.hasHeaderLockOn && !WEAPON_SPECS[this.activeWeaponId].isMelee) {
      this.headerCheckAccum += dt;
      if (this.headerCheckAccum >= 0.06) {
        this.headerCheckAccum = 0;
        this.camera.getWorldDirection(this._fwd);
        this.raycaster.set(this.camera.position, this._fwd);
        this.raycaster.far = 90;
        const hits = this.raycaster.intersectObjects(this.enemyMgr.getAllHitMeshes(), false);
        this.aimingAtHeader = Boolean(hits[0]?.object.userData.isCrit);
      }
    } else {
      this.aimingAtHeader = false;
    }
  }

  private stepPlayerMovement(dt: number): void {
    const spec = WEAPON_SPECS[this.activeWeaponId];
    const crouchHeld = this.keys.has('KeyC') || this.keys.has('ControlLeft');

    // Crouch-entry Reflex Dodge-Clock & mid-air Kinetic Slam Ribs
    if (crouchHeld && !this.wasCrouchPressed) {
      if (!this.isGrounded && this.chromeProfile.hasKineticSlam && this.playerPos.y - this.playerFloorY > 2.4) {
        this.isSlamming = true;
        this.playerVel.y = -24;
      } else if (this.chromeProfile.hasReflexDodgeSlow && this.reflexSlowCd <= 0) {
        this.reflexSlowTimer = Math.max(this.reflexSlowTimer, 2.0);
        this.reflexSlowCd = 6.5 * this.chromeProfile.cooldownMult;
        this.audio.playChronoStart(false);
      }
    }
    this.wasCrouchPressed = crouchHeld;
    this.isCrouching = crouchHeld && this.isGrounded;

    const moveFwd = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
    const moveRight = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    const isSprinting =
      this.keys.has('ShiftLeft') &&
      moveFwd > 0 &&
      !this.isCrouching &&
      this.adsBlend < 0.25 &&
      this.reloadPhase === 'IDLE';

    const chronoBoost = this.worldTimeScale < 0.9 ? 1.18 : 1.0;
    const speed =
      BASE_MOVE_SPEED *
      spec.moveSpeedMult *
      this.chromeProfile.moveSpeedMult *
      chronoBoost *
      (1 + this.adrenalineStacks * 0.08) *
      (isSprinting ? SPRINT_MULT : 1) *
      (this.isCrouching ? CROUCH_MULT : 1) *
      (this.adsBlend > 0.4 ? 0.72 : 1);

    this._fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const wish = new THREE.Vector3()
      .addScaledVector(this._fwd, moveFwd)
      .addScaledVector(this._right, moveRight);
    if (wish.lengthSq() > 0.001) wish.normalize().multiplyScalar(speed);

    const accel = this.isGrounded ? 12 : 4.2;
    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, wish.x, accel, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, wish.z, accel, dt);

    // Gravity (with Charged Hover-Spring slow-fall while holding RMB mid-air)
    const hovering =
      !this.isGrounded &&
      !this.isSlamming &&
      this.mouseDownRight &&
      this.playerVel.y < 0 &&
      this.chromeProfile.hasHoverSpring;
    this.playerVel.y -= GRAVITY * (hovering ? 0.22 : 1.0) * dt;

    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.z += this.playerVel.z * dt;

    // Resolve horizontal AABB colliders (skip unlocked wing doors)
    for (const b of this.facility.colliders) {
      if (b.doorWingId && this.wings[b.doorWingId].unlocked) continue;
      if (this.playerFloorY >= b.maxY - 0.15) continue;
      const cx = THREE.MathUtils.clamp(this.playerPos.x, b.minX, b.maxX);
      const cz = THREE.MathUtils.clamp(this.playerPos.z, b.minZ, b.maxZ);
      const dx = this.playerPos.x - cx;
      const dz = this.playerPos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < PLAYER_RADIUS * PLAYER_RADIUS) {
        if (d2 > 0.00001) {
          const d = Math.sqrt(d2);
          const push = PLAYER_RADIUS - d;
          this.playerPos.x += (dx / d) * push;
          this.playerPos.z += (dz / d) * push;
        } else {
          this.playerPos.z += PLAYER_RADIUS * 0.5;
        }
      }
    }

    const bounded = this.facility.getActiveBoundsCheck(this.playerPos.x, this.playerPos.z, this.wings);
    this.playerPos.x = bounded.x;
    this.playerPos.z = bounded.z;

    // Floor height (supports West Reactor Overlook ramp & elevated catwalk!)
    const floorH = this.facility.getFloorHeightAt(this.playerPos.x, this.playerPos.z);
    const targetEye = this.isCrouching ? CROUCH_EYE_HEIGHT : BASE_EYE_HEIGHT;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 12, dt);

    this.playerPos.y += this.playerVel.y * dt;
    const minY = floorH + this.eyeHeight;
    if (this.playerPos.y <= minY) {
      if (this.isSlamming) {
        this.isSlamming = false;
        this.executeKineticSlam(floorH);
      }
      this.playerPos.y = minY;
      this.playerVel.y = 0;
      this.isGrounded = true;
      this.playerFloorY = floorH;
      this.airJumpsLeft = this.chromeProfile.hasDoubleJump ? 1 : 0;
    } else if (this.isGrounded && this.playerPos.y - minY < 0.35 && this.playerVel.y <= 0) {
      // Smoothly walk down angled ramp
      this.playerPos.y = minY;
      this.playerFloorY = floorH;
    } else {
      this.isGrounded = false;
      this.playerFloorY = floorH;
    }

    // Camera position + subtle shake
    this.screenShake = THREE.MathUtils.damp(this.screenShake, 0, 14, dt);
    const shakeX = (Math.random() - 0.5) * this.screenShake * 0.14;
    const shakeY = (Math.random() - 0.5) * this.screenShake * 0.14;
    this.camera.position.set(this.playerPos.x + shakeX, this.playerPos.y + shakeY, this.playerPos.z);
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = THREE.MathUtils.clamp(this.pitch, -1.48, 1.48);
  }

  private executeKineticSlam(floorH: number): void {
    this.audio.playEmpBlast();
    this.screenShake = Math.max(this.screenShake, 0.38);
    const center = new THREE.Vector3(this.playerPos.x, floorH + 0.25, this.playerPos.z);
    this.particles.spawnShockwaveRing(center, 7.8, 0xf59e0b, 0.42);
    const hit = this.enemyMgr.getEnemiesInRadius(this.playerPos, 7.8);
    for (const e of [...hit]) {
      this.enemyMgr.applyStun(e.id, 1.8);
      this.damageEnemyWithEffects(
        e.id,
        Math.round(65 * this.chromeProfile.damageMult),
        false,
        new THREE.Vector3(e.pos.x - this.playerPos.x, 0, e.pos.z - this.playerPos.z).normalize(),
        new THREE.Vector3(e.pos.x, e.pos.y + 1.2, e.pos.z),
        true,
        false,
      );
    }
    this.setKillFeed(`KINETIC SLAM // ${hit.length} SHOCKED`);
  }

  private stepWeapons(dt: number): void {
    const spec = WEAPON_SPECS[this.activeWeaponId];
    const rt = this.weapons[this.activeWeaponId];
    const stats = computeWeaponStats(this.activeWeaponId, rt.equipped, rt.bladeMod);

    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.meleeComboResetTimer > 0) {
      this.meleeComboResetTimer -= dt;
      if (this.meleeComboResetTimer <= 0) this.meleeCombo = 0;
    }

    // Burst fire follow-up rounds
    if (this.burstRemaining > 0) {
      this.burstTimer -= dt;
      if (this.burstTimer <= 0) {
        this.burstRemaining--;
        this.burstTimer = 0.062;
        if (rt.ammoInMag > 0) {
          this.fireSingleRound();
        } else {
          this.burstRemaining = 0;
        }
      }
    }

    // Reload state machine
    if (this.reloadPhase !== 'IDLE') {
      this.reloadElapsed += dt;
      const prog = Math.min(1, this.reloadElapsed / this.reloadDuration);
      if (this.reloadPhase === 'MAG_OUT' && prog >= 0.35) {
        this.reloadPhase = 'MAG_IN';
        this.audio.playReloadStep('MAG_IN');
      } else if (this.reloadPhase === 'MAG_IN' && prog >= 0.73) {
        this.reloadPhase = 'RACK';
        this.audio.playReloadStep('RACK');
      } else if (prog >= 1) {
        const need = stats.magSize - rt.ammoInMag;
        const take = Math.min(need, rt.ammoReserve);
        rt.ammoInMag += take;
        rt.ammoReserve -= take;
        this.shotsSinceReload = 0;
        this.reloadPhase = 'IDLE';
        this.reloadElapsed = 0;
      }
    }

    // ADS blend or Melee Deflect guard
    this.isDeflecting = Boolean(spec.isMelee && spec.canDeflect && this.mouseDownRight);
    const wantAds = !spec.isMelee && this.mouseDownRight && this.reloadPhase === 'IDLE';
    this.adsBlend = THREE.MathUtils.damp(
      this.adsBlend,
      wantAds ? 1 : 0,
      stats.adsSpeed * this.chromeProfile.adsSpeedMult,
      dt,
    );

    // Dynamic FOV (ADS zoom + slow-mo widen feel)
    const chronoFov = this.worldTimeScale < 0.8 ? 5 : 0;
    const targetFov = THREE.MathUtils.lerp(
      this.settings.fov + chronoFov,
      stats.adsFov,
      this.adsBlend,
    );
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
      this.camera.updateProjectionMatrix();
    }

    // Active blade deflection of incoming enemy plasma bolts
    if (this.isDeflecting) {
      this.camera.getWorldDirection(this._fwd);
      const deflected = this.enemyMgr.deflectProjectiles(
        this.playerPos,
        this._fwd,
        this.chromeProfile.hasCounterParry ? 4.4 : 3.4,
        0.35,
        this.chromeProfile.hasCounterParry ? 1.65 : 1.0,
        (pos) => {
          this.particles.spawnImpactSparks(pos, this._fwd.clone().negate(), 10, true, true);
        },
      );
      if (deflected > 0) {
        this.stats.deflects += deflected;
        this.audio.playParryClang();
        this.hitMarker = { type: 'PARRY', alpha: 1.0 };
        if (this.chromeProfile.hasCounterParry) {
          this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 12 * deflected);
        }
        this.setKillFeed(
          `BOLT DEFLECTED!${this.chromeProfile.hasCounterParry ? ' +12 HP' : ''}`,
        );
      }
    }

    // Trigger firing
    if (this.mouseDownLeft && this.fireCooldown <= 0 && !this.semiLocked && !this.isDeflecting) {
      this.tryFireWeapon();
    }

    // Recoil & spread recovery
    this.recoilPitchOffset = THREE.MathUtils.damp(this.recoilPitchOffset, 0, stats.recoilRecovery, dt);
    this.recoilYawOffset = THREE.MathUtils.damp(this.recoilYawOffset, 0, stats.recoilRecovery, dt);
    this.dynamicSpread = THREE.MathUtils.damp(this.dynamicSpread, 0, stats.recoilRecovery * 0.9, dt);

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const isSprinting =
      this.keys.has('ShiftLeft') &&
      this.keys.has('KeyW') &&
      !this.isCrouching &&
      this.adsBlend < 0.25 &&
      this.reloadPhase === 'IDLE';
    const playerCloaked = this.chromeProfile.auxActive === 'CLOAK' && this.auxTimeLeft > 0;

    this.viewmodel.update(
      dt,
      this.adsBlend,
      horizSpeed / BASE_MOVE_SPEED,
      this.isGrounded,
      isSprinting,
      this.reloadPhase,
      this.reloadPhase === 'IDLE' ? 0 : Math.min(1, this.reloadElapsed / this.reloadDuration),
      this.isDeflecting,
      playerCloaked,
    );
  }

  // ==========================================================
  // DOM EVENTS
  // ==========================================================
  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked && (this.phase === 'PLAYING' || this.phase === 'INTERMISSION')) {
      this.releaseInput();
    }
    this.emitSnapshot();
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.pointerLocked) return;
    if (this.phase !== 'PLAYING' && this.phase !== 'INTERMISSION') return;
    const sens = 0.0021 * this.settings.sensitivity * (1 - this.adsBlend * 0.42);
    this.yaw -= e.movementX * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens, -1.48, 1.48);
    this.viewmodel.addLookSway(e.movementX, e.movementY);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'PLAYING' && this.phase !== 'INTERMISSION') return;
    this.audio.unlock();
    if (!this.pointerLocked) {
      this.requestPointerLock();
      return;
    }
    if (e.button === 0) {
      this.mouseDownLeft = true;
      this.semiLocked = false;
    } else if (e.button === 2) {
      this.mouseDownRight = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDownLeft = false;
      this.semiLocked = false;
    } else if (e.button === 2) {
      this.mouseDownRight = false;
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.phase !== 'PLAYING' && this.phase !== 'INTERMISSION') return;
    if (Math.abs(e.deltaY) < 4) return;
    this.cycleWeapon(e.deltaY);
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Tab' && (this.phase === 'PLAYING' || this.phase === 'INTERMISSION' || this.phase === 'ARMORY')) {
      e.preventDefault();
      if (this.phase === 'ARMORY') {
        this.resume();
      } else {
        this.openWorkbench('CHROME');
      }
      return;
    }

    this.keys.add(e.code);

    if (e.code === 'Escape') {
      if (this.phase === 'PLAYING' || this.phase === 'INTERMISSION') {
        this.pause();
      } else if (this.phase === 'PAUSED' || this.phase === 'ARMORY') {
        this.resume();
      }
      return;
    }

    if (this.phase === 'ARMORY') {
      if (e.code === 'KeyB' || e.code === 'KeyN') this.resume();
      return;
    }

    if (this.phase !== 'PLAYING' && this.phase !== 'INTERMISSION') return;

    const mappedWeapon = HOTKEY_MAP[e.code];
    if (mappedWeapon) {
      this.selectWeapon(mappedWeapon);
      return;
    }

    if (e.code === 'KeyR') {
      this.startReload();
    } else if (e.code === 'KeyQ') {
      this.triggerOsAbility();
    } else if (e.code === 'KeyF') {
      this.triggerAuxAbility();
    } else if (e.code === 'KeyV') {
      this.triggerDash();
    } else if (e.code === 'KeyE') {
      this.triggerInteract();
    } else if (e.code === 'KeyB') {
      this.openWorkbench('ARMORY');
    } else if (e.code === 'KeyN') {
      this.openWorkbench('CHROME');
    } else if (e.code === 'KeyG' && this.phase === 'INTERMISSION') {
      this.startNextWave();
    } else if (e.code === 'KeyM') {
      this.toggleMute();
    } else if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      if (this.isGrounded) {
        this.playerVel.y = JUMP_VELOCITY;
        this.isGrounded = false;
      } else if (this.airJumpsLeft > 0) {
        this.airJumpsLeft--;
        this.playerVel.y = JUMP_VELOCITY * 0.96;
        this.audio.playDash();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    window.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  private emitSnapshot(): void {
    const rt = this.weapons[this.activeWeaponId];
    const stats = computeWeaponStats(this.activeWeaponId, rt.equipped, rt.bladeMod);
    const spreadPx = Math.round(
      (THREE.MathUtils.lerp(stats.hipSpread * this.chromeProfile.hipSpreadMult, stats.adsSpread, this.adsBlend) +
        this.dynamicSpread) *
        520,
    );

    const weaponsCopy = {} as Record<WeaponId, WeaponRuntimeState>;
    for (const id of WEAPON_ORDER) {
      const w = this.weapons[id];
      weaponsCopy[id] = {
        ...w,
        equipped: { ...w.equipped },
        ownedAttachments: [...w.ownedAttachments],
        ownedBladeMods: [...w.ownedBladeMods],
      };
    }

    const wingsCopy = {} as Record<WingId, WingStatus>;
    (['north', 'east', 'south', 'west'] as WingId[]).forEach((id) => {
      wingsCopy[id] = { ...this.wings[id] };
    });

    this.onSnapshot({
      phase: this.phase,
      workbenchTab: this.workbenchTab,
      pointerLocked: this.pointerLocked,
      wave: this.wave,
      bestWave: this.bestWave,
      enemiesRemaining: this.enemyMgr.enemies.filter((e) => !e.isDemo).length + this.spawnQueue.length,
      enemiesTotal: this.enemiesTotalInWave,
      intermissionTimer: Math.max(0, this.intermissionTimer),
      coreIntegrity: Math.round(this.coreIntegrity),
      coreUnderAttack: this.coreAttackTimer > 0,
      playerHp: Math.round(this.playerHp),
      playerMaxHp: this.playerMaxHp,
      isCrouching: this.isCrouching,
      isSprinting: this.keys.has('ShiftLeft') && this.keys.has('KeyW') && !this.isCrouching,
      isDeflecting: this.isDeflecting,
      adsBlend: this.adsBlend,
      crosshairSpread: Math.max(4, Math.min(48, spreadPx)),
      aimingAtHeader: this.aimingAtHeader,
      credits: this.credits,
      shopDiscountPct: this.wings.south.unlocked ? 15 : 0,
      creditBonusPct: this.wings.north.unlocked ? 25 : 0,
      activeWeaponId: this.activeWeaponId,
      ammoInMag: rt.ammoInMag,
      ammoReserve: rt.ammoReserve,
      magSize: stats.magSize,
      reloadPhase: this.reloadPhase,
      reloadProgress:
        this.reloadPhase === 'IDLE' ? 0 : Math.min(1, this.reloadElapsed / this.reloadDuration),
      reloadSurgeActive: this.enemyMgr.isReloadSurgeActive(),
      reloadSurgeCount: this.enemyMgr.getReloadSurgeCount(),
      hitMarker: { ...this.hitMarker },
      damageFlash: this.damageFlash,
      damageIndicators: this.damageIndicators.map((d) => ({ ...d })),
      waveBanner: this.waveBanner,
      killFeedText: this.killFeedText,
      lastWaveBonus: this.lastWaveBonus ? { ...this.lastWaveBonus } : null,
      worldTimeScale: this.worldTimeScale,
      osActive: this.chromeProfile.osActive,
      osTimeLeft: this.osTimeLeft,
      osMaxDuration: this.chromeProfile.osDuration,
      osCooldownLeft: this.osCooldownLeft,
      osMaxCooldown: this.chromeProfile.osCooldown,
      auxActive: this.chromeProfile.auxActive,
      auxTimeLeft: this.auxTimeLeft,
      auxMaxDuration: this.chromeProfile.auxDuration,
      auxCooldownLeft: this.auxCooldownLeft,
      auxMaxCooldown: this.chromeProfile.auxCooldown,
      dashCooldownLeft: this.dashCooldownLeft,
      dashMaxCooldown: 2.6 * this.chromeProfile.cooldownMult,
      hasDash: this.chromeProfile.hasThrusterDash,
      reflexSlowActive: this.reflexSlowTimer > 0,
      adrenalineStacks: this.adrenalineStacks,
      secondWindReady: this.chromeProfile.hasSecondWind && this.secondWindWavesCd <= 0,
      usedCapacity: this.chromeProfile.usedCapacity,
      maxCapacity: this.getMaxCapacity(),
      chrome: {
        owned: [...this.chrome.owned],
        equipped: { ...this.chrome.equipped },
      },
      synergies: this.chromeProfile.synergies.map((s) => ({ ...s })),
      visorMarkers: this.visorMarkers.map((v) => ({ ...v })),
      thermalActive: this.chromeProfile.hasThermalOverlay,
      wings: wingsCopy,
      ammoCrateReady: this.ammoCrateReady,
      interactPrompt: this.interactPrompt ? { ...this.interactPrompt } : null,
      weapons: weaponsCopy,
      stats: { ...this.stats },
      settings: { ...this.settings },
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.timeoutId);

    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('wheel', this.onWheel);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);

    this.exitPointerLock();
    this.facility.dispose();
    this.enemyMgr.dispose();
    this.particles.dispose();
    this.viewmodel.dispose();
    this.envRT.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
