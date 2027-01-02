// 몬스터 러시 (서버): 야영지 드나들기 · 라운드 진행. 규칙·맵·떼 구성은 shared/rush.js, 설계는 docs/몬스터_러시_설계.md
// 화면 → 서버  'rushGo' 광장 포탈의 러시 창에서 들어가기 · 'rushOut' 야영지의 나가는 포탈 · ESC 메뉴 · 'rushStart' 야영지에서 출발! · 'rushJump' 라운드 (시험용, 테스트 서버만)
// 서버 → 그 야영지 학생  'rush' [라운드(0: 출발 전), 단계(RUSH_PHASE), 나온 수, [쓰러진 차례…], 단계가 끝나기까지 ms, 기준 레벨, 사람 수, 씨앗, [쓰러져 구경하는 학생 sid…]] (바뀔 때만)
//                        'rushEnd' [깬 라운드, 까닭: clear 다 깸 · down 모두 쓰러짐 · time 시간 넘김 · out 내가 나감, 보상]
//                          보상: [돈, 경험치, [[물건, 개수]…] 상자에서 나온 것, 가방이 꽉 차 돈으로 받은 상자 수, 내 최고 기록, 새 기록인지 0/1, 오늘 보상받은 라운드]
// 화면 → 서버  'rushRank' 러시 창을 열 때 → 'rushRank' [[[이름, 최고 라운드]…10위까지], 내 최고 기록, 오늘 보상받은 라운드]
// 보상: 끝났을 때 (나가면 그때) 깬 라운드까지. 오늘 이미 받은 라운드 몫은 빼고 준다 (shared/rush.js rushPay · 계정 저장 who.ru)
// 기록: Player.st 의 rushBest 최고 라운드 · rushAt 그 기록을 세운 때(초) · rushClear 완주한 수
// 몬스터는 화면이 움직인다 (가장 가까운 학생 화면이 맡는 monOwn·monSync 그대로). 서버는 몇 마리 내보낼지와 처치만 센다
// 야영지 자리는 따로 적어 두지 않는다: 그 자리 칸 안에 서 있는 학생이 있으면 쓰는 중이다 (접속이 끊기거나 나가면 저절로 빈다)
// 쓰러진 학생은 쉼터에서 일어나 구경한다 (화면이 쉼터에 붙들고, 몬스터는 노리지 않는다). 보스 라운드를 깨면 다시 싸운다. 있는 학생이 모두 구경 중이면 끝
// 고양이 용병: 출발 전에 야영지에서 켜고 끈다 ('rushMerc' 켤지). 출발할 때 RUSH_MERC.max 명 이하면 가까이서 치는 용병 하나가 함께 온다 (그 판의 몬스터 체력이 조금 는다)
//   화면마다 용병을 움직이고 한 대마다 'rushAid' [몬스터 id, x cm, z cm] 를 보낸다. 서버가 간격(gap)을 지켜 'monHit' ['merc:번호:보낸 학생', …] 으로 모두에게 전한다
//   함께 온 용병은 판이 끝날 때까지 야영지 학생들의 파티원이다 (server/party.js campSync · 혼자면 저절로 파티가 생긴다)
//   'rush' 소식의 열째 값: 함께 온 용병 번호 (없으면 -1 · 출발 전에 켜 두었으면 -2) · 열한째: 용병을 부를 수 있는 마을인지 1/0
// 출발과 용병 고르기: 파티장이 그 야영지에 있으면 파티장만 (파티가 아니거나 파티장이 없으면 누구나)
// 결과 창의 공격왕·수호왕: 판 동안 준 피해·받은 피해 (server/index.js monFight 에 쌓인 것을 몬스터가 쓰러지거나 판이 끝날 때 옮겨 센다 · 용병은 빼고 · 둘 이상일 때만)
//   'rushEnd' 의 넷째 값: [[공격왕 이름, 준 피해], [수호왕 이름, 받은 피해]] 또는 null
//   치유왕: 힐러의 힐·다수 회복으로 채워 준 양 (server/healer.js 가 알림). 'rushEnd' 넷째 값의 셋째 칸 [이름, 회복량]
// 입장 묻기: 파티장이 야영지로 가면 포탈 둘레(RUSH_ASK.near m)의 파티원에게 'rushAsk' [파티장 sid, 이름] · 파티원이 'rushJoin' 파티장 sid 로 답하면 그 야영지로 (RUSH_ASK.time 초 안 · 출발 전 · 자리가 남았을 때)
// 접속이 끊김: 다시 붙기를 기다리는 동안은 야영지에 그대로 서 있는 것으로 친다. 돌아오면 판 상태를 다시 보내고(back), 끝내 안 돌아오면 깬 데까지 보상을 준다(gone · 저장 직전에)
// 순위표의 발바닥: 최고 기록을 용병과 함께 세웠으면 st.rushCat = 1 ('rushRank' 줄의 셋째 값) · 결과 창의 공격왕·수호왕·치유왕
import { fromCm, portalArrive, PORTAL, levelOf, killXp, huntXp, GIFT_REWARDS } from '../shared/world.js';
import { RUSH, RUSH_PHASE, RUSH_PORTAL, RUSH_SLOTS, RUSH_PAY, RUSH_MERC, RUSH_ASK, rushSlot, rushArrive, rushRound, rushRest, rushMobOf, rushMobId, rushPay, rushXpKind, rushDay, rushRank } from '../shared/rush.js';
import { MONEY_MAX, bagRoom } from '../shared/shop.js';
import { dailyDay } from '../shared/daily.js';
import { stOf, stMax, stBump } from '../shared/title.js';
import { checkQuest } from './shop.js';
import { MERCS, mercOpen, teamDmg } from '../shared/mercs.js';
import { warpTo } from './warp.js';

const TICK = 500; // 몬스터를 내보내고 단계를 넘기는 간격 (ms)

// saves(): 이 반의 저장된 학생들 [{ id, name, st }…] (순위표에 접속하지 않은 친구도 넣으려고 · server/index.js 가 넘긴다)
// office(): 용병 사무소 레벨 (0 이면 용병을 못 부른다 · 테스트 서버에서는 늘 부를 수 있다)
export function setupRush(room, { saves = () => [], office = () => 0 } = {}) {
  const officeLv = () => (room.state.freeLook ? 10 : office());
  const asks = new Map(); // 파티장 sid → 물음이 끝나는 때
  const nearGate = (p, far) => Math.hypot(fromCm(p.x) - RUSH_PORTAL.x, fromCm(p.z) - RUSH_PORTAL.z) <= far;
  const want = RUSH_SLOTS.map(() => false); // 자리마다: 출발할 때 용병을 데려갈지
  // 함께 갈 용병: 사무소 레벨로 열린 용병 가운데 아무나 (RUSH_MERC.tools 의 무기를 든). 아직 하나도 안 열렸으면 그 가운데 가장 먼저 열리는 용병
  // 학생(who)이 사냥터에서 함께 싸우던 용병이 있으면 그 용병이 이어서 오고, 아니면 다른 학생·다른 야영지와 싸우고 있지 않은 용병부터
  function pickMerc(who) {
    const all = MERCS.map((m, i) => i).filter((i) => RUSH_MERC.tools.includes(MERCS[i].tool));
    const open = all.filter((i) => mercOpen(i, officeLv()));
    const own = open.find((i) => who.includes(room.mercTeam?.owner(i)));
    if (own !== undefined) return own;
    const free = open.filter((i) => !room.mercTeam?.busy(i) && !runs.some((r) => r?.merc === i)), list = free.length ? free : open;
    if (list.length) return list[Math.floor(Math.random() * list.length)];
    return all.find((i) => MERCS[i].at) ?? all[0] ?? -1;
  }
  const roundOf = (r, round = r.round) => rushRound(round, r.base, r.n, r.merc >= 0);
  const players = room.state.players;
  const clientOf = (sid) => room.clients.find((c) => c.sessionId === sid);
  const slotOf = (p) => rushSlot(fromCm(p.x), fromCm(p.z));
  // 자리마다 하는 판: { seed, base 기준 레벨, n 사람 수, round, phase, out 나온 수, dead 쓰러진 차례, until 단계가 끝나는 시각, down 쓰러져 구경하는 학생 }
  const runs = RUSH_SLOTS.map(() => null);
  // 자리마다 지금 있는 학생 sid 들
  function inside() {
    const list = RUSH_SLOTS.map(() => []);
    for (const [sid, p] of players) { const k = slotOf(p); if (k >= 0) list[k].push(sid); }
    return list;
  }
  // 들어갈 자리: 파티 친구가 있는 야영지 (자리가 남았고 아직 출발 전이면) → 없으면 빈 야영지. 못 들어가면 까닭(글)
  function pick(sid) {
    const list = inside();
    const mates = room.party.members(sid);
    const k = list.findIndex((who) => who.some((o) => mates.includes(o)));
    if (k >= 0) return runs[k] ? '친구들이 벌써 출발했어요. 이번 러시가 끝나면 들어갈 수 있어요' : list[k].length < RUSH.max ? k : '친구들이 있는 야영지가 꽉 찼어요';
    const free = list.findIndex((who) => !who.length);
    return free >= 0 ? free : `지금 야영지 ${RUSH_SLOTS.length}곳이 모두 싸우는 중이에요. 조금 뒤에 다시 와요`;
  }
  const msgOf = (k, now = Date.now()) => {
    const r = runs[k];
    const ok = officeLv() >= 1 ? 1 : 0;
    return r ? [r.round, r.phase, r.out, [...r.dead], Math.max(0, r.until - now), r.base, r.n, r.seed, [...r.down], r.merc, ok] : [0, RUSH_PHASE.wait, 0, [], 0, 0, 0, 0, [], want[k] ? -2 : -1, ok];
  };
  const tell = (k, who = inside()[k]) => { const m = msgOf(k); for (const sid of who) clientOf(sid)?.send('rush', m); };
  // 대보스 상자 하나 (등급 tier): 가방에 넣는다. 꽉 찼으면 돈으로. 돌려줌: [물건, 개수] 또는 null(돈으로 받음)
  function chest(p, tier) {
    const list = (GIFT_REWARDS[tier] ?? []).filter((g) => g.items);
    let x = Math.random() * list.reduce((a, g) => a + g.weight, 0);
    const g = list.find((e) => (x -= e.weight) < 0) ?? list[0];
    const item = g?.items[Math.floor(Math.random() * g.items.length)], n = g ? g.n[0] + Math.floor(Math.random() * (g.n[1] - g.n[0] + 1)) : 0;
    if (!item || !p.bag || bagRoom(p.bag, item, p.bl) < n) { p.c = Math.min(MONEY_MAX, (p.c ?? 0) + RUSH_PAY.full * tier); return null; }
    p.bag.set(item, (p.bag.get(item) ?? 0) + n);
    return [item, n];
  }
  // 깬 라운드(cleared)까지의 보상과 기록. 오늘 이미 받은 라운드 몫은 빼고 준다
  function pay(r, sid, cleared, why) {
    const p = players.get(sid), who = room.who?.get(sid);
    if (!p) return null;
    const ru = rushDay(who?.ru, dailyDay());
    const g = rushPay(ru.r, cleared, r.base, r.n), myLv = levelOf(p.xp ?? 0).lv, kind = rushXpKind(r.base);
    const xp = g.kills.length ? huntXp(g.kills.reduce((a, [lv, n]) => a + killXp(kind, lv, myLv) * n, 0), p) : 0;
    p.xp = (p.xp ?? 0) + xp;
    p.c = Math.min(MONEY_MAX, (p.c ?? 0) + g.coin);
    const items = [];
    let full = 0, extra = 0; // 가방이 꽉 차 돈으로 받은 상자 수 · 그 돈
    for (const tier of g.chests) { const it = chest(p, tier); if (it) items.push(it); else { full++; extra += RUSH_PAY.full * tier; } }
    ru.r = Math.max(ru.r, Math.min(cleared, RUSH.rounds));
    if (who) who.ru = ru;
    const fresh = cleared > stOf(p, 'rushBest');
    if (fresh && p.st) { stMax(p, 'rushBest', cleared); p.st.set('rushAt', Math.floor(Date.now() / 1000)); if (r.merc >= 0) p.st.set('rushCat', 1); else p.st.delete?.('rushCat'); }
    if (why === 'clear') stBump(p, 'rushClear');
    if (xp) checkQuest(p); // 레벨이 올라 스킬 퀘스트가 끝날 수도 있다
    return [g.coin + extra, xp, items, full, stOf(p, 'rushBest'), fresh ? 1 : 0, ru.r];
  }
  // 그 학생 대신 파티장이 눌러야 하면 그 까닭(글), 눌러도 되면 null
  function notLead(sid, who) {
    const lead = room.party.leader?.(sid);
    return lead && lead !== sid && who.includes(lead) ? `파티장 ${players.get(lead)?.name ?? '친구'}님이 눌러요` : null;
  }
  // 몬스터 하나의 싸움 기록(준 피해·받은 피해)을 판에 옮겨 적는다
  function tally(r, id) {
    const f = room.monFight?.get(id);
    if (!f) return;
    for (const [sid, d] of f.dealt) r.dealt.set(sid, (r.dealt.get(sid) ?? 0) + d - (f.over?.get(sid) ?? 0));
    for (const [sid, d] of f.taken) r.taken.set(sid, (r.taken.get(sid) ?? 0) + d);
    room.monFight.delete(id);
  }
  // 공격왕·수호왕 (판이 끝날 때 · 둘 이상일 때만): 아직 안 쓰러진 이번 라운드 몬스터의 기록까지 센다
  function kings(r, k, who) {
    if (who.length < 2) return null;
    for (let i = 0; i < r.out; i++) if (!r.dead.has(i)) tally(r, rushMobId(k, r.round, i));
    const top = (map) => { const e = [...map].filter(([sid, v]) => v > 0 && players.has(sid)).sort((a, b) => b[1] - a[1])[0]; return e ? [players.get(e[0]).name ?? '친구', Math.round(e[1])] : null; };
    return [top(r.dealt), top(r.taken), top(r.healed)];
  }
  // 용병이 올 자리가 있나: 용병도 파티 한 자리를 쓴다 (야영지에 없는 파티 친구까지 센다)
  const mercFits = (who) => Math.max(who.length, ...who.map((sid) => room.party.members(sid).length + 1)) <= RUSH_MERC.max;
  const clearedOf = (r) => (r.phase === RUSH_PHASE.rest ? r.round : r.round - 1);
  function end(k, why, who = inside()[k]) {
    const r = runs[k];
    if (!r) return;
    runs[k] = null;
    const cleared = why === 'clear' ? r.round : r.round - 1;
    const top = kings(r, k, who);
    for (const sid of who) clientOf(sid)?.send('rushEnd', [cleared, why, pay(r, sid, cleared, why), top]);
    tell(k, who);
    if (r.merc >= 0) room.party.campSync?.(); // 용병과 헤어진다
  }
  room.clock.setInterval(() => {
    const now = Date.now();
    let list = null;
    runs.forEach((r, k) => {
      if (!r) return;
      const who = (list ??= inside())[k];
      if (!who.length) { runs[k] = null; return; } // 모두 나감: 조용히 끝
      if (who.every((sid) => r.down.has(sid))) { end(k, 'down', who); return; }
      if (r.phase === RUSH_PHASE.rest) {
        if (now < r.until) return;
        Object.assign(r, { round: r.round + 1, phase: RUSH_PHASE.fight, out: 0, until: now + RUSH.limit * 1000 });
        r.dead.clear();
        tell(k, who);
        return;
      }
      if (now >= r.until) { end(k, 'time', who); return; }
      const R = roundOf(r);
      if (r.out < R.count && r.out - r.dead.size < R.live) { r.out++; tell(k, who); }
    });
  }, TICK);

  return {
    // 들어가기: 광장 포탈 곁에서만
    go(client, p) {
      if (slotOf(p) >= 0) return false;
      if (Math.hypot(fromCm(p.x) - RUSH_PORTAL.x, fromCm(p.z) - RUSH_PORTAL.z) > PORTAL.reach + 2.5) return false;
      if (!room.state.freeLook && levelOf(p.xp ?? 0).lv < RUSH.lv) { client.send('dgMsg', `몬스터 러시는 Lv ${RUSH.lv}부터 들어갈 수 있어요`); return false; } // 테스트 서버에서는 레벨을 안 본다
      const k = pick(client.sessionId);
      if (typeof k !== 'number') { client.send('dgMsg', k); return false; }
      if (!inside()[k].length) want[k] = false; // 빈 야영지에 처음 들어옴: 앞 사람들이 켜 둔 것은 지운다
      const to = rushArrive(k);
      warpTo(room, client, p, to.x, to.z);
      client.send('rush', msgOf(k));
      // 파티장이 들어감: 포탈 곁에 있는 파티원에게 함께 갈지 묻는다
      const sid = client.sessionId;
      if (room.party.leader?.(sid) === sid) {
        const mates = room.party.members(sid).filter((o) => { const q = players.get(o); return q && slotOf(q) < 0 && nearGate(q, RUSH_ASK.near); });
        if (mates.length) asks.set(sid, Date.now() + RUSH_ASK.time * 1000);
        for (const o of mates) clientOf(o)?.send('rushAsk', [sid, p.name ?? '파티장']);
      }
      return true;
    },
    // 파티장의 물음에 '입장': 그 야영지로 (포탈 둘레에서 · 물은 지 RUSH_ASK.time 초 안 · 출발 전 · 자리가 남았을 때)
    join(client, p, lead) {
      const sid = client.sessionId, q = players.get(lead), k = q ? slotOf(q) : -1;
      if (slotOf(p) >= 0 || !(asks.get(lead) > Date.now()) || !room.party.members(sid).includes(lead) || !nearGate(p, RUSH_ASK.near + 5)) return false;
      if (k < 0) { client.send('dgMsg', '파티장이 야영지에서 나왔어요'); return false; }
      if (!room.state.freeLook && levelOf(p.xp ?? 0).lv < RUSH.lv) { client.send('dgMsg', `몬스터 러시는 Lv ${RUSH.lv}부터 들어갈 수 있어요`); return false; }
      if (runs[k]) { client.send('dgMsg', '친구들이 벌써 출발했어요. 이번 러시가 끝나면 들어갈 수 있어요'); return false; }
      if (inside()[k].length >= RUSH.max) { client.send('dgMsg', '친구들이 있는 야영지가 꽉 찼어요'); return false; }
      const to = rushArrive(k);
      warpTo(room, client, p, to.x, to.z);
      tell(k);
      return true;
    },
    // 끊겼던 학생이 다시 붙음: 야영지에 있으면 판 상태를 다시 보낸다 (새로 고친 화면은 하던 판을 모른다)
    back(client, p) {
      const k = slotOf(p);
      if (k >= 0) client.send('rush', msgOf(k));
    },
    // 끝내 돌아오지 않음 (server/index.js onLeave, 저장하기 전): 하던 판이 있으면 깬 데까지 보상과 기록을 준다
    gone(sid) {
      const p = players.get(sid), k = p ? slotOf(p) : -1;
      if (k < 0 || !runs[k]) return null;
      return pay(runs[k], sid, clearedOf(runs[k]), 'out');
    },
    // 힐러가 채워 준 체력 (server/healer.js): 하는 판이 있으면 치유왕 셈에 더한다
    healed(sid, n) {
      const p = players.get(sid), r = p && runs[slotOf(p)];
      if (r && n > 0) r.healed.set(sid, (r.healed.get(sid) ?? 0) + n);
    },
    // 나가기: 광장의 들어가는 포탈 앞으로 (남은 친구가 있으면 판은 이어진다)
    out(client, p) {
      const k = slotOf(p);
      if (k < 0) return false;
      if (runs[k]) { const c = clearedOf(runs[k]); client.send('rushEnd', [c, 'out', pay(runs[k], client.sessionId, c, 'out')]); } // 하던 판이 있으면 깬 데까지 받고 나간다
      const to = portalArrive(RUSH_PORTAL);
      warpTo(room, client, p, to.x, to.z);
      return true;
    },
    // 출발: 그 야영지에 있는 누구나. 기준 레벨(지금 있는 학생들의 평균)과 사람 수는 이때 정해져 판이 끝날 때까지 그대로
    start(client, p) {
      const k = slotOf(p);
      if (k < 0 || runs[k]) return false;
      const who = inside()[k], no = notLead(client.sessionId, who);
      if (no) { client.send('dgMsg', `출발은 ${no}`); return false; }
      const base = Math.round(who.reduce((a, sid) => a + levelOf(players.get(sid).xp ?? 0).lv, 0) / who.length);
      const merc = want[k] && mercFits(who) && officeLv() >= 1 ? pickMerc(who) : -1;
      if (want[k] && !mercFits(who)) for (const sid of who) clientOf(sid)?.send('dgMsg', '파티가 꽉 차서 고양이 용병은 함께 못 왔어요');
      runs[k] = { merc, aidAt: 0, dealt: new Map(), taken: new Map(), healed: new Map(), seed: 1 + Math.floor(Math.random() * 9998), base, n: who.length, round: 1, phase: RUSH_PHASE.fight, out: 0, dead: new Set(), until: Date.now() + RUSH.limit * 1000, down: new Set() };
      tell(k, who);
      if (merc >= 0) room.party.campSync?.(); // 함께 온 용병과 파티가 된다
      return true;
    },
    // 용병을 데려갈지 (출발 전에만 · 야영지에 있는 누구나)
    setMerc(client, p, on) {
      const k = slotOf(p);
      if (k < 0 || runs[k]) return false;
      const no = notLead(client.sessionId, inside()[k]);
      if (no) { client.send('dgMsg', `고양이 용병은 ${no}`); return false; }
      if (on && officeLv() < 1) { client.send('dgMsg', '용병 사무소를 지으면 고양이 용병을 부를 수 있어요'); return false; }
      if (on && !mercFits(inside()[k])) { client.send('dgMsg', `용병도 파티 한 자리를 써요. 파티가 ${RUSH_MERC.max}명 이하일 때 함께 가요`); return false; }
      want[k] = !!on;
      tell(k);
      return true;
    },
    // 용병의 한 대 (화면이 알림): 지금 라운드의, 이미 나온, 아직 안 쓰러진 몬스터에게. 간격(gap)보다 잦으면 버린다 (여러 화면이 함께 알리므로 가장 먼저 온 것만)
    aid(client, p, msg) {
      const [id, x, z] = Array.isArray(msg) ? msg : [], m = typeof id === 'string' ? rushMobOf(id) : null, now = Date.now();
      const r = m && runs[m.k];
      if (!r || r.merc < 0 || slotOf(p) !== m.k || r.phase !== RUSH_PHASE.fight || m.r3 !== r.round % 3 || m.i >= r.out || r.dead.has(m.i) || now - r.aidAt < RUSH_MERC.gap) return false;
      r.aidAt = now;
      const near = Number.isFinite(x) && Number.isFinite(z) && rushSlot(fromCm(x), fromCm(z)) === m.k;
      room.broadcast('monHit', [`merc:${r.merc}:${client.sessionId}`, id, Math.round(near ? x : p.x), Math.round(near ? z : p.z), Math.round(teamDmg(r.base) * RUSH_MERC.dmg * 10), 1]);
      return true;
    },
    // 처치 (server/index.js 'kill' 이 러시 몬스터면 넘긴다): 지금 라운드의, 이미 나온, 아직 안 쓰러진 것만. 경험치·부산물은 없다
    kill(id, sid) {
      const m = rushMobOf(id), p = players.get(sid);
      const r = m && runs[m.k];
      if (!r || !p || slotOf(p) !== m.k || r.phase !== RUSH_PHASE.fight || m.r3 !== r.round % 3 || m.i >= r.out || r.dead.has(m.i)) return false;
      r.dead.add(m.i);
      tally(r, id);
      if (r.dead.size < roundOf(r).count) { tell(m.k); return true; }
      if (r.round >= Math.min(RUSH.open, RUSH.rounds)) { end(m.k, 'clear'); return true; }
      Object.assign(r, { phase: RUSH_PHASE.rest, until: Date.now() + rushRest(r.round) * 1000 });
      if (roundOf(r).boss) r.down.clear(); // 보스 라운드를 깸: 구경하던 학생도 다시 싸운다
      tell(m.k);
      return true;
    },
    // 야영지에서 쓰러짐 (server/index.js 'revive'): 쉼터에서 일어나고 경험치를 잃지 않는다. 야영지가 아니면 null
    revive(p, sid) {
      const k = slotOf(p);
      if (k < 0) return null;
      if (runs[k]) { runs[k].down.add(sid); tell(k); }
      return rushArrive(k);
    },
    // 시험용 (테스트 서버만): 하는 판을 그 라운드의 처음으로 건너뛴다. 출발 전이면 출발부터
    jump(client, p, round) {
      const k = slotOf(p), n = Math.floor(Number(round));
      if (!room.state.freeLook || k < 0 || !(n >= 1 && n <= RUSH.open)) return false;
      if (!runs[k]) this.start(client, p);
      Object.assign(runs[k], { round: n, phase: RUSH_PHASE.fight, out: 0, until: Date.now() + RUSH.limit * 1000 });
      runs[k].dead.clear();
      tell(k);
      return true;
    },
    // 러시 창에 보일 것: 반 순위표 (저장된 학생 + 지금 접속한 학생의 새 기록) · 내 최고 기록 · 오늘 보상받은 라운드
    rank(client, p) {
      const rows = new Map();
      for (const s of saves()) if (s?.st?.rushBest > 0) rows.set(s.id, { name: s.name, best: s.st.rushBest, at: s.st.rushAt ?? 0, cat: s.st.rushCat ? 1 : 0 });
      for (const [sid, o] of players) { const id = room.who?.get(sid)?.id ?? sid; if (stOf(o, 'rushBest') > 0) rows.set(id, { name: o.name, best: stOf(o, 'rushBest'), at: stOf(o, 'rushAt'), cat: stOf(o, 'rushCat') ? 1 : 0 }); }
      client.send('rushRank', [rushRank([...rows.values()]).map((a) => [String(a.name ?? ''), a.best, a.cat]), stOf(p, 'rushBest'), rushDay(room.who?.get(client.sessionId)?.ru, dailyDay()).r]);
    },
    inside,
    // 그 학생과 함께 싸우는 용병 [야영지, 용병 번호] (없으면 null) · 용병과 함께 싸우는 학생 모두 · 그 용병이 러시에 나가 있나 (server/party.js · mercteam.js)
    mercOf(sid) { const p = players.get(sid), k = p ? slotOf(p) : -1; return runs[k]?.merc >= 0 ? [k, runs[k].merc] : null; },
    mercSids() { return runs.some((r) => r?.merc >= 0) ? inside().flatMap((who, k) => (runs[k]?.merc >= 0 ? who : [])) : []; },
    mercAway: (i) => runs.some((r) => r?.merc === i),
    runOf: (k) => runs[k],
  };
}
