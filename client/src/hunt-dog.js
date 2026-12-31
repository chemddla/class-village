// 사냥꾼 사냥개 움직임 (docs/2차_전직_사냥꾼_설계.md 3장)
// 내 개: 내 화면이 정한다. 따라가기 · 앉기 · 표적(내 화살이 마지막으로 맞힌 몬스터) 쫓아가 물기 · 돌아오기 · 멀면 순간 이동
//   0.1초마다(바뀌었을 때, 그대로면 BEAT 초마다) send('dogSync', [x cm, z cm, 방향 byte, 동작, 체력 %]) 로 친구 화면에 알린다
// 친구 개: dogSync 로 받은 자리로 부드럽게 따라간다 (고양이 NPC follow 와 같은 꼴)
// 무는 피해는 main.js 가 계산한다 (bite 콜백: 화살과 같은 길로 몬스터를 맞히고 monHit 으로 알림)
import { ei } from './emoji-icons.js';
import * as THREE from 'three';
import { createDog, COATS, DOG_BITE_AT } from './dog.js';
import { makeLabel } from './label.js';
import { curveDrop, blobGeometry } from './materials.js';
import { JOB2, DOG_NAME, resolveMove, RUN_SPEED, toCm, fromCm, angleToByte, byteToAngle, SKILLS } from '../../shared/world.js';
import { ICO } from './icons.js';

const D = JOB2.hunt.dog;
// 야성 해방 (SKILLS.dogCall): 주인(Character)의 dogUntil(ms) 까지 개가 커지고 세진다. 친구 화면도 시전 동작(main.js hitFx)에서 붙인다
const CALM = { size: 1, bite: 1, aspd: 1, move: 1 };
export const dogUp = (owner) => ((owner?.dogUntil ?? 0) > performance.now() ? SKILLS.dogCall : CALM);
const SCALE = 5.6; // 시안 크기 → 마을 (늑대 6.4 보다 조금 작게: 주민 허리쯤)
const OUTLINE_SCALE = 0.65;
const ANIMS = ['idle', 'walk', 'run', 'sit', 'bite', 'hit', 'down', 'up']; // dogSync 동작 번호
const SEND_EVERY = 0.1;
const SIDE = [-0.9, -1.0]; // 처음 나올 때 자리: 내 오른쪽(-x) 0.9m · 뒤 1.0m
// 따라가기: 정해진 자리 없이, 나와 NEAR m 안이면 그 자리에서 쉬고 FAR m 넘게 멀어지면 내 쪽으로 NEAR 까지 다가온다 (개가 있던 쪽 그대로)
const NEAR = 1.4, FAR = 2.4;
const TROT = 1.2; // 이보다 빠르면 콩콩 뛰는 걸음 (다리가 짧아 사람 걷는 빠르기만 돼도 걸음으로는 못 따라감). 한번 뛰면 TROT_OFF 아래로 느려져야 다시 걸음 (왔다 갔다 하지 않게)
const TROT_OFF = 0.9;
const STALE = 2.5; // 친구 개 소식이 이만큼 끊기면 치운다 (초)
const BEAT = 1; // 가만히 있어도 이만큼마다 한 번은 알린다 (초): 안 알리면 친구 화면에서 멈춘 개가 치워진다
const LABEL_Y = 0.95;
const PI_2 = Math.PI / 2;
const ACCEL = 13, BRAKE = 20; // 출발할 때 빨라지는 정도 · 멈출 때 느려지는 정도 (초당 m/s): 툭 튀어 나가거나 뚝 서지 않게
const TURN_AT = 0.75, TURN_DONE = 0.12; // 쉴 때 이만큼(라디안) 넘게 비껴 있어야 몸을 돌리고, 그 안이면 고개만 돌려 바라봄
const LOOK_MAX = 0.85, LOOK_FAR = 6; // 고개를 돌리는 한계 · 이보다 먼 것은 쳐다보지 않음 (m)

// 털색: 주인이 고른 것 (플레이어 dg, shared/world.js dogCoat)
// 발밑 그림자 (몬스터 그림자와 같은 꼴): 개와 함께 돌고, 앞뒤로 긴 몸에 맞게 조금 길쭉하게
const SHADOW_MAT = new THREE.MeshBasicMaterial({ color: 0x2a3b1a, transparent: true, opacity: 0.24, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
function makeDogView(scene, coat, name) {
  const g = new THREE.Group();
  const shadow = new THREE.Mesh(blobGeometry, SHADOW_MAT);
  shadow.position.y = 0.004;
  shadow.scale.set(0.62, 1, 0.9);
  shadow.renderOrder = 1;
  g.add(shadow);
  const dog = createDog({ coat, outlineScale: OUTLINE_SCALE });
  dog.root.scale.setScalar(SCALE);
  g.add(dog.root);
  const label = makeLabel(name, { size: 0.6 });
  label.position.y = LABEL_Y;
  g.add(label);
  scene.add(g);
  return { g, dog, label, shadow, anim: 'idle', coat, k: 1 };
}
// 크기를 부드럽게 바꾼다 (야성 해방: 0.3초쯤에 부풀고, 끝나면 도로 줄어든다)
function grow(v, size, dt) {
  if (Math.abs(size - v.k) < 1e-3) return;
  v.k += (size - v.k) * Math.min(1, dt * 9);
  v.dog.root.scale.setScalar(SCALE * v.k);
  v.shadow.scale.set(0.62 * v.k, 1, 0.9 * v.k);
  v.label.position.y = LABEL_Y * v.k;
}
const play = (v, anim) => { if (v.anim !== anim) { v.anim = anim; v.dog.play(anim); } };
const angleTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// 고개를 돌려 (tx, tz) 의 높이 h 를 바라봄 (o: 개 자리·방향)
function gaze(v, o, tx, tz, h) {
  const d = Math.hypot(tx - o.x, tz - o.z), yaw = angleTo(o.rot, Math.atan2(tx - o.x, tz - o.z));
  if (d > LOOK_FAR || d < 0.2 || Math.abs(yaw) > 2) v.dog.setLook(); // 멀거나 등 뒤: 제멋대로 두리번
  else v.dog.setLook(Math.max(-LOOK_MAX, Math.min(LOOK_MAX, yaw)), -Math.min(0.4, Math.max(0, Math.atan2(h - 0.5, d))));
}

// ctx (매 장면 update 에 넘김): me (내 캐릭터) · active (사냥 활을 들었고 패시브를 켜서 개가 나올 곳) · name·coat (개 이름·털색) · move (주인 이동 속도 배수: 개도 같이 빨라짐)
//   monsters (지금 맵 몬스터들) · bite(mon, x, z, dogX, dogZ) → 물기 피해 (main.js) · charOf(sid) 친구 캐릭터 · nameOf·coatOf(sid) 친구 개 이름·털색
export function createHuntDogs(scene, { send, ground = () => 0 }) {
  const place = (v, x, z, rot) => { v.g.position.set(x, -curveDrop(x, z) + ground(x, z), z); v.g.rotation.y = rot; };
  // 표적 표시 (내 화면에만): 표적 몬스터 머리 위
  const mark = makeLabel('🐾', { size: 0.9 });
  mark.visible = false;
  scene.add(mark);
  let mine = null; // { v, x, z, rot, mode, target, biteCd, biting, still, sendT, last }
  const others = new Map(); // sid → { v, x, z, rot, tx, tz, trot, at }

  // 표적 몬스터 안의 개체 자리: 지난번 자리와 가장 가까운 것 (한 몬스터 묶음에 여럿이 있을 수 있다)
  function locate(t) {
    let best = null, bd = 3;
    t.mon.tryHit(t.x, t.z, (mx, mz) => {
      const d = Math.hypot(mx - t.x, mz - t.z);
      if (d < bd) { bd = d; best = [mx, mz]; }
      return false; // 묻기만
    });
    return best;
  }

  function updateMine(dt, ctx) {
    const { me } = ctx;
    if (!ctx.active || !me) {
      if (mine) { scene.remove(mine.v.g); mine = null; }
      mark.visible = false;
      return;
    }
    if (mine && mine.v.coat !== ctx.coat) { scene.remove(mine.v.g); mine = null; } // 털색을 바꿈: 새로 (일어나며 나옴)
    if (!mine) {
      const r = me.targetRot;
      const x = me.x + Math.cos(r) * SIDE[0] + Math.sin(r) * SIDE[1], z = me.z - Math.sin(r) * SIDE[0] + Math.cos(r) * SIDE[1];
      mine = { v: makeDogView(scene, ctx.coat, ctx.name), x, z, rot: r, mode: 'follow', target: null, biteCd: 0, biting: 0, still: 0, sendT: 0, last: null, ox: me.x, oz: me.z, v0: 0, w: 0, spd: 0, turning: false }; // v0: 지금 내는 빠르기 · w: 도는 빠르기
      mine.v.dog.play('up');
      mine.v.anim = 'up';
    }
    const m = mine;
    m.v.label.userData.setText(ctx.name);
    // 주인이 움직이는 빠르기 (앉기·뛰기 고르기)
    const ownerSpeed = Math.hypot(me.x - m.ox, me.z - m.oz) / Math.max(dt, 1e-3);
    m.ox = me.x; m.oz = me.z;
    m.still = ownerSpeed < 0.3 ? m.still + dt : 0;
    const dOwner = Math.hypot(m.x - me.x, m.z - me.z);
    if (dOwner > D.warp) { // 너무 멀다: 내 곁으로
      const r = me.targetRot;
      m.x = me.x + Math.cos(r) * SIDE[0] + Math.sin(r) * SIDE[1];
      m.z = me.z - Math.sin(r) * SIDE[0] + Math.cos(r) * SIDE[1];
    }
    // 표적: 살아 있고 나와 chase m 안일 때만
    if (m.target) {
      const at = ctx.monsters.includes(m.target.mon) ? locate(m.target) : null;
      if (!at || Math.hypot(at[0] - me.x, at[1] - me.z) > D.chase) m.target = null;
      else { m.target.x = at[0]; m.target.z = at[1]; }
    }
    if (m.mode === 'return' && dOwner < 3) m.mode = 'follow';
    if (dOwner > D.leash) m.mode = 'return';
    m.biteCd -= dt;
    let gx, gz, speed = 0, face = null;
    const up = dogUp(me), reach = D.reach * up.size;
    grow(m.v, up.size, dt);
    const mv = (ctx.move ?? 1) * up.move;
    if (m.target && m.mode !== 'return') {
      const { x: tx, z: tz } = m.target;
      const d = Math.hypot(tx - m.x, tz - m.z);
      face = Math.atan2(tx - m.x, tz - m.z);
      if (d > reach) { gx = tx - ((tx - m.x) / d) * reach * 0.7; gz = tz - ((tz - m.z) / d) * reach * 0.7; speed = Math.min(RUN_SPEED * 1.15 * mv, Math.sqrt(2 * BRAKE * Math.max(0, d - reach * 0.95)) + 0.8); }
      else if (m.biteCd <= 0 && m.biting <= 0 && Math.abs(angleTo(m.rot, face)) < 0.9) { m.biting = DOG_MOTIONS_BITE; m.bit = false; m.biteCd = D.every / up.aspd; }
    } else {
      // 나에게서 멀어지면(FAR) 다가오기 시작해 NEAR 까지 와서 멈춤 · 그 사이에선 그 자리에서 나를 바라봄
      //   주인이 움직이는 동안엔 멈췄다 갔다 하지 않고 주인 빠르기에 맞춰 붙어 따라감 (멀수록 조금 더 빨리)
      const ownerMoving = ownerSpeed > 0.3;
      if (dOwner > FAR || m.mode === 'return') m.coming = true;
      if (dOwner < NEAR + 0.1 && !ownerMoving) m.coming = false;
      if (m.coming && dOwner > 1e-3) {
        gx = me.x + ((m.x - me.x) / dOwner) * NEAR;
        gz = me.z + ((m.z - me.z) / dOwner) * NEAR;
        speed = Math.min(RUN_SPEED * 1.15 * mv, ownerSpeed * Math.min(1.2, dOwner / NEAR) + Math.max(0, dOwner - NEAR) * 2.5);
        if (speed < 0.2) speed = 0;
      } else if (dOwner > 0.5) face = Math.atan2(me.x - m.x, me.z - m.z);
    }
    // 물기: 동작 DOG_BITE_AT 초에 이빨이 닿을 때 피해
    if (m.biting > 0) {
      m.biting -= dt * up.aspd;
      speed = 0;
      if (!m.bit && DOG_MOTIONS_BITE - m.biting >= DOG_BITE_AT && m.target) { m.bit = true; ctx.bite(m.target.mon, m.target.x, m.target.z, m.x, m.z); }
    }
    // 빠르기: 서서히 붙고 서서히 줄어듦. 갈 곳이 등 쪽이면 먼저 돌아서느라 천천히
    const near = gx === undefined ? 0 : Math.hypot(gx - m.x, gz - m.z);
    if (near > 1e-3) face = Math.atan2(gx - m.x, gz - m.z);
    const off = face === null ? 0 : angleTo(m.rot, face);
    const wantV = near > 1e-3 ? speed * Math.max(0.15, Math.cos(Math.min(PI_2, Math.abs(off)))) : 0;
    m.v0 = wantV > m.v0 ? Math.min(wantV, m.v0 + ACCEL * mv * dt) : Math.max(wantV, m.v0 - (m.biting > 0 || (!m.target && dOwner < NEAR) ? 2 : 1) * BRAKE * mv * dt);
    let moved = 0; // 이번 장면에 실제로 간 거리 (벽에 막히면 내려던 빠르기보다 느리다)
    if (m.v0 > 0.02) {
      // 몸이 보는 쪽으로 나아가 둥글게 돌아감 (옆걸음으로 미끄러지지 않게). 거의 다 왔으면 그 자리로 바로
      const step = m.v0 * dt, dir = near > 1e-3 && near < 0.35 ? face : m.rot, go = near > 1e-3 && near < 0.35 ? Math.min(step, near) : step;
      const [nx, nz] = resolveMove(m.x, m.z, m.x + Math.sin(dir) * go, m.z + Math.cos(dir) * go);
      moved = Math.hypot(nx - m.x, nz - m.z);
      m.x = nx; m.z = nz;
    }
    // 방향: 가는 중이면 바로, 쉴 때는 많이 비껴 있을 때만 발을 옮겨 돌아섬 (작게 비끼면 고개만)
    if (near > 1e-3 || m.target) m.turning = true;
    else if (Math.abs(off) > TURN_AT) m.turning = true;
    else if (Math.abs(off) < TURN_DONE) m.turning = false;
    const moving = m.v0 > 0.15, top = moving || m.target ? 11 : 4.5;
    const wantW = m.turning ? Math.max(-top, Math.min(top, off * (moving || m.target ? 9 : 5))) : 0;
    m.w += (wantW - m.w) * (1 - Math.exp(-dt * 22));
    m.rot += m.w * dt;
    // 다리 박자는 실제로 움직인 빠르기에 맞춘다 (부드럽게 따라가게)
    m.spd = moving ? m.spd + (moved / Math.max(dt, 1e-3) - m.spd) * Math.min(1, dt * 14) : 0;
    // 동작
    m.trot = moving && (m.spd > TROT || (m.trot && m.spd > TROT_OFF));
    const anim = m.biting > 0 ? 'bite' : m.trot ? 'run' : moving ? 'walk' : m.still > D.sitAfter && !m.target && !m.turning ? 'sit' : 'idle';
    if (!(m.v.anim === 'up' && m.v.dog.state === 'up')) play(m.v, anim);
    m.v.dog.setSpeed(Math.max(m.spd, moving ? 0.05 : 0) / (SCALE * m.v.k)); // 움직이는 빠르기에 맞춰 다리 박자
    m.v.dog.setTurn(m.w);
    if (m.target) gaze(m.v, m, m.target.x, m.target.z, 0.5); else gaze(m.v, m, me.x, me.z, 1.3); // 표적이 있으면 표적을, 없으면 주인 얼굴을
    m.v.dog.update(anim === 'bite' ? dt * up.aspd : dt);
    place(m.v, m.x, m.z, m.rot);
    mark.visible = !!m.target;
    if (m.target) mark.position.set(m.target.x, -curveDrop(m.target.x, m.target.z) + ground(m.target.x, m.target.z) + 1.7 + Math.sin(performance.now() / 250) * 0.08, m.target.z);
    // 친구 화면에 알림
    m.sendT += dt;
    m.quiet = (m.quiet ?? 0) + dt;
    if (m.sendT >= SEND_EVERY) {
      m.sendT %= SEND_EVERY;
      const msg = [toCm(m.x), toCm(m.z), angleToByte(m.rot), ANIMS.indexOf(m.v.anim), 100];
      if (!m.last || m.quiet >= BEAT || msg.some((v, i) => v !== m.last[i])) { send('dogSync', msg); m.last = msg; m.quiet = 0; }
    }
  }

  function updateOthers(dt, ctx) {
    for (const [sid, o] of others) {
      o.at += dt;
      const owner = ctx.charOf(sid);
      if (o.at > STALE || !owner) { scene.remove(o.v.g); others.delete(sid); continue; }
      const k = 1 - Math.exp(-dt * 12);
      const px = o.x, pz = o.z;
      o.x += (o.tx - o.x) * k;
      o.z += (o.tz - o.z) * k;
      o.spd = (o.spd ?? 0) + (Math.hypot(o.x - px, o.z - pz) / Math.max(dt, 1e-3) - (o.spd ?? 0)) * Math.min(1, dt * 8); // 친구 개도 보이는 빠르기로 다리 박자
      const up = dogUp(owner);
      grow(o.v, up.size, dt);
      o.v.dog.setSpeed(o.spd / (SCALE * o.v.k));
      const dr = angleTo(o.rot, o.trot) * k;
      o.rot += dr;
      o.w = (o.w ?? 0) + (dr / Math.max(dt, 1e-3) - (o.w ?? 0)) * Math.min(1, dt * 10); // 도는 빠르기 (고개·기울기·발 옮기기)
      const coat = ctx.coatOf(sid);
      if (coat !== o.v.coat) { scene.remove(o.v.g); const a = o.v.anim; o.v = makeDogView(scene, coat, ctx.nameOf(sid)); play(o.v, a); }
      o.v.label.userData.setText(ctx.nameOf(sid));
      o.v.dog.setTurn(o.w);
      gaze(o.v, o, owner.x, owner.z, 1.3);
      o.v.dog.update(o.v.anim === 'bite' ? dt * up.aspd : dt);
      place(o.v, o.x, o.z, o.rot);
    }
  }

  return {
    // 내 화살이 몬스터를 맞혔다: 그 몬스터가 표적 (x, z: 맞은 자리)
    setTarget(mon, x, z) { if (mine) { mine.target = { mon, x, z }; mine.mode = 'follow'; } },
    get target() { return mine?.target?.mon ?? null; },
    get mine() { return mine; },
    of(sid) { return sid ? others.get(sid) : mine; }, // 개 (친구 sid, 없으면 내 개)
    update(dt, ctx) { updateMine(dt, ctx); updateOthers(dt, ctx); },
    // 친구 개 소식 [sid, x cm, z cm, 방향 byte, 동작, 체력 %]
    syncIn([sid, x, z, r, a], name = DOG_NAME.none, coat = 0) {
      let o = others.get(sid);
      const tx = fromCm(x), tz = fromCm(z), trot = byteToAngle(r);
      if (!o) { o = { v: makeDogView(scene, coat, name), x: tx, z: tz, rot: trot }; others.set(sid, o); }
      Object.assign(o, { tx, tz, trot, at: 0 });
      play(o.v, ANIMS[a] ?? 'idle');
    },
    clear() { if (mine) scene.remove(mine.v.g); mine = null; for (const o of others.values()) scene.remove(o.v.g); others.clear(); },
  };
}
const DOG_MOTIONS_BITE = 0.6; // 물기 동작 길이 (dog.js DOG_MOTIONS.bite.dur)

// 사냥개 고르기 창: 처음 패시브를 켤 때 · 스킬 창에서 바꿀 때. 털색 셋 중 하나와 이름 → onDone(털색, 이름) (이름을 비우면 바둑이). 닫으면 아무것도 안 함
export function askDog({ coat = -1, name = '', first = false } = {}, onDone) {
  document.getElementById('dog-name')?.remove();
  const box = document.createElement('div');
  box.id = 'dog-name';
  box.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(40,30,20,0.35);z-index:60';
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const swatch = (c, i) => `<button type="button" data-coat="${i}" style="padding:8px 10px;cursor:pointer">
      <div style="width:46px;height:46px;border-radius:50%;margin:0 auto 4px;background:radial-gradient(circle at 50% 70%, ${c.light} 0 34%, ${c.body} 35%);box-shadow:inset 0 0 0 2px ${c.dark}"></div>
      <div style="font-size:13px;color:#4a3b2a;font-weight:bold">${c.name}</div></button>`;
  box.innerHTML = `<form class="card" style="position:relative;padding:20px 23px;text-align:center;max-width:340px">
    <button type="button" class="win-x" data-close aria-label="창 닫기" style="position:absolute;top:10px;right:10px;margin:0">${ICO.x}</button>
    <div style="font-size:42px">${ei('🐕')}</div>
    <div style="font-weight:bold;font-size:18px;margin:6px 0 4px;color:#4a3b2a">${first ? '함께 사냥할 사냥개를 골라 주세요' : '사냥개 바꾸기'}</div>
    <div style="font-size:13px;color:#7a6a58;margin-bottom:10px">털색과 이름은 스킬 창(K)에서 언제든 바꿀 수 있어요</div>
    <div class="dog-coats" style="display:flex;gap:8px;justify-content:center;margin-bottom:12px">${COATS.map(swatch).join('')}</div>
    <input maxlength="${DOG_NAME.max}" placeholder="${DOG_NAME.none}" value="${esc(name)}" style="font-size:18px;padding:8px 12px;width:180px;text-align:center">
    <div style="font-size:12px;color:#7a6a58;margin-top:4px">이름은 개 머리 위에 보여요 (${DOG_NAME.max}자까지)</div>
    <div style="margin-top:14px;display:flex;gap:8px;justify-content:center">
      <button type="button" data-close style="font-size:15px;padding:8px 18px">닫기</button>
      <button type="submit" style="font-size:16px;padding:8px 22px;background:var(--go) var(--hatch);font-weight:bold">좋아요</button></div>
  </form>`;
  document.body.appendChild(box);
  let pick = coat >= 0 && coat < COATS.length ? coat : 0;
  const mark = () => box.querySelectorAll('[data-coat]').forEach((b) => { b.style.background = Number(b.dataset.coat) === pick ? 'var(--pick) var(--hatch)' : ''; });
  mark();
  box.querySelectorAll('[data-coat]').forEach((b) => { b.onclick = () => { pick = Number(b.dataset.coat); mark(); }; });
  box.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => box.remove(); });
  const input = box.querySelector('input');
  setTimeout(() => input.focus(), 50);
  box.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    const nm = input.value.trim().slice(0, DOG_NAME.max) || DOG_NAME.none;
    box.remove();
    onDone(pick, nm);
  };
  // 이 창에서 누르는 키가 게임(이동·공격)으로 가지 않게
  box.addEventListener('keydown', (e) => e.stopPropagation());
  box.addEventListener('keyup', (e) => e.stopPropagation());
}
