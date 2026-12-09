// 눈사람 만들기 (화면): 마을에 서 있는 눈사람 · 학생이 발 앞에 굴리는 눈덩이 (규칙은 shared/snow.js, 서버는 server/snow.js)
import * as THREE from 'three';
import { toon, addOutline } from './materials.js';

const SNOW_C = 0xe9f0fa; // 쌓인 눈 땅보다 조금 푸르게 (하얀 땅에 묻히지 않게)
const COAL = 0x2b2b33;
const CARROT = 0xf08a3c;
const STICK = 0x7a5232;
const SCARF = [0xe2574c, 0x3d6fc4, 0x4f9a5a, 0xf2d04b, 0x8a6fd1, 0xf28aa0]; // 목도리·모자 색 (Snowman.c)
const ball = new THREE.SphereGeometry(1, 20, 14);
const dot = new THREE.SphereGeometry(1, 8, 6);
const gem = new THREE.OctahedronGeometry(1);
const MARK_C = 0x6cc4ff; // 땅에 놓인 눈덩이 위 표시
const mats = new Map();
const mat = (c) => { if (!mats.has(c)) mats.set(c, toon(c)); return mats.get(c); };
const part = (geo, c, parent, line = 0) => { const m = new THREE.Mesh(geo, mat(c)); m.castShadow = true; if (line) addOutline(m, line); parent.add(m); return m; };

// 눈사람 한 개: 몸통 지름 b · 머리 지름 h (cm, h = 0 이면 몸통만). 앞은 +z
function snowmanModel(b, h, c) {
  const g = new THREE.Group();
  const B = b / 200;
  const body = part(ball, SNOW_C, g, 0.02);
  body.scale.set(B, B * 0.92, B);
  body.position.y = B * 0.85; // 바닥에 살짝 눌려 앉았다
  for (const k of [0.15, 0.45, 0.75]) { // 단추
    const a = 0.15 + k * 0.6;
    const d = part(dot, COAL, g);
    d.scale.setScalar(B * 0.07);
    d.position.set(0, B * 0.85 + Math.cos(a * Math.PI) * B * 0.85, Math.sin(a * Math.PI) * B * 0.97);
  }
  if (!h) return g;
  const H = h / 200;
  const top = B * 0.85 + B * 0.92 * 0.92 + H * 0.75; // 머리 가운데 (몸통 위에 조금 파묻힘)
  const head = part(ball, SNOW_C, g, 0.02);
  head.scale.setScalar(H);
  head.position.y = top;
  for (const s of [-1, 1]) { // 숯 눈
    const e = part(dot, COAL, g);
    e.scale.setScalar(H * 0.11);
    e.position.set(s * H * 0.33, top + H * 0.25, H * 0.9);
  }
  const nose = part(new THREE.ConeGeometry(H * 0.12, H * 0.6, 8).rotateX(Math.PI / 2), CARROT, g);
  nose.position.set(0, top, H * 1.2);
  for (let i = 0; i < 5; i++) { // 웃는 입
    const a = (i / 4 - 0.5) * 1.1;
    const m = part(dot, COAL, g);
    m.scale.setScalar(H * 0.06);
    m.position.set(Math.sin(a) * H * 0.45, top - H * 0.3 - Math.cos(a) * H * 0.08 + H * 0.08, Math.cos(a) * H * 0.88);
  }
  // 목도리 (머리와 몸통 사이) · 끝자락
  const neck = B * 0.85 + B * 0.92 * 0.92 - H * 0.05;
  const scarf = part(new THREE.TorusGeometry(H * 0.82, H * 0.16, 8, 20).rotateX(Math.PI / 2), SCARF[c % SCARF.length], g, 0.015);
  scarf.position.y = neck;
  const tail = part(new THREE.BoxGeometry(H * 0.28, H * 0.9, H * 0.12), SCARF[c % SCARF.length], g, 0.015);
  tail.position.set(H * 0.45, neck - H * 0.4, H * 0.8);
  tail.rotation.z = 0.25;
  // 나뭇가지 팔
  for (const s of [-1, 1]) {
    const arm = part(new THREE.CylinderGeometry(0.018, 0.025, B * 1.3, 5), STICK, g, 0.01);
    arm.position.set(s * B * 1.2, B * 1.15, 0);
    arm.rotation.z = s * -1.0;
    const twig = part(new THREE.CylinderGeometry(0.012, 0.015, B * 0.35, 4), STICK, g);
    twig.position.set(s * B * 1.55, B * 1.5, 0);
    twig.rotation.z = s * -0.2;
  }
  // 모자: 짝수 색은 양동이 모자, 홀수 색은 방울 비니
  if (c % 2 === 0) {
    const hat = part(new THREE.CylinderGeometry(H * 0.55, H * 0.68, H * 0.7, 14), 0x5a6a78, g, 0.015);
    hat.position.y = top + H * 1.05;
    hat.rotation.z = 0.15;
  } else {
    const hat = part(new THREE.SphereGeometry(H * 0.78, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), SCARF[c % SCARF.length], g, 0.015);
    hat.position.y = top + H * 0.45;
    const pom = part(dot, 0xffffff, g, 0.01);
    pom.scale.setScalar(H * 0.2);
    pom.position.y = top + H * 1.25;
  }
  return g;
}

export function createSnow(scene) {
  const men = new Map(); // 번호 → { g, key }
  const balls = new Map(); // 세션 → { m: 눈덩이, x, z }
  const lying = new Map(); // 땅에 놓인 눈덩이 번호 → 메시
  return {
    // 땅에 놓인 눈덩이 (b: 서버 Snowball — x·z cm, d 지름 cm, m 녹은 정도). 녹을수록 작아지고 납작해진다
    setLying(id, b) {
      let g = lying.get(id);
      if (!g) { // 하얀 눈 땅에 묻히지 않게: 굵은 테두리 + 머리 위에 떠서 도는 하늘색 표시 (멀리서도 찾게)
        g = new THREE.Group();
        part(ball, SNOW_C, g, 0.18);
        const mark = part(gem, MARK_C, g, 0.06);
        mark.scale.set(0.09, 0.14, 0.09);
        g.userData.mark = mark;
        scene.add(g);
        lying.set(id, g);
      }
      const R = (b.d / 200) * (1 - b.m / 200);
      g.children[0].scale.set(R, R * (1 - b.m / 250), R);
      g.children[0].position.y = R * 0.85;
      g.position.set(b.x / 100, 0, b.z / 100);
    },
    removeLying(id) { const m = lying.get(id); if (m) scene.remove(m); lying.delete(id); },
    // 눈사람 넣기·고치기 (s: 서버 Snowman — x·z cm, r 방향 바이트, b·h 지름 cm, m 녹은 정도, c 색)
    set(id, s) {
      let e = men.get(id);
      const key = `${s.b}:${s.h}:${s.c}`;
      if (!e || e.key !== key) {
        if (e) scene.remove(e.g);
        e = { g: snowmanModel(s.b, s.h, s.c), key };
        men.set(id, e);
        scene.add(e.g);
        e.g.position.set(s.x / 100, 0, s.z / 100);
        e.g.rotation.y = (s.r / 256) * Math.PI * 2;
      }
      // 녹으면 키가 줄고 옆으로 퍼지며 살짝 기운다
      const k = s.m / 100;
      e.g.scale.set(1 - k * 0.35, 1 - k * 0.7, 1 - k * 0.35);
      e.g.rotation.z = k * 0.25;
    },
    remove(id) { const e = men.get(id); if (e) scene.remove(e.g); men.delete(id); },
    clear() { for (const id of [...men.keys()]) this.remove(id); for (const id of [...lying.keys()]) this.removeLying(id); for (const b of balls.values()) scene.remove(b.m); balls.clear(); },
    // 매 장면: 굴리는 눈덩이 (list: [세션, 캐릭터, 지름 cm]). 발 앞에 놓고 움직인 만큼 굴러간다
    balls(list) {
      const t = performance.now() / 1000;
      for (const g of lying.values()) { const k = g.userData.mark; k.position.y = 0.75 + Math.sin(t * 2.5) * 0.08; k.rotation.y = t * 1.5; } // 땅의 눈덩이 표시: 둥실둥실 돈다
      const live = new Set();
      for (const [sid, char, d] of list) {
        if (!d || !char) continue;
        live.add(sid);
        let b = balls.get(sid);
        if (!b) { b = { m: part(ball, SNOW_C, scene, 0.02), x: null, z: null }; balls.set(sid, b); }
        const R = d / 200, a = char.root.rotation.y, r = R + 0.3;
        const x = char.x + Math.sin(a) * r, z = char.z + Math.cos(a) * r;
        b.m.scale.setScalar(R);
        if (b.x != null) {
          const dx = x - b.x, dz = z - b.z, L = Math.hypot(dx, dz);
          if (L > 1e-4 && L < 2) b.m.rotateOnWorldAxis(new THREE.Vector3(dz / L, 0, -dx / L), L / R);
        }
        b.x = x; b.z = z;
        b.m.position.set(x, R * 0.95, z);
      }
      for (const [sid, b] of balls) if (!live.has(sid)) { scene.remove(b.m); balls.delete(sid); }
    },
  };
}
