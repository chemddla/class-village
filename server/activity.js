// 활동 로그: 학생들이 주로 무엇을 하는지 10초마다 하나씩 정해 시간을 더하고, 이름 없이 합계만 서버 기록에 남긴다 (docs/활동_로그_설계.md)
//   [활동] 10분마다 · [활동 합계] 모두 나가 방이 닫힐 때(서버를 끌 때도)
// 저장소가 공개라 서버 상태 보기(server-status.yml)의 실행 기록도 공개다 → 이름·학급 코드·대화를 줄에 넣지 않는다
import { inField, fromCm } from '../shared/world.js';
import { mapKey, visitOf, VISITS } from '../shared/house.js';
import { BURGER_TIME } from '../shared/burger.js';

export const TICK = 10; // 초
const LINE_EVERY = 600; // 초
const ACT_HOLD = 60; // 초: 바깥에서 마지막 행동을 이만큼 그 활동으로 친다
const IDLE = 60; // 초: 바깥에서 이만큼 아무것도 안 하면 자리 비움
const IDLE_IN = 300; // 초: 건물 안은 그림 그리기·책 읽기처럼 가만히 하는 일이 있어 넉넉히

// 화면이 보내는 메시지 → 활동. 고양이가 대신 한 일(chopBy·mineBy)은 메시지가 아니라 안 센다
const HUNT = '사냥';
const ACTS = {
  monHit: HUNT, capture: HUNT,
  cast: '낚시', reel: '낚시',
  swing: '곤충 채집', // 잠자리채 휘두르기
  chop: '나무·돌·땅 캐기', mine: '나무·돌·땅 캐기', dig: '나무·돌·땅 캐기',
  plant: '심기·꽃', water: '심기·꽃', pickFlower: '심기·꽃',
  homePlace: '집 짓기·꾸미기', homeYard: '집 짓기·꾸미기', homeYardMove: '집 짓기·꾸미기', homeFurn: '집 짓기·꾸미기', homeFurnMove: '집 짓기·꾸미기', decorMake: '집 짓기·꾸미기',
  snow: '눈사람', tradePut: '거래', pop: '풍선 맞히기',
  burgerStart: '햄버거 가게', burgerEnd: '햄버거 가게',
  grab: '줍기·나무 흔들기', shake: '줍기·나무 흔들기',
};
const WEAK = new Set(['grab', 'shake']); // 사냥하다 전리품을 주워도 사냥이다: 다른 활동이 끝난 뒤에만
const LAND = { v: '마을', f: '들판', w: '숲', m: '늪', e: '사막' };
const PLACE = { g: '던전', a: '레이드', k: '장애물 달리기', d: '활쏘기 대결' };

// live: { act, until, at: 마지막으로 움직이거나 행동한 때, hidden } · map: mapKey
export function activityOf(live, map, now) {
  const k = map[0], lot = k === 'r' ? parseInt(map.slice(1), 10) : 0; // r5 · r5u (5번 집 2층)
  const acting = live.until > now;
  if (live.hidden || (!acting && now - live.at >= (lot ? IDLE_IN : IDLE) * 1000)) return '자리 비움';
  if (PLACE[k]) return PLACE[k];
  if (lot) return VISITS[visitOf(lot)]?.name ?? '집 안';
  return acting ? live.act : `돌아다니기·${LAND[k] ?? '마을'}`;
}

const mapOf = (p) => { const x = fromCm(p.x), z = fromCm(p.z); return mapKey(x, z, inField(x, z)); };
const add = (m, k, n) => m.set(k, (m.get(k) ?? 0) + n);
// 학생마다의 { 활동 → 초 } 를 활동마다 [활동, 초, 명] 으로, 오래 한 것부터
function sum(people) {
  const all = new Map();
  for (const m of people.values()) for (const [act, sec] of m) {
    const e = all.get(act) ?? [act, 0, 0];
    e[1] += sec; e[2] += 1;
    all.set(act, e);
  }
  return [...all.values()].sort((a, b) => b[1] - a[1]);
}

export function setupActivity(room, log = console.log) {
  const live = new Map(); // 접속 번호 → 지금 상태
  let part = new Map(), total = new Map(), sec = 0, partSec = 0; // 학생 열쇠 → { 활동 → 초 } (이번 10분 · 방이 열린 뒤 모두). 메모리에만 둔다
  const liveOf = (sid) => live.get(sid) ?? live.set(sid, { act: '', until: 0, at: Date.now(), hidden: false }).get(sid);
  const saw = (sid, type, msg) => {
    const l = liveOf(sid), now = Date.now();
    l.at = now;
    if (type === 'away') { l.hidden = !!msg; return; }
    if (WEAK.has(type) && l.until > now && l.act !== ACTS[type]) return;
    const p = room.state.players.get(sid), k = p ? mapOf(p)[0] : 'v';
    l.act = ACTS[type] === HUNT ? PLACE[k] ?? `${HUNT}·${LAND[k] ?? '마을'}` : ACTS[type]; // 사냥은 때린 곳으로: 들판에서 돌아온 뒤 1분이 마을 사냥(마을에도 몬스터가 있다)에 섞이지 않게
    l.until = type === 'burgerEnd' ? 0 : now + (type === 'burgerStart' ? BURGER_TIME + 10 : ACT_HOLD) * 1000; // 햄버거 가게는 끝날 때까지 메시지가 없다
  };
  // 메시지를 받는 곳을 한 번 감싸 이름만 엿본다. 그래서 다른 setup* 보다 먼저 불러야 한다
  const on = room.onMessage;
  room.onMessage = (type, fn, ...rest) => on.call(room, type, type === 'away' || Object.hasOwn(ACTS, type) ? (client, msg) => { saw(client.sessionId, type, msg); return fn(client, msg); } : fn, ...rest);

  function tick() {
    const now = Date.now();
    for (const sid of live.keys()) if (!room.state.players.has(sid)) live.delete(sid);
    let any = false;
    for (const [sid, p] of room.state.players) {
      const id = room.who.get(sid)?.id;
      if (!id || room.watchers.has(sid)) continue;
      any = true;
      const l = liveOf(sid);
      if (l.x !== p.x || l.z !== p.z) { l.x = p.x; l.z = p.z; l.at = now; }
      const act = activityOf(l, mapOf(p), now);
      for (const people of [part, total]) add(people.get(id) ?? people.set(id, new Map()).get(id), act, TICK);
    }
    if (any) { sec += TICK; partSec += TICK; }
    if (partSec >= LINE_EVERY) {
      log(`[활동] ${kind()} ${partSec / 60}분 · ${part.size}명 | ${sum(part).map(([a, s, n]) => `${a} ${s}초 ${n}명`).join(' · ')}`);
      part = new Map(); partSec = 0;
    }
  }
  const kind = () => (room.classCode ? '학급' : '체험');
  room.clock.setInterval(tick, TICK * 1000);
  return {
    // 방이 닫힐 때 결산. 주로 한 것: 학생마다 자리 비움을 뺀 가장 오래 한 활동 하나
    close() {
      if (!total.size) return;
      const rows = sum(total), all = rows.reduce((n, r) => n + r[1], 0);
      const top = new Map();
      for (const m of total.values()) {
        const best = [...m].filter(([a]) => a !== '자리 비움').sort((a, b) => b[1] - a[1])[0];
        if (best) add(top, best[0], 1);
      }
      log(`[활동 합계] ${kind()} ${Math.max(1, Math.round(sec / 60))}분 · ${total.size}명 | ${rows.map(([a, s, n]) => `${a} ${Math.round((s * 100) / all)}% ${n}명`).join(' · ')} | 주로 한 것: ${[...top].sort((a, b) => b[1] - a[1]).map(([a, n]) => `${a} ${n}명`).join(' · ') || '없음'}`);
      part = new Map(); total = new Map(); sec = 0; partSec = 0;
    },
  };
}
