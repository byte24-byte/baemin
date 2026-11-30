import * as THREE from 'three';

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
  }
  texture.needsUpdate = true;
  return texture;
}

export interface TextureBundle {
  roadAsphalt: THREE.CanvasTexture;
  kitchenTile: THREE.CanvasTexture;
  woodCounter: THREE.CanvasTexture;
  speedBump: THREE.CanvasTexture;
  baeminBox: THREE.CanvasTexture;
  storeSign: THREE.CanvasTexture;
  destinationMat: THREE.CanvasTexture;
  crosswalk: THREE.CanvasTexture;
  dispose: () => void;
}

export function createTextureBundle(maxAnisotropy: number): TextureBundle {
  const roadAsphalt = makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#23272F';
      ctx.fillRect(0, 0, w, h);

      // Subtle aggregate grain
      for (let i = 0; i < 2200; i++) {
        const x = (i * 73) % w;
        const y = (i * 137) % h;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(x, y, 2, 2);
      }

      // Edge white shoulder lines
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(18, 0, 8, h);
      ctx.fillRect(w - 26, 0, 8, h);

      // Double yellow center line
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(w / 2 - 9, 0, 5, h);
      ctx.fillRect(w / 2 + 4, 0, 5, h);

      // Dashed lane dividers
      ctx.fillStyle = 'rgba(241,245,249,0.75)';
      for (let y = 24; y < h; y += 96) {
        ctx.fillRect(w * 0.25 - 3, y, 5, 48);
        ctx.fillRect(w * 0.75 - 3, y, 5, 48);
      }
    },
    maxAnisotropy,
    1,
    40,
  );

  const kitchenTile = makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#EDEAE2';
      ctx.fillRect(0, 0, w, h);
      const step = 64;
      ctx.strokeStyle = '#CFC9BC';
      ctx.lineWidth = 3;
      for (let x = 0; x <= w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      // Subtle checkerboard tone variation
      for (let gx = 0; gx < 8; gx++) {
        for (let gy = 0; gy < 8; gy++) {
          if ((gx + gy) % 2 === 0) {
            ctx.fillStyle = 'rgba(42, 193, 188, 0.045)';
            ctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);
          }
        }
      }
    },
    maxAnisotropy,
    3,
    3,
  );

  const woodCounter = makeCanvasTexture(
    512,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#C99663';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 6) {
        ctx.fillStyle = y % 12 === 0 ? 'rgba(90,52,20,0.08)' : 'rgba(255,235,205,0.06)';
        ctx.fillRect(0, y, w, 3);
      }
    },
    maxAnisotropy,
  );

  const speedBump = makeCanvasTexture(
    512,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FACC15';
      for (let x = -64; x < w + 64; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, h);
        ctx.lineTo(x + 32, h);
        ctx.lineTo(x + 64, 0);
        ctx.lineTo(x + 32, 0);
        ctx.closePath();
        ctx.fill();
      }
    },
    maxAnisotropy,
    2,
    1,
  );

  const baeminBox = makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#2AC1BC';
      ctx.fillRect(0, 0, w, h);

      // Subtle border trim
      ctx.strokeStyle = '#1E9E9A';
      ctx.lineWidth = 18;
      ctx.strokeRect(16, 16, w - 32, h - 32);

      // Warm slogan band
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(54, 155, w - 108, 200);

      ctx.fillStyle = '#14171A';
      ctx.textAlign = 'center';
      ctx.font = 'bold 54px "Do Hyeon", sans-serif';
      ctx.fillText('배달의민족', w / 2, 240);

      ctx.fillStyle = '#0F766E';
      ctx.font = 'bold 34px "Noto Sans KR", sans-serif';
      ctx.fillText('모든 것이 식지 않도록', w / 2, 308);
    },
    maxAnisotropy,
  );

  const storeSign = makeCanvasTexture(
    1024,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#2AC1BC';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 10;
      ctx.strokeRect(18, 18, w - 36, h - 36);

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.font = 'bold 78px "Do Hyeon", sans-serif';
      ctx.fillText('따뜻한 한 끼 · 배민 릴레이 가게', w / 2, 130);

      ctx.fillStyle = '#FEF3C7';
      ctx.font = 'bold 36px "Noto Sans KR", sans-serif';
      ctx.fillText('정성껏 조리하고 보온 포장해 바로 전달합니다', w / 2, 198);
    },
    maxAnisotropy,
  );

  const destinationMat = makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#2AC1BC';
      ctx.lineWidth = 22;
      ctx.strokeRect(20, 20, w - 40, h - 40);

      ctx.fillStyle = '#2AC1BC';
      ctx.textAlign = 'center';
      ctx.font = 'bold 64px "Do Hyeon", sans-serif';
      ctx.fillText('배달 도착 구역', w / 2, 235);

      ctx.fillStyle = '#FCD34D';
      ctx.font = 'bold 36px "Noto Sans KR", sans-serif';
      ctx.fillText('속도를 줄여 안전하게 정차', w / 2, 310);
    },
    maxAnisotropy,
  );

  const crosswalk = makeCanvasTexture(
    512,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#23272F';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#F8FAFC';
      for (let x = 22; x < w - 22; x += 62) {
        ctx.fillRect(x, 20, 36, h - 40);
      }
    },
    maxAnisotropy,
  );

  return {
    roadAsphalt,
    kitchenTile,
    woodCounter,
    speedBump,
    baeminBox,
    storeSign,
    destinationMat,
    crosswalk,
    dispose: () => {
      roadAsphalt.dispose();
      kitchenTile.dispose();
      woodCounter.dispose();
      speedBump.dispose();
      baeminBox.dispose();
      storeSign.dispose();
      destinationMat.dispose();
      crosswalk.dispose();
    },
  };
}
