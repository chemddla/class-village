// 마을 공동 건설 (서버): 공사 표지판 앞에서 재료를 내면 단계(나무 시대는 건물 레벨 Lv1~5)가 오르고, 마지막 단계를 채우면 그 시대 건물이 완성된다.
// 들판 보스를 잡고 마을회관이 완성되면 다음 시대가 열린다 (규칙은 shared/ages.js, 설계는 docs/마을_건설_설계.md 2장)
// 화면과 주고받는 것:
//   학생 → 서버  give: [건물 id, 재료 묶음, 개수] · craft: [만들 것 'plank'|'stoneblock', 개수]
//   학생 → 서버  village: 마을 건설 상태 달라고 하기 (들어오거나 다시 붙을 때)
//   서버 → 학생  village: 마을 건설 상태 전체 (바뀔 때마다 모두에게, 달라고 하면 그 학생에게) · built: [건물 id, 시대, 단계, 낸 사람 이름]
//                age: [새 시대] · buildNo: 못 낸 까닭 (낸 학생에게만)
//   사육장: 학생 → 서버  capture: [몬스터 id, 종류, 레벨, 남은 체력 비율 ×1000] (나무 그물 던지기) · release: 가방의 'pet:종류:레벨' (사육장에 풀어 주기)
//           서버 → 학생  netCaught: [잡음 1|0, 몬스터 id, 종류, 레벨, 확률 %] · released: [종류, 레벨]
import { fromCm, levelOf, MON_MAX_LV, XP } from '../shared/world.js';
import { bagRoom, fullText } from '../shared/shop.js';
import {
  BUILDINGS, MATS, CRAFT_BY_ID, BUILD_REACH, cleanVillage, newVillage, siteStep, pickMat, signOf,
  canBuild, canAdvance, matOpen, builtAge, ageOf, waitText, buildLevel, RANCH, ranchMax, ranchKinds, petKey, petOf, catchChance, inRanch,
  ranchSpot, RANCH_DROP, ranchDropK,
} from '../shared/ages.js';
import { LOOT_OF } from '../shared/loot.js';
import * as classes from './classes.js';
import { cleanDecor } from '../shared/decor.js';
import { setupDecor } from './decor.js';

const GIVE_GAP = 250; // 너무 빠른 연속 내기는 무시 (ms)
const GIVE_MAX = 999; // 한 번에 낼 수 있는 가장 많은 개수 ('전부')
const CRAFT_MAX = 33; // 한 번에 다듬을 수 있는 가장 많은 개수

export function setupBuild(room, { all }) {
  const key = room.classCode || '_guest'; // 체험 마을도 저장해 둔다 (테스트 서버에서 껐다 켜도 이어서 시험)
  const saved = classes.loadVillage(key);
  room.village = cleanVillage(saved, all);
  room.village.decor = cleanDecor(saved?.decor); // 마을 꾸미기 (shared/decor.js): { 자리 id: [꾸밈 id, 만든 학생] }
  if (all) room.village.open = Object.keys(BUILDINGS); // 체험 마을은 늘 모든 공사가 열려 있다
  const v = room.village;
  const save = () => classes.storeVillage(key, v);
  const share = () => { room.broadcast('village', v); save(); };
  // 화면이 받을 준비가 되면(메시지 받기를 다 걸고 나서) 달라고 한다: 들어오자마자 보내면 받기 전에 와서 버려질 수 있다
  room.onMessage('village', (client) => client.send('village', v));

  // 다음 시대로 넘어갈 수 있으면 넘긴다 (보스를 잡았을 때 · 마을회관이 완성됐을 때)
  const advance = () => {
    let moved = false;
    while (canAdvance(v)) { v.age += 1; moved = true; }
    if (moved) {
      console.log(`[건설] ${room.classCode || '체험'} 마을이 ${ageOf(v.age).name}로 넘어감`);
      room.broadcast('age', [v.age]);
    }
    return moved;
  };

  // 필드보스를 쓰러뜨림 (index.js 의 kill 에서): 지금 시대의 보스면 기록
  room.bossDown = (kind) => {
    if (ageOf(v.age)?.boss !== kind || v.bossDown.includes(v.age)) return;
    v.bossDown.push(v.age);
    room.broadcast('bossDown', [v.age]);
    advance();
    share();
  };

  const nearSign = (p, id) => {
    const g = signOf(id);
    return Math.hypot(fromCm(p.x) - g.x, fromCm(p.z) - g.z) <= BUILD_REACH;
  };

  room.onMessage('give', (client, m) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || !Array.isArray(m)) return;
    const [id, mat] = m;
    const n = Math.max(1, Math.min(GIVE_MAX, Math.floor(Number(m[2])) || 1));
    if (typeof id !== 'string' || !Object.hasOwn(BUILDINGS, id) || typeof mat !== 'string' || !Object.hasOwn(MATS, mat)) return;
    const now = Date.now();
    if (now - (client.userData?.giveAt ?? 0) < GIVE_GAP) return;
    client.userData = { ...client.userData, giveAt: now };
    const no = (why) => client.send('buildNo', why);
    if (!nearSign(p, id)) return no('공사 표지판에 더 가까이 가서 내 봐요');
    if (!v.open.includes(id)) return no('아직 열리지 않은 공사예요. 선생님이 열어 주면 지어요');
    if (!canBuild(v, id)) {
      const next = builtAge(v, id) + 1;
      return no(next > BUILDINGS[id].ages.length ? '다 지었어요! 더 지을 건 없어요'
        : next > v.age ? '다음 시대가 열리면 더 지을 수 있어요. 조금만 기다려요'
          : waitText(v, id));
    }
    const st = siteStep(v, id);
    const left = (st.need[mat] ?? 0) - (st.got[mat] ?? 0);
    if (left <= 0) return no(`지금은 ${MATS[mat].name}이(가) 더 필요 없어요. 다른 재료를 내 봐요`);
    let k;
    if (mat === 'coin') { // 돈은 가방이 아니라 가진 C 에서 (경험치는 주지 않는다)
      k = Math.min(n, left, p.c ?? 0);
      if (!k) return no('돈(C)이 없어요. 모은 것을 상점에 팔면 돈이 생겨요');
      p.c -= k;
    } else {
      const take = pickMat(p.bag, mat, Math.min(n, left));
      k = take.reduce((s, [, t]) => s + t, 0);
      if (!k) return no(`가방에 ${MATS[mat].name}이(가) 없어요. 먼저 모아 와요`);
      for (const [item, t] of take) {
        const have = (p.bag.get(item) ?? 0) - t;
        if (have > 0) p.bag.set(item, have); else p.bag.delete(item);
      }
    }
    const w = (v.work[id] ??= { s: 0, got: {} });
    w.got[mat] = (w.got[mat] ?? 0) + k;
    const name = p.name.slice(0, 12);
    const t = (v.thanks[id] ??= {});
    if (mat !== 'coin') t[name] = (t[name] ?? 0) + k;
    if (mat !== 'coin') p.xp += k * XP.give; // 재료 1개당 경험치
    // 이 단계 재료가 다 찼으면 다음 단계로 (나무 시대는 레벨이 하나 오른다). 마지막 단계까지 채우면 그 시대 건물 완성
    const steps = BUILDINGS[id].ages[st.age - 1].steps.length;
    if (Object.entries(st.need).every(([mm, q]) => (w.got[mm] ?? 0) >= q)) {
      if (w.s + 1 < steps) {
        w.s += 1;
        w.got = {};
        room.broadcast('built', [id, st.age, w.s, name]);
      } else {
        delete v.work[id];
        v.built[id] = st.age;
        room.broadcast('built', [id, st.age, steps, name]);
        console.log(`[건설] ${room.classCode || '체험'} 마을: ${BUILDINGS[id].name} ${st.age}시대 완성`);
        if (id === 'townhall') advance();
      }
    }
    share();
  });

  // 작업장에서 다듬기: 2시대부터, 작업장이 지어져 있고 그 표지판 가까이에서만 (목재 3 → 판자 1 · 돌멩이 3 → 돌블록 1)
  room.onMessage('craft', (client, m) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || !Array.isArray(m)) return;
    const [what] = m;
    const n = Math.max(1, Math.min(CRAFT_MAX, Math.floor(Number(m[1])) || 1));
    if (typeof what !== 'string' || !CRAFT_BY_ID[what]) return;
    const now = Date.now();
    if (now - (client.userData?.giveAt ?? 0) < GIVE_GAP) return;
    client.userData = { ...client.userData, giveAt: now };
    const no = (why) => client.send('buildNo', why);
    if (!matOpen(v, what)) return no(`${CRAFT_BY_ID[what].name}은(는) 다음 시대가 열리면 만들 수 있어요`);
    if (!(builtAge(v, 'smithy') > 0)) return no('작업장을 먼저 지어야 해요. 다 같이 지어 봐요');
    if (!nearSign(p, 'smithy')) return no('작업장에 더 가까이 가서 다듬어 봐요');
    const [[src, per]] = Object.entries(MATS[what].from);
    const room1 = bagRoom(p.bag, what, p.bl);
    const can = Math.min(n, room1, Math.floor(pickMat(p.bag, src, Infinity).reduce((s, [, t]) => s + t, 0) / per));
    if (can <= 0) return no(room1 <= 0 ? fullText(p.bag, what, CRAFT_BY_ID[what].name) : `${MATS[src].name} ${per}개가 있어야 ${CRAFT_BY_ID[what].name} 1개를 만들어요`);
    for (const [item, t] of pickMat(p.bag, src, can * per)) {
      const have = (p.bag.get(item) ?? 0) - t;
      if (have > 0) p.bag.set(item, have); else p.bag.delete(item);
    }
    p.bag.set(what, (p.bag.get(what) ?? 0) + can);
    client.send('crafted', [what, can]);
  });

  // ── 사육장 ──
  // 나무 그물 던지기: 몬스터 체력은 화면이 세므로 남은 비율을 받아 서버가 확률을 굴린다 (그물은 던지면 성공·실패 상관없이 하나 쓴다)
  room.onMessage('capture', (client, m) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || !Array.isArray(m)) return;
    const [id, kind] = m;
    const lv = Math.floor(Number(m[2]));
    const ratio = Number(m[3]) / 1000;
    if (typeof id !== 'string' || id.length > 8 || !ranchKinds(RANCH.length).includes(kind) || !(lv >= 1 && lv <= MON_MAX_LV) || !(ratio >= 0 && ratio <= 1)) return;
    const now = Date.now();
    if (now - (client.userData?.netAt ?? 0) < 800) return;
    client.userData = { ...client.userData, netAt: now };
    const nets = p.bag.get('woodnet') ?? 0;
    if (nets <= 0) return;
    const chance = catchChance(ratio, lv, levelOf(p.xp).lv);
    if (!chance) return client.send('buildNo', '몬스터가 아직 힘이 세요. 체력을 절반 아래로 줄이고 던져 봐요');
    const key = petKey(kind, lv);
    if (!bagRoom(p.bag, key, p.bl)) return client.send('buildNo', fullText(p.bag, key, '잡은 몬스터'));
    if (nets > 1) p.bag.set('woodnet', nets - 1); else p.bag.delete('woodnet');
    const ok = Math.random() < chance;
    if (ok) p.bag.set(key, (p.bag.get(key) ?? 0) + 1);
    client.send('netCaught', [ok ? 1 : 0, id, kind, lv, Math.round(chance * 100)]);
  });
  // 사육장에 풀어 주기: 사육장 울타리 둘레에서, 그 레벨에 기를 수 있는 종류·수만큼
  room.onMessage('release', (client, key) => {
    const p = room.state.players.get(client.sessionId);
    const pet = petOf(key);
    if (!p || !pet || !(p.bag.get(key) > 0)) return;
    const no = (why) => client.send('buildNo', why);
    const lv = buildLevel(v, 'ranch');
    if (lv < 1) return no('사육장을 Lv1로 지으면 몬스터를 풀어 줄 수 있어요');
    if (!inRanch(fromCm(p.x), fromCm(p.z), 0, 3)) return no('사육장 울타리에 더 가까이 가서 풀어 줘요');
    if (v.ranch.length >= ranchMax(lv)) return no(`사육장이 꽉 찼어요(${ranchMax(lv)}마리). 사육장을 더 키우면 더 기를 수 있어요`);
    if (!ranchKinds(lv).includes(pet.kind)) return no(`사육장이 Lv${RANCH.findIndex((r) => r.kinds.includes(pet.kind)) + 1}이 되면 이 몬스터를 기를 수 있어요`);
    const n = p.bag.get(key) - 1;
    if (n > 0) p.bag.set(key, n); else p.bag.delete(key);
    v.ranch.push([pet.kind, pet.lv, p.name.slice(0, 12)]);
    client.send('released', [pet.kind, pet.lv]);
    share();
  });
  // 사육장 몬스터의 부산물: 가끔 제 자리(ranchSpot) 둘레 울타리 안 땅에 떨어뜨린다 (k 로 어느 몬스터가 떨어뜨렸는지 알림)
  const ranchDrops = new Set(); // 땅에 남아 있는 사육장 부산물 번호
  const ranchDrop = (rand = Math.random) => {
    for (const id of ranchDrops) if (!room.state.drops?.has(id)) ranchDrops.delete(id);
    if (buildLevel(v, 'ranch') < 1) return;
    v.ranch.forEach(([kind], i) => {
      const loot = LOOT_OF[kind];
      if (!loot || ranchDrops.size >= v.ranch.length || rand() >= RANCH_DROP.chance) return;
      const at = ranchSpot(i);
      let x = at.x;
      let z = at.z;
      for (let tries = 0; tries < 8; tries++) {
        const tx = at.x + (rand() - 0.5) * 1.6;
        const tz = at.z + (rand() - 0.5) * 1.6;
        if (inRanch(tx, tz, 0.2)) { x = tx; z = tz; break; }
      }
      ranchDrops.add(room.putDrop(x, z, loot.id, ranchDropK(i), RANCH_DROP.life));
    });
  };
  room.clock.setInterval(() => ranchDrop(), RANCH_DROP.every * 1000);

  setupDecor(room, v, share); // 마을 꾸미기: 마을회관 앞 꾸미기 작업대 (server/decor.js)

  return { reset: () => { Object.assign(v, newVillage(all), { decor: {} }); share(); }, ranchDrop };
}
