// Miranda's workshop: a small 3D diorama of her desk, built entirely from code.
// Every project on the page is an object in the room. Click one to fly over to it.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PROJECTS, TOUR } from './projects.js';

// Tweak these to change how "you" look in the scene.
const LOOK = {
  skin: '#e9bd98',
  hair: '#2a1b15',
  hoodie: '#e2b53b', // Waterloo gold
  hoodieTrim: '#1f1f24',
  pants: '#2e3442',
  shoes: '#f4f1ea',
};

const canvas = document.getElementById('scene');
const stage = document.getElementById('workshop');
const tooltip = document.getElementById('tooltip');
const panel = document.getElementById('panel');
const hotspotLayer = document.getElementById('hotspots');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  document.body.classList.add('no-webgl');
  throw e;
}
const isMobile = matchMedia('(max-width: 760px)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
const HOME_BASE = new THREE.Vector3(5.6, 4.3, 6.6);
const HOME = { pos: HOME_BASE.clone(), target: new THREE.Vector3(0, 0.95, -0.1) };
function frameHome(aspect) {
  const k = aspect < 1.6 ? Math.pow(1.6 / aspect, 0.6) : 1;
  HOME.pos.copy(HOME.target).add(HOME_BASE.clone().sub(HOME.target).multiplyScalar(k));
}
frameHome(innerWidth / Math.max(1, innerHeight));
camera.position.copy(HOME.pos).multiplyScalar(1.6);

const controls = new OrbitControls(camera, canvas);
controls.target.copy(HOME.target);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 1.6;
controls.maxDistance = 30;
controls.minPolarAngle = 0.35;
controls.maxPolarAngle = 1.42;
controls.minAzimuthAngle = -0.15;
controls.maxAzimuthAngle = 1.45;
controls.rotateSpeed = 0.6;
controls.enableZoom = !isMobile;
// Let the page scroll normally unless someone is clearly zooming with ctrl/pinch.
canvas.addEventListener('wheel', (e) => { if (!e.ctrlKey) e.stopImmediatePropagation(); }, { capture: true });

// ---------- helpers ----------
const mats = [];
function mat(color, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0, ...opts });
  mats.push(m);
  return m;
}
function mesh(geo, material, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}
function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  return m;
}
function cyl(rt, rb, h, material, seg = 24) {
  return mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
}
function sphere(r, material, ws = 24, hs = 16) {
  return mesh(new THREE.SphereGeometry(r, ws, hs), material);
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.userData.ctx = ctx;
  t.userData.redraw = (fn) => { fn(ctx, w, h); t.needsUpdate = true; };
  return t;
}
const UP = new THREE.Vector3(0, 1, 0);
function placeLimb(m, a, b) {
  const dir = new THREE.Vector3().subVectors(b, a);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.scale.set(1, dir.length(), 1);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
}
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const interactive = []; // { id, group, update(t, dt, selected), focus? }
function project(id, group, update = () => {}, extra = {}) {
  group.userData.project = id;
  group.traverse((o) => { o.userData.project = id; });
  interactive.push({ id, group, update, ...extra });
  if (!group.parent) room.add(group);
  return group;
}

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#fff1e3', '#55485e', 1.05);
scene.add(hemi);
const amb = new THREE.AmbientLight('#ffe6cc', 0.35);
scene.add(amb);
const sun = new THREE.DirectionalLight('#ffcf9e', 3.2);
sun.position.set(-7, 4.6, -0.2);
sun.target.position.set(0.3, 0.6, -0.6);
sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
sun.shadow.camera.left = -4;
sun.shadow.camera.right = 4;
sun.shadow.camera.top = 4;
sun.shadow.camera.bottom = -3;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#bcd4ff', 0.7);
fill.position.set(6, 5, 7);
scene.add(fill);
const lampLight = new THREE.PointLight('#ffc477', 1.4, 3.2, 1.6);
scene.add(lampLight);

// ---------- room ----------
const room = new THREE.Group();
scene.add(room);
const W = 2.8; // half width
const D = 2.0; // half depth
const floorTex = canvasTex(1024, 1024, (ctx, w, h) => {
  ctx.fillStyle = '#c99c6e';
  ctx.fillRect(0, 0, w, h);
  const rows = 12;
  for (let r = 0; r < rows; r++) {
    const y = (r * h) / rows;
    let x = -((r * 97) % 300);
    while (x < w) {
      const len = 260 + ((r * 31 + x) % 140);
      const shade = 190 + ((r * 13 + Math.floor(x)) % 30);
      ctx.fillStyle = `rgb(${shade + 20},${shade - 30},${shade - 85})`;
      ctx.fillRect(x + 2, y + 2, len - 4, h / rows - 4);
      ctx.globalAlpha = 0.08;
      for (let g = 0; g < 6; g++) {
        ctx.fillStyle = '#5a3b20';
        ctx.fillRect(x + 6, y + 8 + g * 12, len - 14, 1);
      }
      ctx.globalAlpha = 1;
      x += len;
    }
  }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
const floor = box(W * 2, 0.16, D * 2, mat('#ffffff', { map: floorTex, roughness: 0.8 }), 0, -0.08, 0);
floor.castShadow = false;
room.add(floor);
// floor edge trim
room.add(box(W * 2 + 0.02, 0.04, D * 2 + 0.02, mat('#7a5638'), 0, -0.17, 0));

const wallMat = mat('#f6ece0', { roughness: 0.95 });
const wallH = 3.0;
const backWall = box(W * 2 + 0.12, wallH, 0.12, wallMat, -0.06, wallH / 2 - 0.16, -D - 0.06);
backWall.castShadow = false;
room.add(backWall);
// left wall with a window opening (z from -1.2 to 0.4, y from 1.0 to 2.25)
const win = { z0: -1.25, z1: 0.35, y0: 1.0, y1: 2.3 };
const lw = (y0, y1, z0, z1) => {
  const m = box(0.12, y1 - y0, z1 - z0, wallMat, -W - 0.06, (y0 + y1) / 2, (z0 + z1) / 2);
  m.castShadow = false;
  room.add(m);
};
lw(-0.16, win.y0, -D - 0.12, D);
lw(win.y1, wallH - 0.16, -D - 0.12, D);
lw(win.y0, win.y1, -D - 0.12, win.z0);
lw(win.y0, win.y1, win.z1, D);
// skirting boards
room.add(box(W * 2, 0.1, 0.03, mat('#ffffff'), 0, 0.05, -D + 0.015));
room.add(box(0.03, 0.1, D * 2, mat('#ffffff'), -W + 0.015, 0.05, 0));

// window frame + sky
const frameMat = mat('#ffffff', { roughness: 0.5 });
const fz = (win.z0 + win.z1) / 2;
const fy = (win.y0 + win.y1) / 2;
room.add(box(0.16, 0.06, win.z1 - win.z0 + 0.1, frameMat, -W, win.y0 - 0.03, fz));
room.add(box(0.16, 0.06, win.z1 - win.z0 + 0.1, frameMat, -W, win.y1 + 0.03, fz));
room.add(box(0.16, win.y1 - win.y0, 0.05, frameMat, -W, fy, win.z0 - 0.025));
room.add(box(0.16, win.y1 - win.y0, 0.05, frameMat, -W, fy, win.z1 + 0.025));
room.add(box(0.06, win.y1 - win.y0, 0.03, frameMat, -W, fy, fz));
room.add(box(0.06, 0.03, win.z1 - win.z0, frameMat, -W, fy, fz));
room.add(box(0.22, 0.04, win.z1 - win.z0 + 0.2, frameMat, -W + 0.06, win.y0 - 0.06, fz)); // sill
const daySky = (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#7fb3e8');
  g.addColorStop(0.55, '#f7c59f');
  g.addColorStop(1, '#ff9a6b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [x, y, s] of [[60, 70, 1], [180, 40, 0.7], [210, 120, 0.8]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, 34 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 20 * s, y - 8 * s, 22 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff2c4';
  ctx.beginPath();
  ctx.arc(150, 210, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5c6f8a';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 16) ctx.lineTo(x, h - 30 - 18 * Math.sin(x / 30) - ((x * 7) % 13));
  ctx.lineTo(w, h);
  ctx.fill();
};
const nightSky = (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0b1230');
  g.addColorStop(1, '#2b2a5a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 70; i++) {
    const x = (i * 73) % w;
    const y = (i * 151) % (h - 50);
    ctx.globalAlpha = 0.4 + ((i * 17) % 10) / 16;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f5f1d6';
  ctx.beginPath();
  ctx.arc(80, 70, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#121a3a';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 16) ctx.lineTo(x, h - 30 - 18 * Math.sin(x / 30) - ((x * 7) % 13));
  ctx.lineTo(w, h);
  ctx.fill();
  ctx.fillStyle = '#ffd36b';
  for (let i = 0; i < 9; i++) ctx.fillRect((i * 37) % w, h - 18 - ((i * 11) % 14), 3, 3);
};
const skyTex = canvasTex(256, 256, daySky);
const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.2), new THREE.MeshBasicMaterial({ map: skyTex, toneMapped: false }));
sky.rotation.y = Math.PI / 2;
sky.position.set(-W - 0.5, fy, fz);
room.add(sky);

// rug
const rugTex = canvasTex(512, 512, (ctx, w, h) => {
  ctx.fillStyle = '#d9cbb8';
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
  ctx.fill();
  const rings = ['#b86b4b', '#d9cbb8', '#5f7f8f', '#d9cbb8', '#e2b53b', '#d9cbb8'];
  rings.forEach((c, i) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 20 - i * 26, 0, Math.PI * 2);
    ctx.stroke();
  });
});
const rug = new THREE.Mesh(new THREE.CircleGeometry(1.15, 48), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1, transparent: true }));
rug.rotation.x = -Math.PI / 2;
rug.position.set(0, 0.005, -0.4);
rug.receiveShadow = true;
room.add(rug);

// ---------- desk ----------
const deskTop = 0.76;
const woodMat = mat('#b07a4f', { roughness: 0.55 });
const desk = new THREE.Group();
desk.add(box(2.3, 0.05, 0.95, woodMat, 0, deskTop - 0.025, -0.05));
const legMat = mat('#2d2f36', { roughness: 0.4, metalness: 0.6 });
for (const x of [-1.08, 1.08]) for (const z of [-0.45, 0.35]) desk.add(box(0.05, deskTop - 0.05, 0.05, legMat, x, (deskTop - 0.05) / 2, z));
desk.add(box(0.4, 0.14, 0.5, woodMat, 0.82, deskTop - 0.12, -0.05)); // drawer
desk.add(box(0.12, 0.015, 0.02, legMat, 0.82, deskTop - 0.12, 0.205));
room.add(desk);

// chair
const chair = new THREE.Group();
const chairMat = mat('#3d4a5c', { roughness: 0.7 });
chair.add(box(0.5, 0.07, 0.48, chairMat, 0, 0.46, 0));
chair.add(box(0.48, 0.55, 0.06, chairMat, 0, 0.8, -0.24));
const pole = cyl(0.025, 0.025, 0.36, legMat);
pole.position.y = 0.25;
chair.add(pole);
for (let i = 0; i < 5; i++) {
  const a = (i / 5) * Math.PI * 2;
  const leg = box(0.3, 0.03, 0.04, legMat, Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15);
  leg.rotation.y = -a;
  chair.add(leg);
  const wheel = sphere(0.035, legMat, 10, 8);
  wheel.position.set(Math.cos(a) * 0.29, 0.035, Math.sin(a) * 0.29);
  chair.add(wheel);
}
chair.position.set(0, 0, -0.86);
room.add(chair);

// ---------- Miranda ----------
const me = new THREE.Group();
me.position.set(0, 0, -0.84);
room.add(me);
const skin = mat(LOOK.skin, { roughness: 0.75 });
const hairMat = mat(LOOK.hair, { roughness: 0.55 });
const hoodie = mat(LOOK.hoodie, { roughness: 0.85 });
const trim = mat(LOOK.hoodieTrim, { roughness: 0.8 });
const pants = mat(LOOK.pants, { roughness: 0.85 });
const shoe = mat(LOOK.shoes, { roughness: 0.6 });
const limbGeo = (r) => new THREE.CylinderGeometry(r, r, 1, 14);

// legs
for (const s of [-1, 1]) {
  const thigh = mesh(limbGeo(0.075), pants);
  placeLimb(thigh, new THREE.Vector3(0.1 * s, 0.53, 0.02), new THREE.Vector3(0.11 * s, 0.53, 0.36));
  const knee = sphere(0.075, pants, 14, 10);
  knee.position.set(0.11 * s, 0.53, 0.36);
  const shin = mesh(limbGeo(0.062), pants);
  placeLimb(shin, new THREE.Vector3(0.11 * s, 0.53, 0.36), new THREE.Vector3(0.12 * s, 0.1, 0.4));
  const foot = box(0.11, 0.07, 0.2, shoe, 0.12 * s, 0.05, 0.45);
  me.add(thigh, knee, shin, foot);
}
// torso
const torso = new THREE.Group();
torso.position.set(0, 0.6, 0);
me.add(torso);
const body = mesh(new THREE.CapsuleGeometry(0.17, 0.26, 8, 18), hoodie);
body.position.y = 0.24;
body.scale.set(1.08, 1, 0.82);
torso.add(body);
const pocket = box(0.2, 0.09, 0.02, hoodie, 0, 0.12, 0.14);
torso.add(pocket);
const hood = mesh(new THREE.TorusGeometry(0.12, 0.05, 10, 24), hoodie);
hood.position.set(0, 0.47, -0.04);
hood.rotation.x = Math.PI / 2 + 0.3;
torso.add(hood);
for (const s of [-1, 1]) {
  const string = mesh(limbGeo(0.006), trim);
  placeLimb(string, new THREE.Vector3(0.04 * s, 0.46, 0.12), new THREE.Vector3(0.045 * s, 0.33, 0.145));
  torso.add(string);
}
torso.add(box(0.2, 0.03, 0.02, mat('#1f1f24'), 0, 0.3, 0.15)); // tiny chest logo
const wLogo = box(0.05, 0.035, 0.005, mat('#ffffff'), 0.07, 0.36, 0.148);
torso.add(wLogo);

// head
const head = new THREE.Group();
head.position.set(0, 0.56, 0.02);
torso.add(head);
const neck = cyl(0.045, 0.05, 0.08, skin, 12);
neck.position.y = -0.03;
head.add(neck);
const skull = sphere(0.155, skin, 32, 24);
skull.position.y = 0.14;
skull.scale.set(1, 1.02, 0.98);
head.add(skull);
for (const s of [-1, 1]) {
  const ear = sphere(0.03, skin, 10, 8);
  ear.position.set(0.152 * s, 0.13, 0);
  head.add(ear);
}
// hair: cap, bangs, long back
const cap = mesh(new THREE.SphereGeometry(0.168, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
cap.position.y = 0.15;
cap.rotation.x = -0.32;
head.add(cap);
const bangs = mesh(new THREE.SphereGeometry(0.16, 24, 12, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.2, Math.PI * 0.18), hairMat);
bangs.position.set(0, 0.16, 0.012);
bangs.rotation.y = 0;
head.add(bangs);
const back = mesh(new THREE.CapsuleGeometry(0.13, 0.22, 8, 16), hairMat);
back.position.set(0, 0.0, -0.08);
back.scale.set(1.15, 1, 0.6);
head.add(back);
for (const s of [-1, 1]) {
  const side = mesh(new THREE.CapsuleGeometry(0.045, 0.2, 6, 10), hairMat);
  side.position.set(0.135 * s, 0.03, 0.02);
  side.rotation.z = 0.08 * s;
  head.add(side);
}
// face
const eyeMat = mat('#1b1a1f', { roughness: 0.3 });
const eyes = [];
for (const s of [-1, 1]) {
  const eye = sphere(0.019, eyeMat, 12, 10);
  eye.position.set(0.055 * s, 0.135, 0.145);
  eye.scale.z = 0.5;
  head.add(eye);
  eyes.push(eye);
  const shine = sphere(0.006, mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.6 }), 8, 6);
  shine.position.set(0.055 * s + 0.007, 0.143, 0.153);
  head.add(shine);
  eyes.push(shine);
  const blush = mesh(new THREE.CircleGeometry(0.024, 16), new THREE.MeshBasicMaterial({ color: '#f39b9b', transparent: true, opacity: 0.55 }), { cast: false, receive: false });
  blush.position.set(0.085 * s, 0.098, 0.138);
  blush.rotation.y = 0.5 * s;
  head.add(blush);
}
const smile = mesh(new THREE.TorusGeometry(0.022, 0.0045, 6, 16, Math.PI), mat('#8a3b3b'), { cast: false });
smile.position.set(0, 0.085, 0.152);
smile.rotation.z = Math.PI;
head.add(smile);

// arms (rebuilt every frame so she can type)
const arms = [-1, 1].map((s) => {
  const upper = mesh(limbGeo(0.055), hoodie);
  const fore = mesh(limbGeo(0.05), hoodie);
  const elbow = sphere(0.055, hoodie, 12, 10);
  const shoulder = sphere(0.065, hoodie, 14, 10);
  const cuff = mesh(limbGeo(0.052), trim);
  const hand = sphere(0.045, skin, 14, 10);
  hand.scale.set(1, 0.7, 1.2);
  me.add(upper, fore, elbow, shoulder, cuff, hand);
  return { s, upper, fore, elbow, shoulder, cuff, hand };
});

project('me', me, (t, dt, sel) => {
  if (sel) me.rotation.y = Math.sin(t * 2) * 0.03;
  else me.rotation.y = 0;
});

// ---------- laptop ----------
const laptop = new THREE.Group();
laptop.position.set(0, deskTop, -0.25);
room.add(laptop);
const alu = mat('#c9ccd3', { roughness: 0.35, metalness: 0.6 });
laptop.add(box(0.48, 0.018, 0.33, alu, 0, 0.009, 0));
laptop.add(box(0.42, 0.002, 0.14, mat('#2d3038'), 0, 0.019, -0.04));
const screenTex = canvasTex(512, 320, (ctx, w, h) => {
  ctx.fillStyle = '#0f1724';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#1e2a3d';
  ctx.fillRect(0, 0, 90, h);
  ctx.font = '22px monospace';
  const lines = ['#include "arm.h"', '', 'void scan() {', '  for (int a=-90; a<=90; a+=5) {', '    turnBase(a);', '    if (dist() < HEAD_MM)', '      return nudge();', '  }', '}'];
  lines.forEach((l, i) => {
    ctx.fillStyle = ['#c792ea', '#fff', '#82aaff', '#c3e88d', '#fff', '#ffcb6b', '#f78c6c', '#fff', '#fff'][i];
    ctx.fillText(l, 104, 40 + i * 30);
  });
});
const stickerTex = canvasTex(512, 320, (ctx, w, h) => {
  ctx.fillStyle = '#c9ccd3';
  ctx.fillRect(0, 0, w, h);
  const sticker = (x, y, r, bg, text, fg = '#fff', size = 34) => {
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.font = `bold ${size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 2);
  };
  sticker(110, 100, 62, '#e2b53b', 'MK', '#1f1f24', 50);
  sticker(390, 80, 48, '#0b6e99', 'C++', '#fff', 30);
  sticker(290, 220, 56, '#1f1f24', '☀', '#ffd34d', 58);
  sticker(430, 230, 40, '#e8665a', '<3', '#fff', 30);
  ctx.save();
  ctx.translate(160, 240);
  ctx.rotate(-0.2);
  ctx.fillStyle = '#7bc47f';
  ctx.fillRect(-70, -26, 140, 52);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BUILD IT', 0, 10);
  ctx.restore();
});
const lid = new THREE.Group();
lid.position.set(0, 0.018, 0.16);
lid.rotation.x = 0.22;
laptop.add(lid);
const lidMats = [alu, alu, alu, alu, mat('#ffffff', { map: stickerTex, roughness: 0.5 }), mat('#ffffff', { map: screenTex, emissive: '#ffffff', emissiveMap: screenTex, emissiveIntensity: 0.9 })];
const lidMesh = mesh(new THREE.BoxGeometry(0.48, 0.32, 0.012), lidMats);
lidMesh.position.y = 0.16;
lid.add(lidMesh);

// mug, notebook, pencil
const mug = new THREE.Group();
const mugMat = mat('#e8665a', { roughness: 0.4 });
const mugBody = cyl(0.045, 0.04, 0.1, mugMat);
mugBody.position.y = 0.05;
const handle = mesh(new THREE.TorusGeometry(0.03, 0.009, 8, 16), mugMat);
handle.position.set(0.05, 0.05, 0);
const coffee = cyl(0.04, 0.04, 0.005, mat('#4a2c1a'));
coffee.position.y = 0.095;
mug.add(mugBody, handle, coffee);
mug.position.set(-0.42, deskTop, -0.1);
room.add(mug);
const sketchTex = canvasTex(256, 340, (ctx, w, h) => {
  ctx.fillStyle = '#fbf8ef';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#a9c7e8';
  for (let y = 20; y < h; y += 18) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#2b4c7e';
  ctx.lineWidth = 3;
  ctx.strokeRect(50, 80, 150, 60);
  ctx.beginPath();
  ctx.arc(125, 210, 45, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(125, 140);
  ctx.lineTo(125, 165);
  ctx.stroke();
  ctx.font = '18px cursive';
  ctx.fillStyle = '#2b4c7e';
  ctx.fillText('dowel pins!', 60, 300);
});
const cover = mat('#2d5d7b');
const notebook = box(0.2, 0.012, 0.27, cover);
notebook.material = [cover, cover, mat('#ffffff', { map: sketchTex }), cover, cover, cover];
notebook.position.set(0.42, deskTop + 0.006, 0.02);
notebook.rotation.y = -0.25;
room.add(notebook);
const pencil = cyl(0.006, 0.006, 0.17, mat('#f2c94c'), 8);
pencil.rotation.z = Math.PI / 2;
pencil.rotation.y = 0.4;
pencil.position.set(0.44, deskTop + 0.018, 0.12);
room.add(pencil);

// desk lamp
const lamp = new THREE.Group();
const lampMat = mat('#2f6f8f', { roughness: 0.35, metalness: 0.3 });
const lampBase = cyl(0.08, 0.09, 0.025, lampMat);
lampBase.position.y = 0.012;
lamp.add(lampBase);
const lampArm1 = mesh(limbGeo(0.012), lampMat);
placeLimb(lampArm1, new THREE.Vector3(0, 0.02, 0), new THREE.Vector3(-0.05, 0.36, 0.05));
const lampArm2 = mesh(limbGeo(0.012), lampMat);
placeLimb(lampArm2, new THREE.Vector3(-0.05, 0.36, 0.05), new THREE.Vector3(-0.22, 0.42, 0.18));
const shade = mesh(new THREE.ConeGeometry(0.08, 0.12, 20, 1, true), mat('#2f6f8f', { side: THREE.DoubleSide, roughness: 0.35 }));
shade.position.set(-0.24, 0.38, 0.2);
shade.rotation.set(0.5, 0, 0.4);
const bulb = sphere(0.03, new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffcf7a', emissiveIntensity: 2 }), 12, 8);
bulb.position.set(-0.235, 0.355, 0.2);
lamp.add(lampArm1, lampArm2, shade, bulb);
lamp.position.set(-0.85, deskTop, -0.35);
room.add(lamp);
lampLight.position.set(-1.08, deskTop + 0.3, -0.15);

// plant
const plant = new THREE.Group();
const pot = cyl(0.17, 0.13, 0.32, mat('#d97b55', { roughness: 0.9 }));
pot.position.y = 0.16;
plant.add(pot);
const leafMat = mat('#4f8a55', { roughness: 0.7 });
for (let i = 0; i < 9; i++) {
  const leaf = sphere(0.12, leafMat, 10, 8);
  const a = (i / 9) * Math.PI * 2;
  leaf.scale.set(0.45, 1.5, 0.2);
  leaf.position.set(Math.cos(a) * 0.1, 0.5 + (i % 3) * 0.08, Math.sin(a) * 0.1);
  leaf.rotation.set(Math.sin(a) * 0.5, -a, Math.cos(a) * 0.5);
  plant.add(leaf);
}
plant.position.set(2.4, 0, 1.5);
plant.scale.setScalar(0.8);
room.add(plant);

// shelf on the back wall
const shelfY = 1.72;
room.add(box(1.9, 0.04, 0.3, woodMat, 1.25, shelfY, -D + 0.15));
for (const x of [0.45, 2.05]) room.add(box(0.03, 0.14, 0.2, legMat, x, shelfY - 0.08, -D + 0.1));

// pegboard with tools above the desk
const pegTex = canvasTex(512, 256, (ctx, w, h) => {
  ctx.fillStyle = '#c8a77f';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#8d6f4c';
  for (let x = 12; x < w; x += 24) for (let y = 12; y < h; y += 24) {
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
});
const peg = box(1.05, 0.52, 0.025, mat('#ffffff', { map: pegTex, roughness: 0.9 }), -0.2, 1.35, -D + 0.015);
room.add(peg);
const toolMat = mat('#d7463d', { roughness: 0.5 });
const steel = mat('#9ea4ad', { roughness: 0.3, metalness: 0.8 });
const wrench = box(0.03, 0.28, 0.015, steel, -0.55, 1.36, -D + 0.04);
wrench.rotation.z = 0.15;
const screwdriverH = cyl(0.02, 0.02, 0.11, toolMat, 10);
screwdriverH.position.set(-0.38, 1.47, -D + 0.05);
const screwdriverS = cyl(0.005, 0.005, 0.14, steel, 6);
screwdriverS.position.set(-0.38, 1.34, -D + 0.05);
const caliper = box(0.05, 0.3, 0.01, steel, -0.22, 1.35, -D + 0.04);
const pliers = box(0.04, 0.2, 0.02, mat('#2f6f8f'), -0.05, 1.33, -D + 0.04);
pliers.rotation.z = -0.2;
room.add(wrench, screwdriverH, screwdriverS, caliper, pliers);

// dust motes in the window light
const motes = new THREE.Points(
  (() => {
    const g = new THREE.BufferGeometry();
    const n = 160;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      p[i * 3] = -W + Math.random() * 2.4;
      p[i * 3 + 1] = 0.4 + Math.random() * 1.9;
      p[i * 3 + 2] = win.z0 + Math.random() * (win.z1 - win.z0 + 0.6);
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    return g;
  })(),
  new THREE.PointsMaterial({ color: '#fff1d0', size: 0.018, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })
);
room.add(motes);

// ---------- projects ----------

// Midnight Sun solar car
{
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.28, 0.02);
  shape.bezierCurveTo(-0.3, 0.07, -0.18, 0.09, 0, 0.085);
  shape.bezierCurveTo(0.2, 0.08, 0.3, 0.05, 0.3, 0.02);
  shape.lineTo(-0.28, 0.02);
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 3, curveSegments: 24 });
  bodyGeo.translate(0, 0, -0.1);
  const carBody = mesh(bodyGeo, mat('#f4f5f7', { roughness: 0.3 }));
  g.add(carBody);
  const panelTex = canvasTex(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#16244d';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3e5a9e';
    ctx.lineWidth = 2;
    for (let x = 0; x < w; x += 16) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 16) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  });
  const solar = box(0.4, 0.006, 0.19, mat('#ffffff', { map: panelTex, roughness: 0.2, metalness: 0.4 }), 0.02, 0.092, 0);
  solar.rotation.z = -0.02;
  g.add(solar);
  const canopy = sphere(0.045, mat('#7fb6d9', { roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.85 }), 16, 10);
  canopy.scale.set(1.5, 0.8, 1);
  canopy.position.set(-0.08, 0.1, 0.03);
  g.add(canopy);
  g.add(box(0.06, 0.03, 0.004, mat('#7a3cc2'), 0.05, 0.05, 0.111));
  const wheels = [];
  const tyre = mat('#1c1c20', { roughness: 0.8 });
  for (const [x, z] of [[-0.18, 0.07], [-0.18, -0.07], [0.2, 0]]) {
    const wh = cyl(0.028, 0.028, 0.02, tyre, 16);
    wh.rotation.x = Math.PI / 2;
    wh.position.set(x, 0.028, z);
    g.add(wh);
    wheels.push(wh);
  }
  g.position.set(-0.72, deskTop, 0.12);
  g.rotation.y = 0.5;
  g.scale.setScalar(1.15);
  project('midnight-sun', g, (t, dt, sel) => {
    const spin = sel ? 8 : 0;
    wheels.forEach((w) => { w.rotation.y += spin * dt; });
    g.position.y = deskTop + (sel ? Math.abs(Math.sin(t * 10)) * 0.004 : 0);
  });
}

// Wake-Up Arm on the desk
{
  const g = new THREE.Group();
  const printed = mat('#f08a3c', { roughness: 0.55 });
  const acrylic = mat('#f4efe6', { roughness: 0.4 });
  const vexMat = mat('#2b2e35', { roughness: 0.5 });
  const plate = box(0.26, 0.012, 0.26, acrylic, 0, 0.006, 0);
  g.add(plate);
  const gear = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 56), printed);
  gear.position.y = 0.022;
  g.add(gear);
  const teeth = new THREE.Group();
  for (let i = 0; i < 40; i++) {
    const tth = box(0.012, 0.02, 0.012, printed, Math.cos((i / 40) * Math.PI * 2) * 0.104, 0, Math.sin((i / 40) * Math.PI * 2) * 0.104);
    tth.rotation.y = -(i / 40) * Math.PI * 2;
    teeth.add(tth);
  }
  teeth.position.y = 0.022;
  g.add(teeth);
  const yaw = new THREE.Group();
  yaw.position.y = 0.032;
  g.add(yaw);
  yaw.add(box(0.03, 0.24, 0.09, acrylic, -0.045, 0.12, 0));
  yaw.add(box(0.03, 0.24, 0.09, acrylic, 0.045, 0.12, 0));
  const motor = box(0.07, 0.05, 0.06, vexMat, 0, 0.05, -0.05);
  yaw.add(motor);
  const elbow = new THREE.Group();
  elbow.position.y = 0.22;
  yaw.add(elbow);
  const worm = cyl(0.03, 0.03, 0.06, printed, 20);
  worm.rotation.z = Math.PI / 2;
  elbow.add(worm);
  const boom = box(0.035, 0.035, 0.3, mat('#a8adb6', { roughness: 0.3, metalness: 0.7 }), 0, 0, 0.12);
  elbow.add(boom);
  const counter = box(0.05, 0.05, 0.06, vexMat, 0, 0, -0.07);
  elbow.add(counter);
  const carriage = new THREE.Group();
  elbow.add(carriage);
  carriage.add(box(0.06, 0.06, 0.06, printed, 0, 0, 0));
  const nudger = sphere(0.022, mat('#7bc47f'), 12, 10);
  nudger.position.set(0, -0.045, 0.01);
  carriage.add(nudger);
  const sensor = box(0.03, 0.02, 0.02, mat('#2c6fb0'), 0, 0.04, 0.02);
  carriage.add(sensor);
  g.position.set(0.82, deskTop + 0.06, -0.12);
  g.rotation.y = -0.6;
  // sits on the drawer box so it clears the desk
  g.position.y = deskTop;
  let phase = 0;
  project('wakeup-arm', g, (t, dt, sel) => {
    phase += dt * (sel ? 1.6 : 0.5);
    yaw.rotation.y = Math.sin(phase * 0.7) * (sel ? 1.4 : 0.6);
    elbow.rotation.x = 0.35 + Math.sin(phase * 1.3) * 0.22;
    carriage.position.z = 0.12 + Math.sin(phase * 1.9) * 0.1;
    gear.rotation.y = yaw.rotation.y;
    teeth.rotation.y = yaw.rotation.y;
  });
}

// WATurbine
{
  const g = new THREE.Group();
  const white = mat('#f3f4f6', { roughness: 0.4 });
  const steelM = mat('#8f969f', { roughness: 0.35, metalness: 0.7 });
  const baseP = cyl(0.26, 0.3, 0.06, steelM, 32);
  baseP.position.y = 0.03;
  g.add(baseP);
  const tower = cyl(0.045, 0.075, 1.55, white, 20);
  tower.position.y = 0.06 + 0.775;
  g.add(tower);
  const yawStack = new THREE.Group();
  yawStack.position.y = 1.62;
  g.add(yawStack);
  // the bit Miranda redesigned: bearing, gear, bedplate with dowel pins
  const bearing = cyl(0.09, 0.09, 0.03, steelM, 28);
  yawStack.add(bearing);
  const yawGear = cyl(0.1, 0.1, 0.02, mat('#d9a441', { metalness: 0.5, roughness: 0.35 }), 40);
  yawGear.position.y = 0.025;
  yawStack.add(yawGear);
  const bedplate = box(0.36, 0.025, 0.16, steelM, 0.05, 0.05, 0);
  yawStack.add(bedplate);
  for (const [x, z] of [[-0.06, 0.05], [-0.06, -0.05], [0.06, 0.05], [0.06, -0.05]]) {
    const pin = cyl(0.008, 0.008, 0.04, mat('#c7563a', { metalness: 0.4 }), 8);
    pin.position.set(x, 0.05, z);
    yawStack.add(pin);
  }
  const nacelle = mesh(new THREE.CapsuleGeometry(0.075, 0.26, 8, 16), white);
  nacelle.rotation.z = Math.PI / 2;
  nacelle.position.set(0.04, 0.14, 0);
  yawStack.add(nacelle);
  const rotor = new THREE.Group();
  rotor.position.set(-0.2, 0.14, 0);
  yawStack.add(rotor);
  const hub = sphere(0.06, white, 16, 12);
  hub.scale.x = 1.3;
  rotor.add(hub);
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.025);
  bladeShape.quadraticCurveTo(0.25, -0.06, 0.62, -0.012);
  bladeShape.lineTo(0.62, 0.008);
  bladeShape.quadraticCurveTo(0.25, 0.035, 0, 0.025);
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.008, bevelEnabled: false });
  const blades = new THREE.Group();
  rotor.add(blades);
  for (let i = 0; i < 3; i++) {
    const b = mesh(bladeGeo, white);
    b.rotation.x = (i / 3) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.rotation.x = (i / 3) * Math.PI * 2;
    const bm = mesh(bladeGeo, white);
    bm.rotation.y = Math.PI / 2;
    bm.rotation.x = 0.25;
    holder.add(bm);
    blades.add(holder);
  }
  g.position.set(2.2, 0, -0.85);
  g.rotation.y = 2.05;
  g.scale.setScalar(0.88);
  let spin = 0;
  project('waturbine', g, (t, dt, sel) => {
    spin += dt * (sel ? 5 : 1.6);
    blades.rotation.x = spin;
    yawStack.rotation.y = sel ? Math.sin(t * 0.8) * 0.5 : Math.sin(t * 0.2) * 0.15;
    yawStack.position.x = sel ? Math.sin(t * 60) * 0.0015 : 0; // a little vibration
  });
}

// BridgeNow CO2 sensor + vent fan on the back wall
{
  const g = new THREE.Group();
  const housing = box(0.24, 0.24, 0.06, mat('#f7f7f5', { roughness: 0.4 }), 0, 0, 0);
  g.add(housing);
  const state = { ppm: 720, vent: false, hist: [] };
  const draw = (ctx, w, h) => {
    ctx.fillStyle = '#0c1a14';
    ctx.fillRect(0, 0, w, h);
    const hot = state.ppm > 1000;
    ctx.fillStyle = state.vent ? '#7fe0a2' : '#c6f1d6';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('CO\u2082 ppm', 16, 34);
    ctx.font = 'bold 64px sans-serif';
    ctx.fillStyle = hot ? '#ff8a6b' : '#c6f1d6';
    ctx.fillText(String(Math.round(state.ppm)), 16, 104);
    ctx.strokeStyle = '#4fbf86';
    ctx.lineWidth = 3;
    ctx.beginPath();
    state.hist.forEach((v, i) => {
      const x = 16 + (i / 59) * (w - 32);
      const y = h - 20 - ((v - 600) / 600) * 70;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(255,138,107,.6)';
    const y1000 = h - 20 - (400 / 600) * 70;
    ctx.beginPath();
    ctx.moveTo(16, y1000);
    ctx.lineTo(w - 16, y1000);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = state.vent ? '#7fe0a2' : '#5d7a6a';
    ctx.fillText(state.vent ? 'VENT ON' : 'VENT OFF', w - 112, 34);
  };
  const lcd = canvasTex(256, 200, draw);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.15), new THREE.MeshBasicMaterial({ map: lcd, toneMapped: false }));
  screen.position.z = 0.031;
  g.add(screen);
  const led = sphere(0.008, new THREE.MeshStandardMaterial({ color: '#3cff8f', emissive: '#3cff8f', emissiveIntensity: 2 }), 8, 6);
  led.position.set(0.09, -0.1, 0.032);
  g.add(led);
  // vent fan
  const fan = new THREE.Group();
  fan.position.set(0, 0.5, 0);
  g.add(fan);
  const ring = mesh(new THREE.TorusGeometry(0.15, 0.02, 10, 32), mat('#d5d7da', { roughness: 0.4, metalness: 0.4 }));
  fan.add(ring);
  const fanBack = mesh(new THREE.CircleGeometry(0.15, 32), mat('#33363d'));
  fanBack.position.z = -0.01;
  fan.add(fanBack);
  const fanBlades = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const b = box(0.05, 0.13, 0.006, mat('#e7e9ec'), 0, 0.065, 0.01);
    const h = new THREE.Group();
    h.rotation.z = (i / 5) * Math.PI * 2;
    b.rotation.y = 0.4;
    h.add(b);
    fanBlades.add(h);
  }
  fan.add(fanBlades);
  g.position.set(-1.85, 1.38, -D + 0.04);
  let acc = 0;
  let fanSpeed = 0;
  project('bridgenow', g, (t, dt, sel) => {
    acc += dt;
    if (acc > 0.25) {
      acc = 0;
      // same hysteresis as the real system: ventilate above 1000, stop below 800
      state.ppm += state.vent ? -22 - Math.random() * 10 : 6 + Math.random() * 10 + (sel ? 6 : 0);
      if (state.ppm > 1000) state.vent = true;
      if (state.ppm < 800) state.vent = false;
      state.hist.push(state.ppm);
      if (state.hist.length > 60) state.hist.shift();
      lcd.userData.redraw(draw);
    }
    fanSpeed += ((state.vent ? 14 : 0) - fanSpeed) * Math.min(1, dt * 1.5);
    fanBlades.rotation.z += fanSpeed * dt;
    led.material.emissiveIntensity = 1 + Math.sin(t * 4) * 0.8;
  });
}

// RoboRoute A* poster
{
  const g = new THREE.Group();
  const cols = 16;
  const rows = 11;
  const walls = new Set();
  const wallRects = [[4, 0, 1, 7], [9, 4, 1, 7], [12, 0, 1, 5], [5, 8, 3, 1]];
  wallRects.forEach(([x, y, w, h]) => { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) walls.add(`${x + i},${y + j}`); });
  const rooms = [[1, 1], [14, 9], [7, 2], [14, 2], [2, 9], [11, 8]];
  const astar = (s, e) => {
    const key = (p) => `${p[0]},${p[1]}`;
    const open = [[...s, 0, Math.abs(s[0] - e[0]) + Math.abs(s[1] - e[1])]];
    const came = {};
    const gS = { [key(s)]: 0 };
    while (open.length) {
      open.sort((a, b) => a[3] - b[3]);
      const [x, y] = open.shift();
      if (x === e[0] && y === e[1]) {
        const path = [[x, y]];
        let k = key([x, y]);
        while (came[k]) { path.unshift(came[k]); k = key(came[k]); }
        return path;
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = [x + dx, y + dy];
        if (n[0] < 0 || n[1] < 0 || n[0] >= cols || n[1] >= rows || walls.has(key(n))) continue;
        const ng = gS[key([x, y])] + 1;
        if (ng < (gS[key(n)] ?? Infinity)) {
          gS[key(n)] = ng;
          came[key(n)] = [x, y];
          open.push([...n, ng, ng + Math.abs(n[0] - e[0]) + Math.abs(n[1] - e[1])]);
        }
      }
    }
    return [s];
  };
  let from = 0;
  let to = 1;
  let path = astar(rooms[from], rooms[to]);
  let prog = 0;
  const draw = (ctx, w, h) => {
    const cw = w / cols;
    const ch = (h - 40) / rows;
    ctx.fillStyle = '#f7f3ea';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0b6e99';
    ctx.fillRect(0, 0, w, 40);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('RoboRoute  ·  A* wayfinding', 14, 28);
    ctx.save();
    ctx.translate(0, 40);
    ctx.strokeStyle = '#e4dccb';
    for (let i = 0; i <= cols; i++) { ctx.beginPath(); ctx.moveTo(i * cw, 0); ctx.lineTo(i * cw, rows * ch); ctx.stroke(); }
    for (let j = 0; j <= rows; j++) { ctx.beginPath(); ctx.moveTo(0, j * ch); ctx.lineTo(cols * cw, j * ch); ctx.stroke(); }
    ctx.fillStyle = '#3b4252';
    walls.forEach((k) => { const [x, y] = k.split(',').map(Number); ctx.fillRect(x * cw, y * ch, cw, ch); });
    rooms.forEach(([x, y], i) => {
      ctx.fillStyle = i === to ? '#e8665a' : '#9fc6a9';
      ctx.fillRect(x * cw + 4, y * ch + 4, cw - 8, ch - 8);
    });
    const shown = Math.floor(prog);
    ctx.strokeStyle = '#e2b53b';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    path.slice(0, shown + 1).forEach(([x, y], i) => {
      const px = x * cw + cw / 2;
      const py = y * ch + ch / 2;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    });
    ctx.stroke();
    const [rx, ry] = path[Math.min(shown, path.length - 1)];
    ctx.fillStyle = '#0b6e99';
    ctx.beginPath();
    ctx.arc(rx * cw + cw / 2, ry * ch + ch / 2, Math.min(cw, ch) * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  const tex = canvasTex(512, 390, draw);
  const frame = box(0.84, 0.66, 0.025, mat('#2b2e35'), 0, 0, 0);
  g.add(frame);
  const art = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.6), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  art.position.z = 0.014;
  art.receiveShadow = true;
  g.add(art);
  g.position.set(-0.95 + 0.05, 2.25, -D + 0.02);
  g.rotation.z = 0.01;
  let acc = 0;
  project('roboroute', g, (t, dt, sel) => {
    acc += dt;
    if (acc < (sel ? 0.06 : 0.14)) return;
    acc = 0;
    prog += 1;
    if (prog > path.length + 6) {
      from = to;
      to = (to + 1 + Math.floor(Math.random() * (rooms.length - 1))) % rooms.length;
      if (to === from) to = (to + 1) % rooms.length;
      path = astar(rooms[from], rooms[to]);
      prog = 0;
    }
    tex.userData.redraw(draw);
  });
}

// Rocket on the shelf
{
  const g = new THREE.Group();
  const white = mat('#f5f5f2', { roughness: 0.35 });
  const red = mat('#d7463d', { roughness: 0.4 });
  const tube = cyl(0.04, 0.04, 0.36, white, 20);
  tube.position.y = 0.22;
  const nose = mesh(new THREE.ConeGeometry(0.04, 0.14, 20), red);
  nose.position.y = 0.47;
  const band = cyl(0.041, 0.041, 0.03, mat('#1f1f24'), 20);
  band.position.y = 0.3;
  g.add(tube, nose, band);
  for (let i = 0; i < 4; i++) {
    const fin = box(0.004, 0.09, 0.07, red, 0, 0, 0);
    const h = new THREE.Group();
    h.rotation.y = (i / 4) * Math.PI * 2;
    fin.position.set(0, 0.085, 0.065);
    h.add(fin);
    g.add(h);
  }
  const flame = mesh(new THREE.ConeGeometry(0.03, 0.12, 12), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.9 }), { cast: false });
  flame.rotation.x = Math.PI;
  flame.position.y = -0.02;
  flame.visible = false;
  g.add(flame);
  const stand = cyl(0.06, 0.07, 0.03, mat('#2b2e35'), 16);
  stand.position.y = 0.015;
  const base = new THREE.Group();
  base.add(stand);
  base.position.set(0.62, shelfY + 0.02, -D + 0.15);
  room.add(base);
  g.position.set(0.62, shelfY + 0.05, -D + 0.15);
  let lift = 0;
  project('rocketry', g, (t, dt, sel) => {
    lift += ((sel ? 0.12 : 0) - lift) * Math.min(1, dt * 3);
    g.position.y = shelfY + 0.05 + lift + (sel ? Math.sin(t * 30) * 0.002 : 0);
    flame.visible = lift > 0.02;
    flame.scale.y = 0.8 + Math.random() * 0.5;
  });
}

// Smart greenhouse on the shelf
{
  const g = new THREE.Group();
  const frameM = mat('#f4f4f4', { roughness: 0.4 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#d8f1ff', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0, depthWrite: false });
  mats.push(glass);
  const soil = box(0.34, 0.04, 0.2, mat('#5a3e2b', { roughness: 1 }), 0, 0.02, 0);
  g.add(soil);
  const walls = mesh(new THREE.BoxGeometry(0.36, 0.2, 0.22), glass, { cast: false });
  walls.position.y = 0.12;
  g.add(walls);
  for (const [x, z] of [[-0.18, -0.11], [0.18, -0.11], [-0.18, 0.11], [0.18, 0.11]]) g.add(box(0.012, 0.2, 0.012, frameM, x, 0.12, z));
  const roofL = box(0.37, 0.006, 0.13, glass, 0, 0.26, -0.055);
  roofL.rotation.x = 0.5;
  roofL.castShadow = false;
  g.add(roofL);
  const ventPivot = new THREE.Group();
  ventPivot.position.set(0, 0.29, 0);
  g.add(ventPivot);
  const vent = box(0.37, 0.006, 0.13, glass, 0, 0, 0.06);
  vent.castShadow = false;
  ventPivot.add(vent);
  ventPivot.rotation.x = -0.5;
  const leafM = mat('#5fae5f', { roughness: 0.7 });
  for (let i = 0; i < 6; i++) {
    const p = mesh(new THREE.ConeGeometry(0.025, 0.08 + (i % 3) * 0.02, 8), leafM);
    p.position.set(-0.13 + i * 0.052, 0.08, (i % 2) * 0.06 - 0.03);
    g.add(p);
  }
  const pi = box(0.07, 0.006, 0.045, mat('#2f7d3a'), 0.12, 0.045, 0.07);
  g.add(pi);
  const uv = box(0.3, 0.01, 0.015, new THREE.MeshStandardMaterial({ color: '#b46cff', emissive: '#a24bff', emissiveIntensity: 1.5 }), 0, 0.215, 0);
  g.add(uv);
  g.position.set(1.28, shelfY + 0.02, -D + 0.15);
  project('greenhouse', g, (t, dt, sel) => {
    ventPivot.rotation.x = -0.5 - (Math.sin(t * (sel ? 1.5 : 0.4)) * 0.5 + 0.5) * 0.6;
    uv.material.emissiveIntensity = 1.2 + Math.sin(t * 2) * 0.5;
  });
}

// Ripple trophy on the shelf
{
  const g = new THREE.Group();
  const gold = mat('#e3b341', { roughness: 0.25, metalness: 0.9 });
  const base = box(0.11, 0.04, 0.11, mat('#2b2e35'), 0, 0.02, 0);
  const stem = cyl(0.014, 0.022, 0.08, gold, 12);
  stem.position.y = 0.08;
  const cup = mesh(new THREE.CylinderGeometry(0.06, 0.025, 0.09, 24, 1, true), mat('#e3b341', { roughness: 0.25, metalness: 0.9, side: THREE.DoubleSide }));
  cup.position.y = 0.165;
  g.add(base, stem, cup);
  for (const s of [-1, 1]) {
    const h = mesh(new THREE.TorusGeometry(0.025, 0.006, 8, 16, Math.PI), gold);
    h.position.set(0.06 * s, 0.17, 0);
    h.rotation.z = (-Math.PI / 2) * s;
    g.add(h);
  }
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const r = mesh(new THREE.RingGeometry(0.06, 0.068, 40), new THREE.MeshBasicMaterial({ color: '#5fd0e8', transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }), { cast: false, receive: false });
    r.rotation.x = -Math.PI / 2;
    r.position.y = 0.002;
    g.add(r);
    rings.push(r);
  }
  g.position.set(1.82, shelfY + 0.02, -D + 0.15);
  project('ripple', g, (t, dt, sel) => {
    rings.forEach((r, i) => {
      const p = ((t * (sel ? 0.7 : 0.35) + i / 3) % 1);
      r.scale.setScalar(1 + p * 2.2);
      r.material.opacity = (1 - p) * (sel ? 0.9 : 0.5);
    });
  });
}

// VEX robot on the floor
{
  const g = new THREE.Group();
  const aluM = mat('#c3c8cf', { roughness: 0.35, metalness: 0.75 });
  const redM = mat('#d7463d', { roughness: 0.5 });
  const dark = mat('#26282e', { roughness: 0.6 });
  for (const x of [-0.17, 0.17]) g.add(box(0.03, 0.05, 0.42, aluM, x, 0.09, 0));
  for (const z of [-0.19, 0.19]) g.add(box(0.37, 0.04, 0.03, aluM, 0, 0.12, z));
  g.add(box(0.3, 0.015, 0.3, aluM, 0, 0.14, 0));
  const wheels = [];
  for (const x of [-0.21, 0.21]) for (const z of [-0.14, 0.14]) {
    const w = cyl(0.06, 0.06, 0.035, mat('#3b3e46'), 18);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.06, z);
    g.add(w);
    wheels.push(w);
  }
  const tower = box(0.03, 0.3, 0.03, aluM, -0.12, 0.3, -0.1);
  const tower2 = box(0.03, 0.3, 0.03, aluM, 0.12, 0.3, -0.1);
  g.add(tower, tower2);
  g.add(box(0.27, 0.03, 0.03, aluM, 0, 0.44, -0.1));
  const brain = box(0.12, 0.03, 0.1, dark, 0, 0.165, 0.02);
  g.add(brain);
  const screenM = new THREE.MeshStandardMaterial({ color: '#4fc3f7', emissive: '#4fc3f7', emissiveIntensity: 0.8 });
  g.add(box(0.07, 0.002, 0.05, screenM, 0, 0.181, 0.02));
  const intake = new THREE.Group();
  intake.position.set(0, 0.1, 0.24);
  g.add(intake);
  const rollers = [];
  for (const y of [0, 0.08]) {
    const r = cyl(0.025, 0.025, 0.3, mat('#4caf50', { roughness: 0.8 }), 12);
    r.rotation.z = Math.PI / 2;
    r.position.y = y;
    intake.add(r);
    rollers.push(r);
  }
  const pneu = cyl(0.015, 0.015, 0.18, mat('#e7e7e7', { roughness: 0.2, metalness: 0.4 }), 10);
  pneu.rotation.x = Math.PI / 2;
  pneu.position.set(0.1, 0.2, -0.02);
  g.add(pneu);
  const plateTex = canvasTex(256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#d7463d';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('16868C', w / 2, 48);
  });
  const plateM = box(0.3, 0.07, 0.008, redM);
  plateM.material = [redM, redM, redM, redM, mat('#ffffff', { map: plateTex }), redM];
  plateM.position.set(0, 0.06, 0.212);
  g.add(plateM);
  g.position.set(-1.55, 0, 1.05);
  g.rotation.y = 0.6;
  let heading = 0.6;
  project('vex', g, (t, dt, sel) => {
    const spd = sel ? 10 : 0;
    wheels.forEach((w) => { w.rotation.x += spd * dt; });
    rollers.forEach((r, i) => { r.rotation.x += (sel ? 14 : 2) * dt * (i ? -1 : 1); });
    heading += (sel ? 0.9 : 0) * dt;
    g.rotation.y = heading;
  });
}

// MagNet: coil with flowing field lines
{
  const g = new THREE.Group();
  const wood = mat('#8a5a3b', { roughness: 0.6 });
  const ped = cyl(0.14, 0.17, 0.9, mat('#3a3d46', { roughness: 0.6 }), 24);
  ped.position.y = 0.45;
  g.add(ped);
  const top = cyl(0.18, 0.18, 0.03, wood, 28);
  top.position.y = 0.915;
  g.add(top);
  const coilG = new THREE.Group();
  coilG.position.y = 1.16;
  g.add(coilG);
  const copper = mat('#c8733f', { roughness: 0.3, metalness: 0.85 });
  for (let i = 0; i < 7; i++) {
    const t = mesh(new THREE.TorusGeometry(0.075, 0.012, 10, 36), copper);
    t.rotation.x = Math.PI / 2;
    t.position.y = -0.04 + i * 0.013;
    coilG.add(t);
  }
  const core = cyl(0.03, 0.03, 0.14, mat('#6c7380', { metalness: 0.6, roughness: 0.4 }), 16);
  coilG.add(core);
  const post = cyl(0.01, 0.01, 0.2, wood, 8);
  post.position.y = 1.03;
  g.add(post);
  // dipole field lines r = L sin^2(theta)
  const lines = [];
  const linePts = [];
  for (const L of [0.22, 0.34, 0.48]) for (let k = 0; k < 6; k++) {
    const phi = (k / 6) * Math.PI * 2;
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const th = 0.12 + (i / 80) * (Math.PI - 0.24);
      const r = L * Math.sin(th) ** 2;
      pts.push(new THREE.Vector3(r * Math.sin(th) * Math.cos(phi), r * Math.cos(th), r * Math.sin(th) * Math.sin(phi)));
    }
    lines.push(pts);
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const ln = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#57d6ff', transparent: true, opacity: 0.18, depthWrite: false }));
    coilG.add(ln);
    linePts.push(ln);
  }
  const perLine = 6;
  const n = lines.length * perLine;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(n * 3);
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({ color: '#8fe6ff', size: 0.028, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  const particles = new THREE.Points(pGeo, pMat);
  coilG.add(particles);
  g.position.set(-2.25, 0, -0.95);
  project('pinn', g, (t, dt, sel) => {
    let idx = 0;
    const speed = sel ? 0.35 : 0.12;
    lines.forEach((pts, li) => {
      for (let j = 0; j < perLine; j++) {
        const u = ((t * speed + j / perLine + li * 0.13) % 1) * (pts.length - 1);
        const a = pts[Math.floor(u)];
        const b = pts[Math.min(pts.length - 1, Math.floor(u) + 1)];
        const f = u % 1;
        pPos[idx++] = a.x + (b.x - a.x) * f;
        pPos[idx++] = a.y + (b.y - a.y) * f;
        pPos[idx++] = a.z + (b.z - a.z) * f;
      }
    });
    pGeo.attributes.position.needsUpdate = true;
    linePts.forEach((l) => { l.material.opacity = sel ? 0.45 : 0.18; });
    coilG.rotation.y = t * 0.2;
  });
}

// ---------- background ----------
const bgDay = new THREE.Color('#f3e7d9');
const bgNight = new THREE.Color('#141726');
const bgBlue = new THREE.Color('#1c4f8c');
scene.background = bgDay.clone();

// ---------- blueprint mode ----------
let blueprint = false;
const outlineMat = new THREE.ShaderMaterial({
  uniforms: { color: { value: new THREE.Color('#ffffff') } },
  vertexShader: 'void main(){ vec3 p = position + normal * 0.006; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }',
  fragmentShader: 'uniform vec3 color; void main(){ gl_FragColor = vec4(color,1.0); }',
  side: THREE.BackSide,
});
const fillMat = new THREE.MeshBasicMaterial({ color: '#1f5592', polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const edgeMat = new THREE.LineBasicMaterial({ color: '#e9f3ff', transparent: true, opacity: 0.9 });
let bpBuilt = false;
const bpMeshes = [];
function buildBlueprint() {
  room.traverse((o) => {
    if (!o.isMesh || o.userData.bpExtra) return;
    bpMeshes.push(o);
  });
  for (const o of bpMeshes) {
    o.userData.origMat = o.material;
    o.userData.wasCast = o.castShadow;
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 30), edgeMat);
    edges.userData.bpExtra = true;
    edges.visible = false;
    edges.userData.project = o.userData.project;
    o.add(edges);
    o.userData.bpEdges = edges;
    if (o.geometry.type !== 'PlaneGeometry' && o.geometry.type !== 'CircleGeometry' && o.geometry.type !== 'RingGeometry') {
      const hull = new THREE.Mesh(o.geometry, outlineMat);
      hull.userData.bpExtra = true;
      hull.userData.project = o.userData.project;
      hull.visible = false;
      o.add(hull);
      o.userData.bpHull = hull;
    }
  }
  bpBuilt = true;
}
function setBlueprint(on) {
  blueprint = on;
  if (on && !bpBuilt) buildBlueprint();
  for (const o of bpMeshes) {
    o.material = on ? fillMat : o.userData.origMat;
    o.userData.bpEdges.visible = on;
    if (o.userData.bpHull) o.userData.bpHull.visible = on;
    o.castShadow = !on && o.userData.wasCast;
  }
  motes.visible = !on;
  sky.visible = !on;
  document.body.classList.toggle('blueprint', on);
  grid.visible = on;
}
const grid = new THREE.GridHelper(12, 48, '#6fa0d8', '#3b6fae');
grid.position.y = -0.17;
grid.visible = false;
scene.add(grid);

// ---------- night mode (click the lamp) ----------
let night = false;
let nightT = 0;
function setNight(on) {
  night = on;
  skyTex.userData.redraw(on ? nightSky : daySky);
  document.body.classList.toggle('night', on);
}

// ---------- picking ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(-10, -10);
let hovered = null;
let selected = null;
const pickables = () => {
  const list = [];
  interactive.forEach((p) => p.group.traverse((o) => { if (o.isMesh) list.push(o); }));
  lamp.traverse((o) => { if (o.isMesh) { o.userData.lamp = true; list.push(o); } });
  return list;
};
let pickList = null;
function pick(e) {
  const r = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
  pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  pickList = pickList || pickables();
  const hit = raycaster.intersectObjects(pickList, false)[0];
  if (!hit) return null;
  if (hit.object.userData.lamp) return 'lamp';
  return hit.object.userData.project || null;
}
const highlight = new Map();
function setHover(id) {
  if (hovered === id) return;
  hovered = id;
  canvas.style.cursor = id ? 'pointer' : 'grab';
}
let downAt = null;
canvas.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
canvas.addEventListener('pointermove', (e) => {
  const id = pick(e);
  setHover(id);
  if (id && e.pointerType === 'mouse') {
    tooltip.textContent = id === 'lamp' ? (night ? 'Turn the lights on' : 'Turn the lights off') : `${PROJECTS[id].title} · ${PROJECTS[id].org}`;
    tooltip.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 14}px)`;
    tooltip.classList.add('show');
  } else tooltip.classList.remove('show');
});
canvas.addEventListener('pointerleave', () => { tooltip.classList.remove('show'); setHover(null); pointer.set(-10, -10); });
canvas.addEventListener('pointerup', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
  const id = pick(e);
  if (id === 'lamp') setNight(!night);
  else if (id) focus(id);
  else if (selected) unfocus();
});

// ---------- camera moves ----------
let fly = null;
function flyTo(pos, target, dur = 1.4) {
  fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos.clone(), t1: target.clone(), k: 0, dur };
}
const viewOffset = { cur: 0, goal: 0 };
function focus(id) {
  const item = interactive.find((p) => p.id === id);
  if (!item) return;
  selected = id;
  const bb = new THREE.Box3().setFromObject(item.group);
  const center = bb.getCenter(new THREE.Vector3());
  if (id === 'me') head.getWorldPosition(center).add(new THREE.Vector3(0, -0.05, 0));
  const size = bb.getSize(new THREE.Vector3()).length();
  const dir = new THREE.Vector3().subVectors(HOME.pos, HOME.target).normalize();
  if (center.z < -1.6) dir.set(0.35, 0.25, 1).normalize(); // things on the back wall
  if (id === 'pinn') dir.set(0.9, 0.35, 1).normalize();
  if (id === 'vex') dir.set(0.4, 0.55, 1).normalize();
  if (id === 'me') dir.set(0.3, 0.45, 1).normalize();
  const dist = Math.max(1.0, size * (id === 'me' ? 1.4 : 2.2)) * (isMobile ? 1.5 : 1);
  flyTo(center.clone().addScaledVector(dir, dist), center);
  openPanel(id);
  viewOffset.goal = 1;
  hotspotLayer.classList.add('hidden');
}
function unfocus() {
  selected = null;
  flyTo(HOME.pos, HOME.target);
  closePanel();
  viewOffset.goal = 0;
  hotspotLayer.classList.remove('hidden');
}

// ---------- panel ----------
function openPanel(id) {
  const p = PROJECTS[id];
  const i = TOUR.indexOf(id);
  panel.innerHTML = `
    <button class="panel-close" aria-label="Close">×</button>
    <div class="panel-org">${p.org}</div>
    <h2>${p.title}</h2>
    <div class="panel-meta">${p.meta}</div>
    <p>${p.blurb}</p>
    <ul>${p.points.map((x) => `<li>${x}</li>`).join('')}</ul>
    <div class="panel-links">
      <a class="btn primary" href="${p.anchor}" data-close>Full write-up ↓</a>
      ${p.link ? `<a class="btn" href="${p.link.href}" target="_blank" rel="noopener">${p.link.label}</a>` : ''}
    </div>
    <div class="panel-nav" ${i < 0 ? 'hidden' : ''}>
      <button data-go="${TOUR[(i - 1 + TOUR.length) % TOUR.length]}">← Prev</button>
      <span>${i + 1} / ${TOUR.length}</span>
      <button data-go="${TOUR[(i + 1) % TOUR.length]}">Next →</button>
    </div>`;
  panel.classList.add('open');
  document.body.classList.add('panel-open');
  panel.querySelector('.panel-close').onclick = unfocus;
  panel.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => focus(b.dataset.go); });
  panel.querySelector('[data-close]').addEventListener('click', () => setTimeout(unfocus, 300));
}
function closePanel() {
  panel.classList.remove('open');
  document.body.classList.remove('panel-open');
}
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && selected) unfocus();
  if (selected && e.key === 'ArrowRight') focus(TOUR[(TOUR.indexOf(selected) + 1) % TOUR.length]);
  if (selected && e.key === 'ArrowLeft') focus(TOUR[(TOUR.indexOf(selected) - 1 + TOUR.length) % TOUR.length]);
});

// ---------- hotspots (always-visible markers, good for touch) ----------
const hotspots = interactive.map((p) => {
  const b = document.createElement('button');
  b.className = 'hotspot';
  b.setAttribute('aria-label', PROJECTS[p.id].title);
  b.innerHTML = `<span class="dot"></span><span class="hs-label">${PROJECTS[p.id].title}</span>`;
  b.onclick = () => focus(p.id);
  hotspotLayer.appendChild(b);
  const bb = new THREE.Box3().setFromObject(p.group);
  const anchor = bb.getCenter(new THREE.Vector3());
  anchor.y = bb.max.y + 0.06;
  return { el: b, anchor };
});

// ---------- UI buttons ----------
document.getElementById('btn-tour').onclick = () => focus(TOUR[0]);
document.getElementById('btn-blueprint').onclick = (e) => {
  setBlueprint(!blueprint);
  e.currentTarget.setAttribute('aria-pressed', blueprint);
};
document.getElementById('btn-lights').onclick = (e) => {
  setNight(!night);
  e.currentTarget.setAttribute('aria-pressed', night);
};

// ---------- resize ----------
function resize() {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  frameHome(w / h);
  controls.maxDistance = HOME.pos.distanceTo(HOME.target) * 1.6;
}
addEventListener('resize', resize);
resize();

// ---------- loop ----------
const clock = new THREE.Clock();
const lookTarget = new THREE.Vector3();
const headQ = new THREE.Quaternion();
const tmpV = new THREE.Vector3();
let blinkAt = 2;
let introDone = false;
flyTo(HOME.pos, HOME.target, 2.4);
let visible = true;
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(stage);

function tick() {
  requestAnimationFrame(tick);
  if (!visible) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (fly) {
    fly.k = Math.min(1, fly.k + dt / fly.dur);
    const e = ease(fly.k);
    camera.position.lerpVectors(fly.p0, fly.p1, e);
    controls.target.lerpVectors(fly.t0, fly.t1, e);
    if (fly.k >= 1) { fly = null; introDone = true; }
  }
  controls.enabled = !fly;
  controls.update();

  // shift the picture left (desktop) or up (phone) while the panel is open
  viewOffset.cur += (viewOffset.goal - viewOffset.cur) * Math.min(1, dt * 4);
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  const vc = viewOffset.cur;
  if (isMobile) camera.setViewOffset(w, h, 0, -h * 0.13 * (1 - vc) + h * 0.2 * vc, w, h);
  else camera.setViewOffset(w, h, -Math.min(250, w * 0.15) * (1 - vc) + Math.min(220, w * 0.17) * vc, -h * 0.02, w, h);

  interactive.forEach((p) => p.update(t, dt, p.id === selected));

  // hover glow
  interactive.forEach((p) => {
    const want = p.id === hovered || p.id === selected ? 1 : 0;
    const cur = highlight.get(p.id) || 0;
    const next = cur + (want - cur) * Math.min(1, dt * 8);
    highlight.set(p.id, next);
    p.group.scale.setScalar((p.baseScale ??= p.group.scale.x) * (1 + next * 0.04));
  });

  // typing arms
  arms.forEach(({ s, upper, fore, elbow, shoulder, cuff, hand }, i) => {
    const tap = Math.max(0, Math.sin(t * 9 + i * 1.7)) * 0.018;
    const sh = new THREE.Vector3(0.2 * s, 1.02, 0.02);
    const el = new THREE.Vector3(0.25 * s, 0.84, 0.22);
    const hd = new THREE.Vector3((0.11 + Math.sin(t * 1.3 + i) * 0.015) * s, 0.81 + tap, 0.52);
    const wrist = hd.clone().lerp(el, 0.18);
    placeLimb(upper, sh, el);
    placeLimb(fore, el, wrist);
    placeLimb(cuff, wrist, hd.clone().lerp(el, 0.1));
    shoulder.position.copy(sh);
    elbow.position.copy(el);
    hand.position.copy(hd);
    hand.lookAt(el);
  });
  torso.rotation.x = 0.06 + Math.sin(t * 1.1) * 0.012;

  // head looks at whatever you picked, or follows your cursor
  if (selected === 'me') {
    lookTarget.copy(camera.position);
  } else if (selected) {
    const item = interactive.find((p) => p.id === selected);
    new THREE.Box3().setFromObject(item.group).getCenter(lookTarget);
  } else if (pointer.x > -5) {
    tmpV.set(pointer.x, pointer.y, 0.5).unproject(camera);
    lookTarget.copy(camera.position).add(tmpV.sub(camera.position).normalize().multiplyScalar(4));
  } else {
    lookTarget.set(0, 0.95, 0.4); // the laptop
  }
  const headWorld = head.getWorldPosition(new THREE.Vector3());
  const local = lookTarget.clone().sub(headWorld);
  const yaw = THREE.MathUtils.clamp(Math.atan2(local.x, local.z), -1.1, 1.1);
  const pitch = THREE.MathUtils.clamp(-Math.atan2(local.y, Math.hypot(local.x, local.z)), -0.5, 0.45);
  headQ.setFromEuler(new THREE.Euler(pitch, yaw, -yaw * 0.08, 'YXZ'));
  head.quaternion.slerp(headQ, Math.min(1, dt * 5));

  // blink
  if (t > blinkAt) {
    const k = (t - blinkAt) / 0.14;
    const sy = k < 1 ? Math.abs(1 - 2 * k) * 0.9 + 0.1 : 1;
    eyes.forEach((e) => { e.scale.y = sy; });
    if (k >= 1) blinkAt = t + 2 + Math.random() * 3;
  }

  // dust drifts in the sunbeam
  const mp = motes.geometry.attributes.position;
  for (let i = 0; i < mp.count; i++) {
    let y = mp.getY(i) + dt * 0.02 * (1 + (i % 3));
    if (y > 2.4) y = 0.4;
    mp.setY(i, y);
    mp.setX(i, mp.getX(i) + Math.sin(t * 0.5 + i) * dt * 0.01);
  }
  mp.needsUpdate = true;

  // day/night blend
  nightT += ((night ? 1 : 0) - nightT) * Math.min(1, dt * 2.5);
  sun.intensity = blueprint ? 0 : 3.2 * (1 - nightT) + 0.15;
  sun.color.set('#ffcf9e').lerp(new THREE.Color('#8ea6ff'), nightT);
  hemi.intensity = 1.05 - nightT * 0.75;
  amb.intensity = 0.35 - nightT * 0.25;
  fill.intensity = 0.7 - nightT * 0.45;
  lampLight.intensity = 1.4 + nightT * 3.5;
  lidMats[5].emissiveIntensity = 0.9 + nightT * 0.6;
  motes.material.opacity = 0.7 * (1 - nightT);
  if (blueprint) scene.background.lerp(bgBlue, Math.min(1, dt * 6));
  else scene.background.copy(bgDay).lerp(bgNight, nightT);
  renderer.toneMappingExposure = 1.05 - nightT * 0.15;

  renderer.render(scene, camera);

  // hotspots
  const show = introDone && !selected;
  hotspots.forEach(({ el, anchor }) => {
    tmpV.copy(anchor).project(camera);
    const x = (tmpV.x * 0.5 + 0.5) * w;
    const y = (-tmpV.y * 0.5 + 0.5) * h;
    el.style.transform = `translate(${x}px, ${y}px)`;
    el.style.opacity = show && tmpV.z < 1 ? '' : '0';
  });
}
tick();
document.body.classList.add('ready');
