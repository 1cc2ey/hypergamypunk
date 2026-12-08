import * as THREE from 'three';
import type { EquippedAttachments, ReloadPhase, WeaponId } from './types';

interface WeaponGeometryRig {
  root: THREE.Group;
  magGroup: THREE.Group;
  boltMesh: THREE.Mesh;
  muzzleAnchor: THREE.Object3D;
  ejectAnchor: THREE.Object3D;
  flashMesh: THREE.Mesh;
  flashLight: THREE.PointLight;
  laserBeam: THREE.Mesh | null;
  slashArcMesh: THREE.Mesh | null;
  leftBladeGroup: THREE.Group | null;
  rightBladeGroup: THREE.Group | null;
  baseMagPos: THREE.Vector3;
  baseBoltPos: THREE.Vector3;
  hipOffset: THREE.Vector3;
  adsOffset: THREE.Vector3;
  isMelee: boolean;
  isTwinBlades: boolean;
  isRevolver: boolean;
}

export class WeaponViewmodel {
  public readonly root = new THREE.Group();
  private rig: WeaponGeometryRig | null = null;
  private disposables: { dispose: () => void }[] = [];

  // Shared materials
  private matReceiver: THREE.MeshStandardMaterial;
  private matBarrel: THREE.MeshStandardMaterial;
  private matPolymer: THREE.MeshStandardMaterial;
  private matAccent: THREE.MeshStandardMaterial;
  private matCyanGlow: THREE.MeshStandardMaterial;
  private matAmberTape: THREE.MeshStandardMaterial;
  private matBladeSteel: THREE.MeshStandardMaterial;
  private matBladeEdge: THREE.MeshStandardMaterial;
  private matSlashArc: THREE.MeshBasicMaterial;
  private matLens: THREE.MeshBasicMaterial;
  private matFlash: THREE.MeshBasicMaterial;
  private matLaser: THREE.MeshBasicMaterial;
  private opaqueMats: THREE.MeshStandardMaterial[] = [];

  // Dynamic animation state
  private recoilZ = 0;
  private recoilPitch = 0;
  private recoilRoll = 0;
  private boltKick = 0;
  private flashTimer = 0;
  private swayX = 0;
  private swayY = 0;
  private bobPhase = 0;
  private equipDrop = 0;

  // Melee animation state
  private slashTimer = 0;
  private slashDuration = 0.24;
  private slashCombo = 0;
  private deflectBlend = 0;
  private cloakApplied = false;

  constructor() {
    this.matReceiver = new THREE.MeshStandardMaterial({
      color: 0x24303e,
      roughness: 0.32,
      metalness: 0.85,
    });
    this.matBarrel = new THREE.MeshStandardMaterial({
      color: 0x151c24,
      roughness: 0.24,
      metalness: 0.92,
    });
    this.matPolymer = new THREE.MeshStandardMaterial({
      color: 0x11161d,
      roughness: 0.82,
      metalness: 0.12,
    });
    this.matAccent = new THREE.MeshStandardMaterial({
      color: 0x475c72,
      roughness: 0.28,
      metalness: 0.88,
    });
    this.matCyanGlow = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 2.6,
      roughness: 0.1,
    });
    this.matAmberTape = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.72,
      metalness: 0.08,
    });
    this.matBladeSteel = new THREE.MeshStandardMaterial({
      color: 0xb8cad8,
      roughness: 0.18,
      metalness: 0.96,
    });
    this.matBladeEdge = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 3.1,
      roughness: 0.1,
      metalness: 0.3,
    });
    this.matSlashArc = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.matLens = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    });
    this.matFlash = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.matLaser = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.opaqueMats = [
      this.matReceiver,
      this.matBarrel,
      this.matPolymer,
      this.matAccent,
      this.matCyanGlow,
      this.matAmberTape,
      this.matBladeSteel,
      this.matBladeEdge,
    ];
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposables.push(g);
    return g;
  }

  private clearRig(): void {
    if (this.rig) {
      this.root.remove(this.rig.root);
      this.rig = null;
    }
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];
  }

  public triggerEquip(): void {
    this.equipDrop = 0.24;
    this.slashTimer = 0;
  }

  public triggerShot(kickZ: number, pitchKick: number, suppressed: boolean): void {
    this.recoilZ = Math.min(0.16, this.recoilZ + kickZ);
    this.recoilPitch = Math.min(0.34, this.recoilPitch + pitchKick * 2.4);
    this.recoilRoll += (Math.random() - 0.5) * 0.08;
    this.boltKick = 1.0;
    if (!suppressed) {
      this.flashTimer = 0.045;
      if (this.rig) {
        this.rig.flashMesh.rotation.z = Math.random() * Math.PI * 2;
        const s = 0.8 + Math.random() * 0.5;
        this.rig.flashMesh.scale.set(s, s, s * 1.2);
      }
    }
  }

  public triggerMeleeSlash(comboStep: number, duration = 0.24): void {
    this.slashCombo = comboStep % 3;
    this.slashDuration = Math.max(0.12, duration);
    this.slashTimer = this.slashDuration;
  }

  public addLookSway(dx: number, dy: number): void {
    this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.00016, -0.028, 0.028);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.00014, -0.022, 0.022);
  }

  public getMuzzleWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    if (this.rig) {
      this.rig.muzzleAnchor.getWorldPosition(out);
    }
    return out;
  }

  public getEjectWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    if (this.rig) {
      this.rig.ejectAnchor.getWorldPosition(out);
    }
    return out;
  }

  private applyCloakState(active: boolean): void {
    if (this.cloakApplied === active) return;
    this.cloakApplied = active;
    for (const mat of this.opaqueMats) {
      mat.transparent = active;
      mat.opacity = active ? 0.26 : 1.0;
      mat.depthWrite = !active;
      mat.needsUpdate = true;
    }
  }

  public build(
    weaponId: WeaponId,
    equipped: EquippedAttachments,
    bladeEdgeColor = 0x22d3ee,
  ): void {
    this.clearRig();

    this.matBladeEdge.color.setHex(bladeEdgeColor);
    this.matBladeEdge.emissive.setHex(bladeEdgeColor);
    this.matSlashArc.color.setHex(bladeEdgeColor);

    const g = new THREE.Group();
    const magGroup = new THREE.Group();

    const box = (
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      parent: THREE.Object3D = g,
    ) => {
      const m = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };

    const cyl = (
      rt: number,
      rb: number,
      len: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rotX = Math.PI / 2,
      parent: THREE.Object3D = g,
    ) => {
      const m = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(rt, rb, len, 12)),
        mat,
      );
      m.position.set(x, y, z);
      m.rotation.x = rotX;
      parent.add(m);
      return m;
    };

    // ==========================================================
    // MELEE WEAPON 1: K-09 THERMAL KATANA
    // ==========================================================
    if (weaponId === 'katana') {
      const bladePivot = new THREE.Group();
      // Wrapped Tsuka hilt
      const hilt = box(0.032, 0.26, 0.04, this.matPolymer, 0, -0.14, 0, bladePivot);
      hilt.rotation.x = 0.06;
      for (let i = 0; i < 6; i++) {
        box(0.036, 0.016, 0.044, this.matAmberTape, 0, -0.04 - i * 0.036, 0, bladePivot);
      }
      // Pommel cap
      box(0.038, 0.025, 0.048, this.matAccent, 0, -0.275, 0, bladePivot);
      // Tsuba octagonal guard
      cyl(0.065, 0.065, 0.016, this.matReceiver, 0, 0.0, 0, 0, bladePivot);
      cyl(0.042, 0.042, 0.022, this.matBladeEdge, 0, 0.0, 0, 0, bladePivot);
      // Collar (habaki)
      box(0.026, 0.045, 0.042, this.matAccent, 0, 0.03, 0, bladePivot);
      // Long sleek mono-blade spine
      box(0.011, 0.78, 0.036, this.matBladeSteel, 0, 0.44, -0.008, bladePivot);
      // Slight curved tip (kissaki)
      const tip = box(0.01, 0.16, 0.028, this.matBladeSteel, 0, 0.89, -0.024, bladePivot);
      tip.rotation.x = -0.22;
      // Glowing heated/arc/vamp cutting edge strip
      box(0.006, 0.78, 0.014, this.matBladeEdge, 0, 0.44, -0.028, bladePivot);
      const tipEdge = box(0.005, 0.15, 0.012, this.matBladeEdge, 0, 0.885, -0.042, bladePivot);
      tipEdge.rotation.x = -0.22;
      // Power conduit coil near base
      box(0.018, 0.16, 0.014, this.matReceiver, 0, 0.13, 0.014, bladePivot);

      bladePivot.rotation.set(-0.48, 0.25, 0.24);
      g.add(bladePivot);

      // 3D glowing slash arc ribbon
      const slashArcMesh = new THREE.Mesh(
        this.trackGeo(new THREE.RingGeometry(0.32, 0.56, 20, 1, -0.9, 1.8)),
        this.matSlashArc,
      );
      slashArcMesh.position.set(-0.22, 0.18, -0.25);
      slashArcMesh.visible = false;
      g.add(slashArcMesh);

      const dummyBolt = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.001, 0.001, 0.001)), this.matPolymer);
      dummyBolt.visible = false;
      g.add(dummyBolt);

      const muzzleAnchor = new THREE.Object3D();
      muzzleAnchor.position.set(0, 0.4, -0.5);
      g.add(muzzleAnchor);
      const ejectAnchor = new THREE.Object3D();
      g.add(ejectAnchor);
      const flashMesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.001, 0.001, 0.001)), this.matFlash);
      flashMesh.visible = false;
      g.add(flashMesh);
      const flashLight = new THREE.PointLight(bladeEdgeColor, 0, 5, 2);
      g.add(flashLight);

      this.root.add(g);
      this.rig = {
        root: g,
        magGroup,
        boltMesh: dummyBolt,
        muzzleAnchor,
        ejectAnchor,
        flashMesh,
        flashLight,
        laserBeam: null,
        slashArcMesh,
        leftBladeGroup: null,
        rightBladeGroup: bladePivot,
        baseMagPos: new THREE.Vector3(),
        baseBoltPos: new THREE.Vector3(),
        hipOffset: new THREE.Vector3(0.28, -0.26, -0.44),
        adsOffset: new THREE.Vector3(0.02, -0.14, -0.36),
        isMelee: true,
        isTwinBlades: false,
        isRevolver: false,
      };
      return;
    }

    // ==========================================================
    // MELEE WEAPON 2: V-22 TWIN RAZOR BLADES (Dual Forearm)
    // ==========================================================
    if (weaponId === 'twinblades') {
      const buildForearmBlade = (side: -1 | 1) => {
        const bg = new THREE.Group();
        // Cybernetic wrist housing
        box(0.068, 0.058, 0.24, this.matReceiver, 0, -0.02, 0.08, bg);
        box(0.072, 0.018, 0.14, this.matAccent, 0, 0.015, 0.04, bg);
        // Hydraulic hinge strut
        cyl(0.018, 0.018, 0.08, this.matBarrel, side * 0.02, 0.01, -0.05, Math.PI / 2, bg);
        // Forward razor blade
        const blade = box(0.012, 0.062, 0.56, this.matBladeSteel, 0, 0.015, -0.32, bg);
        blade.rotation.z = side * 0.16;
        // Glowing outer cutting edge
        const edge = box(0.006, 0.022, 0.58, this.matBladeEdge, -side * 0.004, 0.042, -0.33, bg);
        edge.rotation.z = side * 0.16;
        // Tapered hooked tip
        const tip = box(0.01, 0.042, 0.15, this.matBladeEdge, 0, 0.022, -0.64, bg);
        tip.rotation.x = 0.28;
        bg.position.set(side * 0.3, -0.22, -0.32);
        bg.rotation.set(0.08, -side * 0.22, side * 0.15);
        g.add(bg);
        return bg;
      };

      const leftBladeGroup = buildForearmBlade(-1);
      const rightBladeGroup = buildForearmBlade(1);

      const slashArcMesh = new THREE.Mesh(
        this.trackGeo(new THREE.RingGeometry(0.28, 0.48, 20, 1, -1.1, 2.2)),
        this.matSlashArc,
      );
      slashArcMesh.position.set(0, -0.02, -0.58);
      slashArcMesh.visible = false;
      g.add(slashArcMesh);

      const dummyBolt = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.001, 0.001, 0.001)), this.matPolymer);
      dummyBolt.visible = false;
      g.add(dummyBolt);
      const muzzleAnchor = new THREE.Object3D();
      muzzleAnchor.position.set(0, 0, -0.6);
      g.add(muzzleAnchor);
      const ejectAnchor = new THREE.Object3D();
      g.add(ejectAnchor);
      const flashMesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.001, 0.001, 0.001)), this.matFlash);
      flashMesh.visible = false;
      g.add(flashMesh);
      const flashLight = new THREE.PointLight(bladeEdgeColor, 0, 5, 2);
      g.add(flashLight);

      this.root.add(g);
      this.rig = {
        root: g,
        magGroup,
        boltMesh: dummyBolt,
        muzzleAnchor,
        ejectAnchor,
        flashMesh,
        flashLight,
        laserBeam: null,
        slashArcMesh,
        leftBladeGroup,
        rightBladeGroup,
        baseMagPos: new THREE.Vector3(),
        baseBoltPos: new THREE.Vector3(),
        hipOffset: new THREE.Vector3(0, 0, 0),
        adsOffset: new THREE.Vector3(0, 0.04, -0.06),
        isMelee: true,
        isTwinBlades: true,
        isRevolver: false,
      };
      return;
    }

    // ==========================================================
    // FIREARMS (10 Weapons: 6 original + 4 new)
    // ==========================================================
    let topRailY = 0.055;
    let opticZ = -0.05;
    let muzzleZ = -0.5;
    let muzzleY = 0.022;
    let underY = -0.032;
    let underZ = -0.26;
    let magPos = new THREE.Vector3(0, -0.09, -0.08);
    let boltPos = new THREE.Vector3(0.032, 0.03, -0.04);
    let hipOffset = new THREE.Vector3(0.22, -0.21, -0.44);
    let adsOffset = new THREE.Vector3(0, -0.088, -0.32);
    let isPistol = false;
    let isRevolver = false;

    if (weaponId === 'pistol') {
      isPistol = true;
      box(0.036, 0.038, 0.22, this.matPolymer, 0, -0.005, -0.06);
      const slide = box(0.04, 0.036, 0.23, this.matReceiver, 0, 0.026, -0.065);
      const grip = box(0.034, 0.115, 0.052, this.matPolymer, 0, -0.072, 0.022);
      grip.rotation.x = 0.22;
      box(0.012, 0.028, 0.055, this.matPolymer, 0, -0.036, -0.028);
      box(0.042, 0.005, 0.04, this.matCyanGlow, 0, 0.028, -0.02);
      cyl(0.011, 0.011, 0.06, this.matBarrel, 0, 0.024, -0.19);
      topRailY = 0.044;
      opticZ = 0.0;
      muzzleZ = -0.22;
      muzzleY = 0.024;
      underY = -0.026;
      underZ = -0.135;
      magPos = new THREE.Vector3(0, -0.085, 0.025);
      boltPos = slide.position.clone();
      hipOffset = new THREE.Vector3(0.19, -0.19, -0.36);
      adsOffset = new THREE.Vector3(0, -0.062, -0.26);

      const magH = equipped.mag === 'ext_mag' ? 0.13 : 0.085;
      const magM = box(0.025, magH, 0.036, this.matBarrel, 0, -0.015, 0, magGroup);
      magM.rotation.x = 0.22;
      if (equipped.mag === 'fast_mag') {
        box(0.032, 0.016, 0.044, this.matAmberTape, 0, -0.048, 0.008, magGroup);
      }
      magGroup.position.copy(magPos);
      g.add(magGroup);

      return this.finishRig(
        g, magGroup, slide, equipped,
        topRailY, opticZ, muzzleZ, muzzleY, underY, underZ,
        magPos, boltPos, hipOffset, adsOffset, true, false,
      );
    }

    if (weaponId === 'revolver') {
      isPistol = true;
      isRevolver = true;
      // Heavy frame & ergonomic angled grip
      box(0.042, 0.048, 0.14, this.matReceiver, 0, 0.005, -0.02);
      box(0.038, 0.018, 0.34, this.matAccent, 0, 0.056, -0.16); // Top vented rib
      // Long massive underlug barrel
      box(0.036, 0.064, 0.24, this.matReceiver, 0, 0.022, -0.22);
      cyl(0.016, 0.016, 0.26, this.matBarrel, 0, 0.034, -0.22);
      box(0.04, 0.008, 0.12, this.matAmberTape, 0, 0.012, -0.22);
      const grip = box(0.038, 0.13, 0.058, this.matPolymer, 0, -0.072, 0.045);
      grip.rotation.x = 0.34;
      // Trigger guard
      box(0.014, 0.032, 0.064, this.matBarrel, 0, -0.038, -0.025);
      // Exposed hammer (acts as boltMesh)
      const hammer = box(0.016, 0.026, 0.026, this.matAccent, 0, 0.048, 0.052);

      // 6-shot revolving cylinder drum (inside magGroup so it swings out on reload!)
      const drumRad = equipped.mag === 'ext_mag' ? 0.038 : 0.032;
      cyl(drumRad, drumRad, 0.078, this.matBarrel, 0, 0, 0, Math.PI / 2, magGroup);
      cyl(drumRad + 0.002, drumRad + 0.002, 0.014, this.matAmberTape, 0, 0, 0, Math.PI / 2, magGroup);
      magPos = new THREE.Vector3(0, 0.016, -0.055);
      magGroup.position.copy(magPos);
      g.add(magGroup);

      topRailY = 0.066;
      opticZ = -0.12;
      muzzleZ = -0.35;
      muzzleY = 0.034;
      underY = -0.012;
      underZ = -0.22;
      boltPos = hammer.position.clone();
      hipOffset = new THREE.Vector3(0.2, -0.19, -0.37);
      adsOffset = new THREE.Vector3(0, -0.084, -0.27);

      return this.finishRig(
        g, magGroup, hammer, equipped,
        topRailY, opticZ, muzzleZ, muzzleY, underY, underZ,
        magPos, boltPos, hipOffset, adsOffset, true, true,
      );
    }

    if (weaponId === 'smg') {
      box(0.052, 0.068, 0.32, this.matReceiver, 0, 0.01, -0.08);
      box(0.046, 0.048, 0.18, this.matPolymer, 0, 0.006, -0.27);
      box(0.056, 0.014, 0.36, this.matAccent, 0, 0.048, -0.11);
      box(0.054, 0.006, 0.11, this.matCyanGlow, 0, 0.022, -0.14);
      const grip = box(0.036, 0.11, 0.048, this.matPolymer, 0, -0.068, 0.03);
      grip.rotation.x = 0.24;
      box(0.028, 0.048, 0.16, this.matBarrel, 0, 0.01, 0.15);
      cyl(0.012, 0.012, 0.14, this.matBarrel, 0, 0.018, -0.39);

      topRailY = 0.056;
      opticZ = -0.06;
      muzzleZ = -0.46;
      muzzleY = 0.018;
      underY = -0.022;
      underZ = -0.27;
      magPos = new THREE.Vector3(0, -0.095, -0.14);
      boltPos = new THREE.Vector3(0.03, 0.028, -0.07);
      hipOffset = new THREE.Vector3(0.21, -0.2, -0.4);
      adsOffset = new THREE.Vector3(0, -0.08, -0.28);
    } else if (weaponId === 'burst') {
      // B-99 Burst Vector: blocky downward-recoil-housing futuristic carbine
      box(0.056, 0.096, 0.36, this.matReceiver, 0, -0.002, -0.12);
      box(0.06, 0.016, 0.44, this.matAccent, 0, 0.052, -0.14);
      box(0.062, 0.01, 0.22, this.matCyanGlow, 0, 0.022, -0.18);
      // Angled front recoil housing
      const housing = box(0.048, 0.11, 0.11, this.matPolymer, 0, -0.048, -0.22);
      housing.rotation.x = 0.32;
      const grip = box(0.036, 0.115, 0.048, this.matPolymer, 0, -0.07, 0.04);
      grip.rotation.x = 0.26;
      box(0.04, 0.078, 0.18, this.matPolymer, 0, 0.005, 0.17);
      cyl(0.014, 0.014, 0.22, this.matBarrel, 0, 0.018, -0.4);

      topRailY = 0.06;
      opticZ = -0.07;
      muzzleZ = -0.52;
      muzzleY = 0.018;
      underY = -0.045;
      underZ = -0.29;
      magPos = new THREE.Vector3(0, -0.11, -0.22);
      boltPos = new THREE.Vector3(0.032, 0.03, -0.08);
      hipOffset = new THREE.Vector3(0.21, -0.21, -0.42);
      adsOffset = new THREE.Vector3(0, -0.084, -0.29);
    } else if (weaponId === 'rifle') {
      box(0.056, 0.074, 0.36, this.matReceiver, 0, 0.012, -0.08);
      box(0.052, 0.056, 0.28, this.matPolymer, 0, 0.016, -0.36);
      box(0.058, 0.014, 0.56, this.matAccent, 0, 0.052, -0.19);
      box(0.058, 0.007, 0.14, this.matCyanGlow, 0, 0.026, -0.12);
      const grip = box(0.038, 0.115, 0.05, this.matPolymer, 0, -0.072, 0.045);
      grip.rotation.x = 0.26;
      box(0.044, 0.088, 0.22, this.matPolymer, 0, -0.004, 0.19);
      cyl(0.013, 0.013, 0.2, this.matBarrel, 0, 0.022, -0.56);

      topRailY = 0.06;
      opticZ = -0.07;
      muzzleZ = -0.66;
      muzzleY = 0.022;
      underY = -0.018;
      underZ = -0.36;
      magPos = new THREE.Vector3(0, -0.098, -0.13);
      boltPos = new THREE.Vector3(0.033, 0.028, -0.05);
      hipOffset = new THREE.Vector3(0.22, -0.21, -0.44);
      adsOffset = new THREE.Vector3(0, -0.084, -0.31);
    } else if (weaponId === 'shotgun') {
      box(0.064, 0.082, 0.38, this.matReceiver, 0, 0.01, -0.08);
      box(0.066, 0.014, 0.42, this.matAccent, 0, 0.054, -0.12);
      box(0.068, 0.058, 0.24, this.matPolymer, 0, -0.018, -0.39);
      box(0.07, 0.008, 0.06, this.matAmberTape, 0, -0.018, -0.39);
      cyl(0.019, 0.019, 0.46, this.matBarrel, 0, 0.028, -0.48);
      cyl(0.016, 0.016, 0.42, this.matAccent, 0, -0.01, -0.46);
      const grip = box(0.042, 0.12, 0.054, this.matPolymer, 0, -0.072, 0.06);
      grip.rotation.x = 0.28;
      box(0.05, 0.095, 0.24, this.matPolymer, 0, -0.008, 0.21);

      topRailY = 0.062;
      opticZ = -0.07;
      muzzleZ = -0.71;
      muzzleY = 0.028;
      underY = -0.048;
      underZ = -0.39;
      magPos = new THREE.Vector3(0, -0.06, -0.21);
      boltPos = new THREE.Vector3(0.036, 0.026, -0.06);
      hipOffset = new THREE.Vector3(0.24, -0.22, -0.45);
      adsOffset = new THREE.Vector3(0, -0.088, -0.32);
    } else if (weaponId === 'autoshot') {
      // AA-16 Auto-Shredder: tall boxy white/steel auto-shotgun chassis + drum mag
      box(0.076, 0.105, 0.48, this.matReceiver, 0, 0.012, -0.08);
      box(0.068, 0.078, 0.26, this.matPolymer, 0, 0.01, -0.42);
      box(0.08, 0.016, 0.56, this.matAccent, 0, 0.068, -0.16);
      box(0.082, 0.012, 0.16, this.matAmberTape, 0, 0.025, -0.22);
      cyl(0.024, 0.024, 0.28, this.matBarrel, 0, 0.024, -0.62);
      const grip = box(0.044, 0.12, 0.058, this.matPolymer, 0, -0.076, 0.06);
      grip.rotation.x = 0.24;
      box(0.07, 0.115, 0.22, this.matPolymer, 0, 0.008, 0.22);

      topRailY = 0.076;
      opticZ = -0.08;
      muzzleZ = -0.76;
      muzzleY = 0.024;
      underY = -0.032;
      underZ = -0.42;
      magPos = new THREE.Vector3(0, -0.095, -0.18);
      boltPos = new THREE.Vector3(0.042, 0.032, -0.08);
      hipOffset = new THREE.Vector3(0.25, -0.23, -0.46);
      adsOffset = new THREE.Vector3(0, -0.104, -0.33);
    } else if (weaponId === 'dmr') {
      box(0.054, 0.072, 0.44, this.matReceiver, 0, 0.014, -0.1);
      box(0.048, 0.05, 0.34, this.matAccent, 0, 0.018, -0.42);
      box(0.056, 0.014, 0.68, this.matBarrel, 0, 0.054, -0.22);
      box(0.056, 0.006, 0.22, this.matCyanGlow, 0, 0.026, -0.16);
      cyl(0.012, 0.014, 0.32, this.matBarrel, 0, 0.024, -0.72);
      const grip = box(0.038, 0.115, 0.05, this.matPolymer, 0, -0.07, 0.07);
      grip.rotation.x = 0.24;
      box(0.042, 0.095, 0.26, this.matPolymer, 0, -0.004, 0.23);

      topRailY = 0.062;
      opticZ = -0.08;
      muzzleZ = -0.88;
      muzzleY = 0.024;
      underY = -0.014;
      underZ = -0.42;
      magPos = new THREE.Vector3(0, -0.082, -0.12);
      boltPos = new THREE.Vector3(0.032, 0.03, -0.06);
      hipOffset = new THREE.Vector3(0.22, -0.21, -0.46);
      adsOffset = new THREE.Vector3(0, -0.088, -0.31);
    } else if (weaponId === 'railgun') {
      // VOLT-X Railgun: twin parallel magnetic rails + glowing cyan capacitor channel
      box(0.068, 0.088, 0.42, this.matReceiver, 0, 0.01, -0.06);
      // Upper & lower parallel rail bars
      box(0.044, 0.022, 0.68, this.matAccent, 0, 0.046, -0.56);
      box(0.044, 0.022, 0.68, this.matAccent, 0, -0.006, -0.56);
      // Glowing inner magnetic plasma channel
      box(0.016, 0.024, 0.64, this.matCyanGlow, 0, 0.02, -0.54);
      // 4 transverse electromagnetic accelerator coils
      for (let i = 0; i < 4; i++) {
        const cz = -0.34 - i * 0.14;
        box(0.068, 0.078, 0.026, this.matBarrel, 0, 0.02, cz);
        box(0.072, 0.014, 0.012, this.matCyanGlow, 0, 0.02, cz);
      }
      const grip = box(0.04, 0.12, 0.052, this.matPolymer, 0, -0.076, 0.07);
      grip.rotation.x = 0.24;
      box(0.052, 0.105, 0.26, this.matPolymer, 0, 0.0, 0.24);

      topRailY = 0.058;
      opticZ = -0.08;
      muzzleZ = -0.9;
      muzzleY = 0.02;
      underY = -0.022;
      underZ = -0.44;
      magPos = new THREE.Vector3(0, -0.075, -0.14);
      boltPos = new THREE.Vector3(0.038, 0.032, -0.05);
      hipOffset = new THREE.Vector3(0.24, -0.22, -0.47);
      adsOffset = new THREE.Vector3(0, -0.086, -0.31);
    } else {
      // LMG
      box(0.084, 0.098, 0.44, this.matReceiver, 0, 0.016, -0.1);
      box(0.072, 0.07, 0.34, this.matPolymer, 0, 0.018, -0.44);
      box(0.088, 0.018, 0.48, this.matAccent, 0, 0.068, -0.14);
      box(0.088, 0.009, 0.18, this.matAmberTape, 0, 0.034, -0.12);
      cyl(0.018, 0.021, 0.32, this.matBarrel, 0, 0.026, -0.72);
      cyl(0.028, 0.028, 0.24, this.matAccent, 0, 0.026, -0.58);
      const grip = box(0.044, 0.125, 0.056, this.matPolymer, 0, -0.078, 0.08);
      grip.rotation.x = 0.24;
      box(0.064, 0.11, 0.25, this.matPolymer, 0, 0.0, 0.23);

      topRailY = 0.078;
      opticZ = -0.08;
      muzzleZ = -0.88;
      muzzleY = 0.026;
      underY = -0.024;
      underZ = -0.45;
      magPos = new THREE.Vector3(0, -0.105, -0.16);
      boltPos = new THREE.Vector3(0.048, 0.036, -0.07);
      hipOffset = new THREE.Vector3(0.26, -0.24, -0.48);
      adsOffset = new THREE.Vector3(0, -0.108, -0.34);
    }

    // Build Magazine attachment mesh
    if (weaponId === 'lmg') {
      const boxW = equipped.mag === 'ext_mag' ? 0.15 : 0.115;
      box(boxW, 0.115, 0.11, this.matPolymer, 0, 0, 0, magGroup);
      box(boxW + 0.006, 0.016, 0.08, this.matAmberTape, 0, 0.02, 0, magGroup);
    } else if (weaponId === 'autoshot') {
      const r = equipped.mag === 'ext_mag' ? 0.09 : 0.074;
      cyl(r, r, 0.068, this.matPolymer, 0, -0.01, 0, Math.PI / 2, magGroup);
      cyl(r * 0.55, r * 0.55, 0.074, this.matAmberTape, 0, -0.01, 0, Math.PI / 2, magGroup);
    } else if (weaponId === 'railgun') {
      // Glowing capacitor cell pack
      box(0.048, 0.088, 0.095, this.matBarrel, 0, 0, 0, magGroup);
      box(0.052, 0.042, 0.072, this.matCyanGlow, 0, 0, 0, magGroup);
    } else if (weaponId === 'shotgun') {
      const count = equipped.mag === 'ext_mag' ? 6 : 4;
      for (let i = 0; i < count; i++) {
        cyl(0.008, 0.008, 0.048, this.matAmberTape, -0.038, 0.075, -0.04 + i * 0.022, 0, magGroup);
      }
      box(0.036, 0.03, 0.11, this.matBarrel, 0, 0, 0, magGroup);
    } else {
      const isSmg = weaponId === 'smg' || weaponId === 'burst';
      const isDmr = weaponId === 'dmr';
      if (equipped.mag === 'ext_mag') {
        if (isSmg || weaponId === 'rifle') {
          cyl(0.062, 0.062, 0.058, this.matPolymer, 0, -0.01, 0, Math.PI / 2, magGroup);
          cyl(0.038, 0.038, 0.064, this.matAccent, 0, -0.01, 0, Math.PI / 2, magGroup);
        } else {
          const m = box(0.038, 0.18, 0.068, this.matPolymer, 0, -0.025, 0, magGroup);
          m.rotation.x = -0.12;
        }
      } else {
        const mW = isSmg ? 0.028 : 0.036;
        const mH = isDmr ? 0.11 : 0.145;
        const mD = isSmg ? 0.04 : 0.062;
        const m1 = box(mW, mH, mD, this.matPolymer, 0, 0, 0, magGroup);
        m1.rotation.x = weaponId === 'burst' ? 0.28 : -0.14;
        if (equipped.mag === 'fast_mag') {
          const m2 = box(mW, mH, mD, this.matPolymer, mW + 0.008, -0.008, 0, magGroup);
          m2.rotation.x = m1.rotation.x;
          box(mW * 2.3, 0.022, mD + 0.008, this.matAmberTape, mW * 0.5, -0.01, 0, magGroup);
        }
      }
    }

    magGroup.position.copy(magPos);
    g.add(magGroup);

    const boltMesh = box(0.016, 0.014, 0.06, this.matAccent, boltPos.x, boltPos.y, boltPos.z);

    this.finishRig(
      g, magGroup, boltMesh, equipped,
      topRailY, opticZ, muzzleZ, muzzleY, underY, underZ,
      magPos, boltPos, hipOffset, adsOffset, isPistol, isRevolver,
    );
  }

  private finishRig(
    g: THREE.Group,
    magGroup: THREE.Group,
    boltMesh: THREE.Mesh,
    equipped: EquippedAttachments,
    topRailY: number,
    opticZ: number,
    muzzleZ: number,
    muzzleY: number,
    underY: number,
    underZ: number,
    magPos: THREE.Vector3,
    boltPos: THREE.Vector3,
    hipOffset: THREE.Vector3,
    adsOffset: THREE.Vector3,
    isPistol: boolean,
    isRevolver: boolean,
  ): void {
    const box = (
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
    ) => {
      const m = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };

    const cyl = (
      rt: number,
      rb: number,
      len: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rotX = Math.PI / 2,
    ) => {
      const m = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(rt, rb, len, 12)),
        mat,
      );
      m.position.set(x, y, z);
      m.rotation.x = rotX;
      g.add(m);
      return m;
    };

    // 1. OPTIC ATTACHMENT
    if (equipped.optic === 'iron') {
      box(0.008, 0.018, 0.018, this.matAccent, -0.014, topRailY + 0.009, opticZ + 0.04);
      box(0.008, 0.018, 0.018, this.matAccent, 0.014, topRailY + 0.009, opticZ + 0.04);
      box(0.006, 0.02, 0.012, this.matCyanGlow, 0, topRailY + 0.01, muzzleZ + 0.06);
    } else if (equipped.optic === 'reflex') {
      box(0.036, 0.01, 0.064, this.matBarrel, 0, topRailY + 0.005, opticZ);
      box(0.005, 0.034, 0.016, this.matAccent, -0.017, topRailY + 0.025, opticZ - 0.01);
      box(0.005, 0.034, 0.016, this.matAccent, 0.017, topRailY + 0.025, opticZ - 0.01);
      box(0.038, 0.005, 0.016, this.matAccent, 0, topRailY + 0.042, opticZ - 0.01);
      box(0.028, 0.028, 0.002, this.matLens, 0, topRailY + 0.025, opticZ - 0.01);
      box(0.003, 0.003, 0.003, this.matCyanGlow, 0, topRailY + 0.025, opticZ - 0.01);
      adsOffset.y -= 0.022;
    } else if (equipped.optic === 'holo') {
      box(0.048, 0.014, 0.09, this.matPolymer, 0, topRailY + 0.007, opticZ);
      box(0.008, 0.04, 0.072, this.matReceiver, -0.022, topRailY + 0.03, opticZ);
      box(0.008, 0.04, 0.072, this.matReceiver, 0.022, topRailY + 0.03, opticZ);
      box(0.052, 0.008, 0.072, this.matReceiver, 0, topRailY + 0.05, opticZ);
      box(0.036, 0.032, 0.002, this.matLens, 0, topRailY + 0.03, opticZ);
      box(0.004, 0.004, 0.003, this.matCyanGlow, 0, topRailY + 0.03, opticZ);
      adsOffset.y -= 0.026;
    } else if (equipped.optic === 'scope') {
      box(0.034, 0.022, 0.018, this.matBarrel, 0, topRailY + 0.011, opticZ - 0.035);
      box(0.034, 0.022, 0.018, this.matBarrel, 0, topRailY + 0.011, opticZ + 0.035);
      cyl(0.022, 0.022, 0.19, this.matBarrel, 0, topRailY + 0.034, opticZ);
      cyl(0.028, 0.023, 0.055, this.matReceiver, 0, topRailY + 0.034, opticZ - 0.11);
      cyl(0.024, 0.024, 0.004, this.matLens, 0, topRailY + 0.034, opticZ + 0.092);
      adsOffset.y -= 0.032;
    }

    // 2. MUZZLE ATTACHMENT
    let finalMuzzleZ = muzzleZ;
    if (equipped.muzzle === 'suppressor') {
      const len = isPistol ? 0.15 : 0.21;
      const rad = isPistol ? 0.018 : 0.024;
      cyl(rad, rad, len, this.matPolymer, 0, muzzleY, muzzleZ - len / 2);
      cyl(rad + 0.002, rad + 0.002, 0.022, this.matAccent, 0, muzzleY, muzzleZ - 0.02);
      finalMuzzleZ -= len;
    } else if (equipped.muzzle === 'compensator') {
      box(0.032, 0.034, 0.075, this.matAccent, 0, muzzleY + 0.003, muzzleZ - 0.036);
      finalMuzzleZ -= 0.075;
    } else if (equipped.muzzle === 'brake') {
      box(0.044, 0.028, 0.088, this.matReceiver, 0, muzzleY, muzzleZ - 0.042);
      box(0.048, 0.01, 0.014, this.matAmberTape, 0, muzzleY, muzzleZ - 0.06);
      finalMuzzleZ -= 0.088;
    }

    // 3. UNDERBARREL ATTACHMENT
    let laserBeam: THREE.Mesh | null = null;
    if (equipped.underbarrel === 'angled') {
      const ag = box(0.032, 0.034, 0.11, this.matPolymer, 0, underY - 0.016, underZ);
      ag.rotation.x = -0.35;
    } else if (equipped.underbarrel === 'vertical') {
      cyl(0.015, 0.013, 0.1, this.matPolymer, 0, underY - 0.048, underZ, 0);
      cyl(0.017, 0.017, 0.016, this.matAmberTape, 0, underY - 0.055, underZ, 0);
    } else if (equipped.underbarrel === 'laser') {
      box(0.034, 0.024, 0.085, this.matReceiver, 0.016, underY - 0.006, underZ);
      box(0.008, 0.008, 0.008, this.matCyanGlow, 0.02, underY - 0.006, underZ - 0.045);
      const beamLen = 14;
      laserBeam = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.0018, 0.0018, beamLen, 6)),
        this.matLaser,
      );
      laserBeam.rotation.x = Math.PI / 2;
      laserBeam.position.set(0.02, underY - 0.006, underZ - 0.05 - beamLen / 2);
      g.add(laserBeam);
    }

    const muzzleAnchor = new THREE.Object3D();
    muzzleAnchor.position.set(0, muzzleY, finalMuzzleZ - 0.02);
    g.add(muzzleAnchor);

    const ejectAnchor = new THREE.Object3D();
    ejectAnchor.position.set(boltPos.x + 0.025, boltPos.y + 0.01, boltPos.z);
    g.add(ejectAnchor);

    const flashMesh = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.065, 0)),
      this.matFlash,
    );
    flashMesh.position.copy(muzzleAnchor.position);
    flashMesh.visible = false;
    g.add(flashMesh);

    const flashLight = new THREE.PointLight(0xfde68a, 0, 8, 2);
    flashLight.position.set(0, muzzleY, finalMuzzleZ - 0.15);
    g.add(flashLight);

    this.root.add(g);
    this.rig = {
      root: g,
      magGroup,
      boltMesh,
      muzzleAnchor,
      ejectAnchor,
      flashMesh,
      flashLight,
      laserBeam,
      slashArcMesh: null,
      leftBladeGroup: null,
      rightBladeGroup: null,
      baseMagPos: magPos.clone(),
      baseBoltPos: boltPos.clone(),
      hipOffset,
      adsOffset,
      isMelee: false,
      isTwinBlades: false,
      isRevolver,
    };
  }

  public update(
    dt: number,
    adsBlend: number,
    moveSpeedRatio: number,
    isGrounded: boolean,
    isSprinting: boolean,
    reloadPhase: ReloadPhase,
    reloadProgress: number,
    isDeflecting = false,
    isCloaked = false,
  ): void {
    if (!this.rig) return;

    this.applyCloakState(isCloaked);

    this.recoilZ = THREE.MathUtils.damp(this.recoilZ, 0, 18, dt);
    this.recoilPitch = THREE.MathUtils.damp(this.recoilPitch, 0, 15, dt);
    this.recoilRoll = THREE.MathUtils.damp(this.recoilRoll, 0, 14, dt);
    this.boltKick = THREE.MathUtils.damp(this.boltKick, 0, 28, dt);
    this.swayX = THREE.MathUtils.damp(this.swayX, 0, 11, dt);
    this.swayY = THREE.MathUtils.damp(this.swayY, 0, 11, dt);
    this.equipDrop = THREE.MathUtils.damp(this.equipDrop, 0, 14, dt);
    this.deflectBlend = THREE.MathUtils.damp(this.deflectBlend, isDeflecting ? 1 : 0, 16, dt);

    // Stride bob
    if (isGrounded && moveSpeedRatio > 0.08) {
      this.bobPhase += dt * (isSprinting ? 12.5 : 8.5) * Math.min(1.2, moveSpeedRatio);
    } else {
      this.bobPhase += dt * 1.4;
    }
    const bobAmp =
      (isGrounded && moveSpeedRatio > 0.08 ? (isSprinting ? 0.015 : 0.008) : 0.0018) *
      (1 - adsBlend * 0.82);
    const bobX = Math.cos(this.bobPhase) * bobAmp;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * bobAmp * -1.1;

    // ==========================================================
    // MELEE ANIMATION LOOP (3-hit combo + RMB Deflect Guard)
    // ==========================================================
    if (this.rig.isMelee) {
      let slashT = 0;
      if (this.slashTimer > 0) {
        this.slashTimer = Math.max(0, this.slashTimer - dt);
        slashT = 1 - this.slashTimer / this.slashDuration; // 0 -> 1
      }

      if (this.rig.slashArcMesh) {
        if (this.slashTimer > 0 && slashT > 0.12 && slashT < 0.72) {
          this.rig.slashArcMesh.visible = true;
          const arcAlpha = Math.sin(((slashT - 0.12) / 0.6) * Math.PI);
          this.matSlashArc.opacity = arcAlpha * 0.68;
          const zRot =
            this.slashCombo === 0 ? -0.45 : this.slashCombo === 1 ? 2.65 : 0.0;
          this.rig.slashArcMesh.rotation.set(0.35, 0, zRot);
          this.rig.slashArcMesh.scale.setScalar(0.85 + slashT * 0.55);
        } else {
          this.rig.slashArcMesh.visible = false;
          this.matSlashArc.opacity = 0;
        }
      }

      const swing = this.slashTimer > 0 ? Math.sin(slashT * Math.PI) : 0;

      if (this.rig.isTwinBlades && this.rig.leftBladeGroup && this.rig.rightBladeGroup) {
        const lSwing = this.slashCombo === 1 || this.slashCombo === 2 ? swing : 0;
        const rSwing = this.slashCombo === 0 || this.slashCombo === 2 ? swing : 0;
        const gB = this.deflectBlend;

        this.rig.leftBladeGroup.position.set(
          -0.3 + gB * 0.2 + lSwing * 0.28,
          -0.22 + gB * 0.1 + lSwing * 0.08 - this.equipDrop,
          -0.32 - lSwing * 0.22 - gB * 0.08,
        );
        this.rig.leftBladeGroup.rotation.set(
          0.08 - lSwing * 0.65 + gB * 0.25,
          0.22 - lSwing * 0.95 - gB * 0.45,
          -0.15 - gB * 0.65 + lSwing * 0.4,
        );

        this.rig.rightBladeGroup.position.set(
          0.3 - gB * 0.2 - rSwing * 0.28,
          -0.22 + gB * 0.1 + rSwing * 0.08 - this.equipDrop,
          -0.32 - rSwing * 0.22 - gB * 0.08,
        );
        this.rig.rightBladeGroup.rotation.set(
          0.08 - rSwing * 0.65 + gB * 0.25,
          -0.22 + rSwing * 0.95 + gB * 0.45,
          0.15 + gB * 0.65 - rSwing * 0.4,
        );

        this.rig.root.position.set(bobX + this.swayX, bobY + this.swayY, 0);
        this.rig.root.rotation.set(0, 0, 0);
        return;
      }

      // Katana animation
      const dir = this.slashCombo === 1 ? -1 : 1;
      const gB = this.deflectBlend;
      const sx = THREE.MathUtils.lerp(this.rig.hipOffset.x, this.rig.adsOffset.x, gB);
      const sy = THREE.MathUtils.lerp(this.rig.hipOffset.y, this.rig.adsOffset.y, gB);
      const sz = THREE.MathUtils.lerp(this.rig.hipOffset.z, this.rig.adsOffset.z, gB);

      this.rig.root.position.set(
        sx + bobX + this.swayX - swing * 0.42 * dir,
        sy + bobY + this.swayY - this.equipDrop + swing * 0.08,
        sz - swing * 0.16,
      );
      this.rig.root.rotation.set(
        -swing * (this.slashCombo === 2 ? 1.15 : 0.85) - this.equipDrop * 1.4 - gB * 0.15,
        swing * 0.95 * dir + gB * 0.18,
        gB * 1.18 + swing * (this.slashCombo === 2 ? 1.1 : 0.72 * dir),
      );
      return;
    }

    // ==========================================================
    // FIREARM ANIMATION LOOP
    // ==========================================================
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      this.rig.flashMesh.visible = this.flashTimer > 0;
      this.rig.flashLight.intensity = this.flashTimer > 0 ? 18 : 0;
    } else {
      this.rig.flashMesh.visible = false;
      this.rig.flashLight.intensity = 0;
    }

    if (this.rig.laserBeam) {
      this.rig.laserBeam.visible = adsBlend < 0.7;
    }

    const targetX = THREE.MathUtils.lerp(this.rig.hipOffset.x, this.rig.adsOffset.x, adsBlend);
    const targetY = THREE.MathUtils.lerp(this.rig.hipOffset.y, this.rig.adsOffset.y, adsBlend);
    const targetZ = THREE.MathUtils.lerp(this.rig.hipOffset.z, this.rig.adsOffset.z, adsBlend);

    let relX = 0;
    let relY = 0;
    let relZ = 0;
    let relPitch = 0;
    let relRoll = 0;
    let magDropY = 0;
    let magSwingX = 0;
    let rackPullZ = 0;

    if (reloadPhase !== 'IDLE') {
      if (reloadPhase === 'MAG_OUT') {
        const t = Math.min(1, reloadProgress / 0.35);
        relRoll = 0.42 * t;
        relPitch = 0.18 * t;
        relY = -0.04 * t;
        if (this.rig.isRevolver) {
          magSwingX = -0.055 * t;
        } else {
          magDropY = -0.28 * t * t;
        }
      } else if (reloadPhase === 'MAG_IN') {
        const t = Math.min(1, Math.max(0, (reloadProgress - 0.35) / 0.38));
        relRoll = 0.42 - 0.12 * t;
        relPitch = 0.18 + Math.sin(t * Math.PI) * 0.08;
        relY = -0.04 + (t > 0.8 ? 0.018 * Math.sin(((t - 0.8) / 0.2) * Math.PI) : 0);
        if (this.rig.isRevolver) {
          magSwingX = -0.055 * (1 - t);
        } else {
          magDropY = -0.28 * (1 - t);
        }
      } else if (reloadPhase === 'RACK') {
        const t = Math.min(1, Math.max(0, (reloadProgress - 0.73) / 0.27));
        relRoll = 0.3 * (1 - t);
        relPitch = 0.12 * (1 - t);
        relY = -0.02 * (1 - t);
        relZ = 0.03 * Math.sin(t * Math.PI);
        rackPullZ = 0.055 * Math.sin(t * Math.PI);
      }
    }

    const sprintCant = isSprinting && reloadPhase === 'IDLE' ? 1 - adsBlend : 0;

    this.rig.root.position.set(
      targetX + bobX + this.swayX * (1 - adsBlend * 0.65) + relX - sprintCant * 0.05,
      targetY + bobY + this.swayY * (1 - adsBlend * 0.65) + relY - this.equipDrop - sprintCant * 0.035,
      targetZ + this.recoilZ + relZ,
    );

    this.rig.root.rotation.set(
      this.recoilPitch + relPitch - this.equipDrop * 1.4 - sprintCant * 0.14,
      sprintCant * 0.34,
      this.recoilRoll + relRoll + sprintCant * 0.18,
    );

    this.rig.magGroup.position.set(
      this.rig.baseMagPos.x + magSwingX,
      this.rig.baseMagPos.y + magDropY,
      this.rig.baseMagPos.z,
    );

    this.rig.boltMesh.position.set(
      this.rig.baseBoltPos.x,
      this.rig.baseBoltPos.y,
      this.rig.baseBoltPos.z + this.boltKick * 0.042 + rackPullZ,
    );
  }

  public dispose(): void {
    this.clearRig();
    this.matReceiver.dispose();
    this.matBarrel.dispose();
    this.matPolymer.dispose();
    this.matAccent.dispose();
    this.matCyanGlow.dispose();
    this.matAmberTape.dispose();
    this.matBladeSteel.dispose();
    this.matBladeEdge.dispose();
    this.matSlashArc.dispose();
    this.matLens.dispose();
    this.matFlash.dispose();
    this.matLaser.dispose();
  }
}
