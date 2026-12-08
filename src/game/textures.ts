import * as THREE from 'three';
import { HYPERGAMY_IMAGE_URL } from './types';

function configureColorTexture(
  tex: THREE.Texture,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.Texture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createFloorTexture(maxAniso: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Base dark cold-steel concrete tile
  ctx.fillStyle = '#18212b';
  ctx.fillRect(0, 0, size, size);

  // Subtle gritty surface speckle
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 20 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgba(${v}, ${v + 8}, ${v + 16}, 0.25)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // 2x2 floor plate grid seams
  ctx.strokeStyle = '#0c1219';
  ctx.lineWidth = 5;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  // Inner metallic highlight bevel
  ctx.strokeStyle = 'rgba(148, 178, 204, 0.14)';
  ctx.lineWidth = 2;
  const half = size / 2;
  for (let gx = 0; gx < 2; gx++) {
    for (let gy = 0; gy < 2; gy++) {
      ctx.strokeRect(gx * half + 8, gy * half + 8, half - 16, half - 16);
      // Corner rivets
      ctx.fillStyle = '#2d3d4e';
      const pts = [
        [18, 18],
        [half - 18, 18],
        [18, half - 18],
        [half - 18, half - 18],
      ];
      for (const [rx, ry] of pts) {
        ctx.beginPath();
        ctx.arc(gx * half + rx, gy * half + ry, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Roughness map (linear)
  const rc = document.createElement('canvas');
  rc.width = size;
  rc.height = size;
  const rctx = rc.getContext('2d')!;
  rctx.fillStyle = '#9a9a9a';
  rctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1800; i++) {
    const g = 110 + Math.floor(Math.random() * 85);
    rctx.fillStyle = `rgb(${g},${g},${g})`;
    rctx.fillRect(Math.random() * size, Math.random() * size, 8, 8);
  }
  rctx.strokeStyle = '#e5e5e5';
  rctx.lineWidth = 6;
  rctx.strokeRect(2, 2, size - 4, size - 4);

  const map = new THREE.CanvasTexture(c);
  configureColorTexture(map, maxAniso, 14, 14);

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(14, 14);
  roughnessMap.anisotropy = maxAniso;

  return { map, roughnessMap };
}

export function createWallPanelTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1b2633';
  ctx.fillRect(0, 0, w, h);

  // Horizontal brushed steel streaks
  for (let y = 0; y < h; y += 2) {
    const alpha = 0.03 + Math.random() * 0.04;
    ctx.fillStyle = y % 4 === 0 ? `rgba(200,220,240,${alpha})` : `rgba(5,10,16,${alpha})`;
    ctx.fillRect(0, y, w, 1);
  }

  // Panel frames
  ctx.strokeStyle = '#0d141d';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, w - 8, h - 8);
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.moveTo(0, h * 0.68);
  ctx.lineTo(w, h * 0.68);
  ctx.stroke();

  // Lower dark steel wainscot
  ctx.fillStyle = '#121a24';
  ctx.fillRect(6, h * 0.68 + 3, w - 12, h * 0.32 - 9);

  // Subtle cyan technical stripe
  ctx.fillStyle = '#144c5c';
  ctx.fillRect(0, h * 0.66, w, 5);

  // Rivets along seam
  ctx.fillStyle = '#33465a';
  for (let x = 24; x < w; x += 64) {
    ctx.fillRect(x, h * 0.68 + 14, 5, 5);
    ctx.fillRect(x, 18, 5, 5);
  }

  const tex = new THREE.CanvasTexture(c);
  configureColorTexture(tex, maxAniso, 6, 1);
  return tex;
}

export function createHazardStripeTexture(maxAniso: number, repeatX = 8): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#10161d';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  for (let i = -size; i < size * 2; i += 64) {
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 32, 0);
    ctx.lineTo(i + 32 - size, size);
    ctx.lineTo(i - size, size);
    ctx.closePath();
  }
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  configureColorTexture(tex, maxAniso, repeatX, 1);
  return tex;
}

export function createBarrierTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#2b3642';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 2000; i++) {
    const v = 35 + Math.floor(Math.random() * 35);
    ctx.fillStyle = `rgba(${v},${v + 6},${v + 12},0.35)`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
  }

  // Top amber hazard bar
  ctx.fillStyle = '#111820';
  ctx.fillRect(0, 14, w, 34);
  ctx.fillStyle = '#d97706';
  for (let x = -40; x < w + 40; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x + 22, 14);
    ctx.lineTo(x + 6, 48);
    ctx.lineTo(x - 16, 48);
    ctx.closePath();
    ctx.fill();
  }

  // Stencil code
  ctx.fillStyle = 'rgba(203, 213, 225, 0.45)';
  ctx.font = 'bold 28px monospace';
  ctx.fillText('SEC-09 // COVER', 28, 130);

  ctx.strokeStyle = '#121a22';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  const tex = new THREE.CanvasTexture(c);
  configureColorTexture(tex, maxAniso);
  return tex;
}

export function createServerRackTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0d141c';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#253545';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Horizontal blade units
  for (let y = 24; y < h - 30; y += 34) {
    ctx.fillStyle = '#182430';
    ctx.fillRect(18, y, w - 36, 26);

    // Vent slots
    ctx.fillStyle = '#070b10';
    for (let vx = 28; vx < 150; vx += 10) {
      ctx.fillRect(vx, y + 7, 6, 12);
    }

    // Status LEDs (cyan / amber)
    for (let lx = 172; lx < w - 28; lx += 14) {
      const r = Math.random();
      if (r < 0.48) ctx.fillStyle = '#22d3ee';
      else if (r < 0.72) ctx.fillStyle = '#f59e0b';
      else ctx.fillStyle = '#1e293b';
      ctx.fillRect(lx, y + 9, 7, 7);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  configureColorTexture(tex, maxAniso);
  return tex;
}

export function createLoreSignTexture(
  maxAniso: number,
  topText: string,
  mainText: string,
  subText: string,
  accent: 'cyan' | 'amber' | 'red' = 'cyan',
): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const accentHex =
    accent === 'amber' ? '#f59e0b' : accent === 'red' ? '#ef4444' : '#22d3ee';

  ctx.fillStyle = '#0b121a';
  ctx.fillRect(0, 0, w, h);

  // Left accent bar
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 22, h);

  // Border
  ctx.strokeStyle = '#243648';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, w - 6, h - 6);

  // Top label
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 28px monospace';
  ctx.fillText(topText, 52, 66);

  // Main stencil header
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 62px sans-serif';
  ctx.fillText(mainText, 52, 146);

  // Sub line
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(subText, 52, 206);

  const tex = new THREE.CanvasTexture(c);
  configureColorTexture(tex, maxAniso);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    4,
    size / 2,
    size / 2,
    size / 2,
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function loadHypergamyChartTexture(maxAniso: number): THREE.Texture {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(HYPERGAMY_IMAGE_URL, (loaded) => {
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.anisotropy = maxAniso;
    loaded.generateMipmaps = true;
    loaded.minFilter = THREE.LinearMipmapLinearFilter;
    loaded.magFilter = THREE.LinearFilter;
    loaded.needsUpdate = true;
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}
