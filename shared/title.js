// 칭호: 머리 위 이름 위에 뜨고, 하나만 달 수 있다. 달면 칭호마다 다른 효과 (방어구처럼 abilitiesOf 의 arm 에 더한다)
// 얻는 조건은 저장된 것(레벨·직업·스킬·도감·돈·옷·도구·방어구·강화·가방·던전·메인 퀘스트·집)과 놀이·마을 기록(Player.st)으로 따진다. 단 것은 Player.ti 에 저장
// 기간제 칭호(days 가 있음): 받은 순간부터 days 일만 쓸 수 있다. 받은 칭호와 끝나는 때는 Player.tt 'id:끝나는초,…' 에 저장.
// 기한이 지나면 목록에 흐리게 남고 달 수 없다 (달고 있던 것은 서버가 뗀다). 다시 받으면 기한이 새로 늘어난다
import { levelOf, FISH, BUGS, JOBS, JOB2, mainChDone, ELEMENTS, STONE_UP } from './world.js';
import { ARMOR_BY_ID, ARMOR_TIERS } from './armor.js';
import { enhOf, ENH_MAX } from './forge.js';
import { clothList } from './clothes.js';
import { DUNGEONS, DG_DIFFS, dgClearBit, dgOpenKinds, DESERT_READY } from './dungeon.js';
import { ro } from './josa.js';

// p: 서버 Player 또는 화면이 받은 같은 칸들 (dex 는 MapSchema 나 보통 객체) · x: Player 에 없는 것 { hl: 집 Lv }
const list = (s) => String(s ?? '').split(',').filter(Boolean);
const dexOf = (p) => (p.dex?.entries ? [...p.dex.entries()] : Object.entries(p.dex ?? {}));
const lvOf = (p) => levelOf(p.xp ?? 0).lv;
const FISH_BY = Object.fromEntries(FISH.map((f) => [f.id, f]));
const BUG_BY = Object.fromEntries(BUGS.map((b) => [b.id, b]));
const fishes = (p, ok = () => true) => dexOf(p).filter(([k]) => FISH_BY[k] && ok(FISH_BY[k]));
const bugs = (p, ok = () => true) => dexOf(p).filter(([k]) => BUG_BY[k] && ok(BUG_BY[k]));
const caught = (rows) => rows.reduce((a, [, n]) => a + n, 0); // 잡은 마릿수 모두
const allOf = (where) => FISH.filter((f) => f.where === where).length;
const cleared = (p, d, diff) => ((p.dc ?? 0) & dgClearBit(d, diff)) !== 0;
const maxEnh = (p) => Math.max(0, ...Object.values(enhOf(p.en)));
const fullSet = (p, tier) => { const own = list(p.ao); return Object.values(ARMOR_BY_ID).filter((a) => a.tier === tier).every((a) => own.includes(a.id)); };
const snowmen = (p) => dexOf(p).find(([k]) => k === 'snowman')?.[1] ?? 0;

// 놀이·마을 기록 (Player.st { 열쇠: 수 }): 칭호를 따지려고 서버가 센다 (stBump). 열쇠:
//   raceWin 달리기 1등 (3명 이상) · raceLast 꼴찌 (3명 이상) · raceGrab 친구 잡기 · duelWin 대결 이김 · duelTdm 데스매치 이김 · duelLose 대결 짐
//   burgerTop 햄버거 5단계에서 코인 가장 많이 받은 판 · donTotal 기부한 돈 모두 · donBig 한 번에 가장 많이 낸 돈 · donFeast 내 기부로 잔치가 열린 수
//   pvpHit 친구 때림 · pvpHurt 친구에게 맞음 · pvpCuff 수갑 참 · balloon 선물 풍선 터뜨림 · catGift 고양이에게 선물 받음 · snowFriend 친구와 함께 만든 눈사람
//   rushBest 몬스터 러시 최고 라운드 · rushAt 그 기록을 세운 때(초) · rushClear 몬스터 러시를 끝까지 깬 수
//   abyssBest 지하 던전에서 가장 깊이 지난 층 · abyssAt 그 기록을 세운 때(초)
//   daily 일일 퀘스트 보상 받음 · dgParty 4명 파티로 던전 보스 · dgSolo 혼자 매우 어려움 던전 보스
export const stOf = (p, k) => (p.st?.get ? p.st.get(k) : p.st?.[k]) ?? 0;
export function stBump(p, k, n = 1) { if (p?.st) p.st.set(k, Math.min(4e9, stOf(p, k) + n)); }
export function stMax(p, k, v) { if (p?.st && v > stOf(p, k)) p.st.set(k, Math.min(4e9, v)); }

// 칭호 분류 (칭호 창 탭 차례)
export const TITLE_CATS = { grow: '성장', job: '직업', collect: '수집', life: '생활', adv: '모험', play: '놀이터', town: '마을', rich: '살림', event: '기간제' };

// fx: 효과 (armorBonus 와 같은 이름: hp 최대 체력 · def 방어력 · move 빠르기 배수 · acc 명중치 · avoid 회피치 · resist { 속성: 비율 })
//     칭호에만 있는 것: mp 최대 마나 · crit 치명타 확률(0.01 = 1%p) · elemAtk { 속성: 비율 }
// has(p, x): 얻었나 · 기간제는 has 대신 tt 로 따진다
// 칭호인 만큼 얻기 어렵게 (2026-12-19 선생님): 아무나 처음부터 가진 칭호는 없다. 한 콘텐츠에 횟수 단계만 늘어놓지 않고 콘텐츠마다 다른 일로
const T = {};
const add = (cat, rows) => { for (const [id, name, how, fx, has, more] of rows) T[id] = { cat, name, how, fx, has, ...more }; };
const st = (k, n) => Object.assign((p) => stOf(p, k) >= n, { k, n }); // k·n: 칭호 창에 '지금 / 목표' 를 보이려고

// ── 성장: 레벨·스킬·메인 퀘스트 ──
add('grow', [
  ['lv25', '단련된 모험가', 'Lv 25 되기', { hp: 25, mp: 15 }, (p) => lvOf(p) >= 25],
  ['lv40', '노련한 영웅', 'Lv 40 되기', { hp: 45, def: 3 }, (p) => lvOf(p) >= 40],
  ['lv60', '마을의 전설', 'Lv 60 되기', { hp: 70, def: 5, crit: 0.02 }, (p) => lvOf(p) >= 60],
  ['skill12', '기술의 달인', '스킬 12개 배우기', { mp: 40, crit: 0.01 }, (p) => list(p.sk).length >= 12],
  ['mq9', '숲과 늪의 기록자', '메인 퀘스트 9장 끝내기', { hp: 30, resist: { grass: 0.03, water: 0.03 } }, (p) => mainChDone(p.mq) >= 9],
  // id 는 예전 그대로 mqAll (저장된 칭호 유지) · 메인 퀘스트는 늪 다음 지역과 함께 장이 더 늘어나므로 '모두'가 아니라 13장으로 묶는다 (2026-12-21)
  ['mqAll', '숲과 늪의 영웅', '메인 퀘스트 13장 끝내기', { hp: 50, def: 3, crit: 0.02 }, (p) => mainChDone(p.mq) >= 13],
  ...(DESERT_READY ? [['mq16', '지도를 뒤집은 탐험가', '메인 퀘스트 16장 끝내기', { hp: 60, def: 4, resist: { fire: 0.03, ground: 0.03 } }, (p) => mainChDone(p.mq) >= 16]] : []), // 사막이 열리면 저절로 생김
]);

// ── 직업: 1차 직업으로 Lv 25 · 2차 직업으로 Lv 45 (그 직업 쪽 능력) ──
const JOB_FX = { warrior: { hp: 30 }, archer: { acc: 4 }, mage: { mp: 30 }, thief: { avoid: 4 }, healer: { hp: 15, mp: 15 } };
const JOB_TITLE = { warrior: '검을 든 전사', archer: '바람의 궁수', mage: '마법 견습생', thief: '그림자 도적', healer: '마음 따뜻한 힐러' };
add('job', Object.keys(JOB_FX).map((j) => [`job_${j}`, JOB_TITLE[j], `${ro(JOBS[j].name)} Lv 25 되기`, JOB_FX[j], (p) => p.job === j && lvOf(p) >= 25]));
const J2_FX = {
  knight: [{ def: 4, hp: 20 }, '왕국의 기사'], dual: [{ crit: 0.02, move: 1.02 }, '쌍검의 춤꾼'], great: [{ hp: 40 }, '거대한 칼날'],
  long: [{ acc: 4, crit: 0.01 }, '먼 곳의 명사수'], cross: [{ acc: 3, def: 2 }, '철벽 석궁수'], hunt: [{ move: 1.03, acc: 2 }, '숲의 사냥꾼'],
  flame: [{ elemAtk: { fire: 0.06 } }, '불꽃의 주인'], frost: [{ elemAtk: { ice: 0.06 } }, '얼음 마녀'], storm: [{ elemAtk: { electric: 0.06 } }, '번개를 부르는 자'],
  rogue: [{ avoid: 4, crit: 0.01 }, '골목의 로그'], ninja: [{ move: 1.04, avoid: 2 }, '그림자 닌자'], assassin: [{ crit: 0.03 }, '밤의 어쌔신'],
};
add('job', Object.keys(JOB2).filter((k) => J2_FX[k]).map((k) => [`j2_${k}`, J2_FX[k][1], `${ro(JOB2[k].name)} Lv 45 되기`, J2_FX[k][0], (p) => p.j2 === k && lvOf(p) >= 45]));

// ── 수집: 물고기·곤충 도감 (물가마다 · 전설 모두 · 많이 잡기) ──
add('collect', [
  ['fishAll', '물고기 박사', '물고기 모두 잡기', { resist: { water: 0.08 }, hp: 30 }, (p) => fishes(p).length >= FISH.length],
  ['fish500', '강태공', '물고기 500마리 잡기', { mp: 30 }, (p) => caught(fishes(p)) >= 500],
  ['river', '강의 친구', '강 물고기 모두 잡기', { resist: { water: 0.04 } }, (p) => fishes(p, (f) => f.where === 'river').length >= allOf('river')],
  ['sea', '바다 사나이', '바다 물고기 모두 잡기', { hp: 25 }, (p) => fishes(p, (f) => f.where === 'sea').length >= allOf('sea')],
  ['creek', '개울 탐험가', '개울 물고기 모두 잡기', { move: 1.02, avoid: 1 }, (p) => fishes(p, (f) => f.where === 'creek').length >= allOf('creek')],
  ['swampFish', '늪의 낚시꾼', '늪 물고기 모두 잡기', { resist: { dark: 0.04, grass: 0.03 } }, (p) => fishes(p, (f) => f.where === 'swamp').length >= allOf('swamp')],
  ...(DESERT_READY ? [
    ['oasisFish', '오아시스의 낚시꾼', '오아시스 물고기 모두 잡기', { resist: { fire: 0.04, water: 0.03 } }, (p) => fishes(p, (f) => f.where === 'oasis').length >= allOf('oasis')],
    ['desertBug', '모래밭 곤충 학자', '사막 곤충 모두 잡기', { resist: { ground: 0.04 }, avoid: 1 }, (p) => bugs(p, (b) => b.desert).length >= BUGS.filter((b) => b.desert).length],
  ] : []),
  ['fishLegend', '전설을 낚은 자', `전설 물고기 ${FISH.filter((f) => f.rarity === 'legend').length}종 모두 잡기`, { crit: 0.02, acc: 2 }, (p) => fishes(p, (f) => f.rarity === 'legend').length >= FISH.filter((f) => f.rarity === 'legend').length],
  ['bugAll', '곤충 백과사전', '곤충 모두 잡기', { avoid: 4, resist: { grass: 0.06 } }, (p) => bugs(p).length >= BUGS.length],
  ['bug300', '잠자리채 명인', '곤충 300마리 잡기', { acc: 3 }, (p) => caught(bugs(p)) >= 300],
  ['bugLegend', '황금 곤충 사냥꾼', `전설 곤충 ${BUGS.filter((b) => b.rarity === 'legend').length}종 모두 잡기`, { crit: 0.02, avoid: 1 }, (p) => bugs(p, (b) => b.rarity === 'legend').length >= BUGS.filter((b) => b.rarity === 'legend').length],
]);

// ── 생활: 도구·돌·강화·가방 ──
add('life', [
  ['toolsAll', '만능 일꾼', '도구·무기 20가지 가지기', { hp: 20, def: 1 }, (p) => list(p.own).length >= 20],
  ['stoneAll', '돌 장인', `돌로 바꿀 수 있는 도구 ${Object.keys(STONE_UP).length}가지 모두 바꾸기`, { def: 3 }, (p) => Object.keys(STONE_UP).every((k) => list(p.up).includes(k))],
  ['enh7', '불꽃 대장장이', '제련소 강화 +7 만들기', { crit: 0.02, elemAtk: { fire: 0.03 } }, (p) => maxEnh(p) >= 7],
  ['enhMax', '전설의 대장장이', `제련소 강화 +${ENH_MAX} 만들기`, { crit: 0.03, def: 2 }, (p) => maxEnh(p) >= ENH_MAX],
  ['bag7', '보부상', '가방 Lv 7 되기', { hp: 20, move: 1.02 }, (p) => (p.bl ?? 0) >= 7],
]);

// ── 모험: 던전 (던전마다 매우 어려움 · 모두 · 파티 · 혼자) · 높은 방어구 세트 ──
const DG_FX = [{ hp: 30, def: 2 }, { hp: 40, def: 3 }, { resist: { water: 0.06 }, elemAtk: { electric: 0.04 } }, { resist: { ground: 0.06 }, hp: 30 }, { resist: { fire: 0.06 }, hp: 40 }];
const HARD = DG_DIFFS.length - 1;
add('adv', [
  ...dgOpenKinds().map((i) => [DUNGEONS[i], i]).map(([d, i]) => [ // 아직 닫힌 사막 던전은 빼고 (열리면 저절로 생김)
    `dg${i}hard`, `${d.name}의 악몽`, `${d.name} ${DG_DIFFS[HARD].name} 깨기`, DG_FX[i] ?? { def: 2 }, (p) => cleared(p, i, HARD)]),
  ['dgAllHard', '던전 마스터', `모든 던전 ${DG_DIFFS[HARD].name} 깨기`, { hp: 60, def: 4, crit: 0.02 }, (p) => dgOpenKinds().every((i) => cleared(p, i, HARD))],
  ['dgParty', '든든한 파티원', '4명 파티로 던전 보스 20번 쓰러뜨리기', { hp: 30, def: 2 }, st('dgParty', 20)],
  ['rush10', '풋내기 파수꾼', '몬스터 러시 10라운드 깨기', { hp: 20 }, st('rushBest', 10)],
  ['rush20', '든든한 파수꾼', '몬스터 러시 20라운드 깨기', { hp: 30, def: 2 }, st('rushBest', 20)],
  ['rush30', '야영지 지킴이', '몬스터 러시 30라운드를 모두 깨기', { hp: 50, def: 3, crit: 0.02 }, st('rushBest', 30)],
  ['abyss5', '굴 탐험가', '지하 던전 5층 지나기', { hp: 20 }, st('abyssBest', 5)],
  ['abyss10', '깊은 굴 탐험가', '지하 던전 10층 지나기', { hp: 30, def: 2 }, st('abyssBest', 10)],
  ['abyss20', '땅속 끝을 본 사람', '지하 던전 20층 지나기', { hp: 50, def: 3, crit: 0.02 }, st('abyssBest', 20)],
  ['dgSolo', '고독한 영웅', `혼자서 ${DG_DIFFS[HARD].name} 던전 보스 쓰러뜨리기`, { crit: 0.03, avoid: 3 }, st('dgSolo', 1)],
]);
const SET_FX = { bear: { hp: 40 }, forest: { resist: { grass: 0.05 }, avoid: 2 }, swamp: { resist: { water: 0.05, dark: 0.03 }, def: 2 },
  ...(DESERT_READY ? { desert: { resist: { fire: 0.05, ground: 0.03 }, def: 3 } } : {}) }; // 사막이 열려야 목록에 보인다
add('adv', Object.keys(ARMOR_TIERS).filter((t) => SET_FX[t]).map((t) => [`set_${t}`, `${ARMOR_TIERS[t].name} 갑옷 수집가`, `${ARMOR_TIERS[t].name} 방어구 세 부위 모두 만들기`, SET_FX[t], (p) => fullSet(p, t)]));

// ── 놀이터: 장애물 달리기 · 활쏘기 대결 · 햄버거 가게 · 눈사람 ──
add('play', [
  ['raceKing', '달리기 왕', '장애물 달리기 1등 20번 (3명 이상)', { move: 1.04 }, st('raceWin', 20)],
  ['raceLast', '느긋한 거북이', '장애물 달리기 꼴찌 10번 (3명 이상)', { def: 3, hp: 20 }, st('raceLast', 10)],
  ['raceGrab', '붙잡기 장인', '달리기에서 친구 100번 붙잡기', { acc: 3 }, st('raceGrab', 100)],
  ['duelKing', '대결장의 왕', '활쏘기 대결 30번 이기기', { acc: 3, crit: 0.02 }, st('duelWin', 30)],
  ['duelTdm', '데스매치 생존자', '데스매치 10번 이기기', { hp: 30, avoid: 2 }, st('duelTdm', 10)],
  ['duelLose', '칠전팔기', '활쏘기 대결 30번 지기', { hp: 40 }, st('duelLose', 30)],
  ['burger', '햄버거 장인', '햄버거 가게 5단계에서 돈을 가장 많이 받은 판 5번', { mp: 30, move: 1.02 }, st('burgerTop', 5)],
  ['snowFriend', '함께 만든 겨울', '친구와 함께 눈사람 10개 만들기', { resist: { ice: 0.06 }, elemAtk: { ice: 0.03 } }, st('snowFriend', 10)],
  ['snow30', '겨울 왕국 건축가', '눈사람 30개 만들기', { resist: { ice: 0.08 } }, (p) => snowmen(p) >= 30],
]);

// ── 마을: 기부함 · 친구 때리기 · 선물 풍선 · 고양이 · 일일 퀘스트 ──
add('town', [
  ['donAngel', '기부 천사', '기부함에 모두 100,000원 내기', { hp: 30, mp: 20 }, st('donTotal', 100000)],
  ['donBig', '통 큰 기부왕', '기부함에 한 번에 20,000원 내기', { hp: 25, crit: 0.01 }, st('donBig', 20000)],
  ['donFeast', '잔치의 주인공', '내가 낸 돈으로 마을 잔치 열기', { hp: 30, mp: 30 }, st('donFeast', 1)],
  ['pvpHit', '동네 장난꾸러기', '잠자리채·무기로 친구 300번 때리기', { avoid: 3 }, st('pvpHit', 300)],
  ['pvpHurt', '동네북', '친구에게 300번 맞기', { def: 3, hp: 20 }, st('pvpHurt', 300)],
  ['pvpCuff', '전과 5범', '친구를 너무 때려 수갑 5번 차기', { move: 1.03 }, st('pvpCuff', 5)],
  ['balloon', '풍선 사냥꾼', '새총으로 선물 풍선 30번 터뜨리기', { acc: 4 }, st('balloon', 30)],
  ['catGift', '고양이의 친구', '고양이에게 선물 30번 받기', { avoid: 2, mp: 20 }, st('catGift', 30)],
  ['daily', '성실한 학생', '일일 퀘스트 보상 100번 받기', { hp: 25, mp: 25 }, st('daily', 100)],
]);

// ── 살림: 돈·옷·집 ──
add('rich', [
  ['c1m', '황금 손', '1,000,000원 모으기', { crit: 0.02, hp: 30 }, (p) => (p.c ?? 0) >= 1000000],
  ['cloth50', '패셔니스타', '옷 50벌 가지기', { avoid: 3, move: 1.01 }, (p) => clothList(p.cl).length >= 50],
  ['home10', '대저택 주인', '집 Lv 10 되기', { hp: 50, def: 2 }, (p, x) => (x?.hl ?? 0) >= 10],
]);

// ── 기간제: 레이드 (쓰러뜨린 때부터) ──
add('event', [
  ['raid', '레이드 용사', '이벤트 레이드 보스 쓰러뜨리기', { hp: 30, acc: 2 }, null, { days: 7 }],
  ['raidTop', '레이드 선봉장', '레이드 기여도 상위권 들기', { hp: 40, crit: 0.02 }, null, { days: 7 }],
  ['raidBest', '레이드 영웅', '레이드 기여도 1등 하기', { hp: 50, crit: 0.03, def: 2 }, null, { days: 7 }],
]);

export const TITLES = T;

// tt 글자 → { id: 끝나는 때(ms) } (모르는 칭호·기간제가 아닌 것은 버린다)
export function titleTimes(tt) {
  const out = {};
  for (const part of String(tt ?? '').split(',')) {
    const [id, sec] = part.split(':');
    if (TITLES[id]?.days && Number(sec) > 0) out[id] = Number(sec) * 1000;
  }
  return out;
}
const timesText = (t) => Object.entries(t).map(([id, ms]) => `${id}:${Math.round(ms / 1000)}`).join(',');
// 기간제 칭호를 준다: 새 tt 글자 (from: 받은 때 ms. 이미 더 늦게 끝나면 그대로) · ms: 기간을 바꿔 줄 때 (테스트 명령)
// keep: false 면 지금 기한을 무시하고 새로 정한다 (테스트 명령으로 짧게 줄 때)
export function grantTitle(tt, id, from = Date.now(), ms = (TITLES[id]?.days ?? 0) * 86400000, keep = true) {
  const t = titleTimes(tt);
  if (!TITLES[id]?.days) return timesText(t);
  t[id] = Math.max(keep ? t[id] ?? 0 : 0, from + ms);
  return timesText(t);
}
// 기간제 칭호가 끝나는 때 (ms, 안 받았으면 0)
export const titleUntil = (id, p) => titleTimes(p.tt)[id] ?? 0;
// 지금 달 수 있나 (기간제는 기한 안에만) · x: { hl: 집 Lv }
export const titleOk = (id, p, now = Date.now(), x = {}) => (TITLES[id]?.days ? titleUntil(id, p) > now : !!TITLES[id]?.has(p, x));
// 단 칭호 이름 (없으면 빈 글자)
export const titleName = (id) => TITLES[id]?.name ?? '';
// 기록으로 얻는 칭호의 [지금, 목표] (아니면 null)
export const titleProg = (id, p) => (TITLES[id]?.has?.k ? [Math.min(stOf(p, TITLES[id].has.k), TITLES[id].has.n), TITLES[id].has.n] : null);

// 효과를 한 줄로 (칭호 창)
export function titleFxText(fx = {}) {
  const el = (e) => ELEMENTS[e]?.name ?? e;
  return [
    fx.hp && `최대 체력 +${fx.hp}`,
    fx.mp && `최대 마나 +${fx.mp}`,
    fx.def && `방어력 +${fx.def}`,
    fx.move && `빠르기 +${Math.round((fx.move - 1) * 100)}%`,
    fx.acc && `명중치 +${fx.acc}`,
    fx.avoid && `회피치 +${fx.avoid}`,
    fx.crit && `치명타 +${Math.round(fx.crit * 100)}%`,
    ...Object.entries(fx.resist ?? {}).map(([e, v]) => `${el(e)} 내성 +${Math.round(v * 100)}%`),
    ...Object.entries(fx.elemAtk ?? {}).map(([e, v]) => `${el(e)} 공격력 +${Math.round(v * 100)}%`),
  ].filter(Boolean).join(' · ');
}

// 방어구 효과(armorBonus)에 칭호 효과를 더한 새 묶음
export function withTitle(arm, id) {
  const fx = TITLES[id]?.fx;
  if (!fx) return arm;
  const sum = (a = {}, b = {}) => { const o = { ...a }; for (const [e, v] of Object.entries(b)) o[e] = (o[e] ?? 0) + v; return o; };
  return {
    ...arm,
    hp: arm.hp + (fx.hp ?? 0),
    mp: (arm.mp ?? 0) + (fx.mp ?? 0),
    def: Math.round((arm.def + (fx.def ?? 0)) * 10) / 10,
    move: arm.move * (fx.move ?? 1),
    acc: arm.acc + (fx.acc ?? 0),
    avoid: arm.avoid + (fx.avoid ?? 0),
    crit: (arm.crit ?? 0) + (fx.crit ?? 0),
    resist: sum(arm.resist, fx.resist),
    elemAtk: sum(arm.elemAtk, fx.elemAtk),
  };
}
