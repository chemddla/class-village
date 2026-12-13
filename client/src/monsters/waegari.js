// 왜가리: 안개 늪 버들 웅덩이(Lv27~)의 키 큰 잿빛 물새. 길고 휜 목, 노란 창 같은 부리, 머리 뒤 검은 댕기 깃, 가는 다리 둘
// 성큼성큼 느리게 걷는다. 특기: 목을 움츠렸다 물속을 콕 (물고기 낚기) · 공격: 목을 쭉 뻗어 부리로 멀리 콕 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

export const WAEGARI_MOTIONS = {
  walk: { label: '걷기 (성큼성큼)', loop: true },
  fish: { label: '물고기 콕', dur: 2.6 },
  attack: { label: '공격 (부리 쭉 찌르기)', dur: 1.4 },
  skill: { label: '스킬 (긴 부리)', dur: 2.6 }, // 닿는 순간 1.1초 (monskill.js SKILL_HIT)
};

const TOP = 0.2;
const HIP = 0.07; // 몸이 다리 위에 얹힌 높이
const HEAD = { c: [0, 0, 0], r: [0.016, 0.016, 0.018] };

export function createWaegari({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '왜가리', motions: WAEGARI_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const GREY = mat('#9ea6ad', 0.8);
  const WHITE = mat('#eef0ee', 0.8);
  const DARK = mat('#3a3f48', 0.6);
  const BEAK = mat('#e8b93a', 0.45);
  const LEG = mat('#b49a5a', 0.6);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 몸: 앞이 들린 물방울 꼴
  const body = new THREE.Group();
  body.position.set(0, HIP + 0.02, 0);
  core.add(body);
  add(sph(1, 22, 14).scale(0.028, 0.026, 0.046), GREY, body, '몸');
  add(sph(1, 16, 12).scale(0.022, 0.02, 0.03).translate(0, -0.006, 0.02), WHITE, body, '가슴');
  for (const s of [-1, 1]) {
    const w = add(sph(1, 14, 10).scale(0.008, 0.022, 0.044), DARK, body, '날개 끝');
    w.position.set(s * 0.024, 0.004, -0.012);
    w.rotation.x = 0.15;
  }
  add(new THREE.ConeGeometry(0.016, 0.03, 8).rotateX(-PI / 2).scale(1, 0.4, 1).translate(0, 0.004, -0.058), GREY, body, '꽁지');
  // 목: 마디 셋으로 S 자 (공격 때 쭉 펴짐)
  const necks = [];
  let parent = body;
  const NECK = [[0, 0.016, 0.03], [0, 0.021, 0.004], [0, 0.021, 0.002]];
  for (const [i, p] of NECK.entries()) {
    const g = new THREE.Group();
    g.position.set(...p);
    parent.add(g);
    add(new THREE.CylinderGeometry(0.0085 - i * 0.0012, 0.0105 - i * 0.0012, 0.024, 10).translate(0, 0.012, 0), i ? WHITE : GREY, g, '목');
    necks.push(g);
    parent = g;
  }
  const head = new THREE.Group();
  head.position.set(0, 0.028, 0);
  parent.add(head);
  add(sph(1, 18, 14).scale(...HEAD.r), WHITE, head, '머리');
  add(new THREE.ConeGeometry(0.0055, 0.05, 10).rotateX(PI / 2).translate(0, -0.002, 0.04), BEAK, head, '부리');
  const crest = add(new THREE.BoxGeometry(0.002, 0.003, 0.03).translate(0, 0, -0.015), DARK, head, '댕기', 0.001);
  crest.position.set(0, 0.012, -0.008);
  crest.rotation.x = -0.4;
  add(new THREE.BoxGeometry(0.006, 0.004, 0.02).translate(0, 0, 0), DARK, head, '눈썹줄', 0.001).position.set(0, 0.011, 0.004);
  C.makeFace({ parent: head, ...HEAD }, { eye: 0.013, gap: 0.0088, y: 0.003, mouthY: -0.009, mouthW: 0.001, blush: [0.01, -0.004, 0.007] });
  // 다리: 가늘고 긴 두 다리, 앞으로 벌린 발가락
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.012, HIP + 0.01, 0);
    core.add(g);
    add(new THREE.CylinderGeometry(0.0022, 0.0022, HIP + 0.01, 6).translate(0, -(HIP + 0.01) / 2, 0), LEG, g, '다리', 0.001);
    for (const a of [-0.5, 0, 0.5]) {
      const toe = add(new THREE.BoxGeometry(0.002, 0.0015, 0.016).translate(0, 0, 0.008), LEG, g, '발가락', 0.0008);
      toe.position.set(0, -(HIP + 0.01), 0);
      toe.rotation.y = a;
    }
    return g;
  });

  hooks.lie = 0.04;
  hooks.topY = TOP;
  hooks.sweatAt = [0.02, 0.16, 0.03];
  hooks.breath = 2.2;
  const feather = new THREE.BoxGeometry(0.012, 0.001, 0.005);
  hooks.hitFx = () => C.chips(feather, [GREY, WHITE], body, 0, 5, 0.3);
  hooks.dieFx = () => C.chips(feather, [GREY, WHITE, DARK], body, 0, 9, 0.3);

  hooks.pose = (P, { state, u, t, once }) => {
    P.neck = 0; P.stab = 0; P.step = 0; P.aim = 0; // 목 움츠림(+)·펴기(−) · 부리 앞으로 쭉 · 걸음 · 고개를 들어 부리를 앞으로 겨눔
    if (state === 'idle') {
      // 꼿꼿이 서서 고개만 갸웃
      P.tilt = Math.sin(t * 0.9) * 0.25;
      return false;
    }
    if (state === 'walk') {
      P.step = u * 1.3;
      P.y = Math.abs(Math.sin(P.step * PI)) * 0.004;
      P.neck = 0.2 * Math.sin(P.step * PI * 2); // 걸을 때 목을 앞뒤로 까딱
      return true;
    }
    if (state === 'fish') {
      // 고개를 숙여 노려봄 → 콕 (0.9) → 쳐들어 꿀꺽 → 뿌듯
      const look = smooth(seg(u, 0, 0.6));
      const peck = seg(u, 0.8, 1.0);
      const up = smooth(seg(u, 1.2, 1.6));
      P.neck = 0.4 * look * (1 - peck);
      P.dip = lerp(0.6 * look, 1.4, peck) * (1 - up);
      if (once('splash', 1.0)) C.puffs(core, 0.0, 3, { size: 0.6, spread: 0.02, rise: 0.02 });
      if (u > 1.6 && u < 2.2) { P.gulp = Math.sin(seg(u, 1.6, 2.2) * PI * 3); P.eyes = 'happy'; }
      return true;
    }
    if (state === 'attack') {
      const pull = smooth(seg(u, 0, 0.3));
      const go = seg(u, 0.3, 0.47);
      const back = smooth(seg(u, 0.7, 1.15));
      P.eyes = 'angry';
      P.neck = 0.6 * pull * (1 - go);
      P.stab = smooth(go) * (1 - back);
      P.z = -0.01 * pull * (1 - go) + 0.012 * P.stab;
      if (u >= 0.47 && u < 0.7) P.rz = Math.sin(u * 60) * 0.03;
      return true;
    }
    if (state === 'skill') {
      // 긴 부리: 목을 S 자로 깊이 접어 뒤로 당기며 겨눔 (부르르) → 닿는 순간(1.1초) 목과 부리를 앞으로 쭉 내리꽂듯 찌름 → 잠깐 버티다 천천히 목을 되돌림
      const HIT = 1.1;
      const pull = smooth(seg(u, 0, 0.6));
      const go = seg(u, 0.95, HIT);
      const back = smooth(seg(u, 1.55, 2.4));
      const sh = smooth(seg(u, 0.5, 0.65)) * (1 - go); // 겨누며 부르르
      P.eyes = 'angry';
      P.neck = 1.0 * pull * (1 - go);
      P.stab = 1.05 * smooth(go) * (1 - back);
      P.dip = 0.1 * smooth(go) * (1 - back); // 앞쪽 살짝 아래로 꽂듯
      P.aim = 1.15 * smooth(go) * (1 - back); // 목이 앞으로 누워도 부리는 땅이 아닌 앞을 향해 곧게
      P.z = -0.016 * pull * (1 - go) + 0.016 * P.stab;
      P.rx = -0.08 * pull * (1 - go) + 0.06 * P.stab; // 뒤로 젖혔다가 앞으로 숙이며 찌름
      P.rz = Math.sin(u * 55) * 0.025 * sh;
      P.tilt = Math.sin(u * 70) * 0.06 * sh;
      if (u >= HIT && u < 1.4) P.rz = Math.sin(u * 60) * 0.03 * (1 - seg(u, HIT, 1.4)); // 꽂힌 부리가 파르르
      if (once('stab', HIT)) C.puffs(head, 0.0, 3, { size: 0.5, spread: 0.015, rise: 0.02 }); // 찌른 자리에 바람 몽글
      return true;
    }
    return false;
  };

  hooks.apply = (P) => {
    // 목: 움츠리면 마디가 더 꺾이고, 찌르면 앞으로 눕듯 쭉 펴진다
    const n = P.neck, s = P.stab, d = P.dip ?? 0;
    necks[0].rotation.x = 0.35 + 0.35 * n + 1.0 * s + 0.5 * d;
    necks[1].rotation.x = -0.6 - 0.5 * n + 0.5 * s + 0.4 * d;
    necks[2].rotation.x = 0.1 + 0.3 * n - 0.1 * s + 0.4 * d;
    head.rotation.set(-0.2 * s - 0.3 * d + 0.25 - P.aim, 0, P.tilt ?? 0);
    head.scale.setScalar(1 + 0.06 * (P.gulp ?? 0));
    for (const [i, g] of legs.entries()) {
      const k = P.step ? Math.sin(P.step * PI + i * PI) : 0;
      g.rotation.x = 0.35 * k;
      g.rotation.z = (i ? -1 : 1) * 0.4 * P.limp;
    }
  };

  return C.api;
}
