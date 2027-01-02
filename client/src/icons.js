// 화면 버튼 그림 (lucide 선을 색연필 느낌으로 다시 그림). ICO.이름 = <svg> 문자열, innerHTML 에 그대로 넣는다
// index.html 의 <i data-ico="이름"></i> 은 fillIcons() 가 그림으로 바꾼다
import {
  Menu, X, Minus, Plus, Swords, Video, TreeDeciduous, ChevronsUp, ChevronsDown, RefreshCw, Crosshair, ArrowLeft,
  HandHelping, DoorOpen, Scissors, Shirt, Hammer, Landmark, Store, Armchair, Flower, Flower2, Pill, Apple,
  Ribbon, Lock, MessageCircle, Bot, ShoppingCart, FlaskConical, Anvil, Palette, Package, HeartHandshake, House, Tent,
  Sparkles, Axe, Fish, Bug, Shovel, Pickaxe, Droplets, Balloon, Sun, Keyboard, ArrowDownWideNarrow, ClipboardList, Coffee, BookOpen, Joystick, Gift,
  ArrowLeftRight, Send, Snail, Wind,
  Brush, Eraser, ImageUp, Undo2, Trash2, PaintBucket, Heart, Trophy, Target, Shield, ChevronDown, Navigation, WandSparkles, RotateCw, Check,
} from 'lucide';
import { trace } from './path-trace.js';

// 색연필 선: lucide 선을 따라 다시 긋는다 (굵기 W 로 고르게)
// 열린 획은 양 끝 TAPER 만큼 가늘어지고, 선 가운데는 살짝 떨린다. 연필 결·가장자리 떨림은 #lu-pencil 필터
// 선은 currentColor, 닫힌 면 안은 COLORS 의 파스텔 색연필로 비스듬한 결을 살짝 어긋나게 칠한다 (#lu-wash)
const W = 2.25, R = W / 2, TAPER = 3, NS = 'http://www.w3.org/2000/svg';
const host = document.createElementNS(NS, 'svg');
host.setAttribute('aria-hidden', 'true');
host.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
export const DEFS = `<defs><filter id="lu-pencil" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="w"/>
<feDisplacementMap in="SourceGraphic" in2="w" scale="0.45" xChannelSelector="R" yChannelSelector="G" result="d"/>
<feTurbulence type="fractalNoise" baseFrequency="1.7" numOctaves="2" seed="3" result="g"/>
<feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1.6 0 0 0 1.75" result="ga"/>
<feComposite in="d" in2="ga" operator="in"/>
</filter>
<filter id="lu-wash" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="0.3 2.2" numOctaves="2" seed="5" result="h"/>
<feColorMatrix in="h" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.2 0 0 0 1.8" result="ha"/>
<feComposite in="SourceGraphic" in2="ha" operator="in"/>
</filter></defs>`;
host.innerHTML = DEFS;
document.body.append(host);

const f = (v) => +v.toFixed(2);
const dot = (x, y, r) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`;

// path d → 하위 경로들 [{ d, closed }] (각각 절대 M 으로 시작)
const ARGS = { m: 2, l: 2, t: 2, h: 1, v: 1, c: 6, s: 4, q: 4, a: 7, z: 0 };
function subpaths(d) {
  const tok = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g);
  const out = [];
  let cur, cmd = '', x = 0, y = 0, sx = 0, sy = 0, i = 0, fresh = false;
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++];
    else if (cmd === 'z' || cmd === 'Z') break;
    const lc = cmd.toLowerCase(), rel = cmd === lc, n = ARGS[lc];
    const a = tok.slice(i, i + n).map(Number);
    i += n;
    if (lc === 'z') { cur.d += 'Z'; cur.closed = true; x = sx; y = sy; fresh = true; continue; }
    if (lc === 'm') {
      x = rel ? x + a[0] : a[0]; y = rel ? y + a[1] : a[1]; sx = x; sy = y;
      out.push((cur = { d: `M${x} ${y}`, closed: false })); fresh = false;
      cmd = rel ? 'l' : 'L';
      continue;
    }
    if (fresh) { out.push((cur = { d: `M${x} ${y}`, closed: false })); fresh = false; }
    cur.d += cmd + a.join(' ');
    if (lc === 'h') x = rel ? x + a[0] : a[0];
    else if (lc === 'v') y = rel ? y + a[0] : a[0];
    else { x = rel ? x + a[n - 2] : a[n - 2]; y = rel ? y + a[n - 1] : a[n - 1]; }
  }
  return out;
}

// 도형 하나 → path d
function toPath(tag, a) {
  const n = (k, v = 0) => (a[k] == null ? v : Number(a[k]));
  if (tag === 'path') return a.d;
  if (tag === 'circle' || tag === 'ellipse') {
    const cx = n('cx'), cy = n('cy'), rx = n('rx', n('r')), ry = n('ry', n('r'));
    return `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
  }
  if (tag === 'line') return `M${n('x1')} ${n('y1')}L${n('x2')} ${n('y2')}`;
  if (tag === 'polyline' || tag === 'polygon') return `M${a.points.trim()}${tag === 'polygon' ? 'Z' : ''}`;
  if (tag === 'rect') {
    const x = n('x'), y = n('y'), w = n('width'), h = n('height');
    const rx = Math.min(n('rx', n('ry')), w / 2), ry = Math.min(n('ry', n('rx')), h / 2);
    if (!rx) return `M${x} ${y}h${w}v${h}h${-w}Z`;
    return `M${x + rx} ${y}h${w - 2 * rx}a${rx} ${ry} 0 0 1 ${rx} ${ry}v${h - 2 * ry}a${rx} ${ry} 0 0 1 ${-rx} ${ry}h${-(w - 2 * rx)}a${rx} ${ry} 0 0 1 ${-rx} ${-ry}v${-(h - 2 * ry)}a${rx} ${ry} 0 0 1 ${rx} ${-ry}Z`;
  }
  return '';
}

// 하위 경로 하나 → 색연필 획 { body: 고른 굵기 선, tips: 가늘어지는 양 끝 }
function pencil({ d, closed }, seed) {
  const { len: L, at } = trace(d);
  const p0 = at(0), p1 = at(L);
  if (L < 0.1) return { body: '', tips: dot(p0.x, p0.y, R), fill: false };
  if (Math.hypot(p1.x - p0.x, p1.y - p0.y) < 0.02) closed = true;
  const T = closed ? 0 : Math.min(TAPER, L * 0.2); // 짧은 획은 조금만 가늘게 (많이 줄이면 ＋ − 십자가가 별처럼 뾰족하고 흐려진다)
  const width = (s) => {
    if (!T) return 1;
    const u = Math.min(1, Math.min(s, L - s) / T);
    return 0.5 + 0.5 * u * u * (3 - 2 * u);
  };
  // 떨림: 닫힌 획은 한 바퀴에 딱 맞는 물결이라 이음매가 없다
  const k1 = (2 * Math.PI * (closed ? Math.max(1, Math.round(L / 5)) : L / 5)) / L;
  const k2 = (2 * Math.PI * (closed ? Math.max(2, Math.round(L / 2.2)) : L / 2.2)) / L;
  const ph1 = seed * 1.7, ph2 = seed * 2.9;
  // s 자리의 떨린 가운데 점과 그 법선
  const pt = (s) => {
    const p = at(s), a = at(s - 0.15), b = at(s + 0.15);
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len, off = 0.12 * Math.sin(k1 * s + ph1) + 0.05 * Math.sin(k2 * s + ph2);
    return { x: p.x + nx * off, y: p.y + ny * off, nx, ny };
  };
  // 가운데: 굵기 W 로 고른 선 (둥근 끝이 가늘어지는 끝과 이어진다)
  const pts = [];
  for (let s = T; ; s = Math.min(L - T, s + 0.4)) { pts.push(pt(s)); if (s >= L - T) break; }
  const body = pts.map((p, i) => `${i ? 'L' : 'M'}${f(p.x)} ${f(p.y)}`).join('') + (closed ? 'Z' : '');
  // 양 끝: 끝으로 갈수록 가늘어지는 조각 + 끝의 작은 둥근 점 (방향을 모두 같게 해서 겹쳐도 비지 않는다)
  let tips = '';
  if (T) for (const [from, to] of [[0, T], [L, L - T]]) {
    const l = [], r = [];
    for (let i = 0; i <= 10; i++) {
      const s = from + ((to - from) * i) / 10, p = pt(s), w = R * width(s);
      l.push([p.x + p.nx * w, p.y + p.ny * w]); r.push([p.x - p.nx * w, p.y - p.ny * w]);
    }
    let poly = [...l, ...r.reverse()];
    let area = 0;
    for (let i = 0; i < poly.length; i++) { const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length]; area += x1 * y2 - x2 * y1; }
    if (area > 0) poly = poly.reverse();
    const e = pt(from);
    tips += poly.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('') + 'Z' + dot(e.x, e.y, R * width(from));
  }
  // 칠할 면: 닫힌 획, 또는 양 끝이 가깝고 넓은 면을 감싸는 열린 획 (플라스크·수레처럼 입구가 살짝 열린 것)
  let fill = closed;
  if (!fill && Math.hypot(p1.x - p0.x, p1.y - p0.y) < L * 0.4) {
    let area = 0;
    for (let i = 0; i < 24; i++) { const a = at((L * i) / 24), b = at((L * (i + 1)) / 24); area += a.x * b.y - b.x * a.y; }
    area += p1.x * p0.y - p0.x * p1.y;
    fill = Math.abs(area / 2) > 6;
  }
  return { body, tips, fill };
}

// 도형 속성 wash: 그 도형 면 색 (없으면 color, 'none' 이면 안 칠함) · line: 'none' 이면 선 없이 면만
export const svg = (node, name, color) => {
  let body = '', tips = '', fills = '', seed = [...name].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) % 997;
  const wash = new Map(); // 면 색 → 칠할 곳
  for (const [tag, attrs] of node) {
    const wc = attrs.wash ?? color;
    for (const sp of subpaths(toPath(tag, attrs))) {
      if (attrs.line === 'none') { if (wc && wc !== 'none') wash.set(wc, (wash.get(wc) ?? '') + sp.d); continue; }
      const p = pencil(sp, seed++);
      body += p.body; tips += p.tips;
      if (p.fill && wc && wc !== 'none') wash.set(wc, (wash.get(wc) ?? '') + sp.d);
    }
    if (attrs.fill && attrs.fill !== 'none') fills += `<path d="${toPath(tag, attrs)}"/>`; // 속이 칠해진 점 (팔레트 물감 등)
  }
  const ws = [...wash].map(([c, d]) => `<path d="${d}" fill="${c}" opacity="0.85" transform="rotate(35 12 12) translate(0.5 0.6)"/>`).join('');
  return `<svg class="ico lu" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ws ? `<g filter="url(#lu-wash)" transform="rotate(-35 12 12)">${ws}</g>` : ''}<g filter="url(#lu-pencil)"><path d="${body}" fill="none" stroke="currentColor" stroke-width="${W}" stroke-linecap="round" stroke-linejoin="round"/><path d="${tips}"/>${fills}</g></svg>`;
};

// lucide 에 없는 그림: 같은 규칙(24×24 · 선 2 · 둥근 끝)으로 직접 그림
// 발바닥: 바로 선 큰 발볼과 발가락 넷 (작은 글자 옆에서도 뭉치지 않게)
export const PAW = [['path', { d: 'M12 11.5c3.8 0 6.8 3.5 6.8 6.5 0 2-1.5 3.3-3.3 3.3-1.3 0-2.2-.6-3.5-.6s-2.2.6-3.5.6c-1.8 0-3.3-1.3-3.3-3.3 0-3 3-6.5 6.8-6.5z' }], ['ellipse', { cx: '3.7', cy: '10.5', rx: '1.9', ry: '2.5' }], ['ellipse', { cx: '8.7', cy: '5.3', rx: '2.1', ry: '2.8' }], ['ellipse', { cx: '15.3', cy: '5.3', rx: '2.1', ry: '2.8' }], ['ellipse', { cx: '20.3', cy: '10.5', rx: '1.9', ry: '2.5' }]];
const CUSTOM = {
  // 대회전 (대검사 스킬): 비스듬히 든 대검 둘레로 휘두른 자국이 한 바퀴
  greatSpin: [['path', { d: 'M8.5 12.5L16 5L21 3L19 8L11.5 15.5z', wash: '#e3e9f0' }], ['path', { d: 'M6.5 11.5l6 6M8.5 15.5L4 20', wash: 'none' }], ['path', { d: 'M2.5 9.5a9.5 9.5 0 0 1 7-7', wash: 'none' }], ['path', { d: 'M21.5 13.5a9.5 9.5 0 0 1-6 7.5', wash: 'none' }]],
  // 연속 베기 (쌍검사 스킬): 크기가 다른 벤 자국 세 줄 (감싼 면으로 그리면 까맣게 뭉친다)
  twinFlurry: [['path', { d: 'M2.5 10C7 9.5 10 6.5 10.5 2', wash: 'none' }], ['path', { d: 'M3.5 18C11.5 17 17.5 11 18 3', wash: 'none' }], ['path', { d: 'M13 21C17.5 20 20.5 17 21.5 12.5', wash: 'none' }]],
  // 방어태세 (기사 스킬): 큰 방패 앞에 겹쳐 선 막 하나
  knightStance: [['path', { d: 'M9 3L15.5 5.5V11c0 5-2.5 8-6.5 10C5 19 2.5 16 2.5 11V5.5z', wash: '#e0b07a' }], ['path', { d: 'M9 8v7M6 11.5h6', wash: 'none' }], ['path', { d: 'M18.5 3.5c3.5 5 3.5 12-1.5 17', wash: 'none' }]],
  // 전사 Lv 40. 도발 (기사): 느낌표가 든 방패와 양옆으로 울리는 소리
  taunt: [['path', { d: 'M12 4L18.2 6.4V12c0 4.600-2.500 7.600-6.200 9.500C8.300 19.600 5.800 16.600 5.800 12V6.400z', wash: '#f2705e' }], ['path', { d: 'M12 8.500v4.800M12 16.800v.3', wash: 'none' }], ['path', { d: 'M2.500 7.500v8M21.500 7.500v8', wash: 'none' }]],
  // 도발당한 몬스터 머리 위 (monsters/taunt.js): 방패와 느낌표만 크게
  tauntMark: [['path', { d: 'M12 2L20.500 5V11.500c0 5.500-3.500 8.800-8.500 10.500-5-1.700-8.500-5-8.500-10.500V5z', wash: '#ff5a44' }], ['path', { d: 'M12 7v6M12 16.900v.4', wash: 'none' }]],
  // 파쇄참 (대검사): 땅에 내리꽂힌 대검과 갈라진 금
  greatCrash: [['path', { d: 'M9 8h6v7.500L12 19l-3-3.500z', wash: '#dfe6ee' }], ['path', { d: 'M7 8h10M12 8V2.500', wash: 'none' }], ['path', { d: 'M9 20.500L5.500 18.500 2 21M15 20.500l3.500-2 3.500 2.500', wash: 'none' }]],
  // 신속 (쌍검사): 엇갈린 두 칼과 뒤로 흐르는 바람
  swiftness: [['path', { d: 'M8 3l12.5 13M20.500 3L8 16', wash: 'none' }], ['path', { d: 'M17 19.500l5-5M11.500 19.500l-5-5', wash: 'none' }], ['path', { d: 'M1.500 5h4M1.500 10h5M1.500 20h5', wash: 'none' }]],
  // 강철 갑옷 (기사): 은빛 가슴 갑옷
  steelArmor: [['path', { d: 'M7.500 3L3 6v5.500l3 1.500v6.500c4 2 8 2 12 0V13l3-1.500V6l-4.500-3c-1.500 3-7.500 3-9 0z', wash: '#c3cedb' }], ['path', { d: 'M12 9.500v7', wash: 'none' }]],
  // 집념 (대검사): 꽉 쥔 주먹과 버티는 땅
  tenacity: [['path', { d: 'M5 7.500C5 5 7 4 9 4h7c2.500 0 4 1.500 4 4v4.500c0 3-2 5-5 5H9.500C6.500 17.500 5 15.500 5 13z', wash: '#ffc9a0' }], ['path', { d: 'M10 4.500V9M15 4.500V9M5.500 11.500H13', wash: 'none' }], ['path', { d: 'M4 21.500h16', wash: 'none' }]],
  // 흐름 (쌍검사): 위로 갈수록 길어지는 물결 셋
  flow: [['path', { d: 'M2 6c3.500-4 6.500 4 10 0s6.500 4 10 0', wash: 'none' }], ['path', { d: 'M2 13c3-4 5.500 4 8.500 0s4 2.500 6 1', wash: 'none' }], ['path', { d: 'M2 20c2.500-3.500 5 3 8.500 0', wash: 'none' }]],
  // 몰아치기 (쌍검사 특성): 연달아 나가는 화살촉 셋
  rush: [['path', { d: 'M2.500 5l6 7-6 7M9 5l6 7-6 7M15.500 5l6 7-6 7', wash: 'none' }]],
  // 궁수 Lv 40. 멀티샷 (궁사): 과녁 셋을 꺾어 가며 꿰는 화살
  multiShot: [['path', { d: 'M2.5 20.5L7 8L16.500 15.500L20.500 4', wash: 'none' }], ['path', { d: 'M16.500 5.500l4-2 1.500 4.300', wash: 'none' }], ['circle', { cx: '7', cy: '7.500', r: '3', wash: '#7dd6ff' }], ['circle', { cx: '16.500', cy: '16.500', r: '3', wash: '#7dd6ff' }]],
  // 빠른 준비 (궁사): 당긴 활과 시계 바늘
  quickDraw: [['path', { d: 'M5 2.500c8 3 8 16 0 19', wash: 'none' }], ['path', { d: 'M5 2.500L2.500 12 5 21.500', wash: 'none' }], ['circle', { cx: '17.500', cy: '12', r: '4.800', wash: '#ffe08a' }], ['path', { d: 'M17.500 9.500V12l1.800 1.300', wash: 'none' }]],
  // 퀵로딩 (석궁수): 빙 도는 화살표 안의 볼트
  quickLoad: [['path', { d: 'M20.500 9A9 9 0 1 0 21 13.500', wash: 'none' }], ['path', { d: 'M21.500 3.500V9H16', wash: 'none' }], ['path', { d: 'M12 6.500l3 4h-1.700V17h-2.600v-6.500H9z', wash: '#ffc861' }]],
  // 과열 (퀵로딩이 끝난 뒤): 불꽃과 김
  heat: [['path', { d: 'M12 2.500c1 4 6 6 6 11.500a6 6 0 0 1-12 0c0-3 1.500-4 2.500-6 1 1 1.500 2 1.500 3 1.500-2 2.500-5 2-8.500z', wash: '#ff6a4a' }], ['path', { d: 'M2.500 21.500h19', wash: 'none' }]],
  // 럭샷 (석궁수): 네 잎 클로버
  luckyShot: [['path', { d: 'M12 11C6 11 4.500 8.500 5 6s4-3 7 0c3-3 6.500-2.500 7 0s-1 5-7 5z', wash: '#7fd98a' }], ['path', { d: 'M12 11c-6 0-7.500 2.500-7 5s4 3 7 0c3 3 6.500 2.500 7 0s-1-5-7-5z', wash: '#7fd98a' }], ['path', { d: 'M12 12.500c0 4 1 7 3 9.500', wash: 'none' }]],
  // 애로우붐 (사냥꾼): 화살 끝에서 터지는 불꽃
  arrowBoom: [['path', { d: 'M15.500 1.500l1.300 4.200 4.700-1.200-2.500 4 3.500 2.700-4.400.8.300 4.500-3.500-2.800-3.400 3-.1-4.600-4.400-.8 3.700-2.700-2.300-3.900 4.600 1z', wash: '#ffb347' }], ['path', { d: 'M2.500 21.500L9.500 14.500M2.500 17v4.500H7', wash: 'none' }]],
  // 사냥매 (사냥꾼): 갈고리 부리 매의 옆얼굴
  hawk: [['path', { d: 'M3.500 21.500C2 18 1.500 15 1.500 12C1.500 6.500 5.500 3 10.500 3c3 0 5 1.200 6.500 3.200c3.600.4 5.800 3.300 5 8.800c-1.300-1.700-3-2.300-5.500-2c-.6 3 .5 5.500 3 8.500z', wash: '#a9bccb' }], ['path', { d: 'M3 16c4.500.8 8.500-.4 12.500-2.800-.3 2.800.6 5 2.300 7.300H4.300z', wash: '#fbf8f0', line: 'none' }], ['path', { d: 'M15 6.300c4.800-.4 7.500 2.700 6.800 7.700-1.300-1.200-3.300-1.600-6.800-1.200z', wash: '#f6c445', line: 'none' }], ['path', { d: 'M8 7l5.500 2.200M11.200 11.600v.5', wash: 'none' }]],
  // 보호막 (체력 막대 끝에 달린 작은 방패): 작게 보이므로 방패 하나만 크게
  barrier: [['path', { d: 'M12 2.5L20.5 5.5V11.5c0 5-3.5 8.5-8.5 10-5-1.5-8.5-5-8.5-10V5.5z', wash: '#6fbdec' }]],
  // 힐러 스킬: 힐 = 십자 표시가 든 하트 · 환영 = 둥근 문과 위로 오르는 화살표 · 축복 = 머리 위 고리와 빛나는 별 · 환대 = 리본 맨 선물 주머니
  heal: [['path', { d: 'M12 21C6 16.5 2.5 13 2.5 8.6A5 5 0 0 1 12 6.4a5 5 0 0 1 9.5 2.2C21.5 13 18 16.5 12 21z', wash: '#7fd98a' }], ['path', { d: 'M12 8v9M7.5 12.5h9', wash: 'none' }]],
  welcome: [['path', { d: 'M2 21.5V10a6.2 6.2 0 0 1 12.4 0v11.5z', wash: '#e0a566' }], ['path', { d: 'M10.4 14.2v.6', wash: 'none' }], ['path', { d: 'M19.5 17V5M16.5 8.2L19.5 5l3 3.2', wash: 'none' }]],
  bless: [['ellipse', { cx: '12', cy: '4.6', rx: '8', ry: '3', wash: '#fff3b0' }], ['path', { d: 'M12 9.5l2 4 4.5.6-3.3 3 .8 4.4-4-2.1-4 2.1.8-4.4-3.3-3 4.5-.6z', wash: '#ffd45e' }]],
  // 다수 회복 (사제 스킬): 큰 하트와 그 옆에 더하기 둘
  healAll: [['path', { d: 'M10 21C5 17 2 14 2 10.4A4.2 4.2 0 0 1 10 8.6a4.2 4.2 0 0 1 8 1.8C18 14 15 17 10 21z', wash: '#7fd98a' }], ['path', { d: 'M19 2v5M16.5 4.5h5', wash: 'none' }], ['path', { d: 'M20 16.5v5M17.5 19h5', wash: 'none' }]],
  // 음유시인: 용기의 노래 = 큰 음표와 위로 오르는 화살표 · 신나는 가락 = 이어진 음표 둘
  braveSong: [['path', { d: 'M10 17V3l5 3.5', wash: 'none' }], ['ellipse', { cx: '6.2', cy: '17.2', rx: '4', ry: '3.4', wash: '#ff7a6b' }], ['path', { d: 'M18.5 21V11M15 14.5l3.5-3.5 3.5 3.5', wash: 'none' }]],
  // 신속의 노래: 바람줄 셋을 끌며 나아가는 음표
  swiftSong: [['path', { d: 'M16.5 17V3l5 3.5', wash: 'none' }], ['ellipse', { cx: '12.7', cy: '17.2', rx: '4', ry: '3.4', wash: '#56d8c0' }], ['path', { d: 'M4.5 5.5h7M2 11h7.5M3 17h2.5', wash: 'none' }]],
  tune: [['path', { d: 'M9 17V5.5L20.5 3v11.5', wash: 'none' }], ['ellipse', { cx: '5.6', cy: '17.6', rx: '3.6', ry: '3.2', wash: '#8fd4fb' }], ['ellipse', { cx: '17', cy: '15.2', rx: '3.6', ry: '3.2', wash: '#8fd4fb' }]],
  // 심판의 일격 (성전사 스킬): 땅을 내려찍는 메이스와 튀는 금
  // Lv 40 힐러. 축원: 위에서 내려오는 빛과 금빛 반짝임 · 풍요의 오라: 파란 마나 방울과 발밑 오라 · 치유의 노래: 초록 음표와 더하기 · 연주 숙련: 점점 크게 퍼지는 소리 · 성령 축복: 빛을 받아 커진 메이스 · 빛의 기운: 빛을 두른 메이스
  wish: [['path', { d: 'M12 6.500l2.300 5.200 5.200 2.300-5.200 2.300L12 21.500l-2.300-5.200L4.500 14l5.200-2.300z', wash: '#ffe27a' }], ['path', { d: 'M12 1.500v2.500M5 2.500l1.500 2.500M19 2.500l-1.500 2.500', wash: 'none' }]],
  plenty: [['path', { d: 'M12 2c3.500 4.500 5.500 7 5.500 10a5.500 5.500 0 0 1-11 0c0-3 2-5.500 5.500-10z', wash: '#6fbdec' }], ['path', { d: 'M2.500 16.500c1.500 3.500 5 5.500 9.500 5.500s8-2 9.500-5.500', wash: 'none' }]],
  healSong: [['path', { d: 'M10 17V3l5 3.500', wash: 'none' }], ['ellipse', { cx: '6.200', cy: '17.200', rx: '4', ry: '3.400', wash: '#5fdc78' }], ['path', { d: 'M18.500 11v8M14.500 15h8', wash: 'none' }]],
  songMastery: [['path', { d: 'M9 17V4l4.500 3', wash: 'none' }], ['ellipse', { cx: '5.500', cy: '17.200', rx: '3.700', ry: '3.200', wash: '#86d6ff' }], ['path', { d: 'M16 9c1.500 2 1.500 4.500 0 6.500M19.500 5.500c3 4 3 9.500 0 13.500', wash: 'none' }]],
  holyBless: [['path', { d: 'M12 22v-8', wash: 'none' }], ['path', { d: 'M12 2l5.500 3.500v5.500L12 14.500 6.500 11V5.500z', wash: '#fff1b8' }], ['path', { d: 'M3 14.500v5M.500 17h5M21 12.500v5M18.500 15h5', wash: 'none' }]],
  lightAura: [['path', { d: 'M13.500 10.500L21 3', wash: 'none' }], ['path', { d: 'M9 6l5 1.500 1.500 5-4 4-5-1.500-1.500-5z', wash: '#ffd592' }], ['path', { d: 'M4.500 19.500L2.500 21.500M10.500 20v2.500M17 16.500l2 2M3 7.500L1.500 6', wash: 'none' }]],
  maceSlam: [['path', { d: 'M12.5 10.5L20.5 2.5', wash: 'none' }], ['path', { d: 'M8.5 5.5l5 1.5 1.5 5-4 4-5-1.5-1.5-5z', wash: '#e6b06a' }], ['path', { d: 'M2.5 21h19M17 17l3-2.5M3 17.5L2 15', wash: 'none' }]],
  // 응징의 돌격 (성전사 스킬): 바람줄을 끌며 나아가는 메이스 머리와 마구 휘두른 자국 둘
  maceRush: [['path', { d: 'M12.5 13.5L5 21', wash: 'none' }], ['path', { d: 'M13.5 5.5l5.5 1 1.5 5.5-4.5 4.5-5.5-1.5L9 9.5z', wash: '#e6b06a' }], ['path', { d: 'M2 12.5C2.5 7 6 3 11 2M22 17.5c-1.6 2.6-4 4.2-7.5 4.5', wash: 'none' }]],
  // 보호 (사제 스킬): 십자가 새겨진 하늘빛 방패
  protect: [['path', { d: 'M12 2.5L20.5 5.5V11.5c0 5-3.5 8.5-8.5 10-5-1.5-8.5-5-8.5-10V5.5z', wash: '#8fd4fb' }], ['path', { d: 'M12 7.5v8.5M8 11.5h8', wash: 'none' }]],
  hospitality: [['path', { d: 'M8 9h8c3.5 3 5 6 4.5 9-.3 2-1.5 3-3.5 3H7c-2 0-3.2-1-3.5-3C3 15 4.5 12 8 9z', wash: '#ff9fb6' }], ['path', { d: 'M8 9C7 6.5 6.5 5 6 3l3.5 1.5L12 3l2.5 1.5L18 3c-.5 2-1 3.5-2 6', wash: '#ffd45e' }], ['path', { d: 'M12 11.5v7.5M8.2 15.2h7.6', wash: 'none' }]],
  // 백발백중 (궁사 스킬): 과녁 한가운데에 꽂힌 화살
  sureShot: [['circle', { cx: '10', cy: '14', r: '8.5', wash: '#ffd45e' }], ['circle', { cx: '10', cy: '14', r: '4.4', wash: '#f2705e', line: 'none' }], ['path', { d: 'M10 14L20.5 3.5', wash: 'none' }], ['path', { d: 'M16.5 7.5V3.5M16.5 7.5h4', wash: 'none' }]],
  // 야성 해방 (사냥꾼 스킬): 귀를 세운 개 얼굴과 그 옆 위로 오르는 화살표
  dogCall: [['path', { d: 'M2.5 4L7 7h5l4.5-3v9.5L12.5 20h-6L2.5 13.5z', wash: '#d49a56' }], ['path', { d: 'M6.8 12v.4M12.2 12v.4M9.5 16.2v.3', wash: 'none' }], ['path', { d: 'M20.5 20V9M17.8 11.6L20.5 9l2.7 2.6', wash: 'none' }]],
  // 불꽃 폭발 (화염술사 스킬): 사방으로 뾰족뾰족 터지는 불, 속은 노랑
  fireNova: [['path', { d: 'M12 1.5l2.6 5.2 5.2-2.3-1.9 5.3 4.6 2.8-4.9 2.5 1.8 5.2-5-1.9L12 22.5l-2.4-4.2-5 1.9 1.8-5.2-4.9-2.5 4.6-2.8-1.9-5.3 5.2 2.3z', wash: '#f2702c' }], ['circle', { cx: '12', cy: '12.4', r: '3', wash: '#ffd84a', line: 'none' }]],
  // 아이스스톰 (빙결술사 스킬): 큰 눈꽃 둘레를 도는 바람 두 줄
  iceStorm: [['circle', { cx: '12', cy: '12', r: '6.5', wash: '#9fdcff', line: 'none' }], ['path', { d: 'M12 6v12M6.8 9l10.4 6M6.8 15l10.4-6', wash: 'none' }], ['path', { d: 'M2.5 13.5a9.6 9.6 0 0 1 12-11', wash: 'none' }], ['path', { d: 'M21.5 10.5a9.6 9.6 0 0 1-12 11', wash: 'none' }]],
  // 방전 (전격술사 스킬): 큰 번개와 그 둘레로 퍼지는 물결
  discharge: [['path', { d: 'M15 1.8L4.8 13.6h5.6L8.6 22.2 19.2 9.8h-5.8z', wash: '#ffd84a' }], ['path', { d: 'M2.6 9A9.8 9.8 0 0 1 7 3M21.4 15A9.8 9.8 0 0 1 17 21', wash: 'none' }]],
  // ── Lv 40 마법사 스킬 ──
  // 플레어 (화염술사): 흩어지는 작은 불꽃 셋, 가운데가 가장 크다
  flare: [['path', { d: 'M12 2c3.2 3.6 4.8 6.2 4.8 8.6a4.8 4.8 0 0 1-9.600 0C7.200 8.200 8.800 5.600 12 2z', wash: '#f2702c' }], ['circle', { cx: '12', cy: '11', r: '2.200', wash: '#ffd84a', line: 'none' }], ['path', { d: 'M5.500 12.500c2 2.400 3 4 3 5.600a3 3 0 0 1-6 0c0-1.600 1-3.200 3-5.600z', wash: '#ffb347' }], ['path', { d: 'M18.500 12.500c2 2.400 3 4 3 5.600a3 3 0 0 1-6 0c0-1.600 1-3.200 3-5.600z', wash: '#ffb347' }]],
  // 열기 (화염술사 패시브): 달아오른 불덩이와 바깥으로 번지는 열 (넓어지는 폭발)
  heatUp: [['circle', { cx: '12', cy: '12', r: '6.800', wash: '#f2702c' }], ['circle', { cx: '12', cy: '12', r: '3.200', wash: '#ffd84a', line: 'none' }], ['path', { d: 'M18.300 5.700l2.900-2.900M5.700 5.700L2.800 2.800M18.300 18.300l2.900 2.900M5.700 18.300l-2.900 2.900', wash: 'none' }], ['path', { d: 'M21.200 6.300V2.800h-3.500M2.800 6.300V2.800h3.500M21.200 17.700v3.500h-3.500M2.800 17.700v3.500h3.500', wash: 'none' }]],
  // 아이스 니들 (빙결술사): 한쪽으로 나란히 날아가는 얼음 가시 셋
  iceNeedle: [['path', { d: 'M5.0 4.3L11.1 6.1L19.0 19.7L6.2 10.5z', wash: '#9fdcff' }], ['path', { d: 'M2.7 13.1L7.0 13.6L11.2 22.4L2.9 17.4z', wash: '#d4f1ff' }], ['path', { d: 'M14.0 2.9L18.3 3.5L22.5 12.3L14.1 7.2z', wash: '#d4f1ff' }]],
  // 한기 (빙결술사 패시브): 꽁꽁 언 얼음덩이 (더 잘·오래 얼린다)
  chill: [['path', { d: 'M12 2.500l8.500 4.700v9.600L12 21.500l-8.500-4.700V7.200z', wash: '#9fdcff' }], ['path', { d: 'M3.500 7.200L12 12l8.500-4.800M12 12v9.500', wash: 'none' }], ['path', { d: 'M6.800 11.800v3.400', wash: 'none' }]],
  // 테슬라볼 (전격술사): 환한 구체와 사방으로 튀는 실번개
  teslaBall: [['circle', { cx: '12', cy: '12', r: '5.500', wash: '#fff3b0' }], ['circle', { cx: '12', cy: '12', r: '2.400', wash: '#ffffff', line: 'none' }], ['path', { d: 'M12.800 1.500l-1.800 1.900h2.200l-1.600 2.100M11.200 22.500l1.800-1.900h-2.200l1.600-2.100M1.500 11.200l1.900 1.800v-2.200l2.100 1.600M22.500 12.800l-1.900-1.800v2.200l-2.100-1.600', wash: 'none' }]],
  // 정전기 (전격술사 패시브): 번개와 그 곁의 더하기·빼기 (찌릿한 전기)
  staticCharge: [['path', { d: 'M13.800 2L6.800 13h4.400l-1.600 9 7.800-11.500h-4.600z', wash: '#ffd84a' }], ['path', { d: 'M4.500 2.800v5M2 5.300h5', wash: 'none' }], ['path', { d: 'M17 19h5', wash: 'none' }]],
  // 벅샷 (석궁수 스킬): 한 점에서 부채꼴로 퍼져 나가는 볼트 세 대
  buckshot: [['path', { d: 'M12 21.5V3M8.5 6.5L12 3l3.5 3.5', wash: 'none' }], ['path', { d: 'M9 18L3 9M2.5 13.5L3 9l4.5 1', wash: 'none' }], ['path', { d: 'M15 18l6-9M21.5 13.5L21 9l-4.5 1', wash: 'none' }]],
  // 표창 난무 (닌자 스킬): 아래 한 점에서 부채꼴로 흩어지는 네 갈래 표창 셋
  starStorm: [['path', { d: 'M12 1.2l1.7 4.1 4.1 1.7-4.1 1.7L12 12.8l-1.7-4.1L6.2 7l4.1-1.7z', wash: '#c08a4e' }], ['path', { d: 'M4.6 10.6l1.1 2.7 2.7 1.1-2.7 1.1-1.1 2.7-1.1-2.7L.8 14.4l2.7-1.1z', wash: '#e0b07a' }], ['path', { d: 'M19.4 10.6l1.1 2.7 2.7 1.1-2.7 1.1-1.1 2.7-1.1-2.7-2.7-1.1 2.7-1.1z', wash: '#e0b07a' }], ['path', { d: 'M12 22.5v-5M8.2 22.2l-1-2M15.8 22.2l1-2', wash: 'none' }]],
  // 처형 (어쌔신 스킬): 세로로 가는 눈동자가 든 붉은 눈과 위로 뻗은 속눈썹 셋
  execute: [['path', { d: 'M1.5 14C5 8.6 8.4 6.8 12 6.8s7 1.8 10.5 7.2C19 19.4 15.6 21.2 12 21.2S5 19.4 1.5 14z', wash: '#e5383b' }], ['ellipse', { cx: '12', cy: '14', rx: '1.5', ry: '4.2', wash: '#ffd45e' }], ['path', { d: 'M12 4V1.5M5.6 6L3.8 3.4M18.4 6l1.8-2.6', wash: 'none' }]],
  // 쾌속 (로그 스킬): 바람을 가르며 내딛는 장화 (단도 그림과 헷갈리지 않게 칼은 넣지 않는다)
  // Lv 40 도적. 난도질: 단도와 겹겹이 그은 자국 · 관성: 빨라질수록 커지는 화살촉 · 분신: 뒤에 선 그림자 · 표창 숙련: 휘어 날아가는 표창 · 급소 간파: 과녁 한가운데 급소 · 연단: 겹쳐 맺힌 핏방울
  hack: [['path', { d: 'M4.5 19.5l1.5-6.5L15.5 3.500l3 3L9 16z', wash: '#cfe8d6' }], ['path', { d: 'M2.500 21.500l3.500-3.500', wash: 'none' }], ['path', { d: 'M14 13.500l8 2.500M12.500 17.500l8.500 4M17.500 10l4.500 1.500', wash: 'none' }]],
  inertia: [['path', { d: 'M2 6.500l5.500 5.500L2 17.500z', wash: '#c9efc4' }], ['path', { d: 'M8.500 4.500l7 7.500-7 7.500z', wash: '#8fd98a' }], ['path', { d: 'M16.500 2.500l6 9.500-6 9.500z', wash: '#4fb85a' }]],
  clone: [['circle', { cx: '16', cy: '6.500', r: '3.600', wash: '#7a5cc0' }], ['path', { d: 'M10.500 20c0-5 2.500-8 5.500-8s6.500 3 6.500 8z', wash: '#7a5cc0' }], ['circle', { cx: '8.500', cy: '8.500', r: '3.800', wash: '#ffd9a8' }], ['path', { d: 'M1.500 22.500c0-5.500 3-8.500 7-8.500s7 3 7 8.500z', wash: '#e0b07a' }]],
  starMastery: [['path', { d: 'M8 1.500l1.900 4.600 4.600 1.900-4.600 1.900L8 14.500l-1.900-4.600L1.500 8l4.600-1.900z', wash: '#c08a4e' }], ['path', { d: 'M13.500 13c4.500.500 7 3.500 7 8.500', wash: 'none' }], ['path', { d: 'M17 18.500l3.500 3.500 2.500-4.500', wash: 'none' }]],
  insight: [['circle', { cx: '12', cy: '12', r: '8', wash: '#ffe4e1' }], ['path', { d: 'M12 6.500l4 5.500-4 5.500-4-5.500z', wash: '#e5383b' }], ['path', { d: 'M12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3', wash: 'none' }]],
  temper: [['path', { d: 'M12 1.500c3.500 4.500 5.500 7 5.500 10a5.500 5.500 0 0 1-11 0c0-3 2-5.500 5.500-10z', wash: '#d8323c' }], ['path', { d: 'M5 14c1.700 2.200 2.800 3.500 2.800 5.200a2.800 2.800 0 0 1-5.600 0C2.200 17.500 3.300 16.200 5 14z', wash: '#f08a8f' }], ['path', { d: 'M19 14c1.700 2.200 2.800 3.500 2.800 5.200a2.800 2.800 0 0 1-5.600 0c0-1.700 1.100-3 2.800-5.200z', wash: '#f08a8f' }]],
  haste: [['path', { d: 'M10 3h7.5v8.5l3.2 2.6c1 .8 1.3 1.8 1.3 3.4v2H10z', wash: '#8fd98a' }], ['path', { d: 'M10 7.5h7.5', wash: 'none' }], ['path', { d: 'M2.5 5.5h4M1.5 11.5h5M3 17.5h3.5', wash: 'none' }]],
  stairs: [['path', { d: 'M2 21v-5h6v-5.5h6V5h8v16z', wash: '#e0b07a' }]],
  ladder: [['path', { d: 'M8 3v18' }], ['path', { d: 'M16 3v18' }], ['path', { d: 'M8 7h8' }], ['path', { d: 'M8 12h8' }], ['path', { d: 'M8 17h8' }]],
  can: [['path', { d: 'M2.5 10h12v9a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2z' }], ['path', { d: 'M5 10a3.5 4.5 0 0 1 7 0' }], ['path', { d: 'M14.5 15l5-7' }], ['path', { d: 'M17 6l5 3.5' }]],
  net: [['circle', { cx: '14.5', cy: '9', r: '7.2' }], ['path', { d: 'M9.3 14.2L2.5 21.5' }], ['path', { d: 'M14.5 1.8v14.4' }], ['path', { d: 'M7.3 9h14.4' }]],
  yard: [['path', { d: 'M5 16V9.5L12 3l7 6.5V16z', wash: '#ffbe73' }], ['path', { d: 'M10.2 16v-4h3.6v4z', wash: '#8a5a34', line: 'none' }], ['path', { d: 'M1.5 16h21v5.5h-21z', wash: '#c9c2b8' }], ['path', { d: 'M12 16v5.5', wash: 'none' }]], // 꾸미기 터 바닥 탭: 돌바닥 위 집
  // 상태 창 막대 앞의 하트·물방울 (index.html #hp-bar · #mp-bar): 붉은·파란 칠 위에서도 보이게 옅은 색
  hpHeart: [['path', { d: 'M12 20.5C5 15.5 2.5 12 2.5 8.3c0-3 2.300-5.100 4.900-5.100 2 0 3.600 1 4.600 2.900 1-1.900 2.600-2.900 4.600-2.900 2.600 0 4.900 2.100 4.900 5.100 0 3.700-2.500 7.200-9.500 12.200z', wash: '#ffd8d0' }]],
  mpDrop: [['path', { d: 'M12 2.500C16 7.500 19 11 19 14.800a7 7 0 0 1-14 0C5 11 8 7.500 12 2.500z', wash: '#d3eaff' }]],
  // 집 꾸미기 서랍: 그림 액자 · 술 달린 깔개
  frame: [['path', { d: 'M3 5h18v15H3z', wash: '#e0b07a' }], ['path', { d: 'M6.5 8.5h11v8h-11z', wash: '#bfe6f7', line: 'none' }], ['path', { d: 'M6.5 16.500l3.500-4.500 2.500 2.500 2-2 3 4', wash: 'none' }]],
  rug: [['path', { d: 'M5 6h14v12H5z', wash: '#f7b3c2' }], ['path', { d: 'M9.500 6v12M14.500 6v12', wash: 'none' }], ['path', { d: 'M5 7.500H2M5 12H2M5 16.500H2M19 7.500h3M19 12h3M19 16.500h3', wash: 'none' }]],
  // 동전 두 닢 (앞의 것이 뒤의 것을 가린다)
  coin: [['path', { d: 'M9.5 5.2a6.4 6.4 0 1 1 7 9.8', wash: '#ffd77a' }], ['circle', { cx: '9', cy: '14.5', r: '7', wash: '#ffd77a' }], ['circle', { cx: '9', cy: '14.5', r: '3', wash: '#f0a030', line: 'none' }]],
};

const NODES = { ...CUSTOM,
  menu: Menu, x: X, minus: Minus, plus: Plus, attack: Swords, camera: Video, shake: TreeDeciduous, jump: ChevronsUp,
  crouch: ChevronsDown, reload: RefreshCw, shoot: Crosshair, back: ArrowLeft, grab: HandHelping, door: DoorOpen,
  salon: Scissors, clothes: Shirt, hammer: Hammer, hall: Landmark, shop: Store, chair: Armchair, flower: Flower,
  gather: Flower2, pill: Pill, ranch: PAW, orchard: Apple, ribbon: Ribbon, lock: Lock, talk: MessageCircle,
  bot: Bot, cart: ShoppingCart, flask: FlaskConical, anvil: Anvil, palette: Palette, box: Package, donate: HeartHandshake,
  home: House, tent: Tent, sparkles: Sparkles, axe: Axe, fish: Fish, bug: Bug, shovel: Shovel, pickaxe: Pickaxe,
  water: Droplets, balloon: Balloon, sun: Sun, keyboard: Keyboard, sort: ArrowDownWideNarrow, board: ClipboardList, cafe: Coffee, book: BookOpen, claw: Joystick, gacha: Gift,
  trade: ArrowLeftRight, send: Send, snail: Snail, wind: Wind,
  brush: Brush, eraser: Eraser, image: ImageUp, undo: Undo2, trash: Trash2, bucket: PaintBucket, heart: Heart, trophy: Trophy, train: Target, merc: Shield, magic: WandSparkles, down: ChevronDown, guide: Navigation, turn: RotateCw, check: Check,
};
// 면 색 (게임 화면 색에 맞춘 파스텔). 없는 것(☰ ✕ ＋ 화살표 등 조작 기호)은 선만
export const SKY = '#9fd3f5', LEAF = '#a8d98f', MINT = '#a6e3cf', PINK = '#f7b3c2', CORAL = '#f59a8c', PEACH = '#ffc9a0',
  ORANGE = '#ffbe73', GOLD = '#ffd77a', WOOD = '#e0b07a', LILAC = '#cdbdf2', STONE = '#c9c2b8';
const COLORS = {
  can: SKY, net: MINT, camera: SKY, wind: SKY, shake: LEAF, reload: LEAF, shoot: CORAL, grab: PEACH, door: WOOD, salon: LILAC,
  clothes: PINK, hammer: WOOD, hall: GOLD, shop: ORANGE, chair: PEACH, flower: PINK, gather: GOLD, pill: CORAL,
  ranch: WOOD, orchard: CORAL, ribbon: PINK, lock: GOLD, talk: SKY, bot: SKY, cart: GOLD, flask: MINT, anvil: STONE,
  palette: GOLD, box: WOOD, donate: PINK, home: ORANGE, tent: LEAF, sparkles: GOLD, axe: WOOD, fish: SKY, bug: LEAF,
  shovel: WOOD, pickaxe: STONE, water: SKY, balloon: CORAL, coin: GOLD, sun: GOLD, board: WOOD, trade: MINT, send: SKY, snail: PEACH, cafe: PEACH, book: LILAC, claw: PINK, gacha: PINK,
  brush: CORAL, eraser: PINK, image: SKY, trash: STONE, bucket: GOLD, heart: CORAL, trophy: GOLD, train: CORAL, merc: CORAL, magic: LILAC, guide: SKY,
};
export const ICO = Object.fromEntries(Object.entries(NODES).map(([k, n]) => [k, svg(n, k, COLORS[k])]));

export function fillIcons(root = document) {
  for (const el of root.querySelectorAll('i[data-ico]')) el.outerHTML = ICO[el.dataset.ico];
}
