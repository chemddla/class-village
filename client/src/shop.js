// 상점·작업대 (화면): 상점 건물 계산대와 작업장 터의 작업대(둘 다 사람 없이 물건만), 앞에서 X로 여는 창(팔기·사기 / 만들기),
// 처음 들어온 학생에게 마을 생활을 하나씩 안내하는 튜토리얼과, 그다음 레벨에 따라 장이 열리는 메인 퀘스트
// 값·상품·만드는 법은 shared/shop.js, 실제 사고팔기·만들기는 서버(server/shop.js)가 정한다
import * as THREE from 'three';
import { toon, addOutline } from './materials.js';
import { brHtml } from './lines.js';
import { SEED_BY_ID, FLOWER_SPECIES, WOOD_BY_ID, STONE_BY_ID, FRUIT_NAMES, FLOWER_BY_ID, FOSSIL_BY_ID, MUSH_BY_ID, FISH, BUGS, JOB_LEVEL, ARROW, BOLTS, TUT_STEPS, TUT_REWARDS, STONE_UP, JOBS, FIELD_BOSS, MONSTERS, MAIN_QUEST, MAIN_STEPS, mainOpen, JOB2_LEVEL } from '../../shared/world.js';
import { SHOP_COUNTER, MONEY, SHOP_REACH, GOODS, RECIPES, sellPrice, sellAllSkip, itemName, cannotMake, makePrice, cannotRepair, repairRecipe, cannotSell, toolSell, BUY_LEVEL, lvGa, POTIONS, LACK, job2MakeStep } from '../../shared/shop.js';
import { MATS, countMat } from '../../shared/ages.js';
import { LOOT } from '../../shared/loot.js';
import { DG_DIFFS, dgEntryLv, dgCleared, DUNGEONS, forestOpen } from '../../shared/dungeon.js';
import { FOREST_BOSSES } from '../../shared/forest.js';
import { SWAMP_BOSS } from '../../shared/swamp.js';
import { ARMORS, ARMOR_BY_ID, ARMOR_TIERS, ARMOR_SLOTS, armorText } from '../../shared/armor.js';
import { LOANS, STAGE_NAMES, HOUSE_NEED_LV, houseItem } from '../../shared/house.js';
import { ENH_MAX, ENH_DROP, enhCap, enhKind, enhCost, enhName, enhStep, enhOdds, cannotEnhance } from '../../shared/forge.js';
import { WINGS, WING_KEYS, donatedCount, museumTotal, museumStage, toNextStage, MUSEUM_STAGES } from '../../shared/museum.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const fmtC = (n) => `${Number(n || 0).toLocaleString('ko-KR')} ${MONEY}`;

// ── 상점 계산대: 상점 건물(처음부터 지어져 있음, client/src/build.js) 앞에서 X로 상점 창을 연다. 사람 상인은 두지 않는다 ──
export function createCounter() {
  const dist = (x, z) => Math.hypot(x - SHOP_COUNTER.x, z - SHOP_COUNTER.z);
  return { dist, near: (x, z) => dist(x, z) <= SHOP_REACH };
}
const paintMesh = (geo, color) => { const m = new THREE.Mesh(geo, toon(color)); addOutline(m, 0.02); return m; };
// 작업대 (나무 받침 + 상판 + 모루 모양 돌 + 통나무): 사람 없이 앞에서 X로 만들기 창을 연다. 건물(작업장·가구 공방)이 Lv1 로 서야 생긴다
export function createWorkbench(scene, at, ready = () => true) { // at: 놓는 자리 (가구 공방 작업대도 같은 모양) · ready(): 지금 있나
  const g = new THREE.Group();
  const top = paintMesh(new THREE.BoxGeometry(1.2, 0.12, 0.7), 0xb07a4a);
  top.position.y = 0.78;
  g.add(top);
  for (const [x, z] of [[-0.5, -0.27], [0.5, -0.27], [-0.5, 0.27], [0.5, 0.27]]) {
    const leg = paintMesh(new THREE.BoxGeometry(0.1, 0.75, 0.1), 0x8a5a36);
    leg.position.set(x, 0.38, z);
    g.add(leg);
  }
  const anvil = paintMesh(new THREE.BoxGeometry(0.36, 0.18, 0.22), 0x9a948a);
  anvil.position.set(0.22, 0.93, 0);
  const log = paintMesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 8).rotateZ(Math.PI / 2), 0x9a6a45);
  log.position.set(-0.25, 0.92, 0.05);
  g.add(anvil, log);
  g.position.set(at.x, 0, at.z);
  scene.add(g);
  return {
    root: g,
    ready,
    near: (x, z) => ready() && Math.hypot(x - at.x, z - at.z) <= SHOP_REACH,
    dist: (x, z) => Math.hypot(x - at.x, z - at.z),
  };
}

// 공사 게시판 (shared/house.js BUILD_BOARDS): 건물마다 그 가게에 어울리는 모양. 어느 것이든 흰 공고문(공사 종이)이 붙어 있다. 판은 +z(문 쪽 카메라)를 본다
//   미용실: 금빛 받침 위 둥근 거울 판 + 가위·빗 · 옷가게: 작은 옷걸이 봉에 건 티셔츠 판 + 가격표
//   꽃집: 나무 A 자 칠판 이젤 + 분필 꽃 + 발치 화분 · 박물관: 황동 테 남색 안내판 + 위 작은 신전 지붕 · 약제소: 흰 철제 받침 + 초록 십자 + 민트 판
const BOARD_LOOKS = {
  salon(add) {
    const GOLD = 0xc08c52, PINK = 0xf2c4cf, CREAM = 0xfffaf2, INK = 0x5a4a6a;
    add(new THREE.CylinderGeometry(0.26, 0.3, 0.06, 20), GOLD, 0, 0.03, 0);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 10), GOLD, 0, 0.4, 0);
    add(new THREE.CylinderGeometry(0.44, 0.44, 0.06, 28).rotateX(Math.PI / 2), GOLD, 0, 1.12, 0);
    add(new THREE.CylinderGeometry(0.39, 0.39, 0.04, 28).rotateX(Math.PI / 2), PINK, 0, 1.12, 0.025);
    add(new THREE.BoxGeometry(0.4, 0.3, 0.02), CREAM, 0, 1.05, 0.05); // 공고문
    for (const s of [-1, 1]) { // 가위: 손잡이 고리 둘 + 엇갈린 날
      add(new THREE.TorusGeometry(0.045, 0.014, 6, 14), INK, s * 0.055, 1.28, 0.06);
      add(new THREE.BoxGeometry(0.022, 0.16, 0.02).rotateZ(s * 0.35), 0xc5ccd4, s * 0.018, 1.4, 0.065);
    }
    add(new THREE.BoxGeometry(0.2, 0.035, 0.02), INK, 0, 0.93, 0.065); // 빗 등
    for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(0.012, 0.04, 0.015), INK, -0.085 + k * 0.034, 0.9, 0.065);
    add(new THREE.SphereGeometry(0.05, 10, 8), PINK, 0, 1.6, 0); // 꼭대기 리본 구슬
  },
  clothes(add) {
    const CHROME = 0x9aa3ad, WOOD = 0xc08c52, SKY = 0x9fd3e6, CREAM = 0xfff3dc;
    for (const x of [-0.42, 0.42]) {
      add(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 8), CHROME, x, 0.75, 0);
      add(new THREE.BoxGeometry(0.05, 0.04, 0.4), CHROME, x, 0.02, 0); // 발
    }
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 8).rotateZ(Math.PI / 2), CHROME, 0, 1.5, 0); // 위 봉
    add(new THREE.TorusGeometry(0.04, 0.01, 6, 12, Math.PI * 1.4).rotateZ(-0.2), CHROME, 0, 1.47, 0); // 옷걸이 고리
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.3, 0.035, 0.03).rotateZ(s * 0.42), WOOD, s * 0.13, 1.37, 0); // 옷걸이 어깨
    // 티셔츠 판: 몸통 + 소매 둘 + 목둘레
    add(new THREE.BoxGeometry(0.5, 0.55, 0.04), SKY, 0, 1.03, 0.02);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.2, 0.16, 0.04).rotateZ(s * 0.55), SKY, s * 0.3, 1.24, 0.02);
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.045, 14).rotateX(Math.PI / 2), 0xfffaf2, 0, 1.3, 0.025);
    add(new THREE.BoxGeometry(0.32, 0.24, 0.02), CREAM, 0, 1.0, 0.05); // 공고문
    add(new THREE.BoxGeometry(0.1, 0.14, 0.015).rotateZ(0.2), 0xf6c9d3, 0.3, 0.86, 0.05); // 가격표
    add(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 4).rotateZ(0.9), 0x5a4a6a, 0.24, 0.95, 0.05);
  },
  seed(add) {
    const WOOD = 0xc79a62, WOOD_D = 0x8a5a36, CHALK = 0x3f5a48, TERRA = 0xd98d64;
    for (const s of [-1, 1]) { // A 자 다리 (앞 둘 + 뒤 받침)
      add(new THREE.BoxGeometry(0.06, 1.35, 0.06).rotateX(-0.18), WOOD, s * 0.38, 0.66, 0.06);
      add(new THREE.BoxGeometry(0.05, 1.3, 0.05).rotateX(0.38), WOOD_D, s * 0.3, 0.62, -0.2);
    }
    add(new THREE.BoxGeometry(0.82, 0.72, 0.05).rotateX(-0.18), WOOD, 0, 0.98, 0.07); // 칠판 테
    add(new THREE.BoxGeometry(0.72, 0.62, 0.03).rotateX(-0.18), CHALK, 0, 0.98, 0.095);
    add(new THREE.BoxGeometry(0.78, 0.04, 0.1), WOOD_D, 0, 0.6, 0.15); // 분필 받침
    add(new THREE.BoxGeometry(0.08, 0.02, 0.02), 0xfffaf0, -0.2, 0.63, 0.16);
    add(new THREE.BoxGeometry(0.3, 0.24, 0.02).rotateX(-0.18), 0xfffaf0, 0.12, 0.95, 0.12); // 공고문
    [[-0.24, 1.18, 0xf2a3b5], [-0.22, 0.88, 0xf6d36b], [0.25, 1.2, 0xc7b2f0]].forEach(([x, y, c]) => { // 분필 꽃
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; add(new THREE.SphereGeometry(0.03, 6, 5), c, x + Math.cos(a) * 0.04, y + Math.sin(a) * 0.04, 0.115 + (1.0 - y) * 0.18); }
      add(new THREE.SphereGeometry(0.022, 6, 5), 0xfffaf0, x, y, 0.12 + (1.0 - y) * 0.18);
    });
    add(new THREE.CylinderGeometry(0.13, 0.1, 0.2, 12), TERRA, 0.5, 0.1, 0.3); // 발치 화분
    for (let k = 0; k < 3; k++) {
      const x = 0.42 + k * 0.08, h = 0.16 + (k % 2) * 0.08;
      add(new THREE.CylinderGeometry(0.008, 0.008, h, 4), 0x5f9e4a, x, 0.2 + h / 2, 0.3);
      add(new THREE.SphereGeometry(0.05, 8, 6), [0xf2a3b5, 0xfff3a0, 0xf28a7a][k], x, 0.2 + h, 0.3);
    }
  },
  museum(add) {
    const BRASS = 0xd9b44a, NAVY = 0x2f4560, STONE = 0xe8dcc4;
    add(new THREE.CylinderGeometry(0.22, 0.26, 0.06, 20), BRASS, 0, 0.03, 0);
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.8, 10), BRASS, 0, 0.43, 0);
    add(new THREE.BoxGeometry(0.86, 0.66, 0.06), BRASS, 0, 1.12, 0); // 황동 테
    add(new THREE.BoxGeometry(0.76, 0.56, 0.04), NAVY, 0, 1.12, 0.02);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.06, 0.56, 0.05), STONE, s * 0.32, 1.12, 0.03); // 양옆 기둥
    add(new THREE.ConeGeometry(0.52, 0.2, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.12), STONE, 0, 1.55, 0); // 신전 지붕 (낮은 세모)
    add(new THREE.BoxGeometry(0.9, 0.05, 0.08), STONE, 0, 1.46, 0);
    add(new THREE.BoxGeometry(0.4, 0.3, 0.02), 0xfffaf0, 0, 1.1, 0.05); // 공고문
    add(new THREE.BoxGeometry(0.26, 0.02, 0.01), BRASS, 0, 1.2, 0.065);
  },
  ranch(add) { // 사육장: 통나무 기둥 둘 + 판자 판 + 발바닥 무늬 + 위 짚 지붕
    const LOG = 0x9a6a45, PLANK = 0xd9a86c, PAW = 0x6b4a2e, THATCH = 0xd9b35a;
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 8), LOG, s * 0.42, 0.75, 0);
    add(new THREE.BoxGeometry(0.9, 0.62, 0.05), PLANK, 0, 1.0, 0.03);
    add(new THREE.BoxGeometry(0.34, 0.26, 0.02), 0xfffaf0, -0.15, 0.98, 0.065); // 공고문
    add(new THREE.SphereGeometry(0.07, 8, 6), PAW, 0.22, 0.95, 0.06);
    for (const dx of [-0.07, 0, 0.07]) add(new THREE.SphereGeometry(0.03, 6, 5), PAW, 0.22 + dx, 1.06 - Math.abs(dx) * 0.4, 0.06);
    add(new THREE.ConeGeometry(0.62, 0.3, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.35), THATCH, 0, 1.52, 0.02);
  },
  orchard(add) { // 과수원: 통나무 기둥 둘 + 판자 판 + 큰 사과 (잎) + 아래 작은 과일 상자
    const LOG = 0x9a6a45, PLANK = 0xd9a86c;
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.05, 0.06, 1.4, 8), LOG, s * 0.42, 0.7, 0);
    add(new THREE.BoxGeometry(0.9, 0.62, 0.05), PLANK, 0, 1.0, 0.03);
    add(new THREE.BoxGeometry(0.34, 0.26, 0.02), 0xfffaf0, -0.15, 0.98, 0.065); // 공고문
    add(new THREE.SphereGeometry(0.11, 10, 8), 0xd9443a, 0.22, 1.0, 0.08);
    add(new THREE.SphereGeometry(0.05, 6, 4).scale(1.5, 0.5, 0.8), 0x5fae46, 0.28, 1.13, 0.08);
    add(new THREE.BoxGeometry(0.5, 0.22, 0.3), PLANK, 0.35, 0.11, 0.3);
    for (let k = 0; k < 3; k++) add(new THREE.SphereGeometry(0.06, 8, 6), [0xd9443a, 0xc8d64a, 0xf5922a][k], 0.22 + k * 0.13, 0.26, 0.3);
  },
  pharmacy(add) {
    const WHITE = 0xf7fbfa, MINT = 0xa6e0cd, GREEN = 0x22b866, STEEL = 0x9aa6ae;
    for (const x of [-0.36, 0.36]) {
      add(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 8), STEEL, x, 0.6, 0);
      add(new THREE.BoxGeometry(0.06, 0.04, 0.36), STEEL, x, 0.02, 0);
    }
    add(new THREE.BoxGeometry(0.86, 0.64, 0.05), WHITE, 0, 0.98, 0.02);
    add(new THREE.BoxGeometry(0.76, 0.54, 0.03), MINT, 0, 0.98, 0.04);
    add(new THREE.BoxGeometry(0.34, 0.26, 0.02), 0xffffff, -0.12, 0.95, 0.06); // 공고문
    add(new THREE.BoxGeometry(0.22, 0.02, 0.01), GREEN, -0.12, 1.03, 0.072);
    add(new THREE.CylinderGeometry(0.05, 0.04, 0.14, 10), 0xe58a5a, 0.24, 0.85, 0.07); // 작은 약병
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 8), WHITE, 0.24, 0.94, 0.07);
    add(new THREE.BoxGeometry(0.34, 0.34, 0.06), WHITE, 0, 1.5, 0.02); // 위 초록 십자 간판
    add(new THREE.BoxGeometry(0.26, 0.08, 0.03), GREEN, 0, 1.5, 0.06);
    add(new THREE.BoxGeometry(0.08, 0.26, 0.03), GREEN, 0, 1.5, 0.06);
    add(new THREE.BoxGeometry(0.04, 0.2, 0.04), STEEL, 0, 1.31, 0.02);
  },
};
export function createBuildBoard(scene, [x, z], id) {
  const g = new THREE.Group();
  (BOARD_LOOKS[id] ?? BOARD_LOOKS.seed)((geo, color, px, py, pz) => { const m = paintMesh(geo, color); m.position.set(px, py, pz); g.add(m); });
  g.position.set(x, 0.1, z);
  g.visible = false;
  scene.add(g);
  return g;
}

// 꽃씨 사기 줄들 (상점 사기 칸 · 꽃집 계산대 같이 쓴다): 버튼은 data-buy
function goodsRows(bag, money) {
  let h = '';
  for (const g of GOODS) {
    const have = bag.get(g.item) ?? 0;
    h += `<div class="shop-row"><div class="nm">${esc(g.name)}${have ? ` <small>가방 ${have}</small>` : ''}<span class="pr">${fmtC(g.price)}</span></div>`
      + `<p class="note">${brHtml(esc(g.note), 30)}</p>`
      + `<div class="btns"><button type="button" data-buy="${g.id}" data-n="1" ${money >= g.price ? '' : 'disabled'}>사기</button>`
      + `<button type="button" data-buy="${g.id}" data-n="5" ${money >= g.price * 5 ? '' : 'disabled'}>5개</button></div></div>`;
  }
  return h;
}
// ── 꽃집 창 (꽃집 안 계산대 · 랙돌에게 X): 꽃씨 사기 · 팔기 (가방의 꽃씨를 산 값의 반에). 꽃집 Lv1 부터 ──
export function renderFlowerPanel(el, { tab = 'buy', bag, money, lv = 0, send, setTab }) {
  let h = `<h3>꽃집 Lv${lv} <small>가진 돈 <b class="shop-money">${fmtC(money)}</b></small></h3>`;
  h += `<div class="shop-tabs"><button type="button" data-tab="buy" class="${tab === 'buy' ? 'on' : ''}">사기</button><button type="button" data-tab="sell" class="${tab === 'sell' ? 'on' : ''}">팔기</button></div>`;
  if (lv < 1) h += '<p class="inv-help">꽃집이 Lv1이 되면 꽃씨를 사고팔 수 있어요.</p>';
  else if (tab === 'buy') h += goodsRows(bag, money) + '<p class="inv-help">빨강·노랑·하양 꽃씨를 팔아요.<br>다른 색은 꽃을 대각선으로 심어 교배해서 얻어요.</p>';
  else {
    const seeds = [...bag].filter(([id, n]) => n > 0 && SEED_BY_ID[id]);
    if (!seeds.length) h += '<p class="inv-help">가방에 꽃씨가 없어요.<br>교배로 얻은 색 꽃씨도 여기서 팔 수 있어요.</p>';
    for (const [id, n] of seeds) {
      const p = sellPrice(id);
      h += `<div class="shop-row"><div class="nm">${esc(FLOWER_SPECIES[SEED_BY_ID[id].species].name)} ${esc(SEED_BY_ID[id].name)} <small>×${n}</small><span class="pr">${fmtC(p)}</span></div>`
        + `<div class="btns"><button type="button" data-sell="${esc(id)}" data-n="1">1개</button>`
        + (n > 1 ? `<button type="button" data-sell="${esc(id)}" data-n="${n}">전부 (${fmtC(p * n)})</button>` : '') + '</div></div>';
    }
  }
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-tab]')) b.onclick = () => setTab(b.dataset.tab);
  for (const b of el.querySelectorAll('button[data-buy]')) b.onclick = () => send('buy', [b.dataset.buy, Number(b.dataset.n)]);
  for (const b of el.querySelectorAll('button[data-sell]')) b.onclick = () => send('sell', [b.dataset.sell, Number(b.dataset.n)]);
}
// ── 박물관 기증 창 (나비 · 로비 안내 데스크): 전시관마다 가방에 있는, 아직 기증 안 된 생물 → museumGive (shared/museum.js) ──
export function renderMuseumPanel(el, { bag, museum, lv = 0, send }) {
  const all = WING_KEYS.reduce((a, k) => a + donatedCount(museum, k), 0);
  let h = `<h3>박물관 Lv${lv} <small>기증 <b>${all} / ${museumTotal}</b></small></h3>`;
  const stg = museumStage(museum), next = toNextStage(museum);
  h += `<p class="inv-help">🏛️ <b>${MUSEUM_STAGES[stg].name}</b> · ${next ? `${next}개 더 기증하면 박물관이 커져요` : '모든 생물이 모였어요!'}</p>`;
  if (lv < 1) h += '<p class="inv-help">박물관이 Lv1이 되면 기증할 수 있어요.</p>';
  for (const k of WING_KEYS) {
    const W = WINGS[k];
    h += `<p class="inv-help"><b>${W.icon} ${W.name}</b> <small>${donatedCount(museum, k)} / ${W.list.length}</small></p>`;
    if (lv < W.lv) { h += `<p class="note">박물관이 Lv${W.lv}이 되면 열려요</p>`; continue; }
    const mine = W.list.filter((s) => (bag.get(s.id) ?? 0) > 0 && !museum?.[k]?.[s.id]);
    if (!mine.length) h += '<p class="note">가방에 새로 기증할 것이 없어요</p>';
    for (const s of mine) h += `<div class="shop-row"><div class="nm">${esc(s.name)} <small>×${bag.get(s.id)}</small></div><div class="btns"><button type="button" data-give="${esc(s.id)}">기증</button></div></div>`;
  }
  h += '<p class="inv-help">같은 생물은 반에서 한 번만 기증돼요.<br>기증한 생물은 로비 벽 문 너머 전시관에서 구경해요.</p>';
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-give]')) b.onclick = () => send('museumGive', b.dataset.give);
}
// ── 상점 창: 팔기(가방에서 모은 것) · 사기(꽃씨) ──
export function renderShopPanel(el, { tab, bag, money, own, up = [], en = {}, shopLv = 1, send, setTab }) {
  let h = `<h3>상점 Lv${shopLv} <small>가진 돈 <b class="shop-money">${fmtC(money)}</b></small></h3>`;
  h += `<div class="shop-tabs"><button type="button" data-tab="sell" class="${tab === 'sell' ? 'on' : ''}">팔기</button><button type="button" data-tab="buy" class="${tab === 'buy' ? 'on' : ''}">사기</button></div>`;
  if (tab === 'sell') {
    const all = [...bag].filter(([id, n]) => n > 0 && sellPrice(id) > 0).sort((a, b) => sellPrice(b[0]) - sellPrice(a[0]));
    const items = all.filter(([id]) => !cannotSell(id, shopLv));
    const shut = all.filter(([id]) => cannotSell(id, shopLv));
    if (!all.length && !own.some((t) => toolSell(t, up))) h += '<p class="inv-help">아직 팔 물건이 없어요.<br>과일·꽃·곤충·물고기·화석을 모아 와요!</p>';
    for (const [id, n] of items) {
      const p = sellPrice(id);
      h += `<div class="shop-row"><div class="nm">${esc(itemName(id))} <small>×${n}</small><span class="pr">${fmtC(p)}</span></div>`
        + `<div class="btns"><button type="button" data-sell="${esc(id)}" data-n="1">1개</button>`
        + (n > 1 ? `<button type="button" data-sell="${esc(id)}" data-n="${n}">전부 (${fmtC(p * n)})</button>` : '') + '</div></div>';
    }
    for (const [id, n] of shut) { // 상점 레벨이 모자라 아직 못 파는 것
      h += `<div class="shop-row owned"><div class="nm">${esc(itemName(id))} <small>×${n}</small><span class="pr">${fmtC(sellPrice(id))}</span></div>`
        + `<p class="note">${esc(cannotSell(id, shopLv))}</p></div>`;
    }
    const bulk = items.filter(([id]) => !sellAllSkip(id)); // 집 부품·가구·목재는 '모두 팔기'에서 뺀다 (모아 둔 재료를 한 번에 날리지 않게, 줄마다 따로 판다)
    if (bulk.length) h += `<button type="button" class="shop-all" data-sellall="1">모두 팔기 · ${fmtC(bulk.reduce((a, [id, n]) => a + sellPrice(id) * n, 0))}</button>`;
    const tools = own.map((t) => [t, toolSell(t, up)]).filter(([, x]) => x); // 도구·무기도 판다 (만든 값의 반)
    if (tools.length) h += '<p class="inv-help">도구·무기 <small>(팔면 강화도 사라져요. 작업대에서 다시 만들 수 있어요)</small></p>';
    for (const [t, x] of tools) {
      const nm = `${en[t] ? `+${en[t]} ` : ''}${x.name}`;
      h += `<div class="shop-row"><div class="nm">${esc(nm)}<span class="pr">${fmtC(x.price)}</span></div>`
        + `<div class="btns"><button type="button" data-selltool="${esc(t)}" data-nm="${esc(nm)}" data-pr="${x.price}">팔기</button></div></div>`;
    }
    h += `<p class="inv-help">흔한 목재와 돌멩이는 팔 수 없어요.<br>건물과 도구를 만드는 소중한 재료예요.<br>단단한 원목·고목·황금 나무와<br>반짝이는 돌·철광석·금광석은 팔 수 있어요.<br>목재·광물·집 부품·가구는 '모두 팔기'에 들어가지 않아요.</p>`;
  } else if (shopLv < BUY_LEVEL) {
    h += `<p class="inv-help">상점이 ${lvGa(BUY_LEVEL)} 되면 꽃씨를 살 수 있어요.<br>상점 표지판 앞에서 X를 눌러 함께 레벨을 올려요.</p>`;
  } else {
    h += goodsRows(bag, money);
    h += '<p class="inv-help">도구와 무기는 작업대에서 직접 만들어요.<br>다 쓴 도구·무기는 팔기 쪽에서 팔 수 있어요.</p>';
  }
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-tab]')) b.onclick = () => setTab(b.dataset.tab);
  for (const b of el.querySelectorAll('button[data-sell]')) b.onclick = () => send('sell', [b.dataset.sell, Number(b.dataset.n)]);
  for (const b of el.querySelectorAll('button[data-selltool]')) b.onclick = () => { if (confirm(`${b.dataset.nm}을(를) ${fmtC(Number(b.dataset.pr))}에 팔까요?`)) send('sellTool', b.dataset.selltool); };
  for (const b of el.querySelectorAll('button[data-buy]')) b.onclick = () => send('buy', [b.dataset.buy, Number(b.dataset.n)]);
  const allBtn = el.querySelector('button[data-sellall]');
  if (allBtn) allBtn.onclick = () => {
    // 한 번에 하나씩 보내면 서버가 너무 빠르다고 무시하므로 조금씩 띄워 보낸다
    const items = [...bag].filter(([id, n]) => n > 0 && sellPrice(id) > 0 && !cannotSell(id, shopLv) && !sellAllSkip(id));
    items.forEach(([id, n], i) => setTimeout(() => send('sell', [id, n]), i * 230));
  };
}

// 재료·값 꼬리표: 물건 이름 아래에 나란히 놓는다 (꼬리표 가운데서는 줄이 바뀌지 않음 · 가방에 모자란 재료는 빨갛게)
const costChips = (cost, price, bag) => `<div class="chips">${Object.entries(cost).map(([m, k]) => `<span class="${countMat(bag, m) < k ? 'lack' : ''}">${esc(MATS[m].name)} ${k}</span>`).join('')}${price ? `<span class="c">${fmtC(price)}</span>` : ''}</div>`;

// ── 작업대 창: 목재·돌로 몽둥이·생활 도구, 전직하면 제 직업 무기 ──
export function renderMakePanel(el, { bag, own, lv, job, pick = '', j2 = '', jq = '', js = 0, smith = 0, shop = 0, money = 0, arrows = 0, bolts = 0, bl = 0, up = [], armors = [], worn = [], send }) {
  let h = `<h3>${smith ? `작업장 Lv${smith}` : '작업대'}</h3>`;
  if (smith < 5) h += '<p class="inv-help">작업장 레벨이 오르면 만들 수 있는 것이 늘어나요.<br>작업장 표지판 앞에서 <b>X</b>를 눌러 친구들과 함께 레벨을 올려요.</p>';
  // 가방의 재료: 가진 것만 꼬리표로 보인다 (없는 재료는 제작법 쪽에서 빨갛게 보임)
  const loot = [...new Set(LOOT.map((l) => l.mat))].filter((m) => countMat(bag, m) > 0);
  // 2차 전직 무기 (j2 제작법): 진행 중인 갈래 것 · 2차 직업이 된 뒤에는 제 것만 (다 닳아 부서지면 다시 만든다)
  const j2Shown = (x) => (j2 ? x.j2 === j2 : jq === x.j2);
  // 방어구는 내 레벨로 열린 등급과 바로 다음 등급까지만 보인다 (아직 먼 등급은 숨김)
  const armorTop = Math.min(...RECIPES.filter((x) => x.armor && x.minLv > lv).map((x) => x.minLv), Infinity);
  const armorShown = (x) => !x.armor || x.minLv <= armorTop;
  const j2Mats = RECIPES.filter((x) => (x.j2 && j2Shown(x)) || (x.armor && x.minLv <= lv)).flatMap((x) => Object.keys(x.cost)).filter((m) => !LOOT.some((l) => l.mat === m)); // 숲·늪 목재·돌도 보이게 (2차 무기·열린 방어구 재료)
  const mats = [...new Set(['oak', 'pine', 'birch', 'peachwood', 'maple', 'branch', 'hardwood', 'graystone', 'redstone', 'darkstone', 'flint', 'shinystone', ...j2Mats, ...loot])].filter((m) => countMat(bag, m) > 0).map((m) => `<span>${esc(MATS[m].name)} ${countMat(bag, m)}</span>`).join('');
  h += `<p class="inv-label">가방에 든 재료</p><div class="chips have">${mats || '<span>아직 없어요</span>'}${shop ? `<span class="c">${fmtC(money)}</span>` : ''}</div>`;
  if (worn.length) h += '<p class="inv-help">닳은 도구는 작업장 옆 <b>제련소</b> 제련대에서 고쳐요.</p>';
  // 작업장 레벨 순서로 (지금 만들 수 있는 것이 위에)
  // 나무 직업 무기는 전직 퀘스트가 열려 직업을 골라야(Lv JOB_LEVEL, pick) 그 직업 것만 보이고, 전직한 뒤에는 제 직업 것만 보인다. 돌 무기도 그 직업으로 전직해야 제 직업 것만 보인다
  // 화살처럼 다른 도구가 있어야 하는 것(needs)은 그 도구(나무 활)를 가져야 보인다
  // 가방은 지금 가진 Lv 와 바로 다음 Lv 만 (앞 Lv 를 만들어야 다음 Lv 가 보인다)
  const shown = (x) => (!x.bag || (x.bag >= bl && x.bag <= bl + 1)) && (!x.job || (job ? x.job === job : lv >= JOB_LEVEL && x.job === pick))
    && (!x.forJob || (job && x.forJob === job)) && (!x.needs || own.includes(x.needs)) && (!x.j2 || j2Shown(x)) && armorShown(x);
  // 종류별로 묶어 보인다: 무기 → 화살·볼트 → 생활 도구 → 방어구 → 가방
  // 묶음 안에서는 제작법 목록 순서, 돌·곰발톱으로 바꾸는 것(up)은 바꾸기 전 도구 바로 뒤에 (나무 도끼 → 돌 도끼)
  const kindOf = (x) => (x.armor ? 3 : x.bag ? 4 : x.item ? 1 : (x.id === 'club' || x.job || x.forJob || x.j2 || x.up === 'zap') ? 0 : 2);
  const KIND_NAME = ['무기', '화살·볼트', '생활 도구', '방어구', '가방'];
  const rankOf = (x) => { const i = x.up ? RECIPES.findIndex((b) => b.tool === x.up) : -1; return i >= 0 ? i + 0.5 : RECIPES.indexOf(x); };
  let kindNow = -1;
  for (const r of [...RECIPES].sort((x, y) => kindOf(x) - kindOf(y) || rankOf(x) - rankOf(y)).filter(shown)) {
    if (kindOf(r) !== kindNow) { kindNow = kindOf(r); h += `<p class="inv-label">${KIND_NAME[kindNow]}</p>`; }
    const owned = own.includes(r.tool) || (r.bag && bl >= r.bag) || (r.up && up.includes(r.up)) || (r.armor && armors.includes(r.armor));
    const better = r.tool && up.includes(r.tool); // 나무 도구인데 이미 돌로 바꿨다
    const price = makePrice(r, shop);
    const why = cannotMake(r, { bag, own, lv, job, smith, shop, money, bl, up, j2, jq, js, armors }) || (r.item === 'bolts' && bolts + r.n > BOLTS.max ? `볼트통이 꽉 찼어요 (${bolts}/${BOLTS.max}). 볼트를 쓰고 다시 만들어요` : '') || (r.item === 'arrows' && arrows + r.n > ARROW.max ? `화살통이 꽉 찼어요 (${arrows}/${ARROW.max}). 화살을 쓰고 다시 만들어요` : '');
    // 아직 열리지 않은 것 (작업장 레벨이나 내 레벨이 모자람): 이름과 잠금 표시만 보이고 설명·재료·값은 숨긴다
    const locked = !owned && ((r.lv ?? 0) > smith || (r.minLv && lv < r.minLv) || (r.up && lv < (STONE_UP[r.up]?.lv ?? 0)) || (r.job && lv < JOB_LEVEL) || (r.j2 && !j2 && !job2MakeStep(r, jq, js)));
    if (locked) { h += `<div class="shop-row owned"><div class="nm">🔒 ${esc(r.name)}</div>${why ? `<p class="note">${esc(why)}</p>` : ''}</div>`; continue; }
    h += `<div class="shop-row${owned ? ' owned' : ''}"><div class="nm">${esc(r.name)}</div>${costChips(r.cost, price, bag)}`
      + `<p class="note">${brHtml(esc(r.note), 30)}</p>`
      + (owned ? '<p class="note ok">✔ 가지고 있어요</p>'
        : `<div class="btns"><button type="button" data-make="${r.id}" ${why ? 'disabled' : ''}>만들기</button>${why && why !== LACK ? `<span class="note">${esc(why)}</span>` : ''}</div>`)
      + '</div>';
  }
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-make]')) b.onclick = () => send('make', b.dataset.make);
}

// ── 제련대 창 (제련소 앞): 닳은 무기·도구 고치기 · 무기·방어구 강화 (shared/forge.js) ──
// worn: [도구 이름, 남은 횟수, 새것 횟수] (닳은 것) · en: { id: 강화 수치 }
export function renderForgePanel(el, { bag, own, up = [], armors = [], worn = [], en = {}, forge = 0, shop = 0, money = 0, send }) {
  const cap = enhCap(forge);
  let h = `<h3>제련소 Lv${forge} <small>고치고 강화해요 · 강화 +${cap}까지</small></h3>`;
  const ores = ['ironore', 'goldore'].map((m) => `<span>${esc(MATS[m].name)} ${countMat(bag, m)}</span>`).join('');
  h += `<p class="inv-label">가방에 든 광석</p><div class="chips have">${ores}${shop ? `<span class="c">${fmtC(money)}</span>` : ''}</div>`;
  // 닳은 도구 고치기: 많이 닳을수록 재료·값이 많이 든다 (다 닳으면 만든 것의 반)
  const fix = worn.map(([t, left, max]) => [t, left, max, repairRecipe(t, up, left)]).filter(([, , , r]) => r);
  if (fix.length) {
    h += '<p class="inv-label">닳은 도구 고치기</p>';
    for (const [t, left, max, r] of fix) {
      const why = cannotRepair(t, left, { bag, own, shop, money, up });
      h += `<div class="shop-row"><div class="nm">${esc(r.name)} <small>${left}/${max}</small></div>${costChips(r.cost, makePrice(r, shop), bag)}`
        + `<div class="btns"><button type="button" data-repair="${esc(t)}" data-left="${left}" ${why ? 'disabled' : ''}>고치기</button>${why && why !== LACK ? `<span class="note">${esc(why)}</span>` : ''}</div></div>`;
    }
  }
  // 강화: 가진 무기 → 가진 방어구
  const list = [...own.filter((t) => enhKind(t) === 'weapon'), ...armors];
  h += '<p class="inv-label">무기·방어구 강화</p>';
  if (!list.length) h += '<p class="inv-help">강화할 무기나 방어구가 없어요.<br>작업장 작업대에서 먼저 만들어요.</p>';
  for (const id of list) {
    const n = en[id] ?? 0;
    const top = n >= ENH_MAX;
    const c = top ? null : enhCost(id, n, up);
    const why = cannotEnhance(id, { own, armors, up, en, forge, shop, bag, money });
    h += `<div class="shop-row${top ? ' owned' : ''}"><div class="nm">${n ? `<b>+${n}</b> ` : ''}${esc(enhName(id, up))} <small>한 단계: ${esc(enhStep(id, up))}</small></div>`
      + (top ? `<p class="note ok">✔ +${ENH_MAX} 다 강화했어요</p>`
        : `${costChips(c.cost, makePrice(c, shop), bag)}<p class="note">+${n} → +${n + 1} · ${esc(enhOdds(n))}</p>`
        + `<div class="btns"><button type="button" data-enh="${esc(id)}" ${why ? 'disabled' : ''}>강화</button>${why && why !== LACK ? `<span class="note">${esc(why)}</span>` : ''}</div>`)
      + '</div>';
  }
  h += `<p class="inv-help">철광석·금광석은 곡괭이로 바위를 찍으면 가끔 나와요.<br>+${ENH_DROP}부터는 실패하면 한 단계 내려가고, 드물게 부서져요.<br>부서진 것은 작업대에서 다시 만들어요.</p>`;
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-repair]')) b.onclick = () => send('repair', [b.dataset.repair, Number(b.dataset.left)]);
  for (const b of el.querySelectorAll('button[data-enh]')) b.onclick = () => send('enhance', b.dataset.enh);
}

// ── 약제대 창 (약제소 안 계산대): 과일·꽃·버섯·몬스터 재료로 회복 물약 (shared/shop.js POTIONS) ──
export function renderPharmPanel(el, { bag, lv = 0, shop = 0, money = 0, send }) {
  let h = `<h3>약제소 Lv${lv} <small>재료를 달여 회복 물약을 만들어요</small></h3>`;
  if (lv < 10) h += '<p class="inv-help">약제소 레벨이 오르면 만들 수 있는 물약이 늘어나요.<br>약제소 표지판 앞에서 <b>X</b>를 눌러 친구들과 함께 레벨을 올려요.</p>';
  for (const r of POTIONS) {
    if (r.lv > lv + 1) continue; // 다음 레벨 것까지만 (잠금으로) 보여 준다
    const have = bag.get(r.id) ?? 0;
    const why = cannotMake(r, { bag, own: [], lv: 0, smith: lv, shop, money });
    if (r.lv > lv) { h += `<div class="shop-row owned"><div class="nm">🔒 ${esc(r.name)}</div><p class="note">${esc(why)}</p></div>`; continue; }
    const price = makePrice(r, shop);
    h += `<div class="shop-row"><div class="nm"><span style="color:${r.color}">●</span> ${esc(r.name)}${have ? ` <small>가방 ${have}</small>` : ''}</div>${costChips(r.cost, price, bag)}`
      + `<p class="note">${brHtml(esc(r.note), 30)}</p>`
      + `<div class="btns"><button type="button" data-make="${r.id}" ${why ? 'disabled' : ''}>달이기</button>${why && why !== LACK ? `<span class="note">${esc(why)}</span>` : ''}</div></div>`;
  }
  h += '<p class="inv-help">과일은 과일나무를 흔들어서, 꽃은 G로 꺾어서 얻어요.<br>버섯·도토리는 깊은 숲에서 나와요.</p>';
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-make]')) b.onclick = () => send('make', b.dataset.make);
}

// go: 길 안내가 가리킬 곳 (글자 또는 c 를 받아 글자를 돌려주는 함수, null 이면 가리키지 않음 · 글자의 뜻은 main.js guidePlace)
// ── 튜토리얼: 마을 생활의 기초 조작을 하나씩 (모두 Lv1). done(c): 이 단계를 했는지 (c = { bag, money, own, dex, lv, job, j2, dc: 던전 클리어 기록, skills: 배운 스킬 id, flags, shopLv, smithLv, hallLv: 상점·작업장·마을회관 건물 레벨, workLv: 가구 공방 레벨, storeLv: 마을 창고 레벨, hasDoor: 내 집(텐트)을 쳤다, hasKit: 텐트 키트를 들고 있다, houseLv: 내 집 단계 (0 텐트), debt: 집 빚, furnN: 집 안(1층)에 놓은 가구 수, yardN: 마당 꾸밈 수 }) ──
const hasItem = (bag, test) => [...bag].some(([id, n]) => n > 0 && test(id));
// 사냥할 곳: 들판은 포탈에서 멀어질수록 몬스터 레벨이 높다 (shared/world.js FIELD_MONSTERS) · Lv20 부터는 깊은 숲·안개 늪 (Lv20~40)
export const huntAt = (lv, far = true) => (lv > 21 && !far ? '들판 던전 <b>애기곰의 숲길 매우 어려움</b>(깨면 깊은 숲·안개 늪이 열려요)이나 들판 <b>북쪽 끝</b>' : lv <= 3 ? '들판 포탈 가까운 <b>입구 풀밭</b>' : lv <= 7 ? '들판 <b>안쪽</b>(입구 풀밭 너머)' : lv <= 12 ? '들판 <b>가운데</b>' : lv <= 16 ? '들판 <b>북쪽</b>' : lv <= 21 ? '들판 <b>북쪽 끝</b>' : '<b>깊은 숲</b>이나 <b>안개 늪</b>(안쪽일수록 세요)');
// blocked(c): 건물이 덜 지어져 지금은 할 수 없는 까닭 ('' = 할 수 있음). 저절로 넘기지 않고 카드에 까닭을 보여 주며 '나중에 할래요'로 넘길 수 있게 한다 (cardOf · mainAdvance)
// 예전에는 done 이 바로 참이 되어, 건물이 늦은 반은 장이 통째로 경험치만 받고 지나갔다 (2장 '나만의 집' 등)
const needSmith = (id) => (c) => (smithOk(c, id) ? '' : `<b>작업장</b>이 <b>${lvGa(RECIPES.find((r) => r.id === id)?.lv)}</b> 되어야 만들 수 있어요.<br>작업장 표지판에 재료를 내 함께 올려요.`);
const needWork = (c) => (c.workLv >= 1 ? '' : '<b>가구 공방</b>이 지어져야 할 수 있어요.<br>광장 서쪽 가구 공방 표지판에 재료를 내 함께 지어요.');
const needHall = (c) => (c.hallLv >= 1 ? '' : '<b>마을회관</b>이 지어져야 할 수 있어요.<br>마을회관 표지판에 재료를 내 함께 지어요.');
const smithOk = (c, id) => c.smithLv >= (RECIPES.find((r) => r.id === id)?.lv ?? 0); // 그 물건을 만들 만큼 작업장이 지어졌다 (아니면 그 단계는 넘어간다)
const bagStep = (bag, icon, tip) => { const r = RECIPES.find((x) => x.bag === bag); return { icon, title: `${r.name} 만들기`, go: 'workbench',
  text: `작업대에서 <b>${r.name}</b>을 만들어요.<br>가방 칸이 늘어 재료를 더 많이 들 수 있어요.<br>가방은 <b>Lv1부터 차례로</b> 만들어요.<br>${tip}`,
  done: (c) => c.bl >= bag, blocked: needSmith(r.id) }; };
// 방어구 단계: 그 등급(또는 더 높은 등급) 방어구를 입었나. set 이면 세 부위 모두 · 아니면 하나라도
// 재료를 모으는 데 시간이 걸리니 '나중에 할래요'로 넘길 수 있다 (작업장이 덜 지어졌으면 저절로 넘어간다)
const ARMOR_ORDER = Object.keys(ARMOR_TIERS);
const armorStep = (tier, icon, set, tip, ack = `armorAck_${tier}`) => { // ack: 같은 등급의 하나·세트 단계를 따로 넘기게
  const t = ARMOR_TIERS[tier];
  const names = ARMORS.filter((a) => a.tier === tier).map((a) => a.name).join(' · ');
  const atLeast = (id) => ARMOR_ORDER.indexOf(ARMOR_BY_ID[id].tier) >= ARMOR_ORDER.indexOf(tier);
  return { icon, title: set ? `${t.name} 방어구 세트 갖추기` : `${t.name} 방어구 입기`, go: 'workbench',
    text: `작업대에서 <b>${t.name} 방어구</b>(Lv ${t.minLv}부터)를 ${set ? '<b>세 부위 모두</b>' : '<b>하나</b>'} 만들어 입어요. 만들면 바로 입어요.<br>${names}<br>${tip}`
      + (set ? `<br>세 부위를 모두 입으면 세트 효과: ${armorText(t.set)}` : ''),
    done: (c) => (set ? Object.keys(ARMOR_SLOTS).every((sl) => c.worn.some((id) => ARMOR_BY_ID[id].slot === sl && atLeast(id))) : c.worn.some(atLeast)), blocked: needSmith(ARMORS.find((a) => a.tier === tier).id),
    ack, ackText: '나중에 할래요' };
};
const CLUB_PRICE = RECIPES.find((r) => r.id === 'club').price;
const eulOf = (name) => { const c = name.charCodeAt(name.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 ? '을' : '를'; }; // 받침 있으면 을, 없으면 를 (늑대 우두머리를)
export const TUT = [
  { icon: '⌨️', title: '기본 조작키 익히기', go: null, // 2026-12-17 맨 앞에 넣음 (shared/world.js TUT_VER 1)
    text: '<b>← ↑ → ↓</b> 방향키로 걸어요. 두 번 톡톡 누르면 달려요.<br>'
      + '<b>C</b> 점프 · <b>Space</b> 구르기 · <b>Z</b> 공격<br>'
      + '<b>X</b> 흔들기·줍기·문 열기 · <b>Enter</b> 말하기<br>'
      + '<b>I</b> 가방 · <b>J</b> 퀘스트 · <b>M</b> 큰 지도<br>'
      + '키는 메뉴의 <b>키 설정</b>에서 바꿀 수 있어요. 다 읽었으면 <b>알았어요</b>를 눌러요.',
    done: () => false, ack: 'keysAck' },
  { icon: '🌳', title: '나무 흔들기', go: 'tree',
    text: '먼저 나무 가까이 가 볼까요?<br>나무에 딱 붙어서 <b>X</b> 키를 누르면 나무가 흔들려요. 땅에 떨어진 <b>목재</b>도 <b>X</b>로 주워요.',
    done: (c) => hasItem(c.bag, (id) => WOOD_BY_ID[id]) || c.own.length > 0 },
  { icon: '🏗️', title: '작업장 함께 짓기', go: 'sign:smithy',
    text: '<b>동쪽 큰길</b> <b>작업장 표지판</b> 앞에서 <b>X</b>를 누르고 <b>목재</b>를 내요.<br>함께 다 지으면 <b>작업대</b>가 생겨요.<br>도끼·곡괭이를 만들 <b>목재 7개</b>도 더 모아 둬요.',
    done: (c) => c.smithLv >= 1 || c.own.includes('axe') },
  { icon: '🪓', title: '나무 도끼 만들기', go: 'workbench',
    text: '<b>작업대</b> 앞에서 <b>X</b>를 누르고 <b>나무 도끼</b>를 만들어요.',
    done: (c) => c.own.includes('axe') },
  { icon: '⛏️', title: '나무 곡괭이 만들기', go: 'workbench',
    text: '작업대에서 <b>나무 곡괭이</b>도 만들어요. 바위를 캐는 도구예요.',
    done: (c) => c.own.includes('pickaxe') },
  { icon: '🌲', title: '나무 베기', go: 'tree',
    text: '<b>T</b> 키로 도끼를 손에 들어요.<br>나무 앞에 서서 <b>G</b> 키로 쿵쿵 찍어 봐요.',
    done: (c) => c.flags.chopped },
  { icon: '🪨', title: '바위 캐기', go: 'rock',
    text: '<b>T</b> 키로 곡괭이로 바꿔 들어요.<br>바위 앞에서 <b>G</b> 키로 찍으면 <b>돌멩이</b>가 나와요. 떨어진 돌멩이는 <b>X</b>로 주워요.',
    done: (c) => c.flags.mined }, // 돌멩이를 가졌는지로 보면 고양이가 준 돌로도 넘어간다
  { icon: '🏛️', title: '마을회관 함께 짓기', go: 'sign:townhall',
    text: '<b>남쪽 큰길</b> <b>마을회관 표지판</b> 앞에서 <b>X</b>를 누르고 <b>참나무 목재</b>·<b>소나무 목재</b>·<b>회색 돌멩이</b> 중 하나를 내요.<br>참나무는 잎이 둥근 나무, 소나무는 뾰족한 나무예요.<br>몽둥이를 만들 <b>참나무 목재 4개·회색 돌멩이 2개</b>는 남겨 둬요.',
    done: (c) => c.flags.hall || c.hallLv >= 1 },
  { icon: '🏪', title: '상점 짓기', go: 'sign:shop',
    text: '<b>서쪽</b>의 <b>상점 표지판</b>에도 재료를 내 봐요.<br>건물은 마을회관 레벨만큼 높일 수 있어요.',
    done: (c) => c.flags.gaveShop || c.shopLv >= 1 || c.hallLv < 1 }, // 상점에 낸 것만 센다 (작업장에 낸 것으로 넘어가지 않게) · 마을회관이 아직 Lv1 이 아니면 상점에 낼 수 없으니 넘어간다
  { icon: '🏏', title: '몽둥이 만들기', go: (c) => (c.shopLv >= 1 && c.money < CLUB_PRICE ? 'counter' : 'workbench'), // 돈이 모자라면 먼저 상점으로
    text: `작업장이 <b>Lv1</b>이 되면 작업대에서 <b>나무 몽둥이</b>(참나무 목재 4 · 회색 돌멩이 2)를 만들어요.<br>상점이 지어진 뒤에는 <b>${CLUB_PRICE} C</b>도 들어요.<br>돈이 없으면 과일을 주워 <b>서쪽 상점 계산대</b>에서 팔아요.`,
    done: (c) => c.own.includes('club') || c.smithLv < 1 }, // 작업장이 아직 Lv1 이 아니면 넘어간다
  { icon: '⚔️', title: '첫 사냥', go: 'monster',
    text: '몽둥이는 만들면 저절로 손에 들어요 (무기 바꾸기는 메뉴 → <b>장비</b>).<br>마을 남쪽 <b>포탈</b>로 들판에 가서 몬스터에게 <b>Z</b>로 공격해요.',
    done: (c) => c.flags.hunted },
  { icon: '🛒', title: '상점에 팔기', go: 'counter',
    text: `<b>서쪽 큰길</b>의 <b>상점</b>에 들어가 <b>무인 계산대</b> 앞에서 <b>X</b>를 눌러요.<br>과일이나 꽃을 팔면 ${MONEY}를 벌 수 있어요.`,
    done: (c) => c.money > 0 || c.shopLv < 1 }, // 상점이 아직 Lv1 이 아니면 넘어가고, 지은 뒤에 팔면 된다
  { icon: '📦', title: '마을 창고 쓰기', go: (c) => (c.storeLv >= 1 ? 'store' : 'townBench'),
    text: '<b>광장 북서쪽</b>의 <b>마을 창고</b> 앞에서 <b>X</b>를 눌러 물건을 넣고 꺼내요.<br>반 모두가 함께 써요!<br>'
      + '창고가 없으면 <b>마을회관 안 꾸미기 창구</b>에서 열 수 있어요.',
    done: (c) => c.flags.store || c.hallLv < 1, ack: 'storeAck', ackText: '나중에 할래요', ackIf: (c) => c.storeLv < 1 }, // 창고는 한 학생이 재료를 내야 열려서, 아무도 안 열었으면 넘길 수 있게 // 마을회관이 아직 Lv1 이 아니면 (창고를 열 수 없으면) 넘어간다
  { icon: '📜', title: '퀘스트 창 열어 보기', go: null,
    text: '<b>J</b> 키를 누르면 <b>퀘스트 창</b>이 열려요.<br>'
      + '무엇을 할지 모를 때는 <b>메인 퀘스트</b>를 따라가요!',
    done: (c) => c.flags.questWin },
];
if (TUT.length !== TUT_STEPS) console.warn(`튜토리얼 단계 수(${TUT.length})가 shared/world.js 의 TUT_STEPS(${TUT_STEPS})와 달라요`);

// ── 메인 퀘스트: 튜토리얼 다음 큰 줄기. 장마다 열리는 레벨(shared/world.js MAIN_QUEST)이 있어, 한 장을 마치면 다음 장 레벨까지 사냥하며 기다린다 ──
// Lv10 장은 1차 전직, Lv30 장은 2차 전직을 마쳐야 열린다 (전직 퀘스트·스킬 퀘스트는 퀘스트 창에 따로)
// 장: { icon, title, intro: 열릴 때 한 줄, steps: [{ icon, title, text, go, done(c), ack? }] }
const dgName = (k, d) => `${DUNGEONS[k].name} ${DG_DIFFS[d].name}`;
const dgStep = (k, d, tip, ack) => ({ icon: DUNGEONS[k].icon, title: `${DUNGEONS[k].name} ${DG_DIFFS[d].name} 깨기`, go: `dgGate:${k}`,
  text: `<b>${dgName(k, d)}</b>(Lv ${dgEntryLv(k, d)}부터)에 들어가 맨 안쪽 보스 <b>${DUNGEONS[k].bossName}</b>을 쓰러뜨려요.<br>${tip}`,
  done: (c) => DG_DIFFS.slice(d).some((_, i) => dgCleared(c.dc, k, d + i)), ack, ackText: ack ? '나중에 할래요' : undefined });
const bossStep = (b, where, tip) => ({ icon: '👑', title: `필드보스 ${MONSTERS[b.kind].name}`, go: `boss:${b.id}`,
  text: `${where}에 잠든 <b>Lv ${b.lv} 필드보스 ${MONSTERS[b.kind].name}</b>${eulOf(MONSTERS[b.kind].name)} 친구들과 함께 쓰러뜨려요.<br>${tip}`,
  done: (c) => c.flags[`boss_${b.kind}`], ack: `bossAck_${b.kind}`, ackText: '나중에 할래요' });
// 생활 단계 (2026-12-17 판 4): 예전 '다른 생활도 해 보기' 한 단계를 채집·도구마다 하나씩 나눴다
// 꽃·화석·버섯은 가방으로 가서 도감에 안 쌓이니, 이 탭에서 해 본 것(flags)이나 지금 가방에 든 것으로 본다
const FISH_IDS = new Set(FISH.map((f) => f.id));
const BUG_IDS = new Set(BUGS.map((b) => b.id));
const dexHas = (c, ids) => [...c.dex].some(([id, n]) => n > 0 && ids.has(id));
const toolGo = (tool, then) => (c) => (c.own.includes(tool) ? then : 'workbench'); // 도구가 없으면 작업대로, 있으면 쓸 곳으로
const lifeStep = (tool, icon, title, text, done, then = null) => ({ icon, title, go: toolGo(tool, then), text, done, blocked: (c) => (c.own.includes(tool) ? '' : needSmith(tool)(c)) });
export const MAIN = [
  { icon: '👥', title: '함께하는 마을 생활', intro: '친구와 함께하고, 마을의 여러 생활도 하나씩 해 봐요.', steps: [
    // 파티: 혼자 들판에 있으면 할 수 없으니 '나중에 할래요'로 넘길 수 있다
    { icon: '👥', title: '친구와 파티 맺기', go: 'friend',
      text: '① <b>메뉴 → 파티 → 파티 만들기</b>를 눌러 <b>파티장</b>이 돼요.<br>'
        + '② 친구 바로 옆에서 <b>P</b>를 누르면 초대해요. 친구가 부르면 오른쪽 창에서 <b>좋아요</b>를 눌러요.<br>'
        + '함께 사냥하면 <b>경험치</b>와 <b>재료</b>가 더 많이 나와요!',
      done: (c) => c.flags.party, ack: 'partyAck', ackText: '나중에 할래요' },
    { icon: '🌼', title: '맨손으로 꽃 꺾기', go: 'flower',
      text: '<b>채집</b>은 도구 없이 맨손으로 해요.<br>들꽃 바로 앞에서 <b>G</b>를 누르면 꽃을 꺾어 가방에 넣어요.<br>꺾은 꽃은 상점에 팔거나, 삽으로 판 구덩이에 심을 수 있어요.',
      done: (c) => c.flags.flower || hasItem(c.bag, (id) => FLOWER_BY_ID[id]) },
    lifeStep('shovel', '🦴', '삽으로 화석 캐기',
      '작업대에서 <b>나무 삽</b>(Lv 2부터)을 만들어요.<br>땅에 난 <b>콩 모양 자국</b> 위에서 <b>G</b>를 누르면 땅을 파서 <b>화석</b>이 나와요.<br>귀한 화석일수록 경험치를 많이 받아요.',
      (c) => c.flags.fossil || hasItem(c.bag, (id) => FOSSIL_BY_ID[id]), 'fossil'),
    lifeStep('net', '🦋', '잠자리채로 곤충 잡기',
      '작업대에서 <b>나무 잠자리채</b>(Lv 3부터)를 만들어요. 재료 <b>날개콩 솜털</b>은 들판 몬스터에게서 나와요.<br>꽃밭·나무 둘레를 나는 곤충 가까이에서 <b>G</b>로 휘둘러 잡아요. 잡은 곤충은 <b>B</b> 도감에 쌓여요.',
      (c) => dexHas(c, BUG_IDS), 'flower'),
    lifeStep('slingshot', '🎯', '새총 만들기',
      '작업대에서 <b>나무 새총</b>을 만들어요.<br>가끔 하늘에 <b>선물 풍선</b>이 지나가요. <b>G</b>를 꾹 눌러 겨누고 떼면 쏴서 선물 상자를 떨어뜨려요!',
      (c) => c.own.includes('slingshot')),
    lifeStep('can', '🚿', '물뿌리개 만들기',
      '작업대에서 <b>나무 물뿌리개</b>를 만들어요.<br>심은 꽃 앞에서 <b>G</b>를 누르면 물을 줘요. 하루에 한 번 물을 주면 꽃이 한 단계씩 자라요.',
      (c) => c.own.includes('can')),
    armorStep('wood', '🦺', false, '<b>I</b> 가방 창 위쪽 <b>방어구 칸</b>에서 입고 벗어요. 방어력이 오르고 갑옷은 최대 체력도 올려 줘요.'),
  ] },
  { icon: '🏠', title: '나만의 집', intro: '물고기도 낚고, 마을에 내 텐트를 쳐 봐요.', steps: [
    lifeStep('rod', '🎣', '낚싯대로 물고기 낚기',
      '작업대에서 <b>나무 낚싯대</b>(Lv 4부터)를 만들어요. 재료 <b>볼펜 용수철</b>은 들판 몬스터에게서 나와요.<br>강이나 연못 가에서 <b>G</b>로 낚싯줄을 던지고, 찌가 쑥 들어가면 다시 <b>G</b>로 낚아채요.<br>낚은 물고기는 <b>B</b> 도감에 쌓여요.',
      (c) => dexHas(c, FISH_IDS)),
    { icon: '⛺', title: '텐트 키트 받기', go: 'homeDesk',
      text: '<b>마을회관</b>에 들어가 안쪽 <b>창구 1</b>에서 담당 고양이 <b>먼치킨</b>에게 <b>G</b>로 말을 걸어요. 먼치킨이 자리에 없으면 창구 앞에서 <b>X</b>를 눌러요.<br><b>텐트 키트</b>를 공짜로 받을 수 있어요.',
      done: (c) => c.hasDoor || c.hasKit, blocked: needHall },
    { icon: '🏕️', title: '텐트 치기', go: 'cabin',
      text: '키트를 들고 <b>주택 마을</b>(광장 서쪽 길가의 집 구역)으로 가요. <b>구역 하나에 텐트 하나</b>, 친구 집이 없는 빈 구역에 쳐요.<br>'
        + '집을 세울 쪽을 바라보면 땅에 네모가 보여요. <b>초록</b>이면 <b>X</b>로 텐트를 쳐요!',
      done: (c) => c.hasDoor, blocked: needHall },
    { icon: '🚪', title: '우리 집 들어가기', go: 'myDoor',
      text: '텐트 <b>문 앞</b>에서 <b>X</b>를 누르면 안으로 들어가요. 나올 때도 문 앞에서 <b>X</b>를 눌러요.<br>텐트를 치면 퀘스트 창에 <b>집 꾸미기 퀘스트</b>도 열려요.',
      done: (c) => c.flags.homeIn, blocked: (c) => needHall(c) || (c.hasDoor ? '' : '먼저 텐트를 쳐야 들어갈 수 있어요.') },
    // 2026-12-19: 일반 집은 Lv10 부터라 2장은 텐트 안에서 할 수 있는 꾸미기로 (shared/world.js 판 8)
    { icon: '🔨', title: '가구 공방에서 가구 만들기', go: 'furnBench',
      text: '<b>가구 공방</b> 안 <b>공방 작업대</b> 앞에서 <b>X</b>를 눌러요.<br><b>의자</b>·<b>상자</b>·<b>그루터기 의자</b>처럼 나무로 만드는 가구부터 만들어 봐요. 나무는 도끼로 베어 모아요.',
      done: (c) => c.furnN > 0 || c.yardN > 0 || hasItem(c.bag, (id) => houseItem(id)?.furn && !houseItem(id).def.skin), blocked: needWork },
    { icon: '🪑', title: '텐트에 가구 3개 놓기', go: 'myDoor',
      text: '텐트 안에 들어가 <b>F</b>를 누르면 <b>꾸미기 창</b>이 열려요.<br>가방의 가구를 고르고 바닥 칸을 누르면 놓여요. 놓은 가구를 누르면 다시 가방으로 들어와요.<br>텐트는 흙바닥에 천 벽이라 벽지·바닥은 못 발라요. 일반 집이 되면 발라요!',
      done: (c) => c.furnN >= 3, blocked: (c) => (c.hasDoor ? '' : '먼저 텐트를 쳐야 가구를 놓을 수 있어요.') },
    { icon: '🚧', title: '마당 꾸밈 놓기', go: 'cabin',
      text: '공방 작업대에서 <b>울타리</b>·<b>디딤돌</b>·<b>장작더미</b> 같은 <b>마당 꾸밈</b>을 만들어요.<br>텐트 밖 <b>내 구역</b> 안에서 <b>X</b>를 누르면 마당에 놓을 수 있어요.',
      done: (c) => c.yardN >= 1, blocked: (c) => needWork(c) || (c.hasDoor ? '' : '먼저 텐트를 쳐야 마당을 꾸밀 수 있어요.') },
    bagStep(3, '👜', '재료는 나무·바위와 들판 몬스터에게서 모아요.'),
  ] },
  { icon: '🐻', title: '첫 던전', intro: '들판 안쪽 던전 포탈에 애기곰이 살아요.', steps: [
    dgStep(0, 0, '구역의 몬스터를 다 잡으면 <b>가시덤불 문</b>이 열려요. 보스를 쓰러뜨리면 <b>보상 상자</b>가 나와요.<br>파티 친구와 함께 가면 훨씬 쉬워요!'),
    bagStep(4, '🧳', '깃털·고양이 털뭉치 같은 몬스터 부산물이 들어가요.'),
  ] },
  { icon: '🌟', title: '새 직업으로', intro: '이제 직업의 힘으로 더 멀리 가 봐요.', steps: [
    // 넓히기는 돈 없이 된다 (대출금이 빚이 됨). 집을 접고 키트를 든 이사 중이면 넓힐 수 없다
    // 2026-12-19: 일반 집은 Lv 10 부터 (HOUSE_NEED_LV) 라 2장에서 이 장(Lv10) 맨 앞으로 옮겼다 (shared/world.js 판 7)
    { icon: '🏡', title: '일반 집으로 넓히기', go: 'homeDesk',
      text: `<b>Lv ${HOUSE_NEED_LV[1]}</b>이 되어 이제 텐트를 넓힐 수 있어요! <b>마을회관 창구 1</b>의 먼치킨에게 가서 <b>일반 집으로 넓히기</b>를 눌러요.<br>돈이 없어도 넓힐 수 있어요. 대신 <b>대출금 ${LOANS[1].toLocaleString()} C</b>가 빚이 돼요.<br>`
        + '빚은 같은 창구에서 조금씩 갚아요. <b>다 갚아야</b> 다음 단계로 또 넓힐 수 있어요. 위 단계일수록 대출금도 필요한 레벨도 높아져요.',
      done: (c) => c.houseLv >= 1, blocked: (c) => needHall(c) || (c.hasDoor ? '' : '먼저 텐트를 쳐야 넓힐 수 있어요.') },
    { icon: '🪨', title: '돌 생활 도구 만들기', go: 'workbench',
      text: `작업대에서 <b>돌 도끼</b>·<b>돌 곡괭이</b>·<b>돌 삽</b>을 만들어요. 더 튼튼하고 좋은 재료가 잘 나와요.<br>부싯돌은 들판의 <b>푸른 바위</b>에서 캐요.`,
      done: (c) => ['axe', 'pickaxe', 'shovel'].some((t) => c.up.includes(t)), blocked: needSmith('stoneAxe') },
    // 제련소(늘 열린 공사)가 아직이면 까닭을 보여 주고 '나중에 할래요'로 넘길 수 있다. 무엇이든 +1 이 되면 끝 (방어구도 된다)
    { icon: '⚒️', title: '제련소에서 무기 강화하기', go: 'forge',
      text: '<b>작업장 동쪽</b> <b>제련소</b>의 <b>제련대</b>에서 <b>X</b>를 누르고 직업 무기를 <b>+1</b> 강화해요. 강화할수록 공격력이 올라요!<br>'
        + '재료 <b>철광석</b>은 곡괭이로 바위를 캐면 가끔 나와요. 닳은 무기도 제련대에서 고쳐요.<br>'
        + '<b>+5</b>부터는 실패하면 한 단계 내려가거나 드물게 부서지니 조심해요.',
      done: (c) => Object.values(c.en ?? {}).some((n) => n >= 1),
      blocked: (c) => (c.forgeLv >= 1 ? '' : '<b>제련소</b>가 지어져야 할 수 있어요.<br>작업장 동쪽 제련소 표지판에 재료를 내 함께 지어요.'),
      ack: 'enhAck', ackText: '나중에 할래요' },
    bagStep(5, '🎒', '지우개 조각은 들판의 반쪽이, 크레파스 가루는 끄레용 무리에게서 나와요.'),
    armorStep('field', '🪶', true, '재료는 들판 몬스터(연필심·지우개·털뭉치·용수철·깃털·크레파스)와 단풍나무·부싯돌이에요.'),
  ] },
  { icon: '🌿', title: '곰의 숲길', intro: '애기곰이 조금 더 세졌어요.', steps: [
    dgStep(0, 1, `<b>애기곰의 털</b>이 나와요. 혼자 힘들면 파티 친구와 함께 가요!`),
    bagStep(6, '🧸', '<b>애기곰의 털</b>은 들판 던전의 애기곰을 쓰러뜨려 얻어요.'),
    // 돈을 모으는 데 시간이 걸리니 '나중에 할래요'로 넘길 수 있다
    { icon: '💰', title: '빚 갚고 집 넓히기', go: 'homeDesk',
      text: `사냥·일일 퀘스트로 모은 돈으로 <b>마을회관 창구 1</b>에서 일반 집 대출금 <b>${LOANS[1].toLocaleString()} C</b>를 다 갚아요. (아직 텐트면 먼저 일반 집으로 넓혀요)<br>`
        + `빚을 다 갚고 <b>Lv ${HOUSE_NEED_LV[2]}</b>이면 <b>${STAGE_NAMES[2]}</b>로 넓혀요 (대출금 ${LOANS[2].toLocaleString()} C). 집 안이 넓어져 가구를 더 놓을 수 있어요!<br>`
        + `계속 갚고 넓히면 <b>${STAGE_NAMES[6]}</b>(Lv ${HOUSE_NEED_LV[6]}, 계단으로 2층) · 옆방 · 안방이 있는 <b>${STAGE_NAMES[10]}</b>(Lv ${HOUSE_NEED_LV[10]})까지 갈 수 있어요.`,
      done: (c) => c.houseLv >= 2, blocked: (c) => (c.hasDoor ? '' : '먼저 텐트를 쳐야 넓힐 수 있어요.'),
      ack: 'houseUpAck', ackText: '나중에 할래요' },
  ] },
  { icon: '🐻', title: '단단한 몸', intro: '곰털 방어구를 입고 더 센 곰에 도전해요.', steps: [
    armorStep('bear', '🧸', false, '곰털 투구·갑옷은 <b>애기곰의 털</b>로 만들어요. 털은 들판 던전 모든 단계에서 나와요.', 'armorAck_bearOne'),
    // 넘기지 못한다: 7장 곰발톱 배낭의 발톱이 어려움부터 나온다
    dgStep(0, 2, '<b>애기곰의 발톱</b>이 나와요. 혼자는 힘드니 파티 친구와 함께 가요!'),
  ] },
  { icon: '🧭', title: '탐험 준비', intro: '먼 곳까지 가려면 큰 배낭이 필요해요.', steps: [
    bagStep(7, '🐾', '<b>애기곰의 발톱</b>이 들어가요.'),
    armorStep('bear', '🐻', true, '<b>애기곰의 털</b>은 들판 던전 모든 단계, <b>발톱</b>은 어려움부터 나와요.'),
  ] },
  { icon: '👑', title: '들판의 왕', intro: '곰 무기로 바꾸고, 들판에서 가장 센 적과 깊은 숲으로 가는 문에 도전해요.', steps: [
    { icon: '🐾', title: '곰 무기 만들기', go: 'workbench',
      text: `Lv ${STONE_UP.woodSword.lv}부터 작업대에서 내 직업의 <b>곰 무기</b>를 만들 수 있어요. 공격력이 <b>+${STONE_UP.woodSword.atk}</b> 올라요!<br>재료 <b>애기곰의 털·발톱</b>은 들판 던전에서 나와요 (발톱은 어려움부터).`,
      done: (c) => !c.job || c.up.includes(JOBS[c.job].weapon), blocked: needSmith('stoneSword') },
    { ...bossStep({ id: 'b0', kind: FIELD_BOSS.kind, lv: FIELD_BOSS.lv }, '들판 <b>북서쪽 맨 끝 구석</b>', '필통을 와르르 쏟아 졸개를 불러내니 조심해요!'), go: 'boss' },
    // 넘기지 못한다: 깨야 깊은 숲·안개 늪이 열려 9장부터 할 수 있다
    dgStep(0, 3, '깨면 <b>깊은 숲</b>과 <b>안개 늪</b>으로 가는 포탈이 열려요! 혼자는 아주 힘드니 꼭 파티 친구와 함께 가요.'),
  ] },
  { icon: '🌲', title: '숲과 늪', intro: '들판 서쪽 너머 새로운 사냥터로!', steps: [
    { icon: '🌲', title: '깊은 숲 들어가기', go: 'forestGate',
      text: '들판 <b>오른쪽 위(북동쪽) 가장자리</b>의 <b>깊은 숲 포탈</b>로 들어가요.<br>입구에서 멀어질수록 몬스터가 세지니 조심해요.',
      done: (c) => c.flags.forest },
    { icon: '🍄', title: '숲 버섯 따기', go: 'mushroom',
      text: '깊은 숲 땅에 난 <b>버섯</b> 앞에서 맨손으로 <b>G</b>를 눌러 따요.<br>반딧불 숲속에는 스스로 빛나는 <b>빛버섯</b>도 숨어 있어요. 버섯은 상점에서 비싸게 팔려요!',
      done: (c) => c.flags.mush || hasItem(c.bag, (id) => MUSH_BY_ID[id] && !MUSH_BY_ID[id].swamp) },
    { icon: '🌫️', title: '안개 늪 들어가기', go: 'swampGate',
      text: '들판 <b>서쪽 가장자리</b>의 <b>안개 늪 포탈</b>로 들어가요.<br>진흙물에 들어가면 느려지니 <b>길과 다리</b>로 다녀요.',
      done: (c) => c.flags.swamp },
    { icon: '🪷', title: '늪 풀 따기', go: 'reed',
      text: '안개 늪 물가의 <b>부들</b>·<b>연꽃</b>·<b>연근</b> 앞에서 맨손으로 <b>G</b>를 눌러 따요.<br>연꽃과 연근은 귀해서 상점에서 비싸게 팔려요.',
      done: (c) => c.flags.reed || hasItem(c.bag, (id) => MUSH_BY_ID[id]?.swamp) },
  ] },
  { icon: '🍯', title: '숲속 던전', intro: '숲과 늪에도 던전이 숨어 있어요.', steps: [
    dgStep(1, 0, '<b>깊은 숲</b> 반딧불 숲속 서쪽, 커다란 고목 밑에 포탈이 있어요.'),
    dgStep(2, 1, '<b>안개 늪</b> 버들 웅덩이에 포탈이 있어요.'),
    armorStep('forest', '🌿', true, '재료는 숲·늪 <b>어귀</b> 몬스터(다람쥐·버섯 지우개·고슴도치·소금쟁이·물풀이)와 이끼 나무자·가물치에게서 나와요.'),
  ] },
  { icon: '✨', title: '두 번째 길', intro: '2차 직업의 힘을 보여 줄 때예요!', steps: [
    bossStep(FOREST_BOSSES[0], '<b>깊은 숲</b> 이끼 골짜기 끝 웅덩이', '물감을 뿌려 느리게 만드니 조심해요!'),
    dgStep(1, 1, '엄마곰은 애기곰을 불러내요. 파티로 가요!'),
  ] },
  { icon: '🌙', title: '더 깊이', intro: '숲과 늪의 가장 어려운 곳으로.', steps: [
    dgStep(1, 2, '엄마곰이 훨씬 세졌어요. 파티 친구와 함께 가요!', 'dgMomHardAck'),
    dgStep(2, 3, '왕악어의 가장 어려운 늪이에요. 물 속성에는 전기 공격이 잘 들어요!', 'dgAkeoVeryAck'),
    armorStep('swamp', '🐢', true, '재료는 늪 가장 깊은 <b>안개 수렁</b>의 바위 거북·찌릿 장어·테이프 거미에게서 나와요. 물·전기 내성이 올라요!'),
  ] },
  { icon: '🏆', title: '전설의 모험가', intro: '마을 최고의 모험가에 도전해요!', steps: [
    bossStep(FOREST_BOSSES[1], '<b>깊은 숲</b> 가장 깊은 북서쪽 공터', '숲에서 가장 센 필드보스예요. 일직선으로 달려드는 공격을 피해요!'),
    bossStep(SWAMP_BOSS, '<b>안개 늪</b> 서쪽 끝 잉크 웅덩이', '늪에서 가장 센 필드보스예요.'),
    dgStep(1, 3, '엄마곰의 굴 가장 어려운 단계예요. 해내면 진짜 전설!', 'dgMomVeryAck'),
  ] },
];
export const MAIN_FLAT = MAIN.flatMap((ch, k) => ch.steps.map((st, i) => ({ ...st, ch: k, i })));
if (MAIN.length !== MAIN_QUEST.length || MAIN_FLAT.length !== MAIN_STEPS.length || MAIN.some((ch, k) => ch.steps.length !== MAIN_QUEST[k].xp.length)) console.warn('메인 퀘스트 장·단계 수가 shared/world.js 의 MAIN_QUEST 와 달라요');
// 지금 단계가 왜 잠겼나: '' 열림 · 'lv' 레벨이 모자람 · 'job' 1차 전직이 먼저 · 'j2' 2차 전직이 먼저 · 'end' 다 마침
export function mainLock(step, c) {
  const s = MAIN_STEPS[step];
  if (!s) return 'end';
  if (c.lv < s.lv) return 'lv';
  if (s.need === 'job' && !c.job) return 'job';
  if (s.need === 'j2' && !c.j2) return 'j2';
  return '';
}
export function mainAdvance(step, c) {
  while (step < MAIN_FLAT.length && mainOpen(MAIN_STEPS[step], c.lv, c.job, c.j2) && (MAIN_FLAT[step].done(c) || (MAIN_FLAT[step].ack && c.flags[ackFlag(MAIN_FLAT[step])]) || (MAIN_FLAT[step].blocked?.(c) && c.flags[`blk_${step}`]))) step++;
  return step;
}
// 메인 퀘스트 길 안내: 열린 단계면 그 단계의 곳 · 레벨이 모자라면 사냥터 · 1차 전직이 먼저면 작업대 · 2차 전직은 퀘스트 창에서 (가리키지 않음)
export function mainGo(step, c) {
  const lock = mainLock(step, c);
  if (lock === 'lv') return 'hunt';
  if (lock === 'job') return 'workbench';
  if (lock) return null;
  const g = MAIN_FLAT[step].go;
  return typeof g === 'function' ? g(c) : g ?? null;
}
// 잠긴 메인 퀘스트 카드에 쓸 글 (제목, 본문)
function mainLockText(step, c) {
  const s = MAIN_STEPS[step];
  const ch = MAIN[s.ch];
  const name = `${s.ch + 1}장 「${ch.title}」`;
  const lock = mainLock(step, c);
  if (lock === 'job') return [`Lv ${JOB_LEVEL} 전직을 먼저!`, `메인 퀘스트 <b>${name}</b>은 <b>전직</b>을 마쳐야 열려요.<br><b>작업장이 ${lvGa(RECIPES.find((r) => r.id === 'woodSword').lv)}</b> 되면 작업대에서 <b>나무 한손검·활·지팡이·단검</b> 중 하나를 만들어요. 만든 무기의 직업이 돼요.<br>한 번 고르면 못 바꾸니 천천히 골라요!<br>자세한 것은 <b>J</b> 퀘스트 창의 <b>전직 퀘스트</b>에서 봐요.`];
  if (lock === 'j2') return [`Lv ${JOB2_LEVEL} 2차 전직을 먼저!`, `메인 퀘스트 <b>${name}</b>은 <b>2차 전직</b>을 마쳐야 열려요.<br><b>J</b> 퀘스트 창의 <b>2차 전직 퀘스트</b>에서 갈 길을 골라 단계를 하나씩 마쳐요.`];
  return [`${name}은 Lv ${s.lv}에 열려요`, `${huntAt(c.lv, forestOpen(c.dc))}에서 내 레벨과 비슷한 몬스터를 사냥해 <b>Lv ${s.lv}</b>까지 올라가요. (지금 Lv ${c.lv})<br>`
    + `${s.need === 'job' ? `이 장은 <b>Lv ${JOB_LEVEL} 전직</b>도 마쳐야 열려요.<br>` : s.need === 'j2' ? `이 장은 <b>Lv ${JOB2_LEVEL} 2차 전직</b>도 마쳐야 열려요.<br>` : ''}`
    + '기다리는 동안 <b>J</b> 퀘스트 창의 스킬 퀘스트, 오른쪽 일일 퀘스트도 해 봐요!'];
}
// 지금 보여 줄 카드 내용 (튜토리얼이 끝났으면 메인 퀘스트) · 같은 key 면 다시 그리지 않는다
function cardOf(tutStep, mq, c) {
  if (tutStep < TUT.length) {
    const t = TUT[tutStep];
    return { key: `t${tutStep}`, rank: tutStep, ack: t.ack && (t.ackIf?.(c) ?? true) ? t : null, // ackIf: 넘김 단추를 보여 줄 때 (창고 단계: 창고가 아직 없을 때만)
      top: `<div class="tut-dots">${TUT.map((_, i) => `<i class="${i < tutStep ? 'done' : i === tutStep ? 'now' : ''}"></i>`).join('')}</div>`
        + `<div class="tut-label">튜토리얼 <span>${tutStep + 1} / ${TUT.length}</span><em>끝내면 경험치 +${TUT_REWARDS[tutStep][0]}</em></div>`,
      head: t.title, text: t.text };
  }
  if (mq >= MAIN_FLAT.length) return null;
  const s = MAIN_STEPS[mq];
  const ch = MAIN[s.ch];
  const lock = mainLock(mq, c);
  const dots = `<div class="tut-dots">${MAIN.map((_, k) => `<i class="${k < s.ch ? 'done' : k === s.ch ? 'now' : ''}"></i>`).join('')}</div>`;
  if (lock) {
    const [head, text] = mainLockText(mq, c);
    return { key: `m${mq}${lock}`, rank: 100 + mq * 2, ack: null, noGuide: lock === 'j2', // 2차 전직은 퀘스트 창에서 하니 가리킬 곳이 없다
      top: `${dots}<div class="tut-label">메인 퀘스트 <span>${s.ch + 1} / ${MAIN.length}장</span><em>다음 장 준비 중</em></div>`, head, text };
  }
  const st = MAIN_FLAT[mq];
  const blk = st.done(c) ? '' : st.blocked?.(c) ?? ''; // 건물이 덜 지어져 지금은 못 하는 까닭: 카드에 보여 주고 '나중에 할래요'로 넘길 수 있다
  return { key: `m${mq}${blk ? 'b' : ''}`, rank: 101 + mq * 2, ack: st.ack ? st : blk ? { ack: `blk_${mq}`, ackText: '나중에 할래요' } : null,
    top: `${dots}<div class="tut-label">메인 퀘스트 ${s.ch + 1}장 · ${ch.title} <span>${st.i + 1} / ${ch.steps.length}</span><em>끝내면 경험치 +${s.xp}</em></div>`,
    head: st.title, text: st.text + (blk ? `<span class="tut-blk">${blk}</span>` : '') };
}
// 화면 위 가운데 '지금 할 일' 카드: 튜토리얼 → 다 마치면 메인 퀘스트 (잠긴 장이면 무엇을 하며 기다릴지)
// guide(): 길 안내가 이 카드(튜토리얼·메인 퀘스트)를 가리키고 있나 · onGuide(): 길 안내 켜기/끄기 단추를 눌렀다
export function createTutorial(el, { onSkip, onAck, guide = () => false, onGuide = () => {} }) {
  let shown = ''; // 지금 보이는 카드 key ('' = 숨김)
  let shownRank = -1; // 지금 카드의 차례 (커지면 다음으로 넘어간 것)
  const guideText = () => (guide() ? '길 안내 끄기' : '길 안내 켜기');
  // offsetTop·offsetHeight 는 톡 튀는 동안의 크기 변화(transform)와 상관없이 제 크기 그대로다
  const fit = () => document.documentElement.style.setProperty('--tut-h', !shown ? '0px' : `${el.offsetTop + el.offsetHeight - 70 + 8}px`);
  addEventListener('resize', fit); // 화면 폭이 바뀌면 카드 높이도 바뀐다
  return {
    // step: 튜토리얼에서 다 한 단계 수 · mq: 메인 퀘스트에서 다 한 단계 수 · c: 내 상태 · skipped: 숨김 → 카드를 보여 주거나 숨긴다
    show(step, mq, c, skipped) {
      const card = skipped ? null : cardOf(step, mq, c);
      const key = card?.key ?? '';
      if (key === shown) return;
      const prevRank = shownRank;
      shown = key;
      shownRank = card?.rank ?? -1;
      el.classList.toggle('hidden', !card);
      const root = document.documentElement.style;
      if (!card) { root.setProperty('--tut-h', '0px'); return; }
      // 아래 단추 줄: 길 안내 · (알았어요 | 나중에 할래요 ›) · 오른쪽 끝에 안내 숨기기. '나중에'는 미루는 것이라 눈에 덜 띄는 색
      el.innerHTML = `<button type="button" class="win-x tut-skip" aria-label="안내 숨기기">✕</button>${card.top}<h4>${card.head}</h4><p>${brHtml(card.text, 26)}</p><div class="tut-btns">`
        + (card.noGuide ? '' : `<button type="button" class="tut-guide${guide() ? ' on' : ''}">${guideText()}</button>`)
        + (card.ack ? `<button type="button" class="tut-ack${card.ack.ackText ? ' later' : ''}">${card.ack.ackText ? `${card.ack.ackText} ›` : '알았어요'}</button>` : '')
        + '<button type="button" class="tut-skip">안내 숨기기</button></div>';
      for (const b of el.querySelectorAll('.tut-skip')) b.onclick = onSkip;
      if (!card.noGuide) el.querySelector('.tut-guide').onclick = onGuide;
      if (card.ack) el.querySelector('.tut-ack').onclick = () => onAck(ackFlag(card.ack));
      if (prevRank >= 0 && card.rank > prevRank) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } // 다음 단계로 넘어가면 톡 튀어나온다
      // 알림 문구(#toast)가 카드에 가리지 않게, 카드 아래 끝까지를 알려 준다 (카드 위 끝이 알림 자리 70px 와 같다)
      fit();
    },
    // 길 안내를 켜고 끄면 단추 글자만 바꾼다
    guide() {
      const b = el.querySelector('.tut-guide');
      if (!b) return;
      b.textContent = guideText();
      b.classList.toggle('on', guide());
    },
  };
}
// 지금 단계에서 다 한 것은 넘긴다 (한 번에 여러 단계를 이미 해 두었으면 이어서)
// ack: true 는 깃발 'ack', 글자면 그 이름의 깃발 (단계마다 따로: 한 단계에서 누른 '알았어요'가 다른 단계까지 넘기지 않게)
const ackFlag = (t) => (t.ack === true ? 'ack' : t.ack);
export function tutAdvance(step, c) {
  // 그 단계의 레벨(TUT_REWARDS)이 되어야 넘어간다 (서버도 같은 레벨에서 멈춘다)
  while (step < TUT.length && c.lv >= TUT_REWARDS[step][1] && (TUT[step].done(c) || (TUT[step].ack && c.flags[ackFlag(TUT[step])]))) step++;
  return step;
}
export const tutGo = (step, c) => { const g = TUT[step]?.go; return typeof g === 'function' ? g(c) : g ?? null; };
