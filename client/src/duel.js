// 놀이터 · 활쏘기 대결 (화면): 대결장 그림 · 방 목록 (놀이터 포탈 창의 '활쏘기 대결') · 대기 창(팀·준비·출발) · 위쪽 점수판
// 규칙·맵은 shared/duel.js, 판 진행은 server/duel.js. 놀이 고르기 창(#play-panel)은 race.js 와 함께 쓴다
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PORTAL } from '../../shared/world.js';
import { ARENA, COVERS, DUEL_SLOT_X, DUEL_TEAM_MAX, DUEL_WIN, DUEL_AMMO, DUEL_PRIZE, TEAM, duelSlot, duelExit } from '../../shared/duel.js';
import { paint, vertexColorToon, addOutline } from './materials.js';
import { buildPortal } from './portal.js';
import { stoneGeometry, shadeFacets } from './props.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);

const rnd = (i) => { const h = Math.sin(i * 12.9898) * 43758.5453; return h - Math.floor(h); }; // 자리로 정하는 0~1 (모든 화면이 같은 모양)
const blob = (r, x, y, z, c, sy = 1) => paint(new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(x, y, z), c);

// 엄폐물 하나 (가운데 x·z): 큰 바위 (울퉁불퉁 둘) · 덤불 (둥근 잎 뭉치 + 작은 꽃) · 나무 · 그루터기 · 쓰러진 통나무 (나이테 + 이끼)
// 지형: 벽 (회벽 + 아래 돌띠 + 붉은 기와 갓) · 모래주머니 (두 줄로 쌓은 자루) · 나무 상자 (테두리 판) · 쌓은 상자 · 컨테이너 (색 + 세로 골)
const BOX_COLORS = [0xc8553d, 0x3d7ec8, 0x4f9a5a, 0xe0a33a];
function crateParts(w, h, d, x, y, z) {
  const c = 0x6e4a2a;
  return [
    box(w, h, d, x, y + h / 2, z, 0xc08a4e),
    box(w + 0.04, 0.12, d + 0.04, x, y + 0.06, z, c), box(w + 0.04, 0.12, d + 0.04, x, y + h - 0.06, z, c),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => box(0.12, h, 0.12, x + sx * (w / 2 - 0.04), y + h / 2, z + sz * (d / 2 - 0.04), c))),
  ];
}
function coverParts({ kind, w, d, h }, x, z, seed) {
  if (kind === 'wall') {
    return [
      box(w, h, d, x, h / 2, z, 0xe6d8b8),
      box(w + 0.06, 0.45, d + 0.06, x, 0.22, z, 0x9a948a),
      box(w + 0.16, 0.2, d + 0.16, x, h + 0.1, z, 0xb0583f),
    ];
  }
  if (kind === 'low') { // 모래주머니: 긴 쪽으로 자루를 두 줄 엇갈려 쌓는다
    const long = w >= d;
    const L = long ? w : d;
    const n = Math.max(2, Math.round(L / 0.7));
    const p = [];
    for (let row = 0; row < 2; row++) {
      const m = n - row;
      for (let i = 0; i < m; i++) {
        const t = ((i + 0.5 + row * 0.5) / n - 0.5) * L;
        const step = (L / n) * 0.56;
        const across = (long ? d : w) * 0.55;
        const [sx, sz] = long ? [step, across] : [across, step];
        p.push(paint(new THREE.IcosahedronGeometry(1, 1).scale(sx, h * 0.3, sz).translate(long ? x + t : x, h * (0.25 + row * 0.5), long ? z : z + t), rnd(seed + i + row * 9) < 0.5 ? 0xcdb98a : 0xbfa97a));
      }
    }
    return p;
  }
  if (kind === 'crate') return crateParts(w, h, d, x, 0, z);
  if (kind === 'crates') { // 아래 큰 상자 + 위에 조금 비켜 얹은 상자
    const o = (rnd(seed) - 0.5) * 0.3;
    return [...crateParts(w, h / 2, d, x, 0, z), ...crateParts(w * 0.82, h / 2, d * 0.82, x + o, h / 2, z - o)];
  }
  if (kind === 'box') { // 컨테이너: 긴 쪽 옆면에 세로 골, 양 끝에 문틀
    const long = w >= d;
    const L = long ? w : d;
    const col = BOX_COLORS[Math.floor(rnd(seed) * BOX_COLORS.length)];
    const dark = new THREE.Color(col).multiplyScalar(0.72).getHex();
    const p = [box(w, h, d, x, h / 2, z, col), box(w + 0.06, 0.12, d + 0.06, x, h - 0.06, z, dark)];
    const n = Math.round(L / 0.55);
    for (let i = 1; i < n; i++) {
      const t = (i / n - 0.5) * L;
      p.push(long ? box(0.1, h - 0.3, d + 0.08, x + t, h / 2, z, dark) : box(w + 0.08, h - 0.3, 0.1, x, h / 2, z + t, dark));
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
function buildArenas() {
  const { hx, hz, z } = ARENA;
  const parts = [];
  // 대결장들 밑 넓은 풀밭: 없으면 울타리 너머가 하늘이라 바닥이 뚫린 것처럼 보였다 (양쪽 대결장 세 곳씩 한 장)
  for (const sx of [-1, 1]) parts.push(box(260, 0.1, hz * 2 + 120, sx * 180, -0.08, z, 0x8cc46c));
  DUEL_SLOT_X.forEach((cx, k) => {
    parts.push(box(hx * 2 + 1.2, 0.6, hz * 2 + 1.2, cx, -0.3, z, 0x8a6a48)); // 흙 가장자리
    parts.push(box(hx * 2 + 1, 0.02, hz * 2 + 1, cx, 0.01, z, 0x9dd17c));
    TEAM.forEach((t, i) => parts.push(box(hx * 2, 0.02, 3, cx, 0.02, z + (i ? 1 : -1) * (hz - 1.5), i ? 0xa9d6c4 : 0xd8d78a))); // 팀 쪽 끝: 빨강은 노란 풀, 파랑은 푸른 풀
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
  });
  return addOutline(new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), vertexColorToon), 0.02);
}

// setYaw(yaw): 카메라 방향 (라운드 시작에 내 팀이 상대 쪽을 보게) · onHurt(피해, 머리): 내가 맞음 · ammo(): 내 화살통에 남은 화살 (-1: 채우는 중)
// onShot(sid, [출발 x·y·z, 방향 x·y·z]): 친구가 1인칭으로 쏜 화살 길
export function createDuel({ scene, toast, getRoom, setYaw, onHurt, ammo, onShot }) {
  const group = new THREE.Group();
  group.visible = false;
  group.add(buildArenas());
  const labels = [];
  const exits = DUEL_SLOT_X.map((_, k) => {
    const portal = buildPortal(duelExit(k));
    group.add(portal.group, portal.label);
    labels.push(portal.label);
    return portal;
  });
  scene.add(group);

  const panel = document.getElementById('play-panel');
  const roomBox = document.getElementById('duel-room');
  const hud = document.getElementById('duel-hud');
  const mark = document.createElement('div'); // 맞히면 화면 가운데 ✕ (머리면 노랑)
  mark.id = 'duel-hit';
  document.body.append(mark);
  let st = null; // 내 방 (server/duel.js 'duel')
  let rooms = [];
  let endAt = 0;
  let hold = null; // 3·2·1 동안 서 있는 자리
  let shown = '';
  let roomShown = '';
  const sent = { here: false, exit: false };
  const send = (type, msg) => getRoom()?.send(type, msg);
  const mySid = () => getRoom()?.sessionId;
  const memberOf = (sid) => st?.members.find((m) => m[0] === sid);
  const mine = () => memberOf(mySid());
  const listOpen = () => panel.dataset.view === 'duel' && !panel.classList.contains('hidden');

  function renderList() {
    if (!listOpen()) return;
    const row = (r) => `<div class="party-row">
        <span>${esc(r.name)} <small>${r.n}/${r.max}명${r.ph !== 'lobby' ? ' · 🏹 대결 중' : ''}</small></span>
        ${r.n >= r.max ? '<small>꽉 찼어요</small>' : `<button type="button" class="join" data-act="djoin" data-id="${r.id}">들어가기</button>`}
      </div>`;
    panel.innerHTML = `<h3>🏹 활쏘기 대결</h3>
      <p class="party-note">친구 방에 들어가거나, 새 방을 만들어요.<br>최대 ${DUEL_TEAM_MAX}:${DUEL_TEAM_MAX} · 모이는 대로 시작! 대결 중에도 들어가 다음 라운드부터 싸워요.<br>${DUEL_WIN}라운드를 먼저 이기는 팀이 승리!</p>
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
      if (act === 'dmake') send('duelMake'); else send('duelJoin', Number(b.dataset.id));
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
        return `<p class="party-note">${TEAM[t].icon} ${TEAM[t].name} 팀 <small>${ms.length}/${st.max}</small></p>
        ${ms.map((m) => `<div class="party-row"><span>${m[0] === st.host ? '👑 ' : ''}${esc(m[1])}${m[0] === me ? ' <small>(나)</small>' : ''}</span>
            <small>${m[0] === st.host ? '방장' : m[3] ? '✅ 준비' : '⏳'}</small></div>`).join('') || '<div class="party-row"><small>아직 아무도 없어요</small></div>'}`;
      };
      const other = 1 - (mine()?.[2] ?? 0);
      const canSwap = st.members.filter((m) => m[2] === other).length < st.max;
      html = `<h3>🏹 ${esc(st.name)} <small>(최대 ${st.max}:${st.max})</small></h3>
        <div class="party-list">${team(0)}${team(1)}</div>
        ${canSwap ? `<button type="button" data-act="team">${TEAM[other].icon} ${TEAM[other].name} 팀으로</button>` : ''}
        ${host
          ? `<button type="button" class="party-main" data-act="go" ${!full || waiting ? 'disabled' : ''}>🏹 시작!</button>
             <p class="party-note">${!full ? '두 팀에 한 명씩은 있어야 시작할 수 있어요' : waiting ? `친구 ${waiting}명이 아직 준비 중이에요` : '모두 준비됐어요! 시작을 눌러요'}</p>`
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
  });

  const down = () => (st?.ph === 'fight' || st?.ph === 'round') && (mine()?.[4] ?? 1) <= 0;
  // 쓰러져 있을 때 따라 볼 살아 있는 팀원 sid (없으면 undefined)
  const watch = () => (down() ? st.members.find((m) => m[2] === mine()[2] && m[0] !== mySid() && m[4] > 0)?.[0] : undefined);

  function hudText() {
    if (!st) return '🏹 활쏘기 대결<br><small>방이 없어요. 포탈로 마을에 돌아가요</small>';
    if (st.ph === 'lobby') return '';
    const sec = Math.max(0, Math.ceil((endAt - performance.now()) / 1000));
    const dots = (t) => [...Array(DUEL_WIN).keys()].map((i) => (i < st.score[t] ? '●' : '○')).join('');
    const board = `${TEAM[0].icon} ${dots(0)} <small>${st.round}라운드</small> ${dots(1)} ${TEAM[1].icon}`;
    const myTeam = mine()?.[2];
    const hp = (m) => `${esc(m[1])} ${m[4] > 0 ? `❤️${m[4]}` : '💤'}`;
    const team = (t) => st.members.filter((m) => m[2] === t).map(hp).join(' · ');
    const hps = `<small>${TEAM[0].icon} ${team(0)} &nbsp; ${TEAM[1].icon} ${team(1)}</small>`;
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

  return {
    group,
    labels,
    attach(r) {
      sent.here = false;
      r.onMessage('duelMsg', (text) => toast(text));
      r.onMessage('duelHurt', ([dmg, head]) => onHurt(dmg, !!head));
      r.onMessage('duelShot', ([sid, ...v]) => onShot(sid, v));
      r.onMessage('duelRooms', (list) => { rooms = list; renderList(); });
      r.onMessage('duel', (m) => {
        const was = st?.ph;
        st = m;
        if (!m) return;
        endAt = performance.now() + m.left;
        if (m.ph === 'ready' && was !== 'ready') { hold = null; setYaw(mine()?.[2] ? 0 : Math.PI); } // 빨강(-z 끝)은 +z 쪽을 본다
        if (m.ph === 'fight' && was !== 'fight') toast('🏹 시작! 상대 팀을 맞혀요!');
      });
    },
    update(t) {
      if (group.visible) for (const p of exits) p.update(t);
    },
    // 매 장면 (내가 움직인 뒤): 대기 창 · 점수판 · 3·2·1 동안 제자리 · 나가는 포탈
    step(me) {
      const here = duelSlot(me.x, me.z) >= 0;
      if (here && !sent.here) send('duelHi');
      sent.here = here;
      renderRoom(here);
      const text = here ? hudText() : '';
      hud.classList.toggle('hidden', !text);
      if (text !== shown) { hud.innerHTML = text; shown = text; }
      if (!here) { sent.exit = false; return; }
      if (st?.ph === 'ready') { hold ??= { x: me.x, z: me.z }; me.setPose(hold.x, hold.z, me.targetRot); }
      const e = duelExit(duelSlot(me.x, me.z));
      const atExit = Math.hypot(me.x - e.x, me.z - e.z) < PORTAL.reach;
      if (atExit && !sent.exit) send('duelLeave');
      sent.exit = atExit;
    },
    phase: () => (st ? st.ph : null),
    // 화살이 맞을 수 있는 상대: 싸우는 중 · 쏜 사람(a)과 다른 팀 · 아직 서 있음 (b)
    foe(a, b) {
      const A = memberOf(a);
      const B = memberOf(b);
      return st?.ph === 'fight' && !!A && !!B && A[2] !== B[2] && B[4] > 0;
    },
    // 내가 쓰러져 있는지 (싸우는 중 · 라운드 끝 알림 동안)
    down,
    watch,
    hitMark(head) {
      mark.className = head ? 'head' : '';
      void mark.offsetWidth; // 연달아 맞혀도 애니메이션을 처음부터
      mark.classList.add('on');
    },
  };
}
