// 버섯 지우개: 깊은 숲 어귀(Lv22~)에 사는 버섯 모양 지우개. 하얀 지우개 몸통에 파란 종이 띠, 머리에는 하얀 점박이 빨간 버섯 갓
// 걸을 때 통통 튄다. 특기: 갓을 흔들어 포자를 퐁퐁 · 공격: 폴짝 뛰어 갓으로 쿵! 박고 포자가 확 퍼짐 (0.47초에 닿음)
// 맞으면 지우개 가루가 날린다. 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, wobble, bounce, lerp } from './forestkit.js';

export const BEOSEOT_MOTIONS = {
  walk: { label: '걷기 (통통)', loop: true },
  spore: { label: '포자 퐁퐁', dur: 2.4 },
  attack: { label: '공격 (갓 박치기)', dur: 1.4 },
  skill: { label: '스킬 (포자 구름)', dur: 1.9 }, // 1.0초에 쿵 (게임에선 높이 뛰는 건 plaza 가 띄움 · monskill.js SKILL_HIT)
};

const TOP = 0.1;
const STEM = [0.056, 0.058, 0.048]; // 지우개 몸통 너비·높이·두께
const CAP_Y = 0.056; // 갓 밑면 높이

export function createBeoseot({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '버섯 지우개', motions: BEOSEOT_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const ERASER = mat('#f6f1e6', 0.95);
  const SLEEVE = mat('#3d7bd9', 0.6);
  const STRIPE = mat('#ffffff', 0.6);
  const CAP = mat('#e5544b', 0.55);
  const SPOT = mat('#fff8ee', 0.8);
  const GILL = mat('#f1dcbc', 0.95);
  const SPORE = new THREE.MeshStandardMaterial({ color: '#e9f59a', roughness: 1, emissive: '#55601a' });

  // 지우개 몸통 (모서리가 둥근 네모) + 아래쪽에 두른 종이 띠
  add(new RoundedBoxGeometry(...STEM, 4, 0.013).translate(0, STEM[1] / 2, 0), ERASER, core, '몸');
  add(new RoundedBoxGeometry(STEM[0] + 0.004, 0.021, STEM[2] + 0.004, 2, 0.004).translate(0, 0.0125, 0), SLEEVE, core, '종이띠');
  add(new THREE.BoxGeometry(STEM[0] + 0.0045, 0.003, STEM[2] + 0.0045).translate(0, 0.0125, 0), STRIPE, core, '띠줄', 0.001);
  // 얼굴: 평평한 앞면 (아주 큰 타원으로 겉면을 흉내)
  const BIG = 5;
  const FACE = { parent: core, c: [0, 0.04, STEM[2] / 2 - BIG], r: [BIG, BIG, BIG] };
  C.makeFace(FACE, { eye: 0.018, gap: 0.0125, y: 0.039, mouthY: 0.0285, mouthW: 0.011, blush: [0.019, 0.034, 0.011] });

  // 갓 (출렁·기울기): 가장자리가 말린 빨간 종 모양 + 하얀 점박이 + 밑면 주름
  const cap = new THREE.Group();
  cap.position.y = CAP_Y;
  core.add(cap);
  // 갓 옆모습 (반지름 r, 높이 y): 가장자리가 안으로 도톰하게 말린 둥근 종 모양. 아래 → 위 차례 (면이 바깥을 보게)
  const CAP_R = 0.056;
  const capBody = new THREE.Group(); // 갓 겉모양 묶음: 옆으로 살짝 줄여 얼굴이 가려지지 않게
  capBody.scale.set(0.94, 1, 0.94);
  cap.add(capBody);
  const PROFILE = [[0.044, -0.0055], [0.049, -0.0062], [0.0535, -0.0042], [0.0562, 0.0005], [0.057, 0.0065], [0.0556, 0.0135],
    [0.0515, 0.021], [0.045, 0.0285], [0.036, 0.0348], [0.0255, 0.0395], [0.0135, 0.0425], [0, 0.0435]];
  add(new THREE.LatheGeometry(PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 40), CAP, capBody, '갓', 0.0016);
  // 밑면: 몸통에서 말린 가장자리까지 살짝 오목한 크림색 판 (안 → 밖 차례라 면이 아래를 봄)
  const UNDER = [[0.022, 0.0035], [0.03, 0.002], [0.038, -0.0012], [0.044, -0.0055]];
  add(new THREE.LatheGeometry(UNDER.map(([r, y]) => new THREE.Vector2(r, y)), 40), GILL, capBody, '갓밑', 0.0008);
  // 주름: 밑면을 따라 몸통에서 바깥으로 뻗은 얇은 결
  const RIB = mat('#dcc196', 0.95);
  const ribs = [];
  for (let k = 0; k < 30; k++) {
    const a = (k / 30) * PI * 2;
    const g = new THREE.BoxGeometry(0.0011, 0.0024, 0.021).rotateX(0.39) // 밑면 기울기를 따라 바깥쪽이 낮게
      .translate(0, -0.0017, 0.033); // 몸통 둘레 r 0.0225 ~ 가장자리 r 0.0435, 밑면에서 살짝 내려옴
    g.rotateY(a);
    ribs.push(g);
  }
  add(mergeGeometries(ribs), RIB, capBody, '갓주름', 0);
  // 점박이: 갓 겉면을 따라 붙인 납작한 하얀 점. 꼭대기에 큰 점 하나, 둘레로 갈수록 작게 (크기·자리를 조금씩 어긋나게)
  const prof = PROFILE.slice(4).reverse(); // 꼭대기 → 가장자리 (말린 아랫부분은 빼고)
  const lens = [0];
  for (let k = 1; k < prof.length; k++) lens.push(lens[k - 1] + Math.hypot(prof[k][0] - prof[k - 1][0], prof[k][1] - prof[k - 1][1]));
  const onCap = (t) => { // t 0 꼭대기 ~ 1 가장자리: 겉면의 (반지름, 높이, 겉면 기울기)
    const L = t * lens[lens.length - 1];
    let k = 1;
    while (k < lens.length - 1 && lens[k] < L) k++;
    const q = (L - lens[k - 1]) / (lens[k] - lens[k - 1]);
    const [r0, y0] = prof[k - 1], [r1, y1] = prof[k];
    return { r: lerp(r0, r1, q), y: lerp(y0, y1, q), dr: r1 - r0, dy: y1 - y0 };
  };
  const spotGeo = new THREE.SphereGeometry(1, 16, 8);
  const spots = [[0.05, 0.4, 0.0135], [0.36, 0.25, 0.0105], [0.4, 1.45, 0.0088], [0.33, 2.55, 0.0112], [0.42, 3.7, 0.0092], [0.35, 4.9, 0.0102],
    [0.66, 0.85, 0.0074], [0.7, 1.95, 0.0082], [0.63, 3.1, 0.0068], [0.71, 4.25, 0.0078], [0.66, 5.45, 0.007],
    [0.86, 0.15, 0.0052], [0.88, 2.4, 0.0056], [0.85, 3.65, 0.005], [0.87, 5.0, 0.0054]];
  for (const [t, ph, r] of spots) { // t: 꼭대기에서 가장자리까지 · ph: 둘레 각
    const c = onCap(t);
    const nr = new THREE.Vector2(c.dy, -c.dr).normalize(); // 옆모습에서 겉면에 수직인 방향 (바깥·위)
    const n = new THREE.Vector3(nr.x * Math.sin(ph), nr.y, nr.x * Math.cos(ph)).normalize();
    const o = add(spotGeo, SPOT, capBody, '점', 0.0011);
    o.position.set(c.r * Math.sin(ph), c.y, c.r * Math.cos(ph)).addScaledVector(n, -0.0008);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    o.scale.set(r, r * 0.26, r * (0.9 + 0.2 * ((ph * 7) % 1))); // 동그라미를 조금씩 찌그러뜨려 손으로 그린 느낌
  }

  hooks.lie = 0.03;
  hooks.topY = TOP;
  hooks.sweatAt = [0.032, 0.05, 0.02];
  hooks.bangX = 0.05;
  hooks.angerX = -0.05;
  const crumbGeo = new THREE.BoxGeometry(0.006, 0.004, 0.005);
  const sporeGeo = new THREE.SphereGeometry(0.0032, 6, 5);
  hooks.hitFx = () => C.chips(crumbGeo, [ERASER, ERASER, SLEEVE], core, 0.03, 5);
  hooks.dieFx = () => { C.chips(crumbGeo, [ERASER, CAP, SPOT], core, 0.05, 7); sporeBurst(10); };

  // 포자: 갓 가장자리 둘레에서 천천히 떠오름
  const sporeAt = (spread = 1) => {
    const a = Math.random() * PI * 2;
    return C.at(cap, Math.cos(a) * CAP_R * 0.9 * spread, 0.004 + Math.random() * 0.02, Math.sin(a) * CAP_R * 0.9 * spread);
  };
  const sporeOne = (v) => C.drift(sporeGeo, SPORE, sporeAt(), { life: 1.6 + Math.random() * 0.6, size: 0.8 + Math.random() * 0.6, v });
  function sporeBurst(n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI * 2;
      sporeOne(new THREE.Vector3(Math.cos(a) * 0.12, 0.04 + Math.random() * 0.06, Math.sin(a) * 0.12));
    }
  }
  let sporeClock = 0;
  let landF = 0; // 걷기: 지난 장면의 박자 (땅에 닿는 순간을 찾음)

  hooks.pose = (P, { state, u, t, dt, once }) => {
    P.cx = 0; P.cz = 0; P.cy = 0; P.cs = 1; // 갓 기울기·들썩·크기
    // 어느 동작이든 갓 가장자리에서 포자가 살짝씩 날림 (every 초마다 한 알)
    const trickle = (every) => { sporeClock += dt; if (sporeClock > every) { sporeClock = 0; sporeOne(); } };
    if (state === 'idle') {
      // 갓이 살랑살랑, 가끔 몸을 좌우로 갸웃
      P.cz = Math.sin(t * 1.6) * 0.05;
      P.cx = Math.sin(t * 1.1) * 0.03;
      const c = t % 7;
      if (c > 4 && c < 5.2) P.rz = Math.sin(seg(c, 4, 5.2) * PI * 2) * 0.08;
      trickle(0.7);
      return false;
    }
    if (state === 'walk') {
      // 통! 통! 크게 찌부러졌다 늘어나며 튀어 다님 (갓은 한 박자 늦게 출렁)
      const ph = u * 2.2;
      const f = ph % 1;
      const air = Math.sin(f * PI);
      P.y = air * 0.03;
      const near = Math.min(f, 1 - f); // 땅에 닿는 순간까지 남은 거리 (앞뒤 모두)
      const land = near < 0.14 ? Math.cos((near / 0.14) * PI / 2) ** 2 : 0; // 닿기 직전부터 찌부가 차올랐다 풀림 (닿는 순간 툭 찌그러지지 않게)
      P.sy *= 1 - 0.22 * land + 0.1 * air;
      P.sxz *= 1 + 0.12 * land - 0.03 * air;
      P.rx = 0.08 * air;
      P.cx = -0.15 * Math.sin((f - 0.15) * PI * 2);
      P.cy = -0.006 * land;
      if (f < landF) { sporeOne(); sporeOne(); } // 통! 닿을 때마다 두 알 폴폴
      landF = f;
      trickle(0.5);
      return true;
    }
    if (state === 'spore') {
      // 웅크림 → 갓을 부르르 흔들어 포자를 퐁퐁 (눈 질끈) → 에취! 하고 통 튀어 마무리
      const crouch = smooth(seg(u, 0, 0.25)) * (1 - smooth(seg(u, 1.6, 1.8)));
      P.sy *= 1 - 0.1 * crouch;
      P.sxz *= 1 + 0.05 * crouch;
      if (u > 0.3 && u < 1.6) {
        const e = smooth(seg(u, 0.3, 0.42)) * (1 - smooth(seg(u, 1.45, 1.6))); // 흔들기는 살며시 시작해 살며시 멎음
        P.cz = Math.sin(u * 32) * 0.16 * e;
        P.cx = Math.sin(u * 23) * 0.08 * e;
        P.eyes = 'closed';
        P.mouth = 'cat';
        sporeClock += dt;
        if (sporeClock > 0.07) { sporeClock = 0; sporeOne(); }
      }
      if (u >= 1.55 && u < 1.8) { // 에… 하고 숨을 들이켜며 뒤로 젖힘
        P.rx = -0.14 * smooth(seg(u, 1.55, 1.8));
        P.eyes = 'squint';
        P.mouth = 'o';
      }
      if (u >= 1.8) {
        const k = u - 1.8;
        P.rx = -0.14 * (1 - smooth(seg(k, 0, 0.05))) + 0.22 * bounce(k, 6, 16); // 취! 하고 앞으로 꾸벅 (젖힌 자세에서 이어서)
        const w = bounce(u - 1.8, 6, 22); // 0에서 시작해 쭉 늘었다 출렁 (첫 장면에 툭 늘어나지 않게)
        P.sy *= 1 + 0.15 * w;
        P.sxz *= 1 - 0.07 * w;
        P.y = Math.max(0, Math.sin(seg(u, 1.8, 2.1) * PI)) * 0.02;
        P.cy = 0.008 * Math.max(0, w);
        P.eyes = 'happy';
        P.mouth = 'o';
        if (once('achoo', 1.8)) sporeBurst(6);
      }
      return true;
    }
    if (state === 'attack') {
      // 웅크림 → 폴짝 앞으로 → 갓으로 쿵!(0.47초에 닿음) 포자가 확 → 다시 똑바로
      const crouch = smooth(seg(u, 0, 0.28));
      const jump = seg(u, 0.28, 0.47);
      const back = smooth(seg(u, 0.6, 1.0));
      P.sy *= 1 - 0.2 * crouch * (1 - jump);
      P.sxz *= 1 + 0.1 * crouch * (1 - jump);
      P.eyes = 'squint';
      P.mouth = 'grit';
      if (u >= 0.28) {
        P.z = lerp(0.04 * jump, 0, back);
        P.rx = lerp(0.8 * jump * jump, 0, back);
        P.cx = lerp(0.25 * jump, 0, back);
        // 앞으로 숙인 만큼 몸을 들어 올림: 몸통 앞 모서리가 땅에 닿고 갓 가장자리가 땅을 쿵 (땅속으로 파고들지 않게)
        P.y = Math.sin(jump * PI) * 0.035 * (1 - back) + 0.024 * Math.sin(P.rx);
      }
      if (u >= 0.47) { const w = wobble(u - 0.47, 8, 30); P.cs = 1 + 0.12 * w; P.cy = -0.006 * w; } // 쿵 출렁은 끊지 않고 저절로 잦아들게
      if (once('slam', 0.47)) { sporeBurst(9); C.puffs(cap, 0.01, 4, { size: 0.9, spread: 0.03, rise: 0.02 }); }
      if (u > 0.6) { P.eyes = 'angry'; P.mouth = 'frown'; }
      if (u < 0.47) trickle(0.18); // 웅크리고 뛰는 동안 갓에서 폴폴
      else if (u > 0.8) trickle(0.5);
      return true;
    }
    if (state === 'skill') {
      // 포자 구름: 꾹 웅크림 → 쭉 늘어나며 높이 뛰어 공중에서 갓을 빙글 돌려 포자를 흩뿌림 → 1.0초에 쿵! 포자 구름이 확 → 부르르 털고 뿌듯
      const HIT = 1.0;
      const crouch = smooth(seg(u, 0, 0.28)) * (1 - smooth(seg(u, 0.28, 0.36)));
      const air = u < HIT ? smooth(seg(u, 0.28, 0.4)) * (1 - smooth(seg(u, 0.86, 0.97))) : 0;
      const brace = u < HIT ? smooth(seg(u, 0.86, 0.97)) : 0; // 떨어지기 직전 갓을 움츠림
      P.sy *= 1 - 0.22 * crouch + 0.12 * air - 0.06 * brace;
      P.sxz *= 1 + 0.12 * crouch - 0.05 * air + 0.03 * brace;
      P.y = 0.004 * air;
      P.ry = PI * 2 * smooth(seg(u, 0.38, 0.88)); // 공중에서 빙글
      P.cy = 0.008 * air - 0.004 * brace;
      P.cz = Math.sin(u * 30) * 0.12 * air;
      if (u > 0.4 && u < 0.9) { sporeClock += dt; if (sporeClock > 0.05) { sporeClock = 0; sporeOne(new THREE.Vector3((Math.random() - 0.5) * 0.15, -0.02, (Math.random() - 0.5) * 0.15)); } }
      P.eyes = u < HIT ? 'squint' : 'closed';
      P.mouth = u < HIT ? 'grit' : 'cat';
      if (u >= HIT) {
        const k = u - HIT, w = wobble(k, 6, 24);
        P.sy *= 1 - 0.28 * w; P.sxz *= 1 + 0.15 * w;
        P.cs = 1 + 0.15 * w; P.cy = -0.008 * w;
        if (k > 0.35 && k < 0.75) { const e = Math.sin(seg(k, 0.35, 0.75) * PI); P.cz = Math.sin(k * 40) * 0.14 * e; P.rz = Math.sin(k * 40) * 0.04 * e; } // 부르르
        if (k > 0.75) { P.eyes = 'happy'; P.mouth = 'o'; }
      }
      if (once('slam', HIT)) { sporeBurst(18); C.puffs(cap, 0.0, 7, { size: 1.1, spread: 0.04, rise: 0.02 }); }
      return true;
    }
    if (state === 'hit') { P.cx = -0.3 * wobble(u, 5, 20); P.cy = 0.01 * Math.exp(-6 * u); if (once('hitSpore', 0)) sporeBurst(4); trickle(0.3); }
    if (state === 'die') { P.cx = -0.4 * smooth(seg(u, 0.15, 0.55)); if (once('fallSpore', 0.55)) sporeBurst(4); if (u < 1.3) trickle(0.25); }
    if (state === 'notice') { if (once('jumpSpore', 0.5)) sporeBurst(3); trickle(0.4); } // 폴짝 내려앉을 때 퐁
    if (state === 'angry') { if (u > 0.14 && u < 0.85) trickle(0.08); else trickle(0.4); } // 부르르 떨면 포자가 자꾸 떨어짐
    if (state === 'spawn') trickle(0.3);
    return false;
  };

  hooks.apply = (P) => {
    cap.rotation.set(P.cx, 0, P.cz);
    cap.position.y = CAP_Y + P.cy;
    cap.scale.set(P.cs, 1 / P.cs, P.cs);
  };

  return C.api;
}
