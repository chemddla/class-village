// 고양이 용병단 (화면): 마을 용병 사무소와 용병들 (shared/mercs.js · server/mercs.js · docs/고양이_용병단_설계.md)
// 단장은 사무소 안(merc-room.js)에 있고, 사냥터 용병들은 아주 가끔 들러 보고하고 쉬다 간다
// 자리는 서버 시각으로 정해져 모든 화면이 스스로 같은 자리에 그린다. 순찰하다 서 있는 동안 둘레(MERC_LEASH) 몬스터에게 달려가 친다
// 때린 피해는 그 몬스터를 맡은 화면(env.owns)만 서버에 알리고(mercHit), 서버가 모두에게 전한다
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MERCS, GROUNDS, MERC_ACTS, MERC_DAY, MERC_LEASH, mercAt, mercGround, mercNo, mercDay, mercWhy, mercQuest, mercLv, mercNext, mercSees, MERC_SKILLS, mercSkillNo } from '../../shared/mercs.js';
import { ANIM, TOOLS, MERC_OFFICE, MONSTERS, JOB2, ARROW, BOLT, isBlocked } from '../../shared/world.js';
import { MERC_IN } from '../../shared/house.js';
import { fmtC } from './shop.js';
import { makeCat, HUNT } from './cat-npcs.js';
import { updateCatBody } from './villager/animal-head.js';
import { MERC_COATS, buildMercWear, armMerc } from './villager/merc-wear.js';
import { GREAT_SLASH } from './villager/great-actions.js';
import { STAFF } from './villager/staff-actions.js';
import { STRUM } from './villager/harp-actions.js';
import { ZAP_OUT } from './villager/storm-actions.js';
import { logWalls, gableRoof, moved, woodWindow, barrel } from './build.js';
import { paint, addOutline, vertexColorToon } from './materials.js';
import { makeLabel } from './label.js';

// 제 무기로 치기: 무기에 맞는 동작을 쓴다 (다른 무기의 동작을 쓰면 그 무기로 바꿔 쥔다). 화살·표창·마법 볼·음파는 동작이 맞는 순간 main.js hitFx 가 날린다
// reach 이만큼(m) 떨어져 친다 · at 맞는(쏘는) 순간 (초, main.js HIT_DELAY 와 같은 뜻) · fly 날아가는 빠르기 (m/초, 닿을 때 피해가 들어가게)
// aim [동작, 초] 먼저 겨눈다 · hold 스스로 끝나지 않는 동작을 이만큼(초) 하고 멈춘다
const OWN = {
  greatSword: { steps: [ANIM.GREAT_SLASH, ANIM.GREAT_SLASH2, ANIM.GREAT_SLASH3], reach: 1.3, at: GREAT_SLASH.dur * GREAT_SLASH.hit },
  knightSword: HUNT.woodSword,
  twinSword: { steps: [ANIM.TWIN1, ANIM.TWIN2, ANIM.TWIN3], reach: 1.1, at: 0.226 },
  crossStaff: { steps: [ANIM.STAFF_SWING1, ANIM.STAFF_SWING2, ANIM.STAFF_SWING3], reach: 1.1, at: STAFF[0].hit },
  shuriken: { steps: [ANIM.STAR1, ANIM.STAR2, ANIM.STAR3], reach: 4.5, at: 0.16, fly: JOB2.ninja.speed },
  huntBow: { aim: [ANIM.BOW_AIM, 0.9], steps: [ANIM.BOW_SHOT], reach: 6, at: 0.01, fly: ARROW.speed },
  stormBand: { steps: [ANIM.STORM_ZAP], reach: 4, at: ZAP_OUT + 0.1, hold: 1.1 },
  frostBook: { steps: [ANIM.STAFF_CAST], reach: 5, at: 0.72, fly: BOLT.speed },
  flameStaff: { steps: [ANIM.STAFF_CAST], reach: 5, at: 0.72, fly: BOLT.speed },
  woodHarp: { steps: [ANIM.HARP_STRUM1, ANIM.HARP_STRUM2, ANIM.HARP_STRUM3], reach: 4, at: STRUM.hit, fly: JOB2.bard.wave.speed },
};

// 직업 스킬: 동작 · 외치는 말 (세기·때는 shared/mercs.js MERC_SKILLS). 효과는 학생이 쓸 때와 같이 main.js hitFx 가 낸다
const SKILL = {
  great: { anim: ANIM.GREAT_THRUST, say: ['흐읍… 대검 찌르기다냥!', '수련을 게을리하면 안 된다냥!'] },
  dual: { anim: ANIM.TWIN_FLURRY, say: ['연속 베기다냥!'] },
  ninja: { anim: ANIM.STAR_STORM, say: ['표창 난무다냥!', '슉슉슉슉이다냥!'] },
  storm: { anim: ANIM.CHAIN_LIGHTNING, say: ['체인 라이트닝이다냥!', '찌리릿이다냥!'] },
  hunt: { anim: ANIM.SET_TRAP, say: ['덫을 놓았다냥!', '발밑을 조심해라냥!'] },
  frost: { anim: ANIM.ICE_ARROW, say: ['아이스 애로우다냥!', '꽁꽁 얼어라냥!'], fly: BOLT.speed },
  knight: { anim: ANIM.STRIKE_KNIGHT, say: ['강베기다냥!', '방패를 믿어라냥!'] },
  flame: { anim: ANIM.FLAMEBALL, say: ['플레임볼이다냥!', '뜨거운 맛이다냥!'], fly: BOLT.speed },
  priest: { anim: ANIM.HEAL_ALL_CAST, say: ['아프지 마라냥~', '내가 낫게 해 주겠다냥!'] },
  bard: { anim: ANIM.BRAVE_SONG, say: ['신나는 가락을 들어라냥~', '힘이 나는 노래다냥~'] },
};

const W = { SPEED: 1.5, RUN: 3.6, SWING: 2.2, STUCK: 4 }; // 걷기·뛰기 (m/s) · 한 대 사이 (초) · 막혀서 이만큼(초) 못 가면 순찰 자리로
const LEAVE = 5000; // 사냥터를 떠나기 이만큼(ms) 전에 인사하고 새 몬스터를 쫓지 않는다
const GREET = 3; // 이만큼(m) 안으로 새로 다가오면 인사
const MARK = { take: ['!', '#ffd23e', '#5a3a00'], do: ['…', '#e4e0d6', '#5d574c'], done: ['?', '#ffd23e', '#5a3a00'] }; // 머리 위 표시 (main.js QUEST_MARK 와 같은 뜻)

const TALK = {
  captain: { hi: ['고양이 용병단에 잘 왔다냥', '용병 사무소다냥, 무슨 일이냥?'], take: ['가장 어려운 의뢰가 하나 있다냥', '필드보스를 쓰러뜨려 줄 용사를 찾는다냥'], done: ['훌륭하다냥! 용병단의 이름으로 고맙다냥'],
    story: [[`우리 용병단은 ${MERCS.length > 8 ? '열' : '여덟'} 마리다냥`, `들판과 숲과 늪${MERCS.length > 8 ? '과 사막' : ''}에 두 마리씩 나가 있다냥`, `부단장은 ${MERCS.length > 8 ? '네' : '세'} 곳을 돌며 모두를 살핀다냥`], ['가끔 한 마리씩 보고하러 들른다냥', '벽난로 앞 방석은 다들 제일 좋아한다냥']] },
  vice: { hi: ['순찰 중이다냥, 이상 없냥?', '부단장 은비다냥'], take: ['마침 손이 모자랐다냥', '이 사냥터를 한 바퀴 정리해 주겠냥?'], done: ['빈틈없는 솜씨다냥, 단장님께도 전하겠다냥'],
    story: [['나는 10분마다 사냥터를 옮긴다냥', '못 찾겠으면 사무소의 단장님께 물어봐라냥']] },
  field1: { hi: ['안녕냥! 신입 용병 콩이다냥!', '슉슉! 표창 던지기 연습 중이다냥!'], take: ['내가 벽난로 장작 당번인데 깜빡했다냥!', '단장님이 아시기 전에 나무 좀 베어 주겠냥?'], done: ['우와, 장작이 산더미다냥!', '단장님께는 비밀이다냥, 쉿!'],
    story: [['나는 닌자다냥! 아직 신입이지만 말이다냥', '표창은 세 번째에 힘껏 던져야 제일 세다냥'], ['살금살금 다가가려고 했는데 배에서 꼬르륵 소리가 났다냥', '닌자도 간식은 먹어야 한다냥']] },
  field2: { hi: ['찌릿! 내 팔찌는 만지지 마라냥'], take: ['하악냥이랑 깍깍이는 날쌔서 골치다냥', '너도 발이 빠르냥? 도와주겠냥?'], done: ['나보다 빠른 것 같다냥… 제법이다냥!'],
    story: [['나는 전격술사다냥, 손끝에서 번개가 나간다냥', '그래서 단장님이 번개라고 불러 준다냥'], ['비 오는 날엔 털이 다 곤두선다냥', '정전기 때문에 아무도 옆에 안 앉는다냥…']] },
  forest1: { hi: ['숲 어귀는 내가 지킨다냥'], take: ['비가 와서 흙길이 또 패였다냥', '돌로 메워야 하는데, 바위 좀 캐 주겠냥?'], done: ['이제 발이 안 빠지겠다냥, 고맙다냥'],
    story: [['숲에서는 흙길을 따라가라냥', '길을 벗어나면 지도가 안개에 가려진다냥'], ['사냥꾼은 서두르지 않는다냥', '시위를 끝까지 당기고, 숨을 참고, 톡 놓는다냥']] },
  forest2: { hi: ['여기까지 왔냥? 대단하다냥'], take: ['버섯국을 끓이려는데 냄비밖에 없다냥', '순찰 도는 동안 버섯 좀 따 주겠냥?'], done: ['냄비가 넘치겠다냥! 한 그릇 먹고 가라냥'],
    story: [['골짜기 샘물 소리를 들으면 마음이 편하다냥', '밤에는 반딧불도 놀러 온다냥'], ['나는 사제다냥, 다친 용병은 다 내가 돌본다냥', '말 안 듣는 몬스터는 이 십장으로 콩 때려 준다냥']] },
  swamp1: { hi: ['발밑 조심해라냥, 늪이다냥'], take: ['점심거리를 낚는데 한 마리도 못 잡았다냥', '비옷만 다 젖었다냥, 대신 낚아 주겠냥?'], done: ['이걸 다 네가 낚은 거냥?', '나는 장화 한 짝을 낚았다냥'],
    story: [['진흙물에서는 걸음이 느려진다냥', '싸울 때는 흙길 위가 좋다냥'], ['나는 빙결술사다냥, 이 책을 펴면 얼음이 날아간다냥', '물웅덩이를 얼려서 미끄럼 타는 건 비밀이다냥']] },
  swamp2: { hi: ['안개 속에서 용케 찾아왔다냥'], take: ['버들 웅덩이가 온통 몬스터 차지다냥', '힘 좀 빌려주겠냥?'], done: ['든든하다냥, 다음에도 부탁한다냥'],
    story: [['안개가 짙은 날엔 소리로 길을 찾는다냥', '너도 귀를 쫑긋 세워 봐라냥'], ['기사는 맨 앞에 서는 고양이다냥', '친구가 뒤에 있으면 방패가 무겁지 않다냥']] },
  desert1: { hi: ['천막촌에 온 걸 환영한다냥', '모래바람 속을 걸어왔냥? 물부터 마셔라냥'], take: ['모래바람이 불면 길 잃는 여행자가 꼭 생긴다냥', '나 대신 한 바퀴 돌며 살펴봐 주겠냥?'], done: ['다들 무사하다니 다행이다냥', '덕분에 오늘은 해 지는 걸 볼 수 있겠다냥'],
    story: [['내 이름은 해 질 때 태어나서 노을이다냥', '사막은 그때가 제일 예쁘다냥'], ['길을 잃으면 물가부터 찾아라냥', '오아시스 물은 마셔도 된다냥'], ['나는 노래하며 떠도는 음유시인이다냥', '이 하프 소리를 따라오면 천막촌이 나온다냥']] },
  desert2: { hi: ['덥다냥… 양산 그늘로 들어와라냥'], take: ['돋보기 코브라가 햇볕을 모아 내 수염을 그을렸다냥!', '지우개 쇠똥구리는 내 발자국을 자꾸 지운다냥, 좀 말려 주겠냥?'], done: ['속이 다 시원하다냥!', '이제 낮잠을 잘 수 있겠다냥'],
    story: [['사막은 낮엔 뜨겁고 밤엔 춥다냥', '그래서 양산이랑 담요를 둘 다 챙긴다냥'], ['화염술사가 덥다고 하면 다들 웃는다냥', '불은 뜨겁고 해는 더 뜨겁다냥…']] },
};
// 사무소에 들른 용병: 인사 · 단장에게 하는 보고 · 단장의 대답
const VISIT = { hi: ['잠깐 들렀다냥, 금방 다시 나간다냥', '사무소에 오니 마음이 놓인다냥'], go: ['사무소에 들렀다 온다냥!', '단장님께 보고하러 간다냥!'], move: ['다음 사냥터로 간다냥!'],
  report: ['단장님, 오늘도 이상 없습니다냥!', '단장님, 순찰 보고 드립니다냥!'], reply: ['수고 많았다냥, 불 좀 쬐고 가라냥', '든든하다냥, 몸조심해라냥'] };
const WHY = {
  ok: '내 의뢰는 오늘 이미 끝냈다냥, 내일 또 와라냥',
  day: `오늘 의뢰 ${MERC_DAY}건을 다 했다냥, 푹 쉬고 내일 보자냥`,
  tool: '이 일에는 도구가 있어야 한다냥, 작업대에서 만들어 와라냥',
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// 무엇을 얼마나 (받기 전에는 mercQuest 로 만든 것을 넣는다)
export function mercText(q) {
  const { kinds, boss, act, stops } = MERCS[mercNo(q.m)].q;
  if (boss) return `필드보스 ${q.n}마리 쓰러뜨리기`;
  if (stops) return `${GROUNDS[q.g].name}에서 ${stops.map((s) => s.name).join(' → ')} 차례로 둘러보기`;
  if (act) return `${GROUNDS[q.g].name}에서 ${MERC_ACTS[act].text(q.n)}`;
  return `${GROUNDS[q.g].name}에서 ${kinds ? kinds.map((k) => MONSTERS[k].name).join('·') : '몬스터'} ${q.n}마리 쓰러뜨리기`;
}
const mercUnit = (q) => MERC_ACTS[MERCS[mercNo(q.m)].q.act]?.unit ?? '마리';
export const mercName = (i) => `${MERCS[i].at && i > 1 ? `${JOB2[MERCS[i].job].name} ` : ''}${MERCS[i].rank} ${MERCS[i].name}`; // 닌자 용병 콩이 · 단장 백호

// 용병 사무소: 통나무집 + 남색 박공지붕 · 문 위 방패 간판(발바닥) · 붉은 깃발 둘 · 의뢰 게시판 · 무기 통
function office() {
  const parts = [], { w, d } = MERC_OFFICE, H = 2.24, f = d / 2 + 0.17;
  const box = (bw, h, bd, x, y, z, c, rz = 0) => paint(new THREE.BoxGeometry(bw, h, bd).rotateZ(rz).translate(x, y, z), c);
  logWalls(parts, w, d, H, { a: 0x6f5440, b: 0x8a6a50 });
  const roof = [];
  gableRoof(roof, d, w, H, 1.35, 0x44598a, 0x35476f, 0xe9d3a6, { lines: 0x35476f, alt: 0x4f659a, ridge: 0x2c3a5c, fillLine: 0xd0b27e, step: 0.36 });
  parts.push(...moved(roof, { ry: Math.PI / 2 }));
  woodWindow(parts, -1.3, 1.25, f, { shutters: false });
  // 방패 간판: 붉은 방패 · 금테 · 크림색 발바닥
  const sy = H + 0.42, sz = d / 2 + 0.16;
  const shield = (s, depth, z, c) => { const p = new THREE.Shape(); p.moveTo(-0.42 * s, 0.42 * s); p.lineTo(0.42 * s, 0.42 * s); p.lineTo(0.42 * s, -0.05 * s); p.quadraticCurveTo(0.36 * s, -0.4 * s, 0, -0.56 * s); p.quadraticCurveTo(-0.36 * s, -0.4 * s, -0.42 * s, -0.05 * s); return paint(new THREE.ExtrudeGeometry(p, { depth, bevelEnabled: false }).translate(0, sy, z), c); };
  parts.push(shield(1.14, 0.06, sz, 0xe9b949), shield(1, 0.06, sz + 0.03, 0xc8433c));
  const pad = (r, x, y) => parts.push(paint(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.9, 0.35).translate(x, sy + y, sz + 0.1), 0xfff3dc));
  pad(0.15, 0, -0.12); pad(0.065, -0.19, 0.06); pad(0.07, -0.07, 0.17); pad(0.07, 0.07, 0.17); pad(0.065, 0.19, 0.06);
  // 양쪽 깃발
  for (const s of [-1, 1]) {
    const x = s * (w / 2 + 0.05), z = d / 2 + 0.3;
    parts.push(paint(new THREE.CylinderGeometry(0.035, 0.035, 2.7, 8).translate(x, 1.35, z), 0x5a4030), paint(new THREE.IcosahedronGeometry(0.07, 1).translate(x, 2.74, z), 0xe9b949));
    parts.push(box(0.46, 0.05, 0.05, x - s * 0.2, 2.55, z, 0x5a4030), box(0.38, 0.85, 0.03, x - s * 0.22, 2.1, z, 0xc8433c), box(0.38, 0.07, 0.04, x - s * 0.22, 1.7, z, 0xe9b949));
  }
  // 무기 통: 나무 통에 꽂힌 검 셋
  barrel(parts, 0.95, 0, f + 0.25, 0.2, 0.5);
  for (const [dx, a, c] of [[-0.08, 0.16, 0xc7ced6], [0.02, -0.05, 0xb9a07a], [0.1, -0.22, 0xc7ced6]]) parts.push(box(0.05, 0.6, 0.02, 0.95 + dx, 0.78, f + 0.25, c, a), box(0.16, 0.035, 0.05, 0.95 + dx * 1.6, 0.98, f + 0.25, 0xe9b949, a));
  const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))).translate(MERC_OFFICE.x, 0, MERC_OFFICE.z);
  return addOutline(new THREE.Mesh(geo, vertexColorToon), 0.025);
}

// env: { scene, village 마을 그룹, labels 마을 이름표 목록, send, puff(x, z) 떠난 자리의 연기, here() 지금 맵, monsters(), alive(m), owns(id), me(), lv(), ready() 의뢰를 받을 수 있나 }
export function createMercs(env) {
  env.village.add(office());
  const label = makeLabel(MERC_OFFICE.name, { bg: 'rgba(255,250,240,0.92)', size: 0.9 });
  label.userData.base = new THREE.Vector3(MERC_OFFICE.x, 4.35, MERC_OFFICE.z + 1);
  env.labels.push(label);
  env.village.add(label);

  let off = 0; // 서버 시각 - 이 기기 시각 (ms): 태블릿 시계가 틀려도 같은 자리에
  let mc = null; // 내 의뢰 (서버 who.mc)
  let talking = -1;
  const made = []; // 만든 용병들: 그리기·막힘은 main.js 가 마을 고양이와 함께 챙긴다
  const now = () => Date.now() + off;
  const mine = () => mercDay(mc, new Date(now() + 9 * 3600e3).toISOString().slice(0, 10));
  const cats = MERCS.map((def, i) => ({ def, i, char: null, g: '', step: 0, cool: 0, hitT: 0, target: null, stuck: 0, holdT: 0, chaseT: 0, skip: null, near: false }));

  function make(cat) { // 그 맵에 처음 들어갔을 때 만든다 (들어올 때 모두를 한꺼번에 만들지 않게)
    const { def } = cat;
    cat.char = makeCat({ name: mercName(cat.i), coat: MERC_COATS[def.id], size: def.size, dress: (rig) => buildMercWear(rig, def.id) });
    armMerc(cat.char, def.id, TOOLS.indexOf(def.tool));
    cat.holder = new THREE.Group(); // 다른 맵이면 통째로 숨긴다
    cat.holder.add(cat.char.root);
    env.scene.add(cat.holder);
    cat.mark = makeLabel('!', { size: 1.5 });
    cat.mark.visible = false;
    cat.char.root.add(cat.mark);
    made.push(cat);
  }
  // 그 용병 머리 위 표시: done 다 한 의뢰를 알릴 수 있다 · do 이 용병의 의뢰를 하는 중 · take 받을 의뢰가 있다 (다른 의뢰를 하는 중이면 없음)
  function markOf(i) {
    if (!env.ready()) return null;
    const m = mine(), why = mercWhy(m, i, env.lv(), env.own(), now());
    return why === 'done' ? 'done' : why === 'mine' ? 'do' : !why && !m.q ? 'take' : null;
  }
  function showMark(cat) {
    const k = talking === cat.i ? null : markOf(cat.i);
    if (k !== cat.mk) {
      cat.mk = k;
      cat.mark.visible = !!k;
      cat.char.titleLift = k ? 0.75 : 0; // 말풍선은 표시 위로
      if (k) { cat.mark.userData.setText(MARK[k][0]); cat.mark.userData.setColors(MARK[k][1], MARK[k][2]); }
    }
    if (k) cat.mark.position.y = cat.char.label.position.y + 0.56 + Math.sin(performance.now() / 300) * 0.04;
  }

  // 순찰 자리에서 가장 가까운 몬스터 (필드보스·졸개는 이름이 달라 빠진다)
  function prey(p, skip) {
    let best = null, bd = MERC_LEASH;
    for (const m of env.monsters()) {
      if (!GROUNDS[p.g]?.id.test(m.id ?? '') || m === skip || !env.alive(m)) continue;
      const d = Math.hypot(m.root.position.x - p.x, m.root.position.z - p.z);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }
  // (x, z) 에서 stop(m) 앞까지 걸어간다. 닿았으면 true
  function walk(cat, x, z, stop, speed, dt) {
    const { char } = cat, dx = x - char.x, dz = z - char.z, d = Math.hypot(dx, dz);
    if (d <= stop + 0.05) { cat.stuck = 0; return true; }
    const s = Math.min(speed * dt, d - stop), to = Math.atan2(dx, dz);
    // 나무·바위에 닿으면 비스듬히 비켜 간다 (75도까지만: 늘 조금씩 가까워져 같은 자리를 맴돌지 않는다)
    const rot = [0, 0.7, -0.7, 1.3, -1.3].map((a) => to + a).find((a) => !isBlocked(char.x + Math.sin(a) * s, char.z + Math.cos(a) * s, 0.3));
    if (rot === undefined) { cat.stuck += dt; char.targetRot = to; char.setAnim(ANIM.IDLE); return false; }
    char.setPose(char.x + Math.sin(rot) * s, char.z + Math.cos(rot) * s, rot);
    char.setAnim(speed >= W.RUN ? ANIM.RUN : ANIM.WALK);
    return false;
  }
  // 쏘는 길에 나무·바위가 없나 (있으면 더 다가간다)
  function clear(a, x, z) {
    const d = Math.hypot(x - a.x, z - a.z);
    for (let s = 0.5; s < d - 0.6; s += 0.4) if (isBlocked(a.x + (x - a.x) * s / d, a.z + (z - a.z) * s / d, 0.1)) return false;
    return true;
  }
  const face = ({ char, target }) => { const { x, z } = target.root.position; char.targetRot = Math.atan2(x - char.x, z - char.z); return Math.hypot(x - char.x, z - char.z); };
  function strike(cat, H) {
    const d = face(cat);
    cat.hitT = H.at + (H.fly ? Math.max(0, d - 0.9) / H.fly : 0);
    cat.holdT = H.hold ?? 0;
    cat.char.setAnim(H.steps[cat.step++ % H.steps.length]);
  }
  // 직업 스킬: 이번 차례에 아직 안 썼으면 다음에 칠 때 쓴다
  const ready = (cat) => MERC_SKILLS[cat.def.job].at && cat.skillNo !== mercSkillNo(cat.i, now());
  // 단장: 사무소에서 가까이 선 학생도 용병도 없을 때 대검을 찔러 보인다
  function showing(cat) {
    const no = mercSkillNo(cat.i, now()), close = (o) => Math.hypot(o.x - cat.char.x, o.z - cat.char.z) < 2.6;
    cat.skillNo ??= no; // 막 들어왔을 때 바로 휘두르지 않게
    return cat.skillNo !== no && !close(env.me()) && !cats.some((c) => c !== cat && c.holder?.visible && close(c.char));
  }
  function useSkill(cat, d) {
    const { job } = cat.def, S = SKILL[job], D = MERC_SKILLS[job];
    cat.skillNo = mercSkillNo(cat.i, now());
    if (cat.i === 0 || !cat.char.bubble) cat.char.say(pick(S.say), 2.5);
    cat.char.setAnim(S.anim);
    if (D.at) cat.skill = { no: cat.skillNo, t: S.fly ? -Math.max(0, d - 0.9) / S.fly : 0, k: 0, D };
  }
  // 스킬 피해가 들어갈 때마다, 이 화면이 맡은 몬스터 것만 서버에 알린다
  function skillStep(cat, dt) {
    const s = cat.skill;
    s.t += dt;
    for (; s.k < s.D.at.length && s.t >= s.D.at[s.k]; s.k++) for (const m of struck(cat, s.D)) if (env.owns(m.id)) env.send('mercHit', [cat.i, m.id, s.no, s.k]);
    if (s.k >= s.D.at.length) cat.skill = null;
  }
  function struck(cat, D) {
    const chain = cat.char.chainFx?.tg?.map((t) => t.mon); // 체인 라이트닝: 번개가 이어진 몬스터
    const { x, z } = cat.target.root.position, far = (m) => Math.hypot(m.root.position.x - x, m.root.position.z - z);
    return (chain ?? [...env.monsters()].filter((m) => m === cat.target || far(m) <= D.r).sort((a, b) => far(a) - far(b))).filter((m) => m.id && env.alive(m)).slice(0, D.max);
  }
  const relax = (cat) => { cat.skill = null; cat.hitT = cat.holdT = 0; cat.char.actLeft = 0; cat.char.setAnim(ANIM.IDLE); }; // 겨누던 것·지지던 것까지 멈춘다 (스스로 끝나지 않는 동작이라)
  function act(cat, p, dt) {
    const { char, def } = cat, H = OWN[def.tool];
    cat.cool -= dt;
    if (cat.hitT > 0 && (cat.hitT -= dt) <= 0 && cat.target && env.alive(cat.target) && env.owns(cat.target.id)) env.send('mercHit', [cat.i, cat.target.id]);
    if (cat.skill) skillStep(cat, dt);
    if (cat.holdT > 0) { // 겨누거나 지지는 중: 몬스터를 따라 본다
      if (env.alive(cat.target)) face(cat);
      if ((cat.holdT -= dt) > 0) return;
      if (char.anim === H.aim?.[0]) strike(cat, H); else relax(cat);
      return;
    }
    if (char.actLeft > 0) return; // 휘두르는 중
    if (cat.aidT > 0) { cat.aidT = 0; cat.cool = Math.max(cat.cool, 1); useSkill(cat); return; } // 달래·노을: 학생을 돕는다 (때는 서버가, aid)
    if (MERC_SKILLS[def.job].show && p.g === 'office' && showing(cat)) { useSkill(cat); return; }
    if (p.walk) cat.skip = null;
    const m = p.walk || cat.bye ? null : prey(p, cat.skip);
    if (!m || cat.cool > 0) cat.chaseT = 0; else if ((cat.chaseT += dt) > W.STUCK) { cat.skip = m; cat.chaseT = 0; return; } // 나무를 돌며 이만큼 쫓아도 못 치면 이번에는 다른 몬스터를
    if (m) {
      const { x, z } = m.root.position;
      const skill = ready(cat), reach = (skill && MERC_SKILLS[def.job].reach) || H.reach;
      if (cat.cool > 0 && cat.target === m && Math.hypot(x - char.x, z - char.z) < H.reach + 0.9) { face(cat); char.setAnim(ANIM.IDLE); return; } // 숨 고르는 동안 조금 멀어진 것은 쫓지 않는다 (뛰기·서기가 번갈아 떨지 않게)
      if (cat.stuck < W.STUCK && walk(cat, x, z, reach > 2 && !clear(char, x, z) ? 1.5 : reach + 0.2, W.RUN, dt)) {
        char.targetRot = Math.atan2(x - char.x, z - char.z);
        if (cat.cool > 0) { char.setAnim(ANIM.IDLE); return; }
        cat.target = m;
        cat.cool = W.SWING;
        if (skill) { useSkill(cat, Math.hypot(x - char.x, z - char.z)); return; }
        if (H.aim) { char.setAnim(H.aim[0]); cat.holdT = H.aim[1]; } else strike(cat, H);
      } else if (cat.stuck >= W.STUCK) char.setAnim(ANIM.IDLE); // 막힌 곳 너머 몬스터: 다음 순찰까지 지켜본다
      return;
    }
    if (cat.stuck >= W.STUCK && p.walk) { char.setPose(p.x, p.z, char.targetRot); cat.stuck = 0; }
    const far = Math.hypot(p.x - char.x, p.z - char.z);
    cat.late = far > (cat.late ? 0.3 : 1); // 뒤처졌으면 다 따라잡을 때까지 뛴다 (걷기·뛰기가 번갈아 떨지 않게)
    if (walk(cat, p.x, p.z, 0, cat.late ? W.RUN : W.SPEED * 1.1, dt)) {
      if (p.rot !== undefined) char.targetRot = p.rot; // 사무소 안: 단장은 문 쪽, 들른 용병은 단장이나 벽난로·지도·의뢰판을 본다
      char.setAnim(p.walk ? ANIM.WALK : ANIM.IDLE); // 순찰 자리를 따라잡아도 걷는 중이면 걷기 그대로 (걷기·서기가 번갈아 떨지 않게)
    }
  }

  // 손짓·끄덕임은 스스로 끝나지 않는 동작이라 secs 뒤에 멈춘다 (안 멈추면 그 자리에 굳는다)
  const pose = (cat, anim, secs) => { cat.char?.setAnim(anim); cat.poseT = secs; };
  let slow = 0, seeT = 0;
  function update(dt) {
    const here = env.here(), t = now(), me = env.me();
    if ((seeT -= dt) <= 0) { seeT = 0.5; if (me && env.ready() && mercSees(mine().q, me.x, me.z)) env.send('mercSee'); } // 둘러볼 곳에 왔다
    let one = false;
    for (const cat of cats) {
      const p = talking === cat.i ? cat.p : (cat.p = mercAt(cat.i, t)), on = p.g === here; // 이야기하는 동안은 떠나지 않는다
      if (!cat.char) {
        if (!on || one || !me) continue; // 한 장면에 한 마리씩
        make(cat);
        one = true;
      }
      cat.holder.visible = on;
      if (!on) { if (cat.g && cat.g === here && Math.hypot(cat.char.x - MERC_IN[0], cat.char.z - MERC_IN[1]) > 1) env.puff(cat.char.x, cat.char.z); cat.g = ''; cat.bye = false; continue; }
      const { char } = cat;
      if (cat.g !== p.g) { cat.g = p.g; cat.stuck = 0; cat.near = true; relax(cat); char.setPose(p.x, p.z, p.rot ?? 0); }
      if (cat.poseT > 0 && (cat.poseT -= dt) <= 0 && (char.anim === ANIM.TALK || char.anim === ANIM.NOD)) { char.setAnim(ANIM.IDLE); char.actLeft = 0; }
      if (cat.aidT > 0) cat.aidT -= dt; // 오래 바쁘거나 이야기하는 중이면 동작은 건너뛴다
      if (talking === cat.i) {
        char.targetRot = Math.atan2(me.x - char.x, me.z - char.z);
        if (char.actLeft <= 0) char.setAnim(ANIM.IDLE);
      } else act(cat, p, dt);
      const next = talking < 0 && p.g !== 'office' ? mercAt(cat.i, t + LEAVE).g : p.g;
      if (next !== p.g && !cat.bye) { char.say(pick(next === 'office' ? VISIT.go : VISIT.move), 4); if (char.actLeft <= 0) char.setAnim(ANIM.WAVE); }
      cat.bye = next !== p.g;
      if (p.report && !cat.report && talking < 0) { char.say(pick(VISIT.report), 4); pose(cat, ANIM.TALK, 3.5); cat.replyT = 4.5; }
      cat.report = p.report;
      if (cat.replyT > 0 && (cat.replyT -= dt) <= 0 && talking < 0) { cats[0].char?.say(pick(VISIT.reply), 4); pose(cats[0], ANIM.NOD, 2.4); }
      const close = !!me && Math.hypot(me.x - char.x, me.z - char.z) < GREET;
      if (close && !cat.near && talking < 0 && cat.char.actLeft <= 0 && !cat.char.bubble) { char.say(pick(hello(cat)), 3); if (!prey(p)) char.setAnim(ANIM.WAVE); }
      cat.near = close;
      showMark(cat);
      cat.lag = (cat.lag ?? 0) + dt;
      if ((slow + cat.i) % (char.animEvery ?? 1)) continue; // 멀거나 화면 밖이면 몇 장면에 한 번만 (main.js 가 정한다)
      char.update(Math.min(cat.lag, 0.25));
      cat.lag = 0;
      updateCatBody(char.villager.rig, char.time, false);
    }
    slow++;
  }

  const hello = ({ def, i, p }) => (i && p?.g === 'office' ? VISIT.hi : TALK[def.id].hi);
  const near = (x, z, reach) => {
    let best = -1, bd = reach;
    for (const { char, holder, i } of cats) {
      const d = holder?.visible ? Math.hypot(char.x - x, char.z - z) : Infinity;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  // 대화창 고르기 (client/src/talk.js 의 items)
  function items(i) {
    const m = mine(), why = env.ready() ? mercWhy(m, i, env.lv(), env.own(), now()) : 'tut', T = TALK[MERCS[i].id];
    const bye = { label: '다음에 또 올게' };
    const quest = () => {
      if (why === 'done') return { label: '의뢰를 마쳤어요!', run: () => env.send('mercDone', i), say: () => (m.q.m === MERCS[i].id ? T.done : ['오, 의뢰를 마쳤냥? 내가 대신 전하겠다냥', '수고했다냥, 보상을 받아라냥!']), then: [bye] };
      if (why === 'mine') return { label: '의뢰가 뭐였더라?', say: () => [`${mercText(m.q)}다냥`, `지금까지 ${m.q.h}${mercUnit(m.q)}, ${m.q.n - m.q.h}${mercUnit(m.q)} 남았다냥`, ...(mercNext(m.q) ? [`다음은 ${mercNext(m.q).name}다냥, 지도를 펴 봐라냥`] : [])] };
      if (why) return { label: '의뢰 있어요?', say: () => [why === 'lv' ? `${mercLv(i, now()) > MERCS[i].q.lv ? '이번' : '내'} 의뢰는 Lv ${mercLv(i, now())}부터 맡길 수 있다냥` : why === 'tut' ? '마을 생활부터 익히고 오라냥 (튜토리얼)' : WHY[why]] };
      const q = mercQuest(i, env.lv(), now());
      return { label: m.q ? '다른 의뢰로 바꾸기' : '의뢰 받기', say: () => [...T.take, `${mercText(q)}! 보상은 경험치 ${env.paced(q.xp)}, ${fmtC(q.c)}이다냥`, ...(m.q ? ['지금 하던 의뢰는 그만두게 된다냥, 괜찮냥?'] : [])], then: [
        { label: '좋아, 맡을게!', run: () => env.send('mercTake', i), say: () => ['부탁한다냥! 다 하면 용병단 누구에게나 알려 달라냥'], then: [{ label: '다녀올게!' }] },
        { label: '조금 있다가' },
      ] };
    };
    return [quest(),
      ...(MERCS[i].id === 'captain' ? [{ label: '부단장은 어디 있어요?', say: () => [mercAt(1, now()).g === 'office' ? '마침 사무소에 들렀다냥, 여기 어디 있을 거다냥' : `은비는 지금 ${GROUNDS[mercGround(1, now())].name}에 있다냥`] }] : []),
      { label: '이야기 나누기', say: () => pick(T.story) }, bye];
  }

  return {
    cats: made, update, near, items,
    char: (i) => cats[i].char,
    greeting: (i) => pick(hello(cats[i])),
    gesture: (i) => pose(cats[i], ANIM.TALK, 2.5),
    talkWith: (i) => { talking = i; if (i >= 0) relax(cats[i]); },
    healerNear: (x, z) => cats.some((c) => MERC_SKILLS[c.def.job].heal && c.holder?.visible && Math.hypot(c.p.x - x, c.p.z - z) < MERC_SKILLS[c.def.job].range + 3),
    aid: (i) => { cats[i].aidT = 3; },
    toolOn: (id) => cats.find((c) => c.target?.id === id)?.def.tool, // 이 몬스터를 치던 용병의 무기 (맞은 자리 불티·눈꽃·번개, main.js monHitFrom)
    // 서버가 보낸 내 의뢰: 막 다 했거나 둘러볼 곳 하나를 봤으면 그 의뢰를 돌려준다 (알림)
    onState([t, next]) {
      const was = mc?.q;
      off = t - Date.now();
      mc = next;
      return was && next?.q && was.m === next.q.m && was.h < next.q.h && (next.q.h >= next.q.n || mercNext(next.q)) ? next.q : null;
    },
    quest: () => (env.ready() ? mine().q : null),
    today: () => mine().ok.length,
  };
}
