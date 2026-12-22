// 장애물 달리기 · 장애물 시안. 시안 1 (?set=1): 빙글 막대 · 꽝 발판 · 흔들 망치의 모양 갈래
// 시안 2 (?set=2): 새 장애물 9종 (밀어내기 · 움직이는 바닥 · 때 맞추기)
// 시안 3 (?set=3): 새 장애물 9종 더 (돌고 도는 · 물 건너기 · 피하기)
// (게임 경주장은 client/src/race.js. 이 화면은 고르기 위한 그림만: 판정은 바꾸지 않는다)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createVillager, PRESETS } from './villager/villager.js';
import { syncToon } from './villager/toon.js';

const PI = Math.PI;
const sm = THREE.MathUtils.smoothstep;
const W = 6; // 길 폭의 절반 (게임과 같음)
const grad = (() => { const t = new THREE.DataTexture(new Uint8Array([105, 175, 215]), 3, 1, THREE.RedFormat); t.needsUpdate = true; return t; })();
const toon = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: grad, ...o });
const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });
const VC = toon(0xffffff, { vertexColors: true });
function paint(g, c) {
  const col = new THREE.Color(c);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const merge = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
// 검은 테두리 (게임 외곽선처럼): 뒷면을 법선 쪽으로 조금 부풀려 그린다
const lines = new Map();
function lineMat(w) {
  if (!lines.has(w)) {
    const m = new THREE.MeshBasicMaterial({ color: 0x3b2a1d, side: THREE.BackSide });
    m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${w.toFixed(3)};`); };
    m.customProgramCacheKey = () => `line${w}`;
    lines.set(w, m);
  }
  return lines.get(w);
}
function mesh(geo, mat = VC, line = 0.03) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  if (line) m.add(new THREE.Mesh(geo, lineMat(line)));
  return m;
}
const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const cyl = (r0, r1, h, x, y, z, c, seg = 14) => paint(new THREE.CylinderGeometry(r0, r1, h, seg).translate(x, y, z), c);
const ball = (r, x, y, z, c) => paint(new THREE.SphereGeometry(r, 16, 12).translate(x, y, z), c);

// 줄무늬 원통 (막대·통나무 시안): 길이 방향 y, 띠 n 개 색 번갈아
function stripes(r, len, n, c1, c2) {
  const parts = [];
  for (let i = 0; i < n; i++) parts.push(cyl(r, r, len / n, 0, -len / 2 + (i + 0.5) * len / n, 0, i % 2 ? c2 : c1, 12));
  return merge(parts);
}

// ── 시안 ── build(g): 칸 장면 g 에 만들고 update(t) 를 돌려준다. 바닥(길 한 토막)은 공통
const ROWS1 = [
  {
    name: '빙글 막대', floor: 0xb5c9ef,
    items: [
      {
        title: '① 지금: 노란 막대', now: true,
        text: '가운데 기둥에서 노란 막대 하나가 빙글. 다가올 때 점프로 넘는다.',
        build(g) {
          g.add(mesh(cyl(0.45, 0.55, 1.1, 0, 0.55, 0, 0x6f7fb8)));
          const bar = new THREE.Group();
          bar.add(mesh(merge([box(11.4, 0.3, 0.3, 0, 0.45, 0, 0xffc531), box(0.6, 0.5, 0.6, 0, 0.45, 0, 0x6f7fb8)])));
          g.add(bar);
          return (t) => { bar.rotation.y = -1.3 * t; };
        },
      },
      {
        title: '② 십자 폭신 막대',
        text: '빨강·흰 줄무늬 막대 네 갈래가 천천히 돈다. 끝에 폭신한 공 → 맞으면 "뽀잉" 튕겨 나가는 느낌. 더 자주 오지만 느려서 박자 맞추기 쉬움.',
        build(g) {
          g.add(mesh(merge([cyl(0.5, 0.65, 1.0, 0, 0.5, 0, 0xffffff), cyl(0.55, 0.55, 0.2, 0, 1.05, 0, 0xe8584a)])));
          const arms = new THREE.Group();
          const arm = stripes(0.17, 4.6, 8, 0xe8584a, 0xffffff).rotateZ(PI / 2).translate(2.6, 0.42, 0); // 끝 공까지 5.5m: 난간(6m) 안쪽
          for (let k = 0; k < 4; k++) {
            const a = new THREE.Group();
            a.rotation.y = k * PI / 2;
            a.add(mesh(arm.clone()));
            a.add(mesh(ball(0.42, 5.1, 0.45, 0, 0xffd23f)));
            arms.add(a);
          }
          g.add(arms);
          return (t) => {
            arms.rotation.y = -0.75 * t;
            const s = 1 + 0.06 * Math.sin(t * 9); // 끝 공이 말랑말랑
            arms.children.forEach((a) => a.children[1].scale.set(s, 2 - s, s));
          };
        },
      },
      {
        title: '③ 빙글 원판 + 막대',
        text: '바닥 원판 자체가 돌아서 올라서면 몸이 밀려 간다 (새 규칙). 그 위로 짧은 막대가 반대로 돈다. 조금 어려운 버전.',
        build(g) {
          const disc = new THREE.Group();
          const seg = [];
          for (let k = 0; k < 8; k++) seg.push(paint(new THREE.CylinderGeometry(5.6, 5.6, 0.25, 32, 1, false, k * PI / 4, PI / 4).translate(0, 0.02, 0), k % 2 ? 0x9fd8f0 : 0xc6a6f0));
          disc.add(mesh(merge(seg), VC, 0.01));
          g.add(disc);
          g.add(mesh(cyl(0.4, 0.5, 1.0, 0, 0.6, 0, 0xffffff)));
          const bar = new THREE.Group();
          bar.add(mesh(stripes(0.16, 8, 8, 0xffc531, 0x6f7fb8).rotateZ(PI / 2).translate(0, 0.5, 0)));
          g.add(bar);
          return (t) => { disc.rotation.y = 0.5 * t; bar.rotation.y = -1.5 * t; };
        },
      },
    ],
  },
  {
    name: '꽝 발판', floor: 'water',
    items: [
      {
        title: '① 지금: 색 발판', now: true,
        text: '하늘·보라 발판이 번갈아. 꽝을 밟으면 바로 사라지고 퐁당.',
        build(g) {
          const tiles = tileGrid((i) => ((i + Math.floor(i / 3)) % 2 ? 0xc6a6f0 : 0xb0e0f0));
          g.add(...tiles);
          return (t) => {
            const u = t % 3;
            const m = tiles[4];
            m.visible = u < 1.2 || u > 2.6;
            m.position.y = -0.2;
          };
        },
      },
      {
        title: '② 물음표 흔들 발판',
        text: '모든 발판에 "?" 무늬. 꽝을 밟으면 0.4초 덜덜 떨며 금이 간 뒤 떨어진다 → 그 사이 옆으로 피할 수 있다.',
        build(g) {
          const tiles = tileGrid(() => 0xffe9a8, true);
          g.add(...tiles);
          const crack = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2).rotateX(-PI / 2), basic(0xffffff, { map: crackTex(), transparent: true }));
          crack.position.set(0, 0.02, 0);
          tiles[4].add(crack);
          return (t) => {
            const u = t % 3.2;
            const m = tiles[4];
            const shake = u > 0.6 && u < 1.1;
            crack.visible = u > 0.6 && u < 1.9;
            m.position.x = tiles[4].userData.x + (shake ? Math.sin(t * 70) * 0.06 : 0);
            m.position.y = -0.2 - (u > 1.1 && u < 2.6 ? 9 * (u - 1.1) ** 2 : 0);
            m.rotation.z = u > 1.1 && u < 2.6 ? (u - 1.1) * 0.8 : 0;
            m.visible = !(u > 2.0 && u < 2.9);
          };
        },
      },
      {
        title: '③ 젤리 발판',
        text: '말랑한 무지개 젤리. 밟으면 살짝 눌렸다 튀어 오른다. 꽝 젤리는 "퐁!" 터지며 사라진다.',
        build(g) {
          const COLS = [0xff9fb8, 0xffd23f, 0x9be38a, 0x8fd3f7, 0xc6a6f0];
          const tiles = tileGrid((i) => COLS[Math.floor(i / 3) % COLS.length], false, true);
          g.add(...tiles);
          return (t) => {
            tiles.forEach((m, i) => { const w = 1 + 0.04 * Math.sin(t * 4 + i); m.scale.set(w, 2 - w, w); });
            const u = t % 3;
            const m = tiles[4];
            const pop = u > 1 && u < 1.25;
            const s = u < 1 ? 1 - 0.25 * sm(u, 0.7, 1) : pop ? 1 + (u - 1) * 2.5 : 1;
            m.scale.set(s, u < 1 ? 1 - 0.3 * sm(u, 0.7, 1) : s, s);
            m.visible = !(u >= 1.25 && u < 2.6);
          };
        },
      },
    ],
  },
  {
    name: '흔들 망치', floor: 0xf0b9b0,
    items: [
      {
        title: '① 지금: 빨간 망치', now: true,
        text: '나무 틀에 매달린 빨간 원통 망치가 길을 가로질러 흔들. 점프로는 못 넘는다.',
        build(g) { return pendulum(g, mesh(merge([box(0.18, 6, 0.18, 0, -3, 0, 0x8c6a4f), cyl(0.75, 0.75, 1.4, 0, 0, 0, 0xe8584a).rotateX(PI / 2).translate(0, -6, 0)]))); },
      },
      {
        title: '② 뿅망치',
        text: '커다란 장난감 뿅망치 (분홍 머리 · 노란 주름 · 줄무늬 손잡이). 맞으면 "뿅!" 소리와 별이 튄다.',
        build(g) {
          const head = merge([
            cyl(0.85, 0.85, 1.0, 0, 0, 0, 0xff8fb1, 18), cyl(0.95, 0.95, 0.22, 0, 0.6, 0, 0xffd23f, 18), cyl(0.95, 0.95, 0.22, 0, -0.6, 0, 0xffd23f, 18),
            cyl(0.7, 0.7, 0.1, 0, 0.75, 0, 0xffffff, 18), cyl(0.7, 0.7, 0.1, 0, -0.75, 0, 0xffffff, 18),
          ]).rotateZ(PI / 2).translate(0, -6, 0); // 머리를 옆으로 눕혀 휘두르는 쪽으로 친다
          return pendulum(g, mesh(merge([stripes(0.13, 5.2, 10, 0xffd23f, 0x6fc1ff).translate(0, -2.6, 0), head])), 0xffc531);
        },
      },
      {
        title: '③ 통통 공',
        text: '굵은 밧줄에 매달린 커다란 줄무늬 공. 둥글어서 덜 무섭고, 맞으면 멀리 "통" 밀려난다.',
        build(g) {
          const parts = [cyl(0.07, 0.07, 5.2, 0, -2.6, 0, 0xd8b98a, 6)];
          for (let i = 0; i < 6; i++) parts.push(paint(new THREE.SphereGeometry(1.0, 18, 14, i * PI / 3, PI / 3).translate(0, -6.1, 0), i % 2 ? 0xffffff : 0x6fc1ff));
          return pendulum(g, mesh(merge(parts)), 0x6f7fb8);
        },
      },
    ],
  },
];

// ── 시안 2: 새 장애물 9종 (줄마다 한 갈래) ──
const ROWS2 = [
  {
    name: '밀어내기', floor: 0xf5d6a8,
    items: [
      {
        title: '④ 통통 쿠션 벽', who: [0, 6.4],
        text: '양옆 난간에서 커다란 쿠션 주먹이 차례로 "퐁!" 튀어나와 길 가운데로 밀어낸다. 튀어나오기 전에 살짝 움츠려서 때를 알 수 있다.',
        build(g) {
          const ps = [[-1, -4.5], [1, -1.5], [-1, 1.5], [1, 4.5]].map(([side, z], k) => {
            g.add(mesh(box(0.5, 1.6, 1.8, side * (W + 0.4), 0.8, z, 0x8fd3f7)));
            const p = new THREE.Group();
            p.position.set(side * W, 0, z);
            p.rotation.y = side > 0 ? PI : 0; // 안쪽(길 가운데)이 +x
            const rod = mesh(stripes(0.12, 1, 4, 0xffffff, 0x6fc1ff).rotateZ(PI / 2).translate(0.5, 0.8, 0), VC, 0.015);
            const fist = mesh(ball(0.8, 0, 0.8, 0, k % 2 ? 0xffd23f : 0xff8fb1).scale(0.6, 1, 1.25));
            p.add(rod, fist);
            g.add(p);
            return { rod, fist, k };
          });
          return (t) => ps.forEach(({ rod, fist, k }) => {
            const u = (t * 0.6 + k * 0.25) % 1;
            const e = u < 0.15 ? 0.35 - 0.25 * sm(u, 0, 0.15) : u < 0.22 ? 0.1 + 3.3 * sm(u, 0.15, 0.22) : u < 0.35 ? 3.4 : 3.4 - 3.05 * sm(u, 0.35, 0.85);
            rod.scale.x = Math.max(0.05, e);
            fist.position.x = e + 0.3;
            const sq = u > 0.2 && u < 0.3 ? 0.75 : 1; // 내미는 순간 납작
            fist.scale.set(sq, 1, 1 / sq);
          });
        },
      },
      {
        title: '⑤ 빙글 회전문',
        text: '길을 막은 회전문 다섯 개가 서로 반대로 돈다. 문짝 사이 빈칸으로 쏙 들어가 같이 돌다 빠져나와야 한다. 문짝에 부딪히면 밀려남.',
        build(g) {
          const doors = [[-4, -3, 1], [0, -3, -1], [4, -3, 1], [-2, 2.5, -1], [2, 2.5, 1]].map(([x, z, dir], i) => {
            const parts = [cyl(0.2, 0.2, 1.7, 0, 0.85, 0, 0xffffff), ball(0.3, 0, 1.8, 0, 0xffd23f)];
            for (let k = 0; k < 4; k++) parts.push(box(1.6, 1.1, 0.14, 0.95, 0.7, 0, i % 2 ? 0x9be38a : 0xc6a6f0).rotateY(k * PI / 2));
            const d = mesh(merge(parts));
            d.position.set(x, 0, z);
            g.add(d);
            return { d, dir };
          });
          return (t) => doors.forEach(({ d, dir }) => { d.rotation.y = dir * t * 1.1; });
        },
      },
      {
        title: '⑥ 꽃 선풍기',
        text: '왼쪽 난간의 커다란 꽃 선풍기가 바람을 불어 몸을 오른쪽으로 민다. 바람 줄기가 보이는 곳은 비스듬히 버티며 지나가야 한다. 가끔 쉰다.',
        build(g) {
          const fans = [-3, 3].map((z) => {
            g.add(mesh(merge([box(0.5, 1.4, 0.5, -W - 0.6, 0.7, z, 0x8c6a4f), paint(new THREE.TorusGeometry(1.25, 0.08, 6, 24).rotateY(PI / 2).translate(-W - 0.3, 1.6, z), 0xffffff)])));
            const parts = [paint(new THREE.SphereGeometry(0.32, 12, 8).scale(0.6, 1, 1), 0xffd23f)];
            for (let k = 0; k < 5; k++) parts.push(paint(new THREE.SphereGeometry(0.5, 10, 8).scale(0.25, 1, 0.55).translate(0, 0.65, 0).rotateX(k * 2 * PI / 5), 0xff9fb8));
            const f = mesh(merge(parts), VC, 0.015);
            f.position.set(-W - 0.3, 1.6, z);
            g.add(f);
            return f;
          });
          const windMat = basic(0x6fc1ff, { transparent: true, opacity: 0.8 });
          const streaks = Array.from({ length: 18 }, (_, i) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.07), windMat);
            m.userData = { ph: (i * 0.37) % 1, y: 0.5 + ((i * 0.61) % 1) * 1.8, z: (i % 2 ? 3 : -3) + (((i * 0.83) % 1) - 0.5) * 2.4 };
            g.add(m);
            return m;
          });
          return (t) => {
            const on = t % 6 < 4.5; // 4.5초 불고 1.5초 쉰다
            fans.forEach((f) => { f.rotation.x += on ? 0.35 : 0.04; });
            streaks.forEach((m) => {
              const u = (t * 0.9 + m.userData.ph) % 1;
              m.visible = on;
              m.position.set(-W + u * 11.5, m.userData.y, m.userData.z);
              m.scale.x = Math.sin(u * PI) * 1.2 + 0.1;
            });
          };
        },
      },
    ],
  },
  {
    name: '움직이는 바닥', floor: 'water',
    items: [
      {
        title: '⑦ 시소 발판', who: [-4, 6.6],
        text: '물 위 긴 널빤지 세 개가 시소처럼 천천히 기운다. 기운 쪽으로 미끄러지니 가운데(받침 위)를 따라 건너야 한다.',
        build(g) {
          const planks = [-4.6, -0.6, 3.4].map((z, k) => {
            g.add(mesh(box(0.7, 4.2, 2.2, 0, -2, z, 0x8c6a4f)));
            const p = mesh(merge([box(10.4, 0.35, 3.2, 0, 0, 0, k % 2 ? 0xffc531 : 0x8fd3f7), box(0.5, 0.37, 3.22, 0, 0, 0, 0xffffff)]));
            p.position.set(0, 0.2, z);
            g.add(p);
            return p;
          });
          return (t) => planks.forEach((p, k) => { p.rotation.z = 0.26 * Math.sin(t * 1.1 + k * 2.1); });
        },
      },
      {
        title: '⑧ 거꾸로 길',
        text: '바닥이 뒤로 흘러가는 줄무늬 길. 가만히 있으면 출발 쪽으로 밀려간다. 앞에서 사과가 데굴데굴 굴러와 피해야 한다.',
        build(g) {
          const tex = canvasTex((c) => {
            c.fillStyle = '#ffe9a8'; c.fillRect(0, 0, 128, 128);
            c.strokeStyle = '#f0a04b'; c.lineWidth = 16; c.lineJoin = 'round';
            c.beginPath(); c.moveTo(14, 40); c.lineTo(64, 90); c.lineTo(114, 40); c.stroke(); // ∨: 뒤쪽(화면 아래)으로 흐른다
          });
          tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(3, 3.5);
          const belt = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 - 0.2, 14).rotateX(-PI / 2), toon(0xffffff, { map: tex }));
          belt.position.y = 0.01;
          g.add(belt);
          for (const z of [-7, 7]) g.add(mesh(cyl(0.35, 0.35, W * 2, 0, 0.05, z, 0x6f7fb8).rotateZ(PI / 2).translate(0, 0, 0)));
          const apples = [-3.5, 0.5, 3].map((x, i) => {
            const a = mesh(merge([ball(0.55, 0, 0, 0, 0xe8584a), cyl(0.05, 0.05, 0.3, 0, 0.6, 0, 0x6f4a26, 6), paint(new THREE.SphereGeometry(0.18, 8, 6).scale(1.4, 0.4, 0.8).translate(0.2, 0.68, 0), 0x7cc35a)]));
            a.userData = { x, ph: i / 3 };
            g.add(a);
            return a;
          });
          return (t) => {
            tex.offset.y = (t * 0.5) % 1;
            apples.forEach((a) => {
              const u = (t * 0.22 + a.userData.ph) % 1;
              a.position.set(a.userData.x, 0.55, -7 + u * 14);
              a.rotation.x = (u * 14) / 0.55;
              a.visible = u < 0.95;
            });
          };
        },
      },
      {
        title: '⑨ 오르락 기둥', who: [-4, 6.6],
        text: '물 위 둥근 기둥들이 물결처럼 차례로 오르내린다. 내려간 기둥은 물에 잠겨 꽝! 올라오는 기둥으로 박자 맞춰 건너뛴다.',
        build(g) {
          const COLS = [0xff9fb8, 0xffd23f, 0x9be38a, 0x8fd3f7, 0xc6a6f0];
          const pillars = [];
          for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
            const p = mesh(merge([cyl(1.5, 1.5, 5, 0, -2.5, 0, 0xffffff, 20), cyl(1.52, 1.52, 0.3, 0, -0.15, 0, COLS[(r + c) % COLS.length], 20)]));
            p.userData = { r, c };
            p.position.set((c - 1) * 4, 0, -5 + r * 3.6);
            g.add(p);
            pillars.push(p);
          }
          return (t) => pillars.forEach((p) => { p.position.y = -1.3 + 1.3 * (0.5 + 0.5 * Math.sin(t * 1.6 + p.userData.r * 1.2 - p.userData.c * 0.6)); });
        },
      },
    ],
  },
  {
    name: '때 맞추기', floor: 0xd8ecc0,
    items: [
      {
        title: '⑩ 허수아비 줄넘기',
        text: '양옆 허수아비 둘이 길을 가로지르는 긴 줄을 돌린다. 줄이 발밑에 올 때 점프! 돌수록 점점 빨라지고, 걸리면 넘어진다.',
        build(g) {
          for (const k of [-1, 1]) {
            g.add(mesh(merge([cyl(0.12, 0.12, 2, k * (W + 0.4), 1, 0, 0x8c6a4f, 8), box(1.4, 0.12, 0.12, k * (W + 0.4), 1.5, 0, 0x8c6a4f), ball(0.45, k * (W + 0.4), 2.3, 0, 0xf3d9a4), cyl(0.6, 0.5, 0.3, k * (W + 0.4), 2.75, 0, 0xe8a33a)])));
          }
          const pts = [];
          for (let i = 0; i <= 24; i++) { const x = -W - 0.4 + (i / 24) * (W * 2 + 0.8); pts.push(new THREE.Vector3(x, -1.72 * (1 - (x / (W + 0.4)) ** 2), 0)); }
          const rope = new THREE.Group();
          rope.position.y = 1.78;
          rope.add(mesh(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.07, 6), 0xe8584a), VC, 0.01));
          g.add(rope);
          return (t) => { const u = t % 12; rope.rotation.x = -(2.6 * u + 0.12 * u * u); };
        },
      },
      {
        title: '⑪ 종이 문 고르기',
        text: '길을 막은 벽에 똑같은 문 다섯. 진짜 종이 문은 부딪히면 "부욱" 찢어지며 넘어지고, 가짜 나무 문은 단단해서 "통" 튕겨 나온다.',
        build(g) {
          const posts = [];
          for (const x of [-6, -3.6, -1.2, 1.2, 3.6, 6]) posts.push(box(0.3, 2.7, 0.4, x, 1.35, -1, 0x8c6a4f));
          posts.push(box(12.4, 0.35, 0.45, 0, 2.8, -1, 0x6f4a26));
          g.add(mesh(merge(posts)));
          const paper = toon(0xffffff, { map: canvasTex((c) => {
            c.fillStyle = '#fff6e2'; c.fillRect(0, 0, 128, 128);
            c.strokeStyle = '#a0703f'; c.lineWidth = 5; c.strokeRect(3, 3, 122, 122);
            c.lineWidth = 3; for (const v of [43, 86]) { c.beginPath(); c.moveTo(v, 0); c.lineTo(v, 128); c.moveTo(0, v); c.lineTo(128, v); c.stroke(); }
          }) });
          const doorGeo = new THREE.BoxGeometry(2.1, 2.45, 0.08).translate(0, 1.23, 0);
          const doors = [-4.8, -2.4, 0, 2.4, 4.8].map((x) => {
            const d = mesh(doorGeo, paper, 0.015);
            d.position.set(x, 0, -1);
            g.add(d);
            return d;
          });
          const bits = Array.from({ length: 10 }, (_, i) => {
            const b = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.25), basic(0xfff6e2, { side: THREE.DoubleSide }));
            b.userData = { a: i * 0.63, s: 1 + (i % 3) * 0.5 };
            g.add(b);
            return b;
          });
          return (t) => {
            const u = t % 4;
            doors.forEach((d) => { d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); d.visible = true; });
            // 진짜(두 번째 문): 1초에 찢어지며 뒤로 넘어간다
            const real = doors[1];
            const f = sm(u, 1, 1.45);
            real.rotation.x = -f * PI / 2;
            real.visible = u < 3.2;
            bits.forEach((b) => {
              const k = u - 1;
              b.visible = k > 0 && k < 1;
              b.position.set(-2.4 + Math.cos(b.userData.a * 6) * k * b.userData.s * 1.5, 1.4 + 2.5 * k - 4 * k * k, -1.2 - k * 1.5);
              b.rotation.set(k * 6 + b.userData.a, k * 4, 0);
            });
            // 가짜(네 번째 문): 2.5초에 부딪혀 통 흔들린다
            const fake = doors[3];
            const w = u > 2.5 && u < 3.1 ? Math.sin((u - 2.5) * 30) * Math.exp(-(u - 2.5) * 6) : 0;
            fake.rotation.x = w * 0.12;
            fake.scale.set(1 + w * 0.05, 1, 1);
          };
        },
      },
      {
        title: '⑫ 하늘에서 도토리',
        text: '바닥에 그림자 동그라미가 점점 진해지면 그 자리로 커다란 도토리가 "쿵" 떨어진다. 그림자를 보고 비켜 서기!',
        build(g) {
          const SPOTS = [[-3, -3], [2, -4], [-1, 1], [3.5, 1.5], [-4, 3.5], [1, -1], [-2, -5.5], [0.5, 4]];
          const geo = merge([
            paint(new THREE.SphereGeometry(0.7, 16, 12).scale(1, 1.2, 1), 0xb5793f),
            paint(new THREE.SphereGeometry(0.78, 16, 8, 0, PI * 2, 0, PI / 2).scale(1, 0.6, 1).translate(0, 0.45, 0), 0xd8a868),
            cyl(0.07, 0.07, 0.35, 0, 1.0, 0, 0x6f4a26, 6),
          ]);
          const nuts = [0, 1, 2].map((k) => {
            const n = mesh(geo);
            const sh = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-PI / 2), basic(0x3b2a1d, { transparent: true, opacity: 0, depthWrite: false }));
            sh.position.y = 0.02;
            g.add(n, sh);
            return { n, sh, k };
          });
          const P = 2.4;
          return (t) => nuts.forEach(({ n, sh, k }) => {
            const tt = t + k * P / 3;
            const u = (tt % P) / P;
            const [x, z] = SPOTS[(Math.floor(tt / P) * 3 + k) % SPOTS.length];
            sh.position.x = x; sh.position.z = z;
            sh.material.opacity = u < 0.5 ? 0.45 * sm(u, 0, 0.5) : 0.45 * (1 - sm(u, 0.6, 0.9));
            sh.scale.setScalar(0.4 + 0.6 * sm(u, 0, 0.5));
            const fall = sm(u, 0.3, 0.5) ** 2;
            const land = u - 0.5;
            n.position.set(x, u < 0.5 ? 14 - 13.15 * fall : 0.85 + Math.abs(Math.sin(land * 12)) * 0.6 * Math.exp(-land * 8), z);
            const sq = u > 0.5 && u < 0.58 ? 0.7 : 1; // 쿵: 납작
            n.scale.set(1 / sq, sq * (1 - sm(u, 0.8, 1)), 1 / sq).multiplyScalar(1);
            n.visible = u > 0.28 && u < 0.99;
          });
        },
      },
    ],
  },
];
// 시안 3 (?set=3): 새 장애물 9종 더 (돌고 도는 · 물 건너기 · 피하기)
const ROWS3 = [
  {
    name: '돌고 도는', floor: 0xdcd0f2,
    items: [
      {
        title: '⑬ 빙글 원판', who: [0, 6.3],
        text: '길 가운데 커다란 원판이 빙글빙글 돈다. 올라서면 같이 돌아가고, 원판 위 담장이 몸을 밀어 낸다. 가끔 멈칫하더니 거꾸로 돌기 시작한다!',
        build(g) {
          const C = [0xff9fb8, 0xffd23f, 0x9be38a, 0x8fd3f7, 0xc6a6f0, 0xffb36b];
          const parts = C.map((c, k) => paint(new THREE.CylinderGeometry(5, 5, 0.4, 8, 1, false, k * PI / 3, PI / 3).translate(0, 0.2, 0), c));
          parts.push(cyl(0.6, 0.8, 0.8, 0, 0.6, 0, 0xffffff));
          for (let k = 0; k < 3; k++) parts.push(box(4.2, 0.7, 0.3, 2.9, 0.75, 0, 0xffffff).rotateY(k * 2 * PI / 3));
          const d = mesh(merge(parts));
          g.add(d);
          return (t) => { d.rotation.y = 7 * Math.sin(t * 0.24); }; // 가장 빠를 때 1.7rad/s, 멈췄다 거꾸로
        },
      },
      {
        title: '⑭ 솜사탕 롤러',
        text: '길을 가로질러 누운 폭신한 롤러 셋이 출발 쪽으로 굴러간다. 그냥 올라타면 뒤로 밀려 떨어지니 앞에서 높이 뛰어 넘어야 한다. 롤러마다 빠르기가 달라 쉴 틈이 짧다.',
        build(g) {
          const tex = (a, b) => canvasTex((c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? b : a; c.fillRect(i * 16, 0, 16, 128); } });
          g.add(mesh(merge([-4, 0, 4].flatMap((z) => [-1, 1].map((k) => box(0.35, 1.4, 0.35, k * (W + 0.3), 0.7, z, 0x8c6a4f))))));
          const rolls = [[-4, tex('#ff9fb8', '#ffffff'), 2.6], [0, tex('#ffd23f', '#ffffff'), 4.2], [4, tex('#8fd3f7', '#ffffff'), 3.4]].map(([z, map, sp]) => {
            const m = mesh(new THREE.CylinderGeometry(0.95, 0.95, W * 2 - 0.3, 24).rotateZ(PI / 2), toon(0xffffff, { map }));
            m.position.set(0, 1.0, z);
            g.add(m);
            return { m, sp };
          });
          return (t) => rolls.forEach(({ m, sp }) => { m.rotation.x = t * sp; }); // 윗면이 출발 쪽(+z)으로 흐른다
        },
      },
      {
        title: '⑮ 팽이 범퍼',
        text: '알록달록 커다란 팽이 넷이 길 위를 빠르게 돌아다닌다. 팽이에 닿으면 "핑" 하고 멀리 튕겨 나간다. 팽이가 지나갈 길을 읽고 빈틈으로!',
        build(g) {
          const tops = [[0xff8fb1, 0xffd23f], [0x6fb7f0, 0xfff6e2], [0x7cc35a, 0xc6a6f0], [0xffb36b, 0x8fd3f7]].map(([a, b], k) => {
            const o = new THREE.Group();
            const m = mesh(merge([
              paint(new THREE.ConeGeometry(1.2, 1.4, 18).rotateX(PI).translate(0, 0.7, 0), a),
              cyl(1.2, 1.2, 0.25, 0, 1.52, 0, b, 18),
              cyl(0.75, 0.75, 0.12, 0, 1.68, 0, a, 18),
              cyl(0.12, 0.12, 0.6, 0, 1.95, 0, 0xffffff, 8),
              ball(0.18, 0, 2.3, 0, b),
            ]));
            o.add(m);
            g.add(o);
            return { o, m, k };
          });
          return (t) => tops.forEach(({ o, m, k }) => {
            o.position.set(4 * Math.sin(t * (1 + k * 0.12) + k * 2.1), 0, 4.8 * Math.sin(t * (0.66 + k * 0.08) + k * 1.7));
            m.rotation.y = t * 9;
            o.rotation.set(0.1 * Math.cos(t * 3 + k), 0, 0.1 * Math.sin(t * 3 + k)); // 살짝 비틀거리며 돈다
          });
        },
      },
    ],
  },
  {
    name: '물 건너기', floor: 'water',
    items: [
      {
        title: '⑯ 둥실 구름', who: [0, 6.6],
        text: '물 위 구름 발판 셋이 저마다 다른 빠르기로 좌우를 오가며 둥실거린다. 구름끼리 나란히 올 때 다음 구름으로 폴짝! 늦으면 물로 풍덩.',
        build(g) {
          const cloud = merge([ball(0.9, -1, 0, 0, 0xffffff), ball(1.1, 0, 0.15, 0, 0xffffff), ball(0.9, 1, 0, 0, 0xffffff), ball(0.8, 0.3, 0, 0.6, 0xf4f8ff), ball(0.8, -0.3, 0, -0.6, 0xf4f8ff)]).scale(1, 0.55, 1);
          const clouds = [[-4, 1.1], [0, 1.5], [4, 1.25]].map(([z, sp], k) => {
            const c = mesh(cloud);
            g.add(c);
            return { c, z, sp, k };
          });
          return (t) => clouds.forEach(({ c, z, sp, k }) => {
            c.position.set(3.6 * Math.sin(t * sp + k * 2), 0.1 + 0.15 * Math.sin(t * 2.3 + k), z);
            c.rotation.z = 0.06 * Math.sin(t * 1.7 + k);
          });
        },
      },
      {
        title: '⑰ 연잎 징검다리', who: [0, 6.6],
        text: '연못 위 연잎을 밟고 건넌다. 연잎은 차례로 부르르 떨다가 물속으로 쑥 가라앉았다가 다시 떠오른다. 떨기 시작하면 얼른 옆 잎으로!',
        build(g) {
          const pond = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, 12).rotateX(-PI / 2), basic(0x6fc1ec, { transparent: true, opacity: 0.85, depthWrite: false }));
          pond.position.set(0, -0.3, -0.6);
          g.add(pond);
          const SPOTS = [[-3.5, 4], [0.5, 3.6], [3.8, 2], [-1.5, 1.2], [2, -0.8], [-3.8, -1.5], [0, -3], [3.5, -4], [-2.5, -4.8]];
          const pads = SPOTS.map(([x, z], k) => {
            const parts = [paint(new THREE.CylinderGeometry(1.25, 1.25, 0.15, 20, 1, false, 0.35, 2 * PI - 0.7), k % 2 ? 0x7cc35a : 0x93d36a)];
            if (k % 3 === 0) parts.push(ball(0.22, 0.4, 0.15, 0.4, 0xff9fb8));
            const p = mesh(merge(parts), VC, 0.015);
            p.rotation.y = k * 1.9;
            g.add(p);
            return { p, x, z, k };
          });
          const P = 3.6;
          return (t) => pads.forEach(({ p, x, z, k }) => {
            const u = ((t + k * 0.71) % P) / P;
            const shake = u > 0.45 && u < 0.58 ? Math.sin(t * 40) * 0.07 : 0;
            const down = u < 0.58 ? 0 : u < 0.64 ? sm(u, 0.58, 0.64) : u < 0.9 ? 1 : 1 - sm(u, 0.9, 0.98);
            p.position.set(x + shake, -0.2 + 0.03 * Math.sin(t * 2 + k) - 0.9 * down, z);
          });
        },
      },
      {
        title: '⑱ 무너지는 다리', who: [-2.6, 6.6],
        text: '물 위 좁은 나무다리 두 개. 판자가 출발 쪽부터 차례로 흔들리다 와르르 떨어지니 쉬지 말고 달려야 한다. 두 다리는 무너지는 때가 다르다.',
        build(g) {
          const N = 12;
          const rails = [];
          const bridges = [-2.6, 2.6].map((bx, b) => {
            for (const k of [-1, 1]) rails.push(cyl(0.05, 0.05, 12.4, 0, 0, 0, 0xe8d2a8, 6).rotateX(PI / 2).translate(bx + k * 1.25, 0.9, -0.4), cyl(0.08, 0.08, 4.9, bx + k * 1.25, -1.55, 5.7, 0x8c6a4f, 6), cyl(0.08, 0.08, 4.9, bx + k * 1.25, -1.55, -6.5, 0x8c6a4f, 6));
            const planks = Array.from({ length: N }, (_, k) => {
              const p = mesh(box(2.4, 0.18, 0.85, 0, 0, 0, k % 2 ? 0xc89a62 : 0xb5834d), VC, 0.015);
              p.userData = { x: bx, z: 5.5 - k * 1.0 };
              g.add(p);
              return p;
            });
            return { planks, b };
          });
          g.add(mesh(merge(rails), VC, 0.01));
          return (t) => bridges.forEach(({ planks, b }) => {
            const f = ((t * 0.24 + b * 0.5) % 1) * (N + 6) - 3; // 무너지는 앞머리 (판자 번호)
            planks.forEach((p, k) => {
              const d = f - k;
              const y = d < -1 ? 0 : d < 0 ? Math.sin(t * 50 + k) * 0.05 : -3 * d * d;
              p.position.set(p.userData.x, y, p.userData.z);
              p.rotation.x = d > 0 ? d * 0.8 * (k % 2 ? 1 : -1) : 0;
              p.visible = y > -5;
            });
          });
        },
      },
    ],
  },
  {
    name: '피하기', floor: 0xfde2c4,
    items: [
      {
        title: '⑲ 두더지 뿅',
        text: '바닥 구멍에서 두더지가 "뿅" 솟아오른다. 솟을 때 위에 서 있으면 하늘로 붕 날아가 뒤로 떨어진다. 구멍 테두리가 들썩이면 곧 나온다.',
        build(g) {
          const HOLES = [];
          for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) HOLES.push([(c - 1) * 3.8, (r - 1) * 4]);
          g.add(mesh(merge(HOLES.map(([x, z]) => paint(new THREE.CircleGeometry(0.85, 20).rotateX(-PI / 2).translate(x, 0.01, z), 0x3b2a1d))), VC, 0));
          const ORDER = [0, 4, 8, 2, 6, 1, 5, 3, 7];
          const mole = merge([
            paint(new THREE.CapsuleGeometry(0.55, 0.6, 4, 12), 0x9a6b4a),
            ball(0.18, 0, 0.35, 0.52, 0xff9fb8),
            ball(0.08, -0.2, 0.6, 0.45, 0x2a1d14), ball(0.08, 0.2, 0.6, 0.45, 0x2a1d14),
            paint(new THREE.SphereGeometry(0.6, 16, 8, 0, PI * 2, 0, PI / 2).translate(0, 0.62, 0), 0xffd23f),
          ]);
          const ms = HOLES.map(([x, z], k) => {
            const rim = mesh(paint(new THREE.TorusGeometry(0.85, 0.13, 6, 20).rotateX(PI / 2), 0x8c6a4f), VC, 0.015);
            rim.position.set(x, 0.05, z);
            const m = mesh(mole);
            m.position.set(x, -1.3, z);
            g.add(rim, m);
            return { rim, m, off: (ORDER[k] % 5) / 5 }; // 두 마리씩 함께
          });
          const P = 2.2;
          return (t) => ms.forEach(({ rim, m, off }) => {
            const u = (t / P + off) % 1;
            rim.position.y = 0.05 + (u > 0.6 && u < 0.8 ? Math.abs(Math.sin(t * 30)) * 0.12 : 0);
            m.position.y = u < 0.8 ? -1.3 : u < 0.84 ? -1.3 + 2.1 * sm(u, 0.8, 0.84) : u < 0.95 ? 0.8 : 0.8 - 2.1 * sm(u, 0.95, 1);
            m.scale.set(1, u > 0.82 && u < 0.88 ? 1.2 : 1, 1); // 뿅: 길쭉
            m.visible = m.position.y > -1;
          });
        },
      },
      {
        title: '⑳ 물총 꽃',
        text: '양옆 꽃 화분 넷이 번갈아 가슴 높이로 물줄기를 쏘며 앞뒤로 훑는다. 맞으면 옆으로 밀려 미끄러진다. 쏘기 전에 꽃잎을 오므려 알려준다.',
        build(g) {
          const dropMat = basic(0xbfe8ff);
          const dropGeo = new THREE.SphereGeometry(0.09, 6, 4);
          const jetMat = basic(0x7fcfff, { transparent: true, opacity: 0.85 });
          const jetGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
          const SEG = 16;
          const A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
          const flowers = [[-1, -4.5], [1, -1.5], [-1, 1.5], [1, 4.5]].map(([side, z], k) => {
            const x = side * (W + 0.6);
            g.add(mesh(merge([cyl(0.55, 0.4, 0.7, x, 0.35, z, 0xd97b4a), cyl(0.06, 0.06, 0.8, x, 1.0, z, 0x7cc35a, 6)])));
            const head = new THREE.Group();
            head.position.set(x, 1.45, z);
            head.rotation.y = side > 0 ? PI : 0; // 꽃 얼굴이 길 쪽(+x)을 본다
            const petals = [];
            for (let i = 0; i < 6; i++) petals.push(paint(new THREE.SphereGeometry(0.42, 10, 8).scale(0.25, 1, 0.55).translate(0, 0.55, 0).rotateX(i * PI / 3), 0xff8fb1));
            const pet = mesh(merge(petals), VC, 0.015);
            head.add(pet, mesh(ball(0.3, 0.1, 0, 0, 0xffd23f).scale(0.7, 1, 1), VC, 0.015));
            g.add(head);
            const drops = Array.from({ length: 8 }, (_, i) => {
              const d = new THREE.Mesh(dropGeo, dropMat);
              d.userData.ph = i / 8;
              g.add(d);
              return d;
            });
            const segs = Array.from({ length: SEG }, () => { const m = new THREE.Mesh(jetGeo, jetMat); g.add(m); return m; });
            drops.segs = segs;
            return { side, x, z, k, pet, drops, head };
          });
          const P = 3.6;
          return (t) => flowers.forEach(({ side, x, z, k, pet, drops, head }) => {
            const u = ((t + k * P / 4) % P) / P;
            pet.scale.setScalar(u < 0.25 ? 1 - 0.4 * sm(u, 0.05, 0.25) : u < 0.65 ? 0.6 + 0.4 * sm(u, 0.25, 0.32) : 1); // 오므렸다 → 활짝 쏜다
            const aim = 1.8 * Math.sin((u - 0.27) / 0.38 * PI * 2); // 쏘는 동안 앞뒤로 훑는다
            head.rotation.y = (side > 0 ? PI : 0) - side * aim * 0.12;
            const at = (s, v) => v.set(x - side * s * (W * 2 + 0.6), 1.45 + 1.2 * s * (1 - s) - 0.9 * s, z + aim * s);
            const hd = sm(u, 0.27, 0.32), tl = sm(u, 0.6, 0.66); // 앞머리가 뻗어 나가고, 끝날 때 꼬리가 떨어져 나간다
            const live = hd - tl > 0.01;
            drops.segs.forEach((m, j) => {
              m.visible = live;
              if (!live) return;
              at(tl + (hd - tl) * j / SEG, A);
              at(tl + (hd - tl) * (j + 1) / SEG, B);
              const len = A.distanceTo(B);
              m.quaternion.setFromUnitVectors(UP, B.sub(A).normalize());
              m.position.copy(A).addScaledVector(B, len / 2);
              const r = 0.16 * (1 + 0.18 * Math.sin(t * 22 + j * 1.7));
              m.scale.set(r, len * 1.04, r);
            });
            drops.forEach((d, j) => {
              d.visible = live;
              at(tl + (hd - tl) * ((t * 1.3 + d.userData.ph) % 1), A);
              d.position.set(A.x, A.y + Math.sin(j * 2.3 + t * 9) * 0.22, A.z + Math.cos(j * 1.9 + t * 7) * 0.22);
            });
          });
        },
      },
      {
        title: '㉑ 둥실 비눗방울',
        text: '왼쪽 비눗방울 기계에서 커다란 방울이 둥실둥실 떠온다. 방울에 닿으면 "퐁" 터지면서 몸이 뒤로 튕긴다. 낮게 오는 방울은 뛰어 넘기!',
        build(g) {
          g.add(mesh(merge([box(1, 1.2, 1.6, -W - 0.9, 0.6, -0.5, 0x8fd3f7), cyl(0.12, 0.12, 0.6, -W - 0.9, 1.5, -0.5, 0xffffff, 8), paint(new THREE.TorusGeometry(0.55, 0.08, 6, 20).rotateY(PI / 2).translate(-W - 0.4, 1.4, -0.5), 0xff8fb1)])));
          const bubbles = Array.from({ length: 9 }, (_, k) => {
            const mat = basic(0xbfe8ff, { transparent: true, opacity: 0.4, depthWrite: false });
            const b = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat);
            const shine = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), basic(0xffffff, { transparent: true, opacity: 0.9 }));
            shine.position.set(-0.4, 0.45, 0.6);
            b.add(shine);
            b.userData = { k, r: 0.7 + (k % 3) * 0.3, y: k % 3 === 2 ? 1.4 : 0.55, z: -5.5 + ((k * 0.53) % 1) * 11 };
            g.add(b);
            return b;
          });
          const P = 4.5;
          return (t) => bubbles.forEach((b) => {
            const { k, r, y, z } = b.userData;
            const u = ((t + k * P / 9) % P) / P;
            const pop = sm(u, 0.9, 0.97);
            b.position.set(-W + u * (W * 2 + 0.5), y + r * 0.6 + 0.35 * Math.sin(t * 2 + k), z + 0.6 * Math.sin(t * 0.8 + k));
            const w = 0.06 * Math.sin(t * 5 + k);
            b.scale.set(r * (1 + w + pop * 0.3), r * (1 - w + pop * 0.3), r * (1 + pop * 0.3));
            b.material.opacity = 0.4 * (1 - pop);
            b.visible = u < 0.97;
          });
        },
      },
    ],
  },
];
const SET = { 2: 2, 3: 3 }[new URLSearchParams(location.search).get('set')] ?? 1;
const ROWS = [ROWS1, ROWS2, ROWS3][SET - 1];

// 꽝 발판 3 × 3 (가운데 4번이 꽝 역할) · qmark: 물음표 무늬 · jelly: 둥근 젤리
function tileGrid(color, qmark = false, jelly = false) {
  const tiles = [];
  for (let i = 0; i < 9; i++) {
    const x = (i % 3 - 1) * 4;
    const z = (Math.floor(i / 3) - 1) * 4;
    const geo = jelly ? paint(new THREE.CapsuleGeometry(0.6, 2.4, 4, 12).rotateZ(PI / 2).scale(1, 0.55, 2.7), color(i)) : paint(new THREE.BoxGeometry(3.85, 0.4, 3.85), color(i));
    const mat = jelly ? toon(0xffffff, { vertexColors: true, transparent: true, opacity: 0.88 }) : VC;
    const m = mesh(geo, mat, 0.015);
    m.position.set(x, jelly ? 0.1 : -0.2, z);
    m.userData.x = x;
    if (qmark) {
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2).rotateX(-PI / 2), basic(0xffffff, { map: qTex(), transparent: true }));
      q.position.y = 0.21;
      m.add(q);
    }
    tiles.push(m);
  }
  return tiles;
}
const canvasTex = (draw) => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; draw(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
let qT = null;
const qTex = () => (qT ??= canvasTex((c) => { c.font = 'bold 100px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e8a33a'; c.fillText('?', 64, 70); }));
const crackTex = () => canvasTex((c) => {
  c.strokeStyle = '#4a3525'; c.lineWidth = 4; c.lineCap = 'round';
  for (const [a, b] of [[[64, 64], [20, 30]], [[64, 64], [110, 40]], [[64, 64], [40, 115]], [[64, 64], [100, 100]], [[30, 40], [10, 70]]]) { c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); }
});

// 흔들 망치·공 공통: 양옆 기둥 + 가로대에 매달려 좌우로 흔들 (게임과 같은 폭·빠르기)
function pendulum(g, head, frameColor = 0x8c6a4f) {
  const Y = 6.8;
  g.add(mesh(merge([box(0.35, Y + 0.4, 0.35, -W - 0.2, (Y + 0.4) / 2, 0, frameColor), box(0.35, Y + 0.4, 0.35, W + 0.2, (Y + 0.4) / 2, 0, frameColor), box(W * 2 + 0.8, 0.35, 0.35, 0, Y + 0.2, 0, frameColor)])));
  const pivot = new THREE.Group();
  pivot.position.y = Y;
  pivot.add(head);
  g.add(pivot);
  return (t) => { pivot.rotation.z = Math.asin(4.8 * Math.sin(1.7 * t) / 6); };
}

// ── 화면 ──
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.setScissorTest(true);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#dff0f8');
scene.add(new THREE.HemisphereLight(0xfff6ec, 0x9cc98a, 0.55));
const GAP = 40; // 칸마다 멀리 떨어뜨려 놓고 칸마다 카메라를 따로 둔다
const grid = document.getElementById('grid');
const cells = [];
let focus = -1; // 누른 칸 하나만 크게 (다시 누르면 9칸)
ROWS.forEach((row, r) => row.items.forEach((it, c) => {
  const g = new THREE.Group();
  g.position.set(c * GAP, 0, r * GAP);
  scene.add(g);
  // 길 한 토막 (바닥 · 양옆 노란 난간). 물 줄은 바닥 대신 물이 보이게
  if (row.floor !== 'water') g.add(mesh(box(W * 2, 0.5, 14, 0, -0.25, 0, row.floor), VC, 0.005));
  else {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-PI / 2), basic(0x7fc8e8));
    water.position.y = -4;
    g.add(water);
    if (it.who) g.add(mesh(box(W * 2, 0.5, 1.4, 0, -0.25, 6.6, 0xf3e3c3), VC, 0.005)); // 주민이 서는 출발 발판
  }
  for (const k of [-1, 1]) g.add(mesh(box(0.3, 0.7, 14, k * (W + 0.15), 0.35, 0, 0xffc531), VC, 0.01));
  const update = it.build(g);
  // 크기를 가늠하게 주민 하나 (막대·망치가 지나가는 자리 옆)
  const v = createVillager(PRESETS[(r + c) % 2 ? 'girl' : 'boy'], { texScale: 0.5, hairSegs: 240 });
  v.root.position.set(...(it.who ? [it.who[0], 0, it.who[1]] : [row.floor === 'water' ? -4 : 4.2, 0, 5.4])); // 막대가 도는 원(5.7m)·망치 길 밖에 세운다
  v.root.rotation.y = PI;
  v.root.scale.setScalar(1.7); // 게임 캐릭터 크기 (character.js SCALE)
  g.add(v.root);
  const sun = new THREE.DirectionalLight(0xfff3dc, 0.85);
  sun.position.set(c * GAP - 6, 14, r * GAP + 8);
  sun.target.position.set(c * GAP, 0, r * GAP);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 });
  scene.add(sun, sun.target);
  // 게임처럼 뒤에서 내려다보기 (조금 더 가까이)
  const cam = new THREE.PerspectiveCamera(38, 1, 0.5, 80);
  cam.position.set(c * GAP, 11, r * GAP + 13);
  cam.lookAt(c * GAP, 0.8, r * GAP);
  const el = document.createElement('div');
  el.className = `cell${it.now ? ' now' : ''}`;
  el.innerHTML = `<h2>${row.name} · ${it.title}</h2><p>${it.text}</p>`;
  const i = cells.length;
  el.onclick = () => { focus = focus === i ? -1 : i; grid.classList.toggle('one', focus >= 0); grid.querySelectorAll('.cell').forEach((e, k) => e.classList.toggle('big', k === focus)); };
  grid.appendChild(el);
  cells.push({ update, v, cam });
}));

function resize() {
  renderer.setSize(innerWidth, (innerHeight - 48), false);
  const aspect = innerWidth / (innerHeight - 48);
  const fov = Math.max(38, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(27)) / aspect))); // 칸이 좁아도 길 양옆(난간 밖 선풍기·허수아비)까지 보이게
  for (const c of cells) { c.cam.aspect = aspect; c.cam.fov = fov; c.cam.updateProjectionMatrix(); }
}
addEventListener('resize', resize);
resize();

let speed = 1, paused = false, t = 0;
for (const b of document.querySelectorAll('[data-speed]')) b.onclick = () => { speed = +b.dataset.speed; document.querySelectorAll('[data-speed]').forEach((x) => x.classList.toggle('on', x === b)); };
for (const b of document.querySelectorAll('[data-set]')) { b.classList.toggle('on', +b.dataset.set === SET); b.onclick = () => { location.search = `?set=${b.dataset.set}`; }; }
const pauseBtn = document.getElementById('pause');
pauseBtn.onclick = () => { paused = !paused; pauseBtn.classList.toggle('on', paused); pauseBtn.textContent = paused ? '이어 보기' : '멈춤'; };
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = paused ? 0 : Math.min(clock.getDelta(), 0.05) * speed;
  if (paused) clock.getDelta();
  t += dt;
  const Wd = innerWidth, H = (innerHeight - 48);
  cells.forEach((c, i) => {
    c.update(t);
    syncToon(c.v.root, true, 0.65);
    if (dt > 0) c.v.update(t, dt);
    if (focus >= 0 && i !== focus) return;
    const cw = focus >= 0 ? Wd : Wd / 3, ch = focus >= 0 ? H : H / 3;
    const x = focus >= 0 ? 0 : (i % 3) * cw, y = focus >= 0 ? 0 : H - (Math.floor(i / 3) + 1) * ch;
    renderer.setViewport(x, y, cw, ch);
    renderer.setScissor(x, y, cw, ch);
    renderer.render(scene, c.cam);
  });
});
window.obstacleSamples = { cells };
