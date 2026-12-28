import * as THREE from 'three';

export interface ProceduralTextureSet {
  grassMap: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  roadMap: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  stoneMap: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  roofMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  waterMap: THREE.CanvasTexture;
  shadowMap: THREE.CanvasTexture;
  glowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Lush mossy fantasy grass albedo + bump
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 512;
  grassCanvas.height = 512;
  const gCtx = grassCanvas.getContext('2d')!;
  const randG = seededRandom(101);
  gCtx.fillStyle = '#537b3b';
  gCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 650; i++) {
    const x = randG() * 512;
    const y = randG() * 512;
    const r = 10 + randG() * 28;
    const shade = randG();
    gCtx.fillStyle =
      shade > 0.65
        ? 'rgba(104, 145, 62, 0.22)'
        : shade > 0.3
          ? 'rgba(72, 108, 48, 0.24)'
          : 'rgba(130, 152, 74, 0.16)';
    gCtx.beginPath();
    gCtx.arc(x, y, r, 0, Math.PI * 2);
    gCtx.fill();
  }
  for (let i = 0; i < 1800; i++) {
    const x = randG() * 512;
    const y = randG() * 512;
    gCtx.fillStyle = randG() > 0.5 ? 'rgba(128, 168, 76, 0.35)' : 'rgba(54, 82, 34, 0.35)';
    gCtx.fillRect(x, y, 2, 5 + randG() * 4);
  }
  // Tiny subtle wildflower flecks
  for (let i = 0; i < 55; i++) {
    const x = randG() * 512;
    const y = randG() * 512;
    gCtx.fillStyle = randG() > 0.5 ? 'rgba(244, 224, 148, 0.45)' : 'rgba(255, 250, 232, 0.35)';
    gCtx.beginPath();
    gCtx.arc(x, y, 1.4, 0, Math.PI * 2);
    gCtx.fill();
  }

  const grassBumpCanvas = document.createElement('canvas');
  grassBumpCanvas.width = 256;
  grassBumpCanvas.height = 256;
  const gbCtx = grassBumpCanvas.getContext('2d')!;
  const randGB = seededRandom(102);
  gbCtx.fillStyle = '#808080';
  gbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const v = Math.floor(96 + randGB() * 72);
    gbCtx.fillStyle = `rgb(${v},${v},${v})`;
    gbCtx.fillRect(randGB() * 256, randGB() * 256, 3 + randGB() * 6, 3 + randGB() * 6);
  }

  // 2. Winding cobblestone road
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rCtx = roadCanvas.getContext('2d')!;
  const roadBumpCanvas = document.createElement('canvas');
  roadBumpCanvas.width = 512;
  roadBumpCanvas.height = 512;
  const rbCtx = roadBumpCanvas.getContext('2d')!;
  const randR = seededRandom(202);
  rCtx.fillStyle = '#7e6a4f';
  rCtx.fillRect(0, 0, 512, 512);
  rbCtx.fillStyle = '#404040';
  rbCtx.fillRect(0, 0, 512, 512);
  const rows = 16;
  const rowH = 512 / rows;
  for (let row = 0; row < rows; row++) {
    const cols = 10;
    const offset = row % 2 === 0 ? 0 : 25;
    for (let col = -1; col <= cols; col++) {
      const x = col * 52 + offset + (randR() - 0.5) * 4;
      const y = row * rowH + 2;
      const w = 44 + (randR() - 0.5) * 6;
      const h = rowH - 5;
      const l = Math.floor(148 + (randR() - 0.5) * 34);
      const warm = Math.floor(randR() * 14);
      rCtx.fillStyle = `rgb(${l + warm}, ${l - 4 + Math.floor(warm * 0.6)}, ${l - 22})`;
      rCtx.beginPath();
      rCtx.roundRect(x, y, w, h, 8);
      rCtx.fill();

      const bv = Math.floor(165 + randR() * 60);
      rbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      rbCtx.beginPath();
      rbCtx.roundRect(x + 2, y + 2, w - 4, h - 4, 7);
      rbCtx.fill();
    }
  }
  // Dust / wear streaks
  for (let i = 0; i < 320; i++) {
    rCtx.fillStyle = 'rgba(196, 174, 134, 0.14)';
    rCtx.beginPath();
    rCtx.arc(randR() * 512, randR() * 512, 6 + randR() * 14, 0, Math.PI * 2);
    rCtx.fill();
  }

  // 3. Medieval castle ashlar masonry
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 512;
  stoneCanvas.height = 512;
  const sCtx = stoneCanvas.getContext('2d')!;
  const stoneBumpCanvas = document.createElement('canvas');
  stoneBumpCanvas.width = 512;
  stoneBumpCanvas.height = 512;
  const sbCtx = stoneBumpCanvas.getContext('2d')!;
  const randS = seededRandom(303);
  sCtx.fillStyle = '#5c5852';
  sCtx.fillRect(0, 0, 512, 512);
  sbCtx.fillStyle = '#383838';
  sbCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 12; row++) {
    const bh = 512 / 12;
    const shift = row % 2 === 0 ? 0 : 42;
    for (let col = -1; col <= 7; col++) {
      const bx = col * 84 + shift;
      const by = row * bh + 2;
      const bw = 80;
      const bHeight = bh - 4;
      const lum = Math.floor(172 + (randS() - 0.5) * 32);
      sCtx.fillStyle = `rgb(${lum + 4}, ${lum}, ${lum - 8})`;
      sCtx.fillRect(bx, by, bw, bHeight);
      // Subtle top highlight / bottom shade
      sCtx.fillStyle = 'rgba(255,250,240,0.08)';
      sCtx.fillRect(bx, by, bw, 4);
      sCtx.fillStyle = 'rgba(30,28,26,0.14)';
      sCtx.fillRect(bx, by + bHeight - 4, bw, 4);

      const bv = Math.floor(165 + randS() * 55);
      sbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      sbCtx.fillRect(bx + 2, by + 2, bw - 4, bHeight - 4);
    }
  }

  // 4. Slate roof tiles
  const roofCanvas = document.createElement('canvas');
  roofCanvas.width = 256;
  roofCanvas.height = 256;
  const rfCtx = roofCanvas.getContext('2d')!;
  const randRf = seededRandom(404);
  rfCtx.fillStyle = '#243a5a';
  rfCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 10; row++) {
    const h = 256 / 10;
    const offset = row % 2 === 0 ? 0 : 16;
    for (let col = -1; col <= 9; col++) {
      const x = col * 32 + offset;
      const y = row * h;
      const tint = Math.floor((randRf() - 0.5) * 20);
      rfCtx.fillStyle = `rgb(${38 + tint}, ${66 + tint}, ${106 + tint})`;
      rfCtx.beginPath();
      rfCtx.roundRect(x + 1, y + 1, 30, h - 2, 4);
      rfCtx.fill();
      rfCtx.strokeStyle = 'rgba(10, 18, 30, 0.45)';
      rfCtx.lineWidth = 1.5;
      rfCtx.stroke();
    }
  }

  // 5. Timber wood grain
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 256;
  woodCanvas.height = 256;
  const wCtx = woodCanvas.getContext('2d')!;
  const randW = seededRandom(505);
  wCtx.fillStyle = '#734d2c';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 110; i++) {
    wCtx.fillStyle =
      randW() > 0.5 ? 'rgba(92, 58, 28, 0.38)' : 'rgba(148, 102, 58, 0.25)';
    wCtx.fillRect(0, randW() * 256, 256, 1 + randW() * 4);
  }

  // 6. River water shimmer
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 256;
  waterCanvas.height = 256;
  const wtCtx = waterCanvas.getContext('2d')!;
  const randWt = seededRandom(606);
  wtCtx.fillStyle = '#2c7ea1';
  wtCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    const y = randWt() * 256;
    const x = randWt() * 256;
    wtCtx.fillStyle =
      randWt() > 0.45 ? 'rgba(128, 212, 240, 0.22)' : 'rgba(26, 86, 122, 0.24)';
    wtCtx.beginPath();
    wtCtx.ellipse(x, y, 22 + randWt() * 20, 4 + randWt() * 4, 0, 0, Math.PI * 2);
    wtCtx.fill();
  }

  // 7. Radial soft contact shadow sprite
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shCtx = shadowCanvas.getContext('2d')!;
  const shGrad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(12, 18, 12, 0.62)');
  shGrad.addColorStop(0.55, 'rgba(12, 18, 12, 0.28)');
  shGrad.addColorStop(1, 'rgba(12, 18, 12, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const shadowMap = new THREE.CanvasTexture(shadowCanvas);
  shadowMap.colorSpace = THREE.SRGBColorSpace;

  // 8. Soft additive glow sprite for magic / fire / ice
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 128;
  glowCanvas.height = 128;
  const glCtx = glowCanvas.getContext('2d')!;
  const glGrad = glCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  glGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  glGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.55)');
  glGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  glCtx.fillStyle = glGrad;
  glCtx.fillRect(0, 0, 128, 128);
  const glowMap = new THREE.CanvasTexture(glowCanvas);
  glowMap.colorSpace = THREE.SRGBColorSpace;

  const grassMap = configureTexture(grassCanvas, aniso, true, 16, 16);
  const grassBump = configureTexture(grassBumpCanvas, aniso, false, 16, 16);
  const roadMap = configureTexture(roadCanvas, aniso, true, 14, 1);
  const roadBump = configureTexture(roadBumpCanvas, aniso, false, 14, 1);
  const stoneMap = configureTexture(stoneCanvas, aniso, true, 2, 2);
  const stoneBump = configureTexture(stoneBumpCanvas, aniso, false, 2, 2);
  const roofMap = configureTexture(roofCanvas, aniso, true, 2, 2);
  const woodMap = configureTexture(woodCanvas, aniso, true, 1, 2);
  const waterMap = configureTexture(waterCanvas, aniso, true, 1, 7);

  return {
    grassMap,
    grassBump,
    roadMap,
    roadBump,
    stoneMap,
    stoneBump,
    roofMap,
    woodMap,
    waterMap,
    shadowMap,
    glowMap,
    dispose: () => {
      grassMap.dispose();
      grassBump.dispose();
      roadMap.dispose();
      roadBump.dispose();
      stoneMap.dispose();
      stoneBump.dispose();
      roofMap.dispose();
      woodMap.dispose();
      waterMap.dispose();
      shadowMap.dispose();
      glowMap.dispose();
    },
  };
}
