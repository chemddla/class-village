// 놀이터 (화면): 광장의 놀이터 포탈 · 놀이 고르기 창 · 경주방 목록 · 대기실 창(준비·출발) · 경주장 그림 · 장애물에 맞기 · 위쪽 안내판
// 규칙·맵은 shared/race.js, 판 진행은 server/race.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLAYER_RADIUS, PORTAL, resolveMove } from '../../shared/world.js';
import {
  GRAB, RACE, LOG, SWEEPERS, SWEEP_POST, TILES, HAMMERS, PLAY_PORTAL, RACE_EXITS, PLAYS, FAKE_SHAKE,
  PUNCHES, PUNCH, ROPE, ROPES, TURNS, TURN_R, BELT, FANS, FAN, SEESAWS, SEESAW, PILLARS, PILLAR, WATERS, DOORS, DOOR_POSTS, ACORN,
  inRace, raceSlot, slotOff, logsAt, sweepAngle, hammerX, tilesOf, tileAt, tileCenter, tileKind,
  punchAt, ropeAngle, ropeAt, turnAngle, applesAt, fanOn, seesawTilt, pillarY, groundAt, doorsOf, doorAt, acornAt,
} from '../../shared/race.js';
import { paint, vertexColorToon, toon, basic, addOutline } from './materials.js';
import { makeLabel } from './label.js';
import { buildPortal } from './portal.js';
import { FX } from './fx.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const HAMMER_ARM = 6; // 망치 자루 길이 (m)
const HAMMER_Y = 0.8; // 망치 머리 가운데 높이

// 한 덩어리 도형 (여러 조각을 칠해서 합침)
const solid = (parts) => addOutline(new THREE.Mesh(mergeGeometries(parts.map((g) => g.toNonIndexed())), vertexColorToon), 0.02);
const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const LOG_LEN = RACE.half - 0.2; // 통나무 길이 (한 줄 폭)
const LOG_DROP = 0.75; // 통나무가 하늘에서 떨어져 바닥에 닿기까지 (초)
const LOG_SKY = 7; // 떨어지기 시작하는 높이 (m)
// 나온 지 age 초 된 통나무가 바닥에서 떠 있는 높이: 하늘에서 점점 빨라지며 떨어지고, 바닥에 쿵 닿아 두어 번 통통 튄 뒤 바닥을 따라 구른다
const logLift = (age) => (age < LOG_DROP ? LOG_SKY * (1 - (age / LOG_DROP) ** 2) : Math.abs(Math.sin((age - LOG_DROP) * 9)) * 0.45 * Math.exp(-(age - LOG_DROP) * 5));
const FALL_TIME = 0.7; // 물·꽝 발판에 빠지면 이만큼 아래로 떨어지는 걸 보여 주고 다시 선다 (초)
const waterY = (z) => (z > WATERS[1].z0 - 1 && z < WATERS[1].z1 + 1 ? PILLAR.sunk : -4); // 빠지는 물 높이 (기둥 구간은 기둥 사이 물)
const fallDrop = (t) => -Math.min(7, 10 * t * t); // 떨어진 깊이 (물은 -4)
const LOG_BREAK = 0.9; // 끝에 닿아 부서진 조각이 튀었다가 떨어져 사라지는 시간 (초)
const CHUNKS = 4; // 부서지면 나오는 토막 수
// 통나무 (길이 len, x 축으로 누움): 나무껍질 · 양 끝 나이테 · 껍질 줄무늬 (굴러가는 게 보이게)
function logGeometry(len) {
  const r = LOG.r;
  const parts = [paint(new THREE.CylinderGeometry(r, r, len, 12), 0xa0703f)];
  for (const k of [-1, 1]) {
    parts.push(paint(new THREE.CylinderGeometry(r - 0.05, r - 0.05, 0.04, 12).translate(0, k * len / 2, 0), 0xe2b97f)); // 나이테 바탕
    parts.push(paint(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 10).translate(0, k * len / 2, 0), 0xc8925a)); // 가운데 진한 테
  }
  for (let i = 0; i < 3; i++) { // 껍질 줄무늬 세 줄
    const a = (i / 3) * Math.PI * 2;
    parts.push(paint(new THREE.BoxGeometry(0.1, len - 0.1, 0.04).rotateY(a).translate(Math.sin(a) * r, 0, Math.cos(a) * r), 0x6f4a26));
  }
  parts.push(paint(new THREE.SphereGeometry(0.1, 6, 4).scale(1, 1, 0.5).translate(0, len * 0.2, r), 0x6f4a26)); // 옹이
  return mergeGeometries(parts.map((g) => g.toNonIndexed())).rotateZ(Math.PI / 2);
}

// 줄무늬 원통 (길이 방향 y, 띠 n 개 색 번갈아): 폭신 막대·뿅망치 손잡이
function stripes(r, len, n, c1, c2) {
  const parts = [];
  for (let i = 0; i < n; i++) parts.push(paint(new THREE.CylinderGeometry(r, r, len / n, 12).translate(0, -len / 2 + (i + 0.5) * len / n, 0), i % 2 ? c2 : c1));
  return parts;
}
const ball = (r, x, y, z, c) => paint(new THREE.SphereGeometry(r, 16, 12).translate(x, y, z), c);
const merged = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));

// 빙글 막대 모양 (shared/race.js SWEEPERS 의 kind): 도는 부분 · (원판이면) 도는 원판
function sweeperParts(s) {
  if (s.kind === 'cross') { // 십자 폭신 막대: 빨강·흰 줄무늬 네 갈래 + 끝에 말랑한 노란 공
    const arms = [];
    const tips = [];
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      arms.push(...stripes(0.17, s.len - 0.5, 8, 0xe8584a, 0xffffff).map((g) => g.rotateZ(Math.PI / 2).translate((s.len - 0.5) / 2 + 0.3, 0.42, 0).rotateY(a)));
      const tip = new THREE.Mesh(ball(s.tip, 0, 0, 0, 0xffd23f), vertexColorToon);
      tip.position.set(Math.cos(a) * s.len, 0.45, -Math.sin(a) * s.len);
      tips.push(addOutline(tip, 0.02));
    }
    return { spin: [solid(arms), ...tips], tips, post: [paint(new THREE.CylinderGeometry(0.5, 0.65, 1.0, 14).translate(0, 0.5, 0), 0xffffff), paint(new THREE.CylinderGeometry(0.56, 0.56, 0.2, 14).translate(0, 1.05, 0), 0xe8584a)] };
  }
  if (s.kind === 'disc') { // 빙글 원판 + 짧은 막대: 하늘·보라 조각 원판이 천천히 돌고, 그 위 줄무늬 막대가 반대로
    const seg = [];
    for (let k = 0; k < 8; k++) seg.push(paint(new THREE.CylinderGeometry(s.disc.r, s.disc.r, 0.12, 32, 1, false, k * Math.PI / 4, Math.PI / 4).translate(0, 0.02, 0), k % 2 ? 0x9fd8f0 : 0xc6a6f0));
    return {
      spin: [solid(stripes(0.16, s.len * 2, 8, 0xffc531, 0x6f7fb8).map((g) => g.rotateZ(Math.PI / 2).translate(0, 0.5, 0)))],
      disc: addOutline(new THREE.Mesh(merged(seg), vertexColorToon), 0.01),
      post: [paint(new THREE.CylinderGeometry(0.4, 0.5, 1.0, 14).translate(0, 0.6, 0), 0xffffff)],
    };
  }
  return { spin: [solid([box(s.len * 2, 0.3, 0.3, 0, 0.45, 0, 0xffc531), box(0.6, 0.5, 0.6, 0, 0.45, 0, 0x6f7fb8)])], post: [paint(new THREE.CylinderGeometry(SWEEP_POST, SWEEP_POST + 0.1, 1.1, 12).translate(0, 0.55, 0), 0x6f7fb8)] };
}
// 흔들 망치 모양 (HAMMERS 의 kind): 자루 + 머리 (매다는 곳이 원점, 아래로 HAMMER_ARM)
function hammerParts(h) {
  const A = HAMMER_ARM;
  if (h.kind === 'squeaky') { // 뿅망치: 줄무늬 손잡이 · 분홍 머리 (옆으로 눕혀 휘두르는 쪽으로 친다) · 노란 테
    const head = [
      paint(new THREE.CylinderGeometry(0.85, 0.85, 1.0, 18), 0xff8fb1), paint(new THREE.CylinderGeometry(0.95, 0.95, 0.22, 18).translate(0, 0.6, 0), 0xffd23f),
      paint(new THREE.CylinderGeometry(0.95, 0.95, 0.22, 18).translate(0, -0.6, 0), 0xffd23f), paint(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 18).translate(0, 0.75, 0), 0xffffff),
      paint(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 18).translate(0, -0.75, 0), 0xffffff),
    ].map((g) => g.rotateZ(Math.PI / 2).translate(0, -A, 0));
    return [...stripes(0.13, A - 0.85, 10, 0xffd23f, 0x6fc1ff).map((g) => g.translate(0, -(A - 0.85) / 2, 0)), ...head];
  }
  if (h.kind === 'ball') { // 통통 공: 굵은 밧줄 + 커다란 하늘·흰 줄무늬 공
    const parts = [paint(new THREE.CylinderGeometry(0.08, 0.08, A - 0.9, 6).translate(0, -(A - 0.9) / 2, 0), 0xd8b98a)];
    for (let i = 0; i < 6; i++) parts.push(paint(new THREE.SphereGeometry(h.hx, 18, 14, i * Math.PI / 3, Math.PI / 3).translate(0, -A, 0), i % 2 ? 0xffffff : 0x6fc1ff));
    return parts;
  }
  return [box(0.18, A, 0.18, 0, -A / 2, 0, 0x8c6a4f), paint(new THREE.CylinderGeometry(h.hx, h.hx, 1.4, 12).rotateX(Math.PI / 2).translate(0, -A, 0), 0xe8584a)];
}
const HAMMER_FRAME = { hammer: 0x8c6a4f, squeaky: 0xffc531, ball: 0x6f7fb8 };

// 꽝 발판 무늬 (물음표 · 금)
const canvasTex = (draw) => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; draw(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
const Q_MAT = basic(0xffffff, { map: canvasTex((c) => { c.font = 'bold 100px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e8a33a'; c.fillText('?', 64, 70); }), transparent: true, depthWrite: false });
const CRACK_MAT = basic(0xffffff, { transparent: true, depthWrite: false, map: canvasTex((c) => {
  c.strokeStyle = '#4a3525'; c.lineWidth = 4; c.lineCap = 'round';
  for (const [a, b] of [[[64, 64], [20, 30]], [[64, 64], [110, 40]], [[64, 64], [40, 115]], [[64, 64], [100, 100]], [[30, 40], [10, 70]]]) { c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); }
}) });
// 종이 문: 크림색 창호지 + 나무 문살
const PAPER_MAT = toon(0xffffff, { map: canvasTex((c) => {
  c.fillStyle = '#fff6e2'; c.fillRect(0, 0, 128, 128);
  c.strokeStyle = '#a0703f'; c.lineWidth = 5; c.strokeRect(3, 3, 122, 122);
  c.lineWidth = 3; for (const v of [43, 86]) { c.beginPath(); c.moveTo(v, 0); c.lineTo(v, 128); c.moveTo(0, v); c.lineTo(128, v); c.stroke(); }
}) });
const JELLY = [0xff9fb8, 0xffd23f, 0x9be38a, 0x8fd3f7, 0xc6a6f0];

function buildCourse(group, labels) {
  const R = RACE;
  const L = R.x - R.half;
  const sign = (text, z) => {
    const l = makeLabel(text, { bg: 'rgba(255,248,225,0.95)', size: 0.8 });
    l.userData.base = new THREE.Vector3(R.x, 3.2, z);
    group.add(l);
    labels.push(l);
  };
  // 구간 묶음: 내 앞뒤 가까운 구간만 그리고 움직인다 (먼 구간은 숨겨서 그래픽 부하를 줄인다)
  const sections = [];
  const sec = (z0, z1) => { const g = new THREE.Group(); g.userData = { z0, z1 }; group.add(g); sections.push(g); return g; };
  const tilesEnd = TILES.z0 + TILES.rows * TILES.size;
  const disc = SWEEPERS.find((s) => s.disc);
  // 바닥: 구간마다 색을 달리 (꽝 발판·물 구간은 비워 둔다)
  const floor = [];
  const strip = (z0, z1, c) => floor.push(box(R.half * 2, 0.5, z1 - z0, R.x, -0.25, (z0 + z1) / 2, c));
  const [W1, W2] = WATERS;
  strip(R.z0, R.gate, 0xf3e3c3); // 대기실
  strip(R.gate, -103, 0xa8d8a0); // 통나무
  strip(-103, -84, 0xf5d6a8); // 쿠션 주먹
  strip(-84, -70, 0xb5c9ef); // 노란 막대
  strip(-70, -61, 0xd8ecc0); // 줄넘기
  strip(-61, BELT.z0, 0xe3d6f5); // 회전문
  strip(BELT.z0, BELT.z1, 0x6f7fb8); // 거꾸로 길 (위에 흐르는 띠)
  strip(BELT.z1, -16, 0xb5c9ef); // 십자 막대
  strip(-16, W1.z0, 0xcdeee3); // 선풍기
  strip(W1.z1, disc.z - disc.disc.r - 0.4, 0xf3e3c3);
  strip(disc.z - disc.disc.r - 0.4, TILES.z0, 0xb5c9ef); // 원판
  strip(tilesEnd, W2.z0, 0xf3e3c3); // 종이 문
  strip(W2.z1, 84, 0xd8ecc0); // 도토리
  strip(84, R.finish, 0xf0b9b0); // 흔들 망치
  strip(R.finish, R.z1, 0xf3e3c3); // 결승선 뒤
  for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) floor.push(box(1, 0.52, 0.5, L + 0.5 + i, -0.25, R.finish + 0.25 + j * 0.5, (i + j) % 2 ? 0xffffff : 0xe8584a));
  // 양옆 낮은 난간 (물 구간은 가장자리 기둥만) · 앞뒤 벽
  const rail = (z0, z1) => { for (const k of [-1, 1]) floor.push(box(0.3, 0.7, z1 - z0, R.x + k * (R.half + 0.15), 0.35, (z0 + z1) / 2, 0xffc531)); };
  rail(R.z0, W1.z0); rail(W1.z1, W2.z0); rail(W2.z1, R.z1);
  for (const z of [R.z0 - 0.15, R.z1 + 0.15]) floor.push(box(R.half * 2 + 0.6, 0.7, 0.3, R.x, 0.35, z, 0xffc531));
  // 결승선 아치
  for (const k of [-1, 1]) floor.push(box(0.4, 4, 0.4, R.x + k * (R.half + 0.2), 2, R.finish, 0xe8584a));
  floor.push(box(R.half * 2 + 0.8, 0.6, 0.5, R.x, 4.2, R.finish, 0xffffff));
  // 움직이지 않는 틀은 모두 바닥과 한 덩어리로 (그리는 횟수를 줄인다)
  for (const s of SWEEPERS) floor.push(...sweeperParts(s).post.map((g) => g.translate(R.x, 0, s.z)));
  for (const h of HAMMERS) {
    const c = HAMMER_FRAME[h.kind];
    for (const k of [-1, 1]) floor.push(box(0.35, HAMMER_Y + HAMMER_ARM + 0.4, 0.35, R.x + k * (R.half + 0.2), (HAMMER_Y + HAMMER_ARM + 0.4) / 2, h.z, c));
    floor.push(box(R.half * 2 + 0.8, 0.35, 0.35, R.x, HAMMER_Y + HAMMER_ARM + 0.2, h.z, c));
  }
  for (const p of PUNCHES) floor.push(box(0.5, 1.6, 1.8, R.x + p.side * (R.half + 0.4), 0.8, p.z, 0x8fd3f7)); // 쿠션 주먹 받침
  for (const rp of ROPES) for (const k of [-1, 1]) { // 줄넘기 허수아비
    const x = R.x + k * (R.half + 0.4);
    floor.push(paint(new THREE.CylinderGeometry(0.12, 0.12, 2, 8).translate(x, 1, rp.z), 0x8c6a4f), box(0.12, 0.12, 1.4, x, 1.5, rp.z, 0x8c6a4f));
    floor.push(paint(new THREE.SphereGeometry(0.45, 12, 10).translate(x, 2.3, rp.z), 0xf3d9a4), paint(new THREE.CylinderGeometry(0.6, 0.5, 0.3, 12).translate(x, 2.75, rp.z), 0xe8a33a));
  }
  for (const z of [BELT.z0, BELT.z1]) floor.push(paint(new THREE.CylinderGeometry(0.35, 0.35, R.half * 2, 12).rotateZ(Math.PI / 2).translate(R.x, 0.05, z), 0x6f7fb8)); // 거꾸로 길 양끝 굴대
  for (const z of FANS) floor.push(box(0.5, 1.4, 0.5, L - 0.6, 0.7, z, 0x8c6a4f), paint(new THREE.TorusGeometry(1.25, 0.08, 6, 24).rotateY(Math.PI / 2).translate(L - 0.3, 1.6, z), 0xffffff));
  for (const s of SEESAWS) floor.push(box(0.7, 4.2, 2.2, R.x, -2, s.z, 0x8c6a4f)); // 시소 받침 (물속에서 올라온다)
  for (const dz of DOORS.zs) { // 종이 문 틀
    for (const x of [...DOOR_POSTS, L, L + R.half * 2]) floor.push(box(0.3, 2.7, 0.4, x, 1.35, dz, 0x8c6a4f));
    floor.push(box(R.half * 2 + 0.4, 0.35, 0.45, R.x, 2.8, dz, 0x6f4a26));
  }
  group.add(solid(floor));
  // 아래 멀리 물 (꽝 발판·물 구간 틈으로 보인다)
  const water = new THREE.Mesh(new THREE.PlaneGeometry(240, 420).rotateX(-Math.PI / 2), basic(0x7fc8e8));
  water.position.set(R.x, -4, (R.z0 + R.z1) / 2);
  group.add(water);

  sign('⏳ 출발 대기실', R.gate - 3);
  sign('🪵 굴러오는 통나무: 옆으로 피하거나 점프!', R.gate + 4);
  sign('🥊 쿠션 주먹: 움츠리면 곧 튀어나와요', -102);
  sign('🌀 빙글 막대: 다가올 때 점프!', -83);
  sign('🪢 줄넘기 둘: 줄이 발밑에 올 때 점프!', -70.5);
  sign('🚪 회전문: 빈칸으로 쏙!', -59.5);
  sign('↩️ 거꾸로 길: 사과를 피하며 힘껏!', BELT.z0 - 0.5);
  sign('🌀 십자 막대: 끝 공도 조심!', -29.5);
  sign('🌸 선풍기: 바람이 옆으로 밀어요', -15.5);
  sign('⚖️ 시소: 가운데로 건너요', W1.z0 - 1);
  sign('💿 빙글 원판: 서면 몸이 돌아가요', disc.z - disc.disc.r - 0.5);
  sign('❓ 꽝 발판: 진짜 발판을 찾아요', TILES.z0 - 1.5);
  sign('📜 종이 문: 진짜 종이 문을 찾아요', DOORS.zs[0] - 1.5);
  sign('🏛️ 오르락 기둥: 올라온 기둥으로!', W2.z0 - 1);
  sign('🌰 도토리: 그림자를 피해요', W2.z1 + 1.5);
  sign('🔨 흔들 망치: 때를 보고 지나가요', 84.5);
  const finish = makeLabel('🏁 결승선', { bg: 'rgba(255,240,240,0.95)', size: 1 });
  finish.userData.base = new THREE.Vector3(R.x, 5.2, R.finish);
  group.add(finish);
  labels.push(finish);

  // 출발 문: 달리기가 시작되면 아래로 내려간다
  const gate = solid([box(R.half * 2, 1.4, 0.3, R.x, 0.7, R.gate, 0xe8584a), box(R.half * 2, 0.25, 0.32, R.x, 1.2, R.gate, 0xffffff)]);
  group.add(gate);

  // 굴러오는 통나무 (한꺼번에 보이는 수만큼 만들어 두고 돌려쓴다)
  const logSec = sec(R.gate, -103);
  const logGeo = logGeometry(LOG_LEN);
  const logs = Array.from({ length: Math.ceil((LOG.from - LOG.to) / LOG.speed / LOG.every) + 1 }, () => {
    const m = addOutline(new THREE.Mesh(logGeo, vertexColorToon), 0.02);
    logSec.add(m);
    return m;
  });
  const chunkGeo = logGeometry(LOG_LEN / CHUNKS - 0.08);
  const chunks = Array.from({ length: Math.ceil(LOG_BREAK / LOG.every) + 1 }, () => Array.from({ length: CHUNKS }, () => {
    const m = addOutline(new THREE.Mesh(chunkGeo, vertexColorToon), 0.02);
    m.visible = false;
    logSec.add(m);
    return m;
  }));
  // 쿠션 주먹: 받침에서 안쪽(+x 가 길 가운데)으로 막대가 늘어나고 끝에 쿠션
  const punchSec = sec(-103, -84);
  const punches = PUNCHES.map((p) => {
    const g = new THREE.Group();
    g.position.set(R.x + p.side * R.half, 0, p.z);
    g.rotation.y = p.side > 0 ? Math.PI : 0;
    const rod = addOutline(new THREE.Mesh(merged(stripes(0.12, 1, 4, 0xffffff, 0x6fc1ff).map((s) => s.rotateZ(Math.PI / 2).translate(0.5, 0.8, 0))), vertexColorToon), 0.015);
    const fist = addOutline(new THREE.Mesh(ball(0.8 * PUNCH.size, 0, 0, 0, p.i % 2 ? 0xffd23f : 0xff8fb1).scale(0.6, 1, 1.25).translate(0, 0.9, 0), vertexColorToon), 0.02);
    g.add(rod, fist);
    punchSec.add(g);
    return { rod, fist };
  });
  // 빙글 막대: 도는 부분 (+ 원판). 막대마다 구간
  const sweepers = SWEEPERS.map((s) => {
    const r = (s.disc?.r ?? s.len + (s.tip ?? 0)) + 1;
    const g = sec(s.z - r, s.z + r);
    const p = sweeperParts(s);
    const spin = new THREE.Group();
    spin.position.set(R.x, 0, s.z);
    spin.add(...p.spin);
    g.add(spin);
    if (p.disc) { p.disc.position.set(R.x, 0, s.z); g.add(p.disc); }
    return { spin, disc: p.disc, tips: p.tips ?? [] };
  });
  // 줄넘기 줄: 축(높이 ROPE.y)을 따라 처진 줄이 돈다
  const ropeSec = sec(ROPES[0].z - 3, ROPES.at(-1).z + 3);
  const pts = [];
  for (let i = 0; i <= 24; i++) { const x = -R.half - 0.4 + (i / 24) * (R.half * 2 + 0.8); pts.push(new THREE.Vector3(x, -ROPE.r * (1 - (x / (R.half + 0.4)) ** 2), 0)); }
  const ropeGeo = paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.07, 6), 0xe8584a);
  const ropes = ROPES.map((rp) => {
    const m = addOutline(new THREE.Mesh(ropeGeo, vertexColorToon), 0.01);
    m.position.set(R.x, ROPE.y, rp.z);
    ropeSec.add(m);
    return m;
  });
  // 회전문
  const turnSec = sec(-60, -48);
  const turns = TURNS.map((d, i) => {
    const parts = [paint(new THREE.CylinderGeometry(0.2, 0.2, 1.7, 10).translate(0, 0.85, 0), 0xffffff), ball(0.3, 0, 1.8, 0, 0xffd23f)];
    for (let k = 0; k < 4; k++) parts.push(box(TURN_R - 0.2, 1.1, 0.14, (TURN_R - 0.2) / 2 + 0.15, 0.7, 0, i % 2 ? 0x9be38a : 0xc6a6f0).rotateY(k * Math.PI / 2));
    const m = solid(parts);
    m.position.set(d.x, 0, d.z);
    turnSec.add(m);
    return m;
  });
  // 거꾸로 길: 흐르는 무늬 띠 + 굴러오는 사과
  const beltSec = sec(BELT.z0, BELT.z1);
  const beltTex = canvasTex((c) => {
    c.fillStyle = '#ffe9a8'; c.fillRect(0, 0, 128, 128);
    c.strokeStyle = '#f0a04b'; c.lineWidth = 16; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(14, 90); c.lineTo(64, 40); c.lineTo(114, 90); c.stroke(); // 출발 쪽(-z)을 가리키는 꺾쇠
  });
  beltTex.wrapS = beltTex.wrapT = THREE.RepeatWrapping;
  beltTex.repeat.set(3, (BELT.z1 - BELT.z0) / 4);
  const belt = new THREE.Mesh(new THREE.PlaneGeometry(R.half * 2 - 0.2, BELT.z1 - BELT.z0).rotateX(-Math.PI / 2), toon(0xffffff, { map: beltTex }));
  belt.position.set(R.x, 0.01, (BELT.z0 + BELT.z1) / 2);
  beltSec.add(belt);
  const appleGeo = merged([ball(BELT.apple, 0, 0, 0, 0xe8584a), paint(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6).translate(0, 0.6, 0), 0x6f4a26), paint(new THREE.SphereGeometry(0.18, 8, 6).scale(1.4, 0.4, 0.8).translate(0.2, 0.68, 0), 0x7cc35a)]);
  const apples = BELT.lanes.map(() => { const m = addOutline(new THREE.Mesh(appleGeo, vertexColorToon), 0.02); beltSec.add(m); return m; });
  // 꽃 선풍기: 꽃잎 날개 + 바람 줄기 (줄기는 한 번에 그리는 InstancedMesh)
  const fanSec = sec(-16, 0);
  const fanGeo = [paint(new THREE.SphereGeometry(0.32, 12, 8).scale(0.6, 1, 1), 0xffd23f)];
  for (let k = 0; k < 5; k++) fanGeo.push(paint(new THREE.SphereGeometry(0.5, 10, 8).scale(0.25, 1, 0.55).translate(0, 0.65, 0).rotateX(k * 2 * Math.PI / 5), 0xff9fb8));
  const fanMerged = merged(fanGeo);
  const fans = FANS.map((z) => { const m = addOutline(new THREE.Mesh(fanMerged, vertexColorToon), 0.015); m.position.set(L - 0.3, 1.6, z); fanSec.add(m); return m; });
  const STREAKS = 18;
  const streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.07, 0.07), basic(0x6fc1ff, { transparent: true, opacity: 0.8 }), STREAKS);
  streaks.frustumCulled = false;
  streaks.userData.seed = Array.from({ length: STREAKS }, (_, i) => ({ ph: (i * 0.37) % 1, y: 0.5 + ((i * 0.61) % 1) * 1.8, z: FANS[i % 2] + (((i * 0.83) % 1) - 0.5) * 2.4 }));
  fanSec.add(streaks);
  // 시소 널빤지
  const seeSec = sec(W1.z0, W1.z1);
  const seesaws = SEESAWS.map((s) => {
    const m = solid([box(SEESAW.half * 2, 0.35, SEESAW.depth, 0, 0, 0, s.k % 2 ? 0xffc531 : 0x8fd3f7), box(0.5, 0.37, SEESAW.depth + 0.02, 0, 0, 0, 0xffffff)]);
    m.position.set(R.x, 0.2, s.z);
    seeSec.add(m);
    return m;
  });
  // 꽝 발판 (진짜·꽝은 똑같이 보인다). 줄마다 모양: 색 발판 · 물음표 흔들 발판 · 젤리
  const tileSec = sec(TILES.z0, tilesEnd);
  const tileGeo = paint(new THREE.BoxGeometry(TILES.size - 0.15, 0.4, TILES.size - 0.15), 0xffffff);
  const jellyGeo = paint(new THREE.CapsuleGeometry(0.6, 2.4, 4, 12).rotateZ(Math.PI / 2).scale(1, 0.55, 2.7), 0xffffff);
  const tiles = Array.from({ length: TILES.cols * TILES.rows }, (_, i) => {
    const c = tileCenter(i);
    const kind = tileKind(i);
    const row = Math.floor(i / TILES.cols);
    const m = kind === 'jelly'
      ? new THREE.Mesh(jellyGeo, toon(JELLY[(i + row) % JELLY.length], { transparent: true, opacity: 0.9 }))
      : new THREE.Mesh(tileGeo, toon(kind === 'shake' ? 0xffe9a8 : (i + row) % 2 ? 0xc6a6f0 : 0xb0e0f0, { transparent: true }));
    addOutline(m, 0.02);
    const y = kind === 'jelly' ? 0.08 - 0.33 : -0.2; // 젤리 윗면도 바닥 높이쯤
    m.position.set(c.x, y, c.z);
    m.userData = { kind, x: c.x, y, z: c.z, line: m.children[0], op: m.material.opacity };
    if (kind === 'shake') {
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2).rotateX(-Math.PI / 2), Q_MAT);
      q.position.y = 0.21;
      const crack = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), CRACK_MAT);
      crack.position.y = 0.22;
      crack.visible = false;
      m.add(q, crack);
      m.userData.crack = crack;
    }
    tileSec.add(m);
    return m;
  });
  // 종이 문 다섯 (진짜·가짜 똑같이 보인다). 아래 경첩으로 뒤로 넘어간다
  const doorSec = sec(DOORS.zs[0] - 3, DOORS.zs.at(-1) + 3);
  const doorGeo = new THREE.BoxGeometry(DOORS.w - 0.1, 2.45, 0.08).translate(0, 1.23, 0);
  const doors = DOORS.zs.flatMap((dz) => DOORS.xs.map((x) => {
    const d = addOutline(new THREE.Mesh(doorGeo, PAPER_MAT), 0.015);
    d.position.set(x, 0, dz);
    doorSec.add(d);
    return d;
  }));
  // 오르락 기둥 3 × 3: 한 번에 그리는 InstancedMesh (기둥마다 색만 다르게)
  const pilSec = sec(W2.z0, W2.z1);
  const pillarGeo = merged([paint(new THREE.CylinderGeometry(PILLAR.r, PILLAR.r, 5, 20).translate(0, -2.5, 0), 0xffffff), paint(new THREE.CylinderGeometry(PILLAR.r + 0.02, PILLAR.r + 0.02, 0.3, 20).translate(0, -0.15, 0), 0xdddddd)]);
  const pillars = new THREE.InstancedMesh(pillarGeo, vertexColorToon, PILLARS.length);
  const PCOL = [0xff9fb8, 0xffd23f, 0x9be38a, 0x8fd3f7, 0xc6a6f0];
  PILLARS.forEach((p, i) => pillars.setColorAt(i, new THREE.Color(PCOL[(p.r + p.c) % PCOL.length]).lerp(new THREE.Color(0xffffff), 0.35)));
  pillars.frustumCulled = false;
  addOutline(pillars, 0.02);
  pilSec.add(pillars);
  // 기둥 사이 물: 기둥 꼭대기가 이 높이(PILLAR.sunk)보다 내려가면 물에 잠겨 보인다 (= 서 있으면 퐁당)
  const pond = new THREE.Mesh(new THREE.PlaneGeometry(R.half * 2 + 0.6, W2.z1 - W2.z0 + 0.4).rotateX(-Math.PI / 2), basic(0x6fc1ec, { transparent: true, opacity: 0.82, depthWrite: false }));
  pond.position.set(R.x, PILLAR.sunk, (W2.z0 + W2.z1) / 2);
  pilSec.add(pond);
  // 하늘에서 도토리 + 그림자
  const acornSec = sec(W2.z1, 84);
  const acornGeo = merged([
    paint(new THREE.SphereGeometry(0.7, 14, 10).scale(1, 1.2, 1), 0xb5793f),
    paint(new THREE.SphereGeometry(0.78, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(0, 0.45, 0), 0xd8a868),
    paint(new THREE.CylinderGeometry(0.07, 0.07, 0.35, 6).translate(0, 1.0, 0), 0x6f4a26),
  ]).scale(ACORN.size, ACORN.size, ACORN.size);
  const acorns = Array.from({ length: ACORN.n }, () => {
    const n = addOutline(new THREE.Mesh(acornGeo, vertexColorToon), 0.02);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), basic(0x3b2a1d, { transparent: true, opacity: 0, depthWrite: false }));
    sh.position.y = 0.02;
    acornSec.add(n, sh);
    return { n, sh, landed: -1 };
  });
  // 흔들 망치: 가로대에 매달린 자루 + 머리 (망치마다 구간)
  const hammers = HAMMERS.map((h) => {
    const g = new THREE.Group();
    g.position.set(R.x, HAMMER_Y + HAMMER_ARM, h.z);
    g.add(solid(hammerParts(h)));
    sec(h.z - 2, h.z + 2).add(g);
    return g;
  });
  return { gate, sections, logs, chunks, punches, sweepers, ropes, turns, belt: beltTex, apples, fans, streaks, seesaws, tiles, doors, pillars, acorns, hammers };
}

// toast(글) · getRoom() · villageGroup / villageLabels: 광장 포탈을 마을과 함께 보이고 숨기려고
// 경주장 그림은 하나만 만들어, 내가 있는 방 자리(slot)로 옮겨 그린다 (방마다 같은 모양)
export function createRace({ scene, toast, getRoom, villageGroup, villageLabels }) {
  const group = new THREE.Group();
  group.visible = false;
  const labels = [];
  const course = buildCourse(group, labels);
  const exits = RACE_EXITS.map((p) => {
    const portal = buildPortal(p);
    group.add(portal.group, portal.label);
    labels.push(portal.label);
    return portal;
  });
  // 이름표는 자리 옮김을 받지 않는 따로 묶음에 두고 (main.js 가 매 장면 base 로 자리를 정한다), 자리를 옮길 때 base.x 를 고친다
  const labelGroup = new THREE.Group();
  for (const l of labels) { l.userData.lx = l.userData.base.x; labelGroup.add(l); }
  scene.add(group, labelGroup);
  let slot = -1; // 처음 들어설 때 자리로 옮긴다
  const setSlot = (k) => {
    if (k === slot) return;
    slot = k;
    group.position.x = slotOff(k);
    for (const l of labels) l.userData.base.x = l.userData.lx + slotOff(k);
  };
  const play = buildPortal(PLAY_PORTAL);
  villageGroup.add(play.group, play.label);
  villageLabels.push(play.label);

  const panel = document.getElementById('play-panel');
  const roomBox = document.getElementById('race-room');
  const hud = document.getElementById('race-hud');
  let st0seed = -1;
  let st = null; // 내 방 (server/race.js 'race'). 방이 없으면 null
  let rooms = []; // 방 목록
  let listOpen = false; // 방 목록 창을 보는 중
  let real = tilesOf(1);
  let endAt = 0; // 이 단계가 끝나는 때 (performance.now 기준 ms)
  let offset = 0; // 서버 시각 - 내 시각 (ms): 장애물이 모두에게 같은 자리에 보이게
  let push = null; // 장애물에 맞아 밀려나는 중 { vx, vz, t }
  const sent = { fall: 0, finish: false, exit: false, here: false };
  let atPlay = false;
  let grabbedUntil = 0; // 친구에게 잡혀 느려진 때까지 (performance.now ms)
  let grabAt = -1e9; // 내가 마지막으로 잡은 때
  let shown = '';
  let roomShown = '';
  let burstK = -Infinity; // 부스러기를 이미 터뜨린 마지막 통나무 번호
  let landK = -Infinity; // 바닥에 닿아 먼지를 낸 마지막 통나무 번호
  const brokeAt = new Map(); // 꽝 발판 번호 → 깨진 게 보인 때 (performance.now ms)
  let shakeTile = -1; // 내가 밟고 흔들리는 중인 발판
  let shakeStart = 0;
  let lastT = 0;
  let falling = null; // 빠져서 떨어지는 중 { at, x, z, i: 발판 번호(물은 -1), sent, splash }
  let meChar = null;
  let viewZ = RACE.z0; // 내 z (이 앞뒤 구간만 그린다)
  const M4 = new THREE.Matrix4();
  let realDoors = doorsOf(1); // 종이 문마다 진짜면 true
  const openLocal = new Set(); // 내가 방금 찢은 문 (서버 알림 전에도 열어 둔다)
  const doorOpenAt = new Map(); // 문 번호 → 넘어가기 시작한 때 (ms)
  const doorBump = new Map(); // 가짜 문 번호 → 튕긴 때 (ms)
  const doorOpen = (i) => !!st?.doors?.includes(i) || openLocal.has(i);
  const send = (type, msg) => getRoom()?.send(type, msg);
  const mySid = () => getRoom()?.sessionId;
  const clock = () => (Date.now() + offset) / 1000;
  const ph = () => st?.ph ?? 'none';
  const racer = () => !!st?.racers.includes(mySid());
  const myDone = () => st?.done.findIndex((d) => d[0] === mySid()) ?? -1;

  // 놀이 고르기 → (장애물 달리기) 방 목록
  function openMenu() {
    listOpen = false;
    panel.dataset.view = ''; // 활쏘기 대결 방 목록(duel.js)도 닫힌 것으로
    panel.innerHTML = `<h3>🎪 놀이터</h3>
      <p class="party-note">무엇을 하고 놀까요?</p>
      ${PLAYS.map((o) => `<button type="button" class="party-main" data-act="play" data-id="${o.id}">${o.icon} ${esc(o.name)}</button>
        <p class="party-note">${esc(o.about)}</p>`).join('')}
      <div class="party-btns"><button type="button" data-act="close">닫기</button></div>`;
    panel.classList.remove('hidden');
  }
  function renderList() {
    if (!listOpen) return;
    const row = (r) => `<div class="party-row">
        <span>${esc(r.name)} <small>${r.n}/${r.max}명</small></span>
        ${r.ph !== 'lobby' ? '<small>🏃 경주 중</small>' : r.n >= r.max ? '<small>꽉 찼어요</small>' : `<button type="button" class="join" data-act="join" data-id="${r.id}">들어가기</button>`}
      </div>`;
    panel.innerHTML = `<h3>🏃 장애물 달리기</h3>
      <p class="party-note">친구 방에 들어가거나, 새 방을 만들어요.<br>방장은 친구들이 모두 준비하면 출발할 수 있어요.</p>
      <div class="party-list race-list">${rooms.length ? rooms.map(row).join('') : '<p class="party-note">아직 방이 없어요. 첫 방을 만들어 봐요!</p>'}</div>
      <button type="button" class="party-main" data-act="make">＋ 방 만들기 (내가 방장)</button>
      <div class="party-btns"><button type="button" data-act="back">← 놀이 고르기</button><button type="button" data-act="close">닫기</button></div>`;
  }
  const closeMenu = () => { listOpen = false; panel.classList.add('hidden'); };
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'play' && b.dataset.id === 'race') { listOpen = true; renderList(); send('raceList'); }
    else if (act === 'make') { send('raceMake'); closeMenu(); }
    else if (act === 'join') { send('raceJoin', Number(b.dataset.id)); closeMenu(); }
    else if (act === 'back') openMenu();
    else if (act === 'close') closeMenu();
  });

  // 대기실 창: 방 친구 목록 · 준비 완료 · (방장) 출발 · 방 나가기
  function renderRoom(here) {
    let html = '';
    if (here && st && st.ph === 'lobby') {
      const me = mySid();
      const host = st.host === me;
      const waiting = st.members.filter(([sid, , ready]) => sid !== st.host && !ready).length;
      const meReady = st.members.some(([sid, , ready]) => sid === me && ready);
      const rows = st.members.map(([sid, name, ready]) => `<div class="party-row">
          <span>${sid === st.host ? '👑 ' : ''}${esc(name)}${sid === me ? ' <small>(나)</small>' : ''}</span>
          <small>${sid === st.host ? '방장' : ready ? '✅ 준비 완료' : '⏳ 준비 중'}</small>
        </div>`).join('');
      html = `<h3>🏃 ${esc(st.name)} <small>(${st.members.length}명)</small></h3>
        <div class="party-list">${rows}</div>
        ${host
          ? `<button type="button" class="party-main" data-act="go" ${waiting ? 'disabled' : ''}>🏁 출발!</button>
             <p class="party-note">${waiting ? `친구 ${waiting}명이 아직 준비 중이에요` : st.members.length > 1 ? '모두 준비됐어요! 출발을 눌러요' : '혼자서도 출발할 수 있어요'}</p>`
          : `<button type="button" class="party-main${meReady ? ' off' : ''}" data-act="ready">${meReady ? '준비 취소' : '✅ 준비 완료'}</button>
             <p class="party-note">모두 준비하면 방장 👑 이 출발을 눌러요</p>`}
        <div class="party-btns"><button type="button" data-act="leave">방 나가기</button></div>`;
    }
    if (html === roomShown) return;
    roomShown = html;
    roomBox.innerHTML = html;
    roomBox.classList.toggle('hidden', !html);
  }
  roomBox.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    if (act === 'go') send('raceGo');
    else if (act === 'ready') send('raceReady', !st?.members.some(([sid, , ready]) => sid === mySid() && ready));
    else if (act === 'leave') send('raceLeave');
  });

  function hudText() {
    const sec = Math.max(0, Math.ceil((endAt - performance.now()) / 1000));
    const mmss = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    if (!st) return '🏃 장애물 달리기<br><small>방이 없어요. 포탈로 마을에 돌아가요</small>';
    if (st.ph === 'lobby') return '';
    if (st.ph === 'ready') return `<b class="big">${sec || '출발!'}</b>`;
    if (st.ph === 'run') {
      const k = myDone();
      if (k >= 0) return `🏁 <b>${k + 1}등</b>으로 들어왔어요! +${st.done[k][2]}코인<br><small>다른 친구들을 기다려요 · ${mmss}</small>`;
      return racer() ? `⏱ 남은 시간 <b>${mmss}</b><br><small>결승선까지 달려요!</small>` : `친구들이 달리는 중이에요<br><small>${mmss}</small>`;
    }
    const rows = st.done.map(([, name, coin], i) => `${['🥇', '🥈', '🥉'][i] ?? `${i + 1}.`} ${esc(name)} <small>+${coin}코인</small>`).join('<br>');
    return `🏆 경주 끝!<br>${rows || '<small>아무도 들어오지 못했어요</small>'}`;
  }

  // 통나무: 하늘에서 떨어져 구르다 끝에서 부서진다
  function updateLogs(ct) {
    const logs = logsAt(ct);
    course.logs.forEach((m, i) => {
      const l = logs[i];
      m.visible = !!l;
      if (!l) return;
      // 하늘에서 떨어져 쿵 닿고, 그다음 바닥을 따라 굴러온다 (바닥에 닿은 뒤 굴러간 거리 ÷ 반지름 만큼 돈다: 앞쪽(-z)으로 구르게)
      const age = (LOG.from - l.z) / LOG.speed;
      m.position.set((l.x0 + l.x1) / 2, LOG.r + logLift(age), l.z);
      m.rotation.x = Math.min(0, l.z - LOG.from + LOG_DROP * LOG.speed) / LOG.r;
      if (age >= LOG_DROP && l.k > landK) { // 바닥에 닿는 순간 한 번: 먼지
        landK = l.k;
        FX.burst('dust', 12, m.position.x + group.position.x, 0.15, l.z, { ring: true, floor: 0 });
      }
    });
    // 끝(LOG.to)에 닿은 통나무: 토막 넷으로 쪼개져 튀어 올랐다가 떨어지며 작아진다 + 나무 부스러기 · 먼지
    const life = (LOG.from - LOG.to) / LOG.speed;
    const spin = (LOG.to - LOG.from + LOG_DROP * LOG.speed) / LOG.r; // 부서지는 순간 통나무가 돌아가 있던 각
    for (const set of course.chunks) for (const m of set) m.visible = false;
    let used = 0;
    for (let k = Math.floor((ct - life - LOG_BREAK) / LOG.every); k <= Math.floor((ct - life) / LOG.every); k++) {
      const tb = ct - k * LOG.every - life; // 부서진 지 몇 초
      if (tb < 0 || tb >= LOG_BREAK || used >= course.chunks.length) continue;
      const left = ((k % 2) + 2) % 2 === 0;
      const cx = left ? RACE.x - RACE.half / 2 : RACE.x + RACE.half / 2;
      if (k > burstK && tb < 0.2) { // 부서지는 순간 한 번
        burstK = k;
        const wx = cx + group.position.x;
        FX.burst('wood', 18, wx, LOG.r, LOG.to, { dir: [0, 1], spread: 1.2, power: 0.8 }); // 출발 문(-z) 쪽이 아니라 길 안쪽으로 튄다
        FX.burst('dust', 10, wx, 0.2, LOG.to, { ring: true, floor: 0 });
      }
      const shrink = 1 - THREE.MathUtils.smoothstep(tb, LOG_BREAK * 0.55, LOG_BREAK);
      course.chunks[used++].forEach((m, j) => {
        const side = j - (CHUNKS - 1) / 2; // 가운데에서 몇 번째 토막인지 (-1.5 … 1.5)
        const seg = LOG_LEN / CHUNKS;
        m.visible = shrink > 0.01;
        const reach = RACE.half - seg / 2 - LOG.r * 0.5; // 토막 끝이 양옆 난간 안쪽에 머물게
        m.position.set(
          THREE.MathUtils.clamp(cx + side * seg + side * 1.6 * tb, RACE.x - reach, RACE.x + reach), // 옆으로 벌어지며 (난간에서 멈춘다)
          Math.max(LOG.r * shrink, LOG.r + (2.6 + (j % 2) * 1.2) * tb - 7 * tb * tb), // 튀어 올랐다 떨어진다
          Math.max(RACE.gate + 0.15 + LOG.r + 0.1, LOG.to - LOG.speed * 0.7 * tb), // 굴러오던 쪽으로 조금 더 (출발 문은 넘지 않게)
        );
        m.rotation.set(spin - tb * (6 + j * 2), side * tb * 3, side * tb * 2.5);
        m.scale.setScalar(Math.max(0.01, shrink));
      });
    }
  }

  // 종이 문: 찢어지면 아래 경첩으로 뒤로 털썩 넘어가고, 가짜 문은 부딪히면 통 흔들린다
  function doorLook(d, i) {
    const now = performance.now();
    if (!doorOpen(i)) doorOpenAt.delete(i);
    else if (!doorOpenAt.has(i)) {
      doorOpenAt.set(i, now);
      FX.burst('cloud', 8, d.position.x + group.position.x, 1.3, d.position.z, { dir: [0, 1], power: 0.6 });
    }
    const tb = doorOpenAt.has(i) ? (now - doorOpenAt.get(i)) / 1000 : -1;
    const wb = doorBump.has(i) ? (now - doorBump.get(i)) / 1000 : 9;
    d.rotation.x = tb >= 0 ? (Math.PI / 2) * THREE.MathUtils.smoothstep(tb, 0, 0.45) : wb < 0.6 ? -Math.sin(wb * 30) * Math.exp(-wb * 6) * 0.12 : 0;
  }
  // 도토리: 그림자가 진해지다 쿵 떨어져 통통 튀고 작아지며 사라진다
  function acornLook(a, k, ct) {
    const { x, z, u } = acornAt(k, ct);
    a.sh.position.set(x, 0.02, z);
    a.sh.material.opacity = u < 0.5 ? 0.45 * THREE.MathUtils.smoothstep(u, 0, 0.5) : 0.45 * (1 - THREE.MathUtils.smoothstep(u, 0.6, 0.9));
    a.sh.scale.setScalar(ACORN.r * (0.4 + 0.6 * THREE.MathUtils.smoothstep(u, 0, 0.5)));
    const fall = THREE.MathUtils.smoothstep(u, 0.3, 0.5) ** 2;
    const land = u - 0.5;
    const rest = 0.85 * ACORN.size; // 바닥에 앉은 높이
    a.n.position.set(x, u < 0.5 ? 16 - (16 - rest) * fall : rest + Math.abs(Math.sin(land * 12)) * 0.6 * Math.exp(-land * 8), z);
    const sq = u > 0.5 && u < 0.58 ? 0.7 : 1; // 쿵: 납작
    a.n.scale.set(1 / sq, sq * Math.max(0.01, 1 - THREE.MathUtils.smoothstep(u, 0.8, 1)), 1 / sq);
    a.n.visible = u > 0.28 && u < 0.99;
    const cycle = Math.floor((ct + (k * ACORN.period) / ACORN.n) / ACORN.period);
    if (u >= 0.5 && u < 0.6 && a.landed !== cycle) { a.landed = cycle; FX.burst('dust', 10, x + group.position.x, 0.2, z, { ring: true, floor: 0 }); }
  }

  // 꽝 발판이 깨지는 모습: 색 발판은 기울며 물로 떨어지며 흐려지고, 젤리는 꾹 눌렸다가 퐁 터지고, 물음표 발판은 덜덜 떨다 쑥 빠진다
  function breakTile(m, i, now) {
    const u = m.userData;
    const broke = !!st?.broke.includes(i) || falling?.i === i; // 내가 빠진 발판은 서버 알림 전에 깨진다
    if (!broke) { brokeAt.delete(i); u.popped = false; }
    else if (!brokeAt.has(i)) brokeAt.set(i, now);
    const tb = broke ? (now - brokeAt.get(i)) / 1000 : -1;
    m.position.set(u.x, u.y, u.z);
    m.rotation.set(0, 0, 0);
    m.scale.setScalar(1);
    m.material.opacity = u.op;
    m.visible = true;
    if (u.line) u.line.visible = tb < 0;
    if (u.crack) u.crack.visible = tb >= 0 || shakeTile === i;
    if (tb < 0) {
      if (shakeTile === i && u.kind === 'shake') m.position.x += Math.sin(now * 0.06) * 0.07 * Math.min(1, (now - shakeStart) / 1000 / FAKE_SHAKE + 0.3); // 덜덜
      return;
    }
    const side = i % 2 ? 1 : -1;
    if (u.kind === 'jelly') {
      const SQ = 0.22; // 꾹 눌리는 때
      if (tb < SQ) { const k = Math.sin((tb / SQ) * Math.PI / 2); m.scale.set(1 + 0.25 * k, 1 - 0.5 * k, 1 + 0.12 * k); return; }
      if (!u.popped) { u.popped = true; FX.burst('splash', 16, u.x + group.position.x, 0.2, u.z, { ring: true, floor: -0.3 }); FX.burst('sparkle', 8, u.x + group.position.x, 0.3, u.z); }
      const k = Math.min(1, (tb - SQ) / 0.25);
      m.scale.set(1.25 + 0.35 * k, 0.5 * (1 - k) + 0.05, 1.12 + 0.25 * k);
      m.material.opacity = u.op * (1 - k);
      m.visible = k < 1;
      return;
    }
    const T = u.kind === 'shake' ? 0.7 : 1.1;
    m.visible = tb < T;
    const drop = u.kind === 'shake' ? 7 * tb * tb : Math.max(0, 3.2 * (tb - 0.12) ** 2 - 0.02);
    m.position.y = u.y - drop - (tb < 0.12 ? 0.06 * Math.sin(tb / 0.12 * Math.PI) : 0); // 색 발판: 살짝 내려앉았다가 기울며 떨어진다
    m.rotation.set(side * tb * (u.kind === 'shake' ? 1.4 : 0.9), 0, -side * tb * 0.6);
    m.material.opacity = u.op * (1 - THREE.MathUtils.smoothstep(tb, T * 0.35, T));
  }

  return {
    group,
    labels,
    attach(r) {
      sent.here = false; // 새로 붙으면 다시 묻는다
      r.onMessage('raceGrabbed', (name) => { grabbedUntil = performance.now() + GRAB.time * 1000; toast(`🤲 ${name} 친구가 나를 잡았어요!`); });
      r.onMessage('raceMsg', (text) => toast(text));
      r.onMessage('raceRooms', (list) => { rooms = list; renderList(); });
      r.onMessage('race', (m) => {
        const wasRun = ph() === 'run';
        st = m;
        if (!m) return;
        endAt = performance.now() + m.left;
        offset = m.now - Date.now();
        if (m.seed !== st0seed) { st0seed = m.seed; openLocal.clear(); }
        real = tilesOf(m.seed);
        realDoors = doorsOf(m.seed);
        if (m.ph !== 'run') sent.finish = false;
        if (m.ph === 'run' && !wasRun && racer()) toast('🏃 출발! 결승선까지 달려요!');
      });
    },
    // 매 장면: 장애물 움직이기
    update(t) {
      play.update(t);
      labelGroup.visible = group.visible;
      if (!group.visible) return;
      for (const p of exits) p.update(t);
      const ct = clock();
      const dt = Math.min(0.1, Math.max(0, t - lastT));
      lastT = t;
      course.gate.position.y += ((ph() === 'run' ? -1.6 : 0) - course.gate.position.y) * 0.15;
      // 내 뒤 15m ~ 앞 70m 구간만 그리고 움직인다 (카메라가 뒤에서 앞을 본다)
      for (const g of course.sections) g.visible = g.userData.z1 > viewZ - 15 && g.userData.z0 < viewZ + 70;
      const on = (m) => m.parent.visible;
      if (on(course.logs[0])) updateLogs(ct);
      if (on(course.punches[0].rod.parent)) PUNCHES.forEach((p, i) => {
        const { ext } = punchAt(p, ct);
        const { rod, fist } = course.punches[i];
        rod.scale.x = Math.max(0.05, ext);
        fist.position.x = ext + 0.3 * PUNCH.size;
        const sq = ext > PUNCH.reach - 0.3 && (ct * 0.6 + i * 0.25) % 1 < 0.3 ? 0.75 : 1; // 내미는 순간 납작
        fist.scale.set(sq, 1, 1 / sq);
      });
      SWEEPERS.forEach((s, i) => {
        const v = course.sweepers[i];
        if (!on(v.spin)) return;
        v.spin.rotation.y = -sweepAngle(s, ct);
        if (v.disc) v.disc.rotation.y = -s.disc.w * ct;
        v.tips.forEach((m, k) => { const q = 1 + 0.12 * Math.sin(ct * 9 + k * 1.6); m.scale.set(q, 1 / q, q); }); // 말랑한 공이 말랑말랑
      });
      if (on(course.ropes[0])) ROPES.forEach((rp, i) => { course.ropes[i].rotation.x = -ropeAngle(rp, ct); });
      if (on(course.turns[0])) TURNS.forEach((d, i) => { course.turns[i].rotation.y = turnAngle(d, ct); });
      if (on(course.apples[0])) {
        course.belt.offset.y = -((ct * BELT.speed / 4) % 1); // 띠 무늬 한 칸 = 4m
        applesAt(ct).forEach((a, i) => {
          const m = course.apples[i];
          m.position.set(a.x, BELT.apple, a.z);
          m.rotation.x = (a.z - BELT.z1) / BELT.apple;
          m.visible = a.u < 0.97;
        });
      }
      if (on(course.fans[0])) {
        const blow = fanOn(ct);
        for (const f of course.fans) f.rotation.x += (blow ? 20 : 2) * dt;
        const S = course.streaks;
        S.visible = blow;
        S.userData.seed.forEach((d, i) => {
          const u = (ct * 0.9 + d.ph) % 1;
          M4.makeScale(Math.sin(u * Math.PI) * 1.2 + 0.1, 1, 1).setPosition(RACE.x - RACE.half + u * 11.5, d.y, d.z);
          S.setMatrixAt(i, M4);
        });
        S.instanceMatrix.needsUpdate = true;
      }
      if (on(course.seesaws[0])) SEESAWS.forEach((sw, i) => { course.seesaws[i].rotation.z = seesawTilt(sw, ct); });
      if (on(course.pillars)) {
        PILLARS.forEach((p, i) => { M4.makeTranslation(p.x, pillarY(p, ct), p.z); course.pillars.setMatrixAt(i, M4); });
        course.pillars.instanceMatrix.needsUpdate = true;
      }
      if (on(course.doors[0])) course.doors.forEach((d, i) => doorLook(d, i));
      if (on(course.acorns[0].n)) course.acorns.forEach((a, k) => acornLook(a, k, ct));
      HAMMERS.forEach((h, i) => { if (on(course.hammers[i])) course.hammers[i].rotation.z = Math.asin((hammerX(h, ct) - RACE.x) / HAMMER_ARM); });
      if (on(course.tiles[0])) { const now = performance.now(); course.tiles.forEach((m, i) => breakTile(m, i, now)); }
    },
    // 서 있는 높이 (시소·기둥 위): character.js 가 캐릭터마다 쓴다 (경주장 밖이면 0)
    ground(wx, z, char) {
      if (!group.visible) return 0;
      if (falling && char === meChar) return fallDrop((performance.now() - falling.at) / 1000);
      return groundAt(wx - group.position.x, z, clock()) ?? 0;
    },
    // 잡기: 경주장에서 곁에 있는 가장 가까운 친구 { sid, char } (없으면 null). others: sid → { char }
    catchable(me, others) {
      if (!inRace(me.x, me.z) || performance.now() - grabAt < GRAB.again * 1000) return null;
      let best = null;
      let bd = GRAB.reach;
      for (const [sid, { char }] of others) { const d = Math.hypot(char.x - me.x, char.z - me.z); if (d < bd) { bd = d; best = { sid, char }; } }
      return best;
    },
    // F: 곁의 친구를 잡는다. 잡았으면 그 친구 캐릭터
    grab(me, others) {
      const t = this.catchable(me, others);
      if (!t) return null;
      grabAt = performance.now();
      send('raceGrab', t.sid);
      return t.char;
    },
    // 걷기·달리기 빠르기에 곱한다 (잡힌 동안 느려진다)
    slow: () => (performance.now() < grabbedUntil ? GRAB.slow : 1),
    // 광장 놀이터 포탈에 들어서면 놀이 고르기 창
    checkPlay(me) {
      const d = Math.hypot(me.x - PLAY_PORTAL.x, me.z - PLAY_PORTAL.z);
      if (d < PORTAL.reach && !atPlay) openMenu();
      if (d > 3) closeMenu();
      atPlay = d < PORTAL.reach;
    },
    // 매 장면 (내가 움직인 뒤): 대기실 창 · 출발 문 · 장애물에 맞기 · 꽝 발판 · 결승선 · 나가는 포탈
    // airborne: 뛰어오른 중 · hurt: 넘어져 있는 중 · stun(): 넘어지게 하기
    step(me, dt, { airborne, hurt, stun }) {
      const here = inRace(me.x, me.z);
      if (here && !sent.here) send('raceHi'); // 들어서면 내 방을 묻는다
      sent.here = here;
      renderRoom(here);
      const text = here ? hudText() : '';
      hud.classList.toggle('hidden', !text);
      if (text !== shown) { hud.innerHTML = text; shown = text; }
      if (!here) { push = null; sent.exit = false; return; }
      setSlot(raceSlot(me.x, me.z));
      const off = slotOff(slot);
      const x = me.x - off; // 아래는 모두 자리 0 좌표로 잰다
      viewZ = me.z;
      meChar = me;
      // 떨어지는 중: 그 자리에서 아래로 쑥 떨어져 물에 퐁당 → 서버에 알리고, 다시 서는 자리로 옮겨질 때까지 못 움직인다
      if (falling) {
        const tf = (performance.now() - falling.at) / 1000;
        if (falling.sent && Math.hypot(me.x - falling.x, me.z - falling.z) > 1) falling = null; // 옮겨졌다
        else if (tf > FALL_TIME + 2) { falling = null; me.setPose(me.x, me.z, me.targetRot); } // 서버가 안 받아 주면 그 자리에 다시 선다
        else {
          push = null;
          me.setPose(falling.x, falling.z, me.targetRot);
          const wy = waterY(falling.z);
          if (!falling.splash && fallDrop(tf) < wy + 0.2) { falling.splash = true; FX.burst('splash', 18, falling.x, wy, falling.z, { ring: true, floor: wy - 0.5 }); }
          if (!falling.sent && tf >= FALL_TIME) { falling.sent = true; send('raceFall', falling.i); }
          return;
        }
      }
      // 출발 문: 달리는 친구에게만 열린다
      if (!(ph() === 'run' && racer()) && me.z > RACE.gate - PLAYER_RADIUS && me.z < RACE.gate + 1) me.setPose(me.x, RACE.gate - PLAYER_RADIUS, me.targetRot);
      if (push) {
        const [nx, nz] = resolveMove(me.x, me.z, me.x + push.vx * dt, me.z + push.vz * dt);
        me.setPose(nx, nz, me.targetRot);
        if ((push.t -= dt) <= 0) push = null;
      }
      const ct = clock();
      const hit = (vx, vz, t = 0.35) => { push = { vx, vz, t }; stun(); };
      // 빙글 원판 위에 서 있으면 원판과 함께 돈다 (뛰어오른 동안은 안 돈다)
      for (const s of SWEEPERS) {
        if (!s.disc || airborne || push) continue;
        const dx = x - RACE.x;
        const dz = me.z - s.z;
        if (Math.hypot(dx, dz) < s.disc.r) {
          const [nx, nz] = resolveMove(me.x, me.z, me.x - s.disc.w * dz * dt, me.z + s.disc.w * dx * dt);
          me.setPose(nx, nz, me.targetRot);
        }
      }
      // 저절로 밀리는 곳: 거꾸로 길(출발 쪽으로) · 선풍기 바람(오른쪽으로) · 기운 시소(낮은 쪽으로)
      let dx = 0;
      let dz = 0;
      if (!airborne && me.z > BELT.z0 && me.z < BELT.z1) dz -= BELT.speed;
      if (fanOn(ct) && FANS.some((fz) => Math.abs(me.z - fz) < FAN.reach)) dx += FAN.push;
      if (!airborne) for (const sw of SEESAWS) if (Math.abs(me.z - sw.z) < SEESAW.depth / 2 && Math.abs(x - RACE.x) < SEESAW.half) dx -= 7 * Math.sin(seesawTilt(sw, ct));
      if (dx || dz) {
        const [nx, nz] = resolveMove(me.x, me.z, me.x + dx * dt, me.z + dz * dt);
        me.setPose(nx, nz, me.targetRot);
      }
      // 종이 문: 진짜는 찢고 지나가고 (방 친구들에게도 열린다), 가짜는 단단해서 튕겨 나온다
      DOORS.zs.forEach((dz, w) => {
        if (!(me.z > dz - PLAYER_RADIUS - 0.1 && me.z < dz + 0.5)) return;
        const col = doorAt(x);
        const di = w * 5 + col;
        if (col >= 0 && !doorOpen(di)) {
          if (realDoors[di]) { openLocal.add(di); send('raceDoor', di); toast('📜 부욱! 진짜 종이 문이에요'); }
          else {
            me.setPose(me.x, dz - PLAYER_RADIUS - 0.15, me.targetRot);
            if (!push) { hit(0, -6); doorBump.set(di, performance.now()); toast('🚪 통! 단단한 가짜 문이에요. 다른 문으로!'); }
          }
        }
      });
      if (!push && !hurt) {
        const R = PLAYER_RADIUS;
        // 쿠션 주먹: 튀어나온 주먹에 닿으면 길 가운데 쪽으로 밀려난다
        for (const p of PUNCHES) {
          const f = punchAt(p, ct);
          if (!push && f.ext > 0.6 && Math.abs(x - f.x) < 0.5 * PUNCH.size + R && Math.abs(me.z - p.z) < PUNCH.size + R) { hit(-p.side * (f.punching ? PUNCH.push : 5), 0, f.punching ? PUNCH.time : 0.35); toast('🥊 퐁! 쿠션 주먹에 맞았어요'); }
        }
        // 줄넘기: 줄이 발 높이로 지나갈 때 서 있으면 걸린다
        if (!airborne && !push) {
          for (const rp of ROPES) {
            const r = ropeAt(rp, x, ct);
            if (!push && r.y < 0.8 && Math.abs(me.z - r.z) < R + 0.1) { hit(0, -6); toast('🪢 줄에 걸렸어요! 줄이 발밑에 올 때 점프!'); }
          }
        }
        // 회전문: 문짝에 닿으면 문짝이 도는 쪽으로 밀려난다
        for (const d of TURNS) {
          if (push) break;
          const ddx = x - d.x;
          const ddz = me.z - d.z;
          const dist = Math.hypot(ddx, ddz);
          if (dist > TURN_R + R || dist < 0.2) continue;
          const phi = Math.atan2(ddz, ddx);
          let diff = (phi + turnAngle(d, ct)) % (Math.PI / 2);
          if (diff < 0) diff += Math.PI / 2;
          if (diff > Math.PI / 4) diff -= Math.PI / 2; // 가장 가까운 문짝까지 각
          if (dist * Math.abs(Math.sin(diff)) < 0.1 + R) {
            const k = -d.dir * 6; // 문짝이 도는 쪽 (atan2 각으로 -dir)
            hit(-Math.sin(phi) * k, Math.cos(phi) * k, 0.25);
            toast('🚪 회전문에 밀렸어요! 빈칸으로 쏙 들어가요');
          }
        }
        // 굴러오는 사과
        if (!airborne && !push) for (const a of applesAt(ct)) if (Math.abs(x - a.x) < BELT.apple + R && Math.abs(me.z - a.z) < BELT.apple + R && a.u < 0.97) { hit(0, -7); toast('🍎 데굴! 사과에 맞았어요'); break; }
        // 도토리: 떨어지는 순간 그 자리에 있으면
        for (let k = 0; k < ACORN.n && !push; k++) {
          const a = acornAt(k, ct);
          const d = Math.hypot(x - a.x, me.z - a.z);
          if (a.u > 0.49 && a.u < 0.57 && d < ACORN.r + R) { hit(((x - a.x) / (d || 1)) * 8, ((me.z - a.z) / (d || 1)) * 8); toast('🌰 쿵! 도토리에 맞았어요. 그림자를 피해요'); }
        }
        if (!airborne && !push) {
          for (const l of logsAt(ct)) if (logLift((LOG.from - l.z) / LOG.speed) < 0.8 && x > l.x0 - R && x < l.x1 + R && Math.abs(me.z - l.z) < LOG.r + R) { hit(0, -7); toast('🪵 쿵! 통나무에 맞았어요 (점프로 넘을 수 있어요)'); break; }
        }
        for (const s of SWEEPERS) {
          if (airborne || push) break;
          const dx = x - RACE.x;
          const dz = me.z - s.z;
          // 십자는 네 갈래 (막대 둘), 나머지는 양쪽으로 뻗은 막대 하나
          for (let n = 0; n < s.arms / 2 && !push; n++) {
            const a = sweepAngle(s, ct) + n * Math.PI / 2;
            const along = dx * Math.cos(a) + dz * Math.sin(a); // 막대를 따라 잰 자리
            const across = -dx * Math.sin(a) + dz * Math.cos(a); // 막대에서 떨어진 거리
            const tipHit = s.tip && Math.abs(Math.abs(along) - s.len) < s.tip + R && Math.abs(across) < s.tip + R; // 끝 말랑 공
            if ((Math.abs(along) < s.len + R && Math.abs(across) < 0.17 + R) || tipHit) {
              const k = Math.sign(s.w) * Math.sign(along || 1) * (s.tip ? 9 : 8); // 막대가 움직이는 쪽으로 튕긴다
              hit(-Math.sin(a) * k, Math.cos(a) * k);
              toast(s.tip ? '🌀 퐁! 십자 막대에 맞았어요. 다가올 때 점프!' : '🌀 빙글 막대에 맞았어요! 다가올 때 점프!');
            }
          }
        }
        for (const h of HAMMERS) {
          const dx = x - hammerX(h, ct);
          const dz = me.z - h.z;
          const touch = h.round ? Math.hypot(dx / (h.hx + R), dz / (h.hz + R)) < 1 : Math.abs(dx) < h.hx + R && Math.abs(dz) < h.hz + R;
          if (!push && touch) {
            hit(Math.sign(Math.cos(h.w * ct + h.ph) || 1) * h.push, -2, 0.4);
            toast({ hammer: '🔨 쾅! 망치에 맞았어요', squeaky: '🔨 뿅! 뿅망치에 맞았어요', ball: '⚽ 통! 공에 맞았어요' }[h.kind]);
          }
        }
      }
      // 꽝 발판: 밟으면 퐁당 (뛰어오른 동안은 괜찮다)
      const i = tileAt(x, me.z);
      const fake = ph() === 'run' && i >= 0 && !real[i];
      if (!fake) shakeTile = -1;
      else if (i !== shakeTile && !airborne) { shakeTile = i; shakeStart = performance.now(); } // 흔들 발판: 잠깐 덜덜 떨다 빠진다
      const wait = fake && tileKind(i) === 'shake' && !st.broke.includes(i) ? FAKE_SHAKE : 0;
      if (fake && !airborne && (performance.now() - shakeStart) / 1000 >= wait && performance.now() - sent.fall > 1500) {
        shakeTile = -1;
        sent.fall = performance.now();
        falling = { at: performance.now(), x: me.x, z: me.z, i, sent: false, splash: false };
        toast('💦 퐁당! 꽝 발판이었어요. 발판 앞에서 다시 해요');
      }
      // 물 구간 (시소·기둥): 발판 밖이나 가라앉은 기둥에 서 있으면 퐁당 → 그 구간 앞에서 다시
      if (ph() === 'run' && !airborne && groundAt(x, me.z, ct) === null && performance.now() - sent.fall > 1500) {
        sent.fall = performance.now();
        falling = { at: performance.now(), x: me.x, z: me.z, i: -1, sent: false, splash: false };
        toast('💦 퐁당! 물에 빠졌어요. 앞에서 다시 해요');
      }
      if (ph() === 'run' && racer() && !sent.finish && myDone() < 0 && me.z > RACE.finish) { sent.finish = true; send('raceFinish'); }
      const atExit = RACE_EXITS.some((p) => Math.hypot(x - p.x, me.z - p.z) < PORTAL.reach);
      if (atExit && !sent.exit) send('raceLeave');
      sent.exit = atExit;
    },
  };
}
