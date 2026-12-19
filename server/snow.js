// 눈사람 만들기 (서버, 규칙은 shared/snow.js)
// 땅에 쌓인 눈(state.sg 0~100)은 날씨(state.wx)를 따라 서버가 흘린다. 굴리는 눈덩이는 학생의 sb (지름 cm, 0 = 없음)
// 눈이 쌓이면 광장·건물 근처에 눈덩이(state.snowballs)가 SNOW.lying 개 기다린다. 누가 가져가면 SNOW.refill 초 뒤 다른 곳에 새로 생기고,
// 땅에 놓인 눈덩이는 하루(DAY_LEN) 동안 천천히 녹아 사라지고, 눈이 그치면 바로 없어진다
// 화면 → 서버  snow: (빈 값) G — 곁의 눈덩이 잡기 · 내려놓아 몸통 · 몸통 곁이면 머리 얹기 · 작으면 그 자리에 내려놓기
// 서버 → 화면  snowNo: 못 한 까닭 · snowDone: [선물 id (없으면 ''), 몇 번째 눈사람, 함께 만든 친구 이름]
import { stBump } from '../shared/title.js';
import { schema } from '@colyseus/schema';
import { DAY_LEN } from '../shared/weather.js';
import { fromCm, toCm, byteToAngle, angleToByte, inField, ROOMS_Z } from '../shared/world.js';
import { inDungeon } from '../shared/dungeon.js';
import { SNOW, snowStep, snowGround, lyingSpot, rollBall, snowGift, SNOW_GOODS, SNOW_GOOD_BY_ID } from '../shared/snow.js';
import { clothList } from '../shared/clothes.js';
import { bagRoom } from '../shared/shop.js';

// 마을에 서 있는 눈사람 (몸통만 있으면 h = 0)
export const Snowman = schema({
  x: 'int32', // cm (int16 ±327m 를 넘는 땅이 생겨 넓힘)
  z: 'int32', // cm (int16 ±327m 를 넘는 땅이 생겨 넓힘)
  r: 'uint8', // 바라보는 방향 0~255 (몸통을 내려놓은 친구 쪽)
  b: 'uint8', // 몸통 지름 cm
  h: 'uint8', // 머리 지름 cm (0 = 아직 없음)
  m: 'uint8', // 녹은 정도 0~100 (100 이면 사라짐)
  c: 'uint8', // 목도리·모자 색 번호 (화면이 고른다)
}, 'Snowman');

// 땅에 놓인 눈덩이 (찾아가서 G로 잡아 굴린다)
export const Snowball = schema({
  x: 'int32', // cm (int16 ±327m 를 넘는 땅이 생겨 넓힘)
  z: 'int32', // cm (int16 ±327m 를 넘는 땅이 생겨 넓힘)
  d: 'uint8', // 지름 cm
  m: 'uint8', // 녹은 정도 0~100 (하루 동안, 100 이면 사라짐)
}, 'Snowball');

export function setupSnow(room) {
  const st = room.state;
  st.sg = 0;
  let ground = 0; // 땅의 눈 0~1
  let id = 0;
  let ballId = 0;
  let nextBall = 0; // 다음 눈덩이가 생길 수 있는 때 (ms)
  // 땅에 눈덩이 놓기 (지름 d cm)
  const putBall = (x, z, d) => {
    const b = new Snowball();
    b.x = toCm(x);
    b.z = toCm(z);
    b.d = d;
    b.m = 0;
    st.snowballs.set(String(++ballId), b);
  };
  const owner = new Map(); // 눈사람 번호 → 몸통을 만든 학생 세션
  const last = new Map(); // 세션 → 눈덩이를 굴리기 시작한 뒤 지난 자리 [x, z] (m)
  const clientOf = (sid) => room.clients.find((c) => c.sessionId === sid);
  const ahead = (p, d) => { const a = byteToAngle(p.r), r = d / 200 + 0.3; return [fromCm(p.x) + Math.sin(a) * r, fromCm(p.z) + Math.cos(a) * r]; }; // 발 앞 눈덩이 가운데

  // 땅의 눈 · 눈덩이 키우기 · 눈사람 녹기
  room.clock.setInterval(() => {
    ground = snowStep(ground, st.wx, 0.2);
    st.sg = Math.round(ground * 100);
    for (const [sid, p] of st.players) {
      if (!p.sb) { last.delete(sid); continue; }
      const x = fromCm(p.x), z = fromCm(p.z);
      const [lx, lz] = last.get(sid) ?? [x, z];
      if (z < ROOMS_Z || inField(x, z) || inDungeon(x, z)) { putBall(lx, lz, p.sb); p.sb = 0; last.delete(sid); continue; } // 집 안·들판·던전으로 가면 눈덩이는 마지막 자리에 남는다
      last.set(sid, [x, z]);
      const d = Math.hypot(x - lx, z - lz);
      if (d < 3 && ground >= SNOW.need && snowGround(...ahead(p, p.sb))) p.sb = Math.round(rollBall(p.sb, d));
    }
  }, 200);
  // 눈이 오고 땅에 눈이 반 넘게 쌓였을 때만 광장·건물 근처에 눈덩이를 채운다. 눈이 그치면 땅의 눈덩이는 바로 없어진다
  room.clock.setInterval(() => {
    if (st.wx !== 'snow') { st.snowballs.clear(); return; }
    if (ground < SNOW.need || st.snowballs.size >= SNOW.lying || Date.now() < nextBall) return;
    const other = st.snowballs.values().next().value; // 이미 하나가 있으면 그 곁에 (짝으로)
    const at = lyingSpot(Math.random, other ? [fromCm(other.x), fromCm(other.z)] : null);
    if (at) putBall(at[0], at[1], SNOW.start);
  }, 1000);
  room.clock.setInterval(() => { // 땅의 눈덩이: 하루 동안 1% 씩 녹는다
    for (const [k, b] of st.snowballs) if (b.m >= 99) st.snowballs.delete(k); else b.m += 1;
  }, DAY_LEN[st.freeLook ? 'test' : 'real'] * 10);
  room.clock.setInterval(() => { // 눈사람: 눈이 그치면 1% 씩, 하루 동안 다 녹는다 (눈덩이와 같은 빠르기)
    if (st.wx === 'snow') return;
    for (const [k, s] of st.snowmen) {
      if (s.m >= 99) { st.snowmen.delete(k); owner.delete(k); } else s.m += 1;
    }
  }, DAY_LEN[st.freeLook ? 'test' : 'real'] * 10);

  // 선물: n 번째 눈사람 → 옷은 옷장에, 가구는 가방에 (가방이 꽉 차면 아직 없는 옷으로, 그것도 없으면 못 받음)
  function gift(client, p, friend) {
    const n = Math.min(65535, (p.dex.get('snowman') ?? 0) + 1);
    p.dex.set('snowman', n);
    if (friend) stBump(p, 'snowFriend'); // 칭호 기록: 친구와 함께 만든 눈사람
    const own = clothList(p.cl);
    let g = snowGift(n, own);
    if (SNOW_GOOD_BY_ID[g].kind === 'furn' && bagRoom(p.bag, g, p.bl) <= 0) g = SNOW_GOODS.find((c) => c.kind === 'cloth' && !own.includes(c.id))?.id ?? ''; // 가방이 꽉 참
    if (SNOW_GOOD_BY_ID[g]?.kind === 'cloth') p.cl = [...own, g].join(',');
    else if (g) p.bag.set(g, (p.bag.get(g) ?? 0) + 1);
    client?.send('snowDone', [g, n, friend ?? '']);
  }

  room.onMessage('snow', (client) => {
    const p = st.players.get(client.sessionId);
    const now = Date.now();
    if (!p || now - (client.userData?.snowAt ?? 0) < 400) return;
    client.userData = { ...client.userData, snowAt: now };
    const no = (why) => client.send('snowNo', why);
    const x = fromCm(p.x), z = fromCm(p.z);
    if (!p.sb) { // 곁의 눈덩이 잡기
      let near = null, best = Infinity;
      for (const [k, b] of st.snowballs) {
        const d = Math.hypot(fromCm(b.x) - x, fromCm(b.z) - z) - b.d / 200;
        if (d < SNOW.grab + 0.3 && d < best) { best = d; near = k; }
      }
      if (!near) return no(st.snowballs.size ? '광장이나 건물 근처에 굴릴 눈덩이가 있어요. 찾아 봐요' : st.wx === 'snow' && ground >= SNOW.need ? '곧 광장·건물 근처에 눈덩이가 생겨요. 조금만 기다려요' : '눈이 와서 쌓이면 광장·건물 근처에 눈덩이가 생겨요');
      p.sb = Math.max(1, Math.round(st.snowballs.get(near).d * (1 - st.snowballs.get(near).m / 200))); // 녹은 만큼 작아져 있다
      st.snowballs.delete(near);
      nextBall = Date.now() + SNOW.refill * 1000;
      last.set(client.sessionId, [x, z]);
      return;
    }
    // 가까운 몸통 (머리가 없는 것)
    let body = null, bodyId = null, best = Infinity;
    const [ax, az] = ahead(p, p.sb); // 굴리던 눈덩이 자리
    for (const [k, s] of st.snowmen) {
      if (s.h) continue;
      const d = Math.hypot(fromCm(s.x) - ax, fromCm(s.z) - az) - (s.b + p.sb) / 200; // 눈덩이와 몸통 사이 틈
      if (d < SNOW.reach && d < best) { best = d; body = s; bodyId = k; }
    }
    if (body && p.sb >= SNOW.head && p.sb < body.b) { // 머리 얹기 → 완성!
      body.h = p.sb;
      p.sb = 0;
      const sid = owner.get(bodyId);
      owner.delete(bodyId);
      const other = sid && sid !== client.sessionId ? st.players.get(sid) : null;
      gift(client, p, other?.name);
      if (other) gift(clientOf(sid), other, p.name);
      return;
    }
    if (body && p.sb < SNOW.head) return no(`머리가 되려면 조금 더 굴려요 (${p.sb} / ${SNOW.head}cm)`);
    if (p.sb < SNOW.body) { // 몸통이 되기엔 작은 눈덩이: 그 자리에 내려놓는다 (나중에 다시 잡아 굴리거나 머리로)
      const [lx, lz] = ahead(p, p.sb);
      putBall(...(snowGround(lx, lz) ? [lx, lz] : [x, z]), p.sb);
      p.sb = 0;
      return no(`눈덩이를 내려놓았어요. 몸통은 ${SNOW.body}cm, 머리는 ${SNOW.head}cm 넘게 굴려요`);
    }
    if (body) return no('머리는 몸통보다 작아야 해요. 이 눈덩이는 떨어진 곳에 내려놓아요');
    const [bx, bz] = ahead(p, p.sb);
    if (!snowGround(bx, bz)) return no('여기에는 내려놓을 수 없어요');
    for (const s of st.snowmen.values()) if (Math.hypot(fromCm(s.x) - bx, fromCm(s.z) - bz) < (s.b + p.sb) / 200 + 0.2) return no('다른 눈사람과 너무 가까워요');
    if (st.snowmen.size >= SNOW.max_n) { const old = st.snowmen.keys().next().value; st.snowmen.delete(old); owner.delete(old); }
    const s = new Snowman();
    s.x = toCm(bx);
    s.z = toCm(bz);
    s.r = angleToByte(byteToAngle(p.r) + Math.PI); // 내려놓은 친구를 바라본다
    s.b = p.sb;
    s.h = 0;
    s.m = 0;
    s.c = Math.floor(Math.random() * 6);
    const k = String(++id);
    st.snowmen.set(k, s);
    owner.set(k, client.sessionId);
    p.sb = 0;
  });
  // 고양이 NPC 가 세우는 눈사람 (server/cats.js): 발 앞 (x, z) m 에 몸통·머리를 한꺼번에, r 은 고양이 쪽을 바라보는 방향. 선물은 없다
  // 학생 눈사람 자리를 차지하지 않게 고양이 눈사람은 CAT_MAX 개까지 (넘으면 고양이 것 중 오래된 것부터 사라진다)
  const CAT_MAX = 6;
  const catMen = [];
  room.catSnowman = (x, z, r) => {
    if (st.wx !== 'snow' || ground < SNOW.need || !snowGround(x, z)) return false;
    const b = 65 + Math.floor(Math.random() * 25), h = 35 + Math.floor(Math.random() * 15);
    for (const s of st.snowmen.values()) if (Math.hypot(fromCm(s.x) - x, fromCm(s.z) - z) < (s.b + b) / 200 + 0.2) return false;
    for (const k of catMen.filter((k) => !st.snowmen.has(k))) catMen.splice(catMen.indexOf(k), 1); // 녹아 사라진 것
    if (catMen.length >= CAT_MAX) st.snowmen.delete(catMen.shift());
    if (st.snowmen.size >= SNOW.max_n) { const old = st.snowmen.keys().next().value; st.snowmen.delete(old); owner.delete(old); }
    const s = new Snowman();
    s.x = toCm(x);
    s.z = toCm(z);
    s.r = angleToByte(r);
    s.b = b;
    s.h = h;
    s.m = 0;
    s.c = Math.floor(Math.random() * 6);
    const k = String(++id);
    st.snowmen.set(k, s);
    catMen.push(k);
    return true;
  };
  // 테스트 서버: 바로 눈이 쌓이게 (/snow)
  room.fillSnow = () => { ground = 1; st.sg = 100; };
}
