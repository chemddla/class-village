// 고양이 용병단 전용 옷·모자·장비 (시안 mercs.html): 고양이 머리·몸(animal-head.js)을 다 만든 뒤 앞치마 대신 입힌다
// 치수는 쉬는 자세의 몸 그대로 (m): 발 0 · 허리 0.2 · 목 0.34 · 머리 가운데 0.52. 천은 몸 겉면을 재서(radiusAt) 그 위에 띄운다
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CAT_COATS, withRestPose, applyShort, skullPoint, skullNormal, withHeadShape, reshapeBody } from './animal-head.js';
import { starGeo } from './equipment.js';
import { closedSheet as openSheet, radiusAt, attach, skinToBody, PROXY, ZC } from './cat-apron.js';

const PI = Math.PI, { lerp, smoothstep, clamp } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// 생김새: 마을 고양이의 본 모양에서 얼굴형(head)·눈(layout·eye)·귀·주둥이·털 무늬(marks)·꼬리를 저마다 바꾼다 (값의 뜻은 animal-head.js)
// marks(o, one, two, a, t): one 은 그 자리에만, two 는 좌우 대칭 붓질 (점 [둘레각, 높이 0 정수리 ~ 1 턱 밑] 셋과 굵기) · o.s 줄무늬 색 · o.alt 둘째 털색 · o.w 흰 털
const more = (o, k, v) => { if (v > o[k]) o[k] = v; };
const blob = (a, t, ca, ct, ra, rt, soft = 0.25) => Math.abs(t - ct) >= rt * (1 + soft) ? 0 : 1 - smoothstep(Math.hypot(Math.atan2(Math.sin(a - ca), Math.cos(a - ca)) / ra, (t - ct) / rt), 1 - soft, 1 + soft); // 둥근 얼룩 (뒤통수 ±PI 를 넘어가도 이어진다)
const dots = (o, k, a, t, list, r = 0.05) => { for (const [ca, ct, m = 1] of list) more(o, k, blob(Math.abs(a), t, ca, ct, (r * m) / Math.sin(ct * PI), (r * m) / PI, 0.3)); };
const backBars = (o, a, t, n, from = 1.75) => { const aa = Math.abs(a), w = smoothstep(aa, from, from + 0.5); if (w > 0 && t > 0.1 && t < 0.8) { const f = (t * n) % 1; more(o, 's', 0.9 * (1 - smoothstep(Math.abs(f - 0.5) - 0.17 * w, 0, 0.06))); } };
const rings = (n, w = 0.32, tip = 0.9) => (u) => { const f = (u * n) % 1; return [Math.max(0.92 * (1 - smoothstep(Math.abs(f - 0.5), w / 2, w / 2 + 0.07)) * smoothstep(u, 0.08, 0.16), 0.95 * smoothstep(u, tip - 0.05, tip)), 0]; };
const limbDots = (u, v, nu, nv, r) => { const y = v * nv, row = Math.floor(y), x = u * nu + (row % 2) / 2, fx = x - Math.floor(x) - 0.5, fy = y - row - 0.5; return 1 - smoothstep(Math.hypot(fx, fy), r * 0.8, r * 1.2); };
// 얼굴은 마을 고양이의 귀여운 본 얼굴을 지킨다: 눈을 키우거나 머리를 누르거나 얼굴에 그림을 많이 얹으면 금세 징그러워진다 (2026-12-24). 차이는 귀·꼬리·몸집·간단한 무늬로
const SKINS = {
  // 백호: 뒷면이 까만 둥근 귀, 이마의 짧은 가로줄 셋, 볼 줄무늬, 굵은 고리 꼬리, 떡 벌어진 몸
  captain: {
    from: 'gray', fur: '#f5f2ec', stripe: '#4a4650', cream: '#ffffff', white: '#ffffff', iris: ['#dff2ff', '#4b9be0'], irisRim: ['#2d6cab', '#1b426f'], irisShade: '20,35,65', alt: '#e3a39c', face: 'cool',
    head: { w: 1.02, cheek: 0.02 }, muzzle: 1.06,
    ear: { w: 0.13, h: 0.1, tip: 0.05, a: 0.98, th: 0.26, out: 0.62, back: '#4a4650', spot: [0.24, 0.24] },
    marks(o, one, two, a, t) {
      for (const [y, w] of [[0.2, 0.3], [0.275, 0.23], [0.345, 0.14]]) more(o, 's', two([-w, y], [0, y + 0.012], [w, y - 0.012], 0.04));
      for (const [y, x0, x1] of [[0.57, 0.88, 1.5], [0.66, 0.9, 1.5]]) more(o, 's', (1 - smoothstep(Math.abs(a), 1.2, 1.5)) * two([x0, y + 0.012], [(x0 + x1) / 2, y], [x1, y - 0.035], 0.042));
      more(o, 's', two([0.29, 0.436], [0.44, 0.416], [0.62, 0.41], 0.019)); // 눈썹
      more(o, 'alt', 0.85 * one([-0.62, 0.655], [-0.67, 0.69], [-0.71, 0.73], 0.016)); // 볼의 작은 흉터
      backBars(o, a, t, 8);
    },
    tail: { r: 1.5, paint: rings(6, 0.42), pts: [[0, 0, 0], [0.006, -0.03, -0.035], [0.02, -0.06, -0.08], [0.03, -0.075, -0.14], [0.045, -0.06, -0.2], [0.065, -0.005, -0.235], [0.085, 0.06, -0.225], [0.095, 0.11, -0.19]] },
    build: { wide: 1.08, leg: 1.06, head: 0.98 },
  },
  // 은비: 쫑긋한 귀, 이마의 가는 은줄, 길고 가는 꼬리, 조금 긴 다리
  vice: {
    from: 'american', fur: '#c3cce0', stripe: '#7480a4', cream: '#e6ebf5', white: '#fbfaf7', iris: ['#f0defa', '#9a6cc8'], irisRim: ['#6a4798', '#3f2a63'], irisShade: '45,25,70', face: 'pretty', lips: 'smile', bullseye: false,
    head: { w: 0.99, jaw: -0.04 },
    ear: { w: 0.13, h: 0.15, tip: 0.014, a: 1.06, th: 0.28, out: 0.68 },
    marks(o, one, two, a, t) {
      const f = 1 - smoothstep(t, 0.3, 0.42);
      more(o, 's', 0.8 * f * one([0, 0.2], [0, 0.3], [0, 0.43], 0.024));
      more(o, 's', 0.7 * f * two([0.17, 0.2], [0.16, 0.29], [0.11, 0.41], 0.02));
      for (const y of [0.6, 0.665]) more(o, 's', 0.6 * two([0.95, y + 0.01], [1.15, y], [1.4, y - 0.03], 0.02));
    },
    tail: { r: 0.85, paint: (u) => [0.7 * (1 - smoothstep(Math.abs((u * 9) % 1 - 0.5), 0.1, 0.2)) * smoothstep(u, 0.1, 0.2), smoothstep(u, 0.84, 0.9)], pts: [[0, 0, 0], [0.006, -0.02, -0.035], [0.02, -0.035, -0.09], [0.03, -0.02, -0.16], [0.03, 0.05, -0.215], [0.05, 0.13, -0.21], [0.09, 0.2, -0.19], [0.13, 0.225, -0.215], [0.15, 0.2, -0.25]] },
    build: { wide: 0.96, leg: 1.18, arm: 1.03, head: 0.98 },
  },
  // 콩이: 눈웃음 짓는 막내. 한쪽만 접힌 귀, 볼의 콩깍지 얼룩, 위로 선 짧은 꼬리, 작은 몸
  field1: {
    from: 'korean', fur: '#f6dfb4', stripe: '#d9a463', alt: '#e2b06e', cream: '#fdf1d6', white: '#fffaf0', face: 'smile',
    ear: { L: { fold: 1.9, h: 0.12 } },
    marks(o, one, two, a, t) {
      more(o, 'alt', blob(a, t, 0.72, 0.5, 0.5, 0.15, 0.12)); more(o, 'alt', blob(a, t, -2.3, 0.4, 0.7, 0.16, 0.12)); more(o, 'alt', blob(a, t, 2.7, 0.62, 0.5, 0.12, 0.12));
    },
    bodyPaint: { 팔: (u, v) => [0.8 * blob(u, v, 0.75, 0.62, 0.17, 0.2), 0, 0], 다리: () => [0, 0, 0.2] },
    tail: { r: 0.95, paint: (u) => [0.95 * smoothstep(u, 0.6, 0.68), 0], pts: [[0, 0, 0], [0.004, -0.012, -0.035], [0.02, -0.018, -0.085], [0.055, 0.005, -0.13], [0.095, 0.055, -0.145], [0.115, 0.115, -0.13]] },
    build: { leg: 0.92, arm: 0.94, head: 1.07 },
  },
  // 번개: 아주 큰 귀, 볼과 뒤통수의 점무늬, 긴 고리 꼬리, 날씬하고 긴 다리
  field2: {
    from: 'savannah', fur: '#f0be6a', stripe: '#5a3d28', cream: '#fbe6bd', white: '#fff8e8', face: 'cool', lips: 'smile', iris: ['#e9f6b0', '#7db03e'],
    ear: { w: 0.165, h: 0.2, tip: 0.026, a: 0.88, th: 0.23, out: 0.42 },
    marks(o, one, two, a, t) {
      if (Math.abs(a) > 0.95) dots(o, 's', a, t, [[1.2, 0.6, 0.9], [1.12, 0.69, 0.8], [1.45, 0.52, 0.9], [1.5, 0.66, 0.9], [1.75, 0.58], [1.8, 0.44], [1.85, 0.72, 0.9], [2.1, 0.52], [2.12, 0.37, 0.9], [2.15, 0.65], [2.45, 0.44], [2.45, 0.58], [2.5, 0.72, 0.9], [2.8, 0.51], [2.82, 0.37, 0.9], [2.82, 0.65]], 0.07);
    },
    bodyPaint: { 어깨: (u, v) => [0.8 * limbDots(u, v, 5, 4, 0.24), 0, 0], 팔: (u, v) => [0.8 * limbDots(u, v, 4, 4, 0.24) * smoothstep(v, 0.3, 0.45), 1 - smoothstep(v, 0.22, 0.34), 0], 다리: () => [0, 0, 0.2] },
    tail: { r: 0.85, paint: rings(7, 0.4, 0.88), pts: [[0, 0, 0], [0.006, -0.02, -0.035], [0.02, -0.045, -0.09], [0.035, -0.055, -0.17], [0.045, -0.02, -0.25], [0.05, 0.05, -0.29], [0.06, 0.11, -0.275]] },
    build: { wide: 0.95, leg: 1.22, arm: 1.04, head: 0.97 },
  },
  // 밤톨: 통통한 볼, 등 뒤로 솟은 큰 다람쥐 꼬리, 뒤통수의 다람쥐 줄, 땅딸막한 몸
  forest1: {
    from: 'norwegian', fur: '#b87a4e', stripe: '#6a3c24', alt: '#f3d9b4', cream: '#ecc9a2', white: '#fdf1dc', face: 'round', lips: 'smile', blush: true, cheekTufts: false, eye: { halo: '#e6bf97' },
    head: { w: 1.02, cheek: 0.05, jaw: 0.03 },
    ear: { w: 0.125, h: 0.125, tip: 0.02, a: 1.02, th: 0.27, out: 0.56 },
    marks(o, one, two, a, t) {
      const f = 1 - smoothstep(t, 0.36, 0.47);
      more(o, 's', 0.85 * f * one([0, 0.2], [0, 0.32], [0, 0.48], 0.036)); more(o, 's', 0.85 * f * two([0.2, 0.2], [0.19, 0.3], [0.12, 0.45], 0.03));
      for (const y of [0.58, 0.655]) more(o, 's', 0.6 * (1 - smoothstep(Math.abs(a), 1.25, 1.5)) * two([0.98, y + 0.01], [1.2, y], [1.5, y - 0.03], 0.03));
      const aa = Math.abs(a); if (aa > 2.4) { more(o, 's', 1 - smoothstep(Math.abs(aa - PI), 0.1, 0.16)); more(o, 'alt', 1 - smoothstep(Math.abs(aa - 2.78), 0.09, 0.15)); }
    },
    tail: { r: 2.1, fluff: 0.16, rad: (t) => 0.55 + 1.25 * Math.sin(PI * clamp(t * 0.95 + 0.02, 0, 1)) ** 0.8, paint: (u, v) => [0.85 * (1 - smoothstep(Math.abs(v - 0.75), 0.09, 0.16)), 0, 0.5 * smoothstep(u, 0.75, 0.95)], pts: [[0, 0, 0], [0.004, -0.03, -0.05], [0.012, -0.035, -0.13], [0.02, 0.02, -0.215], [0.024, 0.11, -0.245], [0.026, 0.2, -0.26], [0.028, 0.275, -0.295], [0.03, 0.325, -0.36]] },
    build: { wide: 1.06, leg: 0.93, arm: 0.96, head: 1.03 },
  },
  // 달래: 분홍 볼, 이마의 작고 흰 사슴 점, 짧고 몽실한 꼬리, 작은 몸
  forest2: {
    from: 'scottish', fur: '#eab999', stripe: '#cf8f6c', cream: '#fbe6d2', white: '#fff8ee', face: 'pretty', lips: 'smile', blush: true, iris: ['#eef6c8', '#8fbc56'], irisRim: ['#5d8a3a', '#355223'], irisShade: '30,50,15',
    ear: { w: 0.08, h: 0.03, tip: 0.02 },
    marks(o, one, two, a, t) { dots(o, 'w', a, t, [[0.12, 0.33, 0.9], [0.3, 0.37, 0.75], [0.46, 0.33, 0.6]], 0.036); },
    bodyPaint: { 어깨: () => [0, 0, 0], 팔: (u, v) => [0, 1 - smoothstep(v, 0.22, 0.32), 0], 다리: () => [0, 0, 0.3] },
    tail: { r: 1.75, fluff: 0.08, rad: (t) => 0.75 + 0.5 * Math.sin(PI * t), paint: (u, v) => [0, Math.max(smoothstep(u, 0.7, 0.85), 1 - smoothstep(Math.abs(v - 0.5), 0.12, 0.24)), 0], pts: [[0, 0, 0], [0.004, -0.01, -0.04], [0.01, 0, -0.095], [0.014, 0.035, -0.135], [0.016, 0.07, -0.14]] },
    build: { wide: 0.97, leg: 0.98, head: 1.03 },
  },
  // 물결: 모자 밑으로 나온 작고 둥근 귀, 옅은 하늘빛 아랫얼굴, 뿌리가 굵은 수달 꼬리
  swamp1: {
    from: 'russian', solid: false, fur: '#7fb0c0', stripe: '#5b8fa3', cream: '#b9dbe2', white: '#eaf5f5', face: 'round', lips: 'smile', blush: true, iris: ['#fff3a6', '#e8a92c'], irisRim: ['#b0661c', '#6e3c10'], irisShade: '70,40,10', nose: '#5a7886', eye: { halo: '#c4e0e6' },
    head: { w: 1.02 }, muzzle: 1.05, noseSize: 1.08,
    ear: { w: 0.085, h: 0.065, tip: 0.04, a: 1.4, th: 0.39, out: 1.1, k: 0.97 },
    marks(o, one, two, a, t) { const aa = Math.abs(a); if (aa > 2) for (const y of [0.45, 0.55, 0.65]) more(o, 's', 0.6 * (1 - smoothstep(Math.abs(t - y - 0.012 * Math.sin(a * 11)), 0.006, 0.012)) * smoothstep(aa, 2, 2.3)); },
    tail: { r: 1, rad: (t) => 2.3 - 1.7 * t, paint: (u, v) => [0.35 * smoothstep(u, 0.4, 0.9), 0, 0.2], pts: [[0, 0.01, 0.01], [0.006, -0.02, -0.04], [0.02, -0.05, -0.1], [0.035, -0.08, -0.17], [0.055, -0.088, -0.25], [0.078, -0.082, -0.33], [0.1, -0.066, -0.4]] },
    build: { wide: 1.03, leg: 0.95, head: 1.01 },
  },
  // 먹구름: 붓털 달린 큰 귀 한쪽이 찢겼고, 풍성한 볼털과 구름 같은 꼬리, 가장 큰 몸
  swamp2: {
    from: 'mainecoon', fur: '#6d7280', stripe: '#3c3f4b', cream: '#a3a8b4', white: '#e4e7ec', face: 'round', lidUp: 0.34, lips: 'smile', eye: { halo: '#a9aeba' },
    ear: { w: 0.155, h: 0.165, tip: 0.014, a: 0.98, th: 0.25, out: 0.55, lynx: 0.45, L: { notch: 0.028 } }, cheekTufts: 1,
    tail: { r: 2.4, fluff: 0.13, rad: (t) => 0.8 + 0.45 * Math.sin(PI * t), pts: [[0, 0, 0], [0.006, -0.025, -0.04], [0.02, -0.045, -0.1], [0.04, -0.045, -0.18], [0.065, 0, -0.25], [0.09, 0.075, -0.265], [0.115, 0.145, -0.23]] },
    build: { wide: 1.1, head: 1.0 },
  },
  // 노을: 해 질 녘 빛깔. 뒤통수와 귀·꼬리 끝으로 갈수록 자줏빛, 크고 쫑긋한 귀, 가는 꼬리, 날렵한 몸
  desert1: {
    from: 'abyssinian', solid: false, ticked: false, fur: '#ec9a66', stripe: '#a5577e', alt: '#b0628c', cream: '#fbdcb4', white: '#fff2dc', iris: ['#d8f6f0', '#38a39a'], irisRim: ['#1f6e6c', '#134746'], irisShade: '15,45,45', nose: '#c8625c', face: 'pretty', lips: 'smile', blush: true, eye: { halo: '#fbd8b0' },
    head: { w: 0.99 },
    ear: { w: 0.15, h: 0.17, tip: 0.014, a: 0.98, th: 0.27, out: 0.55, back: '#b0628c' },
    marks(o, one, two, a, t) { more(o, 'alt', 0.85 * smoothstep(Math.abs(a), 1.5, 2.7)); },
    bodyPaint: { 어깨: () => [0, 0, 0], 팔: (u, v) => [0, 1 - smoothstep(v, 0.22, 0.32), 0], 다리: () => [0, 0, 0.3] },
    tail: { r: 0.9, paint: (u) => [0.95 * smoothstep(u, 0.25, 0.85), 0], pts: [[0, 0, 0], [0.006, -0.02, -0.035], [0.02, -0.035, -0.09], [0.035, -0.02, -0.16], [0.05, 0.04, -0.21], [0.07, 0.11, -0.215], [0.1, 0.165, -0.19]] },
    build: { wide: 0.95, leg: 1.12, arm: 1.02, head: 0.98 },
  },
  // 땡볕: 모래빛 털, 이마의 햇살 줄 셋, 통통한 볼, 끝이 까만 굵은 고리 꼬리, 둥글둥글한 몸
  desert2: {
    from: 'cheese', fur: '#eac07a', stripe: '#a8713a', cream: '#f8e2b4', white: '#fffaf0', iris: ['#fff0b0', '#c98a2c'], irisRim: ['#8c5a1c', '#5a380e'], irisShade: '60,40,10', face: 'round', lips: 'smile', blush: true, eye: { halo: '#f8e2b4' },
    head: { w: 1.03, cheek: 0.05, jaw: 0.02 }, muzzle: 1.05,
    ear: { w: 0.115, h: 0.1, tip: 0.03, a: 1.12, th: 0.32, out: 0.8 },
    marks(o, one, two, a, t) {
      const f = 1 - smoothstep(t, 0.4, 0.47);
      more(o, 's', 0.85 * f * one([0, 0.3], [0, 0.36], [0, 0.44], 0.03)); more(o, 's', 0.85 * f * two([0.24, 0.31], [0.2, 0.37], [0.16, 0.43], 0.026));
      backBars(o, a, t, 7);
    },
    tail: { r: 1.45, paint: rings(5, 0.36, 0.84), pts: [[0, 0, 0], [0.006, -0.025, -0.035], [0.02, -0.045, -0.085], [0.04, -0.045, -0.145], [0.065, -0.005, -0.19], [0.085, 0.055, -0.195], [0.095, 0.105, -0.17]] },
    build: { wide: 1.12, leg: 0.95, arm: 0.98, head: 1.03 },
  },
  // 눈송이: 눈처럼 흰 몸에 귀·얼굴 가운데·발·꼬리 끝만 잿빛 밤색 (샴의 포인트), 맑은 하늘빛 눈, 쫑긋한 귀, 날렵한 몸
  mount1: {
    from: 'siamese', fur: '#f6f1ea', stripe: '#6f5f62', cream: '#e3d6cc', white: '#fffdf8', iris: ['#e6f6ff', '#55a6e2'], face: 'pretty', lips: 'smile', blush: true,
    ear: { w: 0.135, h: 0.15, tip: 0.016, a: 1.02, th: 0.27, out: 0.6 },
    tail: { r: 1.25, fluff: 0.1, pts: [[0, 0, 0], [0.006, -0.02, -0.035], [0.02, -0.04, -0.09], [0.035, -0.04, -0.16], [0.05, 0.01, -0.215], [0.07, 0.08, -0.225], [0.095, 0.14, -0.2]] },
    build: { wide: 0.96, leg: 1.1, arm: 1.02, head: 1.0 },
  },
  // 고드름: 까만 몸에 흰 가슴·주둥이·발 (턱시도), 얼음빛 눈, 작고 둥근 귀, 굵은 꼬리, 떡 벌어진 큰 몸
  mount2: {
    from: 'black', fur: '#34343c', stripe: '#34343c', cream: '#45454e', white: '#fbfaf6', iris: ['#e4f7ff', '#6fbbe8'], irisRim: ['#2f74a8', '#1b4468'], irisShade: '20,40,65', face: 'cool',
    head: { w: 1.02, cheek: 0.03 }, muzzle: 1.05,
    ear: { w: 0.12, h: 0.105, tip: 0.035, a: 1.08, th: 0.3, out: 0.7 },
    tail: { r: 1.6, fluff: 0.08, pts: [[0, 0, 0], [0.006, -0.025, -0.035], [0.02, -0.045, -0.085], [0.04, -0.045, -0.145], [0.065, -0.005, -0.19], [0.085, 0.055, -0.195], [0.095, 0.105, -0.17]] },
    build: { wide: 1.1, leg: 1.02, head: 0.99 },
  },
};
export const MERC_COATS = {};
for (const [id, { from, ...skin }] of Object.entries(SKINS)) CAT_COATS[(MERC_COATS[id] = `merc_${id}`)] = { ...CAT_COATS[from], short: undefined, fine: true, softFace: true, ...skin, label: MERC_COATS[id] }; // label 은 털 그림을 모아 두는 이름이라 저마다 다르게

const mat = (color) => (color.isMaterial ? color : new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
// 옷감 그림: 바탕색에 세로 주름 · 아래로 갈수록 살짝 어둡게 · 위아래 바느질 · 그 위에 무늬 more(g, W, H).
// 가로가 몸 둘레(가운데가 정면, 양 끝이 등), 세로가 위 → 아래. 흰 재질에 캔버스 그림이라 makeCat 이 털 그림과 한 장으로 묶는다 (그리기 횟수가 늘지 않는다)
function cloth(base, { w = 512, h = 128, folds = 0, stitch = '', top = stitch, weave = 0, more } = {}) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let k = 0; k < folds; k++) { // 주름: 어두운 골 옆에 밝은 마루
    const x = ((k + 0.5 + 0.22 * Math.sin(k * 5.1)) / folds) * w, d = (w / folds) * 0.32;
    for (const [dx, c] of [[0, '30,20,40'], [d, '255,255,255']]) {
      const gr = g.createLinearGradient(x + dx - d, 0, x + dx + d, 0);
      gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(0.5, `rgba(${c},${dx ? 0.16 : 0.2})`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(x + dx, h * 0.08); g.lineTo(x + dx + d, h); g.lineTo(x + dx - d, h); g.fill();
    }
  }
  if (weave) { g.lineWidth = 1; for (let y = 0; y < h; y += weave) { g.strokeStyle = y % (weave * 2) ? 'rgba(255,255,255,.1)' : 'rgba(40,25,20,.1)'; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }
  const sh = g.createLinearGradient(0, 0, 0, h);
  sh.addColorStop(0, 'rgba(255,255,255,.1)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(30,15,35,.16)');
  g.fillStyle = sh; g.fillRect(0, 0, w, h);
  more?.(g, w, h);
  g.lineWidth = 3; g.setLineDash([9, 7]);
  for (const [c, y] of [[top, h * 0.07], [stitch, h * 0.92]]) if (c) { g.strokeStyle = c; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
}
// 옷감 위 작은 그림들
const line = (g, c, w, pts, dash = []) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.setLineDash(dash); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]); g.lineCap = 'butt'; };
const dot = (g, c, x, y, rad) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); };
const star = (g, c, x, y, rad) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? rad * 0.45 : rad, a = (i * Math.PI) / 5; g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } g.fill(); };
const pocket = (g, x, y, w, h, c) => { line(g, c, 3, [[x, y], [x, y + h * 0.8], [x + w / 2, y + h], [x + w, y + h * 0.8], [x + w, y]], [7, 5]); line(g, c, 4, [[x - 2, y], [x + w + 2, y]]); };
const wave = (g, c, lw, W, y, amp, n, x0 = 0) => line(g, c, lw, Array.from({ length: 97 }, (_, i) => [(i / 96) * W, y + Math.sin((i / 96) * Math.PI * 2 * n + x0) * amp]));
const GOLD = '#ecbb4a', SILVER = '#dfe5ee', BRONZE = '#c98a52', LEATHER = '#7d5232', DARK = '#4a3428';

// 천 한 장 (cat-apron.js). 한 바퀴 두르는 천은 처음과 끝 칸을 이어, 뒤에 이음선이 그어지지 않게 한다
function closedSheet(rows, cols, out, inn, uv, nrm) {
  const g = openSheet(rows, cols, out, inn, uv, nrm);
  if (out(rows - 1, 0).distanceTo(out(rows - 1, cols - 1)) > 1e-4 || out(0, 0).distanceTo(out(0, cols - 1)) > 1e-4) return g;
  const idx = [...g.index.array].slice(0, -(rows - 1) * 12); // 맨 뒤 (rows - 1) × 네모 둘: 양 옆 마구리
  g.setIndex(idx); // 양 끝 칸의 점은 따로 둔다: 합치면 옷감 그림이 마지막 칸에서 뭉개진다
  return g;
}

// 옷 만들기 도구: 모두 쉬는 자세의 세계 좌표로 만들고 관절에 붙인다
function kit(rig) {
  const torso = rig.root.getObjectByName('상의'), hips = rig.root.getObjectByName('바지허리');
  const skull = rig.head.getObjectByName('고양이머리');
  const seen = new Map();
  const body = (y, a) => { // 몸 겉면 반지름 (목 위·엉덩이 아래는 끝 높이 값으로)
    const k = `${Math.round(clamp(y, 0.15, 0.33) * 100)}:${Math.round(a * 12)}`;
    if (!seen.has(k)) seen.set(k, radiusAt([torso, hips], Math.round(clamp(y, 0.15, 0.33) * 100) / 100, Math.round(a * 12) / 12) ?? 0.085);
    return seen.get(k) - Math.max(0, y - 0.33) * 0.7; // 목으로 갈수록 좁게
  };
  const stick = (to, geo, color, line = 0.0055) => attach(to, geo, mat(color), '용병옷', line);
  // 몸을 두르는 천: 높이 y0(위) → y1(아래), 각도 a0 → a1 (0 정면 · PI 등). r(t, a, y): 반지름 [가로, 앞뒤] 또는 수. y 를 a 마다 다르게 하려면 drop(a, t)
  function wrap({ y0, y1, a0 = -PI, a1 = PI, rows = 8, cols = 33, r, drop, color, to = rig.spine, skin, thick = 0.005, line }) {
    const at = (i, j, off) => {
      const t = i / (rows - 1), a = lerp(a0, a1, j / (cols - 1)), y = lerp(y0, y1, t) + (drop?.(a, t) ?? 0);
      const k = r(t, a, y), [rx, rz] = Array.isArray(k) ? k : [k, k];
      return V(Math.sin(a) * (rx + off), y, ZC + Math.cos(a) * (rz + off));
    };
    const geo = closedSheet(rows, cols, (i, j) => at(i, j, thick), (i, j) => at(i, j, 0), (i, j) => [j / (cols - 1), 1 - i / (rows - 1)], (i, j) => { const a = lerp(a0, a1, j / (cols - 1)); return V(Math.sin(a), 0.05, Math.cos(a)); });
    if (skin) return skinToBody(geo, rig, torso, hips, mat(color), '용병옷');
    return stick(to, geo, color, line);
  }
  // 머리를 덮는 천: 둘레 a0 → a1, 정수리 쪽 t0 → 아래 t1(a) (PI 배수). off(t, a): 겉면에서 띄우는 거리
  function cap({ a0 = -PI, a1 = PI, t0 = 0.004, t1, rows = 10, cols = 41, off = () => 0.01, color, thick = 0.006, line, at: path }) { // at(t, u): 자리를 [둘레, 높이] 로 바로 정하기 (흉터·눈썹)
    const at = (i, j, o) => {
      if (path) { const [pa, pt] = path(i / (rows - 1), lerp(a0, a1, j / (cols - 1))); return skullPoint(pa, PI * pt).addScaledVector(skullNormal(pa, PI * pt), off(0, pa) + o); }
      const a = lerp(a0, a1, j / (cols - 1)), t = i / (rows - 1), A = typeof t0 === 'function' ? t0(a) : t0, B = typeof t1 === 'function' ? t1(a) : t1, th = PI * lerp(A, B, t);
      return skullPoint(a, th).addScaledVector(skullNormal(a, th), off(t, a) + o);
    };
    const geo = closedSheet(rows, cols, (i, j) => at(i, j, thick), (i, j) => at(i, j, 0), (i, j) => [j / (cols - 1), 1 - i / (rows - 1)], (i, j) => at(i, j, 0));
    return onHead(geo, color, line);
  }
  const onHead = (geo, color, line) => stick(skull, geo.applyMatrix4(skull.matrixWorld), color, line); // 머리 가운데가 원점인 도형
  // 머리 겉면 한 자리에 붙이기 (도형의 +z 가 바깥쪽)
  const onSkull = (geo, a, th, off, color, line) => {
    const n = skullNormal(a, PI * th);
    return onHead(geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n)).translate(...skullPoint(a, PI * th).addScaledVector(n, off).toArray()), color, line);
  };
  // 조끼: 몸에 붙는 옷 (open: 앞을 이만큼 벌린다)
  const vest = (color, { y0 = 0.362, y1 = 0.175, open = 0, off = 0.007, flare = 0 } = {}) =>
    wrap({ y0, y1, a0: open || -PI, a1: open ? 2 * PI - open : PI, cols: 41, rows: 10, skin: true, color, r: (t, a, y) => body(y, a) + off + flare * t * t });
  const belt = (color, y = 0.198, buckle = GOLD, out = 0.0215) => {
    wrap({ y0: y + 0.011, y1: y - 0.011, rows: 2, cols: 33, to: rig.pelvis, color, r: (t, a) => body(y, a) + out, line: 0.004 });
    if (buckle) stick(rig.pelvis, new THREE.TorusGeometry(0.014, 0.004, 6, 4).rotateZ(PI / 4).translate(0, y, ZC + body(y, 0) + out + 0.008), buckle, 0.003);
  };
  // 어깨·팔을 덮는 망토: 가로로 넓은 타원, 아래로 갈수록 벌어진다. 주름은 물결로
  const cape = ({ y0 = 0.338, y1, a0, a1, w = [0.112, 0.17], d = [0.075, 0.15], folds = 6, fold = 0.006, color, trim, drop }) => {
    const r = (t, a) => { const s = Math.sin(a * folds) * fold * t; return [lerp(w[0], w[1], t ** 0.9) + s, lerp(d[0], d[1], t ** 0.9) + s]; };
    const cols = Math.round((a1 - a0) * 13) | 1;
    wrap({ y0, y1, a0, a1, rows: 10, cols, r, drop, color });
    if (trim) wrap({ y0: y1 + 0.018, y1: y1 - 0.004, a0: a0 - 0.01, a1: a1 + 0.01, rows: 3, cols, drop: drop && ((a) => drop(a, 1)), color: trim, line: 0.004, thick: 0.01, r: (t, a) => r(lerp((y1 + 0.018 - y0) / (y1 - y0), 1, t), a).map((v) => v - 0.003) });
  };
  // 용병단 문장: 테 두른 붉은 원에 크림색 발바닥. 색으로 계급을 나눈다 (금 단장 · 은 부단장 · 동 용병)
  function badge(to, x, y, z, rim, s = 1, ry = 0) {
    const put = (g, c, l) => stick(to, g.scale(s, s, s).rotateY(ry).translate(x, y, z), c, l);
    put(new THREE.CylinderGeometry(0.026, 0.026, 0.008, 24).rotateX(PI / 2), rim, 0.004);
    put(new THREE.CylinderGeometry(0.02, 0.02, 0.006, 24).rotateX(PI / 2).translate(0, 0, 0.004), '#c8433c', 0);
    for (const [px, py, r] of [[0, -0.005, 0.0085], [-0.011, 0.005, 0.004], [-0.004, 0.0105, 0.0042], [0.004, 0.0105, 0.0042], [0.011, 0.005, 0.004]]) put(new THREE.SphereGeometry(r, 10, 8).scale(1, 0.9, 0.4).translate(px, py, 0.008), '#fff3dc', 0);
  }
  const front = (y, off = 0.012) => ZC + body(y, 0) + off; // 그 높이 가슴 앞면
  const puffs = (n, y, rx, rz, size, colors, wob = 0.15, tilt = 0) => { // 북슬북슬한 깃: 공을 둘러 세운다
    for (let k = 0; k < n; k++) { const a = (k / n) * PI * 2, s = size * (1 + Math.sin(k * 2.3) * wob); stick(rig.spine, new THREE.SphereGeometry(s, 16, 12).scale(1, 0.9, 1).translate(Math.sin(a) * rx, y - Math.cos(a) * tilt, ZC + Math.cos(a) * rz), colors[k % colors.length], 0.005); }
  };
  // 털깃: 끝이 뾰족한 털 다발을 줄줄이 겹쳐 두른다. rows [[다발 수, 높이, 가로, 앞뒤, 길이, 굵기, 색, 바깥으로 눕는 정도]…]
  const fluff = (rows) => { for (const [n, y, rx, rz, len, w, color, out] of rows) {
    stick(rig.spine, mergeGeometries(Array.from({ length: n }, (_, k) => {
      const a = ((k + (out > 0.7 ? 0.5 : 0)) / n) * PI * 2, l = len * (1 + 0.16 * Math.sin(k * 2.3)), g = new THREE.SphereGeometry(1, 8, 8), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const q = p.getY(i), m = w * (q > 0 ? (1 - q) ** 0.6 : 1); p.setXYZ(i, p.getX(i) * m, q > 0 ? q * l : q * w, p.getZ(i) * m * 0.75); }
      return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(Math.sin(a) * out, -1, Math.cos(a) * out).normalize())).translate(Math.sin(a) * rx, y, ZC + Math.cos(a) * rz);
    })), color, 0.004);
  } };
  // 꼬리가 나오는 자리의 천은 꼬리에 들려 올라간다 (망토를 뚫고 나오지 않게)
  const overTail = (lift, x = 0.2, w = 0.38) => (a, t) => lift * t * t * Math.exp(-((Math.atan2(Math.sin(a - PI + x), Math.cos(a - PI + x)) / w) ** 2)); // 한 바퀴 두른 천은 뒤(±PI)를 넘어가도 이어지게
  const legs = [[rig.footL, 0.052], [rig.footR, -0.052]], arms = [[rig.shoulderL, rig.elbowL, 0.068], [rig.shoulderR, rig.elbowR, -0.068]];
  const boots = (color, cuff, h = 0.082) => { for (const [foot, x] of legs) {
    stick(foot, new THREE.CylinderGeometry(0.052, 0.047, h - 0.02, 18).translate(x, 0.02 + h / 2 - 0.01, 0.001), color);
    stick(foot, new THREE.SphereGeometry(1, 18, 12, 0, 2 * PI, 0, PI / 2).scale(0.05, 0.046, 0.066).translate(x, 0.001, 0.012), color);
    stick(foot, new THREE.CylinderGeometry(1, 1, 0.005, 18).scale(0.049, 1, 0.065).translate(x, 0.0005, 0.012), DARK, 0); // 밑창: 발을 들면 맨발바닥이 보이지 않게
    if (cuff) stick(foot, new THREE.CylinderGeometry(0.057, 0.056, 0.02, 18).translate(x, h - 0.004, 0.001), cuff, 0.004);
  } };
  const sleeves = (color, cuff) => { for (const [sh, el, x] of arms) {
    stick(sh, new THREE.CylinderGeometry(0.032, 0.036, 0.085, 14).translate(x + Math.sign(x) * 0.004, 0.3, 0), color);
    stick(el, new THREE.CylinderGeometry(0.036, 0.042, 0.055, 14).translate(x + Math.sign(x) * 0.004, 0.238, 0), color);
    stick(el, new THREE.SphereGeometry(0.0375, 14, 10).translate(x + Math.sign(x) * 0.004, 0.262, 0), color, 0.0055); // 팔꿈치: 굽히면 두 통 사이로 털이 보인다
    if (cuff) stick(el, new THREE.CylinderGeometry(0.043, 0.044, 0.012, 14).translate(x + Math.sign(x) * 0.004, 0.212, 0), cuff, 0.004);
  } };
  const pouch = (a, color, y = 0.178, out = 0.045) => {
    const r = body(y, a) + out, g = (h, dy, z, c) => stick(rig.pelvis, new THREE.BoxGeometry(0.044 + z, h, 0.026 + z).translate(0, dy, 0).rotateY(a).translate(Math.sin(a) * r, y, ZC + Math.cos(a) * r), c, 0.004);
    g(0.042, 0, 0, color); g(0.022, 0.0155, 0.011, DARK); // 뚜껑은 몸통의 외곽선(0.004)보다 밖으로
  };
  // 반바지: 엉덩이를 감싸고 두 다리로 갈라진다
  const shorts = (base, hem, more, long) => { // long: 다리가 긴 고양이는 바지통이 밑으로 나오니 통에도 밑단을
    const color = cloth(base, { h: 96, folds: 10, more: (g, W, H) => { line(g, 'rgba(30,20,20,.35)', 3, [[W / 2, 0], [W / 2, H]]); for (const s of [-1, 1]) line(g, 'rgba(255,255,255,.45)', 3, [[W / 2 + s * 52, H * 0.1], [W / 2 + s * 88, H * 0.62]], [7, 5]); more?.(g, W, H); } });
    wrap({ y0: 0.206, y1: 0.108, cols: 41, rows: 7, to: rig.pelvis, color, r: (t, a, y) => body(y, a) + 0.0165 + 0.003 * t });
    for (const [hip, x] of [[rig.hipL, 0.052], [rig.hipR, -0.052]]) {
      stick(hip, new THREE.CylinderGeometry(0.054, 0.055, 0.05, 18).translate(x, 0.139, 0.001), color); // 바지와 같은 천: 다리를 들면 앞으로 나온다
      if (long) stick(hip, new THREE.CylinderGeometry(0.0555, 0.0555, 0.013, 18).translate(x, 0.109, 0.001), hem, 0.003);
    }
    if (hem) wrap({ y0: 0.116, y1: 0.101, cols: 41, rows: 2, to: rig.pelvis, color: hem, line: 0.003, r: (t, a) => body(0.108, a) + 0.0225 });
  };
  // 무릎까지 오는 바지: 다리를 벌려도 장화 위로 털이 드러나지 않게
  const knees = (color) => { for (const [knee, x] of [[rig.kneeL, 0.052], [rig.kneeR, -0.052]]) stick(knee, new THREE.CylinderGeometry(0.0515, 0.049, 0.052, 18).translate(x, 0.089, 0.001), color); };
  // 큰 발바닥 무늬 (망토 등): 겉면 바로 위에 납작하게
  const paw = (y, z, s, color, lean = 0.36) => { for (const [px, py, r] of [[0, -0.008, 0.017], [-0.022, 0.009, 0.0078], [-0.008, 0.02, 0.0084], [0.008, 0.02, 0.0084], [0.022, 0.009, 0.0078]]) stick(rig.spine, new THREE.SphereGeometry(r * s, 14, 10).scale(1, 0.9, 0.3).rotateX(lean).translate(px * s, y + py * s, z + py * s * lean), color, 0.003); };
  const drop = (a, y, r, color, s = 1) => stick(rig.spine, new THREE.SphereGeometry(0.0085 * s, 10, 8).applyMatrix4(new THREE.Matrix4().makeScale(1, 1, 0.35)).translate(0, 0, 0).rotateY(a).translate(Math.sin(a) * r[0], y, ZC + Math.cos(a) * r[1]), color, 0) && stick(rig.spine, new THREE.ConeGeometry(0.0072 * s, 0.018 * s, 10).scale(1, 1, 0.35).translate(0, 0.0105 * s, 0).rotateY(a).translate(Math.sin(a) * r[0], y, ZC + Math.cos(a) * r[1]), color, 0);
  return { fluff, overTail, knees, shorts, paw, drop, rig, body, stick, wrap, cap, onHead, onSkull, vest, belt, cape, badge, front, puffs, boots, sleeves, pouch, arms, legs };
}

// 납작한 도형 두께 주기 · 잎 모양
const slab = (shape, depth = 0.006, segs = 10) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: segs });
function leaf(w, h) { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(w, -h * 0.25, w * 0.7, -h * 0.75, 0, -h); s.bezierCurveTo(-w * 0.7, -h * 0.75, -w, -h * 0.25, 0, 0); return s; }
// 길을 따라 굵기가 변하는 납작한 띠 (목도리 끝·깃털)
function ribbon(pts, w, side, thick) {
  const c = new THREE.CatmullRomCurve3(pts), N = 18;
  const P = (i) => c.getPoint(i / (N - 1)), n = (i) => c.getTangent(i / (N - 1)).cross(side).normalize();
  return closedSheet(N, 3, (i, j) => P(i).addScaledVector(side, (j - 1) * w(i / (N - 1))).addScaledVector(n(i), thick), (i, j) => P(i).addScaledVector(side, (j - 1) * w(i / (N - 1))), (i, j) => [j / 2, 1 - i / (N - 1)], n);
}
// 챙 달린 모자: 머리 위에 얹는 회전 도형. pts [[반지름, 높이]…] · tilt 로 기울인다 · bend(각) 챙을 들어 올리는 높이
function lathe(pts, { at = [0, 0.17, 0], tilt = [0, 0, 0], bend, from = 0 } = {}) {
  const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 40);
  if (bend) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); p.setY(i, p.getY(i) + bend(Math.atan2(x, z)) * smoothstep(r, from, 0.2)); } }
  g.computeVertexNormals();
  return g.rotateX(tilt[0]).rotateZ(tilt[2]).translate(...at);
}

const WEAR = {
  // 단장 백호: 볼의 작은 흉터 · 금테 어깨 갑옷 · 북슬한 깃과 긴 붉은 망토
  captain(K) {
    const { rig } = K, NAVY = '#39466b';
    const RED = cloth('#c23a35', { h: 256, folds: 9 });
    const PLATE = cloth(NAVY, { h: 160, more: (g, W, H) => { // 누빔 갑옷: 마름모 바느질과 금 못
      const n = 14, d = W / n; for (let k = -6; k < n + 6; k++) { line(g, 'rgba(255,255,255,.16)', 3, [[k * d, 0], [k * d + H * 0.8, H]]); line(g, 'rgba(15,20,45,.3)', 3, [[k * d, 0], [k * d - H * 0.8, H]]); }
      for (const s of [-1, 1]) line(g, GOLD, 6, [[W / 2 + s * 62, 0], [W / 2 + s * 40, H * 0.55], [W / 2 + s * 62, H]]); } });
    K.vest(PLATE, { y1: 0.18 });
    K.wrap({ y0: 0.18, y1: 0.12, cols: 41, rows: 5, to: rig.pelvis, color: cloth(NAVY, { h: 64, folds: 14 }), r: (t, a, y) => K.body(0.18, a) + 0.0235 + 0.014 * t });
    K.wrap({ y0: 0.131, y1: 0.117, cols: 41, rows: 2, to: rig.pelvis, color: GOLD, r: (t, a) => K.body(0.18, a) + 0.0375 + 0.002 * t, line: 0.004 });
    K.belt('#6d4528', 0.196, GOLD, 0.0255);
    K.shorts('#2c3654');
    K.knees('#2c3654');
    K.boots('#39466b');
    for (const [foot, x] of K.legs) K.stick(foot, new THREE.TorusGeometry(0.0515, 0.0065, 8, 24).rotateX(PI / 2).translate(x, 0.059, 0.002), GOLD, 0.003);
    for (const [, , x] of K.arms) { // 몸통에 붙인다: 팔을 앞으로 모아도 가슴으로 돌아가지 않게
      const s = Math.sign(x);
      for (const [r, y, dx] of [[0.056, 0.302, 0.03], [0.052, 0.276, 0.036]]) {
        K.stick(rig.spine, new THREE.SphereGeometry(r, 20, 10, 0, 2 * PI, 0, PI / 2).scale(1, 0.85, 1.05).rotateZ(-s * 0.35).translate(x + s * dx, y, 0), '#8f9db5', y > 0.29 ? 0.0055 : 0); // 아랫장은 윗장 속으로 들어가니 외곽선 없이
        K.stick(rig.spine, new THREE.TorusGeometry(r, 0.0045, 8, 24).rotateX(PI / 2).scale(1, 1, 1.05).rotateZ(-s * 0.35).translate(x + s * dx, y, 0), GOLD, 0.003);
      }
    }
    K.cape({ y1: 0.035, a0: PI - 1.75, a1: PI + 1.75, w: [0.12, 0.2], d: [0.09, 0.17], color: RED, trim: GOLD, drop: K.overTail(0.085, -0.38, 0.5) }); // 두 손 검을 쥔 몸은 허리가 틀어져 꼬리가 옆으로 온다
    K.fluff([[21, 0.345, 0.092, 0.078, 0.042, 0.021, '#634a40', 1.1], [19, 0.357, 0.086, 0.072, 0.036, 0.021, '#7d6152', 0.95]]);
    K.paw(0.262, ZC - 0.125, 1.45, GOLD);
    K.badge(rig.spine, 0, 0.262, K.front(0.262, 0.016), GOLD, 1.25);
  },
  // 부단장 은비: 흰 깃털 단 챙모자 · 한쪽 어깨 망토 · 흰 목장식
  vice(K) {
    const { rig } = K, BLUE = '#3d66b0', DEEP = '#2c4378';
    const COAT = cloth(BLUE, { h: 160, more: (g, W, H) => { for (const s of [-1, 1]) { line(g, '#2c4a86', 5, [[W / 2 + s * 78, 0], [W / 2 + s * 62, H]]); for (const y of [0.5, 0.66, 0.82]) line(g, GOLD, 4, [[W / 2 + s * 14, H * y], [W / 2 + s * 50, H * y]]); } line(g, '#2c4a86', 4, [[W / 2, 0], [W / 2, H]]); } });
    const MANTLE = cloth(DEEP, { h: 256, folds: 8, more: (g, W, H) => { for (let k = 0; k < 11; k++) star(g, SILVER, ((k + 0.5) / 11) * W, H * (k % 2 ? 0.8 : 0.72), k % 2 ? 8 : 11); } });
    const hat = { at: [0.012, 0.165, 0.012], tilt: [-0.1, 0, -0.14] };
    K.onHead(lathe([[0.02, 0.092], [0.075, 0.09], [0.092, 0.078], [0.1, 0.01], [0.13, 0.0], [0.185, 0.006], [0.187, -0.003], [0.13, -0.01], [0.08, -0.012]], { ...hat, from: 0.11, bend: (a) => 0.055 * Math.max(0, Math.sin(a)) ** 2 + 0.012 * Math.cos(a * 2) }), DEEP);
    K.onHead(lathe([[0.1, 0.03], [0.105, 0.03], [0.107, 0.008], [0.1, 0.008]], hat), SILVER, 0.004);
    K.onHead(new THREE.TorusGeometry(0.0145, 0.0045, 6, 4).rotateZ(PI / 4).rotateX(-0.1).translate(0.01, 0.182, 0.123), GOLD, 0.003);
    const feather = (w, y, c) => K.onHead(ribbon([V(0.1, 0.19 + y, 0.06), V(0.15, 0.27 + y, 0.01), V(0.16, 0.3 + y, -0.09), V(0.13, 0.25 + y, -0.2), V(0.12, 0.17 + y, -0.24)], (t) => w * Math.sin(PI * clamp(t * 0.92 + 0.06, 0, 1)) ** 0.7, V(0.75, 0.2, 0.62).normalize(), 0.007), c);
    feather(0.036, 0, '#ffffff'); feather(0.007, 0.006, '#c9d6ec');
    K.vest(COAT, { y1: 0.18 });
    K.wrap({ y0: 0.18, y1: 0.105, a0: 0.16, a1: 2 * PI - 0.16, cols: 41, rows: 5, to: rig.pelvis, color: cloth(BLUE, { h: 64, folds: 12 }), r: (t, a) => K.body(0.18, a) + 0.0235 + 0.02 * t });
    K.wrap({ y0: 0.117, y1: 0.102, a0: 0.15, a1: 2 * PI - 0.15, cols: 41, rows: 2, to: rig.pelvis, color: SILVER, r: (t, a) => K.body(0.18, a) + 0.043 + 0.004 * t, line: 0.004 });
    K.shorts('#eef1f7');
    K.belt('#e9edf4', 0.196, GOLD, 0.0255);
    for (const y of [0.225, 0.25]) for (const s of [-1, 1]) K.stick(rig.spine, new THREE.SphereGeometry(0.0078, 10, 8).translate(s * 0.036, y, K.front(y, 0.003)), GOLD, 0.003);
    for (const [y, w, h] of [[0.258, 0.024, 0.044], [0.289, 0.034, 0.042], [0.32, 0.042, 0.04]]) K.stick(rig.spine, new THREE.SphereGeometry(1, 16, 10).scale(w, h * 0.55, 0.013).translate(0, y, K.front(0.29, 0.008 + (y - 0.258) * 0.2)), '#ffffff', 0.004);
    K.stick(rig.spine, new THREE.SphereGeometry(0.0125, 14, 10).scale(1, 1.15, 0.6).translate(0, 0.327, K.front(0.29, 0.034)), '#9a6cc8', 0.004);
    K.sleeves(BLUE, SILVER);
    K.cape({ y1: 0.09, a0: 1.75, a1: PI + 1.15, w: [0.122, 0.178], d: [0.085, 0.14], color: MANTLE, trim: SILVER, drop: K.overTail(0.07) }); // 팔 뒤에서 시작: 앞까지 두르면 팔이 천을 뚫는다
    K.paw(0.284, ZC - 0.107, 1.2, SILVER);
    for (const s of [-1, 1]) { const x = s * 0.09; K.stick(rig.spine, new THREE.SphereGeometry(0.044, 18, 8, 0, 2 * PI, 0, PI / 2).scale(1, 0.62, 1.05).rotateZ(-s * 0.4).translate(x + s * 0.009, 0.333, 0), GOLD, 0.004); for (let k = 0; k < 11; k++) { const a = s * lerp(-0.1, PI + 0.1, k / 10), o = Math.abs(Math.sin(a)); K.stick(rig.spine, new THREE.CylinderGeometry(0.0065, 0.005, 0.022, 6).translate(x + s * (0.009 + 0.041 * o), 0.325 - 0.016 * o, Math.cos(a) * 0.044), GOLD, 0.002); } } // 금빛 어깨 장식
    K.wrap({ y0: 0.358, y1: 0.322, cols: 33, rows: 4, color: DEEP, r: (t) => [0.1 + 0.034 * t, 0.083 + 0.026 * t] });
    K.badge(rig.spine, 0.058, 0.278, K.front(0.28, 0.004), SILVER, 0.95, 0.5);
    K.boots('#2c4378', SILVER, 0.09);
  },
  // 용병 콩이 (신입): 물방울 두건 · 가죽 조끼 · 등에 멘 큰 표창
  field1(K) {
    const { rig } = K, STRAW = '#e2b04a', DOT = '#fff3d2';
    const HIDE = cloth(LEATHER, { h: 160, stitch: '#d9b27c', more: (g, W, H) => { for (const s of [-1, 1]) pocket(g, W / 2 + s * 178 - 24, H * 0.5, 48, 44, '#d9b27c'); g.fillStyle = '#b98a55'; g.fillRect(W * 0.3, H * 0.16, 34, 30); line(g, '#f0dcb0', 3, [[W * 0.3, H * 0.16], [W * 0.3 + 34, H * 0.16], [W * 0.3 + 34, H * 0.16 + 30], [W * 0.3, H * 0.16 + 30], [W * 0.3, H * 0.16]], [6, 4]); } });
    const edge = (a) => lerp(0.335, 0.5, smoothstep(Math.abs(a), 0.7, 2.6));
    K.cap({ t1: (a) => edge(a) - 0.012, cols: 61, color: STRAW, off: () => 0.006 });
    K.cap({ t0: (a) => edge(a) - 0.035, t1: edge, rows: 5, cols: 61, color: '#c98a34', off: (t) => 0.006 + 0.007 * Math.sin(PI * t), line: 0.004 });
    for (const [a, th] of [[0, 0.24], [-0.42, 0.19], [0.42, 0.19], [0, 0.09], [1.9, 0.3], [-1.9, 0.3], [2.6, 0.2], [-2.6, 0.2], [PI, 0.36], [2.45, 0.4], [-2.45, 0.4]]) K.onSkull(new THREE.CylinderGeometry(0.016, 0.016, 0.004, 14).rotateX(PI / 2), a, th, 0.013, DOT, 0);
    K.onSkull(new THREE.SphereGeometry(0.026, 12, 10), PI, 0.5, 0.012, '#c98a34');
    for (const s of [-1, 1]) K.onHead(ribbon([V(0, 0, -0.2), V(s * 0.05, -0.02, -0.225), V(s * 0.085, -0.085, -0.22)], (t) => 0.012 + 0.018 * t, V(-s * 0.6, -0.8, 0).normalize().cross(V(0, 0, 1)).normalize(), 0.006), STRAW);
    K.shorts('#6f8a4c', '#5a7140', (g, W, H) => { for (let x = 0; x < W; x += 32) line(g, 'rgba(255,248,215,.3)', 6, [[x, 0], [x, H]]); for (let y = 10; y < H; y += 26) line(g, 'rgba(40,60,25,.28)', 6, [[0, y], [W, y]]); }); // 체크무늬
    K.vest(cloth('#f6ecd2', { weave: 6, more: (g, W, H) => { line(g, 'rgba(120,90,60,.5)', 3, [[W / 2, 0], [W / 2, H]]); for (const y of [0.3, 0.52, 0.74]) dot(g, '#a8713f', W / 2 + 9, H * y, 5); } }), { y1: 0.18, off: 0.003 });
    K.vest(HIDE, { open: 0.42, y1: 0.165, off: 0.012, flare: 0.026 });
    for (const s of [-1, 1]) K.wrap({ y0: 0.362, y1: 0.165, a0: s * 0.42 - 0.06, a1: s * 0.42 + 0.06, rows: 10, cols: 3, skin: true, color: '#e9cf9e', r: (t, a, y) => K.body(y, a) + 0.015 + 0.026 * t * t });
    K.belt(DARK, 0.192, BRONZE); K.pouch(-1.0, '#a8713f');
    { // 등에 멘 큰 표창: 가운데 고리에 발바닥
      const at = (g) => g.translate(0, 0.262, -0.1), k = 2.3;
      K.stick(rig.spine, at(starGeo().scale(k, k, 1.6)), '#c99250');
      K.stick(rig.spine, at(new THREE.CylinderGeometry(0.034, 0.034, 0.02, 24).rotateX(PI / 2)), DARK);
    }
    K.paw(0.266, -0.111, 0.85, '#fff3d2', 0);
    K.wrap({ y0: 0.362, y1: 0.338, cols: 29, rows: 3, color: '#c98a34', r: (t) => [0.084 + 0.014 * t, 0.074 + 0.014 * t] });
    K.badge(rig.spine, 0.052, 0.264, K.front(0.262, 0.013), BRONZE, 0.95, 0.5);
    K.boots('#8a5c38', '#e9cf9e', 0.07);
  },
  // 용병 번개: 이마 고글 · 등 뒤로 흘러내린 긴 주황 목도리 · 번개 무늬 조끼
  field2(K) {
    const { rig } = K, ORANGE = '#ea6f35';
    const FLAG = (c) => cloth(c, { w: 64, h: 256, more: (g, W, H) => { for (const [y, l] of [[0.1, 14], [0.19, 7]]) { g.fillStyle = '#ffe08a'; g.fillRect(0, H * y, W, l); } } });
    K.cap({ t0: 0.335, t1: 0.385, rows: 6, cols: 61, color: DARK, off: (t) => 0.007 * Math.sin(PI * t) - 0.003, line: 0.004 });
    for (const s of [-1, 1]) {
      K.onSkull(new THREE.CylinderGeometry(0.047, 0.05, 0.024, 24).rotateX(PI / 2), s * 0.31, 0.345, 0.012, BRONZE);
      K.onSkull(new THREE.SphereGeometry(0.038, 18, 10, 0, 2 * PI, 0, PI / 2).scale(1, 0.4, 1).rotateX(PI / 2), s * 0.31, 0.345, 0.023, '#7fd0e6', 0.003);
      K.onSkull(new THREE.BoxGeometry(0.012, 0.03, 0.004).rotateZ(-0.6), s * 0.31 - 0.05, 0.325, 0.038, '#ffffff', 0);
    }
    K.shorts('#6b5a3c', '#54452c', null, true);
    K.vest(cloth('#54423a', { h: 160, stitch: '#c99a62', more: (g, W, H) => { for (const s of [-1, 1]) line(g, '#c99a62', 3, [[W / 2 + s * 74, H * 0.05], [W / 2 + s * 60, H * 0.95]], [9, 7]); } }), { y1: 0.172 });
    K.belt(LEATHER, 0.196, BRONZE); K.pouch(1.15, '#a8713f'); K.pouch(-1.15, '#a8713f');
    const b = new THREE.Shape(); [[0.012, 0.042], [-0.022, -0.004], [-0.003, -0.004], [-0.014, -0.042], [0.024, 0.008], [0.004, 0.008]].forEach(([x, y], i) => (i ? b.lineTo(x, y) : b.moveTo(x, y)));
    K.stick(rig.spine, slab(b, 0.007).translate(0, 0.244, K.front(0.25, 0.012)), '#ffd84a', 0.004);
    for (const [R, T, y, tilt, c] of [[0.09, 0.03, 0.325, 0.1, ORANGE], [0.08, 0.026, 0.357, -0.12, '#f58a4e']]) K.stick(rig.spine, new THREE.TorusGeometry(R, T, 12, 30).rotateX(PI / 2 + 0.06).scale(1.06, 1, 0.95).rotateZ(tilt).translate(0, y, ZC), c);
    K.stick(rig.spine, new THREE.SphereGeometry(0.03, 14, 10).scale(1.1, 1, 0.8).translate(0, 0.33, ZC - 0.115), '#cf5a26');
    for (const [s, l, y] of [[-1, 1, 0], [1, 0.8, 0.012]]) K.stick(rig.spine, ribbon([V(s * 0.025, 0.325, -0.1), V(s * 0.06, 0.315 + y, -0.165), V(s * 0.085, 0.262 + y, -0.17 - 0.04 * l), V(s * 0.105, 0.215 + y, -0.17 - 0.07 * l), V(s * 0.135, 0.18 + y, -0.17 - 0.14 * l)], (t) => 0.02 + 0.016 * t, V(0.97, s * 0.22, 0).normalize(), 0.007), FLAG(s < 0 ? ORANGE : '#cf5a26'));
    K.badge(rig.spine, 0.056, 0.318, ZC + 0.112, BRONZE, 1, 0.45);
    for (const [, el, x] of K.arms) K.stick(el, new THREE.CylinderGeometry(0.03, 0.03, 0.03, 14).translate(x, 0.225, 0), ORANGE, 0.004);
    K.boots('#54423a', ORANGE, 0.065);
  },
  // 용병 밤톨: 도토리 모자 · 나뭇잎을 겹친 망토
  forest1(K) {
    const { rig } = K, CAP = '#8f6336';
    K.cap({ t1: 0.33, rows: 12, color: CAP, off: (t) => 0.034 * (1 - t ** 3) + 0.014 });
    K.cap({ t0: 0.29, t1: 0.36, rows: 4, color: '#6f4a28', off: (t) => 0.022 + 0.008 * Math.sin(PI * t) });
    for (let ring = 0; ring < 4; ring++) for (let k = 0, n = 5 + ring * 5; k < n; k++) K.onSkull(new THREE.SphereGeometry(0.014, 8, 6).scale(1.15, 1, 0.45), ((k + (ring % 2) / 2) / n) * 2 * PI, 0.06 + ring * 0.062, 0.021 + 0.034 * (1 - ((0.06 + ring * 0.062) / 0.33) ** 3), '#b98a4c', 0.003);
    K.onHead(new THREE.CylinderGeometry(0.009, 0.014, 0.05, 10).rotateZ(-0.25).translate(0.006, 0.245, 0), '#5b3c22');
    K.onHead(slab(leaf(0.045, 0.085)).rotateX(-0.9).rotateZ(1.9).translate(0.02, 0.25, 0), '#7fb04a');
    K.shorts('#7a5a3a', '#5b3c22');
    K.vest(cloth('#8a9a4e', { h: 160, weave: 5, stitch: '#dfe3a8', more: (g, W, H) => { line(g, 'rgba(60,70,30,.55)', 4, [[W / 2, 0], [W / 2, H]]); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const x = W / 2 + s * (74 + (k % 2) * 7), y = H * (0.25 + k * 0.16); g.fillStyle = '#c4d17c'; g.beginPath(); g.ellipse(x, y, 11, 5.5, s * (k % 2 ? 0.7 : -0.7), 0, 7); g.fill(); } for (const s of [-1, 1]) line(g, '#c4d17c', 3, [[W / 2 + s * 77, H * 0.16], [W / 2 + s * 77, H * 0.82]]); } }), { y1: 0.186 });
    for (const y of [0.275, 0.24]) K.stick(rig.spine, new THREE.SphereGeometry(0.0085, 10, 8).scale(1, 1.2, 0.7).translate(0, y, K.front(y, 0.008)), '#6f4a28', 0.003);
    const cape = (t) => [lerp(0.112, 0.172, t), lerp(0.078, 0.142, t)];
    K.cape({ y1: 0.12, a0: PI - 1.95, a1: PI + 1.95, w: [0.108, 0.16], d: [0.074, 0.132], fold: 0, color: '#4f7a35' });
    const G = ['#6fa544', '#8fbf55', '#5b9040', '#c79a3c'];
    [[0.17, 9], [0.23, 9], [0.29, 8], [0.338, 7]].forEach(([y, n], row) => { for (let k = 0; k < n; k++) {
      const a = PI + lerp(-1.9, 1.9, (k + (row % 2 ? 0.5 : 0.1)) / n), t = (0.338 - y) / 0.218, [rx, rz] = cape(t), lift = 0.004 + row * 0.007 + (k % 2) * 0.0065; // 윗줄·이웃 잎이 기와처럼 위로 겹친다
      K.stick(rig.spine, slab(leaf(0.05, 0.105), 0.006).rotateX(-0.28).rotateZ(Math.sin(k * 3 + row) * 0.12).rotateY(a).translate(Math.sin(a) * (rx + lift), y, ZC + Math.cos(a) * (rz + lift)), G[(k * 3 + row) % 7 === 0 ? 3 : (k + row) % 3], 0.004);
    } });
    K.stick(rig.spine, new THREE.TorusGeometry(0.09, 0.016, 8, 28).rotateX(PI / 2).scale(1.05, 1, 0.94).translate(0, 0.34, ZC), '#4f7a35');
    K.belt('#5b3c22', 0.194, BRONZE); K.pouch(-1.0, '#8f6336');
    for (const s of [-1, 1]) K.stick(rig.spine, slab(leaf(0.036, 0.07), 0.006).rotateZ(s * 1.15).rotateX(-0.15).translate(0, 0.33, ZC + 0.1), s < 0 ? '#8fbf55' : '#6fa544', 0.004);
    K.badge(rig.spine, 0, 0.323, ZC + 0.112, BRONZE, 1.05);
    K.boots('#6f4a28', '#8fbf55', 0.075);
  },
  // 용병 달래: 이끼색 후드 · 분홍 진달래 · 톱니 끝 어깨 망토
  forest2(K) {
    const { rig } = K, MOSS = '#5f8f4a', LIGHT = '#a9cc72', PINK = '#ee7fa8';
    const vine = (g, W, y, amp, n) => { wave(g, '#a9cc72', 4, W, y, amp, n); for (let k = 0; k < n * 4; k++) { const x = ((k + 0.5) / (n * 4)) * W, at = y + Math.sin((x / W) * PI * 2 * n) * amp; g.fillStyle = '#c3de8f'; g.beginPath(); g.ellipse(x, at + (k % 2 ? 9 : -9), 9, 4.5, k % 2 ? 0.7 : -0.7, 0, 7); g.fill(); } }; // 넝쿨 수
    const HOOD = cloth(MOSS, { w: 1024, h: 256, more: (g, W, H) => vine(g, W, H * 0.7, 9, 9) });
    const edge = (a) => lerp(0.265, 0.86, smoothstep(Math.abs(a), 0.35, 1.55)); // 얼굴 구멍이 둥글게
    K.cap({ t1: edge, rows: 16, cols: 97, color: HOOD, off: (t, a) => 0.014 + 0.012 * (1 - t) });
    K.cap({ t0: (a) => edge(a) - 0.05, t1: (a) => edge(a) + 0.004, rows: 6, cols: 97, color: LIGHT, off: (t) => 0.014 + 0.012 * Math.sin(PI * t), line: 0.004 });
    for (const s of [-1, 1]) for (const [w, h, d, c] of [[0.075, 0.125, 0.03, MOSS], [0.042, 0.078, 0.05, LIGHT]]) { // 후드 귀 (제 귀는 작게 줄여 후드 속에 숨긴다)
      const g = new THREE.ConeGeometry(w, h, 20).scale(1, 1, 0.45).translate(0, h / 2, d - 0.03).rotateX(-0.1).rotateZ(-s * 0.5);
      K.onHead(g.translate(s * 0.12, 0.13, 0.012), c, c === MOSS ? undefined : 0);
    }
    for (let k = 0; k < 5; k++) K.onSkull(new THREE.SphereGeometry(0.022, 12, 8).scale(1, 1.25, 0.4).translate(0, 0.024, 0).rotateZ((k / 5) * 2 * PI), -0.72, 0.235, 0.04, PINK, 0.004);
    K.onSkull(new THREE.SphereGeometry(0.012, 10, 8), -0.72, 0.235, 0.05, '#ffe07a', 0.003);
    for (const r of [2.2, 3.6]) K.onSkull(slab(leaf(0.03, 0.07)).rotateZ(r), -0.72, 0.235, 0.03, LIGHT, 0.004);
    // 후드 뒷자락에 수놓은 작은 꽃 · 정수리 새싹
    for (const [a, th] of [[PI, 0.72], [PI - 0.55, 0.69], [PI + 0.55, 0.69], [PI - 1.1, 0.72], [PI + 1.1, 0.72]]) { for (let k = 0; k < 5; k++) K.onSkull(new THREE.SphereGeometry(0.0105, 8, 6).scale(1, 1.2, 0.35).translate(0, 0.0125, 0).rotateZ((k / 5) * 2 * PI), a, th, 0.026, k % 2 || a !== PI ? '#ffd3e2' : '#ffd3e2', 0); K.onSkull(new THREE.SphereGeometry(0.0068, 8, 6).scale(1, 1, 0.6), a, th, 0.029, '#ffe07a', 0); }
    for (const r of [0.75, -0.75]) K.onHead(slab(leaf(0.034, 0.075)).rotateZ(PI + r).translate(0, 0.212, -0.02), LIGHT, 0.004);
    K.shorts('#a9764c', '#7d5232');
    K.vest(cloth('#efe3c4', { weave: 6, stitch: '#b98f5c' }), { y1: 0.16, off: 0.011, flare: 0.022 });
    const saw = (a, t) => -0.02 * t ** 3 * Math.abs(Math.sin(a * 6)) + 0.05 * t * t * Math.exp(-(((Math.abs(a) - PI / 2) / 0.42) ** 2)); // 옆은 팔에 들려 올라간다
    K.sleeves('#efe3c4', '#b98f5c');
    K.cape({ y0: 0.358, y1: 0.225, a0: -PI, a1: PI, w: [0.098, 0.15], d: [0.082, 0.128], fold: 0, color: cloth(MOSS, { h: 96, folds: 14, weave: 7 }), trim: LIGHT, drop: saw });
    K.belt('#7d5232', 0.188, BRONZE, 0.0345); K.pouch(-0.95, '#a8713f', 0.172, 0.055); K.pouch(1.2, '#8a5c38', 0.172, 0.055);
    K.badge(rig.spine, 0, 0.305, K.front(0.3, 0.032), BRONZE, 1.05);
    K.boots('#7d5232', LIGHT, 0.075);
  },
  // 용병 물결: 노란 비옷과 비 모자 · 파란 장화
  swamp1(K) {
    const { rig } = K, YEL = '#ffd23f', DEEP = '#e8ac24', BLUE = '#3f86b8';
    const RAIN = cloth(YEL, { h: 256, folds: 7, more: (g, W, H) => { for (const s of [-1, 1]) { const x = W / 2 + s * 92 - 30; g.fillStyle = '#f4bf2e'; g.fillRect(x, H * 0.55, 60, 46); line(g, '#c98a1c', 3, [[x, H * 0.55], [x, H * 0.55 + 46], [x + 60, H * 0.55 + 46], [x + 60, H * 0.55]], [8, 5]); g.fillStyle = '#e8ac24'; g.fillRect(x - 4, H * 0.55 - 3, 68, 13); line(g, 'rgba(255,255,255,.75)', 7, [[W / 2 + s * 150, H * 0.14], [W / 2 + s * 158, H * 0.4]]); } wave(g, 'rgba(63,134,184,.55)', 5, W, H * 0.85, 6, 9); } }); // 주머니 · 반질반질한 빛 · 물결
    K.cap({ t1: 0.335, rows: 12, color: cloth(YEL, { more: (g, W, H) => { for (let k = 0; k < 6; k++) line(g, 'rgba(190,125,20,.45)', 3, [[(k / 6) * W, 0], [(k / 6) * W, H]], [8, 6]); for (const x of [0.6, 0.66]) line(g, 'rgba(255,255,255,.7)', 7, [[W * x, H * 0.45], [W * x, H * (x > 0.62 ? 0.58 : 0.68)]]); } }), off: (t) => 0.016 + 0.014 * (1 - t) });
    K.cap({ t0: 0.29, t1: 0.33, rows: 3, color: BLUE, off: () => 0.021, line: 0.004 });
    const brim = (a) => lerp(0.05, 0.105, smoothstep(Math.abs(a), 0.8, 2.8)); // 뒤가 긴 챙
    { const rows = 5, cols = 49, at = (i, j, o) => { const a = lerp(-PI, PI, j / (cols - 1)), t = i / (rows - 1), p = skullPoint(a, PI * 0.33).addScaledVector(skullNormal(a, PI * 0.33), 0.014); return p.add(V(Math.sin(a), 0, Math.cos(a)).multiplyScalar(brim(a) * t)).add(V(0, -0.42 * brim(a) * t * t + o, 0)); };
      K.onHead(closedSheet(rows, cols, (i, j) => at(i, j, 0.006), (i, j) => at(i, j, 0), (i, j) => [j / cols, i / rows], () => V(0, 1, 0)), YEL); }
    const lift = K.overTail(0.1, 0.12, 0.5);
    K.shorts(YEL); // 달릴 때 허벅지가 앞자락으로 나와도 같은 노랑
    K.wrap({ y0: 0.36, y1: 0.1, cols: 61, drop: lift, rows: 12, color: RAIN, r: (t, a, y) => { const b = K.body(y, a) + 0.012 + 0.036 * t ** 1.4; return [Math.max(b, 0.086 + 0.03 * t), b]; } });
    K.wrap({ y0: 0.116, y1: 0.092, cols: 121, rows: 3, color: BLUE, drop: (a) => 0.006 * Math.sin(a * 9) + lift(a, 1), line: 0.004, r: (t, a) => { const b = K.body(0.15, a) + 0.05; return [Math.max(b, 0.118), b]; } });
    K.wrap({ y0: 0.335, y1: 0.115, a0: -0.07, a1: 0.07, rows: 10, cols: 3, color: DEEP, line: 0.003, r: (t, a, y) => K.body(y, a) + 0.017 + 0.033 * t ** 1.4 });
    for (const y of [0.27, 0.22, 0.17]) K.stick(rig.spine, new THREE.CylinderGeometry(0.0095, 0.0095, 0.007, 14).rotateX(PI / 2).translate(0.026, y, K.front(y, 0.025 + 0.036 * ((0.338 - y) / 0.243) ** 1.4)), BLUE, 0.003);
    K.sleeves(YEL, BLUE);
    K.wrap({ y0: 0.366, y1: 0.318, cols: 33, rows: 4, color: DEEP, drop: (a, t) => -0.02 * t * Math.max(0, Math.cos(a * 2)) ** 3, r: (t) => [0.09 + 0.03 * t, 0.08 + 0.031 * t] });
    K.badge(rig.spine, -0.054, 0.264, K.front(0.262, 0.026), BRONZE, 1, -0.45);
    // 등의 물방울 셋 · 모자 뒤 리본
    for (const [a, y, s] of [[PI, 0.264, 1.6], [PI - 0.36, 0.247, 1.15], [PI + 0.36, 0.247, 1.15]]) { const k = K.body(y, a) + 0.0185 + 0.036 * ((0.36 - y) / 0.265) ** 1.4; K.drop(a, y, [Math.max(k, 0.09), k], BLUE, s); }
    for (const s of [-1, 1]) { K.onSkull(new THREE.SphereGeometry(0.027, 12, 8).scale(1.25, 0.8, 0.45).rotateZ(s * 0.35).translate(s * 0.029, 0, 0), PI, 0.31, 0.034, BLUE, 0.004); K.onSkull(slab(leaf(0.02, 0.075), 0.005).rotateZ(s * 0.35).translate(0, 0, 0.004), PI, 0.32, 0.034, BLUE, 0.004); }
    K.onSkull(new THREE.SphereGeometry(0.0125, 10, 8), PI, 0.31, 0.042, '#cfeaf7', 0.003);
    K.boots(BLUE);
  },
  // 용병 먹구름: 삿갓 · 먹구름 깃과 물결 무늬 우의 · 허리에 등불
  swamp2(K) {
    const { rig } = K, SLATE = '#4d5a78', REED = '#c2a05c';
    const hat = { at: [0, 0.128, 0.004], tilt: [-0.06, 0, 0] };
    K.onHead(lathe([[0.001, 0.135], [0.03, 0.122], [0.12, 0.055], [0.225, -0.012], [0.225, -0.02], [0.12, 0.04], [0.02, 0.1]], hat), REED);
    for (const [r, y] of [[0.066, 0.0955], [0.12, 0.0555], [0.172, 0.021]]) K.onHead(new THREE.TorusGeometry(r, 0.0035, 6, 40).rotateX(PI / 2).translate(0, y, 0).rotateX(-0.06).translate(0, 0.128, 0.004), '#94733a', 0);
    K.onHead(lathe([[0.215, -0.004], [0.23, -0.012], [0.228, -0.022], [0.213, -0.016]], hat), '#94733a', 0.004);
    K.cape({ y1: 0.115, a0: -PI, a1: PI, w: [0.11, 0.172], d: [0.095, 0.142], folds: 7, fold: 0.005, color: cloth(SLATE, { h: 256, folds: 11, weave: 8, more: (g, W, H) => { for (let k = 0; k < 6; k++) { const x = ((k + 0.5) / 6) * W, y = H * 0.36; g.fillStyle = '#7f8db0'; for (const [dx, dy, q] of [[-17, 3, 11], [0, -4, 15], [17, 3, 11]]) { g.beginPath(); g.arc(x + dx, y + dy, q, 0, 7); g.fill(); } g.fillRect(x - 18, y + 2, 36, 12); } } }) }); // 구름 무늬
    const at = (y) => (0.338 - y) / 0.223;
    for (const [y, c] of [[0.165, '#9db0cf'], [0.137, '#73839f']]) K.wrap({ y0: y + 0.007, y1: y - 0.007, cols: 121, rows: 3, color: c, line: 0, thick: 0.008, drop: (a) => 0.007 * Math.sin(a * 10), r: (t, a) => { const k = at(y) ** 0.9, s = Math.sin(a * 7) * 0.005 * at(y); return [lerp(0.11, 0.172, k) + s, lerp(0.095, 0.142, k) + s]; } });
    K.puffs(14, 0.33, 0.106, 0.093, 0.033, ['#8791a8', '#a4adc1', '#717c95'], 0.24, 0.008);
    K.puffs(12, 0.358, 0.088, 0.078, 0.027, ['#b9c1d2', '#98a2b8'], 0.2);
    for (let k = 0; k < 11; k++) { const a = (k / 11) * 2 * PI + 0.28, y = k % 2 ? 0.235 : 0.2, q = at(y) ** 0.9; K.drop(a, y, [lerp(0.11, 0.172, q) + 0.007 + Math.sin(a * 7) * 0.005 * at(y), lerp(0.095, 0.142, q) + 0.007 + Math.sin(a * 7) * 0.005 * at(y)], '#a9c4e6', 1.1); }
    // 등불: 고리는 우의 밑에 숨기고 자락 아래로 늘어뜨린다 (골반에 붙여 흔들리지 않게)
    const L = (g, c, l) => K.stick(rig.pelvis, g.translate(0.128, 0.084, 0.098), c, l);
    L(new THREE.CylinderGeometry(0.026, 0.026, 0.045, 12), '#ffd866', 0.003); L(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 12).translate(0, -0.024, 0), DARK, 0.004); L(new THREE.ConeGeometry(0.034, 0.022, 12).translate(0, 0.033, 0), DARK, 0.004);
    L(new THREE.TorusGeometry(0.013, 0.003, 6, 16).translate(0, 0.052, 0), DARK, 0.003); for (let k = 0; k < 4; k++) L(new THREE.CylinderGeometry(0.003, 0.003, 0.045, 6).translate(Math.sin(k * PI / 2 + 0.78) * 0.027, 0, Math.cos(k * PI / 2 + 0.78) * 0.027), DARK, 0);
    K.badge(rig.spine, 0, 0.302, ZC + 0.132, BRONZE, 1.1);
    K.shorts('#3f4a63'); K.knees('#3f4a63'); K.sleeves(SLATE, '#9db0cf'); // 우의 밑으로 허벅지 털이 비치지 않게
    K.boots('#5d6b3f', '#8d9b62', 0.085);
  },
  // 용병 노을: 두 가닥을 엇갈려 감은 터번과 청록 보석 · 해 지는 모래 언덕을 수놓은 어깨 망토 · 가죽 물주머니
  desert1(K) {
    const { rig } = K, LINEN = '#fbf0da', TEAL = '#2f9c98', DEEP = '#1f6f72', WINE = '#8e3f63';
    const TWIST = cloth(LINEN, { w: 1024, h: 64, more: (g, W, H) => { for (let k = 0; k < 40; k++) line(g, 'rgba(150,110,70,.3)', 4, [[(k / 40) * W, H], [((k + 1.6) / 40) * W, 0]]); } });
    K.cap({ t1: 0.31, rows: 10, cols: 61, color: cloth(LINEN, { folds: 16 }), off: (t) => 0.028 + 0.034 * (1 - t * t) });
    for (const [s, up] of [[1, 0.004], [-1, 0], [0, -0.004]]) { // 엇갈려 감은 가닥: 앞과 뒤에서 만난다
      const mid = (a) => (s ? 0.262 + s * 0.052 * Math.sin(a) : 0.318);
      K.cap({ t0: (a) => mid(a) - 0.044, t1: (a) => mid(a) + 0.044, rows: 7, cols: 81, color: TWIST, off: (t) => 0.018 + up + 0.032 * Math.sin(PI * t) ** 0.7, line: 0.004 });
    }
    K.onSkull(new THREE.SphereGeometry(0.03, 20, 12).scale(1, 1.15, 0.45), 0, 0.27, 0.052, GOLD, 0.004);
    K.onSkull(new THREE.SphereGeometry(0.021, 18, 12).scale(1, 1.2, 0.6), 0, 0.27, 0.062, TEAL, 0.003);
    K.onSkull(new THREE.SphereGeometry(0.0055, 8, 6), 0.03, 0.255, 0.076, '#eafffb', 0);
    K.onSkull(new THREE.SphereGeometry(0.03, 14, 10).scale(1.2, 1, 0.8), PI, 0.36, 0.03, LINEN); // 뒤에서 묶은 매듭과 자락 둘
    for (const [s, l] of [[-1, 1], [1, 0.8]]) K.onHead(ribbon([V(s * 0.008, 0.085, -0.195), V(s * 0.03, 0.045, -0.232), V(s * 0.052, -0.035 * l, -0.242), V(s * 0.078, -0.12 * l, -0.262)], (t) => 0.013 + 0.02 * t, V(1, s * 0.25, 0).normalize(), 0.006), cloth(LINEN, { w: 64, h: 256, more: (g, W, H) => { for (const [y, c] of [[0.1, TEAL], [0.18, WINE]]) { g.fillStyle = c; g.fillRect(0, H * y, W, 13); } } }));
    K.shorts('#f3e3c2', TEAL, null, true); K.knees('#f3e3c2');
    K.vest(cloth(TEAL, { h: 160, folds: 10, more: (g, W, H) => { for (const s of [-1, 1]) line(g, GOLD, 5, [[W / 2 + s * 34, 0], [W / 2 + s * 12, H * 0.5], [W / 2 + s * 12, H]]); } }), { y1: 0.18 });
    K.wrap({ y0: 0.182, y1: 0.112, a0: 0.2, a1: 2 * PI - 0.2, cols: 41, rows: 5, to: rig.pelvis, color: cloth(TEAL, { h: 64, folds: 12 }), r: (t, a) => K.body(0.18, a) + 0.0235 + 0.018 * t, drop: K.overTail(0.03) });
    K.wrap({ y0: 0.214, y1: 0.183, cols: 41, rows: 5, to: rig.pelvis, color: cloth(WINE, { h: 64, more: (g, W, H) => { for (const y of [0.35, 0.65]) line(g, 'rgba(255,220,190,.35)', 4, [[0, H * y], [W, H * y]]); } }), r: (t, a) => K.body(0.198, a) + 0.02 + 0.005 * Math.sin(PI * t), line: 0.004 }); // 허리띠 천
    K.stick(rig.pelvis, ribbon([V(0.05, 0.198, K.front(0.198, 0.022)), V(0.058, 0.165, K.front(0.198, 0.034)), V(0.064, 0.118, K.front(0.198, 0.038))], (t) => 0.012 + 0.008 * t, V(1, 0, -0.3).normalize(), 0.005), WINE, 0.004);
    K.sleeves(LINEN, TEAL);
    // 어깨 망토: 노을 진 하늘(분홍 → 주황 → 모래 언덕). 뒤 가운데에 지는 해
    const DUSK = cloth('#e98a56', { w: 1024, h: 256, more: (g, W, H) => {
      const gr = g.createLinearGradient(0, 0, 0, H); for (const [k, c] of [[0, '#a24d7c'], [0.35, '#dd6f62'], [0.7, '#f6b25c'], [1, '#fbd27e']]) gr.addColorStop(k, c);
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff0b8'; g.beginPath(); g.ellipse(W / 2, H * 0.5, 100, 50, 0, 0, 7); g.fill(); // 망토는 가로로 두 배 넓어 해도 옆으로 길게 그려야 둥글다
      for (const [y, amp, n, x0, c] of [[0.72, 13, 5, 0.6, '#c9713f'], [0.84, 10, 7, 2.2, '#9c4f3c']]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let i = 0; i <= 96; i++) g.lineTo((i / 96) * W, H * y + Math.sin((i / 96) * PI * 2 * n + x0) * amp); g.lineTo(W, H); g.fill(); }
    } });
    K.cape({ y0: 0.345, y1: 0.105, a0: PI - 1.5, a1: PI + 1.5, w: [0.112, 0.176], d: [0.08, 0.148], folds: 5, color: DUSK, trim: GOLD, drop: K.overTail(0.075) });
    K.stick(rig.spine, new THREE.TorusGeometry(0.09, 0.02, 10, 30).rotateX(PI / 2 + 0.06).scale(1.06, 1, 0.95).translate(0, 0.338, ZC), WINE);
    K.badge(rig.spine, 0, 0.314, ZC + 0.112, BRONZE, 1.05);
    { // 물주머니: 옆구리에 멘 가죽 주머니와 마개
      const L = (g, c, l) => K.stick(rig.pelvis, g.rotateZ(0.2).translate(-0.128, 0.155, 0.045), c, l);
      L(new THREE.SphereGeometry(0.036, 18, 12).scale(0.8, 1.15, 0.95), '#a8713f', 0.004); L(new THREE.CylinderGeometry(0.011, 0.016, 0.022, 12).translate(0, 0.047, 0), DARK, 0.003); L(new THREE.SphereGeometry(0.0105, 10, 8).translate(0, 0.061, 0), '#e9cf9e', 0.003);
    }
    K.boots('#9a6a42', TEAL, 0.075);
  },
  // 용병 땡볕: 챙 넓은 탐험가 모자와 색안경 · 주머니 많은 모래색 조끼 · 등에 멘 줄무늬 양산
  desert2(K) {
    const { rig } = K, KHAKI = '#c9a568', DEEP = '#8f6a3c', RED = '#d9533f', CREAM = '#fff3d6';
    const hat = { at: [0, 0.148, 0.002], tilt: [-0.09, 0, 0] };
    K.onHead(lathe([[0.001, 0.122], [0.05, 0.118], [0.092, 0.098], [0.116, 0.056], [0.128, 0.006], [0.17, -0.008], [0.235, -0.026], [0.237, -0.035], [0.17, -0.019], [0.11, -0.016]], { ...hat, from: 0.13, bend: (a) => 0.022 * Math.sin(a) ** 2 }), '#e6cf9a');
    K.onHead(lathe([[0.118, 0.042], [0.126, 0.042], [0.134, 0.008], [0.126, 0.006]], hat), RED, 0.004);
    K.onHead(new THREE.SphereGeometry(0.013, 12, 8).translate(0, 0.274, -0.008), DEEP, 0.004);
    for (const s of [-1, 1]) { // 모자 앞에 걸친 색안경
      const G = (g, c, l) => K.onHead(g.rotateX(PI / 2 - 0.42).rotateY(s * 0.3).translate(s * 0.046, 0.187, 0.13), c, l);
      G(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 22), DARK, 0.004); G(new THREE.CylinderGeometry(0.028, 0.028, 0.004, 22).translate(0, 0.008, 0), '#5b7fae', 0); G(new THREE.BoxGeometry(0.008, 0.003, 0.026).rotateY(-0.6).translate(-0.008, 0.011, -0.003), '#ffffff', 0);
    }
    K.onHead(new THREE.BoxGeometry(0.024, 0.008, 0.01).translate(0, 0.19, 0.141), DARK, 0);
    K.shorts('#a88a55', DEEP);
    K.vest(cloth(CREAM, { weave: 6 }), { y1: 0.18, off: 0.003 });
    K.sleeves(CREAM, KHAKI);
    K.vest(cloth(KHAKI, { h: 160, stitch: '#f3deb0', more: (g, W, H) => { for (const s of [-1, 1]) for (const [x, y] of [[152, 0.52], [158, 0.16]]) { const X = W / 2 + s * x - 26; g.fillStyle = '#b48f54'; g.fillRect(X, H * y, 52, 40); g.fillStyle = DEEP; g.fillRect(X - 3, H * y - 2, 58, 11); dot(g, GOLD, X + 26, H * y + 12, 4); } } }), { open: 0.36, y1: 0.165, off: 0.012, flare: 0.024 });
    for (const s of [-1, 1]) K.wrap({ y0: 0.362, y1: 0.165, a0: s * 0.36 - 0.05, a1: s * 0.36 + 0.05, rows: 10, cols: 3, skin: true, color: DEEP, r: (t, a, y) => K.body(y, a) + 0.015 + 0.024 * t * t });
    K.belt(DARK, 0.192, GOLD); K.pouch(1.05, '#a8713f'); K.pouch(-1.05, '#a8713f');
    // 목에 두른 빨간 수건
    K.wrap({ y0: 0.362, y1: 0.326, cols: 41, rows: 4, color: cloth(RED, { h: 64, more: (g, W, H) => { for (let k = 0; k < 22; k++) dot(g, CREAM, ((k + 0.5) / 22) * W, H * (k % 2 ? 0.35 : 0.68), 5); } }), r: (t) => [0.088 + 0.026 * t, 0.078 + 0.028 * t], drop: (a, t) => -0.034 * t * Math.max(0, Math.cos(a)) ** 6 });
    K.badge(rig.spine, 0.056, 0.262, K.front(0.262, 0.014), BRONZE, 0.95, 0.5);
    { // 접은 양산: 오른 어깨 위에서 왼 허리로 비스듬히
      const P = (g, c, l) => K.stick(rig.spine, g.rotateZ(-0.62).translate(0, 0.262, -0.125), c, l), n = 10;
      for (let k = 0; k < n; k++) P(new THREE.CylinderGeometry(0.031, 0.011, 0.2, 3, 1, false, (k / n) * 2 * PI, (2 * PI) / n), k % 2 ? CREAM : RED, 0);
      P(new THREE.CylinderGeometry(0.0315, 0.0115, 0.2, 20, 1, true), CREAM, 0.0045);
      for (let k = 0; k < n; k += 2) P(new THREE.CylinderGeometry(0.0325, 0.0125, 0.2, 3, 1, true, (k / n) * 2 * PI, (2 * PI) / n), RED, 0);
      P(new THREE.CylinderGeometry(0.0055, 0.0055, 0.34, 10).translate(0, 0.02, 0), DEEP, 0.003); P(new THREE.CylinderGeometry(0.024, 0.024, 0.014, 18).translate(0, -0.045, 0), GOLD, 0.003);
      P(new THREE.TorusGeometry(0.02, 0.0055, 8, 18, PI).translate(-0.02, 0.19, 0), DEEP, 0.003);
    }
    K.wrap({ y0: 0.215, y1: 0.195, cols: 41, rows: 2, color: DARK, line: 0.003, r: (t, a, y) => K.body(y, a) + 0.031, drop: (a) => 0.075 * Math.sin(a) + 0.045 }); // 양산 멜빵
    K.boots('#a5713f', '#e6cf9a', 0.08);
  },
  // 용병 눈송이: 방울 달린 빨간 털실 모자 · 줄무늬 목도리 · 눈꽃을 수놓은 하늘빛 누빔 조끼 · 흰 털을 두른 장화
  mount1(K) {
    const { rig } = K, RED = '#d8483f', SNOW = '#fdfaf3', SKY = '#7fb9dc', DEEP = '#3f7fa8';
    const flake = (g, x, y, q, c = 'rgba(255,255,255,.9)') => { for (let k = 0; k < 3; k++) { const a = (k * PI) / 3; line(g, c, 3, [[x - Math.cos(a) * q, y - Math.sin(a) * q], [x + Math.cos(a) * q, y + Math.sin(a) * q]]); } }; // 눈꽃: 엇갈린 줄 셋
    // 털실 모자: 세로 골이 진 빨간 모자에 흰 접단, 꼭대기에 흰 방울
    K.cap({ t1: 0.3, rows: 10, cols: 61, color: cloth(RED, { folds: 18, more: (g, W, H) => { for (let k = 0; k < 9; k++) flake(g, ((k + 0.5) / 9) * W, H * 0.62, 9); } }), off: (t) => 0.016 + 0.016 * (1 - t) });
    K.cap({ t0: 0.255, t1: 0.325, rows: 5, cols: 61, color: cloth(SNOW, { h: 64, folds: 26 }), off: (t) => 0.02 + 0.012 * Math.sin(PI * t), line: 0.004 });
    K.onSkull(new THREE.SphereGeometry(0.038, 16, 12), 0, 0.012, 0.045, SNOW, 0.005);
    K.shorts('#54637e', SNOW, null, true); K.knees('#54637e');
    K.vest(cloth(SNOW, { weave: 6 }), { y1: 0.18, off: 0.003 });
    K.sleeves(SNOW, RED);
    K.vest(cloth(SKY, { h: 160, stitch: SNOW, more: (g, W, H) => { // 누빔: 가로 바느질과 눈꽃
      for (const y of [0.3, 0.52, 0.74]) line(g, 'rgba(40,80,120,.28)', 3, [[0, H * y], [W, H * y]]);
      for (let k = 0; k < 8; k++) flake(g, ((k + 0.5) / 8) * W, H * (k % 2 ? 0.41 : 0.63), 10);
    } }), { open: 0.3, y1: 0.168, off: 0.012, flare: 0.02 });
    for (const s of [-1, 1]) K.wrap({ y0: 0.362, y1: 0.168, a0: s * 0.3 - 0.05, a1: s * 0.3 + 0.05, rows: 10, cols: 3, skin: true, color: DEEP, r: (t, a, y) => K.body(y, a) + 0.015 + 0.02 * t * t }); // 앞섶 단
    K.belt(LEATHER, 0.192, BRONZE); K.pouch(1.05, '#a8713f'); K.pouch(-1.05, '#8a5c38');
    // 목도리: 빨강·하양 줄무늬를 한 바퀴 두르고 두 자락을 가슴 옆으로 늘어뜨린다
    const STRIPE = (w, h) => cloth(RED, { w, h, more: (g, W, H) => { g.fillStyle = SNOW; if (W > H) for (let k = 0; k < 12; k++) g.fillRect(((k + 0.25) / 12) * W, 0, W / 24, H); else for (let k = 0; k < 6; k++) g.fillRect(0, ((k + 0.25) / 6) * H, W, H / 12); } });
    K.wrap({ y0: 0.37, y1: 0.322, cols: 41, rows: 5, color: STRIPE(512, 64), r: (t) => [0.09 + 0.024 * Math.sin(PI * t) + 0.01 * t, 0.08 + 0.024 * Math.sin(PI * t) + 0.012 * t] });
    for (const [x, l] of [[0.046, 1], [0.074, 0.72]]) K.stick(rig.spine, ribbon([V(x, 0.34, K.front(0.33, 0.03)), V(x + 0.008, 0.3, K.front(0.3, 0.036)), V(x + 0.014, 0.34 - 0.115 * l, K.front(0.25, 0.04))], (t) => 0.017 + 0.004 * t, V(1, 0, -0.25).normalize(), 0.006), STRIPE(64, 256), 0.004);
    K.badge(rig.spine, -0.052, 0.262, K.front(0.262, 0.016), BRONZE, 0.95, -0.45);
    K.boots('#8a5c38', SNOW, 0.082);
    for (const [foot, x] of K.legs) K.stick(foot, mergeGeometries(Array.from({ length: 7 }, (_, k) => { const a = (k / 7) * 2 * PI; return new THREE.SphereGeometry(0.016, 10, 8).translate(x + Math.sin(a) * 0.053, 0.08, 0.001 + Math.cos(a) * 0.053); })), SNOW, 0.004); // 장화 목의 흰 털
  },
  // 용병 고드름: 흰 털 테를 두른 남색 털모자와 얼음 조각 · 북슬한 흰 털깃의 남색 망토 · 은빛 누빔 갑옷 조끼
  mount2(K) {
    const { rig } = K, NAVY = '#33446e', ICE = '#bfe3f2', FUR = ['#f6f3ec', '#e4e2dc', '#fffdf8'], STEEL = '#8b98ad';
    K.cap({ t1: 0.3, rows: 10, cols: 61, color: cloth(NAVY, { folds: 12, weave: 7 }), off: (t) => 0.015 + 0.012 * (1 - t) });
    K.cap({ t0: 0.24, t1: 0.33, rows: 6, cols: 61, color: FUR[0], off: (t) => 0.02 + 0.02 * Math.sin(PI * t), line: 0.005 }); // 털 테
    K.onSkull(new THREE.SphereGeometry(0.024, 4, 2).scale(0.8, 1.25, 0.5), 0, 0.285, 0.046, ICE, 0.004); // 이마의 얼음 조각
    K.onSkull(new THREE.SphereGeometry(0.005, 8, 6), 0.03, 0.27, 0.056, '#ffffff', 0);
    K.shorts('#2f3a57'); K.knees('#2f3a57');
    K.vest(cloth(STEEL, { h: 160, stitch: '#dfe5ee', more: (g, W, H) => { // 누빔 갑옷: 마름모 바느질과 은 못
      for (let k = -4; k < 20; k++) for (const s of [-1, 1]) line(g, 'rgba(30,40,70,.32)', 3, [[(k / 16) * W, 0], [((k + s * 4) / 16) * W, H]]);
      for (let k = 0; k < 16; k++) dot(g, SILVER, ((k + 0.5) / 16) * W, H * (k % 2 ? 0.3 : 0.7), 5);
    } }), { y1: 0.17, off: 0.01, flare: 0.016 });
    K.sleeves(NAVY, FUR[0]);
    K.belt(DARK, 0.194, SILVER); K.pouch(-1.1, '#5d4a3c');
    // 망토: 등 뒤로 길게, 밑단에 얼음빛 물결과 고드름 무늬
    const CLOAK = cloth(NAVY, { w: 1024, h: 256, folds: 9, weave: 8, more: (g, W, H) => {
      wave(g, 'rgba(191,227,242,.8)', 6, W, H * 0.8, 7, 9);
      g.fillStyle = 'rgba(191,227,242,.85)';
      for (let k = 0; k < 18; k++) { const x = ((k + 0.5) / 18) * W, l = H * (0.1 + 0.05 * Math.sin(k * 2.3) ** 2); g.beginPath(); g.moveTo(x - 9, H * 0.84); g.lineTo(x + 9, H * 0.84); g.lineTo(x, H * 0.84 + l); g.fill(); }
    } });
    K.cape({ y0: 0.345, y1: 0.1, a0: PI - 1.6, a1: PI + 1.6, w: [0.112, 0.178], d: [0.082, 0.15], folds: 6, color: CLOAK, trim: ICE, drop: K.overTail(0.075) });
    K.puffs(14, 0.332, 0.106, 0.093, 0.033, FUR, 0.24, 0.008);
    K.puffs(12, 0.36, 0.088, 0.078, 0.027, [FUR[2], FUR[0]], 0.2);
    K.badge(rig.spine, 0, 0.3, ZC + 0.132, BRONZE, 1.1);
    K.boots('#3b4662', FUR[0], 0.085);
  },
};

// buildCatBody·shortenBody 다음에 부른다 (cat-npcs.js makeCat 의 dress). 앞치마(buildApron)와 같은 차례로 쉬는 자세에 맞춰 잰다
export function buildMercWear(rig, id) {
  const coat = CAT_COATS[MERC_COATS[id]];
  withHeadShape(coat.head, () => withRestPose(rig, () => {
    if (rig.pelvis.userData.rest) rig.pelvis.position.y = rig.pelvis.userData.rest.y;
    applyShort(rig);
    rig.root.updateMatrixWorld(true);
    WEAR[id](kit(rig));
  }));
  reshapeBody(rig, coat.build); // 옷은 본 몸에 맞춰 입힌 뒤 체격을 바꾼다 (옷도 함께 늘고 준다)
  PROXY.clear();
}

// 무기 색: 나무 무기 모양 그대로 날은 강철, 코등이·방패는 저마다의 색 (여기 없는 용병은 직업 무기 그대로)
const ARMS = {
  captain: { edge: '#bac6d6', guard: GOLD, dark: '#8f9bb0' },
  vice: { taper: 0.4, edge: '#a9b9d4', guard: SILVER, dark: '#3d66b0' },
  swamp2: { taper: 0.6, edge: '#aab6c8', guard: BRONZE, face: '#5c6b8c', plank: '#73839f' },
};
const ARM_PART = { 목검날: 'edge', 대검날: 'edge', 나이프날: 'edge', 단검날: 'edge', 판코등이: 'guard', 대검코등이: 'guard', 대검자루끝: 'guard', 코등이: 'guard', 자루끝: 'guard', 방패징: 'guard', 방패테: 'guard', 대검홈: 'dark', 나이프고리: 'dark', 방패판: 'face', 짙은판자: 'plank' };
// 용병에게 무기를 쥐여 준다 (tool: TOOLS 번호). 칠한 뒤에 툰을 입혀야 색이 묶인 메시에 들어간다
export function armMerc(char, id, tool) {
  const v = char.villager, onChange = v.onChange, look = ARMS[id] ?? {};
  v.onChange = null;
  char.setTool(tool);
  v.onChange = onChange;
  for (const sock of [v.rig.rightSocket, v.rig.leftSocket]) sock.traverse((m) => {
    const color = m.isMesh && look[ARM_PART[m.name]];
    if (color) { m.material = m.material.clone(); m.material.color.set(color); }
    if (look.taper && m.name === '목검날') { // 강철 칼은 끝으로 갈수록 가늘고 뾰족하게 (목검 모양 그대로면 둥근 막대로 보인다)
      m.geometry = m.geometry.clone(); m.geometry.computeBoundingBox();
      const { min, max } = m.geometry.boundingBox, q = m.geometry.attributes.position, up = (y) => clamp((y - min.y) / (max.y - min.y), 0, 1);
      let tip = 0, n = 0; for (let i = 0; i < q.count; i++) if (up(q.getY(i)) > 0.96) { tip += q.getZ(i); n++; }
      tip /= n; // 날이 휜 만큼 가운데 줄도 휜다
      for (const g of [m.geometry, (m.userData.outlineGeometry = m.userData.outlineGeometry.clone())]) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = up(p.getY(i)), mid = tip * t * t, w = (p.getZ(i) - mid) * lerp(1.2, look.taper, t ** 1.5); p.setZ(i, mid + w); if (t > 0.94) p.setY(i, p.getY(i) + 0.026 * Math.max(0, 1 - Math.abs(w) / (0.0125 * look.taper))); } g.computeVertexNormals(); }
    }
  });
  char.toon();
}
