// 몬스터 러시의 고양이 용병 (화면): 야영지에서 학생들과 함께 싸우는 용병 한 마리 (규칙은 shared/rush.js RUSH_MERC · 서버는 server/rush.js)
// 사냥터의 동료 용병(client/src/mercs.js)과 다른 점: 학생이 때리지 않은 몬스터도 가장 가까운 것부터 친다 · 다치지 않고 몬스터가 노리지 않는다 · 직업 스킬은 안 쓴다
// 화면마다 제 고양이를 움직이고, 한 대가 들어가는 순간 서버에 알린다('rushAid'). 서버가 간격을 지켜 모두에게 피해를 전한다 (monHit 의 'merc:번호:보낸 학생')
// 멀리서 쏘는 용병(표창·활·장궁·전격·얼음책·불꽃 지팡이·하프)은 떨어져 서서 쏜다: 날아가는 시간만큼 늦게 맞는다 (사냥터 용병과 같은 값)
import * as THREE from 'three';
import { MERCS } from '../../shared/mercs.js';
import { ANIM, TOOLS, JOB2, ARROW, BOLT, isBlocked, toCm } from '../../shared/world.js';
import { RUSH_MERC, rushArrive } from '../../shared/rush.js';
import { makeCatSteps, HUNT } from './cat-npcs.js';
import { updateCatBody } from './villager/animal-head.js';
import { MERC_COATS, buildMercWear, armMerc } from './villager/merc-wear.js';
import { GREAT_SLASH } from './villager/great-actions.js';
import { STAFF } from './villager/staff-actions.js';
import { STRUM } from './villager/harp-actions.js';
import { ZAP_OUT } from './villager/storm-actions.js';
import { MACE } from './villager/mace-actions.js';
import { mercName } from './mercs.js';

// 무기마다 휘두르는 동작 (mercs.js OWN 과 같은 값) · reach 이만큼(m) 떨어져 친다 · at 맞는 순간 (초) · fly 날아가는 빠르기 (m/초) · aim 쏘기 전 겨누는 동작과 시간 · hold 지지는 시간
const OWN = {
  greatSword: { steps: [ANIM.GREAT_SLASH, ANIM.GREAT_SLASH2, ANIM.GREAT_SLASH3], reach: 1.3, at: GREAT_SLASH.dur * GREAT_SLASH.hit },
  knightSword: HUNT.woodSword,
  twinSword: { steps: [ANIM.TWIN1, ANIM.TWIN2, ANIM.TWIN3], reach: 1.1, at: 0.226 },
  crossStaff: { steps: [ANIM.STAFF_SWING1, ANIM.STAFF_SWING2, ANIM.STAFF_SWING3], reach: 1.1, at: STAFF[0].hit },
  shuriken: { steps: [ANIM.STAR1, ANIM.STAR2, ANIM.STAR3], reach: 4.5, at: 0.16, fly: JOB2.ninja.speed },
  huntBow: { aim: [ANIM.BOW_AIM, 0.9], steps: [ANIM.BOW_SHOT], reach: 6, at: 0.01, fly: ARROW.speed },
  stormBand: { steps: [ANIM.STORM_ZAP], reach: 4, at: ZAP_OUT + 0.1, hold: 1.1 },
  frostBook: { steps: [ANIM.STAFF_CAST], reach: 5, at: 0.72, fly: BOLT.speed },
  flameStaff: { steps: [ANIM.STAFF_CAST], reach: 5, at: 0.72, fly: BOLT.speed },
  woodHarp: { steps: [ANIM.HARP_STRUM1, ANIM.HARP_STRUM2, ANIM.HARP_STRUM3], reach: 4, at: STRUM.hit, fly: JOB2.bard.wave.speed },
  longBow: { aim: [ANIM.BOW_AIM, JOB2.long.draw + 0.05], steps: [ANIM.BOW_SHOT], reach: 8, at: 0.01, fly: JOB2.long.speed },
  woodMace: { steps: [ANIM.MACE1, ANIM.MACE2, ANIM.MACE3], reach: 1.2, at: MACE.map((m) => m.hit / 0.85) }, // 타마다 맞는 때가 다르다 (0.85: character.js MACE_RATE)
};
const SAY = { come: ['함께 막아 보자냥!', '야영지는 내가 지킨다냥!', '뒤는 맡겨라냥!'], boss: ['큰 놈이 왔다냥!', '정신 바짝 차려라냥!'] };
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// env: { scene, send, warm(root) 그림 미리 준비, puff(x, z) 연기, monsters() 야영지 몬스터, alive(m), girth(m) 몸 반지름 }
export function createRushMerc(env) {
  const cats = []; // 만든 용병들 { i, char, holder … }: 그리기·막힘은 main.js 가 다른 고양이와 함께 챙긴다 (CAT_LISTS)
  const making = new Map(); // 용병 번호 → 만드는 중인 것
  function* make(i) {
    const def = MERCS[i];
    const char = yield* makeCatSteps({ name: mercName(i), coat: MERC_COATS[def.id], size: def.size, dress: (rig) => buildMercWear(rig, def.id) });
    yield;
    armMerc(char, def.id, TOOLS.indexOf(def.tool));
    yield;
    let ready = false;
    env.warm(char.root).finally(() => { ready = true; });
    while (!ready) yield 'wait';
    const holder = new THREE.Group();
    holder.add(char.root);
    holder.visible = false;
    env.scene.add(holder);
    cats.push({ i, def, char, holder, k: -1, step: 0, cool: 0, hitT: 0, holdT: 0, target: null, lag: 0, follow: false });
  }
  function walk(cat, x, z, stop, speed, dt) {
    const { char } = cat, dx = x - char.x, dz = z - char.z, d = Math.hypot(dx, dz);
    if (d <= stop + 0.05) return true;
    const s = Math.min(speed * dt, d - stop), to = Math.atan2(dx, dz);
    const rot = [0, 0.7, -0.7, 1.3, -1.3].map((a) => to + a).find((a) => !isBlocked(char.x + Math.sin(a) * s, char.z + Math.cos(a) * s, 0.3)); // 천막·바리케이드는 비스듬히 비켜 간다
    if (rot === undefined) { char.targetRot = to; char.setAnim(ANIM.IDLE); return false; }
    char.setPose(char.x + Math.sin(rot) * s, char.z + Math.cos(rot) * s, rot);
    char.setAnim(speed >= 3.6 ? ANIM.RUN : ANIM.WALK);
    return false;
  }
  // 쏘는 길에 천막·바리케이드가 없나 (있으면 더 다가간다)
  function clear(a, x, z) {
    const d = Math.hypot(x - a.x, z - a.z);
    for (let t = 0.5; t < d - 0.6; t += 0.4) if (isBlocked(a.x + (x - a.x) * t / d, a.z + (z - a.z) * t / d, 0.1)) return false;
    return true;
  }
  function strike(cat, H) {
    const { char } = cat, at = cat.target.root.position, d = Math.hypot(at.x - char.x, at.z - char.z);
    char.targetRot = Math.atan2(at.x - char.x, at.z - char.z);
    const k = cat.step++ % H.steps.length;
    cat.hitT = (H.at[k] ?? H.at) + (H.fly ? Math.max(0, d - 0.9) / H.fly : 0);
    cat.holdT = H.hold ?? 0;
    char.setAnim(H.steps[k]);
  }
  function act(cat, me, fight, dt) {
    const { char } = cat, H = OWN[cat.def.tool];
    cat.cool -= dt;
    if (cat.hitT > 0 && (cat.hitT -= dt) <= 0 && cat.target && env.alive(cat.target)) env.send('rushAid', [cat.target.id, toCm(char.x), toCm(char.z)]);
    if (cat.holdT > 0) { // 겨누거나 지지는 중: 몬스터를 따라 본다
      const live = cat.target && env.alive(cat.target), at = cat.target?.root.position;
      if (live) char.targetRot = Math.atan2(at.x - char.x, at.z - char.z);
      if ((cat.holdT -= dt) > 0 && live) return;
      cat.holdT = 0;
      if (live && char.anim === H.aim?.[0]) { strike(cat, H); return; }
      char.actLeft = 0; char.setAnim(ANIM.IDLE); // 지지던 것을 멈춘다 (스스로 끝나지 않는 동작)
    }
    if (char.actLeft > 0) return; // 휘두르는 중
    let m = null, bd = Infinity;
    if (fight) for (const o of env.monsters()) {
      if (!env.alive(o)) continue;
      const d = Math.hypot(o.root.position.x - char.x, o.root.position.z - char.z);
      if (d < bd) { bd = d; m = o; }
    }
    if (m) {
      const at = m.root.position;
      if (walk(cat, at.x, at.z, (H.reach > 2 && !clear(char, at.x, at.z) ? 1.5 : H.reach) + Math.max(0, env.girth(m) - 0.35), bd > 6 ? 6.5 : 4.6, dt)) {
        char.targetRot = Math.atan2(at.x - char.x, at.z - char.z);
        if (cat.cool > 0) { char.setAnim(ANIM.IDLE); return; }
        cat.target = m;
        cat.cool = RUSH_MERC.gap / 1000;
        if (H.aim) { char.setAnim(H.aim[0]); cat.holdT = H.aim[1]; } else strike(cat, H);
      }
      return;
    }
    // 몬스터가 없으면 내 곁으로: 가까우면 서 있고, 멀어지면 옆자리까지 뛴다
    const a = me.targetRot + Math.PI - 0.9, sx = me.x + Math.sin(a) * 1.4, sz = me.z + Math.cos(a) * 1.4, away = Math.hypot(me.x - char.x, me.z - char.z);
    if (away < 2.6 && !cat.follow) { char.targetRot = me.targetRot; char.setAnim(ANIM.IDLE); return; }
    cat.follow = !walk(cat, sx, sz, 0.15, away > 5 ? 6.5 : 4.6, dt);
  }
  let slow = 0;
  return {
    cats,
    // 매 장면: i 함께 온 용병 번호 (-1 없음) · k 야영지 자리 (-1 야영지 밖) · fight 싸우는 중 · boss 보스 라운드인지
    update(dt, { i = -1, k = -1, me = null, fight = false, boss = false } = {}) {
      const want = k >= 0 && me && OWN[MERCS[i]?.tool] ? i : -1;
      let cur = null;
      for (const cat of cats) {
        if (cat.i === want) { cur = cat; continue; }
        if (cat.holder.visible) { env.puff(cat.char.x, cat.char.z); cat.holder.visible = false; cat.k = -1; } // 판이 끝났거나 내가 나감: 연기와 함께 돌아간다
      }
      if (want < 0) return;
      if (!cur) { // 장면마다 한 조각씩 (한 장면에 4ms 까지만)
        if (!making.has(want)) making.set(want, make(want));
        const g = making.get(want), t0 = performance.now();
        for (let r = {}; !r.done && r.value !== 'wait' && performance.now() - t0 < 4;) { r = g.next(); if (r.done) making.delete(want); }
        return;
      }
      const { char } = cur;
      if (cur.k !== k || !cur.holder.visible) { // 막 왔다: 쉼터 곁에 연기와 함께
        const at = rushArrive(k);
        char.setPose(at.x + 1.6, at.z + 1.6, Math.PI / 2);
        env.puff(char.x, char.z);
        Object.assign(cur, { k, cool: 1, hitT: 0, holdT: 0, target: null, boss: false });
        cur.holder.visible = true;
        char.say(pick(SAY.come), 4);
      }
      if (boss && !cur.boss) char.say(pick(SAY.boss), 4);
      cur.boss = boss;
      act(cur, me, fight, dt);
      cur.lag += dt;
      if (slow++ % (char.animEvery ?? 1)) return;
      const step = Math.min(cur.lag, 0.25);
      cur.lag = 0;
      if (char.resting) char.rest(step); else { char.update(step); updateCatBody(char.villager.rig, char.time, false); }
    },
  };
}
