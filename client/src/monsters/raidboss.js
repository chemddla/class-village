// 레이드 보스 (shared/raid.js RAID_BOSSES · server/raid.js): 서버가 자리·방향·패턴을 정하고 이 화면은 따라 그린다
// 다른 몬스터처럼 hereMonsters 에 들어가 모든 공격·스킬이 그대로 맞힌다 (tryHit → reportHit → monHit). 체력은 서버 것만 믿는다
// 패턴: 서버가 'raidAct' 로 알려 주면 바닥 예고가 차오르고, 다 차는 순간 내 자리가 모양 안이면 내가 맞는다 (onAttack)
// 빙결·기절·묶기는 받지 않는다 (서버가 움직이는 보스라 한 화면만 멈추면 어긋난다). 화상 피해는 받는다
// shortcut: 몸은 임시 바위 거인 (상자·돌 덩어리). 진짜 보스를 디자인하면 이 파일의 몸·자세만 바꾸고 틀(self)은 그대로 둔다
import * as THREE from 'three';
import { toon, addOutline } from '../materials.js';
import { stoneGeometry } from '../props.js';
import { warning } from './groundmark.js';
import { FX } from '../fx.js';
import { defCut } from '../../../shared/world.js';
import { RAID_ID, RAID_BOSSES, RAID_PATTERNS, raidHits } from '../../../shared/raid.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (t) => THREE.MathUtils.smoothstep(t, 0, 1);

// 임시 바위 거인 몸: 키 약 14m. 관절(Group)만 돌리고 덩어리는 그 아래에 붙인다
function golemBody() {
  const stone = toon(0x8f8577), dark = toon(0x6e665b), moss = toon(0x7fa05a), eye = toon(0xffd25a, { emissive: 0xffa020, emissiveIntensity: 0.8 });
  const lump = (r, mat, seed, sx = 1, sy = 1, sz = 1) => addOutline(new THREE.Mesh(stoneGeometry(r, seed, 0).scale(sx, sy, sz), mat), 0.06);
  const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const root = new THREE.Group();
  const hips = joint(root, 0, 5.4, 0);
  const torso = joint(hips, 0, 0, 0);
  const chest = lump(3.4, stone, 1, 1.25, 1.05, 0.9); chest.position.y = 3.2; torso.add(chest);
  const back = lump(1.6, moss, 2, 1.4, 0.5, 1); back.position.set(0, 5.4, -1.2); torso.add(back);
  const neck = joint(torso, 0, 6.2, 0.6);
  const head = lump(1.4, dark, 3, 1.1, 0.9, 1); head.position.y = 0.6; neck.add(head);
  for (const k of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), eye); e.position.set(k * 0.5, 0.75, 1.35); neck.add(e); }
  const arms = [-1, 1].map((k) => {
    const sh = joint(torso, k * 3.9, 4.8, 0);
    const up = lump(1.3, stone, 10 + k, 0.9, 1.5, 0.9); up.position.y = -1.6; sh.add(up);
    const el = joint(sh, 0, -3.2, 0);
    const fist = lump(1.6, dark, 20 + k, 1, 1.2, 1); fist.position.y = -1.7; el.add(fist);
    return { sh, el, k };
  });
  const legs = [-1, 1].map((k) => {
    const hip = joint(hips, k * 1.9, -0.3, 0);
    const leg = lump(1.5, dark, 30 + k, 0.95, 1.8, 0.95); leg.position.y = -2.6; hip.add(leg);
    return { hip, k };
  });
  return { root, hips, torso, neck, arms, legs };
}

export function createRaidBoss(scene, { boss = 'golem', onAttack, onPush } = {}) {
  const BS = RAID_BOSSES[boss] ?? RAID_BOSSES.golem;
  // lv 0: 레벨 차이 빗나감(main.js rollHit)을 받지 않는다 (반 전원이 함께 싸우는 보스라 레벨이 낮아도 맞힘)
  const stats = { name: BS.name, lv: 0, hp: 1, atk: BS.atk, def: BS.def, eva: BS.eva, crit: BS.crit, el: BS.el };
  const body = golemBody();
  const root = body.root;
  root.userData.batches = []; // 부품을 묶지 않음
  scene.add(root);
  const warns = { disc: warning('disc'), fan: warning('fan', { half: RAID_PATTERNS.sweep.half }), lane: warning('lane') };
  for (const w of Object.values(warns)) for (const m of w.meshes) scene.add(m);
  const hideWarns = () => { for (const w of Object.values(warns)) w.hide(); };

  let px = 0, pz = 0, rot = 0, tx = 0, tz = 0, trot = 0, placed = false;
  let hp = 1, dead = false, deadT = 0, walk = 0, clock = 0;
  let act = null; // { k, x, z, rot, t, hit: 이미 닿았나 }
  let burnUntil = 0;

  // 자세: t 는 패턴이 시작된 뒤 초. 관절만 돌린다
  function pose(dt, moving) {
    clock += dt;
    walk += dt * (moving ? 3.2 : 0);
    const b = body;
    const sw = moving ? Math.sin(walk) : 0;
    b.legs.forEach((l) => { l.hip.rotation.x = sw * 0.45 * l.k; });
    b.hips.position.y = 5.4 + Math.abs(sw) * 0.25 + Math.sin(clock * 1.3) * 0.08;
    b.torso.rotation.set(0.05, 0, sw * 0.05);
    b.neck.rotation.set(0, 0, 0);
    b.arms.forEach((a) => { a.sh.rotation.set(-sw * 0.35 * a.k, 0, a.k * 0.15); a.el.rotation.set(-0.2, 0, 0); });
    if (dead) { // 뒤로 무너짐
      const k = ease(Math.min(1, deadT / 1.6));
      b.torso.rotation.x = -1.2 * k;
      b.hips.position.y = 5.4 - 3.8 * k;
      b.arms.forEach((a) => { a.sh.rotation.z = a.k * (0.15 + 1.1 * k); });
      return;
    }
    if (!act) return;
    const P = RAID_PATTERNS[act.k], t = act.t;
    if (act.k === 'slam') { // 두 팔을 머리 위로 → 예고가 다 차면 내려찍기
      const up = ease(Math.min(1, t / (P.warn - 0.2))), down = ease(Math.min(1, Math.max(0, (t - P.warn + 0.2) / 0.2)));
      const rec = ease(Math.min(1, Math.max(0, (t - P.warn - 0.5) / (P.end - P.warn - 0.5))));
      const k = up * (1 - down);
      b.arms.forEach((a) => { a.sh.rotation.x = -2.8 * k - 1.3 * down * (1 - rec); a.el.rotation.x = -0.6 * k; });
      b.torso.rotation.x = -0.25 * k + 0.45 * down * (1 - rec);
    } else if (act.k === 'sweep') { // 몸을 한쪽으로 비틀었다가 → 반대쪽으로 휩쓸기
      const wind = ease(Math.min(1, t / P.warn)), swing = ease(Math.min(1, Math.max(0, (t - P.warn) / 0.35)));
      const rec = ease(Math.min(1, Math.max(0, (t - P.warn - 0.5) / (P.end - P.warn - 0.5))));
      b.torso.rotation.y = (1.1 * wind - 2.2 * swing) * (1 - rec);
      b.arms.forEach((a) => { a.sh.rotation.z = a.k * (0.15 + 1.2 * wind * (1 - rec)); });
    } else if (act.k === 'charge') { // 웅크렸다가 → 직선으로 달림
      const crouch = ease(Math.min(1, t / P.warn)), run = t > P.warn && t < P.warn + P.run;
      b.torso.rotation.x = 0.55 * crouch * (t < P.warn + P.run ? 1 : Math.max(0, 1 - (t - P.warn - P.run) / 0.6));
      b.hips.position.y -= 0.8 * crouch * (run ? 0.3 : 1) * (t < P.warn + P.run ? 1 : 0);
      if (run) { walk += dt * 14; b.legs.forEach((l) => { l.hip.rotation.x = Math.sin(walk) * 0.9 * l.k; }); }
      b.arms.forEach((a) => { a.sh.rotation.x = 0.9 * crouch; });
    }
  }
  // 패턴 예고·닿기 (닿았는지는 내 캐릭터만 본다)
  function actStep(dt, me) {
    if (!act) return;
    const P = RAID_PATTERNS[act.k];
    act.t += dt;
    const k = Math.min(1, act.t / P.warn);
    hideWarns();
    if (act.t < P.warn) {
      if (P.shape === 'disc') warns.disc.show(act.x, act.z, 0, P.r, P.r, k);
      else if (P.shape === 'fan') warns.fan.show(act.x, act.z, act.rot, P.r, P.r, k);
      else warns.lane.show(act.x, act.z, act.rot, P.half, P.len, k);
    } else if (!act.hit) {
      act.hit = true;
      const fx = act.k === 'slam' ? act.x : act.x + Math.sin(act.rot) * 4, fz = act.k === 'slam' ? act.z : act.z + Math.cos(act.rot) * 4;
      FX.burst('stone', 26, fx, 0.4, fz, { floor: 0, spread: Math.PI, power: 2.2, ring: true });
      FX.burst('dust', 18, fx, 0.3, fz, { floor: 0, spread: Math.PI, power: 2.5, ring: true });
      if (me && !dead && raidHits(act, me.x, me.z)) {
        onAttack?.(act.x, act.z, { atk: BS.atk * P.mul, crit: BS.crit }, RAID_ID);
        if (P.push) onPush?.(act.x, act.z, P.push, null);
      }
    }
    if (act.t >= P.end) act = null;
  }

  const self = {
    root,
    kind: 'raid',
    id: RAID_ID,
    stats,
    server: true, // 서버가 움직임 (main.js syncMonsters 가 맡기기·monSync 를 하지 않는다)
    cullR: BS.height, // 화면 밖인지 볼 때 공 반지름 (거대한 몸이 발만 밖이어도 사라지지 않게)
    dying: false,
    calm: false,
    get hp() { return dead ? 0 : hp; },
    get state() { return dead ? 'dead' : 'fight'; },
    get gone() { return false; },
    get def() { return BS.def; },
    colliders() { return dead || !placed ? [] : [{ x: px, z: pz, r: BS.body }]; },
    tryHit(ax, az, hits, byMe = false, power = 10) {
      if (dead || !placed) return null;
      const d = Math.hypot(ax - px, az - pz) || 1;
      const ex = px + ((ax - px) / d) * BS.body * 0.85, ez = pz + ((az - pz) / d) * BS.body * 0.85;
      const at = hits(px, pz) ? [px, pz] : hits(ex, ez) ? [ex, ez] : null;
      if (!at) return null;
      if (!power) return { x: at[0], z: at[1], y: 4, dmg: 0 };
      return this.takeHit(at, power * defCut(BS.def));
    },
    applyHit(ax, az, dmg) {
      if (dead) return null;
      const d = Math.hypot(ax - px, az - pz) || 1;
      return this.takeHit([px + ((ax - px) / d) * BS.body * 0.85, pz + ((az - pz) / d) * BS.body * 0.85], dmg);
    },
    // 체력은 서버가 정한다: 여기서는 바로 깎아 보여 주기만 (0.2초 뒤 서버 값으로 맞춰짐). 쓰러뜨림도 서버가 알린다 (dead 는 늘 false)
    takeHit(at, dmg) {
      hp = Math.max(1, hp - dmg);
      return { x: at[0], z: at[1], y: 4, dmg, kind: 'raid', lv: BS.lv, id: RAID_ID, dead: false };
    },
    burnHit(dmg) { return dead || !(dmg > 0) ? null : this.takeHit([px, pz], dmg); },
    burn(sec) { if (sec > 0 && !dead) burnUntil = Math.max(burnUntil, performance.now() + sec * 1000); },
    get burning() { return performance.now() < burnUntil && !dead; },
    get burnLeft() { return Math.max(0, (burnUntil - performance.now()) / 1000); },
    freeze() {},
    get frozen() { return false; },
    owned: false,
    setOwned() {},
    syncOut() { return null; },
    syncIn() {},
    // 서버 'raid': 자리·방향·체력
    setState(x, z, r, h, max) {
      tx = x; tz = z; trot = r;
      if (!placed) { px = x; pz = z; rot = r; placed = true; }
      hp = h;
      stats.hp = max;
      if (h > 0 && dead) { dead = false; deadT = 0; }
      else if (h <= 0 && !dead) this.kill(); // raidKill 을 놓쳤어도
    },
    // 서버 'raidAct': 패턴 시작 (ms: 이미 지난 시간, 늦게 들어온 화면)
    act(k, x, z, r, ms = 0) {
      if (!RAID_PATTERNS[k] || dead) return;
      act = { k, x, z, rot: r, t: ms / 1000, hit: false };
      if (ms > RAID_PATTERNS[k].warn * 1000) act.hit = true; // 이미 닿은 뒤에 들어옴
      rot = trot = r;
    },
    kill() { dead = true; deadT = 0; act = null; hideWarns(); hp = 0; },
    update(dt, me) {
      const ox = px, oz = pz;
      const f = Math.min(1, dt * 8);
      px += (tx - px) * f;
      pz += (tz - pz) * f;
      rot += wrap(trot - rot) * Math.min(1, dt * 6);
      if (dead) deadT += dt;
      actStep(dt, me);
      pose(dt, !act && Math.hypot(px - ox, pz - oz) > dt * 0.8);
      root.position.set(px, 0, pz);
      root.rotation.y = rot;
    },
    setShown(on) { root.visible = !!on; if (!on) hideWarns(); },
    dispose() {
      root.removeFromParent();
      for (const w of Object.values(warns)) for (const m of w.meshes) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
    },
  };
  return self;
}
