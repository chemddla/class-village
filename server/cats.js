// 고양이 NPC 함께 보기 (client/src/cat-npcs.js · shared/cats.js)
// 몬스터처럼 학생 한 명의 화면(맡은 화면)이 고양이를 움직이고(catSync), 서버는 그 자리·동작을 모두에게 그대로 전한다.
// 고양이가 찍고 캐고 흔들고 잡는 것은 학생과 같은 길(room.chopBy 등)로 실제로 일어난다. 떨어진 것은 그 고양이만 줍는다 (Drop.o = 'cat:번호')
// 맡은 화면이 STALE 동안 소식이 없으면(탭을 내렸거나 나갔으면) 다음 학생에게 넘긴다
import { FIELD_MOBS, FISH, toCm, fromCm, waterNear, isBlocked } from '../shared/world.js';
import { CATS, CAT_HUNT } from '../shared/cats.js';

const STALE = 3000; // ms
const REACH = 3.5; // 줍기·사냥 판정: 고양이가 대상에서 이만큼(m) 안이어야
const SHOOT = 16; // 활·지팡이: 몬스터 자리 가운데에서 이만큼(m) 안
const HIT_GAP = 600; // 사냥 한 대 사이 최소 간격 (ms)
const FISH_GAP = 8000; // 물고기 하나 사이 최소 간격 (ms)
const NET_GAP = 1500; // 잠자리채 사이 최소 간격 (ms)
const SAY_MAX = 40;
const RIVER_FISH = FISH.filter((f) => f.where === 'river' && f.rarity === 'common');

export function setupCats(room) {
  let host = null;
  let heard = 0;
  let last = null; // 마지막 catSync (새로 들어온 학생에게 바로)
  const pos = CATS.map(() => null); // 고양이마다 마지막으로 받은 자리 { x, z } (m)
  const ud = CATS.map(() => ({})); // 행동 간격 기록 (학생의 client.userData 처럼)
  // room.chopBy 등에 넘기는 '학생 대신': userData·send·sessionId 만 쓴다
  const actors = CATS.map((_, i) => ({ sessionId: `cat:${i}`, get userData() { return ud[i]; }, set userData(v) { ud[i] = v; }, send() {} }));
  const owner = (i) => `cat:${i}`;

  const setHost = (sid) => {
    if (host === sid) return;
    if (host) room.clients.getById(host)?.send('catHost', 0);
    host = sid;
    heard = Date.now();
    if (!sid) return;
    const c = room.clients.getById(sid);
    if (last) c?.send('catSync', last); // 이어 맡는 화면이 고양이가 있던 자리에서 시작하게
    c?.send('catHost', 1);
  };
  // 다음 학생에게 (지금 맡은 학생 다음 차례, 관찰 도구는 빼고)
  const nextHost = () => {
    const list = room.clients.filter((c) => room.state.players.has(c.sessionId) && !room.watchers?.has(c.sessionId));
    const k = list.findIndex((c) => c.sessionId === host);
    setHost(list.length ? list[(k + 1) % list.length].sessionId : null);
  };
  room.clock.setInterval(() => {
    if (!host || Date.now() - heard > STALE) nextHost();
  }, 1000);

  room.onMessage('catSync', (client, list) => {
    if (client.sessionId !== host || !Array.isArray(list) || list.length !== CATS.length) return;
    if (!list.every((e) => Array.isArray(e) && e.length === 7 && e.every(Number.isFinite))) return;
    heard = Date.now();
    list.forEach((e, i) => { pos[i] = { x: fromCm(e[0]), z: fromCm(e[1]) }; });
    last = list;
    for (const c of room.clients) if (c !== client) c.send('catSync', list);
  });
  room.onMessage('catSay', (client, m) => {
    if (client.sessionId !== host || !Array.isArray(m) || !CATS[m[0]] || typeof m[1] !== 'string') return;
    room.broadcast('catSay', [m[0], m[1].slice(0, SAY_MAX), Math.min(5, Number(m[2]) || 3)], { except: client });
  });

  // 고양이가 한 일: [고양이 번호, 종류, 대상]
  room.onMessage('catAct', (client, m) => {
    if (client.sessionId !== host || !Array.isArray(m)) return;
    const [i, kind, arg] = m;
    const at = pos[i];
    if (!at) return;
    const p = { x: toCm(at.x), z: toCm(at.z), up: '' }; // 학생 자리처럼 (cm)
    const a = actors[i];
    const now = Date.now();
    if (kind === 'chop' && Number.isInteger(arg) && arg >= 0) room.chopBy(a, p, arg, owner(i));
    else if (kind === 'mine') room.mineBy(a, p, arg, owner(i));
    else if (kind === 'shake') room.shakeBy(a, p, arg, owner(i));
    else if (kind === 'grab') { // 제가 떨어뜨린 것 줍기
      const d = room.state.drops.get(String(arg));
      if (!d || d.o !== owner(i) || Math.hypot(fromCm(d.x) - at.x, fromCm(d.z) - at.z) > REACH) return;
      room.state.drops.delete(String(arg));
      room.dropAt.delete(String(arg));
    } else if (kind === 'fish') { // 강에서 낚은 물고기를 옆 땅에
      if (waterNear(at.x, at.z) !== 'river' || now - (ud[i].fishAt ?? 0) < FISH_GAP) return;
      ud[i].fishAt = now;
      for (let k = 0; k < 10; k++) {
        const ang = Math.random() * Math.PI * 2;
        const x = at.x + Math.sin(ang) * 0.8;
        const z = at.z + Math.cos(ang) * 0.8;
        if (isBlocked(x, z, 0.15)) continue;
        const id = room.putDrop(x, z, RIVER_FISH[Math.floor(Math.random() * RIVER_FISH.length)].id);
        room.state.drops.get(id).o = owner(i);
        return;
      }
    } else if (kind === 'net') {
      if (now - (ud[i].netAt ?? 0) < NET_GAP) return;
      ud[i].netAt = now;
      room.catNet(owner(i), at.x, at.z, CAT_HUNT.netOdds);
    } else if (kind === 'hit') { // 들판 낮은 레벨 몬스터 한 대: 모두의 화면에서 체력이 같게 깎인다 (경험치·부산물은 없음)
      const k = Number(String(arg).slice(1));
      const mob = String(arg)[0] === 'f' && Number.isInteger(k) ? FIELD_MOBS[k] : null;
      if (!mob || mob.lv > CAT_HUNT.maxLv || Math.hypot(mob.x - at.x, mob.z - at.z) > SHOOT) return;
      if (now - (ud[i].hitAt ?? 0) < HIT_GAP) return;
      ud[i].hitAt = now;
      room.broadcast('monHit', ['', `f${k}`, p.x, p.z, CAT_HUNT.dmg * 10, 1]);
    }
  });

  return {
    join(client) {
      if (!host) setHost(client.sessionId);
      else if (last) client.send('catSync', last);
    },
    gone(sid) { if (sid === host) nextHost(); },
  };
}

