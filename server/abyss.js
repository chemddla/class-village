// 지하 던전 (서버): 판 진행 · 지하 레벨 · 카드 뽑기 · 계단 · 끝내기. 규칙·굴 만들기는 shared/abyss.js, 설계는 docs/지하_던전_설계.md
// 지금 있는 것 (4단계: 끝까지 · 함께): 광장 포탈 창에서 들어가기 (파티 친구가 출발 전이면 그 굴로) · 직업 고르기 · 출발 · 끝없는 층 · 돌문 · 계단 · 보스 · 끝내기
//   신비한 방(샘 · 제단 · 서재) · 정예 방 상자(가짜 상자) · 수수께끼 석상 · 능력치 / 스킬 / 스킬 강화 / 2차 전직 카드
//   함께: 사람 수는 출발할 때 정해진다 · 쓰러지면 누워 있다가 친구가 방을 비우면(또는 내려가면) 일어난다 · 모두 쓰러지면 끝 · 한 명만 그만둘 수 있다
//   보상: 끝까지 지난 층 몫 (오늘 보상받은 가장 깊은 층을 넘어선 것만) · 보스 상자 · 가장 깊이 간 층 기록 · 반 순위표
//   5단계: 유물 카드 (행운의 동전만 서버 몫, 나머지 효과는 화면) · 주간 순위 (st abyssWk 주 번호 · abyssWkBest · abyssWkAt) · 지금 내려가는 판 목록
// 아직 없는 것: 친구 판을 화면으로 따라가 보기 (굴과 몬스터는 그 칸에 있는 화면만 만든다)
//
// 화면 → 서버  'abGo' 광장 포탈 창에서 들어가기 · 'abJob' 직업 고르기 (출발 전) · 'abStart' 출발! · 'abPick' [고르기 번호, 몇째 카드] · 'abAns' 수수께끼 답 (보이는 차례 0~2) · 'abOut' 그만하기
//              'abHello' 굴 안에 있는데 판을 모름 (새로 고침) → 하던 판을 다시 받는다
//              'abDown' 쓰러졌으면 true · 다른 길로(힐러) 일어났으면 false · 'abRank' 지하 던전 창에 보일 순위표를 물음
// 서버 → 그 칸 학생  'ab' [칸, 씨앗, 층, 사람 수, 출발했나, 열린 문(비트), [쓰러진 차례…], 지하 레벨, 점수, 계단이 열리기까지 ms (-1: 아무도 안 섬),
//                        수수께끼 (0 아직 · 1 묻는 중 · 2 끝남), [받은 신비한 방 · 연 상자의 구역…], [쓰러져 누운 학생 sid…], [[sid, 이름, 직업]… 그 판 학생]] (바뀔 때만)
//                   'abQuiz' [남은 ms] 석상이 수수께끼를 냄 (문제는 굴에 들어 있다) · 'abQuizEnd' [맞힌 사람 수, 모두 몇 명] · 'abBoon' [종류(heal · stat · levelup · fake), 구역, 상자인가]
// 서버 → 한 학생    'abMe' [직업, [고른 카드…], 기다리는 고르기 수] · 'abCards' [고르기 번호, [카드 셋]] · 'abHeal' [체력 비율, 까닭] · 'abEnd' [지난 층, 까닭, 지하 레벨, 직업, 보상]
//                   'abUp' [체력 비율] 쓰러져 있다가 일어남 · 'abRank' [[[이름, 층]…], 내 최고 기록, 오늘 보상받은 층, [[이름, 층]…] 이번 주, 내 이번 주 기록, [[이름들, 층, 지하 레벨]…] 지금 내려가는 판]
// 보상: [돈, 경험치, [[물건, 개수]…] 보스 상자, 내 최고 기록, 새 기록이면 1, 오늘 보상받은 층]
//
// 지하 캐릭터(고른 직업 · 지하 레벨 · 카드)는 이 판에만 있다: 학생의 저장 항목(xp · job · sk …)은 건드리지 않는다.
//   화면이 받은 것으로 능력치를 바꿔 셈한다 (client/src/main.js abyssHeroOn). 접속이 끊겨도 잃을 것이 없다
// 몬스터는 화면이 움직인다 (monOwn·monSync 그대로). 서버는 처치만 받아 점수 · 레벨업 · 문 열기를 센다. 바깥 경험치·부산물은 없다
// 판은 따로 저장하지 않는다: 칸 안에 그 판 학생이 하나도 없으면 끝난다 (이어 하기 없음)
import { fromCm, portalArrive, PORTAL, levelOf, JOBS, killXp, huntXp, GIFT_REWARDS } from '../shared/world.js';
import { RUSH_PORTAL, rushXpKind } from '../shared/rush.js';
import { MONEY_MAX, bagRoom } from '../shared/shop.js';
import { dailyDay } from '../shared/daily.js';
import { raidWeek } from '../shared/raid.js';
import { stOf, stMax } from '../shared/title.js';
import { checkQuest } from './shop.js';
import { dgReach } from '../shared/dungeon.js';
import { RIDDLES, RIDDLE_ORDERS } from '../shared/riddles.js';
import {
  ABYSS, ABYSS_SLOTS, ABYSS_AT, ABYSS_NOW, ABYSS_STATS, ABYSS_RELICS, abyssSlot, abyssMobOf, abyssFloor, abyssArrive, abyssGone, abyssOpen, abyssPoints, abyssNeed, abyssPicksAt,
  abyssBossFloor, abyssRand, abyssCards, abyssReward, abyssDay, abyssRank, ABYSS_BOX, ABYSS_PAY,
} from '../shared/abyss.js';
import { abyssState, abyssDeck } from '../shared/abyss-hero.js';
import { warpTo } from './warp.js';

const TICK = 250; // 계단을 보는 간격 (ms)
// 주 번호 (월요일 0시 한국 시각에 바뀐다 · shared/raid.js raidWeek 과 같은 주)
export const abyssWeekNo = (now = Date.now()) => Math.round(Date.parse(`${raidWeek(now)}T00:00:00Z`) / 6048e5);
const weekBest = (st, wk) => (st?.abyssWk === wk ? st.abyssWkBest ?? 0 : 0);

// saves(): 이 반의 저장된 학생들 [{ id, name, st }…] (순위표에 접속하지 않은 친구도 넣으려고 · server/index.js 가 넘긴다)
export function setupAbyss(room, { saves = () => [] } = {}) {
  const players = room.state.players;
  const clientOf = (sid) => room.clients.find((c) => c.sessionId === sid);
  const slotOf = (p) => abyssSlot(fromCm(p.x), fromCm(p.z));
  // 칸마다 하는 판: { seed, depth 층, n 사람 수, who 그 판 학생 sid 들, started, D 지금 굴, dead 쓰러진 차례, open 열린 문, lv 지하 레벨, pts 점수,
  //   heroes Map(sid → { job, picks 고른 카드, queue 기다리는 고르기 [{ no, type, cards (맨 앞에 올 때 뽑는다) }], no }), draws 뽑은 횟수, stairAt 계단이 열리는 시각 (0: 아무도 안 섬),
  //   used 받은 신비한 방 · 연 상자의 구역, quiz 수수께끼 { state 0 아직 · 1 묻는 중 · 2 끝남, until, ans Map(sid → 맞혔나) }, down 쓰러져 누운 학생 }
  const runs = ABYSS_SLOTS.map(() => null);
  const here = (k) => runs[k].who.filter((sid) => { const p = players.get(sid); return p && slotOf(p) === k; });
  const standing = (k) => here(k).filter((sid) => !runs[k].down.has(sid)); // 서 있는 학생
  const newHero = () => ({ job: '', picks: [], queue: [], no: 0 });

  const view = (k, now = Date.now()) => {
    const r = runs[k];
    return [k, r.seed, r.depth, r.n, r.started ? 1 : 0, r.open, [...r.dead], r.lv, Math.round(r.pts * 100) / 100, r.stairAt ? Math.max(0, r.stairAt - now) : -1, r.quiz.state, [...r.used], [...r.down], r.who.map((sid) => [sid, String(players.get(sid)?.name ?? ''), r.heroes.get(sid)?.job ?? ''])];
  };
  const tell = (k) => { const m = view(k); for (const sid of here(k)) clientOf(sid)?.send('ab', m); };
  const tellMe = (r, sid) => { const h = r.heroes.get(sid); clientOf(sid)?.send('abMe', [h.job, h.picks, h.queue.length]); };
  const rand = (r) => abyssRand(r.seed ^ Math.imul(++r.draws, 0x9e3779b1));
  // 맨 앞 고르기의 카드를 보낸다. 카드는 맨 앞에 올 때 뽑는다: 앞서 고른 카드(배운 스킬 · 2차 갈래)에 따라 나올 것이 달라지므로
  const tellCards = (r, sid) => {
    const h = r.heroes.get(sid), q = h.queue[0];
    if (!q) return;
    q.cards ??= abyssCards(rand(r), q.type, abyssDeck(abyssState(h.job, h.picks)));
    clientOf(sid)?.send('abCards', [q.no, q.cards]);
  };
  const tellAll = (k, type, m) => { for (const sid of here(k)) clientOf(sid)?.send(type, m); };
  // 층을 펼친다: 굴 · 처음부터 없는 몬스터 · 열린 문
  function floor(r) {
    r.D = abyssFloor(r.seed, r.depth, r.n);
    r.dead = abyssGone(r.D);
    r.open = abyssOpen(r.D, r.dead, r.started);
    r.stairAt = 0;
    r.used = new Set();
    r.quiz = { state: r.D.riddle >= 0 ? 0 : 2, until: 0, ans: new Map() };
  }
  // 그 층의 계단이 열렸나: 보스 층은 보스를 쓰러뜨려야
  const stairsOpen = (r) => r.started && (!abyssBossFloor(r.depth) || r.dead.has(r.D.boss));
  // 보스 상자 하나 (등급 tier, shared/world.js GIFT_REWARDS): 가방에 넣는다. 꽉 찼으면 돈으로. 돌려줌: [물건, 개수] 또는 null(돈으로 받음)
  function chest(p, tier) {
    const list = (GIFT_REWARDS[tier] ?? []).filter((g) => g.items);
    let x = Math.random() * list.reduce((a, g) => a + g.weight, 0);
    const g = list.find((e) => (x -= e.weight) < 0) ?? list[0];
    const item = g?.items[Math.floor(Math.random() * g.items.length)], n = g ? g.n[0] + Math.floor(Math.random() * (g.n[1] - g.n[0] + 1)) : 0;
    if (!item || !p.bag || bagRoom(p.bag, item, p.bl) < n) { p.c = Math.min(MONEY_MAX, (p.c ?? 0) + ABYSS_PAY.full * (tier + 1)); return null; }
    p.bag.set(item, (p.bag.get(item) ?? 0) + n);
    return [item, n];
  }
  // 끝까지 지난 층(done)까지의 보상과 기록. 오늘 이미 받은 층 몫은 빼고 준다 (shared/abyss.js abyssReward)
  // 경험치는 '내 바깥 레벨 몬스터 몇 마리 몫' (레벨이 달라도 값어치가 같게 · 몬스터 러시와 같은 셈)
  function pay(sid, done) {
    const p = players.get(sid), who = room.who?.get(sid);
    if (!p) return null;
    const day = abyssDay(who?.ab, dailyDay());
    const g = abyssReward(done, day.f), myLv = levelOf(p.xp ?? 0).lv;
    const xp = g.mobs ? huntXp(killXp(rushXpKind(myLv), myLv, myLv) * g.mobs, p) : 0;
    p.xp = (p.xp ?? 0) + xp;
    p.c = Math.min(MONEY_MAX, (p.c ?? 0) + g.money);
    const items = [];
    let extra = 0; // 가방이 꽉 차 돈으로 받은 상자 몫
    for (let f = g.from; f <= done; f++) {
      const tier = ABYSS_BOX[f];
      if (tier === undefined) continue;
      const it = chest(p, tier);
      if (it) items.push(it); else extra += ABYSS_PAY.full * (tier + 1);
    }
    day.f = Math.max(day.f, done);
    if (who) who.ab = day;
    const fresh = done > stOf(p, 'abyssBest');
    if (fresh && p.st) { stMax(p, 'abyssBest', done); p.st.set('abyssAt', Math.floor(Date.now() / 1000)); }
    // 이번 주 기록: 주가 바뀌었으면 0부터
    const wk = abyssWeekNo();
    if (p.st) {
      if (stOf(p, 'abyssWk') !== wk) { p.st.set('abyssWk', wk); p.st.set('abyssWkBest', 0); p.st.set('abyssWkAt', 0); }
      if (done > stOf(p, 'abyssWkBest')) { p.st.set('abyssWkBest', done); p.st.set('abyssWkAt', Math.floor(Date.now() / 1000)); }
    }
    if (xp) checkQuest(p); // 레벨이 올라 스킬 퀘스트가 끝날 수도 있다
    return [g.money + extra, xp, items, stOf(p, 'abyssBest'), fresh ? 1 : 0, day.f];
  }
  const doneOf = (r, why) => (why === 'clear' ? r.depth : r.depth - 1); // 지난 층 = 계단으로 내려갔거나 보스를 잡은 층
  // 끝: 까닭 clear 열어 둔 층을 다 지남 · down 모두 쓰러짐 · quit 그만둠. 칸에 있는 모두가 보상을 받고 광장으로
  function end(k, why) {
    const r = runs[k];
    if (!r) return;
    runs[k] = null;
    ABYSS_NOW[k] = null;
    const done = doneOf(r, why), to = portalArrive(RUSH_PORTAL);
    for (const sid of r.who) {
      const p = players.get(sid), client = clientOf(sid);
      if (!p || !client || slotOf(p) !== k) continue;
      client.send('abEnd', [done, why, r.lv, r.heroes.get(sid).job, pay(sid, done)]);
      if (!r.down.has(sid)) warpTo(room, client, p, to.x, to.z); // 쓰러진 학생은 누워 있다가 'revive' 로 옮겨진다
    }
  }
  // 한 명만 나간다 (그만하기): 지난 층까지 받고 광장으로. 남은 친구가 있으면 판은 이어진다 (사람 수 배수는 그대로)
  function leave(k, sid, why, warp = true) {
    const r = runs[k], p = players.get(sid), client = clientOf(sid);
    if (!r?.heroes.has(sid)) return;
    const done = doneOf(r, why), lying = r.down.has(sid); // 누워 있는 학생은 옮기지 않는다: 'revive' 가 광장으로 옮긴다 (먼저 옮기면 바깥에서 쓰러진 것으로 쳐 경험치를 잃는다)
    client?.send('abEnd', [done, why, r.lv, r.heroes.get(sid).job, r.started ? pay(sid, done) : null]);
    r.who = r.who.filter((o) => o !== sid);
    r.heroes.delete(sid);
    r.down.delete(sid);
    if (warp && !lying && p && client) { const to = portalArrive(RUSH_PORTAL); warpTo(room, client, p, to.x, to.z); }
    if (!here(k).length) { runs[k] = null; ABYSS_NOW[k] = null; return; }
    if (r.started && !standing(k).length) end(k, 'down'); else tell(k);
  }
  // 쓰러져 누운 학생들을 일으킨다 (방을 비움 · 한 층 내려감)
  function raise(r, k) {
    for (const sid of r.down) clientOf(sid)?.send('abUp', [ABYSS.revive]);
    r.down.clear();
  }
  // 한 층 내려간다 (열어 둔 층을 다 지났으면 끝). 쓰러진 친구도 함께 내려가 일어난다
  function descend(k) {
    const r = runs[k];
    if (ABYSS.open && r.depth >= ABYSS.open) { end(k, 'clear'); return; }
    r.depth++;
    floor(r);
    const lying = new Set(r.down);
    r.down.clear();
    const m = view(k), to = abyssArrive(k, r.D);
    for (const sid of here(k)) {
      const p = players.get(sid), client = clientOf(sid);
      client.send('ab', m); // 굴 먼저: 화면이 새 굴을 알고 옮겨진다
      warpTo(room, client, p, to.x, to.z);
      client.send(...(lying.has(sid) ? ['abUp', [ABYSS.revive]] : ['abHeal', [ABYSS.downHeal, 'down']]));
    }
  }
  // 레벨업마다 카드 고르기가 쌓인다: 늘 능력치 한 장 · 지하 Lv 5의 배수는 스킬 · Lv 30 은 2차 전직 (abyssPicksAt). 카드는 서버가 뽑는다
  function levelUp(r) {
    r.lv++;
    for (const sid of r.who) {
      const h = r.heroes.get(sid), was = h.queue.length;
      for (const type of abyssPicksAt(r.lv)) h.queue.push({ no: ++h.no, type });
      clientOf(sid)?.send('abHeal', [ABYSS.lvHeal, 'lv']);
      tellMe(r, sid);
      if (!was) tellCards(r, sid);
    }
  }
  // 지하 점수를 얻는다 (레벨업이 여러 번일 수 있다)
  function gain(r, pts) {
    r.pts += pts;
    for (let need = abyssNeed(r.depth); r.pts >= need - 1e-9; need = abyssNeed(r.depth)) { r.pts = Math.max(0, r.pts - need); levelUp(r); }
  }
  // 신비한 방 · 상자에서 나오는 것 (파티 모두): heal 회복의 샘 · stat 힘의 제단 (무작위 능력치 카드 하나) · levelup 지혜의 서재
  // 유물 '행운의 동전'을 가진 학생은 두 번 받는다 (지혜의 서재는 지하 레벨이 모두의 것이라, 한 명이라도 가졌으면 모두 두 번)
  function boon(r, k, kind, zone, chest) {
    const twice = (sid) => (abyssState(r.heroes.get(sid).job, r.heroes.get(sid).picks).relics.includes('coin') ? 2 : 1);
    if (kind === 'heal') { for (const sid of here(k)) clientOf(sid)?.send('abHeal', [Math.min(1, ABYSS.boonHeal * twice(sid)), 'spring']); }
    else if (kind === 'levelup') { const n = Math.max(...r.who.map(twice)); for (let i = 0; i < n; i++) levelUp(r); }
    else {
      const pool = ABYSS_STATS.filter((s) => !s.soon && !s.heal);
      for (const sid of r.who) { for (let i = twice(sid); i--;) r.heroes.get(sid).picks.push({ t: 'stat', id: pool[Math.floor(rand(r)() * pool.length)].id }); tellMe(r, sid); }
    }
    tellAll(k, 'abBoon', [kind, zone, chest ? 1 : 0]);
  }
  // 수수께끼를 맺는다: 한 명이라도 맞히면 맞힌 비율만큼 점수 (다 맞히면 레벨업 한 번 몫) · 아무도 못 맞히면 그 방 몬스터가 더 나온다
  function quizEnd(r, k) {
    const all = here(k).length || 1, right = [...r.quiz.ans.values()].filter(Boolean).length;
    r.quiz.state = 2;
    if (right) gain(r, abyssNeed(r.depth) * Math.min(1, right / all));
    else r.D.mobs.forEach((m, i) => { if (m.more) r.dead.delete(i); });
    tellAll(k, 'abQuizEnd', [right, all]);
    tell(k);
  }

  room.clock.setInterval(() => {
    const now = Date.now();
    runs.forEach((r, k) => {
      if (!r) return;
      const who = here(k);
      if (!who.length) { runs[k] = null; ABYSS_NOW[k] = null; return; } // 모두 나감 (접속 끊김): 조용히 끝
      if (!r.started) return;
      if (!standing(k).length) { end(k, 'down'); return; } // 서 있던 친구가 나가서 누운 학생만 남음
      const at = who.map((sid) => { const p = players.get(sid); return [fromCm(p.x) - ABYSS_SLOTS[k], fromCm(p.z) - ABYSS_AT.z]; });
      const near = (zn, d) => at.some(([x, z]) => Math.hypot(x - zn.dx, z - zn.dz) < d);
      const reach = dgReach(r.D, r.open);
      // 신비한 방 · 상자: 가운데에 다가서면 한 번만
      r.D.zones.forEach((zn, g) => {
        if (r.used.has(g) || !reach.has(g) || !(zn.boon || zn.chest) || !near(zn, ABYSS.touch)) return;
        if (zn.chest && !r.D.zoneMobs[g].every((i) => r.dead.has(i))) return; // 상자는 방을 비운 뒤에 나온다
        r.used.add(g);
        if (zn.chest?.fake) { r.dead.delete(r.D.zoneMobs[g].find((i) => r.D.mobs[i].fake)); tellAll(k, 'abBoon', ['fake', g, 1]); } // 가짜 상자: 정예로 변한다
        else boon(r, k, zn.boon ?? zn.chest.boon, g, !!zn.chest);
        tell(k);
      });
      // 수수께끼 석상: 그 방에 처음 들어서면 묻는다 · 모두 답했거나 시간이 다 되면 맺는다
      if (r.quiz.state === 0 && reach.has(r.D.riddle) && near(r.D.zones[r.D.riddle], r.D.zones[r.D.riddle].r)) {
        r.quiz.state = 1; r.quiz.until = now + ABYSS.riddle.sec * 1000;
        tellAll(k, 'abQuiz', [ABYSS.riddle.sec * 1000]);
        tell(k);
      } else if (r.quiz.state === 1 && (now >= r.quiz.until || who.every((sid) => r.quiz.ans.has(sid)))) quizEnd(r, k);
      if (!stairsOpen(r)) return;
      const zn = r.D.zones[r.D.stairs], cx = ABYSS_SLOTS[k] + zn.dx, cz = ABYSS_AT.z + zn.dz;
      const up = standing(k), on = up.filter((sid) => { const p = players.get(sid); return Math.hypot(fromCm(p.x) - cx, fromCm(p.z) - cz) < ABYSS.stairs.r; });
      if (!on.length) { if (r.stairAt) { r.stairAt = 0; tell(k); } return; }
      if (on.length === up.length || (r.stairAt && now >= r.stairAt)) { descend(k); return; } // 서 있는 모두가 서면 바로 · 한 명이라도 서 있으면 조금 뒤
      if (!r.stairAt) { r.stairAt = now + ABYSS.stairs.wait * 1000; tell(k); }
    });
  }, TICK);

  // 길 막기(shared/world.js isBlocked)가 보는 굴을 이 학급 방의 판으로 맞춘다: 서버 한 곳에서 여러 학급 방이 돌기 때문이다
  // 던전의 같은 일(room.dungeon.useAt)에 얹는다: 그 자리를 보는 곳은 모두 지하 던전 칸도 함께 맞춰진다
  const useAt = (x, z) => { const k = abyssSlot(x, z); if (k >= 0) ABYSS_NOW[k] = runs[k] ? { D: runs[k].D, open: runs[k].open } : null; };
  const dgUse = room.dungeon.useAt;
  room.dungeon.useAt = (x, z) => { dgUse(x, z); useAt(x, z); };

  return {
    // 들어가기: 광장 포탈 곁에서만. 파티 친구가 출발 전인 굴이 있으면 그리로, 아니면 빈 칸을 새로 맡는다
    go(client, p, opts = {}) { // opts.seed: 점검용 (정해진 굴)
      if (slotOf(p) >= 0) return false;
      if (Math.hypot(fromCm(p.x) - RUSH_PORTAL.x, fromCm(p.z) - RUSH_PORTAL.z) > PORTAL.reach + 2.5) return false;
      if (!room.state.freeLook && levelOf(p.xp ?? 0).lv < ABYSS.enter) { client.send('dgMsg', `지하 던전은 Lv ${ABYSS.enter}부터 들어갈 수 있어요`); return false; } // 테스트 서버에서는 레벨을 안 본다
      const sid = client.sessionId, mates = room.party?.members?.(sid) ?? [];
      const mine = runs.findIndex((r, i) => r && here(i).some((o) => mates.includes(o)));
      if (mine >= 0) {
        const r = runs[mine];
        if (r.started) { client.send('dgMsg', '친구들이 벌써 출발했어요. 이번 판이 끝나면 함께 들어갈 수 있어요'); return false; }
        if (here(mine).length >= ABYSS.max) { client.send('dgMsg', `지하 던전은 ${ABYSS.max}명까지 함께 가요`); return false; }
        if (!r.who.includes(sid)) r.who.push(sid);
        r.heroes.set(sid, newHero());
        const to = abyssArrive(mine, r.D);
        client.send('ab', view(mine));
        tellMe(r, sid);
        warpTo(room, client, p, to.x, to.z);
        tell(mine);
        return true;
      }
      const k = runs.findIndex((r) => !r);
      if (k < 0) { client.send('dgMsg', `지금 지하 던전 ${ABYSS_SLOTS.length}칸이 모두 쓰는 중이에요. 조금 뒤에 다시 와요`); return false; }
      const r = runs[k] = { seed: opts.seed ?? 1 + Math.floor(Math.random() * 0x7ffffffe), depth: 1, n: 1, who: [sid], started: false, lv: ABYSS.lv, pts: 0, draws: 0, heroes: new Map([[sid, newHero()]]), down: new Set() };
      floor(r);
      const to = abyssArrive(k, r.D);
      client.send('ab', view(k)); // 굴 먼저: 화면이 어느 굴인지 알고 들어간다
      tellMe(r, sid);
      warpTo(room, client, p, to.x, to.z);
      return true;
    },
    // 직업 고르기: 출발 전에만 (1차 직업 다섯)
    job(client, p, job) {
      const k = slotOf(p), r = runs[k], h = r?.heroes.get(client.sessionId);
      if (!h || r.started || !job || !Object.hasOwn(JOBS, job)) return false;
      h.job = job;
      tellMe(r, client.sessionId);
      tell(k); // 친구들에게도 무엇을 골랐는지 보인다
      return true;
    },
    // 출발: 모두 직업을 고른 뒤 (파티장이 함께 있으면 파티장만). 사람 수는 이때 정해져 판이 끝날 때까지 그대로다. 들머리의 돌문이 열린다
    start(client, p) {
      const k = slotOf(p), r = runs[k], sid = client.sessionId;
      if (!r || r.started || !r.heroes.has(sid)) return false;
      const who = here(k), lead = room.party?.leader?.(sid);
      if (lead && lead !== sid && who.includes(lead)) { client.send('dgMsg', `출발은 파티장 ${players.get(lead)?.name ?? '친구'}님이 눌러요`); return false; }
      if (who.some((o) => !r.heroes.get(o)?.job)) { client.send('dgMsg', '모두 직업을 골라야 출발할 수 있어요'); return false; }
      for (const o of r.who) if (!who.includes(o)) r.heroes.delete(o); // 들어왔다가 나간 학생
      r.who = who;
      r.n = who.length;
      r.started = true;
      floor(r); // 사람 수에 맞춘 굴 (방 자리는 같고 몬스터 수만 는다)
      tell(k);
      return true;
    },
    // 카드 고르기: 맨 앞에 기다리는 고르기만
    pick(client, p, no, i) {
      const k = slotOf(p), r = runs[k], sid = client.sessionId, h = r?.heroes.get(sid);
      const q = h?.queue[0];
      if (!q || q.no !== no || !q.cards[i]) return false;
      h.queue.shift();
      h.picks.push(q.cards[i]);
      tellMe(r, sid);
      tellCards(r, sid);
      return true;
    },
    // 수수께끼 답: 묻는 동안 한 번만. i = 화면에 보인 차례 (굴의 quiz.order 로 섞은 것)
    answer(client, p, i) {
      const k = slotOf(p), r = runs[k], sid = client.sessionId;
      if (!r?.heroes.has(sid) || r.quiz.state !== 1 || r.quiz.ans.has(sid) || ![0, 1, 2].includes(i)) return false;
      r.quiz.ans.set(sid, RIDDLE_ORDERS[r.D.quiz.order][i] === RIDDLES[r.D.quiz.no].ok);
      return true;
    },
    // 그만하기 (ESC 메뉴): 나만 나간다. 지난 층까지 보상을 받는다
    out(client, p) {
      const k = slotOf(p);
      if (k < 0 || !runs[k]?.heroes.has(client.sessionId)) return false;
      leave(k, client.sessionId, 'quit');
      return true;
    },
    // 쓰러짐 (화면이 알림): 누워 있다가 친구가 방을 비우면 일어난다. 서 있는 사람이 없으면 그 판은 끝 · on 이 false 면 다른 길로(힐러) 일어났다
    down(client, p, on = true) {
      const k = slotOf(p), r = runs[k], sid = client.sessionId;
      if (!r?.heroes.has(sid) || !r.started) return false;
      if (!on) { if (r.down.delete(sid)) tell(k); return true; }
      if (r.down.has(sid)) return true;
      r.down.add(sid);
      if (!standing(k).length) end(k, 'down'); else tell(k);
      return true;
    },
    // 지하 던전 창에 보일 것: 반 순위표 (저장된 학생 + 지금 접속한 학생의 새 기록) · 내 최고 기록 · 오늘 보상받은 층
    rank(client, p) {
      const rows = new Map(), week = new Map(), wk = abyssWeekNo();
      const myWeek = (o) => (stOf(o, 'abyssWk') === wk ? stOf(o, 'abyssWkBest') : 0);
      for (const s of saves()) {
        if (s?.st?.abyssBest > 0) rows.set(s.id, { name: s.name, best: s.st.abyssBest, at: s.st.abyssAt ?? 0 });
        if (weekBest(s?.st, wk) > 0) week.set(s.id, { name: s.name, best: weekBest(s.st, wk), at: s.st.abyssWkAt ?? 0 });
      }
      for (const [sid, o] of players) {
        const id = room.who?.get(sid)?.id ?? sid;
        if (stOf(o, 'abyssBest') > 0) rows.set(id, { name: o.name, best: stOf(o, 'abyssBest'), at: stOf(o, 'abyssAt') });
        if (myWeek(o) > 0) week.set(id, { name: o.name, best: myWeek(o), at: stOf(o, 'abyssWkAt') });
      }
      const list = (m) => abyssRank([...m.values()]).map((a) => [String(a.name ?? ''), a.best]);
      // 지금 내려가는 판: 깊은 층부터
      const live = runs.flatMap((r, k) => (r?.started ? [[here(k).map((sid) => String(players.get(sid)?.name ?? '')).join(' · '), r.depth, r.lv]] : [])).sort((a, b) => b[1] - a[1]);
      client.send('abRank', [list(rows), stOf(p, 'abyssBest'), abyssDay(room.who?.get(client.sessionId)?.ab, dailyDay()).f, list(week), myWeek(p), live]);
    },
    // 처치 (server/index.js 'kill' 이 지하 던전 몬스터면 넘긴다): 이 층의, 열린 방의, 아직 안 쓰러진 것만
    kill(id, sid) {
      const m = abyssMobOf(id), p = players.get(sid), r = m && runs[m.slot];
      const mob = r?.D.mobs[m.i];
      if (!mob || !p || slotOf(p) !== m.slot || !r.heroes.has(sid) || !r.started || m.d3 !== r.depth % 3 || r.dead.has(m.i) || !dgReach(r.D, r.open).has(mob.zone)) return false;
      if (mob.zone === r.D.riddle && r.quiz.state < 2) return false; // 수수께끼가 끝나야 그 방 몬스터가 나온다
      r.dead.add(m.i);
      r.open |= abyssOpen(r.D, r.dead, true); // 한번 열린 문은 닫히지 않는다 (가짜 상자가 변해도)
      const cleared = r.D.zoneMobs[mob.zone].every((i) => r.dead.has(i));
      if (cleared) { for (const s of standing(m.slot)) clientOf(s)?.send('abHeal', [ABYSS.roomHeal, 'room']); raise(r, m.slot); } // 방을 비움: 서 있는 친구는 체력이 차고, 누운 친구는 일어난다
      gain(r, mob.fake ? abyssNeed(r.depth) / 2 : abyssPoints(mob, r.n)); // 가짜 상자가 변한 정예: 레벨업 점수의 절반
      tell(m.slot);
      return true;
    },
    // 지하 던전 칸에서 다시 일어남 (server/index.js 'revive'): 광장 포탈 앞에서 일어나고 경험치를 잃지 않는다. 지하가 아니면 null
    // 보통은 판이 끝난 뒤에 온다 (모두 쓰러져 'abDown' 으로 끝남). 하는 판이 남아 있으면 그 학생만 빠진다
    revive(p, sid) {
      const k = slotOf(p);
      if (k < 0) return null;
      if (runs[k]?.heroes.has(sid)) { runs[k].down.add(sid); leave(k, sid, 'down', false); }
      return portalArrive(RUSH_PORTAL);
    },
    // 시험용 (테스트 서버만): 하는 판을 그 층으로 건너뛴다 (몬스터 러시의 jump 와 같은 쓰임)
    jump(client, p, depth) {
      const k = slotOf(p), r = runs[k], n = Math.floor(Number(depth));
      if (!room.state.freeLook || !r?.started || !r.heroes.has(client.sessionId) || !(n >= 1 && n <= 999)) return false;
      r.depth = n - 1;
      descend(k);
      return true;
    },
    // 서버가 꺼진다 (server/index.js onDispose, 저장하기 전): 하던 판은 그때까지 지난 층으로 끝난 것으로 치고 보상을 준다
    endAll() {
      runs.forEach((r, k) => {
        if (!r) return;
        if (r.started) for (const sid of here(k)) pay(sid, doneOf(r, 'quit'));
        runs[k] = null; ABYSS_NOW[k] = null;
      });
    },
    // 방을 아주 떠남 (접속이 끊겨 돌아오지 않음 · server/index.js onLeave): 지난 층까지 보상을 주고 판에서 뺀다 (저장하기 전에 부른다)
    gone(sid) {
      const p = players.get(sid), k = p ? slotOf(p) : -1, r = runs[k];
      if (!r?.heroes.has(sid)) return;
      if (r.started) pay(sid, doneOf(r, 'quit'));
      r.who = r.who.filter((o) => o !== sid);
      r.heroes.delete(sid);
      r.down.delete(sid);
      if (!here(k).length) { runs[k] = null; ABYSS_NOW[k] = null; return; }
      if (r.started && !standing(k).length) end(k, 'down'); else tell(k);
    },
    // 화면을 새로 고쳐 다시 붙음 (굴 안에 서 있는데 화면은 판을 모른다): 하던 판을 다시 알려 준다. 판이 없으면 광장으로
    hello(client, p) {
      const k = slotOf(p), r = runs[k], sid = client.sessionId;
      if (k < 0) return false;
      if (!r?.heroes.has(sid)) { const to = portalArrive(RUSH_PORTAL); warpTo(room, client, p, to.x, to.z); return false; }
      client.send('ab', view(k));
      tellMe(r, sid);
      tellCards(r, sid);
      return true;
    },
    // 시험용 (테스트 서버만): 유물 하나를 바로 받는다
    give(client, p, id) {
      const r = runs[slotOf(p)], h = r?.heroes.get(client.sessionId);
      if (!room.state.freeLook || !h || !ABYSS_RELICS.some((x) => x.id === id)) return false;
      h.picks.push({ t: 'relic', id });
      tellMe(r, client.sessionId);
      return true;
    },
    runOf: (k) => runs[k],
  };
}
