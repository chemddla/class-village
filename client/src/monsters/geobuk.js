// 바위 거북: 안개 늪 안개 수렁(Lv34~)의 등딱지가 이끼 낀 바위인 거북. 등딱지는 납작한 바위 판을 겹겹이 얹은 지붕(판 사이는 어두운 틈), 이끼 방석과 새싹 한 포기, 모래빛 배딱지, 올리브빛 머리·굵은 기둥 다리·발톱
// 느릿느릿 쿵쿵. 특기: 머리·다리를 쏙 넣고 바위인 척 (가끔 실눈으로 빼꼼) · 공격: 쏙 숨은 채 앞으로 쿵 들이받기 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, bounce, lerp, outBack } from './forestkit.js';
import { angerPulse } from './anger.js';

export const GEOBUK_MOTIONS = {
  walk: { label: '걷기 (쿵쿵)', loop: true },
  rock: { label: '바위인 척', dur: 3.2 },
  attack: { label: '공격 (쿵 들이받기)', dur: 1.5 },
  skill: { label: '스킬 (바위 구르기)', dur: 2.6 }, // 닿는 순간 1.0초 (monskill.js SKILL_HIT) → 0.65초 데굴데굴 → 멈춰서 머리·다리 꺼냄
};

const TOP = 0.11;
const MID = 0.035; // 몸 가운데 높이 (바위 구르기 때 여기를 축으로 구른다)
const HALF = 0.063; // 등딱지 앞뒤 반지름 (구를 때 바닥에 묻히지 않게 이만큼 띄움)
const HEAD = { c: [0, 0, 0.006], r: [0.018, 0.0165, 0.021] }; // 둥글고 앞으로 조금 길쭉한 머리

// 등딱지 바탕: 둥근 지붕 (바위 판들 사이 틈으로 보이는 어두운 돌)
const DOME = [0.056, 0.046, 0.063]; // 반지름 (옆 · 높이 · 앞뒤)
// 지붕 위 한 자리 (위에서 잰 각 th, 둘레 각 ph) → 겉면 자리와 바깥 방향
function domeAt(th, ph, out = 0) {
  const d = new THREE.Vector3(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph));
  const p = new THREE.Vector3(d.x * DOME[0], d.y * DOME[1], d.z * DOME[2]);
  const n = new THREE.Vector3(d.x / DOME[0], d.y / DOME[1], d.z / DOME[2]).normalize();
  return { p: p.addScaledVector(n, out), n };
}
// 바위 판 하나: 모서리가 살짝 깎인 납작한 돌 (판마다 조금씩 다른 모양)
function slabGeometry(r, seed) {
  const g = new THREE.DodecahedronGeometry(1, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.12 * Math.sin(x * 5.1 + seed * 2.3) * Math.cos(z * 4.3 - seed);
    p.setXYZ(i, x * r * k, (y > 0 ? y * 0.42 : y * 0.2) * r, z * r * k);
  }
  g.computeVertexNormals();
  return g;
}
export function createGeobuk({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '바위 거북', motions: GEOBUK_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  // 돌 빛깔: 따뜻한 잿빛 몇 가지를 판마다 돌려 씀 · 틈은 어두운 돌
  const STONES = [mat('#948c7e', 0.92), mat('#837d71', 0.92), mat('#a49b89', 0.9), mat('#7a776a', 0.93), mat('#8d8c79', 0.92)];
  const ROCK = STONES[0];
  const GAP = mat('#55514a', 0.95);
  const MOSS = mat('#7aa64c', 0.88);
  const MOSS_D = mat('#5f8a3c', 0.9);
  const LEAF = mat('#8cc05a', 0.75);
  const SKIN = mat('#93ad6b', 0.75); // 올리브빛 풀색 살갗
  const SPOT = mat('#6f8a4f', 0.8);
  const BELLY = mat('#d8c896', 0.8); // 배딱지: 모래빛
  const NAIL = mat('#efe3c2', 0.6);
  const sph = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
  const UP = new THREE.Vector3(0, 1, 0);

  const shell = new THREE.Group();
  shell.position.y = 0.02;
  core.add(shell);
  // 지붕 바탕 (어두운 돌: 판 사이 틈)
  add(new THREE.SphereGeometry(1, 28, 14, 0, PI * 2, 0, PI / 2).scale(...DOME), GAP, shell, '바위 등');
  // 배딱지: 등딱지 아래 가장자리를 따라 살짝 보이는 모래빛 판
  add(sph(1, 24, 10).scale(DOME[0] * 0.97, 0.012, DOME[2] * 0.97).translate(0, -0.002, 0), BELLY, shell, '배딱지', 0.0012);
  // 바위 판: 꼭대기 하나 · 둘레 여섯 · 가장자리 열둘 (가장자리 판은 바깥으로 살짝 들려 테두리를 이룸)
  const slabs = [];
  const putSlab = (th, ph, r, k, tilt = 0) => {
    const { p, n } = domeAt(th, ph, r * 0.08);
    const m = add(slabGeometry(r, k), STONES[k % STONES.length], shell, '바위 판', 0.0012);
    m.position.copy(p);
    m.quaternion.setFromUnitVectors(UP, n);
    m.rotateY(k * 1.7);
    if (tilt) m.rotateX(tilt);
    slabs.push(m);
    return m;
  };
  putSlab(0, 0, 0.0235, 0);
  for (let i = 0; i < 6; i++) putSlab(0.66, (i / 6) * PI * 2 + 0.26, 0.021 * (0.94 + 0.1 * ((i * 7) % 3) / 2), i + 1);
  for (let i = 0; i < 12; i++) putSlab(1.27, (i / 12) * PI * 2, 0.0148 * (0.92 + 0.12 * ((i * 5) % 4) / 3), i + 7);
  // 이끼: 꼭대기와 판 틈 몇 군데에 몽글몽글 덩이 (작은 덩이 서넛이 모여 한 무더기)
  for (const [th, ph, r, n0] of [[0.2, 2.4, 0.0085, 4], [0.95, 3.5, 0.0065, 3], [0.98, 0.75, 0.0055, 3], [1.15, 4.6, 0.005, 2]]) {
    for (let k = 0; k < n0; k++) {
      const a = (k / n0) * PI * 2 + th * 3, d = k ? r * 0.9 : 0;
      const { p, n } = domeAt(th + Math.cos(a) * d / DOME[1], ph + Math.sin(a) * d / (DOME[0] * Math.max(0.3, Math.sin(th))), th < 0.5 ? 0.0095 : 0.0062); // 판 위로 올라앉게
      const m = add(sph(r * (k ? 0.8 : 1), 14, 10).scale(1, 0.5, 1), k % 2 ? MOSS_D : MOSS, shell, '이끼', 0.0008);
      m.position.copy(p);
      m.quaternion.setFromUnitVectors(UP, n);
    }
  }
  // 새싹 한 포기: 꼭대기 이끼에서 돋아난 줄기 + 동그란 잎 둘 + 가는 풀잎
  const sprout = new THREE.Group();
  { const { p } = domeAt(0.2, 2.4, 0.0125); sprout.position.copy(p); }
  shell.add(sprout);
  add(new THREE.CylinderGeometry(0.0011, 0.0014, 0.02, 6).translate(0, 0.01, 0), LEAF, sprout, '풀', 0.0007);
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0); leafShape.quadraticCurveTo(0.008, 0.0065, 0.015, 0); leafShape.quadraticCurveTo(0.008, -0.0065, 0, 0);
  const leaves = [-1, 1].map((s) => {
    const piv = new THREE.Group();
    piv.position.y = 0.019;
    sprout.add(piv);
    const l = add(new THREE.ShapeGeometry(leafShape, 6), LEAF, piv, '풀', 0.0007);
    l.material = l.material.clone(); l.material.side = THREE.DoubleSide;
    l.rotation.set(-0.5, s > 0 ? 0 : PI, s * 0.3);
    return piv;
  });
  for (const a of [-0.45, 0.4]) { // 가는 풀잎
    const b = add(new THREE.ConeGeometry(0.0016, 0.016, 4).translate(0, 0.008, 0), MOSS, sprout, '풀', 0.0006);
    b.rotation.set(a * 0.4, 0, a);
  }
  // 머리 (목째 쏙 들어감)
  const neck = new THREE.Group();
  neck.position.set(0, 0.03, 0.066);
  neck.rotation.x = -0.18; // 목을 살짝 쳐들어 옆에서도 머리가 보이게
  core.add(neck);
  add(new THREE.CylinderGeometry(0.0105, 0.013, 0.034, 14).rotateX(PI / 2).translate(0, 0, -0.007), SKIN, neck, '목'); // 목이 등딱지 밖으로 보이게 (머리가 등딱지에 붙어 보이지 않게)
  for (const z of [-0.008, 0.0]) add(new THREE.TorusGeometry(0.0118, 0.0011, 6, 18).translate(0, 0, z), SPOT, neck, '목 주름', 0); // 목 주름
  const head = new THREE.Group();
  head.position.set(0, 0.009, 0.018);
  head.rotation.x = -0.12; // 살짝 쳐든 고개
  neck.add(head);
  add(sph(1, 20, 16).scale(...HEAD.r).translate(...HEAD.c), SKIN, head, '머리');
  for (const [x, y, z, r] of [[0.006, 0.013, -0.004, 0.0032], [-0.007, 0.012, -0.006, 0.0026], [0.0, 0.0145, -0.011, 0.0022], [-0.012, 0.008, -0.009, 0.002], [0.012, 0.007, -0.01, 0.0021]]) { // 정수리 얼룩
    add(sph(r, 8, 6).scale(1, 0.4, 1), SPOT, head, '얼룩', 0).position.set(x, y, z + HEAD.c[2]);
  }
  C.makeFace({ parent: head, ...HEAD }, { eye: 0.013, gap: 0.0085, y: 0.004, mouthY: -0.007, mouthW: 0.011, blush: [0.012, -0.002, 0.008] });
  // 다리 넷: 짧고 굵은 기둥 · 발끝 발톱 셋 · 위쪽은 등딱지 속으로
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
    const g = new THREE.Group();
    g.position.set(sx * 0.042, 0.016, sz * 0.038);
    core.add(g);
    add(new THREE.CapsuleGeometry(0.0115, 0.012, 6, 12).scale(1, 1, 1.1).translate(0, -0.002, 0), SKIN, g, '다리');
    for (const a of [-0.45, 0, 0.45]) { // 발톱: 발 앞쪽 아래
      const n = add(sph(0.0028, 8, 6).scale(1, 0.7, 1.2), NAIL, g, '발톱', 0.0006);
      n.position.set(Math.sin(a) * 0.0105, -0.0135, Math.cos(a) * 0.0105 * (sz > 0 ? 1 : 0.9));
    }
    g.userData.home = g.position.clone();
    g.userData.s = [sx, sz];
    return g;
  });
  const tail = add(new THREE.ConeGeometry(0.0065, 0.02, 10).rotateX(-PI / 2), SKIN, core, '꼬리');
  tail.position.set(0, 0.022, -0.072); // 등딱지 뒤로 꼬리 끝이 빼꼼

  hooks.lie = 0.045;
  hooks.topY = TOP;
  hooks.sweatAt = [0.04, 0.08, 0.04];
  hooks.breath = 1.6;
  const pebble = new THREE.DodecahedronGeometry(0.006);
  hooks.hitFx = () => C.chips(pebble, [ROCK], shell, 0.03, 4, 0.3);
  hooks.dieFx = () => C.chips(pebble, [ROCK, STONES[1], MOSS], shell, 0.03, 8, 0.3);

  hooks.pose = (P, { state, u, t, once }) => {
    P.hide = 0; P.step = 0; P.peek = 0; P.head = 0; P.neckUp = 0; // 쏙 숨은 정도 · 걸음 · 빼꼼 · 머리 내밀기
    if (state === 'idle') { P.head = 0.15 * Math.sin(t * 0.8); return false; }
    if (state === 'walk') {
      P.step = u * 1.1;
      P.rz = Math.sin(P.step * PI * 2) * 0.03;
      P.head = 0.2 + 0.1 * Math.sin(P.step * PI * 2);
      return true;
    }
    if (state === 'rock') {
      // 쏙 → 바위처럼 가만 → 실눈으로 빼꼼 두리번 → 다시 쏙 → 쑥 나옴
      P.hide = smooth(seg(u, 0.05, 0.35)) * (1 - smooth(seg(u, 2.6, 3.0)));
      if (u > 1.2 && u < 2.2) { P.peek = Math.sin(seg(u, 1.2, 2.2) * PI); P.eyes = 'squint'; P.ry = 0.25 * Math.sin((u - 1.2) * 6) * P.peek; }
      return true;
    }
    if (state === 'attack') {
      const hide = smooth(seg(u, 0, 0.25));
      const go = seg(u, 0.27, 0.47);
      const back = smooth(seg(u, 0.75, 1.2));
      P.hide = hide * (1 - smooth(seg(u, 0.9, 1.2)));
      P.z = lerp(-0.012 * hide, 0.07, go * go) * (1 - back);
      P.rx = 0.12 * Math.sin(go * PI);
      if (once('thud', 0.47)) C.puffs(core, 0.0, 5, { size: 0.9, spread: 0.03, rise: 0.03 });
      if (u >= 0.47 && u < 0.8) { const w = wobble(u - 0.47, 7, 22); P.sy = 1 - 0.15 * w; P.sxz = 1 + 0.08 * w; }
      if (u > 1.2) { P.eyes = 'angry'; P.mouth = 'grit'; }
      return true;
    }
    if (state === 'skill') {
      // 바위 구르기: 머리·다리를 쏙 넣음 → 제자리에서 들썩들썩 힘 모으기 (뒤로 살짝 젖힘) → 1.0초에 앞으로 데굴데굴 두 바퀴 (흙먼지) → 멈춰 휘청 → 머리·다리 꺼냄
      // 앞으로 나아가는 건 게임 쪽이 몬스터 자리를 옮긴다 (여기서는 제자리에서 구르기만)
      const HIT = 1.0, ROLL = 0.65;
      P.hide = smooth(seg(u, 0, 0.3)) * (1 - smooth(seg(u, HIT + ROLL + 0.45, HIT + ROLL + 0.85)));
      const charge = smooth(seg(u, 0.3, 0.5)) * (u < HIT ? 1 : 0);
      const wind = smooth(seg(u, 0.3, HIT - 0.1)) * (1 - smooth(seg(u, HIT - 0.05, HIT + 0.08)));
      P.y = Math.abs(Math.sin(u * 22)) * 0.004 * charge; // 쿵쿵 들썩
      P.rz = Math.sin(u * 37) * 0.03 * charge;
      const r = seg(u, HIT, HIT + ROLL);
      const roll = PI * 4 * (1 - (1 - r) * (1 - r)); // 닿는 순간 가장 빠르게 굴러 나가 점점 느려짐
      P.rx = -0.18 * wind + (r < 1 ? roll : 0);
      if (u >= HIT + ROLL) P.rx = 0.12 * bounce(u - HIT - ROLL, 5, 18); // 멈추며 앞뒤로 휘청
      if (r > 0 && r < 1) {
        // 구르는 축을 몸 가운데로: 바닥 기준 기울기를 가운데 기준으로 옮기고, 등딱지 끝이 땅에 묻히지 않게 띄움
        const s = Math.sin(roll), c = Math.cos(roll);
        P.y += MID * (1 - c) + (HALF - MID) * Math.abs(s);
        P.z += -MID * s;
      }
      if (once('roll', HIT)) C.puffs(core, 0.0, 6, { size: 1, spread: 0.04, rise: 0.03 });
      for (const k of [0.2, 0.4]) if (once('dust' + k, HIT + k)) C.puffs(core, 0.0, 3, { size: 0.7, spread: 0.03, rise: 0.02 });
      if (once('stop', HIT + ROLL)) C.chips(pebble, [ROCK], shell, 0.0, 3, 0.25);
      if (u < HIT + ROLL) P.eyes = 'angry';
      else if (u < HIT + ROLL + 0.7) { P.eyes = 'dizzy'; P.mouth = 'wavy'; }
      return true;
    }
    if (state === 'notice') {
      // 깜짝: 무거운 거북이라 폴짝 뛰지 않고, 목을 쭉 빼 고개를 번쩍 들며 앞발로 쿵
      const up = outBack(seg(u, 0.05, 0.3)) * (1 - smooth(seg(u, 1.0, 1.35)));
      P.head = 1.2 * up;
      P.neckUp = up;
      P.rx = -0.05 * Math.sin(seg(u, 0.05, 0.3) * PI);
      if (u > 0.3) { const w = wobble(u - 0.3, 6, 22); P.sy = 1 - 0.05 * w; P.sxz = 1 + 0.03 * w; }
      if (once('thud', 0.3)) C.puffs(core, 0.0, 3, { size: 0.5, spread: 0.03, rise: 0.012 });
      P.eyeS = 1 + 0.35 * up;
      P.blink = 1;
      P.mouth = 'o';
      P.bang = u < 0.08 ? 0 : u < 1.0 ? outBack(seg(u, 0.08, 0.28)) : 1 - seg(u, 1.0, 1.3);
      P.perk = up;
      return true;
    }
    if (state === 'angry') {
      // 성남: 고개를 낮추고 앞발로 땅을 쿵쿵 구르며 흙먼지 (몸은 살짝만 붉게)
      const on = smooth(seg(u, 0.08, 0.22)) * (1 - smooth(seg(u, 0.85, 1.05)));
      P.step = on > 0.2 ? u * 3 : 0;
      P.head = 0.4 * on;
      P.neckUp = -0.5 * on;
      P.y = 0.002 * Math.abs(Math.sin(u * PI * 6)) * on;
      P.rz = 0.03 * Math.sin(u * PI * 6) * on;
      if (on > 0.5 && (once('d1', 0.35) || once('d2', 0.52) || once('d3', 0.69))) C.puffs(core, 0.0, 2, { size: 0.5, spread: 0.04, rise: 0.01 });
      P.eyes = 'angry';
      P.blink = 1;
      P.mouth = 'grit';
      P.anger = angerPulse(u - 0.12, t);
      P.red = 0.15 * on;
      P.perk = on;
      return true;
    }
    if (state === 'hit') {
      // 맞음: 머리·다리를 움찔 쏙 넣고 등딱지가 덜컹 흔들림 (몸이 뒤로 넘어가지 않게)
      if (once('fx', 0)) hooks.hitFx();
      const w = wobble(u, 6, 24);
      P.flash = u < 0.12 ? 1 - u / 0.12 : 0;
      P.hide = 0.75 * Math.exp(-3 * u);
      P.rz = 0.06 * w;
      P.sy = 1 - 0.08 * w;
      P.sxz = 1 + 0.04 * w;
      P.z = -0.006 * Math.sin(Math.min(1, u / 0.5) * PI);
      P.eyes = u < 0.6 ? 'squint' : 'open';
      P.mouth = u < 0.5 ? 'o' : 'frown';
      return true;
    }
    if (state === 'die') {
      // 쓰러짐: 비틀 → 옆으로 기우뚱 넘어가 벌러덩 뒤집힘 (등딱지가 땅에) → 다리를 허우적허우적하다 축 → 펑
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.15 ? 1 - u / 0.15 : 0;
      const f = smooth(seg(u, 0.2, 0.62));
      P.rz = Math.sin(seg(u, 0, 0.25) * PI * 2) * 0.06 * (1 - f) + PI * f;
      P.y = 0.074 * f + 0.03 * Math.sin(f * PI) + 0.004 * Math.abs(bounce(u - 0.62, 6, 20));
      P.step = u > 0.62 ? (u - 0.62) * 3 * Math.exp(-1.5 * (u - 0.62)) : 0; // 허우적
      P.limp = 0.5 * smooth(seg(u, 0.9, 1.2));
      P.eyes = u < 0.3 ? 'squint' : 'dead';
      P.mouth = 'wavy';
      P.blink = 1;
      if (once('thud', 0.62)) C.puffs(core, 0.05, 5, { size: 0.7, spread: 0.04, rise: 0.015 });
      if (u > 1.25) P.show = u < 1.4 ? 1 + 0.12 * seg(u, 1.25, 1.4) : 1.12 * (1 - smooth(seg(u, 1.4, 1.52)));
      if (once('puff', 1.4)) { C.poof(core, 0.04); hooks.dieFx(); }
      return true;
    }
    return false;
  };

  hooks.apply = (P, { t }) => {
    sprout.rotation.z = 0.08 * Math.sin(t * 1.7); // 새싹이 살랑
    sprout.rotation.x = 0.05 * Math.sin(t * 1.3 + 1);
    leaves.forEach((l, i) => (l.rotation.z = (i ? 1 : -1) * 0.12 * Math.sin(t * 2.2 + i)));
    const out = 1 - P.hide + 0.55 * P.peek; // 빼꼼: 머리가 등딱지 밖으로 반쯤 (눈이 보이게)
    neck.position.z = lerp(0.03, 0.066 + 0.01 * P.head, Math.min(1, out));
    neck.scale.setScalar(Math.max(0.05, Math.min(1, 1 - P.hide + 0.85 * P.peek)));
    neck.rotation.z = 0.5 * P.limp;
    neck.rotation.x = -0.18 - 0.35 * P.neckUp; // 놀라면 고개를 번쩍, 성나면 낮춤
    for (const g of legs) {
      const [sx, sz] = g.userData.s;
      const k = P.step ? Math.sin(P.step * PI * 2 + (sx * sz > 0 ? 0 : PI)) : 0;
      g.position.set(g.userData.home.x * (1 - 0.3 * P.hide), g.userData.home.y + Math.max(0, k) * 0.006, g.userData.home.z + k * 0.006);
      g.scale.setScalar(Math.max(0.05, 1 - P.hide));
    }
    tail.scale.setScalar(Math.max(0.05, 1 - P.hide));
    tail.rotation.y = 0.4 * Math.sin(P.step * PI * 2);
  };

  return C.api;
}
