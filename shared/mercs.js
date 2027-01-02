// 고양이 용병단 (docs/고양이_용병단_설계.md): 사냥터마다 용병 둘 · 사냥터를 옮겨 다니는 부단장 · 마을 용병 사무소의 단장
// 용병들은 제 사냥터 전체를 돌아다니고(merc-routes.js), 가끔 다른 사냥터로 파견을 간다 (2026-12-31)
// 마을 고양이(shared/cats.js)와 따로다: 자리는 시각(서버 시각)만으로 정해져 모든 화면과 서버가 같은 자리를 안다 (보내는 것이 없다)
// 의뢰(퀘스트): 용병마다 하루 한 번, 모두 합쳐 하루 MERC_DAY 건. 한 번에 하나만 맡고, 다 하면 용병단 누구에게나 알리면 된다 (server/mercs.js)
import { xpNeed, inField, JOB2, PORTALS, DG_ENTRY_GATES, FIELD_POND } from './world.js';
import { inForest } from './forest.js';
import { inSwamp } from './swamp.js';
import { inDesert, SHIP, BONES, OASES, TEMPLE, PYRAMID } from './desert.js';
import { DESERT_READY, MOUNT_READY } from './dungeon.js';
import { inMount, RESTS, TOWERS, MILL, FISH_HUT, ICE_GATE, BIG_BONES } from './mountain.js';
import { MERC_IN, MERC_DESK, MERC_REPORT, MERC_RESTS } from './house.js';
import { dailyDay } from './daily.js';
import { catDmg } from './cats.js';
import { MERC_ROUTES } from './merc-routes.js';

// 사냥터: id 는 그 맵 몬스터 이름 (client/src/main.js: 들판 f · 숲 s · 늪 n · 사막 e · 설산 i) · top 의뢰 보상을 셈하는 가장 높은 레벨 (센 학생이 약한 사냥터에서 큰 보상을 받지 않게)
//   in(x, z): 그 사냥터 안인가 (생활 의뢰는 학생이 서 있는 자리로 센다)
//   lv: 이 사냥터 의뢰를 받을 수 있는 가장 낮은 레벨 (부단장이 사무소에 들렀을 때, 늪·사막에 못 가는 학생이 늪·사막 의뢰를 받지 않게)
// 사막은 열렸을 때만 (dungeon.js DESERT_READY): 닫혀 있으면 부단장도 가지 않고 아래 두 용병도 없다. 설산도 같다 (MOUNT_READY)
export const GROUNDS = {
  field: { name: '들판', id: /^f\d+$/, top: 20, in: (x, z) => inField(x, z) && !inForest(x, z) && !inSwamp(x, z) && !inDesert(x, z) && !inMount(x, z) },
  forest: { name: '깊은 숲', id: /^s\d+$/, top: 30, in: inForest },
  swamp: { name: '안개 늪', id: /^n\d+$/, top: 40, lv: 30, in: inSwamp },
  ...(DESERT_READY ? { desert: { name: '모래바람 사막', id: /^e\d+$/, top: 50, lv: 40, in: inDesert } } : {}),
  ...(MOUNT_READY ? { mount: { name: '눈꽃 설산', id: /^i\d+$/, top: 60, lv: 50, in: inMount } } : {}),
};
const GROUND_IDS = Object.keys(GROUNDS);
export const BOSS_ID = /^b\d+$/; // 필드보스 (들판 · 숲 · 늪 · 사막 · 설산: b10 부터 두 자리)

// job: 학생의 2차 직업 (world.js JOB2) 가운데 하나, 모두 다르게 · 무기(tool)와 때리는 속성(el)은 그 직업 것 · 공격 동작은 client/src/mercs.js OWN
// lv: 몬스터를 때리는 세기 (cats.js catDmg)
// at: 맡은 자리 (사냥터를 도는 길이 꼭 지나간다: tools/merc-routes.js) · 부단장은 사냥터마다 하나, 단장은 at 없이 사무소 안
// stay: 파견을 가지 않는다 (콩이: 들판밖에 못 가는 학생이 받을 수 있는 의뢰는 콩이 것뿐이고, 메인 퀘스트에도 나온다)
// q: 의뢰 { lv 받을 수 있는 레벨, mul 레벨업 경험치의 몫, list 의뢰 다섯 가지 } · 날마다 그 가운데 하나가 무작위로 나온다 (아래 mercPick, 2026-12-28)
//   list 한 줄: n 목표 수 · act 생활 의뢰 (아래 MERC_ACTS) · stops 둘러볼 곳 (부단장은 사냥터마다) · boss 필드보스 · kinds 몬스터 종류 (없으면 그 사냥터 아무나) · lo 몬스터 최소 레벨
//   단장 의뢰는 어디서 해도 센다 · 저장에 차례 번호(q.k)가 남으므로 줄의 차례를 바꾸지 않는다 (바꾸면 하던 의뢰가 다른 것이 된다)
//   하는 말은 client/src/mercs.js TALK 의 take·done 에 같은 차례로
// act 는 일일 퀘스트와 같은 이름 (server/daily.js room.daily 가 세는 것) · need 있어야 하는 도구 · unit 세는 말
// see: 정해 둔 곳(stops)을 차례로 찾아간다 (일일 퀘스트에는 없다 · server/mercs.js mercSee). 지도에 이름이 있는 곳만
export const MERC_ACTS = {
  chop: { need: 'axe', unit: '번', text: (n) => `도끼로 나무 ${n}번 찍기` },
  mine: { need: 'pickaxe', unit: '번', text: (n) => `곡괭이로 바위 ${n}번 캐기` },
  flower: { unit: '개', text: (n, g) => (g === 'field' ? `꽃 ${n}개 꺾기` : g === 'mount' ? `겨울딸기 ${n}개 따기` : `버섯 ${n}개 따기`) }, // 숲·늪에서 꺾이는 것은 모두 버섯, 설산은 겨울딸기다
  fish: { need: 'rod', unit: '마리', text: (n) => `물고기 ${n}마리 낚기` },
  bug: { need: 'net', unit: '마리', text: (n) => `곤충 ${n}마리 잡기` },
  grab: { unit: '개', text: (n) => `땅에 떨어진 물건 ${n}개 줍기` }, // 목재·돌·부산물 (버린 것은 안 센다)
  dg: { unit: '번', text: (n) => `던전 보스 ${n}번 쓰러뜨리기` },
  see: { unit: '곳', text: (n) => `${n}곳 둘러보기` },
};
// 둘러볼 곳: 용병이 맡은 자리 (post: 용병은 돌아다니므로 지도에는 갈 차례일 때만 깃발로) · 포탈 · 던전 입구 (지도에 이름이 있다)
const POST = { field1: [-7, 270], field2: [11, 158], forest1: [-146, 317], forest2: [-184, 197], swamp1: [-398, 241], swamp2: [-462, 181], desert1: [684, 426], desert2: [988, 272],
  mount1: [-949, 560], mount2: [-754, 222] }; // 설산: 통나무 산장으로 드는 길목 · 돌 대피소 북쪽 (쉼터 안에는 몬스터가 없어 조금 떨어진 몬스터 곁에 선다)
const post = (id, name) => ({ name: `용병 ${name}의 자리`, x: POST[id][0], z: POST[id][1], r: 10, post: true });
const gate = (to, name = `${to} 포탈`) => { const p = PORTALS.find((q) => q.name === to); return { name, x: p.x, z: p.z, r: 10 }; };
const back = (inside) => { const p = PORTALS.find((q) => q.home && inside(q.x, q.z)); return { name: '마을 포탈', x: p.x, z: p.z, r: 10 }; }; // 사냥터 입구의 포탈 (마을로 나간다)
const pond = { name: '들판 연못', x: FIELD_POND.x, z: FIELD_POND.z, r: 12 };
const den = (k) => ({ name: `${DG_ENTRY_GATES[k].name} 입구`, x: DG_ENTRY_GATES[k].x, z: DG_ENTRY_GATES[k].z, r: 10 });
const oasis = (k) => ({ name: OASES[k].name, x: OASES[k].x, z: OASES[k].z, r: OASES[k].r });
const ship = { name: '모래에 묻힌 배', x: SHIP.x, z: SHIP.z, r: 16 };
const spot = (o, name = o.name) => ({ name, x: o.x, z: o.z, r: Math.max(10, o.r) }); // 설산 표지 (shared/mountain.js)
export const MERC_ALL = [ // 사막 용병, 그 뒤에 설산 용병을 맨 뒤에 (닫혀 있으면 아래 MERCS 가 잘라 낸다 · 설산은 사막보다 먼저 열리지 않는다)
  { id: 'captain', rank: '단장', name: '백호', job: 'great', lv: 40, size: 1.15, q: { lv: 20, mul: 0.4, list: [
    { n: 1, boss: true }, { n: 1, act: 'dg' }, { n: 30, lo: 15 }, { n: 50, act: 'mine' }, { n: 8, act: 'fish' }] } },
  { id: 'vice', rank: '부단장', name: '은비', job: 'dual', lv: 40, size: 1.05, at: { field: [41, 236], forest: [-182, 307], swamp: [-404, 277], desert: [846, 508], mount: [-1046, 362] }, q: { lv: 10, mul: 0.3, list: [
    { n: 15 }, { n: 30, act: 'chop' }, { n: 35, act: 'mine' }, { n: 6, act: 'bug' },
    { n: 3, act: 'see', stops: { // 용병들이 잘 있나 살피기
      field: [post('field1', '콩이'), den(0), post('field2', '번개')], forest: [back(inForest), post('forest1', '밤톨'), post('forest2', '달래')],
      swamp: [back(inSwamp), post('swamp1', '물결'), post('swamp2', '먹구름')], desert: [post('desert1', '노을'), oasis(0), ship],
      mount: [post('mount1', '눈송이'), spot(RESTS[1]), spot(FISH_HUT, '얼음낚시 천막')] } }] } },
  { id: 'field1', rank: '용병', name: '콩이', job: 'ninja', lv: 5, size: 0.9, stay: true, at: { field: POST.field1 }, q: { lv: 1, mul: 0.2, list: [
    { n: 20, act: 'chop' }, { n: 6, act: 'flower' }, { n: 15, act: 'grab' }, { n: 4, act: 'bug' }, { n: 8, kinds: ['nalgae', 'jjaek'] }] } },
  { id: 'field2', rank: '용병', name: '번개', job: 'storm', lv: 18, at: { field: POST.field2 }, q: { lv: 12, mul: 0.2, list: [
    { n: 8, kinds: ['haak', 'kkakkak'] }, { n: 25, act: 'mine' }, { n: 4, act: 'fish' }, { n: 8, kinds: ['mongdang', 'kkreyong', 'ttok'] },
    { n: 3, act: 'see', stops: [pond, den(0), gate('마을')] }] } },
  { id: 'forest1', rank: '용병', name: '밤톨', job: 'hunt', lv: 24, size: 0.95, at: { forest: POST.forest1 }, q: { lv: 20, mul: 0.2, list: [
    { n: 30, act: 'mine' }, { n: 25, act: 'chop' }, { n: 8, kinds: ['dotori', 'beoseot'] }, { n: 4, act: 'bug' }, { n: 20, act: 'grab' }] } },
  { id: 'forest2', rank: '용병', name: '달래', job: 'priest', lv: 29, size: 0.92, at: { forest: POST.forest2 }, q: { lv: 24, mul: 0.2, list: [
    { n: 5, act: 'flower' }, { n: 4, act: 'fish' }, { n: 8, kinds: ['gaeguri', 'ikki'] }, { n: 4, act: 'bug' }, { n: 25, act: 'chop' }] } },
  { id: 'swamp1', rank: '용병', name: '물결', job: 'frost', lv: 33, at: { swamp: POST.swamp1 }, q: { lv: 30, mul: 0.2, list: [
    { n: 4, act: 'fish' }, { n: 5, act: 'flower' }, { n: 8, kinds: ['somgeum', 'ureong'] }, { n: 25, act: 'mine' }, { n: 4, act: 'bug' }] } },
  { id: 'swamp2', rank: '용병', name: '먹구름', job: 'knight', lv: 38, size: 1.12, at: { swamp: POST.swamp2 }, q: { lv: 34, mul: 0.2, list: [
    { n: 8, kinds: ['gamul', 'waegari', 'meok'] }, { n: 25, act: 'chop' }, { n: 10 }, { n: 20, act: 'grab' },
    { n: 3, act: 'see', stops: [back(inSwamp), post('swamp1', '물결'), den(2)] }] } },
  { id: 'desert1', rank: '용병', name: '노을', job: 'bard', lv: 42, size: 0.97, at: { desert: POST.desert1 }, q: { lv: 40, mul: 0.2, list: [
    { n: 3, act: 'see', stops: [{ name: '큰 뼈', x: BONES.x, z: BONES.z, r: BONES.r }, oasis(0), ship] }, // 천막촌에서 한 바퀴
    { n: 4, act: 'fish' }, { n: 8, kinds: ['yeou', 'jeongal'] }, { n: 4, act: 'bug' }, { n: 20, act: 'grab' }] } },
  { id: 'desert2', rank: '용병', name: '땡볕', job: 'flame', lv: 48, size: 1.08, at: { desert: POST.desert2 }, q: { lv: 45, mul: 0.2, list: [
    { n: 8, kinds: ['kobeura', 'soettong'] }, { n: 30, act: 'mine' }, { n: 8, kinds: ['sanyang', 'domabaem'] }, { n: 20, act: 'grab' },
    { n: 3, act: 'see', stops: [oasis(2), { name: '무너진 신전', x: TEMPLE.x, z: TEMPLE.z, r: TEMPLE.r }, { name: '모래 피라미드', x: PYRAMID.x, z: PYRAMID.z, r: PYRAMID.half + 9 }] }] } },
  { id: 'mount1', rank: '용병', name: '눈송이', job: 'long', lv: 52, size: 0.96, at: { mount: POST.mount1 }, q: { lv: 50, mul: 0.2, list: [
    { n: 3, act: 'see', stops: [spot(RESTS[0]), spot(TOWERS, '눈 덮인 돌탑'), spot(MILL, '얼어붙은 물레방아')] }, // 산장에서 눈밭 한 바퀴
    { n: 8, kinds: ['tokki', 'bunpil'] }, { n: 5, act: 'flower' }, { n: 4, act: 'bug' }, { n: 8, kinds: ['penggwin', 'wonsung'] }] } },
  { id: 'mount2', rank: '용병', name: '고드름', job: 'exorcist', lv: 58, size: 1.1, at: { mount: POST.mount2 }, q: { lv: 55, mul: 0.2, list: [
    { n: 8, kinds: ['yakeu', 'pyobeom'] }, { n: 30, act: 'mine' }, { n: 4, act: 'fish' }, { n: 8, kinds: ['agiyong', 'seorin'] },
    { n: 3, act: 'see', stops: [spot(RESTS[2]), spot(ICE_GATE, '얼음 문'), spot(BIG_BONES, '얼음에 갇힌 큰 뼈')] }] } },
].map((m) => ({ ...m, tool: JOB2[m.job].tool, el: JOB2[m.job].el ?? 'neutral' }));
// 직업 스킬 (학생 스킬과 같은 동작·효과 client/src/mercs.js, 세기는 여기 것) · every 마다 한 번 (ms). 몇 번째인지(mercSkillNo)는 서버 시각으로 정해 모든 화면이 비슷한 때에 쓴다
// at 피해가 들어가는 때들 (초) · power 한 번에 보통 한 대의 몇 배 · r 맞은 몬스터 둘레 이만큼(m)까지 · max 많아야 몇 마리 · freeze 얼림 · bind 묶음 (초) · reach 이만큼 다가가서 쓴다
// aim: 쏘기 전에 이만큼(초) 모은다 (눈송이의 차지샷 · at 은 다 모으고 쏘는 동작을 시작한 때부터)
// heal·tune 은 몬스터가 아니라 range m 안의 학생에게 (파티가 아니어도): 달래는 체력 회복, 노을은 '신나는 가락'(JOB2.bard.aura)을 tune 초 동안. 언제 누구에게인지는 서버가 정한다
export const MERC_SKILLS = {
  great: { every: 30000, show: true }, // 단장은 사무소에서 수련만 한다
  dual: { every: 15000, at: [0.19, 0.32, 0.45, 0.58, 0.78, 0.9, 1.2, 1.25], power: 0.5, r: 1.5, max: 3 },
  ninja: { every: 15000, at: [0.35, 0.5, 0.65], power: 1, r: 2.5, max: 4 },
  storm: { every: 15000, at: [0.95, 1.35, 1.75, 2.1], power: 0.8, r: 4.5, max: 5 },
  hunt: { every: 15000, at: [1.35], power: 2, r: 0, max: 1, bind: 3, reach: 0.9 },
  frost: { every: 15000, at: [1.52], power: 2.6, r: 0, max: 1, freeze: 2 },
  knight: { every: 15000, at: [0.86], power: 2.4, r: 1.2, max: 2 },
  flame: { every: 15000, at: [2.07], power: 2.4, r: 4.5, max: 5 },
  priest: { every: 15000, range: 10, heal: 60 },
  bard: { every: 30000, range: 10, tune: 20 },
  long: { every: 15000, at: [0.05], power: 3, r: 0, max: 1, aim: 2 }, // 차지샷: 한 마리에게 세게 (얼리거나 묶지 않는 만큼 조금 더)
  exorcist: { every: 15000, at: [0.64], power: 2.4, r: 2.2, max: 3 }, // 심판의 일격: 내려찍은 둘레
};
export const mercSkillNo = (i, now) => Math.floor((now + i * 3700) / MERC_SKILLS[MERCS[i].job].every); // 용병마다 조금씩 어긋나게
export const MERCS = MERC_ALL.filter((m) => !m.at || Object.keys(m.at).some((g) => GROUNDS[g]));
export const mercPlaces = (m) => GROUND_IDS.filter((g) => m.at?.[g]); // 이 용병이 다니는 (열린) 사냥터
export const mercNo = (id) => MERCS.findIndex((m) => m.id === id);
export const MERC_DAY = 3; // 하루에 마칠 수 있는 의뢰 수
export const VICE_STAY = 10 * 60000; // 부단장이 한 사냥터에 머무는 시간 (ms)
export const MERC_LEASH = 7; // 순찰하다 선 자리에서 이만큼(m) 안의 몬스터까지 쫓아간다

// ── 동료 (2026-12-27, server/mercteam.js) ── 용병 사무소 레벨마다 하나씩 열린 용병이, 사냥하는 학생에게 함께 싸우자고 한다. 숫자는 해 보며 고친다
// 의뢰(퀘스트)와 순찰은 사무소 레벨과 상관없다 (튜토리얼이 콩이 의뢰를 쓴다)
export const MERC_JOIN = { field1: 1, field2: 2, forest1: 3, forest2: 4, swamp1: 5, swamp2: 6, vice: 7, captain: 8, desert1: 9, desert2: 10, mount1: 10, mount2: 10 }; // 용병 id → 함께 싸울 수 있는 사무소 레벨
export const mercOpen = (i, lv) => lv >= MERC_JOIN[MERCS[i].id];
export const TEAM = {
  ask: 30000, // 답을 기다리는 시간 (ms)
  hunt: 8000, fresh: 10000, // 이만큼 이어서 사냥한 학생에게 · 마지막으로 때린 지 이만큼 안
  no: 5 * 60000, late: 3 * 60000, again: 2 * 60000, // 거절 · 답 없음 · 헤어짐 뒤 그 학생에게 다시 묻기까지
  rest: 60000, // 용병이 다음 학생을 찾기까지
  away: 60000, // 학생이 사냥터를 떠나 이만큼 지나면 헤어진다
  gap: 1500, reach: 14, // 치는 사이 최소 간격 (ms) · 학생에게서 이만큼(m) 안의 몬스터까지
};
export const teamGap = (lv) => Math.max(15, 95 - 8 * lv) * 1000; // 마을에서 다음 용병이 묻기까지 (레벨이 오를수록 자주)
export const teamStay = (lv) => (lv >= 9 ? 15 : 10) * 60000; // 함께 싸우는 시간
export const teamMax = (lv) => (lv >= 10 ? 2 : 1); // 한 파티에 들어가는 용병 수
// 한 대의 피해 (lv: 함께 싸우는 학생 레벨): 용병은 누구나 그 학생과 같은 레벨로 싸운다. 학생 레벨을 넘지 않아 센 용병이 사냥을 대신해 버리지 않고, 약한 용병도 뒤처지지 않는다
export const teamDmg = (lv) => catDmg(lv);

// 순찰: 사냥터 전체를 한 바퀴 도는 길(merc-routes.js)을 걷다가 몬스터 곁마다 STAND 동안 서서 친다. 한 사냥터의 용병은 모두 같은 길을 멀찍이 떨어져 돈다
export const ROAM_SPEED = 1.5; // 걷기 (m/s)
const STAND = 14000;
const LAPS = Object.fromEntries(Object.entries(MERC_ROUTES).map(([g, path]) => {
  const legs = [];
  let t = 0;
  path.forEach(([x, z, stand], k) => {
    const [bx, bz] = path[(k + 1) % path.length], go = (Math.hypot(bx - x, bz - z) / ROAM_SPEED) * 1000, wait = stand ? STAND : 0;
    legs.push({ t, wait, go, x, z, bx, bz });
    t += wait + go;
  });
  return [g, { legs, ms: t }];
}));
function roamAt(g, i, now) {
  const { legs, ms } = LAPS[g], t = (now + ((i * 0.618034) % 1) * ms) % ms; // 황금비로 나눠 몇 마리가 와도 서로 떨어진다
  let a = 0, b = legs.length - 1;
  while (a < b) { const m = (a + b + 1) >> 1; if (legs[m].t <= t) a = m; else b = m - 1; }
  const l = legs[a], into = t - l.t - l.wait;
  if (into < 0) return { g, x: l.x, z: l.z, walk: false };
  const u = Math.min(1, into / l.go);
  return { g, x: l.x + (l.bx - l.x) * u, z: l.z + (l.bz - l.z) * u, walk: true };
}

// 그 시각에 그 용병이 맡은 곳: 'office' 또는 사냥터 (사무소에 들르거나 파견 나간 동안에도 맡은 곳은 그 사냥터: 의뢰는 늘 맡은 곳 것)
export function mercGround(i, now) {
  const at = MERCS[i].at;
  if (!at) return 'office';
  const list = mercPlaces(MERCS[i]);
  return list[Math.floor(now / VICE_STAY) % list.length];
}
// 사무소에 들르기: 아주 가끔. 단장을 뺀 모두가 VISIT_SLOT 씩 돌아가며 한 번, VISIT_STAY 동안만 (한 마리는 70분, 사막까지 열리면 90분에 한 번 · 둘이 겹치지 않는다)
// 문에서 단장 앞으로 걸어가 보고하고, 쉬는 자리에 있다가 문으로 나간다
export const VISIT_SLOT = VICE_STAY, VISIT_STAY = 4 * 60000; // 부단장은 사냥터를 옮기는 길에 들르게 된다
const VISIT_WALK = 1.3, REPORT_MS = 35000; // 걷기 (m/s) · 보고하는 시간
function visitAt(i, now) {
  const slot = Math.floor(now / VISIT_SLOT), into = now % VISIT_SLOT, n = MERCS.length - 1;
  if (!MERCS[i].at || slot % n !== i - 1 || into >= VISIT_STAY) return null;
  const rest = MERC_RESTS[(Math.floor(slot / n) + i) % MERC_RESTS.length], stops = [MERC_IN, MERC_REPORT, rest, MERC_IN];
  const ms = [0, 1, 2].map((k) => (Math.hypot(stops[k + 1][0] - stops[k][0], stops[k + 1][1] - stops[k][1]) / VISIT_WALK) * 1000);
  const stay = [REPORT_MS, VISIT_STAY - REPORT_MS - ms[0] - ms[1] - ms[2]], rot = [Math.atan2(MERC_DESK[0] - MERC_REPORT[0], MERC_DESK[1] - MERC_REPORT[1]), rest[2]];
  let t = into;
  for (let k = 0; k < 3; k++) {
    const [ax, az] = stops[k], [bx, bz] = stops[k + 1];
    if (t < ms[k] || k === 2) { const u = Math.min(1, t / ms[k]); return { g: 'office', x: ax + (bx - ax) * u, z: az + (bz - az) * u, walk: true }; }
    if ((t -= ms[k]) < stay[k]) return { g: 'office', x: bx, z: bz, walk: false, rot: rot[k], report: k === 0 };
    t -= stay[k];
  }
}
// 파견: 사무소에 들른 용병이 가끔 제 사냥터 대신 다른 사냥터로 나가, 다음 차례가 끝날 때까지 (들르는 시간까지 AWAY_SLOTS 차례) 거기를 돈다
// 차례가 한 바퀴 돌 때마다 사냥터 짝 가운데 하나만 뽑는다: 한 사냥터의 둘이 함께 비우지 않는다. 뽑힌 용병이 stay 면 그 바퀴는 둘 다 남는다
export const AWAY_SLOTS = 2;
export function mercAway(i, now) {
  const m = MERCS[i], n = MERCS.length - 1;
  if (m.rank !== '용병' || m.stay) return null;
  const slot = Math.floor(now / VISIT_SLOT), ago = (((slot - i + 1) % n) + n) % n; // 마지막으로 들른 것이 몇 차례 전인가
  if (ago >= AWAY_SLOTS) return null;
  const home = mercPlaces(m)[0], k = GROUND_IDS.indexOf(home), rand = shuffled(Math.floor((slot - ago) / n) * 8 + k, 12)[0]; // 0~11
  const pair = MERCS.map((_, j) => j).filter((j) => MERCS[j].rank === '용병' && MERCS[j].at[home]), others = GROUND_IDS.filter((g) => g !== home);
  return pair[rand % 2] === i ? others[(rand >> 1) % others.length] : null;
}
// 그 시각에 있는 자리 { g 맵 ('office' 사무소 안), x, z, walk 걷는 중, away 파견 나와 있음 } (몬스터를 쫓는 동안은 화면이 여기서 MERC_LEASH 까지 벗어난다)
// open: 용병 사무소가 서 있나 (없으면 들르지 않고 사냥터에 있는다)
export function mercAt(i, now, open = true) {
  const g = mercGround(i, now);
  if (g === 'office') return { g, x: MERC_DESK[0], z: MERC_DESK[1], walk: false, rot: 0 };
  const visit = open && visitAt(i, now);
  if (visit) return visit;
  const away = mercAway(i, now);
  return away ? { ...roamAt(away, i, now), away: true } : roamAt(g, i, now);
}

// ── 의뢰 ── 저장 (who.mc): { d 날짜, ok 오늘 마친 용병 id 들, q 맡은 의뢰 { m 용병 id, k 그 용병 의뢰 다섯 가지 중 몇째 (없으면 0: 2026-12-28 전에 받은 것), g 사냥터, n 목표, h 한 만큼, xp, c } | null }
// 날이 바뀌면 ok 만 비우고 맡은 의뢰는 그대로 둔다 (자정에 다 한 의뢰가 사라지지 않게)
export function mercDay(mc, day = dailyDay()) {
  if (mc?.d === day) return mc;
  return { d: day, ok: [], q: mc?.q ?? null };
}
// 이 용병의 의뢰를 못 받는 까닭: '' 받을 수 있음 · 'lv' 레벨 · 'tool' 할 수 있는 의뢰에 쓸 도구가 하나도 없음 · 'ok' 오늘 이미 마침 · 'day' 오늘 몫을 다 함 · 'mine' 지금 하는 중 · 'done' 다 한 의뢰를 먼저 알리기
// own: 가진 도구 목록
export const mercLv = (i, now = Date.now()) => Math.max(MERCS[i].q.lv, GROUNDS[mercGround(i, now)]?.lv ?? 0);
export function mercWhy(mc, i, lv, own, now = Date.now()) {
  const { q, id } = MERCS[i];
  if (mc.q && mc.q.h >= mc.q.n) return 'done';
  if (mc.q?.m === id) return 'mine';
  if (lv < mercLv(i, now)) return 'lv';
  if (mc.ok.includes(id)) return 'ok';
  if (mc.ok.length >= MERC_DAY) return 'day';
  return q.list.some((d) => canDo(d, own)) ? '' : 'tool';
}
const canDo = (d, own) => !MERC_ACTS[d.act]?.need || own.includes(MERC_ACTS[d.act].need);
// 오늘 이 용병의 의뢰는 몇째 것인가: 날짜로 섞어 정하므로 보내지 않아도 화면과 서버가 같은 것을 안다 (그날은 온 반이 같고, 그만뒀다 다시 받아도 같다)
// 닷새마다 다섯 가지를 새로 섞어 하루 하나씩: 닷새면 다섯 가지가 모두 나오고 이틀 이어 같은 것이 나오지 않는다 · 부단장은 사냥터마다 다르게
// 오늘 것에 쓸 도구가 없으면 그다음 차례 것을 준다
function shuffled(seed, n) {
  let a = Math.imul(seed + 1, 0x9e3779b1) >>> 0;
  const rand = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = Array.from({ length: n }, (_, k) => k);
  for (let k = n - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [out[k], out[j]] = [out[j], out[k]]; }
  return out;
}
export function mercPick(i, own, now) {
  const { list } = MERCS[i].q, n = list.length;
  const day = Math.round(Date.parse(dailyDay(now)) / 86400e3), turn = Math.floor(day / n);
  const seed = (t) => t * 64 + i * 4 + Math.max(0, GROUND_IDS.indexOf(mercGround(i, now)));
  const order = shuffled(seed(turn), n);
  if (order[0] === shuffled(seed(turn - 1), n)[n - 1]) [order[0], order[1]] = [order[1], order[0]];
  for (let k = 0; k < n; k++) { const at = order[(day + k) % n]; if (canDo(list[at], own)) return at; }
  return order[day % n];
}
// 새 의뢰: 보상은 받을 때 레벨로 (사냥터 top 까지만)
export function mercQuest(i, lv, own, now) {
  const { q, id, at } = MERCS[i], g = at ? mercGround(i, now) : '', k = mercPick(i, own, now); // g 가 비면 어디서 해도 센다 (단장)
  const l = Math.min(lv, GROUNDS[g]?.top ?? 40);
  return { m: id, k, g, n: q.list[k].n, h: 0, xp: Math.round(xpNeed(l) * q.mul), c: Math.round(((20 + l * 10) * q.mul) / 0.2) };
}
// 맡은 의뢰가 무엇인지 (MERC_ALL 의 list 한 줄, 없으면 undefined)
export const mercDef = (q) => MERCS[mercNo(q?.m)]?.q.list[q.k ?? 0];
// 이 몬스터가 맡은 의뢰에 들어가나 (kind 종류, id 몬스터 이름, lv 몬스터 레벨)
export function mercCounts(q, kind, id, lv = 0) {
  const def = mercDef(q);
  if (!def || def.act || typeof id !== 'string') return false;
  if (def.boss) return BOSS_ID.test(id);
  const here = q.g ? !!GROUNDS[q.g]?.id.test(id) : GROUND_IDS.some((g) => GROUNDS[g].id.test(id));
  return here && (!def.kinds || def.kinds.includes(kind)) && lv >= (def.lo ?? 0);
}
// 그 자리에서 한 생활이 맡은 의뢰에 들어가나 (act 는 MERC_ACTS 의 이름)
export function mercActs(q, act, x, z) {
  const def = mercDef(q);
  return !!def?.act && def.act === act && (!q.g || !!GROUNDS[q.g]?.in(x, z));
}
// 둘러보기: 둘러볼 곳들 (다른 의뢰면 undefined) · 다음에 갈 곳 (다 봤으면 undefined) · 그 자리가 다음 갈 곳인가
export const mercStops = (q) => { const s = mercDef(q)?.stops; return Array.isArray(s) ? s : s?.[q.g]; };
export const mercNext = (q) => mercStops(q)?.[q.h];
export function mercSees(q, x, z) {
  const s = mercNext(q);
  return !!s && Math.hypot(x - s.x, z - s.z) <= s.r;
}
// 저장한 것을 다시 검사 (이상하면 처음부터)
export function cleanMerc(mc) {
  if (!mc || typeof mc.d !== 'string' || !Array.isArray(mc.ok)) return mercDay(null);
  const n = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
  const def = MERCS[mercNo(mc.q?.m)], q = mc.q, k = Number.isInteger(q?.k) && def?.q.list[q.k] ? q.k : 0;
  const good = def && (def.at ? !!def.at[q.g] && !!GROUNDS[q.g] : q.g === '');
  return { d: mc.d.slice(0, 10), ok: [...new Set(mc.ok)].filter((id) => mercNo(id) >= 0), q: good ? { m: q.m, k, g: q.g, n: def.q.list[k].n, h: n(q.h, def.q.list[k].n), xp: n(q.xp, 1e6), c: n(q.c, 1e6) } : null };
}
