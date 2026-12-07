// 놀이터 · 활쏘기 대결 (화면): 대결장 그림 · 방 목록 (놀이터 포탈 창의 '활쏘기 대결') · 대기 창(팀·준비·출발) · 위쪽 점수판
// 규칙·맵은 shared/duel.js, 판 진행은 server/duel.js. 놀이 고르기 창(#play-panel)은 race.js 와 함께 쓴다
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HALF, TERRAIN } from '../../shared/world.js';
import { ARENA, COVERS, DUEL_SLOT_X, DUEL_TEAM_MAX, DUEL_KINDS, DUEL_TDM, duelTeamOk, DUEL_WIN, DUEL_AMMO, DUEL_PRIZE, DUEL_HP, TEAM, duelSlot } from '../../shared/duel.js';
import { paint, vertexColorToon, addOutline, windToon } from './materials.js';
import { stoneGeometry, shadeFacets } from './props.js';

// 게임 방식 설명 (방 목록 · 대기 창)
const KIND_NOTE = {
  round: `라운드 대결: 상대 팀을 모두 쓰러뜨리면 그 판을 이겨요. ${DUEL_WIN}판을 먼저 이기는 팀이 우승!`,
  tdm: `점수 대결: ${DUEL_TDM.time / 60}분 동안 상대를 맞혀 쓰러뜨릴 때마다 1점! 점수가 많은 팀이 우승! 쓰러져도 ${DUEL_TDM.respawn}초 뒤 다시 일어나고, 일어난 뒤 ${DUEL_TDM.safe}초는 안 맞아요`,
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);

const rnd = (i) => { const h = Math.sin(i * 12.9898) * 43758.5453; return h - Math.floor(h); }; // 자리로 정하는 0~1 (모든 화면이 같은 모양)
const blob = (r, x, y, z, c, sy = 1) => paint(new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(x, y, z), c);

// 엄폐물 하나 (가운데 x·z): 큰 바위 (울퉁불퉁 둘) · 덤불 (둥근 잎 뭉치 + 작은 꽃) · 나무 · 그루터기 · 쓰러진 통나무 (나이테 + 이끼)
// 지형: 나무 울타리 (목책) · 모래주머니 (두 줄로 쌓은 자루) · 나무 상자 (테두리 판) · 쌓은 상자 · 장작 더미 · 돌기둥 · 나무통 · 담장 · 건초 수레
function crateParts(w, h, d, x, y, z) {
  const c = 0x6e4a2a;
  return [
    box(w, h, d, x, y + h / 2, z, 0xc08a4e),
    box(w + 0.04, 0.12, d + 0.04, x, y + 0.06, z, c), box(w + 0.04, 0.12, d + 0.04, x, y + h - 0.06, z, c),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => box(0.12, h, 0.12, x + sx * (w / 2 - 0.04), y + h / 2, z + sz * (d / 2 - 0.04), c))),
  ];
}
function coverParts({ kind, w, d, h, x: lx = 0 }, x, z, seed) {
  if (kind === 'tower') { // 높은 망루: 판자 두른 나무 몸통 + 버팀 띠 + 판자 깐 윗면 + 둘레 난간 (앉으면 숨는 판자 벽 + 손잡이 가로대). 계단 쪽(대결장 바깥쪽 x)은 난간을 튼다
    const p = [box(w - 0.1, h - 0.06, d - 0.1, x, (h - 0.06) / 2, z, 0x8a5f3b)];
    const boards = Math.max(4, Math.round(w / 0.4));
    for (let i = 0; i < boards; i++) { // 몸통 세로 판자 (네 면)
      const t = -w / 2 + (i + 0.5) * (w / boards);
      const c = i % 2 ? 0x9a6a40 : 0x8a5c36;
      for (const s of [-1, 1]) { p.push(box(w / boards - 0.03, h - 0.1, 0.05, x + t, (h - 0.1) / 2, z + s * (d / 2 - 0.03), c)); p.push(box(0.05, h - 0.1, w / boards - 0.03, x + s * (w / 2 - 0.03), (h - 0.1) / 2, z + t, c)); }
    }
    for (let y = 0.6; y < h - 0.3; y += 1.1) for (const s of [-1, 1]) { p.push(box(w + 0.04, 0.12, 0.08, x, y, z + s * (d / 2), 0x5e3f24)); p.push(box(0.08, 0.12, d + 0.04, x + s * (w / 2), y, z, 0x5e3f24)); } // 버팀 띠
    const planks = Math.max(3, Math.round(w / 0.45));
    for (let i = 0; i < planks; i++) p.push(box(w / planks - 0.04, 0.07, d, x - w / 2 + (i + 0.5) * (w / planks), h - 0.035, z, i % 2 ? 0xc08a4e : 0xb07a42)); // 윗면 판자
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
    return [box(w, h, d, x, h / 2, z, seed % 2 ? 0x7a5232 : 0x84593a), box(w + 0.06, 0.07, d + 0.04, x, h - 0.035, z, 0xc08a4e)];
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
      p.push(paint(new THREE.CylinderGeometry(r * 0.96, r, hh, 6).translate(px, hh / 2, pz), i % 2 ? 0xa8784a : 0x9a6a3e));
      p.push(paint(new THREE.ConeGeometry(r * 0.96, 0.32, 6).translate(px, hh + 0.16, pz), 0xc89a62));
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
    const p = [];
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
      p.push(shadeFacets(paint(new THREE.BoxGeometry(w * k, bh - 0.05, d * k).toNonIndexed().rotateY((rnd(seed + i + 9) - 0.5) * 0.25).translate(x, bh * (i + 0.5), z), [0xb3ada2, 0xa49e93, 0xbab4a8][i % 3]), seed + i));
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
      paint(new THREE.CylinderGeometry(r * 0.82, r * 0.82, 0.03, 14).translate(x, h + 0.01, z), 0xc89a62),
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
    const p = [box(w - 0.1, h - 0.06, d - 0.1, x, (h - 0.06) / 2, z, 0x8a5f3b)];
    const planks = Math.max(3, Math.round(w / 0.45));
    for (let i = 0; i < planks; i++) p.push(box(w / planks - 0.04, 0.07, d, x - w / 2 + (i + 0.5) * (w / planks), h - 0.035, z, i % 2 ? 0xc08a4e : 0xb07a42)); // 윗면 판자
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
        p.push(paint(at(turn(new THREE.CylinderGeometry(rr, rr, len, 8)), dt, s2, y), rnd(k + 1) < 0.5 ? 0x8a5f3b : 0x7a5232));
        for (const e of [-1, 1]) p.push(paint(at(turn(new THREE.CylinderGeometry(rr * 0.82, rr * 0.82, 0.03, 8)), dt + e * (len / 2 + 0.01), s2, y), 0xe3c08a));
      }
    }
    return p;
  }
  if (kind === 'rock') {
    return [
      shadeFacets(paint(stoneGeometry(1, seed, 0).scale(w * 0.52, h * 0.55, d * 0.62).translate(x, h * 0.45, z), 0x9a9a92), seed),
      shadeFacets(paint(stoneGeometry(1, seed + 1, 0.3).scale(w * 0.3, h * 0.28, d * 0.45).translate(x + w * 0.38, h * 0.12, z + d * 0.25), 0xa7a59b), seed + 1),
    ];
  }
  if (kind === 'cliff') { // 큰 바위 더미: 커다란 바위 하나 + 양 옆에 기댄 바위 둘 + 발치 돌
    const long = w >= d;
    const side = (t) => (long ? [x + t * w, z] : [x, z + t * d]);
    const [ax, az] = side(-0.32);
    const [bx, bz] = side(0.34);
    return [
      shadeFacets(paint(stoneGeometry(1, seed, 0.2).scale(w * 0.4, h * 0.6, d * 0.58).translate(x, h * 0.42, z), 0x95958d), seed),
      shadeFacets(paint(stoneGeometry(1, seed + 1, 0.25).scale(long ? w * 0.26 : w * 0.5, h * 0.42, long ? d * 0.5 : d * 0.26).translate(ax, h * 0.32, az), 0xa3a197), seed + 1),
      shadeFacets(paint(stoneGeometry(1, seed + 2, 0.25).scale(long ? w * 0.24 : w * 0.48, h * 0.36, long ? d * 0.48 : d * 0.24).translate(bx, h * 0.28, bz), 0x8c8c84), seed + 2),
      shadeFacets(paint(stoneGeometry(0.5, seed + 3, 0.3).translate(x + (long ? w * 0.1 : d * 0.5 + 0.2), 0.2, z + (long ? d * 0.5 + 0.2 : w * 0.1)), 0xa7a59b), seed + 3),
    ];
  }
  if (kind === 'bush') { // 덤불: 넓적하게 둥근 수풀 덩어리 하나 + 위에 작은 혹 몇 개 (공을 한 줄로 이으면 애벌레처럼 보여서)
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
  if (kind === 'tree') { // 몸통 + 둥근 잎 뭉치 셋 (잎은 높이 있어 막지 않는다)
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
  COVERS.forEach((c, i) => {
    if (Math.abs(b.x - cx - c.x) > c.w / 2 + 1.5 || Math.abs(b.z - ARENA.z - c.z) > c.d / 2 + 1.5 || b.y > c.h + 2) return;
    const key = k * 100 + i;
    if (!coverMeshes.has(key)) {
      const geo = mergeGeometries(coverParts(c, cx + c.x, ARENA.z + c.z, k * 31 + i).map((g) => (g.index ? g.toNonIndexed() : g)));
      geo.computeBoundingSphere();
      coverMeshes.set(key, new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
    }
    const hit = rayTool.intersectObject(coverMeshes.get(key), false)[0];
    if (hit && (!best || hit.distance < best.distance)) best = hit;
  });
  return best?.point ?? null;
}

// 대결장 6곳을 한 덩어리로: 풀밭 바닥 (깨끗한 한 빛깔. 얼룩·풀포기·꽃 점은 지저분해 보여 뺐다) · 팀 쪽 끝 색 풀밭 · 둘레 나무 울타리 · 엄폐물
// 대결장 그림: 밑 풀밭 한 장 + 대결장마다 한 덩어리 (slots[k]). 내가 있는 대결장만 그리려고 나눈다 (넷을 합치면 늘 넷 다 그렸다)
function buildArenas() {
  const { hx, hz, z } = ARENA;
  const merged = (parts) => addOutline(new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), vertexColorToon), 0.02);
  // 대결장들 밑 넓은 풀밭: 없으면 울타리 너머가 하늘이라 바닥이 뚫린 것처럼 보였다 (양쪽 대결장 세 곳씩 한 장)
  // 북쪽 끝은 언덕 높이 지도(TERRAIN, z > -136) 밖에서 멈춘다: 모서리 꼭짓점 하나가 그 안에 들어가면 셰이더가 그 점만 언덕만큼 올려
  // 큰 삼각형이 통째로 기울어 대결장 바닥 위로 군데군데 솟았다 (친구 발이 바닥에 묻혀 보이던 것)
  const gz0 = z - hz - 60, gz1 = TERRAIN.z0 - 1;
  const ground = new THREE.Mesh(mergeGeometries([-1, 1].map((sx) => box(260, 0.1, gz1 - gz0, sx * 180, -0.08, (gz0 + gz1) / 2, 0x8cc46c).toNonIndexed())), vertexColorToon);
  const slots = DUEL_SLOT_X.map((cx, k) => {
    const parts = [];
    // 바닥 윗면은 0 (발바닥 높이): 2~3cm 위에 깔면 모두 발이 바닥에 묻혀 보였다
    parts.push(box(hx * 2 + 1.2, 0.6, hz * 2 + 1.2, cx, -0.32, z, 0x8a6a48)); // 흙 가장자리
    parts.push(box(hx * 2 + 1, 0.02, hz * 2 + 1, cx, -0.01, z, 0x9dd17c));
    TEAM.forEach((t, i) => parts.push(box(hx * 2, 0.02, 3, cx, 0, z + (i ? 1 : -1) * (hz - 1.5), i ? 0xa9d6c4 : 0xd8d78a))); // 팀 쪽 끝: 빨강은 노란 풀, 파랑은 푸른 풀 (바닥보다 1cm 위)
    // 둘레: 나무 울타리 (기둥 + 가로대 두 줄)
    const fence = (x0, z0, len, alongX) => {
      const rail = (y) => (alongX ? box(len, 0.1, 0.07, x0, y, z0, 0xb58352) : box(0.07, 0.1, len, x0, y, z0, 0xb58352));
      parts.push(rail(0.42), rail(0.78));
      const n = Math.round(len / 2);
      for (let i = 0; i <= n; i++) {
        const t = -len / 2 + (i * len) / n;
        parts.push(box(0.16, 1, 0.16, alongX ? x0 + t : x0, 0.5, alongX ? z0 : z0 + t, 0x8a5f3b));
        parts.push(paint(new THREE.ConeGeometry(0.115, 0.12, 4).rotateY(Math.PI / 4).translate(alongX ? x0 + t : x0, 1.06, alongX ? z0 : z0 + t), 0x8a5f3b)); // 뾰족한 기둥 머리
      }
    };
    for (const s of [-1, 1]) { fence(cx, z + s * (hz + 0.35), hx * 2 + 0.7, true); fence(cx + s * (hx + 0.35), z, hz * 2 + 0.7, false); }
    // 울타리 밖: 나무 몇 그루 (들어갈 수는 없고 보기만)
    for (let i = 0; i < 40; i++) {
      const s = k * 500 + i;
      const side = i % 4;
      const out = 4 + rnd(s) * 9;
      const along = (rnd(s + 1) - 0.5) * 2;
      const tx = side < 2 ? cx + along * (hx + 8) : cx + (side === 2 ? -1 : 1) * (hx + out);
      const tz = side < 2 ? z + (side ? 1 : -1) * (hz + out) : z + along * (hz + 8);
      parts.push(...coverParts({ kind: 'tree', w: 0.7 + rnd(s + 2) * 0.3 }, tx, tz, s));
    }
    COVERS.forEach((c, i) => parts.push(...coverParts(c, cx + c.x, z + c.z, k * 31 + i)));
    const slot = new THREE.Group();
    slot.add(merged(parts), buildGrass(cx, k));
    return slot;
  });
  return { ground, slots };
}

// 대결장 바닥 풀포기: 잎 다섯 가닥짜리 포기를 한 InstancedMesh 로 (바람에 흔들림, 외곽선 없음). 엄폐물 자리는 비운다
function buildGrass(cx, k) {
  const { hx, hz, z } = ARENA;
  const blades = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const bh = 0.3 + (i % 3) * 0.1;
    blades.push(new THREE.ConeGeometry(0.06, bh, 3, 1, true).translate(0, bh / 2, 0).rotateZ(0.3).rotateY(a).translate(Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05));
  }
  // 뿌리는 어둡고 끝은 밝게: 땅색과 섞여 흐린 얼룩(곰팡이)처럼 보이지 않고 풀잎으로 읽힌다
  const geo = mergeGeometries(blades);
  const pos = geo.attributes.position;
  const shade = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) shade.fill(THREE.MathUtils.lerp(0.55, 1.15, Math.min(1, pos.getY(i) / 0.45)), i * 3, i * 3 + 3);
  geo.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  const spots = [];
  {
    // 1600포기 (한 번에 그리는 InstancedMesh 하나 · 약 2.4만 삼각형, 내가 있는 대결장만 그린다). 반은 고르게, 반은 덤불처럼 몇 포기씩 모여 난다
    for (let i = 0, n = 0; n < 1600 && i < 8000; i++) {
      const s = 9000 + k * 9000 + i;
      const g = 50000 + k * 9000 + Math.floor(i / 6); // 모여 나는 무리 (6번씩 같은 가운데)
      const clump = rnd(s + 7) < 0.5;
      const x = clump ? (rnd(g) * 2 - 1) * (hx - 1.5) + (rnd(s) - 0.5) * 2.4 : (rnd(s) * 2 - 1) * (hx - 0.6);
      const zz = clump ? (rnd(g + 0.5) * 2 - 1) * (hz - 1.5) + (rnd(s + 0.5) - 0.5) * 2.4 : (rnd(s + 0.5) * 2 - 1) * (hz - 0.6);
      if (Math.abs(x) > hx - 0.6 || Math.abs(zz) > hz - 0.6) continue;
      if (COVERS.some((c) => Math.abs(x - c.x) < c.w / 2 + 0.4 && Math.abs(zz - c.z) < c.d / 2 + 0.4)) continue;
      spots.push([cx + x, z + zz, s]);
      n++;
    }
  }
  const mesh = new THREE.InstancedMesh(geo, windToon(0xffffff, { vertexColors: true }), spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  spots.forEach(([x, zz, s], i) => {
    const sc = 0.8 + rnd(s + 1) * 0.7;
    mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0, zz), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd(s + 2) * 6.28), new THREE.Vector3(sc, sc * (0.9 + rnd(s + 3) * 0.5), sc)));
    mesh.setColorAt(i, col.setHSL(0.27 + rnd(s + 4) * 0.04, 0.62, 0.34 + rnd(s + 5) * 0.06));
  });
  return mesh;
}

// setYaw(yaw): 카메라 방향 (라운드 시작에 내 팀이 상대 쪽을 보게) · onHurt(피해, 머리): 내가 맞음 · ammo(): 내 화살통에 남은 화살 (-1: 채우는 중)
// onShot(sid, [출발 x·y·z, 방향 x·y·z]): 친구가 1인칭으로 쏜 화살 길
export function createDuel({ scene, toast, getRoom, setYaw, onHurt, ammo, onShot, onRevive }) {
  const group = new THREE.Group();
  group.visible = false;
  const arenas = buildArenas();
  group.add(arenas.ground, ...arenas.slots);
  const labels = [];
  scene.add(group);

  const panel = document.getElementById('play-panel');
  const roomBox = document.getElementById('duel-room');
  const hud = document.getElementById('duel-hud');
  // 마을 어디서나: 점수 대결이 벌어지고 있으면 화면 아래(단축칸 위)에 '들어가기' 띠 (아이들이 놀이 포탈까지 가서 방 목록을 찾지 않아도 되게)
  const live = document.createElement('div');
  live.id = 'duel-live';
  live.className = 'hidden';
  document.body.append(live);
  let liveShown = '';
  live.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-team]');
    if (b) send('duelJoin', { id: Number(b.dataset.id), team: Number(b.dataset.team) });
  });
  const mark = document.createElement('div'); // 맞히면 화면 가운데 ✕ (머리면 노랑)
  mark.id = 'duel-hit';
  document.body.append(mark);
  let st = null; // 내 방 (server/duel.js 'duel')
  let rooms = [];
  let endAt = 0;
  let respawnAt = 0; // 데스매치: 내가 다시 살아나는 때 (performance.now)
  const safeUntil = new Map(); // 데스매치: 막 살아나 안 맞는 친구 → 끝나는 때 (performance.now)
  let hold = null; // 3·2·1 동안 서 있는 자리
  let shown = '';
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
        <span>${esc(r.name)} <small>${DUEL_KINDS[r.kind] ?? ''} · ${r.n}/${r.max}명${r.ph !== 'lobby' ? ' · 🏹 대결 중' : ''}</small></span>
        ${r.n >= r.max ? '<small>꽉 찼어요</small>' : r.kind === 'tdm' && r.t
    ? TEAM.map((t, i) => `<button type="button" class="join team t${i}" data-act="djoin" data-id="${r.id}" data-team="${i}" ${duelTeamOk(i, r.t) ? '' : 'disabled title="이 팀은 꽉 찼어요"'}>${t.icon} ${r.t[i]}</button>`).join('')
    : `<button type="button" class="join" data-act="djoin" data-id="${r.id}">들어가기</button>`}
      </div>`;
    panel.innerHTML = `<h3>🏹 활쏘기 대결</h3>
      <p class="party-note">친구 방에 들어가거나, 새 방을 만들어요.<br>최대 ${DUEL_TEAM_MAX}:${DUEL_TEAM_MAX} · 모이는 대로 시작! 대결 중에도 들어갈 수 있어요.<br>방장이 게임 방식을 골라요: ${KIND_NOTE.round} · ${KIND_NOTE.tdm}</p>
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
        const row = (m) => `<div class="party-row${m[0] === me ? ' me' : ''}"><span>${m[0] === st.host ? '👑 ' : ''}${esc(m[1])}</span>
            <small>${m[0] === st.host ? '방장' : m[3] ? '✅' : '⏳'}</small></div>`;
        return `<div class="duel-team t${t}"><h4>${TEAM[t].icon} ${TEAM[t].name} <small>${ms.length}/${st.max}</small></h4>
          ${ms.map(row).join('') || '<div class="empty">비어 있어요</div>'}</div>`;
      };
      const other = 1 - (mine()?.[2] ?? 0);
      const cnt = (t) => st.members.filter((m) => m[2] === t).length;
      const canSwap = cnt(other) < st.max && (st.kind !== 'tdm' || cnt(other) < cnt(1 - other)); // 점수 대결: 옮겨서 2명 넘게 벌어지면 안 된다
      const kinds = Object.entries(DUEL_KINDS).map(([k, name]) => `<button type="button" data-act="kind" data-kind="${k}" class="${st.kind === k ? 'on' : ''}" ${host ? '' : 'disabled'}>${name}</button>`).join('');
      html = `<h3>🏹 ${esc(st.name)}</h3>
        <div class="duel-kind">${kinds}</div>
        <p class="party-note">${KIND_NOTE[st.kind]}${host ? '' : ' <b>(방장이 골라요)</b>'}</p>
        <div class="duel-teams">${team(0)}${team(1)}</div>
        ${canSwap ? `<div class="party-btns"><button type="button" data-act="team">${TEAM[other].icon} ${TEAM[other].name} 팀으로 옮기기</button></div>` : ''}
        ${host
          ? `<button type="button" class="party-main" data-act="go" ${!full || waiting ? 'disabled' : ''}>🏹 시작!</button>
             <p class="party-note">${!full ? '두 팀에 한 명씩은 있어야 시작할 수 있어요' : waiting ? `친구 ${waiting}명이 아직 준비하고 있어요` : '모두 준비됐어요! 시작을 눌러요'}</p>`
          : `<button type="button" class="party-main${meReady ? ' off' : ''}" data-act="ready">${meReady ? '준비 취소' : '✅ 준비 완료'}</button>
             <p class="party-note">모두 준비하면 방장 👑 이 시작을 눌러요</p>`}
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
  });

  const down = () => (st?.ph === 'fight' || st?.ph === 'round') && (mine()?.[4] ?? 1) <= 0;
  // 쓰러져 있을 때 따라 볼 살아 있는 팀원 sid (없으면 undefined)
  const watch = () => (down() ? st.members.find((m) => m[2] === mine()[2] && m[0] !== mySid() && m[4] > 0)?.[0] : undefined);

  function hudText() {
    if (!st) return '🏹 활쏘기 대결<br><small>방이 없어요. Esc 메뉴에서 나가요</small>';
    if (st.ph === 'lobby') return '';
    const sec = Math.max(0, Math.ceil((endAt - performance.now()) / 1000));
    if (st.kind === 'tdm') return tdmText(sec);
    const dots = (t) => [...Array(DUEL_WIN).keys()].map((i) => (i < st.score[t] ? '●' : '○')).join('');
    const board = `${TEAM[0].icon} ${dots(0)} <small>${st.round}라운드</small> ${dots(1)} ${TEAM[1].icon}`;
    const myTeam = mine()?.[2];
    // 5:5 면 이름이 너무 길어서: 두 팀은 살아 있는 수만, 우리 팀은 이름과 체력
    const alive = (t) => { const ms = st.members.filter((m) => m[2] === t); return `${TEAM[t].icon} ${ms.filter((m) => m[4] > 0).length}/${ms.length}`; };
    const hp = (m) => `${esc(m[1])} ${m[4] > 0 ? `❤️${m[4]}` : '💤'}`;
    const ours = st.members.filter((m) => m[2] === myTeam).map(hp).join(' · ');
    const hps = `<small>생존 ${alive(0)} : ${alive(1)}${ours ? `<br>우리 팀 ${ours}` : ''}</small>`;
    if (st.ph === 'ready') return `${board}<br><b class="big">${sec || '시작!'}</b>`;
    const quiver = ammo() >= 0 ? `🏹 ${ammo()} / ${DUEL_AMMO.n} · R 채우기` : '🏹 화살 채우는 중…';
    const mate = memberOf(watch());
    const downText = `💤 쓰러졌어요${mate ? ` · ${esc(mate[1])} 보는 중` : ''}`;
    if (st.ph === 'fight') return `${board}<br>⏱ <b>${sec}</b>초 &nbsp; ${(mine()?.[4] ?? 1) > 0 ? quiver : downText}<br>${hps}`;
    const w = st.win;
    const who = w < 0 ? '비겼어요! 다시 해요' : `${TEAM[w].icon} ${TEAM[w].name} 팀 ${w === myTeam ? '(우리 팀!) ' : ''}`;
    if (st.ph === 'round') return `${board}<br>${w < 0 ? who : `${who}라운드 승리!`}`;
    return `${board}<br>🏆 ${who}승리!<br><small>${w === myTeam ? '이겼어요' : '수고했어요'} 🪙 +${w === myTeam ? DUEL_PRIZE.win : DUEL_PRIZE.lose}코인 · 곧 대기로 돌아가요</small>`;
  }

  // 데스매치 점수판: 두 팀 쓰러뜨린 수 · 남은 시간 · 화살 (쓰러지면 다시 살아나기까지)
  function tdmText(sec) {
    const myTeam = mine()?.[2];
    const board = `${TEAM[0].icon} <b>${st.score[0]}</b> : <b>${st.score[1]}</b> ${TEAM[1].icon} <small>점수 대결</small>`;
    if (st.ph === 'ready') return `${board}<br><b class="big">${sec || '시작!'}</b>`;
    const mm = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    if (st.ph === 'fight') {
      const back = Math.max(1, Math.ceil((respawnAt - performance.now()) / 1000));
      const mate = memberOf(watch());
      const quiver = ammo() >= 0 ? `🏹 ${ammo()} / ${DUEL_AMMO.n} · R 채우기` : '🏹 화살 채우는 중…';
      const safe = Math.ceil(((safeUntil.get(mySid()) ?? 0) - performance.now()) / 1000);
      const state = (mine()?.[4] ?? 1) > 0 ? (safe > 0 ? `🛡 ${safe}초 동안 안 맞아요 · ` : '') + quiver : `💤 ${back}초 뒤 다시 일어나요${mate ? ` · ${esc(mate[1])} 보는 중` : ''}`;
      return `${board}<br>⏱ <b>${mm}</b> &nbsp; ${state}<br><small>상대를 쓰러뜨리면 1점! 점수가 많은 팀이 우승</small>`;
    }
    const w = st.win;
    const who = w < 0 ? '비겼어요!' : `🏆 ${TEAM[w].icon} ${TEAM[w].name} 팀 ${w === myTeam ? '(우리 팀!) ' : ''}우승!`;
    return `${board}<br>${who}<br><small>${w === myTeam ? '이겼어요' : '수고했어요'} 🪙 +${w === myTeam ? DUEL_PRIZE.win : DUEL_PRIZE.lose}코인 · 곧 대기로 돌아가요</small>`;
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
        endAt = performance.now() + m.left;
        respawnAt = performance.now() + (mine()?.[5] ?? 0);
        safeUntil.clear();
        for (const mm of m.members) if (mm[6] > 0) safeUntil.set(mm[0], performance.now() + mm[6]);
        if (m.kind === 'tdm' && m.ph === 'fight' && wasDown && !down()) setYaw(mine()?.[2] ? 0 : Math.PI); // 데스매치: 다시 살아나면 상대 쪽을 본다
        if (m.ph === 'ready' && was !== 'ready') { hold = null; setYaw(mine()?.[2] ? 0 : Math.PI); } // 빨강(-z 끝)은 +z 쪽을 본다
        if (m.ph === 'fight' && was !== 'fight') toast('🏹 시작! 상대 팀을 맞혀요!');
      });
    },
    // 매 장면 (내가 움직인 뒤): 대기 창 · 점수판 · 3·2·1 동안 제자리
    step(me) {
      const k = duelSlot(me.x, me.z);
      const here = k >= 0;
      const lr = !here && !st && Math.max(Math.abs(me.x), Math.abs(me.z)) < HALF + 12 // 마을 섬 안 (집 방·경주장·들판 빼고)
        ? rooms.find((r) => r.kind === 'tdm' && (r.ph === 'ready' || r.ph === 'fight') && r.n < r.max && r.t) : null;
      const lt = lr ? `🏹 <b>점수 대결</b> 하는 중! 팀을 골라 들어가요 ${TEAM.map((t, i) => `<button type="button" class="t${i}" data-id="${lr.id}" data-team="${i}" ${duelTeamOk(i, lr.t) ? '' : 'disabled'}>${t.icon} ${t.name} ${lr.t[i]}명</button>`).join('')}` : '';
      live.classList.toggle('hidden', !lt);
      if (lt !== liveShown) { live.innerHTML = lt; liveShown = lt; }
      arenas.slots.forEach((g, i) => { g.visible = i === k; }); // 내가 있는 대결장만 그린다 (다른 대결장은 100m 넘게 떨어져 안 보인다)
      if (here && !sent.here) send('duelHi');
      sent.here = here;
      renderRoom(here);
      const text = here ? hudText() : '';
      hud.classList.toggle('hidden', !text);
      if (text !== shown) { hud.innerHTML = text; shown = text; }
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
    fullHp: (sid) => (memberOf(sid)?.[4] ?? 0) >= DUEL_HP,
    ally: (sid) => !!st && memberOf(sid)?.[2] === mine()?.[2], // 같은 팀 (미니맵에 보일 친구)
    // 이름표 바탕: 같은 팀 true (파티처럼 푸른색) · 상대 팀 'foe' (붉은색) · 방 밖 false
    tag: (sid) => (!st || !memberOf(sid) || !mine() ? false : memberOf(sid)[2] === mine()[2] ? true : 'foe'),
    watch,
    hitMark(head) {
      mark.className = head ? 'head' : '';
      void mark.offsetWidth; // 연달아 맞혀도 애니메이션을 처음부터
      mark.classList.add('on');
    },
  };
}
