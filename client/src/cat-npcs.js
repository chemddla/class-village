// 고양이 NPC: 마을 광장 둘레를 느긋하게 돌아다니는 앞치마 입은 고양이들 (시안: cat.html)
// · 잠깐 서 있다가 → 광장 둘레의 가까운 곳으로 종종걸음 → 다시 서 있기
// · 가까이 캐릭터(나·다른 학생)가 새로 나타나면 걸음을 멈추고 3초쯤 그쪽을 쳐다본 뒤 하던 일로 돌아간다
// 지금은 화면마다 따로 움직인다(서버와 맞추지 않음). 나중에 고양이마다 시설(가게)에 배치할 때는 CATS 의 자리·행동만 바꾸면 된다
import * as THREE from 'three';
import { Character } from './character.js';
import { PRESETS } from './villager/villager.js';
import { buildCatHead, buildCatBody, updateCatBody, shortenBody, CAT_COATS } from './villager/animal-head.js';
import { buildApron, CAT_APRON } from './villager/cat-apron.js';
import { PLAZA, PORTALS, ANIM, isBlocked } from '../../shared/world.js';
import { PLAY_PORTAL } from '../../shared/race.js';

// 고양이 목록: 털색(animal-head.js CAT_COATS) · 머리 위 이름 · 처음 서 있을 광장 둘레 각도
export const CATS = [
  { coat: 'cheese', name: '치즈', angle: 0.3 },
  { coat: 'gray', name: '고등어', angle: 1.55 },
  { coat: 'siamese', name: '샴', angle: 2.8 },
  { coat: 'russian', name: '러시안블루', angle: 4.05 },
  { coat: 'black', name: '턱시도', angle: 5.3 },
];

const BODY = { torso: 0.8, arm: 0.75, leg: 0.6 }; // cat-sketch.js 와 같은 몸 비율
const HEAD = { sink: -0.005 };
const SPEED = 1.5; // 걷는 빠르기 (m/s): 학생보다 느긋하게
const RING = [3.4, 6.2]; // 광장 가운데에서 떨어진 거리 범위 (가운데 꾸밈 자리·바깥 포탈은 피한다)
const STEP = 1.0; // 한 번에 광장 둘레로 옮겨 가는 최대 각도 (라디안)
const LOOK = { near: 2.4, far: 3.4, secs: 3, rest: 4 }; // near 안에 새로 들어오면 secs 초 쳐다봄 · far 밖으로 나가야 다시 쳐다봄 · 쳐다본 뒤 rest 초는 쉼
const HEAD_TURN = 0.7; // 쳐다볼 때 몸보다 고개를 더 돌리는 최대 각도
const AVOID = [...PORTALS.filter((p) => p.to === 1), PLAY_PORTAL].map((p) => ({ x: p.x, z: p.z, r: 2.4 })); // 포탈 둘레는 가지 않는다

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const faceTo = (dx, dz) => Math.atan2(dx, dz); // 캐릭터 방향 (setPose 의 rot)

// 주민 몸으로 고양이를 만든다: 머리·몸 다듬기와 앞치마는 원래 크기·자리에서 재야 하므로, 잠깐 떼어 내 만든 뒤 다시 붙인다
function makeCat(def) {
  const c = new Character(def.name, 0, {}, { deferToon: true });
  const v = c.villager;
  const holder = v.root.parent;
  const s = v.root.scale.x;
  holder.remove(v.root);
  v.root.scale.setScalar(1);
  v.root.updateMatrixWorld(true);
  v.set({ ...PRESETS.boy, hair: 'none', skin: CAT_COATS[def.coat].fur, outfit: 'base' });
  buildCatHead(v.rig, def.coat, HEAD);
  buildCatBody(v.rig, def.coat);
  shortenBody(v.rig, BODY);
  buildApron(v.rig, CAT_APRON[def.coat]);
  v.root.scale.setScalar(s);
  holder.add(v.root);
  c.toon();
  return c;
}

// 광장 둘레의 한 점 (각도 a, 거리 r)
const ringPoint = (a, r) => ({ x: PLAZA.x + Math.sin(a) * r, z: PLAZA.z + Math.cos(a) * r });
// 두 점 사이를 걸어도 되는가: 막힌 곳·포탈 둘레를 지나지 않고, 광장 가운데(꾸밈 자리)로 파고들지 않는다
function clearPath(a, b) {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  const n = Math.max(2, Math.ceil(d / 0.4));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
    if (isBlocked(x, z, 0.3)) return false;
    if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < RING[0] - 0.4) return false;
    if (AVOID.some((p) => Math.hypot(x - p.x, z - p.z) < p.r)) return false;
  }
  return true;
}

export function createCatNpcs(parent) {
  const group = new THREE.Group();
  group.name = '고양이 NPC';
  parent.add(group);
  const cats = CATS.map((def) => {
    const char = makeCat(def);
    const a = def.angle;
    let at = ringPoint(a, (RING[0] + RING[1]) / 2);
    if (!clearPath(at, at)) at = ringPoint(a, RING[0] + 0.3);
    char.setPose(at.x, at.z, faceTo(PLAZA.x - at.x, PLAZA.z - at.z)); // 처음엔 광장 가운데를 바라본다
    char.root.rotation.y = char.targetRot;
    group.add(char.root);
    return {
      def, char, angle: a,
      mode: 'idle', wait: 1 + Math.random() * 4, goal: null,
      look: null, lookLeft: 0, rest: 0,
      near: new Set(), // 지금 가까이 있는 캐릭터 (나갔다 다시 와야 또 쳐다본다)
    };
  });

  // 다음에 갈 곳: 지금 각도에서 조금 옮긴 광장 둘레. 막혔으면 몇 번 다시 고르고, 끝내 없으면 그 자리에서 조금 더 쉰다
  function pickGoal(cat) {
    const from = { x: cat.char.x, z: cat.char.z };
    for (let k = 0; k < 6; k++) {
      const a = cat.angle + (Math.random() * 2 - 1) * STEP;
      const r = RING[0] + Math.random() * (RING[1] - RING[0]);
      const p = ringPoint(a, r);
      if (Math.hypot(p.x - from.x, p.z - from.z) < 1 || !clearPath(from, p)) continue;
      cat.angle = a;
      return p;
    }
    return null;
  }

  // 쳐다볼 사람 고르기: near 안에 새로 들어온 캐릭터 중 가장 가까운 사람
  function spot(cat, people) {
    let pick = null, best = Infinity;
    for (const p of people) {
      const d = Math.hypot(p.x - cat.char.x, p.z - cat.char.z);
      if (d > LOOK.far) { cat.near.delete(p); continue; }
      if (d > LOOK.near || cat.near.has(p)) continue;
      cat.near.add(p);
      if (d < best) { best = d; pick = p; }
    }
    return pick;
  }

  // people: 마을에 보이는 캐릭터들 (Character: x, z 를 가진 것)
  function update(dt, people) {
    for (const cat of cats) {
      const { char } = cat;
      cat.rest = Math.max(0, cat.rest - dt);
      const who = spot(cat, people);
      if (who && cat.mode !== 'look' && cat.rest <= 0) {
        cat.resume = cat.mode; // 쳐다본 뒤 하던 일로 (걷던 중이면 같은 곳으로 다시 걷는다)
        cat.mode = 'look';
        cat.look = who;
        cat.lookLeft = LOOK.secs;
      }
      let headYaw = 0;
      if (cat.mode === 'look') {
        cat.lookLeft -= dt;
        const dx = cat.look.x - char.x, dz = cat.look.z - char.z;
        const want = faceTo(dx, dz);
        char.setAnim(ANIM.IDLE);
        char.targetRot = want; // 몸이 그쪽으로 천천히 돌아서고 (Character 가 부드럽게 돌림)
        headYaw = THREE.MathUtils.clamp(wrap(want - char.root.rotation.y), -HEAD_TURN, HEAD_TURN); // 몸이 덜 돈 만큼 고개를 먼저 돌린다
        if (cat.lookLeft <= 0 || !people.includes(cat.look)) {
          cat.mode = cat.resume === 'walk' && cat.goal ? 'walk' : 'idle';
          if (cat.mode === 'idle') cat.wait = 1 + Math.random() * 2;
          cat.look = null;
          cat.rest = LOOK.rest;
        }
      } else if (cat.mode === 'idle') {
        char.setAnim(ANIM.IDLE);
        cat.wait -= dt;
        if (cat.wait <= 0) {
          cat.goal = pickGoal(cat);
          if (cat.goal) cat.mode = 'walk';
          else cat.wait = 2;
        }
      } else if (cat.mode === 'walk') {
        const dx = cat.goal.x - char.x, dz = cat.goal.z - char.z;
        const d = Math.hypot(dx, dz);
        const step = SPEED * dt;
        if (d <= step) {
          char.setPose(cat.goal.x, cat.goal.z, char.targetRot);
          cat.mode = 'idle';
          cat.goal = null;
          cat.wait = 2.5 + Math.random() * 4;
          char.setAnim(ANIM.IDLE);
        } else {
          char.setPose(char.x + (dx / d) * step, char.z + (dz / d) * step, faceTo(dx, dz));
          char.setAnim(ANIM.WALK);
        }
      }
      // 지난 장면에 더한 고개 돌림을 먼저 빼 둔다: 동작이 머리를 지금 값에서 목표로 서서히 옮기는 식이면, 빼지 않을 때 계속 쌓인다
      const head = char.villager.rig.head;
      head.rotation.y -= cat.headAdd ?? 0;
      char.update(dt);
      updateCatBody(char.villager.rig, char.time);
      // 고개 돌리기: 동작이 정한 머리 방향 위에 더한다 (매 장면 동작이 다시 정하므로 쌓이지 않는다)
      cat.headYaw = THREE.MathUtils.lerp(cat.headYaw ?? 0, headYaw, Math.min(1, dt * 6));
      cat.headAdd = cat.headYaw;
      head.rotation.y += cat.headAdd;
    }
  }

  return { group, cats, update, get list() { return cats.map((c) => c.char); } };
}
