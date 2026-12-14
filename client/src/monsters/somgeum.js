// 소금쟁이: 안개 늪 갈대 어귀(Lv20~)의 물 위를 걷는 벌레. 가늘고 긴 몸, 큰 눈, 옆으로 쫙 벌린 긴 다리 여섯 (발끝마다 물 위 동그란 자국)
// 걸을 때 긴 가운뎃다리로 노 젓듯 쭉쭉 미끄러진다. 특기: 제자리에서 빙그르르 미끄럼 · 공격: 뒤로 웅크렸다 쭉 미끄러져 박치기 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const softWob = (u, k, w) => (u < 0 ? 0 : Math.exp(-k * u) * Math.sin(w * u)); // 0에서 시작하는 출렁 (툭 튀지 않게)

export const SOMGEUM_MOTIONS = {
  walk: { label: '걷기 (쭉쭉 미끄럼)', loop: true },
  skate: { label: '빙그르르 미끄럼', dur: 2.6 },
  attack: { label: '공격 (쭉 미끄러져 박치기)', dur: 1.4 },
  skill: { label: '스킬 (물 미끄럼)', dur: 2.6 }, // 닿는 순간 1.0초 (monskill.js SKILL_HIT)
};

const TOP = 0.06;
const H = 0.026; // 몸 높이 (다리로 물 위에 떠 있음)
const HEAD = { c: [0, H + 0.006, 0.03], r: [0.016, 0.015, 0.016] };

export function createSomgeum({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '소금쟁이', motions: SOMGEUM_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const BODY = mat('#5a4636', 0.6);
  const BELLY = mat('#c9b79a', 0.8);
  const LEG = mat('#3e3028', 0.6);
  const RING = mat('#bfe6f2', 0.2);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 몸: 앞뒤로 긴 타원 둘 (가슴·배) + 머리
  add(sph(1, 18, 12).scale(0.013, 0.01, 0.03).translate(0, H, -0.012), BODY, core, '배');
  add(sph(1, 16, 12).scale(0.012, 0.006, 0.022).translate(0, H - 0.005, -0.01), BELLY, core, '배 밑');
  add(sph(1, 16, 12).scale(0.014, 0.011, 0.018).translate(0, H + 0.002, 0.012), BODY, core, '가슴');
  add(sph(1, 20, 14).scale(...HEAD.r).translate(...HEAD.c), BODY, core, '머리');
  const HEAD_SHAPE = { parent: core, ...HEAD };
  C.makeFace(HEAD_SHAPE, { eye: 0.017, gap: 0.0085, y: H + 0.01, mouthY: H + 0.0, mouthW: 0.008, blush: [0.011, H + 0.002, 0.008], sclera: 0.9 });
  // 더듬이: 위로 솟았다가 끝이 앞으로 살짝 늘어지는 활 모양 (다리보다 가늘게)
  const feeler = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.02, -0.003), new THREE.Vector3(0, 0.022, 0.011)), 12, 0.0006, 5);
  for (const s of [-1, 1]) {
    const a = add(feeler, LEG, core, '더듬이', 0.0004);
    a.position.set(s * 0.006, H + 0.016, 0.04);
    a.rotation.set(0.6, 0, -s * 0.4);
  }
  // 다리 여섯: 앞다리 짧게(발끝 갈고리) · 가운뎃다리 아주 길게(노) · 뒷다리 길게. 다리마다 무릎에서 꺾여 발끝이 물에 닿는다
  const LEGS = [[0.012, 0.024, 0.5, 0.045], [0.0, -0.002, 1.25, 0.075], [-0.012, -0.02, 2.4, 0.065]]; // [붙는 z, -, 벌린 각, 길이]
  const legs = [];
  for (const [z0, , ang, len] of LEGS) {
    for (const s of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(s * 0.01, H, z0);
      hip.rotation.y = s * ang;
      core.add(hip);
      const up = len * 0.35;
      const lo = len * 0.65;
      // 넓적다리 드는 각: 보통은 0.7 (무릎이 몸보다 높다). 정강이가 짧아 땅에 못 닿으면 무릎을 낮춘다
      const w = ang < 1 ? 1 : 0.65; // 굵기 배율: 앞다리만 굵게, 가운뎃다리·뒷다리는 가늘게
      const lift = Math.min(0.7, Math.asin(Math.max(-1, Math.min(1, (lo * 0.97 - H) / up))));
      const thigh = add(new THREE.CylinderGeometry(0.0016 * w, 0.0019 * w, up, 5).rotateX(PI / 2).translate(0, 0, up / 2), LEG, hip, '다리', 0.001 * w);
      thigh.rotation.x = -lift;
      const knee = new THREE.Group();
      knee.position.set(0, Math.sin(lift) * up, Math.cos(lift) * up);
      hip.add(knee);
      const shin = add(new THREE.CylinderGeometry(0.0012 * w, 0.0016 * w, lo, 5).rotateX(PI / 2).translate(0, 0, lo / 2), LEG, knee, '다리', 0.001 * w);
      const drop = Math.asin(Math.min(1, (H + Math.sin(lift) * up) / lo));
      shin.rotation.x = drop;
      if (ang < 1) { // 앞발 끝 갈고리: 발끝에서 물 위를 따라 땅과 나란히 앞으로 쭉 뻗는다 (정강이 기준 좌표로 '앞'·'위')
        const fwd = new THREE.Vector3(0, Math.sin(drop), Math.cos(drop));
        const upw = new THREE.Vector3(0, Math.cos(drop), -Math.sin(drop));
        const tip = new THREE.Vector3(0, 0, lo);
        const hook = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(
          tip.clone().addScaledVector(upw, 0.0007), tip.clone().addScaledVector(fwd, 0.004).addScaledVector(upw, 0.0007),
          tip.clone().addScaledVector(fwd, 0.008).addScaledVector(upw, 0.0007)), 8, 0.0007, 5);
        add(hook, LEG, shin, '갈고리', 0.0005);
      }
      const foot = add(new THREE.TorusGeometry(0.006, 0.0012, 5, 14).rotateX(PI / 2), RING, hip, '물자국', 0);
      const reach = Math.cos(lift) * up + Math.cos(drop) * lo;
      foot.position.set(0, -H + 0.0004, reach); // 물자국(표면장력)은 발끝에 딱 맞춰
      legs.push({ hip, s, base: s * ang, foot, mid: ang > 1 && ang < 2, thigh, knee, shin, lift, drop, up, lo });
    }
  }

  hooks.lie = 0.02;
  hooks.topY = TOP;
  hooks.sweatAt = [0.02, 0.05, 0.03];
  hooks.breath = 3;
  const drop = mat('#bfe8ff', 0.2);
  const dropGeo = sph(0.003, 8, 6);
  hooks.hitFx = () => C.chips(dropGeo, [drop], core, 0.01, 5); // 물방울
  hooks.dieFx = () => C.chips(dropGeo, [drop, BODY], core, 0.02, 7);

  hooks.pose = (P, { state, u, t, once }) => {
    P.row = 0; P.ring = 1; P.splay = 0; // 가운뎃다리 노 젓기 (−1 앞 · 1 뒤) · 물자국 크기 · 다리 쫙 펴고 주저앉기
    if (state === 'idle') {
      // 다리를 살짝 들썩, 물자국이 퍼졌다 줄었다
      P.ring = 1 + 0.25 * Math.sin(t * 2.2);
      P.y = 0.0015 * Math.sin(t * 2.2);
      return false;
    }
    if (state === 'walk') {
      // 쭉 젓고(빠르게 뒤로) 미끄러지는 동안 천천히 다시 앞으로
      const f = (u * 1.4) % 1;
      P.row = f < 0.25 ? lerp(-1, 1, smooth(f / 0.25)) : lerp(1, -1, (f - 0.25) / 0.75);
      // 저을 때 앞으로 쑥 나갔다가 미끄러지며 제자리로 (한 바퀴 끝과 처음이 이어지게)
      P.z = 0.004 * (f < 0.25 ? smooth(f / 0.25) : 1 - smooth((f - 0.25) / 0.75));
      P.ring = 1 + 0.6 * (f < 0.3 ? smooth(f / 0.3) : 1 - smooth((f - 0.3) / 0.7));
      P.rx = -0.05 * Math.sin(PI * Math.min(1, f / 0.35)); // 저을 때 고개 살짝 들었다 내림
      return true;
    }
    if (state === 'skate') {
      // 쭉 저어 제자리에서 빙그르르 두 바퀴 → 멈추며 뿌듯
      const r = seg(u, 0.2, 2.0);
      P.ry = PI * 4 * smooth(r);
      P.row = Math.sin(r * PI * 8);
      P.ring = 1 + 0.8 * Math.sin(r * PI);
      if (u > 1.9) { P.rz = 0.15 * softWob(u - 1.9, 4, 14); P.eyes = 'happy'; P.mouth = 'cat'; } // 멈추며 좌우로 살랑
      return true;
    }
    if (state === 'attack') {
      // 뒤로 웅크림 → 쭉 미끄러져 박치기(0.47초에 닿음) → 튕겨 돌아옴
      const crouch = smooth(seg(u, 0, 0.27));
      const go = seg(u, 0.27, 0.47);
      const back = smooth(seg(u, 0.7, 1.1));
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.z = lerp(lerp(-0.012 * crouch, 0.08, go * go), 0, back);
      P.row = u < 0.27 ? -crouch : lerp(lerp(-1, 1, smooth(seg(u, 0.27, 0.36))), 0, back); // 웅크린 노를 쭉 뒤로 저어 나감
      P.rx = -0.12 * crouch * (1 - go) + 0.1 * Math.sin(go * PI);
      P.ring = 1 + 1.2 * go * (1 - back);
      if (once('bump', 0.47)) C.chips(dropGeo, [drop], core, 0.005, 7, 0.4);
      if (u >= 0.47) { const w = wobble(u - 0.47, 8, 26) * smooth(seg(u, 0.47, 0.5)); P.sy = 1 - 0.18 * w; P.sxz = 1 + 0.1 * w; } // 부딪혀 찌부 (저절로 잦아듦)
      return true;
    }
    if (state === 'skill') {
      // 물 미끄럼: 낮게 웅크리며 노(가운뎃다리)를 앞으로 모아 부들부들 힘 모으기 → 닿는 순간(1.0초) 노를 확 뒤로 저어 앞으로 쭉 미끄러져 나감 (물보라)
      // → 미끄러짐 끝에 앞으로 멈칫 → 천천히 저어 제자리로
      const HIT = 1.0;
      const crouch = smooth(seg(u, 0, 0.35)) * (1 - smooth(seg(u, HIT, HIT + 0.12)));
      const sh = smooth(seg(u, 0.3, 0.5)) * (u < HIT ? 1 : 0); // 힘 모으는 떨림
      const glide = seg(u, HIT, HIT + 0.45);
      const g = 1 - (1 - glide) * (1 - glide); // 처음에 빠르고 끝에 느려짐
      const home = smooth(seg(u, HIT + 0.9, HIT + 1.5));
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.splay = 0.35 * crouch; // 무릎을 낮춰 몸을 물 가까이
      P.y = -0.006 * crouch;
      P.z = lerp(-0.006 * crouch + 0.16 * g, 0, home);
      P.rz = Math.sin(u * 50) * 0.03 * sh;
      P.x = Math.sin(u * 63) * 0.0012 * sh;
      P.row = u < HIT ? -crouch : lerp(lerp(-1, 1, smooth(seg(u, HIT, HIT + 0.1))), 0, smooth(seg(u, HIT + 0.4, HIT + 0.8)));
      if (home > 0 && home < 1) P.row = 0.5 * Math.sin(home * PI * 4); // 천천히 저어 돌아감
      P.rx = 0.08 * crouch + 0.12 * softWob(u - HIT - 0.45, 6, 16); // 웅크릴 땐 고개 숙임, 멈출 때 앞으로 멈칫
      P.ring = 1 + 0.4 * crouch + 1.3 * Math.sin(PI * glide) * (1 - home);
      if (once('go', HIT)) C.chips(dropGeo, [drop, RING], core, 0.004, 9, 0.45); // 물보라
      for (const [i, k] of [0.12, 0.24, 0.36].entries()) if (once(`wake${i}`, HIT + k)) C.chips(dropGeo, [drop], core, 0.004, 2, 0.25); // 지나가며 물결 조각
      if (u > HIT + 0.9) { P.eyes = 'open'; P.mouth = 'cat'; }
      return true;
    }
    if (state === 'die') {
      // 번쩍 → 찌부 → 옆으로 구르지 않고 다리를 쫙 펴며 물 위에 납작 주저앉음 → 어질어질 → 펑 (긴 다리가 땅을 뚫지 않게)
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.15 ? 1 - u / 0.15 : 0;
      const w = wobble(u, 6, 26); P.sy = 1 - 0.25 * w; P.sxz = 1 + 0.15 * w;
      const j = smooth(seg(u, 0.15, 0.6));
      P.splay = j;
      P.y = -0.014 * j; // 배가 물에 닿을 만큼
      P.rz = 0.12 * j + 0.05 * softWob(u - 0.6, 3, 9);
      P.ring = 1 + 0.5 * j;
      P.eyes = u < 0.3 ? 'squint' : 'dead';
      P.mouth = 'wavy';
      P.blink = 1;
      if (u > 1.25) P.show = u < 1.4 ? 1 + 0.12 * seg(u, 1.25, 1.4) : 1.12 * (1 - smooth(seg(u, 1.4, 1.52)));
      if (once('puff', 1.4)) { C.puffs(core, 0.05, 7); hooks.dieFx(); }
      return true;
    }
    return false;
  };

  hooks.apply = (P) => {
    // 물자국은 물 위에 있을 때만: 몸이 뛰어오르거나 크게 기울면 스르르 사라졌다가 내려앉으면 다시 생긴다
    const onWater = (1 - smooth(clamp01((P.y - 0.004) / 0.012))) * (1 - smooth(clamp01((Math.abs(P.rx) + Math.abs(P.rz) - 0.15) / 0.25)));
    for (const L of legs) {
      L.hip.rotation.y = L.base + (L.mid ? L.s * 0.45 * P.row : 0);
      L.thigh.rotation.x = -L.lift * (1 - P.splay); // 주저앉을 때 무릎이 내려가며 다리가 쫙 펴짐
      const a = L.lift * (1 - P.splay), d = L.drop * (1 - 0.75 * P.splay);
      L.knee.position.set(0, Math.sin(a) * L.up, Math.cos(a) * L.up);
      L.shin.rotation.x = d;
      L.foot.position.set(0, -H + 0.0004 - P.y, Math.cos(a) * L.up + Math.cos(d) * L.lo); // 물자국은 늘 물 높이, 발끝 아래
      L.foot.scale.setScalar(Math.max(0.001, P.ring * onWater));
    }
  };

  return C.api;
}
