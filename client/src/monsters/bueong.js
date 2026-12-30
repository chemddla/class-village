// 부엉이: 깊은 숲 이끼 골짜기(Lv28~)에 사는 동글동글 부엉이. 커다란 얼굴판에 왕눈, 머리 위 귀깃 둘, 날개를 접고 뒤뚱뒤뚱
// 특기: 고개를 뒤로 빙 돌렸다가 부엉부엉 · 공격: 날개를 펴고 퍼덕 날아올라 앞으로 내리꽂기 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, lerp } from './forestkit.js';

export const BUEONG_MOTIONS = {
  walk: { label: '걷기 (뒤뚱)', loop: true },
  hoot: { label: '고개 빙 · 부엉부엉', dur: 2.6 },
  attack: { label: '공격 (날아 내리꽂기)', dur: 1.5 },
  soar: { label: '날아올라 빙빙 (한밤 급강하)', loop: true },
  air: { label: '날기 (숲 나들이)', loop: true }, // 나들이: 높이·빠르기는 게임이 setAir 로 (plaza-monsters.js)
  perch: { label: '나무 위에 앉아 쉬기', loop: true }, // 스킬: 높이는 plaza-monsters 가 정함 (monskill.js)
};

const TOP = 0.13;
const LEG = 0.009; // 다리 길이: 몸을 이만큼 띄우고 발은 땅에 (다리가 몸 밑으로 보이게)

export function createBueong({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '부엉이', motions: BUEONG_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.0025 + LEG });
  const { core, add, mat, hooks } = C;
  const BROWN = mat('#8b6a4a', 0.9);
  const DARK = mat('#5e4430', 0.9);
  const CREAM = mat('#ecdcbc', 0.95);
  const DISC = mat('#f2c08a', 0.95); // 살구빛 얼굴판
  const BEAK = mat('#f0a43a', 0.5);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 몸: 아래쪽 달걀 몸통 + 크림색 가슴(점무늬)
  add(sph(1, 22, 16).scale(0.04, 0.042, 0.037).translate(0, 0.042, 0), BROWN, core, '몸');
  add(sph(1, 16, 12).scale(0.026, 0.028, 0.014).translate(0, 0.036, 0.026), CREAM, core, '가슴');
  // 가슴 무늬: 크림 가슴 겉면에 짙은 밤색 깃 끝 무늬가 줄지어 (예전 원뿔 점은 가슴 속에 묻혀 거의 안 보였다)
  const CHEST = { c: [0, 0.036, 0.026], r: [0.026, 0.028, 0.014] };
  const MARK = new THREE.SphereGeometry(1, 6, 4);
  for (const [x, y] of [[-0.008, 0.049], [0.008, 0.049], [-0.014, 0.037], [0, 0.039], [0.014, 0.037], [-0.007, 0.026], [0.007, 0.026]]) {
    const [cx, cy, cz] = CHEST.c, [rx, ry, rz] = CHEST.r;
    const q = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2;
    if (q <= 0) continue;
    const z = cz + rz * Math.sqrt(q);
    const n = new THREE.Vector3((x - cx) / rx ** 2, (y - cy) / ry ** 2, (z - cz) / rz ** 2).normalize();
    const o = add(MARK, DARK, core, '가슴 무늬', 0);
    o.userData.noOutline = true;
    o.scale.set(0.0017, 0.0027, 0.0006); // 세로로 길쭉한 깃 끝 (작고 드문드문: 크고 많으면 초코칩 쿠키 같았다)
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    o.position.set(x, y, z).addScaledVector(n, 0.0002);
  }
  // 목: 머리와 몸 사이를 메워 눈사람처럼 두 공이 겹쳐 보이지 않게 (부엉이는 목이 안 보임)
  add(sph(1, 20, 14).scale(0.035, 0.022, 0.032).translate(0, 0.071, -0.002), BROWN, core, '목');
  // 등 무늬: 등과 뒤통수에 크림 점 · 꽁지깃
  for (const [x, y, z] of [[-0.014, 0.06, -0.034], [0.012, 0.064, -0.033], [0, 0.05, -0.037], [-0.02, 0.042, -0.031], [0.019, 0.045, -0.031], [-0.008, 0.032, -0.036], [0.009, 0.028, -0.035]]) {
    const n = new THREE.Vector3(x / 0.04 ** 2, (y - 0.042) / 0.042 ** 2, z / 0.037 ** 2).normalize();
    const o = add(MARK, CREAM, core, '등 점', 0);
    o.userData.noOutline = true;
    o.scale.set(0.0028, 0.002, 0.0006);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    o.position.set(x, y, z).addScaledVector(n, 0.0004);
  }
  // 꽁지깃: 몸 뒤 아래로 짧고 넓은 꽁지 한 장 (부엉이 꽁지는 짧아 접은 날개 밑으로 살짝만 보임)
  // 예전엔 납작한 덩어리를 뒤로 눕혀 뒤에서 짙은 콧수염 덩어리 같았고, 깃 셋으로 나누면 작은 손가락 같았다
  {
    const o = add(new THREE.SphereGeometry(1, 16, 10).scale(0.0085, 0.0075, 0.0018).translate(0, -0.006, 0), DARK, core, '꽁지깃', 0.0012); // 크기는 모양에 넣어야 테두리 선이 보임
    o.position.set(0, 0.022, -0.029);
    o.rotation.x = 0.5; // 끝이 뒤·아래로
  }
  // 머리 (고개 돌리기): 동그란 머리 · 얼굴판 둘 · 부리 · 귀깃
  const head = new THREE.Group();
  head.position.set(0, 0.078, 0);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.006, 0], r: [0.038, 0.032, 0.034] };
  add(sph(1, 22, 16).scale(...HEAD.r).translate(...HEAD.c), BROWN, head, '머리');
  // 얼굴판: 큼직한 동그라미 둘이 가운데에서 거의 맞닿음 (부엉이 눈테)
  // 얼굴판: 머리 겉면에 그대로 덮은 동그란 판 (앞에서 보면 딱 동그라미 · 머리에 가려지지 않음, 가운데만 살짝 볼록)
  const LIFT = 0.0012;
  const DISC_SHAPE = { parent: head, c: HEAD.c, r: HEAD.r.map((v) => v + LIFT + 0.0026) }; // 눈 그림은 판 겉면 위에 (판 가운데 볼록 + 판을 앞으로 당겨 그리는 몫만큼 더 띄움: 같은 높이면 아래에서 볼 때 판이 한쪽 눈을 덮어 흐렸다)
  const discs = [-1, 1].map(() => DISC_SHAPE);
  const onHead = (x, y, push) => {
    const [cx, cy, cz] = HEAD.c, [rx, ry, rz] = HEAD.r;
    const z = cz + rz * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2));
    const n = new THREE.Vector3((x - cx) / rx ** 2, (y - cy) / ry ** 2, (z - cz) / rz ** 2).normalize();
    return new THREE.Vector3(x, y, z).addScaledVector(n, push);
  };
  for (const s of [-1, 1]) {
    const DX = s * 0.0158, DY = 0.007, R = 0.0152, RN = 6, AN = 32, pos = [], idx = [];
    for (let i = 0; i <= RN; i++) for (let j = 0; j < (i ? AN : 1); j++) {
      const rho = i / RN, a = (j / AN) * PI * 2;
      const p = onHead(DX + Math.cos(a) * R * rho, DY + Math.sin(a) * R * rho, LIFT * 0.5 + 0.0012 * (1 - rho * rho));
      pos.push(p.x, p.y, p.z);
    }
    for (let j = 0; j < AN; j++) idx.push(0, 1 + j, 1 + ((j + 1) % AN));
    for (let i = 1; i < RN; i++) for (let j = 0; j < AN; j++) {
      const a0 = 1 + (i - 1) * AN + j, a1 = 1 + (i - 1) * AN + ((j + 1) % AN);
      idx.push(a0, a0 + AN, a1, a1, a0 + AN, a1 + AN);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const o = add(g, DISC, head, '얼굴판', 0);
    o.userData.noOutline = true;
    o.material.polygonOffset = true; o.material.polygonOffsetFactor = -1;
  }
  const beak = add(new THREE.ConeGeometry(0.0055, 0.014, 8).rotateX(PI * 0.62), BEAK, head, '부리');
  beak.position.set(0, -0.003, 0.036);
  // 귀깃: 머리 위 양옆에 길게 솟은 깃 다발. 밑은 머리에 묻히고 넓으며, 위로 갈수록 가늘어져 끝이 뾰족하고 바깥으로 살짝 휨
  // 앞 깃 둘이 끝에서 살짝 갈라지고, 뒤에 짙은 깃 하나가 겹쳐 테두리처럼 보임
  // (예전엔 끝이 둥근 깃 셋을 부채처럼 펼쳐 작은 손가락 같았고, 넓적한 한 장은 고양이 귀 같았다)
  const tuftGeo = (bend) => { // bend: 끝이 휘는 쪽 (+x 또는 -x). 좌우를 scale 음수로 뒤집으면 테두리 선이 사라져서 모양 자체를 따로 만듦
    const g = new THREE.SphereGeometry(1, 10, 8).translate(0, 1, 0);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const t = p.getY(k) / 2; // 0 밑 ~ 1 끝
      const w = Math.pow(1 - t, 0.6) * 1.3; // 위로 갈수록 가늘게 → 뾰족한 끝
      p.setX(k, p.getX(k) * w + bend * 0.5 * t * t);
      p.setZ(k, p.getZ(k) * w);
    }
    g.computeVertexNormals();
    return g;
  };
  for (const s of [-1, 1]) {
    const tuft = new THREE.Group();
    tuft.position.set(s * 0.022, 0.025, 0.003); // 밑동은 머리 속에 묻어 이음매가 안 보이게
    tuft.rotation.set(-0.2, 0, -s * 0.28);
    head.add(tuft);
    // [옆 자리, 앞뒤, 길이, 너비, 기울기, 색]: 뒤 짙은 깃(가장 김) · 바깥 앞 깃 · 안쪽 앞 깃(짧음)
    for (const [dx, dz, len, wid, tilt, m] of [[0.0012, -0.0022, 0.026, 0.0068, -0.05, DARK], [0.0016, 0.0006, 0.023, 0.0058, -0.1, BROWN], [-0.0024, 0.0006, 0.018, 0.0052, 0.14, BROWN]]) {
      const f = add(tuftGeo(s).scale(wid, len / 2, wid * 0.55), m, tuft, '귀깃', 0.0014); // 크기는 모양에 넣음: 부품을 scale 로 줄이면 테두리 선도 같이 줄어 안 보였다
      f.position.set(s * dx, 0, dz);
      f.rotation.z = s * tilt;
    }
  }
  C.makeFace(HEAD, { eye: 0.05, gap: 0.0158, y: 0.007, eyeShapes: discs, mouth: 'smile', mouthY: -0.014, mouthW: 0.009 }); // 볼터치는 얼굴판에 덮여 뺌
  core.traverse((o) => { if (o.name === '눈') { o.material.roughness = 1; o.material.metalness = 0; } }); // 눈 그림이 빛을 받아 번들거리면 한쪽 눈동자가 갈색으로 흐려 보였다
  // 날개: 다른 새들처럼 몸 옆구리 겉면을 따라 휘어 착 붙은 접은 날개 (어깨는 둥글고 아래·뒤로 갈수록 뾰족, 끝에 깃털 결)
  // 몸(타원) 겉면 위 자리로 바로 잼: t 어깨(0) → 날개 끝(1), v 앞(-1) ~ 뒤(+1). 어깨를 축으로 퍼덕일 때 벌어짐
  const BODY_C = [0, 0.042, 0], BODY_R = [0.04, 0.042, 0.037];
  const WING_TEX = (() => {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256;
    const g = cv.getContext('2d');
    g.fillStyle = '#6b4a30'; g.fillRect(0, 0, 128, 256); // 접은 날개 바탕: 몸보다 진한 밤색
    g.fillStyle = '#82603f'; g.beginPath(); g.ellipse(64, 30, 72, 58, 0, 0, PI * 2); g.fill(); // 어깨 덮깃은 조금 밝게
    g.fillStyle = '#e6cfa2'; // 덮깃의 크림 점
    for (const [x, y] of [[38, 30], [70, 22], [96, 40], [52, 58], [84, 66]]) { g.beginPath(); g.ellipse(x, y, 5, 4, 0, 0, PI * 2); g.fill(); }
    g.fillStyle = 'rgba(226,200,150,0.6)'; // 긴 깃의 옅은 가로 줄무늬 두 줄 (부엉이 날개깃 무늬)
    for (const y of [140, 190]) g.fillRect(0, y, 128, 10);
    g.strokeStyle = 'rgba(60,38,22,0.55)'; g.lineWidth = 3; // 깃 사이 결
    for (let x = 22; x < 128; x += 28) { g.beginPath(); g.moveTo(x, 110); g.lineTo(x + 6, 256); g.stroke(); }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const WING = new THREE.MeshStandardMaterial({ map: WING_TEX, roughness: 0.9 });
  const onBody = (sx, phi, y, push) => { // 몸 옆 자리 (phi: 옆에서 뒤쪽으로 돈 각도)
    const k = Math.sqrt(Math.max(0, 1 - ((y - BODY_C[1]) / BODY_R[1]) ** 2));
    const p = new THREE.Vector3(sx * BODY_R[0] * k * Math.cos(phi), y, -BODY_R[2] * k * Math.sin(phi));
    const n = new THREE.Vector3(p.x / BODY_R[0] ** 2, (y - BODY_C[1]) / BODY_R[1] ** 2, p.z / BODY_R[2] ** 2).normalize();
    return p.addScaledVector(n, push);
  };
  // 접은 날개: 어깨에서 발 바로 위까지 옆구리를 넓게 덮음. 앞 가장자리는 가슴 옆까지, 아래 끝은 깃 끝처럼 들쭉날쭉
  const Y0 = 0.066, Y1 = 0.009; // 어깨 높이 · 아래 끝 높이
  const FRONT = (t) => lerp(-0.85, -0.7, t), BACK = (t) => lerp(0.45, 0.75, t); // 앞·뒤 가장자리 (옆에서 뒤로 돈 각도)
  const round = (t) => (t < 0.38 ? Math.sqrt(1 - ((0.38 - t) / 0.38) ** 2) : 1); // 어깨는 둥글게 모임
  const narrow = (t) => (t < 0.55 ? 1 : 1 - 0.25 * smooth((t - 0.55) / 0.45)) * (t < 0.8 ? 1 : 0.6 + 0.4 * Math.sqrt(1 - ((t - 0.8) / 0.2) ** 2)); // 아래로 갈수록 살짝 모이고 끝은 둥글게 (U 자)
  const half = (t) => ((BACK(t) - FRONT(t)) / 2) * round(t) * narrow(t);
  const mid = (t) => (BACK(t) + FRONT(t)) / 2;
  const tipY = (v) => 0.0035 * Math.abs(Math.sin((v + 1) * PI * 2.5)) * (0.4 + 0.6 * (v + 1) / 2); // 아래 끝 깃 다섯 가닥 (뒤로 갈수록 길게)
  // 깃털처럼 말랑한 판: 찍은 점을 지나는 매끈한 윤곽(x 바깥, y 앞)을 둥글게 부풀려 뽑고, 뿌리는 두툼·끝은 얇게, 위로 살짝 불룩
  // 칸은 작게: 접고 있어 안 보일 때도 외곽선까지 함께 그려져, 부엉이 한 마리의 3분의 1이 이 날개였다
  const outline = (pts, n = 56) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal')
    .getPoints(n).slice(0, -1).map((v) => new THREE.Vector2(v.x, v.y));
  const softPlate = (pts, s, warp) => {
    let geo = new THREE.ExtrudeGeometry(new THREE.Shape(outline(pts)), { depth: 0.001, bevelEnabled: true, bevelThickness: 0.0028, bevelSize: 0.0018, bevelSegments: 2, curveSegments: 4 })
      .translate(0, 0, -0.0005).rotateX(PI / 2);
    geo.deleteAttribute('uv'); geo.deleteAttribute('normal');
    geo = mergeVertices(geo);
    geo.computeBoundingBox();
    const bb = geo.boundingBox, pos = geo.attributes.position, uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      let u = (pos.getX(i) - bb.min.x) / (bb.max.x - bb.min.x);
      if (s < 0) u = 1 - u;
      const v = (pos.getZ(i) - bb.min.z) / (bb.max.z - bb.min.z); // 0 뒤 ~ 1 앞 (rotateX 로 윤곽의 앞(+y)이 +z 가 됨)
      const [sy, oy] = warp(u, v);
      pos.setY(i, pos.getY(i) * sy + oy);
      uv[i * 2] = u; uv[i * 2 + 1] = v;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    return geo;
  };
  const wingWarp = (t0, t1) => (u, v) => { const t = t0 + (t1 - t0) * u; return [(1 - 0.55 * t) * (0.65 + 0.5 * v), 0.0022 * (1 - (2 * v - 1) ** 2) - 0.004 * t * t]; };
  // 팔: 앞 가장자리는 둥글고 넓게, 뒤 가장자리는 깃 끝처럼 물결
  const ARM_SHAPE = [[0, 0.012], [0.012, 0.015], [0.026, 0.014], [0.035, 0.009], [0.037, -0.004], [0.035, -0.022], [0.029, -0.027], [0.023, -0.024],
    [0.017, -0.028], [0.011, -0.025], [0.005, -0.027], [-0.002, -0.019], [-0.004, 0]];
  // 손: 둥근 끝에 손가락처럼 갈라진 첫째날개깃 다섯 가닥
  const HAND_SHAPE = [[-0.004, 0.009], [0.01, 0.011], [0.021, 0.009], [0.03, 0.005], [0.038, 0.0], [0.033, -0.003], [0.039, -0.007], [0.033, -0.01],
    [0.037, -0.014], [0.03, -0.016], [0.032, -0.021], [0.024, -0.021], [0.023, -0.026], [0.016, -0.024], [0.01, -0.027], [0.004, -0.024], [-0.004, -0.023]];
  // 편 날개 무늬 (가로 u 뿌리→끝, 세로 위가 앞 가장자리): 앞쪽은 크림 점이 박힌 덮깃, 뒤쪽 날개깃은 옅은 가로띠, 손 끝은 짙게
  const wingTex = (hand) => {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
    const g = cv.getContext('2d');
    g.fillStyle = '#6b4a30'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#82603f'; g.fillRect(0, 0, 128, hand ? 18 : 26); // 앞쪽 덮깃
    g.fillStyle = '#e6cfa2';
    for (let x = 10; x < 128; x += 22) { g.beginPath(); g.ellipse(x, hand ? 9 : 12, 4, 3, 0, 0, PI * 2); g.fill(); }
    g.fillStyle = 'rgba(226,200,150,0.6)'; // 날개깃 가로띠 두 줄: 깃 길이를 가로지름 (앞 가장자리와 나란히, 옅게)
    for (const y of hand ? [32, 48] : [38, 52]) g.fillRect(0, y, 128, 6);
    g.strokeStyle = 'rgba(60,38,22,0.35)'; g.lineWidth = 2; // 깃 사이 결: 뒤쪽으로 (옅게, 띄엄띄엄)
    for (let x = 12; x < 128; x += 24) { g.beginPath(); g.moveTo(x, hand ? 18 : 26); g.lineTo(x + (hand ? 10 : 3), 64); g.stroke(); }
    if (hand) { const gr = g.createLinearGradient(90, 0, 128, 0); gr.addColorStop(0, 'rgba(58,38,24,0)'); gr.addColorStop(1, 'rgba(58,38,24,0.75)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 64); }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
  };
  const WS = 1.15; // 날개 크기 (부엉이는 몸에 비해 날개가 넓음)
  const ARM_MAT = wingTex(false), HAND_MAT = wingTex(true);
  const wings = [-1, 1].map((s) => {
    const NT = 16, NV = 12, pos = [], uv = [], idx = [];
    const pivot = onBody(s, 0, Y0, 0);
    for (let i = 0; i <= NT; i++) {
      const t = i / NT;
      for (let j = 0; j <= NV; j++) {
        const v = (j / NV) * 2 - 1;
        const edge = Math.min(1, (1 - Math.abs(v)) / 0.25) * Math.min(1, (1 - t) / 0.08) * Math.min(1, t / 0.08 + 0.3);
        const p = onBody(s, mid(t) + v * half(t), lerp(Y0, Y1 + tipY(v), t), 0.0008 + 0.0032 * smooth(edge)).sub(pivot); // 가장자리는 몸에 딱, 가운데는 도톰
        pos.push(p.x, p.y, p.z);
        uv.push((v + 1) / 2, 1 - t);
      }
    }
    for (let i = 0; i < NT; i++) for (let j = 0; j < NV; j++) {
      const a0 = i * (NV + 1) + j, b0 = a0 + NV + 1;
      if (s > 0) idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); else idx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0); // 겉면이 바깥을 보게
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const shell = add(geo, WING, core, '접은날개', 0.0012);
    shell.position.copy(pivot);

    // 편 날개: 비둘기·까치처럼 팔·손 두 마디 날개판. 넓고 둥근 부엉이 날개, 손 끝은 손가락처럼 갈라진 깃
    const arm = new THREE.Group();
    arm.position.set(s * 0.03, 0.062, -0.002); // 어깨: 몸 겉면 조금 안쪽 (날개를 젖혀도 뿌리가 뜨지 않게)
    core.add(arm);
    add(softPlate(ARM_SHAPE.map(([x, y]) => [s * x * WS, y * WS]), s, wingWarp(0, 0.5)), ARM_MAT, arm, '날개', 0.0012);
    const hand = new THREE.Group();
    hand.position.set(s * 0.032 * WS, 0, 0);
    arm.add(hand);
    add(softPlate(HAND_SHAPE.map(([x, y]) => [s * x * WS, y * WS]), s, wingWarp(0.5, 1)), HAND_MAT, hand, '날개', 0.0012);
    // 접은 자세: 날개 끝은 뒤·아래로, 앞 가장자리는 위로 세워 옆구리에 붙임 (손은 팔 위로 겹쳐 접힘)
    const qFold = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.0, s * PI / 2, s * PI / 2, 'XZY'));
    return { s, arm, hand, shell, qFold };
  });
  // 발: 비둘기·참새처럼 발가락이 갈라진 새 발. 부엉이답게 깃털 덮인 짧은 발목, 통통한 노란 발가락 셋 + 뒤로 하나, 끝엔 휘어진 까만 발톱
  const TOE = mat('#f0b442', 0.55), CLAW = mat('#2e2620', 0.45);
  const feet = [-1, 1].map((s) => {
    const hip = new THREE.Group(); // 다리 뿌리 (날 때 여기서 발을 뒤로 접음)
    hip.position.set(s * 0.0095, 0.0058, 0.004); // 몸 한가운데 밑 (무게 중심 아래): 몸은 다리 길이만큼 떠 있음
    core.add(hip);
    const f = new THREE.Group();
    f.position.set(0, -0.003 - LEG, 0); // 발은 땅에
    f.rotation.y = s * 0.18; // 발끝이 살짝 바깥으로
    hip.add(f);
    add(new THREE.CapsuleGeometry(0.0045, LEG, 2, 10).translate(0, 0.003 + LEG / 2, 0), BROWN, f, '다리'); // 깃털 덮인 통통한 다리: 발에서 몸 속까지
    for (const [yaw, len] of [[-0.45, 0.0095], [0, 0.0115], [0.45, 0.0095], [PI, 0.005]]) {
      const tg = new THREE.Group();
      tg.rotation.y = yaw;
      f.add(tg);
      add(new THREE.CapsuleGeometry(0.0026, len, 2, 8).rotateX(PI / 2).translate(0, 0, len / 2), TOE, tg, '발가락', 0.0012);
      const claw = add(new THREE.ConeGeometry(0.0012, 0.0032, 10).rotateX(PI / 2).translate(0, 0, 0.0016), CLAW, tg, '발톱', 0.001);
      claw.position.set(0, -0.0004, len + 0.0018);
      claw.rotation.x = 0.55; // 끝이 땅 쪽으로 휘어 내려감
    }
    return hip;
  });

  hooks.lie = 0.038;
  hooks.topY = TOP;
  hooks.sweatAt = [0.035, 0.1, 0.02];
  hooks.bangX = 0.05;
  hooks.angerX = -0.05;
  const feather = new THREE.SphereGeometry(1, 8, 6).scale(0.006, 0.0015, 0.003);
  hooks.hitFx = () => C.chips(feather, [BROWN, CREAM], core, 0.07, 5);
  hooks.dieFx = () => C.chips(feather, [BROWN, CREAM, DARK], core, 0.06, 8);

  // 나들이 (게임이 setAir 로 정함): lift 땅에서 뜬 높이(몬스터 크기 기준) · move 앞으로 나는 정도 · brake 내려앉는 정도 · shake 흔들림 · down 아래로 내리꽂음
  let lift = 0, move = 0, brake = 0, shake = 0, down = 0;
  hooks.pose = (P, { state, u, t, once }) => {
    P.hy = 0; P.hz = 0; P.hx = 0; P.wing = 0; P.tuck = 0; P.face = 0; P.stepL = 0; P.stepR = 0; // 머리 돌림·갸웃·숙임 · 날개 펼침 · 발 접기 · 편 날개 겉면을 앞으로 · 발 들기
    if (state === 'air') {
      // 숲 위를 훨훨: 뜰 땐 크게 퍼덕, 앞으로 날면 몸을 숙이고 발을 뒤로 접어 미끄러지듯 (부엉이답게 가끔만 퍼덕), 내려앉을 땐 날개 활짝·발을 앞으로
      const glide = move * (1 - brake);
      const flap = Math.sin(u * lerp(20, 13, glide));
      const beat = lerp(1, 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(u * 2.1)) ** 2, glide); // 날 때는 퍼덕퍼덕 몇 번 하고 쭉 미끄러짐 (부드럽게 오감)
      P.wing = 0.7 + 0.5 * flap * beat + 0.15 * brake;
      P.rx = 0.45 * glide - 0.35 * brake + 0.5 * down;
      P.hx = -0.35 * glide + 0.2 * brake; // 몸을 숙여도 눈은 앞을
      P.y = 0.004 * flap * beat;
      P.tuck = smooth(Math.min(1, lift * 20)) * (1 - brake);
      P.hz = shake * 0.3 * Math.sin(t * 25);
      return true;
    }
    if (state === 'perch') {
      // 나무 위에 앉아 쉼: 깃털을 부풀리고 느긋하게 두리번, 가끔 눈을 가늘게
      P.sxz *= 1.04;
      P.hz = Math.sin(t * 0.6) * 0.12;
      const c = t % 9;
      if (c > 3 && c < 4.6) P.hy = 1.1 * Math.sin(seg(c, 3, 4.6) * PI);
      if (c > 6 && c < 7.5) P.eyes = 'closed';
      return true;
    }
    if (state === 'idle') {
      // 천천히 갸웃갸웃, 느릿느릿 눈 끔뻑
      P.hz = Math.sin(t * 0.8) * 0.15;
      const c = t % 6;
      if (c > 2 && c < 2.6) P.eyes = 'closed';
      if (c > 4 && c < 5) P.hy = 0.6 * Math.sin(seg(c, 4, 5) * PI);
      return false;
    }
    if (state === 'walk') {
      // 짧은 다리로 뒤뚱뒤뚱
      const ph = u * 3.2;
      P.rz = Math.sin(ph * PI) * 0.1;
      P.y = Math.abs(Math.sin(ph * PI)) * 0.006;
      P.wing = 0.1 * Math.abs(Math.sin(ph * PI));
      P.hz = -P.rz * 0.6;
      P.stepL = Math.max(0, Math.sin(ph * PI)); P.stepR = Math.max(0, -Math.sin(ph * PI)); // 기우는 쪽 반대 발을 번갈아 듦 (예전엔 두 발이 땅에 붙은 채 미끄러지듯 뒤뚱했다)
      return true;
    }
    if (state === 'hoot') {
      // 고개를 뒤로 빙 (거꾸로 갔다가 다시) → 부엉부엉 두 번 (몸이 들썩)
      const turn = smooth(seg(u, 0.1, 0.7)) - smooth(seg(u, 0.9, 1.4));
      P.hy = PI * 0.95 * turn;
      for (const [a, b] of [[1.5, 1.9], [2.0, 2.4]]) if (u > a && u < b) { // 부엉: 살며시 부풀었다 가라앉음 (시작·끝이 툭 튀지 않게 sin²)
        const k = Math.sin(seg(u, a, b) * PI) ** 2;
        P.sy *= 1 + 0.08 * k; P.hx = -0.25 * k; P.wing = 0.1 * k; // 날개는 접은 채 살짝만 들썩
        if (k > 0.25) { P.mouth = 'o'; P.eyes = 'happy'; }
      }
      return true;
    }
    if (state === 'attack') {
      // 날개 활짝 → 퍼덕 날아오름 → 앞으로 내리꽂기(0.47초에 닿음) → 내려앉아 날개 접기
      const spread = smooth(seg(u, 0, 0.2));
      const rise = seg(u, 0.1, 0.32);
      const dive = seg(u, 0.32, 0.47);
      const land = smooth(seg(u, 0.6, 1.0));
      P.wing = (spread + 0.4 * Math.sin(u * 40) * (u < 0.47 ? 1 : 0)) * (1 - smooth(seg(u, 0.55, 0.7))); // 내려앉으며 날개를 재빨리 접음 (처진 채 오래 있으면 반쯤 접힌 날개가 몸 뒤로 막대처럼 삐죽했다)
      P.y = lerp(smooth(rise) * 0.05 * (1 - dive), 0, land); // 떠오름도 살며시 시작
      P.z = lerp(0.07 * dive * dive, 0, land);
      P.rx = u < 0.47 ? 0.7 * dive : lerp(0.7, 0, smooth(seg(u, 0.47, 0.8)));
      P.eyes = 'angry';
      P.mouth = 'grit';
      if (once('hit', 0.47)) C.chips(feather, [BROWN], core, 0.06, 3);
      return true;
    }
    if (state === 'soar') {
      // 날개를 크게 퍼덕이며 떠 있음: 아래(학생)를 노려봄
      P.wing = 0.75 + 0.45 * Math.sin(u * 22);
      P.y = 0.004 * Math.sin(u * 22 + 1);
      P.rx = 0.25;
      P.hx = 0.3;
      P.eyes = 'angry';
      P.mouth = 'grit';
      return true;
    }
    if (state === 'notice' || state === 'angry') P.face = 1; // 서서 날개를 들 땐 겉면이 앞을 보게 (누운 채 펴면 앞에서 나뭇가지처럼 가늘었다)
    if (state === 'notice') P.wing = 0.75 * Math.sin(seg(u, 0.12, 0.7) * PI) ** 2; // 깜짝! 날개를 위로 확 들었다 내림 (옆으로 쭉 뻗어 굳지 않게)
    if (state === 'angry') { const on = smooth(seg(u, 0.1, 0.25)) * (1 - smooth(seg(u, 0.85, 1.05))); P.wing = on * (0.6 + 0.25 * Math.sin(u * 20)); } // 화남: 날개를 치켜들고 파닥파닥 (살며시 들었다 살며시 내림)
    return false;
  };

  const _q = new THREE.Quaternion(), _e = new THREE.Euler();
  let openK = 0, openHold = 0, faceK = 0; // 날개 편 정도 (0 접음 ~ 1 폄) · 편 채로 남은 시간
  hooks.apply = (P, { dt }) => {
    head.rotation.set(P.hx, P.hy, P.hz);
    P.red = 0; // 화남 때 공통 동작이 넣는 붉은 기운을 끔: 갈색 몸에 섞이면 온몸이 주황색으로 바뀌어 보였다
    core.position.y = lift; // 나들이 높이
    feet.forEach((f, i) => {
      const up = i ? P.stepR : P.stepL;
      f.rotation.x = 1.3 * (P.tuck ?? 0) - 0.5 * up; // 날 때는 발을 뒤로 접음 · 걸을 땐 발끝을 들며
      f.position.y = 0.0058 + 0.006 * up; // 발을 들어 올림
    });
    const spread = Math.max(0, P.wing); // 쓰러질 땐 날개를 접은 채 누움 (예전엔 늘어지며 펴져서 누운 몸 위로 날개 하나가 하늘로 꼿꼿이 솟았다)
    // 접고 펴기는 따로 천천히: 퍼덕이다 잠깐 날개가 내려와도(화남·급강하) 접은 날개로 깜빡 바뀌지 않게, 벌어지면 0.35초 동안은 편 채로 둠
    if (spread > 0.12) openHold = 0.25; else openHold -= dt;
    const want = openHold > 0 ? 1 : 0;
    openK += (want - openK) * Math.min(1, dt * (want ? 12 : 5)); // 펼 땐 재빨리, 접을 땐 천천히 (날개를 차곡차곡 접어 넣듯)
    const fold = 1 - smooth(openK);
    faceK += ((P.face ?? 0) - faceK) * Math.min(1, dt * 10);
    wings.forEach(({ s, arm, hand, shell, qFold }) => {
      _q.setFromEuler(_e.set(-1.25 * faceK, 0, s * (1.3 * spread - 0.35), 'ZYX')); // 편 날개: 어깨에서 위아래로 퍼덕 (가만히 펴면 살짝 처짐) · 서서 들 땐 날개를 제 길이 축으로 비틀어 겉면이 앞을 봄 (앞 가장자리가 위)
      arm.quaternion.slerpQuaternions(_q, qFold, fold);
      hand.rotation.set(0, s * 2.6 * fold, s * -0.25 * (1 - fold)); // 접을 때 손은 팔 위로 뒤로 접히고, 펼 때 끝이 살짝 처짐
      arm.scale.setScalar(1 - 0.3 * fold); // 접을수록 몸에 붙은 접은 날개 크기로 줄여, 바뀌는 순간이 튀지 않게
      const shut = fold > 0.3; // 조금만 접혀도 몸에 붙은 접은 날개로 (반쯤 접힌 편 날개는 옆에서 보면 가는 막대 같았다)
      shell.visible = shut; arm.visible = !shut;
    });
  };

  C.api.setAir = (h, mv = 0, br = 0, sh = 0, dn = 0) => { lift = h; move = mv; brake = br; shake = sh; down = dn; };
  return C.api;
}
