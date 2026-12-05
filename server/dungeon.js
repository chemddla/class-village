// 들판 던전 · 애기곰의 숲길 (서버): 들어가고 나가기, 판 상태(쓰러뜨린 몬스터 · 열린 문), 구역을 다 잡으면 다음 문 열기, 아무도 없으면 판 끝 (규칙·맵은 shared/dungeon.js)
// 판은 메모리에만 둔다 (방마다 칸마다 하나). 들어갈 때 난이도를 고른다: 같은 난이도로 탐험 중인 칸이 있으면 함께, 없으면 빈 칸을 맡는다
// (파티 입장·시간 한도는 2단계)
// 화면 → 서버  'dgEnter' 난이도 번호 (들판 포탈 앞에서) · 'dgPortal' 1 나가기(던전 0구역 포탈 앞) · 'dg' 내 칸 판 상태 달라고 하기
// 서버 → 화면  'dg' [칸, 열린 문 수, [쓰러뜨린 몬스터 차례…], 난이도] (바뀔 때마다 그 칸에 있는 학생에게) · 'dgOpen' [칸, 열린 문 수] 문이 막 열림
//              'dgNo' 못 들어간 까닭 (들어가려던 학생에게)
import { fromCm, toCm, portalArrive, FIELD_DG_GATE, PORTAL, levelOf } from '../shared/world.js';
import { DG_SLOTS, DG_OPEN, DG_GATES, DG_DIFFS, dgDiffOk, dgSlot, dgMobOf, dgOpenCount, dgExitPortal, dgArrive, DG_PORTAL } from '../shared/dungeon.js';

const EMPTY_END = 5000; // 칸이 이만큼(ms) 비어 있으면 판을 끝낸다 (잠깐 나갔다 바로 들어오는 것은 이어서)

export function setupDungeon(room) {
  const players = room.state.players;
  const runs = DG_SLOTS.map(() => ({ dead: new Set(), open: 1, emptyAt: 0, diff: -1 })); // diff: 난이도 (-1 = 비어 있는 칸)
  const slotOf = (p) => (p ? dgSlot(fromCm(p.x), fromCm(p.z)) : -1);
  const view = (k) => [k, runs[k].open, [...runs[k].dead], runs[k].diff];
  const here = () => { const n = DG_SLOTS.map(() => 0); for (const p of players.values()) { const k = slotOf(p); if (k >= 0) n[k]++; } return n; };
  // 그 칸에 있는 학생 모두에게
  const tell = (k, type = 'dg', msg = view(k)) => {
    for (const c of room.clients) if (slotOf(players.get(c.sessionId)) === k) c.send(type, msg);
  };
  // 막힌 곳 판정(isBlocked)이 이 방의 판 상태를 쓰게: 여러 학급 방이 한 서버에서 돌아 DG_OPEN 을 함께 쓰므로, 판정하기 바로 전에 맞춘다
  const use = (k) => { if (k >= 0) DG_OPEN[k] = runs[k].open; };
  function warp(client, p, x, z) {
    room.stopFishing(client.sessionId);
    p.x = toCm(x);
    p.z = toCm(z);
    room.last.set(client.sessionId, { x, z, t: Date.now() });
    client.send('fix', [p.x, p.z]);
  }
  function reset(k) {
    runs[k].dead.clear();
    runs[k].open = 1;
    runs[k].diff = -1;
    runs[k].emptyAt = 0;
    for (const id of [...room.monFight.keys()]) if (dgMobOf(id)?.slot === k) room.monFight.delete(id); // 다음 판 몬스터 기여도는 처음부터
  }

  // 들어가기: 들판 포탈 앞에서 난이도를 골랐다
  room.onMessage('dgEnter', (client, d) => {
    const p = players.get(client.sessionId);
    d = Number(d);
    if (!p || !dgDiffOk(d)) return;
    if (Math.hypot(fromCm(p.x) - FIELD_DG_GATE.x, fromCm(p.z) - FIELD_DG_GATE.z) > PORTAL.reach + 2.5) return;
    const D = DG_DIFFS[d];
    if (levelOf(p.xp).lv < D.lv) { client.send('dgNo', `${D.icon} ${D.name}은 Lv ${D.lv}부터 들어갈 수 있어요`); return; }
    const n = here();
    let k = runs.findIndex((r, i) => r.diff === d && n[i] > 0); // 같은 난이도로 탐험 중인 칸: 함께
    if (k < 0) k = runs.findIndex((r, i) => n[i] === 0); // 빈 칸 (끝나기를 기다리던 판은 지운다)
    if (k < 0) { client.send('dgNo', '🌲 지금은 숲길이 모두 탐험 중이에요. 조금 뒤에 다시 와요'); return; }
    if (runs[k].diff !== d || n[k] === 0) reset(k);
    runs[k].diff = d;
    const to = dgArrive(dgExitPortal(k));
    warp(client, p, to.x, to.z);
    client.send('dg', view(k));
  });
  room.onMessage('dgPortal', (client, i) => {
    const p = players.get(client.sessionId);
    if (!p) return;
    const x = fromCm(p.x);
    const z = fromCm(p.z);
    if (Number(i) === 1) {
      const k = slotOf(p);
      if (k < 0) return;
      const ex = dgExitPortal(k);
      if (Math.hypot(x - ex.x, z - ex.z) > DG_PORTAL.reach + 1) return;
      const to = portalArrive(FIELD_DG_GATE);
      warp(client, p, to.x, to.z);
    }
  });
  room.onMessage('dg', (client) => {
    const k = slotOf(players.get(client.sessionId));
    if (k >= 0) client.send('dg', view(k));
  });

  // 아무도 없는 칸은 잠시 뒤 판을 끝낸다
  room.clock.setInterval(() => {
    const now = Date.now();
    const n = here();
    runs.forEach((r, k) => {
      if (n[k]) { r.emptyAt = 0; return; }
      if (r.diff < 0) return;
      if (!r.emptyAt) r.emptyAt = now;
      else if (now - r.emptyAt > EMPTY_END) reset(k);
    });
  }, 1000);

  return {
    use,
    // 학생이 서 있는 칸에 맞춘다 (이동 검사 전에)
    useAt(x, z) { use(dgSlot(x, z)); },
    // 몬스터를 쓰러뜨림 (kill): 던전 몬스터면 판에 적고, 그 구역이 다 비면 다음 문을 연다
    // 아직 열리지 않은 구역 몬스터는 세지 않는다 (닫힌 문 너머라 닿을 수 없다)
    kill(id) {
      const m = dgMobOf(id);
      if (!m) return;
      const r = runs[m.slot];
      if (r.diff < 0 || r.dead.has(m.i) || m.mob.zone > r.open) return;
      r.dead.add(m.i);
      const open = dgOpenCount(r.dead);
      if (open !== r.open) {
        r.open = open;
        use(m.slot);
        tell(m.slot, 'dgOpen', [m.slot, open]);
      }
      tell(m.slot);
    },
    // 던전에서 쓰러지면 그 칸 0구역(나가는 포탈 앞)에서 일어난다. 던전 밖이면 null
    revive(p) {
      const k = slotOf(p);
      return k < 0 ? null : dgArrive(dgExitPortal(k));
    },
    gates: DG_GATES,
  };
}
