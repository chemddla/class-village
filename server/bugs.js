// 곤충 채집 (서버): 마을에 늘 BUG_COUNT 마리쯤의 곤충을 두고 움직이며, 다가오는 학생에 놀라 도망가거나
// 잠자리채에 잡힌다. 위치는 상태(state.bugs)로 모두에게 같게 보이고, 잡혔는지·도망갔는지는 서버가 정한다.
import {
  ANIM, BUGS_ALL, BUG_SHY, RARITY, NET_CATCH, NET_ROOM, BUG_COUNT, FOREST_BUG_COUNT, SWAMP_BUG_COUNT, DESERT_BUG_COUNT, MOUNT_BUG_COUNT, gatherXp, huntXp, levelOf,
  WORLD, HALF, PLAZA, riverCenterZ, onGrass, toCm, fromCm, FIELD, FIELD_POND, inField, isBlocked, FOREST_GATHER, SWAMP_GATHER, DESERT_GATHER, MOUNT_GATHER,
} from '../shared/world.js';
import { MOUNT, SPRING, inMount, mountEdge, mountPathDist, lakeIn } from '../shared/mountain.js';
import { FOREST, inForest, forestEdge, FOREST_SPRINGS } from '../shared/forest.js';
import { SWAMP, inSwamp, swampEdge, SWAMP_MAP } from '../shared/swamp.js';
import { DESERT, OASES, inDesert, desertEdge, desertPathDist } from '../shared/desert.js';
import { DESERT_READY } from '../shared/dungeon.js';
import { ownList, bagRoom } from '../shared/shop.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const FIELD_SHARE = 0.53; // 새로 나타나는 곤충 중 들판에 나오는 몫 (들판을 반지름 80으로 넓히며 늘림)
const HOT_SPRING_MAX = 4; // 설산 온천 위에 한꺼번에 나는 모시나비 수
const DESERT_NEAR = 24; // 사막 곤충은 길에서 이만큼 안에만 (m)
const RUNNING = 4.0; // 이보다 빠르면 달리는 중 (m/초)
const WALKING = 0.8; // 이보다 빠르면 걷는 중
const SCARE = 1.7; // 헛손질하면 이만큼 안의 겁 많은 곤충이 (확률로) 놀라 도망감 (m)
const SPOOK_RUN = 0.35; // 달려와서 놀란 곤충이 0.1초마다 날아갈 확률 (걸어서 다가올 때는 희귀도별 walkP)
const SWINGING = new Set([ANIM.NET_SWING, ANIM.NET_HIGH, ANIM.NET_LOW]); // 휘두르며 내딛는 한 발에는 놀라지 않는다

// room: 마을 방 · Bug: 상태 스키마 · speedOf(sessionId): 그 학생이 지금 움직이는 빠르기 (m/초)
export function setupBugs(room, Bug, speedOf) {
  const sims = new Map(); // 번호 → { sp, x, y, z, h(바라보는 각), ... }
  let nextId = 0;
  const taken = new Set(); // 이미 곤충이 앉은 꽃·나무 ('f3', 't12')

  // 희귀도를 먼저 뽑고(흔할수록 잘 나옴) 그중 하나. 전설은 한 번에 한 마리까지
  // region: '' 마을·들판 · 'forest' 깊은 숲 · 'swamp' 안개 늪 · 'desert' 모래바람 사막 곤충끼리만 뽑는다
  const regionOf = (sp) => (sp.mount ? 'mount' : sp.desert ? 'desert' : sp.swamp ? 'swamp' : sp.forest ? 'forest' : '');
  function pickSpecies(region = '') {
    const legendOut = [...sims.values()].some((s) => s.sp.rarity === 'legend' && regionOf(s.sp) === region);
    const all = BUGS_ALL.filter((b) => regionOf(b) === region);
    const pool = all.filter((b) => !(legendOut && b.rarity === 'legend'));
    const share = (b) => RARITY[b.rarity].weight / all.filter((x) => x.rarity === b.rarity).length;
    let roll = Math.random() * pool.reduce((t, b) => t + share(b), 0);
    for (const b of pool) {
      roll -= share(b);
      if (roll < 0) return b;
    }
    return pool[0];
  }
  // 깊은 숲 땅 (걸을 수 있는 곳: 덤불·나무·바위·샘 밖)
  const forestOk = (x, z) => inForest(x, z) && forestEdge(x, z) > 2 && !isBlocked(x, z, 0.3);
  const swampOk = (x, z) => inSwamp(x, z) && swampEdge(x, z) > 2 && !isBlocked(x, z, 0.3); // 안개 늪 땅 (나무·웅덩이·물길 밖)
  const desertOk = (x, z) => inDesert(x, z) && desertEdge(x, z) > 2 && desertPathDist(x, z) < DESERT_NEAR && !isBlocked(x, z, 0.3); // 사막은 넓어서 길 둘레에만
  // 마을·들판 밖 사냥터(깊은 숲·안개 늪·사막): 네모 · 설 수 있는 땅 · 채집 나무
  const mountOk = (x, z) => inMount(x, z) && mountEdge(x, z) > 2 && mountPathDist(x, z) < DESERT_NEAR && lakeIn(x, z) < -1 && !isBlocked(x, z, 0.3); // 설산도 길 둘레 눈밭에만 (호수 얼음 위는 빼고)
  const WILD = { forest: { R: FOREST, ok: forestOk, G: FOREST_GATHER }, swamp: { R: SWAMP, ok: swampOk, G: SWAMP_GATHER }, desert: { R: DESERT, ok: desertOk, G: DESERT_GATHER }, mount: { R: MOUNT, ok: mountOk, G: MOUNT_GATHER } };
  const wildOf = (sp) => WILD[regionOf(sp)];
  function wildSpot({ R, ok }, tries = 60) {
    for (let i = 0; i < tries; i++) {
      const x = R.x0 + Math.random() * (R.x1 - R.x0);
      const z = R.z0 + Math.random() * (R.z1 - R.z0);
      if (ok(x, z)) return [x, z];
    }
    return null;
  }
  // 셋에 하나는 들판 풀밭에
  function grassSpot(tries = 40) {
    const field = Math.random() < FIELD_SHARE;
    for (let i = 0; i < tries; i++) {
      const x = field ? FIELD.x + rnd(-FIELD.r, FIELD.r) : rnd(-(HALF - 1), HALF - 1);
      const z = field ? FIELD.z + rnd(-FIELD.r, FIELD.r) : rnd(-(HALF - 1), HALF - 1);
      if (onGrass(x, z)) return [x, z];
    }
    return null;
  }
  // 줄기 둘레 높이 y 에서의 반지름 (나무 크기 s, village.js trunkGeometry 와 맞춤)
  const trunkR = (t, y) => (0.25 - 0.09 * Math.min(1, y / (1.45 * t.s))) * t.s;

  function place(sp) {
    const s = { sp, born: Date.now(), life: rnd(150, 300) * 1000, h: Math.random() * Math.PI * 2, fly: 0 };
    if (wildOf(sp)) return placeWild(s);
    if (sp.move === 'fly') {
      if (sp.where === 'river' && Math.random() < FIELD_SHARE) {
        // 들판 연못 위 잠자리
        s.pond = 1;
        s.hx = FIELD_POND.x + rnd(-2, 2);
        s.hz = FIELD_POND.z + rnd(-2, 2);
        s.base = rnd(0.6, 1.1);
        s.R = rnd(1.2, 2);
        s.w = rnd(0.4, 0.6);
      } else if (sp.where === 'river') {
        const x = rnd(-(HALF - 2), HALF - 2);
        s.hx = x;
        s.hz = riverCenterZ(x) + rnd(-1.5, 1.5);
        s.base = rnd(0.6, 1.1);
        s.R = rnd(1.2, 2);
        s.w = rnd(0.4, 0.6); // 잠자리: 나비보다 조금 빠르고 넓게
      } else {
        const g = grassSpot();
        if (!g) return null;
        [s.hx, s.hz] = g;
        s.base = rnd(0.9, 1.6);
        s.R = rnd(0.7, 1.2);
        s.w = rnd(0.25, 0.42); // 천천히 팔랑팔랑
      }
      s.gx = s.hx;
      s.gz = s.hz;
      s.p = [Math.random() * 6, Math.random() * 6, Math.random() * 6];
      s.nextHome = Date.now() + rnd(12, 22) * 1000;
      s.fly = 1;
    } else if (sp.move === 'flower') {
      const free = WORLD.flowers.map((f, i) => ({ f, i })).filter(({ f, i }) => !f.m && !taken.has(`f${i}`) && !room.state.flowersGone?.has(String(i))); // 숲 버섯 자리는 빼고
      const pick = free[Math.floor(Math.random() * free.length)];
      if (!pick) return null;
      sitOnFlower(s, pick.i);
      s.next = Date.now() + rnd(18, 35) * 1000;
    } else if (sp.move === 'tree') {
      const fruit = new Set(WORLD.fruitTrees);
      const free = WORLD.trees.map((t, i) => ({ t, i })).filter(({ t, i }) => !fruit.has(i) && (t.kind === 0 || t.kind === 7) && !taken.has(`t${i}`) && ((Math.abs(t.x) < HALF - 1 && Math.abs(t.z) < HALF - 1) || inField(t.x, t.z)));
      const pick = free[Math.floor(Math.random() * free.length)];
      if (!pick) return null;
      const { t, i } = pick;
      taken.add(`t${i}`);
      s.spot = `t${i}`;
      const a = Math.random() * Math.PI * 2;
      s.y = rnd(0.75, 1.25) * t.s;
      const r = trunkR(t, s.y) + 0.035;
      s.x = t.x + Math.cos(a) * r;
      s.z = t.z + Math.sin(a) * r;
      s.h = Math.atan2(Math.cos(a), Math.sin(a)); // 줄기 바깥을 봄 (화면에서 줄기에 붙은 자세로)
      s.tree = 1;
    } else {
      const g = grassSpot();
      if (!g) return null;
      [s.x, s.z] = g;
      s.y = 0.03;
      s.next = Date.now() + rnd(1.5, 4.5) * 1000;
    }
    if (sp.move === 'fly') { s.x = s.hx; s.z = s.hz; s.y = s.base; }
    return s;
  }
  // 깊은 숲·안개 늪·사막 곤충 자리: 나는 것은 그 땅 위(물잠자리는 숲 샘 위 · 늪 잠자리는 웅덩이 위 · 명주잠자리는 오아시스 위) · 나무에 붙는 것은 그곳 채집 나무 줄기 · 땅 곤충은 그 땅
  function placeWild(s) {
    const sp = s.sp;
    const W = wildOf(sp), { G } = W;
    if (sp.move === 'fly') {
      if (sp.where) {
        const list = sp.where === 'pool' ? SWAMP_MAP.pools : sp.where === 'oasis' ? OASES : sp.mount ? [SPRING] : FOREST_SPRINGS; // spring: 깊은 숲은 샘 셋 · 설산은 온천 하나 (김 위)
        if (sp.mount && [...sims.values()].filter((o) => o.spring === SPRING).length >= HOT_SPRING_MAX) return null; // 온천은 하나뿐이라 다 몰린다: 넘치면 다른 곤충으로
        const w = list[Math.floor(Math.random() * list.length)];
        s.spring = w;
        s.hx = w.x + rnd(-1.5, 1.5);
        s.hz = w.z + rnd(-1.5, 1.5);
        s.base = rnd(0.6, 1.1);
        s.R = rnd(1.2, 2);
        s.w = rnd(0.4, 0.6);
      } else {
        const g = wildSpot(W);
        if (!g) return null;
        [s.hx, s.hz] = g;
        s.base = rnd(0.9, 1.8);
        s.R = rnd(0.7, 1.2);
        s.w = rnd(0.25, 0.42);
      }
      s.gx = s.hx;
      s.gz = s.hz;
      s.p = [Math.random() * 6, Math.random() * 6, Math.random() * 6];
      s.nextHome = Date.now() + rnd(12, 22) * 1000;
      s.fly = 1;
      s.x = s.hx; s.z = s.hz; s.y = s.base;
    } else if (sp.move === 'tree') {
      const fruit = new Set(WORLD.fruitTrees);
      const b0 = G.base.trees;
      const free = G.trees.map((t, k) => ({ t, i: b0 + k })).filter(({ i }) => !fruit.has(i) && !taken.has(`t${i}`));
      const pick = free[Math.floor(Math.random() * free.length)];
      if (!pick) return null;
      const { t, i } = pick;
      taken.add(`t${i}`);
      s.spot = `t${i}`;
      const a = Math.random() * Math.PI * 2;
      s.y = rnd(0.75, 1.25) * t.s;
      const r = trunkR(t, s.y) + 0.035;
      s.x = t.x + Math.cos(a) * r;
      s.z = t.z + Math.sin(a) * r;
      s.h = Math.atan2(Math.cos(a), Math.sin(a));
      s.tree = 1;
    } else {
      const g = wildSpot(W);
      if (!g) return null;
      [s.x, s.z] = g;
      s.y = 0.03;
      s.next = Date.now() + rnd(1.5, 4.5) * 1000;
    }
    return s;
  }
  function sitOnFlower(s, i) {
    if (s.spot) taken.delete(s.spot);
    const f = WORLD.flowers[i];
    taken.add(`f${i}`);
    s.spot = `f${i}`;
    s.x = f.x;
    s.z = f.z;
    s.y = 0.31 * f.s + 0.05;
    s.fly = 0;
  }

  function spawn(region = '') {
    for (let k = 0; k < 6; k++) {
      const s = place(pickSpecies(region));
      if (!s) continue;
      const id = String(++nextId);
      const b = new Bug();
      b.s = s.sp.id;
      sims.set(id, s);
      write(b, s);
      room.state.bugs.set(id, b);
      return;
    }
  }
  function write(b, s) {
    const x = toCm(s.x);
    const z = toCm(s.z);
    const y = Math.max(0, Math.round(s.y * 100));
    const r = Math.round(((s.h / (Math.PI * 2)) * 256) % 256 + 256) % 256;
    if (b.x !== x) b.x = x;
    if (b.z !== z) b.z = z;
    if (b.y !== y) b.y = y;
    if (b.r !== r) b.r = r;
    const f = s.fly ? 1 : 0;
    if (b.f !== f) b.f = f;
  }
  // 없애기: reason 'fled'(놀라 날아감) · 'left'(오래 있다가 떠남) · 'caught'(잡힘). 잠시 뒤 다른 곳에 새로 나타난다
  function remove(id, reason) {
    const s = sims.get(id);
    if (!s) return;
    if (s.spot) taken.delete(s.spot);
    if (s.trip) taken.delete(`f${s.trip.i}`); // 꽃으로 날아가다 잡힌 나비: 맡아 둔 꽃을 풀어야 꽃자리가 줄지 않는다
    sims.delete(id);
    if (reason !== 'caught') room.broadcast('bugGone', [id, reason]);
    room.state.bugs.delete(id);
    const region = regionOf(s.sp);
    room.clock.setTimeout(() => spawn(region), rnd(6, 15) * 1000); // 숲 곤충은 숲에, 늪 곤충은 늪에, 사막 곤충은 사막에, 마을·들판 곤충은 마을·들판에 다시
  }

  // 움직이기 (0.1초마다)
  function move(s, now, dt) {
    const t = (now - s.born) / 1000;
    const wild = wildOf(s.sp);
    const px = s.x;
    const pz = s.z;
    if (s.sp.move === 'fly') {
      // 집(home) 둘레를 팔랑팔랑, 가끔 집을 조금 옮김 (잠자리는 더 빠르고 넓게)
      if (now > s.nextHome) {
        s.nextHome = now + rnd(12, 22) * 1000;
        if (s.pond) { s.gx = FIELD_POND.x + rnd(-3, 3); s.gz = FIELD_POND.z + rnd(-3, 3); }
        if (s.spring) { s.gx = s.spring.x + rnd(-2.5, 2.5); s.gz = s.spring.z + rnd(-2.5, 2.5); }
        for (let i = 0; i < 10 && wild && !s.spring; i++) { // 숲·늪·사막 나비: 그 땅 위로만
          const gx = s.hx + rnd(-5, 5), gz = s.hz + rnd(-5, 5);
          if (wild.ok(gx, gz)) { s.gx = gx; s.gz = gz; break; }
        }
        for (let i = 0; i < 10 && !s.pond && !wild; i++) {
          const gx = s.hx + rnd(-5, 5);
          const gz = s.sp.where === 'river' ? riverCenterZ(gx) + rnd(-1.5, 1.5) : s.hz + rnd(-5, 5);
          if (s.sp.where === 'river' ? Math.abs(gx) < HALF : onGrass(gx, gz)) { s.gx = gx; s.gz = gz; break; }
        }
      }
      const step = Math.min(1, (0.3 * dt) / (Math.hypot(s.gx - s.hx, s.gz - s.hz) || 1));
      s.hx += (s.gx - s.hx) * step;
      s.hz += (s.gz - s.hz) * step;
      const [p1, p2, p3] = s.p;
      s.x = s.hx + s.R * Math.sin(s.w * t + p1) + 0.25 * Math.sin(s.w * 2.3 * t + p2);
      s.z = s.hz + s.R * Math.cos(s.w * 0.8 * t + p1) + 0.25 * Math.cos(s.w * 1.9 * t + p3);
      s.y = s.base + 0.3 * Math.sin(s.w * 1.7 * t + p3);
    } else if (s.sp.move === 'flower') {
      if (s.trip) {
        // 다른 꽃으로 포물선을 그리며 날아감 (3초)
        const k = Math.min(1, (now - s.trip.t0) / 3000);
        s.x = s.trip.x0 + (s.trip.x1 - s.trip.x0) * k;
        s.z = s.trip.z0 + (s.trip.z1 - s.trip.z0) * k;
        s.y = s.trip.y0 + (s.trip.y1 - s.trip.y0) * k + Math.sin(k * Math.PI) * 0.9;
        if (k >= 1) { sitOnFlower(s, s.trip.i); s.trip = null; s.next = now + rnd(18, 35) * 1000; }
      } else if (now > s.next) {
        const near = WORLD.flowers.map((f, i) => ({ f, i })).filter(({ f, i }) => !f.m && !taken.has(`f${i}`) && !room.state.flowersGone?.has(String(i)) && Math.hypot(f.x - s.x, f.z - s.z) < 5);
        const pick = near[Math.floor(Math.random() * near.length)];
        if (pick) {
          s.trip = { t0: now, i: pick.i, x0: s.x, z0: s.z, y0: s.y, x1: pick.f.x, z1: pick.f.z, y1: 0.31 * pick.f.s + 0.05 };
          taken.add(`f${pick.i}`);
          s.fly = 1;
        } else s.next = now + 10000;
      }
    } else if (s.sp.move === 'ground') {
      if (s.hop) {
        // 폴짝 (0.6초)
        const k = Math.min(1, (now - s.hop.t0) / 600);
        s.x = s.hop.x0 + (s.hop.x1 - s.hop.x0) * k;
        s.z = s.hop.z0 + (s.hop.z1 - s.hop.z0) * k;
        s.y = 0.03 + Math.sin(k * Math.PI) * 0.35;
        if (k >= 1) { s.hop = null; s.fly = 0; s.next = now + rnd(3, 7) * 1000; }
      } else if (now > s.next) {
        for (let i = 0; i < 8; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = rnd(0.4, 0.9);
          const x1 = s.x + Math.cos(a) * d;
          const z1 = s.z + Math.sin(a) * d;
          if (wild ? wild.ok(x1, z1) : onGrass(x1, z1)) { s.hop = { t0: now, x0: s.x, z0: s.z, x1, z1 }; s.fly = 1; break; }
        }
        if (!s.hop) s.next = now + 2000;
      }
    }
    if (!s.tree && Math.hypot(s.x - px, s.z - pz) > 0.002) s.h = Math.atan2(s.x - px, s.z - pz);
  }

  // 겁 많은 곤충은 달려오거나(희귀할수록 멀리서부터) 걸어서 너무 가까이 오면 날아가 버린다
  function scaredBy(s) {
    const shy = BUG_SHY[s.sp.rarity];
    for (const [sid, p] of room.state.players) {
      const v = speedOf(sid);
      if (v < WALKING || SWINGING.has(p.a)) continue;
      const d = Math.hypot(fromCm(p.x) - s.x, fromCm(p.z) - s.z);
      if (v > RUNNING && d < shy.run && Math.random() < SPOOK_RUN) return true;
      if (d < shy.walk && Math.random() < Math.min(0.9, shy.walkP * 2 * (1 - d / shy.walk))) return true; // 가까울수록 잘 놀란다
    }
    return false;
  }

  let last = Date.now();
  room.clock.setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.5, (now - last) / 1000);
    last = now;
    for (const [id, s] of [...sims]) {
      if (now - s.born > s.life) { remove(id, 'left'); continue; }
      if (scaredBy(s)) { remove(id, 'fled'); continue; }
      move(s, now, dt);
      const b = room.state.bugs.get(id);
      if (b) write(b, s);
    }
  }, 100);
  for (let i = 0; i < BUG_COUNT; i++) spawn();
  for (let i = 0; i < FOREST_BUG_COUNT; i++) spawn('forest'); // 깊은 숲 곤충
  for (let i = 0; i < SWAMP_BUG_COUNT; i++) spawn('swamp'); // 안개 늪 곤충
  if (DESERT_READY) for (let i = 0; i < DESERT_BUG_COUNT; i++) spawn('desert'); // 사막 곤충 (닫혀 있으면 아무도 못 보므로 안 둔다)
  for (let i = 0; i < MOUNT_BUG_COUNT; i++) spawn('mount'); // 설산 곤충 (몬스터처럼 늘 둔다: 닫혀 있어도 시험 서버에서 /go mount 로 들어간다)

  // 잠자리채 휘두르기: 그물 테가 지나간 길 [[x, y, z](cm), ...]. 그 길에서 NET_CATCH 안에 든 곤충 중 가장 가까운 것을 잡는다
  // (각도·높이가 맞아야 잡힌다. 길은 캐릭터 둘레 NET_ROOM 안의 점만 믿는다)
  room.onMessage('swing', (client, path) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || !ownList(p.own).includes('net')) return; // 잠자리채는 상점에서 사야 한다
    const now = Date.now();
    if (now - (client.userData?.swingAt ?? 0) < 450) return;
    client.userData = { ...client.userData, swingAt: now };
    const x = fromCm(p.x);
    const z = fromCm(p.z);
    const pts = (Array.isArray(path) ? path.slice(0, 60) : [])
      .map((q) => (Array.isArray(q) ? q.map((v) => Number(v) / 100) : []))
      .filter((q) => q.length === 3 && q.every(Number.isFinite) && Math.hypot(q[0] - x, q[2] - z) < NET_ROOM && q[1] > -0.5 && q[1] < 4);
    let best = null;
    let bestD = NET_CATCH;
    let near = false;
    for (const [id, s] of sims) {
      if (Math.hypot(s.x - x, s.z - z) < SCARE) near = true;
      const d = pathDist(pts, s.x, s.y, s.z);
      if (d < bestD) { bestD = d; best = id; }
    }
    if (best) {
      const s = sims.get(best);
      const have = p.bag.get(s.sp.id) ?? 0;
      if (bagRoom(p.bag, s.sp.id, p.bl) <= 0) { client.send('netResult', { full: true }); return; }
      p.bag.set(s.sp.id, have + 1);
      p.dex.set(s.sp.id, Math.min(65535, (p.dex.get(s.sp.id) ?? 0) + 1));
      p.xp += huntXp(gatherXp('bug', s.sp.id, levelOf(p.xp).lv, inField(fromCm(p.x), fromCm(p.z))), p); // 곤충마다: 희귀할수록 · 높은 레벨 사냥터(들판·숲·늪) 것일수록 많이, 내 레벨보다 많이 낮은 곳 것은 적게 (gatherXp)
      room.daily?.(client.sessionId, 'bug');
      room.runeLife?.(client, p, 'bug');
      if (s.sp.rarity === 'legend') room.news?.('bug', { w: p.name, s: s.sp.name }); // 마을 게시판 소식
      room.broadcast('bugCaught', [client.sessionId, best, s.sp.id]); // 모두의 화면에서 머리 위로 들어 보임
      remove(best, 'caught');
      return;
    }
    // 헛손질: 근처의 겁 많은 곤충은 놀라 날아감
    let scared = 0;
    for (const [id, s] of [...sims]) {
      if (Math.hypot(s.x - x, s.z - z) < SCARE && Math.random() < BUG_SHY[s.sp.rarity].miss) { remove(id, 'fled'); scared++; }
    }
    client.send('netResult', { near, scared });
  });

  // 무기로 곤충을 쳤음 (휘두르기·화살·마법 볼): [곤충 번호, ...]. 맞은 곤충은 희귀도와 상관없이 놀라 날아간다
  // (내 캐릭터에서 화살이 닿는 거리 안의 곤충만 믿는다)
  room.onMessage('spook', (client, ids) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || !Array.isArray(ids)) return;
    const x = fromCm(p.x);
    const z = fromCm(p.z);
    for (const id of ids.slice(0, 12)) {
      const s = sims.get(String(id));
      if (s && Math.hypot(s.x - x, s.z - z) < SPOOK_REACH) remove(String(id), 'fled');
    }
  });

  // 고양이 NPC 가 잠자리채를 휘둘렀다 (server/cats.js): 고양이 앞 CAT_NET 안 가장 가까운 곤충을 odds 확률로 잡는다 (못 잡으면 놀라 날아감)
  room.catNet = (sid, x, z, odds) => {
    let best = null;
    let bestD = CAT_NET;
    for (const [id, s] of sims) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < bestD && s.y < 2.6) { bestD = d; best = id; }
    }
    if (!best) return;
    if (Math.random() >= odds) { remove(best, 'fled'); return; }
    room.broadcast('bugCaught', [sid, best, sims.get(best).sp.id]);
    remove(best, 'caught');
  };

  // 하악냥이 곤충을 툭툭 침 (테스트 서버 광장 몬스터, 움직임은 각자 화면에서): [곤충 번호, 하악냥 x, z (cm)]
  // 하악냥 바로 앞에 있는 곤충이면 잠자리채 헛손질 때처럼 놀라 날아간다 (여러 화면이 같이 보내도 한 번만)
  room.onMessage('catSwat', (client, msg) => {
    if (!room.state.freeLook || !Array.isArray(msg)) return;
    const now = Date.now();
    if (now - (client.userData?.catSwatAt ?? 0) < 1000) return;
    const [id, cx, cz] = msg;
    const s = sims.get(String(id));
    const x = fromCm(Number(cx));
    const z = fromCm(Number(cz));
    if (!s || !Number.isFinite(x) || !Number.isFinite(z)) return;
    if (Math.hypot(x - PLAZA.x, z - PLAZA.z) > CAT_ROAM || Math.hypot(s.x - x, s.z - z) > CAT_REACH) return;
    client.userData = { ...client.userData, catSwatAt: now };
    remove(String(id), 'fled');
  });
}

const CAT_NET = 2.2; // 고양이 NPC 잠자리채가 닿는 거리 (m)
const CAT_ROAM = 14; // 하악냥은 광장 분수에서 이만큼 안에서만 돌아다님 (m)
const CAT_REACH = 1.5; // 하악냥에서 이만큼 안의 곤충만 칠 수 있음 (m)
const SPOOK_REACH = 24; // 무기로 친 곤충은 내 캐릭터에서 이만큼 안이어야 믿음 (화살이 날아가는 거리 20m + 여유)

// 꺾은선(그물 테가 지나간 길)과 점 사이의 가장 가까운 거리
function pathDist(pts, x, y, z) {
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[i + 1] ?? a;
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ap = [x - a[0], y - a[1], z - a[2]];
    const L = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2];
    const t = L > 0 ? Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / L)) : 0;
    best = Math.min(best, Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t));
  }
  return best;
}
