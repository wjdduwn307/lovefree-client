import * as THREE from 'three';
import '../core/util.js';   // waits for the fonts before anything draws text
import { PI } from '../core/util.js';
import { MENU } from '../data/menu.js';

/* ================= textures (drawn on canvas) ================= */
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
export const rnd = (a, b) => a + Math.random() * (b - a);
export const woodFloorTex = canvasTex(1024, 1024, (g, w, h) => {
  const rows = 16, rh = h / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rnd(0, 300);
    while (x < w) {
      const len = rnd(280, 520), l = rnd(64, 74), hue = rnd(25, 31);
      g.fillStyle = `hsl(${hue},46%,${l}%)`; g.fillRect(x, r * rh, len, rh);
      g.globalAlpha = 0.16; g.strokeStyle = `hsl(${hue},40%,${l - 14}%)`;
      for (let k = 0; k < 5; k++) {
        g.lineWidth = rnd(1, 2.2); g.beginPath(); const y = r * rh + rnd(5, rh - 5);
        g.moveTo(x, y); g.bezierCurveTo(x + len * .3, y + rnd(-5, 5), x + len * .7, y + rnd(-5, 5), x + len, y + rnd(-3, 3)); g.stroke();
      }
      g.globalAlpha = 1; g.fillStyle = 'rgba(110,70,45,.35)'; g.fillRect(x, r * rh, 2, rh);
      x += len;
    }
    g.fillStyle = 'rgba(110,70,45,.38)'; g.fillRect(0, r * rh, w, 2);
  }
}, [4, 3]);
export const tileTex = canvasTex(256, 256, (g, w, h) => {
  const n = 4, s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? '#efe1d3' : '#fbf5ee'; g.fillRect(i * s, j * s, s, s); }
  g.strokeStyle = 'rgba(160,130,110,.25)'; g.lineWidth = 2;
  for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); }
}, [6, 1.4]);
export const brickTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#f3e3d8'; g.fillRect(0, 0, w, h);
  const bh = 32, bw = 96;
  for (let r = 0; r < h / bh; r++) for (let c = -1; c < w / bw + 1; c++) {
    const x = c * bw + (r % 2 ? bw / 2 : 0), y = r * bh;
    g.fillStyle = `hsl(${rnd(12, 24)},${rnd(38, 52)}%,${rnd(76, 85)}%)`; g.fillRect(x + 3, y + 3, bw - 6, bh - 6);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 3, y + 3, bw - 6, 4);
  }
}, [8, 1.4]);
export const plasterTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#fbefe7'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '190,150,130'},${rnd(.03, .07)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 4), rnd(1, 4)); }
}, [6, 1.2]);
export const menuTex = canvasTex(1024, 420, (g, w, h) => {
  g.fillStyle = '#2f3a35'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,255,255,${rnd(.01, .05)})`; g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(2, 14), 0, 7); g.fill(); }
  g.strokeStyle = '#c8a27a'; g.lineWidth = 20; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = '#fff7ee'; g.textBaseline = 'middle';
  g.font = '62px DungGeunMo'; g.textAlign = 'center'; g.fillText('MENU', w / 2, 72);
  MENU.forEach((m, i) => {
    const col = i % 2, row = (i / 2) | 0, x0 = col ? 540 : 60, y = 150 + row * 92;
    g.textAlign = 'left'; g.fillStyle = '#fff7ee'; g.font = '30px DungGeunMo'; g.fillText('♡ ' + m.name, x0, y, 440);
    g.fillStyle = 'rgba(255,224,200,.82)'; g.font = '20px DungGeunMo';
    const words = m.desc.split(' '), lines = ['']; const maxW = 400;
    for (const w of words) { const t = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w; if (g.measureText(t).width > maxW && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = t; }
    lines.slice(0, 2).forEach((ln, k) => g.fillText(ln, x0 + 36, y + 30 + k * 24, maxW));
  });
  g.strokeStyle = 'rgba(255,190,200,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(80, 116); g.lineTo(w - 80, 116); g.stroke();
}, null);
export const neonTex = canvasTex(1024, 256, (g, w, h) => {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '128px DungGeunMo';
  for (const [blur, col] of [[60, '#ff3d7f'], [30, '#ff6f9c'], [8, '#ffd6e4']]) { g.shadowColor = col; g.shadowBlur = blur; g.fillStyle = '#ffe3ee'; g.fillText('연애해방 cafe ☕', w / 2, h / 2); }
}, null);
export const viewTex = canvasTex(512, 512, (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#a9d6f2'); sky.addColorStop(.6, '#ffe9dc'); sky.addColorStop(1, '#ffe0cf');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 5; i++) { const x = rnd(0, w), y = rnd(30, 180); for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + k * 26, y + rnd(-8, 8), rnd(18, 30), 0, 7); g.fill(); } }
  for (let i = 0; i < 7; i++) { g.fillStyle = `hsl(${rnd(10, 40)},${rnd(20, 40)}%,${rnd(80, 88)}%)`; const bw = rnd(50, 90), bh = rnd(120, 260); g.fillRect(i * 80 - 20, h - 120 - bh + 60, bw, bh); }
  for (let i = 0; i < 14; i++) { g.fillStyle = `hsl(${rnd(95, 140)},${rnd(25, 40)}%,${rnd(52, 66)}%)`; g.beginPath(); g.arc(rnd(0, w), h - rnd(20, 110), rnd(40, 80), 0, 7); g.fill(); }
}, null);
export const rugTex = canvasTex(512, 768, (g, w, h) => {
  g.fillStyle = '#f2c3b8'; g.fillRect(0, 0, w, h);
  for (const [inset, col, lw] of [[18, '#fff4ec', 10], [40, '#d98f86', 6], [58, '#fff4ec', 3]]) { g.strokeStyle = col; g.lineWidth = lw; g.strokeRect(inset, inset, w - inset * 2, h - inset * 2); }
  g.fillStyle = 'rgba(255,244,236,.55)';
  for (let y = 110; y < h - 90; y += 70) for (let x = 100; x < w - 80; x += 70) { g.beginPath(); g.moveTo(x, y - 18); g.lineTo(x + 18, y); g.lineTo(x, y + 18); g.lineTo(x - 18, y); g.closePath(); g.fill(); }
}, null);
export function artTex(seed) {
  const pal = [['#ffd6e0', '#ff8fab', '#ffd27a'], ['#dff1e6', '#7fcfa6', '#f6a07a'], ['#e9e1ff', '#a89bf2', '#ffb3c6']][seed % 3];
  return canvasTex(256, 320, (g, w, h) => {
    g.fillStyle = pal[0]; g.fillRect(0, 0, w, h);
    g.fillStyle = pal[1]; g.beginPath(); g.arc(w * .4, h * .55, 70, 0, 7); g.fill();
    g.fillStyle = pal[2]; g.beginPath(); g.arc(w * .65, h * .38, 46, 0, 7); g.fill();
    g.strokeStyle = 'rgba(80,50,60,.5)'; g.lineWidth = 5; g.beginPath(); g.arc(w * .5, h * .7, 90, PI * 1.1, PI * 1.9); g.stroke();
  }, null);
}

