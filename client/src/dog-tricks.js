// 사냥개 짓거리: 쉴 때 하는 강아지 몸짓과 공격 동작 다섯 가지 (몸·다리·걸음은 dog.js, 언제 무엇을 할지는 hunt-dog.js)
// 동작마다 pose(P, X): P 는 dog.js 자세 값 그대로 (발은 dog.js 가 땅에 맞춰 줌)
//   X: u 동작 시작부터 초 · t 전체 초 · dt · once(이름, 초) 한 번만 · side 이번에 고른 쪽(-1 오른쪽 · 1 왼쪽) · wagS 꼬리 박자 · look 바라볼 곳 · step(초당 걸음) 발 옮기기
//      sneakK 킁킁 걸음·옆걸음 섞기 0~1 · fidget 잔짓(두리번·귀 털기·갸웃) · shake 부르르 · C 공통 틀 · head·legs 부품 · K 몸 치수
// 다리 하나만 따로 (순서: 오른앞 · 왼앞 · 오른뒤 · 왼뒤): legA 앞(-)뒤(+)로 젖히기 · legZ 옆으로 벌리기 · legK 무릎 접기 · legF 1 이면 땅에서 뗌 · legY 위로 · legR 앞으로 내밀기 (다리가 짧아 드는 발은 어깨째 내밀어야 보임)
import { PI, seg, smooth, lerp } from './monsters/forestkit.js';

const hump = (u, a, b) => Math.sin(PI * seg(u, a, b)); // a 에서 시작해 부풀었다 b 에서 0
const hold = (u, a, b, c, d) => smooth(seg(u, a, b)) * (1 - smooth(seg(u, c, d))); // a~b 에 자세를 잡고 c~d 에 풂
const leg = (front, side) => (front ? 0 : 2) + (side > 0 ? 1 : 0);

// ── 여러 짓이 같이 쓰는 자세 ──
const sitDown = (P, X) => { P.sit = 1; P.y = X.K.SIT_Y; P.tw = X.wagS * 0.35; P.hx = -0.1; P.mouth = 'wide'; };
const prone = (P, X, k = 1) => { P.y += (X.K.BELLY - X.K.BY) * k; P.lf = -1.25 * k; P.lh = -1.1 * k; P.tx = lerp(P.tx, 0.55, k); };
const bow = (P, k) => { P.rx += 0.36 * k; P.y -= 0.0085 * k; P.z -= 0.008 * k; P.lf = -1.25 * k; P.lh = -0.3 * k; P.hx = lerp(P.hx, -0.5, k); P.ear -= 0.2 * k; P.tx -= 0.03 * k; };
// 공격 뒤 물러날 때 발을 옮겨 디딤 (바닥에서 미끄러지지 않게)
const backStep = (P, X, a, b) => { P.gait = Math.max(P.gait, 0.85 * hump(X.u, a, b)); P.amp = 0.38; if (X.u > a && X.u < b) X.step(-3.6); };
const yawn = (P, k) => { P.hx -= 0.4 * k; P.ear -= 0.3 * k; if (k > 0.15) P.eyes = 'closed'; if (k > 0.3) P.mouth = 'gape'; };
const woof = (P, k) => { P.dx -= 0.24 * k; P.rx -= 0.07 * k; P.air += 0.005 * k; P.ear += 0.15 * k; if (k > 0.25) P.mouth = 'gape'; };

export const TRICKS = {
  // ── 쉬기 ──
  lie: { label: '엎드리기', loop: true, blend: 0.5, pose(P, X) {
    prone(P, X);
    P.hx = -0.08; P.tw = X.wagS * 0.22; P.mouth = 'wide';
    if (X.look) { P.hy = X.look[0]; P.hx += X.look[1] * 0.8; }
    X.fidget(P, X.dt, true);
  } },
  nap: { label: '낮잠', loop: true, blend: 0.8, pose(P, X) {
    prone(P, X);
    const br = Math.sin(X.t * 1.7);
    P.sy = 1 + 0.03 * br; P.sxz = 1 + 0.012 * br;
    P.hd = 1; P.hx = 0.1 + 0.02 * br; P.ear = -0.2; P.tx = 0.95; P.eyes = 'closed'; P.mouth = 'smile';
    const c = X.u % 6; if (c > 4.4 && c < 4.8) P.earL = Math.sin((c - 4.4) * 32) * 0.3; // 자면서 귀 쫑긋
    if (X.u > 1 && X.once(`z${Math.floor(X.u / 1.5)}`, 0)) X.zzz();
  } },
  snoop: { label: '킁킁 탐색', loop: true, blend: 0.3, pose(P, X) { // 코를 땅에 대고 (움직이면 걸으면서)
    P.gait = X.sneakK;
    P.rx = 0.2; P.y = -0.0055; P.lf = -0.25 * (1 - P.gait); P.ear = -0.28; P.tx = 0.02; P.tw = X.wagS * 0.3;
    P.hx = 0.5; P.dx = 0.04 * Math.sin(X.u * 27) * (0.5 + 0.5 * Math.sin(X.u * 3.1)); P.hy = 0.34 * Math.sin(X.u * 1.9);
  } },
  // ── 한 번 하는 몸짓 ──
  scratch: { label: '긁적긁적', dur: 2.6, blend: 0.4, pose(P, X) {
    sitDown(P, X);
    const { u, side: s } = X, k = hold(u, 0.25, 0.55, 2.2, 2.5), go = k * (0.25 + 0.75 * Math.min(1, hump(u, 0.5, 1.35) * 2 + hump(u, 1.5, 2.25) * 2)), w = Math.sin(u * 2 * PI * 7.5), i = leg(false, s);
    P.legF[i] = k; P.legA[i] = (-1.0 + 0.32 * w * go) * k; P.legZ[i] = s * 1.15 * k; P.legY[i] = (0.009 + 0.003 * w * go) * k; P.legR[i] = 0.008 * k; P.legK[i] = (0.35 + 0.4 * w * go) * k;
    P.rz = s * 0.1 * k + 0.012 * w * go;
    P.hz = -s * 0.42 * k; P.hy = s * 0.4 * k; P.hx = 0.08 * k; P.dz = 0.03 * w * go; P.tw *= 1 - k;
    if (k > 0.5) { P.eyes = 'happy'; P.mouth = 'smile'; }
  } },
  yawn: { label: '하품', dur: 1.7, pose(P, X) {
    yawn(P, hold(X.u, 0.1, 0.6, 1.05, 1.35)); P.tw = X.wagS * 0.1;
    P.dz = 0.12 * hump(X.u, 1.25, 1.7) * Math.sin(X.u * 30);
  } },
  stretch: { label: '기지개', dur: 2.6, blend: 0.3, pose(P, X) { // 앞으로 쭉(하품까지) → 뒷다리를 뒤로 쭉
    const f = hold(X.u, 0, 0.4, 1.2, 1.5), b = hold(X.u, 1.45, 1.75, 2.1, 2.5);
    bow(P, f); yawn(P, 0.6 * hold(X.u, 0.35, 0.6, 0.95, 1.2));
    P.rx -= 0.12 * b; P.z += 0.012 * b; P.lh += 0.75 * b; P.lf += 0.25 * b; P.ext = 0.05 * b; P.hx -= 0.15 * b; P.tx += 0.35 * b;
    if (f > 0.6 && P.eyes === 'open') P.eyes = 'happy';
  } },
  bark: { label: '멍멍', dur: 0.95, pose(P, X) {
    if (X.look) { P.hy = X.look[0]; P.hx = X.look[1]; }
    woof(P, hump(X.u, 0.1, 0.3)); woof(P, hump(X.u, 0.42, 0.62)); P.tw = Math.sin(X.u * 24) * 0.45;
  } },
  play: { label: '놀자! 폴짝', dur: 2.1, blend: 0.18, pose(P, X) { // 엎드려 엉덩이 씰룩 → 이쪽저쪽 폴짝
    const { u, side: s } = X, b = hold(u, 0, 0.2, 0.85, 1.0), h1 = hump(u, 0.98, 1.28), h2 = hump(u, 1.34, 1.64), w = Math.sin(u * 23);
    bow(P, b);
    P.rz = 0.05 * w * b; P.ry = 0.09 * w * b + s * 0.4 * (hold(u, 0.98, 1.2, 1.36, 1.55) - hold(u, 1.36, 1.56, 1.75, 2.05));
    P.air = 0.014 * (h1 + h2); P.rx -= 0.1 * (h1 + h2); P.kf = 0.6 * (h1 + h2); P.lf -= 0.35 * (h1 + h2); P.tw = Math.sin(u * 25) * 0.5;
    P.y -= 0.004 * (hump(u, 1.24, 1.36) + hump(u, 1.6, 1.76)); // 내려앉으며 살짝 웅크림
    P.mouth = 'wide'; woof(P, 0.7 * hump(u, 0.45, 0.65));
  } },
  chase: { label: '꼬리잡기', dur: 2.9, blend: 0.2, pose(P, X) { // 제 꼬리를 물려고 뱅글뱅글 두 바퀴 → 어질
    const { u, side: s } = X, go = hold(u, 0.05, 0.3, 1.9, 2.2);
    P.ry = s * PI * 4 * smooth(seg(u, 0.05, 2.2)); P.gait = go; P.amp = 0.4; if (go > 0.05) X.step(4 * go);
    P.hy = s * 0.95 * go; P.hz = -s * 0.18 * go; P.rz = -s * 0.1 * go; P.tw = -s * 0.45 * go + 0.1 * X.wagS; P.y = -0.003 * go; P.mouth = 'o';
    const d = hump(u, 2.15, 2.9); P.hz += 0.2 * d * Math.sin(u * 11); P.rz += 0.05 * d * Math.sin(u * 11 - 0.6);
    if (d > 0.2) { P.eyes = 'dizzy'; P.mouth = 'wavy'; }
  } },
  roll: { label: '발라당', dur: 4.6, blend: 0.3, pose(P, X) { // 엎드렸다 옆으로 벌렁 누워 비비적 → 도로 일어남
    const { u, K, side: s } = X, down = hold(u, 0, 0.35, 3.45, 3.85), k = hold(u, 0.3, 0.65, 3.0, 3.4), r = Math.sin(u * 6.5) * hold(u, 0.7, 0.95, 2.7, 3.0), pad = Math.sin(u * 9);
    P.rz = s * (K.LIE_Z - 0.14 + 0.14 * r) * k; P.y = (lerp(K.BELLY, K.LIE, k) - K.BY * Math.cos(P.rz)) * Math.max(down, k);
    P.ry = s * 0.16 * Math.sin(u * 6.5 - 1) * k; P.hx = -0.25 * k * (0.6 + 0.4 * r); P.dz = s * 0.1 * r;
    P.lf = lerp(-1.25 * down, -0.7, k); P.lh = lerp(-1.1 * down, 0.2, k);
    for (let i = 0; i < 4; i++) { P.legF[i] = k; P.legA[i] = 0.3 * pad * (i % 2 ? 1 : -1) * k; P.legK[i] = (0.95 + 0.25 * pad * (i % 2 ? -1 : 1)) * k; }
    P.tw = X.wagS * 0.4; P.tx = 0.4 * down;
    if (k > 0.5) { P.eyes = 'happy'; P.mouth = 'wide'; P.tongue = 1; }
    X.shake(P, seg(u, 3.65, 4.55));
  } },
  dig: { label: '땅 파기', dur: 2.6, blend: 0.3, pose(P, X) {
    const { u } = X, k = hold(u, 0, 0.3, 2.05, 2.4), go = hold(u, 0.25, 0.4, 1.9, 2.05), w = u * 2 * PI * 4.5;
    P.rx = 0.24 * k; P.y = -0.006 * k; P.z = -0.005 * k; P.hx = 0.38 * k; P.ear = -0.22 * k; P.tx = -0.03 * k; P.tw = X.wagS * 0.4;
    for (const [i, s] of [[0, 0], [1, PI]]) { const a = Math.sin(w + s), up = Math.max(0, -Math.cos(w + s)); P.legF[i] = 0.75 * go * up; P.legA[i] = (-0.45 + 0.75 * a) * go; P.legK[i] = 0.9 * up * go; }
    P.dx = 0.03 * Math.sin(w * 2) * go; P.rz = 0.03 * Math.sin(w) * go;
    if (go > 0.5) { const n = Math.floor(u / 0.22); if (X.once(`d${n}`, 0)) X.C.dust(X.legs[n % 2].paw, 0, 2, { size: 0.3, spread: 0.006, speed: 0.1, rise: 0.09 }); }
  } },
  paw: { label: '손!', dur: 2.2, blend: 0.4, pose(P, X) { // 앉아서 앞발 하나를 들어 까딱까딱
    sitDown(P, X);
    const { u, side: s } = X, k = hold(u, 0.2, 0.5, 1.7, 2.0), i = leg(true, s);
    P.legF[i] = k; P.legA[i] = (-1.5 + 0.28 * Math.sin(u * 13) * hump(u, 0.45, 1.8)) * k; P.legK[i] = 0.2 * k; P.legY[i] = 0.008 * k; P.legR[i] = 0.009 * k; P.legZ[i] = s * 0.12 * k;
    P.rz = s * 0.05 * k; P.hz = -s * 0.14 * k; P.tw = Math.sin(u * 20) * 0.5;
    if (X.look) { P.hy = X.look[0]; P.hx += X.look[1] * 0.8; }
  } },
  sneeze: { label: '에취', dur: 1.1, pose(P, X) {
    const { u } = X, inn = hold(u, 0.05, 0.36, 0.38, 0.48), out = u < 0.4 ? 0 : Math.exp(-6 * (u - 0.4)) * smooth(seg(u, 0.4, 0.49));
    P.dx = -0.3 * inn + 0.55 * out; P.rx = -0.05 * inn + 0.12 * out; P.y = -0.004 * out; P.ear = 0.1 * inn - 0.4 * out;
    if (inn > 0.3 || out > 0.15) P.eyes = 'closed'; P.mouth = inn > 0.3 ? 'o' : out > 0.2 ? 'gape' : 'smile';
    if (X.once('puff', 0.42)) X.C.puffs(X.nose, 0, 3, { size: 0.28, spread: 0.006, rise: 0.02 });
    P.dz = 0.16 * hump(u, 0.65, 1.1) * Math.sin(u * 34);
  } },
  pounce: { label: '폴짝 덮치기 놀이', dur: 1.9, blend: 0.2, pose(P, X) { // 땅의 벌레라도 본 듯: 노려보며 엉덩이 씰룩 → 껑충 → 앞발로 콕 → 킁킁
    const { u } = X, low = hold(u, 0, 0.2, 0.68, 0.76), j = seg(u, 0.72, 1.06), air = Math.sin(PI * j), land = hold(u, 1.02, 1.1, 1.5, 1.8), w = Math.sin(u * 24) * hold(u, 0.2, 0.3, 0.62, 0.7);
    P.y = -0.007 * low - 0.005 * land; P.rx = 0.1 * low + 0.16 * land + (-0.32 * (1 - j) + 0.38 * j) * (j > 0 && j < 1 ? air : 0);
    P.ry = 0.09 * w; P.rz = 0.05 * w; P.air = 0.034 * air; P.ext = 0.04 * air;
    P.lf = -0.6 * air - 0.35 * land; P.lh = 0.5 * air; P.kf = 0.8 * air; P.kh = 0.5 * air;
    P.hx = 0.16 * low + 0.42 * land; P.dx = 0.25 * air + 0.035 * Math.sin(u * 27) * land; P.ear = 0.12 * low - 0.2 * land; P.tw = 0.4 * w + 0.2 * land * X.wagS; P.tx = 0.06 + 0.2 * air;
  } },
  // ── 싸울 때: 길이(0.6초)와 닿는 때(0.22초 = dog.js DOG_BITE_AT)는 모두 물기와 같다 (무는 세기가 그대로이게) ──
  guard: { label: '으르렁', loop: true, blend: 0.16, pose(P, X) { // 물 틈을 노림: 몸을 낮추고 이를 드러내며 무게를 이쪽저쪽 · 옆으로 자리를 옮기면 발도 옮김
    const w = Math.sin(X.u * 7);
    P.y = -0.0045 + 0.0008 * Math.sin(X.u * 14); P.rx = 0.07; P.rz = 0.03 * w; P.hx = 0.06; P.dx = 0.012 * Math.sin(X.u * 40); P.dz = -0.03 * w;
    P.lf = -0.15; P.lh = 0.12; P.gait = X.sneakK; P.eyes = 'angry'; P.mouth = 'grit'; P.ear = -0.25; P.tx = -0.02; P.tw = 0.12 * w;
    if (X.look) P.hy = X.look[0];
  } },
  swipe: { label: '앞발 후려치기', dur: 0.6, blend: 0.07, attack: true, pose(P, X) { // 앞몸을 들고 앞발로 찰싹 → 반대 발로 한 번 더
    const { u, side: s } = X, a = hold(u, 0, 0.13, 0.2, 0.3), up = hold(u, 0, 0.13, 0.42, 0.58), i = leg(true, s), j = leg(true, -s);
    const s1 = smooth(seg(u, 0.14, 0.23)), s2 = smooth(seg(u, 0.32, 0.4)), fwd = hold(u, 0.08, 0.22, 0.42, 0.6);
    P.rx = -0.42 * up + 0.12 * hump(u, 0.18, 0.3); P.z = 0.034 * fwd; P.y = 0.004 * up;
    P.legF[0] = up; P.legF[1] = up; P.legY[i] = 0.007 * a; P.legY[j] = 0.007 * up * (1 - s2); P.legR[i] = 0.011 * hump(u, 0.12, 0.34); P.legR[j] = 0.011 * hump(u, 0.29, 0.5);
    P.legA[i] = up * (lerp(-2.0, -0.55, s1)); P.legA[j] = up * (lerp(-0.7, -1.9, smooth(seg(u, 0.2, 0.31))) + 1.3 * s2);
    P.legZ[i] = -s * 0.35 * s1 * up; P.legZ[j] = s * 0.35 * s2 * up; P.legK[i] = 0.5 * a * (1 - s1); P.legK[j] = 0.5 * up * (1 - s2);
    backStep(P, X, 0.42, 0.6);
    P.ry = -s * 0.24 * hump(u, 0.12, 0.32) + s * 0.22 * hump(u, 0.3, 0.48); P.lh = 0.15 * up;
    P.dx = 0.36 * up; P.eyes = 'angry'; P.mouth = u > 0.12 && u < 0.46 ? 'gape' : 'grit'; P.ear = -0.2 * up; P.tx = 0.1 + 0.2 * up;
  } },
  leap: { label: '뛰어올라 덮치기', dur: 0.6, blend: 0.07, attack: true, pose(P, X) { // 껑충 뛰어 두 앞발로 내리누르며 콱 → 뒤로 폴짝 물러남
    const { u } = X, low = hold(u, 0, 0.06, 0.06, 0.12), j = seg(u, 0.05, 0.26), air = Math.sin(PI * j) ** 1.35, b = hump(u, 0.36, 0.56), fwd = hold(u, 0.05, 0.22, 0.36, 0.56);
    P.y = -0.007 * low - 0.005 * hump(u, 0.22, 0.36); P.air = 0.028 * air + 0.01 * b; P.z = -0.006 * low + 0.042 * fwd;
    P.rx = -0.28 * hump(u, 0.03, 0.19) + 0.13 * hump(u, 0.16, 0.38) - 0.08 * b; P.ext = 0.09 * air;
    P.lf = -1.0 * hold(u, 0.06, 0.13, 0.24, 0.38) - 0.3 * b; P.lh = 0.8 * air + 0.2 * b; P.kf = 0.5 * hump(u, 0.05, 0.16) + 0.5 * b; P.kh = 0.6 * hump(u, 0.12, 0.26) + 0.4 * b;
    P.dx = 0.2 * hump(u, 0.04, 0.22) + 0.06 * hump(u, 0.2, 0.36); P.eyes = 'angry'; P.mouth = u > 0.05 && u < 0.2 ? 'gape' : 'grit'; P.ear = -0.35 * air; P.tx = 0.1 + 0.35 * air;
  } },
  ram: { label: '박치기', dur: 0.6, blend: 0.07, attack: true, pose(P, X) { // 고개를 숙이고 냅다 들이받음 → 튕겨 나와 도리도리
    const { u } = X, low = hold(u, 0, 0.1, 0.12, 0.2), hit = u < 0.22 ? 0 : Math.exp(-11 * (u - 0.22)), fwd = smooth(seg(u, 0.1, 0.22)) * (1 - smooth(seg(u, 0.25, 0.54)));
    P.z = -0.016 * low + 0.042 * fwd; P.y = -0.006 * hold(u, 0, 0.08, 0.24, 0.36); P.rx = 0.16 * hold(u, 0, 0.1, 0.2, 0.26) - 0.14 * hump(u, 0.23, 0.44); P.air = 0.006 * hump(u, 0.1, 0.24) + 0.009 * hump(u, 0.24, 0.42);
    P.ext = 0.07 * hump(u, 0.1, 0.22) - 0.09 * hit * smooth(seg(u, 0.22, 0.24)); P.lf = -0.4 * hump(u, 0.1, 0.24) - 0.3 * hump(u, 0.24, 0.44); P.lh = 0.75 * hump(u, 0.09, 0.26);
    backStep(P, X, 0.36, 0.56);
    P.dx = 0.42 * hold(u, 0, 0.1, 0.22, 0.34); P.dz = 0.22 * hump(u, 0.34, 0.6) * Math.sin(u * 44); P.dy = 0.1 * hump(u, 0.34, 0.6) * Math.sin(u * 44 + 1);
    P.eyes = u > 0.16 && u < 0.42 ? 'squint' : 'angry'; P.mouth = 'grit'; P.ear = -0.4 * hold(u, 0, 0.1, 0.3, 0.5); P.tx = 0.1 + 0.2 * fwd;
  } },
  tug: { label: '물고 당기기', dur: 0.6, blend: 0.07, attack: true, pose(P, X) { // 콱 문 채 앞발로 버티며 뒤로 끌어당김
    const { u } = X, low = hold(u, 0, 0.08, 0.08, 0.15), fly = hump(u, 0.08, 0.25), pull = hold(u, 0.25, 0.33, 0.48, 0.6), jerk = Math.sin((u - 0.25) * 2 * PI * 8) * pull, fwd = hold(u, 0.08, 0.22, 0.46, 0.6);
    P.y = -0.006 * low - 0.0065 * pull; P.air = 0.008 * fly; P.z = -0.012 * low + 0.042 * fwd - 0.012 * pull - 0.005 * jerk; P.rx = 0.1 * low - 0.1 * fly + 0.16 * pull + 0.03 * jerk; P.ext = 0.06 * fly - 0.03 * pull;
    P.lf = -0.7 * fly - 0.95 * pull; P.lh = 0.6 * fly - 0.45 * pull; P.dx = 0.12 * low + 0.05 * fly - 0.28 * pull + 0.09 * jerk; P.hz = X.side * 0.2 * pull; P.dz = X.side * 0.16 * pull;
    backStep(P, X, 0.42, 0.6);
    P.eyes = 'angry'; P.mouth = u < 0.2 ? (u > 0.08 ? 'gape' : 'grit') : 'grit'; P.ear = -0.4 * pull - 0.2 * fly; P.tx = 0.06 + 0.12 * fly; P.tw = 0.25 * jerk;
  } },
};
export const DOG_ATTACKS = ['bite', ...Object.keys(TRICKS).filter((k) => TRICKS[k].attack)];
