// 마을 도시 계획 시안 (client/town.html): 위에서 내려다본 지도에 지금 마을과 계획(shared/town-plan.js)을 함께 그린다
import { ei } from './emoji-icons.js';
import { HALF, shoreN, islandN, BEACH, riverCenterZ, RIVER_HALF_WIDTH, LAKES, lakeEdge, HILLS, MEADOWS, PLAZA, ROADS, PLOTS, HOUSE_ZONES, PORTALS, VILLAGE_MONSTERS, BRIDGE } from '../../shared/world.js';
import { PLAN_LEVELS, PLAN_ROADS, PLAN_PLOTS, PLAN_SQUARES, PLAN_BRIDGES, DROP_ROADS, MOVES, PLAZA_PLAN, roadPath, movedPlots } from '../../shared/town-plan.js';

const cv = document.getElementById('c');
const g = cv.getContext('2d');
const $ = (id) => document.getElementById(id);
let lv = 10, scale = 1, cx = 0, cz = 0; // 화면 가운데의 마을 좌표
const NAMES = { magetower: '마법탑', board: '게시판', shop: '상점', workshop: '가구 공방', smithy: '작업장', seed: '꽃집', townhall: '마을회관', orchard: '과수원', ranch: '사육장', museum: '박물관', bridgeW: '서쪽 다리', bridgeE: '동쪽 다리', dock: '부두', lighthouse: '등대', salon: '미용실', clothes: '옷가게', forge: '제련소', pharmacy: '약국', gallery: '미술관', training: '훈련소', mercs: '용병 사무소' };
const paths = new Map(PLAN_ROADS.map((r) => [r.id, roadPath(r, 0.5)]));
const OLD_ROADS = ROADS.filter((r) => !DROP_ROADS.some((d) => d.every((v, i) => v === r[i])));

function fit() {
  cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio;
  scale = Math.min(cv.width - 330 * devicePixelRatio, cv.height) / (HALF * 2 + 20);
  cx = -(330 * devicePixelRatio) / 2 / scale; // 왼쪽 설명 칸만큼 지도를 오른쪽으로
  draw();
}
const sx = (x) => cv.width / 2 + (x - cx) * scale;
const sz = (z) => cv.height / 2 + (z - cz) * scale;

// 섬 모양 (바다 · 모래 · 풀밭)
function island(inset) {
  g.beginPath();
  for (let i = 0; i <= 360; i++) {
    const a = (i / 360) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    let lo = 0, hi = HALF + 20; // islandN = shoreN - inset 이 되는 거리 (이분법)
    for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; (islandN(m * c, m * s) < shoreN(m * c, m * s) - inset ? (lo = m) : (hi = m)); }
    i ? g.lineTo(sx(lo * c), sz(lo * s)) : g.moveTo(sx(lo * c), sz(lo * s));
  }
  g.closePath();
}
function rect(x0, x1, z0, z1) { g.fillRect(sx(x0), sz(z0), (x1 - x0) * scale, (z1 - z0) * scale); }
function box(p, fill, stroke, dash) {
  g.save();
  if (fill) { g.fillStyle = fill; rect(p.x - p.w / 2, p.x + p.w / 2, p.z - p.d / 2, p.z + p.d / 2); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1.6 * devicePixelRatio; g.setLineDash(dash ?? []); g.strokeRect(sx(p.x - p.w / 2), sz(p.z - p.d / 2), p.w * scale, p.d * scale); }
  g.restore();
}
function door(p, color) { // 문 쪽 가장자리에 짧은 굵은 선
  const h = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[p.door];
  const ex = p.x + (h[0] * p.w) / 2, ez = p.z + (h[1] * p.d) / 2, L = 1.5;
  g.strokeStyle = color; g.lineWidth = 3 * devicePixelRatio; g.setLineDash([]);
  g.beginPath(); g.moveTo(sx(ex - h[1] * L), sz(ez - h[0] * L)); g.lineTo(sx(ex + h[1] * L), sz(ez + h[0] * L)); g.stroke();
}
function text(t, x, z, size, color, bold = false) {
  g.font = `${bold ? 700 : 500} ${size * devicePixelRatio}px Pretendard, 'Malgun Gothic', sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 3 * devicePixelRatio; g.strokeStyle = 'rgba(255,255,255,0.85)'; g.strokeText(t, sx(x), sz(z));
  g.fillStyle = color; g.fillText(t, sx(x), sz(z));
}
function road(r, color) {
  const p = paths.get(r.id);
  g.strokeStyle = color; g.lineWidth = r.w * scale; g.lineCap = r.ring ? 'butt' : 'square'; g.lineJoin = 'round'; g.setLineDash([]);
  g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(sx(x), sz(z)) : g.moveTo(sx(x), sz(z)))); g.stroke();
}

function draw() {
  g.fillStyle = '#8fc6d8'; g.fillRect(0, 0, cv.width, cv.height);
  island(0); g.fillStyle = '#ead9a7'; g.fill();
  island(BEACH.grass); g.fillStyle = '#a9cf8a'; g.fill();
  // 언덕 (높이는 화면에만) · 꽃밭
  for (const [x, z, r] of HILLS) { const gr = g.createRadialGradient(sx(x), sz(z), 0, sx(x), sz(z), r * scale); gr.addColorStop(0, 'rgba(120,160,90,0.55)'); gr.addColorStop(1, 'rgba(120,160,90,0)'); g.fillStyle = gr; g.beginPath(); g.arc(sx(x), sz(z), r * scale, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(240,190,210,0.5)'; for (const m of MEADOWS) { g.beginPath(); g.arc(sx(m.x), sz(m.z), m.r * scale, 0, 7); g.fill(); }
  // 강 · 호수
  g.strokeStyle = '#5ea9cf'; g.lineWidth = RIVER_HALF_WIDTH * 2 * scale; g.lineCap = 'butt'; g.beginPath();
  for (let x = -HALF - 10; x <= HALF + 10; x += 1) { x === -HALF - 10 ? g.moveTo(sx(x), sz(riverCenterZ(x))) : g.lineTo(sx(x), sz(riverCenterZ(x))); }
  g.stroke();
  g.fillStyle = '#5ea9cf';
  for (const l of LAKES) { g.beginPath(); for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI * 2, d = lakeEdge(l, a); i ? g.lineTo(sx(l.x + Math.cos(a) * d), sz(l.z + Math.sin(a) * d)) : g.moveTo(sx(l.x + Math.cos(a) * d), sz(l.z + Math.sin(a) * d)); } g.fill(); }
  // 지금 있는 것: 집 구역 · 길 · 광장 · 다리 · 건물 터
  for (const q of HOUSE_ZONES) box(q, 'rgba(201,180,143,0.55)', 'rgba(150,125,90,0.6)');
  g.fillStyle = '#d8c39a'; for (const r of (moved() ? OLD_ROADS : ROADS)) rect(...r);
  const PZ = moved() ? PLAZA_PLAN : PLAZA;
  g.fillStyle = '#e3d3ad'; g.beginPath(); g.arc(sx(PZ.x), sz(PZ.z), PZ.r * scale, 0, 7); g.fill();
  g.fillStyle = '#a07a50'; for (const bx of [BRIDGE.x]) rect(bx - BRIDGE.halfWidth, bx + BRIDGE.halfWidth, riverCenterZ(bx) - 3, riverCenterZ(bx) + 3);
  for (const b of PLAN_BRIDGES) if (b.lv <= lv) rect(b.x - 1.3, b.x + 1.3, riverCenterZ(b.x) - 3, riverCenterZ(b.x) + 3);
  // 새 길 (앞 레벨 → 이번 레벨 순서로 위에)
  for (const r of PLAN_ROADS) if (r.lv < lv) road(r, '#cdb48a');
  for (const r of PLAN_ROADS) if (r.lv === lv) road(r, '#e8a33c');
  for (const s of PLAN_SQUARES) if (s.lv <= lv) { g.fillStyle = s.lv === lv ? '#f0bf6a' : '#e3d3ad'; g.beginPath(); g.arc(sx(s.x), sz(s.z), s.r * scale, 0, 7); g.fill(); }
  const nowPlots = moved() ? movedPlots(PLOTS) : PLOTS;
  for (const p of nowPlots) { box(p, MOVES[p.id] && moved() ? 'rgba(92,150,200,0.85)' : 'rgba(122,167,199,0.75)', '#3f6e8f'); if (p.hut) box(p.hut, 'rgba(122,167,199,0.75)', '#3f6e8f'); if (p.door && !p.gate) door(p, '#244a66'); }
  if (moved() && $('arrows').checked) for (const p of nowPlots) if (p.from) arrow(p.from.x, p.from.z, p.x, p.z);
  for (const p of PLAN_PLOTS) {
    if (p.lv > lv) { box(p, null, 'rgba(120,90,60,0.25)', [3, 4]); continue; }
    box(p, p.lv === lv ? 'rgba(255,214,150,0.6)' : 'rgba(255,240,215,0.45)', '#b8621a', [6, 4]); door(p, '#b8621a');
  }
  g.fillStyle = '#8a4fc0'; for (const p of PORTALS.slice(0, 1)) { g.beginPath(); g.arc(sx(p.x), sz(p.z), 1.2 * scale, 0, 7); g.fill(); }
  if ($('mob').checked) { g.fillStyle = 'rgba(210,60,60,0.8)'; for (const m of VILLAGE_MONSTERS) { g.beginPath(); g.arc(sx(m.x), sz(m.z), (m.r + 0.5) * scale, 0, 7); g.fill(); } }
  // 이름
  if ($('names').checked) {
    const fs = Math.max(9, Math.min(14, scale * 3.2 / devicePixelRatio));
    for (const p of nowPlots) text(NAMES[p.id] ?? p.id, p.x, p.z, fs, '#244a66', true);
    for (const p of PLAN_PLOTS) if (p.lv <= lv) text(p.name.replace(/ 터$/, ''), p.x, p.z, fs, p.lv === lv ? '#8a3f05' : '#7a5a35', p.lv === lv);
    for (const s of PLAN_SQUARES) if (s.lv <= lv) text(s.name, s.x, s.z - s.r - 2, fs, '#7a5a35');
    const named = new Set();
    for (const r of PLAN_ROADS) if (r.lv <= lv && !named.has(r.name) && !/번 (길|골목)/.test(r.name)) { named.add(r.name); const p = paths.get(r.id), [x, z] = p[Math.floor(p.length / 2)]; text(r.name, x, z - 2.6, fs * 0.9, r.lv === lv ? '#a2520c' : '#8b7350'); }
    text('광장', PZ.x, PZ.z + 4, fs * 1.1, '#5d4a2c', true);
    text('주택 마을', -66, 50, fs * 1.6, 'rgba(100,80,50,0.8)', true);
    for (const l of LAKES) text(l.name, l.x, l.z, fs * 0.85, '#245a7a');
  }
}

function arrow(x0, z0, x1, z1) {
  if (Math.hypot(x1 - x0, z1 - z0) < 2) return;
  g.strokeStyle = 'rgba(200,40,90,0.8)'; g.fillStyle = 'rgba(200,40,90,0.8)'; g.lineWidth = 1.5 * devicePixelRatio; g.setLineDash([5, 4]);
  g.beginPath(); g.moveTo(sx(x0), sz(z0)); g.lineTo(sx(x1), sz(z1)); g.stroke(); g.setLineDash([]);
  g.beginPath(); g.arc(sx(x0), sz(z0), 3 * devicePixelRatio, 0, 7); g.fill();
}
const moved = () => $('moved').checked;

function setLv(v) {
  lv = v; $('lv').value = v; $('lvnum').textContent = `Lv${v}`;
  const L = PLAN_LEVELS[v - 1];
  $('lvname').textContent = `마을회관 Lv${v} · ${L.name}`;
  $('lvnote').textContent = L.note;
  $('list').innerHTML = PLAN_LEVELS.filter((x) => x.lv >= 2 && x.lv <= v).map((x) => {
    const rs = PLAN_ROADS.filter((r) => r.lv === x.lv).map((r) => r.name), ps = PLAN_PLOTS.filter((p) => p.lv === x.lv).map((p) => `${p.name.replace(/ 터$/, '')}`);
    return `<div class="${x.lv === v ? 'new' : ''}">Lv${x.lv} ${x.name}: ${ei('🛣')} ${rs.join(', ') || '-'} · ${ei('🏗')} ${ps.join(', ')}</div>`;
  }).join('') || '<div>지금 마을 그대로입니다. 레벨을 올려 보세요.</div>';
  draw();
}

$('lv').oninput = (e) => setLv(+e.target.value);
$('mob').onchange = draw; $('names').onchange = draw; $('moved').onchange = draw; $('arrows').onchange = draw;
let timer = 0;
$('play').onclick = () => { clearInterval(timer); let v = 1; setLv(v); timer = setInterval(() => { if (++v > 10) return clearInterval(timer); setLv(v); }, 1200); };
let drag = null;
cv.onpointerdown = (e) => { drag = [e.clientX, e.clientY, cx, cz]; cv.style.cursor = 'grabbing'; };
addEventListener('pointerup', () => { drag = null; cv.style.cursor = 'grab'; });
addEventListener('pointermove', (e) => { if (!drag) return; cx = drag[2] - ((e.clientX - drag[0]) * devicePixelRatio) / scale; cz = drag[3] - ((e.clientY - drag[1]) * devicePixelRatio) / scale; draw(); });
cv.onwheel = (e) => {
  e.preventDefault();
  const mx = e.clientX * devicePixelRatio, mz = e.clientY * devicePixelRatio;
  const wx = cx + (mx - cv.width / 2) / scale, wz = cz + (mz - cv.height / 2) / scale;
  scale *= e.deltaY < 0 ? 1.15 : 1 / 1.15;
  cx = wx - (mx - cv.width / 2) / scale; cz = wz - (mz - cv.height / 2) / scale;
  draw();
};
addEventListener('resize', fit);
fit();
setLv(10);
