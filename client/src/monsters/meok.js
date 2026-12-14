// 먹물 벼루: 안개 늪 버들 웅덩이(Lv28~)의 네모난 검은 벼루(학용품). 앞쪽에 오목한 연지(먹물 고인 곳), 등에 먹 한 자루를 꽂고 다닌다
// 짧은 네 발로 뒤뚱뒤뚱. 특기: 먹을 앞뒤로 쓱쓱 갈아 먹물을 만듦 · 공격: 몸을 기울여 먹물을 찍 쏨 (0.47초에 닿음)
// 스킬 '먹물 웅덩이': 뒤로 기울여 먹물을 모았다가 앞쪽 세 방향으로 촥 뿌림 (1.0초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, bounce } from './forestkit.js';

export const MEOK_MOTIONS = {
  walk: { label: '걷기 (뒤뚱뒤뚱)', loop: true },
  grind: { label: '먹 갈기', dur: 2.6 },
  attack: { label: '공격 (먹물 찍)', dur: 1.4 },
  skill: { label: '스킬 (먹물 웅덩이)', dur: 2.3 }, // 닿는 순간 1.0초 (monskill.js SKILL_HIT)
};

const TOP = 0.11;
const W = 0.034, H = 0.026, D = 0.046; // 벼루 반너비 · 높이 · 반길이

export function createMeok({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '먹물 벼루', motions: MEOK_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const STONE = mat('#3c3c44', 0.75);
  const RIM = mat('#55555e', 0.7);
  const INK = mat('#14141a', 0.15);
  const STICK = mat('#22222a', 0.5);
  const GOLD = mat('#c9a24a', 0.4);
  const FOOT = mat('#2a2a30', 0.8);
  const PAPER = mat('#f1e9d2', 0.85);

  const slab = new THREE.Group();
  core.add(slab);
  add(new THREE.BoxGeometry(W * 2, H, D * 2).translate(0, 0.008 + H / 2, 0), STONE, slab, '벼루');
  add(new THREE.BoxGeometry(W * 2 - 0.008, 0.002, D * 2 - 0.008).translate(0, 0.008 + H + 0.001, 0), RIM, slab, '윗면', 0.001);
  const pool = add(new THREE.CylinderGeometry(0.018, 0.018, 0.002, 20).scale(1.3, 1, 0.8), INK, slab, '먹물', 0);
  pool.position.set(0, 0.008 + H + 0.0022, 0.022);
  // 얼굴 판: 네모 앞면에 붙이려고 앞면 바로 뒤의 아주 납작한 타원을 기준으로 (판이 거의 앞면과 나란히)
  add(new THREE.BoxGeometry(0.056, 0.022, 0.002).translate(0, 0.021, D + 0.001), PAPER, slab, '이름표', 0.001); // 검은 돌에 얼굴이 묻히지 않게 앞에 종이 이름표
  C.makeFace({ parent: slab, c: [0, 0.021, D - 0.001], r: [W, 0.014, 0.004] }, { eye: 0.016, gap: 0.012, y: 0.024, mouthY: 0.014, mouthW: 0.01, blush: [0.022, 0.017, 0.009] });
  // 먹: 등 뒤쪽에 비스듬히 꽂힌 검은 막대 (금빛 글씨 띠)
  const stick = new THREE.Group();
  stick.position.set(0, 0.008 + H, -0.018);
  slab.add(stick);
  add(new THREE.BoxGeometry(0.014, 0.06, 0.008).translate(0, 0.03, 0), STICK, stick, '먹');
  add(new THREE.BoxGeometry(0.0146, 0.012, 0.0086).translate(0, 0.04, 0), GOLD, stick, '먹 띠', 0.001);
  stick.rotation.x = -0.25;
  const feet = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
    const f = add(new THREE.CylinderGeometry(0.007, 0.008, 0.01, 10), FOOT, core, '발');
    f.userData.home = [sx * (W - 0.008), 0.005, sz * (D - 0.01)];
    return f;
  });

  hooks.lie = 0.035;
  hooks.topY = TOP;
  hooks.sweatAt = [0.035, 0.06, 0.03];
  hooks.breath = 2.0;
  const blob = new THREE.SphereGeometry(0.005, 8, 6);
  const chip = new THREE.BoxGeometry(0.006, 0.004, 0.006);
  hooks.hitFx = () => C.chips(blob, [INK], slab, 0.035, 5);
  hooks.dieFx = () => C.chips(chip, [STONE, INK], slab, 0.03, 8);
  // 스킬: 연지 앞에서 앞쪽 세 방향(왼앞·앞·오른앞)으로 검은 먹물 방울을 촥 뿌림
  const drop = new THREE.SphereGeometry(0.0065, 8, 6);
  const splash = () => {
    const f = C.forward();
    const from = C.at(slab, 0, 0.008 + H + 0.004, D);
    for (const a of [-0.6, 0, 0.6]) {
      const dx = f.x * Math.cos(a) + f.z * Math.sin(a), dz = -f.x * Math.sin(a) + f.z * Math.cos(a);
      for (let i = 0; i < 4; i++) {
        const sp = 0.22 + 0.1 * i + Math.random() * 0.05;
        const side = (Math.random() - 0.5) * 0.06;
        C.fall(i % 2 ? blob : drop, INK, from, new THREE.Vector3(dx * sp - dz * side, 0.3 + Math.random() * 0.15, dz * sp + dx * side), { life: 1.4, spin: 6 });
      }
    }
  };

  hooks.pose = (P, { state, u, t, once }) => {
    P.rub = 0; P.step = 0; P.lean = 0; // 먹 앞뒤 · 걸음 · 앞으로 기울임
    if (state === 'idle') { P.ink = 0.5 + 0.5 * Math.sin(t * 2); return false; }
    if (state === 'walk') {
      P.step = u * 3;
      P.rz = Math.sin(P.step * PI) * 0.07;
      P.y = Math.abs(Math.sin(P.step * PI)) * 0.004;
      return true;
    }
    if (state === 'grind') {
      // 먹을 쓱쓱 갈며 몸이 흔들 → 먹물이 차오름 → 뿌듯
      const g = seg(u, 0.2, 2.0);
      P.rub = Math.sin(g * PI * 10) * (g > 0 && g < 1 ? 1 : 0);
      P.rz = 0.04 * P.rub;
      P.ink = 0.4 + 0.6 * g;
      if (g > 0 && g < 1) P.eyes = 'squint';
      if (u > 2.0) { P.eyes = 'happy'; P.mouth = 'cat'; }
      return true;
    }
    if (state === 'attack') {
      const lean = smooth(seg(u, 0, 0.27));
      const shot = seg(u, 0.27, 0.47);
      const back = smooth(seg(u, 0.75, 1.1));
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.lean = (-0.25 * lean + 0.55 * smooth(shot)) * (1 - back);
      P.ink = 1 - 0.7 * smooth(shot) * (1 - back);
      if (once('shot', 0.47)) C.chips(blob, [INK], slab, 0.04, 8, 0.5);
      if (u >= 0.47 && u < 0.75) { const w = wobble(u - 0.47, 8, 26); P.sy = 1 - 0.1 * w; }
      return true;
    }
    if (state === 'skill') {
      // 먹물 웅덩이: 몸을 뒤로 기울이며 먹물을 출렁출렁 모음 → 1.0초에 앞으로 확 숙이며 앞쪽 세 방향으로 먹물을 촥 → 기우뚱 제자리
      const HIT = 1.0;
      const gather = smooth(seg(u, 0, 0.35)) * (u < HIT ? 1 : 0); // 뒤로 기울인 정도
      const fill = smooth(seg(u, 0.15, HIT - 0.12)); // 먹물이 차오름
      const throwK = smooth(seg(u, HIT - 0.14, HIT)); // 앞으로 확 숙임
      const back = smooth(seg(u, HIT + 0.45, HIT + 1.1)); // 제자리로
      P.eyes = u < HIT ? 'squint' : 'angry';
      P.mouth = 'grit';
      const slosh = Math.sin(u * 16) * smooth(seg(u, 0.2, 0.4)) * (1 - throwK); // 출렁출렁
      P.lean = (-0.28 * gather * (1 - throwK) + 0.5 * throwK) * (1 - back);
      P.rz = 0.045 * slosh;
      P.rub = 0.6 * slosh; // 먹도 따라 흔들
      P.ink = u < HIT ? 0.5 + 0.7 * fill + 0.12 * slosh : 0.3 + 0.7 * back; // 뿌리고 나면 거의 비었다가 다시 고임
      if (u >= HIT) {
        const k = u - HIT;
        P.rz = 0.16 * bounce(k - 0.1, 4, 13); // 뿌린 힘에 기우뚱
        P.rx = -0.05 * bounce(k, 5, 16);
      }
      if (once('splash', HIT)) splash();
      if (u > HIT + 1.1) { P.eyes = 'happy'; P.mouth = 'cat'; }
      return true;
    }
    return false;
  };

  hooks.apply = (P) => {
    slab.rotation.x = P.lean;
    stick.position.z = -0.018 + 0.008 * P.rub;
    stick.rotation.x = -0.25 + 0.15 * P.rub;
    pool.scale.set(1.3 * (0.6 + 0.4 * (P.ink ?? 1)), 1, 0.8 * (0.6 + 0.4 * (P.ink ?? 1)));
    for (const [i, f] of feet.entries()) {
      const [hx, hy, hz] = f.userData.home;
      const lift = P.step ? Math.max(0, Math.sin(P.step * PI + (i === 0 || i === 3 ? 0 : PI))) : 0;
      f.position.set(hx, hy + lift * 0.005, hz);
      f.scale.y = 1 - 0.6 * P.limp;
    }
  };

  return C.api;
}
