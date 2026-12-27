// 박물관 (규칙): 학생이 잡은 물고기·곤충·화석을 박물관 담당 고양이 나비에게 기증하면, 반 박물관의 그 전시관에 전시된다
// 같은 생물은 반에서 한 번만 (먼저 낸 학생 이름이 남는다). 전시관은 박물관 레벨로 열린다 (shared/ages.js 박물관 Lv1 물고기 · Lv2 곤충 · Lv3 화석 기증)
// 저장: 마을 v.museum = { fish: { 물고기 id: 낸 학생 }, bug: { … }, fossil: { … } } (server/museum.js · 방 그림 client/src/museum-room.js)
import { FISH, BUGS, FOSSILS, FISH_BY_ID, BUG_BY_ID, FOSSIL_BY_ID } from './world.js';
import { eun, iga } from './josa.js';

export const WINGS = {
  fish: { name: '해양관', icon: '🐟', lv: 1, list: FISH, by: FISH_BY_ID },
  bug: { name: '곤충관', icon: '🦋', lv: 2, list: BUGS, by: BUG_BY_ID },
  fossil: { name: '화석관', icon: '🦴', lv: 3, list: FOSSILS, by: FOSSIL_BY_ID },
};
export const WING_KEYS = ['fish', 'bug', 'fossil']; // 방 번호 1 · 2 · 3 (shared/house.js MUSEUM_ROOMS)
export const museumTotal = WING_KEYS.reduce((s, k) => s + WINGS[k].list.length, 0);
// 박물관 단계: 반 전체 기증 수가 늘수록 박물관이 커진다 (밖: 건물이 넓고 높아지고 깃발·둥근 지붕·금빛 · 안: 걸개·샹들리에·벽화·명예의 전당)
export const MUSEUM_STAGES = [
  { n: 0, name: '작은 박물관' },
  { n: 10, name: '마을 박물관' },
  { n: 25, name: '멋진 박물관' },
  { n: 45, name: '큰 박물관' },
  { n: museumTotal, name: '전설의 박물관' }, // 전부 기증 (72 · 사막이 열리면 81)
];
export const donatedTotal = (m) => WING_KEYS.reduce((s, k) => s + Object.keys(m?.[k] ?? {}).length, 0);
export const museumStage = (m) => { const n = donatedTotal(m); let k = 0; MUSEUM_STAGES.forEach((st, i) => { if (n >= st.n) k = i; }); return k; };
// 다음 단계까지 남은 기증 수 (마지막 단계면 0)
export const toNextStage = (m) => { const st = MUSEUM_STAGES[museumStage(m) + 1]; return st ? st.n - donatedTotal(m) : 0; };
// 이 물건이 어느 전시관 것인지 (기증할 수 없으면 null)
export const wingOf = (id) => WING_KEYS.find((k) => Object.hasOwn(WINGS[k].by, id)) ?? null;
export const donated = (m, id) => { const k = wingOf(id); return !!(k && m?.[k]?.[id]); };
export const donatedCount = (m, k) => Object.keys(m?.[k] ?? {}).length;
// 기증 못 하는 까닭 (되면 '')
export function cannotDonate(m, id, lv, have) {
  const k = wingOf(id);
  if (!k) return '박물관에 기증할 수 없는 물건이에요';
  if (lv < WINGS[k].lv) return `박물관이 ${iga(`Lv${WINGS[k].lv}`)} 되면 ${WINGS[k].name}에 기증할 수 있어요`;
  if (donated(m, id)) return `${eun(WINGS[k].by[id].name)} 이미 기증됐어요 (${m[k][id]})`;
  if (!(have > 0)) return '가방에 없어요';
  return '';
}
export function cleanMuseum(m) {
  const out = { fish: {}, bug: {}, fossil: {} };
  for (const k of WING_KEYS) for (const [id, who] of Object.entries(m?.[k] && typeof m[k] === 'object' ? m[k] : {})) {
    if (Object.hasOwn(WINGS[k].by, id) && typeof who === 'string' && who.length > 0 && who.length <= 20) out[k][id] = who;
  }
  return out;
}
