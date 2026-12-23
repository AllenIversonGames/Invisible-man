import * as THREE from 'three';

export interface ProceduralTextureSet {
  concreteRoof: THREE.CanvasTexture;
  brickWall: THREE.CanvasTexture;
  brickDarkWall: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  metalCorrugated: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  cautionStripe: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  billboardA: THREE.CanvasTexture;
  billboardB: THREE.CanvasTexture;
  glassRain: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const all: THREE.CanvasTexture[] = [];
  const register = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // 1. Concrete rooftop tiles
  const concreteRoof = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    const rand = seededRandom(11);
    ctx.fillStyle = '#5a5b64';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6000; i++) {
      const v = Math.floor(72 + rand() * 36);
      ctx.fillStyle = `rgb(${v},${v + 1},${v + 5})`;
      ctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 4, 2 + rand() * 4);
    }
    ctx.strokeStyle = 'rgba(28, 30, 38, 0.55)';
    ctx.lineWidth = 3;
    for (let x = 0; x <= 512; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y <= 512; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    // Subtle sunlit scuff variation
    ctx.fillStyle = 'rgba(245, 210, 170, 0.04)';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillRect(256, 256, 256, 256);
    return register(finalizeTexture(c, maxAniso, 2, 2));
  })();

  // 2. Warm Brick Facade with Dusk Windows
  const createBrickFacade = (baseHex: string, mortarHex: string, seed: number, litProb: number) => {
    const [c, ctx] = makeCanvas(512, 512);
    const rand = seededRandom(seed);
    ctx.fillStyle = mortarHex;
    ctx.fillRect(0, 0, 512, 512);
    const bh = 16;
    const bw = 42;
    for (let row = 0; row < 512 / bh; row++) {
      const offset = row % 2 === 0 ? 0 : bw / 2;
      for (let x = -bw; x < 512 + bw; x += bw) {
        ctx.fillStyle = baseHex;
        ctx.fillRect(x + offset + 1.5, row * bh + 1.5, bw - 3, bh - 3);
        const shade = (rand() - 0.5) * 0.14;
        ctx.fillStyle = shade > 0 ? `rgba(255,210,170,${shade})` : `rgba(10,12,20,${-shade})`;
        ctx.fillRect(x + offset + 1.5, row * bh + 1.5, bw - 3, bh - 3);
      }
    }
    // Windows grid
    const cols = 4;
    const rows = 4;
    const cellW = 512 / cols;
    const cellH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const wx = col * cellW + 30;
        const wy = r * cellH + 22;
        const ww = cellW - 60;
        const wh = cellH - 46;
        // Trim frame
        ctx.fillStyle = '#2d2c34';
        ctx.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
        // Sill
        ctx.fillStyle = '#8b847d';
        ctx.fillRect(wx - 8, wy + wh + 2, ww + 16, 7);
        const lit = rand() < litProb;
        if (lit) {
          const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          grad.addColorStop(0, '#ffd48a');
          grad.addColorStop(0.65, '#f5a64a');
          grad.addColorStop(1, '#c97834');
          ctx.fillStyle = grad;
          ctx.fillRect(wx, wy, ww, wh);
          // Warm interior curtain band
          ctx.fillStyle = 'rgba(70,40,25,0.22)';
          ctx.fillRect(wx, wy, 14, wh);
          ctx.fillRect(wx + ww - 14, wy, 14, wh);
        } else {
          const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          grad.addColorStop(0, '#2a3347');
          grad.addColorStop(1, '#1a1f2d');
          ctx.fillStyle = grad;
          ctx.fillRect(wx, wy, ww, wh);
          // Subtle sky reflection
          ctx.fillStyle = 'rgba(255, 195, 140, 0.08)';
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + ww * 0.6, wy);
          ctx.lineTo(wx, wy + wh * 0.65);
          ctx.closePath();
          ctx.fill();
        }
        // Mullions
        ctx.fillStyle = '#25262e';
        ctx.fillRect(wx + ww / 2 - 2, wy, 4, wh);
        ctx.fillRect(wx, wy + wh * 0.52, ww, 4);
      }
    }
    return register(finalizeTexture(c, maxAniso, 1, 1));
  };

  const brickWall = createBrickFacade('#7c4c43', '#453130', 22, 0.42);
  const brickDarkWall = createBrickFacade('#544c58', '#332f38', 37, 0.35);

  // 3. Asphalt street with subtle dashed lane lines
  const asphalt = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    const rand = seededRandom(55);
    ctx.fillStyle = '#252831';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8500; i++) {
      const v = Math.floor(28 + rand() * 26);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 7})`;
      ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
    }
    // Faint road wear
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(110, 0, 64, 512);
    ctx.fillRect(338, 0, 64, 512);
    // Subtle tire-track road wear along lane direction
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    ctx.fillRect(0, 110, 512, 64);
    ctx.fillRect(0, 338, 512, 64);
    return register(finalizeTexture(c, maxAniso, 16, 1));
  })();

  // 4. Corrugated Industrial Metal
  const metalCorrugated = (() => {
    const [c, ctx] = makeCanvas(256, 256);
    for (let x = 0; x < 256; x += 16) {
      const g = ctx.createLinearGradient(x, 0, x + 16, 0);
      g.addColorStop(0, '#414a57');
      g.addColorStop(0.35, '#687382');
      g.addColorStop(0.65, '#4b5563');
      g.addColorStop(1, '#313844');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 16, 256);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, 126, 256, 3);
    ctx.fillRect(0, 252, 256, 4);
    return register(finalizeTexture(c, maxAniso, 2, 1));
  })();

  // 5. Wood Planks
  const woodPlank = (() => {
    const [c, ctx] = makeCanvas(256, 256);
    const rand = seededRandom(88);
    ctx.fillStyle = '#6f5139';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      const shift = Math.floor((rand() - 0.5) * 18);
      ctx.fillStyle = `rgb(${112 + shift},${81 + shift},${57 + shift})`;
      ctx.fillRect(0, y + 1, 256, 30);
      ctx.fillStyle = 'rgba(30,18,10,0.45)';
      ctx.fillRect(0, y, 256, 2);
      for (let g = 0; g < 18; g++) {
        ctx.fillStyle = 'rgba(40,22,12,0.12)';
        ctx.fillRect(rand() * 256, y + 3 + rand() * 26, 40 + rand() * 80, 1.5);
      }
    }
    return register(finalizeTexture(c, maxAniso, 1, 1));
  })();

  // 6. Caution Stripe (slideable obstacle cue)
  const cautionStripe = (() => {
    const [c, ctx] = makeCanvas(256, 64);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#1f232d';
    for (let x = -64; x < 320; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 64);
      ctx.lineTo(x + 24, 64);
      ctx.lineTo(x + 56, 0);
      ctx.lineTo(x + 32, 0);
      ctx.closePath();
      ctx.fill();
    }
    return register(finalizeTexture(c, maxAniso, 3, 1));
  })();

  // 7. Soft Radial Contact Shadow
  const contactShadow = (() => {
    const [c, ctx] = makeCanvas(128, 128);
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
    g.addColorStop(0, 'rgba(6, 8, 14, 0.72)');
    g.addColorStop(0.55, 'rgba(6, 8, 14, 0.34)');
    g.addColorStop(1, 'rgba(6, 8, 14, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    all.push(tex);
    return tex;
  })();

  // 8. Retro Dusk Billboards
  const billboardA = (() => {
    const [c, ctx] = makeCanvas(512, 256);
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#1e2738');
    grad.addColorStop(1, '#4a2e3e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(410, 128, 66, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4f1ea';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText('MILE 42', 36, 118);
    ctx.fillStyle = '#f5c06b';
    ctx.font = '600 22px sans-serif';
    ctx.fillText('OPEN LATE · OFF EXIT 9', 38, 162);
    ctx.strokeStyle = 'rgba(244,241,234,0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(16, 16, 480, 224);
    const tex = finalizeTexture(c, maxAniso, 1, 1);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return register(tex);
  })();

  const billboardB = (() => {
    const [c, ctx] = makeCanvas(512, 256);
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#20313d');
    grad.addColorStop(1, '#2c4c56');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#f4f1ea';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText('NIGHT FM', 36, 112);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '600 22px sans-serif';
    ctx.fillText('98.7 · BACKSEAT CLASSICS', 38, 158);
    // Soundwave bars
    ctx.fillStyle = '#f59e0b';
    for (let i = 0; i < 12; i++) {
      const h = 18 + Math.abs(Math.sin(i * 0.7)) * 58;
      ctx.fillRect(340 + i * 11, 156 - h, 6, h);
    }
    const tex = finalizeTexture(c, maxAniso, 1, 1);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return register(tex);
  })();

  // 9. Car Window Rain Streaks
  const glassRain = (() => {
    const [c, ctx] = makeCanvas(512, 256);
    const rand = seededRandom(99);
    ctx.clearRect(0, 0, 512, 256);
    for (let i = 0; i < 95; i++) {
      const x = rand() * 512;
      const y = rand() * 256;
      const len = 8 + rand() * 28;
      ctx.strokeStyle = `rgba(255, 240, 220, ${0.12 + rand() * 0.2})`;
      ctx.lineWidth = 1 + rand() * 1.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len * 1.6, y + len * 0.35);
      ctx.stroke();
    }
    // Subtle fogged edge
    const g = ctx.createLinearGradient(0, 200, 0, 256);
    g.addColorStop(0, 'rgba(200, 210, 230, 0)');
    g.addColorStop(1, 'rgba(200, 210, 230, 0.14)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 200, 512, 56);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    all.push(tex);
    return tex;
  })();

  return {
    concreteRoof,
    brickWall,
    brickDarkWall,
    asphalt,
    metalCorrugated,
    woodPlank,
    cautionStripe,
    contactShadow,
    billboardA,
    billboardB,
    glassRain,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
