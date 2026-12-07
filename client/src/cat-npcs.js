// 고양이 NPC: 마을과 들판을 돌아다니며 생활하는 앞치마 입은 고양이들 (시안: cat.html · 목록: shared/cats.js)
// · 광장을 중심으로 넓게(ROAM) 돌아다니며, 가까운 나무를 도끼로 찍고 · 바위를 곡괭이로 캐고 · 과일나무를 흔들고 ·
//   꽃을 따거나 물을 주고 · 강가에서 낚시를 하고 · 잠자리채로 곤충을 잡는다. 그 사이사이 잠깐 쉬거나 산책한다
// · 마을에서는 맨손으로 다니고, 가끔 포탈로 들판에 가면 직업 무기(shared/cats.js weapon)를 꺼내 들고 입구 쪽 낮은 레벨 몬스터를 사냥하고 돌아온다
// · 하는 일은 실제로 일어난다 (server/cats.js): 나무가 찍혀 쓰러지고 · 바위가 깨지고 · 과일이 떨어지고 · 곤충이 잡히고 · 몬스터 체력이 깎인다.
//   떨어진 재료는 그 고양이만 주울 수 있고(Drop.o = 'cat:번호'), 고양이가 걸어가 하나씩 주워 바구니에 담는다
// · 모두의 화면에서 같게: 서버가 정한 학생 한 명의 화면(맡은 화면, setHost)만 고양이의 할 일을 정해 움직이고,
//   0.1초마다 자리·동작을 보낸다(catSync). 다른 화면은 받은 대로 따라 그린다 (syncIn)
// · 가까이 캐릭터(나·다른 학생)가 새로 나타나면 쉬고 있을 때만 3초쯤 그쪽을 쳐다본다 (걷거나 일하는 중엔 하던 일에 집중)
// · 잠자리채로 머리를 맞으면 움찔 아파하고('아야냥!'), 짧은 시간에 자꾸 맞으면 발을 동동 구르며 화낸 뒤 때린 쪽 반대로 달아난다 (main.js checkNetBonks → bonk)
// · 산책하거나 먼 일거리로 갈 때 가끔 신나게 뛰어간다
// · 쉬다가 가끔 가까이에서 쉬고 있는 다른 고양이와 만나 마주 서서 이야기한다: 한 마리가 손짓하며 말하면(TALK) 다른 한 마리는 끄덕이며 듣고(NOD),
//   번갈아 몇 마디 주고받은 뒤 함께 웃거나 손을 흔들고 헤어진다
// · 고양이끼리, 고양이와 캐릭터는 서로 몸을 뚫고 지나가지 않는다 (비켜 가고, 겹치면 밀려난다)
import * as THREE from 'three';
import { Character } from './character.js';
import { PRESETS } from './villager/villager.js';
import { buildCatHead, buildCatBody, updateCatBody, shortenBody, CAT_COATS } from './villager/animal-head.js';
import { buildApron, CAT_APRON } from './villager/cat-apron.js';
import {
  PLAZA, PORTALS, ANIM, PLAYER_RADIUS, WORLD, TREES_DOWN, ROCKS_GONE, FLOWERS_GONE, RIVER_HALF_WIDTH, BRIDGE, FIELD_MOBS, FIELD_BOSS, FIELD_DG_GATE, TOOLS,
  riverCenterZ, waterNear, inField, isBlocked, toCm, angleToByte, byteToAngle,
} from '../../shared/world.js';
import { PLAY_PORTAL } from '../../shared/race.js';
import { CATS, CAT_HUNT } from '../../shared/cats.js';

export { CATS };

const BODY = { torso: 0.8, arm: 0.75, leg: 0.6 }; // cat-sketch.js 와 같은 몸 비율
const HEAD = { sink: -0.005, lite: true }; // lite: 마을용 가벼운 머리 (animal-head.js)
const SPEED = 1.5; // 걷는 빠르기 (m/s): 학생보다 느긋하게
const RUN = 3.6; // 뛰는 빠르기 (m/s)
const RUN_ODDS = { walk: 0.35, far: 0.25, farFrom: 8 }; // 산책을 뛰어갈 확률 · farFrom(m) 넘게 먼 일거리로 뛰어갈 확률
const ANGER = { hits: 3, window: 8, flee: 6, sulk: 10 }; // window 초 안에 hits 번 맞으면 화냄 · 화나면 flee(m) 달아나고 sulk 초 동안 아무도 안 쳐다봄
const OUCH = ['아야냥!', '아얏!', '아파냥…'];
const ANGRY = ['그만 때려냥! 😾', '화났다냥! 😾'];
const SULK = ['흥!', '칫, 나쁜 녀석이다냥', '저리 가라냥'];
const ROAM = 60; // 마을: 광장 가운데에서 이만큼(m) 안을 돌아다닌다
const FIELD_ROAM = 40; // 들판: 마을로 가는 포탈에서 이만큼(m) 안 (입구 쪽 풀밭)
const REACH = 25; // 한 번에 이만큼(m) 안의 일거리·산책 자리까지 간다
const CENTER = 2.6; // 광장 가운데 꾸밈 자리 (들어가지 않는다)
const LOOK = { near: 2.4, far: 3.4, secs: 3, rest: 4 };
const GIVE = { odds: 0.35, cool: 90, at: 1.5 }; // 쳐다보다가 바구니에서 몇 개 줄 확률 · 준 뒤 이만큼(초)은 안 줌 · 쳐다본 지 이만큼(초)에 건넨다
const GREET_SAY = ['안녕냥!', '반갑다냥~', '오늘도 좋은 하루냥!', '냥냥, 안녕!', '어서 와라냥'];
const GIVE_SAY = ['이거 줄게냥!', '선물이다냥 🎁', '많이 모았으니 나눠 줄게냥', '받아라냥~']; // near 안에 새로 들어오면 secs 초 쳐다봄 · far 밖으로 나가야 다시 쳐다봄 · 쳐다본 뒤 rest 초는 쉼
export const CAT_RADIUS = 0.42; // 캐릭터와 부딪히는 고양이 몸 반지름 (큰 머리 폭에 맞춤): 학생은 이만큼 + 학생 반지름 안으로 못 들어온다
const BUMP = 0.95; // 고양이끼리 이보다 가까이 붙지 않는다 (m): 큰 머리(반지름 약 0.44m) 둘이 맞닿지 않는 거리
const PERSON = CAT_RADIUS + PLAYER_RADIUS; // 고양이와 캐릭터가 이보다 가까이 붙지 않는다
const STUCK = 1.5; // 막혀서 이만큼(초) 못 가면 다른 곳을 고른다
const WALK_MAX = 25; // 이만큼(초) 걸어도 못 닿으면 그만둔다
const HEAD_TURN = 0.7; // 쳐다볼 때 몸보다 고개를 더 돌리는 최대 각도
const [GATE_V, GATE_F] = PORTALS; // 마을 → 들판 포탈 · 들판 → 마을 포탈
const AVOID = [...PORTALS, PLAY_PORTAL, FIELD_DG_GATE].map((p) => ({ x: p.x, z: p.z, r: 2.4 })) // 포탈 둘레는 가지 않는다
  .concat({ x: FIELD_BOSS.x, z: FIELD_BOSS.z, r: FIELD_BOSS.arena }); // 필드보스 싸움터
const PICK_GAP = 0.42; // 재료를 주울 때 재료에서 이만큼 떨어져 선다 (줍는 손이 닿는 거리)
const GRAB_AT = 0.5; // 줍기 동작(POCKET 1.7초)에서 손이 땅에 닿는 순간 (초)
const SYNC_EVERY = 0.1; // 맡은 화면이 자리·동작을 보내는 간격 (초)
const HUNTS = 3; // 들판에 가면 이만큼 사냥하고 돌아온다
const TRIP_ODDS = 0.12; // 쉬다가 들판으로 사냥하러 갈 확률 (마을에서 한 번 할 일을 고를 때마다)
const BUG_HIT = 0.45;
// 고양이끼리 이야기: 쉴 때 할 일 대신 이야기할 확률 · 이만큼(m) 안의 쉬는 고양이와 · 마주 설 사이(m) · 한 마디 길이(초) · 끝인사 길이(초) · 이야기한 뒤 이만큼(초)은 안 함 · 상대가 이만큼(초) 안에 안 오면 그만
const CHAT = { odds: 0.3, near: 14, gap: 1.35, line: [2.6, 3.4], bye: 1.8, cool: [40, 80], wait: 12 };
// 주고받는 말 (앞에서부터 번갈아: 먼저 말 건 고양이 → 상대 → …) · end: 끝에 둘이 함께 하는 동작
const TALKS = [
  { lines: ['오늘 뭐 했냥?', '나무 엄청 많이 찍었다냥!', '우와, 힘세다냥~'], end: ANIM.CHEER },
  { lines: ['날씨 좋다냥', '낮잠 자기 딱 좋다냥', '하암… 벌써 졸리다냥'], end: ANIM.WAVE },
  { lines: ['강에 큰 물고기 봤냥?', '봤다냥! 내 꼬리만 하더라냥', '내일 같이 잡으러 가자냥!', '좋다냥!'], end: ANIM.CHEER },
  { lines: ['들판 몬스터 무섭지 않냥?', '하나도 안 무섭다냥 😼', '역시 멋지다냥'], end: ANIM.CHEER },
  { lines: ['저 학생들 참 부지런하다냥', '마을이 점점 예뻐진다냥', '우리도 힘내자냥!'], end: ANIM.CHEER },
  { lines: ['꽃 냄새 맡아 봤냥?', '응, 달콤하다냥~', '바구니 가득 모아야지냥'], end: ANIM.WAVE },
  { lines: ['배고프다냥…', '복숭아 하나 줄까냥?', '고맙다냥! 🍑'], end: ANIM.CHEER },
  { lines: ['쉿, 비밀 하나 알려 줄까냥?', '뭔데냥? 궁금하다냥!', '…까먹었다냥', '에이~ 뭐야냥!'], end: ANIM.CHEER },
]; // 잠자리채 휘두르기에서 그물이 곤충 높이를 지나는 순간 (초)
// 무기마다 사냥 동작 차례 · 몬스터에게서 이만큼(m) 떨어져 친다 · 맞는 순간(초)
const HUNT = {
  club: { steps: [ANIM.SMASH, ANIM.SMASH2, ANIM.SMASH3, ANIM.SMASH4, ANIM.SMASH2, ANIM.SMASH3], reach: 1.0, at: 0.33 },
  woodSword: { steps: [ANIM.SLASH1, ANIM.SLASH2, ANIM.SLASH3, ANIM.SLASH4, ANIM.SLASH2, ANIM.SLASH3], reach: 1.1, at: 0.27 },
  dagger: { steps: [ANIM.DAGGER1, ANIM.DAGGER2, ANIM.DAGGER3, ANIM.DAGGER5, ANIM.DAGGER4, ANIM.DAGGER2, ANIM.DAGGER3], reach: 0.9, at: 0.18 },
  bow: { steps: [[ANIM.BOW_AIM, 0.6, 1.0], ANIM.BOW_SHOT, [ANIM.BOW_AIM, 0.6, 1.0], ANIM.BOW_SHOT, [ANIM.BOW_AIM, 0.6, 1.0], ANIM.BOW_SHOT], reach: 8, at: 0.05, aim: ANIM.BOW_AIM },
  staff: { steps: [ANIM.STAFF_CAST, ANIM.STAFF_CAST, ANIM.STAFF_CAST, ANIM.STAFF_CAST], reach: 7, at: 0.3 },
};
const HUNT_SAY = { club: ['얍! 냥냥펀치다냥', '각오해라냥!'], woodSword: ['검술 연습이다냥', '받아라냥!'], dagger: ['살금살금…', '눈치 못 챘지냥?'], bow: ['백발백중이다냥', '조준… 발사냥!'], staff: ['마법 고양이 나가신다냥', '반짝반짝 마법냥!'] };

// 일거리: 무엇을 찾아가서 · 어디에 서서 · 어떤 동작을 차례로 하는가 (hold: 그 동작을 이만큼 초 붙잡고 있기)
// after(cat, i): i 번째 동작이 끝났을 때 · hit: [초, (cat, i) => …] 각 동작을 시작하고 그만큼 지났을 때
// act(cat, 종류, 대상): 서버에 알려 실제로 일어나게 한다 (createCatNpcs 안에서 맡은 화면일 때만 보냄)
const TRUNK = 0.205; // 나무 줄기 반지름 (나무 크기 1일 때, character.js TRUNK_R)
const JOBS = {
  chop: { // 세 번 찍을 때마다 목재 하나가 밑동에 툭 (서버가 떨어뜨림 · 한 그루에서 다 베면 쓰러진다)
    steps: [ANIM.CHOP, ANIM.CHOP2, ANIM.CHOP3, ANIM.CHOP, ANIM.CHOP2, ANIM.CHOP3], say: ['영차, 영차!', '장작 패는 중이다냥'],
    after: (cat, i) => { if (i % 3 === 2) cat.act('chop', cat.plan.ref); },
  },
  mine: {
    steps: [ANIM.MINE, ANIM.MINE2, ANIM.MINE3, ANIM.MINE, ANIM.MINE2], say: ['깡! 깡!', '반짝이는 돌 없나냥'],
    after: (cat, i) => { if (i === 2 || i === 4) cat.act('mine', cat.plan.ref); },
  },
  shake: { // 흔들 때마다 과일이 우수수
    steps: [ANIM.TREE_SHAKE, ANIM.TREE_SHAKE], say: ['복숭아 떨어져라냥~', '맛있겠다냥'],
    hit: [0.45, (cat) => cat.act('shake', cat.plan.ref)],
  },
  gather: { // 딴 꽃은 바로 바구니로 (꽃은 학생이 꺾을 때처럼 그대로 남는다 · 바구니는 서버가 센다)
    steps: [ANIM.GATHER], say: ['꽃 냄새 좋다냥', '한 송이만 가져갈게냥'],
    after: (cat) => cat.act('flower', cat.plan.ref),
  },
  water: { steps: [ANIM.WATER, ANIM.WATER], say: ['쑥쑥 자라라냥', '목마르지?'] },
  fish: { // 낚아 올린 물고기가 옆 땅에 툭
    steps: [ANIM.FISH_CAST, [ANIM.FISH_WAIT, 7, 12], ANIM.FISH_CATCH, ANIM.CHEER], say: ['오늘은 큰 거 잡자냥', '쉿, 물고기 놀란다냥'],
    after: (cat, i) => { if (i === 2) cat.act('fish'); },
  },
  bug: { steps: [ANIM.NET_SWING], say: ['나비다냥!', '살금살금…'], hit: [BUG_HIT, (cat) => cat.act('net', cat.plan.ref)] },
  hunt: { steps: [], hit: [(cat) => HUNT[cat.def.weapon].at, (cat) => { // 무기마다 steps 는 startJob 이 HUNT 에서 고른다 · 겨누는 동안은 안 맞는다
    if (cat.char.anim !== HUNT[cat.def.weapon].aim) cat.act('hit', cat.plan.ref);
  }] },
  pick: { steps: [ANIM.POCKET], hit: [GRAB_AT, (cat) => cat.grab(cat.plan.item)] }, // 떨어진 재료 줍기
  walk: { steps: [], say: ['산책 중이다냥', '날씨 좋다냥'] },
  trip: { steps: [] }, // 포탈까지 걸어가 건너편으로
};
const TOWN_KINDS = ['chop', 'mine', 'shake', 'gather', 'water', 'fish', 'bug', 'walk', 'walk'];
const FIELD_KINDS = ['hunt', 'hunt', 'hunt', 'bug', 'gather', 'walk'];

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const faceTo = (dx, dz) => Math.atan2(dx, dz); // 캐릭터 방향 (setPose 의 rot)
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// 주민 몸으로 고양이를 만든다: 머리·몸 다듬기와 앞치마는 원래 크기·자리에서 재야 하므로, 잠깐 떼어 내 만든 뒤 다시 붙인다
// 고양이 한 마리의 그림(얼굴·앞치마·옷감·털 무늬 …)을 한 장에 모으고 UV 를 옮겨, 같은 재질을 쓰게 한다.
// 그림마다 재질이 따로라 toon() 이 부품을 합치지 못해 한 마리 그리기가 20번 안팎이었다 (그림 하나에 한 번씩)
// 되풀이되는 무늬(UV 가 0~1 밖)·투명·색을 곱한 재질·꼭짓점 색(긴 털 볼털의 밝은 털끝)·범프가 있는 재질은 그대로 둔다
const ATLAS_W = 2048, ATLAS_PAD = 4;
function atlasParts(root, skipUnder) {
  const parts = [];
  const skipped = (o) => { for (let p = o; p; p = p.parent) if (skipUnder.includes(p)) return true; return false; };
  root.traverse((m) => {
    const mat = m.material, t = mat?.map, uv = m.geometry?.attributes.uv;
    if (!m.isMesh || !t || !uv || !(t.image instanceof HTMLCanvasElement) || t.userData.bake || mat.transparent || mat.bumpMap
      || mat.vertexColors || mat.color.getHex() !== 0xffffff || mat.emissive?.getHex() || t.repeat.x !== 1 || t.repeat.y !== 1 || t.offset.x || t.offset.y || skipped(m)) return;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i), w = uv.getY(i);
      if (u < -0.05 || u > 1.05 || w < -0.05 || w > 1.05) return;
    }
    parts.push(m);
  });
  const imgs = [...new Set(parts.map((m) => m.material.map.image))];
  if (imgs.length < 2) return;
  // 선반 쌓기: 높은 그림부터 한 줄에 왼쪽부터 채우고, 넘치면 다음 줄
  const at = new Map();
  let x = 0, y = 0, rowH = 0;
  for (const img of imgs.slice().sort((a, b) => b.height - a.height)) {
    const w = img.width + ATLAS_PAD * 2, h = img.height + ATLAS_PAD * 2;
    if (x + w > ATLAS_W) { x = 0; y += rowH; rowH = 0; }
    at.set(img, { x: x + ATLAS_PAD, y: y + ATLAS_PAD });
    x += w;
    rowH = Math.max(rowH, h);
  }
  const H = Math.ceil((y + rowH) / 4) * 4;
  const cv = document.createElement('canvas');
  cv.width = ATLAS_W;
  cv.height = H;
  const g = cv.getContext('2d');
  for (const [img, p] of at) {
    g.drawImage(img, p.x - ATLAS_PAD, p.y - ATLAS_PAD, img.width + ATLAS_PAD * 2, img.height + ATLAS_PAD * 2); // 가장자리 둘레: 늘린 그림으로 채워 먼 거리(작은 밉맵)에서 옆 그림이 번지지 않게
    g.clearRect(p.x, p.y, img.width, img.height);
    g.drawImage(img, p.x, p.y);
  }
  const src = parts[0].material.map;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = src.colorSpace;
  tex.anisotropy = src.anisotropy;
  const mats = new Map(); // 면 방향마다 재질 하나
  for (const m of parts) {
    const { map, side } = m.material;
    const p = at.get(map.image), w = map.image.width, h = map.image.height;
    m.geometry = m.geometry.clone(); // 모양을 다른 고양이·캐릭터와 함께 쓸 수 있다
    const uv = m.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const u = Math.min(1, Math.max(0, uv.getX(i))), v = Math.min(1, Math.max(0, uv.getY(i))); // 0~1 을 살짝 넘는 것은 원래도 가장자리 색(clamp)
      uv.setXY(i, (p.x + u * w) / ATLAS_W, 1 - (p.y + (1 - v) * h) / H);
    }
    if (!mats.has(side)) mats.set(side, new THREE.MeshStandardMaterial({ map: tex, side }));
    m.material = mats.get(side);
  }
}

function makeCat(def) {
  const c = new Character(def.name, 0, {}, { deferToon: true, seg: 0.35 }); // 곡면 칸 수: 다른 학생 캐릭터와 같게 (늘 몇 m 떨어져 보인다, 한 마리 몸 삼각형 3.6만 → 3.0만)
  const v = c.villager;
  const holder = v.root.parent;
  const s = v.root.scale.x;
  holder.remove(v.root);
  v.root.scale.setScalar(1);
  v.root.updateMatrixWorld(true);
  v.set({ ...PRESETS.boy, hair: 'none', skin: CAT_COATS[def.coat].fur, outfit: 'base' });
  buildCatHead(v.rig, def.coat, HEAD);
  buildCatBody(v.rig, def.coat);
  shortenBody(v.rig, BODY);
  buildApron(v.rig, CAT_APRON[def.coat]);
  v.root.scale.setScalar(s);
  holder.add(v.root);
  atlasParts(v.root, [v.rig.rightSocket, v.rig.leftSocket]);
  c.toon();
  c.npc = true;
  c.labelY = 1.7; // 고양이는 키가 작아(머리 꼭대기 1.42m) 이름표를 낮춘다
  return c;
}

const ringPoint = (a, r) => ({ x: PLAZA.x + Math.sin(a) * r, z: PLAZA.z + Math.cos(a) * r });
const fromPlaza = (p) => Math.hypot(p.x - PLAZA.x, p.z - PLAZA.z);
const fromGate = (p) => Math.hypot(p.x - GATE_F.x, p.z - GATE_F.z);
const before = (p, d) => ({ x: p.x + Math.sin(p.rot) * d, z: p.z + Math.cos(p.rot) * d }); // 포탈이 바라보는 쪽 d m 앞

// 서 있어도 되는 자리: 막히지 않고 · 포탈 둘레·보스 싸움터가 아니고 · 마을이면 광장 가운데가 아니고, 들판이면 입구 쪽
const standable = (x, z) => !isBlocked(x, z, 0.3) && !AVOID.some((p) => Math.hypot(x - p.x, z - p.z) < p.r)
  && (inField(x, z) ? fromGate({ x, z }) < FIELD_ROAM + 4 : fromPlaza({ x, z }) > CENTER);
// 두 점 사이를 곧게 걸어도 되는가
function clearPath(a, b) {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  const n = Math.max(2, Math.ceil(d / 0.4));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    if (!standable(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
  }
  return true;
}
// 고양이가 있는 쪽(마을·들판) 안에서, 한 번에 갈 만한 곳인가
function inReach(o, from) {
  const field = inField(from.x, from.z);
  if (inField(o.x, o.z) !== field || Math.hypot(o.x - from.x, o.z - from.z) >= REACH) return false;
  return field ? fromGate(o) < FIELD_ROAM : fromPlaza(o) < ROAM;
}

// 일거리 후보: 이 고양이가 갈 수 있는 [{ x, z(설 자리), fx, fz(바라볼 곳), ref(나무·바위·꽃·곤충·몬스터 번호) }]
function spotsFor(kind, from, cat, env) {
  const near = (o) => inReach(o, from);
  const around = (o, gap, ref) => { // 물건 둘레에서 고양이 쪽으로 gap 만큼 떨어진 자리
    const a = Math.atan2(from.x - o.x, from.z - o.z) + (Math.random() - 0.5) * 1.2;
    return { x: o.x + Math.sin(a) * gap, z: o.z + Math.cos(a) * gap, fx: o.x, fz: o.z, ref };
  };
  const out = [];
  if (kind === 'chop') WORLD.trees.forEach((t, i) => { if (!TREES_DOWN.has(i) && near(t)) out.push(around(t, TRUNK * t.s + 0.75, i)); });
  else if (kind === 'shake') for (const i of WORLD.fruitTrees) { const t = WORLD.trees[i]; if (t && !TREES_DOWN.has(i) && near(t)) out.push(around(t, TRUNK * t.s + 0.55, i)); }
  else if (kind === 'mine') WORLD.rocks.forEach((r, i) => { if (!ROCKS_GONE.has(i) && near(r)) out.push(around(r, r.r + 0.55, i)); });
  else if (kind === 'gather' || kind === 'water') WORLD.flowers.forEach((f, i) => { if ((kind === 'water' || !FLOWERS_GONE.has(i)) && near(f)) out.push(around(f, kind === 'water' ? 0.85 : 0.5, i)); });
  else if (kind === 'bug') for (const [id, b] of env.bugs?.() ?? []) { if (b.y < 2.2 && near(b)) out.push(around(b, 1.1, id)); }
  else if (kind === 'hunt') {
    const h = HUNT[cat.def.weapon];
    FIELD_MOBS.forEach((m, k) => { if (m.lv <= CAT_HUNT.maxLv && near(m)) out.push(around(m, Math.max(h.reach, m.r + 1.2), `f${k}`)); });
  } else if (kind === 'trip') out.push(before(inField(from.x, from.z) ? GATE_F : GATE_V, 3)); // 포탈 바로 앞까지
  else if (kind === 'fish') {
    // 강둑: 강 가운데 줄에서 강 폭 + 0.7m 떨어진 곳, 강 쪽을 바라본다 (다리 위·둘레는 뺀다)
    for (let k = 0; k < 24; k++) {
      const x = from.x + (Math.random() * 2 - 1) * REACH;
      if (Math.abs(x - BRIDGE.x) < BRIDGE.halfWidth + 2) continue;
      const cz = riverCenterZ(x);
      const side = Math.sign(from.z - cz) || 1;
      const p = { x, z: cz + side * (RIVER_HALF_WIDTH + 0.7), fx: x, fz: cz };
      if (near(p) && waterNear(p.x, p.z) === 'river') out.push(p);
    }
  } else if (kind === 'walk') {
    for (let k = 0; k < 12; k++) {
      const a = Math.random() * Math.PI * 2, d = 3 + Math.random() * (REACH - 3);
      const p = { x: from.x + Math.sin(a) * d, z: from.z + Math.cos(a) * d };
      if (near(p)) out.push(p);
    }
  }
  return out;
}

// parent: 마을 그룹 · env: { field: 들판 그룹, send(종류, 내용): 서버에 보내기, drops(): 땅에 떨어진 것 Map(번호 → { x, z, f, d }),
//   bugs(): 곤충 Map(번호 → { x, y, z }), monster(id): 그 몬스터 자리 { x, z } (모르면 null), sidOf(캐릭터): 그 학생 세션 번호 }
export function createCatNpcs(parent, env = {}) {
  const group = new THREE.Group();
  group.name = '고양이 NPC';
  parent.add(group);
  let host = true; // 이 화면이 고양이를 움직이는가 (서버에 붙으면 main.js 가 setHost 로 정한다)
  let syncT = 0;

  const cats = CATS.map((def, idx) => {
    const char = makeCat(def);
    let at = ringPoint(def.angle, 5);
    if (!standable(at.x, at.z)) at = ringPoint(def.angle, 3.6);
    char.setPose(at.x, at.z, faceTo(PLAZA.x - at.x, PLAZA.z - at.z)); // 처음엔 광장 가운데를 바라본다
    char.root.rotation.y = char.targetRot;
    group.add(char.root);
    const cat = {
      def, char, idx,
      mode: 'idle', wait: 1 + Math.random() * 4,
      plan: null, // 가서 할 일 { kind, x, z, fx, fz, ref | item }
      job: null, // 하고 있는 일 { kind, steps, i(몇 번째 동작), hold(붙잡는 동작 남은 초), t(이 동작 시작 뒤 지난 초), hit(그 순간이 지났나) }
      giveCool: 20 + Math.random() * 40, // 다음에 선물을 줄 수 있을 때까지 남은 초
      grabbed: new Set(), // 주우려고 서버에 보낸 떨어진 것 번호 (서버가 치우기 전에 또 주우러 가지 않게)
      hits: [], // 최근에 잠자리채로 맞은 때 (초)
      hurtLeft: 0, angry: false, sulk: 0, from: null, // 아파하는 남은 시간 · 화났나 · 삐친 남은 시간 · 때린 자리
      walkT: 0, stuck: 0, hunts: 0, chasing: false,
      look: null, lookLeft: 0, rest: 0, resume: null,
      talk: null, chatCool: 15 + Math.random() * 30, // 함께 하는 이야기 (두 마리가 같은 것을 가리킨다) · 다음 이야기까지 남은 초
      near: new Set(), // 지금 가까이 있는 캐릭터 (나갔다 다시 와야 또 쳐다본다)
      seq: 0, // 동작을 새로 건 횟수 (같은 동작을 다시 걸어도 따르는 화면이 알게)
      net: null, // 따르는 화면: 맡은 화면이 보낸 마지막 자리·동작
    };
    // 서버에 알려 실제로 일어나게 (맡은 화면만)
    cat.act = (kind, arg) => { if (host) env.send?.('catAct', [idx, kind, arg]); };
    cat.grab = (id) => {
      if (id == null || cat.grabbed.has(id)) return;
      cat.grabbed.add(id);
      if (cat.grabbed.size > 40) cat.grabbed.delete(cat.grabbed.values().next().value);
      cat.act('grab', id);
    };
    return cat;
  });
  let people = [];

  const say = (cat, text, secs) => {
    cat.char.say(text, secs);
    if (host) env.send?.('catSay', [cat.idx, text, secs]);
  };

  // 다른 고양이가 가 있거나 가려는 자리는 피한다
  const taken = (cat, p) => cats.some((o) => o !== cat && (Math.hypot(p.x - o.char.x, p.z - o.char.z) < BUMP * 1.5 || (o.plan && Math.hypot(p.x - o.plan.x, p.z - o.plan.z) < BUMP * 2)));

  // 이야기할 상대 찾기: 같은 쪽(마을·들판)의 가까운 쉬는 고양이. 둘 사이 가운데에서 gap 만큼 떨어져 마주 설 자리를 정해 둘 다 걸어간다
  function startChat(cat) {
    const { char } = cat;
    const field = inField(char.x, char.z);
    const ready = (o) => o !== cat && o.mode === 'idle' && !o.talk && o.chatCool <= 0 && o.sulk <= 0 && o.rest <= 0
      && inField(o.char.x, o.char.z) === field && Math.hypot(o.char.x - char.x, o.char.z - char.z) < CHAT.near;
    const list = cats.filter(ready).sort((a, b) => Math.hypot(a.char.x - char.x, a.char.z - char.z) - Math.hypot(b.char.x - char.x, b.char.z - char.z));
    for (const o of list.slice(0, 3)) {
      const mx = (char.x + o.char.x) / 2, mz = (char.z + o.char.z) / 2;
      const base = Math.atan2(char.x - o.char.x, char.z - o.char.z);
      for (const off of [0, 0.5, -0.5, 1.0, -1.0]) { // 둘이 마주 서는 방향: 지금 서로 있는 쪽부터
        const a = base + off;
        const pa = { x: mx + Math.sin(a) * CHAT.gap / 2, z: mz + Math.cos(a) * CHAT.gap / 2 };
        const pb = { x: mx - Math.sin(a) * CHAT.gap / 2, z: mz - Math.cos(a) * CHAT.gap / 2 };
        if (!standable(pa.x, pa.z) || !standable(pb.x, pb.z) || !clearPath(char, pa) || !clearPath(o.char, pb)) continue;
        const talk = { a: cat, b: o, ...pick(TALKS), i: 0, t: 0, bye: false, off: false };
        const go = (c, p, q) => {
          c.talk = talk;
          c.plan = { kind: 'chat', ...p, fx: q.x, fz: q.z, run: false };
          c.mode = 'walk'; c.walkT = 0; c.stuck = 0; c.chatT = 0;
        };
        go(cat, pa, pb);
        go(o, pb, pa);
        return true;
      }
    }
    return false;
  }
  // 이야기를 그만둔다 (끝났거나, 맞았거나, 인사받았거나, 길이 막혔다): 상대도 다음 장면에 그만둔다
  function quitChat(cat) {
    if (!cat.talk) return;
    cat.talk.off = true;
    cat.talk = null;
    cat.chatCool = CHAT.cool[0] + Math.random() * (CHAT.cool[1] - CHAT.cool[0]);
  }
  // 이야기하는 중 (mode 'chat'): 상대가 오면 먼저 말 건 고양이(a)가 차례를 넘긴다. 말하는 쪽은 TALK, 듣는 쪽은 NOD
  function chat(cat, dt) {
    const { char, talk } = cat;
    if (!talk || talk.off) { endJob(cat); return; }
    const other = talk.a === cat ? talk.b : talk.a;
    char.targetRot = faceTo(other.char.x - char.x, other.char.z - char.z); // 상대를 바라본다
    if (other.mode !== 'chat') { // 상대가 아직 오는 중
      cat.chatT += dt;
      if (cat.chatT > CHAT.wait || other.talk !== talk) { quitChat(cat); endJob(cat); }
      return;
    }
    if (talk.a !== cat) return; // 차례는 먼저 말 건 고양이가 센다
    talk.t -= dt;
    if (talk.t > 0) return;
    if (talk.bye) { quitChat(cat); endJob(cat); return; }
    if (talk.i < talk.lines.length) {
      const [who, ear] = talk.i % 2 ? [talk.b, talk.a] : [talk.a, talk.b];
      const secs = CHAT.line[0] + Math.random() * (CHAT.line[1] - CHAT.line[0]);
      say(who, talk.lines[talk.i], secs);
      play(who, ANIM.TALK);
      if (ear.char.anim !== ANIM.NOD) play(ear, ANIM.NOD);
      talk.t = secs;
      talk.i++;
    } else { // 끝: 둘이 함께 웃거나 손을 흔든다
      play(talk.a, talk.end);
      play(talk.b, talk.end);
      talk.t = CHAT.bye;
      talk.bye = true;
    }
  }

  // 다음 할 일 고르기: 즐겨 하는 일을 더 자주, 후보 가운데 가까운 몇 곳 중 하나로 (곧게 걸어갈 수 있는 곳만)
  // 마을에서는 가끔(TRIP_ODDS) 들판으로 사냥하러 가고, 들판에서는 HUNTS 번 사냥하면 마을로 돌아간다
  function choosePlan(cat) {
    const from = { x: cat.char.x, z: cat.char.z };
    const field = inField(from.x, from.z);
    const trip = field ? cat.hunts >= HUNTS : Math.random() < TRIP_ODDS;
    const kinds = field ? FIELD_KINDS : [...TOWN_KINDS, ...cat.def.likes, ...cat.def.likes].filter((k) => k !== 'hunt');
    for (let tries = 0; tries < 4; tries++) {
      const kind = trip && tries < 2 ? 'trip' : pick(kinds);
      const list = spotsFor(kind, from, cat, env).filter((p) => standable(p.x, p.z) && (kind === 'trip' || !taken(cat, p)))
        .sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z)).slice(0, 6);
      while (list.length) {
        const p = list.splice(Math.floor(Math.random() * list.length), 1)[0];
        const d = Math.hypot(p.x - from.x, p.z - from.z);
        const run = Math.random() < (kind === 'walk' ? RUN_ODDS.walk : d > RUN_ODDS.farFrom ? RUN_ODDS.far : 0);
        if (d > 0.5 && clearPath(from, p)) return { kind, ...p, run };
      }
    }
    return null;
  }

  // 동작 하나 시작 (같은 동작을 잇달아 하려면 한 번 쉬었다가 다시 건다)
  function play(cat, anim) {
    if (cat.char.anim === anim) cat.char.setAnim(ANIM.IDLE);
    cat.char.setAnim(anim);
    cat.seq = (cat.seq + 1) % 60000;
  }
  function startStep(cat) {
    const step = cat.job.steps[cat.job.i];
    if (step === undefined) return false;
    const [anim, lo, hi] = Array.isArray(step) ? step : [step];
    cat.job.hold = lo ? lo + Math.random() * (hi - lo) : 0;
    cat.job.t = 0;
    cat.job.hit = false;
    play(cat, anim);
    return true;
  }
  function startJob(cat) {
    const kind = cat.plan.kind;
    const job = JOBS[kind];
    cat.mode = 'work';
    cat.walkT = 0;
    cat.chasing = false;
    cat.job = { kind, steps: kind === 'hunt' ? HUNT[cat.def.weapon].steps : job.steps, i: 0, hold: 0, t: 0, hit: false };
    if (kind === 'hunt') cat.hunts++;
    const lines = kind === 'hunt' ? HUNT_SAY[cat.def.weapon] : job.say;
    if (lines && Math.random() < 0.35) say(cat, pick(lines), 3);
    if (!startStep(cat)) endJob(cat);
  }
  // 포탈을 건너 반대편(마을 ↔ 들판) 포탈 앞으로
  function crossPortal(cat) {
    const to = inField(cat.char.x, cat.char.z) ? GATE_V : GATE_F;
    const p = before(to, 3);
    cat.char.setPose(p.x, p.z, to.rot);
    cat.char.root.rotation.y = to.rot;
    cat.hunts = 0;
    if (to === GATE_F && Math.random() < 0.6) say(cat, pick(['사냥하러 왔다냥!', '오늘 저녁은 내가 잡는다냥']), 3);
  }
  // 사냥: 몬스터가 손(활·지팡이) 닿는 거리 밖으로 가면 동작 사이에 뛰어 쫓아간다. 쫓는 중이면 true
  function chase(cat, dt) {
    if (cat.job.kind !== 'hunt') return false;
    const { char, plan } = cat;
    const m = env.monster?.(plan.ref);
    if (!m) return false;
    plan.fx = m.x;
    plan.fz = m.z;
    const reach = HUNT[cat.def.weapon].reach;
    const d = Math.hypot(m.x - char.x, m.z - char.z);
    if (cat.chasing ? d <= reach : d <= reach + 0.8 || char.actLeft > 0) {
      if (cat.chasing) { cat.chasing = false; startStep(cat); }
      return false;
    }
    cat.chasing = true;
    cat.walkT += dt;
    if (cat.walkT > 10 || !inReach(m, char)) { cat.chasing = false; endJob(cat); return true; } // 너무 멀리 달아났다
    if (stepToward(cat, m.x, m.z, Math.min(RUN * dt, d - reach))) char.setAnim(ANIM.RUN); else char.setAnim(ANIM.IDLE);
    return true;
  }
  // 줍지 않은 내 재료 가운데 가장 가까운 것 { id, x, z }
  function nextItem(cat) {
    const mine = `cat:${cat.idx}`;
    let best = null, bd = Infinity;
    for (const [id, it] of env.drops?.() ?? []) {
      if (it.d?.o !== mine || cat.grabbed.has(id)) continue;
      const d = Math.hypot(it.x - cat.char.x, it.z - cat.char.z);
      if (d < bd) { bd = d; best = { id, x: it.x, z: it.z }; }
    }
    return best;
  }
  // 재료 옆 설 자리: 고양이 쪽에서 먼저, 막혔으면 둘레를 돌아가며
  function standNear(cat, it) {
    const base = Math.atan2(cat.char.x - it.x, cat.char.z - it.z);
    for (const off of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI]) {
      const p = { x: it.x + Math.sin(base + off) * PICK_GAP, z: it.z + Math.cos(base + off) * PICK_GAP };
      if (!isBlocked(p.x, p.z, 0.3)) return p;
    }
    return null;
  }
  // 일이 끝나면: 떨어뜨린 재료가 있으면 하나씩 주우러 가고, 다 주웠으면 잠깐 쉰다
  // (서버가 떨어뜨린 것은 조금 늦게 오므로, 쉬다가도 다시 본다: update 의 idle)
  function endJob(cat) {
    cat.job = null;
    quitChat(cat);
    for (let it = nextItem(cat); it; it = nextItem(cat)) {
      const p = standNear(cat, it);
      if (p) {
        cat.plan = { kind: 'pick', ...p, fx: it.x, fz: it.z, item: it.id };
        cat.mode = 'walk'; cat.walkT = 0; cat.stuck = 0;
        return;
      }
      cat.grab(it.id); // 설 자리가 없으면 (나무 사이에 끼었으면) 그냥 주운 셈
    }
    cat.mode = 'idle';
    cat.plan = null;
    cat.wait = 1.5 + Math.random() * 3;
    cat.char.setAnim(ANIM.IDLE);
  }

  // 쳐다보기·아파하기가 끝나면 하던 것으로 (걷던 중이면 같은 곳으로, 일하던 중이면 하던 동작부터 다시)
  function resume(cat) {
    if (cat.resume === 'walk' && cat.plan) cat.mode = 'walk';
    else if (cat.resume === 'work' && cat.job && !(cat.job.hit && cat.job.kind === 'pick')) { cat.mode = 'work'; startStep(cat); } else endJob(cat);
  }
  // 잠자리채로 맞았다 (main.js netBonk): 때린 쪽으로 돌아보며 움찔. 짧은 시간에 자꾸 맞으면 화낸 뒤 달아난다
  // 맡은 화면에서만 (따르는 화면은 맡은 화면이 보낸 동작대로 아파한다)
  function bonk(char, fromX, fromZ) {
    const cat = cats.find((c) => c.char === char);
    if (!cat || !host) return;
    const now = char.time;
    cat.hits = cat.hits.filter((t) => now - t < ANGER.window);
    cat.hits.push(now);
    const angry = cat.hits.length >= ANGER.hits;
    if (angry) cat.hits = [];
    if (cat.mode !== 'hurt') {
      if (cat.mode !== 'look' && cat.mode !== 'flee') cat.resume = cat.mode; // 쳐다보던 중이면 그 전에 하던 것으로
      if (cat.mode === 'flee') cat.resume = 'idle';
    }
    cat.look = null;
    cat.chasing = false;
    quitChat(cat);
    cat.mode = 'hurt';
    cat.angry = cat.angry || angry;
    cat.from = { x: fromX, z: fromZ };
    char.setPose(char.x, char.z, faceTo(fromX - char.x, fromZ - char.z));
    play(cat, angry ? ANIM.ANGRY : ANIM.HURT);
    cat.hurtLeft = char.actLeft;
    say(cat, pick(angry ? ANGRY : OUCH), angry ? 2.5 : 1.5);
  }
  // 화났다: 때린 쪽 반대로 ANGER.flee 만큼 뛰어 달아날 자리 (곧게 갈 수 있는 곳)
  function fleeSpot(cat) {
    const { char } = cat;
    const away = Math.atan2(char.x - cat.from.x, char.z - cat.from.z);
    for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
      const p = { x: char.x + Math.sin(away + off) * ANGER.flee, z: char.z + Math.cos(away + off) * ANGER.flee };
      if (standable(p.x, p.z) && clearPath(char, p)) return p;
    }
    return null;
  }

  // 쳐다볼 사람 고르기: near 안에 새로 들어온 캐릭터 중 가장 가까운 사람
  function spot(cat) {
    let found = null, best = Infinity;
    for (const p of people) {
      const d = Math.hypot(p.x - cat.char.x, p.z - cat.char.z);
      if (d > LOOK.far) { cat.near.delete(p); continue; }
      if (d > LOOK.near || cat.near.has(p)) continue;
      cat.near.add(p);
      if (d < best) { best = d; found = p; }
    }
    return found;
  }

  // (x, z) 로 옮기면 다른 고양이·캐릭터와 너무 가까워지는가: 이미 붙어 있으면 더 다가가는 쪽만 막아, 떨어지는 걸음은 허락한다
  function bumps(cat, x, z) {
    const near = (ox, oz, min) => {
      const d = Math.hypot(x - ox, z - oz);
      return d < min && d < Math.hypot(cat.char.x - ox, cat.char.z - oz);
    };
    for (const o of cats) if (o !== cat && near(o.char.x, o.char.z, BUMP)) return true;
    for (const p of people) if (near(p.x, p.z, PERSON)) return true;
    return false;
  }
  // 그래도 겹쳐 있으면 서로 반씩 밀어 떼어 놓는다. 캐릭터와 겹쳤으면(다른 학생 화면에서는 고양이 자리가 달라 그 학생이 그냥 걸어 들어온다) 고양이가 비켜 선다
  function separate() {
    const shove = (c, dx, dz, push) => { const nx = c.x + dx * push, nz = c.z + dz * push; if (!isBlocked(nx, nz, 0.3)) c.setPose(nx, nz, c.targetRot); };
    for (let i = 0; i < cats.length; i++) for (let j = i + 1; j < cats.length; j++) {
      const a = cats[i].char, b = cats[j].char;
      let dx = b.x - a.x, dz = b.z - a.z;
      let d = Math.hypot(dx, dz);
      if (d >= BUMP) continue;
      if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
      shove(a, -dx / d, -dz / d, (BUMP - d) / 2);
      shove(b, dx / d, dz / d, (BUMP - d) / 2);
    }
    for (const { char: c } of cats) for (const p of people) {
      let dx = c.x - p.x, dz = c.z - p.z;
      let d = Math.hypot(dx, dz);
      if (d >= PERSON) continue;
      if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
      shove(c, dx / d, dz / d, PERSON - d);
    }
  }

  // 한 걸음: 가려는 쪽이 막혔으면 조금씩 더 크게 꺾어 비켜 간다. 다 막히면 false
  function stepToward(cat, gx, gz, dist) {
    const { char } = cat;
    const dir = Math.atan2(gx - char.x, gz - char.z);
    for (const turn of [0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5]) {
      const a = dir + turn;
      const nx = char.x + Math.sin(a) * dist, nz = char.z + Math.cos(a) * dist;
      if (bumps(cat, nx, nz) || isBlocked(nx, nz, 0.3)) continue;
      char.setPose(nx, nz, a);
      return true;
    }
    return false;
  }

  // 맡은 화면: 할 일을 정해 움직인다
  function think(cat, dt) {
    const { char } = cat;
    cat.rest = Math.max(0, cat.rest - dt);
    cat.sulk = Math.max(0, cat.sulk - dt);
    const who = spot(cat);
    if (who && cat.mode === 'idle' && cat.rest <= 0 && cat.sulk <= 0) { // 걷거나 일하는 중엔 하던 일에 집중한다: 쉬고 있을 때만 쳐다본다
      cat.resume = cat.mode;
      cat.mode = 'look';
      cat.look = who;
      cat.lookLeft = LOOK.secs;
      cat.giving = cat.giveCool <= 0 && Math.random() < GIVE.odds && env.sidOf?.(who); // 이번엔 바구니에서 몇 개 건넨다
      char.setAnim(ANIM.IDLE);
    }
    cat.giveCool -= dt;
    cat.chatCool -= dt;
    let headYaw = 0;
    if (cat.mode === 'hurt') {
      cat.hurtLeft -= dt;
      if (cat.hurtLeft <= 0) {
        if (cat.angry) { // 씩씩대며 달아난다 (하던 일은 그만두고, 떨어뜨린 재료는 나중에 줍는다)
          cat.angry = false;
          cat.sulk = ANGER.sulk;
          const p = fleeSpot(cat);
          cat.job = null;
          if (p) { cat.plan = { kind: 'flee', ...p, run: true }; cat.mode = 'walk'; cat.walkT = 0; cat.stuck = 0; } else endJob(cat);
        } else resume(cat);
      }
    } else if (cat.mode === 'look') {
      cat.lookLeft -= dt;
      const want = faceTo(cat.look.x - char.x, cat.look.z - char.z);
      char.targetRot = want; // 몸이 그쪽으로 천천히 돌아서고 (Character 가 부드럽게 돌림)
      headYaw = THREE.MathUtils.clamp(wrap(want - char.root.rotation.y), -HEAD_TURN, HEAD_TURN); // 몸이 덜 돈 만큼 고개를 먼저 돌린다
      if (cat.giving && LOOK.secs - cat.lookLeft >= GIVE.at) { // 건넨다: 서버가 바구니에서 꺼내 주면 손을 흔들며 말한다 (gaveIn · 바구니가 비었으면 아무 일 없음)
        cat.act('give', cat.giving);
        cat.giving = null;
        cat.giveCool = GIVE.cool;
      }
      if (cat.lookLeft <= 0 || !people.includes(cat.look)) {
        cat.look = null;
        cat.rest = LOOK.rest;
        resume(cat);
      }
    } else if (cat.mode === 'idle') {
      char.setAnim(ANIM.IDLE);
      cat.wait -= dt;
      if (cat.wait <= 0) {
        if (nextItem(cat)) endJob(cat); // 늦게 떨어진 내 재료부터 줍는다
        else if (cat.chatCool <= 0 && cat.sulk <= 0 && Math.random() < CHAT.odds && startChat(cat)) { /* 이야기하러 간다 */ } else {
          cat.plan = choosePlan(cat);
          if (cat.plan) { cat.mode = 'walk'; cat.walkT = 0; cat.stuck = 0; } else cat.wait = 2;
        }
      }
    } else if (cat.mode === 'walk') {
      const { plan } = cat;
      const d = Math.hypot(plan.x - char.x, plan.z - char.z);
      const step = (plan.run ? RUN : SPEED) * dt;
      cat.walkT += dt;
      if (d <= Math.max(step, 0.08)) {
        char.setPose(plan.x, plan.z, plan.fx !== undefined ? faceTo(plan.fx - plan.x, plan.fz - plan.z) : char.targetRot);
        if (plan.kind === 'flee') { say(cat, pick(SULK), 2.5); endJob(cat); }
        else if (plan.kind === 'walk') { if (Math.random() < 0.25) say(cat, pick(JOBS.walk.say), 3); endJob(cat); }
        else if (plan.kind === 'trip') { crossPortal(cat); endJob(cat); }
        else if (plan.kind === 'chat') { cat.mode = 'chat'; cat.chatT = 0; char.setAnim(ANIM.IDLE); }
        else startJob(cat);
      } else if (stepToward(cat, plan.x, plan.z, Math.min(step, d))) {
        cat.stuck = 0;
        char.setAnim(plan.run ? ANIM.RUN : ANIM.WALK);
      } else {
        char.setAnim(ANIM.IDLE);
        cat.stuck += dt;
      }
      if (cat.mode === 'walk' && (cat.stuck > STUCK || cat.walkT > WALK_MAX)) { // 막혔으면 그만두고 다른 일을 고른다 (주우러 가던 재료는 주운 셈)
        if (plan.kind === 'pick') cat.grab(plan.item);
        endJob(cat);
      }
    } else if (cat.mode === 'chat') {
      chat(cat, dt);
    } else if (cat.mode === 'work' && !chase(cat, dt)) {
      const { plan, job } = cat;
      const def = JOBS[job.kind];
      char.targetRot = faceTo(plan.fx - char.x, plan.fz - char.z);
      job.t += dt;
      const hitAt = def.hit && (typeof def.hit[0] === 'function' ? def.hit[0](cat) : def.hit[0]);
      if (def.hit && !job.hit && job.t >= hitAt) { job.hit = true; def.hit[1](cat, job.i); }
      if (job.hold > 0) job.hold -= dt; // 붙잡는 동작 (낚시 입질 기다리기 · 활 겨누기)
      if (job.hold <= 0 && (char.actLeft <= 0 || job.hold < 0)) {
        def.after?.(cat, job.i);
        job.i++;
        if (!startStep(cat)) endJob(cat);
      }
    }
    return headYaw;
  }

  // 따르는 화면: 맡은 화면이 보낸 자리로 부드럽게 따라가고, 같은 동작을 건다 (멀리 떨어졌으면 — 포탈을 건넜으면 — 바로 옮긴다)
  function follow(cat, dt) {
    const { char, net } = cat;
    if (!net) return 0;
    const dx = net.x - char.x, dz = net.z - char.z;
    const k = Math.hypot(dx, dz) > 6 ? 1 : Math.min(1, dt * 10);
    char.setPose(char.x + dx * k, char.z + dz * k, net.rot);
    if (k === 1) char.root.rotation.y = net.rot;
    if (net.seq !== cat.seq) { cat.seq = net.seq; char.setAnim(ANIM.IDLE); }
    char.setAnim(net.anim);
    char.setTool(net.tool);
    return net.head;
  }

  // people: 마을·들판에 보이는 캐릭터들 (Character: x, z 를 가진 것)
  function update(dt, list) {
    people = list;
    if (host) separate();
    for (const cat of cats) {
      const { char } = cat;
      const headYaw = host ? think(cat, dt) : follow(cat, dt);
      if (host) char.setTool(inField(char.x, char.z) ? TOOLS.indexOf(cat.def.weapon) : 0); // 마을에선 맨손, 들판에서만 직업 무기 (일할 때는 동작마다 생활 도구로 바꿔 쥔다)
      const g = env.field && inField(char.x, char.z) ? env.field : group; // 들판에 가 있으면 들판 그룹에 (마을 그룹과 함께 숨지 않게)
      if (char.root.parent !== g) g.add(char.root);
      // 화면 밖·먼 고양이는 몇 장면에 한 번만 자세를 계산한다 (그동안 흐른 시간을 모아서): 한 마리 0.3ms 라 다섯이면 크다. animEvery 는 main.js 가 정한다
      cat.lag = (cat.lag ?? 0) + dt;
      cat.tick = (cat.tick ?? cats.indexOf(cat)) + 1; // 처음 값을 고양이마다 달리해 같은 장면에 몰리지 않게
      if (cat.tick % (char.animEvery ?? 1)) continue;
      const step = Math.min(cat.lag, 0.25);
      cat.lag = 0;
      // 지난 장면에 더한 고개 돌림을 먼저 빼 둔다: 동작이 머리를 지금 값에서 목표로 서서히 옮기는 식이면, 빼지 않을 때 계속 쌓인다
      const head = char.villager.rig.head;
      head.rotation.y -= cat.headAdd ?? 0;
      char.update(step);
      updateCatBody(char.villager.rig, char.time);
      cat.headYaw = THREE.MathUtils.lerp(cat.headYaw ?? 0, headYaw, Math.min(1, step * 6));
      cat.headAdd = cat.headYaw;
      head.rotation.y += cat.headAdd;
    }
    // 맡은 화면: 모두에게 자리·동작을 보낸다 [x cm, z cm, 방향 0~255, 동작, 든 것, 동작 번호, 고개 ×100]
    syncT += dt;
    if (host && syncT >= SYNC_EVERY && env.send) {
      syncT %= SYNC_EVERY;
      env.send('catSync', cats.map(({ char, seq, headYaw }) => [toCm(char.x), toCm(char.z), angleToByte(char.targetRot), char.anim, char.tool, seq, Math.round((headYaw ?? 0) * 100)]));
    }
  }

  // 서버가 이 화면에 고양이를 맡김(true) · 거둠(false). 맡으면 지금 자리에서 쉬는 것부터 시작한다
  function setHost(on) {
    if (host === on) return;
    host = on;
    if (!on) return;
    for (const cat of cats) {
      if (cat.net) { cat.char.setPose(cat.net.x, cat.net.z, cat.net.rot); cat.char.root.rotation.y = cat.net.rot; }
      Object.assign(cat, { mode: 'idle', wait: 0.5 + Math.random() * 2, plan: null, job: null, look: null, talk: null, chasing: false, resume: null, hunts: inField(cat.char.x, cat.char.z) ? HUNTS - 1 : 0 });
      cat.near.clear();
    }
  }
  // 따르는 화면: 맡은 화면이 보낸 것 받기
  function syncIn(list) {
    if (!Array.isArray(list)) return;
    list.forEach((e, i) => {
      if (cats[i] && Array.isArray(e)) cats[i].net = { x: e[0] / 100, z: e[1] / 100, rot: byteToAngle(e[2]), anim: e[3], tool: e[4], seq: e[5], head: e[6] / 100 };
    });
  }
  const sayIn = ([i, text, secs]) => cats[i]?.char.say(text, secs);
  // 서버가 고양이 바구니에서 학생에게 줬다 (catGive): 맡은 화면이 손 흔들기·말을 걸면 모두에게 전해진다
  function gaveIn([i]) {
    const cat = cats[i];
    if (!cat || !host) return;
    play(cat, ANIM.WAVE);
    say(cat, pick(GIVE_SAY), 2.5);
  }

  // 학생이 가까이 와서 G 로 인사했다 (서버 catGreet → 맡은 화면): 하던 것을 잠깐 멈추고 돌아보며 손을 흔든다 (삐쳐 있으면 흥)
  function greetIn([i, sid]) {
    const cat = cats[i];
    const who = env.charOf?.(sid);
    if (!cat || !host || !who) return;
    if (cat.mode === 'hurt' || cat.sulk > 0 || cat.plan?.kind === 'flee') { say(cat, pick(SULK), 2); return; }
    if (cat.mode !== 'look') cat.resume = cat.mode; // 인사 뒤 하던 일로 (resume)
    cat.mode = 'look';
    cat.look = who;
    cat.lookLeft = LOOK.secs;
    cat.giving = null;
    cat.chasing = false;
    quitChat(cat);
    cat.near.add(who); // 인사했으니 곧바로 또 쳐다보지는 않는다
    play(cat, ANIM.WAVE);
    say(cat, pick(GREET_SAY), 2.5);
  }
  // 이 자리에서 reach(m) 안의 가장 가까운 고양이 번호 (보이는 맵에 있는 것만 · 없으면 -1)
  function nearCat(x, z, reach) {
    let best = -1, bd = reach;
    cats.forEach(({ char }, i) => {
      const d = Math.hypot(char.x - x, char.z - z);
      if (d < bd && char.root.parent?.visible) { bd = d; best = i; }
    });
    return best;
  }

  return { group, cats, update, bonk, setHost, syncIn, sayIn, gaveIn, greetIn, nearCat };
}
