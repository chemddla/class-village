// 처형 (어쌔신 Lv 35, SKILLS.execute): 처형할 수 있는 몬스터 찾기 · 머리 위 붉은 눈 표식
// 눈은 내 화면에만 뜬다. 지금 바로 쓸 수 있을 때만 뜨고, 여럿이면 누르면 처형될 하나만 크고 밝다
import * as THREE from 'three';
import { ICO, DEFS } from './icons.js';
import { SKILLS, BOSS_KINDS, executeAt } from '../../shared/world.js';

const S = SKILLS.execute;
const SCAN = 0.1; // 찾는 간격 (초)
const SIZE = { main: 0.78, sub: 0.5 }; // 눈 크기 (m)
const BOSS = { size: 1.35, up: 0.6 }; // 보스는 눈이 더 크고, 머리 위 화남 표시와 안 겹치게 더 높이 뜬다
const OPEN = 0.16, CLOSE = 0.14; // 뜨고 감는 시간 (초)
const SIDES = [0, 0.9, -0.9]; // 등 뒤 · 막혔으면 등 뒤 왼쪽 · 오른쪽 (라디안)
const TALL = 1.7; // 머리가 이보다 높으면 등으로 뛰어올라 박는다 (m)
// 등 뒤에 설 자리: 몸 가운데에서 이만큼 뒤 (m). 칼끝이 목에 닿게 바짝 붙고, 키 큰 몬스터는 등에 올라탄다
const backOf = (r, up) => (up ? r * 0.65 : Math.max(0.3, r - 0.05));
const FLASH = { time: 0.2, len: 1.5, width: 0.09, pool: 6 }; // 박고 뽑는 순간 가늘게 번쩍이는 붉은 빛

// 눈 그림: 붉은 빛 번짐 위에 색연필 눈 (스킬 아이콘과 같은 그림)
let tex = null;
const eyeTex = () => (tex ??= iconTex(ICO.execute, '#4a0d12', [255, 45, 45]));
// 아이콘(ICO 의 svg)을 붉은 빛 번짐 위에 그린 표시 그림. ink 선 색 · glow 번지는 빛 [r, g, b] (도발 표시 monsters/taunt.js 도 쓴다)
export function iconTex(svg, ink, glow) {
  const c = document.createElement('canvas');
  c.width = c.height = 192;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const img = new Image();
  img.onload = () => {
    const x = c.getContext('2d'), g = x.createRadialGradient(96, 104, 10, 96, 104, 94);
    g.addColorStop(0, `rgba(${glow},0.85)`);
    g.addColorStop(0.5, `rgba(${glow},0.38)`);
    g.addColorStop(1, `rgba(${glow},0)`);
    x.fillStyle = g;
    x.fillRect(0, 0, 192, 192);
    x.drawImage(img, 30, 30, 132, 132);
    tex.needsUpdate = true;
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg
    .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="132" height="132" ')
    .replace('aria-hidden="true">', `aria-hidden="true">${DEFS}`).replaceAll('currentColor', ink))}`;
  return tex;
}

// 빛줄기 그림: 속은 하얗고 둘레는 붉은 둥근 빛 (납작하게 늘려 쓴다)
let glow = null;
function glowTex() {
  if (glow) return glow;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,240,235,1)');
  g.addColorStop(0.3, 'rgba(255,90,80,0.95)');
  g.addColorStop(1, 'rgba(230,20,40,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  glow = new THREE.CanvasTexture(c);
  glow.colorSpace = THREE.SRGBColorSpace;
  return glow;
}

// 몬스터 머리 높이 (m, 발밑부터): 눈에 보이는 몸만 잰다 (숨겨 둔 효과 조각까지 재면 비둘기도 2m 가 넘는다)
// 튀는 조각이나 잠깐 뜨는 표시에 흔들리지 않게, 가까이 있는 동안 쭉 재며 최근 값들의 가운데 값을 쓴다
const tops = new WeakMap(); // 몬스터 → { y, last: 최근에 잰 값들 }
const TOP_KEEP = 9;
const box = new THREE.Box3();
function highest(o) {
  if (!o.visible || o.isSprite) return -Infinity;
  let y = -Infinity;
  if (o.isMesh && !(o.material.opacity < 0.05)) {
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    y = box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).max.y;
  }
  for (const c of o.children) y = Math.max(y, highest(c));
  return y;
}
function measure(m) {
  const q = tops.get(m) ?? { y: 1, last: [] };
  if (!m.root.visible) return q;
  const y = highest(m.root.children[0] ?? m.root) - m.root.position.y;
  if (!Number.isFinite(y)) return q;
  q.last.push(THREE.MathUtils.clamp(y, 0.3, 4));
  if (q.last.length > TOP_KEEP) q.last.shift();
  q.y = [...q.last].sort((a, b) => a - b)[q.last.length >> 1];
  tops.set(m, q);
  return q;
}
const topOf = (m) => (tops.get(m) ?? measure(m)).y;
// 지금 머리 높이를 한 번 잰다 (맞은 몬스터 이름표 mon-tag.js). 숨은 몬스터는 못 재서 1m 로 본다
export function headTop(m, max = 4) {
  const y = m.root.visible ? highest(m.root.children[0] ?? m.root) - m.root.position.y : NaN;
  return Number.isFinite(y) ? THREE.MathUtils.clamp(y, 0.3, max) : 1;
}

// deps: me() · monsters() · alive(m) · radius(m) · atk() 내 한 대 공격력 · ready() 지금 쓸 수 있는지 · blocked(x, z, r) · reach(m, 자리) 거기까지 안 막힌 길 (없으면 null)
export function createExecute(scene, deps) {
  const marks = new Map(); // 몬스터 → { sp, k: 뜬 정도 0~1, on, main }
  const spare = [];
  let targets = [], best = null, scanAt = 0, held = null, clock = 0;

  // 등 뒤에 설 자리 (막혔거나 길이 없으면 등 뒤 양옆도 찾는다, 다 안 되면 null)
  function spot(m) {
    const p = m.root.position, r = backOf(deps.radius(m), topOf(m) > TALL);
    for (const a of SIDES) {
      const f = m.root.rotation.y + Math.PI + a, x = p.x + Math.sin(f) * r, z = p.z + Math.cos(f) * r;
      const path = !deps.blocked(x, z, 0.2) && deps.reach(m, { x, z });
      if (path) return { x, z, path };
    }
    return null;
  }
  const can = (m) => deps.alive(m) && m.hp > 0 && m.stun && m.canStun !== false && m.hp <= executeAt(m.stats.hp, deps.atk(), BOSS_KINDS.has(m.kind));
  function scan() {
    targets = [];
    best = null;
    const me = deps.me();
    if (!me || !deps.ready()) return;
    let bv = Infinity;
    for (const m of deps.monsters()) {
      const d = Math.hypot(m.root.position.x - me.x, m.root.position.z - me.z);
      if (d > S.range + deps.radius(m)) continue;
      measure(m);
      if (!can(m) || !spot(m)) continue;
      targets.push(m);
      const v = d - (BOSS_KINDS.has(m.kind) ? 1000 : 0); // 보스 먼저, 그다음 가까운 것
      if (v < bv) { bv = v; best = m; }
    }
  }
  function markOf(m) {
    let k = marks.get(m);
    if (!k) {
      const sp = spare.pop() ?? new THREE.Sprite(new THREE.SpriteMaterial({ map: eyeTex(), transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
      sp.renderOrder = 11;
      sp.raycast = () => {};
      scene.add(sp);
      marks.set(m, k = { sp, k: 0, size: SIZE.sub, top: topOf(m) });
    }
    return k;
  }
  // 붉은 빛줄기: 몇 개를 돌려 쓴다
  const flashes = [];
  function flash(x, y, z, big = false) {
    let f = flashes.find((q) => q.t >= FLASH.time);
    if (!f) {
      if (flashes.length >= FLASH.pool) return;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
      sp.renderOrder = 10;
      sp.raycast = () => {};
      scene.add(sp);
      flashes.push(f = { sp });
    }
    f.t = 0;
    f.big = big ? 1.35 : 1;
    f.sp.visible = true;
    f.sp.position.set(x, y, z);
    f.sp.material.rotation = big ? 0.75 : -0.35;
  }
  eyeTex(); // 처음 뜰 때 비어 보이지 않게 미리 그려 둔다
  return {
    get target() { return best; },
    // 스킬을 누른 순간: 바로 다시 찾아 { mon, to, up } (없으면 null)
    pick() { scan(); return best && { mon: best, to: spot(best), up: topOf(best) > TALL }; },
    // 처형하는 동안 그 몬스터의 눈은 칼을 뽑을 때까지 떠 있다
    hold(m) { held = m; },
    flash,
    neck: (m) => topOf(m) * 0.8, // 목 높이 (m)
    update(dt) {
      clock += dt;
      for (const f of flashes) {
        if (f.t >= FLASH.time) continue;
        f.t += dt;
        const u = Math.min(1, f.t / FLASH.time);
        f.sp.visible = u < 1;
        f.sp.scale.set(FLASH.len * f.big * (0.5 + 0.5 * Math.sqrt(u)), FLASH.width * f.big * (1 - u * 0.8), 1); // 길게 뻗으며 가늘어진다
        f.sp.material.opacity = 1 - u * u;
      }
      if (clock - scanAt >= SCAN) { scanAt = clock; scan(); }
      if (held && !deps.alive(held)) held = null;
      for (const m of targets) markOf(m);
      if (held) markOf(held);
      for (const [m, q] of marks) {
        const on = m === held || (targets.includes(m) && deps.alive(m)), main = m === held || m === best;
        q.k = THREE.MathUtils.clamp(q.k + (on ? dt / OPEN : -dt / CLOSE), 0, 1);
        if (!on && q.k <= 0) { q.sp.removeFromParent(); spare.push(q.sp); marks.delete(m); continue; }
        const boss = BOSS_KINDS.has(m.kind);
        q.size += ((main ? SIZE.main : SIZE.sub) * (boss ? BOSS.size : 1) - q.size) * Math.min(1, dt * 12);
        q.top += (topOf(m) - q.top) * Math.min(1, dt * 8); // 높이가 바뀌어도 눈이 튀지 않게
        const beat = 0.5 + 0.5 * Math.sin(clock * 5), p = m.root.position;
        q.sp.position.set(p.x, p.y + q.top + 0.25 + (boss ? BOSS.up : 0) + q.size * 0.4 + 0.03 * beat, p.z);
        const w = q.size * (1 + 0.05 * beat);
        q.sp.scale.set(w, w * Math.max(0.05, q.k), 1); // 감긴 눈이 위아래로 뜨인다
        q.sp.material.opacity = (main ? 0.8 + 0.2 * beat : 0.55 + 0.15 * beat) * Math.min(1, q.k * 2);
      }
    },
  };
}
