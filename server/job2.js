// 2차 전직 퀘스트 (서버): 갈래 고르기 · 포기하기 · 단계 쌓기 · 무기를 만들면 2차 직업이 됨 (데이터는 shared/world.js JOB2, 설계는 docs/2차_전직_설계.md)
// 학생 저장 항목: j2 2차 직업 (정해지면 마을회관에서만 바꿈: server/jobchange.js) · jq 진행 중인 갈래 · js 진행 중인 단계(1~) · jn 지금 단계에 쌓은 양 · jv 종류마다 잡은 수 (variety 단계만)
// 화면과 주고받는 것:
//   학생 → 서버  job2Pick: 2차 직업 id (그 갈래로 시작 · 훈련소 안에서만) · job2Quit (진행 중인 갈래 포기) · job2Multi: 공격 한 번에 맞힌 몬스터 번호들
//   1·2단계 세기: 몬스터 처치·피해·쓰러짐은 server/index.js 가 job2Kill · job2Hurt · job2Died 로 알려 준다 · 3단계는 작업대 제작(server/shop.js make)
//   서버 → 학생  job2No: 못 한 까닭 · job2Step: [갈래 id, 마친 단계, 받은 경험치] (단계를 마쳤을 때) · skillStep: [스킬 id, 마친 단계] (Lv 35 스킬 퀘스트, 마지막 단계는 sk 로 안다)
// 2차 전직을 마친 뒤에는 js·jn 을 Lv 35 액티브 스킬 퀘스트(shared/world.js JOB2_QUESTS)가 이어 쓴다: 세는 법이 같아서 아래 job2Add·job2Kill … 이 그대로 센다
import { levelOf, JOB2, JOB2_QUESTS, job2Active, job2Open, fromCm, varietyGot, varietySum, huntText } from '../shared/world.js';
import { buildLevel } from '../shared/ages.js';
import { TRAIN_LOT, roomAt } from '../shared/house.js';
import { ownList, ownText } from '../shared/shop.js';
import { FOREST_MOBS, FOREST_BOSSES, inForest } from '../shared/forest.js';
import { SWAMP_MOBS, SWAMP_BOSSES, inSwamp } from '../shared/swamp.js';
import { inDungeon } from '../shared/dungeon.js';
import { questTaken, questOpen, learn } from './shop.js';

// 2차 전직 퀘스트가 세는 몬스터: 깊은 숲('s' 번호) · 안개 늪('n' 번호) 몬스터와 두 곳의 필드보스 (던전 'd' · 들판 · 마을 몬스터는 안 셈)
const WILD_BOSS = new Map([...FOREST_BOSSES, ...SWAMP_BOSSES].map((b) => [b.id, b.kind]));
// 몬스터 번호 → 종류 (숲·늪 몬스터가 아니면 null). 종류는 화면이 보낸 것이 아니라 번호로 정한다
export function wildKind(id) {
  if (typeof id !== 'string') return null;
  if (WILD_BOSS.has(id)) return WILD_BOSS.get(id);
  const i = Number(id.slice(1));
  if (!Number.isInteger(i) || String(i) !== id.slice(1)) return null;
  return (id[0] === 's' ? FOREST_MOBS[i] : id[0] === 'n' ? SWAMP_MOBS[i] : null)?.kind ?? null;
}

// 지금 하는 Lv 35 액티브 스킬 퀘스트의 스킬 id (안 열렸거나 안 받았거나 이미 배웠으면 null)
const skillNow = (p) => { const id = job2Active(p?.j2); return id && questOpen(p, id) ? id : null; };
// 지금 진행 중인 단계 데이터: 2차 전직 단계, 전직한 뒤에는 Lv 35 스킬 퀘스트 단계 (없으면 null)
export const job2Step = (p) => (p?.j2 ? JOB2_QUESTS[skillNow(p)] : JOB2[p?.jq])?.steps[(p.js || 1) - 1] ?? null;

// 고를 수 없는 까닭 (고를 수 있으면 '')
export function job2CannotPick(p, id) {
  if (!Object.hasOwn(JOB2, id)) return '없는 직업이에요';
  if (p.j2) return '2차 전직을 이미 마쳤어요';
  if (JOB2[id].soon) return `${JOB2[id].name}: 아직 준비 중인 길이에요`;
  if (JOB2[id].base !== p.job) return `다른 직업의 2차 전직이에요 (${JOB2[id].name})`;
  if (!job2Open(p.job, levelOf(p.xp).lv, p.j2)) return '아직 2차 전직 퀘스트가 열리지 않았어요';
  if (p.jq) return '진행 중인 2차 전직 퀘스트를 먼저 포기해야 다른 길을 고를 수 있어요';
  return '';
}
export function job2Pick(p, id) {
  const why = job2CannotPick(p, id);
  if (why) return why;
  p.jq = id;
  p.js = 1;
  p.jn = 0;
  p.jv = '';
  return '';
}
// 포기: 쌓은 것은 사라지고 다시 고른다 (횟수 제한 없음 · 가방 재료는 그대로)
export function job2Quit(p) {
  if (!p.jq || p.j2) return false;
  p.jq = '';
  p.js = 0;
  p.jn = 0;
  return true;
}
// 지금 단계에 n 만큼 쌓는다 (by 가 맞을 때만). 다 차면 다음 단계로 넘어가고 경험치를 준다. 돌려줌: 마친 단계 번호 (안 마쳤으면 0)
export function job2Add(p, by, n = 1) {
  const st = job2Step(p);
  if (!st || st.by !== by || by === 'make' || !(n > 0)) return 0;
  p.jn = Math.min(st.n, (p.jn ?? 0) + Math.floor(n));
  return p.jn >= st.n ? job2StepDone(p) : 0;
}
// 이어서 세는 일(chain)이 끊김: 지금 단계가 그것이면 처음부터
export function job2Reset(p, by) {
  if (job2Step(p)?.by === by) p.jn = 0;
}
function job2StepDone(p) {
  const done = p.js || 1, id = skillNow(p);
  p.jn = 0;
  p.jv = '';
  if (id && done === JOB2_QUESTS[id].steps.length) { p.js = 0; learn(p, id); return done; }
  p.js = done + 1;
  if (!id) p.xp += JOB2[p.jq].steps[done - 1].xp ?? 0;
  return done;
}
// 마지막 단계(무기 만들기)를 마침: 2차 직업이 정해지고 그 2차 무기를 가진다 (목검·돌검은 그대로 남는다)
export function job2Finish(p) {
  if (job2Step(p)?.by !== 'make') return false;
  p.j2 = p.jq;
  giveJob2Tool(p);
  p.jq = '';
  p.js = 0;
  p.jn = 0;
  return true;
}
// 시험 서버: 지금 단계를 바로 마침 (무기 단계면 2차 직업이 됨 · Lv 35 스킬 퀘스트 단계도). 돌려줌: 마친 단계 번호 (아무것도 안 했으면 0)
export function job2Next(p) {
  const st = job2Step(p);
  if (!st) return 0;
  const at = p.js || 1;
  if (st.by === 'make') return job2Finish(p) ? at : 0;
  p.jn = st.n;
  return job2StepDone(p);
}
// 시험 서버: 그 갈래로 2차 전직을 끝까지 (pick 이 안 되면 '' 아닌 까닭)
export function job2Complete(p, id) {
  if (JOB2[id]?.soon && p.job === JOB2[id].base) { job2Clear(p); p.j2 = id; giveJob2Tool(p); return ''; } // 만드는 중인 갈래: 단계 없이 바로
  if (p.jq !== id) { job2Quit(p); const why = job2Pick(p, id); if (why) return why; }
  while (!p.j2 && job2Next(p));
  return p.j2 ? '' : '끝내지 못했어요';
}
// 2차 무기(JOB2[j2].tool)를 가방(도구)에 넣는다. 이미 있으면 그대로. 돌려줌: 새로 넣었으면 그 무기 이름
export function giveJob2Tool(p) {
  const t = JOB2[p.j2]?.tool;
  if (!t || ownList(p.own).includes(t)) return '';
  p.own = ownText([...ownList(p.own), t]);
  return t;
}
// ── 단계 세기 (서버가 정한다: 화면이 알려 준 처치·피해를 숲·늪 몬스터 번호로 거른다) ──
const chainAt = new WeakMap(); // 학생 → 이어서 세는 일(chain)에서 마지막으로 쓰러뜨린 시각 (ms)
const diedAt = new WeakMap(); // 학생 → 마지막으로 쓰러진 시각 (ms, 보스 단계: 그 싸움 동안 쓰러졌는지)
// 숲·늪 몬스터 하나가 쓰러짐 (그 싸움에 함께한 학생마다 부른다). 돌려줌: 마친 단계 번호 (안 마쳤으면 0)
// f: { id 몬스터 번호, dealt 이 학생이 준 피해, taken 이 학생이 받은 피해, top 함께 싸운 사람 가운데 가장 많이 받은 피해,
//      topDealt 함께 싸운 사람 가운데 가장 많이 준 피해, killer 이 학생이 마지막 한 대를 쳤나, dist 마지막 한 대를 친 자리와 몬스터 사이(m, 모르면 NaN), t0 그 싸움을 시작한 시각(ms), now }
export function job2Kill(p, f) {
  const st = job2Step(p);
  const kind = wildKind(f?.id);
  if (!st || !kind || st.by === 'make') return 0;
  const now = f.now ?? Date.now();
  const dealt = f.dealt > 0, hurt = f.taken > 0;
  switch (st.by) {
    case 'kinds': return dealt && st.kinds.includes(kind) ? job2Add(p, 'kinds') : 0;
    case 'variety': { // 종류마다 per 까지만 센다
      if (!dealt || !st.kinds.includes(kind)) return 0;
      const got = varietyGot(p.jv, st);
      got[kind] = Math.min(st.per, got[kind] + 1);
      p.jv = huntText(got);
      return job2Add(p, 'variety', varietySum(got, st) - p.jn);
    }
    case 'chain': {
      if (!dealt) return 0;
      const last = chainAt.get(p);
      chainAt.set(p, now);
      if (!(last && now - last <= st.gap * 1000)) p.jn = 0; // 끊겼으면 이 마리부터 다시 1
      return job2Add(p, 'chain');
    }
    case 'nohit': return dealt ? job2Add(p, 'nohit') : 0; // 맞으면 job2Hurt 가 처음부터
    case 'clean': return dealt && !hurt ? job2Add(p, 'clean') : 0;
    case 'quiet': return dealt && !hurt && Number.isFinite(f.t0) && now - f.t0 <= st.sec * 1000 ? job2Add(p, 'quiet') : 0;
    case 'tank': return hurt && f.taken >= (f.top ?? 0) ? job2Add(p, 'tank') : 0;
    case 'brawl': return hurt && dealt && f.dealt >= (f.topDealt ?? 0) ? job2Add(p, 'brawl') : 0;
    case 'boss': return kind === st.mon && (dealt || hurt) && !((diedAt.get(p) ?? 0) >= (f.t0 ?? now)) ? job2Add(p, 'boss') : 0;
    case 'far': return f.killer && f.dist > st.min ? job2Add(p, 'far') : 0;
    case 'near': return f.killer && f.dist <= st.max ? job2Add(p, 'near') : 0;
    default: return 0;
  }
}
// 내 축복을 받은 사람(나·친구)이 때린 숲·늪 몬스터가 쓰러짐 (cheer). p: 축복을 건 힐러. 돌려줌: 마친 단계 번호
export const job2Cheer = (p, id) => (wildKind(id) ? job2Add(p, 'cheer') : 0);
// 힐로 체력 n 을 회복시킴 (heal, server/healer.js). x·z: 회복한 사람 자리(m, 숲·늪만 셈) · friend: 내가 아닌 친구. 돌려줌: 마친 단계 번호
export function job2Heal(p, n, x, z, friend) {
  if (inDungeon(x, z) || !(inForest(x, z) || inSwamp(x, z))) return 0;
  return job2Add(p, 'heal', n * (friend ? job2Step(p)?.friend ?? 1 : 1));
}
// 숲·늪 몬스터에게 맞음: 안 맞고 이어 가는 일(nohit)은 처음부터
export function job2Hurt(p, id) {
  if (wildKind(id)) job2Reset(p, 'nohit');
}
// 쓰러짐: 이어 가는 일(chain · nohit)은 처음부터, 보스 단계는 이번 싸움을 놓친다
export function job2Died(p, now = Date.now()) {
  diedAt.set(p, now);
  chainAt.delete(p);
  job2Reset(p, 'chain');
  job2Reset(p, 'nohit');
}
// 공격 한 번에 숲·늪 몬스터 n 마리를 맞힘 (화면이 알려 줌, multi). 돌려줌: 마친 단계 번호
export function job2Multi(p, n) {
  const st = job2Step(p);
  return st?.by === 'multi' && Number.isInteger(n) && n >= st.min ? job2Add(p, 'multi') : 0;
}

// 1차 직업이 바뀜 (시험 서버 바로 전직): 2차 전직도 처음부터
export function job2Clear(p) {
  const tool = JOB2[p.j2]?.tool;
  if (tool) p.own = ownText(ownList(p.own).filter((k) => k !== tool));
  p.j2 = '';
  p.dg = p.hk = 0; // 사냥개·사냥매: 다시 사냥꾼이 되면 꺼진 채로
  p.jq = '';
  p.js = 0;
  p.jn = 0;
}

export function setupJob2(room) {
  const tell = (client, p, done) => { if (!done) return; if (p.j2) { if (p.js) client.send('skillStep', [job2Active(p.j2), done]); } else client.send('job2Step', [p.jq, done, JOB2[p.jq].steps[done - 1].xp ?? 0]); };
  room.onMessage('job2Pick', (client, id) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || typeof id !== 'string') return;
    const away = buildLevel(room.village, 'training') >= 1 && roomAt(fromCm(p.x), fromCm(p.z)) !== TRAIN_LOT; // 훈련소가 아직 없는 마을은 어디서나 고른다
    const why = !questTaken(p, 'job2') ? '훈련소에서 2차 전직 퀘스트를 먼저 받아요' : away ? '2차 직업은 훈련소 안에서 골라요' : job2Pick(p, id);
    if (why) client.send('job2No', why);
  });
  room.onMessage('job2Quit', (client) => {
    const p = room.state.players.get(client.sessionId);
    if (p) job2Quit(p);
  });
  // job2Multi: [몬스터 번호들] 공격 한 번에 함께 맞힌 숲·늪 몬스터 (한꺼번에 맞히기 단계만 센다)
  // 번호가 숲·늪 몬스터인 것만, 서로 다른 것만 센다. 회전베기처럼 여러 번 치는 공격이 한 번에 너무 많이 쌓이지 않게 MULTI_GAP 마다 한 번만
  const MULTI_GAP = 600;
  const multiAt = new WeakMap();
  room.onMessage('job2Multi', (client, ids) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || !Array.isArray(ids) || ids.length > 40 || job2Step(p)?.by !== 'multi') return;
    const now = Date.now();
    if (now - (multiAt.get(p) ?? 0) < MULTI_GAP) return;
    const n = new Set(ids.filter((id) => wildKind(id))).size;
    const done = job2Multi(p, n);
    if (n >= (job2Step(p)?.min ?? Infinity) || done) multiAt.set(p, now);
    tell(client, p, done);
  });
  return { tell };
}
