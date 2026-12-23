// 날아가는 화살: 활을 놓는 순간(bowRelease 의 타격 시점) 쏜 사람 손에 든 활에서 바라보는 쪽으로 날아간다.
// 내 화살이든 다른 학생의 화살이든 모두 각자 화면에서 똑같이 날려 보고, 맞았는지는 main.js 가 정한다 (hit 콜백).
import * as THREE from 'three';
import { makeArrow, makeStar, ARROW_LEN, WAND_TOP } from './villager/equipment.js';
import { FX } from './fx.js';
import { syncToon } from './villager/toon.js';
import { curveDrop } from './materials.js';
import { makeFireball, FIRE_PARTS } from './fireball-mesh.js';
import { makeFlake } from './villager/frostbook.js';
import { BOLT, WORLD, inField, isBlocked, TOOLS, bowSpec, SKILLS } from '../../shared/world.js';
import { inArena, arenaShotBlocked, DUEL_RANGE } from '../../shared/duel.js';

const SCALE = 1.7; // 캐릭터 크기 배율 (character.js 와 같게)
const OUTLINE_SCALE = 0.65;
const GRAVITY = 1.2; // 아주 살짝만 떨어진다 (m/초²): 사거리(20m) 끝까지 거의 땅과 나란히 날아간다
// 시위를 덜 당겨 쏜 화살 (power: 당긴 정도 0~1, 끝까지 당기면 1)
//  느리게 나가고 빨리 떨어져 사거리 안에서 땅에 꽂힌다: 거의 안 당기면 3m 쯤, 반쯤 당기면 6m 쯤, 80% 당기면 13m 쯤
//  쏘는 방향도 덜 당길수록 좌우·위아래로 흔들린다 (끝까지 당기면 겨눈 곳 그대로)
const WEAK = {
  speed: 0.4, // 거의 안 당겼을 때 속도 비율 (끝까지 당기면 1)
  gravity: 9, // 덜 당긴 만큼 더 세게 떨어진다 (m/초², power 0 일 때 더하는 값)
  yaw: 0.2, // 좌우로 흔들리는 최대 각 (라디안, 약 11°)
  pitch: 0.06, // 위아래로 흔들리는 최대 각
};
const STEP = 0.12; // 한 번에 검사하는 거리 (m): 빠른 화살이 작은 몬스터를 건너뛰지 않게
const STUCK_TIME = 3; // 땅·나무에 박힌 채 남아 있는 시간 (초)
// 대결장에서 꽂힌 화살: 이 배로 크게 (진짜 활 화살만큼, 깃이 잘 보이게) 그리고 꼬리를 살짝 늘어뜨린다
// (쏜 자리에서 보면 곧게 꽂힌 화살은 꽁무니만 보여 점처럼 보여서). droop: 꼬리가 처지는 정도 · side: 옆으로 기우는 정도
// floor: 바닥에 꽂힐 때 바닥과 이루는 가장 작은 각 (눈높이에서 비스듬히 쏘면 거의 누워 풀에 묻혀 안 꽂힌 것처럼 보여서 세운다)
const ARENA_STUCK = { scale: SCALE * 1.6, droop: 0.22, side: 0.14, floor: 0.6 };
const ARENA_STUCK_TIME = 10; // 대결장: 엄폐물·바닥에 꽂힌 화살은 더 오래 남는다 (어디에 꽂혔는지 보이게)
// 조준 길잡이 선: 선 굵기(m)·꺾는 간격(m)·활 앞 빈 거리(m)·흐린 정도·최대 마디 수
const GUIDE = { width: 0.025, gap: 0.25, skip: 0.8, opacity: 0.5, max: 100, hitColor: [1, 0.15, 0.1] }; // hitColor: 몬스터에 닿을 때 (빨강)
const STAR_SCALE = 1.5; // 날아가는 표창 크기 (손에 쥔 것의 배: 멀리서도 보이게)
const STAR_SPIN = 28; // 날아가는 표창이 도는 빠르기 (라디안/초)
const MAX = 40; // 한꺼번에 있을 수 있는 화살 수 (넘으면 오래된 것부터 치운다)

const v = new THREE.Vector3();
// 마법 에너지 볼 (시안 bolt.html ④ 에서 도는 빛을 뺀 것): 하얀 심 + 흐린 파란 겉껍질
// 조명 없이도 밝고, 모든 볼이 모양·재질을 나눠 쓴다. +Z 가 날아가는 쪽 (place 가 lookAt 으로 돌린다)
const BOLT_PARTS = [
  [new THREE.SphereGeometry(0.08, 12, 8), new THREE.MeshBasicMaterial({ color: '#f4fdff' })],
  [new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshBasicMaterial({ color: '#7dd6ff', transparent: true, opacity: 0.5, depthWrite: false })],
];
// 나무 스태프(화염술사)로 쏜 볼: 파이어볼을 마법 볼 크기로 줄인 작은 불덩이 (불꽃 혀·불꼬리·불씨가 그대로 일렁인다)
const FIRE_BOLT_SCALE = 0.6;
// 나무 마법책(빙결술사)으로 쏜 볼: 날카로운 얼음 조각. 길쭉한 팔면체 심(밝은 하늘빛) + 반투명 얼음 껍질 + 옆에 붙은 작은 조각 둘, 날아가며 빙글 돈다
const ICE_BOLT = {
  core: new THREE.MeshBasicMaterial({ color: '#e8f8ff' }),
  shell: new THREE.MeshBasicMaterial({ color: '#7fd0ff', transparent: true, opacity: 0.55, depthWrite: false }),
  side: new THREE.MeshBasicMaterial({ color: '#b8e6ff' }),
  geo: new THREE.OctahedronGeometry(1, 0).scale(0.045, 0.045, 0.22),
  shellGeo: new THREE.OctahedronGeometry(1, 0).scale(0.075, 0.075, 0.3).translate(0, 0, -0.02),
  sideGeo: new THREE.OctahedronGeometry(1, 0).scale(0.022, 0.022, 0.1),
  flake: new THREE.MeshBasicMaterial({ color: '#f0faff', transparent: true, opacity: 0.9, depthWrite: false }),
};
function makeIceBolt() {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  g.add(spin);
  spin.add(new THREE.Mesh(ICE_BOLT.geo, ICE_BOLT.core), new THREE.Mesh(ICE_BOLT.shellGeo, ICE_BOLT.shell));
  for (const k of [-1, 1]) { // 뒤쪽 옆으로 비스듬히 붙은 작은 조각 (가시처럼)
    const s = new THREE.Mesh(ICE_BOLT.sideGeo, ICE_BOLT.side);
    s.position.set(k * 0.04, 0, -0.07);
    s.rotation.y = k * 0.45;
    spin.add(s);
  }
  // 눈꽃 결정 셋: 조각 둘레를 돌며 뒤로 흩날린다 (살짝만)
  const flakes = [0, 1, 2].map(() => { const f = makeFlake(ICE_BOLT.flake); g.add(f); return f; });
  g.userData.animate = (t) => {
    spin.rotation.z = t * 9;
    flakes.forEach((f, i) => {
      const u = (t * 2.2 + i / 3) % 1, a = t * 7 + (i / 3) * Math.PI * 2;
      f.position.set(Math.cos(a) * (0.07 + u * 0.05), Math.sin(a) * (0.07 + u * 0.05), 0.05 - u * 0.35);
      f.rotation.set(t * 3 + i, t * 4, 0);
      f.scale.setScalar(0.07 * Math.sin(Math.PI * u) + 0.01);
    });
  };
  return g;
}
// 아이스 애로우: 냉기 화살. +Z 가 날아가는 쪽 (place 가 lookAt 으로 돌린다)
//  · 화살촉: 각진 얼음 촉(밝은 심 + 반투명 껍질), 뿌리에 뒤로 젖힌 얼음 가시 셋
//  · 화살대: 가는 얼음 막대, 그 둘레를 서리 결정 조각 넷이 나선으로 감아 돈다
//  · 깃: 얇은 얼음 결정 셋 (빙글 돈다)
//  · 냉기: 뒤로 하얗게 피어오르며 흩어지는 안개 + 흩날리는 눈꽃
const FROST_ARROW = {
  core: new THREE.MeshBasicMaterial({ color: '#f4fcff' }),
  head: new THREE.MeshBasicMaterial({ color: '#3aa8f0', transparent: true, opacity: 0.7, depthWrite: false }),
  shaft: new THREE.MeshBasicMaterial({ color: '#7cc8f4', transparent: true, opacity: 0.9 }),
  fin: new THREE.MeshBasicMaterial({ color: '#9fdcff', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
  edge: new THREE.MeshBasicMaterial({ color: '#1f78c8', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.BackSide }),
  shard: new THREE.MeshBasicMaterial({ color: '#e8f8ff' }),
  headGeo: new THREE.ConeGeometry(0.05, 0.2, 6).rotateX(Math.PI / 2).translate(0, 0, 0.12),
  coreGeo: new THREE.ConeGeometry(0.026, 0.16, 6).rotateX(Math.PI / 2).translate(0, 0, 0.11),
  barbGeo: new THREE.ConeGeometry(0.014, 0.07, 4).rotateX(-Math.PI / 2),
  shaftGeo: new THREE.CylinderGeometry(0.011, 0.014, 0.42, 6).rotateX(Math.PI / 2).translate(0, 0, -0.18),
  finGeo: (() => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.055, -0.03); sh.lineTo(0.05, -0.13); sh.lineTo(0, -0.1); sh.lineTo(0, 0); return new THREE.ShapeGeometry(sh).rotateX(Math.PI / 2).rotateY(0); })(),
  shardGeo: new THREE.OctahedronGeometry(1, 0).scale(0.012, 0.012, 0.03),
  mist: null,
};
function mistTex() { // 가운데가 진하고 가장자리로 흐려지는 둥근 안개
  if (FROST_ARROW.mist) return FROST_ARROW.mist;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)');
  gr.addColorStop(0.45, 'rgba(220,244,255,0.45)');
  gr.addColorStop(1, 'rgba(200,236,255,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  FROST_ARROW.mist = new THREE.CanvasTexture(c);
  return FROST_ARROW.mist;
}
function makeIceArrow() {
  const F = FROST_ARROW;
  const g = new THREE.Group();
  g.name = '아이스애로우';
  const spin = new THREE.Group();
  g.add(spin);
  const rim = new THREE.Mesh(F.headGeo, F.edge); // 촉 테두리: 조금 큰 짙은 파랑 뒷면 → 밝은 촉 둘레에 진한 선이 생겨 또렷하다
  rim.scale.setScalar(1.12);
  spin.add(new THREE.Mesh(F.coreGeo, F.core), new THREE.Mesh(F.headGeo, F.head), rim, new THREE.Mesh(F.shaftGeo, F.shaft));
  const glowM = new THREE.SpriteMaterial({ map: mistTex(), color: '#6fc4ff', transparent: true, opacity: 0.75, depthWrite: false }); // 촉 둘레 냉기 빛
  const glow = new THREE.Sprite(glowM);
  glow.position.z = 0.1;
  g.add(glow);
  for (let i = 0; i < 3; i++) { // 촉 뿌리의 뒤로 젖힌 얼음 가시
    const a = (i / 3) * Math.PI * 2;
    const b = new THREE.Mesh(F.barbGeo, F.shard);
    b.position.set(Math.cos(a) * 0.04, Math.sin(a) * 0.04, 0.0);
    b.rotation.set(-Math.sin(a) * 0.5, Math.cos(a) * 0.5, 0);
    spin.add(b);
  }
  for (let i = 0; i < 3; i++) { // 얼음 깃
    const fin = new THREE.Mesh(F.finGeo, F.fin);
    fin.position.z = -0.27;
    fin.rotation.z = (i / 3) * Math.PI * 2;
    spin.add(fin);
  }
  const shards = []; // 화살대를 나선으로 감아 도는 서리 조각
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(F.shardGeo, F.shard); g.add(m); shards.push(m); }
  const mats = [glowM];
  const mist = []; // 뒤로 피어오르는 냉기 안개 (늘 카메라를 보는 그림)
  for (let i = 0; i < 9; i++) {
    const m = new THREE.SpriteMaterial({ map: mistTex(), color: '#e8f8ff', transparent: true, depthWrite: false });
    mats.push(m);
    const sp = new THREE.Sprite(m);
    g.add(sp);
    mist.push(sp);
  }
  const flakes = [0, 1, 2, 3].map(() => { const f = makeFlake(ICE_BOLT.flake); g.add(f); return f; });
  g.userData.animate = (t) => {
    spin.rotation.z = t * 6;
    glow.scale.setScalar(0.2 * (1 + Math.sin(t * 18) * 0.08));
    shards.forEach((m, i) => { // 촉 쪽에서 깃 쪽으로 나선을 그리며 흘러간다
      const u = (t * 1.8 + i / 4) % 1, a = t * 10 + i * 1.57;
      m.position.set(Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.05 - u * 0.36);
      m.rotation.set(0, 0, a);
      m.scale.setScalar(Math.sin(Math.PI * u) * 1.2 + 0.1);
    });
    mist.forEach((sp, i) => { // 깃 뒤에서 생겨 뒤로 밀려나며 커지고 옅어진다
      const u = (t * 2.4 + i / 9) % 1;
      sp.position.set(Math.sin(i * 2.3 + t * 3) * 0.03 * u, Math.cos(i * 1.7 + t * 2) * 0.03 * u, -0.22 - u * 0.5);
      sp.scale.setScalar(0.1 + u * 0.24);
      sp.material.opacity = 0.8 * (1 - u) * Math.min(1, u * 6);
    });
    flakes.forEach((f, i) => {
      const u = (t * 1.6 + i / 4) % 1, a = i * 1.57 + t * 4;
      f.position.set(Math.cos(a) * (0.06 + u * 0.08), Math.sin(a) * (0.06 + u * 0.08), -0.1 - u * 0.5);
      f.rotation.set(t * 3 + i, t * 4, 0);
      f.scale.setScalar(0.06 * Math.sin(Math.PI * u) + 0.01);
    });
  };
  g.userData.dispose = () => mats.forEach((m) => m.dispose());
  return g;
}
export function makeBolt(fire = false, ice = false, arrow = false) {
  if (arrow) return makeIceArrow();
  if (ice) return makeIceBolt();
  const g = new THREE.Group();
  if (fire) {
    const f = makeFireball();
    f.scale.setScalar(FIRE_BOLT_SCALE);
    g.add(f);
    g.userData.animate = f.userData.animate;
    return g;
  }
  for (const [geo, m] of BOLT_PARTS) g.add(new THREE.Mesh(geo, m));
  return g;
}
// 파이어볼·플레임볼 화염 구체 모양은 fireball-mesh.js (지팡이 끝에 모이는 구체도 같이 쓴다)

// 볼이 터질 때 (맞았을 때·막혔을 때·사거리 끝): 하얀 번쩍임이 부풀며 사라지고, 파란 껍질이 조금 퍼지며 옅어지고,
// 작은 빛 조각들이 사방으로 튀며 작아진다. update(dt) 가 false 를 돌려주면 끝 (scene 에서 빼는 것은 부른 쪽)
const BURST_TIME = 0.3;
const BURST_R = 0.45; // 껍질이 퍼지는 반지름 (보이는 크기만. 맞는 범위는 BOLT.splash)
const SPARK_GEO = new THREE.SphereGeometry(0.03, 6, 4);
const SPARK_MAT = new THREE.MeshBasicMaterial({ color: '#d8f5ff' });
export function makeBurst(at, size = 1) {
  const g = new THREE.Group();
  g.position.copy(at);
  g.scale.setScalar(size); // 다 모아 쏜 큰 볼은 크게 터진다
  const flash = new THREE.Mesh(BOLT_PARTS[0][0], BOLT_PARTS[0][1].clone()); // 흐려지게 하려고 재질은 터질 때마다 따로
  flash.material.transparent = true;
  const shell = new THREE.Mesh(BOLT_PARTS[1][0], BOLT_PARTS[1][1].clone());
  g.add(flash, shell);
  const sparks = [];
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Mesh(SPARK_GEO, SPARK_MAT);
    s.userData.v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize().multiplyScalar(1 + Math.random() * 0.8);
    g.add(s);
    sparks.push(s);
  }
  let t = 0;
  return {
    obj: g,
    update(dt) {
      t += dt;
      const k = Math.min(1, t / BURST_TIME);
      const out = 1 - (1 - k) ** 3; // 처음에 빠르게 퍼지고 끝에서 느려진다
      flash.scale.setScalar(1 + out * 0.8);
      flash.material.opacity = 1 - Math.min(1, k * 1.6);
      shell.scale.setScalar(1 + out * (BURST_R / 0.13 - 1)); // 껍질 반지름 0.13 → BURST_R
      shell.material.opacity = 0.6 * (1 - k);
      for (const s of sparks) {
        s.position.addScaledVector(s.userData.v, dt);
        s.userData.v.multiplyScalar(1 - 4 * dt); // 공기에 막혀 느려진다
        s.scale.setScalar(1 - k);
      }
      if (k < 1) return true;
      flash.material.dispose();
      shell.material.dispose();
      return false;
    },
  };
}
// 얼음 조각이 깨질 때: 하늘빛 번쩍임이 부풀며 사라지고, 얼음 파편이 사방으로 튀었다가 떨어지며 작아진다
const SHARD_GEO = new THREE.OctahedronGeometry(1, 0).scale(0.018, 0.04, 0.018);
const SHARD_MAT = new THREE.MeshBasicMaterial({ color: '#cdeeff' });
export function makeIceBurst(at, size = 1) {
  const g = new THREE.Group();
  g.position.copy(at);
  g.scale.setScalar(size);
  const flash = new THREE.Mesh(BOLT_PARTS[1][0], ICE_BOLT.shell.clone());
  g.add(flash);
  const shards = [];
  for (let i = 0; i < 12; i++) {
    const s = new THREE.Mesh(SHARD_GEO, SHARD_MAT);
    s.userData.v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.7, Math.random() - 0.5).normalize().multiplyScalar(1.2 + Math.random() * 1.2);
    s.userData.r = new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(14);
    g.add(s);
    shards.push(s);
  }
  let t = 0;
  const END = 0.5;
  return {
    obj: g,
    update(dt) {
      t += dt;
      const k = Math.min(1, t / END);
      flash.scale.setScalar(1 + (1 - (1 - Math.min(1, k * 2)) ** 3) * 2.2);
      flash.material.opacity = 0.7 * (1 - Math.min(1, k * 2));
      for (const s of shards) {
        s.userData.v.y -= 6 * dt; // 떨어진다
        s.position.addScaledVector(s.userData.v, dt);
        s.rotation.x += s.userData.r.x * dt; s.rotation.y += s.userData.r.y * dt;
        s.scale.setScalar(1 - k * k);
      }
      if (k < 1) return true;
      flash.material.dispose();
      return false;
    },
  };
}
// 화염 폭발 (파이어볼): 노란 번쩍임 → 주황 불덩이가 터지는 둘레(radius m)의 반쯤까지 부풀며 붉게 사그라들고,
// 땅에 불의 고리가 radius 까지 번지며, 불똥이 사방으로 튀어 오른다
const FIRE_BURST_TIME = 0.55;
const EMBER_MAT = new THREE.MeshBasicMaterial({ color: '#ffb347' });
const RING_GEO = new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2);
// big: 플레임볼 폭발 — 불티가 훨씬 많이·높이·멀리 튀고 오래 남아 반짝이며 떨어진다 (불똥 크기도 들쭉날쭉, 둘레로 낮게 퍼지는 불티 한 무리 더)
const EMBER_MATS = [EMBER_MAT, new THREE.MeshBasicMaterial({ color: '#ff7a24' }), new THREE.MeshBasicMaterial({ color: '#ffd27a' })];
export function makeFireBurst(at, radius, big = false) {
  const g = new THREE.Group();
  g.position.copy(at);
  const mat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
  const flash = new THREE.Mesh(FIRE_PARTS[0][0], mat('#fff1b0', 1));
  const ball = new THREE.Mesh(FIRE_PARTS[1][0], mat('#ff8a2a', 0.85));
  const ring = new THREE.Mesh(RING_GEO, mat('#ff6a1f', 0.6));
  ring.position.y = 0.05 - at.y; // 땅 위에 눕힌다
  g.add(flash, ball, ring);
  const embers = [];
  const spawn = (n, up, out, life, size) => {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(SPARK_GEO, big ? EMBER_MATS[i % 3] : EMBER_MAT);
      const a = Math.random() * Math.PI * 2;
      s.userData.v = new THREE.Vector3(Math.cos(a), up[0] + Math.random() * up[1], Math.sin(a)).multiplyScalar(radius * (out[0] + Math.random() * out[1]));
      s.userData.life = life[0] + Math.random() * life[1];
      s.userData.size = size[0] + Math.random() * size[1];
      s.userData.ph = Math.random() * 9;
      s.scale.setScalar(s.userData.size);
      g.add(s);
      embers.push(s);
    }
  };
  if (big) {
    spawn(46, [0.7, 1.1], [0.6, 1.0], [0.8, 0.6], [3, 3.5]); // 높이 솟았다가 반짝이며 떨어지는 불티
    spawn(30, [0.15, 0.4], [0.9, 0.8], [0.45, 0.4], [2.2, 2]); // 둘레로 낮게 쫙 퍼지는 불티
  } else spawn(18, [0.6, 1.2], [0.8, 0.8], [FIRE_BURST_TIME, 0], [1.6, 0]);
  const END = big ? 1.4 : FIRE_BURST_TIME;
  let t = 0;
  return {
    obj: g,
    update(dt) {
      t += dt;
      const k = Math.min(1, t / FIRE_BURST_TIME);
      const out = 1 - (1 - k) ** 3;
      flash.scale.setScalar(1 + out * (big ? 9 : 6));
      flash.material.opacity = 1 - Math.min(1, k * 2.5);
      ball.scale.setScalar(1 + out * (radius * 0.5 / 0.12 - 1)); // 불덩이 반지름 0.12 (FB.heart) → 둘레의 반
      ball.material.color.setRGB(1, 0.54 - 0.3 * k, 0.16 - 0.1 * k); // 주황 → 붉게
      ball.material.opacity = 0.85 * (1 - k) ** 1.5;
      ring.scale.setScalar(Math.max(0.01, out * radius));
      ring.material.opacity = 0.6 * (1 - k);
      for (const s of embers) {
        const u = s.userData;
        s.position.addScaledVector(u.v, dt);
        u.v.y -= (big ? 9 : 6) * dt; // 큰 폭발 불티는 높이 솟았다가 둘레로 쏟아진다
        u.v.multiplyScalar(1 - (big ? 1.6 : 2.5) * dt);
        const left = Math.max(0, 1 - t / u.life);
        s.scale.setScalar(u.size * left * (big ? 0.75 + 0.25 * Math.sin(t * 40 + u.ph) : 1)); // 큰 폭발 불티는 반짝반짝
      }
      if (t < END) return true;
      for (const m of [flash, ball, ring]) m.material.dispose();
      return false;
    },
  };
}

// 음유시인 음파 (하프 기본 공격): 하늘빛 고리 넷이 줄지어 나아가며 커진다. 맞은 자리는 맨 앞 고리(원점) · 다른 시안은 client/_waves.html
const WAVE = { rings: 4, gap: 0.42, late: 0.08, geo: new THREE.PlaneGeometry(1, 1), mat: null };
function waveMat() {
  if (WAVE.mat) return WAVE.mat;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  for (const [w, color, a] of [[26, '#2a8fd6', 0.35], [17, '#49b6f5', 1], [9, '#86d6ff', 1]]) { // 번진 빛 → 테두리 → 하늘색 속 (흰색은 넣지 않는다)
    g.globalAlpha = a; g.lineWidth = w; g.strokeStyle = color;
    g.beginPath(); g.arc(128, 128, 108, 0, Math.PI * 2); g.stroke();
  }
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  return (WAVE.mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
}
const wQ = new THREE.Quaternion(), wN = new THREE.Vector3(), AHEAD = new THREE.Vector3(0, 0, 1);
function makeWave(life) {
  const g = new THREE.Group();
  const rings = Array.from({ length: WAVE.rings }, () => { const m = new THREE.Mesh(WAVE.geo, waveMat().clone()); m.renderOrder = 3; g.add(m); return m; }); // 재질은 하나씩 따로 옅어지게
  g.userData.animate = (age) => {
    if (FX.cam) { // 고리 면은 나아가는 쪽(뒤에서 보면 그 반대쪽)을 보되 카메라 쪽으로 조금 돌린다: 옆에서도 선으로 납작해지지 않게
      wN.copy(AHEAD).applyQuaternion(wQ.copy(g.quaternion).invert().multiply(FX.cam.quaternion)); // 무리(g) 안에서 본 카메라 쪽
      wN.multiplyScalar(0.4).addScaledVector(AHEAD, wN.z < 0 ? -0.6 : 0.6).normalize();
      wQ.setFromUnitVectors(AHEAD, wN);
    }
    const k = Math.min(1, age / life), end = 1 - THREE.MathUtils.smoothstep(k, 0.65, 1);
    rings.forEach((m, i) => {
      const t = Math.max(0, age - i * WAVE.late), out = 1 - (1 - Math.min(1, t / 0.3)) ** 2; // 하나씩 늦게 피어난다
      m.quaternion.copy(wQ);
      m.position.z = -i * WAVE.gap * out;
      m.scale.setScalar((1.25 - i * 0.24) * (0.25 + 0.75 * out) * (1 + 0.08 * Math.sin(age * 24 - i * 1.5))); // 커지며 잘게 떨린다
      m.material.opacity = 0.55 * (1 - i * 0.2) * Math.min(1, t / 0.05) * end; // 0.55: 전체 짙기 (뒤가 비치게)
    });
  };
  g.userData.dispose = () => rings.forEach((m) => m.material.dispose());
  return g;
}

// 화살이 날아가다 막히는 곳: 마을은 나무·바위·건물 둘레(강·바다 위는 지나간다), 들판은 들판 벽, 대결장은 엄폐물 높이까지 (y: 높이)
const blocked = (x, z, y, covers = true) => (inArena(x, z) ? arenaShotBlocked(x, z, y, covers) : inField(x, z) ? isBlocked(x, z, 0) : WORLD.colliders.some((c) => Math.hypot(x - c.x, z - c.z) < c.r));

// hit(화살, 쏜 캐릭터, 내 화살인지) → 맞았으면 true (화살은 사라진다)
// onBurst(볼, 터진 자리): 볼이 터질 때 (둘레의 대상을 맞히는 것은 main.js)
// coverRay(a, b): 대결장에서 화살이 a→b 로 지나가며 엄폐물 그린 모양에 닿은 자리 (client/src/duel.js). 닿은 자리에 박힌다
// onFly(a): 백발백중 화살이 날아가는 매 장면 (빛 꼬리)
// seek(a): 석궁 볼트(a.cross)·백발백중 화살(a.sure)이 휘어 갈 과녁 자리 {x, z} (없으면 null). 볼트는 날아가며 그쪽으로 SEEK_TURN 만큼씩 꺾인다
const SEEK_TURN = 2.5; // 초당 꺾는 최대 각 (라디안): 부드럽게 휜다
const STAR_SEEK = { turn: 0.8, max: 0.07 }; // 표창: 아주 살짝만 휜다 (초당 약 46° · 한 발에 4° 까지)
const SEEK_MAX = 0.2; // 한 발이 처음 쏜 쪽에서 휠 수 있는 가장 큰 각 (라디안, 약 11°): 과녁 옆에서 갈고리처럼 꺾이지 않게
const CROSS_SEEK = { turn: SEEK_TURN, max: SEEK_MAX };
export function createArrows(scene, hit, onBurst, coverRay = null, seek = null, onFly = null) {
  const list = [];
  const bursts = [];
  const addBurst = (b) => { scene.add(b.obj); bursts.push(b); };
  const walk = []; // update 에서 도는 화살 (list 를 옮겨 둔 것)

  function remove(a, pop = true) {
    a.mesh.removeFromParent(); // 몸에 꽂힌 화살은 그 관절 아래에 있다
    if (a.bolt && pop) { // 볼은 사라지는 자리(화면에 그린 자리)에서 펑
      const at = a.tip ?? a.mesh.position;
      const b = a.fire ? makeFireBurst(at, a.fire, a.skill === 'flameball') : a.weapon === 'flameStaff' ? makeFireBurst(at, BOLT.splash * a.size) : a.weapon === 'frostBook' ? makeIceBurst(at, a.size) : makeBurst(at, a.size); // 나무 마법책 얼음 조각은 깨지며 파편 // 나무 스태프 볼도 파이어볼처럼 불꽃 폭발 (크기는 볼이 맞히는 둘레만큼)
      addBurst(b);
      onBurst?.(a, at);
    }
    a.mesh.userData.dispose?.(); // 냉기 화살의 안개 재질 (화살마다 따로 옅어진다)
    if (!a.bolt && !a.wave) a.mesh.traverse((x) => x.geometry?.dispose()); // 재질은 두어 셰이더를 다시 컴파일하지 않게 (equipment.js attachEquipment 참고)
    list.splice(list.indexOf(a), 1);
  }

  // 화면에 놓기: 평평한 땅 기준 자리를 둥근 지평선만큼 내리고, 조금 앞의 (내린) 자리를 바라보게 해 땅의 굽이를 따라 눕힌다
  const ahead = new THREE.Vector3();
  // 볼이 지금 있는 자리: 몸 가운데 줄 위의 자리(a.pos)에, 지팡이 끝에서 벌어진 만큼(a.off)을 BOLT_MERGE 초 동안 부드럽게 줄여 더한다
  // (지팡이 끝에서 출발해 날아가며 자연스럽게 정면 줄로 모인다)
  const BOLT_MERGE = 0.3;
  const boltAt = (a, out) => {
    out.copy(a.pos);
    if (a.off) out.addScaledVector(a.off, 1 - THREE.MathUtils.smoothstep(a.age, 0, BOLT_MERGE));
    return out;
  };
  const here = new THREE.Vector3();
  function place(a) {
    const p = a.bolt ? boltAt(a, here) : a.pos;
    a.mesh.position.copy(p).setY(p.y - curveDrop(p.x, p.z));
    if (a.stuck < 0) a.look = (a.look ??= new THREE.Vector3()).copy(a.vel).normalize(); // 날아가는 동안은 제 벡터를 고쳐 쓴다 (꽂히면 stick 이 새로 줌)
    ahead.copy(p).addScaledVector(a.look, 0.3);
    ahead.y -= curveDrop(ahead.x, ahead.z);
    a.mesh.lookAt(ahead);
  }

  // 조준 길잡이: 활을 당기는 동안 지금 놓으면 화살이 날아갈 길을 희미하고 가느다란 선으로 보여 준다
  // (덜 당겨 생기는 좌우·위아래 흔들림은 빼고 가운데 길만. 땅·나무·맞을 수 있는 대상에 닿거나 사거리 끝에서 멈춘다)
  // touches(x, y, z): 화살촉이 그 자리(화면에 그린 높이)에 오면 무엇에 맞는지 ('monster'·'person'·null, 맞히지는 않고 묻기만)
  // 몬스터에 닿으면 선 전체가 빨갛게 바뀐다 (지금 놓으면 맞는다는 표시)
  // 선은 땅과 나란히 누운 얇은 띠: 마디마다 날아가는 방향의 옆으로 반 굵기씩 두 점을 놓아 잇는다. 끝으로 갈수록 옅어진다
  const gGeo = new THREE.BufferGeometry();
  const gVerts = new Float32Array((GUIDE.max + 1) * 2 * 3);
  const gCols = new Float32Array((GUIDE.max + 1) * 2 * 4).fill(1);
  const gIdx = [];
  for (let i = 0; i < GUIDE.max; i++) { const a = i * 2; gIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  gGeo.setIndex(gIdx);
  gGeo.setAttribute('position', new THREE.BufferAttribute(gVerts, 3).setUsage(THREE.DynamicDrawUsage));
  gGeo.setAttribute('color', new THREE.BufferAttribute(gCols, 4).setUsage(THREE.DynamicDrawUsage));
  const guide = new THREE.Mesh(gGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: GUIDE.opacity, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
  guide.frustumCulled = false;
  guide.renderOrder = 1;
  guide.visible = false;
  scene.add(guide);
  // 숨긴 견본 화살 하나 (shoot 과 똑같이 만든 것): 날아가는 화살의 깃 재질은 활을 쥘 때와 달라,
  // 없으면 로딩 화면의 셰이더 미리 준비(main.js warmStep)가 못 보고 첫 화살을 쏠 때 셰이더를 새로 만들었다 (2026-12-02 로컬 점검)
  const sampleArrow = makeArrow();
  sampleArrow.scale.setScalar(SCALE);
  syncToon(sampleArrow, true, OUTLINE_SCALE);
  sampleArrow.visible = false;
  scene.add(sampleArrow);
  const gPos = new THREE.Vector3();
  const gVel = new THREE.Vector3();
  const gTip = new THREE.Vector3();
  const pts = []; // 이번 길의 마디 자리 [x, y, z] (화면에 그릴 높이)
  function aimGuide(char, power, touches) {
    if (!char) { guide.visible = false; return; }
    const spec = bowSpec(TOOLS[char.tool]);
    const weak = 1 - Math.min(1, Math.max(0, power));
    const rot = char.targetRot;
    gVel.set(Math.sin(rot), 0, Math.cos(rot));
    const at = char.villager.rig.leftSocket.getWorldPosition(gPos);
    at.y += curveDrop(at.x, at.z);
    gPos.addScaledVector(gVel, -0.15); // shoot 과 같은 출발 자리 (꼬리)
    gVel.multiplyScalar(spec.speed * (1 - (1 - WEAK.speed) * weak));
    const gravity = GRAVITY * spec.fall + WEAK.gravity * weak ** 1.5;
    const dt = 1 / 120;
    let flown = 0;
    let next = GUIDE.skip; // 활 바로 앞은 비워 두고 여기서부터 선을 긋는다
    pts.length = 0;
    let target = null;
    while (pts.length <= GUIDE.max) {
      gVel.y -= gravity * dt;
      const step = gVel.length() * dt;
      gPos.addScaledVector(gVel, dt);
      flown += step;
      gTip.copy(gVel).normalize().multiplyScalar(ARROW_LEN * SCALE).add(gPos);
      const drawY = Math.max(0.03, gTip.y) - curveDrop(gTip.x, gTip.z);
      target = touches?.(gTip.x, drawY, gTip.z) ?? null;
      const end = gTip.y <= 0.01 || blocked(gTip.x, gTip.z, gTip.y) || flown > spec.range || !!target;
      if (flown >= next || end) {
        pts.push([gTip.x, drawY, gTip.z]);
        next += GUIDE.gap;
      }
      if (end) break;
    }
    const n = pts.length;
    if (n < 2) { guide.visible = false; return; }
    const [r, g, b] = target === 'monster' ? GUIDE.hitColor : [1, 1, 1];
    const half = GUIDE.width / 2;
    // 날아가는 쪽의 옆 방향 (땅과 나란히): 곧게 쏘면 거의 그대로라 한 번만 구한다
    const sx = Math.cos(rot) * half;
    const sz = -Math.sin(rot) * half;
    for (let i = 0; i < n; i++) {
      const [x, y, z] = pts[i];
      gVerts.set([x + sx, y, z + sz, x - sx, y, z - sz], i * 6);
      const a = i === 0 ? 0 : 1 - 0.7 * (i / (n - 1)); // 시작은 스며 나오듯, 끝으로 갈수록 옅게
      gCols.set([r, g, b, a, r, g, b, a], i * 8);
    }
    gGeo.setDrawRange(0, (n - 1) * 6);
    gGeo.attributes.position.needsUpdate = true;
    gGeo.attributes.color.needsUpdate = true;
    guide.visible = true;
  }

  // 꽂기: 촉 끝이 tipIn 자리에 박힌 채로 멈춘다. 대결장 화살은 크게 그리고, 엄폐물에 꽂힌 것은 꼬리를 살짝 늘어뜨린다 (droop)
  function stick(a, tipIn, droop, floor = false) {
    const d = a.vel.clone().normalize();
    let len = a.star ? 0 : ARROW_LEN * SCALE; // 표창은 가운데가 원점
    if (a.arena) {
      len = ARROW_LEN * ARENA_STUCK.scale;
      a.mesh.scale.setScalar(ARENA_STUCK.scale);
      if (!a.outlined) { syncToon(a.mesh, true, OUTLINE_SCALE); a.outlined = true; } // 1인칭 화살은 날 때 윤곽선이 없다
      if (droop) {
        d.y += ARENA_STUCK.droop;
        d.x += (Math.random() - 0.5) * 2 * ARENA_STUCK.side;
        d.z += (Math.random() - 0.5) * 2 * ARENA_STUCK.side;
        d.normalize();
      }
      if (floor && d.y > -Math.sin(ARENA_STUCK.floor)) { // 바닥: 나아가던 쪽은 그대로, 세워서 꽂는다
        const h = Math.hypot(d.x, d.z) || 1;
        const c = Math.cos(ARENA_STUCK.floor) / h;
        d.set(d.x * c, -Math.sin(ARENA_STUCK.floor), d.z * c);
      }
    }
    a.look = d;
    a.pos.copy(tipIn).addScaledVector(d, -len);
    a.stuck = 0;
  }

  // 사람 몸에 꽂기 (대결장): 맞은 자리 at 에 촉이 박히게 놓고, 맞은 부위 관절(bone) 아래로 옮겨 그 사람이 움직이면 함께 따라간다
  function stickBody(a, { bone, at, mon = false }) {
    const d = a.vel.clone().normalize();
    if (a.star) { // 표창: 기울기 그대로 맞은 몬스터(또는 사람) 몸 겉에 조금 박혀 함께 움직인다 (돌기는 멈춘다)
      // 맞음 판정은 몸 둘레 0.4m 라 그 자리에 두면 허공에 꽂힌다: 몸 가운데 쪽으로 광선을 쏴 닿은 겉면에 붙인다
      if (mon) {
        bone.updateMatrixWorld(true);
        const from = a.mesh.getWorldPosition(new THREE.Vector3());
        // 몸 모델만 (머리 위 화남 표시 같은 스프라이트는 광선이 못 다룬다 · 먼저 꽂힌 표창·화살은 건너뛴다)
        const body = [];
        const walk = (o) => { if (!o.visible || o.userData.stuckArrow) return; if (o.isMesh) body.push(o); o.children.forEach(walk); };
        walk(bone);
        const box = new THREE.Box3();
        body.forEach((m) => box.expandByObject(m));
        const c = box.getCenter(new THREE.Vector3());
        // 겨누는 곳을 몸 가운데에서 옆·위아래로 조금씩 흩는다: 늘 가운데로 쏘면 여러 개가 한 점에 겹쳐 박혀 어색했다
        const size = box.getSize(new THREE.Vector3());
        const side = new THREE.Vector3(c.z - from.z, 0, from.x - c.x);
        if (side.lengthSq() > 1e-8) c.addScaledVector(side.normalize(), (Math.random() - 0.5) * 0.7 * Math.min(size.x, size.z) / 2);
        c.y = THREE.MathUtils.clamp(from.y + (Math.random() - 0.5) * 0.6 * size.y / 2, box.min.y + 0.05, box.max.y - 0.05); // 날아온 높이 둘레 (몸 높이 안으로)
        const to = c.clone().sub(from);
        const len = to.length();
        if (len > 1e-4 && body.length) {
          to.divideScalar(len);
          const hitAt = new THREE.Raycaster(from, to, 0, len + 0.5).intersectObjects(body, false)[0];
          const at = hitAt ? hitAt.point.addScaledVector(to, 0.03) : c;
          a.mesh.position.copy(a.mesh.parent ? a.mesh.parent.worldToLocal(at) : at);
        }
      } else a.mesh.position.addScaledVector(d, 0.04);
      a.mesh.rotateX((Math.random() - 0.5) * 0.5); // 박힌 기울기도 하나하나 조금씩 다르게
      a.mesh.rotateZ((Math.random() - 0.5) * 0.5);
      a.mesh.updateMatrixWorld(true);
      bone.attach(a.mesh);
      a.mesh.userData.stuckArrow = true;
      a.stuck = 0;
      a.onBody = true;
      a.onMon = mon; // 몬스터에 꽂힌 것은 대결장 밖이라고 빠지지 않는다
      a.bodyAt = performance.now();
      return;
    }
    a.mesh.scale.setScalar(ARENA_STUCK.scale);
    if (!a.outlined) { syncToon(a.mesh, true, OUTLINE_SCALE); a.outlined = true; }
    a.mesh.position.copy(at).addScaledVector(d, 0.06 - ARROW_LEN * ARENA_STUCK.scale); // 맞은 자리에서 촉이 조금 더 들어간다
    a.mesh.lookAt(at.clone().addScaledVector(d, 1));
    a.mesh.updateMatrixWorld(true);
    bone.attach(a.mesh); // 세상 자리 그대로 관절 아래로
    a.mesh.userData.stuckArrow = true; // 몸 그림을 다시 합칠 때(Character.toon) 함께 합쳐지면 뺄 수 없게 되므로 빼 두라는 표시
    a.stuck = 0;
    a.onBody = true;
    a.bodyAt = performance.now();
  }

  const xz = (v) => [v.x, v.z];
  return {
    aimGuide,
    // 이 몸(root)에 꽂힌 화살을 모두 뺀다 (대결장에서 다시 일어날 때). age: 꽂힌 지 이만큼(ms) 지난 것만
    unstick(root, age = 0) {
      for (const a of [...list]) {
        if (!a.onBody || performance.now() - a.bodyAt < age) continue;
        let o = a.mesh.parent;
        while (o && o !== root) o = o.parent;
        if (o) remove(a, false);
      }
    },
    addBurst, // 터지는 이펙트 { obj, update(dt) → 살아 있나 } 를 장면에 넣고 끝날 때까지 돌린다 (불꽃 폭발: fire-nova.js)
    // char: 쏜 캐릭터 (Character), mine: 내 캐릭터가 쐈는지, pitch: 아래로 기울여 쏘는 각 (점프 공격)
    // bolt: 화살 대신 지팡이 끝에서 마법 에너지 볼 (떨어지지 않고 곧게 날아가며, 막히면 꽂히지 않고 사라진다)
    // power: 화살 시위를 당긴 정도 0~1 (WEAK 참고), 볼은 크기 배수 (다 모아 쏘면 BOLT.big: 터지는 둘레도 그만큼)
    // opts.at: 출발 자리 (안 주면 활 손잡이) · opts.dir: 날아갈 방향 (주면 pitch·바라보는 쪽 대신) · opts.straight: 떨어지지 않고 곧게 (대결장 1인칭 조준점)
    // opts.pierce: 맞힌 뒤에도 사라지지 않고 꿰뚫고 지나가는 횟수 · opts.dmg: 피해 배수 (활 강타)
    // opts.speed: 날아가는 속도 (m/초, 안 주면 ARROW.speed. 대결장 1인칭은 눈에 보이게 느리게)
    // opts.view: 1인칭 내 화살 (눈 바로 앞 opts.at 에서 그대로 떠난다. 눈앞이라 윤곽선은 붙이지 않는다)
    // opts.fire: 파이어볼 (볼 대신 화염 구체, 값은 터지는 둘레 m) · opts.skill: 그 화염 구체를 낸 스킬 (플레임볼이면 'flameball', main.js boltBurst 가 세기를 읽는다)
    // 날아가는 거리·빠르기는 든 활의 bowSpec (장궁은 더 멀리·빠르게 · 석궁은 짧고 빠르게) · opts.range: 따로 정한 거리
    // 석궁을 들었으면 석궁 볼트: 짧고 굵게, 오른손(석궁 개머리 쪽)에서 석궁 앞으로 나간다
    // opts.wave: 음유시인 음파 (JOB2.bard.wave: 곧게 나아가며 꿰뚫는다)
    shoot(char, mine, pitch = 0, bolt = false, power = 1, { pierce = 0, dmg = 1, at: from = null, dir: aim = null, straight = false, view = false, speed = 0, fire = 0, range = 0, skill = '', star = false, hand = 'R', roll = 0, wave = null } = {}) {
      const spec = bowSpec(TOOLS[char.tool]); // 표창도 JOB2.ninja 의 range·speed
      const cross = !bolt && !fire && TOOLS[char.tool] === 'crossbow';
      const flameStaff = bolt && TOOLS[char.tool] === 'flameStaff'; // 나무 스태프로 쏜 볼: 불빛 볼 · 그 무기 세기 (main.js boltBurst 의 a.weapon)
      const frostBook = bolt && !fire && TOOLS[char.tool] === 'frostBook'; // 나무 마법책으로 쏜 볼: 날카로운 얼음 조각 · 그 무기 세기
      // star: 닌자 표창 (판이 땅과 나란히 누워 빙글빙글 돌며 곧게 날아간다. 안쪽 spin 무리를 돌린다)
      let mesh;
      if (star) {
        mesh = new THREE.Group();
        const spin = makeStar();
        spin.rotation.x = Math.PI / 2; // 판(XY)을 눕힌다: 날아가는 쪽(+Z)과 옆(X)이 이루는 면
        const turn = new THREE.Group();
        turn.add(spin);
        const tilt = new THREE.Group(); // roll: 판을 날아가는 쪽(+Z) 둘레로 기울인다 (+X 가 왼쪽: - 면 오른쪽 위에서 왼쪽 아래로 비스듬히 · π/2 면 세로)
        tilt.rotation.z = roll;
        tilt.add(turn);
        mesh.add(tilt);
        mesh.userData.spin = turn;
      } else mesh = wave ? makeWave(wave.range / wave.speed) : fire ? makeFireball() : bolt ? makeBolt(flameStaff, frostBook || skill === 'iceArrow', skill === 'iceArrow') : makeArrow();
      if (bolt) mesh.scale.setScalar(power);
      if (!bolt && !wave) {
        mesh.scale.setScalar(star ? SCALE * STAR_SCALE : SCALE);
        if (cross) mesh.scale.set(SCALE * 1.6, SCALE * 1.6, SCALE * 0.55);
        if (!view) syncToon(mesh, true, OUTLINE_SCALE);
      }
      const weak = bolt ? 0 : 1 - Math.min(1, Math.max(0, power));
      const rot = char.targetRot + (Math.random() * 2 - 1) * WEAK.yaw * weak;
      pitch += (Math.random() * 2 - 1) * WEAK.pitch * weak;
      const dir = aim ? aim.clone().normalize() : new THREE.Vector3(Math.sin(rot) * Math.cos(pitch), -Math.sin(pitch), Math.cos(rot) * Math.cos(pitch));
      // 활 손잡이 자리에서 출발 (화살 꼬리가 원점이므로 반 길이만큼 뒤에서)
      const socket = char.villager.rig[star ? (hand === 'L' ? 'leftSocket' : 'rightSocket') : bolt || cross || wave ? 'rightSocket' : 'leftSocket'];
      let tipMesh = null; // 볼은 손에 든 완드 끝마개 자리에서 (equipment.js staff 의 userData.staff.crystal)
      if (bolt) socket.traverse((o) => { tipMesh ??= o.userData.staff?.crystal ?? null; });
      const at = from ?? (tipMesh ?? socket).getWorldPosition(new THREE.Vector3());
      // 활 손잡이는 조준선 위에 있다 (equipment.js bowDraw): 메긴 화살 자리 그대로 꼬리가 손잡이 조금 뒤에서 출발
      // 둥근 지평선: 땅과 캐릭터는 화면 가운데에서 멀수록 아래로 내려 그린다(curveDrop). 화살은 '평평한 땅 기준 높이'로 날리고
      // 그릴 때만 그 자리만큼 내린다 → 곧게 쏘아도 땅에서 떠오르지 않고 땅을 따라 날아간다
      const pos = at.clone().addScaledVector(dir, bolt ? (tipMesh ? 0 : WAND_TOP * SCALE) : view || star ? 0 : cross ? 0.04 : -0.15); // 완드를 못 찾으면 손에서 완드 길이만큼 앞
      if (wave) pos.set(char.x + dir.x * 0.5, at.y, char.z + dir.z * 0.5); // 몸 가운데 줄에서, 뜯는 손 높이로
      let off = null;
      if (bolt) { // 볼이 날아가는 길은 몸 가운데 줄(정면). 출발은 지팡이 끝이고, 벌어진 만큼(off)은 날아가며 줄어든다 (boltAt)
        const cx = char.x, cz = char.z;
        const ahead = Math.max(0.2, (pos.x - cx) * dir.x + (pos.z - cz) * dir.z);
        off = new THREE.Vector3(pos.x - (cx + dir.x * ahead), 0, pos.z - (cz + dir.z * ahead));
        pos.x -= off.x;
        pos.z -= off.z;
      }
      pos.y += curveDrop(at.x, at.z);
      const a = { mesh, pos, vel: dir.clone().multiplyScalar(bolt ? BOLT.speed : (speed || spec.speed) * (1 - (1 - WEAK.speed) * weak)), dir: dir.clone().setY(0).normalize(), from: char, mine, flown: 0, stuck: -1, bolt, size: bolt ? power : 1, power: bolt ? 1 : power, off, age: 0,
        gravity: straight ? 0 : (bolt ? GRAVITY : GRAVITY * spec.fall) + WEAK.gravity * weak ** 1.5, // 거의 다 당겼으면 조금만 더 떨어진다
        range: range || spec.range, cross, star, wave, sure: !bolt && !star && !cross && char.sureUntil > performance.now() ? SKILLS.sureShot.seek : null, // sure: 백발백중 중에 쏜 화살
        sx: at.x, sz: at.z, // sx·sz: 쏜 자리 (먼 과녁)
        pierce, dmg, fire, skill: skill || undefined, weapon: flameStaff ? 'flameStaff' : frostBook ? 'frostBook' : undefined, struck: new Set(), arena: !bolt && inArena(at.x, at.z), outlined: bolt || !view }; // struck: 이미 맞힌 대상 (꿰뚫고 지나가는 동안 다시 맞지 않게)
      place(a);
      if (wave) mesh.userData.animate(0);
      scene.add(mesh);
      list.push(a);
      if (list.length > MAX) remove(list[0], false); // 너무 많아 치우는 것은 조용히
      return a;
    },
    update(dt) {
      for (let i = bursts.length; i--;) if (!bursts[i].update(dt)) { scene.remove(bursts[i].obj); bursts.splice(i, 1); }
      walk.length = 0; // 도는 동안 빠지는 화살이 있어 미리 옮겨 두고 돈다 (매 장면 새 배열을 만들지 않게 같은 배열을 다시 씀)
      for (const a of list) walk.push(a);
      for (const a of walk) {
        if (a.stuck >= 0) {
          a.stuck += dt;
          if (a.stuck > (a.arena ? ARENA_STUCK_TIME : STUCK_TIME)) remove(a);
          else if (a.onBody && !a.onMon && !inArena(...xz(a.mesh.getWorldPosition(here)))) remove(a); // 꽂힌 사람이 대결장을 나가면 빠진다
          else if (!a.onBody) place(a); // 화면이 움직이면 땅이 내려가는 정도도 바뀌므로 꽂힌 화살도 매번 다시 놓는다 (몸에 꽂힌 것은 관절을 따른다)
          continue;
        }
        if (!a.bolt) a.vel.y -= a.gravity * dt;
        const S = a.sure ?? (a.star ? STAR_SEEK : a.cross ? CROSS_SEEK : null); // 휘는 화살만
        const aim = S && seek ? seek(a) : null;
        if (a.sure) onFly?.(a);
        if (aim) { // 유도: 수평으로만 과녁 쪽으로 돈다
          const now = Math.atan2(a.vel.x, a.vel.z);
          a.bent ??= 0;
          let turn = THREE.MathUtils.clamp(Math.atan2(Math.sin(Math.atan2(aim.x - a.pos.x, aim.z - a.pos.z) - now), Math.cos(Math.atan2(aim.x - a.pos.x, aim.z - a.pos.z) - now)), -S.turn * dt, S.turn * dt);
          turn = THREE.MathUtils.clamp(a.bent + turn, -S.max, S.max) - a.bent;
          a.bent += turn;
          const h = Math.hypot(a.vel.x, a.vel.z);
          a.vel.x = Math.sin(now + turn) * h;
          a.vel.z = Math.cos(now + turn) * h;
        }
        if (a.star) a.mesh.userData.spin.rotation.y += STAR_SPIN * dt;
        a.mesh.userData.animate?.(a.age, dt); // 파이어볼·플레임볼: 불꽃 혀가 돌며 일렁이고 불씨가 뒤로 흩날린다
        const move = a.vel.length() * dt;
        const n = Math.max(1, Math.ceil(move / STEP));
        let done = false;
        for (let i = 0; i < n && !done; i++) {
          a.pos.addScaledVector(a.vel, dt / n);
          a.age += dt / n;
          a.flown += move / n;
          // 화살촉 자리로 맞았는지 본다
          const tip = a.bolt ? boltAt(a, v) : a.star || a.wave ? v.copy(a.pos) : v.copy(a.vel).normalize().multiplyScalar(ARROW_LEN * SCALE).add(a.pos); // 표창은 가운데가 원점
          // 촉 자리 벡터는 화살마다 둘씩 두고 번갈아 쓴다 (지난 걸음 것과 이번 것이 따로 있어야 해서. 걸음마다 새로 만들지 않게)
          a.tips ??= [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
          a.last = a.tip; // 지난 걸음의 촉 자리: 그 사이 길로 맞았는지 본다 (대결장)
          a.tip = (a.tip === a.tips[0] ? a.tips[1] : a.tips[0]).copy(tip).setY(tip.y - curveDrop(tip.x, tip.z)); // 맞았는지는 화면에 그린 자리로 (캐릭터도 내려 그림)
          const flat = a.flat;
          a.flat = (a.flat === a.tips[2] ? a.tips[3] : a.tips[2]).copy(tip);
          if (hit(a, a.from, a.mine)) { if (a.stickTo) stickBody(a, a.stickTo); else remove(a); done = true; break; }
          const arena = !a.bolt && coverRay && inArena(tip.x, tip.z);
          const into = arena && flat ? coverRay(flat, tip) : null;
          if (into) { // 대결장 엄폐물: 그린 모양에 닿은 자리에 촉이 조금 박힌다
            stick(a, into.clone().addScaledVector(a.vel.clone().normalize(), 0.06), true);
            done = true;
            break;
          }
          if ((a.bolt || a.wave) && (tip.y <= 0.01 || blocked(tip.x, tip.z, tip.y) || a.flown > (a.wave ? a.range : BOLT.range))) { remove(a); done = true; } // 볼은 펑 사라진다
          else if (tip.y <= 0.01 || blocked(tip.x, tip.z, tip.y, !arena)) { // 평평한 땅 기준이라 땅 높이는 0
            // 땅·나무에 꽂혀 잠시 남는다 (촉이 조금 박히게)
            stick(a, a.pos.clone().addScaledVector(a.vel.clone().normalize(), a.star ? 0.03 : ARROW_LEN * SCALE + 0.08), false, tip.y <= 0.01); // 표창은 가운데가 조금 박힌다
            done = true;
          } else if (a.flown > (a.arena ? DUEL_RANGE : a.range)) { remove(a); done = true; } // 멀리 가면 사라진다 (대결장은 맵이 넓어 더 멀리)
        }
        if (list.includes(a) && !a.onBody) place(a);
      }
    },
  };
}
