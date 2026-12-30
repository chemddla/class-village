// 던전 (서버, 던전 셋이 칸을 함께 씀 · 판마다 kind): 들어가고 나가기, 파티 함께 가기, 출발, 판 상태(쓰러뜨린 몬스터 · 열린 문), 구역을 다 잡으면 다음 문 열기,
// 아무도 없으면 판 끝 (규칙·맵은 shared/dungeon.js)
// 판은 메모리에 두고(방마다 칸마다 하나), 서버가 다시 켜져도(배포) 이어 하도록 파일에도 적어 둔다 (맨 아래 '서버가 다시 켜져도'). 판마다 함께하는 사람(members)이 정해진다: 혼자이거나, 파티장과 파티원 모두 (모두 수락하면 한꺼번에 들어간다)
// 화면 → 서버  'dgEnter' 난이도 번호 또는 [난이도, 던전 번호] (그 던전 들어가는 포탈 앞에서, 파티면 파티장만) · 'dgJoin' [파티장 sid, 입장이면 true · 거절이면 false] (dgAsk 의 답)
//              'dgGo' 출발 (0구역에서) · 'dgPortal' 1 나가기(던전 0구역 포탈 앞) · 'dgLeave' 나가기 (던전 안 어디서든, ESC 메뉴)
//              'dg' 내 칸 판 상태 달라고 하기
//              'dgCan' 던전 번호: 다시 들어갈 판이 있나 (난이도 창이 뜰 때) · 'dgBack' 던전 번호: 그 판으로 들어가기 (들어가는 포탈 앞에서)
// 서버 → 화면  'dg' [칸, 열린 길목(비트, dgOpenMask), [쓰러뜨린 몬스터 차례…], 난이도, 사람 수, 출발했으면 1, 던전 번호] (바뀔 때마다 그 칸에 있는 학생에게)
//              'dgOpen' [칸, 열린 길목] 문이 막 열림 · 'dgNo' 못 들어간 까닭 · 'dgAsk' [파티장 sid, 이름, 난이도, 던전 번호] 함께 들어갈까요? · 'dgAskEnd' 그 물음이 끝남 (거절 · 시간 지남 · 파티가 바뀜)
//              'dgCan' [던전 번호, 난이도, 입장료, 안에 있는 친구 이름들] 다시 들어갈 판이 있을 때만
//              'dgMsg' 알림 글 (입장료 · 보스를 쓰러뜨림 등)
import { stBump } from '../shared/title.js';
import { fromCm, portalArrive, dgGateOf, PORTAL, PORTALS, levelOf } from '../shared/world.js';
import {
  DG_SLOTS, DG_OPEN, DG_KIND, DG_DIFFS, DG_MAX, DG_ASK_NEAR, DG_ASK_TIME, dgDiffOk, dgKindOk, dgSlot, dgMobOf, dgMobMul, dgXpRate, dgOpenMask, dgReach, dgExitPortal, dgClearPortal, dgArrive, DG_PORTAL, dgClearBit, forestOpen,
  dgEntryLv, dgFee, DUNGEONS,
} from '../shared/dungeon.js';
import { buildLevel } from '../shared/ages.js';
import { MONEY_MAX } from '../shared/shop.js';
import * as classes from './classes.js';
import { warpTo } from './warp.js';
import { eul } from '../shared/josa.js';

const BACK_WAIT = 60000; // 서버가 다시 켜진 뒤, 하던 학생이 돌아오기를 이만큼(ms) 기다린다 (그 뒤로도 칸이 비어 있으면 판을 끝낸다)
const EMPTY_END = 5000; // 칸이 이만큼(ms) 비어 있으면 판을 끝낸다 (스스로 나가면 판에서 빠지므로, 이것은 접속이 끊긴 채 칸에 남은 경우)

export function setupDungeon(room) {
  const players = room.state.players;
  const fresh = () => ({ kind: 0, diff: -1, dead: new Set(), way: -1, open: 0, started: false, members: new Set(), back: new Map(), n: 1, emptyAt: 0, paid: new Map() }); // paid: 함께 들어온 적 있는 학생과 낸 입장료 (keyOf → C, 출발 전에 나가면 돌려주고 지운다. 남아 있으면 다시 들어올 때 공짜) · back: 서버가 다시 켜지기 전에 하던 학생 (저장 열쇠 → [x, z, 방향])
  const runs = DG_SLOTS.map(fresh); // diff: 난이도 (-1 = 비어 있는 칸)
  const asks = new Map(); // 파티원의 답을 기다리는 입장: 파티장 sid → { d, kind, sids: [파티장, 파티원…], yes: 수락한 sid, until }
  const slotOf = (p) => (p ? dgSlot(fromCm(p.x), fromCm(p.z)) : -1);
  const clientOf = (sid) => room.clients.find((c) => c.sessionId === sid);
  const view = (k) => { const r = runs[k]; return [k, r.open, [...r.dead], r.diff, r.started ? r.n : r.members.size, r.started ? 1 : 0, r.kind]; };
  const here = () => { const n = DG_SLOTS.map(() => 0); for (const p of players.values()) { const k = slotOf(p); if (k >= 0) n[k]++; } return n; };
  const runOf = (sid) => runs.findIndex((r) => r.diff >= 0 && r.members.has(sid)); // 내가 함께하는 판의 칸
  const idOf = (sid) => room.who?.get(sid)?.id;
  const keyOf = (sid) => idOf(sid) ?? sid; // 접속이 끊겨 sid 가 바뀌어도 같은 학생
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
  // 스스로 나감 (포탈 · ESC 메뉴): 그 판에서 빠진다. 친구가 남아 있으면 포탈에서 다시 들어올 수 있다 ('dgBack', 깬 판은 빼고)
  // 함께한 사람이 아무도 남지 않으면 판을 바로 비운다
  function leave(client, p, k, gate) {
    room.openDgBoxesOf?.(client, k); // 안 연 내 보상 상자는 나가며 바로 열림
    const r = runs[k];
    warpOut(client, p, gate ?? dgGateOf(r.kind));
    const back = r.started ? 0 : r.paid.get(keyOf(client.sessionId)) ?? 0; // 출발 전에 나가면 입장료를 돌려준다
    if (back > 0) { p.c = Math.min(MONEY_MAX, (p.c ?? 0) + back); client.send('dgMsg', `출발 전에 나와서 입장료 ${back}원을 돌려받았어요`); }
    if (!r.started) r.paid.delete(keyOf(client.sessionId));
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
    const opened = new Set(), first = []; // first: 이 난이도를 처음 깬 학생 이름 (마을 게시판 소식)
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
      first.push(p.name);
      room.saveOf?.(sid);
      if (!before && forestOpen(p.dc)) opened.add(sid);
    }
    if (first.length) room.news?.('dungeon', { w: first.join(', '), s: `${DUNGEONS[runs[k].kind].name} ${DG_DIFFS[diff].name}` });
    return opened;
  }
  // 레벨이나 돈이 모자라 못 들어가는 까닭 (되면 '')
  function short(p, kind, d, fee, who = '') {
    const lv = dgEntryLv(kind, d), at = `${who}${DUNGEONS[kind].name} ${DG_DIFFS[d].name}`;
    if (levelOf(p.xp).lv < lv) return `${at}은 Lv ${lv}부터 들어갈 수 있어요`;
    if ((p.c ?? 0) < fee) return `${at} 입장료는 ${fee}원이에요. ${fee - (p.c ?? 0)}원 더 모아 봐요`;
    return '';
  }
  // 이 학생들(sids, 첫째가 고른 학생)이 함께 들어갈 수 없는 까닭 (들어갈 수 있으면 '')
  function whyNot(sids, d, kind) {
    const D = DUNGEONS[kind], fee = dgFee(kind, d, buildLevel(room.village, 'shop'));
    for (const sid of sids) {
      const p = players.get(sid), name = p?.name ?? '친구', who = sid === sids[0] ? '' : `${name}님: `;
      if (!p || !clientOf(sid) || !nearGate(p, DG_ASK_NEAR, kind)) return `${name}님이 ${D.name} 포탈 가까이에 없어요. 모두 모이면 다시 들어가요`;
      if (runOf(sid) >= 0) return `${name}님은 하던 던전이 아직 안 끝났어요`;
      const no = short(p, kind, d, fee, who);
      if (no) return no;
    }
    return runs.some((r) => r.diff < 0) ? '' : '지금은 던전 칸이 모두 탐험 중이에요. 조금 뒤에 다시 와요'; // 던전들이 칸을 함께 쓴다. 아무도 없는 판은 EMPTY_END 뒤에 비워진다
  }
  const pay = (client, p, r, fee) => {
    r.paid.set(keyOf(client.sessionId), fee);
    if (fee <= 0) return;
    p.c = Math.max(0, (p.c ?? 0) - fee);
    client.send('dgMsg', `입장료 ${fee}원을 냈어요${r.started ? '' : ' (출발 전에 나가면 돌려받아요)'}`);
  };
  // 다시 들어갈 판의 칸 (없으면 -1): 내가 함께하는 판 → 파티 친구가 있는 판 → 함께 들어갔다가 나온 판. 깬 판은 빼고
  function againOf(sid, kind) {
    const mine = runOf(sid);
    if (mine >= 0) return runs[mine].kind === kind ? mine : -1;
    const find = (ok) => runs.findIndex((r) => r.diff >= 0 && r.kind === kind && !r.dead.has(DUNGEONS[kind].boss) && ok(r));
    const mate = find((r) => room.party.members(sid).some((q) => r.members.has(q)));
    return mate >= 0 ? mate : find((r) => r.paid.has(keyOf(sid)));
  }
  const againFee = (sid, r) => (r.members.has(sid) || r.paid.has(keyOf(sid)) ? 0 : dgFee(r.kind, r.diff, buildLevel(room.village, 'shop')));
  // 빈 칸에 새 판을 펼치고 모두 한꺼번에 들어간다 (whyNot 이 '' 일 때만)
  function openRun(sids, d, kind) {
    const k = runs.findIndex((r) => r.diff < 0);
    reset(k);
    const r = runs[k];
    r.kind = kind;
    r.diff = d;
    const { ways, zoneMobs } = DUNGEONS[kind];
    if (ways.length) { // 진짜 샛길 뽑기: 그 샛길 몬스터는 처음부터 쓰러진 것으로 쳐서 안 나온다
      r.way = ways[Math.floor(Math.random() * ways.length)];
      for (const i of zoneMobs[r.way]) r.dead.add(i);
    }
    r.open = openOf(r);
    use(k);
    const fee = dgFee(kind, d, buildLevel(room.village, 'shop'));
    for (const sid of sids) { r.members.add(sid); pay(clientOf(sid), players.get(sid), r, fee); }
    for (const sid of sids) warpIn(clientOf(sid), players.get(sid), k);
  }
  // 기다리던 입장을 그만둔다: 파티원 창을 닫고 까닭을 알린다 (except: 거절한 학생). 파티장은 포탈에서 다시 골라야 한다
  function endAsk(lead, text, except) {
    const a = asks.get(lead);
    asks.delete(lead);
    for (const sid of a.sids) {
      const c = clientOf(sid);
      if (sid !== lead) c?.send('dgAskEnd');
      if (sid !== except) c?.send('dgNo', text);
    }
  }
  // 묻는 사이 파티원이나 파티장이 바뀌었나
  const partyChanged = (lead, sids) => { const now = room.party.members(lead); return !room.party.leads(lead, lead) || now.length !== sids.length - 1 || now.some((q) => !sids.includes(q)); };

  // 들어가기: 들판 포탈 앞에서 난이도를 골랐다
  // 이미 함께하는 판이 있으면 그리로 (접속이 끊겼다 돌아옴. 스스로 나가면 판에서 빠지므로 새 판) · 혼자면 바로 새 판 · 파티면 파티장만, 파티원 모두 수락해야 한꺼번에
  // 받는 것: 난이도 번호, 또는 [난이도, 던전 번호] (던전 번호가 없으면 애기곰의 숲길)
  room.onMessage('dgEnter', (client, m) => {
    const sid = client.sessionId;
    const p = players.get(sid);
    const d = Number(Array.isArray(m) ? m[0] : m);
    const kind = Array.isArray(m) ? Number(m[1]) : 0;
    if (!p || !dgDiffOk(d) || !dgKindOk(kind) || !nearGate(p, PORTAL.reach + 2.5, kind)) return;
    const mine = runOf(sid);
    if (mine >= 0) { warpIn(client, p, mine); return; }
    const sids = [sid, ...room.party.members(sid)];
    if (sids.length > 1 && !room.party.leads(sid, sid)) { client.send('dgNo', '파티 중에는 파티장만 던전에 들어갈 수 있어요'); return; }
    if (asks.has(sid)) { client.send('dgNo', '파티원이 고르는 중이에요. 조금만 기다려요'); return; }
    const no = whyNot(sids, d, kind);
    if (no) { client.send('dgNo', no); return; }
    if (sids.length === 1) { openRun(sids, d, kind); return; }
    asks.set(sid, { d, kind, sids, yes: new Set([sid]), until: Date.now() + DG_ASK_TIME * 1000 });
    for (const q of sids.slice(1)) clientOf(q).send('dgAsk', [sid, p.name, d, kind]);
    client.send('dgMsg', '파티원에게 물어봤어요. 모두 수락하면 함께 들어가요');
  });
  // 파티원이 하던 판에 (다시) 들어가기: 못 들어갔거나 접속이 끊겨 나와진 학생. 파티장이 아니어도 된다
  room.onMessage('dgCan', (client, kind) => {
    const sid = client.sessionId, k = dgKindOk(kind) && players.has(sid) ? againOf(sid, kind) : -1;
    if (k < 0) return;
    const r = runs[k];
    client.send('dgCan', [kind, r.diff, againFee(sid, r), [...r.members].filter((q) => q !== sid).map((q) => players.get(q)?.name ?? '친구')]);
  });
  room.onMessage('dgBack', (client, kind) => {
    const sid = client.sessionId, p = players.get(sid);
    if (!p || !dgKindOk(kind) || !nearGate(p, PORTAL.reach + 2.5, kind)) return;
    const k = againOf(sid, kind), r = runs[k];
    if (!r) { client.send('dgNo', '친구들의 던전이 벌써 끝났어요'); return; }
    if (!r.members.has(sid)) {
      const fee = againFee(sid, r);
      const no = r.members.size >= DG_MAX ? `던전 자리가 꽉 찼어요 (${DG_MAX}명)` : short(p, kind, r.diff, fee);
      if (no) { client.send('dgNo', no); return; }
      r.members.add(sid);
      if (!r.paid.has(keyOf(sid))) pay(client, p, r, fee);
      r.n = Math.max(r.n, r.members.size); // 출발 때보다 사람이 늘면 몬스터 체력·경험치도 그만큼 (화면들이 몬스터를 새로 만든다). 있던 사람이 돌아온 것이면 그대로
    }
    warpIn(client, p, k);
    tell(k);
  });
  // 파티원의 답 (새로 고치지 않은 화면은 수락할 때 파티장 sid 만 보낸다)
  room.onMessage('dgJoin', (client, m) => {
    const sid = client.sessionId;
    const [lead, yes = true] = [m].flat();
    const a = asks.get(lead);
    if (!a || sid === lead || !a.sids.includes(sid)) return;
    if (!yes) { endAsk(lead, `${players.get(sid)?.name ?? '친구'}님이 거절해서 던전에 들어가지 않았어요`, sid); return; }
    a.yes.add(sid);
    if (a.yes.size < a.sids.length) return;
    const no = partyChanged(lead, a.sids) ? '파티가 바뀌어서 던전에 들어가지 않았어요' : whyNot(a.sids, a.d, a.kind); // 묻는 사이 멀어지거나 돈을 썼을 수 있다
    if (no) { endAsk(lead, no); return; }
    asks.delete(lead);
    openRun(a.sids, a.d, a.kind);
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

  // 아무도 없는 칸은 잠시 뒤 판을 끝낸다
  room.clock.setInterval(() => {
    const now = Date.now();
    for (const [lead, a] of asks) {
      if (partyChanged(lead, a.sids)) endAsk(lead, '파티가 바뀌어서 던전에 들어가지 않았어요');
      else if (now > a.until) endAsk(lead, '모두 수락하지 않아서 던전에 들어가지 않았어요');
    }
    const n = here();
    runs.forEach((r, k) => {
      if (r.diff < 0) return;
      if (r.back.size && now > r.backUntil) r.back.clear(); // 서버가 다시 켜진 뒤 끝내 돌아오지 않은 학생은 잊는다 (한참 뒤에 들어와 던전으로 끌려가지 않게)
      if (n[k]) { r.emptyAt = 0; return; }
      if (!r.emptyAt) r.emptyAt = now;
      else if (now - r.emptyAt > EMPTY_END) reset(k);
    });
  }, 1000);

  // ── 서버가 다시 켜져도(배포) 하던 판으로 ──
  // 판과 함께하는 학생의 자리를 파일에 적어 두고(바뀌면 1초 안에 · 서버를 끌 때 한 번 더), 방이 새로 열릴 때 되살린다.
  // 접속 번호(sid)는 서버가 다시 켜지면 바뀌므로 학생은 저장 열쇠로 적는다. 돌아온 학생은 onJoin 이 back() 으로 판에 다시 넣는다
  const code = room.classCode || '_guest';
  let saved = '';
  function persist() {
    const list = runs.flatMap((r, k) => {
      if (r.diff < 0) return [];
      const who = Object.fromEntries(r.back);
      for (const sid of r.members) { const p = players.get(sid), id = idOf(sid); if (p && id && slotOf(p) === k) who[id] = [p.x, p.z, p.r]; }
      return [{ k, kind: r.kind, diff: r.diff, dead: [...r.dead], way: r.way, zones: DUNGEONS[r.kind].zones.length, started: r.started, n: r.n, who, paid: [...r.paid], drops: room.dgDropsOf?.(k) ?? [] }];
    });
    const text = JSON.stringify(list);
    if (text === saved) return;
    saved = text;
    classes.storeDungeon(code, list);
  }
  const lost = []; // 되살릴 땅의 물건 (방이 다 차려진 뒤 restoreDrops 가 놓는다)
  for (const s of classes.loadDungeon(code) ?? []) {
    if (!runs[s?.k] || !dgKindOk(s.kind) || !dgDiffOk(s.diff)) continue;
    const D = DUNGEONS[s.kind];
    if ((s.zones ?? 6) !== D.zones.length) continue; // 구역이 바뀌기 전 구조로 하던 판은 버린다 (몬스터 번호가 다르다. 적어 두기 전에는 던전마다 6구역이었다)
    const r = runs[s.k] = fresh();
    r.kind = s.kind;
    r.diff = s.diff;
    r.dead = new Set((Array.isArray(s.dead) ? s.dead : []).filter((i) => D.mobs[i]));
    if (D.ways.length) r.way = s.way;
    r.started = !!s.started;
    r.n = Math.max(1, Math.min(DG_MAX, Number(s.n) || 1));
    r.paid = new Map(Array.isArray(s.paid) ? s.paid : []);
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
    // 싸우는 중인 던전 보스이고 그 판 사람이 보냈는지 (졸개 부르기 bossSpill)
    bossOf(id, sid) {
      const m = mobOf(id);
      return !!m && m.mob.boss && runs[m.slot].started && !runs[m.slot].dead.has(m.i) && runs[m.slot].members.has(sid);
    },
    xpMul(id) {
      const m = mobOf(id);
      if (!m || runs[m.slot].diff < 0) return 1;
      return dgMobMul(m.D, m.i, runs[m.slot].n) * dgXpRate(runs[m.slot].kind, runs[m.slot].diff);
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
