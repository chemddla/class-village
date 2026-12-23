// 미술관 안 (화면): 학생 그림을 거는 밝은 전시실. 자리·막힘·액자 자리는 shared/house.js GALLERY_*
// 바닥: 밝은 나무 마루 · 벽: 아래 나무 징두리 + 위 따뜻한 흰 회벽 · 맨 위 조명 레일과 작은 조명 (액자 줄마다)
// 뒤 벽과 양옆 벽: 두 줄 액자 42개 (금빛·나무 테를 번갈아, 흰 매트 · 아래 이름표). 그림이 없는 액자는 빈 캔버스
// 이젤 왼쪽: 이번 주 그림 전시대 (큰 금빛 액자 · 붉은 깔개 · 간판). 지난주 좋아요 1등 그림 (server/gallery.js)
// 가운데: 이젤 (그리다 만 해·언덕 그림 · 받침에 팔레트) · 오른쪽 물감 탁자 (물감 통 · 붓 꽂이) · 양옆 감상 의자 · 앞 구석 화분 · 가운데 깔개
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GALLERY_ROOM, GALLERY_EASEL, GALLERY_STAR, GALLERY_FRAMES } from '../../shared/house.js';
import { hangOrder } from '../../shared/gallery.js';
import { paint, vertexColorToon, addOutline, basic } from './materials.js';
import { fillTextEmoji } from './emoji-icons.js';

const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
const cyl = (rBot, h, x, y, z, color, rTop = rBot, seg = 12) => paint(new THREE.CylinderGeometry(rTop, rBot, h, seg).translate(x, y, z), color);
const ball = (r, x, y, z, color, sx = 1, sy = 1, sz = 1, seg = 8) => paint(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)).scale(sx, sy, sz).translate(x, y, z), color);
const WALL_H = 3.4, LOW = 0.9;
const PLASTER = 0xf4eee4, WAIN = 0xb98a5a, WAIN_D = 0x8f6640, FLOOR_A = 0xd9b98a, FLOOR_B = 0xcfae7e, TRIM = 0xfbf7ef, GOLD = 0xe0b24a, WOOD = 0x9a6a40, WOOD_D = 0x6e4a2c;
export const PIC_W = 0.88, PIC_H = 0.66; // 그림 크기 (m, shared/gallery.js ART_W : ART_H 와 같은 4:3)
const STAR_W = 1.32, STAR_H = 0.99, STAR_Y = 1.42; // 이번 주 그림 크기 · 가운데 높이
const FRAME = 0.09; // 액자 테 두께
const ROT = { z: 0, 'x+': Math.PI / 2, 'x-': -Math.PI / 2 }; // 액자가 보는 쪽 (앞이 +z 인 모양을 돌린다)
let seed = 5;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// 앞이 +z 인 모양을 액자 자리로: 벽에서 off 만큼 방 안쪽
const onWall = (g, f, off = 0) => g.rotateY(ROT[f.face]).translate(f.x + (f.face === 'x+' ? off : f.face === 'x-' ? -off : 0), 0, f.z + (f.face === 'z' ? off : 0));

function roomGeometry() {
  seed = 5;
  const { x: ox, z: oz, w: W, d: D } = GALLERY_ROOM;
  const L = ox - W / 2, R = ox + W / 2, B = oz - D / 2, F = oz + D / 2;
  const parts = [box(40, 0.1, 30, ox, -0.12, oz, 0x2a2420)]; // 방 밖은 어두운 바닥
  // 바닥: 나무 마루 (긴 판이 x 로, 줄마다 이음매가 어긋남)
  parts.push(box(W, 0.08, D, ox, 0.04, oz, 0x8a6a48));
  for (let k = 0; k < D / 0.4; k++) for (let a = L - (k % 3) * 0.6; a < R; a += 1.8) {
    const a0 = Math.max(L, a), a1 = Math.min(R, a + 1.8);
    if (a1 - a0 > 0.05) parts.push(box(a1 - a0 - 0.02, 0.03, 0.38, (a0 + a1) / 2, 0.095, B + 0.2 + k * 0.4, (k + Math.round(a)) % 2 ? FLOOR_A : FLOOR_B));
  }
  // 벽: 아래 나무 징두리(세로 판) + 손 닿는 테 · 위 흰 회벽 · 맨 위 흰 몰딩 · 앞 벽은 낮게, 가운데 1.4m 문
  const wall = (len, x, z, sideways, h) => {
    const lo = Math.min(LOW, h), g = [box(len, lo, 0.2, 0, 0.1 + lo / 2, 0, WAIN)];
    for (let a = -len / 2 + 0.2; a < len / 2; a += 0.4) g.push(box(0.02, lo - 0.1, 0.21, a, 0.1 + lo / 2, 0, WAIN_D));
    g.push(box(len + 0.02, 0.06, 0.25, 0, 0.1 + lo, 0, WAIN_D));
    if (h > lo) g.push(box(len, h - lo, 0.18, 0, 0.1 + lo + (h - lo) / 2, 0, PLASTER), box(len + 0.04, 0.12, 0.24, 0, 0.1 + h - 0.06, 0, TRIM));
    for (const k of g) parts.push((sideways ? k.rotateY(Math.PI / 2) : k).translate(x, 0, z));
  };
  wall(W + 0.2, ox, B, false, WALL_H);
  wall(D, L, oz, true, WALL_H);
  wall(D, R, oz, true, WALL_H);
  const side = (W - 1.4) / 2;
  wall(side, L + side / 2, F, false, 0.5);
  wall(side, R - side / 2, F, false, 0.5);
  // 조명 레일 (뒤·옆 벽 위) + 액자 칸마다 작은 검은 조명 (아래를 비추는 빛 고깔)
  parts.push(box(W - 0.4, 0.05, 0.05, ox, 3.26, B + 0.45, 0x2a2a2e), box(0.05, 0.05, D - 0.4, L + 0.45, 3.26, oz, 0x2a2a2e), box(0.05, 0.05, D - 0.4, R - 0.45, 3.26, oz, 0x2a2a2e));
  for (const f of GALLERY_FRAMES) {
    if (f.y > 1.5) continue;
    const g = [box(0.1, 0.12, 0.14, 0, 3.2, 0.45, 0x2a2a2e), cyl(0.06, 0.12, 0, 3.1, 0.5, 0x2a2a2e, 0.04, 10), cyl(0.05, 0.01, 0, 3.04, 0.5, 0xfff2c4, 0.05, 10)];
    for (const k of g) parts.push(onWall(k, f));
  }
  // 액자: 테 (금빛·나무 번갈아) · 흰 매트 · 아래 이름표 판 (이름 글씨는 따로 붙인다)
  GALLERY_FRAMES.forEach((f, i) => {
    const c = i % 3 === 1 ? WOOD : i % 3 === 2 ? 0x3a3a40 : GOLD, ow = PIC_W + 0.16 + FRAME * 2, oh = PIC_H + 0.16 + FRAME * 2;
    const g = [
      box(ow, FRAME, 0.06, 0, f.y + oh / 2 - FRAME / 2, 0.03, c), box(ow, FRAME, 0.06, 0, f.y - oh / 2 + FRAME / 2, 0.03, c),
      box(FRAME, oh, 0.06, -ow / 2 + FRAME / 2, f.y, 0.03, c), box(FRAME, oh, 0.06, ow / 2 - FRAME / 2, f.y, 0.03, c),
      box(PIC_W + 0.16, PIC_H + 0.16, 0.02, 0, f.y, 0.012, 0xfbf8f0), // 매트
      box(0.58, 0.15, 0.02, 0, f.y - oh / 2 - 0.12, 0.012, 0xf6efdc), // 이름표 판
    ];
    for (const k of g) parts.push(onWall(k, f));
  });
  // 가운데 깔개 (이젤 둘레): 테두리 + 안쪽 색 줄무늬
  parts.push(box(5.2, 0.015, 2.8, ox, 0.115, oz + 0.2, 0x5a7cb0), box(4.9, 0.016, 2.5, ox, 0.117, oz + 0.2, 0xe9dcc0));
  for (let i = 0; i < 5; i++) parts.push(box(4.9, 0.017, 0.12, ox, 0.119, oz - 0.8 + i * 0.5, [0xe8846a, 0xf0c050, 0x7cb87a, 0x6a9ad0, 0xc08ad0][i]));
  // ── 이젤 (뒤 다리 하나 + 앞 다리 둘 · 받침 · 캔버스: 그리다 만 해·언덕 그림 · 받침에 팔레트와 붓) ──
  { const { x, z } = GALLERY_EASEL, cz = z + 0.05;
    for (const s of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(0.05, 1.9, 0.05).rotateZ(s * 0.12).rotateX(-0.1).translate(x + s * 0.3, 0.95, cz + 0.06), WOOD));
    parts.push(paint(new THREE.BoxGeometry(0.05, 1.8, 0.05).rotateX(0.38).translate(x, 0.9, cz - 0.3), WOOD_D));
    parts.push(box(0.8, 0.05, 0.12, x, 0.78, cz + 0.12, WOOD_D), box(0.12, 0.04, 0.04, x, 1.78, cz + 0.02, WOOD_D)); // 받침 · 위 집게
    const cy = 1.25, cw = 0.84, ch = 0.64, fz = cz + 0.1;
    parts.push(paint(new THREE.BoxGeometry(cw, ch, 0.04).rotateX(-0.1).translate(x, cy, fz), 0xfbf8f0));
    const on = (w, h, dx, dy, c) => parts.push(paint(new THREE.BoxGeometry(w, h, 0.01).translate(dx, dy, 0.025).rotateX(-0.1).translate(x, cy, fz), c));
    on(cw - 0.06, ch * 0.5, 0, ch * 0.2, 0xa8d8f0); // 하늘
    on(cw - 0.06, ch * 0.32, 0, -ch * 0.28, 0x8ccf7a); // 언덕
    parts.push(paint(new THREE.CircleGeometry(0.08, 14).translate(0.22, 0.17, 0.032).rotateX(-0.1).translate(x, cy, fz), 0xffc84a)); // 해
    on(0.18, 0.12, -0.2, -0.08, 0xe8846a); on(0.12, 0.08, -0.2, 0.02, 0xc0503a); // 집 · 지붕
    // 팔레트 (받침 위) + 물감 방울 + 붓 둘
    parts.push(paint(new THREE.CylinderGeometry(0.13, 0.13, 0.015, 16).scale(1.3, 1, 1).translate(x - 0.18, 0.81, cz + 0.13), 0xd8b080));
    [[0xe84a4a, -0.05], [0xf0c040, 0.03], [0x4a8ae8, 0.1], [0x5ab85a, -0.1]].forEach(([c, dx], k) => parts.push(ball(0.022, x - 0.18 + dx, 0.825, cz + 0.11 + (k % 2) * 0.05, c, 1, 0.4, 1)));
    for (const [dx, c] of [[0.12, 0xe84a4a], [0.22, 0x4a8ae8]]) parts.push(paint(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 5).rotateZ(Math.PI / 2 - 0.2).translate(x + dx, 0.82, cz + 0.13), WOOD), ball(0.015, x + dx + 0.13, 0.85, cz + 0.13, c)); }
  // ── 이번 주 그림 전시대: 붉은 깔개 · 받침 · 다리 둘 · 큰 금빛 액자 · 위 간판 · 아래 이름표 판 · 모서리 금구슬 ──
  { const { x, z } = GALLERY_STAR, ow = STAR_W + 0.28, oh = STAR_H + 0.28;
    parts.push(box(1.7, 0.02, 1.3, x, 0.128, z + 0.85, 0xe0b24a), box(1.56, 0.022, 1.18, x, 0.13, z + 0.85, 0xb8423a));
    parts.push(box(1.6, 0.14, 0.46, x, 0.18, z, 0xfbf8f0), box(1.7, 0.05, 0.5, x, 0.27, z, GOLD));
    for (const s of [-1, 1]) parts.push(box(0.09, 2.2, 0.09, x + s * 0.6, 1.35, z - 0.06, WOOD_D));
    parts.push(box(ow, oh, 0.08, x, STAR_Y, z, GOLD), box(STAR_W + 0.08, STAR_H + 0.08, 0.03, x, STAR_Y, z + 0.04, 0xfbf8f0));
    parts.push(box(1.34, 0.3, 0.06, x, STAR_Y + oh / 2 + 0.2, z, 0xb8423a), box(1.3, 0.2, 0.06, x, 0.5, z + 0.02, GOLD));
    for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push(ball(0.09, x + a * ow / 2, STAR_Y + b * oh / 2, z + 0.02, 0xf5cc62)); }
  // ── 물감 탁자 (이젤 오른쪽): 상판 · 다리 · 물감 통 다섯 · 붓 꽂이 · 물통 ──
  { const x = -73.7, z = -180.4, y = 0.72;
    parts.push(box(0.8, 0.05, 0.6, x, y, z, WOOD));
    for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push(box(0.05, y - 0.1, 0.05, x + a * 0.34, 0.1 + (y - 0.1) / 2, z + b * 0.25, WOOD_D));
    [0xe84a4a, 0xf0a030, 0xf0d040, 0x5ab85a, 0x4a8ae8].forEach((c, k) => { const px = x - 0.28 + k * 0.14, pz = z - 0.12; parts.push(cyl(0.05, 0.1, px, y + 0.075, pz, 0xe8e4dc), cyl(0.045, 0.01, px, y + 0.13, pz, c)); });
    parts.push(cyl(0.06, 0.16, x + 0.2, y + 0.105, z + 0.14, 0x7a9ab8, 0.07)); // 붓 꽂이
    for (const [dx, c] of [[-0.02, 0xe84a4a], [0.02, 0xf0d040], [0, 0x4a8ae8]]) parts.push(paint(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 5).rotateZ(dx * 6).translate(x + 0.2 + dx, y + 0.3, z + 0.14), WOOD), ball(0.016, x + 0.2 + dx * 3.5, y + 0.46, z + 0.14, c));
    parts.push(cyl(0.07, 0.12, x - 0.15, y + 0.085, z + 0.14, 0xcfe6f4), cyl(0.06, 0.01, x - 0.15, y + 0.14, z + 0.14, 0x8ab8d8)); }
  // ── 감상 의자 둘 (뒤 벽을 보는 긴 의자: 다리 넷 + 방석) ──
  for (const x of [-79.5, -70.5]) {
    const z = -179.4;
    parts.push(box(1.7, 0.08, 0.5, x, 0.46, z, WOOD), box(1.6, 0.06, 0.42, x, 0.53, z, 0x6a8ab8));
    for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push(box(0.06, 0.38, 0.06, x + a * 0.75, 0.29, z + b * 0.19, WOOD_D));
  }
  // ── 앞 구석 화분 (둥근 잎) ──
  for (const x of [-82.4, -67.6]) {
    const z = -175.6;
    parts.push(cyl(0.22, 0.4, x, 0.3, z, 0xd8d0c4, 0.26), cyl(0.24, 0.03, x, 0.5, z, 0xbcb4a8));
    for (let k = 0; k < 6; k++) parts.push(ball(0.16 + rand() * 0.06, x + (rand() - 0.5) * 0.3, 0.72 + rand() * 0.35, z + (rand() - 0.5) * 0.3, k % 2 ? 0x5a9a4a : 0x6aae58));
  }
  // 뒤 벽 위 가운데: 팔레트 장식 (나무 팔레트 + 물감 방울)
  { const y = 3.08, z = B + 0.14;
    parts.push(paint(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 18).rotateX(Math.PI / 2).scale(1.4, 1, 1).translate(ox, y, z), 0xd8b080));
    [0xe84a4a, 0xf0c040, 0x4a8ae8, 0x5ab85a, 0xc08ad0].forEach((c, k) => parts.push(ball(0.04, ox - 0.16 + k * 0.08, y + (k % 2 ? 0.07 : -0.04), z + 0.03, c, 1, 1, 0.4))); }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

// 이름표 글씨 (작은 캔버스 그림) · px 글자 크기
function nameTexture(text, { w = 256, h = 56, px = 42, bg = '#f6efdc', ink = '#4a3a2a' } = {}) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = ink;
  g.font = `bold ${px}px 'Maplestory', 'Malgun Gothic', sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const lines = text.split('\n');
  lines.forEach((s, i) => fillTextEmoji(g, s, w / 2, h / 2 + 2 + (i - (lines.length - 1) / 2) * px * 1.5, () => { tex.needsUpdate = true; }));
  return tex;
}

export function createGalleryView(scene) {
  let group = null;
  const slots = []; // 액자마다 { pic, tag, img, name }
  let gallery = {}, best = null, star = null; // best: 이번 주 그림 · star: 전시대의 { pic, tag }
  const loader = new THREE.TextureLoader();
  const blank = basic(0xf3eee2);
  function build() {
    const mesh = addOutline(new THREE.Mesh(roomGeometry(), vertexColorToon), 0.02);
    mesh.frustumCulled = false;
    group = new THREE.Group();
    group.add(mesh);
    const picG = new THREE.PlaneGeometry(PIC_W, PIC_H), tagG = new THREE.PlaneGeometry(0.54, 0.118);
    GALLERY_FRAMES.forEach((f) => {
      const oh = PIC_H + 0.16 + FRAME * 2;
      const pic = new THREE.Mesh(picG, blank), tag = new THREE.Mesh(tagG, blank);
      for (const [m, y, off] of [[pic, f.y, 0.026], [tag, f.y - oh / 2 - 0.12, 0.024]]) {
        m.rotation.y = ROT[f.face];
        m.position.set(f.x + (f.face === 'x+' ? off : f.face === 'x-' ? -off : 0), y, f.z + (f.face === 'z' ? off : 0));
        m.frustumCulled = false;
        group.add(m);
      }
      tag.visible = false;
      slots.push({ pic, tag, img: null, name: null });
    });
    const flat = (w, h, y, off, map) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic(0xffffff, { map }));
      m.position.set(GALLERY_STAR.x, y, GALLERY_STAR.z + off);
      m.frustumCulled = false;
      group.add(m);
      return m;
    };
    flat(1.26, 0.24, STAR_Y + STAR_H / 2 + 0.34, 0.034, nameTexture('이번 주 그림', { w: 504, h: 96, px: 70, bg: '#b8423a', ink: '#fff3cf' }));
    star = { pic: flat(STAR_W, STAR_H, STAR_Y, 0.06, null), tag: flat(1.22, 0.14, 0.5, 0.054, null) };
    scene.add(group);
    paintAll();
    paintBest();
  }
  // 거는 차례대로 액자에 그림·이름 (바뀐 것만 다시 읽는다)
  function paintAll() {
    if (!group) return;
    const order = hangOrder(gallery);
    slots.forEach((s, i) => {
      const e = order[i]?.[1];
      if ((e?.img ?? null) !== s.img) {
        if (s.pic.material !== blank) { s.pic.material.map?.dispose(); s.pic.material.dispose(); }
        s.img = e?.img ?? null;
        if (s.img) {
          const tex = loader.load(s.img);
          tex.colorSpace = THREE.SRGBColorSpace;
          s.pic.material = basic(0xffffff, { map: tex });
        } else s.pic.material = blank;
      }
      if ((e?.n ?? null) !== s.name) {
        if (s.tag.material !== blank) { s.tag.material.map?.dispose(); s.tag.material.dispose(); }
        s.name = e?.n ?? null;
        s.tag.material = s.name ? basic(0xffffff, { map: nameTexture(s.name) }) : blank;
        s.tag.visible = !!s.name;
      }
    });
  }
  function paintBest() {
    if (!star) return;
    const put = (m, map) => { m.material.map?.dispose(); m.material.dispose(); m.material = basic(0xffffff, { map }); };
    const pic = best ? loader.load(best.img) : nameTexture('좋아요를 가장 많이\n받은 그림이\n다음 주에 여기 걸려요', { w: 480, h: 360, px: 40 });
    pic.colorSpace = THREE.SRGBColorSpace;
    put(star.pic, pic);
    put(star.tag, nameTexture(best ? `${best.n} · 좋아요 ${best.like}개` : '친구 그림에 좋아요를 눌러요', { w: 488, h: 56, px: 36 }));
  }
  return {
    show(v) {
      if (v && !group) build();
      if (group) group.visible = !!v;
    },
    update(g) { gallery = g ?? {}; paintAll(); },
    setBest(b) { if (b !== best) { best = b; paintBest(); } },
  };
}
