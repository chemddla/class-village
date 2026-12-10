// 미용실 안 (화면): 분홍 벽 · 체크무늬 바닥 · 오른쪽 벽 거울 선반 · 거울을 보는 미용실 의자 둘 · 뒤 벽 시계와 화분 선반. 자리·막힘은 shared/house.js SALON_*
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SALON_ROOM, SALON_CHAIRS, SALON_SHELF } from '../../shared/house.js';
import { paint, vertexColorToon, addOutline } from './materials.js';
import { SALON_QUIZ, SALON_PRICE } from '../../shared/world.js';
import { HAIRSTYLES } from './villager/villager.js';

const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
const cyl = (r, h, x, y, z, color, r2 = r, seg = 12) => paint(new THREE.CylinderGeometry(r2, r, h, seg).translate(x, y, z), color);
const ball = (r, x, y, z, color) => paint(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), color);
const WALL_H = 2.2;

function salonGeometry() {
  const { x: ox, z: oz, w: W, d: D } = SALON_ROOM;
  const parts = [box(40, 0.1, 30, ox, -0.12, oz, 0x2e2a26)]; // 방 밖은 어두운 바닥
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
export function createSalonQuiz(el, { send, money }) {
  let answers = [];
  let result = null;
  let waiting = false;
  let free = false; // 돈 내고 한 다음 한 번은 공짜로 다시 (서버가 salonDone 의 free 로 알려 준다)
  function render() {
    const head = `<p class="inv-help">✂️ <b>머리 하기 · ${SALON_PRICE} C</b><br>질문에 답하면 어울리는 머리와 얼굴(눈·코·입)로 싹 바꿔 줘요. 어떻게 바뀔지는 해 봐야 알아요!</p>`;
    let h = head;
    if (result) {
      h += `<p class="salon-done">🎉 새 머리: <b>${esc(HAIRSTYLES[result.hair]?.label ?? result.hair)}</b> <span class="salon-dot" style="background:${esc(String(result.hairColor).includes('/') ? `linear-gradient(${result.hairColor.split('/').join(',')})` : result.hairColor)}"></span><br>👀 얼굴도 새로 바뀌었어요</p>`
        + `<div class="look-row"><button type="button" data-again="1">${free ? '🎁 마음에 안 들면 다시 하기 (1번 무료)' : `다시 하기 (${SALON_PRICE} C)`}</button></div>`;
    } else if (answers.length < SALON_QUIZ.length) {
      const q = SALON_QUIZ[answers.length];
      h += `<p class="salon-q">Q${answers.length + 1}. ${esc(q.q)}</p><div class="look-row">${q.a.map((a, i) => `<button type="button" data-a="${i}">${esc(a)}</button>`).join('')}</div>`;
    } else if (waiting) {
      h += '<p class="salon-q">✂️ 싹둑싹둑… 두근두근…</p>';
    } else {
      const poor = !free && money() < SALON_PRICE;
      h += `<p class="salon-q">${answers.map((a, i) => esc(SALON_QUIZ[i].a[a])).join(' · ')}</p>`
        + `<div class="look-row"><button type="button" data-go="1" ${poor || waiting ? 'disabled' : ''}>✂️ 머리 하기 (${free ? '무료' : `${SALON_PRICE} C`})</button><button type="button" data-again="1">다시 고르기</button></div>`
        + (poor ? `<p class="inv-help">돈이 ${SALON_PRICE} C 있어야 해요</p>` : '');
    }
    el.innerHTML = h;
    for (const b of el.querySelectorAll('button[data-a]')) b.onclick = () => { answers.push(Number(b.dataset.a)); render(); };
    el.querySelector('button[data-again]')?.addEventListener('click', () => { answers = []; result = null; render(); });
    el.querySelector('button[data-go]')?.addEventListener('click', () => { waiting = true; send('salonHair', answers); render(); setTimeout(() => { waiting = false; render(); }, 1500); });
  }
  render();
  return {
    reset() { answers = []; result = null; waiting = false; render(); },
    done(got) { result = got; free = !!got.free; waiting = false; render(); },
    refresh: render,
  };
}
