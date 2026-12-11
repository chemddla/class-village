// 우렁이: 안개 늪 갈대 어귀(Lv21~)의 통통한 논우렁. 등에 빙글빙글 감긴 올리브빛 껍데기, 앞으로 나온 말랑한 몸과 눈 달린 더듬이 둘
// 걸을 때 몸을 늘였다 줄였다 꿈틀꿈틀. 특기: 껍데기에 쏙 숨었다가 빼꼼 · 공격: 껍데기를 앞으로 휘둘러 쿵 박기 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

export const UREONG_MOTIONS = {
  walk: { label: '걷기 (꿈틀꿈틀)', loop: true },
  hide: { label: '껍데기에 쏙', dur: 2.8 },
  attack: { label: '공격 (껍데기 쿵)', dur: 1.5 },
};

const TOP = 0.1;
const FOOT = { c: [0, 0.012, 0.012], r: [0.022, 0.012, 0.042] }; // 바닥에 붙은 말랑한 몸
const HEAD = { c: [0, 0.024, 0.042], r: [0.019, 0.017, 0.017] };

// 껍데기: 매끈한 원뿔 (아래가 둥글고 넓고 위로 뾰족) + 겉을 감아 오르는 가는 나선 줄무늬
function shellGeometry() {
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const k = i / 16;
    const r = k < 0.35 ? 0.034 * Math.sin((k / 0.35) * PI / 2 + 0.25) : 0.034 * Math.pow(1 - (k - 0.35) / 0.65, 1.25);
    pts.push(new THREE.Vector2(Math.max(0.0005, r), 0.074 * k));
  }
  const body = new THREE.LatheGeometry(pts, 24);
  const line = [];
  for (let i = 0; i <= 80; i++) { // 나선: 세 바퀴 반 감아 오름
    const k = 0.1 + 0.8 * (i / 80);
    const p = pts[Math.round(k * 16)];
    const a = k * PI * 7;
    line.push(new THREE.Vector3(Math.cos(a) * p.x * 1.02, p.y, Math.sin(a) * p.x * 1.02));
  }
  const band = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 120, 0.0018, 5);
  return [body, band];
}

export function createUreong({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '우렁이', motions: UREONG_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const SHELL = mat('#a99b5c', 0.5);
  const BAND = mat('#5e5530', 0.6);
  const SKIN = mat('#c8b69a', 0.85);
  const DARK = mat('#3a2a22', 0.5);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  const body = new THREE.Group(); // 말랑한 몸 (늘였다 줄였다 · 숨으면 껍데기 속으로)
  core.add(body);
  add(sph(1, 22, 14).scale(...FOOT.r).translate(...FOOT.c), SKIN, body, '몸');
  add(sph(1, 20, 14).scale(...HEAD.r).translate(...HEAD.c), SKIN, body, '머리');
  C.makeFace({ parent: body, ...HEAD }, { eye: 0.014, gap: 0.0075, y: 0.027, mouthY: 0.018, mouthW: 0.009, blush: [0.011, 0.02, 0.008] });
  const horns = [-1, 1].map((s) => { // 눈 달린 더듬이
    const g = new THREE.Group();
    g.position.set(s * 0.008, 0.036, 0.046);
    body.add(g);
    add(new THREE.CylinderGeometry(0.0022, 0.003, 0.024, 7).translate(0, 0.012, 0), SKIN, g, '더듬이', 0.0012);
    add(sph(0.0035, 10, 8).translate(0, 0.025, 0), DARK, g, '더듬이 끝', 0.001);
    g.rotation.set(0.35, 0, -s * 0.35);
    return g;
  });
  const shell = new THREE.Group(); // 껍데기 (몸 뒤쪽 위)
  shell.position.set(0, 0.012, -0.014);
  core.add(shell);
  const tip = new THREE.Group(); // 뒤로 비스듬히 누운 껍데기
  tip.rotation.x = -0.55;
  shell.add(tip);
  const [shellG, bandG] = shellGeometry();
  add(shellG, SHELL, tip, '껍데기', 0.0015);
  add(bandG, BAND, tip, '껍데기 줄', 0);

  hooks.lie = 0.035;
  hooks.topY = TOP;
  hooks.sweatAt = [0.03, 0.07, 0.02];
  hooks.breath = 2.4;
  const bit = new THREE.TetrahedronGeometry(0.005);
  hooks.hitFx = () => C.chips(bit, [SHELL], shell, 0.03, 4, 0.3);
  hooks.dieFx = () => C.chips(bit, [SHELL, BAND], shell, 0.03, 6, 0.3);

  hooks.pose = (P, { state, u, t, once }) => {
    P.out = 1; P.stretch = 0; P.horn = 0; P.swing = 0; // 몸이 나온 정도 · 늘인 정도 · 더듬이 까딱 · 껍데기 앞으로 휘두름
    if (state === 'idle') {
      P.horn = Math.sin(t * 2.4) * 0.5;
      const c = t % 6;
      if (c > 4 && c < 4.8) P.out = 1 - 0.4 * Math.sin(seg(c, 4, 4.8) * PI); // 가끔 움찔
      return false;
    }
    if (state === 'walk') {
      const f = (u * 0.9) % 1;
      P.stretch = Math.sin(f * PI * 2);
      P.z = 0.004 * Math.sin(f * PI * 2 - 0.6);
      P.horn = Math.sin(u * 4) * 0.4;
      return true;
    }
    if (state === 'hide') {
      // 쏙 숨음 → 껍데기만 바르르 → 빼꼼 눈 더듬이 먼저 → 쭉 나옴
      P.out = 1 - smooth(seg(u, 0.05, 0.3)) + smooth(seg(u, 1.6, 2.3));
      if (u > 0.4 && u < 1.4) P.rz = Math.sin(u * 50) * 0.04 * Math.sin(seg(u, 0.4, 1.4) * PI);
      if (u > 1.6 && u < 2.0) P.horn = Math.sin((u - 1.6) * 30) * 0.6;
      if (u > 2.3) P.eyes = 'happy';
      return true;
    }
    if (state === 'attack') {
      // 몸을 뒤로 젖혀 껍데기를 쳐들었다가(0.27) 앞으로 쿵(0.47초에 닿음) → 어질 → 제자리
      const lift = smooth(seg(u, 0, 0.27));
      const hit = seg(u, 0.27, 0.47);
      const back = smooth(seg(u, 0.8, 1.2));
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.swing = u < 0.27 ? -0.6 * lift : lerp(-0.6, 1.1, smooth(hit)) * (1 - back);
      P.z = lerp(0, 0.03, smooth(hit)) * (1 - back);
      if (once('thud', 0.47)) C.puffs(core, 0.0, 4, { size: 0.8, spread: 0.02, rise: 0.03 });
      if (u >= 0.47 && u < 0.8) { const w = wobble(u - 0.47, 7, 24); P.sy = 1 - 0.2 * w; P.sxz = 1 + 0.12 * w; }
      return true;
    }
    if (state === 'hit') P.out = 1 - 0.5 * Math.exp(-4 * u);
    return false;
  };

  hooks.apply = (P) => {
    const o = Math.max(0.02, P.out);
    body.scale.set(o, o, o * (1 + 0.15 * P.stretch));
    body.position.set(0, 0, -0.03 * (1 - o));
    for (const [i, h] of horns.entries()) h.rotation.set(0.35 + 0.3 * P.horn * (i ? 1 : -1), 0, (i ? 0.35 : -0.35) * (1 + 0.5 * P.perk));
    shell.rotation.x = P.swing;
    shell.position.z = -0.014 + 0.01 * P.swing;
    shell.rotation.z = 0.5 * P.limp;
  };

  return C.api;
}
