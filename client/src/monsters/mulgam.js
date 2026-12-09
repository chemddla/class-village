// 물감통 대장: 깊은 숲 이끼 골짜기 끝 웅덩이에 사는 필드보스 (Lv30, 물). 끄레용의 친구인 커다란 하늘색 물감통
// 통 위로 알록달록 물감이 흘러넘치고, 오른손에 커다란 붓을 든다. 뚜껑은 모자처럼 비스듬히 얹혀 있다
// 동작: 잠(뚜껑을 눌러쓰고 꾸벅) · 깨어남 · 붓 휘두르기 · 물감 뿌리기(앞쪽 부채꼴) · 물감 던지기(웅덩이) · 와르르 쏟기(졸개) · 화남
// 싸움(언제 무엇을 하는지·바닥 예고·맞았는지)은 forestboss.js. 여기는 몸과 동작 자세만. 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';
import { canvasTexture } from '../villager/textures.js';

// hit: 공격이 닿는 때 (초) — forestboss.js 가 같은 값을 쓴다
export const MULGAM_MOTIONS = {
  sleep: { label: '잠 (꾸벅꾸벅)', loop: true },
  wake: { label: '깨어남', dur: 2.2 },
  walk: { label: '걷기 (뒤뚱)', loop: true },
  swing: { label: '붓 휘두르기', dur: 1.3, hit: 0.55 },
  spray: { label: '물감 뿌리기', dur: 1.8, hit: 1.1 },
  splat: { label: '물감 던지기', dur: 1.6, hit: 0.6 },
  spill: { label: '와르르 쏟기', dur: 2.8, hit: 1.3 },
  phase: { label: '부글부글 화남', dur: 1.8 },
};
export const PAINTS = ['#ff5a5f', '#ffd23f', '#3dbb6a', '#4f8de8', '#b06ee0', '#ff8fc0'];

const TOP = 0.15;
const TUB_R = 0.062, TUB_Y0 = 0.014, TUB_H = 0.096; // 통 반지름 · 바닥 높이 · 높이

// 통 속 물감 (위에서 본 소용돌이)
const swirlTex = () => canvasTexture('mulgamSwirl', 256, 256, (c, w, h) => {
  c.fillStyle = '#4f8de8'; c.fillRect(0, 0, w, h);
  PAINTS.forEach((col, i) => {
    c.strokeStyle = col; c.lineWidth = 26; c.lineCap = 'round';
    c.beginPath();
    for (let k = 0; k <= 40; k++) {
      const a = (i / PAINTS.length) * PI * 2 + k * 0.12, r = 12 + k * 2.6;
      c.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r);
    }
    c.stroke();
  });
});
// 통 둘레 딱지 (하얀 띠에 무지개 붓자국)
const labelTex = () => canvasTexture('mulgamLabel', 512, 96, (c, w, h) => {
  c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h);
  PAINTS.forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.ellipse(30 + i * 90, h / 2, 26, 18, 0.3, 0, PI * 2); c.fill(); });
});

export function createMulgam({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '물감통 대장', motions: MULGAM_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const TUB = mat('#7cc3f0', 0.45);
  const RIM = mat('#f4fbff', 0.4);
  const WOOD = mat('#c8925a', 0.8);
  const SILVER = new THREE.MeshStandardMaterial({ color: '#d5dbe3', roughness: 0.3, metalness: 0.4 });
  const SKIN = mat('#7cc3f0', 0.5);
  const paintMats = PAINTS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.25 }));
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 통: 아래가 조금 좁은 원통 · 하얀 테 · 무지개 딱지 띠 · 통 속 물감
  const tub = new THREE.Group();
  core.add(tub);
  add(new THREE.CylinderGeometry(TUB_R, TUB_R * 0.9, TUB_H, 32).translate(0, TUB_Y0 + TUB_H / 2, 0), TUB, tub, '통');
  add(new THREE.TorusGeometry(TUB_R, 0.006, 10, 36).rotateX(PI / 2).translate(0, TUB_Y0 + TUB_H, 0), RIM, tub, '테');
  add(new THREE.TorusGeometry(TUB_R * 0.92, 0.004, 8, 36).rotateX(PI / 2).translate(0, TUB_Y0 + 0.004, 0), RIM, tub, '밑테');
  const band = add(new THREE.CylinderGeometry(TUB_R * 1.004, TUB_R * 0.99, 0.016, 32, 1, true).translate(0, TUB_Y0 + 0.014, 0),
    new THREE.MeshStandardMaterial({ map: labelTex(), roughness: 0.5 }), tub, '딱지');
  band.rotation.y = PI; // 무늬가 등 쪽에서 이어지게
  const pool = add(new THREE.CircleGeometry(TUB_R * 0.97, 32).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: swirlTex(), roughness: 0.2 }), tub, '물감');
  pool.position.y = TUB_Y0 + TUB_H - 0.006;
  // 테 너머로 흘러내린 물감 방울 (색마다 하나씩, 앞쪽은 얼굴을 가리지 않게 비움)
  const drips = PAINTS.map((_, i) => {
    const a = PI * 0.35 + (i / PAINTS.length) * PI * 1.3;
    const g = new THREE.Group();
    g.position.set(Math.sin(a) * (TUB_R + 0.002), TUB_Y0 + TUB_H, Math.cos(a) * (TUB_R + 0.002));
    g.rotation.y = a;
    tub.add(g);
    const len = 0.014 + (i % 3) * 0.008;
    add(new THREE.CapsuleGeometry(0.0055, len, 4, 8).translate(0, -len / 2, 0.001), paintMats[i], g, '물감 방울');
    add(sph(0.008, 10, 8).scale(1, 0.6, 1), paintMats[i], g, '물감 방울');
    return { g, len };
  });
  // 뚜껑: 모자처럼 비스듬히 (쏟을 때 뒤로 젖혀짐)
  const lid = new THREE.Group();
  lid.position.set(0, TUB_Y0 + TUB_H + 0.004, -0.02);
  tub.add(lid);
  add(new THREE.CylinderGeometry(TUB_R * 1.06, TUB_R * 1.06, 0.012, 32).translate(0, 0.006, 0.02), RIM, lid, '뚜껑');
  add(new THREE.CylinderGeometry(0.012, 0.014, 0.012, 16).translate(0, 0.018, 0.02), paintMats[0], lid, '꼭지');
  // 발 둘 (뒤뚱)
  const feet = [-1, 1].map((s) => {
    const f = add(sph(1, 14, 10).scale(0.02, 0.011, 0.025), SKIN, core, '발');
    f.position.set(s * 0.032, 0.009, 0.006);
    return f;
  });
  // 팔: 어깨에서 짧은 팔과 동그란 손. 오른손(+x)에 큰 붓
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * (TUB_R + 0.004), TUB_Y0 + 0.056, 0);
    tub.add(g);
    add(new THREE.CapsuleGeometry(0.0075, 0.02, 4, 10).rotateZ(PI / 2).translate(s * 0.014, 0, 0), SKIN, g, '팔');
    const hand = add(sph(0.011, 14, 10), SKIN, g, '손');
    hand.position.set(s * 0.03, 0, 0);
    return g;
  });
  const brush = new THREE.Group();
  brush.position.set(0.03, 0, 0);
  arms[1].add(brush);
  add(new THREE.CylinderGeometry(0.0045, 0.0055, 0.11, 10).translate(0, 0.02, 0), WOOD, brush, '붓대');
  add(new THREE.CylinderGeometry(0.0065, 0.0055, 0.016, 12).translate(0, 0.081, 0), SILVER, brush, '붓 쇠');
  const tipM = new THREE.MeshStandardMaterial({ color: PAINTS[0], roughness: 0.5 });
  add(new THREE.SphereGeometry(1, 14, 10).scale(0.009, 0.022, 0.009).translate(0, 0.104, 0), tipM, brush, '붓털');

  // 얼굴: 통 앞쪽 (둥근 통 겉면 = 세로로 아주 긴 타원)
  const FACE = { parent: tub, c: [0, 0.06, 0], r: [TUB_R + 0.0005, 0.4, TUB_R + 0.0005] };
  C.makeFace(FACE, { eye: 0.026, gap: 0.019, y: 0.074, mouthY: 0.046, mouthW: 0.026, mouth: 'wide', blush: [0.031, 0.058, 0.012], sclera: 0.9 });

  hooks.lie = 0.06;
  hooks.topY = TOP;
  hooks.sweatAt = [0.05, 0.12, 0.04];
  hooks.bangX = 0.05;
  hooks.angerX = -0.06;
  const blob = sph(0.006, 8, 6);
  hooks.hitFx = () => C.chips(blob, paintMats, tub, 0.1, 6);
  hooks.dieFx = () => C.chips(blob, paintMats, tub, 0.08, 12, 0.4);
  const bubble = sph(0.006, 10, 8);
  const ZZ = new THREE.TorusGeometry(0.006, 0.0018, 6, 12);
  const ZM = mat('#eef6ff', 0.6);
  // 물감 방울 몇 개를 붓 끝·통 앞에서 튀김 (조각은 바닥에 떨어져 통 튀고 사라짐)
  const splash = (obj, x, y, z, n, sp = 0.3) => {
    const c = C.at(obj, x, y, z), f = C.forward();
    for (let i = 0; i < n; i++) {
      const a = (Math.random() - 0.5) * 1.4;
      const v = new THREE.Vector3(f.x * Math.cos(a) - f.z * Math.sin(a), 0, f.z * Math.cos(a) + f.x * Math.sin(a)).multiplyScalar(sp * (0.6 + Math.random() * 0.6));
      v.y = 0.25 + Math.random() * 0.3;
      C.fall(blob, paintMats[(i + Math.floor(Math.random() * 6)) % 6], c, v, { life: 1.2 });
    }
  };
  let tipI = 0;

  hooks.pose = (P, { state, u, t, once }) => {
    P.arm = [0.25, 0.25]; P.armY = [0, 0]; P.bx = 0.15; P.bz = 0; P.lid = 0; P.foot = 0; P.slosh = 0;
    if (state === 'idle') {
      // 통이 살랑, 붓으로 바닥을 톡톡
      P.rz = Math.sin(t * 1.6) * 0.03;
      P.bx = 0.15 + Math.max(0, Math.sin(t * 2.2)) * 0.25;
      P.slosh = Math.sin(t * 2) * 0.1;
      return false;
    }
    if (state === 'sleep') {
      // 뚜껑을 눌러쓰고 꾸벅꾸벅 · z 가 뽀글
      const nod = Math.sin(t * 1.3);
      P.eyes = 'closed'; P.mouth = 'o'; P.blink = 0;
      P.rx = 0.08 + nod * 0.04;
      P.sy = 1 - 0.03 * (nod + 1);
      P.lid = -0.35;
      P.arm = [0.9, 0.9]; P.bx = 1.2;
      if (once(`z${Math.floor(t / 2.2)}`, 0)) C.drift(ZZ, ZM, C.at(tub, 0.03, 0.14, 0.02), { life: 2, size: 1.4, v: new THREE.Vector3(0.02, 0.05, 0) });
      return true;
    }
    if (state === 'wake') {
      // 화들짝 → 뚜껑이 튀어 올랐다 내려앉음 → 붓을 번쩍 들고 부르르
      const jolt = seg(u, 0.15, 0.4);
      P.y = Math.sin(jolt * PI) * 0.04;
      P.lid = 0.9 * Math.sin(seg(u, 0.15, 0.8) * PI);
      P.eyes = u < 0.15 ? 'closed' : u < 1.0 ? 'wide' : 'angry';
      P.mouth = u < 1.0 ? 'o' : 'grit';
      P.bx = lerp(1.2, -1.6, smooth(seg(u, 0.9, 1.3)));
      P.arm = [lerp(0.9, -1.2, smooth(seg(u, 0.9, 1.3))), lerp(0.9, -2.2, smooth(seg(u, 0.9, 1.3)))];
      if (u > 1.3) { const w = wobble(u - 1.3, 4, 28); P.rz = 0.06 * w; P.sxz = 1 + 0.05 * w; P.slosh = w; }
      if (once('pop', 1.3)) splash(tub, 0, 0.11, 0, 6, 0.15);
      return true;
    }
    if (state === 'walk') {
      // 뒤뚱뒤뚱: 발을 번갈아 내디디며 통이 좌우로 기우뚱
      const s = Math.sin(u * 7);
      P.rz = s * 0.09;
      P.y = Math.abs(s) * 0.006;
      P.foot = s;
      P.arm = [0.4 - s * 0.3, 0.3 + s * 0.2];
      P.bx = 0.3;
      P.slosh = s * 0.3;
      return true;
    }
    if (state === 'swing') {
      // 붓을 뒤로 크게 젖혔다가(0~0.4) 앞을 가로질러 쫙(0.45~0.6, 0.55초에 닿음) → 붓끝 물감이 튐
      const back = smooth(seg(u, 0, 0.4)), go = smooth(seg(u, 0.42, 0.62)), rest = smooth(seg(u, 0.9, 1.3));
      P.ry = (0.5 * back - 1.1 * go) * (1 - rest);
      P.arm[1] = lerp(lerp(0.25, -1.4, back), -0.3, go) * (1 - rest) + 0.25 * rest;
      P.armY[1] = (0.9 * back - 1.4 * go) * (1 - rest);
      P.bx = lerp(lerp(0.15, -1.2, back), 0.9, go) * (1 - rest) + 0.15 * rest;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('flick', 0.55)) { splash(brush, 0, 0.1, 0, 7, 0.4); tipM.color.set(PAINTS[(tipI = (tipI + 1) % 6)]); }
      return true;
    }
    if (state === 'spray') {
      // 통을 두 손으로 잡고 뒤로 젖혀 출렁출렁(0~1.0) → 앞으로 확 기울여 물감을 촤악(1.1초) → 일어섬
      const lean = smooth(seg(u, 0.1, 0.5)) * (1 - smooth(seg(u, 0.95, 1.1)));
      const pour = smooth(seg(u, 0.95, 1.15)) * (1 - smooth(seg(u, 1.4, 1.8)));
      P.rx = -0.25 * lean + 0.55 * pour;
      P.slosh = lean * Math.sin(u * 22);
      P.arm = [-0.6 * (lean + pour), -0.6 * (lean + pour)];
      P.armY = [0.8 * (lean + pour), -0.8 * (lean + pour)];
      P.bx = 0.8;
      P.eyes = u < 1.0 ? 'squint' : 'angry';
      P.mouth = u < 1.0 ? 'grit' : 'wide';
      P.lid = 0.6 * pour;
      if (once('pour', 1.1)) splash(tub, 0, 0.12, 0.05, 14, 0.55);
      return true;
    }
    if (state === 'splat') {
      // 붓을 통에 푹 담갔다가(0~0.4) 머리 위로 휙 던지듯 털기(0.6초) → 알록달록 덩어리가 날아감
      const dip = smooth(seg(u, 0, 0.3)) * (1 - smooth(seg(u, 0.35, 0.5)));
      const up = smooth(seg(u, 0.4, 0.6)) * (1 - smooth(seg(u, 1.0, 1.5)));
      P.arm[1] = lerp(0.25, -0.2, dip) - 2.6 * up;
      P.armY[1] = 1.2 * dip;
      P.bx = lerp(0.15, 2.2, dip) - 1.5 * up;
      P.rx = -0.12 * up;
      P.y = 0.01 * up;
      P.eyes = 'happy'; P.mouth = 'wide';
      if (once('throw', 0.6)) { splash(brush, 0, 0.1, 0, 5, 0.2); tipM.color.set(PAINTS[(tipI = (tipI + 1) % 6)]); }
      return true;
    }
    if (state === 'spill') {
      // 앞으로 벌러덩 기울어(0.3~0.9) 뚜껑이 열리고 부르르(0.9~1.9, 졸개가 와르르) → 끙차 일어섬
      const tip = smooth(seg(u, 0.3, 0.9)) * (1 - smooth(seg(u, 2.0, 2.6)));
      P.rx = 1.15 * tip;
      P.y = 0.05 * tip;
      P.lid = 1.6 * tip;
      if (u > 0.9 && u < 2.0) { P.rz = Math.sin(u * 30) * 0.05; P.slosh = Math.sin(u * 25); }
      P.arm = [-1.6 * tip, -1.6 * tip];
      P.eyes = u < 0.9 ? 'wide' : u < 2.0 ? 'squint' : 'open';
      P.mouth = u < 2.0 ? 'o' : 'smile';
      if (once('glug', 0.95) || once('glug2', 1.4)) splash(tub, 0, 0.12, 0.04, 10, 0.5);
      return true;
    }
    if (state === 'phase') {
      // 부글부글 끓어오르며 펄쩍펄쩍 · 거품이 뽀글
      const j = Math.abs(Math.sin(u * 9)) * (1 - seg(u, 1.4, 1.8));
      P.y = j * 0.02;
      P.sy = 1 + 0.06 * Math.sin(u * 18);
      P.slosh = Math.sin(u * 26);
      P.lid = 0.5 * j;
      P.anger = 1;
      P.red = 0.6;
      P.eyes = 'angry'; P.mouth = 'grit';
      P.arm = [-1.8 * j, -1.8 * j];
      P.bx = -1.2;
      if (once('b1', 0.3) || once('b2', 0.7) || once('b3', 1.1)) C.drift(bubble, paintMats[Math.floor(Math.random() * 6)], C.at(tub, (Math.random() - 0.5) * 0.06, 0.12, (Math.random() - 0.5) * 0.06), { life: 1, size: 1.5, v: new THREE.Vector3(0, 0.06, 0) });
      return true;
    }
    if (state === 'hit') { P.arm = [-0.8, -0.8]; P.bx = -0.6; P.slosh = Math.sin(u * 30) * (1 - u); }
    if (state === 'notice' || state === 'angry') { P.arm = [-1, -1.6]; P.bx = -1; }
    return false;
  };

  hooks.apply = (P) => {
    arms.forEach((g, i) => g.rotation.set(P.arm[i], P.armY[i], (i ? -1 : 1) * 0.4));
    brush.rotation.set(P.bx, 0, P.bz);
    lid.rotation.x = -P.lid;
    pool.position.y = TUB_Y0 + TUB_H - 0.006 + 0.003 * P.slosh;
    pool.rotation.z = 0.08 * P.slosh;
    drips.forEach(({ g }, i) => { g.scale.y = 1 + 0.25 * Math.sin(P.slosh * 2 + i); });
    feet.forEach((f, i) => { f.position.y = 0.009 + Math.max(0, (i ? 1 : -1) * P.foot) * 0.01; });
  };

  return C.api;
}
