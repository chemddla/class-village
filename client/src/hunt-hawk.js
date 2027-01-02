// 사냥꾼 사냥매 움직임 (docs/Lv40_스킬_설계.md 6장, SKILLS.hawk)
// 평소: 주인 머리 위를 천천히 맴돈다 · 표적(내 화살이 마지막으로 맞힌 몬스터 · 덫에 걸린 몬스터)이 있으면 그 위로 가서 every 초마다 내리꽂는다
//   날아다니므로 나무·벽에 막히지 않고, 몬스터에게 맞지도 않는다. 표적이 주인에게서 chase m 넘게 멀어지면 놓아주고 돌아온다
// 맴도는 것은 화면마다 제가 그린다. 내 매가 내리꽂을 때만 send('hawkDive', [x cm, z cm]) 로 친구 화면에 알린다 (server/index.js)
// 피해는 main.js 가 계산한다 (strike 콜백: 사냥개 물기와 같은 길)
import * as THREE from 'three';
import { createHawk, FEATHERS } from './hawk.js';
import { makeLabel } from './label.js';
import { curveDrop, blobGeometry, footShadow, footMask } from './materials.js';
import { disposeTree } from './villager/textures.js';
import { ICO } from './icons.js';
import { SKILLS, HAWK_NAME, toCm, fromCm } from '../../shared/world.js';

const S = SKILLS.hawk;
const SCALE = 5.2, OUTLINE_SCALE = 0.65;
const HOME = { r: 1.25, h: 3, w: 1.5 }; // 주인 위를 맴도는 반지름(m) · 높이(m) · 빠르기(라디안/초)
const OVER = { r: 1.1, h: 1.7, w: 2.4 }; // 표적 위 (h: 몬스터 몸 가운데에서)
const DIVE = 0.26, RISE = 0.5; // 내리꽂는 시간 · 다시 솟는 시간 (초)
const LABEL_Y = 0.78; // 이름표 높이: 치켜든 날개 끝(약 0.7m)보다 위 (m)
const CLAW = 0.12; // 몸 가운데보다 이만큼 위에서 발톱이 닿는다 (m)
const LOST = 26; // 주인과 이보다 멀면 곁으로 (맵을 옮겼을 때)
const SHADOW = footShadow(new THREE.MeshBasicMaterial({ color: 0x2a3b1a, transparent: true, opacity: 0.16, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
const angleTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const ease = (k, dt) => 1 - Math.exp(-k * dt);

function makeView(scene, coat, name) {
  const g = new THREE.Group(), hawk = createHawk({ coat, outlineScale: OUTLINE_SCALE });
  hawk.root.scale.setScalar(SCALE);
  hawk.play('fly');
  g.add(hawk.root);
  const label = makeLabel(name, { size: 0.55 });
  label.position.y = LABEL_Y;
  g.add(label);
  const shadow = footMask(new THREE.Mesh(blobGeometry, SHADOW));
  shadow.renderOrder = 1;
  shadow.scale.set(0.5, 1, 0.4);
  scene.add(g, shadow);
  return { g, hawk, label, shadow, coat, anim: 'fly', k: 1 };
}

// ctx (매 장면): owners [{ sid(내 것은 null), char, name, coat, up(야성 해방 배수), move }] 지금 매가 나올 사람들 · monsters · center(mon, out) 몸 가운데 자리 · strike(mon, x, z, 매 x, 매 z)
export function createHuntHawks(scene, { send, ground = () => 0 }) {
  const all = new Map(); // sid(내 것은 null) → 매 하나
  const c = new THREE.Vector3(), want = new THREE.Vector3();
  const drop = ({ v }) => { // 활을 바꿔 들 때마다 새로 만드니 그림 자료도 함께 비운다 (그림자는 모두 함께 쓰는 것)
    scene.remove(v.g, v.shadow);
    v.hawk.dispose();
    disposeTree(v.hawk.root);
    v.label.material.map?.dispose();
    v.label.material.dispose();
  };
  const play = (v, a) => { if (v.anim !== a) { v.anim = a; v.hawk.play(a); } };

  // 표적이 지금 있는 자리(몸 가운데)를 c 에. 놓쳤으면 false
  function aim(h, ctx) {
    const t = h.target;
    if (!t) return false;
    if (!t.mon) { // 친구 매: 알려 온 자리로 잠깐
      if (performance.now() > t.until) return false;
      c.set(t.x, ground(t.x, t.z) + 0.55, t.z);
      return true;
    }
    if (!ctx.monsters.includes(t.mon)) return false;
    let at = null, bd = 4;
    t.mon.tryHit(t.x, t.z, (mx, mz) => { const d = Math.hypot(mx - t.x, mz - t.z); if (d < bd) { bd = d; at = [mx, mz]; } return false; }); // 묻기만
    if (!at) return false;
    t.x = at[0]; t.z = at[1];
    ctx.center(t.mon, c);
    c.set(t.x, c.y + curveDrop(t.mon.root.position.x, t.mon.root.position.z), t.z); // 둥근 지평선만큼 내려 그린 것을 되돌린 높이
    return true;
  }

  function step(h, o, dt, ctx) {
    const { char, up } = o, v = h.v, gy = ground(char.x, char.z);
    const far = Math.hypot(h.x - char.x, h.z - char.z);
    if (far > LOST) { h.x = char.x + HOME.r; h.z = char.z; h.y = gy + HOME.h; h.target = null; h.move = null; }
    let on = aim(h, ctx);
    if (on && Math.hypot(c.x - char.x, c.z - char.z) > S.chase) on = false;
    if (!on) h.target = null;
    h.cd -= dt * up.aspd;
    v.k += (up.size - v.k) * Math.min(1, dt * 9); // 야성 해방: 부풀었다가 도로 줄어든다
    v.hawk.root.scale.setScalar(SCALE * v.k);
    v.label.position.y = LABEL_Y * v.k;
    const px = h.x, py = h.y, pz = h.z;
    if (h.move === 'dive') {
      h.t = Math.min(1, h.t + (dt / DIVE) * Math.min(1.3, up.aspd));
      if (on) h.to.copy(c); // 움직이는 표적을 따라 꽂는다
      const k = h.t ** 1.7;
      h.x = h.from.x + (h.to.x - h.from.x) * k; h.y = h.from.y + (h.to.y + CLAW - h.from.y) * k; h.z = h.from.z + (h.to.z - h.from.z) * k;
      if (h.t >= 1) {
        if (!o.sid && h.target?.mon) ctx.strike(h.target.mon, h.target.x, h.target.z, h.from.x, h.from.z);
        h.dir = Math.atan2(h.to.x - h.from.x, h.to.z - h.from.z);
        h.from.set(h.x, h.y, h.z);
        h.move = 'rise'; h.t = 0;
        play(v, 'strike');
      }
    } else if (h.move === 'rise') { // 가던 쪽으로 스쳐 지나가며 솟는다
      h.t = Math.min(1, h.t + dt / RISE);
      const k = h.t, a = Math.sin((k * Math.PI) / 2);
      h.x = h.from.x + Math.sin(h.dir) * OVER.r * a; h.z = h.from.z + Math.cos(h.dir) * OVER.r * a;
      h.y = h.from.y + OVER.h * k * k * (3 - 2 * k);
      if (h.t >= 1) { h.move = null; h.a = h.dir; }
    } else {
      const R = on ? OVER : HOME, X = on ? c.x : char.x, Z = on ? c.z : char.z, Y = (on ? c.y : gy) + R.h;
      const mv = (o.move ?? 1) * up.move;
      h.a += R.w * dt * (on ? up.aspd : 1);
      want.set(X + Math.sin(h.a) * R.r, Y + Math.sin(h.a * 1.7) * 0.12, Z + Math.cos(h.a) * R.r);
      const k = ease((on ? 5 : 3.2) * mv, dt), cap = 13 * mv * dt; // 한 번에 너무 멀리 날지 않게
      let dx = (want.x - h.x) * k, dy = (want.y - h.y) * k, dz = (want.z - h.z) * k;
      const d = Math.hypot(dx, dy, dz);
      if (d > cap) { dx *= cap / d; dy *= cap / d; dz *= cap / d; }
      h.x += dx; h.y += dy; h.z += dz;
      const near = Math.hypot(want.x - h.x, want.z - h.z);
      play(v, near > 1.6 || on ? 'flap' : 'fly');
      if (on && h.cd <= 0 && near < 1.6) {
        h.cd = S.every;
        h.from.set(h.x, h.y, h.z); h.to.copy(c);
        h.move = 'dive'; h.t = 0;
        play(v, 'dive');
        if (!o.sid) send('hawkDive', [toCm(c.x), toCm(c.z)]);
      }
    }
    // 몸 방향: 나아가는 쪽. 도는 만큼 옆으로 기울고, 내려가는 만큼 고개를 숙인다
    const vx = (h.x - px) / Math.max(dt, 1e-3), vy = (h.y - py) / Math.max(dt, 1e-3), vz = (h.z - pz) / Math.max(dt, 1e-3), sp = Math.hypot(vx, vz);
    const face = sp > 0.25 ? Math.atan2(vx, vz) : h.rot, most = (h.move ? 13 : 5.5) * dt; // most: 한 장면에 도는 한계 (홱 돌아 보이지 않게)
    const turn = THREE.MathUtils.clamp(angleTo(h.rot, face) * ease(h.move ? 16 : 9, dt), -most, most);
    h.rot += turn;
    h.bank += (Math.max(-0.75, Math.min(0.75, (turn / Math.max(dt, 1e-3)) * -0.28)) - h.bank) * ease(7, dt);
    const tip = h.move === 'dive' ? 1.05 : h.move === 'rise' ? -0.35 * (1 - h.t) : Math.max(-0.3, Math.min(0.35, -Math.atan2(vy, Math.max(1.5, sp))));
    h.pitch += (tip - h.pitch) * ease(h.move === 'dive' ? 24 : 9, dt);
    v.hawk.tilt(h.bank, h.pitch, h.move ? 0 : Math.max(-0.5, Math.min(0.5, -h.bank * 0.7)), up.aspd > 1 ? 1.2 : 1);
    v.hawk.update(dt);
    const low = curveDrop(h.x, h.z);
    v.g.position.set(h.x, h.y - low, h.z);
    v.hawk.root.rotation.y = h.rot;
    v.shadow.position.set(h.x, ground(h.x, h.z) - low + 0.006, h.z);
    v.shadow.rotation.y = h.rot;
    v.g.visible = v.shadow.visible = char.root.visible;
    v.label.userData.setText(o.name);
  }

  return {
    of: (sid) => all.get(sid ?? null)?.v ?? null,
    // 내 화살이 몬스터를 맞혔다 · 내 덫에 걸렸다: 그 몬스터가 표적
    setTarget(mon, x, z) { const h = all.get(null); if (h) h.target = { mon, x, z }; },
    // 친구 매가 내리꽂는다는 소식 [sid, x cm, z cm]
    diveIn([sid, x, z]) { const h = all.get(sid); if (h) { h.target = { x: fromCm(x), z: fromCm(z), until: performance.now() + (S.every + 0.6) * 1000 }; h.cd = 0; } },
    update(dt, ctx) {
      for (const [sid, h] of all) if (!ctx.owners.some((o) => o.sid === sid && o.coat === h.v.coat)) { drop(h); all.delete(sid); }
      for (const o of ctx.owners) {
        let h = all.get(o.sid);
        if (!h) {
          const { x, z } = o.char, y = ground(x, z) + HOME.h + 2.5; // 하늘에서 내려온다
          all.set(o.sid, h = { v: makeView(scene, o.coat, o.name), x: x - 2, y, z: z - 2, a: Math.random() * 6, rot: 0, bank: 0, pitch: 0, cd: 0.3, move: null, t: 0, dir: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), target: null });
        }
        step(h, o, dt, ctx);
      }
    },
    clear() { for (const h of all.values()) drop(h); all.clear(); },
  };
}

// 사냥매 고르기 창: 처음 켤 때 · 스킬 창에서 바꿀 때. 깃털 색 셋 중 하나와 이름 → onDone(색, 이름) (비우면 보라매). 닫으면 아무것도 안 함
export function askHawk({ coat = -1, name = '', first = false } = {}, onDone) {
  document.getElementById('hawk-name')?.remove();
  const box = document.createElement('div');
  box.id = 'hawk-name';
  box.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(40,30,20,0.35);z-index:60';
  const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  const swatch = (f, i) => `<button type="button" data-coat="${i}" style="padding:8px 10px;cursor:pointer">
      <div style="width:46px;height:46px;border-radius:50%;margin:0 auto 4px;background:radial-gradient(circle at 50% 78%, ${f.belly} 0 36%, ${f.back} 38%);box-shadow:inset 0 0 0 3px ${f.tip}"></div>
      <div style="font-size:13px;color:#4a3b2a;font-weight:bold">${f.name}</div></button>`;
  box.innerHTML = `<form class="card" style="position:relative;padding:20px 23px;text-align:center;max-width:340px">
    <button type="button" class="win-x" data-close aria-label="창 닫기" style="position:absolute;top:10px;right:10px;margin:0">${ICO.x}</button>
    <div style="font-size:42px">${ICO.hawk}</div>
    <div style="font-weight:bold;font-size:18px;margin:6px 0 4px;color:#4a3b2a">${first ? '함께 사냥할 사냥매를 골라 주세요' : '사냥매 바꾸기'}</div>
    <div style="font-size:13px;color:#7a6a58;margin-bottom:10px">깃털 색과 이름은 스킬 창(K)에서 언제든 바꿀 수 있어요</div>
    <div style="display:flex;gap:8px;justify-content:center;margin-bottom:12px">${FEATHERS.map(swatch).join('')}</div>
    <input maxlength="${HAWK_NAME.max}" placeholder="${HAWK_NAME.none}" value="${esc(name)}" style="font-size:18px;padding:8px 12px;width:180px;text-align:center">
    <div style="font-size:12px;color:#7a6a58;margin-top:4px">이름은 매 머리 위에 보여요 (${HAWK_NAME.max}자까지)</div>
    <div style="margin-top:14px;display:flex;gap:8px;justify-content:center">
      <button type="button" data-close style="font-size:15px;padding:8px 18px">닫기</button>
      <button type="submit" style="font-size:16px;padding:8px 22px;background:var(--go) var(--hatch);font-weight:bold">좋아요</button></div>
  </form>`;
  document.body.appendChild(box);
  let pick = coat >= 0 && coat < FEATHERS.length ? coat : 0;
  const coats = [...box.querySelectorAll('[data-coat]')], mark = () => coats.forEach((b, i) => { b.style.background = i === pick ? 'var(--pick) var(--hatch)' : ''; });
  mark();
  coats.forEach((b, i) => { b.onclick = () => { pick = i; mark(); }; });
  box.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => box.remove(); });
  const input = box.querySelector('input');
  setTimeout(() => input.focus(), 50);
  box.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    box.remove();
    onDone(pick, input.value.trim().slice(0, HAWK_NAME.max) || HAWK_NAME.none);
  };
  for (const k of ['keydown', 'keyup']) box.addEventListener(k, (e) => e.stopPropagation()); // 이 창에서 누르는 키가 게임으로 가지 않게
}
