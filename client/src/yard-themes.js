// 건물마다 고유한 마당 그림 (docs/건물_터_바닥_설계.md 11장): 터 바닥 3단계(건물 마당)·4단계(완성)
// 이름·재료는 shared/decor.js YARD_THEME. 여기는 그림만: client/src/decor.js paveParts 가 그리기 도구 d 를 넘긴다.
//   d.tileSlab(w, dd, x, z, c, ry)  바닥 돌 (바탕판 위로 살짝 솟음 · 나무·물·건물 밑은 알아서 뺀다)
//   d.box(w, dd, x, z, h0, h1, c, ry, top)  바닥 윗면 기준 높이 h0~h1 상자 (top: 윗면 배율)
//   d.ngon(x, z, r, n, h0, h1, c, rot, sx, top)  n각 기둥 (sx: 한쪽으로 납작하게)
//   d.poly(pts, h0, h1, c)  볼록 다각형 (점 차례는 알아서 맞춘다)
//   d.flat(...)  = 높이 없는 무늬 (h0 = h1 = lift): d.ngon(…, lift, lift, …) 처럼 쓴다
//   d.has(x, z) 내 칸인가 · d.rand · d.pick · d.dark(c, t) · d.step (3·4)
//   d.gate {x, z} 들목 가운데 (터 선 위) · d.door {x, z} 문 앞 (건물 몸통 가장자리) · d.inX, d.inZ 안쪽 방향 · d.axX, d.axZ 앞면을 따라가는 방향
//   d.mid {x, z} 문 앞 무늬 자리 · d.rect [x0, x1, z0, z1] · d.holeDist(x, z) 건물에서 떨어진 거리 · d.along 판자 길이가 x 방향인가
// 테마 하나: style (바탕판 줄눈·가장자리 돌 색) · tile(d, x, z, ix, iz) 0.5m 칸마다 · floor(d) 한 번 (육각·디딤돌처럼 칸에 안 맞는 것)
//   extra(d) 4단계 문 앞 무늬 · base(d, g) 테두리 0.5m 조각마다 (g = {x, z, horiz, L, inX, inZ}) · post(d, x, z, g) 4단계 기둥 (줄 끝·모퉁이·들목, every m 마다)
//   span(d, a, b) 4단계 기둥 사이 (사슬·밧줄·실)
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

// 문 앞 길: 들목에서 문까지 일정한 간격으로 f(x, z, i) 를 부른다
function gatePath(d, gap, f) {
  const L = Math.hypot(d.door.x - d.gate.x, d.door.z - d.gate.z);
  const n = Math.max(1, Math.floor((L - 0.2) / gap));
  for (let i = 0; i <= n; i++) {
    const t = 0.25 + ((L - 0.5) * i) / n;
    f(d.gate.x + d.inX * t, d.gate.z + d.inZ * t, i, n);
  }
}
// 늘어진 줄 (사슬·밧줄): a → b 사이를 작은 마디로, 가운데가 처지게
function droop(d, a, b, h, sag, link, w, cs) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 0.3 || L > 4) return;
  const n = Math.max(2, Math.round(L / link)), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, y = h - sag * 4 * t * (1 - t);
    d.box((L / n) * 0.85, w, lerp(a[0], b[0], t), lerp(a[1], b[1], t), y - w * 0.6, y, cs[i % cs.length], ry);
  }
}
// 바늘 모양 (가운데 → 끝이 뾰족한 연 모양): 나침반·바람 장미·별
function kite(d, x, z, ang, r0, r1, half, lift, c) {
  const ax = Math.cos(ang), az = Math.sin(ang), px = -az, pz = ax;
  d.poly([[x, z], [x + ax * r0 + px * half, z + az * r0 + pz * half], [x + ax * r1, z + az * r1], [x + ax * r0 - px * half, z + az * r0 - pz * half]], lift, lift, c);
}
// 0.5m 칸 하나를 두 장 벽돌로 (칸마다 방향을 바꿔 바구니 엮기): cH 가로 벽돌 색 · cV 세로 벽돌 색
function basket(d, x, z, ix, iz, cH, cV) {
  if ((ix + iz) % 2) for (const o of [-1, 1]) d.tileSlab(0.47, 0.21, x, z + o * 0.125, cH());
  else for (const o of [-1, 1]) d.tileSlab(0.21, 0.47, x + o * 0.125, z, cV());
}
// 1m 큰 판석: 칸 넷이 다 내 칸이면 왼쪽 위 칸이 한 장을 놓고, 아니면 칸마다 작은 판
function bigStone(d, x, z, ix, iz, c, after) {
  const ax = ix - (((ix % 2) + 2) % 2), az = iz - (((iz % 2) + 2) % 2), cx = (ax + 1) * 0.5, cz = (az + 1) * 0.5;
  const all = d.has(cx - 0.25, cz - 0.25) && d.has(cx + 0.25, cz - 0.25) && d.has(cx - 0.25, cz + 0.25) && d.has(cx + 0.25, cz + 0.25);
  if (!all) { d.tileSlab(0.46, 0.46, x, z, c()); return; }
  if (ix !== ax || iz !== az) return;
  d.tileSlab(0.96, 0.96, cx, cz, c());
  after?.(cx, cz);
}
// 판자 (판자 길이 방향 = d.along ? x : z): 칸마다 두 줄 · 판자 하나가 칸 둘 길이, 줄마다 반씩 어긋남 · w 판자 너비
function planks(d, x, z, ix, iz, w, c) {
  const ia = d.along ? ix : iz, ic = d.along ? iz : ix;
  for (const sIdx of [0, 1]) {
    const lane = ic * 2 + sIdx, off = (sIdx - 0.5) * 0.25;
    const step = (k) => (d.along ? [x + k * 0.5, z] : [x, z + k * 0.5]);
    const put = (len, k) => { const [px, pz] = step(k); d.tileSlab(d.along ? len : w, d.along ? w : len, d.along ? px : px + off, d.along ? pz + off : pz, c()); };
    if ((ia + lane) % 2 === 0) { if (d.has(...step(1))) put(0.98, 0.5); else put(0.48, 0); }
    else if (!d.has(...step(-1))) put(0.48, 0);
  }
}

const WOOD = [0xc99a64, 0xbb8b57, 0xd4a872, 0xb07f4c];
const PAINT = [0xe07a5f, 0xf2cc8f, 0x81b29a, 0x4a86c5, 0xe9c46a, 0xb98ad9, 0xf4a6a6, 0x6cc0c0];
const FLOWERS = [0xff7a8a, 0xffd25a, 0xb98ad9, 0xffffff, 0xff9a5a];
const CAPSULE = [0xf07a94, 0xffcf4a, 0x6ec2e8, 0x86cf7a, 0xa98fd8];
// 위에서 본 뽑기 캡슐: 흰 동그라미 위에 색 반쪽 + 가운데 띠
function capsule(d, x, z, r, lift, c, rot) {
  d.ngon(x, z, r, 14, lift, lift, 0xffffff);
  d.poly(Array.from({ length: 8 }, (_, i) => { const a = rot + (i / 7) * Math.PI; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; }), lift + 0.002, lift + 0.002, c);
  d.box(r * 1.96, r * 0.16, x, z, lift + 0.004, lift + 0.004, 0x6a5a80, -rot);
}

export const YARD_THEMES = {
  // 상점: 크림·밤색 바둑판 타일 · 완성: 문 앞 반원 깔개 · 테두리: 밤색 나무 턱 → 줄무늬 천 띠 간판 기둥·화분
  shop: {
    style: { cell: 0.5, c: [0xeedfc0], edge: 0x7a5a40, grout: 0x6e5038 },
    tile(d, x, z, ix, iz) { d.tileSlab(0.47, 0.47, x, z, (ix + iz) % 2 ? d.pick([0xeedfc0, 0xe8d8b6, 0xf2e5c9]) : d.pick([0x9a6a48, 0x8f6142, 0xa37352])); },
    extra(d) {
      const cx = d.gate.x + d.inX * 0.2, cz = d.gate.z + d.inZ * 0.2, base = Math.atan2(d.inZ, d.inX);
      [[1.15, 0xa8443a, 0.006], [0.88, 0xf0d9a8, 0.008], [0.55, 0xb8524a, 0.01]].forEach(([r, c, lift]) => {
        const pts = [[cx, cz]];
        for (let i = 0; i <= 12; i++) { const a = base - Math.PI / 2 + (Math.PI * i) / 12; pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
        d.poly(pts, lift, lift, c);
      });
    },
    base(d, g) {
      d.box(g.L - 0.02, 0.16, g.x, g.z, -0.02, 0.11, d.pick([0x8a6440, 0x7e5a38, 0x94704a]), g.ry);
      d.box(g.L - 0.02, 0.1, g.x, g.z, 0.11, 0.125, 0xb08058, g.ry);
      if (d.step === 4 && d.rand() < 0.18) { // 턱 위 화분
        const x = g.x + g.inX * 0.18, z = g.z + g.inZ * 0.18;
        d.ngon(x, z, 0.09, 6, 0, 0.13, 0xc46a48, 0, 1, 0.8);
        d.ngon(x, z, 0.1, 6, 0.13, 0.22, 0x6aa84a, 0.4, 1, 0.5);
        d.ngon(x, z, 0.035, 5, 0.22, 0.24, d.pick(FLOWERS));
      }
    },
    post(d, x, z) {
      d.box(0.13, 0.13, x, z, 0, 0.52, 0x7e5a38);
      [[0.26, 0xb8524a], [0.32, 0xf0e0c0], [0.38, 0xb8524a], [0.44, 0xf0e0c0]].forEach(([y, c]) => d.box(0.16, 0.16, x, z, y, y + 0.06, c));
      d.box(0.17, 0.17, x, z, 0.52, 0.56, 0x6a4a30);
    },
  },
  // 작업장: 검푸른 점판암 판을 들쭉날쭉 · 그을음 · 완성: 리벳 박은 둥근 쇠판 · 테두리: 쇠띠 두른 각목 → 모루 모양 모퉁이 돌
  smithy: {
    style: { cell: 0.5, c: [0x58626e], edge: 0x3a4048, grout: 0x2f353c },
    tile(d, x, z) {
      d.tileSlab(0.42 + d.rand() * 0.05, 0.41 + d.rand() * 0.06, x + (d.rand() - 0.5) * 0.03, z + (d.rand() - 0.5) * 0.03, d.pick([0x4f5a66, 0x58626e, 0x46505b, 0x5d6672]), (d.rand() - 0.5) * 0.12);
      if (d.rand() < 0.07) d.ngon(x, z, 0.14 + d.rand() * 0.14, 7, 0.004, 0.004, 0x2a2e33, d.rand() * 6, 0.7);
    },
    extra(d) {
      d.medal(() => {
        const { x, z } = d.mid;
        d.ngon(x, z, 0.58, 16, -0.01, 0.018, 0x3b3f44);
        d.ngon(x, z, 0.46, 16, 0.022, 0.022, 0x4c5157);
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; d.ngon(x + Math.cos(a) * 0.52, z + Math.sin(a) * 0.52, 0.035, 5, 0.018, 0.035, 0x9aa0a6); }
        for (let i = 0; i < 5; i++) { const a = d.rand() * 6, r = 0.9 + d.rand() * 0.6; d.box(0.5, 0.02, x + Math.cos(a) * r, z + Math.sin(a) * r, 0.004, 0.004, 0x7a838c, d.rand() * 3); }
      });
    },
    base(d, g) {
      d.box(g.L - 0.02, 0.18, g.x, g.z, -0.02, 0.14, d.pick([0x6e5034, 0x664a30, 0x76583a]), g.ry);
      d.box(0.05, 0.19, g.x, g.z, -0.02, 0.145, 0x50555c, g.ry);
    },
    post(d, x, z) { // 모루 모양 돌 + 기대 둔 쇠 막대
      d.box(0.26, 0.22, x, z, 0, 0.16, 0x4a4f55);
      d.box(0.42, 0.2, x, z, 0.16, 0.26, 0x5a6068, 0, 0.92);
      for (const o of [-0.08, 0, 0.08]) d.box(0.04, 0.04, x + o, z + 0.15, 0, 0.34 + o, 0x7a8088);
    },
    every: 3,
  },
  // 마을회관: 반듯한 화강 큰 판석 · 완성: 문까지 진한 판석 길 + 마을 문장 · 테두리: 화강 경계석 두 줄 → 돌 공 기둥과 늘어진 쇠사슬
  townhall: {
    style: { cell: 0.5, c: [0xd9d4c8], edge: 0x8f897e, grout: 0x9e978a },
    tile(d, x, z, ix, iz) { bigStone(d, x, z, ix, iz, () => d.pick([0xd9d4c8, 0xcfc9bc, 0xe2ddd2, 0xc6c0b3])); },
    extra(d) {
      gatePath(d, 0.6, (x, z) => d.box(d.axX ? 1.15 : 0.55, d.axX ? 0.55 : 1.15, x, z, 0.006, 0.006, d.pick([0xa8a195, 0x9e978a])));
      d.medal(() => {
        const { x, z } = d.mid;
        d.ngon(x, z, 0.95, 20, 0.009, 0.009, 0x8a8478);
        d.ngon(x, z, 0.8, 20, 0.011, 0.011, 0xe8e2d4);
        d.ngon(x, z, 0.62, 20, 0.013, 0.013, 0x9b8f73);
        for (let i = 0; i < 5; i++) kite(d, x, z, (i / 5) * TAU - Math.PI / 2, 0.2, 0.52, 0.16, 0.015, 0xd8b45a);
      });
    },
    base(d, g) {
      d.box(g.L - 0.035, 0.24, g.x, g.z, -0.02, 0.15, d.pick([0x9f9a90, 0xa8a398, 0x958f85]), g.ry, 0.94);
      d.box(g.L - 0.03, 0.2, g.x + g.inX * 0.23, g.z + g.inZ * 0.23, -0.02, 0.04, d.pick([0x8a857c, 0x827d74]), g.ry);
    },
    post(d, x, z) {
      d.box(0.3, 0.3, x, z, 0, 0.42, 0xd6d0c4);
      d.box(0.36, 0.36, x, z, 0.42, 0.47, 0xe6e0d4);
      d.ngon(x, z, 0.12, 8, 0.47, 0.55, 0xd0cabe, 0, 1, 1.2);
      d.ngon(x, z, 0.145, 8, 0.55, 0.63, 0xd8d2c6, 0, 1, 0.45);
    },
    span(d, a, b) { droop(d, a, b, 0.4, 0.13, 0.12, 0.035, [0x4a4e54, 0x5a5e64]); },
    every: 2.5,
  },
  // 가구 공방: 문 방향으로 나란한 나무 마루 · 완성: 톱밥 · 테두리: 반쪽 통나무 턱 → 통나무 토막 기둥
  workshop: {
    style: { cell: 0.5, c: WOOD, edge: 0x8a6440, grout: 0x6e5034 },
    tile(d, x, z, ix, iz) { planks(d, x, z, ix, iz, 0.22, () => (d.rand() < 0.08 ? d.pick([0x9a6a3e, 0xe0b880]) : d.pick(WOOD))); },
    extra(d) {
      for (let i = 0; i < 60; i++) {
        const a = d.rand() * TAU, r = 0.3 + d.rand() * 1.4, x = d.door.x + d.inX * 0.6 + Math.cos(a) * r, z = d.door.z + d.inZ * 0.6 + Math.sin(a) * r;
        if (d.has(x, z)) d.ngon(x, z, 0.025 + d.rand() * 0.04, 5, 0.004, 0.004, d.pick([0xead6ae, 0xf2e2c0, 0xdcc49a]), d.rand() * 6);
      }
    },
    base(d, g) {
      d.box(g.L, 0.24, g.x, g.z, -0.02, 0.1, d.pick([0x8a6440, 0x7e5a38]), g.ry);
      d.box(g.L, 0.15, g.x, g.z, 0.1, 0.15, 0x9c7448, g.ry, 0.8);
    },
    post(d, x, z) {
      d.ngon(x, z, 0.16, 8, 0, 0.36, 0x7a5636, d.rand());
      d.ngon(x, z, 0.14, 8, 0.36, 0.365, 0xd9b27c, d.rand());
      d.ngon(x, z, 0.05, 8, 0.365, 0.37, 0xb08850);
    },
  },
  // 꽃집: 잔디 바탕 + 굽은 디딤돌 · 완성: 가장자리 꽃 · 테두리: 흙·풀 꽃밭 턱 → 꽃과 덩굴 기둥
  seed: {
    style: { cell: 0.5, c: [0x86c060], edge: 0x6a8a48, grout: 0x86c060 },
    tile(d, x, z) { // 깎은 잔디: 1m 마다 밝은 줄·짙은 줄 (그냥 풀밭과 달리 손질한 마당으로 보이게)
      const a = (x - d.gate.x) * d.axX + (z - d.gate.z) * d.axZ, dark = ((Math.floor(a + 0.5) % 2) + 2) % 2;
      d.tileSlab(0.5, 0.5, x, z, dark ? d.pick([0x6fae4e, 0x6aa84a]) : d.pick([0x9fd473, 0xa6d97c]));
    },
    floor(d) {
      gatePath(d, 0.55, (x, z, i) => {
        const w = Math.sin(i * 1.3) * 0.32;
        d.ngon(x + d.axX * w, z + d.axZ * w, 0.2 + d.rand() * 0.05, 7, -0.01, 0.035, d.pick([0xd8cfbd, 0xcfc6b4, 0xe2dacb]), d.rand() * 6, 0.85, 0.85);
      });
    },
    extra(d) {
      const [x0, x1, z0, z1] = d.rect;
      for (let i = 0; i < 160; i++) {
        const side = Math.floor(d.rand() * 4), t = d.rand(), m = 0.35 + d.rand() * 0.55;
        const x = side === 0 ? x0 + m : side === 1 ? x1 - m : lerp(x0, x1, t), z = side === 2 ? z0 + m : side === 3 ? z1 - m : lerp(z0, z1, t);
        if (!d.has(x, z) || Math.hypot(x - d.gate.x, z - d.gate.z) < 1.5) continue;
        if (d.rand() < 0.5) d.ngon(x, z, 0.08, 5, 0.03, 0.09, 0x5f9a44, d.rand() * 6, 1, 0.5);
        else { d.ngon(x, z, 0.05, 5, 0.04, 0.06, d.pick(FLOWERS), d.rand() * 6); d.ngon(x, z, 0.018, 5, 0.06, 0.065, 0xffd84a); }
      }
    },
    base(d, g) {
      d.box(g.L, 0.3, g.x, g.z, -0.02, 0.06, 0x7a5a3c, g.ry);
      for (const o of [-0.13, 0.12]) d.ngon(g.x + (g.horiz ? o : 0), g.z + (g.horiz ? 0 : o), 0.1, 5, 0.06, 0.15, d.pick([0x5f9a44, 0x6aa84a]), d.rand() * 6, 1, 0.6);
      if (d.step === 4) for (let i = 0; i < 3; i++) {
        const o = (d.rand() - 0.5) * g.L * 0.9, x = g.x + (g.horiz ? o : (d.rand() - 0.5) * 0.15), z = g.z + (g.horiz ? (d.rand() - 0.5) * 0.15 : o);
        d.ngon(x, z, 0.045, 5, 0.12, 0.17, d.pick(FLOWERS), d.rand() * 6);
      }
    },
    post(d, x, z) {
      d.box(0.11, 0.11, x, z, 0, 0.46, 0x8a6440);
      for (const [y0, y1] of [[0.08, 0.16], [0.22, 0.3], [0.36, 0.46]]) d.ngon(x, z, 0.1, 6, y0, y1, d.pick([0x5f9a44, 0x6aa84a]), y0 * 9, 1, 0.9);
      d.ngon(x, z, 0.06, 5, 0.46, 0.5, d.pick(FLOWERS));
    },
  },
  // 약국: 연두·흰 육각 타일 · 완성: 귀퉁이 약초 화단 + 초록 십자 · 테두리: 흰 돌 경계석 → 약초 화분·십자 기둥
  pharmacy: {
    style: { cell: 0.5, c: [0xcfe8bf], edge: 0xd8dcd0, grout: 0x9fb59a },
    floor(d) {
      const r = 0.17, dx = Math.sqrt(3) * r, dz = 1.5 * r, [x0, x1, z0, z1] = d.rect;
      for (let j = Math.floor(z0 / dz) - 1; j * dz < z1 + dz; j++) for (let i = Math.floor(x0 / dx) - 1; i * dx < x1 + dx; i++) {
        const x = i * dx + (j % 2 ? dx / 2 : 0), z = j * dz;
        if (!d.has(x, z)) continue;
        d.tileHex(x, z, r - 0.018, (((i + 2 * j) % 3) + 3) % 3 === 0 ? d.pick([0xf4f6ee, 0xeef2e6]) : d.pick([0xcfe8bf, 0xbfe0ae, 0xc6e4b6]));
      }
    },
    extra(d) {
      const [x0, x1, z0, z1] = d.rect;
      for (const [cx, cz] of [[x0 + 0.85, z0 + 0.85], [x1 - 0.85, z0 + 0.85], [x0 + 0.85, z1 - 0.85], [x1 - 0.85, z1 - 0.85]]) {
        if (!d.has(cx, cz) || Math.hypot(cx - d.gate.x, cz - d.gate.z) < 1.6) continue;
        d.box(0.9, 0.9, cx, cz, 0.008, 0.008, 0x6d5038);
        for (let i = 0; i < 6; i++) d.ngon(cx + (d.rand() - 0.5) * 0.6, cz + (d.rand() - 0.5) * 0.6, 0.1, 5, 0.01, 0.13, d.pick([0x5fae5a, 0x7cc06a, 0x4f9a50]), d.rand() * 6, 1, 0.45);
      }
      d.medal(() => {
        const { x, z } = d.mid;
        d.ngon(x, z, 0.55, 18, 0.009, 0.009, 0xf6f8f2);
        d.box(0.78, 0.25, x, z, 0.012, 0.012, 0x4fa860);
        d.box(0.25, 0.78, x, z, 0.013, 0.013, 0x4fa860);
      });
    },
    base(d, g) {
      d.box(g.L - 0.04, 0.22, g.x, g.z, -0.02, 0.13, d.pick([0xeeeee6, 0xe4e6dc, 0xf4f4ee]), g.ry, 0.92);
      if (d.step === 4 && (Math.round(g.x * 2 + g.z * 2) % 2 === 0)) {
        const x = g.x + g.inX * 0.24, z = g.z + g.inZ * 0.24;
        d.ngon(x, z, 0.085, 6, 0, 0.13, 0xf0f0ea, 0, 1, 1.1);
        d.ngon(x, z, 0.1, 6, 0.13, 0.24, d.pick([0x5fae5a, 0x7cc06a]), 0.3, 1, 0.45);
      }
    },
    post(d, x, z) {
      d.box(0.15, 0.15, x, z, 0, 0.42, 0xf2f2ec);
      d.box(0.28, 0.08, x, z, 0.42, 0.46, 0x4fa860);
      d.box(0.08, 0.28, x, z, 0.42, 0.461, 0x4fa860);
    },
  },
  // 제련소: 붉은 내화 벽돌 엮어 깔기 · 건물 가까이 검게 그을림 · 완성: 쇳물 홈 + 검은 쇠판 · 테두리: 그을린 벽돌 두 단 → 쇠 통·숯
  forge: {
    style: { cell: 0.5, c: [0xa84a32], edge: 0x5a3a30, grout: 0x4a3028 },
    tile(d, x, z, ix, iz) {
      const t = Math.max(0, 1 - d.holeDist(x, z) / 2.6) * 0.65, c = () => d.dark(d.pick([0xa84a32, 0x9a4030, 0xb85a3c, 0xa0503a]), t + d.rand() * 0.12);
      basket(d, x, z, ix, iz, c, c);
    },
    extra(d) {
      d.medal(() => {
        const { x, z } = d.mid, len = d.axX ? d.rect[1] - d.rect[0] - 1.4 : d.rect[3] - d.rect[2] - 1.4;
        d.box(d.axX ? len : 0.13, d.axX ? 0.13 : len, d.door.x + d.inX * 0.45, d.door.z + d.inZ * 0.45, 0.005, 0.005, 0x2a2624);
        d.box(0.85, 0.85, x, z, -0.005, 0.016, 0x34373b);
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) d.ngon(x + a * 0.33, z + b * 0.33, 0.035, 5, 0.016, 0.032, 0x7a8088);
      });
    },
    base(d, g) {
      d.box(g.L - 0.03, 0.24, g.x, g.z, -0.02, 0.1, d.dark(d.pick([0xa84a32, 0x9a4030]), 0.3), g.ry);
      d.box(g.L - 0.03, 0.2, g.x, g.z, 0.1, 0.2, d.dark(d.pick([0xa84a32, 0xb85a3c]), 0.45), g.ry);
      if (d.step === 4 && d.rand() < 0.25) d.ngon(g.x + (d.rand() - 0.5) * 0.3 * (g.horiz ? 1 : 0), g.z + (d.rand() - 0.5) * 0.3 * (g.horiz ? 0 : 1), 0.05, 5, 0.2, 0.25, 0x222222, d.rand() * 6, 1, 0.6);
    },
    post(d, x, z) {
      d.ngon(x, z, 0.15, 8, 0, 0.27, 0x3e4247, 0, 1, 1.06);
      d.ngon(x, z, 0.13, 8, 0.27, 0.271, 0x1e1e1e);
      d.ngon(x, z, 0.06, 6, 0.271, 0.275, 0xe0602a);
    },
  },
  // 미용실: 분홍 마름모 (흰 줄눈) · 완성: 문 앞 꽃잎 무늬 · 테두리: 분홍 둥근 돌 → 리본 띠·줄무늬 기둥
  salon: {
    style: { cell: 0.5, c: [0xf3b8c4], edge: 0xe9a6b4, grout: 0xfbf3f0 },
    tile(d, x, z, ix, iz) { d.tileSlab(0.33, 0.33, x, z, (ix + iz) % 2 ? d.pick([0xf3b8c4, 0xf6c4ce]) : d.pick([0xe896a8, 0xe48aa0]), Math.PI / 4); },
    extra(d) {
      d.medal(() => {
        const { x, z } = d.mid;
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; d.ngon(x + Math.cos(a) * 0.38, z + Math.sin(a) * 0.38, 0.32, 10, 0.009, 0.009, 0xf7a6b8, a, 0.45); }
        d.ngon(x, z, 0.2, 12, 0.012, 0.012, 0xfff3c4);
      });
    },
    base(d, g) {
      for (const o of [-0.125, 0.125]) d.ngon(g.x + (g.horiz ? o : 0), g.z + (g.horiz ? 0 : o), 0.11, 8, -0.02, 0.1, d.pick([0xf0b7c2, 0xe8a8b6, 0xf6c8d0]), 0.2, 1, 0.72);
      if (d.step === 4) d.box(g.L, 0.05, g.x, g.z, 0.1, 0.112, 0xffffff, g.ry);
    },
    post(d, x, z) {
      for (let i = 0; i < 6; i++) d.ngon(x, z, 0.07, 8, i * 0.08, i * 0.08 + 0.08, i % 2 ? 0xffffff : 0xd8404a, i * 0.4);
      d.ngon(x, z, 0.09, 8, 0.48, 0.53, 0xd9d9d9, 0, 1, 0.7);
    },
  },
  // 옷가게: 남색·크림 벽돌 엮기 (천 짜임) · 완성: 문 앞 런웨이 띠 · 테두리: 남색 둥근 턱 → 실패 기둥과 색실
  clothes: {
    style: { cell: 0.5, c: [0x46598a], edge: 0x3a4870, grout: 0x8f8a80 },
    tile(d, x, z, ix, iz) { basket(d, x, z, ix, iz, () => d.pick([0x3f4f7a, 0x46598a, 0x4a5c8c]), () => d.pick([0xe9dcc0, 0xdccfb2, 0xe4d6ba])); },
    extra(d) {
      gatePath(d, 0.5, (x, z) => {
        d.box(d.axX ? 1.1 : 0.52, d.axX ? 0.52 : 1.1, x, z, 0.006, 0.006, 0x8a2f3a);
        for (const s of [-1, 1]) d.box(d.axX ? 0.04 : 0.52, d.axX ? 0.52 : 0.04, x + d.axX * s * 0.6, z + d.axZ * s * 0.6, 0.008, 0.008, 0xf0e2c4);
      });
    },
    base(d, g) { d.box(g.L, 0.22, g.x, g.z, -0.02, 0.12, d.pick([0x34416a, 0x3a4870]), g.ry, 0.78); },
    post(d, x, z) {
      d.ngon(x, z, 0.13, 8, 0, 0.05, 0xb08858);
      d.ngon(x, z, 0.085, 8, 0.05, 0.3, d.pick([0xd8404a, 0xe8b84a, 0x4a86c5, 0x7cc06a]));
      d.ngon(x, z, 0.13, 8, 0.3, 0.35, 0xb08858);
    },
    span(d, a, b) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.3 || L > 4) return;
      d.box(L, 0.022, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.3, 0.32, d.pick([0xd8404a, 0xe8b84a, 0x4a86c5]), -Math.atan2(b[1] - a[1], b[0] - a[0]));
    },
    every: 2,
  },
  // 박물관: 흰·회색 대리석 큰 판 (결 무늬) · 완성: 나침반 상감 · 테두리: 대리석 경계석 → 유물 올린 받침대
  museum: {
    style: { cell: 0.5, c: [0xf2f0ea], edge: 0xc8c4ba, grout: 0xbcb8ae },
    tile(d, x, z, ix, iz) {
      bigStone(d, x, z, ix, iz, () => d.pick([0xf2f0ea, 0xe6e3dc, 0xedeae3, 0xd8d6d0]), (cx, cz) => {
        d.box(0.8, 0.014, cx + (d.rand() - 0.5) * 0.2, cz + (d.rand() - 0.5) * 0.2, 0.004, 0.004, 0xb8b4ac, d.rand() * 3);
      });
    },
    extra(d) {
      d.medal(() => {
        const { x, z } = d.mid;
        d.ngon(x, z, 0.85, 24, 0.008, 0.008, 0x9a958a);
        d.ngon(x, z, 0.75, 24, 0.01, 0.01, 0xf4f2ec);
        for (let i = 0; i < 4; i++) kite(d, x, z, (i / 4) * TAU - Math.PI / 2, 0.14, i === 0 ? 0.7 : 0.6, 0.12, 0.013, i === 0 ? 0xa04040 : 0x4a5568);
        for (let i = 0; i < 4; i++) kite(d, x, z, (i / 4) * TAU - Math.PI / 4, 0.1, 0.36, 0.07, 0.012, 0x8a93a2);
        d.ngon(x, z, 0.06, 8, 0.016, 0.016, 0xd8b45a);
      });
    },
    base(d, g) { d.box(g.L - 0.03, 0.24, g.x, g.z, -0.02, 0.14, d.pick([0xf0eee8, 0xe8e6e0]), g.ry, 0.94); },
    post(d, x, z) {
      d.box(0.32, 0.32, x, z, 0, 0.3, 0xf3f1eb);
      d.box(0.38, 0.38, x, z, 0.3, 0.34, 0xe6e3dc);
      if (d.rand() < 0.5) { d.ngon(x, z, 0.08, 8, 0.34, 0.44, 0xb07a4a, 0, 1, 1.4); d.ngon(x, z, 0.06, 8, 0.44, 0.5, 0xa06a3c, 0, 1, 0.8); }
      else d.ngon(x, z, 0.11, 5, 0.34, 0.47, d.pick([0x8a8f96, 0x9a8a6a]), d.rand() * 6, 1, 0.5);
    },
    every: 2.5,
  },
  // 미술관: 여러 색 모자이크 · 완성: 문 앞 물감 방울 · 테두리: 돌마다 다른 색 경계석 → 물감 통
  gallery: {
    style: { cell: 0.5, c: [0xdedede], edge: 0x6e6a64, grout: 0x6e6a64 },
    tile(d, x, z) { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) d.tileSlab(0.215, 0.215, x + a * 0.125, z + b * 0.125, d.rand() < 0.35 ? d.pick([0xe8e4dc, 0xdedad2]) : d.pick(PAINT)); },
    extra(d) {
      d.medal(() => {
        const { x, z } = d.mid;
        for (const [c, r0, lift] of [[0x4a86c5, 0, 0.008], [0xe9c46a, 0.4, 0.01], [0xe07a5f, 0.75, 0.012]]) {
          const ox = x + Math.cos(r0 * 5) * r0, oz = z + Math.sin(r0 * 5) * r0;
          d.ngon(ox, oz, 0.45 - r0 * 0.25, 12, lift, lift, c, r0);
          for (let i = 0; i < 4; i++) { const a = d.rand() * TAU, r = 0.5 - r0 * 0.25 + d.rand() * 0.15; d.ngon(ox + Math.cos(a) * r, oz + Math.sin(a) * r, 0.06 + d.rand() * 0.07, 8, lift, lift, c); }
        }
      });
    },
    base(d, g) { d.box(g.L - 0.04, 0.22, g.x, g.z, -0.02, 0.13, d.dark(d.pick(PAINT), 0.12), g.ry, 0.92); },
    post(d, x, z) {
      const c = d.pick(PAINT);
      d.ngon(x, z, 0.12, 8, 0, 0.24, 0xcfd3d6, 0, 1, 1.05);
      d.ngon(x, z, 0.11, 8, 0.24, 0.245, c);
      d.box(0.05, 0.03, x + 0.12, z, 0.1, 0.245, c);
    },
  },
  // 사육장 관리소: 다진 흙 + 짚 + 통나무 디딤판 · 완성: 문 앞 판자 깔판 + 동물 발자국 · 테두리: 말뚝과 가로대 → 짚 더미
  ranch: {
    style: { cell: 0.5, c: [0xb59a70], edge: 0x8a7050, grout: 0x9c8358 },
    tile(d, x, z) {
      d.tileSlab(0.49, 0.49, x, z, d.pick([0xb59a70, 0xae936a, 0xbca277]));
      const n = Math.floor(d.rand() * 3);
      for (let i = 0; i < n; i++) d.box(0.22, 0.02, x + (d.rand() - 0.5) * 0.35, z + (d.rand() - 0.5) * 0.35, 0.034, 0.034, d.pick([0xe8c860, 0xd8b24a]), d.rand() * 3);
      if (d.rand() < 0.04) { d.ngon(x, z, 0.2, 10, -0.01, 0.05, 0x8a6440); d.ngon(x, z, 0.16, 10, 0.051, 0.051, 0xd9b27c); d.ngon(x, z, 0.05, 8, 0.052, 0.052, 0xb08850); }
    },
    extra(d) {
      for (let i = 0; i < 4; i++) { const t = 0.3 + i * 0.25; d.box(d.axX ? 1.2 : 0.21, d.axX ? 0.21 : 1.2, d.gate.x + d.inX * t, d.gate.z + d.inZ * t, -0.005, 0.03, d.pick(WOOD)); }
      gatePath(d, 0.42, (x, z, i) => {
        if (i < 3) return;
        const s = i % 2 ? 0.16 : -0.16, px = x + d.axX * s, pz = z + d.axZ * s;
        d.ngon(px, pz, 0.06, 6, 0.036, 0.036, 0x7a6040);
        for (const o of [-1, 0, 1]) d.ngon(px + d.inX * 0.08 + d.axX * o * 0.05, pz + d.inZ * 0.08 + d.axZ * o * 0.05, 0.022, 5, 0.036, 0.036, 0x7a6040);
      });
    },
    base(d, g) {
      d.box(0.07, 0.07, g.x - (g.horiz ? g.L / 2 : 0), g.z - (g.horiz ? 0 : g.L / 2), -0.02, 0.38, d.pick([0x8a6440, 0x7a5636]));
      d.box(g.L, 0.045, g.x, g.z, 0.26, 0.3, 0x9c7448, g.ry);
      d.box(g.L, 0.045, g.x, g.z, 0.12, 0.16, 0x94704a, g.ry);
    },
    post(d, x, z) {
      d.box(0.46, 0.3, x, z, 0, 0.3, 0xe0c060, d.rand() * 0.4, 0.94);
      d.box(0.02, 0.31, x, z, 0, 0.3, 0xb89a40, 0);
    },
  },
  // 과수원 관리소: 틈새 풀 난 오래된 벽돌 + 낙엽 · 완성: 사과 상감 + 둥근 바구니 돌 · 테두리: 낮은 벽돌 담 → 사과 바구니
  orchard: {
    style: { cell: 0.5, c: [0xa8564a], edge: 0x7a4a40, grout: 0x7da455 },
    tile(d, x, z) {
      const c = () => d.pick([0xa8564a, 0x9a5044, 0xb86a58, 0x8c4a40]), put = (w, px, pz) => { if (d.rand() > 0.06) d.tileSlab(w, 0.21, px, pz, c()); };
      put(0.465, x, z - 0.125);
      if (d.has(x + 0.5, z)) put(0.465, x + 0.25, z + 0.125); else put(0.215, x + 0.125, z + 0.125);
      if (!d.has(x - 0.5, z)) put(0.215, x - 0.125, z + 0.125);
      if (d.rand() < 0.14) d.ngon(x + (d.rand() - 0.5) * 0.3, z + (d.rand() - 0.5) * 0.3, 0.05, 5, 0.034, 0.034, d.pick([0xd98a3a, 0xc4a040, 0xb85a2a]), d.rand() * 6, 0.6);
    },
    extra(d) {
      d.medal(() => {
        const { x, z } = d.mid;
        d.ngon(x, z, 0.5, 16, 0.008, 0.008, 0xc0392b, 0, 0.92);
        d.ngon(x - 0.15, z - 0.15, 0.13, 10, 0.01, 0.01, 0xe86a5a);
        d.box(0.06, 0.2, x, z - 0.5, 0.01, 0.01, 0x6a4a30);
        d.ngon(x + 0.15, z - 0.55, 0.15, 8, 0.01, 0.01, 0x5fae5a, 0.6, 0.5);
        const sx = d.door.x + d.inX * 0.6 + d.axX * 1.4, sz = d.door.z + d.inZ * 0.6 + d.axZ * 1.4;
        d.ngon(sx, sz, 0.4, 12, -0.005, 0.03, 0xb8ad9c);
        d.ngon(sx, sz, 0.18, 8, 0.03, 0.2, 0xb08040, 0, 1, 1.15);
        for (let i = 0; i < 5; i++) d.ngon(sx + (d.rand() - 0.5) * 0.2, sz + (d.rand() - 0.5) * 0.2, 0.05, 6, 0.18, 0.26, 0xc8402e);
      });
    },
    base(d, g) {
      d.box(g.L - 0.03, 0.26, g.x, g.z, -0.02, 0.2, d.pick([0xa8564a, 0x9a5044, 0x8c4a40]), g.ry);
      d.box(g.L, 0.3, g.x, g.z, 0.2, 0.23, 0x9a8a78, g.ry);
      if (d.rand() < 0.3) d.ngon(g.x + g.inX * 0.2, g.z + g.inZ * 0.2, 0.07, 5, 0, 0.08, 0x6aa84a, d.rand() * 6, 1, 0.5);
      if (d.step === 4 && d.rand() < 0.12) d.ngon(g.x, g.z, 0.045, 6, 0.23, 0.29, 0xc8402e);
    },
    post(d, x, z) {
      d.ngon(x, z, 0.17, 8, 0, 0.18, 0xb08040, 0, 1, 1.12);
      for (let i = 0; i < 4; i++) d.ngon(x + (d.rand() - 0.5) * 0.18, z + (d.rand() - 0.5) * 0.18, 0.05, 6, 0.16, 0.25, d.pick([0xc8402e, 0xd85a3a]));
    },
  },
  // 부두: 바닷물에 바랜 판자 (틈 넓게) · 완성: 젖은 얼룩 · 테두리: 밧줄 두른 나무 턱 → 배 매는 쇠기둥과 늘어진 밧줄
  dock: {
    style: { cell: 0.5, c: [0x9a8d78], edge: 0x6a5e4c, grout: 0x3e3a34 },
    tile(d, x, z, ix, iz) { planks(d, x, z, ix, iz, 0.19, () => d.pick([0x9a8d78, 0x8a7e6a, 0xa89c86, 0x7f7462])); },
    extra(d) {
      for (let i = 0; i < 10; i++) {
        const x = lerp(d.rect[0], d.rect[1], d.rand()), z = lerp(d.rect[2], d.rect[3], d.rand());
        if (d.has(x, z)) d.ngon(x, z, 0.18 + d.rand() * 0.25, 9, 0.034, 0.034, 0x6e6658, d.rand() * 6, 0.7);
      }
    },
    base(d, g) {
      d.box(g.L, 0.2, g.x, g.z, -0.02, 0.1, d.pick([0x7a6a52, 0x6e604a]), g.ry);
      d.box(g.L, 0.06, g.x, g.z, 0.1, 0.15, 0xc8b088, g.ry, 0.7);
    },
    post(d, x, z) {
      d.ngon(x, z, 0.13, 10, 0, 0.3, 0x3a3e44);
      d.ngon(x, z, 0.17, 10, 0.3, 0.36, 0x2e3237, 0, 1, 0.85);
    },
    span(d, a, b) { droop(d, a, b, 0.28, 0.12, 0.15, 0.05, [0xc8b088, 0xb8a078]); },
    every: 2.5,
  },
  // 등대: 하얀 조개 자갈 + 푸른 물결 띠 · 완성: 문까지 흰 판석 길 + 바람 장미 · 테두리: 흰 둥근 돌 → 빨강·흰 표지 기둥
  lighthouse: {
    open: true, // 기둥만 선 탑이라 밑까지 깐다
    style: { cell: 0.5, c: [0xf4f0e6], edge: 0xc8c2b4, grout: 0xd8d2c4 },
    tile(d, x, z) {
      const a = (x - d.gate.x) * d.inX + (z - d.gate.z) * d.inZ, c = (x - d.gate.x) * d.axX + (z - d.gate.z) * d.axZ;
      const wave = (((a + 0.4 * Math.sin(c * 1.3)) % 2.2) + 2.2) % 2.2 < 0.5;
      for (const [dx, dz] of [[-0.12, -0.1], [0.12, 0.12]]) {
        const col = wave ? d.pick([0x6fa8c8, 0x5b96ba, 0x7cb4d2]) : d.pick([0xf4f0e6, 0xe8e2d4, 0xfaf8f2, 0xdcd6c8]);
        d.ngon(x + dx + (d.rand() - 0.5) * 0.08, z + dz + (d.rand() - 0.5) * 0.08, 0.11 + d.rand() * 0.06, 5, -0.03, 0, col, d.rand() * 6, 0.75 + d.rand() * 0.4, 0.75);
      }
    },
    extra(d) {
      gatePath(d, 0.6, (x, z) => d.box(d.axX ? 0.9 : 0.5, d.axX ? 0.5 : 0.9, x, z, -0.01, 0.015, d.pick([0xf7f5f0, 0xeeeae2])));
      d.medal(() => {
        const { x, z } = d.mid;
        d.ngon(x + d.axX * 1.4, z + d.axZ * 1.4, 0.8, 20, 0.008, 0.008, 0xe8eef2);
        for (let i = 0; i < 8; i++) kite(d, x + d.axX * 1.4, z + d.axZ * 1.4, (i / 8) * TAU - Math.PI / 2, 0.1, i % 2 ? 0.48 : 0.72, i % 2 ? 0.08 : 0.12, 0.011, i % 2 ? 0x9fc0d8 : 0x3e6e9a);
      });
    },
    base(d, g) { for (const o of [-0.125, 0.125]) d.ngon(g.x + (g.horiz ? o : 0), g.z + (g.horiz ? 0 : o), 0.12, 8, -0.02, 0.11, d.pick([0xf4f2ec, 0xe8e4da]), 0.3, 1, 0.7); },
    post(d, x, z) {
      for (let i = 0; i < 5; i++) d.ngon(x, z, 0.09, 8, i * 0.1, i * 0.1 + 0.1, i % 2 ? 0xffffff : 0xc0392b);
      d.ngon(x, z, 0.1, 8, 0.5, 0.54, 0x3a3e44, 0, 1, 0.6);
      for (let i = 0; i < 4; i++) { const a = d.rand() * TAU; d.ngon(x + Math.cos(a) * 0.22, z + Math.sin(a) * 0.22, 0.05, 6, 0, 0.04, d.pick([0xf4e6d8, 0xf8d8c8, 0xffffff]), a, 0.7); }
    },
  },
  // 카페: 크림색 타일 + 귀퉁이마다 민트 마름모 · 완성: 문 앞 찻잔 무늬 · 테두리: 민트 둥근 턱 → 나무 기둥과 늘어진 알전구
  cafe: {
    style: { cell: 0.5, c: [0xf6eedd], edge: 0x5fae94, grout: 0xcdbfa4 },
    tile(d, x, z, ix, iz) {
      d.tileSlab(0.47, 0.47, x, z, d.pick([0xf6eedd, 0xf1e7d2, 0xfaf4e6]));
      if ((ix + iz) % 2 === 0) d.box(0.2, 0.2, x + 0.25, z + 0.25, 0.004, 0.004, d.pick([0x7cc9b0, 0x6cc0a6]), Math.PI / 4);
    },
    extra(d) {
      d.medal(() => {
        const { x, z } = d.mid;
        d.ngon(x, z, 0.6, 20, 0.009, 0.009, 0x6cc4a4);
        d.ngon(x, z, 0.5, 20, 0.011, 0.011, 0xfffaf0);
        d.ngon(x + 0.3, z, 0.13, 12, 0.012, 0.012, 0xe8a06a);
        d.ngon(x, z, 0.29, 16, 0.013, 0.013, 0xe8a06a);
        d.ngon(x, z, 0.21, 16, 0.015, 0.015, 0x7a4a30);
      });
    },
    base(d, g) { d.box(g.L - 0.02, 0.22, g.x, g.z, -0.02, 0.12, d.pick([0x7cc9b0, 0x6fbda4, 0x8ad2bb]), g.ry, 0.8); },
    post(d, x, z) {
      d.box(0.11, 0.11, x, z, 0, 0.56, 0x8a6440);
      d.box(0.17, 0.17, x, z, 0.56, 0.6, 0xfaf6ee);
    },
    span(d, a, b) { droop(d, a, b, 0.54, 0.14, 0.2, 0.06, [0xffd76a, 0x6a5a48, 0xfff0b8, 0x6a5a48]); },
    every: 2,
  },
  // 가차샵: 분홍·라벤더 타일 + 드문드문 반반 캡슐 · 완성: 문 앞 큰 캡슐 · 테두리: 알록달록 둥근 돌 → 캡슐 올린 기둥
  gacha: {
    style: { cell: 0.5, c: [0xf8d3de], edge: 0xa98fd8, grout: 0xfff6f2 },
    tile(d, x, z, ix, iz) {
      d.tileSlab(0.46, 0.46, x, z, (ix + iz) % 2 ? d.pick([0xf8d3de, 0xf6c9d6]) : d.pick([0xd9ccf2, 0xd1c2ee]));
      if ((((ix + 2 * iz) % 5) + 5) % 5 === 0) capsule(d, x, z, 0.16, 0.004, d.pick(CAPSULE), d.rand() * TAU);
    },
    extra(d) { d.medal(() => { d.ngon(d.mid.x, d.mid.z, 0.68, 20, 0.008, 0.008, 0x8a70bd); capsule(d, d.mid.x, d.mid.z, 0.58, 0.011, 0xf07a94, 0.5); }); },
    base(d, g) { for (const o of [-0.125, 0.125]) d.ngon(g.x + (g.horiz ? o : 0), g.z + (g.horiz ? 0 : o), 0.115, 8, -0.02, 0.11, d.pick(CAPSULE), 0.2, 1, 0.72); },
    post(d, x, z) {
      const c = d.pick(CAPSULE);
      d.box(0.1, 0.1, x, z, 0, 0.36, 0xfaf4fb);
      d.ngon(x, z, 0.09, 8, 0.36, 0.43, c, 0, 1, 1.45);
      d.ngon(x, z, 0.14, 8, 0.43, 0.455, 0x8a70bd);
      d.ngon(x, z, 0.13, 8, 0.455, 0.55, 0xffffff, 0, 1, 0.55);
    },
    every: 2.5,
  },
  // 용병 사무소: 남색 도는 납작돌 + 드문드문 붉은 돌 · 완성: 문 앞 큰 발바닥 · 테두리: 짙은 돌 → 붉은 천을 두른 깃대와 밧줄
  mercs: {
    style: { cell: 0.5, c: [0x7d8bb0], edge: 0x4a4f63, grout: 0xb9bccb },
    tile(d, x, z, ix, iz) { d.tileSlab(0.46, 0.46, x, z, (((ix * 2 + iz) % 7) + 7) % 7 === 0 ? 0xb8605a : d.pick([0x7d8bb0, 0x74819f, 0x8794b6])); },
    extra(d) {
      d.medal(() => {
        d.ngon(d.mid.x, d.mid.z, 0.72, 20, 0.008, 0.008, 0xc8433c);
        for (const [r, x, z] of [[0.29, 0, 0.16], [0.12, -0.4, -0.12], [0.13, -0.15, -0.34], [0.13, 0.15, -0.34], [0.12, 0.4, -0.12]]) d.ngon(d.mid.x + x, d.mid.z + z, r, 14, 0.012, 0.012, 0xfff3dc);
      });
    },
    base(d, g) { d.box(g.L, 0.2, g.x, g.z, -0.02, 0.13, d.pick([0x5b6078, 0x646a82, 0x53586e]), g.ry, 0.9); },
    post(d, x, z) {
      d.ngon(x, z, 0.07, 8, 0, 0.6, 0x5a4030);
      d.box(0.17, 0.17, x, z, 0.34, 0.5, 0xc8433c);
      d.ngon(x, z, 0.085, 8, 0.6, 0.66, 0xe9b949);
    },
    span(d, a, b) { droop(d, a, b, 0.44, 0.1, 0.12, 0.035, [0xd8c08c, 0xc4aa74]); },
    every: 2.5,
  },
  // 마법탑: 밤하늘 빛 돌에 드문드문 박힌 별 · 완성: 문 앞 초승달과 여덟 갈래 별 · 테두리: 짙은 보랏빛 돌턱 → 수정을 얹은 기둥과 금 사슬
  magetower: {
    style: { cell: 0.5, c: [0x565e92], edge: 0x3c3a64, grout: 0x8f94bd },
    tile(d, x, z) {
      d.tileSlab(0.47, 0.47, x, z, d.pick([0x565e92, 0x4e5686, 0x606aa0]));
      if (d.rand() < 0.22) { const a = d.rand() * TAU, r = 0.07 + d.rand() * 0.06, c = d.pick([0xffe9a8, 0xd8ccff, 0xffffff]); for (let i = 0; i < 4; i++) kite(d, x, z, a + (i * TAU) / 4, r * 0.32, r * 1.5, r * 0.32, 0.005, c); }
    },
    extra(d) {
      d.medal(() => {
        const { x, z } = d.mid;
        d.ngon(x, z, 0.8, 28, 0.007, 0.007, 0xe0b850); d.ngon(x, z, 0.74, 28, 0.01, 0.01, 0x3a3f74);
        for (let i = 0; i < 8; i++) kite(d, x, z, (i * TAU) / 8, 0.17, i % 2 ? 0.42 : 0.68, 0.09, i % 2 ? 0.013 : 0.016, i % 2 ? 0xc9b8ff : 0xffe08a);
        d.ngon(x, z, 0.17, 18, 0.019, 0.019, 0xffffff); d.ngon(x + 0.06, z - 0.04, 0.14, 18, 0.022, 0.022, 0x3a3f74);
      });
    },
    base(d, g) { d.box(g.L, 0.2, g.x, g.z, -0.02, 0.13, d.pick([0x4a4678, 0x544f86, 0x423e6c]), g.ry, 0.86); },
    post(d, x, z) {
      d.box(0.17, 0.17, x, z, 0, 0.42, 0x544f86);
      d.box(0.21, 0.21, x, z, 0.42, 0.47, 0xe0b850);
      d.ngon(x, z, 0.04, 6, 0.47, 0.57, 0x9be0ff, 0, 1, 2);
      d.ngon(x, z, 0.08, 6, 0.57, 0.74, 0x9be0ff, 0, 1, 0.1);
    },
    span(d, a, b) { droop(d, a, b, 0.4, 0.1, 0.1, 0.03, [0xe0b850, 0xc49a38]); },
    every: 2.5,
  },
  // 훈련소: 다진 모래 판에 발자국 쓸린 줄 · 완성: 빨강·흰 과녁 · 테두리: 통나무 턱 → 붉은 띠를 두른 말뚝과 밧줄
  training: {
    style: { cell: 0.5, c: [0xe6cf9e], edge: 0x8a6440, grout: 0xcdb47e },
    tile(d, x, z) {
      d.tileSlab(0.48, 0.48, x, z, d.pick([0xe6cf9e, 0xe0c792, 0xebd6aa]));
      if (d.rand() < 0.25) d.box(0.26, 0.03, x, z, 0.004, 0.004, 0xcdb47e, d.rand() * 3);
    },
    extra(d) { d.medal(() => [[0.75, 0xc8443a], [0.57, 0xfaf4e6], [0.39, 0xc8443a], [0.2, 0xffd25a]].forEach(([r, c], k) => d.ngon(d.mid.x, d.mid.z, r, 20, 0.008 + k * 0.003, 0.008 + k * 0.003, c))); },
    base(d, g) { d.box(g.L, 0.2, g.x, g.z, -0.02, 0.13, d.pick([0x8a6440, 0x7e5a38, 0x966e48]), g.ry, 0.82); },
    post(d, x, z) {
      d.ngon(x, z, 0.09, 8, 0, 0.56, 0x8a6440);
      d.ngon(x, z, 0.105, 8, 0.36, 0.46, 0xc8443a);
    },
    span(d, a, b) { droop(d, a, b, 0.42, 0.1, 0.12, 0.035, [0xd8c08c, 0xc4aa74]); },
    every: 2.5,
  },
};
