import * as THREE from 'three';

function createCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export interface TextureLibrary {
  groundForest: THREE.CanvasTexture;
  groundSand: THREE.CanvasTexture;
  groundCave: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  leaf: THREE.CanvasTexture;
  rock: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  thatch: THREE.CanvasTexture;
  metalWreck: THREE.CanvasTexture;
  jaguarPelt: THREE.CanvasTexture;
  snakeScale: THREE.CanvasTexture;
  caimanHide: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  stoneGlyph: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createTextureLibrary(maxAnisotropy = 4): TextureLibrary {
  // 1. Forest floor (damp soil, moss, fallen leaves)
  const [cGround, gG] = createCanvas(512);
  gG.fillStyle = '#2e3e22';
  gG.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 8;
    const palette = ['#25351a', '#354a24', '#3f5429', '#4a3a22', '#2d281a', '#3f6127'];
    gG.fillStyle = palette[i % palette.length];
    gG.globalAlpha = 0.28 + Math.random() * 0.25;
    gG.beginPath();
    gG.arc(x, y, r, 0, Math.PI * 2);
    gG.fill();
  }
  gG.globalAlpha = 0.35;
  for (let i = 0; i < 450; i++) {
    gG.fillStyle = i % 2 === 0 ? '#5c4123' : '#6c5828';
    gG.save();
    gG.translate(Math.random() * 512, Math.random() * 512);
    gG.rotate(Math.random() * Math.PI);
    gG.fillRect(-5, -1.5, 10, 3);
    gG.restore();
  }
  gG.globalAlpha = 1;
  const groundForest = finalizeTexture(cGround, 18, 18, maxAnisotropy);

  // 2. Riverbank sand / mud
  const [cSand, gS] = createCanvas(256);
  gS.fillStyle = '#9c8663';
  gS.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) {
    gS.fillStyle = i % 3 === 0 ? '#b29b75' : i % 3 === 1 ? '#826e50' : '#6a593f';
    gS.globalAlpha = 0.22;
    gS.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 5, 2 + Math.random() * 4);
  }
  gS.globalAlpha = 1;
  const groundSand = finalizeTexture(cSand, 14, 14, maxAnisotropy);

  // 3. Cave slate floor
  const [cCave, gC] = createCanvas(256);
  gC.fillStyle = '#2d3336';
  gC.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    gC.fillStyle = i % 2 === 0 ? '#3e474b' : '#202629';
    gC.globalAlpha = 0.3;
    gC.fillRect(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 14, 4 + Math.random() * 10);
  }
  gC.globalAlpha = 1;
  const groundCave = finalizeTexture(cCave, 16, 16, maxAnisotropy);

  // 4. Tree bark
  const [cBark, gB] = createCanvas(256);
  gB.fillStyle = '#473425';
  gB.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    const x = Math.random() * 256;
    gB.fillStyle = i % 3 === 0 ? '#332418' : i % 3 === 1 ? '#5c4430' : '#3a4a2a';
    gB.globalAlpha = 0.38;
    gB.fillRect(x, 0, 2 + Math.random() * 6, 256);
  }
  gB.globalAlpha = 1;
  const bark = finalizeTexture(cBark, 2, 4, maxAnisotropy);

  // 5. Foliage leaf mottling
  const [cLeaf, gL] = createCanvas(256);
  gL.fillStyle = '#265928';
  gL.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    gL.fillStyle = i % 3 === 0 ? '#347430' : i % 3 === 1 ? '#1d4520' : '#4a8535';
    gL.globalAlpha = 0.35;
    gL.beginPath();
    gL.ellipse(Math.random() * 256, Math.random() * 256, 5 + Math.random() * 9, 3 + Math.random() * 5, Math.random() * Math.PI, 0, Math.PI * 2);
    gL.fill();
  }
  gL.globalAlpha = 1;
  const leaf = finalizeTexture(cLeaf, 2, 2, maxAnisotropy);

  // 6. Rock / cliff
  const [cRock, gR] = createCanvas(256);
  gR.fillStyle = '#5a5f5b';
  gR.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    gR.fillStyle = i % 3 === 0 ? '#707772' : i % 3 === 1 ? '#414642' : '#47593c';
    gR.globalAlpha = 0.28;
    gR.fillRect(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 16, 4 + Math.random() * 12);
  }
  gR.globalAlpha = 1;
  const rock = finalizeTexture(cRock, 2, 2, maxAnisotropy);

  // 7. Wood plank
  const [cWood, gW] = createCanvas(256);
  gW.fillStyle = '#735133';
  gW.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    const y = p * 32;
    gW.fillStyle = p % 2 === 0 ? '#7d5939' : '#66462b';
    gW.fillRect(0, y, 256, 30);
    gW.fillStyle = '#3b2717';
    gW.fillRect(0, y + 30, 256, 2);
    for (let g = 0; g < 18; g++) {
      gW.fillStyle = g % 2 === 0 ? '#543922' : '#8f6944';
      gW.globalAlpha = 0.25;
      gW.fillRect(0, y + Math.random() * 28, 256, 1.5);
    }
    gW.globalAlpha = 1;
  }
  const woodPlank = finalizeTexture(cWood, 2, 2, maxAnisotropy);

  // 8. Thatch roof
  const [cThatch, gT] = createCanvas(256);
  gT.fillStyle = '#8b6f40';
  gT.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) {
    gT.strokeStyle = i % 3 === 0 ? '#b29157' : i % 3 === 1 ? '#6b522c' : '#9c7c46';
    gT.lineWidth = 2;
    gT.globalAlpha = 0.55;
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    gT.beginPath();
    gT.moveTo(x, y);
    gT.lineTo(x + (Math.random() - 0.5) * 6, y + 26 + Math.random() * 20);
    gT.stroke();
  }
  gT.globalAlpha = 1;
  const thatch = finalizeTexture(cThatch, 2, 2, maxAnisotropy);

  // 9. Plane aluminum wreckage (riveted panels + soot)
  const [cMetal, gM] = createCanvas(256);
  gM.fillStyle = '#c8cdd0';
  gM.fillRect(0, 0, 256, 256);
  gM.strokeStyle = '#757d82';
  gM.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    gM.beginPath(); gM.moveTo(i, 0); gM.lineTo(i, 256); gM.stroke();
    gM.beginPath(); gM.moveTo(0, i); gM.lineTo(256, i); gM.stroke();
  }
  // Red/amber airline stripe
  gM.fillStyle = '#a83428';
  gM.fillRect(0, 108, 256, 22);
  gM.fillStyle = '#d49a38';
  gM.fillRect(0, 130, 256, 7);
  // Soot & scratches
  for (let i = 0; i < 650; i++) {
    gM.fillStyle = i % 2 === 0 ? '#2b2824' : '#8a9196';
    gM.globalAlpha = 0.14;
    gM.beginPath();
    gM.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 14, 0, Math.PI * 2);
    gM.fill();
  }
  gM.globalAlpha = 1;
  const metalWreck = finalizeTexture(cMetal, 1, 1, maxAnisotropy);

  // 10. Jaguar rosette pelt
  const [cJag, gJ] = createCanvas(256);
  gJ.fillStyle = '#c8923f';
  gJ.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 95; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 6 + Math.random() * 7;
    gJ.strokeStyle = '#24180d';
    gJ.lineWidth = 3.2;
    gJ.beginPath();
    gJ.arc(x, y, r, 0, Math.PI * 1.85);
    gJ.stroke();
    gJ.fillStyle = '#3d2814';
    gJ.beginPath();
    gJ.arc(x, y, 2.2, 0, Math.PI * 2);
    gJ.fill();
  }
  const jaguarPelt = finalizeTexture(cJag, 1, 1, maxAnisotropy);

  // 11. Snake scales
  const [cSnake, gSn] = createCanvas(256);
  gSn.fillStyle = '#485b2e';
  gSn.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 16; i++) {
    for (let j = 0; j < 16; j++) {
      gSn.fillStyle = (i + j) % 3 === 0 ? '#2b341b' : '#5f7337';
      gSn.beginPath();
      gSn.moveTo(i * 16 + 8, j * 16);
      gSn.lineTo(i * 16 + 16, j * 16 + 8);
      gSn.lineTo(i * 16 + 8, j * 16 + 16);
      gSn.lineTo(i * 16, j * 16 + 8);
      gSn.closePath();
      gSn.fill();
    }
  }
  const snakeScale = finalizeTexture(cSnake, 2, 1, maxAnisotropy);

  // 12. Caiman armored hide
  const [cCai, gCa] = createCanvas(256);
  gCa.fillStyle = '#2b3629';
  gCa.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 24) {
      gCa.fillStyle = (x + y) % 48 === 0 ? '#1d241c' : '#3a4936';
      gCa.fillRect(x + 2, y + 2, 20, 12);
    }
  }
  const caimanHide = finalizeTexture(cCai, 1, 1, maxAnisotropy);

  // 13. Amazonian river water ripples
  const [cWater, gWa] = createCanvas(256);
  gWa.fillStyle = '#1e423d';
  gWa.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    gWa.strokeStyle = i % 2 === 0 ? '#3f766d' : '#142e2a';
    gWa.lineWidth = 1.5 + Math.random() * 2;
    gWa.globalAlpha = 0.28;
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    gWa.beginPath();
    gWa.moveTo(x, y);
    gWa.bezierCurveTo(x + 14, y + 6, x + 28, y - 6, x + 46, y);
    gWa.stroke();
  }
  gWa.globalAlpha = 1;
  const water = finalizeTexture(cWater, 4, 8, maxAnisotropy);

  // 14. Ancient stone glyph carving
  const [cGlyph, gGl] = createCanvas(256);
  gGl.fillStyle = '#4f5750';
  gGl.fillRect(0, 0, 256, 256);
  gGl.strokeStyle = '#6fe3c8';
  gGl.lineWidth = 4;
  gGl.globalAlpha = 0.55;
  gGl.strokeRect(24, 24, 208, 208);
  gGl.beginPath();
  gGl.arc(128, 128, 60, 0, Math.PI * 2);
  gGl.stroke();
  gGl.beginPath();
  gGl.moveTo(128, 48); gGl.lineTo(128, 208);
  gGl.moveTo(48, 128); gGl.lineTo(208, 128);
  gGl.stroke();
  gGl.globalAlpha = 1;
  const stoneGlyph = finalizeTexture(cGlyph, 1, 1, maxAnisotropy);

  // 15. Soft radial contact shadow
  const [cShadow, gSh] = createCanvas(128);
  const grad = gSh.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.58)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  gSh.fillStyle = grad;
  gSh.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(cShadow);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  const all = [
    groundForest, groundSand, groundCave, bark, leaf, rock,
    woodPlank, thatch, metalWreck, jaguarPelt, snakeScale, caimanHide,
    water, stoneGlyph, contactShadow,
  ];

  return {
    groundForest,
    groundSand,
    groundCave,
    bark,
    leaf,
    rock,
    woodPlank,
    thatch,
    metalWreck,
    jaguarPelt,
    snakeScale,
    caimanHide,
    water,
    stoneGlyph,
    contactShadow,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
