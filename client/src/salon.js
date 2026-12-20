// 미용실 안 (화면): 분홍 벽 · 체크무늬 바닥 · 오른쪽 벽 거울 선반 · 거울을 보는 미용실 의자 둘 · 뒤 벽 시계와 화분 선반
// 왼쪽 뒤 샴푸대 (세면대 + 눕는 의자 · 위에 수건 선반) · 서서 쓰는 드라이어 · 의자 사이 도구 수레 · 왼쪽 벽 머리 모양 그림 셋 · 바닥에 잘린 머리카락. 자리·막힘은 shared/house.js SALON_*
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SALON_ROOM, SALON_CHAIRS, SALON_SHELF } from '../../shared/house.js';
import { paint, vertexColorToon, addOutline } from './materials.js';
import { SALON_QUIZ, SALON_PRICE, SALON_PICK_PRICE, SALON_COLORS, salonHairs, LOOK_EYES, LOOK_NOSES, LOOK_MOUTHS, LOOK_BLUSHES, LOOK_BEARDS } from '../../shared/world.js';
import { HAIRSTYLES, NOSE_STYLES } from './villager/villager.js';
import { EYE_STYLES, MOUTH_STYLES, BLUSH_STYLES, BEARD_STYLES } from './villager/textures.js';

const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
const cyl = (r, h, x, y, z, color, r2 = r, seg = 12) => paint(new THREE.CylinderGeometry(r2, r, h, seg).translate(x, y, z), color);
const ball = (r, x, y, z, color) => paint(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), color);
const WALL_H = 2.2;

function salonGeometry() {
  const { x: ox, z: oz, w: W, d: D } = SALON_ROOM;
  const parts = [box(400, 0.1, 400, ox, -0.12, oz, 0x2e2a26)]; // 방 밖은 어두운 바닥 (멀리까지 깔아 안개 속으로 사라지게: 끝이 보이면 하늘과 경계가 생긴다)
  // 바닥: 크림·분홍 체크무늬
  for (let i = 0; i < W / 0.5; i++) for (let k = 0; k < D / 0.5; k++) {
    parts.push(box(0.5, 0.1, 0.5, ox - W / 2 + 0.25 + i * 0.5, 0.05, oz - D / 2 + 0.25 + k * 0.5, (i + k) % 2 ? 0xf7e6d8 : 0xf2c4cf));
  }
  // 벽: 분홍 판자 (아래 흰 띠) · 앞 벽은 낮게 (카메라가 안을 보게), 가운데 1m 는 문
  const wall = (len, x, z, side, h) => {
    const g = [box(len, h, 0.16, 0, 0.1 + h / 2, 0, 0xf6c9d3), box(len + 0.02, Math.min(0.4, h), 0.18, 0, 0.1 + Math.min(0.4, h) / 2, 0, 0xfff6ee)];
    for (const k of g) parts.push((side ? k.rotateY(Math.PI / 2) : k).translate(x, 0, z));
  };
  wall(W + 0.16, ox, oz - D / 2, false, WALL_H);
  wall(D, ox - W / 2, oz, true, WALL_H);
  wall(D, ox + W / 2, oz, true, WALL_H);
  const side = (W - 1) / 2;
  wall(side, ox - W / 2 + side / 2, oz + D / 2, false, 0.5);
  wall(side, ox + W / 2 - side / 2, oz + D / 2, false, 0.5);
  parts.push(box(1, 0.04, 0.5, ox, 0.12, oz + D / 2 - 0.25, 0xc77a8a)); // 문 앞 깔개
  // 오른쪽(+x) 벽 선반 + 의자마다 둥근 거울 (나무 테). 의자는 거울을 보고 앉아서 기본 카메라(앞쪽 +z)에서 옆얼굴·머리가 보인다
  const sx = ox + W / 2 - SALON_SHELF / 2;
  const sMin = Math.min(...SALON_CHAIRS.map(([, z]) => z)) - 0.9, sMax = Math.max(...SALON_CHAIRS.map(([, z]) => z)) + 0.9;
  parts.push(box(SALON_SHELF - 0.1, 0.9, sMax - sMin - 0.1, sx, 0.55, (sMin + sMax) / 2, 0xfff6ee), box(SALON_SHELF, 0.06, sMax - sMin, sx, 1.02, (sMin + sMax) / 2, 0xc08c52));
  const mx = ox + W / 2 - 0.1;
  for (const [, cz] of SALON_CHAIRS) {
    parts.push(paint(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 24).rotateZ(Math.PI / 2).translate(mx, 1.62, cz), 0xc08c52));
    parts.push(paint(new THREE.CylinderGeometry(0.48, 0.48, 0.04, 24).rotateZ(Math.PI / 2).translate(mx - 0.03, 1.62, cz), 0xbfe6f2));
    parts.push(box(0.02, 0.5, 0.12, mx - 0.06, 1.74, cz + 0.18, 0xe8f7fb)); // 거울 반짝
    // 선반 위 빗·병
    parts.push(cyl(0.06, 0.22, sx, 1.16, cz - 0.4, 0x8fc7e8), cyl(0.05, 0.16, sx, 1.13, cz - 0.55, 0xf2a35a), box(0.08, 0.03, 0.3, sx, 1.07, cz + 0.45, 0x5a4a6a));
  }
  // 뒤 벽: 동그란 시계 + 작은 나무 선반 위 화분 둘
  const wz = oz - D / 2 + 0.08;
  parts.push(paint(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 24).rotateX(Math.PI / 2).translate(ox, 1.6, wz + 0.03), 0xc08c52));
  parts.push(paint(new THREE.CylinderGeometry(0.25, 0.25, 0.04, 24).rotateX(Math.PI / 2).translate(ox, 1.6, wz + 0.06), 0xfffaf2));
  parts.push(box(0.03, 0.17, 0.02, ox, 1.67, wz + 0.09, 0x5a4a6a), box(0.12, 0.03, 0.02, ox + 0.05, 1.6, wz + 0.09, 0x5a4a6a));
  for (const s2 of [-1, 1]) {
    const x = ox + s2 * 1.5;
    parts.push(box(0.9, 0.05, 0.22, x, 1.25, wz + 0.11, 0xc08c52));
    for (const d of [-0.22, 0.22]) parts.push(cyl(0.08, 0.14, x + d, 1.35, wz + 0.11, 0xf2c4cf, 0.1), ball(0.11, x + d, 1.49, wz + 0.11, 0x7fc456));
  }
  // 미용실 의자: 둥근 받침 + 기둥 + 빨간 쿠션 자리·등받이 + 팔걸이. 거울(+x)을 본다 (등받이는 -x)
  // 자리 윗면 0.37m = 앉는 동작(actions.js sit)의 엉덩이 높이 (밑동과 같다)
  for (const [cx, cz] of SALON_CHAIRS) {
    const c = []; // 의자 가운데 (0, 0), 앞이 -z 인 모양을 만들어 +x 를 보게 돌린다
    c.push(cyl(0.32, 0.06, 0, 0.13, 0, 0x9aa3ad, 0.32, 16), cyl(0.06, 0.1, 0, 0.2, 0, 0xc5ccd4));
    c.push(box(0.68, 0.12, 0.56, 0, 0.31, 0, 0xd9505f), box(0.7, 0.05, 0.58, 0, 0.24, 0, 0x9aa3ad));
    c.push(box(0.62, 0.62, 0.1, 0, 0.68, 0.29, 0xd9505f), box(0.36, 0.16, 0.08, 0, 1.08, 0.29, 0xd9505f), box(0.06, 0.16, 0.06, 0, 0.95, 0.29, 0x9aa3ad)); // 등받이 · 머리 받침
    for (const s of [-1, 1]) c.push(box(0.07, 0.05, 0.46, s * 0.38, 0.55, 0.02, 0x9aa3ad), box(0.05, 0.2, 0.05, s * 0.38, 0.44, -0.17, 0x9aa3ad), box(0.05, 0.2, 0.05, s * 0.38, 0.44, 0.2, 0x9aa3ad));
    for (const g of c) parts.push(g.rotateY(-Math.PI / 2).translate(cx, 0, cz));
  }
  // 구석 화분 둘 · 앞 벽 옆 기다리는 의자
  for (const s of [-1, 1]) {
    const px = ox + s * (W / 2 - 0.4), pz = oz + D / 2 - 0.45;
    parts.push(cyl(0.18, 0.34, px, 0.27, pz, 0xc97a4f, 0.22), ball(0.3, px, 0.7, pz, 0x6fb35a), ball(0.2, px + 0.12, 0.92, pz - 0.05, 0x7fc456));
  }
  const bx = ox - W / 2 + 0.32; // 왼쪽 벽 옆 기다리는 긴 의자
  parts.push(box(0.4, 0.1, 1.2, bx, 0.45, oz + 0.7, 0xc08c52));
  for (const dz of [-0.5, 0.5]) parts.push(box(0.34, 0.35, 0.08, bx, 0.25, oz + 0.7 + dz, 0x9c6b40));
  const CHROME = 0xc5ccd4, CREAM = 0xfff6ee, PINK = 0xf2c4cf, RED = 0xd9505f, WOODC = 0xc08c52;
  // ── 왼쪽 뒤 샴푸대: 흰 세면대 장 + 둥근 세면대 · 수도꼭지 · 샤워기 · 앞에 눕는 의자 (머리가 세면대 쪽) ──
  { const x = -2.0, bz = -312.66;
    parts.push(box(1.0, 0.75, 0.5, x, 0.475, bz, CREAM), box(1.04, 0.05, 0.54, x, 0.875, bz, WOODC), box(0.9, 0.02, 0.01, x, 0.5, bz + 0.255, PINK));
    parts.push(cyl(0.16, 0.16, x, 0.97, bz + 0.12, 0xffffff, 0.25, 16), cyl(0.21, 0.01, x, 1.05, bz + 0.12, 0xbfe6f2, 0.21, 16)); // 세면대 · 물
    parts.push(cyl(0.025, 0.25, x, 1.02, bz - 0.17, CHROME, 0.025, 8), box(0.04, 0.04, 0.16, x, 1.15, bz - 0.1, CHROME), cyl(0.02, 0.05, x, 1.12, bz - 0.03, CHROME, 0.02, 6)); // 수도꼭지
    parts.push(box(0.05, 0.14, 0.05, x + 0.35, 1.0, bz - 0.12, CHROME), paint(new THREE.TorusGeometry(0.12, 0.012, 5, 12, Math.PI).rotateY(Math.PI / 2).translate(x + 0.35, 0.98, bz - 0.02), 0x8a8f96)); // 샤워기 · 호스
    for (const [dx, c] of [[-0.38, 0xf2a35a], [-0.3, 0x8fc7e8]]) parts.push(cyl(0.035, 0.14, x + dx, 0.97, bz - 0.12, c, 0.035, 8), cyl(0.015, 0.04, x + dx, 1.06, bz - 0.12, 0xfffaf2, 0.015, 6)); // 샴푸·린스
    const cz = -311.75; // 눕는 의자: 받침 · 자리 · 세면대 쪽으로 기운 등받이 · 앞 발받침
    parts.push(cyl(0.26, 0.05, x, 0.125, cz, CHROME, 0.26, 16), cyl(0.06, 0.25, x, 0.27, cz, CHROME));
    parts.push(box(0.62, 0.12, 0.6, x, 0.45, cz, RED), box(0.64, 0.04, 0.62, x, 0.38, cz, CHROME));
    parts.push(paint(new THREE.BoxGeometry(0.58, 0.1, 0.62).rotateX(0.62).translate(x, 0.68, cz - 0.5), RED));
    parts.push(paint(new THREE.BoxGeometry(0.5, 0.08, 0.45).rotateX(-0.35).translate(x, 0.36, cz + 0.45), RED));
    for (const sx of [-1, 1]) parts.push(box(0.06, 0.05, 0.5, x + sx * 0.34, 0.58, cz - 0.02, CHROME));
    // 위 벽 수건 선반: 돌돌 만 수건 다섯
    const tx = x - 0.75; // 화분 선반과 겹치지 않게 왼쪽 구석으로
    parts.push(box(0.9, 0.04, 0.24, tx, 1.55, wz + 0.12, WOODC));
    [CREAM, PINK, CREAM, 0xbfe6f2, PINK].forEach((c, i) => parts.push(paint(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 10).rotateX(Math.PI / 2).translate(tx - 0.32 + i * 0.16, 1.64, wz + 0.13), c)));
    parts.push(paint(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 10).rotateX(Math.PI / 2).translate(tx - 0.24, 1.77, wz + 0.13), PINK), paint(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 10).rotateX(Math.PI / 2).translate(tx - 0.08, 1.77, wz + 0.13), CREAM)); }
  // ── 서서 쓰는 드라이어: 둥근 받침 · 기둥 · 앞으로 기운 반구 덮개 ──
  { const x = -0.55, z = -312.55;
    parts.push(cyl(0.22, 0.04, x, 0.12, z, CHROME, 0.22, 16), cyl(0.025, 1.05, x, 0.65, z, CHROME, 0.025, 8), box(0.05, 0.05, 0.2, x, 1.15, z + 0.08, CHROME));
    parts.push(paint(new THREE.SphereGeometry(0.27, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.9, 1).rotateX(-0.5).translate(x, 1.12, z + 0.2), PINK));
    parts.push(paint(new THREE.CircleGeometry(0.24, 16).rotateX(Math.PI / 2 - 0.5).translate(x, 1.12, z + 0.2), 0x5a4a6a), box(0.12, 0.05, 0.03, x, 1.3, z + 0.3, 0xfffaf2)); }
  // ── 의자 사이 도구 수레 (2단 · 바퀴): 가위 · 빗 · 분무기 · 손 드라이어 ──
  { const x = 1.2, z = -310.4;
    for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push(cyl(0.012, 0.66, x + a * 0.15, 0.45, z + b * 0.15, CHROME, 0.012, 6), ball(0.03, x + a * 0.15, 0.13, z + b * 0.15, 0x5a4a6a));
    for (const y of [0.4, 0.76]) parts.push(box(0.36, 0.03, 0.36, x, y, z, PINK));
    const ty = 0.8;
    for (const r of [0.4, -0.4]) parts.push(paint(new THREE.BoxGeometry(0.16, 0.008, 0.02).rotateY(r).translate(x - 0.06, ty, z - 0.06), CHROME)); // 가위
    for (const sx of [-1, 1]) parts.push(paint(new THREE.TorusGeometry(0.025, 0.007, 4, 8).rotateX(Math.PI / 2).translate(x - 0.14, ty, z - 0.06 + sx * 0.03), RED));
    parts.push(box(0.03, 0.012, 0.18, x + 0.1, ty, z - 0.05, 0x5a4a6a)); // 빗
    parts.push(cyl(0.035, 0.13, x + 0.05, ty + 0.065, z + 0.1, 0x8fc7e8, 0.035, 8), box(0.04, 0.04, 0.06, x + 0.05, ty + 0.15, z + 0.12, 0xfffaf2)); // 분무기
    parts.push(paint(new THREE.CylinderGeometry(0.035, 0.04, 0.16, 8).rotateZ(Math.PI / 2).translate(x - 0.05, 0.47, z), 0x5a4a6a), box(0.04, 0.09, 0.04, x - 0.08, 0.44, z, 0x5a4a6a)); } // 아래 칸 손 드라이어
  // ── 왼쪽 벽 머리 모양 그림 셋 (긴 의자 위): 나무 액자 · 크림 바탕 · 얼굴 + 머리 (단발 · 양갈래 · 삐죽 머리) ──
  { const px = ox - W / 2 + 0.1, SKIN = 0xffd8b8;
    [[-309.9, 0x6a4a3a, 'bob'], [-309.3, 0xe8b84a, 'twin'], [-308.7, 0xd9505f, 'spike']].forEach(([z, hc, kind]) => {
      parts.push(box(0.03, 0.5, 0.4, px, 1.5, z, WOODC), box(0.02, 0.42, 0.32, px + 0.015, 1.5, z, 0xfffaf2));
      const fx = px + 0.035;
      parts.push(paint(new THREE.CircleGeometry(0.08, 14).rotateY(Math.PI / 2).translate(fx + 0.004, 1.46, z), SKIN));
      if (kind === 'bob') parts.push(paint(new THREE.CircleGeometry(0.11, 14, 0, Math.PI).rotateY(Math.PI / 2).translate(fx, 1.47, z), hc), box(0.005, 0.12, 0.05, fx, 1.42, z - 0.085, hc), box(0.005, 0.12, 0.05, fx, 1.42, z + 0.085, hc));
      if (kind === 'twin') { parts.push(paint(new THREE.CircleGeometry(0.09, 14, 0, Math.PI).rotateY(Math.PI / 2).translate(fx, 1.49, z), hc)); for (const sz of [-1, 1]) parts.push(paint(new THREE.CircleGeometry(0.045, 10).rotateY(Math.PI / 2).translate(fx, 1.44, z + sz * 0.12), hc)); }
      if (kind === 'spike') for (let i = 0; i < 5; i++) parts.push(paint(new THREE.ConeGeometry(0.03, 0.09, 4).rotateX((i - 2) * 0.35).rotateY(Math.PI / 2).translate(fx, 1.56 + (2 - Math.abs(i - 2)) * 0.01, z + (i - 2) * 0.035), hc));
    }); }
  // ── 바닥: 의자 둘레 잘린 머리카락 (작은 조각) ──
  { let k = 3; const r = () => ((k = (k * 16807) % 2147483647) / 2147483647);
    for (const [cx, cz] of SALON_CHAIRS) for (let i = 0; i < 9; i++) {
      const a = r() * Math.PI * 2, d = 0.35 + r() * 0.3;
      parts.push(paint(new THREE.BoxGeometry(0.06, 0.004, 0.012).rotateY(r() * 3).translate(cx + Math.cos(a) * d, 0.103, cz + Math.sin(a) * d * 0.8), [0x6a4a3a, 0x2e2420, 0xe8b84a][i % 3]));
    } }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

export function createSalonView(scene) {
  let mesh = null;
  return {
    show(v) {
      if (v && !mesh) {
        mesh = addOutline(new THREE.Mesh(salonGeometry(), vertexColorToon), 0.02);
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      if (mesh) mesh.visible = !!v;
    },
  };
}

// ── 머리 하기 (미용실 창 맨 위): 질문에 하나씩 답하고 → 돈을 내면 서버가 머리를 정해 salonDone 으로 알린다 ──
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const dot = (c) => `<span class="salon-dot" style="background:${esc(String(c).includes('/') ? `linear-gradient(${c.split('/').join(',')})` : c)}"></span>`;
const FACE = [['eyeStyle', '눈', LOOK_EYES, EYE_STYLES], ['noseStyle', '코', LOOK_NOSES, NOSE_STYLES], ['mouthStyle', '입', LOOK_MOUTHS, MOUTH_STYLES], ['blushStyle', '볼터치', LOOK_BLUSHES, BLUSH_STYLES], ['beardStyle', '콧수염', LOOK_BEARDS, BEARD_STYLES]];
// 순서: 남자·여자 → 얼굴(눈·코·입·볼터치) 직접 고르기 → 머리: 질문 답하고 무작위 (SALON_PRICE) 또는 직접 고르기 (SALON_PICK_PRICE)
// current(): 지금 내 모습 (base·눈·코·입 기본값) · preview(patch | null): 고르는 동안 내 캐릭터에 미리 입혀 보기 (null = 원래대로)
export function createSalonQuiz(el, { send, money, current, preview }) {
  let step = 'base';
  let base = null;
  let face = {};
  let answers = [];
  let pick = { hair: null, hairColor: null };
  let result = null;
  let waiting = false;
  let free = false; // 무작위 머리를 돈 내고 한 다음 한 번은 공짜로 다시 (서버가 salonDone 의 free 로 알려 준다)
  const show = () => preview({ base, ...face, ...(step === 'pick' && pick.hair ? { hair: pick.hair } : {}), ...(step === 'pick' && pick.hairColor ? { hairColor: pick.hairColor } : {}) });
  const order = (extra) => { waiting = true; send('salonHair', { base, face, ...extra }); render(); setTimeout(() => { waiting = false; render(); }, 1500); };
  function render() {
    let h = `<p class="inv-help"><b>머리 하기</b> · 무작위 ${free ? '<b>무료 1번</b>' : `${SALON_PRICE} C`} · 직접 고르기 ${SALON_PICK_PRICE} C</p>`;
    const poor = (n) => money() < n;
    if (waiting) h += '<p class="salon-q">싹둑싹둑… 두근두근…</p>';
    else if (result) {
      h += (result.faceOnly ? '<p class="salon-done">얼굴만 바꿨어요</p>' : `<p class="salon-done">새 머리: <b>${esc(HAIRSTYLES[result.hair]?.label ?? result.hair)}</b> ${dot(result.hairColor)}</p>`)
        + `<div class="look-row">${free ? `<button type="button" data-redo="1">마음에 안 들면 다시 하기 (1번 무료)</button>` : ''}<button type="button" data-step="base">처음부터</button></div>`;
    } else if (step === 'base') {
      h += '<p class="salon-q">남자인가요, 여자인가요?</p><div class="look-row">'
        + [['boy', '남자'], ['girl', '여자']].map(([k, t]) => `<button type="button" data-base="${k}">${t}</button>`).join('') + '</div>';
    } else if (step === 'face') {
      h += '<p class="salon-q">얼굴을 골라 주세요</p>';
      for (const [k, t, list, styles] of FACE) {
        h += `<p class="inv-help">${t}</p><div class="look-row">${list.map((v) => `<button type="button" class="${face[k] === v ? 'on' : ''}" data-face="${k}" data-v="${v}">${esc(styles[v]?.label ?? v)}</button>`).join('')}</div>`;
      }
      h += '<p class="salon-q">머리는 어떻게 할까요?</p><div class="look-row">'
        + `<button type="button" data-step="quiz" ${!free && poor(SALON_PRICE) ? 'disabled' : ''}>맡기기 (${free ? '무료' : `${SALON_PRICE} C`})</button>`
        + `<button type="button" data-step="pick" ${poor(SALON_PICK_PRICE) ? 'disabled' : ''}>직접 고르기 (${SALON_PICK_PRICE} C)</button>`
        + '<button type="button" data-step="base">뒤로</button></div>'
        + '<div class="look-row"><button type="button" data-faceonly="1">머리는 그대로, 얼굴만 바꾸기 (무료)</button></div>';
    } else if (step === 'quiz' && answers.length < SALON_QUIZ.length) {
      const q = SALON_QUIZ[answers.length];
      h += `<p class="salon-q">Q${answers.length + 1}. ${esc(q.q)}</p><div class="look-row">${q.a.map((a, i) => `<button type="button" data-a="${i}">${esc(a)}</button>`).join('')}</div>`;
    } else if (step === 'quiz') {
      const no = !free && poor(SALON_PRICE);
      h += `<p class="salon-q">${answers.map((a, i) => esc(SALON_QUIZ[i].a[a])).join(' · ')}</p>`
        + `<div class="look-row"><button type="button" data-go="1" ${no ? 'disabled' : ''}>머리 하기 (${free ? '무료' : `${SALON_PRICE} C`})</button><button type="button" data-step="face">뒤로</button></div>`
        + (no ? `<p class="inv-help">돈이 ${SALON_PRICE} C 있어야 해요</p>` : '');
    } else if (step === 'pick') {
      h += `<p class="inv-help">머리 모양</p><div class="look-row">${salonHairs(base).map((v) => `<button type="button" class="${pick.hair === v ? 'on' : ''}" data-hair="${v}">${esc(HAIRSTYLES[v]?.label ?? v)}</button>`).join('')}</div>`
        + `<p class="inv-help">머리색</p><div class="look-row">${SALON_COLORS.map((c) => `<button type="button" class="${pick.hairColor === c ? 'on' : ''}" data-color="${esc(c)}">${dot(c)}</button>`).join('')}</div>`
        + `<div class="look-row"><button type="button" data-pick="1" ${!pick.hair || !pick.hairColor || poor(SALON_PICK_PRICE) ? 'disabled' : ''}>이 머리로 하기 (${SALON_PICK_PRICE} C)</button><button type="button" data-step="face">뒤로</button></div>`
        + (poor(SALON_PICK_PRICE) ? `<p class="inv-help">돈이 ${SALON_PICK_PRICE} C 있어야 해요</p>` : '');
    }
    el.innerHTML = h;
    const on = (sel, fn) => { for (const b of el.querySelectorAll(sel)) b.onclick = () => fn(b.dataset); };
    on('button[data-base]', (d) => {
      base = d.base;
      const c = current();
      face = Object.fromEntries(FACE.map(([k, , list]) => [k, list.includes(c[k]) ? c[k] : list[0]]));
      step = 'face'; show(); render();
    });
    on('button[data-face]', (d) => { face = { ...face, [d.face]: d.v }; show(); render(); });
    on('button[data-step]', (d) => {
      step = d.step; answers = []; result = null;
      if (step === 'pick') { const c = current(); pick = { hair: salonHairs(base).includes(c.hair) ? c.hair : null, hairColor: SALON_COLORS.includes(c.hairColor) ? c.hairColor : null }; }
      if (step === 'base') { base = null; face = {}; preview(null); } else show();
      render();
    });
    on('button[data-a]', (d) => { answers.push(Number(d.a)); render(); });
    on('button[data-go]', () => order({ answers }));
    on('button[data-hair]', (d) => { pick.hair = d.hair; show(); render(); });
    on('button[data-color]', (d) => { pick.hairColor = d.color; show(); render(); });
    on('button[data-pick]', () => order({ hair: pick.hair, hairColor: pick.hairColor }));
    on('button[data-faceonly]', () => order({ faceOnly: true }));
    on('button[data-redo]', () => { result = null; step = 'quiz'; answers = []; render(); });
  }
  render();
  return {
    reset() { step = 'base'; base = null; face = {}; answers = []; result = null; waiting = false; render(); },
    done(got) { result = got; free = !!got.free; waiting = false; render(); },
    refresh: render,
  };
}
