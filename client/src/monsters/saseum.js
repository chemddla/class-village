// 큰 사슴벌레: 깊은 숲 반딧불 숲속(Lv34~)에 사는 반들반들한 사슴벌레. 단단한 등딱지와 머리 앞의 커다란 집게 둘, 다리 여섯
// 특기: 앞을 번쩍 들고 집게를 딱딱딱 · 공격: 집게를 벌리고 덤벼 집은 뒤 고개를 휙 쳐들어 던짐 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp, keys } from './forestkit.js';

export const SASEUM_MOTIONS = {
  walk: { label: '걷기 (사각사각)', loop: true },
  clack: { label: '집게 딱딱딱', dur: 2.2 },
  attack: { label: '공격 (집어 던지기)', dur: 1.5 },
  skill: { label: '스킬 (집어 던지기)', dur: 2.1 }, // 0.8초에 콱 집음 (monskill.js SKILL_HIT)
};

const TOP = 0.075;

export function createSaseum({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '큰 사슴벌레', motions: SASEUM_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const SHELL = mat('#4f4546', 0.18); // 윤곽선(짙은 갈색)보다 살짝 밝은 숯빛 검정: 너무 까마면 윤곽선이 묻힘 // 반들반들한 검정 (넓적사슴벌레)
  const SHELL2 = mat('#382f30', 0.28);
  const JAW = mat('#554a4b', 0.2);
  const LEG = mat('#3b3233', 0.4);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 등딱지(뒤) · 앞가슴 방패 · 머리 (집게·얼굴)
  add(sph(1, 24, 16).scale(0.036, 0.023, 0.048).translate(0, 0.03, -0.022), SHELL, core, '등딱지');
  { // 등줄: 등딱지 곡면을 따라 앞뒤로 (곧은 막대처럼 등딱지 밖으로 삐져나오지 않게)
    const pts = [];
    for (let k = 0; k <= 12; k++) { const z = lerp(0.018, -0.062, k / 12); pts.push(new THREE.Vector3(0, 0.03 + 0.023 * Math.sqrt(Math.max(0, 1 - ((z + 0.022) / 0.048) ** 2)) - 0.0002, z)); }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0009, 5), SHELL2, core, '등줄').userData.noOutline = true;
  }
  { // 윤기: 등딱지 양쪽 어깨에 길게, 앞가슴에 짧게 비치는 빛 (멀리서도 어두운 덩어리가 아니라 반들반들한 딱정벌레로 보이게)
    const SHINE = mat('#a89c9c', 0.1);
    const shine = (c, r, a0, a1, z0, z1) => { // 타원 몸(c 가운데, r 반지름) 겉을 따라 a: 옆으로 기운 각 · z: 앞뒤(-1~1) 로 잘라 낸 얇은 조각
      const g = new THREE.PlaneGeometry(1, 1, 3, 6), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) {
        const v = P.getY(i) * 2, w = Math.sqrt(1 - v * v); // 끝이 둥글게 가늘어진다
        const a = (a0 + a1) / 2 + P.getX(i) * (a1 - a0) * w, z = lerp(z0, z1, (v + 1) / 2), k = Math.sqrt(1 - z * z);
        P.setXYZ(i, c[0] + Math.sin(a) * k * r[0] * 1.012, c[1] + Math.cos(a) * k * r[1] * 1.012, c[2] + z * r[2]);
      }
      g.computeVertexNormals();
      const m = add(g, SHINE, core, '윤기');
      m.userData.noOutline = true;
      SHINE.side = THREE.DoubleSide; // 왼쪽 조각은 감기는 방향이 거꾸로다
    };
    for (const s of [-1, 1]) shine([0, 0.03, -0.022], [0.036, 0.023, 0.048], s * 0.5, s * 0.68, -0.55, 0.45);
    shine([0, 0.032, 0.025], [0.037, 0.017, 0.019], 0.45, 0.8, -0.1, 0.45);
  }
  add(sph(1, 24, 14).scale(0.037, 0.017, 0.019).translate(0, 0.032, 0.025), SHELL, core, '앞가슴'); // 등딱지만큼 넓적·납작
  const head = new THREE.Group(); // 고개 (집어 던질 때 휙)
  head.position.set(0, 0.03, 0.04);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.002, 0.012], r: [0.03, 0.014, 0.017] }; // 넓적한 머리
  add(sph(1, 20, 14).scale(...HEAD.r).translate(...HEAD.c), SHELL, head, '머리');
  C.makeFace(HEAD, { eye: 0.02, gap: 0.0125, y: 0.006, sclera: 0.72, mouthY: -0.006, mouthW: 0.009, blush: [0.019, -0.001, 0.008] });
  // 집게: 머리 앞 양옆에서 나와 앞·위로 뻗다가 끝이 안쪽으로 휘어 마주봄 (눈을 가리지 않게 눈 아래에서 나옴)
  // 뿌리는 굵고 끝으로 갈수록 가늘어져 뾰족, 안쪽에 톱니 둘
  const jaws = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.021, 0.0, 0.019); // 넓적한 머리 앞 모서리
    g.scale.setScalar(1.5); // 큰 사슴벌레답게 큼직한 집게
    g.rotation.x = 0.05; // 거의 앞을 봄 (위로 치켜들지 않게)
    head.add(g);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * 0.01, 0.002, 0.013), new THREE.Vector3(s * 0.011, 0.005, 0.027), new THREE.Vector3(s * 0.004, 0.007, 0.038), // 끝만 살짝 안쪽으로 휨 (끝끼리 맞닿지 않고 틈이 보이게) // 앞으로 뻗다가 끝이 안쪽으로 크게 휘어 마주봄
    ]);
    const tube = new THREE.TubeGeometry(curve, 20, 1, 8);
    { // 뿌리 굵고 끝 가늘게: 고리마다 반지름을 줄임
      const P = tube.attributes.position, n = 21, ring = 9;
      const c = new THREE.Vector3(), v = new THREE.Vector3();
      for (let i = 0; i < n; i++) {
        curve.getPointAt(i / (n - 1), c);
        const r = lerp(0.0042, 0.0013, (i / (n - 1)) ** 1.2);
        for (let j = 0; j < ring; j++) { const k = i * ring + j; v.fromBufferAttribute(P, k).sub(c).multiplyScalar(r).add(c); P.setXYZ(k, v.x, v.y, v.z); }
      }
      tube.computeVertexNormals();
    }
    add(tube, JAW, g, '집게', 0.0009);
    const end = curve.getPointAt(1), dir = curve.getTangentAt(1);
    const tip = add(new THREE.ConeGeometry(0.0012, 0.004, 6).translate(0, 0.002, 0), JAW, g, '집게끝', 0.0007);
    tip.position.copy(end);
    tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    // 안쪽 톱날: 뿌리 쪽 큰 이빨 하나 + 그 뒤로 끝까지 크고 작은 톱니가 번갈아 촘촘히 (톱처럼)
    const up = new THREE.Vector3(0, 1, 0), Y = new THREE.Vector3(0, 1, 0);
    const teeth = [[0.27, 0.0072, 0.0016]];
    for (let k = 0, t = 0.37; t < 0.88; k++, t += 0.065) teeth.push([t, k % 2 ? 0.0026 : 0.0036, 0.0011]);
    for (const [t, sz, rad] of teeth) {
      const p = curve.getPointAt(t), tan = curve.getTangentAt(t);
      const inward = new THREE.Vector3().crossVectors(up, tan).normalize().multiplyScalar(-s); // 가운데(마주 보는 쪽)
      const r = lerp(0.0042, 0.0013, t ** 1.2); // 그 자리 집게 굵기
      const tooth = add(new THREE.ConeGeometry(rad, sz, 4).translate(0, sz / 2, 0), JAW, g, '톱니', 0.0004);
      tooth.position.copy(p).addScaledVector(inward, r * 0.7);
      tooth.quaternion.setFromUnitVectors(Y, inward.clone().addScaledVector(tan, 0.25).normalize()); // 살짝 앞(끝 쪽)으로 누운 톱날
    }
    return { g, s };
  });
  // 더듬이 둘: 머리 옆(눈 바깥)에서 옆으로 뻗다가 팔꿈치처럼 꺾여 안쪽으로, 끝에 빗살 같은 작은 마디 셋
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.022, 0.006, 0.018), new THREE.Vector3(s * 0.031, 0.008, 0.02), new THREE.Vector3(s * 0.039, 0.009, 0.024), // 옆으로 쭉
      new THREE.Vector3(s * 0.039, 0.009, 0.032), new THREE.Vector3(s * 0.034, 0.008, 0.038), // 팔꿈치에서 안쪽(앞·가운데)으로 꺾임
    ], false, 'catmullrom', 0.2);
    add(new THREE.TubeGeometry(curve, 16, 0.0009, 5), LEG, head, '더듬이', 0.0006);
    for (let k = 0; k < 3; k++) { // 끝 빗살 마디
      const p = curve.getPointAt(0.78 + k * 0.1);
      const seg = add(sph(1, 8, 6).scale(0.0026, 0.0011, 0.0013), LEG, head, '더듬이', 0.0005);
      seg.position.copy(p); seg.position.x += s * 0.0014;
    }
  }
  // 다리 여섯: 몸 옆에서 넓적다리가 옆으로 뻗고 무릎에서 꺾여 정강이가 땅으로 (세 개씩 번갈아 사각사각)
  const legs = [];
  for (const s of [-1, 1]) [0.022, -0.004, -0.03].forEach((z, i) => {
    const g = new THREE.Group();
    g.position.set(s * 0.028, 0.024, z);
    core.add(g);
    add(new THREE.CapsuleGeometry(0.0021, 0.014, 3, 6).translate(0, -0.008, 0), LEG, g, '다리', 0.0009); // 넓적다리: 짧게
    const shin = new THREE.Group();
    shin.position.y = -0.017;
    shin.rotation.z = -s * 1.95; // 정강이는 살짝 바깥으로 벌어지며 땅을 짚음
    g.add(shin);
    add(new THREE.CapsuleGeometry(0.0016, 0.021, 3, 6).translate(0, -0.0115, 0), LEG, shin, '다리', 0.0008);
    // 발: 정강이 끝에서 바깥으로 길게 뻗어 땅을 짚는 마디 + 끝에 작은 갈고리 발톱
    const foot = new THREE.Group();
    foot.position.y = -0.024; foot.rotation.z = s * 1.75; // 땅 위로 거의 눕혀 바깥으로 뻗음
    shin.add(foot);
    add(new THREE.CapsuleGeometry(0.0006, 0.0095, 3, 5).translate(0, -0.0054, 0), LEG, foot, '발', 0.0005); // 발: 가늘게
    const claw = add(new THREE.ConeGeometry(0.0006, 0.0026, 5).translate(0, -0.0013, 0), LEG, foot, '발톱', 0.0004);
    claw.position.y = -0.0115; claw.rotation.z = -s * 1.1; // 끝이 땅을 콕 찍듯 아래로
    const base = 0;
    g.rotation.set(0, -s * (1 - i) * 0.6, s * 1.5); // 넓적다리는 거의 옆으로 눕혀 길게 보이게, 앞다리는 앞으로·뒷다리는 뒤로
    legs.push({ g, s, i, base });
  });

  hooks.lie = 0.03;
  hooks.topY = TOP;
  hooks.sweatAt = [0.03, 0.05, 0.02];
  const bit = new THREE.SphereGeometry(1, 6, 5).scale(0.004, 0.002, 0.004);
  hooks.hitFx = () => C.chips(bit, [SHELL, SHELL2], core, 0.04, 4);
  hooks.dieFx = () => C.chips(bit, [SHELL, JAW], core, 0.03, 7);
  const clackFx = () => C.puffs(head, 0.004, 2, { size: 0.45, spread: 0.02, rise: 0.04 });

  hooks.pose = (P, { state, u, t, once }) => {
    P.jaw = 0.25; P.hx = 0; P.gait = 0; // 집게 벌림 · 고개 · 걸음 세기(0~1, 바뀔 때 부드럽게 섞임)
    if (state === 'idle') {
      // 집게를 천천히 벌렸다 오므림, 더듬듯 고개 끄덕
      P.jaw = 0.25 + 0.15 * Math.sin(t * 1.4);
      P.hx = Math.sin(t * 0.9) * 0.06;
      return false;
    }
    if (state === 'walk') {
      // 다리 여섯으로 사각사각 (세 개씩 번갈아), 몸이 살짝 좌우로
      P.gait = 1;
      P.rz = Math.sin(u * 4 * PI) * 0.03;
      P.y = Math.abs(Math.sin(u * 4 * PI)) * 0.002;
      return true;
    }
    if (state === 'clack') {
      // 앞을 번쩍 들고 집게를 딱딱딱 → 내려와서 뿌듯
      const lift = smooth(seg(u, 0, 0.3)) * (1 - smooth(seg(u, 1.6, 1.9)));
      P.rx = -0.4 * lift;
      P.y = 0.006 * lift;
      P.jaw = 0.25 + 0.5 * lift;
      for (const [a, k] of [[0.5, 'c1'], [0.85, 'c2'], [1.2, 'c3']]) {
        if (u > a && u < a + 0.2) P.jaw = lerp(0.75, -0.15, Math.sin(seg(u, a, a + 0.2) * PI));
        if (once(k, a + 0.1)) clackFx();
      }
      if (u > 0.3 && u < 1.6) { P.eyes = 'happy'; P.mouth = 'grit'; }
      if (u >= 1.9) { const w = wobble(u - 1.9, 6, 20); P.sy *= 1 - 0.06 * w; }
      return true;
    }
    if (state === 'attack') {
      // 집게를 활짝 → 앞으로 덤벼 콱 집기(0.47초에 닿음) → 고개를 휙 쳐들어 던지기 → 제자리
      const open = smooth(seg(u, 0, 0.3));
      const lunge = seg(u, 0.3, 0.47);
      const toss = smooth(seg(u, 0.5, 0.75)) * (1 - smooth(seg(u, 0.85, 1.2)));
      const back = smooth(seg(u, 0.6, 1.1));
      P.jaw = u < 0.47 ? 0.25 + 0.65 * open : -0.15 + 0.4 * smooth(seg(u, 0.9, 1.2));
      P.z = lerp(0.05 * lunge * lunge, 0, back);
      P.rx = -0.15 * open * (1 - lunge);
      P.hx = -0.7 * toss;
      P.eyes = 'angry';
      P.mouth = 'grit';
      if (once('pinch', 0.47)) clackFx();
      return true;
    }
    if (state === 'skill') {
      // 집어 던지기: 앞을 번쩍 들고 집게를 쫙 벌려 부들부들 → 0.8초에 앞으로 덤벼 콱 → 고개를 치켜든 채 몸을 휙 돌려 옆으로 내던짐 → 제자리로 딱딱
      const HIT = 0.8;
      const rear = smooth(seg(u, 0, 0.45)) * (1 - smooth(seg(u, 0.62, HIT)));
      const open = smooth(seg(u, 0, 0.5));
      P.rx = -0.38 * rear;
      P.y = 0.006 * rear;
      P.jaw = 0.25 + 0.6 * open + Math.sin(u * 45) * 0.06 * smooth(seg(u, 0.35, 0.5));
      if (u >= 0.62) { const l = seg(u, 0.62, HIT); P.z = 0.055 * l * l; P.rx = lerp(-0.38, 0.12, smooth(l)); /* 숙이며 덤비는 것도 부드럽게 시작 */ P.jaw = lerp(P.jaw, -0.15, smooth(seg(u, HIT - 0.07, HIT))); } // 덤비며 콱 다묾
      if (u >= HIT) {
        const lift = smooth(seg(u, HIT, HIT + 0.2)) * (1 - smooth(seg(u, 1.35, 1.7)));
        const back = smooth(seg(u, HIT + 0.1, 1.5));
        P.z = lerp(0.055, 0, back);
        P.rx = lerp(0.12, 0, smooth(seg(u, HIT, HIT + 0.2)));
        P.hx = -0.75 * lift;
        P.ry = keys(u, [[HIT + 0.1, 0], [1.08, -0.35], [1.22, 0.75], [1.75, 0]]); // 반대로 감았다가 휙
        P.jaw = lerp(-0.15, lerp(0.7, 0.25, smooth(seg(u, 1.3, 1.8))), smooth(seg(u, 1.17, 1.25))); // 휙 돌리는 끝에서 탁 놓음
      }
      P.eyes = u < 1.5 ? 'angry' : 'happy';
      P.mouth = 'grit';
      if (once('pinch', HIT)) clackFx();
      if (once('toss', 1.2)) C.puffs(head, 0.004, 3, { size: 0.6, spread: 0.02, rise: 0.04 });
      return true;
    }
    if (state === 'hit') P.jaw = 0.6 * Math.exp(-5 * u);
    if (state === 'angry') P.jaw = 0.3 + 0.4 * Math.abs(Math.sin(u * 14)) * (u < 0.85 ? 1 : 0);
    return false;
  };

  let gaitPh = 0; // 걸음 위상: 걷는 동안만 흘러감 (걷기 시작·멈출 때 다리가 툭 튀지 않게 세기로 섞음)
  hooks.apply = (P, { dt }) => {
    if (P.gait > 0.01) gaitPh += dt * 4 * PI;
    head.rotation.x = P.hx;
    for (const { g, s } of jaws) { g.rotation.y = s * (P.jaw - 0.12); g.rotation.x = 0.05; } // P.jaw 가 클수록 바깥으로 벌어짐 (평소엔 살짝)
    for (const { g, s, i, base } of legs) {
      const ph = gaitPh + ((i + (s > 0 ? 1 : 0)) % 2) * PI; // 세 개씩 번갈아
      g.rotation.x = base + Math.sin(ph) * 0.35 * P.gait; // 앞뒤로 휘젓기
      g.rotation.z = s * (1.5 + Math.max(0, Math.sin(ph)) * 0.25 * P.gait + 0.5 * P.limp); // 앞으로 내딛는 동안만 들어 올림
    }
  };

  return C.api;
}
