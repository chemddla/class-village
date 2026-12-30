// 손에 쥐는 도구·무기 (로우폴리). 손 관절 아래 rightSocket / leftSocket 에 붙는다.
// 도구 공간: 쥐는 곳이 원점, 손잡이→머리 방향이 +Y. grip()으로 감싸면 +Y가 손의 +Z(팔을 내렸을 때 앞쪽)가 된다.
// 날(도끼·검)은 휘두르는 방향인 도구 +Z 쪽을 향한다.
import * as THREE from 'three';
import { mergeVertices, mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { holdBody, pointHit, forearmHit } from './collision.js';
import { makeFireball } from '../fireball-mesh.js';
import { makeBlaze } from '../fire-nova.js';
import { frostBook, BOOK_TILT, frostCharge } from './frostbook.js';
import { stormBand, placeBand } from './stormband.js';
import { woodCross } from './woodcross.js';
import { bearCross } from './bearcross.js';
import { crossStaff, woodHarp, flangeMace } from './healer2-gear.js'; // 힐러 2차 무기
import { WORK_GEAR } from './work-props.js'; // 고양이 NPC 가 건물에서 일할 때 쥐는 작은 소품
const FIRE_UP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2); // 지팡이 끝 불덩이: +Z(날아가는 쪽)를 아래로 → 꼬리가 위로

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// 도구 기본 재질: 매끈한 플라스틱·칠 광택 (나무는 따로 거칠게)
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.3, ...o });
const WOOD = () => mat('#a8743f', { roughness: 0.8 });
const DARK_WOOD = () => mat('#6e4526', { roughness: 0.8 });
const METAL = () => mat('#dfe5ec', { roughness: 0.3, metalness: 0.35 });
const LEATHER = () => mat('#5a3a2a', { roughness: 0.35 });
// 나무 생활 도구 (나무 시대): 쇠 대신 단단한 나무를 깎아 만든 머리·날 + 끈으로 묶은 자리
const HARD_WOOD = () => mat('#7a4a2a', { roughness: 0.85 }); // 깎아 만든 머리 (짙은 원목)
const CARVED = () => mat('#c99a62', { roughness: 0.8 }); // 깎아 다듬은 날 끝 (밝은 속살)
const ROPE = () => mat('#d9c08a', { roughness: 0.95 }); // 묶은 끈

function part(geo, material, parent, name, [x, y, z] = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, material);
  m.name = name;
  m.castShadow = true;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function grip(tool) {
  const g = new THREE.Group();
  g.rotation.x = PI / 2;
  g.add(tool);
  return g;
}

function line(points, color = '#f4f1ea') {
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color }));
  l.frustumCulled = false;
  return l;
}
function setLine(l, points) {
  const p = l.geometry.attributes.position;
  points.forEach((v, i) => p.setXYZ(i, v.x, v.y, v.z));
  p.needsUpdate = true;
}

// ── 생활 도구 ──
function axe() {
  const g = new THREE.Group();
  g.name = '도끼';
  part(new THREE.CylinderGeometry(0.011, 0.013, 0.38, 8), WOOD(), g, '도끼자루', [0, 0.09, 0]);
  const head = HARD_WOOD(); // 나무 도끼: 짙은 원목을 깎은 머리
  for (const y of [0.215, 0.285]) part(new THREE.CylinderGeometry(0.0145, 0.0145, 0.012, 8), ROPE(), g, '묶은끈', [0, y, 0]);
  part(new THREE.BoxGeometry(0.02, 0.05, 0.05), head, g, '도끼머리', [0, 0.25, 0.02]);
  // 날: 끝으로 갈수록 넓어지는 쐐기 + 밝게 간 날끝
  const s = new THREE.Shape();
  s.moveTo(0, -0.024);
  s.lineTo(0.05, -0.046);
  s.quadraticCurveTo(0.062, 0, 0.05, 0.046);
  s.lineTo(0, 0.024);
  s.closePath();
  const blade = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 });
  blade.translate(0, 0, -0.005).rotateY(-PI / 2);
  part(blade, head, g, '도끼날', [0, 0.25, 0.035]);
  part(new THREE.BoxGeometry(0.013, 0.086, 0.007).rotateX(0), CARVED(), g, '날끝', [0, 0.25, 0.092]);
  part(new THREE.BoxGeometry(0.024, 0.04, 0.02), head, g, '도끼등', [0, 0.25, -0.014]);
  return grip(g);
}

// 낚싯대: 짙은 청록 광택의 두 마디 낚싯대(끝으로 갈수록 가늘고, 마디마다 금빛 띠) + 아래쪽 줄 고리 +
// 코르크 손잡이와 고무 꼭지 + 은빛 릴(손잡이 달린 손잡이대). 대 끝(tip)에서 찌까지 줄이 이어진다
function fishingRod() {
  const g = new THREE.Group();
  g.name = '낚싯대';
  // 나무 낚싯대: 가는 나무 대 + 끈으로 감은 마디 + 나무 릴 (모양은 그대로, 재질만 나무)
  const BLANK = mat('#b98a56', { roughness: 0.75 });
  const GOLD = ROPE();
  const SILVER = mat('#8a5a36', { roughness: 0.8 });
  // 손잡이: 살짝 볼록한 코르크 + 끝의 검은 고무 꼭지 + 릴을 받치는 은빛 고리
  const cork = new THREE.CylinderGeometry(0.0105, 0.0115, 0.12, 14);
  const cp = cork.attributes.position;
  for (let i = 0; i < cp.count; i++) { const k = 1 + 0.12 * Math.cos((cp.getY(i) / 0.06) * PI * 0.5); cp.setX(i, cp.getX(i) * k); cp.setZ(i, cp.getZ(i) * k); }
  cork.computeVertexNormals();
  part(cork, mat('#d6b27c', { roughness: 0.95 }), g, '손잡이', [0, -0.03, 0]);
  part(new THREE.SphereGeometry(0.0125, 14, 8).scale(1, 0.7, 1), mat('#2b2b2e', { roughness: 0.6 }), g, '고무꼭지', [0, -0.092, 0]);
  for (const y of [0.04, 0.09]) part(new THREE.CylinderGeometry(0.0095, 0.0095, 0.008, 14), SILVER, g, '릴시트', [0, y, 0]);
  part(new THREE.CylinderGeometry(0.0085, 0.0085, 0.05, 12), DARK_WOOD(), g, '릴받침', [0, 0.065, 0]);
  // 낚싯대: 두 마디 (아래 굵게 → 끝 가늘게), 마디·밑동마다 금빛 띠
  part(new THREE.CylinderGeometry(0.0048, 0.0072, 0.2, 10), BLANK, g, '아랫마디', [0, 0.19, 0]);
  part(new THREE.CylinderGeometry(0.0022, 0.0048, 0.2, 10), BLANK, g, '윗마디', [0, 0.39, 0]);
  for (const [y, r] of [[0.092, 0.0078], [0.29, 0.0055]]) part(new THREE.CylinderGeometry(r, r, 0.012, 12), GOLD, g, '금띠', [0, y, 0]);
  part(new THREE.SphereGeometry(0.0032, 8, 6), mat('#f2ead8', { roughness: 0.3 }), g, '끝마개', [0, 0.49, 0]);
  // 줄 고리: 낚싯대 아래쪽(+x, 릴 쪽)에 점점 작아지며 4개
  [[0.15, 0.0075], [0.25, 0.006], [0.35, 0.0048], [0.44, 0.0038]].forEach(([y, r]) => {
    const ring = part(new THREE.TorusGeometry(r, 0.0011, 6, 14).rotateY(PI / 2), SILVER, g, '줄고리', [0.006 + r, y, 0]);
    ring.castShadow = false;
    part(new THREE.CylinderGeometry(0.0009, 0.0009, 0.006 + r, 4).rotateZ(PI / 2), SILVER, g, '고리다리', [(0.006 + r) / 2 + 0.002, y, 0]);
  });
  // 릴: 은빛 몸통 + 짙은 남색 줄감개 + 옆으로 뻗은 손잡이대와 동그란 손잡이
  const reel = new THREE.Group();
  reel.name = '릴';
  reel.position.set(0.024, 0.065, 0);
  g.add(reel);
  part(new THREE.CylinderGeometry(0.017, 0.017, 0.016, 18).rotateZ(PI / 2), SILVER, reel, '릴몸통');
  part(new THREE.CylinderGeometry(0.0135, 0.0135, 0.018, 18).rotateZ(PI / 2), CARVED(), reel, '줄감개');
  part(new THREE.BoxGeometry(0.004, 0.01, 0.004), SILVER, reel, '릴다리', [-0.012, 0, 0]);
  part(new THREE.BoxGeometry(0.003, 0.022, 0.003), SILVER, reel, '손잡이대', [0.011, -0.009, 0]);
  part(new THREE.SphereGeometry(0.0045, 10, 8).scale(1, 1.3, 1), mat('#e9e3d6', { roughness: 0.5 }), reel, '릴손잡이', [0.011, -0.021, 0]);
  for (const m of reel.children) m.castShadow = false;
  const tip = new THREE.Object3D();
  tip.position.set(0, 0.49, 0);
  g.add(tip);
  // 찌: 위는 빨강, 아래는 흰색, 가운데 검은 띠 + 꼭대기에 가는 막대
  const bobber = new THREE.Group();
  bobber.name = '찌';
  part(new THREE.SphereGeometry(0.016, 14, 8, 0, PI * 2, 0, PI / 2), mat('#e2574c', { roughness: 0.4 }), bobber, '찌위');
  part(new THREE.SphereGeometry(0.016, 14, 8, 0, PI * 2, PI / 2, PI / 2), mat('#fffaf0', { roughness: 0.4 }), bobber, '찌아래');
  part(new THREE.CylinderGeometry(0.0162, 0.0162, 0.003, 16), mat('#2b2b2e'), bobber, '찌띠');
  part(new THREE.CylinderGeometry(0.0016, 0.0016, 0.016, 6), mat('#e2574c', { roughness: 0.4 }), bobber, '찌막대', [0, 0.022, 0]);
  g.add(bobber);
  const l = line([V(), V()]);
  g.add(l);
  g.userData.rod = { tip, bobber, line: l, bobW: null };
  return grip(g);
}

function bugNet() {
  const g = new THREE.Group();
  g.name = '잠자리채';
  // 자루: 마디 있는 대나무 + 손잡이에 감은 초록 천
  const BAMBOO = mat('#e2c27f', { roughness: 0.6 });
  const L = 0.6;
  part(new THREE.CylinderGeometry(0.0065, 0.0085, L, 10), BAMBOO, g, '채자루', [0, L / 2 - 0.08, 0]);
  for (const y of [0.1, 0.27, 0.42]) part(new THREE.CylinderGeometry(0.0085, 0.0085, 0.008, 10), mat('#c9a35c', { roughness: 0.6 }), g, '마디', [0, y, 0]);
  part(new THREE.CylinderGeometry(0.0105, 0.0105, 0.11, 12), mat('#4f9a5c', { roughness: 0.7 }), g, '손잡이', [0, -0.03, 0]);
  // 테: 자루 끝에서 이어지는 둥근 철사 고리 (자루와 같은 면에 서서, 휘두르는 쪽(+Z)으로 입을 벌린다)
  const R = 0.11;
  const top = L - 0.08;
  const hoopY = top + R;
  const WIRE = mat('#a8743f', { roughness: 0.8 }); // 나무 잠자리채: 가는 나뭇가지를 둥글게 휜 테
  part(new THREE.TorusGeometry(R, 0.0045, 8, 36), WIRE, g, '테', [0, hoopY, 0]);
  part(new THREE.CylinderGeometry(0.0095, 0.0085, 0.03, 10), ROPE(), g, '묶은끈', [0, top - 0.005, 0]);
  // 그물 주머니: 테보다 깊은 자루 모양. 휘두르는 반대쪽(-Z)으로 늘어지며 끝이 아래로 처진다
  const D = 0.27;
  const prof = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    prof.push(new THREE.Vector2(R * Math.sqrt(Math.max(0, 1 - t ** 2.2)) * (1 - 0.15 * t) + 0.0005, -D * t));
  }
  const sack = new THREE.LatheGeometry(prof, 20).rotateX(PI / 2); // 축 -Z 로
  const sp = sack.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const k = -sp.getZ(i) / D; // 0(테) → 1(끝)
    sp.setY(i, sp.getY(i) * (1 - 0.25 * k) - 0.09 * k * k); // 끝으로 갈수록 좁아지며 아래로 처짐
  }
  sack.computeVertexNormals();
  part(sack, new THREE.MeshStandardMaterial({ color: '#f3fbf6', transparent: true, opacity: 0.42, roughness: 0.9, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true }),
    g, '그물', [0, hoopY, 0]).castShadow = false;
  const netLines = new THREE.LineSegments(new THREE.WireframeGeometry(sack), new THREE.LineBasicMaterial({ color: '#d6e9df', transparent: true, opacity: 0.8 }));
  netLines.position.set(0, hoopY, 0);
  g.add(netLines);
  return grip(g);
}

// 곡괭이: 나무 자루 끝에 살짝 아래로 휜 쇠 머리. 앞(+Z)은 뾰족한 곡괭이 끝(밝게 간 날끝), 뒤(-Z)는 납작한 끌 끝
// (도구 공간 +Y = 손잡이 → 머리, 내리찍는 쪽 = +Z)
function pickaxe() {
  const g = new THREE.Group();
  g.name = '곡괭이';
  part(new THREE.CylinderGeometry(0.011, 0.014, 0.42, 8), WOOD(), g, '곡괭이자루', [0, 0.09, 0]);
  part(new THREE.CylinderGeometry(0.0145, 0.0145, 0.05, 8), LEATHER(), g, '손잡이', [0, -0.08, 0]);
  const head = HARD_WOOD(); // 나무 곡괭이: 짙은 원목을 깎은 머리
  const Y = 0.29;
  part(new THREE.BoxGeometry(0.03, 0.04, 0.036), head, g, '곡괭이목', [0, Y, 0]);
  part(new THREE.CylinderGeometry(0.0155, 0.0155, 0.014, 8), DARK_WOOD(), g, '쐐기', [0, Y + 0.025, 0]);
  part(new THREE.CylinderGeometry(0.0148, 0.0148, 0.016, 8), ROPE(), g, '묶은끈', [0, Y - 0.032, 0]);
  // 두 팔: 몸통에서 앞뒤로 뻗으며 끝이 자루 쪽(아래)으로 살짝 휜다
  const arm = (dir) => {
    const droop = 0.32;
    const a = new THREE.Group();
    a.position.set(0, Y, 0);
    a.rotation.x = dir * droop; // 앞(+Z)은 아래로, 뒤(-Z)도 아래로 (dir 로 방향을 맞춤)
    g.add(a);
    return a;
  };
  const front = arm(1);
  part(new THREE.ConeGeometry(0.016, 0.13, 8).rotateX(PI / 2), head, front, '곡괭이끝', [0, 0, 0.08]);
  part(new THREE.ConeGeometry(0.006, 0.03, 8).rotateX(PI / 2), CARVED(), front, '날끝', [0, 0, 0.142]);
  const back = arm(-1);
  part(new THREE.BoxGeometry(0.026, 0.012, 0.09), head, back, '끌끝', [0, 0, -0.06]);
  part(new THREE.BoxGeometry(0.03, 0.006, 0.012), CARVED(), back, '끌날', [0, 0, -0.106]);
  return grip(g);
}

// 삽: 밝은 나무 자루(마디 띠 두 줄) 끝에 동글동글한 산호빛 D자 손잡이(왼손),
// 반대쪽 끝에는 은빛 목과 발판, 살짝 오목하게 휜 민트빛 하트꼴 삽날(은빛 테두리). 오른손은 자루 가운데를 쥔다
// (도구 공간 +Y = 손잡이 → 삽날, 삽날의 넓은 면은 앞(+Z)을 본다)
function shovel() {
  const g = new THREE.Group();
  g.name = '삽';
  const SHAFT = mat('#e3b07a', { roughness: 0.7 });
  const BAND = mat('#b9824e', { roughness: 0.7 });
  const GRIP = mat('#ff8b78', { roughness: 0.45 });
  // 나무 삽: 쇠목·발판·삽날 테 대신 짙은 원목, 삽날은 넓적하게 깎은 나무 판
  const SILVER = HARD_WOOD();
  const BLADE = CARVED();
  // 자루: 손잡이 쪽이 살짝 가늘다
  part(new THREE.CylinderGeometry(0.0115, 0.0105, 0.5, 12), SHAFT, g, '삽자루', [0, 0.04, 0]);
  for (const y of [-0.12, 0.2]) part(new THREE.CylinderGeometry(0.0128, 0.0128, 0.012, 12), BAND, g, '마디띠', [0, y, 0]);
  // D자 손잡이: 통통한 반고리 + 가로대 (끝을 둥글게)
  part(new THREE.CylinderGeometry(0.012, 0.0115, 0.025, 12), BAND, g, '손잡이목', [0, -0.217, 0]);
  part(new THREE.TorusGeometry(0.036, 0.0105, 10, 20, Math.PI).rotateZ(Math.PI), GRIP, g, 'D손잡이', [0, -0.229, 0]);
  const bar = part(new THREE.CapsuleGeometry(0.0115, 0.06, 4, 10).rotateZ(Math.PI / 2), GRIP, g, '가로대', [0, -0.265, 0]);
  bar.scale.set(1, 1, 1);
  // 은빛 목: 자루를 감싸는 둥근 통 + 삽날 위 발판
  part(new THREE.CylinderGeometry(0.0135, 0.018, 0.05, 12), SILVER, g, '쇠목', [0, 0.3, 0]);
  part(new THREE.SphereGeometry(0.016, 12, 8).scale(1, 0.6, 1), SILVER, g, '쇠목끝', [0, 0.326, 0]);
  part(new THREE.CapsuleGeometry(0.008, 0.1, 4, 8).rotateZ(Math.PI / 2), SILVER, g, '발판', [0, 0.336, -0.003]);
  // 삽날: 위는 반듯하고 아래로 둥글게 모이는 하트꼴 (끝은 살짝 뾰족). 가로로 오목하게 휘어 흙을 담는 모양
  const shape = (k) => {
    const s = new THREE.Shape();
    s.moveTo(-0.058 * k, 0);
    s.lineTo(0.058 * k, 0);
    s.bezierCurveTo(0.068 * k, 0.07 * k, 0.05 * k, 0.13 * k, 0, 0.175 * k);
    s.bezierCurveTo(-0.05 * k, 0.13 * k, -0.068 * k, 0.07 * k, -0.058 * k, 0);
    return s;
  };
  const bend = (geo) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 4.5 * p.getX(i) * p.getX(i)); // 양옆이 앞으로 휘어 오목
    geo.computeVertexNormals();
    return geo;
  };
  const extr = { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 16 };
  const edge = bend(new THREE.ExtrudeGeometry(shape(1.08), extr).translate(0, 0.335, -0.006));
  part(edge, SILVER, g, '삽날테');
  const blade = bend(new THREE.ExtrudeGeometry(shape(1), extr).translate(0, 0.343, -0.002));
  part(blade, BLADE, g, '삽날');
  // 반짝이는 점 하나
  part(new THREE.CylinderGeometry(0.0142, 0.0142, 0.014, 12), ROPE(), g, '묶은끈', [0, 0.268, 0]); // 나무 삽: 반짝이 대신 묶은 끈
  // 퍼 올린 흙: 삽날 위에 소복이 (삽질하는 동안만 보인다: fx.dirt)
  const dirt = new THREE.Group();
  const SOIL = mat('#8a5a36', { roughness: 0.95 });
  for (const [x, y, z, r] of [[0, 0, 0, 0.036], [-0.022, -0.015, 0.002, 0.024], [0.022, -0.01, 0.001, 0.026], [0.006, 0.03, -0.002, 0.022]]) {
    part(new THREE.IcosahedronGeometry(r, 1).scale(1, 1, 0.55), SOIL, dirt, '흙', [x, y, z]);
  }
  dirt.position.set(0, 0.4, -0.014); // 삽질할 때 위로 보이는 은빛 등 쪽에 담긴다
  dirt.visible = false;
  g.add(dirt);
  g.userData.dirt = dirt;
  return grip(g);
}

// 채집통: 왼손에 손잡이를 쥐고 드는 투명한 통 (초록 뚜껑·바닥, 안에 풀잎 하나). 손 아래(-y)로 매달린다
function bugCase() {
  const g = new THREE.Group();
  g.name = '채집통';
  const GREEN = mat('#4f9a5c', { roughness: 0.45 });
  part(new THREE.BoxGeometry(0.078, 0.064, 0.056), new THREE.MeshStandardMaterial({ color: '#dff3f6', transparent: true, opacity: 0.45, roughness: 0.15, depthWrite: false }),
    g, '통', [0, -0.07, 0]).castShadow = false;
  part(new THREE.BoxGeometry(0.084, 0.012, 0.062), GREEN, g, '뚜껑', [0, -0.033, 0]);
  part(new THREE.BoxGeometry(0.084, 0.008, 0.062), GREEN, g, '바닥', [0, -0.104, 0]);
  part(new THREE.TorusGeometry(0.022, 0.0035, 6, 14, PI), mat('#e9e3d6', { roughness: 0.5 }), g, '손잡이', [0, -0.027, 0]);
  part(new THREE.BoxGeometry(0.004, 0.035, 0.012).rotateZ(0.3), mat('#7fbf4f', { roughness: 0.6 }), g, '풀잎', [0.012, -0.082, 0]).castShadow = false;
  return g;
}

// 새총: Y자 나뭇가지 손잡이 + 두 갈래 끝을 잇는 고무줄과 가운데 가죽 주머니 (도구 공간 +Y 가 갈래 쪽)
function slingshot() {
  const g = new THREE.Group();
  g.name = '새총';
  const W = WOOD();
  part(new THREE.CylinderGeometry(0.011, 0.013, 0.09, 8), W, g, '새총손잡이', [0, 0.02, 0]);
  for (const k of [-1, 1]) {
    const arm = part(new THREE.CylinderGeometry(0.009, 0.011, 0.075, 8), W, g, '새총갈래', [k * 0.022, 0.095, 0]);
    arm.rotation.z = -k * 0.5;
    part(new THREE.SphereGeometry(0.011, 8, 6), W, g, '갈래끝', [k * 0.04, 0.128, 0]);
  }
  part(new THREE.CylinderGeometry(0.0035, 0.0035, 0.08, 5).rotateZ(Math.PI / 2), mat('#d0463a', { roughness: 0.5 }), g, '고무줄', [0, 0.126, -0.004]);
  part(new THREE.BoxGeometry(0.022, 0.012, 0.012), LEATHER(), g, '주머니', [0, 0.126, -0.006]);
  return grip(g);
}

// 물뿌리개: 오른손으로 위쪽 손잡이를 쥐고 드는 하늘색 통 (손 아래 -y 로 매달린다). 앞(+Z)으로 가는 주둥이 끝에 하얀 꽃잎 모양 물뿌리개 머리.
// 물을 줄 때는 손목을 앞으로 꺾어 주둥이를 아래로 기울인다 (actions.js water)
function wateringCan() {
  const g = new THREE.Group();
  g.name = '물뿌리개';
  const BODY = mat('#8fd3ee', { roughness: 0.35 });
  const RIM = mat('#5fb3d6', { roughness: 0.35 });
  const WHITE = mat('#ffffff', { roughness: 0.3 });
  part(new THREE.CylinderGeometry(0.046, 0.052, 0.085, 16), BODY, g, '통', [0, -0.08, 0]);
  part(new THREE.TorusGeometry(0.046, 0.006, 6, 18).rotateX(PI / 2), RIM, g, '통테', [0, -0.038, 0]);
  part(new THREE.CylinderGeometry(0.053, 0.053, 0.008, 16), RIM, g, '통바닥', [0, -0.12, 0]);
  part(new THREE.TorusGeometry(0.032, 0.0065, 8, 16, PI).rotateY(PI / 2), RIM, g, '손잡이', [0, -0.036, -0.006]); // 통 위를 앞뒤로 가로지르는 고리
  // 주둥이: 통 앞 아래에서 앞 위로 비스듬히 뻗음
  const spout = new THREE.Group();
  spout.position.set(0, -0.095, 0.045);
  spout.rotation.x = 0.95; // 앞으로 기울임 (+Y 가 앞 위)
  part(new THREE.CylinderGeometry(0.007, 0.011, 0.1, 8).translate(0, 0.05, 0), BODY, spout, '주둥이');
  part(new THREE.CylinderGeometry(0.02, 0.008, 0.02, 10).translate(0, 0.108, 0), WHITE, spout, '물뿌리개머리');
  const tip = new THREE.Object3D();
  tip.name = '물끝';
  tip.position.set(0, 0.12, 0); // 물이 나오는 자리 (main.js 가 물방울을 뿌린다)
  spout.add(tip);
  g.add(spout);
  part(new THREE.SphereGeometry(0.012, 8, 6).scale(1, 0.6, 1), WHITE, g, '꽃장식', [0.044, -0.075, 0.018]).castShadow = false; // 통 옆에 작은 흰 꽃
  return g;
}

// ── 사냥 무기 ──
function club() {
  const g = new THREE.Group();
  g.name = '나무몽둥이';
  part(new THREE.CylinderGeometry(0.012, 0.013, 0.11, 8), DARK_WOOD(), g, '몽둥이자루', [0, -0.005, 0]); // 두 주먹 바로 위에서 머리가 시작되게 짧게
  // 끝으로 갈수록 굵어지는 머리 + 둥근 끝
  part(new THREE.CylinderGeometry(0.03, 0.016, 0.2, 9), WOOD(), g, '몽둥이머리', [0, 0.15, 0]);
  part(new THREE.SphereGeometry(0.03, 9, 6, 0, PI * 2, 0, PI / 2), WOOD(), g, '몽둥이끝', [0, 0.25, 0]);
  return grip(g);
}
function sword() {
  const g = new THREE.Group();
  g.name = '한손검';
  part(new THREE.CylinderGeometry(0.011, 0.011, 0.075, 8), LEATHER(), g, '검손잡이');
  part(new THREE.SphereGeometry(0.016, 10, 8), mat('#e7b74a', { roughness: 0.35, metalness: 0.5 }), g, '검자루끝', [0, -0.048, 0]);
  part(new THREE.BoxGeometry(0.022, 0.018, 0.1), mat('#e7b74a', { roughness: 0.35, metalness: 0.5 }), g, '코등이', [0, 0.045, 0]);
  // 칼날: 납작한 윤곽을 살짝 두께 있게 뽑아내고, 날이 휘두르는 방향(±Z)을 향하도록 세움
  const s = new THREE.Shape();
  s.moveTo(-0.018, 0.05);
  s.lineTo(-0.018, 0.27);
  s.lineTo(0, 0.31);
  s.lineTo(0.018, 0.27);
  s.lineTo(0.018, 0.05);
  s.closePath();
  const blade = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 });
  blade.translate(0, 0, -0.002).rotateY(PI / 2);
  part(blade, METAL(), g, '칼날');
  return grip(g);
}

// ── 목검 ──
// 납작한 윤곽(x = 날 폭 방향, y = 길이)을 두께 있게 뽑아 날이 ±Z를 향하게 세운다.
// 각진 모서리는 꼭짓점마다 면 방향이 갈라져 있어 외곽선 껍질을 밀어내면 면끼리 벌어져 선이 떠 보인다:
// 외곽선에는 같은 자리 꼭짓점을 합쳐 면 방향을 고르게 이은 모양을 따로 쓴다
function flatBlade(shape, depth, bevel = 0.003) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 12 });
  return geo.translate(0, 0, -depth / 2).rotateY(PI / 2);
}
function smoothOutline(mesh) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', mesh.geometry.getAttribute('position').clone());
  const merged = mergeVertices(g, 1e-5);
  merged.computeVertexNormals();
  g.dispose();
  mesh.userData.outlineGeometry = merged;
  return mesh;
}
const OAK = () => mat('#b98349', { roughness: 0.7 });

// 휜 목검: 길고 가늘게 살짝 휘어진 날 + 동그란 판 코등이 + 끈 감은 손잡이
function woodSword() {
  const g = new THREE.Group();
  g.name = '목검';
  part(new THREE.CylinderGeometry(0.012, 0.013, 0.09, 8), DARK_WOOD(), g, '목검손잡이', [0, -0.005, 0]);
  for (let i = 0; i < 4; i++) {
    const r = part(new THREE.TorusGeometry(0.0128, 0.0028, 5, 12).rotateX(PI / 2), mat('#2f3b5c', { roughness: 0.6 }), g, '손잡이끈', [0, -0.04 + i * 0.022, 0]);
    r.rotation.z = (i % 2 ? 0.25 : -0.25);
  }
  part(new THREE.CylinderGeometry(0.028, 0.028, 0.007, 16), DARK_WOOD(), g, '판코등이', [0, 0.045, 0]);
  // 날: 뿌리 폭 0.019 → 끝으로 갈수록 살짝 좁아지며 등 쪽(-x)으로 휜다
  const s = new THREE.Shape();
  s.moveTo(-0.0095, 0.048);
  s.quadraticCurveTo(-0.011, 0.27, -0.03, 0.43);
  s.quadraticCurveTo(-0.016, 0.44, -0.005, 0.425);
  s.quadraticCurveTo(0.004, 0.27, 0.0095, 0.048);
  s.closePath();
  smoothOutline(part(flatBlade(s, 0.008, 0.0025), OAK(), g, '목검날')).rotation.y = PI; // 날을 길이 축으로 뒤집어 날이 몸 바깥을 보게
  return grip(g);
}

// 단검: 역수로 쥔다 (날이 새끼손가락 쪽으로 나온다). 그래서 날은 도구 -Y 쪽으로 뻗고, 엄지 쪽(+Y)에는 짧은 자루 끝만 나온다.
// 동작(actions.js)이 정하는 도구 방향(dir)은 도구 +Y = 자루 끝 쪽이다
function dagger() {
  const g = new THREE.Group();
  g.name = '나무단검';
  part(new THREE.CylinderGeometry(0.0115, 0.0105, 0.075, 8), DARK_WOOD(), g, '단검손잡이');
  for (let i = 0; i < 3; i++) {
    const r = part(new THREE.TorusGeometry(0.012, 0.0026, 5, 12).rotateX(PI / 2), mat('#7a4a2a', { roughness: 0.7 }), g, '손잡이끈', [0, -0.022 + i * 0.022, 0]);
    r.rotation.z = (i % 2 ? 0.25 : -0.25);
  }
  part(new THREE.SphereGeometry(0.0145, 10, 8), OAK(), g, '자루끝', [0, 0.044, 0]);
  part(new THREE.BoxGeometry(0.014, 0.012, 0.06), DARK_WOOD(), g, '코등이', [0, -0.043, 0]);
  // 날: 뿌리에서 살짝 부풀었다가 끝으로 뾰족하게 모이는 나뭇잎 모양 (아래쪽 -Y로)
  const s = new THREE.Shape();
  s.moveTo(-0.011, -0.048);
  s.quadraticCurveTo(-0.016, -0.12, -0.002, -0.2);
  s.lineTo(0.002, -0.2);
  s.quadraticCurveTo(0.016, -0.12, 0.011, -0.048);
  s.closePath();
  smoothOutline(part(flatBlade(s, 0.007, 0.0022), OAK(), g, '단검날'));
  return grip(g);
}

// ── 나무 나이프 (암살자 2차 무기) ──
// 사시미칼처럼 바로 쥔다 (역수가 아니다): 날이 엄지 쪽(도구 +Y)으로 길게 뻗는다. 처음 무기라 모두 나무
// 날: 칼등은 곧고 가늘게 길며, 날 쪽만 끝 무렵에 칼등 쪽으로 휘어 올라가 뾰족해지는 외날. 자루: 팔각 자루 + 날 쪽 끝에 짙은 나무 고리
const KNIFE = { blade: 0.2, width: 0.022, handle: 0.095 }; // 날 길이 · 날 폭 (뿌리) · 자루 길이 (m)
function woodKnife() {
  const g = new THREE.Group();
  g.name = '나무나이프';
  const H = KNIFE.handle, top = 0.032; // 자루 윗끝 (고리): 쥔 주먹 바로 위. 자루는 주먹 아래(새끼손가락 쪽)로 길게 삐져나온다
  part(new THREE.CylinderGeometry(0.0105, 0.0118, H, 8), DARK_WOOD(), g, '나이프자루', [0, top - H / 2, 0]);
  part(new THREE.CylinderGeometry(0.0128, 0.0128, 0.016, 8), mat('#3e2716', { roughness: 0.6 }), g, '나이프고리', [0, top, 0]);
  // 날 (모양은 XY 판: x- 쪽이 칼등, x+ 쪽이 날). 뿌리는 고리 바로 위 · 자루보다 밝은 나무
  const y0 = top + 0.008, L = KNIFE.blade, W = KNIFE.width;
  const s = new THREE.Shape();
  s.moveTo(-W * 0.45, y0);
  s.lineTo(-W * 0.45, y0 + L * 0.97); // 칼등: 곧게
  s.lineTo(-W * 0.4, y0 + L); // 끝
  s.quadraticCurveTo(W * 0.55, y0 + L * 0.86, W * 0.55, y0 + L * 0.62); // 날: 끝 무렵 칼등 쪽으로 휘어 오른다
  s.lineTo(W * 0.55, y0 + 0.006);
  s.quadraticCurveTo(W * 0.55, y0, W * 0.3, y0);
  s.closePath();
  smoothOutline(part(flatBlade(s, 0.004, 0.0016), mat('#e2c08c', { roughness: 0.65 }), g, '나이프날')).rotation.y = PI; // 날이 아래, 칼등이 위를 보게
  return grip(g);
}

// ── 나무 표창 (닌자 2차 무기 · shared/world.js JOB2.ninja.tool) ──
// 네 갈래 별 모양 참나무 표창 (처음 무기는 늘 나무): 가운데 구멍에 짙은 나무 고리. 모양은 XY 판 위 (두께는 Z), 가운데가 원점
const STAR_R = 0.05; // 끝까지의 반지름
const STAR_WOOD = () => mat('#c08a4e', { roughness: 0.7 }); // 참나무 (단검보다 조금 밝게: 작은 표창이 잘 보이게)
export function starGeo() {
  const s = new THREE.Shape();
  const IN = STAR_R * 0.26; // 갈래 사이 오목한 곳의 반지름
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2, b = a + PI / 4;
    const tip = [Math.cos(a) * STAR_R, Math.sin(a) * STAR_R];
    const v = [Math.cos(b) * IN, Math.sin(b) * IN];
    if (i === 0) s.moveTo(...tip);
    // 갈래 옆선은 살짝 오목하게 휘어 들어가 끝이 날카롭다
    const c = [Math.cos(a + PI / 8) * IN * 1.15, Math.sin(a + PI / 8) * IN * 1.15];
    s.quadraticCurveTo(...c, ...v);
    const n = a + PI / 2;
    const c2 = [Math.cos(n - PI / 8) * IN * 1.15, Math.sin(n - PI / 8) * IN * 1.15];
    s.quadraticCurveTo(...c2, Math.cos(n) * STAR_R, Math.sin(n) * STAR_R);
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, STAR_R * 0.12, 0, PI * 2, true);
  s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.0016, bevelSize: 0.0016, bevelSegments: 1, curveSegments: 6 });
  return geo.translate(0, 0, -0.001);
}
export function makeStar() {
  const g = new THREE.Group();
  g.name = '표창';
  smoothOutline(part(starGeo(), STAR_WOOD(), g, '표창날'));
  part(new THREE.TorusGeometry(STAR_R * 0.15, 0.0028, 6, 14), DARK_WOOD(), g, '표창고리');
  return g;
}
// 손에 쥔 표창: 엄지 쪽(+Y)으로 반쯤 삐죽 나오게 손가락 사이에 세워 끼운다 (판이 YZ 면)
function shuriken() {
  const g = new THREE.Group();
  g.name = '표창';
  const st = makeStar();
  st.rotation.y = PI / 2;
  st.rotation.x = PI / 4; // 갈래 하나가 아니라 두 갈래 사이가 손가락에 끼이게
  st.scale.setScalar(1.3); // 주민 손이 커서 그대로면 손에 묻혀 안 보인다
  st.position.set(0, 0.055, 0.005);
  g.add(st);
  return grip(g);
}
// 손가락 사이마다 한 장씩 부채처럼 펴 쥔 표창 셋 (표창 난무)
function starFan() {
  const g = new THREE.Group();
  g.name = '표창';
  for (const k of [-1, 0, 1]) {
    const st = makeStar();
    st.rotation.set(PI / 4, PI / 2, 0);
    st.scale.setScalar(1.3);
    const fan = new THREE.Group(); // 손을 축으로 부챗살처럼 벌린다. 서로 겹쳐 박히지 않게 옆으로도 조금씩 비킨다
    fan.rotation.x = k * 0.75;
    st.position.set(k * 0.007, 0.07, 0);
    fan.add(st);
    g.add(fan);
  }
  g.userData.fan = g.children; // 뿌리는 대로 손에서 줄어든다 (updateEquipment, fx.fanR·fanL)
  return grip(g);
}
// 허리 단도: 닌자는 표창과 단도를 한 벌로 쓴다. 허리 뒤에 칼집에 든 짧은 단도를 가로로 비스듬히 찬다 (자루가 오른쪽 위)
// 등에 메는 자리(BACK_AT)에 붙지만, 안쪽 무리를 되돌려 돌려 허리 뒤에 놓는다. 칼은 +X 쪽이 자루
// empty: 단도를 뽑아 왼손에 쥔 동안은 빈 칼집만 (EQUIPMENT.ninjaSet)
function waistKnife(empty = false) {
  const g = new THREE.Group();
  g.name = '허리단도';
  const inner = new THREE.Group();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.2, 0, 0.7)).invert();
  inner.quaternion.copy(q);
  inner.position.set(0.0, -0.085, -0.012).applyQuaternion(q);
  g.add(inner);
  const knife = new THREE.Group();
  knife.rotation.z = 0.35; // 자루 쪽이 조금 들리게
  inner.add(knife);
  const X = (geo) => geo.rotateZ(PI / 2); // 원기둥(Y 축)을 가로(X 축)로 눕힌다
  // 칼집: 짙은 나무, 끝으로 조금 가늘어지고 끝에 쇠 마개
  part(X(new THREE.CylinderGeometry(0.0125, 0.0105, 0.11, 10)), DARK_WOOD(), knife, '칼집', [-0.045, 0, 0]);
  part(new THREE.SphereGeometry(0.0108, 10, 8), mat('#3a2616', { roughness: 0.6 }), knife, '칼집끝', [-0.1, 0, 0]);
  part(X(new THREE.CylinderGeometry(0.0135, 0.0135, 0.008, 10)), mat('#3a2616', { roughness: 0.6 }), knife, '칼집입', [0.006, 0, 0]);
  if (empty) return g;
  // 코등이 · 끈을 감은 자루 · 자루 끝
  part(X(new THREE.CylinderGeometry(0.02, 0.02, 0.006, 12)), mat('#2e1c10', { roughness: 0.5 }), knife, '코등이', [0.013, 0, 0]);
  part(X(new THREE.CylinderGeometry(0.0105, 0.0105, 0.05, 8)), OAK(), knife, '자루', [0.041, 0, 0]);
  for (let k = 0; k < 4; k++) {
    const r = part(X(new THREE.TorusGeometry(0.011, 0.0022, 5, 12).rotateX(PI / 2)), mat('#7a4a2a', { roughness: 0.7 }), knife, '자루끈', [0.022 + k * 0.012, 0, 0]);
    r.rotation.x = k % 2 ? 0.3 : -0.3;
  }
  part(new THREE.SphereGeometry(0.0118, 10, 8), DARK_WOOD(), knife, '자루끝', [0.068, 0, 0]);
  return g;
}

// ── 단도 (로그 2차 무기 · shared/world.js JOB2.rogue.tool) ──
// 단검 그대로 (손잡이·끈·자루끝·코등이·참나무 색) 날 모양만 다르다: 짧고 날렵하며, 단면을 마름모꼴로 깎아 날이 선다
// 날 이름은 단검과 같게 '단검날' (기 모으기 빛줄기·휘두른 자국이 같은 자리에서 나온다)
function windDagger() {
  const g = new THREE.Group();
  g.name = '바람단검';
  // 손잡이: 단검보다 짧게 (코등이 쪽 끝은 그대로, 자루끝 쪽을 0.02 줄임)
  part(new THREE.CylinderGeometry(0.0115, 0.0105, 0.055, 8), DARK_WOOD(), g, '단검손잡이', [0, -0.01, 0]);
  for (let i = 0; i < 3; i++) {
    const r = part(new THREE.TorusGeometry(0.012, 0.0026, 5, 12).rotateX(PI / 2), mat('#7a4a2a', { roughness: 0.7 }), g, '손잡이끈', [0, -0.027 + i * 0.016, 0]);
    r.rotation.z = (i % 2 ? 0.25 : -0.25);
  }
  part(new THREE.SphereGeometry(0.0145, 10, 8), OAK(), g, '자루끝', [0, 0.024, 0]);
  part(new THREE.BoxGeometry(0.014, 0.012, 0.06), DARK_WOOD(), g, '코등이', [0, -0.043, 0]);
  // 날: 외날 칼 (아래쪽 -Y로). 칼등(+X 쪽)은 곧게 뻗고, 날(-X 쪽)만 배가 불룩하게 휘어 올라가 끝에서 칼등과 만난다
  //   얇은 판에 큰 경사면을 한 단만 붙여 가장자리가 얇게 선다 (경사면만큼 모양이 바깥으로 0.0035 커진다)
  const BACK = 0.0065, TIP = -0.172;
  const s = new THREE.Shape();
  s.moveTo(BACK, -0.047);
  s.lineTo(BACK, TIP + 0.012); // 곧은 칼등
  s.quadraticCurveTo(BACK, TIP, BACK - 0.004, TIP); // 끝: 칼등 쪽으로 뾰족
  s.quadraticCurveTo(-0.02, -0.13, -0.0095, -0.047); // 날: 끝에서 불룩하게 휘어 내려와 코등이로 (배를 크게)
  s.closePath();
  const blade = new THREE.ExtrudeGeometry(s, { depth: 0.0008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0035, bevelSegments: 1, curveSegments: 14 });
  smoothOutline(part(blade.translate(0, 0, -0.0004).rotateY(PI / 2), OAK(), g, '단검날'));
  // 세운 날: 휜 날 가장자리를 따라 밝게 깎인 띠 (양면)
  const e = new THREE.Shape();
  e.moveTo(BACK - 0.004, TIP);
  e.quadraticCurveTo(-0.02, -0.13, -0.0095, -0.047);
  e.lineTo(-0.005, -0.05);
  e.quadraticCurveTo(-0.0145, -0.126, BACK - 0.0045, TIP + 0.006);
  e.closePath();
  const EDGE = mat('#e3b77c', { roughness: 0.5 });
  for (const sx of [-1, 1]) {
    const band = part(new THREE.ShapeGeometry(e, 14).rotateY(PI / 2), EDGE, g, '날선띠', [sx * 0.0035, 0, 0]);
    band.userData.noOutline = true;
    if (sx < 0) band.scale.x = -1;
    band.material.side = THREE.DoubleSide;
  }
  return grip(g);
}

// ── 나무 대검 (대검사 2차 무기 · shared/world.js JOB2.great.tool) ──
// 두 손으로 쥐는 긴 참나무 대검: 넓적한 날이 곧게 뻗다가 끝만 뾰족하고, 가운데에 깎아 낸 홈,
// 큰 코등이, 오른손(0)·왼손(GREAT_GRIP) 이 함께 쥐는 긴 손잡이
const GREAT_GRIP = -0.062;
function greatSword() {
  const g = new THREE.Group();
  g.name = '나무대검';
  part(new THREE.CylinderGeometry(0.0125, 0.0135, 0.15, 8), DARK_WOOD(), g, '대검손잡이', [0, -0.03, 0]);
  for (let i = 0; i < 6; i++) {
    const r = part(new THREE.TorusGeometry(0.0135, 0.0028, 5, 12).rotateX(PI / 2), ROPE(), g, '손잡이끈', [0, -0.088 + i * 0.024, 0]);
    r.rotation.z = i % 2 ? 0.25 : -0.25;
  }
  part(new THREE.SphereGeometry(0.019, 10, 8).scale(1, 1.2, 1), HARD_WOOD(), g, '대검자루끝', [0, -0.115, 0]);
  // 코등이: 가운데 굵은 토막 (양 끝 뿔은 뺐다 · 2026-12-09)
  part(new THREE.BoxGeometry(0.03, 0.03, 0.15), HARD_WOOD(), g, '대검코등이', [0, 0.052, 0]);
  part(new THREE.SphereGeometry(0.02, 10, 8).scale(1.1, 1, 1), DARK_WOOD(), g, '코등이알', [0, 0.052, 0]);
  // 날: 폭 0.1 그대로 곧게 뻗다가 끝에서 양쪽이 똑같이 모여 뾰족 (휘거나 넓어지지 않는다)
  const s = new THREE.Shape();
  s.moveTo(-0.05, 0.066);
  s.lineTo(-0.05, 0.72);
  s.lineTo(0, 0.82);
  s.lineTo(0.05, 0.72);
  s.lineTo(0.05, 0.066);
  s.closePath();
  smoothOutline(part(flatBlade(s, 0.022, 0.004), OAK(), g, '대검날'));
  // 날 양 면 가운데에 깎아 낸 홈 (짙은 원목이 드러남)
  for (const side of [1, -1]) part(new THREE.BoxGeometry(0.003, 0.44, 0.016), DARK_WOOD(), g, '대검홈', [side * 0.0145, 0.32, 0]);
  // 날 뿌리를 두른 끈
  part(new THREE.BoxGeometry(0.032, 0.012, 0.106), ROPE(), g, '묶은끈', [0, 0.082, 0]);
  g.traverse((m) => { if (m.isMesh) m.userData.outlineWidth = 0.004; });
  return grip(g);
}
// ── 나무 석궁 (석궁수 2차 무기 · shared/world.js JOB2.cross.tool) ──
// 도구 공간 +y 가 쏘는 쪽 (오른손 = 0 에서 개머리 쪽을 쥐고, 왼손은 CROSS_GRIP 에서 앞 몸통을 받친다) · +z 가 볼트를 얹는 윗면
// 개머리(뒤 끝)를 어깨에 대고, 앞 끝에 가로로 누운 짧은 활(활대)이 달렸다. 시위는 활대 두 끝에서 걸쇠(가운데)까지
export const CROSS_GRIP = 0.065; // 주민 팔이 짧아 두 손이 가깝다 (어깨에 대고도 왼손이 닿게)
const CROSS_NUT = 0.035; // 시위를 걸어 두는 걸쇠 자리 (y)
const CROSS_PROD = 0.17; // 활대가 달린 자리 (y)
function crossbow() {
  const g = new THREE.Group();
  g.name = '석궁';
  // 몸통: 개머리(-0.08) 에서 앞 끝(0.2)까지 곧은 참나무 각목 · 개머리는 조금 넓고 아래로 처진다 (오른손 바로 뒤가 어깨에 닿는다)
  part(new THREE.BoxGeometry(0.024, 0.28, 0.028), HARD_WOOD(), g, '석궁몸통', [0, 0.06, 0]);
  part(new THREE.BoxGeometry(0.032, 0.06, 0.046), DARK_WOOD(), g, '개머리', [0, -0.06, -0.01]);
  part(new THREE.BoxGeometry(0.008, 0.2, 0.006), CARVED(), g, '볼트홈', [0, 0.1, 0.015]); // 윗면에 볼트가 눕는 홈
  part(new THREE.BoxGeometry(0.01, 0.024, 0.026), METAL(), g, '방아쇠', [0, -0.012, -0.024]);
  part(new THREE.BoxGeometry(0.028, 0.016, 0.018), METAL(), g, '걸쇠', [0, CROSS_NUT, 0.02]);
  // 활대: 앞 끝에 가로(±x)로 누워 뒤로 조금 휜다
  const L = new THREE.Vector3(-0.15, CROSS_PROD - 0.04, 0.012), R = new THREE.Vector3(0.15, CROSS_PROD - 0.04, 0.012);
  const curve = new THREE.QuadraticBezierCurve3(L, V(0, CROSS_PROD + 0.035, 0.012), R);
  part(taperTube(curve, 24, 8, 0.01, 0.0045), mat('#7a4a26', { roughness: 0.75 }), g, '활대');
  part(new THREE.BoxGeometry(0.045, 0.026, 0.034), ROPE(), g, '묶은끈', [0, CROSS_PROD, 0.012]);
  // 옆구리 크랭크 (장전할 때 돌리는 손잡이)
  const crank = new THREE.Group();
  crank.name = '크랭크';
  crank.position.set(0.016, -0.035, 0);
  part(new THREE.CylinderGeometry(0.005, 0.005, 0.016, 6).rotateZ(PI / 2), METAL(), crank, '크랭크축', [0.008, 0, 0]);
  part(new THREE.BoxGeometry(0.005, 0.005, 0.04), METAL(), crank, '크랭크팔', [0.016, 0, 0.018]);
  part(new THREE.CylinderGeometry(0.006, 0.006, 0.018, 6).rotateZ(PI / 2), DARK_WOOD(), crank, '크랭크손잡이', [0.025, 0, 0.036]);
  g.add(crank);
  // 시위: 활대 두 끝 → 걸쇠 (쏘면 앞으로 풀려 활대 쪽에 붙는다: updateEquipment 의 crossDraw)
  const rest = V(0, CROSS_NUT, 0.02);
  const str = line([L.clone(), rest.clone(), R.clone()], '#fffaf0');
  g.add(str);
  // 얹힌 볼트: 짧고 굵은 화살 (makeArrow 를 줄여 쓴다)
  const bolt = makeArrow();
  bolt.scale.set(1.6, 1.6, 0.55);
  bolt.rotation.x = -PI / 2; // 화살의 +z 를 석궁의 +y(쏘는 쪽)로
  bolt.position.set(0, CROSS_NUT, 0.024);
  g.add(bolt);
  g.traverse((m) => { if (m.isMesh && m.userData.outlineWidth == null) m.userData.outlineWidth = 0.004; });
  g.userData.cross = { L, R, rest, string: str, bolt, crank };
  return grip(g);
}
// 대검 기본 자세 (2026-12-09 정함): 두 손으로 오른 허리 아래에 쥐고 오른팔은 거의 곧게, 칼끝은 뒤로 땅에 대어 질질 끈다
// 들고 다니는 동안(서기·걷기·달리기) 윗몸: 허리만 오른쪽으로 틀어 (손 자리는 몸통 기준이라 칼도 함께 돌아) 칼끝이 뒤를 향하게 · 칼 쪽(오른쪽)으로 숙인다
// 허리를 튼 채 앞으로 숙이면 앞에 나온 왼 어깨가 내려가 오른 어깨와 높이가 같아진다 (rx 0.41 에서 차이 0)
// 머리: 발밑 기준으로 앞을 똑바로 보고 좌우는 땅과 수평이 되게 거꾸로 푼 값 (허리를 틀고 숙여 축이 꼬였으므로 따로 풀어야 한다)
export const GREAT_POSE = { 'spine.ry': -0.9, 'spine.rz': 0.3, 'spine.rx': 0.41, 'head.rx': -0.26, 'head.ry': 0.91, 'head.rz': 0.02 };
// 서 있을 때만 다리: 오른다리는 곧게 뒤로 빼고 왼무릎을 조금 굽혀 두 발이 함께 땅에 닿게: 다리 높이 0.2·cos(0.3) = 0.1·cos(0.3)·2 (발목으로 발바닥을 땅에 붙인다)
export const GREAT_STANCE = {
  'hipR.rx': 0.3, 'footR.rx': -0.3,
  'hipL.rx': -0.3, 'kneeL.rx': 0.6, 'footL.rx': -0.3, 'pelvis.py': 0.2 * Math.cos(0.3) - 0.2,
};
// 두 손 쥔 자리·칼 방향 (몸통 기준, +x 캐릭터 왼쪽 · +z 앞). reachR: 오른팔을 곧게 펴 더 멀리 닿게 · drag: 칼끝을 땅에 대어 끈다 (손에서 칼끝까지 0.82, 아래위 기울기는 땅에 맞춰 고친다)
// twist: 칼을 자루 둘레로 돌려 날을 적당히 세운다 (0 이면 날 면이 27° 눕고, 0.3 이면 11° 만 살짝 눕는다)
export const GREAT_GUARD = { pos: [-0.1, -0.05, 0.16], dir: [-0.86, -0.32, -0.3], reachR: 0.24, reachL: 0.215, drag: 0.82, twist: 0.3, free: true, pole: { R: [-0.3, -1, -0.3], L: [0.5, -1, -0.3] } }; // 하키채 쥐듯: 왼손은 위팔을 늘어뜨리고 팔꿈치를 굽혀 팔뚝으로 위에서 덮어(손등 위 · 위팔을 높이 들면 소매 이음매가 들려 어깨가 패여 보인다), 오른손은 팔꿈치를 뒤로 붙여 아래에서 받쳐(손등 아래) 쥔다. free: 여자 몸(엉덩이·치마)에 스치면 밀어내기가 칼을 앞으로 돌려 버린다

export let CROSS_TWIST = Math.PI / 2; // 석궁을 자루 둘레로 돌려 활대가 땅과 나란하고 볼트 홈이 위로 오게
// 석궁 들고 다니는 자세 (몸통 기준: 허리(발밑 0.29) 에서 잰다, +x 캐릭터 왼쪽 · +z 앞 · 어깨는 y 0.17): 두 손으로 명치 앞에 들고 앞 끝을 왼쪽 아래로
export const CROSS_GUARD = { pos: [-0.02, 0.07, 0.08], dir: [0.3, -0.35, 1], twist: CROSS_TWIST, reachL: 0.22, free: true };
// 쏠 때 (cross-actions.js): 오른손을 어깨보다 조금 높이 들어 개머리를 오른 어깨 앞에 대고 앞으로 곧게 겨눈다
export const CROSS_AIM = { pos: [-0.04, 0.2, 0.09], dir: [0.05, 0, 1], twist: CROSS_TWIST, reachL: 0.21, free: true };

function shield() {
  // 왼쪽 아래팔 바깥에 차는 둥근 방패 (면이 손의 +X = 바깥쪽을 향함)
  const g = new THREE.Group();
  g.name = '방패';
  g.position.set(0.042, 0.02, 0);
  const toX = (geo) => geo.rotateZ(-PI / 2);
  part(toX(new THREE.CylinderGeometry(0.088, 0.088, 0.014, 28)), WOOD(), g, '방패판');
  part(new THREE.TorusGeometry(0.088, 0.008, 8, 36).rotateY(PI / 2), mat('#c9c3b5', { roughness: 0.35, metalness: 0.4 }), g, '방패테');
  part(new THREE.TorusGeometry(0.048, 0.006, 8, 30).rotateY(PI / 2), mat('#e2574c', { roughness: 0.5 }), g, '문양', [0.008, 0, 0]);
  part(toX(new THREE.SphereGeometry(0.022, 14, 8, 0, PI * 2, 0, PI / 2)), mat('#e7b74a', { roughness: 0.35, metalness: 0.5 }), g, '방패징', [0.007, 0, 0]);
  return g;
}

// 나무 방패 (기사 2차 무기 '나무 검방패'의 왼손): 쇠붙이 없이 나무로만. 왼쪽 아래팔 바깥에 차는 둥근 방패 (면이 손의 +X = 바깥쪽)
// 밝은 판자·짙은 판자를 번갈아 이어 붙이고, 짙은 원목 테두리 + 가운데 둥근 나무 징 + 판자를 붙든 나무못
// 막을 때 반짝이는 부품: '방패판' (main.js 가 emissive 를 잠깐 올린다)
const SHIELD_R = 0.12, SHIELD_Y = 0.03; // 반지름 · 손목 쪽으로 올려 찬 자리
function woodShield() {
  const g = new THREE.Group();
  g.name = '나무방패';
  g.position.set(0.072, SHIELD_Y, 0); // 손등에서 조금 띄운다: 팔꿈치를 꺾어 들면 주먹 마디가 판 앞으로 삐져나오지 않게
  const toX = (geo) => geo.rotateZ(-PI / 2);
  const R = SHIELD_R;
  part(toX(new THREE.CylinderGeometry(R, R, 0.016, 32)), mat('#b98349', { roughness: 0.75 }), g, '방패판');
  // 판자 (세로 다섯 장): 가운데·양 끝은 밝게, 그 사이는 짙게 → 판자 무늬. 판 앞에 얇게 덧대어 결이 보이게
  const W = (2 * R) / 5;
  for (let i = 0; i < 5; i++) {
    const z = -R + W * (i + 0.5);
    const h = 2 * Math.sqrt(Math.max(0, R * R - (Math.abs(z) + W / 2 - 0.004) ** 2));
    if (i % 2) part(new THREE.BoxGeometry(0.003, h, W - 0.004), mat('#9a6a39', { roughness: 0.8 }), g, '짙은판자', [0.0085, 0, z]);
    if (i) part(new THREE.BoxGeometry(0.004, 2 * Math.sqrt(R * R - (z - W / 2) ** 2) - 0.012, 0.0035), DARK_WOOD(), g, '판자틈', [0.0095, 0, z - W / 2]);
  }
  part(new THREE.TorusGeometry(R, 0.011, 8, 40).rotateY(PI / 2), DARK_WOOD(), g, '방패테');
  // 판자를 가로로 붙든 나무 띠 두 줄 (뒤에서 박은 나무못 머리가 앞에 보인다)
  for (const y of [-0.055, 0.055]) {
    for (const z of [-0.07, -0.024, 0.024, 0.07]) part(toX(new THREE.SphereGeometry(0.0065, 8, 6, 0, PI * 2, 0, PI / 2)), DARK_WOOD(), g, '나무못', [0.009, y, z]);
  }
  part(toX(new THREE.CylinderGeometry(0.034, 0.038, 0.006, 20)), DARK_WOOD(), g, '징받침', [0.01, 0, 0]);
  part(toX(new THREE.SphereGeometry(0.027, 16, 8, 0, PI * 2, 0, PI / 2)), mat('#8a5530', { roughness: 0.6 }), g, '방패징', [0.012, 0, 0]);
  g.traverse((m) => { if (m.isMesh) m.userData.outlineWidth = m.name === '나무못' ? 0.0015 : 0.004; });
  return g;
}

// 화살깃 한 장 (대를 사이에 두고 양쪽으로 펼친 모양): 앞(촉 쪽)은 대에 붙어 가늘게 시작해 뒤로 갈수록 넓어지고,
// 뒤끝은 비스듬히 잘려 꼬리 쪽으로 살짝 들어간다. X = 대에서 바깥쪽, Y = 꼬리에서 촉 쪽 (rotateX 로 Y 를 화살 +Z 에 맞춘다)
function fletchGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.088);
  s.quadraticCurveTo(0.005, 0.04, 0.021, 0.02);
  s.lineTo(0.018, 0.005);
  s.lineTo(0, 0.013);
  s.lineTo(-0.018, 0.005);
  s.lineTo(-0.021, 0.02);
  s.quadraticCurveTo(-0.005, 0.04, 0, 0.088);
  return new THREE.ShapeGeometry(s, 8).rotateX(PI / 2);
}

// 화살: +Z 방향으로 뻗음 (꼬리가 원점, 길이 ARROW_LEN). 활에 메긴 화살·화살통에 꽂힌 화살·날아가는 화살이 모두 이것
export const ARROW_LEN = 0.345;
// 화살촉: 대 끝에 끼운 쇠고리(대 굵기 0.0035 에서 살짝 굵어졌다 가늘어짐)에서 버들잎 모양 날 두 장이 열십자로 뻗어 뾰족하게 끝난다
// (원뿔 하나만 붙이면 가는 대 끝에 큰 삼각형이 툭 얹힌 것처럼, 돌려 깎은 둥근 촉은 뒤에서 구슬처럼 보여서)
const ARROWHEAD = (() => {
  const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
  const sleeve = lathe([[0.0035, 0], [0.0047, 0.003], [0.0047, 0.012], [0.003, 0.017]], 6);
  const blade = () => lathe([[0.0002, 0.006], [0.011, 0.016], [0.0125, 0.021], [0.008, 0.031], [0.0002, 0.045]], 8).scale(0.22, 1, 1); // 납작하게 눌러 날로
  return mergeGeometries([sleeve, blade(), blade().rotateY(PI / 2)]).rotateX(PI / 2);
})();
export function makeArrow() {
  const arrow = new THREE.Group();
  arrow.name = '화살';
  part(new THREE.CylinderGeometry(0.0035, 0.0035, 0.3, 6).rotateX(PI / 2), mat('#e7c39b'), arrow, '화살대', [0, 0, 0.15]);
  part(ARROWHEAD, METAL(), arrow, '화살촉', [0, 0, 0.3]); // 촉 (대 끝 0.3 ~ 0.345): 대에서 이어져 버들잎처럼 부풀었다 뾰족하게
  for (const r of [0, PI / 2]) {
    const f = part(fletchGeometry(), new THREE.MeshStandardMaterial({ color: '#ffffff', side: THREE.DoubleSide }), arrow, '깃');
    f.rotation.z = r;
  }
  // 윤곽선 두께를 부품마다 같게 (크기로 정하면 길쭉한 화살대만 두껍고 촉·깃은 가늘어 들쭉날쭉하다)
  arrow.traverse((m) => { if (m.isMesh) m.userData.outlineWidth = ARROW_OUTLINE; });
  return arrow;
}
const ARROW_OUTLINE = 0.003;

// 화살통: 등에 비스듬히 메고(입구가 오른쪽 어깨 뒤로), 남은 화살 수만큼 깃이 위로 삐죽 나와 보인다
export const QUIVER_SHOW = 6; // 화살통에 보이는 화살 최대 개수 (더 있어도 이만큼만 그린다)
// bolt: 석궁 볼트통 (짧고 굵은 볼트, 통도 짧고 굵게)
function quiver(bolt = false) {
  const g = new THREE.Group();
  g.name = bolt ? '볼트통' : '화살통';
  const H = bolt ? 0.15 : 0.24;
  const R = bolt ? 0.03 : 0.026;
  const len = bolt ? ARROW_LEN * 0.55 : ARROW_LEN;
  part(new THREE.CylinderGeometry(R, R * 0.85, H, 14, 1, true), mat('#8a5434', { roughness: 0.6, side: THREE.DoubleSide }), g, '통', [0, H / 2, 0]);
  part(new THREE.CircleGeometry(R * 0.85, 14).rotateX(PI / 2), LEATHER(), g, '바닥');
  const band = mat('#e7b74a', { roughness: 0.35, metalness: 0.5 });
  for (const y of [0.025, H - 0.012]) part(new THREE.TorusGeometry(R * (y < 0.1 ? 0.88 : 1.0), 0.0045, 6, 18).rotateX(PI / 2), band, g, '테', [0, y, 0]);
  // 화살: 통 안에 둥글게 모아 꽂는다. 촉은 바닥 가운데로 모이고(통 밖으로 뚫고 나오지 않게) 깃 쪽이 살짝 벌어진다
  const arrows = [];
  const Zp = V(0, 0, 1);
  for (let i = 0; i < QUIVER_SHOW; i++) {
    const a = makeArrow();
    if (bolt) a.scale.set(1.6, 1.6, 0.55);
    const t = (i / QUIVER_SHOW) * PI * 2;
    const out = i === 0 ? V() : V(Math.cos(t), 0, Math.sin(t));
    const tip = V().addScaledVector(out, 0.005).setY(0.01 + (i % 2) * 0.008);
    const dir = V(0, -1, 0).addScaledVector(out, -0.07).normalize(); // 꼬리 → 촉 (아래로, 꼬리가 바깥쪽)
    a.position.copy(tip).addScaledVector(dir, -len);
    a.quaternion.setFromUnitVectors(Zp, dir);
    a.rotateZ(t); // 깃 방향을 조금씩 다르게
    g.add(a);
    arrows.push(a);
  }
  g.userData.quiver = { arrows };
  return g;
}
const boltQuiver = () => quiver(true);

// 굵기가 바뀌는 관: 가운데(손잡이)가 가장 굵고 양 끝으로 갈수록 가늘어지며, 끝은 둥글게 모인다 (활대)
// 꼭짓점을 고리끼리 나눠 써서 면 방향이 매끈하게 이어진다 (외곽선이 끊기지 않게)
function taperTube(curve, segs, radial, rMid, rEnd) {
  const { tangents, normals, binormals } = curve.computeFrenetFrames(segs, false);
  const pos = [];
  const idx = [];
  const p = V();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const r = rEnd + (rMid - rEnd) * Math.pow(Math.sin(PI * t), 0.7);
    curve.getPointAt(t, p);
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * PI * 2;
      const n = normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(binormals[i], Math.sin(a));
      pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j, b = i * radial + ((j + 1) % radial), c = a + radial, d = b + radial;
      idx.push(a, b, c, b, d, c); // 바깥을 보는 면 (윤곽선 껍질이 바깥으로 밀려 나가야 한다)
    }
  }
  // 양 끝 마개: 끝 고리에서 바깥으로 반지름만큼 나간 한 점에 모은다
  for (const [i, sign] of [[0, -1], [segs, 1]]) {
    curve.getPointAt(i / segs, p);
    const tip = pos.length / 3;
    p.addScaledVector(tangents[i], sign * rEnd);
    pos.push(p.x, p.y, p.z);
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j, b = i * radial + ((j + 1) % radial);
      if (sign > 0) idx.push(a, b, tip); else idx.push(b, a, tip);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function bow() {
  const g = new THREE.Group();
  g.name = '활';
  const top = V(0, 0.25, -0.075);
  const bottom = V(0, -0.25, -0.075);
  const curve = new THREE.QuadraticBezierCurve3(top, V(0, 0, 0.06), bottom);
  // 가늘수록 윤곽선이 나무 색을 덮어 검은 줄처럼 보이므로: 조금 굵게, 윤곽선은 굵기에 맞춰 얇게
  part(taperTube(curve, 32, 8, 0.011, 0.0035), WOOD(), g, '활대').userData.outlineWidth = 0.0045;
  part(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 8), LEATHER(), g, '줌통');
  const rest = V(0, 0, -0.075);
  const str = line([top, rest.clone(), bottom], '#fffaf0');
  g.add(str);
  const arrow = makeArrow();
  arrow.visible = false;
  g.add(arrow);
  g.userData.bow = { top, bottom, rest, string: str, arrow, nock: rest.clone() };
  return grip(g);
}
// 궁사 나무 장궁: 나무 활보다 1.7배쯤 긴 짙은 원목 활대 · 긴 가죽 줌통 · 두 끝 가까이 묶은 끈 (시위·화살은 bow 와 같은 짜임이라 bowDraw 가 그대로 당긴다)
function longBow() {
  const g = new THREE.Group();
  g.name = '활';
  const top = V(0, 0.42, -0.1);
  const bottom = V(0, -0.42, -0.1);
  const curve = new THREE.QuadraticBezierCurve3(top, V(0, 0, 0.08), bottom);
  part(taperTube(curve, 40, 8, 0.014, 0.004), mat('#7a4a26', { roughness: 0.75 }), g, '활대').userData.outlineWidth = 0.005;
  part(new THREE.CylinderGeometry(0.0155, 0.0155, 0.075, 8), LEATHER(), g, '줌통');
  for (const t of [0.12, 0.88]) {
    const p = curve.getPointAt(t);
    const band = part(new THREE.CylinderGeometry(0.0105, 0.0105, 0.014, 8), ROPE(), g, '묶은끈', p.toArray());
    band.quaternion.setFromUnitVectors(V(0, 1, 0), curve.getTangentAt(t));
  }
  const rest = V(0, 0, -0.1);
  const str = line([top, rest.clone(), bottom], '#fffaf0');
  g.add(str);
  const arrow = makeArrow();
  arrow.scale.z = 1.3; // 더 길게 당기므로 메긴 화살도 길게 (촉이 활 앞으로 나오게)
  arrow.visible = false;
  g.add(arrow);
  g.userData.bow = { top, bottom, rest, string: str, arrow, nock: rest.clone() };
  return grip(g);
}

// 사냥꾼 사냥 활: 나무 활보다 조금 짧고(0.9배) 짙은 활대 · 줌통에 감은 가죽 띠 · 아래 끝에 털 장식 (시위·화살은 bow 와 같은 짜임)
function huntBow() {
  const g = new THREE.Group();
  g.name = '활';
  const top = V(0, 0.225, -0.07);
  const bottom = V(0, -0.225, -0.07);
  const curve = new THREE.QuadraticBezierCurve3(top, V(0, 0, 0.055), bottom);
  part(taperTube(curve, 32, 8, 0.0115, 0.0035), mat('#6b4426', { roughness: 0.8 }), g, '활대').userData.outlineWidth = 0.0045;
  part(new THREE.CylinderGeometry(0.0128, 0.0128, 0.055, 8), LEATHER(), g, '줌통');
  part(new THREE.CylinderGeometry(0.0132, 0.0132, 0.008, 8), mat('#b8452f', { roughness: 0.6 }), g, '붉은띠', [0, 0.024, 0]);
  const tuft = part(new THREE.SphereGeometry(0.011, 8, 6).scale(0.8, 1.4, 0.8), mat('#c9b08a', { roughness: 1 }), g, '털장식', curve.getPointAt(0.93).toArray());
  tuft.position.y -= 0.012;
  const rest = V(0, 0, -0.07);
  const str = line([top, rest.clone(), bottom], '#fffaf0');
  g.add(str);
  const arrow = makeArrow();
  arrow.visible = false;
  g.add(arrow);
  g.userData.bow = { top, bottom, rest, string: str, arrow, nock: rest.clone() };
  return grip(g);
}
// 사냥 키트: 허리띠 오른쪽에 매단 가죽 주머니 · 위로 꽂힌 쇠 덫(둥근 이빨 고리) · 끈에 달린 호루라기
function huntKit() {
  const g = new THREE.Group();
  g.name = '사냥키트';
  part(new THREE.BoxGeometry(0.05, 0.055, 0.03), LEATHER(), g, '주머니', [0, -0.03, 0]);
  part(new THREE.BoxGeometry(0.054, 0.018, 0.034), mat('#4a2e20', { roughness: 0.4 }), g, '덮개', [0, -0.004, 0.001]);
  part(new THREE.SphereGeometry(0.005, 8, 6), METAL(), g, '단추', [0, -0.01, 0.018]);
  const trap = part(new THREE.TorusGeometry(0.016, 0.003, 6, 14), METAL(), g, '덫', [0.008, 0.012, -0.004]);
  trap.rotation.y = PI / 2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI;
    const t = part(new THREE.ConeGeometry(0.0025, 0.007, 4), METAL(), trap, '덫이빨', [Math.cos(a) * 0.014, Math.sin(a) * 0.014, 0]);
    t.rotation.z = a + PI / 2;
  }
  part(new THREE.CylinderGeometry(0.0045, 0.0055, 0.026, 8), mat('#c8a24a', { roughness: 0.35, metalness: 0.5 }), g, '호루라기', [-0.022, -0.05, 0.012]).rotation.z = 0.5;
  part(new THREE.CylinderGeometry(0.0012, 0.0012, 0.03, 4), ROPE(), g, '호루라기끈', [-0.017, -0.032, 0.012]).rotation.z = 0.2;
  return g;
}

// 연습용 짧은 나무 완드 (장식 없음). 손잡이는 고른 굵기, 손잡이 위부터 끝으로 갈수록 가늘어져 날카롭다
export const WAND_TOP = 0.255; // 쥐는 곳에서 끝까지 길이 (에너지 볼 출발 자리, arrows.js)
function staff() {
  const g = new THREE.Group();
  g.name = '마법지팡이';
  const R = 0.0075, BOTTOM = -0.035, TIP = 0.26;
  const end = (d) => 0.55 + 0.45 * Math.sin(Math.min(1, d / 0.08) * PI / 2); // 밑동만 살짝 가늘게
  const rf = (t) => R * Math.min(end(t), t < 0.3 ? 1 : 1 - (1 - TIP) * ((t - 0.3) / 0.7) ** 1.3);
  // 옆모습(반지름, 높이)을 돌려 만든다: 밑동은 둥글게 막고, 끝은 작은 끝마개 공이 막는다
  const prof = [];
  const rb = rf(0);
  for (let i = 0; i <= 4; i++) { const a = (i / 4) * PI / 2; prof.push(new THREE.Vector2(Math.sin(a) * rb, BOTTOM - Math.cos(a) * rb)); }
  for (let i = 1; i <= 40; i++) prof.push(new THREE.Vector2(rf(i / 40), BOTTOM + (WAND_TOP - BOTTOM) * (i / 40)));
  const WOOD = '#8a5530';
  part(new THREE.LatheGeometry(prof, 10), mat(WOOD, { roughness: 0.85 }), g, '지팡이대');
  // 끝마개도 같은 색: 평소엔 거의 티 안 나고, 마법을 쓸 때만 따뜻하게 빛난다 (아래 staff 갱신이 emissiveIntensity 를 올림)
  const crystal = part(new THREE.SphereGeometry(R * TIP, 10, 6), mat(WOOD, { roughness: 0.85, emissive: '#2a1808', emissiveIntensity: 0.5 }), g, '끝마개', [0, WAND_TOP, 0]);
  // 외곽선 두께를 부품 크기 대신 하나로 (대는 길어서 두껍고 끝마개는 작아서 얇아, 끝에 대 외곽선 입구가 뚫려 보였다)
  g.traverse((m) => { if (m.isMesh) m.userData.outlineWidth = 0.003; });
  // 빛(PointLight)은 달지 않는다: 지팡이를 든 사람 수만큼 장면의 빛 수가 바뀌어, 들거나 놓을 때마다 모두의 화면이 셰이더를 다시 컴파일하며 멈췄다
  // 끝에 모인 기: 날아가는 에너지 볼(arrows.js makeBolt)과 같은 하얀 심 + 파란 겉껍질. 크기 1 = 날아가는 볼 크기 (주민 크기 배율 1.7 로 나눔)
  // 투명 재질이라 툰·외곽선을 입히지 않는다. 평소엔 숨겨 둔다
  const orb = new THREE.Group();
  orb.position.copy(crystal.position);
  orb.add(new THREE.Mesh(new THREE.SphereGeometry(0.08 / 1.7, 12, 8), new THREE.MeshBasicMaterial({ color: '#f4fdff', transparent: true })));
  orb.add(new THREE.Mesh(new THREE.SphereGeometry(0.13 / 1.7, 12, 8), new THREE.MeshBasicMaterial({ color: '#7dd6ff', transparent: true, opacity: 0.5, depthWrite: false })));
  orb.visible = false;
  g.add(orb);
  g.userData.staff = { crystal, orb };
  return grip(g);
}

// ── 나무 스태프 (화염술사 2차 무기, 시안: flamestaff-samples.js 다. 소용돌이 불꽃) ──
// 비틀린 숯 가지가 주민 키만큼 길고, 끝이 셋으로 갈라져 빛나는 숯덩이를 감싼다. 빨강·노랑 불 리본 두 가닥이
// 숯덩이 둘레를 나선으로 감아 오르며 돌고, 가운데 작은 심 불이 일렁이며, 불티가 위로 날아오른다 (움직임: userData.flameAnim)
// 쥐는 곳(0)이 아래쪽 3분의 1. 숯덩이가 끝마개(crystal): 마법을 쓸 때 빛나고 볼이 거기서 나간다
const FS = { BOTTOM: -0.24, TOP: 0.42 };
// 점들을 잇는 관 (굵기는 길이 비율 t 마다 rf(t)). cap: 양 끝을 공으로 막음
function bentTube(g, material, pts, rf, name, cap = true) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const SEG = 32, RAD = 8;
  const geo = new THREE.TubeGeometry(curve, SEG, 1, RAD);
  const p = geo.attributes.position, c = V();
  for (let i = 0; i <= SEG; i++) {
    curve.getPointAt(i / SEG, c);
    const r = rf(i / SEG);
    for (let j = 0; j <= RAD; j++) { const k = i * (RAD + 1) + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r); }
  }
  geo.computeVertexNormals();
  const m = part(geo, material, g, name);
  if (cap) { part(new THREE.SphereGeometry(rf(0), 10, 6), material, g, name, pts[0].toArray()); part(new THREE.SphereGeometry(Math.max(rf(1), 1e-4), 10, 6), material, g, name, pts.at(-1).toArray()); }
  return m;
}
const fireMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: opacity >= 1 }); // 투명이라 툰·외곽선 없음
function flameStaff() {
  const g = new THREE.Group();
  g.name = '불꽃스태프';
  const { BOTTOM, TOP } = FS;
  const BARK = mat('#4a3226', { roughness: 0.9 });
  const shaft = (t) => 0.0095 * (0.82 + 0.18 * Math.sin(Math.min(1, t / 0.06) * PI / 2)) * (1 - 0.18 * t);
  const pts = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(V(Math.sin(t * 9) * 0.004, BOTTOM + (TOP - BOTTOM) * t, Math.cos(t * 7) * 0.003)); }
  bentTube(g, BARK, pts, shaft, '가지대');
  const tips = [];
  for (let i = 0; i < 3; i++) { // 셋으로 갈라진 가지: 바깥으로 벌어졌다가 위에서 안으로 오므린다
    const a = (i / 3) * PI * 2 + 0.4, ca = Math.cos(a), sa = Math.sin(a);
    bentTube(g, BARK, [V(0, TOP - 0.01, 0), V(ca * 0.02, TOP + 0.02, sa * 0.02), V(ca * 0.033, TOP + 0.052, sa * 0.033), V(ca * 0.02, TOP + 0.088, sa * 0.02)], (t) => 0.006 * (1 - 0.7 * t), '갈래', false);
    tips.push(part(new THREE.SphereGeometry(0.0026, 8, 6), mat('#ff8a30', { emissive: '#ff5a10', emissiveIntensity: 1.4 }), g, '탄끝', [ca * 0.02, TOP + 0.088, sa * 0.02])); // 불이 옮겨 붙은 가지 끝
  }
  g.traverse((m) => { if (m.isMesh) m.userData.outlineWidth = 0.003; });
  // 숯덩이 = 끝마개 (staff 갱신이 빛 세기를 올리고 돌린다)
  const crystal = part(new THREE.IcosahedronGeometry(0.012, 0), mat('#5a2414', { roughness: 0.6, flatShading: true, emissive: '#ff4a10', emissiveIntensity: 0.9 }), g, '끝마개', [0, TOP + 0.022, 0]);
  crystal.userData.outlineWidth = 0.003;
  // 불 리본 두 가닥: 숯덩이 둘레를 나선으로 감아 오른다 (가운데가 굵고 두 끝이 가늘다)
  const spin = new THREE.Group();
  spin.position.y = TOP + 0.018;
  g.add(spin);
  [['#ff6a1a', 0, 0.95], ['#ffc040', PI, 1]].forEach(([col, a0, op], i) => {
    const rp = [];
    for (let k = 0; k <= 24; k++) { const u = k / 24, a = a0 + u * PI * 2.2, r = 0.02 * (1 - u * 0.75); rp.push(V(Math.cos(a) * r, u * 0.075, Math.sin(a) * r)); }
    const m = bentTube(spin, fireMat(col, op), rp, (t) => 0.0055 * Math.sin(PI * Math.min(1, t * 1.15)) + 0.0004, '불리본', false);
    m.castShadow = false;
    m.renderOrder = i;
  });
  // 가운데 작은 심 불: 주황 → 노랑 → 하양 겹 (밑동을 축으로 일렁인다)
  const core = new THREE.Group();
  core.position.y = TOP + 0.027;
  g.add(core);
  const drop = (h, w) => {
    const prof = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; prof.push(new THREE.Vector2(Math.max(1e-4, w * Math.sin(PI * t ** 0.55)), t * h)); }
    return new THREE.LatheGeometry(prof, 10);
  };
  [['#ff8a1f', 1], ['#ffc83a', 0.7], ['#fff2c0', 0.4]].forEach(([col, k], i) => {
    const m = new THREE.Mesh(drop(0.04 * k, 0.012 * k), fireMat(col));
    m.position.y = -0.004 * k;
    m.renderOrder = 2 + i;
    core.add(m);
  });
  // 위로 날아오르며 작아지는 불티 넷
  const SPARK = new THREE.SphereGeometry(0.0024, 6, 4);
  const sparks = [0, 1, 2, 3].map((i) => { const m = new THREE.Mesh(SPARK, fireMat(i % 2 ? '#ffd070' : '#ff9a3a')); g.add(m); return m; });
  g.userData.flameAnim = (t) => {
    spin.rotation.y = -t * 3;
    spin.scale.y = 1 + Math.sin(t * 6) * 0.08;
    const k = Math.sin(t * 9) * 0.6 + Math.sin(t * 17) * 0.4;
    core.scale.set(1 - k * 0.07, 1 + k * 0.16, 1 - k * 0.07);
    core.rotation.z = Math.sin(t * 6.3) * 0.09;
    sparks.forEach((m, i) => {
      const u = (t * (0.55 + (i % 3) * 0.15) + i / 4) % 1, a = i * 2.4 + u * 3;
      m.position.set(Math.cos(a) * 0.012 * (0.4 + u), TOP + 0.085 + u * 0.05, Math.sin(a) * 0.012 * (0.4 + u));
      m.scale.setScalar(Math.max(0.01, 1 - u));
    });
  };
  // 끝에 모이는 기: 늘 불빛 (지팡이 것과 같은 크기)
  const orb = new THREE.Group();
  orb.position.copy(crystal.position);
  orb.add(new THREE.Mesh(new THREE.SphereGeometry(0.08 / 1.7, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff1b0', transparent: true })));
  orb.add(new THREE.Mesh(new THREE.SphereGeometry(0.13 / 1.7, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff7a2a', transparent: true, opacity: 0.7, depthWrite: false })));
  orb.visible = false;
  g.add(orb);
  g.userData.staff = { crystal, orb, fire: true, alwaysFire: true };
  return grip(g);
}

// 장비 목록: right / left 는 각 손 소켓에 붙일 모델을 만드는 함수
// carry: 대기·걷기처럼 도구를 쓰지 않는 동안 손목을 세워 도구를 비스듬히 드는 각도 [오른손, 왼손]
// twoHand: 두 손 액션(fx.twoHand)에서 왼손이 잡을 자루 위치 (도구 공간 y, 오른손 = 0)
export const EQUIPMENT = {
  none: { label: '맨손' },
  axe: { label: '나무 도끼', right: axe, carry: [-0.9, 0], twoHand: -0.07 },
  club: { label: '나무 몽둥이', right: club, carry: [-0.9, 0], twoHand: -0.056 }, // 두 주먹이 맞닿는 간격
  rod: { label: '나무 낚싯대', right: fishingRod, carry: [-0.7, 0], twoHand: -0.07 },
  shovel: { label: '나무 삽', right: shovel, carry: [-0.9, 0], twoHand: -0.17 }, // 왼손은 D자 손잡이 쪽
  pickaxe: { label: '나무 곡괭이', right: pickaxe, carry: [-0.9, 0], twoHand: -0.08 },
  can: { label: '나무 물뿌리개', right: wateringCan, carry: [0, 0] }, // 손잡이를 쥐고 아래로 든다
  slingshot: { label: '나무 새총', right: slingshot, carry: [-0.5, 0] },
  net: { label: '나무 잠자리채', right: bugNet, left: bugCase, carry: [-1.0, 0] }, // 오른손 잠자리채 + 왼손 채집통
  swordShield: { label: '검 + 방패', right: sword, left: shield, carry: [-0.5, 0] },
  woodSword: { label: '나무 한손검', right: woodSword, carry: [-0.5, 0] },
  // 기사 2차 무기: 오른손 목검 + 왼손 나무 방패. as: 목검 동작을 그대로 쓴다 (목검 동작이 목검으로 바꿔 쥐지 않게, villager.js setAction)
  knightSword: { label: '나무 검방패', right: woodSword, left: woodShield, carry: [-0.5, 0], carryL: [0, 0.79, 0], as: 'woodSword',
    // guardL: 들고 다닐 때 왼팔 관절을 이 값으로 (관절.축 → 각도). 팔을 몸에서 조금 떼고 팔꿈치를 꺾어 방패를 몸 왼쪽 앞에 자연스럽게 든다
    // (손목은 곧게, carryL 은 손을 아래팔 둘레로만 돌려 방패 면이 왼쪽 앞을 보게)
    guardL: { 'shoulderL.rx': -0.16, 'shoulderL.ry': -0.74, 'shoulderL.rz': 0.69, 'elbowL.rx': -1.7, 'handL.rx': 0, 'handL.ry': 0, 'handL.rz': 0 },
    // guardAtk: 기본 공격(swordSlash…) 동안 왼팔: 어깨를 옆으로 더 벌려 방패를 몸 왼쪽 옆으로 치워 검이 방패를 지나가지 않게 (목검 공격은 왼팔을 가슴 앞으로 끌어온다)
    guardAtk: { 'shoulderL.rx': -0.16, 'shoulderL.ry': 0, 'shoulderL.rz': 1.3, 'elbowL.rx': -1.2, 'handL.rx': 0, 'handL.ry': 0, 'handL.rz': 0 } },
  twinSword: { label: '나무 쌍검', right: woodSword, left: woodSword, carry: [-0.5, -0.5], softReach: 0.85 }, // softReach: 휘두른 끝에 팔이 다 펴져 멈췄다가 접힐 때 팔꿈치가 한 장면 만에 튕겼다 // 쌍검사(2차 전직): 지금은 목검을 양손에 하나씩 (새 모양은 나중에)
  dagger: { label: '나무 단검', right: dagger, carry: [0.5, 0] },
  woodKnife: { label: '나무 나이프', right: woodKnife, carry: [0, 0] }, // 암살자 2차 무기 (설계 중): 사시미칼처럼 바로 쥔다
  windDagger: { label: '나무 단도', right: windDagger, carry: [0.5, 0], as: 'dagger' }, // 로그 2차 무기: 단검처럼 역수로 쥐고 단검 동작을 그대로 쓴다 // 역수: 날이 아래팔을 따라 뒤 위로 눕는다
    // 닌자 2차 무기: 오른손 손가락 사이에 나무 표창 · 허리 뒤에 짧은 단도 (표창과 단도가 한 벌) · 달리기는 닌자 뛰기(acts)
  shuriken: { label: '나무 표창', right: shuriken, back: () => waistKnife(), carry: [0, 0], acts: { run: 'ninjaRun' } },
  starFans: { label: '두 손 가득 나무 표창', right: starFan, left: starFan, back: () => waistKnife(), carry: [0, 0] }, // 닌자 표창 난무 (ninja-actions.js starStorm)
  ninjaSet: { label: '나무 표창 + 나무 단도', right: shuriken, left: windDagger, back: () => waistKnife(true), carry: [0, 0] }, // 닌자 대시·내리꽂기: 허리의 단도를 왼손으로 뽑아 쥔다 (ninja-actions.js leftHanded)
  // 활은 시위가 팔 뒤쪽(몸 뒤 안쪽)으로 가게 세워 든다 (carryL: 왼손 소켓 회전을 직접 정함)
  bow: { label: '나무 활', left: bow, back: quiver, carry: [0, 0], carryL: [-0.75, 0.75, 0.2] },
  crossbow: { label: '나무 석궁', right: crossbow, back: boltQuiver, carry: [0, 0], twoHand: CROSS_GRIP, guard: CROSS_GUARD, shoulderIn: 0 }, // 석궁수(2차 전직): 두 손으로 허리 앞에 들고 다닌다 (guard)
  huntBow: { label: '나무 사냥활', left: huntBow, back: quiver, belt: huntKit, carry: [0, 0], carryL: [-0.75, 0.75, 0.2], as: 'bow' }, // 사냥꾼(2차 전직): 활 동작 그대로 · 허리 오른쪽에 키트
  longBow: { label: '나무 장궁', left: longBow, back: quiver, carry: [0, 0], carryL: [-0.15, 0.75, 0.2], as: 'bow' }, // 궁사(2차 전직): 활 동작을 그대로 (as) · 길어서 나무 활보다 눕혀 든다 (세우면 아래 끝이 땅에 묻힌다)
  woodCross: { label: '나무 십자가', right: woodCross, carry: [-1.1, 0] }, // 힐러(1차): 세워 들어 십자 앞면이 앞을 본다
  staff: { label: '나무 지팡이', right: staff, carry: [-0.3, 0] }, // 끝이 앞을 향하게 (살짝 위로)
  // 나무 마법책(빙결술사): 왼손에 펼쳐 든다. armL: 거의 모든 동작에서 왼팔을 이 자세로 덮어써 책을 가슴 앞에 받친 채 (지팡이 동작은 오른손으로)
  frostBook: { label: '나무 마법책', left: frostBook, carry: [0, 0], as: 'staff', acts: { staffBolt: 'bookBolt', staffCharge: 'bookCharge', staffFire: 'bookFire', staffBig: 'bookBig' }, armL: { 'shoulderL.rx': -0.42, 'shoulderL.ry': 0, 'shoulderL.rz': 0.32, 'elbowL.rx': -1.0, 'handL.rx': -0.65 } }, // 왼팔을 앞으로 내밀어 책이 가슴에 묻히지 않게 · 손목은 젖혀 손바닥이 위로 책을 받치게
  // 나무 팔찌(전격술사): 두 손목에 하나씩 (소켓에 붙지만 매 장면 손목 위 아래팔로 옮긴다: stormband.js placeBand). 손이 비어 마법 동작은 나무 마법책의 빈 오른손 동작을 그대로
  stormBand: { label: '나무 팔찌', right: stormBand, left: stormBand, carry: [0, 0], as: 'staff', acts: { staffBolt: 'bookBolt', staffCharge: 'bookCharge', staffFire: 'bookFire', staffBig: 'bookBig' } },
  flameStaff: { label: '나무 스태프', right: flameStaff, carry: [-1.1, 0], as: 'staff' }, // 화염술사(2차 전직): 지팡이 동작을 그대로 (as) · 길어서 세워 든다
  // guard: 두 손으로 쥔 채 들고 다니는 자세 (서기·걷기·달리기에서도 두 손으로 쥐고 칼끝을 앞 아래로)
  greatSword: { label: '나무 대검', right: greatSword, carry: [0, 0], twoHand: GREAT_GRIP, guard: GREAT_GUARD, pose: GREAT_POSE, stance: GREAT_STANCE, shoulderIn: 0 }, // shoulderIn 0: 몸통을 튼 채 앞으로 뻗은 왼팔의 어깨 관절을 안쪽으로 당기면 몸통에 묻힌다
  ...WORK_GEAR, // 건물 일 소품 (work: 쇼룸 장비 버튼에서 뺀다)
};
// 힐러 2차 무기: 셋 다 나무 십자가 동작을 빌려 쓴다 (as). 하프는 손이 아니라 몸통에 붙고(back · backAt) 두 팔이 감싸 안는다 (harp-actions.js)
EQUIPMENT.crossStaff = { label: '나무 십장', right: crossStaff, carry: [-0.92, 0], as: 'woodCross', twoHand: -0.07, acts: { healAir: 'staffAir', healSlam: 'staffSlam', healDash: 'staffDash' } }; // 두 손으로 휘두른다: 땅 3타 · 점프 · 더블 점프 · 대시 공격 (staff-actions.js)
EQUIPMENT.woodHarp = {
  label: '나무 하프', back: woodHarp, backAt: { pos: [0, 0, 0], rot: [0, 0, 0] }, carry: [0, 0], as: 'woodCross',
  acts: { idle: 'harpIdle', walk: 'harpWalk', run: 'harpRun' },
  armL: { 'shoulderL.rx': -0.16, 'shoulderL.ry': -0.3, 'shoulderL.rz': 0.71, 'elbowL.rx': -1.14, 'handL.rx': -0.18, 'handL.ry': 0, 'handL.rz': 0.01 }, // 왼팔: 바깥에서 기둥을 감싸 쥔다
};
EQUIPMENT.woodMace = { label: '나무 메이스', right: flangeMace, carry: [-0.9, 0], as: 'woodCross', acts: { healSlam: 'maceFlip' } };
// 방패 팔을 옆으로 치우는(guardAtk) 목검 공격: 기본 공격 1~3타 · 점프 공격 · 더블 점프 공격 · 대시 공격
const GUARD_ATK = new Set(['swordSlash1', 'swordSlash2', 'swordSlash3', 'swordSlash4', 'swordAir', 'swordSlam', 'swordDash']);
const CARRY_ACTIONS = new Set(['idle', 'walk', 'run', 'jump', 'flip', 'roll', 'wave', 'cheer']);
const ARM_FREE = new Set(['roll', 'faint', 'hurt', 'hit', 'cuffed', 'flip']);

// 소켓을 비우고 새 장비를 쥐어 준다
// 재질은 dispose 하지 않는다: 버리면 셰이더 프로그램까지 지워져, 다음에 쥘 때 다시 컴파일하느라 화면이 수십 ms 멈춘다
// (재질이 쥔 GPU 자원은 프로그램뿐이고 종류가 정해져 있어 쌓이지 않는다. 지오메트리는 버린다)
// 내려놓은 도구는 버리지 않고 이 몸(rig)에 넣어 두었다가 다시 쥘 때 그대로 쓴다: 새로 만들면 툰·외곽선까지 한 번에
// 수십 ms (느린 기기에서 0.2초 넘게) 걸려, 다른 학생이 도구를 바꾸거나 공격·생활 행동으로 자동으로 쥘 때마다 모두의 화면이 멈칫했다.
// 몸을 버릴 때는 disposeEquipment 로 넣어 둔 것까지 치운다
const takeOut = (rig, slot, make) => {
  const c = rig.equipCache?.get(slot)?.get(make);
  if (c) { rig.equipCache.get(slot).delete(make); return c; }
  const n = make();
  n.userData.make = make;
  return n;
};
const putAway = (rig, slot, c) => {
  rig.equipCache ??= new Map();
  if (!rig.equipCache.has(slot)) rig.equipCache.set(slot, new Map());
  const keep = rig.equipCache.get(slot);
  const make = c.userData.make;
  if (!make || keep.has(make)) c.traverse((x) => x.geometry?.dispose()); // 만든 곳을 모르거나 이미 하나 있으면 버린다
  else keep.set(make, c);
};
export function disposeEquipment(rig) {
  for (const keep of rig?.equipCache?.values() ?? []) for (const c of keep.values()) c.traverse((x) => x.geometry?.dispose());
  rig?.equipCache?.clear();
}

// ── 돌 도구·돌 무기 (shared/world.js STONE_UP): 나무 것과 같은 모양에 머리·날 부품만 돌로 바꾼다 ──
// stone: 거친 회색 돌 · edge: 갈아서 밝은 돌 날 (부품 이름은 위 모델 함수의 part 이름)
const STONE_PARTS = {
  axe: { stone: ['도끼머리', '도끼날', '도끼등'], edge: ['날끝'] },
  pickaxe: { stone: ['곡괭이목', '곡괭이끝', '끌끝'], edge: ['날끝', '끌날'] },
  shovel: { stone: ['쇠목', '쇠목끝', '발판', '삽날테'], edge: ['삽날'] },
  woodSword: { stone: ['판코등이'], edge: ['목검날'] },
  dagger: { stone: ['코등이', '자루끝'], edge: ['단검날'] },
  staff: { stone: ['끝마개'], edge: [] },
  bow: { stone: ['화살촉'], edge: [] },
  woodCross: { stone: [], edge: [] }, // 세 끝에 곰털·곰발톱을 새로 붙인다 (bearcross.js)
};
const STONE_COLOR_TOOL = { stone: '#7d8288', edge: '#a3a8ad' }; // 너무 밝으면 쇠처럼 보인다
// 곰 무기 (2026-12-15 돌 무기 → 곰 방어구와 맞춤): 모양은 돌 무기 그대로, stone 자리는 곰털 갈색 · edge 자리는 곰발톱 상아색
const BEAR_COLOR = { stone: '#6b4630', edge: '#e6d6b4' };
const BEAR_WEAPONS = new Set(['woodSword', 'dagger', 'staff', 'bow', 'woodCross']);
function toStone(root, id) {
  const { stone, edge } = STONE_PARTS[id];
  const STONE_COLOR = BEAR_WEAPONS.has(id) ? BEAR_COLOR : STONE_COLOR_TOOL;
  root.traverse((m) => {
    if (!m.isMesh) return;
    const k = stone.includes(m.name) ? 'stone' : edge.includes(m.name) ? 'edge' : null;
    if (!k) return;
    m.material = m.material.clone(); // 빛나는 끝마개(지팡이)처럼 다른 성질은 그대로 두고 색·결만 돌로
    m.material.color.set(STONE_COLOR[k]);
    m.material.metalness = 0;
    m.material.roughness = k === 'stone' ? 0.9 : 0.55;
  });
  const g = root.children[0];
  // 무기에는 묶어 단 돌 장식: 활은 위아래 끝, 지팡이는 끝마개 아래, 검·단검은 코등이 옆
  const gem = (r, at) => part(new THREE.IcosahedronGeometry(r, 0), mat(STONE_COLOR.stone, { roughness: 0.9 }), g, '돌장식', at);
  if (id === 'bow') stoneBow(g, STONE_COLOR);
  if (id === 'staff') stoneStaff(g, STONE_COLOR);
  if (id === 'woodCross') bearCross(g, STONE_COLOR);
  if (id === 'woodSword') { gem(0.009, [0.026, 0.045, 0]); gem(0.009, [-0.026, 0.045, 0]); }
  if (id === 'dagger') { gem(0.008, [0, -0.043, 0.034]); gem(0.008, [0, -0.043, -0.034]); }
  return root;
}
// 돌촉 활: 활 두 끝에 뾰족하게 깎은 돌 끝(끈으로 묶음) + 줌통 위아래에 덧댄 납작한 돌판 (화살촉은 위 STONE_PARTS 로 돌)
function stoneBow(g, STONE_COLOR) {
  const { top, bottom } = g.userData.bow;
  const ctrl = V(0, 0, 0.06); // 활대 곡선의 가운데 조절점 (bow 와 같게)
  for (const end of [top, bottom]) {
    const dir = end.clone().sub(ctrl).normalize(); // 활 끝이 뻗는 쪽
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
    const tip = part(new THREE.ConeGeometry(0.0085, 0.042, 6), mat(STONE_COLOR.edge, { roughness: 0.6 }), g, '돌끝', end.clone().addScaledVector(dir, 0.012).toArray());
    tip.quaternion.copy(q);
    const base = part(new THREE.CylinderGeometry(0.0085, 0.0075, 0.012, 6), mat(STONE_COLOR.stone, { roughness: 0.9 }), g, '돌끝받침', end.clone().addScaledVector(dir, -0.003).toArray());
    base.quaternion.copy(q);
    const rope = part(new THREE.CylinderGeometry(0.0072, 0.0072, 0.01, 8), ROPE(), g, '묶은끈', end.clone().addScaledVector(dir, -0.016).toArray());
    rope.quaternion.copy(q);
  }
  // 줌통 위아래: 활대를 감싸는 각진 돌 토시 (활대 곡선을 그대로 따라간다) + 양 끝을 묶은 끈
  const curve = new THREE.QuadraticBezierCurve3(top, ctrl, bottom);
  for (const [t0, t1] of [[0.3, 0.43], [0.57, 0.7]]) {
    const pts = Array.from({ length: 6 }, (_, i) => curve.getPoint(t0 + ((t1 - t0) * i) / 5));
    part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.0135, 6, false), mat(STONE_COLOR.stone, { roughness: 0.9, flatShading: true }), g, '돌토시');
    for (const t of [t0, t1]) {
      const r = part(new THREE.CylinderGeometry(0.0148, 0.0148, 0.006, 8), ROPE(), g, '묶은끈', curve.getPoint(t).toArray());
      r.quaternion.setFromUnitVectors(V(0, 1, 0), curve.getTangent(t));
    }
  }
  g.traverse((m) => { if (m.isMesh && m.userData.outlineWidth == null) m.userData.outlineWidth = 0.0045; });
}
// 돌 지팡이: 끝으로 갈수록 가늘어지는 완드 대신 고른 굵기의 나무 막대를 스틱으로 쓰고, 그 끝에 돌 장식을 단다
// (돌 받침 컵에 길쭉한 팔면체 돌을 꽂고 받침 밑을 끈으로 감음). 끝의 돌은 끝마개라서 마법을 쓸 때 빛나며 돌아간다 (아래 staff 갱신)
function stoneStaff(g, STONE_COLOR) {
  const stick = g.getObjectByName('지팡이대');
  const R = 0.0078, BOTTOM = -0.04, TOP = WAND_TOP - 0.018; // 막대: 밑동부터 돌 받침 밑까지
  stick.geometry.dispose();
  stick.geometry = new THREE.CylinderGeometry(R, R * 1.08, TOP - BOTTOM, 10).translate(0, (TOP + BOTTOM) / 2, 0);
  part(new THREE.SphereGeometry(R * 1.08, 10, 6, 0, PI * 2, PI / 2, PI / 2), stick.material, g, '막대끝', [0, BOTTOM, 0]); // 밑동을 둥글게 막음
  const STONE = mat(STONE_COLOR.stone, { roughness: 0.9, flatShading: true });
  for (const y of [TOP - 0.022, TOP - 0.012]) part(new THREE.CylinderGeometry(R * 1.2, R * 1.2, 0.006, 10), ROPE(), g, '묶은끈', [0, y, 0]);
  part(new THREE.CylinderGeometry(0.0135, R * 1.05, 0.02, 6), STONE, g, '돌받침', [0, TOP + 0.004, 0]);
  const { crystal } = g.userData.staff;
  crystal.geometry.dispose();
  crystal.geometry = new THREE.OctahedronGeometry(0.017, 0).scale(1, 1.7, 1);
  crystal.position.y = WAND_TOP + 0.016;
  crystal.material.emissive.set('#3d6f9a'); // 돌 속에서 파랗게 빛난다
  g.userData.staff.orb.position.y = crystal.position.y;
  g.traverse((m) => { if (m.isMesh) m.userData.outlineWidth = 0.003; });
}
// 나무 모델 함수 → 돌 모델 함수 (같은 함수를 돌려줘야 쥔 것을 다시 쓰는 takeOut 캐시가 맞는다)
const stoneMakers = new Map();
function stoneMake(id, make) {
  if (!make || !STONE_PARTS[id]) return make;
  if (!stoneMakers.has(make)) stoneMakers.set(make, () => toStone(make(), id));
  return stoneMakers.get(make);
}

// 손에 들리지 않은 모델 하나 (비교 화면용): 오른손 것, 없으면 왼손 것(활). stone: 돌 모양
export function makeEquipment(id, stone = false) {
  const e = EQUIPMENT[id];
  const make = e?.right ?? e?.left ?? e?.back; // 하프는 몸통에 붙는 것
  if (!make) return null;
  return (stone ? stoneMake(id, make) : make)();
}

// stone: 돌로 바꾼 도구·무기면 true
export function attachEquipment(rig, id, stone = false) {
  const e = EQUIPMENT[id] ?? EQUIPMENT.none;
  // pose: 들고 다니는 동안(서기·걷기 등) 몸 자세에 더하는 관절 값 (대검: 오른 어깨를 내리고 몸을 오른쪽으로 튼다). 액션 재생기가 읽는다
  // stance: 서 있을 때(idle)만 더하는 다리 자세 (걷기·달리기는 다리를 그대로 둔다)
  const still = e.stance ? { ...e.pose, ...e.stance } : e.pose;
  rig.carryPose = e.pose ? (action) => (action === 'idle' ? still : CARRY_ACTIONS.has(action) && action !== 'roll' ? e.pose : null) : null; // 구를 때는 몸을 틀지 않는다: 숙인 머리가 땅에 박힌다
  // armL: 왼팔 관절을 덮어쓰는 값 (나무 마법책). 쓰러지기·구르기·아파하기처럼 몸 전체가 흔들리는 동작은 그대로
  rig.carryArmL = e.armL ? (action) => (ARM_FREE.has(action) ? null : e.armL) : null;
  const R = stone ? stoneMake(id, e.right) : e.right;
  const L = stone ? stoneMake(id, e.left) : e.left;
  for (const [slot, sock, make] of [['R', rig.rightSocket, R], ['L', rig.leftSocket, L]]) {
    if (make && sock.children.length === 1 && sock.children[0].userData.make === make) continue; // 이미 쥐고 있다
    for (const c of [...sock.children]) {
      sock.remove(c);
      putAway(rig, slot, c);
    }
    if (make) sock.add(takeOut(rig, slot, make));
  }
  // 등에 메는 것 (활을 들면 화살통): 몸통에 붙인다
  for (const c of rig.spine.children.filter((x) => x.userData.back)) {
    rig.spine.remove(c);
    putAway(rig, 'B', c);
  }
  rig.quiver = null;
  if (e.back) {
    const b = takeOut(rig, 'B', e.back);
    b.userData.back = true;
    const at = e.backAt ?? BACK_AT; // 하프는 등이 아니라 가슴 앞
    b.position.set(...at.pos);
    b.rotation.set(...at.rot);
    rig.spine.add(b);
    rig.quiver = b.userData.quiver ?? null;
  }
  // 허리에 차는 것 (사냥 키트): 골반에 붙인다 (몸을 틀어도 허리를 따라감)
  for (const c of rig.pelvis.children.filter((x) => x.userData.belt)) {
    rig.pelvis.remove(c);
    putAway(rig, 'W', c);
  }
  if (e.belt) {
    const b = takeOut(rig, 'W', e.belt);
    b.userData.belt = true;
    b.position.set(...BELT_AT.pos);
    b.rotation.set(...BELT_AT.rot);
    rig.pelvis.add(b);
  }
}
// 허리에 차는 자리 (골반 기준): 오른쪽(-x) 옆구리, 살짝 앞
const BELT_AT = { pos: [-0.07, -0.022, 0.045], rot: [0, -0.75, 0.08] };
// 등에 메는 자리 (몸통 기준): 허리 위 등 뒤, 입구가 오른쪽(-x) 어깨 뒤로 오게 비스듬히
const BACK_AT = { pos: [0.015, 0.06, -0.07], rot: [-0.2, 0, 0.7] }; // 깃이 큰 머리(머리카락)에 닿지 않을 만큼 눕힌다

// ── 두 손 쥐기 IK ──
// 애니메이션이 정한 도구 방향은 그대로 두고, 두 손 사이가 몸 한가운데 오도록 도구를 옆으로 옮긴 뒤
// 두 팔을 IK로 뻗어 오른손은 원래 쥔 곳, 왼손은 자루의 y 지점을 같은 방향으로 감싸 쥔다 (w = 0→1 섞는 비율).
// 팔꿈치는 몸통 기준 바깥·아래·뒤(pole) 쪽으로 굽는다. 관절의 굽힘축은 로컬 x, 팔은 로컬 -y로 뻗는다.
const POLE = { R: V(-0.7, -1, -0.3).normalize(), L: V(0.7, -1, -0.3).normalize() };
// 두 손으로 자루를 쥘 때는 팔꿈치를 옆으로 벌린다: 두 팔이 양옆에서 자루로 모여야 한 손이 반대편 팔을 뚫고 지나가지 않고,
// 아래팔이 자루와 나란해지지 않아 손목도 꺾이지 않는다
// 왼팔은 팔꿈치를 위로 치켜들지 않는다: 윗팔(어깨)을 아래로 내려 팔꿈치가 어깨보다 낮게, 몸 옆 아래에서 굽는다
// (아래로만 굽히면 팔꿈치가 옆구리에 박혀 다시 밀려나면서 손목이 틀어지므로, 아래이면서 바깥쪽으로 둔다)
// 두 팔 모두 팔꿈치를 손목보다 낮게 둔다: 팔꿈치가 높으면 아래팔이 손으로 내려꽂혀 손목이 위로(손등 쪽으로) 젖혀 보인다
// 왼팔(자루 끝을 쥔 팔)은 팔꿈치를 옆으로 벌리지 않고 가슴 앞 아래로 떨어뜨린다: 윗팔은 어깨에서 아래로 내려가고
// 아래팔이 거기서 손으로 올라가는 V자 모양. 팔을 수평으로 가로지르면 손목만 위로 꺾여 자루를 쥐게 된다
const GRIP_POLE = { R: V(-1, 0, 0.2).normalize(), L: V(0.12, -1, 0.2).normalize() };
const qA = new THREE.Quaternion();
const qB = new THREE.Quaternion();
const m4 = new THREE.Matrix4();
function blendWorld(o, worldQ, w) {
  o.parent.getWorldQuaternion(qB).invert().multiply(worldQ);
  o.quaternion.slerp(qB, w);
  o.updateMatrixWorld(true);
}
function aimJoint(o, X, Y, Z, w) {
  blendWorld(o, qA.setFromRotationMatrix(m4.makeBasis(X, Y, Z)), w);
}
// 손(소켓)을 grip 위치·handQ 방향에 오도록 어깨·팔꿈치·손을 돌린다
// natural: 팔꿈치를 '손이 팔 쪽으로 뻗은 방향' 위에 놓는다 → 아래팔이 손과 한 줄이 되어 손목이 꺾이지 않는다.
// (손목을 돌려 맞추는 대신 어깨·팔꿈치 각도로 맞추는 것. 그 방향을 못 잡으면 pole 쪽으로 굽힌다)
const SOFT_REACH = 0.85; // 두 손 쥐기: 팔 길이의 이만큼부터 뻗는 길이를 부드럽게 줄인다 (팔꿈치가 완전히 펴져 멈추지 않게)
function armIK(rig, s, grip, handQ, w, pole = POLE[s], natural = false, softAt = 1) {
  const sh = rig[`shoulder${s}`], el = rig[`elbow${s}`], hand = rig[`hand${s}`];
  const sock = s === 'R' ? rig.rightSocket : rig.leftSocket;
  const S = sh.getWorldPosition(V());
  const E0 = el.getWorldPosition(V());
  const a = S.distanceTo(E0);
  const b = E0.distanceTo(hand.getWorldPosition(V()));
  // 손목 목표 = 쥘 곳에서 손 안의 소켓 오프셋만큼 되돌린 자리
  const ST = sock.position.clone().multiply(hand.getWorldScale(V())).applyQuaternion(handQ).negate().add(grip).sub(S);
  // 팔이 거의 다 펴질 때부터는 뻗는 길이를 부드럽게 줄인다: 그대로 두면 손이 닿지 않는 동안 팔꿈치가 쭉 편 채 멈춰 있다가,
  // 손이 0.5cm만 안으로 들어와도 팔꿈치가 한 장면에 20~30도 꺾여 팔이 튕긴다 (다 편 팔 근처에서 팔꿈치 각은 아주 예민하다)
  // softAt: 팔 길이의 이만큼부터 줄인다 (1 이면 줄이지 않는다. 두 손 쥐기만 SOFT_REACH 를 쓴다)
  const reach = a + b, soft = reach * softAt;
  let D = ST.length();
  if (softAt < 1 && D > soft) D = soft + (reach - soft) * (1 - Math.exp(-(D - soft) / (reach - soft)));
  const d = THREE.MathUtils.clamp(D, Math.abs(a - b) + 1e-4, reach - 1e-4);
  ST.normalize();
  const perp = pole.clone().applyQuaternion(sh.parent.getWorldQuaternion(qA));
  perp.addScaledVector(ST, -perp.dot(ST)).normalize();
  if (natural) {
    // 손목에서 손의 +Y(팔 쪽) 방향으로 아래팔 길이만큼 간 곳이 팔꿈치가 있으면 가장 좋은 자리
    const want = V(0, 1, 0).applyQuaternion(handQ).multiplyScalar(b).addScaledVector(ST, d);
    want.addScaledVector(ST, -want.dot(ST));
    // 몸 바깥쪽(pole)과 섞어, 팔꿈치가 몸 안쪽으로 접히는 자세는 피한다
    if (want.lengthSq() > 1e-6) perp.multiplyScalar(0.35).addScaledVector(want.normalize(), 1).normalize();
    // 팔꿈치를 위로 치켜들지는 않는다: 굽는 방향에서 위쪽 성분은 버린다 (어깨~손목을 잇는 선보다 위로 올라가지 않게)
    const upW = V(0, 1, 0).applyQuaternion(sh.parent.getWorldQuaternion(qA));
    const lift = perp.dot(upW);
    if (lift > 0) {
      perp.addScaledVector(upW, -lift * 1.15);
      perp.addScaledVector(ST, -perp.dot(ST));
      if (perp.lengthSq() < 1e-4) perp.copy(pole).applyQuaternion(sh.parent.getWorldQuaternion(qA)).addScaledVector(ST, -perp.dot(ST));
      perp.normalize();
    }
  }
  const cosA = (a * a + d * d - b * b) / (2 * a * d);
  const sinA = Math.sqrt(1 - cosA * cosA);
  const u1 = ST.clone().multiplyScalar(cosA).addScaledVector(perp, sinA); // 어깨→팔꿈치
  const u2 = S.clone().addScaledVector(ST, d).sub(S.clone().addScaledVector(u1, a)).normalize(); // 팔꿈치→손목
  const Y1 = u1.negate();
  const Z1 = ST.multiplyScalar(sinA).addScaledVector(perp, -cosA); // 윗팔에 수직, 굽는 쪽
  const X = V().crossVectors(Y1, Z1);
  aimJoint(sh, X, Y1, Z1, w);
  const Y2 = u2.negate();
  aimJoint(el, X, Y2, V().crossVectors(X, Y2), w);
  blendWorld(hand, handQ, w);
}
// 도구 위의 검사 점(소켓 공간, 굵기 포함): 부품마다 가장 긴 축을 따라 5점. 도구를 처음 볼 때 한 번 잰다
function toolProbes(sock) {
  const tool = sock.children[0];
  if (!tool) return [];
  if (tool.userData.probes) return tool.userData.probes;
  sock.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(sock.matrixWorld).invert();
  const sc = sock.getWorldScale(V()).x;
  const out = [];
  tool.traverse((m) => {
    if (!m.isMesh || m.userData.isOutline || m.parent?.name === '찌') return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox;
    const size = b.getSize(V());
    const c = b.getCenter(V());
    const ax = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z';
    const [o1, o2] = ['x', 'y', 'z'].filter((a) => a !== ax);
    const rad = (Math.min(size[o1], size[o2]) / 2) * (m.getWorldScale(V()).x / sc);
    for (let n = 0; n <= 4; n++) {
      const p = c.clone();
      p[ax] = b.min[ax] + (size[ax] * n) / 4;
      out.push({ p: p.applyMatrix4(m.matrixWorld).applyMatrix4(inv), rad });
    }
  });
  return (tool.userData.probes = out);
}

// 도구를 몸 밖으로 (P = 쥔 곳, Q = 방향, fwd = 몸통이 바라보는 쪽):
//  - 손 가까운 점(주먹·자루 끝)이 박혔으면 도구째 '앞으로' 빼낸다. 가장 가까운 바깥쪽으로 밀면 몸 중심선 뒤에 있던 손은
//    등 뒤로 밀려나, 프레임에 따라 손이 몸 앞뒤를 오가며 튄다. 앞으로만 빼면 자세가 조금 바뀔 때 결과도 조금만 바뀐다.
//  - 손에서 먼 점(날·낚싯대 끝)이 박혔으면 쥔 곳을 축으로 도구를 돌려 뺀다.
const TOOL_MARGIN = 0.014; // 몸 부피는 옷 겉면보다 안쪽이라, 도구는 그만큼 더 띄운다
// 쥔 곳에서 이 거리 안이면 '손 가까운 점'(주먹과 그 바로 옆 자루). 이보다 먼 자루·머리 부분이 박히면 도구를 돌려 뺀다.
// (넓게 잡으면 머리 옆을 지나는 자루 때문에 두 손이 통째로 앞으로 밀려나 팔이 일자로 뻗는다)
const NEAR = 0.07;
// 손보다 뒤쪽(자루 끝, 소켓 -Z)은 멀어도 '손 가까운 점'으로 친다: 도구를 앞으로 뻗으면 자루 끝이 가슴 쪽을 향하는데,
// 이걸 돌려서 빼면 도구 머리가 아래로 처져 지팡이를 짚은 꼴이 된다. 자루 끝은 도구째 앞으로 밀어 뺀다
const isFar = (s) => !s.hand && s.p.z > 0 && s.p.length() > NEAR;
const hitT = { depth: 0, n: V() };
const rT = V(), pT = V(), bn = V();
const qT = new THREE.Quaternion();
function clearTool(colliders, probes, P, Q, scale, fwd, right) {
  // 1) 먼 점: 쥔 곳을 축으로 도구 끝을 '위→앞'으로 넘기며 처음 빠져나오는 각을 찾는다 (늘 같은 쪽으로 돌려야 튀지 않는다).
  //    머리가 커서 도끼·낚싯대를 어깨 너머로 젖히면 머리 속을 지나가므로, 젖힐 수 있는 데까지만 젖힌 자세가 된다
  const Q0 = qT.copy(Q);
  const blocked = (ang) => {
    Q.copy(Q0).premultiply(qR.setFromAxisAngle(right, ang));
    for (const s of probes) {
      if (!isFar(s)) continue;
      rT.copy(s.p).multiplyScalar(scale).applyQuaternion(Q);
      if (pointHit(colliders, pT.copy(P).add(rT), (s.rad + TOOL_MARGIN) * scale, hitT) > 0.0005 * scale) return true;
    }
    return false;
  };
  if (blocked(0)) {
    let lo = 0, hi = 0;
    for (let a = 0.12; a <= 2.8; a += 0.12) {
      if (!blocked(a)) { hi = a; break; }
      lo = a;
    }
    if (hi) {
      for (let n = 0; n < 6; n++) {
        const mid = (lo + hi) / 2;
        if (blocked(mid)) lo = mid; else hi = mid;
      }
    }
    Q.copy(Q0).premultiply(qR.setFromAxisAngle(right, hi));
  } else Q.copy(Q0);
  // 2) 손 가까운 점: 도구째 앞으로
  let shift = 0;
  for (const s of probes) {
    if (isFar(s)) continue;
    rT.copy(s.p).multiplyScalar(scale).applyQuaternion(Q).add(P);
    const rad = (s.rad + (s.hand ? 0 : TOOL_MARGIN)) * scale;
    if (pointHit(colliders, pT.copy(rT).addScaledVector(fwd, shift), rad, hitT) <= 0) continue;
    let lo = shift, hi = shift + 0.3 * scale;
    for (let n = 0; n < 9; n++) {
      const mid = (lo + hi) / 2;
      if (pointHit(colliders, pT.copy(rT).addScaledVector(fwd, mid), rad, hitT) > 0) lo = mid; else hi = mid;
    }
    shift = hi;
  }
  P.addScaledVector(fwd, shift);
}
const qR = new THREE.Quaternion();

const ARM_JOINTS = ['shoulderR', 'elbowR', 'handR', 'shoulderL', 'elbowL', 'handL'];
// 자루를 쥔 손의 방향: 도구 축(손의 +Z)은 그대로 두고, 손이 뻗은 쪽(손의 -Y)이 팔이 오는 방향과 가장 가깝도록
// 자루 둘레로 손을 돌린다 → 손목이 덜 꺾이고 주먹이 자루를 자연스럽게 감싼다
// side: 그 팔이 몸 바깥에서 안쪽으로 들어오는 방향. 어깨에서 곧장 오는 방향보다 이쪽을 더 따르게 해,
// 손이 자루 뒤(반대편 팔이 있는 자리)가 아니라 자기 쪽 옆에서 자루를 감싸게 한다
// prev: 앞 장면에 쓴 손등 쪽(-y, 월드). 자루가 팔이 오는 쪽과 거의 나란해지면 남는 길이가 짧아 방향이 한 장면 만에 뒤집히므로
// (대검을 휘두르고 평소 자세로 돌아올 때 왼손이 휙 돈다) 앞 장면 방향을 조금 섞어 짧을 때는 그쪽을 따르게 한다. 길 때는 거의 영향이 없다
function gripQuat(axis, from, to, up, side, prev = null) {
  const y = to.clone().sub(from).normalize().multiplyScalar(0.45).addScaledVector(side, 0.9);
  y.addScaledVector(axis, -y.dot(axis));
  if (prev) { y.addScaledVector(prev, -0.5); y.addScaledVector(axis, -y.dot(axis)); }
  if (y.lengthSq() < 1e-4) y.copy(up).addScaledVector(axis, -up.dot(axis));
  y.normalize().negate();
  return new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(V().crossVectors(y, axis), y, axis));
}

// 손목 펴기: 손이 뻗은 쪽(손의 -Y)과 아래팔 방향 f 사이가 max 보다 크게 꺾였으면, 넘친 만큼 손을 팔 쪽으로 되돌린다.
// 자루가 팔과 거의 나란할 때(내리친 직후 등) 주먹을 자루에 딱 맞추면 손목이 직각으로 꺾이므로,
// 주먹이 자루를 비스듬히 쥐는 것으로 나눠 갖는다 (도구 방향은 그대로: 오른손은 소켓을 반대로 돌려 맞춘다)
// 손목은 거의 꺾지 않는다: 주먹이 아래팔과 한 줄로 이어지고(위로도 아래로도 꺾이지 않음), 도구가 그 주먹을 비스듬히 지나간다.
// 손목을 꺾어 주먹을 자루에 직각으로 맞추면, 팔을 앞으로 뻗었을 때 손목이 봉긋 솟고 손이 자루를 위에서 누르는 꼴이 된다
const WRIST_MAX = 0.1;
// 밀어내기(몸에 박힌 칼·주먹을 밀어냄)를 켜고 끌 때 걸리는 시간 (초): 밀어내지 않는 자세(대검 평소 자세·3타 등)와 오갈 때 손이 툭 튀지 않게
const PUSH_IN = 0.16, PUSH_OUT = 0.3;
const PUSH_FOLLOW = 30;
const DRAG_LIFT = 0.3; // 몸이 이만큼 뜨면 칼끝 끌기를 다 푼다 (점프·더블 점프)
const SOCK_PULL = 4; // 두 손 쥐기에서 손 안의 칼 각도를 들고 다니는 각도로 당기는 빠르기 (1/초) // 밀어낼 양이 바뀔 때 따라가는 빠르기 (1/초)
function easeWrist(q, f, max = WRIST_MAX) {
  const down = V(0, -1, 0).applyQuaternion(q);
  const ang = down.angleTo(f);
  if (ang <= max) return q;
  const n = V().crossVectors(down, f);
  if (n.lengthSq() < 1e-8) return q;
  return q.premultiply(qR.setFromAxisAngle(n.normalize(), ang - max));
}

// dt: 밀어낸 정도를 프레임 사이에 부드럽게 잇는 데 쓴다
// aim: 액션이 직접 정한 쥘 자리와 도구 방향 { pos, dir } (몸통 기준). 없으면 오른팔 애니메이션이 정한 자세를 쓴다
// tip: 손에서 칼끝까지 (대검). 주면 휘두르다가 칼끝이 땅 밑으로 내려가지 않게 한다
function twoHandGrip(rig, y, w, dt, aim, tip) {
  const torso = rig.shoulderL.parent;
  const sock = rig.rightSocket;
  const scale = rig.shoulderL.getWorldScale(V()).x;
  const T = torso.getWorldPosition(V());
  const torsoQ = torso.getWorldQuaternion(new THREE.Quaternion());
  // 애니메이션이 정한 도구 자세
  const Q0 = sock.getWorldQuaternion(new THREE.Quaternion());
  const P = sock.getWorldPosition(V());
  const P0 = P.clone();
  const L0 = rig.leftSocket.getWorldPosition(V());
  const handL0 = rig.handL.getWorldQuaternion(new THREE.Quaternion());
  const Q = Q0.clone();
  const grip2 = () => V(0, 0, y * scale).applyQuaternion(Q).add(P); // 왼손이 쥘 자리
  const SR = rig.shoulderR.getWorldPosition(V()), SL = rig.shoulderL.getWorldPosition(V());
  const up = V(0, 1, 0).applyQuaternion(torsoQ);
  // 각 팔이 자루로 들어오는 방향: 오른팔은 오른쪽에서 안쪽으로, 왼팔은 왼쪽 아래에서 안쪽 위로 (팔꿈치가 아래에 있으므로)
  const inward = { R: V(1, 0, 0).applyQuaternion(torsoQ), L: V(-1, 0.35, 0).normalize().applyQuaternion(torsoQ) };
  let toolAxis = null; // 칼날 방향 (Q 기준): 밀어내기로 Q 가 돌아도 실제 칼 방향을 다시 구한다
  if (aim) {
    // 1') 액션이 정한 자리·방향 그대로 (몸통을 틀면 함께 돈다). 오른손도 팔이 오는 쪽에 맞춰 자루를 감싼다
    // aim.body: 자리·방향을 몸통이 아니라 발밑(캐릭터 전체, 허리를 틀거나 숙이기 전) 기준으로. 허리를 틀면 손은 그대로 있고 어깨가 손 쪽으로 다가간다
    // aim.foot: 자리는 몸통(가슴) 기준점에서 재되 방향은 발밑 기준으로. 허리를 빠르게 풀 때 몸통이 목표 자세를 늦게 따라가도
    // 칼은 발밑 기준으로 적은 방향을 그대로 지킨다 (대검 찌르기: 늦게 도는 몸통을 따라 칼끝이 옆으로 쏠렸다 돌아오지 않게)
    const frame = aim.body ? rig.pelvis.parent : torso;
    const frameQ = aim.body || aim.foot ? rig.pelvis.parent.getWorldQuaternion(new THREE.Quaternion()) : torsoQ;
    if (aim.foot) P.copy(V(...aim.pos).multiplyScalar(scale).applyQuaternion(frameQ).add(T));
    else P.copy(frame.localToWorld(V(...aim.pos)));
    const axisW = V(...aim.dir).normalize().applyQuaternion(frameQ);
    // aim.sideR: 오른손이 자루로 들어오는 방향을 직접 정한다 (aim 과 같은 기준). 대검 평소 자세는 아래로: 팔을 늘어뜨린 채 주먹이 자루를 위에서 감싼다
    const sideR = aim.sideR ? V(...aim.sideR).normalize().applyQuaternion(frameQ) : inward.R;
    Q.copy(gripQuat(axisW, SR, P, up, sideR)).multiply(sock.quaternion);
    toolAxis = axisW.clone().applyQuaternion(Q.clone().invert());
    // twist: 도구를 자루 둘레로 더 돌린다 (삽날을 눕혀 흙을 뜰 때)
    if (aim.twist) Q.premultiply(new THREE.Quaternion().setFromAxisAngle(axisW, aim.twist));
  } else {
    // 1) 두 손 사이가 몸 한가운데 오도록 옆으로 옮긴다
    const mid = torso.worldToLocal(P.clone().add(grip2()).multiplyScalar(0.5));
    P.add(torso.localToWorld(V(-mid.x + 0.035, 0, 0)).sub(T)); // 한가운데보다 살짝 왼쪽: 도구를 쥔 오른팔이 가슴을 덜 가로지른다
  }
  // 2) 팔이 안 닿으면 가슴 앞으로 당긴다 (닿는 데까지만: 이분법으로 찾아 조금씩 변한다)
  const reach = 0.196 * scale;
  // aim.reachR·reachL: 오른손·왼손이 닿는 거리를 따로 (주먹을 아래로 늘어뜨려 쥐면 팔을 곧게 편 만큼 더 멀리 닿는다 · 대검 평소 자세)
  const reachR = (aim?.reachR ?? 0.196) * scale;
  const far = (p0) => Math.max(SR.distanceTo(p0) - reachR, SL.distanceTo(V(0, 0, y * scale).applyQuaternion(Q).add(p0)) - (aim?.reachL ?? 0.196) * scale);
  if (far(P) > 0) {
    const chest = torso.localToWorld(V(0, rig.shoulderL.position.y - 0.04, 0.13));
    const pull = chest.sub(P.clone().add(grip2()).multiplyScalar(0.5));
    let lo = 0, hi = 1;
    for (let n = 0; n < 10; n++) {
      const f = (lo + hi) / 2;
      if (far(P.clone().addScaledVector(pull, f)) > 0) lo = f; else hi = f;
    }
    P.addScaledVector(pull, hi);
  }
  // 3) 도구와 두 주먹이 몸·머리에 박히면 밀어낸다. 밀어낸 양(몸통 기준)은 부드럽게 따라가게 해 프레임 사이에 튀지 않는다
  // aim.free: 손으로 맞춘 자세라 밀어내지 않는다 (대검 평소 자세: 칼이 엉덩이 옆을 스치면 밀어내기가 칼을 뒤집어 버린다)
  if (rig.colliders && !aim?.free) {
    const tool = sock.children[0];
    const probes = (tool.userData.probes2 ??= [...toolProbes(sock).filter((q) => q.p.z > y - 0.005), { p: V(), rad: 0.03, hand: true }, { p: V(0, 0, y), rad: 0.03, hand: true }]);
    const P1 = P.clone();
    const Q1 = Q.clone();
    const fwd = V(0, 0, 1).applyQuaternion(torsoQ);
    const body = rig.toolColliders ?? rig.colliders; // toolColliders 는 colliders 를 모두 품는다 (villager.js)
    holdBody(body, () => {
      clearTool(body, probes, P1, Q1, scale, fwd, V(1, 0, 0).applyQuaternion(torsoQ));
      // 도구는 안 박혀도 그 자리를 쥐려고 뻗은 아래팔이 가슴·배를 가로지를 수 있다: 쥐어 보고 박힌 만큼 도구를 더 민다
      const joints = ARM_JOINTS.map((k) => rig[k]);
      const saved = joints.map((j) => j.quaternion.clone());
      for (let it = 0; it < 6; it++) {
        const hq = Q1.clone().multiply(qA.copy(sock.quaternion).invert());
        armIK(rig, 'R', P1, hq, 1);
        armIK(rig, 'L', sock.localToWorld(V(0, 0, y)), hq, 1);
        const d = forearmHit(rig, bn);
        joints.forEach((j, n) => j.quaternion.copy(saved[n]));
        torso.updateMatrixWorld(true);
        if (d < 0.001 * scale) break;
        P1.addScaledVector(fwd, d * 1.05);
      }
    });
    const inv = torsoQ.clone().invert();
    const dp = P1.sub(P).applyQuaternion(inv).divideScalar(scale);
    const dq = inv.clone().multiply(Q1.multiply(Q.clone().invert())).multiply(torsoQ);
    rig.pushOut = null;
    const st = (rig.toolFix ??= { dp: dp.clone(), dq: dq.clone() });
    // 더 밀어내야 할 때는 바로(박힌 채로 한두 장 지나가지 않게), 덜 밀어도 될 때는 천천히 돌아온다
    const more = dp.lengthSq() > st.dp.lengthSq() || Math.abs(dq.w) < Math.abs(st.dq.w);
    // (돌려 놓은 각은 빨리 푼다: 젖힐 때 머리를 피하느라 돌린 각이 타격 순간까지 남으면 몽둥이 끝이 아래로 끌려 처진다)
    const a = 1 - Math.exp(-(more ? 90 : 45) * dt);
    const aq = 1 - Math.exp(-(more ? 90 : 70) * dt);
    st.dp.lerp(dp, a);
    st.dq.slerp(dq, aq);
    // 밀어내지 않던 자세(aim.free: 대검 평소 자세·3타 등)에서 밀어내는 자세로 막 바뀌었으면, 그때 보이던 만큼에서 몇 장면에 걸쳐 들어간다:
    // 한 번에 다 밀면 공격을 시작하는 첫 장면에 손과 칼이 8cm 넘게 툭 튄다
    // (S자로: 천천히 시작해 빨라졌다 천천히 끝난다. 처음이 가장 빠르게 따라가면 그 순간이 툭 차인 것처럼 보인다)
    const mix = (rig.pushMix ??= { dp: rig.pushShown?.dp.clone() ?? V(), dq: rig.pushShown?.dq.clone() ?? new THREE.Quaternion(), t: 0 });
    mix.t += dt;
    const mw = THREE.MathUtils.smootherstep(mix.t / PUSH_IN, 0, 1);
    let sp = mix.dp.clone().lerp(st.dp, mw), sq = mix.dq.clone().slerp(st.dq, mw);
    // 밀어낼 양은 칼이 몸에 닿는 점이 바뀔 때 한 장면에 0.5cm 넘게 바뀌기도 한다: 그대로 쓰면 팔꿈치가 툭 튄다.
    // 앞 장면에 보인 양에서 빠르게 따라가게 한다 (잠깐 덜 밀려도 눈에 띄지 않는다)
    if (rig.pushShown) {
      const f = 1 - Math.exp(-PUSH_FOLLOW * dt);
      sp = rig.pushShown.dp.clone().lerp(sp, f);
      sq = rig.pushShown.dq.clone().slerp(sq, f);
    }
    rig.pushShown = { dp: sp, dq: sq };
    P.add(sp.clone().multiplyScalar(scale).applyQuaternion(torsoQ));
    Q.premultiply(torsoQ.clone().multiply(sq).multiply(inv));
  } else if (rig.pushShown) {
    // 밀어내지 않는 자세로 바뀌어도 앞에서 밀어 둔 만큼을 한 번에 버리지 않는다:
    // 버리면 그만큼(10cm 넘게) 손과 칼이 한 장면에 툭 튄다 (2타 → 3타, 공격 → 평소 자세). 부드럽게 0으로 줄인다
    // (S자로 PUSH_OUT 초에 걸쳐 푼다: 바로 빠르게 풀기 시작하면 2타 → 3타 넘어가는 순간 팔꿈치가 툭 차인다)
    rig.toolFix = null;
    rig.pushMix = null;
    const st = (rig.pushOut ??= { dp: rig.pushShown.dp.clone(), dq: rig.pushShown.dq.clone(), t: 0 });
    st.t += dt;
    const k = 1 - THREE.MathUtils.smootherstep(st.t / PUSH_OUT, 0, 1);
    const sp = st.dp.clone().multiplyScalar(k), sq = new THREE.Quaternion().slerp(st.dq, k);
    rig.pushShown = { dp: sp, dq: sq };
    const inv = torsoQ.clone().invert();
    P.add(sp.clone().multiplyScalar(scale).applyQuaternion(torsoQ));
    Q.premultiply(torsoQ.clone().multiply(sq).multiply(inv));
    if (k <= 0) { rig.pushShown = null; rig.pushOut = null; }
  } else { rig.toolFix = null; rig.pushMix = null; }
  // 3') aim.drag: 칼끝(손에서 drag 만큼)을 늘 땅(발밑 높이)에 대어 질질 끌게. 손 자리가 다 정해진 뒤에 옆 방향은 두고 아래위 기울기만 고친다
  // 몸이 뜨면(점프·더블 점프) 뜬 만큼 끌기를 서서히 푼다: 그대로 두면 몸이 뜨는 순간 칼끝을 땅에 대려고 칼을 아래로 확 세우고,
  // 공중제비로 몸이 뒤집혀도 칼은 땅을 향하려 해 팔이 휙휙 돈다. 떠 있는 동안은 몸 기준 들기 자세(aim.dir)를 그대로 둔다
  const lift = rig.root.getWorldPosition(V()).y - rig.root.parent.getWorldPosition(V()).y;
  const dragW = aim?.drag ? 1 - THREE.MathUtils.smoothstep(lift, 0.02 * scale, DRAG_LIFT * scale) : 0;
  if (dragW > 0.001) {
    const ground = rig.root.parent.getWorldPosition(V()).y + 0.015 * scale;
    const dy = THREE.MathUtils.clamp((ground - P.y) / (aim.drag * scale), -0.99, 0.99);
    const cur = toolAxis.clone().applyQuaternion(Q);
    const h = V(cur.x, 0, cur.z).normalize().multiplyScalar(Math.sqrt(1 - dy * dy));
    Q.premultiply(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(cur, h.setY(dy)), dragW));
  } else if (tip && aim) liftTip();
  // 휘두르는 동안: 칼끝이 땅에 가까워지면 아래위 기울기만 들어 땅 위를 스쳐 지나가게 한다 (SOFT 안에서 부드럽게 꺾여 툭 멈추지 않는다)
  function liftTip() {
    const SOFT = 0.12;
    const low = THREE.MathUtils.clamp((rig.root.parent.getWorldPosition(V()).y + 0.015 * scale - P.y) / (tip * scale), -0.99, 0.9);
    const cur = toolAxis.clone().applyQuaternion(Q);
    const d = cur.y - low;
    if (d < SOFT) {
      const dy = low + (d > -SOFT ? (d + SOFT) ** 2 / (4 * SOFT) : 0);
      const h = V(cur.x, 0, cur.z).normalize().multiplyScalar(Math.sqrt(1 - dy * dy));
      Q.premultiply(new THREE.Quaternion().setFromUnitVectors(cur, h.setY(dy)));
    }
  }
  // 3'') 쥘 자리가 평소 자세 ↔ 동작 자세로 바뀐 직후: 바뀌기 직전에 보이던 자리(몸통 기준)에서 새 자리로 부드럽게 옮긴다
  // (팔꿈치가 굽는 쪽도 같이 섞는다: 평소 자세는 팔꿈치를 아래로, 휘두를 때는 바깥으로 굽혀서, 한 장면에 바꾸면 팔이 휙 돈다)
  let easeK = 1, easePole = null;
  {
    const inv = torsoQ.clone().invert();
    const e = rig.gripEase;
    if (e) {
      e.t += dt;
      const k = (easeK = THREE.MathUtils.smoothstep(e.t / e.dur, 0, 1));
      easePole = e.from.pole;
      P.copy(V(...e.from.p).multiplyScalar(scale).applyQuaternion(torsoQ).add(T).lerp(P, k));
      // 처음 목표(to)까지 섞고, 그 뒤 목표가 움직인 만큼은 따로 얹는다: 곧장 섞으면 둘이 거의 반대일 때 도중에 짧은 쪽이 바뀌어 칼이 한 장면에 뒤집힌다
      const goal = inv.clone().multiply(Q);
      if (e.turn) {
        // 스킬로 넘어갈 때 (대검 3타 → 찌르기): 칼을 몸 앞으로 돌려 옮긴다. 가장 짧은 길로 곧장 돌리면 칼이 땅속이나 몸을 지난다
        // 방향각(왼쪽 120도에서 끊어, 늘 앞을 지나게) · 높이각 · 날의 기울기를 따로 섞는다
        const at = (v) => { const y = Math.atan2(v.x, v.z); return y > 2.1 ? y - Math.PI * 2 : y; };
        const f = toolAxis.clone().applyQuaternion(e.from.q), g = toolAxis.clone().applyQuaternion(goal);
        const yaw = THREE.MathUtils.lerp(at(f), at(g), k), el = Math.asin(THREE.MathUtils.lerp(f.y, g.y, k));
        const want = V(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
        const point = (q, v) => {
          const turn = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw - at(v));
          return new THREE.Quaternion().setFromUnitVectors(v.clone().applyQuaternion(turn), want).multiply(turn).multiply(q);
        };
        const base = point(e.from.q, f), rest = point(goal, g).multiply(base.clone().invert());
        const roll = 2 * Math.atan2(V(rest.x, rest.y, rest.z).dot(want), rest.w) - (e.roll ?? 0);
        e.roll = (e.roll ?? 0) + Math.atan2(Math.sin(roll), Math.cos(roll)); // 앞 장면에서 돌던 쪽으로 이어서
        Q.copy(torsoQ).multiply(rest.setFromAxisAngle(want, e.roll * k)).multiply(base);
      } else {
        e.to ??= goal.clone();
        const moved = new THREE.Quaternion().slerp(goal.multiply(e.to.clone().invert()), k);
        Q.copy(torsoQ).multiply(moved).multiply(e.from.q.clone().slerp(e.to, k));
      }
      if (k >= 1) rig.gripEase = null;
      if (e.turn && tip && aim && dragW <= 0.001) liftTip();
    }
    rig.gripShown = { p: P.clone().sub(T).applyQuaternion(inv).divideScalar(scale).toArray(), q: inv.multiply(Q), pole: {} };
  }
  // 4) 두 팔을 뻗어 쥔다. 도구는 오른손에 붙어 있으므로 왼손은 오른손이 실제로 간 곳의 자루를 쥔다
  // 쥐는 중·놓는 중(w < 1)에는 관절 각도를 섞지 않고 '손이 갈 자리'를 섞는다: 애니메이션만의 손 자리 → 쥘 자리.
  // (각도를 섞으면 두 자세가 많이 다를 때 중간에서 팔이 휙 뒤집히며 손이 튄다)
  // 팔꿈치 방향만 처음에 잠깐 섞어 준다. 꺾이지 않는 곡선으로: min(1, w × 5) 처럼 w = 0.2 에서 꺾이면
  // 놓는 도중 그 순간에 섞는 빠르기가 갑자기 바뀌어 팔이 툭 튄다
  const wq = 1 - (1 - Math.min(1, w / 0.3)) ** 2;
  // 놓는 동안(w < 0.97)에는 처음 고른 쪽으로 끝까지 돈다: 장면마다 짧은 쪽을 새로 고르면 두 자세가 거의 반대일 때 도중에 쪽이 바뀌어 도구가 한 장면에 뒤집힌다
  const gap = Q0.clone().invert().multiply(Q);
  if (w < 0.97 && rig.gripGap ? gap.dot(rig.gripGap) < 0 : gap.w < 0) gap.set(-gap.x, -gap.y, -gap.z, -gap.w);
  rig.gripGap = gap.clone();
  const turned = 2 * Math.acos(THREE.MathUtils.clamp(gap.w, -1, 1)); // 0 ~ 360도
  const Qw = turned < 1e-4 ? Q0.clone() : Q0.clone().multiply(gap.setFromAxisAngle(V(gap.x, gap.y, gap.z).normalize(), turned * w));
  // 쥐러 가는 길·놓고 돌아오는 길은 몸 앞으로 둥글게 돌아간다: 옆구리 옆의 손과 가슴 앞의 쥘 자리를 곧장 이으면 손이 배를 뚫고 지나간다
  const arc = V(0, 0, 1).applyQuaternion(torsoQ).multiplyScalar(0.07 * scale * Math.sin(Math.PI * w));
  const Pw = P0.lerp(P, w).add(arc);
  // 손목 펴기: 일단 쥐어 보고, 실제 아래팔(팔꿈치→손목) 방향에 견줘 손목이 한계보다 꺾였으면 주먹을 팔 쪽으로 되돌려 다시 쥔다.
  // 쥐기가 풀려 갈수록(w → 0) 한계를 풀어, 애니메이션 자세로 넘어갈 때 손이 튀지 않게 한다
  const limit = WRIST_MAX + (1 - w) * 0.4;
  // aim.pole: 액션이 팔꿈치가 향할 쪽을 바꿀 수 있다 (몸통 기준). 없으면 기본 방향
  const pole = (s) => {
    let v = aim?.pole?.[s] ? V(...aim.pole[s]).normalize() : GRIP_POLE[s].clone();
    if (easePole?.[s]) v = easePole[s].clone().lerp(v, easeK).normalize();
    if (rig.gripShown) rig.gripShown.pole[s] = v;
    return v;
  };
  // aim.reach: 팔을 이만큼까지 곧게 편다 (SOFT_REACH 대신. 대검 찌르기: 다 뻗은 때 팔을 쭉 편다)
  const softAt = aim?.reach ?? SOFT_REACH;
  const hold = (s, target, hq) => {
    armIK(rig, s, target, hq, wq, pole(s), false, softAt);
    // 주먹을 되돌리면 손목 자리가 조금 옮겨져 아래팔 방향도 달라지므로 몇 번 되풀이해 맞춘다
    for (let n = 0; n < 3; n++) {
      const f = rig[`hand${s}`].getWorldPosition(V()).sub(rig[`elbow${s}`].getWorldPosition(V())).normalize();
      const w0 = hq.w, x0 = hq.x;
      easeWrist(hq, f, limit);
      if (hq.w === w0 && hq.x === x0) break;
      armIK(rig, s, target, hq, 1, pole(s), false, softAt);
    }
    return hq;
  };
  // 오른손: 주먹을 되돌린 만큼 소켓을 반대로 돌려 도구 방향은 지킨다
  // 손 안의 칼 각도는 앞 장면에 쥐었던 각도에서 이어 가고, 들고 다니는 각도 쪽으로는 천천히만 당긴다.
  // 매 장면 들고 다니는 각도에서 새로 시작하면 손목이 170도 가까이 꺾인 자세에서 펴게 되는데, 거의 반대로 꺾인 손목은
  // 어느 쪽으로 돌려 펼지가 아주 불안정해 자세가 조금만 바뀌어도 손이 칼자루 둘레로 한 장면에 60도씩 휙 돈다
  const inHand = rig.sockPrevR ? rig.sockPrevR.clone().slerp(sock.quaternion, 1 - Math.exp(-SOCK_PULL * dt)) : sock.quaternion.clone();
  hold('R', Pw, Qw.clone().multiply(inHand.invert()));
  // 놓는 중(w < 0.3)에는 손이 쥔 방향까지 다 돌지 않는다(wq): 실제 손 방향에서 재야 도구가 Qw 를 그대로 따라간다 (어긋나면 다 놓는 순간 도구가 툭 튄다)
  sock.quaternion.copy(rig.handR.getWorldQuaternion(qA)).invert().multiply(Qw);
  sock.updateMatrixWorld(true);
  rig.sockPrevR = sock.quaternion.clone();
  // 왼손은 오른손 방향을 그대로 베끼지 않고, 왼팔이 오는 쪽에 맞춰 자루를 감싼다
  const gL = sock.localToWorld(V(0, 0, y));
  // 왼손 손등 쪽은 몸통 기준으로 기억해 다음 장면에 쓴다 (몸이 돌아도 따라 돈다)
  const prevY = rig.gripYL ? V(...rig.gripYL).applyQuaternion(torsoQ) : null;
  // aim.sideL: 왼팔이 자루로 들어오는 방향을 동작이 정한다 (sideR 과 같은 기준, sideLW 만큼 섞는다). 기본 방향(몸통 기준 오른쪽 위)과
  // 칼이 거의 나란해지는 자세(몸을 왼쪽으로 크게 튼 채 칼을 정면으로 겨눔 · 대검 찌르기)에서는 감쌀 방향이 정해지지 않아 왼손이 휙 돈다
  let sideL = inward.L;
  if (aim?.sideL) {
    const fq = aim.body || aim.foot ? rig.pelvis.parent.getWorldQuaternion(new THREE.Quaternion()) : torsoQ;
    sideL = inward.L.clone().lerp(V(...aim.sideL).normalize().applyQuaternion(fq), aim.sideLW ?? 1).normalize();
  }
  const qL = gripQuat(V(0, 0, 1).applyQuaternion(sock.getWorldQuaternion(qA)), SL, gL, up, sideL, prevY);
  rig.gripYL = V(0, 1, 0).applyQuaternion(qL).applyQuaternion(torsoQ.clone().invert()).toArray();
  // 왼손도 앞 장면에 칼에 대해 쥐었던 방향을 이어 가고, 새로 감싸 쥐는 방향(qL)으로는 천천히만 당긴다
  // (qL 은 손목이 120도 넘게 꺾인 방향이 되기도 해, 거기서 매 장면 새로 펴면 왼손이 한 장면에 30도씩 휙 돈다)
  const swQ = sock.getWorldQuaternion(new THREE.Quaternion());
  const qLs = rig.gripRelL ? swQ.clone().multiply(rig.gripRelL).slerp(qL, 1 - Math.exp(-SOCK_PULL * dt)) : qL;
  hold('L', L0.lerp(gL, w).addScaledVector(arc, 1 - w), handL0.slerp(qLs, w));
  rig.gripRelL = swQ.invert().multiply(rig.handL.getWorldQuaternion(new THREE.Quaternion()));
}

// ── 한 손 쥐기: 한손검처럼 오른손 하나로 휘두르는 동작 ──
// aim: { pos, dir, pole, wrist } 오른손이 쥘 자리, 칼이 뻗는 방향, 팔꿈치가 굽는 쪽 (몸통 기준), 손목을 꺾는 한계(없으면 WRIST_BEND). 왼손은 건드리지 않는다 (동작이 관절 값으로 정한다)
// w: 0 → 1 로 애니메이션 자세에서 쥘 자리로 섞는 비율. 손 자리를 섞어야 두 자세가 많이 달라도 팔이 휙 뒤집히지 않는다
// 주먹과 칼 사이 각도는 평소 들고 다닐 때(소켓의 carry 각) 그대로 둔다: 칼이 손 안에서 돌지 않고, 칼을 겨누는 방향은 손목을 꺾어 맞춘다.
// (주먹을 아래팔과 한 줄로 펴고 칼만 손 안에서 돌려 맞추면, 칼이 주먹을 가로지르지 않고 손끝에서 뻗어 나온 것처럼 보인다)
// 그래서 찌르기처럼 아래팔과 칼이 같은 쪽을 향하면 손목이 새끼손가락 쪽으로 크게 꺾인다
const WRIST_BEND = 1.3; // 이보다 더 꺾어야 하면 넘친 만큼만 주먹을 팔 쪽으로 되돌린다 (칼끝도 그만큼 덜 겨눠진다)
// s: 쥐는 손 ('R' 오른손 · 'L' 왼손: 나무 쌍검 왼손 베기). 왼손이면 aim 은 왼쪽으로 뒤집어 둔 값이고, 기억해 두는 값은 따로(…L)
// 한 손 쥐는 정도(rig.oneHandW…)를 w 쪽으로. 쥘 때(twice)는 두 번 걸러 S자로 쥔다: 한 번만 거르면 첫 장면에 28% 를 한꺼번에 쥐어
// 서 있다가 첫 타를 칠 때 손이 한 장면에 25도 넘게 휙 돈다 (두 손 쥐기를 놓을 때와 같은 까닭). 놓을 때는 한 번만
function gripTo(rig, sx, w, rate, twice, dt) {
  const k = 1 - Math.exp(-rate * dt);
  const cur = rig[`oneHandW${sx}`] ?? 0;
  const mid = rig[`oneHandW1${sx}`] = twice && w > cur ? (rig[`oneHandW1${sx}`] ?? cur) + (w - (rig[`oneHandW1${sx}`] ?? cur)) * k : w;
  return cur + (mid - cur) * k;
}
// soft: 팔 길이의 이만큼부터 뻗는 길이를 부드럽게 줄인다 (armIK softAt. 1 이면 그대로: 나무 쌍검만 EQUIPMENT.softReach 로 켠다)
function oneHandGrip(rig, w, aim, s = 'R', soft = 1) {
  if (aim.soft != null) soft = aim.soft; // 동작이 정한 팔 펴기 한계 (쌍검 X 자 베기: 끝까지 쭉 편다)
  const torso = rig.shoulderR.parent;
  const sock = s === 'R' ? rig.rightSocket : rig.leftSocket;
  const shoulder = rig[`shoulder${s}`], elbow = rig[`elbow${s}`], hand = rig[`hand${s}`];
  const sx = s === 'R' ? '' : 'L'; // 기억해 두는 값 이름 끝 (오른손은 원래 이름 그대로)
  // tilt: 손 안의 칼 각도를 평소 들고 다니는 각도에서 이만큼 더 앞으로 기울여 쥔다 (찌르기: 손목을 덜 꺾고 칼을 앞으로 겨누게)
  if (aim.tilt) { sock.rotation.x += aim.tilt * w; sock.updateMatrixWorld(true); }
  const torsoQ = torso.getWorldQuaternion(new THREE.Quaternion());
  const SR = shoulder.getWorldPosition(V());
  // body: 방향들이 몸통이 아니라 몸이 서 있는 방향(골반 위 root, 허리를 틀거나 숙이기 전) 기준이고, 손 자리는 지금 어깨에서 뻗은 벡터(arm)
  const frameQ = aim.body ? rig.pelvis.parent.getWorldQuaternion(new THREE.Quaternion()) : torsoQ;
  const P = aim.body
    ? V(...aim.arm).multiplyScalar(torso.getWorldScale(V()).x).applyQuaternion(frameQ).add(SR)
    : torso.localToWorld(V(...aim.pos));
  // level: 쥔 자리의 높이를 몸 기준(발밑 root)으로 고정한다. 상체를 숙여 어깨가 내려가도 손은 같은 높이로 곧게 나간다 (찌르기)
  if (aim.level != null) {
    const root = rig.pelvis.parent;
    const L = root.worldToLocal(P.clone());
    L.y += (aim.level - L.y) * (aim.levelW ?? 1);
    P.copy(root.localToWorld(L));
  }
  const up = V(0, 1, 0).applyQuaternion(torsoQ);
  // 칼(소켓)의 월드 회전 → 손 안의 칼 각도를 빼면 그 칼을 쥔 주먹의 회전
  // 칼 둘레로 주먹을 돌리는 각: 손가락 쪽이 어깨→손 방향(팔이 뻗은 쪽)에 가장 가깝게 → 손목이 가장 덜 꺾인다
  // 팔꿈치 방향을 정해 둔 동작(fixPole)은 실제 아래팔이 들어오는 쪽(그쪽으로 벌린 팔꿈치 → 손)에 맞춰 주먹을 돌린다
  const poleW = !aim.pole ? POLE[s].clone().applyQuaternion(torsoQ)
    : V(...aim.pole).normalize().applyQuaternion(aim.body ? frameQ : torsoQ);
  const from = aim.fixPole ? SR.clone().addScaledVector(poleW, 0.09 * torso.getWorldScale(V()).x) : SR;
  const axisW = V(...aim.dir).normalize().applyQuaternion(frameQ);
  const inHand = sock.quaternion.clone().invert(); // 손 안의 칼 각도를 빼는 회전
  // roll: 주먹(손가락 쪽)이 향할 쪽을 동작이 정한다 (몸 기준). 칼 둘레로 주먹을 그쪽으로 돌린다 → 손목이 그쪽으로 꺾인다
  const rollW = aim.roll ? V(...aim.roll).normalize().applyQuaternion(frameQ) : null;
  // 왼손: 같은 계산을 좌우로 뒤집은 자리(오른손 자리)에서 하고 나온 칼 방향을 다시 뒤집는다 (그냥 왼쪽 값으로 계산하면 주먹이 칼 둘레로 뒤집혀 쥔다)
  const nW = V(1, 0, 0).applyQuaternion(frameQ); // 몸의 좌우 축
  const refl = (v) => v.clone().addScaledVector(nW, -2 * v.dot(nW));
  // 주먹 회전 뒤집기: 몸 기준으로 옮겨 좌우(x)로 뒤집고 다시 세상으로 (세상 기준으로 양쪽에서 뒤집으면 몸이 정면·뒤를 볼 때만 맞고, 비스듬히 서면 칼을 거꾸로 쥔다)
  const frameInv = frameQ.clone().invert();
  const reflQ = (q) => { const l = frameInv.clone().multiply(q); return frameQ.clone().multiply(new THREE.Quaternion(l.x, -l.y, -l.z, l.w)); };
  // 앞 장면에 주먹을 돌린 쪽을 조금 섞는다 (몸통 기준으로 기억): 칼이 아래팔과 거의 나란해지는 순간 주먹이 칼 둘레로 한 장면에 반 바퀴 돌았다 (나무 쌍검 3타 왼손).
  // 두 손 쥐기의 prevY 와 같은 방법. 나란하지 않을 때는 거의 영향이 없게 작게
  const prevY = rig[`oneY${sx}`] ? V(...rig[`oneY${sx}`]).applyQuaternion(torsoQ).multiplyScalar(1) : null;
  let lastY = null;
  const grip = (axis, a, b, side) => {
    if (s === 'R') { const q = gripQuat(axis, a, b, up, side, prevY); lastY = V(0, 1, 0).applyQuaternion(q); return q; }
    const q = gripQuat(refl(axis), refl(a), refl(b), refl(up), refl(side), prevY && refl(prevY));
    lastY = refl(V(0, 1, 0).applyQuaternion(q));
    return reflQ(q);
  };
  const fist = (rollW ? grip(axisW, P, P, rollW) : grip(axisW, from, P, V())).multiply(inHand);
  const P0 = sock.getWorldPosition(V());
  const Q0 = hand.getWorldQuaternion(new THREE.Quaternion());
  // 쥐러 가는 길·놓는 길: 어깨 둘레로 돈다 (방향은 돌리고 거리는 고르게). 곧장 이으면 지름길이 어깨 쪽으로 파고들어
  // 팔꿈치가 확 굽었다가 다시 펴졌다 (서 있다가 첫 타를 칠 때 팔이 튕겼다)
  const d0 = P0.clone().sub(SR), d1 = P.clone().sub(SR);
  const l0 = d0.length(), l1 = d1.length();
  const Pw = l0 < 1e-6 || l1 < 1e-6 ? P0.lerp(P, w) : SR.clone().add(d0.divideScalar(l0).applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(d0, d1.divideScalar(l1)), w)).multiplyScalar(l0 + (l1 - l0) * w));
  const hq = Q0.clone().slerp(fist, w);
  const wq = 1 - (1 - Math.min(1, w / 0.3)) ** 2; // 꺾이지 않게 (두 손 쥐기와 같은 까닭)
  // 팔꿈치가 굽는 쪽: 동작이 정한 방향(aim.pole)을 바탕으로, 손목이 손등·손바닥 쪽으로 꺾이지 않는 자리를 고른다 (elbowPole)
  // armIK 는 팔꿈치 방향을 몸통 기준으로 받는다
  // fixPole: 팔꿈치를 동작이 정한 쪽에 그대로 둔다 (찌르기: 팔꿈치를 바깥으로 벌려야 칼끝이 수평으로 선다)
  // 쥐기 시작(w 가 작을 때)에는 팔꿈치가 애니메이션 자세의 팔꿈치 쪽에서 출발한다: 팔꿈치를 섞는 wq 는 w 보다 훨씬 빨리 1 이 되어
  // 손은 그대로인데 팔꿈치만 IK 쪽으로 한 장면 만에 3cm 휙 돌았다 (더블 점프 X 자를 시작할 때)
  const axA = hand.getWorldPosition(V()).sub(SR).normalize();
  const animPole = elbow.getWorldPosition(V()).sub(SR);
  animPole.addScaledVector(axA, -animPole.dot(axA));
  let poleUse = poleW;
  if (aim.fixPole) {
    // 정해 둔 굽는 쪽을 앞 장면 자리로 기억해 둔다: 다음 동작에서 팔꿈치 자리를 고를 때 여기서 이어지게 (한 장면 만에 튀지 않게)
    const ax = Pw.clone().sub(SR).normalize();
    rig[`elbowPrev${sx}`] = poleW.clone().addScaledVector(ax, -poleW.dot(ax)).normalize();
  } else poleUse = elbowPole(rig, Pw, hq, poleW, s);
  if (w < 1 && animPole.lengthSq() > 1e-8) poleUse = animPole.normalize().lerp(poleUse.clone().normalize(), w).normalize();
  soft = 1 - (1 - soft) * w; // 다 뻗은 길이 줄이기도 쥔 만큼만 (쥐기 시작하는 장면에 곧게 내린 팔이 한 번에 굽지 않게)
  const pole = poleUse.clone().applyQuaternion(torsoQ.clone().invert());
  armIK(rig, s, Pw, hq, wq, pole, false, soft);
  if (aim.fixPole && !rollW) {
    // 팔을 뻗어 본 뒤 실제 아래팔(팔꿈치 → 손목) 방향에 맞춰 주먹을 칼 둘레로 다시 돌리고 다시 뻗는다:
    // 짐작한 팔꿈치 자리로 돌린 주먹은 실제 아래팔과 어긋나, 손목이 필요 이상 꺾여 한계에 걸리고 칼끝이 비껴난다
    for (let n = 0; n < 2; n++) {
      const E = elbow.getWorldPosition(V());
      const Wp = hand.getWorldPosition(V());
      hq.copy(Q0).slerp(grip(axisW, E, Wp, V()).multiply(inHand), w);
      armIK(rig, s, Pw, hq, wq, pole, false, soft);
    }
  }
  // 손목 한계: 아래팔에 견줘 손목이 한계보다 꺾였으면 넘친 만큼만 주먹을 팔 쪽으로 되돌리고 다시 뻗는다.
  // 되풀이할 때마다 원래 쥐려던 주먹(want)에서 새로 계산한다: 돌린 각을 쌓아 가면, 다시 뻗어 여유가 생겨도 주먹이 돌아오지 않아 칼끝이 비껴난다
  const want = hq.clone();
  const limit = (aim.wrist ?? WRIST_BEND) + (1 - w) * 0.4; // aim.wrist: 동작이 정한 손목 한계 (찌르기는 더 꺾는다)
  for (let n = 0; n < 3; n++) {
    const f = hand.getWorldPosition(V()).sub(elbow.getWorldPosition(V())).normalize();
    const next = easeWrist(want.clone(), f, limit);
    if (next.angleTo(hq) < 1e-4) break;
    hq.copy(next);
    armIK(rig, s, Pw, hq, 1, pole, false, soft);
  }
  rig[`oneFist${sx}`] = hq.clone();
  // spin: 팔을 다 뻗은 뒤 칼만 주먹 속에서 칼 길이 축(소켓 z) 둘레로 이만큼 돌린다 (날이 베는 쪽을 향하게: 쌍검 X 자 베기).
  // 주먹째 돌리면 팔이 비틀려 반대로 꺾여 보였다
  if (aim.spin) { sock.rotateZ(aim.spin * w); sock.updateMatrixWorld(true); }
  rig[`oneY${sx}`] = lastY.applyQuaternion(torsoQ.clone().invert()).toArray();
}

// 한 손 쥐기의 팔꿈치 자리 고르기: 어깨와 손목 자리가 정해지면 팔꿈치는 둘을 잇는 축 둘레의 원 위 어디든 놓일 수 있다.
// 그중 아래팔이 주먹의 손등·손바닥 방향(손의 X축)으로 비껴 들어오지 않는 자리를 고른다 → 손목은 엄지·새끼 쪽으로만 꺾이고
// 손등 쪽으로 젖혀지거나 손바닥 쪽으로 접히지 않는다. 동작이 정한 굽는 쪽(poleW)과 앞 장면의 자리에서 크게 벗어나지 않게 해
// 팔꿈치가 한 장면 만에 뒤집히지 않게 하고, 팔꿈치를 위로 치켜드는 자리는 피한다. 돌려주는 값은 그 굽는 쪽(월드, 축에 수직)
const ELBOW_STEPS = 48;
function elbowPole(rig, grip, hq, poleW, s = 'R') {
  const sx = s === 'R' ? '' : 'L';
  const S = rig[`shoulder${s}`].getWorldPosition(V());
  const E0 = rig[`elbow${s}`].getWorldPosition(V());
  const a = S.distanceTo(E0);
  const b = E0.distanceTo(rig[`hand${s}`].getWorldPosition(V()));
  // 손목 자리 = 쥘 곳에서 손 안의 소켓 오프셋만큼 되돌린 곳 (armIK 와 같은 계산)
  const W = (s === 'R' ? rig.rightSocket : rig.leftSocket).position.clone().multiply(rig[`hand${s}`].getWorldScale(V())).applyQuaternion(hq).negate().add(grip);
  const ax = W.clone().sub(S);
  const d = THREE.MathUtils.clamp(ax.length(), Math.abs(a - b) + 1e-4, a + b - 1e-4);
  ax.normalize();
  const x = (a * a - b * b + d * d) / (2 * d);
  const rho = Math.sqrt(Math.max(0, a * a - x * x));
  const C = S.clone().addScaledVector(ax, x);
  const u = poleW.clone().addScaledVector(ax, -poleW.dot(ax));
  if (u.lengthSq() < 1e-6) u.set(0, -1, 0).addScaledVector(ax, ax.y);
  u.normalize();
  const v = V().crossVectors(ax, u);
  const hx = V(1, 0, 0).applyQuaternion(hq);
  const hd = V(0, -1, 0).applyQuaternion(hq);
  const up = V(0, 1, 0).applyQuaternion(rig.shoulderR.parent.getWorldQuaternion(new THREE.Quaternion()));
  const prev = rig[`elbowPrev${sx}`];
  const p = V(), E = V(), f = V();
  const dirAt = (t) => p.copy(u).multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t));
  const costAt = (t) => {
    dirAt(t);
    E.copy(C).addScaledVector(p, rho);
    f.copy(W).sub(E).normalize();
    const side = f.dot(hx); // 손등·손바닥 쪽으로 비껴 들어오는 정도
    let cost = side * side * 4 + (1 - f.dot(hd)) * 0.3 + (1 - Math.cos(t)) * 0.35;
    if (prev) cost += (1 - p.dot(prev)) * 0.6;
    const lift = p.dot(up) - 0.3;
    if (lift > 0) cost += lift * 2;
    return cost;
  };
  const step = (Math.PI * 2) / ELBOW_STEPS;
  let bi = 0, bestCost = Infinity;
  for (let i = 0; i < ELBOW_STEPS; i++) {
    const cost = costAt(i * step);
    if (cost < bestCost) { bestCost = cost; bi = i; }
  }
  // 칸(7.5도) 하나만 고르면 고른 칸이 바뀌는 장면마다 팔꿈치가 툭 튀어 떨려 보인다 (잠자리채 젖히기):
  // 양옆 칸과 포물선으로 이어 칸 사이의 가장 낮은 자리를 쓴다
  const c0 = costAt((bi - 1) * step), c2 = costAt((bi + 1) * step);
  const den = c0 - 2 * bestCost + c2;
  const off = den > 1e-9 ? THREE.MathUtils.clamp((c0 - c2) / (2 * den), -0.5, 0.5) : 0;
  const best = dirAt((bi + off) * step).clone();
  rig[`elbowPrev${sx}`] = best;
  return best;
}

// ── 팔 붙잡기: 동작이 시작될 때의 오른팔 자세(앞 장면의 최종 자세)를 그대로 붙잡고, 팔꿈치만 펴고(ext 0 → 1) 어깨만 몸통 위 방향 둘레로 돌린다(yaw).
// 손목·주먹은 손대지 않는다 → 칼은 아래팔을 따라 돌 뿐 손 안에서 꺾이지 않는다 (단검 2타: 1타를 벤 자세에서 팔꿈치를 펴며 되베기)
const IDENT = new THREE.Quaternion();
function holdArm(rig, hold) {
  if (!rig.armBase) rig.armBase = rig.armPrev ? rig.armPrev.map((q) => q.clone()) : null;
  const b = rig.armBase;
  if (!b) return;
  rig.shoulderR.quaternion.copy(b[0]).premultiply(qR.setFromAxisAngle(V(0, 1, 0), hold.yaw ?? 0));
  rig.elbowR.quaternion.copy(b[1]).slerp(IDENT, hold.ext ?? 0);
  rig.handR.quaternion.copy(b[2]);
  rig.shoulderR.updateMatrixWorld(true);
  rig.oneFist = rig.handR.getWorldQuaternion(new THREE.Quaternion()); // 손목 펴기(straightenWrists)가 이 주먹 방향을 지키게
}

// 동작을 도중에 끊고 넘어갈 때 (쌍검 기본 공격 ↔ 연속 베기 · 베다가 구르기·맞기): 직전에 보이던 팔 · 칼 자세에서 sec 초 동안 섞어 옮긴다 (안 섞으면 팔이 한 장면에 튄다).
// 몸 충돌 · 손목 보정까지 끝난 뒤에 부른다 (villager.js update)
const LINK_JOINTS = [...ARM_JOINTS, 'rightSocket', 'leftSocket'];
export function linkArms(rig, on, sec, dt, swap) { // swap: 두 손 무기를 바꾼 순간 (쥔 주먹의 방향은 섞지 않는다: 섞으면 새 무기가 앞 무기 방향에서 홱 돈다)
  if (!on) rig.armLink = null; // 섞지는 않아도 보인 자세는 적어 둔다: 두 손 무기에서 다른 무기로 바꿀 때 여기서 이어 간다
  else if (sec && rig.linkShown) rig.armLink = { from: rig.linkShown.map((q, n) => (swap && /^handR$|Socket$/.test(LINK_JOINTS[n]) ? null : q.clone())), t: 0, dur: sec, swap };
  const link = rig.armLink, parts = LINK_JOINTS.map((j) => rig[j].quaternion);
  if (link) {
    link.t += dt;
    const k = Math.min(1, link.t / link.dur);
    const fist = link.swap && rig.handR.getWorldQuaternion(new THREE.Quaternion());
    link.from.forEach((f, n) => f && parts[n].copy(f.clone().slerp(parts[n], k * k * (3 - 2 * k))));
    if (k >= 1) rig.armLink = null;
    rig.shoulderL.parent.updateMatrixWorld(true);
    if (fist) blendWorld(rig.handR, fist, 1);
  }
  if (rig.linkShown) parts.forEach((q, n) => rig.linkShown[n].copy(q)); else rig.linkShown = parts.map((q) => q.clone());
}

// ── 팔 풀기: 시작할 때의 오른팔 자세(앞 장면의 최종 자세)에서 동작이 정한 팔 자세(평소 자세)까지 어깨·팔꿈치·손목을
// 같은 비율(w 0 → 1)로 함께 옮긴다 → 팔꿈치가 펴지는 동안 어깨도 함께 내려가 자연스럽게 팔을 내린다.
// 한 손 쥐기는 곧바로 끈다 (이 동안 IK 가 섞이면 관절이 따로 움직인다)
function settleArm(rig, w) {
  if (!rig.settleBase) rig.settleBase = rig.armPrev ? rig.armPrev.map((q) => q.clone()) : null;
  const b = rig.settleBase;
  rig.oneAim = null;
  rig.oneHandW = 0;
  rig.oneHandW1 = 0;
  if (!b || !rig.armAnim) return;
  [rig.shoulderR, rig.elbowR, rig.handR].forEach((o, i) => o.quaternion.copy(b[i]).slerp(rig.armAnim[i], w));
  rig.shoulderR.updateMatrixWorld(true);
  rig.oneFist = rig.handR.getWorldQuaternion(new THREE.Quaternion()); // 손목 펴기(straightenWrists)가 이 주먹 방향을 지키게
}

// 몸 충돌 보정(collision.js)이 팔꿈치를 비튼 뒤에 한 번 더 손목을 편다: 팔꿈치만 옮겨지면 손은 그대로라 손목이 다시 꺾인다.
// 오른손은 돌린 만큼 소켓을 반대로 돌려 도구 방향을 지킨다
export function straightenWrists(rig) {
  // 한 손 쥐기: 충돌 보정이 팔꿈치를 비틀면 거기 매달린 주먹도 같이 돌아 칼끝이 비껴나므로, 쥔 주먹 방향을 되돌려 놓는다
  if (rig.oneFist && (rig.oneHandW ?? 0) > 0.001) blendWorld(rig.handR, rig.oneFist, 1);
  if (rig.oneFistL && (rig.oneHandWL ?? 0) > 0.001) blendWorld(rig.handL, rig.oneFistL, 1); // 왼손 한 손 쥐기 (나무 쌍검)
  const w = rig.twoHandW ?? 0;
  if (w < 0.001) return;
  const limit = WRIST_MAX + (1 - w) * 0.4;
  for (const s of ['R', 'L']) {
    const hand = rig[`hand${s}`];
    const f = hand.getWorldPosition(V()).sub(rig[`elbow${s}`].getWorldPosition(V())).normalize();
    const q = hand.getWorldQuaternion(new THREE.Quaternion());
    const w0 = q.w, x0 = q.x;
    easeWrist(q, f, limit);
    if (q.w === w0 && q.x === x0) continue;
    const sock = s === 'R' ? rig.rightSocket : null;
    const toolQ = sock?.getWorldQuaternion(new THREE.Quaternion());
    blendWorld(hand, q, 1);
    if (sock) { sock.quaternion.copy(q.invert().multiply(toolQ)); sock.updateMatrixWorld(true); }
  }
}

// ── 활 당기기 IK ──
// 조준선: 쏘는 쪽(몸의 앞, root +Z)으로 곧게 뻗은 선. 몸을 옆으로 돌린 자세에서 가슴 앞·턱 밑 높이를 지난다.
// 왼손은 그 선 위 팔이 닿는 곳에서 활을 쥐고(시위가 나를 향하게, 윗날은 얼굴 반대쪽으로 눕혀 머리를 피함),
// 오른손은 같은 선 위에서 시위를 활 쪽부터 뒤로 당긴다 → 메긴 화살이 조준하는 쪽을 곧게 가리킨다
const BOW = {
  height: 0.4, // 조준선 높이 (주민 크기 단위, 발바닥 기준): 어깨(0.46)보다 조금 아래, 턱(0.51) 밑
  front: 0.1, // 조준선을 몸통 가운데 줄에서 가슴 앞쪽으로 비키는 거리 (화살이 가슴을 뚫지 않게)
  nock: 0.03, // 당기기 전 오른손이 활에서 떨어진 거리
  pull: 0.24, // 다 당겼을 때 더 뒤로 간 거리 (화살 길이 0.33 안쪽)
  cant: 0.7, // 활 윗날을 얼굴 반대쪽으로 눕히는 각 (라디안)
  lean: 0.3, // 윗날을 앞으로 숙이는 정도
  drop: 0.12, // 놓은 뒤 오른손이 조준선에서 아래로 떨어지는 거리
};
// pitch: 아래로 겨누는 각 (라디안, 점프 공격은 대각선 아래로 쏜다)
// tune: BOW 값 일부를 바꿔 쓴다 (장궁은 더 눕히고 몸에서 더 띄운다: actions.js longBowPose 의 fx.bowTune)
function bowDraw(rig, root, wL, wR, draw, pitch = 0, drop = 0, pull = 1, tune = null) {
  const { cant, front, height, lean } = tune ? { ...BOW, ...tune } : BOW;
  const sc = rig.shoulderL.getWorldScale(V()).x;
  const rootQ = root.getWorldQuaternion(new THREE.Quaternion());
  const D = V(0, 0, 1).applyQuaternion(rootQ); // 쏘는 쪽 (땅과 나란히)
  const up = V(0, 1, 0);
  const left = V().crossVectors(up, D); // 쏘는 쪽에서 본 왼쪽
  const A = D.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(up, -Math.sin(pitch)); // 화살이 날아갈 쪽 (아래로 기울임)
  const torsoQ = rig.shoulderL.parent.getWorldQuaternion(new THREE.Quaternion());
  const chest = V(0, 0, 1).applyQuaternion(torsoQ); // 몸통 앞 (옆으로 돌아 오른쪽을 본다)
  chest.addScaledVector(D, -chest.dot(D)).addScaledVector(up, -chest.y);
  if (chest.lengthSq() < 1e-6) chest.copy(left).negate();
  chest.normalize();
  const toTorso = torsoQ.clone().invert();
  // 조준선 위 한 점: 발바닥 기준 높이, 몸 가운데에서 가슴 앞쪽으로
  const base = root.getWorldPosition(V());
  const SL = rig.shoulderL.getWorldPosition(V());
  const line0 = base.clone().addScaledVector(up, height * sc).addScaledVector(chest, front * sc);
  const onLine = (t) => line0.clone().addScaledVector(A, t);
  // 왼손 회전: 활 소켓 축이 +Z = 활 윗날 방향, +Y = 시위 쪽(나를 향함)이 되게
  const U = up.clone().multiplyScalar(Math.cos(cant)).addScaledVector(chest, Math.sin(cant)).addScaledVector(A, lean).normalize();
  const S = A.clone().negate();
  const Ux = U.clone().addScaledVector(S, -U.dot(S)).normalize();
  const sockQ = new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(V().crossVectors(S, Ux), S, Ux));
  // 왼손: 활을 쥔 팔을 쫙 편다. 손목(팔 끝)이 어깨에서 팔 길이만큼 떨어지도록 조준선 위 쥘 자리(G)를 고른다
  // (G 는 주먹 가운데라 손목보다 소켓 오프셋만큼 앞에 있다: 그만큼 빼고 잰다)
  // 주먹은 아래팔과 한 줄로 둔다 (손목을 꺾지 않음): 팔이 뻗은 쪽이 손의 -Y, 활 윗날 쪽이 손의 +Z.
  // 주먹 방향이 정해지면 소켓 오프셋이 바뀌어 쥘 자리도 조금 옮겨지므로 두 번 되풀이한다
  const reach = (SL.distanceTo(rig.elbowL.getWorldPosition(V())) + rig.elbowL.getWorldPosition(V()).distanceTo(rig.handL.getWorldPosition(V()))) * 0.999;
  let handQL = sockQ.clone().multiply(rig.leftSocket.quaternion.clone().invert());
  let G = null;
  for (let n = 0; n < 3; n++) {
    const off = rig.leftSocket.position.clone().multiply(rig.handL.getWorldScale(V())).applyQuaternion(handQL);
    const P0 = line0.clone().sub(off).sub(SL); // |P0 + A·t| = reach 를 푼다 (앞쪽 근)
    const pd = P0.dot(A);
    const t = -pd + Math.sqrt(Math.max(0, pd * pd - P0.lengthSq() + reach * reach));
    G = onLine(t);
    if (n === 2) break;
    const Y = G.clone().sub(off).sub(SL).normalize().negate(); // 손의 +Y = 팔꿈치 쪽
    const Z = U.clone().addScaledVector(Y, -U.dot(Y)).normalize();
    handQL = new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(V().crossVectors(Y, Z), Y, Z));
  }
  if (wL > 0.001) {
    const pole = up.clone().negate().addScaledVector(left, 0.4).normalize().applyQuaternion(toTorso); // 팔꿈치 안쪽은 아래로
    armIK(rig, 'L', G, handQL, wL, pole);
    // 활은 조준선에 맞춘 방향 그대로: 손 안에서 소켓을 돌려 맞춘다
    const want = rig.handL.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(sockQ);
    rig.leftSocket.quaternion.slerp(want, wL);
    rig.leftSocket.updateMatrixWorld(true);
  }
  if (wR > 0.001) {
    // 오른손: 손가락(손의 -Y)이 쏘는 쪽을 향해 시위를 건다. 팔꿈치는 뒤로, 어깨 높이로 당긴다
    // drop: 놓은 뒤 손이 힘을 빼고 아래로(조금 몸 바깥쪽으로) 떨어진다
    const N = G.clone().addScaledVector(A, -(BOW.nock + BOW.pull * pull * draw) * sc).addScaledVector(up, -BOW.drop * drop * sc).addScaledVector(chest, -0.03 * drop * sc);
    const Y = A.clone().negate();
    const Z = up.clone().addScaledVector(Y, -up.dot(Y)).normalize();
    const handQ = new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(V().crossVectors(Y, Z), Y, Z));
    const pole = D.clone().negate().addScaledVector(up, 0.2).addScaledVector(chest, -0.3).normalize().applyQuaternion(toTorso);
    armIK(rig, 'R', N, handQ, wR, pole);
  }
}

// 앉아서 활을 들거나 세우는 동안 활 끝이 땅속으로 지나가지 않게, 묻힌 만큼만 활을 눕힌다
function liftBow(rig, root) {
  const bow = rig.leftSocket.getObjectByName('활');
  if (!bow) return;
  const { top, bottom } = bow.userData.bow;
  const P = rig.leftSocket.getWorldPosition(V());
  const [a, b] = [top, bottom].map((e) => bow.localToWorld(V().copy(e)).sub(P));
  const tip = a.y < b.y ? a : b;
  const len = tip.length();
  const dy = THREE.MathUtils.clamp((root.parent.getWorldPosition(V()).y + 0.01 - P.y) / len, -1, 0.9);
  tip.divideScalar(len);
  if (tip.y >= dy) return;
  const h = V(tip.x, 0, tip.z).normalize().multiplyScalar(Math.sqrt(1 - dy * dy)).setY(dy);
  const sockQ = rig.leftSocket.getWorldQuaternion(new THREE.Quaternion()).premultiply(new THREE.Quaternion().setFromUnitVectors(tip, h));
  rig.leftSocket.quaternion.copy(rig.handL.getWorldQuaternion(qA)).invert().multiply(sockQ);
  rig.leftSocket.updateMatrixWorld(true);
}

// 활시위 튕김: 놓은 뒤 시위 가운데가 앞뒤로 떠는 폭(활 크기 단위)·1초에 떠는 횟수·잦아드는 빠르기·떠는 시간(초)
const STRING = { amp: 0.04, hz: 11, decay: 6, time: 0.7 };

// 매 프레임: 낚싯줄·찌, 활시위·화살, 지팡이 빛 (fx는 액션이 내놓은 연출 값)
const v1 = V();
const v2 = V();
const CARRY_OUT = 0.75; // 손목을 세운 각도에 곱해 바깥으로 돌리는 비율
const bookQ = new THREE.Quaternion(), bookQ2 = new THREE.Quaternion();
export function updateEquipment(rig, root, fx, t, dt, { equipment, action, arrows }) {
  // 화살통: 남은 화살만큼 보인다 (활에 메긴 한 발은 통에서 꺼낸 것). arrows 를 모르면(쇼룸) 가득
  if (rig.quiver) {
    const n = Math.min(QUIVER_SHOW, Math.max(0, (arrows ?? QUIVER_SHOW) - (fx.arrow ? 1 : 0)));
    rig.quiver.arrows.forEach((a, i) => { a.visible = i < n; });
  }
  // 기사 방패를 치켜올릴 때 (방어태세, fx.shieldUp 0~1): 방패를 손끝 쪽으로 옮겨 아래쪽을 받쳐 쥔다
  if (equipment === 'knightSword' && ((fx.shieldUp ?? 0) > 0 || rig.shieldUp > 0.001)) {
    rig.shieldUp = (rig.shieldUp ?? 0) + ((fx.shieldUp ?? 0) - (rig.shieldUp ?? 0)) * (1 - Math.exp(-25 * dt));
    if (!fx.shieldUp && rig.shieldUp < 0.001) rig.shieldUp = 0;
    const s = rig.leftSocket.getObjectByName('나무방패');
    if (s) s.position.y = SHIELD_Y - 0.13 * rig.shieldUp;
  }
  // 동작이 정한 오른팔 관절 자세 (IK·팔 붙잡기로 덮어쓰기 전): 팔 풀기(settleArm)가 여기로 녹아든다
  // 들고 다니는 동안 왼팔을 장비가 정한 자세로 (기사 방패): 동작이 정한 팔 위에 부드럽게 덮는다
  // (기본 공격을 먼저 본다: 목검 공격도 fx.carry 를 켜 둔다. 휘두르기를 마치고 풀기 시작하면(fx.released) 몸이 돌아오는 것과 함께 평소 자세로:
  //  동작이 다 끝난 뒤에 옮기면 몸이 먼저 돌아오며 팔이 폈다가 다시 접히는 것처럼 보이고 늦게 따라온다)
  const guard = GUARD_ATK.has(action) && !fx.released ? EQUIPMENT[equipment]?.guardAtk : (CARRY_ACTIONS.has(action) || fx.carry) ? EQUIPMENT[equipment]?.guardL : null;
  // 덮는 자세도 한 번에 바꾸지 않고 서서히 옮긴다: 공격 때 자세(guardAtk) → 평소 자세(guardL)로 한 장면에 바꾸면 방패 든 팔이 툭 튄다
  // (용수철처럼 속도를 이어 가며 옮긴다: 비율로 바로 쫓아가면 바뀌는 첫 장면에 가장 크게 움직여 여전히 툭 끊겨 보인다)
  if (guard) {
    if (!rig.guardPose) { rig.guardPose = { ...guard }; rig.guardVel = {}; }
    const cur = rig.guardPose;
    const vel = (rig.guardVel ??= {});
    const W = 20; // 용수철 세기 (클수록 빨리 옮긴다. 0.2초쯤이면 거의 다 옮긴다)
    const n = Math.min(10, Math.ceil(dt * 120)); // 장면 사이가 길어도(탭을 다녀옴) 튀지 않게 잘게 나눠 계산
    for (const k in guard) {
      cur[k] ??= guard[k];
      for (let i = 0; i < n; i++) {
        vel[k] = (vel[k] ?? 0) + (W * W * (guard[k] - cur[k]) - 2 * W * (vel[k] ?? 0)) * (dt / n);
        cur[k] += vel[k] * (dt / n);
      }
    }
  }
  rig.guardW = (rig.guardW ?? 0) + ((guard ? 1 : 0) - (rig.guardW ?? 0)) * (1 - Math.exp(-10 * dt));
  if (rig.guardW > 0.001 && rig.guardPose) {
    for (const k in rig.guardPose) {
      const [j, ch] = k.split('.');
      const r = rig[j].rotation;
      r[ch[1]] += (rig.guardPose[k] - r[ch[1]]) * rig.guardW;
    }
  } else rig.guardPose = null;
  const ARM_R = [rig.shoulderR, rig.elbowR, rig.handR];
  if (fx.armSettle != null) rig.armAnim = ARM_R.map((o) => o.quaternion.clone());
  // 들고 다니는 자세: 소켓 자체를 부드럽게 기울임 (액션 관절값과 따로 움직임)
  // 두 손을 놓기 시작할 때부터 손목도 함께 세운다 (다 풀린 뒤에 세우면 도구가 한 번 처졌다가 0.4초 늦게 도로 올라온다)
  const carry = CARRY_ACTIONS.has(action) || fx.carry ? EQUIPMENT[equipment]?.carry ?? [0, 0] : [0, 0];
  const k = 1 - Math.exp(-10 * dt);
  // (소켓 회전은 매 프레임 '든 각도'에서 새로 시작한다: 두 손 쥐기가 손목을 펴 주느라 소켓을 더 돌려 놓기 때문)
  const cx = (rig.carryX ??= [0, 0]);
  cx[0] += (carry[0] - cx[0]) * k;
  cx[1] += (carry[1] - cx[1]) * k;
  // 세운 만큼 도구 머리를 몸 바깥쪽으로도 눕힌다 (얼굴 쪽으로 기울지 않게)
  rig.rightSocket.rotation.set(cx[0], cx[0] * CARRY_OUT, 0);
  rig.leftSocket.rotation.set(cx[1], -cx[1] * CARRY_OUT, 0);
  // 왼손 회전을 직접 정한 장비 (활): 세 축을 따로 부드럽게 옮긴다
  const wantL = (CARRY_ACTIONS.has(action) || fx.carry) ? EQUIPMENT[equipment]?.carryL ?? [0, 0, 0] : [0, 0, 0];
  const cl = (rig.carryL ??= [0, 0, 0]);
  for (let i = 0; i < 3; i++) cl[i] += (wantL[i] - cl[i]) * k;
  if (cl.some((v) => Math.abs(v) > 1e-4)) rig.leftSocket.rotation.set(rig.leftSocket.rotation.x + cl[0], cl[1], cl[2]);
  root.updateMatrixWorld(true);
  // 두 손으로 들고 다니는 무기 (대검): 다른 쥐기를 하지 않는 동안에는 늘 그 자세로 두 손으로 쥔다
  const carryGrip = EQUIPMENT[equipment]?.guard;
  if (carryGrip && CARRY_ACTIONS.has(action) && !fx.twoHand && !fx.oneHand) fx = { ...fx, twoHand: true, grip: carryGrip };
  const grip = EQUIPMENT[equipment]?.twoHand;
  // 쥘 때는 빠르게(0.15초쯤), 놓을 때는 느긋하게
  const want = fx.twoHand && grip != null ? 1 : 0;
  rig.gripOn = !!want;
  if (want) rig.twoHandW = rig.twoHandW1 = (rig.twoHandW ?? 0) + (1 - (rig.twoHandW ?? 0)) * (1 - Math.exp(-22 * dt));
  else {
    // 놓을 때는 두 번 걸러 S자로 풀린다: 한 번만 거르면 놓는 첫 순간에 가장 빨리 움직여 툭 끊기는 느낌이 난다
    const kr = 1 - Math.exp(-16 * dt);
    rig.twoHandW1 = (rig.twoHandW1 ?? 0) * (1 - kr);
    rig.twoHandW = (rig.twoHandW ?? 0) + (rig.twoHandW1 - (rig.twoHandW ?? 0)) * kr;
  }
  // 놓는 동안에도 마지막으로 쥐던 자리를 기준으로 삼는다: 놓는 순간 기준이 오른팔 애니메이션 자세로 바뀌면 도구가 한 장 만에 휙 돈다
  if (fx.grip) rig.lastAim = fx.grip;
  else if (fx.twoHand) rig.lastAim = null; // 자리를 직접 정하지 않는 다른 두 손 동작이 시작되면 잊는다
  // 들고 다니는 자세(대검 평소 자세) ↔ 동작이 정한 자세로 바뀌는 순간: 동작 끝 자세와 평소 자세가 조금만 달라도 칼이 한 장 만에 튄다.
  // 바뀌기 직전에 보이던 칼 자리에서 새 자리로 잠깐 동안 섞어 옮긴다 (동작이 끝날 때는 느긋하게, 동작을 시작할 때는 휘두르기가 늦지 않게 짧게.
  // 0.1초면 시작하는 두세 장면에 오른팔이 장면마다 20도 넘게 칼 둘레로 휙 돈다: 0.2초면 감아 올리는 움직임에 묻힌다)
  const src = !fx.grip ? null : fx.grip === carryGrip ? 'carry' : 'act';
  if (src && rig.gripSrc && src !== rig.gripSrc && rig.gripShown) rig.gripEase = { from: rig.gripShown, t: 0, dur: src === 'carry' ? 0.3 : 0.2 };
  rig.gripSrc = src;
  if (fx.regrip && rig.gripShown) rig.gripEase = { from: rig.gripShown, t: 0, dur: fx.regrip, turn: fx.regripTurn }; // 동작이 바뀌며 자세가 크게 달라질 때 (기 모은 3타 → 3타)
  if (grip != null && rig.twoHandW > 0.001) twoHandGrip(rig, grip, rig.twoHandW, dt, rig.lastAim ?? null, carryGrip?.drag);
  else { rig.toolFix = null; rig.pushMix = null; rig.pushShown = null; rig.pushOut = null; rig.lastAim = null; rig.gripShown = null; rig.gripEase = null; rig.gripYL = null; rig.sockPrevR = null; rig.gripRelL = null; rig.gripGap = null; } // 두 손 쥐기가 끝나면 밀어낸 기록·섞던 자리를 지운다
  // 쥐고 놓는 사이(0 < w < 1)에는 팔 관절을 앞 장면과 살짝 섞어 다듬는다: 이 사이에는 손목 한계에 맞추는 되풀이가
  // 장면마다 다른 횟수로 끝나 팔이 앞뒤로 덜덜 떤다 (휘두르는 동안 꽉 쥔 때는 섞지 않아 타격이 뭉개지지 않는다)
  const easing = grip != null && rig.twoHandW > 0.001 && rig.twoHandW < 0.97;
  const prevArm = rig.armShown;
  if (easing && prevArm) {
    const k = 1 - Math.exp(-30 * dt);
    const toolQ = rig.rightSocket.getWorldQuaternion(new THREE.Quaternion());
    ARM_JOINTS.forEach((j, n) => rig[j].quaternion.copy(prevArm[n].slerp(rig[j].quaternion, k)));
    rig.shoulderL.parent.updateMatrixWorld(true);
    rig.rightSocket.quaternion.copy(rig.handR.getWorldQuaternion(qA)).invert().multiply(toolQ); // 팔만 다듬고 도구 방향은 그대로
    rig.rightSocket.updateMatrixWorld(true);
  }
  rig.armShown = ARM_JOINTS.map((j) => rig[j].quaternion.clone());
  // 한 손 쥐기 (한손검): 쥘 때는 빠르게, 놓을 때는 조금 느긋하게. 놓는 동안에는 마지막 자리를 기준으로 삼는다
  if (fx.oneHand) rig.oneAim = fx.oneHand;
  // oneHand.w: 동작이 쥐는 정도를 직접 정한다 (서서히 놓아 평소 들고 다니는 자세로 녹아들게. 잠자리채 휘두른 뒤)
  const w1 = fx.oneHand ? (fx.oneHand.w ?? 1) : 0;
  const rate = fx.oneHand?.w != null ? 60 : w1 ? 40 : 14;
  rig.oneHandW = gripTo(rig, '', w1, rate, fx.oneHand?.w == null, dt);
  const softOne = EQUIPMENT[equipment]?.softReach ?? 1;
  if (rig.oneAim && rig.oneHandW > 0.001) oneHandGrip(rig, rig.oneHandW, rig.oneAim, 'R', softOne);
  else { rig.oneAim = null; rig.elbowPrev = null; rig.oneFist = null; rig.oneY = null; }
  // 왼손 한 손 쥐기 (나무 쌍검 왼손 베기: fx.oneHandL 은 오른손 것을 좌우로 뒤집은 값). 오른손과 따로 쥐고 놓는다
  if (fx.oneHandL) rig.oneAimL = fx.oneHandL;
  const w1L = fx.oneHandL ? (fx.oneHandL.w ?? 1) : 0;
  rig.oneHandWL = gripTo(rig, 'L', w1L, w1L ? 40 : 14, fx.oneHandL?.w == null, dt);
  if (rig.oneAimL && rig.oneHandWL > 0.001) oneHandGrip(rig, rig.oneHandWL, rig.oneAimL, 'L', softOne);
  else { rig.oneAimL = null; rig.elbowPrevL = null; rig.oneFistL = null; rig.oneYL = null; }
  // 팔 붙잡기 (단검 2타) · 팔 풀기 (단검 1타 뒤): 한 손 쥐기가 정한 자세 위에 덮어쓴다
  // (기준 자세는 따로 둔다: 붙잡기 → 내리기로 이어질 때 내리기는 붙잡아 움직인 마지막 자세에서 시작해야 한다)
  if (fx.armHold) holdArm(rig, fx.armHold);
  else rig.armBase = null;
  if (fx.armSettle != null && !fx.armHold) settleArm(rig, fx.armSettle);
  else rig.settleBase = null;
  // 활 당기기: 두 팔을 조준선 위에 놓는다 (시위·화살은 아래에서 오른손을 따라간다)
  if ((fx.bowL ?? 0) > 0.001 || (fx.bowR ?? 0) > 0.001) bowDraw(rig, root, fx.bowL ?? 0, fx.bowR ?? 0, fx.draw ?? 0, fx.bowPitch ?? 0, fx.drop ?? 0, fx.pull ?? 1, fx.bowTune); // pull·bowTune: 장궁은 더 길게 당기고 활 자리도 따로
  if (action !== 'roll') liftBow(rig, root); // 구를 때는 활이 한 바퀴 돌아 눕히는 쪽이 뒤집힌다
  if (equipment === 'frostBook' || rig.frostFx) frostCharge(rig, root, equipment === 'frostBook' ? fx.charge ?? 0 : 0, t); // 나무 마법책: 기를 모으면 오른손에 눈꽃 결정이 모인다
  for (const sock of [rig.rightSocket, rig.leftSocket]) {
    sock.traverse((o) => {
      const { rod, bow: b, staff: st, dirt, cross: cb, flameAnim, book, band, fan } = o.userData;
      if (fan) { const n = (sock === rig.rightSocket ? fx.fanR : fx.fanL) ?? fan.length; fan.forEach((c, i) => { c.visible = i < n; }); } // 표창 난무: 손에 남은 장수
      flameAnim?.(t); // 나무 스태프의 불 리본·심 불·불티
      if (band) { placeBand(o); band.animate(t, fx.charge ?? 0); } // 나무 팔찌: 손목 위로 옮기고, 기를 모으면 전기가 더 튄다
      if (book) { // 나무 마법책: 손이 어떻게 돌아가든 몸 앞에서 펼친 면이 위·얼굴 쪽 (몸 방향 × BOOK_TILT)
        o.parent.getWorldQuaternion(bookQ).invert();
        root.getWorldQuaternion(bookQ2);
        o.quaternion.copy(bookQ.multiply(bookQ2).multiply(BOOK_TILT));
        book.animate(t);
      }
      if (dirt) {
        const d = fx.dirt ?? 0;
        dirt.visible = d > 0.01;
        dirt.scale.setScalar(Math.max(0.01, d));
      }
      if (rod) {
        // 찌: 평소엔 낚싯대 끝에 매달리고, 던지면 캐릭터 앞 바닥(물)에 떠서 까딱임
        const tipW = rod.tip.getWorldPosition(v1);
        const goal = fx.bobber === 'water'
          ? root.localToWorld(v2.set(0.05, 0.016 + Math.sin(t * 3) * 0.005 * (1 - (fx.dip ?? 0)) - (fx.dip ?? 0) * 0.04, 0.95)) // dip: 물고기가 건드리면 까딱, 물면 쏙
          : v2.copy(tipW).add(V(0, -0.13, 0));
        if (!rod.bobW) rod.bobW = goal.clone();
        rod.bobW.lerp(goal, 1 - Math.exp(-(fx.dip ? 25 : 7) * dt)); // 잠길 때는 재빨리
        rod.bobber.position.copy(o.worldToLocal(rod.bobW.clone()));
        setLine(rod.line, [rod.tip.position, rod.bobber.position]);
      }
      if (cb) {
        // 석궁: crossDraw 1 이면 시위가 걸쇠에 걸려 있고 0 이면 앞으로 풀려 활대 쪽에 붙는다 · crossBolt 얹힌 볼트 · crank 크랭크 돌린 각도
        const d = fx.crossDraw ?? 1;
        cb.nock ??= cb.rest.clone();
        cb.nock.y = CROSS_PROD - 0.045 + (CROSS_NUT - (CROSS_PROD - 0.045)) * d;
        setLine(cb.string, [cb.L, cb.nock, cb.R]);
        cb.bolt.visible = fx.crossBolt ?? true;
        cb.crank.rotation.x = fx.crank ?? 0;
      }
      if (b) {
        // 시위: 당기는 동안 오른손을 따라가고, 놓으면 빠르게 제자리로 돌아오며 앞뒤로 부르르 떨다 잦아든다
        // base: 떨림을 뺀 시위 가운데 자리, twang: 놓은 뒤 흐른 초 (-1 이면 떨지 않음)
        b.base ??= b.rest.clone();
        b.twang ??= -1;
        if (fx.nock) {
          b.base.lerp(o.worldToLocal(rig.rightSocket.getWorldPosition(v1)), 1 - Math.exp(-30 * dt));
          b.pulled = true;
          b.twang = -1;
        } else {
          if (b.pulled) { b.pulled = false; b.twang = 0; } // 방금 놓았다
          b.base.lerp(b.rest, 1 - Math.exp(-45 * dt));
          if (b.twang >= 0) b.twang = b.twang + dt > STRING.time ? -1 : b.twang + dt;
        }
        b.nock.copy(b.base);
        if (b.twang >= 0) b.nock.z += STRING.amp * Math.exp(-STRING.decay * b.twang) * Math.sin(PI * 2 * STRING.hz * b.twang); // 활 앞뒤(시위가 오가는 쪽)로
        setLine(b.string, [b.top, b.nock, b.bottom]);
        b.arrow.visible = !!fx.arrow;
        if (fx.arrow) {
          b.arrow.position.copy(b.nock);
          b.arrow.lookAt(o.localToWorld(v2.set(0, 0, 0)));
        }
      }
      if (st) {
        const glow = fx.glow ?? 0;
        st.crystal.material.emissiveIntensity = 0.5 + glow * 2.2;
        st.crystal.rotation.y = t * 1.5;
        const c = fx.charge ?? 0;
        const fire = !!fx.fire || !!st.alwaysFire; // 파이어볼·나무 스태프: 모이는 구체가 날아가는 화염 구체(fireball-mesh.js)와 같은 불덩이
        const on = c > 0.01;
        st.orb.visible = on && !fire;
        if (st.orb.visible) st.orb.scale.setScalar(c * (1 + Math.sin(t * 24) * 0.06)); // 살짝 일렁인다
        if (on && fire && !st.fireOrb) { // 처음 불빛으로 모을 때 만든다 (날아가는 불꽃 볼과 같은 크기: 0.6배, 도구 공간이라 캐릭터 배율로 나눔)
          st.fireOrb = new THREE.Group();
          st.fireOrb.position.copy(st.orb.position);
          const f = st.alwaysFire ? makeBlaze(8, 3) : makeFireball(); // 나무 스태프(화염술사)는 쏘는 불길과 같은 것으로
          f.scale.setScalar(0.6 / 1.7);
          st.fireOrb.add(f);
          st.fireOrb.userData.animate = f.userData.animate;
          st.orb.parent.add(st.fireOrb);
        }
        if (st.fireOrb) {
          st.fireOrb.visible = on && fire;
          if (st.fireOrb.visible) {
            st.fireOrb.scale.setScalar(c);
            // 날아가는 쪽(+Z)을 늘 땅 쪽으로 돌려 세운다: 불꽃 혀·불꼬리·불씨가 위로 타오른다 (지팡이가 기울어도)
            st.fireOrb.parent.getWorldQuaternion(st.fireQ ??= new THREE.Quaternion()).invert().multiply(FIRE_UP);
            st.fireOrb.quaternion.copy(st.fireQ);
            st.fireOrb.userData.animate(t, Math.min(0.05, dt));
          }
        }
      }
    });
  }
}
