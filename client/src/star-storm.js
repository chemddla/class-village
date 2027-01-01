// 표창 난무 (닌자 Lv 35, SKILLS.starStorm): 한꺼번에 수십 장 날아가는 표창
// 보통 표창·화살(arrows.js)은 모두 합쳐 40개까지만 두므로, 이 기술의 표창은 여기서 따로 센다 (친구들의 화살을 지우지 않게).
// 모양 하나를 여럿으로 찍어(InstancedMesh) 표창·외곽선·꼬리 세 번만 그린다. 맞히는 것은 보통 표창과 같은 함수(main.js arrowHit)가 한다
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeStar } from './villager/equipment.js';
import { syncToon, outlineMaterial, OUTLINE_COLOR } from './villager/toon.js';
import { curveDrop } from './materials.js';
import { blocked } from './arrows.js';
import { stormAngles, stormCount, STAR_STORM_T } from './villager/ninja-actions.js';
import { SKILLS, JOB2 } from '../../shared/world.js';

const S = SKILLS.starStorm;
const MAX = S.hits * 6; // 여섯 명이 한꺼번에 써도 다 보인다 (넘으면 오래된 것부터 치운다)
const SCALE = 1.7 * 1.9; // 날아가는 보통 표창(1.7 × 1.5)보다 조금 크게: 빠르게 흩어져 지나가도 표창인 줄 보이게
const SPIN = 30; // 도는 빠르기 (라디안/초)
const STEP = 0.12; // 한 번에 검사하는 거리 (m)
const WALL_STEP = 0.25; // 나무·벽에 막혔는지는 이만큼 날 때마다 (둘레의 막는 것을 모두 훑어 무겁다)
const STUCK = 0.6, SHRINK = 0.15; // 박혀 남는 시간 · 끝에 작아지며 사라지는 시간 (초)
const SPREAD = STAR_STORM_T.last - STAR_STORM_T.burst; // 한 번 튕기는 동안 표창이 떠나는 시간 (초). 다음 튕기기와 조금 겹쳐 끊임없이 튀어나간다
const mix = (a, b) => a + Math.random() * (b - a);
const START = 0.45; // 몸 가운데에서 이만큼 앞에서 떠난다 (m)
const TAIL = { len: 1.7, width: 0.16, alpha: 0.7 }; // 하얀 꼬리
const PLAIN = new THREE.Color(0xffffff), GHOST = new THREE.Color(SKILLS.clone.shade).multiplyScalar(1.6); // 장마다 곱하는 색: 보통 · 분신이 뿌린 것
const ROLLS = [0, -0.8, 0.8, Math.PI / 2, 0.35, -0.35]; // 판이 기우는 각을 장마다 달리해 흩날려 보이게

// 표창 하나 (날 + 가운데 고리)를 색까지 한 모양으로 합친다. 판은 눕혀 둔다 (날아가는 쪽 +Z · 옆 X)
function starShape() {
  const star = makeStar();
  syncToon(star, true);
  const [blade, ring] = star.children;
  const colored = (m) => {
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    const c = m.material.color, n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  const material = blade.material.clone(); // 툰 명암은 그대로, 색은 꼭짓점 색으로
  material.color.set(0xffffff);
  material.vertexColors = true;
  return { geometry: mergeGeometries([colored(blade), colored(ring)]).rotateX(Math.PI / 2), hull: blade.userData.outlineGeometry.clone().rotateX(Math.PI / 2), material };
}
// 꼬리: 늘 카메라를 향하는 얇은 띠 (뒤에서 낮게 봐도 선이 보이게). 표창 쪽은 옅게 하얗고 뒤로 갈수록 가늘고 투명하다
function tailShape() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0, 0, -1], 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0], 4));
  return g;
}

// hit(표창, 던진 캐릭터, 내 것인지) → 맞았으면 true (main.js arrowHit)
export function createStarStorm(scene, hit) {
  const shape = starShape();
  const make = (geo, mat) => {
    const m = new THREE.InstancedMesh(geo, mat, MAX);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.raycast = () => {};
    m.count = 0; // 처음엔 0장을 그린다: 첫 장면에 셰이더를 미리 만들어, 처음 던질 때 멈칫하지 않게
    scene.add(m);
    return m;
  };
  const stars = make(shape.geometry, shape.material);
  const lines = make(shape.hull, outlineMaterial(0.0042, OUTLINE_COLOR));
  lines.instanceMatrix = stars.instanceMatrix;
  const tails = make(tailShape(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: TAIL.alpha, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
  tails.name = '표창꼬리';
  const all = [stars, lines, tails];

  let warm = false;
  const list = []; // 날거나 박힌 표창
  const queue = []; // 곧 떠날 표창 { cast, turn, i, at: 남은 시간 }
  const casts = new WeakMap(); // 캐릭터 → 지금 쓰고 있는 한 번 (몬스터마다 맞은 장수)

  const m4 = new THREE.Matrix4(), tilt = new THREE.Matrix4(), spin = new THREE.Matrix4(), size = new THREE.Matrix4();
  const along = new THREE.Vector3(), side = new THREE.Vector3(), face = new THREE.Vector3();
  const pos = new THREE.Vector3(), next = new THREE.Vector3(), hand = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

  // k: 피해 배수 · ghost: 분신이 뿌린 것 (그림자 색 · 무기가 닳지 않고 멈칫하지 않는다)
  function newCast(char, mine, k = 1, ghost = false) {
    const got = new Map(), worn = new Set(), stopped = new Set();
    const once = (set) => (a) => !set.has(a.turn >> 1) && !!set.add(a.turn >> 1); // 두 손이 한 번씩 뿌릴 때마다 한 번만
    const c = {
      char, mine, k, ghost, angles: stormAngles(), // 쓸 때마다 새로 섞는다
      full: (mon) => (got.get(mon) ?? 0) >= S.cap, // 이미 cap 장을 맞은 몬스터는 지나친다
      took: (mon) => got.set(mon, (got.get(mon) ?? 0) + 1),
      wear: ghost ? () => false : once(worn), // 무기 닳기
      stop: ghost ? () => false : once(stopped), // 맞은 순간 멈칫
    };
    casts.set(char, c);
    return c;
  }
  function launch({ cast, turn, i, at }) {
    const { char, mine } = cast;
    if (!char.root.parent) return;
    const n = turn * stormCount + i;
    const yaw = char.targetRot + cast.angles[n], sx = Math.sin(yaw), sz = Math.cos(yaw);
    char.villager.rig[turn % 2 ? 'leftSocket' : 'rightSocket'].getWorldPosition(hand);
    const x = char.x + sx * START, z = char.z + sz * START;
    const y = THREE.MathUtils.clamp(hand.y - (char.root.position.y ?? 0), 0.75, 1.1) + mix(-0.12, 0.14); // 손 높이에서, 장마다 제각각 위아래로
    const speed = JOB2.ninja.speed * mix(0.95, 1.35);
    list.push({
      char, mine, cast, turn, star: true, dmg: S.power * cast.k, ghost: cast.ghost, pierce: 0, struck: new Set(), sx: char.x, sz: char.z, // 여기까지 arrowHit 가 읽는 것
      dir: { x: sx, y: 0, z: sz }, tip: new THREE.Vector3(), x, y: y + (char.root.position.y ?? 0) + curveDrop(char.x, char.z), z, vx: sx * speed, vz: sz * speed,
      vy: -(y - 0.03) * speed / (S.range - START + mix(0, 0.5)), // 사거리 끝에서 땅에 꽂히게 아주 조금 아래로
      yaw, flown: START, wallAt: 0, age: 0, roll: ROLLS[Math.floor(Math.random() * ROLLS.length)], turnAt: n, stuck: -1, on: null, off: null, fresh: true,
      late: -at, // 떠날 때가 이번 장면보다 이만큼(초) 앞이었다: 그만큼만 나아가, 같은 장면에 떠난 표창도 나란히 가지 않는다
    });
    if (list.length > MAX) list.shift();
  }
  // 한 걸음 나아간 자리에서 무엇에 닿았나 (맞으면 멈춘다)
  function touch(a) {
    a.tip.set(a.x, a.y - curveDrop(a.x, a.z), a.z);
    if (hit(a, a.char, a.mine)) {
      const mon = [...a.struck].at(-1);
      if (mon) a.cast.took(mon);
      if (!mon?.root) return 'gone';
      a.on = mon.root; // 맞은 몬스터에 잠깐 꽂혀 함께 움직인다: 판정은 몸 둘레 0.4m 라 몸 쪽으로 조금 더 들어가 박힌다
      a.off = a.tip.clone().add({ x: a.dir.x * 0.18, y: 0, z: a.dir.z * 0.18 }).sub(mon.root.position);
      return 'stick';
    }
    if (a.y <= 0.03 || a.flown > S.range + 0.6) return 'stick';
    if (a.flown < a.wallAt) return '';
    a.wallAt = a.flown + WALL_STEP;
    return blocked(a.x, a.z, a.y) ? 'stick' : '';
  }

  return {
    // turn: 몇 번째 튕기기 (0부터 · 짝수 오른손 · 홀수 왼손)
    throw(char, mine, turn, k = 1, ghost = false) {
      const cast = turn === 0 || !casts.has(char) ? newCast(char, mine, k, ghost) : casts.get(char);
      const at = Array.from({ length: stormCount }, () => Math.random() * SPREAD).sort((a, b) => a - b); // 때는 제멋대로, 차례는 섞어 둔 방향대로 (한쪽에 뭉치지 않게)
      for (let i = 0; i < stormCount; i++) queue.push({ cast, turn, i, at: at[i] });
    },
    // on(char): 아직 그 동작을 하는 중인가 (쓰러지거나 끊기면 남은 표창은 떠나지 않는다)
    update(dt, camera, on) {
      if (!list.length && !queue.length) { // 쉬는 동안: 한 장면 비워 그린 뒤 (맨 처음이면 셰이더 준비) 숨긴다
        const idle = warm && !stars.count;
        warm = true;
        for (const m of all) { m.count = 0; m.visible = !idle; }
        return;
      }
      for (let i = 0; i < queue.length;) {
        const q = queue[i];
        q.at -= dt;
        if (q.at > 0) { i++; continue; }
        queue.splice(i, 1);
        if (on(q.cast.char)) launch(q);
      }
      for (let i = list.length; i--;) {
        const a = list[i];
        if (a.stuck >= 0) { a.stuck += dt; if (a.stuck > STUCK || (a.on && !a.on.visible)) list.splice(i, 1); continue; }
        let end = a.fresh ? touch(a) : ''; // 바로 앞에 붙은 몬스터도 맞게 떠나는 자리부터 본다
        const go = a.fresh ? a.late : dt;
        a.fresh = false;
        const n = Math.max(1, Math.ceil(Math.hypot(a.vx, a.vz) * go / STEP)), h = go / n;
        for (let k = 0; k < n && !end; k++) {
          a.x += a.vx * h; a.y += a.vy * h; a.z += a.vz * h;
          a.flown += Math.hypot(a.vx, a.vz) * h;
          end = touch(a);
        }
        a.age += dt;
        if (end === 'gone') list.splice(i, 1);
        else if (end) a.stuck = 0;
      }
      let t = 0;
      list.forEach((a, i) => {
        if (a.on) pos.copy(a.on.position).add(a.off);
        else pos.set(a.x, a.y - curveDrop(a.x, a.z), a.z);
        next.set(a.x + a.vx * 0.02, 0, a.z + a.vz * 0.02);
        next.y = pos.y + (a.on ? 0 : a.vy * 0.02 - curveDrop(next.x, next.z) + curveDrop(a.x, a.z));
        next.x += pos.x - a.x; next.z += pos.z - a.z;
        m4.lookAt(next, pos, UP).setPosition(pos); // +Z 가 날아가는 쪽
        const k = SCALE * (a.stuck < 0 ? 1 : Math.min(1, (STUCK - a.stuck) / SHRINK));
        if (a.stuck < 0) {
          const L = Math.min(TAIL.len, a.flown - START);
          along.subVectors(next, pos).normalize();
          side.crossVectors(along, face.subVectors(camera.position, pos)).normalize();
          face.crossVectors(along, side);
          tails.setMatrixAt(t++, spin.makeBasis(side, face, along).setPosition(face.copy(pos).addScaledVector(along, -0.1)).multiply(size.makeScale(TAIL.width, 1, Math.max(0.01, L))));
        }
        m4.multiply(tilt.makeRotationZ(a.roll)).multiply(spin.makeRotationY(a.turnAt + a.age * SPIN)).multiply(size.makeScale(k, k, k));
        stars.setMatrixAt(i, m4);
        stars.setColorAt(i, a.ghost ? GHOST : PLAIN);
      });
      stars.count = lines.count = list.length;
      tails.count = t;
      all.forEach((m) => { m.visible = true; });
      stars.instanceMatrix.needsUpdate = tails.instanceMatrix.needsUpdate = true;
      if (stars.instanceColor) stars.instanceColor.needsUpdate = true;
    },
    list,
  };
}
