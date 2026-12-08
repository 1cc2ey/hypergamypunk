import * as THREE from 'three';
import type {
  AABB,
  CoverNode,
  EnemyAIState,
  EnemyArchetype,
  WingId,
  WingStatus,
} from './types';
import { createContactShadowTexture, loadHypergamyChartTexture } from './textures';

export interface EnemyProjectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  targetType: 'PLAYER' | 'CORE';
  life: number;
  isReflected: boolean;
  ownerEnemyId: number;
}

export interface HypergamyEnemy {
  id: number;
  archetype: EnemyArchetype;
  group: THREE.Group;
  bodyPivot: THREE.Group;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  emitterOrb: THREE.Mesh;
  edgeStripMat: THREE.MeshStandardMaterial;
  chartFrontMat: THREE.MeshStandardMaterial;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
  hitMeshes: THREE.Object3D[];
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  fireCooldown: number;
  chargeTimer: number;
  stunTimer: number;
  state: EnemyAIState;
  stateTimer: number;
  coverNodeId: number | null;
  flankSign: number;
  stridePhase: number;
  hitFlash: number;
  staggerPitch: number;
  staggerRoll: number;
  crouchBlend: number;
  isDemo?: boolean;
  creditReward: number;
  label: string;
}

interface ArchetypeConfig {
  label: string;
  slabW: number;
  slabH: number;
  slabD: number;
  legLen: number;
  hp: number;
  speed: number;
  fireInterval: number;
  damage: number;
  creditReward: number;
  frameColor: number;
  baseEdgeColor: number;
}

const ARCHETYPES: Record<EnemyArchetype, ArchetypeConfig> = {
  STANDARD: {
    label: 'HYPERGAMY-I',
    slabW: 1.08,
    slabH: 1.32,
    slabD: 0.3,
    legLen: 0.86,
    hp: 85,
    speed: 3.7,
    fireInterval: 1.85,
    damage: 9,
    creditReward: 55,
    frameColor: 0x1e293b,
    baseEdgeColor: 0x22d3ee,
  },
  OUTLIER: {
    label: 'HYPERGAMY-II OUTLIER',
    slabW: 0.94,
    slabH: 1.18,
    slabD: 0.26,
    legLen: 0.94,
    hp: 62,
    speed: 5.25,
    fireInterval: 1.45,
    damage: 7,
    creditReward: 70,
    frameColor: 0x292524,
    baseEdgeColor: 0xf59e0b,
  },
  APEX: {
    label: 'HYPERGAMY-III APEX',
    slabW: 1.38,
    slabH: 1.62,
    slabD: 0.42,
    legLen: 0.96,
    hp: 215,
    speed: 2.65,
    fireInterval: 1.15,
    damage: 13,
    creditReward: 130,
    frameColor: 0x111827,
    baseEdgeColor: 0x38bdf8,
  },
};

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _ray = new THREE.Raycaster();
const _colCyan = new THREE.Color(0x22d3ee);
const _colAmber = new THREE.Color(0xf59e0b);
const _colRed = new THREE.Color(0xef4444);
const _colWhite = new THREE.Color(0xffffff);
const _colElectric = new THREE.Color(0x60a5fa);

export class HypergamyEnemyManager {
  public readonly group = new THREE.Group();
  public enemies: HypergamyEnemy[] = [];
  public projectiles: EnemyProjectile[] = [];
  private nextId = 1;

  private chartTexture: THREE.Texture;
  private shadowTexture: THREE.CanvasTexture;
  private sharedSteelMat: THREE.MeshStandardMaterial;
  private sharedJointMat: THREE.MeshStandardMaterial;
  private sharedHeaderMat: THREE.MeshStandardMaterial;
  private sharedShadowMat: THREE.MeshBasicMaterial;
  private sharedInvisibleMat: THREE.MeshBasicMaterial;
  private sharedHpBgMat: THREE.MeshBasicMaterial;
  private servoGeo: THREE.CylinderGeometry;
  private kneeDrumGeo: THREE.CylinderGeometry;
  private footGeo: THREE.BoxGeometry;
  private podArmGeo: THREE.BoxGeometry;
  private emitterOrbGeo: THREE.SphereGeometry;
  private projGeo: THREE.SphereGeometry;
  private projMatPlayer: THREE.MeshBasicMaterial;
  private projMatCore: THREE.MeshBasicMaterial;
  private projMatReflected: THREE.MeshBasicMaterial;
  private reloadSurgeTimer = 0;

  constructor(maxAniso: number) {
    this.chartTexture = loadHypergamyChartTexture(maxAniso);
    this.shadowTexture = createContactShadowTexture();

    this.sharedSteelMat = new THREE.MeshStandardMaterial({
      color: 0x1c2734,
      roughness: 0.34,
      metalness: 0.84,
    });
    this.sharedJointMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.25,
      metalness: 0.9,
    });
    this.sharedHeaderMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.65,
      roughness: 0.3,
      metalness: 0.7,
    });
    this.sharedShadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTexture,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.sharedInvisibleMat = new THREE.MeshBasicMaterial({ visible: false });
    this.sharedHpBgMat = new THREE.MeshBasicMaterial({
      color: 0x090e14,
      side: THREE.DoubleSide,
    });

    this.servoGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.18, 10);
    this.kneeDrumGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.19, 10);
    this.footGeo = new THREE.BoxGeometry(0.24, 0.08, 0.4);
    this.podArmGeo = new THREE.BoxGeometry(0.24, 0.18, 0.44);
    this.emitterOrbGeo = new THREE.SphereGeometry(0.085, 8, 8);

    this.projGeo = new THREE.SphereGeometry(0.11, 8, 8);
    this.projMatPlayer = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    this.projMatCore = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    this.projMatReflected = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  }

  public getAllHitMeshes(): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    for (const e of this.enemies) {
      if (e.isDemo) continue;
      for (const m of e.hitMeshes) out.push(m);
    }
    return out;
  }

  public getEnemiesInRadius(center: THREE.Vector3, radius: number): HypergamyEnemy[] {
    const r2 = radius * radius;
    const out: HypergamyEnemy[] = [];
    for (const e of this.enemies) {
      if (e.isDemo) continue;
      const dx = e.pos.x - center.x;
      const dz = e.pos.z - center.z;
      if (dx * dx + dz * dz <= r2) {
        out.push(e);
      }
    }
    return out;
  }

  public applyStun(enemyId: number, durationSec: number): void {
    const e = this.enemies.find((en) => en.id === enemyId);
    if (!e || e.isDemo) return;
    e.stunTimer = Math.max(e.stunTimer, durationSec);
    e.chargeTimer = 0;
  }

  public getReloadSurgeCount(): number {
    let n = 0;
    for (const e of this.enemies) {
      if (!e.isDemo && e.state === 'RELOAD_PUSH' && e.stunTimer <= 0) n++;
    }
    return n;
  }

  public isReloadSurgeActive(): boolean {
    return this.reloadSurgeTimer > 0 && this.getReloadSurgeCount() > 0;
  }

  public clearAll(coverNodes: CoverNode[]): void {
    for (const e of this.enemies) {
      this.group.remove(e.group);
      e.edgeStripMat.dispose();
      e.chartFrontMat.dispose();
      (e.hpBarFill.material as THREE.Material).dispose();
    }
    this.enemies = [];

    for (const p of this.projectiles) {
      this.group.remove(p.mesh);
    }
    this.projectiles = [];

    for (const c of coverNodes) {
      c.occupiedBy = null;
    }
    this.reloadSurgeTimer = 0;
  }

  /**
   * Builds a true 3D beveled armored monolith slab displaying the attached
   * Hypergamy chart on BOTH front and back faces, mounted on twin 2-segment
   * articulated robotic legs. Never a flat 2D camera-facing billboard!
   */
  public spawn(
    archetype: EnemyArchetype,
    position: THREE.Vector3,
    wave: number,
    isDemo = false,
  ): HypergamyEnemy {
    const cfg = ARCHETYPES[archetype];
    const id = this.nextId++;
    const hpScale = 1 + (wave - 1) * 0.14;
    const maxHp = Math.round(cfg.hp * hpScale);

    const root = new THREE.Group();
    root.position.set(position.x, 0, position.z);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(cfg.slabW * 1.45, cfg.slabW * 1.15),
      this.sharedShadowMat,
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    root.add(shadow);

    const hipY = cfg.legLen;
    const thighLen = cfg.legLen * 0.52;
    const shinLen = cfg.legLen * 0.48;
    const legSpreadX = cfg.slabW * 0.3;

    const buildLeg = (side: -1 | 1) => {
      const hip = new THREE.Group();
      hip.position.set(side * legSpreadX, hipY, 0);

      const servo = new THREE.Mesh(this.servoGeo, this.sharedJointMat);
      servo.rotation.z = Math.PI / 2;
      hip.add(servo);

      const thigh = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, thighLen, 0.2),
        this.sharedSteelMat,
      );
      thigh.position.y = -thighLen / 2;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -thighLen;
      hip.add(knee);

      const kneeDrum = new THREE.Mesh(this.kneeDrumGeo, this.sharedJointMat);
      kneeDrum.rotation.z = Math.PI / 2;
      knee.add(kneeDrum);

      const shin = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, shinLen, 0.16),
        this.sharedSteelMat,
      );
      shin.position.y = -shinLen / 2;
      shin.castShadow = true;
      knee.add(shin);

      const foot = new THREE.Mesh(this.footGeo, this.sharedJointMat);
      foot.position.set(0, -shinLen + 0.04, 0.06);
      foot.castShadow = true;
      knee.add(foot);

      root.add(hip);
      return { hip, knee };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = hipY;
    root.add(bodyPivot);

    const pelvis = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.slabW * 0.82, 0.18, cfg.slabD * 0.92),
      this.sharedJointMat,
    );
    pelvis.position.y = 0.06;
    pelvis.castShadow = true;
    bodyPivot.add(pelvis);

    const slabCenterY = 0.15 + cfg.slabH / 2;
    const hitMeshes: THREE.Object3D[] = [];

    const edgeStripMat = new THREE.MeshStandardMaterial({
      color: cfg.baseEdgeColor,
      emissive: cfg.baseEdgeColor,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    });

    const slabCore = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.slabW, cfg.slabH, cfg.slabD),
      this.sharedSteelMat,
    );
    slabCore.position.y = slabCenterY;
    slabCore.castShadow = true;
    slabCore.receiveShadow = true;
    slabCore.userData = { enemyId: id, isCrit: false };
    bodyPivot.add(slabCore);
    hitMeshes.push(slabCore);

    const chartFrontMat = new THREE.MeshStandardMaterial({
      map: this.chartTexture,
      emissiveMap: this.chartTexture,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.48,
      roughness: 0.42,
      metalness: 0.06,
    });

    const chartW = cfg.slabW - 0.1;
    const chartH = cfg.slabH - 0.1;
    const chartGeo = new THREE.PlaneGeometry(chartW, chartH);

    const frontChart = new THREE.Mesh(chartGeo, chartFrontMat);
    frontChart.position.set(0, slabCenterY, cfg.slabD / 2 + 0.008);
    frontChart.userData = { enemyId: id, isCrit: false };
    bodyPivot.add(frontChart);
    hitMeshes.push(frontChart);

    const backChart = new THREE.Mesh(chartGeo, chartFrontMat);
    backChart.position.set(0, slabCenterY, -cfg.slabD / 2 - 0.008);
    backChart.rotation.y = Math.PI;
    backChart.userData = { enemyId: id, isCrit: false };
    bodyPivot.add(backChart);
    hitMeshes.push(backChart);

    const railThick = 0.075;
    const railDepth = cfg.slabD + 0.065;
    const sideRailGeo = new THREE.BoxGeometry(railThick, cfg.slabH + 0.06, railDepth);
    const railL = new THREE.Mesh(sideRailGeo, this.sharedJointMat);
    railL.position.set(-cfg.slabW / 2 - railThick * 0.25, slabCenterY, 0);
    railL.castShadow = true;
    bodyPivot.add(railL);

    const railR = new THREE.Mesh(sideRailGeo, this.sharedJointMat);
    railR.position.set(cfg.slabW / 2 + railThick * 0.25, slabCenterY, 0);
    railR.castShadow = true;
    bodyPivot.add(railR);

    const horizRailGeo = new THREE.BoxGeometry(cfg.slabW + 0.14, railThick, railDepth);
    const railBot = new THREE.Mesh(horizRailGeo, this.sharedJointMat);
    railBot.position.set(0, 0.15, 0);
    bodyPivot.add(railBot);

    const stripGeo = new THREE.BoxGeometry(0.032, cfg.slabH * 0.84, cfg.slabD * 0.42);
    const stripL = new THREE.Mesh(stripGeo, edgeStripMat);
    stripL.position.set(-cfg.slabW / 2 - railThick * 0.65, slabCenterY, 0);
    bodyPivot.add(stripL);

    const stripR = new THREE.Mesh(stripGeo, edgeStripMat);
    stripR.position.set(cfg.slabW / 2 + railThick * 0.65, slabCenterY, 0);
    bodyPivot.add(stripR);

    const critH = 0.26;
    const headerBar = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.slabW * 0.92, critH, railDepth + 0.04),
      this.sharedHeaderMat,
    );
    headerBar.position.set(0, 0.15 + cfg.slabH + critH * 0.25, 0);
    headerBar.castShadow = true;
    headerBar.userData = { enemyId: id, isCrit: true };
    bodyPivot.add(headerBar);
    hitMeshes.push(headerBar);

    const titleCritProxy = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.slabW * 0.88, 0.24, cfg.slabD + 0.12),
      this.sharedInvisibleMat,
    );
    titleCritProxy.position.set(0, 0.15 + cfg.slabH - 0.08, 0);
    titleCritProxy.userData = { enemyId: id, isCrit: true };
    bodyPivot.add(titleCritProxy);
    hitMeshes.push(titleCritProxy);

    if (archetype === 'APEX') {
      const shoulderGeo = new THREE.BoxGeometry(0.24, 0.46, cfg.slabD + 0.18);
      const sL = new THREE.Mesh(shoulderGeo, this.sharedSteelMat);
      sL.position.set(-cfg.slabW / 2 - 0.14, slabCenterY + 0.35, 0);
      bodyPivot.add(sL);
      const sR = new THREE.Mesh(shoulderGeo, this.sharedSteelMat);
      sR.position.set(cfg.slabW / 2 + 0.14, slabCenterY + 0.35, 0);
      bodyPivot.add(sR);
    } else if (archetype === 'OUTLIER') {
      const finGeo = new THREE.BoxGeometry(0.06, 0.55, 0.28);
      const fL = new THREE.Mesh(finGeo, this.sharedHeaderMat);
      fL.position.set(-cfg.slabW / 2 - 0.08, slabCenterY + 0.2, -0.14);
      fL.rotation.x = 0.35;
      bodyPivot.add(fL);
      const fR = new THREE.Mesh(finGeo, this.sharedHeaderMat);
      fR.position.set(cfg.slabW / 2 + 0.08, slabCenterY + 0.2, -0.14);
      fR.rotation.x = 0.35;
      bodyPivot.add(fR);
    }

    const podArm = new THREE.Mesh(this.podArmGeo, this.sharedSteelMat);
    podArm.position.set(cfg.slabW / 2 + 0.16, slabCenterY - 0.08, 0.14);
    bodyPivot.add(podArm);

    const emitterOrb = new THREE.Mesh(this.emitterOrbGeo, edgeStripMat);
    emitterOrb.position.set(cfg.slabW / 2 + 0.16, slabCenterY - 0.08, 0.38);
    bodyPivot.add(emitterOrb);

    const hpBarGroup = new THREE.Group();
    hpBarGroup.position.set(0, 0.15 + cfg.slabH + 0.42, 0);
    hpBarGroup.visible = false;
    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(cfg.slabW * 0.9, 0.085),
      this.sharedHpBgMat,
    );
    hpBarGroup.add(hpBg);
    const hpFillMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
    });
    const hpBarFill = new THREE.Mesh(
      new THREE.PlaneGeometry(cfg.slabW * 0.86, 0.055),
      hpFillMat,
    );
    hpBarFill.position.z = 0.006;
    hpBarGroup.add(hpBarFill);
    bodyPivot.add(hpBarGroup);

    this.group.add(root);

    const enemy: HypergamyEnemy = {
      id,
      archetype,
      group: root,
      bodyPivot,
      leftHip: leftLeg.hip,
      rightHip: rightLeg.hip,
      leftKnee: leftLeg.knee,
      rightKnee: rightLeg.knee,
      emitterOrb,
      edgeStripMat,
      chartFrontMat,
      hpBarFill,
      hpBarGroup,
      hitMeshes,
      pos: root.position,
      vel: new THREE.Vector3(),
      yaw: Math.atan2(-position.x, -position.z),
      hp: maxHp,
      maxHp,
      speed: cfg.speed * (1 + Math.min(0.28, (wave - 1) * 0.03)),
      fireCooldown: 0.9 + Math.random() * 1.1,
      chargeTimer: 0,
      stunTimer: 0,
      state: archetype === 'OUTLIER' ? 'FLANK' : 'APPROACH',
      stateTimer: 1.5 + Math.random() * 1.5,
      coverNodeId: null,
      flankSign: Math.random() < 0.5 ? -1 : 1,
      stridePhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      staggerPitch: 0,
      staggerRoll: 0,
      crouchBlend: 0,
      isDemo,
      creditReward: cfg.creditReward,
      label: cfg.label,
    };

    root.rotation.y = enemy.yaw;
    this.enemies.push(enemy);
    return enemy;
  }

  /**
   * Called the moment the player begins reloading. Nearby Hypergamies
   * break cover and surge aggressively forward with an amber telegraph!
   */
  public notifyPlayerReload(
    playerPos: THREE.Vector3,
    coverNodes: CoverNode[],
    radius = 32,
  ): number {
    let triggered = 0;
    for (const e of this.enemies) {
      if (e.isDemo || e.stunTimer > 0) continue;
      const dist = e.pos.distanceTo(playerPos);
      if (dist > radius) continue;
      if (e.state === 'BREACH_CORE') continue;

      if (e.coverNodeId !== null) {
        const node = coverNodes.find((c) => c.id === e.coverNodeId);
        if (node && node.occupiedBy === e.id) node.occupiedBy = null;
        e.coverNodeId = null;
      }

      e.state = 'RELOAD_PUSH';
      e.stateTimer = e.archetype === 'OUTLIER' ? 3.8 : 2.9;
      e.fireCooldown = Math.min(e.fireCooldown, 0.55);
      triggered++;
    }
    if (triggered > 0) {
      this.reloadSurgeTimer = 3.2;
    }
    return triggered;
  }

  /**
   * Katana / Twin-Blade RMB Deflect: reflects incoming enemy plasma bolts
   * inside the player's front guard cone straight back at enemies!
   */
  public deflectProjectiles(
    playerPos: THREE.Vector3,
    lookDir: THREE.Vector3,
    range: number,
    minDot: number,
    dmgMult: number,
    onDeflect: (pos: THREE.Vector3) => void,
  ): number {
    let deflected = 0;
    for (const p of this.projectiles) {
      if (p.isReflected) continue;
      _v1.subVectors(p.pos, playerPos);
      const dist = _v1.length();
      if (dist > range || dist < 0.05) continue;
      _v1.divideScalar(dist);
      if (_v1.dot(lookDir) < minDot) continue;

      // Reflect toward original shooter if alive, otherwise nearest enemy, else lookDir
      let target: HypergamyEnemy | undefined = this.enemies.find(
        (e) => !e.isDemo && e.id === p.ownerEnemyId,
      );
      if (!target && this.enemies.length > 0) {
        let bestD = Infinity;
        for (const e of this.enemies) {
          if (e.isDemo) continue;
          const d = e.pos.distanceTo(p.pos);
          if (d < bestD) {
            bestD = d;
            target = e;
          }
        }
      }

      const retDir = new THREE.Vector3();
      if (target) {
        retDir
          .set(target.pos.x, target.pos.y + 1.55, target.pos.z)
          .sub(p.pos)
          .normalize();
      } else {
        retDir.copy(lookDir).normalize();
      }

      p.isReflected = true;
      p.vel.copy(retDir).multiplyScalar(36);
      p.damage = Math.max(28, Math.round(p.damage * 3.8 * dmgMult));
      p.life = 2.2;
      p.mesh.material = this.projMatReflected;
      p.mesh.scale.setScalar(1.45);
      deflected++;
      onDeflect(p.pos.clone());
    }
    return deflected;
  }

  public applyDamage(
    enemyId: number,
    damage: number,
    isCrit: boolean,
    knockDir: THREE.Vector3,
    coverNodes: CoverNode[],
  ): { killed: boolean; enemy: HypergamyEnemy | null } {
    const idx = this.enemies.findIndex((e) => e.id === enemyId);
    if (idx === -1) return { killed: false, enemy: null };
    const e = this.enemies[idx];

    e.hp -= damage;
    e.hitFlash = 0.12;
    e.staggerPitch = isCrit ? -0.26 : -0.14;
    e.staggerRoll = (Math.random() - 0.5) * 0.22;

    e.pos.x += knockDir.x * (e.archetype === 'APEX' ? 0.08 : 0.18);
    e.pos.z += knockDir.z * (e.archetype === 'APEX' ? 0.08 : 0.18);

    const ratio = Math.max(0, e.hp / e.maxHp);
    e.hpBarGroup.visible = true;
    e.hpBarFill.scale.x = Math.max(0.001, ratio);
    e.hpBarFill.position.x = -(1 - ratio) * (ARCHETYPES[e.archetype].slabW * 0.43);
    const fillMat = e.hpBarFill.material as THREE.MeshBasicMaterial;
    fillMat.color.copy(ratio > 0.5 ? _colCyan : ratio > 0.25 ? _colAmber : _colRed);

    if (e.state === 'RELOAD_PUSH' && e.hp < e.maxHp * 0.45 && Math.random() < 0.35) {
      e.state = 'SEEK_COVER';
      e.stateTimer = 2.0;
    }

    if (e.hp <= 0) {
      if (e.coverNodeId !== null) {
        const node = coverNodes.find((c) => c.id === e.coverNodeId);
        if (node && node.occupiedBy === e.id) node.occupiedBy = null;
      }
      this.group.remove(e.group);
      e.edgeStripMat.dispose();
      e.chartFrontMat.dispose();
      fillMat.dispose();
      this.enemies.splice(idx, 1);
      return { killed: true, enemy: e };
    }

    return { killed: false, enemy: e };
  }

  private pickBestCoverNode(
    e: HypergamyEnemy,
    playerPos: THREE.Vector3,
    coverNodes: CoverNode[],
    activeWings: Record<WingId, WingStatus>,
  ): CoverNode | null {
    let best: CoverNode | null = null;
    let bestScore = Infinity;

    for (const node of coverNodes) {
      if (node.wingId && !activeWings[node.wingId].unlocked) continue;
      if (node.occupiedBy !== null && node.occupiedBy !== e.id) continue;
      const distToEnemy = Math.hypot(node.x - e.pos.x, node.z - e.pos.z);
      const distToPlayer = Math.hypot(node.x - playerPos.x, node.z - playerPos.z);
      if (distToPlayer < 4.5 || distToPlayer > 24) continue;

      const toPlayerX = (playerPos.x - node.x) / Math.max(0.1, distToPlayer);
      const toPlayerZ = (playerPos.z - node.z) / Math.max(0.1, distToPlayer);
      const align = node.normalX * toPlayerX + node.normalZ * toPlayerZ;

      const flankBonus = e.archetype === 'OUTLIER' ? -Math.abs(align - 0.25) * 3 : 0;
      const score = distToEnemy - align * 5.5 + Math.abs(distToPlayer - 11.5) * 0.45 + flankBonus;
      if (score < bestScore) {
        bestScore = score;
        best = node;
      }
    }
    return best;
  }

  private hasLineOfSight(
    from: THREE.Vector3,
    to: THREE.Vector3,
    arenaMeshes: THREE.Object3D[],
  ): boolean {
    _v1.copy(from);
    _v1.y = 1.55;
    _v2.copy(to);
    _v2.y = 1.4;
    const dist = _v1.distanceTo(_v2);
    if (dist < 0.5) return true;
    _v2.sub(_v1).normalize();
    _ray.set(_v1, _v2);
    _ray.far = dist - 0.4;
    const hits = _ray.intersectObjects(arenaMeshes, false);
    return hits.length === 0;
  }

  private resolveArenaCollision(
    e: HypergamyEnemy,
    colliders: AABB[],
    activeWings: Record<WingId, WingStatus>,
    boundsCheckFn: (x: number, z: number) => { x: number; z: number },
  ): void {
    const r = e.archetype === 'APEX' ? 0.72 : 0.56;
    for (const b of colliders) {
      if (b.doorWingId && activeWings[b.doorWingId].unlocked) continue;
      const closestX = THREE.MathUtils.clamp(e.pos.x, b.minX, b.maxX);
      const closestZ = THREE.MathUtils.clamp(e.pos.z, b.minZ, b.maxZ);
      const dx = e.pos.x - closestX;
      const dz = e.pos.z - closestZ;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 0.00001) {
          const d = Math.sqrt(d2);
          const push = r - d;
          e.pos.x += (dx / d) * push;
          e.pos.z += (dz / d) * push;
        } else {
          e.pos.x += r * 0.5;
        }
      }
    }
    const clamped = boundsCheckFn(e.pos.x, e.pos.z);
    e.pos.x = clamped.x;
    e.pos.z = clamped.z;
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    cameraPos: THREE.Vector3,
    corePos: THREE.Vector3,
    colliders: AABB[],
    coverNodes: CoverNode[],
    arenaMeshes: THREE.Object3D[],
    activeWings: Record<WingId, WingStatus>,
    playerCloaked: boolean,
    thermalActive: boolean,
    boundsCheckFn: (x: number, z: number) => { x: number; z: number },
    callbacks: {
      onEnemyShoot: () => void;
      onHitPlayer: (damage: number, sourcePos: THREE.Vector3) => void;
      onHitCore: (damage: number) => void;
      onReflectedHitEnemy?: (
        enemyId: number,
        damage: number,
        hitPos: THREE.Vector3,
        dir: THREE.Vector3,
      ) => void;
    },
  ): void {
    if (this.reloadSurgeTimer > 0) {
      this.reloadSurgeTimer = Math.max(0, this.reloadSurgeTimer - dt);
    }

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      const cfg = ARCHETYPES[e.archetype];

      if (e.isDemo) {
        const orbitAngle = elapsed * 0.36 + (e.id % 3) * 2.1;
        const rad = 6.2 + (e.id % 2) * 3.0;
        const nextX = Math.cos(orbitAngle) * rad;
        const nextZ = Math.sin(orbitAngle) * rad;
        const dx = nextX - e.pos.x;
        const dz = nextZ - e.pos.z;
        e.pos.set(nextX, 0, nextZ);
        e.yaw = Math.atan2(dx, dz);
        e.group.rotation.y = e.yaw;
        this.animateBody(e, dt, elapsed, 0.72, false, cfg.baseEdgeColor, cameraPos, thermalActive);
        continue;
      }

      // EMP / Static Nova / Kinetic Slam stun lock
      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        e.vel.multiplyScalar(0.8);
        e.chargeTimer = 0;
        this.animateBody(e, dt, elapsed, 0, false, cfg.baseEdgeColor, cameraPos, thermalActive);
        continue;
      }

      e.stateTimer -= dt;
      e.fireCooldown -= dt;

      const distToPlayer = Math.hypot(playerPos.x - e.pos.x, playerPos.z - e.pos.z);
      const distToCore = Math.hypot(corePos.x - e.pos.x, corePos.z - e.pos.z);

      let moveX = 0;
      let moveZ = 0;
      let desiredSpeed = e.speed;
      let wantCrouch = false;
      let lookTargetX = playerCloaked ? corePos.x : playerPos.x;
      let lookTargetZ = playerCloaked ? corePos.z : playerPos.z;
      let wantFire = false;
      let fireTarget: 'PLAYER' | 'CORE' = playerCloaked ? 'CORE' : 'PLAYER';

      if (playerCloaked) {
        // Lose lock on cloaked player — march toward Containment Core
        const dx = corePos.x - e.pos.x;
        const dz = corePos.z - e.pos.z;
        const dist = Math.max(0.01, Math.hypot(dx, dz));
        if (dist > 4.2) {
          moveX = dx / dist;
          moveZ = dz / dist;
          desiredSpeed = e.speed * 0.82;
        } else {
          wantFire = e.fireCooldown <= 0;
          fireTarget = 'CORE';
        }
      } else {
        if (distToCore < 5.0 && e.state !== 'RELOAD_PUSH') {
          e.state = 'BREACH_CORE';
        }

        if (e.state === 'APPROACH') {
          const targetX = e.archetype === 'APEX' ? corePos.x : playerPos.x * 0.55;
          const targetZ = e.archetype === 'APEX' ? corePos.z : playerPos.z * 0.55;
          const dx = targetX - e.pos.x;
          const dz = targetZ - e.pos.z;
          const len = Math.max(0.01, Math.hypot(dx, dz));
          moveX = dx / len;
          moveZ = dz / len;
          lookTargetX = e.pos.x + moveX * 4;
          lookTargetZ = e.pos.z + moveZ * 4;

          if (e.stateTimer <= 0 || distToPlayer < 17) {
            if (e.archetype === 'APEX' && Math.random() < 0.45) {
              e.state = 'BREACH_CORE';
              e.stateTimer = 5.0;
            } else {
              const node = this.pickBestCoverNode(e, playerPos, coverNodes, activeWings);
              if (node) {
                node.occupiedBy = e.id;
                e.coverNodeId = node.id;
                e.state = 'SEEK_COVER';
                e.stateTimer = 4.5;
              } else {
                e.state = 'FLANK';
                e.stateTimer = 2.8;
              }
            }
          }
        } else if (e.state === 'FLANK') {
          const dx = playerPos.x - e.pos.x;
          const dz = playerPos.z - e.pos.z;
          const len = Math.max(0.01, Math.hypot(dx, dz));
          const fwdX = dx / len;
          const fwdZ = dz / len;
          const sideX = -fwdZ * e.flankSign;
          const sideZ = fwdX * e.flankSign;
          const closeFactor = distToPlayer > 11 ? 0.58 : distToPlayer < 6.5 ? -0.25 : 0.15;
          moveX = fwdX * closeFactor + sideX * 0.85;
          moveZ = fwdZ * closeFactor + sideZ * 0.85;
          desiredSpeed = e.speed * 1.1;

          if (e.fireCooldown <= 0 && distToPlayer < 22) {
            wantFire = true;
          }
          if (e.stateTimer <= 0) {
            const node = this.pickBestCoverNode(e, playerPos, coverNodes, activeWings);
            if (node) {
              node.occupiedBy = e.id;
              e.coverNodeId = node.id;
              e.state = 'SEEK_COVER';
              e.stateTimer = 4.0;
            } else {
              e.flankSign *= -1;
              e.stateTimer = 2.4;
            }
          }
        } else if (e.state === 'SEEK_COVER') {
          const node = coverNodes.find((c) => c.id === e.coverNodeId);
          if (!node) {
            e.state = 'FLANK';
            e.stateTimer = 2.5;
          } else {
            const dx = node.x - e.pos.x;
            const dz = node.z - e.pos.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.65) {
              e.state = 'IN_COVER';
              e.stateTimer = 1.0 + Math.random() * 1.4;
            } else {
              moveX = dx / dist;
              moveZ = dz / dist;
              desiredSpeed = e.speed * 1.12;
              lookTargetX = node.x + node.normalX * 2;
              lookTargetZ = node.z + node.normalZ * 2;
            }
            if (e.stateTimer <= 0) {
              e.state = 'PEEK_FIRE';
              e.stateTimer = 1.8;
            }
          }
        } else if (e.state === 'IN_COVER') {
          const node = coverNodes.find((c) => c.id === e.coverNodeId);
          wantCrouch = node?.isLow ?? false;
          if (e.stateTimer <= 0) {
            e.state = 'PEEK_FIRE';
            e.stateTimer = 1.6 + Math.random() * 1.0;
          }
        } else if (e.state === 'PEEK_FIRE') {
          const node = coverNodes.find((c) => c.id === e.coverNodeId);
          if (node && !node.isLow) {
            const px = node.x - node.normalZ * e.flankSign * 1.15;
            const pz = node.z + node.normalX * e.flankSign * 1.15;
            const dx = px - e.pos.x;
            const dz = pz - e.pos.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.2) {
              moveX = dx / d;
              moveZ = dz / d;
              desiredSpeed = e.speed * 0.7;
            }
          }
          wantFire = e.fireCooldown <= 0;
          if (e.stateTimer <= 0) {
            if (Math.random() < 0.35 && distToCore > 5.5) {
              if (node && node.occupiedBy === e.id) node.occupiedBy = null;
              e.coverNodeId = null;
              e.state = Math.random() < 0.5 ? 'FLANK' : 'BREACH_CORE';
              e.stateTimer = 3.2;
            } else {
              e.state = 'IN_COVER';
              e.stateTimer = 1.1 + Math.random() * 1.2;
            }
          }
        } else if (e.state === 'RELOAD_PUSH') {
          const dx = playerPos.x - e.pos.x;
          const dz = playerPos.z - e.pos.z;
          const len = Math.max(0.01, Math.hypot(dx, dz));
          const fwdX = dx / len;
          const fwdZ = dz / len;
          const sideX = -fwdZ * e.flankSign;
          const sideZ = fwdX * e.flankSign;
          if (distToPlayer > 4.2) {
            moveX = fwdX * 0.88 + sideX * 0.38;
            moveZ = fwdZ * 0.88 + sideZ * 0.38;
          } else {
            moveX = sideX;
            moveZ = sideZ;
          }
          desiredSpeed = e.speed * 1.38;
          wantFire = e.fireCooldown <= 0 && distToPlayer < 24;
          if (e.stateTimer <= 0) {
            e.state = 'FLANK';
            e.stateTimer = 2.2;
          }
        } else if (e.state === 'BREACH_CORE') {
          const dx = corePos.x - e.pos.x;
          const dz = corePos.z - e.pos.z;
          const dist = Math.max(0.01, Math.hypot(dx, dz));
          lookTargetX = corePos.x;
          lookTargetZ = corePos.z;
          if (dist > 3.9) {
            moveX = dx / dist;
            moveZ = dz / dist;
          } else {
            moveX = (-dz / dist) * 0.3 * e.flankSign;
            moveZ = (dx / dist) * 0.3 * e.flankSign;
            wantFire = e.fireCooldown <= 0;
            fireTarget = 'CORE';
          }
          if (distToPlayer < 6.0 && e.archetype !== 'APEX') {
            lookTargetX = playerPos.x;
            lookTargetZ = playerPos.z;
            fireTarget = 'PLAYER';
            wantFire = e.fireCooldown <= 0;
          }
        }
      }

      // Soft separation between squadmates
      for (let j = 0; j < this.enemies.length; j++) {
        if (i === j) continue;
        const o = this.enemies[j];
        const sx = e.pos.x - o.pos.x;
        const sz = e.pos.z - o.pos.z;
        const sd2 = sx * sx + sz * sz;
        if (sd2 < 2.6 && sd2 > 0.0001) {
          const sd = Math.sqrt(sd2);
          const push = (1.6 - sd) * 1.1;
          moveX += (sx / sd) * push;
          moveZ += (sz / sd) * push;
        }
      }

      const mLen = Math.hypot(moveX, moveZ);
      if (mLen > 0.05) {
        const scale = Math.min(1, mLen);
        e.vel.x = THREE.MathUtils.damp(e.vel.x, (moveX / mLen) * desiredSpeed * scale, 8, dt);
        e.vel.z = THREE.MathUtils.damp(e.vel.z, (moveZ / mLen) * desiredSpeed * scale, 8, dt);
      } else {
        e.vel.x = THREE.MathUtils.damp(e.vel.x, 0, 10, dt);
        e.vel.z = THREE.MathUtils.damp(e.vel.z, 0, 10, dt);
      }

      e.pos.x += e.vel.x * dt;
      e.pos.z += e.vel.z * dt;
      this.resolveArenaCollision(e, colliders, activeWings, boundsCheckFn);

      const targetYaw = Math.atan2(lookTargetX - e.pos.x, lookTargetZ - e.pos.z);
      let diff = targetYaw - e.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      e.yaw += diff * Math.min(1, dt * 6.5);
      e.group.rotation.y = e.yaw;

      if (wantFire) {
        const targetVec = fireTarget === 'CORE' ? corePos : playerPos;
        const canSee =
          fireTarget === 'CORE' || this.hasLineOfSight(e.pos, targetVec, arenaMeshes);
        if (canSee) {
          e.chargeTimer += dt;
          if (e.chargeTimer >= 0.34) {
            e.chargeTimer = 0;
            e.fireCooldown =
              cfg.fireInterval *
              (e.state === 'RELOAD_PUSH' ? 0.72 : 0.85 + Math.random() * 0.35);
            this.fireProjectile(e, targetVec, fireTarget, cfg.damage);
            callbacks.onEnemyShoot();
          }
        } else {
          e.chargeTimer = Math.max(0, e.chargeTimer - dt * 2);
        }
      } else {
        e.chargeTimer = Math.max(0, e.chargeTimer - dt * 3);
      }

      const speedRatio = Math.hypot(e.vel.x, e.vel.z) / Math.max(1, e.speed);
      this.animateBody(e, dt, elapsed, speedRatio, wantCrouch, cfg.baseEdgeColor, cameraPos, thermalActive);
    }

    // Update plasma projectiles (including player-deflected bolts!)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);

      if (p.isReflected) {
        let hitEnemy = false;
        for (const e of this.enemies) {
          if (e.isDemo) continue;
          const de = Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z);
          if (de < 0.95 && p.pos.y >= 0.2 && p.pos.y <= 2.9) {
            const dir = p.vel.clone().normalize();
            callbacks.onReflectedHitEnemy?.(e.id, p.damage, p.pos.clone(), dir);
            hitEnemy = true;
            break;
          }
        }
        if (hitEnemy) {
          this.group.remove(p.mesh);
          this.projectiles.splice(i, 1);
          continue;
        }
      } else {
        if (p.targetType === 'CORE') {
          const dc = Math.hypot(p.pos.x - corePos.x, p.pos.z - corePos.z);
          if (dc < 1.9) {
            callbacks.onHitCore(p.damage);
            this.group.remove(p.mesh);
            this.projectiles.splice(i, 1);
            continue;
          }
        }

        const dpH = Math.hypot(p.pos.x - playerPos.x, p.pos.z - playerPos.z);
        if (dpH < 0.62 && Math.abs(p.pos.y - (playerPos.y - 0.45)) < 0.95) {
          callbacks.onHitPlayer(p.damage, p.pos);
          this.group.remove(p.mesh);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      let hitWall = false;
      for (const b of colliders) {
        if (b.doorWingId && activeWings[b.doorWingId].unlocked) continue;
        if (
          p.pos.x >= b.minX &&
          p.pos.x <= b.maxX &&
          p.pos.y >= b.minY &&
          p.pos.y <= b.maxY &&
          p.pos.z >= b.minZ &&
          p.pos.z <= b.maxZ
        ) {
          hitWall = true;
          break;
        }
      }
      if (hitWall || Math.abs(p.pos.x) > 41 || Math.abs(p.pos.z) > 41 || p.pos.y < 0.05) {
        this.group.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private fireProjectile(
    e: HypergamyEnemy,
    targetPos: THREE.Vector3,
    targetType: 'PLAYER' | 'CORE',
    damage: number,
  ): void {
    const start = new THREE.Vector3();
    e.emitterOrb.getWorldPosition(start);

    const aim = targetPos.clone();
    if (targetType === 'CORE') {
      aim.y = 2.4 + (Math.random() - 0.5) * 0.8;
    } else {
      aim.y -= 0.22;
      aim.x += (Math.random() - 0.5) * 0.9;
      aim.y += (Math.random() - 0.5) * 0.4;
      aim.z += (Math.random() - 0.5) * 0.9;
    }

    const dir = aim.sub(start).normalize();
    const speed = targetType === 'CORE' ? 16 : e.archetype === 'OUTLIER' ? 23 : 19;

    const mesh = new THREE.Mesh(
      this.projGeo,
      targetType === 'CORE' ? this.projMatCore : this.projMatPlayer,
    );
    mesh.position.copy(start);
    this.group.add(mesh);

    this.projectiles.push({
      mesh,
      pos: start,
      vel: dir.multiplyScalar(speed),
      damage,
      targetType,
      life: 3.0,
      isReflected: false,
      ownerEnemyId: e.id,
    });
  }

  private animateBody(
    e: HypergamyEnemy,
    dt: number,
    elapsed: number,
    speedRatio: number,
    wantCrouch: boolean,
    baseEdgeColor: number,
    cameraPos: THREE.Vector3,
    thermalActive: boolean,
  ): void {
    const cfg = ARCHETYPES[e.archetype];

    e.crouchBlend = THREE.MathUtils.damp(e.crouchBlend, wantCrouch ? 1 : 0, 8, dt);

    if (speedRatio > 0.06) {
      e.stridePhase += dt * (5.5 + speedRatio * 5.2);
      const swing = Math.min(0.62, speedRatio * 0.52);
      const lAngle = Math.sin(e.stridePhase) * swing;
      const rAngle = Math.sin(e.stridePhase + Math.PI) * swing;
      e.leftHip.rotation.x = lAngle - e.crouchBlend * 0.45;
      e.rightHip.rotation.x = rAngle - e.crouchBlend * 0.45;
      e.leftKnee.rotation.x = Math.max(0, -lAngle * 1.1) + e.crouchBlend * 0.9;
      e.rightKnee.rotation.x = Math.max(0, -rAngle * 1.1) + e.crouchBlend * 0.9;
    } else {
      e.leftHip.rotation.x = THREE.MathUtils.damp(e.leftHip.rotation.x, -e.crouchBlend * 0.55, 8, dt);
      e.rightHip.rotation.x = THREE.MathUtils.damp(e.rightHip.rotation.x, -e.crouchBlend * 0.55, 8, dt);
      e.leftKnee.rotation.x = THREE.MathUtils.damp(e.leftKnee.rotation.x, e.crouchBlend * 1.1, 8, dt);
      e.rightKnee.rotation.x = THREE.MathUtils.damp(e.rightKnee.rotation.x, e.crouchBlend * 1.1, 8, dt);
    }

    const walkBob = speedRatio > 0.06 ? Math.abs(Math.sin(e.stridePhase)) * 0.065 : 0;
    const crouchDrop = e.crouchBlend * 0.34;
    e.bodyPivot.position.y = cfg.legLen + walkBob - crouchDrop;
    e.leftHip.position.y = cfg.legLen - crouchDrop * 0.65;
    e.rightHip.position.y = cfg.legLen - crouchDrop * 0.65;

    e.staggerPitch = THREE.MathUtils.damp(e.staggerPitch, 0, 12, dt);
    e.staggerRoll = THREE.MathUtils.damp(e.staggerRoll, 0, 12, dt);
    const leanFwd = e.state === 'RELOAD_PUSH' ? 0.14 : speedRatio * 0.06;
    const stunJitter = e.stunTimer > 0 ? Math.sin(elapsed * 55 + e.id) * 0.065 : 0;
    e.bodyPivot.rotation.x = leanFwd + e.staggerPitch;
    e.bodyPivot.rotation.z =
      Math.sin(e.stridePhase) * 0.03 * Math.min(1, speedRatio) + e.staggerRoll + stunJitter;

    if (e.hitFlash > 0) {
      e.hitFlash -= dt;
      e.chartFrontMat.emissive.copy(_colWhite);
      e.chartFrontMat.emissiveIntensity = 1.65;
      e.edgeStripMat.color.copy(_colWhite);
      e.edgeStripMat.emissive.copy(_colWhite);
      e.edgeStripMat.emissiveIntensity = 3.2;
    } else if (e.stunTimer > 0) {
      const flick = Math.sin(elapsed * 42 + e.id) > 0;
      e.chartFrontMat.emissive.copy(flick ? _colElectric : _colCyan);
      e.chartFrontMat.emissiveIntensity = flick ? 1.1 : 0.62;
      e.edgeStripMat.color.copy(_colElectric);
      e.edgeStripMat.emissive.copy(_colElectric);
      e.edgeStripMat.emissiveIntensity = flick ? 4.2 : 1.9;
    } else {
      e.chartFrontMat.emissive.copy(thermalActive ? _colAmber : _colWhite);
      e.chartFrontMat.emissiveIntensity = thermalActive ? 0.95 : 0.48;
      if (e.chargeTimer > 0.05 || e.state === 'BREACH_CORE') {
        e.edgeStripMat.color.copy(_colRed);
        e.edgeStripMat.emissive.copy(_colRed);
        e.edgeStripMat.emissiveIntensity = 2.6 + e.chargeTimer * 4.0;
      } else if (e.state === 'RELOAD_PUSH') {
        e.edgeStripMat.color.copy(_colAmber);
        e.edgeStripMat.emissive.copy(_colAmber);
        e.edgeStripMat.emissiveIntensity = 3.1;
      } else {
        e.edgeStripMat.color.setHex(thermalActive ? 0xf59e0b : baseEdgeColor);
        e.edgeStripMat.emissive.setHex(thermalActive ? 0xf59e0b : baseEdgeColor);
        e.edgeStripMat.emissiveIntensity = thermalActive ? 2.8 : 1.6;
      }
    }

    const orbScale = 1 + e.chargeTimer * 2.8;
    e.emitterOrb.scale.setScalar(orbScale);

    if (e.hpBarGroup.visible) {
      e.hpBarGroup.lookAt(cameraPos);
    }
  }

  public dispose(): void {
    this.clearAll([]);
    this.chartTexture.dispose();
    this.shadowTexture.dispose();
    this.sharedSteelMat.dispose();
    this.sharedJointMat.dispose();
    this.sharedHeaderMat.dispose();
    this.sharedShadowMat.dispose();
    this.sharedInvisibleMat.dispose();
    this.sharedHpBgMat.dispose();
    this.servoGeo.dispose();
    this.kneeDrumGeo.dispose();
    this.footGeo.dispose();
    this.podArmGeo.dispose();
    this.emitterOrbGeo.dispose();
    this.projGeo.dispose();
    this.projMatPlayer.dispose();
    this.projMatCore.dispose();
    this.projMatReflected.dispose();
  }
}
