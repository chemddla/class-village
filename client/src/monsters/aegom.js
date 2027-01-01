// 애기곰: 들판 던전 '애기곰의 숲길' 맨 끝 곰굴의 보스. 동글동글한 갈색 아기 곰 (시안: monster-sketch.js ?set=aegom)
// 머리가 키의 절반쯤 되는 서 있는 곰 인형 비율, 가슴에 크림색 둥근 무늬, 크고 까만 눈. 꿀단지를 끌어안고 자다가 깨우면 떼를 쓴다
// makeAegomBody() 는 몸과 자세 손잡이(P)를, AEGOM_MOTIONS 는 동작(매 프레임 P.reset() 뒤 자세를 잡는 함수)을,
// createAegomBoss() 는 곰굴에서 잠·깨어남·싸움(패턴)·꿀단지·떼쓰기·제자리로 돌아가기를 맡는 보스를 만든다
// 묶음: g > root(자리·방향) > spin(공 가운데 · 데굴데굴 구를 때 돎) > hips(골반) > 다리 · torso(몸통) > 팔 · neck > head
// 꿀단지(pot)는 root 에 붙어 있고 P.pot*() 로 안기·내려놓기·손에 들기를 바꾼다
import * as THREE from 'three';
import { canvasTexture, disposeTree, anisoAt } from '../villager/textures.js';
import { angerMark, angerPulse } from './anger.js';
import { syncToon, batchRigid } from '../villager/toon.js';
import { FX } from '../fx.js';
import { createVillager, SHOULDER } from '../villager/villager.js';
import { curveDrop } from '../materials.js';
import { warning } from './groundmark.js';
import { monsterStats, defCut } from '../../../shared/world.js';

const PI = Math.PI;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => x * x * (3 - 2 * x);
const wob = (u, k = 7, w = 24) => (u < 0 ? 0 : Math.exp(-k * u) * Math.cos(w * u));
const cseg = (c, a, b) => clamp01((c - a) / (b - a));
const cbump = (c, a, b) => (c <= a || c >= b ? 0 : Math.sin(((c - a) / (b - a)) * PI));
const blinkAt = (c, ...at) => at.reduce((k, a) => Math.max(k, cbump(c, a, a + 0.16)), 0);
const lerp = (a, b, k) => a + (b - a) * k;

const BODY_K = 0.8; // 몸통·팔·다리 비율 (1이면 예전 그대로, 작을수록 머리가 커 보이는 아기 몸매)
export const AEGOM_BABY = 0.56; // 애기곰이라 예전(학생 키의 약 1.8배)보다 작게: 이제 학생 키와 비슷한 정도
export const AEGOM_LINE = 0.0022; // 윤곽선 굵기 (다른 몬스터와 같음)
// 색: 밝은 캐러멜색 털 · 크림색 배·주둥이 · 살구색 귓속 · 털 없는 연한 살색 손바닥·발바닥 (2026-12-05 참고 그림에 맞춰 밝게)
const FUR = '#d99a5b', FUR_DARK = '#c07f43', CREAM = '#f6e0bb', PINK = '#f2c08e', PALM = '#f6d9b4', INK = '#2b1d14';
const CLAW = '#fffaf0'; // 발톱: 하얀색
const HONEY = '#f5b41f', POT = '#d9893a';

const mat = (color, rough = 0.75) => new THREE.MeshStandardMaterial({ color, roughness: rough });
function mesh(geo, m, parent, name = '부품') {
  const o = new THREE.Mesh(geo, m);
  o.name = name;
  o.castShadow = true;
  parent.add(o);
  return o;
}
// 구 앞쪽 일부에 덮는 그림 껍질 (투명 재질이라 툰 외곽선이 붙지 않는다). 가로 pw · 세로 th 라디안, 가운데가 앞(+z)
// 그림은 캔버스 그대로 (왼쪽 = -x, 위 = +y). up: 가운데를 위로 이만큼(라디안) 올림
function shell(parent, r, tex, pw, th, up = 0, glow = 0) {
  const geo = new THREE.SphereGeometry(r, 40, 28, PI / 2 - pw / 2, pw, PI / 2 - up - th / 2, th);
  // SphereGeometry 는 phi 가 커질수록 -x 쪽으로 가므로 가로를 뒤집어 그림 왼쪽이 -x 가 되게
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const mt = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.7, depthWrite: false });
  if (glow) { mt.emissive.set('#ffffff'); mt.emissiveMap = tex; mt.emissiveIntensity = glow; } // 툰 몸 위에서 어둡게 보이지 않게 스스로 조금 밝힘
  const m = mesh(geo, mt, parent, '무늬');
  m.castShadow = false;
  m.renderOrder = 1;
  return m;
}
function liveCanvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisoAt(4); // 가벼운 모드면 더 낮게
  return { cv, cx: cv.getContext('2d'), tex };
}
// 꿀 웅덩이: 둥근 판 대신 '철퍽 쏟아진 꿀'. 울퉁불퉁한 가장자리 + 둘레로 튄 작은 꿀방울 + 두툼한 테두리 + 반짝이는 윤기 + 작은 거품
// 모양이 둘 (variant 0·1) 이라 웅덩이 두 개가 서로 달라 보임. 그림 한가운데 반지름 HONEY_PR(그림 폭 대비) 가 웅덩이 반지름
const HONEY_PR = 0.3; // 그림 가장자리까지 튄 방울이 다 들어가게 조금 작게 그리고, 판을 키워서 맞춤
const honeyPuddleTex = (variant = 0) => canvasTexture(`aegomHoneyPuddle${variant}`, 512, 512, (c, w, h) => {
  let seed = 7 + variant * 101;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const cx = w / 2, cy = h / 2, R = w * HONEY_PR;
  // 가장자리: 잔물결 + 바깥으로 불룩 나온 혹 몇 개
  const ph = [rnd() * 6.3, rnd() * 6.3, rnd() * 6.3];
  const lobes = Array.from({ length: 4 + Math.floor(rnd() * 2) }, () => ({ a: rnd() * PI * 2, k: 0.12 + rnd() * 0.12, w: 0.25 + rnd() * 0.2 }));
  const edge = (a) => {
    let r = 1 + 0.06 * Math.sin(3 * a + ph[0]) + 0.04 * Math.sin(5 * a + ph[1]) + 0.025 * Math.sin(9 * a + ph[2]);
    for (const l of lobes) { const d = Math.atan2(Math.sin(a - l.a), Math.cos(a - l.a)); r += l.k * Math.exp(-(d * d) / (l.w * l.w)); }
    return R * r * 0.92;
  };
  const blob = (ox = 0, oy = 0, k = 1) => {
    c.beginPath();
    const N = 96;
    for (let i = 0; i <= N; i++) { const a = (i / N) * PI * 2, r = edge(a) * k; const x = cx + ox + Math.cos(a) * r, y = cy + oy + Math.sin(a) * r; i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.closePath();
  };
  // 둘레로 튄 꿀방울 (혹이 없는 쪽에 더 멀리)
  const drops = Array.from({ length: 6 }, () => { const a = rnd() * PI * 2; return { a, d: edge(a) + w * (0.03 + rnd() * 0.06), r: w * (0.012 + rnd() * 0.022) }; });
  const dropPath = (d, grow = 0, oy = 0) => { c.beginPath(); c.ellipse(cx + Math.cos(d.a) * d.d, cy + oy + Math.sin(d.a) * d.d, d.r + grow, (d.r + grow) * 0.9, d.a, 0, PI * 2); };
  // 1) 두께감: 아래로 살짝 내린 진한 호박색 그림자
  c.fillStyle = 'rgba(150, 78, 8, 0.55)';
  blob(0, w * 0.012, 1.02); c.fill();
  drops.forEach((d) => { dropPath(d, 1, w * 0.008); c.fill(); });
  // 2) 테두리 (만화 윤곽처럼 진한 꿀색)
  c.fillStyle = '#c4700e';
  blob(0, 0, 1.0); c.fill();
  drops.forEach((d) => { dropPath(d, 2); c.fill(); });
  // 3) 꿀: 가운데가 밝고 가장자리로 갈수록 진해짐
  const gr = c.createRadialGradient(cx - R * 0.15, cy - R * 0.2, R * 0.05, cx, cy, R * 1.15);
  gr.addColorStop(0, '#ffe07a'); gr.addColorStop(0.45, '#ffc533'); gr.addColorStop(0.85, '#f0a018'); gr.addColorStop(1, '#e08d12');
  c.fillStyle = gr;
  blob(0, 0, 0.93); c.fill();
  drops.forEach((d) => { c.fillStyle = '#f6b324'; dropPath(d, -1); c.fill(); });
  // 4) 안쪽 둘레의 진한 고리 (꿀이 가장자리에서 두꺼워 보이게)
  c.save(); blob(0, 0, 0.93); c.clip();
  c.strokeStyle = 'rgba(214, 128, 14, 0.45)'; c.lineWidth = w * 0.03;
  blob(0, 0, 0.93); c.stroke();
  c.restore();
  // 5) 윤기: 왼쪽 위로 휜 큰 반짝임 + 작은 점들
  c.save();
  c.translate(cx - R * 0.32, cy - R * 0.36);
  c.rotate(-0.6);
  c.fillStyle = 'rgba(255, 255, 240, 0.85)';
  c.beginPath(); c.ellipse(0, 0, R * 0.34, R * 0.09, 0, 0, PI * 2); c.fill();
  c.fillStyle = 'rgba(255, 255, 240, 0.6)';
  c.beginPath(); c.ellipse(R * 0.42, R * 0.02, R * 0.07, R * 0.05, 0, 0, PI * 2); c.fill();
  c.restore();
  c.fillStyle = 'rgba(255, 255, 245, 0.75)';
  c.beginPath(); c.arc(cx + R * 0.38, cy + R * 0.3, R * 0.05, 0, PI * 2); c.fill();
  c.strokeStyle = 'rgba(255, 250, 225, 0.55)'; c.lineWidth = w * 0.012; c.lineCap = 'round';
  c.beginPath(); c.arc(cx, cy, R * 0.68, 0.25, 0.95); c.stroke(); // 오른쪽 아래 가장자리를 따라 흐르는 빛
  // 6) 작은 거품
  for (let i = 0; i < 4; i++) {
    const a = rnd() * PI * 2, d = R * (0.15 + rnd() * 0.5), r = w * (0.01 + rnd() * 0.014);
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    c.fillStyle = 'rgba(255, 236, 160, 0.9)'; c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill();
    c.strokeStyle = 'rgba(205, 120, 12, 0.6)'; c.lineWidth = 2; c.stroke();
    c.fillStyle = 'rgba(255, 255, 255, 0.95)'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.35, r * 0.32, 0, PI * 2); c.fill();
  }
  // 튄 방울에도 작은 반짝임
  drops.forEach((d) => { c.fillStyle = 'rgba(255, 255, 240, 0.8)'; c.beginPath(); c.arc(cx + Math.cos(d.a) * d.d - d.r * 0.3, cy + Math.sin(d.a) * d.d - d.r * 0.3, d.r * 0.3, 0, PI * 2); c.fill(); });
});
// 던지는 꿀 덩어리: 동그란 공 대신 '날아가는 꿀'. 앞이 통통하고 뒤로 가늘게 늘어지는 물방울 몸 + 윤기 점 + 뒤따르는 작은 방울 셋
// 앞(+z)으로 날아가는 모양. setHoneyGlob() 으로 날아가는 쪽을 보게 하고 빠를수록 길게 늘임. r: 통통한 앞쪽 반지름
export function makeHoneyGlob(r, m = new THREE.MeshStandardMaterial({ color: HONEY, roughness: 0.18, emissive: '#7a3d00', emissiveIntensity: 0.25 })) {
  const g = new THREE.Group();
  g.name = '꿀덩어리';
  const prof = [];
  for (let i = 0; i <= 20; i++) { // 앞(위, y=+r)은 둥글고 뒤(아래)는 뾰족한 물방울 옆모습
    const u = i / 20, a = u * PI;
    const y = Math.cos(a) * r * (u < 0.5 ? 1 : 1 + (u - 0.5) * 3.2);
    const x = Math.sin(a) * r * (u < 0.5 ? 1 : Math.pow(1 - (u - 0.5) * 2, 0.7) * 0.9 + 0.1 * (1 - u));
    prof.push(new THREE.Vector2(Math.max(0, x), y));
  }
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof.reverse(), 18).rotateX(PI / 2), m); // 둥근 앞이 +z
  body.name = '꿀';
  g.add(body);
  const shine = new THREE.Mesh(new THREE.SphereGeometry(r * 0.3, 10, 8), new THREE.MeshBasicMaterial({ color: '#fffbe6', transparent: true, opacity: 0.9, depthWrite: false }));
  shine.scale.set(1, 0.6, 1.4);
  shine.position.set(-r * 0.35, r * 0.55, r * 0.25);
  shine.name = '윤기';
  g.add(shine);
  const tail = [0.42, 0.3, 0.2].map((k, i) => { // 뒤따르는 방울 (점점 작게, 점점 뒤로)
    const d = new THREE.Mesh(new THREE.SphereGeometry(r * k, 10, 8), m);
    d.position.set((i % 2 ? 1 : -1) * r * 0.15, (i - 1) * r * 0.1, -r * (3.1 + i * 1.1));
    d.name = '꿀방울';
    d.userData.noOutline = true;
    g.add(d);
    return d;
  });
  g.userData.tail = tail;
  return g;
}
// 꿀 덩어리를 dir(날아가는 쪽) 으로 돌리고 stretch 만큼 길게 (1 이면 그대로) · trail 0 이면 뒤따르는 방울 숨김
const _gz = new THREE.Vector3(0, 0, 1);
export function setHoneyGlob(g, dir, stretch = 1, trail = 1) {
  if (dir.lengthSq() > 1e-8) g.quaternion.setFromUnitVectors(_gz, dir.clone().normalize());
  g.scale.set(1 / Math.sqrt(stretch), 1 / Math.sqrt(stretch), stretch);
  g.userData.tail.forEach((d, i) => { d.visible = trail > i / 3; });
}
// 철퍽! 떨어진 뒤 u 초: 빠르게 퍼져 살짝 넘쳤다가(1.08) 한 번 부드럽게 자리 잡음 (빠르게 출렁이면 번쩍여 보임)
const splatK = (u) => (u <= 0 ? 0 : u < 0.15 ? smooth(u / 0.15) * 1.08 : 1 + 0.08 * (1 - smooth(Math.min(1, (u - 0.15) / 0.35))));
// 꿀 웅덩이 한 장 (땅에 눕힌 판). r: 웅덩이 반지름 (튄 방울은 그 바깥까지)
export function makeHoneyPuddle(r, variant = 0) {
  const S = (r / HONEY_PR) * 1.2; // 울퉁불퉁한 가장자리의 가장 들어간 곳도 r 쯤 되게 (밟으면 느려지는 범위를 꿀이 다 덮음)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(S, S).rotateX(-PI / 2),
    new THREE.MeshBasicMaterial({ map: honeyPuddleTex(variant), transparent: true, depthWrite: false, alphaTest: 0.02,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); // 땅과 깊이가 겹쳐 번쩍이지 않게 늘 땅 위에 그림
  m.name = '꿀';
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}
// 꿀단지 이름표
const potLabel = () => canvasTexture('aegomPotLabel', 256, 128, (c, w, h) => {
  c.fillStyle = '#fff6dc';
  c.beginPath(); c.roundRect(6, 6, w - 12, h - 12, 22); c.fill();
  c.strokeStyle = '#8a4a1a'; c.lineWidth = 7; c.stroke();
  c.fillStyle = '#8a4a1a'; c.font = 'bold 70px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('꿀', w / 2, h / 2 + 4);
});
// 쿨쿨 'Z' 그림
const zTex = () => canvasTexture('aegomZ', 64, 64, (c, w, h) => {
  c.font = 'bold 54px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = 8; c.strokeStyle = '#ffffff'; c.strokeText('Z', w / 2, h / 2);
  c.fillStyle = '#5a6bd8'; c.fillText('Z', w / 2, h / 2);
});

// 몸 (시안 단위: 서 있는 키 약 0.48 · 학생의 약 1.8배가 되는 보스 크기 기준). line: 윤곽선 굵기 (게임에서 크게 키우면 그만큼 나눠 넘김)
// 통통한 달걀 몸통: 몸통(상의)·허리(바지허리)의 둘레를 높이마다 달걀 모양 반지름으로 바꾼다 (골반 기준 높이 · 캐릭터 단위)
// 옆에서 보면 배·등이 앞뒤로 불룩하고, 위(어깨)와 아래(엉덩이)는 둥글게 오므라든다. 옆으로는 팔이 배에 묻히지 않게 조금만
// 윗몸(상의)·허리(바지허리)는 같은 높이 기준(캐릭터 골반 0, 캐릭터 단위)이라 한 달걀로 함께 깎으면 이음매 없이 한 통이 된다
const TORSO_CUT = 0.036;
const SHOULDER_LIFT = 0.016; // 몸통 위(어깨 둥근 부분)만 이만큼 다시 올림. 팔 관절·머리 자리는 그대로 (캐릭터 단위) // 몸통 위쪽을 이만큼 짧게 (어깨·머리도 같이 내려옴, 캐릭터 단위)
const EGG_C = 0.018, EGG_UP = 0.172 - TORSO_CUT + SHOULDER_LIFT, EGG_DN = 0.11; // 가장 불룩한 높이 · 위로 · 아래로 반높이
const EGG_P = 2.4; // 아래쪽 둥근 정도: 2 면 달걀, 클수록 아랫배가 끝까지 통통하다가 맨 밑에서 둥글게 닫힘
const EGG_RX = 0.105, EGG_RZ = 0.128; // 가장 불룩한 가로 · 앞뒤 반지름 (캐릭터 단위)
// 높이 y 에서 달걀의 반지름 비율 (가장 불룩한 곳 1 → 위·아래 끝 0)
function eggR(y) {
  const d = y - EGG_C, u = Math.min(1, Math.abs(d) / (d > 0 ? EGG_UP : EGG_DN));
  return d > 0 ? Math.sqrt(1 - u * u) : (1 - u ** EGG_P) ** (1 / EGG_P);
}
// 매끈한 몸통: 캐릭터 윗몸·허리는 세로 마디가 듬성듬성해 옆선이 각져 보여서, 촘촘한 달걀 한 통을 새로 만들어 윗몸 자리에 넣는다
// (허리 조각은 숨김). 뼈 무게 등 나머지 값은 원래 두 조각에서 가장 가까운 점의 것을 그대로 가져와 움직임은 캐릭터 몸과 같다
// 배: 몸통 앞쪽에 칠한 연한 동그라미 (몸통 겉면 그림이라 숨쉬기·비틀기 등 어떤 움직임에도 몸통과 함께 움직이고 깨지지 않음)
const BELLY_CY = 0.028, BELLY_AX = 0.071, BELLY_AY = 0.081; // 가운데 높이 · 가로 · 세로 반지름 (캐릭터 단위, 몸통 정면에서 본 크기). 배 거의 전체를 덮는 달걀 모양
const BELLY_TOP = 0.9; // 배 동그라미 위쪽 절반 높이 배율 (작을수록 위가 납작해짐, 짧아진 몸통에 맞춰 살짝만 줄여 위도 둥글게)
// 배 무늬는 몸통 겉면에 직접 칠한다 (몸통 정면에서 본 x·y 로 그림을 붙임). 예전엔 몸통 위에 얇은 막을 따로 띄웠는데,
// 허리를 비틀거나 몸을 누르면 막과 몸통이 꼭짓점 사이에서 조금씩 어긋나 몸통이 막을 뚫고 나와 무늬가 깨져 보였음
const BELLY_S = 0.1; // 그림이 덮는 반폭 (캐릭터 단위): 가로 -S~S, 세로 BELLY_CY-S ~ BELLY_CY+S
const bellyPaintTex = () => canvasTexture('aegomBellyPaint', 512, 512, (c, w, h) => {
  c.fillStyle = FUR; c.fillRect(0, 0, w, h);
  c.fillStyle = CREAM;
  c.beginPath();
  for (let k = 0; k <= 96; k++) {
    const a = (k / 96) * PI * 2, sn = Math.sin(a), wk = 1 + 0.03 * Math.max(0, -sn) - 0.04 * Math.max(0, sn) ** 1.6; // 통통한 타원 (위도 넉넉하게)
    const x = Math.cos(a) * BELLY_AX * wk, y = sn * BELLY_AY * (sn > 0 ? BELLY_TOP : 1);
    const px = (x / BELLY_S * 0.5 + 0.5) * w, py = (0.5 - y / BELLY_S * 0.5) * h;
    k ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.closePath(); c.fill();
});
function paintBelly(host) {
  const pos = host.geometry.attributes.position, uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (z <= 0) { uv[i * 2] = 0; uv[i * 2 + 1] = 0; continue; } // 등 쪽은 그림 밖 (털색)
    uv[i * 2] = x / BELLY_S * 0.5 + 0.5;
    uv[i * 2 + 1] = (y - BELLY_CY) / BELLY_S * 0.5 + 0.5;
  }
  host.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const m = host.material.clone(); // 팔 등과 같이 쓰는 재질이라 몸통 것만 따로
  m.map = bellyPaintTex();
  m.map.wrapS = m.map.wrapT = THREE.ClampToEdgeWrapping;
  m.color.set('#ffffff'); // 색은 그림이 다 정함 (털색 + 크림색 배)
  host.material = m;
}
// 뼈 무게를 이웃 꼭짓점과 고르게 섞음 (LatheGeometry 격자: 꼭짓점 = 둘레 i × 높이 j). 가장 가까운 점 것을 그대로 가져오면 무게가 계단처럼 끊겨,
// 허리를 비틀거나 몸을 굽힐 때 몸통 겉이 울퉁불퉁 접혀 배 무늬 가장자리가 들쭉날쭉 깨져 보였음
function smoothSkin(geo, segs, pts, iters = 12) {
  const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, n = si.count;
  let W = Array.from({ length: n }, (_, v) => { const m = new Map(); for (let c = 0; c < 4; c++) { const w = sw.getComponent(v, c); if (w > 0) m.set(si.getComponent(v, c), (m.get(si.getComponent(v, c)) ?? 0) + w); } return m; });
  const id = (i, j) => ((i + segs) % segs) * pts + j; // 둘레 끝(i=segs)은 처음(i=0)과 같은 자리
  for (let it = 0; it < iters; it++) {
    const N = W.map((m) => new Map(m));
    for (let i = 0; i <= segs; i++) for (let j = 0; j < pts; j++) {
      const v = i * pts + j, nb = [id(i - 1, j), id(i + 1, j)];
      if (j > 0) nb.push(id(i, j - 1));
      if (j < pts - 1) nb.push(id(i, j + 1));
      const acc = new Map();
      for (const [b, w] of W[v]) acc.set(b, w * 0.5);
      for (const u of nb) for (const [b, w] of W[u]) acc.set(b, (acc.get(b) ?? 0) + (w * 0.5) / nb.length);
      N[v] = acc;
    }
    for (let j = 0; j < pts; j++) N[segs * pts + j] = N[j]; // 이음매 두 줄은 똑같이
    W = N;
  }
  for (let v = 0; v < n; v++) {
    const top = [...W[v]].sort((a, b) => b[1] - a[1]).slice(0, 4), tot = top.reduce((a, [, w]) => a + w, 0) || 1;
    for (let c = 0; c < 4; c++) { si.setComponent(v, c, top[c]?.[0] ?? 0); sw.setComponent(v, c, top[c] ? top[c][1] / tot : 0); }
  }
  si.needsUpdate = sw.needsUpdate = true;
}
function smoothTorso(host, other) {
  const ROWS = 48, SEGS = 48;
  const pts = [];
  for (let j = 0; j <= ROWS; j++) {
    const a = -PI / 2 + (PI * j) / ROWS; // 아래 끝 → 위 끝 (끝으로 갈수록 촘촘해 둥글게 닫힘)
    const y = EGG_C + Math.sin(a) * (a < 0 ? EGG_DN : EGG_UP);
    pts.push(new THREE.Vector2(j === 0 || j === ROWS ? 0 : eggR(y), y));
  }
  const geo = new THREE.LatheGeometry(pts, SEGS);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { pos.setX(i, pos.getX(i) * EGG_RX); pos.setZ(i, pos.getZ(i) * EGG_RZ); }
  const srcs = [host.geometry, other.geometry];
  const names = Object.keys(host.geometry.attributes).filter((n) => !['position', 'normal', 'uv'].includes(n));
  for (const n of names) {
    const a0 = host.geometry.attributes[n];
    geo.setAttribute(n, new THREE.BufferAttribute(new a0.array.constructor(pos.count * a0.itemSize), a0.itemSize, a0.normalized));
  }
  // 가장 가까운 점 찾기 + 무게 고르기는 무겁다 (곰 하나에 0.1초 넘게, 크롬북은 몇 배): 몸이 같으면 결과도 같으므로 한 번 구한 것을 다시 쓴다.
  // 던전에 출발할 때마다(판이 바뀔 때마다) 곰을 새로 만들어 화면이 멈췄다
  let sum = 0;
  for (const sg of srcs) { const a = sg.attributes.position.array; for (let k = 0; k < a.length; k += 7) sum += a[k] * (k % 13 + 1); }
  const key = `${srcs.map((sg) => sg.attributes.position.count).join(',')}|${names.join(',')}|${sum.toFixed(6)}`;
  const hit = TORSO_CACHE.get(key);
  if (hit) {
    for (const n of names) geo.attributes[n].array.set(hit[n]);
  } else {
    torsoSkin(geo, pos, srcs, names);
    smoothSkin(geo, SEGS, ROWS + 1);
    TORSO_CACHE.set(key, Object.fromEntries(names.map((n) => [n, geo.attributes[n].array.slice()])));
  }
  geo.computeVertexNormals();
  host.geometry.dispose();
  host.geometry = geo;
  other.visible = false;
}
const TORSO_CACHE = new Map(); // 몸 모양 → 몸통 꼭짓점 속성(뼈 번호·무게 등)
function torsoSkin(geo, pos, srcs, names) {
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let best = Infinity, bg = null, bi = 0;
    for (const sg of srcs) {
      const sp = sg.attributes.position;
      for (let k = 0; k < sp.count; k++) {
        const dd = (sp.getX(k) - x) ** 2 + (sp.getY(k) - y) ** 2 + (sp.getZ(k) - z) ** 2;
        if (dd < best) { best = dd; bg = sg; bi = k; }
      }
    }
    for (const n of names) {
      const from = bg.attributes[n], to = geo.attributes[n];
      if (!from) continue;
      for (let c = 0; c < to.itemSize; c++) to.array[i * to.itemSize + c] = from.array[bi * from.itemSize + c];
    }
  }
}
// 곰 다리 (곰 단위, 땅 0 기준 · 왼쪽 다리 기준 x 는 바깥쪽이 큼): 발바닥 높이 0 → 몸통 속 top 까지
// 안쪽 선은 곧게, 바깥 선은 발에서 위로 갈수록 몸통 옆까지 벌어짐 · 앞 선은 거의 곧게, 뒤 선은 비스듬히 엉덩이 쪽으로
const LEG = { top: 0.09, footIn: 0.004, footOut: 0.05, topOut: 0.082, footFront: 0.024, topFront: 0.04, footBack: -0.02, topBack: -0.062, round: 0.012 };
const LEG_BEND0 = 0.03, LEG_BEND1 = 0.075; // 이 높이 사이에서 다리가 부드럽게 휨 (아래는 흔들고 위는 제자리)
const LEG_PIVOT = 0.05; // 다리가 도는 중심 높이 (땅 기준 · 몸통 밑 바로 위)
const LEG_DROP = 0.042; // 캐릭터 다리 길이에 맞춘 골반 높이에서 이만큼 몸을 내려 다리를 짧게
function stumpGeo(sx, hipY) {
  const RINGS = 28, SEGS = 36, rows = [];
  const bodyX = (y) => { const by = (y - hipY) / VK; return by > EGG_C - EGG_DN && by < EGG_C + EGG_UP ? EGG_RX * eggR(by) * VK : 0; }; // 높이 y 에서 몸통 옆선 (곰 단위)
  let tanK = 0, tanY = 0; // 발 바깥 모서리 → 몸통 옆선에 접하는 선의 기울기 · 닿는 높이
  for (let y = 0.002; y <= LEG.top; y += 0.001) { const k = (bodyX(y) * 0.97 - LEG.footOut) / y; if (k > tanK) { tanK = k; tanY = y; } }
  for (let j = 0; j <= RINGS; j++) {
    const y = LEG.top * (j / RINGS) ** 1.3; // 발 쪽을 촘촘하게 (밑 모서리가 둥글게)
    const t = y / LEG.top;
    const inner = LEG.footIn;
    // 바깥 선: 발 바깥 모서리에서 몸통 옆선에 닿는(접하는) 곧은 선 → 닿은 곳부터는 몸통 옆선 바로 안쪽.
    // 그래서 앞·뒤에서 보면 몸통 옆선이 꺾이거나 턱 없이 그대로 다리 바깥 선으로 이어진다
    const outer = y < tanY ? LEG.footOut + tanK * y : Math.max(LEG.footOut, bodyX(y) * 0.97);
    const front = LEG.footFront + (LEG.topFront - LEG.footFront) * t, back = LEG.footBack + (LEG.topBack - LEG.footBack) * t ** 1.3;
    // 발바닥 모서리를 둥글게: 밑에서 round 높이까지 반지름을 줄임
    const f = LEG.round, shrink = y < f ? f - Math.sqrt(Math.max(0, f * f - (f - y) ** 2)) : 0;
    rows.push({ y, cx: (inner + outer) / 2, cz: (front + back) / 2, rx: Math.max(0.001, (outer - inner) / 2 - shrink), rz: Math.max(0.001, (front - back) / 2 - shrink) });
  }
  const P = 2.6; // 단면: 둥근 네모
  const pos = [], uv = [], idx = [], noLine = [], sIdx = [], sW = [];
  // 휘는 다리: 아래(발 쪽)는 흔드는 뼈(1)를 그대로 따르고, 몸통에 묻히는 위쪽은 엉덩이에 붙은 뼈(0)에 남는다.
  // 그래서 걸을 때 발만 앞뒤로 가고 몸통 속 윗부분은 제자리라 몸통 밖으로 삐져나오지 않는다
  const swingW = (y) => 1 - smooth(clamp01((y - LEG_BEND0) / (LEG_BEND1 - LEG_BEND0)));
  rows.forEach((r, j) => {
    for (let k = 0; k <= SEGS; k++) {
      const a = (k / SEGS) * PI * 2, c = Math.cos(a), sn = Math.sin(a);
      const ex = Math.sign(c) * Math.abs(c) ** (2 / P), ez = Math.sign(sn) * Math.abs(sn) ** (2 / P);
      let x = r.cx + r.rx * ex, z = r.cz + r.rz * ez;
      // 몸통 옆선에 닿은 높이(tanY)부터 위는 몸통 속에 숨는 부분: 귀퉁이까지 몸통 안쪽으로 당기고, 위로 갈수록 더 안쪽으로
      // (윤곽선이 몸통 밖으로 비어져 나오지 않고, 걸을 때 다리가 기울어도 몸통 밖으로 튀어나오지 않게)
      if (r.y > tanY) {
        const by = (r.y - hipY) / VK, e = eggR(by), BX = EGG_RX * e * VK, BZ = EGG_RZ * e * VK;
        const m = 0.97 - 0.27 * smooth(clamp01((r.y - tanY) / 0.015));
        const q = Math.hypot(x / BX, z / BZ);
        if (q > m) { x *= m / q; z *= m / q; }
      }
      pos.push(sx * x, r.y - hipY, z);
      // 몸통 속이나 몸통 겉 가까이는 외곽선 없음: 다리가 몸통에 파고드는 오목한 이음매에서 진한 외곽선 껍질이 비어져 나와 보이지 않게
      const by2 = (r.y - hipY) / VK, e2 = by2 > EGG_C - EGG_DN ? eggR(by2) : 0;
      const q2 = e2 > 0 ? Math.hypot(x / (EGG_RX * e2 * VK), z / (EGG_RZ * e2 * VK)) : 9;
      noLine.push(smooth(clamp01((1.12 - q2) / 0.14)));
      uv.push(k / SEGS, j / RINGS);
      const w = swingW(r.y); sIdx.push(0, 1, 0, 0); sW.push(1 - w, w, 0, 0);
    }
  });
  const W = SEGS + 1;
  for (let j = 0; j < RINGS; j++) for (let k = 0; k < SEGS; k++) {
    const a = j * W + k, b = a + 1, c = a + W, d = c + 1;
    if (sx > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  // 밑 뚜껑
  const r0 = rows[0], ci = pos.length / 3;
  pos.push(sx * r0.cx, r0.y - hipY, r0.cz); uv.push(0.5, 0);
  noLine.push(0); sIdx.push(0, 1, 0, 0); sW.push(0, 1, 0, 0);
  for (let k = 0; k < SEGS; k++) { if (sx > 0) idx.push(ci, k, k + 1); else idx.push(ci, k + 1, k); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('noLine', new THREE.Float32BufferAttribute(noLine, 1));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sIdx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sW, 4));
  geo.userData.tanY = tanY;
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
const VK = 0.79; // 캐릭터 몸 → 곰 크기 (키 약 0.48)
const ARM_R0 = 0.0238, CAP_R0 = 0.027; // 캐릭터 팔 통 · 어깨 마감의 본디 반지름
const ARM_Y0 = -0.034, ARM_Y1 = -0.168; // 캐릭터 팔 통의 위·아래 끝 높이 (어깨 기준)
const ARM_TOP = 0.034, ARM_BOT = 0.046, CAP_R = 0.03; // 곰 팔: 어깨 쪽 · 앞발 쪽 반지름 · 어깨 마감 (작을수록 어깨 모서리가 깎여 머리 밑에서 비스듬히 내려옴)
const SHOULDER_UP = 0.024; // 어깨(팔 관절)를 올림: 머리를 올린 만큼 어깨도 따라 올라가게 (2026-12-05 요청)
const ARM_EXT = 0.014; // 팔 통 위 끝 높이 (어깨 관절 기준, 본디 ARM_Y0)
const SHOULDER_FLAT = 0.4; // 어깨 지붕 높이 배율 (작을수록 어깨 위가 깎여 납작) // 어깨 관절을 살짝 올려 머리 밑 모서리에서 팔 바깥선이 바로 비스듬히 이어지게
const SHOULDER_W = 0.95; // 어깨 폭 배율 (캐릭터 어깨 대비): 팔이 머리 밑 안쪽에서 시작해 비스듬히 내려오는 처진 어깨
const LEG_S = 0.62, ARM_S = 0.8; // 캐릭터보다 짧은 다리·팔 (길이 배율)
const BODY_H = 0.78; // 통통하고 짧은 몸통 (세로 배율)
const FOOT_R = 0.035; // 다리 끝 발목 공 반지름 (villager.js) = 신발 없는 발
const HIP_V = 0.04 + 0.2 * LEG_S + FOOT_R; // 골반 높이: 엉덩이 0.04 + 줄인 다리 + 둥근 발 아래쪽 (신발 없이 다리 끝이 땅에 닿음)
const HEAD_K = 1.6; // 곰 머리(반지름 0.118)를 캐릭터 머리(반지름 0.2) 크기로
const HEAD_RAISE = 0.045; // 머리를 몸통 위로 이만큼 더 올림 (캐릭터 단위)
const HEAD_FWD = 0.02; // 머리를 앞으로 내밀어 턱 아래 둥근 선이 몸통 앞쪽에 가리지 않게 (캐릭터 단위)
const SIT_FWD = 0.06; // 앉을 때 다리 관절을 앞으로 빼는 거리 (곰 단위)
const SIT_UP = 0.026; // 앉을 때 앞으로 뻗은 다리를 올려 땅에 박히지 않게
const HEAD_SMALL = 0.88; // 머리 크기 (1이면 예전 그대로)
function unifyOutline(g, line) {
  g.updateMatrixWorld(true);
  const gInv = g.matrixWorld.clone().invert();
  const M = new THREE.Matrix4(), N = new THREE.Matrix3(), n = new THREE.Vector3();
  g.traverse((o) => {
    if (!o.isMesh || o.userData.isOutline) return;
    const geo = o.geometry, nor = geo.attributes.normal, cnt = geo.attributes.position.count;
    if (!nor) { o.userData.outlineWidth = line; return; }
    // 꼭짓점이 따르는 변환(곰 기준): 휘는 메시는 가장 크게 따르는 뼈, 아니면 메시 자체
    const mats = new Map();
    const matOf = (bi) => {
      if (!mats.has(bi)) {
        if (o.isSkinnedMesh) M.multiplyMatrices(o.skeleton.bones[bi].matrixWorld, o.skeleton.boneInverses[bi]).multiply(o.bindMatrix).premultiply(gInv);
        else M.multiplyMatrices(gInv, o.matrixWorld);
        mats.set(bi, new THREE.Matrix3().setFromMatrix4(M));
      }
      return mats.get(bi);
    };
    const si = o.isSkinnedMesh ? geo.attributes.skinIndex : null, sw = o.isSkinnedMesh ? geo.attributes.skinWeight : null;
    const st = new Float32Array(cnt);
    let lo = Infinity;
    for (let i = 0; i < cnt; i++) {
      let bi = 0;
      if (si) { let w = -1; for (let c = 0; c < 4; c++) if (sw.getComponent(i, c) > w) { w = sw.getComponent(i, c); bi = si.getComponent(i, c); } }
      n.fromBufferAttribute(nor, i);
      if (n.lengthSq() < 1e-12) { st[i] = 0; continue; }
      st[i] = n.normalize().applyMatrix3(matOf(bi)).length();
      if (st[i] < lo) lo = st[i];
    }
    if (!isFinite(lo) || lo <= 0) { o.userData.outlineWidth = line; return; }
    o.userData.outlineWidth = line / lo;
    const old = geo.attributes.noLine, nlv = new Float32Array(cnt);
    let uneven = false;
    for (let i = 0; i < cnt; i++) {
      const r = st[i] > 0 ? lo / st[i] : 1;
      if (r < 0.995) uneven = true;
      nlv[i] = 1 - (1 - (old ? old.getX(i) : 0)) * r;
    }
    if (!uneven) return;
    o.geometry = geo.clone(); // 같은 모양을 함께 쓰는 다른 부품(학생 캐릭터 등)은 건드리지 않게
    o.geometry.setAttribute('noLine', new THREE.BufferAttribute(nlv, 1));
  });
}
// ── 꿀단지 모양 ── 시안(monsters.html?set=aegomPot)에서 고르고, 고른 것을 POT_STYLE 에 적음
export const POT_STYLES = [
  { key: 'jar', name: '옛 꿀단지', desc: '지금 쓰는 모양: 아래가 불룩한 항아리 + 흘러내린 꿀 + 이름표' },
  { key: 'cloth', name: '천 뚜껑 단지', desc: '동글 단지 입구를 빨간 체크 천으로 덮고 끈으로 묶음' },
  { key: 'glass', name: '유리병 꿀', desc: '투명한 병 속에 꿀이 차 있고 나무 뚜껑 · 벌집 무늬 이름표' },
  { key: 'dipper', name: '꿀 막대 단지', desc: '넓적한 단지에 꿀이 넘치고 나무 꿀 막대가 꽂혀 있음' },
  { key: 'plump', name: '통통 손잡이 단지', desc: '공처럼 둥근 몸통에 귀 같은 손잡이 둘, 띠 무늬, 꿀 왕관' },
  { key: 'bee', name: '꿀벌 단지', desc: '둥근 단지에 꿀이 흘러넘치고 뚜껑 위에 작은 꿀벌' },
];
export const POT_STYLE = 'jar';
// 벌집(육각형) 무늬 이름표
const hexLabel = () => canvasTexture('aegomHexLabel', 256, 128, (c, w, h) => {
  c.fillStyle = '#fff3c4'; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 26); c.fill();
  c.strokeStyle = '#e0a020'; c.lineWidth = 5;
  const R = 15;
  for (let row = 0; row < 6; row++) for (let col = 0; col < 10; col++) {
    const x = 18 + col * R * 1.75 + (row % 2) * R * 0.87, y = 14 + row * R * 1.5;
    c.beginPath(); for (let k = 0; k < 6; k++) { const a = PI / 6 + (k * PI) / 3; c.lineTo(x + Math.cos(a) * R * 0.85, y + Math.sin(a) * R * 0.85); } c.closePath(); c.stroke();
  }
  c.fillStyle = '#fff3c4'; c.beginPath(); c.roundRect(w / 2 - 54, h / 2 - 32, 108, 64, 18); c.fill();
  c.fillStyle = '#9a5a12'; c.font = 'bold 56px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('꿀', w / 2, h / 2 + 3);
});
// 빨간 체크 천
const ginghamTex = () => canvasTexture('aegomGingham', 128, 128, (c, w, h) => {
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(220, 60, 60, 0.55)';
  for (let i = 0; i < 8; i++) { c.fillRect(i * 16, 0, 8, h); c.fillRect(0, i * 16, w, 8); }
});
// 단지 몸통: 옆모습 점(반지름, 높이)을 돌려 만듦
const lathe = (pts, segs = 32) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), segs);
// 입구 가장자리를 따라 흘러내린 꿀 방울
function drips(parent, honeyM, r, y, list) {
  for (const [a, len, w = 0.0065] of list) {
    const d = mesh(new THREE.CapsuleGeometry(w, len, 4, 10), honeyM, parent, '꿀');
    d.position.set(Math.sin(a) * r, y - len / 2, Math.cos(a) * r);
  }
}
function buildPot(pot, style, honeyM) {
  if (style === 'cloth') { // 천 뚜껑 단지
    const body = mesh(lathe([[0, 0], [0.036, 0.002], [0.052, 0.016], [0.058, 0.04], [0.052, 0.064], [0.036, 0.076], [0.033, 0.08], [0, 0.08]]), mat('#d98a3a', 0.5), pot, '꿀단지');
    body.geometry.computeVertexNormals();
    // 천: 입구를 덮고 가장자리가 물결치며 늘어짐
    const cloth = new THREE.CylinderGeometry(0.036, 0.05, 0.026, 40, 3, true);
    const cp = cloth.attributes.position;
    for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), z = cp.getZ(i), y = cp.getY(i), a = Math.atan2(x, z); if (y < 0) cp.setY(i, y - Math.abs(Math.sin(a * 4)) * 0.008); }
    cloth.computeVertexNormals();
    const clothM = new THREE.MeshStandardMaterial({ map: ginghamTex(), roughness: 0.85, side: THREE.DoubleSide });
    const skirt = mesh(cloth, clothM, pot, '무늬'); skirt.position.y = 0.075;
    const capTop = mesh(new THREE.SphereGeometry(0.036, 32, 12, 0, PI * 2, 0, PI / 2), clothM, pot, '무늬'); capTop.scale.y = 0.35; capTop.position.y = 0.087;
    const rope = mesh(new THREE.TorusGeometry(0.0355, 0.0032, 8, 40).rotateX(PI / 2), mat('#8a5a2b', 0.8), pot, '무늬'); rope.position.y = 0.079;
    for (const s of [-1, 1]) { const bow = mesh(new THREE.SphereGeometry(0.007, 10, 8), mat('#8a5a2b', 0.8), pot, '무늬'); bow.scale.set(1.5, 0.8, 0.6); bow.position.set(s * 0.008, 0.079, 0.037); }
    const lab = mesh(new THREE.PlaneGeometry(0.05, 0.025), new THREE.MeshStandardMaterial({ map: potLabel(), transparent: true, roughness: 0.6 }), pot, '무늬');
    lab.position.set(0, 0.038, 0.058); lab.userData.noOutline = true;
    return;
  }
  if (style === 'glass') { // 유리병 꿀
    const glassM = new THREE.MeshStandardMaterial({ color: '#fff4d6', roughness: 0.1, transparent: true, opacity: 0.35, depthWrite: false });
    const jar = mesh(lathe([[0, 0], [0.04, 0.001], [0.046, 0.008], [0.047, 0.07], [0.04, 0.08], [0.033, 0.082], [0.033, 0.088], [0, 0.088]]), glassM, pot, '꿀단지');
    jar.renderOrder = 2;
    const fill = mesh(lathe([[0, 0.003], [0.043, 0.005], [0.044, 0.06], [0, 0.06]]), mat(HONEY, 0.2), pot, '꿀');
    fill.userData.noOutline = true;
    const lid = mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.016, 32), mat('#a8692e', 0.6), pot, '무늬'); lid.position.y = 0.095;
    const lab = mesh(new THREE.CylinderGeometry(0.0472, 0.0472, 0.03, 40, 1, true, -0.9, 1.8), new THREE.MeshStandardMaterial({ map: hexLabel(), roughness: 0.6 }), pot, '무늬');
    lab.position.y = 0.036; lab.userData.noOutline = true;
    drips(pot, honeyM, 0.036, 0.09, [[0.4, 0.014, 0.005], [2.2, 0.01, 0.005]]);
    return;
  }
  if (style === 'dipper') { // 꿀 막대 단지
    mesh(lathe([[0, 0], [0.04, 0.002], [0.058, 0.018], [0.062, 0.04], [0.058, 0.058], [0.052, 0.066], [0.055, 0.07], [0, 0.07]]), mat('#c97b35', 0.5), pot, '꿀단지');
    const top = mesh(new THREE.SphereGeometry(0.05, 32, 10, 0, PI * 2, 0, PI / 2), honeyM, pot, '꿀'); top.scale.y = 0.35; top.position.y = 0.068;
    drips(pot, honeyM, 0.054, 0.07, [[0.2, 0.022, 0.007], [1.3, 0.012, 0.006], [2.4, 0.03, 0.007], [3.6, 0.016, 0.006], [4.8, 0.024, 0.007]]);
    const stick = new THREE.Group(); pot.add(stick); stick.position.set(0.012, 0.07, -0.006); stick.rotation.set(-0.25, 0, -0.35);
    const handle = mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.07, 10), mat('#a8692e', 0.7), stick, '무늬'); handle.position.y = 0.035;
    for (let i = 0; i < 3; i++) { const ring = mesh(new THREE.TorusGeometry(0.0085 - i * 0.0008, 0.0035, 8, 20).rotateX(PI / 2), mat('#a8692e', 0.7), stick, '무늬'); ring.position.y = -0.002 + i * 0.008; }
    const knob = mesh(new THREE.SphereGeometry(0.007, 12, 10), mat('#a8692e', 0.7), stick, '무늬'); knob.position.y = 0.072;
    const band = mesh(new THREE.TorusGeometry(0.0625, 0.004, 8, 48).rotateX(PI / 2), mat('#8a4a1a', 0.6), pot, '무늬'); band.position.y = 0.038;
    return;
  }
  if (style === 'plump') { // 통통 손잡이 단지
    const bodyM = mat('#e0913e', 0.45);
    const body = mesh(new THREE.SphereGeometry(0.052, 32, 20), bodyM, pot, '꿀단지'); body.scale.y = 0.85; body.position.y = 0.045;
    const neck = mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.016, 28), bodyM, pot, '꿀단지'); neck.position.y = 0.087;
    const lip = mesh(new THREE.TorusGeometry(0.031, 0.005, 10, 32).rotateX(PI / 2), bodyM, pot, '꿀단지'); lip.position.y = 0.095;
    for (const s of [-1, 1]) { const h = mesh(new THREE.TorusGeometry(0.014, 0.005, 8, 20, PI * 1.2), bodyM, pot, '꿀단지'); h.position.set(s * 0.05, 0.062, 0); h.rotation.z = s > 0 ? -0.95 : PI - 2.2; }
    for (const y of [0.03, 0.06]) { const st = mesh(new THREE.TorusGeometry(y === 0.03 ? 0.051 : 0.049, 0.003, 8, 48).rotateX(PI / 2), mat('#a85a22', 0.5), pot, '무늬'); st.position.y = y; }
    const crown = mesh(new THREE.SphereGeometry(0.03, 24, 10, 0, PI * 2, 0, PI / 2), honeyM, pot, '꿀'); crown.scale.y = 0.6; crown.position.y = 0.096;
    drips(pot, honeyM, 0.033, 0.096, [[0.3, 0.016], [2.0, 0.026], [3.9, 0.012]]);
    return;
  }
  if (style === 'bee') { // 꿀벌 단지
    mesh(lathe([[0, 0], [0.034, 0.002], [0.05, 0.018], [0.055, 0.042], [0.05, 0.064], [0.04, 0.076], [0.042, 0.082], [0, 0.082]]), mat('#e39a45', 0.45), pot, '꿀단지');
    const lid = mesh(new THREE.SphereGeometry(0.044, 32, 10, 0, PI * 2, 0, PI / 2), mat('#c97b35', 0.5), pot, '무늬'); lid.scale.y = 0.45; lid.position.y = 0.08;
    const knob = mesh(new THREE.SphereGeometry(0.008, 12, 10), mat('#c97b35', 0.5), pot, '무늬'); knob.position.y = 0.1;
    drips(pot, honeyM, 0.045, 0.082, [[0.5, 0.03, 0.008], [1.6, 0.014, 0.007], [3.0, 0.022, 0.007], [4.6, 0.018, 0.007]]);
    const rim = mesh(new THREE.TorusGeometry(0.044, 0.006, 8, 40).rotateX(PI / 2), honeyM, pot, '꿀'); rim.position.y = 0.081;
    // 꿀벌: 노랑·검정 줄무늬 몸 + 하얀 날개
    const bee = new THREE.Group(); pot.add(bee); bee.position.set(0.012, 0.112, 0.01); bee.rotation.y = 0.6;
    const bb = mesh(new THREE.SphereGeometry(0.011, 16, 12), mat('#ffd23a', 0.5), bee, '무늬'); bb.scale.set(0.9, 0.85, 1.25);
    for (const z of [-0.004, 0.004]) { const st = mesh(new THREE.TorusGeometry(0.0095, 0.0022, 6, 20), mat('#3a2a1a', 0.6), bee, '무늬'); st.position.z = z; st.scale.set(0.95, 0.9, 1); }
    for (const s of [-1, 1]) { const w = mesh(new THREE.SphereGeometry(0.008, 12, 8), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, roughness: 0.3 }), bee, '무늬'); w.scale.set(0.5, 1, 0.8); w.position.set(s * 0.008, 0.01, -0.002); w.rotation.z = s * 0.5; }
    for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.0018, 8, 6), mat('#1a1a1a', 0.4), bee, '무늬'); e.position.set(s * 0.004, 0.003, 0.012); e.userData.noOutline = true; }
    return;
  }
  // 'jar': 옛 꿀단지 (아래가 불룩한 항아리 + 노란 꿀이 흘러내린 입구 + 이름표)
  const potPts = [[0, 0], [0.034, 0.002], [0.05, 0.02], [0.054, 0.045], [0.046, 0.07], [0.034, 0.082], [0.036, 0.09], [0.04, 0.094]].map(([x, y]) => new THREE.Vector2(x, y));
  const potM = mat(POT, 0.45);
  potM.side = THREE.DoubleSide;
  mesh(new THREE.LatheGeometry(potPts, 28), potM, pot, '꿀단지');
  // 꿀: 입구에 볼록하게 차올라 테두리를 덮고, 단지 겉면 곡선을 따라 굵기가 다른 줄기로 흘러내려 끝이 방울지게
  const potR = (y) => { // 단지 겉면 반지름 (옆모습 점 사이를 이음)
    for (let k = 1; k < potPts.length; k++) {
      const a = potPts[k - 1], b = potPts[k];
      if (y <= b.y) return a.x + (b.x - a.x) * clamp01((y - a.y) / (b.y - a.y || 1));
    }
    return potPts[potPts.length - 1].x;
  };
  const LIFT = 0.0032; // 겉면에서 꿀 두께만큼 띄움
  const dome = mesh(new THREE.SphereGeometry(0.041, 32, 10, 0, PI * 2, 0, PI / 2), honeyM, pot, '꿀'); // 입구에 볼록 차오른 꿀
  dome.scale.y = 0.22; dome.position.y = 0.093;
  // 테두리를 덮은 꿀 막: 아래 가장자리가 물결치며 겉면에 붙음
  const skin = new THREE.CylinderGeometry(1, 1, 1, 64, 6, true), sp = skin.attributes.position;
  for (let k = 0; k < sp.count; k++) {
    const x = sp.getX(k), z = sp.getZ(k), v = 0.5 - sp.getY(k), a = Math.atan2(x, z);
    const yb = 0.083 - 0.004 * Math.max(0, Math.sin(a * 3 + 0.7)) - 0.002 * Math.sin(a * 7);
    const y = 0.095 + (yb - 0.095) * v, r = potR(y) + LIFT * (1 - v * 0.3);
    sp.setXYZ(k, Math.sin(a) * r, y, Math.cos(a) * r);
  }
  skin.computeVertexNormals();
  mesh(skin, honeyM, pot, '꿀');
  // 흘러내린 줄기: [각도, 끝 높이, 굵기] — 겉면 곡선을 따라 내려가며 조금씩 가늘어지다 끝에 방울 (앞의 이름표는 비켜 감)
  for (const [a, yEnd, w] of [[0.72, 0.054, 0.005], [1.5, 0.074, 0.004], [2.15, 0.044, 0.0055], [3.3, 0.066, 0.0043], [4.3, 0.05, 0.005], [5.55, 0.064, 0.0038]]) {
    const pts = [];
    for (let k = 0; k <= 14; k++) {
      const y = 0.086 + (yEnd - 0.086) * (k / 14), aa = a + Math.sin(k * 0.5) * 0.03; // 살짝 구불
      const r = potR(y) + LIFT * 0.8;
      pts.push(new THREE.Vector3(Math.sin(aa) * r, y, Math.cos(aa) * r));
    }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, w, 10, false), tp = tube.attributes.position, uv = tube.attributes.uv;
    for (let k = 0; k < tp.count; k++) { // 위는 굵게, 아래로 갈수록 가늘게 (가운데 선 쪽으로 당김)
      const u = uv.getX(k), c = pts[Math.round(u * 14)], f = 1 - u * 0.2;
      tp.setXYZ(k, c.x + (tp.getX(k) - c.x) * f, c.y + (tp.getY(k) - c.y) * f, c.z + (tp.getZ(k) - c.z) * f);
    }
    tube.computeVertexNormals();
    mesh(tube, honeyM, pot, '꿀').userData.noOutline = true; // 겉면에 붙은 꿀이라 선 없이 (선이 있으면 관처럼 보임)
    const end = pts[pts.length - 1], drop = mesh(new THREE.SphereGeometry(w * 1.05, 14, 10), honeyM, pot, '꿀'); // 끝 방울
    drop.position.copy(end); drop.position.y -= w * 0.2; drop.scale.set(1, 1.25, 1); drop.userData.noOutline = true;
  }
  const label = mesh(new THREE.PlaneGeometry(0.05, 0.025), new THREE.MeshStandardMaterial({ map: potLabel(), transparent: true, roughness: 0.6 }), pot, '무늬');
  label.position.set(0, 0.042, 0.0545);
  label.castShadow = false;
}
export function makeAegomBody({ line = AEGOM_LINE, potStyle = POT_STYLE } = {}) {
  // 몸·팔다리는 학생 캐릭터와 같은 꼴 (2026-12-05 요청: 먼저 캐릭터와 똑같이 맞춘 뒤 곰답게 다듬기), 머리만 곰
  const HIP = HIP_V * VK - LEG_DROP; // 서 있을 때 골반 높이 (짧은 곰 다리만큼 몸을 낮춤)
  const SPIN_Y = 0.19; // 웅크린 공의 가운데 높이
  const g = new THREE.Group(), root = new THREE.Group(), spin = new THREE.Group(), hips = new THREE.Group();
  const bodyK = new THREE.Group(); bodyK.scale.setScalar(BODY_K); // 머리만 빼고 몸통·팔·다리를 작게 (머리 크기는 neck 에서 되돌림)
  g.add(bodyK); bodyK.add(root); root.add(spin); spin.add(hips);
  const fur = mat(FUR), furDark = mat(FUR_DARK), cream = mat(CREAM, 0.85), palm = mat(PALM, 0.9);

  // 몸·팔·다리: 학생 캐릭터(villager.js)의 맨몸을 털색으로 그대로 씀 (어깨·팔꿈치·손목·무릎이 캐릭터와 똑같이 이어지고 휜다)
  // 캐릭터 머리는 숨기고 그 자리에 곰 머리를 얹는다. 캐릭터 몸은 VK 배로 줄여 골반이 hips 자리에 오게
  const vil = createVillager({ outfit: 'base', skin: FUR, nose: FUR_DARK, hair: 'none', shoes: FUR, shoeAccent: FUR_DARK }, { hairSegs: 0, texScale: 0.125 }); // 얼굴 그림은 숨겨지니 작게
  const rig = vil.rig;
  const vroot = vil.root;
  vroot.scale.setScalar(VK);
  vroot.position.y = -rig.pelvis.position.y * VK;
  hips.add(vroot);
  rig.head.visible = false;
  // 통통한 몸통: 상의(맨몸 몸통)·허리를 옆·앞뒤로 키우고, 팔·다리 관절을 그만큼 바깥으로
  { // 윗몸·허리를 촘촘한 달걀 한 통으로 (옆선이 각지지 않고 부드럽게)
    const top = vroot.getObjectByName('상의'), waist = vroot.getObjectByName('바지허리');
    if (top && waist) { smoothTorso(top, waist); paintBelly(top); }
  }
  for (const a of [rig.shoulderR, rig.shoulderL]) { a.position.x *= SHOULDER_W; a.position.y = a.position.y * BODY_H + SHOULDER_UP - TORSO_CUT; } // 좁은 어깨: 둥근 몸통 위쪽에 팔이 붙음
  // 짧은 팔다리: 어깨·엉덩이 관절을 세로로 줄이고, 손·발은 되돌려 동그란 모양 그대로
  for (const l of [rig.hipR, rig.hipL]) l.scale.y = LEG_S;
  for (const a of [rig.shoulderR, rig.shoulderL]) a.scale.y = ARM_S;
  // 팔: 어깨에서 앞발까지 한 덩어리로 매끈하게 (위는 조금 가늘고 아래로 갈수록 통통해져 동그란 앞발로 끝남)
  // 캐릭터 팔 통(반지름 ARM_R0)을 높이에 따라 ARM_TOP → ARM_BOT 반지름으로 키우고, 장갑 모양 손 대신 같은 굵기의 공을 끝에 붙여 이음매가 없게
  const armGeo = new Map();
  for (const a of [rig.shoulderR, rig.shoulderL]) for (const c of a.children) if (c.isMesh && (c.name === '팔' || c.name === '어깨')) armGeo.set(c.geometry, { name: c.name, side: Math.sign(a.position.x) || 1 });
  for (const [geo, { name, side }] of armGeo) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = name === '팔' ? THREE.MathUtils.clamp((ARM_Y0 - pos.getY(i)) / (ARM_Y0 - ARM_Y1), 0, 1) : 0;
      const t2 = t * t * (3 - 2 * t);
      const k = name === '팔' ? (ARM_TOP + (ARM_BOT - ARM_TOP) * t2) / ARM_R0 : CAP_R / CAP_R0;
      pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k);
      // 어깨 마감 위쪽 둥근 지붕을 낮게 눌러 깎음: 머리 밑에서 어깨가 혹처럼 솟지 않고 팔 바깥선이 그대로 머리 밑으로 이어지게
      if (name === '어깨' && pos.getY(i) > 0) pos.setY(i, pos.getY(i) * SHOULDER_FLAT);
      // 팔 통 맨 위 둘레를 어깨 관절 위까지 늘림: 팔 바깥 사선이 꺾이지 않고 그대로 머리 밑으로 들어감 (어깨 마감은 그 안에 숨음)
      if (name === '팔' && pos.getY(i) > ARM_Y0 - 0.001) pos.setY(i, ARM_EXT);
    }
    // 캐릭터 팔은 어깨 쪽 끝에서 외곽선이 흐려지게(noLine) 되어 있음. 늘린 윗부분의 바깥쪽(머리 밑까지 이어지는 선)은 이제 보이므로
    // 바깥쪽 반만 끝까지 같은 굵기로 (몸통에 붙은 안쪽은 그대로 흐리게 두어 몸 위에 선이 생기지 않게)
    if (name === '팔' && geo.attributes.noLine) {
      const NL = geo.attributes.noLine;
      let cx = 0, cn = 0, r = 0; // 바깥쪽 방향(side)은 팔이 붙은 어깨 쪽으로 정함: 팔 모양 가운데(cx)는 거의 0이라 부호로 판단하면 한쪽 팔이 뒤집힘
      for (let i = 0; i < pos.count; i++) if (pos.getY(i) > ARM_Y0 - 0.03) { cx += pos.getX(i); cn++; }
      cx /= cn || 1;
      for (let i = 0; i < pos.count; i++) if (pos.getY(i) > ARM_Y0 - 0.03) r = Math.max(r, Math.abs(pos.getX(i) - cx));
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) <= ARM_Y0 - 0.03) continue;
        const out = clamp01(((pos.getX(i) - cx) * side / (r || 1) + 0.2) / 0.6); // 바깥쪽 1 · 안쪽 0
        NL.setX(i, NL.getX(i) * (1 - smooth(out)));
      }
    }
    geo.computeVertexNormals();
  }
  // 발톱: 밑동은 통통하고 끝으로 갈수록 가늘어지며 앞쪽으로 살짝 휜 하얀 발톱 (끝은 아주 살짝 둥글게)
  const CLAW_L = 0.016, CLAW_R = 0.008;
  // 옆모습: 밑동은 통통하고 끝은 둥글게 뭉툭 (뾰족하지 않게)
  const clawPts = [];
  for (let i = 0; i <= 12; i++) { const u = i / 12; clawPts.push(new THREE.Vector2(CLAW_R * Math.pow(Math.max(0, 1 - u ** 1.6), 0.8), u * CLAW_L)); }
  const clawGeo = new THREE.LatheGeometry(clawPts, 16); // 밑동이 원점
  { const cp = clawGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) { const u = clamp01(cp.getY(i) / CLAW_L); cp.setZ(i, cp.getZ(i) + 0.0045 * u * u); } // z 쪽으로 휨 (붙일 때 z 를 몸통 쪽으로 돌림)
    clawGeo.computeVertexNormals(); }
  const clawM = mat(CLAW, 0.6);
  for (const h of [rig.handR, rig.handL]) {
    h.scale.y = 1 / ARM_S;
    const handMesh = h.children.find((c) => c.isMesh && c.name === '손');
    const furM = handMesh ? handMesh.material : mat(FUR);
    for (const c of h.children) if (c.isMesh && (c.name === '손' || c.name === '손목')) c.visible = false;
    const paw = mesh(new THREE.SphereGeometry(ARM_BOT, 24, 18), furM, h, '앞발');
    paw.scale.y = 1.15;
    paw.position.y = -0.004;
    paw.receiveShadow = false;
    h.userData.pawMesh = paw;
    // 몸통 쪽 방향 (앞발 공간): 손바닥이 몸통을 향함
    vroot.updateMatrixWorld(true);
    const inward = h.worldToLocal(rig.spine.getWorldPosition(new THREE.Vector3())).sub(h.worldToLocal(h.getWorldPosition(new THREE.Vector3())));
    inward.y = 0;
    inward.normalize();
    // 손바닥: 몸통 쪽(조금 아래)을 향한 털 없는 연한 살색 동그라미. 앞발 공보다 살짝 큰 껍질 조각이라 겉에 얹힘
    { const PALM_A = 0.62; // 동그라미 크기 (라디안)
      const pg = new THREE.SphereGeometry(ARM_BOT * 1.012, 28, 10, 0, PI * 2, 0, PALM_A);
      const pm = mesh(pg, palm, paw, '손바닥');
      const pd = inward.clone().add(new THREE.Vector3(0, -0.55, 0)).normalize();
      pd.y /= paw.scale.y; pd.normalize(); // 앞발 공은 위아래로 늘어나 있어서 그 안 방향으로
      pm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pd);
      pm.userData.noOutline = true;
      pm.receiveShadow = false; }
    // 발톱 셋: 앞발 끝 아래에 휘어진 하얀 발톱이 앞뒤로 나란히 톡톡 (대기 때 손등이 바깥, 손바닥이 몸 쪽)
    [-1, 0, 1].forEach((k) => {
      const dir = new THREE.Vector3(0, -0.9, 0.05 + k * 0.46).normalize(); // 손바닥이 몸 쪽이라 손끝(발톱)은 앞뒤로 나란히
      const claw = mesh(clawGeo, clawM, h, '발톱');
      claw.position.set(dir.x * ARM_BOT * 0.86, dir.y * ARM_BOT * 1.15 * 0.86 - 0.004, dir.z * ARM_BOT * 0.86);
      // 발톱이 손바닥(몸통) 쪽으로 휘게: 발톱의 휘는 방향(z)을 몸통 쪽으로 돌림
      const inw = inward.clone().addScaledVector(dir, -inward.dot(dir)).normalize();
      claw.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(dir, inw), dir, inw));
      claw.receiveShadow = false;
    });
  }
  const legMesh = vroot.getObjectByName('다리');
  const coat = legMesh ? legMesh.material : fur; // 몸 털 재질 (머리·귀·꼬리도 같은 색·결로)
  vroot.traverse((o) => { if (o.isMesh && o.name === '바지허리' && legMesh) o.material = legMesh.material; }); // 맨몸 속바지도 털색
  vroot.traverse((o) => { if (o.isMesh) o.receiveShadow = false; }); // 큰 머리 그림자가 몸통·팔에 얼룩처럼 지지 않게 (땅에는 그대로 그림자를 떨굼)
  const torso = rig.spine;
  const legs = [rig.hipR, rig.hipL]; // 0 = -x 쪽 (예전 곰과 같은 차례)
  const arms = [rig.shoulderR, rig.shoulderL];
  const elbows = [rig.elbowR, rig.elbowL];
  const wrists = [rig.handR, rig.handL];
  arms[0].userData.paw = rig.rightSocket;
  arms[1].userData.paw = rig.leftSocket;
  // 다리: 캐릭터 다리·발은 숨기고, 짧고 뭉툭한 곰 다리를 새로 만든다 (엉덩이 관절에 붙어 걸을 때 함께 흔들림)
  // 앞에서 보면 몸통 바깥쪽에서 나와 발로 좁아지고 안쪽은 곧게 (가운데 좁은 틈), 옆에서 보면 앞은 곧고 뒤는 비스듬. 밑은 평평하게 둥글린 발바닥
  for (const l of [rig.hipR, rig.hipL]) for (const c of l.children) if (c.isMesh) c.visible = false;
  for (const foot of [rig.footR, rig.footL]) foot.visible = false;
  hips.updateMatrixWorld(true);
  [rig.hipR, rig.hipL].forEach((_, side) => {
    const sx = side ? 1 : -1; // hipR 은 -x 쪽
    const leg = new THREE.SkinnedMesh(stumpGeo(sx, HIP), legMesh ? legMesh.material : fur);
    leg.name = '곰다리';
    leg.castShadow = true;
    leg.receiveShadow = false;
    leg.frustumCulled = false;
    hips.add(leg);
    // 발바닥: 털 없는 연한 살색 동그라미 하나 (발을 들면 보임)
    const fx = sx * (LEG.footIn + LEG.footOut) / 2, fz = (LEG.footFront + LEG.footBack) / 2;
    const sole = mesh(new THREE.CircleGeometry(0.0108, 28), palm, hips, '발바닥');
    sole.position.set(fx, -0.0005 - HIP, fz); // 다리 밑면(높이 0) 바로 아래: 위로 올리면 다리 속에 묻혀 안 보임
    sole.rotation.x = PI / 2;
    sole.scale.set(1.05, 1, 1);
    sole.userData.noOutline = true;
    // 발톱 셋: 발끝 앞쪽 아래에서 앞으로 나와 아래로 살짝 휜 하얀 발톱 (앞발 발톱과 같은 모양)
    [-1, 0, 1].forEach((k) => {
      const claw = mesh(clawGeo, clawM, hips, '발톱');
      claw.scale.setScalar(0.8);
      claw.position.set(fx + k * 0.0095, 0.0085 - HIP, LEG.footFront - 0.008 - Math.abs(k) * 0.003);
      const dir = new THREE.Vector3(k * 0.2, -0.12, 1).normalize(), down = new THREE.Vector3(0, -1, 0);
      down.addScaledVector(dir, -down.dot(dir)).normalize();
      claw.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(dir, down), dir, down));
      claw.receiveShadow = false;
    });
    // 다리가 도는 중심: 캐릭터 엉덩이 관절(몸통 속 높은 곳) 대신 몸통 밑 높이(LEG_PIVOT). 가만히 있을 땐 모양이 같고,
    // 걸을 때 몸통 속에 숨은 다리 윗부분이 거의 움직이지 않아 몸통 밖으로 삐져나오지 않는다. 동작은 이 중심을 돌린다 (legs)
    // 뼈 둘: 엉덩이에 붙어 가만히 있는 뼈(base) · 그 안에서 도는 뼈(pivot). 다리는 높이에 따라 두 뼈를 섞어 따르고, 발바닥 젤리는 도는 뼈에 붙음
    const base = new THREE.Bone();
    base.name = '다리뿌리뼈';
    base.position.set(fx, LEG_PIVOT - HIP, fz);
    hips.add(base);
    const pivot = new THREE.Bone();
    pivot.name = '다리중심';
    base.add(pivot);
    hips.updateMatrixWorld(true);
    leg.bind(new THREE.Skeleton([base, pivot]));
    for (const o of hips.children.filter((c) => (c.name === '발바닥' || c.name === '발톱') && Math.sign(c.position.x) === sx)) pivot.attach(o);
    legs[side] = pivot;
  });
  // 꼬리: 엉덩이 뒤에 짧고 동그랗게 톡 나온 꼬리. 밑동은 넓게 퍼지며 몸통 속으로 스며들어 떨어져 보이지 않고,
  // 밑동 쪽은 외곽선도 없애 몸통과 꼬리 사이에 금이 생기지 않게
  const TAIL_L = 0.033, TAIL_R = 0.021, tailPts = [];
  for (let i = 0; i <= 20; i++) {
    const y = (i / 20) * TAIL_L, u = y / TAIL_L, yc = TAIL_L - TAIL_R;
    const dome = y <= yc ? TAIL_R : Math.sqrt(Math.max(0, TAIL_R * TAIL_R - (y - yc) ** 2));
    const flare = u < 0.3 ? TAIL_R + 0.004 * (1 - u / 0.3) ** 2 : 0; // 밑동이 몸통 쪽으로 넓게 퍼짐
    tailPts.push(new THREE.Vector2(Math.max(dome, flare), y));
  }
  tailPts[tailPts.length - 1].x = 0;
  const tailGeo = new THREE.LatheGeometry(tailPts, 24);
  { const tp = tailGeo.attributes.position, nl = new Float32Array(tp.count);
    for (let i = 0; i < tp.count; i++) nl[i] = 1 - smooth(clamp01((tp.getY(i) - 0.002) / 0.006));
    tailGeo.setAttribute('noLine', new THREE.BufferAttribute(nl, 1)); }
  const tail = mesh(tailGeo, coat, rig.pelvis, '꼬리');
  // 엉덩이 뒤가 거의 곧게 선 높이에, 그 겉면과 수직(거의 곧장 뒤)으로 꽂음: 비스듬히 꽂으면 밑동 아래쪽이 몸통 밖으로 드러나 혹이 두 개처럼 보임
  tail.position.set(0, -0.0235, -0.1115); // 밑동은 엉덩이 겉에서 조금 안, 동그란 공 부분만 뒤로 나옴
  tail.rotation.x = -PI / 2 - 0.1; // 곧장 뒤로 (겉면이 살짝 아래를 향해 조금 숙임)

  // 머리: 몸보다 넓고 동그랗게, 목 없이 몸에 얹힘. neck 에서 돈다
  const HS = HEAD_K * HEAD_SMALL / BODY_K; // 몸통 공간에서 본 머리 배율
  const HEAD_BOT = SHOULDER.y * BODY_H - TORSO_CUT + 0.005 + 0.118 * 0.95 * (HEAD_K - HEAD_K / BODY_K) - 0.034; // 머리 아래쪽 높이: 머리를 줄여도 몸통에 얹히는 자리는 그대로
  const HEAD_LIFT = 0.118 * 0.95 * (HEAD_K / BODY_K - HS); // 머리를 줄인 만큼 내려앉지 않게 다시 올림 (1이면 머리 가운데 높이가 예전 그대로)
  const NECK_REST = new THREE.Vector3(0, HEAD_BOT + HEAD_LIFT + HEAD_RAISE + (0.118 * 0.95 - 0.1) * HS, HEAD_FWD); // 곰 머리 아래쪽이 어깨 높이까지 내려와 목이 없고, 머리 바로 밑에서 팔이 이어짐
  const neck = new THREE.Group();
  neck.position.copy(NECK_REST);
  neck.scale.setScalar(HS); // 몸을 줄인 만큼 머리는 다시 키우고, HEAD_SMALL 만큼만 작게
  torso.add(neck);
  const head = new THREE.Group();
  head.position.y = 0.1;
  neck.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.118, 36, 26), coat, head, '머리');
  skull.scale.set(1.12, 0.95, 0.97);
  // 귀: 크고 동그랗게, 머리 위 양옆
  const ears = [-1, 1].map((s) => {
    const e = new THREE.Group();
    e.position.set(s * 0.088, 0.074, -0.012);
    e.rotation.z = -s * 0.5;
    head.add(e);
    const ear = mesh(new THREE.SphereGeometry(0.04, 16, 12), coat, e, '귀');
    ear.scale.set(1, 1, 0.6);
    const inner = mesh(new THREE.CircleGeometry(0.024, 16), mat(PINK, 0.8), e, '무늬');
    inner.position.z = 0.0242;
    inner.castShadow = false;
    return e;
  });
  // 주둥이 (크림색 타원) · 작고 까만 코
  const snout = mesh(new THREE.SphereGeometry(0.037, 24, 16), cream, head, '주둥이');
  snout.scale.set(1.35, 0.9, 0.7);
  snout.position.set(0, -0.045, 0.097);
  const nose = mesh(new THREE.SphereGeometry(0.0135, 16, 12), mat('#3a2418', 0.4), head, '코');
  nose.scale.set(1.4, 0.9, 1);
  nose.position.set(0, -0.034, 0.12);
  nose.userData.noOutline = true; // 코는 진한 색이라 선이 필요 없음: 윤곽선 껍질이 주둥이 위로 비어져 나와 코 위에 가는 띠가 떠 보였음

  // 얼굴 그림: 눈·눈썹·볼·눈물은 머리 껍질에, 입은 주둥이 껍질에. 얼굴 상태(F)가 바뀔 때만 다시 그림
  const FW = 1.7, FH = 1.4; // 머리 껍질이 덮는 가로·세로 (라디안)
  const face = liveCanvas(512, Math.round((512 * FH) / FW));
  shell(skull, 0.1185, face.tex, FW, FH, 0.05);
  const MW = 2.0, MH = 1.5;
  const mouth = liveCanvas(256, Math.round((256 * MH) / MW));
  shell(snout, 0.0375, mouth.tex, MW, MH, -0.25);
  const FACE0 = { blink: 0, wide: 0, lx: 0, ly: 0, eyes: 'dot', spin: 0, tilt: -0.12, lift: 0, blush: 0.85, red: 0, tears: 0, mouth: 'pout', open: 0 };
  const F = { ...FACE0 };
  let faceKey = '';
  let faceAt = -1e9; // 마지막으로 얼굴을 그린 때 (ms)
  function drawFace() {
    const q = (v, n = 20) => Math.round(v * n) / n;
    const key = [q(F.blink), q(F.wide), q(F.lx, 4), q(F.ly, 4), F.eyes, F.eyes === 'swirl' ? q(F.spin % (PI * 2), 3) : 0, q(F.tilt), q(F.lift, 50), q(F.blush, 10), q(F.red, 10), q(F.tears % 1, 8), F.tears > 0 ? 1 : 0, F.mouth, q(F.open)].join();
    if (key === faceKey) return;
    // 표정이 움직이는 동안 바뀔 때마다 그리면 512px 그림을 거의 매 장면 그려 그래픽 장치에 다시 올린다: 초당 15번까지만 (그 사이 바뀐 것은 다음 차례에 그림)
    const now = performance.now();
    if (faceKey && now - faceAt < 66) return;
    faceAt = now;
    faceKey = key;
    // ── 머리 껍질 ──
    const { cx, cv } = face;
    const W = cv.width, H = cv.height;
    const at = (ax, ay) => [(ax / FW + 0.5) * W, (0.5 - ay / FH) * H]; // 각도(라디안) → 그림 자리
    cx.clearRect(0, 0, W, H);
    face.tex.needsUpdate = true;
    cx.lineCap = 'round'; cx.lineJoin = 'round';
    if (F.red > 0) { // 떼쓸 때 얼굴이 빨개짐
      const [ox, oy] = at(0, -0.1);
      const gr = cx.createRadialGradient(ox, oy, 10, ox, oy, W * 0.42);
      gr.addColorStop(0, `rgba(255, 70, 60, ${0.45 * F.red})`);
      gr.addColorStop(1, 'rgba(255, 70, 60, 0)');
      cx.fillStyle = gr; cx.fillRect(0, 0, W, H);
    }
    const blush = Math.max(F.blush, F.red);
    if (blush > 0) {
      cx.fillStyle = `rgba(255, 130, 140, ${0.35 * blush})`; // 은은한 볼터치
      for (const s of [-1, 1]) { const [bx, by] = at(s * 0.55, -0.27); /* 눈 아래 바깥쪽 볼 (눈과 겹치지 않게) */ cx.beginPath(); cx.ellipse(bx, by, 37, 25, 0, 0, PI * 2); cx.fill(); }
    }
    const R = 40 * (1 + F.wide * 0.25); // 크고 동그란 눈 (멀찍이 떨어져 조금 아래)
    cx.fillStyle = cx.strokeStyle = INK;
    for (const s of [-1, 1]) {
      const [ex, ey] = at(s * 0.4, -0.04);
      const px = ex + F.lx * 9, py = ey - F.ly * 9;
      if (F.eyes === 'glare') { // 찌푸린 눈 (화남): 동그란 눈 위를 안쪽이 내려간 비스듬한 눈꺼풀이 덮음
        const ry = R * 1.15;
        const inX = px - s * R * 1.3, outX = px + s * R * 1.3; // 안쪽(얼굴 가운데 쪽) · 바깥쪽
        const inY = py + ry * 0.05, outY = py - ry * 0.55; // 안쪽 눈꺼풀이 더 내려옴
        cx.save();
        cx.beginPath(); cx.moveTo(inX, inY); cx.lineTo(outX, outY); cx.lineTo(outX, py + ry * 2); cx.lineTo(inX, py + ry * 2); cx.closePath();
        cx.clip();
        cx.beginPath(); cx.ellipse(px, py + ry * 0.1, R, ry * 0.9, 0, 0, PI * 2); cx.fill();
        cx.fillStyle = '#fff';
        cx.beginPath(); cx.arc(px + s * R * 0.25, py + ry * 0.3, R * 0.22, 0, PI * 2); cx.fill(); // 작은 눈빛
        cx.fillStyle = INK;
        cx.restore();
        cx.lineWidth = 10; cx.lineCap = 'round'; // 눈꺼풀 선
        cx.beginPath(); cx.moveTo(px - s * R * 1.05, lerp(inY, outY, (1.3 - 1.05) / 2.6)); cx.lineTo(px + s * R * 1.0, lerp(inY, outY, (1.3 + 1.0) / 2.6)); cx.stroke();
      } else if (F.eyes === 'dot') {
        const ry = R * 1.15 * (1 - F.blink * 0.9);
        if (ry < 10) { // 감은 눈: 아래로 휜 선
          cx.lineWidth = 8;
          cx.beginPath(); cx.moveTo(px - R, py); cx.quadraticCurveTo(px, py + 10, px + R, py); cx.stroke();
        } else {
          cx.beginPath(); cx.ellipse(px, py, R, ry, 0, 0, PI * 2); cx.fill();
          if (F.blink < 0.5) {
            cx.fillStyle = '#fff';
            cx.beginPath(); cx.arc(px + R * 0.32, py - ry * 0.38, R * 0.34, 0, PI * 2); cx.fill();
            cx.beginPath(); cx.arc(px - R * 0.3, py + ry * 0.35, R * 0.16, 0, PI * 2); cx.fill();
            cx.fillStyle = INK;
          }
        }
      } else if (F.eyes === 'sleep') { // 쿨쿨: 위로 볼록한 초승달 선
        cx.lineWidth = 8;
        cx.beginPath(); cx.moveTo(px - R, py); cx.quadraticCurveTo(px, py + 14, px + R, py); cx.stroke();
      } else if (F.eyes === 'squeeze') { // > < 꽉 감음 (울기·아야)
        cx.lineWidth = 8;
        cx.beginPath(); cx.moveTo(px + s * R, py - R * 0.7); cx.lineTo(px - s * R * 0.7, py); cx.lineTo(px + s * R, py + R * 0.7); cx.stroke();
      } else if (F.eyes === 'swirl') { // 빙글빙글 소용돌이
        cx.lineWidth = 6;
        cx.beginPath();
        for (let a = 0; a <= PI * 4; a += 0.2) {
          const r = (a / (PI * 4)) * R * 1.3, b = a * s + F.spin * s;
          cx.lineTo(px + Math.cos(b) * r, py + Math.sin(b) * r);
        }
        cx.stroke();
      } else { // X 눈
        cx.lineWidth = 9;
        const k = R * 0.85;
        cx.beginPath(); cx.moveTo(px - k, py - k); cx.lineTo(px + k, py + k); cx.moveTo(px + k, py - k); cx.lineTo(px - k, py + k); cx.stroke();
      }
      // 눈썹: tilt 가 + 면 안쪽이 내려가 화남, - 면 안쪽이 올라가 울상
      const [bx, by] = at(s * 0.4, 0.22 + F.lift);
      cx.save();
      cx.translate(bx, by);
      cx.rotate(-s * F.tilt);
      cx.lineWidth = 10;
      cx.beginPath(); cx.moveTo(-15, 0); cx.lineTo(15, 0); cx.stroke(); // 짧은 눈썹
      cx.restore();
      // 눈물: 눈 아래에서 볼을 타고 흐르는 물방울 (tears 가 커지는 만큼 굴러 내려감)
      if (F.tears > 0) {
        cx.fillStyle = 'rgba(120, 200, 255, 0.95)';
        for (let i = 0; i < 2; i++) {
          const u = (F.tears + i * 0.5) % 1;
          const tx = ex + s * (R * 0.9 + u * 8), ty = ey + R * 0.8 + u * 90;
          cx.beginPath(); cx.moveTo(tx, ty - 14); cx.quadraticCurveTo(tx + 11, ty + 4, tx, ty + 9); cx.quadraticCurveTo(tx - 11, ty + 4, tx, ty - 14); cx.fill();
        }
        cx.fillStyle = INK;
      }
    }
    // ── 주둥이 껍질: 입 ──
    const m = mouth.cx, MWp = mouth.cv.width, MHp = mouth.cv.height;
    m.clearRect(0, 0, MWp, MHp);
    mouth.tex.needsUpdate = true;
    m.lineCap = 'round'; m.lineJoin = 'round';
    m.fillStyle = m.strokeStyle = INK;
    const mx = MWp / 2, my = MHp * 0.5, Mw = MWp * 0.2;
    m.lineWidth = 7;
    m.beginPath(); m.moveTo(mx, my - MHp * 0.22); m.lineTo(mx, my - 4); m.stroke(); // 코에서 내려오는 줄
    m.beginPath();
    const open = (fill, w2, h2, tongue = true) => {
      m.ellipse(mx, my + h2 * 0.6, w2, h2, 0, 0, PI * 2);
      m.fillStyle = fill; m.fill(); m.fillStyle = INK; m.lineWidth = 6; m.stroke();
      if (tongue) {
        m.save(); m.clip();
        m.fillStyle = '#ff7b8a';
        m.beginPath(); m.ellipse(mx, my + h2 * 1.4, w2 * 0.65, h2 * 0.55, 0, 0, PI * 2); m.fill();
        m.restore();
      }
    };
    if (F.mouth === 'smile') { // ω 웃음
      m.moveTo(mx - Mw, my - 2); m.quadraticCurveTo(mx - Mw / 2, my + 16, mx, my - 4); m.quadraticCurveTo(mx + Mw / 2, my + 16, mx + Mw, my - 2); m.stroke();
    } else if (F.mouth === 'pout') { // 삐죽 (뚱)
      m.moveTo(mx - Mw * 0.7, my + 10); m.quadraticCurveTo(mx, my - 6, mx + Mw * 0.7, my + 10); m.stroke();
    } else if (F.mouth === 'o') { // 헉 / 하품
      open('#5a1e22', 10 + F.open * 12, 10 + F.open * 16, F.open > 0.4);
    } else if (F.mouth === 'grr') { // 화남: 이빨 없이 뾰로통 ∩ 입 (세게 화낼수록 살짝 벌어져 혀가 보임)
      const ww = Mw * 0.75, hh = 12 + F.open * 16, by = my + 18 + hh * 0.7;
      if (F.open < 0.25) { m.moveTo(mx - ww, by); m.quadraticCurveTo(mx, by - hh * 1.6, mx + ww, by); m.stroke(); }
      else {
        m.moveTo(mx - ww, by); m.bezierCurveTo(mx - ww * 0.8, by - hh * 1.3, mx + ww * 0.8, by - hh * 1.3, mx + ww, by);
        m.quadraticCurveTo(mx, by + hh * 0.15, mx - ww, by); m.closePath();
        m.fillStyle = '#5a1e22'; m.fill();
        m.save(); m.clip(); m.fillStyle = '#ff7b8a'; m.beginPath(); m.ellipse(mx, by + hh * 0.05, ww * 0.55, hh * 0.4, 0, 0, PI * 2); m.fill(); m.restore();
        m.beginPath(); m.moveTo(mx - ww, by); m.bezierCurveTo(mx - ww * 0.8, by - hh * 1.3, mx + ww * 0.8, by - hh * 1.3, mx + ww, by);
        m.quadraticCurveTo(mx, by + hh * 0.15, mx - ww, by); m.closePath();
        m.fillStyle = INK; m.lineWidth = 6; m.stroke();
      }
    } else if (F.mouth === 'wail') { // 으앙! 크게 벌리고 우는 입 (아래로 처진 네모꼴)
      open('#5a1e22', Mw * 0.85 + F.open * 8, 14 + F.open * 18);
    } else if (F.mouth === 'chew') { // 냠냠 (open 0~1 로 오물오물)
      open('#5a1e22', 12, 5 + F.open * 9, false);
    } else if (F.mouth === 'wavy') { // 어질어질 물결
      for (let i = 0; i <= 16; i++) m.lineTo(mx - Mw + (Mw * 2 * i) / 16, my + 8 + Math.sin((i / 16) * PI * 3) * 6);
      m.stroke();
    } else if (F.mouth === 'ouch') { // 아야 지그재그
      for (let i = 0; i <= 6; i++) m.lineTo(mx - Mw + (Mw * 2 * i) / 6, my + 8 + (i % 2 ? -7 : 7));
      m.stroke();
    }
  }

  // ── 꿀단지 ── (아래가 불룩한 항아리 + 노란 꿀이 흘러내린 입구 + 이름표)
  const pot = new THREE.Group();
  root.add(pot);
  const honeyM = mat(HONEY, 0.25);
  buildPot(pot, potStyle, honeyM);
  // 꿀 던지기에 쓰는 꿀 덩어리 · 땅에 고이는 꿀 웅덩이
  const glob = makeHoneyGlob(0.022, honeyM);
  root.add(glob);
  // 앞발에 묻은 꿀: 앞발 끝을 감싼 꿀 막 + 군데군데 맺힌 방울 (앞발을 따라 움직임) · 아래로 늘어지다 똑 떨어지는 꿀 줄기
  const pawHoney = wrists.map((h) => {
    const pm = h.userData.pawMesh, coat = new THREE.Group();
    pm.add(coat);
    const cap = mesh(new THREE.SphereGeometry(ARM_BOT * 1.045, 24, 12, 0, PI * 2, PI * 0.5, PI * 0.5), honeyM, coat, '꿀');
    cap.material = honeyM; cap.userData.noOutline = true;
    [[0.4, 0.62], [1.9, 0.55], [3.3, 0.66], [4.7, 0.58]].forEach(([a, th]) => { // 꿀 막 가장자리에 맺힌 방울 (가장자리가 울퉁불퉁 흘러내린 듯)
      const b = mesh(new THREE.SphereGeometry(ARM_BOT * 0.2, 10, 8), honeyM, coat, '꿀'); b.userData.noOutline = true;
      b.position.set(Math.sin(a) * Math.sin(PI * th) * ARM_BOT * 1.03, Math.cos(PI * th) * ARM_BOT * 1.03, Math.cos(a) * Math.sin(PI * th) * ARM_BOT * 1.03);
      b.scale.set(1, 1.5, 1);
    });
    coat.visible = false;
    const strand = mesh(new THREE.CapsuleGeometry(1, 1, 4, 10), honeyM, root, '꿀'); // 늘어지는 꿀 (크기는 매 장면 맞춤)
    const drop = mesh(new THREE.SphereGeometry(1, 12, 10), honeyM, root, '꿀'); // 떨어지는 방울
    strand.visible = drop.visible = false;
    return { pm, coat, strand, drop };
  });
  const puddle = makeHoneyPuddle(0.1);
  puddle.position.y = 0.002;
  puddle.renderOrder = 1;
  root.add(puddle);

  // ── 효과 ── 화남 표시 · 어질 별 · 쿨쿨 Z · 충격 고리
  const mark = angerMark();
  mark.position.set(0.08, 0.1, 0.035); // 이마 오른쪽 위에 붙여 (머리 공간: 반지름 약 0.12)
  head.add(mark);
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = PI / 2 + (i * PI) / 5, r = i % 2 ? 0.006 : 0.014; starShape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.003, bevelEnabled: false }).translate(0, 0, -0.0015);
  const stars = new THREE.Group();
  stars.position.y = 0.14;
  head.add(stars);
  const starList = [0, 1, 2].map(() => mesh(starGeo, mat('#ffd23f', 0.4), stars, '별'));
  const zs = [0, 1, 2].map(() => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex(), transparent: true, depthWrite: false }));
    s.renderOrder = 2;
    root.add(s);
    return s;
  });
  const ringM = new THREE.MeshBasicMaterial({ color: '#fff7d6', transparent: true, depthWrite: false });
  const ring = mesh(new THREE.RingGeometry(0.85, 1, 48).rotateX(-PI / 2).translate(0, 0.003, 0), ringM, root, '고리');
  ring.castShadow = false;
  // 앞발 휘두를 때 남는 발톱 자국: 몸 앞에 휜 줄 셋 (가운데가 굵고 끝이 뾰족). 앞발이 지나가는 쪽으로 그어지며 나타났다 사라짐
  // 줄마다 바깥 주황 빛(glow) + 안쪽 흰 줄. 꼭짓점이 그어지는 순서대로 놓여 drawRange 로 앞에서부터 그림
  const CLAW_SEG = 24;
  const clawFx = new THREE.Group();
  root.add(clawFx);
  const clawFxM = [new THREE.MeshBasicMaterial({ color: '#ff9b3d', transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    new THREE.MeshBasicMaterial({ color: '#fffdf2', transparent: true, depthWrite: false, side: THREE.DoubleSide })];
  const clawLines = [];
  for (let i = 0; i < 3; i++) {
    for (const [mi, wk] of [[0, 2.2], [1, 1]]) {
      const pos = [], idx = [];
      for (let k = 0; k <= CLAW_SEG; k++) {
        const u = k / CLAW_SEG;
        // 오른쪽 위(+x) → 왼쪽 아래(-x) 로 휘어 내려옴. 가운데가 앞으로 불룩
        const x = 0.17 - 0.34 * u, y = 0.37 - 0.2 * u + (i - 1) * 0.045 - Math.sin(u * PI) * 0.03, z = 0.2 + Math.sin(u * PI) * 0.05;
        const dx = -0.34, dy = -0.2 - Math.cos(u * PI) * PI * 0.03, dl = Math.hypot(dx, dy);
        const w = 0.006 * wk * Math.pow(Math.sin(u * PI), 0.8) * (i === 1 ? 1.25 : 1); // 가운데 줄이 조금 굵게
        const nx = -dy / dl * w, ny = dx / dl * w;
        pos.push(x + nx, y + ny, z, x - nx, y - ny, z);
        if (k) { const a = 2 * k - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      const ln = new THREE.Mesh(geo, clawFxM[mi]);
      ln.name = '발톱자국';
      ln.renderOrder = 3 + mi;
      ln.castShadow = false;
      clawFx.add(ln);
      clawLines.push(ln);
    }
  }
  clawFx.visible = false;
  // 깨어날 때 퍼지는 파동: 고리 셋이 차례로 넓게 번짐
  const waveM = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  const waveRings = waveM.map((m) => { const w = mesh(new THREE.RingGeometry(0.72, 1, 64).rotateX(-PI / 2).translate(0, 0.004, 0), m, root, '파동'); w.castShadow = false; w.visible = false; return w; });

  const hugM = new THREE.Matrix4(), hugS = new THREE.Vector3();
  const hugOff = new THREE.Matrix4().makeTranslation(0, -0.03, 0.122); // 안은 꿀단지 자리 (몸통 기준 · 바닥이 배 앞 아래쪽)
  const BALL_N = 72;
  const ball = { dy: 0, dz: 0, r: SPIN_Y, sup: new Float32Array(BALL_N).fill(SPIN_Y), k: 0 }; // 웅크린 공: 가운데 맞춤(spin 기준) · 반지름 (measureBall 이 잼)
  // 웅크린 자세를 실제로 만들어 꼭짓점을 재고, 공 가운데와 반지름을 정함 (몸·머리 비율을 바꿔도 굴러갈 때 땅에 박히지 않게)
  function measureBall() {
    P.reset();
    P.curl(1);
    g.updateMatrixWorld(true);
    const inv = spin.matrixWorld.clone().invert(), v = new THREE.Vector3(), pts = [];
    spin.traverse((o) => {
      if (!o.isMesh || o.userData.isOutline || o.userData.noOutline) return;
      for (let p = o; p && p !== spin; p = p.parent) if (!p.visible) return;
      const pos = o.geometry.attributes.position, step = Math.max(1, (pos.count / 300) | 0);
      for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i);
        if (o.isSkinnedMesh) o.applyBoneTransform(i, v);
        v.applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        pts.push(v.y, v.z);
      }
    });
    let y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < pts.length; i += 2) { y0 = Math.min(y0, pts[i]); y1 = Math.max(y1, pts[i]); z0 = Math.min(z0, pts[i + 1]); z1 = Math.max(z1, pts[i + 1]); }
    const cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    let r = 0;
    for (let i = 0; i < pts.length; i += 2) r = Math.max(r, Math.hypot(pts[i] - cy, pts[i + 1] - cz));
    // 이미 맞춘 값 위에서 잰 것이라 더해 줌 (처음엔 0)
    ball.dy -= cy; ball.dz -= cz; ball.r = r + 0.004; // 윤곽선 두께만큼 살짝 더 띄움
    // 굴린 각도마다 가장 낮은 점까지의 거리: 공이 완전히 둥글지 않아 굴러갈 때 뜨거나 박히지 않게
    for (let j = 0; j < BALL_N; j++) {
      const an = (j / BALL_N) * PI * 2, ca = Math.cos(an), sa = Math.sin(an);
      let lo = 0;
      for (let i = 0; i < pts.length; i += 2) lo = Math.min(lo, (pts[i] - cy) * ca - (pts[i + 1] - cz) * sa);
      ball.sup[j] = -lo + 0.004;
    }
  }
  const P = {
    g, root, spin, hips, torso, neck, head, legs, arms, elbows, wrists, ears, pot, glob, puddle, mark, stars, ring, HIP, SPIN_Y,
    game: false, // 게임에서는 걷기·구르기가 제자리 (자리는 보스가 옮김) · 꿀 던지기의 날아가는 꿀·웅덩이는 보스가 땅에 따로 그림
    wakeR: 0.55, // 깨어날 때 파동 크기 (시안 단위): 게임에서는 밀어내는 거리(m) ÷ 몸 배율
    slamR: 0.56, // 엉덩방아 충격 고리 크기 (시안 단위): 게임에서는 실제 닿는 거리(m) ÷ 몸 배율
    reset() {
      ball.k = 0;
      for (const o of [root, spin, hips, torso, head]) { o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); }
      neck.rotation.set(0, 0, 0);
      root.position.set(0, 0, 0);
      spin.position.set(0, SPIN_Y, 0);
      hips.position.set(0, HIP - SPIN_Y, 0);
      torso.position.copy(torso.userData.rest);
      neck.position.copy(NECK_REST);
      head.position.set(0, 0.1, 0);
      legs.forEach((l) => { l.rotation.set(0, 0, 0); l.position.set(0, 0, 0); });
      arms.forEach((a, i) => a.rotation.set(0, 0, (i ? -1 : 1) * -0.55)); // 옆으로 벌려 어깨가 비스듬히 내려옴
      elbows.forEach((e) => e.rotation.set(-0.1, 0, 0)); // 팔꿈치는 거의 펴서 짧은 팔이 몸 옆에 동그랗게 내려옴
      wrists.forEach((w) => w.rotation.set(0, 0, 0));
      ears.forEach((e, i) => e.rotation.set(0, 0, (i ? -1 : 1) * 0.35));
      Object.assign(F, FACE0);
      P.potGround(0.16);
      glob.visible = false;
      pawHoney.forEach((h) => { h.coat.visible = h.strand.visible = h.drop.visible = false; });
      puddle.visible = false;
      mark.visible = false;
      stars.visible = false;
      zs.forEach((z) => (z.visible = false));
      ring.visible = false;
      waveRings.forEach((w) => (w.visible = false));
      clawFx.visible = false;
    },
    // ── 얼굴 ──
    blink(k) { F.blink = k; },
    wide(k) { F.wide = k; },
    look(x, y = 0) { F.lx = x; F.ly = y; },
    eyes(m) { F.eyes = m; }, // dot 점 눈 · glare 찌푸린 눈 · sleep 쿨쿨 · squeeze >< · swirl 소용돌이
    glare() { if (F.eyes === 'dot') F.eyes = 'glare'; }, // 지금 동그란 눈이면 찌푸린 눈으로 (감은 눈·소용돌이 등은 그대로)
    spiral(a) { F.spin = a; },
    brow(tilt, lift = 0) { F.tilt = tilt; F.lift = lift; }, // tilt + 화남 · - 울상
    blush(k) { F.blush = k; },
    red(k) { F.red = k; },
    tears(u) { F.tears = u; }, // 0 이면 없음, 커지는 만큼 흘러내림
    mouth(type, open = 0) { F.mouth = type; F.open = open; }, // smile ω · pout 삐죽 · o 헉/하품 · grr 화남(뾰로통) · wail 으앙 · chew 냠냠 · wavy 어질 · ouch 아야
    drawFace,
    angry(u, t) { mark.visible = u >= 0; mark.scale.setScalar(0.06 * angerPulse(u, t)); },
    // ── 몸 ──
    // 앉기 (k 0~1): 엉덩이를 땅에 대고 다리를 앞으로 쭉
    sit(k) {
      hips.position.y = lerp(HIP, 0.075, k) - SPIN_Y;
      legs.forEach((l) => { l.rotation.x -= k * 1.45; l.position.z += k * SIT_FWD; l.position.y += k * SIT_UP; }); // 다리를 배 앞으로 빼서 앉았을 때 발이 몸통에 가려지지 않게
      torso.rotation.x -= k * 0.12;
    },
    // 웅크려 공처럼 (k 0~1): 머리를 숙이고 팔다리를 모음 → spin 으로 굴림
    curl(k) {
      neck.rotation.x += k * 0.75;
      torso.rotation.x += k * 0.55;
      hips.position.y = lerp(hips.position.y, 0.05 - SPIN_Y, k) + k * ball.dy;
      hips.position.z += k * ball.dz; // 웅크린 몸의 가운데를 구르는 중심(spin)에 맞춤: 큰 머리가 땅을 파고들지 않게
      spin.position.y = lerp(spin.position.y, ball.r, k); // 공 반지름만큼 띄워 바닥에 닿게
      ball.k = k;
      legs.forEach((l) => (l.rotation.x -= k * 1.9));
      arms.forEach((a) => { a.rotation.x -= k * 1.2; a.rotation.z *= 1 + k * 0.5; }); // 모으면 앞발이 큰 머리 속에 묻혀서 오히려 옆으로 더 벌려 공 옆에 앞발이 보이게
      ears.forEach((e) => (e.rotation.x += k * 0.4));
    },
    roll(a) { // 굴린 각도에 맞춰 공 높이도 맞춤 (웅크린 만큼만)
      spin.rotation.x = a;
      const f = ((a / (PI * 2)) % 1 + 1) % 1 * BALL_N, j = Math.floor(f) % BALL_N, h = lerp(ball.sup[j], ball.sup[(j + 1) % BALL_N], f - Math.floor(f));
      spin.position.y += ball.k * (h - ball.r);
    },
    // 꿀단지 자리: 땅 (앞쪽 거리 z) · 안기 (배 앞) · 한 손에 들기 · 숨김
    potGround(z = 0.16, x = 0) { pot.visible = true; pot.position.set(x, 0, z); pot.rotation.set(0, 0, 0); pot.scale.setScalar(1); },
    potHug() { // 배 앞에 꼭 안음 (팔로 감싸기는 동작에서)
      pot.visible = true;
      g.updateMatrixWorld(true);
      // 몸통 기준 자리 → root 기준 (방향도 몸통을 따라 기울고 구름)
      hugM.copy(root.matrixWorld).invert().multiply(torso.matrixWorld).multiply(hugOff);
      hugM.decompose(pot.position, pot.quaternion, hugS);
      pot.scale.setScalar(1);
    },
    potHide() { pot.visible = false; },
    // 앞발 하나(i: 0 왼쪽 · 1 오른쪽) 자리에 물건(o)을 둠
    toPaw(o, i, dy = 0) {
      g.updateMatrixWorld(true);
      const v = new THREE.Vector3();
      arms[i].userData.paw.getWorldPosition(v);
      root.worldToLocal(v);
      o.position.set(v.x, v.y + dy, v.z);
    },
    // 앞발 i 에 꿀이 묻음 (k 0~1 묻은 양) · 아래로 늘어지다 똑 떨어짐 (t 는 늘어지는 박자)
    honeyPaw(i, k, t) {
      const h = pawHoney[i];
      h.coat.visible = k > 0.02;
      if (!h.coat.visible) { h.strand.visible = h.drop.visible = false; return; }
      h.coat.scale.setScalar(0.85 + 0.15 * k);
      g.updateMatrixWorld(true);
      const c = h.pm.getWorldPosition(new THREE.Vector3()), ws = h.pm.getWorldScale(new THREE.Vector3()), rs = root.getWorldScale(new THREE.Vector3());
      const r = (ARM_BOT * ws.x) / rs.x; // 앞발 반지름 (root 단위)
      root.worldToLocal(c);
      const f = (t % 1), len = r * (0.15 + 1.1 * smooth(clamp01(f / 0.8))) * k, w = r * 0.2 * (0.6 + 0.4 * k);
      h.strand.visible = f < 0.8; // 늘어지는 줄기 (위가 앞발 아래쪽에 붙음)
      h.strand.scale.set(w, len / 2, w);
      h.strand.position.set(c.x, c.y - r * 0.92 - len / 2, c.z);
      h.drop.visible = f >= 0.8 && f < 0.98; // 똑 떨어진 방울
      const fall = (f - 0.8) / 0.18;
      h.drop.scale.set(w * 1.3, w * 1.6, w * 1.3);
      h.drop.position.set(c.x, c.y - r * 0.92 - r * 1.25 * k - fall * fall * r * 4, c.z);
    },
    starsSpin(t) {
      stars.visible = true;
      starList.forEach((s, i) => { const a = t * 4 + (i * PI * 2) / 3; s.position.set(Math.cos(a) * 0.08, Math.sin(a * 2) * 0.006, Math.sin(a) * 0.06); s.rotation.y = t * 6; });
    },
    snore(t) { // Z 가 하나씩 머리 위로 떠오르며 커졌다 사라짐
      zs.forEach((z, i) => {
        const u = (t * 0.45 + i / 3) % 1;
        z.visible = true;
        z.position.set(0.09 + u * 0.06, 0.47 + u * 0.12, 0.02);
        z.scale.setScalar(0.025 + u * 0.03);
        z.material.opacity = Math.min(1, u * 5) * (1 - u);
      });
    },
    // 발톱 자국: u 는 0~1 (앞 35% 동안 그어지고, 잠깐 남았다가 옅어지며 사라짐) · side 1 은 왼앞발(+x 에서 -x 로), -1 은 오른앞발(거꾸로)
    claw(u, side = 1) {
      clawFx.visible = u > 0 && u < 1;
      if (!clawFx.visible) return;
      clawFx.scale.set(side, 1, 1);
      const n = Math.ceil(smooth(clamp01(u / 0.35)) * CLAW_SEG) * 6;
      clawLines.forEach((ln) => ln.geometry.setDrawRange(0, n));
      const fade = 1 - smooth(cseg(u, 0.45, 1));
      clawFxM[0].opacity = 0.55 * fade;
      clawFxM[1].opacity = 0.95 * fade;
      clawFx.position.z = u * 0.03; // 앞으로 살짝 밀려 나가며 사라짐
    },
    // 파동: u 는 0~1 (퍼지는 동안), 고리 셋이 조금씩 늦게 출발해 r 까지 번짐
    waves(u, r = 0.5) {
      waveRings.forEach((w, i) => {
        const v = clamp01((u - i * 0.18) / 0.64);
        w.visible = v > 0 && v < 1;
        w.scale.setScalar(0.08 + smooth(v) * r * (1 - i * 0.12));
        waveM[i].opacity = (1 - v * v) * (0.95 - i * 0.2); // 끝 무렵까지 또렷하다가 사라짐
      });
    },
    shock(u, r = 0.3) { ring.visible = u > 0 && u < 1; ring.scale.setScalar(0.05 + u * r); ringM.opacity = (1 - u) * 0.9; },
  };
  // 윤곽선 통일: 부품 크기와 상관없이 모두 같은 굵기.
  // 외곽선은 부품 자기 공간에서 법선 방향으로 밀어 그리므로, 위아래로 눌린 부품(머리·팔·어깨 등)은 위·아래를 향한 곳의 선이 얇아진다.
  // 그래서 꼭짓점마다 실제로 늘어나는 비율(곰 기준)을 재서, 가장 덜 늘어나는 곳에 굵기를 맞추고 나머지는 noLine 으로 줄여 어디서나 같은 굵기로
  unifyOutline(g, line);
  measureBall();
  P.reset();
  return P;
}

// ── 동작 ── fn(P, t) 의 t 는 동작을 시작한 뒤 흐른 시간 (시안은 period 마다 되풀이). loop 는 끝없이 · dur 는 게임에서 이만큼 하고 끝남
// hitAt: 게임에서 공격이 닿는 때 · key 는 게임에서 부르는 이름
// 꿀단지를 안고 앉은 자세 (잠·꿀 먹기에서 함께 씀)
const hugPose = (P, k = 1) => {
  P.sit(k);
  P.arms.forEach((a, i) => { a.rotation.x -= 0.95 * k; a.rotation.z += (i ? -1 : 1) * 0.35 * k; }); // 앞으로 뻗어 꿀단지 양옆을 잡음 (더 모으면 앞발이 몸통·머리 밑에 묻힘)
  P.potHug();
};
// 걸음: ph(0~1) 한 걸음 주기 · amp 크기. 아장아장 좌우로 뒤뚱
const HONEY_DIP = [-1.25, -0.2, 0.35]; // 꿀 먹기: 단지에 앞발을 넣는 팔 각도 (앞으로, 안쪽으로) · 그때 몸을 앞으로 숙이는 정도 // 꿀 먹기: 단지에 앞발을 넣는 팔 각도 (앞으로, 안쪽으로)
const DIE_TILT = PI / 2, DIE_LIFT = 0.109, DIE_HIP = 0, DIE_CHIN = 0.8, DIE_ARM = 1.35; // 쓰러짐: 엎어지는 각도 · 엎어졌을 때 몸 띄우는 높이 (배가 땅에 닿게) · 엉덩이 높이 맞춤
const stepPose = (P, ph, amp = 1) => {
  const s = Math.sin(ph * PI * 2);
  P.legs[0].rotation.x = s * 0.55 * amp;
  P.legs[1].rotation.x = -s * 0.55 * amp;
  P.arms[0].rotation.x = -s * 0.45 * amp;
  P.arms[1].rotation.x = s * 0.45 * amp;
  P.spin.rotation.z = s * 0.09 * amp;
  P.root.position.y = Math.abs(Math.cos(ph * PI * 2)) * 0.012 * amp;
  P.neck.rotation.z = -s * 0.06 * amp;
};
const angryFace = (P, k = 1) => { P.brow(0.42 * k, -0.02 * k); P.mouth('grr', k * 0.6); P.blush(0.3); if (k > 0.5) P.glare(); }; // 화남: 눈썹 · 으르렁 입 · 찌푸린 눈 (눈물 없음)
// 떼쓰기 자세 (2단계): 바닥에 주저앉아 팔다리를 버둥버둥 (화나서 눈을 꽉 감고 빨개짐, 눈물은 없음)
const tantrumPose = (P, t, k = 1) => {
  P.sit(k);
  P.legs[0].rotation.x += Math.sin(t * 16) * 0.5 * k;
  P.legs[1].rotation.x += Math.sin(t * 16 + PI) * 0.5 * k;
  P.arms.forEach((a, i) => { a.rotation.x = (-1.5 + Math.sin(t * 14 + i * PI) * 0.6) * k; a.rotation.z = (i ? -1 : 1) * -(0.55 + 0.5 * k); }); // 옆으로 벌려 버둥 (너무 높이 들거나 안으로 모으면 큰 머리 속에 묻힘 · 0 이면 몸통 속으로 내려감)
  P.torso.rotation.z = Math.sin(t * 7) * 0.1 * k;
  P.neck.rotation.x = -0.35 * k;
  P.eyes('squeeze');
  P.mouth('wail', 0.6 + Math.sin(t * 9) * 0.3);
  P.brow(0.4, -0.01); // 울상이 아니라 화난 눈썹
  P.red(k);
};

// 연속 휘두르기: 준비(t0) 뒤 gap 초마다 한 번씩 4번 · 앞발이 지나가는 때(hits)에 닿음 · 휘두르는 동안 len m 앞으로 나감
const COMBO = { t0: 0.45, gap: 0.5, dur: 2.85, len: 3 };
COMBO.hits = [0, 1, 2, 3].map((i) => +(COMBO.t0 + i * COMBO.gap + 0.55 * COMBO.gap).toFixed(3));
export const AEGOM_MOTIONS = [
  { key: 'stand', name: '그냥 서 있기', desc: '자세 없이 기본 몸 그대로 (몸 모양 보기용)', loop: true, fn(P) { P.potHide(); } },
  { key: 'sleep', name: '잠 (꿀단지 안고)', desc: '앉아서 꿀단지를 꼭 안고 꾸벅꾸벅, 쿨쿨 Z', loop: true, fn(P, t) {
    const b = Math.sin(t * 1.4);
    hugPose(P);
    P.torso.scale.set(1 + b * 0.012, 1 - b * 0.01, 1 + b * 0.012); // 숨쉬기
    P.neck.rotation.x = 0.35 + b * 0.06; // 고개가 꾸벅
    P.neck.rotation.z = 0.12;
    P.eyes('sleep');
    P.mouth(b > 0.6 ? 'o' : 'smile', 0.1);
    P.blush(0.7);
    P.snore(t);
    P.potHug();
  } },
  { key: 'wake', name: '깨어남 (맞거나 다가가면)', desc: '움찔 → 눈 번쩍 → 기지개 쭉 → 💢 으르렁', dur: 3.2, period: 4.2, fn(P, t) {
    const up = smooth(cseg(t, 0.6, 1.3)); // 일어섬
    if (t < 0.6) { // 자다가 움찔
      hugPose(P);
      P.neck.rotation.x = 0.35;
      P.eyes('sleep');
      P.root.position.x = Math.sin(t * 50) * 0.003 * (t / 0.6);
      return;
    }
    P.sit(1 - up);
    P.potGround(0.16 - (1 - up) * 0.06, 0.16 * up); // 일어서며 꿀단지를 옆에 내려놓음 (발 앞에 두면 다리를 가림)
    P.wide(cbump(t, 0.6, 1.2));
    const str = cbump(t, 1.2, 2.2); // 기지개: 두 팔을 번쩍, 몸을 뒤로
    P.arms.forEach((a, i) => { a.rotation.x = -2.0 * str; a.rotation.z = (i ? -1 : 1) * -(0.55 + 0.7 * str); }); // 기지개: 팔을 바깥 위로 쭉 (머리 뒤로 숨지 않게)
    P.torso.rotation.x = -0.18 * str;
    P.neck.rotation.x = -0.3 * str;
    P.root.position.y = str * 0.01;
    P.mouth(str > 0.3 ? 'o' : 'pout', str);
    P.blink(str > 0.3 ? 1 : 0);
    if (t > 2.2) { angryFace(P, smooth(cseg(t, 2.2, 2.5))); P.angry(t - 2.3, t); P.torso.scale.set(1.03, 0.98, 1.03); }
    P.waves(cseg(t, 2.2, 3.2), P.wakeR); // 💢 으르렁과 함께 파동이 퍼지며 둘레 캐릭터를 밀어냄 (게임: WAKE_PUSH)
  } },
  { key: 'idle', name: '대기', desc: '두 팔을 몸 옆에 내리고 숨 쉬듯 배가 부풀었다 꺼짐, 눈 깜빡', loop: true, fn(P, t) {
    const c = t % 5;
    // 숨쉬기: 약 3초에 한 번. 들이쉴 때 배가 둥글게 부풀고 어깨·머리가 살짝 올라감 (좌우로는 흔들지 않음)
    const b = 0.5 - 0.5 * Math.cos(t * 2.1);
    P.potHide(); // 꿀단지 없이 몸만
    P.arms.forEach((a, i) => { a.rotation.x = 0; a.rotation.z = (i ? -1 : 1) * -(0.55 + b * 0.035); }); // 팔은 몸 옆에 내린 채 숨에 따라 살짝 벌어짐
    P.torso.scale.set(1 + b * 0.025, 1 + b * 0.012, 1 + b * 0.03);
    P.neck.rotation.x = -b * 0.03; // 들이쉴 때 고개가 살짝 들림
    P.blink(blinkAt(c, 1.6, 4.4));
    P.look(Math.sin(t * 0.7) * 0.4, 0);
    P.brow(0.15);
    P.mouth('pout');
    P.ears.forEach((e, i) => (e.rotation.x = cbump(c, 3 + i * 0.1, 3.3 + i * 0.1) * 0.3)); // 귀 쫑긋
  } },
  { key: 'walk', name: '아장아장 걷기', desc: '짧은 다리로 뒤뚱뒤뚱 (쫓아올 때)', loop: true, fn(P, t) {
    if (!P.game) { // 시안: 앞뒤로 왔다 갔다
      P.root.position.z = Math.sin((t / 4) * PI * 2) * 0.05;
      P.root.rotation.y = Math.cos((t / 4) * PI * 2) * 0.35;
    }
    stepPose(P, t / 0.55);
    P.root.position.y += 0;
    P.brow(0.3);
    P.mouth('pout');
    P.potHide();
  } },
  { key: 'swipe', name: '앞발 휘두르기', desc: '앞발 번쩍 0.5초 → 앞쪽 부채꼴로 휙! (가까이 있을 때)', dur: 1.6, period: 2.4, hitAt: 0.75, fn(P, t) {
    const c = t % 2.4;
    P.potHide();
    const raise = smooth(cseg(c, 0, 0.5)), sw = smooth(cseg(c, 0.6, 0.85)), back = smooth(cseg(c, 1.2, 1.6));
    const R = P.arms[1];
    // 머리 옆 바깥 위로 번쩍 → 몸 앞을 가로질러 휙 (안쪽 위로 들면 큰 머리 뒤에 숨어 안 보임)
    R.rotation.x = -2.2 * raise * (1 - sw) - 1.3 * sw * (1 - back);
    R.rotation.z = 0.55 + 0.6 * raise * (1 - sw) - 0.6 * sw * (1 - back); // 몸 앞을 너무 가로지르면 앞발이 배 속으로 들어감
    P.torso.rotation.y = 0.35 * raise * (1 - sw) - 0.55 * sw * (1 - back); // 허리를 비틀었다가 휙
    P.torso.rotation.x = -0.12 * raise * (1 - sw) + 0.15 * sw * (1 - back);
    P.arms[0].rotation.x = -0.6 * raise * (1 - back);
    P.claw(cseg(c, 0.62, 1.15)); // 휙! 하는 순간 발톱 자국 세 줄
    angryFace(P);
    P.mouth(sw > 0.2 && sw < 0.95 ? 'o' : 'grr', 0.7);
  } },
  { key: 'combo', name: '연속 휘두르기 (어려움 이상)', desc: '움찔 웅크렸다가 양 앞발을 번갈아 4번 휙휙휙휙! 하며 앞으로 밀고 나옴', dur: COMBO.dur, period: COMBO.dur + 0.8, hits: COMBO.hits, fn(P, t) {
    const c = t % (COMBO.dur + 0.8);
    P.potHide();
    const ready = smooth(cseg(c, 0, COMBO.t0)) * (1 - smooth(cseg(c, COMBO.t0 + COMBO.gap * 4 - 0.1, COMBO.dur))); // 몸을 앞으로 숙인 채 밀고 나감
    P.torso.rotation.x = 0.1 * ready;
    P.legs.forEach((l, i) => { l.rotation.x = -ready * 0.15 + (c > COMBO.t0 && c < COMBO.t0 + COMBO.gap * 4 ? Math.sin((c - COMBO.t0) / COMBO.gap * PI * 2 + i * PI) * 0.35 : 0); }); // 한 번 휘두를 때마다 한 발씩 내디딤
    let i = Math.floor((c - COMBO.t0) / COMBO.gap);
    if (c < COMBO.t0) { // 준비: 두 앞발을 들어 올리며 움츠림
      const k = smooth(cseg(c, 0, COMBO.t0));
      P.arms.forEach((a, j) => { a.rotation.x = -1.2 * k; a.rotation.z = (j ? 1 : -1) * 0.55; }); // 옆으로 벌린 기본 각도는 늘 유지 (0 이면 몸통 속으로 내려감)
    } else if (i < 4) { // 번갈아 휘두름: 짝수 번은 왼앞발(arms[1]), 홀수 번은 오른앞발(arms[0])
      const q = (c - COMBO.t0 - i * COMBO.gap) / COMBO.gap;
      const raise = smooth(cseg(q, 0, 0.4)), sw = smooth(cseg(q, 0.4, 0.7));
      const s = i % 2 ? -1 : 1, A = P.arms[i % 2 ? 0 : 1], B = P.arms[i % 2 ? 1 : 0];
      A.rotation.x = -1.2 - 1.0 * raise * (1 - sw) - 0.1 * sw; // 앞서 휘두른 자세(-1.2 근처)에서 다시 번쩍
      A.rotation.z = s * (0.55 + 0.6 * raise * (1 - sw) - 0.6 * sw); // 앞발 휘두르기와 같은 폭 (더 가로지르면 앞발이 배 속으로 들어감)
      B.rotation.x = -1.2 + 0.3 * sw; // 다른 앞발은 다음 차례를 기다리며 들고 있음
      B.rotation.z = -s * 0.55;
      P.torso.rotation.y = s * (0.3 * raise * (1 - sw) - 0.45 * sw);
      P.claw(cseg(q, 0.42, 1.25), s); // 다음 휘두르기 직전까지 남음
    } else { // 마무리: 팔을 내리며 숨 고르기
      const k = 1 - smooth(cseg(c, COMBO.t0 + COMBO.gap * 4, COMBO.dur));
      P.arms.forEach((a, j) => { a.rotation.x = -1.2 * k; a.rotation.z = (j ? 1 : -1) * 0.55; });
      if (i === 4) P.claw(cseg((c - COMBO.t0 - 3 * COMBO.gap) / COMBO.gap, 0.42, 1.25), -1); // 마지막 발톱 자국이 사라지는 중
    }
    if (!P.game) P.root.position.z = 0.25 * (smooth(cseg(c, COMBO.t0, COMBO.t0 + COMBO.gap * 4)) - smooth(cseg(c, COMBO.dur + 0.1, COMBO.dur + 0.8))); // 시안: 앞으로 나갔다가 제자리로 (게임은 보스가 옮김)
    angryFace(P);
    P.mouth(c > COMBO.t0 ? 'o' : 'grr', 0.8);
  } },
  { key: 'roll', name: '데굴데굴 구르기', desc: '웅크려 부르르 1초 → 공처럼 굴러 돌진 → 쿵! 부딪혀 어질', dur: 4, period: 4.8, fn(P, t) {
    const c = t % 4.8;
    P.potHide();
    const k = smooth(cseg(c, 0, 0.35)) * (1 - smooth(cseg(c, 2.4, 2.7)));
    P.curl(k);
    P.eyes(c < 2.4 ? 'squeeze' : 'swirl');
    P.spiral(t * 6);
    P.mouth(c < 2.4 ? 'grr' : 'wavy', 0.3);
    P.brow(0.4);
    if (c < 1.2) P.root.position.x = Math.sin(c * 60) * 0.003 * k; // 부르르
    const go = cseg(c, 1.2, 2.3); // 굴러감
    if (c >= 1.2) {
      if (!P.game) P.root.position.z = smooth(go) * 0.45 - (c > 2.3 ? Math.abs(wob(c - 2.3, 6, 18)) * 0.03 : 0);
      P.roll(go * PI * 4); // 두 바퀴: 멈출 때 바로 선 자세라 풀릴 때 머리·귀가 땅에 박히지 않게
      P.spin.position.y += Math.abs(Math.sin(go * PI * 4)) * 0.006; // 통통 튀며 굴러감 (공 높이는 curl 이 맞춤)
    }
    if (c > 2.3) { // 쿵! 부딪혀 엉덩방아 → 어질어질
      P.sit(smooth(cseg(c, 2.4, 2.8)));
      P.starsSpin(t);
      P.mouth('wavy');
      P.brow(-0.1);
      P.neck.rotation.z = Math.sin(t * 5) * 0.15;
    }
    if (!P.game && c > 4.2) P.root.position.z = 0.45 * (1 - smooth(cseg(c, 4.2, 4.8)));
  } },
  { key: 'dizzy', name: '어질어질 (빈틈)', desc: '털썩 주저앉아 별이 빙글 — 크게 때릴 기회 (2.5초)', loop: true, fn(P, t) {
    P.potHide();
    P.sit(1);
    P.starsSpin(t);
    P.eyes('swirl');
    P.spiral(t * 6);
    P.mouth('wavy');
    P.brow(-0.15);
    P.neck.rotation.z = Math.sin(t * 3) * 0.2;
    P.neck.rotation.x = Math.cos(t * 3) * 0.1;
    P.torso.rotation.z = Math.sin(t * 3 + 1) * 0.08;
    P.arms.forEach((a) => (a.rotation.x = -0.3));
  } },
  { key: 'slam', name: '엉덩방아 쿵', desc: '움찔 웅크렸다가 껑충 뛰어올라 엉덩이로 쿵! 충격파', dur: 2.4, period: 3.2, hitAt: 1.2, fn(P, t) {
    const c = t % 3.2;
    P.potHide();
    const crouch = cbump(c, 0, 0.5); // 움츠렸다가
    const air = cseg(c, 0.45, 1.2); // 뛰어올라 내려앉음
    P.legs.forEach((l) => { l.rotation.x = -crouch * 0.3; l.position.y += crouch * 0.025; }); // 몸만 낮추고 발은 땅에 그대로 (땅에 박히지 않게)
    P.hips.position.y -= crouch * 0.025;
    if (c > 0.45 && c < 1.2) {
      P.root.position.y = Math.sin(air * PI) * 0.16;
      P.sit(smooth(cseg(c, 0.6, 1.1)));
      P.arms.forEach((a, i) => { a.rotation.x = -1.9; a.rotation.z = (i ? -1 : 1) * -1.15; }); // 만세: 바깥 위로 (머리 뒤로 숨지 않게)
    }
    if (c >= 1.2) {
      const u = c - 1.2;
      P.sit(c > 2.2 ? 1 - smooth(cseg(c, 2.2, 3)) : 1); // 쿵 → 일어남 (sit 은 더해지므로 한 번만 부름)
      P.torso.scale.set(1 + Math.max(0, wob(u, 7, 22)) * 0.12, 1 - Math.max(0, wob(u, 7, 22)) * 0.14, 1 + Math.max(0, wob(u, 7, 22)) * 0.12);
      P.shock(cseg(u, 0, 0.7), P.slamR * 1.05);
      P.waves(cseg(u, 0, 0.9), P.slamR * 1.1); // 겹겹이 퍼지는 파동까지 (범위가 한눈에 보이게)
      P.arms.forEach((a) => (a.rotation.x = -0.5));
    }
    angryFace(P);
    P.mouth(c > 0.45 && c < 1.2 ? 'o' : 'grr', 0.8);
  } },
  { key: 'honey', name: '꿀단지 먹기 (체력 50%)', desc: '구석에 털썩 앉아 꿀을 퍼 먹으며 체력이 참 — 함께 몰아치면 끊김', loop: true, fn(P, t) {
    const c = t % 1.6;
    P.sit(1);
    P.potGround(0.15); // 앞으로 뻗은 두 다리 사이 앞에 (더 가까우면 다리에 파묻힘)
    P.pot.position.y = 0;
    const scoop = smooth(cseg(c, 0, 0.5)) * (1 - smooth(cseg(c, 0.8, 1.2))); // 단지에 손 넣었다가 입으로
    const R = P.arms[1];
    R.rotation.x = lerp(HONEY_DIP[0], -2.2, scoop); // 단지 입구에 앞발을 쏙 넣었다가
    R.rotation.z = lerp(HONEY_DIP[1], 1.1, scoop);
    P.torso.rotation.x += HONEY_DIP[2] * (1 - scoop); // 단지 쪽으로 몸을 숙여 앞발이 닿게 // 입가로 가져올 때 바깥으로 (덜 벌리면 앞발이 큰 볼 속에 묻힘)
    P.arms[0].rotation.x = -0.9; // 다른 앞발은 단지를 잡고 있음 (안쪽으로 모으면 몸통에 묻혀 안 보여 바깥쪽에 둠)
    P.arms[0].rotation.z = -0.35;
    P.neck.rotation.x = lerp(0.3, -0.15, scoop);
    // 단지에 넣었던 앞발에 꿀이 듬뿍 묻어 나와, 입에서 핥아 먹을수록 줄어듦
    P.honeyPaw(1, smooth(cseg(c, 0.05, 0.3)) * (1 - 0.75 * smooth(cseg(c, 0.55, 1.0))) * (c < 1.45 ? 1 : 0), t * 1.25);
    P.mouth(scoop > 0.6 ? 'o' : 'chew', scoop > 0.6 ? 0.5 : Math.abs(Math.sin(t * 10)));
    P.eyes(scoop > 0.6 ? 'sleep' : 'dot');
    P.blush(0.9);
    P.brow(-0.05);
    P.torso.scale.setScalar(1 + Math.sin(t * 4) * 0.008);
  } },
  { key: 'cry', name: '으앙! (꿀 먹기를 끊으면)', desc: '꿀단지를 떨어뜨리고 털썩 주저앉아 으앙 — 2초 동안 빈틈', dur: 2.4, period: 3.2, fn(P, t) {
    const c = t % 3.2;
    const drop = smooth(cseg(c, 0, 0.35));
    P.sit(1);
    P.potGround(0.15 + drop * 0.08, drop * 0.06);
    P.pot.rotation.z = -drop * 1.4; // 데굴 옆으로 쓰러짐
    P.pot.position.y = drop * 0.04;
    P.puddle.visible = c > 0.3;
    P.puddle.position.set(0.12, 0, 0.22);
    P.puddle.scale.setScalar(0.4 * smooth(cseg(c, 0.3, 1.2)));
    P.root.position.y = cbump(c, 0, 0.3) * 0.02;
    P.eyes('squeeze');
    P.mouth('wail', 0.6 + Math.sin(t * 9) * 0.3);
    P.brow(-0.4, 0.01);
    P.tears(t * 1.4);
    P.neck.rotation.x = -0.4;
    P.arms.forEach((a, i) => { a.rotation.x = -0.4 + Math.sin(t * 6 + i) * 0.15; a.rotation.z = (i ? -1 : 1) * -0.5; });
  } },
  { key: 'phase', name: '떼쓰기 시작 (체력 30%)', desc: '얼굴이 빨개지며 씩씩 → 바닥에 누워 버둥버둥 → 벌떡! 눈을 찌푸리고 더 빨라짐', dur: 3.2, period: 4.4, fn(P, t) {
    const c = t % 4.4;
    const k = smooth(cseg(c, 0, 0.4)) * (1 - smooth(cseg(c, 2.6, 3.1)));
    P.potHide();
    tantrumPose(P, t, k);
    P.red(smooth(cseg(c, 0, 0.6)));
    if (c > 2.6) { // 벌떡 일어나 화남
      angryFace(P, 1);
      P.eyes('glare'); // 벌떡 일어나면 꽉 감은 눈을 뜨고 찌푸림
      P.red(1);
      P.root.position.y = cbump(c, 2.6, 3.1) * 0.03;
      P.angry(c - 2.8, t);
    }
  } },
  { key: 'throw', name: '꿀 던지기 (떼쓰기 때)', desc: '꿀단지에 앞발 쏙 → 휙! 던진 꿀이 땅에 웅덩이 (밟으면 느려짐)', dur: 2.0, period: 3.0, hitAt: 1.1, fn(P, t) {
    const c = t % 3.0;
    P.potGround(0.06, -0.12);
    P.red(1);
    angryFace(P);
    const dip = cbump(c, 0, 0.6), wind = smooth(cseg(c, 0.5, 0.8)), fling = smooth(cseg(c, 0.8, 0.95));
    const R = P.arms[0];
    R.rotation.x = -1.1 * dip - 2.6 * wind * (1 - fling) - 1.2 * fling * (1 - cseg(c, 1.4, 2));
    R.rotation.z = lerp(-0.55, -0.25, dip) - 0.7 * wind * (1 - fling); // 평소엔 기본처럼 바깥으로 벌림 (0 이면 몸통 속) · 던지려고 뒤로 젖힐 때는 바깥 위로 (안쪽이면 큰 머리 뒤에 숨음)
    P.torso.rotation.y = -0.4 * dip + 0.3 * wind * (1 - fling) - 0.25 * fling;
    P.torso.rotation.x = 0.25 * dip;
    // 던진 꿀 덩어리: 손에서 떠나 포물선으로 날아가 땅에 철퍽
    if (c > 0.55 && c < 0.95) { // 앞발에서 아래로 축 늘어진 꿀
      P.glob.visible = true;
      P.toPaw(P.glob, 0, 0.005);
      setHoneyGlob(P.glob, new THREE.Vector3(0, -1, 0.15), 1.1 + Math.sin(c * 20) * 0.08, 0);
    }
    const fly = cseg(c, 0.95, 1.3);
    const flyAt = (f) => new THREE.Vector3(lerp(-0.1, 0.05, f), 0.3 + Math.sin(f * PI) * 0.12 - f * 0.28, lerp(0.15, 0.5, f));
    if (!P.game && c >= 0.95 && c < 1.3) { // 포물선으로 날아감: 날아가는 쪽을 보고 길쭉하게, 뒤로 방울이 따라옴
      P.glob.visible = true;
      P.glob.position.copy(flyAt(fly));
      setHoneyGlob(P.glob, flyAt(Math.min(1, fly + 0.05)).sub(flyAt(Math.max(0, fly - 0.05))), 1.5, 1);
    }
    P.puddle.visible = !P.game && c > 1.25;
    P.puddle.position.set(0.05, 0, 0.5);
    P.puddle.scale.setScalar(PUDDLE_R / SCALE / 0.1 * splatK(c - 1.25)); // 게임의 웅덩이 범위(PUDDLE_R)와 같은 크기
  } },
  { key: 'hit', name: '아야', desc: '움찔 밀려나며 귀가 쫑긋, 눈 질끈', dur: 0.8, period: 1.6, fn(P, t) {
    const c = t % 1.6;
    P.potHide();
    const k = Math.max(0, wob(c, 6, 20));
    P.spin.rotation.x = -k * 0.25;
    P.root.position.z = -cbump(c, 0, 0.4) * 0.02;
    P.ears.forEach((e) => (e.rotation.x = -k * 0.6));
    P.eyes(c < 0.5 ? 'squeeze' : 'dot');
    P.mouth(c < 0.5 ? 'ouch' : 'pout');
    P.brow(c < 0.5 ? -0.2 : 0.3);
  } },
  { key: 'die', name: '쓰러짐', desc: '비틀비틀 → 앞으로 철푸덕 엎어져 대자로 뻗음 (머리 위 별 빙글) → 작아지며 사라짐', dur: 4, period: 5.2, fn(P, t) {
    const c = t % 5.2;
    P.potHide();
    P.mouth('wavy');
    P.brow(-0.2);
    if (c < 1.2) { // 비틀비틀
      stepPose(P, c / 0.6, 0.6);
      P.spin.rotation.z = Math.sin(c * 6) * 0.2;
      P.eyes('swirl');
      P.spiral(t * 4);
      return;
    }
    // 앞으로 철푸덕: 발끝을 축으로 넘어감 (점점 빨라짐) → 바닥에 닿으며 살짝 튕김
    const u = cseg(c, 1.2, 1.55), fall = u * u, a = fall * DIE_TILT;
    const bounce = c > 1.55 ? Math.abs(wob(c - 1.55, 9, 20)) * 0.035 : 0;
    P.spin.rotation.x = a - bounce * 1.5;
    P.spin.position.set(0, P.SPIN_Y * Math.cos(a) + DIE_LIFT * fall + bounce * 0.3, P.SPIN_Y * Math.sin(a));
    P.hips.position.y += fall * DIE_HIP;
    // 팔은 옆으로 쫙 벌려 대자로 (머리 위로 뻗으면 큰 머리에 가려짐), 다리는 뒤로 쭉 뻗어 살짝 벌림
    P.arms.forEach((a2, i) => { a2.rotation.x = -1.3 * fall; a2.rotation.z = (i ? -1 : 1) * -(0.55 + DIE_ARM * fall); });
    P.elbows.forEach((e) => e.rotation.x = -0.1 * (1 - fall));
    P.legs.forEach((l, i) => { l.rotation.x = -0.2 * fall; l.rotation.z = (i ? 1 : -1) * 0.22 * fall; });
    // 머리는 옆으로 돌려 볼을 바닥에 댐 (얼굴이 보이게)
    P.neck.rotation.y = 1.15 * fall;
    P.neck.rotation.x = -DIE_CHIN * fall; // 턱을 들어 머리와 배가 함께 바닥에 닿게
    P.ears.forEach((e) => (e.rotation.x -= 0.3 * fall));
    if (c > 1.55) { // 뻗은 채 부들부들 · 머리 위 별
      P.legs.forEach((l, i) => (l.rotation.x += Math.sin(t * 22 + i * 2) * 0.06 * (1 - cseg(c, 2.2, 2.8))));
      P.starsSpin(t);
      P.eyes('swirl');
      P.spiral(t * 4);
    } else P.eyes('squeeze');
    P.root.scale.setScalar(1 - smooth(cseg(c, 3.2, 4)));
    if (c > 4) P.root.scale.setScalar(0.0001);
  } },
];
export const AEGOM_BY_KEY = Object.fromEntries(AEGOM_MOTIONS.map((m) => [m.key, m]));

// ── 던전 보스 ── (설계: docs/애기곰_던전_설계.md 4장)
// 잠(꿀단지 안고) → 맞거나 가까이 오면 깨어남 → 싸움: 앞발 휘두르기 · 데굴데굴 구르기 · 엉덩방아 쿵 · 꿀 던지기 (큰 공격은 바닥에 빨간 예고가 차오르고 다 차면 닿음, 숲 보스와 같음)
// 체력 50% 에서 한 번 꿀단지를 먹으며 체력이 참 (먹는 동안 세게 때리면 으앙 하고 끊김) · 30% 아래면 떼쓰기: 빨라지고 꿀 던지기(밟으면 느려짐)
// 곰굴(싸움터) 밖으로 모두 나가면 제자리로 돌아가 체력이 서서히 참. 쓰러지면 다시 나타나지 않는다 (판마다 한 번)
// 함께 보기는 철필통대장과 같다: 서버가 맡긴 화면 하나가 패턴을 고르고(syncOut), 다른 화면은 받은 동작을 같은 때 튼다(syncIn)
// 공격이 닿았는지는 화면마다 자기 캐릭터만 본다 (onAttack). 꿀 웅덩이를 밟으면 onSlow(초)
const BOSS_SIZE = 1.6 * AEGOM_BABY; // 다른 들판 몬스터보다 이만큼 크게 (애기곰이라 철필통대장보다 작게: 키가 학생의 약 1.3배)
const SCALE = 1.5 * 1.7 * 2 * BOSS_SIZE; // plaza-monsters 의 SCALE × BOSS_SIZE
const OUTLINE_SCALE = 0.65;
const BODY_R = 1.05 * AEGOM_BABY; // 지나가지 못하는 둥근 몸 (m, 몸 크기에 맞춤)
const SPEED = 1.7; // 쫓는 빠르기 (m/s, 떼쓰면 × RUSH)
const RUSH = 1.25;
const HOME_SPEED = 2.8;
const SWIPE_REACH = 1.3; // 몸 가장자리에서 이만큼 안 · 앞쪽 120° 면 휘두르기가 닿음
const SWIPE_ARC = PI / 3;
const ROLL = { len: 12, halfW: 0.8 * AEGOM_BABY, t0: 1.2, t1: 2.3 }; // 구르기: 길이(m) · 맞는 반폭(m) · 굴러가는 때(동작 시작부터 초)
const ROLL_SPEED = ROLL.len / (ROLL.t1 - ROLL.t0);
const SLAM_R = 5; // 엉덩방아 충격파 반지름 (m)
const DIZZY = 2.5; // 구르다 부딪히면 어질어질 (초)
const HONEY_AT = 0.5, HONEY_HEAL = 0.02, HONEY_MAX = 8, HONEY_BREAK = 0.05; // 꿀단지: 체력 50% 에서 · 초당 2% · 8초까지 · 먹는 동안 5% 맞으면 끊김
const PHASE_HP = 0.3; // 떼쓰기
const PUDDLE_R = 1, PUDDLE_LIFE = 6, SLOW_TIME = 3, THROW_FLY = 0.45; // 꿀 웅덩이 반지름 · 남는 시간 · 밟으면 느려지는 시간 · 던진 꿀이 날아가는 시간(초)
const WAKE_NEAR = 3; // 몸 가장자리에서 이만큼 안으로 오면 깸
const WAKE_PUSH = { at: 2.25, r: 5, far: 3.5 }; // 깨어나 으르렁할 때 파동: 이 때(초) · 반지름(m) 안의 캐릭터를 바깥으로 밀어냄 (가까울수록 멀리, far m 까지)
const REGEN = 0.06, SLEEP_AFTER = 15, FLINCH_GUARD = 3, AGGRO_EVERY = 3;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const BOSS_STATES = ['sleep', 'wake', 'fight', 'return', 'awake', 'dead', 'gone'];
const KEEP_POT = new Set(['sleep', 'wake', 'honey', 'cry', 'throw']); // 싸우는 동안 꿀단지가 보이는 동작 (나머지는 굴 구석에 두고 옴)

// 난이도(쉬움·보통·어려움·매우 어려움)마다 쓰는 기술: 어려울수록 하나씩 늘어난다 (앞발 휘두르기·구르기는 늘 씀)
// slam 엉덩방아 쿵 · combo 연속 휘두르기 (가까이서 휘두를 때 가끔 대신) · honey 체력 50% 에서 꿀단지 먹기 · phase 체력 30% 에서 떼쓰기(빨라지고 두 번 구름) · throw 떼쓰는 동안 꿀 던지기 · cool 큰 공격 사이 간격 배수
// spd 공격 빠르기 배수: 공격 동작(휘두르기·연속 휘두르기·구르기·엉덩방아·꿀 던지기)이 이만큼 빨리 지나가고, 휘두르기 사이 쉬는 시간도 이만큼 짧다
export const AEGOM_SKILLS = [
  { slam: false, honey: false, phase: false, throw: false, combo: false, cool: 1.15, spd: 1 },
  { slam: true, honey: false, phase: false, throw: false, combo: false, cool: 1, spd: 1.12 },
  { slam: true, honey: true, phase: true, throw: false, combo: true, cool: 1, spd: 1.25 },
  { slam: true, honey: true, phase: true, throw: true, combo: true, cool: 0.8, spd: 1.4 },
];
// 시안 화면 빛깔 그대로: 시안은 화면 전체에 ACES 색 보정(노출 1.08)을 씌워 털이 밝은 크림빛으로 보이지만,
// 게임 화면은 색 보정이 없어 같은 털이 진한 캐러멜색으로 보인다. 애기곰 재질에만 같은 보정을 직접 넣어 맞춘다 (다른 것은 그대로).
// 셈은 three 의 ACESFilmicToneMapping 과 같다 (게임은 색 보정이 꺼져 있어 셰이더에 이 함수가 없으므로 따로 넣는다)
const AEGOM_ACES = `
vec3 aegomACES(vec3 c) {
  const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  c = I * (c * ${(1.08 / 0.6).toFixed(4)});
  c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
  return clamp(O * c, 0.0, 1.0);
}
`;
export function aegomLook(root) {
  root.traverse((o) => {
    if (!o.isMesh || o.userData.isOutline) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || m.userData.aegomTone) continue;
      m.userData.aegomTone = true;
      const before = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => {
        before?.call(m, sh, r);
        sh.fragmentShader = sh.fragmentShader
          .replace('void main() {', AEGOM_ACES + 'void main() {')
          .replace('#include <tonemapping_fragment>', '#include <tonemapping_fragment>\n#ifndef TONE_MAPPING\ngl_FragColor.rgb = aegomACES(gl_FragColor.rgb);\n#endif'); // 시안처럼 화면에 색 보정이 켜져 있으면 두 번 하지 않는다
      };
      const key = m.customProgramCacheKey;
      m.customProgramCacheKey = () => key.call(m) + '|aegomTone';
      m.needsUpdate = true;
    }
  });
}
// x, z: 제자리 (자는 곳) · arena: 싸움터 (가운데 ax, az · 반지름 ar) · hpMul: 함께 들어간 사람 수만큼 체력 배수
const ATTACKS = new Set(['swipe', 'combo', 'roll', 'slam', 'throw']); // 난이도 공격 빠르기(spd)가 걸리는 동작
export function createAegomBoss(scene, { id = null, x: HX, z: HZ, heading: HOME_HEAD = 0, arena: { x: AX = HX, z: AZ = HZ, r: AR = 12 } = {}, lv, diff = 3, hpMul = 1, onAttack, onSlow, onPush, blocked = () => false } = {}) {
  const SK = AEGOM_SKILLS[diff] ?? AEGOM_SKILLS.at(-1); // 이 난이도에서 쓰는 기술
  const STATS = { ...monsterStats('aegom', lv) };
  if (hpMul !== 1) STATS.hp = Math.round(STATS.hp * hpMul);
  const P = makeAegomBody({ line: AEGOM_LINE / BOSS_SIZE });
  P.game = true;
  P.slamR = SLAM_R / SCALE;
  P.wakeR = WAKE_PUSH.r / SCALE;
  const root = new THREE.Group();
  root.add(P.g);
  P.g.scale.setScalar(SCALE);
  scene.add(root);
  syncToon(root, true, OUTLINE_SCALE);
  aegomLook(root); // 시안과 같은 밝은 털빛
  batchRigid(root); // 재질이 같은 부품끼리 한 번에 그린다
  root.userData.batches = []; // main.js 가 거리에 따라 외곽선을 끄지 않게 비워 둔다

  // 땅에 그리는 것: 꿀 웅덩이 (둥근 지평선을 따라 매 장면 높이를 맞춤)
  const spots = [0, 1].map((i) => {
    const pool = makeHoneyPuddle(PUDDLE_R, i); // 두 웅덩이 모양이 서로 다름
    pool.visible = false; pool.renderOrder = 2; scene.add(pool);
    const glob = makeHoneyGlob(0.2); // 날아가는 꿀 덩어리 (m)
    glob.visible = false; scene.add(glob);
    aegomLook(pool); aegomLook(glob); // 꿀도 시안 빛깔로
    return { pool, glob, x: 0, z: 0, fx: 0, fz: 0, fly: -1, left: 0 };
  });
  // 큰 공격 예고 (groundmark.js): 구르기 직선 · 엉덩방아 원 · 꿀 떨어질 자리 원 둘
  const warns = { lane: warning('lane'), disc: warning('disc'), spots: [warning('disc'), warning('disc')] };
  const warnList = [warns.lane, warns.disc, ...warns.spots];
  for (const w of warnList) for (const m of w.meshes) scene.add(m);
  const hideWarns = () => { for (const w of warnList) w.hide(); };

  let px = HX, pz = HZ, heading = HOME_HEAD;
  let hp = STATS.hp;
  let state = 'sleep';
  let motion = AEGOM_BY_KEY.sleep, motionT = 0, hitDone = false;
  let clock = 0, calm = 0, flinchGuard = 0;
  let swipeCool = 0, bigCool = 4, aggroT = 0, dizzyLeft = 0;
  let phase2 = false, honeyUsed = false, honeyHurt = 0, rollAgain = false;
  let rolled = 0, rollHit = false, bonk = false, hitN = 0, comboCool = 3;
  let fxT = 0, fxPrev = 0, bonkFx = false; // 구르기 효과: 다음 먼지까지 · 지난 장면의 동작 시각 · 쿵 효과를 냈는지
  let targets = []; // 꿀 던지기 목표 [[x, z], …]
  const dealt = new Map(); // 학생 sid → 때린 피해 (가장 많이 때린 학생을 쫓는다: 어그로)
  let mseq = 0;
  const play = (key) => { motion = AEGOM_BY_KEY[key]; motionT = 0; hitDone = false; hitN = 0; mseq = (mseq + 1) % 1000; if (key === 'roll') { rolled = 0; rollHit = false; bonk = false; bonkFx = false; fxPrev = 0; } };
  // 하는 중인 동작: 구르기는 부딪히지 않았으면 굴러간 뒤 바로 끝 (부딪혔으면 쿵 · 어질 동작까지)
  const busy = () => (motion.key === 'roll' && !bonk ? motionT < ROLL.t1 + 0.3 : !motion.loop && motionT < motion.dur) || (motion.key === 'dizzy' && dizzyLeft > 0) || motion.key === 'honey';
  const inArena = (p) => p && Math.hypot(p.x - AX, p.z - AZ) <= AR;
  let owned = false, followUntil = 0, foeSid = null, seenSeq = -1, snap = null, sentKey = '', sentAt = -1e9;
  let taunted = false; // 기사에게 도발당한 동안
  const isFollow = () => !owned && performance.now() < followUntil;
  let stunUntil = 0; // 기절이 끝나는 때 (ms)
  const stunned = () => state === 'fight' && performance.now() < stunUntil;
  const canStun = () => state === 'fight' && !(busy() && ['roll', 'phase', 'honey', 'dizzy'].includes(motion.key)); // 구르는 중·화난 단계로 바뀌는 중·꿀 먹는 중에는 기절하지 않는다
  // 상대: 따르는 화면은 받은 학생 · 정하는 화면은 AGGRO_EVERY 초마다 싸움터 안에서 가장 많이 때린 학생 (없으면 가장 가까운 학생)
  // 은신한 학생만 싸움터에 있음: 알아보지 못해 둘레 아무 데나(ghost: 잠깐씩 바뀌는 헛자리)를 노리고 마구잡이로 공격한다
  const ghost = { sid: null, x: 0, z: 0, at: 0 };
  const ghostFoe = (ctx, ok) => {
    if (!ctx.hidden?.some(ok)) return null;
    const now = performance.now();
    if (now - ghost.at > 1400) {
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2, r = 1.5 + Math.random() * 3.5;
        ghost.x = px + Math.sin(a) * r; ghost.z = pz + Math.cos(a) * r;
        if (ok(ghost)) break;
      }
      ghost.at = now;
    }
    return ghost;
  };
  function pickFoe(meLocal, ctx, follow, dt) {
    if (!ctx) return meLocal;
    const find = (sid) => ctx.people.find((p) => p.sid === sid) ?? null;
    if (follow) return foeSid ? find(foeSid) : null;
    const knight = ctx.taunt && find(ctx.taunt);
    taunted = !!(knight && inArena(knight));
    if (taunted) { // 도발당함 (기사): 싸움터 안이면 기사만 노린다. 쉬거나 자던 중이면 깬다
      if (state === 'sleep') { state = 'wake'; play('wake'); }
      else if (state === 'awake') { state = 'fight'; play('idle'); }
      foeSid = knight.sid;
      aggroT = 0; // 풀리면 바로 원래대로 다시 고른다
      return knight;
    }
    aggroT -= dt;
    const cur = foeSid && find(foeSid);
    if (cur && inArena(cur) && aggroT > 0) return cur;
    aggroT = AGGRO_EVERY;
    let best = null, bs = -Infinity;
    for (const p of ctx.people) {
      if (!inArena(p)) continue;
      const sc = (dealt.get(p.sid) ?? 0) - Math.hypot(p.x - px, p.z - pz) * 0.01; // 같으면 가까운 학생
      if (sc > bs) { bs = sc; best = p; }
    }
    foeSid = best?.sid ?? null;
    return best ?? ghostFoe(ctx, inArena);
  }
  const people = (ctx, meLocal) => (ctx ? ctx.people : meLocal ? [meLocal] : []).filter(inArena);
  const free = (x, z) => Math.hypot(x - AX, z - AZ) < AR - BODY_R * 0.5 && !blocked(x, z, BODY_R * 0.6);

  // 큰 공격 고르기 (정하는 화면): 떼쓰면 간격이 짧고 꿀 던지기를 섞는다
  function bigAttack(foe, near, ctx, meLocal) {
    const ps = taunted ? [foe] : people(ctx, meLocal); // 도발당했으면 아무나·가장 먼 학생을 노리는 공격도 기사에게
    if (SK.throw && phase2 && Math.random() < 0.4 && ps.length) { // 꿀 던지기: 학생 둘(한 명이면 그 학생과 그 둘레) 발밑
      const pick = [...ps].sort(() => Math.random() - 0.5).slice(0, 2);
      targets = pick.map((p) => [p.x, p.z]);
      if (targets.length < 2) { const a = Math.random() * PI * 2; targets.push([targets[0][0] + Math.sin(a) * 2.5, targets[0][1] + Math.cos(a) * 2.5]); }
      heading = Math.atan2(targets[0][0] - px, targets[0][1] - pz);
      play('throw');
    } else if (!SK.slam || near > 4 || Math.random() < 0.45) { // 구르기: 가장 먼 학생 쪽으로 (엉덩방아를 안 쓰는 난이도는 늘 구르기)
      const far = ps.reduce((b, p) => (Math.hypot(p.x - px, p.z - pz) > Math.hypot(b.x - px, b.z - pz) ? p : b), foe);
      heading = Math.atan2(far.x - px, far.z - pz);
      rollAgain = phase2;
      play('roll');
    } else if (near < SLAM_R + 0.5) play('slam');
    else { heading = Math.atan2(foe.x - px, foe.z - pz); rollAgain = phase2; play('roll'); }
    bigCool = (phase2 ? 5 : 7 + Math.random() * 2) * SK.cool;
  }
  // 공격이 닿는 순간 (내 캐릭터만)
  function strike(me) {
    if (!me) return;
    const d = Math.hypot(me.x - px, me.z - pz);
    if (motion.key === 'swipe' || motion.key === 'combo') {
      if (d < BODY_R + SWIPE_REACH && Math.abs(wrap(Math.atan2(me.x - px, me.z - pz) - heading)) < SWIPE_ARC) onAttack?.(px, pz, STATS, id);
    } else if (motion.key === 'slam') {
      if (d < SLAM_R) onAttack?.(px, pz, { ...STATS, atk: Math.round(STATS.atk * 2) }, id);
    } else if (motion.key === 'throw') {
      // 앞발에서 꿀 덩어리가 날아가 THROW_FLY 초 뒤 땅에 철퍽 → 웅덩이
      spots.forEach((sp, i) => { const t = targets[i]; if (t) { sp.x = t[0]; sp.z = t[1]; sp.fx = px + Math.sin(heading) * BODY_R * 0.6; sp.fz = pz + Math.cos(heading) * BODY_R * 0.6; sp.fly = 0; sp.left = 0; sp.pool.rotation.y = Math.random() * PI * 2; } });
    }
  }
  // 구르는 동안: 보는 쪽으로 굴러감 (모든 화면이 스스로 굴림). 싸움터 끝·나무·바위에 막히면 쿵 → 어질어질
  // 연속 휘두르기 동안: 보는 쪽으로 밀고 나옴 (모든 화면이 스스로 옮김). 막히면 그 자리에서 마저 휘두름
  function comboStep(dt) {
    if (motion.key !== 'combo' || motionT < COMBO.t0 || motionT > COMBO.t0 + COMBO.gap * 4) return;
    const step = COMBO.len / (COMBO.gap * 4) * dt * SK.spd; // 동작이 빨라진 만큼 밀고 나오는 것도 빨리 (거리는 같음)
    const nx = px + Math.sin(heading) * step, nz = pz + Math.cos(heading) * step;
    if (free(nx, nz)) { px = nx; pz = nz; }
  }
  // 구르기 효과: 웅크려 부르르 떨 때 발밑 먼지 → 박차는 순간 먼지 바퀴 → 구르는 동안 뒤로 흙먼지·풀잎 → 부딪히면 쿵! 돌 부스러기·별
  // 모든 화면이 각자 낸다 (따르는 화면은 부딪힘을 어질어질 동작이 시작될 때 안다)
  function rollFx(dt) {
    if (!root.visible) return;
    const gy = -curveDrop(px, pz), sx = Math.sin(heading), sz = Math.cos(heading);
    const back = [-sx, -sz];
    if (motion.key === 'roll') {
      const t = motionT, t0 = ROLL.t0;
      fxT -= dt;
      if (t < t0 && fxT <= 0) { // 웅크려 부르르: 발밑에서 먼지가 조금씩
        fxT = 0.16;
        FX.burst('dust', 1, px - sx * BODY_R * 0.5, gy + 0.05, pz - sz * BODY_R * 0.5, { floor: gy, power: 0.4, dir: back, spread: 1.2 });
      }
      if (fxPrev < t0 && t >= t0) { // 박차고 굴러감: 뒤쪽으로 먼지 바퀴
        FX.burst('dust', 12, px - sx * BODY_R * 0.6, gy + 0.1, pz - sz * BODY_R * 0.6, { floor: gy, power: 1.3, dir: back, spread: 1.4 });
        FX.burst('leaf', 4, px, gy + 0.1, pz, { floor: gy, power: 0.9, dir: back, spread: 1 });
        FX.burst('cloud', 5, px - sx * BODY_R * 0.6, gy + 0.15, pz - sz * BODY_R * 0.6, { floor: gy, power: 0.9, dir: back, spread: 1.2 }); // 곰 몸집에 맞는 큰 먼지구름
      }
      if (t >= t0 && t <= ROLL.t1 && !bonk && fxT <= 0) { // 구르는 중: 뒤로 흙먼지 꼬리, 가끔 풀잎
        fxT = 0.045;
        FX.burst('dust', 2, px - sx * BODY_R * 0.7, gy + 0.08, pz - sz * BODY_R * 0.7, { floor: gy, power: 0.9, dir: back, spread: 0.6 });
        if (Math.random() < 0.3) FX.burst('leaf', 1, px, gy + 0.05, pz, { floor: gy, power: 0.7, dir: back, spread: 1.2 });
      }
      fxPrev = t;
    }
    if (!bonkFx && (bonk || (motion.key === 'dizzy' && motionT < 0.2))) { // 쿵! 앞쪽에 돌 부스러기·별·먼지
      bonkFx = true;
      const fx = px + sx * BODY_R * 0.9, fz = pz + sz * BODY_R * 0.9;
      FX.burst('stone', 8, fx, gy + 0.5, fz, { floor: gy, power: 1.1, dir: back, spread: 1.3 });
      FX.burst('star', 7, fx, gy + 0.8, fz, { floor: gy, power: 1.1, ring: true });
      FX.burst('dust', 10, fx, gy + 0.2, fz, { floor: gy, power: 1.2, ring: true });
      FX.burst('cloud', 6, fx, gy + 0.3, fz, { floor: gy, power: 1, ring: true });
    }
    if (motion.key !== 'roll' && motion.key !== 'dizzy') bonkFx = false;
  }
  function rollStep(dt, me) {
    if (motion.key !== 'roll' || motionT < ROLL.t0 || motionT > ROLL.t1 || bonk) return;
    const step = Math.min(ROLL_SPEED * SK.spd * dt, ROLL.len - rolled); // 빨라진 만큼 빨리 굴러 거리는 같음
    const nx = px + Math.sin(heading) * step, nz = pz + Math.cos(heading) * step;
    if (!free(nx, nz)) { bonk = true; motionT = ROLL.t1; return; }
    px = nx; pz = nz; rolled += step;
    if (me && !rollHit && Math.hypot(me.x - px, me.z - pz) < BODY_R * 0.7 + ROLL.halfW) { rollHit = true; onAttack?.(px, pz, { ...STATS, atk: Math.round(STATS.atk * 1.5) }, id); }
  }

  // 예고: 웅크리는 동안(구르기) · 뛰어오르는 동안(엉덩방아) · 던져서 꿀이 떨어질 때까지(꿀 던지기) 바닥에 차오름
  function showWarns() {
    hideWarns();
    if (state !== 'fight' || !root.visible) return;
    const key = motion.key;
    if (key === 'roll' && motionT < ROLL.t0 && !bonk) {
      warns.lane.show(px, pz, heading, BODY_R * 0.7 + ROLL.halfW, ROLL.len + BODY_R, motionT / ROLL.t0);
    } else if (key === 'slam' && motionT < motion.hitAt) {
      warns.disc.show(px, pz, 0, SLAM_R, SLAM_R, motionT / motion.hitAt);
    } else {
      const H = AEGOM_BY_KEY.throw.hitAt, all = H + THROW_FLY * SK.spd; // 동작 시각 기준 (공격 동작은 SK.spd 배로 지나감)
      spots.forEach((sp, i) => {
        let k = 0;
        if (key === 'throw' && motionT < H && targets[i]) { k = motionT / all; warns.spots[i].show(targets[i][0], targets[i][1], 0, PUDDLE_R, PUDDLE_R, Math.max(0.01, k)); }
        else if (sp.fly >= 0 && sp.fly < 1) { k = (H + sp.fly * THROW_FLY * SK.spd) / all; warns.spots[i].show(sp.x, sp.z, 0, PUDDLE_R, PUDDLE_R, k); }
      });
    }
  }

  return {
    root,
    kind: 'aegom',
    stats: STATS,
    id,
    get hp() { return hp; },
    get state() { return state; },
    get gone() { return state === 'gone'; },
    die() { if (state !== 'dead' && state !== 'gone') { hp = 0; state = 'dead'; play('die'); } }, // 서버가 쓰러뜨렸다고 알림 (다른 화면에서 잡았을 때): 쓰러짐 동작을 다 보여 주고 사라짐
    colliders() { return state === 'gone' || state === 'dead' ? [] : [{ x: px, z: pz, r: BODY_R }]; },
    tryHit(ax, az, hits, byMe = false, power = 10) {
      if (state === 'gone' || state === 'dead' || state === 'return') return null; // 돌아가는 동안은 맞지 않음
      const d = Math.hypot(ax - px, az - pz) || 1;
      const ex = px + ((ax - px) / d) * BODY_R * 0.85, ez = pz + ((az - pz) / d) * BODY_R * 0.85;
      let at = null;
      if (hits(px, pz)) at = [px, pz];
      else if (hits(ex, ez)) at = [ex, ez];
      if (!at) return null;
      if (!power) return { x: at[0], z: at[1], y: 0.8, dmg: 0 };
      return this.takeHit(at, power * defCut(STATS.def), byMe);
    },
    setOwned(v) { owned = !!v; if (owned) { followUntil = 0; sentKey = ''; } },
    get owned() { return owned; },
    // 맡은 화면: [x cm, z cm, 방향 0~255, 상태 번호, 동작 이름, 동작 횟수, 체력 ×10, 상대 학생, 표시(떼쓰기 1 · 꿀 먹음 2), 꿀 목표 'x,z;x,z'(dm)]
    syncOut(t) {
      const si = BOSS_STATES.indexOf(state);
      const key = `${si}|${mseq}|${foeSid}|${phase2}|${honeyUsed}`;
      if (t - sentAt < (key !== sentKey ? 50 : state === 'fight' || state === 'return' || state === 'wake' ? 200 : 2000)) return null;
      sentKey = key;
      sentAt = t;
      return [Math.round(px * 100), Math.round(pz * 100), Math.round((((heading % (PI * 2)) + PI * 2) % (PI * 2)) / (PI * 2) * 256) & 255,
        si, motion.key, mseq, Math.round(Math.max(0, hp) * 10), foeSid ?? '', (phase2 ? 1 : 0) | (honeyUsed ? 2 : 0),
        targets.map(([x, z]) => `${Math.round(x * 10)},${Math.round(z * 10)}`).join(';')];
    },
    syncIn([x, z, h, si, key, seq, hp10, fs, flags, tg]) {
      if (owned) return;
      const t = performance.now();
      const fresh = t >= followUntil;
      followUntil = t + 2500; // 한가할 때 2초마다 오므로 그보다 길게 (짧으면 2초마다 혼자 판단하다 다시 맞춰져 튐)
      snap = { x: x / 100, z: z / 100, h: (h / 256) * PI * 2 };
      foeSid = fs || null;
      phase2 = !!(flags & 1);
      honeyUsed = !!(flags & 2);
      if (typeof tg === 'string' && tg) targets = tg.split(';').map((p) => p.split(',').map((v) => Number(v) / 10)).filter((p) => p.length === 2 && p.every(Number.isFinite));
      const s = BOSS_STATES[si] ?? state;
      if (s !== state) {
        if (s === 'dead') { if (state !== 'gone') { state = 'dead'; play('die'); } }
        else if (state !== 'gone' && state !== 'dead') state = s;
      }
      if (seq !== seenSeq && !fresh && AEGOM_BY_KEY[key] && state !== 'dead' && state !== 'gone') {
        if (key === 'roll') heading = snap.h; // 구르기는 모든 화면이 같은 쪽으로 스스로 굴린다
        play(key);
      }
      seenSeq = seq;
      const nh = hp10 / 10;
      if (state !== 'dead' && state !== 'gone' && Math.abs(nh - hp) > 0.05) hp = nh;
    },
    applyHit(ax, az, dmg, sid = null) {
      if (state === 'gone' || state === 'dead') return null;
      if (sid) dealt.set(sid, (dealt.get(sid) ?? 0) + dmg);
      const d = Math.hypot(ax - px, az - pz) || 1;
      const at = [px + ((ax - px) / d) * BODY_R * 0.85, pz + ((az - pz) / d) * BODY_R * 0.85];
      if (!dmg) return { x: at[0], z: at[1], y: 0.8, dmg: 0 };
      return this.takeHit(at, dmg, false);
    },
    // 기절 (chul.js 와 같음): 하던 공격이 끊기고 sec 초 동안 못 움직인다
    stun(sec) {
      if (!(sec > 0) || !canStun()) return;
      stunUntil = Math.max(stunUntil, performance.now() + sec * 1000);
      play('hit');
    },
    get stunned() { return stunned(); },
    get canStun() { return canStun(); },
    takeHit(at, dmg, byMe) {
      hp -= dmg;
      calm = 0;
      if (byMe && this.mySid) dealt.set(this.mySid, (dealt.get(this.mySid) ?? 0) + dmg);
      if (motion.key === 'honey') honeyHurt += dmg;
      if (hp <= 0) { state = 'dead'; play('die'); }
      else if (state === 'sleep') { state = 'wake'; play('wake'); }
      else if (state === 'awake') { state = 'fight'; play('idle'); }
      else if (state === 'fight' && !busy() && flinchGuard <= 0 && byMe) { flinchGuard = FLINCH_GUARD; play('hit'); }
      return { x: at[0], z: at[1], y: 0.8, dmg, over: Math.max(0, -hp), kind: 'aegom', lv: STATS.lv, id, dead: hp <= 0 };
    },
    update(dt, meLocal, ctx = null) {
      const follow = isFollow();
      if (ctx) this.mySid = ctx.sid;
      const me = pickFoe(meLocal, ctx, follow, dt);
      clock += dt;
      const fast = ATTACKS.has(motion.key) ? SK.spd : 1; // 어려울수록 공격 동작이 빨리 지나감
      motionT += dt * fast;
      calm += dt;
      flinchGuard -= dt;
      swipeCool -= dt * SK.spd; // 어려울수록 자주 휘두름
      comboCool -= dt * SK.spd;
      bigCool -= dt;
      dizzyLeft -= dt;

      if (state === 'dead') {
        if (motionT > motion.dur) { state = 'gone'; root.visible = false; }
      } else if (state === 'gone') {
        root.visible = false;
      } else if (state === 'sleep') {
        // 누가 가까이 오면 깸 (정하는 화면만: 따르는 화면은 받은 상태대로)
        if (!follow && people(ctx, meLocal).some((p) => Math.hypot(p.x - px, p.z - pz) < BODY_R + WAKE_NEAR)) { state = 'wake'; play('wake'); }
      } else if (state === 'wake') {
        if (me) heading += wrap(Math.atan2(me.x - px, me.z - pz) - heading) * Math.min(1, dt * 4);
        if (!hitDone && motionT >= WAKE_PUSH.at) { // 파동: 화면마다 자기 캐릭터만 밀어냄
          hitDone = true;
          const d = meLocal ? Math.hypot(meLocal.x - px, meLocal.z - pz) : Infinity;
          if (d < WAKE_PUSH.r) onPush?.(px, pz, WAKE_PUSH.far * (0.4 + 0.6 * (1 - d / WAKE_PUSH.r)));
        }
        if (motionT > motion.dur) { state = 'fight'; play('idle'); }
      } else if (state === 'fight') {
        calm = 0;
        rollStep(dt, meLocal);
        comboStep(dt);
        if (motion.key === 'honey') { // 꿀 먹기: 체력이 참. 세게 맞으면 으앙, 다 먹으면(HONEY_MAX 초) 다시 싸움
          hp = Math.min(STATS.hp, hp + STATS.hp * HONEY_HEAL * dt);
          if (!follow && honeyHurt >= STATS.hp * HONEY_BREAK) play('cry');
          else if (!follow && motionT > HONEY_MAX) play('idle');
        }
        if (follow) { /* 따르는 화면: 할 일·동작은 받은 대로 */ }
        else if (stunned()) { /* 기절: 휘청하고 서 있기만 */ }
        else if (!me || !inArena(me)) { state = 'return'; play('walk'); }
        else if (!busy()) {
          // 구르기가 끝남: 부딪혔으면 어질어질 · 떼쓰는 중이면 한 번 더 (되돌아오며)
          if (motion.key === 'roll' && bonk) { bonk = false; dizzyLeft = DIZZY; play('dizzy'); }
          else if (motion.key === 'roll' && rollAgain) { rollAgain = false; heading += PI; play('roll'); }
          else if (SK.honey && !honeyUsed && hp < STATS.hp * HONEY_AT) { honeyUsed = true; honeyHurt = 0; play('honey'); }
          else if (SK.phase && !phase2 && hp < STATS.hp * PHASE_HP) { phase2 = true; play('phase'); }
          else {
            const want = Math.atan2(me.x - px, me.z - pz);
            const near = Math.hypot(me.x - px, me.z - pz);
            heading += wrap(want - heading) * Math.min(1, dt * 5);
            if (bigCool <= 0) bigAttack(me, near, ctx, meLocal);
            else if (near < BODY_R + SWIPE_REACH && Math.abs(wrap(want - heading)) < 0.5) {
              if (swipeCool <= 0 && SK.combo && comboCool <= 0 && Math.random() < 0.4) { play('combo'); comboCool = phase2 ? 6 : 9; swipeCool = 1.6; }
              else if (swipeCool <= 0) { play('swipe'); swipeCool = phase2 ? 1.3 : 1.9; } else if (motion.key !== 'idle') play('idle');
            } else if (near > BODY_R + SWIPE_REACH * 0.7) { // 다가감 (싸움터 밖으로는 안 나감)
              const step = Math.min(near - BODY_R - SWIPE_REACH * 0.6, SPEED * (phase2 ? RUSH : 1) * dt);
              const nx = px + Math.sin(heading) * step, nz = pz + Math.cos(heading) * step;
              if (free(nx, nz)) { px = nx; pz = nz; }
              if (motion.key !== 'walk') play('walk');
            } else if (motion.key !== 'idle') play('idle');
          }
        }
        if (motion.hitAt && !hitDone && motionT >= motion.hitAt) { hitDone = true; strike(meLocal); }
        if (motion.hits && hitN < motion.hits.length && motionT >= motion.hits[hitN]) { hitN++; strike(meLocal); } // 연속 휘두르기: 한 번마다 닿음
      } else if (state === 'return') {
        const d = Math.hypot(HX - px, HZ - pz);
        if (d < 0.15) { state = 'awake'; calm = 0; play('idle'); }
        else {
          const want = Math.atan2(HX - px, HZ - pz);
          heading += wrap(want - heading) * Math.min(1, dt * 6);
          const step = Math.min(d, HOME_SPEED * dt);
          px += Math.sin(want) * step; pz += Math.cos(want) * step;
          if (motion.key !== 'walk') play('walk');
        }
        if (!follow && me && inArena(me)) { state = 'fight'; play('idle'); } // 다시 들어오면 바로 싸움
      } else if (state === 'awake') {
        heading += wrap(HOME_HEAD - heading) * Math.min(1, dt * 2);
        if (motion.key !== 'idle') play('idle');
        if (!follow && me && inArena(me) && Math.hypot(me.x - px, me.z - pz) < BODY_R + WAKE_NEAR * 2) { state = 'fight'; play('idle'); }
        if (calm > SLEEP_AFTER && hp >= STATS.hp) { state = 'sleep'; play('sleep'); }
      }
      // 싸우지 않는 동안 체력이 서서히 참 (다 차면 떼쓰기·꿀단지도 처음처럼)
      if ((state === 'return' || state === 'awake' || state === 'sleep') && calm > 5) {
        hp = Math.min(STATS.hp, hp + STATS.hp * REGEN * dt);
        if (hp >= STATS.hp) { phase2 = false; honeyUsed = false; dealt.clear(); }
      }
      if (!motion.loop && motionT > motion.dur && state !== 'dead' && state !== 'gone' && !(motion.key === 'roll' && !follow && state === 'fight')) play(state === 'sleep' ? 'sleep' : 'idle');
      if (motion.key === 'dizzy' && dizzyLeft <= 0 && !follow) play('idle');
      // 따르는 화면: 맡은 화면의 자리·방향으로 부드럽게 맞춤 (구르는 동안은 스스로 굴리므로 아주 멀 때만)
      if (follow && snap && state !== 'gone') {
        const ex = snap.x - px, ez = snap.z - pz;
        const rolling = motion.key === 'roll' && motionT < ROLL.t1 + 0.3;
        if (Math.hypot(ex, ez) > 4) { px = snap.x; pz = snap.z; }
        else if (!rolling) {
          const k = 1 - Math.exp(-4 * dt);
          px += ex * k;
          pz += ez * k;
          heading += wrap(snap.h - heading) * k;
        }
      }

      // 자세
      if (state !== 'gone') {
        P.reset();
        motion.fn(P, motion.loop ? clock : motionT);
        if (state === 'fight' && !KEEP_POT.has(motion.key)) P.potHide();
        if (phase2 && motion.key !== 'die') { P.red(0.85); if (motion.key !== 'dizzy' && motion.key !== 'cry') { P.brow(0.45); P.glare(); } } // 떼쓰는 중: 빨간 얼굴에 찌푸린 눈 (눈물은 으앙 할 때만)
        P.drawFace();
        root.position.set(px, -curveDrop(px, pz), pz);
        root.rotation.y = heading;
        rollFx(dt);
      }
      // 꿀 웅덩이 (밟으면 느려짐)
      spots.forEach((sp) => {
        if (sp.fly >= 0) { // 날아가는 중: 앞발 높이에서 포물선으로
          sp.fly += dt / THROW_FLY;
          const f = Math.min(1, sp.fly);
          const at = (k) => new THREE.Vector3(lerp(sp.fx, sp.x, k), lerp(2.2, 0.1, k) + Math.sin(k * PI) * 2.5 - curveDrop(lerp(sp.fx, sp.x, k), lerp(sp.fz, sp.z, k)), lerp(sp.fz, sp.z, k));
          sp.glob.visible = f < 1;
          sp.glob.position.copy(at(f));
          setHoneyGlob(sp.glob, at(Math.min(1, f + 0.04)).sub(at(Math.max(0, f - 0.04))), 1.5, 1);
          if (f >= 1) { sp.fly = -1; sp.left = PUDDLE_LIFE; } // 철퍽!
        }
        sp.left -= dt;
        sp.pool.visible = sp.left > 0;
        if (sp.pool.visible) {
          sp.pool.position.set(sp.x, -curveDrop(sp.x, sp.z) + 0.05, sp.z); // 판이 넓어(4m) 둥근 땅에 끝이 묻히지 않게 조금 띄움
          const age = PUDDLE_LIFE - sp.left;
          sp.pool.scale.setScalar(splatK(age) * (sp.left < 0.5 ? sp.left * 2 : 1));
          if (meLocal && Math.hypot(meLocal.x - sp.x, meLocal.z - sp.z) < PUDDLE_R) onSlow?.(SLOW_TIME);
        }
      });
      showWarns();
    },
    // 던전을 나가면 땅에 그린 것도 숨김
    setShown(on) { if (!on) { spots.forEach((sp) => { sp.pool.visible = false; sp.glob.visible = false; sp.fly = -1; sp.left = 0; }); hideWarns(); } },
    // 치울 때 (판이 바뀜·던전을 나감): 땅에 그린 것까지 장면에서 뺌
    // 그래픽 장치에서도 내린다 (얼굴·입 캔버스 그림, 몸 도형·재질): 예전에는 떼기만 해서 판이 바뀔 때마다 쌓였다
    dispose() { spots.forEach((sp) => { sp.pool.removeFromParent(); sp.glob.removeFromParent(); disposeTree(sp.pool); disposeTree(sp.glob); }); for (const w of warnList) for (const m of w.meshes) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } root.removeFromParent(); disposeTree(root); },
  };
}
