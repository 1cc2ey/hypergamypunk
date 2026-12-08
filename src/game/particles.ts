import * as THREE from 'three';

interface ActiveParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  shrink: boolean;
}

interface ActiveTracer {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface ActiveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface ActiveBeam {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

export class ParticlePool {
  public readonly group = new THREE.Group();
  private particles: ActiveParticle[] = [];
  private tracers: ActiveTracer[] = [];
  private rings: ActiveRing[] = [];
  private beams: ActiveBeam[] = [];
  private maxParticles = 180;
  private shellsEnabled = true;

  public setBudget(maxParticles: number, shellsEnabled: boolean): void {
    this.maxParticles = Math.max(24, maxParticles);
    this.shellsEnabled = shellsEnabled;
  }

  private sparkGeo: THREE.BoxGeometry;
  private shardGeo: THREE.BoxGeometry;
  private shellGeo: THREE.CylinderGeometry;
  private ringGeo: THREE.TorusGeometry;
  private beamGeo: THREE.CylinderGeometry;

  private matSpark: THREE.MeshBasicMaterial;
  private matCritSpark: THREE.MeshBasicMaterial;
  private matArcSpark: THREE.MeshBasicMaterial;
  private matShardWhite: THREE.MeshStandardMaterial;
  private matShardSteel: THREE.MeshStandardMaterial;
  private matShell: THREE.MeshStandardMaterial;
  private matTracer: THREE.LineBasicMaterial;
  private matTracerSup: THREE.LineBasicMaterial;
  private matLightning: THREE.LineBasicMaterial;
  private matRicochet: THREE.LineBasicMaterial;

  constructor() {
    this.sparkGeo = new THREE.BoxGeometry(0.055, 0.055, 0.14);
    this.shardGeo = new THREE.BoxGeometry(0.22, 0.28, 0.06);
    this.shellGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.042, 6);
    this.ringGeo = new THREE.TorusGeometry(1, 0.06, 8, 36);
    this.beamGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 8);
    this.beamGeo.rotateX(Math.PI / 2);

    this.matSpark = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    this.matCritSpark = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    this.matArcSpark = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    this.matShardWhite = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.45,
      metalness: 0.1,
    });
    this.matShardSteel = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.3,
      metalness: 0.85,
    });
    this.matShell = new THREE.MeshStandardMaterial({
      color: 0xd9a74a,
      roughness: 0.25,
      metalness: 0.9,
    });
    this.matTracer = new THREE.LineBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.72,
    });
    this.matTracerSup = new THREE.LineBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.35,
    });
    this.matLightning = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.95,
    });
    this.matRicochet = new THREE.LineBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.95,
    });
  }

  public spawnTracer(start: THREE.Vector3, end: THREE.Vector3, suppressed: boolean): void {
    const geo = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const line = new THREE.Line(geo, suppressed ? this.matTracerSup : this.matTracer);
    this.group.add(line);
    this.tracers.push({ line, life: 0.065, maxLife: 0.065 });
  }

  public spawnRicochetBeam(start: THREE.Vector3, end: THREE.Vector3): void {
    const geo = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const line = new THREE.Line(geo, this.matRicochet);
    this.group.add(line);
    this.tracers.push({ line, life: 0.22, maxLife: 0.22 });
  }

  public spawnRailBeam(start: THREE.Vector3, end: THREE.Vector3, color = 0x22d3ee): void {
    const dist = start.distanceTo(end);
    if (dist < 0.1) return;
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.beamGeo, mat);
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.scale.set(1.1, 1.1, dist);
    mesh.lookAt(end);
    this.group.add(mesh);
    this.beams.push({ mesh, mat, life: 0.28, maxLife: 0.28 });
  }

  public spawnLightningArc(start: THREE.Vector3, end: THREE.Vector3): void {
    const segs = 6;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = new THREE.Vector3().lerpVectors(start, end, t);
      if (i > 0 && i < segs) {
        p.x += (Math.random() - 0.5) * 0.42;
        p.y += (Math.random() - 0.5) * 0.42;
        p.z += (Math.random() - 0.5) * 0.42;
      }
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(geo, this.matLightning);
    this.group.add(line);
    this.tracers.push({ line, life: 0.2, maxLife: 0.2 });
  }

  public spawnShockwaveRing(
    center: THREE.Vector3,
    maxRadius: number,
    color = 0x22d3ee,
    duration = 0.48,
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(center.x, Math.max(0.18, center.y), center.z);
    mesh.scale.setScalar(0.4);
    this.group.add(mesh);
    this.rings.push({ mesh, mat, life: duration, maxLife: duration, maxScale: maxRadius });
  }

  public spawnImpactSparks(
    point: THREE.Vector3,
    normal: THREE.Vector3,
    count: number,
    isCrit = false,
    isArc = false,
  ): void {
    if (this.particles.length >= this.maxParticles) return;
    const actualCount =
      this.maxParticles < 80 ? Math.max(1, Math.ceil(count * 0.45)) : count;
    const mat = isArc
      ? this.matArcSpark
      : isCrit
        ? this.matCritSpark
        : this.matSpark;
    for (let i = 0; i < actualCount; i++) {
      const m = new THREE.Mesh(this.sparkGeo, mat);
      m.position.copy(point);
      const speed = 2.5 + Math.random() * 5.8;
      const vel = new THREE.Vector3(
        normal.x + (Math.random() - 0.5) * 1.4,
        normal.y + Math.random() * 1.1,
        normal.z + (Math.random() - 0.5) * 1.4,
      )
        .normalize()
        .multiplyScalar(speed);
      this.group.add(m);
      this.particles.push({
        mesh: m,
        vel,
        rotVel: new THREE.Vector3(
          Math.random() * 14,
          Math.random() * 14,
          Math.random() * 14,
        ),
        life: 0.22 + Math.random() * 0.18,
        maxLife: 0.38,
        gravity: 14,
        shrink: true,
      });
    }
  }

  public spawnShellCasing(
    pos: THREE.Vector3,
    rightDir: THREE.Vector3,
    upDir: THREE.Vector3,
  ): void {
    if (!this.shellsEnabled || this.particles.length >= this.maxParticles) return;
    const m = new THREE.Mesh(this.shellGeo, this.matShell);
    m.position.copy(pos);
    const vel = rightDir
      .clone()
      .multiplyScalar(1.8 + Math.random() * 1.1)
      .addScaledVector(upDir, 1.4 + Math.random() * 0.8);
    this.group.add(m);
    this.particles.push({
      mesh: m,
      vel,
      rotVel: new THREE.Vector3(12 + Math.random() * 12, 8, 16),
      life: 0.65,
      maxLife: 0.65,
      gravity: 12,
      shrink: false,
    });
  }

  public spawnMonolithShatter(center: THREE.Vector3): void {
    const count = this.maxParticles < 80 ? 6 : this.maxParticles < 130 ? 10 : 14;
    for (let i = 0; i < count; i++) {
      const isChartShard = i % 2 === 0;
      const m = new THREE.Mesh(
        this.shardGeo,
        isChartShard ? this.matShardWhite : this.matShardSteel,
      );
      m.position.set(
        center.x + (Math.random() - 0.5) * 0.9,
        center.y + 0.8 + Math.random() * 1.2,
        center.z + (Math.random() - 0.5) * 0.6,
      );
      m.scale.setScalar(0.55 + Math.random() * 0.9);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 8.5,
        2.5 + Math.random() * 5.2,
        (Math.random() - 0.5) * 8.5,
      );
      this.group.add(m);
      this.particles.push({
        mesh: m,
        vel,
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
        ),
        life: 0.85 + Math.random() * 0.55,
        maxLife: 1.4,
        gravity: 16,
        shrink: true,
      });
    }
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.04) {
        p.mesh.position.y = 0.04;
        p.vel.y *= -0.36;
        p.vel.x *= 0.68;
        p.vel.z *= 0.68;
      }
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      p.mesh.rotation.z += p.rotVel.z * dt;
      if (p.shrink) {
        const s = Math.max(0.01, p.life / p.maxLife);
        p.mesh.scale.setScalar(s);
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.group.remove(t.line);
        t.line.geometry.dispose();
        this.tracers.splice(i, 1);
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.group.remove(r.mesh);
        r.mat.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - prog, 2.5);
      r.mesh.scale.setScalar(0.4 + eased * r.maxScale);
      r.mat.opacity = (1 - prog) * 0.85;
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.group.remove(b.mesh);
        b.mat.dispose();
        this.beams.splice(i, 1);
        continue;
      }
      const ratio = b.life / b.maxLife;
      b.mat.opacity = ratio * 0.92;
      b.mesh.scale.x = 0.25 + ratio * 1.1;
      b.mesh.scale.y = 0.25 + ratio * 1.1;
    }
  }

  public clear(): void {
    for (const p of this.particles) this.group.remove(p.mesh);
    this.particles = [];
    for (const t of this.tracers) {
      this.group.remove(t.line);
      t.line.geometry.dispose();
    }
    this.tracers = [];
    for (const r of this.rings) {
      this.group.remove(r.mesh);
      r.mat.dispose();
    }
    this.rings = [];
    for (const b of this.beams) {
      this.group.remove(b.mesh);
      b.mat.dispose();
    }
    this.beams = [];
  }

  public dispose(): void {
    this.clear();
    this.sparkGeo.dispose();
    this.shardGeo.dispose();
    this.shellGeo.dispose();
    this.ringGeo.dispose();
    this.beamGeo.dispose();
    this.matSpark.dispose();
    this.matCritSpark.dispose();
    this.matArcSpark.dispose();
    this.matShardWhite.dispose();
    this.matShardSteel.dispose();
    this.matShell.dispose();
    this.matTracer.dispose();
    this.matTracerSup.dispose();
    this.matLightning.dispose();
    this.matRicochet.dispose();
  }
}
