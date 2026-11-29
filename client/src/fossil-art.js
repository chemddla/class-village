// 화석 돌 그림: 동글동글한 남보라 돌에 크림색 소용돌이(암모나이트) + 반짝이 별.
// 땅의 화석 자리 표시(village.js), 캐서 들어 올리는 화석 돌(character.js), 가방 아이콘(main.js)이 함께 쓴다

// 돌 둘레: 모서리가 둥근 네모와 동그라미 사이 (살짝 울퉁불퉁). a: 각도 → 반지름 비율
function blobR(a) {
  const n = 3.2; // 클수록 네모에 가깝다
  const c = Math.abs(Math.cos(a));
  const s = Math.abs(Math.sin(a));
  return (c ** n + s ** n) ** (-1 / n) * (1 + 0.035 * Math.sin(3 * a + 0.6));
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * 0.32 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

// 색: 들고 다니는 돌·아이콘은 남보라, 땅 표시는 땅이 비치는 투명한 갈색
const STONE = { top: '#8489d2', bottom: '#4d5299', edge: '#363a78', shine: 'rgba(255,255,255,0.22)', shell: '#f6ecd3', shellEdge: '#d8c39b', groove: '#cdb48a', star: '#fff4c2' };
const GROUND = { shell: 'rgba(74,51,32,0.3)', shellEdge: 'rgba(58,38,22,0.6)', groove: 'rgba(58,38,22,0.55)' }; // 땅 표시: 소용돌이 껍데기만

// S×S 캔버스에 그린다. bg: 돌 밖 바탕색(없으면 투명) · alpha: 전체 진하기 · ground: 땅 표시 (투명한 갈색 소용돌이 껍데기만)
export function drawFossil(ctx, S, { bg = null, alpha = 1, ground = false } = {}) {
  const C = ground ? GROUND : STONE;
  ctx.save();
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S); }
  ctx.globalAlpha = alpha;
  const cx = S / 2;
  const cy = S / 2;
  const R = S * 0.43;
  const blob = () => {
    ctx.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const r = R * blobR(a) * 0.86;
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.closePath();
  };
  // 돌: 왼쪽 위가 밝은 남보라 (땅 표시에는 없음)
  if (!ground) {
    const g = ctx.createLinearGradient(S * 0.2, S * 0.15, S * 0.8, S * 0.9);
    g.addColorStop(0, C.top);
    g.addColorStop(1, C.bottom);
    blob();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = S * 0.035;
    ctx.strokeStyle = C.edge;
    ctx.stroke();
    // 왼쪽 위 반들반들한 빛
    ctx.fillStyle = C.shine;
    ctx.beginPath();
    ctx.ellipse(cx - R * 0.42, cy - R * 0.5, R * 0.26, R * 0.12, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // 크림색 소용돌이 껍데기 (돌 가운데 조금 위)
  // 땅 표시는 소용돌이 껍데기만 크게
  const sx = ground ? cx : cx - R * 0.04;
  const sy = ground ? cy : cy - R * 0.08;
  const sr = ground ? R : R * 0.5;
  ctx.fillStyle = C.shell;
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = ground ? S * 0.035 : S * 0.018;
  ctx.strokeStyle = C.shellEdge;
  ctx.stroke();
  // 소용돌이 홈: 바깥에서 가운데로 두 바퀴 반
  ctx.beginPath();
  const turns = 2.4;
  for (let i = 0; i <= 120; i++) {
    const t = i / 120;
    const a = t * turns * Math.PI * 2 + 0.4;
    const r = sr * 0.85 * (1 - t * 0.9);
    ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
  }
  ctx.lineWidth = ground ? S * 0.045 : S * 0.028;
  ctx.lineCap = 'round';
  ctx.strokeStyle = C.groove;
  ctx.stroke();
  if (ground) { ctx.restore(); return; }
  // 반짝이 별 두 개 + 작은 점
  ctx.fillStyle = C.star;
  star(ctx, cx + R * 0.55, cy + R * 0.5, S * 0.06);
  star(ctx, cx - R * 0.55, cy + R * 0.58, S * 0.04);
  ctx.beginPath();
  ctx.arc(cx + R * 0.2, cy + R * 0.72, S * 0.012, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 가방·알림용 작은 그림 (img 태그)
let iconHtml = null;
export function fossilIconHtml() {
  if (!iconHtml) {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    drawFossil(c.getContext('2d'), 96);
    iconHtml = `<img class="ico" src="${c.toDataURL()}" alt="" aria-hidden="true">`;
  }
  return iconHtml;
}
