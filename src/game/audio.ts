import type { ReloadPhase, WeaponId } from './types';
import { WEAPON_SPECS } from './weaponsData';

export class TacticalAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private masterGain: GainNode | null = null;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.48;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.48, this.ctx.currentTime, 0.02);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private ready(): { ctx: AudioContext; out: GainNode; noise: AudioBuffer } | null {
    if (this.muted || !this.ctx || !this.masterGain || !this.noiseBuffer) return null;
    if (this.ctx.state === 'suspended') return null;
    return { ctx: this.ctx, out: this.masterGain, noise: this.noiseBuffer };
  }

  public playGunshot(weaponId: WeaponId, suppressed: boolean): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out, noise } = r;
    const now = ctx.currentTime;
    const p = WEAPON_SPECS[weaponId].audioProfile;
    const jitter = 0.94 + Math.random() * 0.12;

    // 1. Sub-bass body thump
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = suppressed ? 'sine' : 'triangle';
    const startFreq = (suppressed ? p.baseFreq * 0.78 : p.baseFreq) * jitter;
    const endFreq = (suppressed ? p.endFreq * 1.1 : p.endFreq) * jitter;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(18, endFreq), now + p.duration * 0.8);

    const punch = suppressed ? p.punchGain * 0.42 : p.punchGain;
    oscGain.gain.setValueAtTime(punch, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + p.duration * (suppressed ? 0.55 : 0.9));
    osc.connect(oscGain);
    oscGain.connect(out);
    osc.start(now);
    osc.stop(now + p.duration);

    // 2. Filtered noise crack / muzzle blast
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = suppressed ? 'bandpass' : 'lowpass';
    filter.frequency.setValueAtTime(
      (suppressed ? p.noiseFreq * 1.35 : p.noiseFreq * 2.1) * jitter,
      now,
    );
    filter.frequency.exponentialRampToValueAtTime(
      suppressed ? 620 : 280,
      now + p.duration * (suppressed ? 0.45 : 1.0),
    );
    filter.Q.value = suppressed ? 2.4 : p.noiseQ;

    const nGain = ctx.createGain();
    const crack = suppressed ? p.crackGain * 0.28 : p.crackGain;
    nGain.gain.setValueAtTime(crack, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + p.duration * (suppressed ? 0.5 : 1.15));

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    src.start(now, Math.random() * 0.5, p.duration * 1.2);

    // 3. Mechanical bolt click
    const bolt = ctx.createOscillator();
    const boltGain = ctx.createGain();
    bolt.type = 'square';
    bolt.frequency.setValueAtTime(p.shellPitch * 0.65 * jitter, now + 0.015);
    bolt.frequency.exponentialRampToValueAtTime(320, now + 0.045);
    boltGain.gain.setValueAtTime(suppressed ? 0.14 : 0.09, now + 0.015);
    boltGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    bolt.connect(boltGain);
    boltGain.connect(out);
    bolt.start(now + 0.015);
    bolt.stop(now + 0.055);

    // 4. Shotgun pump follow-up
    if (weaponId === 'shotgun') {
      this.schedulePumpRack(now + 0.24);
    }
  }

  private schedulePumpRack(startTime: number): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out, noise } = r;
    for (let i = 0; i < 2; i++) {
      const t = startTime + i * 0.11;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = i === 0 ? 1500 : 2100;
      bp.Q.value = 3.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
      src.start(t, Math.random() * 0.4, 0.08);
    }
  }

  public playDryFire(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.03);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playReloadStep(phase: ReloadPhase): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out, noise } = r;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 4.0;

    const g = ctx.createGain();
    if (phase === 'MAG_OUT') {
      bp.frequency.setValueAtTime(1250, now);
      bp.frequency.exponentialRampToValueAtTime(620, now + 0.08);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    } else if (phase === 'MAG_IN') {
      bp.frequency.setValueAtTime(780, now);
      bp.frequency.exponentialRampToValueAtTime(1950, now + 0.06);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    } else if (phase === 'RACK') {
      bp.frequency.setValueAtTime(2200, now);
      bp.frequency.exponentialRampToValueAtTime(1100, now + 0.11);
      g.gain.setValueAtTime(0.25, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    } else {
      return;
    }

    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(now, Math.random() * 0.4, 0.13);
  }

  public playWeaponSwap(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out, noise } = r;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(900, now);
    bp.frequency.exponentialRampToValueAtTime(1600, now + 0.07);
    bp.Q.value = 2.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(now, Math.random() * 0.5, 0.09);
  }

  public playHitMarker(type: 'BODY' | 'CRIT' | 'KILL'): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    if (type === 'BODY') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1350, now);
      osc.frequency.exponentialRampToValueAtTime(750, now + 0.045);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    } else if (type === 'CRIT') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1850, now);
      osc.frequency.setValueAtTime(2480, now + 0.025);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.14);
      g.gain.setValueAtTime(0.26, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    }
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playEnemyShot(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(640 + Math.random() * 110, now);
    osc.frequency.exponentialRampToValueAtTime(175, now + 0.11);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playEnemySurgeChirp(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.07;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(i === 0 ? 520 : 780, t);
      osc.frequency.exponentialRampToValueAtTime(i === 0 ? 740 : 1080, t + 0.055);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.07);
    }
  }

  public playEnemyShatter(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out, noise } = r;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, now);
    bp.frequency.exponentialRampToValueAtTime(340, now + 0.25);
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(now, Math.random() * 0.3, 0.28);
  }

  public playPlayerHit(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playCoreWarning(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.linearRampToValueAtTime(180, now + 0.18);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playWaveStart(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    // Industrial breach klaxon (two-tone descending hum)
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.28;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 820;
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.linearRampToValueAtTime(245, t + 0.22);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(filter);
      filter.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.25);
    }
  }

  public playWaveClear(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playUiClick(positive = true): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(positive ? 920 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(positive ? 1320 : 190, now + 0.055);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playBladeSlash(fast = false): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out, noise } = r;
    const now = ctx.currentTime;
    const dur = fast ? 0.11 : 0.17;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 3.2;
    bp.frequency.setValueAtTime(fast ? 3400 : 2400, now);
    bp.frequency.exponentialRampToValueAtTime(fast ? 950 : 520, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(now, Math.random() * 0.4, dur + 0.02);

    const hum = ctx.createOscillator();
    const hg = ctx.createGain();
    hum.type = 'sawtooth';
    hum.frequency.setValueAtTime(fast ? 620 : 410, now);
    hum.frequency.exponentialRampToValueAtTime(140, now + dur);
    hg.gain.setValueAtTime(0.11, now);
    hg.gain.exponentialRampToValueAtTime(0.001, now + dur);
    hum.connect(hg);
    hg.connect(out);
    hum.start(now);
    hum.stop(now + dur + 0.01);
  }

  public playParryClang(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const freqs = [1480, 2210, 3120];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.78, now + 0.24);
      g.gain.setValueAtTime(0.22 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.26);
    });
  }

  public playRailgunShot(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out, noise } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.36);
    g.gain.setValueAtTime(0.55, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.4);

    const src = ctx.createBufferSource();
    src.buffer = noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2800, now);
    hp.frequency.exponentialRampToValueAtTime(320, now + 0.32);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.42, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    src.connect(hp);
    hp.connect(ng);
    ng.connect(out);
    src.start(now, Math.random() * 0.3, 0.36);
  }

  public playChronoStart(deep = false): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(deep ? 320 : 240, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.48);
    g.gain.setValueAtTime(0.52, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.54);

    const chime = ctx.createOscillator();
    const cg = ctx.createGain();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(deep ? 1480 : 1120, now);
    chime.frequency.exponentialRampToValueAtTime(380, now + 0.42);
    cg.gain.setValueAtTime(0.16, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    chime.connect(cg);
    cg.connect(out);
    chime.start(now);
    chime.stop(now + 0.45);
  }

  public playFuryRoar(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, now);
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(145, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.48);
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(lp);
    lp.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  public playEmpBlast(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out, noise } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.42);
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.46);

    const src = ctx.createBufferSource();
    src.buffer = noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3200, now);
    bp.Q.value = 1.8;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    src.start(now, Math.random() * 0.4, 0.3);
  }

  public playCloakShimmer(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1600, now);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.28);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playDash(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out, noise } = r;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(now, Math.random() * 0.5, 0.18);
  }

  public playArcZap(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1950 + Math.random() * 600, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.09);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playDoorUnlock(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out, noise } = r;
    const now = ctx.currentTime;
    // Confirmation chime + hydraulic slide rumble
    [523.25, 659.25, 1046.5].forEach((freq, i) => {
      const t = now + i * 0.07;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.24);
    });
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now + 0.12);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.28, now + 0.12);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.88);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(out);
    src.start(now + 0.12, 0.1, 0.8);
  }
}
