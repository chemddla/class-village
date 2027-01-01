// 고양이 NPC 함께 보기 (client/src/cat-npcs.js · shared/cats.js)
// 몬스터처럼 학생 한 명의 화면(맡은 화면)이 고양이를 움직이고(catSync), 서버는 그 자리·동작을 모두에게 그대로 전한다.
// 고양이가 찍고 캐고 흔들고 잡는 것은 학생과 같은 길(room.chopBy 등)로 실제로 일어난다. 떨어진 것은 그 고양이만 줍는다 (Drop.o = 'cat:번호')
// 주운 것·꺾은 꽃은 고양이 바구니(서버가 셈)에 모이고, 가끔 쳐다보던 학생에게 몇 개를 실제로 준다 (give)
// 맡은 화면이 STALE 동안 소식이 없으면(탭을 내렸거나 나갔으면) 다음 학생에게 넘긴다
import { stBump } from '../shared/title.js';
import { FIELD_MOBS, FISH, WORLD, flowerSpotItem, PICK_FLOWER_REACH, toCm, fromCm, waterNear, isBlocked, levelOf, mainTalk, mainMeet, MAIN_QUEST } from '../shared/world.js';
import { bagRoom } from '../shared/shop.js';
import { CATS, CAT_HUNT, catLevel, catDmg } from '../shared/cats.js';
import { buildLevel } from '../shared/ages.js';
import { job2Cat } from './job2.js';

const STALE = 3000; // ms
const REACH = 3.5; // 줍기·사냥 판정: 고양이가 대상에서 이만큼(m) 안이어야
const SHOOT = 16; // 활·지팡이: 몬스터 자리 가운데에서 이만큼(m) 안
const HIT_GAP = 600; // 사냥 한 대 사이 최소 간격 (ms)
const FISH_GAP = 8000; // 물고기 하나 사이 최소 간격 (ms)
const NET_GAP = 1500; // 잠자리채 사이 최소 간격 (ms)
const SAY_MAX = 40;
const SNOWMAN_GAP = 60000; // 한 고양이가 눈사람을 세우는 사이 최소 간격 (ms)
const GREET_REACH = 3.5; // 인사: 학생이 고양이에서 이만큼(m) 안 (화면이 쓰는 거리 2.2m + 자리 어긋남)
const NEAR = 5; // 맡은 화면에 안 보이는 학생이 고양이에서 이만큼(m) 안이면 자리를 알려 준다 (쳐다보기 3.4m 보다 넉넉히)
const NEAR_EVERY = 400; // 그 자리를 알리는 간격 (ms)
const TALK_HOLD = 5000; // 말을 건 학생이 이만큼(ms) 소식이 없으면 이야기가 끝난 것으로 본다 (화면은 4초마다 알린다)
const WAKE_GAP = 3000; // 한 학생이 고양이를 깨우는 사이 최소 간격 (ms)
const BAG_CAP = 40; // 고양이 바구니에 이만큼까지만 모은다
const FLOWER_GAP = 3000; // 꽃 한 송이 사이 최소 간격 (ms)
const STASH_GAP = 120000; // 한 고양이가 창고에 넣는 사이 최소 간격 (ms)
const GIVE = { gap: 60000, reach: 4, most: 3 }; // 한 고양이가 주는 사이 최소 간격 (ms) · 학생이 이만큼(m) 안 · 한 번에 1~most 개
const RIVER_FISH = FISH.filter((f) => f.where === 'river' && f.rarity === 'common');
// 마을(방)이 비어 사라져도 고양이가 있던 자리·바구니를 기억해 둔다: 혼자 들어와 있다가 새로고침하면
// 방이 닫혔다 새로 열리는데, 그때 고양이가 광장 둘레 처음 자리로 돌아가지 않고 하던 자리에서 이어 가게 (학급 코드마다 · 서버를 다시 켜면 잊는다)
const kept = new Map();

export function setupCats(room) {
  let host = null;
  let heard = 0;
  const talks = new Map(); // 지금 이야기하는 학생 sessionId → { i 고양이, at 마지막으로 알려 온 때 }
  const away = new Set(); // 탭이 가려진 학생: 장면이 멈춰 고양이를 못 움직이니 맡기지 않는다
  const key = room.classCode || '';
  if (!kept.has(key)) kept.set(key, { last: null, bags: CATS.map(() => new Map()) });
  const keep = kept.get(key);
  let last = keep.last; // 마지막 catSync (새로 들어온 학생에게 바로 · 방이 다시 열렸으면 지난번 것)
  const pos = CATS.map((_, i) => (last?.[i] ? { x: fromCm(last[i][0]), z: fromCm(last[i][1]) } : null)); // 고양이마다 마지막으로 받은 자리 { x, z } (m)
  const ud = CATS.map(() => ({})); // 행동 간격 기록 (학생의 client.userData 처럼)
  // room.chopBy 등에 넘기는 '학생 대신': userData·send·sessionId 만 쓴다
  const actors = CATS.map((_, i) => ({ sessionId: `cat:${i}`, get userData() { return ud[i]; }, set userData(v) { ud[i] = v; }, send() {} }));
  const owner = (i) => `cat:${i}`;
  const bags = keep.bags; // 고양이 바구니: 물건 id → 개수
  const putIn = (i, f, n = 1) => {
    let total = 0;
    for (const v of bags[i].values()) total += v;
    n = Math.min(n, BAG_CAP - total);
    if (n > 0) bags[i].set(f, (bags[i].get(f) ?? 0) + n);
  };

  const setHost = (sid) => {
    if (host === sid) return;
    if (host) room.clients.getById(host)?.send('catHost', 0);
    host = sid;
    heard = Date.now();
    if (!sid) return;
    const c = room.clients.getById(sid);
    if (last) c?.send('catSync', last); // 이어 맡는 화면이 고양이가 있던 자리에서 시작하게
    c?.send('catHost', 1);
    // 새로 맡은 화면은 누가 이야기하는 중인지 모른다: 바로 알려 준다 (안 그러면 다음 'hold' 가 올 때까지 최대 4초 동안 고양이가 걸어가 대화가 끊겼다)
    for (const [who, t] of talks) {
      const p = room.state.players.get(who);
      if (!p || heard - t.at > TALK_HOLD) talks.delete(who);
      else c?.send('catGreet', [t.i, who, 'hold', p.x, p.z]);
    }
  };
  // 다음 학생에게 (지금 맡은 학생 다음 차례, 관찰 도구는 빼고)
  const nextHost = () => {
    const all = room.clients.filter((c) => room.state.players.has(c.sessionId) && !room.watchers?.has(c.sessionId));
    const seen = all.filter((c) => !away.has(c.sessionId));
    const list = seen.length ? seen : all; // 모두 가려졌으면 아무나 (돌아오면 바로 움직인다)
    const k = list.findIndex((c) => c.sessionId === host);
    setHost(list.length ? list[(k + 1) % list.length].sessionId : null);
  };
  room.clock.setInterval(() => {
    if (!host || Date.now() - heard > STALE) nextHost();
  }, 1000);

  // 고양이는 맡은 화면에 보이는 사람만 쳐다본다: 맡은 학생이 들판에 있으면 마을 친구에게 인사도 선물도 안 했다
  // → 고양이 곁에 있는데 그 화면에 안 보이는 학생만 자리를 알려 준다: catNear [[학생, x cm, z cm], …] (없어지면 빈 목록 한 번)
  let nearSent = null; // 지난번에 목록을 보낸 맡은 학생 (빈 목록이었으면 null)
  room.clock.setInterval(() => {
    if (!host) return;
    const shown = room.shown?.get(host), list = [];
    for (const [sid, p] of room.state.players) {
      if (sid === host || shown?.has(sid)) continue;
      const x = fromCm(p.x), z = fromCm(p.z);
      if (pos.some((c) => c && Math.hypot(c.x - x, c.z - z) < NEAR)) list.push([sid, p.x, p.z]);
    }
    if (list.length || nearSent === host) room.clients.getById(host)?.send('catNear', list);
    nearSent = list.length ? host : null;
  }, NEAR_EVERY);

  room.onMessage('catSync', (client, list) => {
    if (client.sessionId !== host || !Array.isArray(list) || list.length !== CATS.length) return;
    if (!list.every((e) => Array.isArray(e) && e.length === 7 && e.every(Number.isFinite))) return;
    heard = Date.now();
    list.forEach((e, i) => { pos[i] = { x: fromCm(e[0]), z: fromCm(e[1]) }; });
    last = list;
    keep.last = list;
    for (const c of room.clients) if (c !== client) c.send('catSync', list);
  });
  // 눈싸움 눈덩이: [던진 고양이, 맞는 고양이] → 다른 화면도 같은 눈덩이를 날린다
  room.onMessage('catThrow', (client, m) => {
    if (client.sessionId !== host || !Array.isArray(m) || !CATS[m[0]] || !CATS[m[1]] || m[0] === m[1] || room.state.wx !== 'snow') return;
    room.broadcast('catThrow', [m[0], m[1]], { except: client });
  });
  room.onMessage('catSay', (client, m) => {
    if (client.sessionId !== host || !Array.isArray(m) || !CATS[m[0]] || typeof m[1] !== 'string') return;
    room.broadcast('catSay', [m[0], m[1].slice(0, SAY_MAX), Math.min(5, Number(m[2]) || 3)], { except: client });
  });
  // 학생이 고양이 가까이에서 H 로 말을 걸었다: [번호, 'hold'(이야기하는 동안 4초마다) | 'bye'] → 맡은 화면에 [고양이, 학생, 종류, x cm, z cm] (고양이가 멈춰 서서 기다린다)
  // 자리도 보낸다: 맡은 화면은 제 둘레 친구만 받아(updateViews), 멀리 있는 학생이 말을 걸면 누군지 몰라 고양이가 그냥 걸어가 버렸다 (2026-12-27)
  room.onMessage('catGreet', (client, m) => {
    const [i, how] = Array.isArray(m) ? m : [m];
    const p = room.state.players.get(client.sessionId);
    const at = Number.isInteger(i) ? pos[i] : null;
    const now = Date.now();
    if (how === 'wake') { // 자는 고양이 깨우기: 그 학생의 메인 퀘스트나 고양이 이야기(tales.js)로 말할 차례인 고양이만 · 멀어도 된다
      if (!p || !at || !host || now - (client.userData?.catWakeAt ?? 0) < WAKE_GAP) return;
      const t = mainTalk(p.mq, p.mt, levelOf(p.xp).lv, p.job, p.j2);
      const who = t.say === 'do' ? mainMeet(p.mq, p.mt)?.cat : t.say ? MAIN_QUEST[t.ch].cat : ''; // 하는 중이면 말을 걸 단계의 고양이
      if (who !== CATS[i].coat && job2Cat(p) !== CATS[i].coat && !room.taleWaits?.(client.sessionId, i)) return; // Lv 40 스킬 퀘스트에서 말을 걸 고양이도
      client.userData = { ...client.userData, catWakeAt: now };
      room.clients.getById(host)?.send('catGreet', [i, client.sessionId, 'wake', p.x, p.z]);
      return;
    }
    if (how === 'bye') talks.delete(client.sessionId);
    if (!p || !at || !host || Math.hypot(fromCm(p.x) - at.x, fromCm(p.z) - at.z) > GREET_REACH) return;
    if (how !== 'bye' && now - (client.userData?.catGreetAt ?? 0) < 300) return;
    client.userData = { ...client.userData, catGreetAt: now };
    if (how !== 'bye') talks.set(client.sessionId, { i, at: now });
    room.clients.getById(host)?.send('catGreet', [i, client.sessionId, how === 'bye' ? 'bye' : 'hold', p.x, p.z]);
  });
  // 맡은 화면: 그 고양이가 삐쳤거나 달아나는 중이라 이야기를 못 한다 → 말을 건 학생에게
  room.onMessage('catNo', (client, m) => {
    if (client.sessionId === host && Array.isArray(m) && CATS[m[0]]) { talks.delete(String(m[1])); room.clients.getById(String(m[1]))?.send('catNo', m[0]); }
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
    else if (kind === 'snowman' && Array.isArray(arg)) { // 발 앞 [x cm, z cm] 에 눈사람 (눈이 쌓인 날만, 한 마리는 SNOWMAN_GAP 에 하나)
      const [x, z] = arg.map(fromCm);
      if (!Number.isFinite(x) || !Number.isFinite(z) || Math.hypot(x - at.x, z - at.z) > 2 || now - (ud[i].snowAt ?? 0) < SNOWMAN_GAP) return;
      if (room.catSnowman?.(x, z, Math.atan2(at.x - x, at.z - z))) ud[i].snowAt = now;
    }
    else if (kind === 'grab') { // 제가 떨어뜨린 것 줍기
      const d = room.state.drops.get(String(arg));
      if (!d || d.o !== owner(i) || Math.hypot(fromCm(d.x) - at.x, fromCm(d.z) - at.z) > REACH) return;
      room.state.drops.delete(String(arg));
      room.dropAt.delete(String(arg));
      putIn(i, d.f, d.n || 1);
    } else if (kind === 'flower') { // 꽃 한 송이 꺾어 바구니에 (학생이 꺾을 때처럼 다시 필 때까지 못 꺾는다)
      const f = WORLD.flowers[Number(arg)];
      if (!f || Math.hypot(f.x - at.x, f.z - at.z) > PICK_FLOWER_REACH + 1.5 || now - (ud[i].flowerAt ?? 0) < FLOWER_GAP) return;
      if (!room.pluckFlower(Number(arg))) return;
      ud[i].flowerAt = now;
      putIn(i, flowerSpotItem(f));
    } else if (kind === 'give') { // 쳐다보던 학생에게 바구니에서 1~3개 (모두의 화면에 알림: catGive [고양이, 학생, [[물건, 개수], …]])
      const p = room.state.players.get(String(arg));
      if (!p || Math.hypot(fromCm(p.x) - at.x, fromCm(p.z) - at.z) > GIVE.reach || now - (ud[i].giveAt ?? 0) < GIVE.gap) return;
      const got = new Map();
      for (let n = 1 + Math.floor(Math.random() * GIVE.most); n > 0; n--) {
        const kinds = [...bags[i]].filter(([f, c]) => c > 0 && bagRoom(p.bag, f, p.bl) > (got.get(f) ?? 0));
        if (!kinds.length) break;
        const [f, c] = kinds[Math.floor(Math.random() * kinds.length)];
        if (c > 1) bags[i].set(f, c - 1); else bags[i].delete(f);
        got.set(f, (got.get(f) ?? 0) + 1);
      }
      if (!got.size) return;
      ud[i].giveAt = now;
      stBump(p, 'catGift'); // 칭호 기록
      for (const [f, n] of got) p.bag.set(f, (p.bag.get(f) ?? 0) + n);
      room.broadcast('catGive', [i, String(arg), [...got]]);
    } else if (kind === 'stash') { // 광장 마을 창고에 바구니에서 몇 가지 · 가끔 돈도 (모두의 화면에 알림: catStash [고양이, [[물건, 개수] …], 돈])
      if (now - (ud[i].stashAt ?? 0) < STASH_GAP) return;
      const got = room.catStash?.(owner(i), bags[i], at.x, at.z);
      if (!got) return;
      ud[i].stashAt = now;
      room.broadcast('catStash', [i, got.put, got.coin]);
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
    } else if (kind === 'hit') { // 들판에서 고양이 레벨까지의 몬스터 한 대: 모두의 화면에서 체력이 같게 깎인다 (경험치·부산물은 없음)
      const k = Number(String(arg).slice(1));
      const mob = String(arg)[0] === 'f' && Number.isInteger(k) ? FIELD_MOBS[k] : null;
      const lv = catLevel(room.village ? buildLevel(room.village, 'townhall') : 0); // 고양이 능력치는 마을회관 레벨에 비례
      if (!mob || mob.lv > lv || Math.hypot(mob.x - at.x, mob.z - at.z) > SHOOT) return;
      if (now - (ud[i].hitAt ?? 0) < HIT_GAP) return;
      ud[i].hitAt = now;
      room.broadcast('monHit', ['', `f${k}`, p.x, p.z, catDmg(lv) * 10, 1]);
    }
  });

  return {
    get host() { return host; }, // 고양이를 맡은 학생 (server/index.js updateViews 가 고양이 둘레 곤충도 그 학생에게 보낸다)
    pos, // 고양이마다 마지막 자리 { x, z } (m) 또는 null
    join(client) {
      if (!host) setHost(client.sessionId);
      else if (last) client.send('catSync', last);
    },
    // 끊겼다가 같은 자리로 돌아왔다: 그 화면은 맡은 것을 잊었으므로 다시 맡긴다 (다음 차례, 1초 안)
    // 안 그러면 혼자 있던 학생은 잠깐만 끊겨도 고양이가 모두 멈춘 채였다: 서버는 아직 그 학생이 맡은 줄 알았다
    back(sid) { away.delete(sid); if (sid === host) host = null; },
    gone(sid) { away.delete(sid); talks.delete(sid); if (sid === host) nextHost(); },
    // 탭이 가려짐(true) · 다시 보임(false): 맡은 화면이 가려지면 3초 기다리지 않고 바로 넘긴다
    away(sid, hidden) {
      if (hidden) away.add(sid); else away.delete(sid);
      if (hidden && sid === host) nextHost();
      else if (!hidden && host && away.has(host)) nextHost();
    },
  };
}

