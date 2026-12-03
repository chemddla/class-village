// 놀이터 (화면): 광장의 놀이터 포탈 · 놀이 고르기 창 · 경주방 목록 · 대기실 창(준비·출발) · 경주장 그림 · 장애물에 맞기 · 위쪽 안내판
// 규칙·맵은 shared/race.js, 판 진행은 server/race.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLAYER_RADIUS, PORTAL, resolveMove } from '../../shared/world.js';
import {
  GRAB, RACE, LOG, SWEEPERS, SWEEP_POST, TILES, HAMMERS, PLAY_PORTAL, RACE_EXITS, PLAYS, FAKE_SHAKE,
  inRace, raceSlot, slotOff, logsAt, sweepAngle, hammerX, tilesOf, tileAt, tileCenter, tileKind,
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
  const tilesEnd = TILES.z0 + TILES.rows * TILES.size;
  const sweepEnd = SWEEPERS.at(-1).z + SWEEPERS.at(-1).disc.r + 0.5;
  // 바닥: 구간마다 색을 달리 (꽝 발판 자리는 비워 둔다: 발판은 따로)
  const floor = [];
  const strip = (z0, z1, c) => floor.push(box(R.half * 2, 0.5, z1 - z0, R.x, -0.25, (z0 + z1) / 2, c));
  strip(R.z0, R.gate, 0xf3e3c3); // 대기실
  strip(R.gate, -30, 0xa8d8a0); // ① 통나무
  strip(-30, sweepEnd, 0xb5c9ef); // ② 빙글 막대
  strip(sweepEnd, TILES.z0, 0xf3e3c3);
  strip(tilesEnd, tilesEnd + 2, 0xf3e3c3);
  strip(tilesEnd + 2, R.finish, 0xf0b9b0); // ④ 흔들 망치
  strip(R.finish, R.z1, 0xf3e3c3); // 결승선 뒤
  // 결승선: 흰·빨강 체크 무늬 띠
  for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) floor.push(box(1, 0.52, 0.5, L + 0.5 + i, -0.25, R.finish + 0.25 + j * 0.5, (i + j) % 2 ? 0xffffff : 0xe8584a));
  // 양옆 낮은 난간 · 앞뒤 벽
  for (const k of [-1, 1]) floor.push(box(0.3, 0.7, R.z1 - R.z0, R.x + k * (R.half + 0.15), 0.35, (R.z0 + R.z1) / 2, 0xffc531));
  for (const z of [R.z0 - 0.15, R.z1 + 0.15]) floor.push(box(R.half * 2 + 0.6, 0.7, 0.3, R.x, 0.35, z, 0xffc531));
  // 결승선 아치
  for (const k of [-1, 1]) floor.push(box(0.4, 4, 0.4, R.x + k * (R.half + 0.2), 2, R.finish, 0xe8584a));
  floor.push(box(R.half * 2 + 0.8, 0.6, 0.5, R.x, 4.2, R.finish, 0xffffff));
  // 빙글 막대 가운데 기둥 · 흔들 망치 틀 (양옆 기둥 + 가로대, 망치마다 색)
  for (const s of SWEEPERS) floor.push(...sweeperParts(s).post.map((g) => g.translate(R.x, 0, s.z)));
  for (const h of HAMMERS) {
    const c = HAMMER_FRAME[h.kind];
    for (const k of [-1, 1]) floor.push(box(0.35, HAMMER_Y + HAMMER_ARM + 0.4, 0.35, R.x + k * (R.half + 0.2), (HAMMER_Y + HAMMER_ARM + 0.4) / 2, h.z, c));
    floor.push(box(R.half * 2 + 0.8, 0.35, 0.35, R.x, HAMMER_Y + HAMMER_ARM + 0.2, h.z, c));
  }
  group.add(solid(floor));
  // 아래 멀리 물 (꽝 발판 틈으로 보인다)
  const water = new THREE.Mesh(new THREE.PlaneGeometry(240, 360).rotateX(-Math.PI / 2), basic(0x7fc8e8));
  water.position.set(R.x, -4, (R.z0 + R.z1) / 2);
  group.add(water);

  sign('⏳ 출발 대기실', R.gate - 3);
  sign('① 굴러오는 통나무: 옆으로 피하거나 점프!', -31);
  sign('② 빙글 막대: 점프로 넘어요 (원판 위에서는 몸이 돌아가요)', -28.5);
  sign('③ 꽝 발판: 진짜 발판을 찾아요', TILES.z0 - 1.5);
  sign('④ 흔들 망치: 때를 보고 지나가요', tilesEnd + 2.5);
  const finish = makeLabel('🏁 결승선', { bg: 'rgba(255,240,240,0.95)', size: 1 });
  finish.userData.base = new THREE.Vector3(R.x, 5.2, R.finish);
  group.add(finish);
  labels.push(finish);

  // 출발 문: 달리기가 시작되면 아래로 내려간다
  const gate = solid([box(R.half * 2, 1.4, 0.3, R.x, 0.7, R.gate, 0xe8584a), box(R.half * 2, 0.25, 0.32, R.x, 1.2, R.gate, 0xffffff)]);
  group.add(gate);

  // 굴러오는 통나무 (한꺼번에 보이는 수만큼 만들어 두고 돌려쓴다)
  const logGeo = logGeometry(LOG_LEN);
  const logs = Array.from({ length: Math.ceil((LOG.from - LOG.to) / LOG.speed / LOG.every) + 1 }, () => {
    const m = addOutline(new THREE.Mesh(logGeo, vertexColorToon), 0.02);
    group.add(m);
    return m;
  });
  // 끝에서 부서진 통나무 토막 (부서지는 중인 통나무 수만큼 묶음)
  const chunkGeo = logGeometry(LOG_LEN / CHUNKS - 0.08);
  const chunks = Array.from({ length: Math.ceil(LOG_BREAK / LOG.every) + 1 }, () => Array.from({ length: CHUNKS }, () => {
    const m = addOutline(new THREE.Mesh(chunkGeo, vertexColorToon), 0.02);
    m.visible = false;
    group.add(m);
    return m;
  }));
  // 빙글 막대: 도는 부분 (+ 원판)
  const sweepers = SWEEPERS.map((s) => {
    const p = sweeperParts(s);
    const spin = new THREE.Group();
    spin.position.set(R.x, 0, s.z);
    spin.add(...p.spin);
    group.add(spin);
    if (p.disc) { p.disc.position.set(R.x, 0, s.z); group.add(p.disc); }
    return { spin, disc: p.disc, tips: p.tips ?? [] };
  });
  // 흔들 망치: 가로대에 매달린 자루 + 머리
  const hammers = HAMMERS.map((h) => {
    const g = new THREE.Group();
    g.position.set(R.x, HAMMER_Y + HAMMER_ARM, h.z);
    g.add(solid(hammerParts(h)));
    group.add(g);
    return g;
  });
  // 꽝 발판 (진짜·꽝은 똑같이 보인다). 줄마다 모양: 색 발판 · 물음표 흔들 발판 · 젤리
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
    group.add(m);
    return m;
  });
  return { gate, logs, chunks, sweepers, hammers, tiles };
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
  const send = (type, msg) => getRoom()?.send(type, msg);
  const mySid = () => getRoom()?.sessionId;
  const clock = () => (Date.now() + offset) / 1000;
  const ph = () => st?.ph ?? 'none';
  const racer = () => !!st?.racers.includes(mySid());
  const myDone = () => st?.done.findIndex((d) => d[0] === mySid()) ?? -1;

  // 놀이 고르기 → (장애물 달리기) 방 목록
  function openMenu() {
    listOpen = false;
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

  // 꽝 발판이 깨지는 모습: 색 발판은 기울며 물로 떨어지며 흐려지고, 젤리는 꾹 눌렸다가 퐁 터지고, 물음표 발판은 덜덜 떨다 쑥 빠진다
  function breakTile(m, i, now) {
    const u = m.userData;
    const broke = !!st?.broke.includes(i);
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
        real = tilesOf(m.seed);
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
      course.gate.position.y += ((ph() === 'run' ? -1.6 : 0) - course.gate.position.y) * 0.15;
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
      SWEEPERS.forEach((s, i) => {
        const v = course.sweepers[i];
        v.spin.rotation.y = -sweepAngle(s, ct);
        if (v.disc) v.disc.rotation.y = -s.disc.w * ct;
        v.tips.forEach((m, k) => { const q = 1 + 0.12 * Math.sin(ct * 9 + k * 1.6); m.scale.set(q, 1 / q, q); }); // 말랑한 공이 말랑말랑
      });
      HAMMERS.forEach((h, i) => { course.hammers[i].rotation.z = Math.asin((hammerX(h, ct) - RACE.x) / HAMMER_ARM); });
      const now = performance.now();
      course.tiles.forEach((m, i) => breakTile(m, i, now));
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
      if (!push && !hurt) {
        const R = PLAYER_RADIUS;
        if (!airborne) {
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
        push = null;
        send('raceFall', i);
        toast('💦 퐁당! 꽝 발판이었어요. 발판 앞에서 다시 해요');
      }
      if (ph() === 'run' && racer() && !sent.finish && myDone() < 0 && me.z > RACE.finish) { sent.finish = true; send('raceFinish'); }
      const atExit = RACE_EXITS.some((p) => Math.hypot(x - p.x, me.z - p.z) < PORTAL.reach);
      if (atExit && !sent.exit) send('raceLeave');
      sent.exit = atExit;
    },
  };
}
