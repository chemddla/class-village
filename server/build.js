// 마을 공동 건설 (서버): 공사 표지판 앞에서 재료를 내면 건물 레벨(Lv1~10)이 하나씩 오른다. Lv5 다음은 바로 Lv6 (깊은 숲 재료)
// (규칙은 shared/ages.js, 설계는 docs/마을_건설_설계.md 2장 · docs/숲_사냥터_설계.md 7-2)
// 화면과 주고받는 것:
//   학생 → 서버  give: [건물 id, 재료 묶음, 개수] · craft: [만들 것 'plank'|'stoneblock', 개수]
//   학생 → 서버  village: 마을 건설 상태 달라고 하기 (들어오거나 다시 붙을 때)
//   서버 → 학생  village: 마을 건설 상태 전체 (바뀔 때마다 모두에게, 달라고 하면 그 학생에게) · built: [건물 id, 새 레벨, 낸 사람 이름]
//                buildNo: 못 낸 까닭 (낸 학생에게만)
//   사육장: 학생 → 서버  capture: [몬스터 id, 종류, 레벨, 남은 체력 비율 ×1000] (나무 그물 던지기) · release: 가방의 'pet:종류:레벨' (사육장에 풀어 주기, 한 사람 한 마리) · ranchTake (관리소 장부에서 내 몬스터 데려오기)
//           서버 → 학생  netCaught: [잡음 1|0, 몬스터 id, 종류, 레벨, 확률 %] · released·ranchTaken: [종류, 레벨]
import { fromCm, levelOf, MON_MAX_LV, XP, SIGNS_GONE } from '../shared/world.js';
import { bagRoom, fullText, SHOP_REACH } from '../shared/shop.js';
import {
  BUILDINGS, MATS, CRAFT_BY_ID, BUILD_REACH, cleanVillage, newVillage, siteStep, pickMat, takeMats, signOf,
  canBuild, builtAge, waitText, buildLevel, RANCH, ranchMax, ranchKinds, petKey, petOf, catchChance, inRanch,
  ranchSpot, RANCH_DROP, ranchDropK,
} from '../shared/ages.js';
import { LOOT_OF } from '../shared/loot.js';
import { VISITS, roomAt, RANCH_LOT, RANCH_COUNTER } from '../shared/house.js';
import * as classes from './classes.js';
import { cleanDecor } from '../shared/decor.js';
import { setupDecor } from './decor.js';
import { cleanStore } from '../shared/store.js';
import { setupStore } from './store.js';
import { cleanDonate } from '../shared/donate.js';
import { setupDonate } from './donate.js';
import { setupMuseum } from './museum.js';
import { setupGallery } from './gallery.js';
import { setupBoard } from './board.js';
import { cleanMuseum } from '../shared/museum.js';
import { iga } from '../shared/josa.js';

// 서버 움직임 검사(isBlocked)는 학급 마을을 가리지 않아, 안이 있는 건물 표지판은 늘 지나갈 수 있게 둔다 (화면이 짓기 전에는 막는다)
// shortcut: 짓기 전 표지판도 서버는 안 막음, 서버가 학급마다 막힘을 따로 보게 되면 그때 마을별로
for (const id of [...Object.keys(VISITS), 'board']) SIGNS_GONE.add(id); // 마을 게시판도 서면 표지판을 치운다

const GIVE_GAP = 250; // 너무 빠른 연속 내기는 무시 (ms)
const GIVE_MAX = 999; // 한 번에 낼 수 있는 가장 많은 개수 ('전부')
const CRAFT_MAX = 33; // 한 번에 다듬을 수 있는 가장 많은 개수

// 저장해 둔 마을 전체 읽기. 마을 방과 선생님 화면(index.js villageOf)이 함께 쓴다: 읽을 때 빠뜨린 것은 다시 저장할 때 지워지므로, 마을 저장에 새것을 더하면 여기에만 넣는다
export function readVillage(key, all = false) {
  const saved = classes.loadVillage(key);
  return {
    ...cleanVillage(saved, all),
    decor: cleanDecor(saved?.decor), // 마을 꾸미기 (shared/decor.js): { 자리 id: [꾸밈 id, 만든 학생] }
    store: cleanStore(saved?.store), // 마을 창고 (shared/store.js): { lv, items }
    donate: cleanDonate(saved?.donate), // 학급 기부함 (shared/donate.js): { c, until, n, by }
    museum: cleanMuseum(saved?.museum), // 박물관 기증 (shared/museum.js): { fish, bug, fossil: { id: 낸 학생 } }
  };
}

export function setupBuild(room, { all }) {
  const key = room.classCode || '_guest'; // 체험 마을도 저장해 둔다 (테스트 서버에서 껐다 켜도 이어서 시험)
  room.village = readVillage(key, all);
  if (all) room.village.open = Object.keys(BUILDINGS); // 체험 마을은 늘 모든 공사가 열려 있다
  const v = room.village;
  const save = () => classes.storeVillage(key, v);
  const share = () => { room.broadcast('village', v); save(); };
  // 화면이 받을 준비가 되면(메시지 받기를 다 걸고 나서) 달라고 한다: 들어오자마자 보내면 받기 전에 와서 버려질 수 있다
  room.onMessage('village', (client) => client.send('village', v));
  setupBoard(room); // 마을 게시판: 선생님 공지 · 저절로 붙는 마을 소식 (server/board.js). 아래 것들이 room.news 를 쓰므로 먼저

  const nearSign = (p, id) => {
    const g = signOf(id), x = fromCm(p.x), z = fromCm(p.z);
    return Math.hypot(x - g.x, z - g.z) <= BUILD_REACH || (!!VISITS[id] && roomAt(x, z) === VISITS[id].lot); // 안이 있는 건물은 안에서도 키운다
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
    if (!nearSign(p, id)) return no(VISITS[id] && buildLevel(v, id) >= 1 ? '건물 안에 들어가서 내 봐요' : '공사 표지판에 더 가까이 가서 내 봐요');
    if (!v.open.includes(id)) return no('아직 열리지 않은 공사예요. 선생님이 열어 주면 지어요');
    if (!canBuild(v, id)) {
      return no(builtAge(v, id) >= BUILDINGS[id].ages.length ? '다 지었어요! 더 지을 건 없어요' : waitText(v, id));
    }
    const st = siteStep(v, id);
    const left = (st.need[mat] ?? 0) - (st.got[mat] ?? 0);
    if (left <= 0) return no(`지금은 ${iga(MATS[mat].name)} 더 필요 없어요. 다른 재료를 내 봐요`);
    let k;
    if (mat === 'coin') { // 돈은 가방이 아니라 가진 C 에서 (경험치는 주지 않는다)
      k = Math.min(n, left, p.c ?? 0);
      if (!k) return no('돈(원)이 없어요. 모은 것을 상점에 팔면 돈이 생겨요');
      p.c -= k;
    } else {
      k = takeMats(p.bag, { [mat]: Math.min(n, left) });
      if (!k) return no(`가방에 ${iga(MATS[mat].name)} 없어요. 먼저 모아 와요`);
    }
    client.send('gave', id); // 메인 퀘스트의 공사 단계: 정말 낸 것만 센다
    const w = (v.work[id] ??= { s: 0, got: {} });
    w.got[mat] = (w.got[mat] ?? 0) + k;
    const name = p.name.slice(0, 12);
    const t = (v.thanks[id] ??= {});
    if (mat !== 'coin') t[name] = (t[name] ?? 0) + k;
    if (mat !== 'coin') p.xp += k * XP.give; // 재료 1개당 경험치
    // 이 단계 재료가 다 찼으면 레벨이 하나 오른다. 시대의 마지막 레벨(Lv5·Lv10)을 채우면 그 시대 건물 완성 → 다음 레벨은 다음 시대 공사
    const steps = BUILDINGS[id].ages[st.age - 1].steps.length;
    if (Object.entries(st.need).every(([mm, q]) => (w.got[mm] ?? 0) >= q)) {
      if (w.s + 1 < steps) {
        w.s += 1;
        w.got = {};
      } else {
        delete v.work[id];
        v.built[id] = st.age;
      }
      const lv = buildLevel(v, id);
      room.broadcast('built', [id, lv, name]);
      room.news('built', { w: name, s: BUILDINGS[id].name, n: lv });
      console.log(`[건설] ${room.classCode || '체험'} 마을: ${BUILDINGS[id].name} Lv${lv}`);
    }
    share();
  });

  // 작업장에서 다듬기: 작업장이 Lv1 로 서 있고 그 표지판 가까이에서만 (숲 목재 3 → 판자 1 · 숲 돌 3 → 돌블록 1)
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
    if (buildLevel(v, 'smithy') < 1) return no('작업장을 먼저 지어야 해요. 다 같이 지어 봐요');
    if (!nearSign(p, 'smithy')) return no('작업장에 더 가까이 가서 다듬어 봐요');
    const [[src, per]] = Object.entries(MATS[what].from);
    const room1 = bagRoom(p.bag, what, p.bl);
    const can = Math.min(n, room1, Math.floor(pickMat(p.bag, src, Infinity).reduce((s, [, t]) => s + t, 0) / per));
    if (can <= 0) return no(room1 <= 0 ? fullText(p.bag, what, CRAFT_BY_ID[what].name) : `${MATS[src].name} ${per}개가 있어야 ${CRAFT_BY_ID[what].name} 1개를 만들어요`);
    takeMats(p.bag, { [src]: can * per });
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
  // 사육장에 풀어 주기: 사육장 울타리 둘레나 사육장 관리소 안에서, 그 레벨에 기를 수 있는 종류·수만큼
  room.onMessage('release', (client, key) => {
    const p = room.state.players.get(client.sessionId);
    const pet = petOf(key);
    if (!p || !pet || !(p.bag.get(key) > 0)) return;
    const no = (why) => client.send('buildNo', why);
    const lv = buildLevel(v, 'ranch');
    if (lv < 1) return no('사육장을 Lv1로 지으면 몬스터를 풀어 줄 수 있어요');
    if (!inRanch(fromCm(p.x), fromCm(p.z), 0, 3) && roomAt(fromCm(p.x), fromCm(p.z)) !== RANCH_LOT) return no('사육장 울타리에 더 가까이 가거나 관리소에 들어가서 풀어 줘요');
    if (v.ranch.some((e) => e[2] === p.name.slice(0, 12))) return no('사육장에는 한 사람에 한 마리만 맡길 수 있어요. 관리소 장부에서 내 몬스터를 데려온 뒤 넣어 줘요');
    if (v.ranch.length >= ranchMax(lv)) return no(`사육장이 꽉 찼어요(${ranchMax(lv)}마리). 사육장을 더 키우면 더 기를 수 있어요`);
    if (!ranchKinds(lv).includes(pet.kind)) return no(`사육장이 ${iga(`Lv${RANCH.findIndex((r) => r.kinds.includes(pet.kind)) + 1}`)} 되면 이 몬스터를 기를 수 있어요`);
    const n = p.bag.get(key) - 1;
    if (n > 0) p.bag.set(key, n); else p.bag.delete(key);
    v.ranch.push([pet.kind, pet.lv, p.name.slice(0, 12)]);
    client.send('released', [pet.kind, pet.lv]);
    share();
  });
  // 사육장 관리소 장부 계산대에서 내가 맡긴 몬스터를 다시 가방으로 데려오기
  room.onMessage('ranchTake', (client) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || roomAt(fromCm(p.x), fromCm(p.z)) !== RANCH_LOT || Math.hypot(fromCm(p.x) - RANCH_COUNTER.x, fromCm(p.z) - RANCH_COUNTER.z) > SHOP_REACH + 0.8) return;
    const i = v.ranch.findIndex((e) => e[2] === p.name.slice(0, 12));
    if (i < 0) return;
    const [kind, lv] = v.ranch[i], key = petKey(kind, lv);
    if (!bagRoom(p.bag, key, p.bl)) return client.send('buildNo', fullText(p.bag, key, '잡은 몬스터'));
    v.ranch.splice(i, 1);
    p.bag.set(key, (p.bag.get(key) ?? 0) + 1);
    client.send('ranchTaken', [kind, lv]);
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
  setupStore(room, v, share, save); // 마을 창고: 마을회관에서 개설, 광장 창고 상자 (server/store.js)
  setupDonate(room, v, save); // 학급 기부함: 광장 북동쪽, 목표를 채우면 마을 잔치 (server/donate.js)
  setupMuseum(room, v, share); // 박물관 기증: 박물관 안 나비 · 무인 기증함 (server/museum.js)
  setupGallery(room, v); // 미술관: 학생마다 그림 한 장 (server/gallery.js)

  return { reset: () => { for (const k of Object.keys(v)) delete v[k]; Object.assign(v, newVillage(all), { decor: {}, store: cleanStore(), donate: cleanDonate(), museum: cleanMuseum() }); share(); }, ranchDrop };
}
