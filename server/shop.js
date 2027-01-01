// 상점 (서버): 상점 건물 계산대 가까이에서 가방 물건과 도구·무기를 팔아 C를 받고, C로 꽃씨를 산다 (sellTool: 도구 이름 · 값은 shared/shop.js)
// 화면과 주고받는 것:
//   학생 → 서버  sell: [물건 id, 개수] · sellTool: 도구 이름 · buy: [상품 id, 개수] · make: 만들 것 id (작업장 터의 작업대) · repair: [고칠 도구 이름, 남은 횟수] (제련대) · enhance: 무기·방어구 id (제련대, shared/forge.js) · toolBroke: 도구 이름 (다 닳아 부서짐)
//                tut: 튜토리얼에서 다 한 단계 수 · mq: 메인 퀘스트에서 다 한 단계 수 (레벨·전직 조건을 서버가 다시 본다) · questTalk: 메인 퀘스트를 고양이에게 받거나 알림
//                questMeet: 말을 걸어야 넘어가는 단계의 번호 (그 고양이 곁에서 · 심부름이면 물건을 건넨다)
//                questTake: 훈련소에서 받을 직업·스킬 퀘스트 id (shared/world.js trainQuests)
//                wear: 방어구 id (입었으면 벗고, 아니면 그 부위에 입는다 · shared/armor.js)
//                title: 칭호 id (얻은 칭호만, 같은 칭호·빈 글자면 뗀다 · shared/title.js)
//                magic: [무기·방어구 id, 속성] · magicUp: 무기 id (속성 강화) · magicClear: 무기 id (해제하고 룬 돌려받기) (마법탑 부여대 · shared/magic.js)
//   서버 → 학생  magicked: [id, 속성, 내성%(무기는 0)] · magicUpped: [id, 속성, 새 단계] · magicCleared: [id, 속성, 돌려받은 룬 수] · sold: [물건 id, 개수, 받은 C] · soldTool: [이름, 받은 C] · bought: [상품 id, 개수, 쓴 C] · made: 만든 것 id · repaired: 도구 이름 · enhanced: [id, 'up'|'keep'|'down'|'break', 새 수치] · shopNo: 못 한 까닭
import { titleOk } from '../shared/title.js';
import { SMITHY_BENCH, SHOP_IN_COUNTER, FLOWER_COUNTER, FLOWER_LOT, TRAIN_LOT, roomAt } from '../shared/house.js';
import { CATS } from '../shared/cats.js';
import { skillQuestXp, trainQuests, questList, doneList, LV40_QUESTS, job2Final, jobActive, SEED_BY_ID, fromCm, levelOf, xpAt, SKILLS, SKILL_QUESTS, STRIKE_QK, strikeStep, JOB_LEVEL, passiveId, job2Active, monsterStats, MONSTERS, TUT_STEPS, TUT_REWARDS, MAIN_STEPS, MAIN_QUEST, mainOpen, mainMeet, mainHunt, huntGot, huntText, mainStop, holdsAll, mainTalk, mainLimit, mainGain, mainEndXp, upList, STONE_UP, JOB2, job2Open, job2Options, PHARM_BENCH, FORGE_BENCH, MAGIC_BENCH, ACTIVE_QUEST, activeStep, FIELD_BOSS } from '../shared/world.js';
import { job2Complete, job2Finish } from './job2.js';
import { SHOP_REACH, MONEY_MAX, sellPrice, GOOD_BY_ID, RECIPE_BY_ID, cannotMake, makePrice, cannotRepair, repairRecipe, cannotSell, toolSell, BUY_LEVEL, lvGa, ownList, ownText, bagRoom, fullText, copyBagFree } from '../shared/shop.js';
import { pickMat, takeMats, buildLevel } from '../shared/ages.js';
import { ARMOR_BY_ID, armorList, wornList, toggleWear, betterArmor } from '../shared/armor.js';
import { enhOf, enhText, enhCost, cannotEnhance, enhRoll, enhKind } from '../shared/forge.js';
import { magicOf, magicText, magicDrop, magicKind, magicCost, cannotMagic, pickParts, resistPct, weaponMagic, cannotUp, upCost, cannotClear, clearFee, runesIn } from '../shared/magic.js';
import { RUNE_BY_EL } from '../shared/runes.js';
import { eun } from '../shared/josa.js';

export const TUT_MAX = 60; // 튜토리얼 단계 수의 넉넉한 끝 (저장 값 검사용. 예전 튜토리얼은 44단계까지 있어서, 그 값이 남아 있어도 '다 마침'으로 읽는다)
export const MQ_MAX = 200; // 메인 퀘스트 단계 수의 넉넉한 끝 (저장 값 검사용)

const SHOP_GAP = 200; // 너무 빠른 연속 사고팔기는 무시 (ms)

// 배운 스킬: 서버 Player.sk 는 쉼표로 이은 스킬 id ('strike')
export const skillList = (s) => String(s ?? '').split(',').filter((k) => Object.hasOwn(SKILLS, k));
// 스킬 퀘스트: 레벨이 되고 아직 안 배웠고 훈련소에서 받았으면(Player.tq) 열려 있다
//   강타 (Player.qk): 누구나, 나무 몽둥이로 때린 수를 다 채우면 배우고 → 단축키에 넣고 → 한 번 써야 끝난다 (경험치는 그때, strikeStep) (직업 강타는 전직하면 저절로: shared/world.js JOB_STRIKE)
//   직업 패시브 (Player.pk 가 쌓은 양, PASSIVE_QUESTS): 전직한 뒤 그 패시브 레벨(15·25)부터, 지금 직업의 패시브를 Lv 차례대로 하나씩
//     (하나를 배우면 pk 를 0으로 비우고 다음 패시브를 센다)
//   직업 액티브 Lv 20 (Player.aq, ACTIVE_QUEST): 전직한 뒤 Lv 20 부터 1단계(몬스터 수) → 2단계(필드보스)
//   2차 직업 액티브 Lv 35 (Player.js·jn, JOB2_QUESTS): 2차 전직한 뒤 Lv 35 부터 두 단계. 세는 것은 server/job2.js
const questReady = (p, id) => !!id && (SKILLS[id].job === '' || p.job === SKILLS[id].job) && levelOf(p.xp).lv >= SKILLS[id].lv && !skillList(p.sk).includes(id);
// 훈련소에서 받은 퀘스트인지 (tq 가 아예 없으면 훈련소가 생기기 전 자료: 받은 것으로 본다)
export const questTaken = (p, id) => p.tq === undefined || questList(p.tq).includes(id);
export const questOpen = (p, id) => questReady(p, id) && questTaken(p, id);
const canTake = (p) => trainQuests({ lv: levelOf(p.xp).lv, job: p.job, j2: p.j2, sk: skillList(p.sk), qd: doneList(p.qd) }).filter((id) => !questList(p.tq).includes(id));
// 지금 할 수 있는 직업·스킬 퀘스트를 모두 받은 것으로 (훈련소가 아직 없는 마을 · 훈련소가 생기기 전 저장)
export function takeAllQuests(p) {
  const ids = canTake(p);
  if (ids.length) p.tq = [...questList(p.tq), ...ids].join(',');
}
export const learn = (p, id) => { p.sk = [...skillList(p.sk), id].join(','); p.xp += skillQuestXp(id); }; // 스킬 퀘스트로 배울 때만 온다
// 강타: 배우면 단축키에 넣는 단계로 (경험치는 써 볼 때 준다)
function learnStrike(p) { p.sk = [...skillList(p.sk), 'strike'].join(','); p.qk = STRIKE_QK.slot; }
function endStrike(p) { p.qk = STRIKE_QK.done; p.xp += skillQuestXp('strike'); }
// 스킬 칸이 바뀜 (slots: 칸마다 스킬 id 또는 null) → 강타 퀘스트 2단계: 강타를 넣었으면 다음 단계로
export function questSlots(p, slots) { if (p && strikeStep(p.qk, skillList(p.sk)) === 2 && slots.includes('strike')) p.qk = STRIKE_QK.use; }
// 강타를 씀 → 3단계 끝
export function questStrike(p) { if (p && strikeStep(p.qk, skillList(p.sk)) === 3) endStrike(p); }
// 다 했고 필요한 도구도 가졌으면 배운다 (몬스터를 쓰러뜨릴 때와 도구를 만들 때, 경험치가 오를 때 본다)
export function checkQuest(p) {
  const q = SKILL_QUESTS.strike;
  if (questOpen(p, 'strike') && p.qk >= q.n && hasTool(p, q.need)) learnStrike(p);
  const id = nextPassive(p);
  if (questOpen(p, id) && p.pk >= SKILL_QUESTS[id].n) learnPassive(p, id);
}
// 다음에 배울 패시브 (Lv 차례) · 배우면 쌓은 양을 비워 다음 패시브를 처음부터 센다
const nextPassive = (p) => passiveId(p?.job, skillList(p?.sk));
function learnPassive(p, id) { learn(p, id); p.pk = 0; crumbs.delete(p); }
// 지금 열린 패시브 퀘스트 (없으면 null)
const openPassive = (p) => { const id = nextPassive(p); return questOpen(p, id) ? SKILL_QUESTS[id] : null; };
// 패시브 퀘스트에 n 만큼 쌓는다 (소수점은 모아 두었다가 1이 되면 더한다: 달린 거리처럼 조금씩 오는 것)
const crumbs = new WeakMap();
function passiveAdd(p, n) {
  const q = openPassive(p);
  if (!q || !(n > 0)) return;
  const all = (crumbs.get(p) ?? 0) + n;
  const whole = Math.floor(all);
  crumbs.set(p, all - whole);
  if (whole > 0) p.pk = Math.min(q.n, p.pk + whole);
  checkQuest(p);
}
// 그 학생의 액티브 스킬 퀘스트가 열려 있으면 그 스킬 id (전직했고 Lv 20 이 넘었고 아직 안 배움)
const openActive = (p) => { const id = jobActive(p?.job); return id && questOpen(p, id) ? id : null; };
// 몬스터를 맞힘 (tool: 손에 든 도구 이름) → 강타 퀘스트: 나무 몽둥이로 맞힌 것만 센다
export function questHit(p, tool) {
  const q = SKILL_QUESTS.strike;
  if (!p || tool !== q.need || !questOpen(p, 'strike') || p.qk >= q.n) return;
  p.qk += 1;
  checkQuest(p);
}
// 몬스터를 쓰러뜨림 (함께 잡은 학생마다): 퀘스트 레벨에 맞는 몬스터면 센다
// mine: 그 몬스터와 싸우며 이 학생이 { dealt 준 피해, taken 받은 피해, crit 치명타 횟수, critDmg 치명타로 준 피해, dodge 피한 횟수 } (패시브 퀘스트용, 없으면 0)
//   연달아 쓰러뜨리기(streak)는 한 마리에 1
export function questKill(p, kind, lv, mine = {}) {
  if (!p || !Object.hasOwn(MONSTERS, kind)) return;
  const L = monsterStats(kind, lv).lv;
  const aid = openActive(p); // Lv 20 액티브 스킬 퀘스트: 1단계는 수를 세고, 2단계는 필드보스를 쓰러뜨리면 배운다
  if (aid) {
    const [s1] = ACTIVE_QUEST.steps;
    if (activeStep(p.aq) === 1) { if (L >= s1.mon[0] && L <= s1.mon[1]) p.aq = Math.min(s1.n, p.aq + 1); }
    else if (kind === FIELD_BOSS.kind && L >= FIELD_BOSS.lv) learn(p, aid);
  }
  const pq = openPassive(p);
  if (pq?.mon && L >= pq.mon[0] && L <= pq.mon[1]) passiveAdd(p, pq.by === 'streak' ? 1 : mine[pq.by] ?? 0);
  mainKill(p, kind);
  checkQuest(p);
}
// 메인 퀘스트 사냥 단계: 그 몬스터면 세고 (Player.mk), 종류마다 다 잡으면 다음 단계로
function mainKill(p, kind) {
  const hunt = (p.tut ?? 0) >= TUT_STEPS ? mainHunt(p.mq ?? 0, p.mt ?? 0) : null;
  if (!hunt || !Object.hasOwn(hunt, kind)) return;
  const got = huntGot(p.mk, hunt);
  if (got[kind] >= hunt[kind]) return;
  got[kind]++;
  if (Object.keys(hunt).every((k) => got[k] >= hunt[k]) && mainTo(p, p.mq + 1)) return; // 넘어가면 mainTo 가 센 수를 비운다
  p.mk = huntText(got);
}
// 움직임 (m): 들판에서 움직인 거리 → 이동 속도 패시브(바람 걸음) 퀘스트
export function questRun(p, m) {
  if (openPassive(p)?.by === 'run') passiveAdd(p, m);
}
// 사냥터에서 마나를 씀 → 최대 마나 패시브(마나의 샘) 퀘스트
export function questMana(p, n) {
  if (openPassive(p)?.by === 'mp') passiveAdd(p, n);
}
// 사냥터에서 힐로 체력 n 을 회복시킴 → 환영 패시브 퀘스트 (server/healer.js)
export function questHeal(p, n) {
  if (openPassive(p)?.by === 'heal') passiveAdd(p, n);
}
// 쓰러짐 → 연달아 쓰러뜨리기 패시브(거인의 심장) 퀘스트는 처음부터
export function questDie(p) {
  if (openPassive(p)?.by === 'streak') { p.pk = 0; crumbs.delete(p); }
}

// 테스트 서버 전직 명령(/warrior · /knight …): 지금 직업(1차 · 2차)의 스킬을 레벨·퀘스트와 상관없이 모두 배운다 (강타도). 하던 스킬 퀘스트는 끝난 것으로, 경험치는 없다
// 돌려줌: 새로 배운 스킬 id 들
export function learnAll(p) {
  const had = skillList(p.sk);
  const ids = Object.keys(SKILLS).filter((k) => { const s = SKILLS[k]; return !had.includes(k) && !s.later && (!s.job || s.job === p.job) && (!s.j2 || s.j2 === p.j2); });
  if (ids.includes('strike')) p.qk = STRIKE_QK.done; // 단축키에 넣기 · 써 보기 단계 없이
  p.pk = 0;
  crumbs.delete(p);
  if (p.j2) { p.js = 0; p.jn = 0; p.jv = ''; } // 하던 Lv 35 스킬 퀘스트
  if (ids.length) p.sk = [...had, ...ids].join(',');
  return ids;
}

// 테스트 서버 /quest: 레벨이 모자라면 올려서 퀘스트를 모두 깬다 (튜토리얼 · 강타 · 전직 · 직업 패시브 · 2차 전직 · Lv 35 스킬)
// becomeJob(job): 전직 (index.js 의 바로 전직과 같게) · pickJob: 아직 모험가로 Lv10 이 넘었을 때 고를 직업
// 돌려줌: 깬 퀘스트 이름들
export function questClearAll(p, becomeJob, pickJob) {
  const done = [];
  const lv = () => levelOf(p.xp).lv;
  // 퀘스트를 전부 깨려면 필요한 레벨(튜토리얼 · 전직 · 가장 높은 스킬 퀘스트)까지 먼저 올린다
  const need = Math.max(JOB_LEVEL, ...TUT_REWARDS.map((r) => r[1]), ...Object.keys(SKILL_QUESTS).map((k) => SKILLS[k]?.lv ?? 0));
  const mq0 = p.mq ?? 0;
  if (lv() < need) { p.xp = xpAt(need); done.push(`Lv ${need}`); } // levelOf 가 need 가 되는 첫 경험치 (/level 과 같게)
  if (tutTo(p, TUT_STEPS)) done.push('튜토리얼'); // 튜토리얼: 지금 레벨로 끝낼 수 있는 단계까지 (화면은 tut 을 듣고 안내를 넘긴다)
  if (questReady(p, 'strike')) learnStrike(p);
  if (strikeStep(p.qk, skillList(p.sk)) > 1) { endStrike(p); done.push(`${SKILLS.strike.name} 스킬`); }
  if (!p.job && lv() >= JOB_LEVEL && pickJob) { becomeJob(pickJob); done.push('전직'); }
  for (let id = nextPassive(p); questReady(p, id); id = nextPassive(p)) { learnPassive(p, id); done.push(`${SKILLS[id].name} 스킬`); } // 지금 레벨에 열린 패시브를 차례대로 모두
  const aid = jobActive(p.job);
  if (questReady(p, aid)) { p.aq = ACTIVE_QUEST.steps[0].n; learn(p, aid); done.push(`${SKILLS[aid].name} 스킬`); } // Lv 20 액티브 스킬 퀘스트
  if (job2Open(p.job, lv(), p.j2)) { // 2차 전직: 진행 중인 갈래, 안 골랐으면 아무 갈래나
    const opts = job2Options(p.job);
    if (!job2Complete(p, p.jq || opts[Math.floor(Math.random() * opts.length)])) done.push(`${JOB2[p.j2].name} 2차 전직`);
  }
  const bid = job2Active(p.j2);
  if (questReady(p, bid)) { p.js = 0; p.jn = 0; learn(p, bid); done.push(`${SKILLS[bid].name} 스킬`); } // Lv 35 2차 액티브 스킬 퀘스트
  const fid = job2Final(p.j2); // Lv 40 스킬 퀘스트: 스킬 둘을 배우고 끝낸 것으로 (경험치도)
  if (fid && lv() >= SKILLS[fid].lv && !doneList(p.qd).includes(fid)) {
    p.js = 0; p.jn = 0; p.jv = '';
    p.sk = [...new Set([...skillList(p.sk), LV40_QUESTS[fid].passive, fid])].join(',');
    p.qd = [...doneList(p.qd), fid].join(',');
    p.xp += skillQuestXp(fid);
    done.push(`${SKILLS[fid].name} · ${SKILLS[LV40_QUESTS[fid].passive].name} 스킬`);
  }
  while (mainTo(p, MAIN_STEPS.length) || mainTold(p)); // 메인 퀘스트: 지금 레벨·전직으로 열린 장까지 (고양이와 이야기도 한 것으로)
  if ((p.mq ?? 0) > mq0) done.push(`메인 퀘스트 ${MAIN_STEPS[p.mq - 1].ch + 1}장까지`);
  return done;
}

export const TALK_REACH = 4.5; // 고양이와 이야기: 이만큼(m) 안 (화면은 4m 넘게 멀어지면 대화를 끝낸다 + 자리 어긋남)
// 튜토리얼을 n 단계까지 마쳤다: 새로 마친 단계마다 경험치 (한 번만: 되돌아가지 않으니 같은 단계로 두 번 받을 수 없다)
// 그 단계의 레벨(TUT_REWARDS)이 안 되면 거기서 멈춘다: 화면을 고쳐 'Lv 20 되기'까지 한꺼번에 넘기지 못하게. 돌려줌: 넘어갔나
export function tutTo(p, n) {
  const was = p.tut ?? 0;
  let i = was;
  for (; i < Math.min(n, TUT_STEPS) && levelOf(p.xp).lv >= TUT_REWARDS[i][1]; i++) p.xp += TUT_REWARDS[i][0];
  p.tut = i;
  return i > was;
}

// 메인 퀘스트를 n 단계까지 마쳤다: 새로 마친 단계마다 경험치 (되돌아가지 않으니 한 번만 · 장의 마지막 단계 몫은 고양이에게 알릴 때)
// 고양이에게 받은 장까지만 넘어가고, 그 단계의 장이 아직 안 열렸으면(레벨 · Lv10 전직 · Lv30 2차 전직) 거기서 멈춘다. 돌려줌: 넘어갔나
export function mainTo(p, n) {
  const was = p.mq ?? 0;
  const mt = p.mt ?? 0;
  let i = was;
  for (; i < Math.min(n, MAIN_STEPS.length, mainLimit(mt)) && mainOpen(MAIN_STEPS[i], levelOf(p.xp).lv, p.job, p.j2); i++) p.xp += mainGain(i, i + 1, mt);
  p.mq = i;
  if (i > was) p.mk = ''; // 사냥 단계에서 센 수는 다음 단계로 안 넘어간다
  return i > was;
}
// 메인 퀘스트를 준 고양이와 이야기했다: 부탁을 받거나('take'), 다 했다고 알리고 마지막 단계 경험치를 받는다('done'). 돌려줌: 한 이야기 (없으면 '')
export function mainTold(p) {
  const { ch, say } = mainTalk(p.mq ?? 0, p.mt ?? 0, levelOf(p.xp).lv, p.job, p.j2);
  if (say !== 'take' && say !== 'done') return '';
  if (say === 'done') p.xp += mainEndXp(ch);
  p.mt = (p.mt ?? 0) + 1;
  return say;
}

// 고양이에게 물건을 건넨다: { 물건: 수 } 만큼 가방에서 뺀다 (있는지는 부르는 쪽이 holdsAll 로 먼저 본다)
export function handOver(p, give) {
  for (const [id, n] of Object.entries(give ?? {})) { const left = p.bag.get(id) - n; if (left > 0) p.bag.set(id, left); else p.bag.delete(id); }
}

// 이 학생이 그 도구를 가졌는지 (index.js 에서 도끼질·삽질·낚시·곤충 잡기 전에 확인)
export const hasTool = (p, tool) => ownList(p?.own).includes(tool);

export function setupShop(room) {
  const ready = (client) => {
    const now = Date.now();
    if (now - (client.userData?.shopAt ?? 0) < SHOP_GAP) return false;
    client.userData = { ...client.userData, shopAt: now };
    return true;
  };
  const nearTo = (p, who) => Math.hypot(fromCm(p.x) - who.x, fromCm(p.z) - who.z) <= SHOP_REACH + 0.8; // 걷는 중 어긋남을 조금 봐준다
  const near = (p) => nearTo(p, SHOP_IN_COUNTER); // 상점 안 계산대 (바깥 계산대는 없앴다: 앞문으로 들어가 안에서 사고판다)
  // 꽃집 안 (꽃집 Lv1 부터 · 계산대든 랙돌 곁이든): 꽃씨를 사고판다
  const atFlower = (p) => buildLevel(room.village, 'seed') >= 1 && (nearTo(p, FLOWER_COUNTER) || roomAt(fromCm(p.x), fromCm(p.z)) === FLOWER_LOT);

  room.onMessage('sell', (client, m) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || !Array.isArray(m) || !ready(client)) return;
    const [id] = m;
    if (typeof id !== 'string' || id.length > 40) return;
    const shopLv = buildLevel(room.village, 'shop');
    if (!(SEED_BY_ID[id] && atFlower(p))) { // 꽃씨는 꽃집에서도 판다
      if (shopLv < 1) { client.send('shopNo', '상점이 아직 없어요. 상점 터 표지판 앞에서 X를 눌러 다 같이 지어요'); return; }
      if (!near(p)) { client.send('shopNo', '상점 계산대에 더 가까이 가 봐요'); return; }
      const shut = cannotSell(id, shopLv);
      if (shut) { client.send('shopNo', shut); return; }
    }
    const price = sellPrice(id);
    const have = p.bag.get(id) ?? 0;
    if (!price || have <= 0) return;
    const n = Math.max(1, Math.min(have, Math.floor(Number(m[1])) || 1));
    const gain = price * n;
    if (have - n > 0) p.bag.set(id, have - n); else p.bag.delete(id);
    p.c = Math.min(MONEY_MAX, (p.c ?? 0) + gain);
    client.send('sold', [id, n, gain]);
  });

  // 도구·무기 팔기: 도구 이름 → 값의 반을 받고, 가진 것에서 뺀다 (부서진 것과 같게: 돌 바꿈·강화도 사라짐 · 다시 만들 수 있다)
  room.onMessage('sellTool', (client, tool) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || typeof tool !== 'string' || !ready(client)) return;
    if (buildLevel(room.village, 'shop') < 1) { client.send('shopNo', '상점이 아직 없어요'); return; }
    if (!near(p)) { client.send('shopNo', '상점 계산대에 더 가까이 가 봐요'); return; }
    const own = ownList(p.own);
    const up = upList(p.up);
    const t = own.includes(tool) && toolSell(tool, up);
    if (!t) return;
    p.own = ownText(own.filter((x) => x !== tool));
    if (up.includes(tool)) p.up = up.filter((x) => x !== tool).join(',');
    const en = enhOf(p.en);
    if (en[tool]) { delete en[tool]; p.en = enhText(en); }
    p.mg = magicDrop(p.mg, tool);
    p.c = Math.min(MONEY_MAX, (p.c ?? 0) + t.price);
    client.send('soldTool', [t.name, t.price]);
  });

  room.onMessage('buy', (client, m) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || !Array.isArray(m) || !ready(client)) return;
    const g = typeof m[0] === 'string' && Object.hasOwn(GOOD_BY_ID, m[0]) ? GOOD_BY_ID[m[0]] : null;
    if (!g) return;
    // 꽃씨는 상점 계산대(상점 Lv4 부터)나 꽃집 안(꽃집 Lv1 부터)에서 산다
    if (!atFlower(p)) {
      if (buildLevel(room.village, 'shop') < BUY_LEVEL) { client.send('shopNo', `상점이 ${lvGa(BUY_LEVEL)} 되면 꽃씨를 살 수 있어요 (꽃집에서도 팔아요)`); return; }
      if (!near(p)) { client.send('shopNo', '상점 계산대에 더 가까이 가 봐요'); return; }
    }
    const own = ownList(p.own);
    let n = 1;
    if (g.tool) {
      if (own.includes(g.tool)) { client.send('shopNo', `${eun(g.name)} 이미 가지고 있어요`); return; }
    } else {
      const have = p.bag.get(g.item) ?? 0;
      const room1 = bagRoom(p.bag, g.item, p.bl);
      n = Math.max(1, Math.min(room1, Math.floor(Number(m[1])) || 1));
      if (room1 <= 0) { client.send('shopNo', fullText(p.bag, g.item, g.name)); return; }
    }
    const cost = g.price * n;
    if ((p.c ?? 0) < cost) { client.send('shopNo', `돈이 모자라요. ${cost}원이 있어야 해요`); return; }
    p.c -= cost;
    if (g.tool) p.own = ownText([...own, g.tool]);
    else p.bag.set(g.item, (p.bag.get(g.item) ?? 0) + n);
    client.send('bought', [g.id, n, cost]);
  });

  // 만들기·고치기 값 내기: 돈과 재료 묶음을 가방에서 뺀다
  const pay = (p, r, shop) => {
    p.c -= makePrice(r, shop);
    takeMats(p.bag, r.cost);
  };

  // 제련대에서 닳은 도구 고치기: [도구 이름, 남은 횟수] → 닳은 만큼 재료·값을 내면 화면이 내구도를 새것으로 채운다
  const atForge = (client, p) => {
    if (buildLevel(room.village, 'forge') < 1) { client.send('shopNo', '제련소가 아직 없어요. 작업장 옆 제련소 터 표지판 앞에서 X를 눌러 다 같이 지어요'); return false; }
    if (!nearTo(p, FORGE_BENCH)) { client.send('shopNo', '제련대에 더 가까이 가 봐요'); return false; }
    return true;
  };
  room.onMessage('repair', (client, [tool, left] = []) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || typeof tool !== 'string' || !ready(client)) return;
    if (!atForge(client, p)) return;
    const shop = buildLevel(room.village, 'shop');
    const up = upList(p.up);
    const why = cannotRepair(tool, left, { bag: p.bag, own: ownList(p.own), shop, money: p.c ?? 0, up });
    if (why) { client.send('shopNo', why); return; }
    pay(p, repairRecipe(tool, up, left), shop);
    client.send('repaired', tool);
  });

  // 제련대에서 강화: 무기·방어구 id → 철광석·돈을 내고 굴린다 (성공 +1 · 실패는 그대로 / +5 부터 한 단계 내려감 · 낮은 확률로 부서짐)
  room.onMessage('enhance', (client, id) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || typeof id !== 'string' || !enhKind(id) || !ready(client)) return;
    if (!atForge(client, p)) return;
    const own = ownList(p.own);
    const armors = armorList(p.ao);
    const up = upList(p.up);
    const en = enhOf(p.en);
    const shop = buildLevel(room.village, 'shop');
    const why = cannotEnhance(id, { own, armors, up, en, forge: buildLevel(room.village, 'forge'), shop, bag: p.bag, money: p.c ?? 0 });
    if (why) { client.send('shopNo', why); return; }
    const n = en[id] ?? 0;
    pay(p, enhCost(id, n, up), shop);
    const res = enhRoll(n);
    en[id] = res === 'up' ? n + 1 : res === 'down' ? n - 1 : res === 'break' ? 0 : n;
    if (res === 'break') { // 부서짐: 가진 것에서 뺀다 (작업대에서 다시 만든다 · 무기가 다 닳아 부서진 것과 같게)
      if (enhKind(id) === 'weapon') { p.own = ownText(own.filter((t) => t !== id)); p.up = up.filter((t) => t !== id).join(','); }
      else { p.ao = armors.filter((a) => a !== id).join(','); p.aw = wornList(p.aw, armorList(p.ao)).join(','); }
      p.mg = magicDrop(p.mg, id);
    }
    p.en = enhText(en);
    client.send('enhanced', [id, res, en[id]]);
  });

  const atMagic = (client, p) => {
    if (buildLevel(room.village, 'magetower') < 1) { client.send('shopNo', '마법탑이 아직 없어요. 훈련소 옆 마법탑 터 표지판 앞에서 X를 눌러 다 같이 지어요'); return false; }
    if (!nearTo(p, MAGIC_BENCH)) { client.send('shopNo', '부여대에 더 가까이 가 봐요'); return false; }
    return true;
  };
  const magicCtx = (p, mg) => ({ own: ownList(p.own), armors: armorList(p.ao), mg, j2: p.j2, magic: buildLevel(room.village, 'magetower'), shop: buildLevel(room.village, 'shop'), bag: p.bag, bl: p.bl, money: p.c ?? 0 });
  const useUp = (p, k, n) => { const left = p.bag.get(k) - n; if (left > 0) p.bag.set(k, left); else p.bag.delete(k); };
  // 마법탑 부여대: 무기는 속성 룬 하나 + 돈, 방어구는 그 속성 몬스터 부산물 + 돈 (실패 없음)
  room.onMessage('magic', (client, m) => {
    const p = room.state.players.get(client.sessionId);
    const [id, el] = Array.isArray(m) ? m : [];
    if (!p || typeof id !== 'string' || typeof el !== 'string' || !magicKind(id) || !ready(client)) return;
    if (!atMagic(client, p)) return;
    const mg = magicOf(p.mg), ctx = magicCtx(p, mg), lv = ctx.magic;
    const why = cannotMagic(id, el, ctx);
    if (why) { client.send('shopNo', why); return; }
    const c = magicCost(id, el, lv);
    p.c -= makePrice(c, ctx.shop);
    for (const [k, n] of c.rune ? [[c.rune, 1]] : pickParts(p.bag, el, c.parts)) useUp(p, k, n);
    mg[id] = c.rune ? { el, n: 0 } : { el, pct: resistPct(lv, el) };
    p.mg = magicText(mg);
    client.send('magicked', [id, el, mg[id].pct ?? 0]);
    if (c.rune) room.saveOf?.(client.sessionId); // 귀한 룬을 썼으니 바로 저장
  });
  // 속성 강화: 같은 속성 룬을 단계만큼 더 쓴다
  room.onMessage('magicUp', (client, id) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || typeof id !== 'string' || magicKind(id) !== 'weapon' || !ready(client) || !atMagic(client, p)) return;
    const mg = magicOf(p.mg), ctx = magicCtx(p, mg);
    const why = cannotUp(id, ctx);
    if (why) { client.send('shopNo', why); return; }
    const m = weaponMagic(mg, id), c = upCost(id, m.el, m.n, ctx.magic);
    p.c -= makePrice(c, ctx.shop);
    useUp(p, c.rune, c.runes);
    mg[id] = { el: m.el, n: m.n + 1 };
    p.mg = magicText(mg);
    client.send('magicUpped', [id, m.el, m.n + 1]);
    room.saveOf?.(client.sessionId);
  });
  // 부여 해제: 돈을 내고 속성과 속성 강화를 떼면 쓴 룬을 모두 돌려받는다
  room.onMessage('magicClear', (client, id) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || typeof id !== 'string' || magicKind(id) !== 'weapon' || !ready(client) || !atMagic(client, p)) return;
    const mg = magicOf(p.mg), ctx = magicCtx(p, mg);
    const why = cannotClear(id, ctx);
    if (why) { client.send('shopNo', why); return; }
    const m = weaponMagic(mg, id), back = runesIn(id, m), rune = RUNE_BY_EL[m.el].id;
    p.c -= makePrice({ price: clearFee(m.n) }, ctx.shop);
    p.bag.set(rune, (p.bag.get(rune) ?? 0) + back);
    delete mg[id];
    p.mg = magicText(mg);
    client.send('magicCleared', [id, m.el, back]);
    room.saveOf?.(client.sessionId);
  });

  // 작업대에서 만들기: 재료 묶음을 가방에서 빼고 도구를 준다 (무기는 Lv10 전직한 제 직업 것만)
  // 만들기는 작업장 안 장인 작업대(SMITHY_BENCH)에서 (바깥 작업대는 없앴다)
  room.onMessage('make', (client, id) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || typeof id !== 'string' || !Object.hasOwn(RECIPE_BY_ID, id) || !ready(client)) return;
    const r = RECIPE_BY_ID[id];
    if (!(r.pharm ? nearTo(p, PHARM_BENCH) : nearTo(p, SMITHY_BENCH))) { client.send('shopNo', `${r.pharm ? PHARM_BENCH.name : '작업대'}에 더 가까이 가 봐요`); return; }
    const own = ownList(p.own);
    const shop = buildLevel(room.village, 'shop');
    const why = cannotMake(r, { bag: p.bag, own, lv: levelOf(p.xp).lv, job: p.job, smith: buildLevel(room.village, r.pharm ? 'pharmacy' : 'smithy'), shop, money: p.c ?? 0, bl: p.bl, up: upList(p.up), j2: p.j2, jq: p.jq, js: p.js, armors: armorList(p.ao) });
    if (why) { client.send('shopNo', why); return; }
    if (r.job && !p.job && !questTaken(p, 'job')) { client.send('shopNo', '훈련소에서 전직 퀘스트를 먼저 받아요'); return; }
    if (r.stock) { // 재료를 다 써서 칸이 비면 그 칸에 넣을 수 있다 (가방이 꽉 차도 솜털 1개를 쓰면 그물이 들어감)
      const after = new Map(p.bag);
      copyBagFree(p.bag, after); // 소모품 칸에 넣은 것은 칸을 차지하지 않는다
      for (const [m, n] of Object.entries(r.cost)) for (const [k, t] of pickMat(after, m, n)) after.set(k, after.get(k) - t);
      if (bagRoom(after, r.stock, p.bl) < (r.n ?? 1)) { client.send('shopNo', fullText(p.bag, r.stock, r.name)); return; }
    }
    pay(p, r, shop);
    if (r.job && !p.job) {
      // 전직 퀘스트: 직업 무기를 처음 만들면 그 직업이 된다. 몽둥이는 남겨 둔다(직업 무기가 부서져도 재료를 모으게), 배운 강타는 직업 강타(강베기·관통 화살·명상·올려베기)로 바뀐다 (skillOf)
      p.job = r.job;
    }
    if (r.bag) p.bl = r.bag; // 가방: 바로 칸이 는다
    if (r.armor) { // 방어구: 가진 목록에 넣고, 그 부위가 비었거나 더 좋은 등급이면 바로 입는다
      p.ao = [...armorList(p.ao), r.armor].join(',');
      const worn = wornList(p.aw, armorList(p.ao));
      if (betterArmor(worn, r.armor)) p.aw = toggleWear(worn, r.armor).join(',');
    }
    if (r.stock) p.bag.set(r.stock, (p.bag.get(r.stock) ?? 0) + (r.n ?? 1)); // 나무 그물·물약처럼 가방에 드는 1회용
    if (r.up) { // 돌 도구·돌 무기: 그 종류를 돌로 바꾼다 (돌 생활 도구는 나무 것이 없었어도 갖게 된다)
      p.up = [...upList(p.up), r.up].join(',');
      { const en = enhOf(p.en); if (en[r.up]) { delete en[r.up]; p.en = enhText(en); } } // 곰 무기는 새 무기: 강화는 +0 부터
      if (!own.includes(r.up)) p.own = ownText([...own, r.up]);
    }
    // 2차 전직 퀘스트 3단계: 그 갈래 무기를 만들면 2차 직업이 정해진다 (이미 그 2차 직업이면 부서진 무기를 다시 만든 것)
    if (r.j2 && !p.j2) job2Finish(p);
    if (r.tool) p.own = ownText([...own, r.tool]); // 화살처럼 도구가 아닌 것은 화면이 받아 넣는다 (화살·볼트 수는 화면이 서버에 알려 캐릭터에 저장: ammo)
    checkQuest(p); // 몽둥이(전직했으면 직업 무기)를 만들어 강타 퀘스트가 끝날 수도 있다
    if (r.j2) client.send('job2Tool', r.tool); // 화면이 새 2차 무기를 새것으로 채우고 손에 쥔다
    client.send('made', id);
  });

  // 방어구 입기·벗기: 가진 것만, 부위마다 하나 (어디서든 바꿔 입는다)
  room.onMessage('wear', (client, id) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || typeof id !== 'string' || !Object.hasOwn(ARMOR_BY_ID, id) || !ready(client)) return;
    const own = armorList(p.ao);
    if (!own.includes(id)) return;
    p.aw = toggleWear(wornList(p.aw, own), id).join(',');
  });

  // 칭호 달기·떼기: 얻은 칭호만, 하나만 (같은 칭호를 또 보내면 뗀다)
  room.onMessage('title', (client, id) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || typeof id !== 'string' || !ready(client)) return;
    if (id === '' || id === p.ti) { p.ti = ''; return; }
    if (titleOk(id, p, Date.now(), { hl: room.who?.get(client.sessionId)?.home?.lv ?? 0 })) p.ti = id; // 기간제는 기한 안에만 · 집 칭호는 집 Lv
  });

  // 튜토리얼 진행 (화면이 정한다, 되돌아가지는 않는다)
  room.onMessage('tut', (client, n) => {
    const p = room.state.players.get(client.sessionId);
    n = Math.floor(Number(n));
    if (!p || !Number.isInteger(n) || n <= (p.tut ?? 0) || n > TUT_MAX) return;
    if (tutTo(p, n)) checkQuest(p);
  });
  // 메인 퀘스트 진행 (화면이 정하고, 장이 열렸는지는 서버가 다시 본다)
  room.onMessage('mq', (client, n) => {
    const p = room.state.players.get(client.sessionId);
    n = Math.floor(Number(n));
    if (!p || !Number.isInteger(n) || n <= (p.mq ?? 0) || n > MQ_MAX) return;
    if (mainTo(p, mainStop(p.mq ?? 0, n))) checkQuest(p); // 고양이에게 말을 거는 단계는 questMeet, 사냥 단계는 questKill 로만 넘어간다
  });
  const nearCat = (p, coat) => { const at = room.cats?.pos[CATS.findIndex((c) => c.coat === coat)]; return !!at && Math.hypot(fromCm(p.x) - at.x, fromCm(p.z) - at.z) <= TALK_REACH; };
  // 메인 퀘스트를 준 고양이에게 부탁을 받았다 · 다 했다고 알렸다. mt: 화면이 아는 이야기 수 (같은 이야기를 두 번 보내도 한 번만)
  room.onMessage('questTalk', (client, mt) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || mt !== p.mt || (p.tut ?? 0) < TUT_STEPS || !MAIN_QUEST[mt >> 1]) return;
    if (nearCat(p, MAIN_QUEST[mt >> 1].cat) && mainTold(p)) checkQuest(p);
  });
  // 말을 걸어야 넘어가는 단계: 그 고양이와 이야기했다. mq: 화면이 아는 단계 (같은 이야기를 두 번 보내도 한 번만)
  room.onMessage('questMeet', (client, mq) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || mq !== p.mq || (p.tut ?? 0) < TUT_STEPS) return;
    const meet = mainMeet(mq, p.mt ?? 0);
    if (!meet || !nearCat(p, meet.cat) || !holdsAll(meet.give, p.bag) || !mainTo(p, mq + 1)) return;
    handOver(p, meet.give);
    checkQuest(p);
    if (meet.give) room.saveOf?.(client.sessionId); // 물건이 나갔으니 바로 저장
  });
  // 직업·스킬 퀘스트 받기: 훈련소 안에서, 지금 할 수 있는 것만
  room.onMessage('questTake', (client, id) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || typeof id !== 'string' || buildLevel(room.village, 'training') < 1) return;
    if (roomAt(fromCm(p.x), fromCm(p.z)) !== TRAIN_LOT || !canTake(p).includes(id)) return;
    if (LV40_QUESTS[id]) { p.js = 0; p.jn = 0; p.jv = ''; } // Lv 40 스킬 퀘스트: 1단계부터
    p.tq = [...questList(p.tq), id].join(',');
    checkQuest(p);
  });
  // 훈련소가 아직 없는 마을에서는 예전처럼 저절로 열린다. 나중에 훈련소가 서도 하던 퀘스트는 받은 채로 이어진다
  room.clock?.setInterval(() => {
    if (buildLevel(room.village, 'training') < 1) for (const p of room.state.players.values()) takeAllQuests(p);
  }, 1000);

  // 가방에서 무기·도구·방어구 버리기: ['t', 도구] · ['ar', 방어구]. 땅에 떨어뜨리지 않고 아예 없앤다
  // (직업 무기를 다른 친구가 주우면 안 되고, 내구도·강화가 딸린 내 것이라서 · 작업대에서 다시 만든다)
  room.onMessage('tossGear', (client, m) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || !Array.isArray(m) || typeof m[1] !== 'string') return;
    if (m[0] === 't') { breakTool(p, m[1]); return; }
    const armors = armorList(p.ao);
    if (m[0] !== 'ar' || !armors.includes(m[1])) return;
    p.ao = armors.filter((a) => a !== m[1]).join(',');
    p.aw = wornList(p.aw, armorList(p.ao)).join(',');
    const en = enhOf(p.en);
    if (en[m[1]]) { delete en[m[1]]; p.en = enhText(en); }
    p.mg = magicDrop(p.mg, m[1]);
  });

  // 도구가 다 닳아 부서짐 (내구도는 화면이 센다): 가진 도구에서 뺀다 → 상점에서 다시 산다
  room.onMessage('toolBroke', (client, tool) => {
    const p = room.state.players.get(client.sessionId);
    if (p && typeof tool === 'string') breakTool(p, tool);
  });
  function breakTool(p, tool) {
    const own = ownList(p.own);
    if (own.includes(tool)) p.own = ownText(own.filter((t) => t !== tool));
    if (upList(p.up).includes(tool)) p.up = upList(p.up).filter((t) => t !== tool).join(','); // 돌 도구도 부서지면 다시 나무부터
    const en = enhOf(p.en);
    if (en[tool]) { delete en[tool]; p.en = enhText(en); } // 부서진 무기의 강화도 사라진다
    p.mg = magicDrop(p.mg, tool); // 부여한 속성도
  }
}
