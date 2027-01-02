// 고양이 NPC: 마을과 들판을 돌아다니며 생활하는 앞치마 입은 고양이들 (시안: cat.html · 목록: shared/cats.js)
// · 광장을 중심으로 넓게(ROAM) 돌아다니며, 가까운 나무를 도끼로 찍고 · 바위를 곡괭이로 캐고 · 과일나무를 흔들고 ·
//   꽃을 따거나 물을 주고 · 강가에서 낚시를 하고 · 잠자리채로 곤충을 잡는다. 그 사이사이 잠깐 쉬거나 산책한다
// · 마을에서는 맨손으로 다니고, 가끔 포탈로 들판에 가면 직업 무기(shared/cats.js weapon)를 꺼내 들고 입구 쪽 낮은 레벨 몬스터를 사냥하고 돌아온다
// · 하는 일은 실제로 일어난다 (server/cats.js): 나무가 찍혀 쓰러지고 · 바위가 깨지고 · 과일이 떨어지고 · 곤충이 잡히고 · 몬스터 체력이 깎인다.
//   떨어진 재료는 그 고양이만 주울 수 있고(Drop.o = 'cat:번호'), 고양이가 걸어가 하나씩 주워 바구니에 담는다
// · 모두의 화면에서 같게: 서버가 정한 학생 한 명의 화면(맡은 화면, setHost)만 고양이의 할 일을 정해 움직이고,
//   0.1초마다 자리·동작을 보낸다(catSync). 다른 화면은 받은 대로 따라 그린다 (syncIn)
// · 가까이 캐릭터(나·다른 학생)가 새로 다가오면 하던 걸 잠깐 멈추고 돌아보며 손 흔들어 인사한다 · H 로 말을 걸면 이야기가 끝날 때까지 그 자리에서 기다린다 (greetIn · 대화창은 talk.js, 들려주는 이야기는 ME_TALKS)
// · 잠자리채로 머리를 맞으면 움찔 아파하고('아야냥!'), 짧은 시간에 자꾸 맞으면 발을 동동 구르며 화낸 뒤 때린 쪽 반대로 달아난다 (main.js checkNetBonks → bonk)
// · 산책하거나 먼 일거리로 갈 때 가끔 신나게 뛰어간다
// · 쉬다가 가끔 가까이에서 쉬고 있는 다른 고양이와 만나 마주 서서 이야기한다: 한 마리가 손짓하며 말하면(TALK) 다른 한 마리는 끄덕이며 듣고(NOD),
//   번갈아 몇 마디 주고받은 뒤 함께 웃거나 손을 흔들고 헤어진다
// · 고양이마다 성격(shared/cats.js mood · 아래 MOODS)이 달라 말투(인사·아야·혼잣말·이야깃거리)와 행동(걷는 빠르기·뛰는 횟수·쉬는 시간·
//   수다·사냥 나가는 횟수·화내는 정도·달아나는 거리·선물 인심·쉬다가 하는 몸짓)이 다르다
// · 고양이끼리, 고양이와 캐릭터는 서로 몸을 뚫고 지나가지 않는다 (비켜 가고, 겹치면 밀려난다)
// · 눈이 쌓인 날(env.snowy)은 광장·건물 근처에서 눈을 모아 다져 눈사람을 세우고(서버가 진짜 눈사람을 세운다, server/snow.js catSnowman),
//   이야기하러 만난 두 마리가 자주 눈싸움을 한다: 떨어져 마주 서서 번갈아 눈덩이를 던지고, 맞으면 움찔 (눈덩이는 catThrow 로 모두의 화면에)
import * as THREE from 'three';
import { Character } from './character.js';
import { PRESETS } from './villager/villager.js';
import { buildCatHead, catFurSteps, buildCatBody, updateCatBody, shortenBody, CAT_COATS } from './villager/animal-head.js';
import { buildApron, CAT_APRON } from './villager/cat-apron.js';
import {
  PLAZA, PORTALS, ANIM, PLAYER_RADIUS, WORLD, TREES_DOWN, ROCKS_GONE, FLOWERS_GONE, RIVER_HALF_WIDTH, BRIDGE, FIELD_MOBS, FIELD_BOSS, FIELD_DG_GATE, TOOLS, PLOTS,
  riverCenterZ, waterNear, inField, isBlocked, toCm, angleToByte, byteToAngle,
} from '../../shared/world.js';
import { PLAY_PORTAL } from '../../shared/race.js';
import { RUSH_PORTAL } from '../../shared/rush.js';
import { CATS, CAT_POSTS, PLAZA_CATS, catLevel, catWeapon } from '../../shared/cats.js';
import { roomAt, inRooms, VISITS, visitOf } from '../../shared/house.js';
import { lyingSpot } from '../../shared/snow.js';
import { toon } from './materials.js';

export { CATS };

const BODY = { torso: 0.8, arm: 0.75, leg: 0.6 }; // cat-sketch.js 와 같은 몸 비율
const HEAD = { sink: -0.005, lite: true }; // lite: 마을용 가벼운 머리 (animal-head.js)
const SPEED = 1.5; // 걷는 빠르기 (m/s): 학생보다 느긋하게
const RUN = 3.6; // 뛰는 빠르기 (m/s)
const RUN_ODDS = { walk: 0.35, far: 0.25, farFrom: 8 }; // 산책을 뛰어갈 확률 · farFrom(m) 넘게 먼 일거리로 뛰어갈 확률
const ANGER = { hits: 3, window: 8, flee: 6, sulk: 10 }; // window 초 안에 hits 번 맞으면 화냄 · 화나면 flee(m) 달아나고 sulk 초 동안 아무도 안 쳐다봄
const OUCH = ['아야냥!', '아얏!', '아파냥…'];
const ANGRY = ['그만 때려냥!', '화났다냥!'];
const SULK = ['흥!', '칫, 나쁜 녀석이다냥', '저리 가라냥'];
const ROAM = 60; // 마을: 광장 가운데에서 이만큼(m) 안을 돌아다닌다
const FIELD_ROAM = 40; // 들판: 마을로 가는 포탈에서 이만큼(m) 안 (입구 쪽 풀밭)
const REACH = 25; // 한 번에 이만큼(m) 안의 일거리·산책 자리까지 간다
const CENTER = 2.6; // 광장 가운데 꾸밈 자리 (들어가지 않는다)
const LOOK = { near: 2.4, far: 3.4, secs: 3, rest: 4 };
const GIVE = { odds: 0.35, cool: 90, at: 1.5 }; // 쳐다보다가 바구니에서 몇 개 줄 확률 · 준 뒤 이만큼(초)은 안 줌 · 쳐다본 지 이만큼(초)에 건넨다
const GREET_SAY = ['안녕냥!', '반갑다냥~', '오늘도 좋은 하루냥!', '냥냥, 안녕!', '어서 와라냥'];
const GIVE_SAY = ['이거 줄게냥!', '선물이다냥', '많이 모았으니 나눠 줄게냥', '받아라냥~']; // near 안에 새로 들어오면 secs 초 쳐다봄 · far 밖으로 나가야 다시 쳐다봄 · 쳐다본 뒤 rest 초는 쉼
export const CAT_RADIUS = 0.42; // 캐릭터와 부딪히는 고양이 몸 반지름 (큰 머리 폭에 맞춤): 학생은 이만큼 + 학생 반지름 안으로 못 들어온다
const BUMP = 0.95; // 고양이끼리 이보다 가까이 붙지 않는다 (m): 큰 머리(반지름 약 0.44m) 둘이 맞닿지 않는 거리
const PERSON = CAT_RADIUS + PLAYER_RADIUS; // 고양이와 캐릭터가 이보다 가까이 붙지 않는다
const STUCK = 1.5; // 막혀서 이만큼(초) 못 가면 다른 곳을 고른다
const WALK_MAX = 25; // 이만큼(초) 걸어도 못 닿으면 그만둔다
const HEAD_TURN = 0.7; // 쳐다볼 때 몸보다 고개를 더 돌리는 최대 각도
const [GATE_V, GATE_F] = PORTALS; // 마을 → 들판 포탈 · 들판 → 마을 포탈
const AVOID = [...PORTALS, PLAY_PORTAL, RUSH_PORTAL, FIELD_DG_GATE].map((p) => ({ x: p.x, z: p.z, r: 2.4 })) // 포탈 둘레는 가지 않는다
  .concat({ x: FIELD_BOSS.x, z: FIELD_BOSS.z, r: FIELD_BOSS.arena }); // 필드보스 싸움터
const PICK_GAP = 0.42; // 재료를 주울 때 재료에서 이만큼 떨어져 선다 (줍는 손이 닿는 거리)
const GRAB_AT = 0.5; // 줍기 동작(POCKET 1.7초)에서 손이 땅에 닿는 순간 (초)
const SYNC_EVERY = 0.1; // 맡은 화면이 자리·동작을 보내는 간격 (초)
const HUNTS = 3; // 들판에 가면 이만큼 사냥하고 돌아온다
const TRIP_ODDS = 0.12; // 쉬다가 들판으로 사냥하러 갈 확률 (마을에서 한 번 할 일을 고를 때마다)
const BUG_HIT = 0.45;
// 고양이끼리 이야기: 쉴 때 할 일 대신 이야기할 확률 · 이만큼(m) 안의 쉬는 고양이와 · 마주 설 사이(m) · 한 마디 길이(초) · 끝인사 길이(초) · 이야기한 뒤 이만큼(초)은 안 함 · 상대가 이만큼(초) 안에 안 오면 그만
const CHAT = { odds: 0.3, near: 14, gap: 1.35, line: [2.6, 3.4], bye: 1.8, cool: [40, 80], wait: 12 };
// 여럿이 모여 이야기: 둘레에 쉬는 고양이가 더 있으면 이 확률로 몇 마리 더 불러 둥글게 선다 · 먼저 말 건 고양이 빼고 최대 more 마리 · 둘레에 설 때 이웃끼리 사이(m)
const GROUP = { odds: 0.45, more: 4, space: 1.15 };
// 날씨 반응 (env.weather(): shared/weather.js 의 id): 날씨가 바뀌면 고양이마다 조금씩 늦게 한마디·몸짓(start, move)
// 쉬다가 하는 혼잣말·이야기거리도 그 날씨 것을 자주 꺼낸다 (odds)
const WX = { odds: 0.5, delay: [0.5, 5] };
const WEATHER_SAY = {
  rain: {
    move: ANIM.SURPRISE,
    start: ['앗, 비다냥!', '털 젖는다냥!', '빗방울이 코에 떨어졌다냥', '우산 없냥?'],
    mutter: ['비 오는 날은 낮잠이 최고다냥', '발바닥이 축축하다냥…', '빗소리 듣기 좋다냥', '물웅덩이는 피해 가야지냥', '털 말리고 싶다냥'],
    talks: [
      { lines: ['비가 그치질 않는다냥', '물고기들은 좋아하겠다냥', '그럼 비 그치면 낚시 가자냥!'], end: ANIM.CHEER },
      { lines: ['털이 다 젖었다냥…', '나도 꼬리가 무거워졌다냥', '처마 밑으로 가자냥'], end: ANIM.WAVE },
      { lines: ['비 그치면 무지개 뜰까냥?', '뜨면 같이 보자냥', '무지개 끝에 생선이 있으면 좋겠다냥'], end: ANIM.CHEER },
    ],
  },
  snow: {
    move: ANIM.JUMP,
    start: ['눈이다냥!!', '하얀 게 내린다냥!', '발 시려도 좋다냥!', '눈사람 만들자냥!'],
    mutter: ['발이 시리다냥', '눈 밟는 소리 좋다냥, 뽀득뽀득', '코끝이 차갑다냥', '털이 하얘졌다냥', '눈 맛은 아무 맛도 안 난다냥'],
    talks: [
      { lines: ['눈 쌓이면 뭐 할 거냥?', '당연히 눈사람이다냥!', '나는 눈싸움할 거다냥'], end: ANIM.CHEER },
      { lines: ['발자국 남기는 거 재밌다냥', '내 발자국은 꽃 모양이다냥', '우리 발자국 다 꽃이다냥!'], end: ANIM.CHEER },
      { lines: ['추워서 털을 부풀렸다냥', '동글동글해졌다냥', '눈덩이랑 헷갈리겠다냥'], end: ANIM.WAVE },
    ],
  },
  petals: {
    move: ANIM.CHEER,
    start: ['벚꽃잎이다냥!', '꽃비가 내린다냥~', '와아, 분홍분홍하다냥', '꽃잎 잡아야지냥!'],
    mutter: ['꽃잎 하나 잡았다냥!', '코에 꽃잎 붙었다냥', '봄 냄새가 난다냥', '꽃잎 위에서 뒹굴고 싶다냥'],
    talks: [
      { lines: ['떨어지는 꽃잎 잡으면 소원이 이뤄진대냥', '진짜냥? 나 벌써 세 개 잡았다냥', '무슨 소원 빌었냥?', '생선 세 마리다냥'], end: ANIM.CHEER },
      { lines: ['꽃잎이 바닥에 쌓였다냥', '분홍 이불 같다냥', '여기서 낮잠 자자냥~'], end: ANIM.WAVE },
      { lines: ['벚꽃 구경하기 딱 좋다냥', '도시락 싸 올 걸 그랬다냥', '다음엔 꼭 소풍 오자냥!'], end: ANIM.CHEER },
    ],
  },
  leaves: {
    move: ANIM.WAVE,
    start: ['낙엽이다냥', '단풍이 예쁘다냥', '바스락바스락 소리 난다냥!', '가을이다냥~'],
    mutter: ['낙엽 밟는 소리 좋다냥', '빨간 잎이 제일 예쁘다냥', '낙엽 더미에 뛰어들고 싶다냥', '바람이 선선하다냥'],
    talks: [
      { lines: ['낙엽 더미에 뛰어들어 봤냥?', '방금 했다냥! 바스락거렸다냥', '나도 해 볼래냥!'], end: ANIM.CHEER },
      { lines: ['단풍잎이 내 털 색이랑 똑같다냥', '정말이다냥, 숨으면 못 찾겠다냥', '숨바꼭질하자냥!'], end: ANIM.CHEER },
      { lines: ['가을엔 왜 이렇게 배가 고프냥?', '겨울 준비하는 거다냥', '그럼 많이 먹어도 되겠다냥'], end: ANIM.CHEER },
    ],
  },
};
// 셋 넘게 모였을 때 자주 꺼내는 이야기 (줄마다 둘러선 고양이가 돌아가며 말한다)
const GROUP_TALKS = [
  { lines: ['다 모였냥? 회의 시작하자냥!', '오늘 안건은 뭐냥?', '저녁 메뉴다냥!', '생선!', '생선!!', '만장일치다냥'], end: ANIM.CHEER },
  { lines: ['우리 다 같이 사진 찍자냥', '나 털 정리 좀 하고냥', '나는 왼쪽 얼굴이 더 예쁘다냥', '자, 치즈~냥!'], end: ANIM.CHEER },
  { lines: ['오늘 제일 많이 모은 고양이는 누구냥?', '나는 나무 열 그루 찍었다냥', '나는 꽃 스무 송이다냥', '다들 대단하다냥!'], end: ANIM.CHEER },
  { lines: ['무서운 이야기 해 줄까냥?', '싫다냥… 아니 해 줘냥', '어느 밤, 생선 가게 불이 꺼졌는데…', '꺄악!', '…그게 끝이다냥'], end: ANIM.CHEER },
  { lines: ['우리 마을 노래 부르자냥', '냥냥냥~', '냐아앙~', '음정이 하나도 안 맞는다냥', '그래도 신난다냥!'], end: ANIM.CHEER },
  { lines: ['요즘 학생들이 뭘 짓는지 아냥?', '다리를 놓는다더라냥', '강 건너 놀러 가기 쉬워지겠다냥', '다 같이 건너 보자냥!'], end: ANIM.WAVE },
  { lines: ['하암… 다들 졸리지 않냥?', '조금…', '나도…', '그럼 여기서 다 같이 식빵 굽자냥'], end: ANIM.WAVE },
  { lines: ['수수께끼! 발은 넷인데 늘 누워 있는 건?', '음… 의자냥?', '침대다냥!', '정답은 나다냥', '에이~'], end: ANIM.CHEER },
];
// 주고받는 말 (앞에서부터 번갈아: 먼저 말 건 고양이 → 상대 → …) · end: 끝에 둘이 함께 하는 동작
const TALKS = [
  { lines: ['오늘 뭐 했냥?', '나무 엄청 많이 찍었다냥!', '우와, 힘세다냥~'], end: ANIM.CHEER },
  { lines: ['날씨 좋다냥', '낮잠 자기 딱 좋다냥', '하암… 벌써 졸리다냥'], end: ANIM.WAVE },
  { lines: ['강에 큰 물고기 봤냥?', '봤다냥! 내 꼬리만 하더라냥', '내일 같이 잡으러 가자냥!', '좋다냥!'], end: ANIM.CHEER },
  { lines: ['들판 몬스터 무섭지 않냥?', '하나도 안 무섭다냥', '역시 멋지다냥'], end: ANIM.CHEER },
  { lines: ['저 학생들 참 부지런하다냥', '마을이 점점 예뻐진다냥', '우리도 힘내자냥!'], end: ANIM.CHEER },
  { lines: ['꽃 냄새 맡아 봤냥?', '응, 달콤하다냥~', '바구니 가득 모아야지냥'], end: ANIM.WAVE },
  { lines: ['배고프다냥…', '복숭아 하나 줄까냥?', '고맙다냥!'], end: ANIM.CHEER },
  { lines: ['쉿, 비밀 하나 알려 줄까냥?', '뭔데냥? 궁금하다냥!', '…까먹었다냥', '에이~ 뭐야냥!'], end: ANIM.CHEER },
  // 일 이야기
  { lines: ['곡괭이질 하다가 반짝이는 돌 봤다냥', '진짜냥? 어디서냥?', '비밀이다냥~'], end: ANIM.CHEER },
  { lines: ['도끼가 무거워서 팔이 아프다냥', '나도냥… 주물러 줄까냥?', '고맙다냥, 친구야'], end: ANIM.WAVE },
  { lines: ['나비 잡으려다 놓쳤다냥', '나비는 살금살금 다가가야 한다냥', '다음엔 꼭 잡을 거다냥!'], end: ANIM.CHEER },
  { lines: ['낚싯대를 던지면 마음이 편해진다냥', '물고기가 안 물어도냥?', '그래도 좋다냥~', '역시 어른스럽다냥'], end: ANIM.WAVE },
  { lines: ['꽃에 물 줬더니 더 예뻐졌다냥', '꽃도 목이 마른가 보다냥', '내일도 줘야겠다냥'], end: ANIM.WAVE },
  { lines: ['바구니가 벌써 꽉 찼다냥!', '학생들한테 나눠 주면 어떠냥?', '좋은 생각이다냥'], end: ANIM.CHEER },
  { lines: ['복숭아나무 흔들었더니 머리에 떨어졌다냥', '아이고, 괜찮냥?', '혹 났다냥… 그래도 맛있었다냥'], end: ANIM.CHEER },
  // 들판·사냥 이야기
  { lines: ['들판에 통통한 몬스터 봤냥?', '봤다냥! 생각보다 빨랐다냥', '다음엔 같이 가자냥'], end: ANIM.CHEER },
  { lines: ['내 활 솜씨 어떠냥?', '백발백중이더라냥!', '헤헤, 연습 많이 했다냥'], end: ANIM.CHEER },
  { lines: ['지팡이로 마법 쓰면 수염이 찌릿하다냥', '정말냥? 신기하다냥!', '그래서 수염이 꼬불꼬불하다냥'], end: ANIM.CHEER },
  { lines: ['들판은 넓어서 길을 잃을 뻔했다냥', '포탈 쪽만 보고 오면 된다냥', '다음엔 꼭 기억할게냥'], end: ANIM.WAVE },
  // 학생·마을 이야기
  { lines: ['아까 학생이 나한테 인사했다냥!', '부럽다냥, 나도 인사받고 싶다냥', '분명 곧 올 거다냥'], end: ANIM.WAVE },
  { lines: ['누가 잠자리채로 내 머리 때렸다냥', '저런, 많이 아팠냥?', '조금… 그래도 이제 괜찮다냥'], end: ANIM.WAVE },
  { lines: ['광장에 새 건물이 생기려나 보다냥', '학생들이 재료 모으는 거 봤다냥', '우리도 도와주자냥!'], end: ANIM.CHEER },
  { lines: ['이 마을 학생들은 다 착하다냥', '맞다냥, 인사도 잘한다냥', '이 마을이 제일 좋다냥'], end: ANIM.CHEER },
  // 날씨·하루 이야기
  { lines: ['비 오면 털이 젖어서 싫다냥', '나는 빗소리가 좋다냥', '그럼 처마 밑에서 같이 듣자냥'], end: ANIM.WAVE },
  { lines: ['밤하늘 별 봤냥?', '봤다냥, 생선 모양 별도 있었다냥', '그건 네 눈에만 그렇게 보인 거다냥'], end: ANIM.CHEER },
  { lines: ['아침 햇살이 따뜻하다냥', '식빵 굽기 딱 좋은 날씨다냥', '같이 식빵 굽자냥~'], end: ANIM.WAVE },
  { lines: ['눈 오면 발이 시리다냥', '털 신발 하나 만들어 줄까냥?', '정말? 고맙다냥!'], end: ANIM.CHEER },
  // 먹을 것·장난
  { lines: ['오늘 저녁은 뭐 먹을까냥?', '당연히 생선이다냥!', '어제도 생선이었다냥…', '그래도 생선이다냥!'], end: ANIM.CHEER },
  { lines: ['내 꼬리 멋있지냥?', '음… 내 꼬리가 더 멋있다냥', '흥, 둘 다 멋있다고 하자냥'], end: ANIM.CHEER },
  { lines: ['끝말잇기 하자냥! 고양이!', '이… 이슬!', '슬리퍼!', '퍼… 퍼… 졌다냥!'], end: ANIM.CHEER },
  { lines: ['나 어제 꿈에서 큰 생선 먹었다냥', '얼마나 컸냥?', '마을만큼 컸다냥!', '거짓말이다냥~'], end: ANIM.CHEER },
  { lines: ['하암… 낮잠 자고 싶다냥', '일 다 하고 같이 자자냥', '약속이다냥!'], end: ANIM.WAVE },
  { lines: ['털 빗질 했냥? 반짝반짝하다냥', '오늘 아침에 했다냥!', '나도 빗질하러 가야겠다냥'], end: ANIM.WAVE },
  { lines: ['우리 언제부터 친구였냥?', '기억 안 날 만큼 오래됐다냥', '앞으로도 계속 친구다냥!'], end: ANIM.CHEER },
];
// 대화창에서 '이야기 나누기'를 고르면 고양이가 들려주는 이야기 (한 줄씩 차례로 · 성격 혼잣말이 앞에 붙기도 한다)
const ME_TALKS = [
  ['오늘 뭐 하고 놀았냥?', '나는 나무를 잔뜩 찍었다냥!', '너도 힘내라냥~'],
  ['그거 아냥? 강에는 큰 물고기가 산다냥', '낚싯대를 던지고 기다리면 된다냥', '조용히 기다리는 게 비결이다냥'],
  ['작업장 작업대에서 도구를 만들 수 있다냥', '도끼랑 곡괭이부터 만들어 봐라냥!'],
  ['들판에는 몬스터가 많다냥', '처음엔 포탈 가까운 데서 사냥하라냥', '조심해서 다녀와라냥'],
  ['꽃은 맨손으로도 딸 수 있다냥', '예쁜 꽃 모아서 집 꾸며 봐라냥'],
  ['나는 이 마을이 제일 좋다냥', '학생들이 있어서 늘 즐겁다냥', '자주 놀러 와라냥~'],
  ['배고프다냥…', '복숭아나무를 흔들면 복숭아가 떨어진다냥', '하나만 나눠 줄래냥? 헤헤'],
  ['잠자리채로 곤충을 잡아 봤냥?', '나비는 살금살금 다가가야 한다냥'],
  ['내 바구니 봤냥? 오늘 많이 모았다냥', '다음에 만나면 하나 줄지도 모른다냥'],
  ['밤하늘 별 본 적 있냥?', '생선 모양 별을 찾으면 행운이 온다냥', '같이 찾아보자냥!'],
];
const AWAKE = 120000; // 퀘스트를 받으러 온 학생이 깨운 고양이는 이만큼(ms) 안 잔다
const HOLD = 8000; // 말을 건 학생이 이만큼(ms) 소식이 없으면 놓아준다 (화면은 4초마다 알린다, main.js)
// 무기마다 사냥 동작 차례 · 몬스터에게서 이만큼(m) 떨어져 친다 · 맞는 순간(초)
export const HUNT = {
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
  post: { steps: [], say: ['자, 오늘도 열심히 하자냥', '어서 오세요냥~', '준비 다 됐다냥'] }, // 맡은 건물에서 일하기 (steps 는 startJob 이 postSteps 로 · 끝나면 다시 · shift 초 지나면 볼일 보러)
  putter: { steps: [], say: ['어디 보자냥…', '정리 좀 해야지냥', '흠흠~', '이건 여기 두고…'] }, // 일하다 자리 둘레 서성이기 (steps 는 startJob 이 putterSteps 로: 건물마다 정리하는 몸짓)
  visit: { steps: [[ANIM.IDLE, 2, 4], ANIM.WAVE, [ANIM.IDLE, 3, 6], [ANIM.NOD, 1.5, 2.4]], say: ['놀러 왔다냥~', '구경 좀 할게냥', '잘 지내냥?', '여기 좋다냥'] }, // 다른 건물 구경
  // 눈사람: 쪼그려 눈을 모으고 · 톡톡 다지고 · 다 세우면(서버가 발 앞에 눈사람을 세운다) 만세
  snowman: { steps: [ANIM.GATHER, ANIM.FILL, ANIM.GATHER, ANIM.FILL, ANIM.CHEER], say: ['눈사람 만들자냥!', '눈을 꼭꼭 뭉쳐야 한다냥'],
    hit: [0.1, (cat, i) => { if (i === 4) cat.act('snowman', [toCm(cat.plan.fx), toCm(cat.plan.fz)]); }] },
  trip: { steps: [] }, // 포탈까지 걸어가 건너편으로
  // 마을 창고에 바구니 것(가끔 돈도)을 넣고 간다: 서버가 뚜껑을 열게 모두에게 알린다 (server/store.js catStash)
  stash: { steps: [[ANIM.IDLE, 0.4, 0.8], ANIM.GATHER, ANIM.GATHER, [ANIM.NOD, 0.8, 1.2]], say: ['창고에 넣어 둘게냥', '모아 둔 거 맡기러 왔다냥', '나중에 다들 쓰라냥~'],
    after: (cat, i) => { if (i === 1) { cat.act('stash'); cat.stashAt = performance.now(); } } },
};
const TOWN_KINDS = ['chop', 'mine', 'shake', 'gather', 'water', 'fish', 'bug', 'walk', 'walk', 'bridge', 'stash'];
const BRIDGE_XS = [BRIDGE.x, ...PLOTS.filter((p) => p.id.startsWith('bridge')).map((p) => p.x)]; // 가운데 다리 + 동·서 다리 터 (다 지어야 건넌다)
const FIELD_KINDS = ['hunt', 'hunt', 'hunt', 'bug', 'gather', 'walk'];
const SNOW_KINDS = ['snowman', 'snowman', 'snowman']; // 눈 쌓인 날 마을에서 더하는 일거리
// 눈싸움: 이만큼(m) 떨어져 마주 서서 rounds 번 주고받는다 · 손을 놓는 때(NET_THROW hitAt 0.46 × 1초) · 날아가는 시간 · 한 번 사이(초)
const FIGHT = { odds: 0.7, gap: 4.5, rounds: [4, 7], release: 0.46, fly: 0.55, turn: 1.9 };
const FIGHT_START = ['눈싸움하자냥!', '받아라냥, 눈 폭탄이다냥!', '이번엔 안 진다냥!'];
const FIGHT_HIT = ['앗 차가워냥!', '으악, 맞았다냥!', '히잉, 눈 들어갔다냥', '어림없다냥!'];
const FIGHT_END = ['하하, 재밌었다냥!', '무승부다냥~', '다음엔 내가 이긴다냥!'];

// 성격: 행동 배수와 말투. 없는 값은 보통(BASE_MOOD)
// speed: 걷기·뛰기 빠르기 배수 · run: 뛰어갈 확률 배수 · rest: 일 사이 쉬는 시간 배수 · chat: 이야기하러 갈 확률 배수 · trip: 들판 사냥 나갈 확률 배수
// talky: 일하며 혼잣말할 확률 배수 · anger: 몇 대 맞으면 화내나 · sulk: 삐치는 시간 배수 · flee: 화나서 달아나는 거리 배수(0 이면 그 자리에서 버틴다)
// look: 사람을 쳐다보는 시간 배수 · give: 선물 줄 확률 배수 · fidget: 쉬다가 몸짓·혼잣말할 확률 · moves: 그 몸짓들
// greet·ouch·angry·sulk·gift·mutter: 그 성격의 말 · talks: 먼저 말을 걸 때 꺼내는 이야깃거리 (모두 하는 TALKS 에 더해 자주 고른다)
const BASE_MOOD = { speed: 1, run: 1, rest: 1, chat: 1, trip: 1, talky: 1, anger: ANGER.hits, sulk: 1, flee: 1, look: 1, give: 1, fidget: 0.15, moves: [ANIM.WAVE],
  greet: GREET_SAY, ouch: OUCH, angry: ANGRY, sulky: SULK, gift: GIVE_SAY, mutter: ['냥~', '흠냐흠냐'], talks: [] };
const MOODS = {
  lively: { // 치즈: 활발 · 자주 뛰고 깡충깡충, 쉬는 틈이 짧다
    speed: 1.15, run: 2.2, rest: 0.6, chat: 1.3, talky: 1.5, fidget: 0.35, moves: [ANIM.JUMP, ANIM.CHEER, ANIM.JUMP],
    greet: ['안녕안녕냥!!', '와아, 친구다냥!', '오늘도 신난다냥!'], ouch: ['아얏! 그래도 괜찮다냥!', '으앗!'], sulky: ['에잇, 다시 놀자냥!'],
    gift: ['이거 받아라냥! 신난다냥!', '선물이다냥~!!'], mutter: ['뛰고 싶다냥!', '오늘 뭐 하고 놀까냥?', '야호냥!', '심심할 틈이 없다냥!'],
    talks: [
      { lines: ['우리 달리기 시합하자냥!', '좋아, 지는 쪽이 생선 사기다냥!', '준비, 출발이다냥~!'], end: ANIM.JUMP },
      { lines: ['오늘 나무 열 그루 찍을 거다냥!', '열 그루냥? 대단하다냥', '아니다, 스무 그루다냥!'], end: ANIM.CHEER },
    ],
  },
  lazy: { // 고등어: 느긋 · 천천히 걷고 오래 쉬고, 화도 잘 안 내고 멀리 안 달아난다
    speed: 0.75, run: 0.2, rest: 2.2, chat: 0.7, trip: 0.5, talky: 0.7, anger: 4, flee: 0.5, look: 1.4, fidget: 0.3, moves: [ANIM.NOD],
    greet: ['하암… 안녕냥', '어서 와라냥… 느긋하게…', '반갑다냥… 졸리다냥'], ouch: ['아야… 귀찮다냥', '으음…?'], angry: ['으으… 이제 좀 그만…냥'],
    sulky: ['낮잠 방해하지 마라냥…', '흥… 졸리다냥'], gift: ['이거… 무거워서 주는 거다냥', '가져가라냥… 하암'],
    mutter: ['하암…', '조금만 쉬었다 하자냥', '물고기는 기다리면 온다냥', '낮잠 자고 싶다냥…'],
    talks: [
      { lines: ['하암… 오늘은 아무것도 안 하고 싶다냥', '또 그 소리냥?', '내일부터 열심히 할 거다냥…'], end: ANIM.WAVE },
      { lines: ['낚시의 비결 알려 줄까냥?', '뭔데냥?', '그냥… 기다리는 거다냥… 하암'], end: ANIM.NOD },
    ],
  },
  prim: { // 샴: 새침 · 잘 삐치고(두 대에 화남) 오래 삐치며, 남을 오래 쳐다보지 않는다
    anger: 2, sulk: 1.8, look: 0.6, give: 0.6, chat: 0.8, fidget: 0.2, moves: [ANIM.WAVE],
    greet: ['흥, 반갑긴 하다냥', '어머, 왔냥?', '인사는 받아 줄게냥'], ouch: ['어머! 무례하다냥!', '내 털 망가진다냥!'], angry: ['정말 못 참겠다냥!', '감히 내 머리를!'],
    sulky: ['흥! 말 걸지 마라냥', '칫, 다시는 안 놀아 준다냥', '흥이다냥!'], gift: ['특별히 주는 거다냥', '고마운 줄 알라냥~'],
    mutter: ['오늘도 털이 완벽하다냥', '흥, 꽃은 내가 더 예쁘다냥', '우아하게 걸어야지냥'],
    talks: [
      { lines: ['내 털 오늘 특히 윤기 나지 않냥?', '응… 반짝반짝하다냥', '당연하다냥. 흥~'], end: ANIM.WAVE },
      { lines: ['마법은 우아하게 써야 하는 거다냥', '나는 그냥 휘두르는데냥?', '그러니까 털이 엉망이다냥'], end: ANIM.WAVE },
    ],
  },
  shy: { // 러블: 수줍음 · 말수가 적고 이야기하러 잘 안 가며, 놀라면 멀리 달아난다
    chat: 0.5, talky: 0.4, look: 0.7, flee: 1.6, give: 0.8, fidget: 0.15, moves: [ANIM.NOD],
    greet: ['아, 안녕…냥', '…반가워냥', '저, 저기… 안녕냥'], ouch: ['히익!', '아, 아파냥…'], angry: ['그, 그만해 줘냥…'],
    sulky: ['…', '무, 무서워냥…', '저리 가 줘냥…'], gift: ['이, 이거… 받아 줄래냥?', '…선물이다냥'],
    mutter: ['…', '사람 많은 데는 떨린다냥', '조용한 데가 좋다냥…'],
    talks: [
      { lines: ['저, 저기…', '응? 왜냥?', '…아, 아무것도 아니다냥', '부끄러워하지 마라냥~'], end: ANIM.NOD },
      { lines: ['나… 반짝이는 돌 모으는 거 좋아해냥', '오, 나도 보여 줘냥!', '…다음에 보여 줄게냥'], end: ANIM.WAVE },
    ],
  },
  prank: { // 턱시도: 장난꾸러기 · 뛰어다니고 공중제비를 돌며, 맞아도 웃어넘긴다
    run: 2, rest: 0.8, chat: 1.3, anger: 4, sulk: 0.5, look: 1.3, fidget: 0.3, moves: [ANIM.FLIP, ANIM.JUMP],
    greet: ['헤헤, 나 찾았냥?', '깜짝이야! …는 장난이다냥', '안녕~ 메롱냥!'], ouch: ['헤헤, 하나도 안 아프다냥!', '놓쳤다냥~ 아니 맞았냥?'],
    angry: ['이제 나도 장난 안 친다냥!'], sulky: ['칫, 재미없다냥', '두고 보자냥~'], gift: ['짜잔! 깜짝 선물이다냥', '이거 진짜다냥, 장난 아니다냥!'],
    mutter: ['오늘은 누구한테 장난칠까냥?', '살금살금…', '헤헤헤냥'],
    talks: [
      { lines: ['방금 네 꼬리에 나뭇잎 붙여 놨다냥', '뭐?! 언제냥!', '헤헤, 거짓말이다냥~'], end: ANIM.FLIP },
      { lines: ['저기 봐라냥, 큰 생선이다냥!', '어디냥? 어디!', '속았다냥~', '너어~!'], end: ANIM.CHEER },
    ],
  },
  kind: { // 랙돌: 다정 · 선물을 잘 주고, 화를 거의 안 내며, 사람을 오래 반겨 준다
    speed: 0.9, give: 2.2, anger: 5, sulk: 0.5, flee: 0.6, look: 1.5, chat: 1.2, fidget: 0.2, moves: [ANIM.WAVE],
    greet: ['어서 와라냥, 반갑다냥', '오늘 하루는 어땠냥?', '보고 싶었다냥~'], ouch: ['아야… 괜찮다냥', '살살 해 줘냥'], angry: ['그러면 아프다냥…'],
    sulky: ['조금만 쉬고 올게냥…'], gift: ['너 주려고 모았다냥', '힘내라고 주는 선물이다냥', '받아 줘서 고맙다냥'],
    mutter: ['꽃들아, 잘 자라라냥', '모두 행복했으면 좋겠다냥', '오늘도 고마운 하루다냥'],
    talks: [
      { lines: ['요즘 힘든 일 없냥?', '조금 피곤하다냥…', '그럼 이거 먹고 힘내라냥', '고맙다냥!'], end: ANIM.CHEER },
      { lines: ['네가 있어서 마을이 즐겁다냥', '갑자기 왜 그러냥, 부끄럽다냥', '진짜다냥'], end: ANIM.WAVE },
    ],
  },
  foodie: { // 브숏: 먹보 · 통통해서 느리고 잘 안 뛰며, 과일나무 흔들기를 좋아하고 늘 먹을 생각
    speed: 0.85, run: 0.5, rest: 1.3, fidget: 0.25, moves: [ANIM.CHEER],
    greet: ['안녕냥! 혹시 간식 있냥?', '반갑다냥~ 배고프다냥', '어서 와라냥, 생선 냄새 난다냥?'], ouch: ['아야! 먹던 거 떨어뜨렸다냥!', '으앗, 배 꺼진다냥!'],
    sulky: ['배고파서 화난 거다냥…', '흥, 간식 주면 용서해 준다냥'], gift: ['아껴 먹으려던 건데… 줄게냥', '맛있는 거다냥, 같이 먹자냥'],
    mutter: ['꼬르륵…', '복숭아 먹고 싶다냥', '생선구이… 냠냠', '배고프다냥~'],
    talks: [
      { lines: ['생선, 복숭아, 사과… 다 먹고 싶다냥', '방금 밥 먹지 않았냥?', '그건 아침이었다냥!'], end: ANIM.CHEER },
      { lines: ['간식 숨겨 둔 데 알려 줄까냥?', '어디냥?!', '…내 배 속이다냥'], end: ANIM.CHEER },
    ],
  },
  diligent: { // 아숏: 부지런 · 쉬지 않고 일하며, 수다는 짧게
    speed: 1.1, rest: 0.35, chat: 0.6, talky: 1.2, fidget: 0.08, moves: [ANIM.NOD],
    greet: ['안녕냥! 일하는 중이다냥', '반갑다냥, 너도 열심히 하냥?', '좋은 아침… 아니 좋은 하루다냥!'], ouch: ['아얏, 일하는 중이다냥!', '앗, 방해하지 마라냥'],
    sulky: ['일이나 마저 해야겠다냥', '흥, 바쁘다냥'], gift: ['열심히 모은 거다냥, 써라냥', '일한 보람이 있다냥!'],
    mutter: ['다음은 저 나무다냥', '할 일이 많다냥!', '조금만 더 하자냥', '영차, 영차!'],
    talks: [
      { lines: ['오늘 할 일 목록 다 끝냈냥?', '아직 반밖에 못 했다냥', '서두르자냥, 해 지기 전에!'], end: ANIM.NOD },
      { lines: ['쉬는 것도 일이라던데냥', '정말냥? 그럼 오 초만 쉬겠다냥', '…벌써 다 쉬었다냥!'], end: ANIM.CHEER },
    ],
  },
  brave: { // 아비: 용감 · 들판 사냥을 자주 나가고 잘 뛰며, 화나도 달아나지 않고 버틴다
    speed: 1.1, run: 1.8, trip: 2.5, flee: 0, anger: 3, fidget: 0.2, moves: [ANIM.CHEER],
    greet: ['안녕냥! 오늘도 사냥 간다냥', '반갑다냥, 같이 모험 갈래냥?', '어서 와라냥!'], ouch: ['이 정도는 끄떡없다냥!', '흥, 안 아프다냥!'],
    angry: ['한 판 붙자는 거냥!'], sulky: ['다음엔 안 봐준다냥', '흥, 나는 안 도망간다냥'], gift: ['사냥해서 모은 거다냥!', '용사의 선물이다냥'],
    mutter: ['몬스터 어디 없냥?', '오늘은 더 멀리 가 볼까냥', '활 시위 점검 끝이다냥'],
    talks: [
      { lines: ['들판 보스한테 도전해 볼 거다냥!', '위험하다냥, 혼자 가지 마라냥', '그럼 같이 가자냥!'], end: ANIM.CHEER },
      { lines: ['나는 하나도 안 무섭다냥', '천둥 쳐도냥?', '……그건 조금 무섭다냥'], end: ANIM.CHEER },
    ],
  },
  chatty: { // 노르: 수다쟁이 · 이야기하러 자주 가고 혼잣말도 많으며, 사람을 오래 쳐다본다
    chat: 2.2, talky: 1.8, look: 1.4, fidget: 0.3, moves: [ANIM.TALK],
    greet: ['안녕냥! 내 이야기 좀 들어 볼래냥?', '반갑다냥! 오늘 무슨 일 있었냥?', '어서 와라냥~ 할 말 많다냥!'], ouch: ['아야! 이건 꼭 이야기해야겠다냥!', '앗, 깜짝이야냥!'],
    sulky: ['흥, 이 일은 모두에게 말할 거다냥'], gift: ['이거 어디서 났는지 알아냥? 긴 이야기다냥…', '선물이다냥! 그런데 그거 아냥…'],
    mutter: ['그거 아냥? 숲에는 오래된 나무가 많다냥', '누구랑 이야기하고 싶다냥', '오늘 들은 이야기가 있는데냥…'],
    talks: [
      { lines: ['그거 아냥? 고양이는 하루에 열여섯 시간 잔다냥', '정말냥? 그래서 졸렸구나냥', '그리고 또 있다냥, 우리 수염은…', '아, 알았다냥~ 그만!'], end: ANIM.CHEER },
      { lines: ['숲속 큰 나무에 얽힌 옛날이야기 들어 볼래냥?', '좋다냥!', '옛날 옛적에 고양이 한 마리가…', '그게 너잖냥!'], end: ANIM.CHEER },
    ],
  },
  calm: { // 페르: 점잖음 · 뛰지 않고 천천히 걸으며, 화를 거의 안 내고, 예의 바르게 고개를 끄덕인다
    speed: 0.8, run: 0.1, rest: 1.6, trip: 0.6, anger: 5, sulk: 0.6, flee: 0.5, look: 1.2, fidget: 0.2, moves: [ANIM.NOD],
    greet: ['안녕하시냥. 좋은 날이다냥', '어서 오시라냥', '오늘도 평안하시냥?'], ouch: ['아야… 그러면 못쓴다냥', '어머나, 놀랐다냥'], angry: ['이제 그만하시라냥'],
    sulky: ['잠시 혼자 있겠다냥', '마음을 가라앉히는 중이다냥'], gift: ['작은 성의다냥, 받으시라냥', '곱게 모아 둔 거다냥'],
    mutter: ['천천히 해도 괜찮다냥', '털은 매일 빗어야 한다냥', '햇볕이 참 따뜻하다냥', '차 한 잔 하고 싶다냥'],
    talks: [
      { lines: ['서두르지 않아도 꽃은 핀다냥', '그래도 나는 급하다냥!', '그러다 넘어진다냥, 천천히 가라냥'], end: ANIM.NOD },
      { lines: ['털 빗는 데 한 시간 걸렸다냥', '한 시간이나냥?!', '긴 털은 정성이 필요하다냥', '대단하다냥…'], end: ANIM.NOD },
    ],
  },
  sturdy: { // 메인쿤: 듬직 · 덩치는 크지만 순하고, 맞아도 끄떡없이 버티며, 힘쓰는 일을 맡아 한다
    speed: 0.95, run: 0.6, rest: 0.8, anger: 6, sulk: 0.4, flee: 0, look: 1.3, give: 1.4, fidget: 0.2, moves: [ANIM.CHEER, ANIM.NOD],
    greet: ['어이, 반갑다냥!', '왔냥? 든든하게 지켜 줄게냥', '하하, 안녕이다냥!'], ouch: ['하하, 간지럽다냥', '응? 뭐가 닿았냥?'], angry: ['허허, 그만하라냥'],
    sulky: ['괜찮다냥, 잠깐 쉬고 올게냥'], gift: ['많이 모았으니 나눠 준다냥', '힘쓰고 얻은 거다냥, 가져가라냥'],
    mutter: ['무거운 건 내가 든다냥', '영차! 이 정도는 가볍다냥', '밥을 든든히 먹어야 한다냥', '다들 잘 있나 둘러봐야겠다냥'],
    talks: [
      { lines: ['무거운 거 있으면 나한테 말하라냥', '저 큰 바위도 되냥?', '하하, 한 손이면 된다냥!', '우와, 듬직하다냥'], end: ANIM.CHEER },
      { lines: ['너는 왜 그렇게 크냥?', '밥을 잘 먹어서 그렇다냥', '나도 많이 먹는데냥…', '그럼 곧 클 거다냥, 하하'], end: ANIM.NOD },
    ],
  },
  cozy: { // 스핑: 추위쟁이 · 털이 없어 늘 춥고, 햇볕·따뜻한 곳을 찾아 오래 쉬며, 들판에는 잘 안 나간다
    speed: 0.95, rest: 1.5, trip: 0.5, chat: 1.2, look: 1.2, fidget: 0.3, moves: [ANIM.NOD, ANIM.WAVE],
    greet: ['안녕냥… 오늘 좀 춥지 않냥?', '어서 와라냥, 옆에 있으면 따뜻하다냥', '반갑다냥! 햇볕 쬐러 왔냥?'], ouch: ['아얏! 맨살이라 더 아프다냥!', '으으, 따갑다냥'], angry: ['털도 없는데 너무하다냥!'],
    sulky: ['이불 속에 들어가고 싶다냥…', '흥, 따뜻한 데로 갈 거다냥'], gift: ['따뜻한 마음을 담았다냥', '이거 주니까 목도리 하나만… 농담이다냥'],
    mutter: ['에취! 춥다냥…', '햇볕 드는 자리가 최고다냥', '목도리가 있으면 좋겠다냥', '따끈한 우유 마시고 싶다냥'],
    talks: [
      { lines: ['너는 털이 있어서 좋겠다냥', '여름엔 덥다냥!', '그럼 여름에만 바꾸자냥', '하하, 그게 되냥?'], end: ANIM.WAVE },
      { lines: ['오늘 바람이 차다냥…', '내 옆에 붙어 있어라냥', '오, 따뜻하다냥~', '너 손이 얼음이다냥!'], end: ANIM.NOD },
    ],
  },
  sporty: { // 벵갈: 운동꾼 · 늘 뛰어다니고 쉬는 틈이 짧으며, 물놀이와 사냥을 좋아한다
    speed: 1.2, run: 2.5, rest: 0.5, trip: 1.6, talky: 1.2, anger: 4, fidget: 0.35, moves: [ANIM.JUMP, ANIM.FLIP],
    greet: ['안녕냥! 같이 한 바퀴 뛸래냥?', '반갑다냥! 몸은 풀었냥?', '오, 왔냥! 준비 운동 하자냥'], ouch: ['앗! 좋은 반사 신경 훈련이다냥', '으앗, 방심했다냥!'],
    sulky: ['흥, 한 바퀴 뛰고 올 거다냥'], gift: ['운동하다 주운 거다냥!', '이거 받고 같이 뛰자냥'],
    mutter: ['하나 둘, 하나 둘!', '강에 뛰어들고 싶다냥', '오늘은 열 바퀴다냥!', '몸이 근질근질하다냥'],
    talks: [
      { lines: ['나는 물이 하나도 안 무섭다냥', '고양이가 물을 좋아한다고냥?!', '수영이 얼마나 재밌는데냥!', '나는 사양하겠다냥…'], end: ANIM.JUMP },
      { lines: ['광장 열 바퀴 같이 돌자냥', '여, 열 바퀴냥?', '싫으면 스무 바퀴다냥!', '열 바퀴 하겠다냥!'], end: ANIM.FLIP },
    ],
  },
  cuddly: { // 스코: 애교쟁이 · 사람을 오래 반기고 선물도 잘 주며, 혼나면 금방 풀린다
    speed: 0.9, run: 0.6, give: 1.8, look: 1.6, chat: 1.4, anger: 4, sulk: 0.4, flee: 0.6, fidget: 0.35, moves: [ANIM.WAVE, ANIM.CHEER],
    greet: ['왔냥~? 기다렸다냥!', '안녕냥! 쓰다듬어 줄 거냥?', '헤헤, 반갑다냥~'], ouch: ['히잉, 아프다냥…', '너무하다냥~'], angry: ['이제 안 놀아 줄 거다냥! …조금만!'],
    sulky: ['히잉… 쓰다듬어 주면 풀린다냥', '삐졌다냥… 진짜다냥'], gift: ['좋아하니까 주는 거다냥~', '헤헤, 받아 줘라냥'],
    mutter: ['누가 쓰다듬어 줬으면 좋겠다냥', '골골골…', '오늘도 다들 보고 싶다냥', '헤헤, 기분 좋다냥'],
    talks: [
      { lines: ['나 오늘 귀엽지 않냥?', '너는 매일 귀엽다냥', '헤헤, 한 번 더 말해 줘라냥', '귀엽다냥, 귀엽다냥!'], end: ANIM.CHEER },
      { lines: ['같이 꽃 보러 갈래냥?', '좋다냥, 지금 가자냥', '와아, 손잡고 가자냥~'], end: ANIM.WAVE },
    ],
  },
  mystic: { // 나비: 신비 · 말수가 적고 알쏭달쏭한 말을 하며, 살금살금 다니고 좀처럼 놀라지 않는다
    speed: 0.9, run: 0.5, chat: 0.7, talky: 0.8, anger: 4, flee: 0.7, look: 1.5, fidget: 0.2, moves: [ANIM.NOD],
    greet: ['…올 줄 알았다냥', '별이 네가 온다고 알려 줬다냥', '후후, 안녕이다냥'], ouch: ['…그것도 알고 있었다냥', '앗… 이건 몰랐다냥'], angry: ['검은 고양이를 화나게 하면 안 된다냥…'],
    sulky: ['그림자 속으로 사라질 거다냥', '후후… 두고 보라냥'], gift: ['행운이 깃든 물건이다냥', '오늘 네게 필요한 거다냥, 후후'],
    mutter: ['오늘 밤은 달이 밝겠다냥', '후후후…', '바람이 비밀을 속삭인다냥', '검은 고양이는 행운이다냥'],
    talks: [
      { lines: ['네 내일이 보인다냥…', '저, 정말냥? 뭐가 보이냥?', '…아침밥을 먹는다냥', '그건 나도 안다냥!'], end: ANIM.NOD },
      { lines: ['어젯밤 지붕 위에서 별을 셌다냥', '몇 개였냥?', '세다가 잠들었다냥', '후후, 나도 그런다냥'], end: ANIM.WAVE },
    ],
  },
  curious: { // 먼치킨: 호기심쟁이 · 다리는 짧아도 종종걸음으로 바삐 다니고, 뭐든 들여다보며 묻는다
    speed: 1.1, run: 1.6, rest: 0.7, chat: 1.5, talky: 1.5, look: 1.6, fidget: 0.3, moves: [ANIM.JUMP, ANIM.NOD],
    greet: ['안녕냥! 그건 뭐냥? 뭐 들고 있냥?', '어디 갔다 왔냥? 궁금하다냥!', '반갑다냥! 오늘 뭐 했냥?'], ouch: ['아얏! 방금 그건 뭐였냥?', '으앗! 왜 때리냥?'],
    sulky: ['흥… 그래도 궁금하긴 하다냥', '이유를 말해 줄 때까지 삐질 거다냥'], gift: ['이게 뭔지 모르겠는데 주겠다냥', '반짝여서 주웠다냥, 가져라냥'],
    mutter: ['저건 뭐냥?', '바위 속에는 뭐가 들었을까냥', '왜 하늘은 파랗냥?', '다리가 짧아도 빠르다냥!'],
    talks: [
      { lines: ['왜 물고기는 물에 사냥?', '음… 헤엄을 잘 쳐서냥?', '그럼 헤엄 잘 치면 나도 물에 사냥?', '그, 그건 모르겠다냥'], end: ANIM.NOD },
      { lines: ['저 높은 데 뭐가 있는지 봐 줘라냥', '직접 뛰어 보면 되잖냥', '다리가 짧아서 안 닿는다냥!', '하하, 업어 줄게냥'], end: ANIM.JUMP },
    ],
  },
  proud: { // 사바: 자신만만 · 높이 뛰기와 달리기가 자랑이고, 사냥을 자주 나가며, 맞으면 금방 발끈한다
    speed: 1.15, run: 1.8, trip: 2, anger: 2, sulk: 1.2, flee: 0.4, give: 0.8, fidget: 0.3, moves: [ANIM.JUMP, ANIM.CHEER],
    greet: ['왔냥? 내 높이 뛰기 볼래냥?', '안녕냥. 마을에서 제일 빠른 고양이다냥', '흠, 반갑다냥!'], ouch: ['감히 나를 건드렸냥!', '흥, 스친 것뿐이다냥'], angry: ['사바나의 고양이를 얕보지 마라냥!'],
    sulky: ['흥, 나는 원래 혼자가 편하다냥', '다음엔 안 봐준다냥'], gift: ['내가 잡은 거다냥, 대단하지냥?', '특별히 나눠 주는 거다냥'],
    mutter: ['내 다리가 제일 길다냥', '저 나무쯤은 한 번에 뛴다냥', '오늘 사냥감은 어디 있냥', '흠, 역시 나다냥'],
    talks: [
      { lines: ['나는 지붕까지 한 번에 뛴다냥', '거짓말 마라냥', '보여 줄까냥? …오늘은 다리가 좀 그렇다냥', '하하, 그럴 줄 알았다냥'], end: ANIM.JUMP },
      { lines: ['마을에서 누가 제일 빠르냥?', '음… 너냥?', '정답이다냥! 흠흠'], end: ANIM.CHEER },
    ],
  },
  newsy: { // 코숏: 동네 소식통 · 마을 게시판을 지키며 누가 뭘 했는지 다 알고, 여기저기 다니며 소식을 전한다
    speed: 1.05, run: 1.2, chat: 1.6, talky: 1.6, look: 1.3, fidget: 0.25, moves: [ANIM.NOD, ANIM.TALK],
    greet: ['안녕냥! 오늘 소식 들었냥?', '마침 잘 왔다냥, 새 소식이 있다냥!', '반갑다냥! 게시판 봤냥?'], ouch: ['아얏! 이건 소식감이다냥!', '으앗, 게시판에 붙일 거다냥!'],
    sulky: ['흥, 이제 소식 안 알려 줄 거다냥', '…그래도 궁금하면 물어보라냥'], gift: ['길에서 주운 거다냥, 소식은 공짜다냥', '오늘의 행운 선물이다냥!'],
    mutter: ['오늘은 누가 집을 넓혔을까냥', '게시판에 붙일 게 많다냥', '이 동네는 내가 제일 잘 안다냥', '어제 부두에 큰 물고기가 잡혔다냥'],
    talks: [
      { lines: ['그거 알았냥? 꽃집에 새 화분이 들어왔다냥', '정말냥? 보러 가야겠다냥', '먼저 가면 제일 예쁜 걸 고른다냥!'], end: ANIM.NOD },
      { lines: ['어젯밤 광장에 누가 다녀갔다냥', '누구냥?', '…그건 비밀이다냥, 히히'], end: ANIM.TALK },
    ],
  },
};
// 머리 위에 광장 새(구구·짹짹이·깍깍이)가 내려앉았을 때 성격마다 (main.js 가 새 앉을 자리로 고양이 머리를 내준다)
// say: 하는 말 · anim: 몸짓 · shoo: 그 몸짓에 새가 놀라 날아감 · still: 새가 앉아 있는 동안 걷지 않고 가만히 서 있음
// 아무 몸짓 없이(anim 없음) 하던 일을 하면 새는 머리에 탄 채 따라다닌다
const BIRD_REACT = {
  lively: { say: ['우와, 새다냥! 같이 놀자냥!', '머리 위에 친구가 왔다냥!!'], anim: ANIM.JUMP, shoo: true }, // 치즈: 신나서 깡충 → 새가 놀라 날아감
  lazy: { say: ['하암… 모자가 생겼다냥', '…무거워도 그냥 둔다냥… 귀찮다냥'] }, // 고등어: 본 척도 안 하고 하던 대로 (태우고 다님)
  prim: { say: ['어머! 내 털에 뭐 하는 거냥!', '감히 내 머리에 앉다니냥!'], anim: ANIM.ANGRY, shoo: true }, // 샴: 털 망가진다고 화냄
  shy: { say: ['히익… 움, 움직이면 안 되냥…', '…새, 새가 앉았다냥…'], anim: ANIM.SURPRISE, still: true }, // 러블: 흠칫하고 얼어붙음
  prank: { say: ['헤헤, 놀랐지냥?', '깜짝 공중제비다냥~'], anim: ANIM.FLIP, shoo: true }, // 턱시도: 일부러 공중제비로 놀래 줌
  kind: { say: ['쉬었다 가라냥', '편히 앉아 있어라냥~'], still: true }, // 랙돌: 새가 쉬게 가만히 서 줌
  foodie: { say: ['새… 맛있겠다냥…? 농담이다냥!', '혹시 간식 물고 왔냥?'], anim: ANIM.JUMP, shoo: true }, // 브숏: 군침 흘리며 폴짝 → 새가 기겁
  diligent: { say: ['바쁘다냥, 앉아 있어도 된다냥', '같이 일하러 가자냥!'] }, // 아숏: 신경 안 쓰고 하던 일 (태우고 다님)
  brave: { say: ['사냥감이다냥!', '내 머리 위를 노리다니냥!'], anim: ANIM.CHEER, shoo: true }, // 아비: 사냥 본능에 두 팔 번쩍
  chatty: { say: ['안녕 새야! 그거 아냥? 비둘기는…', '오, 손님이다냥! 내 이야기 들어 볼래냥?'], anim: ANIM.TALK }, // 노르: 새한테 수다 (새는 그냥 앉아 있음)
  calm: { say: ['어서 오시라냥, 편히 쉬다 가라냥', '귀한 손님이 오셨다냥'], still: true }, // 페르: 점잖게 가만히 서 줌
  sturdy: { say: ['하하, 내 머리가 넓긴 하다냥', '꽉 잡아라냥, 일하러 간다냥'] }, // 메인쿤: 아랑곳 않고 하던 일 (태우고 다님)
  cozy: { say: ['오, 따뜻한 깃털 모자다냥…', '가지 마라냥, 머리가 따뜻하다냥'], still: true }, // 스핑: 따뜻해서 가만히 있음
  sporty: { say: ['새도 같이 뛸래냥?', '좋아, 머리 위 균형 잡기 훈련이다냥!'], anim: ANIM.JUMP, shoo: true }, // 벵갈: 폴짝 뛰어 새가 날아감
  cuddly: { say: ['헤헤, 간지럽다냥~', '새 친구다냥! 같이 있자냥'], still: true }, // 스코: 좋아서 가만히 있음
  mystic: { say: ['…올 줄 알았다냥', '후후, 무슨 소식을 가져왔냥?'] }, // 나비: 놀라지 않고 하던 대로 (태우고 다님)
  curious: { say: ['머리 위에 뭐냥? 뭐가 앉았냥?', '새냥? 보고 싶은데 안 보인다냥!'], anim: ANIM.SURPRISE, shoo: true }, // 먼치킨: 보려고 두리번거리다 새가 날아감
  proud: { say: ['흠, 새도 내가 멋진 걸 안다냥', '내 머리가 마음에 들었냥? 당연하다냥'], still: true }, // 사바: 으쓱하며 가만히 서 있음
  newsy: { say: ['오, 새 소식을 물고 왔냥?', '머리 위에 소식통이 하나 더 생겼다냥!'], anim: ANIM.TALK }, // 코숏: 새한테 소식을 묻는다 (새는 그냥 앉아 있음)
};
const BIRD_DELAY = 0.8; // 새가 앉은 뒤 이만큼(초) 지나 알아챈다 (앉는 모습이 먼저 보이게)
const BIRD_STILL = 10; // still 인 고양이가 새 때문에 서 있는 가장 긴 시간 (초, 새 쪽 GUGU_SIT 은 3~6초)
// 이 동작 중인 고양이 머리에는 새가 앉지 않고, 앉아 있던 새도 날아간다 (동작은 모든 화면이 맡은 화면 것을 따르므로 새도 같이 날아간다)
const BIRD_SHOO = new Set([ANIM.RUN, ANIM.JUMP, ANIM.FLIP, ANIM.ANGRY, ANIM.HURT, ANIM.CHEER]);
const moodOf = (def) => ({ ...BASE_MOOD, ...MOODS[def.mood], bird: BIRD_REACT[def.mood] ?? BIRD_REACT.lazy });

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const faceTo = (dx, dz) => Math.atan2(dx, dz); // 캐릭터 방향 (setPose 의 rot)
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// 주민 몸으로 고양이를 만든다: 머리·몸 다듬기와 앞치마는 원래 크기·자리에서 재야 하므로, 잠깐 떼어 내 만든 뒤 다시 붙인다
// 고양이 한 마리의 그림(얼굴·앞치마·옷감·털 무늬 …)을 한 장에 모으고 UV 를 옮겨, 같은 재질을 쓰게 한다.
// 그림마다 재질이 따로라 toon() 이 부품을 합치지 못해 한 마리 그리기가 20번 안팎이었다 (그림 하나에 한 번씩)
// 되풀이되는 무늬(UV 가 0~1 밖)·투명·색을 곱한 재질·꼭짓점 색(긴 털 볼털의 밝은 털끝)·범프가 있는 재질은 그대로 둔다
const ATLAS_W = 2048, ATLAS_PAD = 4;
// 실제 그림 크기 배율: 2048 그대로면 고양이 한 마리에 GPU 메모리 약 10MB (10마리 100MB, 전체 텍스처의 4분의 3). 늘 몇 m 떨어져 보여 절반이면 충분하다
const ATLAS_SCALE = 0.5;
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
  cv.width = ATLAS_W * ATLAS_SCALE;
  cv.height = H * ATLAS_SCALE; // H 는 4의 배수라 나누어떨어진다
  const g = cv.getContext('2d');
  g.scale(ATLAS_SCALE, ATLAS_SCALE); // 자리는 원래 크기로 잡고 줄여 그린다: UV 는 비율이라 그대로 맞는다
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

// 고양이 뼈대 (몸은 makeCatSteps 가 만든다) · 곡면 칸 수: 학생보다 한 단계 낮게 (늘 몇 m 떨어져 보이고 10마리가 함께 보인다. 0.5 → 0.35 → 0.28)
const catChar = (def) => new Character(def.name, 0, {}, { deferToon: true, seg: 0.28, lazy: true, farLod: true });
// def.dress: 앞치마 대신 입힐 것 (용병 mercs.js)
export function makeCat(def) { const it = makeCatSteps(def); for (;;) { const r = it.next(); if (r.done) return r.value; } }
// 조각내어 만들기 (next() 한 번에 한 조각, 마지막에 고양이를 돌려준다): 용병은 노는 중에 만들어서, 한꺼번에 만들면 사냥터에 들어설 때 학생 기기가 1초 넘게 멈췄다
// c: 미리 만들어 둔 뼈대 (catChar). 마을 고양이는 뼈대만 먼저 세워 두고 몸은 나중에 이어서 만든다 (createCatNpcs late)
export function* makeCatSteps(def, c = catChar(def)) {
  const v = c.villager;
  const holder = v.root.parent;
  const s = v.root.scale.x * (def.size ?? 1); // 메인쿤처럼 덩치 큰 고양이
  holder.remove(v.root);
  v.root.scale.setScalar(1);
  v.root.updateMatrixWorld(true);
  yield* v.setSteps({ ...PRESETS.boy, hair: 'none', skin: CAT_COATS[def.coat].fur, outfit: 'base' });
  yield;
  yield* catFurSteps(v.rig, def.coat);
  yield;
  buildCatHead(v.rig, def.coat, HEAD);
  yield;
  buildCatBody(v.rig, def.coat);
  yield;
  shortenBody(v.rig, { ...BODY, ...CAT_COATS[def.coat].short }); // short: 먼치킨은 다리 짧게, 사바나는 길게
  if (def.dress) def.dress(v.rig); else buildApron(v.rig, CAT_APRON[def.coat]);
  yield;
  v.root.scale.setScalar(s);
  holder.add(v.root);
  atlasParts(v.root, [v.rig.rightSocket, v.rig.leftSocket]);
  yield;
  yield* c.toonSteps();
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
// 가게 문 앞(바깥·안): 지나가는 건 되지만 멈춰 서지는 않는다 (학생이 드나드는 길을 막지 않게)
const DOOR_CLEAR = 1.8;
const DOORS = Object.values(VISITS).flatMap((v) => [v.out, v.in]);
const atDoor = (x, z) => DOORS.some(([dx, dz]) => Math.hypot(x - dx, z - dz) < DOOR_CLEAR);
const restOk = (x, z) => standable(x, z) && !atDoor(x, z); // 멈춰 서 있을 자리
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

// ── 건물 담당 (shared/cats.js home · CAT_POSTS) ──
// 맡은 건물이 서 있으면 그 자리(post)에서 shift 초 일하고, 볼일 보러 errand 초 나갔다 온다 (생활 일·사냥·다른 건물 구경)
// 광장을 돌아다니는 고양이가 PLAZA_CATS 를 넘으면 맡은 건물이 있는 고양이는 일찍 일하러 가고, 없는 고양이는 가까운 문(napDoor)으로 들어가 낮잠(NAP)
const POST = { shift: [70, 150], errand: [40, 90], visit: 0.3, near: 1.0, nap: [25, 50], runFrom: 25 };
// 일하다가 가끔 자리 둘레를 서성인다 (선반 정리·물건 만지기): 동작 하나 끝날 때마다 odds 확률 · 서성일 거리 (m)
// 계산대·창구 뒤(via) 자리는 좁아서 옆으로 side m 만 비켜 섰다 돌아온다
const PUTTER = { odds: 0.18, near: 1.4, far: 3.2, side: 0.6 };
// 낮잠 자리: 아무 맵도 아닌 곳 (집 안 줄보다 북쪽, 미용실·옷가게·집 방·대결장 밖). 모든 화면이 자리만 보고 숨긴다
const NAP = { x: -60, z: -325 };
const LATE_MS = { rush: 8, spare: 12, calm: 3 }; // 나중에 만드는 몸: 한 장면에 쓸 시간 (ms) · 보여야 할 고양이가 있을 때 · 들어오기 전(이름 고르는 화면) · 평소
const napping = (x, z) => inRooms(x, z) && !roomAt(x, z);
const POST_SAY = {
  go: ['일하러 가야지냥', '가게 문 열 시간이다냥', '손님 기다리겠다냥!'],
  leave: ['잠깐 볼일 보고 올게냥', '금방 다녀오겠다냥', '쉬는 시간이다냥~'],
  nap: ['하암… 집에 가서 낮잠 자야지냥', '졸려서 들어간다냥', '이따 보자냥~'],
  wake: ['잘 잤다냥!', '기지개 쭉~ 냥', '다시 나왔다냥'],
  serve: ['어서 와라냥! 무엇을 도와줄까냥?', '반갑다냥, 필요한 거 있냥?', '어서 오세요냥~'],
};
const POST_MOVES = [[ANIM.IDLE, 3, 7], [ANIM.IDLE, 2, 5], [ANIM.NOD, 1.5, 2.4], [ANIM.IDLE, 3, 6], [ANIM.TALK, 1.5, 2.5]]; // 맡은 일이 없는 건물
// 건물마다 하는 일 (client/src/villager/work-actions.js): 번호만 적으면 되풀이 동작을 WORK_HOLD 초 · [번호, 짧게, 길게] 로 시간을 따로 · 한 번 하는 동작(물 주기)은 [번호]
// 일 사이사이에 POST_REST 로 잠깐 쉰다 (가만히 서기 · 끄덕) · 의자에 앉는 건물(상점·마을회관)은 앉은 채로 하는 일만 (SIT 은 그냥 앉아 쉬기)
const WORK_HOLD = [5, 10];
const POST_WORK = {
  shop: [ANIM.SIT_COUNT, ANIM.SIT_COUNT, ANIM.SIT_WRITE, ANIM.SIT], // 동전 세기 · 장부 쓰기
  townhall: [ANIM.SIT_STAMP, ANIM.SIT_STAMP, ANIM.SIT_WRITE, ANIM.SIT], // 도장 찍기 · 서류 쓰기
  smithy: [ANIM.WORK_HAMMER, ANIM.WORK_HAMMER, ANIM.WORK_SAW, ANIM.WORK_GRIND], // 작업장: 망치질 · 톱질 · 날 갈기
  workshop: [ANIM.WORK_PLANE, ANIM.WORK_PLANE, ANIM.WORK_SAW, ANIM.WORK_HAMMER], // 가구 공방: 대패질 · 톱질 · 망치질
  forge: [ANIM.WORK_BELLOWS, ANIM.WORK_HAMMER, ANIM.WORK_HAMMER, ANIM.WORK_GRIND], // 제련소: 풀무질 · 망치질 · 숫돌 갈기
  pharmacy: [ANIM.WORK_PESTLE, ANIM.WORK_PESTLE, ANIM.WORK_SHAKE, ANIM.WORK_WRITE], // 약국: 약 빻기 · 물약 흔들기 · 처방 적기
  seed: [[ANIM.WATER], [ANIM.WATER], ANIM.WORK_ARRANGE, ANIM.WORK_ARRANGE], // 꽃집: 물 주기 · 꽃다발 다듬기
  board: [ANIM.WORK_PIN, ANIM.WORK_READ, ANIM.WORK_READ], // 게시판: 쪽지 붙이기 · 소식 읽기
  museum: [ANIM.WORK_INSPECT, ANIM.WORK_INSPECT, ANIM.WORK_DUST, ANIM.WORK_READ], // 박물관: 돋보기로 살피기 · 먼지 털기 · 기록 읽기
  orchard: [ANIM.WORK_WEIGH, ANIM.WORK_WEIGH, ANIM.WORK_WRITE], // 과수원 관리소: 과일 저울에 달기 · 장부 쓰기
  ranch: [ANIM.WORK_FEED, ANIM.WORK_FEED, ANIM.WORK_WRITE], // 사육장 관리소: 먹이 뿌리기 · 장부 쓰기
  dock: [ANIM.WORK_ROPE, ANIM.WORK_ROPE, ANIM.WORK_LOOKOUT, [ANIM.WAVE]], // 부두: 밧줄 당기기 · 바다 보기 · 배에 손 흔들기
  lighthouse: [ANIM.WORK_LOOKOUT, ANIM.WORK_LOOKOUT, ANIM.WORK_DUST, [ANIM.WAVE]], // 등대: 먼 바다 보기 · 닦기 · 손 흔들기
  training: [ANIM.WORK_LOOKOUT, ANIM.WORK_WRITE, [ANIM.WAVE]], // 훈련소: 훈련생 지켜보기 · 훈련 일지 쓰기 · 손 흔들기
  salon: [ANIM.WORK_SNIP, ANIM.WORK_SNIP, ANIM.WORK_COMB], // 미용실: 가위질 · 빗질
  clothes: [ANIM.WORK_FOLD, ANIM.WORK_FOLD, ANIM.WORK_MEASURE], // 옷가게: 옷 개기 · 줄자 재기
  cafe: [ANIM.WORK_SHAKE, ANIM.WORK_SHAKE, ANIM.WORK_DUST], // 카페: 음료 흔들기 · 계산대 닦기
};
// 일하다 자리 둘레를 서성일 때 하는 정리 (없으면 먼지떨이로 둘레 털기: 동작마다 손에 소품을 쥐므로 건물에 안 맞는 소품이 나오지 않게 골라 둔다)
const PUTTER_WORK = { smithy: ANIM.WORK_GRIND, workshop: ANIM.WORK_PLANE, forge: ANIM.WORK_GRIND, pharmacy: ANIM.WORK_SHAKE, seed: ANIM.WATER, clothes: ANIM.WORK_FOLD, orchard: ANIM.WORK_WEIGH, ranch: ANIM.WORK_FEED, board: ANIM.WORK_READ, training: ANIM.WORK_WRITE };
const putterSteps = (home) => { const w = PUTTER_WORK[home] ?? ANIM.WORK_DUST; return [[ANIM.IDLE, 1, 2.5], w === ANIM.WATER ? w : [w, 2.5, 5], [ANIM.IDLE, 1, 2]]; };
const POST_REST = [[ANIM.IDLE, 1.5, 3.5], [ANIM.IDLE, 2, 4], [ANIM.NOD, 1.5, 2.4]];
const workStep = (w) => (Array.isArray(w) ? (w.length === 1 ? w[0] : w) : [w, ...WORK_HOLD]);
// 일 · 쉬기 · 일 · 쉬기 … (같은 일이 이어지면 그대로 계속한다: play)
const postSteps = (home) => {
  const w = POST_WORK[home];
  if (!w) return Array.from({ length: 12 }, () => pick(POST_MOVES));
  return Array.from({ length: 12 }, (_, i) => (i % 2 ? pick(POST_REST) : workStep(pick(w))));
};
// 의자 자리(CAT_POSTS spots 의 seat)에서 일할 때: 털썩 앉은 뒤 계속 걸터앉아 있는다 (서서 하는 몸짓은 하지 않는다)
const SIT_H = 0.42; // 걸터앉는 동작(ANIM.SIT)이 맞춰진 자리 높이 (client/src/decor.js SIT_H 와 같다). 의자가 높은 만큼 몸을 올린다
const SEAT_LIFT = 0.035; // 걸터앉을 때 몸을 이만큼(몸 배율 1 기준 m) 더 올려야 엉덩이 밑이 자리 윗면에 닿는다 (안 올리면 약 6cm 파묻힘)
const SEAT_NEAR = 0.25; // 앉는 자리에서 이만큼(m) 안에서 앉는 동작이면 그 의자에 앉은 것으로 본다 (모든 화면이 자리·동작만 보고 정한다)
const SEATS = Object.values(CAT_POSTS).flatMap((p) => p.spots.filter((s) => s[4]?.seat).map(([x, z, , , m]) => ({ x, z, y: m.seat - SIT_H })));
const seatAt = (x, z) => SEATS.find((s) => Math.hypot(x - s.x, z - s.z) < SEAT_NEAR);
const SIT_DOWN_HOLD = 0.74; // 털썩 앉는 동작이 끝나기 조금 전에 걸터앉은 자세로 넘긴다 (main.js SIT_DOWN_TIME)
// 의자에 앉아 일하는 동안 멀뚱히 있지 않게 (seatLife): 이쪽저쪽 둘러보고 · 같은 방 가까운 캐릭터를 한동안 쳐다보며 가끔 말을 걸고 · 옆자리에 앉은 고양이와 이야기를 주고받는다
// 몸은 앉은 채로 두고 고개만 돌린다 (서서 하는 몸짓을 걸면 일어서 버린다)
// near: 이만큼(m) 안 캐릭터를 쳐다봄 · gap: 다음 할 거리를 고르는 간격(초) · look: 한 번 쳐다보는 길이(초) · see: 가까운 캐릭터가 있을 때 쳐다볼 확률 · say: 쳐다보며 말 걸 확률
// talk: 옆자리 고양이와 이야기할 확률 · pal: 옆자리로 치는 거리(m) · cool: 이야기한 뒤 이만큼(초)은 안 함 · turn: 앉아서 고개를 돌리는 최대 각
const SEAT_LIFE = { near: 4.5, gap: [2.5, 6], look: [2.5, 5], see: 0.7, say: 0.4, talk: 0.35, pal: 3, cool: [20, 45], turn: 1.0 };
const SEAT_SAY = ['천천히 둘러보라냥', '필요한 거 있으면 말하라냥', '오늘도 와 줬냥?', '반갑다냥!', '뭐 찾는 거 있냥?', '편하게 구경하라냥~'];
const SEAT_TALKS = [ // 옆자리끼리 (둘이 번갈아)
  { lines: ['오늘 손님 많았냥?', '아까 한꺼번에 왔다냥', '바빴겠다냥, 수고했다냥'] },
  { lines: ['의자가 푹신하다냥', '내 의자는 좀 딱딱하다냥…', '방석 하나 갖다 놓자냥'] },
  { lines: ['점심 뭐 먹을 거냥?', '생선구이다냥!', '나도 한 입만 달라냥~'] },
  { lines: ['하암… 졸리다냥', '일하는 중이다냥, 정신 차려라냥', '알았다냥… 하암'] },
  { lines: ['저 학생 또 왔다냥', '단골손님이다냥', '반갑게 맞아 주자냥'] },
  { lines: ['꼬리가 의자에 끼일 뻔했다냥', '조심해라냥', '이젠 옆으로 빼고 앉는다냥'] },
  { lines: ['오늘 몇 시에 끝나냥?', '해 지면 끝난다냥', '조금만 더 힘내자냥!', '응, 힘내자냥!'] },
];
// 가끔 일하다 말고 앉은 채 한 번 하는 동작 (끝나면 걸터앉은 자세): 기지개(3.6초: work-actions.js sitStretch) · 하품(3.2초: sitYawn) · 졸기(6.5초: sitDoze)
// odds: 일 한 칸마다 그 동작이 끼어들 확률 · say: 할 때 한마디 할 확률 · 하는 말 (seatLife 가 말한다) · wake: 동작을 튼 뒤 at 초에 하는 말 (졸다 깸: 늘 한다)
const SEAT_ONCE = {
  [ANIM.SIT_STRETCH]: { odds: 0.08, say: 0.6, lines: ['으냐아~ 기지개 쭉~', '하아암… 개운하다냥', '어깨가 뻐근했다냥', '쭉 펴니까 좋다냥~'] },
  [ANIM.SIT_YAWN]: { odds: 0.08, say: 0.5, lines: ['하아아암~', '졸리다냥…', '어젯밤에 늦게 잤다냥', '하암… 실례했다냥'] },
  [ANIM.SIT_DOZE]: { odds: 0.06, say: 0.8, lines: ['Zzz…', '꾸벅… 꾸벅…', '음냐… 생선…'], wake: { at: 5.1, lines: ['앗! 안 잤다냥!', '흡! 깨어 있었다냥…', '어, 어서 오세요냥!', '누가 봤냥…?'] } },
};
const onceStep = () => { let r = Math.random(); for (const [a, o] of Object.entries(SEAT_ONCE)) if ((r -= o.odds) < 0) return [+a]; return null; };
const seatSteps = (home) => [[ANIM.SIT_DOWN, SIT_DOWN_HOLD, SIT_DOWN_HOLD], ...Array.from({ length: 12 }, (_, i) => (i && onceStep()) || [pick(POST_WORK[home] ?? [ANIM.SIT]), 4, 9])];
// 걸터앉은 채 하는 동작 (의자 높이만큼 몸을 올리고 · 의자에 앉은 것으로 센다)
const SEATED = new Set([ANIM.SIT, ANIM.SIT_DOWN, ANIM.SIT_COUNT, ANIM.SIT_STAMP, ANIM.SIT_WRITE, ANIM.SIT_STRETCH, ANIM.SIT_YAWN, ANIM.SIT_DOZE]);
// 같은 동작이 이어지면 처음부터 다시 틀지 않고 그대로 이어 간다 (앉기·건물 일: 다시 틀면 한 번 일어섰다 앉거나 박자가 끊긴다)
const KEEP = new Set([...SEATED, ...Object.entries(ANIM).filter(([k]) => k.startsWith('WORK_')).map(([, v]) => v)]);
KEEP.delete(ANIM.SIT_DOWN);
for (const a of Object.keys(SEAT_ONCE)) KEEP.delete(+a); // 한 번 하는 기지개·하품·졸기는 이어지면 다시 한다
const span = ([lo, hi]) => lo + Math.random() * (hi - lo);
// 건물 터 바깥 (문 쪽 가장자리에서 d m): 가게에서 나와 설 자리
function outside(id, d) {
  const p = PLOTS.find((q) => q.id === id);
  if (!p) return null;
  const [nx, nz] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[p.door];
  return { x: p.x + nx * (p.w / 2 + d), z: p.z + nz * (p.d / 2 + d) };
}

// 마을 안 먼 길 (1m 칸 A*): 부두·등대처럼 곧게 못 가는 곳. 지나는 점 목록 (곧게 갈 수 있는 점은 건너뛴다) · 못 찾으면 null
const ROUTE = { margin: 20, max: 40000, ahead: 24 };
function findRoute(a, b) {
  if (clearPath(a, b)) return [{ x: b.x, z: b.z }];
  const x0 = Math.floor(Math.min(a.x, b.x) - ROUTE.margin), z0 = Math.floor(Math.min(a.z, b.z) - ROUTE.margin);
  const W = Math.ceil(Math.abs(a.x - b.x)) + ROUTE.margin * 2 + 2, H = Math.ceil(Math.abs(a.z - b.z)) + ROUTE.margin * 2 + 2;
  const free = new Int8Array(W * H); // 0 아직 모름 · 1 갈 수 있음 · 2 막힘
  const ok = (i, j) => {
    if (i < 0 || j < 0 || i >= W || j >= H) return false;
    const k = j * W + i;
    if (!free[k]) free[k] = standable(x0 + i, z0 + j) ? 1 : 2;
    return free[k] === 1;
  };
  const snap = (p) => { // p 에서 곧게 갈 수 있는 가장 가까운 칸
    let best = -1, bd = Infinity;
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      const i = Math.round(p.x - x0) + di, j = Math.round(p.z - z0) + dj;
      const d = Math.hypot(x0 + i - p.x, z0 + j - p.z);
      if (d < bd && ok(i, j) && clearPath(p, { x: x0 + i, z: z0 + j })) { bd = d; best = j * W + i; }
    }
    return best;
  };
  const s = snap(a), e = snap(b);
  if (s < 0 || e < 0) return null;
  const g = new Float32Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1);
  const heap = []; // [f, k] 작은 f 가 위로
  const push = (f, k) => { heap.push([f, k]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = c * 2 + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
  const ei = e % W, ej = (e / W) | 0;
  const h = (i, j) => { const dx = Math.abs(i - ei), dz = Math.abs(j - ej); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
  g[s] = 0;
  push(h(s % W, (s / W) | 0), s);
  let n = 0;
  while (heap.length && n++ < ROUTE.max) {
    const [, k] = pop();
    if (k === e) break;
    const i = k % W, j = (k / W) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      if (!ok(i + di, j + dj) || (di && dj && (!ok(i + di, j) || !ok(i, j + dj)))) continue; // 모서리를 깎아 지나가지 않게
      const nk = (j + dj) * W + i + di, ng = g[k] + (di && dj ? 1.414 : 1);
      if (ng >= g[nk]) continue;
      g[nk] = ng;
      from[nk] = k;
      push(ng + h(i + di, j + dj), nk);
    }
  }
  if (g[e] === Infinity) return null;
  const cells = [];
  for (let k = e; k >= 0; k = from[k]) cells.unshift({ x: x0 + (k % W), z: z0 + ((k / W) | 0) });
  const pts = [...cells, { x: b.x, z: b.z }];
  const out = [];
  let cur = { x: a.x, z: a.z }, i = -1;
  while (i < pts.length - 1) { // 곧게 갈 수 있는 가장 먼 점으로 (앞으로 ahead 점까지만 본다)
    let j = Math.min(pts.length - 1, i + ROUTE.ahead);
    while (j > i + 1 && !clearPath(cur, pts[j])) j--;
    out.push(pts[j]);
    cur = pts[j];
    i = j;
  }
  return out;
}
// from 에서 to 까지 지나갈 점들 [{ x, z, port? }]: 미용실·옷가게 방은 문으로 드나든다 (port: 그 점에 닿으면 문 건너편으로 옮겨진다)
function routeTo(from, to) {
  const out = [];
  let at = { x: from.x, z: from.z };
  const fromLot = roomAt(at.x, at.z), toLot = roomAt(to.x, to.z);
  if (fromLot && fromLot !== toLot) { // 방에서 나간다 (방 안도 진열대·탁자를 돌아서)
    const v = VISITS[visitOf(fromLot)];
    const leg = v && findRoute(at, { x: v.in[0], z: v.in[1] });
    if (!leg) return null;
    leg[leg.length - 1].port = { x: v.out[0], z: v.out[1] };
    out.push(...leg);
    at = { x: v.out[0], z: v.out[1] };
  }
  if (toLot && toLot === roomAt(at.x, at.z)) { const leg = findRoute(at, to); return leg && [...out, ...leg]; } // 같은 방 안
  if (toLot) { // 방으로 들어간다
    const v = VISITS[visitOf(toLot)];
    const leg = v && findRoute(at, { x: v.out[0], z: v.out[1] });
    const inside = v && findRoute({ x: v.in[0], z: v.in[1] }, to);
    if (!leg || !inside) return null;
    leg[leg.length - 1].port = { x: v.in[0], z: v.in[1] };
    return [...out, ...leg, ...inside];
  }
  const leg = findRoute(at, to);
  return leg && [...out, ...leg];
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
    FIELD_MOBS.forEach((m, k) => { if (m.lv <= catLevel(env.hall?.()) && near(m)) out.push(around(m, Math.max(h.reach, m.r + 1.2), `f${k}`)); });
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
  } else if (kind === 'snowman') { // 광장·건물 근처의 눈 땅 (발 앞 0.9m 에 눈사람)
    for (let k = 0; k < 6; k++) {
      const at = lyingSpot();
      if (!at) continue;
      const a = Math.random() * Math.PI * 2;
      const p = { x: at[0] - Math.sin(a) * 0.9, z: at[1] - Math.cos(a) * 0.9, fx: at[0], fz: at[1] };
      if (near(p) && !isBlocked(at[0], at[1], 0.6)) out.push(p);
    }
  } else if (kind === 'bridge') { // 다리 건너기: 이쪽 다리 끝까지 간 뒤 건너편 끝으로 (to)
    for (const x of BRIDGE_XS) {
      const cz = riverCenterZ(x), side = Math.sign(from.z - cz) || 1, end = RIVER_HALF_WIDTH + 2;
      if (isBlocked(x, cz, 0.3)) continue; // 아직 안 지은 다리
      const p = { x, z: cz + side * end, to: { x, z: cz - side * end } };
      if (near(p) && standable(p.to.x, p.to.z)) out.push(p);
    }
  } else if (kind === 'stash') { // 창고 앞 (자물쇠 쪽) 1m · 창고가 열려 있을 때만
    const st = env.storeAt?.();
    const p = st && { x: st.x + Math.sin(st.rot) * 1.05, z: st.z + Math.cos(st.rot) * 1.05, fx: st.x, fz: st.z };
    if (p && near(p) && !(performance.now() - (cat.stashAt ?? -1e9) < 120000)) out.push(p); // 서버도 한 마리에 2분에 한 번만 받는다
  } else if (kind === 'walk') {
    for (let k = 0; k < 12; k++) {
      const a = Math.random() * Math.PI * 2, d = 3 + Math.random() * (REACH - 3);
      const p = { x: from.x + Math.sin(a) * d, z: from.z + Math.cos(a) * d };
      if (near(p)) out.push(p);
    }
  }
  return out;
}

// 처음부터 광장에 나와 있는 고양이들의 몸: 한 마리마다 쉬며 만든다 (step(끝난 만큼 0~1): 로딩 막대를 그릴 틈). 한꺼번에 만들면 이 PC 2.5초 동안 로딩 막대가 멈췄다
export async function plazaBodies(step) {
  const out = [];
  for (const def of CATS.slice(0, PLAZA_CATS)) { out.push(makeCat(def)); await step(out.length / PLAZA_CATS); }
  return out;
}

// parent: 마을 그룹 · env: { field: 들판 그룹, send(종류, 내용): 서버에 보내기, drops(): 땅에 떨어진 것 Map(번호 → { x, z, f, d }),
//   bugs(): 곤충 Map(번호 → { x, y, z }), monster(id): 그 몬스터 자리 { x, z } (모르면 null), sidOf(캐릭터): 그 학생 세션 번호 ·
//   bodies: 미리 만든 광장 고양이 몸 (plazaBodies) }
export function createCatNpcs(parent, env = {}) {
  const group = new THREE.Group();
  group.name = '고양이 NPC';
  parent.add(group);
  let host = true; // 이 화면이 고양이를 움직이는가 (서버에 붙으면 main.js 가 setHost 로 정한다)
  let myTalk = null; // 이 화면에서 내가 이야기하는 고양이 { cat, who: 나 } (talkWith)
  let syncT = 0;

  // 방(미용실·옷가게) 안에 있는 고양이는 방마다 따로 묶어 그 방에 들어간 화면에만 보인다 · 낮잠 자는 고양이는 늘 숨긴다
  const napGroup = new THREE.Group();
  napGroup.visible = false;
  parent.add(napGroup);
  const roomGroups = new Map();
  const roomGroup = (lot) => {
    let g = roomGroups.get(lot);
    if (!g) { g = new THREE.Group(); g.name = `고양이 방 ${lot}`; (env.scene ?? parent).add(g); roomGroups.set(lot, g); }
    return g;
  };
  const sameHome = {}; // 건물마다 담당 고양이 몇 번째인지 (일하는 자리를 나눠 선다)

  // 처음에 집에서 자는 고양이는 뼈대만 세워 두고 몸은 들어온 뒤 장면마다 조금씩 만든다 (late · buildLate):
  // 19마리를 한꺼번에 만드느라 로딩이 이 PC 에서 4초, 태블릿은 몇 배 길었는데 들어왔을 때 바깥에 보이는 것은 몇 마리뿐이다 (2027-01-01)
  const late = []; // 몸을 아직 다 안 만든 고양이들
  const cats = CATS.map((def, idx) => {
    const char = idx >= PLAZA_CATS ? catChar(def) : env.bodies?.[idx] ?? makeCat(def);
    let at = ringPoint(def.angle, 5);
    if (!standable(at.x, at.z)) at = ringPoint(def.angle, 3.6);
    const nap = idx >= PLAZA_CATS; // 처음부터 광장이 붐비지 않게: 넘치는 고양이는 집에서 자다가 나온다 (맡은 건물이 서 있으면 곧장 일하러)
    if (nap) at = { x: NAP.x + idx * 2, z: NAP.z };
    char.setPose(at.x, at.z, faceTo(PLAZA.x - at.x, PLAZA.z - at.z)); // 처음엔 광장 가운데를 바라본다
    char.root.rotation.y = char.targetRot;
    if (!nap) group.add(char.root); // 몸을 만드는 중인 고양이는 어디에도 붙이지 않는다: 안 그려지고, 막힘·말 걸기·새 앉기도 없는 고양이로 친다 (모두 root.parent 를 본다)
    const cat = {
      def, char, idx, mood: moodOf(def),
      mode: nap ? 'nap' : 'idle', wait: 1 + Math.random() * 4,
      home: def.home, post: (sameHome[def.home] = (sameHome[def.home] ?? -1) + 1), // 맡은 건물 · 그 건물 담당 가운데 몇 번째
      errand: Math.random() * 15, shift: 0, // 볼일 남은 초 (0 이 되면 일하러 간다) · 일할 남은 초
      napT: 1 + Math.random() * 6, napWait: 0, // 낮잠 남은 초 · 자러 갈 길을 못 찾았으면 다시 찾을 때 (performance.now)
      plan: null, // 가서 할 일 { kind, x, z, fx, fz, ref | item }
      job: null, // 하고 있는 일 { kind, steps, i(몇 번째 동작), hold(붙잡는 동작 남은 초), t(이 동작 시작 뒤 지난 초), hit(그 순간이 지났나) }
      giveCool: 20 + Math.random() * 40, // 다음에 선물을 줄 수 있을 때까지 남은 초
      grabbed: new Set(), // 주우려고 서버에 보낸 떨어진 것 번호 (서버가 치우기 전에 또 주우러 가지 않게)
      hits: [], // 최근에 잠자리채로 맞은 때 (초)
      hurtLeft: 0, angry: false, sulk: 0, from: null, // 아파하는 남은 시간 · 화났나 · 삐친 남은 시간 · 때린 자리
      walkT: 0, stuck: 0, hunts: 0, chasing: false,
      look: null, lookLeft: 0, rest: 0, resume: null,
      talkers: new Map(), // 말을 건 학생 (sessionId → { until 놓아줄 때, x, z 서 있는 자리 }, greetIn)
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
    if (nap) {
      cat.making = lateSteps(cat);
      char.setOutline = (on) => { char.noLine = !on; }; // 만드는 중에는 적어만 둔다 (main.js 가 장면마다 부른다): 반쯤 만든 몸의 외곽선을 건드리지 않게
      late.push(cat);
    }
    return cat;
  });
  // 몸 만들기 한 벌 (next() 한 번에 한 조각) · 그림·셰이더까지 그래픽 장치에 올린 뒤에 끝난다 (env.warm: 처음 보일 때 멈추지 않게)
  function* lateSteps(cat) {
    yield* makeCatSteps(cat.def, cat.char);
    if (env.warm) {
      let ready = false;
      env.warm(cat.char.root).finally(() => { ready = true; });
      while (!ready) yield 'wait';
    }
  }
  // 그 자리의 고양이가 붙을 그룹: 들판에 가 있으면 들판 그룹 (마을 그룹과 함께 숨지 않게) · 방 안이면 그 방 그룹 · 낮잠이면 숨긴 그룹
  const groupAt = (x, z) => { const lot = roomAt(x, z); return napping(x, z) ? napGroup : lot ? roomGroup(lot) : env.field && inField(x, z) ? env.field : group; };
  const shown = (g) => { for (let o = g; o; o = o.parent) if (!o.visible) return false; return true; };
  const wanted = (cat) => shown(groupAt(cat.char.x, cat.char.z)); // 지금 화면에 나와야 하는 자리에 있나
  // 장면마다 조금씩: 지금 보여야 하는 고양이부터, 나머지는 쉬엄쉬엄 (안 보이니 급하지 않다). 한 마리를 다 만든 뒤 다음 고양이로
  // 만드는 동안은 몸을 원점에 둔다 (자리는 잠깐 옮겼다 되돌린다): 로딩 때 한꺼번에 만들던 것과 똑같은 모양이 나오게
  function buildLate() {
    if (!late.length) return;
    const rush = late.some(wanted);
    const cat = late.find((c) => c.begun) ?? late.find(wanted) ?? late[0];
    const until = performance.now() + (rush ? LATE_MS.rush : env.spare?.() ? LATE_MS.spare : LATE_MS.calm);
    const { root } = cat.char, x = root.position.x, y = root.position.y, z = root.position.z, rot = root.rotation.y;
    root.position.set(0, 0, 0);
    root.rotation.y = 0;
    root.matrix.identity();
    root.matrixWorld.identity();
    cat.begun = true;
    let done = false;
    try {
      do { const r = cat.making.next(); done = r.done; if (done || r.value === 'wait') break; } while (performance.now() < until);
    } catch (e) { // 이 고양이만 못 만든 채로 둔다 (안 보인다): 그대로 두면 장면마다 같은 오류가 난다
      console.error(e);
      late.splice(late.indexOf(cat), 1);
    }
    root.position.set(x, y, z);
    root.rotation.y = rot;
    if (!done) return;
    late.splice(late.indexOf(cat), 1);
    cat.making = null;
    delete cat.char.setOutline;
    if (cat.char.noLine) cat.char.setOutline(false); // 만드는 동안 꺼 달라고 한 외곽선
  }
  let people = [];
  const unseen = new Map(); // 맡은 화면: 고양이 곁에 있지만 이 화면에는 안 보이는 학생 sessionId → { x, z, sid } (서버 catNear, server/cats.js)

  // 돌아봐도 안 보일 만큼 멀거나 다른 맵에 있는 고양이(resting, main.js)는 말풍선을 그리지 않는다: 들판에 있는 태블릿도 마을 고양이가 말할 때마다 그림을 새로 그렸다
  const bubble = (cat, text, secs) => { if (!cat.char.resting && !cat.making) cat.char.say(text, secs); };
  const say = (cat, text, secs) => {
    bubble(cat, text, secs);
    if (host) env.send?.('catSay', [cat.idx, text, secs]);
  };

  const wxSay = () => WEATHER_SAY[env.weather?.()]; // 지금 날씨의 말 (맑으면 없음)
  let wxWas = null; // 날씨가 바뀌었는지 보려고 (처음 들어올 때는 반응하지 않는다)
  // 날씨가 바뀌면 고양이마다 조금씩 늦게 반응: 쉬거나 걷거나 일하는 중일 때만 (이야기·쳐다보기 중이면 건너뛴다)
  function weatherReact(dt) {
    const wx = env.weather?.() ?? null;
    if (wx !== wxWas) {
      const first = wxWas === null;
      wxWas = wx;
      for (const c of cats) c.wxIn = !first && WEATHER_SAY[wx] ? WX.delay[0] + Math.random() * (WX.delay[1] - WX.delay[0]) : null;
    }
    const w = WEATHER_SAY[wx];
    for (const c of cats) {
      if (c.wxIn == null || (c.wxIn -= dt) > 0) continue;
      c.wxIn = null;
      if (!w || c.talk || !['idle', 'walk', 'work'].includes(c.mode)) continue;
      say(c, pick(w.start), 2.5);
      if (c.mode === 'idle') { play(c, w.move); c.fidget = Math.min(c.char.actLeft, 2.4); c.wait = Math.max(c.wait, c.fidget + 0.4); }
    }
  }

  // 다른 고양이가 가 있거나 가려는 자리는 피한다
  const taken = (cat, p) => cats.some((o) => o !== cat && (Math.hypot(p.x - o.char.x, p.z - o.char.z) < BUMP * 1.5 || (o.plan && Math.hypot(p.x - o.plan.x, p.z - o.plan.z) < BUMP * 2)));

  // ── 건물 담당 ──
  const opened = (id) => (env.level?.(id) ?? 0) >= 1 && !!CAT_POSTS[id];
  // 맡은 건물이 서 있으면 일하는 자리 [x, z, 바라볼 x, z] (아니면 null)
  const postOf = (cat) => { if (!opened(cat.home)) return null; const l = CAT_POSTS[cat.home].spots; return l[cat.post % l.length]; };
  // 일하는 자리에 서 있나 (모든 화면에서 자리만 보고 정한다: 말 걸기 창)
  const seated = (cat) => { const p = postOf(cat); return !!p?.[4]?.seat && atPost(cat); }; // 의자 자리에서 일하는 중
  const sitting = (cat) => cat.job?.kind === 'post' && seated(cat) && SEATED.has(cat.char.anim); // 지금 의자에 앉아 있다
  const atPost = (cat) => { const p = postOf(cat); return !!p && Math.hypot(cat.char.x - p[0], cat.char.z - p[1]) < POST.near; };
  // 광장(마을 바깥)을 돌아다니는 다른 고양이 수: 들판·방 안·낮잠·일하는 자리에 선 고양이는 빼고
  const roamers = (cat) => cats.filter((o) => o !== cat && o.mode !== 'nap' && !inField(o.char.x, o.char.z) && !inRooms(o.char.x, o.char.z) && !atPost(o) && o.job?.kind !== 'putter' && o.plan?.kind !== 'putter').length; // 자리 둘레를 서성이는 고양이도 일하는 중
  // 막힌 곳(계산대·창구 뒤)에 서 있으면 나오는 길 (막힘을 무시하고 곧게): 제 자리의 via 를 거꾸로 앞자리까지, 아니면 가장 가까운 빈자리로
  // (드나드는 도중에 맡은 화면이 바뀌어 막힌 칸 한가운데서 다시 시작해도 갇히지 않게)
  function exitPath(cat) {
    const { char } = cat;
    if (standable(char.x, char.z)) return [];
    const spot = postOf(cat), via = spot?.[4]?.via;
    if (via) {
      const chain = [[spot[0], spot[1]], ...[...via].reverse()]; // 일하는 자리 → … → 앞자리(via[0])
      let k = 0, bd = Infinity;
      chain.forEach(([x, z], i) => { const d = Math.hypot(x - char.x, z - char.z); if (d < bd) { bd = d; k = i; } });
      if (bd < 2.5) return chain.slice(Math.max(k, 1)).map(([x, z]) => ({ x, z, glide: true }));
    }
    for (let r = 0.5; r <= 3; r += 0.5) for (let a = 0; a < 12; a++) {
      const p = { x: char.x + Math.sin((a / 12) * Math.PI * 2) * r, z: char.z + Math.cos((a / 12) * Math.PI * 2) * r };
      if (standable(p.x, p.z) && roomAt(p.x, p.z) === roomAt(char.x, char.z)) return [{ ...p, glide: true }];
    }
    return [];
  }
  // 먼 곳으로 걸어가기 (문 드나들기·돌아가는 길 포함). 못 가면 false
  // 막힌 곳(계산대·창구 뒤)에 서 있으면 exitPath 로 막힘을 무시하고(glide) 먼저 나온 뒤 길을 찾는다 · tail: 길 끝에 이어 갈 점들
  function goRoute(cat, to, kind, extra = {}, tail = []) {
    const pre = exitPath(cat);
    const route = routeTo(pre.length ? pre[pre.length - 1] : cat.char, to);
    if (!route) return false;
    const path = [...pre, ...route, ...tail];
    if (!path.length) return false;
    const far = path.reduce((s, p, i) => s + Math.hypot(p.x - (i ? path[i - 1].x : cat.char.x), p.z - (i ? path[i - 1].z : cat.char.z)), 0);
    const leg = path.shift();
    cat.plan = { kind, run: far > POST.runFrom && Math.random() < 0.5 * cat.mood.run, ...extra, x: leg.x, z: leg.z, leg, path };
    cat.mode = 'walk'; cat.walkT = 0; cat.stuck = 0;
    return true;
  }
  // 다른 건물 구경: 그 건물에서 일하는 자리 둘레 1.5m 의 빈자리에서 일하는 고양이(자리)를 바라본다
  function visitSpot(cat) {
    const ids = Object.keys(CAT_POSTS).filter((id) => id !== cat.home && opened(id));
    if (!ids.length) return null;
    const [px, pz] = CAT_POSTS[pick(ids)].spots[0];
    const a0 = Math.random() * Math.PI * 2;
    for (let k = 0; k < 8; k++) {
      const a = a0 + (k / 8) * Math.PI * 2, p = { x: px + Math.sin(a) * 1.5, z: pz + Math.cos(a) * 1.5 };
      if (restOk(p.x, p.z) && roomAt(p.x, p.z) === roomAt(px, pz)) return { ...p, fx: px, fz: pz }; // 일하는 자리와 같은 방(또는 같은 바깥) 안
    }
    return null;
  }
  // 낮잠 자러 드나드는 문 { x, z, in }: 맡은 건물이 문을 열었으면 그 문, 아니면 맡은 건물 터에서 가장 가까운 열린 가게 문, 하나도 없으면 들판 포탈 앞
  // 아무것도 없는 자리에서 사라지거나 나타나지 않게 늘 이 문으로만 드나든다 · in: 맡은 건물일 때 문 안쪽 자리 (깨면 가게 안에서 바로 일하러 간다)
  function napDoor(cat) {
    const own = opened(cat.home) && VISITS[cat.home];
    if (own) return { x: own.out[0], z: own.out[1], in: own.in };
    const lot = PLOTS.find((p) => p.id === cat.home) ?? PLAZA;
    const far = (id) => Math.hypot(VISITS[id].out[0] - lot.x, VISITS[id].out[1] - lot.z);
    const id = Object.keys(CAT_POSTS).filter((k) => VISITS[k] && opened(k)).sort((a, b) => far(a) - far(b))[0];
    return id ? { x: VISITS[id].out[0], z: VISITS[id].out[1] } : before(GATE_V, 3);
  }
  // 문으로 들어가 낮잠 (자리를 NAP 으로 옮겨 숨긴다)
  function goNap(cat) {
    const { char } = cat;
    cat.mode = 'nap'; cat.plan = null; cat.job = null;
    cat.napT = span(POST.nap);
    quitChat(cat);
    char.setAnim(ANIM.IDLE);
    char.setPose(NAP.x + cat.idx * 2, NAP.z, 0);
  }
  // 낮잠에서 깨어 문으로 나온다 · 맡은 건물이 열려 있으면 그 가게 안에서 일어나 곧장 일하러 간다
  // (예전에는 문 앞이 '서 있으면 안 되는 자리'(atDoor)라 늘 광장 한가운데로 나와, 고양이가 광장에 갑자기 나타났다)
  function wake(cat) {
    const door = napDoor(cat);
    const [x, z] = door.in ?? [door.x, door.z];
    cat.char.setPose(x, z, door.in ? 0 : faceTo(PLAZA.x - x, PLAZA.z - z));
    cat.char.root.rotation.y = cat.char.targetRot;
    if (door.in) cat.errand = 0;
    cat.mode = 'idle'; cat.wait = 0.4 + Math.random() * 0.4;
    if (Math.random() < 0.5) say(cat, pick(POST_SAY.wake), 2.5);
  }
  // 일하다 자리 둘레 서성이기: 가까운 빈자리로 걸어가 물건을 만지작거리다(putter) 제자리로 돌아온다 (cat.putBack). 못 가면 false
  function putter(cat) {
    const spot = postOf(cat);
    if (!spot) return false;
    const [sx, sz, fx, fz] = spot;
    const home = { x: sx, z: sz };
    let to = null, face = null;
    if (spot[4]?.via) { // 계산대·창구 뒤: 바라보는 쪽의 옆으로 조금 비켜 선다 (막힌 칸 안이라 곧게 미끄러져)
      const a = Math.atan2(fx - sx, fz - sz) + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
      const d = PUTTER.side * (0.5 + Math.random() * 0.5);
      to = { x: sx + Math.sin(a) * d, z: sz + Math.cos(a) * d, glide: true };
      if (roomAt(to.x, to.z) !== roomAt(sx, sz) || cats.some((o) => o !== cat && Math.hypot(o.char.x - to.x, o.char.z - to.z) < BUMP)) return false;
      face = { x: fx, z: fz };
    } else { // 같은 방(같은 바깥) 안의 곧게 갈 수 있는 빈자리 · 자리에서 멀어지는 쪽을 바라본다 (선반·물건)
      for (let k = 0; k < 8 && !to; k++) {
        const a = Math.random() * Math.PI * 2, d = PUTTER.near + Math.random() * (PUTTER.far - PUTTER.near);
        const p = { x: sx + Math.sin(a) * d, z: sz + Math.cos(a) * d };
        if (restOk(p.x, p.z) && roomAt(p.x, p.z) === roomAt(sx, sz) && clearPath(home, p) && !taken(cat, p)) { to = p; face = { x: p.x + Math.sin(a), z: p.z + Math.cos(a) }; }
      }
      if (!to) return false;
    }
    cat.job = null;
    cat.plan = { kind: 'putter', x: to.x, z: to.z, leg: to, path: [], fx: face.x, fz: face.z };
    cat.putBack = { kind: 'post', x: sx, z: sz, leg: { x: sx, z: sz, glide: !!to.glide }, path: [], fx, fz };
    cat.mode = 'walk'; cat.walkT = 0; cat.stuck = 0;
    return true;
  }
  // 일을 마치고 볼일 보러 나간다
  function leavePost(cat) {
    cat.shift = 0;
    cat.putBack = null;
    cat.errand = span(POST.errand);
    if (Math.random() < 0.6 * cat.mood.talky) say(cat, pick(POST_SAY.leave), 2.5);
    endJob(cat);
  }
  // 쉬다가 다음 할 일 (건물 담당 쪽): 일하러 가기 · 방에서 나가기 · 광장이 붐비면 낮잠 · 가끔 다른 건물 구경. 할 일을 정했으면 true
  function dutyNext(cat) {
    const { char } = cat;
    if (inField(char.x, char.z)) return false; // 들판에서는 사냥을 마치고 돌아온 뒤에
    const post = postOf(cat);
    const busy = !inRooms(char.x, char.z) && roamers(cat) >= PLAZA_CATS && !(cat.awake > performance.now());
    if (post && (cat.errand <= 0 || busy)) { // 일하러 간다 (광장이 붐비면 일찍) · 막힌 곳 자리면 앞자리(via[0])까지 걸어가 나머지는 미끄러져 들어간다
      const via = post[4]?.via;
      const to = via ? { x: via[0][0], z: via[0][1] } : { x: post[0], z: post[1] };
      const tail = via ? [...via.slice(1), [post[0], post[1]]].map(([x, z]) => ({ x, z, glide: true })) : [];
      if (goRoute(cat, to, 'post', { fx: post[2], fz: post[3] }, tail)) {
        if (Math.random() < 0.4 * cat.mood.talky) say(cat, pick(POST_SAY.go), 2.5);
        return true;
      }
      cat.errand = 5; // 길이 막혔다: 조금 있다 다시
    }
    const lot = roomAt(char.x, char.z);
    if (lot) { // 방 안에 구경 왔다(일을 마쳤다): 문으로 나간다
      const out = outside(visitOf(lot), 3); // 문 앞(DOOR_CLEAR)보다 멀리 나와 선다
      if (out && goRoute(cat, out, 'walk')) return true;
      return false;
    }
    if (busy && performance.now() > cat.napWait) { // 맡은 건물이 없는데 광장이 붐빈다: 가까운 문(napDoor)까지 걸어가 들어가 잔다
      if (goRoute(cat, napDoor(cat), 'nap')) {
        if (Math.random() < 0.6) say(cat, pick(POST_SAY.nap), 2.5);
        return true;
      }
      cat.napWait = performance.now() + 20000; // 길이 막혔다: 그 자리에서 사라지지 않고 하던 대로 지내다 다시
    }
    if (post && Math.random() < POST.visit) { // 볼일: 다른 건물 구경
      const v = visitSpot(cat);
      if (v && goRoute(cat, v, 'visit', { fx: v.fx, fz: v.fz })) return true;
    }
    if (fromPlaza(char) > ROAM - 5) { // 광장에서 먼 일하는 자리(부두·등대)에서 나왔다: 광장 쪽으로
      const p = ringPoint(Math.random() * Math.PI * 2, 6 + Math.random() * 10);
      if (standable(p.x, p.z) && goRoute(cat, p, 'walk')) return true;
    }
    return false;
  }

  // 이야기할 상대 찾기: 같은 쪽(마을·들판)의 가까운 쉬는 고양이. 가끔은 둘레의 쉬는 고양이 여럿을 불러 모은다 (눈싸움은 둘만)
  // 모인 고양이들의 가운데를 둘러 원으로 설 자리를 정해(둘이면 gap 만큼 마주 보게) 모두 걸어간다
  function startChat(cat) {
    const { char } = cat;
    const field = inField(char.x, char.z);
    const ready = (o) => o !== cat && o.mode === 'idle' && !o.talk && o.chatCool <= 0 && o.sulk <= 0 && o.rest <= 0
      && inField(o.char.x, o.char.z) === field && Math.hypot(o.char.x - char.x, o.char.z - char.z) < CHAT.near;
    const list = cats.filter(ready).sort((a, b) => Math.hypot(a.char.x - char.x, a.char.z - char.z) - Math.hypot(b.char.x - char.x, b.char.z - char.z));
    if (!list.length) return false;
    const fight = env.snowy?.() && Math.random() < FIGHT.odds; // 눈 쌓인 날은 이야기 대신 눈싸움을 자주
    const want = fight || Math.random() >= GROUP.odds ? 1 : 2 + Math.floor(Math.random() * (GROUP.more - 1));
    for (let n = Math.min(want, list.length); n >= 1; n--) { // 다 설 자리가 없으면 한 마리씩 덜 부른다
      const pairs = n === 1 ? list.slice(0, 3).map((o) => [o]) : [list.slice(0, n)];
      for (const others of pairs) if (gather(cat, others, fight)) return true;
    }
    return false;
  }
  function gather(cat, others, fight) {
    const all = [cat, ...others];
    const k = all.length;
    const cx = all.reduce((t, c) => t + c.char.x, 0) / k, cz = all.reduce((t, c) => t + c.char.z, 0) / k;
    const r = k === 2 ? (fight ? FIGHT.gap : CHAT.gap) / 2 : GROUP.space / 2 / Math.sin(Math.PI / k);
    const ang = (c) => Math.atan2(c.char.x - cx, c.char.z - cz);
    const ring = [...all].sort((a, b) => ang(a) - ang(b)); // 지금 서 있는 쪽 차례대로 둘러서서 길이 엇갈리지 않게
    const base = ang(ring[0]);
    for (const off of [0, 0.5, -0.5, 1.0, -1.0]) {
      const spots = ring.map((c, i) => { const a = base + off + (i / k) * Math.PI * 2; return { x: cx + Math.sin(a) * r, z: cz + Math.cos(a) * r }; });
      if (spots.some((p, i) => !restOk(p.x, p.z) || !clearPath(ring[i].char, p))) continue;
      if (fight && !clearPath(spots[0], spots[1])) continue;
      const talk = fight
        ? { a: cat, b: others[0], all: ring, fight: true, n: FIGHT.rounds[0] + Math.floor(Math.random() * (FIGHT.rounds[1] - FIGHT.rounds[0] + 1)), end: ANIM.CHEER, i: 0, t: 0, bye: false, off: false }
        : { a: cat, b: others[0], all: ring, cx, cz, ...(wxSay() && Math.random() < WX.odds ? pick(wxSay().talks) : k > 2 && Math.random() < 0.6 ? pick(GROUP_TALKS) : cat.mood.talks.length && Math.random() < 0.45 ? pick(cat.mood.talks) : pick(TALKS)), i: 0, t: 0, bye: false, off: false }; // 먼저 말 건 고양이 성격의 이야깃거리를 자주
      ring.forEach((c, i) => {
        c.talk = talk;
        c.plan = { kind: 'chat', ...spots[i], fx: cx, fz: cz, run: false };
        c.mode = 'walk'; c.walkT = 0; c.stuck = 0; c.chatT = 0;
      });
      return true;
    }
    return false;
  }
  // 이야기를 그만둔다 (끝났거나, 맞았거나, 인사받았거나, 길이 막혔다): 함께 있던 고양이들도 다음 장면에 그만둔다
  function quitChat(cat) {
    if (!cat.talk) return;
    cat.talk.off = true;
    cat.talk = null;
    cat.chatCool = CHAT.cool[0] + Math.random() * (CHAT.cool[1] - CHAT.cool[0]);
  }
  // 이야기하는 중 (mode 'chat'): 다 모이면 먼저 말 건 고양이(a)가 차례를 넘긴다. 말하는 쪽은 TALK, 듣는 쪽은 NOD
  // 둘이면 번갈아, 여럿이면 줄마다 둘러선 차례대로 돌아가며 말한다. 듣는 쪽은 말하는 고양이를 바라본다
  function chat(cat, dt) {
    const { char, talk } = cat;
    if (!talk || talk.off) { endJob(cat); return; }
    const face = talk.fight ? (talk.a === cat ? talk.b : talk.a).char
      : talk.who && talk.who !== cat ? talk.who.char : talk.all.length > 2 ? { x: talk.cx, z: talk.cz } : (talk.a === cat ? talk.b : talk.a).char;
    char.targetRot = faceTo(face.x - char.x, face.z - char.z);
    if (talk.all.some((o) => o.mode !== 'chat')) { // 아직 오는 고양이가 있다
      cat.chatT += dt;
      if (cat.chatT > CHAT.wait || talk.all.some((o) => o.talk !== talk)) { quitChat(cat); endJob(cat); }
      return;
    }
    if (talk.a !== cat) return; // 차례는 먼저 말 건 고양이가 센다
    talk.t -= dt;
    if (talk.t > 0) return;
    if (talk.bye) { quitChat(cat); endJob(cat); return; }
    if (talk.fight) {
      if (talk.i === 0) say(talk.a, pick(FIGHT_START), 2);
      if (talk.i < talk.n) { // 번갈아 던진다: 던지는 쪽이 팔을 휘두르고, 손을 놓는 순간 눈덩이가 상대에게 날아간다 (맞으면 flyBalls 가 움찔하게)
        const [who, ear] = talk.i % 2 ? [talk.b, talk.a] : [talk.a, talk.b];
        play(who, ANIM.NET_THROW);
        throwBall(who.idx, ear.idx, true);
        talk.t = FIGHT.turn + Math.random() * 0.6;
        talk.i++;
      } else {
        play(talk.a, talk.end);
        play(talk.b, talk.end);
        say(Math.random() < 0.5 ? talk.a : talk.b, pick(FIGHT_END), 2.5);
        talk.t = CHAT.bye;
        talk.bye = true;
      }
      return;
    }
    if (talk.i < talk.lines.length) {
      const start = talk.all.indexOf(talk.a);
      const who = talk.all[(start + talk.i) % talk.all.length];
      const secs = CHAT.line[0] + Math.random() * (CHAT.line[1] - CHAT.line[0]);
      talk.who = who;
      say(who, talk.lines[talk.i], secs);
      play(who, ANIM.TALK);
      for (const ear of talk.all) if (ear !== who && ear.char.anim !== ANIM.NOD) play(ear, ANIM.NOD);
      talk.t = secs;
      talk.i++;
    } else { // 끝: 모두 함께 웃거나 손을 흔든다
      talk.who = null;
      for (const c of talk.all) play(c, talk.end);
      talk.t = CHAT.bye;
      talk.bye = true;
    }
  }

  // 눈덩이: 던진 고양이 손에서 받는 고양이 얼굴 쪽으로 포물선 (맡은 화면이 catThrow 로 보내면 다른 화면도 같은 눈덩이를 날린다)
  const ballGeo = new THREE.SphereGeometry(0.08, 8, 6);
  const ballMat = toon(0xf4f8ff);
  const throws = []; // { mesh, a, b, t, hit(이 화면이 맞은 쪽을 움찔하게 하나: 맡은 화면만) }
  const poofs = []; // 맞은 자리에 잠깐 퍼지는 흰 가루
  function throwBall(ai, bi, mine) {
    if (!cats[ai] || !cats[bi]) return;
    const mesh = new THREE.Mesh(ballGeo, ballMat);
    mesh.visible = false;
    group.add(mesh);
    throws.push({ mesh, a: cats[ai], b: cats[bi], t: -FIGHT.release, hit: mine && host });
    if (mine && host) env.send?.('catThrow', [ai, bi]);
  }
  function flyBalls(dt) {
    for (let k = throws.length - 1; k >= 0; k--) {
      const f = throws[k];
      f.t += dt;
      if (f.t < 0) continue; // 아직 손에 쥐고 휘두르는 중
      const u = Math.min(1, f.t / FIGHT.fly);
      const A = f.a.char, B = f.b.char;
      const sx = A.x + Math.sin(A.targetRot) * 0.35, sz = A.z + Math.cos(A.targetRot) * 0.35; // 내뻗은 손 앞에서
      f.mesh.position.set(sx + (B.x - sx) * u, 1.15 - 0.2 * u + Math.sin(u * Math.PI) * 0.9, sz + (B.z - sz) * u);
      f.mesh.visible = true;
      if (u < 1) continue;
      throws.splice(k, 1);
      f.mesh.scale.setScalar(1);
      poofs.push({ m: f.mesh, t: 0 });
      const c = f.b;
      if (f.hit && c.talk && !c.talk.off) { // 맞은 쪽: 움찔하고 가끔 한마디 (눈싸움 차례는 그대로)
        play(c, ANIM.SURPRISE);
        if (Math.random() < 0.6) say(c, pick(FIGHT_HIT), 1.4);
      }
    }
    for (let k = poofs.length - 1; k >= 0; k--) {
      const p = poofs[k];
      p.t += dt;
      p.m.scale.set(1 + p.t * 9, Math.max(0.05, 1 - p.t * 3), 1 + p.t * 9);
      if (p.t > 0.3) { group.remove(p.m); poofs.splice(k, 1); }
    }
  }

  // 다음 할 일 고르기: 즐겨 하는 일을 더 자주, 후보 가운데 가까운 몇 곳 중 하나로 (곧게 걸어갈 수 있는 곳만)
  // 마을에서는 가끔(TRIP_ODDS) 들판으로 사냥하러 가고, 들판에서는 HUNTS 번 사냥하면 마을로 돌아간다
  function choosePlan(cat) {
    const from = { x: cat.char.x, z: cat.char.z };
    const field = inField(from.x, from.z);
    const trip = field ? cat.hunts >= HUNTS : Math.random() < TRIP_ODDS * cat.mood.trip;
    const kinds = field ? FIELD_KINDS : [...TOWN_KINDS, ...cat.def.likes, ...cat.def.likes, ...(env.snowy?.() ? SNOW_KINDS : [])].filter((k) => k !== 'hunt');
    for (let tries = 0; tries < 4; tries++) {
      const kind = trip && tries < 2 ? 'trip' : pick(kinds);
      const list = spotsFor(kind, from, cat, env).filter((p) => restOk(p.x, p.z) && (kind === 'trip' || !taken(cat, p)))
        .sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z)).slice(0, 6);
      while (list.length) {
        const p = list.splice(Math.floor(Math.random() * list.length), 1)[0];
        const d = Math.hypot(p.x - from.x, p.z - from.z);
        const run = Math.random() < (kind === 'walk' ? RUN_ODDS.walk : d > RUN_ODDS.farFrom ? RUN_ODDS.far : 0) * cat.mood.run;
        if (d > 0.5 && clearPath(from, p)) return { kind, ...p, run };
      }
    }
    return null;
  }

  // 동작 하나 시작 (같은 동작을 잇달아 하려면 한 번 쉬었다가 다시 건다)
  function play(cat, anim) {
    if (cat.char.anim === anim && KEEP.has(anim)) return; // 앉은 채로 · 하던 일을 그대로 계속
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
    cat.job = { kind, steps: kind === 'hunt' ? HUNT[cat.def.weapon].steps : kind === 'post' ? (seated(cat) ? seatSteps(cat.home) : postSteps(cat.home)) : kind === 'putter' ? putterSteps(cat.home) : job.steps, i: 0, hold: 0, t: 0, hit: false };
    if (kind === 'hunt') cat.hunts++;
    if (kind === 'post' && !(cat.shift > 0)) cat.shift = span(POST.shift); // 서성이다 돌아왔으면 남은 일 시간 그대로
    const lines = kind === 'hunt' ? HUNT_SAY[cat.def.weapon] : job.say;
    if (lines && Math.random() < 0.35 * cat.mood.talky) say(cat, pick(lines), 3);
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
    if (stepToward(cat, m.x, m.z, Math.min(RUN * cat.mood.speed * dt, d - reach))) char.setAnim(ANIM.RUN); else char.setAnim(ANIM.IDLE);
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
    cat.wait = (1.5 + Math.random() * 3) * cat.mood.rest;
    cat.char.setAnim(ANIM.IDLE);
  }

  // 쳐다보기·아파하기가 끝나면 하던 것으로 (걷던 중이면 같은 곳으로, 일하던 중이면 하던 동작부터 다시)
  function resume(cat) {
    if (cat.resume === 'walk' && cat.plan) cat.mode = 'walk';
    else if (cat.resume === 'work' && cat.job && !(cat.job.hit && cat.job.kind === 'pick')) {
      cat.mode = 'work';
      if (cat.job.kind === 'post' && seated(cat) && !sitting(cat)) { cat.job.steps = seatSteps(cat.home); cat.job.i = 0; }
      startStep(cat);
    } else endJob(cat);
  }
  // 잠자리채로 맞았다 (main.js netBonk): 때린 쪽으로 돌아보며 움찔. 짧은 시간에 자꾸 맞으면 화낸 뒤 달아난다
  // 맡은 화면에서만 (따르는 화면은 맡은 화면이 보낸 동작대로 아파한다)
  function bonk(char, fromX, fromZ) {
    const cat = cats.find((c) => c.char === char);
    if (!cat || !host) return;
    const now = char.time;
    cat.hits = cat.hits.filter((t) => now - t < ANGER.window);
    cat.hits.push(now);
    const angry = cat.hits.length >= cat.mood.anger;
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
    say(cat, pick(angry ? cat.mood.angry : cat.mood.ouch), angry ? 2.5 : 1.5);
  }
  // 화났다: 때린 쪽 반대로 ANGER.flee 만큼 뛰어 달아날 자리 (곧게 갈 수 있는 곳)
  function fleeSpot(cat) {
    const { char } = cat;
    if (cat.mood.flee <= 0) return null; // 달아나지 않고 그 자리에서 버틴다
    const away = Math.atan2(char.x - cat.from.x, char.z - cat.from.z);
    for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
      const far = ANGER.flee * cat.mood.flee;
      const p = { x: char.x + Math.sin(away + off) * far, z: char.z + Math.cos(away + off) * far };
      if (restOk(p.x, p.z) && clearPath(char, p)) return p;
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
    if (cat.job?.kind !== 'post') cat.errand -= dt;
    if (cat.mode === 'nap') { // 집에서 낮잠: 맡은 건물이 섰거나 광장에 자리가 나면 나온다
      if ((cat.napT -= dt) <= 0) { if (postOf(cat) || roamers(cat) < PLAZA_CATS - 1) wake(cat); else cat.napT = span(POST.nap); }
      return 0;
    }
    const who = spot(cat);
    // 가까이 새로 온 사람에게 하던 걸 잠깐 멈추고 돌아보며 인사한다 (이야기 중·삐친 동안은 안 함 · 이야기를 나누려면 G)
    if (who && ['idle', 'walk', 'work'].includes(cat.mode) && !cat.talk && cat.rest <= 0 && cat.sulk <= 0) {
      cat.resume = cat.mode;
      cat.mode = 'look';
      cat.look = who;
      cat.lookLeft = Math.max(2, LOOK.secs * cat.mood.look);
      cat.lookFor = cat.lookLeft;
      cat.chasing = false;
      cat.giving = cat.giveCool <= 0 && Math.random() < GIVE.odds * cat.mood.give && (who.sid ?? env.sidOf?.(who)); // 이번엔 바구니에서 몇 개 건넨다
      if (!sitting(cat)) play(cat, ANIM.WAVE); // 의자에 앉아 일하던 고양이는 앉은 채로 돌아본다
      say(cat, pick(cat.mood.greet), 2.5);
    }
    birdReact(cat, dt);
    cat.giveCool -= dt;
    cat.chatCool -= dt;
    let headYaw = 0;
    if (cat.mode === 'hurt') {
      cat.hurtLeft -= dt;
      if (cat.hurtLeft <= 0) {
        if (cat.angry) { // 씩씩대며 달아난다 (하던 일은 그만두고, 떨어뜨린 재료는 나중에 줍는다)
          cat.angry = false;
          cat.sulk = ANGER.sulk * cat.mood.sulk;
          const p = fleeSpot(cat);
          cat.job = null;
          if (p) { cat.plan = { kind: 'flee', ...p, run: true }; cat.mode = 'walk'; cat.walkT = 0; cat.stuck = 0; } else { say(cat, pick(cat.mood.sulky), 2.5); endJob(cat); }
        } else resume(cat);
      }
    } else if (cat.mode === 'look') {
      cat.lookLeft -= dt;
      const talker = talkerOf(cat);
      if (talker) { cat.look = talker; cat.lookLeft = Math.max(cat.lookLeft, 0.5); } // 말을 건 학생이 있는 동안은 자리를 뜨지 않는다
      const want = faceTo(cat.look.x - char.x, cat.look.z - char.z);
      if (!sitting(cat)) char.targetRot = want; // 몸이 그쪽으로 천천히 돌아서고 (Character 가 부드럽게 돌림 · 앉은 고양이는 고개만)
      headYaw = THREE.MathUtils.clamp(wrap(want - char.root.rotation.y), -HEAD_TURN, HEAD_TURN); // 몸이 덜 돈 만큼 고개를 먼저 돌린다
      if (cat.giving && cat.lookFor - cat.lookLeft >= Math.min(GIVE.at, cat.lookFor * 0.6)) { // 건넨다: 서버가 바구니에서 꺼내 주면 손을 흔들며 말한다 (gaveIn · 바구니가 비었으면 아무 일 없음)
        cat.act('give', cat.giving);
        cat.giving = null;
        cat.giveCool = GIVE.cool;
      }
      if (cat.lookLeft <= 0 || (!talker && !people.includes(cat.look))) {
        cat.look = null;
        cat.rest = LOOK.rest;
        resume(cat);
      }
    } else if (cat.mode === 'idle') {
      cat.fidget = (cat.fidget ?? 0) - dt;
      if (cat.fidget <= 0) char.setAnim(ANIM.IDLE); // 쉬다가 하는 몸짓은 끝날 때까지 둔다
      cat.wait -= dt;
      if (atDoor(char.x, char.z) && !seated(cat)) cat.wait = Math.min(cat.wait, 0.5); // 문 앞에 서 있게 됐으면 곧 다른 데로
      if (cat.wait <= 0) {
        if (nextItem(cat)) endJob(cat); // 늦게 떨어진 내 재료부터 줍는다
        else if (dutyNext(cat)) { /* 일하러 · 방에서 나가기 · 낮잠 · 다른 건물 구경 */ }
        else if (cat.chatCool <= 0 && cat.sulk <= 0 && Math.random() < CHAT.odds * cat.mood.chat && startChat(cat)) { /* 이야기하러 간다 */ }
        else if (Math.random() < cat.mood.fidget) { // 성격대로 쉬다가 몸짓 하나 · 가끔 혼잣말 (그동안 조금 더 쉰다)
          play(cat, pick(cat.mood.moves));
          if (Math.random() < 0.6) say(cat, pick(wxSay() && Math.random() < WX.odds ? wxSay().mutter : cat.mood.mutter), 2.5);
          cat.fidget = Math.min(char.actLeft, 2.4); // 반복하는 몸짓(끄덕이기·말하기)은 2.4초만
          cat.wait = cat.fidget + 0.6;
        } else {
          cat.plan = choosePlan(cat);
          if (cat.plan) { cat.mode = 'walk'; cat.walkT = 0; cat.stuck = 0; } else cat.wait = 2;
        }
      }
    } else if (cat.mode === 'walk') {
      const { plan } = cat;
      const d = Math.hypot(plan.x - char.x, plan.z - char.z);
      const step = (plan.run ? RUN : SPEED) * cat.mood.speed * dt;
      cat.walkT += dt;
      if (d <= Math.max(step, 0.08) && (plan.leg?.port || plan.path?.length)) { // 먼 길의 한 점에 닿았다: 문이면 건너편으로 옮겨지고, 다음 점으로
        if (plan.leg.port) { char.setPose(plan.leg.port.x, plan.leg.port.z, char.targetRot); char.root.rotation.y = char.targetRot; }
        const leg = plan.path.shift();
        Object.assign(plan, { leg, x: leg.x, z: leg.z });
        cat.walkT = 0; cat.stuck = 0;
      } else if (d <= Math.max(step, 0.08)) {
        char.setPose(plan.x, plan.z, plan.fx !== undefined ? faceTo(plan.fx - plan.x, plan.fz - plan.z) : char.targetRot);
        if (plan.kind === 'nap') goNap(cat);
        else if (plan.kind === 'flee') { say(cat, pick(cat.mood.sulky), 2.5); endJob(cat); }
        else if (plan.kind === 'walk') { if (Math.random() < 0.25 * cat.mood.talky) say(cat, pick(Math.random() < 0.5 ? JOBS.walk.say : cat.mood.mutter), 3); endJob(cat); }
        else if (plan.kind === 'trip') { crossPortal(cat); endJob(cat); }
        else if (plan.kind === 'bridge') { cat.plan = { kind: 'walk', ...plan.to, run: plan.run }; cat.walkT = 0; } // 다리 끝에 왔으면 건너편 끝으로
        else if (plan.kind === 'chat') { cat.mode = 'chat'; cat.chatT = 0; char.setAnim(ANIM.IDLE); }
        else startJob(cat);
      } else if (plan.leg?.glide) { // 계산대·창구 뒤 드나들기: 막힘을 무시하고 곧게
        const s = Math.min(step, d);
        char.setPose(char.x + ((plan.x - char.x) / d) * s, char.z + ((plan.z - char.z) / d) * s, faceTo(plan.x - char.x, plan.z - char.z));
        char.setAnim(ANIM.WALK);
        cat.stuck = 0;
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
      if (job.kind === 'post') cat.shift -= dt;
      if (job.hold <= 0 && (char.actLeft <= 0 || job.hold < 0)) {
        def.after?.(cat, job.i);
        job.i++;
        if (job.kind === 'post' && (cat.shift <= 0 || !postOf(cat))) leavePost(cat); // 다 일했다 (건물이 처음으로 되돌려졌어도)
        else if (job.kind === 'post' && !seated(cat) && Math.random() < PUTTER.odds && putter(cat)) { /* 자리 둘레를 서성이러 (의자에 앉은 고양이는 안 함) */ }
        else if (job.kind === 'post' && job.i >= job.steps.length) { job.steps = seated(cat) ? seatSteps(cat.home).slice(1) : postSteps(cat.home); job.i = 0; startStep(cat); }
        else if (!startStep(cat)) {
          if (job.kind === 'putter' && cat.putBack && postOf(cat)) { cat.job = null; cat.plan = cat.putBack; cat.putBack = null; cat.mode = 'walk'; cat.walkT = 0; cat.stuck = 0; } // 제자리로
          else endJob(cat);
        }
      }
    }
    if (cat.mode === 'work' && sitting(cat)) headYaw = seatLife(cat, dt); // 의자에 앉아 일하는 중: 둘러보기 · 쳐다보기 · 옆자리와 이야기
    else if (cat.seatTalk) endSeatTalk(cat.seatTalk);
    return headYaw;
  }

  // 의자에 앉아 일하는 고양이 (SEAT_LIFE): 고개 돌릴 각을 돌려준다
  function seatLife(cat, dt) {
    const { char } = cat;
    const once = SEAT_ONCE[char.anim];
    if (once) { // 기지개·하품·졸기 동안은 고개를 앞으로 (동작이 고개를 움직인다) · 할 때 가끔 한마디 · 졸다 깨면 한마디
      if (cat.onceSeq !== cat.seq) { cat.onceSeq = cat.seq; cat.onceT = 0; if (!cat.seatTalk && Math.random() < once.say * cat.mood.talky) say(cat, pick(once.lines), 2.5); }
      const was = cat.onceT;
      cat.onceT += dt;
      if (once.wake && was < once.wake.at && cat.onceT >= once.wake.at) say(cat, pick(once.wake.lines), 2.2);
      return 0;
    }
    const turn = (x, z) => THREE.MathUtils.clamp(wrap(faceTo(x - char.x, z - char.z) - char.root.rotation.y), -SEAT_LIFE.turn, SEAT_LIFE.turn);
    const st = cat.seatTalk;
    if (st) { // 옆자리와 이야기하는 중: 서로 쳐다보고, 먼저 말 건 고양이(a)가 차례를 센다 (둘이 번갈아)
      const o = st.a === cat ? st.b : st.a;
      if (st.off || o.seatTalk !== st || o.mode !== 'work' || !sitting(o)) endSeatTalk(st); // 상대가 일어났거나 손님을 맞으러 돌아봤다
      else {
        if (st.a === cat && (st.t -= dt) <= 0) {
          if (st.i < st.lines.length) {
            const secs = span(CHAT.line);
            say(st.i % 2 ? st.b : st.a, st.lines[st.i], secs);
            st.t = secs;
            st.i++;
          } else endSeatTalk(st);
        }
        if (cat.seatTalk) return turn(o.char.x, o.char.z);
      }
    }
    const s = cat.seatL ??= { t: span(SEAT_LIFE.gap), yaw: 0, who: null, left: 0 };
    const here = roomAt(char.x, char.z);
    const near = (p) => roomAt(p.x, p.z) === here && Math.hypot(p.x - char.x, p.z - char.z) < SEAT_LIFE.near; // 벽 너머(방 밖) 캐릭터는 안 본다
    if (s.who) { // 캐릭터를 쳐다보는 중
      s.left -= dt;
      if (s.left <= 0 || !people.includes(s.who) || !near(s.who)) s.who = null;
      else return turn(s.who.x, s.who.z);
    }
    if ((s.t -= dt) > 0) return s.yaw;
    s.t = span(SEAT_LIFE.gap);
    const pal = cats.find((o) => o !== cat && !o.seatTalk && o.mode === 'work' && sitting(o) && Math.hypot(o.char.x - char.x, o.char.z - char.z) < SEAT_LIFE.pal);
    if (pal && cat.chatCool <= 0 && pal.chatCool <= 0 && cat.sulk <= 0 && pal.sulk <= 0 && Math.random() < SEAT_LIFE.talk * cat.mood.chat) {
      const lines = (Math.random() < 0.6 ? pick(SEAT_TALKS) : cat.mood.talks.length && Math.random() < 0.4 ? pick(cat.mood.talks) : pick(TALKS)).lines;
      cat.seatTalk = pal.seatTalk = { a: cat, b: pal, lines, i: 0, t: 0.6, off: false };
      return turn(pal.char.x, pal.char.z);
    }
    const list = people.filter(near);
    if (list.length && Math.random() < SEAT_LIFE.see) {
      s.who = pick(list);
      s.left = span(SEAT_LIFE.look);
      s.yaw = 0;
      if (Math.random() < SEAT_LIFE.say * cat.mood.talky) say(cat, pick(Math.random() < 0.7 ? SEAT_SAY : JOBS.post.say), 2.8);
      return turn(s.who.x, s.who.z);
    }
    s.yaw = Math.random() < 0.35 ? 0 : (Math.random() * 2 - 1) * 0.6; // 이쪽저쪽 둘러보기
    if (Math.random() < 0.12 * cat.mood.talky) say(cat, pick(cat.mood.mutter), 2.5); // 가끔 혼잣말
    return s.yaw;
  }
  function endSeatTalk(st) {
    st.off = true;
    for (const c of [st.a, st.b]) {
      if (c.seatTalk !== st) continue;
      c.seatTalk = null;
      c.chatCool = span(SEAT_LIFE.cool);
      if (c.seatL) c.seatL.t = span(SEAT_LIFE.gap);
    }
  }

  // 머리 위 새 (birdOn): 조금 뒤 알아채고 성격대로 말·몸짓. 쉬거나 걷는 중이면 몸짓을 하고, 일·이야기·인사 중이면 말만 한다
  function birdReact(cat, dt) {
    const b = cat.bird;
    if (!b) return;
    b.t += dt;
    if (b.t > BIRD_STILL + 5) { cat.bird = null; return; } // 새 쪽이 떠난다고 못 알렸어도 (맞아서 나들이를 그만둠) 잊는다
    if (b.done) {
      if (b.still && cat.mode === 'idle' && b.t < BIRD_STILL) cat.wait = Math.max(cat.wait, 0.5); // 새가 앉아 있는 동안은 다음 일을 고르지 않는다
      return;
    }
    if (b.t < BIRD_DELAY) return;
    b.done = true;
    const r = cat.mood.bird;
    if (cat.mode === 'hurt' || cat.plan?.kind === 'flee') return;
    say(cat, pick(r.say), 2.5);
    if (!['idle', 'walk'].includes(cat.mode)) return;
    if (r.anim == null && !r.still) return; // 본 척도 안 하고 하던 대로 (새를 태우고 다님)
    if (cat.mode === 'walk' && (r.anim != null || r.still)) { cat.mode = 'idle'; cat.plan = null; } // 걷다가 멈춰 선다 (가려던 곳은 다음에 다시 고른다)
    if (r.anim != null) { play(cat, r.anim); cat.fidget = Math.min(cat.char.actLeft, 2.4); } else { cat.char.setAnim(ANIM.IDLE); cat.fidget = 0; }
    cat.wait = (cat.fidget ?? 0) + (r.still ? BIRD_STILL : 1);
    b.still = !!r.still;
  }
  // 새가 i 번 고양이 머리에 앉았다 · 떠났다 (main.js 가 광장 새의 나들이에서 알린다). 반응은 맡은 화면만 (말·몸짓은 모두에게 전해진다)
  function birdOn(i) {
    const cat = cats[i];
    if (!cat || !host || cat.bird) return;
    cat.bird = { t: 0, done: false, still: false };
  }
  function birdOff(i) {
    const cat = cats[i];
    if (!cat?.bird) return;
    if (host && cat.bird.still && cat.mode === 'idle') cat.wait = Math.min(cat.wait, 0.8 + Math.random()); // 새가 가면 곧 다시 움직인다
    cat.bird = null;
  }
  // 새가 i 번 고양이 머리에 앉을 수 있나: 보이고, 뛰거나 놀라는 동작 중이 아닐 때 (모든 화면에서 같은 동작을 보고 정한다)
  const perchOk = (i) => { const c = cats[i]?.char; return !!c && !!c.root.parent?.visible && !inRooms(c.x, c.z) && !BIRD_SHOO.has(c.anim); }; // 방 안 고양이에게는 안 앉는다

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
    if (!cat.making) char.setTool(net.tool);
    return net.head;
  }

  // people: 마을·들판에 보이는 캐릭터들 (Character: x, z 를 가진 것)
  function update(dt, list) {
    people = host && unseen.size ? [...list, ...unseen.values()] : list;
    const here = env.inRoom?.() ?? 0;
    for (const [lot, g] of roomGroups) g.visible = here === lot; // 방 안 고양이는 그 방에 있는 화면에만
    if (host) { separate(); weatherReact(dt); }
    flyBalls(dt);
    buildLate();
    for (const cat of cats) {
      const { char } = cat;
      // 몸을 만드는 중(making)이어도 생각·자리·동작은 그대로 흐른다 (안 보이는 고양이처럼 시간만, character.js rest): 맡은 화면이 멈춰 두면 모두의 화면에서 그 고양이가 집에 머문다.
      // 도구를 쥐고 그룹에 붙는 것만 다 만든 뒤부터 (도구를 쥐면 반쯤 만든 몸에 외곽선을 입힌다)
      const making = !!cat.making;
      const headYaw = host ? think(cat, dt) : myTalk?.cat === cat ? faceMine(cat) : follow(cat, dt);
      if (host && !making) char.setTool(inField(char.x, char.z) ? TOOLS.indexOf(catWeapon(cat.def, catLevel(env.hall?.()))) : 0); // 마을에선 맨손, 들판에서만 직업 무기 (고양이 Lv30 을 넘으면 2차 무기) (일할 때는 동작마다 생활 도구로 바꿔 쥔다)
      // 들판에 가 있으면 들판 그룹에 (마을 그룹과 함께 숨지 않게) · 방 안이면 그 방 그룹 · 낮잠이면 숨긴 그룹
      const g = groupAt(char.x, char.z);
      if (!making && char.root.parent !== g) g.add(char.root);
      if (g === napGroup) { char.clearTrails(); continue; } // 자는 동안은 자세를 계산하지 않는다
      // 화면 밖·먼 고양이는 몇 장면에 한 번만 자세를 계산한다 (그동안 흐른 시간을 모아서): 한 마리 0.3ms 라 다섯이면 크다. animEvery 는 main.js 가 정한다
      cat.lag = (cat.lag ?? 0) + dt;
      cat.tick = (cat.tick ?? cats.indexOf(cat)) + 1; // 처음 값을 고양이마다 달리해 같은 장면에 몰리지 않게
      if (cat.tick % (char.animEvery ?? 1)) continue;
      const step = Math.min(cat.lag, 0.25);
      cat.lag = 0;
      if (char.resting || making) { char.rest(step); continue; } // 보이는 거리 밖·다른 맵: 시간만 흐른다
      // 지난 장면에 더한 고개 돌림을 먼저 빼 둔다: 동작이 머리를 지금 값에서 목표로 서서히 옮기는 식이면, 빼지 않을 때 계속 쌓인다
      const head = char.villager.rig.head;
      head.rotation.y -= cat.headAdd ?? 0;
      const seat = SEATED.has(char.anim) && seatAt(char.x, char.z);
      // 의자에 걸터앉은 몸 (Character 가 body 를 ride 만큼 올린다) · 다리를 줄여 골반을 낮춘 만큼(shortenBody · 몸 배율을 곱한 실제 m) 더 올려야
      // 엉덩이가 의자에 파묻히지 않는다 (보통 고양이 약 16cm · 먼치킨 약 29cm). SEAT_LIFT 는 고양이 엉덩이가 사람보다 아래로 둥글게 나온 만큼 (몸 배율 1.7 이면 약 6cm)
      const { rig, root } = char.villager;
      char.ride = seat ? { y: seat.y + ((rig.pelvis.userData.shortDrop ?? 0) + SEAT_LIFT) * root.scale.y, z: 0 } : null;
      char.update(step);
      updateCatBody(char.villager.rig, char.time, !!seat);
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
    nearIn([]);
    if (!on) return;
    for (const cat of cats) {
      if (cat.net) { cat.char.setPose(cat.net.x, cat.net.z, cat.net.rot); cat.char.root.rotation.y = cat.net.rot; }
      Object.assign(cat, { mode: napping(cat.char.x, cat.char.z) ? 'nap' : 'idle', napT: 1 + Math.random() * 4, wait: 0.5 + Math.random() * 2, plan: null, job: null, look: null, talk: null, chasing: false, resume: null, hunts: inField(cat.char.x, cat.char.z) ? HUNTS - 1 : 0 });
      cat.near.clear();
      cat.talkers.clear();
    }
  }
  // 따르는 화면: 맡은 화면이 보낸 것 받기
  function syncIn(list) {
    if (!Array.isArray(list)) return;
    list.forEach((e, i) => {
      if (cats[i] && Array.isArray(e)) cats[i].net = { x: e[0] / 100, z: e[1] / 100, rot: byteToAngle(e[2]), anim: e[3], tool: e[4], seq: e[5], head: e[6] / 100 };
    });
  }
  // 이 화면에 안 보이는 학생 자리 [[학생, x cm, z cm], …]: 고양이가 그 학생에게도 인사하고 선물을 준다
  function nearIn(list) {
    if (!Array.isArray(list)) return;
    const now = new Set(list.map(([sid]) => sid));
    for (const [sid, p] of unseen) if (!now.has(sid)) { unseen.delete(sid); for (const cat of cats) cat.near.delete(p); }
    for (const [sid, x, z] of list) {
      const p = unseen.get(sid);
      if (p) { p.x = x / 100; p.z = z / 100; } else unseen.set(sid, { sid, x: x / 100, z: z / 100 });
    }
  }
  const sayIn = ([i, text, secs]) => { if (cats[i]) bubble(cats[i], text, secs); };
  const throwIn = ([a, b]) => throwBall(a, b, false); // 맡은 화면이 던진 눈덩이를 이 화면에도
  // 서버가 고양이 바구니에서 학생에게 줬다 (catGive): 맡은 화면이 손 흔들기·말을 걸면 모두에게 전해진다
  function gaveIn([i]) {
    const cat = cats[i];
    if (!cat || !host) return;
    play(cat, ANIM.WAVE);
    say(cat, pick(cat.mood.gift), 2.5);
  }

  // 지금 말을 건 학생 (여럿이면 먼저 온 학생 · 이 화면의 내가 이야기하는 중이면 나를 본다). 소식이 끊긴 학생은 뺀다
  function talkerOf(cat) {
    const now = performance.now();
    let first;
    for (const [sid, t] of cat.talkers) {
      if (t.until < now) { cat.talkers.delete(sid); continue; }
      const c = env.charOf?.(sid);
      if (c && myTalk?.cat === cat && myTalk.who === c) return c;
      first ??= people.includes(c) ? c : t; // 멀어서 이 화면에 없는 학생이면 서버가 알려 준 자리 { x, z } 를 본다
    }
    return first;
  }
  // 학생이 가까이 와서 H 로 말을 걸었다 (서버 catGreet → 맡은 화면): 하던 것을 멈추고 돌아서서 기다린다
  // how 'hold': 이야기하는 동안 4초마다 온다 · 'bye': 이야기가 끝났다. 삐쳤거나 달아나는 중이면 흥 하고 거절한다 (catNo → 그 학생의 대화창이 닫힌다)
  function greetIn([i, sid, how, x, z]) {
    const cat = cats[i];
    if (!cat || !host || !Number.isFinite(x) || !Number.isFinite(z)) return;
    if (how === 'wake') { // 그 학생의 메인 퀘스트를 맡았는데 자고 있다: 깨어 나와 한동안 안 잔다
      cat.awake = performance.now() + AWAKE;
      if (cat.mode === 'nap') wake(cat);
      return;
    }
    if (how === 'bye') {
      if (!cat.talkers.delete(sid) || cat.mode !== 'look' || talkerOf(cat)) return;
      if (!sitting(cat)) play(cat, ANIM.WAVE);
      cat.lookLeft = CHAT.bye;
      return;
    }
    if (cat.mode === 'hurt' || cat.mode === 'nap' || cat.sulk > 0 || cat.plan?.kind === 'flee') {
      cat.talkers.delete(sid);
      if (cat.mode !== 'nap') say(cat, pick(cat.mood.sulky), 2);
      env.send?.('catNo', [i, sid]);
      return;
    }
    cat.talkers.set(sid, Object.assign(cat.talkers.get(sid) ?? {}, { until: performance.now() + HOLD, x: x / 100, z: z / 100 })); // 같은 것을 이어 쓴다: 바뀌면 다시 손을 흔든다
    const who = talkerOf(cat);
    if (cat.mode === 'look' && cat.look === who) return;
    if (cat.mode !== 'look') cat.resume = cat.mode; // 이야기 뒤 하던 일로 (resume)
    Object.assign(cat, { mode: 'look', look: who, giving: null, chasing: false, lookLeft: 1, lookFor: 1 });
    quitChat(cat);
    if (people.includes(who)) cat.near.add(who); // 이야기했으니 곧바로 또 인사하지는 않는다
    if (!sitting(cat)) play(cat, ANIM.WAVE);
  }

  // ── 이 화면에서 내가 이야기하는 고양이 (client/src/talk.js · main.js talkCat) ──
  // 따르는 화면이어도 이야기하는 동안은 그 자리에 서서 나를 본다 (맡은 화면이 멈춰 줄 때까지 걸어가 버리거나 다른 친구를 보지 않게)
  function talkWith(i, who) {
    myTalk = who ? { cat: cats[i], who } : null;
    if (myTalk && !host && !SEATED.has(myTalk.cat.char.anim)) myTalk.cat.char.setAnim(ANIM.IDLE);
  }
  function faceMine({ char }) {
    const want = faceTo(myTalk.who.x - char.x, myTalk.who.z - char.z);
    if (!SEATED.has(char.anim)) char.targetRot = want;
    return THREE.MathUtils.clamp(wrap(want - char.root.rotation.y), -HEAD_TURN, HEAD_TURN);
  }
  const asleep = (i) => napping(cats[i].char.x, cats[i].char.z);
  const wakeAt = (i) => { const { x, z } = napDoor(cats[i]); return { x, z }; }; // 자는 고양이가 깨면 나올 문 앞
  const gesture = (i) => { if (!SEATED.has(cats[i].char.anim)) play(cats[i], ANIM.TALK); }; // 한 줄 말할 때마다 손짓
  // 고양이가 정말로 있는 자리까지의 거리 (따르는 화면에서는 세워 둔 자리가 아니라 받은 자리로)
  const apart = (i, x, z) => { const at = (!host && cats[i].net) || cats[i].char; return Math.hypot(at.x - x, at.z - z); };
  const greeting = (i) => pick(dutyAt(i) ? POST_SAY.serve : cats[i].mood.greet);
  const story = (i) => [...(Math.random() < 0.4 ? [pick(cats[i].mood.mutter)] : []), ...pick(ME_TALKS)];

  // 이 자리에서 reach(m) 안의 가장 가까운 고양이 번호 (보이는 맵에 있는 것만 · 없으면 -1)
  // wanted(i): 지금 할 이야기가 있는 고양이면 몇 m 더 가까운 것으로 칠지 (여럿이 몰려 있을 때 옆 고양이가 대신 대답하지 않게)
  function nearCat(x, z, reach, wanted) {
    let best = -1, bd = Infinity;
    cats.forEach(({ char }, i) => {
      const d = Math.hypot(char.x - x, char.z - z);
      const at = d - (wanted?.(i) ?? 0);
      if (d < reach && at < bd && char.root.parent?.visible) { bd = at; best = i; }
    });
    return best;
  }

  // i 번 고양이가 일하는 중이면 (onShift) { home: 건물 id, open: 여는 창 종류 } (아니면 null): 말을 걸면 건물 창 고르기
  // 일하는 중: 제자리에 있거나, 가게 안이 있는 건물이면 그 가게 안 어디든 (자리로 걸어가는 중이어도 손님을 받는다)
  const onShift = (c) => atPost(c) || (!!postOf(c) && !!VISITS[c.home] && roomAt(c.char.x, c.char.z) === VISITS[c.home].lot);
  const dutyAt = (i) => {
    const c = cats[i];
    if (!c || !onShift(c)) return null;
    const more = postOf(c)[4];
    return { home: c.home, open: more && 'open' in more ? more.open : CAT_POSTS[c.home].open ?? null }; // 자리마다 다른 창 (마을회관 안 창구는 없음)
  };

  // 이 건물 담당 고양이가 하나라도 일하는 자리에 있나 (없으면 계산대·작업대가 무인 판매기)
  const onDuty = (home) => cats.some((c) => c.home === home && onShift(c));

  return { group, cats, update, bonk, setHost, syncIn, nearIn, sayIn, throwIn, gaveIn, greetIn, talkWith, gesture, apart, greeting, story, nearCat, asleep, wakeAt, birdOn, birdOff, perchOk, dutyAt, onDuty };
}
