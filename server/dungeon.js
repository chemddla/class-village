// 던전 (서버, 던전 셋이 칸을 함께 씀 · 판마다 kind): 들어가고 나가기, 파티 함께 가기, 출발, 판 상태(쓰러뜨린 몬스터 · 열린 문), 구역을 다 잡으면 다음 문 열기,
// 시간 한도·아무도 없으면 판 끝 (규칙·맵은 shared/dungeon.js)
// 판은 메모리에 두고(방마다 칸마다 하나), 서버가 다시 켜져도(배포) 이어 하도록 파일에도 적어 둔다 (맨 아래 '서버가 다시 켜져도'). 판마다 함께하는 사람(members)이 정해진다: 처음 들어간 학생 + 출발 전에 따라 들어온 파티원
// 화면 → 서버  'dgEnter' 난이도 번호 또는 [난이도, 던전 번호] (그 던전 들어가는 포탈 앞에서) · 'dgJoin' 함께 갈 파티원 sid (함께 갈까요? 에 '함께 가기')
//              'dgGo' 출발 (0구역에서) · 'dgPortal' 1 나가기(던전 0구역 포탈 앞) · 'dgLeave' 나가기 (던전 안 어디서든, ESC 메뉴)
//              'dg' 내 칸 판 상태 달라고 하기
// 서버 → 화면  'dg' [칸, 열린 길목(비트, dgOpenMask), [쓰러뜨린 몬스터 차례…], 난이도, 사람 수, 출발했으면 1, 남은 시간 ms, 던전 번호] (바뀔 때마다 그 칸에 있는 학생에게)
//              'dgOpen' [칸, 열린 길목] 문이 막 열림 · 'dgNo' 못 들어간 까닭 · 'dgAsk' [들어간 파티원 sid, 이름, 난이도, 던전 번호] 함께 갈까요?
//              'dgMsg' 알림 글 (시간이 다 됨 등)
import { stBump } from '../shared/title.js';
import { fromCm, portalArrive, dgGateOf, PORTAL, PORTALS, levelOf } from '../shared/world.js';
import {
  DG_SLOTS, DG_OPEN, DG_KIND, DG_DIFFS, DG_TIME, DG_MAX, DG_ASK_NEAR, dgDiffOk, dgKindOk, dgSlot, dgMobOf, dgMobMul, dgOpenMask, dgReach, dgExitPortal, dgClearPortal, dgArrive, DG_PORTAL, dgClearBit, forestOpen,
  dgEntryLv, dgFee, DUNGEONS,
} from '../shared/dungeon.js';
import { buildLevel } from '../shared/ages.js';
import { MONEY_MAX } from '../shared/shop.js';
import * as classes from './classes.js';
import { warpTo } from './warp.js';
import { eul, ro } from '../shared/josa.js';

const BACK_WAIT = 60000; // 서버가 다시 켜진 뒤, 하던 학생이 돌아오기를 이만큼(ms) 기다린다 (그 뒤로도 칸이 비어 있으면 판을 끝낸다)
const EMPTY_END = 5000; // 칸이 이만큼(ms) 비어 있으면 판을 끝낸다 (스스로 나가면 판에서 빠지므로, 이것은 접속이 끊긴 채 칸에 남은 경우)

export function setupDungeon(room) {
  const players = room.state.players;
  const fresh = () => ({ kind: 0, diff: -1, dead: new Set(), way: -1, open: 0, started: false, members: new Set(), back: new Map(), n: 1, until: 0, emptyAt: 0, paid: new Map() }); // paid: 낸 입장료 (sid → C, 출발 전에 나가면 돌려준다) · back: 서버가 다시 켜지기 전에 하던 학생 (저장 열쇠 → [x, z, 방향])
  const runs = DG_SLOTS.map(fresh); // diff: 난이도 (-1 = 비어 있는 칸)
  const slotOf = (p) => (p ? dgSlot(fromCm(p.x), fromCm(p.z)) : -1);
  const clientOf = (sid) => room.clients.find((c) => c.sessionId === sid);
  const view = (k) => { const r = runs[k]; return [k, r.open, [...r.dead], r.diff, r.started ? r.n : r.members.size, r.started ? 1 : 0, Math.max(0, r.until - Date.now()), r.kind]; };
  const here = () => { const n = DG_SLOTS.map(() => 0); for (const p of players.values()) { const k = slotOf(p); if (k >= 0) n[k]++; } return n; };
  const runOf = (sid) => runs.findIndex((r) => r.diff >= 0 && r.members.has(sid)); // 내가 함께하는 판의 칸
  const nearGate = (p, reach, kind) => { const g = dgGateOf(kind); return Math.hypot(fromCm(p.x) - g.x, fromCm(p.z) - g.z) <= reach; };
  const mobOf = (id) => dgMobOf(id, (slot) => runs[slot].kind); // 이 학급 방의 판으로 (어느 던전을 펼쳤는지)
  // 그 칸에 있는 학생 모두에게
  const tell = (k, type = 'dg', msg = view(k)) => {
    for (const c of room.clients) if (slotOf(players.get(c.sessionId)) === k) c.send(type, msg);
  };
  // 막힌 곳 판정(isBlocked)이 이 방의 판 상태를 쓰게: 여러 학급 방이 한 서버에서 돌아 DG_OPEN 을 함께 쓰므로, 판정하기 바로 전에 맞춘다
  const use = (k) => { if (k >= 0) { DG_OPEN[k] = runs[k].open; DG_KIND[k] = runs[k].kind; } };
  const warp = (client, p, x, z) => warpTo(room, client, p, x, z);
  const warpIn = (client, p, k) => { const to = dgArrive(dgExitPortal(k, runs[k].kind)); client.send('dg', view(k)); warp(client, p, to.x, to.z); }; // 판 상태 먼저: 화면이 어느 던전인지 알고 들어간다
  const warpOut = (client, p, gate) => { const to = portalArrive(gate); warp(client, p, to.x, to.z); }; // 나가면 그 던전 들어가는 포탈 앞으로
  // 매우 어려움을 깨고 곰굴 탈출 포탈을 타면 들판 대신 깊은 숲 입구로 (docs/숲_사냥터_설계.md 3장)
  const FOREST_GATE = PORTALS.find((g) => g.to === PORTALS.findIndex((h) => h.lock === 'forest'));
  // 스스로 나감 (포탈 · ESC 메뉴): 그 판에서 빠진다. 다시 들어오면 새 판이다 (깬 판이 그대로 다시 나오던 것을 막음)
  // 함께한 사람이 아무도 남지 않으면 판을 바로 비운다
  function leave(client, p, k, gate) {
    room.openDgBoxesOf?.(client, k); // 안 연 내 보상 상자는 나가며 바로 열림
    const r = runs[k];
    warpOut(client, p, gate ?? dgGateOf(r.kind));
    const back = r.started ? 0 : r.paid.get(client.sessionId) ?? 0; // 출발 전에 나가면 입장료를 돌려준다
    if (back > 0) { p.c = Math.min(MONEY_MAX, (p.c ?? 0) + back); client.send('dgMsg', `출발 전에 나와서 입장료 ${back} C를 돌려받았어요`); }
    r.paid.delete(client.sessionId);
    r.members.delete(client.sessionId);
    if (r.diff >= 0 && !r.members.size) reset(k);
    else tell(k);
  }
  const openOf = (r) => dgOpenMask(DUNGEONS[r.kind], r.dead, r.started, r.way);
  function reset(k) {
    runs[k] = fresh();
    use(k);
    room.clearDgDrops?.(k); // 그 칸 땅에 남은 부산물·보상 상자도 치움
    for (const id of [...room.monFight.keys()]) if (mobOf(id)?.slot === k) room.monFight.delete(id); // 다음 판 몬스터 기여도는 처음부터
  }
  // 보스를 쓰러뜨림: 끝까지 그 칸에 남은 파티원 모두에게 이 던전·난이도 클리어 기록 (막타를 친 학생만이 아니다)
  // 애기곰의 숲길 매우 어려움을 처음 깨면 깊은 숲이 열린다 (docs/숲_사냥터_설계.md 3장)
  // 돌려주는 것: 이번에 깊은 숲이 처음 열린 학생 sid
  function cleared(k, diff) {
    const bit = dgClearBit(runs[k].kind, diff);
    const opened = new Set();
    for (const sid of runs[k].members) {
      const p = players.get(sid);
      if (!p || slotOf(p) !== k) continue;
      // 칭호 기록: 4명 파티로 보스 · 혼자 매우 어려움 보스
      if (runs[k].members.size >= 4) stBump(p, 'dgParty');
      if (runs[k].members.size === 1 && diff === DG_DIFFS.length - 1) stBump(p, 'dgSolo');
      room.daily?.(sid, 'dg'); // 일일 퀘스트 '던전 클리어': 이미 깬 난이도를 다시 깨도 센다
      if (p.dc & bit) continue;
      const before = forestOpen(p.dc);
      p.dc |= bit;
      room.saveOf?.(sid);
      if (!before && forestOpen(p.dc)) opened.add(sid);
    }
    return opened;
  }
  // 판 끝: 그 칸에 있는 학생은 모두 들판으로
  function end(k, text) {
    for (const c of room.clients) {
      const p = players.get(c.sessionId);
      if (slotOf(p) !== k) continue;
      room.openDgBoxesOf?.(c, k);
      warpOut(c, p, dgGateOf(runs[k].kind));
      if (text) c.send('dgMsg', text);
    }
    reset(k);
  }
  const lvOk = (client, p, d, kind) => {
    const D = DG_DIFFS[d], lv = dgEntryLv(kind, d);
    if (levelOf(p.xp).lv >= lv) return true;
    client.send('dgNo', `${DUNGEONS[kind].name} ${D.name}은 Lv ${lv}부터 들어갈 수 있어요`);
    return false;
  };
  // 입장료: 낼 수 있으면 금액(0 이면 공짜), 모자라면 알리고 -1. 실제로 빼는 것은 pay
  const feeOf = (client, p, d, kind) => {
    const fee = dgFee(kind, d, buildLevel(room.village, 'shop'));
    if ((p.c ?? 0) >= fee) return fee;
    client.send('dgNo', `${DUNGEONS[kind].name} ${DG_DIFFS[d].name} 입장료는 ${fee} C예요. ${fee - (p.c ?? 0)} C 더 모아 봐요`);
    return -1;
  };
  const pay = (client, p, r, fee) => {
    if (fee <= 0) return;
    p.c = Math.max(0, (p.c ?? 0) - fee);
    r.paid.set(client.sessionId, fee);
    client.send('dgMsg', `입장료 ${fee} C를 냈어요 (출발 전에 나가면 돌려받아요)`);
  };
  // 출발 전인 판에 함께 들어감
  function join(client, p, k) {
    const r = runs[k];
    if (r.started) { client.send('dgNo', '친구들이 벌써 출발했어요. 다음 판에 함께 가요'); return; }
    if (r.members.size >= DG_MAX) { client.send('dgNo', `한 번에 ${DG_MAX}명까지 들어갈 수 있어요`); return; }
    if (!lvOk(client, p, r.diff, r.kind)) return;
    const fee = feeOf(client, p, r.diff, r.kind);
    if (fee < 0) return;
    pay(client, p, r, fee);
    r.members.add(client.sessionId);
    warpIn(client, p, k);
    tell(k);
  }

  // 들어가기: 들판 포탈 앞에서 난이도를 골랐다
  // 이미 함께하는 판이 있으면 그리로 (접속이 끊겼다 돌아옴. 스스로 나가면 판에서 빠지므로 새 판) · 출발 전인 파티원의 판이 있으면 함께 · 아니면 빈 칸에 새 판
  // 받는 것: 난이도 번호, 또는 [난이도, 던전 번호] (던전 번호가 없으면 애기곰의 숲길)
  room.onMessage('dgEnter', (client, m) => {
    const sid = client.sessionId;
    const p = players.get(sid);
    const d = Number(Array.isArray(m) ? m[0] : m);
    const kind = Array.isArray(m) ? Number(m[1]) : 0;
    if (!p || !dgDiffOk(d) || !dgKindOk(kind) || !nearGate(p, PORTAL.reach + 2.5, kind)) return;
    const mine = runOf(sid);
    if (mine >= 0) { warpIn(client, p, mine); return; }
    const mates = room.party.members(sid);
    // 출발 전인 파티원 판(같은 던전)이 있으면 함께 (그 판 난이도에 레벨이 모자라면 내가 고른 난이도로 새 판)
    const friend = runs.findIndex((r) => r.diff >= 0 && r.kind === kind && !r.started && r.members.size < DG_MAX && mates.some((q) => r.members.has(q)) && levelOf(p.xp).lv >= dgEntryLv(kind, r.diff));
    if (friend >= 0) { join(client, p, friend); return; }
    if (!lvOk(client, p, d, kind)) return;
    const k = runs.findIndex((r) => r.diff < 0); // 빈 칸 (아무도 없는 판은 EMPTY_END 뒤에 비워진다). 던전 셋이 칸을 함께 쓴다
    if (k < 0) { client.send('dgNo', `지금은 던전 칸이 모두 탐험 중이에요. 조금 뒤에 다시 와요`); return; }
    const fee = feeOf(client, p, d, kind);
    if (fee < 0) return;
    reset(k);
    const r = runs[k];
    pay(client, p, r, fee);
    r.kind = kind;
    r.diff = d;
    r.members.add(sid);
    r.until = Date.now() + DG_TIME * 1000;
    const { ways, zoneMobs } = DUNGEONS[kind];
    if (ways.length) { // 진짜 샛길 뽑기: 그 샛길 몬스터는 처음부터 쓰러진 것으로 쳐서 안 나온다
      r.way = ways[Math.floor(Math.random() * ways.length)];
      for (const i of zoneMobs[r.way]) r.dead.add(i);
    }
    r.open = openOf(r);
    use(k);
    warpIn(client, p, k);
    // 포탈 둘레의 파티원에게 함께 갈지 묻는다 (이미 다른 판에 있으면 빼고)
    for (const q of mates) {
      const pq = players.get(q);
      if (pq && runOf(q) < 0 && nearGate(pq, DG_ASK_NEAR, kind)) clientOf(q)?.send('dgAsk', [sid, p.name, d, kind]);
    }
  });
  room.onMessage('dgJoin', (client, leader) => {
    const p = players.get(client.sessionId);
    if (!p || typeof leader !== 'string' || runOf(client.sessionId) >= 0) return;
    const mates = room.party.members(client.sessionId);
    if (!mates.includes(leader)) { client.send('dgNo', '그 판은 벌써 끝났어요'); return; }
    let k = runOf(leader);
    if (k < 0) k = runs.findIndex((r) => r.diff >= 0 && !r.started && mates.some((m) => r.members.has(m))); // 처음 들어간 친구가 나갔어도 파티원이 남은 판으로
    if (k < 0) { client.send('dgNo', '그 판은 벌써 끝났어요'); return; }
    if (!nearGate(p, DG_ASK_NEAR + 3, runs[k].kind)) { client.send('dgNo', `${DUNGEONS[runs[k].kind].name} 포탈 가까이에서 함께 갈 수 있어요`); return; }
    join(client, p, k);
  });
  // 출발: 0번 문이 열리고 사람 수가 정해진다 (몬스터 체력·경험치 배수)
  room.onMessage('dgGo', (client) => {
    const k = slotOf(players.get(client.sessionId));
    if (k < 0) return;
    const r = runs[k];
    if (r.diff < 0 || r.started || !r.members.has(client.sessionId)) return;
    r.started = true;
    r.n = Math.max(1, Math.min(DG_MAX, r.members.size));
    r.open = openOf(r);
    use(k);
    tell(k, 'dgOpen', [k, r.open]);
    tell(k);
  });
  room.onMessage('dgPortal', (client, i) => {
    const p = players.get(client.sessionId);
    const k = slotOf(p);
    if (k < 0 || (Number(i) !== 1 && Number(i) !== 2)) return;
    const r = runs[k];
    if (Number(i) === 2 && !r.dead.has(DUNGEONS[r.kind].boss)) return; // 탈출 포탈(2)은 보스를 쓰러뜨린 판에만 열린다
    const ex = Number(i) === 2 ? dgClearPortal(k, r.kind) : dgExitPortal(k, r.kind);
    if (Math.hypot(fromCm(p.x) - ex.x, fromCm(p.z) - ex.z) > DG_PORTAL.reach + 1) return;
    leave(client, p, k, Number(i) === 2 && r.kind === 0 && r.diff === DG_DIFFS.length - 1 && forestOpen(p.dc) ? FOREST_GATE : undefined); // 애기곰의 숲길 매우 어려움 탈출 포탈 → 깊은 숲
  });
  // ESC 메뉴의 '던전 나가기': 던전 안 어디서든 들판 포탈 앞으로 (그 판에서 빠진다)
  room.onMessage('dgLeave', (client) => {
    const p = players.get(client.sessionId);
    const k = slotOf(p);
    if (k >= 0) leave(client, p, k);
  });
  room.onMessage('dg', (client) => {
    const k = slotOf(players.get(client.sessionId));
    if (k >= 0) client.send('dg', view(k));
  });

  // 시간이 다 된 판은 끝내고, 아무도 없는 칸은 잠시 뒤 판을 끝낸다
  room.clock.setInterval(() => {
    const now = Date.now();
    const n = here();
    runs.forEach((r, k) => {
      if (r.diff < 0) return;
      if (r.back.size && now > r.backUntil) r.back.clear(); // 서버가 다시 켜진 뒤 끝내 돌아오지 않은 학생은 잊는다 (한참 뒤에 들어와 던전으로 끌려가지 않게)
      if (now > r.until) { end(k, `날이 어두워졌어요… ${ro(DUNGEONS[r.kind].out)} 돌아왔어요 (시간이 다 됐어요)`); return; }
      if (n[k]) { r.emptyAt = 0; return; }
      if (!r.emptyAt) r.emptyAt = now;
      else if (now - r.emptyAt > EMPTY_END) reset(k);
    });
  }, 1000);

  // ── 서버가 다시 켜져도(배포) 하던 판으로 ──
  // 판과 함께하는 학생의 자리를 파일에 적어 두고(바뀌면 1초 안에 · 서버를 끌 때 한 번 더), 방이 새로 열릴 때 되살린다.
  // 접속 번호(sid)는 서버가 다시 켜지면 바뀌므로 학생은 저장 열쇠로 적는다. 돌아온 학생은 onJoin 이 back() 으로 판에 다시 넣는다
  const code = room.classCode || '_guest';
  const idOf = (sid) => room.who?.get(sid)?.id;
  let saved = '';
  function persist() {
    const list = runs.flatMap((r, k) => {
      if (r.diff < 0) return [];
      const who = Object.fromEntries(r.back);
      for (const sid of r.members) { const p = players.get(sid), id = idOf(sid); if (p && id && slotOf(p) === k) who[id] = [p.x, p.z, p.r]; }
      return [{ k, kind: r.kind, diff: r.diff, dead: [...r.dead], way: r.way, zones: DUNGEONS[r.kind].zones.length, started: r.started, n: r.n, until: r.until, who, drops: room.dgDropsOf?.(k) ?? [] }];
    });
    const text = JSON.stringify(list);
    if (text === saved) return;
    saved = text;
    classes.storeDungeon(code, list);
  }
  const lost = []; // 되살릴 땅의 물건 (방이 다 차려진 뒤 restoreDrops 가 놓는다)
  for (const s of classes.loadDungeon(code) ?? []) {
    if (!runs[s?.k] || !dgKindOk(s.kind) || !dgDiffOk(s.diff) || !(s.until > Date.now())) continue; // 시간이 다 된 판은 버린다
    const D = DUNGEONS[s.kind];
    if ((s.zones ?? 6) !== D.zones.length) continue; // 구역이 바뀌기 전 구조로 하던 판은 버린다 (몬스터 번호가 다르다. 적어 두기 전에는 던전마다 6구역이었다)
    const r = runs[s.k] = fresh();
    r.kind = s.kind;
    r.diff = s.diff;
    r.dead = new Set((Array.isArray(s.dead) ? s.dead : []).filter((i) => D.mobs[i]));
    if (D.ways.length) r.way = s.way;
    r.started = !!s.started;
    r.n = Math.max(1, Math.min(DG_MAX, Number(s.n) || 1));
    r.until = s.until;
    r.open = openOf(r);
    for (const [id, at] of Object.entries(s.who ?? {})) if (Array.isArray(at) && dgSlot(fromCm(at[0]), fromCm(at[1])) === s.k) r.back.set(id, at.slice(0, 3).map(Number));
    for (const d of Array.isArray(s.drops) ? s.drops : []) if (dgSlot(fromCm(d?.x), fromCm(d?.z)) === s.k) lost.push(d);
    r.emptyAt = Date.now() + BACK_WAIT;
    r.backUntil = Date.now() + BACK_WAIT;
    use(s.k);
  }
  room.clock.setInterval(persist, 1000);

  return {
    use,
    // 학생이 서 있는 칸에 맞춘다 (이동 검사 전에)
    useAt(x, z) { use(dgSlot(x, z)); },
    // 던전 몬스터 경험치 배수 (정예 · 함께 들어간 사람 수). 던전 몬스터가 아니면 1
    // 던전 몬스터의 판 난이도 (던전 몬스터가 아니면 -1): 보스 부산물·보상 상자
    diffOf(id) {
      const m = mobOf(id);
      return m ? runs[m.slot].diff : -1;
    },
    // 던전 몬스터가 어느 던전 것인지 (DUNGEONS 차례, 아니면 -1)
    kindOf(id) {
      const m = mobOf(id);
      return m && runs[m.slot].diff >= 0 ? runs[m.slot].kind : -1;
    },
    xpMul(id) {
      const m = mobOf(id);
      if (!m || runs[m.slot].diff < 0) return 1;
      return dgMobMul(m.D, m.i, runs[m.slot].n);
    },
    // 몬스터를 쓰러뜨림 (kill): 던전 몬스터면 판에 적고, 그 구역이 다 비면 다음 문을 연다
    // 아직 열리지 않은 구역 몬스터는 세지 않는다 (닫힌 문 너머라 닿을 수 없다)
    // 받아 줬으면 true (보상은 이때만): 이미 쓰러짐 · 출발 전 · 닫힌 구역 · 그 판 사람이 아님(sid)이면 false
    kill(id, sid) {
      const m = mobOf(id);
      if (!m) return false;
      const r = runs[m.slot];
      if (r.diff < 0 || !r.started || r.dead.has(m.i) || !dgReach(m.D, r.open).has(m.mob.zone)) return false;
      if (sid && (!r.members.has(sid) || slotOf(players.get(sid)) !== m.slot)) return false;
      r.dead.add(m.i);
      if (m.mob.boss) {
        const opened = cleared(m.slot, r.diff);
        const text = `${eul(m.D.bossName)} 쓰러뜨렸어요! ${m.D.zones.at(-1).name}에 열린 포탈로 나갈 수 있어요`;
        // 알림 글은 하나씩만 보이므로(뒤 글이 앞 글을 덮음) 숲이 막 열린 학생에게는 한 글로 합쳐 보낸다
        for (const c of room.clients) if (slotOf(players.get(c.sessionId)) === m.slot) c.send('dgMsg', opened.has(c.sessionId) ? `${text}
깊은 숲으로 가는 길이 열렸어요!` : text);
      }
      const open = openOf(r);
      if (open !== r.open) {
        r.open = open;
        use(m.slot);
        tell(m.slot, 'dgOpen', [m.slot, open]);
      }
      tell(m.slot);
      return true;
    },
    persist,
    restoreDrops() { room.putDgDrops(lost.splice(0)); },
    // 서버가 다시 켜진 뒤 새로 들어온 학생: 하던 판이 있으면 그 판에 다시 넣고 있던 자리 [x, z, 방향] 을 돌려준다 (없으면 null)
    back(id, sid) {
      const k = runs.findIndex((r) => r.diff >= 0 && r.back.has(id));
      if (k < 0) return null;
      const at = runs[k].back.get(id);
      runs[k].back.delete(id);
      runs[k].members.add(sid);
      room.dgDropsBack(id, sid); // 내 부산물·보상 상자도 다시 주울 수 있게
      return at;
    },
    // 같은 학생이 새 접속으로 다시 들어옴 (새로 고침이 늦어 예전 자리로 못 돌아온 경우): 판의 자리를 새 접속으로 옮기고 있던 자리를 돌려준다 (판에 없으면 null)
    swap(old, sid) {
      const r = runs[runOf(old)];
      const p = players.get(old);
      if (!r || !p || slotOf(p) < 0) return null;
      r.members.delete(old);
      r.members.add(sid);
      room.dropsSwap(old, sid);
      return [p.x, p.z, p.r];
    },
    // 방을 아주 떠난 학생 (다시 접속을 기다린 뒤): 판에서 빼고, 아무도 남지 않은 판은 비운다
    gone(sid) {
      runs.forEach((r, k) => {
        if (!r.members.delete(sid) || r.diff < 0) return;
        if (!r.members.size) reset(k);
        else tell(k);
      });
    },
    // 던전에서 쓰러지면 그 칸 0구역(나가는 포탈 앞)에서 일어난다. 던전 밖이면 null
    revive(p) {
      const k = slotOf(p);
      return k < 0 ? null : dgArrive(dgExitPortal(k, runs[k].kind));
    },
  };
}
