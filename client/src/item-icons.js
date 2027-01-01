// 가방 아이템 칸 그림: 아이템마다 다른 색연필 그림 (종류마다 모양을 따로 그리고, 아이템 고유 색으로 칠함)
// itemSvg(id) → <svg> 문자열 (모르는 아이템이면 undefined)
import { Feather, PenTool, Egg, FlaskRound, FlaskConical, Hand, Axe, Drumstick, Sword, Swords, Shovel, Pickaxe, BookOpen, Backpack, Crown } from 'lucide';
import { svg, LEAF, GOLD, WOOD, CORAL, SKY, PINK, PEACH, ORANGE, LILAC, MINT, STONE as GREY } from './icons.js';
import { emojiNode } from './emoji-icons.js';
import { FRUIT_NAMES, FLOWER_ITEMS, MUSHROOMS, SEEDS, FOSSILS, FISH_ALL, STONES, WOODS, BUGS_ALL, RELICS } from '../../shared/world.js';
import { POTIONS } from '../../shared/shop.js';
import { LOOT } from '../../shared/loot.js';
import { RUNES } from '../../shared/runes.js';
import { ARMOR_TIERS } from '../../shared/armor.js';

// ── 도우미 ──
const f = (n) => +n.toFixed(2);
const P = (d, a = {}) => ['path', { d, ...a }];
const C = (cx, cy, r, a = {}) => ['circle', { cx: `${cx}`, cy: `${cy}`, r: `${r}`, ...a }];
const E = (cx, cy, rx, ry, a = {}) => ['ellipse', { cx: `${cx}`, cy: `${cy}`, rx: `${rx}`, ry: `${ry}`, ...a }];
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
// 둘레 가시 (복어 등)
const spikes = (cx, cy, r, n, len) => Array.from({ length: n }, (_, i) => {
  const t = (i * 2 * Math.PI) / n;
  const [x0, y0] = polar(cx, cy, r, t), [x1, y1] = polar(cx, cy, r + len, t);
  return P(`M${x0} ${y0}L${x1} ${y1}`);
});
// 복슬복슬한 털 뭉치 둘레
// k: 볼록한 정도 (꽃잎처럼 깊게 파려면 1.5~1.7)
const fuzz = (cx, cy, r, n, k = 1.22) => {
  let d = '';
  for (let i = 0; i < n; i++) {
    const t0 = (i * 2 * Math.PI) / n, t1 = ((i + 1) * 2 * Math.PI) / n;
    const [x0, y0] = polar(cx, cy, r, t0), [x1, y1] = polar(cx, cy, r, t1), [qx, qy] = polar(cx, cy, r * k, (t0 + t1) / 2);
    d += `${i ? '' : `M${x0} ${y0}`}Q${qx} ${qy} ${x1} ${y1}`;
  }
  return P(`${d}z`);
};
const NO = { wash: 'none' }, W_ = '#ffffff';
const SPARK = P('M19 2.5v3.5M17.2 4.2h3.6', NO);
// 속 무늬는 선 대신 색 면으로 (선을 겹치면 작은 크기에서 까맣게 뭉친다): 바탕색보다 진한 색 · 갈색 자국
const dark = (c, k = .3) => `#${[1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('')}`;
const INKED = { line: 'none', wash: '#4f3c2c' };
const star = (cx, cy, r) => `M${Array.from({ length: 10 }, (_, i) => polar(cx, cy, i % 2 ? r * .48 : r, -Math.PI / 2 + (i * Math.PI) / 5).join(' ')).join('L')}z`;
const STEM = (y = 13) => [P(`M12 ${y}v9`, NO), P('M12 21.5c.5-4.8 3.8-7 9.2-7-.3 4.7-3.9 7.2-9.2 7z', { wash: LEAF })];

// ── 꽃 (종류마다 모양, 색은 꽃 색) ──
const FLOWER = {
  dandelion: (c) => [P(fuzz(12, 7.6, 4.6, 12)[1].d, { wash: c }), dot(12, 7.6), ...STEM(13.2)],
  rose: (c) => [C(12, 8, 6.4, { wash: c }), P('M12.4 8.7c-1.7-.1-1.8-2.7.2-2.9 3.6-.2 3.6 5.6-.8 5.7', NO), ...STEM(14.4)],
  tulip: (c) => [P('M5.5 3.5 9 6l3-3.6L15 6l3.5-2.5v5a6.5 5.6 0 0 1-13 0z', { wash: c }), P('M12 2.6 14.6 6c.2 3-.8 5.6-2.6 7.6-1.8-2-2.8-4.6-2.6-7.6z', { line: 'none', wash: dark(c) }), ...STEM(14)],
  cosmos: (c) => [P(fuzz(12, 8, 4.9, 8, 1.55)[1].d, { wash: c }), C(12, 8, 2.3, { line: 'none', wash: '#f0a030' }), ...STEM(14.2)],
  pansy: (c) => [P(fuzz(12, 8, 4.7, 5, 1.7)[1].d, { wash: c }), C(12, 8, 2.4, { line: 'none', wash: '#5a4a7a' }), ...STEM(13.6)],
};
// 씨앗 봉투 (앞에 그 꽃의 작은 그림)
const MINI = {
  tulip: (c) => [P('M7.8 10.5l2.1 1.6L12 9.5l2.1 2.6 2.1-1.6v3.2a4.2 3.8 0 0 1-8.4 0z', { wash: c })],
  cosmos: (c) => [P(fuzz(12, 13.8, 3.6, 8, 1.5)[1].d, { wash: c }), C(12, 13.8, 1.5, { line: 'none', wash: '#f0a030' })],
  pansy: (c) => [P(fuzz(12, 13.8, 3.5, 5, 1.7)[1].d, { wash: c }), C(12, 13.8, 1.6, { line: 'none', wash: '#5a4a7a' })],
};
const packet = (sp, c) => [P('M4 2.5h16V21a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z', { wash: '#f8efd8' }), P('M4 2.5h16v4H4z', { line: 'none', wash: '#c99a5c' }), ...(MINI[sp] ?? MINI.tulip)(c)];

// ── 깊은 숲 버섯 · 늪 풀 ──
const MUSH = {
  mush_oyster: (c) => [P('M3 13c0-5 3.5-8 8.5-8 2.8 0 4.5 1.4 4.5 3.2S14.4 12 12 13z', { wash: c }), P('M12 13c1-3 4-5.5 7-5.5 1.8 0 2.8 1.2 2.2 2.8-.9 2-4 2.9-9.2 2.7z', { wash: c }),
    P('M7.5 13c1.2 2.5 2 5 2 8.2h5c0-3-.5-5.6-2.2-8.2', { wash: tint(c, .3) })],
  mush_shiitake: (c) => [P('M3 12a9 7 0 0 1 18 0c-1 1-3 1.5-9 1.5S4 13 3 12z', { wash: c }), P('M10 13.5v6a2 2 0 0 0 4 0v-6', { wash: '#f3e6c8' }),
    P('M8 8l1.5 1.5', NO), P('M14.5 7.5l-1 2', NO), P('M17 10.5h-1.8', NO), P('M11.5 5.8v1.6', NO)],
  mush_coral: (c) => [P('M8.5 21.5C8.5 17 2 16 2 9.5c0-3 4.6-3 4.6 0 0 1.6.9 2.6 2.4 3L9.6 5c0-3.2 4.8-3.2 4.8 0l.6 7.5c1.5-.4 2.4-1.4 2.4-3 0-3 4.6-3 4.6 0 0 6.5-6.5 7.5-6.5 12z', { wash: c })],
  mush_glow: (c) => [P('M5 12a7 6.5 0 0 1 14 0z', { wash: c }), P('M10 12v6.5a2 2 0 0 0 4 0V12', { wash: '#eefcf8' }), dot(9, 9), dot(14, 8), dot(12, 10.5),
    P('M3 6l1.5 1M21 6l-1.5 1M12 2v1.6M4.5 2.8l1 1.2M19.5 2.8l-1 1.2', NO)],
  cactus_fruit: (c) => [P('M12 6c4 0 6.8 3.4 6.8 7.8S16 21.8 12 21.8s-6.8-3.6-6.8-8S8 6 12 6z', { wash: c }), P('M6.5 7.2C7 3.6 9 2.2 12 2.2s5 1.4 5.5 5c-3 2-8 2-11 0z', { wash: LEAF }), ...DOTS([[9, 12.6], [15, 12.6], [12, 15.6], [9.2, 18.3], [14.8, 18.3]], '#ffe9a8', 1.1)],
  // 겨울딸기: 눈을 인 잎 위에 빨간 열매 셋
  winter_berry: (c) => [P('M3 14.5c1.5-4.5 5-6.5 9-6.5s7.5 2 9 6.5c-3 1.8-15 1.8-18 0z', { wash: '#ffffff' }), C(7.6, 16.6, 3.6, { wash: c }), C(16.4, 16.6, 3.6, { wash: c }), C(12, 12.4, 3.6, { wash: c }), P('M12 8V3.5M12 5.5 15 3', NO)],
  reed_cattail: (c) => [P('M10.5 22v-6M10.5 3.5V1.6', NO), P('M7.2 6.8a3.3 3.3 0 0 1 6.6 0v5.9a3.3 3.3 0 0 1-6.6 0z', { wash: c }), P('M11 21.8c.2-5 3.4-9 10-10.3.3 6.3-3.6 10.2-10 10.3z', { wash: LEAF })],
  reed_lotus: (c) => [P('M12 4c2 2 3 4.5 3 7s-1 4-3 5c-2-1-3-2.5-3-5s1-5 3-7z', { wash: c }), P('M11 15.8c-3 .2-6.5-1.5-8-5.8 3 0 5.5 1 7 3', { wash: c }),
    P('M13 15.8c3 .2 6.5-1.5 8-5.8-3 0-5.5 1-7 3', { wash: c }), P('M3 20h18', NO), P('M7 18c3 1 7 1 10 0', NO)],
  reed_root: (c) => [P('M2.5 15c0-3.4 2-6 5-6h9c3 0 5 2.6 5 6s-2 6-5 6h-9c-3 0-5-2.6-5-6z', { wash: c }), ...DOTS([[7.4, 15], [12, 12.4], [16.6, 15], [12, 17.6]], '#8a6a50', 1.6), P('M7.5 9c0-2 1-4 2.2-5.5M16.5 9c0-2-1-4-2.2-5.5', NO)],
};

// ── 물고기 (몸 모양 9가지 × 무늬, 색은 물고기 색) ──
const BODY = {
  slim: (c) => [P('M1.5 12c3.5-5.5 9.5-6.5 14.5-3.6l6-4.4v16l-6-4.4c-5 2.9-11 1.9-14.5-3.6z', { wash: c }), dot(6, 11)],
  round: (c) => [P('M2.5 12c2-4.5 7-6.5 11.5-5 1.5.5 2.5 1.6 3.5 3l4-3v10l-4-3c-1 1.4-2 2.5-3.5 3-4.5 1.5-9.5-.5-11.5-5z', { wash: c }), P('M9 7.1 11 4.5l3 2.8', { wash: c }), P('M8 9c.8 2 .8 4 0 6', NO), dot(5.5, 11)],
  catfish: (c) => [P('M2 12.5c1-4 4.5-6 9-6 4 0 6.5 1.6 8 3.4l3-2.9v11l-3-2.9c-1.5 2-4 3.4-8 3.4-4.5 0-8-2-9-6z', { wash: c }), P('M3.4 16.6c-1 1.4-1.2 3-.4 4.6M3.4 8.4C2.4 7 2.2 5.4 3 3.8', NO), dot(6.5, 11)],
  eel: (c) => [P('M2 9.5c2.5-3.5 6-3 8.2-.2s4.3 2.6 6 .2 3.6-3.4 6-2.5c.2 4-1.6 8.5-5.2 9.7s-6.4-.2-8.4-2.6-3.4-1.6-5 .2c-1.6-.6-2.2-2.8-1.6-4.8z', { wash: c }), dot(5.4, 10.2)],
  puffer: (c) => [C(11, 12, 6.5, { wash: c }), ...spikes(11, 12, 6.5, 14, 1.6), P('M17.5 12l4-3v6z', { wash: c }), dot(7.5, 10.5), P('M4.5 12.5h1', NO)],
  flat: (c) => [P('M2 12c3-5 8-7 13-6 2.5.6 4 2.5 4.5 4.5L22 8v8l-2.5-2.5c-.5 2-2 3.9-4.5 4.5-5 1-10-1-13-6z', { wash: c }), dot(6, 9.5), dot(8.2, 8.6), P('M5 12.5c3 2 7 3 11 2', NO)],
  torpedo: (c) => [P('M1.5 12.5c3-4.5 8.5-6 14-4l1.5.6L22 4l-1.6 8.5L22 21l-5-5.1-1.5.6c-5.5 2-11 .5-14-4z', { wash: c }), dot(5.8, 11.6)],
  shark: (c) => [P('M1.5 13c3.5-4.8 9-5.8 14.5-4.1l5.8-4.6-1.7 8.4 1.7 7.8L16 16.6c-5.5 1.6-11 1.2-14.5-3.6z', { wash: c }), P('M8.4 8.6 12.2 2.8l2.6 5.6', { wash: c }), dot(5.8, 12.2)],
  spiny: (c) => [P('M2.5 12.5c2-4 7-6 11.5-4.5 1.5.5 2.5 1.6 3.5 3l3.5-3v9l-3.5-3c-1 1.4-2 2.5-3.5 3-4.5 1.5-9.5-.5-11.5-4.5z', { wash: c }),
    P('M6.5 8.6l1-3.2 1 2.5 1-3 1 2.6 1.2-2.8.8 2.8 1.5-2.2.6 3', NO), P('M2.5 12.5h2.5', NO), dot(6, 11)],
  // 폐어: 굵고 긴 몸 + 실처럼 늘어진 가슴·배 지느러미
  lung: (c) => [P('M1.5 11c1.5-3.5 5-4.5 9-4 5 .6 8 2 12 5.5-4 3-7.5 4.5-12 4.5S2.5 15.5 1.5 11z', { wash: c }), P('M7.5 16c0 2-1 3.8-2.8 5M14.5 16.2c.2 1.9 1.2 3.4 2.8 4.4', NO), dot(5.2, 10.4), P('M1.7 12.8h2.6', NO)],
  // 금룡어: 등이 곧고 배가 처진 긴 몸 + 뒤로 몰린 큰 지느러미 + 턱수염 + 큰 비늘
  arowana: (c) => [P('M13 8c2-3 4.5-4 7-3.4-.2 1.8-1 3-2.2 4zM12 16.5c2.2 3 5 4.4 7.6 3.8-.2-2-1.4-3.7-3.2-5z', { wash: tint(c, .3) }), P('M1.8 9.5 5 7.5h11.5l2.6 2.3L22.5 8v8l-3.4-1.9c-3.6 2.6-7.6 3.8-11.3 3.1C4.6 16.5 2.5 13 1.8 9.5z', { wash: c }), P('M2 9.5c-.9-1.6-.9-3.2 0-4.8', NO), ...[[9, 10], [12.2, 10], [15.4, 10.2], [9.8, 13.4], [13, 13.3]].map(([x, y]) => E(x, y, 1.150, 1.3, { line: 'none', wash: '#e08a2c' })), dot(5, 10.2)],
  fancy: (c) => [P('M4 12c2.5-2.5 6-3.5 10-2.5l3-2.5v10l-3-2.5c-4 1-7.5 0-10-2.5z', { wash: c }), P('M8 9.6c2-4 6-5.5 10-4.5-2 1.5-4 2.5-5 4.3', { wash: tint(c, .3) }),
    P('M8 14.4c2 4 6 5.5 10 4.5-2-1.5-4-2.5-5-4.3', { wash: tint(c, .3) }), P('M17 7l4.5-1.5-1 6.5 1 6.5L17 17', { wash: tint(c, .3) }), dot(6.5, 11.5)],
};
const MARK = {
  none: () => [],
  line: () => [P('M8.5 11.4h8.5v1.8H8.5z', INKED)],
  bands: () => [P('M9.6 7.6h2v8.8h-2zM13.4 7.8h2v8.4h-2z', INKED)],
  spots: () => [dot(10, 10.5), dot(12.5, 12.5), dot(14.5, 10.3), dot(11, 14), dot(15.5, 13.5)],
  dots: () => [dot(9.5, 12), dot(12, 12), dot(14.5, 12)],
  rows: () => DOTS([[10, 10.2], [13.2, 10.2], [16.2, 10.8], [10, 14], [13.2, 14], [16.2, 13.6]], INKED.wash, 1.05),
  wavy: () => [P('M8 10c1-.8 2-.8 3 0s2 .8 3 0 2-.8 3 0', NO)],
  stripes: () => [P('M9 9.4h7.5v1.6H9zM9 13h7.5v1.6H9z', INKED)],
  parr: () => [E(9.8, 12.2, 1, 2.4, INKED), E(12.8, 12.2, 1, 2.4, INKED), E(15.8, 12.2, 1, 2.2, INKED)],
  whisker: () => [P('M2.6 12.6c-.6 1.5-.3 3 .7 4', NO)],
  stars: () => DOTS([[9.6, 11.6], [12.4, 10.4], [12.6, 14], [15.4, 12.2]], W_, 1.3),
  plates: () => [P('M8 11.4l2-2.2 2 2.2 2-2.2 2 2.2 2-2.2v2.6l-2 2.2-2-2.2-2 2.2-2-2.2-2 2.2z', { line: 'none', wash: '#fff6e0' })],
  sparkle: () => [P('M19 2.5v3M17.5 4h3', NO), dot(11, 11), dot(14, 13)],
  clown: () => [P('M7.5 7.6c.8 2.8.8 5.8 0 8.8M12 7.3c.6 3 .6 6.4 0 9.4', { wash: '#ffffff' })],
};
const FISH_LOOK = {
  medaka: ['slim', 'none'], dace: ['slim', 'line'], crucian: ['round', 'none'], catfish: ['catfish', 'none'], carp: ['round', 'whisker'],
  sweetfish: ['slim', 'dots'], trout: ['torpedo', 'spots'], sturgeon: ['shark', 'plates'], anchovy: ['slim', 'stripes'], mackerel: ['torpedo', 'wavy'],
  scad: ['torpedo', 'line'], puffer: ['puffer', 'none'], flatfish: ['flat', 'none'], clownfish: ['round', 'clown'], tuna: ['torpedo', 'none'],
  whaleshark: ['shark', 'stars'], minnow: ['slim', 'spots'], chubb: ['slim', 'bands'], kkeokji: ['spiny', 'spots'], swiri: ['slim', 'stripes'],
  masu: ['torpedo', 'parr'], lenok: ['torpedo', 'dots'], eoreumchi: ['slim', 'rows'], loach: ['eel', 'whisker'], paradisefish: ['fancy', 'bands'],
  smelt: ['slim', 'line'], char: ['torpedo', 'spots'], snowtrout: ['torpedo', 'stars'], rainbowsmelt: ['slim', 'sparkle'], // 설산 얼음 구멍
  gudgeon: ['slim', 'rows'], tilapia: ['spiny', 'bands'], lungfish: ['lung', 'spots'], arowana: ['arowana', 'none'],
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
  hopper: (c, c2) => [P('M7.6 13c0-2.6 2-4.6 4.8-4.6h5.2c2.6 0 4.6 1.8 4.6 4.4S20.2 17.2 17.6 17.2h-5.2c-2.8 0-4.8-1.6-4.8-4.2z', { wash: c }), C(4.8, 12, 3, { wash: c }), P('M13.5 8.4 18 3l2.8 6M11 17.2l-1.2 4M17.5 17.2l1.5 4M4 9C3.6 6.8 2.8 5.2 1.8 4', NO), dot(4, 11.6)],
  dragonfly: (c, c2) => [P('M11 9C8.5 5 4 3.5 2 5.5c0 3.5 4.5 5 9 3.5z', { wash: tint(c, .45) }), P('M13 9c2.5-4 7-5.5 9-3.5 0 3.5-4.5 5-9 3.5z', { wash: tint(c, .45) }),
    P('M11 11.5c-3.5 0-7.5 1.5-8.5 4.5 2.5 1.5 6.5-.5 8.5-4.5z', { wash: tint(c, .45) }), P('M13 11.5c3.5 0 7.5 1.5 8.5 4.5-2.5 1.5-6.5-.5-8.5-4.5z', { wash: tint(c, .45) }), P('M12 8v13.5', NO), C(12, 5.4, 2.2, { wash: c })],
  cicada: (c, c2) => [P('M9.2 10C5.2 11.4 2.6 15.6 3 21.3c3.8-.6 6.2-3.2 7-7.2zM14.8 10c4 1.4 6.6 5.6 6.2 11.3-3.8-.6-6.2-3.2-7-7.2z', { wash: tint(c2, .5) }), E(12, 14.8, 2.7, 6.2, { wash: c }), P('M7 3h10a2.8 2.8 0 0 1 0 5.6H7A2.8 2.8 0 0 1 7 3z', { wash: c }), dot(6.2, 5.8), dot(17.8, 5.8)],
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
  ironore: (c) => [P(ROCK, { wash: c }), ...DOTS([[8.6, 13.4], [14.6, 10.6], [14, 16.6]], '#d2703c', 1.9)],
  goldore: (c) => [P(ROCK, { wash: c }), ...DOTS([[8.6, 13.4], [14.6, 10.6], [14, 16.6]], '#ffc52e', 2)],
  flint: (c) => [P('M2.5 20 8.5 3l4.8 6 3-3 5.2 14z', { wash: c }), P('M8.5 3.5 11 14', NO)],
  mossstone: (c) => [P('M3 14.5C2.5 9.5 6.5 5 12 5s9.5 4 9 9-4.5 7-9 7-8.5-1.8-9-6.5z', { wash: c }),
    P('M3.6 12C4.6 8 8 5.4 12 5.4s7.6 2.4 8.6 6.4c-1.4 1.6-2.8.2-4.2 1.4s-3 1-4.2 0-3 1.4-4.6.2-2.6.6-4-1.4z', { line: 'none', wash: '#6fbf52' })],
  glowstone: (c) => [P('M5.5 20l-2-6 2.6-4.5 2.6 4.5-1 6z', { wash: c }), P('M9.5 20l1-10.5 2.6-5 2.6 5-.8 10.5z', { wash: c }), P('M16.4 20l.8-5.5 2-3 2 3-.8 5.5z', { wash: c }), P('M3 20h18', NO), P('M2.5 5l1.5 1.2M21.5 5 20 6.2', NO)],
  mudstone: (c) => [P('M2 15.5C2 11.5 5.5 9 12 9s10 2.5 10 6.5-4 5-10 5-10-1-10-5z', { wash: c }), P('M6 14.5c4 1.2 8 1.2 12 0', NO)],
  // 사암: 모래가 층층이 쌓인 네모난 덩어리 · 노을 돌: 붉은 모난 돌에 지는 해 무늬
  sandstone: (c) => [P('M3.5 18.5 4.5 7.5l7-3 8.5 2.5 1 9.5-6.5 4z', { wash: c }), P('M4.3 10.5c5 1.8 10.5 1.6 15.9-.4l.2 2.4c-5.4 2-11 2.2-16.3.6zM3.9 15.2c5.4 1.7 11 1.5 16.8-.6l.1 1.7-1.9 1.3c-5 1.3-10 1.3-15.2 0z', { line: 'none', wash: dark(c, .22) })],
  duskstone: (c) => [P('M3 16.5 6.5 6 13 3l6.5 4.5L21.5 17 16 21H7z', { wash: c }), P('M6.5 15a5.5 5.5 0 0 1 11 0z', { line: 'none', wash: '#ffd257' }), P('M4.5 16.5h15M7 18.8h10', NO)],
  // 흰 얼음돌: 눈이 얹힌 모난 얼음 · 푸른 얼음돌: 뾰족하게 솟은 푸른 결정
  whiteice: (c) => [P('M3 17 5.5 8 12 4l7 3.5L21 17l-5 4H7z', { wash: c }), P('M5.5 8 12 4l7 3.5c-2 1.6-4 .4-6.4 1.6S8 8.6 5.5 8z', { line: 'none', wash: '#ffffff' }), P('M9 13.5l3 3 4.5-4', NO)],
  blueice: (c) => [P('M3.5 21 6 10l3.5-3 2 5 1-9L16 2l3 8 2 11z', { wash: c }), P('M9.5 7 8 21M16 2l-1.5 19', NO)],
  shellstone: (c) => [P('M4 15c-.5-4 3-8 8-8s8.5 3 8 7.5-4 6-8 6-7.5-1.5-8-5.5z', { wash: c }), P('M12 14a1.6 1.6 0 1 1 1.6-1.6 3 3 0 1 1-3-3', NO)],
};

// ── 나무 (가지 · 통나무: 껍질 색 + 자른 면 색, 나무마다 무늬) ──
const LOG = (bark, inner, { r = 5.5, len = 8.5, ring = .42, grain = true, extra = [] } = {}) => {
  const y = 14.5, x = 2.2 + r, gx = x + r + 1.6; // gx: 자른 면 오른쪽, 껍질이 보이는 곳
  return [P(`M${x} ${y - r}h${len}a${r} ${r} 0 0 1 0 ${2 * r}H${x}`, { wash: bark }), C(x, y, r, { wash: inner }), C(x, y, f(r * ring), { line: 'none', wash: dark(inner) }),
    ...(grain ? [P(`M${gx} ${y - r * .5}h4v1.5h-4zM${gx + .8} ${y + r * .3}h3.6v1.5h-3.6z`, { line: 'none', wash: dark(bark) })] : []), ...extra];
};
const KNOT = (x, y) => C(x, y, 1.6, INKED);
const CRACK = P('M7.7 14.5 4.6 11.4', NO);
const CAP = (c) => [P('M14.4 6.2a4 4.6 0 0 1 8 0z', { wash: c }), P('M18.4 6.2v2.8', NO)]; // 고목에 돋은 버섯
// 나무 색이 서로 가까워서, 오른쪽 위에 그 나무의 잎·열매를 얹어 구별한다
const WOOD_LOOK = {
  oak: { extra: [P('M15.2 3.6a3.4 2.6 0 0 1 6.8 0c0 2.6-1.4 4-3.4 4.8-2-.8-3.4-2.2-3.4-4.8z', { wash: '#e0a050' })] }, pine: { grain: false, extra: [KNOT(17.4, 15), P('M18.4 1.2l4 6.6h-8z', { wash: '#5fa85a' })] },
  birch: { grain: false, extra: [P('M15 11h3.4v1.4H15zM17 14h3.4v1.4H17zM15 17h3v1.4h-3z', INKED)] },
  peachwood: { extra: [P(fuzz(18.4, 4.8, 3, 5, 1.7)[1].d, { wash: '#f7b3c2' })] }, maple: { extra: [P(star(18, 5.4, 4.6), { wash: CORAL })] },
  foak: { ring: .68, extra: [P('M14.6 8.4C14 4 16.8 1.4 22 1.3c.2 4.8-2.6 7.4-7.4 7.1z', { wash: '#3f9a4c' })] }, fir: { grain: false, extra: [KNOT(17.4, 15), E(18.4, 4.8, 2.9, 3.8, { wash: '#a8683c' })] },
  willow: { r: 4.6, len: 10.4, extra: [P('M21.6 1.2c1.2 4-.8 7.4-5.4 8.6-1-4.2 1-7.4 5.4-8.6z', { wash: '#c4e07a' })] }, deadwood: { extra: [CRACK, P('M16.5 9V3.5M16.5 6.5l4-3', NO)] },
  hardwood: { r: 6.4, len: 6.8 }, oldwood: { ring: .68, extra: [CRACK, ...CAP(CORAL)] }, fhard: { r: 6.4, len: 6.8, ring: .64, extra: [P('M13 8.6h3c2.6.2 4.4 1.6 5 3.6-1.4 1.4-2.4 0-3.6.8s-2.2-.2-3-1z', { line: 'none', wash: '#6fbf52' })] },
  palmwood: { r: 4.6, len: 10.4, grain: false, extra: [P('M13.6 11.2v6.6M17 11.2v6.6', NO), P('M17.5 9.5C12 9.5 10 6.8 10.5 2.5 15.2 2 18 4.8 17.5 9.5z', { wash: '#7fcf74' }), P('M17.5 9.5c-.5-4.8 1.5-7.3 5.5-7.5.5 4-1.2 7-5.5 7.5z', { wash: '#7fcf74' })] },
  sbirch: { grain: false, extra: [P('M15 11h3.4v1.4H15zM17 14h3.4v1.4H17zM15 17h3v1.4h-3z', INKED), P(star(18.4, 4.8, 4.4, 6), { wash: '#dff3ff' })] }, // 자작나무 무늬에 눈꽃
  snowpine: { grain: false, extra: [KNOT(17.4, 15), P('M18.4 1.2l4 6.6h-8z', { wash: '#6fae9a' }), P('M18.4 1.2l1.9 3.1h-3.8z', { line: 'none', wash: '#ffffff' })] }, // 끝에 눈이 얹힌 잣나무
  mhard: { r: 6.4, len: 6.8, ring: .64, extra: [P(star(18.6, 4.8, 4, 6), { wash: '#dff3ff' })] },
  mold: { ring: .68, extra: [CRACK, P('M15 8.5V3.2l1.9 2 1.6-3 1.6 3 1.9-2v5.3z', { wash: '#cfefff' })] }, // 고드름이 달린 고목
  thornwood: { grain: false, extra: [P('M12 9V6.2M15.2 9 16.4 5.8M18.6 9.2 21.2 7M13.5 20v2.6M17.5 20l1 2.6', NO), KNOT(16.5, 14.5)] },
  dhard: { r: 6.4, len: 6.8, ring: .64, extra: [C(18.8, 4.6, 2.6, { wash: '#ffcf5a' }), P('M18.8.6v.6M22.8 4.6h-.6M14.8 4.6h.6M21.6 1.8l-.4.4M16 1.8l.4.4', NO)] },
  dold: { ring: .68, extra: [CRACK, P('M15.5 8.5V5.6c0-1.9 2.8-1.9 2.8 0M18.3 8.5V3.4c0-2.2 3-2.2 3 0v2.4', { wash: 'none' }), P('M14 8.7h9', NO)] },
  fold: { ring: .3, extra: [CRACK, ...CAP('#7fe0d0')] }, goldwood: { extra: [SPARK] },
};
const BRANCH = () => [P('M3 21.5 18.5 6M9 15.5V10M12.5 12h3', NO), P('M9 10C5.2 8.6 4 5.5 5 1.8 8.8 3.2 10.3 6.2 9 10z', { wash: LEAF }), P('M14 12.2c1.8-3.2 5-3.8 8.6-1.8-1.6 3.6-5.2 4.4-8.6 1.8z', { wash: LEAF })];

// ── 화석 (하나하나) ──
const SLAB = (c) => P('M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z', { wash: c });
const FOSSIL = {
  shellfossil: (c) => [P('M12 21 3.5 10.5C4 5.5 7.5 3 12 3s8 2.5 8.5 7.5z', { wash: c }), P('M12 14V7.5M8 12 7 8.4M16 12l1-3.6', NO)],
  fernfossil: (c) => [SLAB(c), P('M12 17V7M12 9.5 9 8M12 9.5 15 8M12 12.5 8 11M12 12.5l4-1.5M12 15.5 7.5 14M12 15.5l4.5-1.5', NO)],
  trilobite: (c) => [P('M12 2.2c5 0 7.8 3.4 7.8 8.8S16.4 21.8 12 21.8 4.2 16.4 4.2 11 7 2.2 12 2.2z', { wash: c }), P('M4.6 9.6h14.8', NO), P('M7 12.2h10v1.5H7zM7.6 15.2h8.8v1.5H7.6zM9 18.2h6v1.4H9z', { line: 'none', wash: dark(c) }), dot(9, 6.2), dot(15, 6.2)],
  ammonite: (c) => [C(12, 12, 8.5, { wash: c }), P('M12 12a1 1 0 0 1 1 1 2 2 0 0 1-2 2 3 3 0 0 1-3-3 4 4 0 0 1 4-4 5 5 0 0 1 5 5 6 6 0 0 1-6 6', NO), P('M17.5 5.5l-1.2 1.8M20 10.5l-2 .5M6 5.5l1.2 1.8', NO)],
  fishfossil: (c) => [SLAB(c), P('M6 12c2.4-4.6 7.4-4.6 9.8 0l2.6-2.8v5.6L15.8 12c-2.4 4.6-7.4 4.6-9.8 0z', { line: 'none', wash: W_ }), P('M6.5 12h11M10 9.5v5M13.5 10v4', NO)],
  sharktooth: (c) => [P('M4 7.5c2.4 1 5.6 1 8 0 2.4 1 5.6 1 8 0L12 22z', { wash: c }), P('M4 7.5C4 4.5 7.5 3 12 3s8 1.5 8 4.5c-2.4 1-5.6 1-8 0-2.4 1-5.6 1-8 0z', { wash: tint(c, .5) })],
  amber: (c) => [P('M7.5 2.5h9L21 11l-4.5 10.5h-9L3 11z', { wash: c }), E(12, 13.6, 1.8, 3.2, INKED), C(12, 9, 1.6, INKED), P('M8 10.5c2 .2 3.4 1.2 4 3-2 .6-3.6-.6-4-3zM16 10.5c-2 .2-3.4 1.2-4 3 2 .6 3.6-.6 4-3z', { line: 'none', wash: '#fff3d0' })],
  raptorclaw: (c) => [P('M6 20c0-7 4-13 13-16-4 4-6 9-6 16z', { wash: c }), P('M5 20h9M8 16.5h4', NO)],
  mammothtusk: (c) => [P('M3 18c8 1 14-4 17-14 1.5 7-2 14-10 16.5-2.5.8-5 .5-7-.5z', { wash: c }), P('M9 17l1 2.8M14.5 13.5l2 1.6M18 8.5l2 .6', NO)],
  trikehorn: (c) => [P('M5.5 20c1.8-7.8 6-13.4 14.5-17-2.4 6.4-3.4 11-3.4 17z', { wash: c }), P('M3.5 20.4h16M9.8 14.4c2 .5 4.2.5 6.6 0', NO)],
  dinoegg: (c) => [...Egg.map(([t, a]) => [t, { ...a, wash: c }]), dot(10, 11), dot(14, 13.5), dot(10.5, 16), P('M14 7.5l-1 2 1.5 1', NO)],
  trexskull: (c) => [P('M2.5 12C2.5 8 5.6 5 10 5h5c4 0 6.5 2.6 6.5 6v3h-4.2l-1 2H7c-2.8 0-4.5-1.7-4.5-4z', { wash: c }), P('M7 16l1 4.5h7.4l1-4.5', { wash: c }), C(15.4, 10, 2, INKED), dot(6, 10)],
};

// ── 사막 유물 조각 (하나하나) ──
const RELIC = {
  // 얼음 속 보물 (눈꽃 설산): 얼어붙은 솔방울 · 옛 썰매 방울 · 얼음 속 꽃
  ice_cone: (c) => [P('M12 2.5c4.5 2 7 6 7 10.5 0 5-3 8.5-7 8.5s-7-3.5-7-8.5c0-4.500 2.5-8.5 7-10.500z', { wash: c }), P('M6 10.5l6 3.500 6-3.500M5.200 15l6.800 3.500 6.800-3.500M8 6.500l4 2.500 4-2.500', NO), P('M17.500 1.500l1.200 2.300 2.300 1.200-2.300 1.200-1.200 2.300-1.200-2.300L14 5l2.300-1.200z', { wash: '#cfefff' })],
  ice_bell: (c) => [C(12, 13.5, 8, { wash: c }), P('M9.500 5.800a2.500 2.500 0 0 1 5 0', { wash: 'none' }), P('M5 15.500h14', NO), C(8.500, 15.500, 1.500, INKED), C(15.500, 15.500, 1.500, INKED), P('M12 15.500v5.500', NO)],
  ice_flower: (c) => [P('M12 1.500 21 7v10l-9 5.500L3 17V7z', { wash: '#d8f1ff' }), P(fuzz(12, 10.500, 4.200, 5, 1.900)[1].d, { wash: c }), C(12, 10.500, 1.600, { line: 'none', wash: '#ffd84a' }), P('M12 14.500V19', NO)],
  relic_jar: (c) => [P('M6.5 3h11v2.6l-1.5.9c3 1.6 4.5 4.3 4 7.5l-3-1.5-2 3.5-3-2-1.5 4L7 16.5l-1.5 1.2C3.5 13 4 8.5 8 6.5l-1.5-.9z', { wash: c }), P('M5.1 10.2l2.4-1.6 2.3 1.6L12 8.6l2.3 1.6 2.3-1.6 2.5 1.6-.3 1.9-2.2-1.5-2.3 1.5-2.3-1.5-2.3 1.5-2.3-1.5-2.4 1.5z', { line: 'none', wash: dark(c, .5) }), P('M8 21.5l2.5-1.5 1 2zM15 19l2.5-1 .5 2.8z', { wash: c })],
  relic_tablet: (c) => [P('M4 21.5V3h9l2 3.5 5 1.5v13.5z', { wash: c }), C(8.2, 7.6, 1.9, { line: 'none', wash: '#d8703c' }), P('M7 11.4h5v1.8H7zM13.8 11.4h3.4v1.8h-3.4zM7 14.8h2.6v1.8H7zM11.2 14.8h6v1.8h-6zM7 18.2h6.4v1.5H7z', INKED)],
  relic_mask: (c) => [P('M4 9C4 4.5 7 2 12 2s8 2.5 8 7v5l-3 2 .5 3L14 20l-2 2c-5-1-8-4-8-8z', { wash: c }), P('M4.9 8.8C5 5.2 7.5 2.9 12 2.9s7 2.3 7.1 5.9c-4.5-1.7-9.7-1.7-14.2 0z', { line: 'none', wash: '#3f86d0' }), P('M9 3.7h1.7v4.1H9zM13.3 3.7H15v4.1h-1.7z', { line: 'none', wash: tint(c, .2) }), P('M7.2 11.6h3.6v1.9H7.2zM13.2 11.6h3.6v1.9h-3.6zM10 17.2h4v1.5h-4z', INKED)],
};

// ── 물약 (병 모양 + 물약 색) ──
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
const TUFT = (c, more) => [P('M6 20c0-5 1-10 3-15 1 4 1.5 7 1.5 9 .5-4 1.5-7 3.5-9.5.5 3.5.5 6.5 0 9 1-3 3-5 5-6-1 4-2 8-3 12.5z', { wash: c }), P(more ? 'M8.2 18.6c.2-3 .5-5 1-6.6l1 6.6zM12.6 18.6c.2-3 .8-5 1.6-6.4l.4 6.4z' : 'M9.6 18.6c.2-3 .5-5 1-6.6l1.2 6.6z', { line: 'none', wash: dark(c) })];
const LOOT_DRAW = {
  loot_pigeon: (c) => Feather.map(([t, a]) => [t, { ...a, wash: c }]),
  loot_sparrow: (c) => [P('M12 15c-4 0-6-3-6-6.5S9 3 12 3s6 2.5 6 5.5-2 6.5-6 6.5z', { wash: c }), P('M12 21V6M12 10 9 8M12 12.5l3-2.5', NO)],
  loot_magpie: (c) => [P('M9 17c-1-6 3-12 11-14-1 8-6 13-11 14z', { wash: c }), P('M15 4.6c2-.8 3.5-1.3 5-1.6-.3 2-1 4-2 5.5z', { line: 'none', wash: '#6a7a9a' }), P('M5 21l4-4M9 17 16 7', NO)],
  loot_heron: (c) => [P('M4.5 19.5C4.5 11.5 10.5 4.5 21.5 2.5c-.4 9-6.5 16-17 17z', { wash: c }), P('M2.5 21.5 14 10', NO)],
  loot_whisker: (c) => [fuzz(12, 12.5, 6.5, 13), P('M9 10.5c1 .6 2 .6 3 0M11 14.5c1.2.5 2.3.4 3.3-.2M8.5 13.5h.01', NO), P('M18 17.5c1.5 1 2.5 2.5 3 4', NO), C(12, 12.5, 6.8, { line: 'none', wash: c })],
  loot_bearfur: (c) => TUFT(c), loot_momfur: (c) => [...TUFT(c, true), SPARK],
  loot_wolf: (c) => [P('M3 20c1.6-5 1.4-10.5-.5-15.5 4.6 1.8 7 5.8 7.4 10.2.8-4.8 3-8.6 6.6-11.2-1 4.6-.8 8.4.8 11.4 1-1.8 2.4-2.8 4.2-3.2-1.2 2.8-1.6 5.3-1.4 8.3z', { wash: c })],
  loot_mane: (c) => [P('M4 4h15c1 3-1 5 0 8s-1 5 0 8H6c1-3-1-5 0-8s-1-5-2-8z', { wash: c }), P('M8.5 6c1 2-.5 4 .5 6s-.5 4 .5 6M13.5 6c1 2-.5 4 .5 6s-.5 4 .5 6', NO)],
  loot_ink: (c) => [P('M8 13h8v6a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z', { line: 'none', wash: c }), P('M8 9h8v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2zM10 9V6h4v3M9.5 6h5', NO),
    P('M18.5 2.5c1 1.5 1.5 2.3 1.5 3a1.5 1.5 0 0 1-3 0c0-.7.5-1.5 1.5-3z', { wash: c })],
  loot_nib: (c) => PenTool.map(([t, a]) => [t, { ...a, wash: c }]),
  // 모래바람 사막
  loot_foxear: (c) => [P('M5 20.5C2 13 6 5.5 19.5 2.5c2 9.5-1.5 17-7 19-1.6-1.4-2.6-1.4-3.8.2-1.2-1.4-2.4-1.8-3.7-1.2z', { wash: c }), P('M8.6 17.4c-1-4.6 1.6-8.8 7.6-11.2.6 5.4-1.2 9.6-4.4 11.6-1-.8-2.2-.8-3.2-.4z', { line: 'none', wash: '#f0a894' })],
  loot_sting: (c) => [C(6, 16.8, 4, { wash: c }), C(12.2, 11, 3.6, { wash: c }), P('M12.6 7.4C15 3 19.5 3.2 20.4 6.6c.7 2.8-.2 6-2.2 9.4 0-4-.6-6.4-2.6-6.6z', { wash: '#cfd5de' })],
  loot_cactus: (c) => [P('M10.2 12V5l1.8-3.2L13.8 5v7z', { wash: GOLD }), P('M5.6 14 2.4 8.4l.2-3.6 3 2L9.4 13z', { wash: '#ff7a68' }), P('M18.4 14l3.2-5.6-.2-3.6-3 2L14.6 13z', { wash: '#5aa9e0' }), P('M2.5 17.5c0-3.6 4-6 9.5-6s9.5 2.4 9.5 6-4 4.5-9.5 4.5-9.5-.9-9.5-4.5z', { wash: c }), P('M8 12.4c-1.6 3-1.6 6 0 8.8M16 12.4c1.6 3 1.6 6 0 8.8', NO)],
  loot_droplet: (c) => [P('M9.5 2.5c3.8 4.8 6 7.8 6 11.2a6.2 6.2 0 0 1-12.4 0c0-3.4 2.4-6.4 6.4-11.2z', { wash: c }), P('M18.8 12.8c1.8 2.4 2.8 3.8 2.8 5.4a2.8 2.8 0 0 1-5.6 0c0-1.6 1-3 2.8-5.4z', { wash: c }), P('M6.4 14.2c.2 1.6 1.2 2.7 2.6 3', NO)],
  loot_frill: () => [P('M12 19 2.2 15.5 2 8.5z', { wash: '#f0604c' }), P('M12 19 2 8.5 7.8 3z', { wash: '#f7a63e' }), P('M12 19 7.8 3h8.4z', { wash: '#f7d74a' }), P('M12 19 16.2 3 22 8.5z', { wash: '#7cc66a' }), P('M12 19 22 8.5l-.2 7z', { wash: '#5aa9e0' }), C(12, 19.4, 2.6, { wash: '#dd9550' })],
  loot_sandpaper: (c) => [P('M9.5 6V4.5L16 1.5l6 3v7.5l-6 3V9.5z', { wash: '#e3ae80' }), P('M2.5 9.8 9.2 6.2l6.8 3.6v7.6L9.2 21l-6.7-3.6z', { wash: c }), P('M9.2 10.6v.1M6.4 13.4v.1M12 13.4v.1M9.2 16.4v.1', NO)],
  loot_vulture: (c) => [P('M20.5 2.5C13 3 6.5 8 5.5 17.5l1.8 1C16 17.5 21 11.5 20.5 2.5z', { wash: '#9a7a5e' }), P('M20.5 2.5c-4 .3-7.6 1.8-10.3 4.6l6.2 7.4c3-3.2 4.4-7.3 4.1-12z', { wash: c }), P('M2.5 21.5 15 8.5', NO)],
  loot_goathorn: (c) => [P('M2 17.5a10 10 0 0 1 20 0h-5.2a4.8 4.8 0 0 0-9.6 0z', { wash: c }), P('M12 7.6v2.6M5.2 10.6l1.9 1.7M18.8 10.6l-1.9 1.7M2 17.5h20', NO)],
  loot_tapelink: (c) => [P('M8 14.5h14v7H8z', { wash: '#ffe08a' }), P('M13 21.5v-3M17.5 21.5v-3', NO), C(9.5, 10, 7.8, { wash: c }), C(9.5, 10, 3, { wash: '#e5484a' })],
  // 시간의 모래: 뚜껑 닫힌 둥근 병에 담긴 금빛 모래 (모래시계는 꼭대기가 좁아 뭉치므로 병으로)
  loot_sphinxnose: (c) => [P('M3 8.5C4 4.5 8 4.6 9.5 4.6L12 6.6l2-2.2c3 0 6.2.3 7 4.1.6 3.5-4.5 9-9 10-4.5-1-9.6-6.5-9-10z', { wash: c }), P('M7 9.6c.6 1.8 2 2.4 3.3 1.9M17 9.6c-.6 1.8-2 2.4-3.3 1.9', NO), P('M12 18.5V22', NO)],
  loot_goldbeard: (c) => [P('M6.4 7C3.2 5.6 2.6 2.6 4.6 2M17.6 7c3.2-1.4 3.8-4.4 1.8-5', NO), P('M6 5.6h12l-1.4 10.2c-.4 3-1.6 5.6-4.4 6.4-.9.2-1.6-.6-1.2-1.4.5-1-3.2-1.6-3.6-5z', { wash: c }), P('M6.6 9.8h10.8l-.5 3.8H7.1z', { wash: '#3f7fb8' }), P('M7.4 17.2h8.6', NO)],
  loot_timesand: (c) => [P('M8 2h8v4.4H8z', { wash: '#a5673c' }), P('M9 6.4h6c.2 1.8 6.6 3.6 6.6 9.2 0 4-3.2 6.4-6.4 6.4H8.8c-3.2 0-6.4-2.4-6.4-6.4 0-5.6 6.4-7.4 6.6-9.2z', { wash: '#e4f4fb' }), P('M2.6 14.6c3.2-2.6 5.6 1.6 9.4 0s6.2-2.4 9.4 0c.6 4.6-2.6 7.4-6.2 7.4H8.8c-3.6 0-6.8-2.8-6.2-7.4z', { wash: c })],
  loot_lens: () => [P('M12.8 14.8 15.4 12.2 22 18.6 18.8 21.8z', { wash: '#3f9d8c' }), C(9.4, 9.2, 7.6, { wash: GOLD }), C(9.4, 9.2, 4.9, { wash: '#bfeaff' }), P('M6.8 8.6c.4-1.2 1.2-1.9 2.4-2.1', NO)],
  loot_scarab: (c) => [P('M4.2 11.5h15.6c.4 6-3.2 10.3-7.8 10.3S3.8 17.5 4.2 11.5z', { wash: c }), P('M4.4 11.2C4.8 6 8 2.6 12 2.6S19.2 6 19.6 11.2z', { wash: GOLD }), P('M12 11.5v10.2M8.4 7.4v.1M15.6 7.4v.1', NO)],
  loot_statue: (c) => [P('M5 21.5 3.2 13l3-10.8L10.6 9h5.6l5 6.2-3.2 6.3z', { wash: c }), P('M4 17h16.2l-2 4.5H5z', { wash: GOLD }), P('M10.6 12.8h3', NO)],
  // 눈꽃 설산
  loot_tapewheel: (c) => [P('M2.5 12a8.5 8.5 0 0 1 8.5-8.5h5l5.5 4.5v8a5 5 0 0 1-5 5h-5.5A8.5 8.5 0 0 1 2.5 12z', { wash: c }), C(10.5, 12, 4.6, { wash: W_ }), C(10.5, 12, 1.4, { wash: c }), P('M17.5 19.5l3.5 2', NO)],
  loot_slipper: (c) => [P('M3.5 15c0-5 3.5-9 8.5-9s8.5 3 8.5 7.5v3.5h-17z', { wash: W_ }), P('M3.5 15c3-3.5 8-4 11-1.5', NO), P('M14.5 13.5c1.5-3 3.5-4.5 5.5-4.5', { wash: 'none' }), P('M3.5 17h17v2.5h-17z', { wash: c })],
  loot_magnet: (c) => [P('M4 3h5.5v9a2.5 2.5 0 0 0 5 0V3H20v9a8 8 0 0 1-16 0z', { wash: c }), P('M4 3h5.5v4.5H4z', { wash: W_ }), P('M14.5 3H20v4.5h-5.5z', { wash: W_ })],
  loot_hotstone: (c) => [P('M3 17c0-3.5 4-6 9-6s9 2.5 9 6-4 5-9 5-9-1.5-9-5z', { wash: c }), P('M8 8c-1.5-1.5 1.5-3 0-5M12.5 8c-1.5-1.5 1.5-3 0-5M17 8c-1.5-1.5 1.5-3 0-5', NO)],
  loot_yakhair: (c) => [P('M7 3.5h10v4H7z', { wash: '#8a6238' }), P('M7.5 7.5C6 12 5.5 16 6 20.5M10.5 7.5c-.8 4.5-.8 8.5-.3 13M13.5 7.5c.8 4.5.8 8.5.3 13M16.5 7.5c1.5 4.5 2 8.5 1.5 13', NO), P('M7 7.5h10l1.5 13h-13z', { line: 'none', wash: c })],
  loot_pawfur: (c) => [C(12, 15.5, 4.5, { wash: W_ }), C(6, 10, 2.4, { wash: W_ }), C(10, 6.5, 2.4, { wash: c }), C(14.5, 6.5, 2.4, { wash: W_ }), C(18.5, 10, 2.4, { wash: c })],
  loot_foldwing: (c) => [P('M3 19 12 4l9 15z', { wash: W_ }), P('M12 4v15', NO), P('M12 19 7.5 11.5 3 19z', { line: 'none', wash: c }), P('M12 19l4.5-7.5', NO)],
  loot_eversnow: (c) => [C(12, 13, 8, { wash: W_ }), P('M7 12c1.5-3 4-4.5 7-4', NO), P('M12 9v8M8.5 11l7 4M15.5 11l-7 4', { wash: 'none' }), C(17.5, 6, 1.6, { wash: c })],
  loot_cranefeather: (c) => [P('M5 21C4 12 9 4 19 2.5c1.5 9-4 16-14 18.5z', { wash: W_ }), P('M19 2.5c1.5 5-.5 9.5-4 13l-4-6.5c2-3 4.5-5.5 8-6.5z', { line: 'none', wash: c }), P('M5 21c3-6 7-11.5 12-16', NO), P('M3 22.5l2-1.5', NO)],
  loot_chalk: (c) => [P('M3 14.5 14.5 3l6.5 6.5L9.5 21z', { wash: c }), P('M14.5 3l6.5 6.5', NO), P('M2.5 21.5h5M4.5 18.5l-1.5 1', NO), P('M15.5 16.5l5.5 5-3-6.5z', { wash: W_ })],
  loot_yarn: (c) => [C(11, 11.5, 8.5, { wash: c }), P('M4 8c4 1 9 4.5 13 10M3 13c4 .5 7 3 9.5 7M8.5 3.5c4 2 8 6 10 11', NO), P('M17.5 17.5c2 2.5 3.5 1 4-1.5', NO)],
  loot_thermo: (c) => [P('M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0z', { wash: W_ }), C(12, 18, 3, { line: 'none', wash: c }), P('M10.8 16V9.5h2.4V16z', { line: 'none', wash: c }), P('M17 6h3M17 10h3', NO)],
  loot_kitetail: (c) => [P('M12 2.5 18 9l-6 6.5L6 9z', { wash: W_ }), P('M12 2.5v13M6 9h12', NO), P('M12 15.5c-2.5 1.5-2.5 3 0 4s2.5 2 0 3', NO), P('M9 17.5h4v2H9z', { wash: c })],
  loot_warmpebble: (c) => [P('M5 15.5c0-3.5 3-6 7-6s7 2.5 7 6-3 5-7 5-7-1.5-7-5z', { wash: c }), P('M8.5 7c-1-1.2 1-2 0-3.5M12 7c-1-1.2 1-2 0-3.5M15.5 7c-1-1.2 1-2 0-3.5', NO), P('M9 14.5c1-1 2.5-1.5 4-1', NO)],
  loot_mammothfur: (c) => [P('M4 13c0-5 3.5-9 8-9s8 4 8 9c0 4-3.5 7-8 7s-8-3-8-7z', { wash: c }), P('M8 10.5c1 1.5 1 3 0 4.5M12 9c1 2 1 4.5 0 6.5M16 10.5c1 1.5 1 3 0 4.5', NO), P('M17.5 3.5v5M15.3 4.7l4.4 2.6M19.7 4.7l-4.4 2.6', NO)],
  loot_tuskshard: (c) => [P('M9.5 12.5 4 21.5l9.5-5z', { wash: '#d5dbe2' }), C(14.5, 9, 6, { wash: c }), P('M11.5 7.5c1.5-2 4-2.5 6-1', NO), P('M7 17l2 1.5M9 14.5l2 1.5', NO)],
  loot_chimebar: (c) => [P('M3 5.5h18', NO), P('M5 5.5h4v14l-2 2.5-2-2.5z', { wash: '#e8554d' }), P('M10 5.5h4v10l-2 2.5-2-2.5z', { wash: '#f2d24a' }), P('M15 5.5h4v6.5l-2 2.5-2-2.5z', { wash: c })],
  loot_wrap: (c) => [P('M12 8.5h9.8v13l-3-1.8-3 1.8-3.8-1.6z', { wash: c }), P('M2.2 8.5c0-3.4 3-5.8 6.8-5.8h7c3.2 0 5.8 2.4 5.8 5.8v4H9c-3.8 0-6.8-.8-6.8-4z', { wash: '#fffaf0' }), C(8.6, 8.2, 2.7, { wash: '#b98a5c' })],
  loot_needle: (c) => [C(12, 12, 9.8, { wash: '#f4dc9a' }), P('M18.6 5.4 14.8 14 10 9.2z', { wash: c }), P('M5.4 18.6 9.2 10 14 14.8z', { wash: W_ })],
  // 왕두꺼비 혹: 울퉁불퉁한 혹 덩어리 위에 작은 혹 셋 (이마의 금빛 혹 왕관처럼 가운데가 높음)
  // 왕두꺼비 혹: 울퉁불퉁 둥근 혹 덩어리에 큼직한 금빛 혹 둘 (작은 혹은 선이 뭉쳐 까매져서 크게)
  loot_wart: (c) => [P('M2 17.5c0-3.8 2-6.4 4.6-7.2C7 6.4 9.3 3.5 12 3.5s5 2.9 5.4 6.8c2.6.8 4.6 3.4 4.6 7.2 0 2.3-1.5 3.8-3.8 3.8H5.8C3.5 21.3 2 19.8 2 17.5z', { wash: c }),
    C(12, 9.8, 3, { wash: GOLD, line: 'none' }), C(7.4, 16.2, 2.8, { wash: GOLD, line: 'none' }), C(16.6, 16.2, 2.8, { wash: GOLD, line: 'none' })], // 혹은 선 없이 면만 (선이 있으면 둥근 테가 뭉쳐 안경처럼 보였다)
};

// ── 아이템 id → 그림 ──
const by = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
const FL = by(FLOWER_ITEMS), MU = by(MUSHROOMS), SD = by(SEEDS), FO = by(FOSSILS), FI = by(FISH_ALL), ST = by(STONES), WO = by(WOODS), BU = by(BUGS_ALL), RE = by(RELICS), PO = by(POTIONS), LO = by(LOOT);
function draw(id) {
  let x;
  if (FRUIT_NAMES[id]) return FOOD[id]?.(); // 과일 (가방 칸 · 창고)
  if ((x = FL[id])) return (FLOWER[x.species] ?? FLOWER.rose)(tint(x.color));
  if ((x = SD[id])) return packet(x.species, tint(x.color));
  if ((x = MU[id])) return MUSH[id]?.(tint(x.color));
  if ((x = FI[id])) { const [b, m] = FISH_LOOK[id] ?? ['slim', 'none']; return [...BODY[b](tint(x.color)), ...MARK[m]()]; }
  if (id === 'fogbeetle') return [...BUG.goldbeetle('#7d7a94', '#a8d4e6'), P('M19.5 1.5c1.8 2.2 2.5 3.2 2.5 4.4a2.5 2.5 0 0 1-5 0c0-1.2.7-2.2 2.5-4.4z', { wash: SKY })]; // 등에 안개 물방울을 모은다
  if ((x = BU[id])) return (BUG[x.model] ?? BUG.goldbeetle)(tint(x.color), tint(x.color2 ?? x.color, .25), TAIL.has(id));
  if ((x = ST[id])) return STONE[id]?.(tint(x.color));
  if ((x = WO[id])) return x.shape === 'branch' ? BRANCH() : LOG(tint(x.bark, .3), tint(x.inner, .1), WOOD_LOOK[id]);
  if ((x = FO[id])) return FOSSIL[id]?.(tint(x.color));
  if ((x = RE[id])) return RELIC[id]?.(tint(x.color));
  if ((x = PO[id])) return POTION[id]?.(tint(x.color, .1));
  if ((x = RUNES.find((r) => r.id === id))) return RUNE[x.el](tint(x.color, 0));
  if ((x = LO[id])) return (LOOT_DRAW[id] ?? ((c) => emojiNode(x.icon)?.map(([t, a]) => [t, { ...a, wash: a.wash ?? c }])))(tint(x.color));
}
const cache = new Map();
export function itemSvg(id) {
  if (!cache.has(id)) { const node = draw(id); cache.set(id, node ? svg(node, id, undefined) : undefined); }
  return cache.get(id);
}

// ── 속성 룬 (마법탑) · 속성 표시 ── 속성 색 마름모 판에 하얀 상징 (2026-12-31 사용자가 준 그림을 따름)
// 상징은 선 없이 하얀 면만: 선을 넣으면 작은 칸에서 까맣게 뭉친다 · 속 무늬는 판보다 조금 진한 색
const WH = { line: 'none', wash: '#ffffff' };
const IN = (c) => ({ line: 'none', wash: dark(c, .2) });
const ring = (r, cw) => `M${12 - r} 12a${r} ${r} 0 1 ${cw} ${2 * r} 0a${r} ${r} 0 1 ${cw} ${-2 * r} 0z`;
const turn = (x, y, t) => `${f(12 + x * Math.cos(t) - y * Math.sin(t))} ${f(12 + x * Math.sin(t) + y * Math.cos(t))}`;
const RUNE_SIGN = {
  neutral: () => [P(ring(5.6, 1) + ring(3.7, 0) + ring(2, 1), WH)], // 과녁 고리
  fire: (c) => [P('M12.600 4.800c.4 2.900 4.400 4.700 4.400 8.700a5 5 0 0 1-10 0c0-2.100 1-3.300 2-4.500.4 1 .9 1.500 1.600 1.800-.3-2.300.3-4.500 2-6z', WH), P('M12.200 12.300c1.700 1.300 2.300 2.300 2.300 3.500a2.400 2.400 0 0 1-4.800 0c0-1.200.9-2.200 2.500-3.500z', IN(c))],
  water: (c) => [P('M12 4.600c2.900 3.500 4.900 6 4.900 8.800a4.900 4.900 0 0 1-9.800 0c0-2.800 2-5.300 4.900-8.800z', WH), P('M9 13.300c.2 2 1.400 3.200 3.300 3.300l-.1-1.400c-1-.1-1.700-.8-1.800-1.900z', IN(c))],
  grass: (c) => [P('M18.400 5.900c1.200 7.600-1.700 12.300-7.800 12.200-.8 0-1.500-.2-2.200-.5L7.200 19 5.700 17.700l1.500-1.700C5 10.300 9.900 5.900 18.400 5.900z', WH), P('M7.500 17.500 15.300 8.500 9 18z', IN(c))],
  ground: () => [P('M5.300 16.500 7 11.300h2.200l1.300 5.200z', WH), P('M9.900 11 10.900 7.300h4.200L18.700 16.500h-7.300z', WH)], // 넓적한 바위 둘
  electric: () => [P('M14.900 4.300 6.800 13h4L9.300 19.700l8-9.300h-4.300z', WH)],
  ice: () => [P(Array.from({ length: 6 }, (_, i) => { // 여섯 갈래 눈꽃: 갈래마다 넓은 끝
    const t = (i * Math.PI) / 3, p = (x, y) => turn(x, y, t);
    return `M${p(-.75, -.6)}L${p(-.75, -2.300)}L${p(-2.200, -3.600)}L${p(-1.500, -4.500)}L${p(-.75, -3.900)}L${p(0, -6.200)}L${p(.75, -3.900)}L${p(1.500, -4.500)}L${p(2.200, -3.600)}L${p(.75, -2.300)}L${p(.75, -.6)}z`;
  }).join('') + ring(1.300, 1), WH)],
  dragon: (c) => [P('M4.400 12.600C6.400 11.600 7.300 10.300 8.300 8.900 9.300 7.500 10.500 6.800 11.900 6.600 12.200 5.500 12.900 4.700 14 4.200 13.800 5.300 14 6.200 14.500 6.900 17 7.700 18.700 9.600 19.400 11.900L17.400 11.600C18 13.300 17.700 15 16.700 16.500L15.400 15.100C15.400 17.200 14.500 18.700 12.500 19.700 12.700 17.700 12.100 16.200 10.700 15.300 9.300 15.500 8.100 15.900 7 16.600L6.300 15.200 8.800 14H5z', WH), P('M9.600 10.700 13 9.500 12 12z', { line: 'none', wash: dark(c, .3) })], // 뿔 달린 용 머리 (왼쪽을 본다)
  dark: () => [0, Math.PI].map((t) => P(`M${turn(-1, -.6, t)}C${turn(-1.800, -4, t)} ${turn(3.600, -4.800, t)} ${turn(5.700, .9, t)}C${turn(6, -4.600, t)} ${turn(-.6, -7.800, t)} ${turn(-3.600, -4.600, t)}C${turn(-5.600, -2.400, t)} ${turn(-3.400, .9, t)} ${turn(-1, -.6, t)}z`, WH)), // 소용돌이 두 가닥
  light: () => { // 햇살 여덟 갈래 해: 판이 밝아 상징을 하얀색 대신 금빛으로 (두 번 칠해 또렷하게)
    const ray = Array.from({ length: 8 }, (_, i) => { const t = (i * Math.PI) / 4; return `M${turn(4.340, -1.200, t)}L${turn(i % 2 ? 6.300 : 7.600, 0, t)}L${turn(4.340, 1.200, t)}z`; }).join('');
    return ['#f59a1c', '#f3951a'].map((wash) => P(`${ring(3.400, 1)}${ray}`, { line: 'none', wash }));
  },
};
const RUNE = Object.fromEntries(Object.entries(RUNE_SIGN).map(([el, sign]) => [el, (c) => {
  const s = sign(c), white = s.filter(([, a]) => a.wash === WH.wash), k = dark(c, .08);
  // 판과 상징을 두 번씩 칠해 또렷하게 (한 번이면 색연필 결 사이로 비쳐 작은 칸에서 흐리다)
  return [P('M12 .800 23.200 12 12 23.200.800 12z', { wash: c }), P('M12 3 21 12 12 21 3 12z', { line: 'none', wash: k }), ...white, ...white.map(([t, a]) => [t, { ...a, wash: '#fffffe' }]), ...s.filter((x) => !white.includes(x))];
}]));
// ── 가구 · 집 부품 (하나하나 따로 그림 · w: 고른 나무 색, 나무를 안 쓰는 것은 제 색) ──
const SOIL = '#d2ad7e';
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
  roof_grass: () => [P('M1.5 16 12 3.5 22.5 16l-2.6 3.2-2.6-3.2-2.7 3.2L12 16l-2.6 3.2L6.7 16l-2.6 3.2z', { wash: '#ecd57e' }), P('M12 11V8.4M8.6 12.6l.8-2M15.4 12.6l-.8-2', NO)],
  window: (w) => [P('M3 3h18v18H3z', { wash: w }), P('M6.6 6.6h10.8v10.8H6.6z', { line: 'none', wash: '#8fd0f8' }), P('M12 6.6v10.8M6.6 12h10.8', NO)],
  roof_log: (w) => [P('M1.5 19.5 12 4l10.5 15.5z', { wash: w }), P('M7.6 13h8.8', NO)],
  trim: () => [P('M2 7h20v10H2z', { wash: GREY }), P('M8.6 7v10M15.4 7v10', NO)],
  fence: () => [P('M3.5 21V7.5l2-3 2 3V21zM10 21V7.5l2-3 2 3V21zM16.5 21V7.5l2-3 2 3V21z', { wash: WOOD }), P('M7.5 10.5H10M14 10.5h2.5M7.5 16H10M14 16h2.5', NO)],
  flowerbox: () => [P('M3 13h18l-2 7H5z', { wash: WOOD }), FLOWERET(8, 7.5, 2.6, PINK), FLOWERET(16, 7.5, 2.6, GOLD), P('M8 10.6V13M16 10.6V13M12 13v-2c0-1.5.8-2.5 2-3', NO)],
  mailbox: () => [P('M4 13V9a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v4z', { wash: CORAL }), P('M12 13v8M8 21h8M7.5 9h4', NO), P('M17 9V5.5h2.5V7H17', { wash: GOLD })],
  nameplate: (w) => [P('M2.5 4.5h19v10.5h-19z', { wash: w }), P('M7.5 15v6.5M16.5 15v6.5M7.5 9.8h9', NO)],
  logwall: (w) => [0, 5.2, 10.4].map((y) => P(`M5 ${4 + y}h14a2.4 2.4 0 0 1 0 4.8H5a2.4 2.4 0 0 1 0-4.8z`, { wash: w })).concat([dot(5, 6.4), dot(5, 11.6), dot(5, 16.8)]),
  olddoor: (w) => [P('M4.5 21V9.5a7.5 7.5 0 0 1 15 0V21', { wash: w }), P('M12 2.5V21M2.5 21h19', NO), dot(15.8, 13)],
  // 가구
  chair: (w) => [P('M7 3h10v8H7z', { wash: w }), P('M5 11h14v3.5H5z', { wash: w }), P('M6.5 14.5V21M17.5 14.5V21M10 6h4', NO)],
  box: (w) => [P('M4 8h16v13H4z', { wash: w }), P('M2.5 3h19v5h-19z', { wash: tint(w, .3) }), P('M4 14.5h16', NO)],
  desk: (w) => [P('M2 6h20v5H2z', { wash: w }), P('M12.5 11h7.5v6.5h-7.5z', { wash: tint(w, .3) }), P('M4 11v10.5M20 11v10.5', NO)],
  pot: () => [P('M7 13h10l-1.5 8h-7z', { wash: CORAL }), P('M12 13c-1-4-4-6.5-7.5-6.5 0 3.5 3 6.5 7.5 6.5z', { wash: LEAF }), P('M12 13c1-5 4-8 7.5-8.5 0 4-3 7.5-7.5 8.5z', { wash: LEAF }), P('M6.5 15.5h11', NO)],
  basket: () => [C(8.6, 8.4, 3, { line: 'none', wash: '#ef6a5a' }), C(15, 8.2, 3, { line: 'none', wash: '#ffc83e' }), P('M2.5 11.5h19L19 21H5z', { wash: WOOD }), P('M4.5 11.5a7.5 8.5 0 0 1 15 0', NO), P('M7 13.6h2.2v5.6H7zM11 13.6h2.2v5.6H11zM15 13.6h2.2v5.6H15z', { line: 'none', wash: dark(WOOD) })],
  bed: (w) => [P('M2 12.5h20v6H2z', { wash: W_ }), P('M10 12.8h12v5.6H10z', { line: 'none', wash: '#ff9db5' }), P('M4.6 12.5v-1.7a2 2 0 0 1 2-2h2.8a2 2 0 0 1 2 2v1.7z', { wash: SKY }), P('M2 4.5v17M22 12.5v9', NO), P('M.9 4.5h2.2v8H.9z', { line: 'none', wash: w })],
  cushion: () => [P('M3.5 12c0-4.6 3.8-7.4 8.5-7.4s8.5 2.8 8.5 7.4-3.8 7.4-8.5 7.4-8.5-2.8-8.5-7.4z', { wash: GOLD }), dot(12, 12), P('M8 9.5 9.5 11M16 9.5 14.5 11M8 14.5 9.5 13M16 14.5 14.5 13', NO)],
  hearth: () => [P('M2 3.5h20v5H2z', { wash: WOOD }), P('M3.5 8.5h17V21h-17z', { wash: GREY }), P('M7.6 21v-4.4a4.4 4.4 0 0 1 8.8 0V21', { wash: '#6a5a4a' }), P('M12 20.5c-2.2 0-3-1.8-2-3.8.6.6 1.2.4 2-1.8 1.4 1.4 2.8 2.6 2.4 4-.3 1-1.2 1.6-2.4 1.6z', { line: 'none', wash: '#ff9a2e' })],
  fossilcase: (w) => [P('M3 4h18v12H3z', WINDOW_GLASS), P('M2 16h20v2H2z', { line: 'none', wash: w }), P('M4.5 16v5M19.5 16v5M8.5 10h7', NO), ...DOTS([[7.6, 8.8], [7.6, 11.2], [16.4, 8.8], [16.4, 11.2]], '#fff6e0', 1.7)],
  frame: (w) => [P('M2.5 3.5h19v17h-19z', { wash: w }), P('M6 7h12v10H6z', { line: 'none', wash: '#8fd0f8' }), P('M6 17v-2.4l4-4.4 3.2 3.4 1.8-1.8 3 3V17z', { line: 'none', wash: '#6fbf52' }), C(15.4, 9.2, 1.3, { line: 'none', wash: '#ffd23e' })],
  wardrobe: (w) => [P('M4 3h16v17H4z', { wash: w }), P('M12 3v17M6 20v1.5M18 20v1.5', NO), dot(10.3, 11.5), dot(13.7, 11.5)],
  bookshelf: (w) => [P('M3 2.5h18v19H3z', { wash: tint(w, .35) }), P('M3 12h18', NO), R(5.6, 4.6, 2.8, 6.2, { line: 'none', wash: '#5aa9e0' }), R(9.4, 5.6, 2.6, 5.2, { line: 'none', wash: '#ef6a5a' }), R(13, 4.6, 2.8, 6.2, { line: 'none', wash: '#6fbf52' }), R(5.6, 14.2, 2.8, 6, { line: 'none', wash: '#f0a030' }), R(12.4, 14.8, 2.6, 5.4, { line: 'none', wash: '#9a7ad8' }), R(16, 14.2, 2.6, 6, { line: 'none', wash: '#ef6a5a' })],
  bugbox: (w) => [P('M2.5 2.5h19v19h-19z', { wash: w }), R(5.8, 5.8, 12.4, 12.4, { line: 'none', wash: '#fffaf0' }), P('M12 11.5C10.6 6.6 6.2 5.8 6.2 9.2s3.2 4 5.8 2.3zM12 11.5c1.4-4.9 5.8-5.7 5.8-2.3s-3.2 4-5.8 2.3zM12 11.5c-3.2.4-5.2 2.4-4.2 4.8 1.8 1.6 4-.8 4.2-4.8zM12 11.5c3.2.4 5.2 2.4 4.2 4.8-1.8 1.6-4-.8-4.2-4.8z', { line: 'none', wash: '#8a62d0' }), P('M12 8.5v7', NO)],
  fishtank: () => [P('M2.5 8h19v12.5h-19z', { line: 'none', wash: SKY }), P('M2.5 4.5h19v16h-19z', NO), P('M5.6 14c2.2-4 6.8-4 9 0l3.4-3v6l-3.4-3c-2.2 4-6.8 4-9 0z', { wash: ORANGE })],
  lamp: () => [P('M7 3.5h10l2.5 7.5h-15z', { wash: GOLD }), P('M12 11v8.5M8 21h8', NO), P('M2.5 9l1.8.5M21.5 9l-1.8.5M3.5 4l1.5 1M20.5 4 19 5', NO)],
  rocker: (w) => [P('M6 3.5h3.5l1.2 9.5H7.2z', { wash: w }), P('M7 13h11.5v2.8H7z', { wash: w }), P('M9 15.8l-1 3.5M16.5 15.8l1 3.5', NO), P('M3 18c4.5 3.5 14 3.5 18.5-.5', NO)],
  partition: (w) => [P('M2 5l6.5 2v14L2 19zM8.5 7 15.5 5v14l-7 2zM15.5 5l6.5 2v14l-6.5-2z', { wash: w })],
  partshort: (w) => [P('M7.5 3.5h9v15h-9z', { wash: w }), P('M6 21h4.5M13.5 21H18M9.5 18.5V21M14.5 18.5V21M7.5 8h9', NO)],
  teddy: () => emojiNode('🧸').map(([tg, a]) => [tg, { ...a, wash: PEACH }]),
  bearrug: () => [P('M4 9c0-2 2-3 4-2 1-2 7-2 8 0 2-1 4 0 4 2s-1 2-1 3 1 2 1 4-2 3-4 2c-1 2-7 2-8 0-2 1-4 0-4-2s1-3 1-4-1-1-1-3z', { wash: WOOD }),
    C(12, 12, 3.2, { wash: tint(WOOD, .4) }), dot(10.8, 11.3), dot(13.2, 11.3), P('M11.4 13.2h1.2', NO)],
  logstool: (w) => [P('M5 9v9c0 1.7 3.1 3 7 3s7-1.3 7-3V9', { wash: w }), E(12, 9, 7, 3, { wash: tint(w, .4) }), E(12, 9, 2.8, 1.1, NO), P('M8 13.5v3M15.5 14v3', NO)],
  roundtable: (w) => [P('M2 9c0-1.7 4.5-3 10-3s10 1.3 10 3-4.5 3-10 3S2 10.7 2 9z', { wash: w }), P('M12 12v8M7.5 21h9', NO), P('M10 6.6c0-1.6.8-2.6 2-2.6s2 1 2 2.6', { wash: W_ })],
  wallshelf: (w) => [P('M2 13.5h20v4.2H2z', { wash: w }), P('M6 17.7v3.8M18 17.7v3.8', NO), P('M3.5 5h6.5v8.5H3.5z', { wash: SKY }), P('M13 8.5h7.6l-1.2 5h-5.2z', { wash: CORAL }), P('M16.8 8.5c-.2-3.8 1.6-6 5-6.5.2 3.8-1.5 6.2-5 6.5z', { wash: LEAF })],
  planter: (w) => [P('M2 13h20v7.5H2z', { wash: w }), P('M4.5 5l1.3 1.1 1.4-1.6 1.4 1.6L9.9 5v3a2.7 2.7 0 0 1-5.4 0z', { wash: PINK }), P('M14.1 5l1.3 1.1 1.4-1.6 1.4 1.6 1.3-1.1v3a2.7 2.7 0 0 1-5.4 0z', { wash: CORAL }),
    P('M7.2 10.7V13M16.8 10.7V13M12 13V9.5', NO)],
  drawers: (w) => [P('M4 3.5h16v17H4z', { wash: w }), P('M4 9.2h16M4 14.8h16', NO), P('M10.3 6.3h3.4M10.3 12h3.4M10.3 17.6h3.4', NO)],
  easel: () => [P('M12 2v3M6.5 21 10 13M17.5 21 14 13', NO), P('M4.5 4.5h15v9h-15z', { wash: W_ }), C(9, 9, 1.6, { line: 'none', wash: PINK }), C(13.5, 8, 1.6, { line: 'none', wash: SKY }), P('M7 11.5c2-2 4-.5 5.5-1.5s3-1.5 4.5-.5', NO)],
  rug: () => [P('M1.5 12c0-4.6 4.6-7.8 10.5-7.8s10.5 3.2 10.5 7.8-4.6 7.8-10.5 7.8S1.5 16.6 1.5 12z', { wash: CORAL }), E(12, 12, 7, 4.8, { line: 'none', wash: '#ffdf80' }), E(12, 12, 3.8, 2.5, { line: 'none', wash: '#5aa9e0' })],
  fruittree: () => [C(12, 8, 5.8, { wash: LEAF }), C(9.5, 7, 1.2, { line: 'none', wash: CORAL }), C(14.5, 9.5, 1.2, { line: 'none', wash: CORAL }), P('M12 13.8V16', NO), P('M8 16h8l-1 5H9z', { wash: CORAL })],
  bugjar: () => [C(12, 14, 3.8, { line: 'none', wash: '#f6ef86' }), P('M7 7.5h10V19a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z', NO), P('M6 4h12v3.5H6z', { wash: WOOD }), dot(10.5, 13), dot(13.5, 15.5), dot(12, 11)],
  clock: (w) => [P('M5.5 2h13v20h-13z', { wash: w }), C(12, 7.6, 3.4, { line: 'none', wash: W_ }), P('M12 5.6v2.2l1.6 1M5.5 12.6h13', NO), C(12, 17.2, 2, { line: 'none', wash: '#ffc83e' })],
  sofa: () => [P('M4 11V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4', { wash: PEACH }), P('M2 11a2 2 0 0 1 4 0v3h12v-3a2 2 0 0 1 4 0v6H2z', { wash: PEACH }), P('M4 17v2.5M20 17v2.5M12 5v9', NO)],
  winframe: (w) => [P('M3 3h18v14.5H3z', { wash: w }), R(6, 6, 12, 8.8, { line: 'none', wash: '#8fd0f8' }), P('M12 3v14.5M1.8 20h20.4', NO)],
  winround: (w) => [C(12, 12, 9.6, { wash: w }), C(12, 12, 6.6, { line: 'none', wash: '#8fd0f8' }), P('M12 5.4v13.2M5.4 12h13.2', NO)],
  wincurtain: () => [P('M3 4h18v16.5H3z', WINDOW_GLASS), P('M3 4h6.5c0 6-1.5 11.5-4 16.5H3zM21 4h-6.5c0 6 1.5 11.5 4 16.5H21z', { wash: PINK }), P('M1.5 4h21', NO)],
  snowframe: () => [P('M2.5 2.5h19v19h-19z', { wash: WOOD }), R(5.8, 5.8, 12.4, 12.4, { line: 'none', wash: '#8fd0f8' }), C(12, 15, 3.3, { wash: W_ }), C(12, 9.2, 2.5, { wash: W_ })],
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
  yfence: (w) => [P('M1.5 5.5h21v5.2h-21zM1.5 13.2h21v5.2h-21z', { wash: w }), P('M5.5 5.5v-3M18.5 5.5v-3M5.5 18.4v3.4M18.5 18.4v3.4M5.5 10.7v2.5M18.5 10.7v2.5', NO)],
  ystep: () => [E(7, 16.5, 4.2, 3, { wash: GREY }), E(16.5, 17.5, 3.6, 2.6, { wash: GREY }), E(13, 7.5, 4.2, 3, { wash: GREY })],
  ywood: () => [C(7, 16.5, 3.4, { wash: WOOD }), C(14, 16.5, 3.4, { wash: WOOD }), C(10.5, 10.5, 3.4, { wash: WOOD }), dot(7, 16.5), dot(14, 16.5), dot(10.5, 10.5), P('M17.5 10.5 21 7', NO)],
  ygravel: () => [P('M2.5 12c0-4 4.2-7 9.5-7s9.5 3 9.5 7-4.2 7-9.5 7-9.5-3-9.5-7z', { wash: '#e6e0d4' }), ...[[7, 10], [10.5, 8.5], [14, 10], [17, 12], [8, 14], [12, 13], [15, 15.5], [10, 16.5]].map(([x, y]) => dot(x, y))],
  ydeck: (w) => [P('M3 3h18v18H3z', { wash: w }), P('M9 3v18M15 3v18', NO), dot(6, 6), dot(12, 18), dot(18, 6)],
  yflower: () => [P('M2 20c0-3.5 4.5-5.5 10-5.5s10 2 10 5.5z', { wash: SOIL }), FLOWERET(6.5, 9.5, 2.5, PINK), FLOWERET(17.5, 9.5, 2.5, GOLD), FLOWERET(12, 6, 2.5, LILAC),
    P('M6.5 12.5v2.6M17.5 12.5v2.6M12 9v5.5', NO)],
  ypond: () => [P('M1.8 12.5c0-4.6 4-7.8 10.2-7.8s10.2 3.2 10.2 7.8S18.2 19.8 12 19.8 1.8 17.1 1.8 12.5z', { wash: SKY }), P('M6 12.4c2.2-3.6 6.4-3.6 8.6 0l3-2.6v5.2l-3-2.6c-2.2 3.6-6.4 3.6-8.6 0z', { wash: ORANGE })],
  ybench: (w) => [P('M3 5h18v4.5H3z', { wash: w }), P('M2 12h20v3H2z', { wash: w }), P('M4.5 9.5V12M19.5 9.5V12M4.5 15v6M19.5 15v6', NO)],
  ygarden: () => [P('M2 11.5h20V21H2z', { wash: SOIL }), P('M2 16.2h20', NO), P('M7 11.5V7.5C4.6 7.5 3 6 2.8 3.5 5.4 3.5 7 5 7 7.5 7 5 8.6 3.5 11.2 3.5 11 6 9.4 7.5 7 7.5M17 11.5V7.5c-2.4 0-4-1.5-4.2-4 2.6 0 4.2 1.5 4.2 4 0-2.5 1.6-4 4.2-4-.2 2.5-1.8 4-4.2 4', { wash: '#8fd070' })],
  ytree: () => [P(fuzz(12, 9, 6, 7)[1].d, { wash: LEAF }), P('M10.5 15h3v6h-3z', { wash: WOOD }), P('M5 21h14', NO)],
  ylamp: () => [P('M6 4h12l-1.6 9.5H7.6z', { wash: ORANGE }), C(12, 8.8, 2, { line: 'none', wash: '#fff3a0' }), P('M12 13.5V21M7.5 21.2h9', NO)],
  ybigpond: () => [P('M2 12c0-5 4.5-8 10-8s10 3 10 8-4.5 8-10 8S2 17 2 12z', { wash: SKY }), P('M5.5 13a3.5 2.3 0 1 0 7 0 3.5 2.3 0 1 0-7 0z', { wash: LEAF }),
    P('M16 8.5c1.4 1.3 2 2.6 2 4s-.6 2-2 2.8c-1.4-.8-2-1.5-2-2.8s.6-2.7 2-4z', { wash: PINK })],
  // 벽지 · 바닥
  paper_cream: () => PAPER('#f7e6b0', [P('M8 12h6M8 15.5h6', NO)]),
  paper_stripe: () => PAPER(tint(LEAF, .5), [R(7.2, 9.2, 1.9, 10.5, { line: 'none', wash: '#6fbf52' }), R(11.2, 9.2, 1.9, 10, { line: 'none', wash: '#6fbf52' })]),
  paper_dot: () => PAPER(PINK, [[8, 11], [12, 11], [10, 14.5], [14, 14.5], [8, 18], [12, 18]].map(([x, y]) => dot(x, y))),
  paper_flower: () => PAPER(tint(LILAC, .3), [[8.5, 11.6], [13.5, 14], [8.5, 17]].map(([x, y]) => P(fuzz(x, y, 1.5, 5, 1.7)[1].d, { line: 'none', wash: '#8a62d0' }))),
  paper_panel: () => PAPER(WOOD, [R(8, 9.2, 1.5, 10.5, { line: 'none', wash: dark(WOOD) }), R(12.5, 9.2, 1.5, 9.5, { line: 'none', wash: dark(WOOD) })]),
  paper_star: () => PAPER('#8f9de0', [[8.6, 11.8], [13.5, 14], [8.8, 17.2]].map(([x, y]) => P(star(x, y, 2.3), { line: 'none', wash: '#fff3a0' }))),
  tile_check: () => TILE(W_, [P('M3 3h6v6H3zM15 3h6v6h-6zM9 9h6v6H9zM3 15h6v6H3zM15 15h6v6h-6z', { line: 'none', wash: '#9a9a9a' }), P('M9 3v18M15 3v18M3 9h18M3 15h18', NO)]),
  tile_stone: () => TILE(GREY, [P('M3 10.5l6.5 1 2.5-8.5M9.5 11.5 11 21M11 16l10-2M12 3l3 6.5 6 1', NO)]),
  tile_mint: () => TILE(MINT, [P('M12 3l9 9-9 9-9-9z', { wash: tint(MINT, .5) })]),
  tile_parquet: () => TILE(WOOD, [P('M3 11l4.5-4.5L12 11l4.5-4.5L21 11M3 18l4.5-4.5L12 18l4.5-4.5L21 18', NO)]),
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
const SLEEVES = (sleeve, body = sleeve) => [P('M7 5 1.8 8.5V19H7zM17 5l5.2 3.5V19H17z', { wash: sleeve }), P('M7 5h10v16H7z', { wash: body })]; // 긴소매 윗옷 바탕
const WAIST = (c, x, y, w) => R(x, y, w, 2, { line: 'none', wash: dark(c) }); // 허리띠 자리
const TOP = {
  tee: (c) => [P('M8 3h8l5 3.5-2.5 4L16 9v12H8V9l-2.5 1.5L3 6.5z', { wash: c }), P('M10 3a2 2 0 0 0 4 0', NO)],
  street: (c, a) => [P('M7.5 3h9l5.5 4-2 4.5-3-1.5V21h-10V10l-3 1.5-2-4.5z', { wash: c }), P('M7 16.5h10V21H7z', { line: 'none', wash: a }), P('M10 3a2 2 0 0 0 4 0', NO)],
  hoodie: (c, a) => [...SLEEVES(c), P('M7 6.5C5 .2 19 .2 17 6.5', { wash: a ?? c }), P('M9.4 6.2c0-3.4 5.2-3.4 5.2 0z', { line: 'none', wash: dark(c) }), P('M8.2 19.8v-3l1.8-2.6h4l1.8 2.6v3z', { line: 'none', wash: dark(c) })],
  track: (c, a) => [...SLEEVES(c), P('M3.6 9.5h1.7V18H3.6zM18.7 9.5h1.7V18h-1.7z', { line: 'none', wash: a }), P('M11.2 8h1.6v12h-1.6z', { line: 'none', wash: W_ }), P('M9 5.2 12 8.4l3-3.2', NO)],
  layered: (c, a) => [...SLEEVES(a, c), P('M7 5 1.8 8.5V12H7zM17 5l5.2 3.5V12H17z', { line: 'none', wash: c }), P('M1.8 12.5H7M17 12.5h5.2M10 5a2 2 0 0 0 4 0', NO)],
  sweat: (c) => [...SLEEVES(c), P('M7 17.5h10M10 5a2 2 0 0 0 4 0', NO)],
  shirt: (c) => [...SLEEVES(c), P('M8.5 5 12 9.5 15.5 5z', { wash: W_ }), dot(12, 13), dot(12, 17)],
  dress: (c, a) => [P('M9 3h6l1 5 4 13H4L8 8z', { wash: c }), P('M8 8h8', NO), P('M10 3l2 2.2L14 3', { wash: a ?? W_ })],
  raincoat: (c) => [P('M7.5 6.5c0-2.6 2-4.3 4.5-4.3s4.5 1.7 4.5 4.3l4.5 3v10h-3V22H6v-2.5H3v-10z', { wash: c }), P('M7.5 6.8h9', NO), dot(12, 10.8), dot(12, 14.5), dot(12, 18.2)],
};
const TOP_PAT = {
  stripe: (a) => [P('M8 10.5h8v1.6H8zM8 14.5h8v1.6H8zM8 18.5h8v1.6H8z', { line: 'none', wash: a })],
  line: (a) => [P('M8.2 9h1.4v12H8.2zM14.4 9h1.4v12h-1.4z', { line: 'none', wash: a })],
  floral: (a) => [P(fuzz(10, 13, 1.8, 5)[1].d, { line: 'none', wash: tint(a, 0) }), P(fuzz(14.5, 17, 1.8, 5)[1].d, { line: 'none', wash: tint(a, 0) }), dot(10, 13), dot(14.5, 17)],
  dot: (a) => DOTS([[9.5, 11.5], [14, 12.5], [11.5, 15.5], [9, 18.5], [15, 18]], a),
};
const SNOWMAN = [C(12, 14, 3.4, { line: 'none', wash: W_ }), ...DOTS([[10.6, 13.2], [13.4, 13.2]], '#3a2c20', .75), C(12, 15, .9, { line: 'none', wash: '#ff8a1e' })]; // 눈사람 얼굴
const BOTTOM = {
  shorts: (c) => [P('M5 4h14l1.2 12h-7L12 10.5 10.8 16h-7z', { wash: c }), WAIST(c, 5.2, 4.8, 13.6)],
  skirt: (c) => [P('M7 3.5h10L21 19H3z', { wash: c }), WAIST(c, 7, 4.3, 10), P('M10 9 8.8 18.5M14 9l1.2 9.5', NO)],
  pants: (c) => [P('M5.5 2.5h13l1 19H14L12 10l-2 11.5H4.5z', { wash: c }), WAIST(c, 6, 3.3, 12)],
  jeans: (c) => [...BOTTOM.pants(c), P('M4.8 17.6h5.6M13.6 17.6h5.6', NO), P('M5 18h5v2.6H5zM14 18h5v2.6h-5z', { line: 'none', wash: W_ })],
  ripped: (c) => [...BOTTOM.pants(c), P('M6.4 10.5h2.8v1.8H6.4zM15 12.5h2.8v1.8H15zM6 16h2.8v1.8H6zM14.8 8h2.4v1.6h-2.4z', { line: 'none', wash: W_ })],
  slacks: (c) => [...BOTTOM.pants(c), P('M5.6 3.2h12.8l.2 3.4H5.4z', { line: 'none', wash: '#6b4226' }), C(12, 4.9, 1.6, { line: 'none', wash: '#ffd23e' }), P('M7.4 9h1.4v11.5H7zM16.6 9h-1.4v11.5H17z', { line: 'none', wash: dark(c) })],
  jogger: (c) => [P('M5.5 2.5h13L19.5 18l-1.3 3.5h-4L12 10 9.8 21.5h-4L4.5 18z', { wash: c }), WAIST(c, 6, 3.3, 12), P('M5 17.2h5v3.6H6.2zM19 17.2h-5v3.6h3.8z', { line: 'none', wash: dark(c) }), P('M12 4.5v2.5', NO)],
  skinny: (c) => [P('M6 2.5h12l-.5 19h-5L12 10l-.5 11.5h-5z', { wash: c }), WAIST(c, 6.5, 3.3, 11)],
  tennis: (c) => [P('M6 5h12l4.5 12.5h-21z', { wash: c }), WAIST(c, 6.2, 5.8, 11.6), P('M9.6 10 8.2 17M14.4 10l1.4 7', NO)],
  long: (c) => [P('M8 3h8l4 18H4z', { wash: c }), WAIST(c, 8, 3.8, 8)],
  check: (c) => [...BOTTOM.long(c), P('M12 5.5V21M5.8 13h12.4', NO)],
};
const RAIN = 'M6 2h8v14l5.5 2c.9.4 1 1 1 1.6V21H6z';
const LOW = 'M1.5 18c0-4 2-7 5.5-7h5c2.8 0 3.8 2.6 6.5 3.6 2.4.9 4 1.4 4 3.4v2.5h-21z';
const SHOE = {
  sneaker: (c) => [P('M2 17v-4.5l5-1L10 7h4.5l1 4.5 5.5 1.5c1 .3 1 1 1 2.5V17z', { wash: c }), P('M2 17h20v4H2z', { wash: W_ }), P('M9.6 11.5l2.4 1', NO)],
  boots: (c) => [P('M8 4h6v10.5l5.5 2c1 .4 1.5 1.2 1.5 2V20H5v-5.5L8 13z', { wash: c }), P('M5 20h16', NO), P('M8 6.5h6', NO)],
  rain: (c) => [P(RAIN, { wash: c }), P('M6 5h8', NO)],
  rainshort: (c) => [P('M6 8h8v8l5.5 2c.9.4 1 1 1 1.6V21H6z', { wash: c }), P('M6 10.5h8', NO)],
  maryjane: (c) => [P('M1.5 18c0-3.5 2-6.5 5.5-6.5h5c2.2 0 3.5 2 5.5 3.2 2.2 1.2 5 1.2 5 3.3v2.5h-21z', { wash: c }), P('M6.5 11.5c0-5.5 6.5-5.5 6.5 0', NO)],
  sandals: (c) => [P('M2 17h20v4H2z', { wash: tint(c, .35) }), P('M4.5 17c.4-4.4 3-7 7-7l-.5 7z', { wash: c }), P('M15.5 17l1-8.5H21V17z', { wash: c })],
  longboots: (c) => [P('M6.5 2h7.5v13l5.5 2c.9.4 1 1 1 1.6V21h-14z', { wash: c }), P('M6.5 2h7.5v3.5H6.5z', { wash: tint(c, .35) })],
  loafer: (c) => [P(LOW, { wash: c }), P('M6.5 11.3c1.5 2.7 5 2.7 6.5 0', NO)],
  oxford: (c, a) => [P(LOW, { wash: c }), ...(a ? [P('M1.5 18c0-4 2-7 5.5-7v9.5h-5.5z', { line: 'none', wash: a })] : []), P('M10.5 14.6l1.8-2M13.8 16.2l1.8-2', NO)],
  flats: (c) => [P('M1.5 17c0-3.5 1.4-6 4-6 3 0 3.5 3 6 3s3-3.5 6-3.5c3.5 0 5 3 5 6.5v4h-21z', { wash: c }), P('M17 16.2l-4.3-2.9v5.8zM17 16.2l4.3-2.9v5.8z', INKED)],
  chelsea: (c) => [P('M7 3h8v11.3l5 2c1 .4 1.5 1.2 1.5 2V21h-17v-6.5L7 13z', { wash: c }), P('M10 5h3.4v8H10z', { line: 'none', wash: dark(c) }), P('M4.5 18.5h17', NO)],
  slide: (c) => [P('M2 17h20v4H2z', { wash: W_ }), P('M4 17c0-5 2.8-8 7-8s7 3 7 8z', { wash: c }), P('M7.4 12.2h1.7V16H7.4zM10.2 11h1.7v5h-1.7zM13 12.2h1.7V16H13z', { line: 'none', wash: W_ })],
  flipflop: (c) => [P('M12 2.5c3.5 0 5 3 5 7 0 5-1 11.5-5 11.5s-5-6.5-5-11.5c0-4 1.5-7 5-7z', { wash: c }), P('M12 6 8.2 12M12 6l3.8 6', NO)],
  fluffy: (c) => [P('M2 18c0-3 2-5 5-5h8c3 0 7 2 7 5v1.5H2z', { wash: c }), P(fuzz(11, 13.5, 5, 10)[1].d, { wash: tint(c, .45) })],
};
const SHOE_PAT = {
  dot: (a) => DOTS([[9, 8], [11.5, 11.5], [8.5, 14.5], [12, 17]], a),
  check: () => [P('M7 7.6h6v1.6H7zM7 11.6h6v1.6H7zM8.2 5v11h1.3V5zM11 5v11h1.3V5z', INKED)],
  stripe: (a) => [P('M6 9h8v1.8H6zM6 13h8v1.8H6z', { line: 'none', wash: a })],
  frog: () => [C(8.2, 3, 2, { wash: W_ }), C(12, 3, 2, { wash: W_ }), dot(8.2, 3), dot(12, 3)],
  bunny: () => [P('M7.5 9.5C6.5 5.5 7 3.5 8.5 3.5s1.5 3 .7 6M12.5 9.5c.7-4 2-5.5 3.3-5s.4 3-1.6 5.5', { wash: W_ })],
  bear: () => [C(7.5, 9.3, 1.9, { wash: tint(WOOD, 0) }), C(14.5, 9.3, 1.9, { wash: tint(WOOD, 0) })],
};
const HAT = {
  beanie: (c) => [P('M3.5 14.5c0-6 3.7-9.5 8.5-9.5s8.5 3.5 8.5 9.5z', { wash: c }), P('M2.5 14.5h19V20h-19z', { wash: tint(c, .3) }), C(12, 3.4, 2.2, { wash: W_ }), P('M6.2 16.2h1.5v2.4H6.2zM11.2 16.2h1.5v2.4h-1.5zM16.2 16.2h1.5v2.4h-1.5z', { line: 'none', wash: dark(c) })],
  cap: (c) => [P('M3 14c0-5 3.8-8.5 8.5-8.5S20 9 20 14z', { wash: c }), P('M12 14h10c0 1.7-1.2 2.8-3 2.8h-7z', { wash: tint(c, .3) }), dot(11.5, 5.6)],
  cat: (c) => [P('M4 19V9.5l2.5-5.5 3.5 4h4l3.5-4L20 9.5V19z', { wash: c }), dot(9.3, 13), dot(14.7, 13), P('M11.3 15.2h1.4M3 14l3 .5M3 16.5l3-.3M21 14l-3 .5M21 16.5l-3-.3', NO)],
  straw: (c, a) => [E(12, 16.5, 10.5, 3.9, { wash: tint(c, .2) }), P('M6.5 15.5V9.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5v6', { wash: c }), P('M6.5 11.2h11v3H6.5z', { line: 'none', wash: a ? dark(a) : W_ })],
  boater: (c, a) => [P('M1.5 14.5h21v4.8h-21z', { wash: c }), P('M5.5 14.5V5.5h13v9z', { wash: c }), P('M5.5 9.8h13v3.4h-13z', { line: 'none', wash: a ?? W_ })],
  bucket: (c, a) => [P('M7 5h10l1.5 9.5h-13z', { wash: c }), P('M2.5 14.5h19l-2 5h-15z', { wash: tint(c, .3) }), ...(a ? [P('M6.2 9.6h11.6l.5 3.6H5.7z', { line: 'none', wash: a })] : [])],
  beret: (c) => [P('M3 13c0-4 4-7 9-7s9 2 9 5-3 3.5-9 3.5c-4 0-9-.5-9-1.5z', { wash: c }), P('M12 6V3.8M5 14.6c4 1 10 1 14 0', NO)],
  floppy: (c, a) => [P('M1.2 15.5c2-2.5 5.7-2 10.8-2s8.8-.5 10.8 2c-2 3.6-6 4.3-10.8 4.3S3.2 19.1 1.2 15.5z', { wash: tint(c, .2) }), P('M6.5 13.7V8.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5v5.2', { wash: c }), P('M6.5 9.5h11v3H6.5z', { line: 'none', wash: a ?? dark(c) })],
};
const GLASS = {
  round: (l) => [C(6.8, 13, 3.6, l), C(17.2, 13, 3.6, l)],
  thin: (l) => [C(7, 13, 3.1, l), C(17, 13, 3.1, l)],
  big: (l) => [C(6.5, 13, 4.3, l), C(17.5, 13, 4.3, l)],
  square: (l) => [P('M2.2 8.8h8.2v7.6H2.2zM13.6 8.8h8.2v7.6h-8.2z', l)],
  half: (l) => [P('M2.2 10h8.2v2.6a4.1 4.3 0 0 1-8.2 0zM13.6 10h8.2v2.6a4.1 4.3 0 0 1-8.2 0z', l), P('M1.5 9.4h9.6M12.9 9.4h9.6', NO)],
  heart: (l) => [P('M7 17.5 3.2 13.4a2.4 2.4 0 0 1 3.8-3 2.4 2.4 0 0 1 3.8 3zM17 17.5l-3.8-4.1a2.4 2.4 0 0 1 3.8-3 2.4 2.4 0 0 1 3.8 3z', l)],
  sport: (l) => [P('M1.5 9.5c4-2.4 17-2.4 21 0V14c-2 4-8 4-10.5 1-2.5 3-8.5 3-10.5-1z', l)],
};
const PIN = {
  heart: (c) => [P('M12 19 5.5 12.4a4 4 0 0 1 6.5-4.6 4 4 0 0 1 6.5 4.6z', { wash: c }), P('M3 21 8 16', NO)],
  heart2: (c) => [P('M7.5 14 3.8 10.2a2.4 2.4 0 0 1 3.7-2.9 2.4 2.4 0 0 1 3.7 2.9zM16.5 20.5l-3.7-3.8a2.4 2.4 0 0 1 3.7-2.9 2.4 2.4 0 0 1 3.7 2.9z', { wash: c })],
  star: (c) => [P('M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4l-5.3 3 1.2-6-4.5-4.1 6-.7z', { wash: c })],
  star2: (c) => [P('M7.5 3l1.6 3.4 3.7.4-2.8 2.5.8 3.7-3.3-1.9-3.3 1.9.8-3.7-2.8-2.5 3.7-.4zM16.5 11l1.6 3.4 3.7.4-2.8 2.5.8 3.7-3.3-1.9-3.3 1.9.8-3.7-2.8-2.5 3.7-.4z', { wash: c })],
  bar: (c) => [P('M4.2 9.3h15.6a2.7 2.7 0 0 1 0 5.4H4.2a2.7 2.7 0 0 1 0-5.4z', { wash: c })],
  bar2: (c) => [P('M4 4h15a2.5 2.5 0 0 1 0 5H4a2.5 2.5 0 0 1 0-5zM5 14h15a2.5 2.5 0 0 1 0 5H5a2.5 2.5 0 0 1 0-5z', { wash: c })],
  flower: (c) => [P(fuzz(12, 12, 7.2, 5, 1.6)[1].d, { wash: c }), C(12, 12, 2.8, { line: 'none', wash: '#f0a030' })],
  bow: (c) => [P('M12 12 3.5 6.5v11zM12 12l8.5-5.5v11z', { wash: c }), C(12, 12, 2, { wash: tint(c, .2) })],
  band: (c) => [P('M2.5 20a9.5 9.5 0 0 1 19 0h-4.4a5.1 5.1 0 0 0-10.2 0z', { wash: c })],
  padband: (c) => [P('M1.5 19.5a10.5 10.5 0 0 1 21 0h-6.4a4.1 4.1 0 0 0-8.2 0z', { wash: c })],
  ribbonband: (c) => [...PIN.band(c), P('M12 5.7 4.5 1.5v8.4zM12 5.7l7.5-4.2v8.4z', { wash: c })],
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
  star: (c, a) => UMB(c, [[7.5, 8.6], [16.5, 8.6], [12, 6.8]].map(([x, y]) => P(star(x, y, 2.2), { line: 'none', wash: a }))),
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
  if (c.slot === 'waist') return [P('M2 4h20v6.5H2z', { wash: mc }), P('M12 10.5 5 21.5h5.2L12 15.5l1.8 6h5.2z', { wash: mc }), P('M5 4.5h2.2V10H5zM10.9 4.5h2.2V10h-2.2zM16.8 4.5H19V10h-2.2z', { line: 'none', wash: ac })];
  if (c.slot === 'glasses') {
    const lens = { wash: l.lensColor ? tint(l.lensColor, .3) : l.glassesColor ? tint(l.glassesColor, .6) : '#eaf6ff' };
    return [...(GLASS[l.glassesStyle] ?? GLASS.round)(lens), P('M10.5 12.4c.9-.8 2.1-.8 3 0M2.8 12.2 1.2 10.6M21.2 12.2l1.6-1.6', NO)];
  }
  if (c.slot === 'hairAcc') return (PIN[l.hairAcc] ?? PIN.bow)(mc);
  if (c.slot === 'umbrella') return (UMBRELLA[l.umbrella] ?? UMBRELLA.basic)(mc, ac);
  if (c.slot === 'backpack') return lucideWash(Backpack, CORAL);
  if (c.slot === 'crown') return lucideWash(Crown, GOLD);
  if (c.slot === 'tail') return [P('M22.3 8.5c-5 0-7.3 1.8-9 4.3-1.5 2.2-3.8 1.8-4.5-.8C8.1 9 7.5 5 3.5 2 1 8 .6 14.5 4.5 18.5c4.3 4.4 12.3 4 17.8 2.5z', { wash: TAIL_C[l.tail] ?? TAIL_C.trex }), P('M10.8 12.2 11.5 8l3.3 2.3M16 9.3l1.5-4 2.8 3.2', NO)]; // 굵은 꼬리 + 등 가시: 면이 넓어야 초록·노랑·검정이 구분된다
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
  rod: () => [P('M3 21.5 16.5 3.5', NO), P('M16.5 3.5c4 1.5 5 5 4.7 10v3.2a2.5 2.5 0 0 1-5 0', NO), C(9.6, 16.6, 2.9, { wash: GOLD })],
  club: () => [P('M4.5 20.5l9.5-11c1-1.5 2.5-3.5 4-4.5s3-.5 3.5 0 .5 2 0 3.5-3 3-4.5 4l-11 9.5z', { wash: WOOD }), P('M5.5 18.5l1.5 1.5', NO)],
  woodSword: () => lucideWash(Sword, WOOD),
  knightSword: () => [P('M12 22s7-3 7-9V5l-7-3-7 3v8c0 6 7 9 7 9z', { wash: SKY }), P('M12 6.5v10M8.5 10h7', NO)],
  bow: () => [P('M5 2.8C14.5 2 22 9.5 21.2 19z', { wash: WOOD }), P('M3 21 20.5 3.5M15.8 3h5.2v5.2', NO)],
  net: () => [C(14.5, 9, 7.2, { wash: '#eaf6ff' }), P('M14.5 1.8v14.4M7.3 9h14.4M9.3 14.2 2.5 21.5', NO)],
  woodCross: () => [P('M9.3 2h5.4l-.6 5.3 6.4-.6v5.6l-6.4-.6.6 10.3H9.3l.6-10.3-6.4.6V6.7l6.4.6z', { wash: WOOD }), C(12, 9.5, 1.9, { wash: MINT, line: 'none' })],
  bear_woodCross: () => [P('M12 .9c1.9 1.3 3 3.4 3 6.1v2.2h3c2.3 0 3.8-1.2 4.9-3.7.7 4.9-1.2 8.7-4.9 9.4h-3V23H9v-8.1H6c-3.7-.7-5.6-4.5-4.9-9.4C2.2 8 3.7 9.2 6 9.2h3V7c0-2.7 1.1-4.8 3-6.1z', { wash: CLAW_C }),
    P('M9 7h6v2.2h3v5.7h-3V23H9v-8.1H6V9.2h3z', { wash: WOOD, line: 'none' }), P('M9.2 7h5.6M6 9.6v4.9M18 9.6v4.9', NO), C(12, 12, 1.9, { wash: MINT, line: 'none' })], // 곰발톱 십자가: 겉선 하나에 세 끝만 발톱 색
  crossStaff: () => [P('M12 17v6', NO), C(12, 9, 7.8, { wash: tint(WOOD, .75) }), P('M10 3h4v4h4v4h-4v4h-4v-4H6V7h4z', { wash: '#b8733a', line: 'none' })], // 고리 십장 (십자는 선 없이 색으로만: 선까지 그리면 뭉친다)
  woodHarp: () => [P('M3.5 3.5c3.5 3 6.5 2 9-.5 2.3-2 5.5-2.2 8-.4.8 8-2 16.5-12.5 19.9z', { wash: '#e6b06a' }), P('M10 7.5l.5 9M15 5.5v8.5', NO)], // 세모 하프
  woodMace: () => [P('M12 13 4 22', NO), P('M12.2 1.6 20 4l2.4 7.8-5.2 5.4L9.4 15 7 7z', { wash: tint(WOOD, .4) }), P('M11.5 6.2l6.4 6.4', NO)], // 네 날개 메이스
  staff: () => [P('M5 22 15.5 9.5', NO), C(17.3, 6.7, 3.6, { wash: LILAC }), P('M21.5 2v2.6M20.2 3.3h2.6', NO)],
  dagger: () => [P('M20.5 3.5l-1 5.5-7.5 7.5-3-3L16.5 6z', { wash: BLADE }), P('M7 12l5 5', { wash: 'none' }), P('M9.5 14.5 4 20', NO), dot(3.5, 20.5)],
  shovel: () => lucideWash(Shovel, WOOD),
  pickaxe: () => lucideWash(Pickaxe, GREY),
  can: () => [P('M4.5 10h10.5v9a2 2 0 0 1-2 2H6.5a2 2 0 0 1-2-2z', { wash: SKY }), P('M15 13.5l5.5-5', NO), P('M19.5 6.5l3 3', NO), P('M6.8 10a3 3 0 0 1 6 0', NO)],
  slingshot: () => [P('M9.6 22v-7L3.8 6l3.8-2.4L12 10.5l4.4-6.9L20.2 6l-5.8 9v7z', { wash: WOOD }), P('M5.7 4.6h12.6', NO)],
  twinSword: () => lucideWash(Swords, WOOD),
  greatSword: () => [P('M12 .8 15.8 4.8V16H8.2V4.8z', { wash: BLADE }), P('M11.2 5h1.6v9.5h-1.6z', { line: 'none', wash: '#8e9bab' }), P('M4.5 16.5h15M12 16.5v6', NO)],
  longBow: () => [P('M7 2c6.5 4 6.5 16 0 20M7 2v20', NO), P('M3 12h16M16 9.5l3 2.5-3 2.5', NO), P('M9.8 10.4h2.2v3.2H9.8z', { wash: WOOD })],
  crossbow: () => [P('M9.6 8h4.8v13.5H9.6z', { wash: WOOD }), P('M2 12c3-6.5 17-6.5 20 0M2 12l7.6 3.5M22 12l-7.6 3.5M12 7V1.5M9.5 3.8 12 1.5l2.5 2.3', NO)],
  flameStaff: () => [P('M5 22 13 11.5', NO), P('M15.5 14c-3 0-4.5-2-4-4.5.5-2 2-3 2.5-6.5 2 1.5 4.7 3.7 4.7 6.8 0 2.5-1.4 4.2-3.2 4.2z', { wash: ORANGE })],
  frostBook: () => [...lucideWash(BookOpen, SKY), P('M17 7.5v6M14.4 9l5.2 3M19.6 9l-5.2 3', NO)],
  stormBand: () => [P('M2.5 8.5V17c0 2.6 4.3 4.5 9.5 4.5s9.5-1.9 9.5-4.5V8.5z', { line: 'none', wash: LILAC }), P('M2.5 8.5V17c0 2.6 4.3 4.5 9.5 4.5s9.5-1.9 9.5-4.5V8.5', NO), E(12, 7.5, 9.5, 4.8, { wash: '#8f7cc4' }), P('M13.6 13.2 8.8 17.8h2.6l-.8 3 5-4.4H13z', { line: 'none', wash: '#ffc21e' })],
  windDagger: () => [...TOOL_DAGGER(MINT), P('M1.5 6.5h6M2.5 10h4M3.5 3.5h3', NO)],
  shuriken: () => [P('M12 1.5l3.6 6.9 6.9 3.6-6.9 3.6-3.6 6.9-3.6-6.9L1.5 12l6.9-3.6z', { wash: GREY }), C(12, 12, 1.9, INKED)],
  woodKnife: () => [P('M6 16 15 5.5c2-2.2 4.2-3.3 6.8-3.8 0 3.8-1 6.9-3.4 9.6L10 20z', { wash: tint(WOOD, .4) }), P('M8 18 3.5 22.3', NO)],
  huntBow: () => [P('M8 2c0 4.2 7 5 7 10s-7 5.8-7 10', NO), P('M8 2v20M3 12h18M18 9l3 3-3 3', NO), P('M14.5 6.5C14.8 3 17.5 1 21.8 1.3 22 5.2 19 7.4 14.5 6.5z', { wash: LEAF })],
};
const TOOL_DAGGER = (c) => [P('M20.5 3.5l-1 5.5-7.5 7.5-3-3L16.5 6z', { wash: c }), P('M7 12l5 5', NO), P('M9.5 14.5 4 20', NO)];
// ── 마을 꾸미기 터 바닥 네 단계 (위에서 본 바닥 한 조각): 흙 · 자갈 · 돌판 · 보도블록 마당 ──
const PATCH = 'M3 5h18v14H3z';
const YARD = {
  yard_dirt: () => [P(PATCH, { wash: '#e3c99c' }), C(8, 10, 1.9, { wash: GREY }), C(15.5, 14.5, 2.1, { wash: GREY }), dot(15, 8.5), dot(8.5, 15.5)],
  yard_pebble: () => [P(PATCH, { wash: '#ece6da' }), C(7.8, 9.6, 2.4, { wash: GREY }), C(15.8, 9.4, 2.4, { wash: '#b3ab9f' }), C(11.8, 15, 2.4, { wash: '#b3ab9f' })],
  yard_stone: () => [P(PATCH, { wash: '#e2dacb' }), P('M12 5v14M3 12h18', NO)],
  yard_town: () => [P(PATCH, { wash: '#e8d6b4' }), P('M3 9.7h18M3 14.3h18M8 5v4.7M16 5v4.7M12 9.7v4.6M8 14.3V19M16 14.3V19', NO)], // 반 장씩 어긋난 돌 (별은 withStar)
};
// 건물 마당 (3·4단계는 터마다, docs/건물_터_바닥_설계.md 11장): 그 바닥 한 조각 · 4단계는 별을 더한다
const R = (x, y, w, h, a = {}) => P(`M${x} ${y}h${w}v${h}h-${w}z`, a);
const STAR = star(18, 6.3, 5.4);
// 마당 그림 위 오른쪽 구석에 별 (바닥 선이 별에 겹쳐 뭉치지 않게 둘레를 비운다)
const withStar = (s) => s.replace(/<\/svg>$/, `<path d="${STAR}" fill="#fffaf0" stroke="#fffaf0" stroke-width="4.5" stroke-linejoin="round"/>${svg([P(STAR, { wash: GOLD })], 'yard-star').replace(/^<svg[^>]*>/, '')}`);
const YARD_PLOT = {
  shop: () => [P(PATCH, { wash: '#eedfc0' }), R(3, 5, 9, 7, { wash: '#9a6a48' }), R(12, 12, 9, 7, { wash: '#9a6a48' })], // 바둑판 타일
  smithy: () => [P(PATCH, { wash: '#5d6672' }), P('M3 11l7 1 11-2M10 12l-2 7M14 11l1-6', NO)], // 들쭉날쭉한 점판암
  townhall: () => [P(PATCH, { wash: '#ddd8cc' }), P('M12 5v14M3 12h18', NO), C(7.5, 8.5, 1.7, { line: 'none', wash: '#e8b020' }), C(16.5, 15.5, 1.7, { line: 'none', wash: '#e8b020' })], // 큰 판석 + 문장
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
  cafe: () => [P(PATCH, { wash: '#f6eedd' }), P('M12 5l9 7-9 7-9-7z', { wash: '#7cc9b0' })], // 크림 타일 + 민트 마름모
  gacha: () => [P(PATCH, { wash: '#e3d6f4' }), C(12, 12, 5, { wash: '#fffdf8' }), P('M7 12a5 5 0 0 1 10 0z', { wash: '#f07a94' })], // 라벤더 타일 + 뽑기 캡슐
  magetower: () => [P(PATCH, { wash: '#8f98cc' }), P(star(12, 12, 6.2), { wash: '#ffe08a' })], // 밤하늘 돌 + 별
  training: () => [P(PATCH, { wash: '#e6cf9e' }), C(12, 12, 5.5, { wash: '#e2574c' }), C(12, 12, 2.4, { wash: '#fffdf8' })], // 모래 + 과녁
  mercs: () => [P(PATCH, { wash: '#7d8bb0' }), E(12, 14.2, 3.6, 2.8, { line: 'none', wash: '#fff3dc' }), C(6.9, 10.6, 1.5, { line: 'none', wash: '#fff3dc' }), C(10.2, 8.6, 1.6, { line: 'none', wash: '#fff3dc' }), C(13.8, 8.6, 1.6, { line: 'none', wash: '#fff3dc' }), C(17.1, 10.6, 1.5, { line: 'none', wash: '#fff3dc' })], // 남색 돌 + 발바닥
};
const YARD_STEP_ID = ['yard_dirt', 'yard_pebble', 'yard_stone', 'yard_town'];
const yardCache = new Map();
// yardSvg(꾸밈 id, 터 건물 id): 1·2단계는 모든 터가 같은 그림, 3·4단계는 그 건물 마당 (건물을 안 주면 예전 그림)
export function yardSvg(id, plot) {
  const st = YARD_STEP_ID.indexOf(id) + 1, own = plot && st >= 3 && YARD_PLOT[plot], key = own ? `${id}-${plot}` : id;
  if (!yardCache.has(key)) {
    const node = own ? own() : YARD[id]?.(), s = node ? svg(node, `yard-${key}`) : '';
    yardCache.set(key, s && st === 4 ? withStar(s) : s);
  }
  return yardCache.get(key);
}

const toolCache = new Map();
// bear: 곰 무기로 바꾼 것 (따로 그린 그림이 있으면 그것, 없으면 나무 것과 같은 그림)
export function toolSvg(name, bear = false) {
  if (bear && TOOL[`bear_${name}`]) name = `bear_${name}`;
  if (!toolCache.has(name)) { const n = TOOL[name]?.(); toolCache.set(name, n ? svg(n, `tool-${name}`, undefined) : undefined); }
  return toolCache.get(name);
}

// ── 장비: 방어구 18벌 (투구·갑옷·장화 × 나무·들판·곰·숲·늪·사막, 색은 단계 색) ──
const HELM = 'M4 15a8 8 0 0 1 16 0v3H4z', MAIL = 'M6 4h12l1 4-1.5 1V20h-11V9L5 8z', BOOT = 'M6 3h8v13l5.5 2c.9.4 1 1 1 1.6V21H6z';
const ARMOR = {
  // 설산: 엄니 투구(양옆으로 굽은 흰 엄니) · 야크 털 갑옷(덥수룩한 털 자락) · 눈표범 장화(목에 점박이 털)
  mountHelm: (c) => [P('M5 10.500a7 8.500 0 0 1 14 0z', { wash: c }), P('M4 10.500h16v2.500H4z', { wash: tint(c, .35) }), P('M4.500 13h6.500c0 5-3.500 8.500-9.500 9.500 2.500-2.500 3-5 3-9.500z', { wash: '#fffaf0' }), P('M19.500 13H13c0 5 3.500 8.500 9.500 9.500-2.500-2.500-3-5-3-9.500z', { wash: '#fffaf0' })],
  mountMail: (c) => [P(MAIL, { wash: c }), P('M6.500 14.500h11V20h-11z', { wash: '#f4efe6' }), P('M9 4c.5 2.500 5.500 2.500 6 0', NO)],
  mountShoes: (c) => [P(BOOT, { wash: c }), P('M5 3h10v4.500H5z', { wash: '#fffdf4' })],
  woodHelm: (c) => [P(HELM, { wash: c }), P('M9 7.6V18M15 7.6V18M3 18h18', NO)],
  fieldHelm: (c) => [P('M12 3l7 9v5.5H5V12z', { wash: c }), P('M12 3v14.5M8 10.5l4 1.5 4-1.5', NO)],
  bearHelm: (c) => [C(6.5, 7.5, 2.3, { wash: c }), C(17.5, 7.5, 2.3, { wash: c }), P('M4 17a8 7.5 0 0 1 16 0z', { wash: c }), P('M3.5 17h17v3h-17z', { wash: tint(c, .35) })],
  forestHelm: (c) => [P('M5 16a7 7 0 0 1 14 0v3H5z', { wash: c }), P('M7 10 4.5 6.5M10 7.8 9 3.8M14 7.8l1-4M17 10l2.5-3.5M4 19h16', NO)],
  swampHelm: (c) => [P('M3 15.5a9 9.5 0 0 1 18 0z', { wash: c }), P('M1.8 15.5h20.4V20H1.8z', { wash: c }), P('M9.6 8h4.8l2 3-2 3H9.6l-2-3z', { line: 'none', wash: tint(c, .75) })],
  desertHelm: (c) => [P('M6.2 11.5C.8 11.8-.2 4.6 5.6 2.4c-.6 2.8.6 4.6 3.4 5.2z', { wash: GOLD }), P('M17.8 11.5c5.4.3 6.4-6.9.6-9.1.6 2.8-.6 4.6-3.4 5.2z', { wash: GOLD }), P('M5 17a7 9.5 0 0 1 14 0z', { wash: c }), P('M3.8 17h16.4v3.6H3.8z', { wash: tint(c, .45) })], // 휘어 말린 산양 뿔 둘
  woodMail: (c) => [P(MAIL, { wash: c }), P('M10 5v15M14 5v15', NO)],
  fieldMail: (c) => [P('M7 4h10l2.5 3v14h-15V7z', { wash: c }), P('M4.5 10.5c2 1 13 1 15 0M4.5 16c2 1 13 1 15 0', NO)],
  bearMail: (c) => [P('M6 4h12l3 5-2.5 1.5V20h-13v-9.5L3 9z', { wash: c }), P('M5.5 20 7 21.5 8.5 20l1.5 1.5L11.5 20l1.5 1.5L14.5 20l1.5 1.5L17.5 20M9 4l3 3 3-3', NO)],
  forestMail: (c) => [P(MAIL, { wash: c }), P('M12 18.5C7.5 16.5 7.5 11.5 12 7c4.5 4.5 4.5 9.5 0 11.5z', { line: 'none', wash: '#3f9a4c' })],
  swampMail: (c) => [P(MAIL, { wash: c }), P('M9.5 7h5l2.2 3.5-2.2 3.5h-5l-2.2-3.5z', { line: 'none', wash: tint(c, .75) }), P('M7 16.5h10', NO)],
  desertMail: (c) => [P(MAIL, { wash: c }), P('M12 9.5c-4 0-5.5 2.6-5.5 5.6V20h11v-4.9c0-3-1.5-5.6-5.5-5.6z', { line: 'none', wash: '#6f8fd8' }), P('M12 9.5V20M6.8 9.5h10.4', NO)], // 가운데가 갈라진 남빛 딱지날개
  woodShoes: (c) => [P(BOOT, { wash: c }), P('M6 7.5h8M6 12h8', NO)],
  fieldShoes: (c) => [P(BOOT, { wash: c }), P('M14 6c3-1.5 6-1.5 8 0-2 1.2-4 1.8-6 1.8 1.6.6 3.2.6 5 0-2 1.6-4.2 2.2-7 1.7', { wash: W_ })],
  bearShoes: (c) => [P(BOOT, { wash: c }), P('M20 21.2l1.6 1.4M17 21.2l1 1.8M14 21.2l.6 1.8M6 5.5h8', NO)],
  forestShoes: (c) => [P(BOOT, { wash: c }), P('M1 22.5c2-1 4-1 6 0s4 1 6 0 4-1 6 0M6 6h8', NO)],
  swampShoes: (c) => [P(BOOT, { wash: c }), P('M8 6l3 2-3 2 3 2-3 2', NO)],
  desertShoes: (c) => [P('M6.5 9h7v7l5.5 2c.9.4 1 1 1 1.6V21H6.5z', { wash: c }), P('M6.2 9 1.6 6.4l3.6-1L5 1.6l3.4 2.2L10 .9l1.6 2.9L15 1.6l-.2 3.8 3.6 1L13.8 9z', { wash: '#ff8a5c' })], // 목 둘레에 활짝 편 목도리
};
const armorCache = new Map();
export function armorSvg(a) {
  if (!a) return undefined;
  if (!armorCache.has(a.id)) { const n = ARMOR[a.id]?.(tint(ARMOR_TIERS[a.tier]?.color ?? WOOD, .2)); armorCache.set(a.id, n ? svg(n, a.id, undefined) : undefined); }
  return armorCache.get(a.id);
}

// ── 고양이 용병 얼굴 (용병 명부, client/src/merc-panel.js): 털색·귀·머리에 쓴 것은 입체 모습(villager/merc-wear.js)과 같게 ──
// 선은 바깥 윤곽과 모자 챙뿐이고 나머지는 면으로 (선이 많으면 까맣게 뭉친다). top: 왼쪽 볼(3.8, 13)에서 오른쪽 볼(20.2, 13)까지 머리 위 윤곽 · hat: 모자 [면, 색, 챙 선]
const JAW = 'C20.2 18.6 17 21.8 12 21.8S3.8 18.6 3.8 13z';
const A = { line: 'none' };
const catFace = (fur, white, top, hat, more = []) => [
  P(top + JAW, { wash: fur }), ...(hat ? [P(hat[0], { ...A, wash: hat[1] }), ...(hat[2] ? [P(hat[2], NO)] : [])] : []),
  E(12, 17.6, 3.8, 2.5, { ...A, wash: white }), ...more, dot(8.4, 14.6), dot(15.6, 14.6), P('M10.8 16.3h2.4L12 17.9z', { ...A, wash: '#c9585c' })];
const DOME = 'C3.8 6.6 7.6 4.4 12 4.4S20.2 6.6 20.2 13', BRIM = 'M3.6 11.2c5.2-1.7 11.6-1.7 16.8 0';
const HOOD = 'M3.8 11.2C4.4 6.4 7.8 4.4 12 4.4s7.6 2 8.2 6.8c-5.2-1.7-11.2-1.7-16.4 0z';
const FACE = {
  captain: () => [C(5.4, 7.4, 2.7, { wash: '#77727e' }), C(18.6, 7.4, 2.7, { wash: '#77727e' }), ...catFace('#f3f1ec', W_, 'M3.8 13C3.8 8.4 7.6 5.8 12 5.8s8.2 2.6 8.2 7.2', null, [P('M9 7.6h6v1.3H9zM10 9.9h4v1.3h-4zM4.8 15.2l2.2-.3v1.3l-1.9.5zM19.2 15.2l-2.2-.3v1.3l1.9.5z', { ...A, wash: '#5a5560' })])], // 하얀 털 · 까만 줄 · 둥근 귀
  vice: () => [...catFace('#c3cce0', '#fbfaf7', `M3.8 13${DOME}`, [HOOD, '#5f7fc4', BRIM]), P('M14.6 6.4C14.4 2.8 17.4 1 22 1.4c.2 4-2.6 6.4-6.4 6z', { wash: '#fff6e0' })], // 은빛 털 · 깃털 모자
  field1: () => catFace('#f6dfb4', '#fffaf0', 'M3.8 13V4.4l5 2.9c2-.7 4-.8 6-.2 2.4-1.2 5-.6 5.4 1.6V13', ['M3.8 11.2V4.4l5 2.9c2-.7 4-.8 6-.2 2.4-1.2 5-.6 5.4 1.6v2.5c-5.2-1.7-11.2-1.7-16.4 0z', '#ffd23f', BRIM]), // 접힌 귀 · 노란 두건
  field2: () => catFace('#f0be6a', '#fff8e8', 'M3.8 13 2.4 1.8l6.8 5c1.8-.5 3.8-.5 5.6 0l6.8-5L20.2 13', null, [P('M4 9.4c5.2-1.4 10.8-1.4 16 0v2.4c-5.2-1.4-10.8-1.4-16 0z', { ...A, wash: '#c8642c' }), C(8.8, 10, 2.1, { ...A, wash: '#8ed0f8' }), C(15.2, 10, 2.1, { ...A, wash: '#8ed0f8' })]), // 큰 귀 · 이마 위 고글
  forest1: () => [...catFace('#d9a077', '#fdf1dc', `M3.8 13${DOME}`, [HOOD, '#8f5f33', BRIM]), P('M12 4.4c-.2-1.4.3-2.4 1.6-3', NO)], // 도토리 모자
  forest2: () => [P('M12 4.6C11.6 2 9.2.8 5.6 1.2c.6 3 2.8 4.2 6.4 3.4zM12 4.6C12.4 2 14.8.8 18.4 1.2c-.6 3-2.8 4.2-6.4 3.4z', { ...A, wash: '#6fb04a' }), ...catFace('#f0c6a8', '#fff8ee', `M3.8 13${DOME}`, ['M3.8 13C3.8 6.6 7.6 4.4 12 4.4s8.2 2.2 8.2 8.6c-1.6-2.6-4.4-3.8-8.2-3.8S5.4 10.4 3.8 13z', '#a6d67c'])], // 새싹 두건
  swamp1: () => catFace('#7fb0c0', '#eaf5f5', 'M3.8 13c0-1.2.6-2 1.6-2.6C5.8 5.4 8.2 3 12 3s6.2 2.4 6.6 7.4c1 .6 1.6 1.4 1.6 2.6', ['M5.4 10.6C5.8 5.4 8.2 3 12 3s6.2 2.4 6.6 7.6c-4.2-1-9-1-13.2 0z', '#ffd84f', 'M2 11.6c6-2 14-2 20 0']), // 노란 비 모자
  swamp2: () => catFace('#868c9c', '#e4e7ec', 'M3.8 13 2.2 11 12 3l9.8 8-1.6 2', ['M12 3 2.2 11c6 1.4 13.6 1.4 19.6 0z', '#dcb96f', 'M2.2 11c6 1.4 13.6 1.4 19.6 0']), // 삿갓
};
const faceCache = new Map();
export function mercSvg(id) {
  if (!faceCache.has(id)) faceCache.set(id, FACE[id] ? svg(FACE[id](), `merc-${id}`) : '');
  return faceCache.get(id);
}

// ── 음식 · 과일 (과일 8 · 버거 가게 재료, 하나하나) ──
const BUN = '#f2c27a';
const FOOD = {
  // 과일
  peach: () => [P('M12 6c4.5-2 9 1 9 6.5S17 21 12 21 3 18 3 12.5 7.5 4 12 6z', { wash: '#ffb59a' }), P('M12 6.5c-1.8 2.5-2.2 6-.6 9.5', NO), P('M12 6c.5-2.5 2.5-4 5-4-.5 2.5-2.5 4-5 4z', { wash: LEAF })],
  apple: () => [P('M12 7c-2-1.5-7-1.5-8.5 3S5 21 9 21c1.3 0 2-.6 3-.6s1.7.6 3 .6c4 0 6.5-6.5 5-11S14 5.5 12 7z', { wash: '#f0837a' }), P('M12 7c0-2 .5-3.5 1.5-4.5', NO), P('M13 5c1.5-1.8 3.5-2 5-1.5-1 1.8-3 2.2-5 1.5z', { wash: LEAF })],
  orange: () => [C(12, 13.5, 7.5, { wash: ORANGE }), P('M12 6c.5-2 2-3 4-3-.3 2-1.8 3-4 3z', { wash: LEAF }), dot(9, 12), dot(14.5, 11), dot(11, 16), dot(15.5, 15.5)],
  pear: () => [P('M12 4c2 0 3 1.5 3 3.5 0 1.5 1 2.5 2.5 4.5S20 21 12 21 4 16 6.5 12 9 9 9 7.5 10 4 12 4z', { wash: '#c8de7a' }), P('M12 4V2', NO), P('M12.5 3.5c1.4-1.4 3-1.6 4.5-1-1 1.5-2.8 1.8-4.5 1z', { wash: LEAF }), dot(10, 15), dot(14, 17)],
  cherry: () => [C(7.5, 16.5, 4, { wash: '#e8505a' }), C(16.5, 17, 4, { wash: '#e8505a' }), P('M7.5 12.5C8 8 10 5 13 3M16.5 13c-.5-4-1.8-7-3.5-10', NO), P('M13 3c2-1 4.5-.8 6 .5-2 1.3-4 1.3-6-.5z', { wash: LEAF })],
  acorn: () => [P('M6 10h12c0 6-3 10.5-6 11-3-.5-6-5-6-11z', { wash: '#e6b680' }), P('M5 10c0-3.5 3-6 7-6s7 2.5 7 6z', { wash: '#a77a4c' }), P('M12 4V2M8 7.5l1.5 1.5M12 6.5V9M16 7.5 14.5 9', NO)],
  grape: () => [P('M7.5 6c1.6-.9 3.2-.4 4.5.6 1.3-1 2.9-1.5 4.5-.6 3 .5 4.8 3.8 3.2 6.4.2 2.4-1.6 3.8-3.2 4 0 2.8-1.8 5.4-4.5 5.4s-4.5-2.6-4.5-5.4c-1.6-.2-3.4-1.6-3.2-4C2.7 9.8 4.5 6.5 7.5 6z', { wash: tint('#a98ad6', .45) }), ...DOTS([[7.6, 9.8], [12, 9.8], [16.4, 9.8], [9.8, 13.8], [14.2, 13.8], [12, 17.8]], '#8258c4', 1.9), P('M12 6V2.8l2.5-1', NO)],
  blueberry: () => [...[[7.5, 15.8], [16.5, 15.8], [12, 7.5]].map(([x, y]) => C(x, y, 4.7, { wash: '#8fa3e8' })), ...DOTS([[7.5, 15.2], [16.5, 15.2], [12, 6.9]], '#4a58a8', 1.7)],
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
  milk: () => [P('M6 9h12v12.5H6z', { wash: W_ }), P('M6 9l3-5.5h6L18 9z', { wash: SKY }), P('M7.2 12.5h9.6v5H7.2z', { line: 'none', wash: '#5aa9e0' })],
  icecream: () => [P('M6.5 12 12 22.5 17.5 12z', { wash: WOOD }), P('M5.5 12a6.5 6.5 0 0 1 13 0z', { wash: PINK }), C(12, 3.9, 2.1, { wash: CORAL })],
  lettuce: () => [P(fuzz(12, 12, 7, 9)[1].d, { wash: LEAF }), P('M12 19V7.5M12 11.5 9 9.5M12 14.5l3-2', NO)],
  onion: () => [P('M12 2.5c1 3.2 7.5 5.3 7.5 11.3S16 21.5 12 21.5s-7.5-1.7-7.5-7.7S11 5.7 12 2.5z', { wash: '#e6c4e3' }), P('M12 8c-3 3.5-3.4 9-1 13', NO)],
  tomato: () => [C(12, 13.5, 7.5, { wash: '#ef6a5a' }), P('M8 7c1.5 1.5 2.5 1.5 4 0 1.5 1.5 2.5 1.5 4 0-1 2.5-2.5 3-4 2.2-1.5.8-3 .3-4-2.2z', { wash: LEAF }), P('M12 7V4.5', NO)],
  pickle: () => [P('M5 19c-2.2-2-1.2-5.2 2-8.5s7-6.5 10-6.5 3.8 2.2 2.2 4.5-4.2 6-6.2 8-6 4.5-8 2.5z', { wash: '#8ec06a' }), dot(8, 15), dot(11, 12), dot(14.5, 8.5), dot(11, 16), dot(15.5, 11.5)],
  ketchup: () => [P('M7 9.5h10V20a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 20z', { wash: '#e8584a' }), P('M8 9.5 11.2 2h1.6L16 9.5z', { wash: W_ }), P('M8.3 13h7.4v4.5H8.3z', { line: 'none', wash: W_ })],
  mayo: () => [P('M5.5 10h13v9a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 19z', { wash: '#f6eecb' }), P('M8 10V7h8v3', { wash: SKY }), P('M11 7l1-4.5 1 4.5', NO), C(12, 15.5, 2.4, { wash: '#ffd77a' })],
  cheese: () => [P('M2.5 19v-6.5L17 5l4.5 3.5V19z', { wash: GOLD }), P('M2.5 12.5h19', NO), ...DOTS([[7.5, 15.8], [13, 16], [18, 15.5]], '#e0912a', 1.5)],
  // 카페 메뉴 (shared/cafe.js CAFE_MENU)
  cocoa: () => [P('M5 9h11v8a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z', { wash: '#e8cdb4' }), P('M16 11h1.5a2.5 2.5 0 0 1 0 5H16', NO), E(10.5, 9, 5.5, 1.6, { wash: '#a0704c' }), P('M8.5 6c-1-1.2 1-1.8 0-3.5M12.5 6c-1-1.2 1-1.8 0-3.5', NO)],
  berryMilk: () => [P('M7 9h10v11a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 20z', { wash: '#f6b8c8' }), P('M7 9l2-4.5h6L17 9z', { wash: W_ }), P('M14 4.5V2', NO), C(12, 15, 2.6, { wash: CORAL })],
  cookie: () => [C(12, 12, 8.5, { wash: '#e6b878' }), ...[[9, 9], [14.5, 8.5], [8.5, 14.5], [13.5, 15], [16.5, 12.5]].map(([x, y]) => C(x, y, 1.3, { line: 'none', wash: '#7a5034' }))],
  lemonade: () => [P('M4.5 6h12.5l-1.7 15.5H6.2z', { wash: '#f7e27a' }), C(18, 6.5, 4.2, { wash: '#fff6b8' }), C(18, 6.5, 1.9, { line: 'none', wash: '#ffd23e' }), P('M9.5 6 11 1.5', NO)],
  muffin: () => [P('M6 13h12l-1.5 8h-9z', { wash: '#f2c27a' }), P('M9.5 13l.4 8M14.5 13l-.4 8', NO), P('M4.5 13c0-4.5 3.2-7.5 7.5-7.5s7.5 3 7.5 7.5z', { wash: '#c9b8f0' }), C(9, 10, 1.3, { line: 'none', wash: '#5a4ab0' }), C(13.5, 8.5, 1.3, { line: 'none', wash: '#5a4ab0' }), C(15.5, 11, 1.3, { line: 'none', wash: '#5a4ab0' })],
  smoothie: () => [P('M7 8h10l-1.2 13H8.2z', { wash: '#ffa98a' }), P('M6 8a6 4.5 0 0 1 12 0z', { wash: W_ }), P('M13 4l2.5-3', NO), C(10, 14, 1.6, { line: 'none', wash: GOLD })],
  cheesecake: () => [P('M3 17v-5l15-6 3 2v9z', { wash: '#faeab8' }), P('M3 17h18v3H3z', { wash: '#d9a35f' }), P('M3 12h18M18 6v6', NO), C(17.5, 5, 2, { wash: CORAL })],
  bubbleTea: () => [P('M6.5 8h11l-1.5 13.5h-8z', { wash: '#ead2b0' }), P('M5 8h14', NO), P('M12.5 8l2-6.5h2.5', NO), ...[[9.5, 18.5], [12, 19], [14.5, 18.5], [11, 16.3], [13.5, 16.3]].map(([x, y]) => C(x, y, 1.15, { line: 'none', wash: '#5a3a2a' }))],
  waffle: () => [P('M4 4h16v16H4z', { wash: '#f0c060' }), P('M9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16', NO), P('M10.5 10.5h3v3h-3z', { line: 'none', wash: '#fff3b0' })],
  parfait: () => [P('M4.5 4.5h15l-2.3 10.5H6.8z', { wash: '#fff6f8' }), P('M5.6 7h12.8l-.4 2H6zM6.4 11h11.2l-.4 2.2H6.8z', { line: 'none', wash: '#f58aa8' }), P('M12 15v6M7.5 21.5h9', NO), C(12, 3.3, 2.3, { wash: CORAL })],
  butter: () => [P('M4 11l4-4h12v8l-4 4H4z', { wash: '#ffe39a' }), P('M4 15h12v4H4z', { line: 'none', wash: W_ }), P('M4 11h12v8M16 11l4-4M4 15h12', NO)],
};
// ── 지하 던전 유물 (shared/abyss.js ABYSS_RELICS, 하나하나) ──
const ABYSS_RELIC = {
  // 두 번째 숨: 다시 뛰는 심장
  breath: () => [P('M12 20.5C5 15.5 2.5 12 2.5 8.5A4.8 4.8 0 0 1 12 6.5a4.8 4.8 0 0 1 9.5 2c0 3.5-2.5 7-9.5 12z', { wash: '#f79a9a' }), P('M6.5 11.5h3l1.5-3 2 5.5 1.3-2.5h3.2', NO)],
  // 흡혈 이빨: 송곳니와 핏방울
  fang: () => [P('M5 3.5h11c0 6-1.6 13.5-5.5 17.5C6.6 17 5 9.5 5 3.5z', { wash: '#fff6e6' }), P('M8.5 7c.3 3.2 1 6 2 8.5', NO), P('M18.5 12.5c1.6 2.1 2.6 3.6 2.6 4.9a2.6 2.6 0 0 1-5.2 0c0-1.3 1-2.8 2.6-4.9z', { wash: '#e8505a' })],
  // 가시 갑옷: 가시 돋은 가슴막이
  thorn: () => [P('M6 6.5 9 4h6l3 2.5 2 3-2.5 2.5V20h-11v-8L4 9.5z', { wash: '#a9c4a4' }), P('M12 8v9M9 4c.5 2 1.5 3 3 3s2.5-1 3-3', NO), P('M4.5 14.5 2 13.5M5 18.5l-2.8.8M19.5 14.5l2.5-1M19 18.5l2.8.8', NO)],
  // 반딧불 등불: 초롱 속 반딧불
  lamp: () => [P('M9 4.5a3 3 0 0 1 6 0', NO), P('M7 4.5h10V7H7z', { wash: WOOD }), P('M7.5 7h9l1 10.5h-11z', { wash: '#fff3a8' }), P('M6 17.5h12V21H6z', { wash: WOOD }), C(12, 12.3, 2.3, { wash: '#b9e85a' })],
  // 행운의 동전: 별이 새겨진 금화
  coin: () => [C(12, 12, 9.3, { wash: GOLD }), P('M12 6.8l1.5 3.3 3.6.4-2.7 2.4.8 3.5-3.2-1.9-3.2 1.9.8-3.5-2.7-2.4 3.6-.4z', { wash: '#fff6c8' })],
};
const relicCache = new Map();
// 지하 던전 유물 하나 (유물 id)
export function abyssRelicSvg(id) {
  if (!relicCache.has(id)) { const n = ABYSS_RELIC[id]?.(); relicCache.set(id, n ? svg(n, `relic-${id}`, undefined) : undefined); }
  return relicCache.get(id);
}
const foodCache = new Map();
// 음식·과일 하나 (과일 id · 버거 재료 id · 'cheese' · 'butter' · 카페 메뉴 id)
export function foodSvg(k) {
  if (!foodCache.has(k)) { const n = FOOD[k]?.(); foodCache.set(k, n ? svg(n, `food-${k}`, undefined) : undefined); }
  return foodCache.get(k);
}
