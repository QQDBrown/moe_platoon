import * as THREE from 'three';

function makePixelTexture(size, drawFn, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export function createPixelTextures() {
  // =========================================================================
  // REALM I: NEON CYBER-SHRINE GROUND & PROPS
  // =========================================================================
  const groundShrine = makePixelTexture(32, (ctx, s) => {
    ctx.fillStyle = '#151726';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const h = ((x * 73 + y * 137) ^ (x * 19)) & 31;
        if (h < 4) {
          ctx.fillStyle = '#1e2238';
          ctx.fillRect(x, y, 1, 1);
        } else if (h === 7) {
          ctx.fillStyle = '#10121e';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    ctx.fillStyle = '#0c0e18';
    ctx.fillRect(0, 0, s, 1);
    ctx.fillRect(0, 0, 1, s);
    ctx.fillRect(16, 0, 1, s);
    ctx.fillRect(0, 16, s, 1);
    ctx.fillStyle = '#164e66';
    ctx.fillRect(1, 15, 14, 1);
    ctx.fillRect(15, 1, 1, 14);
    ctx.fillStyle = '#00d4ff';
    ctx.fillRect(4, 15, 3, 1);
    ctx.fillRect(15, 6, 1, 3);
    ctx.fillStyle = '#ff2e63';
    ctx.fillRect(22, 31, 4, 1);
    ctx.fillRect(31, 22, 1, 4);
  }, 10, 10);

  // =========================================================================
  // REALM II: EMPEROR'S INFERNO (RED & GOLD DRAGON CITADEL)
  // =========================================================================
  const groundDragon = makePixelTexture(32, (ctx, s) => {
    ctx.fillStyle = '#240b0e';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const h = ((x * 59 + y * 107) ^ (y * 23)) & 31;
        if (h < 4) {
          ctx.fillStyle = '#331115';
          ctx.fillRect(x, y, 1, 1);
        } else if (h === 11) {
          ctx.fillStyle = '#180608';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    // Imperial dark-red courtyard tiles with ornate molten-gold trim
    ctx.fillStyle = '#140406';
    ctx.fillRect(0, 0, s, 1);
    ctx.fillRect(0, 0, 1, s);
    ctx.fillRect(16, 0, 1, s);
    ctx.fillRect(0, 16, s, 1);
    // Gold filigree corner inlays
    ctx.fillStyle = '#8c5a0a';
    ctx.fillRect(2, 2, 12, 1);
    ctx.fillRect(2, 13, 12, 1);
    ctx.fillRect(2, 2, 1, 12);
    ctx.fillRect(13, 2, 1, 12);
    ctx.fillStyle = '#ffbe0b';
    ctx.fillRect(2, 2, 2, 2);
    ctx.fillRect(12, 12, 2, 2);
    ctx.fillRect(18, 18, 2, 2);
    ctx.fillRect(28, 28, 2, 2);
    // Glowing molten magma seam
    ctx.fillStyle = '#ff3d00';
    ctx.fillRect(16, 5, 1, 6);
    ctx.fillRect(20, 16, 6, 1);
  }, 10, 10);

  // =========================================================================
  // REALM III: GLACIAL CARAPACE (SNOWY ARCTIC ICE-HIVE)
  // =========================================================================
  const groundFrost = makePixelTexture(32, (ctx, s) => {
    ctx.fillStyle = '#243c59';
    ctx.fillRect(0, 0, s, s);
    // Crisp snowdrifts + frosted ice tiles
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const h = ((x * 43 + y * 89) ^ (x * 17)) & 31;
        if (h < 8) {
          ctx.fillStyle = '#335378';
          ctx.fillRect(x, y, 1, 1);
        } else if (h < 13) {
          ctx.fillStyle = '#537ea8';
          ctx.fillRect(x, y, 1, 1);
        } else if (h === 19) {
          ctx.fillStyle = '#8ec5e8';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    // Ice-crack hex seams
    ctx.fillStyle = '#182a42';
    ctx.fillRect(0, 0, s, 1);
    ctx.fillRect(0, 16, s, 1);
    ctx.fillRect(0, 0, 1, s);
    ctx.fillRect(16, 0, 1, s);
    // Shimmering frost crystal glints
    ctx.fillStyle = '#b8f2ff';
    ctx.fillRect(3, 3, 4, 1);
    ctx.fillRect(20, 19, 5, 1);
    ctx.fillRect(10, 26, 2, 2);
  }, 10, 10);

  // =========================================================================
  // REALM IV: VERDANT OVERGROWTH (EMERALD BIO-GRID)
  // =========================================================================
  const groundVerdant = makePixelTexture(32, (ctx, s) => {
    ctx.fillStyle = '#0f241c';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const h = ((x * 41 + y * 113) ^ (x * 13)) & 31;
        if (h < 6) {
          ctx.fillStyle = '#18382a';
          ctx.fillRect(x, y, 1, 1);
        } else if (h === 9 || h === 10) {
          ctx.fillStyle = '#1f4d36';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    ctx.fillStyle = '#091711';
    ctx.fillRect(0, 0, s, 1);
    ctx.fillRect(0, 16, s, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillRect(16, 16, 1, 16);
    // Bioluminescent moss-circuit veins
    ctx.fillStyle = '#0d6b4e';
    ctx.fillRect(2, 8, 28, 1);
    ctx.fillRect(8, 2, 1, 12);
    ctx.fillStyle = '#10ffb0';
    ctx.fillRect(10, 8, 5, 1);
    ctx.fillRect(23, 24, 4, 1);
    ctx.fillStyle = '#c8ff4d';
    ctx.fillRect(8, 6, 2, 2);
  }, 10, 10);

  // =========================================================================
  // PROP TEXTURES
  // =========================================================================
  const toriiWood = makePixelTexture(16, (ctx, s) => {
    ctx.fillStyle = '#9e1934';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#c22345';
    ctx.fillRect(2, 0, 4, s);
    ctx.fillRect(10, 0, 3, s);
    ctx.fillStyle = '#630e20';
    ctx.fillRect(0, 0, 2, s);
    ctx.fillRect(14, 0, 2, s);
    ctx.fillStyle = '#1e1b2e';
    ctx.fillRect(0, 3, s, 2);
    ctx.fillRect(0, 12, s, 2);
    ctx.fillStyle = '#ff577f';
    ctx.fillRect(3, 4, 10, 1);
  }, 1, 2);

  const dragonPillar = makePixelTexture(16, (ctx, s) => {
    ctx.fillStyle = '#7a0f18';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#a81420';
    ctx.fillRect(2, 0, 5, s);
    // Ornate gold dragon scale bands
    ctx.fillStyle = '#ffb703';
    ctx.fillRect(0, 2, s, 2);
    ctx.fillRect(0, 10, s, 2);
    ctx.fillStyle = '#ffe680';
    ctx.fillRect(3, 2, 3, 1);
    ctx.fillRect(10, 10, 3, 1);
    ctx.fillStyle = '#380509';
    ctx.fillRect(0, 4, s, 1);
    ctx.fillRect(0, 12, s, 1);
  }, 1, 3);

  const iceCrystal = makePixelTexture(16, (ctx, s) => {
    ctx.fillStyle = '#3a7ca5';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#68b5de';
    ctx.fillRect(2, 0, 5, s);
    ctx.fillStyle = '#b8f2ff';
    ctx.fillRect(4, 0, 2, s);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(4, 2, 1, 5);
    ctx.fillRect(11, 9, 2, 4);
    ctx.fillStyle = '#1e4666';
    ctx.fillRect(13, 0, 3, s);
  }, 1, 2);

  const bambooStalk = makePixelTexture(16, (ctx, s) => {
    ctx.fillStyle = '#0d4a3e';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#147a63';
    ctx.fillRect(3, 0, 6, s);
    ctx.fillStyle = '#10ffb0';
    ctx.fillRect(5, 0, 2, s);
    ctx.fillStyle = '#062620';
    ctx.fillRect(0, 7, s, 2);
    ctx.fillStyle = '#a8ff78';
    ctx.fillRect(0, 6, s, 1);
  }, 1, 4);

  const samuraiArmor = makePixelTexture(16, (ctx, s) => {
    ctx.fillStyle = '#222840';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      ctx.fillStyle = '#333d5e';
      ctx.fillRect(0, y, s, 2);
      ctx.fillStyle = '#141829';
      ctx.fillRect(0, y + 3, s, 1);
    }
    ctx.fillStyle = '#00f5ff';
    ctx.fillRect(7, 0, 2, s);
  }, 1, 1);

  const dataCrate = makePixelTexture(16, (ctx, s) => {
    ctx.fillStyle = '#242942';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#3a4269';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#161829';
    ctx.fillRect(3, 3, 10, 10);
    ctx.fillStyle = '#ffb703';
    for (let i = 4; i < 12; i++) {
      ctx.fillRect(i, i, 1, 1);
      ctx.fillRect(15 - i, i, 1, 1);
    }
    ctx.fillStyle = '#00f5ff';
    ctx.fillRect(6, 6, 4, 4);
  }, 1, 1);

  const kanjiPatterns = [
    {
      color: '#ff2e63',
      bg: '#260814',
      pixels: [
        '001111111100',
        '010001100010',
        '011111111110',
        '000001100000',
        '011111111110',
        '000100001000',
        '001001100100',
        '010010010010',
        '000100001000',
        '001111111100',
        '000001100000',
        '001111111100',
      ],
    },
    {
      color: '#00f5ff',
      bg: '#06202b',
      pixels: [
        '000011000010',
        '011111100100',
        '000011001000',
        '001111111110',
        '001011001010',
        '001111101010',
        '000011001010',
        '011111101010',
        '000011010010',
        '000011010010',
        '000011100110',
        '000011000100',
      ],
    },
    {
      color: '#ffd166',
      bg: '#2b0908',
      pixels: [
        '011111111110',
        '000001100000',
        '011111111110',
        '010001100010',
        '010111111010',
        '000001100000',
        '001111111100',
        '001001100100',
        '001111111100',
        '001001100100',
        '001111111100',
        '000001111110',
      ],
    },
  ];

  const banners = kanjiPatterns.map((pat) =>
    makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = pat.bg;
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = pat.color;
      ctx.fillRect(0, 0, s, 1);
      ctx.fillRect(0, s - 1, s, 1);
      ctx.fillRect(0, 0, 1, s);
      ctx.fillRect(s - 1, 0, 1, s);
      for (let y = 0; y < pat.pixels.length; y++) {
        const row = pat.pixels[y];
        for (let x = 0; x < row.length; x++) {
          if (row[x] === '1') ctx.fillRect(x + 2, y + 2, 1, 1);
        }
      }
    })
  );

  return {
    groundShrine,
    groundDragon,
    groundFrost,
    groundVerdant,
    toriiWood,
    dragonPillar,
    iceCrystal,
    bambooStalk,
    samuraiArmor,
    dataCrate,
    banners,
  };
}
