// 찌릿 장어: 안개 늪 안개 수렁(Lv33~)의 길쭉한 전기뱀장어. 진흙에서 S 자로 몸을 세우고, 등을 따라 노란 번개 무늬가 빛난다
// 몸을 물결치며 스르르 다닌다. 특기: 온몸이 번쩍번쩍 찌릿 · 공격: 몸을 뒤로 감았다 앞으로 확 물기 (0.47초에 닿음)
// 스킬 '찌릿 고리': 똬리 틀듯 웅크려 부르르 전기를 모았다가 몸을 쫙 펴며 사방으로 번쩍 (1.1초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

export const JANGEO_MOTIONS = {
  walk: { label: '걷기 (스르르)', loop: true },
  zap: { label: '찌릿찌릿 번쩍', dur: 2.4 },
  attack: { label: '공격 (확 물기)', dur: 1.4 },
  skill: { label: '스킬 (찌릿 고리)', dur: 2.5 }, // 닿는 순간 1.1초 (monskill.js SKILL_HIT)
};

const TOP = 0.13;
const N = 9; // 몸 마디 수 (꼬리 → 머리)
const HEAD = { c: [0, 0, 0.004], r: [0.019, 0.017, 0.022] };

export function createJangeo({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '찌릿 장어', motions: JANGEO_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const SKIN = mat('#3e5a6e', 0.4);
  const BELLY = mat('#d9c98a', 0.6);
  const sph = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
  const ZAP = new THREE.MeshStandardMaterial({ color: '#ffe14a', emissive: '#ffd21a', emissiveIntensity: 0.6, roughness: 0.3 });

  // 마디: 꼬리(가늘게, 땅에 누움)부터 머리(굵게, 세워짐)까지. 자리는 apply 에서 곡선으로 정한다
  const segs = [];
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1);
    const r = lerp(0.006, 0.016, Math.sqrt(k));
    const g = new THREE.Group();
    g.rotation.order = 'YXZ'; // 좌우로 돌고 나서 위아래로 숙임
    core.add(g);
    add(sph(r).scale(1, 1, 1.4), SKIN, g, '몸');
    add(sph(r * 0.8).scale(1, 0.7, 1.3).translate(0, -r * 0.35, r * 0.15), BELLY, g, '배');
    if (i > 0 && i < N - 1) {
      const z = add(new THREE.OctahedronGeometry(r * 0.45).scale(0.5, 1, 1), ZAP, g, '번개', 0);
      z.position.y = r * 0.9;
      z.userData.glow = true;
    }
    segs.push({ g, r });
  }
  const head = segs[N - 1].g;
  add(sph(1, 20, 14).scale(...HEAD.r).translate(...HEAD.c), SKIN, head, '머리');
  C.makeFace({ parent: head, ...HEAD }, { eye: 0.014, gap: 0.0085, y: 0.004, mouth: 'wide', mouthY: -0.006, mouthW: 0.022, mouthH: 0.02, blush: [0.012, -0.002, 0.008] });
  for (const s of [-1, 1]) { // 작은 가슴지느러미
    const f = add(sph(1, 8, 6).scale(0.002, 0.007, 0.007), BELLY, head, '지느러미', 0.001);
    f.position.set(s * 0.018, -0.004, -0.008);
  }
  const zaps = [];
  core.traverse((o) => { if (o.material === ZAP) zaps.push(o); });

  hooks.lie = 0.02;
  hooks.topY = TOP;
  hooks.sweatAt = [0.02, 0.11, 0.03];
  hooks.breath = 2.6;
  const spark = new THREE.OctahedronGeometry(0.004);
  hooks.hitFx = () => C.chips(spark, [ZAP], head, 0, 4, 0.35);
  hooks.dieFx = () => C.chips(spark, [ZAP, SKIN], head, 0, 8, 0.35);

  hooks.pose = (P, { state, u, t, once }) => {
    P.wave = t * 2; P.amp = 0.35; P.rise = 1; P.reach = 0; P.glow = 0.3 + 0.2 * Math.sin(t * 5); // 물결 위상 · 크기 · 세운 정도 · 앞으로 뻗음 · 번개 빛
    P.twist = 5; P.shiver = 0; // 몸 굽이 촘촘함(클수록 S 가 여러 번) · 부르르 떨림
    if (state === 'idle') return false;
    if (state === 'walk') { P.wave = u * 6; P.amp = 0.6; P.rise = 0.8; return true; }
    if (state === 'zap') {
      const on = seg(u, 0.3, 1.9);
      P.glow = on > 0 && on < 1 ? 0.6 + 0.6 * Math.abs(Math.sin(u * 30)) : P.glow;
      P.amp = 0.35 + (on > 0 && on < 1 ? 0.15 * Math.sin(u * 50) : 0);
      P.rise = 1 + 0.15 * Math.sin(on * PI);
      if (on > 0 && on < 1) { P.eyes = 'squint'; P.mouth = 'grit'; }
      if (once('s1', 0.6) || once('s2', 1.1) || once('s3', 1.6)) C.chips(spark, [ZAP], head, 0, 5, 0.4);
      if (u > 1.9) { P.eyes = 'happy'; P.mouth = 'cat'; }
      return true;
    }
    if (state === 'attack') {
      const coil = smooth(seg(u, 0, 0.27));
      const go = seg(u, 0.27, 0.47);
      const back = smooth(seg(u, 0.75, 1.15));
      P.eyes = 'angry';
      P.mouth = u < 0.47 ? 'o' : 'grit';
      P.reach = (-0.6 * coil * (1 - go) + 1 * smooth(go)) * (1 - back);
      P.rise = 1 + 0.25 * coil * (1 - go);
      P.glow = 0.4 + 0.8 * go * (1 - back);
      if (once('bite', 0.47)) C.chips(spark, [ZAP], head, 0, 6, 0.45);
      return true;
    }
    if (state === 'skill') {
      // 찌릿 고리: 똬리 틀듯 굽이를 촘촘히 감고 낮게 웅크려 부르르 (번개 빛이 점점 세짐) → 1.1초에 몸을 쫙 펴며 사방으로 번쩍 → 남은 찌릿함에 잔떨림, 제자리
      const HIT = 1.1;
      const coil = smooth(seg(u, 0, 0.4)) * (1 - smooth(seg(u, HIT - 0.08, HIT + 0.05))); // 감기 → 닿는 순간 탁 풀림
      const charge = smooth(seg(u, 0.3, HIT)) * (u < HIT ? 1 : 0);
      const k = u - HIT;
      const open = u < HIT ? 0 : Math.exp(-3 * k) * smooth(seg(k, 0, 0.06)); // 쫙 편 정도 (잦아들며 제자리로)
      const back = smooth(seg(u, HIT + 0.5, 2.3));
      P.wave = lerp(1.2, t * 2, back); // 감는 동안은 물결을 멈추고 굽이만 촘촘히
      P.twist = 5 + 4 * coil;
      P.amp = lerp(0.35 + 0.75 * coil - 0.3 * open, 0.35, back);
      P.rise = 1 - 0.35 * coil + 0.12 * open;
      P.reach = -0.3 * coil + 0.3 * open; // 펼 때 앞으로도 조금 뻗어야 머리가 옆으로 돌지 않음
      P.shiver = u < HIT ? smooth(seg(u, 0.35, 0.55)) * (0.4 + 0.6 * charge) : 0.7 * Math.exp(-2.5 * k) * (1 - back);
      P.glow = u < HIT ? 0.4 + 1.0 * charge * (0.7 + 0.3 * Math.abs(Math.sin(u * 40))) : lerp(0.4 + 1.8 * Math.exp(-4 * k) + 0.4 * Math.abs(Math.sin(u * 35)) * Math.exp(-2 * k), P.glow, back);
      P.eyes = u < HIT ? 'squint' : u < HIT + 0.7 ? 'wide' : 'open';
      P.mouth = u < HIT ? 'grit' : u < HIT + 0.9 ? 'wavy' : 'smile';
      if (once('spark0', 0.75)) C.chips(spark, [ZAP], head, 0, 3, 0.3);
      if (once('ring', HIT)) { for (const i of [2, 4, 6]) C.chips(spark, [ZAP], segs[i].g, 0, 5, 0.5); C.chips(spark, [ZAP], head, 0, 6, 0.55); }
      if (once('spark1', HIT + 0.5)) C.chips(spark, [ZAP], segs[5].g, 0, 3, 0.3);
      return true;
    }
    return false;
  };

  hooks.apply = (P, { t }) => {
    // 꼬리는 뒤쪽 땅에 눕고, 몸 앞쪽은 점점 일어나 머리가 앞을 본다. 좌우로 물결
    let prev = null;
    for (const [i, { g }] of segs.entries()) {
      const k = i / (N - 1);
      const up = smooth(seg(k, 0.35, 1)) * P.rise * (1 - P.limp);
      const z = lerp(-0.075, 0.02, k) + 0.045 * P.reach * k * k;
      const y = segs[i].r + 0.085 * up;
      const x = Math.sin(P.wave - k * P.twist) * 0.018 * P.amp * (1 - 0.6 * up) + Math.sin(t * 70 + i * 0.6) * 0.0012 * P.shiver; // 부르르: 몸을 따라 잘게 떨림 (이웃 마디끼리는 거의 같이 움직여 몸이 끊겨 보이지 않게)
      g.position.set(x, y, z);
      if (prev) { // 앞 마디에서 이 마디로 가는 쪽을 바라봄 (core 기준 각도로: lookAt 은 월드 좌표라 못 씀)
        const dx = x - prev.x, dy = y - prev.y, dz = z - prev.z;
        g.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0);
      }
      prev = g.position;
    }
    head.rotation.x = 0.05 + 0.25 * P.reach; // 머리는 몸이 서 있어도 늘 앞을 봄 (물 때는 조금 숙임)
    for (const z of zaps) z.material.emissiveIntensity = P.glow;
  };

  return C.api;
}
