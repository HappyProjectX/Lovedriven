import * as THREE from 'three';
import { SledSkinId } from '../types/game';

export function createSnowAlbedoTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f2f7ff';
  ctx.fillRect(0, 0, size, size);

  // Crisp corduroy / groomed ski-slope lines + wind-swept drifts
  for (let x = 0; x < size; x += 8) {
    ctx.fillStyle = x % 16 === 0 ? 'rgba(210, 228, 250, 0.28)' : 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(x, 0, 4, size);
  }

  for (let i = 0; i < 140; i++) {
    const y = Math.random() * size;
    const h = 5 + Math.random() * 16;
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, 'rgba(215, 232, 250, 0.0)');
    grad.addColorStop(0.5, 'rgba(198, 221, 248, 0.34)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, size, h);
  }

  // Micro crystalline glints
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 1.35;
    ctx.fillStyle = Math.random() > 0.3 ? 'rgba(255, 255, 255, 0.85)' : 'rgba(176, 208, 245, 0.45)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 200);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Tangent-space normal map (Linear / NoColorSpace) for wind-rippled snow micro-relief.
 */
export function createSnowNormalTexture(maxAnisotropy: number): THREE.DataTexture {
  const size = 256;
  const heightMap = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const wave1 = Math.sin((y / size) * Math.PI * 10 + Math.sin((x / size) * Math.PI * 4) * 1.4);
      const corduroy = Math.sin((x / size) * Math.PI * 32) * 0.35;
      const grain = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      heightMap[y * size + x] = wave1 * 0.45 + corduroy + grain * 0.12;
    }
  }

  const data = new Uint8Array(size * size * 4);
  const strength = 2.2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;

      const dx = (heightMap[y * size + xp] - heightMap[y * size + xm]) * strength;
      const dy = (heightMap[yp * size + x] - heightMap[ym * size + x]) * strength;

      const len = Math.sqrt(dx * dx + dy * dy + 1);
      const nx = -dx / len;
      const ny = -dy / len;
      const nz = 1 / len;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 200);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createIceRutTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, 'rgba(14, 165, 233, 0.0)');
  grad.addColorStop(0.14, 'rgba(56, 189, 248, 0.6)');
  grad.addColorStop(0.3, 'rgba(186, 230, 253, 0.94)');
  grad.addColorStop(0.5, 'rgba(224, 242, 254, 0.98)');
  grad.addColorStop(0.7, 'rgba(186, 230, 253, 0.94)');
  grad.addColorStop(0.86, 'rgba(56, 189, 248, 0.6)');
  grad.addColorStop(1, 'rgba(14, 165, 233, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Crisp twin carved sled runner grooves
  const grooves = [w * 0.32, w * 0.36, w * 0.64, w * 0.68];
  grooves.forEach((gx) => {
    ctx.strokeStyle = 'rgba(2, 132, 199, 0.72)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(gx + 2.5, 0);
    ctx.lineTo(gx + 2.5, h);
    ctx.stroke();
  });

  // Glacial specular fracture lines
  for (let i = 0; i < 60; i++) {
    const x = 36 + Math.random() * (w - 72);
    const y = Math.random() * h;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 24, y + 30 + Math.random() * 48);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 240);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createHullDetailTexture(skinId: SledSkinId, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (skinId === 'classic_wood') {
    ctx.fillStyle = '#9a4e26';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 48; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(67, 29, 10, 0.32)' : 'rgba(227, 148, 96, 0.22)';
      ctx.lineWidth = 2 + Math.random() * 3;
      ctx.beginPath();
      ctx.moveTo(i * 6, 0);
      ctx.bezierCurveTo(i * 6 + 4, size * 0.33, i * 6 - 4, size * 0.66, i * 6, size);
      ctx.stroke();
    }
  } else if (skinId === 'arctic_carbon') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#0f172a';
    for (let y = 0; y < size; y += 8) {
      for (let x = 0; x < size; x += 8) {
        if ((x + y) % 16 === 0) {
          ctx.fillRect(x, y, 4, 4);
        }
      }
    }
  } else {
    ctx.fillStyle = skinId === 'olympic_gold' ? '#d97706' : '#0f172a';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 160; i++) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.lineWidth = 1;
      const x = Math.random() * size;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSnowParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.45, 'rgba(224, 242, 254, 0.85)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.62)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.28)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
