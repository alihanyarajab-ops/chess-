import * as THREE from 'three';
import { BoardTheme } from '../types/chess';

export interface BoardTextureSet {
  lightMap: THREE.CanvasTexture;
  darkMap: THREE.CanvasTexture;
  marbleRoughness: THREE.CanvasTexture;
  marbleBump: THREE.CanvasTexture;
  frameMap: THREE.CanvasTexture;
  frameBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  labelAtlas: (text: string) => THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getThemeColors(theme: BoardTheme): {
  lightBase: string;
  lightVein: string;
  darkBase: string;
  darkVein: string;
  darkAccent: string;
} {
  switch (theme) {
    case 'wood':
      return {
        lightBase: '#e4dfd7',
        lightVein: '#c4bcae',
        darkBase: '#2d2622',
        darkVein: '#4d4139',
        darkAccent: '#6b5c52',
      };
    case 'green':
      return {
        lightBase: '#e4e7e2',
        lightVein: '#c2c8be',
        darkBase: '#1d2d25',
        darkVein: '#324d3f',
        darkAccent: '#4b6e5b',
      };
    case 'slate':
      return {
        lightBase: '#e1e4e8',
        lightVein: '#bec5ce',
        darkBase: '#222831',
        darkVein: '#394352',
        darkAccent: '#58667a',
      };
    case 'vice':
      return {
        lightBase: '#e6e3e8',
        lightVein: '#c5becb',
        darkBase: '#241e2b',
        darkVein: '#41354f',
        darkAccent: '#645278',
      };
    case 'emerald':
      return {
        lightBase: '#e0e6e4',
        lightVein: '#bac5c1',
        darkBase: '#172622',
        darkVein: '#27423a',
        darkAccent: '#3f6359',
      };
    case 'marble':
    default:
      // Signature Stealth Obsidian (Nero Marquina) & White Statuario Marble
      return {
        lightBase: '#d9dce0',
        lightVein: '#9fa5ae',
        darkBase: '#111216',
        darkVein: '#2d313b',
        darkAccent: '#646b78',
      };
  }
}

function makeMarbleCanvas(
  base: string,
  vein: string,
  accent: string,
  seed: number,
  isDark: boolean,
  size = 512
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(seed);

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Subtle tonal clouding
  for (let i = 0; i < 24; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = (0.12 + rand() * 0.35) * size;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, isDark ? 'rgba(255,255,255,0.035)' : 'rgba(20,22,28,0.045)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  // Primary organic mineral veins
  const veinCount = isDark ? 9 : 11;
  for (let v = 0; v < veinCount; v++) {
    ctx.save();
    ctx.beginPath();
    let x = rand() * size;
    let y = rand() * size;
    const angle = (rand() - 0.5) * Math.PI * 0.8 + (isDark ? 0.45 : -0.4);
    ctx.moveTo(x, y);
    const steps = 18;
    for (let s = 0; s < steps; s++) {
      x += Math.cos(angle) * (size / steps) * 1.4 + (rand() - 0.5) * 28;
      y += Math.sin(angle) * (size / steps) * 1.4 + (rand() - 0.5) * 28;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = v % 3 === 0 ? accent : vein;
    ctx.globalAlpha = v % 3 === 0 ? (isDark ? 0.24 : 0.16) : (isDark ? 0.32 : 0.22);
    ctx.lineWidth = 0.8 + rand() * 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Hairline secondary offshoot
    if (rand() > 0.4) {
      ctx.globalAlpha *= 0.55;
      ctx.lineWidth *= 0.45;
      ctx.translate((rand() - 0.5) * 18, (rand() - 0.5) * 18);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Fine stone micro-speckle
  const img = ctx.getImageData(0, 0, size, size);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const n = (rand() - 0.5) * (isDark ? 7 : 6);
    data[i] = Math.max(0, Math.min(255, data[i] + n));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);

  return canvas;
}

function makeMarbleDataCanvas(seed: number, isBump: boolean, size = 256): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(seed);

  // Roughness base (~0.18 => 46), bump base (128)
  const baseVal = isBump ? 128 : 44;
  ctx.fillStyle = `rgb(${baseVal},${baseVal},${baseVal})`;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    let x = rand() * size;
    let y = rand() * size;
    ctx.moveTo(x, y);
    for (let s = 0; s < 10; s++) {
      x += (rand() - 0.5) * 52;
      y += (rand() - 0.5) * 52;
      ctx.lineTo(x, y);
    }
    const v = isBump ? (rand() > 0.5 ? 160 : 96) : 64 + Math.floor(rand() * 28);
    ctx.strokeStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.lineWidth = 1 + rand() * 3;
    ctx.stroke();
  }
  return canvas;
}

function makeBrushedMetalCanvas(isBump: boolean, size = 512): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(isBump ? 777 : 555);

  ctx.fillStyle = isBump ? '#808080' : '#0f1014';
  ctx.fillRect(0, 0, size, size);

  // Directional brushed titanium streaks
  for (let y = 0; y < size; y++) {
    const brightness = isBump
      ? 110 + Math.floor(rand() * 36)
      : 14 + Math.floor(rand() * 14);
    ctx.fillStyle = `rgb(${brightness},${brightness + (isBump ? 0 : 1)},${brightness + (isBump ? 0 : 4)})`;
    ctx.globalAlpha = 0.45 + rand() * 0.45;
    ctx.fillRect(0, y, size, 1);
  }
  ctx.globalAlpha = 1;
  return canvas;
}

function makeContactShadowCanvas(size = 256): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.12, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, 'rgba(0,0,0,0.78)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

export function createBoardTextures(
  theme: BoardTheme,
  maxAnisotropy: number
): BoardTextureSet {
  const colors = getThemeColors(theme);
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  const setupColorTex = (canvas: HTMLCanvasElement): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
    return t;
  };

  const setupLinearTex = (canvas: HTMLCanvasElement): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = aniso;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
    return t;
  };

  const lightMap = setupColorTex(
    makeMarbleCanvas(colors.lightBase, colors.lightVein, '#ffffff', 101, false)
  );
  const darkMap = setupColorTex(
    makeMarbleCanvas(colors.darkBase, colors.darkVein, colors.darkAccent, 202, true)
  );
  const marbleRoughness = setupLinearTex(makeMarbleDataCanvas(303, false));
  const marbleBump = setupLinearTex(makeMarbleDataCanvas(404, true));
  const frameMap = setupColorTex(makeBrushedMetalCanvas(false));
  const frameBump = setupLinearTex(makeBrushedMetalCanvas(true));

  const contactShadow = new THREE.CanvasTexture(makeContactShadowCanvas(256));
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  const createdLabels: THREE.CanvasTexture[] = [];
  const labelAtlas = (text: string): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 64, 64);
    ctx.font = '700 32px "JetBrains Mono", system-ui, sans-serif';
    ctx.fillStyle = '#d4d4d8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 32, 34);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    t.needsUpdate = true;
    createdLabels.push(t);
    return t;
  };

  return {
    lightMap,
    darkMap,
    marbleRoughness,
    marbleBump,
    frameMap,
    frameBump,
    contactShadow,
    labelAtlas,
    dispose: () => {
      lightMap.dispose();
      darkMap.dispose();
      marbleRoughness.dispose();
      marbleBump.dispose();
      frameMap.dispose();
      frameBump.dispose();
      contactShadow.dispose();
      createdLabels.forEach((t) => t.dispose());
    },
  };
}
