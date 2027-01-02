// 마을 지도 데이터 (화면과 서버가 함께 사용)
// 같은 시드로 만들기 때문에 지도 자체를 네트워크로 보낼 필요가 없다.
import { inRace, raceBlocked, PLAY_PORTAL } from './race.js';
import { RUSH_PORTAL, inRush, rushBlocked } from './rush.js';
import { inAbyss, abyssBlocked } from './abyss.js';
import { PLAN_ROADS, PLAN_SQUARES, PLAN_PLOTS, PLAZA_PLAN, roadPath } from './town-plan.js';
import { inArena, arenaBlocked } from './duel.js';
import { inDungeon, dungeonBlocked, DG_GATE, DUNGEONS, DESERT_READY, MOUNT_READY, forestOpen, swampOpen, desertOpen, mountOpen } from './dungeon.js';
import { inRaid, raidBlocked, RAID_EXIT, RAID_PILLARS } from './raid.js';
import { inSwamp, swampBlocked, SWAMP_ENTRY, addSwampCollider, SWAMP, SWAMP_MAP, SWAMP_DG, SWAMP_MONSTERS, SWAMP_MOBS, SWAMP_RINGS, SWAMP_ZONES, nearSwampBoss, swampEdge, swampPathDist, SWAMP_PATH_HALF, swampDepth, swampZone } from './swamp.js';
import { inDesert, desertBlocked, desertHeight, desertEdge, desertZone, desertPathDist, openDist, DESERT_PATH_HALF, DESERT_MAP, DESERT_MONSTERS, DESERT_BOSSES, STOPS, OASES, DESERT, DESERT_ENTRY, addDesertCollider } from './desert.js';
import { inMount, mountBlocked, mountHeight, MOUNT, MOUNT_ENTRY, addMountCollider, mountZone, mountPathDist, MOUNT_PATH_HALF, mountEdge, openDist as mountOpenDist, lakeIn, driftIn, MOUNT_MONSTERS, MOUNT_BOSSES, FISH_HOLES, FISH_HOLE_R } from './mountain.js';
import { inForest, forestBlocked, FOREST_ENTRY, addForestCollider, FOREST_SPRINGS, forestSpringAt, FOREST, forestEdge, forestDepth, forestZone, forestPathDist, FOREST_PATH_HALF, FOREST_DEEP, FOREST_POND, FOREST_DG, FOREST_BOSSES, FOREST_MONSTERS, FOREST_WALLS, FOREST_MOBS, FOREST_ZONES } from './forest.js';

export const WORLD_SIZE = 240; // 한 변 240m (넓이는 처음 60m 마을의 16배). 바닷가가 가운데에서 약 HALF + 11m 라 들판(z 137m~)과 겹치지 않는 가장 큰 크기
export const HALF = WORLD_SIZE / 2;
export const EDGE = HALF - 1.2; // 마을(숲) 가장자리. 그 바깥은 모래 해변이 둘러싼 섬이다
export const PLAYER_RADIUS = 0.35;

// ── 섬 모양: 모서리가 둥근 네모(초타원)에 물결치는 해안선 ──
// islandN: 섬 가운데에서 잰 '둥근 네모' 거리 (가로·세로 방향에서는 실제 거리와 같고, 대각선에서는 조금 짧다)
// shoreN: 그 방향의 바닷가 위치 (islandN 이 이보다 크면 바다)
export const islandN = (x, z) => (x ** 4 + z ** 4) ** 0.25;
export function shoreN(x, z) {
  const a = Math.atan2(z, x);
  return HALF + 8.5 + 1.4 * Math.sin(3 * a + 0.5) + 0.9 * Math.sin(5 * a + 2) + 0.5 * Math.sin(9 * a + 1);
}
// 방향(cos, sin) 으로 가운데에서 islandN 이 n 이 되는 곳까지의 실제 거리
export const islandRadius = (n, c, s) => n / (c ** 4 + s ** 4) ** 0.25;
export const BEACH = {
  grass: 5, // 바닷가에서 이만큼 안쪽부터 모래 (그 안쪽은 풀밭)
  wet: 1.3, // 바닷가에서 이만큼 안쪽부터 젖은 모래
  walk: 1.0, // 바닷가에서 이만큼 안쪽까지 걸어갈 수 있음
};

// 이동 속도 (m/초)
export const WALK_SPEED = 3.2;
export const RUN_SPEED = 5.6;

// 동작 번호
export const ANIM = {
  IDLE: 0, WALK: 1, RUN: 2, WAVE: 3, JUMP: 4, CHEER: 5, GATHER: 6, CHOP: 7, FISH: 8, SURPRISE: 9, FAINT: 10, FLIP: 11, SMASH: 12, SMASH2: 13, SMASH3: 14,
  CHOP2: 15, CHOP3: 16, // 이어 하는 도끼질 (같은 동작, 번갈아 재생)
  SMASH_AIR: 17, SMASH_SLAM: 18, SMASH_DASH: 19, // 몽둥이 공중 공격 · 더블 점프 뒤 내리찍기 · 대시 공격
  SLASH1: 20, SLASH2: 21, SLASH3: 22, SLASH4: 23, // 목검(한손검) 대각선 베기 · 가로 되베기 · 찌르기 · 3타에 이어 치는 1타
  TREE_SHAKE: 24, // 과일나무 줄기 가운데를 두 손으로 잡고 흔들기
  POCKET: 25, // 떨어진 과일을 주워 오른쪽 허리 주머니에 넣기
  FISH_CAST: 26, FISH_WAIT: 27, FISH_CATCH: 28, // 낚시: 던지기 · 입질 기다리기 · 낚아 올리기
  SLASH_AIR: 30, SLASH_SLAM: 31, SLASH_DASH: 32, // 목검 점프 공격 · 더블 점프 뒤 내려베기 · 대시 공격
  SMASH4: 29, // 몽둥이 3타(야구 스윙, SMASH3)에 이어 치는 1타
  ROLL: 33, // Shift 회피 구르기
  BOW_AIM: 34, BOW_SHOT: 35, // 활: 공격키를 누르고 있는 동안 시위를 당겨 조준 · 떼면 놓아 쏘기
  NET_SWING: 36, NET_HIGH: 37, NET_LOW: 38, // 잠자리채 휘두르기: 가슴 높이 · 머리 위 · 발 앞 낮게 (곤충 채집)
  BOW_AIR: 39, BOW_SLAM: 40, BOW_BACK: 41, // 활 점프 공격(대각선 아래로) · 더블 점프 공격 · 달리기 공격(뒤돌아 쏘기)
  STAFF_CAST: 42, // 마법 지팡이: 앞으로 찔러 마법 에너지 볼 날리기
  HURT: 43, ANGRY: 44, // 맞아서 아파함 (질끈 감은 눈) · 자꾸 맞으면 발을 동동 구르며 화냄
  DAGGER1: 45, DAGGER2: 46, DAGGER3: 47, DAGGER4: 48, // 단검(역수): 가로 베기 · 되베기 · 내려찍기 · 3타에 이어 치는 1타
  DAGGER_AIR: 49, DAGGER_SLAM: 50, DAGGER_DASH: 51, // 단검 점프 베기 · 더블 점프 뒤 앞 아래로 내려가며 베기 · 숙여 달려들며 베기
  DAGGER_AIR2: 52, // 단검 점프 공격 2타 (팔꿈치를 펴며 되베기)
  DAGGER5: 53, // 단검 4타: 내려찍은 자세에서 그대로 올려 베기 (DAGGER4 는 4타에 이어 치는 1타)
  DAGGER_DASH2: 54, // 단검 대시 공격 2타 (팔꿈치를 펴며 되베기)
  STAFF_CHARGE: 55, STAFF_FIRE: 56, STAFF_BIG: 57, // 마법 지팡이: 꾹 눌러 기 모으기 · 다 모으기 전에 떼어 보통 볼 쏘기 · 다 모아 큰 볼 쏘기
  STRIKE_CLUB: 58, STRIKE_SWORD: 59, STRIKE_DAGGER: 60, // 강타 스킬: 몽둥이 · 목검 · 단검 (기본 공격 한 타를 더 크고 세게: 몽둥이·단검은 마지막 타, 목검은 2타 사선 베기)
  STRIKE_BOW: 61, STRIKE_BOW_SHOT: 62, // 강타 스킬 · 활: A를 누르고 있는 동안 시위를 끝까지 당긴 채 기를 모으고, 떼면 쏜다 (화살이 하나를 꿰뚫고 다음 것까지 맞힌다)
  STRIKE_STAFF: 63, // 강타 스킬 · 지팡이: A를 누르고 있는 동안 제자리에서 눈을 감고 기를 모아 마나를 빠르게 채운다
  DIG: 64, // 삽질: 삽을 들어 앞 땅에 꽂았다가 흙을 떠서 옆으로 (구덩이 파기)
  FILL: 65, // 구덩이 덮기: 옆에 쌓인 흙을 삽으로 긁어 구덩이에 밀어 넣고, 삽 등으로 톡톡 다진다
  CUFFED: 66, // 수갑: 친구를 너무 많이 때린 벌로 1분 동안 손을 모은 채 꼼짝 못 함
  EAT: 155, DRINK: 156, // 소모품 쓰기: 과일을 입에 가져가 냠냠 세 번 · 물약병을 들어 고개를 젖히고 꿀꺽 (손에 든 그림은 character.js eatIcon)
  FOSSIL_SHOW: 67, // 화석을 캐면 화석 돌을 두 손으로 얼굴 앞에 번쩍 들고 콩콩 좋아하기
  SIT: 68, // 나무 밑동에 걸터앉기 (방향키를 누르면 일어난다)
  SLED: 171, // 설산 썰매를 타고 있기 (서 있을 때도 미끄러질 때도 같은 번호, client/src/sled.js)
  CAMEL: 254, // 사막 낙타를 타고 있기 (서 있을 때도 달릴 때도 같은 번호: 걸음은 움직이는 빠르기로, client/src/camel.js)
  SIT_DOWN: 69, // 밑동에 털썩 앉는 순간 (이어서 SIT)
  SIT_EAT: 157, SIT_DRINK: 158, SIT_STRAW: 159, SIT_READ: 160, // 카페 의자에 앉아 디저트 한 입씩 냠냠 · 잔을 두 손으로 들어 홀짝 · 빨대로 쪽 · 책 읽기 (다리는 앉은 자세 SIT 그대로)
  MINE: 70, MINE2: 71, MINE3: 72, // 곡괭이질: 머리 위로 들었다가 앞 바위에 내리찍기 · 박힌 곡괭이를 뽑아 이어 찍기 (같은 동작, 번갈아 재생)
  NET_THROW: 73, // 나무 그물 던지기: 오른손을 머리 뒤로 젖혔다가 한 발 내딛으며 앞으로 휙 (놓는 순간 그물이 날아간다)
  WATER: 74, // 물뿌리개로 꽃에 물 주기: 앞으로 내밀어 기울이면 물줄기가 쏟아진다
  SLING: 75, // 새총 쏘기: 하늘을 겨눠 고무줄을 당겼다가 놓는다 (하늘의 선물 풍선 맞히기)
  SLING_AIM: 76, SLING_SHOT: 77, // 새총: G를 누르고 있는 동안 고무줄을 당겨 겨누기 · 떼면 놓아 쏘기 (활처럼 맞혀야 터진다)
  CROUCH_AIM: 83, // 앉은 채 시위 당겨 겨누기 (활쏘기 대결: 친구 화면에 겨누는 모습이 보이게)
  CROUCH_SHOT: 81, CROUCH_SHOT2: 82, // 앉은 채 쏘기 (무릎 꿇은 다리는 그대로, 위만 쏘기 동작. 번갈아 쓰는 까닭은 BOW_SHOT2 와 같음)
  CROUCH: 79, CROUCH_WALK: 80, // 활쏘기 대결 앉기 (Ctrl 을 꾹): 낮게 쪼그려 앉기 · 쪼그려 걷기 (몸이 낮아져 엄폐물 뒤에 숨는다. 맞는 곳도 그린 몸 그대로 낮아진다)
  GALE: 87, // 질풍베기 (도적 Lv 20 스킬): 몸을 낮춰 앞으로 쏜살같이 내달리며 단검으로 베고 지나간다 (몬스터를 뚫고 지나간다)
  FIREBALL: 86, // 파이어볼 (마법사 Lv 20 스킬): 지팡이를 들어 화염 구체를 모았다가 찔러 날린다
  ROGUE5: 133, ROGUE6: 134, ROGUE7: 135, ROGUE8: 136, // 로그 단도 5~8타: X자 대각선 베기 두 번 · 난도질 · 짧은 질풍베기 (단검 4타에서 이어진다)
  NINJA_JUMP2: 142, NINJA_FLIP: 143, // 닌자 트리플 점프: 공중에서 한 번 더 도약 · 그다음 공중제비
  NINJA_DIVE: 144, // 닌자 트리플 점프 공격: 방향키 쪽 아래로 빠르게 내리꽂으며 왼손 단도로 베고 착지
  KNIFE1: 149, KNIFE2: 150, KNIFE3: 151, // 어쌔신 나무 나이프 찌르기 1~3타 (사시미칼처럼 바로 쥐고 쑤신다)
  KNIFE_SLIP: 152, // 어쌔신 그림자 걸음: 대시·점프·더블 점프 공격 대신 앞쪽 몬스터 등 뒤로 스르륵 미끄러져 간다 (공격은 없음)
  KNIFE_SHADOW: 153, // 섀도 스텝 (어쌔신 2차 액티브): 가장 강한 몬스터 등 뒤로 미끄러져 가 찌르고(1타) 뽑는다(2타)
  KNIFE_EXECUTE: 199, KNIFE_EXECUTE_UP: 227, // 어쌔신 Lv 35 액티브 '처형': 등 뒤로 미끄러져 가 목에 칼을 박았다(1) 뽑는다(2) · 키 큰 몬스터는 등으로 뛰어올라
  NINJA_STEALTH: 148, // 은신 (닌자 2차 액티브): 두 손가락을 모아 인을 맺고 연기 속에 몸이 흐려진다
  STAR_STORM: 198, // 닌자 Lv 35 액티브 '표창 난무': 두 손 가득 표창을 쥐고 오른손·왼손을 번갈아 빠르게 튕겨 앞쪽 부채꼴 전체에 파바바바박 뿌린다
  NINJA_STEP: 147, // 닌자 회피: 구르기 대신 순식간에 앞으로 미끄러지듯 내달린다
  STAR_AIR: 145, STAR_AIR2: 146, // 닌자 점프·2단 도약 공격: 공중에서 앞 아래로 표창을 던진다
  NINJA_DASH: 141, // 닌자 대시 공격: 허리의 단도를 뽑아 질풍베기처럼 짧게 내달리며 몬스터를 뚫고 벤다
  STAR1: 138, STAR2: 139, STAR3: 140, // 닌자 표창 던지기 (오른손): 옆으로 채기 · 귀 옆에서 비스듬히 · 머리 위에서 세게
  ROGUE_GALE: 137, // 어썰트 (로그 2차 액티브): 날끝을 앞으로 겨눴다가 찌르며 내달려 뚫고 지나간다
  ROGUE_HASTE: 132, // 쾌속 (로그 2차 액티브): 단검을 휙 돌려 쥐고 몸을 낮췄다 일어나며 바람을 두른다
  CHAIN_LIGHTNING: 131, // 체인 라이트닝 (전격술사 2차 액티브): 두 손 사이에 전기를 모았다가 팔을 뻗어, 앞 몬스터와 둘레 몬스터들을 잇는 번개를 날린다
  DISCHARGE: 95, // 전격술사 Lv 35 액티브 '방전': 두 팔을 엇갈려 움츠리며 전기를 모았다가, 팔다리를 활짝 펴며 둘레로 터뜨린다
  STORM_ZAP: 130, // 전격술사 기본 공격: 팔을 앞으로 뻗어 손끝에서 대상까지 이어지는 번개를 내뿜는다 (꾹 누르는 동안 계속)
  ICE_ARROW: 129, // 아이스 애로우 (빙결술사 2차 액티브): 책을 받친 채 오른손에 기를 모았다가 큰 얼음 화살을 쭉 뻗어 쏜다
  ICE_STORM: 196, ICE_STORM_END: 197, // 빙결술사 Lv 35 액티브 '아이스스톰': 키를 누르고 있는 동안 책을 받치고 오른손을 머리 위에서 돌린다 · 떼면 손을 털며 끝낸다
  FIRE_NOVA: 94, // 화염술사 Lv 35 액티브 '불꽃 폭발': 나무 스태프에 마나를 응축했다가 땅을 찍어 둘레를 화염 폭발
  FLAMEBALL: 128, // 플레임볼 (화염술사 2차 액티브): 나무 스태프 끝에 큰 화염 구체를 더 오래 모았다가 찔러 날린다
  VOLLEY: 85, // 연사 (궁수 Lv 20 스킬): 활을 겨눈 채 시위를 세 번 빠르게 당겼다 놓아 화살 세 발을 잇달아 쏜다
  WHIRL: 84, // 회전베기 (전사 Lv 20 스킬): 목검을 옆으로 쭉 뻗고 팽이처럼 세 바퀴 돌며 둘레를 여러 번 벤다
  TALK: 88, NOD: 89, // 고양이끼리 이야기: 손짓하며 말하기 · 두 손을 모으고 고개를 끄덕이며 듣기
  STRIKE_KNIGHT: 90, WHIRL_KNIGHT: 91, BLOCK_KNIGHT: 92, // 기사(2차 전직) 강베기: 방패로 밀치고 나서 벤다 · 회전베기: 방패를 몸에 붙이고 검만 뻗어 돈다 · 방패 막기(특성): 방패를 세워 받아 낸다
  GREAT_SLASH: 96, GREAT_STRIKE: 97, // 대검사(2차 전직) 나무 대검: 기본 공격 1타(비스듬히 크게) · 강베기(머리 위로 들었다 땅 내리찍기)
  GREAT_WHIRL: 98, GREAT_WHIRL_END: 106, // 대검사 Lv 35 액티브 '대회전': 키를 누르고 있는 동안 대검을 수평으로 뻗고 돈다 · 떼면 돌던 바퀴를 마저 돌고 버티며 멈춘다
  GREAT_SLASH2: 99, GREAT_SLASH3: 100, // 대검 기본 공격 2타(되휘두르기) · 3타(머리 위로 들어 크게 내려베기)
  GREAT_SLASH3C: 104, // 대검 기 모은 3타: 3타를 칼을 다 들어 올릴 때까지 누르고 있으면 몸을 더 틀어 기를 모았다가 더 크게 벤다
  GREAT_THRUST: 105, // 대검사 2차 액티브 '대검 찌르기': 칼을 왼 허리로 가져와 기를 모았다가 오른발을 내딛으며 앞으로 곧게 찌른다
  GREAT_DASH: 101, GREAT_AIR: 102, GREAT_SLAM: 103, // 대검 대시 공격(달려들며 올려벤 칼을 등 뒤로 넘김) · 점프 공격(내려베기) · 더블 점프 공격(착지하며 내려찍기)
  TWIN1: 110, TWIN2: 111, TWIN3: 117, TWIN_STRIKE: 112, TWIN_WHIRL: 113, TWIN_AIR: 114, TWIN_SLAM: 115, TWIN_DASH: 116, TWIN_GALE: 118, // 쌍검사(2차 전직): 기본 공격 3동작(오른손 · 왼손 · 두 칼 X자) · X자 강베기 · 두 팔 벌려 회전베기 · 점프·더블 점프·대시 공격 · 2차 액티브 X자 돌진베기
  TWIN_FLURRY: 108, // 쌍검사 Lv 35 액티브 '연속 베기': 번갈아 내려베기 넷 · 양팔 펴고 비스듬히 돌며 올려베기 둘 · 내려오며 X 자 베기 둘
  KNIGHT_STANCE: 107, // 기사 Lv 35 액티브 '방어태세': 방패를 위로 치켜올리며 보호막을 두른다
  TAUNT: 228, // 기사 Lv 40 액티브 '도발': 검으로 방패를 두 번 두드리고 앞을 겨눈다
  GREAT_CRASH: 229, // 대검사 Lv 40 액티브 '파쇄참': 대검을 머리 위로 들고 기를 모았다가, 뛰어올라 땅을 내려 벤다
  TWIN_SWIFT: 248, // 쌍검사 Lv 40 액티브 '신속': 두 칼을 X 자로 부딪쳐 긋고 양옆으로 털어 내린다
  SURE_SHOT: 109, // 궁사 Lv 35 액티브 '백발백중': 살짝 웅크렸다가 활을 머리 옆 위로 번쩍 치켜든다
  GUARD_KNIGHT: 119, // 기사 2차 액티브 '방패 들기': 키를 누르고 있는 동안 방패를 앞에 세우고 버틴다
  CROSS_SHOT: 124, CROSS_SHOT2: 125, CROSS_RELOAD: 126, STREAM_SHOT: 127, // 석궁수: 어깨에 대고 한 발 (SHOT·SHOT2 번갈아: 이어 쏴도 새로 쏜 줄 알게) · 크랭크 장전 · 2차 액티브 '볼트 난사'
  BUCKSHOT: 120, // 석궁수 Lv 35 액티브 '벅샷': 석궁을 허리로 내려 볼트를 한 움큼 얹고, 어깨에 대며 버티고 서서 한 번에 쏜다
  DOG_CALL: 93, // 사냥꾼 Lv 35 액티브 '야성 해방': 손을 입에 대고 휘파람을 불어 사냥개를 깨운다
  // Lv 40 궁수. 멀티샷(궁사): 기를 모으고(AIM) 놓는다(SHOT) · 애로우붐(사냥꾼): 화살에 폭약을 매달아 당기고(AIM) 놓는다(SHOT) · 퀵로딩(석궁수): 크랭크를 빠르게 감아 건다
  //   CROSS_LUCKY · CROSS_LUCKY2: 럭샷이 나온 석궁 한 발 (CROSS_SHOT 과 같은 몸짓. 번호가 달라 친구 화면도 두 발인 줄 안다)
  MULTI_AIM: 161, MULTI_SHOT: 162, BOOM_AIM: 163, BOOM_SHOT: 164, QUICK_LOAD: 165, CROSS_LUCKY: 166, CROSS_LUCKY2: 167,
  // Lv 40 마법사. 플레어(화염술사): 스태프 끝에 모은 불꽃을 휘둘러 흩뿌린다 · 아이스 니들(빙결술사): 얼음 가시를 하나씩 불러내 일제히 날린다 · 테슬라볼(전격술사): 두 손 사이에 뭉친 전기를 띄운다
  FLARE: 168, ICE_NEEDLE: 169, TESLA_BALL: 170,
  // Lv 40 도적. 난도질(로그): 제자리에서 앞쪽을 스무 번 마구 긋는다 · 분신(닌자): 인을 맺어 그림자 분신을 부른다 · 급소 간파(어쌔신): 나이프를 눈앞에 세웠다 옆으로 그어 내린다
  ROGUE_HACK: 172, NINJA_CLONE: 173, KNIFE_INSIGHT: 174,
  WISH_CAST: 175, HEAL_SONG: 176, MACE_HOLY: 177, // Lv 40 힐러: 축원(사제, 십장을 두 손으로 머리 위에) · 치유의 노래(음유시인, 하프를 천천히 쓸어내림) · 성령 축복(성전사, 메이스를 하늘로 치켜듦)
  SET_TRAP: 154, // 사냥꾼 2차 액티브 '덫 설치': 허리 키트에서 덫을 꺼내 쪼그려 앉아 발 앞에 놓는다
  CHARGE: 121, CHARGE_SHOT: 122, CHARGE_SHOT2: 123, // 궁사 2차 액티브 '차지샷': 누르고 있는 동안 장궁에 기를 모으고(단계가 오름), 떼면 1단계·2단계로 쏜다
  // 건물에서 일하기 (고양이 NPC · client/src/villager/work-actions.js): 다른 동작 번호와 겹치지 않게 200부터 (사냥꾼 등 새 동작이 157부터 늘어도 안 겹치게)
  WORK_HAMMER: 200, WORK_SAW: 201, WORK_PLANE: 202, WORK_BELLOWS: 203, WORK_GRIND: 204, WORK_PESTLE: 205, WORK_SHAKE: 206, WORK_ARRANGE: 207, WORK_PIN: 208, WORK_READ: 209, WORK_INSPECT: 210, WORK_DUST: 211, WORK_WEIGH: 212, WORK_WRITE: 213, WORK_FEED: 214, WORK_ROPE: 215, WORK_LOOKOUT: 216, WORK_SNIP: 217, WORK_COMB: 218, WORK_FOLD: 219, WORK_MEASURE: 220, SIT_COUNT: 221, SIT_STAMP: 222, SIT_WRITE: 223, SIT_STRETCH: 224, SIT_YAWN: 225, SIT_DOZE: 226,
  HEAL_CAST: 233, BLESS_CAST: 234, // 힐러 '힐': 십자가를 가슴에 모았다가 앞 위로 내민다 · '축복': 십자가를 머리 위로 높이 든다
  MACE1: 240, MACE2: 241, MACE3: 242, // 성전사 메이스 기본 공격 1~3타: 내려치기 → 후려치기 → 땅 찍기 (client/src/villager/mace-actions.js)
  MACE_SLAM: 253, // 성전사 Lv 30 액티브 '심판의 일격': 앞으로 뛰어올라 메이스로 땅을 내려찍는다
  MACE_RUSH: 243, // 성전사 Lv 35 액티브 '응징의 돌격': 메이스를 마구잡이로 휘두르며 앞으로 돌격한다
  BRAVE_SONG: 249, // 음유시인 Lv 30 액티브 '용기의 노래': 고개를 들고 하프를 크게 세 번 훑는다 (client/src/villager/harp-actions.js)
  SWIFT_SONG: 244, // 음유시인 Lv 35 액티브 '신속의 노래': 하프를 낮고 빠르게 네 번 훑고 한 발 내디디며 팔을 뻗는다 (client/src/villager/harp-actions.js)
  HEAL_ALL_CAST: 239, // 사제 Lv 30 액티브 '다수 회복': 지팡이를 머리 위로 번쩍 든다
  PROTECT_CAST: 238, // 사제 Lv 35 액티브 '보호': 지팡이를 몸 앞에 곧게 세워 든다
  HEAL_DASH: 235, HEAL_AIR: 236, HEAL_SLAM: 237, // 힐러 십자가 대시 공격(옆으로 크게 휘둘러 치기) · 점프 공격(대각선으로 내려치기) · 더블 점프 공격(착지하며 땅 찍기)
  HARP_STRUM1: 250, HARP_STRUM2: 251, HARP_STRUM3: 252, // 음유시인 하프 기본 공격 '울림': 첫 타 → (누르고 있는 동안) 2 ↔ 3 (client/src/villager/harp-actions.js)
  STAFF_SWING1: 245, STAFF_SWING2: 246, STAFF_SWING3: 247, // 사제 십장 기본 공격 1~3타: 좌우로 후려치고 내려찍기 (client/src/villager/staff-actions.js)
  HEAL_POUND1: 230, HEAL_POUND2: 231, HEAL_POUND3: 232, // 힐러 나무 십자가 내려찍기: 첫 타 → (누르고 있는 동안) 2 ↔ 3 번갈아 망치질
  BOW_SHOT2: 78, // 활쏘기 대결 연사: BOW_SHOT 과 번갈아 (같은 동작이 이어지면 새로 쏜 줄 모르므로, 내 화면·친구 화면 모두 한 발마다 화살이 나가게)
};
export const ANIM_MAX = Math.max(...Object.values(ANIM));
// 손에 드는 도구 (번호로 주고받음). 맨손은 채집
export const TOOLS = ['none', 'axe', 'rod', 'club', 'woodSword', 'bow', 'net', 'staff', 'dagger', 'shovel', 'pickaxe', 'can', 'slingshot', 'knightSword', 'twinSword', 'greatSword', 'longBow', 'crossbow', 'flameStaff', 'frostBook', 'stormBand', 'windDagger', 'shuriken', 'woodKnife', 'huntBow', 'woodCross', 'crossStaff', 'woodHarp', 'woodMace']; // crossStaff · woodHarp · woodMace: 사제 · 음유시인 · 성전사 2차 무기 · woodCross: 나무 십자가(힐러 1차 무기) · woodKnife: 나무 나이프(어쌔신 2차 무기) · shuriken: 나무 표창(닌자 2차 무기) · windDagger: 단도(로그 2차 무기) · stormBand: 나무 팔찌(전격술사 2차 무기, 두 손목) · frostBook: 나무 마법책(빙결술사) · flameStaff: 나무 스태프(화염술사) · slingshot: 새총(선물 풍선 맞히기), can: 물뿌리개, net: 잠자리채(+ 왼손 채집통), dagger: 단검, shovel: 삽, pickaxe: 곡괭이
// 활: 화살통에 넣고 다니는 화살 최대 개수 · 날아가는 빠르기(m/초) · 날아가는 거리(m)
// 석궁 볼트: 화살과 따로 세는 석궁 전용 탄 (작업대에서 만든다). max 볼트통 · test 시험 명령(/cross)으로 넣어 주는 수
export const BOLTS = { max: 999, test: 999 }; // 서버 bo 는 uint16, AMMO_OLD 보다 작게
// 화살·볼트 수는 캐릭터에 저장한다 (서버 Player ar·bo). 예전 저장이라 아직 모르면 이 값 (화면이 브라우저에 남은 수를 한 번 옮겨 온다)
export const AMMO_OLD = 65535;
export const DOG_NAME = { max: 10, none: '바둑이' }; // 사냥개 이름: 학생 이름처럼 10자까지 · 비우면 바둑이
// 사냥개 패시브 상태 (플레이어 dg): 아래 3비트 = 털색 + 1 (0 = 아직 안 고름, client/src/dog.js COATS 차례) · DOG_ON 비트 = 켬
// 2차 전직하면 꺼져 있고, 처음 켤 때 털색·이름을 고른다. 털색·이름은 스킬 창에서 언제든 바꾼다
export const DOG_COATS = 3;
export const DOG_ON = 8;
export const dogCoat = (dg) => ((dg ?? 0) & 7) - 1; // -1 = 아직 안 고름
export const dogOn = (dg) => !!((dg ?? 0) & DOG_ON) && dogCoat(dg) >= 0;
// 사냥매 (사냥꾼 Lv 40 패시브) 상태 (플레이어 hk): 사냥개 dg 와 같은 꼴로 따로 둔다 — 아래 3비트 = 깃털 색 + 1 (client/src/hawk.js FEATHERS 차례) · DOG_ON 비트 = 켬
export const HAWK_NAME = { max: DOG_NAME.max, none: '보라매' };
export const HAWK_COATS = 3;
// 치유의 오라(사제)·신나는 가락(음유시인)도 같은 dg 에: 비트가 있으면 끔. 전직하면 0 이라 처음에는 켜져 있다
export const AURA_OFF = 16;
export const auraOn = (dg) => !((dg ?? 0) & AURA_OFF);
// 같은 스위치를 쓰는 2차 직업: 오라가 있는 사제·음유시인 + 빛의 기운(Lv 40 패시브)의 성전사
export const hasAuraSwitch = (j2) => !!JOB2[j2]?.aura || j2 === 'exorcist';
export const ARROW = { max: 999, speed: 24, range: 20, test: 999 }; // test: 테스트 서버 궁수 전직 명령(/archer · /long)으로 넣어 주는 수 · 서버 저장 한도 (서버 q·ar 는 uint16, AMMO_OLD 보다 작게)
// 마법 지팡이: 에너지 볼 한 발에 드는 마나 · 날아가는 빠르기(m/초) · 날아가는 거리(m)
// 전격술사 기본 공격 '전격' (나무 팔찌): 앞쪽 가장 가까운 몬스터에게 번개를 잇고, 이어진 동안 tick 초마다 다단히트 (전기 속성)
//  range: 닿는 거리(m) · tick: 한 번 맞는 간격(초) · power: 한 번 배수 · chain: 전류가 더 흘러가는 몬스터 수 · chainR: 다음 몬스터를 찾는 거리(m)
//  chainMult: 처음 맞은 몬스터 말고 흘러간 몬스터가 받는 배수 · tap: 짧게 눌러도 이만큼(초)은 내뿜는다 · cost: 시작할 때 마나 · drain: 이어 내뿜는 동안 초마다 마나
export const ZAP = { range: 6, tick: 0.2, power: 0.22, chain: 0, chainR: 3.5, chainMult: 0.55, tap: 0.6, cost: 7, drain: 6, aim: 0.75 }; // aim: 앞쪽으로 이만큼(cos) 안의 몬스터만
export const BOLT = { cost: 7, speed: 8, range: 16, splash: 1, // speed: m/초 (눈으로 따라갈 수 있게 화살보다 느리게), splash: 터질 때 맞는 반지름(m)
  charge: 1.2, chargeCost: 15, big: 2 }; // 기 모으기: 다 모으는 데 걸리는 시간(초) · 모으는 동안 1초에 드는 마나 · 다 모아 쏜 볼의 크기·터지는 둘레 배수
// 테스트 서버에서 광장에 놓는 생활 체험용 나무
export const LIFE_SPOTS = []; // 광장 가운데 체험용 나무는 없앴다 (빈 광장. 나무는 숲에서 흔들고 찍는다)

// 과일 나무 종류. 마을에는 복숭아·오렌지·배, 들판에는 사과·체리 나무가 있다 (선물 상자·심기·1시대 과일 재료는 이 목록에서)
export const FRUITS = ['peach', 'apple', 'orange', 'pear', 'cherry'];
// 깊은 사냥터 나무 열매: 깊은 숲 도토리·머루, 안개 늪 블루베리 (FRUITS 에는 안 넣는다: 선물 상자·심기·1시대 재료에 안 나오게. 먹을 수는 있다)
export const WILD_FRUITS = ['acorn', 'grape', 'blueberry'];
export const FRUIT_NAMES = { peach: '복숭아', apple: '사과', orange: '오렌지', pear: '배', cherry: '체리', acorn: '도토리', grape: '머루', blueberry: '블루베리' };
// 과일 하나를 먹으면 차는 체력·마나 (과일마다 다르다: 오렌지는 마나, 배는 둘 다)
export const FRUIT_HEAL = { peach: { hp: 40 }, apple: { hp: 30 }, orange: { mp: 30 }, pear: { hp: 20, mp: 20 }, cherry: { hp: 25, mp: 15 }, acorn: { hp: 15 }, grape: { hp: 30, mp: 60 }, blueberry: { hp: 60, mp: 40 }, reed_root: { hp: 25, mp: 25 }, cactus_fruit: { hp: 50, mp: 50 }, winter_berry: { hp: 60, mp: 60 } }; // reed_root: 안개 늪 연근 (과일은 아니지만 먹을 수 있다)
export const fruitHealText = (f) => [FRUIT_HEAL[f].hp && `체력 +${FRUIT_HEAL[f].hp}`, FRUIT_HEAL[f].mp && `마나 +${FRUIT_HEAL[f].mp}`].filter(Boolean).join(' · ');
export const FOREST_FRUIT = 'acorn'; // 깊은 숲 참나무에 열리는 도토리 (FRUITS 에는 넣지 않는다: 선물 상자·심기·1시대 과일 재료에 안 나오게. 먹을 수는 있다)
export const FRUIT_MAX = 5; // 과일나무 한 그루에 열리는 개수
export const FRUIT_REGROW = 1800; // 딴 과일이 다시 열리기까지 (초, 30분)
export const BAG_MAX = 99; // 가방에 넣을 수 있는 과일 한 종류의 최대 개수
// 레벨: 생활(줍기·곤충·물고기)과 몬스터 잡기로 경험치를 얻는다. 물고기는 별 개수(RARITY.stars)만큼 곱한다
// 2026-12-05 조정: 학생들은 주로 나무·돌 모으기와 마을 공사를 하는데, 한 개에 1이라 사냥(한 마리 14~40)과 차이가 너무 컸다. 몬스터는 그대로
// grab: 목재·돌·광석·밑동 줍기 · bug: 곤충 · fish: 물고기 별 하나당 · monster: 모르는 몬스터
// fossil: 화석 캐기 · gift: 풍선 선물 상자 · give: 마을 공사·꾸미기에 낸 재료 1개당
// 꽃은 꺾어도 그대로 남아 0.5초마다 되풀이할 수 있어 경험치가 없다 (과일 줍기처럼)
export const XP = { grab: 2, bug: 8, fish: 5, monster: 8, fossil: 10, gift: 5, give: 2 };
// 생활 경험치 (곤충·물고기·화석·줍기): 채집 대상마다 레벨이 있어 몬스터처럼 그 레벨만큼 준다 (2026-12-13)
//   대상 레벨 GATHER_LV: 마을 것 1 · 화석 5 · 들판 것 10 · 깊은 숲 것 25 · 안개 늪 것 35 · 모래바람 사막 것 40 (생활도 높은 레벨 사냥터에서 해야 많이 오른다)
//   희귀도 배수 GATHER_RARITY_XP (흔함 1 · 보통 2 · 희귀 4 · 전설 8)
//   내 레벨이 대상보다 5 넘게 높으면 한 레벨마다 10% 씩 덜 준다 (가장 적게 10%): Lv40 이 광장 나무를 캐서 레벨업하지 못하게
// lifeXp(kind, lv): 그 레벨 대상의 흔한 것 하나 몫. XP 의 값이 Lv1 몫이고, 기본 레벨업 경험치(xpBase = 레벨 × 100)를 따라 k 배 커진다
//   (2026-12-20 Lv20~ 레벨업 경험치를 늘릴 때 생활은 xpBase 그대로: 몬스터 경험치처럼 그대로 둬야 사냥과의 빠르기 비율이 같다)
//   곤충·물고기·화석은 k = 0.5 · 줍기는 자주 하니 k = 0.25 → 내 레벨에 맞는 곳에서 생활만 해도 사냥의 1/3~1/2 빠르기
// 마을 공사·꾸미기에 재료를 내는 것(give)·선물 풍선(gift)은 늘 같은 값
export const LIFE_XP_K = { grab: 0.25, bug: 0.5, fish: 0.5, fossil: 0.5 };
export const lifeXp = (kind, lv) => Math.round(XP[kind] * Math.max(1, (xpBase(lv) / 100) * (LIFE_XP_K[kind] ?? 0)));
export const GATHER_LV = { village: 1, fossil: 5, field: 10, forest: 25, swamp: 35, desert: 40, mount: 50 };
export const GATHER_RARITY_XP = { common: 1, uncommon: 2, rare: 4, legend: 8 };
// 채집 대상 레벨 (곤충·물고기·화석·목재·돌 데이터의 desert·forest·swamp·where·field 로. 그 밖의 것은 마을 것)
export function gatherLv(id) {
  const it = GATHER_ITEMS[id];
  if (it?.mount || it?.where === 'ice') return GATHER_LV.mount;
  if (it?.desert || it?.where === 'oasis') return GATHER_LV.desert;
  if (it?.swamp) return GATHER_LV.swamp; // 늪 나무·돌은 forest 도 참이라 먼저 본다
  if (it?.forest || it?.where === 'creek') return GATHER_LV.forest;
  if (it?.field) return GATHER_LV.field;
  if (FOSSIL_BY_ID[id]) return GATHER_LV.fossil;
  return GATHER_LV.village;
}
// kind: 'bug' · 'fish' · 'fossil' · 'grab' · id: 잡거나 캐거나 주운 것 · lv: 내 레벨
// field: 들판(숲·늪 포함)에서 했으면 참 → 마을과 같은 곤충·물고기·목재라도 들판 레벨(GATHER_LV.field)로 친다 (Lv10~20 에도 생활할 곳이 있게)
export function gatherXp(kind, id, lv, field = false) {
  const t = Math.max(gatherLv(id), field ? GATHER_LV.field : 0);
  const low = Math.max(0.1, 1 - 0.1 * Math.max(0, lv - t - 5));
  return Math.max(1, Math.round(lifeXp(kind, t) * (GATHER_RARITY_XP[GATHER_ITEMS[id]?.rarity] ?? 1) * low));
}
// 튜토리얼: 처음 들어온 학생에게 마을 생활의 기초 조작만 하나씩 (모두 Lv1 에 끝낼 수 있다)
// 단계마다 [끝내면 받는 경험치, 그 단계를 끝낼 수 있는 레벨] (client/src/shop.js 의 TUT 와 같은 차례·길이)
// 2026-12-13 개편: 예전에는 Lv20 까지 44단계가 이어졌는데, 'Lv N 되기'·던전·필드보스 같은 성장 단계는 메인 퀘스트(MAIN_QUEST)로 옮겼다
export const TUT_REWARDS = [
  [10, 1], // 기본 조작키 익히기 (2026-12-17 맨 앞에 넣음: TUT_VER 1)
  [20, 1], [30, 1], [20, 1], [20, 1], [20, 1], [20, 1], // 나무 흔들기 · 작업장 · 도끼 · 곡괭이 · 나무 베기 · 바위 캐기
  [40, 1], [30, 1], [30, 1], [40, 1], [50, 1], [40, 1], [50, 1], // 마을회관 · 상점 · 몽둥이 · 첫 사냥 · 팔기 · 마을 창고 · 퀘스트 창 열기
];
export const TUT_STEPS = TUT_REWARDS.length;
// 튜토리얼 판(버전): 단계를 끼워 넣으면 올리고, 예전 판의 저장 tut 을 새 차례로 옮긴다 (server/index.js loadInto · mqMigrate 와 같은 방식)
// 판 1 (2026-12-17): '기본 조작키 익히기'를 맨 앞(예전 차례 0)에 넣음. 이미 한 단계라도 마친 학생은 다 한 것으로 센다
export const TUT_VER = 1;
export const TUT_INSERTS = [[0]];
export const tutMigrate = (tut, ver = 0) => { for (let v = ver; v < TUT_VER; v++) tut += TUT_INSERTS[v].filter((at) => at < tut).length; return tut; };
// 튜토리얼 from 단계부터 to 단계 앞까지 받는 경험치
export const tutXp = (from, to) => TUT_REWARDS.slice(from, to).reduce((a, [x]) => a + x, 0);

// 메인 퀘스트: 튜토리얼 다음, 학생이 무엇을 할지 따라가며 레벨을 올리는 큰 줄기 (client/src/shop.js 의 MAIN 과 같은 차례·길이)
// 장(chapter)마다 열리는 레벨 lv 가 있어 쭉 이어지지 않는다: 한 장을 마치면 다음 장 레벨까지 서브 퀘스트를 하며 올린다
// need: 'job' = 1차 전직(Lv10)을 마쳐야 열림 · 'j2' = 2차 전직(Lv30)을 마쳐야 열림 (전직 퀘스트·스킬 퀘스트는 따로 있다)
// xp: 그 장의 단계마다 끝내면 받는 경험치 (학생 저장 항목 mq = 모든 장을 이어 센 다 한 단계 수)
// 한 장의 경험치는 다음 장까지 드는 경험치의 15~27% 쯤: 나머지는 사냥·생활·일일 퀘스트·던전으로 (quest.check.js 가 30% 를 넘지 않게 본다)
//   Lv30 장은 2차 전직 퀘스트(4000)도 함께 받아서 장 몫을 줄였다
// talk: 고양이에게 말을 걸어야 넘어가는 단계 { 단계 번호: { cat 말을 걸 고양이, give 가져다줄 것 { 물건: 수 }, find 누구인지 안 알려 주고 찾게 한다, tell 사냥·던전을 마치고 돌아와 알리는 것 } } (2026-12-29 · 대사는 talks.js meet)
//   화면이 아니라 서버가 넘긴다 (server/shop.js questMeet: 그 고양이 곁인지, 가방에 있는지 보고 물건을 받는다).
// hunt: 몬스터를 종류마다 잡는 단계 { 단계 번호: { 몬스터: 마릿수 } }. 수는 서버가 센다 (Player.mk · server/shop.js questKill). 사냥터에 사는 몬스터는 모두 한 번은 나온다 (quest.check.js)
// crew: 고양이 용병단에게 말을 거는 단계 { 단계 번호: [용병 id …] } (shared/mercs.js MERC_ALL 의 id · 그 가운데 누구에게 걸어도 된다). 용병은 사냥터를 돌아다니므로 화면이 넘긴다 (2026-12-31 · 대사는 talks.js crew)
// cat: 그 장을 부탁하고 끝나면 알릴 고양이 (shared/cats.js CATS 의 coat · 번호는 고양이를 끼워 넣으면 바뀌므로 쓰지 않는다)
// 사막이 닫혀 있으면(shared/dungeon.js DESERT_READY) 14장부터는 없는 것으로 친다: 아래 MAIN_QUEST 가 잘라 낸다. 이야기·단계는 미리 다 넣어 두고, 점검은 MAIN_ALL 로 16장을 모두 본다
export const MAIN_ALL = [
  { lv: 3, cat: 'korean', xp: [15, 30, 15, 10, 20, 30, 10, 10, 30, 30], talk: { 0: { cat: 'black' }, 3: { cat: 'ragdoll' } }, hunt: { 9: { jjaek: 3, gugu: 3, nalgae: 3 } } }, // 1장 온통 빈칸인 지도: 턱시도에게 묻기 · 파티 · 꽃 꺾기 · 랙돌에게 꽃 이름 묻기 · 삽 화석 · 잠자리채 곤충 · 새총 · 물뿌리개 · 나무 방어구 · 들판 어귀 몬스터 조사
  { lv: 5, cat: 'munchkin', xp: [35, 25, 50, 30, 35, 15, 25, 35, 15, 30, 25], talk: { 5: { cat: 'munchkin', tell: 1 }, 9: { cat: 'british', give: { oak: 5 } }, 10: { cat: 'scottish' } }, hunt: { 4: { ttok: 5 } } }, // 2장 남는 텐트 하나 (텐트에서 할 수 있는 것): 낚싯대 물고기 · 텐트 키트 받기 · 텐트 치기 · 집 들어가기 · 똑딱이 사냥 · 먼치킨에게 보고 · 가구 공방에서 가구 만들기 · 텐트에 가구 3개 · 마당 꾸밈 · 브숏에게 장작 · 스코 초대
  { lv: 7, cat: 'abyssinian', xp: [25, 50, 140, 20, 50, 65], talk: { 0: { cat: 'gray', find: 1 }, 3: { cat: 'abyssinian', tell: 1 }, 4: { cat: 'persian', give: { loot_fluff: 5 } } }, hunt: { 1: { mongdang: 4, banjjok: 4 } } }, // 3장 숲길에서 우는 소리: 밤에 깨어 있는 고양이 찾기 · 숲길 앞 사냥 · 쉬움 던전 · 아비에게 보고 · 페르에게 솜털 · 이불 넣을 가방 Lv3
  { lv: 10, need: 'job', cat: 'cheese', xp: [50, 140, 30, 120, 70, 20, 50, 120], talk: { 2: { cat: 'russian' }, 5: { cat: 'russian', tell: 1 }, 6: { cat: 'abyssinian' } }, hunt: { 4: { kkreyong: 4, banjjok: 3 } } }, // 4장 또 부러진 도끼 (다음 장까지의 30% 안): 일반 집으로 넓히기(대출, Lv10 부터) · 돌 생활 도구 · 러블에게 부러진 도끼 보이기 · 제련소 강화 +1 · 단단한 끄레용·반쪽이 사냥 · 러블에게 보고 · 아비에게 도끼 배달 · 들판 방어구 세트
  { lv: 12, cat: 'abyssinian', xp: [550, 40, 60, 60, 140], talk: { 1: { cat: 'siamese' }, 2: { cat: 'norwegian' }, 3: { cat: 'korean' } }, hunt: { 4: { haak: 4, ttok: 3 } } }, // 5장 털에 묻은 이끼: 보통 던전 · 샴에게 털 빗기 · 노르에게 털 보이기 · 코숏에게 숲 가는 길 묻기 · 길목의 하악냥·똑딱이 사냥
  { lv: 15, cat: 'mainecoon', xp: [260, 30, 50, 80, 90, 30, 360], talk: { 1: { cat: 'cheese' }, 2: { cat: 'american' }, 5: { cat: 'mainecoon', tell: 1 } }, hunt: { 4: { kkakkak: 4, mongdang: 3 } } }, // 6장 고슴도치를 밟은 날: 곰 방어구 하나 · 치즈에게 밑창 · 아숏에게 도시락 통 · 카페에서 먹기 · 깍깍이·몽당연필 사냥 · 메인쿤에게 보고 · 어려움 던전 (2026-12-15 돌 무기가 Lv20 으로 → 8장)
  { lv: 18, cat: 'american', xp: [400, 180, 40, 60, 40, 100, 280], talk: { 2: { cat: 'black' }, 3: { cat: 'sphynx', give: { loot_whisker: 5 } }, 4: { cat: 'british' } }, hunt: { 5: { jjaek: 4, gugu: 4 } } }, // 7장 아숏의 준비물 목록: 준비물 넣을 가방 Lv4 · 용병단 의뢰 · 턱시도에게 등불 · 스핑에게 털뭉치 · 브숏에게 도시락 · 도시락을 물어 간 새 사냥 · 곰 방어구 세트
  { lv: 20, cat: 'russian', xp: [180, 90, 50, 100, 40, 280, 30, 430], talk: { 2: { cat: 'savannah' }, 6: { cat: 'russian', tell: 1 } }, hunt: { 3: { mongdang: 4, ttok: 4, kkreyong: 3, banjjok: 3 } }, crew: { 4: ['field1', 'field2'] } }, // 8장 들판 끝 철필통대장: 돌 무기 · 제련소 공사에 재료 내기 · 사바에게 대장 버릇 묻기 · 대장의 졸개 사냥 · 들판 용병에게 대장 소식 듣기 · 필드보스 · 러블에게 보고 · 매우 어려움(깊은 숲 열기)
  // 9~13장 (2027-01-02 다시 짬): 깊은 숲(Lv20~30)과 안개 늪(Lv30~40)의 레벨대를 나누며 9·10장은 숲, 11장은 숲을 마무리하고 늪으로, 12·13장은 늪만 다니게 했다. 장마다 경험치 합은 그대로 (다음 장까지의 9~23%)
  { lv: 22, cat: 'norwegian', xp: [1000, 100, 450, 450, 700, 100, 200, 900, 100, 800], talk: { 5: { cat: 'norwegian', tell: 1 }, 6: { cat: 'mainecoon', find: 1 } }, hunt: { 4: { dotori: 5, gosum: 3, beoseot: 5 }, 7: { ikki: 5, gaeguri: 5 }, 9: { bueong: 5 } }, crew: { 1: ['forest1', 'forest2'], 8: ['forest2'] } }, // 9장 노르가 살던 숲: 깊은 숲 · 숲 용병에게 인사 · 숲 버섯 따기 · 숲 곤충 잡기 · 숲 어귀 사냥 · 노르에게 보고 · 골짜기를 아는 고양이 찾기 · 이끼 골짜기 사냥 · 달래에게 두건 고양이 묻기 · 부엉이 사냥
  { lv: 25, cat: 'sphynx', xp: [300, 700, 900, 100, 900, 100, 1000, 400, 100, 400, 700], talk: { 0: { cat: 'abyssinian', give: { mush_shiitake: 2 } }, 3: { cat: 'sphynx', tell: 1 }, 5: { cat: 'gray' }, 8: { cat: 'sphynx', tell: 1 } }, hunt: { 1: { bandi: 5, saseum: 3 } } }, // 10장 막내를 찾는 엄마곰: 아비에게 숲 버섯 · 반딧불 숲속 사냥 · 엄마곰의 굴 쉬움 · 스핑에게 보고 · 숲 방어구 세트 · 고등어에게 맑은 물 묻기 · 숲 필드보스(물감통 대장) · 이끼 샘 낚시 · 스핑에게 샘물 · 물약 만들기 · 엄마곰의 굴 보통
  { lv: 30, need: 'j2', cat: 'blackcat', xp: [800, 2000, 200, 200, 3100, 200, 600, 100, 1000, 400, 2400], talk: { 2: { cat: 'blackcat', tell: 1 }, 3: { cat: 'scottish' }, 5: { cat: 'bengal', find: 1 } }, hunt: { 0: { neukdae: 5, saseum: 3 }, 8: { somgeum: 4, ureong: 4, mulpul: 3 } }, crew: { 7: ['swamp1', 'swamp2'] } }, // 11장 안개 너머의 물빛: 숲 늑대 사냥 · 늑대 우두머리 · 나비에게 보고 · 스코에게 수건 · 엄마곰의 굴 매우 어려움(안개 늪 열기) · 늪을 아는 고양이 찾기 · 안개 늪 · 늪 용병에게 두건 고양이 묻기 · 갈대 어귀 사냥 · 늪 풀 따기 · 왕악어의 연꽃 늪 쉬움
  { lv: 35, cat: 'savannah', xp: [100, 800, 200, 900, 1400, 200, 1400, 200, 1000, 1300, 2500], talk: { 0: { cat: 'ragdoll' }, 2: { cat: 'siamese', find: 1 }, 5: { cat: 'savannah', tell: 1 }, 7: { cat: 'savannah', tell: 1 } }, hunt: { 3: { gamul: 5, waegari: 4 }, 8: { jangeo: 5, geobuk: 4 } } }, // 12장 사바가 흘린 조각: 랙돌에게 사과 · 꽃씨 심기 · 조각을 본 고양이 찾기 · 버들 웅덩이 사냥 · 왕두꺼비 · 사바에게 보고 · 왕악어의 연꽃 늪 보통 · 사바에게 보고 · 안개 수렁 사냥 · 늪 방어구 세트 · 왕악어의 연꽃 늪 어려움
  { lv: 40, cat: 'korean', xp: [800, 200, 200, 200, 1600, 3300, 200, 5500], talk: { 1: { cat: 'persian' }, 2: { cat: 'munchkin' }, 6: { cat: 'korean', tell: 1 } }, hunt: { 4: { meok: 4, geomi: 4 } }, crew: { 3: ['vice'] } }, // 13장 지도 끄트머리: 마을 공사에 재료 내기 · 페르에게 금실 보이기 · 먼치킨에게 두건 손님 묻기 · 부단장 은비에게 발자국 묻기 · 먹물 길 사냥 · 늪 필드보스 · 코숏에게 보고 · 왕악어의 연꽃 늪 매우 어려움(사막 열기)
  // 14~16장 (2026-12-27): 모래바람 사막 (docs/사막_몬스터_설계.md). 장 몫은 다음 장까지의 35% 쯤 · 사냥 경험치가 이미 40% 로 줄어(grindRate) 레벨업 경험치 표는 올리지 않았다
  { lv: 42, cat: 'savannah', xp: [200, 900, 100, 900, 1300, 3400, 200, 200, 900, 4100], talk: { 0: { cat: 'american' }, 6: { cat: 'savannah', tell: 1 }, 7: { cat: 'black' } }, hunt: { 3: { yeou: 5, jeongal: 5 }, 8: { seonin: 5, ttat: 4 } }, crew: { 2: ['desert1', 'desert2'] } }, // 14장 모래 위의 돛대: 아숏에게 물통 받기 · 사막 들어가기 · 사막 용병에게 돛대 묻기 · 모래 언덕 어귀 사냥 · 묻힌 배 찾기 · 나침반 소라게 · 사바에게 보고 · 턱시도에게 발 그림 보이기 · 어귀 끝 사냥 · 모래시계 굴 쉬움
  { lv: 46, cat: 'american', xp: [100, 200, 1000, 1400, 100, 4200, 200, 1000, 5300], talk: { 0: { cat: 'cheese' }, 1: { cat: 'mainecoon' }, 6: { cat: 'american', tell: 1 } }, hunt: { 2: { domabaem: 5, sapo: 5 }, 7: { doksuri: 5, sanyang: 5 } }, crew: { 4: ['desert1', 'desert2'] } }, // 15장 아숏의 짧은 줄자: 치즈에게 긴 줄자 부탁하기 · 메인쿤에게 걸음 재기 배우기 · 골짜기 사냥 · 유적 오아시스 가기 · 사막 용병에게 걸리는 시간 묻기 · 줄자 모래지렁이 · 아숏에게 보고 · 골짜기 끝 사냥 · 모래시계 굴 매우 어려움
  { lv: 50, cat: 'korean', xp: [200, 200, 100, 1300, 1000, 4200, 200, 100, 1000, 4300, 300, 5100], talk: { 0: { cat: 'persian' }, 1: { cat: 'blackcat' }, 2: { cat: 'ragdoll' }, 6: { cat: 'blackcat', tell: 1 }, 10: { cat: 'korean', tell: 1 } }, hunt: { 4: { kobeura: 5, soettong: 5 }, 8: { jakal: 5, mira: 4 } }, crew: { 7: ['desert2', 'vice'] } }, // 16장 지도 뒷면: 페르에게 금실 받기 · 나비에게 수수께끼 배우기 · 랙돌에게 책갈피 받기 · 지도에 없는 것 찾기 · 유적 사냥 · 수수께끼 스핑크스 · 나비에게 보고 · 용병단에게 피라미드 묻기 · 피라미드 앞 사냥 · 모래 피라미드 보통 · 코숏에게 보고 · 매우 어려움
  // 17~19장 (2027-01-01): 눈꽃 설산 (docs/설산_사냥터_설계.md 7장). 산을 다 지나가는 끊어진 연줄을 따라 눈밭 → 호수 → 봉우리 → 둥지로. 장 몫은 다음 장까지의 30~33%
  { lv: 52, cat: 'norwegian', xp: [200, 900, 100, 1000, 1400, 3600, 200, 200, 1000, 4400], talk: { 0: { cat: 'scottish' }, 6: { cat: 'norwegian', tell: 1 }, 7: { cat: 'british' } }, hunt: { 3: { tokki: 5, bunpil: 5 }, 8: { alpaka: 5, dambi: 4 } }, crew: { 2: ['mount1', 'mount2'] } }, // 17장 눈 위의 첫 줄: 스코에게 목도리 받기 · 설산 들어가기 · 설산 용병에게 길 묻기 · 눈밭 어귀 사냥 · 얼어붙은 물레방아 찾기 · 실로폰 큰사슴 · 노르에게 보고 · 브숏에게 코코아 받기 · 눈밭 안쪽 사냥 · 김 서린 온천 굴 쉬움
  { lv: 56, cat: 'sphynx', xp: [200, 1000, 1400, 100, 4200, 300, 1400, 1100, 300, 5000], talk: { 0: { cat: 'gray' }, 5: { cat: 'sphynx', give: { winter_berry: 3 } }, 8: { cat: 'blackcat', tell: 1 } }, hunt: { 2: { penggwin: 5, bada: 4 }, 6: { wonsung: 5, durumi: 4 } }, crew: { 3: ['mount1', 'vice'] } }, // 18장 김 서린 호수: 고등어에게 얼음낚시 배우기 · 얼음 구멍 낚시 · 호수 사냥 · 용병단에게 얼음 위 걷는 법 묻기 · 압정 일각고래 · 스핑에게 겨울딸기 · 호수 안쪽 사냥 · 얼음에 갇힌 큰 뼈 찾기 · 나비에게 보고 · 김 서린 온천 굴 매우 어려움
  { lv: 60, cat: 'munchkin', xp: [300, 200, 1400, 100, 1200, 5000, 300, 1500, 5200, 300, 6000], talk: { 0: { cat: 'cheese' }, 1: { cat: 'black' }, 6: { cat: 'munchkin', tell: 1 }, 9: { cat: 'korean', tell: 1 } }, hunt: { 2: { yakeu: 5, pyobeom: 4 }, 7: { agiyong: 5, seorin: 5 } }, crew: { 3: ['mount2', 'vice'] } }, // 19장 줄 끊어진 연: 치즈에게 얼레 부탁하기 · 턱시도에게 연 묻기 · 봉우리 사냥 · 용병단에게 얼음 문 묻기 · 얼음 문 찾기 · 눈꽃 매머드 · 먼치킨에게 보고 · 둥지 가는 길 사냥 · 바람 끝 둥지 보통 · 코숏에게 보고 · 매우 어려움
];
export const DESERT_CH = 13; // 이 수만큼은 사막이 닫혀 있어도 나오는 장
export const MOUNT_CH = 16; // 이 수만큼은 설산이 닫혀 있어도(shared/dungeon.js MOUNT_READY) 나오는 장: 17장부터는 설산이 열려야 나온다
export const MAIN_QUEST = !DESERT_READY ? MAIN_ALL.slice(0, DESERT_CH) : MOUNT_READY ? MAIN_ALL : MAIN_ALL.slice(0, MOUNT_CH);
// 모든 장의 단계를 한 줄로: { ch: 장 번호(0~), xp, lv, need }
// 메인 퀘스트 판(버전): 단계를 끼워 넣으면 올리고, 예전 판의 저장 mq 를 새 차례로 옮긴다 (server/index.js loadInto)
// 판 1 (2026-12-13): 방어구 단계 다섯 개를 1·4·7·10·12장 끝에 넣음. MQ_INSERTS[판-1] = 예전 차례로 센, 새 단계가 들어간 자리
// 판 2 (2026-12-15): 돌 무기(Lv20) 단계를 8장 맨 앞(예전 차례 17)에 넣음. 6장 첫 단계는 같은 자리에서 곰 방어구 하나로 바뀜
// 판 3 (2026-12-15): 제련소 강화 +1 단계를 4장 돌 생활 도구 다음(예전 차례 9)에 넣음
// 판 4 (2026-12-17): 생활 세분화. 1장 '다른 생활도 해 보기'(예전 차례 1) 앞에 꽃 꺾기·삽·잠자리채·새총 네 단계(그 자리는 물뿌리개로 바뀜),
//   2장 맨 앞(예전 3)에 낚싯대, 9장 깊은 숲 다음(예전 22)에 숲 버섯 · 안개 늪 들어가기(예전 22 자리는 늪 풀 따기로 바뀜)
// 판 5 (2026-12-18): 집 시스템 정비로 2장 오두막 짓기(예전 차례 8)가 '텐트 키트 받기' · '텐트 치기' 두 단계가 됨 (앞에 키트 단계를 넣음)
// 판 6 (2026-12-19): 집 넓히기(대출) 반영. 2장 가방 Lv3 앞(예전 차례 11)에 '일반 집으로 넓히기', 5장 끝(예전 20)에 '빚 갚고 집 넓히기'
// 판 7 (2026-12-19): 일반 집이 Lv10 부터라 2장(Lv5)의 '일반 집으로 넓히기'(차례 11)를 4장(Lv10) 맨 앞(새 차례 14)으로 옮김
//   예전 12~14(넓히기를 마치고 2장 가방·3장 중)는 하나씩 당겨진다 (넓히기는 4장에서 바로 넘어간다) · 15 부터는 그대로
// 판 8 (2026-12-19): 2장 가방 Lv3 앞(판 7 차례 11)에 텐트 꾸미기 세 단계 (가구 만들기 · 텐트에 가구 3개 · 마당 꾸밈)
// 판 9 (2026-12-26): 뒤쪽 장이 싸움뿐이라 생활·마을 단계 다섯을 장 가운데에 넣음 (장마다 경험치 합은 그대로)
//   6장 카페(예전 차례 26) · 8장 제련소 공사(30) · 10장 물약(38) · 11장 숲 샘 낚시(40) · 13장 마을 공사(44)
// 판 10 (2026-12-27): 12장 맨 앞(판 9 차례 45)에 꽃씨 심기
// 판 11 (2026-12-27): 7장 곰발톱 배낭 다음(판 10 차례 29)에 용병단 의뢰 · 9장 숲 버섯 다음(36)에 숲 곤충
// 판 12 (2026-12-29): 고양이에게 말 걸기 · 심부름 · 찾기 · 보고(MAIN_ALL 의 talk)와 몬스터 사냥(hunt) 단계를 넣고, 이야기와 따로 놀던 네 단계를 뺌
//   (2장·4장·5장의 가방과 5장 빚 갚기). 남은 가방은 3장 Lv3 · 7장 Lv4. 10장 숲 방어구는 왕악어 앞으로. 장마다 경험치 합은 그대로
//   MQ_12: 장마다 새 차례로 늘어놓은 예전 단계 번호 (그 장에서 센 것 · -1 은 새 단계). 예전 단계 수는 MQ_12_OLD
// 판 13 (2026-12-31): 이야기 점검. 덜 만나던 고양이 · 사냥 · 고양이 용병단을 열세 단계 넣음 (자리는 판 12 차례)
//   5장 노르 앞(36)에 샴 · 6장 아숏 앞(40)에 치즈 · 7장 스핑 앞(47)에 턱시도 등불, 곰 방어구 앞(48)에 브숏 도시락과 새 사냥
//   10장 가물치 사냥 앞(70)에 벵갈 · 11장 엄마곰의 굴 앞(80)에 스코 · 13장 늑대 사냥 앞(94)에 먼치킨, 늪 필드보스 앞(97)에 부단장 은비와 먹물 길 사냥
//   용병단: 8장 필드보스 앞(53)에 들판 용병 · 9장 숲 버섯 앞(57)에 숲 용병, 늪 풀 앞(63)에 늪 용병
//   사막: 14장 어귀 사냥 앞(102)에 사막 용병, 골짜기 사냥 앞(106)에 턱시도 · 15장 맨 앞(108)에 치즈, 줄자 지렁이 앞(111)에 사막 용병 · 16장 숨은 것 찾기 앞(117)에 랙돌, 피라미드 앞 사냥 앞(121)에 용병단
//   한 종류만 잡던 사냥(4·5·6·13장)과 8장 졸개는 종류를 늘렸다 (단계 수는 그대로라 옮길 것이 없다). 장마다 경험치 합은 그대로
// 판 14 (2027-01-02): 깊은 숲 Lv20~30 · 안개 늪 Lv30~40 으로 레벨대를 나누며 9~13장을 다시 짬. 다섯 장의 단계 수 합(51)은 그대로라 14장부터는 안 움직인다
//   MQ_14: 9~13장마다 [예전에 해 둔 단계 수] → 새 판에서 해 둔 단계 수. 장의 첫 자리는 첫 자리로, 하던 장 안에서만 옮긴다 (이미 한 일과 같은 단계는 지나간 것으로 · 새 보스·던전은 아직 안 한 것으로)
const MQ_12_OLD = [7, 8, 2, 5, 3, 3, 3, 4, 5, 4, 3, 4, 4, 4, 3, 4];
const MQ_12 = [[-1, 0, 1, -1, 2, 3, 4, 5, 6, -1], [0, 1, 2, 3, -1, -1, 4, 5, 6, -1, -1], [-1, -1, 0, -1, -1, 1], [0, 1, -1, 2, -1, -1, -1, 4], [0, -1, -1, -1], [0, -1, 1, -1, -1, 2], [0, 1, -1, 2], [0, 1, -1, -1, 2, -1, 3],
  [0, 1, 2, -1, -1, -1, 3, 4, -1], [-1, -1, 0, -1, 3, -1, 1, -1, 2], [-1, 0, -1, -1, 1, -1, 2], [-1, 0, -1, -1, 1, -1, -1, 2, -1, -1, 3], [0, -1, -1, 1, -1, 2, -1, 3],
  [-1, 0, -1, 1, 2, -1, -1, 3], [-1, -1, 0, 1, -1, -1, 2], [-1, -1, 0, -1, 1, -1, -1, 2, -1, 3]];
// 장의 첫 자리는 새 판에서도 그 장의 첫 자리 · 장 가운데면 해 둔 단계 가운데 가장 뒤의 것 다음 자리
function mqTo12(mq) {
  let old = 0, now = 0;
  for (const [ch, list] of MQ_12.entries()) {
    const did = mq - old;
    if (did <= 0) return now;
    if (did < MQ_12_OLD[ch]) return now + list.reduce((a, o, i) => (o >= 0 && o < did ? i + 1 : a), 0);
    old += MQ_12_OLD[ch];
    now += list.length;
  }
  return now;
}
const MQ_14 = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9], // 9장: 벵갈을 만났으면 메인쿤은 지나간 것으로
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], // 10장
  [0, 1, 1, 3, 3, 3, 3, 4], // 11장: 새 필드보스(늑대 우두머리)부터 · 나비에게 보고했으면 스코부터
  [0, 1, 2, 3, 4, 4, 4, 5, 7, 8, 9], // 12장: 왕두꺼비 앞이면 왕두꺼비부터
  [0, 1, 2, 3, 3, 3, 3, 4, 5, 6, 7], // 13장: 부단장 은비부터
];
const MQ_14_NEW = [10, 11, 11, 11, 8];
function mqTo14(mq) {
  let old = 62, now = 62; // 9장의 첫 자리 (1~8장은 그대로)
  for (const [k, list] of MQ_14.entries()) {
    const did = mq - old;
    if (did < 0) return mq;
    if (did < list.length) return now + list[did];
    old += list.length;
    now += MQ_14_NEW[k];
  }
  return mq;
}
export const MQ_VER = 14;
export const MQ_INSERTS = [[2, 9, 14, 20, 24], [17], [9], [1, 1, 1, 1, 3, 22, 22], [8], [11, 20], (mq) => (mq >= 12 && mq <= 14 ? mq - 1 : mq), [11, 11, 11], [26, 30, 38, 40, 44], [45], [29, 36], mqTo12, [36, 40, 47, 48, 48, 53, 57, 63, 70, 80, 94, 97, 97, 102, 106, 108, 111, 117, 121], mqTo14];
// 예전 판(ver)의 mq → 지금 판의 mq: 끼워 넣은 자리가 이미 지나간 단계 앞이면 다 한 것으로 센다 (막 끝낸 장 끝에 들어간 단계는 이제 할 차례). 함수면 옮긴 판 (그 함수로 바꾼다)
export const mqMigrate = (mq, ver = 0, to = MQ_VER) => { for (let v = ver; v < to; v++) { const t = MQ_INSERTS[v]; mq = typeof t === 'function' ? t(mq) : mq + t.filter((at) => at < mq).length; } return mq; };
export const MAIN_STEPS = MAIN_QUEST.flatMap((c, ch) => c.xp.map((xp, i) => ({ ch, xp, lv: c.lv, need: c.need ?? '', talk: c.talk?.[i] ?? null, hunt: c.hunt?.[i] ?? null, crew: c.crew?.[i] ?? null })));
// 다 끝낸 장 수 (mq = 다 한 단계 수): 일일 퀘스트가 이 수에 따라 달라진다 (shared/daily.js)
export const mainChDone = (mq = 0) => MAIN_STEPS[mq]?.ch ?? MAIN_QUEST.length;
// 레벨이 메인 퀘스트를 따라가게 (2026-12-27): 내 레벨이 다음 장이 열리는 레벨에 닿으면, 지금 장을 마칠 때까지 사냥·던전·생활·일일·용병단 경험치를 덜 준다
//   던전 한 판이 레벨 2개 몫이라 재료를 모으다 보면 이야기보다 8~10 레벨을 앞서갔다. 닿은 레벨 50% · 하나 더 앞서면 30% · 그 뒤로 20%
//   메인·튜토리얼·2차 전직·집 꾸미기 퀘스트와 마을 공사 경험치는 그대로 · 마지막 장까지 갔으면 줄지 않는다
export const XP_PACE = [0.5, 0.3, 0.2];
export function xpPace(mq, lv) {
  const next = MAIN_QUEST[mainChDone(mq ?? 0) + 1]?.lv ?? Infinity;
  return lv < next ? 1 : XP_PACE[Math.min(lv - next, XP_PACE.length - 1)];
}
// 경험치를 다시 모두 받으려면 몇 장까지 마쳐야 하나 (1부터 센 장): 여러 장을 앞선 학생은 이번 장만으로는 풀리지 않는다
export function paceFreeCh(mq, lv) {
  let ch = mainChDone(mq ?? 0);
  while (lv >= (MAIN_QUEST[ch + 1]?.lv ?? Infinity)) ch++;
  return ch;
}
export const pacedXp = (xp, p) => Math.max(1, Math.round(xp * xpPace(p.mq, levelOf(p.xp ?? 0).lv)));
// 레벨이 오를수록 서브 퀘스트로 (2026-12-27): 사냥·던전·상자·채집 경험치는 Lv10 부터 조금씩 줄어 Lv25 부터 40%
//   메인을 하며 드는 사냥만으로 10장 168% · 12장 192% 가 찼다. 이제 8장까지는 메인만으로도 거의 닿고, 그 뒤로는 다음 장까지의 30~60% 를
//   일일·용병단·스킬·전직·집 꾸미기로 채운다 (그 보상은 레벨업 경험치의 몫이라 줄지 않는다). 레벨업 경험치 표를 올리지 않은 것은 이미 오른 레벨이 내려가지 않게
export const GRIND_XP = { from: 10, to: 25, min: 0.4 };
export const grindRate = (lv) => 1 - (1 - GRIND_XP.min) * Math.min(1, Math.max(0, (lv - GRIND_XP.from) / (GRIND_XP.to - GRIND_XP.from)));
export const huntXp = (xp, p) => pacedXp(xp * grindRate(levelOf(p.xp ?? 0).lv), p);
// 그 단계(의 장)가 열렸나: 레벨 · 전직 조건
export const mainOpen = (s, lv, job, j2) => !!s && lv >= s.lv && (s.need !== 'job' || !!job) && (s.need !== 'j2' || !!j2);
// 메인 퀘스트 from 단계부터 to 단계 앞까지 받는 경험치
export const mainXp = (from, to) => MAIN_STEPS.slice(from, to).reduce((a, s) => a + s.xp, 0);
// 그 장의 첫 단계 번호 (한 줄로 센 차례)
export const mainFirst = (ch) => MAIN_QUEST.slice(0, ch).reduce((a, c) => a + c.xp.length, 0);
// 장마다 고양이에게 부탁을 받고, 다 하면 알린다 (docs/NPC_대화_퀘스트_설계.md 6). mt = 고양이와 나눈 이야기 수: k 장(0~)은 2k 안 받음 → 2k+1 받음 → 2k+2 알림
// 지금 할 이야기 { ch, say }: 'take' 부탁을 받는다 · 'do' 하는 중 · 'done' 다 했다고 알린다 · '' 아직 안 열렸거나 모두 마침
export function mainTalk(mq, mt, lv, job, j2) {
  const ch = mt >> 1;
  if (mq < mainFirst(ch)) return { ch: MAIN_STEPS[mq].ch, say: 'do' }; // 이미 알린 장에 나중에 끼워 넣은 단계
  if (ch >= MAIN_QUEST.length) return { ch, say: '' };
  if (mt % 2) return { ch, say: mq < mainFirst(ch + 1) ? 'do' : 'done' };
  return { ch, say: mainOpen(MAIN_STEPS[mq], lv, job, j2) ? 'take' : '' };
}
// 단계를 여기까지만 넘길 수 있다 (받은 장의 끝)
export const mainLimit = (mt) => mainFirst((mt + 1) >> 1);
// 지금 할 단계가 고양이에게 말을 거는 단계면 그 내용 { cat, give?, find?, tell? } (아니면 null · 아직 안 받은 장이면 null)
export const mainMeet = (mq, mt) => (mq < mainLimit(mt) ? MAIN_STEPS[mq]?.talk ?? null : null);
// 지금 할 단계가 몬스터를 잡는 단계면 { 몬스터: 마릿수 } (아니면 null · 아직 안 받은 장이면 null)
export const mainHunt = (mq, mt) => (mq < mainLimit(mt) ? MAIN_STEPS[mq]?.hunt ?? null : null);
// 잡은 수 글(Player.mk '짹짹이id:2,구구id:3') ↔ { 몬스터: 수 }. hunt 에 없는 몬스터와 이상한 수는 뺀다
export function huntGot(text, hunt) {
  const got = Object.fromEntries(String(text ?? '').split(',').map((s) => s.split(':')));
  return Object.fromEntries(Object.entries(hunt ?? {}).map(([k, n]) => [k, Math.max(0, Math.min(n, Math.floor(Number(Object.hasOwn(got, k) ? got[k] : 0)) || 0))]));
}
// 2차 전직 '몇 종류를 몇 마리씩'(variety) 단계: 학생 기록 Player.jv ↔ { 숲 몬스터: 수 } (종류마다 per 까지)
export const varietyGot = (text, st) => huntGot(text, Object.fromEntries(st.kinds.map((k) => [k, st.per])));
// 그 단계에 쌓인 양: 많이 잡은 종류부터 n / per 종류만 더한다 (여러 종류를 조금씩 잡아서는 다 차지 않게)
export const varietySum = (got, st) => Object.values(got).sort((a, b) => b - a).slice(0, st.n / st.per).reduce((a, b) => a + b, 0);
export const huntText = (got) => Object.entries(got).filter(([, n]) => n > 0).map(([k, n]) => `${k}:${n}`).join(',');
// 화면이 '여기까지 했다'고 알려도 서버가 넘기는 단계(말 걸기 · 사냥) 앞에서 멈춘다
export const mainStop = (from, to) => { for (let i = from; i < to; i++) if (MAIN_STEPS[i]?.talk || MAIN_STEPS[i]?.hunt) return i; return to; };
// 가져다줄 것 { 물건: 수 } 을 다 들고 있나 (bag: 물건 → 수)
export const holdsAll = (give, bag) => Object.entries(give ?? {}).every(([id, n]) => (bag?.get(id) ?? 0) >= n);
// from 단계부터 to 단계 앞까지 바로 받는 경험치: 받은 장의 마지막 단계 몫은 알릴 때 받는다 (mainEndXp)
export const mainGain = (from, to, mt) => mainXp(from, to) - (mt % 2 && from < to && to === mainLimit(mt) ? mainEndXp(mt >> 1) : 0);
export const mainEndXp = (ch) => MAIN_QUEST[ch].xp.at(-1);
// mt 가 없던 저장: 끝낸 장은 알린 것, 지금 장은 한 단계라도 했으면 받은 것으로
export const mainTalked = (mq) => { const ch = mainChDone(mq); return 2 * ch + (ch < MAIN_QUEST.length && mq > mainFirst(ch) ? 1 : 0); };
// 레벨업 경험치: 기본은 레벨 × 100 (xpBase, 2026-12-05 200 → 100: 학생들이 두 수업에 Lv2~4 에 머물러 전직(Lv10)이 너무 멀었다)
// 깊은 숲·안개 늪 구간 (2026-12-20): Lv20 부터 조금씩 늘어 Lv24 부터는 2배 (XP_DEEP)
//   예전에는 한 레벨이 같은 레벨 몬스터 7~15마리라 한 구역을 다 보기 전에 다음 구역 레벨이 되었다.
//   2027-01-02 숲(Lv20~30)과 늪(Lv30~40)의 레벨대를 나누고 몬스터 경험치를 다시 맞춰, 레벨당 16~21마리 · Lv20→40 사냥 약 380마리 (구역마다 3~4레벨). 몬스터·던전·생활 경험치는 그대로 (일일 퀘스트는 레벨업 경험치의 몫이라 함께 커짐)
export const xpBase = (lv) => lv * 100;
export const XP_DEEP = { from: 20, to: 24, mul: 2 };
const xpMul = (lv) => 1 + (XP_DEEP.mul - 1) * Math.min(1, Math.max(0, (lv - XP_DEEP.from) / (XP_DEEP.to - XP_DEEP.from)));
export const xpNeed = (lv) => Math.round((xpBase(lv) * xpMul(lv)) / 10) * 10; // lv → lv+1 에 필요한 경험치
// lv 가 되는 첫 경험치 (지금까지 모은 경험치 꼴)
export const xpAt = (lv) => { let t = 0; for (let l = 1; l < lv; l++) t += xpNeed(l); return t; };
// 이미 Lv20 을 넘은 학생은 모은 경험치 그대로 새 곡선으로 레벨을 다시 센다 (2026-12-20: 레벨이 내려감. 직업·2차 직업·스킬·메인 퀘스트 진행은 그대로)
// 모은 경험치 → { lv, xp: 이번 레벨에서 모은 만큼, need: 다음 레벨까지 필요한 만큼 }
export function levelOf(total) {
  let lv = 1;
  let xp = total;
  while (xp >= xpNeed(lv)) { xp -= xpNeed(lv); lv++; }
  return { lv, xp, need: xpNeed(lv) };
}
// 쓰러지면 이번 레벨 경험치 칸의 DEATH_XP 만큼 잃는다. 레벨은 떨어지지 않는다 (이번 레벨에서 모은 만큼까지만)
export const DEATH_XP = 0.04; // 2026-12-27: 10% → 4%. 사냥 경험치를 줄이니(grindRate) 같은 10% 가 Lv25 부터 2마리 몫에서 4~6마리 몫이 되었다
export function afterDeath(total) {
  const { xp, need } = levelOf(total);
  return total - Math.min(xp, Math.round(need * DEATH_XP));
}

// 스텟: 레벨에 따라 저절로 오른다. Lv1 은 모두 1.
// 모험가는 레벨마다 힘 +3, 전직하면 처음부터 그 직업이었던 것처럼 다시 짠다(주스텟 +3 · 부스텟 +1 = 4포인트): 전직하면 늘 조금 더 세진다
export const STAT_NAMES = { str: '힘', dex: '민첩', int: '지능', luk: '운' };
export const JOB_LEVEL = 10;
// def: 레벨마다 오르는 방어력 (몸으로 부딪히는 전사가 가장 많이, 멀리서 싸우는 마법사가 가장 적게)
// spread: 피해 흔들림 범위 ±(궁수는 정확해서 고르게, 전사는 묵직하게 꾸준히, 마법사는 마력이 들쭉날쭉, 도적은 급소를 노려 크게 들쭉날쭉)
// res: 레벨마다 오르는 속성 내성 (모든 속성에 같게, 0.005 = 0.5%). 마력을 다루는 마법사가 가장 많이, 몸으로 버티는 전사는 방어력 대신 가장 적게
// eatk: 레벨마다 오르는 속성 공격력 (모든 속성에 같게, 0.005 = +0.5%). 마력을 다루는 마법사가 가장 많이
export const JOBS = {
  '': { name: '모험가', weapon: 'club', def: 1, spread: 0.15, res: 0.002, eatk: 0.003 },
  warrior: { name: '전사', main: 'str', sub: 'dex', weapon: 'woodSword', def: 2, spread: 0.1, res: 0.002, eatk: 0.003 },
  archer: { name: '궁수', main: 'dex', sub: 'luk', weapon: 'bow', def: 0.8, spread: 0.06, res: 0.003, eatk: 0.003 },
  mage: { name: '마법사', main: 'int', sub: 'luk', weapon: 'staff', def: 0.6, spread: 0.2, res: 0.005, eatk: 0.005 },
  healer: { name: '힐러', main: 'int', sub: 'luk', weapon: 'woodCross', def: 1.4, hp: 1.2, spread: 0.1, res: 0.004, eatk: 0.003 }, // 붙어서 내려찍지만 스스로 낫기도 하므로 도적보다 조금 약한 몸
  thief: { name: '도적', main: 'luk', sub: 'dex', weapon: 'dagger', def: 1.6, hp: 1.3, spread: 0.3, res: 0.003, eatk: 0.003 }, // 2026-12-15 def 1.2 → 1.6 · hp 1.3배: 붙어 싸우는데 같은 레벨 몬스터에게 4~5대면 쓰러졌다 → 6대쯤 (전사 9~11대 · 궁수·마법사는 멀리서 3대)
};
// 속성 내성: 그 속성 공격(몬스터 스킬, shared/monskill.js el)을 덜 아프게 받는 비율. 0.2 면 그 속성 피해 −20%
// 노말(보통 공격)에는 레벨·패시브 내성이 붙지 않고 (방어력이 맡는다) 마법탑에서 방어구에 부여한 노말 내성만 든다. 방어력에 더해 곱하고, RESIST_MAX 를 넘지 않는다
// Lv1 은 0, 레벨마다 직업의 res 만큼 모든 속성에 오르고, 배운 패시브의 resist { 속성: 비율 } 을 그 속성에 더한다
export const RESIST_MAX = 0.6;
export const resistOf = (lv, job = '') => (lv - 1) * (JOBS[job] ?? JOBS['']).res;
export const resistCut = (resist, el = 'neutral') => 1 - Math.min(RESIST_MAX, Math.max(0, resist?.[el] ?? 0));
// 속성 공격력: 그 속성으로 몬스터를 칠 때(파이어볼은 불, 전기 손잡이면 무기 공격이 전기) 더 아프게 하는 비율. 0.2 면 그 속성 피해 +20%
// 노말 공격에는 레벨·직업 몫이 붙지 않고 (공격력이 맡는다) 마법탑 속성 강화만 든다. 약점·반감(elemMult)과 따로 곱하고, ELEM_ATK_MAX 를 넘지 않는다
// Lv1 은 0, 레벨마다 직업의 eatk 만큼 모든 속성에 오르고, 배운 패시브의 elemAtk { 속성: 비율 } 을 그 속성에 더한다
export const ELEM_ATK_MAX = 1;
export const elemAtkOf = (lv, job = '') => (lv - 1) * (JOBS[job] ?? JOBS['']).eatk;
export const elemAtkMult = (elemAtk, el = 'neutral') => 1 + Math.min(ELEM_ATK_MAX, Math.max(0, elemAtk?.[el] ?? 0));
// 방어력: Lv1 은 0, 레벨마다 직업의 def 만큼 (전직하면 처음부터 그 직업이었던 것처럼 다시 짠다)
export const defenseOf = (lv, job = '') => Math.round((lv - 1) * (JOBS[job] ?? JOBS['']).def * 10) / 10;
// 방어력 → 받는 피해 배수: 방어력 50이면 절반만 아프다 (몬스터도 같은 식)
export const DEF_HALF = 50;
export const defCut = (def) => DEF_HALF / (DEF_HALF + Math.max(0, def));
// 학생이 몬스터·함정에게 받는 피해 배수: 마을·들판·숲·늪·사막·던전·레이드 어디서나 같다 (2026-12-29, 던전에만 두었던 것을 전체로. client/src/main.js hurtNow)
//   그 레벨 방어구를 다 입은 마법사·궁수도 던전 몬스터 보통 공격 2~4대 · 보스에게 1.4~3대면 쓰러졌다 → 3~6대 · 2.3~5대
//   레벨·직업과도 상관없이 같다 (모험가만 더 줄이던 것은 없앰). 직업마다 다른 것은 방어력과 배운 패시브뿐
export const HURT_ALL = 0.6;
// 피해 흔들림: 맞힐 때마다 피해를 (1 - spread) ~ (1 + spread) 배 사이에서 고르게 굴린다. 사람은 직업의 spread, 몬스터는 DMG_SPREAD
export const DMG_SPREAD = 0.15;
export const dmgRoll = (spread = DMG_SPREAD, rand = Math.random) => 1 - spread + 2 * spread * rand();
export function statsOf(lv, job = '') {
  const s = { str: 1, dex: 1, int: 1, luk: 1 };
  const j = JOBS[job]?.main ? JOBS[job] : null;
  for (let l = 2; l <= lv; l++) {
    if (j) { s[j.main] += 3; s[j.sub] += 1; } else s.str += 3;
  }
  return s;
}
// 싸움 무기: 몽둥이는 누구나, 그 밖의 무기는 전직한 직업의 무기만 (생활 도구는 언제나). 테스트 서버도 같다 (다른 무기 시험은 /knight 같은 전직 명령으로)
export const WEAPONS = ['club', 'woodSword', 'bow', 'staff', 'dagger', 'knightSword', 'twinSword', 'greatSword', 'longBow', 'crossbow', 'flameStaff', 'frostBook', 'stormBand', 'windDagger', 'shuriken', 'woodKnife', 'huntBow', 'woodCross', 'crossStaff', 'woodHarp', 'woodMace'];
export const canWield = (tool, job, j2 = '') => tool === 'club' || !WEAPONS.includes(tool) || JOBS[job]?.weapon === tool || JOB2[j2]?.tool === tool;
// 2차 무기가 빌려 쓰는 1차 무기 동작 (휘두르기·연속 공격·맞는 범위는 그 무기 것 그대로, 세기·내구도만 2차 무기 것)
export const WEAPON_BASE = { knightSword: 'woodSword', longBow: 'bow', flameStaff: 'staff', frostBook: 'staff', stormBand: 'staff', windDagger: 'dagger', huntBow: 'bow', crossStaff: 'woodCross', woodHarp: 'woodCross', woodMace: 'woodCross' }; // 장궁도 활 동작·화살 그대로 (사거리·세기만 JOB2.long) · 나무 스태프도 지팡이 동작·마법 볼 그대로 (파이어볼은 지팡이만: SKILLS.fireball.weapons)
export const swingAs = (tool) => WEAPON_BASE[tool] ?? tool;
// 무기마다 공격력에 쓰는 스텟 (그 밖의 도구는 힘)
// 무기 종류 (이름 없이, 화면의 '공격력 (한손검)'·'한손검을 들고 있을 때' 같은 곳): 1차 무기 · 2차 무기는 JOB2.kind
// 무기 이름은 재료 + 종류 (나무 한손검 · 곰발톱 한손검 · 나무 쌍검): 작업대 이름(shared/shop.js) · 장비 이름표(equipment.js label) · STONE_UP.name
// 도구 종류도 같은 방식: 이름은 나무 도끼 · 돌 도끼 (작업대 이름 · 장비 이름표 · STONE_UP.name)
export const TOOL_KIND = { axe: '도끼', pickaxe: '곡괭이', shovel: '삽', rod: '낚싯대', net: '잠자리채', can: '물뿌리개', slingshot: '새총' };
export const WEAPON_KIND = { club: '몽둥이', woodSword: '한손검', bow: '활', staff: '지팡이', dagger: '단검', woodCross: '십자가' };
export const WEAPON_STAT = { club: 'str', woodSword: 'str', axe: 'str', bow: 'dex', staff: 'int', dagger: 'luk', knightSword: 'str', woodCross: 'int' };
// 무기마다 한 대 피해 배수: 빨리 휘두르는 무기는 낮게, 느린 무기는 높게 (초당 피해를 맞추려고)
// 목표: 근접 직업 모험가의 100~110% · 궁수 80~90%(멀리서 안전) · 마법사 70~80%(멀리서 + 터지면 여럿)
// 무기가 쓰는 공격 스텟: 몽둥이는 누구나 쓰므로 전직했으면 그 직업 주 스텟으로
export const weaponStat = (weapon, job = '') => (weapon === 'club' && JOBS[job]?.main) || WEAPON_STAT[weapon] || 'str';
export const WEAPON_MULT = { club: 1, woodSword: 1, axe: 1, bow: 1.1, staff: 1.45, dagger: 0.6, knightSword: 0.95, woodCross: 0.8 }; // 목검은 조금 빠르고 전사 부스텟 덕에 1로도 모험가보다 약간 셈 · 기사 검은 방패를 든 만큼 조금 약하게
// 명중 (메이플 옛 명중 공식): 내 명중치 ÷ (1.84 × 몬스터 회피치) − 1 = 맞힐 확률 (0~1)
//   명중치 = 10 + 레벨마다 3 + 민첩 0.8 + 운 0.5 (+ 마법사는 지능 0.2, 메이플 마법 명중처럼 · 전사는 힘 0.2, 고레벨 전사만 크게 빗나가지 않게) (+ 장비·패시브 acc). 궁수·도적이 가장 잘 맞힌다
//   회피치 = 그 몬스터의 실제 레벨 모험가 명중치로 '회피 eva' 만큼 빗나가게 맞춘 수 (eva 0 이면 95%, 0.18 이면 77%) · 회피 0 이면 늘 맞힘
//   레벨 차이: 메이플의 0.07 × 레벨 차이 항은 뺐다. 들판·던전은 같은 종류를 레벨만 올려 쓰므로 회피치가 레벨 따라 오르고, 그것만으로 높은 몬스터를 덜 맞힌다
//     (종류마다 고정 + 레벨 차이 항이던 2026-12-16 첫 판은 Lv20 날개콩을 모두 100% 맞히고 24~29% 피했다)
//   맞힐 확률은 가장 낮아도 HIT_MIN (높은 몬스터에게 아예 못 맞히지는 않게)
export const accOf = (lv, s, job = '') => 10 + 3 * (lv - 1) + 0.8 * (s.dex - 1) + 0.5 * (s.luk - 1) + (JOBS[job]?.main === 'int' ? 0.2 * (s.int - 1) : JOBS[job]?.main === 'str' ? 0.2 * (s.str - 1) : 0);
// 높은 레벨일수록 같은 레벨끼리도 어렵게: 몬스터 명중치·회피치를 전직 레벨(Lv10) 뒤로 레벨마다 MON_SHARP(1%)씩 더 키운다 (2026-12-16)
//   Lv10 까지는 그대로 (처음 하는 모험가가 덜 빗나가게) · 궁수·도적은 명중이 높아 같은 레벨이면 100% 그대로 (메이플처럼 명중이 그 직업의 강점)
export const MON_SHARP = 0.01;
const sharp = (lv) => 1 + MON_SHARP * Math.max(0, lv - JOB_LEVEL);
export const monAvoid = (lv, eva) => (eva > 0 ? (accOf(Math.max(1, lv), { dex: 1, luk: 1 }) / (1.84 * (1.95 - eva))) * sharp(lv) : 0);
export const HIT_MIN = 0.1;
// 회피 (명중과 같은 짜임): 몬스터 공격을 피할 확률 = 내 회피치 ÷ (4.5 × 몬스터 명중치), DODGE_MAX 까지
//   회피치 = 5 + 레벨마다 1 + 민첩 0.25 + 운 0.5 (메이플처럼 운이 크다, 도적이 가장 잘 피함) (+ 장비·패시브 avoid)
//   몬스터 명중치 = 그 몬스터의 실제 레벨 모험가가 5% 피하게 (monsterStats acc) · 높은 몬스터일수록 명중치가 높아 덜 피함
//   장비의 회피 확률은 회피치로 옮겼다 (2026-12-16): 회피 1%p ≈ 회피치 20 × (쓰는 레벨 + 4) · 곰발톱 장화 1% → 5 (Lv20) · 장어 가죽 장화 2% → 16 (Lv37)
//   패시브·특성은 회피치에 곱한다 (avoidMul): 고정 숫자면 몬스터 명중치가 레벨 따라 올라 레벨업할수록 덜 피해서
//     그림자 몸놀림 ×2 (도적 같은 레벨 약 12% → 24%) · 닌자 그림자 ×1.2 (합쳐 Lv30 에 약 30%)
export const avoidOf = (lv, s) => 5 + (lv - 1) + 0.25 * (s.dex - 1) + 0.5 * (s.luk - 1);
export const monAcc = (lv) => (avoidOf(Math.max(1, lv), { dex: 1, luk: 1 }) / (4.5 * 0.05)) * sharp(lv); // 레벨마다 더 키움 (MON_SHARP)
export const DODGE_MAX = 0.5; // 닌자 그림자까지 더해도 절반까지
export const dodgeChance = (avoid, acc) => Math.min(DODGE_MAX, avoid / (4.5 * acc));
export const hitChance = (acc, avoid) => (avoid > 0 ? Math.min(1, Math.max(HIT_MIN, acc / (1.84 * avoid) - 1)) : 1);
// 능력치: 스텟 → 실제로 쓰는 값. Lv1(모두 1)이면 지금까지 쓰던 기본값 그대로. 몬스터와 싸울 때만 쓰고, 학생끼리는 기본값
// lv·job: 방어력 계산용 (없으면 Lv1 모험가) · sk: 배운 스킬 id 목록 (패시브 효과용)
export function abilitiesOf(s, lv = 1, job = '', sk = [], j2 = '', arm = null) { // j2: 2차 직업 (화염술사 패시브처럼 속성 공격력을 더함) · arm: 입은 방어구 효과 (shared/armor.js armorBonus)
  const b = (k) => s[k] - 1;
  const attack = {};
  // 스텟 1당 +6%: 몬스터 체력(+16%)·방어력(+0.6)이 오르는 만큼 따라가서, 몇 레벨이든 같은 레벨 몬스터는 거의 같은 타수로 잡힌다
  for (const k in STAT_NAMES) attack[k] = 10 * (1 + 0.06 * b(k));
  const pas = passivesOf(job, sk, j2, lv);
  const mul = (k) => pas.reduce((a, p) => a * (p[k] ?? 1), 1); // 배운 패시브 효과를 모두 곱함
  const add = (k) => pas.reduce((a, p) => a + (p[k] ?? 0), 0); // 배운 패시브 효과를 모두 더함
  return {
    passives: pas, // 배운 패시브 스킬들 (Lv 차례, 없으면 빈 목록)
    hurt: mul('hurt'), // 몬스터에게 받는 피해 배수: 배운 패시브 몫 (방어력·HURT_ALL 에 더해 곱함)
    dmg: mul('dmg'), // 몬스터에게 주는 피해 배수
    move: mul('move') * (arm?.move ?? 1), // 걷고 달리는 빠르기 배수 (경주장·대결장에서는 쓰지 않음) · 방어구 신발
    avoid: (avoidOf(lv, s) + add('avoid') + (arm?.avoid ?? 0)) * mul('avoidMul'), // 회피치 (dodgeChance) · 방어구 avoid 는 더하기 · 패시브 avoidMul 은 곱하기
    acc: accOf(lv, s, job) + add('acc') + (arm?.acc ?? 0), // 명중치 (hitChance) · 패시브 acc · 방어구 acc 는 명중치 더하기
    def: Math.round((defenseOf(lv, job) * (JOB2[j2]?.def ?? 1) + (arm?.def ?? 0) + s.str * add('strDef')) * 10) / 10, // 레벨 방어력 + 방어구 + 강철 갑옷(힘에 비례)
    // 속성마다 공격력: 레벨·직업 몫 (노말은 없음) + 패시브 몫, ELEM_ATK_MAX 한도
    elemAtk: Object.fromEntries(Object.keys(ELEMENTS)
      .map((e) => [e, Math.min(ELEM_ATK_MAX, Math.round(((e === 'neutral' ? 0 : elemAtkOf(lv, job)) + pas.reduce((a, p) => a + (p.elemAtk?.[e] ?? 0), 0) + (JOB2[j2]?.elemAtk?.[e] ?? 0) + (arm?.elemAtk?.[e] ?? 0)) * 1000) / 1000)])), // 칭호 속성 공격력도 (shared/title.js)
    // 속성마다 내성: 레벨·직업 몫 (노말은 없음) + 패시브 몫, RESIST_MAX 한도
    resist: Object.fromEntries(Object.keys(ELEMENTS)
      .map((e) => [e, Math.min(RESIST_MAX, Math.round(((e === 'neutral' ? 0 : resistOf(lv, job)) + pas.reduce((a, p) => a + (p.resist?.[e] ?? 0), 0) + (arm?.resist?.[e] ?? 0)) * 1000) / 1000)])), // 방어구 내성도 더함
    spread: (JOBS[job] ?? JOBS['']).spread, // 피해 흔들림 범위 (dmgRoll)
    hpMax: Math.round((100 + 3 * b('str') + b('dex') + b('int') + b('luk')) * mul('hp') * ((JOBS[job] ?? JOBS['']).hp ?? 1) * (JOB2[j2]?.hp ?? 1)) + (arm?.hp ?? 0) + Math.round(s.str * add('strHp')), // 강철 갑옷(힘에 비례)은 배수를 다 곱한 뒤에 더한다 · // 직업 체력 배수 (도적 hp) // 전사 패시브(거인의 심장)면 더 많이 · 방어구 몸은 더하기
    mpMax: Math.round((100 + 3 * b('int') + b('str') + b('dex') + b('luk')) * mul('mp')) + (arm?.mp ?? 0), // 칭호 최대 마나는 더하기 // 마법사 패시브(마나의 샘)면 더 많이
    hpRegen: 2 * Math.min(2, 1 + 0.02 * b('str')),
    mpRegen: 3 * Math.min(2, 1 + 0.02 * b('int')),
    attack, // 스텟 → 공격력 (그 스텟을 쓰는 무기로 칠 때)
    crit: Math.min(0.3, 0.1 + 0.005 * b('luk') + 0.002 * b('dex')) + add('crit') + (arm?.crit ?? 0), // 칭호 치명타도 한도 위로 // 패시브(매의 눈)는 30% 한도 위로 더한다
    critMult: Math.min(2, 1.5 + 0.01 * b('luk')) + add('critDmg'), // 패시브(급소 저격)는 2배 한도 위로 더한다
    miss: Math.max(0.01, 0.05 - 0.001 * b('dex')),
    dodgeCool: 0.3 * Math.max(0.5, 1 - 0.01 * b('luk') - 0.005 * b('dex')),
  };
}
// ── 몬스터 능력치 ── (종류마다 생김새·성격에 맞춰)
// lv: 레벨 (나보다 높으면 내 공격이 레벨 차이 1마다 2%씩 더 빗나감, 쓰러뜨리면 경험치도 레벨만큼 더)
// hp: 체력 · atk: 한 대 피해 · def: 방어력 (사람과 같은 식, defCut) · eva: 내 공격을 피하는 확률 (내 빗나감에 더함)
// crit: 치명타 확률 (치명타 피해는 1.5배) · xp: 쓰러뜨리면 얻는 경험치
// 여럿이 함께하는 게임이라 일반 몬스터도 단단하게: 같은 레벨은 혼자 잡을 만하고, 레벨이 높은 몬스터는 혼자면 쓰러지기 쉬워 둘·셋이 함께 잡는 게 좋다
export const MON_CRIT_MULT = 1.5;
// ── 속성 ── 공격과 몬스터에 붙는다. 따로 정하지 않은 공격·몬스터는 노말 속성(neutral)
// ELEM_BEATS: 앞 속성으로 때리면 뒤 속성에게 2배 (몬스터의 약점) · ELEM_DULL: 앞 속성으로 때리면 뒤 속성에게 반만. 거꾸로 짝이 아니라 따로 정한다 (docs/속성_상성.md)
// 몬스터는 속성이 둘일 수 있다 (MONSTERS el · el2): 두 배수를 곱해 4배 · 2배 · 1배 · 반 · 반의 반이 된다. 몬스터와 싸울 때만, 학생끼리는 그대로
export const ELEMENTS = {
  // color: 피해 숫자 색 · deep: 치명타일 때 더 진한 색 · tone: 꼬리표·무기에 칠하는 색 (없으면 color · 노말은 피해 숫자가 하얀색이라 따로)
  neutral: { name: '노말', icon: '⚪', color: '#ffffff', deep: '#ffe14d', tone: '#cdb9ad' },
  fire: { name: '불', icon: '🔥', color: '#ff9a52', deep: '#e8480c' },
  water: { name: '물', icon: '💧', color: '#6cc4ff', deep: '#1f78e0' },
  grass: { name: '풀', icon: '🌿', color: '#8ee07a', deep: '#2f9e2f' },
  ground: { name: '땅', icon: '🪨', color: '#d9b27a', deep: '#a0642a' },
  electric: { name: '전기', icon: '⚡', color: '#fff27a', deep: '#f2b600' },
  ice: { name: '얼음', icon: '❄️', color: '#bff0ff', deep: '#3fb8e0' },
  dragon: { name: '용', icon: '🐉', color: '#c79bff', deep: '#7a3fe0' },
  dark: { name: '어둠', icon: '🌑', color: '#f08fb4', deep: '#b01c56' },
  light: { name: '빛', icon: '🌞', color: '#ffd592', deep: '#f0901c' }, // 새 속성은 맨 뒤에 (monHit 이 차례 번호로 보낸다)
};
export const ELEM_BEATS = {
  fire: ['grass', 'ice', 'dark'],
  water: ['fire', 'ground', 'light'],
  grass: ['water', 'ground', 'electric'],
  ground: ['fire', 'electric', 'ice'],
  electric: ['water', 'ice', 'dragon'],
  ice: ['ground', 'dragon', 'light'],
  dragon: ['fire', 'water', 'dark'],
  dark: ['grass', 'light', 'neutral'],
  light: ['electric', 'dragon', 'dark'],
};
export const ELEM_DULL = {
  fire: ['water', 'dragon'],
  water: ['grass', 'ice'],
  grass: ['fire', 'dark'],
  ground: ['ground', 'dragon'],
  electric: ['grass', 'ground'],
  ice: ['water', 'ice'],
  dragon: ['electric', 'light'],
  dark: ['electric', 'dark'],
  light: ['fire', 'light'],
};
export const ELEM_STRONG = 2; // 약점을 찔렀을 때
export const ELEM_RESIST = 0.5; // 상대가 강할 때
export function elemMult(atk = 'neutral', def = 'neutral', def2 = null) {
  const one = (d) => (ELEM_BEATS[atk]?.includes(d) ? ELEM_STRONG : ELEM_DULL[atk]?.includes(d) ? ELEM_RESIST : 1);
  return one(def) * (def2 ? one(def2) : 1);
}
// el: 몬스터 속성 (생김새에 맞춰) · el2: 둘째 속성 (없으면 이중 속성이 아님). 마법사 2차 직업은 속성을 못 바꾸므로 불·얼음·전기가 반의 반이 되는 짝은 쓰지 않는다 (world.check.js)
// FOREST_GROW · SWAMP_GROW: 깊은 숲(Lv20~30)·안개 늪(Lv30~40) 몬스터의 성장 비율 (MONSTERS 의 grow). 기본 레벨 값이 이미 커서 MON_GROW 그대로면 몇 레벨만 올라도 학생 공격력보다 훨씬 빨리 단단해진다
//   두 곳을 레벨로 이어 붙이면서(2027-01-02) Lv20 → Lv40 이 한 줄로 이어지게 맞췄다: 체력 430 → 790 · 공격 95 → 270 · 경험치 165 → 480 쯤 (종류마다 조금씩 다름). 레벨당 17~18마리
//   던전처럼 기본 레벨보다 낮게 나올 때도 이 비율로 약해진다
export const FOREST_GROW = { hp: 0.035, atk: 0.055, def: 0.35, xp: 0.07 };
export const SWAMP_GROW = { hp: 0.028, atk: 0.055, def: 0.35, xp: 0.045 };
// 던전 보스: 난이도마다 레벨이 3~4씩 오른다 (엄마곰 Lv25 → 35 · 왕악어 Lv35 → 45)
export const BEAR_GROW = { hp: 0.11, atk: 0.085, def: 0.4, xp: 0.16 };
export const CROC_GROW = { hp: 0.063, atk: 0.052, def: 0.4, xp: 0.07 };
// DESERT_GROW: 사막(Lv40~50) 몬스터. 학생 공격력·체력은 이 구간에 레벨마다 2~3%만 오르므로 공격력도 13% 대신 3%씩 (docs/사막_몬스터_설계.md 1장)
export const DESERT_GROW = { hp: 0.04, atk: 0.03, def: 0.3, xp: 0.05 };
// MOUNT_GROW: 설산(Lv50~60) 몬스터. 학생 공격력·체력이 이 구간에 레벨마다 1.6%쯤만 오르므로 공격력은 2.3%씩 (docs/설산_사냥터_설계.md 3장)
export const MOUNT_GROW = { hp: 0.04, atk: 0.023, def: 0.3, xp: 0.05 };
export const DESERT_BOSS_GROW = { hp: 0.1, atk: 0.06, def: 0.4, xp: 0.12 }; // 사막 던전 보스 (난이도마다 레벨이 2씩 오르므로 필드보스보다 가파르게)
export const MONSTERS = {
  nalgae: { name: '날개콩', lv: 1, hp: 90, atk: 19, def: 0, eva: 0.08, crit: 0.05, xp: 20, el: 'grass' }, // 작고 말랑한 콩: 파닥여서 조금 잘 피함
  gugu: { name: '구구', lv: 1, hp: 72, atk: 17, def: 0, eva: 0.12, crit: 0.05, xp: 18, el: 'neutral' }, // 비둘기: 약하지만 푸드덕 잘 피함
  jjaek: { name: '짹짹이', lv: 1, hp: 50, atk: 14, def: 0, eva: 0.18, crit: 0.04, xp: 14, el: 'neutral' }, // 참새: 가장 하찮은 쪼렙, 작고 약하지만 콩콩 잘 피함
  mongdang: { name: '몽당연필', lv: 2, hp: 100, atk: 29, def: 2, eva: 0.03, crit: 0.12, xp: 25, el: 'grass' }, // 뾰족한 심: 아프게 찌르고 치명타가 잦음
  ttok: { name: '똑딱이', lv: 2, hp: 90, atk: 26, def: 1, eva: 0.06, crit: 0.12, xp: 25, el: 'electric' }, // 똑딱볼펜: 가늘어서 약하지만 볼펜심으로 콕 찌름
  kkreyong: { name: '끄레용', lv: 2, hp: 130, atk: 24, def: 6, eva: 0.02, crit: 0.05, xp: 32, el: 'water' }, // 크레파스: 종이옷 덕에 단단, 느릿느릿
  banjjok: { name: '반쪽이', lv: 3, hp: 165, atk: 29, def: 10, eva: 0, crit: 0.05, xp: 40, el: 'ground' }, // 납작한 몸통: 맷집이 가장 좋지만 피하지는 못함
  kkakkak: { name: '깍깍이', lv: 3, hp: 110, atk: 32, def: 2, eva: 0.12, crit: 0.1, xp: 33, el: 'neutral' }, // 까치 깡패: 부리가 매섭고 날쌤
  chul: { name: '철필통대장', lv: 15, hp: 990, atk: 64, def: 10, eva: 0, crit: 0.1, xp: 540, el: 'ground', el2: 'neutral' }, // 2026-12-31 체력 900 → 990 · 공격 60 → 64 · 경험치 450 → 540 (필드보스 모두: 같은 레벨 일반 몬스터보다 아프게 · 체력을 늘린 만큼 경험치는 더 후하게) // 2026-12-13 체력 520 → 900 · 경험치 300 → 450: 메인 퀘스트 8장 '들판의 왕'인데 Lv20 학생 혼자 21대면 쓰러져, 숲 필드보스(같은 레벨 학생 혼자 45~57대)에 가깝게 (같은 레벨 던전 보스 애기곰보다는 무르게) // 필드보스 (들판 북서쪽 끝 FIELD_BOSS 자리에 Lv20 으로): 크고 단단, 피하지는 못함
  aegom: { name: '애기곰', lv: 10, hp: 900, atk: 52, def: 6, eva: 0.03, crit: 0.1, xp: 220, el: 'neutral', elecRes: 0.6 }, // 들판 던전 '애기곰의 숲길' 보스 (난이도마다 Lv10·15·20·25): 철필통대장보다 체력이 훨씬 많음
  haak: { name: '하악냥', lv: 4, hp: 125, atk: 36, def: 3, eva: 0.15, crit: 0.15, xp: 40, el: 'fire' }, // 고양이: 가장 날쌔고 할퀴기가 매서움
  // 깊은 숲 (Lv20~30, shared/forest.js FOREST_MOBS): 기본 레벨이 높아 들판 몬스터를 같은 레벨로 올린 것과 비슷한 세기
  dotori: { name: '도토리 다람쥐', lv: 20, hp: 360, atk: 95, def: 9, eva: 0.15, crit: 0.1, xp: 150, el: 'grass', grow: FOREST_GROW }, // 숲 어귀: 작고 날쌤, 도토리를 던짐
  gosum: { name: '가시 고슴도치', lv: 21, hp: 500, atk: 95, def: 17, eva: 0.02, crit: 0.05, xp: 185, el: 'ground', grow: FOREST_GROW }, // 숲 어귀: 단단하고 몸을 말면 더 단단
  beoseot: { name: '버섯 지우개', lv: 22, hp: 480, atk: 110, def: 12, eva: 0.05, crit: 0.08, xp: 210, el: 'grass', grow: FOREST_GROW }, // 숲 어귀: 통통 튀며 포자를 뿌림
  ikki: { name: '이끼 나무자', lv: 23, hp: 550, atk: 115, def: 17, eva: 0.03, crit: 0.1, xp: 210, el: 'grass', grow: FOREST_GROW }, // 이끼 골짜기: 이끼 낀 나무 자, 몸째 휘둘러 내리침
  gaeguri: { name: '개굴이', lv: 24, hp: 500, atk: 120, def: 13, eva: 0.12, crit: 0.08, xp: 230, el: 'water', grow: FOREST_GROW }, // 이끼 골짜기: 개구리, 폴짝 뛰어 덮침
  bueong: { name: '부엉이', lv: 25, hp: 490, atk: 130, def: 11, eva: 0.15, crit: 0.15, xp: 250, el: 'neutral', el2: 'dark', grow: FOREST_GROW }, // 이끼 골짜기: 퍼덕 날아올라 내리꽂기, 치명타가 잦음
  bandi: { name: '반딧불이', lv: 27, hp: 500, atk: 140, def: 12, eva: 0.18, crit: 0.1, xp: 270, el: 'electric', el2: 'light', grow: FOREST_GROW }, // 반딧불 숲속: 가장 잘 피함, 찌릿
  saseum: { name: '큰 사슴벌레', lv: 28, hp: 740, atk: 145, def: 22, eva: 0, crit: 0.08, xp: 315, el: 'neutral', el2: 'dark', elecRes: 0.6, grow: FOREST_GROW }, // 반딧불 숲속: 가장 단단함, 집게로 집어 던짐
  neukdae: { name: '숲 늑대', lv: 29, hp: 640, atk: 165, def: 16, eva: 0.1, crit: 0.15, xp: 320, el: 'neutral', grow: FOREST_GROW }, // 반딧불 숲속: 둘이 함께 다님, 가장 아프게 물음
  // 필드보스 (숲 FOREST_BOSSES · 늪 SWAMP_BOSSES · 사막 DESERT_BOSSES): 여럿이 함께 잡는 세기. 같은 레벨 일반 몬스터보다 체력 4.6~6.6배 · 보통 공격 1.1배 · 경험치 7.5~9배 (2026-12-31: 체력 약 1.3배 · 공격 약 1.3배 · 경험치 약 2배로 올림. 체력 한 칸에 일반 몬스터의 1.4~1.6배 경험치)
  // 안개 늪 (Lv30~40, shared/swamp.js SWAMP_MOBS): 깊은 숲에 이어지는 세기, 물이 많아 전기 공격이 유리
  somgeum: { name: '소금쟁이', lv: 30, hp: 540, atk: 165, def: 13, eva: 0.15, crit: 0.1, xp: 310, el: 'water', el2: 'light', grow: SWAMP_GROW }, // 갈대 어귀: 물 위를 쭉 미끄러짐, 가장 날쌤
  ureong: { name: '우렁이', lv: 31, hp: 720, atk: 165, def: 22, eva: 0.02, crit: 0.05, xp: 355, el: 'ground', grow: SWAMP_GROW }, // 갈대 어귀: 단단하고 껍데기에 쏙 숨음
  akeo: { name: '왕악어', lv: 35, hp: 6000, atk: 260, def: 24, eva: 0.03, crit: 0.12, xp: 2300, el: 'dragon', grow: CROC_GROW }, // 안개 늪 던전 '왕악어의 연꽃 늪' 보스 (난이도마다 Lv35·38·41·45): 연꽃 왕관을 쓴 악어, 데굴데굴 굴러 돌진. 매우 어려움은 모래시계 굴 쉬움(개미귀신 Lv45)과 비슷한 세기
  dukkeobi: { name: '왕두꺼비', lv: 35, hp: 4300, atk: 240, def: 23, eva: 0, crit: 0.1, xp: 3400, el: 'ground' }, // 버들 웅덩이 남쪽 연잎 못의 필드보스 (shared/swamp.js SWAMP_TOAD): 숲 늑대 우두머리보다 조금 세다, 혀로 끌어당기고 귀샘 독으로 중독 (풀에 약함)
  manyeon: { name: '늪지기 만년필', lv: 40, hp: 5000, atk: 300, def: 24, eva: 0.05, crit: 0.15, xp: 4000, el: 'water', el2: 'dark' }, // 안개 늪 서쪽 끝 잉크 웅덩이의 필드보스 (shared/swamp.js SWAMP_BOSS): 늪에서 가장 센 필드보스, 전기에 약함
  gamul: { name: '가물치', lv: 33, hp: 720, atk: 185, def: 20, eva: 0.03, crit: 0.1, xp: 365, el: 'water', el2: 'dark', grow: SWAMP_GROW }, // 버들 웅덩이: 진흙 속에 숨었다가 튀어 올라 덮침
  waegari: { name: '왜가리', lv: 34, hp: 670, atk: 200, def: 16, eva: 0.12, crit: 0.15, xp: 385, el: 'neutral', grow: SWAMP_GROW }, // 버들 웅덩이: 긴 부리로 멀리 콕, 치명타가 잦음
  meok: { name: '먹물 벼루', lv: 35, hp: 650, atk: 215, def: 13, eva: 0.08, crit: 0.08, xp: 405, el: 'water', el2: 'dark', grow: SWAMP_GROW }, // 버들 웅덩이: 벼루(학용품)에서 먹물을 쏨
  jangeo: { name: '찌릿 장어', lv: 37, hp: 640, atk: 230, def: 14, eva: 0.18, crit: 0.1, xp: 420, el: 'electric', grow: SWAMP_GROW }, // 안개 수렁: 가장 잘 피함, 찌릿
  geobuk: { name: '바위 거북', lv: 38, hp: 930, atk: 240, def: 26, eva: 0, crit: 0.08, xp: 465, el: 'ground', grow: SWAMP_GROW }, // 안개 수렁: 가장 단단함, 바위인 척하다 기습
  geomi: { name: '테이프 거미', lv: 39, hp: 800, atk: 275, def: 19, eva: 0.1, crit: 0.15, xp: 480, el: 'neutral', grow: SWAMP_GROW }, // 안개 수렁: 투명 테이프(학용품) 거미, 둘이 함께 다님
  mulpul: { name: '물풀이', lv: 32, hp: 670, atk: 185, def: 15, eva: 0.05, crit: 0.08, xp: 370, el: 'grass', grow: SWAMP_GROW }, // 갈대 어귀: 물풀 통이자 물풀, 끈적 풀을 찍 쏨
  // 모래바람 사막 (Lv40~50, shared/desert.js DESERT_MOBS · docs/사막_몬스터_설계.md 1장)
  yeou: { name: '사막여우', lv: 40, hp: 720, atk: 275, def: 16, eva: 0.15, crit: 0.1, xp: 480, el: 'neutral', grow: DESERT_GROW }, // 모래 언덕 어귀: 귀가 몸만 함, 모래를 뿌려 눈을 가림
  jeongal: { name: '컴퍼스 전갈', lv: 41, hp: 1020, atk: 265, def: 28, eva: 0.02, crit: 0.1, xp: 520, el: 'ground', el2: 'dark', grow: DESERT_GROW }, // 어귀: 가장 단단함, 꼬리 컴퍼스(학용품)로 동그라미를 그음
  seonin: { name: '선인장 연필꽂이', lv: 42, hp: 900, atk: 285, def: 20, eva: 0, crit: 0.08, xp: 520, el: 'grass', grow: DESERT_GROW }, // 어귀: 색연필 가시(학용품)를 세 갈래로 쏨
  ttat: { name: '스포이트 땃쥐', lv: 43, hp: 790, atk: 305, def: 16, eva: 0.18, crit: 0.1, xp: 560, el: 'water', grow: DESERT_GROW }, // 어귀 끝: 코가 스포이트(과학실), 가장 잘 피하고 물방울을 똑똑똑
  domabaem: { name: '색종이 도마뱀', lv: 44, hp: 850, atk: 315, def: 18, eva: 0.12, crit: 0.1, xp: 590, el: 'fire', el2: 'dragon', grow: DESERT_GROW }, // 골짜기: 목도리가 색종이(학용품), 활짝 펴고 불꽃을 뿜음
  sapo: { name: '사포 가오리', lv: 45, hp: 980, atk: 320, def: 22, eva: 0.08, crit: 0.08, xp: 620, el: 'electric', grow: DESERT_GROW }, // 골짜기: 등이 사포(학용품), 모래에 숨었다가 스쳐 지나가며 감전
  doksuri: { name: '빙빙 독수리', lv: 46, hp: 900, atk: 340, def: 18, eva: 0.15, crit: 0.15, xp: 630, el: 'neutral', grow: DESERT_GROW }, // 골짜기: 하늘에서 그림자를 드리우다 내리꽂음
  sanyang: { name: '각도기 산양', lv: 47, hp: 1280, atk: 335, def: 30, eva: 0.03, crit: 0.1, xp: 710, el: 'neutral', elecRes: 0.6, grow: DESERT_GROW }, // 골짜기 끝: 뿔이 각도기(학용품), 바닥에 뜬 각도만큼 들이받음
  kobeura: { name: '돋보기 코브라', lv: 47, hp: 980, atk: 360, def: 20, eva: 0.08, crit: 0.12, xp: 690, el: 'fire', grow: DESERT_GROW }, // 유적: 펼친 목덜미가 돋보기(과학실), 햇빛을 모아 빛점으로 쏨
  soettong: { name: '지우개 쇠똥구리', lv: 48, hp: 1320, atk: 350, def: 32, eva: 0, crit: 0.08, xp: 740, el: 'ground', el2: 'light', grow: DESERT_GROW }, // 유적: 지우개 가루(학용품)를 뭉친 큰 공을 굴림, 가장 단단함
  jakal: { name: '석상 자칼', lv: 49, hp: 1120, atk: 385, def: 24, eva: 0.1, crit: 0.15, xp: 750, el: 'neutral', el2: 'dark', grow: DESERT_GROW }, // 유적: 석상인 척하다 둘이 함께 깨어남
  mira: { name: '두루마리 미라냥', lv: 50, hp: 1260, atk: 380, def: 24, eva: 0.05, crit: 0.08, xp: 790, el: 'neutral', el2: 'dark', grow: DESERT_GROW }, // 유적 끝: 두루마리 휴지로 감은 고양이, 펼쳤다 되감음
  // 눈꽃 설산 (Lv50~60, shared/mountain.js MOUNT_MOBS · docs/설산_사냥터_설계.md 3장)
  tokki: { name: '수정테이프 눈토끼', lv: 50, hp: 890, atk: 370, def: 18, eva: 0.18, crit: 0.1, xp: 800, el: 'neutral', grow: MOUNT_GROW }, // 자작나무 눈밭: 꼬리가 수정테이프 바퀴, 깡충 뛰며 하얀 줄을 그음
  bunpil: { name: '분필 딱따구리', lv: 51, hp: 960, atk: 385, def: 20, eva: 0.12, crit: 0.12, xp: 840, el: 'ground', grow: MOUNT_GROW }, // 눈밭: 볏과 부리가 분필(학용품), 분필 가루로 눈을 가림
  alpaka: { name: '털실 알파카', lv: 52, hp: 1280, atk: 380, def: 30, eva: 0.02, crit: 0.08, xp: 930, el: 'grass', grow: MOUNT_GROW }, // 눈밭: 몸이 털실 뭉치, 가장 단단함, 털실을 퉤
  // 설산 거울 얼음 호수 (docs/설산_사냥터_설계.md 3장)
  penggwin: { name: '실내화 펭귄', lv: 54, hp: 920, atk: 405, def: 20, eva: 0.08, crit: 0.08, xp: 920, el: 'water', grow: MOUNT_GROW }, // 흰 실내화를 신고 셋씩 다님, 배로 미끄러져 들이받음 (얼음 위에서는 더 멀리)
  bada: { name: '말굽자석 바다코끼리', lv: 55, hp: 1350, atk: 415, def: 34, eva: 0, crit: 0.08, xp: 1040, el: 'electric', grow: MOUNT_GROW }, // 엄니가 빨강·파랑 말굽자석, 끌어당긴 뒤 쿵
  wonsung: { name: '알코올램프 원숭이', lv: 56, hp: 1090, atk: 440, def: 22, eva: 0.12, crit: 0.1, xp: 1000, el: 'fire', grow: MOUNT_GROW }, // 머리 위에 알코올램프 불꽃, 바가지로 뜨거운 물을 끼얹음
  yakeu: { name: '대걸레 야크', lv: 57, hp: 1430, atk: 435, def: 36, eva: 0, crit: 0.08, xp: 1130, el: 'ground', grow: MOUNT_GROW }, // 긴 털이 대걸레 가닥, 쓱싹 밀고 간 자리가 얼어 미끄럽다 (눈보라 봉우리)
  pyobeom: { name: '형광펜 눈표범', lv: 58, hp: 1180, atk: 470, def: 24, eva: 0.15, crit: 0.18, xp: 1100, el: 'neutral', grow: MOUNT_GROW }, // 점무늬가 형광펜 자국, 한 번 꺾인 줄을 긋고 따라 덮침
  agiyong: { name: '종이접기 새끼용', lv: 59, hp: 1250, atk: 465, def: 26, eva: 0.08, crit: 0.1, xp: 1160, el: 'dragon', grow: MOUNT_GROW }, // 흰 종이로 접은 용, 날개를 접으면 날아들고 펴면 찬 숨
  seorin: { name: '눈덩이 설인', lv: 60, hp: 1440, atk: 475, def: 30, eva: 0.03, crit: 0.1, xp: 1270, el: 'ice', grow: MOUNT_GROW }, // 둥글둥글한 흰 털, 큰 눈덩이가 떨어지고 작은 것 넷이 십자로 튐
  durumi: { name: '트라이앵글 두루미', lv: 57, hp: 1140, atk: 445, def: 20, eva: 0.1, crit: 0.15, xp: 1050, el: 'ice', grow: MOUNT_GROW }, // 목에 건 트라이앵글을 챙— 치면 고리 둘이 차례로 울림
  dambi: { name: '온도계 담비', lv: 53, hp: 990, atk: 410, def: 20, eva: 0.15, crit: 0.1, xp: 900, el: 'ice', grow: MOUNT_GROW }, // 눈밭 끝: 등에 온도계(과학실), 눈금이 뚝 떨어지면 둘레가 얼어붙음
  maemeo: { name: '눈꽃 매머드', lv: 60, hp: 10500, atk: 530, def: 34, eva: 0, crit: 0.12, xp: 12000, el: 'ice' }, // 설산 꼭대기 눈밭 필드보스 (shared/mountain.js MOUNT_MAMMOTH): 엄니 사이에 큰 눈 결정, 빈 가지를 마주 보는 가지와 같은 모양으로 채운다
  ilgak: { name: '압정 일각고래', lv: 56, hp: 9400, atk: 480, def: 28, eva: 0, crit: 0.12, xp: 9600, el: 'water' }, // 설산 얼음 호수 필드보스 (shared/mountain.js MOUNT_WHALE): 뿔이 커다란 압정, 얼음 밑으로 숨어 솟구치는 보스
  silo: { name: '실로폰 큰사슴', lv: 52, hp: 8400, atk: 440, def: 28, eva: 0, crit: 0.1, xp: 8000, el: 'grass' }, // 설산 자작나무 빈터 필드보스 (shared/mountain.js MOUNT_ELK): 뿔에 고드름 건반 다섯, 울린 차례를 따라 밟는 보스
  sorage: { name: '나침반 소라게', lv: 42, hp: 5500, atk: 310, def: 26, eva: 0, crit: 0.1, xp: 4500, el: 'water', el2: 'ground' }, // 어귀 필드보스 (shared/desert.js DESERT_CRAB): 묻힌 배에서 주운 나침반 껍데기, 방향을 읽는 기믹
  julja: { name: '줄자 모래지렁이', lv: 45, hp: 6400, atk: 345, def: 24, eva: 0.03, crit: 0.12, xp: 5500, el: 'dragon', elecRes: 0.6 }, // 골짜기 필드보스 (shared/desert.js DESERT_WORM): 몸이 줄자, 길이를 읽는 보스
  sphinx: { name: '수수께끼 스핑크스', lv: 50, hp: 8000, atk: 415, def: 30, eva: 0, crit: 0.12, xp: 7200, el: 'neutral', el2: 'light' }, // 유적 필드보스 (shared/desert.js DESERT_SPHINX): 수수께끼(shared/riddles.js)를 내는 돌 고양이
  gaemi: { name: '모래시계 개미귀신', lv: 45, hp: 9600, atk: 400, def: 26, eva: 0, crit: 0.1, xp: 3600, el: 'ground', el2: 'neutral', grow: DESERT_BOSS_GROW }, // 모래시계 굴 보스 (shared/dungeon.js DUNGEONS[3]): 개미지옥 한가운데에 묻혀 모래를 안팎으로 흘림
  yeonyong: { name: '연 꼬리 용', lv: 59, hp: 14000, atk: 560, def: 30, eva: 0.03, crit: 0.12, xp: 5800, el: 'dragon', grow: DESERT_BOSS_GROW }, // 바람 끝 둥지 보스 (shared/dungeon.js DUNGEONS[6]): 방패연 얼굴에 긴 종이 꼬리, 줄이 끊어져 꼭대기까지 떠밀려 온 연
  oncheon: { name: '온천지기 원숭이', lv: 55, hp: 12500, atk: 500, def: 28, eva: 0, crit: 0.1, xp: 4800, el: 'fire', grow: DESERT_BOSS_GROW }, // 김 서린 온천 굴 보스 (shared/dungeon.js DUNGEONS[5]): 탕 한가운데 앉아 온도를 지키는 원숭이
  parao: { name: '파라오 고양이', lv: 49, hp: 11000, atk: 460, def: 26, eva: 0.03, crit: 0.12, xp: 4600, el: 'fire', grow: DESERT_BOSS_GROW }, // 모래 피라미드 보스 (shared/dungeon.js DUNGEONS[4]): 손님을 시험하는 고양이 왕. 한낮의 해를 부름
  mulgam: { name: '물감통 대장', lv: 25, hp: 2700, atk: 150, def: 18, eva: 0, crit: 0.1, xp: 1900, el: 'water' }, // 이끼 골짜기 끝 웅덩이: 물감을 뿌려 느리게 하고 웅덩이를 남김 (전기에 약함)
  udu: { name: '늑대 우두머리', lv: 30, hp: 3600, atk: 190, def: 22, eva: 0.05, crit: 0.15, xp: 2800, el: 'neutral', el2: 'dark' }, // 가장 깊은 공터: 숲에서 가장 센 필드보스, 일직선으로 달려들어 물고 늑대를 부름
  daram: { name: '대왕 다람쥐', lv: 25, hp: 3300, atk: 135, def: 16, eva: 0.05, crit: 0.12, xp: 950, el: 'grass', el2: 'neutral' }, // 옛 깊은 숲 던전 '도토리 굴' 보스 (던전은 없앰 · 몸·싸움 코드와 황금 도토리 부산물 이름표로 남김): 볼이 빵빵한 큰 다람쥐, 도토리 더미에 숨는다
  eomgom: { name: '엄마곰', lv: 25, hp: 3300, atk: 145, def: 18, eva: 0.02, crit: 0.1, xp: 1100, el: 'neutral', elecRes: 0.6, grow: BEAR_GROW }, // 깊은 숲 던전 '엄마곰의 굴' 보스 (난이도마다 Lv25·28·31·35): 애기곰보다 크고 느리지만 한 대가 아픔
};
// 레벨이 다른 몬스터: 위 값은 그 종류의 기본 레벨(lv) 값이고, 레벨이 그보다 1 높을 때마다
//   체력 +16% · 공격력 +13% · 방어력 +0.6 · 경험치 +20% (기본 값에 더해 감, 회피·치명타는 그대로)
// 경험치 +20%: 레벨업에 필요한 경험치가 레벨마다 100씩 늘어서, +10% 일 때는 한 레벨에 잡을 마리 수가 Lv1 5마리 → Lv19 23마리로 늘었다 (2026-12-05)
//   이제 어느 레벨이든 같은 레벨 몬스터 10~15마리쯤. 맞기만 하고 오래 걸리는 반쪽이·끄레용은 수고에 맞게 조금 더, 필드보스는 여럿이 나누니 두 배로
// 같은 레벨 학생이 몽둥이로 치면 레벨이 올라가도 날개콩은 열 대쯤, 단단한 반쪽이는 열일고여덟 대쯤에 쓰러지고, 한 대에 체력의 10~30%쯤 아프게 맞춘 값
// (학생은 레벨마다 공격력이 Lv1 값의 +18%씩 (주스텟 +3 × 6%), 체력 약 +9~10, 방어력 +0.6~2 가 오른다)
export const MON_GROW = { hp: 0.16, atk: 0.13, def: 0.6, xp: 0.2 };
export const MON_MAX_LV = 60; // 들판·숲·늪·사막·설산 몬스터와 목장 펫의 가장 높은 레벨 (설산 Lv50~60)
export const MON_TOP_LV = 65; // 능력치를 셈하는 가장 높은 레벨 (설산 던전 '바람 끝 둥지' 매우 어려움까지, docs/설산_사냥터_설계.md). 지하 던전(ABYSS.top)·몬스터 러시(TOP_LV)도 같은 값 (2027-01-01 사용자가 정함)
export function monsterStats(kind, lv) {
  const b = MONSTERS[kind];
  const L = Math.max(1, Math.min(MON_TOP_LV, Math.round(lv ?? b.lv)));
  const g = Math.max(-0.8, L - b.lv); // 기본 레벨보다 낮아도 너무 약해지지는 않게
  const G = b.grow ? { ...MON_GROW, ...b.grow } : MON_GROW; // 몬스터마다 따로 정한 성장 비율 (grow)
  return {
    ...b,
    lv: L,
    hp: Math.round(b.hp * (1 + G.hp * g)),
    atk: Math.round(b.atk * (1 + G.atk * g)),
    def: Math.round((b.def + G.def * Math.max(0, g)) * 10) / 10,
    xp: Math.round(b.xp * (1 + G.xp * g)),
    acc: monAcc(L), // 명중치·회피치도 레벨 따라 오른다 (dodgeChance · hitChance)
    avoid: monAvoid(L, b.eva),
  };
}
// 쓰러뜨려 얻는 경험치: 나보다 5레벨 넘게 낮은 몬스터는 한 레벨마다 15%씩 덜 준다 (가장 적게 20%)
// (높은 레벨이 입구에서 약한 몬스터만 잡아 쉽게 오르지 못하게)
export function killXp(kind, monLv, myLv) {
  const s = monsterStats(kind, monLv);
  const low = Math.max(0, myLv - s.lv - 5);
  return Math.max(1, Math.round(s.xp * Math.max(0.2, 1 - 0.15 * low)));
}
// 함께 잡으면 경험치를 기여도대로 나눈다. 기여도 = 준 피해 + 받은 피해 × TANK_WEIGHT (몸으로 막아 준 것도 쳐 줌)
// 여럿이 잡으면 PARTY_BONUS 만큼 더 얹어 나눈다 (한 명 늘 때마다 +10%, 최대 +50%): 혼자 잡을 때보다 손해 보지 않게
export const TANK_WEIGHT = 1;
export const PARTY_BONUS = 0.1;
// base(sid): 그 사람이 혼자 잡았을 때 받을 경험치 (killXp: 사람 레벨에 따라 다름)
// dealt·taken: Map(sid → 피해) · 돌려주는 값: Map(sid → 받을 경험치), 기여가 없으면 빈 Map
export const shareBonus = (n) => 1 + Math.min(0.5, PARTY_BONUS * (n - 1)); // n명이 함께 잡았을 때 얹는 배수
export function shareXp(base, dealt, taken) {
  const score = new Map();
  for (const [sid, d] of dealt) score.set(sid, (score.get(sid) ?? 0) + Math.max(0, d));
  for (const [sid, d] of taken) score.set(sid, (score.get(sid) ?? 0) + TANK_WEIGHT * Math.max(0, d));
  for (const [sid, s] of score) if (!(s > 0)) score.delete(sid);
  const sum = [...score.values()].reduce((a, b) => a + b, 0);
  const bonus = shareBonus(score.size);
  const out = new Map();
  for (const [sid, s] of score) out.set(sid, Math.max(1, Math.round(base(sid) * bonus * (s / sum))));
  return out;
}
// ── 스킬 ──
// type: 'active' 는 키를 눌러 쓰고 마나·대기 시간이 든다, 'passive' 는 배우면 늘 저절로 효과가 붙는다
// job: 배우는 직업 ('' = 모험가 스킬) · lv: 스킬 퀘스트가 열리는 레벨 (퀘스트를 깨야 배운다, SKILL_QUESTS). 퀘스트가 없는 직업 스킬은 그 직업으로 그 레벨이면 저절로 (knowsSkill)
// 액티브: mp 마나 · cool 다시 쓸 수 있기까지(초) · power 피해 배수 · weapons 들고 쓸 수 있는 무기 · key 단축키
export const SKILL_TYPES = { active: '액티브', passive: '패시브' };
export const SKILLS = {
  // 강타: 강타 퀘스트로 배우고, 전직해도 그대로. 몽둥이를 들었을 때만 쓴다
  strike: { name: '강타', icon: '💥', type: 'active', job: '', lv: 5, mp: 15, cool: 3, power: 2.2, key: 'A',
    weapons: { club: ANIM.STRIKE_CLUB },
    desc: '몽둥이를 크게 휘둘러 세게 쳐요. 다른 공격 중에도 바로 쓸 수 있어요. 몽둥이를 들었을 때만 써요' },
  // 직업 강타: Lv 10 에 전직하면 저절로 배운다 (퀘스트 없음). 세기·마나·대기 시간은 강타와 같다
  slash: { name: '강베기', icon: '⚔️', type: 'active', job: 'warrior', lv: JOB_LEVEL, mp: 15, cool: 3, power: 2.2, key: 'A',
    weapons: { woodSword: ANIM.STRIKE_SWORD },
    desc: '한손검으로 크게 내리베어요. 보통 공격보다 멀리·넓게 닿아요. 다른 공격 중에도 바로 쓸 수 있어요' },
  pierceShot: { name: '관통 화살', icon: '🏹', type: 'active', job: 'archer', lv: JOB_LEVEL, mp: 15, cool: 3, power: 2.2, key: 'A',
    weapons: { bow: ANIM.STRIKE_BOW },
    pierce: 1, // 화살이 이만큼 꿰뚫고 지나가 다음 대상까지 맞는다
    desc: '누르고 있다가 떼면 쏴요. 화살이 꿰뚫고 지나가 뒤의 몬스터까지 맞혀요' },
  meditate: { name: '명상', icon: '🧘', type: 'active', job: 'mage', lv: JOB_LEVEL, mp: 0, cool: 3, power: 2.2, key: 'A',
    weapons: { staff: ANIM.STRIKE_STAFF },
    meditate: 2, // 마나는 들지 않고, 모으는 동안 마나가 차는 빠르기가 이만큼 배가 된다
    meditateMax: 5, meditateRamp: 4, // 오래 모을수록 빨라져, meditateRamp 초를 넘기면 meditateMax 배
    desc: '누르고 있는 동안 제자리에서 마나를 빨리 채워요. 오래 할수록 더 빨라요. 움직이거나 맞으면 멈춰요' },
  upper: { name: '올려베기', icon: '🗡️', type: 'active', job: 'thief', lv: JOB_LEVEL, mp: 15, cool: 3, power: 2.2, key: 'A',
    weapons: { dagger: ANIM.STRIKE_DAGGER },
    desc: '뛰어오르며 단검으로 크게 올려 베어요. 보통 공격보다 멀리·넓게 닿아요' },
  // 직업 액티브: 그 직업으로 lv(20) 가 되면 2단계 스킬 퀘스트가 열리고, 깨야 배운다 (ACTIVE_QUEST)
  // 회전베기: 세 바퀴 도는 동안 둘레 radius m 안을 hits 번 벤다 (한 번에 power 배). 다 맞으면 강타(2.2배)보다 조금 센 3.75배 + 여럿을 한꺼번에
  whirl: { name: '회전베기', icon: '🌀', type: 'active', job: 'warrior', lv: 20, mp: 30, cool: 8, power: 0.75, hits: 5, radius: 2.0, key: 'S',
    weapons: { woodSword: ANIM.WHIRL },
    desc: '빙글빙글 세 바퀴 돌며 둘레의 몬스터를 다섯 번 베어요. 도는 동안 천천히 움직일 수 있어요' },
  // 힐러 (회복량·축복 수치는 서버가 힐러의 십자가 공격력으로 정한다: shared/healer.js · server/healer.js)
  // 힐: 나와, range m 안의 파티 친구 한 명(체력이 가장 적게 남은 친구)을 십자가 공격력 × heal 만큼 회복
  //   Lv 10 약 52 · Lv 20 약 88 · Lv 30 약 124 (그 레벨 힐러 체력의 3분의 1~절반, 전사 체력의 4분의 1쯤)
  heal: { name: '힐', icon: '✨', type: 'active', job: 'healer', lv: JOB_LEVEL, mp: 20, cool: 6, heal: 2.5, range: 8, key: 'A',
    weapons: { woodCross: ANIM.HEAL_CAST },
    desc: '나와 파티 친구 한 명의 체력을 함께 회복해요. 8m 안에서 체력이 가장 적게 남은 친구를 골라요. 십자가 공격력이 셀수록 많이 회복해요' },
  // 축복: dur 초 동안 나와 range m 안의 파티 친구 모두에게 최대 체력·공격력·방어력을 십자가 공격력 × buff 만큼 더한다
  //   Lv 20 이면 체력 +53 · 공격력 +7 · 방어력 +11 쯤 (같은 레벨 전사 공격력의 16%)
  bless: { name: '축복', icon: '🌟', type: 'active', job: 'healer', lv: 20, mp: 40, cool: 60, dur: 30, range: 10, buff: { hp: 1.5, atk: 0.2, def: 0.3 }, key: 'S',
    weapons: { woodCross: ANIM.BLESS_CAST },
    desc: '30초 동안 나와 10m 안의 파티 친구들의 체력·공격력·방어력을 올려요. 십자가 공격력이 셀수록 많이 올라요' },
  // 다수 회복 (사제 Lv 30 액티브): 나와 파티 친구 모두를 십장 공격력 × heal 만큼 회복 (Lv 30 약 128)
  //   range 는 '곁의 파티 친구'(shared/party.js PARTY_NEAR)와 같다: 같은 사냥터에서 함께 싸우는 파티원은 모두
  healAll: { name: '다수 회복', icon: '💚', type: 'active', job: 'healer', j2: 'priest', lv: 30, mp: 40, cool: 10, heal: 2, range: 30, key: 'D',
    weapons: { crossStaff: ANIM.HEAL_ALL_CAST },
    desc: '나와 곁에 있는 파티 친구 모두의 체력을 한꺼번에 회복해요. 십장 공격력이 셀수록 많이 회복해요' },
  // 보호 (사제 Lv 35 액티브): dur 초 동안 나와 range m 안의 파티 친구 모두에게 보호막을 씌우고 최대 체력·방어력을 올린다
  //   보호막 = 십장 공격력 × barrier, 체력·방어력 = 십장 공격력 × buff (Lv 35 보호막 143 · 체력 +71 · 방어력 +14.3)
  //   보호막은 체력보다 먼저 깎이고(client/src/shield.js), 다 깎여도 체력·방어력은 dur 초를 채운다. 누구에게 얼마인지는 서버가 정한다 (server/healer.js)
  protect: { name: '보호', icon: '🛡️', type: 'active', job: 'healer', j2: 'priest', lv: 35, mp: 50, cool: 40, dur: 20, range: 10, barrier: 2, buff: { hp: 1, def: 0.2 }, key: 'F',
    weapons: { crossStaff: ANIM.PROTECT_CAST },
    desc: '20초 동안 나와 10m 안의 파티 친구들에게 보호막을 씌우고 체력·방어력을 올려요. 보호막은 체력보다 먼저 깎여요. 십장 공격력이 셀수록 많이 올라요' },
  // 축원 (사제 Lv 40 액티브, docs/Lv40_스킬_설계.md 13장): dur 초 동안 나와 range m 안의 파티 친구 모두의 스탯 넷을 십장 공격력 × stat 만큼 올리고 (Lv 40 에 +12), 치명타 확률 +crit · 모든 속성 내성 +resist
  //   스탯이 오르면 공격력·최대 체력·최대 마나·명중·회피가 함께 오른다. 축복·보호·노래와 함께 듣고, 사제가 여럿이면 센 쪽만 (server/healer.js)
  wish: { name: '축원', icon: '🙏', type: 'active', job: 'healer', j2: 'priest', lv: 40, mp: 50, cool: 60, dur: 30, range: 10, stat: 0.15, crit: 0.05, resist: 0.1, key: 'E',
    weapons: { crossStaff: ANIM.WISH_CAST },
    desc: '30초 동안 나와 10m 안의 파티 친구들의 힘·민첩·지능·행운을 모두 올려요. 치명타 확률과 속성 내성도 올라요. 십장 공격력이 셀수록 많이 올라요' },
  // 용기의 노래 (음유시인 Lv 30 액티브): dur 초 동안 나와 range m 안의 파티 친구 모두에게 음유시인의 하프 공격력 × song 만큼 더한다 (shared/healer.js songAdd): atk 공격력 · elemAtk 모든 속성 공격력 (둘 다 비율이 아니라 더하는 수치. elemAtk 는 무속성이 아닌 공격의 공격력에)
  //   Lv 30 이면 공격력 +11.5 · 속성 공격력 +9.6. 음유시인이 여럿이어도 쌓이지 않고 센 쪽만, 시간은 새로 센다. 축복·신나는 가락과는 함께 듣는다
  braveSong: { name: '용기의 노래', icon: '🎶', type: 'active', job: 'healer', j2: 'bard', lv: 30, mp: 40, cool: 30, dur: 20, range: 10, song: { atk: 0.18, elemAtk: 0.15 }, key: 'D',
    weapons: { woodHarp: ANIM.BRAVE_SONG },
    desc: '20초 동안 나와 10m 안의 파티 친구들의 공격력과 모든 속성 공격력을 올려요. 하프 공격력이 셀수록 많이 올라요' },
  // 신속의 노래 (음유시인 Lv 35 액티브): dur 초 동안 나와 range m 안의 파티 친구 모두의 공격 속도·이동 속도를 음유시인의 하프 공격력 × song 만큼 올린다 (신나는 가락과 더한다 · Lv 35 이면 +20% · +15%)
  //   공격 속도는 땅에서 하는 기본 공격에만 듣는다 (client/src/character.js BASIC_SWINGS). 음유시인이 여럿이어도 겹치지 않는다. 로그의 쾌속과 겹치면 이동은 큰 쪽만 (main.js rogueMove)
  //   max: 아무리 세도 여기까지 (너무 빠르면 타격이 빠지고 뒤로 튕긴다). 서버의 이동 허용치도 max.move 를 따른다 (server/index.js 'm')
  swiftSong: { name: '신속의 노래', icon: '🎼', type: 'active', job: 'healer', j2: 'bard', lv: 35, mp: 40, cool: 30, dur: 20, range: 10, song: { aspd: 0.0028, move: 0.0021, max: { aspd: 0.3, move: 0.2 } }, key: 'F',
    weapons: { woodHarp: ANIM.SWIFT_SONG },
    desc: '20초 동안 나와 10m 안의 파티 친구들의 공격 속도와 이동 속도를 올려요. 하프 공격력이 셀수록 많이 올라요. 공격 속도는 땅에서 하는 기본 공격에 들어요' },
  // 치유의 노래 (음유시인 Lv 40 액티브, 14장): 노래할 때 range m 안에 있던 나와 파티 친구 모두에게 dur 초 동안 tick 초마다 하프 공격력 × regen 만큼 체력이 찬다 (Lv 40 에 1초 16, 합 320)
  //   버프는 받은 사람에게 붙어 멀어져도 이어진다. 음유시인이 여럿이면 센 쪽만, 시간은 새로 센다 (server/healer.js)
  healSong: { name: '치유의 노래', icon: '🎵', type: 'active', job: 'healer', j2: 'bard', lv: 40, mp: 40, cool: 30, dur: 20, range: 10, regen: 0.2, tick: 1, key: 'E',
    weapons: { woodHarp: ANIM.HEAL_SONG },
    desc: '20초 동안 나와 10m 안의 파티 친구들의 체력이 1초마다 조금씩 차요. 노래를 들은 뒤에는 멀어져도 이어져요. 하프 공격력이 셀수록 많이 차요' },
  // 심판의 일격 (성전사 Lv 30 액티브): 앞으로 dist m 뛰어올라 땅을 내려찍어, 찍은 자리 둘레 radius m 의 몬스터를 모두 치고 stun 초 동안 기절시킨다. 뛰는 동안은 맞아도 끊기지 않는다
  maceSlam: { name: '심판의 일격', icon: '🔨', type: 'active', job: 'healer', j2: 'exorcist', lv: 30, mp: 35, cool: 9, power: 3.2, dist: 3.5, radius: 2.6, stun: 1, key: 'D',
    weapons: { woodMace: ANIM.MACE_SLAM },
    desc: '앞으로 뛰어올라 메이스로 땅을 내려찍어요. 찍은 자리 둘레의 몬스터가 모두 맞고 1초 동안 기절해요. 많이 맞힐수록 체력이 많이 차요' },
  // 응징의 돌격 (성전사 Lv 35 액티브, 숫자는 임시): dist m 를 달려 나가며 앞쪽(강타 범위 inStrike)을 hits 번, 한 번에 power 배로 마구 후려친다 (합 4.8배)
  //   맞은 몬스터는 push m 씩 앞으로 밀려나 끝까지 함께 맞고, 마지막 한 방에는 last m 날아간다 (보스는 안 밀리고 내가 그 앞에서 멈춰 다 때린다). 달리는 동안은 맞아도 끊기지 않는다
  maceRush: { name: '응징의 돌격', icon: '💢', type: 'active', job: 'healer', j2: 'exorcist', lv: 35, mp: 45, cool: 12, power: 0.8, hits: 6, dist: 6, push: 1, last: 2, key: 'F',
    weapons: { woodMace: ANIM.MACE_RUSH },
    desc: '메이스를 마구잡이로 휘두르며 앞으로 돌격해요. 앞쪽 몬스터를 밀어붙이며 6번 때리고, 때린 만큼 체력이 차요. 달리는 동안은 맞아도 끊기지 않아요' },
  // 성령 축복 (성전사 Lv 40 액티브, 15장): dur 초 동안 메이스가 big 배로 커지고, 메이스로 하는 모든 공격이 reach 배 멀리 닿고, 스탯 넷이 메이스 공격력 × stat 만큼 오른다 (Lv 40 에 +16). 나만 받는다
  holyBless: { name: '성령 축복', icon: '✝️', type: 'active', job: 'healer', j2: 'exorcist', lv: 40, mp: 40, cool: 60, dur: 30, stat: 0.2, big: 1.5, reach: 1.3, key: 'E',
    weapons: { woodMace: ANIM.MACE_HOLY },
    desc: '30초 동안 메이스가 커져서 더 멀리 닿고, 힘·민첩·지능·행운이 모두 올라요. 메이스 공격력이 셀수록 많이 올라요' },
  // 연사: 0.8초 동안 화살 hits 발을 잇달아 쏜다 (한 발에 끝까지 당긴 화살의 power 배, 화살도 hits 개 든다)
  //   다 맞으면 2.55배: 활 강타(2.2배, 1초 모아 쏨)보다 조금 세고 빠르지만, 멀리서 안전한 궁수라 회전베기(3.75배)보다는 약하게
  volley: { name: '연사', icon: '🎯', type: 'active', job: 'archer', lv: 20, mp: 25, cool: 6, power: 0.85, hits: 3, key: 'S',
    weapons: { bow: ANIM.VOLLEY },
    desc: '화살 세 발을 빠르게 잇달아 쏴요. 화살이 3개 있어야 해요' },
  // 파이어볼: 불 속성 화염 구체. 몬스터에 닿거나 막히면 radius m 둘레가 화염 폭발한다
  //   맞은 몬스터는 power 배 · 둘레의 다른 몬스터는 splash 배 (지팡이 공격력 기준, 마법 볼 한 발 = 1배)
  //   불에 약한 풀·얼음·어둠 몬스터는 2배, 불에 강한 물·용 몬스터는 반만 (elemMult)
  fireball: { name: '파이어볼', icon: '☄️', type: 'active', job: 'mage', lv: 20, mp: 30, cool: 7, power: 1.8, splash: 0.9, radius: 2.5, el: 'fire', key: 'S',
    weapons: { staff: ANIM.FIREBALL },
    desc: '불덩이를 날려 맞은 자리 둘레를 함께 터뜨려요. 풀·얼음·어둠 몬스터에게 강하고, 물·용 몬스터에게 약해요' },
  // 질풍베기: 보는 쪽으로 dist m 를 단숨에 내달리며(몬스터는 뚫고 지나간다) 지나온 길 옆 width m 안의 몬스터를 모두 한 번에 power 배로 벤다
  //   한 마리만 맞혀도 강타(2.2배)보다 세고, 줄지어 선 몬스터를 한꺼번에 베며 몬스터 무리를 빠져나가는 데도 쓴다
  gale: { name: '질풍베기', icon: '⚡', type: 'active', job: 'thief', lv: 20, mp: 25, cool: 6, power: 3.0, dist: 4.5, width: 0.8, key: 'S',
    weapons: { dagger: ANIM.GALE },
    desc: '앞으로 단숨에 내달리며 지나가는 길의 몬스터를 모두 베어요' },
  // 2차 직업 액티브: j2 로 2차 전직하고 lv 가 되면 저절로 배운다 (퀘스트 없음, knowsSkill). 첫 스킬의 lv 는 2차 전직 레벨(JOB2_LEVEL)과 같게, 두 번째는 35 (이것은 스킬 퀘스트를 깨야 배운다, JOB2_QUESTS)
  // 대검 찌르기: 기를 모았다가 앞으로 뛰어들며 찔러, 앞으로 reach m · 좌우 width m 안의 몬스터를 모두 한 번에 power 배로 꿰뚫는다
  //   (대검 기본 공격은 넓은 부채꼴, 이것은 멀리 한 줄. 세기는 목검 기준: 대검 한 대 배수 2.8 은 붙지 않는다 · client/src/great.js)
  greatThrust: { name: '대검 찌르기', icon: '🗡️', type: 'active', job: 'warrior', j2: 'great', lv: 30, mp: 35, cool: 9, power: 4.0,
    reach: 3.2, width: 0.7, key: 'D',
    weapons: { greatSword: ANIM.GREAT_THRUST },
    desc: '기를 모았다가 앞으로 뛰어들며 찔러, 한 줄로 선 몬스터를 모두 꿰뚫어요' },
  // 대회전: 키를 누르고 있는 동안 대검을 뻗고 계속 돌며 둘레 radius m 안을 gap 초마다 power 배로 벤다 (한 바퀴에 두 번, 천천히 움직일 수 있음)
  //   mp 는 시작할 때, mpHit 는 벨 때마다 든다 (도는 동안 마나가 차지 않고, 모자라면 멈춘다). cool 은 멈춘 때부터
  //   많이 돌수록 빨라진다: fastTurns 바퀴를 돌면 처음의 fast 배(상한)가 된다. 벨 때 드는 마나는 늘 mpHit (빨라진 만큼 마나도 빨리 닳는다)
  //   맞은 몬스터는 stiff 초 굳는다 (빨라진 만큼 짧아진다: 안 그러면 쉴 틈 없이 굳는다. 보스는 그만큼 멈칫할 뿐, 레이드 보스는 굳지 않음). 세기는 목검 기준 (client/src/great.js)
  greatSpin: { name: '대회전', icon: '🌪️', type: 'active', job: 'warrior', j2: 'great', lv: 35, mp: 20, mpHit: 5, fast: 1.8, fastTurns: 5, cool: 10, power: 0.6,
    gap: 0.35, radius: 2.6, stiff: 0.15, key: 'F',
    weapons: { greatSword: ANIM.GREAT_WHIRL },
    desc: '누르는 동안 대검을 휘두르며 돌아 둘레의 몬스터를 계속 베어요. 많이 돌수록 점점 빨라져요. 맞은 몬스터는 잠깐 굳어요. 도는 동안 천천히 움직일 수 있고, 벨 때마다 마나가 들어요' },
  // X자 돌진베기: 질풍베기처럼 보는 쪽으로 dist m 를 단숨에 내달리며(몬스터는 뚫고 지나간다) 두 칼을 X 자로 엇갈려 벤다.
  //   지나온 길 옆 width m 안의 몬스터를 오른칼 · 왼칼 두 번(hits) 한 번에 power 배씩 (합 4배: 대검 찌르기와 같게, 몰아치기도 두 번 쌓인다)
  twinGale: { name: '돌진베기', icon: '❌', type: 'active', job: 'warrior', j2: 'dual', lv: 30, mp: 35, cool: 8, power: 2.0, hits: 2,
    dist: 4.5, width: 0.9, key: 'D',
    weapons: { twinSword: ANIM.TWIN_GALE },
    desc: '앞으로 단숨에 내달리며 지나가는 길의 몬스터를 X 자로 두 번 베어요' },
  // 연속 베기: 조금씩 나아가며 앞쪽(강베기 범위 inStrike)을 hits 번, 한 번에 power 배로 벤다 (합 5.6배 + 몰아치기가 여덟 번 쌓인다)
  twinFlurry: { name: '연속 베기', icon: '⚔️', type: 'active', job: 'warrior', j2: 'dual', lv: 35, mp: 45, cool: 10, power: 0.7, hits: 8, key: 'F',
    weapons: { twinSword: ANIM.TWIN_FLURRY },
    desc: '번갈아 내려 베고, 비스듬히 돌며 올려 베고, 내려오며 X 자로 앞쪽 몬스터를 빠르게 8번 베어요' },
  // 방패 들기: 키를 누르고 있는 동안 방패를 세운 채 버틴다 (못 움직임). 그동안 맞으면 어느 쪽에서 오든 take 만큼만 아프고, 막아 낸 피해 1 마다 blockMp 마나가 든다
  //   (마나가 모자라면 방패가 풀려 그대로 맞는다). 드는 동안은 마나가 저절로 차지 않는다
  //   누른 지 parry 초 안에 맞으면 패링: 피해 없이 공격을 튕겨 내고, 때린 몬스터는 공격이 끊겨 stun 초 동안 멈춘다 (서버가 1초까지만 전함)
  guard: { name: '방패 들기', icon: '🛡️', type: 'active', job: 'warrior', j2: 'knight', lv: 30, mp: 0, cool: 1.5, take: 0.2, blockMp: 0.5, parry: 0.25, stun: 1, key: 'D',
    weapons: { knightSword: ANIM.GUARD_KNIGHT },
    desc: '누르는 동안 방패로 막아 덜 아파요. 맞기 바로 전에 누르면 공격을 튕겨 내요 (패링)' },
  // 방어태세: dur 초 동안 최대 체력의 shield 만큼 보호막(체력보다 먼저 깎임, client/src/shield.js)이 생기고 받는 피해가 take 배가 된다 (보호막이 다 깎여도 피해 감소는 남는다)
  knightStance: { name: '방어태세', icon: '🛡️', type: 'active', job: 'warrior', j2: 'knight', lv: 35, mp: 40, cool: 40, dur: 20, shield: 0.2, take: 0.7, key: 'F',
    weapons: { knightSword: ANIM.KNIGHT_STANCE },
    desc: '20초 동안 최대 체력의 20%만큼 보호막이 생기고, 받는 피해가 30% 줄어요. 보호막은 체력보다 먼저 깎여요' },
  // ── Lv 40 전사 (docs/Lv40_스킬_설계.md) ── 배우는 퀘스트는 아직 없다: 모든 직업의 Lv 40 스킬을 정한 뒤 만든다. 그때까지는 Lv 40 이 되면 저절로 배운다 (knowsSkill)
  // 도발: 쓰는 순간 둘레 radius m 안에 있던 적이 dur 초 동안 기사만 노린다. 그동안 받는 피해 take 배 (걸린 적이 없어도)
  //   누가 걸렸는지는 서버가 정해 모두에게 알린다 (server/taunt.js), 몬스터마다 표적 고르기는 client/src/monsters/taunt.js
  taunt: { name: '도발', icon: '📣', type: 'active', job: 'warrior', j2: 'knight', lv: 40, mp: 25, cool: 20, dur: 8, radius: 10, take: 0.85, key: 'E',
    weapons: { knightSword: ANIM.TAUNT },
    desc: '방패를 두드려 둘레 10m 안의 적이 8초 동안 나만 노리게 해요. 그동안 받는 피해가 15% 줄어요' },
  // 파쇄참: 기를 모았다가 앞으로 dist m 뛰어올라 땅을 내려 벤다. 칼에 바로 맞은 적(앞 reach m · 좌우 width m)은 power 배 + stun 초 기절,
  //   칼이 닿은 자리(앞 ahead m) 둘레 splashR m 의 나머지는 충격파로 splash 배. 한 적은 한 번만 맞는다. 세기는 목검 기준 (client/src/great.js)
  greatCrash: { name: '파쇄참', icon: '💥', type: 'active', job: 'warrior', j2: 'great', lv: 40, mp: 50, cool: 15, power: 8, splash: 2.5,
    reach: 2.6, width: 0.9, ahead: 1.3, splashR: 4, stun: 1.5, dist: 3, key: 'E',
    weapons: { greatSword: ANIM.GREAT_CRASH },
    desc: '기를 모아 뛰어올라 땅을 내려 베어요. 칼에 바로 맞은 몬스터는 크게 다치고 1.5초 기절하고, 둘레에는 충격파가 퍼져요' },
  // 신속: dur 초 동안 땅에서 하는 기본 공격 빠르기 +aspd (흐름과 더한다) · 걷는 빠르기 +move. 쌍검으로만 (client/src/dual.js)
  swiftness: { name: '신속', icon: '🌬️', type: 'active', job: 'warrior', j2: 'dual', lv: 40, mp: 40, cool: 60, dur: 30, aspd: 0.3, move: 0.2, key: 'E',
    weapons: { twinSword: ANIM.TWIN_SWIFT },
    desc: '30초 동안 기본 공격 속도 +30%, 이동 속도 +20%' },
  // ── Lv 40 궁수 ── 멀티샷: gather 초 기를 모아 쏜 화살이 hits 번 꿰뚫는다 (한 번 power 배). 맞은 적에게서 near m 안의 아직 안 맞은 가장 가까운 적으로 꺾어 가고,
  //   없으면 이미 맞은 적에게 되돌아온다 (client/src/multi-shot.js). 화살 한 개
  multiShot: { name: '멀티샷', icon: '🏹', type: 'active', job: 'archer', j2: 'long', lv: 40, mp: 50, cool: 15, power: 1.5, hits: 3, near: 8, gather: 1, key: 'E',
    weapons: { longBow: ANIM.MULTI_AIM },
    desc: '기를 모아 쏜 화살이 몬스터를 세 번 꿰뚫어요. 가까운 다른 몬스터를 찾아가고, 없으면 같은 몬스터에게 되돌아와요' },
  // 퀵로딩: dur 초 동안 석궁 기본 공격이 탄창을 쓰지 않는다 (볼트는 쓴다). 끝나면 heat 초 동안 과열되어 스킬까지 볼트를 못 쏜다. 과열이 끝나면 탄창이 가득 (client/src/quick-load.js)
  quickLoad: { name: '퀵로딩', icon: '⚙️', type: 'active', job: 'archer', j2: 'cross', lv: 40, mp: 40, cool: 45, dur: 20, heat: 3, key: 'E',
    weapons: { crossbow: ANIM.QUICK_LOAD },
    desc: '20초 동안 장전하지 않고 계속 쏠 수 있어요. 끝나면 석궁이 뜨거워져서 3초 동안 쏠 수 없어요' },
  // 애로우붐: gather 초 동안 폭약을 매달고 당겨 쏜다. 곧바로 맞은 적 power 배 · 둘레 radius m 안의 다른 적 splash 배, 바깥으로 push m 밀린다. 막히거나 땅에 닿아도 그 자리에서 터진다. 무속성
  arrowBoom: { name: '애로우붐', icon: '🧨', type: 'active', job: 'archer', j2: 'hunt', lv: 40, mp: 45, cool: 12, power: 4, splash: 2.5, radius: 3, push: 1, gather: 1.2, key: 'E',
    weapons: { huntBow: ANIM.BOOM_AIM },
    desc: '폭약을 매단 화살을 쏴요. 맞으면 터져서 둘레 3m 안의 몬스터까지 다쳐요' },
  // ── Lv 40 마법사 (docs/Lv40_스킬_설계.md 7~9장) ──
  // 플레어: 불꽃 count 개를 흩뿌린다. 저마다 내 둘레 seek m 안의 적을 (가까운 차례로 고루 나눠) 쫓아가 터진다: 쫓아간 적 power 배 · 터진 자리 radius m 안의 다른 적 splash 배
  //   적이 없으면 drift 초 동안 떠다니다 사그라진다 (client/src/flare.js). 불 속성이라 화상도 건다
  flare: { name: '플레어', icon: '🎇', type: 'active', job: 'mage', j2: 'flame', lv: 40, mp: 50, cool: 12, power: 0.5, splash: 0.25, radius: 1.5, count: 8, seek: 8, drift: 3, el: 'fire', key: 'E',
    weapons: { flameStaff: ANIM.FLARE },
    desc: '작은 불꽃 여덟 개를 흩뿌려요. 불꽃은 가까운 몬스터를 쫓아가 터져요' },
  // 아이스 니들: 보는 쪽 range m 안의 가장 가까운 적을 표적으로 정하고, gap 초마다 얼음 가시를 하나씩 count 개 불러낸 뒤 hold 초 뒤에 일제히 날린다 (client/src/ice-needle.js)
  //   가시 하나에 power 배, 표적만 맞는다. 빙결은 count 개를 통틀어 한 번만 굴린다 (서리 마력의 확률 그대로)
  iceNeedle: { name: '아이스 니들', icon: '🧊', type: 'active', job: 'mage', j2: 'frost', lv: 40, mp: 45, cool: 10, power: 0.8, count: 6, range: 16, gap: 0.2, hold: 0.3, el: 'ice', key: 'E',
    weapons: { frostBook: ANIM.ICE_NEEDLE },
    desc: '몬스터 하나를 겨냥해 얼음 가시 여섯 개를 불러낸 뒤 한꺼번에 날려요' },
  // 테슬라볼: 내 앞 ahead m 에 전격 구체를 띄운다. dur 초 동안 구체에서 seek m 안의 가장 가까운 적 쪽으로 1초에 speed m 씩 흘러가며,
  //   tick 초마다 둘레 radius m 안의 적을 모두 power 배로 지진다 (전기 속성 · 감전도 그때마다 굴린다). 한 번에 하나 (client/src/tesla-ball.js)
  teslaBall: { name: '테슬라볼', icon: '🔮', type: 'active', job: 'mage', j2: 'storm', lv: 40, mp: 50, cool: 20, power: 0.25, tick: 0.5, dur: 8, radius: 3, speed: 1.5, seek: 8, ahead: 2, el: 'electric', key: 'E',
    weapons: { stormBand: ANIM.TESLA_BALL },
    desc: '천천히 떠다니는 전기 구체를 불러내요. 8초 동안 둘레의 몬스터를 계속 지져요' },
  // 차지샷: 키를 누르고 있는 동안 기를 모은다. stages[n].at 초를 넘기면 그 단계 (1단계 = 끝까지 당긴 보통 자세, 2단계 = 엉덩이를 더 빼고 더 깊이 앉아 더 세게 당김)
  //   떼면 그 단계로 쏜다 (1단계 전에 떼면 1단계가 될 때 쏜다). power 한 발 배수 · pierce 꿰뚫고 더 맞히는 몬스터 수 · 화살 1개
  charge: { name: '차지샷', icon: '💫', type: 'active', job: 'archer', j2: 'long', lv: 30, mp: 30, cool: 7, key: 'F',
    stages: [{ at: 0.9, power: 2.2, pierce: 1 }, { at: 2.0, power: 3.6, pierce: 3 }],
    weapons: { longBow: ANIM.CHARGE },
    desc: '누르고 있다가 떼면 쏴요. 오래 모을수록 세지고 더 많이 꿰뚫어요' },
  // 백발백중: dur 초 동안 치명타 확률 +crit · 치명타 피해 +critDmg 배, 쏜 화살이 몬스터 쪽으로 더 크게 휜다 (30%·2배 한도 위로 더함, 피해 없는 버프)
  //   seek 화살 유도: range m 앞 · 날아가는 줄에서 옆으로 side m 안의 몬스터를 찾아 초당 turn 라디안씩, 한 발에 max 라디안까지 (평소 화살·석궁 볼트 8m · 1.4m · 2.5 · 0.2 보다 조금만 세게: 한 발에 15° 까지라 과하게 휘지 않는다)
  sureShot: { name: '백발백중', icon: '🎯', type: 'active', job: 'archer', j2: 'long', lv: 35, mp: 40, cool: 60, dur: 30, crit: 0.25, critDmg: 0.5, key: 'D',
    seek: { range: 12, side: 1.8, turn: 2.5, max: 0.26 },
    weapons: { longBow: ANIM.SURE_SHOT },
    desc: '30초 동안 치명타가 25%p 더 자주 나고, 치명타 피해가 0.5배 더 아파요. 쏜 화살이 몬스터 쪽으로 평소보다 더 크게 휘어 날아가요' },
  // 플레임볼: 파이어볼보다 큰 화염 구체를 날려, 닿은 자리 둘레 radius m 를 화염 폭발 (곧바로 닿은 몬스터 power 배 · 둘레 splash 배)
  //   불 속성이라 화상도 건다 (패시브 불꽃 마력). 나무 스태프로만 · size: 날아가는 구체 크기 (파이어볼 1.5)
  // (임시 2026-12-11: 시험하려고 마나 0 · 쿨타임 0. 원래 mp: 45, cool: 10)
  flameball: { name: '플레임볼', icon: '🔥', type: 'active', job: 'mage', j2: 'flame', lv: 30, mp: 45, cool: 10, power: 2.4, splash: 1.5, radius: 4.5, size: 2.6, el: 'fire', key: 'D',
    weapons: { flameStaff: ANIM.FLAMEBALL },
    desc: '큰 불덩이를 날려 넓게 터뜨리고 화상을 걸어요' },
  // 불꽃 폭발 (이름은 임시): 마나를 응축했다가 땅을 찍어 내 둘레 radius m 를 화염 폭발로 power 배. 맞은 몬스터는 바깥으로 push m 쯤 밀려난다 (몬스터 shove)
  //   몬스터가 몰려든 한가운데에서 쓰는 스킬이라, 모으는 동안은 맞아도 끊기지 않는다 (main.js steady). 불 속성이라 화상도 건다
  fireNova: { name: '불꽃 폭발', icon: '🌋', type: 'active', job: 'mage', j2: 'flame', lv: 35, mp: 50, cool: 12, power: 2.4, radius: 4, push: 2, el: 'fire', key: 'F',
    weapons: { flameStaff: ANIM.FIRE_NOVA },
    desc: '마나를 모았다가 땅을 찍어 내 둘레를 불길로 터뜨려요. 맞은 몬스터는 멀리 밀려나고, 가끔 화상을 입어요. 모으는 동안은 맞아도 멈추지 않아요' },
  // 아이스 애로우 (빙결술사 2차 액티브): 오른손에 눈꽃 결정을 모았다가 큰 얼음 화살을 쏜다. 처음 맞힌 몬스터 하나만 power 배 (터지지 않음)
  //   맞으면 빙결이 반드시 걸린다 (시간은 빙결 굴리기 그대로: 얼음 속성 공격력이 높을수록 길게, 빙결 내성이 높으면 짧게). 나무 마법책으로만 · size: 날아가는 화살 크기
  iceArrow: { name: '아이스 애로우', icon: '🧊', type: 'active', job: 'mage', j2: 'frost', lv: 30, mp: 30, cool: 6, power: 2.6, size: 1.7, el: 'ice', freeze: true, key: 'D',
    weapons: { frostBook: ANIM.ICE_ARROW },
    desc: '큰 얼음 화살로 몬스터 하나를 세게 맞히고 꼭 얼려요' },
  // 아이스스톰: 키를 누르고 있는 동안 (dur 초까지) 내 둘레 radius m 장판에 얼음 바람이 돌며 gap 초마다 power 배로 맞힌다. 천천히 움직일 수 있고 폭풍이 따라다닌다
  //   mp 는 시작할 때, mpHit 는 맞힐 때마다 든다 (도는 동안 마나가 차지 않고, 모자라면 멈춘다). cool 은 멈춘 때부터 · 맞아도 끊기지 않는다 (main.js steady)
  //   빙결: 한 몬스터가 stack 번 맞으면 반드시 언다 (시간은 freezeRoll 그대로). 언 동안은 세지 않고, 풀리면 다시 stack 번 · 보스는 한 번 쓸 때 한 번만
  //   서리 마력의 확률 빙결은 굴리지 않는다 (gap 초마다 굴리면 거의 내내 얼어 있다)
  iceStorm: { name: '아이스스톰', icon: '🌨️', type: 'active', job: 'mage', j2: 'frost', lv: 35, mp: 30, mpHit: 8, cool: 12, power: 0.35, gap: 0.4, dur: 5, radius: 3.5, stack: 3, el: 'ice', key: 'F',
    weapons: { frostBook: ANIM.ICE_STORM },
    desc: '누르는 동안 내 둘레에 얼음 바람이 돌며 몬스터를 계속 맞혀요. 세 번 맞은 몬스터는 꼭 얼어요. 천천히 움직일 수 있고, 맞힐 때마다 마나가 들어요' },
  // 어썰트 (로그 2차 액티브): 날끝을 앞으로 겨눴다가 찌르며 보는 쪽으로 dist m 를 단숨에 내달린다(몬스터는 뚫고 지나간다).
  //   지나는 길 옆 width m 안의 몬스터를 한 번에 power 배로 찌른다
  galeCross: { name: '어썰트', icon: '🔪', type: 'active', job: 'thief', j2: 'rogue', lv: 30, mp: 30, cool: 7,
    power: 4.4, hits: 1,
    dist: 5.5, width: 0.9, key: 'D',
    weapons: { windDagger: ANIM.ROGUE_GALE },
    desc: '찌르며 앞으로 단숨에 내달려, 지나가는 길의 몬스터를 모두 세게 찔러요' },
  // 쾌속 (로그 Lv 35 버프): dur 초 동안 이동 빠르기 +move · 공격 빠르기 +aspd (질풍·가속과 더한다). 그동안 가속(JOB2.rogue.haste)은 늘 가득 · 구르기 쿨타임 dodge 배. 단도로만
  //   move 를 올리면 서버의 이동 허용치도 따라 오른다 (server/index.js 'm')
  haste: { name: '쾌속', icon: '💨', type: 'active', job: 'thief', j2: 'rogue', lv: 35, mp: 40, cool: 60, key: 'F',
    dur: 30, move: 0.25, aspd: 0.4, dodge: 0.5,
    weapons: { windDagger: ANIM.ROGUE_HASTE },
    desc: '30초 동안 이동 속도 +25%, 공격 속도 +40%. 그동안 질풍의 가속이 늘 가득 차 있고, 구르기도 더 자주 할 수 있어요' },
  // 난도질 (로그 Lv 40): 제자리에서 앞쪽 reach m · 좌우 arc 라디안 부채꼴(inHack)을 hits 번 연달아 벤다. 한 번 power 배 (모두 맞히면 hits × power 배)
  //   공격 속도와 상관없이 늘 같은 빠르기 (client/src/villager/actions.js HACK_T). 맞아도 끊기지 않고(피해는 받는다), 걷지 못하고 방향키로 보는 쪽만 돌린다
  //   맞힌 횟수만큼 질풍의 가속이 쌓인다. 단도로만
  hack: { name: '난도질', icon: '🗡️', type: 'active', job: 'thief', j2: 'rogue', lv: 40, mp: 45, cool: 15, key: 'E',
    power: 0.5, hits: 20, reach: 2.6, arc: 1.2,
    weapons: { windDagger: ANIM.ROGUE_HACK },
    desc: '제자리에서 앞쪽을 눈 깜짝할 사이에 20번 베어요. 맞아도 멈추지 않고, 방향키로 벨 쪽을 돌릴 수 있어요' },
  // 은신 (닌자 2차 액티브): dur 초 동안 몸이 반투명해지고 몬스터가 알아보지 못한다 (쫓지도 노리지도 않음)
  //   몬스터를 때려도 풀리지 않는다. 맞은 몬스터는 경계(두리번 · 물음표)만 하고, 보스는 둘레를 마구잡이로 공격한다 (그 공격에는 맞을 수 있다)
  //   그만큼 세서 쿨타임이 길다. 나무 표창으로만
  stealth: { name: '은신', icon: '👤', type: 'active', job: 'thief', j2: 'ninja', lv: 30, mp: 40, cool: 50, dur: 20, key: 'D',
    weapons: { shuriken: ANIM.NINJA_STEALTH },
    desc: '몸을 감춰 몬스터가 나를 못 찾아요. 때려도 풀리지 않아요 (보스의 마구잡이 공격은 조심)' },
  // 표창 난무: 표창 hits 장을 waves 번에 나눠 앞쪽 arc 라디안(100°) 부채꼴로 range m 까지 뿌린다. 한 장 power 배 · 유도 없음
  //   한 마리는 cap 장까지만 맞고, 남은 표창은 그 몬스터를 지나쳐 뒤쪽 몬스터에게 간다 (맨 앞 한 마리가 다 막지 않게)
  //   던지는 동안 맞아도 끊기지 않고(main.js steady) 방향키로 뿌릴 쪽을 튼다. 표창 사이 각 × range 가 맞는 폭(0.8m)보다 좁아야 끝에서 새지 않는다 (job2.check.js)
  starStorm: { name: '표창 난무', icon: '🌟', type: 'active', job: 'thief', j2: 'ninja', lv: 35, mp: 45, cool: 10, key: 'F',
    hits: 36, waves: 6, cap: 6, arc: Math.PI * 100 / 180, range: 8, power: 0.7,
    weapons: { shuriken: ANIM.STAR_STORM },
    desc: '표창 36장을 앞쪽으로 넓게 흩뿌려 몰려 있는 몬스터를 한꺼번에 맞혀요. 한 마리는 6장까지 맞고, 나머지는 뒤쪽 몬스터에게 날아가요' },
  // 분신 (닌자 Lv 40): dur 초 동안 등 뒤 behind m 에서 내 동작을 lag 초 늦게 그대로 따라 하는 그림자 분신 (client/src/ninja-clone.js)
  //   분신이 주는 피해 = 내 피해 × 비율 · 비율 = 부르는 순간의 내 표창 공격력 × rate, top 까지 (cloneRate)
  //   분신의 공격은 내 것으로 센다 (경험치·퀘스트). 마나·내구도는 쓰지 않는다. 분신은 맞지 않고 몬스터가 노리지 않는다. 표창을 들고 있는 동안만 보인다
  clone: { name: '분신', icon: '👥', type: 'active', job: 'thief', j2: 'ninja', lv: 40, mp: 50, cool: 60, key: 'E',
    dur: 40, rate: 0.0045, top: 0.6, lag: 0.15, behind: 1, shade: 0x2b1a4d, // shade: 분신 몸과 분신이 던진 표창의 색 (검보랏빛)
    weapons: { shuriken: ANIM.NINJA_CLONE },
    desc: '40초 동안 내 뒤에서 나를 그대로 따라 하는 그림자 분신을 불러요. 분신도 표창을 던져 몬스터를 맞혀요. 내 공격력이 높을수록 분신도 세져요 (내 피해의 60%까지)' },
  // 섀도 스텝 (어쌔신 2차 액티브, id assassinStep: shadowStep 은 도적 패시브 그림자 몸놀림이 이미 쓴다): 둘레 range m 안에서 가장 강한 몬스터(레벨, 같으면 체력이 많은 쪽) 등 뒤로 time 초 동안 미끄러져 가서
  //   찔러 넣으며 한 번, 뽑으며 한 번 power 배로 맞힌다 (등 뒤라 급소 백어택도 붙는다). 나무 나이프로만
  assassinStep: { name: '섀도 스텝', icon: '🌑', type: 'active', job: 'thief', j2: 'assassin', lv: 30, mp: 30, cool: 10, key: 'D',
    range: 5, time: 0.22, power: 1.6, hits: 2,
    stun: 0.52, // 1타를 등 뒤에서(백어택) 맞힌 몬스터는 2타를 맞을 때까지 굳는다 (초: assassin-actions.js 1타~2타 사이 0.41초 + 여유. 게임에서 재면 0.45초 뒤에 2타)
    weapons: { woodKnife: ANIM.KNIFE_SHADOW },
    desc: '가까이 있는 가장 센 몬스터 등 뒤로 순식간에 가서 찔렀다 뽑아요 (두 번 맞혀요)' },
  // 처형: 둘레 range m 안에서 남은 체력이 전체의 hpCut(보스는 bossCut) 이하이거나 내 공격력의 atkCut 배 이하인 몬스터 등 뒤로 time 초 동안 미끄러져 가서, 목에 칼을 박았다 뽑아 바로 쓰러뜨린다
  //   처형할 수 있는 몬스터 머리 위에 붉은 눈이 뜬다 (내 화면에만). 찾기·눈·판정은 client/src/execute.js · 레이드 보스는 뺀다
  //   hold: 몬스터가 꼼짝 못 하는 시간 (초): 칼을 뽑을 때(assassin-actions.js EXECUTE_T.pull)보다 길어야 한다
  execute: { name: '처형', icon: '👁️', type: 'active', job: 'thief', j2: 'assassin', lv: 35, mp: 35, cool: 8, key: 'F',
    range: 5, time: 0.22, hpCut: 0.2, bossCut: 0.1, atkCut: 3, hold: 1,
    weapons: { woodKnife: ANIM.KNIFE_EXECUTE },
    desc: '붉은 눈이 뜬 몬스터 등 뒤로 가서 단번에 쓰러뜨려요. 체력이 20%(보스는 10%) 아래거나 내 공격력의 3배 아래로 남으면 눈이 떠요' },
  // 급소 간파 (어쌔신 Lv 40): dur 초 동안 나이프 공격이 어디서 찔러도 백어택 (JOB2.assassin.back 배 · backStun 초 굳음)
  //   보스는 진짜 등 뒤에서 찔렀을 때만 굳는다 (버프로 된 백어택은 피해만). 나이프를 들고 있을 때만 듣는다
  insight: { name: '급소 간파', icon: '🎯', type: 'active', job: 'thief', j2: 'assassin', lv: 40, mp: 40, cool: 60, key: 'E', dur: 30,
    weapons: { woodKnife: ANIM.KNIFE_INSIGHT },
    desc: '30초 동안 어디서 찔러도 백어택이 돼요 (피해 +30%, 맞은 몬스터가 순간 굳어요). 보스는 진짜 등 뒤에서 찔러야 굳어요' },
  // 체인 라이트닝 (전격술사 2차 액티브): 기를 모았다가 앞쪽 range m 안 몬스터 하나에 번개를 날리고, 거기서 linkR m 안 몬스터를 links 마리까지 잇는다
  //   flow 초 동안 이어진 몬스터들 사이로 전류가 돌며 모두를 여러 번 지진다: 한 마리당 hits + 이어진 몬스터 수 번 (많이 이을수록 더 여러 번) · 한 번에 power 배
  //   맞으면 감전이 반드시 걸린다 (시간은 감전 굴리기 그대로). 나무 팔찌로만
  chainLightning: { name: '체인 라이트닝', icon: '🌩️', type: 'active', job: 'mage', j2: 'storm', lv: 30, mp: 35, cool: 8, el: 'electric', shock: true, key: 'D',
    range: 10, links: 5, linkR: 4.5, hits: 2, power: 0.45, flow: 1.2,
    weapons: { stormBand: ANIM.CHAIN_LIGHTNING },
    desc: '앞과 둘레의 몬스터를 번개로 이어 여러 번 지지고 꼭 감전시켜요. 많이 이을수록 더 많이 맞아요' },
  // 방전: 내 둘레 radius m 를 전기 물결이 gap 초 간격으로 hits 번 훑는다 (한 번 power 배, 전기 속성). 맞은 몬스터는 반드시 감전 (한 번 쓸 때 한 번 · 시간은 shockRoll 그대로)
  //   첫 물결에 감전되니 다음 물결부터 STATUS.shock.dmg 만큼 더 아프다. 거의 밀지 않는다 (체인 라이트닝으로 이어 쓰게)
  //   몰린 한가운데에서 쓰는 스킬이라 맞아도 끊기지 않는다 (main.js steady). 나무 팔찌로만
  discharge: { name: '방전', icon: '⚡', type: 'active', job: 'mage', j2: 'storm', lv: 35, mp: 45, cool: 12, el: 'electric', shock: true, key: 'F',
    radius: 6, hits: 3, gap: 0.15, power: 0.6,
    weapons: { stormBand: ANIM.DISCHARGE },
    desc: '모은 전기를 사방으로 터뜨려, 내 둘레 넓은 곳의 몬스터를 모두 세 번 지지고 꼭 감전시켜요. 쓰는 동안은 맞아도 멈추지 않아요' },
  // 스트림샷: gap 초 간격으로 볼트 hits 발을 앞으로 잇달아 쏜다 (한 발 power 배, 사거리는 석궁 그대로). 쏘는 동안 방향키로 돌린다. 볼트 hits 개 (탄창과 따로)
  streamShot: { name: '스트림샷', icon: '⚡', type: 'active', job: 'archer', j2: 'cross', lv: 30, mp: 30, cool: 6, key: 'D',
    hits: 5, gap: 0.09, power: 0.8,
    weapons: { crossbow: ANIM.STREAM_SHOT },
    desc: '볼트 5발을 눈 깜짝할 새에 잇달아 쏴요. 볼트가 5개 있어야 해요' },
  // 벅샷: 볼트 hits 발을 앞쪽 arc 라디안(60°)에 부채꼴로 고르게 펴서 한 번에 쏘고, 반동으로 back m 밀려난다. range m 까지만 날아간다 (석궁 13m 의 반이 안 됨)
  //   한 발 power 배. 가까이 붙을수록 한 마리에 여러 발이 맞는다 (1m 앞이면 예닐곱 발, 3m 앞이면 두 발쯤). 흩어지는 탄이라 유도(boltSeek)는 없다
  //   발 사이 각 × range 가 맞는 폭(ARROW_HIT_R × 2 = 0.8m) 보다 좁아야 끝에서도 사이로 새지 않는다 (job2.check.js)
  buckshot: { name: '벅샷', icon: '💥', type: 'active', job: 'archer', j2: 'cross', lv: 35, mp: 40, cool: 10, key: 'F',
    hits: 9, arc: Math.PI / 3, range: 6, power: 0.9, back: 0.4,
    weapons: { crossbow: ANIM.BUCKSHOT },
    desc: '볼트 9발을 앞쪽으로 넓게 흩뿌려 한 번에 쏴요. 멀리 가지는 않지만, 가까이서 쏠수록 여러 발이 맞아 아파요. 볼트가 9개 있어야 해요' },
  // 덫 설치: 발 앞 ahead m 에 덫을 놓는다. life 초 동안 기다리다 몬스터가 radius m 안에 들어오면 탁 물어 power 배 피해 + bind 초 동안 묶는다 (움직이지도 공격하지도 못함)
  //   덫은 한 번에 max 개까지 (더 놓으면 가장 오래된 것이 사라짐). 덫에 걸린 몬스터는 사냥개 표적이 된다
  setTrap: { name: '덫 설치', icon: '🪤', type: 'active', job: 'archer', j2: 'hunt', lv: 30, mp: 25, cool: 6, key: 'D',
    power: 2.0, bind: 3, life: 20, radius: 0.9, ahead: 0.9, max: 2,
    weapons: { huntBow: ANIM.SET_TRAP },
    desc: '쇠 덫을 발 앞에 놓아요 (20초). 밟은 몬스터에게 2배 피해를 주고 3초 묶어요. 2개까지 깔 수 있어요' },
  // 야성 해방 (사냥개·사냥매 버프): dur 초 동안 사냥개와 사냥매가 붉은 기운을 두르고 size 배로 커지고(무는 거리도) 물기 피해 bite 배 · 무는 빠르기 aspd 배 · 뛰는 빠르기 move 배
  //   개나 매가 곁에 있어야 쓴다. 물기 초당 0.6 → 1.35배 (JOB2.hunt.dog). 무는 간격이 물기 동작(0.6초 ÷ aspd)보다 길어야 한다
  dogCall: { name: '야성 해방', icon: '🐺', type: 'active', job: 'archer', j2: 'hunt', lv: 35, mp: 40, cool: 60, dur: 30, size: 1.3, bite: 1.5, aspd: 1.5, move: 1.3, key: 'F',
    weapons: { huntBow: ANIM.DOG_CALL },
    desc: '휘파람으로 사냥개와 사냥매의 야성을 깨워요. 30초 동안 커져서 1.5배 세게, 1.5배 빠르게 공격하고, 1.3배 빨리 움직여요' },
  // 직업 패시브: 직업마다 Lv 15·25 에 하나씩. 전직한 직업으로 그 레벨이 되면 패시브 스킬 퀘스트가 열리고, 깨면 배운다 (abilitiesOf 가 효과를 넣는다, 몬스터와 싸울 때만)
  //   퀘스트는 차례대로: Lv 15 패시브를 배워야 Lv 25 패시브 퀘스트가 열린다 (쌓는 칸 Player.pk 하나를 이어 쓴다)
  // 목표: 직업마다 사냥이 6~15% 쯤 편해지게. 궁수 치명타 +12%p 는 치명타 피해(1.6배쯤)를 생각하면 초당 피해 +7% 쯤
  ironSkin: { name: '강철 피부', icon: '🛡️', type: 'passive', job: 'warrior', lv: 15, hurt: 0.85, effect: '받는 피해 −15%',
    desc: '몬스터에게 맞을 때 덜 아파요' },
  hawkEye: { name: '매의 눈', icon: '🦅', type: 'passive', job: 'archer', lv: 15, crit: 0.12, effect: '치명타 확률 +12%p',
    desc: '치명타가 더 자주 나요' },
  manaSurge: { name: '마력 증폭', icon: '🔮', type: 'passive', job: 'mage', lv: 15, dmg: 1.12, effect: '주는 피해 +12%',
    desc: '몬스터에게 더 세게 공격해요' },
  windStep: { name: '바람 걸음', icon: '💨', type: 'passive', job: 'thief', lv: 15, move: 1.12, effect: '이동 속도 +12%',
    desc: '더 빨리 걷고 달려요 (경주장·대결장 빼고)' },
  // 환영·환대: 힐러와 둘레의 파티 친구(shared/party.js PARTY_NEAR)에게 함께 듣는다. 힐러가 여럿이어도 한 번만
  //   파티 보너스에 곱하지 않고, 기본 경험치·기본 확률의 절반을 따로 더한다 (server/healer.js)
  welcome: { name: '환영', icon: '🤝', type: 'passive', job: 'healer', lv: 15, xpAdd: 0.5, effect: '나와 파티 친구의 사냥 경험치 +50%',
    desc: '나와 곁의 파티 친구가 사냥할 때 경험치를 더 받아요. 몬스터의 기본 경험치의 절반을 더해 줘요' },
  // Lv 25 패시브: 직업의 성격을 한 번 더 키운다 (전사 버티기 · 궁수 한 방 · 마법사 마나 · 도적 날쌤)
  //   전사: Lv 25 전사 최대 체력 340쯤 → 408쯤 · 궁수: 치명타 피해 1.74배쯤 → 2.04배 · 마법사: 최대 마나 340쯤 → 425쯤 · 도적: 몬스터 공격 8번에 1번꼴로 피함
  giantHeart: { name: '거인의 심장', icon: '❤️', type: 'passive', job: 'warrior', lv: 25, hp: 1.2, effect: '최대 체력 +20%',
    desc: '최대 체력이 늘어요' },
  deadlyShot: { name: '급소 저격', icon: '💘', type: 'passive', job: 'archer', lv: 25, critDmg: 0.3, effect: '치명타 피해 +0.3배',
    desc: '치명타가 더 아파요' },
  manaWell: { name: '마나의 샘', icon: '⛲', type: 'passive', job: 'mage', lv: 25, mp: 1.25, effect: '최대 마나 +25%',
    desc: '최대 마나가 늘어요' },
  hospitality: { name: '환대', icon: '🎁', type: 'passive', job: 'healer', lv: 25, lootAdd: 0.5, effect: '나와 파티 친구의 부산물 확률 +50%',
    desc: '나와 곁의 파티 친구가 잡은 몬스터에게서 부산물이 더 잘 나와요. 기본 확률의 절반을 더해 줘요' },
  shadowStep: { name: '그림자 몸놀림', icon: '🌫️', type: 'passive', job: 'thief', lv: 25, avoidMul: 2, effect: '회피치 +100%',
    desc: '몬스터 공격을 가끔 저절로 피해요' },
  // Lv 40 2차 직업 패시브 (j2 가 있으면 그 2차 직업만 · 배우는 규칙은 위 Lv 40 액티브와 같다)
  // 강철 갑옷: 힘 1마다 방어력 strDef · 최대 체력 strHp 를 맨 마지막에 더한다 (거인의 심장에 곱해지지 않는다, abilitiesOf)
  steelArmor: { name: '강철 갑옷', icon: '🥋', type: 'passive', job: 'warrior', j2: 'knight', lv: 40, strDef: 0.1, strHp: 0.8, effect: '힘 10마다 방어력 +1 · 최대 체력 +8',
    desc: '힘이 셀수록 방어력과 최대 체력이 늘어요' },
  // 집념: 대검으로 공격하는 동안 맞아도 움찔하지 않는 대신 take 배 아프고, 맞은 뒤 rest 초 동안은 또 맞지 않는다 (main.js getHit)
  tenacity: { name: '집념', icon: '😤', type: 'passive', job: 'warrior', j2: 'great', lv: 40, take: 1.3, rest: 0.75, effect: '공격 중 움찔하지 않음 · 그때 받는 피해 +30%',
    desc: '대검으로 공격하는 동안 맞아도 멈추지 않아요. 대신 그때 맞으면 더 아파요' },
  // 흐름: 쌍검으로 맞힐 때마다 한 스택(최대 max), gap 초 안에 또 맞히면 이어지고 끊기면 모두 사라진다. 스택마다 기본 공격 빠르기 +step (client/src/dual.js)
  flow: { name: '흐름', icon: '🌊', type: 'passive', job: 'warrior', j2: 'dual', lv: 40, stack: { step: 0.02, max: 10, gap: 5 }, effect: '맞힐 때마다 공격 속도 +2% (최대 +20%, 5초)',
    desc: '쌍검으로 쉬지 않고 맞힐수록 공격이 빨라져요' },
  // 빠른 준비: 장궁을 당기고 기를 모으는 시간이 cut 만큼 준다 (기본 공격 · 차지샷 · 멀티샷). 한 발의 세기와 쏜 뒤 다시 메기는 시간은 그대로 (drawRate)
  quickDraw: { name: '빠른 준비', icon: '⏱️', type: 'passive', job: 'archer', j2: 'long', lv: 40, cut: 0.2, effect: '당기고 모으는 시간 −20%',
    desc: '장궁을 당기고 기를 모으는 시간이 짧아져요. 기본 공격과 스킬에 모두 들어요' },
  // 럭샷: 석궁 기본 공격을 쏠 때 chance 확률로 gap 초 뒤 같은 세기의 볼트가 한 발 더 나간다 (볼트·탄창은 한 발 몫만)
  luckyShot: { name: '럭샷', icon: '🍀', type: 'passive', job: 'archer', j2: 'cross', lv: 40, chance: 0.25, gap: 0.07, effect: '기본 공격 때 25% 확률로 두 발',
    desc: '석궁 기본 공격을 쏠 때 가끔 볼트가 두 발 나가요. 더 나간 볼트는 공짜예요' },
  // 사냥매: 사냥활을 들면 머리 위를 맴돌다가, 사냥개와 같은 표적을 every 초마다 내리꽂아 내 공격력의 hit 배로 친다. 나와 chase m 안까지 쫓는다 (client/src/hunt-hawk.js)
  hawk: { name: '사냥매', icon: '🦅', type: 'passive', job: 'archer', j2: 'hunt', lv: 40, hit: 1, every: 3, chase: 20, effect: '3초마다 화살 한 발만큼 (내 공격력 × 1)',
    desc: '켜 두고 사냥활을 들면 사냥매가 머리 위를 날아다녀요. 내 화살이 마지막으로 맞힌 몬스터에게 내리꽂아요' },
  // ── Lv 40 마법사 패시브 ── (숫자 이름을 dmg·mp·hp 처럼 abilitiesOf 가 곱하는 이름과 겹치지 않게)
  // 열기: 기본 공격과 스킬의 폭발 반지름이 wide 배 (burstWide). 세기와 밀어내는 거리는 그대로
  heatUp: { name: '열기', icon: '♨️', type: 'passive', job: 'mage', j2: 'flame', lv: 40, wide: 1.3, effect: '폭발 범위 +30%',
    desc: '기본 공격과 스킬이 터지는 범위가 넓어져요' },
  // 한기: 빙결이 걸릴 확률 odds 배 · 얼어 있는 시간 last 배 (시간 한도는 cap 초로, freezeRoll)
  chill: { name: '한기', icon: '❄️', type: 'passive', job: 'mage', j2: 'frost', lv: 40, odds: 1.3, last: 1.25, cap: 4, effect: '빙결 확률 1.3배 · 시간 1.25배',
    desc: '몬스터가 더 잘 얼고, 더 오래 얼어 있어요' },
  // 정전기: 내가 감전을 걸면, 그 적의 둘레 reach m 안의 다른 적도 저마다 jump 확률로 감전된다 (shockJump · 번진 감전은 다시 번지지 않는다)
  staticCharge: { name: '정전기', icon: '⚡', type: 'passive', job: 'mage', j2: 'storm', lv: 40, jump: 0.3, reach: 3, effect: '감전이 둘레 3m 적에게 30% 확률로 번짐', 
    desc: '몬스터를 감전시키면 둘레의 다른 몬스터에게도 가끔 감전이 옮겨붙어요' },
  // 관성 (로그 Lv 40): 단도의 공격 속도가 오른 만큼 공격력이 오른다 (inertiaOf). 오른 몫 = 질풍 + 가속 + 쾌속, 거기에 노래 배수 (단도 기본 빠르기 JOB2.rogue.swing 은 세지 않는다)
  //   속도 +10% 마다 공격력 + per × 10%, top 까지. 단도로 하는 모든 공격에 (기본·점프·대시·어썰트·난도질), 맞히는 그 순간의 속도로 센다
  inertia: { name: '관성', icon: '🌀', type: 'passive', job: 'thief', j2: 'rogue', lv: 40, per: 0.4, top: 0.4, effect: '공격 속도 +10%마다 공격력 +4% (최대 +40%)',
    desc: '단도가 빨라질수록 더 아프게 베어요. 쾌속이나 노래로 빨라진 것도 쳐 줘요' },
  // 표창 숙련 (닌자 Lv 40): 표창이 몬스터를 더 멀리·넓게 찾아(range · side m) 더 빨리·크게 휜다 (turn 라디안/초 · 한 장에 max 라디안까지). 기본 1~3타 · 점프 공격 · 분신의 표창 (표창 난무는 그대로)
  starMastery: { name: '표창 숙련', icon: '🎯', type: 'passive', job: 'thief', j2: 'ninja', lv: 40, seek: { range: 11, side: 3, turn: 6, max: 0.6 }, effect: '표창이 몬스터 쪽으로 크게 휘어 날아감',
    desc: '던진 표창이 몬스터를 더 멀리서 찾아 크게 휘어 날아가요 (표창 난무는 그대로예요)' },
  // 연단 (어쌔신 Lv 40): 나이프 공격이 맞을 때마다 odds 확률로 출혈 (치명타가 아니어도). 출혈이 걸릴 때마다 한 겹씩, stacks 겹까지 쌓인다
  //   한 겹 = tick 초마다 공격력 × bleed (배우기 전 출혈은 STATUS.bleed.dmg). 쌓일 때마다 남은 시간을 새로 세고, 다 지나면 모든 겹이 사라진다
  temper: { name: '연단', icon: '🩸', type: 'passive', job: 'thief', j2: 'assassin', lv: 40, odds: 0.3, stacks: 5, bleed: 0.2, effect: '맞히면 30% 확률로 출혈 · 출혈이 5겹까지 쌓임',
    desc: '찌를 때마다 가끔 출혈이 걸리고, 출혈이 다섯 겹까지 겹쳐 쌓여요' },
  // Lv 40 힐러 패시브 (docs/Lv40_스킬_설계.md 13~15장)
  // 풍요의 오라 (사제): 치유의 오라가 올 때마다 (JOB2.priest.aura: 5초 · 10m) 마나도 십장 공격력 × mana 만큼 찬다 (Lv 40 에 12). 자연 회복이 멈추는 동안에는 안 찬다
  plenty: { name: '풍요의 오라', icon: '💧', type: 'passive', job: 'healer', j2: 'priest', lv: 40, mana: 0.15, effect: '5초마다 나와 10m 안 파티 친구의 마나 회복',
    desc: '5초마다 나와 10m 안의 파티 친구들의 마나가 차요. 치유의 오라와 함께 와요. 십장 공격력이 셀수록 많이 차요' },
  // 연주 숙련 (음유시인): 내가 거는 버프(용기·신속·치유의 노래 · 신나는 가락 · 축복)를 하프 공격력이 amp 배인 것처럼 셈한다. 속도 한도(max)는 그대로 (server/healer.js buffAtk)
  songMastery: { name: '연주 숙련', icon: '🎼', type: 'passive', job: 'healer', j2: 'bard', lv: 40, amp: 1.3, effect: '내가 거는 버프의 양 +30%',
    desc: '내가 거는 노래와 축복의 효과가 30% 커져요. 신나는 가락도 커져요. 속도는 정해진 한도까지만 올라요' },
  // 빛의 기운 (성전사): 켜 두면 (auraOn 스위치) 메이스가 빛 속성이 된다. 룬으로 부여한 속성보다 앞서고, 끄면 그 속성으로 돌아간다. 빛 속성 공격력은 늘 +elemAtk
  lightAura: { name: '빛의 기운', icon: '🌞', type: 'passive', job: 'healer', j2: 'exorcist', lv: 40, elemAtk: { light: 0.15 }, effect: '메이스에 빛 속성 · 빛 속성 공격력 +15%',
    desc: '메이스에 빛 속성을 씌워요. 전기·용·어둠 몬스터에게 두 배로 아프고, 불·빛 몬스터에게는 절반이에요. 약한 상대를 만나면 꺼 둘 수 있어요' },
};
// 관성: 공격 속도가 오른 몫(0.35 = +35%) → 공격력에 더해지는 몫
export const inertiaOf = (up) => Math.min(SKILLS.inertia.top, Math.max(0, up) * SKILLS.inertia.per);
// 분신: 부르는 순간의 내 공격력 → 분신 피해 비율 (내 피해의 몇 배)
export const cloneRate = (atk) => Math.min(SKILLS.clone.top, Math.max(0, atk) * SKILLS.clone.rate);
// 연단을 배웠는지에 따라 출혈 한 겹의 세기(공격력의 몇 배)와 쌓이는 겹 수
export const bleedOf = (knows) => (knows ? { dmg: SKILLS.temper.bleed, stacks: SKILLS.temper.stacks } : { dmg: STATUS.bleed.dmg, stacks: 1 });
// 빠른 준비를 배운 궁사가 활을 당기고 기를 모으는 빠르기 배수 (동작을 이만큼 빨리 돌린다)
export const drawRate = (knows) => (knows ? 1 / (1 - SKILLS.quickDraw.cut) : 1);
export const PASSIVE_LV = 15; // 첫 직업 패시브가 열리는 레벨
// 그 직업의 1차 패시브 스킬 id 들 (Lv 차례, 모험가는 빈 목록 · 2차 직업 패시브는 job2Passives)
export const passiveIds = (job) => (job ? Object.keys(SKILLS).filter((k) => SKILLS[k].type === 'passive' && SKILLS[k].job === job && !SKILLS[k].j2).sort((a, b) => SKILLS[a].lv - SKILLS[b].lv) : []);
// 다음에 배울 패시브 스킬 id: 아직 안 배운 것 중 레벨이 가장 낮은 것 (다 배웠거나 모험가면 null). 퀘스트는 이 차례대로만 열린다
export const passiveId = (job, sk = []) => passiveIds(job).find((k) => !sk.includes(k)) ?? null;
// 그 2차 직업의 패시브 스킬 id 들 (Lv 40)
export const job2Passives = (j2) => (j2 ? Object.keys(SKILLS).filter((k) => SKILLS[k].type === 'passive' && SKILLS[k].j2 === j2) : []);
// 켜져 있는 패시브 스킬들: 지금 직업의 패시브 중 배운 것 (Lv 차례) + 2차 직업 패시브
export const passivesOf = (job, sk = [], j2 = '', lv = 1) => [...passiveIds(job).filter((k) => sk.includes(k)), ...job2Passives(j2).filter((k) => knowsSkill(k, sk, job, lv, j2))].map((k) => SKILLS[k]);
// 스킬 퀘스트: 스킬의 lv 가 되면 열리고, mon 레벨 몬스터를 n 마리 쓰러뜨린 뒤 need 도구를 가지고 있으면 배운다 (서버가 센다)
// 패시브 스킬 퀘스트: 전직한 뒤 그 패시브의 레벨(15·25)에 열리고, 그 패시브 효과를 몸으로 익히는 일을 n 만큼 하면 배운다 (Player.pk 가 센다, 필요한 도구 없음)
//   by: 무엇을 세는지 · taken 받은 피해 · crit 치명타 횟수 · dealt 준 피해 · critDmg 치명타로 준 피해 · dodge 몬스터 공격을 피한 횟수
//       (이 다섯은 mon 레벨 몬스터를 쓰러뜨렸을 때 그 몬스터 몫만, 함께 잡아도 내 몫만)
//       streak 쓰러지지 않고 연달아 쓰러뜨린 mon 레벨 몬스터 수 (쓰러지면 0부터) · run 들판에서 움직인 거리(m) · mp 들판·던전에서 쓴 마나
//   mon: Lv 14~18 은 들판 안쪽 사냥터 (Lv 15면 셋이 함께, 17~18이면 혼자서도 잡을 만함). 어느 것이든 30마리 안팎 사냥하는 만큼 (도적은 12분쯤 달리기)
//   전사: Lv 15 전사는 Lv 15 몬스터에게 한 대에 30~36쯤 맞는다 (HURT_ALL 0.6배) → 800 이면 25대쯤 버티기
//   궁수: 치명타 25%쯤 · 한 마리에 10대쯤 → 60번이면 24마리쯤
//   마법사: Lv 14~18 몬스터 체력 250~550 → 9000 이면 혼자 25마리쯤
export const PASSIVE_QUESTS = {
  ironSkin: { by: 'taken', mon: [14, 18], n: 800, what: '몬스터에게 맞으며 버틴 피해', tip: '앞장서서 맞으며 몬스터를 쓰러뜨리면 쌓여요' },
  hawkEye: { by: 'crit', mon: [14, 18], n: 60, what: '치명타로 맞힌 횟수', tip: '치명타로 맞힌 몬스터를 쓰러뜨리면 쌓여요' },
  manaSurge: { by: 'dealt', mon: [14, 18], n: 9000, what: '몬스터에게 준 피해', tip: '마법으로 몬스터를 쓰러뜨리면 쌓여요' },
  welcome: { by: 'heal', n: 3000, what: '사냥터에서 회복시킨 체력', tip: '들판·던전에서 힐로 나와 친구를 낫게 하면 쌓여요. 이미 가득 찬 체력은 세지 않아요' }, // 한 번에 70~140 → 힐 30번 남짓
  windStep: { by: 'run', n: 3000, unit: 'm', what: '들판을 누빈 거리', tip: '들판에서 걷고 달린 만큼 쌓여요' },
  // Lv 25 패시브 퀘스트: mon Lv 17~25 는 들판 북쪽 끝(16~19)·필드보스(20)·던전 '어려움'·'매우 어려움'. 어느 것이든 30마리 안팎 사냥하는 만큼
  //   전사(최대 체력): 오래 버티는 몸 → 한 번도 쓰러지지 않고 25마리를 연달아
  //   궁수(치명타 피해): Lv 25 궁수 치명타 한 방 80쯤 · Lv 18~19 몬스터 한 마리에 치명타 3번쯤 → 7000 이면 30마리쯤
  //   마법사(최대 마나): 마나를 바닥까지 쓰고 다시 채우기를 되풀이 → Lv 25 마법사 마나가 차는 빠르기 초당 6 → 4000 이면 사냥 12분쯤
  //   도적(회피): 구르기로 피하거나 저절로 피한 몬스터 공격 → 한 마리에 2~3번 → 80번이면 30마리쯤
  giantHeart: { by: 'streak', mon: [17, 25], n: 25, unit: '마리', what: '몬스터를 쓰러지지 않고 연달아', tip: '내가 쓰러지면 처음부터 다시 세요' },
  deadlyShot: { by: 'critDmg', mon: [17, 25], n: 7000, what: '몬스터에게 치명타로 준 피해', tip: '치명타로 맞힌 몬스터를 쓰러뜨리면 쌓여요' },
  manaWell: { by: 'mp', n: 4000, what: '사냥터(들판·던전)에서 쓴 마나', tip: '들판·던전에서 마나를 쓴 만큼 쌓여요' },
  hospitality: { by: 'blessed', mon: [17, 25], n: 25, unit: '마리', what: '축복을 받은 채 쓰러뜨린 몬스터', tip: '축복을 쓰고 30초 안에 몬스터를 쓰러뜨려요. 친구와 함께 잡아도 세요' },
  shadowStep: { by: 'dodge', mon: [17, 25], n: 80, unit: '번', what: '몬스터 공격을 피한 횟수', tip: '구르기(Space)로 피하며 몬스터를 쓰러뜨리면 쌓여요' },
};
// Lv 20 직업 액티브 스킬 퀘스트 (회전베기·연사·파이어볼·질풍베기): 전직한 뒤 Lv 20 이 되면 열리고 두 단계를 차례로 깬다 (서버 Player.aq 가 센다)
//   1단계: mon 레벨 몬스터를 n 마리 (함께 잡아도 센다) · 2단계: 필드보스(FIELD_BOSS, Lv 20 철필통대장)를 쓰러뜨리기 (파티로 함께 잡아도 된다)
//   aq: 1단계에 쓰러뜨린 수 (n 이 되면 2단계) · 2단계를 깨면 그 스킬을 배운다
//   mon Lv 16~22 는 들판 북쪽 끝(16~19)·필드보스(20)·던전 '어려움' (Lv 20 이 30마리 안팎 사냥하는 만큼)
export const ACTIVE_QUEST = { lv: 20, steps: [
  { by: 'kill', mon: [16, 22], n: 30, what: 'Lv 16~22 몬스터 30마리 쓰러뜨리기', tip: '들판 북쪽 끝이나 던전 \'어려움\'에서 사냥해요. 친구와 함께 잡아도 세요' },
  { by: 'boss', n: 1, what: '필드보스 철필통대장 쓰러뜨리기', tip: '들판 북서쪽 끝 구석에 있어요. 친구와 함께 잡아도 돼요' },
] };
// 1단계를 다 하면 2단계 (aq: Player.aq)
export const activeStep = (aq) => (aq >= ACTIVE_QUEST.steps[0].n ? 2 : 1);
// Lv 35 2차 직업 액티브 스킬 퀘스트: 2차 전직한 뒤 Lv 35 가 되면 열리고 두 단계를 차례로 깨면 배운다
//   단계 꼴과 세는 법은 2차 전직 단계(JOB2.steps)와 같다: 숲·늪 몬스터만, Player.js(단계)·jn(쌓은 양)을 이어 쓴다 (server/job2.js job2Step)
//   1단계: 그 스킬다운 솜씨 (2차 전직 1단계보다 많이) · 2단계: 안개 늪 안쪽 몬스터(Lv 33~40. 사냥개 부르기만 숲 늑대도 함께). 이야기는 client/src/skill-tales.js
const DEEP = '안개 늪 안쪽(버들 웅덩이·안개 수렁)에 있어요';
export const JOB2_QUESTS = {
  knightStance: { steps: [
    { by: 'tank', n: 40, what: '맨 앞 지키기: 숲·늪 몬스터에게 가장 많이 맞으며 버티기 40번', tip: '친구보다 앞에 서서 공격을 받아 내요. 혼자 잡아도 한 대는 맞아야 쌓여요' },
    { by: 'kinds', kinds: ['geomi', 'geobuk'], n: 30, what: '길 막아서기: 테이프 거미·바위 거북 30마리', tip: DEEP }] },
  twinFlurry: { steps: [
    { by: 'chain', n: 20, gap: 8, what: '끊기지 않는 두 칼: 숲·늪 몬스터를 8초 안에 이어서 20마리 잡기', tip: '끊기거나 쓰러지면 처음부터예요. 몬스터가 많은 늪 버들 웅덩이가 좋아요' },
    { by: 'kinds', kinds: ['jangeo', 'geomi'], n: 30, what: '둘에게는 둘로: 찌릿 장어·테이프 거미 30마리', tip: DEEP }] },
  greatSpin: { steps: [
    { by: 'multi', n: 25, min: 3, what: '크게 휘젓기: 한 번 휘둘러 숲·늪 몬스터 셋 이상 맞히기 25번', tip: '몬스터가 모인 곳에서 휘둘러요' },
    { by: 'kinds', kinds: ['geobuk', 'geomi'], n: 30, what: '멈추지 않기: 바위 거북·테이프 거미 30마리', tip: DEEP }] },
  sureShot: { steps: [
    { by: 'far', n: 35, min: 15, what: '화살 믿기: 15m보다 멀리서 숲·늪 몬스터 마무리하기 35번', tip: '마지막 한 대를 멀리서 쏴요' },
    { by: 'kinds', kinds: ['waegari', 'jangeo'], n: 30, what: '피하는 놈 맞히기: 왜가리·찌릿 장어 30마리', tip: DEEP }] },
  buckshot: { steps: [
    { by: 'near', n: 35, max: 5, what: '한 발 더 가까이: 5m 안에서 숲·늪 몬스터 마무리하기 35번', tip: '마지막 한 대를 가까이 붙어서 쏴요' },
    { by: 'kinds', kinds: ['gamul', 'geobuk'], n: 30, what: '단단한 등 뚫기: 가물치·바위 거북 30마리', tip: DEEP }] },
  dogCall: { steps: [
    { by: 'chain', n: 12, gap: 10, what: '발맞춰 달리기: 숲·늪 몬스터를 10초 안에 이어서 12마리 잡기', tip: '끊기거나 쓰러지면 처음부터예요. 사냥개와 함께 몬스터가 많은 어귀에서 해 봐요' },
    { by: 'kinds', kinds: ['neukdae', 'geomi'], n: 30, what: '늑대 소리 듣기: 숲 늑대·테이프 거미 30마리', tip: '숲 늑대는 깊은 숲 반딧불 숲속에, 테이프 거미는 안개 늪 안개 수렁에 있어요' }] },
  fireNova: { steps: [
    { by: 'near', n: 30, max: 5, what: '불 품기: 5m 안에서 숲·늪 몬스터 마무리하기 30번', tip: '가까이 올 때까지 기다렸다가 쏴요' },
    { by: 'kinds', kinds: ['geobuk', 'geomi'], n: 30, what: '불씨 지키기: 바위 거북·테이프 거미 30마리', tip: DEEP }] },
  iceStorm: { steps: [
    { by: 'clean', n: 35, what: '아무도 못 들어오게: 한 대도 안 맞고 숲·늪 몬스터 잡기 35번', tip: '얼리고 물러나며 싸워요' },
    { by: 'kinds', kinds: ['waegari', 'jangeo'], n: 30, what: '빠른 놈 얼리기: 왜가리·찌릿 장어 30마리', tip: DEEP }] },
  discharge: { steps: [
    { by: 'chain', n: 20, gap: 8, what: '전기 쌓기: 숲·늪 몬스터를 8초 안에 이어서 20마리 잡기', tip: '끊기거나 쓰러지면 처음부터예요. 몬스터가 많은 늪 버들 웅덩이가 좋아요' },
    { by: 'kinds', kinds: ['meok', 'jangeo'], n: 30, what: '전기 나눠 받기: 먹물 벼루·찌릿 장어 30마리', tip: DEEP }] },
  haste: { steps: [
    { by: 'chain', n: 25, gap: 6, what: '멈추지 않는 발: 숲·늪 몬스터를 6초 안에 이어서 25마리 잡기', tip: '끊기거나 쓰러지면 처음부터예요. 몬스터가 많은 늪 버들 웅덩이가 좋아요' },
    { by: 'kinds', kinds: ['waegari', 'jangeo'], n: 30, what: '누가 더 빠른가: 왜가리·찌릿 장어 30마리', tip: DEEP }] },
  starStorm: { steps: [
    { by: 'nohit', n: 20, what: '쏟지 않기: 한 대도 안 맞고 숲·늪 몬스터 20마리 연달아 잡기', tip: '맞으면 처음부터예요. 구르기로 피하면 괜찮아요' },
    { by: 'kinds', kinds: ['meok', 'jangeo'], n: 30, what: '반짝이는 놈 잡기: 먹물 벼루·찌릿 장어 30마리', tip: DEEP }] },
  execute: { steps: [
    { by: 'quiet', n: 30, sec: 5, what: '말없이 끝내기: 안 맞고 5초 안에 숲·늪 몬스터 잡기 30번', tip: '첫 대를 맞힌 뒤 5초 안에 끝내요' },
    { by: 'kinds', kinds: ['meok', 'geomi'], n: 30, what: '눈빛 읽기: 먹물 벼루·테이프 거미 30마리', tip: DEEP }] },
  protect: { steps: [
    { by: 'heal', n: 8000, friend: 2, what: '아픈 곳 알기: 숲·늪에서 회복 스킬로 체력 8000 회복시키기', tip: '친구를 낫게 하면 두 배로 쌓여요. 다쳤을 때 써야 세요' },
    { by: 'kinds', kinds: ['waegari', 'geomi'], n: 25, what: '앞길 치워 주기: 왜가리·테이프 거미 25마리', tip: DEEP }] },
  swiftSong: { steps: [
    { by: 'cheer', n: 60, what: '발소리 듣기: 내 축복을 받고 숲·늪 몬스터 60마리 잡기', tip: '나도 친구도 세요. 축복을 받은 여럿이 함께 잡으면 사람 수만큼 쌓여요' },
    { by: 'kinds', kinds: ['waegari', 'jangeo'], n: 25, what: '빠른 박자 찾기: 왜가리·찌릿 장어 25마리', tip: DEEP }] },
  maceRush: { steps: [
    { by: 'brawl', n: 40, what: '한 걸음 더: 숲·늪 몬스터에게 맞으면서 내가 가장 많이 때려 쓰러뜨리기 40번', tip: '한 대는 맞아야 세요. 때리면 체력이 차니 물러서지 말아요' },
    { by: 'kinds', kinds: ['gamul', 'geobuk'], n: 30, what: '문 두드리기: 가물치·바위 거북 30마리', tip: DEEP }] },
};
// 그 2차 직업이 스킬 퀘스트로 배우는 액티브 스킬 id (Lv 35 · 2차가 아니면 null)
export const job2Active = (j2) => (j2 && Object.keys(JOB2_QUESTS).find((k) => SKILLS[k].j2 === j2)) || null;
// ── Lv 40 스킬 퀘스트 (2차 직업마다 하나 · 5단계 이야기 · 설계는 docs/Lv40_스킬_설계.md 16장) ──
// 퀘스트 하나로 Lv 40 스킬 둘을 배운다: 2단계를 마치면 패시브, 5단계에서 이끄는 고양이에게 말을 걸면 액티브 (열쇠는 그 액티브 스킬 id)
//   1 찾아가기(talk: 그 고양이에게 말 걸기) → 2 패시브다운 솜씨 → 3 액티브의 씨앗이 되는 솜씨 → 4 늪 필드보스(boss) → 5 보여 주기(show: 말 걸기 1 → 그 스킬 쓰기 2)
//   Lv 35 스킬 퀘스트를 마친 뒤 Lv 40 에 열린다. Player.js(단계)·jn(쌓은 양)·jv 를 이어 쓰고, 끝내면 Player.qd 에 id 를 적는다 (server/job2.js)
//   세는 몬스터는 깊은 곳 몬스터만 (LV40_KINDS: 늪 안쪽 · 사막 어귀). 사막이 안 열린 학생도 늪만으로 끝낼 수 있다
//   세는 법(by): Lv 35 것에 더해 taken 맞으며 버틴 피해 · hit 그 2차 무기로 맞힌 횟수 · crit 치명타 횟수 · dodge 피한 횟수 · mp 쓴 마나 · crowd 둘레 r m 안에 몬스터가 min 마리 넘게 있을 때 잡기
//     · heavy 한 대로 체력의 rate 넘게 깎기 · ailing 그 상태 이상(ail)에 걸린 몬스터 잡기 · buffed 그 버프(buff)를 켠 채 잡기 · back 백어택으로 마무리 · sung 내 노래를 듣는 사람이 잡기
//   보상: 단계마다 xp (모두 더해 Lv 40 레벨업 경험치 8000 = 스킬 하나에 절반씩). 이야기는 client/src/skill-tales.js LV40_TALES
// 처치를 알릴 때 화면이 함께 보내는 것 (kill 의 q: [둘레 몬스터 수, 걸려 있던 상태 이상 비트, 그 단계의 버프가 켜져 있나, 백어택으로 끝냈나])
export const AIL_BIT = { freeze: 1, shock: 2, bleed: 4, bind: 8 };
export const needsMob = (id) => id === 'iceNeedle'; // 겨눌 몬스터가 있어야 써지는 Lv 40 스킬: 5단계 '써 보기'를 고양이 곁(마을)에서 못 하니 안내를 달리 한다
export const LV40_KINDS = ['gamul', 'waegari', 'meok', 'geobuk', 'geomi', 'jangeo', 'dukkeobi', 'manyeon', 'yeou', 'jeongal', 'seonin', 'ttat', 'sorage'];
const DEEP40 = '깊은 곳 몬스터만 세요 (늪 버들 웅덩이·안개 수렁 · 사막 어귀)';
const BOSS40 = { dukkeobi: ['왕두꺼비', '늪 버들 웅덩이 남쪽 연잎 못'], manyeon: ['늪지기 만년필', '늪 안개 수렁 서쪽 끝 잉크 웅덩이'] };
// [액티브 id, 패시브 id, 고양이 털(shared/cats.js coat), 고양이 이름, 2단계, 3단계, 보스, 4단계 이름, 5단계 이름]
const LV40_ROWS = [
  ['taunt', 'steelArmor', 'russian', '러블',
    { by: 'taken', n: 6000, what: '무게 견디기: 깊은 곳 몬스터에게 맞으며 버틴 피해 6000', tip: '맞으면서 싸운 몬스터를 쓰러뜨리면 쌓여요' },
    { by: 'crowd', n: 25, min: 3, r: 6, what: '시선 모으기: 6m 안에 깊은 곳 몬스터 셋 이상이 있을 때 쓰러뜨리기 25번', tip: '몬스터를 여럿 모아 놓고 싸워요' },
    'dukkeobi', '뒤를 지키기', '방패 소리'],
  ['swiftness', 'flow', 'american', '아숏',
    { by: 'hit', n: 600, what: '손 데우기: 쌍검으로 깊은 곳 몬스터 맞히기 600번', tip: '쌍검을 들고 맞힌 것만 세요' },
    { by: 'quiet', n: 30, sec: 5, what: '발도 함께: 안 맞고 5초 안에 깊은 곳 몬스터 잡기 30번', tip: '첫 대를 맞힌 뒤 5초 안에 끝내요' },
    'dukkeobi', '늪에서 제일 빠른 것', '얼마나 빨라졌나'],
  ['greatCrash', 'tenacity', 'british', '브숏',
    { by: 'brawl', n: 35, what: '끝까지 젓기: 깊은 곳 몬스터에게 맞으면서 내가 가장 많이 때려 쓰러뜨리기 35번', tip: '한 대는 맞아야 세요' },
    { by: 'heavy', n: 30, rate: 0.4, what: '크게 한 번: 한 대로 깊은 곳 몬스터 체력의 40% 넘게 깎기 30번', tip: '강타나 대회전처럼 센 한 대를 노려요. 필드보스는 안 세요' },
    'manyeon', '먹물 솥 가르기', '호박 쪼개기'],
  ['multiShot', 'quickDraw', 'scottish', '스코',
    { by: 'chain', n: 20, gap: 8, what: '하품하기 전에: 깊은 곳 몬스터를 8초 안에 이어서 20마리 잡기', tip: '끊기거나 쓰러지면 처음부터예요' },
    { by: 'variety', kinds: ['gamul', 'waegari', 'meok', 'geobuk', 'geomi', 'jangeo', 'yeou', 'jeongal', 'seonin', 'ttat'], n: 30, per: 10, what: '셋에게 인사: 깊은 곳 몬스터 세 종류를 10마리씩', tip: '한 종류는 10마리까지만 세요' },
    'manyeon', '웅덩이 건너편', '세 번 안아 주기'],
  ['quickLoad', 'luckyShot', 'gray', '고등어',
    { by: 'crit', n: 80, what: '덤 기다리기: 깊은 곳 몬스터를 치명타로 맞히기 80번', tip: '치명타로 맞힌 몬스터를 쓰러뜨리면 쌓여요' },
    { by: 'chain', n: 20, gap: 6, what: '장전할 틈 없이: 깊은 곳 몬스터를 6초 안에 이어서 20마리 잡기', tip: '끊기거나 쓰러지면 처음부터예요' },
    'manyeon', '쉬지 않는 먹물', '진짜 되냥'],
  ['arrowBoom', 'hawk', 'abyssinian', '아비',
    { by: 'far', n: 30, min: 15, what: '매의 눈높이: 15m보다 멀리서 깊은 곳 몬스터 마무리하기 30번', tip: '마지막 한 대를 멀리서 쏴요' },
    { by: 'ailing', ail: 'bind', n: 25, what: '붙잡아 두기: 덫에 걸린 깊은 곳 몬스터 잡기 25번', tip: '덫에 묶여 있는 동안 쓰러뜨려요' },
    'dukkeobi', '땅과 하늘과 한가운데', '귀 막기'],
  ['flare', 'heatUp', 'blackcat', '나비',
    { by: 'multi', n: 25, min: 3, what: '크게 숨 쉬기: 한 번 터뜨려 깊은 곳 몬스터 셋 이상 맞히기 25번', tip: '몬스터가 모인 곳에 터뜨려요' },
    { by: 'far', n: 30, min: 10, what: '멀리 보내기: 10m보다 멀리서 깊은 곳 몬스터 마무리하기 30번', tip: '마지막 한 대를 멀리서 쏴요' },
    'dukkeobi', '길 잃지 않는 불씨', '다 컸다'],
  ['iceNeedle', 'chill', 'persian', '페르',
    { by: 'ailing', ail: 'freeze', n: 30, what: '녹기 전에: 얼어 있는 깊은 곳 몬스터 잡기 30번', tip: '얼어붙어 있는 동안 쓰러뜨려요' },
    { by: 'quiet', n: 30, sec: 6, what: '한 코에 모으기: 안 맞고 6초 안에 깊은 곳 몬스터 잡기 30번', tip: '첫 대를 맞힌 뒤 6초 안에 끝내요' },
    'manyeon', '먹물 얼리기', '바늘 보여 주기'],
  ['teslaBall', 'staticCharge', 'sphynx', '스핑',
    { by: 'ailing', ail: 'shock', n: 40, what: '옮는 찌릿: 감전된 깊은 곳 몬스터 잡기 40번', tip: '감전돼 있는 동안 쓰러뜨려요' },
    { by: 'near', n: 30, max: 5, what: '곁에 붙잡기: 5m 안에서 깊은 곳 몬스터 마무리하기 30번', tip: '마지막 한 대를 가까이 붙어서 쏴요' },
    'manyeon', '찌릿한 웅덩이', '떠 있는 걸로'],
  ['hack', 'inertia', 'bengal', '벵갈',
    { by: 'buffed', buff: 'haste', n: 40, what: '남은 힘: 쾌속을 켠 채 깊은 곳 몬스터 잡기 40번', tip: '쾌속이 켜져 있는 동안 쓰러뜨려요' },
    { by: 'brawl', n: 30, what: '한자리에서: 깊은 곳 몬스터에게 맞으면서 내가 가장 많이 때려 쓰러뜨리기 30번', tip: '한 대는 맞아야 세요' },
    'dukkeobi', '스무 걸음 갚기', '세어 주기'],
  ['clone', 'starMastery', 'korean', '코숏',
    { by: 'far', n: 30, min: 12, what: '모퉁이 도는 표창: 12m보다 멀리서 깊은 곳 몬스터 마무리하기 30번', tip: '마지막 한 대를 멀리서 던져요' },
    { by: 'dodge', n: 60, what: '남은 그림자: 깊은 곳 몬스터의 공격 피하기 60번', tip: '공격을 피한 몬스터를 쓰러뜨리면 쌓여요. 구르기로 피해도 돼요' },
    'manyeon', '먹물 위 두 그림자', '정체 밝히기'],
  ['insight', 'temper', 'norwegian', '노르',
    { by: 'ailing', ail: 'bleed', n: 40, what: '작은 상처 다섯: 출혈이 걸린 깊은 곳 몬스터 잡기 40번', tip: '치명타로 찌르면 출혈이 걸려요. 피를 흘리는 동안 쓰러뜨려요' },
    { by: 'back', n: 30, what: '감춘 데 찾기: 백어택으로 깊은 곳 몬스터 마무리하기 30번', tip: '등 뒤에서 찔러 끝내요' },
    'dukkeobi', '혹 사이 빈틈', '조용한 노르'],
  ['wish', 'plenty', 'ragdoll', '랙돌',
    { by: 'mp', n: 3000, what: '목마름 알기: 사냥터에서 마나 3000 쓰기', tip: '숲·늪·사막에서 스킬을 쓰면 쌓여요' },
    { by: 'cheer', n: 60, what: '빌어 주고 싶은 마음: 내 축복을 받고 깊은 곳 몬스터 60마리 잡기', tip: '나도 친구도 세요. 축복을 받은 여럿이 함께 잡으면 사람 수만큼 쌓여요' },
    'manyeon', '꽃밭의 먹물', '같이 빌기'],
  ['healSong', 'songMastery', 'cheese', '치즈',
    { by: 'sung', n: 60, what: '박자 맞추기: 내 노래를 들으며 깊은 곳 몬스터 60마리 잡기', tip: '용기의 노래·신속의 노래를 들려줘요. 나도 친구도 세요' },
    { by: 'heal', n: 8000, friend: 2, what: '아픈 데로 가는 노래: 숲·늪·사막에서 회복 스킬로 체력 8000 회복시키기', tip: '친구를 낫게 하면 두 배로 쌓여요. 다쳤을 때 써야 세요' },
    'dukkeobi', '울음보다 오래 남는 가락', '오늘은 내가 듣는다'],
  ['holyBless', 'lightAura', 'munchkin', '먼치킨',
    { by: 'kinds', kinds: ['gamul', 'meok', 'jeongal', 'manyeon'], n: 30, what: '까만 것 찾기: 어둠 속성 몬스터 30마리 (가물치 · 먹물 벼루 · 컴퍼스 전갈)', tip: '가물치와 먹물 벼루는 늪 버들 웅덩이에, 컴퍼스 전갈은 사막 어귀에 있어요' },
    { by: 'multi', n: 25, min: 3, what: '한 번에 환하게: 한 번 휘둘러 깊은 곳 몬스터 셋 이상 맞히기 25번', tip: '몬스터가 모인 곳에서 휘둘러요' },
    'manyeon', '늪에서 제일 까만 것', '커지는 것 보기'],
];
export const LV40_QUESTS = Object.fromEntries(LV40_ROWS.map(([id, passive, cat, who, s2, s3, boss, t4, t5]) => [id, { passive, cat, who, boss, steps: [
  { by: 'talk', n: 1, what: `찾아가기: ${who}에게 말 걸기`, tip: `${who}${/[가-힣]$/.test(who) && (who.charCodeAt(who.length - 1) - 0xac00) % 28 ? '은' : '는'} 마을 광장 둘레를 돌아다녀요. 가까이 가서 말을 걸어요` },
  { ...s2, xp: 1500, tip: `${s2.tip}. 마치면 ${SKILLS[passive].name} 패시브를 배워요${s2.by === 'mp' ? '' : `. ${DEEP40}`}` },
  { ...s3, xp: 1500, tip: `${s3.tip}${s3.by === 'heal' ? '' : `. ${DEEP40}`}` },
  { by: 'boss', mon: boss, n: 1, xp: 3000, what: `${t4}: 쓰러지지 않고 ${BOSS40[boss][0]} 잡기`, tip: `${BOSS40[boss][1]}에 있어요. 친구나 용병과 함께 잡아도 돼요. 싸우다 쓰러지면 다시 해야 해요` },
  { by: 'show', n: 2, xp: 2000, what: `${t5}: ${who}에게 말 걸고 ${SKILLS[id].name} 쓰기`, tip: `${who}에게 말을 걸면 ${SKILLS[id].name} 스킬을 배워요. ${needsMob(id) ? '몬스터를 겨누고' : '그 자리에서'} 한 번 써 봐요` },
] }]));
// 그 2차 직업의 Lv 40 스킬 퀘스트 id (= 그 액티브 스킬 id · 2차가 아니면 null)
export const job2Final = (j2) => (j2 && Object.keys(LV40_QUESTS).find((k) => SKILLS[k].j2 === j2)) || null;
// 끝낸 Lv 40 스킬 퀘스트 (서버 Player.qd: id 를 쉼표로)
export const doneList = (qd) => String(qd ?? '').split(',').filter((k) => Object.hasOwn(LV40_QUESTS, k));
// 지금 열린 Lv 40 스킬 퀘스트 id: 2차 직업 · Lv 40 · Lv 35 스킬을 배움 · 아직 안 끝냄 (아니면 null). sk: 배운 스킬 id 목록 · qd: 끝낸 퀘스트 id 목록
//   스킬을 이미 아는 학생(퀘스트가 생기기 전에 Lv 40 을 넘음)에게도 열린다: 이야기와 경험치를 받는다
export function lv40Open(j2, lv, sk = [], qd = []) {
  const id = job2Final(j2);
  return id && lv >= SKILLS[id].lv && sk.includes(job2Active(j2)) && !qd.includes(id) ? id : null;
}
// Lv 40 스킬 퀘스트로 받는 경험치 (단계마다 받는 것을 모두 더함)
export const lv40Xp = (id) => LV40_QUESTS[id].steps.reduce((a, s) => a + (s.xp ?? 0), 0);
export const SKILL_QUESTS = {
  strike: { by: 'hit', n: 50, need: 'club', needName: '나무 몽둥이' }, // 나무 몽둥이로 몬스터를 n 번 맞히기 (몬스터 레벨은 상관없음. 2026-12-27 전에는 Lv 4~7 몬스터 20마리)
  ...PASSIVE_QUESTS,
  whirl: { active: true }, volley: { active: true }, fireball: { active: true }, gale: { active: true }, bless: { active: true }, // ACTIVE_QUEST (있으면 knowsSkill 이 저절로 배우게 하지 않는다)
  ...JOB2_QUESTS,
  ...LV40_QUESTS, // Lv 40 액티브 (5단계) · 그 퀘스트 2단계에서 배우는 패시브는 lv40 에 퀘스트 id
  ...Object.fromEntries(Object.entries(LV40_QUESTS).map(([id, q]) => [q.passive, { lv40: id }])),
};
// 강타 퀘스트 단계 (서버 Player.qk): 1 몽둥이로 맞히기(qk = 맞힌 수, SKILL_QUESTS.strike.n 이 되면 강타를 배운다) → 2 단축키에 넣기 → 3 한 번 쓰기
// 배운 뒤에는 qk 가 단계 표시다. 강타를 배웠는데 qk 가 slot·use 가 아니면 다 마친 것 (단계가 생긴 2026-12-27 전에 배운 학생도)
export const STRIKE_QK = { slot: 251, use: 252, done: 253 };
export const strikeStep = (qk, sk) => (!sk.includes('strike') ? 1 : qk === STRIKE_QK.slot ? 2 : qk === STRIKE_QK.use ? 3 : 0); // 0 = 다 마침 · sk: 배운 스킬 id 목록
// 스킬 퀘스트 보상: 그 스킬 레벨 레벨업 경험치의 절반 (늘 같은 값. 2026-12-27 전에는 경험치가 없었다)
export const skillQuestXp = (id) => (LV40_QUESTS[id] ? lv40Xp(id) : Math.round(xpNeed(SKILLS[id].lv) * 0.5)); // Lv 40 퀘스트는 스킬 둘이라 단계마다 나눠 받는 것을 모두 더한 값
// Lv 20 직업 액티브 (회전베기·연사·파이어볼·질풍베기·축복): 그 직업의 1차 액티브 스킬 id (모험가는 null · 직업 강타는 빼고)
export const jobActive = (job) => (job && Object.keys(SKILLS).find((k) => SKILLS[k].type === 'active' && SKILLS[k].job === job && !SKILLS[k].j2 && SKILL_QUESTS[k]?.active)) || null;
// 직업 강타 (전직하면 저절로 배움): 직업 → 스킬 id
export const JOB_STRIKE = { warrior: 'slash', archer: 'pierceShot', mage: 'meditate', thief: 'upper', healer: 'heal' };
// 그 직업에게 보이는 스킬. j2: 2차 직업. 2차 무기를 들고 쓰면 그 2차 직업 모습으로 (JOB2_SKILLS, 세기는 그대로)
export function skillOf(id, job, j2 = '') {
  const s = SKILLS[id];
  const k = JOB2[j2]?.base === job ? JOB2_SKILLS[j2]?.[id] : null;
  return k ? { ...s, desc: `${s.desc}. ${JOB2[j2].name}: ${k.desc}`, weapons: { ...s.weapons, [JOB2[j2].tool]: k.anim } } : s;
}
// ── 2차 전직 (docs/2차_전직_설계.md) ──
// 1차 직업(base)으로 JOB2_LEVEL 이 되면 퀘스트가 열린다. 갈래 하나를 골라(Player.jq) 단계(Player.js)를 차례로 깬다
//   1·2단계: 그 직업다운 일을 n 만큼 (Player.jn 이 센다) · 3단계: 작업대에서 그 직업 무기 만들기 → 2차 직업(Player.j2)이 정해지고, 그 뒤에는 마을회관에서 돈을 내고 바꾼다 (shared/jobchange.js)
//   도중에는 몇 번이든 포기하고 다른 갈래로 바꿀 수 있다 (쌓은 것은 사라진다). Player.job 은 1차 직업 그대로 둔다
// steps[i]: by 무엇을 세는지 · n 얼마나 · what 할 일 · tip 도움말 · xp 그 단계를 마치면 받는 경험치
//   1·2단계는 아직 2차 무기·특성이 없으니 1차 직업 무기로 할 수 있는 일만. 깊은 숲·안개 늪 몬스터(필드보스 포함, 던전 몬스터는 안 셈)만 센다 (server/job2.js job2Kill)
//   2027-01-02: 안개 늪은 11장에서야 열리므로(Lv30~40) 2차 전직은 글도 몬스터도 무기 재료도 깊은 숲 것만으로 할 수 있게 했다 (늪에서 잡아도 1단계는 센다)
//   1단계는 어디서든 그 직업다운 솜씨 · 2단계는 그 직업다운 숲 몬스터 둘 · 3단계 무기 재료는 2단계에서 잡은 두 몬스터의 부산물 (shared/shop.js)
//   tank 함께 싸운 사람 가운데 내가 가장 많이 맞고 쓰러뜨림(혼자도 한 대는 맞아야) · boss 그 보스(mon)를 잡을 때 싸움 내내 쓰러지지 않음
//   chain gap 초 안에 이어서 쓰러뜨린 수(끊기거나 쓰러지면 처음부터) · kinds 정한 몬스터 · multi 공격 한 번에 min 마리 넘게 맞힘
//   far 마지막 한 대를 min m 보다 멀리서 · near 마지막 한 대를 max m 안에서 · nohit 한 대도 안 맞고 연달아(맞거나 쓰러지면 처음부터)
//   clean 그 몬스터에게 한 대도 안 맞고 쓰러뜨림 · quiet clean 이면서 그 몬스터와 싸움을 시작하고 sec 초 안에 쓰러뜨림 · make 작업대에서 무기 만들기
//   heal 힐로 회복시킨 체력(친구 것은 friend 배) · cheer 내 축복을 받은 사람(나·친구)이 때려 쓰러뜨림(사람마다 1) · brawl 맞으면서 내가 가장 많이 때려 쓰러뜨림
//   시험 서버 /job2 next 로 지금 단계를 넘길 수 있다
export const JOB2_LEVEL = 30;
// 텔레포트: 마법사가 2차 전직하면 Space 구르기 대신 방향키 쪽(없으면 보는 쪽)으로 dist m 를 순간이동한다 (마나 mp · 다시 쓰기까지 cool 초)
//   벽·나무·바위는 뚫지 못하고 그 앞까지만 간다. 서버는 텔레포트를 알린 뒤 한 번만 dist 만큼 더 움직이게 봐 준다 (server/index.js 'tp')
export const TELEPORT = { dist: 3.5, mp: 8, cool: 0.6 };
export const canTeleport = (job, j2) => job === 'mage' && !!j2;
// weapon: 무기 이름 (작업대에서 만드는 물건, 나무 ○○) · kind: 무기 종류 (쌍검·대검처럼 그 갈래가 드는 무기의 종류, 이름 없이)
export const JOB2 = {
  knight: { base: 'warrior', name: '기사', icon: '🛡️', weapon: '나무 검방패', kind: '검방패', hold: '한손검 + 방패', look: '앞에서 막아 주는 사람. 덜 아프게, 오래 버텨요',
    trait: '방패 막기', traitDesc: '앞에서 오는 공격을 가끔(25%) 방패로 막아 덜 아파요',
    tool: 'knightSword', atk: 18, // 손에 드는 2차 무기 (TOOLS) · 무기가 더해 주는 공격력 (돌검 +12 보다 한 단계 위)
    // 방패 막기 (2차 무기를 들고 있을 때만, 늘 저절로): 보는 쪽 ±arc 안에서 온 몬스터 공격을 chance 확률로 막아 take 만큼만 아프다
    block: { chance: 0.25, take: 0.3, arc: Math.PI / 3 },
    whirlHurt: 0.7, // 기사 회전베기: 방패를 몸에 붙이고 도는 동안 받는 피해 배수 (−30%)
    shove: 3, // 기사 강베기: 방패로 밀칠 때 앞쪽 몬스터가 밀려나는 세기 (보통 맞을 때 밀려나는 것의 배수)
    steps: [
      { by: 'tank', n: 30, xp: 1500, what: '앞장서기: 숲 몬스터에게 가장 많이 맞으며 버티기 30번', tip: '친구보다 앞에 서서 공격을 받아 내요. 혼자 잡아도 한 대는 맞아야 쌓여요' },
      { by: 'boss', mon: 'mulgam', n: 1, xp: 2500, what: '끝까지 지키기: 한 번도 쓰러지지 않고 물감통 대장 잡기', tip: '깊은 숲 이끼 골짜기 끝 웅덩이에 있어요' },
      { by: 'make', n: 1, what: '작업대에서 나무 검방패 만들기' },
    ] },
  dual: { base: 'warrior', name: '쌍검사', icon: '⚔️', weapon: '나무 쌍검', kind: '쌍검', hold: '양손에 검', look: '빠르게 몰아치는 사람. 작은 피해를 많이, 연달아',
    trait: '몰아치기', traitDesc: '쉬지 않고 맞힐수록 세져요 (최대 +30%) · 치명타 +5%p',
    // 2차 무기: tool 손에 드는 번호 이름(TOOLS) · mult 한 대 배수 · atk 더해 주는 공격력 · dura 내구도 · crit 2차 무기를 들면 치명타 확률 더하기
    // 기본 공격은 목검 1타를 오른손 → 왼손(좌우로 뒤집어) → 두 칼을 X자로 (TWIN1 → TWIN2 → TWIN3 → TWIN1 …), 목검보다 조금 빠르게
    tool: 'twinSword', toolName: '나무 쌍검', mult: 0.8, atk: 18, dura: 10000, crit: 0.05, traitReady: true, // traitReady: 특성이 실제로 붙음 (내 정보 창에 '아직 준비 중'을 떼고 보임)
    // 몰아치기: 맞힐 때마다 나에게 한 스택(최대 max), 스택마다 피해 +step. gap 초 안에 또 맞히면 이어지고(몬스터가 바뀌어도) 끊기면 모두 사라진다 (client/src/dual.js)
    rush: { step: 0.03, max: 10, gap: 5 },
    steps: [
      { by: 'chain', n: 15, gap: 8, xp: 1500, what: '쉬지 않는 칼날: 숲 몬스터를 8초 안에 이어서 15마리 잡기', tip: '끊기거나 쓰러지면 처음부터예요. 몬스터가 많은 숲 어귀가 좋아요' },
      { by: 'kinds', kinds: ['dotori', 'bandi'], n: 40, xp: 2500, what: '날쌘 놈 잡기: 도토리 다람쥐·반딧불이 40마리', tip: '깊은 숲 어귀와 반딧불 숲속에 있어요' },
      { by: 'make', n: 1, what: '작업대에서 나무 쌍검 만들기' },
    ] },
  // 대검사: tool 손에 드는 2차 무기 · mult 한 대 배수 · atk 더해 주는 공격력 · dura 내구도 (TOOL_DURABILITY 아래에서 WEAPON_MULT·TOOL_DURABILITY 에 넣는다)
  //   특성 묵직한 날: pierce 몬스터 방어력을 무시하는 몫 · flinch 맞은 몬스터가 움찔해 공격이 늦어지는 시간(초) · move 걷는 빠르기 배수 (2차 무기를 들고 있을 때)
  //   강베기·회전베기는 대검으로 못 쓴다: 한손검(목검)을 들었을 때만 (JOB2_SKILLS.great 비어 있음)
  //   스킬 세기는 목검과 같은 기준이다: 대검 한 대 배수(mult 2.8)는 기본 공격에만 붙는다 (client/src/great.js)
  //   ready: 특성이 실제로 돌아간다 (내 정보 창에 '아직 준비 중' 을 떼는 표시)
  great: { base: 'warrior', name: '대검사', icon: '🗡️', weapon: '나무 대검', kind: '대검', hold: '두손 대검', look: '한 방이 묵직한 사람. 느리지만 넓고 세게',
    tool: 'greatSword', mult: 2.8, atk: 18, dura: 10000, pierce: 0.3, flinch: 0.3, move: 0.95, ready: true,
    trait: '묵직한 날', traitDesc: '방어력을 30% 뚫고, 맞은 몬스터가 움찔해요 · 대신 조금 느리게 걸어요',
    steps: [
      { by: 'multi', n: 20, min: 3, xp: 1500, what: '한 번에 여럿: 한 번 휘둘러 숲 몬스터 셋 이상 맞히기 20번', tip: '몬스터가 모인 곳에서 휘둘러요' },
      { by: 'kinds', kinds: ['gosum', 'saseum'], n: 35, xp: 2500, what: '단단한 껍질 부수기: 가시 고슴도치·큰 사슴벌레 35마리', tip: '고슴도치는 깊은 숲 어귀에, 큰 사슴벌레는 반딧불 숲속에 있어요. 사슴벌레는 아주 단단해요' },
      { by: 'make', n: 1, what: '작업대에서 나무 대검 만들기' },
    ] },
  // 궁사 (docs/2차_전직_궁수_설계.md 2-1): 장궁은 활 동작·화살을 그대로 쓰고(WEAPON_BASE) 아래 숫자만 다르다 (bowSpec)
  //   range 화살이 날아가는 거리(m) · speed 화살 빠르기(m/초) · draw 시위를 끝까지 당기는 데 걸리는 시간 배수
  //   far 먼 과녁: 쏜 자리에서 from m 보다 멀리 맞히면 1m 마다 per 씩, max 까지 피해가 세진다 (farMult)
  //   한 대 1.5배 · 1.3배 오래 당김 → 시간당 피해는 활의 1.05배쯤 + 먼 과녁
  long: { base: 'archer', name: '궁사', icon: '🏹', weapon: '나무 장궁', kind: '장궁', hold: '커다란 장궁', look: '멀리서 한 발. 느리지만 멀리, 세게',
    tool: 'longBow', toolName: '나무 장궁', mult: 1.5, atk: 18, dura: 10000, ready: true,
    range: 30, speed: 32, draw: 1.3, far: { from: 10, per: 0.02, max: 0.2 },
    trait: '먼 과녁', traitDesc: '멀리서 맞힐수록 세져요 (10m부터, 최대 +20%)',
    steps: [
      { by: 'far', n: 30, min: 15, xp: 1500, what: '먼 과녁: 15m보다 멀리서 숲 몬스터 마무리하기 30번', tip: '마지막 한 대를 멀리서 쏴요' },
      { by: 'kinds', kinds: ['bueong', 'bandi'], n: 35, xp: 2500, what: '날개 떨어뜨리기: 부엉이·반딧불이 35마리', tip: '깊은 숲 이끼 골짜기와 반딧불 숲속에 있어요' },
      { by: 'make', n: 1, what: '작업대에서 나무 장궁 만들기' },
    ] },
  // 석궁수 (docs/2차_전직_궁수_설계.md 2-2): 당기기 없이 누르고 있으면 rate 초마다 한 발 · 탄창 mag 발을 다 쓰면 reload 초 장전
  //   range·speed 는 bowSpec (짧고 빠르게) · 단단한 볼트: 몬스터 방어력의 defIgnore 만큼 무시 · 맞으면 push 배 더 밀림. 화살 대신 볼트(BOLTS)를 쓴다
  cross: { base: 'archer', name: '석궁수', icon: '🎯', weapon: '나무 석궁', kind: '석궁', hold: '두 손 석궁', look: '가까이서 쉴 새 없이. 사거리는 짧고 빠르게',
    tool: 'crossbow', toolName: '나무 석궁', mult: 0.9, atk: 18, dura: 10000, ready: true,
    range: 13, speed: 34, fall: 1, rate: 0.35, mag: 6, reload: 1, defIgnore: 0.25, push: 1.5,
    trait: '단단한 볼트', traitDesc: '볼트가 방어력을 25% 뚫고, 몬스터를 더 멀리 밀어내요',
    steps: [
      { by: 'near', n: 30, max: 5, xp: 1500, what: '물러서지 않기: 5m 안에서 숲 몬스터 마무리하기 30번', tip: '마지막 한 대를 가까이 붙어서 쏴요' },
      { by: 'kinds', kinds: ['gosum', 'saseum'], n: 35, xp: 2500, what: '단단한 껍질 뚫기: 가시 고슴도치·큰 사슴벌레 35마리', tip: '고슴도치는 깊은 숲 어귀에, 큰 사슴벌레는 반딧불 숲속에 있어요. 사슴벌레는 아주 단단해요' },
      { by: 'make', n: 1, what: '작업대에서 나무 석궁 만들기' },
    ] },
  // 화염술사 (docs/2차_전직_마법사_설계.md 2-1): 2차 무기는 나무 스태프 (숯 가지 끝의 소용돌이 불꽃, 시안: flamestaff-samples.js 다)
  //   지팡이 동작·마법 볼을 그대로 쓰고(WEAPON_BASE) 세기·내구도만 다르다. 파이어볼은 지팡이로만
  //   패시브 불꽃 마력 (anyWeapon: 무기 상관없이 늘): 기본 공격(마법 볼)이 불 속성(el) · 불 속성 공격력(elemAtk) +30% ·
  //   불 속성 공격을 맞히면 화상(STATUS.burn)을 건다 — 확률·시간은 불 속성 공격력이 높을수록, 몬스터 화염 내성(fireRes)이 높을수록 (burnRoll)
  flame: { base: 'mage', name: '화염술사', icon: '🔥', weapon: '나무 스태프', kind: '스태프', hold: '긴 스태프', look: '넓게 태우는 사람. 몰려 있는 무리를 한꺼번에',
    tool: 'flameStaff', toolName: '나무 스태프', mult: 1.6, atk: 18, dura: 10000,
    el: 'fire', elemAtk: { fire: 0.3 }, burn: true, anyWeapon: true, ready: true, traitReady: true,
    trait: '불꽃 마력', traitDesc: '기본 공격이 불이 되고 불 공격 +30% · 맞히면 가끔 화상을 걸어요',
    steps: [
      { by: 'multi', n: 20, min: 3, xp: 1500, what: '한꺼번에 태우기: 한 방에 숲 몬스터 셋 이상 맞히기 20번', tip: '몬스터가 모인 곳에 쏴요' },
      { by: 'kinds', kinds: ['dotori', 'beoseot', 'ikki'], n: 40, xp: 2500, what: '풀 태우기: 도토리 다람쥐·버섯 지우개·이끼 나무자 40마리', tip: '깊은 숲 어귀와 이끼 골짜기의 풀 몬스터예요. 불에 약해요' },
      { by: 'make', n: 1, what: '작업대에서 나무 스태프 만들기' },
    ] },
  // 빙결술사 (docs/2차_전직_마법사_설계.md 2-2): 2차 무기는 나무 마법책 (왼손에 펼쳐 든 참나무 책, 시안: frostbook-samples.js 바)
  //   패시브 서리 마력 (anyWeapon: 무기 상관없이 늘): 기본 공격이 날카로운 얼음 조각(얼음 속성 el) · 얼음 속성 공격력(elemAtk) +30% ·
  //   얼음 속성 공격을 맞히면 빙결(STATUS.freeze)을 건다 — 확률·시간은 얼음 속성 공격력이 높을수록, 몬스터 빙결 내성(iceRes)이 높을수록 (freezeRoll)
  //   기본 공격 동작은 지팡이 마법 볼을 오른손으로 그대로 (서리 폭풍은 다음에)
  frost: { base: 'mage', name: '빙결술사', icon: '❄️', weapon: '나무 마법책', kind: '마법책', hold: '왼손에 펼친 책', look: '얼려서 묶어 두는 사람. 느리게 하고 꽁꽁 얼린다',
    tool: 'frostBook', toolName: '나무 마법책', mult: 1.6, atk: 18, dura: 10000,
    el: 'ice', elemAtk: { ice: 0.3 }, freeze: true, anyWeapon: true, ready: true, traitReady: true,
    trait: '서리 마력', traitDesc: '기본 공격이 얼음 조각이 되고 얼음 공격 +30% · 맞히면 가끔 몬스터를 얼려요',
    steps: [
      { by: 'clean', n: 30, xp: 1500, what: '다가오지 못하게: 한 대도 안 맞고 숲 몬스터 잡기 30번', tip: '멀리서 쏘고 물러나며 싸워요' },
      { by: 'kinds', kinds: ['gaeguri', 'neukdae'], n: 40, xp: 2500, what: '달려드는 놈 막기: 개굴이·숲 늑대 40마리', tip: '깊은 숲 이끼 골짜기와 반딧불 숲속에 있어요. 늑대는 늘 둘이 함께 다녀요' },
      { by: 'make', n: 1, what: '작업대에서 나무 마법책 만들기' },
    ] },
  // 전격술사 (docs/2차_전직_마법사_설계.md 2-3): 2차 무기는 나무 팔찌 (두 손목에 찬 나무 고리 두 겹 한 쌍, 시안: thunderband-samples.js 라)
  //   기본 공격 '전격' (ZAP): 팔찌를 차고 공격하면 손끝에서 대상까지 번개가 이어지고, 이어진 동안 여러 번 맞는다 (전기 속성). 대상은 하나뿐 (여럿을 잇는 것은 체인 라이트닝)
  //   꾹 누르면 계속 내뿜고, 몬스터에게 맞으면 끊긴다. 패시브 전류: 전기 속성 공격력 +30% · 전기 속성으로 맞히면 감전(STATUS.shock, shockRoll · 전기 내성 elecRes)
  //   천둥 소나기(2차 액티브)는 다음에
  // 로그 (도적 2차): 단도는 단검 동작·연속 베기를 그대로 쓰고(WEAPON_BASE) 더 빠르게 벤다
  //   swing 단도로 단검 베기를 하는 빠르기 · 특성 질풍: move 걷는 빠르기 · aspd 베는 빠르기 (단도를 들었을 때)
  //   haste 가속: 몬스터를 맞힐 때마다 베는 빠르기가 step 씩, max 까지 오르고 gap 초 동안 못 맞히면 풀린다
  rogue: { base: 'thief', name: '로그', icon: '🌪️', weapon: '나무 단도', kind: '단도', hold: '한손 단도', look: '누구보다 빠르게 달리고, 쉴 새 없이 베는 사람',
    tool: 'windDagger', toolName: '나무 단도', mult: 0.7, atk: 18, dura: 10000, ready: true, traitReady: true,
    swing: 1.3, move: 1.15, aspd: 1.15, haste: { step: 0.02, max: 0.2, gap: 2 },
    // 단도 5~8타 (기본 공격 4타에서 이어짐): power 한 번 맞힐 때 세기 배수 · hits 맞히는 횟수
    // wide 강타처럼 앞쪽 넓게 · dash 질풍베기처럼 앞으로 내달리는 거리(m) · width 지나온 길에서 맞는 좌우 폭(m)
    combo: [{ power: 1.0, hits: 1, wide: true }, { power: 1.1, hits: 1, wide: true }, { power: 0.3, hits: 5 }, { power: 2.0, hits: 1, dash: 2.5, width: 0.8 }],
    trait: '질풍', traitDesc: '걷기·베기 +15% · 쉬지 않고 맞힐수록 베기가 더 빨라져요 (최대 +20%)',
    steps: [
      { by: 'chain', n: 20, gap: 6, xp: 1500, what: '쉬지 않는 손: 숲 몬스터를 6초 안에 이어서 20마리 잡기', tip: '끊기거나 쓰러지면 처음부터예요' },
      { by: 'kinds', kinds: ['dotori', 'bandi'], n: 35, xp: 2500, what: '날쌘 놈 잡기: 도토리 다람쥐·반딧불이 35마리', tip: '깊은 숲 어귀와 반딧불 숲속에 있어요' },
      { by: 'make', n: 1, what: '작업대에서 나무 단도 만들기' },
    ] },
  // 닌자 (도적 2차, docs/2차_전직_도적_설계.md): 표창을 들고 다니며 던진다. 표창은 허리의 단도와 한 세트 무기: 따로 세거나 채우지 않고 맞힐 때 무기 내구도만 닳는다
  //   range 표창이 날아가는 거리(m) · speed 빠르기(m/초) · throws 기본 공격 1~3타 (모두 표창을 쥔 오른손으로 한 장씩): power 세기 배수 · speed 날아가는 빠르기 배수
  //   특성 그림자: 표창을 들면 회피치 avoidMul 배 · 이동 속도 move 배
  ninja: { base: 'thief', name: '닌자', icon: '🥷', weapon: '나무 표창', kind: '표창', hold: '손에 쥔 표창', look: '날쌔게 뛰어다니며 멀리서 표창을 던지는 사람. 잘 피하는 대신 몸은 약함',
    tool: 'shuriken', toolName: '나무 표창', mult: 0.8, atk: 18, dura: 10000, ready: true, traitReady: true,
    range: 11, speed: 22, avoidMul: 1.2, move: 1.15,
    // 대시 공격 (달리다 공격): 허리 단도로 dash m 를 내달리며 지나온 길 폭 width m 의 몬스터를 power 배로 한 번 벤다 (몬스터를 뚫고 지나간다)
    dash: { power: 1.6, hits: 1, dash: 4, width: 0.8 },
    step: { dist: 4, time: 0.14, mp: 8 }, // 회피(Space, 달릴 때만): 구르기 대신 time 초 만에 dist m 를 순식간에 내달린다 (그동안은 구르기처럼 안 맞는다). 마나 mp 를 쓰고, 모자라면 그냥 구른다
    dive: { power: 1.5, hits: 1, dash: 3.6, width: 0.9, raise: 0.05, time: 0.15 }, // 트리플 점프 공격: raise 초 떠 있다가 time 초 만에 dash m 를 대각선으로 내려가며 벤다 (지나온 길 전체가 맞는다)
    // roll: 날아가는 표창 판이 기우는 각 (라디안, 손을 뿌린 길을 따라): 1타 옆으로 채기 → 눕혀서 · 2타 오른 귀 옆에서 왼쪽 아래로 → 비스듬히 · 3타 머리 위에서 내리꽂기 → 세워서 (바퀴처럼 앞으로 돈다)
    throws: [{ n: 1, power: 1, roll: 0 }, { n: 1, power: 1.1, roll: -0.8 }, { n: 1, power: 1.6, speed: 1.6, roll: Math.PI / 2 }], // 3타: 머리 위에서 더 빠르고 세게
    trait: '그림자', traitDesc: '회피치 +20% · 이동 속도 +15%',
    steps: [
      { by: 'nohit', n: 15, xp: 1500, what: '맞지 않기: 한 대도 안 맞고 숲 몬스터 15마리 연달아 잡기', tip: '맞으면 처음부터예요. 구르기로 피하면 괜찮아요' },
      { by: 'kinds', kinds: ['beoseot', 'gaeguri'], n: 35, xp: 2500, what: '높이 뛰는 놈 잡기: 버섯 지우개·개굴이 35마리', tip: '깊은 숲 어귀와 이끼 골짜기에 있어요' },
      { by: 'make', n: 1, what: '작업대에서 나무 표창 만들기' },
    ] },
  // 어쌔신 (도적 2차, docs/2차_전직_도적_설계.md · 설계 중): 나무 나이프를 사시미칼처럼 바로 쥐고 쑤시듯 찌른다
  //   지금은 무기와 기본 공격 3타만. 특성·스킬·전직 단계는 아직 정하지 않아 단계는 임시 (로그와 같은 틀)
  assassin: { base: 'thief', name: '어쌔신', icon: '🔪', weapon: '나무 나이프', kind: '나이프', hold: '바로 쥔 나이프', look: '조용히 다가가 칼끝으로 깊숙이 찌르는 사람',
    tool: 'woodKnife', toolName: '나무 나이프', mult: 0.8, atk: 18, dura: 10000, ready: true, traitReady: true,
    // 특성 급소 (나이프를 들었을 때): crit 치명타 확률 더하기 · critDmg 치명타 피해 배수 더하기 · back 몬스터 등 뒤에서 찌르면 피해 배수 (backArc: 몬스터 정면에서 이 각(도) 넘게 뒤면 등 뒤)
    //   치명타가 나면 출혈(STATUS.bleed)을 건다
    crit: 0.15, critDmg: 0.3, back: 1.3, backArc: 110,
    backKeep: 0.7, // 백어택으로 시작한 연속 찌르기: 마지막 백어택 뒤 이 초 안에 또 맞히면 몬스터가 돌아봤어도 백어택으로 친다 (맞으면 때린 쪽을 돌아보므로)
    backStun: 0.15, // 백어택을 맞은 몬스터가 순간 굳는 시간 (초): 걷기·공격·동작이 멈춘다 (섀도 스텝은 2타까지 더 길게, SKILLS.assassinStep.stun)
    // 그림자 걸음 (나이프로 대시·점프·더블 점프 공격): 마나 mp 를 쓰고, 공격하지 않고 앞쪽 range m 안, 보는 쪽 좌우 cone 도 안에서 가장 가까운 몬스터 등 뒤로 time 초 동안 미끄러져 간다
    slip: { range: 6, cone: 50, time: 0.28, mp: 8 }, // mp: 미끄러질 때 드는 마나 (모자라면 미끄러지지 않고 평소대로)
    trait: '급소', traitDesc: '치명타 +15%, 치명타 피해 +30% · 등 뒤에서 찌르면 피해 +30% (백어택) · 치명타가 나면 출혈',
    steps: [
      { by: 'quiet', n: 25, sec: 5, xp: 1500, what: '소리 없이: 안 맞고 5초 안에 숲 몬스터 잡기 25번', tip: '첫 대를 맞힌 뒤 5초 안에 끝내요' },
      { by: 'kinds', kinds: ['bueong', 'neukdae'], n: 35, xp: 2500, what: '숨은 사냥꾼 잡기: 부엉이·숲 늑대 35마리', tip: '깊은 숲 이끼 골짜기와 반딧불 숲속에 있어요' },
      { by: 'make', n: 1, what: '작업대에서 나무 나이프 만들기' },
    ] },
  storm: { base: 'mage', name: '전격술사', icon: '⚡', weapon: '나무 팔찌', kind: '팔찌', hold: '두 손목에 찬 팔찌', look: '쉴 새 없이 지지는 사람. 여러 번 맞히고 저리게',
    tool: 'stormBand', toolName: '나무 팔찌', mult: 1.6, atk: 18, dura: 10000,
    el: 'electric', elemAtk: { electric: 0.3 }, shock: true, anyWeapon: true, ready: true, traitReady: true,
    trait: '전류', traitDesc: '기본 공격이 번개가 되어 여러 번 맞혀요 · 전기 공격 +30% · 맞히면 가끔 감전 (감전되면 전기에 더 아파요)',
    steps: [
      { by: 'chain', n: 15, gap: 8, xp: 1500, what: '쉬지 않는 번개: 숲 몬스터를 8초 안에 이어서 15마리 잡기', tip: '끊기거나 쓰러지면 처음부터예요' },
      { by: 'kinds', kinds: ['gaeguri', 'bueong'], n: 40, xp: 2500, what: '젖은 놈 지지기: 개굴이·부엉이 40마리', tip: '축축한 깊은 숲 이끼 골짜기에 있어요. 개굴이는 전기에 약해요' },
      { by: 'make', n: 1, what: '작업대에서 나무 팔찌 만들기' },
    ] },
  // 사냥꾼 (docs/2차_전직_사냥꾼_설계.md): 사냥 활은 나무 활 그대로(사거리·빠르기) · 한 대 0.95배 · 사냥개가 내 화살이 마지막으로 맞힌 몬스터(표적)를 따로 문다
  //   dog: bite 내 공격력 몇 배로 · every 몇 초마다 · reach 물 수 있는 거리(m) · chase 표적이 나와 이만큼 넘게 멀어지면 그만 · leash 나와 이만큼 넘게 떨어지면 돌아옴 · warp 이만큼 넘으면 내 곁으로 순간 이동 · sitAfter 내가 서 있으면 몇 초 뒤 앉음
  hunt: { base: 'archer', name: '사냥꾼', icon: '🐕', weapon: '나무 사냥활', kind: '사냥활', hold: '사냥활과 허리 키트', look: '도구와 개로 사냥감을 몰아 잡는 사람',
    tool: 'huntBow', toolName: '나무 사냥활', mult: 0.95, atk: 18, dura: 10000, ready: true, traitReady: true,
    dog: { bite: 0.6, every: 1, reach: 0.9, chase: 12, leash: 10, warp: 20, sitAfter: 3, walk: 2.6, run: 6.5 },
    trait: '사냥개', traitDesc: '켜 두고 사냥활을 들면 사냥개가 따라다녀요 · 내 화살이 마지막으로 맞힌 몬스터를 물어요',
    steps: [
      { by: 'variety', kinds: ['dotori', 'gosum', 'beoseot', 'gaeguri', 'bueong', 'ikki', 'saseum', 'bandi', 'neukdae'], n: 25, per: 5, xp: 1500, what: '흔적 쫓기: 숲 몬스터 다섯 종류를 5마리씩', tip: '여러 몬스터를 골고루 잡아요. 한 종류는 5마리까지만 세요' },
      { by: 'kinds', kinds: ['neukdae', 'bueong'], n: 30, xp: 2500, what: '늑대·부엉이 사냥: 숲 늑대·부엉이 30마리', tip: '늑대는 반딧불 숲속에서 늘 둘이 다니고, 부엉이는 이끼 골짜기에 있어요' },
      { by: 'make', n: 1, what: '작업대에서 나무 사냥활 만들기' },
    ] },
  // 힐러 2차 셋 (docs/2차_전직_힐러_설계.md). 1단계는 1차 힐러의 힐·축복·십자가로 그 갈래의 특성을 미리 해 보는 일
  priest: { base: 'healer', name: '사제', icon: '✨', weapon: '나무 십장', kind: '십장', hold: '긴 십장', look: '낫게 하고 지켜 주는 사람. 뒤에서 친구들의 체력을 채워요',
    tool: 'crossStaff', mult: 0.8, atk: 18, dura: 10000, ready: true, traitReady: true,
    trait: '치유의 오라', traitDesc: '5초마다 나와 10m 안의 파티 친구들의 체력이 조금씩 회복돼요 · 십장 공격력이 셀수록 많이 회복해요',
    aura: { every: 5, range: 10, heal: 0.3 }, // 치유의 오라: every 초마다 십장 공격력 × heal (Lv 30 약 19). 사제가 여럿이어도 가장 센 것 하나만 (server/healer.js)
    steps: [
      { by: 'heal', n: 5000, friend: 2, xp: 1500, what: '보살피는 손: 깊은 숲에서 힐로 체력 5000 회복시키기', tip: '친구를 낫게 하면 두 배로 쌓여요. 다쳤을 때 써야 세요' },
      { by: 'kinds', kinds: ['beoseot', 'bandi'], n: 35, xp: 2500, what: '괴롭히는 놈 쫓기: 버섯 지우개·반딧불이 35마리', tip: '친구를 중독시키고 찌릿하게 만드는 몬스터예요. 깊은 숲 어귀와 반딧불 숲속에 있어요' },
      { by: 'make', n: 1, what: '작업대에서 나무 십장 만들기' },
    ] },
  bard: { base: 'healer', name: '음유시인', icon: '🎵', weapon: '나무 하프', kind: '하프', hold: '두 손으로 안은 하프', look: '노래로 친구를 세게 하는 사람. 함께 싸울수록 빛나요',
    tool: 'woodHarp', mult: 0.75, atk: 18, dura: 10000, ready: true, traitReady: true,
    wave: { range: 7, speed: 10, hits: 3, r: 0.8 }, // 기본 공격 '울림': 앞으로 range m 나아가는 음파. 가운데에서 r m 안의 몬스터를 hits 마리까지 뚫고 지나간다 · speed m/초
    trait: '신나는 가락', traitDesc: '나와 10m 안의 파티 친구들의 공격력·공격 속도·이동 속도가 올라요 · 하프 공격력이 셀수록 많이 올라요',
    aura: { every: 2, hold: 3.5, range: 10, atk: 0.09, aspd: 0.00125, move: 0.00125, max: { aspd: 0.12, move: 0.12 } }, // 신나는 가락: 하프 공격력 × 이만큼 (Lv 30 공격력 +5.8 · 속도 +8%, max 까지). 서버가 every 초마다 듣는 학생에게 알리고, 화면은 hold 초 동안 켜 둔다. 여럿이어도 가장 센 것 하나만 (server/healer.js)
    steps: [
      { by: 'cheer', n: 40, xp: 1500, what: '힘을 북돋우기: 내 축복을 받고 숲 몬스터 40마리 잡기', tip: '나도 친구도 세요. 축복을 받은 여럿이 함께 잡으면 사람 수만큼 쌓여요' },
      { by: 'kinds', kinds: ['gaeguri', 'bueong'], n: 35, xp: 2500, what: '시끄러운 놈 잡기: 개굴이·부엉이 35마리', tip: '둘 다 깊은 숲 이끼 골짜기에 있어요' },
      { by: 'make', n: 1, what: '작업대에서 나무 하프 만들기' },
    ] },
  exorcist: { base: 'healer', name: '성전사', icon: '🔨', weapon: '나무 메이스', kind: '메이스', hold: '한 손 메이스', look: '메이스 하나로 패고 다니는 싸움꾼. 때릴수록 체력이 차요',
    tool: 'woodMace', mult: 0.8, atk: 18, dura: 10000, ready: true, traitReady: true,
    trait: '성령 회복', traitDesc: '메이스로 때릴 때마다 준 피해의 12%만큼 체력이 차요 · 메이스 공격은 느리지만 맞아도 끊기지 않아요 · 최대 체력이 50%, 방어력이 40% 늘어요',
    hp: 1.5, def: 1.4, // 딜탱: 최대 체력 · 레벨 방어력 배수 (방어구 몫은 빼고). 패시브 없는 전사만큼 버틴다
    drain: { rate: 0.12, cap: 0.15 }, // 성령 회복: 준 피해 × rate 만큼 회복. 한 번 휘둘러 여럿을 쳐도 최대 체력의 cap 까지
    steps: [
      { by: 'brawl', n: 30, xp: 1500, what: '맞아도 멈추지 않기: 숲 몬스터에게 맞으면서 내가 가장 많이 때려 쓰러뜨리기 30번', tip: '한 대는 맞아야 세요. 힐로 버티며 끝까지 때려요' },
      { by: 'kinds', kinds: ['bueong', 'saseum'], n: 35, xp: 2500, what: '어둠 몰아내기: 부엉이·큰 사슴벌레 35마리', tip: '깊은 숲 이끼 골짜기와 반딧불 숲속에 있어요' },
      { by: 'make', n: 1, what: '작업대에서 나무 메이스 만들기' },
    ] },
};
// ── 상태 이상 ── (docs/2차_전직_마법사_설계.md 0장. 화상 · 빙결)
// 몬스터 체력은 때린 화면이 셈하므로 상태도 화면에서 돈다: 건 화면이 1초마다 화상 피해를 보내고(monHit), 다른 화면은 표시·방어력 감소만
// burn 화상: time 초(기본) 동안 tick 초마다 건 사람 공격력의 dmg 배 · 방어력 def 만큼 덜 받음 · chance 거는 확률(기본)
// freeze 빙결: time 초(기본) 동안 꼼짝 못 함 (걷기·공격·동작이 멈추고 밀리지도 않음) · chance 거는 확률(기본). 피해는 없음
//   시간은 min ~ max 로 자른다
export const STATUS = {
  burn: { name: '화상', icon: '🔥', color: '#ff7a2e', time: 4, tick: 1, dmg: 0.15, def: 0.2, chance: 0.2, min: 0.5, max: 8 },
  freeze: { name: '빙결', icon: '🧊', color: '#8fdcff', time: 1.6, chance: 0.15, min: 0.3, max: 3 },
  // shock 감전: 걸린 동안 전기 속성 피해를 dmg 만큼 더 받는다 (전격은 여러 번 맞히니 한 번마다 확률은 낮게)
  // bleed 출혈 (어쌔신 특성 급소): 치명타로 걸린다. time 초 동안 tick 초마다 건 사람 공격력 × dmg 피해 (다시 걸면 시간만 새로)
  //   학생에게 걸리면 (가시·발톱·이빨 스킬): tick 초마다 건 몬스터 공격력 × dmg (방어력·내성만큼 덜)
  bleed: { name: '출혈', icon: '🩸', color: '#d8323c', time: 5, tick: 1, dmg: 0.12 },
  //   학생에게 걸리면 (반딧불이·찌릿 장어 스킬): 걸음이 move 배로 느려지고, 그동안 전기 속성 스킬을 dmg 만큼 더 아프게 맞는다
  shock: { name: '감전', icon: '⚡', color: '#ffd21a', time: 2.5, chance: 0.06, min: 0.5, max: 5, dmg: 0.25, move: 0.8 },
  // poison 중독 (학생, 버섯 지우개 포자): time 초 동안 tick 초마다 건 몬스터 공격력 × (dmg × 몇 번째) — 오래 둘수록 세진다 (0.04 → 0.08 → … 합 0.6배)
  //   보스(왕두꺼비 독 안개)가 걸면: tick 초마다 건 보스 공격력 × bossDmg 만큼 닳는다 (체력이 1 아래로는 안 닳음)
  poison: { name: '중독', icon: '☠️', color: '#7bd23f', time: 5, tick: 1, dmg: 0.04, bossDmg: 0.1 },
  // stun 기절 (몬스터: 기사 패링 · 학생: 찌릿 장어 스킬): time 초 동안 행동불능 — 걷지도, 공격·스킬도 못 함 (하던 공격·스킬은 끊김). 빙결과 달리 동작은 흐르고 머리 위에 별이 돈다
  stun: { name: '기절', icon: '💫', color: '#ffe066', time: 1 },
  // slow 느려짐 (학생, 몬스터 스킬·꿀 웅덩이): 걷기가 느려진다 (배수는 client main.js HONEY_SLOW). 발밑에 꿀빛 방울
  slow: { name: '느려짐', icon: '🍯', color: '#f2b53a' },
  // 보스가 학생에게 거는 상태 이상 (client/src/monsters/forestboss.js onStatus → main.js bossStatusMe). 중독·출혈도 보스가 건다 (위 poison · bleed)
  // dizzy 어질어질 (대왕 다람쥐 도토리): 걷는 방향이 좌우로 비틀거린다
  dizzy: { name: '어질어질', icon: '🌀', color: '#b79cf0' },
  // blind 시야 가림 (만년필 먹물 방울 · 물감통 뿌리기): 화면 가장자리에 먹물이 번져 잘 안 보인다
  //   time: 몬스터 스킬(사막여우 모래 뿌리기)로 걸릴 때의 시간. 보스는 저마다 초를 준다
  blind: { name: '시야 가림', icon: '🌫', color: '#5a6478', time: 2 },
  // slip 미끄러짐 (설산: 눈토끼의 하얀 줄 · 얼어붙은 자리): time 초 동안 얼음판 위처럼 가던 쪽으로 밀린다 (shared/mountain.js MOUNT_ICE · client main.js iceStep)
  slip: { name: '미끄러짐', icon: '🧊', color: '#9fdcf5', time: 1 },
};
// 학생에게 걸려 친구 화면에도 보이는 상태 (서버 'status' 메시지가 이 이름만 전한다). 몬스터 스킬 st (shared/monskill.js) · 보스 상태 이상 (forestboss.js) 로 걸린다
export const PLAYER_STATUS = ['stun', 'slow', 'bleed', 'shock', 'poison', 'dizzy', 'blind', 'slip'];
// 화염 내성 (0 ~ 0.9): 화상이 걸릴 확률과 시간을 이만큼 줄인다. 불 몬스터 0.6 · 물 몬스터 0.3 · 필드보스·던전 보스 0.4 (더 큰 쪽)
export const BOSS_KINDS = new Set(['chul', 'aegom', 'akeo', 'manyeon', 'dukkeobi', 'sorage', 'julja', 'sphinx', 'silo', 'ilgak', 'maemeo', 'gaemi', 'parao', 'oncheon', 'yeonyong', 'mulgam', 'udu', 'daram', 'eomgom']);
// 처형 (SKILLS.execute): 남은 체력이 이 값 이하면 처형할 수 있다 · hpMax: 몬스터 전체 체력 · atk: 내 한 대 공격력
export const executeAt = (hpMax, atk, boss = false) => Math.max(hpMax * (boss ? SKILLS.execute.bossCut : SKILLS.execute.hpCut), atk * SKILLS.execute.atkCut);
export const monEls = (kind) => { const m = MONSTERS[kind]; return m ? [m.el ?? 'neutral', ...(m.el2 ? [m.el2] : [])] : []; }; // 몬스터 속성 하나 또는 둘
const elRes = (table, kind, el) => Math.max(table[el] ?? 0, table[MONSTERS[kind]?.el2] ?? 0); // 이중 속성이면 더 잘 버티는 쪽
export const FIRE_RES_EL = { fire: 0.6, water: 0.3 };
export const fireRes = (kind, el = MONSTERS[kind]?.el) => Math.min(0.9, Math.max(MONSTERS[kind]?.fireRes ?? elRes(FIRE_RES_EL, kind, el), BOSS_KINDS.has(kind) ? 0.4 : 0));
// 화상 굴리기: fireAtk 불 속성 공격력(0.445 = +44.5%) · res 화염 내성 → { chance, time } (불 속성 공격력이 높을수록 잘·오래, 내성이 높을수록 덜·짧게)
export function burnRoll(fireAtk = 0, res = 0) { return statusRoll(STATUS.burn, fireAtk, res); }
// 빙결 내성 (0 ~ 0.9): 빙결이 걸릴 확률과 시간을 이만큼 줄인다. 얼음 몬스터 0.6 · 물 몬스터 0.2 · 필드보스·던전 보스 0.5 (더 큰 쪽)
export const ICE_RES_EL = { ice: 0.6, water: 0.2 };
export const iceRes = (kind, el = MONSTERS[kind]?.el) => Math.min(0.9, Math.max(MONSTERS[kind]?.iceRes ?? elRes(ICE_RES_EL, kind, el), BOSS_KINDS.has(kind) ? 0.5 : 0));
// 빙결 굴리기: iceAtk 얼음 속성 공격력 · res 빙결 내성 → { chance, time } (화상과 같은 셈)
// chill: 한기(빙결술사 Lv 40)를 배웠으면 확률·시간이 늘고 시간 한도도 SKILLS.chill.cap 초로
export function freezeRoll(iceAtk = 0, res = 0, chill = false) { const C = SKILLS.chill; return chill ? statusRoll(STATUS.freeze, iceAtk, res, C.odds, C.last, C.cap) : statusRoll(STATUS.freeze, iceAtk, res); }
export const FREEZE_MAX = Math.max(STATUS.freeze.max, SKILLS.chill.cap); // 서버가 믿어 주는 가장 긴 빙결 (초)
// 전기 내성 (0 ~ 0.9): 감전이 걸릴 확률과 시간을 이만큼 줄인다. 전기 몬스터 0.6 · 땅 몬스터 0.6 (전기를 막는다) · 따로 정한 몬스터는 MONSTERS elecRes · 필드보스·던전 보스 0.5 (더 큰 쪽)
export const ELEC_RES_EL = { electric: 0.6, ground: 0.6 };
export const elecRes = (kind, el = MONSTERS[kind]?.el) => Math.min(0.9, Math.max(MONSTERS[kind]?.elecRes ?? elRes(ELEC_RES_EL, kind, el), BOSS_KINDS.has(kind) ? 0.5 : 0));
// 감전 굴리기: elecAtk 전기 속성 공격력 · res 전기 내성 → { chance, time } (화상·빙결과 같은 셈)
export function shockRoll(elecAtk = 0, res = 0) { return statusRoll(STATUS.shock, elecAtk, res); }
// 정전기 (전격술사 Lv 40): 감전이 곁의 적에게 번질 확률. 그 적의 전기 내성(res)만큼 줄어든다
export const shockJump = (res = 0) => SKILLS.staticCharge.jump * (1 - Math.min(0.9, Math.max(0, res)));
// 열기(화염술사 Lv 40)를 배운 사람의 폭발 반지름 배수
export const burstWide = (knows = false) => (knows ? SKILLS.heatUp.wide : 1);
// 상태 이상 굴리기: 속성 공격력이 높을수록 잘·오래, 내성이 높을수록 덜·짧게
// odds · last: 패시브가 곱하는 확률·시간 배수 · max: 시간 한도
function statusRoll(B, atk, res, odds = 1, last = 1, max = B.max) {
  const up = 1 + Math.max(0, atk), cut = 1 - Math.min(0.9, Math.max(0, res));
  return { chance: Math.min(1, B.chance * up * cut * odds), time: Math.min(max, Math.max(B.min, B.time * up * cut * last)) };
}
// 활 종류마다 다른 숫자 (나무 활·돌촉 활은 ARROW 그대로, 장궁은 JOB2.long)
export const bowSpec = (tool) => {
  const j = JOB2_TOOL[tool];
  const range = j?.range ?? ARROW.range, speed = j?.speed ?? ARROW.speed;
  // fall: 화살이 떨어지는 빠르기 배수. 사거리 끝까지 날아가는 시간이 길면 덜 떨어지게 해, 끝에서 떨어진 높이가 나무 활과 같다 (땅에 먼저 꽂히지 않게)
  const fall = ((ARROW.range / ARROW.speed) / (range / speed)) ** 2;
  return { range, speed, draw: j?.draw ?? 1, fall: j?.fall ?? fall }; // 석궁은 fall 을 따로 (짧게 곧게)
};
// 먼 과녁: 그 무기로 d m 떨어진 곳을 맞혔을 때 피해 배수 (특성이 없는 무기는 1)
export const farMult = (tool, d) => {
  const f = JOB2_TOOL[tool]?.far;
  return f ? 1 + Math.min(f.max, Math.max(0, d - f.from) * f.per) : 1;
};
// 2차 직업이 2차 무기를 들고 쓰는 전사 스킬 모습 (세기·마나·대기 시간은 그대로, 동작과 덤 효과만 다르다)
// 기사는 없음: 강베기·회전베기는 한손검(목검)을 들었을 때만 쓰고, 검방패를 들면 못 쓴다 (2026-12-09)
// 회전베기는 대검·쌍검에도 없다: 한손검(목검)을 들었을 때만 (2026-12-10)
export const JOB2_SKILLS = {
  // 대검사·쌍검사도 없음: 강베기도 한손검(목검)을 들었을 때만 쓰고, 대검·쌍검을 들면 못 쓴다 (2026-12-22)
  great: {},
  dual: {},
  // 화염술사: 나무 스태프로도 명상 (파이어볼은 지팡이로만, 2026-12-11)
  flame: {
    meditate: { anim: ANIM.STRIKE_STAFF, desc: '스태프로도 명상할 수 있어요' },
  },
  frost: {
    meditate: { anim: ANIM.STRIKE_STAFF, desc: '마법책으로도 명상할 수 있어요' },
  },
  storm: {
    meditate: { anim: ANIM.STRIKE_STAFF, desc: '팔찌로도 명상할 수 있어요' },
  },
  // 로그: 단도로도 올려베기 · 질풍베기
  ninja: {}, // 닌자도 도적 스킬(올려베기·질풍베기)을 쓰지 않는다 (단검 동작이 없다)
  rogue: {}, // 로그는 도적 스킬(올려베기·질풍베기)을 쓰지 않는다: 단도 전용 어썰트만
  // 힐러 2차도 없음: 힐·축복은 나무 십자가를 들었을 때만 쓰고, 2차 무기 셋을 들면 못 쓴다 (2026-12-23)
  priest: {},
  bard: {},
  exorcist: {},
  // 궁수 2차(궁사…): 관통 화살·연사는 없음. 무기 종류 '활'(SKILLS 의 weapons.bow)을 들었을 때만 쓴다 (2026-12-11). 2차 무기는 2차 액티브(차지샷 등)만
};
// 2차 무기 → 그 2차 직업 데이터 (JOB2[…] 에 tool 이 있는 것만)
export const JOB2_TOOL = Object.fromEntries(Object.values(JOB2).filter((j) => j.tool).map((j) => [j.tool, j]));
// 그 1차 직업이 고를 수 있는 2차 직업 id 들 (없으면 빈 목록 · 만드는 중인 것(soon)은 뺀다)
export const job2Options = (job) => (job ? Object.keys(JOB2).filter((k) => JOB2[k].base === job && !JOB2[k].soon) : []);
// 2차 전직 퀘스트가 열렸는지 (1차 직업 · 레벨 · 아직 2차가 아님)
export const job2Open = (job, lv, j2 = '') => !j2 && lv >= JOB2_LEVEL && job2Options(job).length > 0;
// ── 훈련소 퀘스트 ── 직업·스킬 퀘스트는 훈련소에서 받아야 쌓인다 (서버 Player.tq 에 받은 것을 쉼표로: 'strike,job,ironSkin')
// 지금 할 수 있는 퀘스트 id: 'job' 전직 · 'job2' 2차 전직 · 나머지는 스킬 id (강타 · 다음 패시브 · Lv 20 액티브 · Lv 35 2차 액티브). sk: 배운 스킬 id 목록
// qk: 강타 퀘스트 단계 (주면 배운 뒤 단축키·써 보기 단계가 남은 강타도 넣는다) · qd: 끝낸 Lv 40 스킬 퀘스트 id 목록
export function trainQuests({ lv, job = '', j2 = '', sk = [], qk = 0, qd = [] }) {
  const skill = (id) => id && lv >= SKILLS[id].lv && !sk.includes(id);
  return [
    (skill('strike') || strikeStep(qk, sk) > 1) && 'strike',
    !job && lv >= JOB_LEVEL && 'job',
    ...[passiveId(job, sk), jobActive(job)].filter(skill).sort((a, b) => SKILLS[a].lv - SKILLS[b].lv),
    job2Open(job, lv, j2) && 'job2',
    skill(job2Active(j2)) && job2Active(j2),
    lv40Open(j2, lv, sk, qd),
  ].filter(Boolean);
}
export const questList = (tq) => String(tq ?? '').split(',').filter((k) => k === 'job' || k === 'job2' || Object.hasOwn(SKILLS, k));
// 직업 이름 (2차가 있으면 '전사 › 기사')
export const jobTitle = (job, j2 = '') => `${(JOBS[job] ?? JOBS['']).name}${JOB2[j2] ? ` › ${JOB2[j2].name}` : ''}`;
// 회전베기에 맞는지: 도는 사람 둘레 SKILLS.whirl.radius m 안이면 어느 쪽이든 맞는다
export const inWhirl = (ax, az, bx, bz) => Math.hypot(bx - ax, bz - az) <= SKILLS.whirl.radius;
// 질풍베기에 맞았는지: 다 내달린 자리(a, 보는 쪽 rot)에서 지나온 길 len m 를 거슬러, 길 옆 SKILLS.gale.width m 안 (앞으로는 0.9m 더)
export function inGale(ax, az, rot, bx, bz, len = SKILLS.gale.dist, width = SKILLS.gale.width) {
  const dx = bx - ax;
  const dz = bz - az;
  const ahead = dx * Math.sin(rot) + dz * Math.cos(rot);
  const side = dx * Math.cos(rot) - dz * Math.sin(rot);
  return ahead > -len - 0.3 && ahead < 0.9 && Math.abs(side) < width;
}
// 스킬을 아는지: 퀘스트로 배운 것(sk · 직업 스킬은 지금 그 직업일 때만: 직업을 바꿔도 sk 에는 남아 있다) 이거나, 퀘스트가 없는 직업 스킬이면 그 직업으로 그 레벨이 됐는지
// j2: 2차 직업. 2차 직업 액티브(SKILLS[…].j2)는 그 2차 직업이어야 안다
export const knowsSkill = (id, sk, job, lv, j2 = '') => (sk.includes(id) && (!SKILLS[id]?.job || SKILLS[id].job === job) && (!SKILLS[id]?.j2 || SKILLS[id].j2 === j2)) || (!SKILL_QUESTS[id] && !!SKILLS[id]?.job && SKILLS[id].job === job && lv >= SKILLS[id].lv && (!SKILLS[id].j2 || SKILLS[id].j2 === j2) && !SKILLS[id].later); // later: 아직 배울 수 없는 스킬
// 강타에 맞는지: 보통 휘두르기보다 멀리·넓게 (앞쪽 1.8m · 좌우 약 69°)
export function inStrike(ax, az, rot, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  if (Math.hypot(dx, dz) > 1.8) return false;
  const d = Math.atan2(dx, dz) - rot;
  return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 1.2;
}
// 난도질에 맞는지: 강타와 같은 폭으로 더 멀리 (앞쪽 SKILLS.hack.reach m)
export function inHack(ax, az, rot, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  if (Math.hypot(dx, dz) > SKILLS.hack.reach) return false;
  const d = Math.atan2(dx, dz) - rot;
  return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < SKILLS.hack.arc;
}
export const PICK_REACH = 2.2; // 과일나무 둘레에서 이만큼 안이면 흔들 수 있음 (m)
export const SHAKE_MAX = 3; // 나무 한 그루를 흔들 수 있는 횟수 (모든 나무, 모두가 함께 씀). 다 흔들면 SHAKE_RESET 초 뒤에 다시 3번
export const SHAKE_RESET = 600; // 10분
export const SHAKE_DROP = [3, 4]; // 과일나무를 흔들면 떨어지는 개수 (이 사이에서 무작위, 남은 것보다 많이는 안 떨어짐)
export const GRAB_REACH = 1.3; // 땅에 떨어진 과일을 주울 수 있는 거리 (m)
export const DROP_LIFE = 180; // 떨어진 물건이 땅에 남아 있는 시간 (초), 지나면 사라짐

// ── 낚시 ──
// 희귀도: weight 입질 확률(상대값) · react 찌가 쏙 들어간 뒤 G를 눌러야 하는 시간(초)
// 흔할수록 자주 물고, 누를 시간이 넉넉해서 잡기 쉽다
export const RARITY = {
  common: { name: '흔함', stars: 1, weight: 60, react: 1.0 },
  uncommon: { name: '보통', stars: 2, weight: 28, react: 0.8 },
  rare: { name: '희귀', stars: 3, weight: 10, react: 0.6 },
  legend: { name: '전설', stars: 4, weight: 2, react: 0.45 },
};
// 물고기: where 강(river)·바다(sea)·숲 샘(creek)·늪(swamp)·오아시스(oasis) · price 상점에서 팔 값(희귀할수록 비쌈) · size 몸 길이 비율 · color 몸 색
// FISH_ALL 은 모든 물고기(낚기·가방), FISH 는 도감·박물관·칭호에서 세는 것: 사막이 닫혀 있으면 오아시스 물고기는 뺀다 ('모두 잡기'가 못 채우는 목록이 되지 않게)
export const FISH_ALL = [
  { id: 'medaka', name: '송사리', where: 'river', rarity: 'common', price: 40, size: 0.45, color: 0xb9c7a4 },
  { id: 'dace', name: '피라미', where: 'river', rarity: 'common', price: 60, size: 0.6, color: 0x9fc0d8 },
  { id: 'crucian', name: '붕어', where: 'river', rarity: 'common', price: 80, size: 0.7, color: 0xb59a62 },
  { id: 'catfish', name: '메기', where: 'river', rarity: 'uncommon', price: 300, size: 1.0, color: 0x6f6a5c },
  { id: 'carp', name: '잉어', where: 'river', rarity: 'uncommon', price: 250, size: 1.0, color: 0xd98b3e },
  { id: 'sweetfish', name: '은어', where: 'river', rarity: 'rare', price: 900, size: 0.75, color: 0xcfe0e6 },
  { id: 'trout', name: '무지개송어', where: 'river', rarity: 'rare', price: 1200, size: 0.95, color: 0xe59aa8 },
  { id: 'sturgeon', name: '철갑상어', where: 'river', rarity: 'legend', price: 5000, size: 1.5, color: 0x5d6f7a },
  { id: 'anchovy', name: '멸치', where: 'sea', rarity: 'common', price: 30, size: 0.4, color: 0xc4d6e2 },
  { id: 'mackerel', name: '고등어', where: 'sea', rarity: 'common', price: 120, size: 0.8, color: 0x4f86a8 },
  { id: 'scad', name: '전갱이', where: 'sea', rarity: 'common', price: 100, size: 0.7, color: 0x9ab2bf },
  { id: 'puffer', name: '복어', where: 'sea', rarity: 'uncommon', price: 350, size: 0.6, color: 0xe8d27a },
  { id: 'flatfish', name: '광어', where: 'sea', rarity: 'uncommon', price: 400, size: 1.0, color: 0x9a8565 },
  { id: 'clownfish', name: '흰동가리', where: 'sea', rarity: 'rare', price: 1000, size: 0.5, color: 0xf08a3c },
  { id: 'tuna', name: '참치', where: 'sea', rarity: 'rare', price: 2000, size: 1.6, color: 0x34567a },
  { id: 'whaleshark', name: '고래상어', where: 'sea', rarity: 'legend', price: 8000, size: 2.2, color: 0x56708a },
  // 깊은 숲 샘(FOREST_SPRINGS)의 계곡 물고기 (where 'creek')
  { id: 'minnow', name: '버들치', where: 'creek', rarity: 'common', price: 90, size: 0.5, color: 0xa8a070 },
  { id: 'chubb', name: '갈겨니', where: 'creek', rarity: 'common', price: 110, size: 0.6, color: 0x9fb8a0 },
  { id: 'kkeokji', name: '꺽지', where: 'creek', rarity: 'uncommon', price: 400, size: 0.75, color: 0x6a7a50 },
  { id: 'swiri', name: '쉬리', where: 'creek', rarity: 'uncommon', price: 450, size: 0.6, color: 0xd8c890 },
  { id: 'masu', name: '산천어', where: 'creek', rarity: 'rare', price: 1500, size: 0.95, color: 0xb0a0c8 },
  { id: 'lenok', name: '열목어', where: 'creek', rarity: 'rare', price: 1800, size: 1.1, color: 0xc08a70 },
  { id: 'eoreumchi', name: '어름치', where: 'creek', rarity: 'legend', price: 7000, size: 1.2, color: 0x8a9aa8 },
  // 안개 늪 깊은 웅덩이(SWAMP_MAP.pools)의 늪 물고기 (where 'swamp')
  { id: 'loach', name: '미꾸라지', where: 'swamp', rarity: 'common', price: 90, size: 0.5, color: 0x8a7a4a },
  { id: 'paradisefish', name: '버들붕어', where: 'swamp', rarity: 'common', price: 110, size: 0.55, color: 0x7a9a6a },
  { id: 'bagrid', name: '동자개', where: 'swamp', rarity: 'uncommon', price: 420, size: 0.8, color: 0xc0a050 },
  { id: 'swampeel', name: '드렁허리', where: 'swamp', rarity: 'uncommon', price: 450, size: 0.9, color: 0x6a5a3a },
  { id: 'eel', name: '뱀장어', where: 'swamp', rarity: 'rare', price: 1600, size: 1.1, color: 0x4a5a4a },
  { id: 'mandarinfish', name: '쏘가리', where: 'swamp', rarity: 'rare', price: 1700, size: 0.95, color: 0xb0a060 },
  { id: 'goldmandarin', name: '황쏘가리', where: 'swamp', rarity: 'legend', price: 7500, size: 1.1, color: 0xf0c040 },
  // 모래바람 사막 오아시스(shared/desert.js OASES)의 물고기 (where 'oasis')
  { id: 'gudgeon', name: '모래무지', where: 'oasis', rarity: 'common', price: 140, size: 0.55, color: 0xd9bf86 },
  { id: 'tilapia', name: '틸라피아', where: 'oasis', rarity: 'uncommon', price: 580, size: 0.85, color: 0x8fa6ae },
  { id: 'lungfish', name: '폐어', where: 'oasis', rarity: 'rare', price: 2200, size: 1.25, color: 0x8a6f52 },
  { id: 'arowana', name: '금룡어', where: 'oasis', rarity: 'legend', price: 9500, size: 1.3, color: 0xf2b632 },
  // 눈꽃 설산 거울 얼음 호수의 얼음 구멍(shared/mountain.js FISH_HOLES)에서만 낚는 물고기 (where 'ice')
  { id: 'smelt', name: '빙어', where: 'ice', rarity: 'common', price: 190, size: 0.4, color: 0xd6e6ee },
  { id: 'char', name: '곤들매기', where: 'ice', rarity: 'uncommon', price: 760, size: 0.8, color: 0x7f9a8a },
  { id: 'snowtrout', name: '눈송어', where: 'ice', rarity: 'rare', price: 2900, size: 1.05, color: 0xe8eef6 },
  { id: 'rainbowsmelt', name: '무지개 빙어', where: 'ice', rarity: 'legend', price: 12000, size: 0.55, color: 0xb8a0f0 },
];
export const FISH = FISH_ALL.filter((f) => (f.where !== 'oasis' || DESERT_READY) && (f.where !== 'ice' || MOUNT_READY));
export const FISH_BY_ID = Object.fromEntries(FISH_ALL.map((f) => [f.id, f]));
// 물속 그림자 몸길이(m) ↔ 물고기 크기: 큰 그림자면 큰 물고기
export const shadowLen = (size) => 0.45 + size * 0.45;
export const sizeOfShadow = (len) => (len - 0.45) / 0.45;
// 그 물(강·바다)에서 그림자 하나를 고른다: 희귀도를 먼저(흔할수록 잘 나옴), 그 희귀도 물고기 중 하나 (rand: 0~1 함수)
export function rollFish(where, rand = Math.random) {
  const pool = FISH_ALL.filter((f) => f.where === where);
  const rarities = [...new Set(pool.map((f) => f.rarity))];
  let roll = rand() * rarities.reduce((t, r) => t + RARITY[r].weight, 0);
  let rarity = rarities[rarities.length - 1];
  for (const r of rarities) { roll -= RARITY[r].weight; if (roll < 0) { rarity = r; break; } }
  const choices = pool.filter((f) => f.rarity === rarity);
  return choices[Math.floor(rand() * choices.length)];
}
// 찌에 다가온 그림자 크기(size)에 맞는 물고기: 크기가 비슷한(±0.3) 물고기 중 희귀도 비율대로, 없으면 가장 비슷한 것
export function fishForShadow(where, size, rand = Math.random) {
  const pool = FISH_ALL.filter((f) => f.where === where);
  let near = pool.filter((f) => Math.abs(f.size - size) <= 0.3);
  if (!near.length) {
    const best = Math.min(...pool.map((f) => Math.abs(f.size - size)));
    near = pool.filter((f) => Math.abs(f.size - size) - best < 0.05);
  }
  let roll = rand() * near.reduce((t, f) => t + RARITY[f.rarity].weight, 0);
  for (const f of near) { roll -= RARITY[f.rarity].weight; if (roll < 0) return f; }
  return near[near.length - 1];
}
export const NOTICE = { dist: 3.0, angle: 40, after: [1.5, 3.0] }; // 알아채는 거리(입에서 m)·입 방향에서 벌어진 각도(도)·찌가 떨어진 뒤 알아채기 시작하는 때(초)
export const CAST_REACH = 1.3; // 물가(강둑·바닷가)에서 이만큼 안에 서 있어야 던질 수 있음 (m)
// 낚시 흐름: 찌가 물에 들어가면 물고기가 다가와(APPROACH) 입으로 찌를 4~5번 톡톡 건드리다가(NIBBLES, 찌가 살짝 까딱)
// 마지막에 덥석 물어 찌가 쏙 들어간다(입질). 그때 react 초 안에 G를 눌러야 잡힌다 (톡톡 건드릴 때 누르면 놀라 도망감)
export const FISH_APPROACH = 3.4; // 알아챈 뒤 찌 앞까지 오는 시간 (초): 멈칫하며 돌아서기(LURE_HESITATE) + 천천히 헤엄쳐 오기
export const LURE_HESITATE = 0.9; // 알아채고 속도를 줄이며 찌 쪽으로 돌아서는 시간 (초)
export const NIBBLE_GAP = [1.1, 2.0]; // 톡톡 건드리는 사이 (초)
export const BITE_AFTER = [1.0, 2.0]; // 마지막 톡 뒤 덥석 물기까지 (초)
export const NIBBLE_MS = 260; // 톡 한 번에 입을 찌에 댔다 떼는 빠르기 (클수록 천천히, ms)
export const REEL_SLACK = 0.3; // 인터넷이 늦게 닿는 만큼 봐주는 시간 (초)
// 이 자리에서 낚시할 수 있는 물: 'river' · 'sea' · null (강둑·바닷가 가까이에 서 있어야 함)
const oasisDist = (x, z) => Math.min(...OASES.map((o) => Math.hypot(x - o.x, z - o.z) - o.water)); // 오아시스 물가까지 (물 안은 음수)
const holeDist = (x, z) => Math.min(...FISH_HOLES.map((o) => Math.hypot(x - o.x, z - o.z) - FISH_HOLE_R)); // 얼음낚시 구멍 가장자리까지 (구멍 안은 음수)
export function waterNear(x, z) {
  if (z < ROOMS_Z) return null; // 집 안 (바다 너머라 바다로 잘못 셈)
  if (inMount(x, z)) return holeDist(x, z) < CAST_REACH ? 'ice' : null; // 눈꽃 설산: 호수의 얼음 구멍에서만
  if (inDesert(x, z)) return oasisDist(x, z) < CAST_REACH ? 'oasis' : null; // 모래바람 사막 오아시스
  if (inSwamp(x, z)) return SWAMP_MAP.pools.some((p) => Math.hypot(x - p.x, z - p.z) - p.r < CAST_REACH) ? 'swamp' : null; // 안개 늪 깊은 웅덩이: 늪 물고기
  if (inForest(x, z)) return FOREST_SPRINGS.some((sp) => Math.hypot(x - sp.x, z - sp.z) - sp.water < CAST_REACH) ? 'creek' : null; // 깊은 숲 샘: 계곡 물고기
  if (inField(x, z)) return Math.hypot(x - FIELD_POND.x, z - FIELD_POND.z) - FIELD_POND.r < CAST_REACH ? 'river' : null; // 들판 연못: 민물고기(강과 같은 물고기)
  const river = Math.min(Math.abs(z - riverCenterZ(x)) - RIVER_HALF_WIDTH, lakeDist(x, z)); // 호수도 민물
  const sea = shoreN(x, z) - islandN(x, z);
  if (river < CAST_REACH && river <= sea) return 'river';
  if (sea < BEACH.walk + CAST_REACH) return 'sea';
  return null;
}

// 강·호수·바다(들판 연못)에서 m 안쪽인가 (물가에 걸쳐 보이면 안 되는 것을 놓을 때)
export function nearWater(x, z, m) {
  if (inMount(x, z)) return holeDist(x, z) < m;
  if (inDesert(x, z)) return oasisDist(x, z) < m;
  if (inSwamp(x, z)) return SWAMP_MAP.pools.some((p) => Math.hypot(x - p.x, z - p.z) - p.r < m);
  if (inForest(x, z)) return FOREST_SPRINGS.some((sp) => Math.hypot(x - sp.x, z - sp.z) - sp.water < m);
  if (inField(x, z)) return Math.hypot(x - FIELD_POND.x, z - FIELD_POND.z) - FIELD_POND.r < m;
  return Math.abs(z - riverCenterZ(x)) - RIVER_HALF_WIDTH < m || lakeDist(x, z) < m || shoreN(x, z) - islandN(x, z) < m;
}

// 찌가 떨어지는 곳: 캐릭터가 바라보는 쪽으로 이만큼 앞 (m, 낚싯대 모양과 맞춤)
export const BOB_AHEAD = 0.95 * 1.7;
// 찌가 떨어진 자리의 물: 'river' · 'sea' · null (물이 아니면 던질 수 없음)
export function waterAt(x, z) {
  if (z < ROOMS_Z) return null;
  if (inMount(x, z)) return holeDist(x, z) < -0.15 ? 'ice' : null;
  if (inDesert(x, z)) return oasisDist(x, z) < -0.15 ? 'oasis' : null;
  if (inSwamp(x, z)) return SWAMP_MAP.pools.some((p) => Math.hypot(x - p.x, z - p.z) < p.r - 0.15) ? 'swamp' : null;
  if (inForest(x, z)) return forestSpringAt(x, z, 0.15) ? 'creek' : null;
  if (inField(x, z)) return Math.hypot(x - FIELD_POND.x, z - FIELD_POND.z) < FIELD_POND.r - 0.15 ? 'river' : null;
  if (shoreN(x, z) - islandN(x, z) < 0.15) return 'sea'; // 물가(파도가 닿는 곳)부터 바다
  if (Math.abs(z - riverCenterZ(x)) < RIVER_HALF_WIDTH - 0.15) return 'river';
  if (lakeDist(x, z) < -0.15) return 'river'; // 호수 (민물)
  return null;
}

// 캐릭터 색 목록 (파스텔)
export const COLORS = [
  0xf4a7b9, 0xa7d8f4, 0xb8e6a1, 0xffd98e, 0xcdb4f0, 0xffb38a, 0x9ee3d4, 0xf7f08a,
];

// 시드 기반 난수 (항상 같은 지도를 만든다)
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 강: x에 따라 살짝 굽이치는 띠
export const RIVER_HALF_WIDTH = 1.9;
export const RIVER_BANK_CLEAR = 3.0; // 강가에서 이만큼은 꽃 없이 비워 둠 (낚시 자리)
export function riverCenterZ(x) {
  return -11 + 1.4 * Math.sin(x * 0.13) + 0.6 * Math.sin(x * 0.31 + 1.2);
}

// ── 자연 지형 (2026-11-29) ──
// 호수: 숲속 민물 (낚시는 강과 같은 민물고기). 둥근 모양에 물결치는 가장자리 · 못 들어감
export const LAKES = [
  { name: '동쪽 숲 호수', x: 66, z: -30, r: 9.5 },
  { name: '서쪽 숲 호수', x: -86, z: -40, r: 8 }, // 2026-12-19: 주택 마을이 넓어져 강 북쪽 숲으로 옮김 (예전 -92, 62)
  { name: '남쪽 연못', x: 26, z: 60, r: 5.5 },
  { name: '북쪽 연못', x: 20, z: -84, r: 5 }, // 2026-12-20: 천문대 산 중턱(-52, -97)에서 별 광장 북쪽 꽃밭 빈터로 옮김 (산 중턱 호숫가를 평평하게 깎으면 절벽이 생겨서)
];
// 그 방향의 호숫가까지 거리 (가운데에서)
export function lakeEdge(l, a) {
  return l.r * (1 + 0.12 * Math.sin(3 * a + l.x * 0.1) + 0.07 * Math.sin(5 * a + l.z * 0.1));
}
// (x, z) 에서 가장 가까운 호숫가까지 거리 (물 안은 음수)
export function lakeDist(x, z) {
  let best = Infinity;
  for (const l of LAKES) {
    const far = Math.hypot(x - l.x, z - l.z);
    if (far - l.r * 1.2 >= best) continue; // 물결친 가장자리는 r 의 1.19배까지라, 더 가까운 호수를 이미 찾았으면 각도를 셈하지 않는다
    const d = far - lakeEdge(l, Math.atan2(z - l.z, x - l.x));
    if (d < best) best = d;
  }
  return best;
}

// 꽃밭: 숲 사이 둥근 빈터에 꽃이 모여 핀다 (나무가 나지 않음)
export const MEADOWS = [
  { x: -60, z: -40, r: 7 }, { x: 62, z: 40, r: 6 }, { x: -18, z: 58, r: 6 }, { x: 86, z: -12, r: 6 },
  { x: -100, z: -72, r: 6 }, { x: 18, z: -86, r: 6 }, { x: -45, z: -60, r: 5 }, { x: 90, z: 55, r: 6 },
];
// (HILLS 는 아래에서 정하지만 이 함수는 나무를 심을 때 불린다)
const inMeadow = (x, z, margin = 0) => MEADOWS.some((m) => Math.hypot(x - m.x, z - m.z) < m.r + margin)
  || HILLS.some(([hx, hz, hr]) => Math.hypot(x - hx, z - hz) < hr * 0.3 + margin); // 언덕 꼭대기도 풀만 난 빈터

// 언덕: 숲에 솟은 둥근 언덕 [x, z, 반지름, 높이, 모양] (높이는 화면에만: 걷기·부딪힘은 평평한 땅처럼)
// 모양 { R0, R1, app, cap }: 산 (북서쪽 천문대 산, 2026-12-20). 반지름 28 은 숲 만들기(꼭대기 빈터)에 쓰여 그대로 두고, 높이만 따로 넓게 퍼진다
//   기슭까지 거리 R0(뒤쪽) ~ R1(오르는 쪽 app°, +x 에서 +z 쪽으로 잰 각) · 오르는 쪽(동쪽, 별 광장 쪽) 가장 가파른 곳 약 23° · 뒤쪽은 서쪽 숲 호수 둘레를 깎아도 절벽이 안 생기게 좁다 · cap: 꼭대기 뾰족한 정도
export const HILLS = [
  [75, -78, 30, 5.5], [-72, -80, 28, 16, { R0: 30, R1: 62, app: 20, cap: 0.1 }], [78, 80, 30, 5], [-75, 88, 26, 4.5],
  [102, 18, 18, 3.5], [-108, 0, 16, 3], [36, 96, 18, 3], [30, -102, 16, 3],
  [-32, -74, 12, 2.2], [58, 46, 12, 2], [-38, 74, 13, 2.2],
];

// 다리 (강을 건너는 곳): 지금은 가운데 하나. 동·서 다리는 학생들이 함께 짓는다 (PLOTS 의 bridgeW·bridgeE)
export const BRIDGE = { x: 0, halfWidth: 1.3 };

// 처음 나타나는 곳 (마을 광장 한가운데)
export const SPAWN = { x: 0, z: 0 }; // 광장 가운데(0, 3)에서 북쪽으로 3m 비킴: 가운데는 꾸밈 자리 (shared/decor.js, 2026-12-05)

// ── 마을 배치 (2026-11-29 새로 짬) ──
// 광장을 가운데 두고 큰길 네 갈래: 북쪽(다리 → 박물관 → 등대) · 남쪽(꽃집·마을회관 → 부두) · 서쪽(상점·공방 → 주택 마을) · 동쪽(작업장 → 과수원)
// 강 남쪽 서편은 사는 곳(집 터 30칸), 동편은 일하는 곳, 강 북쪽은 문화 구역, 나머지 숲은 재료를 캐는 곳
// 광장: 돌만 깔린 빈 마당. 분수·의자·가로등은 나중에 학생들이 지을 것이라 지금은 없다
// 2026-12-20 도시계획 (shared/town-plan.js): 광장을 반지름 8 → 13m 로 넓히고 가운데를 남쪽으로 2m. 숲 만들기는 예전 광장(OLD_PLAZA)으로 해서 나무·바위 자리가 그대로
export const PLAZA = { ...PLAZA_PLAN }; // 처음 나타나는 자리(SPAWN)와 따로
const OLD_PLAZA = { x: 0, z: 3, r: 8 };
export const PLAZA_PAVED = false; // 광장 돌바닥: 일단 꺼 둠 (모래 마당만). 다시 깔려면 true
export const inPlaza = (x, z, margin = 0) => Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + margin;

// 큰길·골목: 축에 나란한 네모 [x0, x1, z0, z1] (흙길, 나무가 나지 않고 땅을 팔 수 없다)
export const ROADS = [
  [-1.5, 1.5, -112, PLAZA.z - PLAZA.r + 0.5], // 북쪽 큰길: 광장 → 다리 → 박물관 → 등대
  [-1.5, 1.5, PLAZA.z + PLAZA.r - 0.5, 114], // 남쪽 큰길: 광장 → 마을회관 → 부두
  [-108, PLAZA.x - PLAZA.r + 0.5, 1.5, 4.5], // 서쪽 큰길 = 주택 마을 1번 길
  [PLAZA.x + PLAZA.r - 0.5, 58, 1.5, 4.5], // 동쪽 큰길: 광장 → 작업장 → 과수원
  [-108, -28.5, 17.5, 20.5], // 주택 마을 2번 길
  [-108, -11.5, 33.5, 36.5], // 주택 마을 3번 길
  [-108, -1.5, 49.5, 52.5], // 주택 마을 4번 길 (남쪽 큰길까지 이어진다)
  [-108, -11.5, 65.5, 68.5], // 주택 마을 5번 길
  [-108, -11.5, 81.5, 84.5], // 주택 마을 6번 길
  [-31.5, -28.5, -5, 97.5], // 주택 마을 동쪽 골목 (길을 모두 잇는다)
  [-62.5, -59.5, 1.5, 97.5], // 주택 마을 가운데 골목
  [-93.5, -90.5, 1.5, 84.5], // 주택 마을 서쪽 골목
  [-14.5, -11.5, 33.5, 97.5], // 주택 마을 동쪽 끝 골목 (3번 길 남쪽)
  [-50, -48, -9, 1.5], // 1번 길 → 서쪽 다리 (발판 끝 z -8.7 밑까지)
  [49, 51, -8.5, 1.5], // 동쪽 큰길 → 동쪽 다리 (발판 끝 z -8.2 밑까지)
  [-16.7, -11, 10, 13], // 마을회관 앞길: 광장 → 마을회관 문 (2026-12-20 줄 맞춤으로 마을회관을 미용실·옷가게 줄까지 물림)
]; // (옛 마을회관 앞 짧은 길은 마을회관을 옮기며 없앰)
// (some + 배열 풀어 쓰기는 느리다: 마을 땅을 만들 때 꼭짓점 36만 개마다 불려 0.24초가 들었다)
export function onRoad(x, z, margin = 0, roads = ROADS) {
  for (let i = 0; i < roads.length; i++) {
    const r = roads[i];
    if (x > r[0] - margin && x < r[1] + margin && z > r[2] - margin && z < r[3] + margin) return true;
  }
  return false;
}

// 흙길 가장자리에서 안으로 들어온 거리 (바깥은 음수, reach 보다 멀면 -Infinity): 땅에 길 가장자리를 또렷이 긋는 데 쓴다
export function roadIn(x, z, reach = 3) {
  let d = -Infinity;
  for (let i = 0; i < ROADS.length; i++) {
    const r = ROADS[i];
    if (x > r[0] - reach && x < r[1] + reach && z > r[2] - reach && z < r[3] + reach) d = Math.max(d, Math.min(x - r[0], r[1] - x, z - r[2], r[3] - z));
  }
  return d;
}

// 계획 길 (shared/town-plan.js PLAN_ROADS·PLAN_SQUARES): 마을회관 레벨(lv)이 되면 열린다. 숲은 처음부터 비워 두고(풀밭), 흙길은 열린 것만 칠한다
// 토막 [ax, az, bx, bz, 반너비, lv] · 둥근 광장은 길이 0 인 토막. 8m 칸마다 닿을 수 있는 토막만 모아 둔다 (땅 꼭짓점 36만 개마다 부른다)
const PLAN_SEGS = [
  ...PLAN_ROADS.flatMap((r) => { const pts = roadPath(r, 2); return pts.slice(1).map((b, i) => [...pts[i], ...b, r.w / 2, r.lv]); }),
  ...PLAN_SQUARES.map((q) => [q.x, q.z, q.x, q.z, q.r, q.lv]),
];
const SEG_CELL = 8, SEG_REACH = 3;
const segCells = new Map();
for (const g of PLAN_SEGS) {
  const reach = SEG_REACH;
  for (let cx = Math.floor((Math.min(g[0], g[2]) - g[4] - reach) / SEG_CELL); cx <= Math.floor((Math.max(g[0], g[2]) + g[4] + reach) / SEG_CELL); cx++) {
    for (let cz = Math.floor((Math.min(g[1], g[3]) - g[4] - reach) / SEG_CELL); cz <= Math.floor((Math.max(g[1], g[3]) + g[4] + reach) / SEG_CELL); cz++) {
      const k = cx * 1000 + cz;
      if (!segCells.has(k)) segCells.set(k, []);
      segCells.get(k).push(g);
    }
  }
}
// (x, z) 가 계획 길 위면 그 길이 열리는 가장 낮은 레벨, 아니면 0 (margin: 길 가장자리에서 더 넓게, 3m 까지)
export function planRoadLv(x, z, margin = 0) {
  const list = segCells.get(Math.floor(x / SEG_CELL) * 1000 + Math.floor(z / SEG_CELL));
  if (!list) return 0;
  let best = 0;
  for (let i = 0; i < list.length; i++) {
    const [ax, az, bx, bz, hw, lv] = list[i];
    if (best && lv >= best) continue;
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
    const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0;
    const ex = x - ax - dx * t, ez = z - az - dz * t, R = hw + margin;
    if (ex * ex + ez * ez < R * R) best = lv;
  }
  return best;
}
// roadIn 과 같되 마을회관 레벨 hall 까지 열린 계획 길 (3m 까지)
export function planRoadIn(x, z, hall) {
  let d = -Infinity;
  const segs = segCells.get(Math.floor(x / SEG_CELL) * 1000 + Math.floor(z / SEG_CELL));
  for (let i = 0; i < (segs?.length ?? 0); i++) { // 지도 배경이 점 10만 개마다 부른다: 배열 풀기([a, b] = …)는 느려서 쓰지 않는다
    const s = segs[i], ax = s[0], az = s[1], bx = s[2], bz = s[3], hw = s[4];
    if (s[5] > hall) continue;
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
    const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0;
    d = Math.max(d, hw - Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return d;
}
// 새 건물 터 (도시계획 PLAN_PLOTS): 마을회관 레벨이 lv 가 되면 열리는 빈 터. 숲은 처음부터 비워 두고 열리면 땅에 터 자리가 보인다 (지을 건물은 아직 없음)
export const TOWN_LOTS = PLAN_PLOTS;
export const townLotAt = (x, z, margin = 0) => TOWN_LOTS.find((p) => Math.abs(x - p.x) < p.w / 2 + margin && Math.abs(z - p.z) < p.d / 2 + margin);

// 건물 터 (학생들이 재료를 모아 함께 짓는 자리, 위치 고정). door: 길이 있는 쪽 (표지판이 그쪽에 선다) 'n' -z · 's' +z · 'w' -x · 'e' +x
export const PLOTS = [
  // 2026-12-20 도시계획으로 옮긴 터 (shared/town-plan.js MOVES): gen 은 숲 만들기에서 쓰는 예전 자리 [w, d, x, z] (나무·바위 자리가 예전과 같게, 새 자리에 든 것은 밀어낸다)
  { id: 'board', name: '마을 게시판 터', x: -5.3, z: -4.1, w: 3, d: 2, door: 's', gen: [3, 2, -4.5, 14.5] }, // 넓힌 광장 북서쪽: 다리를 건너오거나 처음 나타나면(SPAWN) 바로 보인다 · 앞이 광장 쪽(남)
  { id: 'shop', name: '상점 터', x: -17.3, z: -2.5, w: 8, d: 6, door: 's', signDx: 3.4, gen: [8, 6, -16, -2.5] }, // 공사가 늘 열려 있다 (ages.js ALWAYS_OPEN) · 앞문으로 들어가 안 계산대에서 사고판다 (shared/house.js SHOP_ROOM) · 표지판은 오른쪽 진열 창 옆
  { id: 'workshop', name: '가구 공방 터', x: -7.5, z: 23.8, w: 8, d: 6, door: 'e', gen: [8, 6, -16, 9] }, // 광장 남서쪽 남쪽 큰길 첫 자리 (집 짓기에 꼭 가는 곳) · 큰 문으로 들어간다 (shared/house.js WORKSHOP_ROOM)
  { id: 'smithy', name: '작업장 터', x: 17.3, z: -2.5, w: 8, d: 6, door: 's', signDx: -2, signOut: 0.8, gen: [8, 6, 16, -2.5] }, // 문으로 들어간다 (shared/house.js SMITHY_ROOM) · 표지판은 문 왼쪽 모루 앞 (오른쪽엔 작업대)
  { id: 'seed', name: '꽃집 터', x: 7.5, z: 23.8, w: 8, d: 6, door: 'w', gen: [8, 6, 7.5, 19] }, // 남쪽 큰길 가게 거리 (가구 공방 맞은편)
  { id: 'townhall', name: '마을회관 터', x: -21.5, z: 11.5, w: 9, d: 12, door: 'e', signDx: -2.2, gen: [12, 9, -9, 23.5] }, // 광장 서쪽에서 광장을 마주 본다 (주택 마을 들목) · 줄 맞춤: 북쪽 벽은 큰길에서 1m (강변 줄과 같게) · 서쪽 벽은 미용실·옷가게 앞면과 한 줄 (골목에서 2.5m) · 문 앞은 마을회관 앞길로 광장과 잇는다 // 앞(문 쪽)이 넓고 얕다: 안(HALL_ROOM 11×8)과 같은 꼴 · gen: 숲 만들기에서 쓰는 예전 크기 (나무·바위 자리가 예전과 같게, 새 터에 든 것은 밀어낸다) · 문으로 들어간다 (shared/house.js HALL_ROOM) · 표지판은 문 남쪽 (북쪽엔 꾸미기 작업대)
  // 과수원·사육장 (2026-12-20 옮김): 울타리 터 + 서쪽 옆 관리 건물(hut, 안으로 들어가 키운다 · shared/house.js RANCH_ROOM·ORCHARD_ROOM)
  // 울타리는 막히고 앞(길 쪽) 문(gate: 터 가운데에서 문 가운데까지 x, 너비 GATE_W)으로만 드나든다 · signDx: 표지판은 관리 건물 문 옆에 (문 앞에 두면 나올 때 걸린다) (Lv1 이 되면 치운다)
  // 줄 맞춤 (2026-12-20): 동쪽 큰길 남쪽 줄(약국·사육장 관리소·사육장·과수원 관리소·과수원)은 앞면을 모두 z 7.5 (큰길에서 3m)에. 과수원은 심은 나무가 땅 좌표라 그대로 두고 나머지를 맞췄다
  // 과수원은 2026-12-20 넓힘 (18×14 → 36×14m: 북쪽 길 가장자리·서쪽 관리 건물 쪽은 그대로, 동쪽으로)
  // gen: 숲 만들기에서 쓰는 예전 자리 [w, d, x, z] (나무·바위 자리가 예전과 같게, 새 터·관리 건물에 든 것은 밀어낸다)
  { id: 'orchard', name: '공동 과수원 터', x: 70, z: 14.5, w: 36, d: 14, door: 'n', gate: -15, signDx: -18.55, hut: { x: 49.45, z: 10, w: 6, d: 5 }, gen: [16, 12, 42, 14] },
  { id: 'ranch', name: '사육장 터', x: 35, z: 12.5, w: 12, d: 10, door: 'n', gate: -4, signDx: -6.55, hut: { x: 26.45, z: 10, w: 6, d: 5 }, gen: [10, 8, 26, 12.5] }, // 나무 그물로 잡은 몬스터를 풀어 기른다 (shared/ages.js RANCH)
  { id: 'museum', name: '박물관 터', x: -8.5, z: -33, w: 10, d: 7, door: 'e', gen: [10, 7, -10, -27] }, // 별 광장 앞 문화 지구 (북쪽 큰길을 본다)
  { id: 'bridgeW', name: '서쪽 다리 터', x: -49, z: -7.5, w: 3, d: 2, door: 's', signDx: 2.4 }, // 표지판은 다리로 가는 길 옆에
  { id: 'bridgeE', name: '동쪽 다리 터', x: 50, z: -6.5, w: 3, d: 2, door: 's', signDx: 2.4 },
  { id: 'dock', name: '부두 터', x: 0, z: 117, w: 6, d: 5, door: 'n' },
  { id: 'lighthouse', name: '등대 터', x: 0, z: -116, w: 6, d: 6, door: 's' },
  // 미용실·옷가게: 광장 가까이 (2026-12-06 옮김). late: 나중에 더한 터라 숲 만들기(generateWorld)에서는 빼서 나무·바위 자리가 예전과 같다
  // (터 안에 든 나무·바위는 아래에서 터 밖으로 밀어낸다)
  { id: 'salon', name: '미용실 터', x: -22, z: 23.8, w: 8, d: 6, door: 'w', signDx: 2.2, late: true }, // 꾸미기 거리 (2026-12-20): 옷가게와 나란히 주택 마을 동쪽 골목을 본다 (집에서 바로) // 북쪽 다리 건너 왼쪽: 큰길을 사이에 두고 옷가게와 마주 본다 · 표지판은 문 옆에
  { id: 'clothes', name: '옷가게 터', x: -22, z: 30.2, w: 8, d: 6, door: 'w', signDx: 2.2, late: true }, // 꾸미기 거리: 미용실과 나란히 // 북쪽 다리 건너 바로 오른쪽 (북쪽 큰길 옆): 길을 따라 올라가며 쇼윈도가 보인다
  { id: 'forge', name: '제련소 터', x: 28, z: -2.5, w: 7, d: 6, door: 's', late: true }, // 작업장 바로 동쪽: 무기·방어구 고치기·강화 (shared/forge.js)
  { id: 'pharmacy', name: '약국 터', x: 17.3, z: 10.5, w: 7, d: 6, door: 'n', late: true }, // 동쪽 큰길 남쪽, 작업장 맞은편 (가구 공방과 광장을 사이에 두고 마주 본다) · 회복 물약을 만든다 (shared/shop.js POTIONS)
  // 미술관 (2026-12-20): 북쪽 큰길 건너 박물관 맞은편 (도시계획 Lv4 도서관 터였던 자리, 도서관 터는 별 광장 서쪽으로) · 학생 그림을 건다 (shared/gallery.js)
  // clear: 터 안에 든 나무·바위는 밀어내지 않고 걷어 낸다 (예전 빈 터 자리라 밀면 둘레에 줄지어 박힌다)
  { id: 'gallery', name: '미술관 터', x: 8.5, z: -33, w: 10, d: 7, door: 'w', late: true, clear: true },
  // 카페: 남쪽 큰길 가게 거리 꽃집 바로 남쪽 (도시계획 카페 터). deck: 문 쪽(길 쪽) 이만큼(m)은 건물이 아니라 나무 데크 테라스 (CAFE_TERRACE · 건물은 plotBody)
  // planLot: 도시계획 빈 터(shared/town-plan.js PLAN_PLOTS 의 cafe) 위라 숲 만들기에서 그 자리 나무·바위가 이미 걷혀 있다 → 밀어내지 않는다 (밀어내면 나무 번호가 바뀐다)
  { id: 'cafe', name: '카페 터', x: 8.7, z: 30.2, w: 10.4, d: 6, door: 'w', deck: 4.4, signDx: 2.2, late: true, planLot: 'cafe' },
  // 가차샵 (2026-12-22): 남쪽 큰길 가게 거리 가구 공방 바로 남쪽, 카페 건너편 (도시계획 빵집 터) · 안에서 인형뽑기 (shared/gacha.js)
  { id: 'gacha', name: '가차샵 터', x: -7.5, z: 30.2, w: 8, d: 6, door: 'e', signDx: 2.2, late: true, planLot: 'bakery' },
  // 훈련소 (2026-12-24): 제련소 바로 동쪽 강변 가게 줄 (도시계획 강변 가게 2 터) · 직업·스킬 퀘스트를 받는 곳 (trainQuests)
  { id: 'training', name: '훈련소 터', x: 35.55, z: -2.5, w: 6.5, d: 6, door: 's', late: true, planLot: 'river2' },
  // 고양이 용병 사무소 (2026-12-24 세움 · 2026-12-27 부터 학생들이 짓고 키운다): 상점 서쪽 강변 가게 터 · 레벨마다 함께 싸울 용병이 하나씩 열린다 (shared/mercs.js MERC_JOIN)
  { id: 'mercs', name: '용병 사무소 터', x: -25.3, z: -2.5, w: 5.5, d: 6, door: 's', signDx: 2, late: true, planLot: 'river1' },
  // 마법탑 (2026-12-31): 훈련소 바로 동쪽 강변 터 · 무기에 속성, 방어구에 내성을 부여한다 (shared/magic.js)
  { id: 'magetower', name: '마법탑 터', x: 43.25, z: -2.5, w: 6.5, d: 6, door: 's', late: true, planLot: 'river3' },
];
// 건물이 서는 네모: 터에서 deck(테라스) 몫을 문 쪽에서 뺀 것 (deck 이 없으면 터 그대로). 그리기·부딪히기·문 자리가 같이 쓴다
export function plotBody(p) {
  if (!p.deck) return p;
  const [nx, nz] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[p.door];
  return { ...p, x: p.x - nx * p.deck / 2, z: p.z - nz * p.deck / 2, w: p.w - Math.abs(nx) * p.deck, d: p.d - Math.abs(nz) * p.deck };
}
// 카페 테라스 (터 문 쪽 데크 4.4m · 카페가 Lv1 로 서면 생긴다): 테이블을 비스듬히 보고 나란히 앉는 2인 테이블 넷 (앞뒤 두 줄 · 문 가는 길 양옆 · 파라솔) · 길가 낮은 난간 (가운데는 문으로 가는 길)
// tables: [x, z] 둥근 테이블 (막힘 TABLE_R) · 의자는 막지 않는다 (자리는 shared/house.js CAFE_SEATS) · rails: 막는 난간 [x0, z0, x1, z1]
const CAFE_PLOT = PLOTS.find((p) => p.id === 'cafe');
export const CAFE_TABLE_R = 0.3;
export const CAFE_PAIR = 0.42, CAFE_PAIR_X = 0.63; // 테라스 2인 테이블: 나란한 두 의자가 테이블 가운데에서 z 로 이만큼씩 · x 로 이만큼 (shared/house.js CAFE_SEATS)
export const CAFE_DECK = 0.08; // 테라스 나무 데크 윗면 높이 (m)
export const CAFE_TERRACE = (() => {
  const x0 = CAFE_PLOT.x - CAFE_PLOT.w / 2, z0 = CAFE_PLOT.z - CAFE_PLOT.d / 2, z1 = CAFE_PLOT.z + CAFE_PLOT.d / 2, xd = x0 + CAFE_PLOT.deck;
  return {
    x0, x1: xd, z0, z1,
    tables: [x0 + 1, x0 + 3.2].flatMap((tx) => [[tx, z0 + 1.3], [tx, z1 - 1.3]]),
    rails: [[x0 + 0.1, z0 + 0.1, x0 + 0.1, CAFE_PLOT.z - 0.9], [x0 + 0.1, CAFE_PLOT.z + 0.9, x0 + 0.1, z1 - 0.1], [x0 + 0.1, z0 + 0.1, xd - 0.2, z0 + 0.1], [x0 + 0.1, z1 - 0.1, xd - 0.2, z1 - 0.1]],
  };
})();
export function cafeTerraceSolid(x, z, radius = 0.3) {
  const T = CAFE_TERRACE;
  if (T.tables.some(([tx, tz]) => Math.abs(x - tx) < CAFE_TABLE_R + radius && Math.abs(z - tz) < CAFE_TABLE_R + radius)) return true;
  return T.rails.some(([ax, az, bx, bz]) => x > Math.min(ax, bx) - 0.06 - radius && x < Math.max(ax, bx) + 0.06 + radius && z > Math.min(az, bz) - 0.06 - radius && z < Math.max(az, bz) + 0.06 + radius);
}
// 표지판 자리: 터의 길 쪽 가장자리 가운데에서 0.2m 바깥 · 판이 길게 놓이는 방향 (ax, az) · 바깥 방향 (nx, nz)
// signDx: 표지판을 가장자리를 따라 옆으로 비켜 세우는 거리 (다리처럼 길 한가운데를 막으면 안 될 때) · signOut: 바깥(길 쪽)으로 더 내미는 거리
export function plotSign(p) {
  const g = plotSignAt(p);
  const dx = p.signDx ?? 0, out = p.signOut ?? 0;
  return { ...g, x: g.x + g.ax * dx + g.nx * out, z: g.z + g.az * dx + g.nz * out };
}
function plotSignAt(p) {
  const out = 0.2;
  if (p.door === 'n') return { x: p.x, z: p.z - p.d / 2 - out, ax: 1, az: 0, nx: 0, nz: -1 };
  if (p.door === 'w') return { x: p.x - p.w / 2 - out, z: p.z, ax: 0, az: 1, nx: -1, nz: 0 };
  if (p.door === 'e') return { x: p.x + p.w / 2 + out, z: p.z, ax: 0, az: 1, nx: 1, nz: 0 };
  return { x: p.x, z: p.z + p.d / 2 + out, ax: 1, az: 0, nx: 0, nz: 1 };
}
// 상점 앞자리 (예전 바깥 계산대 자리). 지금 사고파는 계산대는 상점 안에만 있다 (shared/house.js SHOP_IN_COUNTER)
export const SHOP_COUNTER = { x: -17.3, z: 1.4, name: '상점' };
// 작업장 작업대는 작업장 안에만 있다 (shared/house.js SMITHY_BENCH)
// 가구 공방 작업대는 가구 공방 안에만 있다 (shared/house.js WORKSHOP_BENCH)
// 마을회관 꾸미기 창구: 마을회관이 Lv1 로 서면 안 창구에서 마을 꾸밈(의자·가로등 …)을 만든다 (shared/decor.js)
export const DECOR_BENCH = { x: -30, z: -312, name: '꾸미기 창구' }; // 마을회관 안 창구 가운데 (shared/house.js HALL_COUNTER)
export const STORE = { x: -9.1, z: -0.3, name: '마을 창고' }; // 마을 창고 상자: 넓힌 광장 서북서쪽 (게시판 옆, 서쪽 큰길 어귀 북쪽)
STORE.rot = Math.atan2(PLAZA.x - STORE.x, PLAZA.z - STORE.z); // 앞(자물쇠)이 광장 가운데를 보게 돈 각 (그리기·부딪히기가 같이 쓴다)
export const DONATE = { x: 5.3, z: -4.1, name: '학급 기부함' }; // 학급 기부함 (shared/donate.js): 넓힌 광장 북동쪽, 게시판과 마주 본다
DONATE.rot = Math.atan2(PLAZA.x - DONATE.x, PLAZA.z - DONATE.z); // 앞(돈 넣는 구멍·간판)이 광장 가운데를 본다
// 약국 약제대: 약국 안 계산대 (shared/house.js PHARM_COUNTER 와 같은 자리). 약국 Lv1 부터 회복 물약을 만든다 (shared/shop.js POTIONS)
export const PHARM_BENCH = { x: 45, z: -311.9, name: '약제대' };
// 제련소 제련대: 제련소 안 뒤 벽 가운데 (shared/house.js FORGE_COUNTER 와 같은 자리). 제련소 Lv1 부터 닳은 무기·도구를 고치고 무기·방어구를 강화한다 (shared/forge.js)
export const FORGE_BENCH = { x: 77, z: -312.2, name: '제련대' };
// 카페 주문 계산대: 카페 안 뒤 벽 가운데 (shared/house.js CAFE_COUNTER 와 같은 자리). 카페 Lv1 부터 메뉴를 주문한다 (shared/cafe.js)
export const CAFE_BENCH = { x: -45, z: -312.3, name: '주문 계산대' };
// 용병 명부: 용병 사무소 안 단장 책상 (shared/house.js MERC_COUNTER 와 같은 자리). 함께 싸울 수 있는 용병 보기 · 건물 업그레이드
export const MERC_BENCH = { x: -24, z: -297.3, name: '용병 명부' };
// 가차샵 경품 카운터: 가차샵 안 뒤 벽 가운데 (shared/house.js GACHA_COUNTER 와 같은 자리). 인형 목록 · 건물 업그레이드
export const GACHA_BENCH = { x: -14, z: -312.4, name: '경품 카운터' };
// 훈련 접수대: 훈련소 안 뒤 벽 가운데 (shared/house.js TRAIN_COUNTER 와 같은 자리). 직업·스킬 퀘스트 받기 · 건물 업그레이드
export const TRAIN_BENCH = { x: 0, z: -297.6, name: '훈련 접수대' };
// 마법탑 부여대: 마법탑 안 가운데 뒤쪽 (shared/house.js MAGIC_COUNTER 와 같은 자리). 무기 속성·방어구 내성 부여 · 건물 업그레이드
export const MAGIC_BENCH = { x: 24, z: -296.4, name: '부여대' };

// 집 터 30칸 (주택 마을): 동서로 난 길 세 줄(1·2·3번 길) 양쪽에 5칸씩. 한 칸 7m × 6.5m, 문은 길 쪽
// 번호: 1번 길 북쪽 1~5 · 남쪽 6~10 · 2번 길 북쪽 11~15 · 남쪽 16~20 · 3번 길 북쪽 21~25 · 남쪽 26~30 (동쪽 → 서쪽)
export const HOUSE_LOT = { w: 7, d: 6.5 };
const LOT_X = [-35.5, -44.5, -54, -63, -72]; // 가운데 골목(x -50 ~ -48)을 비켜 둔다
export const HOUSE_LOTS = [3, 19, 35].flatMap((street, row) => [-1, 1].flatMap((side, k) => LOT_X.map((x, i) => ({
  id: row * 10 + k * 5 + i + 1,
  x,
  z: street + side * (1.5 + HOUSE_LOT.d / 2),
  door: side < 0 ? 's' : 'n',
}))));
// 집 짓는 구역 (2026-12-19): 한 구역에 텐트 하나. 구역 = 텐트 자리(HOUSE_LOT 7 × 6.5m)의 가로·세로 두 배 (14 × 13m)
// 구역 안 어디든 텐트를 치고 (shared/house.js spotWhy), 남은 땅에 울타리·마당·연못 같은 마당 꾸밈을 놓는다 (shared/house.js YARD)
// 동서로 난 길(1~6번 길) 사이 띠마다 한 줄. 서쪽 다섯 칸(골목 둘을 사이에 둠) + 3번 길 남쪽은 동쪽 골목 너머 한 칸 더. 남서쪽 바닷가 한 칸은 비움 → 33곳
// HOUSE_LOTS 는 예전 저장(출석 번호 집 터)의 집을 그 자리에 옮겨 세울 때만 쓴다
export const ZONE = { w: HOUSE_LOT.w * 2, d: HOUSE_LOT.d * 2 };
const ZONE_X = [-38.5, -52.5, -69.5, -83.5, -100.5]; // 골목: x -62.5 ~ -59.5 · -93.5 ~ -90.5
const ZONE_Z = [11, 27, 43, 59, 75, 91]; // 길 사이 띠 가운데 (길은 z 3 · 19 · 35 · 51 · 67 · 83)
export const HOUSE_ZONES = ZONE_Z.flatMap((z) => [...ZONE_X, ...(z > 35 ? [-21.5] : [])].filter((x) => !(x < -100 && z > 83)).map((x) => ({ x, z, w: ZONE.w, d: ZONE.d })));
HOUSE_ZONES.forEach((q, i) => { q.id = i + 1; });
// 그 자리가 든 구역 (없으면 undefined)
export const zoneAt = (x, z) => HOUSE_ZONES.find((q) => Math.abs(x - q.x) < q.w / 2 && Math.abs(z - q.z) < q.d / 2);
// 주택 마을 전체 (나무를 비우는 범위): 서쪽 큰 네모 + 동쪽 골목 너머 한 줄
export const HOUSING = [{ x0: -109, x1: -28, z0: -5.5, z1: 98.5 }, { x0: -28, x1: -10.5, z0: 32.5, z1: 98.5 }];
const inHousing = (x, z, margin = 0) => HOUSING.some((h) => x > h.x0 - margin && x < h.x1 + margin && z > h.z0 - margin && z < h.z1 + margin);
// 숲 만들기는 넓히기 전 주택 마을·길·몬스터 자리로 비우고 (다른 곳 나무·바위 자리가 예전과 같게), 새로 넓힌 곳·옮긴 몬스터 자리는 다 만든 뒤 걷어 낸다
const OLD_HOUSING = { x0: -80, x1: -28, z0: -5.5, z1: 43.5 };
const OLD_LAKES = LAKES.map((l, i) => (i === 1 ? { ...l, x: -92, z: 62 } : i === 3 ? { ...l, x: -52, z: -97 } : l)); // 서쪽 숲 호수 · 북쪽 연못 예전 자리
const OLD_ROADS = [[-1.5, 1.5, -112, -4.5], [-1.5, 1.5, 10.5, 114], [-78, -7.5, 1.5, 4.5], [7.5, 58, 1.5, 4.5], [-78, -28.5, 17.5, 20.5], [-78, -28.5, 33.5, 36.5], [-31.5, -28.5, -5, 43], [-79.5, -76.5, -5, 43], [-50, -48, -6, 43], [49, 51, -5.5, 1.5], [-3, -1.5, 22.5, 24.5]]; // 2026-12-20 광장·길을 바꾸기 전 값 그대로
const MOB_WAS = [[-90, -22, -103, 20], [-92, -84, -91, 86], [-110, -60, -107, 46], [25, 43, 28, 32], [-22, -20, -22, 38], [43, -36, 47, -34], [-26, -68, -15, -62], [-8, 104, 45, 60], [-28, 106, -12, 80], [104, -18, 73, 28], [116, 60, 105, 24], [24, 116, 22, 111], [100, -70, 107, -79], [24, -25, 18, -34], [-34, -36, -26, -40], [25, -70, 23, -66], [43, -60, 48, -56], [78, -51, 76, -45], [-73, -36, -83, 39], [49, 115, 43, 100], [-12, -114, -10, -108], [67, 107, 67, 95], [87, 107, 112, 77], [102, -93, 93, -94]]; // [지금 x, z, 예전 x, z]
export const inLot = (x, z, margin = 0) => HOUSE_ZONES.some((l) => Math.abs(x - l.x) < l.w / 2 + margin && Math.abs(z - l.z) < l.d / 2 + margin);

// 울타리 터(과수원·사육장)의 앞 문 너비 · 울타리 선 [x0, z0, x1, z1] 넷 (앞 선은 문 양쪽 둘로 나뉜다. 그리기·부딪히기가 같이 쓴다)
export const GATE_W = 2.4;
export function penFences(p) {
  const L = p.x - p.w / 2, R = p.x + p.w / 2, N = p.z - p.d / 2, S = p.z + p.d / 2; // 문은 북쪽(door 'n')만
  const g0 = p.x + p.gate - GATE_W / 2, g1 = p.x + p.gate + GATE_W / 2;
  return [[L, S, R, S], [L, N, L, S], [R, N, R, S], [L, N, g0, N], [g1, N, R, N]];
}
// 공동 과수원 울타리 안: 삽으로 파고 과일을 심는 땅 (과수원 Lv1 부터 · 한 사람 한 그루 · 삽으로 못 파내고 관리소 계산대에서만 없앤다)
export const ORCHARD_PLOT = PLOTS.find((p) => p.id === 'orchard');
export const inOrchard = (x, z, m = 0.8) => Math.abs(x - ORCHARD_PLOT.x) < ORCHARD_PLOT.w / 2 - m && Math.abs(z - ORCHARD_PLOT.z) < ORCHARD_PLOT.d / 2 - m;
function inPlot(x, z, margin) {
  for (const p of PLOTS) {
    if (p.late) continue;
    const [w, d, px = p.x, pz = p.z] = p.gen ?? [p.w, p.d];
    if (Math.abs(x - px) < w / 2 + margin && Math.abs(z - pz) < d / 2 + margin) return true;
  }
  return false;
}

function nearRiver(x, z, margin) {
  return Math.abs(z - riverCenterZ(x)) < RIVER_HALF_WIDTH + margin;
}

export function generateWorld(seed = 20261118) {
  const rand = mulberry32(seed);
  let trees = [];
  let rocks = [];
  let flowers = [];
  const genMobs = VILLAGE_MONSTERS.map((m) => { const w = MOB_WAS.find(([x, z]) => x === m.x && z === m.z); return w ? { ...m, x: w[2], z: w[3] } : m; });

  const ok = (x, z, margin, list) => {
    if (Math.hypot(x - OLD_PLAZA.x, z - OLD_PLAZA.z) < OLD_PLAZA.r + 2 + margin) return false;
    if (inPlot(x, z, 1.5 + margin)) return false; // 건물 터 둘레는 조금 넉넉히 비운다
    if (x > OLD_HOUSING.x0 - 1 - margin && x < OLD_HOUSING.x1 + 1 + margin && z > OLD_HOUSING.z0 - 1 - margin && z < OLD_HOUSING.z1 + 1 + margin) return false;
    if (nearRiver(x, z, margin)) return false;
    if (onRoad(x, z, 0.8 + margin, OLD_ROADS)) return false;
    for (const m of genMobs) if (Math.hypot(x - m.x, z - m.z) < m.r + 1.6 + margin) return false; // 몬스터가 도는 길
    for (const p of PORTALS) if (Math.hypot(x - (p.gen?.[0] ?? p.x), z - (p.gen?.[1] ?? p.z)) < 2.5 + margin) return false; // 옮긴 포탈은 예전 자리로
    if (lakeDist(x, z, OLD_LAKES) < 1.2 + margin) return false; // 호숫가 둘레는 비워 둔다 (낚시 자리)
    for (const o of list) { const dx = x - o.x, dz = z - o.z, r = o.r + margin; if (r > 0 && dx * dx + dz * dz < r * r) return false; } // 제곱으로 견줌: hypot 은 느리고, 놓을 때마다 이미 놓은 수천 개와 견준다 (자리는 예전과 같음을 체크섬으로 확인)
    return true;
  };

  // 가장자리를 두르는 나무
  for (let i = 0; i < 560; i++) { // 둘레가 2배라 2배만 (넓이처럼 4배 하면 가장자리 숲만 빽빽해진다)
    const side = Math.floor(rand() * 4);
    const t = (rand() * 2 - 1) * (HALF - 1);
    const inset = HALF - 1 - rand() * 3;
    const x = side === 0 ? t : side === 1 ? t : side === 2 ? inset : -inset;
    const z = side === 0 ? inset : side === 1 ? -inset : t;
    const s = 0.8 + rand() * 0.6;
    if (ok(x, z, 0.6, trees) && !inMeadow(x, z)) trees.push({ x, z, s, r: 0.55 * s, kind: rand() < 0.35 ? 1 : 0 });
  }
  // 안쪽 숲
  for (let i = 0; i < 2560 && trees.length < 1760; i++) {
    const x = (rand() * 2 - 1) * (HALF - 4);
    const z = (rand() * 2 - 1) * (HALF - 4);
    const s = 0.75 + rand() * 0.55;
    if (ok(x, z, 1.4, trees) && !inMeadow(x, z, 1)) trees.push({ x, z, s, r: 0.55 * s, kind: rand() < 0.35 ? 1 : 0 });
  }
  // 바위
  const all = [...trees];
  for (let i = 0; i < 1280 && rocks.length < 288; i++) {
    const x = (rand() * 2 - 1) * (HALF - 3);
    const z = (rand() * 2 - 1) * (HALF - 3);
    const s = 0.5 + rand() * 0.6;
    if (ok(x, z, 1.0, all)) {
      const rock = { x, z, s, r: 0.6 * s, rot: rand() * Math.PI };
      rocks.push(rock);
      all.push(rock);
    }
  }
  // 꽃 (부딪히지 않는 장식). 강둑(강가에서 3m)에는 피지 않는다: 낚시할 때 가리지 않게
  for (let i = 0; i < 4160 && flowers.length < 2240; i++) {
    const x = (rand() * 2 - 1) * (HALF - 2);
    const z = (rand() * 2 - 1) * (HALF - 2);
    if (ok(x, z, 0.3, all) && !nearRiver(x, z, RIVER_BANK_CLEAR)) flowers.push({ x, z, c: Math.floor(rand() * 0), s: 0.7 + rand() * 0.5 });
  }

  // 꽃밭: 빈터마다 꺾을 수 있는 꽃이 빽빽이
  for (const m of MEADOWS) {
    for (let i = 0, made = 0; i < 120 && made < 22; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * m.r;
      const x = m.x + Math.cos(a) * d;
      const z = m.z + Math.sin(a) * d;
      if (ok(x, z, 0.3, all)) { flowers.push({ x, z, c: Math.floor(rand() * 0), s: 0.7 + rand() * 0.5 }); made++; }
    }
  }
  // 지형지물 (들판과 같은 모양, field.js propParts): 쓰러진 통나무·그루터기·덤불·버섯 무리는 숲 곳곳에,
  // 바위 언덕은 언덕 기슭에, 돌탑은 언덕 꼭대기에. [종류, 개수, 부딪힘 반지름(크기 1), 높이(크기 1), 띄울 거리]
  const props = [];
  const place = (kind, x, z, r, h, margin) => {
    const s = 0.85 + rand() * 0.4;
    if (!ok(x, z, margin + r * s, all) || (kind !== 'cairn' && kind !== 'outcrop' && inMeadow(x, z, 1))) return false;
    const o = { kind, x, z, s, rot: rand() * Math.PI * 2, r: r * s, h: h * s };
    props.push(o);
    if (r) all.push(o);
    return true;
  };
  for (const [x, z] of HILLS) place('cairn', x, z, 0.45, 1.1, 1.4);
  for (const [hx, hz, hr] of HILLS) {
    for (let i = 0, made = 0; i < 40 && made < (hr > 20 ? 2 : 1); i++) {
      const a = rand() * Math.PI * 2;
      const d = (0.12 + rand() * 0.16) * hr; // 꼭대기 빈터 가장자리
      if (place('outcrop', hx + Math.cos(a) * d, hz + Math.sin(a) * d, 2.4, 1.7, 2.5)) made++;
    }
  }
  for (const [kind, n, r, h, margin] of [['log', 34, 0.32, 0.55, 2.2], ['stump', 46, 0.38, 0.45, 1], ['bush', 80, 0.6, 0.85, 1], ['mushroom', 70, 0, 0, 0.4]]) {
    for (let i = 0, made = 0; i < 3000 && made < n; i++) {
      if (place(kind, (rand() * 2 - 1) * (HALF - 6), (rand() * 2 - 1) * (HALF - 6), r, h, margin)) made++;
    }
  }
  // 나중에 더한 건물 터(late) 안에 들어간 나무·바위·지형지물은 터 밖 가장 가까운 쪽으로 밀어낸다 (번호·나머지 자리는 그대로)
  // 문 쪽(길 쪽)으로는 밀지 않는다: 문 앞을 막으면 들어갈 수 없다 · 밀려난 자리가 다른 건물 터면 그쪽으로도 밀지 않는다 (나란한 두 가게가 서로 밀어 벽에 박혔다)
  const onPlot = (x, z, m) => PLOTS.some((q) => [q, q.hut ?? q].some((r) => Math.abs(x - r.x) < r.w / 2 + m && Math.abs(z - r.z) < r.d / 2 + m));
  for (const p of PLOTS.filter((q) => (q.late || q.gen) && !q.hut && !q.clear && !q.planLot)) { // 과수원·사육장(관리 건물이 붙은 터)·clear 터는 밀지 않고 (planLot 카페 터는 이미 비어 있어 그대로) 아래에서 걷어 낸다
    for (const o of [...trees, ...rocks, ...props]) {
      const m = (o.r ?? 0) + 0.3;
      const dx = o.x - p.x, dz = o.z - p.z;
      if (Math.abs(dx) >= p.w / 2 + m || Math.abs(dz) >= p.d / 2 + m) continue;
      const ways = [['e', p.w / 2 + m - dx, 1, 0], ['w', p.w / 2 + m + dx, -1, 0], ['s', p.d / 2 + m - dz, 0, 1], ['n', p.d / 2 + m + dz, 0, -1]]
        .filter(([side]) => side !== p.door)
        .sort((a, b) => a[1] - b[1]);
      const [, d, sx, sz] = ways.find(([, d, sx, sz]) => !onPlot(o.x + sx * d, o.z + sz * d, o.r ?? 0)) ?? ways[0];
      o.x += sx * d;
      o.z += sz * d;
    }
  }
  // 바다에 잠긴 것(섬이 네모가 아니라 둥근 모서리)과 넓힌 주택 마을(길 포함)과 옮긴 몬스터 자리에 든 것은 걷어 낸다 (남은 것의 자리는 그대로, 번호만 당겨진다)
  const moved = VILLAGE_MONSTERS.filter((m) => MOB_WAS.some(([x, z]) => x === m.x && z === m.z));
  // 관리 건물이 붙은 울타리 터(과수원·사육장)와 그 관리 건물 자리: 안이나 울타리 위에 든 것은 걷어 낸다 (밀어내면 울타리에 줄지어 박히거나 관리 건물에서 밀려 터 안으로 들어간다)
  const penAt = (x, z, m) => PLOTS.some((q) => (q.hut || q.clear) && [q, q.hut ?? q].some((r) => Math.abs(x - r.x) < r.w / 2 + m && Math.abs(z - r.z) < r.d / 2 + m));
  const keep = (o, pad = 0.6) => shoreN(o.x, o.z) - islandN(o.x, o.z) > BEACH.walk + (o.r ?? 0) && !penAt(o.x, o.z, pad + (o.r ?? 0)) && !inHousing(o.x, o.z, 1 + pad) && !onRoad(o.x, o.z, 0.8 + pad) && !inPlaza(o.x, o.z, 2 + pad) && !planRoadLv(o.x, o.z, 0.8 + pad + (o.r ?? 0)) && !townLotAt(o.x, o.z, 1 + pad + (o.r ?? 0)) && lakeDist(o.x, o.z) > 1.2 + pad + (o.r ?? 0) && !moved.some((m) => Math.hypot(o.x - m.x, o.z - m.z) < m.r + 1.6 + pad + (o.r ?? 0));
  trees = trees.filter((o) => keep(o));
  rocks = rocks.filter((o) => keep(o));
  flowers = flowers.filter((o) => keep(o, 0.3));
  for (let i = props.length - 1; i >= 0; i--) if (!keep(props[i])) props.splice(i, 1);
  const propCircles = propCirclesOf(props);

  const colliders = [...trees.map((o, i) => ({ x: o.x, z: o.z, r: o.r, tree: i, s: o.s })), ...rocks.map((o, i) => ({ x: o.x, z: o.z, r: o.r, rock: i })), ...propCircles];
  // 건물 터 표지판 기둥·판 (길 쪽)
  for (const p of PLOTS) { const g = plotSign(p); colliders.push({ x: g.x + g.nx * 0.05, z: g.z + g.nz * 0.05, r: 0.35, sign: p.id }); }
  // 과일나무: 광장에서 조금 떨어진 둥근 나무 중 가까운 8그루 (번호 목록) · 복숭아 (오렌지·배는 따로 심은 전용 나무 FRUIT_GROVE)
  const fruitTrees = trees
    .map((t, i) => ({ i, d: Math.hypot(t.x - OLD_PLAZA.x, t.z - OLD_PLAZA.z), k: t.kind })) // 예전 광장 기준 (과일나무 번호가 그대로)
    .filter((o) => o.k === 0 && o.d > 10 && o.d < 40)
    .sort((a, b) => a.d - b.d)
    .slice(0, 8)
    .map((o) => o.i);
  const fruitKinds = fruitTrees.map(() => 'peach');
  // 민들레는 곳곳에 드문드문: 만든 자리 중 여섯에 하나만 남긴다 (다른 것의 자리는 그대로 두려고 만든 뒤에 거른다)
  // 마을 꽃은 장미: 만든 자리 중 여섯에 하나만 드문드문 남기고, 동네(9m 칸)마다 색을 정해 같은 색끼리 모여 핀 듯이 (c 1~4 = FLOWER_ITEMS 의 장미)
  const roses = flowers.filter((_, i) => i % 6 === 0).map((f) => ({ ...f, c: 1 + ((Math.floor(f.x / 9) % 4) + (Math.floor(f.z / 9) % 4) + 8) % 4 }));
  return { seed, trees, rocks, flowers: roses, colliders, fruitTrees, fruitKinds, props, propCircles };
}

// ── 들판(저렙 사냥터, 가명): 마을 섬과 멀리 떨어진 곳에 따로 있는 맵. 걸어서는 못 가고 포탈로만 오간다 ──
// 같은 방·같은 좌표계 안이라 접속을 바꾸지 않고 순간이동만 하면 된다 (z는 int16 cm 라 327m 안쪽이어야 함)
export const FIELD = { x: 0, z: 224, r: 80 }; // 가운데 · 걸어 다닐 수 있는 대략의 반지름 (가장자리는 물결 모양 숲)
export const inField = (x, z) => z > HALF + 14; // 마을 바닷가(최대 약 HALF + 11m)와 들판 남쪽 숲(약 137m) 사이
// 그 방향의 들판 가장자리까지 거리 (이보다 멀면 숲이라 못 감)
export function fieldEdge(x, z) {
  const a = Math.atan2(z - FIELD.z, x - FIELD.x);
  return FIELD.r + 3.6 * Math.sin(3 * a + 1) + 2.2 * Math.sin(5 * a + 0.3) + 1.0 * Math.sin(11 * a);
}
export const FIELD_POND = { x: FIELD.x - 36, z: FIELD.z - 14, r: 3.4 }; // 작은 연못 (못 들어감)
// ── 들판 몬스터 자리 ── Lv1~20 사냥터 (메인 퀘스트 1~8장):
//   2026-12-13 메인 퀘스트 흐름에 맞춰 마리 수가 적던 Lv5·6·11·15 를 거리 띠 안에서 레벨만 바꿔 채웠다 (2장 Lv5 · 6장 Lv15 둘레 사냥감)
// 남쪽 끝 포탈에서 멀어질수록 레벨이 높다 (입구 근처에는 높은 레벨이 없다)
//   포탈에서 31m 안 Lv1~3 · 50m 안 Lv3~7 · 78m 안 Lv7~12 · 105m 안 Lv12~16 · 그 너머 Lv16~19
//   Lv20 은 FIELD_BOSS 자리의 필드보스 철필통대장 몫: 들어서서 왼쪽(서쪽) 맨 끝 구석, 포탈에서 가장 먼 쪽 (r 둘레는 비워 둔다 · 싸움터는 arena)
// 자리마다 가운데 x,z 를 몬스터가 빙 돈다: 첫째는 반지름 r, 둘째는 그 안쪽 r/2 (같은 원이면 서로 막혀 줄만 선다)
// 한 자리 둘은 합동 모션 짝으로 골라 넣었다 (DUO_NEAR 3.5m 안이라 자주 만난다). 나무·바위는 이 둘레를 피해 놓는다
// [x, z, r, [종류, 레벨], [종류, 레벨]?]
export const FIELD_BOSS = { x: FIELD.x - 52, z: FIELD.z - 53, r: 10, arena: 40, kind: 'chul', lv: 20, rot: Math.atan2(52, 53) }; // r: 비워 둔 둘레 · arena: 싸움터 반지름 (벗어나면 보스가 돌아감) · rot: 들판 가운데를 바라봄
export const FIELD_MONSTERS = [
  // 입구 풀밭 (Lv1~3): 날개콩 무리
  [-9, 53, 2.2, ['nalgae', 1], ['nalgae', 1]], [-17, 46, 2.2, ['nalgae', 2]], [9, 51, 2.2, ['nalgae', 1], ['nalgae', 2]],
  [17, 42, 2.2, ['nalgae', 2], ['nalgae', 3]], [-22, 56, 2, ['nalgae', 3]],
  // 안쪽 들판 (Lv3~7): 서쪽은 섞여 사는 곳 (날개 달아 주기·그림 그려 주기·들어 올리기), 동쪽은 몽당연필 무리 (똑딱이·끄레용 색칠과 함께)
  [-24, 32, 2.2, ['mongdang', 4], ['nalgae', 6]], [-38, 44, 2.2, ['kkreyong', 5], ['nalgae', 4]], [-32, 51, 1.6, ['gugu', 3]],
  [11, 24, 2.2, ['banjjok', 5], ['nalgae', 4]],
  [24, 33, 2.2, ['mongdang', 4], ['ttok', 5]], [34, 42, 2.2, ['mongdang', 5], ['ttok', 6]], [31, 29, 2.2, ['mongdang', 6], ['kkreyong', 7]],
  // 가운데 (Lv7~12): 서쪽 반쪽이 무리 · 연필 넘어뜨리기 · 지우다 번짐 · 낮잠 · 구구 나들이
  [-40, 11, 2.4, ['banjjok', 9], ['banjjok', 8]], [-50, 22, 2.2, ['banjjok', 8]], [-30, 1, 2.4, ['banjjok', 11], ['banjjok', 10]],
  [-13, 7, 2.2, ['mongdang', 8], ['haak', 8]], [18, 4, 2.2, ['kkreyong', 9], ['banjjok', 8]],
  [49, 13, 2.4, ['banjjok', 10], ['haak', 11]], [9, -9, 2.2, ['haak', 11], ['gugu', 10]],
  // 북쪽 (Lv12~16): 동쪽 하악냥 낮잠터 무리 · 연못가 · 끄레용 툭툭 · 깍깍이 · 박박 문지르기
  [38, -13, 2.4, ['haak', 13], ['haak', 12]], [51, -21, 2.2, ['haak', 14]], [61, -4, 2.4, ['haak', 13], ['haak', 12]],
  [-48, -6, 2.2, ['nalgae', 12], ['gugu', 12]], [-22, -27, 2.4, ['banjjok', 14], ['nalgae', 13]],
  [18, -32, 2.2, ['kkreyong', 14], ['haak', 14]], [30, -23, 2, ['kkakkak', 15]], [-58, -20, 2.4, ['mongdang', 14], ['banjjok', 15]],
  // 북쪽 끝 (Lv16~19): 서쪽 깍깍이 둥지 무리 · 동쪽 하악냥 (필드보스는 북서쪽 구석)
  [-33, -49, 2.4, ['kkakkak', 17], ['kkakkak', 16]], [-47, -38, 2.2, ['kkakkak', 16]], [-24, -61, 2.2, ['kkakkak', 19], ['kkakkak', 18]],
  [31, -49, 2.4, ['haak', 18], ['banjjok', 17]], [18, -62, 2.4, ['haak', 19], ['mongdang', 18]], [-9, -47, 2.2, ['banjjok', 17]],
  // 입구 풀밭 짹짹이 (Lv1~2): 날개콩 사이사이 콩콩. 맨 끝에 붙여 기존 몬스터 번호(f0, f1 …)는 그대로
  [1, 46, 1.8, ['jjaek', 1], ['jjaek', 1]], [-6, 39, 1.8, ['jjaek', 2], ['jjaek', 1]], [24, 52, 1.6, ['jjaek', 2]],
  // 적던 몬스터 늘리기 (2026-11-29): 종류마다 10마리쯤 되게. 레벨은 포탈에서 떨어진 거리대로, 둘이 사는 자리는 합동 모션 짝으로 (뒤에 붙여 번호 그대로)
  // 입구 (Lv1~3): 짹짹이
  [14, 60, 1.8, ['jjaek', 1], ['jjaek', 1]], [6, 34, 1.8, ['jjaek', 2], ['jjaek', 1]], [-12, 63, 1.6, ['jjaek', 2]],
  // 안쪽 (Lv3~7): 똑딱이 색칠 · 똑딱이 앉기 · 하트 그리기 · 구구
  [-6, 22, 2.2, ['ttok', 5], ['kkreyong', 6]], [40, 48, 2.2, ['ttok', 4], ['gugu', 4]], [-30, 40, 2.2, ['mongdang', 6], ['ttok', 6]], [20, 20, 1.6, ['gugu', 5]],
  // 가운데 (Lv7~12)
  [-20, -8, 2.2, ['ttok', 9], ['kkreyong', 10]], [36, 14, 2.2, ['kkreyong', 10], ['gugu', 9]], [-52, 40, 2.2, ['ttok', 11], ['gugu', 10]],
  [0, -5, 2.2, ['mongdang', 9]], [-40, 22, 1.6, ['gugu', 8]],
  // 북쪽 (Lv12~16)
  [48, -5, 2.2, ['ttok', 13], ['kkreyong', 14]], [-14, -20, 2.2, ['kkreyong', 14], ['gugu', 15]], [5, -27, 2.2, ['kkakkak', 15], ['ttok', 15]],
  [-60, -2, 2.2, ['mongdang', 15]], [60, -30, 1.6, ['gugu', 16]],
  // 북쪽 끝 (Lv16~19): 깍깍이 나들이
  [40, -40, 2.4, ['kkakkak', 17], ['ttok', 16]], [5, -62, 2.4, ['kkakkak', 18], ['kkreyong', 17]], [20, -48, 2.2, ['kkakkak', 19]],
].map(([x, z, r, ...mobs]) => ({ x: FIELD.x + x, z: FIELD.z + z, r, mobs: mobs.map(([kind, lv]) => ({ kind, lv })) }));
// 몬스터 한 마리씩: 종류 · 레벨 · 도는 가운데 x,z · 반지름 r (맨 아래 '몬스터 늘리기'에서 새 자리까지 넣는다)
const mobsOf = (spots) => spots.flatMap((s) => s.mobs.map((m, k) => ({ ...m, x: s.x, z: s.z, r: k ? s.r / 2 : s.r })));
export const FIELD_MOBS = mobsOf(FIELD_MONSTERS);
// ── 마을 몬스터 ── 들판보다 드문드문: 마을 곳곳 풀밭 30자리 (서로 20m 넘게, 광장에서 24m 넘게 떨어진 자리)
// 광장에서 멀수록 조금 높은 레벨 (Lv1~5). 자리 모양은 FIELD_MONSTERS 와 같다: 첫째는 반지름 r, 둘째는 그 안쪽 r/2 로 빙 돈다
// 둘이 사는 자리는 들판처럼 합동 모션 짝으로 골라 넣었다 (도는 길이 풀밭인지는 world.check.js 가 본다)
// [x, z, r, [종류, 레벨], [종류, 레벨]?]
export const VILLAGE_MONSTERS = [
  // 광장 둘레 (80m 안): Lv1~2
  [25, 43, 2.2, ['nalgae', 1], ['nalgae', 1]], [-22, -20, 2.2, ['gugu', 1]], [43, -36, 2.2, ['mongdang', 2], ['nalgae', 2]], [-26, -68, 2.2, ['ttok', 2]],
  [-8, 104, 2.2, ['mongdang', 2], ['ttok', 2]], [-28, 106, 2.2, ['nalgae', 2]], [104, -18, 2.2, ['nalgae', 2], ['gugu', 2]],
  // 마을 바깥쪽 (100m 너머): Lv3~5
  [-90, -22, 2.2, ['kkreyong', 3], ['nalgae', 3]], [116, 60, 2.2, ['ttok', 3]], [56, -88, 2.2, ['mongdang', 3], ['kkreyong', 3]],
  [-36, -99, 2.2, ['banjjok', 3], ['banjjok', 3]], [24, 116, 2.2, ['kkreyong', 3]],
  [-105, -36, 2.2, ['kkakkak', 4], ['kkakkak', 4]], [-59, 104, 2.2, ['banjjok', 4], ['haak', 4]], [-92, -84, 2.2, ['haak', 4]], [100, -70, 2.2, ['kkakkak', 5]],
  // (2026-12-19: 주택 마을이 넓어져 그 안의 자리 여섯은 강 북쪽 숲 등으로 옮김, 번호는 그대로)
  // (2026-12-20: 도시계획 길·터에 걸린 자리 21곳을 옮김, 번호는 그대로. 약한 몬스터(Lv1~2)는 광장에서 112m 안, 센 몬스터는 80m 바깥 · 예전 자리는 MOB_WAS)
  // 더 넣은 자리 (몬스터 번호가 바뀌지 않게 뒤에 붙임) — 광장 둘레 (95m 안): Lv1~2
  [24, -25, 2.2, ['nalgae', 1], ['nalgae', 2]], [-34, -36, 2.2, ['gugu', 1]], [25, -70, 2.2, ['mongdang', 2], ['nalgae', 2]],
  [43, -60, 2.2, ['ttok', 2]], [78, -51, 2.2, ['kkreyong', 2], ['nalgae', 2]], [-73, -36, 2.2, ['mongdang', 2], ['ttok', 2]],
  // 마을 바깥쪽 (100m 너머): Lv3~5
  [-84, -59, 2.2, ['banjjok', 3]], [49, 115, 2.2, ['banjjok', 3], ['nalgae', 3]], [-12, -114, 2.2, ['kkreyong', 3], ['banjjok', 4]],
  [67, 107, 2.2, ['haak', 4]], [-110, -60, 2.2, ['mongdang', 4], ['haak', 4]], [-68, -97, 2.2, ['kkakkak', 4]],
  [87, 107, 2.2, ['haak', 5], ['haak', 5]], [102, -93, 2.2, ['mongdang', 5], ['banjjok', 5]],
].map(([x, z, r, ...mobs]) => ({ x, z, r, mobs: mobs.map(([kind, lv]) => ({ kind, lv })) }));
export const VILLAGE_MOBS = VILLAGE_MONSTERS.flatMap((s) => s.mobs.map((m, k) => ({ ...m, x: s.x, z: s.z, r: k ? s.r / 2 : s.r })));
// ── 광장 새 ── 이 파일 맨 끝 (마을 길막이를 모두 만든 뒤에 길을 짜야 해서)

// 포탈: 이 자리를 지나가면 to 번 포탈 앞(그 포탈이 바라보는 쪽 ARRIVE m)으로 순간이동
// rot: 포탈이 바라보는 쪽 (나오는 사람이 걸어가는 쪽). 문 양쪽 기둥은 부딪힌다
export const PORTAL = { reach: 0.7, arrive: 2.0, half: 0.85, pillar: 0.22 };
const SWAMP_GATE_AT = { x: 72, z: 40 }; // 안개 늪 포탈: 들판 가운데에서 서쪽 x · 남쪽 z (m)
export const PORTALS = [
  // 사냥터 포탈 (2027-01-01): 들어서면 갈 사냥터를 고른다 (HUNT_AREAS, 열린 곳만 보인다). 열린 곳이 들판뿐이면 고르지 않고 바로 들판으로 (to: 1)
  { name: '사냥터', x: 3.6, z: 14.9, rot: Math.atan2(PLAZA.x - 3.6, PLAZA.z - 14.9), to: 1, gen: [5.4, 8.4] }, // 넓힌 광장 남쪽 큰길 어귀 동쪽 (놀이터 포탈과 마주 선 문 한 쌍), 광장 가운데를 바라봄 · gen: 예전 자리 (숲 만들기)
  { name: '마을', x: FIELD.x, z: FIELD.z + 62, rot: Math.PI, to: 0 }, // 들판 남쪽 끝, 들판 안쪽(-z)을 바라봄
  // 깊은 숲 (shared/forest.js): 들판 북동쪽(오른쪽 위) 가장자리 (몬스터 자리·보스 싸움터에서 떨어진 곳, 서쪽 안개 늪 포탈과 따로), 들판 가운데를 바라봄.
  // gone: 사냥터끼리 잇는 포탈은 없앴다 (2027-01-01). 서 있지도 않고 지나갈 수도 없다. 칸은 그대로 둔다: 들판 나무·몬스터 자리를 뽑을 때 이 자리를 피했고(지우면 저장된 나무 번호가 바뀐다), 입구 포탈이 to 로 제 짝을 가리킨다
  // home: 사냥터 입구의 포탈은 마을 사냥터 포탈 앞으로 나간다 (to 는 짝 번호일 뿐 가는 곳이 아니다)
  { name: '깊은 숲', x: FIELD.x + 52, z: FIELD.z - 48, rot: Math.atan2(-52, 48), to: 3, lock: 'forest', gone: true },
  { name: '마을', x: FOREST_ENTRY.x, z: FOREST_ENTRY.z, rot: Math.atan2(-1, -1), to: 2, home: true }, // 깊은 숲 남동쪽 끝 입구, 숲 안쪽(북서)을 바라봄
  // 안개 늪 (shared/swamp.js): 들판 서쪽 가장자리. 잠금은 엄마곰의 굴 매우 어려움 (shared/dungeon.js swampOpen)
  { name: '안개 늪', x: FIELD.x - SWAMP_GATE_AT.x, z: FIELD.z + SWAMP_GATE_AT.z, rot: Math.atan2(SWAMP_GATE_AT.x, -SWAMP_GATE_AT.z), to: 5, lock: 'swamp', gone: true },
  { name: '마을', x: SWAMP_ENTRY.x, z: SWAMP_ENTRY.z, rot: -Math.PI / 2, to: 4, home: true }, // 안개 늪 동쪽 가운데 입구, 늪 안쪽(서쪽)을 바라봄
  // 레이드 (shared/raid.js): 들어가는 포탈은 없다 (오른쪽 ⚔️ 레이드 단추 → 서버 'raidGo'). 싸움터 남쪽 끝의 나가는 포탈은 마을 광장으로 (ESC 메뉴로도 나간다)
  { name: '마을', ...RAID_EXIT, to: 0, raidOut: true },
];
// 포탈을 지나면 나오는 곳: 사냥터 입구(home)는 마을 사냥터 포탈 앞 · 없앤 포탈(gone)은 null
export const portalDest = (p) => (!p || p.gone ? null : p.home ? PORTALS[0] : PORTALS[p.to]);
// 사냥터 포탈에서 고르는 곳: 열린 곳만 보인다 (open) · gate() 그 사냥터 입구의 포탈 (그 앞에 내린다)
export const HUNT_AREAS = [
  { key: 'field', name: '들판', lv: 'Lv 1~20', open: () => true, gate: () => PORTALS[1] },
  { key: 'forest', name: '깊은 숲', lv: 'Lv 20~30', open: forestOpen, gate: () => PORTALS[PORTALS.find((p) => p.name === '깊은 숲').to] },
  { key: 'swamp', name: '안개 늪', lv: 'Lv 30~40', open: swampOpen, gate: () => PORTALS[PORTALS.find((p) => p.name === '안개 늪').to] },
  { key: 'desert', name: '모래바람 사막', lv: 'Lv 40~50', open: desertOpen, gate: () => PORTALS[PORTALS.find((p) => p.name === '사막').to] },
  { key: 'mount', name: '눈꽃 설산', lv: 'Lv 50~60', open: mountOpen, gate: () => PORTALS.find((p) => p.mount) },
];
export const huntAreas = (dc) => HUNT_AREAS.filter((a) => a.open(dc));
export const portalArrive = (p) => ({ x: p.x + Math.sin(p.rot) * PORTAL.arrive, z: p.z + Math.cos(p.rot) * PORTAL.arrive, rot: p.rot });
const portalPillars = (p) => [-1, 1].map((k) => ({ x: p.x + Math.cos(p.rot) * PORTAL.half * k, z: p.z - Math.sin(p.rot) * PORTAL.half * k, r: PORTAL.pillar }));
// 들판 던전 '애기곰의 숲길' 들어가는 포탈 (shared/dungeon.js): 들판 가운데 공터 곁 흙길 옆, 들판 가운데를 바라봄
export const FIELD_DG_GATE = { name: DG_GATE.name, x: FIELD.x + DG_GATE.dx, z: FIELD.z + DG_GATE.dz, rot: Math.atan2(-DG_GATE.dx, -DG_GATE.dz) };
// 던전마다 들어가는 포탈 (월드 자리): map 'field' 는 들판 가운데에서 잰 자리, 그 밖(깊은 숲 등)은 월드 자리 그대로 (rot 을 주면 그쪽을 바라봄)
export const DG_ENTRY_GATES = DUNGEONS.map((D) => (D.gate.map === 'field'
  ? { name: D.name, x: FIELD.x + D.gate.dx, z: FIELD.z + D.gate.dz, rot: Math.atan2(-D.gate.dx, -D.gate.dz) }
  : { name: D.name, x: D.gate.x, z: D.gate.z, rot: D.gate.rot ?? 0 }));
export const dgGateOf = (kind) => DG_ENTRY_GATES[kind] ?? FIELD_DG_GATE;

function generateField(seed = 20261123) {
  const rand = mulberry32(seed);
  const trees = [];
  const rocks = [];
  const gate = PORTALS[1];
  const ok = (x, z, margin, list) => {
    if (Math.hypot(x - FIELD.x, z - FIELD.z) > fieldEdge(x, z) - 1.5 - margin) return false;
    if (Math.abs(x - FIELD.x) < 2 + margin && z > FIELD.z - 2 && z < gate.z + 2) return false; // 포탈 → 가운데 흙길
    if (Math.hypot(x - FIELD_POND.x, z - FIELD_POND.z) < FIELD_POND.r + 1 + margin) return false;
    for (const m of FIELD_MONSTERS) if (Math.hypot(x - m.x, z - m.z) < m.r + 1.4 + margin) return false;
    for (const o of list) { const dx = x - o.x, dz = z - o.z, r = o.r + margin; if (r > 0 && dx * dx + dz * dz < r * r) return false; } // 제곱으로 견줌: hypot 은 느리고, 놓을 때마다 이미 놓은 수천 개와 견준다 (자리는 예전과 같음을 체크섬으로 확인)
    return true;
  };
  const rnd = () => (rand() * 2 - 1) * FIELD.r;
  // 들판 안에 띄엄띄엄 선 나무 몇 그루 (넓게 트여 사냥하기 좋게)
  for (let i = 0; i < 2000 && trees.length < 124; i++) {
    const x = FIELD.x + rnd();
    const z = FIELD.z + rnd();
    const s = 0.85 + rand() * 0.5;
    if (ok(x, z, 2.5, trees)) trees.push({ x, z, s, r: 0.55 * s, kind: rand() < 0.3 ? 1 : 0 });
  }
  const all = [...trees];
  for (let i = 0; i < 2000 && rocks.length < 141; i++) {
    const x = FIELD.x + rnd();
    const z = FIELD.z + rnd();
    const s = 0.45 + rand() * 0.7;
    if (ok(x, z, 1.2, all)) {
      const rock = { x, z, s, r: 0.6 * s, rot: rand() * Math.PI };
      rocks.push(rock);
      all.push(rock);
    }
  }
  // 지형지물 (부딪힘): 쓰러진 통나무 · 그루터기 · 덤불 · 건초더미 · 돌탑 · 큰 바위 언덕(여러 덩이, 삽으로 못 깸) · 버섯 무리(장식, 안 부딪힘)
  // [종류, 개수, 부딪힘 반지름(크기 1), 높이(크기 1), 띄울 거리]
  const props = [];
  const KINDS = [['log', 22, 0.32, 0.55, 2.2], ['stump', 31, 0.38, 0.45, 1], ['bush', 48, 0.6, 0.85, 1], ['hay', 17, 0.65, 1.1, 1.6],
    ['cairn', 14, 0.45, 1.1, 1.4], ['outcrop', 9, 2.4, 1.7, 2.5], ['mushroom', 48, 0, 0, 0.4]];
  for (const [kind, n, r, h, margin] of KINDS) {
    for (let i = 0, made = 0; i < 1800 && made < n; i++) {
      const x = FIELD.x + rnd();
      const z = FIELD.z + rnd();
      const s = 0.85 + rand() * 0.4;
      if (!ok(x, z, margin + r * s, all)) continue;
      const o = { kind, x, z, s, rot: rand() * Math.PI * 2, r: r * s, h: h * s };
      props.push(o);
      if (r) all.push(o);
      made++;
    }
  }
  // 부딪힘 원: 통나무는 길쭉해서 원 셋을 늘어놓고, 바위 언덕은 덩이마다 (모양은 field.js 와 맞춤)
  const propCircles = propCirclesOf(props);
  // 꺾을 수 있는 들꽃(채집·무당벌레·꿀벌 자리): 무리 지어 핀다
  const flowers = [];
  for (let i = 0; i < 7500 && flowers.length < 352; i++) {
    const c = flowers.length % 8 ? flowers[flowers.length - 1] : null; // 8송이마다 새 무리
    const x = c ? c.x + (rand() * 2 - 1) * 1.6 : FIELD.x + rnd();
    const z = c ? c.z + (rand() * 2 - 1) * 1.6 : FIELD.z + rnd();
    if (ok(x, z, 0.4, all) && Math.hypot(x - FIELD.x, z - FIELD.z) > 3.6) flowers.push({ x, z, c: Math.floor(rand() * 0), s: 0.7 + rand() * 0.5 });
  }
  // 사과나무: 가운데 공터에서 가까운 둥근 나무 4그루 (FIELD_MAP.trees 번호)
  const fruitTrees = trees.map((t, i) => ({ i, d: Math.hypot(t.x - FIELD.x, t.z - FIELD.z), k: t.kind }))
    .filter((o) => o.k === 0 && o.d > 6).sort((a, b) => a.d - b.d).slice(0, 4).map((o) => o.i);
  const fruitKinds = fruitTrees.map(() => 'apple');
  // 들판에만 있는 것: 둥근 나무 둘에 하나는 단풍나무(kind 2, 붉은 잎), 나머지는 자작나무(kind 7, 하얀 껍질 달걀꼴) · 바위 다섯에 둘은 부싯돌 바위 (stone: 'flint', 푸르스름한 회색)
  // (무작위 수를 더 뽑지 않고 번호로 정한다: 다른 나무·바위·꽃 자리가 그대로 남게)
  trees.forEach((t, i) => { if (t.kind === 0 && !fruitTrees.includes(i)) t.kind = i % 2 === 0 ? 2 : 7; });
  rocks.forEach((o, k) => { if (k % 5 < 2) o.stone = 'flint'; });
  const colliders = [...trees, ...rocks].map((o) => ({ x: o.x, z: o.z, r: o.r }));
  rocks.forEach((_, k) => { colliders[trees.length + k].rock = k; }); // 마을 목록에 합칠 때 번호를 고친다 (아래)
  colliders.push(...portalPillars(gate));
  colliders.push(...propCircles);
  return { trees, rocks, colliders, props, propCircles, flowers: flowers.filter((_, i) => i % 4 === 0), fruitTrees, fruitKinds }; // 들판 민들레도 드문드문
}
// 지형지물 부딪힘 원: 통나무는 길쭉해서 원 셋을 늘어놓고, 바위 언덕은 덩이마다 (모양은 field.js propParts 와 맞춤)
function propCirclesOf(props) {
  return props.flatMap((o) => {
    if (o.kind === 'log') return [-0.85, 0, 0.85].map((k) => ({ x: o.x + Math.cos(o.rot) * k * o.s, z: o.z - Math.sin(o.rot) * k * o.s, r: 0.3 * o.s, h: o.h }));
    if (o.kind === 'outcrop') return outcropStones(o).map((b) => ({ x: b.x, z: b.z, r: b.r * 0.9, h: b.r * 1.3 }));
    return o.r ? [{ x: o.x, z: o.z, r: o.r, h: o.h }] : [];
  });
}
// 바위 언덕 하나를 이루는 덩이들 { x, z, r } (늘 같은 모양: 자리로 정함)
export function outcropStones(o) {
  const out = [];
  for (let k = 0; k < 4; k++) {
    const a = o.rot + k * 1.7;
    const d = k ? 0.9 + ((k * 0.37 + o.x) % 0.5) : 0;
    out.push({ x: o.x + Math.cos(a) * d * o.s, z: o.z + Math.sin(a) * d * o.s, r: (k ? 0.75 - k * 0.08 : 1.05) * o.s });
  }
  return out;
}

// 한 번만 만들어 두고 함께 쓴다
export const WORLD = generateWorld();
WORLD.colliders.push(...portalPillars(PORTALS[0]), ...portalPillars(PLAY_PORTAL), ...portalPillars(RUSH_PORTAL));
// 마을 부딪힘 원을 4m 칸에 나눠 둔다: 나무·바위가 2천 개 가까이라 걸을 때마다 다 훑지 않고 둘레 칸만 본다
const CELL = 4;
const cellKey = (cx, cz) => cx * 4096 + cz;
const VILLAGE_CELLS = new Map();
for (const c of WORLD.colliders) {
  const x0 = Math.floor((c.x - c.r - 1) / CELL), x1 = Math.floor((c.x + c.r + 1) / CELL);
  const z0 = Math.floor((c.z - c.r - 1) / CELL), z1 = Math.floor((c.z + c.r + 1) / CELL);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const k = cellKey(cx, cz);
    if (!VILLAGE_CELLS.has(k)) VILLAGE_CELLS.set(k, []);
    VILLAGE_CELLS.get(k).push(c);
  }
}
const NO_CELL = [];
// (x, z) 둘레(반지름 1m 까지)의 마을 부딪힘 원
const villageCollidersNear = (x, z) => VILLAGE_CELLS.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? NO_CELL;
export const FIELD_MAP = generateField();
// 들판 나무·바위·꽃도 마을 목록 뒤에 이어 붙인다: 벌목·바위 깨기·과일·채집·곤충이 번호 하나로 마을과 똑같이 돈다
// (들판 k 번째 나무 = WORLD.trees[FIELD_MAP.base.trees + k]). 부딪힘은 들판 것(FIELD_MAP.colliders)을 따로 본다
FIELD_MAP.base = { trees: WORLD.trees.length, rocks: WORLD.rocks.length, fruit: WORLD.fruitTrees.length };
for (const c of FIELD_MAP.colliders) if (c.rock !== undefined) c.rock += FIELD_MAP.base.rocks;
WORLD.fruitTrees.push(...FIELD_MAP.fruitTrees.map((k) => FIELD_MAP.base.trees + k));
WORLD.fruitKinds.push(...FIELD_MAP.fruitKinds);
WORLD.trees.push(...FIELD_MAP.trees);
WORLD.rocks.push(...FIELD_MAP.rocks);
WORLD.flowers.push(...FIELD_MAP.flowers);
for (const c of portalPillars(PORTALS[3])) addForestCollider(c);
RAID_PILLARS.push(...portalPillars(PORTALS.find((p) => p.raidOut))); // 레이드 나가는 포탈 기둥 (들판에는 레이드 포탈이 없다)
for (const c of portalPillars(PORTALS[5])) addSwampCollider(c);
for (const g of DG_ENTRY_GATES.filter((_, k) => DUNGEONS[k].gate.map === 'forest')) for (const c of portalPillars(g)) addForestCollider(c); // 숲 던전 포탈 기둥
for (const g of DG_ENTRY_GATES.filter((_, k) => DUNGEONS[k].gate.map === 'swamp')) for (const c of portalPillars(g)) addSwampCollider(c); // 늪 던전 포탈 기둥
for (const g of DG_ENTRY_GATES.filter((_, k) => DUNGEONS[k].gate.map === 'desert')) for (const c of portalPillars(g)) addDesertCollider(c); // 사막 던전 포탈 기둥
for (const g of DG_ENTRY_GATES.filter((_, k) => DUNGEONS[k].gate.map === 'mount')) for (const c of portalPillars(g)) addMountCollider(c); // 설산 던전 포탈 기둥
FIELD_MAP.colliders.push(...portalPillars(FIELD_DG_GATE)); // 던전 포탈 기둥 (들판 지도를 만든 뒤에 붙여 나무·바위 자리와 번호는 그대로)
// ── 깊은 숲 채집: 벨 수 있는 숲 나무 · 캘 수 있는 숲 바위 ── (docs/숲_사냥터_설계.md 6장)
// 숲 꾸밈 나무(FOREST_MAP.trees)와 따로, 들판처럼 마을 목록 뒤(들판 다음)에 이어 붙인다: 벌목·바위 깨기·도토리가 번호 하나로 똑같이 돈다
// 나무 kind 3 숲 참나무(둥근, 어귀·골짜기에 많음, 몇 그루에 도토리) · 4 전나무(뾰족, 깊을수록 많음)
// 바위 stone: 'mossstone' 이끼 돌(어귀·골짜기) · 'glowstone' 푸른 빛돌(반딧불 숲속)
// 자리: 흙길·입구·보스 공터·웅덩이·던전 공터·몬스터 도는 길·덤불·꾸밈 나무를 피한다. 정해진 씨앗이라 늘 같은 자리 (번호가 저장된 쓰러진 나무와 맞게)
function generateForestGather(seed = 20261213) {
  const rand = mulberry32(seed);
  const trees = [];
  const rocks = [];
  const ok = (x, z, r, list) => {
    if (forestEdge(x, z) < r + 2 || forestBlocked(x, z, r + 1.2)) return false;
    if (forestPathDist(x, z) < FOREST_PATH_HALF + 1.5 + r) return false;
    if (Math.hypot(x - FOREST_ENTRY.x, z - FOREST_ENTRY.z) < 16 + r) return false;
    for (const b of FOREST_BOSSES) if (Math.hypot(x - b.x, z - b.z) < b.r + 2 + r) return false;
    if (Math.hypot(x - FOREST_DEEP.x, z - FOREST_DEEP.z) < FOREST_DEEP.r + 2 + r || Math.hypot(x - FOREST_POND.x, z - FOREST_POND.z) < FOREST_POND.r + 2 + r) return false;
    for (const g of Object.values(FOREST_DG)) if (Math.hypot(x - g.x, z - g.z) < g.r + 2 + r) return false;
    for (const m of FOREST_MONSTERS) if (Math.hypot(x - m.x, z - m.z) < m.r + 1.6 + r) return false;
    for (const o of list) { const dx = x - o.x, dz = z - o.z, rr = o.r + r + 2.2; if (dx * dx + dz * dz < rr * rr) return false; }
    return true;
  };
  const rnd = () => ({ x: FOREST.x0 + rand() * (FOREST.x1 - FOREST.x0), z: FOREST.z0 + rand() * (FOREST.z1 - FOREST.z0) });
  const all = [];
  for (let i = 0; i < 6000 && trees.length < 110; i++) {
    const { x, z } = rnd();
    const s = 0.95 + rand() * 0.45;
    const zone = Math.max(0, forestZone(x, z));
    const fir = rand() < [0.2, 0.5, 0.8][zone];
    if (!ok(x, z, 0.55 * s, all)) continue;
    const t = { x, z, s, r: 0.55 * s, kind: fir ? 4 : 3 };
    trees.push(t);
    all.push(t);
  }
  for (let i = 0; i < 6000 && rocks.length < 100; i++) {
    const { x, z } = rnd();
    const s = 0.5 + rand() * 0.7;
    if (!ok(x, z, 0.6 * s, all)) continue;
    const rock = { x, z, s, r: 0.6 * s, rot: rand() * Math.PI, stone: forestZone(x, z) >= 2 ? 'glowstone' : 'mossstone' };
    rocks.push(rock);
    all.push(rock);
  }
  // 버섯 자리: 나무·바위 사이 숲 땅에 무리 지어 (어귀 느타리·표고 · 골짜기 표고·싸리·느타리 · 반딧불 숲속은 거의 빛버섯)
  const mush = [];
  const MZ = [['mush_oyster', 'mush_shiitake'], ['mush_shiitake', 'mush_coral', 'mush_oyster'], ['mush_glow', 'mush_glow', 'mush_glow', 'mush_coral']];
  for (let i = 0; i < 8000 && mush.length < 72; i++) {
    const c = mush.length % 4 ? mush[mush.length - 1] : null; // 넷씩 한 무리
    const p = c ? { x: c.x + (rand() * 2 - 1) * 1.4, z: c.z + (rand() * 2 - 1) * 1.4 } : rnd();
    if (!ok(p.x, p.z, 0.25, all)) { if (c && rand() < 0.2) mush.length -= mush.length % 4; continue; }
    if (mush.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 0.7)) continue;
    const list = MZ[Math.max(0, forestZone(p.x, p.z))];
    mush.push({ x: p.x, z: p.z, c: 0, s: 0.8 + rand() * 0.4, m: c ? c.m : list[Math.floor(rand() * list.length)] });
  }
  // 도토리 참나무: 어귀·골짜기 숲 참나무 셋에 하나 (입구에서 가까운 것부터 12그루)
  const fruitTrees = trees.map((t, i) => ({ i, t })).filter(({ t }) => t.kind === 3 && forestZone(t.x, t.z) <= 1)
    .sort((a, b) => forestDepth(a.t.x, a.t.z) - forestDepth(b.t.x, b.t.z)).filter((_, k) => k % 3 === 0).slice(0, 12).map((o) => o.i);
  const fruitKinds = fruitTrees.map(() => FOREST_FRUIT);
  // 꾸밈 나무 (못 베는, 부딪힘만): 남은 숲 땅을 빽빽하게. 위 목록을 다 뽑은 뒤라 채집 번호는 그대로
  // 채집 나무·바위 둘레는 2.2m, 꾸밈 나무끼리는 깊이에 따라 1.8~0.9m 틈을 남겨 사이로 걸어 다닌다. 샘·덤불 벽 빈틈 옆은 비운다
  const deco = [];
  const drand = mulberry32(seed + 7);
  const near = new Map(); // 3m 칸 → 꾸밈 나무 (가까운 것만 견줘 본다)
  const key = (x, z) => Math.floor(x / 3) * 4096 + Math.floor(z / 3);
  for (let gx = FOREST.x0; gx < FOREST.x1; gx += 2) for (let gz = FOREST.z0; gz < FOREST.z1; gz += 2) { // 흔들린 격자 자리
    const x = gx + drand() * 1.4, z = gz + drand() * 1.4;
    const s = 0.9 + drand() * 0.6, r = 0.5 * s;
    if (!ok(x, z, r, all) || FOREST_SPRINGS.some((sp) => Math.hypot(x - sp.x, z - sp.z) < sp.r + 1 + r)) continue;
    const a = Math.atan2(z - FOREST_ENTRY.z, x - FOREST_ENTRY.x);
    if (FOREST_WALLS.some((W) => Math.abs(forestDepth(x, z) - W.r) < 8 + r && W.gaps.some((g) => Math.abs(a - g.a) * W.r < g.w / 2 + 6))) continue; // 벽 빈틈 앞뒤
    if (mush.some((o) => Math.hypot(o.x - x, o.z - z) < r + 0.8)) continue;
    const gap = 1.8 - 0.9 * Math.min(1, forestDepth(x, z) / 220); // 깊을수록 빽빽하게 (어귀 1.8m → 반딧불 숲속 0.9m, 사람 지름 0.7m 보다는 넓게)
    let crowd = false;
    for (let dx = -1; dx <= 1 && !crowd; dx++) for (let dz = -1; dz <= 1 && !crowd; dz++) crowd = (near.get(key(x + dx * 3, z + dz * 3)) ?? []).some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + gap);
    if (crowd) continue;
    const deep = forestDepth(x, z) / 230;
    const t = { x, z, s, r, look: drand() < 0.3 + deep * 0.4 ? 1 : drand() < 0.5 ? 2 : 0 };
    deco.push(t);
    if (!near.has(key(x, z))) near.set(key(x, z), []);
    near.get(key(x, z)).push(t);
  }
  return { trees, rocks, fruitTrees, fruitKinds, mush: mush.slice(0, mush.length - (mush.length % 4)), deco };
}
export const FOREST_GATHER = generateForestGather();
FOREST_GATHER.base = { trees: WORLD.trees.length, rocks: WORLD.rocks.length, fruit: WORLD.fruitTrees.length, flowers: WORLD.flowers.length };
WORLD.flowers.push(...FOREST_GATHER.mush);
WORLD.fruitTrees.push(...FOREST_GATHER.fruitTrees.map((k) => FOREST_GATHER.base.trees + k));
WORLD.fruitKinds.push(...FOREST_GATHER.fruitKinds);
WORLD.trees.push(...FOREST_GATHER.trees);
WORLD.rocks.push(...FOREST_GATHER.rocks);
for (const t of FOREST_GATHER.deco) addForestCollider(t);
// 숲 채집 나무·바위 부딪힘: 마을처럼 쓰러진 나무는 밑동만큼, 깨진 바위·파낸 밑동은 지나간다 (forest.js 는 이 파일을 못 불러 여기서 따로 본다)
const FOREST_GATHER_CELLS = new Map();
[...FOREST_GATHER.trees.map((t, k) => ({ x: t.x, z: t.z, r: t.r, s: t.s, tree: FOREST_GATHER.base.trees + k })),
  ...FOREST_GATHER.rocks.map((o, k) => ({ x: o.x, z: o.z, r: o.r, rock: FOREST_GATHER.base.rocks + k }))].forEach((c) => {
  for (let cx = Math.floor((c.x - c.r - 1) / CELL); cx <= Math.floor((c.x + c.r + 1) / CELL); cx++) {
    for (let cz = Math.floor((c.z - c.r - 1) / CELL); cz <= Math.floor((c.z + c.r + 1) / CELL); cz++) {
      const k = cellKey(cx, cz);
      if (!FOREST_GATHER_CELLS.has(k)) FOREST_GATHER_CELLS.set(k, []);
      FOREST_GATHER_CELLS.get(k).push(c);
    }
  }
});
function forestGatherBlocked(x, z, radius) {
  for (const c of FOREST_GATHER_CELLS.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? NO_CELL) {
    if (c.rock !== undefined && ROCKS_GONE.has(c.rock)) continue;
    if (c.tree !== undefined && STUMPS_GONE.has(c.tree)) continue;
    const rr = (c.tree !== undefined && TREES_DOWN.has(c.tree) ? STUMP_R * c.s : c.r) + radius;
    const dx = x - c.x, dz = z - c.z;
    if (dx * dx + dz * dz < rr * rr) return true;
  }
  return false;
}
// ── 안개 늪 채집: 벨 수 있는 버드나무(kind 5)·고사목(kind 6) · 캘 수 있는 진흙 돌·조개돌 바위 · 맨손으로 따는 부들·연꽃·연근 ── (docs/늪_사냥터_설계.md 6장)
// 숲 채집 뒤에 이어 붙인다 (번호가 맨 뒤라 저장된 쓰러진 나무·깨진 바위 번호는 그대로). 꾸밈 나무(SWAMP_MAP.trees)·웅덩이·길·몬스터 길을 피한다
function generateSwampGather(seed = 20261215) {
  const rand = mulberry32(seed);
  const trees = [], rocks = [], plants = [];
  const ok = (x, z, r, list) => {
    if (swampEdge(x, z) < r + 2 || swampBlocked(x, z, r + 1.2)) return false;
    if (swampPathDist(x, z) < SWAMP_PATH_HALF + 1.5 + r || swampDepth(x, z) < 16 + r) return false;
    if (nearSwampBoss(x, z, 8 + r) || Math.hypot(x - SWAMP_DG.x, z - SWAMP_DG.z) < SWAMP_DG.r + 2 + r) return false;
    for (const m of SWAMP_MONSTERS) if (Math.hypot(x - m.x, z - m.z) < m.r + 1.6 + r) return false;
    for (const o of list) { const dx = x - o.x, dz = z - o.z, rr = o.r + r + 2.2; if (dx * dx + dz * dz < rr * rr) return false; }
    return true;
  };
  const rnd = () => ({ x: SWAMP.x0 + rand() * (SWAMP.x1 - SWAMP.x0), z: SWAMP.z0 + rand() * (SWAMP.z1 - SWAMP.z0) });
  const all = [];
  for (let i = 0; i < 6000 && trees.length < 80; i++) {
    const { x, z } = rnd();
    const s = 0.95 + rand() * 0.4;
    if (!ok(x, z, 0.55 * s, all)) continue;
    const t = { x, z, s, r: 0.55 * s, kind: rand() < [0.15, 0.4, 0.7][Math.max(0, swampZone(x, z))] ? 6 : 5 }; // 깊을수록 고사목
    trees.push(t);
    all.push(t);
  }
  for (let i = 0; i < 6000 && rocks.length < 70; i++) {
    const { x, z } = rnd();
    const s = 0.5 + rand() * 0.7;
    if (!ok(x, z, 0.6 * s, all)) continue;
    const rock = { x, z, s, r: 0.6 * s, rot: rand() * Math.PI, stone: swampZone(x, z) >= 2 ? 'shellstone' : 'mudstone' };
    rocks.push(rock);
    all.push(rock);
  }
  // 풀 자리: 웅덩이 물가에 연꽃 무리, 그 밖은 부들 무리 (안개 수렁은 셋에 하나 연근). 넷씩 한 무리
  for (const p of SWAMP_MAP.pools) {
    for (let k = 0, tries = 0; k < 4 && tries < 40; tries++) {
      const a = rand() * Math.PI * 2, d = p.r + 0.5 + rand() * 0.6;
      const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      if (swampBlocked(x, z, 0.2) || plants.some((o) => Math.hypot(o.x - x, o.z - z) < 0.7)) continue;
      plants.push({ x, z, c: 0, s: 0.8 + rand() * 0.4, m: 'reed_lotus' });
      k++;
    }
  }
  for (let i = 0; i < 12000 && plants.length < 160; i++) {
    const c = plants.length % 4 ? plants[plants.length - 1] : null;
    const q = c ? { x: c.x + (rand() * 2 - 1) * 1.4, z: c.z + (rand() * 2 - 1) * 1.4 } : rnd();
    if (!ok(q.x, q.z, 0.25, all)) { if (c && rand() < 0.2) plants.length -= plants.length % 4; continue; }
    if (plants.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 0.7)) continue;
    plants.push({ x: q.x, z: q.z, c: 0, s: 0.8 + rand() * 0.4, m: c ? c.m : swampZone(q.x, q.z) >= 2 && rand() < 0.5 ? 'reed_root' : 'reed_cattail' });
  }
  return { trees, rocks, plants: plants.slice(0, plants.length - (plants.length % 4)) };
}
export const SWAMP_GATHER = generateSwampGather();
SWAMP_GATHER.base = { trees: WORLD.trees.length, rocks: WORLD.rocks.length, flowers: WORLD.flowers.length };
WORLD.flowers.push(...SWAMP_GATHER.plants);
WORLD.trees.push(...SWAMP_GATHER.trees);
WORLD.rocks.push(...SWAMP_GATHER.rocks);
// 부딪힘: 숲 채집 칸(FOREST_GATHER_CELLS)에 함께 넣어 쓰러진 나무·깨진 바위 셈을 같이 쓴다 (isBlocked 늪 줄에서 forestGatherBlocked)
[...SWAMP_GATHER.trees.map((t, k) => ({ x: t.x, z: t.z, r: t.r, s: t.s, tree: SWAMP_GATHER.base.trees + k })),
  ...SWAMP_GATHER.rocks.map((o, k) => ({ x: o.x, z: o.z, r: o.r, rock: SWAMP_GATHER.base.rocks + k }))].forEach((c) => {
  for (let cx = Math.floor((c.x - c.r - 1) / CELL); cx <= Math.floor((c.x + c.r + 1) / CELL); cx++) {
    for (let cz = Math.floor((c.z - c.r - 1) / CELL); cz <= Math.floor((c.z + c.r + 1) / CELL); cz++) {
      const k = cellKey(cx, cz);
      if (!FOREST_GATHER_CELLS.has(k)) FOREST_GATHER_CELLS.set(k, []);
      FOREST_GATHER_CELLS.get(k).push(c);
    }
  }
});
// 과일나무 k(WORLD.fruitTrees 순서)에 열리는 과일 (마을 복숭아·오렌지·배 · 들판 사과·체리 · 깊은 숲 도토리·머루 · 안개 늪 블루베리)
export const fruitOf = (k) => WORLD.fruitKinds[k];

// 들판 부딪힘도 숲처럼 CELL 칸으로 나눠 가까운 것만 본다: 몬스터마다 걸음마다 483개를 모두 훑었다.
// 포탈 기둥이 나중에 붙으므로 처음 물을 때 나누고, 개수가 바뀌면 다시 나눈다
let fieldCellMap = null, fieldCellN = -1;
function fieldCells() {
  if (fieldCellN === FIELD_MAP.colliders.length) return fieldCellMap;
  fieldCellMap = new Map();
  fieldCellN = FIELD_MAP.colliders.length;
  for (const c of FIELD_MAP.colliders) {
    for (let cx = Math.floor((c.x - c.r - 1) / CELL); cx <= Math.floor((c.x + c.r + 1) / CELL); cx++) {
      for (let cz = Math.floor((c.z - c.r - 1) / CELL); cz <= Math.floor((c.z + c.r + 1) / CELL); cz++) {
        const k = cellKey(cx, cz);
        if (!fieldCellMap.has(k)) fieldCellMap.set(k, []);
        fieldCellMap.get(k).push(c);
      }
    }
  }
  return fieldCellMap;
}
function fieldBlocked(x, z, radius) {
  if (Math.hypot(x - FIELD.x, z - FIELD.z) > fieldEdge(x, z) - radius) return true;
  if (Math.hypot(x - FIELD_POND.x, z - FIELD_POND.z) < FIELD_POND.r + radius * 0.3) return true;
  const near = radius > 1 ? FIELD_MAP.colliders : fieldCells().get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? NO_CELL; // 칸은 반지름 1m 까지만 맞다
  for (const c of near) {
    if (c.rock !== undefined && ROCKS_GONE.has(c.rock)) continue;
    const rr = c.r + radius, dx = x - c.x, dz = z - c.z;
    if (dx * dx + dz * dz < rr * rr) return true;
  }
  return false;
}

// 학생들이 지은 건물 (화면만 채운다: 한 화면 = 마을 하나. 서버는 학급 마을이 여럿이라 방마다 따로 본다 — server/build.js)
// bridge(x, z, r): 새 다리 위인지 · solid(x, z, r): 다 지은 건물에 막히는지 (shared/ages.js 의 onNewBridge·inBuilt)
export const BUILT_HOOK = { bridge: null, solid: null, room: null };
// 집 안 30칸 (shared/house.js): 섬 북쪽 바다 너머. 이 선보다 북쪽은 집 안이라 BUILT_HOOK.room 이 막힌 곳을 정한다 (없으면 다 막힘)
export const ROOMS_Z = -170;
// 막힌 곳인지 판정 (화면과 서버가 똑같이 사용)
export function isBlocked(x, z, radius = PLAYER_RADIUS) {
  if (inArena(x, z)) return arenaBlocked(x, z, radius); // 활쏘기 대결장 (집 방들과 같은 바다 너머 남쪽이라 먼저 본다)
  if (z < ROOMS_Z) return BUILT_HOOK.room ? BUILT_HOOK.room(x, z, radius) : true;
  if (inRace(x, z)) return raceBlocked(x, z, radius);
  if (inDungeon(x, z)) return dungeonBlocked(x, z, radius); // 들판 던전 (들판과 z 가 같아 들판보다 먼저 본다)
  if (inRaid(x, z)) return raidBlocked(x, z, radius); // 레이드 싸움터 (들판과 z 가 같아 들판보다 먼저 본다)
  if (inAbyss(x, z)) return abyssBlocked(x, z, radius); // 지하 던전 칸 (들판과 z 가 같아 들판보다 먼저 본다)
  if (inRush(x, z)) return rushBlocked(x, z, radius); // 몬스터 러시 야영지 (들판과 z 가 같아 들판보다 먼저 본다)
  if (inDesert(x, z)) return desertBlocked(x, z, radius) || forestGatherBlocked(x, z, radius); // 사막 (들판과 z 가 같아 들판보다 먼저 본다)
  if (inMount(x, z)) return mountBlocked(x, z, radius) || forestGatherBlocked(x, z, radius); // 눈꽃 설산 (들판과 z 가 같아 들판보다 먼저 본다)
  if (inSwamp(x, z)) return swampBlocked(x, z, radius) || forestGatherBlocked(x, z, radius); // 안개 늪 (들판과 z 가 같아 들판보다 먼저 본다)
  if (inForest(x, z)) return forestBlocked(x, z, radius) || forestGatherBlocked(x, z, radius) || !!forestSpringAt(x, z, -radius * 0.3); // 깊은 숲 (들판과 z 가 같아 들판보다 먼저 본다)
  if (inField(x, z)) return fieldBlocked(x, z, radius) || forestGatherBlocked(x, z, radius); // 들판 체리나무도 (과일 전용 나무 FRUIT_GROVE)
  if (islandN(x, z) > shoreN(x, z) - BEACH.walk) return true; // 바다
  if (lakeDist(x, z) < radius * 0.3) return true; // 호수
  const onBridge = Math.abs(x - BRIDGE.x) < BRIDGE.halfWidth - radius * 0.5 || !!BUILT_HOOK.bridge?.(x, z, radius);
  if (!onBridge && Math.abs(z - riverCenterZ(x)) < RIVER_HALF_WIDTH + radius * 0.3) return true;
  if (BUILT_HOOK.solid?.(x, z, radius)) return true;
  if (forestGatherBlocked(x, z, radius)) return true; // 마을 오렌지·배나무 (과일 전용 나무 FRUIT_GROVE)
  for (const c of (radius <= 1 ? villageCollidersNear(x, z) : WORLD.colliders)) {
    if (c.rock !== undefined && ROCKS_GONE.has(c.rock)) continue; // 곡괭이로 깨뜨린 바위는 지나갈 수 있다
    if (c.tree !== undefined && STUMPS_GONE.has(c.tree)) continue; // 밑동까지 파낸 나무 자리
    if (c.sign !== undefined && SIGNS_GONE.has(c.sign)) continue; // 치운 공사 표지판
    const dx = x - c.x;
    const dz = z - c.z;
    const rr = (c.tree !== undefined && TREES_DOWN.has(c.tree) ? STUMP_R * c.s : c.r) + radius; // 쓰러진 나무는 밑동만큼만 막는다
    if (dx * dx + dz * dz < rr * rr) return true;
  }
  return false;
}
// 곡괭이로 깨뜨려 지금 없는 마을 바위 번호 (서버가 정하고, 화면은 서버 상태로 채운다)
export const ROCKS_GONE = new Set();
// 꺾여서 다시 피기를 기다리는 꽃 번호 (WORLD.flowers · 화면이 서버 상태로 채운다)
export const FLOWERS_GONE = new Set();
// 도끼로 다 베어 쓰러져 밑동만 남은 나무 번호 (화면은 서버 상태를 받아 채운다. 찍기·흔들기 대상에서 빠진다)
export const TREES_DOWN = new Set();
// 삽으로 밑동까지 파낸 나무 번호 (다시 자랄 때까지 그 자리는 비어 있다)
export const STUMPS_GONE = new Set();
// 치운 공사 표지판 (건물 id): 안이 있는 건물은 Lv1 이 되면 표지판 대신 안에서 키운다 (화면만 채운다)
export const SIGNS_GONE = new Set();
export const STUMP_R = 0.3; // 밑동 반지름 (나무 크기 1일 때, m)

// ── 과일 전용 나무: 마을 오렌지·배 · 들판 체리 · 깊은 숲 머루 · 안개 늪 블루베리 ──
// 원래 있던 나무를 바꾸지 않고 빈 땅에 새로 심는다. WORLD.trees 맨 뒤에 붙여 저장된 나무 번호(쓰러진 나무 등)는 그대로
// 자리는 정해진 씨앗으로 뽑는다 (서버·화면이 같은 자리). 부딪힘은 FOREST_GATHER_CELLS 에 넣어 쓰러진 나무·파낸 밑동 셈을 같이 쓴다
const GROVES = [
  { fruit: 'orange', n: 4, at: 'village' }, { fruit: 'pear', n: 4, at: 'village' },
  { fruit: 'cherry', n: 5, at: 'field' }, { fruit: 'grape', n: 6, at: 'forest' }, { fruit: 'blueberry', n: 6, at: 'swamp' },
];
function generateFruitGrove(seed = 20261220) {
  const rand = mulberry32(seed);
  const gates = [...PORTALS, ...DG_ENTRY_GATES, FIELD_DG_GATE];
  const inLot = (x, z, m) => PLOTS.some((p) => [p, ...(p.hut ? [p.hut] : [])].some((q) => Math.abs(x - q.x) < q.w / 2 + m && Math.abs(z - q.z) < q.d / 2 + m));
  const away = (list, x, z, pad) => list.every((m) => Math.hypot(x - m.x, z - m.z) > (m.r ?? 0) + pad);
  const AREA = {
    village: { pick: () => { const a = rand() * Math.PI * 2, d = 14 + rand() * 30; return [PLAZA.x + Math.cos(a) * d, PLAZA.z + Math.sin(a) * d]; },
      ok: (x, z) => !inLot(x, z, 2.5) && !onRoad(x, z, 1.5) && !inPlaza(x, z, 2) && !planRoadLv(x, z, 1.5) && !townLotAt(x, z, 2.5) && !inHousing(x, z, 2) && lakeDist(x, z) > 2.5 && !nearRiver(x, z, 2.5) && away(VILLAGE_MONSTERS, x, z, 2.5) },
    field: { pick: () => [FIELD.x + (rand() * 2 - 1) * FIELD.r * 0.8, FIELD.z + (rand() * 2 - 1) * FIELD.r * 0.8],
      ok: (x, z) => inField(x, z) && !inForest(x, z) && !inSwamp(x, z) && Math.abs(x - FIELD.x) > 3 && away(FIELD_MONSTERS, x, z, 2.5) && Math.hypot(x - FIELD_BOSS.x, z - FIELD_BOSS.z) > FIELD_BOSS.arena + 3 },
    forest: { pick: () => [FOREST.x0 + rand() * (FOREST.x1 - FOREST.x0), FOREST.z0 + rand() * (FOREST.z1 - FOREST.z0)],
      ok: (x, z) => inForest(x, z) && forestZone(x, z) <= 1 && forestEdge(x, z) > 4 && forestPathDist(x, z) > FOREST_PATH_HALF + 2 && away(FOREST_MONSTERS, x, z, 2.5) && away(Object.values(FOREST_DG), x, z, 4) },
    swamp: { pick: () => [SWAMP.x0 + rand() * (SWAMP.x1 - SWAMP.x0), SWAMP.z0 + rand() * (SWAMP.z1 - SWAMP.z0)],
      ok: (x, z) => inSwamp(x, z) && swampZone(x, z) <= 1 && swampEdge(x, z) > 4 && swampPathDist(x, z) > SWAMP_PATH_HALF + 2 && swampDepth(x, z) > 18 && away(SWAMP_MONSTERS, x, z, 2.5)
        && !nearSwampBoss(x, z, 8) && Math.hypot(x - SWAMP_DG.x, z - SWAMP_DG.z) > SWAMP_DG.r + 4 },
  };
  const trees = [];
  for (const g of GROVES) {
    const A = AREA[g.at];
    for (let i = 0, made = 0; i < 4000 && made < g.n; i++) {
      const [x, z] = A.pick();
      const s = 0.95 + rand() * 0.2;
      if (!A.ok(x, z) || isBlocked(x, z, 1.8) || !away(gates, x, z, 6) || !away(trees, x, z, 3.5)) continue;
      trees.push({ x, z, s, r: 0.55 * s, kind: 0, fruit: g.fruit, at: g.at });
      made++;
    }
  }
  // 숲 웅덩이(물속 보스 자리)에 선 나무는 바깥 빈 땅으로 비켜 세운다. 난수를 더 뽑지 않아 다른 나무의 자리와 번호는 그대로다
  for (const t of trees) {
    const P = FOREST_POND, a = Math.atan2(t.z - P.z, t.x - P.x);
    if (t.at !== 'forest' || Math.hypot(t.x - P.x, t.z - P.z) > P.r) continue;
    for (let k = 0; k < 400; k++) {
      const b = a + ((k % 2 ? 1 : -1) * Math.ceil((k % 40) / 2) * Math.PI) / 20, d = P.r + 1.5 + Math.floor(k / 40), x = P.x + Math.cos(b) * d, z = P.z + Math.sin(b) * d;
      if (!AREA.forest.ok(x, z) || isBlocked(x, z, 1.8) || !away(gates, x, z, 6) || trees.some((o) => o !== t && Math.hypot(o.x - x, o.z - z) < 3.5)) continue;
      t.x = x; t.z = z;
      break;
    }
  }
  return trees;
}
export const FRUIT_GROVE = generateFruitGrove();
FRUIT_GROVE.base = WORLD.trees.length;
WORLD.fruitTrees.push(...FRUIT_GROVE.map((_, k) => FRUIT_GROVE.base + k));
WORLD.fruitKinds.push(...FRUIT_GROVE.map((t) => t.fruit));
WORLD.trees.push(...FRUIT_GROVE);
FRUIT_GROVE.forEach((t, k) => {
  const c = { x: t.x, z: t.z, r: t.r, s: t.s, tree: FRUIT_GROVE.base + k };
  for (let cx = Math.floor((c.x - c.r - 1) / CELL); cx <= Math.floor((c.x + c.r + 1) / CELL); cx++) {
    for (let cz = Math.floor((c.z - c.r - 1) / CELL); cz <= Math.floor((c.z + c.r + 1) / CELL); cz++) {
      const key = cellKey(cx, cz);
      if (!FOREST_GATHER_CELLS.has(key)) FOREST_GATHER_CELLS.set(key, []);
      FOREST_GATHER_CELLS.get(key).push(c);
    }
  }
});

// ── 모래바람 사막 채집: 야자나무(kind 8, 오아시스에 선 야자수 그대로)·가시나무(kind 9) · 사암·노을 돌 바위 · 맨손으로 따는 선인장 열매 ── (docs/사막_사냥터_설계.md 7장)
// 맨 뒤에 붙인다 (저장된 쓰러진 나무·깨진 바위 번호는 그대로). 사막이 넓어 걸어 다니는 길(큰길·오솔길) 둘레에 모아 둔다
function generateDesertGather(seed = 20261227) {
  const rand = mulberry32(seed);
  const trees = DESERT_MAP.palms.map((p) => ({ x: p.x, z: p.z, s: p.s, r: p.r, kind: 8 })), rocks = [], plants = [];
  const all = [];
  const FAR = 34; // 길에서 이만큼 안에만
  const ok = (x, z, r, pad = 2.4) => {
    const d = desertPathDist(x, z);
    if (d < DESERT_PATH_HALF + 1.6 + r || d > FAR || desertEdge(x, z) < r + 2 || openDist(x, z) < r + 1.5 || desertBlocked(x, z, r + 1.2)) return false;
    if (OASES.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + r + 1) || STOPS.some((o) => Math.hypot(x - o.x, z - o.z) < 6 + r)) return false;
    if (DESERT_BOSSES.some((b) => Math.hypot(x - b.x, z - b.z) < b.arena + 2 + r) || DESERT_MONSTERS.some((m) => Math.hypot(x - m.x, z - m.z) < m.r + 1.6 + r)) return false;
    if (DESERT_MAP.finds.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + r + 2.5) || DESERT_MAP.bits.some((o) => (o.kind === 'pear' || o.kind === 'drum' || o.kind === 'cairn') && Math.hypot(x - o.x, z - o.z) < o.r + r + 1)) return false;
    return all.every((o) => Math.hypot(x - o.x, z - o.z) > o.r + r + pad);
  };
  const rnd = () => ({ x: DESERT.x0 + rand() * (DESERT.x1 - DESERT.x0), z: DESERT.z0 + rand() * (DESERT.z1 - DESERT.z0) });
  for (let i = 0, n = 0; i < 20000 && n < 90; i++) {
    const { x, z } = rnd(), s = 0.85 + rand() * 0.4;
    if (!ok(x, z, 0.5 * s)) continue;
    const t = { x, z, s, r: 0.5 * s, kind: 9 };
    trees.push(t); all.push(t); n++;
  }
  for (let i = 0; i < 20000 && rocks.length < 90; i++) {
    const { x, z } = rnd(), s = 0.55 + rand() * 0.7;
    if (!ok(x, z, 0.6 * s)) continue;
    const o = { x, z, s, r: 0.6 * s, rot: rand() * Math.PI, stone: desertZone(x, z) === 1 ? 'duskstone' : 'sandstone' };
    rocks.push(o); all.push(o);
  }
  // 선인장 열매: 셋씩 한 무리
  for (let i = 0; i < 20000 && plants.length < 135; i++) {
    const c = plants.length % 3 ? plants[plants.length - 1] : null;
    const q = c ? { x: c.x + (rand() * 2 - 1) * 1.8, z: c.z + (rand() * 2 - 1) * 1.8 } : rnd();
    if (!ok(q.x, q.z, 0.25, 1) || plants.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 0.9)) { if (c && rand() < 0.1) plants.length -= plants.length % 3; continue; }
    plants.push({ x: q.x, z: q.z, c: 0, s: 0.8 + rand() * 0.4, m: 'cactus_fruit' });
  }
  return { trees, rocks, plants: plants.slice(0, plants.length - (plants.length % 3)) };
}
export const DESERT_GATHER = generateDesertGather();
DESERT_GATHER.base = { trees: WORLD.trees.length, rocks: WORLD.rocks.length, flowers: WORLD.flowers.length };
WORLD.flowers.push(...DESERT_GATHER.plants);
WORLD.trees.push(...DESERT_GATHER.trees);
WORLD.rocks.push(...DESERT_GATHER.rocks);
[...DESERT_GATHER.trees.map((t, k) => ({ x: t.x, z: t.z, r: t.r, s: t.s, tree: DESERT_GATHER.base.trees + k })),
  ...DESERT_GATHER.rocks.map((o, k) => ({ x: o.x, z: o.z, r: o.r, rock: DESERT_GATHER.base.rocks + k }))].forEach((c) => {
  for (let cx = Math.floor((c.x - c.r - 1) / CELL); cx <= Math.floor((c.x + c.r + 1) / CELL); cx++) {
    for (let cz = Math.floor((c.z - c.r - 1) / CELL); cz <= Math.floor((c.z + c.r + 1) / CELL); cz++) {
      const k = cellKey(cx, cz);
      if (!FOREST_GATHER_CELLS.has(k)) FOREST_GATHER_CELLS.set(k, []);
      FOREST_GATHER_CELLS.get(k).push(c);
    }
  }
});

// ── 눈꽃 설산 채집: 눈 자작나무(kind 10, 눈밭·호수)·눈잣나무(kind 11, 호수·봉우리) · 흰 얼음돌(눈밭·봉우리)·푸른 얼음돌(호수) 바위 · 맨손으로 따는 겨울딸기 ── (docs/설산_사냥터_설계.md 7장)
// 맨 뒤에 붙인다 (저장된 쓰러진 나무·깨진 바위 번호는 그대로). 길 둘레에 모아 둔다. 둘레에 서 있는 자작나무·전나무(MOUNT_MAP)는 장식이라 못 벤다: 베는 나무는 줄기가 굵고 잎에 서리가 끼어 있다
function generateMountGather(seed = 20270107) {
  const rand = mulberry32(seed);
  const trees = [], rocks = [], plants = [];
  const all = [];
  const FAR = 30;
  const ok = (x, z, r, pad = 2.4) => {
    const d = mountPathDist(x, z);
    if (d < MOUNT_PATH_HALF + 1.6 + r || d > FAR || mountEdge(x, z) < r + 2 || mountOpenDist(x, z) < r + 1.5 || mountBlocked(x, z, r + 1.2)) return false;
    if (lakeIn(x, z) > -2 - r || driftIn(x, z) > -r) return false; // 호수 얼음 · 깊은 눈더미 위는 비운다
    if (MOUNT_BOSSES.some((b) => Math.hypot(x - b.x, z - b.z) < b.arena + 2 + r) || MOUNT_MONSTERS.some((m) => Math.hypot(x - m.x, z - m.z) < m.r + 1.6 + r)) return false;
    return all.every((o) => Math.hypot(x - o.x, z - o.z) > o.r + r + pad);
  };
  const rnd = () => ({ x: MOUNT.x0 + rand() * (MOUNT.x1 - MOUNT.x0), z: MOUNT.z0 + rand() * (MOUNT.z1 - MOUNT.z0) });
  for (let i = 0, n = 0; i < 30000 && n < 100; i++) {
    const { x, z } = rnd(), s = 0.9 + rand() * 0.4, zone = mountZone(x, z);
    if (!ok(x, z, 0.5 * s)) continue;
    const t = { x, z, s, r: 0.5 * s, kind: zone === 0 || (zone === 1 && rand() < 0.5) ? 10 : 11 };
    trees.push(t); all.push(t); n++;
  }
  for (let i = 0; i < 30000 && rocks.length < 90; i++) {
    const { x, z } = rnd(), s = 0.55 + rand() * 0.7;
    if (!ok(x, z, 0.6 * s)) continue;
    const o = { x, z, s, r: 0.6 * s, rot: rand() * Math.PI, stone: mountZone(x, z) === 1 ? 'blueice' : 'whiteice' };
    rocks.push(o); all.push(o);
  }
  // 겨울딸기: 셋씩 한 무리
  for (let i = 0; i < 30000 && plants.length < 120; i++) {
    const c = plants.length % 3 ? plants[plants.length - 1] : null;
    const q = c ? { x: c.x + (rand() * 2 - 1) * 1.8, z: c.z + (rand() * 2 - 1) * 1.8 } : rnd();
    if (!ok(q.x, q.z, 0.25, 1) || plants.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 0.9)) { if (c && rand() < 0.1) plants.length -= plants.length % 3; continue; }
    plants.push({ x: q.x, z: q.z, c: 0, s: 0.8 + rand() * 0.4, m: 'winter_berry' });
  }
  return { trees, rocks, plants: plants.slice(0, plants.length - (plants.length % 3)) };
}
export const MOUNT_GATHER = generateMountGather();
MOUNT_GATHER.base = { trees: WORLD.trees.length, rocks: WORLD.rocks.length, flowers: WORLD.flowers.length };
WORLD.flowers.push(...MOUNT_GATHER.plants);
WORLD.trees.push(...MOUNT_GATHER.trees);
WORLD.rocks.push(...MOUNT_GATHER.rocks);
[...MOUNT_GATHER.trees.map((t, k) => ({ x: t.x, z: t.z, r: t.r, s: t.s, tree: MOUNT_GATHER.base.trees + k })),
  ...MOUNT_GATHER.rocks.map((o, k) => ({ x: o.x, z: o.z, r: o.r, rock: MOUNT_GATHER.base.rocks + k }))].forEach((c) => {
  for (let cx = Math.floor((c.x - c.r - 1) / CELL); cx <= Math.floor((c.x + c.r + 1) / CELL); cx++) {
    for (let cz = Math.floor((c.z - c.r - 1) / CELL); cz <= Math.floor((c.z + c.r + 1) / CELL); cz++) {
      const k = cellKey(cx, cz);
      if (!FOREST_GATHER_CELLS.has(k)) FOREST_GATHER_CELLS.set(k, []);
      FOREST_GATHER_CELLS.get(k).push(c);
    }
  }
});

// 테스트 서버 광장 요소의 부딪힘 원
export const LIFE_COLLIDERS = LIFE_SPOTS.map((s) => ({ x: s.x, z: s.z, r: 0.3 }));

// 벽에 부딪히면 미끄러지듯 이동. extra: 화면에서만 막는 원들 (다른 캐릭터, 광장 요소)
export function resolveMove(x, z, nx, nz, extra = []) {
  // 이미 겹쳐 있으면 멀어지는 쪽으로는 움직일 수 있게 (같은 자리에 나타났을 때 갇히지 않도록)
  const hit = (px, pz) => isBlocked(px, pz) || extra.some((c) => {
    const d = Math.hypot(px - c.x, pz - c.z);
    return d < c.r + PLAYER_RADIUS && d < Math.hypot(x - c.x, z - c.z);
  });
  if (!hit(nx, nz)) return [nx, nz];
  if (isBlocked(x, z)) return [nx, nz]; // 이미 막힌 곳 안이면 (방금 다 지은 건물 터 안 등) 어디로든 걸어 나올 수 있게
  if (!hit(nx, z)) return [nx, z];
  if (!hit(x, nz)) return [x, nz];
  return [x, z];
}

// 몽둥이에 맞는지: 때린 사람(a, 바라보는 각 rot) 앞쪽 1.4m · 좌우 약 57° 안에 b가 있으면 true
export function inSwing(ax, az, rot, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  if (Math.hypot(dx, dz) > 1.4) return false;
  const d = Math.atan2(dx, dz) - rot;
  return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 1.0;
}

// 찌르기(목검 3타)에 맞았는지: 앞으로 길고 폭이 좁은 범위 (보는 방향으로 2.4m, 옆으로 0.5m)
export function inThrust(ax, az, rot, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const ahead = dx * Math.sin(rot) + dz * Math.cos(rot);
  const side = dx * Math.cos(rot) - dz * Math.sin(rot);
  return ahead > -0.1 && ahead < 2.4 && Math.abs(side) < 0.5;
}

// 단검 더블 점프 공격(앞 아래로 내려가며 베기)에 맞았는지: 내려온 길 전체 (착지한 자리에서 보는 쪽 뒤로 2.3m ~ 앞으로 0.9m, 옆으로 0.6m)
// 앞으로 곧게 내려오므로, 착지한 순간에 지나온 길을 거슬러 한 번에 잰다
export function inDive(ax, az, rot, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const ahead = dx * Math.sin(rot) + dz * Math.cos(rot);
  const side = dx * Math.cos(rot) - dz * Math.sin(rot);
  return ahead > -2.3 && ahead < 0.9 && Math.abs(side) < 0.6;
}

// 네트워크용 압축: m → cm 정수, 각도 → 0~255
export const toCm = (m) => Math.round(m * 100);
export const fromCm = (cm) => cm / 100;
export const angleToByte = (a) => (Math.round((a / (Math.PI * 2)) * 256) % 256 + 256) % 256;
export const byteToAngle = (b) => (b / 256) * Math.PI * 2;

// ── 외형 꾸미기 (테스트 서버 전용): 정해진 키·값만 통과시켜 JSON 문자열로 ──
export const LOOK_BASES = ['boy', 'girl'];
export const LOOK_HAIRS = ['side', 'bob', 'pony', 'twin', 'bun', 'long', 'curly', 'twoblock', 'bowl', 'half', 'spiky', 'zigzag', 'hime', 'pigtail', 'wave', 'calm', 'longwave', 'neat', 'mushroom', 'lift', 'topbun', 'lowtails', 'sidebuns', 'sidebob', 'centerpart', 'buzz', 'asperm', 'shaggy'];
// 'base'(맨몸)는 아이들이 들어오는 동안 일단 숨김: 빼 두면 이미 고른 학생도 서버가 걸러 기본 티로 보인다 (다시 열 때 넣기)
export const LOOK_OUTFITS = ['tee', 'street', 'hoodie', 'track', 'layered', 'sweat', 'shirt', 'dress', 'raincoat'];
export const LOOK_HATS = ['none', 'beanie', 'cap', 'cat', 'straw', 'boater', 'bucket', 'beret', 'floppy'];
// 눈·코·입 모양 이름 (client/src/villager 의 EYE_STYLES·NOSE_STYLES·MOUTH_STYLES 와 같아야 한다)
export const LOOK_EYES = ['basic', 'shine', 'sleepy', 'dot', 'bean', 'smile', 'star', 'heart', 'twotone'];
export const LOOK_NOSES = ['classic', 'bead', 'button', 'big', 'tri', 'block', 'pointy', 'hook'];
export const LOOK_BLUSHES = ['soft', 'deep', 'round', 'line', 'freckle', 'none'];
export const LOOK_BEARDS = ['none', 'stache', 'curl', 'thin']; // 콧수염 (client/src/villager/textures.js BEARD_STYLES)
export const LOOK_MOUTHS = ['classic', 'small', 'wide', 'cat', 'wavy', 'flat', 'open', 'tri', 'teeth', 'fang', 'tongue', 'kiss'];
const HEX = /^#[0-9a-f]{6}$/i;
// 머리색은 한 색 '#rrggbb' 또는 투톤 '#뿌리색/#끝색'
const HAIR_HEX = /^#[0-9a-f]{6}(\/#[0-9a-f]{6})?$/i;
const LOOK_RULES = {
  base: (v) => LOOK_BASES.includes(v),
  hair: (v) => LOOK_HAIRS.includes(v),
  outfit: (v) => LOOK_OUTFITS.includes(v), hat: (v) => LOOK_HATS.includes(v),
  eyeStyle: (v) => LOOK_EYES.includes(v), noseStyle: (v) => LOOK_NOSES.includes(v), mouthStyle: (v) => LOOK_MOUTHS.includes(v), blushStyle: (v) => LOOK_BLUSHES.includes(v), beardStyle: (v) => LOOK_BEARDS.includes(v),
  hairColor: (v) => HAIR_HEX.test(v), top: (v) => HEX.test(v), skin: (v) => HEX.test(v),
  glasses: (v) => typeof v === 'boolean',
  // 안경 모양 · 테 색 · 선글라스 렌즈 색 (client/src/villager/villager.js GLASSES)
  glassesStyle: (v) => ['square', 'half', 'thin', 'big', 'heart', 'sport'].includes(v), glassesColor: (v) => HEX.test(v), lensColor: (v) => HEX.test(v),
  crown: (v) => typeof v === 'boolean', backpack: (v) => typeof v === 'boolean',
  tail: (v) => ['trex', 'trexGold', 'trexBlack'].includes(v), // 엉덩이 꼬리 (레이드 보상 · client/src/villager/villager.js TAILS)
  // 머리 소품 모양 · 색 (client/src/villager/villager.js HAIR_ACCS · 옷가게 소품샵)
  hairAcc: (v) => ['bar', 'bar2', 'star', 'star2', 'heart', 'heart2', 'flower', 'bow', 'band', 'padband', 'ribbonband', 'catband', 'bunnyband'].includes(v), hairAccColor: (v) => HEX.test(v),
  // 우산 모양 · 덮개 색 · 배색 (client/src/villager/villager.js UMBRELLAS · 옷가게 소품샵)
  umbrella: (v) => ['basic', 'stripe', 'rainbow', 'dot', 'frill', 'clear', 'lace', 'flower', 'star', 'frog', 'cat', 'bear'].includes(v), umbrellaColor: (v) => HEX.test(v), umbrellaAccent: (v) => HEX.test(v),
  // 옷가게 옷 (shared/clothes.js): 배색 · 카라 · 하의 종류·색 · 신발 · 모자 색 · 허리에 묶은 체크 셔츠 세 가지 색
  accent: (v) => HEX.test(v), collar: (v) => HEX.test(v), bottom: (v) => ['shorts', 'skirt', 'pants'].includes(v), bottomColor: (v) => HEX.test(v),
  bottomSet: (v) => v === true, shoes: (v) => HEX.test(v), shoeStyle: (v) => ['sneaker', 'boots', 'rain', 'maryjane', 'sandals', 'longboots', 'loafer', 'oxford', 'flats', 'chelsea', 'slide', 'flipflop', 'fluffy', 'rainshort'].includes(v), hatColor: (v) => HEX.test(v), print: (v) => v === 'snowman',
  // 구두 배색 (투톤 옥스퍼드 · 플랫 리본) · 모자 띠 색 (밀짚·보터·플로피 리본, 버킷햇 체크 선)
  shoeAccent: (v) => HEX.test(v), shoePattern: (v) => ['dot', 'check', 'stripe', 'frog', 'bunny', 'bear'].includes(v), hatBand: (v) => HEX.test(v),
  // 옷 무늬 (줄무늬·물방울·꽃무늬·옆줄) · 하의 모양 (청바지·찢어진 청바지·슬랙스·트레이닝 바지·스키니진 · 테니스 치마·롱치마·체크 롱치마) · 스타킹 색
  pattern: (v) => ['stripe', 'dot', 'floral', 'line'].includes(v),
  bottomStyle: (v) => ['jeans', 'ripped', 'slacks', 'jogger', 'skinny', 'tennis', 'long', 'check'].includes(v), tights: (v) => HEX.test(v),
  plaid: (v) => v === null || (Array.isArray(v) && v.length === 3 && v.every((c) => HEX.test(c))),
};
// 미용실 의자에서만 바꾸는 것: 남자·여자 · 머리 모양·머리색·눈·코·입 (꾸미기 창에는 없다)
export const SALON_KEYS = ['base', 'hair', 'hairColor', 'eyeStyle', 'noseStyle', 'mouthStyle', 'blushStyle', 'beardStyle'];
// 머리 하기: 남자·여자를 고르고 얼굴(눈·코·입)은 직접 고른 뒤, 질문에 답하면 머리 모양·머리색이 무작위로 (SALON_PRICE · 다음 한 번은 공짜)
// 또는 SALON_PICK_PRICE 를 내고 머리 모양·머리색을 직접 고른다
export const SALON_PRICE = 100;
export const SALON_PICK_PRICE = 300;
// 질문은 일부러 머리와 상관없어 보이게 (답이 무엇을 정하는지는 해 봐야 안다)
export const SALON_QUIZ = [
  { q: '지금 딱 먹고 싶은 건?', a: ['호호 불어 먹는 군고구마', '머리가 띵한 팥빙수'] }, // 머리색: 따뜻한 · 차가운
  { q: '쉬는 날에 나는...', a: ['밖에서 뛰어놀아야 해!', '이불 밖은 위험해'] }, // 길이: 짧게 · 길게
  { q: '비밀이 하나 생겼다!', a: ['참을 수 없어, 바로 말해', '아무도 몰라야 해'] }, // 앞머리: 이마 드러내기 · 내리기
  { q: '내가 동물이라면?', a: ['느릿느릿 거북이', '후다닥 다람쥐'] }, // 기분: 차분 · 톡톡
];
// 남자(boy)·여자(girl) 머리를 따로: [길이][앞머리] → 잘 어울리는 머리 (조금 낮은 확률로 같은 쪽 다른 머리도 나온다)
const QUIZ_HAIR = {
  boy: [
    [['twoblock', 'spiky', 'buzz', 'side'], ['bowl', 'zigzag', 'asperm']], // 짧게: 이마 드러내기 · 내리기
    [['neat', 'lift', 'centerpart'], ['calm', 'side', 'asperm', 'shaggy']], // 조금 길게: 이마 드러내기 · 내리기
  ],
  girl: [
    [['wave', 'sidebob', 'bun'], ['bob', 'mushroom', 'curly', 'pigtail', 'sidebuns', 'topbun']], // 짧게: 이마 드러내기 · 내리기
    [['pony', 'half', 'long', 'longwave'], ['hime', 'twin', 'lowtails']], // 길게: 이마 드러내기 · 내리기
  ],
};
// [느낌][기분] → 머리색 후보 (투톤은 '#뿌리색/#끝색')
const QUIZ_COLOR = [
  [['#a65a2e', '#c99a5b', '#6b4a32', '#8a3b2e', '#3a2a22/#c99a5b'],
    ['#e4b660', '#d9604a', '#f08aa0', '#f7a8c8', '#ff9a6b', '#3a2a22/#f08aa0', '#e4b660/#f7a8c8']], // 따뜻: 차분 · 톡톡
  [['#2f2622', '#3a2a22', '#2c3448', '#4a4f5c', '#2f2622/#6b8fc9'],
    ['#9aa1a8', '#9b86c9', '#6b8fc9', '#8fd0f0', '#86d6bf', '#d7dbe2', '#b48ee0', '#2f2622/#86d6bf', '#d7dbe2/#9b86c9']], // 차가움: 차분 · 톡톡
];
// [기분] → 눈·입 후보 (차분 · 톡톡). 코는 아무거나
const QUIZ_EYES = [['basic', 'sleepy', 'dot', 'bean', 'smile'], ['shine', 'star', 'heart', 'twotone']];
const QUIZ_MOUTH = [['classic', 'small', 'flat', 'wavy', 'kiss'], ['wide', 'cat', 'open', 'tri', 'teeth', 'fang', 'tongue']];
// 직접 고르기에서 고를 수 있는 머리색 · 남자·여자별 머리 모양
export const SALON_COLORS = [...new Set(QUIZ_COLOR.flat(2))];
export const salonHairs = (base) => [...new Set((QUIZ_HAIR[base] ?? QUIZ_HAIR.boy).flat(2))];
// 미용실 주문 확인: { base, face: { eyeStyle, noseStyle, mouthStyle }, answers } (머리는 무작위) · { base, face, hair, hairColor } (직접 고르기)
// · { base, face, faceOnly: true } (얼굴만, 공짜) → { pick, faceOnly, got: 바꿀 외형 } · 틀리면 null
export function salonOrder(m, rand = Math.random) {
  if (!m || typeof m !== 'object' || !QUIZ_HAIR[m.base]) return null;
  const f = m.face ?? {};
  if (!LOOK_EYES.includes(f.eyeStyle) || !LOOK_NOSES.includes(f.noseStyle) || !LOOK_MOUTHS.includes(f.mouthStyle) || !LOOK_BLUSHES.includes(f.blushStyle ?? 'soft') || !LOOK_BEARDS.includes(f.beardStyle ?? 'none')) return null;
  const face = { base: m.base, eyeStyle: f.eyeStyle, noseStyle: f.noseStyle, mouthStyle: f.mouthStyle, blushStyle: f.blushStyle ?? 'soft', beardStyle: f.beardStyle ?? 'none' };
  if (m.faceOnly === true) return { pick: false, faceOnly: true, got: face };
  if ('hair' in m) {
    if (!salonHairs(m.base).includes(m.hair) || !SALON_COLORS.includes(m.hairColor)) return null;
    return { pick: true, got: { ...face, hair: m.hair, hairColor: m.hairColor } };
  }
  const r = salonHair(m.answers, m.base, rand);
  return r && { pick: false, got: { ...face, hair: r.hair, hairColor: r.hairColor } };
}
// answers: 질문마다 0 또는 1. 맞지 않으면 null · base: 'boy' 또는 'girl' (그쪽 머리만 나온다)
export function salonHair(answers, base = 'boy', rand = Math.random) {
  if (!Array.isArray(answers) || answers.length !== SALON_QUIZ.length || !answers.every((x) => x === 0 || x === 1)) return null;
  const [feel, len, bang, mood] = answers;
  const one = (list) => list[Math.floor(rand() * list.length)];
  const table = QUIZ_HAIR[base] ?? QUIZ_HAIR.boy;
  const fits = table[len][bang];
  const hair = rand() < 0.85 ? one(fits) : one(table.flat(2).filter((h) => !fits.includes(h)));
  const colors = QUIZ_COLOR[feel][mood];
  return { hair, hairColor: one(colors), eyeStyle: one(QUIZ_EYES[mood]), noseStyle: one(LOOK_NOSES), mouthStyle: one(QUIZ_MOUTH[mood]) };
}
// base 의 미용실 것을 빼고 salon 의 미용실 것을 더한 외형 (JSON 문자열). base·salon: 객체 또는 JSON 문자열
export function mergeLook(base, salon, keepBase = false) {
  const obj = (v) => { if (typeof v !== 'string') return v && typeof v === 'object' ? v : {}; try { return JSON.parse(v || '{}') ?? {}; } catch { return {}; } };
  const out = { ...obj(base) };
  const s = JSON.parse(cleanLook(obj(salon))); // 틀린 값은 버린다 (원래 머리가 지워지지 않게)
  for (const k of SALON_KEYS) if (k in s) out[k] = s[k]; else if (!keepBase) delete out[k];
  return cleanLook(out);
}
export function cleanLook(look) {
  const out = {};
  if (look && typeof look === 'object') {
    for (const k in LOOK_RULES) if (k in look && LOOK_RULES[k](look[k])) out[k] = look[k];
  }
  return JSON.stringify(out);
}

// ── 곤충 채집 ──
// move: 움직이는 모양 — fly 날아다님(where 'river' 면 강 위·강둑) · flower 꽃 위에 앉음 · tree 나무줄기에 붙음 · ground 풀밭에서 폴짝
// model: 화면에 그릴 모양 · price 상점에서 팔 값(희귀할수록 비쌈) · color/color2 몸·날개 색 · size 크기 비율
// BUGS_ALL 은 모든 곤충, BUGS 는 도감·박물관·칭호에서 세는 것 (FISH_ALL·FISH 와 같은 까닭으로 사막이 닫혀 있으면 사막 곤충을 뺀다)
export const BUGS_ALL = [
  { id: 'cabbagewhite', name: '배추흰나비', rarity: 'common', move: 'fly', model: 'butterfly', price: 60, color: 0xf7f4e6, color2: 0x3a3a3a, size: 0.9 },
  { id: 'ladybug', name: '무당벌레', rarity: 'common', move: 'flower', model: 'ladybug', price: 50, color: 0xe03a2f, color2: 0x1d1d1d, size: 0.7 },
  { id: 'honeybee', name: '꿀벌', rarity: 'common', move: 'flower', model: 'bee', price: 80, color: 0xf3c13a, color2: 0x2b2b2b, size: 0.75 },
  { id: 'grasshopper', name: '메뚜기', rarity: 'common', move: 'ground', model: 'hopper', price: 70, color: 0x7fbf4f, color2: 0x5a9a35, size: 0.95 },
  { id: 'swallowtail', name: '호랑나비', rarity: 'uncommon', move: 'fly', model: 'butterfly', price: 250, color: 0xf2d04b, color2: 0x2a2a2a, size: 1.15 },
  { id: 'reddragonfly', name: '고추잠자리', rarity: 'uncommon', move: 'fly', where: 'river', model: 'dragonfly', price: 220, color: 0xd9452f, color2: 0xe9f6ff, size: 1.0 },
  { id: 'cicada', name: '매미', rarity: 'uncommon', move: 'tree', model: 'cicada', price: 300, color: 0x5b4a32, color2: 0xdfeee8, size: 1.0 },
  { id: 'cricket', name: '귀뚜라미', rarity: 'uncommon', move: 'ground', model: 'hopper', price: 200, color: 0x4a3a2a, color2: 0x2e241a, size: 0.8 },
  { id: 'rhinobeetle', name: '장수풍뎅이', rarity: 'rare', move: 'tree', model: 'rhino', price: 1200, color: 0x5a321c, color2: 0x2b170c, size: 1.3 },
  { id: 'stagbeetle', name: '사슴벌레', rarity: 'rare', move: 'tree', model: 'stag', price: 1500, color: 0x2e2018, color2: 0x1a120c, size: 1.25 },
  { id: 'bluewing', name: '청띠제비나비', rarity: 'rare', move: 'fly', model: 'butterfly', price: 1000, color: 0x1f2a36, color2: 0x41b6e6, size: 1.15 },
  { id: 'emperordragonfly', name: '왕잠자리', rarity: 'rare', move: 'fly', where: 'river', model: 'dragonfly', price: 900, color: 0x3d8fd0, color2: 0xe9f6ff, size: 1.3 },
  { id: 'morpho', name: '모르포나비', rarity: 'legend', move: 'fly', model: 'butterfly', price: 5000, color: 0x2a7fe0, color2: 0x0d2550, size: 1.35 },
  { id: 'goldbeetle', name: '황금풍뎅이', rarity: 'legend', move: 'tree', model: 'goldbeetle', price: 6000, color: 0xe6b83a, color2: 0x8a6a1a, size: 1.05 },
  // 깊은 숲에만 나오는 곤충 (forest: true · 'tree' 는 숲 채집 나무 줄기에, where 'spring' 은 숲 샘 위)
  { id: 'mtswallowtail', name: '산호랑나비', rarity: 'common', forest: true, move: 'fly', model: 'butterfly', price: 150, color: 0xf6dc5a, color2: 0x232323, size: 1.1 },
  { id: 'katydid', name: '여치', rarity: 'common', forest: true, move: 'ground', model: 'hopper', price: 140, color: 0x5fa83a, color2: 0x3f7a28, size: 1.05 },
  { id: 'damselfly', name: '물잠자리', rarity: 'uncommon', forest: true, move: 'fly', where: 'spring', model: 'dragonfly', price: 450, color: 0x2a6a4a, color2: 0x202020, size: 0.9 },
  { id: 'purpleemperor', name: '왕오색나비', rarity: 'uncommon', forest: true, move: 'fly', model: 'butterfly', price: 500, color: 0x5a3a8a, color2: 0xf0f0ff, size: 1.25 },
  { id: 'widestag', name: '넓적사슴벌레', rarity: 'uncommon', forest: true, move: 'tree', model: 'stag', price: 600, color: 0x1e1410, color2: 0x0f0a08, size: 1.35 },
  { id: 'jewelbeetle', name: '비단벌레', rarity: 'rare', forest: true, move: 'tree', model: 'goldbeetle', price: 2200, color: 0x2fa86a, color2: 0xd04a6a, size: 1.0 },
  { id: 'kingstag', name: '왕사슴벌레', rarity: 'rare', forest: true, move: 'tree', model: 'stag', price: 2500, color: 0x241812, color2: 0x120c08, size: 1.5 },
  { id: 'goldstag', name: '황금 사슴벌레', rarity: 'legend', forest: true, move: 'tree', model: 'stag', price: 9000, color: 0xe6b83a, color2: 0x8a6a1a, size: 1.4 },
  // 안개 늪에만 나오는 곤충 (forest·swamp 둘 다 참: 2시대 '숲 곤충' 재료로 함께 친다 · 'tree' 는 늪 채집 나무 줄기에, where 'pool' 은 늪 웅덩이 위)
  { id: 'threadtail', name: '실잠자리', rarity: 'common', forest: true, swamp: true, move: 'fly', where: 'pool', model: 'dragonfly', price: 160, color: 0x4ab0c8, color2: 0xe9f6ff, size: 0.75 },
  { id: 'divingbeetle', name: '물방개', rarity: 'common', forest: true, swamp: true, move: 'ground', model: 'goldbeetle', price: 150, color: 0x2a3a24, color2: 0xc0a040, size: 0.95 },
  { id: 'swampcicada', name: '참매미', rarity: 'common', forest: true, swamp: true, move: 'tree', model: 'cicada', price: 170, color: 0x3a4a2a, color2: 0xdfeee8, size: 1.05 },
  { id: 'bigdragonfly', name: '장수잠자리', rarity: 'uncommon', forest: true, swamp: true, move: 'fly', where: 'pool', model: 'dragonfly', price: 520, color: 0x2a2a1a, color2: 0xf0e060, size: 1.45 },
  { id: 'dragontail', name: '꼬리명주나비', rarity: 'uncommon', forest: true, swamp: true, move: 'fly', model: 'butterfly', price: 480, color: 0xf2ead0, color2: 0xc84a3a, size: 1.15 },
  { id: 'tigerbeetle', name: '길앞잡이', rarity: 'uncommon', forest: true, swamp: true, move: 'ground', model: 'goldbeetle', price: 550, color: 0x2a8a6a, color2: 0xc04a8a, size: 0.9 },
  { id: 'giantwaterbug', name: '물장군', rarity: 'rare', forest: true, swamp: true, move: 'ground', model: 'rhino', price: 2300, color: 0x5a4a30, color2: 0x3a2a1a, size: 1.35 },
  { id: 'golddiver', name: '황금 물방개', rarity: 'legend', forest: true, swamp: true, move: 'ground', model: 'goldbeetle', price: 8500, color: 0xe6b83a, color2: 0x8a6a1a, size: 1.1 },
  // 모래바람 사막에만 나오는 곤충 (desert: true · 숲 곤충 재료에는 안 든다 · where 'oasis' 는 오아시스 물 위). 전갈은 몬스터라 여기 없다
  { id: 'locust', name: '사막메뚜기', rarity: 'common', desert: true, move: 'ground', model: 'hopper', price: 210, color: 0xd9b25a, color2: 0x8a5f2c, size: 1.1 },
  { id: 'fogbeetle', name: '안개거저리', rarity: 'common', desert: true, move: 'ground', model: 'goldbeetle', price: 220, color: 0x3a3440, color2: 0x9fc4d6, size: 0.9 },
  { id: 'antlion', name: '명주잠자리', rarity: 'uncommon', desert: true, move: 'fly', where: 'oasis', model: 'dragonfly', price: 680, color: 0xa07a52, color2: 0xf4ecd8, size: 1.15 },
  { id: 'dungbeetle', name: '뿔소똥구리', rarity: 'rare', desert: true, move: 'ground', model: 'rhino', price: 3000, color: 0x26222c, color2: 0x5a4a6a, size: 1.15 },
  { id: 'goldscarab', name: '황금 소똥구리', rarity: 'legend', desert: true, move: 'ground', model: 'goldbeetle', price: 11000, color: 0xf0bf3c, color2: 0x2f8fa0, size: 1.2 },
  // 눈꽃 설산에만 나오는 곤충 (mount: true · where 'spring' 은 온천 김 위)
  { id: 'snowfly', name: '눈각다귀', rarity: 'common', mount: true, move: 'ground', model: 'hopper', price: 280, color: 0x4a4650, color2: 0xcfd8e2, size: 0.8 },
  { id: 'wintermoth', name: '겨울자나방', rarity: 'common', mount: true, move: 'fly', model: 'butterfly', price: 300, color: 0xcdbfa8, color2: 0x8a7a66, size: 0.85 },
  { id: 'apollo', name: '모시나비', rarity: 'uncommon', mount: true, move: 'fly', where: 'spring', model: 'butterfly', price: 900, color: 0xf4f6f2, color2: 0x2a2a30, size: 1.1 },
  { id: 'icebeetle', name: '얼음 속 딱정벌레', rarity: 'rare', mount: true, move: 'ground', model: 'rhino', price: 3900, color: 0x5fb6d8, color2: 0xdff3ff, size: 1.1 },
  { id: 'snowflake', name: '눈꽃 나비', rarity: 'legend', mount: true, move: 'fly', model: 'butterfly', price: 14000, color: 0xeaf6ff, color2: 0x8fd0f4, size: 1.25 },
];
export const BUGS = BUGS_ALL.filter((b) => (!b.desert || DESERT_READY) && (!b.mount || MOUNT_READY));
export const BUG_BY_ID = Object.fromEntries(BUGS_ALL.map((b) => [b.id, b]));
// 채집 경험치(gatherXp)용: 물건 id → 그 데이터 (희귀도·숲/늪 것인지). 목재·돌·화석은 아래에서 정의된 뒤에 더한다
const GATHER_ITEMS = Object.fromEntries([...BUGS_ALL, ...FISH_ALL].map((x) => [x.id, x]));
// 희귀도별로 얼마나 잘 도망가는지: run 달려서 이만큼 안에 오면 · walk 걸어서 이만큼 안에 오면 (m, 0 이면 안 도망감) · miss 헛손질에 놀라 도망감
// 곤충은 바로 옆에서 움직이면 놀라 날아간다. 희귀할수록 멀리서부터 놀라고 잘 놀라니 살금살금 다가가 멈춘 뒤 휘둘러야 한다
// (멈춰 서 있거나 잠자리채를 휘두르는 동안 내딛는 한 발에는 놀라지 않는다)
// run: 달려오면 이 거리(m)부터 놀람 · walk: 걸어서 이만큼 가까이 오면 놀람 · walkP: 걸을 때 놀라는 정도 · miss: 헛스윙에 놀라 날아갈 확률
// (놀라도 곧바로 날아가지 않고 0.1초마다 확률로, 가까울수록 잘 놀란다 → 바로 옆을 지나가면 거의 날아가고, 멀찍이 스치면 남아 있기도 한다)
export const BUG_SHY = {
  common: { run: 1.4, walk: 1.0, walkP: 0.3, miss: 0 },
  uncommon: { run: 2.0, walk: 1.3, walkP: 0.35, miss: 0.4 },
  rare: { run: 2.5, walk: 1.55, walkP: 0.4, miss: 0.6 },
  legend: { run: 3.0, walk: 1.75, walkP: 0.45, miss: 0.8 },
};
export const NET_CATCH = 0.42; // 그물 테가 지나간 길에서 이만큼 안에 있던 곤충이 잡힌다 (m)
export const NET_ROOM = 3.2; // 휘두른 길은 캐릭터 둘레 이만큼 안이어야 믿는다 (m)
export const FOREST_BUG_COUNT = 40; // 깊은 숲에 늘 있는 숲 곤충 수
export const SWAMP_BUG_COUNT = 30; // 안개 늪에 늘 있는 늪 곤충 수
export const DESERT_BUG_COUNT = 34; // 모래바람 사막에 늘 있는 사막 곤충 수 (사막이 열렸을 때만)
export const MOUNT_BUG_COUNT = 30; // 눈꽃 설산에 늘 있는 설산 곤충 수
export const BUG_COUNT = 150; // 마을·들판에 늘 있는 곤충 수 (둘에 하나쯤 들판)
// 곤충이 머무를 수 있는 풀밭: 갈 수 있는 곳이면서 광장·길·모래사장·강에서 떨어진 곳
export function onGrass(x, z) {
  if (isBlocked(x, z, 0.3)) return false;
  if (inField(x, z)) return Math.hypot(x - FIELD_POND.x, z - FIELD_POND.z) > FIELD_POND.r + 1 && Math.hypot(x - FIELD.x, z - FIELD.z) > 3.5;
  if (shoreN(x, z) - islandN(x, z) < BEACH.grass + 1) return false;
  if (Math.abs(z - riverCenterZ(x)) < RIVER_HALF_WIDTH + 1) return false;
  if (lakeDist(x, z) < 1) return false;
  if (inPlaza(x, z, 0.5) || onRoad(x, z)) return false;
  return true;
}

// ── 목재: 도끼로 나무를 한 번 찍을 때마다 하나씩 나무 밑동에 떨어진다 (F·클릭으로 주워 가방에, 나중에 작업장에서 무기·생활 도구를 만드는 재료) ──
// 흔함은 찍은 나무의 목재, 보통은 단단한 원목, 희귀는 고목 (보통·희귀는 나무 종류를 가리지 않고 마을·들판 것 하나, 숲·늪 것 하나).
// 나뭇가지는 어느 나무에서나, 황금 나무(전설)는 어느 나무에서나 아주 드물게 나오는 신기한 나무다.
// tree: oak 둥근 나무(참나무) · pine 침엽수(소나무) · fruit 과일나무(복숭아나무), 없으면 어느 나무에서나
//   maple 단풍나무(붉은 잎 둥근 나무) · birch 자작나무(키 큰 달걀꼴 나무)는 들판에만 있다 (field: true). 이 둘의 목재는 '목재' 묶음에 안 들어가는 들판 전용 재료
// shape: log 통나무 · branch 나뭇가지 · bark 껍질 색 · inner 자른 면 색 · price 값 (희귀할수록 좋은 재료)
const TREE_WOOD = [
  // [tree, id 앞부분, 이름, 껍질·자른 면 색 (흔함 · 보통 · 희귀)]
  ['oak', 'oak', '참나무', [0x8a5a36, 0xe3b87f], [0x6e4428, 0xc9925a], [0x4e2f1c, 0xa86a3c]],
  ['pine', 'pine', '소나무', [0x9a6a45, 0xf1d39c], [0x84562f, 0xe7b86a], [0x6b3f22, 0xd99a4a]],
  ['birch', 'birch', '자작나무', [0xe9e3d6, 0xf3e2c0], [0xdcd4c4, 0xf0d6a8], [0xcdc3b0, 0xe8c48c], true], // 하얀 껍질에 검은 가로 무늬 (village.js) · 2026-12-17 마을에서 들판으로 옮김 (들판 전용)
  ['fruit', 'peachwood', '복숭아나무', [0xa0614e, 0xf0c2a2], [0x8a4c3c, 0xe8a888], [0x6f3a2e, 0xd98a6e]],
  ['maple', 'maple', '단풍나무', [0x7a4a3a, 0xf2b07a], [0x633628, 0xe39058], [0x4a2418, 0xc8703c], true],
  // 깊은 숲 전용 (forest: true): 마을 '목재' 묶음·선물 상자에 안 들어간다. 시설 Lv6~10 · 판자 재료
  ['foak', 'foak', '숲 참나무', [0x5e4030, 0xd8a870], [0x4a3022, 0xbf8a52], [0x34201a, 0x9a6234], false, true],
  ['fir', 'fir', '전나무', [0x6a4a3a, 0xeccf9a], [0x553a2c, 0xdcae6c], [0x3d281e, 0xc48c4a], false, true],
  // 안개 늪 전용 (2시대 '숲 목재' 묶음에 함께 든다): 버드나무 · 고사목
  ['willow', 'willow', '버드나무', [0x8a7a5a, 0xf0dcb0], [0x75654a, 0xe0c490], [0x5a4a36, 0xc8a46a], false, true],
  ['deadwood', 'deadwood', '고사목', [0x6a6560, 0xd8ccb8], [0x57524c, 0xc4b498], [0x403c38, 0xa89470], false, true],
  // 모래바람 사막 전용 (desert: true): 야자나무(오아시스) · 가시나무(마른 땅). 마을·숲 재료 묶음에 안 들어간다
  ['palm', 'palmwood', '야자나무', [0xa87a4c, 0xf0d8a4], [0x8a6038, 0xdcb878], [0x6a4628, 0xb88a4c], false, false, true],
  ['thorn', 'thornwood', '가시나무', [0x9a8468, 0xe8c08a], [0x7a654c, 0xcf9c60], [0x5a4836, 0xa87440], false, false, true],
  // 눈꽃 설산 전용 (mount: true): 눈 자작나무(눈밭·호수) · 눈잣나무(호수·봉우리). 마을·숲·사막 재료 묶음에 안 들어간다
  ['sbirch', 'sbirch', '눈 자작나무', [0xf2f0ea, 0xf6ead2], [0xdcd4c4, 0xf0d6a8], [0xcdc3b0, 0xe8c48c], false, false, false, true],
  ['snowpine', 'snowpine', '눈잣나무', [0x7a6250, 0xf0dcb4], [0x553a2c, 0xdcae6c], [0x3d281e, 0xc48c4a], false, false, false, true],
];
// 보통·희귀 목재는 나무 종류를 가리지 않고 지역마다 하나씩 (2026-12-17 29가지 → 15가지로 줄임):
//   마을·들판 나무 → 단단한 원목 hardwood · 고목 oldwood / 깊은 숲·늪 나무 → 단단한 숲 원목 fhard · 숲 고목 fold / 사막 나무 → 단단한 사막 원목 dhard · 사막 고목 dold
//   id 가 건축 재료 묶음(shared/ages.js MATS) 이름과 같다
export const WOODS = [
  { id: 'branch', name: '나뭇가지', rarity: 'common', shape: 'branch', bark: 0x8a5a36, inner: 0xd9a86c, price: 5 },
  ...TREE_WOOD.map(([tree, id, name, c, , , field = false, forest = false, desert = false, mount = false]) => (
    { id, name: `${name} 목재`, rarity: 'common', tree, field, forest, ...(desert && { desert }), ...(mount && { mount }), shape: 'log', bark: c[0], inner: c[1], price: mount ? 60 : desert ? 45 : forest ? 30 : field ? 25 : tree === 'fruit' ? 18 : 15 })),
  { id: 'hardwood', name: '단단한 원목', rarity: 'uncommon', shape: 'log', bark: 0x6e4428, inner: 0xc9925a, price: 45 },
  { id: 'oldwood', name: '고목', rarity: 'rare', shape: 'log', bark: 0x4e2f1c, inner: 0xa86a3c, price: 140 },
  { id: 'fhard', name: '단단한 숲 원목', rarity: 'uncommon', forest: true, shape: 'log', bark: 0x4a3022, inner: 0xbf8a52, price: 70 },
  { id: 'fold', name: '숲 고목', rarity: 'rare', forest: true, shape: 'log', bark: 0x34201a, inner: 0x9a6234, price: 200 },
  { id: 'dhard', name: '단단한 사막 원목', rarity: 'uncommon', desert: true, shape: 'log', bark: 0x8a6038, inner: 0xdcb878, price: 100 },
  { id: 'dold', name: '사막 고목', rarity: 'rare', desert: true, shape: 'log', bark: 0x5a4836, inner: 0xa87440, price: 280 },
  { id: 'mhard', name: '단단한 설산 원목', rarity: 'uncommon', mount: true, shape: 'log', bark: 0xcfc8ba, inner: 0xf0d6a8, price: 140 },
  { id: 'mold', name: '설산 고목', rarity: 'rare', mount: true, shape: 'log', bark: 0x8a8f9a, inner: 0xd8c4a0, price: 380 },
  { id: 'goldwood', name: '황금 나무', rarity: 'legend', shape: 'log', bark: 0xd4a537, inner: 0xffe27a, price: 600 },
];
export const WOOD_BY_ID = Object.fromEntries(WOODS.map((w) => [w.id, w]));
// 예전 나무 종류별 보통·희귀 목재 id → 합친 id (저장된 가방·창고를 불러올 때 바꾼다)
export const OLD_WOOD = Object.fromEntries(TREE_WOOD.filter((t) => !t[8]).flatMap(([, id, , , , , , forest = false]) => [[`${id}Hard`, forest ? 'fhard' : 'hardwood'], [`${id}Old`, forest ? 'fold' : 'oldwood']]));
export const WOOD_ODDS = { common: 72, uncommon: 20, rare: 7, legend: 1 }; // 한 번 찍을 때 희귀도별 확률(%)
export const WOOD_STOCK = 5; // 나무 한 그루에서 연달아 나오는 목재 수 (다 나오면 잠시 쉼)
export const WOOD_REGROW = 40; // 쉰 나무에 목재가 하나씩 다시 차는 시간 (초)
export const TREE_REGROW = 180; // 목재를 다 베어 쓰러진 나무가 밑동에서 다시 자라기까지 (초)
// 생활 도구 내구도: 이만큼 쓰면 부서진다 (작업장에서 새로 만든다). 도끼는 한 번 찍을 때 · 낚싯대는 한 번 던질 때 · 잠자리채는 한 번 휘두를 때 1씩 닳는다
// 2026-12-17 생활 도구가 너무 금방 부서져 넉넉히 (도끼·삽·곡괭이 40 → 300 · 낚싯대 30 → 250 · 잠자리채·새총 50 → 300 · 물뿌리개 60 → 400)
export const TOOL_DURABILITY = { axe: 300, rod: 250, net: 300, shovel: 300, pickaxe: 300, can: 400, slingshot: 300, club: 3000, woodSword: 5000, bow: 5000, staff: 5000, dagger: 6000, knightSword: 10000, woodCross: 6000 }; // 2026-12-17 무기 내구도 10배 (몽둥이 300 → 3000 · 나무 직업 무기 500 → 5000 · 단검 600 → 6000 · 곰 무기 800 → 8000 · 2차 무기 1000 → 10000) // 2026-12-15 나무 직업 무기 240 → 500 (단검 300 → 600): 곰 무기가 Lv20 으로 늦어져 Lv10~20 을 버틴다 (그동안 1000~1500번 치니 두세 번 고친다) // 무기는 몬스터를 맞힌 공격 한 번에 1씩 (단검은 빨리 쳐서 넉넉히). 나무 것은 금방 닳는다 (Lv10 에 더 튼튼한 돌 도구로 바꾼다)
// 2차 전직 무기 (JOB2[].tool): 표에 따로 적지 않았으면 그 갈래 데이터(mult·dura)로 무기 표(공격 스텟·한 대 배수·내구도)를 채운다
for (const j of Object.values(JOB2)) {
  if (!j.tool) continue;
  WEAPON_STAT[j.tool] ??= JOBS[j.base].main;
  WEAPON_MULT[j.tool] ??= j.mult ?? 1;
  TOOL_DURABILITY[j.tool] ??= j.dura ?? 10000;
}
// ── 돌 도구·돌 무기: 나무 것보다 한 단계 좋은 것 (작업대에서 만든다) ──
// 손에 드는 번호(TOOLS)는 나무 것과 같고, 학생마다 '돌로 바꾼 종류'를 Player.up 에 쉼표로 적는다 ('axe,woodSword').
// 그래서 하는 일·동작은 나무 것과 같고, 손에 든 모양(돌 머리·돌 날)과 아래 좋아진 점만 다르다
// lv: 만들 수 있는 학생 레벨 · dura: 돌 도구·무기 내구도 (나무 것 TOOL_DURABILITY 대신) · atk: 돌 무기가 더해 주는 공격력 (배수가 아니라 더하기: 무기가 늘어나도 레벨 공격력을 넘어서 커지지 않게)
export const STONE_UP = { // 돌 도구 내구도 2026-12-17 100 → 800 (나무 것을 넉넉히 늘린 만큼)
  axe: { name: '돌 도끼', lv: 10, dura: 800 },
  pickaxe: { name: '돌 곡괭이', lv: 10, dura: 800 },
  shovel: { name: '돌 삽', lv: 10, dura: 800 },
  // 돌 무기 (2026-12-15 Lv15 +9 → Lv20 +12 · 내구도 600 → 800: 나무 직업 무기 500·600 보다 튼튼하게): 레벨 공격력에 더하는 몫이 2차 무기(Lv30 +18)와 같은 27% 쯤
  // 이름은 곰 무기 (곰 방어구와 맞춤, 재료도 애기곰 털·발톱). 저장 키(Player.up)는 돌 도구와 같은 칸을 그대로 쓴다
  woodSword: { dura: 8000, name: '곰발톱 한손검', lv: 20, atk: 12 },
  bow: { dura: 8000, name: '곰발톱 활', lv: 20, atk: 12 },
  staff: { dura: 8000, name: '곰발톱 지팡이', lv: 20, atk: 12 },
  dagger: { dura: 8000, name: '곰발톱 단검', lv: 20, atk: 12 },
  woodCross: { dura: 8000, name: '곰발톱 십자가', lv: 20, atk: 12 },
};
// 무기가 더해 주는 공격력: 돌 > 나무(0). 스텟 공격력에 더한 뒤 무기 배수(WEAPON_MULT)를 곱한다
// 2차 무기는 JOB2[…].atk (돌로 바꾸지 않는다)
export const weaponAtk = (weapon, up = []) => JOB2_TOOL[weapon]?.atk ?? (up.includes(weapon) ? STONE_UP[weapon]?.atk ?? 0 : 0);
// 예전 장어 가죽 전기 손잡이: 2026-12-31 마법탑이 생기며 없앴다. 저장에 남아 있으면 들어올 때 전기 룬 하나로 바꿔 준다 (server/index.js)
export const hadZap = (s) => String(s ?? '').split(',').includes('zap');
export const upList = (s) => String(s ?? '').split(',').filter((t) => Object.hasOwn(STONE_UP, t));
// 돌 도끼로 찍으면 좋은 목재가 더 잘 나온다 (WOOD_ODDS 대신) · 곡괭이로 캐면 반짝이는 돌이 나오는 확률 (돌 곡괭이는 두 배)
export const STONE_WOOD_ODDS = { common: 58, uncommon: 28, rare: 12, legend: 2 };
export const SHINY_ODDS = { wood: 0.15, stone: 0.3 };
// 곡괭이로 한 번 찍을 때 광석이 나올 확률 (나무 곡괭이 · 돌 곡괭이). 광석이 아니면 반짝이는 돌(SHINY_ODDS)이나 그 바위 돌멩이
export const ORE_ODDS = { wood: { goldore: 0.04, ironore: 0.16 }, stone: { goldore: 0.07, ironore: 0.24 } };
export const CHOP_REACH = 2.2; // 나무 둘레에서 이만큼 안이면 목재가 나온다 (m)
// 나무 번호 → 보이는 모양 (village.js 의 나무 종류와 같게). 광장 체험용 나무(번호 < 0)는 둥근 나무
export function treeWoodKind(i) {
  if (i < 0) return 'oak';
  const k = WORLD.trees[i].kind;
  if (k === 3) return 'foak'; // 숲 참나무 (도토리가 열려도 숲 참나무 목재)
  if (k === 5) return 'willow'; // 늪 버드나무
  if (k === 6) return 'deadwood'; // 늪 고사목
  if (k === 8) return 'palm'; // 사막 야자나무
  if (k === 9) return 'thorn'; // 사막 가시나무
  if (k === 10) return 'sbirch'; // 설산 눈 자작나무
  if (k === 11) return 'snowpine'; // 설산 눈잣나무
  if (WORLD.fruitTrees.includes(i)) return 'fruit';
  return k === 1 ? 'pine' : k === 2 ? 'maple' : k === 4 ? 'fir' : k === 7 ? 'birch' : 'oak'; // 자작나무는 들판에만 (마을 둥근 나무는 모두 참나무)
}
// 흔들었을 때 떨어지는 목재 id: 그 나무의 흔한 목재 (과일나무는 복숭아나무 목재). 희귀한 것은 도끼로 찍어야 나온다
export function shakeWood(i) {
  const kind = treeWoodKind(i);
  return WOODS.find((w) => w.rarity === 'common' && w.tree === kind)?.id ?? 'oak';
}
// 한 번 찍었을 때 나오는 목재 id: 그 나무에서 나올 수 있는 것 중 희귀도를 뽑는다 (흔한 것은 절반쯤 나뭇가지)
export function rollWood(i, rnd = Math.random, odds = WOOD_ODDS) {
  let r = rnd() * 100;
  let rarity = 'common';
  for (const [k, p] of Object.entries(odds)) { if (r < p) { rarity = k; break; } r -= p; }
  const kind = treeWoodKind(i);
  if (rarity === 'common' && rnd() < 0.45) return 'branch';
  const { forest = false, desert = false, mount = false } = WOODS.find((w) => w.tree === kind) ?? {}; // 숲·늪 나무면 숲 원목·숲 고목, 사막 나무면 사막 원목·사막 고목, 마을·들판 나무면 그냥 원목·고목
  const pool = WOODS.filter((w) => w.rarity === rarity && w.id !== 'branch' && (w.tree ? w.tree === kind : w.rarity === 'legend' || (!!w.forest === forest && !!w.desert === desert && !!w.mount === mount)));
  return pool[Math.floor(rnd() * pool.length)].id;
}

// ── 휘두르는 도구(잠자리채)가 부딪히는 단단한 것들: 높이 구간이 있는 둥근 기둥 { x, z, r, y0, h, kind, i } ──
// seg: [x1, z1, x2, z2] 가 있으면 그 선분을 두른 길쭉한 기둥 (벤치·표지판 판처럼 옆으로 긴 것)
// (사람이 지나가는 부딪힘 원 isBlocked 와 달리 물·강은 막지 않고, 높이를 본다: 낮은 벤치 위로 높게 휘두르면 지나가고,
//  분수 위 접시 아래 빈 곳은 지나간다). 나무는 줄기만 (잎은 부드러워 통과). 모양은 village.js 의 실제 크기에 맞춘다
function buildSolids(trees, rocks, extra, t0 = 0, r0 = 0) {
  return [
    ...trees.map((t, i) => ({ x: t.x, z: t.z, r: 0.24 * t.s, h: 1.6 * t.s, kind: 'tree', i: t0 + i })),
    ...rocks.map((o, i) => ({ x: o.x, z: o.z, r: o.r * 0.9, h: 0.9 * o.r, kind: 'rock', i: r0 + i })),
    ...extra,
  ];
}
const pillarSolids = (p) => portalPillars(p).map((c) => ({ ...c, h: 3, kind: 'post' }));
export const VILLAGE_SOLIDS = buildSolids(WORLD.trees.slice(0, FIELD_MAP.base.trees), WORLD.rocks.slice(0, FIELD_MAP.base.rocks), [
  // 건물 터 표지판: 기둥 + 옆으로 긴 판 (village.js buildPlots)
  ...PLOTS.flatMap((p) => {
    const g = plotSign(p);
    const bx = g.x + g.nx * 0.07;
    const bz = g.z + g.nz * 0.07;
    return [
      { x: g.x, z: g.z, r: 0.08, h: 1.0, kind: 'sign' },
      { x: bx, z: bz, seg: [bx - g.ax * 0.55, bz - g.az * 0.55, bx + g.ax * 0.55, bz + g.az * 0.55], r: 0.06, y0: 0.72, h: 1.28, kind: 'sign' },
    ];
  }),
  ...pillarSolids(PORTALS[0]),
  ...WORLD.propCircles.map((c) => ({ ...c, kind: 'prop' })), // 통나무·덤불·바위 언덕 등
]);
export const FIELD_SOLIDS = buildSolids(FIELD_MAP.trees, FIELD_MAP.rocks, [
  ...pillarSolids(PORTALS[1]),
  ...pillarSolids(FIELD_DG_GATE),
  ...FIELD_MAP.propCircles.map((c) => ({ ...c, kind: 'prop' })), // 통나무·덤불·건초더미 등
], FIELD_MAP.base.trees, FIELD_MAP.base.rocks);
// 과일 전용 나무도 단단한 것으로 (마을 것은 마을 목록에, 나머지는 들판 목록에)
for (const [k, t] of FRUIT_GROVE.entries()) (t.at === 'village' ? VILLAGE_SOLIDS : FIELD_SOLIDS).push({ x: t.x, z: t.z, r: 0.24 * t.s, h: 1.6 * t.s, kind: 'tree', i: FRUIT_GROVE.base + k });
// 땅 위 자리에서 단단한 것까지의 거리 (둥근 기둥은 가운데에서, 길쭉한 것은 선분에서)
function solidDist(s, x, z) {
  if (!s.seg) return Math.hypot(x - s.x, z - s.z);
  const [x1, z1, x2, z2] = s.seg;
  const dx = x2 - x1;
  const dz = z2 - z1;
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (x1 + dx * t), z - (z1 + dz * t));
}
// (x, y, z) 자리(y는 땅에서 높이)가 단단한 것에 pad 만큼 가까우면 그것, 아니면 null. extra: 화면에서만 있는 것 (광장 체험용 나무 등)
// base: 훑을 목록 (주면 마을 전체 대신 이것만 본다 — 매 장면 여러 번 부를 때 근처만 골라 넘기려고)
export function solidAt(x, y, z, extra = [], pad = 0, base = inField(x, z) ? FIELD_SOLIDS : VILLAGE_SOLIDS) {
  for (const list of [base, extra]) {
    for (const s of list) {
      if (s.kind === 'rock' && ROCKS_GONE.has(s.i)) continue; // 깨뜨린 바위
      if (s.kind === 'tree' && STUMPS_GONE.has(s.i)) continue; // 밑동까지 파낸 나무
      const h = s.kind === 'tree' && TREES_DOWN.has(s.i) ? s.h * 0.2 : s.h; // 쓰러진 나무는 밑동 높이만
      if (y < (s.y0 ?? 0) - pad || y > h + pad) continue;
      if (solidDist(s, x, z) < s.r + pad) return s;
    }
  }
  return null;
}

// ── 삽: 풀밭·모래를 파서 구덩이를 만들고(다시 누르면 덮는다) · 곡괭이: 바위를 찍어 돌을 캔다 ──
export const DIG_HOLE = { r: 0.42, max: 80, reach: 2.4 }; // 구덩이 반지름 · 마을에 있을 수 있는 최대 수(넘으면 오래된 것부터 메워짐) · 팔 수 있는 거리
export const DIG_AHEAD = 0.9; // 삽날이 땅에 닿는 자리: 몸 앞으로 이만큼 (m, actions.js dig 를 재어 둔 값)
export const ROCK_HP = 5; // 곡괭이로 이만큼 찍으면 바위가 깨져 없어진다 (찍을 때마다 돌·광석이 하나씩 나온다, 나무 목재처럼)
export const MINE_REACH = 1.6; // 바위 둘레에서 이만큼 안이면 곡괭이가 닿는다 (m)
export const ROCK_REGROW = 240; // 깨진 바위가 다시 생기는 시간 (초)
// 곡괭이로 바위를 찍으면 나오는 돌 (작업장 재료): 대부분 그 바위의 돌멩이, 가끔 반짝이는 돌 (어느 바위에서나)
// tint: 바위 색 (village.js 바위 그림에 곱한다. 어느 바위에서 무슨 돌이 나오는지 보이게)
export const STONES = [
  { id: 'stone', name: '회색 돌멩이', rarity: 'common', color: 0xb3ada2, tint: [1, 1, 1], price: 4 },
  { id: 'redstone', name: '붉은 돌멩이', rarity: 'common', color: 0xc48a68, tint: [1.12, 0.82, 0.68], price: 4 },
  { id: 'darkstone', name: '검은 돌멩이', rarity: 'common', color: 0x6c6763, tint: [0.6, 0.58, 0.58], price: 4 },
  { id: 'shinystone', name: '반짝이는 돌', rarity: 'uncommon', color: 0x9fd3e6, price: 30 },
  // 광석: 어느 바위에서나 가끔 (ORE_ODDS). 나중에 대장간에서 쇠·금 도구를 만드는 재료. fleck: 돌에 박힌 광석 알갱이 색
  { id: 'ironore', name: '철광석', rarity: 'uncommon', ore: true, color: 0x8a6a58, fleck: 0xc9ccd2, price: 40 },
  { id: 'goldore', name: '금광석', rarity: 'rare', ore: true, color: 0x8f8a80, fleck: 0xffd23f, price: 150 },
  // 들판 전용: 들판 부싯돌 바위에서만 나온다 ('돌멩이' 묶음에 안 들어감). 단단하고 날카로워 직업 무기·건물에 쓴다
  { id: 'flint', name: '부싯돌', rarity: 'common', field: true, color: 0x5a6f8e, tint: [0.42, 0.6, 1.2], price: 10 },
  // 깊은 숲 전용 (forest: true): 이끼 돌(어귀·골짜기 바위) · 푸른 빛돌(반딧불 숲속 바위). 시설 Lv6~10 · 돌블록 재료
  { id: 'mossstone', name: '이끼 돌', rarity: 'common', forest: true, color: 0x7f9a6a, tint: [0.72, 0.95, 0.62], price: 12 },
  { id: 'glowstone', name: '푸른 빛돌', rarity: 'common', forest: true, color: 0x7fc8d8, tint: [0.55, 0.88, 1.1], price: 16 },
  // 안개 늪 전용 (2시대 '숲 돌' 묶음에 함께 든다): 진흙 돌(갈대 어귀·버들 웅덩이) · 조개돌(안개 수렁, 자개처럼 반짝)
  { id: 'mudstone', name: '진흙 돌', rarity: 'common', forest: true, swamp: true, color: 0x8a7a5e, tint: [0.85, 0.75, 0.58], price: 12 },
  { id: 'shellstone', name: '조개돌', rarity: 'common', forest: true, swamp: true, color: 0xd8d0e0, tint: [1.05, 1.0, 1.12], price: 16 },
  // 모래바람 사막 전용 (desert: true): 사암(어귀·유적) · 노을 돌(붉은 골짜기)
  { id: 'sandstone', name: '사암', rarity: 'common', desert: true, color: 0xe0c48c, tint: [1.2, 1.02, 0.72], price: 20 },
  { id: 'duskstone', name: '노을 돌', rarity: 'common', desert: true, color: 0xd9744a, tint: [1.25, 0.6, 0.4], price: 24 },
  // 눈꽃 설산 전용 (mount: true): 흰 얼음돌(눈밭·봉우리) · 푸른 얼음돌(호수 둘레)
  { id: 'whiteice', name: '흰 얼음돌', rarity: 'common', mount: true, color: 0xeef4f8, tint: [1.3, 1.36, 1.42], price: 28 },
  { id: 'blueice', name: '푸른 얼음돌', rarity: 'common', mount: true, color: 0x8fc8e8, tint: [0.72, 1.12, 1.45], price: 32 },
];
export const STONE_BY_ID = Object.fromEntries(STONES.map((s) => [s.id, s]));
// 바위 번호 → 그 바위에서 나오는 흔한 돌멩이 (들판 부싯돌 바위는 부싯돌, 나머지는 번호 차례로 회색·붉은·검은)
const ROCK_STONES = STONES.filter((s) => s.rarity === 'common' && !s.field && !s.forest && !s.desert && !s.mount);
export const rockStone = (i) => STONE_BY_ID[WORLD.rocks[i]?.stone] ?? ROCK_STONES[i % ROCK_STONES.length];
// 화석: 땅에 금(✱)이 간 자리(화석 자리)를 파면 나온다. 희귀할수록 덜 나오고(RARITY weight) 상점에서 비싸게 판다
// shape: 땅에 놓인 모양 (bone 뼈 · shell 조개·소용돌이 · slab 납작한 돌판 · amber 호박 · egg 알)
// 화석 자리: 마을·들판에 늘 이만큼 있고, 파낸 자리는 respawn 초 뒤 다른 곳에 새로 생긴다. reach: 이만큼 가까이 파야 나온다 (m)
export const FOSSIL_SPOTS = { village: 24, field: 2, respawn: 90, reach: 0.6 };
export const FOSSILS = [
  { id: 'shellfossil', name: '조개 화석', rarity: 'common', price: 400, shape: 'shell', color: 0xd9c7a3 },
  { id: 'fernfossil', name: '고사리 화석', rarity: 'common', price: 450, shape: 'slab', color: 0xb9b09a },
  { id: 'trilobite', name: '삼엽충 화석', rarity: 'common', price: 500, shape: 'shell', color: 0x9c8f7a },
  { id: 'ammonite', name: '암모나이트', rarity: 'uncommon', price: 1200, shape: 'shell', color: 0xe0b98a },
  { id: 'fishfossil', name: '물고기 화석', rarity: 'uncommon', price: 1000, shape: 'slab', color: 0xc8bba0 },
  { id: 'sharktooth', name: '상어 이빨 화석', rarity: 'uncommon', price: 1100, shape: 'bone', color: 0xece3cf },
  { id: 'amber', name: '곤충이 든 호박', rarity: 'rare', price: 3000, shape: 'amber', color: 0xf0a030 },
  { id: 'raptorclaw', name: '랩터 발톱 화석', rarity: 'rare', price: 3500, shape: 'bone', color: 0xe8dcc0 },
  { id: 'mammothtusk', name: '매머드 상아 화석', rarity: 'rare', price: 4000, shape: 'bone', color: 0xf3ead6 },
  { id: 'trikehorn', name: '트리케라톱스 뿔 화석', rarity: 'rare', price: 4500, shape: 'bone', color: 0xdfd2b5 },
  { id: 'dinoegg', name: '공룡 알 화석', rarity: 'legend', price: 9000, shape: 'egg', color: 0xd8cbb0 },
  { id: 'trexskull', name: '티라노 머리뼈 화석', rarity: 'legend', price: 12000, shape: 'bone', color: 0xefe4ca },
];
export const FOSSIL_BY_ID = Object.fromEntries(FOSSILS.map((f) => [f.id, f]));
// 유물 조각: 사막 모래에 금이 간 자리를 삽으로 파면 화석 대신 나온다 (화석과 같은 자리 표시·같은 파기). 박물관 화석관·'화석' 재료에는 안 든다
// 자리는 길·오아시스·유적 가까이에 늘 spots 개, 파낸 자리는 respawn 초 뒤 다른 곳에 (사막이 열렸을 때만)
export const RELIC_SPOTS = { n: 16, respawn: 120, path: 16 };
export const RELICS = [
  { id: 'relic_jar', name: '토기 조각', rarity: 'common', desert: true, price: 420, shape: 'jar', color: 0xc9794a },
  { id: 'relic_tablet', name: '글씨 새긴 석판 조각', rarity: 'uncommon', desert: true, price: 1100, shape: 'tablet', color: 0xd8c496 },
  { id: 'relic_mask', name: '황금 가면 조각', rarity: 'rare', desert: true, price: 3600, shape: 'mask', color: 0xf0c04a },
  // 얼음 속 보물 (mount: true): 눈꽃 설산의 얼음에 금이 간 자리를 파면 나온다 (유물과 같은 틀 · 자리는 ICE_SPOTS)
  { id: 'ice_cone', name: '얼어붙은 솔방울', rarity: 'common', mount: true, price: 560, shape: 'cone', color: 0x9a6a44 },
  { id: 'ice_bell', name: '옛 썰매 방울', rarity: 'uncommon', mount: true, price: 1500, shape: 'bell', color: 0xe8b84a },
  { id: 'ice_flower', name: '얼음 속 꽃', rarity: 'rare', mount: true, price: 4800, shape: 'iceflower', color: 0xf08ab0 },
];
export const ICE_SPOTS = { n: 14, respawn: 120, path: 16 }; // 얼음 속 보물 자리 (길 곁 눈밭에 늘 n 개)
export const DESERT_RELICS = RELICS.filter((f) => f.desert), ICE_FINDS = RELICS.filter((f) => f.mount);
export const RELIC_BY_ID = Object.fromEntries(RELICS.map((f) => [f.id, f]));
for (const x of [...WOODS, ...STONES, ...FOSSILS, ...RELICS]) GATHER_ITEMS[x.id] = x; // 채집 경험치(gatherXp)
// 화석 하나 고르기 (희귀도 weight 비율로)
export function pickFossil(rand = Math.random, list = FOSSILS) { // list: 사막은 RELICS
  const total = list.reduce((a, f) => a + RARITY[f.rarity].weight, 0);
  let r = rand() * total;
  for (const f of list) if ((r -= RARITY[f.rarity].weight) < 0) return f;
  return list[0];
}

// 꽃: 마을에 저절로 피는 꽃은 장미(빨강·노랑·하양·분홍), 들판은 민들레. 둘 다 맨손 G로 꺾을 수 있다 (WORLD.flowers 의 c = 아래 번호)
// 다른 꽃(튤립·코스모스·팬지)은 상점에서 씨앗(빨강·노랑·하양)을 사서 구덩이에 심고 물뿌리개로 키운다.
// 분홍·주황·보라·검정·파랑은 같은 꽃끼리 대각선으로 심어 교배해야 나온다 (BREED)
// price: 꽃 하나 파는 값 (희귀할수록 비쌈)
export const FLOWER_COLORS = {
  red: { name: '빨간', color: 0xff5a5a, rarity: 'common', price: 20 },
  yellow: { name: '노란', color: 0xffe04a, rarity: 'common', price: 20 },
  white: { name: '하얀', color: 0xffffff, rarity: 'common', price: 20 },
  pink: { name: '분홍', color: 0xffa8c5, rarity: 'uncommon', price: 60 },
  orange: { name: '주황', color: 0xffa040, rarity: 'uncommon', price: 60 },
  purple: { name: '보라', color: 0xb48cff, rarity: 'rare', price: 150 },
  black: { name: '검은', color: 0x3b2c44, rarity: 'rare', price: 150 },
  blue: { name: '파란', color: 0x6aa8ff, rarity: 'legend', price: 500 },
};
export const SHOP_COLORS = ['red', 'yellow', 'white']; // 상점에서 파는 씨앗 색
// 꽃 종류: wild 저절로 피는 꽃 (씨앗을 팔지 않는다)
export const FLOWER_SPECIES = {
  dandelion: { name: '민들레', wild: true },
  rose: { name: '장미', wild: true },
  tulip: { name: '튤립' },
  cosmos: { name: '코스모스' },
  pansy: { name: '팬지' },
};
const flowerItem = (sp, c) => ({ ...FLOWER_COLORS[c], id: `flower_${sp}_${c}`, name: `${FLOWER_COLORS[c].name} ${FLOWER_SPECIES[sp].name}`, species: sp, colorId: c });
export const WILD_ROSE_COLORS = ['red', 'yellow', 'white', 'pink'];
export const FLOWER_ITEMS = [
  // 0: 민들레 · 1~4: 마을 장미 (WORLD.flowers 의 c 번호와 같은 순서)
  { id: 'flower_dandelion', name: '민들레', species: 'dandelion', color: 0xffd23f, rarity: 'common', price: 10 },
  ...WILD_ROSE_COLORS.map((c) => flowerItem('rose', c)),
  ...['tulip', 'cosmos', 'pansy'].flatMap((sp) => Object.keys(FLOWER_COLORS).map((c) => flowerItem(sp, c))),
];
export const FLOWER_BY_ID = Object.fromEntries(FLOWER_ITEMS.map((f) => [f.id, f]));
// 깊은 숲 버섯: 숲 땅에 난 버섯 자리(WORLD.flowers 뒤에 m 을 단 자리)를 맨손 G 로 딴다 (꽃 꺾기와 같은 길, 다시 나기까지 FLOWER_REGROW)
// 꽃 묶음·심기에는 안 들어간다. glow: 반딧불 숲속의 빛나는 버섯 (그림이 스스로 빛남)
export const MUSHROOMS = [
  { id: 'mush_oyster', name: '느타리버섯', rarity: 'common', color: 0xd8cfc0, cap: 0xc9bca6, price: 40 },
  { id: 'mush_shiitake', name: '표고버섯', rarity: 'common', color: 0x8a5a3a, cap: 0x7a4a2c, price: 50 },
  { id: 'mush_coral', name: '싸리버섯', rarity: 'uncommon', color: 0xf0c060, cap: 0xf2c25a, price: 160 },
  { id: 'mush_glow', name: '빛버섯', rarity: 'uncommon', glow: true, color: 0x7fe8e0, cap: 0x5fd8e8, price: 220 },
  // 안개 늪 풀 (swamp: true, 버섯이 아님 → ages.js '늪 풀' 묶음): plant 는 그림 모양 (village.js buildMushrooms)
  { id: 'reed_cattail', name: '부들', rarity: 'common', swamp: true, plant: 'cattail', color: 0x7a5a32, cap: 0x6b4a2a, price: 45 },
  { id: 'reed_lotus', name: '연꽃', rarity: 'uncommon', swamp: true, plant: 'lotus', color: 0xf4a6c4, cap: 0xf4a6c4, price: 180 },
  { id: 'reed_root', name: '연근', rarity: 'uncommon', swamp: true, plant: 'root', color: 0xe8d8c0, cap: 0xd8c4a4, price: 200 },
  // 모래바람 사막: 손바닥 선인장에 열린 붉은 열매 (desert: true). 열매만 따고 선인장은 남는다. 먹을 수 있다 (FRUIT_HEAL)
  { id: 'cactus_fruit', name: '선인장 열매', rarity: 'common', desert: true, plant: 'cactus', color: 0xd9476a, cap: 0xd9476a, price: 90 },
  // 눈꽃 설산: 눈 위로 빨갛게 열린 겨울딸기 (mount: true). 열매만 따고 덤불은 남는다. 먹을 수 있다 (FRUIT_HEAL)
  { id: 'winter_berry', name: '겨울딸기', rarity: 'common', mount: true, plant: 'berry', color: 0xe23a4a, cap: 0xe23a4a, price: 120 },
];
export const MUSH_BY_ID = Object.fromEntries(MUSHROOMS.map((m) => [m.id, m]));
// 꽃 자리 하나에서 나오는 물건 id (버섯 자리면 버섯)
export const flowerSpotItem = (f) => (f.m ?? FLOWER_ITEMS[f.c % FLOWER_ITEMS.length].id);
export const PICK_FLOWER_REACH = 1.8; // 꽃을 꺾을 수 있는 거리 (m)
export const FLOWER_REGROW = 180; // 꺾은 꽃이 다시 피기까지 (초)
// 꽃씨: 심으면 그 꽃으로 자란다 (seed_튤립_색). shop: 상점에서 파는 씨앗 (나머지 색은 교배로 얻은 꽃을 삽으로 파서 옮겨 심는다)
export const SEEDS = FLOWER_ITEMS.filter((f) => !FLOWER_SPECIES[f.species].wild).map((f) => ({
  id: f.id.replace('flower_', 'seed_'), name: `${f.name} 씨앗`, flower: f.id, species: f.species, colorId: f.colorId, color: f.color, price: 60, shop: SHOP_COLORS.includes(f.colorId),
}));
export const SEED_BY_ID = Object.fromEntries(SEEDS.map((s) => [s.id, s]));
// 교배: 같은 꽃(종류) 둘이 활짝 핀 채 대각선(1칸 옆·1칸 위)에 있고 둘 다 같은 날 물을 주면, 남은 두 모서리 중 빈 곳에 새싹이 난다
// 색 짝 → 나오는 색 (적히지 않은 짝은 둘 중 한 색). chance: 물을 줄 때마다 새싹이 날 확률
export const BREED = {
  chance: 0.5,
  table: {
    'red+white': 'pink', 'red+yellow': 'orange', 'white+white': 'purple', 'red+red': 'black', 'purple+purple': 'blue',
    'orange+pink': 'purple', 'black+white': 'purple', 'blue+white': 'blue',
  },
};
// 두 꽃씨에서 나올 새싹의 씨앗 id (종류가 다르면 null: 교배 안 됨)
export function breedSeed(a, b, rand = Math.random) {
  const sa = SEED_BY_ID[a];
  const sb = SEED_BY_ID[b];
  if (!sa || !sb || sa.species !== sb.species) return null;
  const [x, y] = [sa.colorId, sb.colorId].sort();
  const out = BREED.table[`${x}+${y}`];
  // 정해진 짝은 거의 늘 그 색, 가끔(25%) 부모 색 그대로 (같은 색 짝은 그 색이 또 나온다)
  const c = out && rand() < 0.75 ? out : rand() < 0.5 ? x : y;
  return `seed_${sa.species}_${c}`;
}
// 심는 칸: 땅은 1m 칸에 맞춰 판다 (대각선 교배를 알아보기 쉽게)
export const PLANT_GRID = 1;
export const snapGrid = (v) => Math.round(v / PLANT_GRID) * PLANT_GRID;

// 심기: 구덩이에 과일(FRUITS)·꽃씨(SEEDS)를 넣고 덮으면 새싹이 나서 자란다
// 꽃: 새싹 → 줄기 → 꽃. 물뿌리개로 물을 주면 water 초 뒤에 한 단계 자란다 (물을 안 주면 안 자람, 하루에 한 번)
//   활짝 핀 꽃도 하루에 한 번 물을 줄 수 있다 (교배는 물 준 날에만)
// 과일: grow 초마다 저절로 자란다 [새싹 → 어린 나무, 어린 나무 → 다 자람]
// 실제 수업 서버는 real, 테스트 서버는 빨리 자라는 test. max: 마을에 있을 수 있는 수 (넘으면 오래된 것부터 사라짐)
const HOUR = 3600;
export const PLANT = {
  max: 120,
  water: { real: 24 * HOUR, test: 60 },
  grow: {
    real: { fruit: [24 * HOUR, 72 * HOUR] },
    test: { fruit: [60, 180] },
  },
  stageName: { flower: ['새싹', '줄기', '꽃'], fruit: ['새싹', '어린 나무', '열매 맺은 나무'] },
  fruits: 3, // 다 자란 과일나무에 열리는 열매 수 (누구나 흔들어 떨어뜨린다)
  regrow: { real: FRUIT_REGROW, test: 60 }, // 떨어진 열매가 하나 다시 열리기까지 (초)
};
export const WATER_REACH = 1.6; // 물뿌리개로 물을 줄 수 있는 거리 (m, 캐릭터 앞)
// 심은 것을 삽으로 파내면 자란 단계를 붙여 가방에 넣는다: '심은것@단계' (새싹은 그냥 '심은것')
export function plantItem(key) {
  const [item, g] = String(key).split('@');
  return { item, g: Math.max(0, Math.min(2, Number(g) | 0)) };
}
export const plantKind = (key) => {
  const { item } = plantItem(key);
  return SEED_BY_ID[item] ? 'flower' : FRUITS.includes(item) ? 'fruit' : null;
};
// 그 자리를 팔 수 있는지: 'grass' 풀밭(흙) · 'sand' 모래 · null 못 팜 (물·광장 돌바닥·길·건물 터·집 터·나무·바위 둘레)
// yard: 내 집 구역 (shared/house.js homeZone). 그 구역 안은 풀밭으로 판다 (텐트·울타리·연못은 부르는 쪽에서 houseSolid 로 거른다)
export function groundKind(x, z, yard = null) {
  if (yard && Math.abs(x - yard.x) < yard.w / 2 - 0.5 && Math.abs(z - yard.z) < yard.d / 2 - 0.5) return isBlocked(x, z, 0.35) ? null : 'grass';
  if (z < ROOMS_Z) return null; // 집 안 마루는 못 판다
  if (inMount(x, z)) return isBlocked(x, z, 0.35) || lakeIn(x, z) > -1 ? null : 'snow'; // 눈꽃 설산: 눈밭 (호수 얼음은 못 판다)
  if (inField(x, z)) return isBlocked(x, z, 0.35) ? null : inDesert(x, z) ? 'sand' : 'grass';
  if (isBlocked(x, z, 0.35)) return null;
  if (inPlaza(x, z, 0.3) || onRoad(x, z, 0.2) || planRoadLv(x, z, 0.2)) return null; // 광장 돌바닥·흙길 (계획 길은 열리기 전에도: 나중에 길 위에 꽃이 남지 않게)
  if (townLotAt(x, z, 0.2)) return null; // 새 건물 터
  if (inOrchard(x, z)) return 'grass'; // 과수원 울타리 안은 판다 (과수원이 섰는지는 서버가 본다)
  for (const p of PLOTS) if (Math.abs(x - p.x) < p.w / 2 + 0.2 && Math.abs(z - p.z) < p.d / 2 + 0.2) return null; // 건물 터
  if (inLot(x, z, 0.2)) return null; // 남의 집 터 (내 집 터는 위의 yard)
  return shoreN(x, z) - islandN(x, z) < BEACH.grass ? 'sand' : 'grass';
}

// ── 땅 높이 (언덕) ── 화면에서만 쓴다: 걷기·부딪힘·서버는 평평한 땅 그대로이고, 그릴 때만 땅과 그 위의 모든 것을 이만큼 올린다
// (materials.js 의 셰이더와 curveDrop 이 같은 값을 쓴다). 마을 길·광장·건물 터·집 터·강·호수·바닷가·포탈 둘레는 평평하다
// 1m 칸 격자에 미리 구해 두고 사이는 겹선형으로 (셰이더도 같은 격자를 텍스처로 읽는다)
export const TERRAIN = { x0: -136, z0: -136, step: 1, n: 273, max: 17 }; // max: 가장 높은 곳보다 조금 넉넉히 (화면 밖 거르기 여유)
let terrainGrid = null;
// 사막 모래 언덕 (shared/desert.js desertHeight): 사막에 있는 동안 셰이더가 마을 것 대신 이 격자를 읽는다 (materials.js setTerrain). 칸 수 n 은 마을과 같아야 한다
export const DESERT_TERRAIN = { x0: DESERT.x0 - 22, z0: DESERT.z0 - 42, step: 2, n: TERRAIN.n };
let desertGrid = null;
// 높이 격자를 조금씩 만든다 (로딩 막대가 멈추지 않게): 끝낸 만큼(0~1)을 내놓고, 마지막에 격자를 돌려준다
function* gridSteps({ x0, z0, step, n }, height) {
  const grid = new Float32Array(n * n);
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) grid[iz * n + ix] = height(x0 + ix * step, z0 + iz * step);
    if (iz % 8 === 7) yield (iz + 1) / n;
  }
  return grid;
}
const drain = (steps) => { let r; do r = steps.next(); while (!r.done); return r.value; };
export function* desertTerrainSteps() { return desertGrid ??= yield* gridSteps(DESERT_TERRAIN, desertHeight); }
export const desertTerrainData = () => desertGrid ?? drain(desertTerrainSteps());
// 설산의 단과 절벽 (shared/mountain.js mountHeight): 설산에 있는 동안 셰이더가 이 격자를 읽는다
export const MOUNT_TERRAIN = { x0: MOUNT.x0 - 72, z0: MOUNT.z0 - 42, step: 2, n: TERRAIN.n };
let mountGrid = null;
export function* mountTerrainSteps() { return mountGrid ??= yield* gridSteps(MOUNT_TERRAIN, mountHeight); }
export const mountTerrainData = () => mountGrid ?? drain(mountTerrainSteps());
const smooth01 = (e0, e1, v) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const rectDist = (x, z, x0, x1, z0, z1) => Math.max(x0 - x, x - x1, z0 - z, z - z1);
// 평평해야 하는 곳까지의 거리 (그 안은 음수)
function flatDist(x, z) {
  let d = Math.hypot(x - PLAZA.x, z - PLAZA.z) - PLAZA.r - 2;
  for (const [x0, x1, z0, z1] of ROADS) d = Math.min(d, rectDist(x, z, x0, x1, z0, z1) - 1);
  for (const q of PLOTS) d = Math.min(d, rectDist(x, z, q.x - q.w / 2, q.x + q.w / 2, q.z - q.d / 2, q.z + q.d / 2) - 3);
  for (const h of HOUSING) d = Math.min(d, rectDist(x, z, h.x0, h.x1, h.z0, h.z1) - 2);
  d = Math.min(d, Math.abs(z - riverCenterZ(x)) - RIVER_HALF_WIDTH - RIVER_BANK_CLEAR);
  d = Math.min(d, lakeDist(x, z) - 2);
  d = Math.min(d, shoreN(x, z) - islandN(x, z) - BEACH.grass - 1);
  for (const q of PORTALS) d = Math.min(d, Math.hypot(x - q.x, z - q.z) - 4);
  return d;
}
// 산 높이: 기슭에서 천천히 오르는 비탈 (1 - smoothstep) + 조금 뾰족한 꼭대기 + 능선 다섯 갈래
function mountain(dx, dz, hh, { R0, R1, app, cap }) {
  const a = Math.atan2(dz, dx);
  const t = Math.hypot(dx, dz) / (R0 + (R1 - R0) * Math.max(0, Math.cos(a - (app * Math.PI) / 180)) ** 2); // 제곱: 오르는 쪽만 넓게
  if (t >= 1) return 0;
  const f = (1 - cap) * (1 - t * t * (3 - 2 * t)) + (t < 0.3 ? cap * (1 - t / 0.3) ** 2 : 0);
  return hh * f * (1 - 0.08 * Math.sin(a * 5) * Math.min(1, t * 2));
}
function rawHeight(x, z) {
  let h = 0.35 * (Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.09 - 0.4) + 1) + 0.25 * (Math.sin((x + z) * 0.05) + 1); // 숲 바닥의 완만한 굴곡
  for (const [hx, hz, hr, hh, shape] of HILLS) {
    const q = ((x - hx) ** 2 + (z - hz) ** 2) / (hr * hr);
    if (shape) { h += mountain(x - hx, z - hz, hh, shape); continue; }
    if (q < 1) h += hh * (1 - q) ** 2;
  }
  return h;
}
export function terrainData() {
  if (terrainGrid) return terrainGrid;
  const { x0, z0, step, n } = TERRAIN;
  terrainGrid = new Float32Array(n * n);
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      const x = x0 + ix * step;
      const z = z0 + iz * step;
      terrainGrid[iz * n + ix] = rawHeight(x, z) * smooth01(0.5, 10, flatDist(x, z));
    }
  }
  return terrainGrid;
}
// (x, z) 땅 높이 (m). 들판·섬 바깥은 0 (사막은 모래 언덕 · 설산은 단과 절벽)
export function terrainH(x, z) {
  const sand = inDesert(x, z), snow = !sand && inMount(x, z);
  const { x0, z0, step, n } = sand ? DESERT_TERRAIN : snow ? MOUNT_TERRAIN : TERRAIN;
  const gx = (x - x0) / step;
  const gz = (z - z0) / step;
  if (!(gx >= 0 && gz >= 0 && gx < n - 1 && gz < n - 1)) return 0;
  const ix = Math.floor(gx);
  const iz = Math.floor(gz);
  const fx = gx - ix;
  const fz = gz - iz;
  const g = sand ? desertGrid : snow ? mountGrid : terrainGrid ?? terrainData();
  if (!g) { // 사막·설산 격자를 아직 안 만들었으면 둘레 네 점만 바로 구한다 (한 점 때문에 격자를 통째로 만들면 멈칫한다)
    const h = (i, j) => (sand ? desertHeight : mountHeight)(x0 + (ix + i) * step, z0 + (iz + j) * step);
    return (h(0, 0) * (1 - fx) + h(1, 0) * fx) * (1 - fz) + (h(0, 1) * (1 - fx) + h(1, 1) * fx) * fz;
  }
  const i = iz * n + ix;
  return (g[i] * (1 - fx) + g[i + 1] * fx) * (1 - fz) + (g[i + n] * (1 - fx) + g[i + n + 1] * fx) * fz;
}

// 광장 둘레 장미 무리: 광장 가장자리 바깥 풀밭에 군데군데 3~6송이씩 (같은 무리는 같은 색). 마을 꽃 바로 뒤(들판 꽃 앞)에 끼워 넣는다
{
  let seed = 20261130;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const villageN = FOREST_GATHER.base.flowers - FIELD_MAP.flowers.length; // 마을 꽃 수 (뒤에 들판 꽃 · 숲 버섯 자리가 붙어 있다)
  const add = [];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + rand() * 0.3;
    const d = PLAZA.r + 2 + rand() * 6;
    const cx = PLAZA.x + Math.cos(a) * d;
    const cz = PLAZA.z + Math.sin(a) * d;
    const c = 1 + Math.floor(rand() * 4);
    const n = 3 + Math.floor(rand() * 4);
    for (let i = 0; i < n * 3 && add.length < 200; i++) {
      const x = cx + (rand() - 0.5) * 1.8;
      const z = cz + (rand() - 0.5) * 1.8;
      if (!groundKind(x, z) || groundKind(x, z) === 'sand') continue;
      if (add.some((f) => Math.hypot(f.x - x, f.z - z) < 0.45)) continue;
      add.push({ x, z, c, s: 0.8 + rand() * 0.4 });
      if (add.filter((f) => Math.hypot(f.x - cx, f.z - cz) < 1.5).length >= n) break;
    }
  }
  WORLD.flowers.splice(villageN, 0, ...add);
  FOREST_GATHER.base.flowers += add.length; // 장미를 앞에 끼워 넣어 숲 버섯 자리 번호가 그만큼 밀렸다
  SWAMP_GATHER.base.flowers += add.length;
  DESERT_GATHER.base.flowers += add.length;
  MOUNT_GATHER.base.flowers += add.length;
}

// ── 선물 풍선 ── 마을 하늘에 every 초마다 선물 상자를 매단 풍선이 한 개씩 떠서 천천히 가로질러 간다 (life 초 동안).
// 새총(G)으로 맞히면 팡 터지고 선물 상자가 떨어진다. 상자 색(GIFT_TIERS)마다 든 것이 다르다 (GIFT_REWARDS)
// 실제 수업 서버는 real, 테스트 서버는 test. range: 풍선 아래 땅에서 이만큼(m) 안이면 새총이 닿는다
export const BALLOON = { every: { real: 75 * 60, test: 5 * 60 }, life: { real: 150, test: 120 }, height: 7, range: 18 };
// 풍선 길: 광장 가까이를 지나도록 한쪽 끝(a, 광장 기준 각)에서 반대쪽으로, 옆으로 off(m) 비켜서
export function balloonPath(a, off) {
  const span = 55;
  const dx = Math.sin(a);
  const dz = Math.cos(a);
  const sx = -dz * off;
  const sz = dx * off;
  return { x0: PLAZA.x - dx * span + sx, z0: PLAZA.z - dz * span + sz, x1: PLAZA.x + dx * span + sx, z1: PLAZA.z + dz * span + sz };
}
// u (0 → 1, 지나온 정도) 일 때 풍선 자리. 위아래로 살랑, 옆으로 살짝 흔들린다
export function balloonAt(b, u, t = 0) {
  const x = b.x0 + (b.x1 - b.x0) * u;
  const z = b.z0 + (b.z1 - b.z0) * u;
  return { x: x + Math.sin(u * 23 + t * 0.7) * 0.6, y: BALLOON.height + Math.sin(u * 31 + t * 1.3) * 0.35, z };
}
// 선물 상자 색(등급): 풍선이 뜰 때 정해진다. 좋은 상자일수록 드물게 뜨고 안에 든 것도 좋다
// weight: 뜰 비율 (60 : 27 : 10 : 3) · color/rib: 상자·리본 색 · 땅에 떨어진 상자의 이름은 'gift'(분홍) · 'gift1' · 'gift2' · 'gift3'
export const GIFT_TIERS = [
  { name: '분홍 상자', color: 0xff8fb1, rib: 0xfff1a8, weight: 60 },
  { name: '파란 상자', color: 0x5f9dff, rib: 0xffffff, weight: 27 },
  { name: '보라 상자', color: 0x9b6bff, rib: 0xffe27a, weight: 10 },
  { name: '황금 상자', color: 0xffc531, rib: 0xff4f74, weight: 3 },
];
export const giftId = (tier) => (tier > 0 ? `gift${tier}` : 'gift');
// 땅에 떨어진 물건 이름 → 상자 등급 (선물 상자가 아니면 -1)
export function giftTier(f) {
  if (f === 'gift') return 0;
  const m = /^gift([1-3])$/.exec(f ?? '');
  return m ? Number(m[1]) : -1;
}
// 풍선이 뜰 때 상자 등급 고르기 (GIFT_TIERS.weight 비율로)
export function rollGiftTier(rand = Math.random) {
  let r = rand() * GIFT_TIERS.reduce((a, t) => a + t.weight, 0);
  const i = GIFT_TIERS.findIndex((t) => (r -= t.weight) < 0);
  return i < 0 ? 0 : i;
}
// 상자 안에 든 것 (주울 때 하나 고름): money 돈 [최소, 최대] 또는 items 중 하나를 n [최소, 최대] 개
const logs = (rarity) => WOODS.filter((w) => w.rarity === rarity && !w.field && !w.forest && !w.desert && !w.mount && w.shape === 'log').map((w) => w.id);
const fossils = (rarity) => FOSSILS.filter((f) => f.rarity === rarity).map((f) => f.id);
const flowers = (...colors) => FLOWER_ITEMS.filter((f) => colors.includes(f.colorId)).map((f) => f.id);
const seeds = (...colors) => SEEDS.filter((s) => colors.includes(s.colorId)).map((s) => s.id);
export const GIFT_REWARDS = [
  [ // 분홍: 흔한 것을 넉넉히
    { weight: 30, money: [40, 120] },
    { weight: 20, items: FRUITS, n: [2, 4] },
    { weight: 15, items: logs('common'), n: [2, 4] },
    { weight: 10, items: ['stone', 'redstone', 'darkstone'], n: [3, 6] },
    { weight: 15, items: seeds(...SHOP_COLORS), n: [1, 2] },
    { weight: 10, items: flowers('red', 'yellow', 'white'), n: [1, 3] },
  ],
  [ // 파랑: 단단한 원목·광석·흔한 화석·분홍/주황 꽃
    { weight: 25, money: [150, 300] },
    { weight: 15, items: logs('uncommon'), n: [1, 2] },
    { weight: 15, items: ['shinystone', 'ironore'], n: [2, 3] },
    { weight: 10, items: fossils('common'), n: [1, 1] },
    { weight: 15, items: flowers('pink', 'orange'), n: [1, 2] },
    { weight: 10, items: seeds('pink', 'orange'), n: [1, 1] },
    { weight: 10, items: FRUITS, n: [5, 8] },
  ],
  [ // 보라: 고목·금광석·보통 화석·보라/검은 꽃
    { weight: 25, money: [400, 800] },
    { weight: 20, items: logs('rare'), n: [1, 2] },
    { weight: 15, items: ['goldore'], n: [1, 2] },
    { weight: 15, items: fossils('uncommon'), n: [1, 1] },
    { weight: 10, items: flowers('purple', 'black'), n: [1, 1] },
    { weight: 15, items: seeds('purple', 'black'), n: [1, 1] },
  ],
  [ // 황금: 큰돈·황금 나무·희귀 화석·파란 꽃 (아주 가끔 전설 화석)
    { weight: 25, money: [1500, 3000] },
    { weight: 20, items: ['goldwood'], n: [1, 2] },
    { weight: 25, items: fossils('rare'), n: [1, 1] },
    { weight: 5, items: fossils('legend'), n: [1, 1] },
    { weight: 15, items: flowers('blue'), n: [1, 1] },
    { weight: 10, items: seeds('blue'), n: [1, 1] },
  ],
];
// hall: 마을회관 레벨 (0~10). 레벨마다 상자 안 돈·개수가 giftHall 배로 늘어난다
export function rollGift(tier = 0, rand = Math.random, hall = 0) {
  const list = GIFT_REWARDS[tier] ?? GIFT_REWARDS[0];
  let r = rand() * list.reduce((a, g) => a + g.weight, 0);
  const g = list.find((x) => (r -= x.weight) < 0) ?? list[0];
  const [lo, hi] = g.money ?? g.n;
  const n = (lo + Math.floor(rand() * (hi - lo + 1))) * GIFT_BONUS * giftHall(hall);
  if (g.money) return { kind: 'money', item: 'C', n: Math.round(n / 10) * 10 };
  return { kind: 'item', item: g.items[Math.floor(rand() * g.items.length)], n: Math.round(n) };
}
// 마을회관 레벨에 비례한 선물 배수: Lv0 ×1 · Lv5 ×2 · Lv10 ×3
export const giftHall = (hall = 0) => (5 + Math.max(0, hall)) / 5; // 나눗셈으로: 1 + 3 * 0.2 는 1.6000000000000001 로 보인다
// 풍선이 드물게 뜨는 만큼 상자 하나에 든 것(돈·개수)을 GIFT_REWARDS 의 이만큼 배로 준다
export const GIFT_BONUS = 2;

// ── 광장 새 ── 짹짹이·깍깍이·구구가 한두 마리씩 광장에서 나와 마을 곳곳을 돌아다닌다 (모두 중립형 Lv1)
// 무리마다 정해진 씨앗으로 '들르는 자리'를 이어 길을 짠다: 앞 자리에서 BIRD_STEP 거리만큼 떨어진, 곧게 걸어갈 수 있는 빈자리로
// · 광장(PLAZA)에서 BIRD_ROAM 안 (들판·바다·강물·호수·나무·바위·건물 터 밖) · 끝까지 갔으면 같은 길을 거슬러 돌아와 다시 처음부터 (끝없이 되풀이)
// 걸은 거리대로 자리가 정해지므로(시계) 모든 화면에서 같다 · 무리는 같은 길을 조금씩 비켜(FLOCK) 0.3초씩 어긋나게 걷는다
// 길은 이 파일을 처음 읽을 때 한 번만 짠다: 그때는 베어 낸 나무·깬 바위·지은 건물(BUILT_HOOK)이 아직 없어 모든 화면에서 같은 길이 나온다
// (건물 터·학생 집 터는 따로 피한다 · 나중에 나무가 베여도 길은 그대로라 상관없다)
// VILLAGE_MONSTERS 에 넣지 않은 까닭: 그 목록은 나무 자리(generateWorld)와 world.check 규칙(광장에서 24m 넘게)에 걸린다
const BIRD_ROAM = 55; // 광장 가운데에서 이만큼(m) 안을 돌아다닌다 (고양이 NPC 마을 범위 60m 와 비슷하게)
const BIRD_STEP = [5, 14]; // 한 번에 걷는 거리 (m)
const BIRD_STOPS = 140; // 무리마다 들르는 자리 수 (가는 길 · 돌아오는 길은 거슬러서)
const BIRD_CLEAR = 1.1; // 길이 이만큼(m) 안에서 막히지 않아야 한다 (짝이 FLOCK 만큼 비켜 걸어도 안 부딪히게)
const BIRD_FLOCK = [[0, 0], [0.7, 0.3], [-0.5, 0.6], [0.2, -0.7], [-0.7, -0.3]]; // 무리 안에서 비켜 걷는 자리 (짝은 둘째 자리)
const BIRD_HOME = [[0, 9], [0, -3], [-6, 3], [6, 3], [-4, 7], [4, 7], [-4, -1], [4, -1]]; // 무리마다 처음 자리 (광장 안)
// 빈자리인지는 1m 칸마다 한 번만 재서 기억한다 (길을 짜는 동안 같은 칸을 수없이 다시 보므로: 이렇게 안 하면 처음 읽을 때 2초 넘게 걸렸다)
// 칸 가운데만 재는 대신 BIRD_CLEAR 에 칸 반 대각선(0.71m)을 더해 넉넉히 본다
const birdCell = new Map();
// 강가(다리 위)는 칸으로 뭉뚱그리면 좁은 다리에서 비켜 걷는 짝이 강물에 빠지므로, 무리 모두(FLOCK)의 자리를 그때그때 정확히 잰다
const birdNearRiver = (x, z) => Math.abs(z - riverCenterZ(x)) < RIVER_HALF_WIDTH + 2.5 || lakeDist(x, z) < 2.5; // 호숫가도 (0.5m 사이에 물가를 스치지 않게)
const birdFree = (x, z) => {
  if (birdNearRiver(x, z)) return BIRD_FLOCK.every(([ox, oz]) => !isBlocked(x + ox, z + oz, 0.35));
  const cx = Math.round(x), cz = Math.round(z), key = cx * 4096 + cz;
  let ok = birdCell.get(key);
  if (ok === undefined) {
    const r = BIRD_CLEAR + 0.71;
    ok = Math.hypot(cx - PLAZA.x, cz - PLAZA.z) < BIRD_ROAM && !inField(cx, cz) && !isBlocked(cx, cz, r)
      && !PLOTS.some((p) => [p, p.hut].some((q) => q && Math.abs(cx - q.x) < q.w / 2 + r && Math.abs(cz - q.z) < q.d / 2 + r)) // 과수원·사육장 관리 건물도
      && !inLot(cx, cz, r); // 학생 집 짓는 구역도
    birdCell.set(key, ok);
  }
  return ok;
};
// 강가·호숫가를 지나는 길은 0.1m 마다 잰다 (0.5m 로 재면 다리 모서리를 비스듬히 지날 때 그 사이에서 짝이 강물을 밟았다)
const birdClear = (ax, az, bx, bz) => {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5) * 5; // 0.1m 마다 한 점: 강가는 다 재고, 그 밖은 다섯에 하나(0.5m)만
  for (let i = 1; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
    if ((i % 5 === 0 || birdNearRiver(x, z)) && !birdFree(x, z)) return false;
  }
  return true;
};
function birdRoute(g) {
  const rand = mulberry32(0xb1d5 + g * 7919);
  const [hx, hz] = BIRD_HOME[g % BIRD_HOME.length];
  const stops = [[PLAZA.x + hx, PLAZA.z + hz - 3]];
  let heading = rand() * Math.PI * 2;
  while (stops.length < BIRD_STOPS) {
    const [ax, az] = stops[stops.length - 1];
    let next = null;
    for (let t = 0; t < 40 && !next; t++) {
      heading += (rand() - 0.5) * (t < 10 ? 1.6 : 6.3); // 처음엔 가던 쪽 언저리, 막히면 아무 쪽이나
      const d = BIRD_STEP[0] + rand() * (BIRD_STEP[1] - BIRD_STEP[0]);
      const bx = ax + Math.sin(heading) * d, bz = az + Math.cos(heading) * d;
      if (birdFree(bx, bz) && birdClear(ax, az, bx, bz)) next = [bx, bz];
    }
    if (!next) { // 갇혔으면 온 길로 한 자리 되돌아간다 (되돌아가는 길은 이미 걸어 본 길)
      next = stops[Math.max(0, stops.length - 2)];
      heading += Math.PI;
    }
    stops.push(next);
  }
  const loop = [...stops, ...stops.slice(1, -1).reverse()]; // 끝까지 갔다가 같은 길로 돌아옴 → 마지막에서 처음으로 이어진다
  const acc = [0];
  for (let i = 0; i < loop.length; i++) { const [ax, az] = loop[i], [bx, bz] = loop[(i + 1) % loop.length]; acc.push(acc[i] + Math.hypot(bx - ax, bz - az)); }
  return { loop, acc };
}
// (길을 다 짠 뒤 birdCell 은 비운다: PLAZA_BIRDS 아래에서)
function birdWalkOn({ loop, acc }, d) {
  const L = acc[acc.length - 1];
  d = ((d % L) + L) % L;
  let lo = 0, hi = loop.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (acc[m] <= d) lo = m; else hi = m - 1; }
  const [ax, az] = loop[lo], [bx, bz] = loop[(lo + 1) % loop.length];
  const t = (d - acc[lo]) / Math.max(1e-6, acc[lo + 1] - acc[lo]);
  return { x: ax + (bx - ax) * t, z: az + (bz - az) * t };
}
// [종류, 마리 수] · 큰 무리(구구 4·짹짹이 5)는 징그러워 보여 많아야 두 마리씩만
export const PLAZA_BIRDS = [['gugu', 2], ['jjaek', 2], ['kkakkak', 1], ['gugu', 1], ['jjaek', 1], ['kkakkak', 1], ['gugu', 1], ['jjaek', 1]]
  .flatMap(([kind, n], g) => {
    const route = birdRoute(g);
    return BIRD_FLOCK.slice(0, n).map(([ox, oz], k) => {
      const roam = (d) => { const p = birdWalkOn(route, d); return { x: p.x + ox, z: p.z + oz }; };
      return { kind, lv: 1, ...roam(0), roam, phase: g * 9.1 + k * 0.3 };
    });
  });
birdCell.clear();

// ── 몬스터 늘리기 (2026-12-11): 들판 약 1.5배 · 깊은 숲 약 2배 ──
// 숲은 빈 곳이 모자라 약 1.8배까지만 들어간다. 마릿수의 근거: 보이는 거리(약 42m) 안 몬스터를 그리는 비용이 마을 광장(그리기 260번·삼각형 87만)을 넘지 않게.
// 한 마리 그리기 들판 약 5번·숲 약 4번이고, 보이는 거리 안이 들판 보통 29마리(많으면 40)·숲 13마리(많으면 20)였다. 먼 몬스터는 재워(main.js) 움직임 셈이 없다
// 나무·바위는 씨앗으로 정한 자리에 몬스터 자리를 피해 놓였다: 자리를 위 목록에 더하면 나무 자리·번호(쓰러진 나무 저장)가 바뀐다.
// 그래서 나무·바위를 다 놓은 지금, 빈 곳에 새 자리를 놓는다. 새 자리는 가장 가까운 원래 자리의 몬스터(종류·짝·반지름·레벨)를 따라 구역 분위기와 레벨대를 지킨다.
// 목록 뒤에 붙여 원래 몬스터 번호(f·s)는 그대로
// rMax: 새 자리 반지름 상한 (빽빽한 숲에서는 작게 돌아야 길이 막히지 않는 빈 곳이 생긴다)
function addSpots(spots, want, seed, { x0, x1, z0, z1, gap, ok, lvRange, rMax = Infinity }) {
  const rand = mulberry32(seed);
  const base = spots.slice();
  const out = [];
  for (let i = 0, got = 0; i < 40000 && got < want; i++) {
    const x = x0 + rand() * (x1 - x0), z = z0 + rand() * (z1 - z0);
    let near = null, nd = Infinity;
    for (const s of base) { const d = Math.hypot(x - s.x, z - s.z); if (d < nd) { nd = d; near = s; } }
    const r = Math.min(near.r, rMax);
    if (!ok(x, z, r, near) || ![...base, ...out].every((s) => Math.hypot(x - s.x, z - s.z) > gap + Math.max(0, r - 2))) continue;
    for (let a = 0; a < 16; a++) { // 도는 길(반지름 r)과 그 안쪽이 막히지 않게
      const px = x + Math.sin(a * Math.PI / 8) * r, pz = z + Math.cos(a * Math.PI / 8) * r;
      if (isBlocked(px, pz, 0.6) || isBlocked((x + px) / 2, (z + pz) / 2, 0.6)) { near = null; break; }
    }
    if (!near || isBlocked(x, z, 0.6)) continue;
    const [lo, hi] = lvRange(x, z);
    const mobs = near.mobs.slice(0, 2).map((m) => // 무리 자리(5~8마리)를 따라도 둘까지만 (무리는 forest.js·swamp.js 의 원래 자리에만)
       ({ kind: m.kind, lv: Math.min(hi, Math.max(lo, MONSTERS[m.kind].lv, m.lv)) }));
    out.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, r, mobs });
    got += mobs.length;
  }
  return out;
}
{
  const gate = PORTALS[1]; // 들판 남쪽 끝 포탈: 멀수록 높은 레벨 (world.check 의 거리 띠와 같다)
  const band = (d) => (d < 31 ? [1, 3] : d < 50 ? [3, 7] : d < 78 ? [7, 12] : d < 105 ? [12, 16] : [16, 19]);
  const fieldGates = [...PORTALS, ...DG_ENTRY_GATES, FIELD_DG_GATE].filter((p) => inField(p.x, p.z));
  const extra = addSpots(FIELD_MONSTERS, 48, 20261211, {
    x0: FIELD.x - FIELD.r - 8, x1: FIELD.x + FIELD.r + 8, z0: FIELD.z - FIELD.r - 8, z1: FIELD.z + FIELD.r + 8, gap: 10,
    ok: (x, z, r) => inField(x, z) && Math.hypot(x - FIELD.x, z - FIELD.z) < fieldEdge(x, z) - r - 3
      && !(Math.abs(x - FIELD.x) < 4 + r && z > FIELD.z - 2 && z < gate.z + 2) // 포탈 → 가운데 흙길
      && Math.hypot(x - FIELD_POND.x, z - FIELD_POND.z) > FIELD_POND.r + r + 3
      && Math.hypot(x - FIELD_BOSS.x, z - FIELD_BOSS.z) > FIELD_BOSS.r + r + 6
      && fieldGates.every((p) => Math.hypot(x - p.x, z - p.z) > r + 9),
    lvRange: (x, z) => band(Math.hypot(x - gate.x, z - gate.z)),
  });
  FIELD_MONSTERS.push(...extra);
  FIELD_MOBS.push(...mobsOf(extra));
}
{
  const gates = [FOREST_ENTRY, ...Object.values(FOREST_DG), ...DG_ENTRY_GATES.filter((g) => inForest(g.x, g.z))];
  const extra = addSpots(FOREST_MONSTERS, 99, 20261212, {
    x0: FOREST.x0, x1: FOREST.x1, z0: FOREST.z0, z1: FOREST.z1, gap: 8, rMax: 1.7, // 숲은 덤불이 빽빽해 원래 자리(13m 간격)가 빈 곳을 거의 채웠다: 간격 9m·원래 반지름이면 8마리밖에 못 넣었다
    ok: (x, z, r, near) => inForest(x, z) && forestZone(x, z) === forestZone(near.x, near.z) // 원래 자리와 같은 구역 (덤불 벽 너머 다른 구역 것을 따라가지 않게)
      && forestEdge(x, z) > r + 3 && forestPathDist(x, z) > FOREST_PATH_HALF + r + 1.5
      && Math.hypot(x - FOREST_ENTRY.x, z - FOREST_ENTRY.z) > 20 // 포탈 앞은 비운다
      && FOREST_BOSSES.every((b) => Math.hypot(x - b.x, z - b.z) > b.r + 12)
      && gates.every((g) => Math.hypot(x - g.x, z - g.z) > (g.r ?? 0) + 10)
      && FOREST_SPRINGS.every((sp) => Math.hypot(x - sp.x, z - sp.z) > sp.r + 4)
      && FOREST_WALLS.every((W) => Math.abs(forestDepth(x, z) - W.r) > r + 6),
    lvRange: (x, z) => FOREST_ZONES[forestZone(x, z)].lv,
  });
  FOREST_MONSTERS.push(...extra); // forest.js 의 목록에 더한다: 숲 몬스터를 쓰는 곳(main.js)은 world.js 도 불러 그 뒤에 쓴다
  FOREST_MOBS.push(...mobsOf(extra));
}
// 안개 늪도 (2027-01-02): 숲과 레벨대를 나누어 Lv30~40 을 늪 혼자 맡게 되어 숲만큼 늘린다. 물길·다리·연잎 못·둥지 둘레는 비켜 간다
{
  const extra = addSpots(SWAMP_MONSTERS, 58, 20270102, {
    x0: SWAMP.x0, x1: SWAMP.x1, z0: SWAMP.z0, z1: SWAMP.z1, gap: 8, rMax: 1.7,
    ok: (x, z, r, near) => inSwamp(x, z) && swampZone(x, z) === swampZone(near.x, near.z)
      && swampEdge(x, z) > r + 3 && swampPathDist(x, z) > SWAMP_PATH_HALF + r + 1.5 && swampDepth(x, z) > 20
      && !nearSwampBoss(x, z, 12) && Math.hypot(x - SWAMP_DG.x, z - SWAMP_DG.z) > SWAMP_DG.r + 10
      && SWAMP_RINGS.every((R) => Math.abs(swampDepth(x, z) - R.r) > R.half + r + 4),
    lvRange: (x, z) => SWAMP_ZONES[swampZone(x, z)].lv,
  });
  SWAMP_MONSTERS.push(...extra);
  SWAMP_MOBS.push(...mobsOf(extra));
}

// ── 사막 포탈 (shared/desert.js) ── 사막 서쪽 끝 입구 → 마을. 들판 남동쪽에 있던 '사막' 포탈은 없앴다 (gone, 사냥터 포탈에서 고른다)
// 들판 나무·몬스터·과일나무를 다 놓은 뒤에 붙인다: PORTALS 를 피해 자리를 뽑으므로 먼저 넣으면 저장된 나무 번호가 바뀐다 (자리가 비었는지는 desert.check.js 가 본다)
// lock 'desert': 엄마곰의 굴·왕악어의 연꽃 늪 매우 어려움을 둘 다 깬 학생만 (shared/dungeon.js desertOpen, 서버가 막음)
{
  const at = { x: 37.8, z: 282.9 }, k = PORTALS.length;
  PORTALS.push(
    { name: '사막', ...at, rot: Math.atan2(FIELD.x - at.x, FIELD.z - at.z), to: k + 1, lock: 'desert', gone: true },
    { name: '마을', x: DESERT_ENTRY.x, z: DESERT_ENTRY.z, rot: Math.PI / 2, to: k, home: true },
  );
  for (const c of portalPillars(PORTALS[k + 1])) addDesertCollider(c);
}
// ── 설산 포탈 (shared/mountain.js) ── 설산 남쪽 끝 입구 → 마을. 들어갈 때는 마을 사냥터 포탈에서 고른다 (HUNT_AREAS 'mount', 짝 포탈 없음)
// 모래시계 굴·모래 피라미드 매우 어려움을 둘 다 깬 학생만 (shared/dungeon.js mountOpen, 서버가 막음)
{
  const gate = { name: '마을', x: MOUNT_ENTRY.x, z: MOUNT_ENTRY.z, rot: Math.PI, to: 0, home: true, mount: true }; // 산 쪽(북쪽)을 바라봄
  PORTALS.push(gate);
  for (const c of portalPillars(gate)) addMountCollider(c);
}
