// 건물에서 일하는 동작 (고양이 NPC 가 맡은 건물 자리에서 한다 · client/src/cat-npcs.js POST_WORK)
// 모두 되풀이하는 동작(loop): 고양이가 정한 시간만큼 하다가 다른 동작으로 넘어간다 (character.js LOOP_TIME 60초 = 보낸 쪽이 끝낼 때까지)
// 손에는 일에 맞는 작은 소품을 쥔다 (villager/work-props.js · equip)
//
// 고양이 몸에 맞춘 자세 (cat.html 에서 잰 값, 몸 배율 1 기준):
// · 어깨 높이 0.36 · 큰 머리가 0.34 ~ 0.76 높이, 앞으로 0.22 까지 덮는다. 팔은 0.15 쯤으로 짧다
// · 그래서 아래팔을 접어 가슴 앞으로 들면 손이 턱밑(0.31)에 숨어 위에서 내려다보는 게임 카메라에 안 보인다
//   → 일하는 손은 팔을 거의 편 채 앞 아래로 비스듬히 내밀어 배 앞(높이 0.25, 앞 0.11)에 둔다 (WORK)
// · 머리 높이로 손을 올릴 때는 앞으로는 못 든다(머리에 막힘): 손 흔들기처럼 위팔을 옆으로 들고 아래팔을 세운다 (UP)
// · 게임에서 작업대·계산대 윗면(0.9m)은 고양이 어깨(0.6m)보다 높아 손이 닿지 않는다: 일은 손에 든 소품으로 몸 앞에서 한다
// 앉아서 하는 동작(sit…)은 걸터앉은 다리를 그대로 두고 팔·고개만 바꾼다 (의자 높이 맞춤은 cat-npcs.js SEATED)
import { ACTIONS, ARM_REST, POSE } from './actions.js';

const { kf, crouch } = POSE;
const PI = Math.PI;
const frac = (x) => x - Math.floor(x);
const pulse = (p, a, b) => Math.sin(PI * Math.min(1, Math.max(0, (p - a) / (b - a)))) ** 2; // a~b 사이에서 한 번 부풀었다 가라앉음
const mix = (a, b, w) => a.map((x, i) => x + (b[i] - x) * w);

// 팔 하나: [rx 앞으로(-), out 옆으로 벌림(+, 왼팔·오른팔 거울로), e 팔꿈치 굽힘(-), ein 아래팔을 몸 안쪽으로(+, 음수면 위로 세움)] · hx·hz 손목
function arm(P, s, [rx, out, e, ein = 0], hx = 0, hz = 0) {
  const k = s === 'R' ? -1 : 1;
  P[`shoulder${s}.rx`] = rx;
  P[`shoulder${s}.rz`] = k * out;
  P[`elbow${s}.rx`] = e;
  P[`elbow${s}.rz`] = -k * ein;
  P[`hand${s}.rx`] = hx;
  P[`hand${s}.rz`] = hz;
}
// 자주 쓰는 팔 자세
const WORK = [-0.75, 0.05, -0.15, 0.3]; // 배 앞 가운데 (소품을 받쳐 든 손)
const WORK_IN = [-0.8, 0.05, -0.25, 0.45]; // 배 앞에서 조금 높고 안쪽 (다른 손 위에서 일하는 손)
const WORK_FAR = [-1.0, 0.1, -0.05, 0.3]; // 앞으로 쭉 (밀기)
const WORK_NEAR = [-0.55, 0.12, -0.6, 0.3]; // 몸 쪽으로 당김
const UP = [-0.35, 1.45, -0.25, -1.1]; // 머리 옆으로 들어 아래팔을 세움 (손 흔들기 자세)
const SIDE = [-0.2, 0.75, -0.3, 0]; // 옆으로 조금 들어 내림
const REST = [0.05, ARM_REST, -0.15, 0]; // 편히 내림
const BACK = [0.45, 0.3, -0.6, 0.5]; // 뒷짐
const HIP = [0.25, 0.75, -1.5, 0.3]; // 허리에 짚기

// 선 채로 숨쉬기 (무릎을 아주 살짝 굽혔다 폄) · lean: 허리 숙임
function stand(P, t, lean = 0, bend = 0.1) {
  const b = Math.sin(t * 2.2);
  crouch(P, bend + 0.02 * b);
  P['spine.rx'] += lean + b * 0.012;
  P['spine.sy'] = b * 0.01;
}
// 걸터앉은 다리 (sit 과 같은 자리 · 발은 덜 흔든다)
function seat(P, t) {
  const sw = Math.sin(t * 1.6);
  P['pelvis.py'] = 0.012;
  for (const [s, k] of [['R', 1], ['L', -1]]) {
    P[`hip${s}.rx`] = -1.5;
    P[`hip${s}.rz`] = -k * 0.08;
    P[`knee${s}.rx`] = 1.35 + k * sw * 0.1;
    P[`foot${s}.rx`] = -0.2;
  }
}
// 왼손으로 만드는 것(판자·장부·사발 …)을 배 앞 가운데에 받쳐 들기: 오른손 도구가 이 손 위에서 일한다
const holdL = (P, t, hx = 0.6) => arm(P, 'L', mix(WORK, [-0.7, 0.05, -0.2, 0.35], (Math.sin(t * 1.3) + 1) / 2), hx);
// 박자에 맞춰 고개를 끄덕 (일에 몰두)
const bob = (t, f, a) => Math.max(0, Math.sin(t * f)) * a;

Object.assign(ACTIONS, {
  // 망치질 (작업장·제련소·가구 공방): 왼손에 판자를 받쳐 들고, 오른 망치를 머리 옆으로 들었다가 판자에 탕! 네 번 치고 한 번은 판자를 돌려 살펴본다
  workHammer: { equip: 'wHammer', rate: 28, loop(t, P) { // rate: 내리치는 순간이 뭉개지지 않게 관절이 바짝 따라간다
    const n = t * 1.15, beat = Math.floor(n) % 5, p = frac(n);
    const rest = beat === 4;
    const r = rest ? 0.1 : kf(p, [0, 0], [0.55, 1], [0.72, 0, 'in'], [1, 0]); // 들기 → 내리치기
    const hit = rest ? 0 : pulse(p, 0.7, 0.86);
    stand(P, t, 0.1 + hit * 0.05);
    arm(P, 'R', mix(WORK_IN, UP, r), 0.3 - r * 0.5);
    if (rest) arm(P, 'L', [-0.85, 0.05, -0.35, 0.35], 0.6, Math.sin(p * PI * 2) * 0.7); // 판자를 들어 돌려 보기
    else holdL(P, t);
    P['spine.ry'] = -0.1 + r * 0.08;
    P['root.sy'] = -hit * 0.03;
    P['head.rx'] = rest ? 0.12 : 0.22 - r * 0.12;
    P['head.rz'] = rest ? Math.sin(p * PI * 2) * 0.12 : 0;
  } },
  // 톱질 (작업장·가구 공방): 왼손에 판자를 받쳐 들고 오른손 톱을 앞뒤로 쓱싹쓱싹 · 몸도 박자를 따라 밀고 당긴다
  workSaw: { equip: 'wSaw', loop(t, P) {
    const s = Math.sin(t * 7), push = (s + 1) / 2;
    stand(P, t, 0.14, 0.14);
    arm(P, 'R', mix(WORK_NEAR, WORK_FAR, push), 0.35);
    holdL(P, t);
    P['spine.ry'] = -0.12 + s * 0.06;
    P['root.pz'] = s * 0.006;
    P['head.rx'] = 0.24;
    P['head.rz'] = Math.sin(t * 0.9) * 0.05;
  } },
  // 대패질 (가구 공방): 왼손에 든 판자 위로 오른손 대패를 쓱 밀었다 당긴다 · 네 번째마다 대팻밥을 후 불며 판자를 들여다본다
  workPlane: { equip: 'wPlane', loop(t, P) {
    const n = t / 1.1, p = frac(n), blow = Math.floor(n) % 4 === 3;
    const f = blow ? 0 : kf(p, [0, 0], [0.4, 1, 'out'], [0.5, 1], [1, 0]);
    stand(P, t, 0.12 + f * 0.06, 0.12);
    arm(P, 'R', mix(WORK_NEAR, WORK_FAR, f), 0.5);
    if (blow) arm(P, 'L', [-0.95, 0.05, -0.4, 0.35], 0.6, Math.sin(p * PI * 2) * 0.5); // 판자를 들어 올려 후
    else holdL(P, t);
    P['spine.ry'] = -f * 0.08;
    P['head.rx'] = blow ? 0.1 : 0.24;
    P['head.ry'] = blow ? Math.sin(p * PI) * 0.15 : 0;
    P['root.sy'] = blow ? pulse(p, 0.3, 0.6) * 0.03 : 0;
  } },
  // 풀무질 (제련소): 두 손으로 손풀무를 쥐고 꾹꾹 눌러 바람을 넣는다 · 누를 때마다 무릎을 굽히며 몸으로 민다
  workBellows: { equip: 'wBellows', loop(t, P) {
    const p = frac(t / 0.95), d = kf(p, [0, 0], [0.35, 1, 'in'], [0.45, 1], [1, 0]);
    stand(P, t, 0.1 + d * 0.1, 0.12 + d * 0.22);
    arm(P, 'R', mix([-0.9, 0.1, -0.2, 0.35], [-0.65, 0.05, -0.1, 0.35], d), 0.3);
    arm(P, 'L', mix([-0.75, 0.25, -0.45, 0.6], [-0.6, 0.1, -0.15, 0.5], d), 0.3);
    P['root.sy'] = -pulse(p, 0.3, 0.45) * 0.03;
    P['head.rx'] = 0.18 + d * 0.06;
  } },
  // 숫돌 갈기 (제련소·작업장): 왼손 숫돌 위로 오른손 칼을 짧게 쓱쓱 · 가끔 칼을 머리 옆으로 들어 날을 비춰 본다
  workGrind: { equip: 'wGrind', loop(t, P) {
    const p = frac(t / 5.5), look = pulse(p, 0.7, 0.98);
    const s = Math.sin(t * 10) * (1 - look);
    stand(P, t, 0.14 - look * 0.1, 0.14);
    arm(P, 'R', mix(mix(WORK_IN, WORK_FAR, (s + 1) / 2 * 0.6), [-0.4, 1.2, -0.3, -0.9], look), 0.3 - look * 0.3, look * 0.5);
    holdL(P, t);
    P['spine.ry'] = s * 0.04 - look * 0.15;
    P['head.rx'] = 0.24 - look * 0.3;
    P['head.ry'] = -look * 0.35;
    P['head.rz'] = look * 0.12;
  } },
  // 약 빻기 (약국): 왼손으로 사발을 배 앞에 받치고 오른손 공이로 빙글빙글 갈다가 콩콩 찧는다
  workPestle: { equip: 'wPestle', loop(t, P) {
    const p = frac(t / 5), pound = p > 0.65;
    const a = t * 5;
    const c = pound ? 0 : Math.cos(a), d = pound ? 0 : Math.sin(a);
    const hit = pound ? Math.abs(Math.sin(t * 9)) : 0;
    stand(P, t, 0.12);
    holdL(P, t, 0.5);
    arm(P, 'R', [-0.85 + d * 0.08, 0.06 + c * 0.06, -0.3 - hit * 0.35, 0.45], 0.2);
    P['spine.ry'] = d * 0.04;
    P['head.rx'] = 0.26 + bob(t, 9, 0.05) * (pound ? 1 : 0);
    P['head.rz'] = c * 0.06;
    P['root.sy'] = -hit * 0.015;
  } },
  // 물약 흔들기 (약국): 병을 옆에 들고 찰찰찰 흔들고 → 머리 옆으로 높이 들어 빛에 비춰 보며 고개를 갸웃
  workShake: { equip: 'wPotion', loop(t, P) {
    const p = frac(t / 3.4), up = kf(p, [0, 0], [0.5, 0], [0.62, 1], [0.92, 1], [1, 0]);
    const sh = (1 - up) * Math.sin(t * 22);
    stand(P, t, 0.04 - up * 0.06);
    arm(P, 'R', mix([-0.75 + sh * 0.08, 0.35, -0.35 + sh * 0.15, 0.2], UP, up), 0.2, sh * 0.5);
    arm(P, 'L', REST);
    P['head.rx'] = 0.12 - up * 0.25;
    P['head.ry'] = -up * 0.4;
    P['head.rz'] = up * 0.14 + sh * 0.03;
    P['spine.rz'] = sh * 0.02;
  } },
  // 꽃 다듬기 (꽃집): 왼손에 꽃다발을 세워 들고 오른손으로 이리저리 매만진다 · 가끔 팔을 뻗어 멀리 들고 고개를 갸웃하며 본다
  workArrange: { equip: 'wArrange', loop(t, P) {
    const p = frac(t / 5.5), show = pulse(p, 0.68, 1);
    const tw = Math.sin(t * 4.5) * (1 - show);
    stand(P, t, 0.1 - show * 0.12);
    arm(P, 'L', mix([-0.75, 0.15, -0.3, 0.35], [-1.05, 0.25, -0.05, 0.2], show), 0.2);
    arm(P, 'R', mix([-0.85 + tw * 0.08, 0.02, -0.45 + Math.sin(t * 3.1) * 0.12, 0.5], REST, show), 0.2, tw * 0.3);
    P['head.rx'] = 0.22 - show * 0.12;
    P['head.rz'] = Math.sin(t * 1.4) * 0.08 + show * 0.16;
  } },
  // 게시판 가리키기 (게시판): 오른팔을 앞 위로 쭉 뻗어 게시물을 톡톡 짚어 가며 고개를 들고 읽는다 → 손을 내리고 끄덕 (왼손은 허리)
  // 고양이 팔로는 게시판 판에 손이 닿지 않으므로 붙이는 대신 짚어 보인다
  workPin: { equip: 'none', loop(t, P) {
    const p = frac(t / 4), look = kf(p, [0, 0], [0.62, 0], [0.72, 1], [0.95, 1], [1, 0]);
    const tap = (1 - look) * Math.max(0, Math.sin(t * 9));
    stand(P, t, -0.04 + look * 0.04, 0.06);
    arm(P, 'R', mix([-1.25 + Math.sin(t * 0.9) * 0.08, 0.2 + Math.sin(t * 0.6) * 0.1, -0.05, 0.2], REST, look), 0.2 + tap * 0.5);
    arm(P, 'L', HIP);
    for (const s of ['R', 'L']) P[`foot${s}.rx`] = (P[`foot${s}.rx`] ?? 0) + (1 - look) * 0.25; // 까치발
    P['root.py'] = (1 - look) * 0.008;
    P['head.rx'] = -0.28 + look * 0.32 + bob(t, 6, 0.12) * look;
    P['head.ry'] = Math.sin(t * 0.9) * 0.1 * (1 - look);
  } },
  // 소식 읽기 (게시판·박물관): 종이를 배 앞에 들고 줄을 따라 고개를 좌우로 · 다 읽으면 오른손으로 넘긴다
  workRead: { equip: 'wRead', loop(t, P) {
    const p = frac(t / 4.5), flip = pulse(p, 0.85, 1);
    stand(P, t, 0.08);
    arm(P, 'L', [-0.9, 0.08, -0.15, 0.3], 0.5);
    arm(P, 'R', mix([-0.9, 0.12, -0.15, 0.3], [-1.0, 0.0, -0.35, 0.55], flip), 0.3, flip * 0.6);
    P['head.ry'] = (frac(t / 1.5) - 0.5) * 0.35 * (1 - flip);
    P['head.rx'] = 0.18 + Math.floor(p * 3) * 0.04;
  } },
  // 돋보기로 살피기 (박물관): 허리를 숙여 오른손 돋보기를 앞에 내밀고 들여다보며 천천히 이쪽저쪽 · 왼손은 뒷짐
  workInspect: { equip: 'wInspect', loop(t, P) {
    const sx = Math.sin(t * 0.7), sy = Math.sin(t * 1.1 + 0.5);
    stand(P, t, 0.22, 0.16);
    arm(P, 'R', [-1.0 + sy * 0.08, 0.15 + sx * 0.12, -0.25, 0.3], 0.2);
    arm(P, 'L', BACK);
    P['spine.ry'] = sx * 0.12;
    P['head.ry'] = sx * 0.2;
    P['head.rx'] = 0.18 + sy * 0.05;
    P['root.pz'] = 0.012;
  } },
  // 먼지 털기 (박물관·등대·미용실): 왼손은 허리에 짚고, 오른손 먼지떨이를 탁탁 털며 왼쪽에서 오른쪽으로 쓸어 간다
  workDust: { equip: 'wDust', loop(t, P) {
    const sweep = Math.sin(t * 0.9), flick = Math.sin(t * 16);
    stand(P, t, 0.06);
    arm(P, 'R', [-1.0 + Math.sin(t * 0.6) * 0.25, 0.4 - sweep * 0.35, -0.3, 0.2], 0.2, flick * 0.5);
    arm(P, 'L', HIP);
    P['spine.ry'] = sweep * 0.2;
    P['head.ry'] = sweep * 0.25;
    P['head.rx'] = 0.02;
  } },
  // 저울 달기 (과수원 관리소): 옆 아래 바구니에서 사과를 집어 앞으로 내밀어 살짝 놓는 시늉 → 저울 바늘을 들여다보며 끄덕
  workWeigh: { equip: 'wWeigh', loop(t, P) {
    const p = frac(t / 3.6);
    const side = kf(p, [0, 0], [0.18, 1], [0.3, 1], [0.5, 0]); // 옆(오른쪽 아래)으로 가서 집기
    const put = kf(p, [0.3, 0], [0.5, 1], [0.6, 1], [0.72, 0]);
    const look = pulse(p, 0.62, 1);
    stand(P, t, 0.08 + side * 0.1 + look * 0.12, 0.1 + side * 0.25);
    arm(P, 'R', mix(mix(WORK, [-0.15, 0.55, -0.1, 0], side), WORK_FAR, put), 0.2);
    arm(P, 'L', mix(REST, [-0.8, 0.15, -0.15, 0.3], put), 0.3); // 왼손은 놓을 때 받쳐 준다
    P['spine.ry'] = -side * 0.45;
    P['head.ry'] = -side * 0.4;
    P['head.rx'] = 0.12 + look * 0.16 + bob(t, 7, 0.1) * look;
  } },
  // 장부 쓰기 (약국·과수원·사육장): 왼손에 장부를 펴 들고 오른손 펜으로 사각사각 · 가끔 펜을 들고 고개를 갸웃 생각
  workWrite: { equip: 'wWrite', loop(t, P) {
    const p = frac(t / 5), think = pulse(p, 0.7, 1);
    const w = Math.sin(t * 14) * (1 - think);
    stand(P, t, 0.08);
    holdL(P, t, 0.7);
    arm(P, 'R', mix([-0.82 + w * 0.02, 0.04 + Math.sin(t * 1.8) * 0.04, -0.32, 0.5], [-0.75, 0.35, -0.5, 0.1], think), 0.2, w * 0.25);
    P['head.rx'] = 0.28 - think * 0.3;
    P['head.rz'] = think * 0.14;
    P['head.ry'] = think * 0.15;
  } },
  // 먹이 뿌리기 (사육장): 왼손에 바가지를 끼고 오른손으로 한 줌 떠서 앞으로 휙휙 흩뿌린다
  workFeed: { equip: 'wFeed', loop(t, P) {
    const p = frac(t / 1.6);
    const scoop = kf(p, [0, 0], [0.25, 1], [0.4, 1], [0.55, 0]);
    const toss = kf(p, [0.45, 0], [0.62, 1, 'out'], [0.8, 0.8], [1, 0]);
    stand(P, t, 0.08 + scoop * 0.06);
    arm(P, 'L', [-0.7, 0.15, -0.2, 0.35], 0.6);
    arm(P, 'R', mix(mix([-0.7, 0.1, -0.3, 0.4], [-0.75, 0.0, -0.4, 0.55], scoop), [-1.15, 0.65, -0.05, 0], toss), 0.4 - toss * 0.7, -toss * 0.3);
    P['spine.ry'] = 0.08 - toss * 0.22;
    P['head.rx'] = 0.16 - toss * 0.12;
    P['head.ry'] = -toss * 0.15;
  } },
  // 밧줄 당기기 (부두): 두 손을 번갈아 앞으로 뻗어 줄을 잡고 허리 쪽으로 당긴다 · 몸을 뒤로 젖혀 버틴다
  workRope: { equip: 'none', loop(t, P) {
    const ph = t * 4;
    stand(P, t, -0.1, 0.3);
    for (const [s, o] of [['R', 0], ['L', PI]]) {
      const r = (Math.sin(ph + o) + 1) / 2; // 1: 앞으로 뻗음 · 0: 허리 쪽으로 당김
      arm(P, s, mix([-0.15, 0.2, -0.75, 0.3], [-1.15, 0.12, -0.05, 0.2], r), 0.2);
    }
    P['spine.ry'] = Math.sin(ph) * 0.08;
    P['root.pz'] = -0.01 + Math.sin(ph * 2) * 0.004;
    P['head.rx'] = 0.1;
  } },
  // 먼 바다 보기 (등대·부두): 접은 망원경을 머리 옆으로 들어 바다 쪽을 보며 천천히 이쪽저쪽 · 가끔 까치발
  workLookout: { equip: 'wLook', loop(t, P) {
    const sw = Math.sin(t * 0.55), toe = pulse(frac(t / 7), 0.5, 0.8);
    stand(P, t, -0.04, 0.08);
    arm(P, 'R', [-0.5, 1.35, -0.3, -1.3], 0.4);
    arm(P, 'L', HIP);
    for (const s of ['R', 'L']) P[`foot${s}.rx`] = (P[`foot${s}.rx`] ?? 0) + toe * 0.3;
    P['root.py'] = toe * 0.01;
    P['spine.ry'] = sw * 0.25;
    P['head.ry'] = sw * 0.3 - 0.12;
    P['head.rx'] = -0.12 - toe * 0.05;
  } },
  // 가위질 (미용실): 왼손으로 손님 머리카락을 집어 들고 오른손 가위를 싹둑싹둑 · 옆으로 조금씩 옮겨 가며 고개를 갸웃
  workSnip: { equip: 'wSnip', loop(t, P) {
    const mv = Math.sin(t * 0.8), snip = Math.max(0, Math.sin(t * 13));
    stand(P, t, 0.04);
    arm(P, 'L', [-1.1, 0.2, -0.15, 0.3], 0.2);
    arm(P, 'R', [-1.05 + mv * 0.08, 0.3, -0.2 - snip * 0.1, 0.3], 0.1, snip * 0.35);
    P['spine.ry'] = mv * 0.15;
    P['spine.rz'] = mv * 0.04;
    P['head.rz'] = mv * 0.12;
    P['head.rx'] = 0.06;
  } },
  // 빗질 (미용실): 오른손 빗으로 위에서 아래로 길게 쓸어내리고, 왼손은 살짝 받쳐 준다
  workComb: { equip: 'wComb', loop(t, P) {
    const p = frac(t / 1.3), d = kf(p, [0, 0], [0.65, 1], [1, 0]);
    stand(P, t, 0.04 + d * 0.06);
    arm(P, 'R', mix([-1.25, 0.3, -0.15, 0.2], [-0.6, 0.25, -0.15, 0.3], d), 0.3);
    arm(P, 'L', [-1.0, 0.2, -0.2, 0.3], 0.2);
    P['head.rz'] = 0.1;
    P['head.rx'] = d * 0.12;
  } },
  // 옷 개기 (옷가게): 두 손으로 옷을 펴 들고 → 반으로 접어 모으고 → 앞에 내려놓고 톡톡 편다
  workFold: { equip: 'wFold', loop(t, P) {
    const p = frac(t / 2.6);
    const wide = kf(p, [0, 0.3], [0.2, 1], [0.35, 1], [0.5, 0]);
    const down = kf(p, [0.45, 0], [0.62, 1], [0.88, 1], [1, 0]);
    const pat = Math.max(0, Math.sin(t * 14)) * pulse(p, 0.64, 0.86);
    stand(P, t, 0.08 + down * 0.14, 0.1 + down * 0.12);
    for (const s of ['R', 'L']) arm(P, s, mix(mix([-0.85, 0.05, -0.15, 0.4], [-0.75, 0.6, -0.05, 0], wide), [-0.6, 0.1, -0.05 - pat * 0.15, 0.3], down), 0.3 + pat * 0.3);
    P['head.rx'] = 0.12 + down * 0.14;
  } },
  // 줄자 재기 (옷가게): 두 팔을 옆으로 쭉 벌려 줄을 펴고 → 오른손을 배 앞으로 가져와 눈금을 들여다본다
  workMeasure: { equip: 'none', loop(t, P) {
    const p = frac(t / 3.4);
    const wide = kf(p, [0, 0], [0.22, 1], [0.5, 1], [0.62, 0]);
    const read = pulse(p, 0.6, 1);
    stand(P, t, read * 0.12);
    arm(P, 'R', mix(mix(WORK, [-0.4, 1.2, 0, 0], wide), [-0.95, 0.1, -0.25, 0.35], read), 0.2);
    arm(P, 'L', mix(WORK, [-0.4, 1.2, 0, 0], wide), 0.2);
    P['head.ry'] = -read * 0.2 + wide * Math.sin(t * 1.2) * 0.25;
    P['head.rx'] = read * 0.25;
  } },

  // 앉아서 동전 세기 (상점 계산대): 무릎 위로 손을 모아 동전을 하나씩 톡톡 옮기며 고개도 까딱 · 다 세면 두 손을 비비며 흐뭇
  sitCount: { equip: 'wCount', loop(t, P) {
    seat(P, t);
    const p = frac(t / 5), rub = pulse(p, 0.75, 1), c = Math.max(0, Math.sin(t * 6)) * (1 - rub);
    arm(P, 'R', [-0.8 - c * 0.15, 0.08 - c * 0.05, -0.25 - c * 0.25 - rub * 0.4, 0.4 + rub * 0.2], 0.3 - c * 0.3, Math.sin(t * 18) * rub * 0.3);
    arm(P, 'L', [-0.75, 0.08, -0.2 - rub * 0.45, 0.4 + rub * 0.2], 0.5, -Math.sin(t * 18) * rub * 0.3);
    P['spine.rx'] = 0.1 - rub * 0.1;
    P['head.rx'] = 0.22 + c * 0.06 - rub * 0.22;
    P['head.rz'] = rub * Math.sin(t * 3) * 0.12;
  } },
  // 앉아서 도장 찍기 (마을회관 창구): 왼손으로 서류를 받쳐 들고 오른손 도장을 머리 옆으로 들었다가 쾅! · 세 번 찍으면 서류를 옆으로 넘긴다
  sitStamp: { equip: 'wStamp', rate: 26, loop(t, P) {
    seat(P, t);
    const n = t / 1.3, beat = Math.floor(n) % 4, p = frac(n);
    const pass = beat === 3;
    const r = pass ? 0 : kf(p, [0, 0], [0.45, 1], [0.6, 0, 'in'], [1, 0]);
    const hit = pass ? 0 : pulse(p, 0.58, 0.72);
    const sl = pass ? pulse(p, 0.1, 0.9) : 0;
    arm(P, 'R', mix(WORK_IN, UP, r * 0.8), 0.3 - r * 0.4);
    arm(P, 'L', mix(WORK, [-0.6, 0.6, -0.1, 0], sl), 0.6);
    P['spine.rx'] = 0.1 + hit * 0.04;
    P['spine.ry'] = sl * 0.15;
    P['root.sy'] = -hit * 0.025;
    P['head.rx'] = 0.22 - r * 0.08;
    P['head.ry'] = sl * 0.3;
  } },
  // 앉아서 서류 쓰기 (마을회관·상점): 왼손에 장부를 받쳐 들고 오른손 펜으로 사각사각 · 가끔 고개를 들어 생각
  sitWrite: { equip: 'wWrite', loop(t, P) {
    seat(P, t);
    const p = frac(t / 6), up = pulse(p, 0.72, 0.98), w = Math.sin(t * 15) * (1 - up);
    holdL(P, t, 0.7);
    arm(P, 'R', mix([-0.82 + w * 0.02, 0.04 + Math.sin(t * 1.6) * 0.04, -0.32, 0.5], [-0.75, 0.35, -0.5, 0.1], up), 0.2, w * 0.25);
    P['spine.rx'] = 0.1 - up * 0.1;
    P['head.rx'] = 0.28 - up * 0.32;
    P['head.rz'] = up * 0.12;
  } },
  // 앉아서 기지개 (의자에 앉은 고양이가 가끔 · cat-npcs.js seatSteps): 두 팔을 V 자로 쭉 뻗고 몸을 뒤로 젖히며 고개를 들어 부르르 → 툭 내려놓고 어깨를 으쓱
  // 되풀이하지 않고 한 번만 (3.6초) 한 뒤 걸터앉은 자세(sit)로 돌아간다 (character.js BASE)
  // 머리가 커서 머리 위로 곧게 올리면 팔이 머리 뒤에 가려진다: 옆으로 크게 벌려 V 자로 뻗는다
  sitStretch: { duration: 3.6, equip: 'none', next: 'sit', fn(p, P) {
    const t = p * 3.6;
    seat(P, t);
    const up = kf(p, [0, 0], [0.28, 1, 'out'], [0.66, 1], [0.86, 0, 'in'], [1, 0]);
    const shiver = Math.sin(t * 22) * pulse(p, 0.3, 0.66) * 0.04; // 쭉 뻗은 채 부르르
    const shrug = pulse(p, 0.84, 1);
    for (const s of ['R', 'L']) arm(P, s, mix([-0.7, 0.1, -0.6, 0.4], [0.2 + shiver, 2.2, 0, 0], up));
    P['spine.rx'] = 0.05 - up * 0.25;
    P['head.rx'] = -up * 0.45;
    P['head.rz'] = shiver * 1.5;
    P['root.sy'] = up * 0.03 - shrug * 0.02; // 쭉 늘였다가 · 툭 내려놓으며 살짝 움츠림
  } },
  // 앉아서 하품 (의자에 앉은 고양이가 가끔): 고개를 들며 입을 쩍 벌리고 눈을 질끈 · 팔을 살짝 들었다가 → 입을 다물고 입맛을 다시며 도리도리
  // yawn.rx: 고양이 머리의 하품 입 벌림 정도 0~1 (animal-head.js updateCatBody 가 입을 키우고 눈을 감긴다 · 이 동작이 끝나면 0 으로 돌아간다)
  sitYawn: { duration: 3.2, equip: 'none', next: 'sit', fn(p, P) {
    const t = p * 3.2;
    seat(P, t);
    const open = kf(p, [0, 0], [0.2, 0.35], [0.4, 1, 'out'], [0.72, 1], [0.86, 0, 'in'], [1, 0]);
    const smack = pulse(p, 0.84, 1);
    P['yawn.rx'] = open;
    for (const s of ['R', 'L']) arm(P, s, mix([-0.7, 0.1, -0.6, 0.4], [-0.95, 0.6, -0.9, 0.15], open));
    P['spine.rx'] = 0.05 - open * 0.15;
    P['head.rx'] = -open * 0.4 + smack * 0.06;
    P['head.rz'] = smack * Math.sin(t * 12) * 0.08;
    P['root.sy'] = open * 0.02;
  } },
  // 앉아서 졸기 (의자에 앉은 고양이가 가끔): 눈이 스르르 감기고 고개가 꾸벅 떨어졌다가 살짝 들리고 다시 꾸벅 · 몸도 앞으로 늘어짐
  // → 화들짝 깨서 고개를 번쩍 들고 눈을 뜬 뒤 두리번 (6.5초 한 번 · 끝나면 걸터앉은 자세)
  // doze.rx: 고양이 머리의 눈 감은 정도 0~1 (animal-head.js updateCatBody 가 눈을 감긴다)
  sitDoze: { duration: 6.5, equip: 'none', next: 'sit', fn(p, P) {
    const t = p * 6.5;
    seat(P, t);
    const sleep = kf(p, [0, 0], [0.15, 1, 'out'], [0.76, 1], [0.79, 0, 'out'], [1, 0]); // 깨는 순간 눈을 번쩍
    const nod = kf(p, [0, 0], [0.22, 0.7], [0.32, 0.45], [0.48, 1], [0.58, 0.8], [0.76, 1], [0.79, -0.35, 'out'], [0.88, 0.05], [1, 0]); // 꾸벅 · 살짝 들림 · 더 꾸벅 · 번쩍
    const jolt = pulse(p, 0.76, 0.86);
    const look = pulse(p, 0.84, 1);
    P['doze.rx'] = sleep;
    for (const s of ['R', 'L']) arm(P, s, mix([-0.7, 0.1, -0.6, 0.4], [-0.45, 0.05, -0.35, 0.35], sleep)); // 손이 무릎으로 툭 떨어짐
    if (jolt) for (const s of ['R', 'L']) arm(P, s, mix([-0.7, 0.1, -0.6, 0.4], [-0.8, 0.45, -0.9, 0.2], jolt)); // 화들짝: 팔이 움찔
    P['spine.rx'] = 0.05 + nod * 0.12;
    P['head.rx'] = nod * 0.5;
    P['head.ry'] = look * Math.sin(t * 5) * 0.35; // 깬 뒤 두리번
    P['root.sy'] = -sleep * 0.015 + jolt * 0.025;
  } },
});
