// 깊은 숲·안개 늪·모래바람 사막 몬스터 고유 스킬 실행 (수치는 shared/monskill.js · 설계는 docs/숲_사냥터_설계.md 10장 · docs/늪_사냥터_설계.md · docs/사막_몬스터_설계.md)
// plaza-monsters.js 가 몬스터마다 하나 만들고, 맡은 화면이 쓰기로 정하면(start) 겨눈 자리를 다른 화면에 보낸다. 모든 화면이 같은 순서로 틀고(step),
// 닿았는지는 화면마다 제 캐릭터(me)로 본다 (보통 공격·숲 보스와 같음). 예고 판은 처음 쓸 때 만든다 (숲 몬스터 106마리가 미리 들고 있지 않게)
// 동작은 몬스터마다 스킬 전용 동작(skill)을 튼다: 예고(warn) 동안은 닿는 순간(SKILL_HIT)이 예고 끝에 맞게 빠르기를 바꾸고, 닿은 뒤로는 제 빠르기. 부엉이·빙빙 독수리는 날기(soar)
import { MON_SKILLS, SKILL_START, SKILL_JITTER, SKILL_ELITE_COOL } from '../../../shared/monskill.js';
import { MOUNT_ICE, mountIceAt } from '../../../shared/mountain.js';
import { warning } from './groundmark.js';
import { FX } from '../fx.js';
import { createZaps } from '../zap.js';
import { createTapeFx } from './tapefx.js';
import { floatText } from './bossgimmick.js';
import { crumbBall } from './soettong.js';
import * as THREE from 'three';

const PI = Math.PI;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const sm = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const STRIKE = 0.47; // 몬스터 attack 동작에서 닿는 순간 (plaza-monsters STRIKE_AT)
// 몬스터 skill 동작에서 닿는 순간 (초, 빠르기 1 기준 · 각 몬스터 파일 MOTIONS.skill 의 설명과 같게)
const SKILL_HIT = { dotori: 1.25, gosum: 2.6, beoseot: 1.0, ikki: 0.9, gaeguri: 0.9, bandi: 0.8, saseum: 0.8, neukdae: 0.8,
  // 늪 몬스터 (동작만 먼저 만듦 · shared/monskill.js 에 수치가 들어가면 쓰임)
  ureong: 0.35, somgeum: 1.0, mulpul: 1.1, gamul: 1.4, waegari: 1.1, meok: 1.0, jangeo: 1.1, geobuk: 1.0, geomi: 1.0,
  // 사막 몬스터
  yeou: 1.0, jeongal: 1.2, seonin: 1.0, ttat: 1.0, domabaem: 0.9, sapo: 1.2, sanyang: 1.1, kobeura: 0.9, soettong: 0.9, jakal: 0.8, mira: 0.9,
  // 설산 자작나무 눈밭
  tokki: 0.9, bunpil: 1.0, alpaka: 1.0, dambi: 1.1,
  // 설산 거울 얼음 호수 (바다코끼리는 끌어당기는 때 · 두루미는 첫 울림)
  penggwin: 0.9, bada: 1.2, wonsung: 1.0, durumi: 1.0,
  yakeu: 1.1, pyobeom: 1.0, agiyong: 1.0, seorin: 1.2 };

// M: 몬스터 쪽 손잡이 — x·z·heading(읽고 씀) · bodyR · stats · go(x, z) 막히면 미끄러지며 옮김 · play(동작) · setRate(동작 빠르기) · setAir(m)
//   · hurt(배수, 치명 배수) 내 캐릭터가 맞음 · slow(초, 알림) · push(x, z, m) 그 자리에서 바깥으로 밀림(음수면 끌려옴) · gy(x, z) 땅 높이 · attackNow() 보통 공격 쿨다운 없앰
//   · mate() 함께 다니는 짝 (늑대: 짝의 callMate 를 가진 것, 없으면 null) · elite
//   · daze(초) 이 몬스터가 멍해짐 (하던 스킬이 끊기고 머리 위에 별) · hurt 는 맞았으면 true (피하거나 구르면 false) · status(st) 스킬 상태 이상 걸기 (shared/monskill.js st)
export function createSkill(scene, kind, M) {
  const SK = MON_SKILLS[kind];
  if (!SK) return null;
  const marks = {};
  const mark = (key, shape, opts) => {
    if (!marks[key]) { marks[key] = warning(shape, opts); for (const m of marks[key].meshes) scene.add(m); }
    return marks[key];
  };
  const hideAll = () => { for (const w of Object.values(marks)) w.hide(); };
  // 스킬 본 공격이 닿음: 맞았으면 스킬 상태 이상(st)도 (포자 구름·먹물 웅덩이의 1초마다 피해는 M.hurt 그대로, 걸지 않음)
  const hit = (mul, crit) => { const ok = M.hurt(mul, crit); if (ok && SK.st) M.status?.(SK.st); return ok; };
  let cur = null; // 쓰는 중: { t, W, tx, tz, a, spots, hit, ... }
  let cool = SKILL_START;
  let cloud = null; // 포자 구름 { x, z, left, tick, puff }
  let pools = []; // 먹물 웅덩이 [{ x, z, left }] (밟으면 1초마다)
  let poolTick = 1;
  let strip = null; // 눈토끼가 그은 하얀 줄 { x0, z0, a, len(), left }: 밟으면 미끄러짐
  const SPOTS = kind === 'dotori' || kind === 'mulpul' || kind === 'meok' || kind === 'wonsung'; // 학생 자리(와 그 좌우)에 원
  const DASH = kind === 'neukdae' || kind === 'somgeum' || kind === 'geobuk' || kind === 'sapo' || kind === 'jakal' || kind === 'tokki' || kind === 'penggwin' || kind === 'yakeu' || kind === 'agiyong'; // 직선으로 달려듦·미끄러짐·굴러옴 (새끼용은 날개를 접었을 때만)
  const LANE = kind === 'ikki' || kind === 'gaeguri' || kind === 'waegari' || kind === 'alpaka'; // 제자리에서 앞으로 직선
  const SELF = kind === 'gosum' || kind === 'beoseot' || kind === 'jangeo' || kind === 'dambi'; // 제 둘레 원
  const FAN = kind === 'saseum' || kind === 'geomi' || kind === 'yeou' || kind === 'bunpil' || kind === 'domabaem' || kind === 'sanyang'; // 앞 부채꼴
  const DIVE = kind === 'bueong' || kind === 'doksuri'; // 날아올라 그림자가 따라오다 내리꽂음
  const PAIR = kind === 'neukdae' || kind === 'jakal'; // 둘이 함께 씀
  // 유적 몬스터의 물건들 (처음 쓸 때 만듦): 코브라 빛기둥 · 쇠똥구리 가루 공 · 미라냥 두루마리
  let prop = null;
  const makeProp = () => {
    prop = new THREE.Group();
    const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });
    const put = (geo, mat) => { const m = new THREE.Mesh(geo, mat); prop.add(m); return m; };
    if (kind === 'kobeura') for (const [r0, r1, color] of [[0.27, 0.2, '#ffd34d'], [0.16, 0.09, '#fff3b0']]) { // 돋보기 빛: 알에서 넓게 나와 땅의 한 점으로 모임 (바깥 노란 빛 · 가운데 밝은 심)
      put(new THREE.CylinderGeometry(r0, r1, 1, 28, 1, true).translate(0, -0.5, 0).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
    }
    else if (kind === 'ttat') for (let i = 0; i < SK.n; i++) { // 하늘에서 떨어지는 큰 물방울 (위가 뾰족)
      const w = put(new THREE.SphereGeometry(0.2, 20, 14), new THREE.MeshStandardMaterial({ color: '#9be0f8', emissive: '#2f86a8', emissiveIntensity: 0.45, roughness: 0.25, transparent: true, opacity: 0.88 }));
      const p = w.geometry.attributes.position;
      for (let j = 0; j < p.count; j++) if (p.getY(j) > 0) { const q = p.getY(j) / 0.2; p.setXYZ(j, p.getX(j) * (1 - 0.55 * q * q), p.getY(j) * (1 + 1.1 * q), p.getZ(j) * (1 - 0.55 * q * q)); }
      w.geometry.computeVertexNormals();
      w.castShadow = true;
      w.visible = false;
    }
    else if (kind === 'soettong') put(crumbBall(), std('#ffffff', { vertexColors: true })).castShadow = true;
    else { // 두루마리: 종이 통과 종이 심
      put(new THREE.CylinderGeometry(1, 1, SK.halfW * 2 * 0.82, 26).rotateZ(PI / 2), std('#fbf6ea')).castShadow = true;
      put(new THREE.CylinderGeometry(0.42, 0.42, SK.halfW * 2 * 0.84, 18).rotateZ(PI / 2), std('#b98a5c'));
    }
    prop.visible = false;
    scene.add(prop);
  };
  let angleText = null; // 각도기 산양: 바닥에 뜨는 각도 (처음 쓸 때 만듦)
  const RING = kind === 'bandi' || kind === 'jeongal'; // 제 둘레 고리 (몸 가까이와 바깥은 안전)
  let tapeFx = null; // 테이프 거미 '칭칭 테이프': 날아가 땅에 붙는 테이프 줄 · 맞은 학생 몸에 감기는 띠 (처음 쓸 때 만듦)
  let dim = 0; // 반딧불이: 빛이 꺼져 회피 0 인 남은 시간
  // 반딧불이 번개 고리: 전격술사 번개 줄기(zap.js)로 땅 위에 지글거리는 고리 + 몸에서 고리로 뻗는 가지 (처음 쓸 때 만듦)
  let zaps = null, bolt = null; // bolt: { t, x, z, gy }
  const BOLT_LIFE = 0.55;
  // 찌릿 장어 '찌릿 고리': 몸에서 땅으로 번개가 퍼지며 고리가 바깥(SK.r)까지 확 번져 나가고, 뒤따라 안쪽 고리 · 고리 끝에서 바깥으로 갈라지는 잔가지
  const EEL_LIFE = 0.75;
  function eelTick() {
    const t = bolt.t, gy = bolt.gy, y = gy + 0.08, col = { core: '#fff27a', halo: '#ffe04a', haloA: 0.7 };
    const fade = (a, b) => Math.max(0, 1 - Math.max(0, t - a) / (b - a)) ** 0.7;
    const ringAt = (key, R, w, alpha, n = 26) => { // 톱니처럼 안팎으로 꺾인 고리 (둥근 테가 아니라 번개로 보이게)
      const pts = [];
      for (let i = 0; i <= n; i++) { const q = (i / n) * PI * 2 + bolt.spin, r = R * (1 + (i % n % 2 ? 0.1 : -0.07) * (0.6 + 0.4 * Math.sin(i * 2.3 + bolt.spin))); pts.push(new THREE.Vector3(bolt.x + Math.sin(q) * r, y, bolt.z + Math.cos(q) * r)); }
      zaps.set(key, pts, { w, alpha, dots: false, ...col });
    };
    const R1 = 0.35 + (SK.r - 0.35) * sm(t / 0.28); // 바깥 고리: 0.28초에 끝까지 번짐
    ringAt('ring', R1, 1.4, fade(0.3, EEL_LIFE));
    if (t > 0.08) ringAt('ring2', 0.25 + (SK.r * 0.55 - 0.25) * sm((t - 0.08) / 0.3), 1, fade(0.3, EEL_LIFE) * 0.85, 16); // 뒤따르는 안쪽 고리
    const body = new THREE.Vector3(bolt.x, gy + 0.32, bolt.z); // 일어선 몸 가운데쯤
    if (t < 0.45) for (let i = 0; i < 5; i++) { // 몸에서 고리로 뻗는 줄기: 가닥마다 각도·꺾인 자리가 달라 거미줄처럼 가지런하지 않게
      const q = bolt.arms[i], k = 0.4 + 0.25 * ((i * 53) % 7) / 7, side = (i % 2 ? 1 : -1) * 0.35;
      const Ri = R1 * (0.8 + 0.2 * ((i * 31) % 5) / 5);
      const mid = new THREE.Vector3(bolt.x + Math.sin(q + side) * Ri * k, y + 0.05, bolt.z + Math.cos(q + side) * Ri * k);
      zaps.set(`arm${i}`, [body, mid, new THREE.Vector3(bolt.x + Math.sin(q) * Ri, y, bolt.z + Math.cos(q) * Ri)], { w: 1, alpha: fade(0.15, 0.45), ...col });
    }
    if (t > 0.22 && t < 0.6) for (let i = 0; i < 7; i++) { // 고리 끝에서 바깥으로 갈라져 나가는 잔가지
      const q = bolt.forks[i], r0 = SK.r * 0.97, r1 = SK.r + 0.45 + 0.35 * ((i * 37) % 10) / 10;
      zaps.set(`fork${i}`, [new THREE.Vector3(bolt.x + Math.sin(q) * r0, y, bolt.z + Math.cos(q) * r0), new THREE.Vector3(bolt.x + Math.sin(q + 0.12) * r1, y, bolt.z + Math.cos(q + 0.12) * r1)], { w: 0.9, alpha: fade(0.35, 0.6), ...col });
    }
    if (t >= EEL_LIFE) bolt = null;
  }
  // 사포 가오리 '찌릿 스치기': 지나온 길을 따라 번개가 지글거리다 꺼짐
  function rayTick() {
    const { t, x, z, a, len, gy } = bolt, RUN = SK.run, L = len(), alpha = Math.max(0, 1 - Math.max(0, t - RUN) / 0.35), s = Math.sin(a), c = Math.cos(a), col = { core: '#fff27a', halo: '#ffe04a', haloA: 0.7 };
    for (const [i, side] of [-1, 1].entries()) {
      const n = Math.max(2, Math.round(L * 1.6)), pts = [], from = Math.max(0, L - 4.5);
      for (let j = 0; j <= n; j++) { const d = from + (L - from) * j / n, o = side * SK.halfW * 0.55 * (j % 2 ? 1.25 : 0.7); pts.push(new THREE.Vector3(x + s * d + c * o, gy(x + s * d, z + c * d) + 0.1, z + c * d - s * o)); }
      if (L > 0.4 && alpha > 0.02) zaps.set(`run${i}`, pts, { w: 1, alpha, dots: false, ...col });
    }
    if (t >= RUN + 0.35) bolt = null;
  }
  function boltTick(dt) {
    if (!bolt) return;
    bolt.t += dt;
    if (bolt.eel) eelTick();
    else if (bolt.ray) rayTick();
    else if (bolt.t < BOLT_LIFE) {
      const a = Math.max(0, 1 - bolt.t / BOLT_LIFE) ** 0.6, R = (SK.inner + SK.r) / 2, y = bolt.gy + 0.12, N = 14;
      const ringPts = [];
      for (let i = 0; i <= N; i++) { const q = (i / N) * PI * 2; ringPts.push(new THREE.Vector3(bolt.x + Math.sin(q) * R, y, bolt.z + Math.cos(q) * R)); }
      const col = { core: '#fff27a', halo: '#ffe04a', haloA: 0.7 }; // 밝은 숲 바닥에서 바래지 않게 진한 노랑 심 + 노란 테두리
      zaps.set('ring', ringPts, { w: 1.3, alpha: a, dots: false, ...col });
      const body = new THREE.Vector3(bolt.x, bolt.gy + 0.45, bolt.z);
      for (let i = 0; i < 6; i++) { const q = (i / 6) * PI * 2 + bolt.spin; zaps.set(`arm${i}`, [body, new THREE.Vector3(bolt.x + Math.sin(q) * R, y, bolt.z + Math.cos(q) * R)], { w: 0.8, alpha: a, ...col }); }
    } else bolt = null;
    zaps.update(performance.now() / 1000); // 이번 장면에 set 하지 않은 줄기는 지움 (끝나면 모두 치워짐)
  }
  const eva0 = M.stats.eva;
  const coolOf = (solo) => ((solo ? SK.soloCool : SK.cool) ?? SK.cool) * (M.elite ? SKILL_ELITE_COOL : 1) + (Math.random() * 2 - 1) * SKILL_JITTER;
  const toward = (x, z) => Math.atan2(x - M.x, z - M.z);
  const RED = kind === 'domabaem' || kind === 'sapo' || kind === 'doksuri' || kind === 'sanyang', EARTH = RED ? '#a8653a' : '#a88148'; // 붉은 바위 골짜기: 모래와 자국도 붉은 흙빛
  const fxAt = (k0, n, x, z, o = {}) => { const k = RED ? { sand: 'redsand', sandpuff: 'redpuff' }[k0] ?? k0 : k0; const gy = M.gy(x, z); FX.burst(k, n, x, gy + 0.15, z, { floor: gy, power: 0.8, ...o }); };
  const ring = (k, n, r) => { for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; fxAt(k, 2, M.x + Math.sin(a) * r, M.z + Math.cos(a) * r, { dir: [Math.sin(a), Math.cos(a)], spread: 0.6 }); } };
  // 조금 뒤에 터질 효과 (tick 이 때를 봄): 부채꼴 물결처럼 차례로 번지게
  let waits = [];
  const later = (sec, fn) => { if (sec <= 0) fn(); else waits.push({ sec, fn }); };
  // 땅에 잠깐 남는 자국 (긁힌 모래 · 젖은 자리 · 색연필 선 · 그을음): draw(지난 시간 비율 0~1, 초) → [x, z, 방향, 가로, 세로, 진하기]. 예고 판과 따로 두어 hideAll 에 지워지지 않는다
  const stains = {};
  const stain = (key, shape, color, life, draw, opts) => {
    const s = stains[key] ??= { w: warning(shape, { color, ...opts }) };
    if (!s.life) for (const m of s.w.meshes) { m.renderOrder = 1; scene.add(m); }
    Object.assign(s, { t: 0, life, draw, on: true });
  };
  const fxTick = (dt) => {
    if (waits.length) { const now = waits.filter((w) => (w.sec -= dt) <= 0); if (now.length) { waits = waits.filter((w) => w.sec > 0); for (const w of now) w.fn(); } }
    for (const s of Object.values(stains)) {
      if (!s.on) continue;
      s.t += dt;
      if (s.t >= s.life) { s.on = false; s.w.hide(); continue; }
      const [x, z, a, sx, sz, alpha] = s.draw(s.t / s.life, s.t), [back, fill] = s.w.meshes;
      s.w.show(x, z, a, sx, sz, 1);
      back.material.opacity = alpha; fill.visible = false;
    }
  };
  const fade = (u, from = 0.35) => (u < from ? 1 : 1 - sm((u - from) / (1 - from))); // 자국이 옅어짐
  // 앞 부채꼴(반각 half)로 0.24초 동안 번져 나가는 물결: 가까운 데부터 차례로 kinds [[종류, 개수], ...] 가 바깥으로 튐
  const fanWave = (half, R, kinds) => {
    const x0 = M.x, z0 = M.z, h = M.heading;
    for (let j = 1; j <= 5; j++) later((j - 1) * 0.055, () => {
      const r = R * (j - 0.4) / 5, n = Math.max(2, Math.round(half * r * 1.7));
      for (let i = 0; i < n; i++) {
        const q = h + half * 0.92 * (((i + 0.5 + (Math.random() - 0.5) * 0.6) / n) * 2 - 1), x = x0 + Math.sin(q) * r, z = z0 + Math.cos(q) * r;
        for (const [k, c] of kinds) fxAt(k, c, x, z, { dir: [Math.sin(q), Math.cos(q)], spread: 0.45, power: 1 });
      }
    });
  };
  // 직선 띠 안인지 (가운데 x0,z0 에서 a 쪽으로 len, 반폭 hw · 0.3m 여유)
  const inLane = (me, x0, z0, a, len, hw) => {
    const dx = me.x - x0, dz = me.z - z0;
    const along = dx * Math.sin(a) + dz * Math.cos(a), side = dx * Math.cos(a) - dz * Math.sin(a);
    return along > -0.3 && along < len + 0.3 && Math.abs(side) < hw + 0.3;
  };

  function begin(tx, tz, mateDelay = 0) {
    const a = toward(tx, tz);
    cur = { t: 0, W: SK.warn + mateDelay, tx, tz, a, hit: false, side: Math.random() < 0.5 ? 1 : -1 };
    cool = coolOf(PAIR && !M.mate());
    M.heading = a;
    if (SPOTS) {
      const px = Math.cos(a), pz = -Math.sin(a); // 겨눈 쪽에 수직 (가로로 늘어섬)
      cur.spots = [-1, 0, 1].slice(0, SK.n).map((k) => ({ x: tx + px * SK.gap * k, z: tz + pz * SK.gap * k }));
    }
    if (kind === 'ttat') cur.drops = [{ x: tx, z: tz }]; // 물방울 자리: 첫 방울은 지금, 다음은 every 초마다 그때 학생 자리 (step)
    if (LANE || DASH || kind === 'seonin' || kind === 'soettong' || kind === 'mira' || kind === 'pyobeom') { cur.x0 = M.x; cur.z0 = M.z; }
    const pick = Math.abs(Math.round(tx * 100) * 7 + Math.round(tz * 100) * 13); // 겨눈 자리(cm)로 정해 모든 화면이 같다
    if (kind === 'pyobeom') { cur.a2 = a + (pick % 2 ? 1 : -1) * SK.bend; cur.x1 = M.x + Math.sin(a) * SK.legs[0]; cur.z1 = M.z + Math.cos(a) * SK.legs[0]; } // 꺾이는 자리와 쪽
    if (kind === 'agiyong') cur.fold = pick % 2 === 0; // 날개를 접으면 날아들고, 펴면 찬 숨
    if (DASH) cur.len = SK.len * (mountIceAt(M.x, M.z) ? MOUNT_ICE.dash : 1); // 얼음판에서는 더 멀리 미끄러진다
    if (kind === 'sanyang') { // 넓이: 겨눈 자리(cm)로 정해 모든 화면이 같다
      cur.deg = SK.degs[Math.abs(Math.round(tx * 100) * 7 + Math.round(tz * 100) * 13) % SK.degs.length];
      cur.half = (cur.deg / 2) * PI / 180;
    }
    if (DIVE) { cur.W = SK.follow + SK.warn; M.play('soar'); M.setRate(1); }
    else if (kind === 'ureong') { M.play('skill'); M.setRate(1); } // 숨기는 공격이 없어 제 빠르기 (숨어 있는 동안이 곧 예고 시간)
    else { M.play(kind === 'agiyong' && !cur.fold ? 'breath' : 'skill'); M.setRate(SKILL_HIT[kind] / cur.W); } // 짝을 따라 늦게 달려드는 늑대는 그만큼 천천히 몸을 낮춤
  }

  function end() {
    cur = null;
    if (prop) prop.visible = false;
    hideAll(); // 포자 구름은 tick 이 매 장면 다시 그린다
    angleText?.hide();
    M.setRate(1);
    M.setAir(0);
  }

  // 내 캐릭터가 맞았는지·효과 (닿는 순간 한 번)
  function strike(me) {
    const d = me ? Math.hypot(me.x - M.x, me.z - M.z) : Infinity;
    if (SPOTS) {
      const inSpot = me && cur.spots.some((s) => Math.hypot(me.x - s.x, me.z - s.z) < SK.r + 0.2);
      if (kind === 'wonsung') cur.spots.forEach((s, i) => { // 뜨거운 물이 철썩 · 김이 오르고 눈이 녹은 자국
        fxAt('splash', 14, s.x, s.z, { ring: true }); fxAt('snowpuff', 5, s.x, s.z, { power: 0.7 });
        stain(`hot${i}`, 'disc', '#9fb6c9', 2.4, (u, t) => { const r = SK.r * 0.85 * sm(t / 0.12); return [s.x, s.z, i * 2, r, r, 0.45 * fade(u, 0.3)]; }, { wob: 0.13 });
        for (const w of [0.25, 0.6, 1.0]) later(w, () => fxAt('snowpuff', 2, s.x, s.z, { power: 0.5 }));
      });
      else for (const s of cur.spots) fxAt(kind === 'dotori' ? 'wood' : kind === 'mulpul' ? 'leaf' : 'stone', 6, s.x, s.z);
      if (inSpot) hit(SK.mul);
      if (inSpot && kind === 'mulpul') M.slow(SK.slow, '끈적 풀에 붙었어요! 잠깐 느려져요');
      if (kind === 'meok') { pools = cur.spots.map((s) => ({ x: s.x, z: s.z, left: SK.pool })); poolTick = 1; }
    } else if (kind === 'jangeo') {
      if (!zaps) zaps = createZaps(scene);
      bolt = { eel: true, t: 0, x: M.x, z: M.z, gy: M.gy(M.x, M.z), spin: Math.random() * PI, forks: Array.from({ length: 7 }, (_, i) => (i / 7) * PI * 2 + Math.random() * 0.6), arms: Array.from({ length: 5 }, (_, i) => (i / 5) * PI * 2 + (Math.random() - 0.5) * 0.9) };
      if (d < SK.r + 0.2) { hit(SK.mul); M.stun(SK.stun, '찌릿! 몸이 저려 꼼짝 못 해요'); }
    } else if (kind === 'dambi') { // 찬 김이 둘레로 확 퍼지고 땅에 서리가 낌
      ring('frost', 14, SK.r * 0.45); later(0.08, () => ring('frost', 16, SK.r * 0.85)); fxAt('snowpuff', 10, M.x, M.z, { ring: true });
      { const x = M.x, z = M.z; stain('rime', 'disc', '#bfe6f5', 2.2, (u, t) => { const r = SK.r * sm(t / 0.2); return [x, z, 0, r, r, 0.5 * fade(u, 0.4)]; }, { wob: 0.1 }); }
      if (d < SK.r + 0.2) { hit(SK.mul); M.slow(SK.slow, '찬 김에 몸이 굳었어요! 잠깐 느려져요'); }
    } else if (kind === 'alpaka') { // 털실 뭉치가 직선으로 날아가 보푸라기가 흩날림
      { const { x0, z0, a } = cur; for (let k = 1; k <= 6; k++) later(k * 0.035, () => fxAt('yarn', 3, x0 + Math.sin(a) * SK.len * k / 6, z0 + Math.cos(a) * SK.len * k / 6)); }
      if (me && inLane(me, cur.x0, cur.z0, cur.a, SK.len, SK.halfW)) { hit(SK.mul); M.slow(SK.slow, '털실에 엉켰어요! 잠깐 느려져요'); }
    } else if (kind === 'bunpil') { // 분필 가루가 부채꼴로 (시야 가림)
      M.setRate(1);
      fanWave(SK.half, SK.r, [['chalk', 3], ['snowpuff', 1]]);
      { const x = M.x, z = M.z, h = M.heading; stain('fan', 'fan', '#f6f2ea', 1.4, (u, t) => { const r = SK.r * sm(t / 0.26); return [x, z, h, r, r, 0.55 * fade(u)]; }, { half: SK.half }); } // 하얀 가루가 얇게 덮임
      const ang = Math.abs(wrap(toward(me?.x ?? 0, me?.z ?? 0) - M.heading));
      if (me && ang < SK.half + 0.1 && d < SK.r + 0.3) hit(SK.mul);
    } else if (kind === 'gamul') {
      fxAt('dust', 10, cur.tx, cur.tz, { ring: true });
      if (me && Math.hypot(me.x - cur.tx, me.z - cur.tz) < SK.r + 0.2) hit(SK.mul);
    } else if (kind === 'waegari') {
      for (let k = 1; k <= 5; k++) fxAt('dust', 1, cur.x0 + Math.sin(cur.a) * SK.len * k / 5, cur.z0 + Math.cos(cur.a) * SK.len * k / 5);
      if (me && inLane(me, cur.x0, cur.z0, cur.a, SK.len, SK.halfW)) hit(SK.mul);
    } else if (kind === 'geomi') {
      const ang = Math.abs(wrap(toward(me?.x ?? 0, me?.z ?? 0) - M.heading));
      if (!tapeFx) tapeFx = createTapeFx(scene, { gy: M.gy });
      tapeFx.shoot(M.x, M.z, M.heading, SK.half, SK.r);
      if (me && ang < SK.half + 0.1 && d < SK.r + 0.3) { hit(SK.mul); M.slow(SK.slow, '테이프에 칭칭 감겼어요!'); tapeFx.wrapOn(me.x, me.z, SK.slow); }
    } else if (kind === 'gosum') {
      ring('stone', 12, SK.r * 0.7);
      if (d < SK.r + 0.2) hit(SK.mul);
    } else if (kind === 'beoseot') {
      ring('dust', 12, SK.r * 0.7);
      if (d < SK.r + 0.2) hit(SK.mul);
      cloud = { x: M.x, z: M.z, left: SK.cloud, tick: 1, puff: 0 };
    } else if (kind === 'ikki') {
      for (let k = 1; k <= 5; k++) fxAt('dust', 2, cur.x0 + Math.sin(cur.a) * SK.len * k / 5, cur.z0 + Math.cos(cur.a) * SK.len * k / 5);
      if (me && inLane(me, cur.x0, cur.z0, cur.a, SK.len, SK.halfW)) hit(SK.mul);
    } else if (kind === 'gaeguri') {
      M.setRate(1); // 혀는 스킬 동작이 입에서 쭉 · 바닥엔 분홍 띠 (덮치기 동작은 끝난 뒤 보통 공격으로)
      if (me && inLane(me, cur.x0, cur.z0, cur.a, SK.len, SK.halfW)) {
        hit(SK.mul);
        const pull = d - M.bodyR - SK.pullTo;
        if (pull > 0.2) M.push(me.x + (me.x - M.x) / d, me.z + (me.z - M.z) / d, -pull, '혓바닥에 끌려가요!'); // 개구리 쪽으로
        M.attackNow(); // 끌려오면 바로 덮치기
      }
    } else if (DIVE) {
      if (kind === 'doksuri') { // 모래 구덩이가 패이고 깃털이 흩날림
        const x = M.x, z = M.z, a = Math.random() * 6;
        fxAt('sand', 26, x, z, { ring: true, power: 1.25 }); fxAt('sandpuff', 16, x, z, { ring: true, power: 1.2 }); fxAt('plume', 7, x, z, { power: 1.1 });
        stain('pit', 'disc', EARTH, 1.3, (u) => [x, z, a, SK.r * 0.8, SK.r * 0.8, 0.42 * fade(u)], { wob: 0.16 });
      } else fxAt('leaf', 8, M.x, M.z, { ring: true });
      if (d < SK.r + 0.2) hit(SK.mul, SK.critMul);
    } else if (kind === 'bandi') {
      if (!zaps) zaps = createZaps(scene);
      bolt = { t: 0, x: M.x, z: M.z, gy: M.gy(M.x, M.z), spin: Math.random() * PI };
      if (d > SK.inner - 0.1 && d < SK.r + 0.2) hit(SK.mul);
      dim = SK.dim;
      M.stats.eva = 0;
    } else if (kind === 'yeou') { // 뒷발에 차인 모래가 부채꼴로 (시야 가림)
      M.setRate(1);
      fanWave(SK.half, SK.r, [['sand', 5], ['sandpuff', 2]]);
      { const x = M.x, z = M.z, h = M.heading; stain('fan', 'fan', EARTH, 0.9, (u, t) => { const r = SK.r * sm(t / 0.26); return [x, z, h, r, r, 0.4 * fade(u)]; }, { half: SK.half }); } // 뿌려진 모래가 얇게 덮임
      const ang = Math.abs(wrap(toward(me?.x ?? 0, me?.z ?? 0) - M.heading));
      if (me && ang < SK.half + 0.1 && d < SK.r + 0.3) hit(SK.mul);
    } else if (kind === 'domabaem' || kind === 'sanyang') { // 부채꼴로 불꽃 / 뿔로 휩쓴 모래
      M.setRate(1);
      const h = cur.half ?? SK.half, x = M.x, z = M.z, a0 = M.heading;
      if (kind === 'domabaem') { // 불길이 입에서 바깥으로 번지고, 목도리에서 떨어진 색종이가 섞여 날림
        fanWave(h, SK.r, [['flame', 5], ['colorpaper', 1]]);
        stain('fan', 'fan', '#8a4a22', 1.1, (u, t) => { const r = SK.r * sm(t / 0.26); return [x, z, a0, r, r, 0.28 * fade(u, 0.2)]; }, { half: h }); // 그을린 바닥
      } else { // 뿔이 왼쪽에서 오른쪽으로 휩쓸고 지나가며 모래를 걷어 올림
        const n = Math.max(4, Math.round(h * 10));
        for (let i = 0; i < n; i++) later(0.16 * i / n, () => {
          const q = a0 + h * 0.94 * (1 - (i + 0.5) / n * 2), s = Math.sin(q), c = Math.cos(q);
          for (const k of [0.35, 0.65, 0.93]) { fxAt('sand', 4, x + s * SK.r * k, z + c * SK.r * k, { dir: [s - c * 0.9, c + s * 0.9], spread: 0.5 }); if (k > 0.5) fxAt('sandpuff', 2, x + s * SK.r * k, z + c * SK.r * k, { dir: [s - c * 0.9, c + s * 0.9], spread: 0.6 }); }
        });
        stain(`fan${cur.deg}`, 'fan', EARTH, 0.9, (u) => [x, z, a0, SK.r, SK.r, 0.4 * fade(u)], { half: h });
      }
      const ang = Math.abs(wrap(toward(me?.x ?? 0, me?.z ?? 0) - M.heading));
      if (me && ang < h + 0.08 && d < SK.r + 0.3) hit(SK.mul);
    } else if (kind === 'jeongal') { // 컴퍼스로 그은 동그라미: 띠 안만 맞음
      ring('sand', 18, (SK.inner + SK.r) / 2); ring('sandpuff', 14, SK.r * 0.86); ring('lead', 22, SK.r * 0.98); // 그은 선에서 연필심 가루가 튐
      if (d > SK.inner - 0.1 && d < SK.r + 0.2) hit(SK.mul);
    } else if (kind === 'seonin') { // 색연필 가시 세 갈래 (날아가는 연필은 스킬 동작이)
      const { x0, z0 } = cur, FLY = 0.3; // 색연필이 끝까지 가는 시간 (seonin.js shot)
      cur.ways.forEach((a, i) => {
        stain(`pen${i}`, 'lane', ['#ff6b5a', '#4f9df0', '#ff8fc0'][i % 3], 1.3, (u, t) => [x0, z0, a, 0.055, Math.max(0.3, SK.len * Math.min(1, t / FLY)), 0.85 * fade(u, 0.45)]); // 지나간 자리에 색연필 선이 그어짐
        for (let j = 1; j <= 4; j++) later(FLY * j / 5, () => fxAt('sand', 2, x0 + Math.sin(a) * SK.len * j / 5, z0 + Math.cos(a) * SK.len * j / 5, { power: 0.6 }));
        later(FLY, () => { const x = x0 + Math.sin(a) * SK.len, z = z0 + Math.cos(a) * SK.len; fxAt('sand', 6, x, z); fxAt('sandpuff', 3, x, z); fxAt('shave', 6, x, z); }); // 꽂히는 순간
      });
      if (me && cur.ways.some((a) => inLane(me, cur.x0, cur.z0, a, SK.len, SK.halfW))) hit(SK.mul);
    } else if (kind === 'saseum') {
      M.setRate(1); // 집어서 휙 돌려 던지는 건 스킬 동작이 이어서
      const ang = Math.abs(wrap(toward(me?.x ?? 0, me?.z ?? 0) - M.heading));
      if (me && ang < SK.half + 0.1 && d < SK.r + 0.3) {
        hit(SK.mul);
        const s = cur.side, px = Math.cos(M.heading) * s, pz = -Math.sin(M.heading) * s; // 옆으로 휙
        M.push(me.x - px, me.z - pz, SK.toss, '집게에 집혀 휙 던져졌어요!');
      }
    }
  }

  return {
    get active() { return !!cur; },
    get air() { return DIVE && !!cur && !cur.hit; }, // 날아 있는 동안은 안 맞음 (꽂힌 뒤 어질어질할 때는 맞음)
    // 싸우는 중이면 쿨다운이 줄고, 아니면 다음 싸움을 위해 SKILL_START 로 돌려 둔다
    tick(dt, fighting) {
      if (zaps) boltTick(dt);
      fxTick(dt);
      tapeFx?.update(dt);
      if (!cur) cool = fighting ? cool - dt : Math.max(cool, SKILL_START);
      if (strip && (strip.left -= dt) <= 0) strip = null;
      if (pools.length) { // 먹물 웅덩이: 남은 시간 동안 검게 남았다가 옅어짐
        pools.forEach((p, i) => { p.left -= dt; const w = mark(`pool${i}`, 'disc', { color: '#2b2238', wob: 0.08 }); if (p.left <= 0) w.hide(); else w.show(p.x, p.z, 0, SK.r, SK.r, Math.min(1, p.left / 0.6)); });
        pools = pools.filter((p) => p.left > 0);
      }
      if (dim > 0 && (dim -= dt) <= 0) M.stats.eva = eva0;
      if (cloud) {
        const c = cloud;
        c.left -= dt;
        const w = mark('cloud', 'disc', { color: '#cdbfe6', wob: 0.12 });
        if (c.left <= 0) { w.hide(); cloud = null; } else w.show(c.x, c.z, 0, SK.r, SK.r, Math.min(1, c.left / 0.6));
        if ((c.puff -= dt) <= 0 && cloud) { c.puff = 0.35; const a = Math.random() * PI * 2, r = Math.random() * SK.r * 0.8; fxAt('dust', 2, c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, { power: 0.4 }); }
      }
    },
    // 포자 구름 속에 있으면 1초마다 (내 캐릭터)
    cloudStep(dt, me) {
      if (tapeFx && me) tapeFx.follow(me.x, me.z); // 감긴 띠가 내 캐릭터를 따라감
      if (strip && me && !cur?.run && strip.left <= (strip.wait ?? Infinity) && inLane(me, strip.x0, strip.z0, strip.a, strip.len(), strip.hw ?? 0.1)) M.status?.({ slip: 1 }); // 하얀 줄을 밟으면 미끄러짐
      if (pools.length && me) { // 먹물 웅덩이를 밟고 있으면 1초마다
        if (!pools.some((p) => Math.hypot(me.x - p.x, me.z - p.z) < SK.r)) poolTick = Math.min(poolTick, 0.3);
        else if ((poolTick -= dt) <= 0) { poolTick = 1; M.hurt(SK.tick); }
      }
      if (!cloud || !me) return;
      if (Math.hypot(me.x - cloud.x, me.z - cloud.z) > SK.r) { cloud.tick = Math.min(cloud.tick, 0.3); return; }
      if ((cloud.tick -= dt) <= 0) { cloud.tick = 1; M.hurt(SK.tick); M.slow(SK.slow, '지우개 포자 구름! 잠깐 느려져요'); }
    },
    // 쓸 때인지 (맡은 화면이 쫓는 중에 묻는다) · near: 상대까지 거리 · hpK: 남은 체력 비율
    ready(near, hpK) {
      if (cur || cool > 0) return false;
      if (SK.hpBelow && hpK > SK.hpBelow) return false;
      if (SK.range?.length) return near >= SK.range[0] && near <= SK.range[1];
      return near <= (SK.range ?? 2.5);
    },
    begin,
    // 짝이 몰이를 시작함 (이 늑대도 mate 초 늦게 같은 자리로 달려듦)
    callMate(tx, tz) { if (!cur) begin(tx, tz, SK.mate); },
    // 쓰는 중 한 장면: me 내 캐릭터 (맞았는지 볼 때) · foe 상대 (부엉이 그림자가 따라감) · hold 움찔로 예고가 멈춤
    step(dt, me, foe, hold = false) {
      if (!cur) return;
      const c = cur;
      if (!(hold && c.t < c.W)) c.t += dt;
      const W = c.W, k = c.t / W;
      if (SPOTS) {
        for (let i = 0; i < c.spots.length; i++) if (c.t < W) mark(`s${i}`, 'disc').show(c.spots[i].x, c.spots[i].z, 0, SK.r, SK.r, k);
        if (c.t >= W && !c.hit) { c.hit = true; hideAll(); M.setRate(1); strike(me); }
        if (c.t >= W + 0.6) end();
      } else if (kind === 'ureong') { // 껍데기 속에서 버팀 (예고 판 없음 · 맞는 피해만 줄어듦, hurtMul)
        if (c.t >= W + 0.6) end();
      } else if (kind === 'gamul') { // 학생 자리에 원 → 다 차면 그 자리로 솟아오름
        if (c.t < W) mark('d', 'disc').show(c.tx, c.tz, 0, SK.r, SK.r, k);
        if (c.t >= W && !c.hit) { c.hit = true; hideAll(); M.setRate(1); M.go(c.tx, c.tz); strike(me); }
        if (c.t >= W + 0.6) end();
      } else if (SELF) {
        if (c.t < W) mark('d', 'disc').show(M.x, M.z, 0, SK.r, SK.r, k);
        if (kind === 'beoseot') M.setAir(c.t < W ? Math.sin(Math.min(1, c.t / W) * PI) * 0.6 : 0); // 폴짝 뛰었다 쿵
        if (c.t >= W && !c.hit) { c.hit = true; hideAll(); M.setRate(1); strike(me); }
        if (c.t >= W + 0.4) end();
      } else if (LANE) {
        M.heading = c.a;
        if (c.t < W) mark('l', 'lane').show(c.x0, c.z0, c.a, SK.halfW, SK.len, k);
        if (c.t >= W && !c.hit) {
          c.hit = true; hideAll(); M.setRate(1); strike(me);
          if (kind === 'gaeguri') c.tongue = 0;
        }
        if (c.tongue != null) { // 분홍 혀가 쭉 나갔다 들어옴
          c.tongue += dt;
          const tk = Math.sin(Math.min(1, c.tongue / 0.3) * PI);
          if (tk > 0.01) mark('tongue', 'lane', { color: '#ff7aa8' }).show(M.x, M.z, c.a, 0.12, SK.len * tk, 1); else marks.tongue?.hide();
        }
        if (c.t >= W + (kind === 'gaeguri' ? 0.35 : SK.stuck)) end();
      } else if (DIVE) {
        const F = SK.follow;
        if (c.t < F && foe) { c.tx = foe.x; c.tz = foe.z; } // 그림자가 따라다님 → 멈춤
        if (c.t < W) {
          M.setAir(SK.high * sm(c.t / 0.4));
          const dx = c.tx - M.x, dz = c.tz - M.z, dd = Math.hypot(dx, dz);
          if (dd > 0.05) { const s = Math.min(dd, 3.2 * dt); M.go(M.x + (dx / dd) * s, M.z + (dz / dd) * s); M.heading = Math.atan2(dx, dz); }
          mark('d', 'disc').show(c.tx, c.tz, 0, SK.r, SK.r, c.t < F ? 0.35 : 0.35 + 0.65 * (c.t - F) / SK.warn);
          if (c.t >= W - STRIKE && !c.dive) { c.dive = true; M.play('attack'); }
          if (c.dive) M.setAir(SK.high * Math.max(0, (W - c.t) / STRIKE));
        }
        if (c.t >= W && !c.hit) { c.hit = true; hideAll(); M.setAir(0); M.go(c.tx, c.tz); strike(me); }
        if (c.hit && c.t >= W + 0.3 && !c.dizzy) { c.dizzy = true; M.play(kind === 'doksuri' ? 'dizzy' : 'idle'); }
        if (c.dizzy && Math.floor(c.t * 3) !== Math.floor((c.t - dt) * 3)) { const gy = M.gy(M.x, M.z); FX.burst('star', 3, M.x, gy + 0.9, M.z, { floor: gy, power: 0.4 }); }
        if (c.t >= W + SK.dizzy) end();
      } else if (kind === 'seonin') { // 세 갈래 직선: 사이로 피함
        M.heading = c.a;
        c.ways ??= Array.from({ length: SK.n }, (_, i) => c.a + (i - (SK.n - 1) / 2) * SK.gap);
        if (c.t < W) c.ways.forEach((a, i) => mark(`l${i}`, 'lane').show(c.x0, c.z0, a, SK.halfW, SK.len, k));
        if (c.t >= W && !c.hit) { c.hit = true; hideAll(); M.setRate(1); strike(me); }
        if (c.t >= W + SK.stuck) end();
      } else if (kind === 'kobeura') { // 땅의 빛점이 학생을 느리게 따라오며 태움 (걸으면 따돌림)
        const burn = c.t - W;
        if (burn < SK.beam) {
          if (burn > 0 && foe) { const dx = foe.x - c.tx, dz = foe.z - c.tz, dd = Math.hypot(dx, dz), s = Math.min(dd, SK.chase * dt); if (dd > 0.02) { c.tx += dx / dd * s; c.tz += dz / dd * s; } }
          M.heading = toward(c.tx, c.tz);
          if (burn < 0) mark('d', 'disc').show(c.tx, c.tz, 0, SK.r, SK.r, k);
          else { marks.d?.hide(); mark('hot', 'disc', { color: '#ff9d1c' }).show(c.tx, c.tz, 0, SK.r, SK.r, 0.86 + 0.14 * Math.sin(c.t * 16)); }
          if (!prop) makeProp();
          const on = burn < 0 ? sm((burn + 0.45) / 0.45) : 1, x = M.x + Math.sin(M.heading) * 0.16, z = M.z + Math.cos(M.heading) * 0.16;
          prop.visible = on > 0.02;
          prop.position.set(x, M.gy(M.x, M.z) + 0.74, z);
          prop.lookAt(c.tx, M.gy(c.tx, c.tz) + 0.04, c.tz);
          prop.scale.set(0.3 + 0.7 * on, 0.3 + 0.7 * on, Math.hypot(c.tx - x, 0.7, c.tz - z));
          prop.children.forEach((m, i) => { m.material.opacity = (burn < 0 ? 0.1 : (i ? 0.3 : 0.24) + 0.05 * Math.sin(c.t * 21 + i)) * on; });
          if (burn >= 0) { // 빛이 모인 한 점: 하얗게 이글거림 + 지나간 자리가 그을림
            const w = mark('core', 'disc', { color: '#fffbe0' }), r = 0.3 + 0.05 * Math.sin(c.t * 24);
            w.show(c.tx, c.tz, 0, r, r, 1); w.meshes[0].material.opacity = 0.9;
            if ((c.smoke = (c.smoke ?? 0) - dt) <= 0) { c.smoke = 0.16; const x = c.tx, z = c.tz, i = (c.burns = (c.burns ?? 0) + 1) % 8; fxAt('soot', 1, x, z); stain(`burn${i}`, 'disc', '#5a3a1c', 1.25, (u) => [x, z, i, 0.34, 0.34, 0.13 * fade(u, 0.3)], { wob: 0.14 }); }
          }
          const n = Math.floor(burn / SK.every);
          if (burn >= 0 && n !== c.burnt) { // every 초마다 한 번씩 뎀
            c.burnt = n; M.setRate(1);
            fxAt('flame', 12, c.tx, c.tz, { ring: true });
            if (me && Math.hypot(me.x - c.tx, me.z - c.tz) < SK.r + 0.15) hit(SK.mul);
          }
        } else { hideAll(); if (prop) prop.visible = false; }
        if (c.t >= W + SK.beam + 0.5) end();
      } else if (kind === 'soettong') { // 가루 공이 직선으로 굴러옴: 구를수록 커지고, 때려서 부수면 쇠똥구리가 멍해진다 (hitBall)
        M.heading = c.a;
        if (c.t < W) mark('l', 'lane').show(c.x0, c.z0, c.a, SK.halfW, SK.len, k);
        else {
          const u = (c.t - W) / SK.run;
          if (!c.ball) { hideAll(); M.setRate(1); if (!prop) makeProp(); c.ball = { x: c.x0, z: c.z0, r: 0.28 }; }
          if (u < 1) {
            const b = c.ball, dist = 0.5 + (SK.len - 0.5) * (1 - (1 - u) ** 1.5);
            b.x = c.x0 + Math.sin(c.a) * dist; b.z = c.z0 + Math.cos(c.a) * dist; b.r = 0.28 + (SK.halfW - 0.28) * u;
            prop.visible = true;
            prop.position.set(b.x, M.gy(b.x, b.z) + b.r * 0.96, b.z);
            prop.rotation.set(dist / 0.42, c.a, 0, 'YXZ');
            prop.scale.setScalar(b.r);
            if (Math.floor(c.t * 12) !== Math.floor((c.t - dt) * 12)) { const back = { dir: [-Math.sin(c.a), -Math.cos(c.a)], spread: 0.7 }; fxAt('crumb', 2, b.x, b.z, back); fxAt(Math.floor(c.t * 12) % 2 ? 'sandpuff' : 'sand', 2, b.x, b.z, back); }
            stain('track', 'lane', EARTH, 1.0, (q) => [c.x0, c.z0, c.a, 0.2 + b.r * 0.5, Math.max(0.3, Math.hypot(b.x - c.x0, b.z - c.z0)), 0.32 * fade(q, 0.1)]); // 공이 눌러 지나간 자국
            if (me && !c.hit && Math.hypot(me.x - b.x, me.z - b.z) < b.r + 0.35) { c.hit = true; hit(SK.mul); }
          } else if (!c.gone) { c.gone = true; prop.visible = false; fxAt('crumb', 22, c.ball.x, c.ball.z, { ring: true, power: 1.1 }); fxAt('sandpuff', 8, c.ball.x, c.ball.z, { ring: true }); } // 다 구르면 부스스
        }
        if (c.t >= W + SK.run + 0.5) end();
      } else if (kind === 'mira') { // 두루마리를 쭉 펼치고(한 번) hold 초 뒤 홱 되감음(또 한 번)
        M.heading = c.a;
        const u = c.t - W, B = SK.hold;
        if (u < 0) mark('l', 'lane').show(c.x0, c.z0, c.a, SK.halfW, SK.len, k);
        else {
          if (!prop) makeProp();
          if (!c.hit) { c.hit = true; marks.l?.hide(); M.setRate(1); }
          const L = SK.len * (u < B ? sm(u / 0.22) : 1 - sm((u - B) / 0.3)), x = c.x0 + Math.sin(c.a) * L, z = c.z0 + Math.cos(c.a) * L, r = 0.21 - 0.09 * L / SK.len;
          prop.visible = L > 0.3;
          prop.position.set(x, M.gy(x, z) + r, z);
          prop.rotation.set(L / 0.16, c.a, 0, 'YXZ');
          prop.scale.set(1, r, r);
          const paper = mark('paper', 'lane', { color: '#fff9ea' });
          if (L > 0.3) { paper.show(c.x0, c.z0, c.a, SK.halfW * 0.82, L, 1); for (const m of paper.meshes) m.material.opacity = 0.92; } else paper.hide();
          if (u > B - SK.again && u < B) mark('l2', 'lane').show(c.x0, c.z0, c.a, SK.halfW, SK.len, (u - B + SK.again) / SK.again); else marks.l2?.hide(); // 되감기 예고
          for (const [i, at] of [0.06, B + 0.06].entries()) if (u >= at && (c.done ?? 0) === i) {
            c.done = i + 1;
            for (let j = 1; j <= 5; j++) later((i ? 5 - j : j) * 0.045, () => { const x = c.x0 + Math.sin(c.a) * SK.len * j / 5, z = c.z0 + Math.cos(c.a) * SK.len * j / 5; fxAt('scrap', 4, x, z); fxAt('sandpuff', 1, x, z); }); // 펼칠 땐 앞으로, 되감을 땐 끝에서부터
            if (me && inLane(me, c.x0, c.z0, c.a, SK.len, SK.halfW)) { hit(SK.mul); M.slow(SK.slow, i ? '되감기는 두루마리에 걸렸어요!' : '두루마리 휴지에 감겼어요! 잠깐 느려져요'); }
          }
        }
        if (u >= B + 0.9) end();
      } else if (kind === 'ttat') { // 물방울 셋이 차례로: 자리마다 warn 초 뒤에 떨어짐 (걸음을 멈추지 않으면 피함)
        if (c.drops.length < SK.n && c.t >= SK.every * c.drops.length) c.drops.push(foe ? { x: foe.x, z: foe.z } : { x: c.tx, z: c.tz });
        if (!prop) makeProp();
        prop.visible = true;
        c.drops.forEach((p, i) => {
          const u = (c.t - SK.every * i) / SK.warn, q = (u - 0.62) / 0.38, drop = prop.children[i]; // 예고 끝 무렵에 하늘에서 점점 빨라지며 떨어짐
          drop.visible = q > 0 && q < 1;
          if (drop.visible) { drop.position.set(p.x, M.gy(p.x, p.z) + 0.2 + 6 * (1 - q * q), p.z); drop.scale.set(1 - 0.15 * q, 1 + 0.35 * q, 1 - 0.15 * q); }
          if (u < 1) { mark(`p${i}`, 'disc').show(p.x, p.z, 0, SK.r, SK.r, u); return; }
          if (p.hit) return;
          p.hit = true;
          marks[`p${i}`]?.hide();
          fxAt('splash', 16, p.x, p.z, { ring: true }); fxAt('splash', 6, p.x, p.z, { power: 1.2 });
          stain(`wet${i}`, 'disc', '#8f6d3f', 2.2, (q, t) => { const r = SK.r * 0.8 * sm(t / 0.12); return [p.x, p.z, i * 2, r, r, 0.42 * fade(q, 0.3)]; }, { wob: 0.13 }); // 모래가 젖음
          if (me && Math.hypot(me.x - p.x, me.z - p.z) < SK.r + 0.2) { hit(SK.mul); M.slow(SK.slow, '물방울에 흠뻑 젖었어요! 잠깐 느려져요'); }
        });
        if (c.t >= SK.every * (SK.n - 1) + W + 0.5) end();
      } else if (kind === 'bada') { // 앞 부채꼴의 학생을 끌어온 뒤 slam 초 뒤 제 둘레에 쿵 (끌려온 뒤 바로 옆으로)
        M.heading = c.a;
        const u = c.t - W;
        if (u < 0) {
          mark('f', 'fan', { half: SK.half }).show(M.x, M.z, c.a, SK.r, SK.r, k);
          if (Math.floor(c.t * 9) !== Math.floor((c.t - dt) * 9)) { const q = c.a + (Math.random() - 0.5) * 2 * SK.half, r = SK.r * (0.4 + 0.6 * Math.random()); fxAt('spark', 2, M.x + Math.sin(q) * r, M.z + Math.cos(q) * r, { dir: [-Math.sin(q), -Math.cos(q)], spread: 0.3, power: 1.2 }); } // 자석 쪽으로 빨려드는 불꽃
        } else if (!c.pulled) {
          c.pulled = true; marks.f?.hide(); M.setRate(1);
          for (let j = 1; j <= 5; j++) fxAt('spark', 3, M.x + Math.sin(c.a) * SK.r * j / 5, M.z + Math.cos(c.a) * SK.r * j / 5, { dir: [-Math.sin(c.a), -Math.cos(c.a)], spread: 0.4, power: 1.3 });
          const d = me ? Math.hypot(me.x - M.x, me.z - M.z) : Infinity;
          if (me && d < SK.r + 0.3 && Math.abs(wrap(toward(me.x, me.z) - c.a)) < SK.half + 0.1) {
            const pull = d - M.bodyR - SK.pullTo;
            if (pull > 0.2) M.push(me.x + (me.x - M.x) / d, me.z + (me.z - M.z) / d, -pull, '자석에 끌려가요! 바로 옆으로 피해요');
          }
        }
        if (u >= 0 && u < SK.slam) mark('d', 'disc').show(M.x, M.z, 0, SK.slamR, SK.slamR, u / SK.slam);
        if (u >= SK.slam && !c.hit) {
          c.hit = true; hideAll();
          ring('snowpuff', 14, SK.slamR * 0.7); fxAt('stone', 8, M.x, M.z, { ring: true });
          { const x = M.x, z = M.z; stain('dent', 'disc', '#a9c3e6', 1.4, (q) => [x, z, 0, SK.slamR * 0.85, SK.slamR * 0.85, 0.4 * fade(q)], { wob: 0.12 }); }
          if (me && Math.hypot(me.x - M.x, me.z - M.z) < SK.slamR + 0.2) hit(SK.mul);
        }
        if (u >= SK.slam + 0.6) end();
      } else if (kind === 'pyobeom') { // 한 번 꺾인 줄을 긋고 그 줄을 따라 덮침 → 헐떡임
        const [L1, L2] = SK.legs, T1 = SK.run * L1 / (L1 + L2), u = c.t - W;
        if (u < 0) {
          M.heading = c.a;
          mark('l', 'lane').show(c.x0, c.z0, c.a, SK.halfW, L1, k);
          mark('l2', 'lane').show(c.x1, c.z1, c.a2, SK.halfW, L2, Math.max(0.01, (c.t - W * 0.35) / (W * 0.65)));
        } else if (u < SK.run) {
          if (!c.run) { // 꼬리 형광펜이 그은 줄이 잠깐 남는다
            c.run = true; hideAll(); M.setRate(1);
            const { x0, z0, a, x1, z1, a2 } = c;
            stain('pen1', 'lane', '#f5f03a', 1.6, (q) => [x0, z0, a, 0.14, L1, 0.8 * fade(q, 0.5)]);
            stain('pen2', 'lane', '#f5f03a', 1.6, (q, t) => [x1, z1, a2, 0.14, Math.max(0.2, L2 * Math.min(1, (t - T1) / (SK.run - T1))), t > T1 ? 0.8 * fade(q, 0.5) : 0]);
          }
          const second = u >= T1, ang = second ? c.a2 : c.a, s = ((second ? L2 : L1) / (second ? SK.run - T1 : T1)) * dt;
          if (second && !c.bent) { c.bent = true; M.go(c.x1, c.z1); fxAt('snowpuff', 8, M.x, M.z, { ring: true }); } // 꺾는 자리
          M.heading = ang;
          M.go(M.x + Math.sin(ang) * s, M.z + Math.cos(ang) * s);
          if (Math.floor(c.t * 20) !== Math.floor((c.t - dt) * 20)) fxAt('snowpuff', 2, M.x, M.z, { dir: [-Math.sin(ang), -Math.cos(ang)], spread: 0.6 });
          if (me && !c.hit && Math.hypot(me.x - M.x, me.z - M.z) < M.bodyR + 0.6) { c.hit = true; hit(SK.mul); }
        }
        if (u >= SK.run + SK.pant) end();
      } else if (kind === 'agiyong' && !c.fold) { // 날개를 폄: 앞 부채꼴 찬 숨
        M.heading = c.a;
        if (c.t < W) mark('f', 'fan', { half: SK.half }).show(M.x, M.z, c.a, SK.r, SK.r, k);
        if (c.t >= W && !c.hit) {
          c.hit = true; hideAll(); M.setRate(1);
          for (let j = 1; j <= 5; j++) { const q = c.a + (j / 3 - 1) * SK.half, r = SK.r * (0.45 + 0.1 * j); fxAt('frost', 5, M.x + Math.sin(q) * r, M.z + Math.cos(q) * r, { dir: [Math.sin(q), Math.cos(q)], spread: 0.5, power: 1.1 }); fxAt('snowpuff', 3, M.x + Math.sin(q) * r * 0.6, M.z + Math.cos(q) * r * 0.6, { dir: [Math.sin(q), Math.cos(q)], spread: 0.5 }); }
          { const x = M.x, z = M.z, a = c.a; stain('breath', 'fan', '#dff3ff', 1.2, (q) => [x, z, a, SK.r, SK.r, 0.5 * fade(q, 0.2)], { half: SK.half }); }
          if (me && Math.hypot(me.x - M.x, me.z - M.z) < SK.r + 0.3 && Math.abs(wrap(toward(me.x, me.z) - c.a)) < SK.half + 0.1) hit(SK.mul);
        }
        if (c.t >= W + 1.0) end();
      } else if (kind === 'seorin') { // 큰 눈덩이가 겨눈 자리에 → gap 초 뒤 작은 눈덩이 넷이 십자로 튐
        M.heading = c.a;
        const arm = (i) => { const q = c.a + i * PI / 2; return [c.tx + Math.sin(q) * SK.r * 0.8, c.tz + Math.cos(q) * SK.r * 0.8, q, SK.armW, SK.arm + SK.r * 0.2]; };
        if (c.t < W) mark('d', 'disc').show(c.tx, c.tz, 0, SK.r, SK.r, k);
        if (c.t < W + SK.gap) for (let i = 0; i < 4; i++) { const [x, z, q, hw, len] = arm(i); mark(`a${i}`, 'lane').show(x, z, q, hw, len, Math.max(0.01, (c.t - W * 0.5) / (W * 0.5 + SK.gap))); }
        if (c.t >= W && !c.hit) {
          c.hit = true; marks.d?.hide(); M.setRate(1);
          fxAt('snowpuff', 22, c.tx, c.tz, { ring: true, power: 1.3 }); fxAt('snowpuff', 10, c.tx, c.tz, { power: 1.4 }); fxAt('frost', 8, c.tx, c.tz, { ring: true });
          M.quake?.(c.tx, c.tz, 0.5, 9);
          { const x = c.tx, z = c.tz; stain('ball', 'disc', '#ffffff', 2.2, (q) => [x, z, 0, SK.r * 0.85, SK.r * 0.85, 0.7 * fade(q, 0.4)], { wob: 0.14 }); }
          if (me && Math.hypot(me.x - c.tx, me.z - c.tz) < SK.r + 0.2) hit(SK.mul);
        }
        if (c.t >= W + SK.gap && !c.split) {
          c.split = true; hideAll();
          for (let i = 0; i < 4; i++) {
            const [x, z, q, hw, len] = arm(i);
            for (let j = 1; j <= 3; j++) fxAt('snowpuff', 4, x + Math.sin(q) * len * j / 3, z + Math.cos(q) * len * j / 3, { dir: [Math.sin(q), Math.cos(q)], spread: 0.5 });
            stain(`arm${i}`, 'lane', '#ffffff', 1.2, (u) => [x, z, q, hw * 0.7, len, 0.6 * fade(u, 0.3)]);
            if (me && inLane(me, x, z, q, len, hw)) hit(SK.armMul);
          }
        }
        if (c.t >= W + SK.gap + 0.7) end();
      } else if (kind === 'durumi') { // 고리 둘이 차례로: 안쪽이 먼저 울리고 gap 초 뒤 바깥
        SK.rings.forEach(([r0, r1], i) => {
          const at = W + SK.gap * i;
          if (c.t < at) mark(`r${i}`, 'ring', { inner: r0 / r1 }).show(M.x, M.z, 0, r1, r1, Math.max(0.01, i ? (c.t - W * 0.4) / (at - W * 0.4) : k));
          else if ((c.done ?? 0) === i) {
            c.done = i + 1; marks[`r${i}`]?.hide(); M.setRate(1);
            ring('frost', 10 + i * 8, (r0 + r1) / 2); ring('sparkle', 8 + i * 6, (r0 + r1) / 2);
            { const x = M.x, z = M.z; stain(`chime${i}`, 'ring', '#cfeeff', 0.9, (q) => [x, z, 0, r1, r1, 0.6 * fade(q, 0.1)], { inner: r0 / r1 }); }
            const d = me ? Math.hypot(me.x - M.x, me.z - M.z) : Infinity;
            if (d > r0 - 0.15 && d < r1 + 0.15) hit(SK.mul);
          }
        });
        if (c.t >= W + SK.gap + 0.6) end();
      } else if (RING) {
        if (c.t < W) mark('r', 'ring', { inner: SK.inner / SK.r }).show(M.x, M.z, 0, SK.r, SK.r, k);
        if (c.t >= W && !c.hit) { c.hit = true; hideAll(); M.setRate(1); strike(me); }
        if (c.t >= W + 0.3) end();
      } else if (FAN) {
        if (c.t < W) {
          M.heading = c.a;
          mark(`f${c.deg ?? ''}`, 'fan', { half: c.half ?? SK.half }).show(M.x, M.z, c.a, SK.r, SK.r, k);
          if (c.deg) { // 각도를 숫자로도
            angleText ??= floatText(scene, 2.6);
            const x = M.x + Math.sin(c.a) * SK.r * 0.72, z = M.z + Math.cos(c.a) * SK.r * 0.72;
            angleText.show(x, M.gy(x, z) + 0.7, z, `${c.deg}°`, '#fff27a', null, Math.min(1, c.t / 0.15));
          }
        } else angleText?.hide();
        if (c.t >= W && !c.hit) { c.hit = true; hideAll(); strike(me); }
        if (c.t >= W + (kind === 'geomi' ? 0.6 : 0.9)) end();
      } else if (DASH) {
        M.heading = c.a;
        if (c.t < W) mark('l', 'lane').show(c.x0, c.z0, c.a, SK.halfW, c.len, Math.max(0, (c.t - (W - SK.warn)) / SK.warn) || 0.01);
        if (c.t >= W && c.t < W + SK.run) { // 쏜살같이 달려듦 (막히면 멈춤)
          if (!c.run && kind === 'jakal') { fxAt('sandpuff', 8, M.x, M.z, { dir: [-Math.sin(c.a), -Math.cos(c.a)], spread: 0.9 }); fxAt('sand', 8, M.x, M.z, { dir: [-Math.sin(c.a), -Math.cos(c.a)], spread: 0.8 }); } // 박차고 나감
          if (!c.run && kind === 'sapo') { // 사포가 스친 자국 + 번개 줄기
            const { x0, z0, a } = c, len = () => Math.hypot(M.x - x0, M.z - z0);
            if (!zaps) zaps = createZaps(scene);
            bolt = { ray: true, t: 0, x: x0, z: z0, a, len, gy: M.gy };
            let L = 0;
            stain('rub', 'lane', EARTH, 1.5, (u, t) => { if (t < SK.run + 0.05) L = len(); return [x0, z0, a, SK.halfW * 0.6, Math.max(0.2, L), 0.36 * fade(u, 0.4)]; });
          }
          if (!c.run && kind === 'yakeu') { // 대걸레가 민 젖은 길: freeze 초 뒤 얼어 strip 초 동안 미끄럽다
            const { x0, z0, a } = c; let L = 0;
            const grow = (t) => { if (t < SK.run + 0.05) L = Math.hypot(M.x - x0, M.z - z0); return Math.max(0.2, L); };
            stain('wet', 'lane', '#7f97ad', SK.freeze + 0.4, (u, t) => [x0, z0, a, SK.halfW, grow(t), 0.5 * fade(u, 0.15)]);
            stain('ice', 'lane', '#e6f7ff', SK.freeze + SK.strip, (u, t) => [x0, z0, a, SK.halfW, Math.max(0.2, L), t < SK.freeze ? 0 : 0.8 * Math.min(1, (t - SK.freeze) / 0.4) * fade(u, 0.1)]);
            strip = { x0, z0, a, len: () => L, left: SK.freeze + SK.strip, wait: SK.strip, hw: SK.halfW - 0.2 };
          }
          if (!c.run && kind === 'tokki') { // 꼬리 수정테이프가 그은 하얀 줄이 strip 초 남는다
            const { x0, z0, a } = c; let L = 0;
            stain('tape', 'lane', '#ffffff', SK.strip, (u, t) => { if (t < SK.run + 0.05) L = Math.hypot(M.x - x0, M.z - z0); return [x0, z0, a, 0.16, Math.max(0.2, L), 0.85 * fade(u, 0.75)]; });
            strip = { x0, z0, a, len: () => L, left: SK.strip };
          }
          if (!c.run) { c.run = true; hideAll(); M.setRate(1); } // 달리기·헥헥은 스킬 동작이 이어서
          const s = (c.len / SK.run) * dt;
          M.go(M.x + Math.sin(c.a) * s, M.z + Math.cos(c.a) * s);
          if (Math.floor(c.t * 20) !== Math.floor((c.t - dt) * 20)) fxAt(kind === 'tokki' || kind === 'penggwin' || kind === 'yakeu' || kind === 'agiyong' ? 'snowpuff' : kind === 'sapo' ? (Math.floor(c.t * 20) % 2 ? 'spark' : 'sand') : kind === 'jakal' ? (Math.floor(c.t * 20) % 2 ? 'sandpuff' : 'sand') : 'dust', kind === 'sapo' ? 5 : kind === 'jakal' ? 4 : 2, M.x, M.z, { dir: [-Math.sin(c.a), -Math.cos(c.a)], spread: 0.6 });
          if (me && !c.hit && Math.hypot(me.x - M.x, me.z - M.z) < M.bodyR + 0.6) { c.hit = true; hit(SK.mul); }
        }
        if (c.t >= W + SK.run && !c.pant) c.pant = true;
        if (c.t >= W + SK.run + SK.pant) end();
      }
    },
    // 맞을 때 피해 배수 (내 캐릭터가 때린 것만: 받은 피해는 이미 곱해져 온다) · 고슴도치 가시에 찔림
    hurtMul(ax, az, byMe) {
      if (!cur || cur.t >= cur.W) return 1;
      if (kind === 'gosum') {
        if (byMe && Math.hypot(ax - M.x, az - M.z) < SK.thornR) M.hurt(SK.thorn);
        return SK.guard;
      }
      if (kind === 'ureong') return SK.guard;
      if (kind === 'saseum' && Math.abs(wrap(toward(ax, az) - M.heading)) > PI - SK.backArc) return SK.back;
      return 1;
    },
    // 굴러가는 가루 공을 때림 (쇠똥구리): hits 는 tryHit 의 닿았는지 (셋째 값 true 는 '몬스터가 아니라 공'). 부서지면 daze 초 멍
    hitBall(hits) {
      const b = cur?.ball;
      if (!b || cur.gone || !hits(b.x, b.z, true)) return false;
      fxAt('crumb', 30, b.x, b.z, { ring: true, power: 1.3 }); fxAt('sandpuff', 8, b.x, b.z, { ring: true });
      M.daze(SK.daze); // 스킬도 여기서 끝남 (cancel)
      return true;
    },
    // 쓰러지거나 사라짐: 하던 것을 멈추고 판을 치움 (구름은 남는다)
    cancel() { if (cur) end(); },
    dispose() {
      M.stats.eva = eva0;
      tapeFx?.dispose();
      angleText?.dispose();
      if (prop) { prop.removeFromParent(); for (const m of prop.children) { m.geometry.dispose(); m.material.dispose(); } }
      if (zaps) { bolt = null; zaps.update(0); zaps.update(0); } // 남은 번개 줄기 치움 (두 번: 이번 장면에 그린 것까지)
      waits = [];
      for (const w of [...Object.values(marks), ...Object.values(stains).map((s) => s.w)]) for (const m of w.meshes) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
    },
  };
}
