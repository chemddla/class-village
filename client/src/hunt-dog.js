// 사냥꾼 사냥개 움직임 (docs/2차_전직_사냥꾼_설계.md 3장)
// 내 개: 내 화면이 정한다. 따라가기 · 앉기 · 표적(내 화살이 마지막으로 맞힌 몬스터) 쫓아가 물기 · 돌아오기 · 멀면 순간 이동
//   0.1초마다(바뀌었을 때만) send('dogSync', [x cm, z cm, 방향 byte, 동작, 체력 %]) 로 친구 화면에 알린다
// 친구 개: dogSync 로 받은 자리로 부드럽게 따라간다 (고양이 NPC follow 와 같은 꼴)
// 무는 피해는 main.js 가 계산한다 (bite 콜백: 화살과 같은 길로 몬스터를 맞히고 monHit 으로 알림)
import * as THREE from 'three';
import { createDog, COATS, DOG_BITE_AT } from './dog.js';
import { makeLabel } from './label.js';
import { curveDrop } from './materials.js';
import { JOB2, DOG_NAME, resolveMove, WALK_SPEED, RUN_SPEED, toCm, fromCm, angleToByte, byteToAngle } from '../../shared/world.js';

const D = JOB2.hunt.dog;
const SCALE = 5.6; // 시안 크기 → 마을 (늑대 6.4 보다 조금 작게: 주민 허리쯤)
const OUTLINE_SCALE = 0.65;
const ANIMS = ['idle', 'walk', 'run', 'sit', 'bite', 'hit', 'down', 'up']; // dogSync 동작 번호
const SEND_EVERY = 0.1;
const SIDE = [-0.9, -1.0]; // 따라가는 자리: 내 오른쪽(-x) 0.9m · 뒤 1.0m
const STALE = 1.5; // 친구 개 소식이 이만큼 끊기면 치운다 (초)
const LABEL_Y = 0.95;

// 털색: 주인 sessionId 로 정한다 (모두의 화면에서 같게)
const coatOf = (sid) => [...String(sid)].reduce((a, c) => a + c.charCodeAt(0), 0) % COATS.length;

function makeDogView(scene, sid, name) {
  const g = new THREE.Group();
  const dog = createDog({ coat: coatOf(sid), outlineScale: OUTLINE_SCALE });
  dog.root.scale.setScalar(SCALE);
  g.add(dog.root);
  const label = makeLabel(name, { size: 0.6 });
  label.position.y = LABEL_Y;
  g.add(label);
  scene.add(g);
  return { g, dog, label, anim: 'idle' };
}
const play = (v, anim) => { if (v.anim !== anim) { v.anim = anim; v.dog.play(anim); } };
const angleTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// ctx (매 장면 update 에 넘김): me (내 캐릭터) · active (사냥 활을 들었고 개가 나올 곳) · name (개 이름) · monsters (지금 맵 몬스터들)
//   bite(mon, x, z, dogX, dogZ) → 물기 피해 (main.js) · charOf(sid) 친구 캐릭터 · nameOf(sid) 친구 개 이름
export function createHuntDogs(scene, { send, ground = () => 0 }) {
  const place = (v, x, z, rot) => { v.g.position.set(x, -curveDrop(x, z) + ground(x, z), z); v.g.rotation.y = rot; };
  // 표적 표시 (내 화면에만): 표적 몬스터 머리 위 🐾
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
    if (!mine) {
      const r = me.targetRot;
      const x = me.x + Math.cos(r) * SIDE[0] + Math.sin(r) * SIDE[1], z = me.z - Math.sin(r) * SIDE[0] + Math.cos(r) * SIDE[1];
      mine = { v: makeDogView(scene, ctx.sid, ctx.name), x, z, rot: r, mode: 'follow', target: null, biteCd: 0, biting: 0, still: 0, sendT: 0, last: null, ox: me.x, oz: me.z };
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
    if (m.target && m.mode !== 'return') {
      const { x: tx, z: tz } = m.target;
      const d = Math.hypot(tx - m.x, tz - m.z);
      face = Math.atan2(tx - m.x, tz - m.z);
      if (d > D.reach) { gx = tx - ((tx - m.x) / d) * D.reach * 0.7; gz = tz - ((tz - m.z) / d) * D.reach * 0.7; speed = RUN_SPEED * 1.15; }
      else if (m.biteCd <= 0 && m.biting <= 0) { m.biting = DOG_MOTIONS_BITE; m.bit = false; m.biteCd = D.every; }
    } else {
      const r = me.targetRot;
      gx = me.x + Math.cos(r) * SIDE[0] + Math.sin(r) * SIDE[1];
      gz = me.z - Math.sin(r) * SIDE[0] + Math.cos(r) * SIDE[1];
      const d = Math.hypot(gx - m.x, gz - m.z);
      if (d > 0.35) speed = d > 3 || ownerSpeed > WALK_SPEED * 1.2 || m.mode === 'return' ? RUN_SPEED * 1.15 : WALK_SPEED;
      else face = me.targetRot;
    }
    // 물기: 동작 DOG_BITE_AT 초에 이빨이 닿을 때 피해
    if (m.biting > 0) {
      m.biting -= dt;
      speed = 0;
      if (!m.bit && DOG_MOTIONS_BITE - m.biting >= DOG_BITE_AT && m.target) { m.bit = true; ctx.bite(m.target.mon, m.target.x, m.target.z, m.x, m.z); }
    }
    if (speed > 0 && gx !== undefined) {
      const d = Math.hypot(gx - m.x, gz - m.z);
      const step = Math.min(d, speed * dt);
      const [nx, nz] = resolveMove(m.x, m.z, m.x + ((gx - m.x) / d) * step, m.z + ((gz - m.z) / d) * step);
      face = Math.atan2(gx - m.x, gz - m.z);
      m.x = nx; m.z = nz;
    }
    if (face !== null) m.rot += angleTo(m.rot, face) * Math.min(1, dt * 10);
    // 동작
    const anim = m.biting > 0 ? 'bite' : speed > WALK_SPEED * 1.1 ? 'run' : speed > 0 ? 'walk' : m.still > D.sitAfter && !m.target ? 'sit' : 'idle';
    if (!(m.v.anim === 'up' && m.v.dog.state === 'up')) play(m.v, anim);
    m.v.dog.update(dt);
    place(m.v, m.x, m.z, m.rot);
    mark.visible = !!m.target;
    if (m.target) mark.position.set(m.target.x, -curveDrop(m.target.x, m.target.z) + ground(m.target.x, m.target.z) + 1.7 + Math.sin(performance.now() / 250) * 0.08, m.target.z);
    // 친구 화면에 알림 (바뀌었을 때만)
    m.sendT += dt;
    if (m.sendT >= SEND_EVERY) {
      m.sendT %= SEND_EVERY;
      const msg = [toCm(m.x), toCm(m.z), angleToByte(m.rot), ANIMS.indexOf(m.v.anim), 100];
      if (!m.last || msg.some((v, i) => v !== m.last[i])) { send('dogSync', msg); m.last = msg; }
    }
  }

  function updateOthers(dt, ctx) {
    for (const [sid, o] of others) {
      o.at += dt;
      const owner = ctx.charOf(sid);
      if (o.at > STALE || !owner) { scene.remove(o.v.g); others.delete(sid); continue; }
      const k = 1 - Math.exp(-dt * 12);
      o.x += (o.tx - o.x) * k;
      o.z += (o.tz - o.z) * k;
      o.rot += angleTo(o.rot, o.trot) * k;
      o.v.label.userData.setText(ctx.nameOf(sid));
      o.v.dog.update(dt);
      place(o.v, o.x, o.z, o.rot);
    }
  }

  return {
    // 내 화살이 몬스터를 맞혔다: 그 몬스터가 표적 (x, z: 맞은 자리)
    setTarget(mon, x, z) { if (mine) { mine.target = { mon, x, z }; mine.mode = 'follow'; } },
    get target() { return mine?.target?.mon ?? null; },
    get mine() { return mine; },
    update(dt, ctx) { updateMine(dt, ctx); updateOthers(dt, ctx); },
    // 친구 개 소식 [sid, x cm, z cm, 방향 byte, 동작, 체력 %]
    syncIn([sid, x, z, r, a], name = DOG_NAME.none) {
      let o = others.get(sid);
      const tx = fromCm(x), tz = fromCm(z), trot = byteToAngle(r);
      if (!o) { o = { v: makeDogView(scene, sid, name), x: tx, z: tz, rot: trot }; others.set(sid, o); }
      Object.assign(o, { tx, tz, trot, at: 0 });
      play(o.v, ANIMS[a] ?? 'idle');
    },
    clear() { if (mine) scene.remove(mine.v.g); mine = null; for (const o of others.values()) scene.remove(o.v.g); others.clear(); },
  };
}
const DOG_MOTIONS_BITE = 0.6; // 물기 동작 길이 (dog.js DOG_MOTIONS.bite.dur)

// 사냥개 이름 짓기 창: 처음 사냥꾼이 되면 뜬다. onDone(이름) (비우면 바둑이)
export function askDogName(onDone) {
  if (document.getElementById('dog-name')) return;
  const box = document.createElement('div');
  box.id = 'dog-name';
  box.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(40,30,20,0.35);z-index:60';
  box.innerHTML = `<form style="background:#fffaf0;border-radius:18px;padding:22px 26px;box-shadow:0 8px 30px rgba(0,0,0,0.25);text-align:center;font-family:inherit;max-width:320px">
    <div style="font-size:42px">🐕</div>
    <div style="font-weight:bold;font-size:18px;margin:6px 0 4px;color:#4a3b2a">사냥개 이름을 지어 주세요</div>
    <div style="font-size:13px;color:#7a6a58;margin-bottom:12px">이름은 개 머리 위에 보여요 (${DOG_NAME.max}자까지)</div>
    <input maxlength="${DOG_NAME.max}" placeholder="${DOG_NAME.none}" style="font-size:18px;padding:8px 12px;border-radius:10px;border:2px solid #d8c4a4;width:180px;text-align:center">
    <div><button type="submit" style="margin-top:14px;font-size:16px;padding:8px 22px;border-radius:12px;border:none;background:#f0a04b;color:white;font-weight:bold">좋아요</button></div>
  </form>`;
  document.body.appendChild(box);
  const input = box.querySelector('input');
  setTimeout(() => input.focus(), 50);
  box.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    const name = input.value.trim().slice(0, DOG_NAME.max) || DOG_NAME.none;
    box.remove();
    onDone(name);
  };
  // 이 창에서 누르는 키가 게임(이동·공격)으로 가지 않게
  box.addEventListener('keydown', (e) => e.stopPropagation());
  box.addEventListener('keyup', (e) => e.stopPropagation());
}
