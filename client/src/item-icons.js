// 가방 아이템 칸 그림: 아이템마다 다른 색연필 그림 (종류마다 모양을 따로 그리고, 아이템 고유 색으로 칠함)
// itemSvg(id) → <svg> 문자열 (모르는 아이템이면 undefined)
import { Feather, PenTool, Egg, FlaskRound, FlaskConical, Hand, Axe, FishingRod, Drumstick, Sword, Swords, BowArrow, Shovel, Pickaxe, BookOpen, Backpack, Crown } from 'lucide';
import { svg, LEAF, GOLD, WOOD, CORAL, SKY, PINK, PEACH, ORANGE, LILAC, MINT, STONE as GREY } from './icons.js';
import { emojiNode } from './emoji-icons.js';
import { FRUIT_NAMES, FLOWER_ITEMS, MUSHROOMS, SEEDS, FOSSILS, FISH, STONES, WOODS, BUGS } from '../../shared/world.js';
import { POTIONS } from '../../shared/shop.js';
import { LOOT } from '../../shared/loot.js';
import { ARMOR_TIERS } from '../../shared/armor.js';

// ── 도우미 ──
const f = (n) => +n.toFixed(2);
const P = (d, a = {}) => ['path', { d, ...a }];
const C = (cx, cy, r, a = {}) => ['circle', { cx: `${cx}`, cy: `${cy}`, r: `${r}`, ...a }];
const dot = (x, y) => P(`M${x} ${y}h.01`);
const polar = (cx, cy, r, a) => [f(cx + r * Math.cos(a)), f(cy + r * Math.sin(a))];
// 아이템 색 (어두운 색은 밝게: 색연필 면은 옅게 칠한 느낌)
const tint = (c, k) => {
  const n = typeof c === 'number' ? c : parseInt(String(c).slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = k ?? ((0.3 * r + 0.59 * g + 0.11 * b) / 255 < 0.4 ? 0.45 : 0.15);
  [r, g, b] = [r, g, b].map((v) => Math.round(v + (255 - v) * t));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
};
// 꽃잎 n 장 (가운데 cx,cy · 안쪽 r0 · 바깥 r1 · 꽃잎 폭 w 라디안)
const petals = (cx, cy, n, r0, r1, w, rot = -Math.PI / 2, a = {}) => Array.from({ length: n }, (_, i) => {
  const t = rot + (i * 2 * Math.PI) / n;
  const [x0, y0] = polar(cx, cy, r0, t - w), [x1, y1] = polar(cx, cy, r0, t + w);
  const [c0x, c0y] = polar(cx, cy, r1 * 1.12, t - w * 1.25), [c1x, c1y] = polar(cx, cy, r1 * 1.12, t + w * 1.25);
  return P(`M${x0} ${y0}C${c0x} ${c0y} ${c1x} ${c1y} ${x1} ${y1}z`, a);
});
// 둘레 가시 (복어 등)
const spikes = (cx, cy, r, n, len) => Array.from({ length: n }, (_, i) => {
  const t = (i * 2 * Math.PI) / n;
  const [x0, y0] = polar(cx, cy, r, t), [x1, y1] = polar(cx, cy, r + len, t);
  return P(`M${x0} ${y0}L${x1} ${y1}`);
});
// 복슬복슬한 털 뭉치 둘레
const fuzz = (cx, cy, r, n) => {
  let d = '';
  for (let i = 0; i < n; i++) {
    const t0 = (i * 2 * Math.PI) / n, t1 = ((i + 1) * 2 * Math.PI) / n;
    const [x0, y0] = polar(cx, cy, r, t0), [x1, y1] = polar(cx, cy, r, t1), [qx, qy] = polar(cx, cy, r * 1.22, (t0 + t1) / 2);
    d += `${i ? '' : `M${x0} ${y0}`}Q${qx} ${qy} ${x1} ${y1}`;
  }
  return P(`${d}z`);
};
const NO = { wash: 'none' };
const STEM = (y = 13) => [P(`M12 ${y}v9`, NO), P('M12 20.5c.8-3.6 3.8-5.6 8-5.6-.2 3.6-3.6 6-8 5.6z', { wash: LEAF })];

// ── 꽃 (종류마다 모양, 색은 꽃 색) ──
const FLOWER = {
  dandelion: (c) => [P(fuzz(12, 7.6, 4.6, 12)[1].d, { wash: c }), dot(12, 7.6), ...STEM(13.2)],
  rose: (c) => [P('M12 2.8c3 0 6 2.2 6 5.6S15.3 13.5 12 13.5 6 11.8 6 8.4 9 2.8 12 2.8z', { wash: c }),
    P('M12 6.2c1.6 0 2.6 1.1 2.3 2.4-.3 1.3-1.9 1.8-2.9 1-1-.7-.6-2.1.5-2.3', NO), P('M7 7.5c1.5.2 2.8-.6 3.5-2', NO), ...STEM()],
  tulip: (c) => [P('M7 4l2.5 2L12 3l2.5 3L17 4v4.5a5 5 0 0 1-10 0z', { wash: c }), P('M12 6v7', NO), ...STEM()],
  cosmos: (c) => [...petals(12, 7.6, 8, 2.4, 6.2, 0.34, -Math.PI / 2, { wash: c }), C(12, 7.6, 2.4, { wash: GOLD }), ...STEM(14)],
  pansy: (c) => [P(fuzz(12, 7.8, 4.2, 5)[1].d, { wash: c }), C(12, 7.8, 1.6, { wash: '#6a5a7a' }), ...STEM(13.6)],
};
// 씨앗 봉투 (앞에 그 꽃의 작은 그림)
const MINI = {
  tulip: (c) => [P('M9.5 11l1.2 1 1.3-1.5 1.3 1.5 1.2-1v2.2a2.5 2.5 0 0 1-5 0z', { wash: c }), P('M12 15.7v2.3', NO)],
  cosmos: (c) => [P(fuzz(12, 13.6, 3.4, 8)[1].d, { wash: c }), dot(12, 13.6)],
  pansy: (c) => [P(fuzz(12, 13.6, 3.2, 5)[1].d, { wash: c }), dot(12, 13.6)],
};
const packet = (sp, c) => [P('M5.5 6.5h13V20a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z', { wash: '#f3e6c8' }),
  P('M5.5 6.5 7 4.5l1.6 2 1.7-2 1.7 2 1.7-2 1.6 2 1.7-2 1.5 2', NO), ...(MINI[sp] ?? MINI.tulip)(c)];

// ── 깊은 숲 버섯 · 늪 풀 ──
const MUSH = {
  mush_oyster: (c) => [P('M4 13c0-4 3.5-7 8-7 2.5 0 4 1.2 4 2.8S14 12 12 13z', { wash: c }), P('M12 13c1-3 4-5.5 7-5.5 1.5 0 2 1 1.5 2.3-.8 2-3.5 3.2-8.5 3.2z', { wash: c }),
    P('M8 13c1 2.5 2 5 2 8h4c0-3 -.5-5.5-2-8', { wash: tint(c, .3) }), P('M7 10l3 2.5', NO), P('M16 9.5l-2.5 2.5', NO)],
  mush_shiitake: (c) => [P('M3 12a9 7 0 0 1 18 0c-1 1-3 1.5-9 1.5S4 13 3 12z', { wash: c }), P('M10 13.5v6a2 2 0 0 0 4 0v-6', { wash: '#f3e6c8' }),
    P('M8 8l1.5 1.5', NO), P('M14.5 7.5l-1 2', NO), P('M17 10.5h-1.8', NO), P('M11.5 5.8v1.6', NO)],
  mush_coral: (c) => [P('M12 21v-6M12 15l-4-4M12 15l4-5M8 11V7M8 11 5 9M16 10V6M16 10l3-2M8 7l-1.5-2M8 7l1.5-2.5M16 6l-1.2-2.5M16 6l1.5-2M5 9 3.5 7M19 8l1.5-1.5M12 15v-4l-1-2', { wash: 'none' }),
    P('M9 21h6', NO), C(12, 13, 5.5, { line: 'none', wash: c })],
  mush_glow: (c) => [P('M5 12a7 6.5 0 0 1 14 0z', { wash: c }), P('M10 12v6.5a2 2 0 0 0 4 0V12', { wash: '#eefcf8' }), dot(9, 9), dot(14, 8), dot(12, 10.5),
    P('M3 6l1.5 1M21 6l-1.5 1M12 2v1.6M4.5 2.8l1 1.2M19.5 2.8l-1 1.2', NO)],
  reed_cattail: (c) => [P('M12 22V3', NO), P('M10 7a2 2 0 0 1 4 0v7a2 2 0 0 1-4 0z', { wash: c }), P('M12 21.5c.3-4.5 2.8-8 7.5-9.5.2 5-2.6 8.5-7.5 9.5z', { wash: LEAF })],
  reed_lotus: (c) => [P('M12 4c2 2 3 4.5 3 7s-1 4-3 5c-2-1-3-2.5-3-5s1-5 3-7z', { wash: c }), P('M11 15.8c-3 .2-6.5-1.5-8-5.8 3 0 5.5 1 7 3', { wash: c }),
    P('M13 15.8c3 .2 6.5-1.5 8-5.8-3 0-5.5 1-7 3', { wash: c }), P('M3 20h18', NO), P('M7 18c3 1 7 1 10 0', NO)],
  reed_root: (c) => [P('M3 15c0-3 2-5.5 4.5-5.5h9C19 9.5 21 12 21 15s-2 5.5-4.5 5.5h-9C5 20.5 3 18 3 15z', { wash: c }), C(8, 15, 1.3, NO), C(12, 13.3, 1.3, NO), C(16, 15, 1.3, NO), C(12, 17.6, 1.1, NO),
    P('M7 9.5c0-2 1-4 2.5-5.5M17 9.5c0-2-1-4-2.5-5.5', NO)],
};

// ── 물고기 (몸 모양 9가지 × 무늬, 색은 물고기 색) ──
const BODY = {
  slim: (c) => [P('M3 12c3-3.5 8-4.5 13-3l5-3v12l-5-3c-5 1.5-10 .5-13-3z', { wash: c }), P('M8.5 10c.6 1.3.6 2.7 0 4', NO), dot(6, 11)],
  round: (c) => [P('M2.5 12c2-4.5 7-6.5 11.5-5 1.5.5 2.5 1.6 3.5 3l4-3v10l-4-3c-1 1.4-2 2.5-3.5 3-4.5 1.5-9.5-.5-11.5-5z', { wash: c }), P('M9 7.1 11 4.5l3 2.8', { wash: c }), P('M8 9c.8 2 .8 4 0 6', NO), dot(5.5, 11)],
  catfish: (c) => [P('M2 13c1-3 4-4.5 8-4.5s7 1.5 9 3l3-2.5v8l-3-2.5c-2 1.5-5 2.5-9 2.5s-7-1.5-8-4z', { wash: c }), P('M3 13c-1 1.5-1 3 0 4.5M4.5 14.5c-.5 2 0 3.5 1 4.5M3.5 11.5C2.5 10 2.5 8.5 3.5 7', NO), dot(6, 11.5)],
  eel: (c) => [P('M2.5 10.5c2-2 4-2 6 .5s4 2.5 6 0 4-2.5 7-.5l.5 2.5c-3-1.5-5-.5-7 1.5s-4 2-6-.5-4-2.5-6-.5c-1-.5-1-2.5-.5-3z', { wash: c }), dot(4, 11.5)],
  puffer: (c) => [C(11, 12, 6.5, { wash: c }), ...spikes(11, 12, 6.5, 14, 1.6), P('M17.5 12l4-3v6z', { wash: c }), dot(7.5, 10.5), P('M4.5 12.5h1', NO)],
  flat: (c) => [P('M2 12c3-5 8-7 13-6 2.5.6 4 2.5 4.5 4.5L22 8v8l-2.5-2.5c-.5 2-2 3.9-4.5 4.5-5 1-10-1-13-6z', { wash: c }), dot(6, 9.5), dot(8.2, 8.6), P('M5 12.5c3 2 7 3 11 2', NO)],
  torpedo: (c) => [P('M2 12c3-3 8-4.5 13-3.5l2 .5 4-4-1.5 7 1.5 7-4-4-2 .5c-5 1-10-.5-13-3.5z', { wash: c }), dot(5, 11.5), P('M8 9.6c.6 1.6.6 3.2 0 4.8', NO)],
  shark: (c) => [P('M2 12.5c3-3.5 9-4.5 15-3l4.5-3.5-1.5 6.5 1.5 6.5-4.5-3.5c-6 1.5-12 .5-15-3z', { wash: c }), P('M9.5 8.8 12 5l2 4.3', { wash: c }), P('M9 14.6 8 18l3-3.2', { wash: c }), dot(5, 12)],
  spiny: (c) => [P('M2.5 12.5c2-4 7-6 11.5-4.5 1.5.5 2.5 1.6 3.5 3l3.5-3v9l-3.5-3c-1 1.4-2 2.5-3.5 3-4.5 1.5-9.5-.5-11.5-4.5z', { wash: c }),
    P('M6.5 8.6l1-3.2 1 2.5 1-3 1 2.6 1.2-2.8.8 2.8 1.5-2.2.6 3', NO), P('M2.5 12.5h2.5', NO), dot(6, 11)],
  fancy: (c) => [P('M4 12c2.5-2.5 6-3.5 10-2.5l3-2.5v10l-3-2.5c-4 1-7.5 0-10-2.5z', { wash: c }), P('M8 9.6c2-4 6-5.5 10-4.5-2 1.5-4 2.5-5 4.3', { wash: tint(c, .3) }),
    P('M8 14.4c2 4 6 5.5 10 4.5-2-1.5-4-2.5-5-4.3', { wash: tint(c, .3) }), P('M17 7l4.5-1.5-1 6.5 1 6.5L17 17', { wash: tint(c, .3) }), dot(6.5, 11.5)],
};
const MARK = {
  none: () => [],
  line: () => [P('M6 12.5h10', NO)],
  bands: () => [P('M10.5 8.6v6.8M13.5 8.8v6.4', NO)],
  spots: () => [dot(10, 10.5), dot(12.5, 12.5), dot(14.5, 10.3), dot(11, 14), dot(15.5, 13.5)],
  dots: () => [dot(9.5, 12), dot(12, 12), dot(14.5, 12)],
  rows: () => [dot(9.5, 10.5), dot(12, 10.5), dot(14.5, 10.5), dot(9.5, 13.5), dot(12, 13.5), dot(14.5, 13.5)],
  wavy: () => [P('M8 10c1-.8 2-.8 3 0s2 .8 3 0 2-.8 3 0', NO)],
  stripes: () => [P('M6.5 11h9.5M6.5 13h9.5', NO)],
  parr: () => [C(10, 12, 1, NO), C(13, 12, 1, NO)],
  whisker: () => [P('M2.6 12.6c-.6 1.5-.3 3 .7 4', NO)],
  plates: () => [P('M7 10.4l1-.8 1 .8 1-.8 1 .8 1-.8 1 .8 1-.8 1 .8', NO)],
  sparkle: () => [P('M19 2.5v3M17.5 4h3', NO), dot(11, 11), dot(14, 13)],
  clown: () => [P('M7.5 7.6c.8 2.8.8 5.8 0 8.8M12 7.3c.6 3 .6 6.4 0 9.4', { wash: '#ffffff' })],
};
const FISH_LOOK = {
  medaka: ['slim', 'none'], dace: ['slim', 'line'], crucian: ['round', 'none'], catfish: ['catfish', 'none'], carp: ['round', 'whisker'],
  sweetfish: ['slim', 'dots'], trout: ['torpedo', 'spots'], sturgeon: ['shark', 'plates'], anchovy: ['slim', 'stripes'], mackerel: ['torpedo', 'wavy'],
  scad: ['torpedo', 'line'], puffer: ['puffer', 'none'], flatfish: ['flat', 'none'], clownfish: ['round', 'clown'], tuna: ['torpedo', 'none'],
  whaleshark: ['shark', 'rows'], minnow: ['slim', 'spots'], chubb: ['slim', 'bands'], kkeokji: ['spiny', 'spots'], swiri: ['slim', 'stripes'],
  masu: ['torpedo', 'parr'], lenok: ['torpedo', 'dots'], eoreumchi: ['slim', 'rows'], loach: ['eel', 'whisker'], paradisefish: ['fancy', 'bands'],
  bagrid: ['catfish', 'bands'], swampeel: ['eel', 'none'], eel: ['eel', 'line'], mandarinfish: ['spiny', 'rows'], goldmandarin: ['spiny', 'sparkle'],
};

// ── 곤충 (모양 9가지 · 몸 색 color · 무늬 색 color2) ──
const LEGS = (y0 = 10, y1 = 16) => P(`M6.5 ${y0}l-2.5-1.5M17.5 ${y0}l2.5-1.5M6 ${(y0 + y1) / 2}H3.5M18 ${(y0 + y1) / 2}h2.5M6.5 ${y1}l-2.5 2M17.5 ${y1}l2.5 2`, NO);
const BEETLE = (c, c2) => [P('M12 6.5c3.6 0 6 3.3 6 7.2S15.4 21 12 21s-6-3.4-6-7.3S8.4 6.5 12 6.5z', { wash: c }), P('M9 7.2a3 2.4 0 0 1 6 0', { wash: c2 }), P('M12 9v12', NO), LEGS()];
const BUG = {
  butterfly: (c, c2, tail) => [P('M12 9C10.5 6 7.5 3.5 4 3.5 3 7 4.5 10 8 11c-3 1-4 4-2 6 2 1.2 4.5-.5 6-4z', { wash: c }), P('M12 9c1.5-3 4.5-5.5 8-5.5 1 3.5-.5 6.5-4 7.5 3 1 4 4 2 6-2 1.2-4.5-.5-6-4z', { wash: c }),
    C(7, 7, 1.3, { line: 'none', wash: c2 }), C(17, 7, 1.3, { line: 'none', wash: c2 }), P('M12 8v11M12 8 10.5 5M12 8l1.5-3', NO), ...(tail ? [P('M7 16.5 6 20.5M17 16.5l1 4', NO)] : [])],
  ladybug: (c, c2) => [...BEETLE(c, c2), C(9.3, 11.5, 1, { line: 'none', wash: c2 }), C(14.7, 11.5, 1, { line: 'none', wash: c2 }), C(9, 16, 1, { line: 'none', wash: c2 }), C(15, 16, 1, { line: 'none', wash: c2 }), P('M10.5 4.6 9 2.6M13.5 4.6l1.5-2', NO)],
  bee: (c, c2) => [P('M9 9c-1.5-3 0-5.5 2-5.5S13.5 6 12 8.5', { wash: '#eaf6ff' }), P('M13 8.6c0-3 1.6-4.6 3.6-4.1S18 7.6 15.5 9', { wash: '#eaf6ff' }),
    P('M5 13c0-2.5 3-4.5 7-4.5s7 2 7 4.5-3 4.5-7 4.5-7-2-7-4.5z', { wash: c }), P('M10 8.8v8.4M14 9v8', NO), C(12, 13, 1.2, { line: 'none', wash: c2 }), P('M19 13h2', NO), dot(6.8, 12.3)],
  hopper: (c, c2) => [P('M7 13.2c0-2 1.6-3.6 4-3.6h6.5c2.2 0 4 1.4 4 3.3s-1.8 3.4-4 3.4H11c-2.4 0-4-1.1-4-3.1z', { wash: c }), C(4.8, 12.6, 2.6, { wash: c }), P('M14 16.3l3-6.5 3.5 9M10 16.3l-1 4M12.5 16.3l.5 4M4 10C3 7.5 2 5.5 1.6 4', NO), dot(4, 12)],
  dragonfly: (c, c2) => [P('M11 9C8.5 5 4 3.5 2 5.5c0 3.5 4.5 5 9 3.5z', { wash: tint(c, .45) }), P('M13 9c2.5-4 7-5.5 9-3.5 0 3.5-4.5 5-9 3.5z', { wash: tint(c, .45) }),
    P('M11 11.5c-3.5 0-7.5 1.5-8.5 4.5 2.5 1.5 6.5-.5 8.5-4.5z', { wash: tint(c, .45) }), P('M13 11.5c3.5 0 7.5 1.5 8.5 4.5-2.5 1.5-6.5-.5-8.5-4.5z', { wash: tint(c, .45) }), P('M12 8v13.5', NO), C(12, 5.4, 2.2, { wash: c })],
  cicada: (c, c2) => [P('M8 10l-2 9c2 2 4 2 6 0 2 2 4 2 6 0l-2-9', { wash: c2 }), P('M8 5.5h8a2.2 2.2 0 0 1 0 4.5H8a2.2 2.2 0 0 1 0-4.5z', { wash: c }), P('M12 10v9M9 12.5 8 17M15 12.5l1 4.5', NO), dot(6.8, 7.7), dot(17.2, 7.7)],
  rhino: (c, c2) => [...BEETLE(c, c2), P('M12 5 11 1.8c1.4.4 2.4 1.6 2.6 3', NO), P('M9.5 10.5c.8-.8 1.6-1 2.5-1', NO)],
  stag: (c, c2) => [...BEETLE(c, c2), P('M10 5.3C7.8 4.5 7.2 3 7.6 1.4M8.4 3.2l1 .2M14 5.3c2.2-.8 2.8-2.3 2.4-3.9M15.6 3.2l-1 .2', NO)],
  goldbeetle: (c, c2) => [...BEETLE(c, c2), P('M9 11c.5-1.2 1.2-1.8 2-2', NO), P('M14.5 15.5l2 2', { wash: c2 }), P('M10.5 4.6 9.5 2.8M13.5 4.6l1-1.8', NO)],
};
const TAIL = new Set(['swallowtail', 'mtswallowtail', 'bluewing', 'dragontail']);

// ── 돌 (하나하나 모양) ──
const ROCK = 'M3.5 17l2.5-8 6-3.5 6.5 2.5 2.5 8-5 3.5h-8z';
const STONE = {
  stone: (c) => [P('M4 15c-.5-4 3-8 8-8s8.5 3 8 7.5-4 6-8 6-7.5-1.5-8-5.5z', { wash: c }), P('M8 10.5c1-1 2-1.4 3-1.5', NO)],
  redstone: (c) => [P('M5 16c-1-3 0-7 4-9s9-1 10 3 0 8-5 9-8 0-9-3z', { wash: c }), P('M12 9l1 3-1.5 2.5', NO)],
  darkstone: (c) => [P(ROCK, { wash: c }), P('M6 9l5 4 7.5-5M11 13l2 7.5', NO)],
  shinystone: (c) => [P('M4.5 15.5c0-4 3-7 7.5-7s7.5 3 7.5 6.5-3.5 6-7.5 6-7.5-1.5-7.5-5.5z', { wash: c }), P('M8 12c.8-1 1.8-1.5 3-1.6', NO), P('M18 2.5v4M16 4.5h4M6 4v2M5 5h2', NO)],
  ironore: (c) => [P(ROCK, { wash: c }), C(9, 13, 1.3, { wash: '#d98a60' }), C(14.5, 11, 1.1, { wash: '#d98a60' }), C(13.5, 16, 1, { wash: '#d98a60' })],
  goldore: (c) => [P(ROCK, { wash: c }), P('M8 12.5l1.5-1.2 1.7.8-.3 1.8-1.8.3z', { wash: GOLD }), P('M13.5 10l1.5-.8 1.2 1.2-.8 1.4-1.5-.2z', { wash: GOLD }), P('M13 15.5l1.4-.6 1 1-.7 1.3-1.4-.3z', { wash: GOLD })],
  flint: (c) => [P('M4 19 9 4l4 5 3-3 4 13z', { wash: c }), P('M9 4l1.5 15M13 9l-1 10M16 6l-1 13', NO)],
  mossstone: (c) => [P('M4 15c-.5-4 3-8 8-8s8.5 3 8 7.5-4 6-8 6-7.5-1.5-8-5.5z', { wash: c }),
    P('M4.6 11.5c1.4-2.8 4-4.4 7.4-4.4s6 1.4 7.4 3.8c-1 .9-2 .2-3 .9s-2.4.8-3.4 0-2.4.9-3.6.1-2 .6-2.8-.4z', { wash: LEAF })],
  glowstone: (c) => [P('M5.5 20l-2-6 2.6-4.5 2.6 4.5-1 6z', { wash: c }), P('M9.5 20l1-10.5 2.6-5 2.6 5-.8 10.5z', { wash: c }), P('M16.4 20l.8-5.5 2-3 2 3-.8 5.5z', { wash: c }), P('M3 20h18', NO), P('M2.5 5l1.5 1.2M21.5 5 20 6.2', NO)],
  mudstone: (c) => [P('M3 16.5c0-3 3-5 9-5s9 2 9 5-4 3.5-9 3.5-9-.5-9-3.5z', { wash: c }), P('M5 15c4 1.2 10 1.2 14 0M6.5 18c3 .8 8 .8 11 0', NO), P('M8 11.8c0-1.5 1-2.8 2.5-3.3', NO)],
  shellstone: (c) => [P('M4 15c-.5-4 3-8 8-8s8.5 3 8 7.5-4 6-8 6-7.5-1.5-8-5.5z', { wash: c }), P('M12 14a1.6 1.6 0 1 1 1.6-1.6 3 3 0 1 1-3-3', NO)],
};

// ── 나무 (가지 · 통나무: 껍질 색 + 자른 면 색, 나무마다 무늬) ──
const LOG = (bark, inner, { r = 4, len = 11, extra = [] } = {}) => {
  const y = 11.5, x = 4 + r, x2 = x + len;
  return [P(`M${x} ${y - r}h${len}a${r} ${r} 0 0 1 0 ${2 * r}H${x}`, { wash: bark }), C(x, y, r, { wash: inner }), C(x, y, f(r * 0.4), NO),
    P(`M${x + 4} ${y - r * 0.45}h${f(len * 0.45)}M${x + 6} ${y + r * 0.45}h${f(len * 0.5)}`, NO), ...extra];
};
const WOOD_LOOK = {
  oak: {}, pine: { extra: [C(15, 10, .9, NO)] }, birch: { extra: [P('M10.5 7.8v1.4M14 14v1.6M17 8v1.2', NO)] }, peachwood: { extra: [...petals(16.5, 6.5, 5, .4, 1.8, .55, -Math.PI / 2, { wash: '#f7b3c2' })] },
  maple: { extra: [P('M16 3.5l1 2 2-.5-1 2 1.5 1.5-2.5.3-1 1.7-1-1.7-2.5-.3 1.5-1.5-1-2 2 .5z', { wash: CORAL })] }, foak: { r: 4.6 }, fir: { extra: [C(13.5, 13.5, .8, NO), C(17, 10, .8, NO)] },
  willow: { r: 3, len: 13 }, deadwood: { extra: [P('M8 11.5 5 9.3M8 11.5l1 3.8', NO)] }, hardwood: { r: 5, len: 10 },
  oldwood: { r: 4.6, extra: [C(8.6, 11.5, 2.9, NO), P('M8.6 11.5 5.6 9', NO)] }, fhard: { r: 5, len: 10, extra: [C(9, 11.5, 3.2, NO)] },
  fold: { r: 5, len: 10, extra: [P('M9 11.5 5.4 8.5M9 11.5l.8 4.5', NO)] }, goldwood: { extra: [P('M19 2v3.5M17.2 3.8h3.6', NO), dot(14, 10)] },
};
const BRANCH = (c) => [P('M3 20 19 5M10 13.5l-1-5M14 9.5l4 .5', NO), P('M9 8.5c-2-1-2.5-3-1.5-5 2 1 2.5 3 1.5 5z', { wash: LEAF }), P('M18 10c1.5-1.5 3.5-1.5 5-.5-1.5 1.5-3.5 1.5-5 .5z', { wash: LEAF }),
  P('M5.6 17.4l.7 1.7M12 11.5l1.6.4', { wash: c })];

// ── 화석 (하나하나) ──
const SLAB = (c) => P('M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z', { wash: c });
const FOSSIL = {
  shellfossil: (c) => [P('M12 20 4.5 10.5C5 6 8 4 12 4s7 2 7.5 6.5z', { wash: c }), P('M12 20 9 4.4M12 20V4M12 20l3-15.6M12 20 6.4 6.6M12 20l5.6-13.4', NO)],
  fernfossil: (c) => [SLAB(c), P('M12 17V7M12 9.5 9 8M12 9.5 15 8M12 12.5 8 11M12 12.5l4-1.5M12 15.5 7.5 14M12 15.5l4.5-1.5', NO)],
  trilobite: (c) => [P('M5.5 9.5a6.5 5.5 0 0 1 13 0z', { wash: c }), P('M6.5 9.5h11l-2 11h-7z', { wash: c }), P('M7 12.5h10M7.5 15.5h9M8 18.3h8M10.5 9.5v11M13.5 9.5v11', NO), dot(9, 7), dot(15, 7)],
  ammonite: (c) => [C(12, 12, 8.5, { wash: c }), P('M12 12a1 1 0 0 1 1 1 2 2 0 0 1-2 2 3 3 0 0 1-3-3 4 4 0 0 1 4-4 5 5 0 0 1 5 5 6 6 0 0 1-6 6', NO), P('M17.5 5.5l-1.2 1.8M20 10.5l-2 .5M6 5.5l1.2 1.8', NO)],
  fishfossil: (c) => [SLAB(c), P('M7 12h9.5M9.5 9.5v5M12 9v6M14.5 9.5v5', NO), P('M7 12l2.5-2.8v5.6z', NO), P('M16.5 12l2.5-2.5v5z', NO)],
  sharktooth: (c) => [P('M5 7c2 1 5 1 7 0s5-1 7 0L12 21z', { wash: c }), P('M5 7c0-1.8 3-3 7-3s7 1.2 7 3c-2-1-5-1-7 0S7 8 5 7z', { wash: tint(c, .5) }), P('M8 11l1-.6M16 11l-1-.6M9.5 15l1-.5M14.5 15l-1-.5', NO)],
  amber: (c) => [P('M8 3.5h8l4 7.5-4 9.5H8L4 11z', { wash: c }), P('M10.8 10h2.4l.5 4.5h-3.4z', NO), P('M10.6 11 9 10.4M13.4 11l1.6-.6M10.5 13.5 9 14.4M13.5 13.5l1.5.9M12 10V8.6', NO), P('M7.5 8 9 5.5', NO)],
  raptorclaw: (c) => [P('M6 20c0-7 4-13 13-16-4 4-6 9-6 16z', { wash: c }), P('M5 20h9M8 16.5h4', NO)],
  mammothtusk: (c) => [P('M3 18c8 1 14-4 17-14 1.5 7-2 14-10 16.5-2.5.8-5 .5-7-.5z', { wash: c }), P('M9 17l1 2.8M14.5 13.5l2 1.6M18 8.5l2 .6', NO)],
  trikehorn: (c) => [P('M6.5 19c2-7 6-12 13-15-2 6-3 10-3 15z', { wash: c }), P('M4 19h15M4.5 21.5h14', NO), P('M9.5 15c1.6.4 3.4.4 5.5 0M12 10.5c1.3.3 2.6.3 4 0', NO)],
  dinoegg: (c) => [...Egg.map(([t, a]) => [t, { ...a, wash: c }]), dot(10, 11), dot(14, 13.5), dot(10.5, 16), P('M14 7.5l-1 2 1.5 1', NO)],
  trexskull: (c) => [P('M3 12c0-3.5 3-6 7-6h5c3.5 0 6 2.5 6 5.5V14h-4l-1 2H7c-2.5 0-4-1.7-4-4z', { wash: c }), P('M7 16l1 3h7l1-3', { wash: c }), C(15.3, 10, 1.6, { wash: 'none' }),
    dot(5.5, 10), P('M9 16v1.3M11.5 16v1.3M14 16v1.3', NO)],
};

// ── 물약 (병 모양 + 물약 색) ──
const SPARK = P('M19 2.5v3.5M17.2 4.2h3.6', NO);
const ROUND_FLASK = (c, extra = []) => [P('M5 15h14a7 7 0 0 1-14 0z', { line: 'none', wash: c }), ...FlaskRound.map(([t, a]) => [t, { ...a, wash: 'none' }]), ...extra];
const TALL = (c, cap) => [P('M8 12h8v7a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z', { line: 'none', wash: c }),
  P('M10 3v3L8 9v10a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V9l-2-3V3', NO), cap ?? P('M9 3h6', NO), P('M8 12h8', NO)];
const POTION = {
  potHp1: (c) => ROUND_FLASK(c), potMp1: (c) => ROUND_FLASK(c),
  potHp2: (c) => TALL(c), potMp2: (c) => TALL(c),
  potAll1: (c) => [P('M5.3 13.2h13.4L12 20.5z', { line: 'none', wash: c }), P('M11 3v4.4M13 3v4.4M10 3h4', NO), P('M12 21l-6.5-6.6a4 4 0 0 1 6.5-5 4 4 0 0 1 6.5 5z', NO)],
  potHp3: (c) => [P('M6.45 15h11.1l2.2 4.04A2 2 0 0 1 18 22H6a2 2 0 0 1-1.75-2.96z', { line: 'none', wash: c }), ...FlaskConical.filter(([, a]) => a.d !== 'M8.5 2h7').map(([t, a]) => [t, { ...a, wash: 'none' }]),
    P('M8 3c0-1.4 1.8-2.3 4-2.3s4 .9 4 2.3z', { wash: WOOD })],
  potMp3: (c) => TALL(c, P('M6.5 4.5a5.5 3.5 0 0 1 11 0c0 .8-2.5 1.5-5.5 1.5s-5.5-.7-5.5-1.5z', { wash: CORAL })),
  potAll2: (c) => [P('M6 11h12v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z', { line: 'none', wash: c }), P('M10 3h4v3h2a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2z', NO),
    P('M6 11h12', NO), P('M14 4.5c1.5-2 3.5-2.5 5-2-.5 2-2.5 3-5 2z', { wash: LEAF })],
  potFull: (c) => ROUND_FLASK(c, [SPARK, P('M4 5v2M3 6h2', NO)]),
  potGold: (c) => ROUND_FLASK(c, [P('M12 13.2l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z', { wash: GOLD }), SPARK]),
};

// ── 몬스터 부산물 (이모지가 겹치는 것만 따로 그림, 나머지는 그 이모지 모양에 부산물 색) ──
const TUFT = (c, more) => [P('M6 20c0-5 1-10 3-15 1 4 1.5 7 1.5 9 .5-4 1.5-7 3.5-9.5.5 3.5.5 6.5 0 9 1-3 3-5 5-6-1 4-2 8-3 12.5z', { wash: c }),
  P(more ? 'M9 19c0-3 .3-5 .8-7M13 19c.2-2.5.6-4.5 1.3-6' : 'M10 19c.2-2.5.5-4 1-5.5', NO)];
const LOOT_DRAW = {
  loot_pigeon: (c) => Feather.map(([t, a]) => [t, { ...a, wash: c }]),
  loot_sparrow: (c) => [P('M12 15c-4 0-6-3-6-6.5S9 3 12 3s6 2.5 6 5.5-2 6.5-6 6.5z', { wash: c }), P('M12 21V6M12 10 9 8M12 12.5l3-2.5', NO)],
  loot_magpie: (c) => [P('M9 17c-1-6 3-12 11-14-1 8-6 13-11 14z', { wash: c }), P('M15 4.6c2-.8 3.5-1.3 5-1.6-.3 2-1 4-2 5.5z', { line: 'none', wash: '#6a7a9a' }), P('M5 21l4-4M9 17 16 7', NO)],
  loot_heron: (c) => [P('M4 21c4-5 8-12 16-18-2 6-7 13-14 17z', { wash: c }), P('M4 21 17 6M9.5 14.5 7.5 13.5M12.5 11 10.5 9.8M14 13.5l2 .3', NO)],
  loot_whisker: (c) => [fuzz(12, 12.5, 6.5, 13), P('M9 10.5c1 .6 2 .6 3 0M11 14.5c1.2.5 2.3.4 3.3-.2M8.5 13.5h.01', NO), P('M18 17.5c1.5 1 2.5 2.5 3 4', NO), C(12, 12.5, 6.8, { line: 'none', wash: c })],
  loot_bearfur: (c) => TUFT(c), loot_momfur: (c) => [...TUFT(c, true), SPARK],
  loot_wolf: (c) => [P('M4 19c2-4 2-9 0-14 4 2 6 6 6 10 1-4 3-7 6-9-1 4-1 8 1 11 1-2 2.5-3 4-3.5-1 2.5-1.5 4.5-1.5 6z', { wash: c }), P('M9 17.5c.3-1.5.3-3 0-4.5M15 17.5c.3-2 .7-3.5 1.5-5', NO)],
  loot_mane: (c) => [P('M4 4h15c1 3-1 5 0 8s-1 5 0 8H6c1-3-1-5 0-8s-1-5-2-8z', { wash: c }), P('M8.5 6c1 2-.5 4 .5 6s-.5 4 .5 6M13.5 6c1 2-.5 4 .5 6s-.5 4 .5 6', NO)],
  loot_ink: (c) => [P('M8 13h8v6a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z', { line: 'none', wash: c }), P('M8 9h8v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2zM10 9V6h4v3M9.5 6h5', NO),
    P('M18.5 2.5c1 1.5 1.5 2.3 1.5 3a1.5 1.5 0 0 1-3 0c0-.7.5-1.5 1.5-3z', { wash: c })],
  loot_nib: (c) => PenTool.map(([t, a]) => [t, { ...a, wash: c }]),
  // 왕두꺼비 혹: 울퉁불퉁한 혹 덩어리 위에 작은 혹 셋 (이마의 금빛 혹 왕관처럼 가운데가 높음)
  // 왕두꺼비 혹: 울퉁불퉁 둥근 혹 덩어리에 큼직한 금빛 혹 둘 (작은 혹은 선이 뭉쳐 까매져서 크게)
  loot_wart: (c) => [P('M2 17.5c0-3.8 2-6.4 4.6-7.2C7 6.4 9.3 3.5 12 3.5s5 2.9 5.4 6.8c2.6.8 4.6 3.4 4.6 7.2 0 2.3-1.5 3.8-3.8 3.8H5.8C3.5 21.3 2 19.8 2 17.5z', { wash: c }),
    C(12, 9.8, 3, { wash: GOLD, line: 'none' }), C(7.4, 16.2, 2.8, { wash: GOLD, line: 'none' }), C(16.6, 16.2, 2.8, { wash: GOLD, line: 'none' })], // 혹은 선 없이 면만 (선이 있으면 둥근 테가 뭉쳐 안경처럼 보였다)
};

// ── 아이템 id → 그림 ──
const by = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
const FL = by(FLOWER_ITEMS), MU = by(MUSHROOMS), SD = by(SEEDS), FO = by(FOSSILS), FI = by(FISH), ST = by(STONES), WO = by(WOODS), BU = by(BUGS), PO = by(POTIONS), LO = by(LOOT);
function draw(id) {
  let x;
  if (FRUIT_NAMES[id]) return FOOD[id]?.(); // 과일 (가방 칸 · 창고)
  if ((x = FL[id])) return (FLOWER[x.species] ?? FLOWER.rose)(tint(x.color));
  if ((x = SD[id])) return packet(x.species, tint(x.color));
  if ((x = MU[id])) return MUSH[id]?.(tint(x.color));
  if ((x = FI[id])) { const [b, m] = FISH_LOOK[id] ?? ['slim', 'none']; return [...BODY[b](tint(x.color)), ...MARK[m]()]; }
  if ((x = BU[id])) return (BUG[x.model] ?? BUG.goldbeetle)(tint(x.color), tint(x.color2 ?? x.color, .25), TAIL.has(id));
  if ((x = ST[id])) return STONE[id]?.(tint(x.color));
  if ((x = WO[id])) return x.shape === 'branch' ? BRANCH(tint(x.bark)) : LOG(tint(x.bark), tint(x.inner, .1), WOOD_LOOK[id]);
  if ((x = FO[id])) return FOSSIL[id]?.(tint(x.color));
  if ((x = PO[id])) return POTION[id]?.(tint(x.color, .1));
  if ((x = LO[id])) return (LOOT_DRAW[id] ?? ((c) => emojiNode(x.icon)?.map(([t, a]) => [t, { ...a, wash: c }])))(tint(x.color));
}
const cache = new Map();
export function itemSvg(id) {
  if (!cache.has(id)) { const node = draw(id); cache.set(id, node ? svg(node, id, undefined) : undefined); }
  return cache.get(id);
}

// ── 가구 · 집 부품 (하나하나 따로 그림 · w: 고른 나무 색, 나무를 안 쓰는 것은 제 색) ──
const E = (cx, cy, rx, ry, a = {}) => ['ellipse', { cx: `${cx}`, cy: `${cy}`, rx: `${rx}`, ry: `${ry}`, ...a }];
const W_ = '#ffffff', SOIL = '#d2ad7e';
const FLOWERET = (x, y, r, c) => P(fuzz(x, y, r, 5)[1].d, { wash: c });
const WINDOW_GLASS = { wash: SKY };
const PAPER = (c, pattern = []) => [P('M4 3h14a2.5 2.5 0 0 1 0 5H4a2.5 2.5 0 0 1 0-5z', { wash: tint(c, .35) }),
  P('M5 8h12v10.5c-1.8 0-3 1-3 2.5H5z', { wash: c }), P('M17 18.5c-1.7 0-2.6.9-2.6 2.2', NO), ...pattern];
const TILE = (c, pattern = []) => [P('M3 3h18v18H3z', { wash: c }), ...pattern];
const BLUSH = { line: 'none', wash: '#ff9db5' }; // 인형 볼
const HOUSE = {
  // 집 부품
  floor: (w) => [P('M3 6h18v12H3z', { wash: w }), P('M3 10h18M3 14h18M9 6v4M15 10v4M7 14v4M17 14v4', NO)],
  wall: (w) => [P('M3 4h18v16H3z', { wash: w }), P('M3 9.3h18M3 14.7h18', NO), dot(5.5, 6.6), dot(5.5, 12), dot(5.5, 17.4)],
  door: (w) => [P('M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17', { wash: w }), P('M3 21h18M9 6.5h6v4.5H9z', NO), dot(15, 14)],
  roof_grass: () => [P('M2 15 12 4l10 11z', { wash: '#ecd57e' }), P('M2 15l1.7 2.2L5.4 15l1.7 2.2L8.8 15l1.7 2.2 1.5-2.2 1.7 2.2 1.7-2.2 1.7 2.2 1.7-2.2 1.7 2.2L22 15', NO), P('M8 11l1-2.5M12 10V7.5M16 11l-1-2.5', NO)],
  window: (w) => [P('M3 4h18v16H3z', { wash: w }), P('M7.5 8h9v8h-9z', WINDOW_GLASS), P('M12 8v8M7.5 12h9', NO)],
  roof_log: (w) => [P('M2 15 12 5l10 10z', { wash: w }), P('M6 11h12M4 13h16M8.8 8.2h6.4', NO), P('M2 15h20', NO)],
  trim: () => [P('M2 11h20v7H2z', { wash: GREY }), P('M7 11v7M12 11v7M17 11v7', NO), P('M4.5 14.5h.01M9.5 13.5h.01M14.5 15h.01M19.5 13.8h.01', NO)],
  fence: () => [P('M3.5 21V7.5l2-3 2 3V21zM10 21V7.5l2-3 2 3V21zM16.5 21V7.5l2-3 2 3V21z', { wash: WOOD }), P('M7.5 10.5H10M14 10.5h2.5M7.5 16H10M14 16h2.5', NO)],
  flowerbox: () => [P('M3 13h18l-2 7H5z', { wash: WOOD }), FLOWERET(8, 7.5, 2.6, PINK), FLOWERET(16, 7.5, 2.6, GOLD), P('M8 10.6V13M16 10.6V13M12 13v-2c0-1.5.8-2.5 2-3', NO)],
  mailbox: () => [P('M4 13V9a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v4z', { wash: CORAL }), P('M12 13v8M8 21h8M7.5 9h4', NO), P('M17 9V5.5h2.5V7H17', { wash: GOLD })],
  nameplate: (w) => [P('M3.5 6h17v9h-17z', { wash: w }), P('M8 15v6M16 15v6M7.5 9.5h9M9.5 12h5', NO)],
  logwall: (w) => [0, 5.2, 10.4].map((y) => P(`M5 ${4 + y}h14a2.4 2.4 0 0 1 0 4.8H5a2.4 2.4 0 0 1 0-4.8z`, { wash: w })).concat([dot(5, 6.4), dot(5, 11.6), dot(5, 16.8)]),
  olddoor: (w) => [P('M6 21V9a6 6 0 0 1 12 0v12', { wash: w }), P('M10 3.4V21M14 3.4V21M3 21h18', NO), P('M6 10h2.5M6 17h2.5', NO), dot(16, 14)],
  // 가구
  chair: (w) => [P('M7 3h10v8H7z', { wash: w }), P('M5 11h14v3.5H5z', { wash: w }), P('M6.5 14.5V21M17.5 14.5V21M10 6h4', NO)],
  box: (w) => [P('M4 7h16v13H4z', { wash: w }), P('M3 4h18v3H3z', { wash: tint(w, .3) }), P('M4 11.3h16M4 15.6h16M9 7v4.3M15 11.3v4.3M10 15.6V20', NO)],
  desk: (w) => [P('M2 8h20v3.5H2z', { wash: w }), P('M12.5 11.5h7v5h-7z', { wash: tint(w, .3) }), P('M4 11.5V21M20 11.5V21', NO), P('M15 14h2', NO)],
  pot: () => [P('M7 13h10l-1.5 8h-7z', { wash: CORAL }), P('M12 13c-1-4-4-6.5-7.5-6.5 0 3.5 3 6.5 7.5 6.5z', { wash: LEAF }), P('M12 13c1-5 4-8 7.5-8.5 0 4-3 7.5-7.5 8.5z', { wash: LEAF }), P('M6.5 15.5h11', NO)],
  basket: () => [C(9, 9.5, 2.6, { wash: CORAL }), C(14.5, 9.2, 2.6, { wash: GOLD }), P('M3 11h18l-2 9H5z', { wash: WOOD }), P('M5 11a7 8 0 0 1 14 0', NO), P('M4 14.5h16M8 11l1 9M12 11v9M16 11l-1 9', NO)],
  bed: (w) => [P('M2 13h20v4.5H2z', { wash: SKY }), P('M2 5v15M22 12v8', { wash: 'none' }), P('M2 5h2.5v8H2z', { wash: w }), P('M5 9h4.5a2 2 0 0 1 0 4H5z', { wash: W_ }), P('M11 11h11v2H11z', { wash: PINK }), P('M2 17.5h20', NO)],
  cushion: () => [P('M3.5 12c0-4.6 3.8-7.4 8.5-7.4s8.5 2.8 8.5 7.4-3.8 7.4-8.5 7.4-8.5-2.8-8.5-7.4z', { wash: GOLD }), dot(12, 12), P('M8 9.5 9.5 11M16 9.5 14.5 11M8 14.5 9.5 13M16 14.5 14.5 13', NO)],
  hearth: () => [P('M2 5.5h20v2.5H2z', { wash: WOOD }), P('M3.5 8h17v13h-17z', { wash: GREY }), P('M8 21v-5.5a4 4 0 0 1 8 0V21', { wash: '#6a5a4a' }),
    P('M12 20.5c-2 0-2.8-1.6-2-3.6.8 1 1.4 1 2-.6 1 1.5 2.4 2 2 2.6-.3.9-1 1.6-2 1.6z', { wash: ORANGE }), P('M3.5 12h4.5M16 12h4.5', NO)],
  fossilcase: (w) => [P('M3 8h18v8H3z', WINDOW_GLASS), P('M2 16h20v2H2z', { wash: w }), P('M5 18v3M19 18v3', NO), P('M8.5 11v3M15.5 11v3M8.5 12.5h7', NO)],
  frame: (w) => [P('M3 4h18v16H3z', { wash: w }), P('M6 7h12v10H6z', WINDOW_GLASS), P('M6 15l4-4 3 3 2-2 3 3', { wash: LEAF }), dot(15, 9.5)],
  wardrobe: (w) => [P('M4 3h16v17H4z', { wash: w }), P('M12 3v17M6 20v1.5M18 20v1.5', NO), dot(10.3, 11.5), dot(13.7, 11.5)],
  bookshelf: (w) => [P('M4 3h16v18H4z', { wash: w }), P('M4 9h16M4 15h16', NO), P('M6.5 9V4.8h2V9zM9.5 9V5.5h2V9z', { wash: SKY }), P('M13 9l1.2-4 1.9.5L15 9z', { wash: CORAL }),
    P('M6.5 15v-4.5h2V15zM11 15v-4h2v4z', { wash: GOLD }), P('M14 15v-4.3h2.2V15z', { wash: LEAF }), P('M6.5 21v-4h2v4z', { wash: LILAC })],
  bugbox: (w) => [P('M3.5 3.5h17v17h-17z', { wash: w }), P('M12 11C10.5 7.5 6.5 6.5 6.5 9.5s3 3 5.5 1.5zM12 11c1.5-3.5 5.5-4.5 5.5-1.5s-3 3-5.5 1.5z', { wash: LILAC }),
    P('M12 11c-1.5 1.5-3.5 3.5-4 6M12 11c1.5 1.5 3.5 3.5 4 6M12 8.5V15', NO)],
  fishtank: () => [P('M3 9h18v11H3z', { line: 'none', wash: SKY }), P('M3 6h18v14H3z', NO), P('M3 9c2 1 4-1 6 0s4 1 6 0 4-1 6 0', NO),
    P('M7 14.5c1.5-2 4-2 6 0-2 2-4.5 2-6 0zM13 14.5l2.5-1.8v3.6z', { wash: ORANGE }), dot(17, 12), dot(18.5, 10.5)],
  lamp: () => [P('M7 3.5h10l2.5 7.5h-15z', { wash: GOLD }), P('M12 11v8.5M8 21h8', NO), P('M2.5 9l1.8.5M21.5 9l-1.8.5M3.5 4l1.5 1M20.5 4 19 5', NO)],
  rocker: (w) => [P('M6 3.5h3.5l1.2 9.5H7.2z', { wash: w }), P('M7 13h11.5v2.8H7z', { wash: w }), P('M9 15.8l-1 3.5M16.5 15.8l1 3.5', NO), P('M3 18c4.5 3.5 14 3.5 18.5-.5', NO)],
  partition: (w) => [P('M2 5l6.5 2v14L2 19zM8.5 7 15.5 5v14l-7 2zM15.5 5l6.5 2v14l-6.5-2z', { wash: w })],
  partshort: (w) => [P('M7.5 3.5h9v15h-9z', { wash: w }), P('M6 21h4.5M13.5 21H18M9.5 18.5V21M14.5 18.5V21M7.5 8h9', NO)],
  teddy: () => emojiNode('🧸').map(([tg, a]) => [tg, { ...a, wash: PEACH }]),
  bearrug: () => [P('M4 9c0-2 2-3 4-2 1-2 7-2 8 0 2-1 4 0 4 2s-1 2-1 3 1 2 1 4-2 3-4 2c-1 2-7 2-8 0-2 1-4 0-4-2s1-3 1-4-1-1-1-3z', { wash: WOOD }),
    C(12, 12, 3.2, { wash: tint(WOOD, .4) }), dot(10.8, 11.3), dot(13.2, 11.3), P('M11.4 13.2h1.2', NO)],
  logstool: (w) => [P('M5 9v9c0 1.7 3.1 3 7 3s7-1.3 7-3V9', { wash: w }), E(12, 9, 7, 3, { wash: tint(w, .4) }), E(12, 9, 2.8, 1.1, NO), P('M8 13.5v3M15.5 14v3', NO)],
  roundtable: (w) => [P('M2 9c0-1.7 4.5-3 10-3s10 1.3 10 3-4.5 3-10 3S2 10.7 2 9z', { wash: w }), P('M12 12v8M7.5 21h9', NO), P('M10 6.6c0-1.6.8-2.6 2-2.6s2 1 2 2.6', { wash: W_ })],
  wallshelf: (w) => [P('M2.5 12h19v3h-19z', { wash: w }), P('M5.5 15l2.5 3.5M18.5 15 16 18.5', NO), P('M4.5 5.5h5.5V12H4.5z', { wash: SKY }), P('M14 8.5h5.5l-.8 3.5h-3.9z', { wash: CORAL }), P('M16.8 8.5c0-2 1-3.5 2.7-4.3', NO)],
  planter: (w) => [P('M2 13h20v7.5H2z', { wash: w }), P('M4.5 5l1.3 1.1 1.4-1.6 1.4 1.6L9.9 5v3a2.7 2.7 0 0 1-5.4 0z', { wash: PINK }), P('M14.1 5l1.3 1.1 1.4-1.6 1.4 1.6 1.3-1.1v3a2.7 2.7 0 0 1-5.4 0z', { wash: CORAL }),
    P('M7.2 10.7V13M16.8 10.7V13M12 13V9.5', NO)],
  drawers: (w) => [P('M4 3.5h16v17H4z', { wash: w }), P('M4 9.2h16M4 14.8h16', NO), P('M10.3 6.3h3.4M10.3 12h3.4M10.3 17.6h3.4', NO)],
  easel: () => [P('M12 2v3M6.5 21 10 13M17.5 21 14 13', NO), P('M4.5 4.5h15v9h-15z', { wash: W_ }), C(9, 9, 1.6, { line: 'none', wash: PINK }), C(13.5, 8, 1.6, { line: 'none', wash: SKY }), P('M7 11.5c2-2 4-.5 5.5-1.5s3-1.5 4.5-.5', NO)],
  rug: () => [P('M2 12c0-4 4.5-7 10-7s10 3 10 7-4.5 7-10 7S2 16 2 12z', { wash: CORAL }), E(12, 12, 6.5, 4.4, { wash: GOLD }), E(12, 12, 3, 2, { wash: SKY })],
  fruittree: () => [C(12, 8, 5.8, { wash: LEAF }), C(9.5, 7, 1.2, { line: 'none', wash: CORAL }), C(14.5, 9.5, 1.2, { line: 'none', wash: CORAL }), P('M12 13.8V16', NO), P('M8 16h8l-1 5H9z', { wash: CORAL })],
  bugjar: () => [C(12, 14, 3.8, { line: 'none', wash: '#f6ef86' }), P('M7 7.5h10V19a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z', NO), P('M6 4h12v3.5H6z', { wash: WOOD }), dot(10.5, 13), dot(13.5, 15.5), dot(12, 11)],
  clock: (w) => [P('M7 2h10v20H7z', { wash: w }), C(12, 7, 3.3, { wash: W_ }), P('M12 5.5V7l1.2.9M12 12v5', NO), C(12, 18, 1.4, { wash: GOLD })],
  sofa: () => [P('M4 11V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4', { wash: PEACH }), P('M2 11a2 2 0 0 1 4 0v3h12v-3a2 2 0 0 1 4 0v6H2z', { wash: PEACH }), P('M4 17v2.5M20 17v2.5M12 5v9', NO)],
  winframe: (w) => [P('M3 3.5h18v14H3z', { wash: w }), P('M5.5 6h5.3v9H5.5zM13.2 6h5.3v9h-5.3z', WINDOW_GLASS), P('M2 17.5h20V20H2z', { wash: w })],
  winround: (w) => [C(12, 12, 9, { wash: w }), C(12, 12, 6, WINDOW_GLASS), P('M12 6v12M6 12h12', NO)],
  wincurtain: () => [P('M5 5h14v14H5z', WINDOW_GLASS), P('M2 4h20', NO), P('M3 4h5c0 5-1 10-3 15H3zM21 4h-5c0 5 1 10 3 15h2z', { wash: PINK }), P('M3.5 13h3.5M17 13h3.5', NO)],
  snowframe: () => [P('M3 3h18v18H3z', { wash: WOOD }), P('M6 6h12v12H6z', WINDOW_GLASS), C(12, 14.6, 2.6, { wash: W_ }), C(12, 10.2, 1.9, { wash: W_ })],
  snowdoll: () => emojiNode('⛄').map(([tg, a]) => [tg, { ...a, wash: W_ }]),
  // 인형뽑기 인형 (shared/gacha.js DOLLS · 3D 모양은 client/src/plush.js)
  plushBunny: () => [P('M5.5 11C4 6 4.5 1.8 7 1.8s3.6 3.6 3.4 7.4M13.6 9.2C13.4 5.4 14.5 1.8 17 1.8s3 4.2 1.5 9.2', { wash: '#ffc4d2' }), E(12, 15.2, 9.3, 6.8, { wash: '#fff6f2' }), dot(8, 15), dot(16, 15), C(5.8, 17.6, 1.5, BLUSH), C(18.2, 17.6, 1.5, BLUSH), P('M10.8 17.2c.4 1 2 1 2.4 0', NO)],
  plushChick: () => [P('M12 5.5V2M12 5.5 9 3.2M12 5.5l3-2.3', NO), C(12, 13.8, 8.3, { wash: '#ffe27a' }), dot(8, 12.8), dot(16, 12.8), C(6.4, 16, 1.5, BLUSH), C(17.6, 16, 1.5, BLUSH), E(12, 15.6, 2.6, 1.7, { line: 'none', wash: '#f07a1e' })],
  plushFrog: () => [C(6.8, 7, 4, { wash: W_ }), C(17.2, 7, 4, { wash: W_ }), E(12, 15, 10, 6.6, { wash: '#9bdc7c' }), dot(6.8, 7), dot(17.2, 7), C(5.2, 15.5, 1.6, BLUSH), C(18.8, 15.5, 1.6, BLUSH), P('M8 15c2 3.2 6 3.2 8 0', NO)],
  plushPanda: () => [C(4.8, 5.8, 3, { wash: '#4a4a55' }), C(19.2, 5.8, 3, { wash: '#4a4a55' }), E(12, 13.5, 9.8, 8, { wash: '#fcfbf6' }), E(7.8, 13.4, 1.1, 1.5, { wash: '#4a4a55' }), E(16.2, 13.4, 1.1, 1.5, { wash: '#4a4a55' }), C(5.4, 17, 1.4, BLUSH), C(18.6, 17, 1.4, BLUSH), P('M10.9 16.8c.4.9 1.8.9 2.2 0', NO)],
  plushCat: () => [P('M3.2 11 3.8 2.8l6 4M20.8 11l-.6-8.2-6 4', { wash: '#ffb8ca' }), E(12, 14, 9.6, 7.6, { wash: '#ffc588' }), P('M12 6.6v2.8', NO), dot(8, 13.6), dot(16, 13.6), C(5.8, 16.6, 1.5, BLUSH), C(18.2, 16.6, 1.5, BLUSH), P('M10.8 16.6c.4 1 2 1 2.4 0', NO)],
  plushPenguin: () => [E(12, 12, 9.6, 9.4, { wash: '#5b7fae' }), P('M12 8.2c-2-2.6-6.6-1.6-6.6 3.4 0 4.6 3 7.4 6.6 7.4s6.6-2.8 6.6-7.4c0-5-4.6-6-6.6-3.4z', { line: 'none', wash: W_ }), dot(8.6, 11.8), dot(15.4, 11.8), C(7.4, 15, 1.4, BLUSH), C(16.6, 15, 1.4, BLUSH), E(12, 14.4, 2.3, 1.6, { line: 'none', wash: '#f59a1e' })],
  plushPig: () => [P('M3.6 10.5C2.4 6.5 3 3.4 4.4 3.4c2 0 4.4 1.4 5.4 3.2M20.4 10.5c1.2-4 .6-7.1-.8-7.1-2 0-4.4 1.4-5.4 3.2', { wash: '#ff9db5' }), E(12, 13.8, 9.6, 7.8, { wash: '#ffc9d6' }), dot(6.8, 12), dot(17.2, 12), E(12, 15.2, 4.2, 3, { wash: '#ff9db5' }), dot(10.7, 15.2), dot(13.3, 15.2)],
  plushDino: () => [P('M4.5 8.5C3.6 5 6 3 8 4.8 8.4 1.4 15.6 1.4 16 4.8c2-1.8 4.4.2 3.5 3.7', { wash: '#ffdc7a' }), E(12, 13.8, 9.6, 7.8, { wash: '#92e3c4' }), dot(7.6, 12), dot(16.4, 12), C(5.4, 15.2, 1.5, BLUSH), C(18.6, 15.2, 1.5, BLUSH), P('M8 16.2c2 2 6 2 8 0M13.4 17.4l.8 1.8 1-2.2', NO)],
  plushWhale: () => [P('M9 6.2V4M9 4C8 2 5.8 2 5.4 3.6M9 4c1-2 3.2-2 3.6-.4', NO), P('M17 11.5c1.8-.6 2.4-2.4 1.6-5 1.6-.6 2.6.2 2.8 1.6.8-1 1.6-1 1.6.2 0 6-1 13.2-10.6 13.2C5.6 21.5 1.4 18.6 1.4 14.2S5 7.4 9.4 7.4c3.8 0 5.2 3.4 7.6 4.1z', { wash: '#8cc8fa' }), dot(5.6, 13.6), dot(12, 13.6), C(3.9, 16.4, 1.3, BLUSH), C(13.9, 16.4, 1.3, BLUSH), P('M7.8 15.6c.4.9 1.6.9 2 0', NO)],
  plushUnicorn: () => [P('M9.8 6.8 12 .8l2.2 6z', { wash: GOLD }), P('M3.6 10.5 4 4l5 2.8M20.4 10.5 20 4l-5 2.8', { wash: '#ffb3c6' }), E(12, 14.2, 9.6, 7.6, { wash: '#fffafd' }), C(8.4, 8.6, 2.3, { line: 'none', wash: '#ffb3c6' }), C(12, 8.2, 2.3, { line: 'none', wash: '#fff3a8' }), C(15.6, 8.6, 2.3, { line: 'none', wash: '#b3dcff' }), dot(8, 14.4), dot(16, 14.4), C(5.8, 17, 1.5, BLUSH), C(18.2, 17, 1.5, BLUSH), P('M10.8 17c.4 1 2 1 2.4 0', NO)],
  snowglobe: () => [C(12, 10, 7.2, WINDOW_GLASS), C(12, 12.5, 2.3, { wash: W_ }), C(12, 8.8, 1.6, { wash: W_ }), P('M5.5 17h13l1.5 4.5H4z', { wash: WOOD }), dot(8, 7), dot(16, 8), dot(15, 12.5)],
  // 마당
  yfence: (w) => [P('M2 6.5h20v4H2zM2 13h20v4H2z', { wash: w }), P('M5 4v17M19 4v17', NO)],
  ystep: () => [E(7, 16.5, 4.2, 3, { wash: GREY }), E(16.5, 17.5, 3.6, 2.6, { wash: GREY }), E(13, 7.5, 4.2, 3, { wash: GREY })],
  ywood: () => [C(7, 16.5, 3.4, { wash: WOOD }), C(14, 16.5, 3.4, { wash: WOOD }), C(10.5, 10.5, 3.4, { wash: WOOD }), dot(7, 16.5), dot(14, 16.5), dot(10.5, 10.5), P('M17.5 10.5 21 7', NO)],
  ygravel: () => [P('M2.5 12c0-4 4.2-7 9.5-7s9.5 3 9.5 7-4.2 7-9.5 7-9.5-3-9.5-7z', { wash: '#e6e0d4' }), ...[[7, 10], [10.5, 8.5], [14, 10], [17, 12], [8, 14], [12, 13], [15, 15.5], [10, 16.5]].map(([x, y]) => dot(x, y))],
  ydeck: (w) => [P('M3 3h18v18H3z', { wash: w }), P('M7.5 3v18M12 3v18M16.5 3v18', NO), dot(5.2, 5.5), dot(9.8, 18.5), dot(14.2, 5.5), dot(18.8, 18.5)],
  yflower: () => [P('M2 20c0-3.5 4.5-5.5 10-5.5s10 2 10 5.5z', { wash: SOIL }), FLOWERET(6.5, 9.5, 2.5, PINK), FLOWERET(17.5, 9.5, 2.5, GOLD), FLOWERET(12, 6, 2.5, LILAC),
    P('M6.5 12.5v2.6M17.5 12.5v2.6M12 9v5.5', NO)],
  ypond: () => [P('M2.5 13c0-4 3.8-7 9.5-7s9.5 3 9.5 7-4.2 6-9.5 6-9.5-2-9.5-6z', { wash: SKY }), P('M8 13c1.5-1.8 3.8-1.8 5.5 0-1.7 1.8-4 1.8-5.5 0zM13.5 13l2.3-1.6v3.2z', { wash: ORANGE }), P('M5.5 10c1-.8 2-1 3-1', NO)],
  ybench: (w) => [P('M3 5h18v4.5H3z', { wash: w }), P('M2 12h20v3H2z', { wash: w }), P('M4.5 9.5V12M19.5 9.5V12M4.5 15v6M19.5 15v6', NO)],
  ygarden: () => [P('M2 10h20v10.5H2z', { wash: SOIL }), P('M2 13.5h20M2 17h20', NO), P('M7 10V7M7 8c-1.5-1.6-3-1.8-4.2-1.3M7 8c1.5-1.6 3-1.8 4.2-1.3M17 10V7M17 8c-1.5-1.6-3-1.8-4.2-1.3M17 8c1.5-1.6 3-1.8 4.2-1.3', NO)],
  ytree: () => [P(fuzz(12, 9, 6, 7)[1].d, { wash: LEAF }), P('M10.5 15h3v6h-3z', { wash: WOOD }), P('M5 21h14', NO)],
  ylamp: () => [P('M8 5h8l-1 8H9z', { wash: ORANGE }), P('M7 5h10M12 2.5V5M12 13v8M8 21h8', NO), dot(12, 9)],
  ybigpond: () => [P('M2 12c0-5 4.5-8 10-8s10 3 10 8-4.5 8-10 8S2 17 2 12z', { wash: SKY }), P('M5.5 13a3.5 2.3 0 1 0 7 0 3.5 2.3 0 1 0-7 0z', { wash: LEAF }),
    P('M16 8.5c1.4 1.3 2 2.6 2 4s-.6 2-2 2.8c-1.4-.8-2-1.5-2-2.8s.6-2.7 2-4z', { wash: PINK })],
  // 벽지 · 바닥
  paper_cream: () => PAPER('#f7e6b0', [P('M8 12h6M8 15.5h6', NO)]),
  paper_stripe: () => PAPER(LEAF, [P('M8 8v11.5M11 8v11.5M14 8v11.5', NO)]),
  paper_dot: () => PAPER(PINK, [[8, 11], [12, 11], [10, 14.5], [14, 14.5], [8, 18], [12, 18]].map(([x, y]) => dot(x, y))),
  paper_flower: () => PAPER(LILAC, [P('M7.5 11.5h2.6M8.8 10.2v2.6M12 15.5h2.6M13.3 14.2v2.6M7.5 17.5h2.6M8.8 16.2v2.6', NO)]),
  paper_panel: () => PAPER(WOOD, [P('M9 8v11.5M13 8v11.5', NO), dot(7, 10), dot(11, 10), dot(15, 10)]),
  paper_star: () => PAPER('#8f9de0', [P('M9 10.5v3M7.5 12h3M14 15v2.6M12.7 16.3h2.6', NO), dot(13.5, 10.5), dot(8, 17)]),
  tile_check: () => TILE(W_, [P('M3 3h6v6H3zM15 3h6v6h-6zM9 9h6v6H9zM3 15h6v6H3zM15 15h6v6h-6z', { line: 'none', wash: '#9a9a9a' }), P('M9 3v18M15 3v18M3 9h18M3 15h18', NO)]),
  tile_stone: () => TILE(GREY, [P('M3 10.5l6.5 1 2.5-8.5M9.5 11.5 11 21M11 16l10-2M12 3l3 6.5 6 1', NO)]),
  tile_mint: () => TILE(MINT, [P('M12 3l9 9-9 9-9-9z', { wash: tint(MINT, .5) })]),
  tile_parquet: () => TILE(WOOD, [P('M3 9l4.5-4.5L12 9l4.5-4.5L21 9M3 15l4.5-4.5L12 15l4.5-4.5L21 15M3 21l4.5-4.5L12 21l4.5-4.5L21 21', NO)]),
  tile_carpet: () => [P(fuzz(12, 12, 8, 16)[1].d, { wash: PINK }), P('M7 7h10v10H7z', { wash: tint(PINK, .5) }), dot(12, 12)],
  tile_marble: () => TILE('#f4f1ec', [P('M5 8c3 1 5-1 8 1s4 3 6 2M4 16c3-1 5 1 8-1 2-1.5 4-1 5 .5', NO)]),
};
// 집 물건 하나 (def id + 고른 나무 색)
const houseCache = new Map();
export function houseSvg(defId, treeColor) {
  const k = `${defId}|${treeColor ?? ''}`;
  if (!houseCache.has(k)) {
    const node = HOUSE[defId]?.(treeColor ? tint(treeColor, 0) : WOOD);
    houseCache.set(k, node ? svg(node, defId, undefined) : undefined);
  }
  return houseCache.get(k);
}

// ── 옷 (모양 = 옷 종류 · 색 = 그 옷의 색, 무늬 색은 둘째 색) ──
const lucideWash = (node, c) => node.map(([tg, a]) => [tg, { ...a, wash: c }]);
const mainColor = (l) => l.top ?? l.bottomColor ?? l.shoes ?? l.hatColor ?? l.tights ?? l.plaid?.[0] ?? l.hairAccColor ?? l.umbrellaColor ?? l.glassesColor;
const accColor = (l) => l.accent ?? l.collar ?? l.hatBand ?? l.shoeAccent ?? l.umbrellaAccent ?? l.plaid?.[1] ?? l.lensColor;
const DOTS = (pts, c, r = 1.1) => pts.map(([x, y]) => C(x, y, r, { line: 'none', wash: c }));
const TORSO = 'M7 7h10v14H7z', LONG = 'M7 7 3.5 9.5V19H7M17 7l3.5 2.5V19H17';
const TOP = {
  tee: (c) => [P('M8 3h8l5 3.5-2.5 4L16 9v12H8V9l-2.5 1.5L3 6.5z', { wash: c }), P('M10 3a2 2 0 0 0 4 0', NO)],
  street: (c, a) => [P('M7.5 3h9l5.5 4-2 4.5-3-1.5V21h-10V10l-3 1.5-2-4.5z', { wash: c }), P('M7 17.5h10V21H7z', { line: 'none', wash: a }), P('M10 3a2 2 0 0 0 4 0M7 17.5h10', NO)],
  hoodie: (c, a) => [P(LONG, { wash: c }), P(TORSO, { wash: c }), P('M8.5 7c0-2.5 1.5-4.5 3.5-4.5s3.5 2 3.5 4.5', { wash: a ?? c }), P('M9 15h6l-1 3h-4z', NO), P('M11 7v3M13 7v3', NO)],
  track: (c, a) => [P(LONG, { wash: c }), P(TORSO, { wash: c }), P('M4.3 10.2h1.4V19H4.3zM18.3 10.2h1.4V19h-1.4z', { line: 'none', wash: a }), P('M12 9v12M9.5 7 12 9l2.5-2', NO)],
  layered: (c, a) => [P('M5.4 10.6 4.5 19H7l.8-8.4M18.6 10.6l.9 8.4H17l-.8-8.4', { wash: a }), ...TOP_TEE(c)],
  sweat: (c) => [P(LONG, { wash: c }), P(TORSO, { wash: c }), P('M7 18.5h10M3.5 17h3.5M17 17h3.5M10 7a2 2 0 0 0 4 0', NO)],
  shirt: (c) => [P(LONG, { wash: c }), P(TORSO, { wash: c }), P('M9 7l3 3.5L15 7', { wash: W_ }), P('M12 10.5V21', NO), dot(13.2, 13), dot(13.2, 16.5)],
  dress: (c, a) => [P('M9 3h6l1 5 4 13H4L8 8z', { wash: c }), P('M8 8h8', NO), P('M10 3l2 2.2L14 3', { wash: a ?? W_ })],
  raincoat: (c) => [P('M8 6c0-2 1.8-3.5 4-3.5S16 4 16 6l4 3v10h-2.5v2h-11v-2H4V9z', { wash: c }), P('M8 6h8M12 6v15', NO), dot(13.3, 10), dot(13.3, 14), dot(13.3, 18)],
};
const TOP_TEE = (c) => TOP.tee(c);
const TOP_PAT = {
  stripe: (a) => [P('M8 10.5h8v1.6H8zM8 14.5h8v1.6H8zM8 18.5h8v1.6H8z', { line: 'none', wash: a })],
  line: (a) => [P('M8.2 9h1.4v12H8.2zM14.4 9h1.4v12h-1.4z', { line: 'none', wash: a })],
  floral: (a) => [P(fuzz(10, 13, 1.8, 5)[1].d, { line: 'none', wash: tint(a, 0) }), P(fuzz(14.5, 17, 1.8, 5)[1].d, { line: 'none', wash: tint(a, 0) }), dot(10, 13), dot(14.5, 17)],
  dot: (a) => DOTS([[9.5, 11.5], [14, 12.5], [11.5, 15.5], [9, 18.5], [15, 18]], a),
};
const SNOWMAN = [C(12, 16, 2.4, { wash: W_ }), C(12, 12.2, 1.7, { wash: W_ })];
const BOTTOM = {
  shorts: (c) => [P('M5 4h14l1 10h-6.5L12 9l-1.5 5H4z', { wash: c }), P('M5 6.5h14', NO)],
  skirt: (c) => [P('M7 4h10l3 13H4z', { wash: c }), P('M7 6.5h10M10 7l-1 9.5M14 7l1 9.5', NO)],
  pants: (c) => [P('M6 3h12l1 18h-5l-2-12-2 12H5z', { wash: c }), P('M6 5.5h12', NO)],
  jeans: (c) => [...BOTTOM.pants(c), P('M7.3 6c1 2 2.4 2.6 3.4 2.6M16.7 6c-1 2-2.4 2.6-3.4 2.6M5.2 18.5h4.4M14.4 18.5h4.4', NO)],
  ripped: (c) => [...BOTTOM.pants(c), P('M7.5 12.5h2M14.6 14.5h2M8 16.5h1.6M15 10.5h1.6', NO)],
  slacks: (c) => [...BOTTOM.pants(c), P('M8.6 8v12M15.4 8v12', NO)],
  jogger: (c) => [P('M6 3h12l.5 15.5-1 2.5h-4L12 9l-1.5 12h-4l-1-2.5z', { wash: c }), P('M6 5.5h12M5.8 18.5h4.6M13.6 18.5h4.6M11 5.5l-.5 2.5M13 5.5l.5 2.5', NO)],
  skinny: (c) => [P('M7 3h10l-.5 18H13L12 9l-1 12H7.5z', { wash: c }), P('M7 5.5h10', NO)],
  tennis: (c) => [P('M6 5h12l3 10H3z', { wash: c }), P('M6 7.5h12M8 7.5 6.5 15M12 7.5V15M16 7.5l1.5 7.5', NO)],
  long: (c) => [P('M8 3h8l4 18H4z', { wash: c }), P('M8 5.5h8', NO)],
  check: (c) => [...BOTTOM.long(c), P('M6.2 10.5h11.6M5 15.5h14M10.4 5.5 9.3 21M13.6 5.5 14.7 21', NO)],
};
const RAIN = 'M6 2h8v14l5.5 2c.9.4 1 1 1 1.6V21H6z';
const SHOE = {
  sneaker: (c) => [P('M2 18v-4l5-1 3-4h4l1 4 6 1.5c1 .3 1 1 1 2.5v1z', { wash: c }), P('M2 18h20v2.5H2z', { wash: W_ }), P('M9.5 10.8l2 1M8.5 12.8l2 1', NO)],
  boots: (c) => [P('M8 4h6v10.5l5.5 2c1 .4 1.5 1.2 1.5 2V20H5v-5.5L8 13z', { wash: c }), P('M5 20h16', NO), P('M8 6.5h6', NO)],
  rain: (c) => [P(RAIN, { wash: c }), P('M6 5h8', NO)],
  rainshort: (c) => [P('M6 8h8v8l5.5 2c.9.4 1 1 1 1.6V21H6z', { wash: c }), P('M6 10.5h8', NO)],
  maryjane: (c) => [P('M2 18.5c0-3 2-5 5-5h5c2 0 3 1.5 4.5 2.5 2 1 5 1 5 2.5V20H2z', { wash: c }), P('M8 13.5l2-3.5h3l-1 3.5', NO), dot(12.6, 11.5)],
  sandals: (c) => [P('M2 18h19.5v2.5H2z', { wash: c }), P('M5 18l3-5.5M10 18l2-6.5M15 18l2.5-5.5M15.5 10c2 0 3 1.5 3 3', NO)],
  longboots: (c) => [P('M6.5 2h7.5v13l5.5 2c.9.4 1 1 1 1.6V21h-14z', { wash: c }), P('M6.5 2h7.5v3.5H6.5z', { wash: tint(c, .35) })],
  loafer: (c) => [P('M2 18.5c0-2.5 1.5-4.5 4.5-4.5H12c2.5 0 3.5 1.5 6 2.5 2 .8 4 1 4 2.5V20H2z', { wash: c }), P('M7 14.5c1 1.4 3 1.4 4 0', NO)],
  oxford: (c, a) => [P('M2 18.5c0-2.5 1.5-4.5 4.5-4.5H12c2.5 0 3.5 1.5 6 2.5 2 .8 4 1 4 2.5V20H2z', { wash: c }), ...(a ? [P('M2.2 18.5c0-2.5 1.4-4.4 4.3-4.5V20H2.2z', { line: 'none', wash: a })] : []), P('M9 14l1.5 1.5M11 13.8l1.5 1.5M6.5 14v6', NO)],
  flats: (c, a) => [P('M2 18.5c0-2 2-3.5 4.5-3.5 3 0 4 1.5 7 1.5s5-1 7-1.5c1 0 1.5.8 1.5 2V20H2z', { wash: c }), P('M4.5 15.5l2-1.3 2 1.3-2 1.3z', { wash: a ?? c })],
  chelsea: (c) => [P('M8 4h6v10.5l5.5 2c1 .4 1.5 1.2 1.5 2V20H5v-5.5L8 13z', { wash: c }), P('M10 7h3v7h-3z', { wash: tint(c, .35) }), P('M5 20h16M14 4V1.8', NO)],
  slide: (c) => [P('M2 18h20v2.5H2z', { wash: W_ }), P('M5 18c0-4 2.5-6.5 6-6.5s5.5 2.5 5.5 6.5z', { wash: c }), P('M8.3 13.5l.4 4.5M11 12.6V18M13.6 13.4l-.3 4.6', NO)],
  flipflop: (c) => [P('M12 2.5c3.5 0 5 3 5 7 0 5-1 11.5-5 11.5s-5-6.5-5-11.5c0-4 1.5-7 5-7z', { wash: c }), P('M12 6 8.2 12M12 6l3.8 6', NO)],
  fluffy: (c) => [P('M2 18c0-3 2-5 5-5h8c3 0 7 2 7 5v1.5H2z', { wash: c }), P(fuzz(11, 13.5, 5, 10)[1].d, { wash: tint(c, .45) })],
};
const SHOE_PAT = {
  dot: (a) => DOTS([[9, 8], [11.5, 11.5], [8.5, 14.5], [12, 17]], a),
  check: () => [P('M6 9.5h8M6 13.5h8M9.5 5v11M12 5v11', NO)],
  stripe: (a) => [P('M6 9h8v1.8H6zM6 13h8v1.8H6z', { line: 'none', wash: a })],
  frog: () => [C(8.2, 3, 2, { wash: W_ }), C(12, 3, 2, { wash: W_ }), dot(8.2, 3), dot(12, 3)],
  bunny: () => [P('M7.5 9.5C6.5 5.5 7 3.5 8.5 3.5s1.5 3 .7 6M12.5 9.5c.7-4 2-5.5 3.3-5s.4 3-1.6 5.5', { wash: W_ })],
  bear: () => [C(7.5, 9.3, 1.9, { wash: tint(WOOD, 0) }), C(14.5, 9.3, 1.9, { wash: tint(WOOD, 0) })],
};
const HAT = {
  beanie: (c) => [P('M4 15c0-6 3.5-10 8-10s8 4 8 10z', { wash: c }), P('M3.5 15h17v4h-17z', { wash: tint(c, .3) }), C(12, 3.6, 1.9, { wash: W_ }), P('M7.5 15v4M11 15v4M14.5 15v4', NO)],
  cap: (c) => [P('M3 14c0-5 3.8-8.5 8.5-8.5S20 9 20 14z', { wash: c }), P('M12 14h10c0 1.7-1.2 2.8-3 2.8h-7z', { wash: tint(c, .3) }), dot(11.5, 5.6)],
  cat: (c) => [P('M4 19V9.5l2.5-5.5 3.5 4h4l3.5-4L20 9.5V19z', { wash: c }), dot(9.3, 13), dot(14.7, 13), P('M11.3 15.2h1.4M3 14l3 .5M3 16.5l3-.3M21 14l-3 .5M21 16.5l-3-.3', NO)],
  straw: (c, a) => [E(12, 16, 10, 3, { wash: tint(c, .2) }), P('M7 16V10c0-2.5 2.2-4 5-4s5 1.5 5 4v6', { wash: c }), P('M7 12.5h10v2.5H7z', { wash: a ?? W_ }), P('M15.5 15l1.5 4M17 14.5l2.5 3.5', NO)],
  boater: (c, a) => [P('M2 15.5h20v2.2H2z', { wash: c }), P('M6.5 15.5V8.5h11v7', { wash: c }), P('M6.5 12h11v2.5h-11z', { wash: a ?? W_ })],
  bucket: (c, a) => [P('M7 6h10l1.5 9h-13z', { wash: c }), P('M3 15h18l-2 4H5z', { wash: tint(c, .3) }), ...(a ? [P('M6.2 11h11.6l.4 2.5H5.8z', { wash: a })] : [])],
  beret: (c) => [P('M3 13c0-4 4-7 9-7s9 2 9 5-3 3.5-9 3.5c-4 0-9-.5-9-1.5z', { wash: c }), P('M12 6V3.8M5 14.6c4 1 10 1 14 0', NO)],
  floppy: (c, a) => [P('M1.5 15c2-2 5.5-1.5 10.5-1.5s8.5-.5 10.5 1.5c-2 2.8-6 3.4-10.5 3.4S3.5 17.8 1.5 15z', { wash: tint(c, .2) }), P('M7 14V9c0-2.5 2.2-4 5-4s5 1.5 5 4v5', { wash: c }), P('M7 11h10v2.2H7z', { wash: a ?? c })],
};
const GLASS = {
  round: (l) => [C(6.8, 13, 3.6, l), C(17.2, 13, 3.6, l)],
  thin: (l) => [C(7, 13, 3.1, l), C(17, 13, 3.1, l)],
  big: (l) => [C(6.5, 13, 4.3, l), C(17.5, 13, 4.3, l)],
  square: (l) => [P('M2.8 10h7.6v6H2.8zM13.6 10h7.6v6h-7.6z', l)],
  half: (l) => [P('M3 10.5h7.6v1.8H3zM13.4 10.5H21v1.8h-7.6z', { wash: '#555' }), P('M3.3 12.3c0 2.6 1.6 3.8 3.5 3.8s3.6-1.2 3.6-3.8M13.6 12.3c0 2.6 1.6 3.8 3.6 3.8s3.5-1.2 3.5-3.8', l)],
  heart: (l) => [P('M7 17.5 3.2 13.4a2.4 2.4 0 0 1 3.8-3 2.4 2.4 0 0 1 3.8 3zM17 17.5l-3.8-4.1a2.4 2.4 0 0 1 3.8-3 2.4 2.4 0 0 1 3.8 3z', l)],
  sport: (l) => [P('M2 11c3-2.2 17-2.2 20 0v2.5c-2 3-7.5 3-10 1-2.5 2-8 2-10-1z', l)],
};
const PIN = {
  heart: (c) => [P('M12 19 5.5 12.4a4 4 0 0 1 6.5-4.6 4 4 0 0 1 6.5 4.6z', { wash: c }), P('M3 21 8 16', NO)],
  heart2: (c) => [P('M7.5 14 3.8 10.2a2.4 2.4 0 0 1 3.7-2.9 2.4 2.4 0 0 1 3.7 2.9zM16.5 20.5l-3.7-3.8a2.4 2.4 0 0 1 3.7-2.9 2.4 2.4 0 0 1 3.7 2.9z', { wash: c })],
  star: (c) => [P('M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4l-5.3 3 1.2-6-4.5-4.1 6-.7z', { wash: c })],
  star2: (c) => [P('M7.5 3l1.6 3.4 3.7.4-2.8 2.5.8 3.7-3.3-1.9-3.3 1.9.8-3.7-2.8-2.5 3.7-.4zM16.5 11l1.6 3.4 3.7.4-2.8 2.5.8 3.7-3.3-1.9-3.3 1.9.8-3.7-2.8-2.5 3.7-.4z', { wash: c })],
  bar: (c) => [P('M3 10.5h18a1.75 1.75 0 0 1 0 3.5H3a1.75 1.75 0 0 1 0-3.5z', { wash: c })],
  bar2: (c) => [P('M3 6.5h17a1.75 1.75 0 0 1 0 3.5H3a1.75 1.75 0 0 1 0-3.5zM4 14h17a1.75 1.75 0 0 1 0 3.5H4A1.75 1.75 0 0 1 4 14z', { wash: c })],
  flower: (c) => [P(fuzz(12, 12, 5.5, 5)[1].d, { wash: c }), C(12, 12, 2, { wash: GOLD })],
  bow: (c) => [P('M12 12 3.5 6.5v11zM12 12l8.5-5.5v11z', { wash: c }), C(12, 12, 2, { wash: tint(c, .2) })],
  band: (c) => [P('M3 19a9 9 0 0 1 18 0h-2.6a6.4 6.4 0 0 0-12.8 0z', { wash: c })],
  padband: (c) => [P('M3 19a9 9 0 0 1 18 0h-4a5 5 0 0 0-10 0z', { wash: c })],
  ribbonband: (c) => [...PIN.band(c), P('M8 7.5 3.5 5v6zM8 7.5l4.5-2.5v6z', { wash: c }), C(8, 7.8, 1.3, { wash: c })],
  catband: (c) => [P('M6.5 11 5.5 4.5l5 3.5M17.5 11l1-6.5-5 3.5', { wash: c }), ...PIN.band(c)],
  bunnyband: (c) => [P('M9.5 10C7.5 5 8 1.8 9.8 1.8S12 5 11.5 10M12.5 10c-.5-5 .2-8.2 2-8.2s2.3 3.2.3 8.2', { wash: c }), ...PIN.band(c)],
};
const CANOPY = 'M2 12a10 9 0 0 1 20 0c-1.6-1-3.4-1-5 0-1.6-1-3.4-1-5 0-1.6-1-3.4-1-5 0-1.6-1-3.4-1-5 0z';
const MID = 'M12 3c-2.5 2.5-3.5 5.5-3.5 9 1.2-.7 2.3-.7 3.5 0 1.2-.7 2.3-.7 3.5 0 0-3.5-1-6.5-3.5-9z';
const UMB = (c, extra = []) => [P(CANOPY, { wash: c }), ...extra, P('M12 12v7a2 2 0 0 0 4 0M12 3V1.8', NO)];
const UMBRELLA = {
  basic: (c) => UMB(c, [P('M12 3c-2.5 2.5-3.5 5.5-3.5 9M12 3c2.5 2.5 3.5 5.5 3.5 9', NO)]),
  clear: () => UMB('#e6f3ff', [P('M12 3c-2.5 2.5-3.5 5.5-3.5 9M12 3c2.5 2.5 3.5 5.5 3.5 9', NO), P('M5 9c.5-1.5 1.5-2.6 2.6-3.3', NO)]),
  stripe: (c, a) => UMB(c, [P(MID, { line: 'none', wash: a }), P('M12 3c-2.5 2.5-3.5 5.5-3.5 9M12 3c2.5 2.5 3.5 5.5 3.5 9', NO)]),
  rainbow: () => [P(CANOPY, { wash: CORAL }), P(MID, { line: 'none', wash: GOLD }), P('M12 3c2.5 2.5 3.5 5.5 3.5 9 1.6-1 3.4-1 5 0-.5-4.5-4-8-8.5-9z', { line: 'none', wash: SKY }), P('M12 12v7a2 2 0 0 0 4 0M12 3V1.8', NO)],
  dot: (c, a) => UMB(c, DOTS([[7, 8.5], [12, 6.5], [17, 8.5], [10, 10], [14.5, 10]], a)),
  frill: (c, a) => UMB(c, [P('M2 12q1.25 2.2 2.5 0t2.5 0 2.5 0 2.5 0 2.5 0 2.5 0 2.5 0 2.5 0', { wash: a ?? W_ })]),
  lace: (c) => UMB(c, [dot(3.5, 14), dot(6, 14.3), dot(8.5, 14), dot(11, 14.3), dot(13.5, 14), dot(16, 14.3), dot(18.5, 14), dot(21, 13.8)]),
  flower: (c, a) => UMB(c, [P(fuzz(8, 8.5, 1.8, 5)[1].d, { line: 'none', wash: a }), P(fuzz(15.5, 8, 1.8, 5)[1].d, { line: 'none', wash: a }), dot(8, 8.5), dot(15.5, 8)]),
  star: (c, a) => UMB(c, [P('M8 6.5v3M6.5 8h3M15.5 7v2.6M14.2 8.3h2.6', { wash: a }), dot(12, 9.5)]),
  frog: (c) => [C(8.5, 4.2, 2, { wash: W_ }), C(15.5, 4.2, 2, { wash: W_ }), dot(8.5, 4.2), dot(15.5, 4.2), ...UMB(c)],
  cat: (c) => [P('M5.5 7.5 5 2.8l4 2.6M18.5 7.5l.5-4.7-4 2.6', { wash: c }), ...UMB(c)],
  bear: (c, a) => [C(5.8, 5.6, 2.2, { wash: a ?? c }), C(18.2, 5.6, 2.2, { wash: a ?? c }), ...UMB(c)],
};
const TAIL_C = { trex: '#86c96f', trexGold: GOLD, trexBlack: '#6a6a74' };
function clothNode(c) {
  const l = c.look, m = mainColor(l), a = accColor(l);
  const mc = m ? tint(m) : undefined, ac = a ? tint(a, .1) : undefined;
  if (c.slot === 'top') {
    let n = (TOP[l.outfit] ?? TOP.tee)(mc, ac);
    if (l.collar && l.outfit === 'tee') n = [...n, P('M9.5 3l2.5 3 2.5-3', { wash: tint(l.collar, 0) })];
    if (l.pattern && TOP_PAT[l.pattern]) n = [...n, ...TOP_PAT[l.pattern](ac ?? W_)];
    if (l.print === 'snowman') n = [...n, ...SNOWMAN];
    return n;
  }
  if (c.slot === 'bottom') return (BOTTOM[l.bottomStyle] ?? BOTTOM[l.bottom] ?? BOTTOM.pants)(mc);
  if (c.slot === 'shoes') {
    const n = (SHOE[l.shoeStyle] ?? SHOE.sneaker)(mc, ac);
    return l.shoePattern && SHOE_PAT[l.shoePattern] ? [...n, ...SHOE_PAT[l.shoePattern](ac ?? W_)] : n;
  }
  if (c.slot === 'hat') return (HAT[l.hat] ?? HAT.cap)(mc, ac);
  if (c.slot === 'legs') return [P('M9 2h6v12l4 4c1 1 .5 3-1.5 3H11c-1.5 0-2-1-2-2z', { wash: mc }), P('M9 4.5h6', NO)];
  if (c.slot === 'waist') return [P('M3 7h18v4.5H3z', { wash: mc }), P('M10 11.5 7.5 21h3.5l1-6.5 1 6.5h3.5L14 11.5', { wash: mc }), P('M7 7v4.5M17 7v4.5', { wash: ac }), P('M3 9.2h18', NO)];
  if (c.slot === 'glasses') {
    const lens = { wash: l.lensColor ? tint(l.lensColor, .3) : l.glassesColor ? tint(l.glassesColor, .6) : '#eaf6ff' };
    return [...(GLASS[l.glassesStyle] ?? GLASS.round)(lens), P('M10.5 12.4c.9-.8 2.1-.8 3 0M2.8 12.2 1.2 10.6M21.2 12.2l1.6-1.6', NO)];
  }
  if (c.slot === 'hairAcc') return (PIN[l.hairAcc] ?? PIN.bow)(mc);
  if (c.slot === 'umbrella') return (UMBRELLA[l.umbrella] ?? UMBRELLA.basic)(mc, ac);
  if (c.slot === 'backpack') return lucideWash(Backpack, CORAL);
  if (c.slot === 'crown') return lucideWash(Crown, GOLD);
  if (c.slot === 'tail') return [P('M2.5 18.5c4 0 8-2 11-6s5-7 8.5-8c-1 4-2 9-6 12s-9.5 4-13.5 2z', { wash: TAIL_C[l.tail] ?? TAIL_C.trex }), P('M10 13.6l-.4-2 1.9.5M13.9 10l-.2-2.1 1.9.7M17.3 6.6l.1-1.9 1.6.9', NO)];
}
const clothCache = new Map();
export function clothSvg(c) {
  if (!c) return undefined;
  if (!clothCache.has(c.id)) { const n = clothNode(c); clothCache.set(c.id, n ? svg(n, c.id, undefined) : undefined); }
  return clothCache.get(c.id);
}

// ── 장비: 도구·무기 (하나하나) ──
const BLADE = '#e3e9f0', CLAW_C = '#f3e6c8';
const TOOL = {
  none: () => lucideWash(Hand, PEACH),
  axe: () => lucideWash(Axe, WOOD),
  rod: () => lucideWash(FishingRod, WOOD),
  club: () => [P('M4.5 20.5l9.5-11c1-1.5 2.5-3.5 4-4.5s3-.5 3.5 0 .5 2 0 3.5-3 3-4.5 4l-11 9.5z', { wash: WOOD }), P('M5.5 18.5l1.5 1.5', NO)],
  woodSword: () => lucideWash(Sword, WOOD),
  knightSword: () => [P('M12 22s7-3 7-9V5l-7-3-7 3v8c0 6 7 9 7 9z', { wash: SKY }), P('M12 6.5v10M8.5 10h7', NO)],
  bow: () => lucideWash(BowArrow, WOOD),
  net: () => [C(15, 8.5, 5.5, { wash: '#eaf6ff' }), P('M10.5 7h9M10 10h10M13.5 3.2 12.5 14M17 3.3l1 10.6', NO), P('M11 12.5 3 21', NO)],
  woodCross: () => [P('M9.3 2h5.4l-.6 5.3 6.4-.6v5.6l-6.4-.6.6 10.3H9.3l.6-10.3-6.4.6V6.7l6.4.6z', { wash: WOOD }), C(12, 9.5, 1.9, { wash: MINT, line: 'none' })],
  bear_woodCross: () => [P('M12 .9c1.9 1.3 3 3.4 3 6.1v2.2h3c2.3 0 3.8-1.2 4.9-3.7.7 4.9-1.2 8.7-4.9 9.4h-3V23H9v-8.1H6c-3.7-.7-5.6-4.5-4.9-9.4C2.2 8 3.7 9.2 6 9.2h3V7c0-2.7 1.1-4.8 3-6.1z', { wash: CLAW_C }),
    P('M9 7h6v2.2h3v5.7h-3V23H9v-8.1H6V9.2h3z', { wash: WOOD, line: 'none' }), P('M9.2 7h5.6M6 9.6v4.9M18 9.6v4.9', NO), C(12, 12, 1.9, { wash: MINT, line: 'none' })], // 곰발톱 십자가: 겉선 하나에 세 끝만 발톱 색
  crossStaff: () => [P('M12 17v6', NO), C(12, 9, 7.8, { wash: tint(WOOD, .75) }), P('M10 3h4v4h4v4h-4v4h-4v-4H6V7h4z', { wash: '#b8733a', line: 'none' })], // 고리 십자 지팡이 (십자는 선 없이 색으로만: 선까지 그리면 뭉친다)
  woodHarp: () => [P('M3.5 3.5c3.5 3 6.5 2 9-.5 2.3-2 5.5-2.2 8-.4.8 8-2 16.5-12.5 19.9z', { wash: '#e6b06a' }), P('M10 7.5l.5 9M15 5.5v8.5', NO)], // 세모 하프
  woodMace: () => [P('M8.5 10.5 3 22', NO), P('M8.6 1.2l4.7 2 .6 4.9-3.6 3.5-4.7-2-.6-4.9z', { wash: tint(WOOD, .4) }), C(16.5, 16.5, 5.9, { wash: WOOD }), P('M16.5 13.7v5.6M13.7 16.5h5.6', NO)], // 메이스와 네 날개 방패
  staff: () => [P('M5 22 15.5 9.5', NO), C(17.3, 6.7, 3.6, { wash: LILAC }), P('M21.5 2v2.6M20.2 3.3h2.6', NO)],
  dagger: () => [P('M20.5 3.5l-1 5.5-7.5 7.5-3-3L16.5 6z', { wash: BLADE }), P('M7 12l5 5', { wash: 'none' }), P('M9.5 14.5 4 20', NO), dot(3.5, 20.5)],
  shovel: () => lucideWash(Shovel, WOOD),
  pickaxe: () => lucideWash(Pickaxe, GREY),
  can: () => [P('M4.5 10h10.5v9a2 2 0 0 1-2 2H6.5a2 2 0 0 1-2-2z', { wash: SKY }), P('M15 13.5l5.5-5', NO), P('M19.5 6.5l3 3', NO), P('M6.8 10a3 3 0 0 1 6 0', NO)],
  slingshot: () => [P('M10.8 21.5V14L5.5 5.8l1.9-1.1 4.6 7.4 4.6-7.4 1.9 1.1-5.3 8.2v7.5z', { wash: WOOD }), P('M6.5 5c2.5 3.5 8.5 3.5 11 0', NO)],
  twinSword: () => lucideWash(Swords, WOOD),
  greatSword: () => [P('M12 1.5l2.6 2.6V15H9.4V4.1z', { wash: BLADE }), P('M5.5 15h13v2.2h-13z', { wash: WOOD }), P('M12 17.2v4.8M12 4v9', NO)],
  longBow: () => [P('M7 2c6.5 4 6.5 16 0 20M7 2v20', NO), P('M3 12h16M16 9.5l3 2.5-3 2.5', NO), P('M9.8 10.4h2.2v3.2H9.8z', { wash: WOOD })],
  crossbow: () => [P('M10.5 8h3v12a1.5 1.5 0 0 1-3 0z', { wash: WOOD }), P('M2.5 11c3-3.5 16-3.5 19 0M2.5 11 12 14.5l9.5-3.5M12 2v6M10 4l2-2 2 2', NO)],
  flameStaff: () => [P('M5 22 13 11.5', NO), P('M15.5 14c-3 0-4.5-2-4-4.5.5-2 2-3 2.5-6.5 2 1.5 4.7 3.7 4.7 6.8 0 2.5-1.4 4.2-3.2 4.2z', { wash: ORANGE })],
  frostBook: () => [...lucideWash(BookOpen, SKY), P('M17 7.5v6M14.4 9l5.2 3M19.6 9l-5.2 3', NO)],
  stormBand: () => [P('M4 16.5a8 3.5 0 0 0 16 0v-2.2a8 3.5 0 0 0-16 0z', { wash: LILAC }), P('M13.5 1.5 9 7.8h3l-1.5 4.7 5-6.7h-3z', { wash: GOLD })],
  windDagger: () => [...TOOL_DAGGER(MINT), P('M1.5 6.5h6M2.5 10h4M3.5 3.5h3', NO)],
  shuriken: () => [P('M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z', { wash: GREY }), C(12, 12, 1.5, NO)],
  woodKnife: () => [P('M5 19.5 16 8.5c2-2 4-4.5 5-5.5-.5 2-2 5.2-4 7.5L8.5 19z', { wash: tint(WOOD, .4) }), P('M7 18 3 22', NO)],
  huntBow: () => [P('M17 2c-3 2-4.2 3.2-4.2 4.6s2 2.4 2 5.4-1.4 4.2-2 5.4c-.6 1.3 1.2 3.4 4.2 4.6M17 2v20', NO), P('M11 12.5c-2.4-.5-4.4-2.2-4.8-4.5 2.4 0 4.4 1.8 4.8 4.5z', { wash: LEAF }), P('M12.8 12H3', NO)],
};
const TOOL_DAGGER = (c) => [P('M20.5 3.5l-1 5.5-7.5 7.5-3-3L16.5 6z', { wash: c }), P('M7 12l5 5', NO), P('M9.5 14.5 4 20', NO)];
// ── 마을 꾸미기 터 바닥 네 단계 (위에서 본 바닥 한 조각): 흙 · 자갈 · 돌판 · 보도블록 마당 ──
const PATCH = 'M3 5h18v14H3z';
const YARD = {
  yard_dirt: () => [P(PATCH, { wash: '#e3c99c' }), C(8, 10, 1.9, { wash: GREY }), C(15.5, 14.5, 2.1, { wash: GREY }), dot(15, 8.5), dot(8.5, 15.5)],
  yard_pebble: () => [P(PATCH, { wash: '#ece6da' }), C(7.8, 9.6, 2.4, { wash: GREY }), C(15.8, 9.4, 2.4, { wash: '#b3ab9f' }), C(11.8, 15, 2.4, { wash: '#b3ab9f' })],
  yard_stone: () => [P(PATCH, { wash: '#e2dacb' }), P('M12 5v14M3 12h18', NO)],
  yard_town: () => [P(PATCH, { wash: '#e8d6b4' }), P('M3 9.7h18M3 14.3h18M8 5v4.7M16 5v4.7M12 9.7v4.6M8 14.3V19M16 14.3V19', NO), P('M12 1.8l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2L9.1 3.9l2-.3z', { wash: GOLD })], // 반 장씩 어긋난 돌 + 마지막 단계 별
};
// 건물 마당 (3·4단계는 터마다, docs/건물_터_바닥_설계.md 11장): 그 바닥 한 조각 · 4단계는 별을 더한다
const R = (x, y, w, h, a = {}) => P(`M${x} ${y}h${w}v${h}h-${w}z`, a);
const STAR = 'M12 1.8l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2L9.1 3.9l2-.3z';
const YARD_PLOT = {
  shop: () => [P(PATCH, { wash: '#eedfc0' }), R(3, 5, 9, 7, { wash: '#9a6a48' }), R(12, 12, 9, 7, { wash: '#9a6a48' })], // 바둑판 타일
  smithy: () => [P(PATCH, { wash: '#5d6672' }), P('M3 11l7 1 11-2M10 12l-2 7M14 11l1-6', NO)], // 들쭉날쭉한 점판암
  townhall: () => [P(PATCH, { wash: '#ddd8cc' }), P('M12 5v14M3 12h18', NO), C(12, 12, 3.2, { wash: GOLD })], // 큰 판석 + 문장
  workshop: () => [P(PATCH, { wash: WOOD }), P('M7.5 5v14M12 5v14M16.5 5v14M3 13h4.5M7.5 9.5H12M12 15h4.5M16.5 10.5H21', NO)], // 나무 마루
  seed: () => [P(PATCH, { wash: '#9ccf72' }), C(7.5, 15, 2.3, { wash: GREY }), C(12, 11, 2.3, { wash: GREY }), C(16.5, 7.8, 2.1, { wash: GREY })], // 잔디 + 디딤돌
  pharmacy: () => [P(PATCH, { wash: '#d6ecc6' }), P('M8.5 6.5l3.2 1.9v3.7l-3.2 1.9-3.2-1.9V8.4z', { wash: '#f6f8f2' }), P('M15.5 10.5l3.2 1.9v3.7l-3.2 1.9-3.2-1.9v-3.7z', { wash: '#bfe0ae' })], // 육각 타일
  forge: () => [P(PATCH, { wash: '#b85a3c' }), P('M3 9.7h18M3 14.3h18M9 5v4.7M15 9.7v4.6M9 14.3V19', NO)], // 내화 벽돌
  salon: () => [P(PATCH, { wash: '#fbf0f2' }), P('M8 6l4 6-4 6-4-6z', { wash: '#f3a0b4' }), P('M16 6l4 6-4 6-4-6z', { wash: '#f3a0b4' })], // 분홍 마름모
  clothes: () => [P(PATCH, { wash: '#e9dcc0' }), R(3, 5, 9, 7, { wash: '#46598a' }), R(12, 12, 9, 7, { wash: '#46598a' }), P('M16.5 5v7M7.5 12v7', NO)], // 남색·크림 엮기
  museum: () => [P(PATCH, { wash: '#f2f0ea' }), P('M4 8c4 1 6 5 10 4s5 3 6 5', NO), P('M12 8.5l1.6 3.5-1.6 3.5-1.6-3.5z', { wash: '#c05050' })], // 대리석 결 + 나침반
  gallery: () => [P(PATCH, { wash: 'none' }), R(3, 5, 9, 7, { wash: '#e07a5f' }), R(12, 5, 9, 7, { wash: '#81b29a' }), R(3, 12, 9, 7, { wash: '#4a86c5' }), R(12, 12, 9, 7, { wash: '#f2cc8f' })], // 모자이크
  ranch: () => [P(PATCH, { wash: '#c4aa80' }), P('M5 8.5l4 1M12 14.5l4-1M5.5 15l3 1M13 7.5l3 1', NO), C(16, 14.5, 2.6, { wash: WOOD })], // 짚 + 통나무 디딤판
  orchard: () => [P(PATCH, { wash: '#b0604f' }), P('M3 9.7h18M3 14.3h18M9 5v4.7M15 9.7v4.6M9 14.3V19', NO), C(15, 12, 2.2, { wash: '#e0a040' })], // 오래된 벽돌 + 낙엽
  dock: () => [P(PATCH, { wash: '#a89c86' }), P('M7.5 5v14M12 5v14M16.5 5v14', NO)], // 바랜 판자
  lighthouse: () => [P(PATCH, { wash: '#f4f0e6' }), P('M3 10c3-2 6 2 9 0s6 2 9 0v4c-3 2-6-2-9 0s-6-2-9 0z', { wash: '#6fa8c8' })], // 조개 자갈 + 물결
};
const YARD_STEP_ID = ['yard_dirt', 'yard_pebble', 'yard_stone', 'yard_town'];
const yardCache = new Map();
// yardSvg(꾸밈 id, 터 건물 id): 1·2단계는 모든 터가 같은 그림, 3·4단계는 그 건물 마당 (건물을 안 주면 예전 그림)
export function yardSvg(id, plot) {
  const st = YARD_STEP_ID.indexOf(id) + 1, own = plot && st >= 3 && YARD_PLOT[plot], key = own ? `${id}-${plot}` : id;
  if (!yardCache.has(key)) yardCache.set(key, own ? svg([...YARD_PLOT[plot](), ...(st === 4 ? [P(STAR, { wash: GOLD })] : [])], `yard-${key}`, undefined) : YARD[id] ? svg(YARD[id](), `yard-${id}`, undefined) : '');
  return yardCache.get(key);
}

const toolCache = new Map();
// bear: 곰 무기로 바꾼 것 (따로 그린 그림이 있으면 그것, 없으면 나무 것과 같은 그림)
export function toolSvg(name, bear = false) {
  if (bear && TOOL[`bear_${name}`]) name = `bear_${name}`;
  if (!toolCache.has(name)) { const n = TOOL[name]?.(); toolCache.set(name, n ? svg(n, `tool-${name}`, undefined) : undefined); }
  return toolCache.get(name);
}

// ── 장비: 방어구 15벌 (투구·갑옷·장화 × 나무·들판·곰·숲·늪, 색은 단계 색) ──
const HELM = 'M4 15a8 8 0 0 1 16 0v3H4z', MAIL = 'M6 4h12l1 4-1.5 1V20h-11V9L5 8z', BOOT = 'M6 3h8v13l5.5 2c.9.4 1 1 1 1.6V21H6z';
const ARMOR = {
  woodHelm: (c) => [P(HELM, { wash: c }), P('M9 7.6V18M15 7.6V18M3 18h18', NO)],
  fieldHelm: (c) => [P('M12 3l7 9v5.5H5V12z', { wash: c }), P('M12 3v14.5M8 10.5l4 1.5 4-1.5', NO)],
  bearHelm: (c) => [C(6.5, 7.5, 2.3, { wash: c }), C(17.5, 7.5, 2.3, { wash: c }), P('M4 17a8 7.5 0 0 1 16 0z', { wash: c }), P('M3.5 17h17v3h-17z', { wash: tint(c, .35) })],
  forestHelm: (c) => [P('M5 16a7 7 0 0 1 14 0v3H5z', { wash: c }), P('M7 10 4.5 6.5M10 7.8 9 3.8M14 7.8l1-4M17 10l2.5-3.5M4 19h16', NO)],
  swampHelm: (c) => [P('M3 16a9 8 0 0 1 18 0z', { wash: c }), P('M9.5 9.5h5l1.5 3-1.5 3h-5L8 12.5z', { wash: tint(c, .35) }), P('M9.5 9.5 8 6.8M14.5 9.5 16 6.8M8 12.5H3.6M16 12.5h4.4', NO), P('M2 16h20v2.5H2z', { wash: c })],
  woodMail: (c) => [P(MAIL, { wash: c }), P('M10 5v15M14 5v15', NO)],
  fieldMail: (c) => [P('M7 4h10l2 3v13H5V7z', { wash: c }), P('M5 10.5c2 1 12 1 14 0M5 15c2 1 12 1 14 0M12 4v16', NO)],
  bearMail: (c) => [P('M6 4h12l3 5-2.5 1.5V20h-13v-9.5L3 9z', { wash: c }), P('M5.5 20 7 21.5 8.5 20l1.5 1.5L11.5 20l1.5 1.5L14.5 20l1.5 1.5L17.5 20M9 4l3 3 3-3', NO)],
  forestMail: (c) => [P(MAIL, { wash: c }), P('M8 11.5c0-2.5 1.5-4 4-4.5-.2 2.6-1.6 4.2-4 4.5zM16 16c0-2.5-1.5-4-4-4.5.2 2.6 1.6 4.2 4 4.5z', { wash: LEAF }), P('M12 7v13', NO)],
  swampMail: (c) => [P(MAIL, { wash: c }), P('M9.5 9h5l1.5 3-1.5 3h-5L8 12z', { wash: tint(c, .35) }), P('M9.5 15 8.5 19.5M14.5 15l1 4.5M9.5 9 9 4.5M14.5 9 15 4.5', NO)],
  woodShoes: (c) => [P(BOOT, { wash: c }), P('M6 7.5h8M6 12h8', NO)],
  fieldShoes: (c) => [P(BOOT, { wash: c }), P('M14 6c3-1.5 6-1.5 8 0-2 1.2-4 1.8-6 1.8 1.6.6 3.2.6 5 0-2 1.6-4.2 2.2-7 1.7', { wash: W_ })],
  bearShoes: (c) => [P(BOOT, { wash: c }), P('M20 21.2l1.6 1.4M17 21.2l1 1.8M14 21.2l.6 1.8M6 5.5h8', NO)],
  forestShoes: (c) => [P(BOOT, { wash: c }), P('M1 22.5c2-1 4-1 6 0s4 1 6 0 4-1 6 0M6 6h8', NO)],
  swampShoes: (c) => [P(BOOT, { wash: c }), P('M8 6l3 2-3 2 3 2-3 2', NO)],
};
const armorCache = new Map();
export function armorSvg(a) {
  if (!a) return undefined;
  if (!armorCache.has(a.id)) { const n = ARMOR[a.id]?.(tint(ARMOR_TIERS[a.tier]?.color ?? WOOD, .2)); armorCache.set(a.id, n ? svg(n, a.id, undefined) : undefined); }
  return armorCache.get(a.id);
}

// ── 음식 · 과일 (과일 8 · 버거 가게 재료, 하나하나) ──
const BUN = '#f2c27a';
const BOTTLE = (c, cap, label = W_) => [P('M8 9h8v11a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 8 20z', { wash: c }), P('M9.5 9V6h5v3', { wash: cap }), P('M11 6l1-4 1 4', NO), P('M9.8 13h4.4v4H9.8z', { wash: label })];
const FOOD = {
  // 과일
  peach: () => [P('M12 6c4.5-2 9 1 9 6.5S17 21 12 21 3 18 3 12.5 7.5 4 12 6z', { wash: '#ffb59a' }), P('M12 6.5c-1.8 2.5-2.2 6-.6 9.5', NO), P('M12 6c.5-2.5 2.5-4 5-4-.5 2.5-2.5 4-5 4z', { wash: LEAF })],
  apple: () => [P('M12 7c-2-1.5-7-1.5-8.5 3S5 21 9 21c1.3 0 2-.6 3-.6s1.7.6 3 .6c4 0 6.5-6.5 5-11S14 5.5 12 7z', { wash: '#f0837a' }), P('M12 7c0-2 .5-3.5 1.5-4.5', NO), P('M13 5c1.5-1.8 3.5-2 5-1.5-1 1.8-3 2.2-5 1.5z', { wash: LEAF })],
  orange: () => [C(12, 13.5, 7.5, { wash: ORANGE }), P('M12 6c.5-2 2-3 4-3-.3 2-1.8 3-4 3z', { wash: LEAF }), dot(9, 12), dot(14.5, 11), dot(11, 16), dot(15.5, 15.5)],
  pear: () => [P('M12 4c2 0 3 1.5 3 3.5 0 1.5 1 2.5 2.5 4.5S20 21 12 21 4 16 6.5 12 9 9 9 7.5 10 4 12 4z', { wash: '#c8de7a' }), P('M12 4V2', NO), P('M12.5 3.5c1.4-1.4 3-1.6 4.5-1-1 1.5-2.8 1.8-4.5 1z', { wash: LEAF }), dot(10, 15), dot(14, 17)],
  cherry: () => [C(7.5, 16.5, 4, { wash: '#e8505a' }), C(16.5, 17, 4, { wash: '#e8505a' }), P('M7.5 12.5C8 8 10 5 13 3M16.5 13c-.5-4-1.8-7-3.5-10', NO), P('M13 3c2-1 4.5-.8 6 .5-2 1.3-4 1.3-6-.5z', { wash: LEAF })],
  acorn: () => [P('M6 10h12c0 6-3 10.5-6 11-3-.5-6-5-6-11z', { wash: '#e6b680' }), P('M5 10c0-3.5 3-6 7-6s7 2.5 7 6z', { wash: '#a77a4c' }), P('M12 4V2M8 7.5l1.5 1.5M12 6.5V9M16 7.5 14.5 9', NO)],
  grape: () => [[7.5, 9], [12, 9], [16.5, 9], [9.8, 13.3], [14.2, 13.3], [12, 17.6]].map(([x, y]) => C(x, y, 2.4, { wash: '#a98ad6' })).concat([P('M12 6.6V3.5l2.5-1.5', NO)]),
  blueberry: () => [C(8, 15.5, 4.2, { wash: '#8fa3e8' }), C(16, 15.5, 4.2, { wash: '#8fa3e8' }), C(12, 8.3, 4.2, { wash: '#8fa3e8' }), P('M12 7.3v2M11 8.3h2M8 14.5v2M7 15.5h2M16 14.5v2M15 15.5h2', NO)],
  // 버거 가게
  top: () => [P('M3 14c0-5 4-9 9-9s9 4 9 9z', { wash: BUN }), P('M3 14h18v2.5H3z', { wash: '#fbe3b4' }), dot(8, 10), dot(12, 8), dot(16, 10), dot(10.5, 11.5), dot(14, 11.5)],
  bot: () => [P('M3 10h18v3.5a3.5 3.5 0 0 1-3.5 3.5h-11A3.5 3.5 0 0 1 3 13.5z', { wash: BUN }), P('M3 10h18v2.4H3z', { wash: '#fbe3b4' })],
  beef: () => [P('M3 11c0-1.7 4-3 9-3s9 1.3 9 3v2.5c0 1.7-4 3-9 3s-9-1.3-9-3z', { wash: '#b07a58' }), P('M7 10.2l2 2M11 9.8l2 2M15 10.2l2 2', NO)],
  bacon: () => [P('M2.5 7.5c3-2.5 5.5 2 8.5 0s5.5-2.5 10.5 0v7c-5-2.5-7.5-2-10.5 0s-5.5-2.5-8.5 0z', { wash: '#f0907e' }), P('M3 10.6c3-2.2 5.3 1.8 8 0s5.3-2.2 10 0v1.6c-4.7-2.2-7.3-1.8-10 0s-5-2.2-8 0z', { line: 'none', wash: '#fde3d6' })],
  chicken: () => lucideWash(Drumstick, '#e8b06a'),
  shrimp: () => [P('M5 19c-1.5-6 2.5-11.5 8.5-12.5 3-.5 5 1 5 3 0 3-4 3-6 5s-2 5-4 6-3 0-3.5-1.5z', { wash: '#f2b25a' }), P('M17.5 7.5l2.5-3.5 1.5 3.5-2 2z', { wash: CORAL }), dot(9, 13), dot(12, 11), dot(8, 17)],
  fries: () => [P('M7.4 11V4.5h2.6V11M10.8 11V2.8h2.6V11M14.2 11V5h2.6v6', { wash: GOLD }), P('M5.5 11h13l-1.6 10H7.1z', { wash: CORAL }), P('M9 15.5c2 1 4 1 6 0', NO)],
  cheeseball: () => [C(8, 15.5, 3.8, { wash: '#f0c060' }), C(16, 15.5, 3.8, { wash: '#f0c060' }), C(12, 8.6, 3.8, { wash: '#f0c060' }), dot(7, 14.5), dot(15, 16.5), dot(13, 7.5)],
  cola: () => [P('M6.2 8h11.6l-1.6 13H7.8z', { wash: CORAL }), P('M5 5.5h14V8H5z', { wash: W_ }), P('M13 5.5l2-3.5h3M6.7 12.5h10.6', NO)],
  juice: () => [P('M6 6.5h10V21H6z', { wash: ORANGE }), P('M6 6.5 8 4h6l2 2.5', { wash: tint(ORANGE, .4) }), P('M13.5 4V1.8l2.5-.8', NO), C(11, 14, 2.6, { wash: GOLD })],
  milk: () => [P('M7 9h10v12H7z', { wash: W_ }), P('M7 9l2.5-4h5L17 9z', { wash: SKY }), P('M9.5 5V3h5v2', NO), P('M9 13h6v4.5H9z', { wash: SKY })],
  icecream: () => [P('M7.5 11 12 21.5l4.5-10.5z', { wash: WOOD }), P('M6.5 11a5.5 5.5 0 0 1 11 0z', { wash: PINK }), C(12, 4.6, 1.4, { wash: CORAL }), P('M9 13.5l5.5 1M10.3 16.5l3 .6', NO)],
  lettuce: () => [P(fuzz(12, 12, 7, 9)[1].d, { wash: LEAF }), P('M12 19V7.5M12 11.5 9 9.5M12 14.5l3-2', NO)],
  onion: () => [P('M12 3c1 3 6.5 5 6.5 10.5S15.5 21 12 21s-6.5-2-6.5-7.5S11 6 12 3z', { wash: '#e6c4e3' }), P('M12 6.5c-2.2 3-2.6 9-1 14.5M12 6.5c2.2 3 2.6 9 1 14.5M10.5 21l-.5 1.5M13.5 21l.5 1.5', NO)],
  tomato: () => [C(12, 13.5, 7.5, { wash: '#ef6a5a' }), P('M8 7c1.5 1.5 2.5 1.5 4 0 1.5 1.5 2.5 1.5 4 0-1 2.5-2.5 3-4 2.2-1.5.8-3 .3-4-2.2z', { wash: LEAF }), P('M12 7V4.5', NO)],
  pickle: () => [P('M5 19c-2.2-2-1.2-5.2 2-8.5s7-6.5 10-6.5 3.8 2.2 2.2 4.5-4.2 6-6.2 8-6 4.5-8 2.5z', { wash: '#8ec06a' }), dot(8, 15), dot(11, 12), dot(14.5, 8.5), dot(11, 16), dot(15.5, 11.5)],
  ketchup: () => BOTTLE('#e8584a', W_),
  mayo: () => [P('M5.5 10h13v9a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 19z', { wash: '#f6eecb' }), P('M8 10V7h8v3', { wash: SKY }), P('M11 7l1-4.5 1 4.5', NO), C(12, 15.5, 2.4, { wash: '#ffd77a' })],
  cheese: () => [P('M3 18V13L17 6l4 3v9z', { wash: GOLD }), P('M3 13h18M17 6v7', NO), C(8, 15.6, 1.3, NO), C(13.5, 15.2, 1.6, NO), C(18.3, 16, 1, NO)],
  // 카페 메뉴 (shared/cafe.js CAFE_MENU)
  cocoa: () => [P('M5 9h11v8a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z', { wash: '#e8cdb4' }), P('M16 11h1.5a2.5 2.5 0 0 1 0 5H16', NO), E(10.5, 9, 5.5, 1.6, { wash: '#a0704c' }), P('M8.5 6c-1-1.2 1-1.8 0-3.5M12.5 6c-1-1.2 1-1.8 0-3.5', NO)],
  berryMilk: () => [P('M7 9h10v11a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 20z', { wash: '#f6b8c8' }), P('M7 9l2-4.5h6L17 9z', { wash: W_ }), P('M14 4.5V2', NO), C(12, 15, 2.6, { wash: CORAL })],
  cookie: () => [C(12, 12, 8.5, { wash: '#e6b878' }), ...[[9, 9], [14.5, 8.5], [8.5, 14.5], [13.5, 15], [16.5, 12.5]].map(([x, y]) => C(x, y, 1.3, { line: 'none', wash: '#7a5034' }))],
  lemonade: () => [P('M5.5 6h12l-1.6 15H7.1z', { wash: '#f7e27a' }), C(17.5, 6.5, 3, { wash: '#fff6b8' }), P('M17.5 3.5v6M14.5 6.5h6', NO), P('M12 6l2-4.5', NO)],
  muffin: () => [P('M6 13h12l-1.5 8h-9z', { wash: '#f2c27a' }), P('M9.5 13l.4 8M14.5 13l-.4 8', NO), P('M4.5 13c0-4.5 3.2-7.5 7.5-7.5s7.5 3 7.5 7.5z', { wash: '#c9b8f0' }), C(9, 10, 1.3, { line: 'none', wash: '#5a4ab0' }), C(13.5, 8.5, 1.3, { line: 'none', wash: '#5a4ab0' }), C(15.5, 11, 1.3, { line: 'none', wash: '#5a4ab0' })],
  smoothie: () => [P('M7 8h10l-1.2 13H8.2z', { wash: '#ffa98a' }), P('M6 8a6 4.5 0 0 1 12 0z', { wash: W_ }), P('M13 4l2.5-3', NO), C(10, 14, 1.6, { line: 'none', wash: GOLD })],
  cheesecake: () => [P('M3 17v-5l15-6 3 2v9z', { wash: '#faeab8' }), P('M3 17h18v3H3z', { wash: '#d9a35f' }), P('M3 12h18M18 6v6', NO), C(17.5, 5, 2, { wash: CORAL })],
  bubbleTea: () => [P('M6.5 8h11l-1.5 13.5h-8z', { wash: '#ead2b0' }), P('M5 8h14', NO), P('M12.5 8l2-6.5h2.5', NO), ...[[9.5, 18.5], [12, 19], [14.5, 18.5], [11, 16.3], [13.5, 16.3]].map(([x, y]) => C(x, y, 1.15, { line: 'none', wash: '#5a3a2a' }))],
  waffle: () => [P('M4 4h16v16H4z', { wash: '#f0c060' }), P('M9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16', NO), P('M10.5 10.5h3v3h-3z', { line: 'none', wash: '#fff3b0' })],
  parfait: () => [P('M5.5 5h13l-2 9h-9z', { wash: '#f9d2dc' }), P('M6.2 8.5h11.6M7 11.5h10', NO), P('M12 14v6M8 21h8', NO), C(12, 3.8, 2.2, { wash: CORAL })],
  butter: () => [P('M4 11l4-4h12v8l-4 4H4z', { wash: '#ffe39a' }), P('M4 15h12v4H4z', { line: 'none', wash: W_ }), P('M4 11h12v8M16 11l4-4M4 15h12', NO)],
};
const foodCache = new Map();
// 음식·과일 하나 (과일 id · 버거 재료 id · 'cheese' · 'butter' · 카페 메뉴 id)
export function foodSvg(k) {
  if (!foodCache.has(k)) { const n = FOOD[k]?.(); foodCache.set(k, n ? svg(n, `food-${k}`, undefined) : undefined); }
  return foodCache.get(k);
}
