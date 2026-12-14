// 가시 고슴도치: 깊은 숲 어귀(Lv21~)에 사는 동글동글 고슴도치. 등에 밤송이 같은 가시가 빼곡하고, 앞은 뾰족한 크림색 얼굴
// 특기: 몸을 공처럼 말고 데굴데굴 구르다 펴고 어질어질 · 공격: 몸을 말아 앞으로 데굴 박치기 (0.47초에 닿음)
// 맞으면 가시를 바짝 세운다. 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, bounce, lerp } from './forestkit.js';

export const GOSUM_MOTIONS = {
  walk: { label: '걷기 (종종)', loop: true },
  curl: { label: '데굴데굴 구르기', dur: 3.0 },
  attack: { label: '공격 (데굴 박치기)', dur: 1.5 },
  skill: { label: '스킬 (가시 공 펑!)', dur: 3.6 }, // 2.6초에 터짐 (monskill.js SKILL_HIT)
};

const TOP = 0.13;
const MID = 0.05; // 몸 가운데 높이 (짧은 네 다리 위에 올라선 몸 · 말면 여기를 축으로 구른다)
const BODY = [0.046, 0.042, 0.052]; // 몸 타원 반지름
const LIFT = MID - 0.042; // 다리가 생기며 몸·얼굴이 올라간 만큼

// 칼날 가시: 온몸(얼굴 앞·배 밑 빼고)을 가늘고 납작한 세모 가시로 빽빽하게 덮어 뒤·위로 빗어 넘김
// 두 빛깔(진한 갈색·밝은 갈색)을 번갈아 겹쳐 층이 보이게. tone 0 / 1 로 나눠 돌려줌
function bladeGeometry(tone) {
  // 몸 전체를 빽빽하게: 고르게 흩은 방향(피보나치 구)마다 가는 칼날 가시 하나씩. 얼굴 앞과 배 밑만 비움
  const list = [];
  const up = new THREE.Vector3(0, 1, 0), sweep = new THREE.Vector3(0, 0.08, -1);
  const N = 520;
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    const d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    if (d.y < -0.45) continue; // 배 밑
    if (d.z > 0.55 && d.y < 0.55) continue; // 얼굴 앞 (이마 위는 덮음)
    if ((i % 2) !== tone) continue;
    const p = new THREE.Vector3(d.x * BODY[0], d.y * BODY[1], d.z * BODY[2]);
    const nn = new THREE.Vector3(d.x / BODY[0], d.y / BODY[1], d.z / BODY[2]).normalize();
    const dir = nn.clone().addScaledVector(sweep, 1.25).normalize(); // 뒤로 눕혀 빗어 넘김 (위로 솟지 않게)
    const hi = smooth(Math.min(1, (d.y + 0.45) / 1.2)); // 위쪽일수록 길게, 아래 가장자리는 짧게
    const len = (0.019 + 0.025 * hi) * (0.88 + ((i * 7) % 5) * 0.06);
    const w = 0.0058 + 0.0016 * hi;
    const g = new THREE.ConeGeometry(w, len, 4, 1).rotateY(PI / 4).scale(0.5, 1, 1).translate(0, len / 2, 0); // 가늘고 납작한 칼날
    { // 뼈 무게: 밑동은 뼈 0(고정), 끝은 뼈 1(늘어남) → 가시를 세울 때 밑동은 그 자리, 끝만 길어짐
      const pos = g.attributes.position, idx = [], wt = [];
      for (let k = 0; k < pos.count; k++) { const tip = pos.getY(k) > len * 0.5 ? 1 : 0; idx.push(tip, 0, 0, 0); wt.push(1, 0, 0, 0); }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wt, 4));
    }
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir));
    g.translate(p.x - nn.x * 0.006, p.y - nn.y * 0.006, p.z - nn.z * 0.006); // 밑동은 몸 속에 (밑동은 움직이지 않음)
    list.push(g);
  }
  const m = mergeGeometries(list);
  m.computeVertexNormals();
  m.computeBoundingSphere();
  return m;
}
let BLADES = null;

// 가시 덩이: 몸 겉면 뒤·위쪽에 원뿔을 고르게 꽂아 한 모양으로 (원뿔마다 메시를 만들지 않게)
// front: 몸을 말 때만 돋는 앞·아래 가시 (말면 밤송이처럼 온몸이 가시)
function quillGeometry(front = false) {
  const list = [];
  const N = front ? 220 : 420;
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N; // 피보나치 구: 고르게 흩은 방향
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.39996;
    const d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    if ((d.z > 0.3 || d.y < -0.3) !== front) continue; // 평소 가시는 얼굴(앞)과 배(아래)를 비우고, 말 때 가시는 거기만
    const p = new THREE.Vector3(d.x * BODY[0], d.y * BODY[1], d.z * BODY[2]);
    const n = new THREE.Vector3(d.x / BODY[0], d.y / BODY[1], d.z / BODY[2]).normalize();
    const dir = front ? n : n.clone().add(new THREE.Vector3(0, 0.12, -0.6)).normalize(); // 뒤로 빗어 넘겨 몸에 눕힌 가시 (말 때 가시는 곧게)
    // 얼굴 둘레·배 쪽 가장자리로 갈수록 짧아져 털가죽에서 가시로 자연스럽게 넘어감 (툭 끊기지 않게)
    const edge = front ? 1 : smooth(Math.min(1, (0.3 - d.z) / 0.45)) * smooth(Math.min(1, (d.y + 0.3) / 0.4));
    const len = (0.0145 + 0.013 * edge) * (0.9 + ((i * 7) % 5) * 0.05);
    const g = new THREE.ConeGeometry(0.0042, len, 7).translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir));
    g.translate(p.x - n.x * 0.0075, p.y - n.y * 0.0075, p.z - n.z * 0.0075); // 뿌리(밑면)를 몸 속 깊이 묻어 밑면이 드러나지 않게 (가시를 세울 때 덩이째 커져도)
    list.push(g);
  }
  const m = mergeGeometries(list);
  m.computeBoundingSphere();
  return m;
}
let QUILLS_FRONT = null;

export function createGosum({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '가시 고슴도치', motions: GOSUM_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const BACK = mat('#8a6248', 0.9);
  const QUILL = mat('#5a3c2b', 0.7);
  const QUILL2 = mat('#8a5c3c', 0.75); // 밝은 갈색 가시 (진한 가시와 번갈아 겹침)
  const FACE = mat('#f3dcc0', 0.9);
  const DARK = mat('#3a2a22', 0.5);
  const FOOT = mat('#6b4a3a', 0.85);
  const PINK = mat('#e9a89a', 0.9);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // core > ball(몸 가운데, 구를 때 도는 축) > inner(다시 바닥 기준)
  const ball = new THREE.Group();
  ball.position.y = MID;
  core.add(ball);
  const inner = new THREE.Group();
  inner.position.y = -MID;
  ball.add(inner);

  add(sph(1, 48, 36).scale(...BODY).translate(0, MID, -0.004), BACK, inner, '몸');
  const quills = new THREE.Group();
  quills.position.set(0, MID, -0.004);
  inner.add(quills);
  BLADES ??= [bladeGeometry(0), bladeGeometry(1)];
  // 가시 덩이: 뼈 둘(밑동 고정 · 끝)을 넣어 끝만 늘였다 줄였다 (덩이째 키우면 밑동까지 바깥으로 밀려남)
  const quillTip = new THREE.Bone();
  const quillRoot = new THREE.Bone();
  quills.add(quillRoot, quillTip);
  core.updateMatrixWorld(true);
  for (const [geo, m] of [[BLADES[0], QUILL], [BLADES[1], QUILL2]]) {
    const q = new THREE.SkinnedMesh(geo, m);
    q.name = '가시'; q.castShadow = true; q.userData.outlineWidth = 0.0016;
    quills.add(q);
    q.updateMatrixWorld(true);
    q.bind(new THREE.Skeleton([quillRoot, quillTip]));
    q.frustumCulled = false;
  }
  const ballQuills = new THREE.Group(); // 말 때만 돋는 앞·아래 가시
  ballQuills.position.copy(quills.position);
  inner.add(ballQuills);
  QUILLS_FRONT ??= quillGeometry(true);
  add(QUILLS_FRONT, QUILL, ballQuills, '말린가시', 0.0015);

  // 얼굴: 앞쪽 크림색 탈 · 뾰족 주둥이 · 까만 코 (말면 몸 안으로 쏙)
  const face = new THREE.Group();
  face.position.y = LIFT;
  inner.add(face);
  const FACE_SHAPE = { parent: face, c: [0, 0.038, 0.028], r: [0.034, 0.03, 0.028] };
  // 얼굴과 주둥이를 공 하나로: 앞·아래쪽을 부드럽게 끌어내어 뾰족한 코끝을 만든다 (원뿔을 꽂으면 이음매가 생김)
  const faceGeo = sph(1, 44, 32);
  const ax = new THREE.Vector3(0, -0.2, 1).normalize(), SNOUT = 0.009; // 코끝 방향(앞·조금 아래)과 끌어낸 길이
  {
    const pos = faceGeo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const k = Math.pow(Math.max(0, (v.dot(ax) - 0.86) / 0.14), 1.3); // 코끝 둘레만 (아래 입 자리는 그대로) // 코끝 쪽만 (눈이 있는 얼굴 앞면은 그대로 두어 눈이 묻히지 않게)
      v.set(v.x * FACE_SHAPE.r[0] * (1 - 0.3 * k), v.y * FACE_SHAPE.r[1] * (1 - 0.3 * k), v.z * FACE_SHAPE.r[2]).addScaledVector(ax, SNOUT * k);
      pos.setXYZ(i, v.x + FACE_SHAPE.c[0], v.y + FACE_SHAPE.c[1], v.z + FACE_SHAPE.c[2]);
    }
    faceGeo.computeVertexNormals();
  }
  add(faceGeo, FACE, face, '얼굴');
  const nose = add(sph(1, 16, 12).scale(0.0048, 0.0035, 0.0036), DARK, face, '코', 0.0005); // 작고 납작한 코 · 윤곽선은 가늘게 (굵으면 코 둘레에 들뜬 고리가 생김)
  { // 코: 끌어낸 코끝 바로 그 자리
    const t = new THREE.Vector3(0, ax.y * FACE_SHAPE.r[1] * 0.5, ax.z * FACE_SHAPE.r[2]).addScaledVector(ax, SNOUT);
    nose.position.set(FACE_SHAPE.c[0], FACE_SHAPE.c[1] + t.y, FACE_SHAPE.c[2] + t.z - 0.0028); // 반쯤 코끝 속에 묻음
  }
  C.makeFace(FACE_SHAPE, { eye: 0.024, gap: 0.0165, y: 0.049, mouthY: 0.02, mouthW: 0.022, blush: [0.024, 0.033, 0.012] }); // 눈은 양옆으로 큼직하게, 입은 코 아래 넓게 웃음
  for (const s of [-1, 1]) {
    // 귀: 털빛 둥근 귓바퀴를 머리에 반쯤 묻고, 안쪽만 분홍 (분홍 원판만 떠 있으면 어색함)
    const e = new THREE.Group();
    e.position.set(s * 0.025, 0.06, 0.035); // 얼굴 테두리 위쪽 양옆: 아래쪽 절반 가까이를 얼굴 속에 묻어 얼굴에서 돋아난 것처럼
    e.rotation.set(-0.25, s * 0.55, -s * 0.35); // 바깥·위로 살짝 벌어짐
    face.add(e);
    add(sph(1, 20, 14).scale(0.0098, 0.0106, 0.0042), FACE, e, '귀', 0.0009); // 귓바퀴는 얼굴과 같은 크림색 · 윤곽선을 가늘게 해 얼굴과 이어진 곳에 굵은 금이 생기지 않게
    add(sph(1, 18, 12).scale(0.0063, 0.0063, 0.0015).translate(0, 0, 0.0034), PINK, e, '귓속', 0.0006);
  }
  // 네 발 (종종걸음)
  const LEG_GEO = new THREE.LatheGeometry([[0, 0.003], [0.005, 0.0032], [0.0053, 0.007], [0.0058, 0.012], [0.0065, 0.018], [0.0074, 0.024], [0.0084, 0.0295], [0.009, 0.0335], [0.0082, 0.0365], [0, 0.0375]].map(([r, y]) => new THREE.Vector2(r, y)), 32); // 위는 굵고 발로 갈수록 고르게 가늘어짐
  const PAW_GEO = sph(1, 24, 16).scale(0.0072, 0.0052, 0.0084).translate(0, 0.0046, 0.0008); // 다리 끝(지름보다 조금 넓게)을 받쳐 주는 동그란 발 // 바닥에 닿는 동그란 발 (앞으로 조금 나옴)
  const feet = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
    // 다리: 몸에서 털빛 그대로 흘러내려 발로 갈수록 고르게 가늘어지고, 끝은 발 한가운데로 들어가는 짧은 다리 + 끝에만 진한 빛깔의 동그란 발 (양말 신은 것처럼)
    const f = new THREE.Group();
    inner.add(f);
    add(LEG_GEO, BACK, f, '다리');
    const paw = add(PAW_GEO, FOOT, f, '발');
    f.rotation.z = -sx * 0.17; // 다리를 기울임: 몸 옆에서 발 쪽으로 안쪽으로 비스듬히 모임
    paw.rotation.z = sx * 0.17; // 발은 되돌려 바닥에 평평하게
    f.userData.home = [sx * 0.017, 0, sz > 0 ? 0.02 : -0.024]; // 앞다리는 몸 밑 앞쪽, 뒷다리는 뒤쪽으로
    return f;
  });

  hooks.lie = 0.053;
  hooks.topY = TOP;
  hooks.sweatAt = [0.035, 0.082, 0.03];
  hooks.breath = 2.0;
  const quillBit = new THREE.ConeGeometry(0.0035, 0.013, 5);
  hooks.hitFx = () => C.chips(quillBit, [QUILL], ball, 0.01, 4, 0.35);
  hooks.dieFx = () => C.chips(quillBit, [QUILL, BACK], ball, 0.01, 6, 0.35);

  // 공처럼 말기: c 0 → 1 이면 얼굴·발이 몸 안으로 들어가고 가시가 몸을 감싼다
  hooks.pose = (P, { state, u, t, once }) => {
    P.curl = 0; P.roll = 0; P.quill = 1 + 0.03 * Math.sin(t * 2); P.step = 0; P.sniff = 0;
    if (state === 'idle') {
      // 코를 씰룩씰룩 킁킁, 가끔 가시를 부르르
      const c = t % 5.5;
      P.sniff = c < 1.6 ? Math.sin(c * 22) * Math.sin(seg(c, 0, 1.6) * PI) : 0;
      if (c > 3.5 && c < 4.0) { const e = Math.sin(seg(c, 3.5, 4.0) * PI); P.quill = 1 + 0.12 * e; P.rz = Math.sin(c * 50) * 0.03 * e; } // 부르르도 살며시 시작·끝
      return false;
    }
    if (state === 'walk') {
      // 종종걸음: 짧은 다리로 빠르게, 몸이 좌우로 뒤뚱
      const ph = u * 5;
      P.step = ph;
      P.y = Math.abs(Math.sin(ph * PI)) * 0.005;
      P.rz = Math.sin(ph * PI) * 0.06;
      P.rx = 0.05;
      P.sniff = Math.sin(u * 14) * 0.4;
      return true;
    }
    if (state === 'curl') {
      // 폭 말기 → 제자리에서 데굴데굴 (구르며 한 바퀴 빙) → 펴기 → 머리를 털며 어질어질
      P.curl = smooth(seg(u, 0, 0.4)) * (1 - smooth(seg(u, 2.3, 2.6)));
      const r = seg(u, 0.4, 2.3);
      P.roll = PI * 2 * 3 * smooth(r);
      P.ry = PI * 2 * smooth(r);
      P.x = Math.sin(r * PI * 2) * 0.03;
      P.z = Math.sin(r * PI * 4) * 0.012;
      P.y = Math.abs(Math.sin(r * PI * 6)) * 0.006 * P.curl;
      P.quill += 0.1 * P.curl;
      if (u >= 2.6) { P.rz = 0.3 * bounce(u - 2.6, 4, 16); P.eyes = 'dizzy'; P.mouth = 'wavy'; } // 펴고 나서 머리를 휘청 (0에서 시작)
      return true;
    }
    if (state === 'attack') {
      // 폭 말기 → 앞으로 데굴 박치기(0.47초에 닿음) → 통 튕겨 돌아옴 → 펴고 씩씩
      P.curl = smooth(seg(u, 0, 0.22)) * (1 - smooth(seg(u, 0.85, 1.1)));
      const go = seg(u, 0.25, 0.47);
      const back = smooth(seg(u, 0.5, 0.85));
      P.z = lerp(lerp(-0.01 * smooth(seg(u, 0, 0.25)), 0.07, go * go), 0, back);
      P.roll = PI * 2 * go * (1 - back); // 앞으로 한 바퀴 굴렀다가 튕겨 돌아오며 거꾸로 한 바퀴 (펼 때는 늘 바로 선 얼굴)
      P.y = Math.sin(back * PI) * 0.022;
      P.quill += 0.18 * P.curl + 0.1 * smooth(seg(u, 1.0, 1.2)) * (1 - smooth(seg(u, 1.3, 1.5))); // 펴고 나서 가시를 씩씩하게 세웠다가 살며시 내림
      if (once('bump', 0.47)) C.puffs(ball, 0.0, 4, { size: 0.8, spread: 0.02, rise: 0.03 });
      if (u > 1.1) { P.eyes = 'angry'; P.mouth = 'grit'; }
      return true;
    }
    if (state === 'skill') {
      // 가시 공: 폭 말기 → 웅크린 채 부들부들, 가시가 점점 길어짐 (힘 모으기) → 펑! 가시를 사방으로 터뜨리며 통 튀어오름 → 내려앉아 펴고 씩씩
      const HIT = 2.6;
      P.curl = smooth(seg(u, 0, 0.35)) * (1 - smooth(seg(u, HIT + 0.3, HIT + 0.65)));
      const charge = smooth(seg(u, 0.35, HIT)) * (u < HIT ? 1 : 0);
      const sh = smooth(seg(u, 0.4, 0.65)) * (u < HIT ? 1 : 0);
      P.rz = Math.sin(u * 48) * 0.035 * sh * (0.4 + 0.6 * charge);
      P.x = Math.sin(u * 61) * 0.0016 * sh * charge;
      P.roll = Math.sin(u * 3.2) * 0.18 * sh; // 공이 앞뒤로 들썩
      P.sy *= 1 - 0.08 * charge; // 터지기 직전까지 꾹 눌림
      P.sxz *= 1 + 0.04 * charge;
      P.quill += 0.1 * P.curl + 0.35 * charge;
      if (u >= HIT) {
        const k = u - HIT;
        P.y = Math.max(0, Math.sin(Math.min(1, k / 0.35) * PI)) * 0.03;
        P.quill = 1 + 0.1 * P.curl + 0.9 * Math.exp(-5 * k); // 가시가 확 길어졌다 돌아옴
        const pop = Math.exp(-8 * k) * (k < 0.35 ? 1 : 0);
        P.sy *= 1 + 0.12 * pop; P.sxz *= 1 - 0.05 * pop;
        if (k > 0.35) { const w = bounce(k - 0.35, 6, 22); P.sy *= 1 - 0.12 * w; P.sxz *= 1 + 0.07 * w; }
      }
      if (once('pop', HIT)) { C.chips(quillBit, [QUILL], ball, 0.01, 14, 0.5); C.puffs(ball, 0.0, 6, { size: 0.9, spread: 0.03, rise: 0.03 }); }
      if (u > HIT + 0.6) { P.eyes = 'angry'; P.mouth = 'grit'; }
      return true;
    }
    if (state === 'hit') P.quill = 1 + 0.25 * Math.exp(-5 * u); // 가시가 바짝
    if (state === 'angry') P.quill = 1 + 0.2 * smooth(seg(u, 0.1, 0.3)) * (1 - seg(u, 0.85, 1.1));
    return false;
  };

  hooks.apply = (P) => {
    const c = P.curl;
    ball.rotation.x = P.roll + c * 0.4;
    // 말면 동그란 공: 앞뒤를 줄이고 위아래를 키움, 얼굴·발은 몸 안으로
    inner.scale.set(1, 1 + 0.12 * c, 1 - 0.15 * c);
    face.scale.setScalar(Math.max(0.01, 1 - 0.95 * c));
    face.position.set(0, LIFT - 0.01 * c, -0.03 * c);
    face.rotation.set(0.15 * P.sniff * 0.3, 0.12 * P.sniff, 0);
    quillTip.scale.setScalar(P.quill * (1 + 0.08 * c)); // 가시 끝만 몸 가운데에서 바깥으로 밀어 길게 (밑동은 그대로)
    ballQuills.visible = c > 0.05;
    ballQuills.scale.setScalar(Math.max(0.01, P.quill * smooth(seg(c, 0.2, 1))));
    for (const [i, f] of feet.entries()) {
      const [hx, hy, hz] = f.userData.home;
      const lift = P.step ? Math.max(0, Math.sin(P.step * PI + (i === 0 || i === 3 ? 0 : PI))) : 0;
      f.position.set(hx, hy + lift * 0.006, hz + lift * 0.004);
      f.scale.setScalar(Math.max(0.01, 1 - c) * (P.limp ? 1 : 1));
    }
  };

  return C.api;
}
