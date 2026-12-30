// 레이드 (서버, docs/레이드_설계.md): 이번 주 공유 체력 · 입장 무제한 (2026-12-17, 전에는 하루 1번) · 서버가 직접 움직이는 거대 보스
// 보스는 학생 화면이 맡지 않는다 (monSync 아님): 서버가 0.1초마다 노릴 학생·걷기·패턴을 정하고 레이드 안 학생에게만 보낸다
// 학생이 보스를 때리면 늘 하던 대로 monHit (id RAID_ID) → index.js 가 hit() 에 넘겨 체력을 깎는다. 보스에게 맞았는지는 화면이 스스로 본다 (raidHits)
//
// 화면 → 서버  'raidGo' 참가 (오른쪽 ⚔️ 레이드 창) · 'raidOut' ESC 메뉴로 나가기 · 'raidInfo' 레이드 창 열기
//              나가는 포탈은 보통 포탈('portal')이라 마을 광장으로 옮겨진 뒤 tick 이 'out' 으로 끝낸다
// 서버 → 화면  'raid' [x cm, z cm, 방향 ×1000, 체력, 최대 체력, 싸우는 사람 수] 0.2초마다 레이드 안에
//              'raidAct' [패턴 번호, x cm, z cm, 방향 ×1000, 지난 ms] 패턴 시작 (들어온 학생에게는 하던 패턴을 지난 만큼 빼고)
//              'raidInfo' [보스, 체력, 최대 체력, 오늘 내가 들어간 수, 이번 주 참여한 학생 수, 지금 싸우는 수]
//              'raidIn' [보스, 남은 ms] 들어옴 · 'raidEnd' [준 피해, 까닭] 한 번 입장이 끝남 · 'raidKill' 마지막 일격 학생 이름
import { fromCm, toCm, portalArrive, PORTALS, levelOf, STATUS, SKILLS } from '../shared/world.js';
import { dailyDay } from '../shared/daily.js';
import {
  RAID, RAID_TIME, RAID_DPS_MAX, RAID_PATTERNS, RAID_PATTERN_KEYS, RAID_BOSSES, RAID_BOSS_NOW,
  inRaid, raidWeek, raidMaxHp, raidClamp, raidRage, raidXp,
} from '../shared/raid.js';
import * as classes from './classes.js';
import { clothList, CLOTH_BY_ID } from '../shared/clothes.js';
import { mailHasCloth } from '../shared/mail.js';
import { grantTitle } from '../shared/title.js';
import { warpTo } from './warp.js';

const TICK = 100; // 보스 움직임 (ms)
const SEND = 200; // 자리 보내기 (ms)
const PICK_AGAIN = 8; // 노리는 학생을 이만큼(초)마다 다시 고른다
const REST = [0.6, 1.4]; // 패턴 사이 쉬는 초 (사이에서 무작위)
const KILL_STAY = 6000; // 보스가 쓰러진 뒤 레이드에 머무는 시간 (ms): 쓰러지는 모습을 보고 나간다
const STUN_MAX = Math.max(STATUS.stun.time, SKILLS.greatCrash.stun); // 가장 긴 기절 (대검사 파쇄참)
const RESPAWN = KILL_STAY + 1000; // 쓰러진 뒤 이만큼(ms) 지나면 체력 가득으로 다시 나타난다 (2026-12-18: 주에 한 번이 아니라 잡을 때마다)
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// 이 값을 올리면 서버가 켜질 때 한 번: 이번 주 보스 최대 체력을 지금 기준(RAID_BOSSES.hp)으로 다시 정한다(깎인 비율은 그대로) · RAID_RESET_ENTRY 면 오늘 입장권도 비운다 · RAID_RESET_REVIVE 면 비율 대신 체력 가득으로 살리고 쓰러진 기록·기여도를 비운다 (받은 보상은 그대로, 다시 쓰러뜨리면 없는 것만)
// 1: 2026-12-17 학생 한 명당 체력 12만 → 6만 + 입장권 비움 · 2: 6만 → 6천 (입장권은 그대로) · 3: 공격력 40·입장 무제한과 함께 지금 학생 수로 다시 (비율 그대로) · 4: 6천 → 1만 (5명 몫 5만)
// 5: 2026-12-17 선생님: 이미 쓰러진 이번 주 티라노를 5만으로 새로 살림 (입장 횟수는 그대로)
const RAID_RESET = 6, RAID_RESET_ENTRY = true, RAID_RESET_REVIVE = true;

export function setupRaid(room) {
  const code = room.classCode || '_guest';
  const players = room.state.players;
  const inside = new Map(); // sid → { id: 저장 열쇠, until: 끝나는 시각, dmg: 이번에 준 피해, win: [초당 피해 세기 시각, 피해] }
  const boss = { x: RAID.x, z: RAID.z - 20, rot: 0, act: null, actT: 0, foe: null, pickT: 0, rest: 2, cool: {}, stun: 0, tauntSid: null, tauntT: 0 }; // tauntSid: 도발한 기사 · tauntT: 도발이 남은 초
  let S = classes.loadRaid(code);
  const save = () => classes.storeRaid(code, S);
  const B = () => RAID_BOSSES[S.boss] ?? RAID_BOSSES[RAID_BOSS_NOW];
  const students = () => (room.classCode ? classes.publicRoster(code)?.students.length ?? 0 : 0);
  // 주가 바뀌면 새 보스 (지난 주 것은 버린다: 보상은 4단계)
  function week() {
    const w = raidWeek();
    if (S?.week === w) {
      if ((S.reset ?? 0) === RAID_RESET) return;
      const key = RAID_BOSSES[S.boss] ? S.boss : RAID_BOSS_NOW, max = raidMaxHp(key, students(), S.mult ?? 1);
      S.hp = RAID_RESET_REVIVE ? max : S.killedAt ? 0 : Math.round(max * (S.max > 0 ? S.hp / S.max : 1));
      Object.assign(S, { max, reset: RAID_RESET });
      if (RAID_RESET_REVIVE) { Object.assign(S, { killedAt: 0, killer: '', contrib: {}, live: {}, won: null }); Object.assign(boss, { x: RAID.x, z: RAID.z - 20, rot: 0, act: null, foe: null, rest: 2, cool: {} }); }
      if (RAID_RESET_ENTRY) S.entered = {};
      save();
      return;
    }
    const mult = S?.mult ?? 1;
    S = { week: w, boss: RAID_BOSS_NOW, mult, max: raidMaxHp(RAID_BOSS_NOW, students(), mult), hp: 0, killedAt: 0, killer: '', contrib: {}, entered: {}, live: {}, reset: RAID_RESET };
    S.hp = S.max;
    Object.assign(boss, { x: RAID.x, z: RAID.z - 20, rot: 0, act: null, foe: null, rest: 2, cool: {} });
    save();
  }
  week();
  const clientOf = (sid) => room.clients.find((c) => c.sessionId === sid);
  const idOf = (sid) => room.who.get(sid)?.id ?? null;
  const tellIn = (type, msg) => { for (const sid of inside.keys()) clientOf(sid)?.send(type, msg); };
  const actMsg = () => [RAID_PATTERN_KEYS.indexOf(boss.act.k), toCm(boss.act.x), toCm(boss.act.z), Math.round(boss.act.rot * 1000), Math.round(boss.actT * 1000)];

  // 레이드에 들어감: 몇 번이든 (오늘 들어간 횟수만 센다). 들어가도 되면 true
  function enter(client, p) {
    week();
    const id = idOf(client.sessionId);
    if (!id) return false;
    if (S.killedAt) { client.send('dgMsg', `${B().name}가 방금 쓰러졌어요! 곧 다시 나타나요`); return false; }
    const day = dailyDay(), t = S.times ??= {};
    t[id] = [day, (t[id]?.[0] === day ? t[id][1] : 0) + 1];
    S.entered[id] = day; // 이번 주 참여한 학생 (참여 인원)
    join(client.sessionId, id, Date.now() + RAID_TIME * 1000);
    return true;
  }
  // 레이드 안에 넣기: 들어올 때 · 서버가 다시 켜지거나 접속이 끊겼다 돌아왔을 때 (S.live 에 적어 둔 끝나는 시각까지)
  function join(sid, id, until) {
    (S.live ??= {})[id] = until;
    save();
    inside.set(sid, { id, until, dmg: 0, win: [0, 0] });
    if (inside.size === 1) boss.rest = 2.5; // 아무도 없던 레이드: 들어온 학생이 숨 돌릴 틈
    clientOf(sid)?.send('raidIn', [S.boss, until - Date.now()]);
    if (boss.act) clientOf(sid)?.send('raidAct', actMsg());
  }
  // 한 번 입장이 끝남 (나가는 포탈 · 쓰러짐 · 시간 다 됨 · 접속 끊김)
  function end(sid, why) {
    const r = inside.get(sid);
    if (!r) return;
    inside.delete(sid);
    if (why !== 'gone') { delete S.live?.[r.id]; save(); } // 접속이 끊긴 것은 돌아오면 이어 싸운다
    clientOf(sid)?.send('raidEnd', [Math.round(r.dmg), why]);
    if (boss.foe === sid) boss.foe = null;
    if (boss.tauntSid === sid) boss.tauntT = 0;
  }
  function warpOut(sid) {
    const p = players.get(sid);
    const c = clientOf(sid);
    if (!p || !c) return;
    const to = portalArrive(PORTALS[0]); // 마을 광장 (들판 포탈 앞)
    warpTo(room, c, p, to.x, to.z);
  }

  // 학생이 보스를 때림 (index.js monHit): 레이드 안 학생 것만, 한 사람 초당 RAID_DPS_MAX 까지. 받아들였으면 true (다른 화면에 피해 숫자를 전함)
  function hit(sid, dmg) {
    const r = inside.get(sid);
    if (!r || !(dmg > 0) || S.killedAt || S.hp <= 0) return false;
    const now = Date.now();
    if (now - r.win[0] >= 1000) r.win = [now, 0];
    const d = Math.min(dmg, RAID_DPS_MAX - r.win[1], S.hp);
    if (!(d > 0)) return false;
    const calm = raidRage(B(), S.hp, S.max) === 1;
    r.win[1] += d;
    r.dmg += d;
    S.hp -= d;
    const c = (S.contrib[r.id] ??= { name: players.get(sid)?.name ?? '', dmg: 0 });
    c.dmg += d;
    if (calm && raidRage(B(), S.hp, S.max) > 1) tellIn('dgMsg', `🔥 ${B().name}가 화가 났어요! 광폭화: 모든 움직임이 빨라져요`);
    if (S.hp <= 0) {
      S.hp = 0;
      S.killedAt = now;
      S.killer = players.get(sid)?.name ?? '';
      S.won = wonNow();
      boss.act = null;
      tellIn('raidKill', S.killer);
      room.news?.('raid', { s: B().name });
      send();
      // 경험치: 이번 판에 피해를 준, 지금 접속한 학생 (레벨이 낮을수록 많이 · 2026-12-18) · 그 주에 처음 잡을 때만 그대로, 두 번째부터 5분의 1 (S.xpGot)
      for (const [s, q] of players) {
        const id = idOf(s);
        if (!(S.contrib[id]?.dmg > 0)) continue;
        const again = !!S.xpGot?.[id];
        const xp = raidXp(B(), levelOf(q.xp ?? 0).lv, again);
        (S.xpGot ??= {})[id] = (S.xpGot[id] ?? 0) + 1;
        if (!(xp > 0)) continue;
        q.xp = (q.xp ?? 0) + xp;
        clientOf(s)?.send('dgMsg', `${B().name}를 쓰러뜨려 경험치 +${xp.toLocaleString()}!`);
      }
      for (const id of players.keys()) reward(id); // 이번 주에 들어간 학생 모두 (레이드 밖·접속 안 한 학생은 들어올 때 reward)
    }
    save();
    return true;
  }

  // 기절 (성전사 심판의 일격 · 기사 패링, index.js monHit 피해 0): 하던 패턴이 끊기고 sec 초 동안 멈춘다. 받아들였으면 true
  function stun(sid, sec) {
    if (!inside.has(sid) || S.killedAt || !(sec > 0)) return false;
    boss.stun = Math.max(boss.stun, Math.min(sec, STUN_MAX));
    if (boss.act) { boss.act = null; boss.rest = REST[0]; }
    return true;
  }

  // 도발 (기사, server/taunt.js): sec 초 동안 그 기사만 노린다. 하던 패턴은 끊기지 않는다. 받아들였으면 true
  function taunt(sid, sec) {
    const p = players.get(sid);
    if (!inside.has(sid) || !p || S.killedAt || Math.hypot(fromCm(p.x) - boss.x, fromCm(p.z) - boss.z) > SKILLS.taunt.radius + B().body + 2) return false; // 2m: 통신이 밀린 만큼
    boss.tauntSid = sid;
    boss.tauntT = sec;
    return true;
  }

  // 보상 자격 (이번 주에 한 번이라도 쓰러뜨렸으면): 쓰러뜨릴 때마다 그 판 기여도 topN 위·1등을 더해 간다
  // 다시 나타나면 기여도는 새로 세지만, 그 전 판에서 든 순위는 남아 나중에 들어온 학생도 우편을 받는다
  function wonNow() {
    const won = S.won ?? { n: 0, top: [], best: [] };
    const top = Object.entries(S.contrib).sort((a, b) => b[1].dmg - a[1].dmg).slice(0, B().topN ?? 0).map(([id]) => id);
    return { n: won.n + 1, top: [...new Set([...won.top, ...top])], best: [...new Set([...won.best, ...top.slice(0, 1)])] };
  }
  // 다시 나타남: 체력 가득 · 이번 판 기여도·마지막 일격 비움 (보상 자격 S.won 과 참여 명단은 그 주 내내 남는다)
  function respawn() {
    S.won ??= wonNow(); // 이 기능 전에 쓰러진 기록 (won 이 없다)
    const key = RAID_BOSSES[S.boss] ? S.boss : RAID_BOSS_NOW;
    Object.assign(S, { max: raidMaxHp(key, students(), S.mult ?? 1), killedAt: 0, killer: '', contrib: {}, live: {} });
    S.hp = S.max;
    Object.assign(boss, { x: RAID.x, z: RAID.z - 20, rot: 0, act: null, foe: null, rest: 2, cool: {} });
    save();
  }

  // ── 보스 움직임 ──
  // 노릴 학생: 지금 노리는 학생이 아직 안에 있으면 그대로, PICK_AGAIN 초마다 가까운 학생 쪽으로 (가끔은 아무나)
  function pickFoe(people) {
    boss.pickT -= TICK / 1000;
    if (boss.tauntT > 0 && people.has(boss.tauntSid)) { boss.foe = boss.tauntSid; boss.pickT = 0; return people.get(boss.foe); } // 도발이 풀리면 바로 다시 고른다
    if (boss.foe && people.has(boss.foe) && boss.pickT > 0) return people.get(boss.foe);
    boss.pickT = PICK_AGAIN;
    const list = [...people.entries()];
    let best = list[0];
    if (Math.random() < 0.3) best = list[Math.floor(Math.random() * list.length)];
    else for (const e of list) if (Math.hypot(e[1].x - boss.x, e[1].z - boss.z) < Math.hypot(best[1].x - boss.x, best[1].z - boss.z)) best = e;
    boss.foe = best[0];
    return best[1];
  }
  function startAct(k, foe) {
    const P = RAID_PATTERNS[k];
    const rot = Math.atan2(foe.x - boss.x, foe.z - boss.z);
    boss.rot = rot;
    let x = boss.x, z = boss.z;
    if (P.at === 'foe') { // 노린 학생 자리 (보스에게서 reach 안, 싸움터 안)
      const d = Math.min(P.reach, Math.hypot(foe.x - boss.x, foe.z - boss.z));
      ({ x, z } = raidClamp(boss.x + Math.sin(rot) * d, boss.z + Math.cos(rot) * d, P.r * 0.3));
    }
    boss.act = { k, x, z, rot, runFrom: null };
    boss.actT = 0;
    boss.cool[k] = P.cool;
    tellIn('raidAct', actMsg());
  }
  function step(dt, people) {
    boss.tauntT -= dt;
    if (boss.stun > 0) { boss.stun -= dt; return; }
    const BS = B();
    dt *= raidRage(BS, S.hp, S.max); // 광폭화: 보스 시간을 빨리 흘린다 (걷기·돌기·패턴·쉬는 틈·다시 쓰기 모두)
    for (const k in boss.cool) boss.cool[k] -= dt;
    if (boss.act) {
      const P = RAID_PATTERNS[boss.act.k];
      boss.actT += dt;
      if (P.run && boss.actT > P.warn) { // 돌진: 예고가 다 차면 직선을 따라 달린다 (몸이 싸움터 밖으로 나가지 않게)
        const a = boss.act;
        a.runFrom ??= { x: boss.x, z: boss.z };
        const k = Math.min(1, (boss.actT - P.warn) / P.run);
        Object.assign(boss, raidClamp(a.runFrom.x + Math.sin(a.rot) * P.len * k, a.runFrom.z + Math.cos(a.rot) * P.len * k, BS.body));
      }
      if (boss.actT >= P.end) { boss.act = null; boss.rest = REST[0] + Math.random() * (REST[1] - REST[0]); }
      return;
    }
    if (!people.size) return; // 아무도 없으면 쉰다
    const foe = pickFoe(people);
    const want = Math.atan2(foe.x - boss.x, foe.z - boss.z);
    const turn = wrap(want - boss.rot);
    boss.rot = wrap(boss.rot + Math.sign(turn) * Math.min(Math.abs(turn), BS.turn * dt));
    const d = Math.hypot(foe.x - boss.x, foe.z - boss.z);
    boss.rest -= dt;
    if (boss.rest <= 0 && Math.abs(turn) < 0.6) {
      const ok = BS.patterns.filter((k) => (boss.cool[k] ?? 0) <= 0 && d <= RAID_PATTERNS[k].range && d >= (RAID_PATTERNS[k].min ?? 0));
      if (ok.length) { startAct(ok[Math.floor(Math.random() * ok.length)], foe); return; }
    }
    if (d > BS.body + 2.5) Object.assign(boss, raidClamp(boss.x + Math.sin(boss.rot) * BS.speed * dt, boss.z + Math.cos(boss.rot) * BS.speed * dt, BS.body));
  }
  const send = () => tellIn('raid', [toCm(boss.x), toCm(boss.z), Math.round(boss.rot * 1000), Math.round(S.hp), S.max, inside.size]);

  let sentAt = 0;
  room.clock.setInterval(() => {
    week();
    const now = Date.now();
    const people = new Map(); // 레이드 안에 서 있는 학생 → 자리
    for (const [sid, p] of players) {
      const x = fromCm(p.x), z = fromCm(p.z);
      if (!inRaid(x, z)) continue;
      if (!inside.has(sid)) { // 서버가 다시 켜졌거나 다시 접속함: 끝나는 시각 전이면 이어 싸우고, 아니면 들판으로
        const id = idOf(sid);
        if (id && S.live?.[id] > now && !S.killedAt) join(sid, id, S.live[id]);
        else { warpOut(sid); continue; }
      }
      people.set(sid, { x, z });
    }
    for (const [sid, r] of inside) {
      if (!players.has(sid)) end(sid, 'gone');
      else if (!people.has(sid)) end(sid, 'out'); // 나가는 포탈 · 쓰러져 마을로
      else if (now >= r.until || (S.killedAt && now - S.killedAt > KILL_STAY)) { end(sid, S.killedAt ? 'kill' : 'time'); warpOut(sid); }
    }
    if (S.killedAt && now - S.killedAt > RESPAWN) respawn();
    if (!S.killedAt) step(TICK / 1000, people);
    if (now - sentAt >= SEND && inside.size) { sentAt = now; send(); }
  }, TICK);

  // 시험 명령 /raid (테스트 서버): 오늘 들어간 기록을 지워 다시 들어가게
  // 보상: 이번 주 보스를 쓰러뜨렸으면 그 보스의 옷(티라노 꼬리)을 우편으로 (이미 있으면 그만) · 이번 주 레이드에 들어간 학생만 (2026-12-17 선생님: 참여 인원만) · 쓰러뜨린 순간 접속했거나 그 주에 나중에 들어올 때
  function reward(sid, client = null) { // client: 막 들어온 학생 (아직 room.clients 에 없을 수 있다)
    week();
    const p = players.get(sid), bs = B();
    const won = S.won ?? (S.killedAt ? wonNow() : null);
    if (!won || !p || !S.entered[idOf(sid)]) return false;
    // 기여도(쓰러뜨린 판의 준 피해) topN 위 안에 든 적이 있으면 top 옷(노란 꼬리)도
    const want = [bs.reward, won.top.includes(idOf(sid)) ? bs.top : null, won.best.includes(idOf(sid)) ? bs.best : null].filter((id) => CLOTH_BY_ID[id]); // 1등은 best(검정 꼬리)도
    // 이미 가졌거나 아직 받지 않은 우편에 들어 있으면 또 보내지 않는다 (레이드가 되풀이돼도 꼬리는 한 벌씩)
    const own = clothList(p.cl), box = room.mailList?.(sid), got = want.filter((id) => !own.includes(id) && !mailHasCloth(box, id));
    // 기간제 칭호 (쓰러뜨린 때부터 7일): 레이드 용사 · 기여도 상위권이면 레이드 선봉장 · 1등이면 레이드 영웅
    const at = S.killedAt || Date.now();
    p.tt = grantTitle(p.tt, 'raid', at);
    if (won.top.includes(idOf(sid))) p.tt = grantTitle(p.tt, 'raidTop', at);
    if (won.best.includes(idOf(sid))) p.tt = grantTitle(p.tt, 'raidBest', at);
    if (!got.length || !room.sendMail) return false;
    const top5 = got.includes(bs.top);
    room.sendMail(sid, {
      from: '레이드', title: `${bs.by ? `${bs.by}의 ` : ''}${bs.name} 레이드 보상`,
      text: `레이드에 함께해서 ${bs.name}를 쓰러뜨렸어요!${got.includes(bs.best) ? ' 기여도 1등! 검정 꼬리도 함께 보내요.' : ''}${top5 ? ` 기여도 ${bs.topN}위 안에 들어 노란 꼬리도 함께 보내요.` : ''} 받기를 누르면 옷장에 들어가요.`,
      items: got.map((id) => ['cl', id, 1]),
    }, client);
    (client ?? clientOf(sid))?.send('raidReward', got);
    return true;
  }
  const again = (sid) => { delete S.times?.[idOf(sid)]; save(); };
  // 레이드 창 (오른쪽 ⚔️ 레이드 단추)
  function info(client) {
    week();
    const id = idOf(client.sessionId);
    client.send('raidInfo', [S.boss, Math.round(S.hp), Math.round(S.max), id && S.times?.[id]?.[0] === dailyDay() ? S.times[id][1] : 0, Object.keys(S.entered).length, inside.size]);
  }
  // 참가: 어디서든 레이드 싸움터 안으로 (들어가도 되는지는 enter 가 본다)
  function go(client, p) {
    if (inside.has(client.sessionId) || !enter(client, p)) return false;
    const to = { x: RAID.x, z: RAID.z + RAID.r - 8 }; // 들판 남쪽 안쪽 (나가는 포탈 골목은 숲에 둘러싸여 카메라가 가린다)
    warpTo(room, client, p, to.x, to.z);
    return true;
  }
  // ESC 메뉴로 나가기: 이번 입장을 끝내고 마을 광장으로
  function out(client) {
    if (!inside.has(client.sessionId)) return;
    end(client.sessionId, 'out');
    warpOut(client.sessionId);
  }
  return { enter, hit, stun, taunt, again, info, go, out, reward };
}
