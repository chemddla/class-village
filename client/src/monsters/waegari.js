// 왜가리: 안개 늪 버들 웅덩이(Lv27~)의 키 큰 잿빛 물새. 길게 S 자로 휜 흰 목(앞에 검은 점줄), 노란 창 같은 부리,
// 눈 위에서 뒤통수까지 검은 줄과 뒤로 늘어진 검은 댕기 깃 둘, 잿빛 등에 넓은 날개(끝은 검은 깃), 가늘고 긴 노란 다리
// 날개는 깍깍이(까치)처럼 깃털을 한 장씩: 덮깃 판 + 둘째날개깃 + 손가락처럼 갈라진 첫째날개깃. 앉으면 옆구리에 착 접힘
// 성큼성큼 느리게 걷는다. 특기: 목을 움츠렸다 물속을 콕 (물고기 낚기) · 공격: 목을 쭉 뻗어 부리로 멀리 콕 (0.47초에 닿음)
// 늪 위를 날아다님 (부엉이처럼 air · perch, 높이는 게임이 setAir 로): 날 땐 목을 S 자로 움츠리고 다리는 뒤로 쭉
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTexture } from '../villager/textures.js';
import { createCritter, PI, seg, smooth, lerp, wobble, outBack } from './forestkit.js';
import { angerPulse } from './anger.js';

export const WAEGARI_MOTIONS = {
  walk: { label: '걷기 (성큼성큼)', loop: true },
  fish: { label: '물고기 콕', dur: 2.6 },
  attack: { label: '공격 (부리 쭉 찌르기)', dur: 1.4 },
  skill: { label: '스킬 (긴 부리)', dur: 2.6 }, // 닿는 순간 1.1초 (monskill.js SKILL_HIT)
  air: { label: '날기 (늪 나들이)', loop: true }, // 나들이: 높이·빠르기는 게임이 setAir 로 (plaza-monsters.js)
  perch: { label: '높은 곳에 앉아 쉬기 (외다리)', loop: true },
};

const TOP = 0.222;
const HIP = 0.092; // 다리 뿌리 높이 (발은 땅에): 길쭉한 다리
// 실제 왜가리 비율: 몸은 옆으로 좁고 앞뒤로 길쭉, 머리는 작고, 부리는 머리 길이의 1.5배쯤, 목은 가늘고 길며, 다리가 키의 4할
const BODY_C = [0, 0.114, -0.004], BODY_R = [0.021, 0.022, 0.049];
const TILT = -0.36; // 서 있을 때 몸 앞쪽이 들림 (왜가리는 몸을 비스듬히 세우고 섬)
const TILT_FIX = -0.2 - TILT; // 몸을 세운 만큼 목·머리는 앞으로 되돌림 (목 모양은 그대로)
const NECK_BASE = [0, 0.011, 0.036]; // 몸(trunk) 기준 목 뿌리
const NECK_L = [0.032, 0.032, 0.026]; // 목 세 마디 길이
const HEAD = { c: [0, 0.0015, 0.003], r: [0.011, 0.0115, 0.0155] };
const W = 1.3; // 날개 크기 (까치 날개 기준 배율: 왜가리는 날개가 넓다)

const COL = { back: '#97a1aa', pale: '#e2e6e8', white: '#f4f5f3', black: '#22252b', beak: '#efb53c', leg: '#c9a54e' };
const c3 = (h) => new THREE.Color(h);

export function createWaegari({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '왜가리', motions: WAEGARI_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, vertexColors: true });
  const BEAK = mat('#efb53c', 0.45);
  const LEGM = mat(COL.leg, 0.6);
  const GREY = mat(COL.back, 0.8);
  const BLACK = mat(COL.black, 0.6);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const paint = (geo, fn) => { // 꼭짓점마다 색 칠하기
    const P = geo.attributes.position, col = new Float32Array(P.count * 3), c = new THREE.Color();
    for (let i = 0; i < P.count; i++) { fn(P.getX(i), P.getY(i), P.getZ(i), c); col.set([c.r, c.g, c.b], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo;
  };

  // ── 몸통: 잿빛 등, 앞가슴·배 쪽은 옅게 ──
  const trunk = new THREE.Group();
  trunk.position.set(...BODY_C);
  core.add(trunk);
  const BACK = c3(COL.back), PALE = c3(COL.pale);
  add(paint(new THREE.SphereGeometry(1, 30, 22).scale(...BODY_R), (x, y, z, c) => {
    const ny = y / BODY_R[1], nz = z / BODY_R[2];
    c.copy(BACK).lerp(PALE, smooth(THREE.MathUtils.clamp(-0.15 - ny * 1.1 + nz * 0.9, 0, 1))); // 등·옆은 잿빛, 앞가슴 아래만 옅게
  }), PAINT, trunk, '몸');
  // 앞가슴의 늘어진 흰 장식깃
  const featherGeo = (len, wid, th = 0.0012) => new THREE.SphereGeometry(1, 16, 10).rotateX(PI / 2).scale(wid / 2, th, len / 2).translate(0, 0, -len / 2);
  const PLUME = mat(COL.white, 0.85);
  // 앞가슴 장식깃: 가슴 곡면에 착 붙은 부드러운 깃털 덮개 한 장. 목 밑에서 시작해 아래로 늘어지고, 아래 끝만 뾰족뾰족 갈라짐
  const PLUME_V = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, vertexColors: true });
  const bib = (() => {
    const NX = 16, NY = 18, pos = [], col = [], idx = [], c = new THREE.Color(), WH = c3(COL.white), GR = c3('#bcc3c9');
    const Y0 = 0.0135, half = (k) => lerp(0.0066, 0.0097, Math.sin(Math.min(1, k * 1.6) * PI / 2)) * (1 - 0.35 * k * k); // 위는 목 굵기, 가운데 넓고 아래로 살짝 모임
    const bottom = (u) => -0.0078 - 0.006 * Math.pow(Math.abs(Math.cos(u * PI * 2.2)), 3) * (1 - 0.4 * Math.abs(u)); // 아래 끝: 뾰족한 깃 끝 다섯 가닥 (가운데가 길게)
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const u = (i / NX) * 2 - 1, k = j / NY;
      const y = lerp(Y0, bottom(u), k), x = u * half(k);
      const q = Math.max(0, 1 - (x / BODY_R[0]) ** 2 - (y / BODY_R[1]) ** 2);
      const p = V(x, y, BODY_R[2] * Math.sqrt(q));
      const n = V(p.x / BODY_R[0] ** 2, p.y / BODY_R[1] ** 2, p.z / BODY_R[2] ** 2).normalize();
      const inner = Math.min(1, (1 - Math.abs(u)) / 0.3) * Math.min(1, (1 - k) / 0.25);
      p.addScaledVector(n, 0.0005 + 0.0016 * smooth(inner)); // 가장자리는 몸에 딱, 가운데는 도톰
      pos.push(p.x, p.y, p.z);
      c.copy(WH).lerp(GR, 0.7 * smooth(Math.max(0, k - 0.45) / 0.55) * (0.6 + 0.4 * Math.abs(Math.sin(u * 9)))); // 끝으로 갈수록 옅은 잿빛 깃결
      col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i, b = a + NX + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return add(g, PLUME_V, trunk, '가슴깃', 0.0008);
  })();
  // 꽁지: 짧고 넓은 잿빛 깃 다섯 장이 부채처럼 겹쳐 아래로 살짝 처짐 (접은 날개 끝 밑에 숨듯이: 뒤로 바늘처럼 삐죽 나오지 않게)
  for (let i = -2; i <= 2; i++) {
    const f = add(featherGeo(0.019 - Math.abs(i) * 0.0018, 0.0105), GREY, trunk, '꽁지', 0.001);
    f.position.set(i * 0.0032, -0.002, -0.041);
    f.rotation.set(0.45, i * 0.16, 0);
  }

  // ── 목: 한 덩어리 관을 매 프레임 마디 각도에 맞춰 다시 휜다 (이음새 없음, 외곽선도 같은 모양) ──
  const NR = 30, NA = 24;
  const neckGeo = new THREE.BufferGeometry();
  {
    const idx = [], col = new Float32Array((NR + 1) * NA * 3), c = new THREE.Color(), WHITE = c3(COL.white), BLK = c3(COL.black);
    for (let i = 0; i <= NR; i++) for (let j = 0; j < NA; j++) {
      const t = i / NR, a = (j / NA) * PI * 2, f = Math.sin(a); // f: 1 앞 · −1 뒤
      c.copy(WHITE).lerp(BACK, smooth(THREE.MathUtils.clamp((-f - 0.2) / 0.6, 0, 1)) * (1 - t * 0.6)); // 뒷목은 잿빛 (위로 갈수록 희게)
      // 앞목의 점줄: 바코드처럼 딱딱 끊기지 않게, 가는 잿빛 줄무늬가 부드럽게 번지며 아래로 갈수록 진하게
      const front = smooth(THREE.MathUtils.clamp((f - 0.88) / 0.08, 0, 1)); // 앞목 한가운데 좁은 줄에만
      const dash = smooth(THREE.MathUtils.clamp((Math.sin(t * 40 + Math.sin(t * 9) * 1.5) - 0.35) / 0.3, 0, 1)); // 번진 얼룩이 아니라 또렷한 짧은 점
      const fade = smooth(THREE.MathUtils.clamp((t - 0.2) / 0.2, 0, 1)) * (1 - smooth(THREE.MathUtils.clamp((t - 0.72) / 0.2, 0, 1)));
      c.lerp(c3('#2c3037'), 0.8 * front * dash * fade);
      col.set([c.r, c.g, c.b], (i * NA + j) * 3);
    }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
      const a = i * NA + j, b = i * NA + ((j + 1) % NA);
      idx.push(a, a + NA, b, b, a + NA, b + NA); // 겉면이 바깥을 보게
    }
    neckGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NR + 1) * NA * 3), 3));
    neckGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    neckGeo.setIndex(idx);
  }
  const neck = add(neckGeo, PAINT, trunk, '목', 0.0013);
  neck.userData.outlineGeometry = neckGeo; // 외곽선도 같은 관을 써서 함께 휘게
  neck.frustumCulled = false;
  const head = new THREE.Group();
  trunk.add(head);
  const WHITE = c3(COL.white), BLK = c3(COL.black);
  add(paint(new THREE.SphereGeometry(1, 40, 30).scale(...HEAD.r).translate(...HEAD.c), (x, y, z, c) => {
    const nx = (x - HEAD.c[0]) / HEAD.r[0], ny = (y - HEAD.c[1]) / HEAD.r[1], nz = (z - HEAD.c[2]) / HEAD.r[2];
    // 검은 줄: 눈 바로 뒤에서 가늘게 시작해 뒤로 갈수록 굵어지며 뒤통수의 댕기 깃 뿌리까지 한 줄로 이어짐
    const k = THREE.MathUtils.clamp((0.72 - nz) / 1.5, 0, 1); // 0 눈 → 1 뒤통수
    const center = lerp(0.36, 0.5, k), half = lerp(0.11, 0.3, smooth(k));
    const along = smooth(Math.min(1, THREE.MathUtils.clamp(1 - Math.abs(ny - center) / half, 0, 1) * 1.8));
    const start = smooth(THREE.MathUtils.clamp((0.78 - nz) / 0.14, 0, 1)); // 눈에서 스르르 시작
    const side = Math.max(smooth(THREE.MathUtils.clamp((Math.abs(nx) - 0.12) / 0.18, 0, 1)), smooth(THREE.MathUtils.clamp((-nz - 0.5) / 0.25, 0, 1))); // 정수리 가운데는 희게, 뒤통수에서 양쪽 줄이 만남
    const band = along * start * side;
    c.copy(WHITE).lerp(BLK, band);
  }), PAINT, head, '머리');
  // 부리: 왜가리의 단검 부리. 옆으로 납작하고 위아래로 높으며, 윗선(부리등)은 곧고 아랫선이 끝으로 올라가 뾰족하게 모임
  // 뿌리는 머리 속에 묻혀 얼굴과 이어지고, 옆면 가운데에 위아래 부리가 맞닿는 입선, 윗부리는 조금 짙은 황갈색
  const BEAK_L = 0.05;
  const beakGeo = (() => {
    const g = new THREE.CylinderGeometry(1, 1, 1, 20, 24, false).translate(0, 0.5, 0); // y 0 뿌리 → 1 끝
    const P = g.attributes.position, col = new Float32Array(P.count * 3), c = new THREE.Color();
    const UP = c3('#cf9e2e'), LO = c3('#f2c14b'), LINE = c3('#6e5420');
    for (let i = 0; i < P.count; i++) {
      const t = P.getY(i), x = P.getX(i), z = P.getZ(i); // z>0 윗부리 쪽
      const w = 0.0027 * Math.pow(1 - t, 0.85) + 0.00008; // 옆 두께 반
      const hu = 0.0028 * Math.pow(1 - t, 0.75) + 0.00008; // 위 높이 (부리등은 거의 곧게)
      const hl = 0.003 * Math.pow(1 - t, 1.15) + 0.00008; // 아래 높이 (끝으로 빨리 줄어 아랫선이 올라감)
      const zz = z > 0 ? z * hu : z * hl;
      P.setXYZ(i, -x * w, t * BEAK_L, -(zz + 0.0006 * t)); // 끝이 아주 살짝 들림 (x·z 를 함께 뒤집어 돌린 뒤 윗부리가 위로, 면 방향은 그대로)
      c.copy(LO).lerp(UP, smooth(THREE.MathUtils.clamp((z + 0.1) / 0.6, 0, 1)) * 0.85); // 윗부리는 짙게
      if (Math.abs(z + 0.02) < 0.12 && Math.abs(x) > 0.8 && t < 0.78) c.lerp(LINE, 0.85 * (1 - smooth(t / 0.78))); // 옆면 입선 (끝으로 갈수록 옅게)
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.rotateX(PI / 2); // y(뿌리→끝) → +z 앞
    g.translate(0, -0.0018, 0.0105); // 뿌리를 얼굴 속에 묻음
    g.computeVertexNormals();
    return g;
  })();
  add(beakGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, vertexColors: true }), head, '부리', 0.0011);
  const beakTip = new THREE.Object3D(); // 부리 끝: 물을 콕 찍을 때 물방울이 튀는 자리
  beakTip.position.set(0, -0.0018, 0.0105 + BEAK_L);
  head.add(beakTip);
  const DROP = new THREE.SphereGeometry(1, 8, 6).scale(0.0022, 0.003, 0.0022);
  const WATER = [mat('#a9d3e2', 0.2), mat('#cfe8f0', 0.2)];
  const splash = (n = 7) => C.chips(DROP, WATER, beakTip, 0, n, 0.22); // 물방울이 톡톡 튀어 떨어짐
  // 낚은 물고기: 은빛 작은 붕어가 부리 끝에 가로로 물려 파닥이다 꿀꺽
  const fish = new THREE.Group();
  fish.visible = false;
  beakTip.add(fish);
  {
    const FISH = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35, vertexColors: true });
    const fb = paint(new THREE.SphereGeometry(1, 14, 10).scale(0.0105, 0.0042, 0.0019), (x, y, z, c) => c.set(y > 0.0012 ? '#6f8a8c' : '#d9e2e0'));
    add(fb, FISH, fish, '물고기', 0.0006);
    const tail = new THREE.Shape();
    tail.moveTo(0, 0); tail.lineTo(-0.0055, 0.0035); tail.lineTo(-0.0045, 0); tail.lineTo(-0.0055, -0.0035); tail.lineTo(0, 0);
    const ft = add(new THREE.ShapeGeometry(tail).translate(-0.0095, 0, 0), mat('#7f9a9a', 0.5), fish, '물고기', 0.0005);
    ft.material.side = THREE.DoubleSide;
    fish.userData.tail = ft;
    fish.rotation.y = PI / 2; // 부리와 엇갈려 가로로 물림
    fish.position.z = -0.003;
  }
  // 뒤로 늘어진 검은 댕기 깃 둘
  const crest = [0, 1].map((i) => {
    const f = add(featherGeo(0.03 - i * 0.007, 0.0028, 0.001), BLACK, head, '댕기', 0.0008);
    f.position.set(0, 0.007 - i * 0.0016, -0.0085);
    return f;
  });
  C.makeFace({ parent: head, c: HEAD.c, r: HEAD.r.map((v) => v + 0.0006) }, { eye: 0.0098, gap: 0.0066, y: 0.0035, mouthY: -0.007, mouthW: 0.0008, blush: [0.0074, -0.0016, 0.005] });

  // ── 날개 (까치처럼 깃털 한 장씩) ──
  const fMat = (key, stops) => new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvasTexture(`heronFeather:${key}`, 8, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    stops.forEach(([o, c]) => gr.addColorStop(o, c));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }) });
  const SEC = fMat('sec', [[0, '#8a939c'], [0.55, '#6b737c'], [1, '#383c43']]); // 둘째날개깃: 잿빛에서 끝으로 짙게
  const PRIM = fMat('prim', [[0, '#4a5058'], [0.35, '#2a2d33'], [1, '#1d1f24']]); // 첫째날개깃: 검은 깃
  const covMat = (hand) => new THREE.MeshStandardMaterial({ roughness: 0.7, map: canvasTexture(`heronCovert:${hand}`, 64, 32, (g, w, h) => {
    const gr = g.createLinearGradient(0, h, 0, 0); // 아래(뒤) → 위(앞 가장자리)
    gr.addColorStop(0, '#8e98a1'); gr.addColorStop(0.7, '#a9b2ba'); gr.addColorStop(1, '#c9d0d5');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (hand) { const tip = g.createLinearGradient(0, 0, w, 0); tip.addColorStop(0.35, 'rgba(34,37,43,0)'); tip.addColorStop(0.8, 'rgba(34,37,43,0.9)'); g.fillStyle = tip; g.fillRect(0, 0, w, h); } // 손 끝은 검게
    else { g.filter = 'blur(2px)'; g.fillStyle = '#2a2e35'; g.beginPath(); g.ellipse(w * 0.1, h * 0.8, w * 0.12, h * 0.25, 0, 0, PI * 2); g.fill(); } // 어깨의 검은 점 (왜가리 날개 굽이)
  }) });
  const covert = (pts, s) => { // 찍은 점을 지나는 둥근 윤곽을 두툼하게 뽑은 덮깃 판 (x 바깥, 두 번째 값이 앞)
    const P2 = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(s * x * W, z * W, 0)), true, 'centripetal').getPoints(64).slice(0, -1);
    let geo = new THREE.ExtrudeGeometry(new THREE.Shape(P2.map((v) => new THREE.Vector2(v.x, v.y))),
      { depth: 0.0004, bevelEnabled: true, bevelThickness: 0.0014, bevelSize: 0.0018, bevelSegments: 4, curveSegments: 4 }).rotateX(PI / 2);
    geo.deleteAttribute('uv'); geo.deleteAttribute('normal');
    geo = mergeVertices(geo);
    geo.computeBoundingBox();
    const bb = geo.boundingBox, pos = geo.attributes.position, uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const u = (pos.getX(i) - bb.min.x) / (bb.max.x - bb.min.x);
      uv[i * 2] = s > 0 ? u : 1 - u;
      uv[i * 2 + 1] = (pos.getZ(i) - bb.min.z) / (bb.max.z - bb.min.z);
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    return geo;
  };
  const ARM_COV = [[-0.004, 0.004], [0.01, 0.011], [0.025, 0.0135], [0.038, 0.0125], [0.041, 0.002], [0.037, -0.008], [0.022, -0.0105], [0.006, -0.0095], [-0.004, -0.004]];
  const HAND_COV = [[-0.005, 0.0125], [0.01, 0.0115], [0.025, 0.0085], [0.04, 0.0045], [0.05, 0.001], [0.045, -0.002], [0.03, -0.004], [0.012, -0.0065], [-0.005, -0.009]];
  const COV_ARM = covMat(false), COV_HAND = covMat(true);
  const SPREAD_AT = (s) => V(s * 0.013, 0.016, 0.012); // 편 날개 어깨 (몸 기준)
  const FOLD_AT = (s) => V(s * (BODY_R[0] - 0.001), 0.006, 0.024); // 접은 날개: 옆구리 가장 넓은 곳 바깥
  // 접은 날개 껍질: 몸통 겉면을 따라 옆구리·등을 감싸 덮음 (뒤쪽은 꽁무니에서 끝이 모임)
  const SHELL_C = [0, 0, 0], SHELL_R = [BODY_R[0] + 0.0008, BODY_R[1] + 0.0008, BODY_R[2] + 0.0008]; // 몸통 겉면에 바로 (허공에 뜨지 않게)
  // 접은 날개 색 (t 어깨 0 → 날개 끝 1, v 등 쪽 0 → 옆구리 아래 1): 잿빛 덮깃 → 짙은 둘째날개깃 → 검은 첫째날개깃 (검은 곳은 끝 쪽에만: 몸 절반이 까매 보이지 않게)
  const SH = [[0, '#8e98a1'], [0.5, '#838d96'], [0.66, '#646c75'], [0.8, '#3a3e45'], [1, '#1f2126']].map(([k, c]) => [k, c3(c)]);
  const shellColor = (t, v, c) => {
    let i = 1;
    while (i < SH.length - 1 && t > SH[i][0]) i++;
    c.copy(SH[i - 1][1]).lerp(SH[i][1], smooth(THREE.MathUtils.clamp((t - SH[i - 1][0]) / (SH[i][0] - SH[i - 1][0]), 0, 1)));
    if (t < 0.55) c.lerp(c3('#b9c1c7'), 0.5 * (1 - smooth(Math.min(1, v / 0.25)))); // 등 쪽 윗가장자리는 밝게
    const sp = Math.hypot((t - 0.08) / 0.07, (v - 0.75) / 0.2); // 어깨의 검은 점
    if (sp < 1) c.lerp(c3('#2a2e35'), 0.85 * (1 - smooth(sp)));
    if (t > 0.5 && (v * 7 + t * 3) % 1 < 0.12) c.multiplyScalar(0.82); // 날개깃 사이 결
    return c;
  };
  const SHELL_MAT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, vertexColors: true });
  const onShell = (s, t, th, push) => { // t 앞(0)→뒤(1), th 등 한가운데에서 옆으로 돈 각도
    const z = lerp(0.8, -0.97, t) * SHELL_R[2];
    const k = Math.sqrt(Math.max(0, 1 - (z / SHELL_R[2]) ** 2));
    const p = V(s * SHELL_R[0] * k * Math.sin(th), SHELL_R[1] * k * Math.cos(th), z);
    const n = V(p.x / SHELL_R[0] ** 2, p.y / SHELL_R[1] ** 2, p.z / SHELL_R[2] ** 2).normalize();
    return p.add(V(...SHELL_C)).addScaledVector(n, push);
  };
  const SHELL_NT = 30, SHELL_NV = 14;
  const shellGeo = (s) => {
    const NT = SHELL_NT, NV = SHELL_NV, pos = [], uv = [], idx = [], _c = new THREE.Color();
    const top = (t) => lerp(0.4, 0.3, t); // 등 쪽 가장자리: 등 한가운데 가까이
    const bot = (t) => lerp(2.05, 2.3, Math.min(1, t / 0.35)); // 옆구리 아래 가장자리: 배 옆까지 내려와 꽁무니까지 쭉 (꽁무니에서 저절로 모임)
    const round = (t) => (t < 0.22 ? Math.sqrt(1 - ((0.22 - t) / 0.22) ** 2) : 1); // 어깨는 둥글게
    for (let i = 0; i <= NT; i++) {
      const t = i / NT, a = top(t), b = a + (bot(t) - a) * round(t);
      for (let j = 0; j <= NV; j++) {
        const v = j / NV;
        const jag = j === NV && t > 0.4 ? 0.06 * Math.abs(Math.sin(t * 26)) : 0; // 아래 가장자리 깃 끝 들쭉날쭉
        const edge = Math.min(1, Math.min(v, 1 - v) / 0.2) * Math.min(1, (1 - t) / 0.1) * Math.min(1, t / 0.1 + 0.3);
        const p = onShell(s, t, lerp(a, b, v) - jag, 0.0004 + 0.0022 * smooth(edge));
        pos.push(p.x, p.y, p.z);
        shellColor(t, v, _c); uv.push(_c.r, _c.g, _c.b);
      }
    }
    for (let i = 0; i < NT; i++) for (let j = 0; j < NV; j++) {
      const a0 = i * (NV + 1) + j, b0 = a0 + NV + 1;
      if (s > 0) idx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0); else idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); // 겉면이 바깥을 보게
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(uv, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const FOLD_LEAN = -0.35, FOLD_YAW = 0.2, FOLD_PITCH = -0.02;
  const wings = [-1, 1].map((s) => {
    const arm = new THREE.Group();
    trunk.add(arm);
    add(covert(ARM_COV, s), COV_ARM, arm, '날개', 0.0011).position.y = 0.0013;
    const hand = new THREE.Group();
    hand.position.set(s * 0.036 * W, 0, 0);
    arm.add(hand);
    add(covert(HAND_COV, s), COV_HAND, hand, '날개', 0.0011).position.y = 0.0013;
    const secs = [...Array(8)].map((_, i) => {
      const len = (0.036 - i * 0.0006) * W;
      const f = add(featherGeo(len, 0.0098 * W), SEC, arm, '날개', 0.0009);
      f.position.set(s * (0.002 + i * 0.0049) * W, -0.0003 * i, 0.002 * W);
      f.rotation.order = 'ZYX';
      f.userData.spread = i * 0.05;
      return f;
    });
    const prims = [0.036, 0.044, 0.05, 0.052, 0.049, 0.042].map((len, i) => {
      const f = add(featherGeo(len * W, 0.0088 * W), PRIM, hand, '날개', 0.0009);
      f.position.set(s * (0.003 + i * 0.0026) * W, -0.0003 * i, 0.003 + i * 0.0007);
      f.userData.spread = 0.42 + i * 0.22;
      return f;
    });
    // 접은 자세: 날개 끝은 뒤로, 앞 가장자리는 위로 세워 옆구리에 붙이고, 윗가장자리는 몸 쪽으로 · 끝은 안쪽으로 모음
    // 오른쪽(s=1) 날개로 정하고 왼쪽은 거울로 비춰 똑같이
    const qR = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0)))
      .multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), FOLD_PITCH)) // 날개 끝을 꽁지 위로 들어 올림
      .multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), FOLD_LEAN))
      .multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), FOLD_YAW));
    const qFold = s > 0 ? qR : new THREE.Quaternion(qR.x, -qR.y, -qR.z, qR.w);
    const shell = add(shellGeo(s), SHELL_MAT, trunk, '접은날개', 0.0011);
    shell.userData.outlineGeometry = shell.geometry; // 외곽선도 같은 도형을 써서, 어깨부터 펼쳐지는 만큼만 함께 그려지게
    return { s, arm, hand, secs, prims, qFold, shell };
  });

  // ── 다리: 마디가 나뉜 가늘고 긴 노란 다리 ──
  // 엉덩이(hip) → 깃털 덮인 윗다리 → 정강이(shin) → 뒤로 꺾이는 발목 마디(tars) → 발등뼈 → 발(foot): 앞 발가락 셋 + 뒤 하나
  const SHIN_L = 0.03, TARS_L = HIP - 0.012 - SHIN_L - 0.0012;
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group();
    hip.position.set(s * 0.0085, HIP, -0.002);
    core.add(hip);
    add(new THREE.CapsuleGeometry(0.0035, 0.014, 4, 10).translate(0, -0.007, 0), GREY, hip, '넓적다리'); // 깃털 덮인 윗다리 (몸 속에서 나옴)
    add(new THREE.CylinderGeometry(0.0013, 0.0017, SHIN_L, 8).translate(0, -0.012 - SHIN_L / 2, 0), LEGM, hip, '정강이', 0.0007);
    const tars = new THREE.Group();
    tars.position.set(0, -0.012 - SHIN_L, 0);
    hip.add(tars);
    add(new THREE.SphereGeometry(0.0021, 10, 8), LEGM, tars, '발목', 0.0007);
    add(new THREE.CylinderGeometry(0.0014, 0.0013, TARS_L, 8).translate(0, -TARS_L / 2, 0), LEGM, tars, '발등뼈', 0.0007);
    const foot = new THREE.Group();
    foot.position.set(0, -TARS_L, 0);
    tars.add(foot);
    add(new THREE.SphereGeometry(0.0015, 8, 6), LEGM, foot, '발꿈치', 0.0005);
    const toes = [];
    for (const [yaw, len] of [[-0.5, 0.017], [0, 0.02], [0.5, 0.017], [PI, 0.009]]) {
      const tg = new THREE.Group();
      tg.rotation.y = yaw;
      tg.userData.yaw = yaw;
      tg.userData.back = yaw === PI;
      foot.add(tg);
      add(new THREE.CapsuleGeometry(0.0006, len, 3, 6).rotateX(PI / 2).translate(0, 0, len / 2), LEGM, tg, '발가락', 0.0005);
      toes.push(tg);
    }
    return { hip, tars, foot, toes };
  });

  hooks.lie = 0.04;
  hooks.topY = TOP;
  hooks.sweatAt = [0.02, 0.196, 0.04];
  hooks.breath = 2.2;
  const chip = new THREE.SphereGeometry(1, 8, 6).scale(0.008, 0.0012, 0.003);
  hooks.hitFx = () => C.chips(chip, [GREY, PLUME], trunk, 0, 5, 0.3);
  hooks.dieFx = () => C.chips(chip, [GREY, PLUME, BLACK], trunk, 0, 9, 0.3);

  // 나들이 (게임이 setAir 로 정함): lift 땅에서 뜬 높이 · move 앞으로 나는 정도 · brake 내려앉는 정도 · shake 흔들림 · down 내리꽂음
  let lift = 0, move = 0, brake = 0, shake = 0, down = 0;
  // 쪼그림 c: 정강이를 앞으로·발목을 뒤로 같은 만큼 굽혀 발은 제자리, 몸만 내려감 (내려가는 높이)
  const crouchDrop = (c) => (HIP - 0.0012) * (1 - Math.cos(0.35 * c));
  hooks.pose = (P, { state, u, t, once }) => {
    // 목 움츠림(+)·펴기 · 부리 쭉 · 숙여 콕 · 부리 겨눔 · 걸음 · 갸웃 · 꿀꺽 · 날개 펼침 · 다리 접기 · 몸 수평 · 외다리
    P.neck = 0; P.crest = 0; P.fishK = 0; P.stab = 0; P.dip = 0; P.aim = 0; P.step = 0; P.tilt = 0; P.gulp = 0; P.wing = 0; P.tuck = 0; P.level = 0; P.oneLeg = 0; P.crouch = 0;
    if (state === 'air') {
      // 늪 위를 훨훨: 목은 S 자로 움츠리고 다리는 뒤로 쭉. 왜가리답게 느리고 깊은 날갯짓, 앞으로 날면 가끔 쭉 미끄러짐
      const glide = move * (1 - brake);
      const flap = Math.sin(u * lerp(13, 9, glide));
      const beat = lerp(1, 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(u * 1.7)) ** 2, glide);
      P.wing = 0.72 + 0.48 * flap * beat + 0.15 * brake;
      P.neck = 1.15 * (1 - 0.6 * brake);
      P.level = 1;
      P.rx = 0.1 * glide - 0.35 * brake + 0.5 * down;
      P.y = 0.005 * flap * beat;
      P.tuck = smooth(Math.min(1, lift * 20)) * (1 - brake);
      P.tilt = shake * 0.3 * Math.sin(t * 25);
      return true;
    }
    if (state === 'perch') {
      // 높은 곳에서 외다리로 서서 쉼: 목을 움츠려 깃을 부풀리고, 가끔 두리번 · 눈을 감음
      P.oneLeg = 1;
      P.neck = 0.9;
      P.sxz *= 1.04;
      P.tilt = Math.sin(t * 0.5) * 0.18;
      const c = t % 10;
      if (c > 6 && c < 7.8) P.eyes = 'closed';
      return true;
    }
    if (state === 'idle') {
      // 꼿꼿이 서서 고개만 갸웃. 가끔 목을 S 자로 느긋하게 움츠렸다가 다시 쭉 폄
      P.tilt = Math.sin(t * 0.9) * 0.25;
      const c = t % 12;
      P.neck = 0.75 * smooth(seg(c, 4, 5.5)) * (1 - smooth(seg(c, 8.5, 10)));
      return false;
    }
    if (state === 'walk') {
      P.step = u * 1.3;
      P.y = Math.abs(Math.sin(P.step * PI)) * 0.004;
      P.neck = 0.2 * Math.sin(P.step * PI * 2); // 걸을 때 목을 앞뒤로 까딱
      return true;
    }
    if (state === 'fish') {
      // 다리를 살짝 굽히고 몸을 앞으로 숙여 물을 노려봄 → 콕 (1.0초, 부리가 물에 닿음) → 쳐들어 꿀꺽 → 뿌듯
      const look = smooth(seg(u, 0, 0.6));
      const peck = smooth(seg(u, 0.82, 1.0));
      const up = smooth(seg(u, 1.2, 1.6));
      P.crouch = (0.6 * look + 1.0 * peck) * (1 - up); // 콕 할 땐 다리를 더 굽혀 부리가 물에 닿게
      P.y = -crouchDrop(P.crouch);
      P.neck = 0.55 * look * (1 - peck); // 노려볼 땐 목을 S 자로 움츠려 겨눔
      P.dip = lerp(0.7 * look, 1.85, peck) * (1 - up);
      if (u > 0.4 && u < 0.82) P.tilt = Math.sin(u * 9) * 0.06; // 물속을 살피며 고개를 갸웃
      if (once('splash', 1.0)) splash(8);
      if (u >= 1.0 && u < 1.75) P.fishK = 1; // 부리 끝에 물고기가 물려 파닥
      if (u > 1.6 && u < 2.2) { P.gulp = Math.sin(seg(u, 1.6, 2.2) * PI * 3); P.eyes = 'happy'; P.neck = -0.3 * Math.sin(seg(u, 1.6, 2.2) * PI); }
      return true;
    }
    if (state === 'attack') {
      const pull = smooth(seg(u, 0, 0.3));
      const go = seg(u, 0.3, 0.47);
      const back = smooth(seg(u, 0.7, 1.15));
      P.eyes = 'angry';
      P.neck = 0.7 * pull * (1 - go);
      P.stab = smooth(go) * (1 - back);
      P.aim = P.stab;
      P.z = -0.01 * pull * (1 - go) + 0.012 * P.stab;
      P.crouch = 0.5 * pull * (1 - go);
      P.y = -crouchDrop(P.crouch);
      if (u >= 0.47 && u < 0.7) P.rz = Math.sin(u * 60) * 0.03;
      return true;
    }
    if (state === 'skill') {
      // 긴 부리: 목을 S 자로 깊이 접어 뒤로 당기며 겨눔 (부르르) → 닿는 순간(1.1초) 목과 부리를 앞으로 쭉 → 잠깐 버티다 천천히 되돌림
      const HIT = 1.1;
      const pull = smooth(seg(u, 0, 0.6));
      const go = seg(u, 0.95, HIT);
      const back = smooth(seg(u, 1.55, 2.4));
      const sh = smooth(seg(u, 0.5, 0.65)) * (1 - go);
      P.eyes = 'angry';
      P.neck = 1.1 * pull * (1 - go);
      P.stab = 1.15 * smooth(go) * (1 - back);
      P.aim = Math.min(1, P.stab);
      P.sxz *= 1 + 0.06 * pull * (1 - go); // 겨누며 깃을 부풀림
      P.z = -0.016 * pull * (1 - go) + 0.016 * P.stab;
      P.rx = -0.08 * pull * (1 - go) + 0.08 * P.stab;
      P.crouch = 1.0 * pull * (1 - go);
      P.y = -crouchDrop(P.crouch);
      P.rz = Math.sin(u * 55) * 0.025 * sh;
      P.tilt = Math.sin(u * 70) * 0.06 * sh;
      if (u >= HIT && u < 1.4) P.rz = Math.sin(u * 60) * 0.03 * (1 - seg(u, HIT, 1.4));
      if (once('stab', HIT)) C.puffs(beakTip, 0.0, 3, { size: 0.4, spread: 0.01, rise: 0.02 });
      return true;
    }
    if (state === 'notice') {
      // 깜짝: 목을 꼿꼿이 쭉 뽑아 올리고 댕기 깃이 쭈뼛, 고개를 홱 돌려 쳐다봄 (키 큰 새라 폴짝 뛰지 않음)
      const up = outBack(seg(u, 0.05, 0.3)) * (1 - smooth(seg(u, 1.0, 1.4)));
      P.neck = -0.35 * up;
      P.crest = up;
      P.tilt = 0.25 * Math.sin(seg(u, 0.3, 0.9) * PI) * Math.sin(u * 7);
      P.sxz *= 1 + 0.04 * up; // 깃을 살짝 부풀림
      P.eyeS = 1 + 0.35 * up;
      P.blink = 1;
      P.bang = u < 0.08 ? 0 : u < 1.0 ? outBack(seg(u, 0.08, 0.28)) : 1 - seg(u, 1.0, 1.3);
      P.perk = up;
      return true;
    }
    if (state === 'angry') {
      // 성남: 목을 S 자로 깊이 당겨 부리를 겨누고, 날개를 반쯤 펴 어깨를 부풀리며 댕기 깃을 곤두세움 · 부리를 딱딱
      const on = smooth(seg(u, 0.08, 0.25)) * (1 - smooth(seg(u, 0.85, 1.1)));
      P.neck = 0.8 * on;
      P.crest = on;
      P.wing = u < 0.95 ? smooth(seg(u, 0.08, 0.25)) * (0.5 + 0.12 * Math.sin(u * 16)) : 0; // 편 채로 있다가 한 번에 접어 들임 (서서히 내리면 날개가 아래로 축 처져 보임)
      P.sxz *= 1 + 0.07 * on;
      P.aim = 0.4 * on;
      P.rz = Math.sin(u * 40) * 0.015 * on;
      P.gulp = 0.4 * on * Math.max(0, Math.sin(u * 30)); // 부리 딱딱
      P.eyes = 'angry';
      P.blink = 1;
      P.anger = angerPulse(u - 0.12, t);
      P.red = 0.15 * on;
      P.perk = on;
      return true;
    }
    if (state === 'hit') {
      // 맞음: 몸은 꼿꼿이 둔 채 목을 움찔 뒤로 접고 몸을 부르르, 깃털이 날림 (날개를 펴면 접히는 동안 축 처져 보여서 펴지 않음)
      if (once('fx', 0)) hooks.hitFx();
      const w = wobble(u, 6, 26);
      P.flash = u < 0.12 ? 1 - u / 0.12 : 0;
      P.neck = 0.7 * Math.exp(-6 * u) - 0.1 * w;
      P.tilt = 0.2 * w;
      P.z = -0.012 * Math.sin(Math.min(1, u / 0.6) * PI);
      P.rx = -0.08 * Math.exp(-6 * u);
      P.sy *= 1 - 0.05 * w;
      P.eyes = u < 0.6 ? 'squint' : 'open';
      P.crest = 0.6 * Math.exp(-4 * u);
      return true;
    }
    if (state === 'die') {
      // 쓰러짐: 비틀 → 긴 다리가 꺾이며 주저앉음 → 옆으로 쿵, 목이 힘없이 땅에 늘어짐 → 펑
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.15 ? 1 - u / 0.15 : 0;
      const sway = seg(u, 0, 0.35), sit = smooth(seg(u, 0.25, 0.5)), fall = smooth(seg(u, 0.45, 0.68));
      P.tilt = 0.3 * Math.sin(sway * PI * 2) * (1 - fall);
      P.rz = 0.12 * Math.sin(sway * PI * 2) * (1 - sit) + (PI / 2) * fall;
      P.crouch = 1.6 * sit * (1 - fall);
      P.y = -crouchDrop(P.crouch) + hooks.lie * fall + 0.004 * Math.abs(wobble(u - 0.68, 7, 30));
      P.neck = 0.6 * sit * (1 - fall) - 0.2 * fall;
      P.wing = 0.25 * Math.sin(seg(u, 0.4, 0.75) * PI); // 쓰러지며 날개가 힘없이 퍼덕
      P.eyes = u < 0.3 ? 'squint' : 'dead';
      P.blink = 1;
      P.limp = fall;
      if (once('thud', 0.68)) C.chips(chip, [GREY, PLUME], trunk, 0, 4, 0.18);
      if (u > 1.25) P.show = u < 1.4 ? 1 + 0.12 * seg(u, 1.25, 1.4) : 1.12 * (1 - smooth(seg(u, 1.4, 1.52)));
      if (once('puff', 1.4)) { C.poof(core, 0.05); hooks.dieFx(); }
      return true;
    }
    return false;
  };

  // 목 휘기: 몸 기준 yz 평면에서 마디 셋을 이어 매끈한 곡선 → 둘레를 따라 관을 다시 그림
  const pts = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const _p = new THREE.Vector3(), _t = new THREE.Vector3();
  let neckKey = '';
  const bendNeck = (A) => {
    const key = A.map((a) => a.toFixed(4)).join();
    if (key === neckKey) return;
    neckKey = key;
    pts[1].set(...NECK_BASE);
    pts[0].set(0, NECK_BASE[1] - 0.012 * Math.cos(A[0]), NECK_BASE[2] - 0.012 * Math.sin(A[0]));
    for (let i = 0; i < 3; i++) pts[i + 2].set(0, pts[i + 1].y + NECK_L[i] * Math.cos(A[i]), pts[i + 1].z + NECK_L[i] * Math.sin(A[i]));
    pts[5].set(0, pts[4].y + 0.009 * Math.cos(A[2]), pts[4].z + 0.009 * Math.sin(A[2]));
    curve.updateArcLengths();
    const P = neckGeo.attributes.position;
    for (let i = 0; i <= NR; i++) {
      const t = i / NR;
      curve.getPointAt(t, _p);
      curve.getTangentAt(t, _t);
      const r = lerp(0.0088, 0.0062, smooth(Math.min(1, t * 1.15))) + 0.0012 * smooth(Math.max(0, (t - 0.85) / 0.15)); // 뿌리는 굵고 머리 쪽은 가늘게, 머리 밑에서 살짝 넓어져 머리와 매끈하게 이어짐 (막대사탕처럼 꺾이지 않게)
      for (let j = 0; j < NA; j++) {
        const a = (j / NA) * PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        P.setXYZ(i * NA + j, ca * r, _p.y + sa * r * -_t.z, _p.z + sa * r * _t.y); // 옆(x) · 앞(관에 수직인 yz 방향)
      }
    }
    P.needsUpdate = true;
    neckGeo.computeVertexNormals();
    neckGeo.computeBoundingSphere();
  };

  const _q = new THREE.Quaternion(), _e = new THREE.Euler(), ID = new THREE.Quaternion();
  let openK = 0, openHold = 0;
  hooks.apply = (P, { dt }) => {
    P.red = Math.min(P.red, 0.15); // 성나도 잿빛 몸이 분홍으로 물들지 않게
    core.position.y = lift; // 나들이 높이
    const n = P.neck ?? 0, s = P.stab ?? 0, d = P.dip ?? 0;
    trunk.rotation.x = lerp(TILT, 0.05, P.level ?? 0) + 0.24 * d; // 서 있을 땐 앞이 들리고, 날 땐 수평, 콕 할 땐 앞으로 숙임
    // 목 마디 각도 (몸 기준, 위로 0 · 앞으로 +): 움츠리면 S 가 깊어지고, 찌르면 앞으로 눕듯 쭉 펴짐
    // 평소엔 완만한 곡선(거의 곧게 선 목), 움츠릴수록(n) S 자가 깊어짐
    const fix = TILT_FIX * (1 - (P.level ?? 0)) + 0; // 날 땐 몸이 수평이라 되돌릴 것 없음
    const A0 = 0.32 + fix + 0.5 * n + 1.0 * s + 0.62 * d; // 숙일 땐 목이 몸 밑으로 말려 들어가지 않게 앞으로
    const A1 = A0 - 0.42 - 1.15 * n + 0.5 * s + 0.5 * d;
    const A2 = A1 + 0.22 + 0.8 * n - 0.05 * s + 0.3 * d;
    bendNeck([A0, A1, A2]);
    head.position.copy(pts[4]);
    let ha = 0.35 + fix - 0.2 * s + 0.45 * d; // 숙일 때 부리는 아래로 (몸이 숙는 만큼 덜 돌려 뒤를 향하지 않게) // 부리 방향 (0 이 수평, + 아래)
    ha = lerp(ha, 0.2 + fix, Math.min(1, P.aim ?? 0)); // 찌를 땐 부리를 앞으로 곧게
    head.rotation.set(ha, 0, P.tilt ?? 0);
    head.scale.setScalar(1 + 0.06 * (P.gulp ?? 0));
    crest.forEach((f, i) => (f.rotation.x = -0.12 - 0.1 * i + 0.95 * (P.crest ?? 0) + Math.sin(performance.now() / 400 + i) * 0.06 * (1 - (P.crest ?? 0)) + Math.sin(performance.now() / 60 + i) * 0.05 * (P.crest ?? 0))); // 놀라거나 성나면 댕기 깃이 쭈뼛 솟음
    fish.visible = (P.fishK ?? 0) > 0;
    if (fish.visible) { fish.rotation.x = Math.sin(performance.now() / 45) * 0.35; fish.userData.tail.rotation.y = Math.sin(performance.now() / 30) * 0.6; } // 물고기 파닥
    // 다리: 엉덩이 · 발목 · 발가락 마디가 따로 움직임
    // 걸음 한 바퀴 = 디딤(발은 땅에 평평, 다리가 앞→뒤로 쓸림) → 들기(발목이 뒤로 접히며 발이 들리고 발가락이 오므라짐) → 앞으로 뻗어 내디딤
    legs.forEach(({ hip, tars, foot, toes }, i) => {
      let th = 0, ank = 0, curl = 0;
      if (P.step) {
        const ph = (((P.step + i) / 2) % 1 + 1) % 1;
        if (ph < 0.58) th = lerp(-0.32, 0.3, ph / 0.58); // 디딤: 몸이 앞으로 나가며 다리가 뒤로
        else {
          const w = (ph - 0.58) / 0.42, lift = Math.sin(w * PI);
          th = lerp(0.3, -0.32, smooth(w)) - 0.25 * lift; // 들어서 앞으로 (허벅지를 살짝 더 들어 올림)
          ank = 1.25 * Math.sin(Math.min(1, w * 1.25) * PI) ; // 발목이 뒤로 접혔다가 내디딜 땐 쭉 펴짐
          curl = lift; // 들린 발은 발가락을 오므림
        }
      }
      const up = i === 1 ? P.oneLeg ?? 0 : 0; // 외다리: 정강이를 앞으로, 발목을 뒤로 접어 발을 배 밑 깃털 속에 넣음
      const tk = P.tuck ?? 0; // 날 땐 다리를 뒤로 쭉
      const lp = P.limp ?? 0, cr = P.crouch ?? 0;
      const stand = (1 - up) * (1 - tk) * (1 - lp);
      th += (Math.asin(THREE.MathUtils.clamp((P.z ?? 0) / (HIP - 0.0012), -0.6, 0.6)) - 0.35 * cr) * stand; // 몸이 앞뒤로 쏠려도 발은 땅에 그대로
      ank += 0.7 * cr * stand;
      th = th * (1 - up) * (1 - tk) * (1 - lp) - 0.55 * up + 1.4 * tk - 0.5 * lp;
      ank = ank * (1 - up) * (1 - tk) * (1 - lp) + 2.55 * up + 0.1 * tk + 1.5 * lp; // 쓰러지면 다리를 힘없이 오므림
      curl = Math.max(curl * (1 - tk), up, 0.8 * tk, lp);
      hip.rotation.x = th;
      hip.rotation.z = (i ? -1 : 1) * 0.15 * P.limp;
      hip.scale.y = 1;
      tars.rotation.x = ank;
      // 발은 땅에 닿아 있는 동안 늘 평평하게 (위 마디들의 기울기를 되돌림), 들리면 발끝이 아래로 처짐
      const flat = -(th + ank);
      foot.rotation.x = lerp(flat, flat + 0.7, curl * (1 - tk)) * (1 - Math.max(up, tk, lp)) + (0.6 * up + 0.2 * tk + 0.6 * lp);
      toes.forEach((tg) => {
        const c = curl;
        tg.rotation.set(tg.userData.back ? -0.6 * c : 0.9 * c, tg.userData.yaw * (1 - 0.6 * c), 0, 'YXZ'); // 오므릴 땐 앞발가락은 아래로 말리고 서로 모임
      });
    });
    // 날개: 접고 펴기는 따로 천천히 (퍼덕이다 잠깐 내려와도 접은 날개로 깜빡 바뀌지 않게)
    const spread = Math.max(0, P.wing ?? 0); // 쓰러져 누우면 날개를 접어 몸에 붙임 (편 채로 누우면 날개가 X 자로 엉켜 보임)
    if (spread > 0.12) openHold = 0.25; else openHold -= dt;
    const want = openHold > 0 ? 1 : 0;
    openK += (want - openK) * Math.min(1, dt * (want ? 10 : 6));
    const fold = 1 - smooth(openK);
    const sp = spread > 0.12 ? spread : Math.max(spread, 0.45); // 접는 동안엔 날개를 아래로 축 늘어뜨리지 않고 옆으로 든 채 접어 들임
    for (const w of wings) {
      _q.setFromEuler(_e.set(0.25 * P.limp, w.s * (0.12 + 0.5 * P.limp), w.s * (1.25 * sp - 0.4 - 1.65 * P.limp))); // 어깨에서 위아래로 퍼덕 (살짝 뒤로 젖힘)
      w.arm.quaternion.slerpQuaternions(_q, w.qFold, fold);
      w.arm.position.lerpVectors(SPREAD_AT(w.s), FOLD_AT(w.s), fold);
      _q.setFromEuler(_e.set(0, 0, -w.s * (0.15 + 0.35 * (sp - 0.7)))); // 손은 날갯짓을 한 박자 늦게 따라 휨
      w.hand.quaternion.slerpQuaternions(_q, ID, fold);
      w.secs.forEach((f, i) => (f.rotation.y = -w.s * lerp(f.userData.spread, 1.4 + i * 0.025, fold)));
      w.prims.forEach((f, i) => (f.rotation.y = -w.s * lerp(f.userData.spread, 1.5 + (i - 2.5) * 0.02, fold)));
      // 깃털 날개 → 몸을 감싼 접은 날개로 이어지게:
      // 접어 가는 동안 접은 날개가 어깨에서부터 꽁무니 쪽으로 몸을 따라 스르르 덮여 나가고 (깃털 날개 밑에서),
      // 다 덮일 무렵 깃털 날개는 어깨 쪽으로 오므라들며 그 속으로 들어감. 펼 땐 거꾸로
      const reveal = smooth(THREE.MathUtils.clamp((fold - 0.3) / 0.55, 0, 1));
      const rows = Math.round(reveal * SHELL_NT);
      w.shell.visible = rows > 0;
      w.shell.geometry.setDrawRange(0, rows * SHELL_NV * 6);
      const sink = smooth(THREE.MathUtils.clamp((fold - 0.55) / 0.43, 0, 1));
      const sc = (1 - 0.25 * fold) * (1 - 0.9 * sink);
      w.arm.scale.set(sc, Math.max(sc, 0.3), Math.max(sc, 0.3)); // 길이(날개폭)부터 줄여 깃 끝이 꽁지 밖으로 튀어나오지 않게
      w.arm.visible = fold < 0.995;
    }
  };

  C.api.setAir = (h, mv = 0, br = 0, sh = 0, dn = 0) => { lift = h; move = mv; brake = br; shake = sh; down = dn; };
  return C.api;
}
