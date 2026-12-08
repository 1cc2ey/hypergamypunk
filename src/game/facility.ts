import * as THREE from 'three';
import type { AABB, CoverNode, WingId, WingStatus } from './types';
import {
  createBarrierTexture,
  createFloorTexture,
  createHazardStripeTexture,
  createLoreSignTexture,
  createServerRackTexture,
  createWallPanelTexture,
} from './textures';

export interface DoorInteractable {
  wingId: WingId;
  pos: THREE.Vector3;
  name: string;
  cost: number;
  perkLabel: string;
}

export interface FacilityArena {
  group: THREE.Group;
  colliders: AABB[];
  coverNodes: CoverNode[];
  baseSpawnPoints: THREE.Vector3[];
  wingSpawnPoints: Record<WingId, THREE.Vector3[]>;
  doors: DoorInteractable[];
  ripperBenchPos: THREE.Vector3;
  ammoCratePos: THREE.Vector3;
  corePosition: THREE.Vector3;
  coreRadius: number;
  raycastMeshes: THREE.Object3D[];
  unlockWing: (wingId: WingId) => void;
  resetWings: () => void;
  getFloorHeightAt: (x: number, z: number) => number;
  getActiveBoundsCheck: (x: number, z: number, unlocked: Record<WingId, WingStatus>) => {
    x: number;
    z: number;
  };
  update: (
    dt: number,
    elapsed: number,
    coreIntegrity: number,
    underAttack: boolean,
  ) => void;
  setQuality: (shadowsEnabled: boolean, shadowSize: number, reducedLights: boolean) => void;
  dispose: () => void;
}

export function createInitialWingsState(): Record<WingId, WingStatus> {
  return {
    north: {
      id: 'north',
      name: 'SERVER ANNEX',
      cost: 300,
      perkLabel: '+25% Grant Credits on all kills',
      unlocked: false,
    },
    east: {
      id: 'east',
      name: 'CHROME RIPPER LAB',
      cost: 350,
      perkLabel: '+35 Neural Capacity & Ripper Bench [E]',
      unlocked: false,
    },
    south: {
      id: 'south',
      name: 'CRYO ARMORY VAULT',
      cost: 400,
      perkLabel: '-15% Shop Prices & Free Ammo Crate/Wave',
      unlocked: false,
    },
    west: {
      id: 'west',
      name: 'REACTOR OVERLOOK',
      cost: 450,
      perkLabel: 'Sniper Catwalk & -30% Core Damage',
      unlocked: false,
    },
  };
}

export function buildFacilityArena(
  maxAniso: number,
  isSoftwareGl: boolean,
): FacilityArena {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const coverNodes: CoverNode[] = [];
  const raycastMeshes: THREE.Object3D[] = [];
  const disposables: { dispose: () => void }[] = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const ARENA_HALF = 25;
  const WALL_HEIGHT = 9.5;
  const WING_DEPTH = 15;
  const WING_HALF_W = 8.5;
  const DOOR_OPEN_W = 6.8;
  let coverIdSeq = 0;

  // Textures
  const floorTex = createFloorTexture(maxAniso);
  track(floorTex.map);
  track(floorTex.roughnessMap);
  const wallTex = track(createWallPanelTexture(maxAniso));
  const hazardTex = track(createHazardStripeTexture(maxAniso, 10));
  const barrierTex = track(createBarrierTexture(maxAniso));
  const serverTex = track(createServerRackTexture(maxAniso));

  // Shared materials
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: floorTex.map,
      roughnessMap: floorTex.roughnessMap,
      roughness: 0.72,
      metalness: 0.28,
    }),
  );

  const wingFloorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x162230,
      roughness: 0.58,
      metalness: 0.44,
    }),
  );

  const ceilingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0c1219,
      roughness: 0.85,
      metalness: 0.35,
    }),
  );

  const wallMat = track(
    new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.52,
      metalness: 0.62,
    }),
  );

  const darkSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x16202b,
      roughness: 0.34,
      metalness: 0.82,
    }),
  );

  const brushedTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b4d61,
      roughness: 0.26,
      metalness: 0.88,
    }),
  );

  const barrierMat = track(
    new THREE.MeshStandardMaterial({
      map: barrierTex,
      roughness: 0.88,
      metalness: 0.08,
    }),
  );

  const serverMat = track(
    new THREE.MeshStandardMaterial({
      map: serverTex,
      roughness: 0.42,
      metalness: 0.65,
      emissive: new THREE.Color(0x0d2633),
      emissiveMap: serverTex,
      emissiveIntensity: 0.55,
    }),
  );

  const hazardMat = track(
    new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.75,
      metalness: 0.15,
    }),
  );

  const cyanStripMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    }),
  );

  const amberStripMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.1,
      roughness: 0.2,
    }),
  );

  const violetStripMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xa78bfa,
      emissive: 0x8b5cf6,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    }),
  );

  const overheadFixtureMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      emissive: 0x7dd3fc,
      emissiveIntensity: 1.45,
      roughness: 0.15,
    }),
  );

  const addSolidBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    yBottom: number,
    z: number,
    mat: THREE.Material,
    opts?: {
      blocksSight?: boolean;
      isLowCover?: boolean;
      castShadow?: boolean;
      raycast?: boolean;
      addCollider?: boolean;
      doorWingId?: WingId;
    },
  ): THREE.Mesh => {
    const geo = track(new THREE.BoxGeometry(w, h, d));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, yBottom + h / 2, z);
    mesh.castShadow = opts?.castShadow ?? true;
    mesh.receiveShadow = true;
    group.add(mesh);

    if (opts?.raycast !== false) {
      raycastMeshes.push(mesh);
    }
    if (opts?.addCollider !== false) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: yBottom,
        maxY: yBottom + h,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        blocksSight: opts?.blocksSight ?? true,
        isLowCover: opts?.isLowCover ?? false,
        doorWingId: opts?.doorWingId,
      });
    }
    return mesh;
  };

  const addCoverNode = (
    x: number,
    z: number,
    nx: number,
    nz: number,
    isLow: boolean,
    lane: CoverNode['lane'],
    wingId?: WingId,
  ) => {
    coverNodes.push({
      id: coverIdSeq++,
      x,
      z,
      normalX: nx,
      normalZ: nz,
      isLow,
      lane,
      occupiedBy: null,
      wingId,
    });
  };

  // ==========================================================
  // CENTRAL FLOOR & CEILING
  // ==========================================================
  const floor = new THREE.Mesh(
    track(new THREE.PlaneGeometry(ARENA_HALF * 2, ARENA_HALF * 2)),
    floorMat,
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  raycastMeshes.push(floor);

  const ceiling = new THREE.Mesh(
    track(new THREE.PlaneGeometry(ARENA_HALF * 2, ARENA_HALF * 2)),
    ceilingMat,
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = WALL_HEIGHT;
  group.add(ceiling);

  // Ceiling structural trusses & glowing overhead lab panels
  for (let z = -18; z <= 18; z += 9) {
    addSolidBox(ARENA_HALF * 2, 0.55, 0.6, 0, WALL_HEIGHT - 0.55, z, darkSteelMat, {
      addCollider: false,
      castShadow: false,
      raycast: false,
    });
    for (let x = -14; x <= 14; x += 14) {
      if (z === 0 && x === 0) continue;
      addSolidBox(4.2, 0.14, 1.1, x, WALL_HEIGHT - 0.18, z + 3.2, overheadFixtureMat, {
        addCollider: false,
        castShadow: false,
        raycast: false,
      });
    }
  }

  // ==========================================================
  // SPLIT PERIMETER WALLS (Leaving 6.8m openings for 4 wings)
  // ==========================================================
  const wallThick = 1.2;
  const segLen = ARENA_HALF - DOOR_OPEN_W / 2; // 21.6m each side
  const segCenter = DOOR_OPEN_W / 2 + segLen / 2; // 14.2m
  const lintelH = WALL_HEIGHT - 4.7;

  // North (z = -25) & South (z = +25)
  for (const sign of [-1, 1]) {
    const wz = sign * (ARENA_HALF + wallThick / 2);
    addSolidBox(segLen, WALL_HEIGHT, wallThick, -segCenter, 0, wz, wallMat, { castShadow: false });
    addSolidBox(segLen, WALL_HEIGHT, wallThick, segCenter, 0, wz, wallMat, { castShadow: false });
    addSolidBox(DOOR_OPEN_W, lintelH, wallThick, 0, 4.7, wz, darkSteelMat, {
      castShadow: false,
      addCollider: false,
    });
  }

  // East (x = +25) & West (x = -25)
  for (const sign of [-1, 1]) {
    const wx = sign * (ARENA_HALF + wallThick / 2);
    addSolidBox(wallThick, WALL_HEIGHT, segLen, wx, 0, -segCenter, wallMat, { castShadow: false });
    addSolidBox(wallThick, WALL_HEIGHT, segLen, wx, 0, segCenter, wallMat, { castShadow: false });
    addSolidBox(wallThick, lintelH, DOOR_OPEN_W, wx, 4.7, 0, darkSteelMat, {
      castShadow: false,
      addCollider: false,
    });
  }

  // Angled octagonal corner buttresses
  const cornerCoords = [
    [-21.8, -21.8],
    [21.8, -21.8],
    [-21.8, 21.8],
    [21.8, 21.8],
  ];
  for (const [cx, cz] of cornerCoords) {
    addSolidBox(6.0, WALL_HEIGHT, 6.0, cx, 0, cz, darkSteelMat, { castShadow: false });
    const sx = cx > 0 ? cx - 3.05 : cx + 3.05;
    addSolidBox(0.12, WALL_HEIGHT - 1.5, 0.25, sx, 0.75, cz, cyanStripMat, {
      addCollider: false,
      castShadow: false,
      raycast: false,
    });
  }

  // ==========================================================
  // 4 BASE ARCHIVE BREACH SPAWN ALCOVES (Active from Wave 1!)
  // ==========================================================
  const baseSpawnPoints: THREE.Vector3[] = [];
  const breachGlowMats: THREE.MeshStandardMaterial[] = [];
  const baseBreaches: { x: number; z: number; rotY: number; spawn: THREE.Vector3 }[] = [
    { x: -12.5, z: -ARENA_HALF + 0.14, rotY: 0, spawn: new THREE.Vector3(-12.5, 0, -ARENA_HALF + 2.4) },
    { x: 12.5, z: -ARENA_HALF + 0.14, rotY: 0, spawn: new THREE.Vector3(12.5, 0, -ARENA_HALF + 2.4) },
    { x: -12.5, z: ARENA_HALF - 0.14, rotY: Math.PI, spawn: new THREE.Vector3(-12.5, 0, ARENA_HALF - 2.4) },
    { x: 12.5, z: ARENA_HALF - 0.14, rotY: Math.PI, spawn: new THREE.Vector3(12.5, 0, ARENA_HALF - 2.4) },
  ];

  for (let i = 0; i < baseBreaches.length; i++) {
    const b = baseBreaches[i];
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    g.rotation.y = b.rotY;

    const pMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x05080c,
        emissive: 0x3b1f05,
        emissiveIntensity: 0.9,
        roughness: 0.9,
      }),
    );
    breachGlowMats.push(pMat);
    const portal = new THREE.Mesh(track(new THREE.PlaneGeometry(4.4, 3.8)), pMat);
    portal.position.set(0, 1.9, 0.08);
    g.add(portal);

    const frameL = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 4.0, 0.5)), brushedTrimMat);
    frameL.position.set(-2.35, 2.0, 0.2);
    g.add(frameL);
    const frameR = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 4.0, 0.5)), brushedTrimMat);
    frameR.position.set(2.35, 2.0, 0.2);
    g.add(frameR);

    const pad = new THREE.Mesh(track(new THREE.PlaneGeometry(4.8, 1.4)), hazardMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(0, 0.02, 0.95);
    g.add(pad);

    const signTex = track(
      createLoreSignTexture(
        maxAniso,
        `BREACH VENT 0${i + 1}`,
        'HYPERGAMY ARCHIVE',
        'CAUTION: SPECIMENS ACTIVE',
        'amber',
      ),
    );
    const sign = new THREE.Mesh(
      track(new THREE.PlaneGeometry(4.6, 1.15)),
      track(
        new THREE.MeshStandardMaterial({
          map: signTex,
          emissiveMap: signTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.3,
        }),
      ),
    );
    sign.position.set(0, 4.85, 0.14);
    g.add(sign);

    group.add(g);
    baseSpawnPoints.push(b.spawn);
  }

  // ==========================================================
  // 4 UNLOCKABLE RESEARCH WINGS & SLIDING BLAST DOORS
  // ==========================================================
  const wingDefaults = createInitialWingsState();
  const doors: DoorInteractable[] = [];
  const doorMeshes: Record<WingId, { mesh: THREE.Group; light: THREE.PointLight; targetY: number }> =
    {} as Record<WingId, { mesh: THREE.Group; light: THREE.PointLight; targetY: number }>;
  const wingSpawnPoints: Record<WingId, THREE.Vector3[]> = {
    north: [new THREE.Vector3(0, 0, -ARENA_HALF - WING_DEPTH + 2.5)],
    east: [new THREE.Vector3(ARENA_HALF + WING_DEPTH - 2.5, 0, 0)],
    south: [new THREE.Vector3(0, 0, ARENA_HALF + WING_DEPTH - 2.5)],
    west: [new THREE.Vector3(-ARENA_HALF - WING_DEPTH + 2.5, 0, -4.5)],
  };

  const buildWingDoor = (
    wingId: WingId,
    x: number,
    z: number,
    rotY: number,
    accent: 'cyan' | 'amber' | 'red',
    wingLightPos: THREE.Vector3,
    wingLightColor: number,
  ) => {
    const info = wingDefaults[wingId];
    const doorGroup = new THREE.Group();
    doorGroup.position.set(x, 0, z);
    doorGroup.rotation.y = rotY;

    // Thick armored blast door slab
    const slab = new THREE.Mesh(
      track(new THREE.BoxGeometry(DOOR_OPEN_W + 0.1, 4.7, 0.65)),
      darkSteelMat,
    );
    slab.position.set(0, 2.35, 0);
    slab.castShadow = true;
    doorGroup.add(slab);
    raycastMeshes.push(slab);

    // Hazard strip across bottom of door
    const hz = new THREE.Mesh(track(new THREE.PlaneGeometry(DOOR_OPEN_W - 0.3, 0.7)), hazardMat);
    hz.position.set(0, 0.6, 0.34);
    doorGroup.add(hz);

    // Stencil door plaque showing cost & perk
    const plaqueTex = track(
      createLoreSignTexture(
        maxAniso,
        `SEALED SECTOR // [E] UNLOCK ${info.cost} CR`,
        info.name,
        info.perkLabel.toUpperCase(),
        accent,
      ),
    );
    const plaque = new THREE.Mesh(
      track(new THREE.PlaneGeometry(5.6, 1.4)),
      track(
        new THREE.MeshStandardMaterial({
          map: plaqueTex,
          emissiveMap: plaqueTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.45,
          roughness: 0.35,
        }),
      ),
    );
    plaque.position.set(0, 2.65, 0.34);
    doorGroup.add(plaque);

    group.add(doorGroup);

    // Static outer door frame + overhead banner
    const frameGroup = new THREE.Group();
    frameGroup.position.set(x, 0, z);
    frameGroup.rotation.y = rotY;
    const fL = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 5.1, 1.4)), brushedTrimMat);
    fL.position.set(-DOOR_OPEN_W / 2 - 0.25, 2.55, 0);
    frameGroup.add(fL);
    const fR = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 5.1, 1.4)), brushedTrimMat);
    fR.position.set(DOOR_OPEN_W / 2 + 0.25, 2.55, 0);
    frameGroup.add(fR);
    const fTop = new THREE.Mesh(track(new THREE.BoxGeometry(DOOR_OPEN_W + 1.2, 0.65, 1.4)), brushedTrimMat);
    fTop.position.set(0, 4.9, 0);
    frameGroup.add(fTop);

    const headTex = track(
      createLoreSignTexture(
        maxAniso,
        `${wingId.toUpperCase()} WING // ${info.cost} CR`,
        info.name,
        info.perkLabel.toUpperCase(),
        accent,
      ),
    );
    const headSign = new THREE.Mesh(
      track(new THREE.PlaneGeometry(6.4, 1.6)),
      track(
        new THREE.MeshStandardMaterial({
          map: headTex,
          emissiveMap: headTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.35,
        }),
      ),
    );
    headSign.position.set(0, 6.45, 0.45);
    frameGroup.add(headSign);
    group.add(frameGroup);

    // Dynamic door AABB collider (tagged with doorWingId)
    const isNS = wingId === 'north' || wingId === 'south';
    colliders.push({
      minX: x - (isNS ? DOOR_OPEN_W / 2 : 0.45),
      maxX: x + (isNS ? DOOR_OPEN_W / 2 : 0.45),
      minY: 0,
      maxY: 4.8,
      minZ: z - (isNS ? 0.45 : DOOR_OPEN_W / 2),
      maxZ: z + (isNS ? 0.45 : DOOR_OPEN_W / 2),
      blocksSight: true,
      doorWingId: wingId,
    });

    const wLight = new THREE.PointLight(wingLightColor, 2.5, 24, 1.4);
    wLight.position.copy(wingLightPos);
    group.add(wLight);

    doorMeshes[wingId] = { mesh: doorGroup, light: wLight, targetY: 0 };
    doors.push({
      wingId,
      pos: new THREE.Vector3(x, 1.5, z),
      name: info.name,
      cost: info.cost,
      perkLabel: info.perkLabel,
    });
  };

  // --- WING 1: NORTH SERVER ANNEX (z = -25..-40) ---
  {
    const cz = -ARENA_HALF - WING_DEPTH / 2;
    const fl = new THREE.Mesh(track(new THREE.PlaneGeometry(WING_HALF_W * 2, WING_DEPTH)), wingFloorMat);
    fl.rotation.x = -Math.PI / 2;
    fl.position.set(0, 0.01, cz);
    fl.receiveShadow = true;
    group.add(fl);
    raycastMeshes.push(fl);

    const cl = new THREE.Mesh(track(new THREE.PlaneGeometry(WING_HALF_W * 2, WING_DEPTH)), ceilingMat);
    cl.rotation.x = Math.PI / 2;
    cl.position.set(0, 6.5, cz);
    group.add(cl);

    addSolidBox(WING_HALF_W * 2 + 1, 6.5, 1, 0, 0, -ARENA_HALF - WING_DEPTH - 0.5, wallMat, { castShadow: false });
    addSolidBox(1, 6.5, WING_DEPTH, -WING_HALF_W - 0.5, 0, cz, wallMat, { castShadow: false });
    addSolidBox(1, 6.5, WING_DEPTH, WING_HALF_W + 0.5, 0, cz, wallMat, { castShadow: false });

    // Glowing server rows inside annex
    addSolidBox(1.4, 2.8, 4.2, -4.6, 0, cz - 1.2, serverMat);
    addSolidBox(1.4, 2.8, 4.2, 4.6, 0, cz - 1.2, serverMat);
    addCoverNode(-2.9, cz - 1.2, 1, 0, false, 'N', 'north');
    addCoverNode(2.9, cz - 1.2, -1, 0, false, 'N', 'north');

    // Data Profit Terminal centerpiece
    addSolidBox(2.2, 1.4, 1.4, 0, 0, cz - 2.5, darkSteelMat);
    addSolidBox(1.8, 0.9, 0.15, 0, 1.5, cz - 2.5, cyanStripMat, { addCollider: false });

    buildWingDoor(
      'north',
      0,
      -ARENA_HALF - 0.3,
      0,
      'cyan',
      new THREE.Vector3(0, 4.8, cz),
      0x22d3ee,
    );
  }

  // --- WING 2: EAST CHROME RIPPER LAB (x = 25..40) ---
  const ripperBenchPos = new THREE.Vector3(ARENA_HALF + WING_DEPTH - 4.2, 1.2, 0);
  {
    const cx = ARENA_HALF + WING_DEPTH / 2;
    const fl = new THREE.Mesh(track(new THREE.PlaneGeometry(WING_DEPTH, WING_HALF_W * 2)), wingFloorMat);
    fl.rotation.x = -Math.PI / 2;
    fl.position.set(cx, 0.01, 0);
    fl.receiveShadow = true;
    group.add(fl);
    raycastMeshes.push(fl);

    const cl = new THREE.Mesh(track(new THREE.PlaneGeometry(WING_DEPTH, WING_HALF_W * 2)), ceilingMat);
    cl.rotation.x = Math.PI / 2;
    cl.position.set(cx, 6.5, 0);
    group.add(cl);

    addSolidBox(1, 6.5, WING_HALF_W * 2 + 1, ARENA_HALF + WING_DEPTH + 0.5, 0, 0, wallMat, { castShadow: false });
    addSolidBox(WING_DEPTH, 6.5, 1, cx, 0, -WING_HALF_W - 0.5, wallMat, { castShadow: false });
    addSolidBox(WING_DEPTH, 6.5, 1, cx, 0, WING_HALF_W + 0.5, wallMat, { castShadow: false });

    // Glowing Chrome Implant Cryo-Pods flanking the room
    for (const pz of [-5.2, 5.2]) {
      const pod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.95, 1.05, 3.4, 14)), darkSteelMat);
      pod.position.set(cx + 1.5, 1.7, pz);
      group.add(pod);
      const glow = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.55, 2.2, 12)), violetStripMat);
      glow.position.set(cx + 1.5, 1.7, pz);
      group.add(glow);
      colliders.push({
        minX: cx + 0.5,
        maxX: cx + 2.5,
        minY: 0,
        maxY: 3.4,
        minZ: pz - 1,
        maxZ: pz + 1,
        blocksSight: true,
      });
    }

    // Interactive Ripperdoc Chrome Terminal Bench
    addSolidBox(1.8, 1.2, 3.2, ripperBenchPos.x, 0, ripperBenchPos.z, brushedTrimMat);
    addSolidBox(0.25, 1.1, 2.4, ripperBenchPos.x + 0.3, 1.25, ripperBenchPos.z, violetStripMat, {
      addCollider: false,
    });
    addCoverNode(cx - 1.5, -3.5, -1, 0, true, 'E', 'east');
    addCoverNode(cx - 1.5, 3.5, -1, 0, true, 'E', 'east');

    buildWingDoor(
      'east',
      ARENA_HALF + 0.3,
      0,
      -Math.PI / 2,
      'amber',
      new THREE.Vector3(cx, 4.8, 0),
      0xa78bfa,
    );
  }

  // --- WING 3: SOUTH CRYO ARMORY VAULT (z = 25..40) ---
  const ammoCratePos = new THREE.Vector3(0, 0.9, ARENA_HALF + WING_DEPTH - 4.5);
  {
    const cz = ARENA_HALF + WING_DEPTH / 2;
    const fl = new THREE.Mesh(track(new THREE.PlaneGeometry(WING_HALF_W * 2, WING_DEPTH)), wingFloorMat);
    fl.rotation.x = -Math.PI / 2;
    fl.position.set(0, 0.01, cz);
    fl.receiveShadow = true;
    group.add(fl);
    raycastMeshes.push(fl);

    const cl = new THREE.Mesh(track(new THREE.PlaneGeometry(WING_HALF_W * 2, WING_DEPTH)), ceilingMat);
    cl.rotation.x = Math.PI / 2;
    cl.position.set(0, 6.5, cz);
    group.add(cl);

    addSolidBox(WING_HALF_W * 2 + 1, 6.5, 1, 0, 0, ARENA_HALF + WING_DEPTH + 0.5, wallMat, { castShadow: false });
    addSolidBox(1, 6.5, WING_DEPTH, -WING_HALF_W - 0.5, 0, cz, wallMat, { castShadow: false });
    addSolidBox(1, 6.5, WING_DEPTH, WING_HALF_W + 0.5, 0, cz, wallMat, { castShadow: false });

    // Low armory barriers
    addSolidBox(3.4, 1.2, 0.9, -4.4, 0, cz - 0.8, barrierMat, { isLowCover: true });
    addSolidBox(3.4, 1.2, 0.9, 4.4, 0, cz - 0.8, barrierMat, { isLowCover: true });
    addCoverNode(-4.4, cz + 0.9, 0, -1, true, 'S', 'south');
    addCoverNode(4.4, cz + 0.9, 0, -1, true, 'S', 'south');

    // Interactive Free Ammo Dispenser Crate
    addSolidBox(2.6, 1.1, 1.4, ammoCratePos.x, 0, ammoCratePos.z, darkSteelMat);
    addSolidBox(2.2, 0.16, 1.0, ammoCratePos.x, 1.12, ammoCratePos.z, amberStripMat, {
      addCollider: false,
    });

    buildWingDoor(
      'south',
      0,
      ARENA_HALF + 0.3,
      Math.PI,
      'cyan',
      new THREE.Vector3(0, 4.8, cz),
      0x38bdf8,
    );
  }

  // --- WING 4: WEST REACTOR OVERLOOK (x = -25..-40) with Walkable Sniper Ramp! ---
  {
    const cx = -ARENA_HALF - WING_DEPTH / 2;
    const fl = new THREE.Mesh(track(new THREE.PlaneGeometry(WING_DEPTH, WING_HALF_W * 2)), wingFloorMat);
    fl.rotation.x = -Math.PI / 2;
    fl.position.set(cx, 0.01, 0);
    fl.receiveShadow = true;
    group.add(fl);
    raycastMeshes.push(fl);

    const cl = new THREE.Mesh(track(new THREE.PlaneGeometry(WING_DEPTH, WING_HALF_W * 2)), ceilingMat);
    cl.rotation.x = Math.PI / 2;
    cl.position.set(cx, 7.6, 0);
    group.add(cl);

    addSolidBox(1, 7.6, WING_HALF_W * 2 + 1, -ARENA_HALF - WING_DEPTH - 0.5, 0, 0, wallMat, { castShadow: false });
    addSolidBox(WING_DEPTH, 7.6, 1, cx, 0, -WING_HALF_W - 0.5, wallMat, { castShadow: false });
    addSolidBox(WING_DEPTH, 7.6, 1, cx, 0, WING_HALF_W + 0.5, wallMat, { castShadow: false });

    // Elevated Sniper Platform (x = -33..-39.5, z = -7.5..7.5, height = 2.4m)
    addSolidBox(6.5, 0.35, 15, -36.25, 2.15, 0, brushedTrimMat, { addCollider: false });
    // Support struts underneath
    addSolidBox(0.5, 2.2, 0.5, -33.3, 0, -6.5, darkSteelMat);
    addSolidBox(0.5, 2.2, 0.5, -33.3, 0, 6.5, darkSteelMat);

    // Walkable angled steel ramp (x = -26.5..-33, z = 2.2..6.4, rises 0 -> 2.5m)
    const rampLen = Math.hypot(6.5, 2.5);
    const rampMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(rampLen, 0.25, 4.2)),
      brushedTrimMat,
    );
    rampMesh.position.set(-29.75, 1.25, 4.3);
    rampMesh.rotation.z = -Math.atan2(2.5, 6.5);
    rampMesh.receiveShadow = true;
    group.add(rampMesh);
    raycastMeshes.push(rampMesh);

    // Core Shield Generator glowing turbine pylon
    const gen = new THREE.Mesh(track(new THREE.CylinderGeometry(1.1, 1.3, 4.6, 16)), darkSteelMat);
    gen.position.set(-37.8, 4.6, -4.5);
    group.add(gen);
    const genCoil = new THREE.Mesh(track(new THREE.TorusGeometry(1.35, 0.14, 8, 24)), cyanStripMat);
    genCoil.rotation.x = Math.PI / 2;
    genCoil.position.set(-37.8, 4.8, -4.5);
    group.add(genCoil);

    addCoverNode(-29.5, -3.5, 1, 0, true, 'W', 'west');

    buildWingDoor(
      'west',
      -ARENA_HALF - 0.3,
      0,
      Math.PI / 2,
      'amber',
      new THREE.Vector3(cx, 5.5, 0),
      0xf59e0b,
    );
  }

  // ==========================================================
  // CENTRAL RESEARCH CONTAINMENT CORE (Hero 10-part Group)
  // ==========================================================
  const corePosition = new THREE.Vector3(0, 0, 0);
  const coreRadius = 2.1;
  const coreGroup = new THREE.Group();

  const coreRingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0e2a38,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.55,
      roughness: 0.5,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const coreRing = new THREE.Mesh(track(new THREE.RingGeometry(2.35, 3.35, 32)), coreRingMat);
  coreRing.rotation.x = -Math.PI / 2;
  coreRing.position.y = 0.025;
  coreGroup.add(coreRing);

  const base1 = new THREE.Mesh(track(new THREE.CylinderGeometry(2.15, 2.35, 0.45, 12)), darkSteelMat);
  base1.position.y = 0.225;
  base1.receiveShadow = true;
  base1.castShadow = true;
  coreGroup.add(base1);

  const base2 = new THREE.Mesh(track(new THREE.CylinderGeometry(1.65, 1.9, 0.5, 12)), brushedTrimMat);
  base2.position.y = 0.7;
  base2.castShadow = true;
  coreGroup.add(base2);

  const topCap = new THREE.Mesh(track(new THREE.CylinderGeometry(1.9, 1.65, 1.2, 12)), brushedTrimMat);
  topCap.position.y = 5.4;
  coreGroup.add(topCap);

  const topColumn = new THREE.Mesh(track(new THREE.CylinderGeometry(1.2, 1.4, 3.6, 12)), darkSteelMat);
  topColumn.position.y = 7.7;
  coreGroup.add(topColumn);

  const coreEnergyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 2.4,
      roughness: 0.15,
      metalness: 0.1,
    }),
  );
  const coreColumn = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.68, 0.68, 4.1, 16)),
    coreEnergyMat,
  );
  coreColumn.position.y = 2.95;
  coreGroup.add(coreColumn);

  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xa5f3fc,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      clearcoat: 1.0,
    }),
  );
  const glassTube = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.38, 1.38, 4.05, 24, 1, true)),
    glassMat,
  );
  glassTube.position.y = 2.95;
  glassTube.renderOrder = 3;
  coreGroup.add(glassTube);

  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const strut = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 4.35, 0.24)), darkSteelMat);
    strut.position.set(Math.cos(angle) * 1.56, 2.95, Math.sin(angle) * 1.56);
    strut.rotation.y = -angle;
    strut.castShadow = true;
    coreGroup.add(strut);
    raycastMeshes.push(strut);
  }

  const gimbalA = new THREE.Mesh(track(new THREE.TorusGeometry(1.12, 0.08, 10, 28)), brushedTrimMat);
  gimbalA.position.y = 2.95;
  coreGroup.add(gimbalA);

  const gimbalB = new THREE.Mesh(track(new THREE.TorusGeometry(0.95, 0.06, 10, 24)), cyanStripMat);
  gimbalB.position.y = 2.95;
  coreGroup.add(gimbalB);

  group.add(coreGroup);
  raycastMeshes.push(base1, base2);

  colliders.push({
    minX: -1.85,
    maxX: 1.85,
    minY: 0,
    maxY: 9.5,
    minZ: -1.85,
    maxZ: 1.85,
    blocksSight: true,
  });

  // ==========================================================
  // CENTRAL BAY TACTICAL COVER & 24 COVER NODES
  // ==========================================================
  const pillars: [number, number, CoverNode['lane']][] = [
    [-9.5, -9.5, 'NW'],
    [9.5, -9.5, 'NE'],
    [-9.5, 9.5, 'SW'],
    [9.5, 9.5, 'SE'],
  ];
  for (const [px, pz, lane] of pillars) {
    addSolidBox(2.2, WALL_HEIGHT, 2.2, px, 0, pz, darkSteelMat);
    addSolidBox(2.45, 0.45, 2.45, px, 1.3, pz, brushedTrimMat, {
      addCollider: false,
      castShadow: false,
      raycast: false,
    });
    const sx = px > 0 ? px - 1.14 : px + 1.14;
    const sz = pz > 0 ? pz - 1.14 : pz + 1.14;
    addSolidBox(0.1, 3.8, 0.1, sx, 1.8, sz, cyanStripMat, {
      addCollider: false,
      castShadow: false,
      raycast: false,
    });
    const outX = px > 0 ? 1 : -1;
    const outZ = pz > 0 ? 1 : -1;
    addCoverNode(px + outX * 2.05, pz, -outX, 0, false, lane);
    addCoverNode(px, pz + outZ * 2.05, 0, -outZ, false, lane);
  }

  const innerBarriers: { x: number; z: number; w: number; d: number; lane: CoverNode['lane']; nx: number; nz: number }[] = [
    { x: 0, z: -7.2, w: 3.8, d: 0.85, lane: 'N', nx: 0, nz: 1 },
    { x: 0, z: 7.2, w: 3.8, d: 0.85, lane: 'S', nx: 0, nz: -1 },
    { x: 7.2, z: 0, w: 0.85, d: 3.8, lane: 'E', nx: -1, nz: 0 },
    { x: -7.2, z: 0, w: 0.85, d: 3.8, lane: 'W', nx: 1, nz: 0 },
  ];
  for (const b of innerBarriers) {
    addSolidBox(b.w, 1.18, b.d, b.x, 0, b.z, barrierMat, { isLowCover: true });
    addCoverNode(b.x - b.nx * 1.45, b.z - b.nz * 1.45, b.nx, b.nz, true, b.lane);
  }

  const outerBarriers: { x: number; z: number; w: number; d: number; lane: CoverNode['lane']; nx: number; nz: number }[] = [
    { x: -5.2, z: -15.8, w: 3.4, d: 0.9, lane: 'N', nx: 0, nz: 1 },
    { x: 5.2, z: 15.8, w: 3.4, d: 0.9, lane: 'S', nx: 0, nz: -1 },
    { x: 15.8, z: -5.2, w: 0.9, d: 3.4, lane: 'E', nx: -1, nz: 0 },
    { x: -15.8, z: 5.2, w: 0.9, d: 3.4, lane: 'W', nx: 1, nz: 0 },
    { x: 5.2, z: -15.8, w: 3.2, d: 0.9, lane: 'N', nx: 0, nz: 1 },
    { x: -5.2, z: 15.8, w: 3.2, d: 0.9, lane: 'S', nx: 0, nz: -1 },
    { x: 15.8, z: 5.2, w: 0.9, d: 3.2, lane: 'E', nx: -1, nz: 0 },
    { x: -15.8, z: -5.2, w: 0.9, d: 3.2, lane: 'W', nx: 1, nz: 0 },
  ];
  for (const b of outerBarriers) {
    addSolidBox(b.w, 1.25, b.d, b.x, 0, b.z, barrierMat, { isLowCover: true });
    addCoverNode(b.x - b.nx * 1.5, b.z - b.nz * 1.5, b.nx, b.nz, true, b.lane);
  }

  const servers: { x: number; z: number; w: number; d: number; lane: CoverNode['lane']; nx: number; nz: number }[] = [
    { x: -15.2, z: -14.2, w: 1.4, d: 3.4, lane: 'NW', nx: 1, nz: 0 },
    { x: 15.2, z: -14.2, w: 1.4, d: 3.4, lane: 'NE', nx: -1, nz: 0 },
    { x: -15.2, z: 14.2, w: 1.4, d: 3.4, lane: 'SW', nx: 1, nz: 0 },
    { x: 15.2, z: 14.2, w: 1.4, d: 3.4, lane: 'SE', nx: -1, nz: 0 },
  ];
  for (const s of servers) {
    addSolidBox(s.w, 2.55, s.d, s.x, 0, s.z, serverMat);
    addSolidBox(s.w + 0.14, 0.22, s.d + 0.14, s.x, 2.55, s.z, brushedTrimMat, {
      addCollider: false,
      castShadow: false,
      raycast: false,
    });
    addCoverNode(s.x - s.nx * 1.85, s.z, s.nx, 0, false, s.lane);
  }

  // ==========================================================
  // LIGHTING RIG (Warm/Cool Contrast + Single Shadow Caster)
  // ==========================================================
  const hemi = new THREE.HemisphereLight(0x8ecae6, 0x0f1722, 0.74);
  hemi.position.set(0, WALL_HEIGHT, 0);
  group.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xdff4ff, 1.05);
  keyLight.position.set(12, 22, 10);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 55;
    const d = 28;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
  }
  group.add(keyLight);

  const coreLight = new THREE.PointLight(0x22d3ee, 28, 30, 1.45);
  coreLight.position.set(0, 3.2, 0);
  group.add(coreLight);

  const amberLightA = new THREE.PointLight(0xf59e0b, 16, 26, 1.5);
  amberLightA.position.set(0, 6.0, -18);
  group.add(amberLightA);

  const amberLightB = new THREE.PointLight(0xf59e0b, 16, 26, 1.5);
  amberLightB.position.set(0, 6.0, 18);
  group.add(amberLightB);

  const cyanRimE = new THREE.PointLight(0x38bdf8, 12, 24, 1.6);
  cyanRimE.position.set(18, 5.2, 0);
  group.add(cyanRimE);

  const cyanRimW = new THREE.PointLight(0x38bdf8, 12, 24, 1.6);
  cyanRimW.position.set(-18, 5.2, 0);
  group.add(cyanRimW);

  let currentShadowSize = isSoftwareGl ? 0 : 2048;
  const setQuality = (shadowsEnabled: boolean, shadowSize: number, reducedLights: boolean) => {
    const allowShadows = shadowsEnabled && !isSoftwareGl;
    keyLight.castShadow = allowShadows;
    if (allowShadows && shadowSize !== currentShadowSize) {
      currentShadowSize = shadowSize;
      keyLight.shadow.map?.dispose();
      keyLight.shadow.map = null;
      keyLight.shadow.mapSize.set(shadowSize, shadowSize);
      keyLight.shadow.needsUpdate = true;
    }
    cyanRimE.visible = !reducedLights;
    cyanRimW.visible = !reducedLights;
    amberLightB.visible = !reducedLights;
  };

  const unlockedSet = new Set<WingId>();

  const unlockWing = (wingId: WingId) => {
    unlockedSet.add(wingId);
    doorMeshes[wingId].targetY = 4.75;
    doorMeshes[wingId].light.intensity = 22;
  };

  const resetWings = () => {
    unlockedSet.clear();
    (['north', 'east', 'south', 'west'] as WingId[]).forEach((id) => {
      doorMeshes[id].targetY = 0;
      doorMeshes[id].mesh.position.y = 0;
      doorMeshes[id].light.intensity = 2.5;
    });
  };

  const getFloorHeightAt = (x: number, z: number): number => {
    // Elevated sniper platform inside West Reactor Overlook
    if (x <= -32.9 && x >= -39.8 && z >= -7.8 && z <= 7.8) {
      return 2.5;
    }
    // Walkable angled ramp rising 0 -> 2.5m from x=-26.5 to x=-33
    if (x <= -26.5 && x >= -33.0 && z >= 2.0 && z <= 6.6) {
      const t = THREE.MathUtils.clamp((-26.5 - x) / 6.5, 0, 1);
      return t * 2.5;
    }
    return 0;
  };

  const getActiveBoundsCheck = (
    x: number,
    z: number,
    unlocked: Record<WingId, WingStatus>,
  ) => {
    const inNorth = unlocked.north.unlocked && Math.abs(x) <= WING_HALF_W - 0.6 && z < -ARENA_HALF + 0.5;
    const inSouth = unlocked.south.unlocked && Math.abs(x) <= WING_HALF_W - 0.6 && z > ARENA_HALF - 0.5;
    const inEast = unlocked.east.unlocked && Math.abs(z) <= WING_HALF_W - 0.6 && x > ARENA_HALF - 0.5;
    const inWest = unlocked.west.unlocked && Math.abs(z) <= WING_HALF_W - 0.6 && x < -ARENA_HALF + 0.5;

    let nx = x;
    let nz = z;
    if (inNorth) {
      nx = THREE.MathUtils.clamp(nx, -WING_HALF_W + 0.6, WING_HALF_W - 0.6);
      nz = Math.max(-ARENA_HALF - WING_DEPTH + 0.6, nz);
    } else if (inSouth) {
      nx = THREE.MathUtils.clamp(nx, -WING_HALF_W + 0.6, WING_HALF_W - 0.6);
      nz = Math.min(ARENA_HALF + WING_DEPTH - 0.6, nz);
    } else if (inEast) {
      nz = THREE.MathUtils.clamp(nz, -WING_HALF_W + 0.6, WING_HALF_W - 0.6);
      nx = Math.min(ARENA_HALF + WING_DEPTH - 0.6, nx);
    } else if (inWest) {
      nz = THREE.MathUtils.clamp(nz, -WING_HALF_W + 0.6, WING_HALF_W - 0.6);
      nx = Math.max(-ARENA_HALF - WING_DEPTH + 0.6, nx);
    } else {
      const minX = unlocked.west.unlocked && Math.abs(z) < DOOR_OPEN_W / 2 - 0.4 ? -39.4 : -24.1;
      const maxX = unlocked.east.unlocked && Math.abs(z) < DOOR_OPEN_W / 2 - 0.4 ? 39.4 : 24.1;
      const minZ = unlocked.north.unlocked && Math.abs(x) < DOOR_OPEN_W / 2 - 0.4 ? -39.4 : -24.1;
      const maxZ = unlocked.south.unlocked && Math.abs(x) < DOOR_OPEN_W / 2 - 0.4 ? 39.4 : 24.1;
      nx = THREE.MathUtils.clamp(nx, minX, maxX);
      nz = THREE.MathUtils.clamp(nz, minZ, maxZ);
    }
    return { x: nx, z: nz };
  };

  const _colCyan = new THREE.Color(0x22d3ee);
  const _colAmber = new THREE.Color(0xf59e0b);
  const _colRed = new THREE.Color(0xef4444);
  const _colWork = new THREE.Color();

  const update = (
    dt: number,
    elapsed: number,
    coreIntegrity: number,
    underAttack: boolean,
  ) => {
    const speedMult = underAttack ? 3.2 : 1.0;
    gimbalA.rotation.x += dt * 0.65 * speedMult;
    gimbalA.rotation.y += dt * 0.42 * speedMult;
    gimbalB.rotation.z -= dt * 0.9 * speedMult;
    gimbalB.rotation.x += dt * 0.35 * speedMult;

    // Smoothly slide unlocked blast doors upward into bulkhead
    (['north', 'east', 'south', 'west'] as WingId[]).forEach((id) => {
      const d = doorMeshes[id];
      d.mesh.position.y = THREE.MathUtils.damp(d.mesh.position.y, d.targetY, 4.8, dt);
    });

    if (coreIntegrity > 55) _colWork.copy(_colCyan);
    else if (coreIntegrity > 25) _colWork.copy(_colAmber);
    else _colWork.copy(_colRed);

    if (underAttack && Math.sin(elapsed * 22) > 0) _colWork.lerp(_colRed, 0.7);

    const pulse = 1 + Math.sin(elapsed * (underAttack ? 12 : 2.6)) * 0.14;
    coreEnergyMat.color.copy(_colWork);
    coreEnergyMat.emissive.copy(_colWork);
    coreEnergyMat.emissiveIntensity = 2.2 * pulse;
    coreRingMat.emissive.copy(_colWork);
    coreLight.color.copy(_colWork);
    coreLight.intensity = 26 * pulse;

    amberLightA.intensity = 10 + (0.6 + 0.4 * Math.sin(elapsed * 2.4)) * 12;
    amberLightB.intensity = 10 + (0.6 + 0.4 * Math.sin(elapsed * 2.4 + Math.PI)) * 12;

    const bayPulse = 0.65 + 0.35 * Math.sin(elapsed * 3.1);
    for (const m of breachGlowMats) m.emissiveIntensity = bayPulse;
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return {
    group,
    colliders,
    coverNodes,
    baseSpawnPoints,
    wingSpawnPoints,
    doors,
    ripperBenchPos,
    ammoCratePos,
    corePosition,
    coreRadius,
    raycastMeshes,
    unlockWing,
    resetWings,
    getFloorHeightAt,
    getActiveBoundsCheck,
    update,
    setQuality,
    dispose,
  };
}
