// 가물치: 안개 늪 버들 웅덩이(Lv26~)의 통통하고 거무튀튀한 물고기. 얼룩 무늬 몸, 등지느러미가 길게, 넓적한 입
// 진흙 위를 꼬리로 퍼덕퍼덕 밀며 다닌다. 특기: 진흙 속으로 쏙 잠겼다가 퐁 · 공격: 웅크렸다 튀어 올라 덮침 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, bounce, lerp } from './forestkit.js';

export const GAMUL_MOTIONS = {
  walk: { label: '걷기 (퍼덕퍼덕)', loop: true },
  dive: { label: '진흙 속에 쏙', dur: 2.8 },
  attack: { label: '공격 (튀어 올라 덮침)', dur: 1.4 },
  skill: { label: '스킬 (물에서 덮치기)', dur: 3.0 }, // 닿는 순간 1.4초 (monskill.js SKILL_HIT)
};

const TOP = 0.08;
const BODY = { c: [0, 0.034, 0.004], r: [0.028, 0.032, 0.05] };

export function createGamul({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '가물치', motions: GAMUL_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const SKIN = mat('#4a5a3a', 0.45);
  const SPOT = mat('#2c3424', 0.5);
  const BELLY = mat('#d8d2b0', 0.7);
  const FIN = mat('#3a4630', 0.5);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  add(sph(1, 24, 16).scale(...BODY.r).translate(...BODY.c), SKIN, core, '몸');
  add(sph(1, 18, 12).scale(0.022, 0.016, 0.04).translate(0, 0.018, 0.008), BELLY, core, '배');
  for (const [x, y, z, r] of [[0.02, 0.044, -0.01, 0.009], [-0.021, 0.04, 0.004, 0.008], [0.018, 0.03, -0.03, 0.007], [-0.016, 0.046, -0.028, 0.007], [0.012, 0.055, 0.016, 0.006]]) { // 얼룩
    const o = add(sph(r, 10, 8).scale(1, 1, 1.4), SPOT, core, '얼룩');
    o.position.set(x, y, z);
  }
  C.makeFace({ parent: core, ...BODY }, { eye: 0.017, gap: 0.014, y: 0.046, mouth: 'wide', mouthY: 0.026, mouthW: 0.034, mouthH: 0.03, blush: [0.019, 0.034, 0.01] });
  // 등지느러미: 등을 따라 길게 (퍼덕일 때 물결)
  const dorsal = add(new THREE.BoxGeometry(0.003, 0.014, 0.07).translate(0, 0.007, 0), FIN, core, '등지느러미', 0.001);
  dorsal.position.set(0, 0.062, -0.01);
  const fins = [-1, 1].map((s) => { // 가슴지느러미 (발처럼 짚음)
    const f = add(sph(1, 10, 8).scale(0.004, 0.01, 0.013), FIN, core, '가슴지느러미', 0.001);
    f.position.set(s * 0.028, 0.012, 0.02);
    f.rotation.z = s * 0.6;
    return f;
  });
  const tail = new THREE.Group(); // 꼬리 (좌우로 퍼덕)
  tail.position.set(0, 0.034, -0.05);
  core.add(tail);
  add(sph(1, 12, 10).scale(0.016, 0.018, 0.022).translate(0, 0, -0.01), SKIN, tail, '꼬리자루');
  add(new THREE.ConeGeometry(0.022, 0.026, 4).rotateX(-PI / 2).scale(0.15, 1, 1).translate(0, 0, -0.038), FIN, tail, '꼬리지느러미', 0.001);

  hooks.lie = 0.03;
  hooks.topY = TOP;
  hooks.sweatAt = [0.03, 0.06, 0.03];
  hooks.breath = 2.8;
  const mud = mat('#5a4a32', 0.9);
  const dropGeo = sph(0.005, 8, 6);
  hooks.hitFx = () => C.chips(dropGeo, [mud], core, 0.03, 5);
  hooks.dieFx = () => C.chips(dropGeo, [mud, SKIN], core, 0.03, 7);

  hooks.pose = (P, { state, u, t, once }) => {
    P.tail = Math.sin(t * 3) * 0.25; P.sink = 0; // 꼬리 퍼덕 · 진흙에 잠긴 정도
    if (state === 'idle') { P.dorsal = Math.sin(t * 4); return false; }
    if (state === 'walk') {
      const f = (u * 2.4) % 1;
      P.tail = Math.sin(u * 2.4 * PI * 2) * 0.7;
      P.ry = Math.sin(u * 2.4 * PI * 2) * 0.12;
      P.y = Math.abs(Math.sin(f * PI)) * 0.01;
      P.dorsal = Math.sin(u * 14);
      return true;
    }
    if (state === 'dive') {
      // 꼬리를 쳐 쏙 잠김 → 진흙 속에서 머물다 → 퐁 튀어나옴
      P.sink = smooth(seg(u, 0.1, 0.6)) * (1 - smooth(seg(u, 1.8, 2.1)));
      P.tail = Math.sin(u * 30) * 0.8 * (1 - P.sink);
      if (u > 1.8) { const j = seg(u, 1.8, 2.3); P.y = Math.sin(j * PI) * 0.04; P.rx = -0.4 * Math.sin(j * PI); }
      if (once('in', 0.5) || once('out', 1.85)) C.chips(dropGeo, [mud], core, 0.01, 7, 0.35);
      if (u > 2.3) { P.eyes = 'happy'; P.mouth = 'cat'; }
      return true;
    }
    if (state === 'attack') {
      const crouch = smooth(seg(u, 0, 0.27));
      const jump = seg(u, 0.27, 0.47);
      const back = smooth(seg(u, 0.75, 1.15));
      P.eyes = 'angry';
      P.mouth = 'o';
      P.sy *= 1 - 0.15 * crouch * (1 - jump);
      P.tail = -0.8 * crouch * (1 - jump) + Math.sin(u * 40) * 0.5 * jump;
      if (u >= 0.27) {
        P.z = lerp(0.08 * smooth(jump), 0, back);
        P.y = Math.sin(jump * PI) * 0.05 + Math.sin(back * PI) * 0.015;
        P.rx = -0.35 * Math.sin(jump * PI);
      }
      if (u >= 0.47 && u < 0.75) { const w = wobble(u - 0.47, 8, 26); P.sy = 1 - 0.22 * w; P.sxz = 1 + 0.14 * w; P.mouth = 'grit'; }
      if (once('splat', 0.47)) C.chips(dropGeo, [mud], core, 0.01, 8, 0.4);
      return true;
    }
    if (state === 'skill') {
      // 물에서 덮치기: 몸을 비틀며 머리부터 쑥 잠수 → 물속에 숨어 잠깐 (물방울 보글) → 닿는 순간(1.4초) 아래에서 펄쩍 튀어 올라 입을 쩍 → 떨어져 제자리
      const HIT = 1.4;
      const down = smooth(seg(u, 0.2, 0.6)); // 잠기기
      const up = smooth(seg(u, 1.18, 1.32)); // 솟아오르기
      P.sink = down * (1 - up);
      const twist = smooth(seg(u, 0, 0.2)) * (1 - down); // 잠기기 전 몸 비틀기
      P.ry = Math.sin(u * 24) * 0.3 * (twist + 0.6 * P.sink);
      P.rx = 0.45 * down * (1 - up); // 머리부터 아래로
      P.tail = Math.sin(u * 30) * 0.8 * (1 - 0.5 * P.sink);
      P.eyes = 'angry';
      P.mouth = 'grit'; // 잠기기 전 이를 앙
      const j = seg(u, 1.22, 1.85); // 튀어 오른 몸이 떠 있는 동안 (꼭대기 1.53초)
      if (u >= 1.22) {
        P.y = Math.sin(j * PI) * 0.07;
        P.rx = -0.6 * Math.sin(j * PI) * (1 - smooth(seg(u, 1.6, 1.85))); // 머리를 쳐들고 위로
        P.tail = Math.sin(u * 40) * 0.7 * (1 - smooth(seg(u, 1.85, 2.3)));
        P.dorsal = 1;
      }
      if (u >= 1.18 && u < 1.85) P.mouth = 'o'; // 튀어 오르며 입을 쩍
      if (u >= 1.85) {
        const w = bounce(u - 1.85, 6, 22); // 떨어져 앞뒤로 살짝 끄덕 (몸 크기는 그대로)
        P.rx = 0.18 * w;
        P.y = Math.abs(w) * 0.004;
        P.mouth = 'grit';
      }
      if (once('in', 0.45)) C.chips(dropGeo, [mud], core, 0.01, 8, 0.35); // 잠길 때 물보라
      if (once('bub', 0.9)) C.puffs(C.body, 0.0, 3, { size: 0.5, spread: 0.012, rise: 0.015 }); // 물속에서 보글
      if (once('out', 1.22)) { C.chips(dropGeo, [mud], C.body, 0.01, 10, 0.45); C.puffs(C.body, 0.0, 5, { size: 0.8, spread: 0.02, rise: 0.03 }); } // 솟구치는 물보라
      if (once('land', 1.85)) C.chips(dropGeo, [mud], core, 0.01, 6, 0.3);
      return true;
    }
    return false;
  };

  hooks.apply = (P) => {
    tail.rotation.y = P.tail;
    tail.rotation.z = 0.8 * P.limp;
    dorsal.scale.y = 1 + 0.15 * (P.dorsal ?? 0) + 0.3 * P.perk;
    for (const f of fins) f.rotation.x = 0.3 * Math.sin(P.tail * 3);
    core.position.y = -0.07 * P.sink;
    core.visible = P.sink < 0.98;
  };

  return C.api;
}
