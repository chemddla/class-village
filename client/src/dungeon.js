// 들판 던전 · 애기곰의 숲길 (화면): 던전 칸의 땅·둘레 숲·가시덤불 문·구역 꾸밈·나가는 포탈, 들판의 들어가는 포탈, 화면 위 구역 안내 (규칙·맵은 shared/dungeon.js)
// 칸마다 모양이 같아서 들어가 본 칸만 그때 만들고, 지금 있는 칸만 보인다. 들판 포탈에 들어서면 난이도 고르기 창. 몬스터는 main.js 가 만든다 (createPlazaMonsters 공격형)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FIELD_DG_GATE } from '../../shared/world.js';
import { DG, DG_SLOTS, DG_ZONES, DG_LINKS, DG_GATES, DG_PATH, DG_LONG, DG_MOBS, DG_DIFFS, DG_BOSS, dgMobLv, dgExitPortal, dgClearPortal, dungeonBlocked, DG_OPEN, inDen } from '../../shared/dungeon.js';
import { toon, swayToon, paint, vertexColorToon, addOutline, tiled, instancedCells } from './materials.js';
import { roundCanopy, pineCanopy, ovalCanopy, trunkGeometry, seasonLeaves } from './village.js';
import { buildDecor } from './dungeon-decor.js';
import { buildPortal } from './portal.js';

const GRASS_A = new THREE.Color(0xa9d27a); // 숲속 빈터 (들판보다 조금 그늘진 연두)
const GRASS_B = new THREE.Color(0x92c06a);
const FOREST = new THREE.Color(0x587f48); // 숲 바닥
const DIRT = new THREE.Color(0xcdb07c); // 길목 흙길
const GRASS_SUN = new THREE.Color(0xbcdc8a); // 해가 드는 풀밭 얼룩
const CAVE = new THREE.Color(0xa58f6c); // 곰굴 앞마당 흙
// 구역마다 땅빛을 조금씩 (입구 밝은 연두 · 숲길 짙은 풀 · 버섯 골짜기 보랏빛 그늘 · 개울가 푸른 풀 · 꿀나무 언덕 노란 풀)
const ZONE_TINT = [0xb4dc84, 0x8fbf62, 0x93a88a, 0x86c48a, 0xbdd06c].map((c) => new THREE.Color(c));
// 곰굴로 갈수록 숲이 짙어짐: 입구(dz 62)에서 곰굴(dz -70)까지 0 → 1
const deep = (lz) => THREE.MathUtils.clamp((62 - lz) / 132, 0, 1);

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = THREE.MathUtils.smoothstep;
const noise = (x, z) => (Math.sin(x * 0.31) * Math.cos(z * 0.27) + Math.sin((x - z) * 0.19) * 0.6) * 0.5 + 0.5;
const jit = (x, z) => { const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return h - Math.floor(h) - 0.5; }; // 칸마다 다른 작은 흔들림 (-0.5 ~ 0.5)
const blot = (x, z) => (Math.sin(x * 0.11 + 1.7) * Math.sin(z * 0.13 - 0.4) + Math.sin(x * 0.23 - z * 0.17 + 2.1) * 0.5) / 1.5; // 큰 얼룩 (-1 ~ 1)

// 칸 가운데에서 잰 자리(lx, lz)가 빈터·길목 가장자리에서 얼마나 안쪽인지 (+ 안쪽, - 숲 쪽) · 길목 안인지
export function openness(lx, lz) {
  let best = -99;
  let path = -99;
  for (const zn of DG_ZONES) best = Math.max(best, zn.r - Math.hypot(lx - zn.dx, lz - zn.dz));
  for (const L of DG_LINKS) {
    const t = Math.max(0, Math.min(L.len, (lx - L.ax) * L.ux + (lz - L.az) * L.uz));
    const d = Math.hypot(lx - (L.ax + L.ux * t), lz - (L.az + L.uz * t));
    path = Math.max(path, DG_PATH - d);
  }
  return { open: Math.max(best, path), path };
}

function buildGround(sx) {
  const W = 2 * DG.half + 30;
  const H = DG_LONG.z1 - DG_LONG.z0 + 30;
  const seg = Math.round(Math.max(W, H)); // 1m 칸 (정사각형: tiled 가 줄 단위로 자른다)
  const cz = (DG_LONG.z0 + DG_LONG.z1) / 2;
  const geo = new THREE.PlaneGeometry(seg, seg, seg, seg).rotateX(-Math.PI / 2).translate(sx, 0, cz);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const cave = DG_ZONES.at(-1);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const lx = x - sx;
    const lz = z - DG.z;
    const { open, path } = openness(lx, lz);
    c.copy(GRASS_A).lerp(GRASS_B, noise(x, z));
    const b = blot(x, z);
    if (b > 0) c.lerp(GRASS_SUN, b * 0.35); else c.lerp(GRASS_B, -b * 0.4); // 해 드는 곳·그늘진 곳이 크게 얼룩지게
    c.offsetHSL(0, 0, jit(x, z) * 0.025); // 칸마다 아주 조금씩 달라 판판해 보이지 않게
    DG_ZONES.forEach((zn, g) => { if (ZONE_TINT[g]) c.lerp(ZONE_TINT[g], smooth(zn.r + 1 - Math.hypot(lx - zn.dx, lz - zn.dz), 0, 4) * 0.5); });
    const wob = Math.sin(x * 0.83 + z * 0.37) * 0.28 + Math.sin(z * 1.31 - x * 0.52 + 1.3) * 0.18; // 흙길 가장자리가 굽이굽이 (칸보다 굵은 물결이어야 계단처럼 안 보인다)
    c.lerp(DIRT, smooth(path + wob, -0.45, 0.4) * 0.9);
    c.lerp(CAVE, smooth(cave.r - 3 - Math.hypot(lx - cave.dx, lz - cave.dz), -2, 2) * 0.7);
    c.lerp(FOREST, smooth(-open, -1, 2.5));
    c.multiplyScalar(1 - deep(lz) * 0.16);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return tiled(geo, seg, vertexColorToon);
}

// 둘레 숲: 빈터·길목 가장자리 바깥으로 빽빽하게 (안으로는 한 그루도 안 들어오게)
function buildTrees(group, sx) {
  const rand = seeded(20261205);
  const list = [];
  const S = 2.3;
  for (let lz = DG_LONG.z0 - DG.z - 6; lz < DG_LONG.z1 - DG.z + 6; lz += S) {
    for (let lx = -DG.half - 6; lx < DG.half + 6; lx += S) {
      const x = lx + (rand() - 0.5) * S * 0.9;
      const z = lz + (rand() - 0.5) * S * 0.9;
      const o = -openness(x, z).open; // 가장자리 바깥으로 잰 거리
      const near1 = Math.hypot(x - DG_ZONES[1].dx, z - DG_ZONES[1].dz) < DG_ZONES[1].r + 3; // 숲길은 나무가 빈터 가까이까지
      if (o < (near1 ? 0.6 : 1.2) || o > 13) continue;
      if (inDen(x, z, -2.5)) continue; // 곰굴 굴 속과 그 둘레 바위 언덕
      if (o > 6 && rand() < 0.4) continue; // 먼 줄은 성기게
      list.push({ x: sx + x, z: DG.z + z, s: 1 + rand() * 0.6 + Math.min(o, 8) * 0.04, look: rand() < 0.45 ? 1 : rand() < 0.5 ? 2 : 0, rot: rand() * 6.28 });
    }
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const p = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  const pose = (t) => m.compose(p.set(t.x, 0, t.z), q.setFromAxisAngle(Y, t.rot), sc.setScalar(t.s));
  const trunkMat = toon(0xa67a4c);
  instancedCells(group, list, (n) => addOutline(new THREE.InstancedMesh(trunkGeometry(), trunkMat, n), 0.03), (mesh, j, i) => mesh.setMatrixAt(j, pose(list[i])), { tall: 8 });
  const leafMat = seasonLeaves(swayToon(0xffffff, { vertexColors: true })); // 날씨 따라 벚꽃·단풍·눈 (들판·마을 나무와 같이)
  [roundCanopy(), pineCanopy(), ovalCanopy()].forEach((geo, k) => {
    const mine = list.filter((t) => t.look === k);
    instancedCells(group, mine, (n) => addOutline(new THREE.InstancedMesh(geo, leafMat, n), 0.025, { sway: true }), (mesh, j, i) => {
      const t = mine[i];
      mesh.setMatrixAt(j, pose(t));
      const h = ((t.x * 7.1) % 1 + 1) % 1;
      const dk = deep(t.z - DG.z) * 0.07; // 곰굴 쪽일수록 짙게
      if (k === 1) col.setHSL(0.37 + h * 0.05, 0.42, 0.27 + h * 0.06 - dk); // 들판보다 조금 짙은 숲
      else col.setHSL(0.22 + h * 0.08 + dk * 0.6, 0.5, 0.38 + h * 0.08 - dk);
      mesh.setColorAt(j, col);
    }, { tall: 8 });
  });
}

// 가시덤불 문: 길목을 가로막은 동글동글한 덤불 + 뾰족한 가시. 열리면 땅속으로 스르르 꺼지며 작아진다
function buildGate(L, sx) {
  const parts = [];
  const rand = seeded(31 + Math.round(L.gate * 10));
  const span = DG_PATH + 0.9;
  for (let x = -span; x <= span + 0.01; x += 0.75) {
    const r = 0.55 + rand() * 0.25;
    parts.push(paint(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.95, 0.85).translate(x, r * 0.8, (rand() - 0.5) * 0.3), rand() < 0.5 ? 0x3f6e3a : 0x4b7d40));
    for (let k = 0; k < 4; k++) {
      const a = rand() * 6.28;
      const up = 0.3 + rand() * 0.9;
      parts.push(paint(new THREE.ConeGeometry(0.075, 0.48, 5).rotateX(Math.PI / 2).rotateY(a).translate(x + Math.sin(a) * r * 0.9, r * 0.8 * up + 0.15, Math.cos(a) * r * 0.8), 0xf3e6c4));
    }
    for (const [ox, oy, oz] of [[0.2, 1.4, -0.25], [-0.25, 1.1, 0.3], [0.1, 0.9, 0.42]]) if (rand() < 0.7) parts.push(paint(new THREE.SphereGeometry(0.09, 6, 4).translate(x + ox, r * oy, oz), 0xe0384f)); // 빨간 산딸기 (멀리서도 문인 줄 알게)
  }
  const mesh = addOutline(new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), vertexColorToon), 0.02);
  const g = new THREE.Group();
  g.add(mesh);
  g.position.set(sx + L.gx, 0, DG.z + L.gz);
  g.rotation.y = L.rot;
  return g;
}

// 화면 위 가운데: 지금 구역 · 남은 몬스터
function makeHud() {
  const el = document.createElement('div');
  el.id = 'dgHud';
  el.className = 'hidden';
  document.body.appendChild(el);
  return el;
}

// 난이도 고르기 창: 들판 포탈에 들어서면 뜬다. 내 레벨이 모자란 난이도는 잠겨 있다
function makePicker(onPick, onClose) {
  const el = document.createElement('div');
  el.id = 'dgPick';
  el.className = 'hidden';
  el.innerHTML = `<h3>🐻 ${DG.name}</h3><p>난이도를 골라요. 구역의 몬스터를 모두 쓰러뜨려야 다음 길이 열려요</p><div class="dg-diffs"></div><button type="button" class="dg-close">그만두기</button>`;
  const list = el.querySelector('.dg-diffs');
  const btns = DG_DIFFS.map((D, d) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.d = d;
    b.addEventListener('click', () => { if (!b.disabled) onPick(d); });
    list.appendChild(b);
    return b;
  });
  el.querySelector('.dg-close').addEventListener('click', onClose);
  document.body.appendChild(el);
  return {
    open(myLv) {
      btns.forEach((b, d) => {
        const D = DG_DIFFS[d];
        const lv = dgMobLvRange(d);
        b.disabled = myLv < D.lv;
        b.innerHTML = `<b>${D.icon} ${D.name}</b><span>${b.disabled ? `🔒 Lv ${D.lv}부터` : `입장 Lv ${D.lv} · 몬스터 Lv ${lv[0]}~${lv[1]}`}</span>`;
      });
      el.classList.remove('hidden');
    },
    close() { el.classList.add('hidden'); },
    get shown() { return !el.classList.contains('hidden'); },
  };
}
const dgMobLvRange = (d) => [Math.min(...DG_MOBS.map((_, i) => dgMobLv(i, d))), Math.max(...DG_MOBS.map((_, i) => dgMobLv(i, d)))];

// 작은 창 하나 (div#id, 안에 html). 단추는 data-act 로 찾는다
export function makeBox(id, html, acts) {
  const el = document.createElement('div');
  el.id = id;
  el.className = 'dg-box hidden';
  el.innerHTML = html;
  for (const b of el.querySelectorAll('[data-act]')) b.addEventListener('click', () => acts[b.dataset.act]?.());
  document.body.appendChild(el);
  return el;
}
const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// 칸 하나의 던전 (땅·숲·꾸밈·가시덤불·나가는 포탈). 처음 들어가는 칸만 그때 만든다
function buildSlot(scene, k) {
  const sx = DG_SLOTS[k];
  const group = new THREE.Group();
  group.add(buildGround(sx));
  buildTrees(group, sx);
  buildDecor(group, sx, openness);
  const gates = DG_LINKS.map((L) => {
    const m = buildGate(L, sx);
    group.add(m);
    return { m, open: false, t: 0 }; // 0번 문(입구 → 1구역)도 출발 전에는 닫혀 있다
  });
  const exit = buildPortal(dgExitPortal(k));
  group.add(exit.group, exit.label);
  // 탈출 포탈: 애기곰을 쓰러뜨리면 곰굴에 솟아오름 (그 전엔 숨김)
  const clear = buildPortal(dgClearPortal(k));
  clear.group.visible = clear.label.visible = false;
  group.add(clear.group, clear.label);
  group.visible = false;
  scene.add(group);
  return { group, gates, exit, clear, clearT: 0, labels: [exit.label, clear.label], fresh: true };
}

// onPick(난이도) · onGo() 출발 · onJoin(파티원 sid) 함께 가기 · onLeave() 던전 나가기
export function createDungeon({ scene, field, onPick, onGo, onJoin, onLeave }) {
  const slots = new Map(); // 칸 번호 → buildSlot
  let slot = -1; // 지금 있는 칸 (밖이면 -1)
  const cur = () => slots.get(slot);
  // 들판의 들어가는 포탈 (들판과 함께 보이고 숨는다)
  const gate = buildPortal(FIELD_DG_GATE);
  field.group.add(gate.group, gate.label);
  field.labels.push(gate.label);

  const hud = makeHud();
  const picker = makePicker((d) => { picker.close(); onPick(d); }, () => picker.close());
  // 출발 단추: 출발 전, 던전 안에 있는 동안 (함께 갈 친구를 기다렸다가 누른다)
  const go = makeBox('dgGo', '<button type="button" data-act="go">🚩 출발!</button><span></span>', { go: () => onGo() });
  const goSpan = go.querySelector('span');
  // 파티원이 들어감: 함께 갈까요? (20초 뒤 저절로 닫힘)
  let ask = null;
  const askBox = makeBox('dgAsk', '<p></p><div><button type="button" data-act="yes">함께 가기</button><button type="button" data-act="no">괜찮아요</button></div>', {
    yes: () => { if (ask) onJoin(ask.sid); askBox.classList.add('hidden'); ask = null; },
    no: () => { askBox.classList.add('hidden'); ask = null; },
  });
  // ESC 메뉴: 던전 안에서만
  const menu = makeBox('dgMenu', `<h3>🐻 ${DG.name}</h3><p></p><button type="button" data-act="leave" class="dg-leave">🚪 던전 나가기</button><button type="button" data-act="close">계속하기</button>`, {
    leave: () => { menu.classList.add('hidden'); onLeave(); },
    close: () => menu.classList.add('hidden'),
  });
  // 태블릿에는 ESC 키가 없어서 화면에도 메뉴 단추 (안내 막대 오른쪽)
  const menuBtn = makeBox('dgMenuBtn', '<button type="button" data-act="open" title="던전 메뉴 (ESC)">☰ 던전</button>', { open: () => api.toggleMenu() });
  let state = null; // [칸, 열린 문 수, 쓰러뜨린 몬스터 차례 Set, 난이도, 사람 수, 출발했으면 1, 판이 끝나는 시각(내 시계 ms)]
  let hudText = '';
  const zoneLeft = (g, dead) => DG_MOBS.reduce((n, m, i) => n + (m.zone === g && !dead.has(i) ? 1 : 0), 0);
  const zoneAll = (g) => DG_MOBS.filter((m) => m.zone === g).length;
  const mine = () => (state && state[0] === slot && state[3] >= 0 ? state : null);
  function renderHud() {
    const on = slot >= 0;
    const st = mine();
    let text = '';
    if (on && st) {
      const [, open, dead, d, n, started, endAt] = st;
      const D = DG_DIFFS[d];
      const tag = `<i>${D.icon} ${D.name}</i>`;
      const time = `&nbsp;&nbsp;⏱ ${mmss(Math.max(0, endAt - performance.now()))}`;
      if (!started) text = `${tag} 입구 · 함께 <b>${n}</b>명 · 출발하면 1구역 길이 열려요${time}`;
      else if (dead.has(DG_BOSS)) text = `${tag} 🏆 애기곰을 쓰러뜨렸어요! 곰굴에 열린 포탈로 나가요${time}`;
      else if (open >= DG_GATES) text = `${tag} 🐻 ${DG_ZONES.at(-1).name} · 보스 <b>애기곰</b> Lv ${dgMobLv(DG_BOSS, d)}${time}`;
      else text = `${tag} ${open}구역 · ${DG_ZONES[open].name}&nbsp;&nbsp;남은 몬스터 <b>${zoneLeft(open, dead)}</b> / ${zoneAll(open)}${time}`;
    } else if (on) text = `🌲 ${DG.name}`;
    if (text !== hudText) { hudText = text; hud.innerHTML = text; }
    hud.classList.toggle('hidden', !on);
    menuBtn.classList.toggle('hidden', !on);
    go.classList.toggle('hidden', !(on && st && !st[5]));
    if (on && st && !st[5] && goSpan.textContent !== n2(st[4])) goSpan.textContent = n2(st[4]); // 바뀔 때만: 같은 글자라도 매 장면 쓰면 화면 배치를 다시 계산한다
    if (!on) menu.classList.add('hidden');
  }
  const n2 = (n) => (n > 1 ? `${n}명이 함께 가요` : '혼자 가요 · 파티원은 포탈에서 따라올 수 있어요');

  const api = {
    get slot() { return slot; },
    get labels() { return cur()?.labels ?? []; },
    get diff() { return mine()?.[3] ?? -1; },
    get crowd() { return mine()?.[4] ?? 1; }, // 함께 들어간 사람 수
    get started() { return !!mine()?.[5]; },
    picker,
    // 서버가 알려 준 판 상태: [칸, 열린 문 수, [쓰러뜨린 몬스터 차례…], 난이도, 사람 수, 출발했으면 1, 남은 시간 ms]. 문은 isBlocked 가 보는 DG_OPEN 에도 넣는다
    // 막 열린 문은 땅속으로 꺼지는 모습을 보여 준다 (그 칸에 처음 들어와 받은 것이면 바로 열린 채로)
    setState([k, open, dead, d, n, started, left]) {
      DG_OPEN[k] = open;
      state = [k, open, new Set(dead), d, n, started, performance.now() + left];
      const s = slots.get(k);
      if (s) {
        const first = s.fresh;
        s.fresh = false;
        s.gates.forEach((g, i) => {
          const o = i < open;
          if (o === g.open && !first) return;
          g.open = o;
          g.t = o && first ? 1 : 0;
          g.m.visible = !o || g.t < 1;
          g.m.position.y = 0;
          g.m.scale.setScalar(1);
          g.m.rotation.z = 0;
        });
        const won = state[2].has(DG_BOSS);
        if (won !== s.clear.group.visible) {
          s.clear.group.visible = s.clear.label.visible = won;
          s.clearT = won && !first ? 0 : 1; // 막 쓰러뜨렸으면 솟아오르는 모습, 이미 깬 판에 들어오면 그대로
          s.clear.group.scale.setScalar(s.clearT);
        }
      }
      renderHud();
      return state[2];
    },
    // 던전 칸 k 에 들어감 (-1: 나감)
    enter(k) {
      if (cur()) cur().group.visible = false;
      if (k < 0 && slot >= 0 && state?.[0] === slot) state = null; // 나가면 지난 판 상태를 버린다 (다시 들어올 때 옛 판이 잠깐 보이지 않게)
      slot = k;
      if (k >= 0) {
        if (!slots.has(k)) slots.set(k, buildSlot(scene, k));
        const s = cur();
        s.fresh = true; // 판이 바뀌었을 수 있다: 받는 판 상태대로 문을 바로 맞춘다
        s.group.visible = true;
        picker.close();
        askBox.classList.add('hidden');
        if (state?.[0] === k) api.setState([k, state[1], [...state[2]], state[3], state[4], state[5], state[6] - performance.now()]); // 순간이동보다 판 상태가 먼저 왔으면
      }
      renderHud();
    },
    // 파티원이 들어갔다: 함께 갈까요?
    ask(sid, name, d) {
      const D = DG_DIFFS[d];
      ask = { sid, until: performance.now() + 20000 };
      askBox.querySelector('p').textContent = `🐻 ${name}님이 ${D?.icon ?? ''} ${D?.name ?? ''} 숲길에 들어갔어요. 함께 갈까요?`;
      askBox.classList.remove('hidden');
    },
    // ESC: 던전 안이면 메뉴를 열고 닫는다. 연 것이 있으면 true
    toggleMenu() {
      if (slot < 0) return false;
      const st = mine();
      menu.querySelector('p').textContent = st ? `${DG_DIFFS[st[3]].icon} ${DG_DIFFS[st[3]].name} · 남은 시간 ${mmss(Math.max(0, st[6] - performance.now()))} · 나가면 이 판에서 빠져요 (친구들은 계속하고, 다시 들어오면 새 판이에요)` : '';
      menu.classList.toggle('hidden');
      return true;
    },
    // 탈출 포탈 (애기곰을 쓰러뜨린 판에서만, 아니면 null)
    get clearPortal() { const st = mine(); return st && st[2].has(DG_BOSS) ? dgClearPortal(slot) : null; },
    get menuOpen() { return !menu.classList.contains('hidden'); },
    update(t, dt) {
      gate.update(t);
      if (ask && performance.now() > ask.until) { askBox.classList.add('hidden'); ask = null; }
      const s = cur();
      if (!s) return;
      renderHud(); // 남은 시간
      s.exit.update(t);
      if (s.clear.group.visible) {
        s.clear.update(t);
        if (s.clearT < 1) { s.clearT = Math.min(1, s.clearT + dt / 0.8); const u = s.clearT; s.clear.group.scale.setScalar(1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2); } // 0.8초 동안 뿅 솟아오름
      }
      for (const g of s.gates) {
        if (!g.open || g.t >= 1) continue;
        g.t = Math.min(1, g.t + dt / 1.2); // 1.2초 동안 땅속으로 꺼짐
        const u = g.t;
        g.m.position.y = -1.6 * u * u;
        g.m.scale.setScalar(1 - 0.5 * u);
        g.m.rotation.z = Math.sin(u * 20) * 0.04 * (1 - u); // 처음엔 부르르 떨다가
        if (u >= 1) g.m.visible = false;
      }
    },
  };
  return api;
}
