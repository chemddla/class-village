// 몬스터 이펙트 점검 화면 (_fxcheck.html?m=yeou&k=skill): 게임과 같은 크기·같은 기술 코드로 틀고 순간마다 찍어 늘어놓은 한 장
//   &k=skill,hit,die,attack  줄마다 하나 (skill 은 monskill.js 의 땅 표시·투사체까지) · 보스는 기술 이름(splat·tide·quake …)과 wake·die·gim(기믹)
//   &g=%23dc9f69 바닥색 (어귀 #ebc986 · 골짜기 #dc9f69 · 유적 #e1cb98)
//   &t=0.6,1.0,1.2  찍는 때(초) · 없으면 &from=&to=&n= 으로 고르게 · &w= 칸 크기 · &r= 보이는 반지름(m) · &yaw=·&pitch= 보는 쪽 · &foe= 상대까지 거리
import * as THREE from 'three';
import { syncToon } from './villager/toon.js';
import { FX } from './fx.js';
import { curveDrop } from './materials.js';
import { createSkill } from './monsters/monskill.js';
import { createForestBoss, FOREST_BOSS_SPECS } from './monsters/forestboss.js';
import { MON_SKILLS } from '../../shared/monskill.js';

const q = new URLSearchParams(location.search), num = (k, d) => Number(q.get(k) ?? d);
const id = q.get('m') ?? 'yeou', boss = !!FOREST_BOSS_SPECS[id];
const W = num('w', 420), H = num('h', W), PI = Math.PI;
const SIZE = { yeou: 1.2, jeongal: 1.2, seonin: 1.2, ttat: 1.2, domabaem: 1.25, sapo: 1.35, doksuri: 1.3, sanyang: 1.35, kobeura: 1.25, soettong: 1.35, jakal: 1.3, mira: 1.3 }; // plaza-monsters.js 의 size
const mod = boss ? null : await import(`./monsters/${id}.js`);
const keys = (q.get('k') ?? 'skill').split(',');
const from = num('from', 0), to = num('to', 2.4), n = num('n', 6);
const times = q.has('t') ? q.get('t').split(',').map(Number) : Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 0.5)) / n);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W * times.length, H * keys.length);
document.body.appendChild(renderer.domElement);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.setScissorTest(true);

keys.forEach((key, row) => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#dff0f8');
  scene.add(new THREE.HemisphereLight(0xdbeeff, 0xffe8d6, 0.85));
  const light = (c, k, x, y, z) => { const l = new THREE.DirectionalLight(c, k); l.position.set(x, y, z); scene.add(l); return l; };
  const sun = light(0xfff1e0, 1.9, -8, 13, 11);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, far: 60 });
  light(0xffd2b0, 0.6, 2.2, 0.9, 1.6);
  light(0xf4f8ff, 1.5, 0.6, 1.8, -2.4);
  const g = new THREE.PlaneGeometry(80, 80, 80, 80).rotateX(-PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, -curveDrop(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const ground = new THREE.Mesh(g, new THREE.MeshToonMaterial({ color: q.get('g') ?? '#ebc986' }));
  ground.receiveShadow = true;
  scene.add(ground);
  FX.init(scene);
  const foeD = num('foe', boss ? 5 : 3), me = { x: 0, z: foeD, groundY: 0 };
  const dummy = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.75, 6, 14).translate(0, 0.6, 0), new THREE.MeshStandardMaterial({ color: '#7f9bd1', transparent: true, opacity: 0.55 })); // 학생 자리와 키
  scene.add(dummy);
  dummy.position.set(me.x, -curveDrop(me.x, me.z), me.z);

  let step, look;
  if (boss) {
    const B = createForestBoss(scene, { kind: id, lv: 45, x: 0, z: 0, arena: num('arena', 16), heading: 0, diff: 1, summon: () => null, onHint() {}, onAttack: () => true });
    const ctx = { sid: 'a', people: [{ sid: 'a', x: me.x, z: me.z }] };
    let k = 0;
    step = (dt) => { window.__seed?.(++k); B.update(dt, me, ctx); };
    window.__seed?.(5);
    const far = [me.z, ctx.people[0].z]; // 가까이 가서 깨운 뒤 제자리로
    me.z = ctx.people[0].z = 2.4;
    for (let i = 0; i < 60 * 12 && B.state !== 'fight'; i++) step(1 / 60);
    [me.z, ctx.people[0].z] = far;
    for (let i = 0; i < 240 && !/idle|walk/.test(B.motion); i++) step(1 / 60);
    for (let i = 0; i < 60; i++) FX.update(1 / 60);
    if (key === 'die') B.takeHit([0, 1], 1e9, true);
    else if (key === 'gim') B.setHp(B.stats.hp * (B.gimmick?.at ?? 0.3));
    else B.tryMove(key, 0);
    look = { x: 0, y: num('y', 1.6), z: num('z', 1.5), r: num('r', 6) };
  } else {
    const S = 5.1 * (SIZE[id] ?? 1.1);
    const mon = mod[`create${id[0].toUpperCase()}${id.slice(1)}`]({ fxParent: scene, outlineScale: 0.65 });
    mon.root.scale.setScalar(S);
    scene.add(mon.root);
    syncToon(mon.root, true, 0.65);
    let px = 0, pz = 0, heading = 0, air = 0, rate = 1;
    const skill = createSkill(scene, id, {
      get x() { return px; }, get z() { return pz; }, get heading() { return heading; }, set heading(v) { heading = v; },
      bodyR: 0.45, stats: { eva: 0 }, elite: false, go(x, z) { px = x; pz = z; }, play: (m) => mon.play(m), setRate: (r) => { rate = r; }, setAir: (y) => { air = y; mon.setAir?.(y / S); },
      hurt: () => true, slow() {}, stun() {}, status() {}, push() {}, gy: (x, z) => -curveDrop(x, z), attackNow() {}, mate: () => null, daze() {},
    });
    step = (dt) => {
      skill.tick(dt, true);
      skill.step(dt, me, me);
      mon.root.position.set(px, -curveDrop(px, pz) + (mon.setAir ? 0 : air), pz);
      mon.root.rotation.y = heading;
      mon.update(dt * (key === 'skill' ? rate : 1));
    };
    for (let i = 0; i < 30; i++) step(1 / 60);
    if (key === 'skill') skill.begin(me.x, me.z);
    else mon.play(key);
    const L = key === 'skill' ? MON_SKILLS[id].len ?? MON_SKILLS[id].r ?? 3 : 0;
    look = { x: 0, y: num('y', 0.5), z: num('z', key === 'skill' ? Math.min(L, 6) / 2 : 0), r: num('r', key === 'skill' ? 1.4 + L * 0.42 : 1.1) };
  }
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.05, 120);
  const a = (num('yaw', 55) * PI) / 180, b = (num('pitch', 24) * PI) / 180, d = look.r / Math.sin((15 * PI) / 180);
  cam.position.set(look.x + Math.sin(a) * Math.cos(b) * d, look.y + Math.sin(b) * d, look.z + Math.cos(a) * Math.cos(b) * d);
  cam.lookAt(look.x, look.y, look.z);
  FX.cam = cam;
  cam.updateMatrixWorld();
  let now = 0; window.__seed?.(999);
  times.forEach((at, col) => {
    for (; now < at - 1e-6; now += 1 / 60) { window.__seed?.(Math.round(now * 60)); step(1 / 60); FX.update(1 / 60); }
    const x = col * W, y = (keys.length - 1 - row) * H;
    renderer.setViewport(x, y, W, H);
    renderer.setScissor(x, y, W, H);
    renderer.render(scene, cam);
    const el = document.createElement('div');
    el.textContent = `${id} ${key} ${at.toFixed(2)}s`;
    el.style.cssText = `position:absolute;left:${x + 5}px;top:${row * H + 3}px;font:12px sans-serif;color:#333`;
    document.body.appendChild(el);
  });
});
document.title = '다 그림';
