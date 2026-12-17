import * as THREE from 'three';

/**
 * Creates a procedural warm teakwood parquet stage floor texture with bump map.
 */
export function createWoodFloorTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#4a2515';
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const plankRows = 8;
  const plankH = size / plankRows;
  const plankCols = 2;
  const plankW = size / plankCols;

  for (let r = 0; r < plankRows; r++) {
    const xOffset = (r % 2) * (plankW * 0.5);
    for (let c = -1; c <= plankCols; c++) {
      const x = c * plankW + xOffset;
      const y = r * plankH;
      const shade = ((r * 7 + c * 13) % 5) * 6;
      ctx.fillStyle = `rgb(${84 + shade}, ${42 + Math.floor(shade * 0.5)}, ${22 + Math.floor(shade * 0.3)})`;
      ctx.fillRect(x + 2, y + 2, plankW - 4, plankH - 4);

      // Wood grain streaks
      ctx.strokeStyle = 'rgba(35, 16, 8, 0.28)';
      ctx.lineWidth = 1.5;
      for (let g = 0; g < 6; g++) {
        const gy = y + 6 + g * ((plankH - 12) / 5);
        ctx.beginPath();
        ctx.moveTo(x + 3, gy);
        ctx.bezierCurveTo(
          x + plankW * 0.35,
          gy + ((g % 2) * 3 - 1.5),
          x + plankW * 0.65,
          gy - ((g % 2) * 3 - 1.5),
          x + plankW - 3,
          gy,
        );
        ctx.stroke();
      }

      // Seam in bump map
      bCtx.fillStyle = '#454545';
      bCtx.fillRect(x, y, plankW, 3);
      bCtx.fillRect(x, y, 3, plankH);
      bCtx.fillStyle = '#989898';
      bCtx.fillRect(x + 3, y + 3, plankW - 3, plankH - 3);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(5, 5);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(5, 5);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Creates a vibrant procedural vinyl disc texture with micro-grooves and a bespoke retro center label.
 */
export function createVinylRecordTexture(
  labelColor: string,
  ringAccent: string,
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  // Dark glossy vinyl disc base
  ctx.fillStyle = '#121216';
  ctx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#383838';
  rCtx.fillRect(0, 0, size, size);

  // Micro-grooves
  for (let rad = 96; rad <= 246; rad += 3) {
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.strokeStyle = rad % 18 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.035)';
    ctx.lineWidth = rad % 18 === 0 ? 1.5 : 0.8;
    ctx.stroke();

    rCtx.beginPath();
    rCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    rCtx.strokeStyle = rad % 6 === 0 ? '#5a5a5a' : '#262626';
    rCtx.lineWidth = 1.2;
    rCtx.stroke();
  }

  // Center retro label
  ctx.beginPath();
  ctx.arc(cx, cy, 90, 0, Math.PI * 2);
  ctx.fillStyle = labelColor;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 82, 0, Math.PI * 2);
  ctx.strokeStyle = '#fff8eb';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.fillStyle = ringAccent;
  ctx.fill();

  // Traditional decorative gold seal lines
  ctx.fillStyle = '#1b1116';
  ctx.font = 'bold 26px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('金曲留聲', cx, cy - 26);

  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('33⅓ RPM · HI-FI', cx, cy + 28);

  // Matte paper label in roughness map
  rCtx.beginPath();
  rCtx.arc(cx, cy, 90, 0, Math.PI * 2);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fill();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

/**
 * Creates a woven vintage speaker grille fabric texture.
 */
export function createSpeakerGrilleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b2419';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? 'rgba(245, 198, 122, 0.25)' : 'rgba(180, 120, 68, 0.16)';
    ctx.fillRect(0, y, size, 3);
  }
  for (let x = 0; x < size; x += 8) {
    ctx.fillStyle = x % 16 === 0 ? 'rgba(255, 224, 170, 0.22)' : 'rgba(120, 74, 40, 0.18)';
    ctx.fillRect(x, 0, 3, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Creates a glowing vintage neon-marquee plaque texture for the pavilion backdrop.
 */
export function createMarqueePlaqueTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Lacquer crimson backdrop
  ctx.fillStyle = '#3b0918';
  ctx.fillRect(0, 0, w, h);

  // Double gold art-deco border
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, w - 52, h - 52);

  // Title calligraphy
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 58px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('金曲留聲亭 · GOLDEN MELODY', w / 2, h / 2 - 16);

  ctx.fillStyle = '#f59e0b';
  ctx.font = '600 23px sans-serif';
  ctx.fillText('1960s – 1990s  ·  SINGAPORE  ·  HONG KONG  ·  OLDIES', w / 2, h / 2 + 46);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Creates a soft radial contact shadow texture for grounding props on the stage.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(10, 4, 12, 0.72)');
  grad.addColorStop(0.55, 'rgba(10, 4, 12, 0.32)');
  grad.addColorStop(1, 'rgba(10, 4, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
