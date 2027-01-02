// 몬스터 러시 (화면): 광장의 몬스터 러시 포탈과 러시 창 · 러시만 쓰는 싸움터 '용병단 야영지' 그리기 · 나가는 포탈 · ESC 메뉴
// · 출발 단추 · 위쪽 라운드 줄 · 끝났을 때 알림
// 규칙·맵·떼 구성은 shared/rush.js, 드나들기와 라운드 진행은 server/rush.js (설계: docs/몬스터_러시_설계.md). 몬스터를 만들고 치우는 것은 main.js (rushSync)
// 야영지는 한 벌만 만들어 내가 있는 자리로 옮긴다 (여덟 자리가 같은 모양)
import { ei } from './emoji-icons.js';
import * as THREE from 'three';
import { PORTAL } from '../../shared/world.js';
import { itemName } from '../../shared/shop.js';
import { itemSvg } from './item-icons.js';
import {
  RUSH_PORTAL, RUSH, RUSH_PHASE, RUSH_BOSS, RUSH_MERC, RUSH_ASK, rushRound, rushRestClamp, RUSH_CAMP, RUSH_SLOTS, RUSH_REST, RUSH_CAVES, RUSH_FENCES, RUSH_EXIT, rushSlot, atRushExit,
} from '../../shared/rush.js';
import { paint, skinToon, toon, addOutline } from './materials.js';
import { mergeSkinned, wear, logGeometry } from './surface.js';
import { snowGround } from './village.js';
import { buildPortal } from './portal.js';
import { makeBox } from './dungeon.js';

const DIRT = new THREE.Color(0xdcc391), DIRT_B = new THREE.Color(0xcdb07c), GRASS = new THREE.Color(0xa3d273), WOODS = new THREE.Color(0x6f9e5a);
const noise = (x, z) => (Math.sin(x * 0.31) * Math.cos(z * 0.27) + Math.sin((x + z) * 0.17) * 0.6) * 0.5 + 0.5;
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
// 한 덩어리 도형 (여러 조각을 칠해서 합침). 나무·돌에는 색을 보고 결을 입힌다 (surface.js)
const solid = (parts, line = 0.02) => addOutline(new THREE.Mesh(mergeSkinned(parts), skinToon), line);
// 걸을 수 있는 곳(빈터·쉼터) 가장자리까지의 거리: 안이면 음수 (자리 가운데에서 잰 값)
const edge = (x, z) => Math.min(Math.hypot(x, z) - RUSH_CAMP.r, Math.hypot(x - RUSH_REST.dx, z - RUSH_REST.dz) - RUSH_REST.r);

// 땅: 빈터와 쉼터는 흙, 둘레는 풀 → 숲 바닥
function buildGround() {
  const size = (RUSH_CAMP.half + 12) * 2;
  const seg = Math.round(size);
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), d = edge(x, z);
    c.copy(DIRT).lerp(DIRT_B, noise(x, z));
    c.lerp(GRASS, THREE.MathUtils.smoothstep(d, -1.2, 0.8)); // 가장자리부터 풀
    c.lerp(WOODS, THREE.MathUtils.smoothstep(d, 1.5, 5)); // 그 너머는 숲 바닥
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  // 조각으로 나누지 않는다 (materials.js tiled 는 조각 자리를 월드 좌표로 적어 두어, 자리마다 옮겨 쓰는 이 땅에는 맞지 않는다. 작은 땅이라 한 장이면 된다)
  return new THREE.Mesh(geo, snowGround(toon(0xffffff, { vertexColors: true })));
}

// 굴이 뚫린 바위 언덕: 굴 자리에서 바깥쪽으로 솟은 바위 더미 · 빈터 쪽으로 어두운 입구. plug: 입구를 막은 바위만 (굴이 열리면 숨긴다)
function caveParts(cave, plug, rand) {
  const out = Math.atan2(cave.dx, cave.dz); // 빈터 가운데에서 굴 쪽
  const ux = Math.sin(out), uz = Math.cos(out);
  const at = (along, side, y) => [cave.dx + ux * along - uz * side, y, cave.dz + uz * along + ux * side];
  const parts = [];
  const rock = (r, along, side, y, col) => parts.push(paint(new THREE.DodecahedronGeometry(r, 0).rotateY(rand() * 6).scale(1, 0.8 + rand() * 0.3, 1).translate(...at(along, side, y)), col));
  if (plug) { for (const [r, side, y] of [[1.25, -0.8, 0.7], [1.2, 0.85, 0.65], [1.0, 0.05, 1.7]]) rock(r, -1.3, side, y, 0xa39c92); return parts; }
  for (const [r, along, side, y] of [[3.4, 3.2, 0, 1.6], [2.8, 2.2, -3.4, 1.1], [2.8, 2.2, 3.4, 1.1], [2.4, 5.4, -2.2, 1.4], [2.4, 5.4, 2.2, 1.4], [1.7, 0.2, -3.6, 0.6], [1.7, 0.2, 3.6, 0.6], [2.2, 1.6, 0, 3.4]]) rock(r, along, side, y, rand() < 0.5 ? 0x9a938a : 0x8a8379);
  // 입구: 빈터를 바라보는 어두운 반원 (막힌 굴은 그 앞을 바위가 채운다)
  parts.push(paint(new THREE.CylinderGeometry(1.9, 1.9, 0.5, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(out + Math.PI / 2).translate(...at(-0.75, 0, 0)), 0x2b2622));
  return parts;
}

// 둘레 숲: 걸을 곳 밖 3m 부터 빽빽하게 (굴 앞·굴 바위 자리는 비운다. 가장자리에 서도 뒤따르는 카메라를 나무가 덜 가리게 조금 물렸다). 한 덩어리로 합쳐 그린다
function buildWoods() {
  const rand = seeded(20261231);
  const parts = [];
  const H = RUSH_CAMP.half + 8;
  const nearCave = (x, z) => RUSH_CAVES.some((c) => Math.hypot(x - c.dx, z - c.dz) < 6.5 || Math.hypot(x - c.dx * 1.25, z - c.dz * 1.25) < 5.5);
  const placed = [];
  for (let i = 0; i < 6000 && placed.length < 300; i++) {
    const x = (rand() * 2 - 1) * H, z = (rand() * 2 - 1) * H;
    const d = edge(x, z);
    if (d < 3 || nearCave(x, z) || (x < RUSH_EXIT.dx && Math.abs(z - RUSH_EXIT.dz) < 4.5)) continue; // 나가는 포탈 뒤(들어오면 카메라가 서는 곳)는 비운다
    if (d > 9 && rand() < 0.45) continue; // 멀수록 성기게
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 2.1)) continue;
    placed.push([x, z]);
    const s = 0.9 + rand() * 0.7, pine = rand() < 0.45;
    parts.push(paint(new THREE.CylinderGeometry(0.2 * s, 0.3 * s, 1.5 * s, 6).translate(x, 0.75 * s, z), 0xb98a58));
    if (pine) {
      parts.push(paint(new THREE.ConeGeometry(1.5 * s, 2.6 * s, 7).translate(x, 2.5 * s, z), 0x4f9a63));
      parts.push(paint(new THREE.ConeGeometry(1.1 * s, 2.2 * s, 7).translate(x, 4.1 * s, z), 0x5aa86c));
    } else {
      parts.push(paint(new THREE.IcosahedronGeometry(1.7 * s, 0).scale(1, 0.9, 1).translate(x, 2.9 * s, z), rand() < 0.5 ? 0x7cc35a : 0x6bb552));
    }
  }
  return solid(parts, 0.03);
}

// 야영지 물건: 굴 둘 · 천막 둘 · 깃발 · 모닥불 · 나무 상자 · 바리케이드
function buildCamp() {
  const rand = seeded(20270101);
  const parts = [];
  for (const c of RUSH_CAVES) parts.push(...caveParts(c, false, rand));
  // 천막: 쉼터 북쪽·남쪽 바깥 (걸을 곳 밖이라 부딪힘은 둘레 벽이 맡는다)
  for (const [x, z, col] of [[-23.5, -7.6, 0xe9dcc0], [-23.5, 7.6, 0xd9e2c4]]) {
    const tent = new THREE.ConeGeometry(2.3, 2.6, 4, 2), tp = tent.attributes.position;
    for (let i = 0; i < tp.count; i++) if (Math.abs(tp.getY(i)) < 0.01) tp.setXYZ(i, tp.getX(i) * 0.87, tp.getY(i), tp.getZ(i) * 0.87); // 천이 가운데로 살짝 처진다
    tent.computeVertexNormals();
    parts.push(wear(paint(tent.rotateY(Math.PI / 4).translate(x, 1.3, z), col), 'plaster'));
    parts.push(wear(paint(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1.5)])).rotateX(-0.56).rotateY(Math.PI / 2).translate(x + 1.67, 0.02, z), 0x4a3a30), null)); // 빈터를 바라보는 어두운 입구
    parts.push(logGeometry(0.07, 3.3, 0x8a6a45, { seed: z, seg: 6 }).translate(x, 1.65, z));
    parts.push(paint(new THREE.BoxGeometry(0.75, 0.45, 0.04).translate(x + 0.42, 3.05, z), 0xd0594a)); // 깃발
  }
  // 모닥불: 쉼터와 빈터 사이 북쪽 구석
  const fx = -19.6, fz = -6.6;
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; parts.push(paint(new THREE.DodecahedronGeometry(0.24, 0).translate(fx + Math.sin(a) * 0.62, 0.14, fz + Math.cos(a) * 0.62), 0x9a938a)); }
  for (const a of [0.3, 1.9]) parts.push(paint(new THREE.CylinderGeometry(0.1, 0.1, 0.95, 6).rotateZ(Math.PI / 2).rotateY(a).translate(fx, 0.14, fz), 0x7a5634));
  parts.push(paint(new THREE.ConeGeometry(0.3, 0.75, 6).translate(fx, 0.55, fz), 0xf2913a));
  parts.push(paint(new THREE.ConeGeometry(0.16, 0.45, 6).translate(fx + 0.05, 0.62, fz - 0.03), 0xf7d35a));
  // 나무 상자: 남쪽 천막 곁
  for (const [x, z, s] of [[-19.8, 6.9, 0.75], [-20.7, 7.3, 0.55], [-19.9, 6.9, 0.45]]) {
    const y = s < 0.5 ? 0.75 : 0, crate = wear(new THREE.BoxGeometry(s, s, s), 'plank'); // 널로 짠 상자 · 위아래 테
    crate.userData.lie = true;
    parts.push(paint(crate.rotateY(x).translate(x, s / 2 + y, z), 0xb98a58), ...[0.05, s - 0.05].map((h) => paint(new THREE.BoxGeometry(s + 0.04, 0.09, s + 0.04).rotateY(x).translate(x, h + y, z), 0x7a5634)));
  }
  // 바리케이드: 엇갈린 말뚝 두 쌍 + 가로대 (rot 쪽으로 뻗는다)
  for (const f of RUSH_FENCES) {
    const vx = Math.sin(f.rot), vz = Math.cos(f.rot);
    parts.push(paint(new THREE.CylinderGeometry(0.09, 0.09, 2.2, 6).rotateZ(Math.PI / 2).rotateY(f.rot - Math.PI / 2).translate(f.dx, 0.62, f.dz), 0x8a6a45));
    for (const k of [-0.75, 0.75]) for (const lean of [-0.55, 0.55]) {
      parts.push(paint(new THREE.CylinderGeometry(0.05, 0.11, 1.5, 6).rotateX(lean).rotateY(f.rot + Math.PI / 2).translate(f.dx + vx * k, 0.62, f.dz + vz * k), 0xa87e52));
    }
  }
  return solid(parts);
}
// 아직 안 열린 굴(1라운드부터 열리는 굴은 빼고)을 막은 바위: 굴마다 한 덩어리
const buildPlugs = () => RUSH_CAVES.map((c, i) => { if (c.from <= 1) return null; const m = solid(caveParts(c, true, seeded(555 + i))); m.userData.from = c.from; return m; }).filter(Boolean);

// 하늘에서 떨어지는 몬스터 예고: 바닥의 빨간 원 warn 초 → fall 초 동안 웅크린 덩어리가 떨어짐 (그 뒤 main.js 가 그 자리에 몬스터를 세운다)
export const RUSH_DROP = { warn: 1.2, fall: 0.5, high: 14 };
const ringGeo = new THREE.RingGeometry(1.05, 1.3, 28).rotateX(-Math.PI / 2), discGeo = new THREE.CircleGeometry(1.05, 28).rotateX(-Math.PI / 2), blobGeo = new THREE.IcosahedronGeometry(0.55, 1);
const ringMat = toon(0xe8584a, { transparent: true, opacity: 0.9, depthWrite: false }), discMat = toon(0xe8584a, { transparent: true, opacity: 0.25, depthWrite: false }), blobMat = toon(0x5a4a3c);

export function createRush({ scene, villageGroup, villageLabels, send, toast, onAbyss, mySid = () => null }) {
  // ── 광장의 들어가는 포탈과 러시 창 ──
  const gate = buildPortal({ ...RUSH_PORTAL, name: '몬스터 러시 · 지하 던전' }); // 같은 포탈로 지하 던전에도 들어간다
  villageGroup.add(gate.group, gate.label);
  villageLabels.push(gate.label);
  const box = makeBox('rushMenu', `<h3>몬스터 러시</h3>
    <p>용병단 야영지로 몰려오는 몬스터 떼를<br>친구들과 라운드마다 막아 내요.</p>
    <p><small>모두 ${RUSH.rounds}라운드 · ${RUSH.bossEvery}라운드마다 보스<br>최대 ${RUSH.max}명 · 파티 친구와 같은 야영지로 가요</small></p>
    <p><small>쓰러지면 쉼터에서 구경하다가, 친구가 보스를 쓰러뜨리면 다시 싸워요<br>보상은 깬 라운드만큼 · 하루에 같은 라운드는 한 번만 받아요</small></p>
    <p class="rush-mine"></p>
    <ol class="rush-rank"></ol>
    <button type="button" class="dg-leave" data-act="go">야영지로 가기</button>
    <button type="button" data-act="abyss">지하 던전 (다른 도전)</button>
    <button type="button" data-act="close">닫기</button>`, {
    go: () => { box.classList.add('hidden'); send('rushGo'); },
    abyss: () => { box.classList.add('hidden'); onAbyss?.(); }, // 같은 포탈을 쓰는 지하 던전 창으로 (client/src/abyss.js)
    close: () => box.classList.add('hidden'),
  });

  // 러시 창의 내 기록과 반 순위표 (서버 'rushRank': [[[이름, 최고 라운드]…], 내 최고 기록, 오늘 보상받은 라운드])
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function drawRank([rows = [], best = 0, today = 0] = []) {
    box.querySelector('.rush-mine').innerHTML = `<small>내 최고 기록 <b>${best ? best + '라운드' : '없음'}</b> · 오늘 ${today ? today + '라운드까지 보상받음' : '아직 보상을 안 받았어요'}</small>`;
    box.querySelector('.rush-rank').innerHTML = rows.length ? rows.map(([name, r, cat]) => `<li><span>${esc(name)}${cat ? ` <i class="rush-cat" title="고양이 용병과 함께">${ei('🐾')}</i>` : ''}</span><b>${r}라운드</b></li>`).join('') : '<li class="none">아직 기록이 없어요. 첫 기록을 세워 봐요</li>';
  }
  drawRank();
  // 파티장이 야영지로 감: 함께 갈지 (입장 · 거절). 시간이 지나면 저절로 닫힌다
  let asker = null, askT = 0;
  const closeAsk = () => { askBox.classList.add('hidden'); asker = null; clearTimeout(askT); };
  const askBox = makeBox('rushAsk', '<p></p><div><button type="button" data-act="yes">입장</button><button type="button" data-act="no">거절</button></div>', {
    yes: () => { if (asker) send('rushJoin', asker); closeAsk(); },
    no: closeAsk,
  });
  // 결과 창 (서버 'rushEnd' 의 보상: [돈, 경험치, [[물건, 개수]…], 돈으로 받은 상자 수, 내 최고 기록, 새 기록인지, 오늘 보상받은 라운드])
  const result = makeBox('rushResult', '<h3></h3><div class="rush-res"></div><button type="button" class="dg-leave" data-act="close">확인</button>', { close: () => result.classList.add('hidden') });
  function showResult(cleared, why, pay, top) {
    const [coin = 0, xp = 0, items = [], full = 0, best = 0, fresh = 0] = pay ?? [];
    result.querySelector('h3').textContent = why === 'clear' ? '야영지를 지켰어요!' : why === 'time' ? '시간이 다 됐어요' : why === 'out' ? '러시를 그만했어요' : '모두 쓰러졌어요';
    const got = coin || xp || items.length
      ? `<p>받은 보상</p><ul>${coin ? `<li>돈 <b>${coin.toLocaleString()}원</b></li>` : ''}${xp ? `<li>경험치 <b>+${xp.toLocaleString()}</b></li>` : ''}${items.map(([id, n]) => `<li><i class="rush-it">${itemSvg(id)}</i>${esc(itemName(id))} <b>${n}개</b></li>`).join('')}</ul>${full ? '<p><small>가방이 꽉 차서 상자 물건은 돈으로 받았어요</small></p>' : ''}`
      : `<p><small>${cleared > 0 ? '오늘 이미 보상받은 라운드라 새로 받은 것은 없어요' : '한 라운드도 깨지 못했어요. 다시 도전해 봐요'}</small></p>`;
    const [atk, def, heal] = top ?? [];
    const kings = atk || def || heal ? `<p>이번 러시의 왕</p><ul>${atk ? `<li>공격왕 ${esc(atk[0])} <b>피해 ${atk[1].toLocaleString()}</b></li>` : ''}${def ? `<li>수호왕 ${esc(def[0])} <b>막은 피해 ${def[1].toLocaleString()}</b></li>` : ''}${heal ? `<li>치유왕 ${esc(heal[0])} <b>회복 ${heal[1].toLocaleString()}</b></li>` : ''}</ul>` : '';
    result.querySelector('.rush-res').innerHTML = `<p class="rush-big"><b>${cleared}</b> / ${RUSH.rounds} 라운드${fresh ? ' <i>최고 기록!</i>' : ''}</p>${got}${kings}<p><small>내 최고 기록 ${best}라운드</small></p>`;
    result.classList.remove('hidden');
  }

  // ── 야영지 (한 벌) ──
  const group = new THREE.Group();
  const plugs = buildPlugs();
  group.add(buildGround(), buildWoods(), buildCamp(), ...plugs);
  const drops = []; // 떨어지는 예고들: { root, blob, t }
  const exit = buildPortal({ name: RUSH_EXIT.name, x: RUSH_EXIT.dx, z: RUSH_EXIT.dz, rot: RUSH_EXIT.rot });
  group.add(exit.group);
  group.position.z = RUSH_CAMP.z;
  group.visible = false;
  // 이름표는 자리 옮김을 받지 않는 따로 묶음에 둔다 (main.js 가 매 장면 base 로 자리를 정한다): 자리를 옮길 때 base 를 고친다
  const labelGroup = new THREE.Group();
  labelGroup.add(exit.label);
  labelGroup.visible = false;
  exit.label.userData.base.z = RUSH_CAMP.z + RUSH_EXIT.dz;
  scene.add(group, labelGroup);
  group.userData.map = labelGroup.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)
  let slot = -1;
  const setSlot = (k) => {
    if (k === slot || k < 0) return;
    slot = k;
    group.position.x = RUSH_SLOTS[k];
    exit.label.userData.base.x = RUSH_SLOTS[k] + RUSH_EXIT.dx;
  };

  // ESC 메뉴: 야영지 안에서만 (나가기 = 광장으로). 태블릿에는 ESC 키가 없어서 화면에도 메뉴 단추
  const menu = makeBox('rushLeave', '<h3>용병단 야영지</h3><p>나가면 광장으로 돌아가요</p><button type="button" data-act="leave" class="dg-leave">야영지 나가기</button><button type="button" data-act="close">계속 있기</button>', {
    leave: () => { menu.classList.add('hidden'); send('rushOut'); },
    close: () => menu.classList.add('hidden'),
  });
  const menuBtn = makeBox('rushMenuBtn', ('<button type="button" data-act="open" title="러시 메뉴 (ESC)">' + ei('☰') + ' 러시</button>'), { open: () => menu.classList.toggle('hidden') });

  // 판 상태 (서버 'rush' 소식): round 0 이면 출발 전 · dead: 쓰러진 차례 · endAt: 단계가 끝나는 때 (performance.now 기준) · down: 쓰러져 쉼터에서 구경하는 학생 sid
  const state = { round: 0, phase: RUSH_PHASE.wait, out: 0, dead: new Set(), endAt: 0, base: 0, n: 0, seed: 0, down: new Set(), merc: -1, mercOk: false };
  // 출발 단추 (출발 전에만) · 위쪽 라운드 줄 (하는 동안)
  // 출발 상자: 출발 단추 · 고양이 용병을 데려갈지 (용병 사무소가 있는 마을만 · 출발 전에 야영지의 누구나 켜고 끈다)
  const startBox = makeBox('rushStart', '<button type="button" data-act="start">출발!</button><small>누르면 1라운드가 시작돼요</small><button type="button" class="rush-merc" data-act="merc"></button><small class="rush-merc-tip"></small>', {
    start: () => send('rushStart'),
    merc: () => send('rushMerc', state.merc === -1),
  });
  const mercBtn = startBox.querySelector('.rush-merc'), mercTip = startBox.querySelector('.rush-merc-tip');
  let mercText = '';
  function drawMerc() {
    const on = state.merc !== -1, text = !state.mercOk ? '' : on ? '고양이 용병과 함께 ✓' : '고양이 용병 없이';
    if (text === mercText) return;
    mercText = text;
    mercBtn.textContent = text;
    mercBtn.classList.toggle('hidden', !text);
    mercBtn.classList.toggle('on', on);
    mercTip.classList.toggle('hidden', !text);
    mercTip.textContent = on ? `용병도 파티가 돼요 (친구는 ${RUSH_MERC.max}명까지) · 몬스터 체력이 조금 늘어요` : '누르면 고양이 용병이 함께 싸워요';
  }
  const hud = document.createElement('div');
  hud.id = 'rushHud';
  hud.className = 'dg-box hidden';
  document.body.appendChild(hud);
  let hudText = '';
  function drawHud() {
    const on = here && state.round > 0;
    startBox.classList.toggle('hidden', !here || state.round > 0);
    drawMerc();
    hud.classList.toggle('hidden', !on);
    if (!on) { hudText = ''; return; }
    const left = Math.max(0, Math.ceil((state.endAt - performance.now()) / 1000));
    const R = rushRound(state.round, state.base, state.n, state.merc >= 0);
    const text = state.phase === RUSH_PHASE.rest
      ? `<b>${state.round}라운드 깸!</b> 다음 라운드까지 ${left}초`
      : `<i>${R.boss ? RUSH_BOSS[R.boss].name : R.name}</i><b>${state.round} / ${RUSH.open} 라운드</b> · 남은 몬스터 ${R.count - state.dead.size} · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (text !== hudText) hud.innerHTML = hudText = text;
  }

  let at = false; // 광장 포탈 안에 서 있는 중 (한 번 들어설 때 한 번만 연다)
  let leaving = false; // 나가는 포탈에 들어서 서버에 알린 뒤 (옮겨질 때까지 다시 보내지 않는다)
  let here = false;
  let lastT = 0;
  return {
    labels: [exit.label],
    state,
    // 서버가 알려 준 판 상태. 돌려줌: { cleared 방금 라운드를 깼는지 (싸움 → 쉼) · watching 내가 구경 중인지 · back 구경하다 방금 풀려났는지 }
    setState([round, phase, out, dead, left, base, n, seed, down = [], merc = -1, mercOk = 0]) {
      const me = mySid(), was = state.down.has(me), newRound = phase === RUSH_PHASE.fight && round !== state.round;
      const cleared = state.phase === RUSH_PHASE.fight && phase === RUSH_PHASE.rest;
      Object.assign(state, { round, phase, out, dead: new Set(dead), endAt: performance.now() + left, base, n, seed, down: new Set(down), merc, mercOk: !!mercOk });
      const watching = state.down.has(me), back = was && !watching && round > 0;
      if (watching && !was) toast?.('쓰러졌어요. 쉼터에서 구경해요. 친구가 보스를 쓰러뜨리면 다시 싸울 수 있어요', 5000);
      if (back) toast?.('보스를 쓰러뜨렸어요! 다시 싸울 수 있어요', 4000);
      if (newRound) {
        const R = rushRound(round, base, n, merc >= 0);
        if (R.boss) toast?.(`${RUSH_BOSS[R.boss].name}가 나타났어요!`, 4000);
        else if (round === RUSH.skyFrom) toast?.('이제 하늘에서도 떨어져요! 바닥의 빨간 원을 피해요', 5000);
        else for (const c of RUSH_CAVES) if (c.from === round && round > 1) toast?.(`바위가 무너졌어요! 이제 ${c.name}에서도 와요`, 5000);
      }
      drawHud();
      return { cleared, watching, back };
    },
    // 하늘에서 떨어지는 예고 (월드 자리)
    dropFx(x, z) {
      const root = new THREE.Group(), blob = new THREE.Mesh(blobGeo, blobMat);
      root.add(new THREE.Mesh(ringGeo, ringMat), new THREE.Mesh(discGeo, discMat), blob);
      root.position.set(x - group.position.x, 0.06, z - group.position.z);
      blob.visible = false;
      group.add(root);
      drops.push({ root, blob, t: 0 });
    },
    // 판이 끝남: 깬 라운드와 까닭
    ended: showResult, // 판이 끝남 (또는 내가 나감): 결과 창
    setRank: drawRank,
    // 파티장이 야영지로 갔다 (서버 'rushAsk')
    ask(sid, name) {
      asker = sid;
      askBox.querySelector('p').textContent = `${name}님이 몬스터 러시 야영지로 갔어요. 함께 갈까요?`;
      askBox.classList.remove('hidden');
      clearTimeout(askT);
      askT = setTimeout(closeAsk, RUSH_ASK.time * 1000);
    },
    toggleMenu: () => menu.classList.toggle('hidden'),
    // 야영지를 보이거나 숨긴다 (main.js showMap 이 부른다)
    show(on) { group.visible = labelGroup.visible = on; },
    update(t) {
      gate.update(t);
      if (!group.visible) return;
      exit.update(t);
      if (here && state.round > 0) drawHud(); // 남은 시간
      for (const p of plugs) p.visible = state.round < p.userData.from; // 그 굴이 열리는 라운드부터 바위가 치워진다
      const dt = Math.min(0.1, t - (lastT || t));
      lastT = t;
      for (let i = drops.length; i--;) {
        const d = drops[i];
        d.t += dt;
        d.root.children[0].scale.setScalar(1 + 0.08 * Math.sin(d.t * 14)); // 원이 깜박이듯 움찔
        const f = (d.t - RUSH_DROP.warn) / RUSH_DROP.fall;
        d.blob.visible = f > 0;
        d.blob.position.y = 0.5 + RUSH_DROP.high * (1 - Math.min(1, Math.max(0, f)) ** 2);
        if (f >= 1 || state.round === 0) { d.root.removeFromParent(); drops.splice(i, 1); }
      }
    },
    // 광장 몬스터 러시 포탈에 들어서면 러시 창, 멀어지면 닫힘
    check(me) {
      const d = Math.hypot(me.x - RUSH_PORTAL.x, me.z - RUSH_PORTAL.z);
      if (d < PORTAL.reach && !at && result.classList.contains('hidden')) { box.classList.remove('hidden'); send('rushRank'); } // 나오자마자 뜬 결과 창 뒤에 겹쳐 열리지 않게
      if (d > 3) box.classList.add('hidden');
      at = d < PORTAL.reach;
    },
    // 매 장면 (내가 움직인 뒤): 내 자리로 야영지 옮기기 · 메뉴 단추 · 나가는 포탈
    step(me) {
      const k = rushSlot(me.x, me.z);
      if ((k >= 0) !== here) {
        here = k >= 0;
        menuBtn.classList.toggle('hidden', !here);
        if (!here) menu.classList.add('hidden');
        else toast?.('용병단 야영지에 왔어요! 준비되면 출발을 눌러요 (ESC: 나가기)', 4000);
        if (!here) Object.assign(state, { round: 0, phase: RUSH_PHASE.wait, out: 0, dead: new Set(), down: new Set(), merc: -1 }); // 나가면 판 상태를 비운다
        drawHud();
      }
      if (k < 0) { leaving = false; return; }
      setSlot(k);
      // 쓰러져 구경하는 동안은 쉼터 밖으로 못 나간다
      if (state.down.has(mySid())) { const to = rushRestClamp(me.x, me.z); if (to) me.setPose(to.x, to.z, me.targetRot); }
      const out = atRushExit(me.x, me.z);
      if (out && !leaving) send('rushOut');
      leaving = out;
    },
  };
}
