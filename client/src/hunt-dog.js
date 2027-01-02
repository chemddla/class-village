// 사냥꾼 사냥개 움직임 (docs/2차_전직_사냥꾼_설계.md 3장)
// 내 개: 내 화면이 정한다. 따라가기 · 앉기 · 표적(내 화살이 마지막으로 맞힌 몬스터) 쫓아가 물기 · 돌아오기 · 멀면 순간 이동
//   0.1초마다(바뀌었을 때, 그대로면 BEAT 초마다) send('dogSync', [x cm, z cm, 방향 byte, 동작, 체력 %]) 로 친구 화면에 알린다
// 친구 개: dogSync 로 받은 자리로 부드럽게 따라간다 (고양이 NPC follow 와 같은 꼴)
// 무는 피해는 main.js 가 계산한다 (bite 콜백: 화살과 같은 길로 몬스터를 맞히고 monHit 으로 알림)
import { ei } from './emoji-icons.js';
import * as THREE from 'three';
import { createDog, COATS, DOG_BITE_AT } from './dog.js';
import { DOG_ATTACKS } from './dog-tricks.js';
import { nextJob, doTime } from './dog-mind.js';
import { makeLabel } from './label.js';
import { curveDrop, blobGeometry, footShadow, footMask } from './materials.js';
import { JOB2, DOG_NAME, resolveMove, RUN_SPEED, toCm, fromCm, angleToByte, byteToAngle, SKILLS } from '../../shared/world.js';
import { ICO } from './icons.js';

const D = JOB2.hunt.dog;
// 야성 해방 (SKILLS.dogCall): 주인(Character)의 dogUntil(ms) 까지 개가 커지고 세진다. 친구 화면도 시전 동작(main.js hitFx)에서 붙인다
const CALM = { size: 1, bite: 1, aspd: 1, move: 1 };
export const dogUp = (owner) => ((owner?.dogUntil ?? 0) > performance.now() ? SKILLS.dogCall : CALM);
const SCALE = 5.6; // 시안 크기 → 마을 (늑대 6.4 보다 조금 작게: 주민 허리쯤)
const OUTLINE_SCALE = 0.65;
const ANIMS = ['idle', 'walk', 'run', 'sit', 'bite', 'hit', 'down', 'up',
  'lie', 'nap', 'snoop', 'scratch', 'yawn', 'stretch', 'bark', 'play', 'chase', 'roll', 'dig', 'paw', 'sneeze', 'pounce', 'guard', 'swipe', 'leap', 'ram', 'tug']; // dogSync 동작 번호 (순서를 바꾸지 말고 뒤에만 더한다)
const isAttack = (a) => DOG_ATTACKS.includes(a);
const SEND_EVERY = 0.1;
const SIDE = [-0.9, -1.0]; // 처음 나올 때 자리: 내 오른쪽(-x) 0.9m · 뒤 1.0m
// 따라가기: 정해진 자리 없이, 나와 NEAR m 안이면 그 자리에서 쉬고 FAR m 넘게 멀어지면 내 쪽으로 NEAR 까지 다가온다 (개가 있던 쪽 그대로)
const NEAR = 1.4, FAR = 2.4;
const TROT = 1.2; // 이보다 빠르면 콩콩 뛰는 걸음 (다리가 짧아 사람 걷는 빠르기만 돼도 걸음으로는 못 따라감). 한번 뛰면 TROT_OFF 아래로 느려져야 다시 걸음 (왔다 갔다 하지 않게)
const TROT_OFF = 0.9;
const STALE = 2.5; // 친구 개 소식이 이만큼 끊기면 치운다 (초)
const GAP = 0.1; // 마주 선 몬스터와 얼굴이 겹치지 않게 물 거리에 더 띄움 (m, 맞는 판정은 그대로)
const GLIDE = 0.18; // 친구 개: 새 자리까지 이만큼에 걸쳐 감 (초, SEND_EVERY 보다 조금 길게: 다음 소식이 늦어도 멈칫하지 않게)
const BEAT = 1; // 가만히 있어도 이만큼마다 한 번은 알린다 (초): 안 알리면 친구 화면에서 멈춘 개가 치워진다
const LABEL_Y = 0.95;
const PI_2 = Math.PI / 2;
const ACCEL = 13, BRAKE = 20; // 출발할 때 빨라지는 정도 · 멈출 때 느려지는 정도 (초당 m/s): 툭 튀어 나가거나 뚝 서지 않게
const TURN_AT = 0.75, TURN_DONE = 0.12; // 쉴 때 이만큼(라디안) 넘게 비껴 있어야 몸을 돌리고, 그 안이면 고개만 돌려 바라봄
const CALM_AT = 1.4; // 주인이 이만큼 서 있으면 개가 제 할 일을 시작 (초)
const LOOK_MAX = 0.85, LOOK_FAR = 6; // 고개를 돌리는 한계 · 이보다 먼 것은 쳐다보지 않음 (m)

// 털색: 주인이 고른 것 (플레이어 dg, shared/world.js dogCoat)
// 발밑 그림자 (몬스터 그림자와 같은 꼴): 개와 함께 돌고, 앞뒤로 긴 몸에 맞게 조금 길쭉하게
const SHADOW_MAT = footShadow(new THREE.MeshBasicMaterial({ color: 0x2a3b1a, transparent: true, opacity: 0.24, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
function makeDogView(scene, coat, name) {
  const g = new THREE.Group();
  const shadow = footMask(new THREE.Mesh(blobGeometry, SHADOW_MAT));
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
  const woof = makeLabel('멍!', { size: 0.5 }); // 짖을 때만 머리 옆에
  woof.visible = false;
  g.add(woof);
  scene.add(g);
  return { g, dog, label, shadow, woof, anim: 'idle', coat, k: 1 };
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
const rand = (a, b) => a + Math.random() * (b - a);
const angleTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// 고개를 돌려 (tx, tz) 의 높이 h 를 바라봄 (o: 개 자리·방향)
function gaze(v, o, tx, tz, h) {
  const d = Math.hypot(tx - o.x, tz - o.z), yaw = angleTo(o.rot, Math.atan2(tx - o.x, tz - o.z));
  if (d > LOOK_FAR || d < 0.2 || Math.abs(yaw) > 2) v.dog.setLook(); // 멀거나 등 뒤: 제멋대로 두리번
  else v.dog.setLook(Math.max(-LOOK_MAX, Math.min(LOOK_MAX, yaw)), -Math.min(0.4, Math.max(0, Math.atan2(h - 0.5, d))));
}

// 짖는 순간 머리 옆에 '멍!'
function bark(v) {
  const s = v.dog.state, u = v.dog.time;
  v.woof.visible = s === 'bark' ? (u > 0.12 && u < 0.36) || (u > 0.44 && u < 0.72) : s === 'play' && u > 0.47 && u < 0.75;
  if (v.woof.visible) v.woof.position.set(u > 0.4 && s === 'bark' ? -0.42 : 0.42, 0.72 * v.k, 0.2);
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
  //   보스는 몸이 커서 가운데가 아니라 (ax, az) 쪽 몸 가장자리를 알려 준다 → 개가 있는 쪽 가장자리를 노림 (안 그러면 보스 몸속을 지나다님)
  function locate(t, ax, az) {
    let best = null, bd = 3.5;
    t.mon.tryHit(ax, az, (mx, mz) => {
      const d = Math.hypot(mx - t.x, mz - t.z);
      if (d < bd) { bd = d; best = [mx, mz]; }
      return false; // 묻기만
    });
    return best;
  }
  // 표적 자리에서 몸이 0.4m 보다 더 튀어나온 만큼: 그만큼 더 떨어져 선다 (정예처럼 큰 몬스터). 비둘기처럼 아주 작으면 주둥이가 닿게 더 다가감
  function bulk(t) {
    let r = 0;
    const all = t.mon.colliders?.() ?? [];
    if (all.length && all.every((c) => c.r < 0.18)) return -0.2;
    for (const c of all) { const d = Math.hypot(c.x - t.x, c.z - t.z); if (d < c.r) r = Math.max(r, c.r - d - 0.4); }
    return r;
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
      mine = { v: makeDogView(scene, ctx.coat, ctx.name), x, z, rot: r, mode: 'follow', target: null, biteCd: 0, biting: 0, still: 0, sendT: 0, last: null, ox: me.x, oz: me.z, v0: 0, w: 0, spd: 0, turning: false, job: null, jobIn: 0.6, did: [], hits: 0, atk: 'bite', orbit: 1 }; // v0: 지금 내는 빠르기 · w: 도는 빠르기 · job: 쉴 때 하는 일 (dog-mind.js) · did: 방금 한 일들 · atk: 이번 공격 동작 · orbit: 싸울 때 옆으로 도는 쪽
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
      const at = ctx.monsters.includes(m.target.mon) ? locate(m.target, m.x, m.z) : null;
      if (!at || Math.hypot(at[0] - me.x, at[1] - me.z) > D.chase) m.target = null;
      else { m.target.x = at[0]; m.target.z = at[1]; }
    }
    if (m.mode === 'return' && dOwner < 3) m.mode = 'follow';
    if (dOwner > D.leash) m.mode = 'return';
    m.biteCd -= dt;
    let gx, gz, speed = 0, face = null, pose = null; // pose: 쉬거나 으르렁댈 때 할 동작
    let look = null; // 바라볼 곳 (없으면 주인·표적)
    const up = dogUp(me), reach = (D.reach + GAP) * up.size + (m.target ? bulk(m.target) : 0);
    grow(m.v, up.size, dt);
    const mv = (ctx.move ?? 1) * up.move;
    if (m.target && m.mode !== 'return') {
      const { x: tx, z: tz } = m.target;
      const d = Math.hypot(tx - m.x, tz - m.z);
      face = Math.atan2(tx - m.x, tz - m.z);
      m.side = 0;
      if (d <= reach * 1.3) pose = 'guard'; // 공격이 끝나는 장면에도, 표적이 살짝 벗어난 순간에도 으르렁 (걷거나 뛰면 그 걸음)
      if (d > reach) { gx = tx - ((tx - m.x) / d) * reach * 0.7; gz = tz - ((tz - m.z) / d) * reach * 0.7; speed = Math.min(RUN_SPEED * 1.15 * mv, Math.sqrt(2 * BRAKE * Math.max(0, d - reach * 0.95)) + 0.8); }
      else if (m.biteCd <= 0 && m.biting <= 0 && Math.abs(angleTo(m.rot, face)) < 0.9) {
        m.biting = DOG_MOTIONS_BITE; m.bit = false; m.biteCd = D.every / up.aspd;
        // 달려와 처음은 껑충 덮치기, 다음부터는 방금 한 것 말고 아무거나
        const list = DOG_ATTACKS.filter((a) => a !== m.atk);
        m.atk = m.hits === 0 && m.atk !== 'leap' ? 'leap' : list[Math.floor(Math.random() * list.length)];
        m.hits++;
        if (Math.random() < 0.35) m.orbit = -m.orbit;
      } else if (m.biting <= 0) { // 다음 공격까지: 으르렁대며 옆으로 돌아 자리를 옮김 (표적을 보면서 옆걸음)
        // 둘레를 따라 돌면서, 너무 붙어 있으면 뒤로 물러남 (덤빌 때 머리가 몬스터 속에 파묻히지 않게)
        const back = Math.max(-0.7 * mv * dt, Math.min(0.7 * mv * dt, reach * 0.96 - d)), r = d + back;
        const a = Math.atan2(m.x - tx, m.z - tz) + (m.orbit * 0.5 * mv * dt) / Math.max(r, 0.3);
        const [nx, nz] = resolveMove(m.x, m.z, tx + Math.sin(a) * r, tz + Math.cos(a) * r);
        m.side = Math.hypot(nx - m.x, nz - m.z) / Math.max(dt, 1e-3);
        m.x = nx; m.z = nz;
      } else if (d > 1e-3 && d < reach * 0.8) { // 공격하는 중에 몬스터가 걸어 들어옴: 겹치지 않게 밀려남
        const r = Math.min(reach * 0.8, d + 2 * dt);
        [m.x, m.z] = resolveMove(m.x, m.z, tx + ((m.x - tx) / d) * r, tz + ((m.z - tz) / d) * r);
      }
    } else {
      // 나에게서 멀어지면(FAR) 다가오기 시작해 NEAR 까지 와서 멈춤 · 그 사이에선 그 자리에서 나를 바라봄
      //   주인이 가만히 있으면 제 할 일(job)을 하나씩: 킁킁 탐색 · 앉기 · 발라당 · 우다다 … (dog-mind.js)
      //   주인이 움직이는 동안엔 멈췄다 갔다 하지 않고 주인 빠르기에 맞춰 붙어 따라감 (멀수록 조금 더 빨리)
      const ownerMoving = ownerSpeed > 0.3;
      m.hits = 0;
      if (m.job && (m.mode === 'return' || dOwner > 3.2 || Math.hypot(me.x - m.job.ax, me.z - m.job.az) > 0.9)) { m.job = null; m.jobIn = rand(0.4, 1.2); } // 주인이 떠나면 그만두고 따라감
      if (dOwner > (m.job ? 3.2 : FAR) || m.mode === 'return') m.coming = true;
      if (dOwner < NEAR + 0.1 && !ownerMoving) m.coming = false;
      if (!m.job && !m.coming && m.still > CALM_AT && (m.jobIn -= dt) <= 0) {
        let pal = null;
        for (const o of others.values()) if (Math.hypot(o.x - me.x, o.z - me.z) < 3.4 && Math.hypot(o.x - m.x, o.z - m.z) > 0.4) pal = o;
        m.job = nextJob(m.x, m.z, me, m.still, pal, m.did);
        m.did = [m.job.name, ...m.did].slice(0, 3);
      }
      const st = m.job && !m.coming ? m.job.steps[m.job.i] : null;
      if (st) {
        m.job.t += dt;
        let done = false;
        if (st.go) {
          [gx, gz] = st.go;
          const d = Math.hypot(gx - m.x, gz - m.z);
          speed = st.pass ? st.v * mv : Math.min(st.v * mv, Math.sqrt(2 * 6 * d) + 0.15);
          if (st.how) pose = st.how;
          m.stuck = m.spd < 0.1 ? (m.stuck ?? 0) + dt : 0; // 막혀서 못 가면 다음 걸음으로
          done = d < (st.pass ? 0.6 : 0.12) || m.stuck > 0.8 || m.job.t > 6;
          look = false;
        } else if (st.face) {
          face = Math.atan2(st.face[0] - m.x, st.face[1] - m.z);
          m.turning = true;
          done = Math.abs(angleTo(m.rot, face)) < 0.2 || m.job.t > 1.5;
        } else {
          pose = st.do ?? st.rest;
          if (m.v.anim !== pose) m.job.t = 0; // 멈춰 서고 돌아서느라 아직 시작 못 함: 시작한 때부터 잼
          if (st.rest === 'snoop') look = false;
          done = m.job.t >= (st.do ? doTime(st.do) - 0.03 : st.t);
        }
        if (done) { m.job.i++; m.job.t = 0; m.stuck = 0; if (m.job.i >= m.job.steps.length) { m.job = null; m.jobIn = rand(0.5, 2.4); } }
      } else if (m.coming && dOwner > 1e-3) {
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
    if (face === null) m.turning = false;
    else if (near > 1e-3 || m.target || (m.job && !m.coming)) m.turning = true;
    else if (Math.abs(off) > TURN_AT) m.turning = true;
    else if (Math.abs(off) < TURN_DONE) m.turning = false;
    const moving = m.v0 > 0.15, top = moving || m.target ? 11 : 4.5;
    const wantW = m.turning ? Math.max(-top, Math.min(top, off * Math.min(moving || m.target ? 9 : 5, 0.7 / Math.max(dt, 1e-3)))) : 0;
    m.w += (wantW - m.w) * (1 - Math.exp(-dt * 22));
    m.rot += m.w * dt;
    // 다리 박자는 실제로 움직인 빠르기에 맞춘다 (부드럽게 따라가게)
    m.spd = moving ? m.spd + (moved / Math.max(dt, 1e-3) - m.spd) * Math.min(1, dt * 14) : 0;
    // 동작
    m.trot = moving && (m.spd > TROT || (m.trot && m.spd > TROT_OFF));
    const resting = pose && pose !== 'snoop' && pose !== 'guard';
    const anim = m.biting > 0 ? m.atk : m.trot ? 'run' : pose === 'snoop' ? 'snoop' : moving ? 'walk' : pose === 'guard' || (resting && Math.abs(m.w) < 0.6) ? pose : 'idle';
    if (pose === 'guard' && !moving) m.spd = m.side ?? 0; // 옆걸음 발 박자
    if (!(m.v.anim === 'up' && m.v.dog.state === 'up')) play(m.v, anim);
    m.v.dog.setSpeed(Math.max(m.spd, moving ? 0.05 : 0) / (SCALE * m.v.k)); // 움직이는 빠르기에 맞춰 다리 박자
    m.v.dog.setTurn(m.w);
    if (look === false) m.v.dog.setLook(); else if (m.target) gaze(m.v, m, m.target.x, m.target.z, 0.5); else gaze(m.v, m, me.x, me.z, 1.3); // 표적이 있으면 표적을, 없으면 주인 얼굴을
    m.v.dog.update(isAttack(anim) ? dt * up.aspd : dt);
    bark(m.v);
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
      // 소식이 온 자리에서 다음 자리까지 고르게 (소식마다 확 다가갔다 느려지면 울컥거림)
      const g = Math.min(1, dt / Math.max(dt, GLIDE - o.at + dt));
      o.x += (o.tx - o.x) * g;
      o.z += (o.tz - o.z) * g;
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
      if (isAttack(o.v.anim) && o.v.dog.state === 'idle') o.v.dog.play('guard'); // 공격이 끝났는데 다음 소식이 늦음: 멍하니 서지 않게
      o.v.dog.update(isAttack(o.v.anim) ? dt * up.aspd : dt);
      bark(o.v);
      place(o.v, o.x, o.z, o.rot);
    }
  }

  return {
    // 내 화살이 몬스터를 맞혔다: 그 몬스터가 표적 (x, z: 맞은 자리)
    setTarget(mon, x, z) { if (mine) { if (mine.target?.mon !== mon) mine.hits = 0; mine.target = { mon, x, z }; mine.mode = 'follow'; mine.job = null; } },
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
const DOG_MOTIONS_BITE = 0.57; // 공격 동작 길이 (dog.js·dog-tricks.js 의 0.6초보다 조금 짧게: 다 끝나 멍하니 서기 전에 으르렁으로 이어지게)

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
