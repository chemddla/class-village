// 깊은 숲 몬스터 고유 스킬 실행 (수치는 shared/monskill.js · 설계는 docs/숲_사냥터_설계.md 10장)
// plaza-monsters.js 가 몬스터마다 하나 만들고, 맡은 화면이 쓰기로 정하면(start) 겨눈 자리를 다른 화면에 보낸다. 모든 화면이 같은 순서로 틀고(step),
// 닿았는지는 화면마다 제 캐릭터(me)로 본다 (보통 공격·숲 보스와 같음). 예고 판은 처음 쓸 때 만든다 (숲 몬스터 106마리가 미리 들고 있지 않게)
// 동작은 몬스터에 이미 있는 것(attack·curl·spore·croak·glow·clack·howl)을 빠르기만 바꿔 쓴다. 부엉이만 날기(soar)를 더했다
import { MON_SKILLS, SKILL_START, SKILL_JITTER, SKILL_ELITE_COOL } from '../../../shared/monskill.js';
import { warning } from './groundmark.js';
import { FX } from '../fx.js';

const PI = Math.PI;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const sm = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const STRIKE = 0.47; // 몬스터 attack 동작에서 닿는 순간 (plaza-monsters STRIKE_AT)

// M: 몬스터 쪽 손잡이 — x·z·heading(읽고 씀) · bodyR · stats · go(x, z) 막히면 미끄러지며 옮김 · play(동작) · setRate(동작 빠르기) · setAir(m)
//   · hurt(배수, 치명 배수) 내 캐릭터가 맞음 · slow(초, 알림) · push(x, z, m) 그 자리에서 바깥으로 밀림(음수면 끌려옴) · gy(x, z) 땅 높이 · attackNow() 보통 공격 쿨다운 없앰
//   · mate() 함께 다니는 짝 (늑대: 짝의 callMate 를 가진 것, 없으면 null) · elite
export function createSkill(scene, kind, M) {
  const SK = MON_SKILLS[kind];
  if (!SK) return null;
  const marks = {};
  const mark = (key, shape, opts) => {
    if (!marks[key]) { marks[key] = warning(shape, opts); for (const m of marks[key].meshes) scene.add(m); }
    return marks[key];
  };
  const hideAll = () => { for (const w of Object.values(marks)) w.hide(); };
  let cur = null; // 쓰는 중: { t, W, tx, tz, a, spots, hit, ... }
  let cool = SKILL_START;
  let cloud = null; // 포자 구름 { x, z, left, tick, puff }
  let dim = 0; // 반딧불이: 빛이 꺼져 회피 0 인 남은 시간
  const eva0 = M.stats.eva;
  const coolOf = (solo) => ((solo ? SK.soloCool : SK.cool) ?? SK.cool) * (M.elite ? SKILL_ELITE_COOL : 1) + (Math.random() * 2 - 1) * SKILL_JITTER;
  const toward = (x, z) => Math.atan2(x - M.x, z - M.z);
  const fxAt = (k, n, x, z, o = {}) => { const gy = M.gy(x, z); FX.burst(k, n, x, gy + 0.15, z, { floor: gy, power: 0.8, ...o }); };
  const ring = (k, n, r) => { for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; fxAt(k, 2, M.x + Math.sin(a) * r, M.z + Math.cos(a) * r, { dir: [Math.sin(a), Math.cos(a)], spread: 0.6 }); } };
  // 직선 띠 안인지 (가운데 x0,z0 에서 a 쪽으로 len, 반폭 hw · 0.3m 여유)
  const inLane = (me, x0, z0, a, len, hw) => {
    const dx = me.x - x0, dz = me.z - z0;
    const along = dx * Math.sin(a) + dz * Math.cos(a), side = dx * Math.cos(a) - dz * Math.sin(a);
    return along > -0.3 && along < len + 0.3 && Math.abs(side) < hw + 0.3;
  };

  function begin(tx, tz, mateDelay = 0) {
    const a = toward(tx, tz);
    cur = { t: 0, W: SK.warn + mateDelay, tx, tz, a, hit: false, side: Math.random() < 0.5 ? 1 : -1 };
    cool = coolOf(kind === 'neukdae' && !M.mate());
    M.heading = a;
    if (kind === 'dotori') {
      const px = Math.cos(a), pz = -Math.sin(a); // 겨눈 쪽에 수직 (가로로 늘어섬)
      cur.spots = [-1, 0, 1].slice(0, SK.n).map((k) => ({ x: tx + px * SK.gap * k, z: tz + pz * SK.gap * k }));
      M.play('attack'); M.setRate(STRIKE / SK.warn);
    } else if (kind === 'gosum') { M.play('curl'); M.setRate(3.0 / SK.warn); }
    else if (kind === 'beoseot') { M.play('spore'); M.setRate(2.4 / (SK.warn + 0.4)); }
    else if (kind === 'ikki') { cur.x0 = M.x; cur.z0 = M.z; M.play('attack'); M.setRate(STRIKE / SK.warn); }
    else if (kind === 'gaeguri') { cur.x0 = M.x; cur.z0 = M.z; M.play('croak'); M.setRate(1.6); }
    else if (kind === 'bueong') { cur.W = SK.follow + SK.warn; M.play('soar'); M.setRate(1); }
    else if (kind === 'bandi') { M.play('glow'); M.setRate(2.4 / (SK.warn + 0.2)); }
    else if (kind === 'saseum') { M.play('clack'); M.setRate(2.2 / (SK.warn + 0.3)); }
    else if (kind === 'neukdae') {
      cur.x0 = M.x; cur.z0 = M.z;
      if (mateDelay) { M.play('angry'); M.setRate(1.1 / cur.W); } else { M.play('howl'); M.setRate(1.6); }
    }
  }

  function end() {
    cur = null;
    hideAll(); // 포자 구름은 tick 이 매 장면 다시 그린다
    M.setRate(1);
    M.setAir(0);
  }

  // 내 캐릭터가 맞았는지·효과 (닿는 순간 한 번)
  function strike(me) {
    const d = me ? Math.hypot(me.x - M.x, me.z - M.z) : Infinity;
    if (kind === 'dotori') {
      for (const s of cur.spots) fxAt('wood', 6, s.x, s.z);
      if (me && cur.spots.some((s) => Math.hypot(me.x - s.x, me.z - s.z) < SK.r + 0.2)) M.hurt(SK.mul);
    } else if (kind === 'gosum') {
      ring('stone', 12, SK.r * 0.7);
      if (d < SK.r + 0.2) M.hurt(SK.mul);
    } else if (kind === 'beoseot') {
      ring('dust', 12, SK.r * 0.7);
      if (d < SK.r + 0.2) M.hurt(SK.mul);
      cloud = { x: M.x, z: M.z, left: SK.cloud, tick: 1, puff: 0 };
    } else if (kind === 'ikki') {
      for (let k = 1; k <= 5; k++) fxAt('dust', 2, cur.x0 + Math.sin(cur.a) * SK.len * k / 5, cur.z0 + Math.cos(cur.a) * SK.len * k / 5);
      if (me && inLane(me, cur.x0, cur.z0, cur.a, SK.len, SK.halfW)) M.hurt(SK.mul);
    } else if (kind === 'gaeguri') {
      M.play('idle'); M.setRate(1); // 혀는 분홍 띠로 (덮치기 동작은 끝난 뒤 보통 공격으로)
      if (me && inLane(me, cur.x0, cur.z0, cur.a, SK.len, SK.halfW)) {
        M.hurt(SK.mul);
        const pull = d - M.bodyR - SK.pullTo;
        if (pull > 0.2) M.push(me.x + (me.x - M.x) / d, me.z + (me.z - M.z) / d, -pull, '🐸 혓바닥에 끌려가요!'); // 개구리 쪽으로
        M.attackNow(); // 끌려오면 바로 덮치기
      }
    } else if (kind === 'bueong') {
      fxAt('leaf', 8, M.x, M.z, { ring: true });
      if (d < SK.r + 0.2) M.hurt(SK.mul, SK.critMul);
    } else if (kind === 'bandi') {
      ring('star', 14, (SK.inner + SK.r) / 2);
      if (d > SK.inner - 0.1 && d < SK.r + 0.2) { M.hurt(SK.mul); M.slow(SK.slow, '⚡ 찌릿찌릿! 잠깐 저려요'); }
      dim = SK.dim;
      M.stats.eva = 0;
    } else if (kind === 'saseum') {
      M.play('attack'); M.setRate(1);
      const ang = Math.abs(wrap(toward(me?.x ?? 0, me?.z ?? 0) - M.heading));
      if (me && ang < SK.half + 0.1 && d < SK.r + 0.3) {
        M.hurt(SK.mul);
        const s = cur.side, px = Math.cos(M.heading) * s, pz = -Math.sin(M.heading) * s; // 옆으로 휙
        M.push(me.x - px, me.z - pz, SK.toss, '🪲 집게에 집혀 휙 던져졌어요!');
      }
    }
  }

  return {
    get active() { return !!cur; },
    get air() { return kind === 'bueong' && !!cur; },
    // 싸우는 중이면 쿨다운이 줄고, 아니면 다음 싸움을 위해 SKILL_START 로 돌려 둔다
    tick(dt, fighting) {
      if (!cur) cool = fighting ? cool - dt : Math.max(cool, SKILL_START);
      if (dim > 0 && (dim -= dt) <= 0) M.stats.eva = eva0;
      if (cloud) {
        const c = cloud;
        c.left -= dt;
        const w = mark('cloud', 'disc', { color: '#cdbfe6', wob: 0.12 });
        if (c.left <= 0) { w.hide(); cloud = null; } else w.show(c.x, c.z, 0, SK.r, SK.r, Math.min(1, c.left / 0.6));
        if ((c.puff -= dt) <= 0 && cloud) { c.puff = 0.35; const a = Math.random() * PI * 2, r = Math.random() * SK.r * 0.8; fxAt('dust', 2, c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, { power: 0.4 }); }
      }
    },
    // 포자 구름 속에 있으면 1초마다 (내 캐릭터)
    cloudStep(dt, me) {
      if (!cloud || !me) return;
      if (Math.hypot(me.x - cloud.x, me.z - cloud.z) > SK.r) { cloud.tick = Math.min(cloud.tick, 0.3); return; }
      if ((cloud.tick -= dt) <= 0) { cloud.tick = 1; M.hurt(SK.tick); M.slow(SK.slow, '🍄 지우개 포자 구름! 잠깐 느려져요'); }
    },
    // 쓸 때인지 (맡은 화면이 쫓는 중에 묻는다) · near: 상대까지 거리 · hpK: 남은 체력 비율
    ready(near, hpK) {
      if (cur || cool > 0) return false;
      if (SK.hpBelow && hpK > SK.hpBelow) return false;
      if (SK.range?.length) return near >= SK.range[0] && near <= SK.range[1];
      return near <= (SK.range ?? 2.5);
    },
    begin,
    // 짝이 몰이를 시작함 (이 늑대도 mate 초 늦게 같은 자리로 달려듦)
    callMate(tx, tz) { if (!cur) begin(tx, tz, SK.mate); },
    // 쓰는 중 한 장면: me 내 캐릭터 (맞았는지 볼 때) · foe 상대 (부엉이 그림자가 따라감) · hold 움찔로 예고가 멈춤
    step(dt, me, foe, hold = false) {
      if (!cur) return;
      const c = cur;
      if (!(hold && c.t < c.W)) c.t += dt;
      const W = c.W, k = c.t / W;
      if (kind === 'dotori') {
        for (let i = 0; i < c.spots.length; i++) if (c.t < W) mark(`s${i}`, 'disc').show(c.spots[i].x, c.spots[i].z, 0, SK.r, SK.r, k);
        if (c.t >= W && !c.hit) { c.hit = true; hideAll(); M.setRate(1); strike(me); }
        if (c.t >= W + 0.6) end();
      } else if (kind === 'gosum' || kind === 'beoseot') {
        if (c.t < W) mark('d', 'disc').show(M.x, M.z, 0, SK.r, SK.r, k);
        if (kind === 'beoseot') M.setAir(c.t < W ? Math.sin(Math.min(1, c.t / W) * PI) * 0.6 : 0); // 폴짝 뛰었다 쿵
        if (c.t >= W && !c.hit) { c.hit = true; hideAll(); M.setRate(1); M.play('idle'); strike(me); }
        if (c.t >= W + 0.4) end();
      } else if (kind === 'ikki' || kind === 'gaeguri') {
        M.heading = c.a;
        if (c.t < W) mark('l', 'lane').show(c.x0, c.z0, c.a, SK.halfW, SK.len, k);
        if (c.t >= W && !c.hit) {
          c.hit = true; hideAll(); M.setRate(1); strike(me);
          if (kind === 'gaeguri') c.tongue = 0;
        }
        if (c.tongue != null) { // 분홍 혀가 쭉 나갔다 들어옴
          c.tongue += dt;
          const tk = Math.sin(Math.min(1, c.tongue / 0.3) * PI);
          if (tk > 0.01) mark('tongue', 'lane', { color: '#ff7aa8' }).show(M.x, M.z, c.a, 0.12, SK.len * tk, 1); else marks.tongue?.hide();
        }
        if (c.t >= W + (kind === 'ikki' ? SK.stuck : 0.35)) end();
      } else if (kind === 'bueong') {
        const F = SK.follow;
        if (c.t < F && foe) { c.tx = foe.x; c.tz = foe.z; } // 그림자가 따라다님 → 멈춤
        if (c.t < W) {
          M.setAir(SK.high * sm(c.t / 0.4));
          const dx = c.tx - M.x, dz = c.tz - M.z, dd = Math.hypot(dx, dz);
          if (dd > 0.05) { const s = Math.min(dd, 3.2 * dt); M.go(M.x + (dx / dd) * s, M.z + (dz / dd) * s); M.heading = Math.atan2(dx, dz); }
          mark('d', 'disc').show(c.tx, c.tz, 0, SK.r, SK.r, c.t < F ? 0.35 : 0.35 + 0.65 * (c.t - F) / SK.warn);
          if (c.t >= W - STRIKE && !c.dive) { c.dive = true; M.play('attack'); }
          if (c.dive) M.setAir(SK.high * Math.max(0, (W - c.t) / STRIKE));
        }
        if (c.t >= W && !c.hit) { c.hit = true; hideAll(); M.setAir(0); M.go(c.tx, c.tz); strike(me); }
        if (c.hit && c.t >= W + 0.3 && !c.dizzy) { c.dizzy = true; M.play('idle'); }
        if (c.dizzy && Math.floor(c.t * 3) !== Math.floor((c.t - dt) * 3)) { const gy = M.gy(M.x, M.z); FX.burst('star', 3, M.x, gy + 0.9, M.z, { floor: gy, power: 0.4 }); }
        if (c.t >= W + SK.dizzy) end();
      } else if (kind === 'bandi') {
        if (c.t < W) mark('r', 'ring', { inner: SK.inner / SK.r }).show(M.x, M.z, 0, SK.r, SK.r, k);
        if (c.t >= W && !c.hit) { c.hit = true; hideAll(); M.setRate(1); M.play('idle'); strike(me); }
        if (c.t >= W + 0.3) end();
      } else if (kind === 'saseum') {
        if (c.t < W) { M.heading = c.a; mark('f', 'fan', { half: SK.half }).show(M.x, M.z, c.a, SK.r, SK.r, k); }
        if (c.t >= W && !c.hit) { c.hit = true; hideAll(); strike(me); }
        if (c.t >= W + 0.9) end();
      } else if (kind === 'neukdae') {
        M.heading = c.a;
        if (c.t < W) mark('l', 'lane').show(c.x0, c.z0, c.a, SK.halfW, SK.len, Math.max(0, (c.t - (W - SK.warn)) / SK.warn) || 0.01);
        if (c.t >= W && c.t < W + SK.run) { // 쏜살같이 달려듦 (막히면 멈춤)
          if (!c.run) { c.run = true; hideAll(); M.play('walk'); M.setRate(4); }
          const s = (SK.len / SK.run) * dt;
          M.go(M.x + Math.sin(c.a) * s, M.z + Math.cos(c.a) * s);
          if (Math.floor(c.t * 20) !== Math.floor((c.t - dt) * 20)) fxAt('dust', 2, M.x, M.z, { dir: [-Math.sin(c.a), -Math.cos(c.a)], spread: 0.6 });
          if (me && !c.hit && Math.hypot(me.x - M.x, me.z - M.z) < M.bodyR + 0.6) { c.hit = true; M.hurt(SK.mul); }
        }
        if (c.t >= W + SK.run && !c.pant) { c.pant = true; M.play('idle'); M.setRate(1); }
        if (c.t >= W + SK.run + SK.pant) end();
      }
    },
    // 맞을 때 피해 배수 (내 캐릭터가 때린 것만: 받은 피해는 이미 곱해져 온다) · 고슴도치 가시에 찔림
    hurtMul(ax, az, byMe) {
      if (!cur || cur.t >= cur.W) return 1;
      if (kind === 'gosum') {
        if (byMe && Math.hypot(ax - M.x, az - M.z) < SK.thornR) M.hurt(SK.thorn);
        return SK.guard;
      }
      if (kind === 'saseum' && Math.abs(wrap(toward(ax, az) - M.heading)) > PI - SK.backArc) return SK.back;
      return 1;
    },
    // 쓰러지거나 사라짐: 하던 것을 멈추고 판을 치움 (구름은 남는다)
    cancel() { if (cur) end(); },
    dispose() {
      M.stats.eva = eva0;
      for (const w of Object.values(marks)) for (const m of w.meshes) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
    },
  };
}
