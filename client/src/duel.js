// 놀이터 · 활쏘기 대결 (화면): 대결장 그림 · 방 목록 (놀이터 포탈 창의 '활쏘기 대결') · 대기 창(팀·준비·출발) · 위쪽 점수판
// 규칙·맵은 shared/duel.js, 판 진행은 server/duel.js. 놀이 고르기 창(#play-panel)은 race.js 와 함께 쓴다
import { ei } from './emoji-icons.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TERRAIN } from '../../shared/world.js';
import { ARENA, CAVE, CAVE_ROOFS, COVERS, mapCovers, duelCovers, SLOT_MAP, DUEL_MAPS, duelYaw, DUEL_SLOT_X, DUEL_TEAM_MAX, DUEL_KINDS, DUEL_TDM, duelTeamOk, DUEL_WIN, DUEL_AMMO, DUEL_PRIZE, DUEL_HP, TEAM, duelSlot } from '../../shared/duel.js';
import { paint, stoneToon, skinToon, addOutline, windToon, basic } from './materials.js';
import { mergeSkinned, wear, skinOf, logGeometry, hewn } from './surface.js';
import { plantBushes } from './props.js';
import { treeSteps } from './field.js';
import { stoneGeometry, shadeFacets, mergeStones, rockBox } from './stones.js';
import { grassTuft, grassTint, bladed } from './grass.js';
import { turfToon, floorToon } from './ground-tex.js';
import { ICO } from './icons.js';

// 게임 방식 설명 (방 목록 · 대기 창)
const KIND_NOTE = {
  round: `라운드 대결: 상대 팀을 모두 쓰러뜨리면 한 판 승리.<br>${DUEL_WIN}판을 먼저 이기면 우승!`,
  tdm: `점수 대결: ${DUEL_TDM.time / 60}분 동안 쓰러뜨릴 때마다 1점!<br>쓰러져도 ${DUEL_TDM.respawn}초 뒤 일어나요 (그 뒤 ${DUEL_TDM.safe}초는 안 맞아요)`,
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);

const rnd = (i) => { const h = Math.sin(i * 12.9898) * 43758.5453; return h - Math.floor(h); }; // 자리로 정하는 0~1 (모든 화면이 같은 모양)
const blob = (r, x, y, z, c, sy = 1) => paint(new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(x, y, z), c);

// 엄폐물 하나 (가운데 x·z): 큰 바위 (울퉁불퉁 둘) · 덤불 (둥근 잎 뭉치 + 작은 꽃) · 나무 · 그루터기 · 쓰러진 통나무 (나이테 + 이끼)
// 지형: 나무 울타리 (목책) · 모래주머니 (두 줄로 쌓은 자루) · 나무 상자 (테두리 판) · 쌓은 상자 · 장작 더미 · 돌기둥 · 나무통 · 담장 · 건초 수레
const planks = (g) => wear(g, 'plank'); // 세워 댄 널
const lie = (g) => { g.userData.lie = true; return planks(g); }; // 눕혀 댄 널
function crateParts(w, h, d, x, y, z) {
  const c = 0x6e4a2a;
  return [
    lie(box(w, h, d, x, y + h / 2, z, 0xc08a4e)),
    box(w + 0.04, 0.12, d + 0.04, x, y + 0.06, z, c), box(w + 0.04, 0.12, d + 0.04, x, y + h - 0.06, z, c),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => box(0.12, h, 0.12, x + sx * (w / 2 - 0.04), y + h / 2, z + sz * (d / 2 - 0.04), c))),
  ];
}
// 석순 하나 (밑 반지름 r0 · 높이 h): 다섯 마디가 위로 갈수록 가늘어지며 조금씩 비껴 쌓이고, 마디 사이에 물방울 고리 · 꼭대기는 뾰족
function spire(x, z, r0, h, seed) {
  const p = [];
  const n = 5;
  let y = 0, px = x, pz = z;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    const rb = r0 * (1 - t0 * 0.82), rt = r0 * (1 - t1 * 0.82);
    const sh = (h * 0.88) / n;
    const nx = px + (rnd(seed + i) - 0.5) * r0 * 0.25, nz = pz + (rnd(seed + i + 9) - 0.5) * r0 * 0.25;
    p.push(shadeFacets(paint(new THREE.CylinderGeometry(rt, rb, sh, 7).toNonIndexed().rotateY(rnd(seed + i + 3) * 2).translate((px + nx) / 2, y + sh / 2, (pz + nz) / 2), [0x80776a, 0x877d70, 0x7b7266][i % 3]), seed + i));
    if (i < n - 1) p.push(shadeFacets(paint(new THREE.CylinderGeometry(rt * 1.12, rt * 1.18, sh * 0.12, 7).toNonIndexed().translate(nx, y + sh, nz), 0x938a7c), seed + i + 5)); // 물방울 고리
    y += sh; px = nx; pz = nz;
  }
  p.push(shadeFacets(paint(new THREE.ConeGeometry(r0 * 0.18, h * 0.12, 6).toNonIndexed().translate(px, y + h * 0.06, pz), 0x938a7c), seed + 7)); // 뾰족한 꼭대기
  return p;
}
// 수정 기둥 하나 (반지름 r · 길이 len): 육각 기둥 + 뾰족한 머리 (끝은 밝게). 밑동 (x, y, z) 에서 a 쪽으로 tilt 만큼 기운다
const crystalXf = new THREE.Matrix4();
function crystalPrism(r, len, x, y, z, a, tilt, [body, tip], seed) {
  crystalXf.makeRotationAxis(new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)), tilt).setPosition(x, y, z);
  const p = [
    shadeFacets(paint(new THREE.CylinderGeometry(r, r * 1.1, len * 0.75, 6).toNonIndexed().translate(0, len * 0.375, 0).applyMatrix4(crystalXf), body), seed),
    shadeFacets(paint(new THREE.ConeGeometry(r, len * 0.25, 6).toNonIndexed().translate(0, len * 0.875, 0).applyMatrix4(crystalXf), tip), seed + 1),
  ];
  for (const g of p) g.userData.glow = true; // 석굴: 빛을 받지 않고 스스로 빛나는 재질로 따로 그린다 (buildCave)
  return p;
}

// 석굴 빛: 수정이 둘레를 비추는 것을 꼭짓점 빛깔에 한 번 구워 넣는다 (빛을 실제로 켜면 그릴 때마다 무겁다)
// 굴 전체는 dark 배로 어둡게, 수정 빛(lights: {x, y, z, r, i, c: Color}) 안쪽은 그 빛깔로 밝게 물든다
function* bakeCaveLight(geos, lights, dark) {
  const sphere = new THREE.Sphere();
  for (const g of geos) {
    g.computeBoundingSphere();
    sphere.copy(g.boundingSphere);
    const near = lights.filter((L) => sphere.center.distanceTo(new THREE.Vector3(L.x, L.y, L.z)) < L.r + sphere.radius);
    const pos = g.attributes.position, col = g.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      let r = 0, gg = 0, b = 0;
      for (const L of near) {
        const dx = pos.getX(i) - L.x, dy = pos.getY(i) - L.y, dz = pos.getZ(i) - L.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d >= L.r) continue;
        const f = (1 - d / L.r) ** 2 * L.i;
        r += L.c.r * f; gg += L.c.g * f; b += L.c.b * f;
      }
      col.setXYZ(i, col.getX(i) * (dark + r * 1.3) + r * 0.05, col.getY(i) * (dark + gg * 1.3) + gg * 0.05, col.getZ(i) * (dark + b * 1.3) + b * 0.05);
    }
    col.needsUpdate = true;
    yield;
  }
}
// 수정 빛무리: 가운데가 밝고 가장자리로 사라지는 둥근 그림 (더해 그린다)
let haloTex = null;
function halo(x, y, z, size, color) {
  if (!haloTex) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    haloTex = new THREE.CanvasTexture(cv);
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  sp.position.set(x, y, z);
  sp.scale.setScalar(size);
  return sp;
}
const GLOW_MAT = basic(0xffffff, { vertexColors: true }); // 스스로 빛나는 수정
const CRYSTAL_LIGHT = [new THREE.Color(0x5fd6e8), new THREE.Color(0xa58af0)];

// 나무·돌·천으로 만든 것: 결이 있는 겉면(surface.js)으로 따로 합쳐 그린다. 바위·수정은 돌결 재질 그대로
const BUILT = new Set(['tower', 'stair', 'wall', 'sill', 'low', 'pillar', 'barrel', 'fence', 'cart', 'step', 'deck', 'crate', 'crates', 'box', 'stump', 'log', 'tree']);
const DRESS = new Map([...[0xb39c6e, 0xcdb98a, 0xbfa97a, 0xd6c49a].map((c) => [c, 'plaster']), ...[0xe3c66a, 0xd4b257, 0xf0da8a].map((c) => [c, 'thatch']), ...[0x8a6a2e, 0x5a5048].map((c) => [c, null])]); // 자루 천 · 짚 · 노끈과 쇠테
const hue = new THREE.Color();
// 결은 만들 때 정해 둔다: 석굴은 나중에 수정 빛을 색에 구워 넣어서(bakeCaveLight) 색만 보고는 고를 수 없다
function asBuilt(g) {
  const c = g.attributes.color, hex = hue.setRGB(c.getX(0), c.getY(0), c.getZ(0)).getHex();
  if (g.userData.skin === undefined) wear(g, DRESS.has(hex) ? DRESS.get(hex) : skinOf(hex));
  g.userData.built = true;
  return g;
}
const coverParts = (c, ...at) => { const p = coverShapes(c, ...at); if (BUILT.has(c.kind)) p.forEach(asBuilt); return p; };
function coverShapes({ kind, w, d, h, x: lx = 0 }, x, z, seed, cave = false) { // cave: 석굴 맵 (바위 빛깔을 굴 벽과 맞춘다)
  if (kind === 'tower') { // 높은 망루: 판자 두른 나무 몸통 + 버팀 띠 + 판자 깐 윗면 + 둘레 난간 (앉으면 숨는 판자 벽 + 손잡이 가로대). 계단 쪽(대결장 바깥쪽 x)은 난간을 튼다
    const p = [planks(box(w - 0.02, h - 0.06, d - 0.02, x, (h - 0.06) / 2, z, 0x94653b))]; // 몸통: 세로 널은 결 그림으로 (예전에는 판자를 하나씩 세웠다)
    for (let y = 0.6; y < h - 0.3; y += 1.1) for (const s of [-1, 1]) { p.push(box(w + 0.04, 0.12, 0.08, x, y, z + s * (d / 2), 0x5e3f24)); p.push(box(0.08, 0.12, d + 0.04, x + s * (w / 2), y, z, 0x5e3f24)); } // 버팀 띠
    p.push(lie(box(w, 0.07, d, x, h - 0.035, z, 0xb98448))); // 윗면 널
    const top = h + 1.15;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      p.push(box(0.22, top, 0.22, x + sx * (w / 2 - 0.11), top / 2, z + sz * (d / 2 - 0.11), 0x6e4a2a)); // 모서리 기둥 (땅부터 난간 위까지)
      p.push(paint(new THREE.ConeGeometry(0.16, 0.22, 4).rotateY(Math.PI / 4).translate(x + sx * (w / 2 - 0.11), top + 0.11, z + sz * (d / 2 - 0.11)), 0x6e4a2a));
    }
    const gapS = Math.sign(lx) || -1; // 계단이 붙은 쪽 (x)
    const gap = 0.65; // 계단 폭 1.2m 의 반 + 여유
    const rail = (alongX, s, t0, t1) => { // 한 변의 [t0, t1] 구간: 판자 벽 (h ~ h+0.75) + 손잡이 가로대 (h+1.0)
      const len = t1 - t0, m = (t0 + t1) / 2, o = s * (alongX ? d / 2 - 0.05 : w / 2 - 0.05);
      const at = (yy, hh, th, c) => (alongX ? box(len, hh, th, x + m, yy, z + o, c) : box(th, hh, len, x + o, yy, z + m, c));
      p.push(at(h + 0.375, 0.75, 0.08, 0xa8784a), at(h + 0.78, 0.08, 0.12, 0x6e4a2a), at(h + 1.0, 0.1, 0.1, 0x6e4a2a));
    };
    for (const s of [-1, 1]) {
      rail(true, s, -w / 2 + 0.2, w / 2 - 0.2);
      if (s === gapS) { rail(false, s, -d / 2 + 0.2, -gap); rail(false, s, gap, d / 2 - 0.2); } else rail(false, s, -d / 2 + 0.2, d / 2 - 0.2);
    }
    return p;
  }
  if (kind === 'stair') { // 나무 계단 한 칸: 판자 두른 단 + 조금 튀어나온 발판 (칸마다 높이가 달라 이어 놓으면 계단)
    return [planks(box(w, h, d, x, h / 2, z, seed % 2 ? 0x7a5232 : 0x84593a)), box(w + 0.06, 0.07, d + 0.04, x, h - 0.035, z, 0xc08a4e)];
  }
  if (kind === 'wall' || kind === 'sill') { // 나무 울타리 (목책): 세운 통나무 + 뾰족한 머리 + 가로 띠 둘. sill: 허리 높이 목책 (창 자리: 넘겨 쏜다)
    const long = w >= d;
    const L = long ? w : d;
    const T = long ? d : w;
    const r = Math.min(0.2, T / 2);
    const n = Math.max(1, Math.round(L / (r * 2)));
    const along = (t) => (long ? [x + t, z] : [x, z + t]);
    const bar = (y, hh, th, c) => (long ? box(L, hh, th, x, y, z, c) : box(th, hh, L, x, y, z, c));
    const p = [bar(h * 0.45, h * 0.9, r, 0x6e4a2a)]; // 안쪽 판: 둥근 통나무 사이 틈으로 화살이 새지 않게
    for (let i = 0; i < n; i++) {
      const [px, pz] = along(((i + 0.5) / n - 0.5) * L);
      const hh = h - 0.25 - rnd(seed + i) * 0.22;
      p.push(paint(new THREE.CylinderGeometry(r * 0.96, r, hh, 6, 1, true).translate(px, hh / 2, pz), i % 2 ? 0xa8784a : 0x9a6a3e));
      p.push(paint(new THREE.ConeGeometry(r * 0.96, 0.32, 6, 1, true).translate(px, hh + 0.16, pz), 0xc89a62));
    }
    for (const y of h > 2 ? [0.6, h - 0.9] : [0.35]) p.push(bar(y, 0.12, r * 2 + 0.06, 0x6e4a2a)); // 가로 띠
    return p;
  }
  if (kind === 'low') { // 모래주머니: 베개처럼 볼록한 자루를 벽돌처럼 세 줄 엇갈려 쌓는다 (긴 쪽을 따라)
    const long = w >= d;
    const L = long ? w : d;
    const S = long ? d : w;
    const n = Math.max(2, Math.round(L / 0.72));
    const bag = L / n;
    const r = 0.17;
    const p = [box(long ? L - 0.3 : S * 0.24, h * 0.86, long ? S * 0.24 : L - 0.3, x, h * 0.43, z, 0xb39c6e)]; // 속 (자루 사이 이음매로 화살이 새지 않게)
    for (let row = 0; row < 3; row++) {
      const m = n - (row % 2);
      const across = S * (0.62 - row * 0.05) / (2 * r);
      for (let i = 0; i < m; i++) {
        const k = seed * 7 + row * 13 + i;
        const t = (i + 0.5 + (row % 2) * 0.5) * bag - L / 2;
        const g = new THREE.CapsuleGeometry(r, Math.max(0.05, bag - 2 * r - 0.04), 2, 7).rotateZ(Math.PI / 2).scale(1, 0.95, across)
          .rotateY((rnd(k) - 0.5) * 0.12).translate(0, h * (0.16 + row * 0.31), (rnd(k + 1) - 0.5) * 0.05);
        if (!long) g.rotateY(Math.PI / 2);
        p.push(paint(g.translate(long ? x + t : x, 0, long ? z : z + t), [0xcdb98a, 0xbfa97a, 0xd6c49a][Math.floor(rnd(k + 2) * 3)]));
      }
    }
    return p;
  }
  if (kind === 'pillar') { // 돌기둥: 다듬은 돌덩이 넷을 조금씩 비틀어 쌓음 + 이끼 조금
    const n = 4;
    const bh = h / n;
    const p = [];
    for (let i = 0; i < n; i++) {
      const k = 1 - i * 0.04 + (rnd(seed + i) - 0.5) * 0.08;
      p.push(hewn(w * k, bh - 0.02, d * k, [0xb3ada2, 0xa49e93, 0xbab4a8][i % 3], seed + i, 0.07).rotateY((rnd(seed + i + 9) - 0.5) * 0.25).translate(x, bh * i, z));
    }
    p.push(box(w * 0.86, h, d * 0.86, x, h / 2, z, 0x8f8a80)); // 속 (돌 사이 줄눈: 틈으로 화살이 새지 않게)
    p.push(blob(0.2, x + w * 0.45, 0.25, z + 0.1, 0x7aa34e, 0.5));
    return p;
  }
  if (kind === 'barrel') { // 나무통: 가운데가 불룩한 나무 통 + 쇠테 셋 + 뚜껑
    const r = Math.min(w, d) * 0.48;
    const ring = (y, rr) => paint(new THREE.CylinderGeometry(rr + 0.03, rr + 0.03, 0.06, 14).translate(x, y, z), 0x5a5048);
    return [
      paint(new THREE.CylinderGeometry(r * 0.86, r, h / 2, 14).translate(x, h * 0.75, z), rnd(seed + 5) < 0.5 ? 0xa8784a : 0x9a6a3e),
      paint(new THREE.CylinderGeometry(r, r * 0.86, h / 2, 14).translate(x, h * 0.25, z), rnd(seed + 5) < 0.5 ? 0xa8784a : 0x9a6a3e),
      ring(h * 0.12, r * 0.9), ring(h * 0.5, r), ring(h * 0.88, r * 0.9),
      wear(paint(new THREE.CircleGeometry(r * 0.82, 14).rotateX(-Math.PI / 2).translate(x, h + 0.02, z), 0xc89a62), 'plank'),
    ];
  }
  if (kind === 'fence') { // 나무 담장: 세로 널빤지 (높이가 조금씩 다름) + 가로대 둘
    const long = w >= d;
    const L = long ? w : d;
    const n = Math.max(2, Math.round(L / 0.24));
    const p = [];
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n - 0.5) * L;
      const hh = h - rnd(seed + i) * 0.15;
      const bw = (L / n) * 0.9;
      p.push(long ? box(bw, hh, 0.08, x + t, hh / 2, z, i % 2 ? 0xb58352 : 0xa8784a) : box(0.08, hh, bw, x, hh / 2, z + t, i % 2 ? 0xb58352 : 0xa8784a));
    }
    for (const y of [0.4, h - 0.35]) p.push(long ? box(L, 0.1, 0.12, x, y, z + 0.08, 0x8a5f3b) : box(0.12, 0.1, L, x + 0.08, y, z, 0x8a5f3b));
    return p;
  }
  if (kind === 'cart') { // 건초 수레: 나무 짐칸 (옆판·뒷판) + 큰 나무 바퀴 둘 + 끌채 + 받침 다리 + 건초 더미 (긴 쪽이 앞뒤)
    const long = w >= d;
    const L = long ? w : d;
    const S = long ? d : w;
    const pos = (t, s2) => (long ? [x + t, z + s2] : [x + s2, z + t]);
    const at = (t, s2, y, a, b, c, color) => { const [px, pz] = pos(t, s2); return long ? box(a, b, c, px, y, pz, color) : box(c, b, a, px, y, pz, color); };
    const p = [
      at(0, 0, 0.75, L * 0.86, 0.12, S * 0.9, 0x9a6a3e), // 짐칸 바닥
      ...[-1, 1].map((k) => at(0, k * (S * 0.45 - 0.04), 0.96, L * 0.86, 0.3, 0.08, 0xb58352)), // 옆판
      at(-L * 0.43 + 0.04, 0, 0.96, 0.08, 0.3, S * 0.9, 0xb58352), // 뒷판
      ...[-1, 1].map((k) => at(L * 0.4, k * S * 0.28, 0.66, L * 0.2, 0.08, 0.08, 0x8a5f3b)), // 끌채
      at(L * 0.46, 0, 0.33, 0.1, 0.66, 0.1, 0x8a5f3b), // 받침 다리
    ];
    for (const k of [-1, 1]) { // 바퀴: 둥근 테 + 가운데 굴대
      const [px, pz] = pos(-L * 0.08, k * (S * 0.45 + 0.07));
      const turn = (g) => (long ? g.rotateX(Math.PI / 2) : g.rotateZ(Math.PI / 2));
      p.push(paint(turn(new THREE.CylinderGeometry(0.58, 0.58, 0.1, 14)).translate(px, 0.58, pz), 0x8a5f3b));
      p.push(paint(turn(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 8)).translate(px, 0.58, pz), 0x5e3f24));
    }
    // 건초 더미: 노끈 두 줄로 묶은 네모난 건초 뭉치. 아래 3×2 (사이가 조금 벌어짐), 위에는 가로로 돌려 둘을 얹는다
    const bale = (t, s2, y, bl, bw, k, cross) => {
      const bh = 0.32;
      const [a, c] = cross ? [bw, bl] : [bl, bw];
      p.push(at(t, s2, y + bh / 2, a, bh, c, rnd(seed + k) < 0.5 ? 0xe3c66a : 0xd4b257));
      p.push(at(t, s2, y + bh + 0.005, a * 0.86, 0.02, c * 0.86, 0xf0da8a)); // 윗면 밝은 짚
      for (const f of [-0.26, 0.26]) p.push(cross ? at(t, s2 + f * c, y + bh / 2, a + 0.02, bh + 0.02, 0.06, 0x8a6a2e) : at(t + f * a, s2, y + bh / 2, 0.06, bh + 0.02, c + 0.02, 0x8a6a2e)); // 노끈
    };
    const bl = L * 0.26;
    const bw = S * 0.38;
    for (let i = -1; i <= 1; i++) for (const b of [-1, 1]) bale(-L * 0.04 + i * (bl + 0.06) + (rnd(seed + i + 3 * b) - 0.5) * 0.08, b * (bw / 2 + 0.03), 0.81, bl, bw, i * 2 + b, false);
    for (const i of [-1, 1]) bale(-L * 0.04 + i * (bw / 2 + 0.03) + (rnd(seed + 9 + i) - 0.5) * 0.1, (rnd(seed + 7 + i) - 0.5) * 0.15, 1.14, bl, bw, 10 + i, true);
    return p;
  }
  if (kind === 'step') { // 짚단 디딤돌: 노끈으로 묶은 네모 짚단을 긴 쪽으로 나란히 (점프해서 올라선다)
    const long = w >= d;
    const L = long ? w : d;
    const S = long ? d : w;
    const n = Math.max(1, Math.round(L / 1.1));
    const p = [];
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) * (L / n) - L / 2;
      const bl = L / n - 0.05;
      const [px, pz, bw, bd] = long ? [x + t, z, bl, S] : [x, z + t, S, bl];
      p.push(box(bw, h, bd, px, h / 2, pz, rnd(seed + i) < 0.5 ? 0xe3c66a : 0xd4b257));
      p.push(box(bw * 0.9, 0.02, bd * 0.9, px, h + 0.005, pz, 0xf0da8a)); // 윗면 밝은 짚
      for (const f of [-0.25, 0.25]) p.push(long ? box(0.06, h + 0.02, bd + 0.02, px + f * bw, h / 2, pz, 0x8a6a2e) : box(bw + 0.02, h + 0.02, 0.06, px, h / 2, pz + f * bd, 0x8a6a2e)); // 노끈
    }
    return p;
  }
  if (kind === 'deck') { // 나무 망루: 판자를 세워 두른 단단한 나무 단 + 판자 깐 윗면 + 모서리 기둥 (디딤돌에서 점프해 오른다)
    const p = [planks(box(w - 0.06, h - 0.06, d - 0.06, x, (h - 0.06) / 2, z, 0x8a5f3b))];
    p.push(lie(box(w, 0.07, d, x, h - 0.035, z, 0xb98448))); // 윗면 널
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(box(0.18, h, 0.18, x + sx * (w / 2 - 0.09), h / 2, z + sz * (d / 2 - 0.09), 0x6e4a2a)); // 모서리 기둥
    for (const y of [0.25, h - 0.3]) { // 둘레 가로대
      for (const s of [-1, 1]) { p.push(box(w, 0.1, 0.06, x, y, z + s * (d / 2 - 0.02), 0x6e4a2a)); p.push(box(0.06, 0.1, d, x + s * (w / 2 - 0.02), y, z, 0x6e4a2a)); }
    }
    return p;
  }
  if (kind === 'crate') return crateParts(w, h, d, x, 0, z);
  if (kind === 'crates') { // 아래 큰 상자 + 위에 조금 비켜 얹은 상자
    const o = (rnd(seed) - 0.5) * 0.3;
    return [...crateParts(w, h / 2, d, x, 0, z), ...crateParts(w * 0.82, h / 2, d * 0.82, x + o, h / 2, z - o)];
  }
  if (kind === 'box') { // 장작 더미: 긴 쪽으로 눕힌 통나무를 층층이 (마구리는 밝은 나이테) + 안쪽 심
    const long = w >= d;
    const L = long ? w : d;
    const S = long ? d : w;
    const r = 0.3;
    const cols = Math.max(2, Math.round(S / (r * 2)));
    const rows = Math.max(2, Math.round(h / (r * 1.8)));
    const turn = (g) => (long ? g.rotateZ(Math.PI / 2) : g.rotateX(Math.PI / 2)); // 통나무 축을 긴 쪽으로
    const at = (g, t, s2, y) => (long ? g.translate(x + t, y, z + s2) : g.translate(x + s2, y, z + t));
    const p = [long ? box(L * 0.92, h * 0.9, S * 0.7, x, h * 0.45, z, 0x5e3f24) : box(S * 0.7, h * 0.9, L * 0.92, x, h * 0.45, z, 0x5e3f24)];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const k = seed * 7 + row * cols + col;
        const rr = r * (0.88 + rnd(k) * 0.14);
        const len = L * (0.93 + rnd(k + 3) * 0.07);
        const s2 = ((col + 0.5) / cols - 0.5) * S;
        const y = r + row * r * 1.8;
        const dt = (rnd(k + 5) - 0.5) * 0.15;
        p.push(at(turn(logGeometry(rr, len, rnd(k + 1) < 0.5 ? 0x8a5f3b : 0x7a5232, { seed: k, end: 0xe3c08a })), dt, s2, y)); // 끝 나이테까지 한 부품
      }
    }
    return p;
  }
  if (kind === 'crag' && h > 6) { // 천장까지 닿는 바위벽: 바위벽 두 단을 쌓는다 (위 단은 조금 얇게)
    const thin = w >= d ? { d: d * 0.85 } : { w: w * 0.85 };
    return [...coverParts({ kind, w, d, h: h / 2 }, x, z, seed, cave), ...coverParts({ kind, w, d, h: h / 2, ...thin }, x, z, seed + 7, cave).map((g) => g.translate(0, h / 2 - 0.3, 0))];
  }
  if (kind === 'crag') { // 바위벽 (석굴): 크고 작은 바위를 두 층으로 엇갈려 쌓은 벽 + 군데군데 뾰족한 꼭대기 · 속 바위 (바위 사이 틈으로 화살이 새지 않게)
    const long = w >= d;
    const len = long ? w : d, th = long ? d : w;
    const p = [shadeFacets(paint(rockBox(w * 0.7, h * 0.85, d * 0.7).translate(x, h * 0.425, z), 0x5f584f), seed)];
    const along = (t, y, sx, sy, sz, sd, c) => {
      const g = stoneGeometry(1, sd, 0.2).scale(...(long ? [sx, sy, sz] : [sz, sy, sx])).rotateY((rnd(sd + 5) - 0.5) * 0.5).rotateZ((rnd(sd + 6) - 0.5) * 0.3);
      p.push(shadeFacets(paint(g.translate(long ? x + t : x, y, long ? z : z + t), c), sd));
    };
    const n0 = Math.max(1, Math.round(len / 2.2));
    for (let i = 0; i < n0; i++) { // 아래 층: 크고 어둡게
      const sd = seed * 13 + i;
      along(-len / 2 + (i + 0.5) * (len / n0), h * 0.28, (len / n0) * (0.75 + rnd(sd) * 0.2), h * (0.32 + rnd(sd + 1) * 0.06), th * 0.72, sd, [0x5c544b, 0x635b51, 0x686057][i % 3]);
    }
    const n1 = Math.max(1, n0 - 1);
    for (let i = 0; i < n1; i++) { // 위 층: 반 칸 엇갈려, 조금 작고 밝게
      const sd = seed * 13 + 50 + i;
      const t = -len / 2 + ((i + (n1 < n0 ? 1 : 0.5)) * len) / n0;
      along(t, h * 0.66, (len / n0) * (0.7 + rnd(sd) * 0.2), h * (0.3 + rnd(sd + 1) * 0.08), th * 0.6, sd, [0x6f675d, 0x766d62, 0x6b6359][i % 3]);
      if (rnd(sd + 2) < 0.5) along(t + (rnd(sd + 3) - 0.5), h * 0.92, 0.7, h * 0.22, th * 0.35, sd + 9, 0x7b7266); // 뾰족한 꼭대기
    }
    return p;
  }
  if (kind === 'rubble' || kind === 'ledge' || kind === 'slab') { // 석굴 올라서는 돌: 돌무더기 · 바위 단 · 디딤돌. 작은 속 네모를 큰 돌덩이로 빙 둘러 감싸고, 위에 납작하고 울퉁불퉁한 윗돌 (올라서는 높이 h)
    const p = [shadeFacets(paint(rockBox(w * 0.8, h - 0.08, d * 0.8).translate(x, (h - 0.08) / 2, z), 0x5f584f), seed)];
    p.push(shadeFacets(paint(stoneGeometry(1, seed, 0.9).scale(w * 0.62, 0.14, d * 0.62).rotateY(rnd(seed) * 6.28).translate(x, h - 0.08, z), 0x7b7266), seed)); // 윗돌 (바닥보다 조금 밝게: 올라설 곳이 보이게)
    const n = kind === 'slab' ? 5 : 7;
    for (let i = 0; i < n; i++) { // 둘레 돌덩이 (윗면보다 낮게: 올라서는 데 걸리지 않게)
      const a = (i / n) * Math.PI * 2 + rnd(seed + i) * 0.6;
      const r = Math.min(h * 0.55, 0.35 + rnd(seed + i + 4) * 0.25) * (kind === 'slab' ? 1 : 1.3);
      p.push(shadeFacets(paint(stoneGeometry(1, seed + i, 0.3).scale(r * 1.2, Math.min(r, h * 0.5), r).rotateY(a).translate(x + Math.cos(a) * w * 0.38, Math.min(r, h * 0.5) * 0.85, z + Math.sin(a) * d * 0.38), [0x6b6359, 0x635b51, 0x746b60][i % 3]), seed + i));
    }
    return p;
  }
  if (kind === 'stalag') { // 석순: 마디마다 가늘어지며 조금씩 휜 큰 석순 (마디 사이 물방울 고리) + 옆에 작은 석순 둘 + 발치 바위
    const r0 = Math.min(w, d) * 0.48;
    const p = spire(x, z, r0, h, seed);
    p.push(...spire(x + w * 0.42, z - d * 0.3, r0 * 0.5, h * 0.48, seed + 20), ...spire(x - w * 0.38, z - d * 0.35, r0 * 0.36, h * 0.3, seed + 40));
    for (let i = 0; i < 3; i++) { // 발치 바위 (석순이 바닥에서 자라 오른 자리)
      const a = (i / 3) * Math.PI * 2 + rnd(seed + i) * 1.2;
      p.push(shadeFacets(paint(stoneGeometry(1, seed + i + 60, 0.3).scale(r0 * 0.75, r0 * 0.35, r0 * 0.6).rotateY(a).translate(x + Math.cos(a) * r0 * 0.9, r0 * 0.15, z + Math.sin(a) * r0 * 0.9), [0x5c544b, 0x655d53, 0x6b6359][i]), seed + i));
    }
    return p;
  }
  if (kind === 'crystal') { // 수정 무더기: 바위 받침 둘 + 육각 수정 기둥 (뾰족한 머리 · 끝은 밝게, 가운데가 가장 크고 둘레는 비스듬히) + 바닥에 떨어진 작은 조각
    const p = [
      shadeFacets(paint(stoneGeometry(1, seed, 0.4).scale(w * 0.5, h * 0.3, d * 0.5).translate(x, h * 0.12, z), 0x5c544b), seed),
      shadeFacets(paint(stoneGeometry(1, seed + 1, 0.4).scale(w * 0.32, h * 0.22, d * 0.3).translate(x + w * 0.3, h * 0.08, z - d * 0.25), 0x655d53), seed + 1),
    ];
    const big = Math.min(w, d);
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * Math.PI * 2 + rnd(seed + i) * 0.7;
      const out = i ? 0.22 + rnd(seed + i + 2) * 0.12 : 0;
      const len = h * (i ? 0.45 + rnd(seed + i + 3) * 0.35 : 0.95);
      const r = big * (i ? 0.08 + rnd(seed + i + 5) * 0.05 : 0.15);
      const tilt = i ? 0.3 + rnd(seed + i + 7) * 0.35 : 0.08;
      const purple = (i + seed) % 3 === 0;
      p.push(...crystalPrism(r, len, x + Math.cos(a) * out * w, h * 0.12, z + Math.sin(a) * out * d, a, tilt, purple ? [0x9b82e8, 0xe2d6ff] : [0x5fcfe0, 0xd6f8fc], seed + i));
    }
    for (let i = 0; i < 3; i++) { // 바닥 조각
      const a = rnd(seed + i + 30) * 6.28;
      p.push(...crystalPrism(big * 0.04, h * 0.18, x + Math.cos(a) * w * 0.6, 0, z + Math.sin(a) * d * 0.6, a, 1.1, [0x7fdbe8, 0xd6f8fc], seed + i + 30));
    }
    return p;
  }
  if (kind === 'rock' && cave) { // 석굴 바위: 모난 큰 바위 + 기대어 선 납작 바위 + 위에 얹힌 돌 + 발치 돌 (모두 굴 벽 빛깔)
    const p = [
      shadeFacets(paint(stoneGeometry(1, seed, 0.25).scale(w * 0.5, h * 0.5, d * 0.55).rotateY(rnd(seed) * 6.28).translate(x, h * 0.45, z), 0x6f675d), seed),
      shadeFacets(paint(stoneGeometry(1, seed + 1, 0.2).scale(w * 0.2, h * 0.42, d * 0.42).rotateZ(-0.3).translate(x + w * 0.38, h * 0.35, z - d * 0.1), 0x766d62), seed + 1),
      shadeFacets(paint(stoneGeometry(1, seed + 2, 0.5).scale(w * 0.26, h * 0.2, d * 0.24).rotateY(rnd(seed + 2) * 6.28).translate(x - w * 0.08, h * 0.82, z + d * 0.05), 0x7b7266), seed + 2),
    ];
    for (let i = 0; i < 3; i++) {
      const a = rnd(seed + i + 10) * 6.28;
      p.push(shadeFacets(paint(stoneGeometry(0.22 + rnd(seed + i + 11) * 0.18, seed + i + 10, 0.3).translate(x + Math.cos(a) * w * 0.55, 0.1, z + Math.sin(a) * d * 0.55), [0x5c544b, 0x655d53, 0x6b6359][i]), seed + i + 10));
    }
    return p;
  }
  if (kind === 'rock') {
    return [
      shadeFacets(paint(stoneGeometry(1, seed, 0).scale(w * 0.52, h * 0.55, d * 0.62).translate(x, h * 0.45, z), cave ? 0x766d62 : 0x9a9a92), seed),
      shadeFacets(paint(stoneGeometry(1, seed + 1, 0.3).scale(w * 0.3, h * 0.28, d * 0.45).translate(x + w * 0.38, h * 0.12, z + d * 0.25), cave ? 0x6b6359 : 0xa7a59b), seed + 1),
    ];
  }
  if (kind === 'cliff') { // 큰 바위 더미: 커다란 바위 하나 + 양 옆에 기댄 바위 둘 + 발치 돌
    const long = w >= d;
    const side = (t) => (long ? [x + t * w, z] : [x, z + t * d]);
    const [ax, az] = side(-0.32);
    const [bx, bz] = side(0.34);
    return [
      shadeFacets(paint(stoneGeometry(1, seed, 0.2).scale(w * 0.4, h * 0.6, d * 0.58).translate(x, h * 0.42, z), cave ? 0x746b60 : 0x95958d), seed),
      shadeFacets(paint(stoneGeometry(1, seed + 1, 0.25).scale(long ? w * 0.26 : w * 0.5, h * 0.42, long ? d * 0.5 : d * 0.26).translate(ax, h * 0.32, az), cave ? 0x7b7266 : 0xa3a197), seed + 1),
      shadeFacets(paint(stoneGeometry(1, seed + 2, 0.25).scale(long ? w * 0.24 : w * 0.48, h * 0.36, long ? d * 0.48 : d * 0.24).translate(bx, h * 0.28, bz), cave ? 0x686157 : 0x8c8c84), seed + 2),
      shadeFacets(paint(stoneGeometry(0.5, seed + 3, 0.3).translate(x + (long ? w * 0.1 : d * 0.5 + 0.2), 0.2, z + (long ? d * 0.5 + 0.2 : w * 0.1)), cave ? 0x6f675d : 0xa7a59b), seed + 3),
    ];
  }
  if (kind === 'bush') { // 덤불의 화살 맞는 모양 (그리는 것은 buildField 의 plantBushes): 넓적하게 둥근 수풀 덩어리 하나 + 위에 작은 혹 몇 개 (공을 한 줄로 이으면 애벌레처럼 보여서)
    const long = w >= d;
    const L = long ? w : d; // 긴 쪽 길이
    const along = (t) => (long ? [x + t, z] : [x, z + t]);
    const p = [paint(new THREE.IcosahedronGeometry(1, 1).scale(w * 0.52, h * 1.15, d * 0.55).translate(x, h * 0.5, z), 0x5a9a42)];
    const n = Math.max(2, Math.round(L / 1.1));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5;
      const [bx, bz] = along(t * L * 0.75 + (rnd(seed + i) - 0.5) * 0.3);
      const r = 0.3 + rnd(seed + i + 4) * 0.12;
      p.push(blob(r, bx, h * 1.15 + rnd(seed + i + 7) * 0.08, bz + (long ? (rnd(seed + i + 9) - 0.5) * d * 0.3 : 0), rnd(seed + i + 3) < 0.5 ? 0x64a84c : 0x6fb251, 0.7));
    }
    return p;
  }
  if (kind === 'tree') { // 나무의 화살 맞는 모양 (그리는 것은 buildField 의 treeSteps): 몸통 + 둥근 잎 뭉치 셋 (잎은 높이 있어 막지 않는다)
    const leaf = (rr, lx, ly, lz, i) => blob(rr, x + lx, ly, z + lz, rnd(seed + i) < 0.5 ? 0x4f9a3f : 0x5fae4a);
    return [
      paint(new THREE.CylinderGeometry(w * 0.32, w * 0.45, 3.2, 10).translate(x, 1.6, z), 0x8a5f3b),
      leaf(1.5, 0, 3.6, 0, 1), leaf(1.05, 0.8, 3.1, 0.4, 2), leaf(1.0, -0.7, 3.2, -0.5, 3),
    ];
  }
  if (kind === 'stump') { // 그루터기: 몸통 + 나이테 윗면 + 이끼 조금
    return [
      paint(new THREE.CylinderGeometry(w * 0.45, w * 0.55, h, 12).translate(x, h / 2, z), 0x8a5f3b),
      paint(new THREE.CylinderGeometry(w * 0.42, w * 0.42, 0.03, 12).translate(x, h + 0.01, z), 0xe3c08a),
      blob(0.22, x + w * 0.35, h * 0.4, z + 0.1, 0x7aa34e, 0.5),
    ];
  }
  const r = h / 2;
  return [
    paint(new THREE.CylinderGeometry(r, r * 1.05, w, 14).rotateZ(Math.PI / 2).translate(x, r, z), 0x8a5f3b),
    ...[-1, 1].map((s) => paint(new THREE.CylinderGeometry(r * 0.88, r * 0.88, 0.04, 14).rotateZ(Math.PI / 2).translate(x + s * (w / 2 + 0.01), r, z), 0xe3c08a)), // 나이테 면
    blob(0.32, x - w * 0.2, h * 0.92, z, 0x7aa34e, 0.35), blob(0.26, x + w * 0.25, h * 0.9, z + 0.1, 0x86b05a, 0.35), // 이끼
  ];
}

// 화살이 a→b (평평한 땅 기준 자리) 로 지나가며 엄폐물 그린 모양에 닿은 자리 (없으면 null).
// 끝자리 b 가까이 있는 엄폐물만 그 모양(처음 물을 때 한 번 만들어 둔다)과 부딪혀 본다
const coverMeshes = new Map();
const rayTool = new THREE.Raycaster();
const rayDir = new THREE.Vector3();
export function coverRay(a, b) {
  const k = duelSlot(b.x, b.z);
  if (k < 0) return null;
  const cx = DUEL_SLOT_X[k];
  const len = a.distanceTo(b);
  if (len < 1e-6) return null;
  rayTool.set(a, rayDir.subVectors(b, a).divideScalar(len));
  rayTool.far = len;
  let best = null;
  duelCovers(k).forEach((c, i) => {
    if (Math.abs(b.x - cx - c.x) > c.w / 2 + 1.5 || Math.abs(b.z - ARENA.z - c.z) > c.d / 2 + 1.5 || b.y > c.h + 2) return;
    const key = `${SLOT_MAP[k]}${k}:${i}`;
    if (!coverMeshes.has(key)) {
      const geo = mergeGeometries(coverParts(c, cx + c.x, ARENA.z + c.z, k * 31 + i, SLOT_MAP[k] === 'cave').map((g) => (g.index ? g.toNonIndexed() : g)));
      geo.computeBoundingSphere();
      coverMeshes.set(key, new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
    }
    const hit = rayTool.intersectObject(coverMeshes.get(key), false)[0];
    if (hit && (!best || hit.distance < best.distance)) best = hit;
  });
  return best?.point ?? null;
}

// 대결장 6곳을 한 덩어리로: 풀밭 바닥 (한 빛깔에 짧은 풀 결만. 얼룩·꽃 점은 지저분해 보여 뺐다) · 팀 쪽 끝 색 풀밭 · 둘레 나무 울타리 · 엄폐물
// 대결장 그림: 밑 풀밭 한 장 + 대결장마다 한 덩어리 (slots[k]). 내가 있는 대결장만 그리려고 나눈다 (넷을 합치면 늘 넷 다 그렸다)
// 대결장 하나를 한 번에 만들면 태블릿이 0.5초 멈췄다 (2026-12-22 테스트 서버 기록): 조각을 만들며 자주 yield 하고, ensure 가 장면마다 BUILD_MS 만큼만 이어 만든다
const BUILD_MS = 8;
const CHUNK = 700; // 한 메시로 합치는 조각 수 (합치기·외곽선은 중간에 쉴 수 없어 나눈다)
export function buildArenas() {
  const { hx, hz, z } = ARENA;
  const merged = (parts) => addOutline(new THREE.Mesh(mergeStones(parts), stoneToon), 0.02);
  const mergedBuilt = (parts) => addOutline(new THREE.Mesh(mergeSkinned(parts), skinToon), 0.02); // 나무·돌·천으로 만든 것
  // 대결장들 밑 넓은 풀밭: 없으면 울타리 너머가 하늘이라 바닥이 뚫린 것처럼 보였다 (양쪽 대결장 세 곳씩 한 장)
  // 북쪽 끝은 언덕 높이 지도(TERRAIN, z > -136) 밖에서 멈춘다: 모서리 꼭짓점 하나가 그 안에 들어가면 셰이더가 그 점만 언덕만큼 올려
  // 큰 삼각형이 통째로 기울어 대결장 바닥 위로 군데군데 솟았다 (친구 발이 바닥에 묻혀 보이던 것)
  const gz0 = z - hz - 60, gz1 = TERRAIN.z0 - 1;
  const ground = new THREE.Mesh(mergeGeometries([-1, 1].map((sx) => box(300, 0.1, gz1 - gz0, sx * 190, -0.08, (gz0 + gz1) / 2, 0x8cc46c).toNonIndexed())), turfToon());
  const slots = DUEL_SLOT_X.map(() => new THREE.Group()); // 대결장마다 고른 맵 그림 하나 (ensure 가 채운다)
  const built = new Map(); // `${k}:${맵}` → 그림 (맵을 다시 고르면 그대로 쓴다)
  // 대결장 k 를 지금 맵(SLOT_MAP)으로: 처음이면 ms 만큼씩 이어 만든다 (내가 들어간 대결장만 불린다). 다 만들었으면 true
  function ensure(k, ms = BUILD_MS) {
    const key = `${k}:${SLOT_MAP[k]}`;
    if (!built.has(key)) {
      const g = new THREE.Group();
      built.set(key, { g, job: (SLOT_MAP[k] === 'cave' ? buildCave : buildField)(g, DUEL_SLOT_X[k], k) });
    }
    const b = built.get(key);
    if (slots[k].userData.key !== key) {
      slots[k].clear();
      slots[k].add(b.g);
      slots[k].userData.key = key;
    }
    for (const until = performance.now() + ms; b.job && performance.now() < until;) if (b.job.next().done) b.job = null;
    return !b.job;
  }
  // 조각들을 CHUNK 개씩 합쳐 g 에 붙인다
  function* addMerged(g, parts) {
    for (const [list, join] of [[parts.filter((p) => !p.userData.built), merged], [parts.filter((p) => p.userData.built), mergedBuilt]]) {
      for (let i = 0; i < list.length; i += CHUNK) { g.add(join(list.slice(i, i + CHUNK))); yield; }
    }
  }
  function* buildField(slot, cx, k) {
    const parts = [];
    // 바닥 윗면은 0 (발바닥 높이): 2~3cm 위에 깔면 모두 발이 바닥에 묻혀 보였다
    parts.push(box(hx * 2 + 1.2, 0.6, hz * 2 + 1.2, cx, -0.32, z, 0x8a6a48)); // 흙 가장자리
    const turf = [box(hx * 2 + 1, 0.02, hz * 2 + 1, cx, -0.01, z, 0x9dd17c)]; // 풀밭은 짧은 풀 결이 있는 재질로 따로 (ground-tex.js)
    TEAM.forEach((t, i) => turf.push(box(hx * 2, 0.02, 3, cx, 0, z + (i ? 1 : -1) * (hz - 1.5), i ? 0xa9d6c4 : 0xd8d78a))); // 팀 쪽 끝: 빨강은 노란 풀, 파랑은 푸른 풀 (바닥보다 1cm 위)
    slot.add(new THREE.Mesh(mergeGeometries(turf), turfToon()));
    // 둘레: 나무 울타리 (기둥 + 가로대 두 줄)
    const fence = (x0, z0, len, alongX) => {
      const rail = (y) => (alongX ? box(len, 0.1, 0.07, x0, y, z0, 0xb58352) : box(0.07, 0.1, len, x0, y, z0, 0xb58352));
      parts.push(asBuilt(rail(0.42)), asBuilt(rail(0.78)));
      const n = Math.round(len / 2);
      for (let i = 0; i <= n; i++) {
        const t = -len / 2 + (i * len) / n;
        parts.push(asBuilt(box(0.16, 1, 0.16, alongX ? x0 + t : x0, 0.5, alongX ? z0 : z0 + t, 0x8a5f3b)));
        parts.push(asBuilt(paint(new THREE.ConeGeometry(0.115, 0.12, 4).rotateY(Math.PI / 4).translate(alongX ? x0 + t : x0, 1.06, alongX ? z0 : z0 + t), 0x8a5f3b))); // 뾰족한 기둥 머리
      }
    };
    for (const s of [-1, 1]) { fence(cx, z + s * (hz + 0.35), hx * 2 + 0.7, true); yield; fence(cx + s * (hx + 0.35), z, hz * 2 + 0.7, false); yield; }
    // 나무: 들판과 같은 나무 (field.js). 줄기 굵기는 막는 자리(coverParts)와 비슷하게, 잎은 눈높이를 가리지 않게 2m 위부터 · 울타리 밖 나무는 들어갈 수는 없고 보기만
    const trees = [];
    const tree = (x, zz, w, s) => trees.push({ x, z: zz, s: w * 1.85, h: 1.05, look: rnd(s + 3) < 0.25 ? 2 : 0 });
    for (let i = 0; i < 40; i++) {
      const s = k * 500 + i;
      const side = i % 4;
      const out = 4 + rnd(s) * 9;
      const along = (rnd(s + 1) - 0.5) * 2;
      const tx = side < 2 ? cx + along * (hx + 8) : cx + (side === 2 ? -1 : 1) * (hx + out);
      const tz = side < 2 ? z + (side ? 1 : -1) * (hz + out) : z + along * (hz + 8);
      tree(tx, tz, 0.7 + rnd(s + 2) * 0.3, s);
    }
    const bushes = []; // 덤불: 들판과 같은 풀숲 여러 포기를 긴 쪽으로 나란히
    for (const [i, c] of COVERS.entries()) {
      if (c.kind === 'tree') { tree(cx + c.x, z + c.z, c.w, k * 31 + i); continue; }
      if (c.kind !== 'bush') { parts.push(...coverParts(c, cx + c.x, z + c.z, k * 31 + i)); yield; continue; }
      const long = c.w >= c.d, L = Math.max(c.w, c.d), n = Math.max(1, Math.round(L / 0.85));
      for (let j = 0; j < n; j++) {
        const t = (n > 1 ? j / (n - 1) - 0.5 : 0) * (L - 1.1);
        bushes.push({ x: cx + c.x + (long ? t : 0), z: z + c.z + (long ? 0 : t), s: 0.84, rot: rnd(k * 31 + i * 7 + j) * 6.28 });
      }
    }
    plantBushes(slot, bushes);
    slot.userData.trees = yield* treeSteps(slot, trees); // 매 장면 부른다 (step): 먼 나무는 거친 모양으로
    yield* addMerged(slot, parts);
    slot.add(buildGrass(cx, k, COVERS));
  }
  // 석굴 (ㄱ자, shared/duel.js CAVE): 돌바닥 · 굴 벽 (울퉁불퉁한 큰 바위를 줄지어) · 벽 밖 바위 덩어리 (위에서 봐도 풀밭이 안 보이게) · 벽 발치 수정 · 엄폐물
  // shortcut: 천장은 없다 (3인칭 카메라가 굴 위로 올라가면 천장에 가린다). 더 굴처럼 하려면 1인칭일 때만 천장을 그린다
  function* buildCave(group, cx, k) {
    const { half: H, inner: I, wall: WH } = CAVE;
    const parts = [];
    const lights = []; // 수정 빛 (bakeCaveLight · 빛무리)
    const hangAt = (geos, x, zz, y) => geos.map((g) => g.translate(-x, 0, -zz).rotateX(Math.PI).translate(x, y, zz)); // 땅에서 자라는 모양을 뒤집어 (x, zz) 위 높이 y 에 매단다
    const L = (H + I) / 2, LW = H - I; // 굴 한 줄 가운데 · 폭
    // 바위 바닥 (윗면 0): 벽과 같은 어두운 잿빛 바위. 어두운 바닥 위에 납작하고 울퉁불퉁한 바위 판을 제멋대로 깔아 (크기·방향·빛깔이 조금씩 다름) 굴 바닥처럼
    // 팀 쪽 끝 판만 빛깔을 살짝 (빨강 끝은 따뜻하게, 파랑 끝은 차갑게)
    parts.push(box(H * 2 + 24, 0.6, H * 2 + 24, cx, -0.32, z, 0x4f4941)); // 굴 벽 밑까지 (벽 바위 사이 틈으로 밖 풀밭이 보이지 않게)
    const T = 2.2; // 바위 판 간격 (m)
    const SLAB = [0x6f675d, 0x766d62, 0x686157, 0x7b7266];
    const floor = [parts.pop()]; // 바닥은 결 재질이 달라 따로 모은다 (ground-tex.js)
    for (let j = 0; j < (H * 2) / T; j++) {
      for (let i = 0; i < (H * 2) / T; i++) {
        const s = 7000 + k * 2000 + j * 50 + i;
        const mx = -H + (i + 0.5) * T + (rnd(s) - 0.5) * 0.7, mz = -H + (j + 0.5) * T + (rnd(s + 1) - 0.5) * 0.7;
        if (!(mz > I || mx > I)) continue; // ㄱ 안쪽 바위 자리
        const team = mx < -H + 3 && mz > I ? 0x7f6c58 : mz < -H + 3 && mx > I ? 0x5f6a6e : null; // 빨강 끝 · 파랑 끝
        const r = T * (0.6 + rnd(s + 2) * 0.12);
        const g = stoneGeometry(1, s, 0.5).scale(r, 0.07, r * (0.85 + rnd(s + 3) * 0.3)).rotateY(rnd(s + 4) * 3).translate(cx + mx, -0.03, z + mz);
        floor.push(shadeFacets(paint(g, team ?? SLAB[Math.floor(rnd(s + 5) * SLAB.length)]), s));
      }
      yield;
    }
    // 굴 벽: 선분마다 크고 작은 바위를 세 층으로 엇갈려 쌓는다 (아래는 크고 어둡게, 위로 갈수록 작고 밝게). 굴 안으로는 0.3m 남짓만 내민다 (화살이 그 선에서 막힌다: shared/duel.js shotPad)
    // 꼭대기는 뾰족한 바위를 군데군데 세워 들쭉날쭉하게. 평평한 뒷벽(아래 rockTop)은 바위 층 뒤로 물려 굴 안에서는 보이지 않는다
    const LAYERS = [ // y 가운데 · 반지름 · 간격 · 굴 밖으로 물린 정도 (반지름 배) · 세로 늘림 · 빛깔
      { y: 1.3, r: 2.0, step: 2.3, off: 0.9, sy: 0.85, c: [0x5c544b, 0x635b51, 0x585148] },
      { y: 3.7, r: 1.8, step: 2.5, off: 0.88, sy: 1.0, c: [0x686057, 0x6f675d, 0x655d53] },
      { y: 6.0, r: 1.6, step: 2.7, off: 0.85, sy: 1.05, c: [0x766d62, 0x6f675d, 0x7b7266] },
    ];
    const segs = [[-H, H, H, H], [H, H, H, -H], [H, -H, I, -H], [I, -H, I, I], [I, I, -H, I], [-H, I, -H, H]]; // [x0, z0, x1, z1] 굴을 시계 방향으로 한 바퀴
    const rockAt = (sd, r, sx, sy, sz, x, y, zz, c) => parts.push(shadeFacets(paint(stoneGeometry(1, sd, 0.2).scale(r * sx, r * sy, r * sz)
      .rotateY(rnd(sd + 7) * 6.28).rotateZ((rnd(sd + 8) - 0.5) * 0.35).translate(x, y, zz), c), sd));
    for (const [si, [x0, z0, x1, z1]] of segs.entries()) {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const ux = (x1 - x0) / len, uz = (z1 - z0) / len;
      const ox = -uz, oz = ux; // 굴 밖 쪽 (시계 방향으로 돌면 왼쪽)
      const at = (t, out) => [cx + x0 + ux * t + ox * out, z + z0 + uz * t + oz * out];
      for (const [li, L] of LAYERS.entries()) {
        const n = Math.ceil(len / L.step);
        for (let i = 0; i <= n; i++) {
          const sd = 8000 + k * 3000 + si * 400 + li * 120 + i;
          const r = L.r * (0.85 + rnd(sd) * 0.35);
          const t = ((i + (li % 2) * 0.5 + (rnd(sd + 1) - 0.5) * 0.4) / n) * len;
          const [x, zz] = at(t, r * L.off);
          rockAt(sd, r, 1.1 + rnd(sd + 2) * 0.3, L.sy * (0.8 + rnd(sd + 3) * 0.35), 0.95, x, L.y + (rnd(sd + 4) - 0.5) * 0.6, zz, L.c[i % 3]);
          yield;
        }
      }
      for (let t = 1 + rnd(si) * 3; t < len; t += 3 + rnd(si * 7 + t) * 4) { // 꼭대기 뾰족 바위
        const sd = 9900 + k * 3000 + si * 97 + Math.round(t * 10);
        const r = 1.1 + rnd(sd) * 0.5;
        const [x, zz] = at(t, 1.6 + r * 0.5);
        rockAt(sd, r, 0.8, 1.6 + rnd(sd + 1) * 0.8, 0.8, x, 7.6 + rnd(sd + 2) * 0.8, zz, rnd(sd + 3) < 0.5 ? 0x7b7266 : 0x6f675d);
      }
      for (let t = 2; t < len - 1; t += 5 + rnd(si + t) * 6) { // 벽 발치 수정 (보기만: 벽 쪽으로 붙여 걸리지 않게)
        const sd = 9500 + k * 300 + si * 40 + Math.round(t);
        if (rnd(sd) >= 0.45) continue;
        const [qx, qz] = at(t, 0.4);
        parts.push(...coverParts({ kind: 'crystal', w: 1.2, d: 1.2, h: 1 }, qx, qz, sd));
        lights.push({ x: qx, y: 0.7, z: qz, r: 7.5, i: 0.75, c: CRYSTAL_LIGHT[sd % 2], halo: 2.2 });
      }
      yield;
    }
    // 벽 밖 바위 덩어리: 바위 층 뒤 3.5m 부터 천장까지 (안쪽 바위 · 네모 둘레). 위에서 봐도 밖 풀밭이 보이지 않게
    const B0 = 3.5;
    const rockTop = (w, d, x, zz) => parts.push(box(w, CAVE.ceil + 0.2, d, cx + x, (CAVE.ceil + 0.2) / 2, z + zz, 0x4f4941)); // 천장까지 (벽 꼭대기와 천장 사이 틈으로 밖이 보이지 않게)
    rockTop(H + I - B0, H + I - B0, (-H + I - B0) / 2, (-H + I - B0) / 2);
    rockTop(H * 2 + 30, 20, 0, H + B0 + 10); rockTop(H * 2 + 30, 20, 0, -H - B0 - 10); rockTop(12, H * 2, H + B0 + 6, 0); rockTop(12, H * 2, -H - B0 - 6, 0);
    for (const [i, c] of mapCovers('cave').entries()) {
      parts.push(...coverParts(c, cx + c.x, z + c.z, k * 31 + i, true));
      if (c.kind === 'crystal') lights.push({ x: cx + c.x, y: 0.9, z: z + c.z, r: 12, i: 1.1, c: CRYSTAL_LIGHT[i % 2], halo: 3.6 });
      yield;
    }
    // 땅굴 지붕 (CAVE_ROOFS): 두꺼운 바위판 + 밑에 매달린 바위 덩이 · 짧은 종유석 + 윗면에 얹힌 돌 + 12m 마다 빛나는 수정 (통로 안을 밝힌다)
    for (const [ri, r] of CAVE_ROOFS.entries()) {
      const w = r.x1 - r.x0, d = r.z1 - r.z0, mx = (r.x0 + r.x1) / 2, mz = (r.z0 + r.z1) / 2;
      parts.push(box(w, 0.8, d, cx + mx, r.y + 0.4, z + mz, 0x4f4941));
      for (let a = 1.5; a < w; a += 3) for (let b = 1.5; b < d; b += 3) {
        const sd = 50000 + k * 4000 + ri * 400 + Math.round(a) * 20 + Math.round(b);
        const x = cx + r.x0 + a + (rnd(sd) - 0.5), zz = z + r.z0 + b + (rnd(sd + 1) - 0.5);
        const rr = 1.3 + rnd(sd + 2) * 0.6;
        parts.push(shadeFacets(paint(stoneGeometry(1, sd, 0.3).scale(rr, 0.3 + rnd(sd + 3) * 0.25, rr).rotateY(rnd(sd + 4) * 6.28).translate(x, r.y + 0.05, zz), [0x5c544b, 0x655d53, 0x585148][(a + b) % 3 | 0]), sd)); // 밑
        parts.push(shadeFacets(paint(stoneGeometry(1, sd + 9, 0.5).scale(rr, 0.35 + rnd(sd + 5) * 0.35, rr).rotateY(rnd(sd + 6) * 6.28).translate(x, r.y + 0.8, zz), [0x6b6359, 0x635b51][(a + b) % 2 | 0]), sd + 9)); // 윗면
        if (rnd(sd + 7) < 0.18) parts.push(...hangAt(spire(x, zz, 0.2 + rnd(sd + 8) * 0.15, 0.6 + rnd(sd + 10) * 0.6, sd), x, zz, r.y + 0.05));
        yield;
      }
      const long = w >= d;
      for (let t = 6; t < (long ? w : d) - 2; t += 12) { // 지붕 수정 (빛)
        const x = cx + (long ? r.x0 + t : mx), zz = z + (long ? mz : r.z0 + t);
        parts.push(...hangAt(coverParts({ kind: 'crystal', w: 1.1, d: 1.1, h: 0.9 }, x, zz, 52000 + k * 100 + ri * 10 + t), x, zz, r.y + 0.05));
        lights.push({ x, y: r.y - 0.7, z: zz, r: 8.5, i: 0.9, c: CRYSTAL_LIGHT[(ri + Math.round(t)) % 2], halo: 2.4 });
      }
      yield;
    }
    // 천장 (CAVE.ceil): 두꺼운 바위판 + 매달린 울퉁불퉁한 바위 덩이 + 종유석 + 군데군데 빛나는 수정. 3인칭 카메라가 천장 위로 올라가면 숨긴다 (createDuel step)
    const C = CAVE.ceil;
    const ceil = [box(H * 2 + 40, 1.2, H * 2 + 40, cx, C + 0.6, z, 0x4f4941)];
    const inCave = (x, zz) => (x > I - 2 || zz > I - 2) && Math.abs(x) < H + 2 && Math.abs(zz) < H + 2;
    for (let j = 0; j < (H * 2) / 4; j++) for (let i = 0; i < (H * 2) / 4; i++) { // 매달린 바위 (4m 간격)
      const sd = 30000 + k * 3000 + j * 30 + i;
      const x = -H + (i + 0.5) * 4 + (rnd(sd) - 0.5) * 2, zz = -H + (j + 0.5) * 4 + (rnd(sd + 1) - 0.5) * 2;
      if (!inCave(x, zz)) continue;
      const r = 2 + rnd(sd + 2) * 1.2;
      ceil.push(shadeFacets(paint(stoneGeometry(1, sd, 0.3).scale(r, 0.5 + rnd(sd + 3) * 0.6, r * (0.8 + rnd(sd + 4) * 0.4)).rotateY(rnd(sd + 5) * 6.28).translate(cx + x, C + 0.1, z + zz), [0x5c544b, 0x655d53, 0x585148][(i + j) % 3]), sd));
      yield;
    }
    const hang = (geos, x, zz) => hangAt(geos, x, zz, C + 0.2);
    for (let i = 0; i < 70; i++) { // 종유석
      const sd = 40000 + k * 500 + i;
      const along = -H + 2 + rnd(sd) * (H * 2 - 4), across = I + 2 + rnd(sd + 1) * (LW - 4);
      const [x, zz] = i % 2 ? [along, across] : [across, along];
      ceil.push(...hang(spire(cx + x, z + zz, 0.35 + rnd(sd + 2) * 0.35, 1.2 + rnd(sd + 3) * 2, sd), cx + x, z + zz));
      yield;
    }
    for (let i = 0; i < 10; i++) { // 천장 수정 (빛)
      const sd = 45000 + k * 100 + i;
      const along = -H + 6 + (i + rnd(sd)) * ((H * 2 - 12) / 10), across = I + 5 + rnd(sd + 1) * (LW - 10);
      const [x, zz] = i % 2 ? [along, across] : [across, along];
      ceil.push(...hang(coverParts({ kind: 'crystal', w: 1.6, d: 1.6, h: 1.3 }, cx + x, z + zz, sd), cx + x, z + zz));
      lights.push({ x: cx + x, y: C - 1, z: z + zz, r: 13, i: 0.95, c: CRYSTAL_LIGHT[i % 2], halo: 3.2, ceil: true });
    }
    // 굴 전체를 어둡게 하고 수정 둘레만 밝게 (빛 받는 것만. 수정은 스스로 빛난다)
    yield* bakeCaveLight([...floor, ...parts, ...ceil].filter((g) => !g.userData.glow), lights, 0.62);
    const roof = new THREE.Group();
    group.add(roof);
    group.userData.ceiling = roof;
    const ground = merged(floor);
    ground.material = floorToon('cave');
    group.add(ground);
    for (const [g, geos] of [[group, parts], [roof, ceil]]) {
      yield* addMerged(g, geos.filter((x) => !x.userData.glow));
      const glow = geos.filter((x) => x.userData.glow);
      if (glow.length) g.add(addOutline(new THREE.Mesh(mergeGeometries(glow), GLOW_MAT), 0.02));
      yield;
    }
    for (const L of lights) (L.ceil ? roof : group).add(halo(L.x, L.y + (L.ceil ? -0.2 : 0.1), L.z, L.halo, L.c));
  }
  return { ground, slots, ensure };
}

// 대결장 바닥 풀포기: 성긴 포기(grass.js)를 한 InstancedMesh 로 (바람에 흔들림, 외곽선 없음). 엄폐물 자리는 비운다
function buildGrass(cx, k, covers) {
  const { hx, hz, z } = ARENA;
  const spots = [];
  {
    // 1600포기 (한 번에 그리는 InstancedMesh 하나 · 약 1.9만 삼각형, 내가 있는 대결장만 그린다). 반은 고르게, 반은 덤불처럼 몇 포기씩 모여 난다
    for (let i = 0, n = 0; n < 1600 && i < 8000; i++) {
      const s = 9000 + k * 9000 + i;
      const g = 50000 + k * 9000 + Math.floor(i / 6); // 모여 나는 무리 (6번씩 같은 가운데)
      const clump = rnd(s + 7) < 0.5;
      const x = clump ? (rnd(g) * 2 - 1) * (hx - 1.5) + (rnd(s) - 0.5) * 2.4 : (rnd(s) * 2 - 1) * (hx - 0.6);
      const zz = clump ? (rnd(g + 0.5) * 2 - 1) * (hz - 1.5) + (rnd(s + 0.5) - 0.5) * 2.4 : (rnd(s + 0.5) * 2 - 1) * (hz - 0.6);
      if (Math.abs(x) > hx - 0.6 || Math.abs(zz) > hz - 0.6) continue;
      if (covers.some((c) => Math.abs(x - c.x) < c.w / 2 + 0.4 && Math.abs(zz - c.z) < c.d / 2 + 0.4)) continue;
      spots.push([cx + x, z + zz, s]);
      n++;
    }
  }
  const mesh = new THREE.InstancedMesh(grassTuft('meadow', true), bladed(windToon(0xffffff, { vertexColors: true })), spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  spots.forEach(([x, zz, s], i) => {
    const sc = 0.8 + rnd(s + 1) * 0.7;
    mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0, zz), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd(s + 2) * 6.28), new THREE.Vector3(sc, sc * (0.9 + rnd(s + 3) * 0.5), sc)));
    mesh.setColorAt(i, grassTint(col.set(0x9dd17c), rnd(s + 4)));
  });
  return mesh;
}

// setYaw(yaw): 카메라 방향 (라운드 시작에 내 팀이 상대 쪽을 보게) · onHurt(피해, 머리): 내가 맞음 · ammo(): 내 화살통에 남은 화살 (-1: 채우는 중)
// onShot(sid, [출발 x·y·z, 방향 x·y·z]): 친구가 1인칭으로 쏜 화살 길
export function createDuel({ scene, camera, toast, getRoom, setYaw, onHurt, ammo, onShot, onRevive }) {
  const group = new THREE.Group();
  group.visible = false;
  const arenas = buildArenas();
  group.add(arenas.ground, ...arenas.slots);
  // 숨긴 견본: 석굴은 들어가야 만들어지므로, 없으면 로딩 화면의 셰이더 미리 준비(main.js warmStep)가 수정·빛무리 재질을 못 본다
  const sample = new THREE.Group();
  sample.visible = false;
  sample.add(new THREE.Mesh(box(0.01, 0.01, 0.01, 0, 0, 0, 0xffffff), GLOW_MAT), halo(0, 0, 0, 0.01, 0xffffff));
  group.add(sample);
  const labels = [];
  scene.add(group);

  const panel = document.getElementById('play-panel');
  const roomBox = document.getElementById('duel-room');
  const hud = document.getElementById('duel-hud');
  const mark = document.createElement('div'); // 맞히면 화면 가운데 ✕ (머리면 노랑)
  mark.id = 'duel-hit';
  document.body.append(mark);
  const winBox = document.createElement('div'); // 경기가 끝나면 화면 가운데 위에 이긴 팀을 크게
  winBox.id = 'duel-win';
  winBox.className = 'hidden';
  document.body.append(winBox);
  let st = null; // 내 방 (server/duel.js 'duel')
  let rooms = [];
  let endAt = 0;
  let respawnAt = 0; // 데스매치: 내가 다시 살아나는 때 (performance.now)
  const safeUntil = new Map(); // 데스매치: 막 살아나 안 맞는 친구 → 끝나는 때 (performance.now)
  let hold = null; // 3·2·1 동안 서 있는 자리
  let shown = '';
  let winShown = '';
  let roomShown = '';
  const sent = { here: false };
  const send = (type, msg) => getRoom()?.send(type, msg);
  const mySid = () => getRoom()?.sessionId;
  const memberOf = (sid) => st?.members.find((m) => m[0] === sid);
  const mine = () => memberOf(mySid());
  const listOpen = () => panel.dataset.view === 'duel' && !panel.classList.contains('hidden');

  function renderList() {
    if (!listOpen()) return;
    const row = (r) => `<div class="party-row">
        <span>${esc(r.name)} <small>${DUEL_KINDS[r.kind] ?? ''} · ${DUEL_MAPS[r.map] ?? ''} · ${r.n}/${r.max}명${r.ph !== 'lobby' ? ' · 대결 중' : ''}</small></span>
        ${r.n >= r.max ? '<small>꽉 찼어요</small>' : r.kind === 'tdm' && r.t
    ? TEAM.map((t, i) => `<button type="button" class="join team t${i}" data-act="djoin" data-id="${r.id}" data-team="${i}" ${duelTeamOk(i, r.t) ? '' : 'disabled title="이 팀은 꽉 찼어요"'}>${t.icon} ${r.t[i]}</button>`).join('')
    : `<button type="button" class="join" data-act="djoin" data-id="${r.id}">들어가기</button>`}
      </div>`;
    panel.innerHTML = `<button type="button" class="win-x" data-act="close" aria-label="창 닫기">${ICO.x}</button><h3>활쏘기 대결</h3>
      <p class="party-note">친구 방에 들어가거나 새 방을 만들어요.<br>최대 ${DUEL_TEAM_MAX}:${DUEL_TEAM_MAX} · 모이는 대로 시작!<br>대결 중에도 들어갈 수 있어요.<br><b>방장이 방식을 골라요</b><br>${KIND_NOTE.round}<br>${KIND_NOTE.tdm}</p>
      <div class="party-list race-list">${rooms.length ? rooms.map(row).join('') : '<p class="party-note">아직 방이 없어요. 첫 방을 만들어 봐요!</p>'}</div>
      <button type="button" class="party-main" data-act="dmake">＋ 방 만들기</button>
      <div class="party-btns"><button type="button" data-act="back">← 놀이 고르기</button><button type="button" data-act="close">닫기</button></div>`;
  }
  // 놀이 고르기 창 (race.js 가 그린다) 에서 '활쏘기 대결' · 방 목록의 단추들. 뒤로·닫기는 race.js 가 맡는다
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'play' && b.dataset.id === 'duel') { panel.dataset.view = 'duel'; renderList(); send('duelList'); }
    else if (act === 'dmake' || act === 'djoin') {
      if (act === 'dmake') send('duelMake'); else send('duelJoin', b.dataset.team ? { id: Number(b.dataset.id), team: Number(b.dataset.team) } : Number(b.dataset.id));
      panel.classList.add('hidden');
    }
  });

  // 대기 창: 두 팀 · 팀 바꾸기 · 준비 · (방장) 출발 · 나가기
  function renderRoom(here) {
    let html = '';
    if (here && st?.ph === 'lobby') {
      const me = mySid();
      const host = st.host === me;
      const full = [0, 1].every((t) => st.members.some((m) => m[2] === t)); // 두 팀에 한 명 이상
      const waiting = st.members.filter(([sid, , , ready]) => sid !== st.host && !ready).length;
      const meReady = !!mine()?.[3];
      const team = (t) => {
        const ms = st.members.filter((x) => x[2] === t);
        const row = (m) => `<div class="party-row${m[0] === me ? ' me' : ''}"><span>${m[0] === st.host ? (ei('👑') + ' ') : ''}${esc(m[1])}</span>
            <small>${m[0] === st.host ? '방장' : m[3] ? ei('✅') : ei('⏳')}</small></div>`;
        return `<div class="duel-team t${t}"><h4>${TEAM[t].icon} ${TEAM[t].name} <small>${ms.length}/${st.max}</small></h4>
          ${ms.map(row).join('') || '<div class="empty">비어 있어요</div>'}</div>`;
      };
      const other = 1 - (mine()?.[2] ?? 0);
      const cnt = (t) => st.members.filter((m) => m[2] === t).length;
      const canSwap = cnt(other) < st.max && (st.kind !== 'tdm' || cnt(other) < cnt(1 - other)); // 점수 대결: 옮겨서 2명 넘게 벌어지면 안 된다
      const kinds = Object.entries(DUEL_KINDS).map(([k, name]) => `<button type="button" data-act="kind" data-kind="${k}" class="${st.kind === k ? 'on' : ''}" ${host ? '' : 'disabled'}>${name}</button>`).join('');
      const maps = Object.entries(DUEL_MAPS).map(([k, name]) => `<button type="button" data-act="map" data-map="${k}" class="${(st.map ?? 'field') === k ? 'on' : ''}" ${host ? '' : 'disabled'}>${k === 'cave' ? ei('🪨') : ei('🌳')} ${name}</button>`).join('');
      html = `<h3>${esc(st.name)}</h3>
        <div class="duel-kind">${kinds}</div>
        <div class="duel-kind">${maps}</div>
        <p class="party-note">${KIND_NOTE[st.kind]}${host ? '' : ' <b>(방장이 골라요)</b>'}</p>
        <div class="duel-teams">${team(0)}${team(1)}</div>
        ${canSwap ? `<div class="party-btns"><button type="button" data-act="team">${TEAM[other].icon} ${TEAM[other].name} 팀으로 옮기기</button></div>` : ''}
        ${host
          ? `<button type="button" class="party-main" data-act="go" ${!full || waiting ? 'disabled' : ''}>시작!</button>
             <p class="party-note">${!full ? '두 팀에 한 명씩은 있어야 시작할 수 있어요' : waiting ? `친구 ${waiting}명이 아직 준비하고 있어요` : '모두 준비됐어요! 시작을 눌러요'}</p>`
          : `<button type="button" class="party-main${meReady ? ' off' : ''}" data-act="ready">${meReady ? '준비 취소' : '준비 완료'}</button>
             <p class="party-note">모두 준비하면 방장이 시작을 눌러요</p>`}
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
    if (act === 'go') send('duelGo');
    else if (act === 'ready') send('duelReady', !mine()?.[3]);
    else if (act === 'team') send('duelTeam');
    else if (act === 'leave') send('duelLeave');
    else if (act === 'kind') send('duelKind', b.dataset.kind);
    else if (act === 'map') send('duelMap', b.dataset.map);
  });

  const down = () => (st?.ph === 'fight' || st?.ph === 'round') && (mine()?.[4] ?? 1) <= 0;
  // 관전: 쓰러져 있을 때 따라 볼 살아 있는 팀원 sid (없으면 undefined). 스페이스(watchNext)로 다음 팀원. 보던 친구가 쓰러지면 다음 살아 있는 팀원으로
  let watching = null;
  const mates = () => (down() ? st.members.filter((m) => m[2] === mine()[2] && m[0] !== mySid() && m[4] > 0).map((m) => m[0]) : []);
  const watch = () => { const ms = mates(); if (!ms.includes(watching)) watching = ms[0] ?? null; return watching ?? undefined; };
  const watchNext = () => { const ms = mates(); if (ms.length) watching = ms[(ms.indexOf(watch()) + 1) % ms.length]; };
  const watchHint = () => (mates().length > 1 ? ` <small>(${matchMedia('(pointer: coarse)').matches ? '점프 단추' : '스페이스·클릭'}: 다른 친구)</small>` : '');

  function hudText() {
    if (!st) return '활쏘기 대결<br><small>방이 없어요. <em class="pc">Esc </em>메뉴에서 나가요</small>';
    if (st.ph === 'lobby') return '';
    const sec = Math.max(0, Math.ceil((endAt - performance.now()) / 1000));
    if (st.kind === 'tdm') return tdmText(sec);
    const dots = (t) => [...Array(DUEL_WIN).keys()].map((i) => (i < st.score[t] ? '●' : '○')).join('');
    const board = `${TEAM[0].icon} ${dots(0)} <small>${st.round}라운드</small> ${dots(1)} ${TEAM[1].icon}`;
    const myTeam = mine()?.[2];
    // 5:5 면 이름이 너무 길어서: 두 팀은 살아 있는 수만, 우리 팀은 이름과 체력
    const alive = (t) => { const ms = st.members.filter((m) => m[2] === t); return `${TEAM[t].icon} ${ms.filter((m) => m[4] > 0).length}/${ms.length}`; };
    const hp = (m) => `${esc(m[1])} ${m[4] > 0 ? `${ei('❤')}${m[4]}` : ei('💤')}`;
    const ours = st.members.filter((m) => m[2] === myTeam).map(hp).join(' · ');
    const hps = `<small>생존 ${alive(0)} : ${alive(1)}${ours ? `<br>우리 팀 ${ours}` : ''}</small>`;
    if (st.ph === 'ready') return `${board}<br><b class="big">${sec || '시작!'}</b>`;
    const quiver = ammo() >= 0 ? `${ammo()} / ${DUEL_AMMO.n} · <em class="pc">R </em>채우기` : '화살 채우는 중…';
    const mate = memberOf(watch());
    const downText = `쓰러졌어요${mate ? ` · ${esc(mate[1])} 보는 중${watchHint()}` : ''}`;
    if (st.ph === 'fight') return `${board}<br><b>${sec}</b>초 &nbsp; ${(mine()?.[4] ?? 1) > 0 ? quiver : downText}<br>${hps}`;
    const w = st.win;
    const who = w < 0 ? '비겼어요! 다시 해요' : `${TEAM[w].icon} ${TEAM[w].name} 팀 ${w === myTeam ? '(우리 팀!) ' : ''}`;
    if (st.ph === 'round') return `${board}<br>${w < 0 ? who : `${who}라운드 승리!`}`;
    return `${board}<br><small>${sec}초 뒤 대기로 돌아가요</small>`;
  }
  // 경기 끝: 이긴 팀 · 이긴 친구들 이름 · 내가 받은 코인을 크게
  function winText() {
    if (st?.ph !== 'end') return '';
    const w = st.win;
    const won = w === mine()?.[2];
    const names = w < 0 ? '' : st.members.filter((m) => m[2] === w).map((m) => `<span>${esc(m[1])}</span>`).join('');
    return `<div class="cup">${ei(w < 0 ? '🤝' : '🏆')}</div><b class="t${w}">${w < 0 ? '비겼어요!' : `${TEAM[w].name} 팀 승리!`}</b>
      ${names ? `<div class="names">${names}</div>` : ''}<p>${won ? '우리 팀이 이겼어요!' : '수고했어요!'} +${won ? DUEL_PRIZE.win : DUEL_PRIZE.lose}원</p>`;
  }

  // 데스매치 점수판: 두 팀 쓰러뜨린 수 · 남은 시간 · 화살 (쓰러지면 다시 살아나기까지)
  function tdmText(sec) {
    const board = `${TEAM[0].icon} <b>${st.score[0]}</b> : <b>${st.score[1]}</b> ${TEAM[1].icon} <small>점수 대결</small>`;
    if (st.ph === 'ready') return `${board}<br><b class="big">${sec || '시작!'}</b>`;
    const mm = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    if (st.ph === 'fight') {
      const back = Math.max(1, Math.ceil((respawnAt - performance.now()) / 1000));
      const mate = memberOf(watch());
      const quiver = ammo() >= 0 ? `${ammo()} / ${DUEL_AMMO.n} · <em class="pc">R </em>채우기` : '화살 채우는 중…';
      const safe = Math.ceil(((safeUntil.get(mySid()) ?? 0) - performance.now()) / 1000);
      const state = (mine()?.[4] ?? 1) > 0 ? (safe > 0 ? `${safe}초 동안 안 맞아요 · ` : '') + quiver : `${back}초 뒤 다시 일어나요${mate ? ` · ${esc(mate[1])} 보는 중${watchHint()}` : ''}`;
      return `${board}<br><b>${mm}</b> &nbsp; ${state}<br><small>상대를 쓰러뜨리면 1점! 점수가 많은 팀이 우승</small>`;
    }
    return `${board}<br><small>${sec}초 뒤 대기로 돌아가요</small>`;
  }

  return {
    group,
    labels,
    attach(r) {
      sent.here = false;
      r.onMessage('duelMsg', (text) => toast(text));
      r.onMessage('duelHurt', ([dmg, head]) => onHurt(dmg, !!head));
      r.onMessage('duelShot', ([sid, ...v]) => onShot(sid, v));
      r.onMessage('duelRooms', (list) => { rooms = list; renderList(); });
      r.send('duelList'); // 마을 '들어가기' 띠: 들어오자마자 벌어지는 대결을 안다 (그 뒤로는 서버가 바뀔 때마다 모두에게 보낸다)
      r.onMessage('duel', (m) => {
        const was = st?.ph;
        const wasDown = down();
        for (const [sid, , , , hp] of m?.members ?? []) if (hp > (memberOf(sid)?.[4] ?? hp)) onRevive(sid); // 체력이 다시 찼다 (다시 일어남 · 새 라운드)
        st = m;
        if (!m) return;
        SLOT_MAP[m.slot] = m.map ?? 'field'; // 막힘 판정·그림이 이 방 맵을 쓴다
        endAt = performance.now() + m.left;
        respawnAt = performance.now() + (mine()?.[5] ?? 0);
        safeUntil.clear();
        for (const mm of m.members) if (mm[6] > 0) safeUntil.set(mm[0], performance.now() + mm[6]);
        if (m.kind === 'tdm' && m.ph === 'fight' && wasDown && !down()) setYaw(duelYaw(m.slot, mine()?.[2] ?? 0)); // 데스매치: 다시 살아나면 상대 쪽을 본다
        if (m.ph === 'ready' && was !== 'ready') { hold = null; setYaw(duelYaw(m.slot, mine()?.[2] ?? 0)); } // 우리 팀이 상대 쪽을 본다
        if (m.ph === 'end' && was !== 'end') setYaw(duelYaw(m.slot, mine()?.[2] ?? 0)); // 모두 시작 자리로 돌아왔다
        if (m.ph === 'fight' && was !== 'fight') toast('시작! 상대 팀을 맞혀요!');
      });
    },
    // 매 장면 (내가 움직인 뒤): 대기 창 · 점수판 · 3·2·1 동안 제자리
    step(me) {
      const k = duelSlot(me.x, me.z);
      const here = k >= 0;
      const ready = !here || arenas.ensure(k);
      const roof = here && arenas.slots[k].children[0]?.userData.ceiling;
      if (roof) roof.visible = camera.position.y < CAVE.ceil - 0.3; // 3인칭 카메라가 천장 위로 올라가면 천장을 숨긴다 (굴 안이 보이게)
      if (here) arenas.slots[k].children[0]?.userData.trees?.();
      arenas.slots.forEach((g, i) => { g.visible = i === k; }); // 내가 있는 대결장만 그린다 (다른 대결장은 100m 넘게 떨어져 안 보인다)
      if (here && !sent.here) send('duelHi');
      sent.here = here;
      renderRoom(here);
      const text = here ? [hudText(), ready ? '' : '<small>대결장을 준비하는 중…</small>'].filter(Boolean).join('<br>') : '';
      hud.classList.toggle('hidden', !text);
      if (text !== shown) { hud.innerHTML = text; shown = text; }
      const win = here ? winText() : '';
      if (win !== winShown) { winBox.innerHTML = win; winBox.classList.toggle('hidden', !win); winShown = win; }
      if (here && st?.ph === 'ready') { hold ??= { x: me.x, z: me.z }; me.setPose(hold.x, hold.z, me.targetRot); }
    },
    phase: () => (st ? st.ph : null),
    info: () => (st ? { name: st.name, kind: DUEL_KINDS[st.kind] ?? '' } : null), // 메뉴에 보일 방 이름 · 게임 방식
    // 화살이 맞을 수 있는 상대: 싸우는 중 · 쏜 사람(a)과 다른 팀 · 아직 서 있음 (b)
    foe(a, b) {
      const A = memberOf(a);
      const B = memberOf(b);
      return st?.ph === 'fight' && !!A && !!B && A[2] !== B[2] && B[4] > 0 && !((safeUntil.get(b) ?? 0) > performance.now()); // 막 살아나 무적이면 화살이 지나간다
    },
    // 내가 쓰러져 있는지 (싸우는 중 · 라운드 끝 알림 동안)
    down,
    // 체력이 가득인지 (대결장 친구가 아니면 false)
    myHp: () => mine()?.[4] ?? null, // 대결 방에 있을 때 내 대결 체력 (아니면 null)
    fullHp: (sid) => (memberOf(sid)?.[4] ?? 0) >= DUEL_HP,
    ally: (sid) => !!st && memberOf(sid)?.[2] === mine()?.[2], // 같은 팀 (미니맵에 보일 친구)
    // 이름표 바탕: 같은 팀 true (파티처럼 푸른색) · 상대 팀 'foe' (붉은색) · 방 밖 false
    tag: (sid) => (!st || !memberOf(sid) || !mine() ? false : memberOf(sid)[2] === mine()[2] ? true : 'foe'),
    watch,
    watchNext,
    hitMark(head) {
      mark.className = head ? 'head' : '';
      void mark.offsetWidth; // 연달아 맞혀도 애니메이션을 처음부터
      mark.classList.add('on');
    },
  };
}
