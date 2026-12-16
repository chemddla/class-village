// 레이드 보스 (shared/raid.js RAID_BOSSES · server/raid.js): 서버가 자리·방향·패턴을 정하고 이 화면은 따라 그린다
// 다른 몬스터처럼 hereMonsters 에 들어가 모든 공격·스킬이 그대로 맞힌다 (tryHit → reportHit → monHit). 체력은 서버 것만 믿는다
// 패턴: 서버가 'raidAct' 로 알려 주면 바닥 예고가 차오르고, 다 차는 순간 내 자리가 모양 안이면 내가 맞는다 (onAttack)
// 빙결·기절·묶기는 받지 않는다 (서버가 움직이는 보스라 한 화면만 멈추면 어긋난다). 화상 피해는 받는다
// 보스 몸·자세: 티라노 (아이들 그림에서 고른 디자인). 다른 보스가 생기면 몸·자세만 따로 만들고 틀(self)은 그대로 쓴다
import * as THREE from 'three';
import { toon, addOutline } from '../materials.js';
import { warning } from './groundmark.js';
import { FX } from '../fx.js';
import { defCut } from '../../../shared/world.js';
import { RAID_ID, RAID_BOSS_NOW, RAID_BOSSES, RAID_PATTERNS, raidHits } from '../../../shared/raid.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (t) => THREE.MathUtils.smoothstep(t, 0, 1);

// 티라노 몸: 아이들이 그린 초록 아기 티라노 (그림 + 그 그림으로 만든 피규어 네 방향 사진을 보고). 키 약 12m, 꼬리까지 약 16m
// 강낭콩 머리(높고 둥근 뒤통수 + 앞으로 넓적한 주둥이) · 콧구멍 · 둥근 아래턱과 볼로 말려 올라가는 입선 · 앞 송곳니 둘 · 반짝이는 검은 눈과 눈썹 · 분홍 볼 ·
// 얼굴 옆·몸·꼬리의 짙은 초록 점무늬 · 머리 뒤에서 꼬리까지 두툼하고 끝이 둥근 등판 · 밝은 배 · 세 손가락 작은 팔 · 벌리고 선 굵은 다리와 발가락 셋 · 굵고 짧다가 끝이 위로 휜 꼬리
// 관절(Group)만 돌리고 덩어리는 그 아래에 붙인다. 앞은 +z
function tyrannoBody() {
  const SKIN = 0x7cc242, BELLY = 0xbadb6c;
  const skin = toon(SKIN), dark = toon(0x3f8f3a), belly = toon(BELLY), ink = toon(0x1c1c1c), white = toon(0xffffff), tooth = toon(0xfdf6dc), blush = toon(0xf2a3ab), lineMat = toon(0x2f5a26);
  const LINE = 0.06; // 피규어처럼 테두리는 얇게
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const UP = V(0, 1, 0), FWD = V(0, 0, 1);
  const ball = (r, mat, sx = 1, sy = 1, sz = 1, line = LINE) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20).scale(sx, sy, sz), mat);
    return line ? addOutline(m, line) : m;
  };
  const put = (parent, mesh, x, y, z) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  // 겉면 위의 자리 { at: 점, n: 바깥 방향 }
  const onEll = (c, r, d) => {
    const k = 1 / Math.hypot(d[0] / r[0], d[1] / r[1], d[2] / r[2]);
    const p = [d[0] * k, d[1] * k, d[2] * k];
    return { at: V(c[0] + p[0], c[1] + p[1], c[2] + p[2]), n: V(p[0] / r[0] ** 2, p[1] / r[1] ** 2, p[2] / r[2] ** 2).normalize() };
  };
  // 겉에 납작하게 붙는 무늬 (점·볼·콧구멍)
  const patch = (parent, { at, n }, size, mat, flat = 0.22) => {
    const m = put(parent, ball(size, mat, 1, 1, flat, 0), at.x, at.y, at.z);
    m.quaternion.setFromUnitVectors(FWD, n);
    return m;
  };
  // 등판: 두툼하고 끝이 둥근 젤리 모양 (옆으로 얇고 앞뒤로 도톰). 겉에서 솟아 살짝 뒤로 눕는다
  const plateProf = [[0.01, -0.4], [1, 0], [0.97, 0.45], [0.8, 0.9], [0.5, 1.2], [0.01, 1.32]].map(([x, y]) => new THREE.Vector2(x, y));
  const plateGeo = new THREE.LatheGeometry(plateProf, 16).scale(0.45, 1, 0.85);
  const plate = (parent, { at, n }, size, lean = 0.35) => {
    const m = put(parent, addOutline(new THREE.Mesh(plateGeo, dark), LINE / size), at.x, at.y, at.z);
    m.scale.setScalar(size);
    m.quaternion.setFromUnitVectors(UP, n.clone().add(V(0, 0, -lean)).normalize());
    return m;
  };

  const root = new THREE.Group();
  const hips = joint(root, 0, 3.0, -0.3);
  const torso = joint(hips, 0, 0, 0);
  // 몸통: 서양배 모양 · 가슴에서 사타구니까지 밝은 배
  const BODY_C = [0, 2.0, 0], BODY_R = [2.75, 3.3, 2.65];
  // 서양배: 위(가슴)로 갈수록 좁게 (몸 가운데 높이에서 잰 y 로 옆·앞뒤를 줄인다)
  const pearK = (y) => 0.89 - 0.11 * THREE.MathUtils.clamp((y - BODY_C[1]) / BODY_R[1], -1, 1);
  const pear = (geo) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const k = pearK(p.getY(i)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } geo.computeVertexNormals(); return geo; };
  const onBody = (d) => { const o = onEll(BODY_C, BODY_R, d), k = pearK(o.at.y); o.at.x *= k; o.at.z *= k; return o; };
  torso.add(addOutline(new THREE.Mesh(pear(new THREE.SphereGeometry(1, 36, 26).scale(...BODY_R).translate(...BODY_C)), skin), LINE));
  torso.add(new THREE.Mesh(pear(new THREE.SphereGeometry(1, 30, 22).scale(2.15, 2.9, 1.7).translate(0, 1.4, 1.3)), belly)); // 배가 앞으로 나온다
  [0.42, 0.7, 0.98, 1.26, 1.52].forEach((a, i) => plate(torso, onBody([0, Math.cos(a), -Math.sin(a)]), 0.8 - i * 0.05));
  for (const k of [-1, 1]) for (const d of [[0.55, 0.62, -0.5], [0.72, 0.32, -0.58], [0.82, -0.02, -0.5], [0.6, 0.08, -0.78], [0.74, -0.35, -0.55], [0.5, -0.45, -0.76]]) patch(torso, onBody([k * d[0], d[1], d[2]]), 0.45, dark);

  // 머리: 뒤통수(높고 둥근 덩어리)와 주둥이(앞으로 넓적한 덩어리)를 부드럽게 합친 강낭콩 모양
  // 가운데 HO 에서 사방으로 쏜 빛이 두 덩어리 겉에 닿는 거리를 부드럽게 더 큰 쪽으로 합친다 (두 덩어리 모두 HO 를 품어 모양이 한 겹으로 이어진다)
  const neck = joint(torso, 0, 4.0, 0.5);
  neck.scale.setScalar(1.1); // 사진처럼 머리가 키의 40% 가까이
  // 뒤통수가 주둥이보다 넓어서, 주둥이 양옆 위 뒤통수 앞면에 눈이 정면을 보고 앉는다. 주둥이 끝은 짧고 뭉툭하게
  const HO = V(0, 2.3, 1.5);
  const HEAD_PARTS = [[V(0, 2.55, 0.3), V(3.0, 2.8, 2.5)], [V(0, 2.2, 2.75), V(2.15, 1.75, 1.85)]];
  const rayEll = (d, c, r) => {
    const o = HO.clone().sub(c);
    const qa = (d.x / r.x) ** 2 + (d.y / r.y) ** 2 + (d.z / r.z) ** 2;
    const qb = 2 * (o.x * d.x / r.x ** 2 + o.y * d.y / r.y ** 2 + o.z * d.z / r.z ** 2);
    const qc = (o.x / r.x) ** 2 + (o.y / r.y) ** 2 + (o.z / r.z) ** 2 - 1;
    return (-qb + Math.sqrt(qb * qb - 4 * qa * qc)) / (2 * qa);
  };
  const headPt = (d) => { const n = d.clone().normalize(); let sum = 0; for (const [c, r] of HEAD_PARTS) sum += rayEll(n, c, r) ** 6; return n.multiplyScalar(sum ** (1 / 6)).add(HO); };
  const onHead = (d) => { // d: 머리 가운데(HO)에서 본 방향
    const n = V(...d).normalize();
    const t1 = V(0, 0, 0).crossVectors(n, Math.abs(n.y) < 0.9 ? UP : FWD).normalize(), t2 = V(0, 0, 0).crossVectors(n, t1);
    const p0 = headPt(n), p1 = headPt(n.clone().addScaledVector(t1, 0.01)), p2 = headPt(n.clone().addScaledVector(t2, 0.01));
    const nn = V(0, 0, 0).crossVectors(p1.sub(p0), p2.sub(p0)).normalize();
    return { at: p0, n: nn.dot(n) < 0 ? nn.negate() : nn };
  };
  const headGeo = new THREE.SphereGeometry(1, 56, 40);
  { const p = headGeo.attributes.position, v = V(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); p.setXYZ(i, ...headPt(v).toArray()); } }
  headGeo.computeVertexNormals();
  neck.add(addOutline(new THREE.Mesh(headGeo, skin), LINE));
  // 아래턱: 주둥이 밑에 들어가 앉은 둥근 턱 (깨물 때 벌어짐). 위턱이 앞으로 덮어 맞닿는 곳이 입선
  const at = (x, y, z) => onHead([x - HO.x, y - HO.y, z - HO.z]); // 머리 겉에서 (x, y, z) 쪽 자리
  const jaw = joint(neck, 0, 1.2, 0.6);
  const jawMat = toon(0x9ccf55); // 몸보다 조금 밝은 아래턱 · 테두리 없이 머리 밑선에 이어진다 (테두리를 두르면 턱받이처럼 따로 보인다)
  put(jaw, ball(1, jawMat, 1.75, 0.9, 1.8, 0), 0, -0.35, 2.3); // 뒤통수 밑선 안에 들어가 주둥이 밑에서만 보인다 // 주둥이보다 좁고 짧아 밑에 쏙 들어간다 (뒤로 길면 목에 두른 띠처럼 보인다)
  // 등판은 정수리가 아니라 뒤통수 뒤에서 시작
  [[0, 4.9, -0.7], [0, 4.1, -1.8], [0, 2.9, -2.3]].forEach(([x, y, z], i) => plate(neck, at(x, y, z), [0.7, 0.78, 0.8][i], 0.3));
  for (const k of [-1, 1]) {
    // 앞 송곳니: 작고 끝이 둥글게, 주둥이 앞 밑에 매달림
    const t = at(k * 0.8, 1.2, 4.8).at;
    const fang = put(neck, addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.45, 10).rotateX(Math.PI).translate(0, -0.15, 0), tooth), 0.04), t.x, t.y, t.z);
    put(fang, ball(0.07, tooth, 1, 1, 1, 0), 0, -0.36, 0);
    // 눈: 뒤통수 앞면, 주둥이 양옆 위 · 큰 반짝이 하나 · 위에 짧은 눈썹
    const e = at(k * 1.6, 3.45, 2.95); // 주둥이 뒤 위, 뒤통수와 만나는 오목한 곳
    e.n.add(V(0, 0, 0.6)).normalize(); // 옆이 아니라 앞을 보게
    // 납작한 원반은 비스듬히 보면 찌그러진 타원이 되어 눈이 처져 보인다 → 거의 공으로, 반쯤 묻는다 (어느 쪽에서 봐도 동그랗다)
    const eyeAt = e.at.clone().addScaledVector(e.n, 0.34); // 대부분 겉으로 내밀어야 비탈진 머리에 비스듬히 잘리지 않는다
    const eye = put(neck, ball(0.6, ink, 1, 1, 1, 0), ...eyeAt.toArray());
    eye.quaternion.setFromUnitVectors(FWD, e.n);
    put(neck, ball(0.18, white, 1, 1, 1, 0), ...eyeAt.clone().add(V(-k * 0.25, 0.35, 0.6).normalize().multiplyScalar(0.48)).toArray()); // 반짝이는 앞 위쪽
    const b = at(k * 1.45, 4.35, 2.55);
    b.n.add(V(0, 0, 0.6)).normalize();
    const brow = put(neck, new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.08, 6, 12, 1.2).rotateZ(0.97), lineMat), ...b.at.addScaledVector(b.n, 0.05).toArray());
    brow.quaternion.setFromUnitVectors(FWD, b.n);
    // 입선: 앞 이빨 옆에서 주둥이 아래 옆을 따라 볼까지 길게, 끝은 볼 쪽으로 말려 올라감 · 분홍 볼
    const smile = [[0.9, 0.65, 4.9], [1.55, 0.6, 4.1], [2.0, 0.8, 3.1], [2.25, 1.25, 2.4], [2.3, 1.75, 2.25]].map(([x, y, z]) => { const s = at(k * x, y, z); return s.at.addScaledVector(s.n, 0.04); });
    neck.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(smile), 24, 0.09, 6), lineMat));
    { const c = at(k * 2.3, 2.5, 2.25); c.n.add(V(0, 0, 0.2)).normalize(); const m = put(neck, ball(0.55, blush, 1.3, 0.8, 0.18, 0), c.at.x, c.at.y, c.at.z); m.quaternion.setFromUnitVectors(FWD, c.n); } // 옆으로 넓적한 볼
    // 콧구멍(주둥이 위 앞쪽) · 눈 위 혹 · 볼 뒤 점무늬 (머리 위에는 점이 없다)
    patch(neck, at(k * 0.45, 3.4, 4.6), 0.2, ink, 0.4);
    const bump = at(k * 1.6, 5.1, 1.0).at;
    put(neck, ball(0.45, skin, 1, 0.75, 1), bump.x, bump.y, bump.z);
    for (const [x, y, z] of [[2.9, 3.0, 0.2], [2.7, 2.1, -0.1], [2.4, 3.4, -1.0]]) patch(neck, at(k * x, y, z), 0.42, dark);
  }

  // 작은 팔: 손을 앞으로 살짝 내밀고 손가락 셋을 편다
  const arms = [-1, 1].map((k) => {
    const sh = joint(torso, k * 2.15, 3.0, 1.5);
    put(sh, ball(0.45, skin, 1, 1.8, 1), 0, -0.45, 0.2);
    const el = joint(sh, 0, -0.9, 0.35);
    const hand = put(el, ball(0.4, skin, 1, 0.8, 1.4), 0, 0.05, 0.5);
    for (const f of [-1, 0, 1]) { const m = put(hand, ball(0.15, skin, 1, 1, 1.8, 0.04), f * 0.24, 0.05, 0.62 - Math.abs(f) * 0.08); m.rotation.y = f * 0.4; }
    return { sh, el, k };
  });
  // 다리: 바깥으로 불룩한 허벅지로 벌리고 선다 · 발끝이 살짝 바깥 · 발가락 셋
  const legs = [-1, 1].map((k) => {
    const hip = joint(hips, k * 2.0, 0.1, 0);
    put(hip, ball(1, skin, 1.55, 1.75, 1.65), k * 0.35, -0.5, 0.1);
    const knee = joint(hip, k * 0.35, -1.5, 0.3);
    put(knee, ball(1, skin, 1.0, 1.0, 1.0), 0, -0.45, 0);
    const foot = put(knee, ball(1, skin, 1.2, 0.5, 1.4), 0, -1.05, 0.5);
    foot.rotation.y = k * 0.25;
    for (const f of [-1, 0, 1]) put(foot, ball(0.42, skin, 1, 0.8, 1.15, 0.05), f * 0.62, -0.1, 1.3 - Math.abs(f) * 0.18);
    return { hip, knee, k };
  });
  // 꼬리: 굵고 짧게 거의 수평으로 뻗다가 끝이 위로 휜다 · 아랫면은 밝은 배색 · 등판과 점무늬
  const TL = 7, tailR = (u) => 1.95 * (1 - u) ** 0.55 + 0.03, tailY = (u) => 3.2 * u ** 3.6; // u: 0 뿌리 → 1 끝
  const prof = [new THREE.Vector2(0.01, 0.5)]; // 뿌리를 막는다 (열려 있으면 몸과 닿는 곳에 안쪽이 검게 비친다)
  for (let i = 0; i <= 24; i++) { const u = i / 24; prof.push(new THREE.Vector2(tailR(u), -u * TL)); }
  const tailGeo = new THREE.LatheGeometry(prof.reverse(), 24).rotateX(Math.PI / 2).scale(1, 0.9, 1);
  {
    const p = tailGeo.attributes.position, col = [], cs = new THREE.Color(SKIN), cb = new THREE.Color(BELLY), c = new THREE.Color();
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k), u = -p.getZ(k) / TL;
      c.copy(cs).lerp(cb, THREE.MathUtils.smoothstep(-y / Math.max(0.2, tailR(u)), 0.1, 0.5));
      col.push(c.r, c.g, c.b);
      p.setY(k, y + tailY(u));
    }
    tailGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }
  tailGeo.computeVertexNormals();
  const tail = joint(torso, 0, 1.1, -0.9); // 뿌리가 몸 안에 묻히게 (밖으로 나오면 뿌리 단면이 검게 보인다)
  tail.add(addOutline(new THREE.Mesh(tailGeo, toon(0xffffff, { vertexColors: true })), LINE));
  for (const u of [0.1, 0.27, 0.44, 0.6, 0.75]) {
    const slope = 11.5 * u ** 2.6 / TL; // 꼬리 윗선 기울기에 맞춰 눕힌다
    const m = put(tail, addOutline(new THREE.Mesh(plateGeo, dark), LINE), 0, tailY(u) + tailR(u) * 0.82, -u * TL);
    m.scale.setScalar(0.6 - u * 0.45);
    m.rotation.x = -0.35 - Math.atan(slope);
  }
  for (const k of [-1, 1]) for (const u of [0.15, 0.32, 0.5]) {
    const m = put(tail, ball(0.42 * (1 - u), dark, 1, 1, 0.25, 0), k * tailR(u) * 0.8, tailY(u) + tailR(u) * 0.42, -u * TL);
    m.rotation.y = k * 1.25;
  }
  return { root, hips, torso, neck, jaw, arms, legs, tail };
}

export function createRaidBoss(scene, { boss = RAID_BOSS_NOW, onAttack, onPush } = {}) {
  const BS = RAID_BOSSES[boss] ?? RAID_BOSSES[RAID_BOSS_NOW];
  // lv 0: 레벨 차이 빗나감(main.js rollHit)을 받지 않는다 (반 전원이 함께 싸우는 보스라 레벨이 낮아도 맞힘)
  const stats = { name: BS.name, lv: 0, hp: 1, atk: BS.atk, def: BS.def, eva: BS.eva, crit: BS.crit, el: BS.el };
  const body = tyrannoBody();
  const root = body.root;
  root.userData.batches = []; // 부품을 묶지 않음
  scene.add(root);
  const warns = { disc: warning('disc'), fan: warning('fan', { half: RAID_PATTERNS.sweep.half }), lane: warning('lane') };
  for (const w of Object.values(warns)) for (const m of w.meshes) scene.add(m);
  const hideWarns = () => { for (const w of Object.values(warns)) w.hide(); };

  let px = 0, pz = 0, rot = 0, tx = 0, tz = 0, trot = 0, placed = false;
  let hp = 1, dead = false, deadT = 0, walk = 0, clock = 0;
  let act = null; // { k, x, z, rot, t, hit: 이미 닿았나 }
  let burnUntil = 0;

  // 자세: t 는 패턴이 시작된 뒤 초. 관절만 돌린다
  const HIP_Y = 3.0;
  const after = (t, a, d) => ease(Math.min(1, Math.max(0, (t - a) / d)));
  function pose(dt, moving) {
    clock += dt;
    walk += dt * (moving ? 3 : 0);
    const b = body;
    const sw = moving ? Math.sin(walk) : 0, breathe = Math.sin(clock * 1.6);
    // 기본: 뒤뚱뒤뚱 걷기 · 숨쉬기 · 꼬리 살랑
    b.legs.forEach((l) => { l.hip.rotation.x = sw * 0.5 * l.k; l.knee.rotation.x = Math.max(0, -sw * l.k) * 0.5; });
    b.hips.position.y = HIP_Y + Math.abs(sw) * 0.3 + breathe * 0.06;
    b.torso.rotation.set(0.04, 0, sw * 0.07);
    b.neck.rotation.set(-0.12 + breathe * 0.03 + Math.abs(sw) * 0.05, 0, -sw * 0.05);
    b.jaw.rotation.x = 0.06 + Math.max(0, breathe) * 0.05;
    b.arms.forEach((a) => { a.sh.rotation.set(-0.3 + sw * 0.25 * a.k, 0, a.k * 0.3); a.el.rotation.set(-0.6, 0, 0); });
    b.tail.rotation.set(0.04, Math.sin(clock * 1.4) * 0.12 + sw * 0.1, 0);
    if (dead) { // 옆으로 쿵 쓰러짐 · 입 벌림
      const k = ease(Math.min(1, deadT / 1.4));
      b.torso.rotation.z = 1.35 * k;
      b.hips.position.y = HIP_Y - 1.2 * k;
      b.jaw.rotation.x = 0.4 * k;
      b.legs.forEach((l) => { l.hip.rotation.x = l.k * 0.4 * k; });
      return;
    }
    if (!act) return;
    const P = RAID_PATTERNS[act.k], t = act.t;
    const rec = after(t, P.warn + 0.5, Math.max(0.2, P.end - P.warn - 0.5)); // 원래 자세로 돌아옴
    if (act.k === 'slam') { // 쿵쿵 발구르기: 몸을 뒤로 젖히며 한 발을 높이 → 예고가 다 차면 쾅
      const up = ease(Math.min(1, t / (P.warn - 0.15))), down = after(t, P.warn - 0.15, 0.15);
      const k = up * (1 - down);
      const l = b.legs[1];
      l.hip.rotation.x = -1.1 * k; l.knee.rotation.x = 0.9 * k;
      b.hips.position.y += 0.6 * k - 0.4 * down * (1 - rec);
      b.torso.rotation.x = -0.25 * k + 0.12 * down * (1 - rec);
      b.neck.rotation.x = -0.3 * k + 0.25 * down * (1 - rec);
      b.jaw.rotation.x = 0.15 + 0.35 * down * (1 - rec); // 쾅 하며 입을 벌림
    } else if (act.k === 'sweep') { // 와앙 깨물기: 머리를 젖히며 입을 쩍 → 앞으로 휘두르며 와앙
      const wind = ease(Math.min(1, t / P.warn)), bite = after(t, P.warn, 0.18);
      b.neck.rotation.x = (-0.45 * wind + 0.75 * bite) * (1 - rec);
      b.neck.rotation.y = (0.5 * wind - 1.0 * bite) * (1 - rec);
      b.jaw.rotation.x = (0.75 * wind * (1 - bite) + 0.05) * (1 - rec) + 0.06 * rec;
      b.torso.rotation.x = (-0.1 * wind + 0.25 * bite) * (1 - rec);
      b.tail.rotation.y -= (0.3 * wind - 0.6 * bite) * (1 - rec);
    } else if (act.k === 'charge') { // 돌진: 머리를 낮추고 웅크렸다가 → 꼬리를 쭉 펴고 내달림
      const crouch = ease(Math.min(1, t / P.warn)), run = t > P.warn && t < P.warn + P.run;
      const k = crouch * (t < P.warn + P.run ? 1 : Math.max(0, 1 - (t - P.warn - P.run) / 0.6));
      b.torso.rotation.x = 0.4 * k;
      b.neck.rotation.x = 0.2 * k;
      b.jaw.rotation.x = 0.06 + 0.3 * k;
      b.hips.position.y -= 0.6 * k * (run ? 0.3 : 1);
      b.tail.rotation.x = 0.04 - 0.2 * k; // 꼬리를 쭉 뻗음
      if (run) { walk += dt * 14; b.legs.forEach((l) => { l.hip.rotation.x = Math.sin(walk) * 0.9 * l.k; l.knee.rotation.x = Math.max(0, -Math.sin(walk) * l.k) * 0.8; }); }
    }
  }
  // 패턴 예고·닿기 (닿았는지는 내 캐릭터만 본다)
  function actStep(dt, me) {
    if (!act) return;
    const P = RAID_PATTERNS[act.k];
    act.t += dt;
    const k = Math.min(1, act.t / P.warn);
    hideWarns();
    if (act.t < P.warn) {
      if (P.shape === 'disc') warns.disc.show(act.x, act.z, 0, P.r, P.r, k);
      else if (P.shape === 'fan') warns.fan.show(act.x, act.z, act.rot, P.r, P.r, k);
      else warns.lane.show(act.x, act.z, act.rot, P.half, P.len, k);
    } else if (!act.hit) {
      act.hit = true;
      const fx = act.k === 'slam' ? act.x : act.x + Math.sin(act.rot) * 4, fz = act.k === 'slam' ? act.z : act.z + Math.cos(act.rot) * 4;
      FX.burst('stone', 26, fx, 0.4, fz, { floor: 0, spread: Math.PI, power: 2.2, ring: true });
      FX.burst('dust', 18, fx, 0.3, fz, { floor: 0, spread: Math.PI, power: 2.5, ring: true });
      if (me && !dead && raidHits(act, me.x, me.z)) {
        onAttack?.(act.x, act.z, { atk: BS.atk * P.mul, crit: BS.crit }, RAID_ID);
        if (P.push) onPush?.(act.x, act.z, P.push, null);
      }
    }
    if (act.t >= P.end) act = null;
  }

  const self = {
    root,
    kind: 'raid',
    id: RAID_ID,
    stats,
    server: true, // 서버가 움직임 (main.js syncMonsters 가 맡기기·monSync 를 하지 않는다)
    cullR: BS.height, // 화면 밖인지 볼 때 공 반지름 (거대한 몸이 발만 밖이어도 사라지지 않게)
    dying: false,
    calm: false,
    get hp() { return dead ? 0 : hp; },
    get state() { return dead ? 'dead' : 'fight'; },
    get gone() { return false; },
    get def() { return BS.def; },
    colliders() { return dead || !placed ? [] : [{ x: px, z: pz, r: BS.body }]; },
    tryHit(ax, az, hits, byMe = false, power = 10) {
      if (dead || !placed) return null;
      const d = Math.hypot(ax - px, az - pz) || 1;
      const ex = px + ((ax - px) / d) * BS.body * 0.85, ez = pz + ((az - pz) / d) * BS.body * 0.85;
      const at = hits(px, pz) ? [px, pz] : hits(ex, ez) ? [ex, ez] : null;
      if (!at) return null;
      if (!power) return { x: at[0], z: at[1], y: 4, dmg: 0 };
      return this.takeHit(at, power * defCut(BS.def));
    },
    applyHit(ax, az, dmg) {
      if (dead) return null;
      const d = Math.hypot(ax - px, az - pz) || 1;
      return this.takeHit([px + ((ax - px) / d) * BS.body * 0.85, pz + ((az - pz) / d) * BS.body * 0.85], dmg);
    },
    // 체력은 서버가 정한다: 여기서는 바로 깎아 보여 주기만 (0.2초 뒤 서버 값으로 맞춰짐). 쓰러뜨림도 서버가 알린다 (dead 는 늘 false)
    takeHit(at, dmg) {
      hp = Math.max(1, hp - dmg);
      return { x: at[0], z: at[1], y: 4, dmg, kind: 'raid', lv: BS.lv, id: RAID_ID, dead: false };
    },
    burnHit(dmg) { return dead || !(dmg > 0) ? null : this.takeHit([px, pz], dmg); },
    burn(sec) { if (sec > 0 && !dead) burnUntil = Math.max(burnUntil, performance.now() + sec * 1000); },
    get burning() { return performance.now() < burnUntil && !dead; },
    get burnLeft() { return Math.max(0, (burnUntil - performance.now()) / 1000); },
    freeze() {},
    get frozen() { return false; },
    owned: false,
    setOwned() {},
    syncOut() { return null; },
    syncIn() {},
    // 서버 'raid': 자리·방향·체력
    setState(x, z, r, h, max) {
      tx = x; tz = z; trot = r;
      if (!placed) { px = x; pz = z; rot = r; placed = true; }
      hp = h;
      stats.hp = max;
      if (h > 0 && dead) { dead = false; deadT = 0; }
      else if (h <= 0 && !dead) this.kill(); // raidKill 을 놓쳤어도
    },
    // 서버 'raidAct': 패턴 시작 (ms: 이미 지난 시간, 늦게 들어온 화면)
    act(k, x, z, r, ms = 0) {
      if (!RAID_PATTERNS[k] || dead) return;
      act = { k, x, z, rot: r, t: ms / 1000, hit: false };
      if (ms > RAID_PATTERNS[k].warn * 1000) act.hit = true; // 이미 닿은 뒤에 들어옴
      rot = trot = r;
    },
    kill() { dead = true; deadT = 0; act = null; hideWarns(); hp = 0; },
    update(dt, me) {
      const ox = px, oz = pz;
      const f = Math.min(1, dt * 8);
      px += (tx - px) * f;
      pz += (tz - pz) * f;
      rot += wrap(trot - rot) * Math.min(1, dt * 6);
      if (dead) deadT += dt;
      actStep(dt, me);
      pose(dt, !act && Math.hypot(px - ox, pz - oz) > dt * 0.8);
      root.position.set(px, 0, pz);
      root.rotation.y = rot;
    },
    setShown(on) { root.visible = !!on; if (!on) hideWarns(); },
    dispose() {
      root.removeFromParent();
      for (const w of Object.values(warns)) for (const m of w.meshes) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
    },
  };
  return self;
}
