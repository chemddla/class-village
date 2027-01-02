// 깊은 숲 필드보스 (shared/forest.js FOREST_BOSSES): 물감통 대장(mulgam) · 늑대 우두머리(udu)
// 숲 던전 보스도 같은 틀: 도토리 굴의 대왕 다람쥐(daram) · 엄마곰의 굴의 엄마곰(eomgom) (shared/dungeon.js DUNGEONS · 던전에서는 쓰러지면 다시 나오지 않음)
// 철필통대장(chul.js createChulBoss)과 같은 방식: 제자리에서 잠 → 맞거나 가까이 오면 깨어남 → 싸움터(arena) 안에서 싸움
// → 모두 싸움터를 벗어나면 제자리로 돌아가 체력이 서서히 참 → 쓰러지면 RESPAWN 초 뒤 다시 나타남
// 큰 공격은 바닥에 먼저 빨간 예고(부채꼴·직선·원)가 차오르고, 다 차는 순간 닿는다. 닿았는지는 화면마다 자기 캐릭터만 본다 (onAttack)
// 함께 보기: 서버가 맡긴 화면 하나가 패턴을 고르고(syncOut), 다른 화면은 받은 동작을 같은 때 튼다(syncIn). 졸개 부르기는 서버 bossSpill 로 모두 같이
// 안개 늪 필드보스 늪지기 만년필(manyeon)도 같은 틀 (shared/swamp.js SWAMP_BOSS)
// 몸·동작 자세는 mulgam.js · udu.js · daram.js · eomgom.js · manyeon.js (forestkit.js 공용 틀)
// 보스마다 저만의 기술 (몸 동작은 각 몸 파일의 동작 표에, 닿는 때도 그 표의 값을 같이 쓴다):
//   물감통 대장 무지개 붓질(stroke) · 늑대 우두머리 사냥 몰이(dash 를 chain 번 이어서) · 늪지기 만년필 먹물 줄(ink: 돌진한 길에 남음)과 먹물 방울(splat)
//   왕악어 잠수 기습(dive) · 대왕 다람쥐 볼주머니 연발(volley) · 엄마곰 땅울림 세 겹(quake)
//   왕두꺼비 혀 낚아채기(tongue: 끌어와 물기) · 뛰어 덮치기(flop: 진흙탕이 남음) · 귀샘 독(ooze: 독 안개, 중독)
//   파라오 고양이 황금 털실 공(ball) · 한낮의 해(sun: 기둥 그림자만 안전, sungimmick.js)
//   나침반 소라게 나침반 파도(tide: 바늘이 멈춘 쪽 반원) · 줄자 모래지렁이 줄자 뻗기(stretch: 5·10·15m 가운데 불러 준 만큼만)·솟구치기(dive) · 사막 보스는 정해진 체력에서 기믹(gimmick, bossgimmick.js)
// 상태 이상 (onStatus): 늑대 우두머리·왕악어 물기 출혈 · 엄마곰 땅울림 기절 · 만년필 먹물 방울과 물감통 뿌리기 시야 가림 · 다람쥐 도토리 어질어질 · 왕두꺼비 독 안개 중독
import * as THREE from 'three';
import { curveDrop, blobGeometry, footShadow, footMask } from '../materials.js';
import { outBack } from './forestkit.js';
import { groundMark, shape, warning, warnMat, FAN_HALF } from './groundmark.js';
import { LUMPS } from './poof.js';
import { monsterStats, defCut, STATUS, MONSTERS } from '../../../shared/world.js';
import { syncToon, batchRigid, lodPairs } from '../villager/toon.js';
import { disposeTree } from '../villager/textures.js';
import { FX } from '../fx.js';
import { COMMON_MOTIONS } from './forestkit.js';
import { createMulgam, MULGAM_MOTIONS, PAINTS } from './mulgam.js';
import { createUdu, UDU_MOTIONS } from './udu.js';
import { createDaram, DARAM_MOTIONS } from './daram.js';
import { createEomgom, EOMGOM_MOTIONS } from './eomgom.js';
import { createManyeon, MANYEON_MOTIONS } from './manyeon.js';
import { createAkeo, AKEO_MOTIONS } from './akeo.js';
import { createDukkeobi, DUKKEOBI_MOTIONS } from './dukkeobi.js';
import { createSorage, SORAGE_MOTIONS } from './sorage.js';
import { createJulja, JULJA_MOTIONS, JULJA_SIZE } from './julja.js';
import { createGaemi, GAEMI_MOTIONS } from './gaemi.js';
import { createSphinx, SPHINX_MOTIONS } from './sphinx.js';
import { createParao, PARAO_MOTIONS } from './parao.js';
import { createSilo, SILO_MOTIONS, SILO_NOTES } from './silo.js';
import { createIlgak, ILGAK_MOTIONS } from './ilgak.js';
import { createMaemeo, MAEMEO_MOTIONS } from './maemeo.js';
import { createYeonyong, YEONYONG_MOTIONS } from './yeonyong.js';
import { createPit } from './pitgimmick.js';
import { createSun } from './sungimmick.js';
import { createTemp } from './tempgimmick.js';
import { createOncheon, ONCHEON_MOTIONS } from './oncheon.js';
import { PARAO_ROOM } from '../../../shared/dungeon.js';
import { createSandFlow, flowPull } from './sandflow.js';
import { createGimmick, floatText, DIRS, dirOf } from './bossgimmick.js';

const PI = Math.PI;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const SCALE = 1.5 * 1.7 * 2; // plaza-monsters 의 SCALE (시안 단위 → m)
const OUTLINE_SCALE = 0.65;
const REGEN = 0.06; // 싸우지 않는 동안 1초에 최대 체력의 이만큼 참
const SLEEP_AFTER = 15; // 이만큼(초) 싸우지 않으면 다시 잠
const RESPAWN = 300; // 쓰러진 뒤 다시 나타나기까지 (초) · 2026-12-31 180 → 300: 경험치를 두 배쯤 올린 만큼 (같은 레벨 보스 둘을 번갈아 잡아 레벨이 이야기를 앞서가지 않게)
const FLINCH_GUARD = 3; // 한 번 움찔한 뒤 이 동안은 맞아도 움찔하지 않음
const WAKE_NEAR = 4; // 몸 가장자리에서 이만큼 안으로 오면 깸
const BLEND = 0.18; // 동작이 바뀔 때 앞 자세에서 스르륵 넘어감 (plaza-monsters 와 같음)
const BOSS_STATES = ['sleep', 'wake', 'fight', 'return', 'awake', 'dead', 'gone']; // 주고받는 상태 번호

// 보스마다: 몸 · 크기(plaza SCALE 배) · 몸 반지름(m) · 빠르기 · 동작 표 · 화난 단계 체력 · 졸개
export const FOREST_BOSS_SPECS = {
  mulgam: {
    create: createMulgam, motions: MULGAM_MOTIONS, size: 2.6, bodyR: 0.95, speed: 1.6, home: 2.6,
    reach: 1.9, // 붓 휘두르기: 몸 가장자리에서 이만큼 · 앞쪽
    spray: 7.5, // 물감 뿌리기 부채꼴 길이 (m)
    splat: { n: 3, r: 1.8, life: 8, tick: 1, fly: 0.6 }, // 물감 던지기: 웅덩이 수 · 반지름 · 남는 시간 · 밟으면 아픈 간격 · 날아가는 시간 (초)
    phaseHp: 0.5, // 체력 절반 아래: 화나서 와르르 쏟기를 씀
    minions: ['kkreyong', 'gaeguri'], spillN: 3,
    slow: 2.5,
    sprayBlind: 2, // 물감 뿌리기를 뒤집어쓰면 앞이 잘 안 보임 (초)
    // 무지개 붓질: 붓으로 세 줄을 부채처럼 차례로 긋는다 (줄마다 다른 물감 · 맞으면 느려짐). hits: 줄마다 닿는 때 (몸 동작 표와 같은 값)
    // 화나면(rageHits) 다섯 줄을 더 촘촘히
    stroke: { len: 10, halfW: 1.0, spread: 0.5, hits: MULGAM_MOTIONS.stroke.hits, rageHits: MULGAM_MOTIONS.strokeRage.hits, rageSpread: 0.36, mul: 0.9, slow: 1.5 },
    rageBody: { stroke: 'strokeRage' }, // 화나면 몸 동작을 이것으로 (붓 휘두르는 박자가 다르다)
    style: 'keep', keep: 5.5, // 걸음: 거리를 두는 화가 (가까이 오면 뒤뚱뒤뚱 물러나고, 붓이 닿을 만큼 붙으면 휘두름)
    rageLife: 1.5, // 화나면 웅덩이가 이만큼 배로 오래 남음
  },
  udu: {
    create: createUdu, motions: UDU_MOTIONS, size: 3.2, bodyR: 1.4, speed: 2.4, home: 3.2, // 숲 늑대(1.25)보다 훨씬 큰 우두머리: 서면 주민 키를 넘음
    reach: 1.6, // 물기
    dash: { len: 14, halfW: 1.8, st: { bleed: 1 } }, // 달려들기: 길이 · 맞는 반폭 (m) · 큰 몸통만큼 · 맞으면 물려서 출혈 (st: shared/monskill.js 와 같은 꼴)
    tailR: 5.6, // 꼬리 휘감기 둘레 (큰 몸·긴 꼬리만큼)
    phaseHp: 0.3, // 체력 30% 아래: 더 빨라짐
    howlHp: 0.75, // 이 아래로 떨어지면 울부짖어 늑대 둘을 부름
    minions: ['neukdae'], spillN: 2,
    rage: 1.4, // 화나면 빠르기 배수
    chain: [1, 2], // 사냥 몰이: 달려들기가 끝나면 다시 노려 또 달려든다 · howlHp 아래면 [0] 번 더, 화나면 [1] 번 더
    style: 'circle', prowlR: 5, // 걸음: 상대 둘레 prowlR m 를 맴돌며 노리다 파고들어 묾
    bleed: { chance: 0.5, time: 4 }, // 물기에 맞으면 이 확률로 출혈 (time 초)
  },
  // 안개 늪 필드보스 (shared/swamp.js SWAMP_BOSS): 땅에 먹물로 글씨를 쓰는 펜 (콕 찌르기 · 줄 긋기 돌진(먹물 줄) · 먹물 방울 · 빙글 휘두르기 · 먹물 벼루 부르기)
  manyeon: {
    create: createManyeon, motions: MANYEON_MOTIONS, size: 2.4, bodyR: 1.0, speed: 2.0, home: 3,
    reach: 1.8, // 펜촉 찌르기 (긴 펜촉이라 늑대보다 조금 멀리)
    far: 14,
    dash: { len: 14, halfW: 1.2 }, // 줄 긋기 돌진
    tailR: 4.6, // 뚜껑 꼬리 휘두르기 둘레 (몸이 길다)
    phaseHp: 0.3, rage: 1.3,
    howlHp: 0.5, // 이 아래로 떨어지면 잉크를 뿜어 먹물 벼루 둘을 부름
    minions: ['meok'], spillN: 2,
    ink: { life: 7, halfW: 0.9, tick: 0.8, mul: 0.35, slow: 1.2 }, // 먹물 줄: 돌진한 길에 먹물이 life 초 남는다 (밟고 있으면 tick 초마다 아프고 느려짐)
    splat: { n: 4, r: 1.6, life: 7, tick: 1, fly: 0.7, color: '#26304a', fx: 'splash' }, // 먹물 방울 던지기: 떨어진 자리에 먹물 웅덩이
    splatBlind: 3, // 먹물 방울이 떨어진 자리에 있으면 먹물이 튀어 앞이 잘 안 보임 (초)
    chain: [0, 1], turn: true, // 꺾어 긋기: 화나면 돌진이 끝나자마자 상대 쪽으로 직각으로 꺾어 한 번 더 (먹물 줄이 ㄱ자로 남음)
  },
  // 안개 늪 던전 '왕악어의 연꽃 늪' 보스 (shared/dungeon.js DUNGEONS[2]): 느릿느릿 기다리는 매복꾼
  // 물기 · 잠수 기습(주 기술) · 꼬리는 뒤나 옆에 선 학생에게만 · 화나면 데굴데굴 돌진이 더해지고 더 자주 잠수
  akeo: {
    create: createAkeo, motions: AKEO_MOTIONS, size: 2.4, bodyR: 1.0, speed: 1.8, home: 3,
    reach: 1.7, // 물기 (주둥이가 길어 조금 멀리)
    far: 12,
    dash: { len: 12, halfW: 1.3 }, // 데굴데굴 돌진
    tailR: 4.8, // 긴 꼬리 휘두르기 둘레
    phaseHp: 0.3, rage: 1.35, // 체력 30% 아래: 화나서 빨라짐
    // 잠수 기습: sink 초 동안 늪 속으로 가라앉고(맞지 않음) → chase 초 동안 물결만 상대를 따라옴 → lock 초 멈춰 예고가 차오름 → 쾅 솟아 물기 (둘레 r)
    bleed: { chance: 0.5, time: 4, dive: 5 }, // 물기에 맞으면 이 확률로 출혈 · 잠수 기습에 맞으면 늘 (dive 초)
    dive: { sink: AKEO_MOTIONS.dive.sink, chase: 2.6, lock: 0.8, speed: 3.2, depth: 3, r: 3.2, mul: 1.5, cool: 14, hp: 1 }, // sink + chase + lock = 몸 동작 hit
  },
  daram: {
    create: createDaram, motions: DARAM_MOTIONS, size: 2.4, bodyR: 1.0, speed: 2.0, home: 3,
    reach: 1.6, // 할퀴기
    far: 14, // 이만큼 안이면 큰 공격 (도토리 던지기·구르기)
    splat: { n: 5, r: 1.5, fly: 0.8, pool: false }, // 도토리 던지기: 도토리 다섯이 날아와 떨어진 자리 둘레가 아픔 (웅덩이는 없음)
    dash: { len: 12, halfW: 1.4 }, // 데굴데굴 구르기
    phaseHp: 0.5, // 체력 절반 아래: 화나서 더 자주 (cool)
    // 숨기: 체력이 hp 아래면 cool 초마다 더미 piles 개 가운데 하나에 숨는다. 학생이 더미에 find m 안으로 다가가면 더미가 부서진다
    // (빈 더미면 도토리가 쏟아져 아픔 · 숨은 더미면 들켜서 어질어질). time 초 안에 못 찾으면 쾅 튀어나와 둘레 popR m 가 아픔
    hide: { piles: 3, time: 10, find: 1.7, popR: 3.6, cool: 26, hp: 0.75, warn: 1.2 },
    // 볼주머니 연발: 도토리를 하나씩 gap 초 간격으로, 쏘는 순간 상대가 선 자리에 (계속 움직여야 피함)
    volley: { n: DARAM_MOTIONS.volley.n, rage: DARAM_MOTIONS.volleyRage.n, start: DARAM_MOTIONS.volley.start, gap: DARAM_MOTIONS.volley.gap, rageGap: DARAM_MOTIONS.volleyRage.gap, fly: 0.7, r: 1.3, mul: 0.7 }, // 화나면 rage 알을 rageGap 간격으로
    rageBody: { volley: 'volleyRage' },
    dizzy: 1.8, // 도토리에 맞으면 어질어질 (초): 걷는 방향이 비틀거림
    style: 'hitrun', backT: 0.9, // 걸음: 할퀴고 나면 뒤로 폴짝폴짝 물러남
  },
  eomgom: {
    create: createEomgom, motions: EOMGOM_MOTIONS, size: 2.8, bodyR: 1.2, speed: 1.3, home: 2.5,
    reach: 1.9, // 앞발 치기
    far: 13,
    spray: 6.5, sprayMul: 1.8, // 앞발 내려찍기: 앞쪽 부채꼴 길이 · 아픔 배수 (한 대가 아프다)
    roar: { r: 7, slow: 2.5 }, // 포효: 둘레 · 느려지는 시간
    splat: { n: 6, r: 1.6, fly: 1.0, pool: false, rain: true }, // 도토리 비: 하늘에서 곧장 떨어짐
    phaseHp: 0.3, phaseKey: 'call', // 체력 30% 아래: 애기곰을 부름 (onCall)
    // 땅울림 세 겹: 안쪽 원 → 가운데 띠 → 바깥 띠 순서로 땅이 울린다 (이미 울린 안쪽으로 파고들면 피함)
    quake: { rings: [3.5, 7, 10.5], hits: EOMGOM_MOTIONS.quake.hits, mul: 1.2, stun: 0.6 }, // 맞으면 stun 초 휘청 (기절)
    combo: { roar: 'quake' }, // 화나면 포효가 끝나자마자 땅울림으로 이어짐 (느려진 채로 피해야 함)
  },
  // 안개 늪 필드보스 왕두꺼비 (shared/swamp.js SWAMP_TOAD): 연못가에 눌러앉아 기다리는 큰 두꺼비
  // 멀리 있으면 혀로 낚아채 끌어와 묾 · 뛰어올라 덮침 (진흙탕이 남음) · 곁에 오래 붙어 있으면 귀샘 독 안개 (중독) · 개굴개굴 합창으로 개굴이를 부름
  dukkeobi: {
    create: createDukkeobi, motions: DUKKEOBI_MOTIONS, size: 3, bodyR: 1.2, speed: 1.0, home: 2.2,
    reach: 1.5, // 물기
    far: 13,
    phaseHp: 0.3, rage: 1.3, // 체력 30% 아래: 왕관 혹이 붉어지고 빨라짐
    howlHp: 0.5, // 이 아래로 떨어지면 개굴개굴 합창으로 개굴이 셋을 부름
    minions: ['gaeguri'], spillN: 3,
    // 혀 낚아채기: 앞으로 len m 줄 (반폭 halfW) · 맞으면 입 앞 pull m 까지 끌려오고, 곧바로 물기로 이어짐 (comboAll)
    // 화나면(tongueRage) 왼쪽·오른쪽으로 두 번 (yaw 만큼 벌려서)
    tongue: { len: 8.5, halfW: 0.75, pull: 0.9, mul: 0.6, hits: DUKKEOBI_MOTIONS.tongueRage.hits, yaw: DUKKEOBI_MOTIONS.tongueRage.yaw },
    // 뛰어 덮치기: 상대가 선 자리(가장 멀리 max m)로 뛰어올라 둘레 r m 를 덮침 · 내려앉은 둘레에 진흙탕 셋 (밟으면 느려짐) · 화나면 chain 번 더 이어 뜀
    flop: { max: 10, r: 3.2, mul: 1.4, chain: 2 },
    splat: { n: 3, r: 1.5, life: 7, tick: 0.6, fly: 0.01, color: '#8a7048', alpha: 0.55, fx: 'dust', slow: 1.2 }, // alpha: 진하면 땅에 구멍 난 것처럼 보여 옅게 // 진흙탕 (덮치기가 만든다)
    // 귀샘 독: 둘레 r m 에 독 안개가 life 초 남는다 · 안에 있으면 tick 초마다 중독이 다시 걸림 (poison 초 · 피해는 중독으로만)
    ooze: { r: 4.5, life: 5, tick: 1, poison: 4, near: 3.5, cool: 10 }, // cool: 한 번 뿜고 다음까지 (초)
    rageBody: { tongue: 'tongueRage' },
    comboAll: { tongue: 'bite' }, // 화나지 않아도 늘 (혀에 끌려온 학생을 덥석)
    // 몸 동작의 큰 순간마다 효과 (초, 이름): 뛰어오름 · 개굴 울음 고리 · 화나서 발 구르기 · 붉은 고리 · 독 뿜기
    beats: {
      flop: [[DUKKEOBI_MOTIONS.flop.jump[0], 'lift']], hop: [[DUKKEOBI_MOTIONS.hop.jump[0], 'lift'], [DUKKEOBI_MOTIONS.hop.jump[1], 'thud']],
      howl: [[0.55, 'croak'], [1.22, 'croak'], [1.92, 'croak']], phase: [[0.5, 'stomp'], [0.9, 'stomp'], [1.05, 'rage']], ooze: [[0.5, 'brew'], [DUKKEOBI_MOTIONS.ooze.hit, 'mist']],
    },
    style: 'sit', sit: 7, hopFar: 12, hopLen: 5, // 걸음: sit m 안이면 눌러앉아 노려봄 · 멀면 엉금엉금 · hopFar m 보다 멀면 폴짝 (hopLen m)
  },
  // 모래바람 사막 어귀 필드보스 나침반 소라게 (shared/desert.js DESERT_CRAB · docs/사막_몬스터_설계.md 2-1): 방향을 읽는 보스
  sorage: {
    dust: 'sandpuff', create: createSorage, motions: SORAGE_MOTIONS, size: 2.6, bodyR: 1.15, speed: 1.7, home: 2.6,
    reach: 1.8, // 큰 집게
    far: 13,
    dash: { len: 11, halfW: 1.4 }, // 껍데기 구르기
    splat: { n: 4, r: 1.6, life: 6, tick: 0.6, fly: 0.7, color: '#9fdcf5', alpha: 0.6, fx: 'splash', slow: 1.2, slowMsg: '물웅덩이에 빠졌어요! 잠깐 느려져요' }, // 물거품
    // 나침반 파도: spin 초 동안 바늘이 돌다 상대가 선 쪽 방위에 멈추고, 그쪽 반원 r m 로 파도 (반대쪽으로 넘어가면 삶) · 화나면 chain 번 더
    tide: { r: 10, mul: 1.4, chain: 1, off: 0.2 }, // off: 이 확률로 옆 방위 (늘 제 쪽만은 아니게)
    phaseHp: 0.35, rage: 1.3, // 체력 35% 아래: 빨라짐
    howlHp: 0.5, minions: ['ttat'], spillN: 2, minionLv: 42, // 스포이트 땃쥐 둘
    // 껍데기 나침반: 체력 70% · 35%. 껍데기 속에서는 한 대에 1. 바늘 방위 ±half 안에서 need 대 → 금, 금이 needles 개면 뒤집혀 down 초 무너짐
    gimmick: { kind: 'compass', at: [0.7, 0.35], time: 24, spin: 0.8, half: PI / 4 + 0.09, need: 3, needles: 3, down: 6, downMul: 1.5, letterR: 6.6, burst: { r: 6, mul: 1.2 },
      hint: '껍데기 속에 숨었어요! 바늘이 가리키는 쪽에서 때려요', downHint: '소라게가 뒤집혔어요! 지금 마음껏 때려요', failMsg: '물이 터졌어요!' },
  },
  // 모래바람 사막 골짜기 필드보스 줄자 모래지렁이 (shared/desert.js DESERT_WORM · 문서 2-2): 길이를 읽는 보스
  julja: {
    dust: 'redpuff', create: createJulja, motions: JULJA_MOTIONS, size: JULJA_SIZE, bodyR: 1.05, speed: 1.8, home: 2.8,
    reach: 1.7, // 쇠고리 물기
    far: 16,
    bleed: { chance: 0.5, time: 4 },
    // 땅속 솟구치기: 모래가 불룩하게 따라오다 멈추고 lock 초 뒤 솟음 · 화나면 chain 번 더
    dive: { sink: JULJA_MOTIONS.dive.sink, chase: 2.4, lock: 0.8, speed: 3.3, depth: 3, r: 3.2, mul: 1.5, cool: 13, hp: 1, fx: 'redsand', chain: 1 },
    // 줄자 뻗기: lens 가운데 하나를 머리 위에 알리고 꼭 그만큼만 뻗음 (반폭 halfW) → 되감을 때 줄 위(반폭 reelW)에 있으면 끌려옴 · 화나면 chain 번 더
    stretch: { lens: [5, 10, 15], halfW: 1.0, mul: 1.3, reelW: 0.8, reelMul: 0.6, pull: 1.0, chain: 1 },
    phaseHp: 0.35, rage: 1.25,
    howlHp: 0.5, minions: ['sapo'], spillN: 2, minionLv: 45, // 사포 가오리 둘
    // 눈금 밟기: 체력 70% · 35%. len m 줄자로 드러누움(lay 초) → 불러 준 눈금 ±near m, 옆으로 side m 안에 stay 초 서면 못이 박힘. n 개 모두 박으면 무너짐
    gimmick: { kind: 'tape', at: [0.7, 0.35], time: [14, 20], n: [2, 3], len: 12, lay: 1.0, near: 0.7, side: 1.2, stay: 1.5, down: 6, downMul: 1.5, burst: { halfW: 2, mul: 1.2 },
      hint: '줄자로 드러누웠어요! 불러 주는 길이의 눈금을 밟고 서 있어요', downHint: '줄자가 못 박혀 되감지 못해요! 지금 마음껏 때려요', failMsg: '촤르륵! 줄자에 끌려갔어요' },
  },
  // 모래바람 사막 유적 필드보스 수수께끼 스핑크스 (shared/desert.js DESERT_SPHINX · 문서 2-3): 문제를 푸는 보스. 문제를 읽어야 하므로 졸개는 없다
  sphinx: {
    dust: 'sandpuff', create: createSphinx, motions: SPHINX_MOTIONS, size: 3.3, bodyR: 1.5, speed: 1.1, home: 2.6,
    reach: 1.7, // 앞발 톡
    far: 15,
    spray: 6.5, sprayMul: 1.6, // 앞발 쿵
    roar: { r: 7, slow: 2.5, msg: '하아아암… 모래 하품에 잠깐 느려져요', fx: 'sand' }, // 모래 하품
    splat: { n: 6, r: 1.6, fly: 1.0, pool: false, rain: true, look: 'feather' }, // 돌 깃털 비
    phaseHp: 0.5, // 체력 절반 아래: 땅울림이 더해짐
    quake: { rings: [3.5, 7, 10.5], hits: SPHINX_MOTIONS.quake.hits, mul: 1.2, stun: 0.6 },
    // 수수께끼: 체력 75 · 50 · 25%. 앞쪽 far m 에 답 발판 셋(반지름 r, 사이 gap) → time 초 뒤 절반 이상이 맞히면 무너지고, 문턱마다 기술 하나(돌 깃털 비 · 모래 하품 · 땅울림)를 잃음. 틀린 학생은 mul 배로 한 대 (쓰러지지는 않음)
    gimmick: { kind: 'riddle', at: [0.75, 0.5, 0.25], time: 12, far: 8, r: 2.5, gap: 6, cap: 0, mul: 0.8, down: 6, downMul: 1.5 },
  },
  // 눈꽃 설산 자작나무 빈터 필드보스 실로폰 큰사슴 (shared/mountain.js MOUNT_BOSSES · docs/설산_사냥터_설계.md 4-1): 차례를 기억하는 보스. 차례를 외워야 하므로 졸개는 없다
  silo: {
    dust: 'snowpuff', create: createSilo, motions: SILO_MOTIONS, size: 2.9, bodyR: 1.3, speed: 1.5, home: 2.6,
    reach: 1.8, // 뿔로 툭
    far: 14,
    dash: { len: 11, halfW: 1.4 }, // 뿔 들이받기
    quake: { rings: [3, 6, 9], hits: SILO_MOTIONS.quake.hits, mul: 1.2, stun: 0.5 }, // 울림 고리 세 겹
    phaseHp: 0.35, rage: 1.25, // 체력 35% 아래: 빨라짐
    // 메아리 따라 밟기: 체력 70% · 35%. 건반 n 개를 울림(lead 초 뒤 beat 초마다) → 둘레 padR m 의 발판(반지름 r)에 stay 초씩 같은 차례로. 그동안 피해를 받지 않음(cap 0)
    gimmick: { kind: 'echo', at: [0.7, 0.35], time: [20, 26], n: [3, 4], notes: SILO_NOTES, lead: 0.9, beat: 0.9, padR: 9, r: 1.7, stay: 0.8, a0: PI * 0.1, cap: 0, down: 6, downMul: 1.5, burst: { r: 7, mul: 1.2 },
      hint: '큰사슴이 건반을 울려요! 같은 차례로 발판을 밟아요', downHint: '메아리가 되돌아가 큰사슴이 어질해요! 지금 마음껏 때려요', failMsg: '쿵! 울림에 맞았어요' },
  },
  // 눈꽃 설산 꼭대기 눈밭 필드보스 눈꽃 매머드 (shared/mountain.js MOUNT_MAMMOTH · docs/설산_사냥터_설계.md 4-3): 대칭을 맞추는 보스. 모양을 살펴봐야 하므로 졸개는 없다
  maemeo: {
    dust: 'snowpuff', create: createMaemeo, motions: MAEMEO_MOTIONS, size: 3.0, bodyR: 1.6, speed: 1.4, home: 3,
    reach: 2.0, // 코로 툭
    far: 15,
    spray: 7, sprayMul: 1.6, // 엄니 쓸기: 앞 부채꼴
    stroke: { hits: [MAEMEO_MOTIONS.stroke.hit], spread: 0, len: 9, halfW: 1.3, mul: 1.3, fx: 'snowpuff', colors: ['#ff4a3a'] }, // 코 내려치기: 직선 한 줄
    roar: { r: 7, slow: 2.5, fx: 'snowpuff', msg: '눈보라 숨! 몸이 얼어 잠깐 느려져요' }, // 눈보라 숨
    // 눈사태 부르기: 매머드의 북·동·남·서 가운데 한쪽 반원 (상대가 선 쪽, 가끔 옆)에 눈이 덮친다 → 매머드 반대편으로 넘어간다
    tide: { r: 15, mul: 1.3, chain: 0, off: 0.3, word: '눈사태', wait: '우르르…', color: '#7fb6e8', fx: ['snowpuff', 'frost'], wash: ['#ffffff', '#dff3ff'] },
    quake: { rings: [4, 7.5, 11], hits: MAEMEO_MOTIONS.quake.hits, mul: 1.2, stun: 0.5 }, // 쿵쿵 땅울림: 체력 50% 부터
    phaseHp: 0.5, rage: 1.1,
    // 눈 결정 완성하기: 체력 75 · 50 · 25%. 싸움터 가운데에 반지름 R 의 여섯 갈래 결정 → 빈 가지 n 개 끝(padOut m 밖)의 발판 둘(반지름 padR, 좌우 padGap) 가운데 마주 보는 가지와 같은 모양에 stay 초
    // 못 풀면 가지 여섯 방향으로 얼음 가시(spikes): 가지와 가지 사이에 서면 안 맞는다. 그동안 피해를 받지 않음(cap 0)
    gimmick: { kind: 'crystal', at: [0.75, 0.5, 0.25], time: [14, 18, 22], n: [1, 2, 3], R: 8, a0: PI / 6, padOut: 2.4, padR: 1.5, padGap: 2.1, stay: 1.2, cap: 0, down: 6, downMul: 1.5,
      burst: { r: 0, mul: 1.2, spikes: { n: 6, len: 22, halfW: 1.2 } },
      hint: '바닥에 눈 결정이 그려져요! 빈 가지에 마주 보는 가지와 같은 모양을 놓아요', downHint: '눈 결정이 빛나 털의 얼음이 부서졌어요! 지금 마음껏 때려요', failMsg: '쨍! 얼음 가시에 찔렸어요' },
  },
  // 눈꽃 설산 얼음 호수 필드보스 압정 일각고래 (shared/mountain.js MOUNT_WHALE · docs/설산_사냥터_설계.md 4-2): 끌어들이는 보스. 얼음 위로는 윗몸만 나온다
  ilgak: {
    dust: 'snowpuff', create: createIlgak, motions: ILGAK_MOTIONS, size: 3.0, bodyR: 1.4, speed: 1.5, home: 3,
    reach: 2.0, // 뿔 찌르기
    far: 14,
    phaseHp: 0.35, rage: 1.25, // 체력 35% 아래: 빨라지고 솟구치기를 두 번 잇는다 (dive.chain)
    howlHp: 0.5, minions: ['penggwin'], spillN: 3, minionLv: 56, // 실내화 펭귄 셋
    splat: { n: 4, r: 1.7, life: 6, tick: 0.4, fly: 0.7, color: '#bfe6f5', fx: 'splash', alpha: 0.6, slip: true }, // 물 뿜기: 떨어진 자리가 life 초 동안 미끄럽다 (아프지 않음)
    // 얼음 밑 솟구치기: sink 초 잠김 → chase 초 그림자가 따라옴 → lock 초 멈춰 예고 → 솟음 (둘레 r). 평소에도 쓰고, 기믹에서는 이것만 되풀이한다
    dive: { sink: ILGAK_MOTIONS.dive.sink, chase: 1.4, lock: 0.8, speed: 3.4, lure: 9, depth: 4.2, r: 3.2, mul: 1.5, cool: 12, hp: 1, chain: 1 }, // lure: 기믹 동안 그림자가 따라오는 빠르기 (멀리 있는 금 간 판까지 닿게), // sink + chase + lock = 몸 동작 hit
    // 금 간 얼음으로 끌어들이기: 체력 70% · 35%. 금 간 판 n 장(반지름 plateR, 가운데 둘레 ringR m)을 솟구치기로 깨게 한다. 그동안 피해를 받지 않음(cap 0)
    gimmick: { kind: 'lure', at: [0.7, 0.35], time: [26, 32], n: [2, 3], plateR: 2.5, slack: 0.7, ringR: 10, cap: 0, down: 6, downMul: 1.5, burst: { r: 8, mul: 1.2 },
      hint: '고래가 얼음 밑으로 숨었어요! 금 간 얼음 위에 서서 그림자를 끌어들여요', downHint: '뿔이 얼음에 끼었어요! 지금 마음껏 때려요', failMsg: '철썩! 물기둥에 맞았어요' },
  },
  // 바람 끝 둥지 보스 연 꼬리 용 (shared/dungeon.js DUNGEONS[6] · docs/설산_사냥터_설계.md 5-2): 바람을 읽는 보스. 줄이 끊어져 떠밀려 온 연
  yeonyong: {
    dust: 'snowpuff', create: createYeonyong, motions: YEONYONG_MOTIONS, size: 3.0, bodyR: 1.5, speed: 1.7, home: 3,
    reach: 2.2, // 꼬리 찰싹
    far: 16,
    stroke: { len: 10, halfW: 1.0, spread: 0.5, hits: YEONYONG_MOTIONS.stroke.hits, rageHits: YEONYONG_MOTIONS.stroke.rageHits, rageSpread: 0.36, mul: 1.1, fx: 'frost', colors: ['#ff4a3a'] }, // 찬 숨: 세 갈래가 차례로, 화나면 다섯
    tailR: 6, // 꼬리 휘감기: 긴 꼬리가 둘레를 한 바퀴 쓴다
    // 돌풍: 용의 북·동·남·서 가운데 한쪽 반원에 바람이 몰아쳐 push m 밀려난다 → 용 반대편으로 넘어간다
    tide: { r: 12, mul: 1.0, chain: 0, off: 0.3, push: 5, word: '돌풍', wait: '휘이이…', color: '#7fb6e8', fx: ['snowpuff', 'frost'], wash: ['#ffffff', '#dff3ff'] },
    phaseHp: 0.3, rage: 1.2, // 체력 30% 아래: 빨라지고 찬 숨이 다섯 갈래
    howlHp: 0.5, minions: ['agiyong'], spillN: 2, // 종이접기 새끼용 둘
    last: { text: '줄을 묶어 줘서 고마워!', from: 0.7, to: 1.95 }, // 진 뒤에 하는 말
    // 바람을 마주 보고 감기: 체력 75 · 50 · 25%. 하늘로 떠올라 피해를 받지 않음(cap 0) → 방 가운데 깃발을 읽고 바람이 불어오는 쪽 얼레(가운데에서 padR m, 반지름 r)에 stay 초. need: 난이도마다 감을 수
    gimmick: { kind: 'reel', at: [0.75, 0.5, 0.25], time: 20, need: [1, 2, 2, 2], padR: 10, r: 1.6, stay: 1.5, cap: 0, down: 7, downMul: 1.5, burst: { r: 6, mul: 1.2 },
      hint: '용이 하늘로 떠올랐어요! 깃발을 보고 바람이 불어오는 쪽 얼레를 감아요', downHint: '줄이 감겨 용이 끌려 내려왔어요! 지금 마음껏 때려요', failMsg: '쾅! 내리꽂는 용에 맞았어요' },
  },
  // 모래시계 굴 보스 모래시계 개미귀신 (shared/dungeon.js DUNGEONS[3] · 문서 3-1): 개미지옥 한가운데에 묻혀 움직이지 않음. 모래 방향을 읽는 보스
  gaemi: {
    dust: 'sandpuff', create: createGaemi, motions: GAEMI_MOTIONS, size: 3.2, bodyR: 1.5, speed: 0, home: 3,
    reach: 1.6, // 집게턱 (가운데에서 3m 쯤)
    far: 16,
    style: 'still', // 걸음: 제자리에서 상대 쪽으로 돌기만
    splat: { n: 5, r: 1.7, life: 2.5, tick: 0.8, fly: 0.7, color: '#c99a58', alpha: 0.6, fx: 'sand', slow: 0.8, slowMsg: '모래에 발이 푹! 잠깐 느려져요', land: 0.9 }, // 모래 끼얹기 (land: 떨어지는 순간 아픔)
    splatBlind: 2, blindMsg: '눈에 모래가 들어갔어요! 앞이 잘 안 보여요',
    // 모래시계 뒤집기: 번갈아 안으로(가운데 inR m 안이 아픔) · 밖으로(벽 둘레 edge m 가시가 아픔) v m/초로 끌림. tick 초마다 mul 배 · 화나면 rageCool 초마다
    flip: { cool: 18, rageCool: 10, v: 1.9, inR: 5, edge: 2, tick: 1, mul: 0.5 },
    phaseHp: 0.3,
    howlHp: 0.5, minions: ['jeongal'], spillN: 2, minionLv: 44, // 컴퍼스 전갈 둘
    gimmick: { kind: 'pit', at: 10, padR: 1.6, stay: 1.2, need: 3, needEasy: 2, buried: 0.7, down: 7, downMul: 1.5, downHint: '개미귀신이 모래에서 밀려나왔어요! 지금 마음껏 때려요' },
  },
  // 모래 피라미드 보스 파라오 고양이 (shared/dungeon.js DUNGEONS[4] · 문서 3-2): 손님을 시험하는 고양이 왕. 거울을 돌려놓고 그림자에 숨는 보스
  parao: {
    dust: 'sandpuff', create: createParao, motions: PARAO_MOTIONS, size: 2.9, bodyR: 1.1, speed: 1.7, home: 3,
    reach: 1.7, // 지팡이 톡
    far: 14,
    // 햇살 긋기: 빛줄기 세 갈래(화나면 다섯)가 차례로
    stroke: { len: 10, halfW: 0.9, spread: 0.5, hits: PARAO_MOTIONS.stroke.hits, rageHits: PARAO_MOTIONS.strokeRage.hits, rageSpread: 0.36, mul: 0.9, slow: 0, fx: 'sunray', colors: ['#ff8a1f', '#f2602a', '#ffae1a'] },
    ball: { len: 12, len2: 8, r: 0.8, v: 10, mul: 1.3 }, // 황금 털실 공: 곧장 len m, 벽이나 기둥에 부딪히면 한 번 튕겨 len2 m 더
    // 한낮의 해: cool 초마다 (예고 길이는 동작 표의 at) 방 전체 mul 배 + 시야 가림 blind 초, 그림자는 안전 · 매우 어려움은 tap 초 전에 거울 하나를 되돌림
    sun: { cool: 22, first: 12, mul: 1.4, blind: 2, tap: 8 },
    rageBody: { stroke: 'strokeRage', sun: 'sunRage' }, rage: 1.3,
    phaseHp: 0.3,
    howlHp: 0.5, minions: ['mira'], spillN: 3, minionLv: 47, // 두루마리 미라냥 셋
    last: { text: '합격이다!', from: 1.6, to: 3.9 }, // 진 뒤에 하는 말
    gimmick: { kind: 'sun', stay: 1.5, need: 2, needEasy: 1, len: 4, shield: 0.7, down: 7, downMul: 1.5, downHint: '햇빛이 되돌아가 방패가 깨졌어요! 지금 마음껏 때려요' },
  },
  // 김 서린 온천 굴 보스 온천지기 원숭이 (shared/dungeon.js DUNGEONS[5] · docs/설산_사냥터_설계.md 5-1): 탕 한가운데 앉아 움직이지 않음. 온도를 맞추는 보스
  oncheon: {
    dust: 'snowpuff', create: createOncheon, motions: ONCHEON_MOTIONS, size: 3.0, bodyR: 1.5, speed: 0, home: 3,
    reach: 1.9, // 바가지 톡
    far: 16,
    style: 'still',
    spray: 6, sprayMul: 1.1, // 수건 휘두르기: 앞 부채꼴
    splat: { n: 5, r: 1.7, life: 2.5, tick: 0.8, fly: 0.7, color: '#ffd2b8', alpha: 0.55, fx: 'splash', land: 0.9 }, // 뜨거운 물 끼얹기 (떨어지는 순간 아프고, 남은 물도 뜨겁다)
    quake: { rings: [4.5, 9], hits: ONCHEON_MOTIONS.quake.hits, mul: 1.1, stun: 0.4 }, // 물장구: 고리 두 겹이 차례로
    phaseHp: 0.3, // 체력 30% 아래: 바늘이 1.5배 빨리 오른다 (gimmick.rage)
    howlHp: 0.5, minions: ['wonsung'], spillN: 2, // 알코올램프 원숭이 둘
    last: { text: '발 담그고 가렴', from: 0.7, to: 1.95 }, // 진 뒤에 하는 말
    // 딱 좋은 온도 (tempgimmick.js): 바늘 0~cells. 초록 칸 green(쉬움은 greenEasy)에 hold 초 머물면 무너짐. cold 칸 아래로 내리면 물벼락
    gimmick: { kind: 'temp', at: 10.5, padR: 1.6, tub: 6, cells: 20, green: [8, 12], greenEasy: [7, 13], hold: 3, holdEasy: 2, cold: 3, rise: 1, drop: 2, rage: 1.5, steam: 0.7, down: 7, downMul: 1.5,
      pour: { every: 14, up: 5 }, burst: { r: 15, mul: 0.8, slow: 2 }, failMsg: '앗, 차가! 물벼락을 맞았어요. 발판에 너무 오래 서 있었어요', downHint: '아, 딱 좋다… 김이 걷혔어요! 지금 마음껏 때려요' },
  },
};
// 황금 털실 공: 실이 감긴 공 (반지름 1)
const YARN = new THREE.MeshStandardMaterial({ color: '#f2b93a', roughness: 0.8 }), YARN_D = new THREE.MeshStandardMaterial({ color: '#c98a1e', roughness: 0.9 });
function yarnMesh() {
  const g = new THREE.Group(), put = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o; };
  put(new THREE.SphereGeometry(0.95, 28, 20), YARN);
  for (let i = 0; i < 9; i++) put(new THREE.TorusGeometry(0.93, 0.055, 8, 40), i % 3 ? YARN_D : YARN).rotation.set(i * 0.7, i * 1.1, 0);
  return g;
}

// 도토리 하나 (r: 반지름 m) · 도토리 더미 (반지름 약 1m)
const NUT_MAT = new THREE.MeshStandardMaterial({ color: '#b9783e', roughness: 0.5 });
const CAP_MAT = new THREE.MeshStandardMaterial({ color: '#7f5531', roughness: 0.95 });
const LEAF_MAT = new THREE.MeshStandardMaterial({ color: '#7a9a3c', roughness: 0.8 });
const NUT_GEO = new THREE.SphereGeometry(1, 14, 10).scale(1, 1.2, 1);
const CAP_GEO = new THREE.SphereGeometry(1.06, 14, 6, 0, PI * 2, 0, PI / 2).scale(1, 0.7, 1).translate(0, 0.35, 0);
const LEAFG = new THREE.SphereGeometry(1, 8, 6).scale(0.35, 0.06, 0.7);
function acornMesh(r) {
  const g = new THREE.Group();
  const n = new THREE.Mesh(NUT_GEO, NUT_MAT); n.scale.setScalar(r); g.add(n);
  const c = new THREE.Mesh(CAP_GEO, CAP_MAT); c.scale.setScalar(r); g.add(c);
  return g;
}
// 돌 깃털 (스핑크스): 길쭉한 돌 깃 하나가 곧장 꽂힘
const FEATHER_GEO = new THREE.SphereGeometry(1, 14, 12).scale(0.34, 1.5, 0.14), FEATHER_MAT = new THREE.MeshStandardMaterial({ color: '#e9d2a4', roughness: 0.9 }), FEATHER_TIP = new THREE.MeshStandardMaterial({ color: '#3f7fb8', roughness: 0.8 });
const TIP_GEO = new THREE.SphereGeometry(1, 14, 8, 0, PI * 2, PI * 0.62, PI * 0.38).scale(0.37, 1.56, 0.17);
function featherMesh(r) {
  const g = new THREE.Group();
  for (const [geo, m] of [[FEATHER_GEO, FEATHER_MAT], [TIP_GEO, FEATHER_TIP]]) { const n = new THREE.Mesh(geo, m); n.scale.setScalar(r); g.add(n); }
  return g;
}
function pileMesh() {
  const g = new THREE.Group();
  const heap = new THREE.Group(); // 흔들리는 몸
  g.add(heap);
  let k = 0;
  for (const [ring, n, y] of [[0.75, 9, 0.16], [0.45, 6, 0.42], [0.15, 3, 0.66], [0, 1, 0.86]]) {
    for (let i = 0; i < n; i++, k++) {
      const a = (i / n) * PI * 2 + ring * 3;
      const o = acornMesh(0.17 + (k % 3) * 0.02);
      o.position.set(Math.sin(a) * ring, y, Math.cos(a) * ring);
      o.rotation.set((k % 5) * 0.5, a, (k % 4) * 0.4);
      heap.add(o);
    }
  }
  for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(LEAFG, LEAF_MAT); const a = i * 1.3; l.position.set(Math.sin(a) * 0.85, 0.05, Math.cos(a) * 0.85); l.rotation.y = a; heap.add(l); }
  g.userData.heap = heap;
  return g;
}
const SHADOW_MAT = new THREE.MeshBasicMaterial({ color: 0x2a3b1a, transparent: true, opacity: 0.24, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const SAND_SHADOW = SHADOW_MAT.clone(); // 모래 위: 풀밭용 초록빛 그림자 대신 갈색
SAND_SHADOW.color.set(0x5a3c18);
const SNOW_SHADOW = SHADOW_MAT.clone(); // 눈 위: 푸르스름하게 (plaza-monsters.js 와 같은 색)
SNOW_SHADOW.color.set(0x3a5670);
footShadow(SNOW_SHADOW, false, 0.85);
for (const m of [SHADOW_MAT, SAND_SHADOW]) footShadow(m); // 햇빛 그림자가 있는 사냥터에서는 해 반대쪽으로 길게

// x, z: 제자리 (자는 곳) · arena: 싸움터 반지름 · heading: 자는 동안 바라보는 쪽 · hpMul: 체력 배수 (던전)
// onAttack(x, z, 능력치, id): 내 캐릭터가 맞음 (맞았으면 true) · onSlow(초, 알림): 내 캐릭터가 느려짐 · onStatus(st, 능력치, 이름): 큰 공격 상태 이상
// onSpill(종류 번호들) → 서버에 알렸으면 true (서버가 bossSpill 로 전해 주면 spill 로 부름) · summon(종류, x, z, 레벨, id) → 졸개 · unsummon(졸개)
// onCall(): 엄마곰이 애기곰을 부름 (모든 화면에서, 여러 번 불려도 한 번만 하게 받는 쪽이 막는다)
// onStun(초, 알림) · onPush(x, z, 거리, 알림: 거리가 음수면 끌려옴) · onStatus(이름, 초, 알림, 능력치): 내 캐릭터에 상태 이상 (중독·출혈·어질어질·시야 가림)
// onDrag(dx, dz): 내 캐릭터가 흐르는 모래에 그만큼(m) 끌림 (장면마다) · diff: 던전 난이도 번호
// onQuake(x, z, 세기, 거리): 큰 몸이 쿵 하는 자리 · 거리 안이면 내 화면이 흔들림 (가까울수록 세게)
// onAttack 은 정말 맞았으면(피하거나 튕겨 내지 않음) true 를 돌려준다: 상태 이상은 맞았을 때만
export function createForestBoss(scene, { id = null, kind, lv, x: HX, z: HZ, arena: AR = 22, heading: HOME_HEAD = 0, hpMul = 1, diff = 0, onAttack, onAttackMerc, onSlow, onStun, onPush, onDrag, onStatus, onQuake, onHint, onSpill, onCall, summon, unsummon, blocked = () => false } = {}) {
  const SP = FOREST_BOSS_SPECS[kind];
  const MO = SP.motions;
  const STATS = monsterStats(kind, lv);
  if (hpMul !== 1) STATS.hp = Math.round(STATS.hp * hpMul); // 던전: 함께 들어간 사람 수만큼 (shared/dungeon.js dgMobMul)
  const BODY_R = SP.bodyR;
  const DUST = SP.dust ?? 'dust'; // 발밑 먼지 (fx.js 가루 종류): 사막 보스는 모래먼지
  const body = SP.create({ fxParent: scene, outlineScale: OUTLINE_SCALE, ground: (x, z) => -curveDrop(x, z) });
  const root = body.root;
  root.scale.setScalar(SCALE * SP.size);
  scene.add(root);
  syncToon(root, true, OUTLINE_SCALE);
  batchRigid(root); // 재질이 같은 부품끼리 한 번에 그린다 (왕두꺼비는 혹만 50번 따로 그렸다)
  root.userData.batches = []; // main.js 가 거리에 따라 외곽선을 끄지 않게 비워 둔다: 큰 몸이라 멀리서도 선이 보인다
  // 카메라가 멀면 가벼운 모양으로 (main.js BOSS_CAM_LO): 보스는 거리에 상관없이 늘 고운 모양이라 물감통 대장 혼자 13만 삼각형(몸 5.6만 + 외곽선 7.7만)이었다 (2027-01-01)
  root.userData.lods = lodPairs(root);
  const shadow = footMask(new THREE.Mesh(blobGeometry, SP.dust === 'snowpuff' ? SNOW_SHADOW : SP.dust ? SAND_SHADOW : SHADOW_MAT));
  shadow.renderOrder = 1;
  shadow.position.y = 0.004 / (SCALE * SP.size);
  shadow.scale.setScalar((BODY_R * 1.25) / 0.45 / (SCALE * SP.size));
  root.add(shadow);
  // 동작이 바뀌면 앞 자세에서 스르륵 (plaza-monsters 와 같음)
  const poseNodes = [];
  root.children[0].traverse((o) => poseNodes.push(o));
  const poseBuf = new Float32Array(poseNodes.length * 10);
  let blendT = BLEND;
  const BV = new THREE.Vector3(), BQ = new THREE.Quaternion();
  const bodyPlay = (name) => {
    if (name !== body.state && body.state !== 'gone' && name !== 'gone') {
      poseNodes.forEach((o, i) => { o.position.toArray(poseBuf, i * 10); o.quaternion.toArray(poseBuf, i * 10 + 3); o.scale.toArray(poseBuf, i * 10 + 7); });
      blendT = 0;
    }
    body.play(name);
  };
  const blendPose = (dt) => {
    if (blendT >= BLEND) return;
    blendT += dt;
    const k = THREE.MathUtils.smoothstep(blendT, 0, BLEND);
    poseNodes.forEach((o, i) => {
      BV.copy(o.position); o.position.fromArray(poseBuf, i * 10).lerp(BV, k);
      BQ.copy(o.quaternion); o.quaternion.fromArray(poseBuf, i * 10 + 3).slerp(BQ, k);
      BV.copy(o.scale); o.scale.fromArray(poseBuf, i * 10 + 7).lerp(BV, k);
    });
  };

  // 땅 그림: 싸움터 둘레 · 예고 · (물감통) 웅덩이와 날아가는 물감 덩어리
  const ringMesh = (() => { const [l, i] = shape('ring', { inner: 1 - 0.09 / AR }); return groundMark(l, i, warnMat(0.6)); })();
  ringMesh.place(HX, HZ, 0, AR);
  const NSPOT = Math.max(SP.splat?.n ?? 3, SP.volley?.rage ?? 0); // 볼주머니 연발(화남)은 던지기보다 많이
  const warns = { fan: warning('fan'), lane: warning('lane'), disc: warning('disc'), spots: Array.from({ length: NSPOT }, () => warning('disc')),
    strokes: SP.stroke ? (SP.stroke.rageHits ?? SP.stroke.hits).map((_, i) => warning('lane', { color: SP.stroke.colors?.[i % SP.stroke.colors.length] ?? PAINTS[(i * 2 + 1) % PAINTS.length] })) : [], // 무지개 붓질: 줄마다 다른 물감 색
    quake: SP.quake ? SP.quake.rings.map((r, i, a) => (i ? warning('ring', { inner: a[i - 1] / r }) : warning('disc'))) : [], // 땅울림: 안쪽 원 · 띠 둘
    tongue: SP.tongue || SP.ball ? [warning('lane'), warning('lane')] : [], // (털실 공도 이 두 줄: 곧장 · 튕긴 뒤)
    // 혀 낚아채기: 한 줄 (화나면 두 갈래)
    edge: SP.flip ? warning('ring', { inner: 1 - SP.flip.edge / (AR - 1) }) : null, // 뒤집기(밖으로): 벽 둘레 가시
    tide: SP.tide ? warning('fan', { half: PI / 2, color: SP.tide.color ?? '#3f8fe8' }) : null,
    spikes: SP.gimmick?.burst?.spikes ? Array.from({ length: SP.gimmick.burst.spikes.n }, () => warning('lane')) : [] }; // 눈 결정이 깨질 때 뻗는 얼음 가시
  const flow = SP.flip ? createSandFlow(scene) : null; // (아래 ruler: 줄자 뻗기의 1m 눈금)
  const ruler = SP.stretch ? (() => { // 1m마다 흰 금, 5m마다 길고 굵게
    const loc = [], idx = [], n = SP.stretch.lens.at(-1);
    for (let k = 1; k <= n; k++) { const w = k % 5 ? 0.5 : SP.stretch.halfW, h = k % 5 ? 0.05 : 0.1, b = loc.length; for (const q of [-1, -0.5, 0, 0.5, 1]) loc.push([q * w, k - h], [q * w, k + h]); for (let i = 0; i < 4; i++) idx.push(b + i * 2, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 3, b + i * 2 + 2); }
    return groundMark(loc, idx, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
  })() : null;
  const rulerNums = SP.stretch ? SP.stretch.lens.map(() => floatText(scene, 2.6)) : []; // 나침반 파도: 파란 반원 (빨간 예고·금빛 기믹과 가르게)
  // 던지는 덩어리: 물감통 대장은 물감 (떨어지면 웅덩이) · 대왕 다람쥐는 도토리 (떨어진 자리만 한 번 아픔)
  const pool = SP.splat?.pool !== false;
  const puddles = SP.splat ? Array.from({ length: NSPOT }, (_, i) => {
    const [l, ix] = shape('disc', { wob: 0.12 });
    const color = SP.splat.color ?? (pool ? PAINTS[(i * 2) % PAINTS.length] : '#8a5a2b');
    const m = groundMark(l, ix, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    const glob = pool ? new THREE.Mesh(SP.splat.fx === 'sand' ? LUMPS[i % LUMPS.length].clone().scale(16, 16, 16) : new THREE.SphereGeometry(0.28, 14, 10), new THREE.MeshStandardMaterial({ color, roughness: SP.splat.fx === 'sand' ? 1 : 0.25 })) : SP.splat.look === 'feather' ? featherMesh(0.55) : acornMesh(0.3);
    glob.visible = false;
    scene.add(m.mesh, glob);
    return { m, glob, x: 0, z: 0, fx: 0, fz: 0, fly: -1, left: 0, tick: 0 };
  }) : [];
  // 대왕 다람쥐가 숨는 도토리 더미 (숨는 동안만 보임)
  const piles = SP.hide ? Array.from({ length: SP.hide.piles }, () => { const g = pileMesh(); g.visible = false; scene.add(g); return { g, x: 0, z: 0, wob: 0 }; }) : [];
  // 늪지기 만년필의 먹물 줄: 돌진한 길마다 하나 (시작 자리 · 방향 · 길이 · 남은 시간). 꺾어 긋기까지 셋이면 넉넉하다
  const inks = SP.ink ? Array.from({ length: 3 }, () => {
    const [l, ix] = shape('lane');
    const m = groundMark(l, ix, new THREE.MeshBasicMaterial({ color: '#26304a', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    return { m, x: 0, z: 0, a: 0, len: 0, left: 0, tick: 0 };
  }) : [];
  let inkSeq = -1, inkNext = 0, ink = null; // ink: 지금 긋는 줄
  // 충격파: 땅 위로 퍼지며 옅어지는 고리 (큰 순간마다 · 몇 개를 돌려 씀). beats 가 있는 보스만
  const waves = SP.beats ? Array.from({ length: 5 }, () => {
    const [l, ix] = shape('ring', { inner: 0.78, wob: 0.06 });
    return { m: groundMark(l, ix, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })), t: -1, x: 0, z: 0, r0: 0, r1: 1, life: 1, alpha: 0.6 };
  }) : [];
  let waveNext = 0, beatsDone = 0;
  const wave = (x, z, r0, r1, life, color, alpha = 0.6) => {
    const w = waves[waveNext++ % (waves.length || 1)];
    if (!w || !root.visible) return;
    Object.assign(w, { x, z, r0, r1, life, alpha, t: 0 });
    w.m.mesh.material.color.set(color);
  };
  function waveStep(dt) {
    for (const w of waves) {
      if (w.t < 0) { w.m.mesh.visible = false; continue; }
      w.t += dt;
      const k = w.t / w.life;
      if (k >= 1 || !root.parent || !onShown) { w.t = -1; w.m.mesh.visible = false; continue; }
      w.m.place(w.x, w.z, 0, w.r0 + (w.r1 - w.r0) * (1 - (1 - k) ** 3)); // 처음엔 빠르게, 끝엔 천천히 퍼짐
      w.m.fit(0.05);
      w.m.mesh.material.opacity = w.alpha * (1 - k) ** 1.5;
      w.m.mesh.visible = true;
    }
  }
  // 기술이 닿은 뒤 땅에 잠깐 남는 모습 (사막 보스): 파라오의 빛 띠 · 소라게의 물결과 젖은 자국
  const echoMark = (kind, color, opts) => {
    const [l, ix] = shape(kind, opts);
    return { m: groundMark(l, ix, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })), t: -1, life: 1, draw: null };
  };
  const rays = SP.stroke?.fx === 'sunray' ? SP.stroke.rageHits?.map(() => [echoMark('lane', '#ffd54a'), echoMark('lane', '#fff2a0')]) ?? [] : [];
  const surf = SP.tide ? [echoMark('fan', SP.tide.wash?.[0] ?? '#b98f55', { half: PI / 2 }), echoMark('fan', SP.tide.wash?.[1] ?? '#5fbdf2', { half: PI / 2 })] : [];
  const echoes = [...rays.flat(), ...surf], echoWait = [];
  const echo = (e, life, draw) => { if (e && root.visible) Object.assign(e, { t: 0, life, draw }); };
  function echoStep(dt) {
    const off = !root.parent || !onShown;
    for (const e of echoes) {
      if (e.t < 0) continue;
      e.t += dt;
      const u = e.t / e.life;
      if (u >= 1 || off) { e.t = -1; e.m.mesh.visible = false; continue; }
      const [x, z, a, sx, sz, o] = e.draw(u, e.t);
      e.m.place(x, z, a, sx, sz); e.m.fit(0.055);
      e.m.mesh.material.opacity = o; e.m.mesh.visible = o > 0.01;
    }
    for (let i = echoWait.length - 1; i >= 0; i--) if (off) echoWait.length = i; else if ((echoWait[i].t -= dt) <= 0) echoWait.splice(i, 1)[0].fn();
  }
  // 왕두꺼비 독 안개: 귀샘 독을 뿜은 자리 둘레에 남는다 (자리 · 남은 시간 · 아픈 간격 · 연기 간격)
  const mist = SP.ooze ? (() => {
    const [l, ix] = shape('disc', { wob: 0.1 });
    return { m: groundMark(l, ix, new THREE.MeshBasicMaterial({ color: '#9cc24e', transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide })), x: 0, z: 0, left: 0, tick: 0, fx: 0 };
  })() : null;
  const allMarks = [ringMesh.mesh, ...warns.fan.meshes, ...warns.lane.meshes, ...warns.disc.meshes, ...warns.spots.flatMap((w) => w.meshes),
    ...warns.strokes.flatMap((w) => w.meshes), ...warns.quake.flatMap((w) => w.meshes), ...warns.tongue.flatMap((w) => w.meshes), ...warns.spikes.flatMap((w) => w.meshes), ...(warns.tide?.meshes ?? []), ...echoes.map((e) => e.m.mesh), ...(warns.edge?.meshes ?? []), ...inks.map((k) => k.m.mesh), ...(mist ? [mist.m.mesh] : []), ...(ruler ? [ruler.mesh] : []), ...waves.map((w) => w.m.mesh)];
  for (const m of allMarks) scene.add(m);
  const hideWarns = () => { warns.fan.hide(); warns.lane.hide(); warns.disc.hide(); for (const w of [...warns.spots, ...warns.strokes, ...warns.quake, ...warns.tongue, ...warns.spikes]) w.hide(); warns.tide?.hide(); warns.edge?.hide(); if (ruler) ruler.mesh.visible = false; for (const l of rulerNums) l.hide(); };
  // 숨기: 숨은 더미 차례 · 부서진 더미 (비트) · 숨은 시간 · 다음 숨기까지
  let right = 0, broken = 0, hideT = 0, hideCool = 8;

  let px = HX, pz = HZ, heading = HOME_HEAD;
  let onShown = true; // 보이는 맵에 있음 (setShown)
  let hp = STATS.hp;
  let meAt = null, crew = []; // 이번 장면의 내 자리 · 같은 맵 학생들 (기믹: 어느 쪽에서 때렸나)
  const LABEL_Y = 0.13 * SCALE * SP.size + 0.9; // 글자판 높이 (m)
  const gim = SP.gimmick ? (SP.gimmick.kind === 'pit' ? createPit : SP.gimmick.kind === 'sun' ? createSun : SP.gimmick.kind === 'temp' ? createTemp : createGimmick)(SP.gimmick, { x: HX, z: HZ, r: AR - 0.3, diff, scene, hpMax: STATS.hp, bodyR: BODY_R, top: LABEL_Y, play: (k) => play(k), hint: (s) => { if (inArena(meAt)) onHint?.(s); }, inArena: (p) => inArena(p),
    smite: () => { // 수수께끼를 틀림: 한 대 (mercy: 체력이 1 아래로는 안 닳음)
      if (!meAt) return;
      const gy = -curveDrop(meAt.x, meAt.z);
      FX.burst('stone', 12, meAt.x, gy + 0.3, meAt.z, { floor: gy, power: 1, ring: true });
      onAttack?.(px, pz, { ...STATS, atk: Math.round(STATS.atk * SP.gimmick.mul), crit: 0, mercy: true }, id);
    } }) : null;
  const tideText = SP.tide || SP.stretch || SP.flip || SP.last ? floatText(scene, 3.6) : null;
  // 털실 공: 두 토막 길 [x, z, 방향, 길이] · 굴러간 거리 (null 이면 없음)
  const yarn = SP.ball ? yarnMesh() : null;
  if (yarn) { yarn.visible = false; scene.add(yarn); }
  let ball = null, sunHit = 0, tapped = false;
  let reachLen = 0; // 줄자 뻗기: 이번에 뻗을 길이 (m)
  let tideDir = 0;
  let over = 0; // 방금 맞은 피해 가운데 체력을 못 깎고 넘친 만큼 (main.js reportHit → 서버 기여도에서 뺀다)
  const cutTo = (d) => { const was = hp; hp = Math.max(gim && state !== 'gone' ? Math.min(hp, gim.floor) : 0, hp - d); over = Math.max(0, d - (was - hp)); }; // 기믹 문턱 아래로는 안 내려감
  const lyingLen = () => gim?.lying || (key === 'stretch' && motionT >= MO.stretch.hit && motionT < MO.stretch.reel ? reachLen : 0); // 줄자로 뻗어 있는 길이 (m)
  const sideOf = (ax, az) => Math.atan2(ax - px, az - pz);
  let state = 'sleep';
  let key = 'sleep', motionT = 0, hitDone = false;
  let calm = 0, goneFor = 0, clock = 0, flinchGuard = 0;
  let phase2 = false;
  let smallCool = 0, bigCool = 5, spillCool = 6;
  let ringFade = 0;
  let mseq = 0;
  // 지금 큰 공격의 정해진 값: 달려들기 길이 · 물감 던질 자리
  let dashLen = 0, dashHit = false, dashFx = 0;
  let targets = [];
  // 저만의 기술: 이어 달릴 횟수(사냥 몰이) · 여러 번 닿는 기술의 몇 번째 · 잠수 기다림 · 붓질 줄 방향과 닿는 때
  let chainLeft = 0, sub = 0, diveCool = 7, flipCool = SP.sun?.first ?? 8;
  let riseT = 9; // 물속에서 솟아오르기 시작한 지 (초, surface)
  let strokeA = [], strokeHits = [];
  let prowlT = 5, prowlSide = 1, backT = 0; // 맴돌기 남은 시간 · 도는 쪽 · 뒤로 물러날 남은 시간
  // 왕두꺼비: 혀 줄 방향과 닿는 때 · 이번 혀에 이미 붙잡았나 · 뛰는 길(덮치기·폴짝) · 곁에 붙어 있은 시간
  let tongueA = [], tongueHits = [], caught = false, jumpFrom = null, jumpTo = null, closeT = 0, oozeCool = 4; // oozeCool: 다음 귀샘 독까지
  const minions = [];
  const isLoop = (k) => !!MO[k]?.loop || k === 'idle';
  const underwater = () => key === 'dive' && motionT < MO.dive.hit; // 잠수 중: 맞지 않고 몸이 보이지 않음
  const hidden = () => key === 'hide' || underwater();
  const durOf = (k) => MO[(phase2 && SP.rageBody?.[k]) || k]?.dur ?? MO[k]?.dur ?? COMMON_MOTIONS[k]?.dur ?? 1; // 화나서 몸 동작이 바뀌면 그 길이로
  const play = (k) => { key = k; motionT = 0; hitDone = false; beatsDone = 0; mseq = (mseq + 1) % 1000; bodyPlay((phase2 && SP.rageBody?.[k]) || k); startMove(k); }; // 화나면 다른 박자의 몸 동작 (rageBody)
  const BIG_MOVES = new Set(['dash', 'spray', 'splat', 'tail', 'roar', 'burrow', 'hide', 'stroke', 'volley', 'quake', 'dive', 'tongue', 'flop', 'ooze', 'hop', 'tide', 'stretch', 'flip', 'shell', 'soar', 'burst', 'down', 'ball', 'sun', 'tap']); // 따르는 화면도 맡은 화면과 같은 자리·방향에서 시작
  const busy = () => !isLoop(key) && motionT < durOf(key);
  // 기절로 끊지 않는 동작: 숨기·잠수(몸이 땅속·물속) · 화난 단계 · 졸개 부르기 (중간에 끊기면 상태가 어긋난다)
  const noStun = () => ['burrow', 'hide', 'pop', 'dizzy', 'dive', 'phase', 'call', 'sun', callKey].includes(key) && busy() || hidden() || !!gim?.active;
  let stunUntil = 0;
  const clearMinions = () => { called = callKinds.length; while (minions.length) unsummon?.(minions.pop()); };
  const inArena = (p) => p && Math.hypot(p.x - HX, p.z - HZ) <= AR;
  const free = (x, z) => Math.hypot(x - HX, z - HZ) < AR - BODY_R * 0.5 && !blocked(x, z, BODY_R * 0.6);
  const spd = () => (phase2 ? SP.rage ?? 1 : 1);
  const cool = () => (phase2 ? 0.7 : 1);
  // 씨앗이 같으면 같은 수 (동작 횟수로 뽑아 모든 화면이 물감 자리를 똑같이)
  const rnd = (s) => { const v = Math.sin(s * 127.1 + mseq * 311.7) * 43758.5453; return v - Math.floor(v); };

  // ── 함께 보기 (chul.js 와 같음) ──
  let owned = false, followUntil = 0, foeSid = null, seenSeq = -1, snap = null, sentKey = '', sentAt = -1e9;
  const isFollow = () => !owned && performance.now() < followUntil;
  // 은신한 학생만 싸움터에 있음: 알아보지 못해 둘레 아무 데나(ghost: 잠깐씩 바뀌는 헛자리)를 노리고 마구잡이로 공격한다
  const ghost = { sid: null, x: 0, z: 0, at: 0 };
  const ghostFoe = (ctx, ok) => {
    if (!ctx.hidden?.some(ok)) return null;
    const now = performance.now();
    if (now - ghost.at > 1400) {
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2, r = 1.5 + Math.random() * 3.5;
        ghost.x = px + Math.sin(a) * r; ghost.z = pz + Math.cos(a) * r;
        if (ok(ghost)) break;
      }
      ghost.at = now;
    }
    return ghost;
  };
  const pickFoe = (meLocal, ctx, follow) => {
    if (!ctx) return meLocal;
    const find = (sid) => ctx.people.find((p) => p.sid === sid) ?? null;
    if (follow) return foeSid ? find(foeSid) : null;
    const knight = ctx.taunt && find(ctx.taunt);
    if (knight && inArena(knight)) { // 도발당함 (기사): 싸움터 안이면 기사만 노린다. 쉬거나 자던 중이면 깬다
      if (state === 'sleep') wake();
      else if (state === 'awake') { state = 'fight'; play('notice'); }
      foeSid = knight.sid;
      return knight;
    }
    const cur = foeSid && find(foeSid);
    if (cur && inArena(cur)) return cur;
    let best = null, bd = Infinity;
    for (const p of ctx.people) { const d = Math.hypot(p.x - px, p.z - pz) + (inArena(p) ? 0 : 1000); if (d < bd) { bd = d; best = p; } }
    foeSid = best?.sid ?? null;
    return best && inArena(best) ? best : ghostFoe(ctx, inArena) ?? best;
  };
  let lastFoe = null; // 이번 장면에 상대하는 학생 (큰 공격 자리를 정할 때)

  // 동작을 시작할 때 정해 두는 것 (맡은 화면·따르는 화면 모두): 달려들기 길이 · 물감 던질 자리
  function startMove(k) {
    sub = 0;
    if (k === 'stroke') { // 붓질 세 줄: 왼쪽부터 또는 오른쪽부터 (씨앗이 같아 모든 화면이 같다)
      const side = rnd(5) < 0.5 ? 1 : -1, S = SP.stroke, rage = phase2 && S.rageHits;
      strokeHits = rage ? S.rageHits : S.hits;
      strokeA = strokeHits.map((_, i) => heading + side * (i - (strokeHits.length - 1) / 2) * (rage ? S.rageSpread : S.spread));
    } else if (k === 'dash') {
      dashLen = 0; dashHit = false;
      const L = SP.dash.len;
      while (dashLen < L && free(px + Math.sin(heading) * (dashLen + 0.5), pz + Math.cos(heading) * (dashLen + 0.5))) dashLen += 0.5;
    } else if (k === 'splat') {
      const f = lastFoe ?? { x: px + Math.sin(heading) * 4, z: pz + Math.cos(heading) * 4 };
      targets = [];
      for (let i = 0; i < SP.splat.n; i++) {
        const a = rnd(i) * PI * 2, r = i ? 2.5 + rnd(i + 7) * 2.5 : 0; // 첫 덩어리는 상대 발밑, 나머지는 그 둘레
        let tx = f.x + Math.sin(a) * r, tz = f.z + Math.cos(a) * r;
        const d = Math.hypot(tx - HX, tz - HZ);
        if (d > AR - 1) { tx = HX + ((tx - HX) / d) * (AR - 1); tz = HZ + ((tz - HZ) / d) * (AR - 1); }
        targets.push([tx, tz]);
      }
    } else if (k === 'tide') { // 파도 방위: 상대가 선 쪽, 가끔 옆 (heading 과 동작 횟수가 같아 모든 화면이 같다)
      tideDir = dirOf(heading);
      if (rnd(5) < SP.tide.off) tideDir = (tideDir + (rnd(6) < 0.5 ? 1 : 3)) % 4;
    } else if (k === 'stretch') { // 뻗을 길이 (동작 횟수로 뽑아 모든 화면이 같다) · 끝이 막혀 있으면 더 짧은 것으로
      const L = SP.stretch.lens;
      let i = Math.floor(rnd(21) * L.length) % L.length;
      while (i > 0 && blocked(px + Math.sin(heading) * L[i], pz + Math.cos(heading) * L[i], 0.6)) i--;
      reachLen = L[i];
      body.setReach?.(reachLen);
    } else if (k === 'sun') { // 한낮의 해: 그림자 쪽 (동작 횟수로 뽑아 모든 화면이 같다) · 화나면 대각선 기둥 둘에만
      sunHit = (phase2 ? MO.sunRage : MO.sun).at;
      gim.open(Math.floor(rnd(9) * 4) * PI / 2, phase2 ? Math.floor(rnd(8) * 2) : -1);
    } else if (k === 'ball') { ball = { legs: ballPath(), go: -1, hit: false };
    } else if (k === 'flip') { if (!isFollow()) gim.turn(); // 안으로 ↔ 밖으로 (따르는 화면은 받은 대로)
    } else if (k === 'shell' || k === 'burst' || k === 'down') { if (SP.gimmick?.len) body.setReach?.(SP.gimmick.len);
    } else if (k === 'burrow') { // 더미 자리: 싸움터 안 셋, 서로 떨어지게 (씨앗이 같아 모든 화면이 같다)
      const a0 = rnd(3) * PI * 2;
      piles.forEach((p, i) => {
        const a = a0 + (i / piles.length) * PI * 2 + (rnd(i + 20) - 0.5) * 0.6;
        let r = 4 + rnd(i + 4) * Math.max(1, AR - 9);
        while (r > 2 && !free(HX + Math.sin(a) * r, HZ + Math.cos(a) * r)) r -= 0.5;
        p.x = HX + Math.sin(a) * r; p.z = HZ + Math.cos(a) * r; p.wob = 0;
      });
      right = Math.floor(rnd(11) * piles.length) % piles.length;
      broken = 0;
      hideCool = Infinity; // 나올 때(pop·dizzy) 다시 셈
    } else if (k === 'tongue') { // 혀: 화나면 왼쪽 → 오른쪽 두 갈래 (몸 동작 tongueRage 와 같은 방향·때)
      const T = SP.tongue;
      if (phase2 && !isFollow()) heading += (rnd(13) < 0.5 ? 1 : -1) * T.yaw; // (따르는 화면은 이미 튼 방향을 받음) 화나면 몸을 틀어 두 줄 가운데 하나가 상대를 똑바로 (다른 하나는 비켜선 쪽을 쓸어감)
      tongueA = phase2 ? [heading - T.yaw, heading + T.yaw] : [heading];
      tongueHits = phase2 ? T.hits : [MO.tongue.hit];
      caught = false;
    } else if (k === 'flop' || k === 'hop') { // 뛰는 길: 덮치기는 상대가 선 자리까지 (max m 까지) · 폴짝은 hopLen m
      const f = k === 'flop' ? lastFoe : null;
      let len = f ? Math.min(SP.flop.max, Math.hypot(f.x - px, f.z - pz)) : SP.hopLen;
      while (len > 0.5 && !free(px + Math.sin(heading) * len, pz + Math.cos(heading) * len)) len -= 0.5;
      jumpFrom = [px, pz];
      jumpTo = [px + Math.sin(heading) * len, pz + Math.cos(heading) * len];
    } else if (k === 'hide') hideT = 0;
    else if ((k === 'pop' || k === 'dizzy') && piles[right]) { // 숨었던 더미에서 나옴: 남은 더미는 모두 와르르
      px = piles[right].x; pz = piles[right].z;
      piles.forEach((_, i) => { if (!(broken >> i & 1)) pileBurst(i); });
      broken = (1 << piles.length) - 1;
      hideCool = SP.hide.cool * cool();
    }
  }
  // 더미가 부서짐 (모든 화면): 도토리·잎이 튐
  function pileBurst(i) {
    const p = piles[i];
    if (!p || !root.parent) return;
    const gy = -curveDrop(p.x, p.z);
    FX.burst('dust', 8, p.x, gy + 0.3, p.z, { floor: gy, power: 1, ring: true });
    FX.burst('leaf', 6, p.x, gy + 0.6, p.z, { floor: gy, power: 1 });
  }
  // 숨은 동안: 학생이 더미에 다가가면 부서짐. 내 캐릭터는 빈 더미면 아픔 · 맡은 화면은 숨은 더미를 찾으면 어질어질
  function hideStep(dt, meLocal, ctx, follow) {
    hideT += dt;
    piles.forEach((p, i) => {
      if (broken >> i & 1) return;
      const mine = meLocal && Math.hypot(meLocal.x - p.x, meLocal.z - p.z) < SP.hide.find;
      const any = mine || (!follow && ctx?.people.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < SP.hide.find));
      if (!any) return;
      broken |= 1 << i;
      pileBurst(i);
      if (i !== right) { if (mine) { hurt(0.6, meLocal); onSlow?.(0.01, '빈 더미였어요! 도토리가 와르르'); } }
      else if (!follow) play('dizzy');
    });
    if (!follow && key === 'hide' && hideT > SP.hide.time) play('pop');
  }

  // 길 찾기: 가려는 쪽 앞이 막혔거나 싸움터 밖이면 조금씩 틀어 빈 쪽 (chul.js 와 같음)
  const LOOK = [0.8, 1.6, 2.4];
  let detourSide = 0, detourT = 0;
  const clear = (a) => LOOK.every((l) => free(px + Math.sin(a) * l, pz + Math.cos(a) * l));
  function steer(want, dt) {
    detourT -= dt;
    if (detourT <= 0) detourSide = 0;
    if (!detourSide && clear(want)) return want;
    const first = detourSide || (wrap(heading - want) >= 0 ? 1 : -1);
    for (const side of [first, -first]) {
      for (let k = 1; k <= 10; k++) {
        const a = want + side * k * 0.25;
        if (clear(a)) { detourSide = side; detourT = 1.2; return a; }
      }
    }
    detourSide = 0;
    return null;
  }

  // 수수께끼를 낼 방향: 답 발판 셋이 모두 싸움터 안 빈 땅에 놓이는 쪽 가운데 상대 쪽(want)에 가장 가까운 쪽
  function roomPads(want) {
    const { far, gap, r } = SP.gimmick;
    for (let i = 0; i <= 16; i++) {
      const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * PI / 8, s = Math.sin(a), c = Math.cos(a);
      if ([-1, 0, 1].every((k) => { const x = px + s * far + c * gap * k, z = pz + c * far - s * gap * k; return Math.hypot(x - HX, z - HZ) < AR - r && !blocked(x, z, r * 0.6); })) return a;
    }
    return Math.atan2(HX - px, HZ - pz);
  }

  // len m 로 드러누울 방향: 줄 전체가 싸움터 안이고 막힌 데가 없는 쪽 (가운데 쪽은 늘 비어 있다)
  function roomFor(len) {
    const a0 = Math.random() * PI * 2;
    for (let i = 0; i < 16; i++) {
      const a = a0 + i * PI / 8;
      let ok = true;
      for (let m = 1; m <= len + 1 && ok; m++) ok = free(px + Math.sin(a) * m, pz + Math.cos(a) * m);
      if (ok) return a;
    }
    return Math.atan2(HX - px, HZ - pz);
  }

  // 막 끝난 기술에 이어 하는 것 (정하는 화면만): 늑대 사냥 몰이 · 만년필 꺾어 긋기 · 엄마곰 포효 → 땅울림
  function followUp(foe) {
    if (key === 'dash' && chainLeft > 0) {
      chainLeft--;
      const want = Math.atan2(foe.x - px, foe.z - pz);
      heading = SP.turn ? heading + (wrap(want - heading) >= 0 ? 1 : -1) * PI / 2 : want; // 만년필: 상대 쪽으로 직각 꺾기 · 늑대: 다시 노림
      play('dash');
      return true;
    }
    if (key === 'flop' && chainLeft > 0) { chainLeft--; heading = Math.atan2(foe.x - px, foe.z - pz); play('flop'); return true; } // 왕두꺼비 (화남): 내려앉자마자 또 뜀
    if (key === 'tide' && chainLeft > 0) { chainLeft--; heading = Math.atan2(foe.x - px, foe.z - pz); play('tide'); return true; } // 소라게 (화남): 파도를 이어서
    if (key === 'stretch' && chainLeft > 0) { chainLeft--; heading = Math.atan2(foe.x - px, foe.z - pz); play('stretch'); return true; } // 줄자 (화남): 다시 겨눠 또 뻗음
    if (key === 'dive' && chainLeft > 0) { chainLeft--; play('dive'); return true; } // 줄자 (화남): 솟았다가 곧바로 또
    if (SP.comboAll?.[key] && Math.hypot(foe.x - px, foe.z - pz) < BODY_R + SP.reach + 1) { heading = Math.atan2(foe.x - px, foe.z - pz); play(SP.comboAll[key]); return true; } // 혀에 끌려온 학생을 덥석
    if (SP.combo?.[key] && phase2) { heading = Math.atan2(foe.x - px, foe.z - pz); play(SP.combo[key]); return true; }
    return false;
  }

  // 보스마다 다른 걸음 (정하는 화면만). 이번 장면을 맡았으면 true, 아니면 기본(다가가 물기)으로
  //   keep: 물감통 대장 — 붓이 닿을 만큼 붙지 않고 keep m 쯤 거리를 두며, 가까이 오면 상대를 본 채 뒤뚱뒤뚱 물러남
  //   circle: 늑대 우두머리 — 상대 둘레를 빙 돌며 노리다(prowlT 초) 파고들어 묾
  //   hitrun: 대왕 다람쥐 — 할퀴고 나면 backT 초 동안 뒤로 폴짝폴짝 물러남
  function moveStyle(dt, want, near, reach) {
    let dir = null, face = null, v = SP.speed * spd();
    if (SP.style === 'keep') {
      if (near < reach && smallCool <= 0) return false; // 붙어 있으면 한 번 휘두르고, 그다음엔 물러남
      if (near > SP.keep + 1.2) return false;
      if (near >= SP.keep - 1.2) { heading += wrap(want - heading) * Math.min(1, dt * 5); if (key !== 'idle') play('idle'); return true; }
      dir = want + PI; face = want; v *= 0.7;
    } else if (SP.style === 'circle') {
      if (prowlT <= 0 || near > 9) return false;
      dir = want + prowlSide * (PI / 2 + Math.max(-0.4, Math.min(0.6, (SP.prowlR - near) * 0.3))); // prowlR m 둘레를 돎 (가까우면 바깥으로 벌리고, 멀면 좁혀 옴)
    } else if (SP.style === 'sit') { // 왕두꺼비: 가까우면 눌러앉아 노려보고(혀·덮치기를 기다림), 멀면 엉금엉금, 아주 멀면 폴짝
      if (near < reach || near > SP.sit && near <= SP.hopFar) return false; // 붙으면 물기 · 조금 멀면 기본 걸음(엉금엉금)
      const turn = wrap(want - heading);
      heading += turn * Math.min(1, dt * 3);
      if (near > SP.hopFar && Math.abs(turn) < 0.3) { play('hop'); return true; }
      if (key !== 'idle') play('idle');
      return true;
    } else if (SP.style === 'still') { // 개미귀신: 묻힌 자리에서 돌아보기만 (집게가 닿으면 물기)
      const turn = wrap(want - heading);
      if (near < reach && Math.abs(turn) < 0.5) return false;
      heading += turn * Math.min(1, dt * 3);
      if (key !== 'idle') play('idle');
      return true;
    } else if (SP.style === 'hitrun') {
      if (backT <= 0) return false;
      dir = want + PI; v *= 1.4;
    } else return false;
    const go = steer(dir, dt);
    if (go === null) { prowlSide = -prowlSide; backT = 0; return false; } // 막히면 반대로 돌거나 그만 물러남
    heading += wrap((face ?? go) - heading) * Math.min(1, dt * 6);
    const step = v * dt, nx = px + Math.sin(go) * step, nz = pz + Math.cos(go) * step;
    if (free(nx, nz)) { px = nx; pz = nz; }
    const gait = face != null && MO.back ? 'back' : 'walk'; // 노려보며 물러날 땐 뒷걸음 동작 (있는 몬스터만)
    if (key !== gait) play(gait);
    return true;
  }

  // 공격이 닿는 순간 (내 캐릭터 · 곁의 용병)
  const MERC_KEYS = new Set(['swing', 'bite', 'spray', 'tail', 'pop', 'dive', 'tide', 'flop']); // 용병도 맞는 공격 (me.merc 번호 · 움찔만, 느려짐·출혈 없음)
  const hurt = (mul, me) => me?.merc !== undefined ? void onAttackMerc?.(me.merc, px, pz, { ...STATS, atk: Math.round(STATS.atk * mul) }) : onAttack?.(px, pz, mul === 1 ? STATS : { ...STATS, atk: Math.round(STATS.atk * mul) }, id);
  function strike(me) {
    if (!me) return;
    const d = Math.hypot(me.x - px, me.z - pz);
    const ang = Math.abs(wrap(Math.atan2(me.x - px, me.z - pz) - heading));
    if (key === 'swing' || key === 'bite') {
      if (ang < 1.1 && d < BODY_R + SP.reach && hurt(1, me) && SP.bleed && Math.random() < SP.bleed.chance) onStatus?.('bleed', SP.bleed.time, '물려서 피가 나요! 체력이 조금씩 닳아요', STATS);
    } else if (key === 'spray') {
      if (ang < FAN_HALF + 0.1 && d < SP.spray + 0.3 && hurt(SP.sprayMul ?? 1.2, me)) {
        if (SP.slow) onSlow?.(SP.slow, '물감을 뒤집어썼어요! 잠깐 느려져요');
        if (SP.sprayBlind) onStatus?.('blind', SP.sprayBlind, '물감이 얼굴에 튀어 앞이 잘 안 보여요!', STATS);
      }
    } else if (key === 'roar') {
      if (d < SP.roar.r) { hurt(0.3, me); onSlow?.(SP.roar.slow, SP.roar.msg ?? '엄마곰의 포효! 잠깐 느려져요'); }
    } else if (key === 'tail') {
      if (d < SP.tailR) hurt(1.3, me);
    } else if (key === 'pop') {
      if (d < SP.hide.popR) hurt(1.4, me);
    } else if (key === 'dive') {
      if (d < SP.dive.r && hurt(SP.dive.mul, me) && SP.bleed?.dive) onStatus?.('bleed', SP.bleed.dive, '악어 이빨에 물렸어요! 피가 나서 체력이 조금씩 닳아요', STATS);
    } else if (key === 'tide') {
      if (d < SP.tide.r + 0.3 && Math.abs(wrap(Math.atan2(me.x - px, me.z - pz) - DIRS[tideDir][1])) < PI / 2 && hurt(SP.tide.mul, me) && SP.tide.push && !me.merc) onPush?.(px, pz, SP.tide.push); // (연 꼬리 용의 돌풍은 밀어내기도 한다)
    } else if (key === 'burst' && SP.gimmick.len) { // 줄자: 되감기는 줄 둘레를 끌고 감
      const B = SP.gimmick.burst;
      if (inLane(me, px, pz, heading, SP.gimmick.len, B.halfW)) { if (hurt(B.mul, me) && d > BODY_R + 1.5) onPush?.(px, pz, -(d - BODY_R - 1), SP.gimmick.failMsg); else onHint?.(SP.gimmick.failMsg); }
    } else if (key === 'burst' && SP.gimmick.burst.spikes) { // 눈 결정이 깨짐: 싸움터 가운데에서 가지 여섯 방향으로 얼음 가시 (가지 사이는 안 맞는다)
      const K = SP.gimmick.burst.spikes;
      if (Array.from({ length: K.n }, (_, i) => SP.gimmick.a0 + (i / K.n) * PI * 2).some((a) => inLane(me, HX, HZ, a, K.len, K.halfW))) { hurt(SP.gimmick.burst.mul, me); onHint?.(SP.gimmick.failMsg); }
    } else if (key === 'burst') { // 기믹을 못 풂
      if (d < SP.gimmick.burst.r) { hurt(SP.gimmick.burst.mul, me); if (SP.gimmick.burst.slow) onSlow?.(SP.gimmick.burst.slow, SP.gimmick.failMsg); else onHint?.(SP.gimmick.failMsg); }
    } else if (key === 'flop') {
      if (d < SP.flop.r) hurt(SP.flop.mul, me);
    }
  }
  // 큰 공격 효과 (모든 화면): 뿌린 물감 · 꼬리 바람
  function strikeFx() {
    const gy = -curveDrop(px, pz);
    if (key === 'spray') {
      for (let i = 0; i < 6; i++) {
        const a = heading + (i / 5 - 0.5) * FAN_HALF * 2, r = SP.spray * (0.35 + 0.6 * Math.random());
        FX.burst(kind === 'mulgam' ? 'paint' : DUST, 4, px + Math.sin(a) * r, gy + 0.2, pz + Math.cos(a) * r, { floor: gy, power: 0.8 });
      }
    } else if (key === 'roar') {
      for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; if (SP.roar.fx) for (const r of [0.4, 0.65, 0.9]) { const x = px + Math.sin(a) * SP.roar.r * r, z = pz + Math.cos(a) * SP.roar.r * r, y = -curveDrop(x, z), o = { floor: y, power: 1.2, dir: [Math.sin(a), Math.cos(a)], spread: 0.6 }; FX.burst(SP.roar.fx, 3, x, y + 0.5, z, o); FX.burst(DUST, 2, x, y + 0.3, z, o); } // 모래 하품: 모래바람이 둘레로 밀려 나감
        else FX.burst('leaf', 2, px + Math.sin(a) * SP.roar.r * 0.8, gy + 1.2, pz + Math.cos(a) * SP.roar.r * 0.8, { floor: gy, power: 0.8 }); }
    } else if (key === 'tail') {
      for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; FX.burst('dust', 2, px + Math.sin(a) * SP.tailR * 0.8, gy + 0.1, pz + Math.cos(a) * SP.tailR * 0.8, { floor: gy, power: 0.8, dir: [Math.sin(a), Math.cos(a)], spread: 0.6 }); }
    } else if (key === 'dive') { // 물보라 (줄자는 모래)
      const fx = SP.dive.fx ?? 'splash';
      if (!isFollow()) gim?.pop?.(px, pz); // 일각고래: 금 간 얼음판 밑에서 솟았으면 판이 깨진다
      if (SP.dive.fx) onQuake?.(px, pz, 1, 14);
      for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2, r = SP.dive.r * (0.3 + 0.5 * (i % 2)); FX.burst(fx, 3, px + Math.sin(a) * r, gy + 0.2, pz + Math.cos(a) * r, { floor: gy, power: 1.2 }); }
      FX.burst(fx, 16, px, gy + 0.5, pz, { floor: gy, power: 1.4, ring: true });
      if (SP.dust) { FX.burst(fx, 26, px, gy + 0.6, pz, { floor: gy, power: 2.1 }); for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; FX.burst(DUST, 3, px + Math.sin(a) * SP.dive.r * 0.6, gy + 0.2, pz + Math.cos(a) * SP.dive.r * 0.6, { floor: gy, power: 1.5, dir: [Math.sin(a), Math.cos(a)], spread: 0.5 }); } } // 모래 기둥과 둘레 먼지
    } else if (key === 'burst' && SP.gimmick.len) laneFx(SP.gimmick.len, 'redsand', -1);
    else if (key === 'burst' && SP.gimmick.burst.spikes) { // 얼음 가시: 싸움터 가운데에서 여섯 방향으로 솟는다
      const K = SP.gimmick.burst.spikes;
      for (let i = 0; i < K.n; i++) for (let j = 1; j <= 7; j++) {
        const a = SP.gimmick.a0 + (i / K.n) * PI * 2, r = K.len * j / 7, x = HX + Math.sin(a) * r, z = HZ + Math.cos(a) * r, y = -curveDrop(x, z);
        echoWait.push({ t: 0.04 * j, fn: () => { FX.burst('frost', 4, x, y + 0.3, z, { floor: y, power: 1.2 }); FX.burst('snowpuff', 2, x, y + 0.2, z, { floor: y, power: 0.8 }); } });
      }
      onQuake?.(px, pz, 0.9, 14);
    }
    else if (key === 'tide' || key === 'burst') { // 파도: 반원(기믹 실패는 둥글게)으로 물보라가 밀려 나감
      const all = key === 'burst', L = all ? SP.gimmick.burst.r : SP.tide.r, a0 = DIRS[tideDir][1], n = all ? 16 : 11;
      const ox = px, oz = pz;
      const row = (k) => {
        for (let i = 0; i < n; i++) {
          const a = all ? (i / n) * PI * 2 : a0 + (i / (n - 1) - 0.5) * PI * 0.94, r = L * k / 3.3, x = ox + Math.sin(a) * r, z = oz + Math.cos(a) * r, y = -curveDrop(x, z), o = { floor: y, power: 0.8 + 0.15 * k, dir: [Math.sin(a), Math.cos(a)], spread: 0.5 };
          FX.burst(SP.tide?.fx?.[0] ?? 'surf', 3, x, y + 0.15, z, o);
          FX.burst(SP.tide?.fx?.[1] ?? 'foam', 2, x, y + 0.12, z, o);
        }
      };
      row(1);
      for (const k of [2, 3]) echoWait.push({ t: 0.13 * (k - 1), fn: () => row(k) }); // 안에서 밖으로 차례차례
      if (!all) {
        const out = (t) => L * (1 - (1 - Math.min(1, t / 0.4)) ** 2);
        echo(surf[1], 0.8, (u, t) => [ox, oz, a0, out(t), out(t), 0.7 * (1 - u) ** 0.8]);
        echo(surf[0], 2.6, (u, t) => [ox, oz, a0, out(t), out(t), 0.4 * Math.min(1, u * 3.2) * (1 - u)]); // 물이 빠지고 젖은 모래가 천천히 마름
      }
      onQuake?.(px, pz, 0.9, 14);
    } else if (key === 'pop') {
      for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; FX.burst('dust', 2, px + Math.sin(a) * SP.hide.popR * 0.7, gy + 0.1, pz + Math.cos(a) * SP.hide.popR * 0.7, { floor: gy, power: 0.9, dir: [Math.sin(a), Math.cos(a)], spread: 0.6 }); }
    } else if (key === 'flop') { // 쿵: 충격파 두 겹 · 진흙이 높이 튀고 흙먼지가 둘레로 · 화면이 흔들림 · 진흙탕 셋이 남음
      const R = SP.flop.r;
      wave(px, pz, BODY_R, R * 2.2, 0.7, '#fff4d6', 0.75);
      wave(px, pz, BODY_R * 0.6, R * 1.3, 1.1, '#7a5a34', 0.55);
      for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2; FX.burst('dust', 3, px + Math.sin(a) * R * 0.85, gy + 0.1, pz + Math.cos(a) * R * 0.85, { floor: gy, power: 1.3, dir: [Math.sin(a), Math.cos(a)], spread: 0.5 }); }
      FX.burst('mud', 26, px, gy + 0.4, pz, { floor: gy, power: 1.1, ring: true });
      FX.burst('stone', 12, px, gy + 0.3, pz, { floor: gy, power: 1.2, ring: true });
      FX.burst('splash', 10, px, gy + 0.3, pz, { floor: gy, power: 1.2 });
      onQuake?.(px, pz, phase2 ? 1.6 : 1.3, 16);
      const a0 = rnd(9) * PI * 2;
      puddles.forEach((sp, i) => {
        const a = a0 + (i / puddles.length) * PI * 2, r = SP.flop.r * (0.55 + 0.3 * rnd(i + 60));
        let x = px + Math.sin(a) * r, z = pz + Math.cos(a) * r;
        if (!free(x, z)) { x = px; z = pz; }
        Object.assign(sp, { x, z, fly: -1, left: SP.splat.life * (phase2 ? SP.rageLife ?? 1 : 1), tick: 0.3 });
        sp.glob.visible = false;
        sp.m.place(x, z, rnd(i + 70) * PI * 2, SP.splat.r);
      });
    } else if (key === 'ooze' && mist) { // 귀샘 독: 둘레에 독 안개 (beats 'mist' 가 고리·안개 덩어리를 같이 그림)
      Object.assign(mist, { x: px, z: pz, left: SP.ooze.life, tick: 0, fx: 0 });
    } else if (key === 'swing' || key === 'bite') {
      FX.burst(kind === 'mulgam' ? 'paint' : DUST, 6, px + Math.sin(heading) * (BODY_R + 0.8), gy + 0.5, pz + Math.cos(heading) * (BODY_R + 0.8), { floor: gy, power: 0.7 });
    }
  }

  // 줄자가 지나간 줄을 따라 모래가 튐 (dir: 1 앞으로 뻗음 · -1 되감음)
  function laneFx(len, fx, dir) {
    if (!root.visible) return;
    for (let m = 1; m <= len; m++) { const x = px + Math.sin(heading) * m, z = pz + Math.cos(heading) * m, y = -curveDrop(x, z); FX.burst(fx, 4, x, y + 0.1, z, { floor: y, power: 0.9, dir: [Math.sin(heading) * dir, Math.cos(heading) * dir], spread: 0.9 }); if (SP.dust && m % 2) FX.burst(DUST, 2, x, y + 0.1, z, { floor: y, power: 0.8 }); }
    onQuake?.(px, pz, 0.7, 14);
  }

  // 졸개 부르기: 서버가 정해 준 종류·이름으로 (모든 화면이 같이). 와르르 쏟기·울부짖기 동작의 hit 때 보스 앞에 하나씩
  let callKinds = [], callIds = [], called = 0;
  const pickKinds = () => [0, 1, 2].map(() => Math.floor(Math.random() * (SP.minions?.length ?? 1)));
  const callKey = kind === 'mulgam' ? 'spill' : 'howl';
  function startCall(kinds, ids) {
    callKinds = kinds.slice(0, SP.spillN).map((k) => SP.minions[k] ?? SP.minions[0]);
    callIds = ids.slice(0, SP.spillN);
    called = 0;
    play(callKey);
  }
  function callOne(i, near) {
    const a = heading + (i - (callKinds.length - 1) / 2) * 0.9;
    const r = BODY_R + (near ? 1.4 : 2.2);
    const m = summon?.(callKinds[i], px + Math.sin(a) * r, pz + Math.cos(a) * r, SP.minionLv ?? Math.max(1, STATS.lv - 4), callIds[i] ?? null);
    if (m) minions.push(m);
    const gy = -curveDrop(px, pz);
    FX.burst(kind === 'mulgam' ? 'paint' : DUST, 8, px + Math.sin(a) * r, gy + 0.2, pz + Math.cos(a) * r, { floor: gy, power: 0.9, ring: true });
  }
  function callStep() {
    if (key !== callKey) { while (called < callKinds.length) callOne(called++, true); return; } // 따르는 화면: 부르는 도중에 다음 동작을 받아 끊겨도 남은 졸개는 나온다
    const at = MO[callKey].hit;
    while (called < callKinds.length && motionT >= at + called * 0.2) callOne(called++, true);
  }

  // 큰 공격 고르기 (정하는 화면)
  function bigAttack(foe, near) {
    const behind = Math.abs(wrap(Math.atan2(foe.x - px, foe.z - pz) - heading)) > 1.3; // 돌아보기 전: 상대가 뒤나 옆에 있음
    heading = Math.atan2(foe.x - px, foe.z - pz);
    const r = Math.random();
    if (kind === 'mulgam') {
      play(near < SP.spray - 1 && r < 0.4 ? 'spray' : r < 0.72 ? 'stroke' : 'splat');
      bigCool = (6 + Math.random() * 2) * cool();
    } else if (kind === 'eomgom') {
      play(near < SP.spray - 0.5 && r < 0.3 ? 'spray' : near < SP.roar.r - 1 && r < 0.5 ? 'roar' : near < SP.quake.rings.at(-1) && r < 0.78 ? 'quake' : 'splat');
      bigCool = (6 + Math.random() * 2) * cool();
    } else if (kind === 'sphinx') { // 돌이 떨어진 기술은 빼고 고름 (수수께끼를 맞힌 만큼 쉬워진다)
      const B = gim.puzzle.broken, can = [];
      if (near < SP.spray - 0.5) can.push('spray', 'spray');
      if (!(B & 1)) can.push('splat', 'splat');
      if (!(B & 2) && near < SP.roar.r - 1) can.push('roar', 'roar');
      if (!(B & 4) && phase2 && near < SP.quake.rings.at(-1)) can.push('quake', 'quake', 'quake');
      if (!can.length) { bigCool = 1.5; return; }
      play(can[Math.floor(r * can.length)]);
      bigCool = (6 + Math.random() * 2) * cool();
    } else if (kind === 'daram') {
      play(near < SP.dash.len - 2 && r < 0.35 ? 'dash' : r < 0.7 ? 'volley' : 'splat');
      bigCool = (5.5 + Math.random() * 2) * cool();
    } else if (kind === 'dukkeobi') { // 붙어 있으면 독 · 조금 떨어져 있으면 혀 · 멀면 덮치기
      const T = SP.tongue;
      if (near < SP.ooze.near && oozeCool <= 0 && r < 0.65) { play('ooze'); oozeCool = SP.ooze.cool * cool(); }
      else if (near > BODY_R + 2.5 && near < T.len - 0.5 && r < 0.75) play('tongue'); // 혀가 닿는 거리면 주로 혀
      else if (near > 3) { play('flop'); chainLeft = phase2 ? SP.flop.chain : 0; }
      else { bigCool = 1.2; return; } // 바짝 붙음: 이번엔 물기로
      bigCool = (5 + Math.random() * 2) * cool();
    } else if (kind === 'oncheon') { // 가까우면 수건 휘두르기 · 물장구, 멀면 뜨거운 물 끼얹기
      play(near < SP.spray - 0.5 && r < 0.35 ? 'spray' : near < SP.quake.rings.at(-1) && r < 0.65 ? 'quake' : 'splat');
      bigCool = (5 + Math.random() * 2) * cool();
    } else if (kind === 'ilgak') { // 물 뿜기 (솟구치기는 따로: diveCool)
      play('splat');
      bigCool = (6 + Math.random() * 2) * cool();
    } else if (kind === 'maemeo') { // 가까우면 엄니 쓸기 · 눈보라 숨 · (화나면) 땅울림, 멀면 코 내려치기 · 눈사태
      const can = ['tide', 'tide'];
      if (near < SP.spray - 0.5) can.push('spray', 'spray');
      if (near < SP.stroke.len - 0.5) can.push('stroke', 'stroke');
      if (near < SP.roar.r - 1) can.push('roar');
      if (phase2 && near < SP.quake.rings.at(-1)) can.push('quake', 'quake');
      play(can[Math.floor(r * can.length)]);
      bigCool = (6 + Math.random() * 2) * cool();
    } else if (kind === 'yeonyong') { // 가까우면 꼬리 휘감기, 조금 떨어지면 찬 숨 · 돌풍
      const can = ['stroke', 'stroke', 'tide'];
      if (near < SP.tailR - 0.5) can.push('tail', 'tail', 'tail');
      play(can[Math.floor(r * can.length)]);
      bigCool = (5.5 + Math.random() * 2) * cool();
    } else if (kind === 'silo') { // 가까우면 울림 고리 · 멀면 들이받기
      play(near < SP.quake.rings.at(-1) - 1 && r < 0.55 ? 'quake' : 'dash');
      bigCool = (6 + Math.random() * 2) * cool();
    } else if (kind === 'sorage') { // 가까우면 파도·물거품 · 멀면 구르기
      if (near < SP.tide.r - 1 && r < 0.4) { play('tide'); chainLeft = phase2 ? SP.tide.chain : 0; }
      else play(near > 4 && r < 0.75 ? 'dash' : 'splat');
      bigCool = (6 + Math.random() * 2) * cool();
    } else if (kind === 'julja') { // 뻗기가 주 기술 (솟구치기는 따로: diveCool)
      play('stretch'); chainLeft = phase2 ? SP.stretch.chain : 0;
      bigCool = (6 + Math.random() * 2) * cool();
    } else if (kind === 'gaemi') { // 모래 끼얹기 (뒤집기는 따로: flipCool)
      play('splat');
      bigCool = (6 + Math.random() * 2) * cool();
    } else if (kind === 'parao') { // 멀면 털실 공, 가까우면 햇살 긋기 (한낮의 해는 따로: flipCool)
      play(near > 5 ? (r < 0.65 ? 'ball' : 'stroke') : r < 0.35 ? 'ball' : 'stroke');
      bigCool = (6 + Math.random() * 2) * cool();
    } else if (kind === 'akeo') { // 매복꾼: 꼬리는 뒤·옆 학생에게 · 돌진은 화났을 때만 · 앞에서는 잠수(따로)와 물기로
      if (near < SP.tailR - 0.5 && (behind || r < 0.25)) play('tail');
      else if (phase2 && near < SP.dash.len - 1) play('dash');
      else { bigCool = 1.5; return; } // 이번엔 큰 공격 없이 다가가 물기
      bigCool = (5.5 + Math.random() * 2) * cool();
    } else {
      if (near < SP.tailR - 0.5 && r < (SP.splat ? 0.35 : 0.5)) play('tail');
      else if (SP.splat && r > 0.65) play('splat'); // 만년필: 먹물 방울
      else {
        play('dash');
        if (SP.chain) chainLeft = phase2 ? SP.chain[1] : hp < STATS.hp * (SP.howlHp ?? 0) ? SP.chain[0] : 0; // 사냥 몰이 · 꺾어 긋기
      }
      bigCool = (5.5 + Math.random() * 2) * cool();
    }
    if (SP.style === 'circle') { prowlT = durOf(key) + 2 + Math.random() * 1.5; prowlSide = Math.random() < 0.5 ? 1 : -1; } // 늑대: 큰 공격 뒤 다시 맴돎
    smallCool = Math.max(smallCool, 0.8);
  }

  // 달려들기: 앞으로 쏜살같이 (모든 화면이 스스로 옮김). 막히면 거기서 멈춤 · 몸에 닿으면 아픔 (내 캐릭터만)
  function dashStep(dt, me) {
    if (key !== 'dash') return;
    const [t0, t1] = MO.dash.run;
    if (inks.length && motionT >= t0 && inkSeq !== mseq) { inkSeq = mseq; ink = Object.assign(inks[inkNext++ % inks.length], { x: px, z: pz, a: heading, len: 0, left: SP.ink.life, tick: 0 }); } // 먹물 줄 긋기 시작
    if (motionT < t0 || motionT > t1) return;
    const step = (dashLen / (t1 - t0)) * dt;
    const nx = px + Math.sin(heading) * step, nz = pz + Math.cos(heading) * step;
    if (free(nx, nz)) { px = nx; pz = nz; }
    dashFx -= dt;
    if (dashFx <= 0 && root.visible) { dashFx = 0.05; const gy = -curveDrop(px, pz); FX.burst(DUST, 2, px - Math.sin(heading) * BODY_R, gy + 0.08, pz - Math.cos(heading) * BODY_R, { floor: gy, power: 0.8, dir: [-Math.sin(heading), -Math.cos(heading)], spread: 0.6 }); }
    if (me && !dashHit && Math.hypot(me.x - px, me.z - pz) < BODY_R + 0.6) { dashHit = true; if (hurt(1.6, me) && SP.dash.st) onStatus?.(SP.dash.st, STATS, MONSTERS[kind]?.name); }
    if (ink && inkSeq === mseq) ink.len = Math.hypot(px - ink.x, pz - ink.z);
  }
  // 줄(시작 x, z · 방향 a · 길이 len · 반폭 hw) 안에 있는지
  const inLane = (p, x, z, a, len, hw) => {
    const dx = p.x - x, dz = p.z - z, s = Math.sin(a), c = Math.cos(a);
    const f = dx * s + dz * c;
    return f >= -0.3 && f <= len + 0.3 && Math.abs(dx * c - dz * s) < hw;
  };
  // 털실 공의 길: 곧장 가다 벽이나 기둥에 닿으면 한 번 튕김 (자리와 방향이 같아 모든 화면이 같다)
  function ballPath() {
    const B = SP.ball, legs = [];
    let x = px + Math.sin(heading) * BODY_R, z = pz + Math.cos(heading) * BODY_R, a = heading;
    const open = (qx, qz) => Math.hypot(qx - HX, qz - HZ) < AR - B.r - 0.2 && !PARAO_ROOM.pillars.some(([ox, oz]) => Math.hypot(qx - HX - ox, qz - HZ - oz) < PARAO_ROOM.r + B.r);
    for (const L of [B.len, B.len2]) {
      let d = 0;
      while (d < L && open(x + Math.sin(a) * (d + 0.1), z + Math.cos(a) * (d + 0.1))) d += 0.1;
      legs.push([x, z, a, d]);
      x += Math.sin(a) * d; z += Math.cos(a) * d;
      if (d >= L - 0.05) break;
      let nx = HX - x, nz = HZ - z; // 벽: 가운데 쪽으로 · 기둥: 기둥에서 멀어지는 쪽으로
      const p = PARAO_ROOM.pillars.find(([ox, oz]) => Math.hypot(x - HX - ox, z - HZ - oz) < PARAO_ROOM.r + B.r + 0.15);
      if (p) { nx = x - HX - p[0]; nz = z - HZ - p[1]; }
      const n = Math.hypot(nx, nz) || 1, vx = Math.sin(a), vz = Math.cos(a), k = 2 * (vx * nx + vz * nz) / n;
      a = Math.atan2(vx - k * nx / n, vz - k * nz / n);
    }
    return legs;
  }
  // 공 굴리기 (모든 화면이 스스로, 아픔은 내 캐릭터만 한 번)
  function ballStep(dt, me) {
    if (!ball) return;
    const B = SP.ball, total = ball.legs.reduce((s, l) => s + l[3], 0);
    if (state !== 'fight' || (ball.go < 0 && key !== 'ball')) { ball = null; yarn.visible = false; return; }
    if (ball.go < 0) { // 던지기 전: 머리 위에 떠서 커짐
      const k = Math.min(1, motionT / (MO.ball.at - 0.12)), e = Math.max(0, (motionT - MO.ball.at + 0.12) / 0.12);
      yarn.visible = root.visible;
      yarn.scale.setScalar(B.r * outBack(Math.max(0.01, k)));
      yarn.position.set(px + Math.sin(heading) * BODY_R * e, -curveDrop(px, pz) + (LABEL_Y + 0.5) * (1 - e) + B.r * e, pz + Math.cos(heading) * BODY_R * e);
      yarn.rotation.y += dt * 4;
      if (motionT >= MO.ball.at) ball.go = 0;
      return;
    }
    ball.go += B.v * dt;
    let d = ball.go, i = 0;
    if (ball.legs[1] && d > ball.legs[0][3]) { d -= ball.legs[0][3]; i = 1; if (!ball.bounced) { ball.bounced = true; const [x, z] = ball.legs[1], y = -curveDrop(x, z); FX.burst('star', 8, x, y + 0.8, z, { floor: y, power: 1, ring: true }); } }
    const [x0, z0, a, L] = ball.legs[i], x = x0 + Math.sin(a) * Math.min(d, L), z = z0 + Math.cos(a) * Math.min(d, L), y = -curveDrop(x, z);
    const end = Math.max(0, ball.go - total) / 3; // 멈춘 뒤 스르르 풀림
    yarn.visible = root.visible && end < 1;
    yarn.scale.setScalar(B.r * Math.max(0.02, 1 - end));
    yarn.position.set(x, y + B.r * (1 - end), z);
    yarn.rotation.set(Math.min(d, L) / B.r, a, 0, 'YXZ');
    if (root.visible && end === 0 && (dashFx -= dt) <= 0) { dashFx = 0.07; FX.burst('sparkle', 2, x, y + 0.2, z, { floor: y, power: 0.5 }); }
    if (me && !ball.hit && end === 0 && Math.hypot(me.x - x, me.z - z) < B.r + 0.45) { ball.hit = true; hurt(B.mul, me); }
    if (end >= 1) ball = null;
  }
  // 먹물 줄: 남은 동안 보이고, 밟고 있으면 tick 초마다 아프고 느려짐 (내 캐릭터만)
  function inkStep(dt, me) {
    for (const k of inks) {
      k.left -= dt;
      const on = k.left > 0 && k.len > 0.3 && root.parent && onShown;
      k.m.mesh.visible = !!on;
      if (!on) continue;
      k.m.place(k.x, k.z, k.a, SP.ink.halfW, k.len);
      k.m.fit(0.035);
      k.m.mesh.material.opacity = 0.8 * Math.min(1, k.left / 1.2);
      k.tick -= dt;
      if (me && k.tick <= 0 && inLane(me, k.x, k.z, k.a, k.len, SP.ink.halfW)) {
        k.tick = SP.ink.tick;
        hurt(SP.ink.mul, me);
        onSlow?.(SP.ink.slow, '먹물을 밟았어요! 잠깐 느려져요');
      }
    }
  }
  // 여러 번 닿는 기술 · 잠수 (모든 화면이 스스로 셈, 아픔은 내 캐릭터만)
  function skillStep(dt, me, follow) {
    const S = SP[key];
    const gy = -curveDrop(px, pz);
    if (key === 'stroke') { // 무지개 붓질: 줄마다 정해진 때에 닿음
      while (sub < strokeHits.length && motionT >= strokeHits[sub]) {
        const a = strokeA[sub++], ray = rays[sub - 1], rx = px, rz = pz;
        if (ray) { // 햇살: 넓은 금빛 띠가 번쩍하고 가운데 하얀 줄기가 가늘어지며 사라짐
          echo(ray[0], 0.6, (u) => [rx, rz, a, S.halfW, S.len, 0.8 * (1 - u) ** 1.4]);
          echo(ray[1], 0.45, (u) => [rx, rz, a, S.halfW * 0.6 * (1 - u), S.len, 0.95 * (1 - u * u)]);
        }
        if (me && inLane(me, px, pz, a, S.len, S.halfW)) { hurt(S.mul, me); if (S.slow) onSlow?.(S.slow, '물감 붓질에 맞았어요! 잠깐 느려져요'); }
        if (root.visible) for (let i = 1; i <= 6; i++) FX.burst(S.fx ?? 'paint', 3, px + Math.sin(a) * S.len * i / 6, gy + 0.2, pz + Math.cos(a) * S.len * i / 6, { floor: gy, power: 0.8 });
      }
    } else if (key === 'quake') { // 땅울림: 안쪽부터 한 겹씩
      while (sub < S.hits.length && motionT >= S.hits[sub]) {
        const r1 = S.rings[sub], r0 = sub ? S.rings[sub - 1] : 0;
        sub++;
        const d = me && Math.hypot(me.x - px, me.z - pz);
        if (me && d >= r0 - 0.2 && d < r1 + 0.2 && hurt(S.mul, me) && S.stun) onStun?.(S.stun, '땅이 울려 휘청! 잠깐 꼼짝 못 해요');
        if (root.visible) {
          const n = Math.round(6 + r1 * 1.6), rr = (r0 + r1) / 2;
          for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; FX.burst(i % 2 ? (SP.dust ? 'sand' : 'stone') : DUST, 2, px + Math.sin(a) * rr, gy + 0.1, pz + Math.cos(a) * rr, { floor: gy, power: 0.9 }); }
        }
      }
    } else if (key === 'volley') { // 볼주머니 연발: 쏘는 순간 상대가 선 자리로 한 알씩
      if (lastFoe) heading += wrap(Math.atan2(lastFoe.x - px, lastFoe.z - pz) - heading) * Math.min(1, dt * 6);
      const n = phase2 ? S.rage : S.n, gap = phase2 ? S.rageGap : S.gap;
      while (sub < n && motionT >= S.start + sub * gap) {
        const sp = puddles[sub % puddles.length], f = lastFoe ?? { x: px + Math.sin(heading) * 4, z: pz + Math.cos(heading) * 4 };
        let tx = f.x + (rnd(sub + 30) - 0.5) * 1.2, tz = f.z + (rnd(sub + 40) - 0.5) * 1.2;
        const d = Math.hypot(tx - HX, tz - HZ);
        if (d > AR - 1) { tx = HX + ((tx - HX) / d) * (AR - 1); tz = HZ + ((tz - HZ) / d) * (AR - 1); }
        Object.assign(sp, { x: tx, z: tz, fx: px + Math.sin(heading) * BODY_R * 0.5, fz: pz + Math.cos(heading) * BODY_R * 0.5, fly: 0, left: 0, dur: S.fly, r: S.r, mul: S.mul, shot: true });
        sp.m.mesh.visible = false;
        sub++;
      }
    } else if (key === 'stretch') { // 줄자: 뻗는 순간 · 되감는 순간
      const at = [MO.stretch.hit, MO.stretch.reel];
      while (sub < 2 && motionT >= at[sub]) {
        const reel = sub++ === 1;
        laneFx(reachLen, 'redsand', reel ? -1 : 1);
        if (!me || !inLane(me, px, pz, heading, reachLen, reel ? S.reelW : S.halfW)) continue;
        const d = Math.hypot(me.x - px, me.z - pz) - (BODY_R + S.pull);
        if (hurt(reel ? S.reelMul : S.mul, me) && reel && d > 0.3) onPush?.(px, pz, -d, '촤르륵! 줄자에 끌려가요!');
      }
    } else if (key === 'sun') { // 한낮의 해: 번쩍! 그림자 밖이면 아프고 눈부심 → 맡은 화면이 거울을 보고 무너뜨림
      if (sub || motionT < sunHit) return;
      sub = 1;
      if (me && inArena(me) && !gim.shaded(me) && hurt(S.mul, me)) onStatus?.('blind', S.blind, '눈부셔요! 다음에는 기둥 그림자에 숨어요', STATS);
      gim.flash(!follow);
    } else if (key === 'tap') { if (!sub && motionT >= MO.tap.at) { sub = 1; if (!follow) gim.turn(); }
    } else if (key === 'flip') { // 모래시계 뒤집기: 흐르는 동안 끌리고, 위험한 자리에 있으면 tick 초마다 아픔
      const { from, to } = MO.flip, v = gim.sandIn ? -S.v : S.v;
      if (motionT < from || motionT > to || !me || !inArena(me)) return;
      const [vx, vz] = flowPull(me, px, pz, v, BODY_R + 0.8);
      if (vx || vz) onDrag?.(vx * dt, vz * dt);
      while (motionT >= from + 0.5 + sub * S.tick) { sub++; const d = Math.hypot(me.x - px, me.z - pz); if (gim.sandIn ? d < S.inR : d > AR - 1 - S.edge) hurt(S.mul, me); }
    } else if (key === 'tongue') { // 혀 낚아채기: 줄마다 정해진 때에 · 맞으면 입 앞까지 끌려옴 (한 번만)
      const T = SP.tongue;
      while (sub < tongueHits.length && motionT >= tongueHits[sub]) {
        const a = tongueA[sub++];
        if (root.visible) { // 혀끝이 쩍 닿는 자리: 물보라 · 작은 고리 · 혀가 지나간 줄에 흙먼지
          const tx = px + Math.sin(a) * T.len, tz = pz + Math.cos(a) * T.len, ty = -curveDrop(tx, tz);
          FX.burst('splash', 10, tx, ty + 0.4, tz, { floor: ty, power: 0.9 });
          wave(tx, tz, 0.2, 1.6, 0.45, '#ff9cba', 0.6);
          for (let i = 2; i <= 6; i += 2) FX.burst('dust', 2, px + Math.sin(a) * T.len * i / 7, gy + 0.1, pz + Math.cos(a) * T.len * i / 7, { floor: gy, power: 0.5 });
        }
        if (me && !caught && inLane(me, px, pz, a, T.len, T.halfW)) {
          caught = true;
          const d = Math.hypot(me.x - px, me.z - pz) - (BODY_R + T.pull);
          if (hurt(T.mul, me) && d > 0.3) onPush?.(px, pz, -d, '혀에 붙잡혀 끌려가요!');
        }
      }
    } else if ((key === 'flop' || key === 'hop') && jumpTo) { // 뛰는 동안 공중에서 앞으로 (모든 화면이 스스로)
      const [j0, j1] = MO[key].jump;
      if (motionT >= j0) {
        const k = Math.min(1, (motionT - j0) / (j1 - j0)), e = k * k * (3 - 2 * k);
        px = jumpFrom[0] + (jumpTo[0] - jumpFrom[0]) * e; pz = jumpFrom[1] + (jumpTo[1] - jumpFrom[1]) * e;
        if (k >= 1) jumpTo = null;
      }
    } else if (key === 'dive') { // 잠수: 가라앉은 동안 물결이 상대를 따라감 (맡은 화면만 옮기고, 따르는 화면은 받은 자리로)
      const D = SP.dive;
      if (!follow && lastFoe && motionT >= D.sink && motionT < D.sink + D.chase) {
        const want = Math.atan2(lastFoe.x - px, lastFoe.z - pz), d = Math.hypot(lastFoe.x - px, lastFoe.z - pz);
        heading = want;
        const step = Math.min(d, (gim?.active && D.lure ? D.lure : D.speed * spd()) * dt), nx = px + Math.sin(want) * step, nz = pz + Math.cos(want) * step;
        if (free(nx, nz)) { px = nx; pz = nz; }
      }
      dashFx -= dt;
      if (underwater() && motionT >= D.sink * 0.6 && dashFx <= 0 && root.visible) { dashFx = D.fx ? 0.07 : 0.12; FX.burst(D.fx ?? 'splash', D.fx ? 4 : 2, px, gy + 0.1, pz, { floor: gy, power: D.fx ? 0.7 : 0.5, ring: !!D.fx }); if (SP.dust) FX.burst(DUST, 1, px, gy + 0.1, pz, { floor: gy, power: 0.6 }); } // 물결 방울 (줄자는 모래가 불룩불룩)
    }
  }
  // 잠수할 때 몸이 내려간 깊이 (m)
  const sinkY = () => {
    if (key !== 'dive' || state === 'dead' || state === 'gone') return 0;
    const D = SP.dive, t = motionT, hit = MO.dive.hit;
    if (t < D.sink) return D.depth * (t / D.sink) ** 2;
    if (t < hit) return D.depth;
    return D.depth * Math.max(0, 1 - (t - hit) / 0.3);
  };
  // 물감 던지기: hit 때 덩어리 셋이 날아가 fly 초 뒤 땅에 철퍽 → 웅덩이 (life 초 동안, 밟고 있으면 tick 초마다 아픔)
  function splatStep(dt, me) {
    for (const sp of puddles) {
      if (sp.fly >= 0) {
        sp.fly += dt;
        const k = Math.min(1, sp.fly / sp.dur);
        const x = sp.fx + (sp.x - sp.fx) * k, z = sp.fz + (sp.z - sp.fz) * k;
        sp.glob.visible = root.visible;
        if (SP.splat.rain && !sp.shot) sp.glob.position.set(sp.x, -curveDrop(sp.x, sp.z) + 0.3 + 10 * (1 - k * k), sp.z); // 하늘(나무 위)에서 곧장 떨어짐
        else sp.glob.position.set(x, -curveDrop(x, z) + 0.4 + Math.sin(k * PI) * 3.5 * (1 - k * 0.3) + 1.2 * (1 - k), z);
        if (!pool && !SP.splat.look) sp.glob.rotation.x += dt * 14; // 도토리는 빙글빙글 (돌 깃털은 곧게)
        if (k >= 1) {
          sp.fly = -1; sp.glob.visible = false;
          const gy = -curveDrop(sp.x, sp.z);
          if (!pool || sp.shot) { // 도토리: 떨어진 자리 둘레만 한 번 아픔 (웅덩이 없음)
            if (root.visible) { FX.burst(DUST, 8, sp.x, gy + 0.2, sp.z, { floor: gy, power: 0.9, ring: true }); if (SP.splat.look === 'feather') { FX.burst('sand', 10, sp.x, gy + 0.2, sp.z, { floor: gy, power: 1, ring: true }); FX.burst('stone', 5, sp.x, gy + 0.3, sp.z, { floor: gy, power: 0.8 }); } } // 돌 깃털은 돌조각도
            if (me && Math.hypot(me.x - sp.x, me.z - sp.z) < sp.r && hurt(sp.mul, me) && SP.dizzy) onStatus?.('dizzy', SP.dizzy, '도토리에 맞아 어질어질해요!', STATS);
            continue;
          }
          sp.left = SP.splat.life * (phase2 ? SP.rageLife ?? 1 : 1); sp.tick = 0.4;
          sp.m.place(sp.x, sp.z, rnd(sp.x) * PI * 2, SP.splat.r);
          if (root.visible) { FX.burst(SP.splat.fx ?? 'paint', 12, sp.x, gy + 0.2, sp.z, { floor: gy, power: 1, ring: true }); if (SP.splat.fx === 'sand') FX.burst(DUST, 7, sp.x, gy + 0.2, sp.z, { floor: gy, power: 1, ring: true }); }
          if (SP.splatBlind && me && Math.hypot(me.x - sp.x, me.z - sp.z) < SP.splat.r + 0.3) onStatus?.('blind', SP.splatBlind, SP.blindMsg ?? '먹물이 튀어 앞이 잘 안 보여요!', STATS);
          if (SP.splat.land && me && Math.hypot(me.x - sp.x, me.z - sp.z) < SP.splat.r) hurt(SP.splat.land, me);
        }
      }
      if (sp.left > 0) {
        sp.left -= dt;
        sp.m.mesh.visible = sp.left > 0;
        sp.m.mesh.material.opacity = (SP.splat.alpha ?? 0.85) * Math.min(1, sp.left / 1.2);
        if (sp.m.mesh.visible) sp.m.fit(0.04);
        sp.tick -= dt;
        if (me && sp.tick <= 0 && Math.hypot(me.x - sp.x, me.z - sp.z) < SP.splat.r) {
          sp.tick = SP.splat.tick;
          if (SP.splat.slip) onStatus?.({ slip: 1 }); // 일각고래 물 뿜기: 젖은 얼음이 미끄럽다 (아프지 않음)
          else if (SP.splat.slow) onSlow?.(SP.splat.slow, SP.splat.slowMsg ?? '진흙탕에 빠졌어요! 잠깐 느려져요'); // 왕두꺼비 진흙탕: 아프지 않고 느려짐
          else hurt(0.45, me);
        }
      }
    }
  }
  const throwGlobs = () => {
    puddles.forEach((sp, i) => {
      const t = targets[i];
      if (!t) return;
      sp.x = t[0]; sp.z = t[1];
      sp.fx = px + Math.sin(heading) * BODY_R * 0.5; sp.fz = pz + Math.cos(heading) * BODY_R * 0.5;
      sp.fly = 0; sp.left = 0; sp.m.mesh.visible = false;
      sp.dur = SP.splat.fly; sp.r = SP.splat.r; sp.mul = 1.1; sp.shot = false;
    });
  };
  const clearPuddles = () => { puddles.forEach((sp) => { sp.fly = -1; sp.left = 0; sp.glob.visible = false; sp.m.mesh.visible = false; }); for (const k of inks) k.left = 0; if (mist) mist.left = 0; };
  // 독 안개: 남은 동안 보이고 연기가 피어오름 · 안에 있으면 tick 초마다 조금 아프고 중독 (구르는 중엔 안 걸림: main 이 막음)
  function mistStep(dt, me) {
    if (!mist) return;
    mist.left -= dt;
    const on = mist.left > 0 && root.parent && onShown;
    mist.m.mesh.visible = !!on;
    if (!on) return;
    const O = SP.ooze;
    mist.m.place(mist.x, mist.z, 0, O.r);
    mist.m.fit(0.04);
    mist.m.mesh.material.opacity = 0.45 * Math.min(1, mist.left / 1.2);
    mist.fx -= dt;
    if (mist.fx <= 0 && root.visible) { // 안개 덩어리가 몽글몽글 피어오르고, 작은 독 거품이 섞임 · 가장자리는 1.2초마다 옅은 고리
      mist.fx = 0.1;
      const a = Math.random() * PI * 2, r = Math.sqrt(Math.random()) * O.r * 0.9, x = mist.x + Math.sin(a) * r, z = mist.z + Math.cos(a) * r, gy = -curveDrop(x, z);
      FX.burst('miasma', 1, x, gy + 0.15, z, { floor: gy, power: 0.6 });
      if (Math.random() < 0.5) FX.burst('poison', 2, x, gy + 0.2, z, { floor: gy, power: 0.4 });
      mist.ring = (mist.ring ?? 0) - 0.1;
      if (mist.ring <= 0) { mist.ring = 1.2; wave(mist.x, mist.z, O.r * 0.75, O.r * 1.05, 1.1, '#b8dc6a', 0.4); }
    }
    mist.tick -= dt;
    if (me && mist.tick <= 0 && Math.hypot(me.x - mist.x, me.z - mist.z) < O.r) {
      mist.tick = O.tick;
      onStatus?.('poison', O.poison, '독 안개를 마셨어요! 중독돼서 체력이 조금씩 닳아요', STATS); // 안개라 피하기·막기와 상관없이 걸림
    }
  }

  // 몸 동작의 큰 순간 효과 (모든 화면): SP.beats[동작] 의 때마다 한 번
  function beatStep() {
    const B = SP.beats?.[key];
    if (!B || state === 'dead' || state === 'gone') return;
    B.forEach(([t, name], i) => {
      if (motionT < t || beatsDone >> i & 1) return;
      beatsDone |= 1 << i;
      if (!root.visible) return;
      const gy = -curveDrop(px, pz), H = 0.072 * SCALE * SP.size; // H: 몸 높이 (m)
      if (name === 'lift') { // 뒷다리로 땅을 박참: 흙먼지 고리
        wave(px, pz, BODY_R * 0.8, BODY_R * 2.6, 0.5, '#efe2c0', 0.5);
        FX.burst('dust', 18, px, gy + 0.1, pz, { floor: gy, power: 1.2, ring: true });
        FX.burst('mud', 8, px - Math.sin(heading) * BODY_R, gy + 0.2, pz - Math.cos(heading) * BODY_R, { floor: gy, power: 0.7, dir: [-Math.sin(heading), -Math.cos(heading)], spread: 0.7 });
      } else if (name === 'thud') { // 폴짝 착지
        wave(px, pz, BODY_R, BODY_R * 3, 0.5, '#efe2c0', 0.45);
        FX.burst('dust', 12, px, gy + 0.1, pz, { floor: gy, power: 1, ring: true });
        onQuake?.(px, pz, 0.5, 9);
      } else if (name === 'croak') { // 개굴: 울음 고리가 크게 퍼지고 턱밑에서 물방울·반짝이
        wave(px, pz, BODY_R, 11, 0.9, '#d8f0a8', 0.5);
        const fx = px + Math.sin(heading) * BODY_R * 0.8, fz = pz + Math.cos(heading) * BODY_R * 0.8;
        FX.burst('sparkle', 10, fx, gy + H * 0.35, fz, { floor: gy, power: 1.2, ring: true });
        FX.burst('splash', 6, fx, gy + H * 0.3, fz, { floor: gy, power: 0.8 });
        onQuake?.(px, pz, 0.35, 12);
      } else if (name === 'stomp') { // 화나서 앞발로 쿵
        const fx = px + Math.sin(heading) * BODY_R, fz = pz + Math.cos(heading) * BODY_R;
        wave(fx, fz, 0.5, 4.5, 0.55, '#8a6a3a', 0.55);
        FX.burst('mud', 12, fx, gy + 0.2, fz, { floor: gy, power: 0.9, ring: true });
        FX.burst('stone', 6, fx, gy + 0.2, fz, { floor: gy, power: 0.9 });
        onQuake?.(px, pz, 0.8, 14);
      } else if (name === 'rage') { // 왕관 혹이 붉게 타오름: 붉은 고리 · 위로 솟는 불티
        wave(px, pz, BODY_R, 10, 1.1, '#ff4a2a', 0.9); // 초록 땅 위에서도 또렷하게 진하고 길게
        wave(px, pz, BODY_R * 0.5, 6, 1.4, '#ffa13a', 0.75);
        FX.burst('flame', 24, px, gy + H * 0.8, pz, { floor: gy, power: 1.3, ring: true });
        FX.burst('flame', 10, px, gy + H * 0.9, pz, { floor: gy, power: 0.7 });
        FX.burst('star', 10, px, gy + H * 0.9, pz, { floor: gy, power: 1 });
        onQuake?.(px, pz, 1, 14);
      } else if (name === 'brew') { // 귀샘이 부풀기 시작: 등에서 독 거품이 보글보글
        FX.burst('poison', 14, px, gy + H * 0.9, pz, { floor: gy, power: 0.8 });
      } else if (name === 'mist') { // 독 뿜기: 초록 고리가 퍼지고 안개 덩어리가 둘레로 왈칵
        const R = SP.ooze?.r ?? 4;
        wave(px, pz, BODY_R, R * 1.1, 0.7, '#a6d05a', 0.65);
        for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2; FX.burst('miasma', 1, px + Math.sin(a) * R * 0.55, gy + 0.2, pz + Math.cos(a) * R * 0.55, { floor: gy, power: 0.8 }); }
        FX.burst('poison', 20, px, gy + H * 0.7, pz, { floor: gy, power: 1.2, ring: true });
      }
    });
  }

  // 예고: 큰 공격이 닿기 전까지 바닥에 차오름
  function showWarns() {
    hideWarns();
    if (state !== 'fight' || !root.visible) return;
    if (key === 'tide' && motionT >= MO.tide.spin && motionT < MO.tide.hit) warns.tide.show(px, pz, DIRS[tideDir][1], SP.tide.r, SP.tide.r, (motionT - MO.tide.spin) / (MO.tide.hit - MO.tide.spin));
    else if (key === 'flip' && motionT < MO.flip.to) { const S = SP.flip, k = Math.min(1, motionT / MO.flip.from); if (gim.sandIn) warns.disc.show(px, pz, 0, S.inR, S.inR, k); else warns.edge.show(px, pz, 0, AR - 1, AR - 1, k); }
    else if (key === 'burst' && SP.gimmick.len) { if (motionT < MO.burst.hit) warns.lane.show(px, pz, heading, SP.gimmick.burst.halfW, SP.gimmick.len, motionT / MO.burst.hit); }
    else if (key === 'stretch' && motionT < MO.stretch.reel) { // 뻗기 전: 꼭 그만큼의 줄과 1m 눈금 · 뻗은 뒤: 되감길 줄
      const S = SP.stretch, out = motionT >= MO.stretch.hit;
      warns.lane.show(px, pz, heading, out ? S.reelW : S.halfW, reachLen, out ? (motionT - MO.stretch.hit) / (MO.stretch.reel - MO.stretch.hit) : motionT / MO.stretch.hit);
      if (!out) {
        ruler.mesh.visible = true; ruler.mesh.geometry.setDrawRange(0, reachLen * 24); ruler.place(px, pz, heading, 1, 1); ruler.fit(0.08);
        S.lens.forEach((m, i) => { if (m > reachLen) return; const x = px + Math.sin(heading) * m, z = pz + Math.cos(heading) * m; rulerNums[i].show(x, -curveDrop(x, z) + 0.9, z, `${m}`, '#fff6e2'); });
      }
    }
    else if (key === 'burst' && warns.spikes.length) { if (motionT < MO.burst.hit) warns.spikes.forEach((w, i) => w.show(HX, HZ, SP.gimmick.a0 + (i / warns.spikes.length) * PI * 2, SP.gimmick.burst.spikes.halfW, SP.gimmick.burst.spikes.len, motionT / MO.burst.hit)); }
    else if (key === 'burst' && motionT < MO.burst.hit) warns.disc.show(px, pz, 0, SP.gimmick.burst.r, SP.gimmick.burst.r, motionT / MO.burst.hit);
    else if (key === 'spray') warns.fan.show(px, pz, heading, SP.spray, SP.spray, Math.min(1, motionT / MO.spray.hit) * (motionT < MO.spray.hit ? 1 : 0));
    else if (key === 'dash' && motionT < MO.dash.run[0]) warns.lane.show(px, pz, heading, SP.dash.halfW, Math.max(1, dashLen + BODY_R), motionT / MO.dash.run[0]);
    else if (key === 'tail' && motionT < MO.tail.hit) warns.disc.show(px, pz, 0, SP.tailR, SP.tailR, motionT / MO.tail.hit);
    else if (key === 'roar' && motionT < MO.roar.hit) warns.disc.show(px, pz, 0, SP.roar.r, SP.roar.r, motionT / MO.roar.hit);
    else if (key === 'hide' && hideT > SP.hide.time - SP.hide.warn) { const p = piles[right]; warns.disc.show(p.x, p.z, 0, SP.hide.popR, SP.hide.popR, (hideT - SP.hide.time + SP.hide.warn) / (SP.hide.warn + MO.pop.hit)); }
    else if (key === 'pop' && motionT < MO.pop.hit) warns.disc.show(px, pz, 0, SP.hide.popR, SP.hide.popR, (SP.hide.warn + motionT) / (SP.hide.warn + MO.pop.hit));
    else if (key === 'splat') {
      const land = MO.splat.hit + SP.splat.fly;
      if (motionT < land) targets.forEach((t, i) => warns.spots[i]?.show(t[0], t[1], 0, SP.splat.r, SP.splat.r, motionT / land));
    } else if (key === 'stroke') { // 붓질: 아직 닿지 않은 줄마다 차오름
      const S = SP.stroke;
      strokeA.forEach((a, i) => { if (motionT < strokeHits[i]) warns.strokes[i].show(px, pz, a, S.halfW, S.len, motionT / strokeHits[i]); });
    } else if (key === 'quake') { // 땅울림: 아직 울리지 않은 겹마다
      const S = SP.quake;
      S.rings.forEach((r, i) => { if (motionT < S.hits[i]) warns.quake[i].show(px, pz, 0, r, r, motionT / S.hits[i]); });
    } else if (key === 'dive' && motionT < MO.dive.hit) { // 잠수: 따라오는 물결(작은 원) → 멈추면 솟아오를 둘레가 차오름
      const D = SP.dive, lock = D.sink + D.chase;
      if (motionT >= lock) warns.disc.show(px, pz, 0, D.r, D.r, (motionT - lock) / (MO.dive.hit - lock));
      else if (motionT >= D.sink) warns.disc.show(px, pz, 0, 1.3, 1.3, 0.35);
    }
    else if (ball && ball.go < ball.legs.reduce((s, l) => s + l[3], 0)) { // 털실 공: 굴러갈 길 (튕긴 뒤까지)
      const k = ball.go < 0 ? motionT / MO.ball.at : 1;
      ball.legs.forEach(([x, z, a, L], i) => { if (i || ball.go < L) warns.tongue[i].show(x, z, a, SP.ball.r, Math.max(0.5, L), k); });
    } else if (key === 'tongue') { // 혀: 아직 나가지 않은 줄마다 차오름
      const T = SP.tongue;
      tongueA.forEach((a, i) => { if (motionT < tongueHits[i]) warns.tongue[i].show(px, pz, a, T.halfW, T.len, motionT / tongueHits[i]); });
    } else if (key === 'flop' && motionT < MO.flop.hit) { // 덮치기: 내려앉을 자리
      const at = jumpTo ?? [px, pz];
      warns.disc.show(at[0], at[1], 0, SP.flop.r, SP.flop.r, motionT / MO.flop.hit);
    } else if (key === 'ooze' && motionT < MO.ooze.hit) warns.disc.show(px, pz, 0, SP.ooze.r, SP.ooze.r, motionT / MO.ooze.hit);
    if (key === 'volley') puddles.forEach((sp, i) => { if (sp.shot && sp.fly >= 0) warns.spots[i]?.show(sp.x, sp.z, 0, sp.r, sp.r, 0.3 + 0.7 * sp.fly / sp.dur); }); // 연발: 날아가는 도토리가 떨어질 자리
  }

  const self = {
    root,
    kind,
    stats: STATS,
    id,
    get hp() { return state === 'gone' || state === 'dead' ? 0 : hp; },
    get state() { return state; },
    get motion() { return key; }, // 지금 동작 이름 (점검용)
    gimmick: gim, get tideDir() { return tideDir; }, get reachLen() { return reachLen; }, get heading() { return heading; }, // 기믹 상태 · 파도 방위 (점검용)
    setHp(v) { hp = v; }, // 체력을 바로 정함 (점검용)
    get gone() { return state === 'gone'; },
    colliders() { return state === 'gone' || state === 'dead' || hidden() ? [] : [{ x: px, z: pz, r: BODY_R }]; },
    get hiding() { return hidden(); }, // 더미에 숨음 (점검용)
    tryMove(k, chain = 0) { if (state === 'fight' && MO[k]) { if (lastFoe) heading = Math.atan2(lastFoe.x - px, lastFoe.z - pz); play(k); chainLeft = chain; } }, // 기술 하나를 바로 틂 (점검용)
    tryHit(ax, az, hits, byMe = false, power = 10) {
      if (state === 'gone' || state === 'dead' || state === 'return' || hidden()) return null; // 돌아가는 동안·숨은 동안은 맞지 않음
      const d = Math.hypot(ax - px, az - pz) || 1;
      const ex = px + ((ax - px) / d) * BODY_R * 0.85, ez = pz + ((az - pz) / d) * BODY_R * 0.85;
      let at = null;
      if (hits(px, pz)) at = [px, pz];
      else if (hits(ex, ez)) at = [ex, ez];
      else for (let m = 1, L = lyingLen(); m <= L && !at; m++) { const x = px + Math.sin(heading) * m, z = pz + Math.cos(heading) * m; if (hits(x, z)) at = [x, z]; } // 줄자로 누웠으면 줄 어디를 때려도 맞음
      if (!at) return null;
      if (!power) return { x: at[0], z: at[1], y: 0.6, dmg: 0 };
      if (gim && byMe) { // 기믹: 내가 선 쪽에서 때린 것으로 침 (화살·마법도) · 껍데기를 때리면 맞는 쪽인지 바로 보여 줌
        const a = sideOf(meAt?.x ?? ax, meAt?.z ?? az);
        if (gim.shelled) { const ok = gim.right(a), gy = -curveDrop(px, pz); if (root.visible) { FX.burst(ok ? 'star' : 'stone', ok ? 6 : 3, at[0], gy + 1, at[1], { floor: gy, power: 0.7 }); if (!ok) FX.damage('팅!', at[0], gy + 1.9, at[1], '#cfd5de', 0.9); } }
        if (!isFollow()) gim.hit([a]);
      }
      const d1 = power * defCut(this.def);
      return this.takeHit(at, gim ? gim.dmg(d1) : d1, byMe);
    },
    // 화상 (plaza-monsters.js 와 같은 꼴): 타는 동안 방어력이 깎이고, 피해는 건 화면이 burnHit 로
    get def() { return STATS.def * (this.burning ? 1 - STATUS.burn.def : 1); },
    burn(sec) { if (sec > 0 && state !== 'gone' && state !== 'dead') this.burnUntil = Math.max(this.burnUntil ?? 0, performance.now() + sec * 1000); },
    get burning() { return performance.now() < (this.burnUntil ?? 0) && state !== 'gone' && state !== 'dead'; },
    get burnLeft() { return Math.max(0, ((this.burnUntil ?? 0) - performance.now()) / 1000); },
    // 빙결 (plaza-monsters.js 와 같은 꼴): 얼어 있는 동안 갱신을 멈춰 자리·자세·공격이 그대로 선다
    freeze(sec) { if (sec > 0 && state !== 'gone' && state !== 'dead' && !hidden() && !gim?.active) this.freezeUntil = Math.max(this.freezeUntil ?? 0, performance.now() + sec * 1000); },
    get frozen() { return performance.now() < (this.freezeUntil ?? 0) && state !== 'gone' && state !== 'dead'; },
    // 기절 (plaza-monsters.js 와 같은 꼴): 하던 공격이 끊기고 휘청한 뒤 sec 초 동안 걷기·공격·기술을 못 한다
    stun(sec) {
      if (!(sec > 0) || state !== 'fight' || noStun()) return;
      stunUntil = Math.max(stunUntil, performance.now() + sec * 1000);
      chainLeft = 0;
      play('hit');
    },
    get stunned() { return state === 'fight' && performance.now() < stunUntil; },
    get canStun() { return state === 'fight' && !noStun(); }, // 지금 기절을 걸 수 있는지 (어쌔신 처형)
    burnHit(dmg) {
      if (state === 'gone' || state === 'dead' || !(dmg > 0)) return null;
      if (gim) dmg = gim.dmg(dmg);
      cutTo(dmg);
      calm = 0;
      if (hp <= 0) { this.burnUntil = this.freezeUntil = 0; die(); }
      return { x: px, z: pz, y: 0.6, dmg, over, kind, lv: STATS.lv, id, dead: hp <= 0 };
    },
    // 서버가 전해 준 졸개 부르기 (누구 화면의 보스가 부르려 했든 모두 같이)
    spill(kinds, ids) {
      if (state === 'gone' || state === 'dead') return;
      spillCool = 22 * cool();
      if (state === 'fight') { startCall(kinds, ids); return; }
      callKinds = kinds.slice(0, SP.spillN).map((k) => SP.minions[k] ?? SP.minions[0]);
      callIds = ids.slice(0, SP.spillN);
      called = callKinds.length;
      for (let i = 0; i < callKinds.length; i++) callOne(i, false);
    },
    setOwned(v) { owned = !!v; if (owned) { followUntil = 0; sentKey = ''; } },
    get owned() { return owned; },
    // 맡은 화면: [x cm, z cm, 방향 0~255, 상태 번호, 동작 이름, 동작 횟수, 체력 ×10, 상대 학생, 화난 단계]
    syncOut(t) {
      const si = BOSS_STATES.indexOf(state);
      const k = `${si}|${mseq}|${foeSid}|${phase2}|${broken}|${gim?.key ?? ''}`;
      if (t - sentAt < (k !== sentKey ? 50 : state === 'fight' || state === 'return' || state === 'wake' ? 200 : 2000)) return null;
      sentKey = k;
      sentAt = t;
      return [Math.round(px * 100), Math.round(pz * 100), Math.round((((heading % (PI * 2)) + PI * 2) % (PI * 2)) / (PI * 2) * 256) & 255,
        si, key, mseq, Math.round(Math.max(0, hp) * 10), foeSid ?? '', phase2 ? 1 : 0, gim ? gim.pack() : broken]; // 마지막 칸: 부서진 더미(다람쥐) 또는 기믹 상태 — 둘 다 있는 보스는 없다
    },
    // 따르는 화면: 받은 대로 (졸개 부르기는 서버 bossSpill 로 모두 같이 하므로 여기서 틀지 않음)
    syncIn([x, z, h, si, k, seq, hp10, fs, p2, br = 0]) {
      if (owned) return;
      const t = performance.now();
      const fresh = t >= followUntil;
      followUntil = t + 2500; // 한가할 때 2초마다 오므로 그보다 길게 (짧으면 2초마다 혼자 판단하다 다시 맞춰져 튐)
      snap = { x: x / 100, z: z / 100, h: (h / 256) * PI * 2 };
      foeSid = fs || null;
      if (p2 && SP.phaseKey === 'call' && state !== 'dead' && state !== 'gone') onCall?.(); // 늦게 온 화면도 애기곰이 나와 있게
      phase2 = !!p2;
      const s = BOSS_STATES[si] ?? state;
      if (s !== state) {
        if (s === 'dead') { if (state !== 'gone') die(); }
        else if (state === 'gone' || state === 'dead') {
          if (s !== 'gone') { state = s; hp = STATS.hp; px = snap.x; pz = snap.z; heading = snap.h; play(s === 'sleep' ? 'sleep' : 'idle'); }
        } else {
          if (state === 'fight' && s === 'return') { clearMinions(); hideWarns(); }
          state = s;
          if (s === 'sleep' && key !== 'sleep') play('sleep');
        }
      }
      if (seq !== seenSeq && !fresh && k !== callKey && MO[k] && !(k === 'hit' && key === 'hit' && this.stunned) && state !== 'dead' && state !== 'gone') {
        if (BIG_MOVES.has(k)) { heading = snap.h; px = snap.x; pz = snap.z; } // 큰 공격·숨기는 맡은 화면과 같은 자리·방향에서
        if (k !== key || !isLoop(k)) { mseq = (seq + 999) % 1000; play(k); } // 동작 횟수를 맞춰 물감 자리(rnd)가 맡은 화면과 같게
      }
      seenSeq = seq;
      if (gim) { gim.unpack(br); br = 0; if (gim.motion && key !== gim.motion && state === 'fight') play(gim.motion); else if (!gim.active && (key === 'shell' || key === 'soar' || key === 'down')) play('idle'); } // 늦게 와서 동작을 못 튼 화면도 껍데기·무너짐은 맞춤
      if (key === 'hide') { piles.forEach((_, i) => { if ((br >> i & 1) && !(broken >> i & 1)) pileBurst(i); }); broken |= br; } // 남이 부순 더미
      const nh = hp10 / 10;
      if (state !== 'dead' && state !== 'gone' && Math.abs(nh - hp) > 0.05) hp = nh;
    },
    applyHit(ax, az, dmg, sid = null) {
      if (state === 'gone' || state === 'dead') return null;
      if (sid && !isFollow() && !(foeSid && state === 'fight')) foeSid = sid;
      const d = Math.hypot(ax - px, az - pz) || 1;
      const at = [px + ((ax - px) / d) * BODY_R * 0.85, pz + ((az - pz) / d) * BODY_R * 0.85];
      if (!dmg) return { x: at[0], z: at[1], y: 0.6, dmg: 0 };
      if (gim && !isFollow()) { const p = sid && crew.find((q) => q.sid === sid); gim.hit([sideOf(ax, az), ...(p ? [sideOf(p.x, p.z)] : [])], sid ?? 'x'); }
      return this.takeHit(at, gim?.shelled ? Math.min(dmg, gim.cap ?? 1) : dmg, false); // 껍데기로 숨은 줄 아직 모르는 화면이 보낸 큰 피해도 1 (무너짐 배수는 때린 화면이 이미 곱함)
    },
    takeHit(at, dmg, byMe) {
      cutTo(dmg);
      calm = 0;
      if (hp <= 0) die();
      else if (state === 'sleep') wake();
      else if (state === 'awake') { state = 'fight'; play('notice'); }
      else if (state === 'fight' && !busy() && !gim?.active && flinchGuard <= 0 && byMe) { flinchGuard = FLINCH_GUARD; play('hit'); }
      return { x: at[0], z: at[1], y: 0.6, dmg, over, kind, lv: STATS.lv, id, dead: hp <= 0 };
    },
    update,
    // 물보라와 함께 물속에서 솟아오름 (연꽃 늪의 왕악어: 연잎 다리가 떠오를 때)
    surface() { riseT = 0; const gy = -curveDrop(px, pz); FX.burst('splash', 30, px, gy + 0.3, pz, { floor: gy, power: 1.6, ring: true }); },
    setShown(on) { onShown = !!on; if (!on) { ringMesh.mesh.visible = false; hideWarns(); for (const p of piles) p.g.visible = false; } },
    // 숲을 나가면 장면에서 빼고 그래픽 장치에서도 내린다
    dispose() {
      minions.length = 0; // 졸개는 숲 몬스터 목록에 있어 main 이 함께 치운다
      root.removeFromParent();
      disposeTree(root);
      body.dispose?.();
      for (const m of allMarks) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
      for (const sp of puddles) { sp.m.mesh.removeFromParent(); sp.m.mesh.geometry.dispose(); sp.m.mesh.material.dispose(); sp.glob.removeFromParent(); if (pool) { sp.glob.geometry.dispose(); sp.glob.material.dispose(); } }
      if (yarn) { yarn.removeFromParent(); for (const o of yarn.children) o.geometry.dispose(); }
      gim?.dispose(); tideText?.dispose(); flow?.dispose(); for (const l of rulerNums) l.dispose();
      for (const p of piles) p.g.removeFromParent(); // 도토리·더미 모양과 색은 모든 보스가 함께 쓴다 (내리지 않음)
    },
  };
  function die() {
    gim?.reset();
    hp = 0;
    state = 'dead';
    play('die');
    clearMinions();
    if (mist) mist.left = Math.min(mist.left, 0.8); // 쓰러지면 독 안개도 곧 걷힘
    hideWarns();
    body.setMood(null);
  }
  function wake() {
    state = 'wake';
    play('wake');
    body.setMood('angry');
  }

  // meLocal: 내 캐릭터 · ctx: { sid, people: 같은 맵 학생들 }
  function update(dt, meLocal, ctx = null) {
    if (self.frozen) { root.position.set(px, -curveDrop(px, pz), pz); return; } // 빙결: 모든 것이 멈춘다 (자리·자세·공격·기술 시간까지)
    const follow = isFollow();
    const me = pickFoe(meLocal, ctx, follow);
    meAt = meLocal; crew = ctx?.people ?? [];
    lastFoe = me;
    clock += dt;
    motionT += dt;
    calm += dt;
    flinchGuard -= dt;
    smallCool -= dt;
    bigCool -= dt;
    spillCool -= dt;
    hideCool -= dt;
    oozeCool -= dt;
    diveCool -= dt;
    if (state === 'fight') flipCool -= dt; // 싸우는 동안에만 (자는 동안 흐르면 깨자마자 해가 뜸)
    prowlT -= dt;
    backT -= dt;
    for (let i = minions.length - 1; i >= 0; i--) if (minions[i].swept) unsummon?.(minions.splice(i, 1)[0]);
    closeT = SP.ooze && state === 'fight' && me && Math.hypot(me.x - px, me.z - pz) < SP.ooze.near ? closeT + dt : 0;

    if (state === 'dead') {
      // 몸이 사라진 뒤에도 연기·나뭇잎이 다 가라앉을 때까지 기다림 (던전은 gone 이면 바로 치워서 조각이 공중에 멈춰 남았다)
      if (motionT > durOf('die') + 1.6) { state = 'gone'; goneFor = 0; clearPuddles(); }
    } else if (state === 'gone') {
      goneFor += dt;
      if (goneFor > RESPAWN && !follow) { // 제자리에서 자는 모습으로 다시 나타남 (따르는 화면은 받은 상태로)
        state = 'sleep'; hp = STATS.hp; phase2 = false; flipCool = SP.sun?.first ?? 8; gim?.reset();
        px = HX; pz = HZ; heading = HOME_HEAD;
        play('spawn');
      }
    } else if (state === 'sleep') {
      if (key !== 'sleep' && !busy()) play('sleep');
      // 가까이 오면 깸 (정하는 화면만: 따르는 화면은 받은 상태로)
      if (!follow && ctx?.people.some((p) => Math.hypot(p.x - px, p.z - pz) < BODY_R + WAKE_NEAR)) wake();
    } else if (state === 'wake') {
      if (me) heading += wrap(Math.atan2(me.x - px, me.z - pz) - heading) * Math.min(1, dt * 3);
      if (motionT > durOf('wake')) { state = 'fight'; calm = 0; play('idle'); }
    } else if (state === 'fight') {
      calm = 0;
      if (hidden()) hideStep(dt, meLocal, ctx, follow);
      if (follow || hidden() || key === 'burrow') { /* 받은 대로 · 숨는 동안은 더미만 본다 (쏙 들어가면 아래에서 숨음으로) */ }
      else if (self.stunned) { /* 기절: 휘청하고 서 있기만 */ }
      else if (!inArena(me)) { // 싸우던 학생이 모두 싸움터를 벗어남: 졸개를 거두고 제자리로
        state = 'return';
        gim?.cancel();
        clearMinions();
        hideWarns();
        if (hideCool === Infinity) hideCool = 8; // 숨으려다 돌아감: 다음 싸움에 다시 숨을 수 있게
        play('walk');
      } else if (gim?.active) { // 기믹 중: 다른 것은 하지 않음
        gim.judge(key !== 'burst' || motionT > durOf('burst') - 0.05, key);
        if (gim.active && key === 'dive' && gim.motion === 'dive' && !busy()) play('dive'); // 일각고래: 풀릴 때까지 잠수를 되풀이
      }
      else if (gim?.ready(hp) && !underwater() && (!busy() || motionT > 3)) { chainLeft = 0; bigCool = 2.5; if (SP.gimmick.len) heading = roomFor(SP.gimmick.len); else if (SP.gimmick.kind === 'riddle') heading = roomPads(Math.atan2(me.x - px, me.z - pz)); gim.start(); }
      else if (!busy()) {
        const want = Math.atan2(me.x - px, me.z - pz);
        const near = Math.hypot(me.x - px, me.z - pz);
        const reach = BODY_R + SP.reach;
        if (followUp(me)) { /* 이어 하는 기술이 먼저 (다른 기술에 끼어들지 않게) */ }
        else if (!phase2 && hp < STATS.hp * SP.phaseHp) { phase2 = true; play(SP.phaseKey ?? 'phase'); }
        else if (SP.ooze && closeT > 2.5 && oozeCool <= 0) { play('ooze'); closeT = 0; oozeCool = SP.ooze.cool * cool(); bigCool = Math.max(bigCool, 3); } // 왕두꺼비: 곁에 오래 붙어 있으면 큰 공격을 기다리지 않고 귀샘 독
        else if (SP.hide && hideCool <= 0 && hp < STATS.hp * SP.hide.hp) play('burrow');
        else if (SP.flip && flipCool <= 0) { play('flip'); flipCool = phase2 ? SP.flip.rageCool : SP.flip.cool; bigCool = Math.max(bigCool, durOf('flip') + 1.5); } // 개미귀신: 모래시계 뒤집기
        else if (SP.sun && flipCool <= 0) { play('sun'); tapped = false; flipCool = SP.sun.cool; bigCool = Math.max(bigCool, durOf('sun') + 1.5); } // 파라오: 한낮의 해
        else if (SP.sun && diff >= 3 && !tapped && flipCool <= SP.sun.tap && gim.lit) { tapped = true; play('tap'); }
        else if (SP.dive && diveCool <= 0 && hp < STATS.hp * SP.dive.hp && near > BODY_R + 2) { play('dive'); chainLeft = phase2 ? SP.dive.chain ?? 0 : 0; diveCool = SP.dive.cool * cool(); bigCool = Math.max(bigCool, 2); } // 왕악어 잠수 기습
        else if (SP.minions && spillCool <= 0 && !minions.length && (kind === 'mulgam' ? phase2 : hp < STATS.hp * SP.howlHp)) { // 졸개 부르기 (함께 싸우면 서버를 거쳐 모두 같이)
          if (!onSpill?.(pickKinds())) startCall(pickKinds(), [null, null, null]);
          spillCool = 22 * cool();
        } else if (bigCool <= 0 && near < (SP.far ?? (kind === 'udu' ? SP.dash.len : SP.spray + 3))) bigAttack(me, near);
        else if (moveStyle(dt, want, near, reach)) { /* 보스마다 다른 걸음: 거리 두기 · 맴돌기 · 치고 빠지기 */ }
        else {
          const dir = near > reach * 0.85 ? steer(want, dt) : want;
          heading += wrap((dir ?? want) - heading) * Math.min(1, dt * 5);
          if (near < reach && Math.abs(wrap(want - heading)) < 0.5) {
            if (smallCool <= 0) {
              play(kind === 'mulgam' ? 'swing' : 'bite');
              smallCool = (kind === 'udu' ? 1.5 : 1.9) * cool();
              if (SP.style === 'hitrun') backT = durOf('bite') + SP.backT; // (할퀴는 동안은 빼고 센다) // 대왕 다람쥐: 할퀴고 뒤로 폴짝
              if (SP.style === 'circle') { prowlT = durOf('bite') + 1.5 + Math.random(); prowlSide = Math.random() < 0.5 ? 1 : -1; } // 늑대 우두머리: 물고 다시 맴돎
            } else if (key !== 'idle') play('idle');
          } else if (near > reach * 0.85) {
            const step = Math.min(near - reach * 0.8, SP.speed * spd() * dt);
            if (dir !== null) {
              const nx = px + Math.sin(dir) * step, nz = pz + Math.cos(dir) * step;
              if (free(nx, nz)) { px = nx; pz = nz; }
              if (key !== 'walk') play('walk');
            } else if (key !== 'idle') play('idle');
          } else if (key !== 'idle') play('idle');
        }
      }
      if (MO[key]?.hit !== undefined && !hitDone && motionT >= MO[key].hit) {
        hitDone = true;
        if (key === 'splat') throwGlobs();
        else if (key === 'call') { onCall?.(); const gy = -curveDrop(px, pz); FX.burst('leaf', 10, px, gy + 2, pz, { floor: gy, power: 1, ring: true }); }
        else if (key !== callKey) { strike(meLocal); if (MERC_KEYS.has(key)) ctx?.mercs?.forEach(strike); strikeFx(); }
      }
      callStep();
      dashStep(dt, meLocal);
      ballStep(dt, meLocal);
      skillStep(dt, meLocal, follow);
    } else if (state === 'return') {
      const d = Math.hypot(HX - px, HZ - pz);
      if (d < 0.15) { state = 'awake'; calm = 0; play('idle'); body.setMood(null); }
      else {
        const want = Math.atan2(HX - px, HZ - pz);
        heading += wrap(want - heading) * Math.min(1, dt * 6);
        const step = Math.min(d, SP.home * dt);
        px += Math.sin(want) * step; pz += Math.cos(want) * step; // 돌아갈 땐 막혀도 지나감 (끼지 않게)
        if (key !== 'walk') play('walk');
      }
    } else if (state === 'awake') {
      heading += wrap(HOME_HEAD - heading) * Math.min(1, dt * 2);
      if (key !== 'idle' && !busy()) play('idle');
      if (calm > SLEEP_AFTER && hp >= STATS.hp) { state = 'sleep'; play('sleep'); }
      if (!follow && ctx?.people.some((p) => Math.hypot(p.x - px, p.z - pz) < BODY_R + WAKE_NEAR)) { state = 'fight'; play('notice'); body.setMood('angry'); }
    }
    if ((state === 'return' || state === 'awake' || state === 'sleep') && calm > 5) {
      hp = Math.min(STATS.hp, hp + STATS.hp * REGEN * dt);
      if (hp >= STATS.hp) { phase2 = false; gim?.reset(); }
    }
    // 한 번 하는 동작이 끝나면 하던 대로 (더미 속으로 쏙 들어갔으면 숨은 더미 자리로 옮겨 숨음)
    if (key === 'burrow' && motionT > durOf(key) && state === 'fight') { px = piles[right].x; pz = piles[right].z; play('hide'); }

    else if (!isLoop(key) && motionT > durOf(key) && state !== 'dead' && state !== 'gone') play(state === 'sleep' ? 'sleep' : 'idle');
    // 도토리 더미: 쏙 들어가는 동안 솟아나고, 숨은 동안 보임. 숨은 더미는 가끔 들썩 (찾는 실마리)
    for (let i = 0; i < piles.length; i++) {
      const p = piles[i];
      const on = (key === 'burrow' || key === 'hide') && state === 'fight' && !(broken >> i & 1) && root.parent && onShown;
      p.g.visible = !!on;
      if (!on) continue;
      const grow = key === 'burrow' ? outBack(Math.min(1, motionT / 0.5)) : 1;
      p.g.scale.setScalar(Math.max(0.01, grow));
      p.g.position.set(p.x, -curveDrop(p.x, p.z), p.z);
      const heap = p.g.userData.heap;
      const c = (clock + i * 0.7) % 2.6;
      const shake = i === right && key === 'hide' && c < 0.5 ? Math.sin(c * 40) * (1 - c / 0.5) : 0;
      heap.rotation.z = 0.08 * shake;
      heap.position.y = 0.04 * Math.abs(shake);
    }
    shadow.visible = state !== 'gone' && !hidden() && !(state === 'dead' && motionT > durOf('die'));
    splatStep(dt, meLocal);
    inkStep(dt, meLocal);
    mistStep(dt, meLocal);
    beatStep();
    waveStep(dt); echoStep(dt);
    // 따르는 화면: 맡은 화면의 자리·방향으로 부드럽게 (달리는 동안은 스스로 달림)
    const dashing = (key === 'dash' || key === 'flop' || key === 'hop') && motionT < durOf(key); // 달리기·뛰기는 스스로 옮김
    if (follow && snap && state !== 'gone' && !dashing) {
      const ex = snap.x - px, ez = snap.z - pz;
      if (Math.hypot(ex, ez) > 4) { px = snap.x; pz = snap.z; }
      else {
        const k = 1 - Math.exp(-4 * dt);
        px += ex * k; pz += ez * k;
        heading += wrap(snap.h - heading) * k;
      }
    }

    // 자세 · 자리
    if (body.setSpeed) { // 걷는 다리 박자를 실제로 움직인 빠르기에 맞춤 (늑대 우두머리)
      const g = (body.gaitAt ??= { x: px, z: pz, v: 0 });
      const v = Math.min(8, Math.hypot(px - g.x, pz - g.z) / Math.max(dt, 1e-3));
      g.v += (v - g.v) * Math.min(1, dt * 10);
      g.x = px; g.z = pz;
      body.setSpeed(Math.max(g.v, 0.05) / (SCALE * SP.size));
    }
    body.update(dt);
    blendPose(dt);
    riseT += dt;
    const sink = SP.dive ? Math.max(sinkY(), SP.dive.depth * Math.max(0, 1 - riseT / 0.8) ** 2) : 0;
    root.position.set(px, -curveDrop(px, pz) - sink, pz);
    root.rotation.y = heading;
    if (SP.dive) root.children[0].visible = !underwater() || sink < SP.dive.depth * 0.95; // 다 잠기면 몸을 감춤 (물 밑 땅이 비쳐 보이지 않게)
    if (state === 'gone') root.visible = false;
    showWarns();
    const seen = root.visible && onShown && state === 'fight';
    if (gim) {
      gim.update(dt, px, pz, seen, { head: heading, people: crew, me: meAt, own: !follow && state === 'fight', rage: phase2, there: root.visible && onShown, sun: SP.sun && key === 'sun' && motionT < sunHit ? motionT / sunHit : null, left: sunHit - motionT });
      body.setShield?.(!gim.active);
      const n = gim.needle, tiding = key === 'tide' && state === 'fight';
      body.setNeedle?.(n ? (n.spin ? 'spin' : n.a) : tiding && motionT >= MO.tide.spin ? DIRS[tideDir][1] : null, n ? '#ffb52e' : tiding ? '#3f8fe8' : '#e5484a');
      body.setBroken?.(gim.puzzle?.broken ?? 0);
      body.setChime?.(gim.chime ?? -1);
      body.setRage?.(phase2); // 연 꼬리 용: 화나면 찬 숨을 다섯 번 뿜는 몸짓
      if (gim.steam != null) body.setSteam?.(seen || state === 'sleep' ? gim.steam : 0); // 온천지기: 몸 둘레 김
      body.setCracks?.(gim.mode === 'puzzle' ? gim.cracks : gim.mode === 'down' ? 3 : 0);
    }
    if (ball && state !== 'fight') { ball = null; yarn.visible = false; }
    if (SP.last) { // 진 뒤에 하는 말
      const D = SP.last;
      if (state === 'dead' && root.visible && motionT > D.from && motionT < D.to) tideText.show(px, -curveDrop(px, pz) + LABEL_Y + 0.5, pz, D.text, '#ffe37a', null, 1.1 * outBack(Math.min(1, (motionT - D.from) / 0.3))); else tideText.hide();
    } else if (flow) { // 뒤집기: 흐르는 모래와 어느 쪽인지
      const { from, to } = MO.flip, on = seen && key === 'flip' && motionT < to;
      body.setSand?.(gim.sandIn);
      if (on) flow.show(px, pz, AR - 1, gim.sandIn ? -SP.flip.v * 1.4 : SP.flip.v * 1.4, dt, Math.min(1, Math.max(0, motionT - 0.8) / (from - 0.8), (to - motionT) / 0.4)); else flow.hide();
      if (on) tideText.show(px, -curveDrop(px, pz) + LABEL_Y + 0.9, pz, gim.sandIn ? '안으로! 가운데 조심' : '밖으로! 벽 조심', gim.sandIn ? '#ffb08a' : '#ffe37a', null, 1.05 + 0.3 * Math.max(0, 1 - motionT / 0.25)); else tideText.hide();
    } else if (tideText && SP.stretch) { // 줄자 뻗기: 몇 m 인지
      if (seen && key === 'stretch' && motionT < MO.stretch.hit) tideText.show(px, -curveDrop(px, pz) + LABEL_Y + 0.9, pz, `${reachLen}m!`, '#ffe37a', null, 1.05 + 0.3 * Math.max(0, 1 - motionT / 0.25));
      else tideText.hide();
    } else if (tideText) { // 파도: 어느 쪽인지 글로도 (색만으로 알리지 않음)
      if (seen && key === 'tide' && motionT < MO.tide.hit) tideText.show(px, -curveDrop(px, pz) + LABEL_Y, pz, motionT < MO.tide.spin ? SP.tide.wait ?? '빙글빙글…' : `${DIRS[tideDir][0]}쪽 ${SP.tide.word ?? '파도'}!`, '#a9dcff', null, motionT < MO.tide.spin ? 0.75 : 1);
      else tideText.hide();
    }
    // 싸움터 둘레: 싸우는 동안 깜빡이며 보임
    ringFade = Math.max(0, Math.min(1, ringFade + (state === 'fight' || state === 'wake' ? dt * 3 : -dt * 2)));
    ringMesh.mesh.visible = ringFade > 0;
    if (ringMesh.mesh.visible) ringMesh.fit(0.05);
    ringMesh.mesh.material.opacity = ringFade * (0.45 + Math.sin(clock * 4) * 0.12);
  }

  play('sleep');
  return self;
}
