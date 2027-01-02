// 고양이 이야기 (docs/고양이_이야기_설계.md): 메인 퀘스트에 안 나오는 고양이가 한 번씩만 부탁하는 서브 퀘스트
// 메인만으로는 다음 장 레벨이 모자라는 6장 뒤부터 나온다 (world.js grindRate). 대사는 client/src/cat-tales.js, 서버는 server/tales.js
import { xpNeed, holdsAll } from './world.js';
import { GROUNDS } from './mercs.js';
import { FOREST_SPRINGS } from './forest.js';
import { OASES } from './desert.js';

// cat: 부탁하는 고양이 (cats.js coat) · 한 고양이의 이야기는 적힌 차례대로 하나씩 열린다
// ch: 메인 퀘스트를 이만큼 마친 뒤 · lv: 이 레벨부터 · mul: 보상 경험치 (lv 의 레벨업 경험치의 몫 · 늘 같은 값)
// steps: 차례대로 하는 일
//   { meet: 고양이 coat } 다른 고양이를 찾아가 말 걸기 (대사는 cat-tales.js 의 meet) ·
//   { kinds, n, g } 몬스터 잡기 (g 가 있으면 그 사냥터 것만: 깍깍이는 마을 둘레에도 Lv4 가 산다) · { act, n, g } 생활 (daily.js 가 세는 이름, g 는 mercs.js GROUNDS · 없으면 어디서나) · { go: [x, z, r], at } 가 보기 · { give: { 물건: 수 } } 가져다주기 (맨 끝에만, 알릴 때 가방에서 나간다)
const spring = (i) => ({ go: [FOREST_SPRINGS[i].x, FOREST_SPRINGS[i].z, 12], at: FOREST_SPRINGS[i].name });
const oasis = (i) => ({ go: [OASES[i].x, OASES[i].z, OASES[i].r + 4], at: OASES[i].name });
// 2027-01-02: 깊은 숲(Lv20~30)과 안개 늪(Lv30~40)의 레벨대를 나누며, 늪이 열리는 11장 앞 이야기는 숲에서만 · 뒤 이야기는 되도록 늪에서 하게 차례를 다시 맞췄다
export const TALES = [ // 과일은 나무가 적고 30분에 한 번 열려, 가장 많은 마을 복숭아로 조금만
  { id: 'cake', cat: 'british', ch: 6, lv: 15, mul: 0.25, steps: [{ give: { loot_fluff: 5, peach: 2 } }] },
  { id: 'rod', cat: 'gray', ch: 6, lv: 16, mul: 0.25, steps: [{ act: 'fish', n: 5 }] },
  { id: 'seed', cat: 'ragdoll', ch: 7, lv: 18, mul: 0.3, steps: [{ act: 'flower', n: 6, g: 'field' }, { meet: 'korean' }] },
  { id: 'keys', cat: 'black', ch: 8, lv: 20, mul: 0.3, steps: [{ kinds: ['kkakkak'], n: 8, g: 'field' }] },
  { id: 'brush', cat: 'siamese', ch: 9, lv: 22, mul: 0.4, steps: [{ meet: 'american' }, { give: { loot_squirrel: 5 } }] },
  { id: 'lamp', cat: 'scottish', ch: 9, lv: 23, mul: 0.4, steps: [{ act: 'flower', n: 8, g: 'forest' }, { meet: 'norwegian' }] },
  { id: 'pots', cat: 'ragdoll', ch: 10, lv: 25, mul: 0.5, steps: [{ act: 'mine', n: 30, g: 'forest' }] },
  { id: 'keys2', cat: 'black', ch: 10, lv: 27, mul: 0.5, steps: [spring(0), { kinds: ['ikki'], n: 8 }] },
  { id: 'hat', cat: 'persian', ch: 10, lv: 28, mul: 0.5, steps: [{ meet: 'abyssinian' }, { give: { loot_owl: 5 } }] },
  { id: 'nap', cat: 'gray', ch: 11, lv: 30, mul: 0.4, steps: [spring(1), { kinds: ['saseum'], n: 12 }] },
  { id: 'cake2', cat: 'british', ch: 11, lv: 31, mul: 0.5, steps: [{ act: 'fish', n: 8, g: 'swamp' }, { meet: 'gray' }] },
  { id: 'glow', cat: 'siamese', ch: 11, lv: 32, mul: 0.4, steps: [{ give: { loot_glow: 5 } }] },
  { id: 'swim', cat: 'bengal', ch: 12, lv: 36, mul: 0.5, steps: [{ kinds: ['jangeo'], n: 12 }, { meet: 'sphynx' }] },
  { id: 'keys3', cat: 'black', ch: 12, lv: 38, mul: 0.4, steps: [{ meet: 'bengal' }, { give: { loot_tape: 5 } }] },
  { id: 'doll', cat: 'scottish', ch: 13, lv: 40, mul: 0.4, steps: [{ meet: 'persian' }, { give: { loot_heron: 5 } }] },
  // 사막 (14장부터): 사막이 닫힌 마을에서는 메인이 13장에서 멈춰 저절로 안 나온다
  { id: 'robe', cat: 'persian', ch: 14, lv: 42, mul: 0.4, steps: [{ meet: 'sphynx' }, { give: { loot_cactus: 5 } }] },
  { id: 'dash', cat: 'bengal', ch: 15, lv: 46, mul: 0.4, steps: [oasis(0), oasis(1), { kinds: ['domabaem', 'sapo'], n: 10, g: 'desert' }, oasis(2)] },
];
export const TALE_BY_ID = Object.fromEntries(TALES.map((t) => [t.id, t]));
export const taleXp = (t) => Math.round(xpNeed(t.lv) * t.mul);
export const taleCoins = (t) => Math.round((20 + t.lv * 10) * t.mul * 5); // 용병단 의뢰와 같은 셈

// ── 진행 ── 저장 (who.tl): { ok: 마친 이야기 id 들, q: { 하는 이야기 id: [다 한 단계 수, 지금 단계에서 한 수] } }. 여럿을 함께 할 수 있다
export const taleNew = () => ({ ok: [], q: {} });
// 이 고양이의 지금 이야기 (다 했으면 undefined)
export const taleOf = (tl, coat) => TALES.find((t) => t.cat === coat && !tl.ok.includes(t.id));
// 이 이야기에서 할 말: '' 아직 · 'take' 부탁할 게 있다 · 'do' 하는 중 · 'done' 다 했으니 알리기 (me: { lv, ch 마친 장 수, bag })
export function taleSay(tl, t, { lv, ch, bag }) {
  if (!t || tl.ok.includes(t.id)) return '';
  const q = tl.q[t.id];
  if (!q) return lv >= t.lv && ch >= t.ch && taleOf(tl, t.cat) === t ? 'take' : '';
  const st = t.steps[q[0]];
  return !st || (st.give && holdsAll(st.give, bag)) ? 'done' : 'do';
}
// 한 일을 센다: hit(단계) 이면 n 만큼. 돌려줌: 바뀌었나
export function taleCount(tl, n, hit) {
  let changed = false;
  for (const [id, q] of Object.entries(tl.q)) {
    const st = TALE_BY_ID[id].steps[q[0]];
    if (!st || st.give || !hit(st, id)) continue;
    q[1] += n;
    if (q[1] >= (st.n ?? 1)) { q[0]++; q[1] = 0; }
    changed = true;
  }
  return changed;
}
export const taleKill = (kind, id) => (st) => !!st.kinds?.includes(kind) && (!st.g || GROUNDS[st.g].id.test(id ?? ''));
export const taleAct = (act, x, z) => (st) => st.act === act && (!st.g || GROUNDS[st.g].in(x, z));
// 지금 이 고양이(coat)를 찾아가 말을 걸 차례인 이야기 id 들
export const taleMeets = (tl, coat) => Object.keys(tl.q).filter((id) => TALE_BY_ID[id].steps[tl.q[id][0]]?.meet === coat);
export const taleGo = (id, x, z) => (st, sid) => sid === id && !!st.go && Math.hypot(x - st.go[0], z - st.go[1]) <= st.go[2];
// 저장한 것을 다시 검사 (이상한 것은 뺀다)
export function cleanTales(tl) {
  const out = taleNew();
  if (!tl || typeof tl !== 'object') return out;
  if (Array.isArray(tl.ok)) out.ok = TALES.map((t) => t.id).filter((id) => tl.ok.includes(id));
  for (const t of TALES) {
    const q = tl.q && Object.hasOwn(tl.q, t.id) ? tl.q[t.id] : null;
    if (!Array.isArray(q) || out.ok.includes(t.id)) continue;
    const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
    const s = int(q[0], t.steps.length);
    out.q[t.id] = [s, int(q[1], Math.max(0, (t.steps[s]?.n ?? 1) - 1))];
  }
  return out;
}
