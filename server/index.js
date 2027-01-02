// 마을 게임 서버 (Colyseus 0.16)
// - 학생 화면이 보낸 위치를 검사만 하고 모두에게 전달한다.
// - 위치는 메모리에만 두고 데이터베이스에 저장하지 않는다.
import { WINGS, WING_KEYS } from '../shared/museum.js';
import http from 'node:http';
import { Server, Room, ServerError } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { schema, MapSchema, ArraySchema, StateView, Encoder } from '@colyseus/schema';
import {
  ANIM, ANIM_MAX, TOOLS, ARROW, BOLTS, AMMO_OLD, TOOL_DURABILITY, STONE_UP, COLORS, RUN_SPEED, SPAWN, isBlocked, toCm, fromCm, mergeLook, BALLOON, balloonPath, balloonAt, rollGift, rollGiftTier, giftTier, giftId,
  WORLD, WOODS, OLD_WOOD, STONES, FRUITS, WILD_FRUITS, FOREST_FRUIT, fruitOf, FRUIT_MAX, FRUIT_REGROW, BAG_MAX, PICK_REACH, SHAKE_DROP, SHAKE_MAX, SHAKE_RESET, shakeWood, GRAB_REACH, DROP_LIFE, WOOD_STOCK, WOOD_REGROW, TREE_REGROW, CHOP_REACH, rollWood, LIFE_SPOTS, DIG_HOLE, ROCK_HP, ROCK_REGROW, FLOWER_REGROW, rockStone, ROCKS_GONE, MINE_REACH, TREES_DOWN, STUMPS_GONE, STUMP_R, groundKind, zoneAt,
  FOSSIL_SPOTS, pickFossil, FRUIT_HEAL, RELICS, RELIC_SPOTS, DESERT_RELICS, ICE_FINDS, ICE_SPOTS, FLOWER_ITEMS, flowerSpotItem, MUSHROOMS, FISH_ALL, BUGS_ALL, PICK_FLOWER_REACH, PLANT, plantKind, plantItem, inOrchard, snapGrid, breedSeed, BREED, WATER_REACH, HALF, FIELD, inField,
  PORTALS, PORTAL, portalArrive, portalDest, HUNT_AREAS, DG_ENTRY_GATES, RARITY, waterNear, waterAt, nearWater, angleToByte, BOB_AHEAD, byteToAngle, fishForShadow, sizeOfShadow, FISH_APPROACH, NIBBLE_GAP, BITE_AFTER, REEL_SLACK, XP, gatherXp, MONSTERS, killXp, shareXp, shareBonus, levelOf, xpAt, afterDeath, JOBS, JOB2, JOB2_LEVEL, SKILLS, canWield, upList, hadZap, STONE_WOOD_ODDS, WOOD_ODDS, SHINY_ODDS, ORE_ODDS,
  ELEMENTS, TELEPORT, canTeleport, PLAYER_STATUS,
  MQ_VER, mqMigrate, mainTalked, mainHunt, huntGot, huntText, varietyGot, varietySum, jobActive, job2Active, job2Final, doneList, LV40_QUESTS, JOB2_QUESTS, questList, MAIN_QUEST, TUT_VER, tutMigrate,
  DOG_NAME, DOG_COATS, DOG_ON, dogCoat, dogOn, HAWK_NAME, HAWK_COATS, knowsSkill, FREEZE_MAX, AURA_OFF, hasAuraSwitch,
  huntXp,
} from '../shared/world.js';
// 11-30 꽃 키우기 전 꺾은 꽃 이름 → 지금 이름 (보라 장미는 없어서 보라 튤립)
const OLD_FLOWER = { flower_pink: 'flower_rose_pink', flower_yellow: 'flower_rose_yellow', flower_white: 'flower_rose_white', flower_purple: 'flower_tulip_purple', ...OLD_WOOD }; // 예전 꽃 id · 예전 나무 종류별 원목·고목 id (shared/world.js OLD_WOOD)
const ELEM_COUNT = Object.keys(ELEMENTS).length; // monHit 의 공격 속성 번호 범위
import { DESERT, DESERT_PATH_HALF, DESERT_BOSSES, OASES, inDesert, desertPathDist } from '../shared/desert.js';
import { MOUNT, MOUNT_PATH_HALF, MOUNT_BOSSES, RESTS, inMount, mountPathDist } from '../shared/mountain.js';
import { setupBugs } from './bugs.js';
import { setupCats } from './cats.js';
import { DAY_LEN, PHASES, PHASE_AT, WEATHER_BY_ID, pickWeather, weatherLast } from '../shared/weather.js';
import { setupBuild, readVillage } from './build.js';
import { addNote, dropNote } from '../shared/board.js';
import { setupHome } from './home.js';
import { decorSolid, DECOR, DECOR_SPOTS, spotOpen } from '../shared/decor.js'; // 마을 꾸밈도 막힌 곳 (처음 자리·끼임 탈출)
import { setupDaily } from './daily.js';
import { setupMercs } from './mercs.js';
import { setupMercTeam } from './mercteam.js';
import { setupTales } from './tales.js';
import { cleanTales } from '../shared/tales.js';
import { cleanMerc } from '../shared/mercs.js';
import { setupOasis, cleanOasis, cleanRests } from './oasis.js';
import { cleanDaily } from '../shared/daily.js';
import { cleanStore } from '../shared/store.js';
import { feastXp } from '../shared/donate.js';
import { setupShop, hasTool, TUT_MAX, MQ_MAX, questKill, questHit, questSlots, questStrike, questRun, questMana, questDie, questClearAll, learnAll, skillList, takeAllQuests } from './shop.js';
import { setupParty } from './party.js';
import { setupTrade } from './trade.js';
import { setupJobChange } from './jobchange.js';
import { setupJob2, job2Next, job2Complete, job2Clear, giveJob2Tool, job2Kill, job2Cheer, job2Sung, job2Hurt, job2Died, job2Hit, job2Mana, job2Step } from './job2.js';
import { setupRace } from './race.js';
import { setupDuel } from './duel.js';
import { setupBurger } from './burger.js';
import { setupActivity } from './activity.js';
import { setupCafe } from './cafe.js';
import { setupGacha } from './gacha.js';
import { setupSnow, Snowman, Snowball } from './snow.js';
import { setupDungeon } from './dungeon.js';
import { inDungeon, dgMobOf, dgSlot, forestOpen, swampOpen, desertOpen, desertNeeds, DESERT_READY, dgClearBit, DC_MAX, DG_DIFFS, dgArrive, DUNGEONS } from '../shared/dungeon.js';
import { FOREST_DEEP, FOREST_POND } from '../shared/forest.js';
import { SWAMP_NEST, SWAMP_POND, SWAMP_TOAD } from '../shared/swamp.js';
import { RAID_ID } from '../shared/raid.js';
import { setupRaid } from './raid.js';
import { setupRush } from './rush.js';
import { inRush, rushDay, rushRank } from '../shared/rush.js';
// 선생님 화면의 몬스터 러시 순위: 그 반의 저장된 기록으로 [[이름, 최고 라운드, 용병과 함께면 1]…] (방금 세운 기록은 저장된 뒤에 보인다)
function rushRankOfCode(code) {
  const names = new Map((classes.publicRoster(code)?.students ?? []).map((s) => [s.id, s.name]));
  return rushRank(classes.allSaves(code).map(([id, sv]) => ({ name: names.get(Number(id)) ?? names.get(id) ?? String(id).replace(/^n:/, ''), best: sv?.st?.rushBest ?? 0, at: sv?.st?.rushAt ?? 0, cat: sv?.st?.rushCat ? 1 : 0 }))).map((a) => [a.name, a.best, a.cat]);
}
// 선생님 화면의 지하 던전 순위표: [[이름, 가장 깊이 간 층]…] 10위까지
function abyssRankOfCode(code) {
  const names = new Map((classes.publicRoster(code)?.students ?? []).map((s) => [s.id, s.name]));
  return abyssRank(classes.allSaves(code).map(([id, sv]) => ({ name: names.get(Number(id)) ?? names.get(id) ?? String(id).replace(/^n:/, ''), best: sv?.st?.abyssBest ?? 0, at: sv?.st?.abyssAt ?? 0 }))).map((a) => [a.name, a.best]);
}
import { dailyDay } from '../shared/daily.js';
import { setupAbyss } from './abyss.js';
import { inAbyss, abyssDay, abyssRank } from '../shared/abyss.js';
import { setupMail } from './mail.js';
import { cleanMail } from '../shared/mail.js';
import { inArena, duelSlot } from '../shared/duel.js';
import { inRace } from '../shared/race.js';
import { PARTY_SHARE } from '../shared/party.js';
import { MONEY_MAX, SHOP_REACH, ownList, ownText, bagRoom, BAG_INF, POTION_BY_ID, POTION_CD, setBagFree } from '../shared/shop.js';
import { setupHealer } from './healer.js';
import { setupTaunt } from './taunt.js';
import { rollLoot, LOOT, LOOT_OF, bossExtraLoot, dgBoxId, dgBoxDiff, dgBoxKind, rollDgBox } from '../shared/loot.js';
import { BUILDINGS, ALWAYS_OPEN, WOOD_LEVELS, onNewBridge, standing, inBuilt, CRAFTED, buildLevel, signOf } from '../shared/ages.js';
import * as classes from './classes.js';
import { ORCHARD_COUNTER } from '../shared/house.js';
import { warpTo } from './warp.js';
import { visitDoor, houseSolid, homeZone, inRooms, mapKey, HOUSE_ITEMS, HALL_OUT, roomAt, SALON_LOT, salonChairNear, HALL_LOT, hallSeatNear } from '../shared/house.js';
import { clothList, CLOTH_KEYS, origList } from '../shared/clothes.js';
import { armorList, wornList } from '../shared/armor.js';
import { enhOf, enhText } from '../shared/forge.js';
import { magicOf, magicText, runeOfKill, runeOfDungeon, runeOfLife, RUNES } from '../shared/magic.js';
import { titleOk, grantTitle, TITLES, stBump } from '../shared/title.js';
import { verifyGoogle, FIREBASE_PROJECT } from './google-auth.js';

const PORT = Number(process.env.GAME_PORT || 2567);
// 한 번(0.1초)에 모든 학생에게 보낼 것을 함께 담는 자리 (바이트). 기본값 8KB 는 여럿이 몰려 들어오면 넘쳤고, 넘친 뒤쪽은 잘린 채 다시 보내지 않아
// 먼저 온 학생에게 나중에 온 친구가 계속 안 보였다 (2026-12-27: 26명이 잇달아 들어오면 첫 학생은 자기만 보임).
// 라이브러리(@colyseus/schema 3.0.76)는 넘쳐도 스스로 늘리지 못하니 넉넉히 잡는다 (server/view.check.js).
// 잰 값: 40명이 몰려 들어오면 98KB · 가방이 가득한 40명이 한꺼번에 움직이면 3.3MB. 방마다 둘씩 쓰지만 실제로 쓴 만큼만 메모리를 차지한다
Encoder.BUFFER_SIZE = 8 * 1024 * 1024;
const MAX_CLIENTS = Number(process.env.MAX_CLIENTS || 40);
// 몬스터 피해 나누기 (monHit·monHurt): 한 번에 믿어 주는 가장 큰 피해 · 이만큼(ms) 안 맞으면 기여도를 잊음 (몬스터 체력도 10초면 다시 참) · 같은 몬스터 두 번 나누기 막는 시간
// 그래픽 장치 긴 이름에서 알맹이만: 'ANGLE (Samsung …, ANGLE ((Samsung Xclipse 540) on Vulkan 1.3.279), OpenGL ES 3.2)' → 'Samsung Xclipse 540'
const devShort = (name) => name.replace(/ANGLE|Samsung Electronics Co\. Ltd\.|OpenGL ES [\d.]+|Direct3D\d+.*|D3D11|0x\w+|on Vulkan [\d.]+|\(R\)|\(TM\)/g, '')
  .replace(/[(),\s]+/g, ' ').replace(/\b(\w+) (?=\1\b)/g, '').trim().slice(0, 40) || '기기 모름';
const MON_HIT_MAX = 30000; // 가장 센 기술(파쇄참)이 치명타로 4배 약점을 찌르면 약 17000. 모자라면 친구 화면의 보스 체력이 덜 깎인다
const MON_HURT_MAX = 2000; // 몬스터에게 한 번에 받은 피해
const RAID_HIT_MAX = 2000; // 레이드 보스는 한 번에 이만큼까지 (1초 한도는 shared/raid.js RAID_DPS_MAX)
// 패시브 퀘스트: 몬스터 공격 피하기는 이만큼(ms) 안에 한 번만 · 쓴 마나는 이만큼(ms) 안에 한 번, 한 번에 이만큼까지만 (화면은 1초마다 모아 보낸다)
const DODGE_GAP = 250;
const MP_USE_GAP = 700;
const MP_USE_MAX = 120;
const SAY_REPEAT = 5; // 다른 사람이 끼지 않고 혼자 이만큼 잇달아 말하면
const SAY_MUTE = 60 * 1000; // 이 동안 채팅 금지
const AUTO_SAY = new Set(['아야!', '그만 때려! 😠']); // 맞을 때 화면이 저절로 외치는 말 (client/src/main.js OUCH_LINE·ANGRY_LINE): 세지도 막지도 않는다
const PVP_MAX = 10; // 친구를 PVP_WINDOW 안에 이만큼 때리면 PVP_CUFF 동안 수갑 (꼼짝 못 함)
const PVP_WINDOW = 10 * 60 * 1000;
const PVP_CUFF = 60 * 1000;
const MON_FORGET = 12000;
const BOSS_FORGET = 90000; // 보스(id 가 b 로 시작)는 싸움이 길고 체력이 서서히 차므로 오래 기억
const BOSS_SPILL_GAP = 10000; // 보스 졸개 소환 사이 최소 간격 (ms)
const forgetOf = (id) => (id[0] === 'b' || dgMobOf(id)?.mob.boss ? BOSS_FORGET : MON_FORGET); // 필드보스·던전 보스(애기곰)는 기여도를 오래 기억
const MON_KILL_DUP = 3000;
// 몬스터 맡기기 (monNear·monOwn·monSync): 이만큼(m) 안의 몬스터만 맡음 · 맡은 학생보다 이만큼(m) 더 가까워야 넘김 · 이만큼(ms) 소식이 없으면 풀어 줌
const MON_CLAIM = 30;
const MON_SWITCH = 4;
const MON_STALE = 3000;
// 몬스터 id: 짧은 글자만 (화면이 정함: 광장 p0~, 들판 f0~)
const monId = (v) => (typeof v === 'string' && /^[a-z][0-9]{1,4}$/.test(v) ? v : null);
// 보이는 친구만 보내기: 학생마다 자기 화면에 보이는 거리(화면이 'reach' 로 알려 줌, m) 안에 있는 친구의 자리만 보낸다.
// 들어올 때는 보이는 거리 + VIEW_IN, 나갈 때는 + VIEW_OUT 으로 두어 경계에서 친구가 깜빡이며 생겼다 없어졌다 하지 않게 한다
const VIEW_DEFAULT = 75; // 화면이 아직 알려 주지 않았을 때 (보통 화면·보통 거리에서 약 60~70m)
const VIEW_MIN = 30;
const VIEW_MAX = 130; // 가장 멀리 당긴 넓은 화면이 약 115m
const VIEW_IN = 5;
const VIEW_OUT = 15;
// 곤충은 이만큼(m) 안의 것만 보낸다: 220마리가 0.1초마다 움직여 혼자 들어와도 15KB/초를 받았다. 화면은 30m 밖 곤충을 안 그린다 (client/src/village.js BUG_FAR)
const BUG_VIEW = 40;
const VIEW_EVERY = 250; // 이만큼(ms)마다 누가 보이는지 다시 따진다
const RECONNECT_SECONDS = 60;
// 화면을 닫거나 다른 곳으로 갈 때 '나가요(bye)'를 보낸 경우: 새로고침해서 돌아올 만큼만 기다린다
const BYE_SECONDS = 8;
// 연결 확인: 이만큼(ms)마다 확인을 보내고, 이만큼 연달아 답이 없으면 끊는다. 기본값(3초 × 2번)은 교실 와이파이가 6초만 멈춰도
// 끊겨서, 다시 붙는 동안 화면이 마을을 다시 받느라 또 멈췄다. 20초까지는 끊지 않고 기다린다 (그동안 캐릭터는 그 자리에 서 있다)
const PING_MS = 5000;
const PING_RETRIES = 4;
// 테스트 서버에서는 외형을 마음대로 바꿀 수 있다 (실제 수업 서버는 NODE_ENV=production 또는 FREE_LOOK=0 으로 끔)
const FREE_LOOK = process.env.FREE_LOOK ? process.env.FREE_LOOK === '1' : process.env.NODE_ENV !== 'production';
// 테스트 서버의 바로 전직 명령 → 직업 (/archor 는 자주 내는 오타, /mage 도 받는다)
const JOB_CMD = { '/warrior': 'warrior', '/archer': 'archer', '/archor': 'archer', '/wizard': 'mage', '/mage': 'mage', '/thief': 'thief', '/healer': 'healer' };
// 학급 코드 없이 이름만으로 들어오기(체험): 테스트 서버에서만 (가짜 학생 시험·관찰 도구도 이렇게 들어온다). 체험은 저장하지 않는다
const GUEST = process.env.GUEST ? process.env.GUEST === '1' : FREE_LOOK;
// 시험판(체험 마을)에서는 광장 옆 화석 자리를 늘 같은 곳에 두고, 파낸 뒤 3초면 다시 생긴다 (화석 캐기를 되풀이해 시험하려고)
const TEST_FOSSIL = GUEST ? { x: -10.74, z: 8.92, respawn: 3 } : null;
// 선생님은 Google 계정으로 로그인한다. 학급 비밀번호 로그인은 테스트 서버에서만 (내 컴퓨터 시험 때 매번 Google 로그인하지 않게)
const TEACHER_PASSWORD = process.env.TEACHER_PASSWORD ? process.env.TEACHER_PASSWORD === '1' : FREE_LOOK;
// 학급을 만들 수 있는 선생님 메일 (쉼표로 여럿, 비워 두면 Google 계정이 있는 누구나)
const TEACHER_EMAILS = (process.env.TEACHER_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
const SAVE_EVERY = 10000; // 들어와 있는 학생을 이만큼(ms)마다 저장

// ── 주고받는 상태 정의 ──
// 내구도 기록 { 도구: 남은 수 } 다시 검사 (아는 도구만, 0 ~ 그 도구의 가장 큰 내구도)
// 스킬 키 칸 다시 검사: 여덟 칸, 칸마다 액티브 스킬 id 또는 null
// 학생 자리 who.ks: 배열 = 고른 칸 · undefined = 아직 안 고름 (저장에는 0) · null = 예전 저장이라 모름 (저장에 ks 가 없음, 화면이 브라우저 기록을 옮겨 온다)
function cleanSlots(v) {
  return Array.from({ length: 8 }, (_, i) => (typeof v?.[i] === 'string' && SKILLS[v[i]]?.type === 'active' ? v[i] : null));
}
// 장비 창 칸 다시 검사: 무기 칸 q · 생활 도구 칸 l, 칸마다 장비 번호(TOOLS) 또는 null (어느 장비를 넣을 수 있는지는 화면이 다시 본다)
// 소모품 칸 u (숫자 키 1~4): 칸마다 가방 칸 열쇠 ('pot:물약'·'f:과일'·'mush:연근') 또는 null (먹을 수 있는 것인지는 화면이 다시 본다)
function cleanToolSlots(v) {
  const list = (a) => (Array.isArray(a) ? a.slice(0, 8).map((t) => (Number.isInteger(t) && t > 0 && t < TOOLS.length ? t : null)) : []);
  const use = (a) => (Array.isArray(a) ? a.slice(0, 4).map((k) => (typeof k === 'string' && /^(pot|f|mush):[\w-]{1,30}$/.test(k) ? k : null)) : []);
  return { q: list(v?.q), l: list(v?.l), u: use(v?.u) };
}
function cleanDura(v) {
  const out = {};
  if (!v || typeof v !== 'object') return out;
  for (const [k, n] of Object.entries(v)) {
    if (!Object.hasOwn(TOOL_DURABILITY, k)) continue;
    const max = Math.max(TOOL_DURABILITY[k], STONE_UP[k]?.dura ?? 0);
    if (Number.isInteger(n) && n >= 0 && n <= max) out[k] = n;
  }
  return out;
}

const Player = schema({
  x: 'int32', // cm (int16 ±327m 를 넘는 땅이 생겨 넓힘)
  z: 'int32', // cm (int16 ±327m 를 넘는 땅이 생겨 넓힘)
  r: 'uint8', // 바라보는 방향 0~255
  a: 'uint8', // 동작 번호
  t: 'uint8', // 든 도구 번호 (TOOLS)
  q: 'uint16', // 화살통에 든 화살 개수 (다른 학생 화면의 화살통에 보이게)
  ar: 'uint16', // 내 화살 수 (캐릭터에 저장: 화면이 'ammo' 로 알려 준다) · AMMO_OLD = 예전 저장이라 아직 모름 (화면이 브라우저에 남은 수를 한 번 옮겨 온다)
  bo: 'uint16', // 내 석궁 볼트 수 (ar 과 같게)
  name: 'string',
  color: 'uint8',
  look: 'string', // 꾸민 외형(JSON), 비어 있으면 색 번호로 정한 기본 모습
  bag: { map: 'uint8' }, // 가방: 과일 이름(FRUITS)·물고기 id(FISH) → 개수. 나중에 상점에 판다
  dex: { map: 'uint16' }, // 도감: 잡아 본 물고기 id → 지금까지 잡은 마릿수
  xp: 'uint32', // 지금까지 모은 경험치 (레벨은 levelOf 로 계산)
  job: 'string', // 직업 (JOBS 열쇠, 비어 있으면 모험가). 스텟은 레벨·직업으로 계산
  c: 'uint32', // 가진 돈(원). 상점 계산대에서 물건을 팔아 번다 (server/shop.js)
  cl: 'string', // 옷가게에서 산 옷 id 를 쉼표로 (shared/clothes.js). 집 옷장에서 갈아입는다
  co: 'string', // 원래 옷 (옷을 사서 입을 때 그 자리에 입고 있던 모습, JSON. shared/clothes.js origList). 집 옷장에서 다시 입는다
  own: 'string', // 가진 도구 이름을 쉼표로 ('axe,net'). 처음에는 아무것도 없고 상점에서 사거나 작업대에서 만든다
  up: 'string', // 돌로 바꾼 도구·무기 종류를 쉼표로 ('axe,woodSword'). 손에 든 모양이 돌이 되고 더 좋아진다 (shared/world.js STONE_UP)
  sk: 'string', // 배운 스킬 id 를 쉼표로 ('strike'). 스킬 퀘스트를 깨면 배운다 (server/shop.js). 직업 강타처럼 퀘스트가 없는 직업 스킬은 여기 적지 않고 저절로 (shared/world.js knowsSkill)
  ao: 'string', // 가진 방어구 id 를 쉼표로 (shared/armor.js). 작업대에서 만든다
  aw: 'string', // 입은 방어구 id 를 쉼표로 (머리·몸·신발에 하나씩). 몬스터에게 받는 피해·최대 체력 등에 더한다
  st: { map: 'uint32' }, // 놀이·마을 기록 (칭호 조건: shared/title.js stOf 의 열쇠)
  tt: 'string', // 받은 기간제 칭호와 끝나는 때 'id:초,…' (shared/title.js grantTitle)
  ti: 'string', // 단 칭호 id (shared/title.js TITLES, 비어 있으면 없음). 머리 위 이름 위에 뜬다
  en: 'string', // 제련소에서 강화한 무기·방어구 'id:수치' 를 쉼표로 (shared/forge.js enhOf)
  mg: 'string', // 마법탑에서 부여한 무기 속성·방어구 내성 'id:속성' · 'id:속성:내성%' 를 쉼표로 (shared/magic.js magicOf)
  bl: 'uint8', // 인벤토리 가방 Lv (0 = 처음 가방). 작업장에서 다음 Lv 가방을 만들면 오르고 가방 칸이 는다 (shared/shop.js bagSlots)
  qk: 'uint8', // 강타 스킬 퀘스트: 나무 몽둥이로 몬스터를 맞힌 수 (SKILL_QUESTS), 배운 뒤에는 단계 (STRIKE_QK)
  dog: 'string', // 사냥개 이름 (사냥꾼만)
  dg: 'uint8', // 사냥개 패시브: 털색+1 (0 = 아직 안 고름) · DOG_ON 비트면 켬 (shared/world.js dogCoat·dogOn) · 사제·음유시인은 AURA_OFF 비트면 오라 끔 (auraOn)
  hw: 'string', // 사냥매 이름 (사냥꾼만)
  hk: 'uint8', // 사냥매 패시브: 깃털 색+1 (0 = 아직 안 고름) · DOG_ON 비트면 켬 (dg 와 같은 꼴)
  j2: 'string', // 2차 직업 (shared/world.js JOB2 열쇠, 비어 있으면 아직). 2차 전직 퀘스트 마지막 단계에 무기를 만들면 정해지고, 바꾸려면 마을회관에서 돈을 낸다 (server/job2.js · jobchange.js)
  jq: 'string', // 2차 전직 퀘스트: 진행 중인 갈래 (JOB2 열쇠, 비어 있으면 안 고름). 포기하면 비운다
  js: 'uint8', // 2차 전직 퀘스트: 진행 중인 단계 (1~3, 0 = 안 고름) · 전직한 뒤에는 Lv 35 · Lv 40 스킬 퀘스트의 단계 (0 = 1단계)
  jn: 'uint16', // 2차 전직 퀘스트 · Lv 35 · Lv 40 스킬 퀘스트: 지금 단계에 쌓은 양
  qd: 'string', // 끝낸 Lv 40 스킬 퀘스트 id 를 쉼표로 (shared/world.js LV40_QUESTS · doneList). 직업을 바꿔도 남는다
  jv: 'string', // 2차 전직 퀘스트 '종류마다 몇 마리씩'(사냥꾼 1단계): 종류마다 잡은 수 '몬스터:수' 를 쉼표로 (shared/world.js varietyGot)
  dc: 'uint32', // 던전 클리어 기록: 던전마다 깬 난이도 비트 (shared/dungeon.js dgClearBit). 애기곰의 숲길 매우 어려움을 깨면 깊은 숲이 열린다
  aq: 'uint8', // Lv 20 직업 액티브 스킬 퀘스트: 1단계에 쓰러뜨린 수 (shared/world.js ACTIVE_QUEST, 다 차면 2단계 필드보스)
  pk: 'uint16', // 직업 패시브 스킬 퀘스트: 지금 퀘스트에 쌓은 양 (PASSIVE_QUESTS, 전직한 뒤 Lv 15·25 패시브를 차례대로, 하나를 배우면 0부터)
  tut: 'uint8', // 튜토리얼에서 다 한 단계 수 (client/src/shop.js TUT)
  mq: 'uint8', // 메인 퀘스트에서 다 한 단계 수 (shared/world.js MAIN_QUEST, client/src/shop.js MAIN)
  tq: 'string', // 훈련소에서 받은 직업·스킬 퀘스트 id 를 쉼표로 (shared/world.js trainQuests). 받아야 쌓인다
  mk: 'string', // 메인 퀘스트 사냥 단계에서 잡은 수 '몬스터:수' 를 쉼표로 (shared/world.js huntGot). 단계가 넘어가면 비운다
  mt: 'uint8', // 메인 퀘스트로 고양이와 나눈 이야기 수: 부탁 받기 · 알리기 (shared/world.js mainTalk)
  fps: 'uint8', // 선생님 관찰용 (tools/observe.js): 화면이 10초마다 알려 주는 평균 FPS · 가장 느린 0.5초의 FPS · 가장 긴 장면(×10ms) · 화질
  fpsLow: 'uint8',
  hitch: 'uint8',
  gq: 'uint8',
  pl: 'string', // 가장 긴 '긴 장면': 길이|막은 시간|코드 두 개 (어디서 불렸나:함수@파일:위치:ms)
  pa: 'string', // 평소 장면 평균 (0.1ms 단위, 쉼표로): 계산·그리기·그리기 뒤·장면 밖
  pd: 'string', // 가장 긴 장면의 진단값 (숫자를 쉼표로): 계산·그리기·그리기 뒤·장면 밖 ms, 새 셰이더·텍스처·도형 수, 그리기 횟수, 들판, 메모리 MB
  sb: 'uint8', // 굴리고 있는 눈덩이 지름 cm (0 = 없음, server/snow.js)
  cuff: 'boolean', // 수갑 (친구를 너무 많이 때린 벌): 찬 동안은 움직이지 못한다
  cf: 'string', // 카페에서 시켜 아직 다 먹지 않은 메뉴 id (shared/cafe.js · 비어 있으면 없음): 앉은 테이블 위에 잔·접시가 보인다 (저장하지 않음)
  cb: 'boolean', // 카페 자리에서 책을 펼쳐 읽는 중 (server/cafe.js)
  s: 'uint16', // 이 자리를 보낸 때 (보낸 쪽 시계, 10ms 단위로 1~65535 를 돈다. 0 = 모름): 받는 쪽이 자리 사이 간격을 고르게 잡는 데 쓴다
}, 'Player');

// 땅에 떨어진 과일 (누구나 주울 수 있음)
// 하늘의 선물 풍선: 지나가는 길(시작·끝, cm)과 지나온 정도 u (0~10000). 새총으로 맞히면 팡 터지고 선물 상자가 떨어진다
const Balloon = schema({
  x0: 'int32', z0: 'int32', x1: 'int32', z1: 'int32',
  u: 'uint16',
  g: 'uint8', // 매단 선물 상자 등급 (GIFT_TIERS: 0 분홍 · 1 파랑 · 2 보라 · 3 황금)
}, 'Balloon');

const Drop = schema({
  x: 'int32', // cm (int16 ±327m 를 넘는 땅이 생겨 넓힘)
  z: 'int32', // cm (int16 ±327m 를 넘는 땅이 생겨 넓힘)
  f: 'string', // 과일 이름 (FRUITS) 또는 목재 id (WOODS)
  k: 'int8', // 떨어진 과일나무 번호 (떨어지는 연출용)
  t: 'int16', // 목재: 찍은 나무 번호 + 1 (광장 체험용 나무는 음수, 0 이면 없음 · 떨어지는 연출용)
  n: 'uint16', // 몇 개짜리인지 (가방에서 여러 개를 한꺼번에 버린 것. 0 이면 1개)
  o: 'string', // 주울 수 있는 학생들 (세션 번호를 쉼표로). 비어 있으면 누구나 · 몬스터 부산물은 그 몬스터를 때린 학생들만
}, 'Drop');

// 마을의 곤충 (누구나 잠자리채로 잡을 수 있음, 움직임은 서버가 정함: server/bugs.js)
const Bug = schema({
  s: 'string', // 곤충 종류 (BUGS id)
  x: 'int32', // cm (int16 ±327m 를 넘는 땅이 생겨 넓힘)
  z: 'int32', // cm (int16 ±327m 를 넘는 땅이 생겨 넓힘)
  y: 'uint16', // 높이 cm
  r: 'uint8', // 바라보는 방향 0~255
  f: 'uint8', // 1 이면 날거나 뛰는 중 (날개짓·다리 동작)
}, 'Bug');

// 삽으로 판 구덩이 (누구나 덮을 수 있음)
const Hole = schema({
  x: 'int32', // cm (int16 ±327m 를 넘는 땅이 생겨 넓힘)
  z: 'int32', // cm (int16 ±327m 를 넘는 땅이 생겨 넓힘)
  k: 'string', // 'grass' 풀밭(흙) · 'sand' 모래
}, 'Hole');

// 화석 자리: 땅에 금(✱)이 그려진 곳. 여기를 파면 화석이 나온다
const FossilSpot = schema({
  x: 'int32', // cm (int16 ±327m 를 넘는 땅이 생겨 넓힘)
  z: 'int32', // cm (int16 ±327m 를 넘는 땅이 생겨 넓힘)
}, 'FossilSpot');

// 구덩이에 심은 과일·꽃 (새싹 → 자라는 중 → 다 자람)
const Plant = schema({
  x: 'int32', // cm (int16 ±327m 를 넘는 땅이 생겨 넓힘)
  z: 'int32', // cm (int16 ±327m 를 넘는 땅이 생겨 넓힘)
  f: 'string', // 심은 것: 과일 이름(FRUITS) 또는 꽃씨 id(SEEDS)
  g: 'uint8', // 자란 단계 0 새싹 · 1 자라는 중 · 2 다 자람
  w: 'uint8', // 꽃: 오늘 물을 줬으면 1 (물을 주고 PLANT.water 초가 지나면 자라고 0 으로)
  n: 'uint8', // 다 자란 과일나무에 달린 열매 수 (PLANT.fruits 까지, 흔들면 떨어진다)
  t: 'float64', // 다음 일(자라기·열매 다시 열림)이 일어날 시각(ms, 0 = 없음) · 과수원 관리소 현황에 보인다
  o: 'string', // 과수원 나무를 심은 학생 이름 (한 사람 한 그루)
}, 'Plant');

const VillageState = schema({
  players: { map: Player, view: true }, // 학생마다 보이는 친구만 받는다 (client.view, updateViews)
  online: 'uint8', // 지금 들어와 있는 모든 학생 수 (players 는 보이는 친구만이라 그 수로는 못 센다)
  freeLook: 'boolean',
  tod: 'uint16', // 하루 중 어디쯤인지 (0~9999 = 한 바퀴 0~1, shared/weather.js PHASES: 새벽 → 낮 → 해질녘 → 밤)
  day: 'uint16', // 서버가 켜진 뒤 지난 날 수 (하루 자리가 한 바퀴 돌 때마다 +1, 달 모양에 쓴다: client/src/weather.js MOON_DAYS)
  wx: 'string', // 지금 날씨 (shared/weather.js WEATHERS id)
  fruitLeft: ['uint8'], // 과일나무마다 남은 과일 개수 (WORLD.fruitTrees 순서)
  drops: { map: Drop }, // 땅에 떨어진 과일·목재: 번호 → 자리
  bugs: { map: Bug, view: true }, // 곤충: 번호 → 종류·자리. 학생마다 가까운 곤충만 받는다 (updateViews)
  holes: { map: Hole }, // 삽으로 판 구덩이: 번호 → 자리
  rocksGone: { map: 'uint8' }, // 곡괭이로 깨뜨려 지금 없는 바위: 바위 번호 → 1
  flowersGone: { map: 'uint8' }, // 꺾여서 다시 피기를 기다리는 꽃: 꽃 번호 → 1
  treesDown: { map: 'uint8' }, // 도끼로 다 베어 쓰러진 나무(밑동만 남음): 나무 번호 → 쓰러진 방향(angleToByte)
  stumpsGone: { map: 'uint8' }, // 삽으로 밑동까지 파낸 나무: 나무 번호 → 1 (다시 자랄 때 함께 사라짐)
  balloons: { map: Balloon }, // 하늘을 지나가는 선물 풍선 (한 번에 하나)
  plants: { map: Plant }, // 구덩이에 심은 과일·꽃: 번호 → 자리·단계
  fossils: { map: FossilSpot }, // 화석 자리: 번호 → 자리
  sg: 'uint8', // 땅에 쌓인 눈 0~100 (server/snow.js)
  snowmen: { map: Snowman }, // 마을에 서 있는 눈사람: 번호 → 자리·크기·녹은 정도
  snowballs: { map: Snowball }, // 땅에 놓인 눈덩이 (광장·건물 근처에 생겨 찾아가 굴린다)
}, 'VillageState');

// ── 전송량 측정 ──
const traffic = { out: 0, in: 0 };
function meter(client) {
  const ws = client.ref;
  if (!ws || ws.__metered) return;
  ws.__metered = true;
  const send = ws.send.bind(ws);
  ws.send = (data, ...rest) => {
    traffic.out += data?.byteLength ?? data?.length ?? 0;
    return send(data, ...rest);
  };
  ws.on?.('message', (d) => { traffic.in += d?.byteLength ?? d?.length ?? 0; });
}

// ── 끊긴 까닭 (선생님이 기록으로 보는 용도) ──
// 학생 화면이 닫히며 보내는 'bye' 의 까닭 → 기록에 쓰는 말 (없으면 학생이 직접 새로 고치거나 탭을 닫은 것)
const BYE_WHY = { low: '가벼운 모드로 바꾸려고 새로 고침', reset: '화질을 처음으로 되돌리려고 새로 고침', reload: '새 버전을 받으려고 새로 고침', midway: '하던 일(던전·놀이·앉기 등) 중에 오래 끊겨 새로 고침' };
// 연결이 닫힐 때의 코드와, 서버가 응답 없는 연결을 끊은 것인지를 적어 둔다 (onLeave 에서 까닭을 적으려고)
function watchClose(client) {
  const ws = client.ref;
  if (!ws?.prependListener || ws.__watched) return;
  ws.__watched = true;
  // 인터넷 왕복 시간: 서버가 5초마다 보내는 연결 확인 신호(ping)에 답(pong)이 오기까지. 답은 브라우저가 게임 코드와 상관없이
  // 바로 보내므로 학생 기기가 바빠도(화면 멈춤) 늘지 않는다 → 이 값이 크면 학교 인터넷(와이파이)이 느린 것. 답이 안 오고 다음 신호를 보내면 '놓침'
  const ping = ws.ping.bind(ws);
  ws.__rtt = [];
  ws.__miss = 0;
  ws.ping = (...a) => {
    if (ws.__pingAt) ws.__miss++;
    ws.__pingAt = Date.now();
    return ping(...a);
  };
  ws.on('pong', () => {
    if (!ws.__pingAt) return;
    ws.__rtt.push(Date.now() - ws.__pingAt);
    ws.__pingAt = 0;
  });
  ws.prependListener('close', (code) => {
    ws.__closeCode = code;
    ws.__noAnswer = ws.pingCount >= PING_RETRIES; // 서버가 확인을 보냈는데 답이 없어 끊음 = 와이파이 끊김·기기 잠듦
  });
}
function leaveWhy(client, bye) {
  if (bye !== undefined) return BYE_WHY[bye] ?? '학생이 직접 새로 고치거나 탭을 닫음';
  const ws = client.ref;
  if (ws?.__noAnswer) return `응답 없음 ${(PING_MS * PING_RETRIES) / 1000}초 넘게 (와이파이 끊김·기기 잠듦)`;
  if (ws?.__closeCode === 1001) return '탭이 닫히거나 다른 곳으로 감 (알림 없이)';
  return `연결이 갑자기 끊김 (코드 ${ws?.__closeCode ?? '?'})`;
}

const rooms = new Set(); // 지금 열린 마을들 (서버를 끌 때 모두 저장)
const safeJson = (s) => { try { return JSON.parse(s); } catch { return null; } };

// 사냥개 이름: 학생 이름과 같은 규칙 (10자 · 조절 문자·<> 지움) · 비우면 바둑이
function cleanDog(n, N = DOG_NAME) {
  return String(n ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, N.max) || N.none;
}
function cleanName(n) {
  const s = String(n ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 10);
  return s || '학생';
}

// 시험 명령 → 문 앞으로 데려갈 건물 (테스트 서버)
const VISIT_CMD = { '/museum': 'museum', '/ranch': 'ranch', '/orchard': 'orchard', '/cafe': 'cafe', '/gacha': 'gacha', '/gallery': 'gallery', '/forge': 'forge', '/train': 'training', '/mercs': 'mercs', '/magic': 'magetower', '/pharm': 'pharmacy', '/flower': 'seed' };

class VillageRoom extends Room {
  maxClients = MAX_CLIENTS;
  // 있기만 하면 Colyseus 가 메시지·타이머·입장 처리를 try/catch 로 감싼다: 이상한 메시지 하나가 서버 전체를 끄지 않게
  onUncaughtException(err, where) { console.error('[방 오류]', where, err); }

  onCreate(options = {}) {
    // 학급마다 마을(방)이 따로다 (filterBy classCode). 코드가 없으면 체험 마을
    this.classCode = classes.cleanCode(options.classCode);
    if (this.classCode && !classes.classExists(this.classCode)) throw new ServerError(4004, '이 학급 코드는 없어요. 선생님께 다시 물어봐요');
    rooms.add(this);
    // 입장 예약(자리 잡기) 뒤 실제로 붙기까지 기다리는 시간: 기본 15초는 느린 기기가 마을을 만드느라 늦게 붙으면 넘겨
    // 'seat reservation expired' 로 한 번 튕겼다 (2026-12-01 수업 기록)
    this.setSeatReservationTime(30);
    this.activity = setupActivity(this); // 활동 로그 (server/activity.js): onMessage 를 감싸므로 메시지를 받는 다른 것들보다 먼저
    this.replaced = new Set(); // 같은 학생이 다른 기기로 들어와 밀려난 자리 (기다리지 않고 지운다)
    this.clock.setInterval(() => this.saveAll(), SAVE_EVERY);
    // 기간제 칭호 기한이 지나면 달고 있던 것을 뗀다 (shared/title.js)
    this.clock.setInterval(() => { for (const p of this.state.players.values()) if (TITLES[p.ti]?.days && !titleOk(p.ti, { tt: p.tt })) p.ti = ''; }, SAVE_EVERY);
    this.setState(new VillageState());
    if (!this.state.players) this.state.players = new MapSchema();
    this.state.freeLook = FREE_LOOK;
    // ── 하루 시간·날씨: 낮이 막 시작할 때부터 흐른다. 날씨는 정해진 시간이 지나면 무작위로 바뀐다 ──
    const dayLen = DAY_LEN[FREE_LOOK ? 'test' : 'real'];
    this.dayStart = Date.now() - PHASE_AT.day * dayLen * 1000;
    const nextWeather = (id) => {
      const w = WEATHER_BY_ID[id] ?? pickWeather(this.state.wx);
      this.state.wx = w.id;
      this.weatherUntil = Date.now() + weatherLast(w, FREE_LOOK) * 1000;
    };
    this.setWeather = nextWeather;
    nextWeather('clear');
    this.clock.setInterval(() => {
      const tod = Math.floor((((Date.now() - this.dayStart) / 1000 / dayLen) % 1) * 10000);
      if (tod < this.state.tod) this.state.day = ((this.state.day ?? 0) + 1) % 65536; // 하루가 넘어감 (setTime 으로 되돌려도 다음 날로 친다)
      this.state.tod = tod;
      if (Date.now() > this.weatherUntil) nextWeather();
    }, 1000);
    this.setTime = (phase) => { this.dayStart = Date.now() - (PHASE_AT[phase] + 0.01) * dayLen * 1000; }; // 그 구간이 막 시작한 때로
    this.state.fruitLeft = new ArraySchema(...WORLD.fruitTrees.map(() => FRUIT_MAX));
    if (!this.state.drops) this.state.drops = new MapSchema();
    this.state.holes = new MapSchema();
    this.state.rocksGone = new MapSchema();
    this.state.flowersGone = new MapSchema();
    this.state.treesDown = new MapSchema();
    this.state.stumpsGone = new MapSchema();
    this.state.balloons = new MapSchema();
    // 선물 풍선: BALLOON.every 초마다 하나 띄워 life 초 동안 하늘을 가로지르게 한다 (지나온 정도를 1초마다 알림)
    {
      const speed = FREE_LOOK ? 'test' : 'real';
      let nextAt = Date.now() + (FREE_LOOK ? 10 : BALLOON.every[speed]) * 1000; // 테스트 서버는 켜고 10초 뒤 첫 풍선
      let balloonId = 0;
      this.clock.setInterval(() => {
        const now = Date.now();
        for (const [id, b] of this.state.balloons) {
          const u = b.u + 10000 / BALLOON.life[speed];
          if (u >= 10000) this.state.balloons.delete(id); // 끝까지 갔으면 날아가 버림
          else b.u = Math.round(u);
        }
        if (now >= nextAt && this.state.balloons.size === 0) {
          nextAt = now + BALLOON.every[speed] * 1000;
          const path = balloonPath(Math.random() * Math.PI * 2, (Math.random() - 0.5) * 30);
          const b = new Balloon();
          b.x0 = toCm(path.x0); b.z0 = toCm(path.z0); b.x1 = toCm(path.x1); b.z1 = toCm(path.z1);
          b.u = 0;
          b.g = rollGiftTier();
          this.state.balloons.set(String(++balloonId), b);
        }
      }, 1000);
    }
    TREES_DOWN.clear();
    STUMPS_GONE.clear();
    ROCKS_GONE.clear(); // 앞 방이 깨진 바위를 남긴 채 닫혔으면 다시 자라는 타이머도 사라졌다
    this.state.plants = new MapSchema();
    this.state.fossils = new MapSchema();
    this.fossilId = 0;
    this.addFossilSpot(false, true); // 하나는 늘 광장 가까이 (처음 하는 학생도 찾아볼 수 있게)
    for (let i = 1; i < FOSSIL_SPOTS.village; i++) this.addFossilSpot(false);
    for (let i = 0; i < FOSSIL_SPOTS.field; i++) this.addFossilSpot(true);
    if (DESERT_READY) for (let i = 0; i < RELIC_SPOTS.n; i++) this.addRelicSpot(); // 사막 유물 자리 (닫혀 있으면 안 둔다)
    for (let i = 0; i < ICE_SPOTS.n; i++) this.addIceSpot(); // 설산 얼음 속 보물 자리
    if (!this.state.bugs) this.state.bugs = new MapSchema();
    setupBuild(this, { all: !this.classCode });
    setupHome(this); // 우리 집: 가구 공방 작업대에서 집 부품·가구 만들기 · 내 집 터에 짓기
    this.houseAt = (x, z) => houseSolid(x, z, [...this.homes].map(([lot, e]) => [lot, e.home])); // 지은 집 바닥 (끼임 탈출·처음 자리에서 피한다)
    this.race = setupRace(this); // 놀이터 · 장애물 달리기 (server/race.js)
    this.duel = setupDuel(this); // 놀이터 · 활쏘기 대결 (server/duel.js)
    this.burger = setupBurger(this); // 놀이터 · 햄버거 가게 (server/burger.js)
    this.cafe = setupCafe(this); // 카페 주문 · 다 먹기 · 책 읽기 (server/cafe.js)
    this.gacha = setupGacha(this); // 가차샵 인형뽑기 (server/gacha.js)
    this.state.snowmen = new MapSchema();
    this.state.snowballs = new MapSchema();
    setupSnow(this); // 눈 오는 날 눈사람 만들기 (server/snow.js)
    this.party = setupParty(this); // 파티: 들판에서 만들기·초대·탈퇴·해체·추방, 파티원 자리, 파티 사냥 보너스 (server/party.js)
    this.taunt = setupTaunt(this, monId); // 기사 도발 (server/taunt.js)
    this.healer = setupHealer(this); // 힐러: 힐·축복을 파티 친구에게 전하기, 환영·환대 (server/healer.js)
    this.trade = setupTrade(this); // 친구와 아이템 교환: 우클릭 → 거래 신청 (server/trade.js)
    this.dungeon = setupDungeon(this); // 들판 던전 · 애기곰의 숲길 (server/dungeon.js)
    setupMail(this); // 우편함 (server/mail.js): 레이드 보상 등을 우편으로 · 메뉴 우편에서 받기
    this.raid = setupRaid(this); // 레이드: 이번 주 공유 체력 거대 보스 (server/raid.js)
    const classSaves = () => { // 순위표: 이 반의 저장된 학생 모두 (접속하지 않은 친구도)
      const code = this.classCode || '_guest', names = new Map((classes.publicRoster(code)?.students ?? []).map((s) => [s.id, s.name]));
      return classes.allSaves(code).map(([id, sv]) => ({ id, name: names.get(id) ?? id.replace(/^n:/, ''), st: sv?.st }));
    };
    this.rush = setupRush(this, { office: () => buildLevel(this.village, 'mercs'), saves: classSaves }); // 몬스터 러시: 야영지 드나들기 (server/rush.js)
    this.abyss = setupAbyss(this, { saves: classSaves }); // 지하 던전: 판 진행 · 카드 · 계단 (server/abyss.js). 던전 다음에 둔다 (던전 칸 길 맞추기 dungeon.useAt 에 얹는다)
    setupDaily(this); // 일일 퀘스트 (server/daily.js)
    setupMercs(this); // 고양이 용병단 의뢰 (server/mercs.js)
    this.oasis = setupOasis(this); // 사막 이정표와 낙타 (server/oasis.js)
    this.mercTeam = setupMercTeam(this); // 용병이 동료로 들어가 함께 사냥하기 (server/mercteam.js)
    setupTales(this); // 고양이 이야기 (server/tales.js)
    setupJobChange(this); // 직업 바꾸기: 마을회관 창구 (server/jobchange.js)
    this.job2 = setupJob2(this); // 2차 전직 퀘스트: 갈래 고르기·포기 (server/job2.js)
    // 2차 전직 퀘스트 세기: 숲·늪 몬스터가 쓰러지면 함께 싸운 학생마다 (단계를 마치면 그 학생에게 알림)
    this.job2Kill = (sid, f) => {
      const add = (to, count) => {
        const q = this.state.players.get(to);
        const done = q && count(q);
        const c = done && this.clients.find((x) => x.sessionId === to);
        if (c) this.job2.tell(c, q, done);
      };
      add(sid, (q) => job2Kill(q, f));
      if (f.dealt > 0) add(this.healer.blesser(sid), (q) => job2Cheer(q, f.id)); // 음유시인 전직: 축복을 건 힐러에게
      if (f.dealt > 0) add(this.healer.singer(sid), (q) => job2Sung(q, f.id)); // 음유시인 Lv 40 퀘스트: 노래를 들려준 음유시인에게
    };
    setupShop(this); // 상점: 팔기·사기 (처음에는 아무 장비도 없이 시작해 튜토리얼대로 번 돈으로 산다) // 마을 공동 건설 (체험 마을은 모든 공사가 열려 있다)
    // 학생마다 지금 움직이는 빠르기 (곤충이 놀라는지 볼 때 씀): 0.4초 넘게 움직임이 없으면 멈춘 것으로 본다
    this.speeds = new Map();
    setupBugs(this, Bug, (sid) => {
      const v = this.speeds.get(sid);
      return v && Date.now() - v.t < 400 ? v.v : 0;
    });
    this.cats = setupCats(this); // 고양이 NPC: 한 학생 화면이 움직이고 모두에게 전함, 하는 일은 실제로 (server/cats.js)
    this.regrow = []; // 다시 열릴 과일: { k: 나무 번호, at: 시각(ms) }
    this.dropAt = new Map(); // 떨어진 과일 번호 → 사라질 시각(ms)
    this.tossed = new Set(); // 학생이 가방에서 버린 물건 번호 (주워도 경험치 없음)
    this.dropId = 0;
    this.dungeon.restoreDrops(); // 서버가 다시 켜지기 전 던전 땅에 놓여 있던 것 (판은 위 setupDungeon 이 되살렸다)
    // 떨어뜨린 과일은 FRUIT_REGROW 초 뒤에 하나씩 다시 열리고, 오래 안 주운 과일은 사라진다
    this.clock.setInterval(() => {
      const now = Date.now();
      this.regrow = this.regrow.filter(({ k, at }) => {
        if (at > now) return true;
        this.state.fruitLeft[k] = Math.min(FRUIT_MAX, this.state.fruitLeft[k] + 1);
        return false;
      });
      for (const [id, at] of this.dropAt) {
        if (at > now) continue;
        this.dropAt.delete(id);
        this.tossed.delete(id);
        this.state.drops.delete(id);
      }
    }, 1000);

    // 나무 흔들기 (맨손 F): [나무 번호] (WORLD.trees, 들판 나무 포함). 모든 나무에서 목재가 하나 떨어지고,
    // 과일나무면 남은 과일 중 3~4개도 떨어진다. 한 그루는 SHAKE_MAX 번까지 (모두가 함께 씀), 다 흔들면 SHAKE_RESET 초 뒤 다시 찬다
    this.shakeLeft = new Map(); // 나무 번호 → { n: 남은 횟수, at: 다시 차는 시각 }
    const dropNear = (t, f, extra) => {
      // 나무 둘레 고리 모양 자리에 흩어진다 (갈 수 없는 곳은 피함)
      let x = t.x;
      let z = t.z + t.r + 0.6;
      for (let tries = 0; tries < 12; tries++) {
        const a = Math.random() * Math.PI * 2;
        const d = t.r + 0.45 + Math.random() * 0.8;
        const tx = t.x + Math.cos(a) * d;
        const tz = t.z + Math.sin(a) * d;
        if (!isBlocked(tx, tz, 0.15)) { x = tx; z = tz; break; }
      }
      Object.assign(this.state.drops.get(this.putDrop(x, z, f)), extra);
    };
    // 흔들기·찍기·캐기는 학생(client)도 고양이 NPC(server/cats.js)도 같은 길로: client 는 { userData, send } 만 쓰고, o 가 있으면 떨어진 것은 그 주인만 줍는다
    this.shakeBy = (client, p, i, o = '') => {
      i = Number(i);
      if (!p || !Number.isInteger(i) || i < 0 || i >= WORLD.trees.length) return;
      const now = Date.now();
      if (now - (client.userData?.shakeAt ?? 0) < 600) return; // 너무 빠른 연속 흔들기는 무시
      const t = WORLD.trees[i];
      if (Math.hypot(fromCm(p.x) - t.x, fromCm(p.z) - t.z) > t.r + PICK_REACH) return;
      if (this.state.treesDown.has(String(i))) return; // 쓰러진 나무는 흔들 수 없다
      client.userData = { ...client.userData, shakeAt: now };
      let s = this.shakeLeft.get(i);
      if (s && s.n <= 0 && now >= s.at) s = null; // 10분이 지나 다시 찼다
      if (!s) s = { n: SHAKE_MAX, at: 0 };
      if (s.n <= 0) { client.send('shakeRest', Math.ceil((s.at - now) / 60000)); return; }
      s.n -= 1;
      if (s.n <= 0) s.at = now + SHAKE_RESET * 1000;
      this.shakeLeft.set(i, s);
      dropNear(t, shakeWood(i), { k: -1, t: i + 1, o }); // 목재 하나 (찍은 나무에서 떨어지는 연출)
      const k = WORLD.fruitTrees.indexOf(i);
      const left = k >= 0 ? this.state.fruitLeft[k] : 0;
      if (left > 0) {
        const [lo, hi] = SHAKE_DROP;
        const n = Math.min(left, lo + Math.floor(Math.random() * (hi - lo + 1)));
        this.state.fruitLeft[k] = left - n;
        for (let j = 0; j < n; j++) {
          dropNear(t, fruitOf(k), { k, o });
          this.regrow.push({ k, at: now + FRUIT_REGROW * 1000 });
        }
      }
      if (s.n <= 0) client.send('shakeRest', 0); // 방금 마지막으로 흔들었다
    };
    // 접속 버튼: 이 마을에 들어와 있는 모든 학생 [sid, 이름, 경험치], 레벨 높은 순 (players 는 서버에 다 있고, 각 화면에는 보이는 친구만 간다)
    this.onMessage('who', (client) => client.send('who', [...this.state.players.entries()].map(([sid, p]) => [sid, p.name, p.xp]).sort((a, b) => b[2] - a[2] || a[1].localeCompare(b[1], 'ko'))));
    // 접속 목록에서 고른 친구 정보: 멀어서 내 화면에 없는 친구도 친구 정보 창을 그릴 만큼만
    this.onMessage('peek', (client, sid) => {
      const p = typeof sid === 'string' ? this.state.players.get(sid) : null;
      if (p) client.send('peek', [sid, { name: p.name, xp: p.xp, job: p.job, j2: p.j2, aw: p.aw, up: p.up, mg: p.mg, sk: p.sk, t: p.t }]);
    });
    this.onMessage('shake', (client, i) => this.shakeBy(client, this.state.players.get(client.sessionId), i));

    // ── 낚시: 던지기(cast) → 서버가 물고기와 그 물고기가 오는 흐름(나타남·톡톡·덥석)을 정해 알려 줌(fishOn)
    //    → 학생이 G를 누르면(reel) 덥석 문 뒤 정해진 시간 안이었는지 서버가 판정한다 (너무 이르면 도망, 늦으면 놓침)
    this.fishing = new Map(); // sessionId → { id, fish, biteAt, react, timer }
    this.fishId = 0;
    const stopFishing = (sid) => {
      const f = this.fishing.get(sid);
      if (f) { f.timer?.clear(); this.fishing.delete(sid); }
    };
    this.stopFishing = stopFishing;
    const between = ([lo, hi]) => lo + Math.random() * (hi - lo);
    // 던지기: [바라보는 방향(0~255)]. 바라보는 쪽 앞에 떨어진 찌가 물속인지 확인하고 기록만 한다
    // (물고기는 지나가던 물고기가 찌를 알아채야 온다)
    this.onMessage('cast', (client, dir) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !hasTool(p, 'rod')) return;
      const x = fromCm(p.x);
      const z = fromCm(p.z);
      const rot = byteToAngle(Number(dir) & 255);
      const where = waterNear(x, z) && waterAt(x + Math.sin(rot) * BOB_AHEAD, z + Math.cos(rot) * BOB_AHEAD);
      if (!where) return;
      stopFishing(client.sessionId);
      this.fishing.set(client.sessionId, { id: 0, where, castAt: Date.now(), fish: null, timer: null });
    });
    // 알아챔: [그림자 몸길이(m)]. 찌 앞을 지나던 물고기가 다가오기 시작함 → 그 그림자 크기에 맞는 물고기를 정하고
    // 오는 흐름(헤엄쳐 옴 → 톡톡 4~5번 → 덥석)을 알려 준다 (물고기 이름은 잡을 때까지 비밀)
    this.onMessage('interest', (client, len) => {
      const f = this.fishing.get(client.sessionId);
      len = Number(len);
      if (!f || f.fish || !Number.isFinite(len) || Date.now() - f.castAt > 120000) return;
      const fish = fishForShadow(f.where, Math.max(0.3, Math.min(2.4, sizeOfShadow(len))));
      const nibbles = [];
      let t = FISH_APPROACH * 1000;
      const n = Math.random() < 0.5 ? 4 : 5;
      for (let k = 0; k < n; k++) {
        nibbles.push(Math.round(t));
        t += between(NIBBLE_GAP) * 1000;
      }
      const biteAt = Math.round(nibbles[n - 1] + between(BITE_AFTER) * 1000);
      const react = RARITY[fish.rarity].react;
      const id = ++this.fishId;
      Object.assign(f, { id, fish, biteAt: Date.now() + biteAt, react });
      // 아무도 안 누르면 덥석 문 뒤 잠시 있다가 도망감
      f.timer = this.clock.setTimeout(() => {
        if (this.fishing.get(client.sessionId) !== f) return;
        this.fishing.delete(client.sessionId);
        client.send('escaped', 'late');
      }, biteAt + (react + REEL_SLACK + 0.5) * 1000);
      client.send('fishOn', { id, nibbles, bite: biteAt, react });
    });
    this.onMessage('cancelFish', (client) => stopFishing(client.sessionId));
    // 낚아채기(G): [번호]. 덥석 문 순간부터 react 초 안이면 잡힘, 그 전(톡톡 중)이면 놀라 도망, 지나면 놓침
    this.onMessage('reel', (client, msg) => {
      const p = this.state.players.get(client.sessionId);
      const f = this.fishing.get(client.sessionId);
      const id = Array.isArray(msg) ? msg[0] : msg;
      if (!p || !f || !f.id || id !== f.id) return;
      stopFishing(client.sessionId);
      const dt = (Date.now() - f.biteAt) / 1000;
      if (dt < -0.12) { client.send('escaped', 'early'); return; }
      if (dt > f.react + REEL_SLACK) { client.send('escaped', 'late'); return; }
      const have = p.bag.get(f.fish.id) ?? 0;
      if (bagRoom(p.bag, f.fish.id, p.bl) <= 0) { client.send('escaped', 'full'); return; }
      p.bag.set(f.fish.id, have + 1);
      p.dex.set(f.fish.id, Math.min(65535, (p.dex.get(f.fish.id) ?? 0) + 1));
      p.xp += huntXp(gatherXp('fish', f.fish.id, levelOf(p.xp).lv, inField(fromCm(p.x), fromCm(p.z))), p); // 물고기마다: 희귀할수록 · 높은 레벨 사냥터 것일수록 많이 (gatherXp)
      this.daily(client.sessionId, 'fish');
      this.runeLife(client, p, 'fish');
      if (f.fish.rarity === 'legend') this.news('fish', { w: p.name, s: f.fish.name }); // 마을 게시판 소식
      this.broadcast('caught', [client.sessionId, f.fish.id]); // 모두의 화면에서 머리 위로 물고기를 들어 보임
    });

    // 도끼로 나무 찍기: [나무 번호] (광장 체험용 나무는 -(번호+1)). 찍을 때마다 목재가 하나 나무 밑동(찍은 쪽)에 떨어진다.
    // 한 그루에서 WOOD_STOCK 개가 나오면 잠시 쉬고, WOOD_REGROW 초마다 하나씩 다시 찬다
    this.woodLeft = new Map(); // 나무 번호 → { n: 남은 개수, at: 다음에 하나 차는 시각 }
    this.onMessage('chop', (client, i) => {
      const p = this.state.players.get(client.sessionId);
      if (p && hasTool(p, 'axe')) this.chopBy(client, p, i);
    });
    this.chopBy = (client, p, i, o = '') => {
      i = Number(i);
      if (!p || !Number.isInteger(i)) return;
      const t = i >= 0 ? WORLD.trees[i] : FREE_LOOK && LIFE_SPOTS[-i - 1]?.kind === 'tree' ? { ...LIFE_SPOTS[-i - 1], r: 0.25 } : null;
      if (!t || this.state.treesDown.has(String(i))) return; // 밑동만 남은 나무는 다시 자랄 때까지 못 찍는다
      const px = fromCm(p.x);
      const pz = fromCm(p.z);
      if (Math.hypot(px - t.x, pz - t.z) > t.r + CHOP_REACH) return;
      const now = Date.now();
      if (now - (client.userData?.chopAt ?? 0) < 400) return; // 너무 빠른 연속 찍기는 무시
      client.userData = { ...client.userData, chopAt: now };
      const w = this.woodLeft.get(i) ?? { n: WOOD_STOCK, at: 0 };
      while (w.n < WOOD_STOCK && w.at && now >= w.at) { w.n += 1; w.at = w.n < WOOD_STOCK ? w.at + WOOD_REGROW * 1000 : 0; }
      if (w.n <= 0) { this.woodLeft.set(i, w); client.send('woodRest'); return; }
      w.n -= 1;
      if (!w.at) w.at = now + WOOD_REGROW * 1000;
      if (!o) { this.daily(client.sessionId, 'chop'); this.runeLife(client, p, 'chop'); } // 고양이가 대신 찍은 것은 안 센다
      this.woodLeft.set(i, w);
      // 마지막 목재까지 베면 나무가 찍은 사람 반대쪽(조금 옆으로)으로 쓰러지고 밑동만 남는다. TREE_REGROW 초 뒤 다시 자란다
      // (광장 체험용 나무는 쓰러지지 않고 예전처럼 잠시 쉰다)
      if (w.n <= 0 && i >= 0) {
        const fall = Math.atan2(t.x - px, t.z - pz) + (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.5);
        this.state.treesDown.set(String(i), angleToByte(fall));
        TREES_DOWN.add(i);
        this.clock.setTimeout(() => {
          this.state.treesDown.delete(String(i));
          this.state.stumpsGone.delete(String(i));
          TREES_DOWN.delete(i);
          STUMPS_GONE.delete(i);
          this.woodLeft.delete(i); // 다시 자란 나무는 목재가 가득
          // 밑동을 파낸 구덩이가 남아 있으면 메운다 (그 자리에서 나무가 다시 자란다)
          for (const [hid, h] of this.state.holes) if (Math.hypot(fromCm(h.x) - t.x, fromCm(h.z) - t.z) < t.r + DIG_HOLE.r) this.state.holes.delete(hid);
        }, TREE_REGROW * 1000);
      }
      // 찍은 사람의 왼쪽이나 오른쪽 옆 밑동 둘레에 툭 (정면이면 발밑에 깔려 안 보인다 · 갈 수 없는 곳은 피함)
      const base = Math.atan2(px - t.x, pz - t.z);
      let x = t.x + Math.sin(base + 1) * (t.r + 0.5);
      let z = t.z + Math.cos(base + 1) * (t.r + 0.5);
      for (let tries = 0; tries < 10; tries++) {
        const a = base + (Math.random() < 0.5 ? -1 : 1) * (0.75 + Math.random() * 0.7);
        const d = t.r + 0.35 + Math.random() * 0.45;
        const tx = t.x + Math.sin(a) * d;
        const tz = t.z + Math.cos(a) * d;
        if (!isBlocked(tx, tz, 0.15)) { x = tx; z = tz; break; }
      }
      const wood = rollWood(i, Math.random, upList(p.up).includes('axe') ? STONE_WOOD_ODDS : WOOD_ODDS); // 돌 도끼는 좋은 목재가 더 잘 나온다
      Object.assign(this.state.drops.get(this.putDrop(x, z, wood)), { t: i >= 0 ? i + 1 : i, o });
      // 과일나무를 찍으면 흔들린 가지에서 과일도 하나 떨어진다 (남은 과일이 있을 때. 흔들기처럼 나중에 다시 열린다)
      const k = WORLD.fruitTrees.indexOf(i);
      if (k >= 0 && this.state.fruitLeft[k] > 0) {
        this.state.fruitLeft[k] -= 1;
        let fx = t.x;
        let fz = t.z + t.r + 0.6;
        for (let tries = 0; tries < 12; tries++) {
          const a = Math.random() * Math.PI * 2;
          const r = t.r + 0.45 + Math.random() * 0.8;
          const tx = t.x + Math.cos(a) * r;
          const tz = t.z + Math.sin(a) * r;
          if (!isBlocked(tx, tz, 0.15) && Math.hypot(tx - x, tz - z) > 0.4) { fx = tx; fz = tz; break; }
        }
        this.state.drops.get(this.putDrop(fx, fz, fruitOf(k), k)).o = o;
        this.regrow.push({ k, at: now + FRUIT_REGROW * 1000 });
      }
    };

    // 밑동 파내기: [나무 번호]. 쓰러져 밑동만 남은 나무를 삽으로 뿌리째 파내면 그 나무 목재 하나가 가방에 들어오고 그 자리에 구덩이가 남는다
    this.onMessage('unstump', (client, i) => {
      const p = this.state.players.get(client.sessionId);
      i = Number(i);
      const t = WORLD.trees[i];
      if (!p || !t || !hasTool(p, 'shovel') || !this.state.treesDown.has(String(i)) || this.state.stumpsGone.has(String(i))) return;
      if (Math.hypot(fromCm(p.x) - t.x, fromCm(p.z) - t.z) > DIG_HOLE.reach) return;
      if (!shovelReady(client)) return;
      this.state.stumpsGone.set(String(i), 1);
      STUMPS_GONE.add(i);
      const wood = rollWood(i, Math.random, upList(p.up).includes('shovel') ? STONE_WOOD_ODDS : WOOD_ODDS); // 돌 삽은 좋은 목재가 더 잘 나온다
      const have = p.bag.get(wood) ?? 0;
      if (bagRoom(p.bag, wood, p.bl) > 0) p.bag.set(wood, have + 1);
      p.xp += huntXp(gatherXp('grab', wood, levelOf(p.xp).lv, inField(fromCm(p.x), fromCm(p.z))), p); // 나온 목재가 희귀할수록 많이
      client.send('stumpDug', wood);
      if (this.state.holes.size >= DIG_HOLE.max) this.state.holes.delete(this.state.holes.keys().next().value);
      const h = new Hole();
      h.x = toCm(t.x);
      h.z = toCm(t.z);
      h.k = groundKind(t.x, t.z) ?? 'grass';
      this.state.holes.set(String(++this.holeId), h);
    });

    // ── 삽 ──
    // 파기: [x, z](cm). 몸 가까이의 풀밭·모래만, 다른 구덩이와 겹치지 않게. 너무 많으면 오래된 것부터 메워진다
    // 덮기: [구덩이 번호]. (바위는 곡괭이로 캔다: 아래 'mine')
    this.holeId = 0;
    this.rockHp = new Map(); // 바위 번호 → 남은 체력 (곡괭이로 찍을 때마다 1씩)
    const shovelReady = (client) => {
      const now = Date.now();
      if (now - (client.userData?.shovelAt ?? 0) < 450) return false; // 너무 빠른 연속 삽질은 무시
      client.userData = { ...client.userData, shovelAt: now };
      return true;
    };
    // 집 터(구역)는 그 집 주인만 파고·심고·파낸다 (남의 마당 꽃은 못 캔다)
    const yardOf = (client) => homeZone(this.who?.get(client.sessionId)?.home);
    const othersYard = (client, x, z) => { const q = zoneAt(x, z); return !!q && q !== yardOf(client); };
    const yardNo = (client) => client.send('homeNo', '남의 집 마당이에요. 집 주인만 꽃을 심고 캘 수 있어요');
    this.onMessage('dig', (client, at) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !Array.isArray(at) || !hasTool(p, 'shovel') || !shovelReady(client)) return;
      const x = Number(at[0]) / 100;
      const z = Number(at[1]) / 100;
      if (!Number.isFinite(x) || !Number.isFinite(z)) return;
      if (Math.hypot(x - fromCm(p.x), z - fromCm(p.z)) > DIG_HOLE.reach) return;
      // 구덩이는 1m 칸에 맞춰 판다 (꽃을 줄 맞춰 심고 대각선 교배를 하기 쉽게). 화석 자리는 판 자리 그대로로 본다
      const gx = snapGrid(x);
      const gz = snapGrid(z);
      const k = groundKind(gx, gz, yardOf(client));
      if (!k || (zoneAt(gx, gz) && this.houseAt(gx, gz))) return; // 마당의 텐트·울타리·연못 자리는 못 판다
      if (inOrchard(gx, gz) && buildLevel(this.village, 'orchard') < 1) return client.send('homeNo', '과수원이 Lv1 이 되면 과일나무를 심을 수 있어요');
      for (const h of this.state.holes.values()) if (Math.hypot(fromCm(h.x) - gx, fromCm(h.z) - gz) < DIG_HOLE.r * 2) return;
      for (const pl of this.state.plants.values()) if (Math.hypot(fromCm(pl.x) - gx, fromCm(pl.z) - gz) < DIG_HOLE.r * 1.6) return; // 심은 자리는 못 판다
      if (this.state.holes.size >= DIG_HOLE.max) this.state.holes.delete(this.state.holes.keys().next().value);
      const h = new Hole();
      h.x = toCm(gx);
      h.z = toCm(gz);
      h.k = k;
      this.state.holes.set(String(++this.holeId), h);
      // 화석 자리(별)를 팠으면 화석이 나와 판 학생 가방에 들어가고, 그 자리는 사라졌다가 다른 곳에 새로 생긴다
      let spot = null;
      for (const [sid, f] of this.state.fossils) if (Math.hypot(fromCm(f.x) - x, fromCm(f.z) - z) < FOSSIL_SPOTS.reach) spot = sid;
      if (spot) {
        const fx = fromCm(this.state.fossils.get(spot).x), fz = fromCm(this.state.fossils.get(spot).z);
        const field = inField(fx, fz), relic = inDesert(fx, fz), ice = inMount(fx, fz); // 사막 자리에서는 화석 대신 유물 조각 · 설산 자리에서는 얼음 속 보물
        const plaza = spot === this.plazaFossil; // 광장 가까운 자리는 다시 광장 가까이에 생긴다
        this.state.fossils.delete(spot);
        if (ice) this.clock.setTimeout(() => this.addIceSpot(), ICE_SPOTS.respawn * 1000);
        else if (relic) this.clock.setTimeout(() => this.addRelicSpot(), RELIC_SPOTS.respawn * 1000);
        else this.clock.setTimeout(() => this.addFossilSpot(field, plaza), (plaza && TEST_FOSSIL ? TEST_FOSSIL.respawn : FOSSIL_SPOTS.respawn) * 1000);
        // 판 학생이 바로 손에 들고(가방에 넣고) 좋아한다. 가방이 꽉 찼으면 예전처럼 구덩이 옆에 놓는다
        this.runeLife(client, p, 'fossil');
        const { id: fossil, name: fossilName, rarity } = pickFossil(Math.random, ice ? ICE_FINDS : relic ? DESERT_RELICS : undefined);
        if (rarity === 'legend') this.news('fossil', { w: p.name, s: fossilName }); // 마을 게시판 소식
        const have = p.bag.get(fossil) ?? 0;
        if (bagRoom(p.bag, fossil, p.bl) > 0) {
          p.bag.set(fossil, have + 1);
          p.xp += huntXp(gatherXp('fossil', fossil, levelOf(p.xp).lv, inField(fromCm(p.x), fromCm(p.z))), p); // 희귀한 화석일수록 많이
          client.send('fossilDug', fossil);
          return;
        }
        const px = fromCm(p.x) - x;
        const pz = fromCm(p.z) - z;
        const L = Math.hypot(px, pz) || 1;
        const side = Math.random() < 0.5 ? 1 : -1;
        this.putDrop(x + (px / L) * 0.15 + (pz / L) * 0.75 * side, z + (pz / L) * 0.15 - (px / L) * 0.75 * side, fossil); // 구덩이 옆 (판 학생 발밑이 아니라)
      }
    });
    // ── 심은 꽃·과일나무 ── 학급마다 저장해 두어 서버를 껐다 켜도 이어서 자란다 (classes.storeGarden)
    // 자라는 때는 '그 일이 일어날 시각(ms)'으로 적어 둔다: 꽃은 물 준 뒤 PLANT.water 초(자라기·다음 날 물), 과일은 심은 때부터 PLANT.grow
    this.plantId = 0;
    this.plantDue = new Map(); // 심은 것 번호 → { at: 다음 일이 일어날 시각, planted: 과일 심은 시각, from: 과일 심을 때 단계 }
    const gardenKey = this.classCode || '_guest';
    const speed = FREE_LOOK ? 'test' : 'real';
    const saveGarden = () => classes.storeGarden(gardenKey, [...this.state.plants].map(([id, q]) => {
      const m = this.plantDue.get(id) ?? {};
      return [q.x, q.z, q.f, q.g, q.w ? 1 : 0, m.at ?? 0, m.planted ?? 0, m.from ?? 0, q.n, q.o];
    }));
    // 과일: 심은 지 e초면 몇 단계인지, 다음 단계는 언제인지 (파냈다가 다시 심은 것은 그 단계부터)
    const fruitAt = (from, e) => {
      const grow = PLANT.grow[speed].fruit;
      const base = from > 0 ? grow[from - 1] : 0;
      let g = from;
      while (g < 2 && e >= grow[g] - base) g += 1;
      return { g, next: g < 2 ? grow[g] - base : null };
    };
    const plantDue = (id) => {
      const q = this.state.plants.get(id);
      const m = this.plantDue.get(id);
      if (!q || !m) return;
      const now = Date.now();
      if (m.at && now < m.at) { this.clock.setTimeout(() => plantDue(id), m.at - now + 5); return; } // 타이머가 조금 일찍 깨면 남은 만큼 다시 기다린다
      if (plantKind(q.f) === 'flower') {
        if (!m.at) return;
        if (q.g < 2) q.g += 1; // 물 준 날이 지나면 한 단계
        q.w = 0; // 다음 날 다시 물을 줄 수 있다
        m.at = 0;
      } else if (q.g >= 2) { // 다 자란 과일나무: 떨어진 열매가 하나씩 다시 열린다
        q.n = Math.min(PLANT.fruits, q.n + 1);
        m.at = q.n < PLANT.fruits ? now + PLANT.regrow[speed] * 1000 : 0;
      } else {
        const { g, next } = fruitAt(m.from, (now - m.planted) / 1000);
        q.g = g;
        if (g >= 2) q.n = PLANT.fruits; // 다 자라면 열매가 가득
        m.at = next == null ? 0 : m.planted + next * 1000;
      }
      q.t = m.at ?? 0;
      if (m.at) this.clock.setTimeout(() => plantDue(id), Math.max(0, m.at - now));
      saveGarden();
    };
    const addPlant = (x, z, f, g, w = 0, meta = {}, n = 0, o = '') => {
      if (this.state.plants.size >= PLANT.max) { // 넘으면 오래된 것부터 사라진다 (과수원 나무는 빼고: 관리소에서만 없앤다)
        const old = [...this.state.plants].find(([, e]) => !inOrchard(fromCm(e.x), fromCm(e.z)))?.[0];
        if (old) { this.state.plants.delete(old); this.plantDue.delete(old); }
      }
      const q = new Plant();
      q.x = x;
      q.z = z;
      q.f = f;
      q.g = g;
      q.w = w;
      q.n = plantKind(f) === 'fruit' && g >= 2 ? Math.min(PLANT.fruits, n) : 0;
      q.t = meta.at ?? 0;
      q.o = o;
      const id = String(++this.plantId);
      this.state.plants.set(id, q);
      this.plantDue.set(id, meta);
      if (meta.at) this.clock.setTimeout(() => plantDue(id), Math.max(0, meta.at - Date.now()));
      return id;
    };
    // 저장해 둔 것 다시 심기 (꺼져 있던 동안 지난 일은 바로 일어난다)
    for (const e of classes.loadGarden(gardenKey) ?? []) {
      if (!Array.isArray(e) || !plantKind(e[2])) continue;
      const [x, z, f, g, w, at, planted, from, n, o] = e;
      addPlant(x | 0, z | 0, String(f), Math.max(0, Math.min(2, g | 0)), w && at ? 1 : 0, { at: Number(at) || 0, planted: Number(planted) || 0, from: from | 0 }, n == null ? PLANT.fruits : n | 0, String(o ?? '').slice(0, 20)); // 예전 저장(열매 수 없음)은 가득
    }

    // 심기: [구덩이 번호, 심을 것]. 가방의 과일·꽃 하나를 구덩이에 넣고 덮는다. 꽃은 물을 줘야 자라고, 과일은 저절로 자란다
    this.onMessage('plant', (client, msg) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !Array.isArray(msg) || !shovelReady(client)) return;
      const hid = String(msg[0]);
      const key = String(msg[1]); // 가방 열쇠: 심을 것 (파낸 것이면 '심은것@단계')
      const h = this.state.holes.get(hid);
      const kind = plantKind(key);
      if (!h || !kind || !(p.bag.get(key) > 0)) return;
      const { item, g: from } = plantItem(key);
      if (Math.hypot(fromCm(h.x) - fromCm(p.x), fromCm(h.z) - fromCm(p.z)) > DIG_HOLE.reach + 0.3) return;
      if (othersYard(client, fromCm(h.x), fromCm(h.z))) return yardNo(client);
      const orchard = inOrchard(fromCm(h.x), fromCm(h.z));
      if (orchard && kind !== 'fruit') return client.send('homeNo', '과수원에는 과일만 심을 수 있어요');
      if (orchard && [...this.state.plants.values()].some((e) => e.o && e.o === p.name && inOrchard(fromCm(e.x), fromCm(e.z)))) return client.send('homeNo', '과수원 과일나무는 한 사람에 한 그루만 심을 수 있어요. 관리소 계산대에서 내 나무를 확인해요');
      this.state.holes.delete(hid);
      const left = p.bag.get(key) - 1;
      if (left > 0) p.bag.set(key, left); else p.bag.delete(key);
      const now = Date.now();
      const meta = kind === 'fruit' ? { planted: now, from, at: fruitAt(from, 0).next == null ? 0 : now + fruitAt(from, 0).next * 1000 } : {};
      addPlant(h.x, h.z, item, from, 0, meta, PLANT.fruits, orchard ? String(p.name).slice(0, 20) : '');
      saveGarden();
      client.send('planted', kind); // 메인 퀘스트의 꽃씨 심기 단계
    });
    // 과일나무 흔들기: [심은 것 번호]. 다 자란 과일나무는 누구나 흔들어 열매를 떨어뜨린다 (떨어진 것은 PLANT.regrow 초마다 하나씩 다시 열림)
    this.onMessage('shakePlant', (client, id) => {
      id = String(id);
      const p = this.state.players.get(client.sessionId);
      const pl = this.state.plants.get(id);
      if (!p || !pl || plantKind(pl.f) !== 'fruit' || pl.g < 2) return;
      const now = Date.now();
      if (now - (client.userData?.shakeAt ?? 0) < 600) return; // 너무 빠른 연속 흔들기는 무시
      const x = fromCm(pl.x), z = fromCm(pl.z);
      if (Math.hypot(x - fromCm(p.x), z - fromCm(p.z)) > PICK_REACH + 0.8) return;
      client.userData = { ...client.userData, shakeAt: now };
      if (!pl.n) { client.send('plantBare', Math.ceil(Math.max(0, pl.t - now) / 60000)); return; }
      const [lo, hi] = SHAKE_DROP;
      const k = Math.min(pl.n, lo + Math.floor(Math.random() * (hi - lo + 1)));
      pl.n -= k;
      for (let j = 0; j < k; j++) dropNear({ x, z, r: 0.35 }, pl.f, {});
      const m = this.plantDue.get(id);
      if (m && !m.at) { m.at = now + PLANT.regrow[speed] * 1000; pl.t = m.at; this.clock.setTimeout(() => plantDue(id), PLANT.regrow[speed] * 1000); }
      saveGarden();
    });
    // 과수원 관리소 계산대에서 과일나무 없애기: [심은 것 번호] (과수원 나무는 삽으로 못 파낸다)
    this.onMessage('orchardCut', (client, id) => {
      id = String(id);
      const p = this.state.players.get(client.sessionId);
      const pl = this.state.plants.get(id);
      if (!p || !pl || !inOrchard(fromCm(pl.x), fromCm(pl.z))) return;
      if (Math.hypot(fromCm(p.x) - ORCHARD_COUNTER.x, fromCm(p.z) - ORCHARD_COUNTER.z) > SHOP_REACH + 0.8) return;
      this.state.plants.delete(id);
      this.plantDue.delete(id);
      saveGarden();
    });
    // 물 주기: [심은 것 번호]. 물뿌리개로 하루에 한 번. 꽃은 물을 주고 PLANT.water 초 뒤에 한 단계 자란다 (다 핀 꽃은 그대로)
    // 활짝 핀 꽃에 물을 줬을 때 대각선 자리에 오늘 물을 준 활짝 핀 꽃이 있으면, 두 꽃이 만드는 네모의 빈 모서리에 새싹이 난다 (교배)
    this.onMessage('water', (client, id) => {
      id = String(id);
      const p = this.state.players.get(client.sessionId);
      const pl = this.state.plants.get(id);
      if (!p || !pl || !hasTool(p, 'can') || plantKind(pl.f) !== 'flower') return;
      if (Math.hypot(fromCm(pl.x) - fromCm(p.x), fromCm(pl.z) - fromCm(p.z)) > WATER_REACH + 0.6) return;
      if (pl.w) { client.send('watered', [id, 0]); return; } // 오늘은 이미 줬다
      pl.w = 1;
      client.send('watered', [id, 1]);
      const m = this.plantDue.get(id) ?? {};
      m.at = Date.now() + PLANT.water[speed] * 1000;
      this.plantDue.set(id, m);
      this.clock.setTimeout(() => plantDue(id), PLANT.water[speed] * 1000);
      if (pl.g >= 2) {
        for (const [oid, o] of this.state.plants) {
          if (o === pl || o.g < 2 || !o.w || plantKind(o.f) !== 'flower') continue;
          if (Math.abs(Math.abs(o.x - pl.x) - 100) > 15 || Math.abs(Math.abs(o.z - pl.z) - 100) > 15) continue; // 대각선 칸 (cm)
          const seed = breedSeed(pl.f, o.f); // 같은 꽃(종류)끼리만
          if (!seed || Math.random() >= BREED.chance) continue;
          // 네모의 남은 두 모서리 중 빈 곳 (구덩이·심은 것이 없고 팔 수 있는 땅)
          const corners = [[pl.x, o.z], [o.x, pl.z]].filter(([cx, cz]) => {
            // 마당 꽃은 같은 마당 안에만 새싹이 난다
            const yard = zoneAt(fromCm(pl.x), fromCm(pl.z));
            if (!groundKind(fromCm(cx), fromCm(cz), yard) || (yard && (zoneAt(fromCm(cx), fromCm(cz)) !== yard || this.houseAt(fromCm(cx), fromCm(cz))))) return false;
            for (const q of this.state.plants.values()) if (Math.hypot(q.x - cx, q.z - cz) < 50) return false;
            for (const h of this.state.holes.values()) if (Math.hypot(h.x - cx, h.z - cz) < 50) return false;
            return true;
          });
          if (!corners.length) continue;
          const [cx, cz] = corners[Math.floor(Math.random() * corners.length)];
          addPlant(cx, cz, seed, 0);
          this.broadcast('bred', [cx, cz, seed, oid, id]);
          break; // 한 번 물 줄 때 새싹은 하나
        }
      }
      saveGarden();
    });
    // 파내기: [심은 것 번호]. 삽으로 파서 가방에 넣고(자란 단계 그대로), 그 자리는 구덩이가 된다 (다른 곳에 다시 심을 수 있다)
    this.onMessage('unplant', (client, id) => {
      const p = this.state.players.get(client.sessionId);
      const pl = this.state.plants.get(String(id));
      if (!p || !pl || !shovelReady(client)) return;
      if (Math.hypot(fromCm(pl.x) - fromCm(p.x), fromCm(pl.z) - fromCm(p.z)) > DIG_HOLE.reach + 0.3) return;
      if (othersYard(client, fromCm(pl.x), fromCm(pl.z))) return yardNo(client);
      if (inOrchard(fromCm(pl.x), fromCm(pl.z))) return client.send('homeNo', '과수원 나무는 삽으로 못 파내요. 과수원 관리소 계산대에서 없앨 수 있어요');
      const key = pl.g > 0 ? `${pl.f}@${pl.g}` : pl.f;
      const have = p.bag.get(key) ?? 0;
      if (bagRoom(p.bag, key, p.bl) <= 0) return;
      this.state.plants.delete(String(id));
      this.plantDue.delete(String(id));
      saveGarden();
      p.bag.set(key, have + 1);
      const h = new Hole();
      h.x = pl.x;
      h.z = pl.z;
      h.k = groundKind(fromCm(pl.x), fromCm(pl.z)) ?? 'grass';
      this.state.holes.set(String(++this.holeId), h);
    });
    this.onMessage('fill', (client, id) => {
      const p = this.state.players.get(client.sessionId);
      const h = this.state.holes.get(String(id));
      if (!p || !h || !shovelReady(client)) return;
      if (Math.hypot(fromCm(h.x) - fromCm(p.x), fromCm(h.z) - fromCm(p.z)) > DIG_HOLE.reach + 0.3) return;
      if (othersYard(client, fromCm(h.x), fromCm(h.z))) return yardNo(client);
      this.state.holes.delete(String(id));
    });
    // ── 곡괭이 ──
    // 바위 찍기: [바위 번호]. 찍을 때마다 돌이 하나 바위 옆(찍은 쪽)에 떨어진다 (가끔 반짝이는 돌).
    // ROCK_HP 번 찍으면 바위가 깨져 사라지고, ROCK_REGROW 초 뒤 다시 생긴다
    this.onMessage('mine', (client, i) => {
      const p = this.state.players.get(client.sessionId);
      if (p && hasTool(p, 'pickaxe')) this.mineBy(client, p, i);
    });
    this.mineBy = (client, p, i, o = '') => {
      i = Number(i);
      const r = WORLD.rocks[i];
      if (!p || !r || !Number.isInteger(i) || this.state.rocksGone.has(String(i))) return;
      const px = fromCm(p.x);
      const pz = fromCm(p.z);
      if (Math.hypot(r.x - px, r.z - pz) > r.r + MINE_REACH) return;
      const now = Date.now();
      if (now - (client.userData?.mineAt ?? 0) < 400) return; // 너무 빠른 연속 찍기는 무시
      client.userData = { ...client.userData, mineAt: now };
      const hp = (this.rockHp.get(i) ?? ROCK_HP) - 1;
      if (!o) { this.daily(client.sessionId, 'mine'); this.runeLife(client, p, 'mine'); }
      this.broadcast('rockHit', [client.sessionId, i, hp]); // 모두의 화면에서 바위가 흔들리고 조각이 튄다
      // 돌: 찍은 사람의 왼쪽이나 오른쪽 옆 바위 둘레에 툭 (정면이면 발밑에 깔려 안 보인다 · 갈 수 없는 곳은 피함)
      const base = Math.atan2(px - r.x, pz - r.z);
      let x = r.x + Math.sin(base + 1) * (r.r + 0.4);
      let z = r.z + Math.cos(base + 1) * (r.r + 0.4);
      for (let tries = 0; tries < 10; tries++) {
        const a = base + (Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 0.7);
        const d = r.r + 0.3 + Math.random() * 0.4;
        const tx = r.x + Math.sin(a) * d;
        const tz = r.z + Math.cos(a) * d;
        if (!isBlocked(tx, tz, 0.15)) { x = tx; z = tz; break; }
      }
      // 찍을 때마다 하나: 금광석 · 철광석 (ORE_ODDS) → 반짝이는 돌 → 그 바위 돌멩이. 돌 곡괭이는 광석·반짝이는 돌이 더 잘 나온다
      const grade = upList(p.up).includes('pickaxe') ? 'stone' : 'wood';
      const roll = Math.random();
      const ore = ORE_ODDS[grade];
      const got = roll < ore.goldore ? 'goldore' : roll < ore.goldore + ore.ironore ? 'ironore' : Math.random() < SHINY_ODDS[grade] ? 'shinystone' : rockStone(i).id;
      this.state.drops.get(this.putDrop(x, z, got)).o = o;
      if (hp > 0) { this.rockHp.set(i, hp); return; }
      // 깨짐: 바위가 사라지고, 한참 뒤 다시 생긴다
      this.rockHp.delete(i);
      this.state.rocksGone.set(String(i), 1);
      ROCKS_GONE.add(i);
      this.clock.setTimeout(() => {
        this.state.rocksGone.delete(String(i));
        ROCKS_GONE.delete(i);
      }, ROCK_REGROW * 1000);
    };

    // 꽃 자리 상태 (flowersGone 값): 1 빈 자리 · 2 씨앗 · 3 풀 · 없음 = 활짝 핀 꽃. 숲 버섯·늪 풀(f.m)은 예전처럼 같은 자리에 다시 난다 (값 1)
    // 꽃(f.m 없음)은 꺾으면 그 자리가 비고, 같은 종류(c)의 다른 빈 자리에 씨앗이 떨어져 풀 → 꽃으로 자란다 (FLOWER_REGROW 초에 걸쳐)
    // 옮겨 필 빈 자리가 있도록 처음에 종류마다 넷에 하나는 비워 둔다
    const flowerIdx = WORLD.flowers.map((f, i) => i).filter((i) => !WORLD.flowers[i].m);
    for (const i of flowerIdx) if (Math.random() < 0.25) this.state.flowersGone.set(String(i), 1);
    const growFlower = (from) => {
      const c = WORLD.flowers[from].c;
      const empty = flowerIdx.filter((i) => i !== from && WORLD.flowers[i].c === c && this.state.flowersGone.get(String(i)) === 1);
      const key = String(empty.length ? empty[Math.floor(Math.random() * empty.length)] : from);
      this.state.flowersGone.set(key, 2);
      this.clock.setTimeout(() => this.state.flowersGone.set(key, 3), (FLOWER_REGROW / 3) * 1000);
      this.clock.setTimeout(() => this.state.flowersGone.delete(key), FLOWER_REGROW * 1000);
    };
    // 꽃 꺾기 (학생·고양이 공통). 이미 꺾였거나 아직 안 핀 자리면 false
    this.pluckFlower = (i) => {
      const key = String(i);
      if (this.state.flowersGone.has(key)) return false;
      this.state.flowersGone.set(key, 1);
      if (WORLD.flowers[i].m) this.clock.setTimeout(() => this.state.flowersGone.delete(key), FLOWER_REGROW * 1000);
      else growFlower(i);
      return true;
    };
    // 꽃 꺾기: [꽃 번호 (WORLD.flowers)]. 가까이 있으면 그 색 꽃 하나를 가방에 넣는다 (다시 필 때까지 못 꺾는다)
    this.onMessage('pickFlower', (client, i) => {
      const p = this.state.players.get(client.sessionId);
      const f = WORLD.flowers[Number(i)];
      if (!p || !f || this.state.flowersGone.has(String(Number(i)))) return;
      const now = Date.now();
      if (now - (client.userData?.flowerAt ?? 0) < 500) return;
      if (Math.hypot(fromCm(p.x) - f.x, fromCm(p.z) - f.z) > PICK_FLOWER_REACH + 0.4) return;
      const item = flowerSpotItem(f); // 꽃 (숲 버섯 자리면 버섯)
      const have = p.bag.get(item) ?? 0;
      if (bagRoom(p.bag, item, p.bl) <= 0) return;
      client.userData = { ...client.userData, flowerAt: now };
      this.pluckFlower(Number(i));
      p.bag.set(item, have + 1);
      this.daily(client.sessionId, 'flower');
      this.runeLife(client, p, 'flower');
    });

    // 떨어진 과일·목재 줍기: [번호]. 가까이 있을 때만 가방에 넣는다
    this.onMessage('grab', (client, id) => {
      const p = this.state.players.get(client.sessionId);
      const d = this.state.drops.get(String(id));
      if (!p || !d) return;
      if (d.o && !d.o.split(',').includes(client.sessionId)) return; // 몬스터 부산물: 그 몬스터를 때린 학생만
      if (Math.hypot(fromCm(p.x) - fromCm(d.x), fromCm(p.z) - fromCm(d.z)) > GRAB_REACH + 0.4) return;
      const bd = dgBoxDiff(d.f);
      if (bd >= 0) { this.openDgBox(client, p, String(id), bd); return; } // 애기곰 보상 상자
      const tier = giftTier(d.f);
      if (tier >= 0) { // 선물 상자: 열면 상자 색(등급)에 맞는 돈이나 물건 하나 (rollGift)
        const hall = buildLevel(this.village, 'townhall');
        const g = rollGift(tier, Math.random, hall); // 마을회관 레벨이 높을수록 상자에 든 게 많다
        let n = g.n;
        if (g.kind === 'money') p.c = Math.min(MONEY_MAX, (p.c ?? 0) + n);
        else {
          n = Math.min(n, bagRoom(p.bag, g.item, p.bl));
          if (n <= 0) { client.send('gift', ['full', g.item, 0]); return; }
          p.bag.set(g.item, (p.bag.get(g.item) ?? 0) + n);
        }
        this.state.drops.delete(String(id));
        this.dropAt.delete(String(id));
        p.xp += XP.gift;
        client.send('gift', [g.kind, g.item, n, tier, hall]);
        return;
      }
      const have = p.bag.get(d.f) ?? 0;
      const count = d.n || 1;
      const take = Math.min(count, bagRoom(p.bag, d.f, p.bl)); // 가방에 들어가는 만큼만, 나머지는 땅에 남는다
      if (take <= 0) return;
      const key = String(id);
      const tossed = this.tossed.has(key);
      if (take < count) d.n = count - take;
      else { this.state.drops.delete(key); this.dropAt.delete(key); this.tossed.delete(key); }
      p.bag.set(d.f, have + take);
      // 누가 가방에서 버린 것을 주우면 경험치가 없다: 버렸다 주웠다 되풀이하면 경험치가 끝없이 올랐다 (2026-12-01)
      // 과일도 주울 때는 경험치가 없다 (2026-12-01 선생님 요청)
      if (!tossed && !FRUITS.includes(d.f)) p.xp += huntXp(gatherXp('grab', d.f, levelOf(p.xp).lv, inField(fromCm(p.x), fromCm(p.z))), p); // 주운 것(목재·돌)이 희귀할수록 · 높은 레벨 사냥터 것일수록 많이 (gatherXp)
      if (!tossed) this.daily(client.sessionId, 'grab', take);
    });

    // 선물 풍선 터뜨리기: [풍선 번호]. 새총을 가진 학생이 풍선 아래 땅에서 BALLOON.range 안에 있으면 팡! 선물 상자가 그 아래로 떨어진다
    this.onMessage('pop', (client, id) => {
      const p = this.state.players.get(client.sessionId);
      const b = this.state.balloons.get(String(id));
      if (!p || !b || !hasTool(p, 'slingshot')) return;
      const now = Date.now();
      if (now - (client.userData?.popAt ?? 0) < 500) return;
      client.userData = { ...client.userData, popAt: now };
      const at = balloonAt({ x0: fromCm(b.x0), z0: fromCm(b.z0), x1: fromCm(b.x1), z1: fromCm(b.z1) }, b.u / 10000);
      if (Math.hypot(at.x - fromCm(p.x), at.z - fromCm(p.z)) > BALLOON.range + 3) return;
      this.state.balloons.delete(String(id));
      stBump(p, 'balloon'); // 칭호 기록
      // 상자가 떨어질 자리: 풍선 바로 아래가 물·나무 같은 막힌 곳이면 쏜 학생 쪽으로 조금씩 당긴다
      let gx = at.x;
      let gz = at.z;
      for (let k = 0; k < 20 && isBlocked(gx, gz, 0.3); k++) { gx += (fromCm(p.x) - gx) * 0.15; gz += (fromCm(p.z) - gz) * 0.15; }
      this.putDrop(gx, gz, giftId(b.g), -1, DROP_LIFE * 3); // 선물은 오래 남겨 둔다
      this.broadcast('pop', [String(id), toCm(at.x), toCm(at.y), toCm(at.z), client.sessionId]);
    });

    // 과일 먹기: [과일 이름]. 가방에서 하나 뺀다 (체력은 화면이 세므로 화면이 채운다)
    this.onMessage('eat', (client, item) => {
      const p = this.state.players.get(client.sessionId);
      const pot = typeof item === 'string' && Object.hasOwn(POTION_BY_ID, item); // 약국 물약도 같은 길로 마신다
      if (p && inAbyss(fromCm(p.x), fromCm(p.z))) return; // 지하 던전에서는 가방의 먹을 것·물약을 쓰지 못한다 (카드로만 키운다)
      if (!p || !(FRUITS.includes(item) || WILD_FRUITS.includes(item) || Object.hasOwn(FRUIT_HEAL, item) || pot) || !(p.bag.get(item) > 0)) return; // 도토리·머루·블루베리·늪 연근·선인장 열매도 먹을 수 있다
      const now = Date.now();
      if (now - (client.userData?.eatAt ?? 0) < 400) return;
      if (pot && now - (client.userData?.drinkAt ?? 0) < POTION_CD - 300) return; // 물약은 한동안 한 병만 (화면과 조금 어긋나도 되게 여유)
      client.userData = { ...client.userData, eatAt: now, ...(pot ? { drinkAt: now } : {}) };
      const n = p.bag.get(item) - 1;
      if (n > 0) p.bag.set(item, n); else p.bag.delete(item);
      this.broadcast('ate', [client.sessionId, item], { except: client }); // 친구 화면: 먹는 동작 손에 든 그림
    });

    // 가방 물건 버리기: 물건 id 또는 [물건 id, 개수]. 그만큼을 한 덩이로 내 발 옆 땅에 놓는다 (모양은 한 개일 때와 같고, 주우면 개수만큼 들어온다.
    // 누구나 주울 수 있고 DROP_LIFE 뒤 사라짐). 버린 것을 주우면 경험치는 없다 (tossed)
    this.onMessage('toss', (client, msg) => {
      const p = this.state.players.get(client.sessionId);
      const item = Array.isArray(msg) ? msg[0] : msg;
      if (!p || typeof item !== 'string' || !(p.bag.get(item) > 0)) return;
      const count = Math.max(1, Math.min(p.bag.get(item), Array.isArray(msg) ? Math.floor(Number(msg[1])) || 1 : 1));
      const now = Date.now();
      if (now - (client.userData?.tossAt ?? 0) < 200) return;
      client.userData = { ...client.userData, tossAt: now };
      const px = fromCm(p.x);
      const pz = fromCm(p.z);
      let x = px;
      let z = pz;
      for (let tries = 0; tries < 8; tries++) { // 발밑이면 캐릭터에 가려 안 보이니 옆으로 (갈 수 없는 곳은 피함)
        const a = Math.random() * Math.PI * 2;
        const tx = px + Math.sin(a) * 0.6;
        const tz = pz + Math.cos(a) * 0.6;
        if (!isBlocked(tx, tz, 0.15)) { x = tx; z = tz; break; }
      }
      const n = p.bag.get(item) - count;
      if (n > 0) p.bag.set(item, n); else p.bag.delete(item);
      const id = this.putDrop(x, z, item);
      if (count > 1) this.state.drops.get(id).n = count;
      this.tossed.add(id);
    });

    // 전직은 Lv10 전직 퀘스트: 작업대에서 직업 무기를 만들면 그 직업이 된다 (server/shop.js make). 정한 뒤에는 마을회관 창구에서 돈을 내고 바꾼다 (server/jobchange.js)

    // 몬스터를 쓰러뜨림: 몬스터는 화면이 판정하므로 서버는 얼마나 자주 오는지만 본다
    // (한꺼번에 3마리까지, 그 뒤로는 2초에 1마리꼴로만 쳐 준다)
    // 경험치는 몬스터 종류·레벨마다 (killXp: 나보다 많이 낮은 몬스터는 덜 줌, 모르는 종류면 XP.monster)
    // { kind, lv } 로 오고, 예전 화면은 종류 글자만 보낸다 (그때는 그 종류의 기본 레벨)
    // id 가 있는 몬스터(광장·들판 일반 몬스터)는 함께 싸운 사람 모두에게 기여도대로 나눈다 (shareXp)
    this.onMessage('kill', (client, msg) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const now = Date.now();
      const kind = typeof msg === 'string' ? msg : msg?.kind;
      const lv = Number.isFinite(msg?.lv) ? msg.lv : undefined;
      const known = typeof kind === 'string' && Object.hasOwn(MONSTERS, kind);
      const id = monId(msg?.id);
      if (id?.[0] === 'a') { if (known) this.abyss.kill(id, client.sessionId); return; } // 지하 던전: 점수 · 문 열기만 센다 (바깥 경험치·부산물 없음)
      if (id?.[0] === 'u') { if (known) this.rush.kill(id, client.sessionId); return; } // 몬스터 러시: 라운드 진행만 센다 (경험치·부산물 없음 · 보상은 라운드를 깬 것으로)
      // 던전 몬스터: 판이 받아 준 처치(아직 안 쓰러졌고, 열린 구역이고, 그 판 사람)만 쳐 준다. 판이 한 마리에 한 번만 받으므로
      // 빠르기 제한은 걸지 않는다 (범위 공격으로 여럿을 한꺼번에 잡으면 처치가 버려져 문이 안 열리고 보스 보상이 안 나오던 것)
      const dgId = id?.[0] === 'd';
      if (dgId && (!known || !this.dungeon.kill(id, client.sessionId))) return;
      if (!dgId) {
        const u = client.userData ?? {};
        const b = Math.min(3, (u.killB ?? 3) + (now - (u.killAt ?? now)) / 2000);
        client.userData = { ...u, killAt: now, killB: Math.max(0, b - 1) };
        if (b < 1) return;
      }
      // 부산물이 떨어질 자리: 화면이 알려 준 몬스터 자리 (쓰러뜨린 학생에게서 너무 멀면 그 학생 발치)
      const mx = fromCm(Number(msg?.x));
      const mz = fromCm(Number(msg?.z));
      const near = Number.isFinite(mx) && Number.isFinite(mz) && Math.hypot(mx - fromCm(p.x), mz - fromCm(p.z)) < 15;
      const at = near ? { x: mx, z: mz } : { x: fromCm(p.x), z: fromCm(p.z) };
      const killDist = Number.isFinite(mx) && Number.isFinite(mz) ? Math.hypot(mx - fromCm(p.x), mz - fromCm(p.z)) : NaN; // 마지막 한 대를 친 자리와 몬스터 사이 (m)
      // Lv 40 스킬 퀘스트: 처치를 알린 화면이 본 것 q: [둘레 몬스터 수, 걸려 있던 상태 이상 비트, 그 단계의 버프가 켜져 있었나, 백어택으로 끝냈나] (server/job2.js job2Kill)
      const q4 = Array.isArray(msg?.q) ? msg.q.slice(0, 4).map((v) => (Number.isFinite(v) ? Math.max(0, Math.min(99, Math.floor(v))) : 0)) : [];
      const seen = { crowd: q4[0] ?? 0, ail: q4[1] ?? 0, buff: !!q4[2], back: !!q4[3] && !msg?.m };
      const dgMul = id?.[0] === 'd' ? this.dungeon.xpMul(id) : 1;
      const dgDiff = id?.[0] === 'd' ? this.dungeon.diffOf(id) : -1;
      const dgKind = id?.[0] === 'd' ? this.dungeon.kindOf(id) : -1; // 어느 던전 보스인지 (보상 상자 종류) // 던전 보스: 난이도마다 부산물·보상 상자가 다르다 // 던전 몬스터: 정예·함께 들어간 사람 수만큼 경험치도 많다 (체력이 그만큼 많아서)
      if (id && known) {
        if (this.monKilled.get(id) > now - MON_KILL_DUP) return; // 둘이 거의 같이 막타를 쳤다: 한 번만 나눈다
        this.monKilled.set(id, now);
        const f = this.monFight.get(id);
        this.monFight.delete(id);
        if (f) {
          const cut = new Map([...f.dealt].map(([sid, d]) => [sid, d > 0 ? Math.max(0.1, d - (f.over.get(sid) ?? 0)) : 0])); // 실제로 깎은 체력 (남은 체력을 넘친 피해는 뺀다)
          const got = shareXp((sid) => killXp(kind, lv, levelOf(this.state.players.get(sid)?.xp ?? 0).lv) * dgMul, cut, f.taken);
          for (const [sid, xp] of got) { const q = this.state.players.get(sid); if (q) q.xp += huntXp(xp * this.party.bonus(sid).xp + (xp / shareBonus(got.size)) * this.healer.xpAdd(sid), q); } // 둘레에 파티 친구가 있으면 더
          // 부산물: 그 몬스터를 한 번이라도 때린 학생(피해를 준 학생)마다 따로 굴려 땅에 떨어뜨리고, 때린 학생들만 주울 수 있다
          const hitters = [...f.dealt.keys()].filter((sid) => f.dealt.get(sid) > 0);
          if (!hitters.includes(client.sessionId)) hitters.push(client.sessionId);
          this.dropLoot(kind, at, hitters, dgDiff, dgKind);
          // 스킬 퀘스트도 함께 잡은 학생 모두에게 (패시브 퀘스트는 그 몬스터와 싸우며 자기가 주고받은 몫만큼)
          for (const sid of got.keys()) this.daily(sid, 'mon', 1, [kind, lv, id]);
          for (const sid of got.keys()) questKill(this.state.players.get(sid), kind, lv, { dealt: f.dealt.get(sid) ?? 0, taken: f.taken.get(sid) ?? 0, crit: f.crits.get(sid) ?? 0, critDmg: f.critDmg.get(sid) ?? 0, dodge: f.dodges.get(sid) ?? 0, blessed: this.healer.blessed(sid) ? 1 : 0 });
          // 2차 전직 퀘스트 (숲·늪 몬스터만, server/job2.js): 마지막 한 대를 친 학생만 거리(먼 과녁·물러서지 않기)를 잰다
          const top = Math.max(0, ...f.taken.values()), topDealt = Math.max(0, ...cut.values());
          for (const sid of got.keys()) this.job2Kill(sid, { id, dealt: cut.get(sid) ?? 0, taken: f.taken.get(sid) ?? 0, top, topDealt, killer: sid === client.sessionId && !msg?.m, dist: sid === client.sessionId ? killDist : NaN, t0: f.t0, now, crit: f.crits.get(sid) ?? 0, dodge: f.dodges.get(sid) ?? 0, mine: sid === client.sessionId, ...seen });
          if (got.size) { this.partyShare(kind, lv, got.keys(), dgMul); return; }
        }
      }
      p.xp += huntXp((known ? killXp(kind, lv, levelOf(p.xp).lv) * dgMul : XP.monster) * this.party.bonus(client.sessionId).xp * feastXp(this.village?.donate) + (known ? killXp(kind, lv, levelOf(p.xp).lv) * dgMul : 0) * this.healer.xpAdd(client.sessionId), p); // 마을 잔치 중이면 더 (shared/donate.js)
      if (known) { this.dropLoot(kind, at, [client.sessionId], dgDiff, dgKind); questKill(p, kind, lv, { blessed: this.healer.blessed(client.sessionId) ? 1 : 0 }); this.daily(client.sessionId, 'mon', 1, [kind, lv, id]); this.partyShare(kind, lv, [client.sessionId], dgMul); }
      if (known && id) this.job2Kill(client.sessionId, { id, dealt: 1, taken: 0, top: 0, killer: true, dist: killDist, t0: now, now, mine: true, ...seen }); // 싸움 기록 없이 한 번에 쓰러뜨림
    });
    // 몬스터 피해 나누기: 몬스터는 각자 화면이 움직이므로, 누가 때린 피해(그 화면에서 굴린 값)를 모두에게 그대로 전해
    // 모든 화면에서 체력이 같게 깎이도록 한다. 서버는 기여도(준 피해·받은 피해)를 세어 쓰러뜨리면 경험치를 나눈다
    // monHit: [몬스터 id, 때린 자리 x, z(cm), 피해 ×10, 맞힘(0 빗나감 · 1 보통 · 2 치명타)] · monHurt: [몬스터 id, 받은 피해 ×10]
    // monDodge: 몬스터 id (그 몬스터 공격을 구르기·회피로 피함) · mpUse: 쓴 마나 (들판·던전에서, 1초쯤마다 모아서)
    this.monFight = new Map(); // 몬스터 id → { dealt: Map(sid → 피해), over: Map(sid → 그 가운데 남은 체력을 넘친 피해), taken: Map(sid → 피해), crits: Map(sid → 치명타 횟수), critDmg: Map(sid → 치명타 피해), dodges: Map(sid → 피한 횟수), at: 마지막으로 맞은 시각 }
    this.monKilled = new Map(); // 몬스터 id → 쓰러뜨린 시각 (같은 몬스터를 두 번 나누지 않게)
    const fightOf = (id, now) => {
      let f = this.monFight.get(id);
      if (!f || now - f.at > forgetOf(id)) { f = { dealt: new Map(), over: new Map(), taken: new Map(), crits: new Map(), critDmg: new Map(), dodges: new Map(), at: now, t0: now }; this.monFight.set(id, f); } // t0: 싸움을 시작한 시각 (2차 전직 퀘스트: 5초 안에 · 보스 싸움 동안 쓰러졌나) // 오래 안 맞으면 몬스터 체력도 다시 차므로 처음부터
      return f;
    };
    this.onMessage('monHit', (client, m) => {
      if (!Array.isArray(m) || !this.state.players.has(client.sessionId)) return;
      const id = monId(m[0]);
      const [x, z, d10, k] = m.slice(1).map(Number);
      if (!id || ![x, z, d10, k].every(Number.isFinite)) return;
      const dmg = Math.max(0, Math.min(id === RAID_ID ? RAID_HIT_MAX : MON_HIT_MAX, d10 / 10));
      if (id === RAID_ID && !(dmg > 0 ? this.raid.hit(client.sessionId, dmg) : k && this.raid.stun(client.sessionId, Number(m[5]) / 100))) return; // 레이드 보스: 서버 체력에서 깎거나 (피해 0) 기절 (레이드 안 학생 것만)
      const now = Date.now();
      const f = fightOf(id, now);
      f.at = now;
      if (dmg > 0) f.dealt.set(client.sessionId, (f.dealt.get(client.sessionId) ?? 0) + dmg);
      const over = Math.max(0, Math.min(dmg, (Number(m[11]) || 0) / 10)); // 남은 체력을 넘친 피해: 마지막 한 대가 아무리 세도 깎은 만큼만 기여로 친다
      if (over > 0) f.over.set(client.sessionId, (f.over.get(client.sessionId) ?? 0) + over);
      if (dmg > 0) this.mercTeam.hunt(client.sessionId, id); // 사냥하는 중: 용병이 함께 싸우자고 할 수 있다
      if (dmg > 0 && k === 2) { // 궁수 패시브 퀘스트 (매의 눈: 치명타 횟수 · 급소 저격: 치명타 피해)
        f.crits.set(client.sessionId, (f.crits.get(client.sessionId) ?? 0) + 1);
        f.critDmg.set(client.sessionId, (f.critDmg.get(client.sessionId) ?? 0) + dmg);
      }
      const st = Math.max(0, Math.min(150, Math.round(Number(m[5]) || 0))); // 움찔해 공격이 늦어지거나 기절하는 시간(1/100초, 대검 묵직한 날 · 파쇄참 1.5초). 없으면 0
      // 화상 (STATUS.burn): 양수면 이 한 대로 화상이 걸림(1/10초, 8초까지) · -1 이면 이 피해가 화상 피해 한 번 (밀리지 않음). 없으면 0
      const bn = Math.round(Number(m[6]) || 0), burn = bn === -1 ? -1 : Math.max(0, Math.min(80, bn));
      if (dmg > 0 && k && burn !== -1) { const p = this.state.players.get(client.sessionId); questHit(p, TOOLS[p.t]); this.job2.tell(client, p, job2Hit(p, id, dmg)); } // 강타 퀘스트: 몽둥이로 맞힌 수 · Lv 40 스킬 퀘스트: 2차 무기로 맞힌 수 · 한 대로 크게 깎기
      // 공격 속성 번호 (ELEMENTS 순서, 0 노말): 다른 화면이 피해 숫자를 그 속성 색으로 그린다
      const e7 = Math.round(Number(m[7]) || 0), el = e7 > 0 && e7 < ELEM_COUNT ? e7 : 0; // 없는 번호는 노말
      // 빙결 (STATUS.freeze): 이 한 대로 얼어붙은 시간 (1/10초, 한기를 배운 빙결술사의 FREEZE_MAX 초까지). 없으면 0
      const fz = Math.max(0, Math.min(FREEZE_MAX * 10, Math.round(Number(m[8]) || 0)));
      // 감전 (STATUS.shock): 이 한 대로 감전된 시간 (1/10초, 5초까지). 없으면 0
      const sk = Math.max(0, Math.min(50, Math.round(Number(m[9]) || 0)));
      // 묶임 (사냥꾼 덫): 이 한 대로 꼼짝 못 하는 시간 (1/10초, 5초까지). 없으면 0
      const bd = Math.max(0, Math.min(50, Math.round(Number(m[10]) || 0)));
      const tail = [st, burn, el, fz, sk, bd];
      while (tail.length && !tail.at(-1)) tail.pop(); // 뒤의 0 은 보내지 않는다
      this.broadcast('monHit', [client.sessionId, id, Math.round(x), Math.round(z), Math.round(dmg * 10), k === 2 ? 2 : k ? 1 : 0, ...tail], { except: client });
    });
    // 사냥개 (사냥꾼): 이름 짓기 · 개 주인 화면이 0.1초마다 보내는 개 자리 [x cm, z cm, 방향 byte, 동작, 체력 %] 를 같은 맵 친구들에게 전한다
    // 털색·이름 고르기 [털색 0~, 이름] (처음 켤 때 · 스킬 창에서 바꿀 때) · 켜고 끄기 (털색을 골라야 켤 수 있음)
    this.onMessage('dogSet', (client, d) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || p.j2 !== 'hunt' || !Array.isArray(d) || !Number.isInteger(d[0]) || d[0] < 0 || d[0] >= DOG_COATS || typeof d[1] !== 'string') return;
      p.dog = cleanDog(d[1]);
      p.dg = (p.dg & DOG_ON) | (d[0] + 1);
    });
    this.onMessage('dogOn', (client, on) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || p.j2 !== 'hunt' || dogCoat(p.dg) < 0) return;
      p.dg = (p.dg & 7) | (on ? DOG_ON : 0);
    });
    // 사냥매 (사냥꾼 Lv 40 패시브): 깃털 색·이름 고르기 · 켜고 끄기 · 내리꽂는 자리 [x cm, z cm] 를 같은 맵 친구들에게
    const hawkOwner = (client) => { const p = this.state.players.get(client.sessionId); return p && p.j2 === 'hunt' && knowsSkill('hawk', p.sk, p.job, levelOf(p.xp).lv, p.j2) ? p : null; };
    this.onMessage('hawkSet', (client, d) => {
      const p = hawkOwner(client);
      if (!p || !Array.isArray(d) || !Number.isInteger(d[0]) || d[0] < 0 || d[0] >= HAWK_COATS || typeof d[1] !== 'string') return;
      p.hw = cleanDog(d[1], HAWK_NAME);
      p.hk = (p.hk & DOG_ON) | (d[0] + 1);
    });
    this.onMessage('hawkOn', (client, on) => {
      const p = hawkOwner(client);
      if (p && dogCoat(p.hk) >= 0) p.hk = (p.hk & 7) | (on ? DOG_ON : 0);
    });
    this.onMessage('hawkDive', (client, d) => {
      const p = hawkOwner(client);
      if (!p || !dogOn(p.hk) || !Array.isArray(d) || d.length !== 2 || !d.every(Number.isFinite) || Math.hypot(d[0] - p.x, d[1] - p.z) > 2500) return;
      const onMap = (q) => q && mapKey(fromCm(q.x), fromCm(q.z), inField(fromCm(q.x), fromCm(q.z)));
      const here = onMap(p), msg = [client.sessionId, Math.round(d[0]), Math.round(d[1])];
      for (const c of this.clients) if (c !== client && onMap(this.state.players.get(c.sessionId)) === here) c.send('hawkDive', msg);
    });
    this.onMessage('dogSync', (client, d) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || p.j2 !== 'hunt' || !dogOn(p.dg) || !Array.isArray(d) || d.length !== 5 || !d.every(Number.isFinite)) return;
      // 개는 주인 곁에만 있다 (멀리 떨어진 자리를 보내면 버림: 서버 cm 단위)
      if (Math.hypot(d[0] - p.x, d[1] - p.z) > 2500) return;
      const onMap = (q) => q && mapKey(fromCm(q.x), fromCm(q.z), inField(fromCm(q.x), fromCm(q.z)));
      const here = onMap(p);
      const msg = [client.sessionId, ...d.map((v) => Math.round(v))];
      for (const c of this.clients) if (c !== client && onMap(this.state.players.get(c.sessionId)) === here) c.send('dogSync', msg);
    });
    this.onMessage('monHurt', (client, m) => {
      if (!Array.isArray(m) || !this.state.players.has(client.sessionId)) return;
      const id = monId(m[0]);
      const dmg = Math.max(0, Math.min(MON_HURT_MAX, Number(m[1]) / 10));
      if (!id || !(dmg > 0)) return;
      const f = fightOf(id, Date.now());
      f.taken.set(client.sessionId, (f.taken.get(client.sessionId) ?? 0) + dmg);
      job2Hurt(this.state.players.get(client.sessionId), id); // 2차 전직 퀘스트 '맞지 않기'는 처음부터
    });
    // 도적 패시브 퀘스트(그림자 몸놀림): 몬스터 공격을 피함. 몬스터 공격은 1초에 몇 번 안 되므로 너무 잦으면 무시
    this.dodgeAt = new Map(); // sid → 마지막으로 센 시각
    this.onMessage('monDodge', (client, m) => {
      if (!this.state.players.has(client.sessionId)) return;
      const id = monId(m);
      const now = Date.now();
      if (!id || now - (this.dodgeAt.get(client.sessionId) ?? 0) < DODGE_GAP) return;
      this.dodgeAt.set(client.sessionId, now);
      const f = fightOf(id, now);
      f.dodges.set(client.sessionId, (f.dodges.get(client.sessionId) ?? 0) + 1);
    });
    // 마법사 패시브 퀘스트(마나의 샘): 들판·던전에서 쓴 마나 (MP_USE_MAX 넘게 한꺼번에 오면 거기까지만)
    this.mpAt = new Map(); // sid → 마지막으로 받은 시각
    this.onMessage('mpUse', (client, m) => {
      const p = this.state.players.get(client.sessionId);
      const n = Number(m);
      const now = Date.now();
      if (!p || !(n > 0) || now - (this.mpAt.get(client.sessionId) ?? 0) < MP_USE_GAP) return;
      this.mpAt.set(client.sessionId, now);
      const x = fromCm(p.x);
      const z = fromCm(p.z);
      if (inField(x, z) || inDungeon(x, z)) questMana(p, Math.min(MP_USE_MAX, n));
      this.job2.tell(client, p, job2Mana(p, Math.min(MP_USE_MAX, n), x, z)); // Lv 40 스킬 퀘스트 (사제): 숲·늪·사막에서 쓴 마나
    });
    // 보스 졸개 소환: 보스는 각자 화면이 움직이므로 쏟으려 한 화면이 알려 오면, 서버가 졸개 이름을 정해 모두에게 같이 전한다
    // (BOSS_SPILL_GAP 안에 또 오면 무시: 여러 화면의 보스가 거의 같이 쏟으려 해도 한 번만) · bossSpill: [보스 id, 종류 번호 셋]
    this.bossSpillAt = new Map(); // 보스 id → 마지막으로 쏟은 시각
    this.minionSeq = 0;
    this.onMessage('bossSpill', (client, m) => {
      if (!Array.isArray(m) || !this.state.players.has(client.sessionId)) return;
      const id = monId(m[0]);
      const kinds = m.slice(1, 4).map(Number);
      if (!id || (id[0] !== 'b' && !this.dungeon.bossOf(id, client.sessionId)) || kinds.length !== 3 || !kinds.every((k) => Number.isInteger(k) && k >= 0 && k < 10)) return;
      const now = Date.now();
      if (now - (this.bossSpillAt.get(id) ?? 0) < BOSS_SPILL_GAP) return;
      this.bossSpillAt.set(id, now);
      const ids = kinds.map(() => `m${(this.minionSeq = (this.minionSeq % 9999) + 1)}`);
      this.broadcast('bossSpill', [id, kinds, ids]);
    });
    // ── 몬스터 맡기기: 몬스터는 화면이 움직이므로, 몬스터마다 가장 가까운 학생 한 명의 화면이 할 일(쫓기·도망·공격)을 정하고
    // 그 상태(monSync)를 다른 학생에게 전한다. 다른 화면은 받은 대로 따라 그려서 모두의 화면에서 같게 보인다
    // monNear: [[몬스터 id, 거리 cm], …] 화면이 1초마다 둘레(MON_CLAIM m 안) 몬스터를 알려 옴 → 가장 가까운 학생에게 맡김
    // (맡은 학생보다 MON_SWITCH m 넘게 더 가까운 학생이 오면 넘김: 비슷한 거리에서 자꾸 바뀌지 않게)
    // monOwn: [몬스터 id, 1 맡음 | 0 그만] 해당 학생에게만 · monSync: [[몬스터 id, …상태], …] 맡은 학생 → 다른 모두
    this.monOwner = new Map(); // 몬스터 id → { sid, d: 거리(m), at: 마지막으로 알려 온 시각 }
    const setOwner = (id, sid) => {
      const cur = this.monOwner.get(id);
      if (cur?.sid === sid) return;
      if (cur) this.clients.getById(cur.sid)?.send('monOwn', [id, 0]);
      if (sid) this.clients.getById(sid)?.send('monOwn', [id, 1]);
    };
    this.freeMonsters = (sid) => { // 나간 학생이 맡던 몬스터를 풀어 줌 (다음 monNear 때 다른 학생에게)
      for (const [id, o] of this.monOwner) if (o.sid === sid) this.monOwner.delete(id);
    };
    this.onMessage('monNear', (client, list) => {
      if (!Array.isArray(list) || !this.state.players.has(client.sessionId)) return;
      const now = Date.now();
      const sid = client.sessionId;
      for (const e of list.slice(0, 80)) {
        if (!Array.isArray(e)) continue;
        const id = monId(e[0]);
        const d = Number(e[1]) / 100;
        if (!id || !Number.isFinite(d) || d < 0 || d > MON_CLAIM) continue;
        const cur = this.monOwner.get(id);
        if (cur && cur.sid === sid) { cur.d = d; cur.at = now; continue; }
        if (cur && now - cur.at < MON_STALE && d + MON_SWITCH >= cur.d) continue; // 맡은 학생이 아직 가까이 있음
        setOwner(id, sid);
        this.monOwner.set(id, { sid, d, at: now });
      }
    });
    this.onMessage('monSync', (client, list) => {
      if (!Array.isArray(list)) return;
      const sid = client.sessionId;
      const mine = list.slice(0, 80).filter((e) => Array.isArray(e) && e.length <= 12 && this.monOwner.get(monId(e[0]))?.sid === sid);
      if (!mine.length) return;
      // 맡은 학생과 같은 맵(마을/들판/던전 칸)에 있는 학생에게만: 몬스터는 가까운 학생이 맡으므로 맡은 학생 맵 = 몬스터 맵
      const onMap = (q) => q && mapKey(fromCm(q.x), fromCm(q.z), inField(fromCm(q.x), fromCm(q.z)));
      const field = onMap(this.state.players.get(sid));
      for (const c of this.clients) if (c !== client && onMap(this.state.players.get(c.sessionId)) === field) c.send('monSync', mine);
    });
    this.clock.setInterval(() => { // 오랫동안 알려 오지 않는 학생(멀리 갔거나 다른 맵)이 맡던 몬스터는 풀어 줌
      const now = Date.now();
      for (const [id, o] of this.monOwner) if (now - o.at > MON_STALE) { setOwner(id, null); this.monOwner.delete(id); }
    }, 1000);
    this.clock.setInterval(() => { // 오래된 기록 치우기
      const now = Date.now();
      for (const [id, f] of this.monFight) if (now - f.at > forgetOf(id)) this.monFight.delete(id);
      for (const [id, t] of this.monKilled) if (now - t > MON_KILL_DUP) this.monKilled.delete(id);
    }, 30000);
    this.patchRate = 100; // 초당 10회만 바뀐 부분 전송
    this.reach = new Map(); // sessionId → 그 학생 화면에 보이는 거리(m)
    this.shown = new Map(); // sessionId → 그 학생에게 지금 보내는 친구 sessionId 들
    this.bugShown = new Map(); // sessionId → 그 학생에게 지금 보내는 곤충 번호들
    this.watchers = new Set(); // 모두를 보는 관찰 도구 (tools/observe.js)
    this.onMessage('reach', (client, m) => {
      const v = Number(m);
      if (Number.isFinite(v)) this.reach.set(client.sessionId, Math.max(VIEW_MIN, Math.min(VIEW_MAX, v)));
    });
    this.clock.setInterval(() => this.updateViews(), VIEW_EVERY);
    this.last = new Map(); // sessionId → 마지막으로 인정한 위치와 시각
    this.bye = new Map(); // 화면을 닫는다고 알려 온 sessionId → 까닭 (BYE_WHY, 없으면 '')
    this.waiting = new Map(); // 다시 접속하기를 기다리는 sessionId → { name, wait }
    this.who = new Map(); // sessionId → { id: 저장 열쇠 (학급 학생 번호 · 체험 학생은 n:이름), home: 우리 집 (shared/house.js) }

    this.onMessage('bye', (client, why) => this.bye.set(client.sessionId, typeof why === 'string' ? why.slice(0, 10) : ''));

    // 친구 때리기 벌: 맞은 학생 화면이 [때린 학생 번호]를 알린다. 10분 안에 10번 때리면 1분 동안 수갑을 차고 꼼짝 못 함 (Player.cuff)
    // 이름으로 기억해, 새로 고치거나 다시 들어와도 남은 시간만큼 다시 찬다
    this.pvpHits = new Map(); // 때린 학생 이름 → 때린 시각들
    this.cuffUntil = new Map(); // 이름 → 수갑이 풀리는 시각
    this.onMessage('pvp', (client, sid) => {
      const now = Date.now();
      const p = this.state.players.get(sid);
      const me = this.state.players.get(client.sessionId);
      if (!p || !me || sid === client.sessionId) return;
      if (Math.hypot(fromCm(p.x) - fromCm(me.x), fromCm(p.z) - fromCm(me.z)) > 40) return; // 멀리 있는 친구를 거짓으로 일러 수갑 채우지 못하게 (화살도 이보다 멀리 안 감)
      if (now - (client.userData?.pvpAt ?? 0) < 400) return; // 맞은 쪽이 너무 잦게 알리면 무시 (아파하는 동안은 또 맞지 않는다)
      client.userData = { ...client.userData, pvpAt: now };
      if (p.cuff) return; // 벌 받는 중에는 세지 않는다
      stBump(p, 'pvpHit'); // 칭호 기록: 때린 학생 · 맞은 학생
      stBump(me, 'pvpHurt');
      const hits = (this.pvpHits.get(p.name) ?? []).filter((t) => now - t < PVP_WINDOW);
      hits.push(now);
      if (hits.length < PVP_MAX) { this.pvpHits.set(p.name, hits); return; }
      this.pvpHits.delete(p.name);
      this.cuffUntil.set(p.name, now + PVP_CUFF);
      p.cuff = true;
      stBump(p, 'pvpCuff');
      console.log(`[친구 때리기] ${p.name}: 10분 안에 ${PVP_MAX}번 → 1분 수갑`);
    });
    this.clock.setInterval(() => { // 시간이 다 된 수갑 풀기
      const now = Date.now();
      for (const [name, t] of this.cuffUntil) if (t <= now) this.cuffUntil.delete(name);
      this.state.players.forEach((p) => { if (p.cuff && !this.cuffUntil.has(p.name)) p.cuff = false; });
    }, 500);

    this.muteUntil = new Map(); // 이름 → 채팅 금지가 풀리는 시각 (다시 들어와도 이어지게 이름으로)
    this.lastSay = { name: '', n: 0 }; // 마지막으로 말한 사람과 그 사람이 잇달아 말한 수
    // 말풍선 대화: [글자]. 40자까지, 너무 잦으면(0.7초) 무시. 모두에게 ['say', 학생 번호, 글자, 이름] (이름은 시야 밖 친구도 채팅에 보이게) (선생님이 볼 수 있게 서버 기록에도 남김)
    this.onMessage('say', (client, text) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || typeof text !== 'string') return;
      const t = text.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40); // 줄바꿈 등 제어 문자는 뺀다
      if (!t) return;
      // 실험용 명령 (테스트 서버에서만, 다른 사람에게는 안 보임): /teacher = 돈·재료 가득·가방 칸 끝없이, /building = 가구 가득, /house = 집 시험 처음부터 (내 집 없애기 · 마을회관 짓고 돈 가득 · 마을회관 문 앞으로), /houselv 10 = 세운 집을 그 단계까지, /equipment = 무기 포함 도구 하나씩, /warrior·/archer·/wizard·/thief = 그 직업으로 바로 전직, /knight·/dual·/great·/long = 바로 2차 전직, /job2 next·reset = 2차 전직 퀘스트 한 단계 넘기기·처음부터, /eliminate = 가방 비우기, /level n = 레벨 n 으로, /town n = 마을 건물을 모두 Lv n 으로, /quest = 퀘스트 모두 깨기(레벨이 모자라면 올림), /weather 날씨 · /time 하루 시간 = 모두의 날씨·시간 바꾸기, /snow = 눈 오게 하고 땅에 눈을 바로 가득 (눈사람 시험)
      if (FREE_LOOK && t === '/teacher') {
        p.c = MONEY_MAX;
        p.bl = BAG_INF;
        for (const { id } of [...WOODS, ...STONES, ...LOOT, ...RUNES, ...CRAFTED, ...MUSHROOMS, ...RELICS, ...FISH_ALL.filter((f) => f.where !== 'river' && f.where !== 'sea'), ...BUGS_ALL.filter((b) => b.forest || b.desert || b.mount)]) p.bag.set(id, BAG_MAX);
        p.bag.set(FOREST_FRUIT, BAG_MAX); // 깊은 숲 재료도 (건물 Lv6~10 공사 시험)
        for (const id of [...FRUITS, ...FLOWER_ITEMS.map((f) => f.id), ...BUGS_ALL.filter((b) => !b.forest && !b.desert && !b.mount).map((b) => b.id)]) p.bag.set(id, BAG_MAX); // 과일·꽃·곤충 (약국 물약 시험)
        return;
      }
      const testBuild = (id, lv = 1) => { // 시험 명령: 그 레벨보다 낮으면 짓는다
        if ((this.village.built[id] ?? 0) >= lv) return;
        this.village.built[id] = lv;
        delete this.village.work[id];
        this.broadcast('village', this.village);
      };
      const townCmd = FREE_LOOK && t.match(/^\/town (\d+)$/);
      if (townCmd) { // 건물마다 Lv n 으로 (다리는 Lv5 까지): 다 지은 시대 수 + 짓는 시대의 레벨
        const n = Number(townCmd[1]);
        const v = this.village;
        for (const [id, b] of Object.entries(BUILDINGS)) {
          const lv = Math.min(n, b.ages.length * WOOD_LEVELS);
          const done = Math.floor(lv / WOOD_LEVELS);
          if (done) v.built[id] = done; else delete v.built[id];
          if (done < b.ages.length && lv % WOOD_LEVELS) v.work[id] = { s: lv % WOOD_LEVELS, got: {} }; else delete v.work[id];
        }
        this.broadcast('village', v);
        return;
      }
      if (FREE_LOOK && (t === '/decor' || t === '/decor clear')) { // 마을 꾸미기 시험: 지금 마을회관 레벨에 열린 꾸밈 자리를 모두 채움 (분류 안 종류를 돌아가며) · clear 는 모두 치움
        const v = this.village, hall = buildLevel(v, 'townhall');
        if (t === '/decor clear') v.decor = {};
        else DECOR_SPOTS.forEach((sp, i) => { const ks = DECOR.filter((k) => k.cat === sp.cat); if (ks.length && spotOpen(sp, hall, (id) => buildLevel(v, id))) v.decor[sp.id] ??= [ks[i % ks.length].id, String(p.name || '시험').slice(0, 12)]; });
        this.broadcast('village', v);
        return;
      }
      if (FREE_LOOK && t === '/building') { // 가구를 나무 종류까지 모두 BAG_MAX 개씩 (집 부품은 이제 안 쓴다)
        for (const [id, it] of Object.entries(HOUSE_ITEMS)) if (it.furn) p.bag.set(id, BAG_MAX);
        return;
      }
      if (FREE_LOOK && t === '/house') { // 집 시험을 처음부터: 내 집을 없애고(키트·빚도), 마을회관이 없으면 Lv1 로 짓고, 돈을 가득 채워 마을회관 문 앞으로 (들어가서 창구 1 먼치킨에게 G, 또는 창구 앞에서 X)
        this.homeReset?.(client);
        testBuild('townhall');
        p.c = MONEY_MAX;
        warpTo(this, client, p, ...HALL_OUT);
        return;
      }
      if (FREE_LOOK && t === '/room') { this.homeWarp?.(client); return; } // 꾸미기 시험: 세워 둔 내 집 안으로 바로
      if (FREE_LOOK && t === '/museum all') { // 박물관 시험: 모든 생물을 기증한 것으로 (가장 큰 단계 보기)
        for (const k of WING_KEYS) for (const sp of WINGS[k].list) this.village.museum[k][sp.id] ??= String(p.name || '시험').slice(0, 20);
        this.broadcast('village', this.village);
        return;
      }
      if (FREE_LOOK && t === '/gallery 0') { // 미술관을 처음으로: 건물(지은 것·짓던 재료)과 걸린 그림을 모두 없앤다 (이 마을만)
        delete this.village.built.gallery;
        delete this.village.work.gallery;
        this.broadcast('village', this.village);
        classes.storeVillage(this.classCode || '_guest', this.village); // 껐다 켜도 처음 그대로 (server/build.js 와 같은 열쇠)
        this.galleryClear?.();
        client.send('buildNo', '미술관을 처음으로 돌렸어요 (건물·그림 모두 없앰)');
        return;
      }
      if (FREE_LOOK && t === '/board') { // 마을 게시판 시험: 게시판이 없으면 Lv1 로 짓고 게시판 앞으로 (X → [게시판 | 건물 업그레이드])
        testBuild('board');
        const g = signOf('board');
        warpTo(this, client, p, g.x + g.nx * 0.8, g.z + g.nz * 0.8);
        return;
      }
      const visitCmd = FREE_LOOK && Object.hasOwn(VISIT_CMD, t) && VISIT_CMD[t];
      if (visitCmd) { // 건물 안 시험: 없으면 지어서 그 문 앞으로 (박물관은 세 전시관이 다 있는 Lv3 · 시험해 볼 물건·돈도)
        testBuild(visitCmd, visitCmd === 'museum' ? 3 : 1);
        if (visitCmd === 'museum') for (const id of ['medaka', 'crucian', 'mackerel', 'clownfish', 'catfish', 'cabbagewhite', 'swallowtail', 'ladybug', 'rhinobeetle', 'stagbeetle', 'ammonite', 'trexskull', 'amber', 'dinoegg']) p.bag.set(id, (p.bag.get(id) ?? 0) + 1);
        if (visitCmd === 'orchard') for (const f of ['peach', 'apple']) p.bag.set(f, Math.max(3, p.bag.get(f) ?? 0));
        if (visitCmd === 'cafe' || visitCmd === 'gacha') p.c = Math.max(p.c, 300);
        warpTo(this, client, p, ...visitDoor(visitCmd, this.village));
        return;
      }
      if (FREE_LOOK && /^\/houselv [0-9]{1,2}$/.test(t)) { // 집 시험: 세운 내 집을 그 단계까지 빚 없이 (예: /houselv 10 = 큰 저택)
        const why = this.homeLevel?.(client, +t.slice(9));
        if (why) client.send('homeNo', why);
        return;
      }
      if (FREE_LOOK && t === '/dura all') { // 이 방에 들어와 있는 모두의 도구·무기 내구도를 가득 (돌로 바꾼 것은 돌 내구도로). 예전 화면도 'dura' 는 알아듣는다
        for (const c of this.clients) {
          const w = this.who?.get(c.sessionId);
          const q = this.state.players.get(c.sessionId);
          if (!w || !q) continue;
          const up = (q.up || '').split(',');
          w.du = Object.fromEntries(Object.keys(TOOL_DURABILITY).map((k) => [k, (up.includes(k) && STONE_UP[k]?.dura) || TOOL_DURABILITY[k]]));
          c.send('dura', [w.du, 0]);
        }
        client.send('dgMsg', `(시험) ${this.clients.length}명의 도구 내구도를 가득 채웠어요`);
        return;
      }
      // 기간제 칭호 시험: /title raid [분] (분을 주면 그만큼만, 없으면 칭호의 days)
      const titleCmd = FREE_LOOK && t.match(/^\/title (\w+)(?: (\d+))?$/);
      if (titleCmd && TITLES[titleCmd[1]]?.days) { p.tt = grantTitle(p.tt, titleCmd[1], Date.now(), titleCmd[2] ? titleCmd[2] * 60000 : undefined, false); return; }
      if (FREE_LOOK && t === '/dura') { client.send('duraFull'); return; } // 가진 도구·무기 내구도를 모두 새것으로 (화면이 센다)
      if (FREE_LOOK && t === '/equipment') { p.own = ownText(TOOLS); client.send('equipment'); return; } // 무기를 포함한 도구를 하나씩 모두 (화면이 내구도·화살을 새것으로)
      // 바로 전직 (작업대에서 직업 무기를 만든 것과 같게): 그 직업 무기를 주고, 다른 직업 스킬은 뺀다. 스텟은 레벨·직업으로 다시 계산된다
      const becomeJob = (job) => {
        if (p.job !== job) job2Clear(p); // 2차 전직도 처음부터
        p.job = job;
        p.own = ownText([...ownList(p.own), JOBS[job].weapon]); // 몽둥이는 남긴다 (누구나 쓴다)
        p.sk = skillList(p.sk).filter((k) => k === 'strike' || SKILLS[k]?.job === job).join(','); // 강타는 그대로 남는다
        p.pk = 0; // 패시브 퀘스트는 직업마다 처음부터
        p.aq = 0; // Lv 20 액티브 스킬 퀘스트도
      };
      // 전직 명령을 마치면 그 직업의 기본 무기(2차면 2차 무기, 아직 없으면 1차 무기)를 손에 쥐게 화면에 알린다 (활이면 화살통도 가득)
      const giveJobWeapon = () => { const w = JOB2[p.j2]?.tool || JOBS[p.job]?.weapon; if (w) client.send('jobGive', w); };
      // 전직 명령은 그 직업 스킬도 모두 가르친다 (메시지가 상태보다 먼저 가서, 화면이 퀘스트로 배운 것과 구별한다)
      const learnJobSkills = () => { const ids = learnAll(p); if (ids.length) client.send('skillsAll', ids); };
      const jobCmd = FREE_LOOK && Object.hasOwn(JOB_CMD, t) && JOB_CMD[t];
      if (jobCmd) { becomeJob(jobCmd); learnJobSkills(); giveJobWeapon(); return; }
      if (FREE_LOOK && t === '/bear') { // 곰 무기 시험: 내 직업 무기를 곰발톱 것으로 (직업이 없으면 그대로)
        const w = JOBS[p.job]?.weapon;
        if (w && STONE_UP[w]) { p.own = ownText([...new Set([...ownList(p.own), w])]); p.up = [...new Set([...upList(p.up), w])].join(','); client.send('jobGive', w); }
        return;
      }
      // 바로 2차 전직: /knight · /dual · /great · /long · /cross · /hunt (JOB2 열쇠 그대로. 그 갈래의 1차 직업이 아니면 그 직업으로, Lv30 이 안 되면 Lv30 으로 올린 뒤 그 갈래를 끝까지)
      const job2Cmd = FREE_LOOK && (t === '/crusader' ? 'exorcist' : t.match(/^\/(\w+)$/)?.[1]); // 성전사의 id 는 저장 자료에 남아 있어 예전 이름(exorcist) 그대로
      if (job2Cmd && Object.hasOwn(JOB2, job2Cmd)) {
        if (p.job !== JOB2[job2Cmd].base) becomeJob(JOB2[job2Cmd].base);
        if (levelOf(p.xp).lv < JOB2_LEVEL) p.xp = xpAt(JOB2_LEVEL);
        if (p.j2 !== job2Cmd) { job2Clear(p); job2Complete(p, job2Cmd); }
        giveJob2Tool(p); // 무기 단계를 건너뛰었으니 2차 무기를 넣어 준다 (job2Complete 가 이미 넣었으면 그대로)
        if (JOB2[p.j2]?.tool) client.send('job2Tool', JOB2[p.j2].tool); // 화면이 새 무기 내구도를 새것으로
        p.own = ownText([...new Set([...ownList(p.own), JOBS[p.job].weapon])]); // 1차 무기도 (2차 무기가 아직 없는 갈래는 이것을 쥔다)
        learnJobSkills();
        giveJobWeapon();
        return;
      }
      // 2차 전직 시험: /job2 next = 지금 단계를 바로 마침 (Lv 35 스킬 퀘스트 단계도) · /job2 reset = 2차 전직을 처음부터 (2차 직업·2차 스킬도 지움)
      if (FREE_LOOK && t === '/job2 next') { const had = p.j2; const at = job2Next(p); if (at && p.j2 === had) this.job2.tell(client, p, at); if (!had && JOB2[p.j2]?.tool) client.send('job2Tool', JOB2[p.j2].tool); return; } // 무기 단계를 넘기면 화면이 j2 를 듣고 2차 직업 알림만
      if (FREE_LOOK && t === '/job2 reset') { job2Clear(p); p.sk = skillList(p.sk).filter((k) => !SKILLS[k].j2).join(','); return; }
      // /quest = 퀘스트를 모두 깸 (튜토리얼·강타·전직·패시브, 레벨이 모자라면 Lv 35 까지 올림). 전직은 /quest warrior 처럼 직업을 고를 수 있고, 안 고르면 아무 직업이나
      const questCmd = FREE_LOOK && t.match(/^\/quest(?: (\S+))?$/);
      if (questCmd) {
        const want = questCmd[1] && JOB_CMD[`/${questCmd[1]}`];
        if (questCmd[1] && !want) { client.send('questAll', { bad: questCmd[1] }); return; }
        const jobs = Object.keys(JOBS).filter((k) => k);
        const was = `${p.job}/${p.j2}`;
        const done = questClearAll(p, becomeJob, want || jobs[Math.floor(Math.random() * jobs.length)]);
        if (`${p.job}/${p.j2}` !== was) giveJobWeapon(); // 전직(1차·2차)까지 깼으면 그 무기를 쥔다
        client.send('questAll', { done });
        return;
      }
      // /forest = 깊은 숲 열기·닫기 (테스트 서버): 애기곰의 숲길 매우 어려움 클리어 기록을 켜고 끈다
      if (FREE_LOOK && t === '/mail') { this.sendMail(client.sessionId, { from: '시험', title: '시험 우편', text: '(시험) 우편함을 시험해요. 받기를 누르면 옷장·지갑으로 들어가요', items: [['cl', 'trextail', 1], ['cl', 'trextailgold', 1], ['c', '', 100]] }); return; }
      if (FREE_LOOK && t === '/raid') { this.raid.again(client.sessionId); client.send('dgMsg', '(시험) 오늘 레이드에 다시 들어갈 수 있어요'); return; }
      if (FREE_LOOK && t === '/forest') {
        p.dc ^= dgClearBit(0, DG_DIFFS.length - 1);
        client.send('dgMsg', forestOpen(p.dc) ? '(시험) 깊은 숲이 열렸어요' : '(시험) 깊은 숲을 닫았어요');
        return;
      }
      // /go village|field|forest|deep|pond|dg0… = 그 맵 포탈 앞(deep 은 깊은 숲 가장 깊은 공터 · pond 는 물감통 대장 웅덩이 앞 · dg0 은 0번 던전 들어가는 포탈 앞)으로 순간이동 (테스트 서버, 숲 잠금도 건너뜀)
      // /go x z = 그 월드 자리로 (깊은 숲 채집 나무 앞 등을 시험하려고, 숲 안이면 숲 잠금도 건너뜀)
      const xyCmd = FREE_LOOK && t.match(/^\/go (-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)$/);
      if (xyCmd) {
        const to = { x: Number(xyCmd[1]), z: Number(xyCmd[2]) };
        warpTo(this, client, p, to.x, to.z);
        return;
      }
      const goCmd = FREE_LOOK && t.match(/^\/go (village|field|forest|deep|pond|swamp|nest|toad|desert|mount|dg\d)$/);
      if (goCmd) {
        const gate = { village: PORTALS[0], field: PORTALS[1], forest: PORTALS.find((g) => g.to === PORTALS.findIndex((h) => h.lock === 'forest')), swamp: PORTALS[PORTALS.find((g) => g.name === '안개 늪').to], desert: PORTALS[PORTALS.find((g) => g.name === '사막').to], mount: PORTALS.find((g) => g.mount) }[goCmd[1]]; // mount: 눈꽃 설산 입구 (아직 닫혀 있어 이 명령으로만 간다)
        const dgK = goCmd[1].startsWith('dg') ? Number(goCmd[1].slice(2)) : -1;
        if (dgK >= 0 && !DG_ENTRY_GATES[dgK]) return;
        const to = dgK >= 0 ? dgArrive(DG_ENTRY_GATES[dgK]) : goCmd[1] === 'deep' ? FOREST_DEEP : goCmd[1] === 'pond' ? { x: FOREST_POND.x + 10, z: FOREST_POND.z + 4 } : goCmd[1] === 'nest' ? { x: SWAMP_NEST.x + SWAMP_NEST.r - 3, z: SWAMP_NEST.z } : goCmd[1] === 'toad' ? { x: SWAMP_TOAD.x + (SWAMP_TOAD.x - SWAMP_POND.x) * 1.2, z: SWAMP_TOAD.z + (SWAMP_TOAD.z - SWAMP_POND.z) * 1.2 } : portalArrive(gate);
        warpTo(this, client, p, to.x, to.z);
        return;
      }
      // 날씨·시간 바꾸기 (테스트 서버): /weather rain|snow|petals|leaves|clear · /time dawn|day|dusk|night (모두에게)
      const wxCmd = FREE_LOOK && t.match(/^\/weather (\w+)$/);
      if (wxCmd && WEATHER_BY_ID[wxCmd[1]]) { this.setWeather(wxCmd[1]); return; }
      if (FREE_LOOK && t === '/snow') { this.setWeather('snow'); this.fillSnow(); return; } // 눈 오게 하고 땅에 눈을 바로 가득 (눈사람 시험)
      const timeCmd = FREE_LOOK && t.match(/^\/time (\w+)$/);
      if (timeCmd && PHASES.some((ph) => ph.id === timeCmd[1])) { this.setTime(timeCmd[1]); return; }
      if (FREE_LOOK && t === '/eliminate') { p.bag.clear(); return; } // 가방에 든 물건 모두 버림 (도구는 남긴다)
      const lvCmd = FREE_LOOK && t.match(/^\/level (\d+)$/);
      if (lvCmd) { const n = Math.min(99, Math.max(1, +lvCmd[1])); p.xp = xpAt(n); return; } // levelOf 가 n 이 되는 첫 경험치
      const now = Date.now();
      const auto = AUTO_SAY.has(t);
      const muted = this.muteUntil.get(p.name) ?? 0;
      if (muted > now && !auto) { client.send('muted', Math.ceil((muted - now) / 1000)); return; }
      if (now - (client.userData?.sayAt ?? 0) < 700) return;
      client.userData = { ...client.userData, sayAt: now };
      // 다른 사람이 끼지 않고 한 사람이 SAY_REPEAT 번째로 잇달아 말하면, 그 말은 안 보내고 SAY_MUTE 동안 채팅 금지
      const run = auto ? 0 : this.lastSay.name === p.name ? this.lastSay.n + 1 : 1;
      if (run >= SAY_REPEAT) {
        this.muteUntil.set(p.name, now + SAY_MUTE);
        this.lastSay = { name: '', n: 0 };
        client.send('muted', SAY_MUTE / 1000);
        console.log(`[대화] ${p.name}: 혼자 ${SAY_REPEAT}번 잇달아 → 1분 채팅 금지`);
        return;
      }
      if (!auto) this.lastSay = { name: p.name, n: run };
      this.broadcast('say', [client.sessionId, t, p.name]);
      console.log(`[대화] ${p.name}: ${t}`);
    });

    // 포탈 타기: [포탈 번호]. 포탈 가까이 있을 때만 이어진 포탈 앞으로 옮기고 'fix'로 알려 준다
    // 끼임 탈출: 둘레에서 사방으로 움직일 수 있는 가장 가까운 빈 자리로 옮긴다. 한 사람(이름)당 UNSTUCK_GAP(1분) 에 한 번
    // 답: 'unstuck' [옮겼으면 0, 아직 못 쓰면 남은 초, 빈 자리를 못 찾으면 -1]
    const UNSTUCK_GAP = 60 * 1000;
    this.unstuckAt = new Map(); // 이름 → 마지막으로 쓴 시각 (다시 들어와도 이어지게 이름으로)
    // 서버의 isBlocked 는 건물을 모른다 (학급마다 마을이 달라서) → 이 마을에 서 있는 건물(Lv1~)도 막힌 곳으로
    const free = (x, z, built) => !isBlocked(x, z) && !inBuilt(x, z, built) && !decorSolid(x, z, this.village.decor) && !this.houseAt(x, z);
    const roomy = (x, z, inF, built) => free(x, z, built) && inField(x, z) === inF
      && [0, 1, 2, 3].every((k) => free(x + Math.sin(k * Math.PI / 2), z + Math.cos(k * Math.PI / 2), built));
    this.onMessage('unstuck', (client) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || p.cuff) return;
      const now = Date.now();
      const left = (this.unstuckAt.get(p.name) ?? -Infinity) + UNSTUCK_GAP - now;
      if (left > 0) { client.send('unstuck', Math.ceil(left / 1000)); return; }
      const px = fromCm(p.x);
      const pz = fromCm(p.z);
      const inF = inField(px, pz);
      if (inRooms(px, pz)) { // 집 안: 문 밖으로, 문이 없으면 광장으로
        this.unstuckAt.set(p.name, now);
        if (!this.homeEscape(client, p)) { const to = portalArrive(PORTALS[0]); warpTo(this, client, p, to.x, to.z); }
        client.send('unstuck', 0);
        return;
      }
      const built = standing(this.village);
      this.dungeon.useAt(px, pz); // 던전 가시덤불: 이 학급 방의 판 상태로 빈 자리를 본다
      for (let d = 1; d <= 12; d += 0.5) { // 가장 큰 건물 터 밖까지
        for (let k = 0; k < 24; k++) {
          const x = px + Math.sin((k / 24) * Math.PI * 2) * d;
          const z = pz + Math.cos((k / 24) * Math.PI * 2) * d;
          if (!roomy(x, z, inF, built)) continue;
          this.unstuckAt.set(p.name, now);
          warpTo(this, client, p, x, z);
          client.send('unstuck', 0);
          return;
        }
      }
      client.send('unstuck', -1);
    });

    this.onMessage('portal', (client, i) => {
      const p = this.state.players.get(client.sessionId);
      const from = PORTALS[Number(i)];
      if (!p || !from || from.gone || Math.hypot(fromCm(p.x) - from.x, fromCm(p.z) - from.z) > PORTAL.reach + 1) return; // gone: 사냥터끼리 잇던 포탈은 없앴다
      if (from.lock === 'forest' && !forestOpen(p.dc)) { client.send('dgMsg', '애기곰의 숲길 매우 어려움을 클리어하면 열려요'); return; } // 깊은 숲
      if (from.lock === 'swamp' && !swampOpen(p.dc)) { client.send('dgMsg', '엄마곰의 굴 매우 어려움을 클리어하면 열려요'); return; } // 안개 늪
      if (from.lock === 'desert' && !desertOpen(p.dc)) { client.send('dgMsg', DESERT_READY ? `사막에 가려면 ${desertNeeds(p.dc).map((k) => DUNGEONS[k].name).join('과 ')} 매우 어려움을 깨야 해요` : '모래바람이 너무 세요! 사막은 아직 준비 중이에요'); return; }
      const to = portalArrive(portalDest(from)); // 사냥터 입구의 포탈은 마을로
      warpTo(this, client, p, to.x, to.z);
    });
    // 사냥터 포탈 (마을 광장): 고른 사냥터 입구로. 열린 곳만 (shared/world.js HUNT_AREAS)
    this.onMessage('hunt', (client, key) => {
      const p = this.state.players.get(client.sessionId);
      const from = PORTALS[0], area = HUNT_AREAS.find((a) => a.key === key);
      if (!p || !area || Math.hypot(fromCm(p.x) - from.x, fromCm(p.z) - from.z) > PORTAL.reach + 1) return;
      if (!area.open(p.dc)) { client.send('dgMsg', '그곳은 아직 갈 수 없어요'); return; }
      const to = portalArrive(area.gate());
      warpTo(this, client, p, to.x, to.z);
    });
    // 레이드 (server/raid.js): 오른쪽 ⚔️ 레이드 창 · 참가 · ESC 메뉴로 나가기
    this.onMessage('raidInfo', (client) => this.raid.info(client));
    this.onMessage('raidGo', (client) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const x = fromCm(p.x), z = fromCm(p.z);
      if (inDungeon(x, z) || inArena(x, z) || inRace(x, z)) { client.send('dgMsg', '던전·놀이터에서는 레이드에 들어갈 수 없어요. 마을이나 들판에서 참가해요'); return; }
      this.raid.go(client, p);
    });
    this.onMessage('raidOut', (client) => this.raid.out(client));
    // 몬스터 러시 (server/rush.js): 광장 포탈의 러시 창에서 들어가기 · 야영지의 나가는 포탈과 ESC 메뉴로 나가기
    this.onMessage('rushGo', (client) => { const p = this.state.players.get(client.sessionId); if (p) this.rush.go(client, p); });
    this.onMessage('rushOut', (client) => { const p = this.state.players.get(client.sessionId); if (p) this.rush.out(client, p); });
    this.onMessage('rushStart', (client) => { const p = this.state.players.get(client.sessionId); if (p) this.rush.start(client, p); });
    this.onMessage('rushJoin', (client, lead) => { const p = this.state.players.get(client.sessionId); if (p && typeof lead === 'string') this.rush.join(client, p, lead); });
    this.onMessage('rushMerc', (client, on) => { const p = this.state.players.get(client.sessionId); if (p) this.rush.setMerc(client, p, !!on); });
    this.onMessage('rushAid', (client, m) => { const p = this.state.players.get(client.sessionId); if (p) this.rush.aid(client, p, m); });
    this.onMessage('rushRank', (client) => { const p = this.state.players.get(client.sessionId); if (p) this.rush.rank(client, p); });
    this.onMessage('rushJump', (client, n) => { const p = this.state.players.get(client.sessionId); if (p) this.rush.jump(client, p, n); }); // 시험용: 테스트 서버(FREE_LOOK)에서만 듣는다
    // 지하 던전 (server/abyss.js): 광장 포탈 창에서 들어가기 · 직업 고르기 · 출발 · 카드 고르기 · 그만하기
    const abyssOn = (type, run) => this.onMessage(type, (client, m) => { const p = this.state.players.get(client.sessionId); if (p) run(client, p, m); });
    abyssOn('abGo', (client, p) => this.abyss.go(client, p));
    abyssOn('abJob', (client, p, m) => this.abyss.job(client, p, m));
    abyssOn('abStart', (client, p) => this.abyss.start(client, p));
    abyssOn('abPick', (client, p, m) => { if (Array.isArray(m)) this.abyss.pick(client, p, m[0], m[1]); });
    abyssOn('abAns', (client, p, m) => this.abyss.answer(client, p, m));
    abyssOn('abOut', (client, p) => this.abyss.out(client, p));
    abyssOn('abDown', (client, p, m) => this.abyss.down(client, p, m !== false));
    abyssOn('abRank', (client, p) => this.abyss.rank(client, p));
    abyssOn('abHello', (client, p) => this.abyss.hello(client, p));
    abyssOn('abJump', (client, p, m) => this.abyss.jump(client, p, m)); // 시험용 (테스트 서버만)
    abyssOn('abGive', (client, p, m) => this.abyss.give(client, p, m)); // 시험용 (테스트 서버만)
    // 쓰러짐: 마을 포탈 앞(광장)에서 다시 일어난다 (던전에서는 그 던전 입구 구역). 체력은 화면이 세므로 서버는 옮기기만 한다
    this.onMessage('revive', (client) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      questDie(p); // 전사 패시브 퀘스트(거인의 심장): 연달아 쓰러뜨린 수는 처음부터
      job2Died(p); // 2차 전직 퀘스트: 이어 가던 것은 처음부터, 보스 싸움은 다시
      const camp = this.abyss.revive(p, client.sessionId) ?? this.rush.revive(p, client.sessionId); // 지하 던전: 판이 끝나고 광장에서 일어난다 (경험치를 잃지 않는다) // 몬스터 러시 야영지: 쉼터에서 일어나고 경험치를 잃지 않는다
      const to = camp ?? this.dungeon.revive(p) ?? portalArrive(PORTALS[0]);
      if (!camp) p.xp = afterDeath(p.xp);
      warpTo(this, client, p, to.x, to.z);
    });

    // 화살·볼트 수 (쏘거나 만들거나 받을 때마다): [화살, 볼트]. 캐릭터에 저장한다 (대결장 화살통은 화면이 보내지 않는다)
    this.onMessage('ammo', (client, m) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !Array.isArray(m)) return;
      const n = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
      p.ar = n(m[0], ARROW.test);
      p.bo = n(m[1], BOLTS.test);
    });
    // 도구·무기 내구도 · 스킬 키 칸 (캐릭터에 저장, 학생 자리 who.du · who.ks). 화면이 들어오면 'mineGet' 으로 묻는다
    // 바뀔 때마다 화면이 'dura' 로 { 도구: 남은 수 }, 'slots' 로 [Q·W·E·R·A·S·D·F 칸의 스킬 id 또는 null] 을 알린다
    // 서버 → 화면 'dura': [{ 도구: 남은 수 }, 예전 저장이라 모름 1 · 0] · 'slots': [칸 (고른 적 없으면 null), 예전 저장이라 모름 1 · 0]
    // (예전 저장이라 모르면 화면이 그 브라우저에 남은 기록을 한 번 옮겨 온다)
    this.onMessage('mineGet', (client) => {
      const w = this.who?.get(client.sessionId);
      if (!w) return;
      client.send('dura', [w.du ?? {}, w.du ? 0 : 1]);
      client.send('slots', [w.ks ?? null, w.ks === null ? 1 : 0]);
      client.send('tools', [w.qs ?? null, w.qs === null ? 1 : 0]);
    });
    // 장비 창 무기 칸 · 생활 도구 칸 · 소모품 칸: { q: [장비 번호 또는 null …], l: [생활 도구 번호 또는 null …], u: [가방 칸 열쇠 또는 null …] } (화면이 'tools' 로 알린다, who.qs 는 ks 와 같은 세 가지)
    this.onMessage('tools', (client, m) => {
      const w = this.who?.get(client.sessionId);
      if (!w || !m || typeof m !== 'object' || Array.isArray(m)) return;
      w.qs = cleanToolSlots(m);
      const p = this.state.players.get(client.sessionId);
      if (p?.bag) setBagFree(p.bag, w.qs.u); // 소모품 칸에 넣은 것은 가방 칸을 차지하지 않는다
    });
    this.onMessage('slots', (client, m) => {
      const w = this.who?.get(client.sessionId);
      if (w && Array.isArray(m)) { w.ks = cleanSlots(m); questSlots(this.state.players.get(client.sessionId), w.ks); } // 강타 퀘스트: 단축키에 넣기
    });
    this.onMessage('dura', (client, m) => {
      const w = this.who?.get(client.sessionId);
      if (w && m && typeof m === 'object' && !Array.isArray(m)) w.du = { ...w.du, ...cleanDura(m) };
    });

    // 이동: [x(cm), z(cm), 방향(0~255), 동작, 도구, 화살 개수]
    this.onMessage('m', (client, msg) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !Array.isArray(msg) || msg.length < 4) return;
      const [cx, cz, r, a, tool = 0, arrows = 0, stamp = 0] = msg.map((v) => Number(v) | 0);
      const now = Date.now();
      const prev = this.last.get(client.sessionId);
      const dt = Math.min((now - prev.t) / 1000, 1.5);
      const x = fromCm(cx);
      const z = fromCm(cz);
      const dist = Math.hypot(x - prev.x, z - prev.z);
      // 허용 거리: 달리기 속도 × 시간 × 여유를 '모아 둔 여유(b)'에 쌓고, 움직인 만큼 쓴다 (+ 작은 오차).
      // 메시지 사이 시간만 보면, 통신이 잠깐 밀려 두 메시지가 한꺼번에 도착할 때(사이 시간 0) 달리던 학생이 뒤로 튕긴다
      const riding = this.oasis.step(client.sessionId, a); // 낙타 (server/oasis.js): 달리기의 1.6배라 여유를 조금 더 준다
      const run = RUN_SPEED * 1.6 * (p.j2 === 'rogue' ? 1 + SKILLS.haste.move : 1) * (riding === ANIM.SLED ? 1.45 : riding ? 1.25 : 1) * this.healer.songMove(client.sessionId); // 로그는 쾌속으로 더 빨라지는 몫까지 (신발·패시브·질풍에 곱해져 1.6배를 넘으면 여유가 바닥나, 통신이 밀려 소식이 몰려올 때 뒤로 튕긴다)
      const budget = Math.min((prev.b ?? 0) + run * dt, run * 1.5 + (Date.now() - (prev.stepAt ?? 0) < 600 ? JOB2.ninja.step.dist + 0.3 : 0) + (Date.now() - (prev.slipAt ?? 0) < 800 ? prev.slipD ?? 0 : 0)); // 닌자 대시 · 어쌔신 미끄러지기 직후에는 그 몫만큼 상한도 더
      const tp = prev.tp ?? 0; // 텔레포트를 알렸으면 이번 한 번만 그만큼 더 (마법사 2차)
      const cuffed = p.cuff; // 수갑 찬 동안은 제자리 (동작 번호만 받는다)
      // 밑동에 걸터앉은 자리는 밑동 둘레 안쪽이라 막힌 곳이지만 앉아 있을 때는 괜찮다
      const seated = a === ANIM.SIT && [...TREES_DOWN].some((i) => !STUMPS_GONE.has(i) && Math.hypot(x - WORLD.trees[i].x, z - WORLD.trees[i].z) < STUMP_R * WORLD.trees[i].s + 0.6); // 앉으러 밑동 위로 옮겨 가는 중도
      this.dungeon.useAt(x, z); // 던전 가시덤불: 이 학급 방의 판 상태로 막힌 곳을 본다
      const chairSeat = roomAt(x, z) === SALON_LOT && salonChairNear(x, z, 0.6) >= 0 && (a === ANIM.SIT || a === ANIM.SIT_DOWN || salonChairNear(fromCm(p.x), fromCm(p.z), 0.6) >= 0)
        || (roomAt(x, z) === HALL_LOT && hallSeatNear(x, z, 0.6, new Set(), false) >= 0 && (a === ANIM.SIT || a === ANIM.SIT_DOWN || hallSeatNear(fromCm(p.x), fromCm(p.z), 0.6, new Set(), false) >= 0)); // 마을회관 의자·소파도 · 미용실 의자에 앉은 자리 · 거기서 일어나 나오는 길 (의자는 막힌 곳)
      if (dist > (cuffed ? 0.05 : budget + 0.4 + tp) || (!seated && !chairSeat && (inRooms(x, z) ? this.roomBlockedAt(x, z, 0.2) : isBlocked(x, z, 0.2) && !onNewBridge(x, z, standing(this.village), 0.2)))) {
        // 이상한 이동 → 마지막 정상 위치로 되돌림
        client.send('fix', [toCm(prev.x), toCm(prev.z)]);
        return;
      }
      this.last.set(client.sessionId, { x, z, t: now, b: Math.max(0, budget - Math.max(0, dist - tp)), tpAt: prev.tpAt, stepAt: prev.stepAt, slipAt: prev.slipAt, slipD: prev.slipD, shieldOffAt: prev.shieldOffAt }); // 텔레포트 여유는 한 번 쓰면 끝
      if (!cuffed && !riding && inField(x, z) && inField(prev.x, prev.z)) questRun(p, dist); // 도적 패시브 퀘스트(바람 걸음): 들판에서 움직인 거리
      if (dt > 0.03) this.speeds.set(client.sessionId, { v: dist / dt, t: now });
      p.x = cx;
      p.z = cz;
      p.r = r & 255;
      p.a = a >= 0 && a <= ANIM_MAX && ((a !== ANIM.CAMEL && a !== ANIM.SLED) || riding === a) ? a : 0;
      if (p.a === ANIM.STRIKE_CLUB) questStrike(p); // 강타 퀘스트: 한 번 쓰기
      p.t = tool >= 0 && tool < TOOLS.length && (canWield(TOOLS[tool], p.job, p.j2) || (TOOLS[tool] === 'bow' && inArena(x, z))) ? tool : 0; // 활쏘기 대결장에서는 누구나 나무 활 // 전직 전에는 몽둥이만 (남의 화면에도)
      p.q = Math.max(0, Math.min(ARROW.test, arrows)); // 시험 명령으로 화살통보다 많이 받을 수 있다 (ARROW.test)
      p.s = stamp & 65535;
    });

    // 화면 성능 (10초마다): [평균 FPS, 가장 느린 0.5초의 FPS, 가장 긴 장면 ×10ms, 화질]
    // 텔레포트 (마법사 2차 전직, Space): [가는 곳 x, z (cm)]. 다음 자리 소식 한 번만 TELEPORT.dist 만큼 더 움직이게 봐 주고,
    // 다른 학생 화면에는 미끄러지지 않고 사라졌다 나타나게 알린다 (막힌 곳인지는 'm' 이 늘 하듯 본다)
    this.onMessage('tp', (client, m) => {
      const p = this.state.players.get(client.sessionId);
      const prev = this.last.get(client.sessionId);
      if (!p || !prev || !Array.isArray(m) || p.cuff || !canTeleport(p.job, p.j2)) return;
      const now = Date.now();
      if (now - (prev.tpAt ?? 0) < TELEPORT.cool * 1000 * 0.7) return; // 너무 잦으면 봐 주지 않는다 (통신이 밀린 만큼 여유)
      const x = fromCm(Number(m[0]) | 0), z = fromCm(Number(m[1]) | 0);
      if (Math.hypot(x - prev.x, z - prev.z) > TELEPORT.dist + RUN_SPEED * 0.3 + 0.4) return;
      prev.tp = TELEPORT.dist + 0.3;
      prev.tpAt = now;
      this.broadcast('tp', [client.sessionId, toCm(prev.x), toCm(prev.z), toCm(x), toCm(z)], { except: client });
    });

    // 학생 상태 이상 (PLAYER_STATUS: 기절 · 느려짐): [이름, 시간 1/10초]. 다른 학생 화면에 표시만 하게 전한다 (5초까지, 종류마다 0.3초에 한 번)
    this.onMessage('status', (client, m) => {
      const prev = this.last.get(client.sessionId);
      if (!prev || !Array.isArray(m) || !PLAYER_STATUS.includes(m[0])) return;
      const now = Date.now(), key = `${m[0]}At`;
      if (now - (prev[key] ?? 0) < 300) return;
      prev[key] = now;
      const t = Math.min(50, Math.max(1, Number(m[1]) | 0));
      this.broadcast('status', [client.sessionId, m[0], t], { except: client });
    });

    // 보호막이 다 깎였거나 끝났다 (체력·보호막은 학생 화면이 센다): 친구 화면의 둥근 막도 함께 끄게 전한다
    this.onMessage('shieldOff', (client) => {
      const prev = this.last.get(client.sessionId), now = Date.now();
      if (!prev || now - (prev.shieldOffAt ?? 0) < 300) return;
      prev.shieldOffAt = now;
      this.broadcast('shieldOff', client.sessionId, { except: client });
    });

    // 닌자 회피 대시 (Space, 표창을 들고 달릴 때): 순식간에 JOB2.ninja.step.dist m 를 내달린다.
    // 달리는 동안은 허용 거리(b)가 거의 쌓이지 않아 대시를 잇달아 쓰면 바닥나 뒤로 되돌려졌다 → 알려 오면 그만큼 허용 거리에 더해 준다
    this.onMessage('ninjaStep', (client) => {
      const p = this.state.players.get(client.sessionId);
      const prev = this.last.get(client.sessionId);
      if (!p || !prev || p.cuff || p.j2 !== 'ninja') return;
      const now = Date.now();
      if (now - (prev.stepAt ?? 0) < 250) return; // 너무 잦으면 봐 주지 않는다 (대시 쿨타임보다 짧게: 통신이 밀린 만큼 여유)
      prev.stepAt = now;
      prev.b = (prev.b ?? 0) + JOB2.ninja.step.dist + 0.3;
    });

    // 어쌔신 미끄러지기 (그림자 걸음 · 섀도 스텝): [닿을 곳 x, z (cm)]. 몬스터 등 뒤로 짧은 시간에 미끄러져 가므로 그 거리만큼 허용 거리에 더한다
    this.onMessage('slip', (client, m) => {
      const p = this.state.players.get(client.sessionId);
      const prev = this.last.get(client.sessionId);
      if (!p || !prev || !Array.isArray(m) || p.cuff || p.j2 !== 'assassin') return;
      const now = Date.now();
      if (now - (prev.slipAt ?? 0) < 200) return;
      const d = Math.hypot(fromCm(Number(m[0]) | 0) - prev.x, fromCm(Number(m[1]) | 0) - prev.z);
      if (!(d <= Math.max(SKILLS.assassinStep.range, JOB2.assassin.slip.range) + 3)) return; // 몬스터 몸집만큼 여유 (등 뒤는 몬스터 너머)
      prev.slipAt = now;
      prev.slipD = d + 0.3;
      prev.b = (prev.b ?? 0) + d + 0.3;
    });

    this.onMessage('perf', (client, m) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !Array.isArray(m) || m.length < 4) return;
      const [fps, low, hitch, gq] = m.slice(0, 4).map((v) => Math.max(0, Math.min(255, Number(v) | 0)));
      Object.assign(p, { fps, fpsLow: low, hitch, gq });
      p.pd = m.slice(4, 14).map((v) => Math.max(0, Math.min(99999, Number(v) | 0))).join(',');
      p.pa = m.slice(15, 19).map((v) => Math.max(0, Math.min(99999, Number(v) | 0))).join(',');
      p.pl = typeof m[14] === 'string' ? m[14].replace(/[^\w.:;|@?$-]/g, '').slice(0, 200) : '';
      // 선생님 기록 (관찰 도구 없이도 서버 기록에 남는다): 1분마다 학생별 FPS 를 모으고, 0.3초 넘게 멈춘 장면은 바로 한 줄로
      const s = this.perfLog.get(p.name) ?? { fps: [], low: 255, worst: 0, gq: 0, rtt: [], miss: 0 };
      s.fps.push(fps); s.low = Math.min(s.low, low); s.worst = Math.max(s.worst, hitch); s.gq = gq;
      s.where = `${p.pd.split(',')[8] === '1' ? '들판' : '마을'} ${p.pd.split(',')[7]}번`; // 마지막으로 알려 온 곳·그리기 횟수
      const ws = client.ref; // 그동안 잰 인터넷 왕복 시간 (watchClose)
      if (ws?.__rtt) { s.rtt.push(...ws.__rtt); s.miss += ws.__miss; ws.__rtt = []; ws.__miss = 0; }
      this.perfLog.set(p.name, s);
      // 로딩 화면 동안 셰이더를 모두 미리 준비하는데(main.js warmStep), 그 뒤에 새로 생긴 셰이더가 있으면 한 줄로 (아직 못 챙긴 것이 있다는 뜻)
      const late = Math.max(0, Math.min(9999, Number(m[20]) | 0));
      const was = this.lateShaders.get(client) ?? 0;
      if (late > was) console.log(`[늦은 셰이더] ${p.name} +${late - was} (모두 ${late}) · ${p.pd.split(',')[8] === '1' ? '들판' : '마을'}`);
      this.lateShaders.set(client, late);
      if (hitch >= 30) {
        const [logic, render, after, outside, prog, tex, , calls, field, heap] = p.pd.split(',').map(Number);
        const msg = typeof m[19] === 'string' ? m[19].replace(/[^\w:.-]/g, '').slice(0, 40) : ''; // 10초 중 가장 오래 걸린 통신 처리 (종류:ms)
        console.log(`[멈춤] ${p.name} ${(hitch / 100).toFixed(1)}초 · 계산 ${logic} 그리기 ${render} 그린 뒤 ${after} 장면 밖 ${outside}ms`
          + ` · 새 셰이더 ${prog} 새 텍스처 ${tex} · 그리기 ${calls}번 · ${field ? '들판' : '마을'} · 메모리 ${heap}MB · FPS ${fps} · ${gq & 1 ? '가벼운' : '고화질'}${gq >> 1 ? `-${gq >> 1}` : ''}${msg ? ` · 통신 ${msg}` : ''}${p.pl ? ` · 코드 ${p.pl}` : ''}`);
      }
    });
    // 멈춘 화면을 새로 고치기 직전 기록 (화면이 탭에 적어 두었다가 다시 들어와 보낸다: main.js 'freeze')
    this.onMessage('freeze', (client, m) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !Array.isArray(m)) return;
      const n = (v) => Math.max(0, Math.min(999999, Number(v) | 0));
      const [logic, render, after, outside] = m.slice(3, 7).map(n);
      const code = typeof m[2] === 'string' ? m[2].replace(/[^\w.:;|@?$-]/g, '').slice(0, 200) : '';
      console.log(`[새로고침 전 멈춤] ${p.name} 마지막 장면 뒤 ${(n(m[0]) / 1000).toFixed(1)}초 · 가장 긴 장면 ${(n(m[1]) / 1000).toFixed(1)}초`
        + ` · 계산 ${logic} 그리기 ${render} 그린 뒤 ${after} 장면 밖 ${outside}ms${code ? ` · 코드 ${code}` : ''}`
        // 탭이 보이는 채로 멈췄으면 진짜 멈춤, 가려져 있었으면 다른 탭에 갔다 와서 새로 고친 것 (예전 화면은 이 값을 안 보낸다)
        + (m.length > 13 ? ` · ${n(m[12]) ? `탭 가려진 지 ${(n(m[12]) / 1000).toFixed(1)}초` : '탭 보이는 중'} · 화면 연 지 ${n(m[13])}초` : '')
        + (m.length > 14 ? ` · 그래픽 끊김 ${n(m[14])}번` : ''));
    });
    // 늦은 셰이더가 무엇인지 (main.js countLate 'lateWhat': [들판이면 1, 설명 …]). 셰이더 미리 준비에 견본을 더 넣을 곳을 찾는다
    this.onMessage('lateWhat', (client, m) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !Array.isArray(m)) return;
      for (const w of m.slice(1, 6)) {
        if (typeof w === 'string') console.log(`[늦은 셰이더 무엇] ${p.name} · ${m[0] === 1 ? '들판' : '마을'} · ${w.slice(0, 100).replace(/\s+/g, ' ')}`);
      }
    });
    // 그래픽 끊김·기기 정보 (main.js 'gpu'): 화면이 몇 초씩 굳는 것이 그래픽 장치 탓인지, 특정 기기만 그런지 가린다
    // 줄 모양은 서버 상태 보기 워크플로가 이름을 지우고 모을 수 있게 '[종류] 이름 · 고정 낱말 …' 로 둔다
    this.onMessage('gpu', (client, m) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !m || typeof m !== 'object') return;
      const n = (v) => Math.max(0, Math.min(999999, Number(v) || 0));
      const s = (v, len) => String(v ?? '').replace(/[^\w ().,/:+-]/g, '').slice(0, len);
      if (m.ev === 'device') {
        this.devTag.set(p.name, devShort(s(m.name, 120)));
        console.log(`[기기] ${p.name} · 그래픽 ${s(m.name, 120) || '알 수 없음'} · ${s(m.os, 10)} · 화면 ${n(m.w)}x${n(m.h)}x${n(m.dpr).toFixed(2)}`
          + ` · 코어 ${n(m.cores)} · 메모리 ${n(m.mem)}GB · 준비 ${n(m.ready)}초${m.low ? ' · 가벼운' : ''}`);
      } else if (m.ev === 'lost') {
        console.log(`[그래픽 끊김] ${p.name} · 화면 연 지 ${n(m.open)}초 · ${m.field ? '들판' : '마을'} · ${m.hidden ? '탭 가려짐' : '탭 보이는 중'}`
          + ` · 그리기 ${n(m.calls)}번 텍스처 ${n(m.tex)} 도형 ${n(m.geo)}${m.low ? ' · 가벼운' : ''}`);
      } else if (m.ev === 'restored') {
        console.log(`[그래픽 되찾음] ${p.name} · ${(n(m.ms) / 1000).toFixed(1)}초 만에`);
      }
    });
    // 친구 캐릭터 만들기에서 0.1초 넘게 걸린 단계 (main.js slowStep). 이름 대신 기기로 남긴다
    this.onMessage('slow', (client, m) => {
      const p = this.state.players.get(client.sessionId);
      if (p && Array.isArray(m)) console.log(`[느린 단계] ${this.devTag.get(p.name) ?? '기기 모름'} · ${String(m[0]).replace(/[^가-힣· ]/g, '').slice(0, 20)} ${Math.max(0, Math.min(99999, Number(m[1]) | 0))}ms`);
    });
    // 화면을 그리다 난 오류 (main.js 장면 반복): 예전에는 이때 화면이 굳었다
    this.onMessage('err', (client, m) => {
      const p = this.state.players.get(client.sessionId);
      if (p && typeof m === 'string') console.log(`[화면 오류] ${p.name} ${m.slice(0, 600).replace(/\s+/g, ' ')}`);
    });
    // 1분마다 학생별 FPS 한 줄 (이름 평균/가장 낮은 0.5초/가장 긴 장면 초, 가벼운 모드는 *)
    this.perfLog = new Map();
    this.devTag = new Map(); // 학생 이름 → 그래픽 장치 짧은 이름 ([FPS 기기] 줄)
    this.lateShaders = new WeakMap(); // 학생 연결 → 마지막으로 알려 온 늦은 셰이더 수
    this.clock.setInterval(() => { // 방이 닫히면 함께 멈춘다
      if (!this.perfLog.size) return;
      const all = []; // 모두의 인터넷 왕복 시간 (ms)
      let missAll = 0;
      const rows = [...this.perfLog].map(([name, s]) => {
        const avg = Math.round(s.fps.reduce((a, b) => a + b, 0) / s.fps.length);
        all.push(...s.rtt);
        missAll += s.miss;
        const net = s.rtt.length ? ` 망${Math.round(s.rtt.reduce((a, b) => a + b, 0) / s.rtt.length)}~${Math.max(...s.rtt)}ms${s.miss ? ` 놓침${s.miss}` : ''}` : '';
        return { name, avg, text: `${name}${s.gq & 1 ? '*' : ''} ${avg}/${Math.round(s.low)}/${(s.worst / 100).toFixed(1)}s${net}`,
          dev: `${this.devTag.get(name) ?? '기기 모름'}${s.gq & 1 ? '*' : ''} ${avg}/${Math.round(s.low)}/${(s.worst / 100).toFixed(1)}s ${s.where}` };
      }).sort((a, b) => a.avg - b.avg);
      // 인터넷 한 줄 요약: 가운데 값이 작은데 화면이 멈췄으면 기기 쪽, 가운데 값·가장 느린 값이 크거나 놓침이 많으면 학교 인터넷 쪽
      all.sort((a, b) => a - b);
      const netSum = all.length ? ` | 인터넷 왕복 가운데 ${all[all.length >> 1]}ms · 가장 느린 ${all[all.length - 1]}ms · 놓침 ${missAll}번` : '';
      console.log(`[FPS 1분] ${rows.length}명 (평균/가장 낮은/가장 긴 멈춤, *가벼운, 망=인터넷 왕복 평균~가장 느린)${netSum}: ${rows.map((r) => r.text).join(' · ')}`);
      // 같은 줄을 이름 대신 기기로 (서버 상태 보기는 이름을 지우므로, 어느 기기가 느린지는 이 줄로 본다): 기기 평균/가장 낮은/가장 긴 멈춤 곳 그리기 횟수
      console.log(`[FPS 기기] ${rows.map((r) => r.dev).join(' · ')}`);
      this.perfLog.clear();
    }, 60000);

    // 외형 바꾸기: 공짜 꾸미기 창을 없앴다 (2026-12-17). 옷은 옷가게·소품샵에서 돈 주고 사고, 머리·얼굴은 미용실에서 바꾼다.
    // 예전 화면이 보내도 무시한다 (테스트 서버도 마찬가지)
    this.onMessage('look', () => {});
    this.onMessage('away', (client, hidden) => this.cats.away(client.sessionId, !!hidden)); // 탭이 가려짐 · 다시 보임 (고양이 맡기기)
  }

  // 학생마다 보이는 친구 고르기: 같은 맵(마을/들판)이고 보이는 거리 안이면 넣고, 그보다 넉넉히 멀어지면 뺀다.
  // 자기 자신은 늘 보인다. 관찰 도구(watch)는 모두를 본다
  updateViews() {
    const all = [...this.state.players.entries()];
    for (const client of this.clients) {
      const view = client.view;
      const me = this.state.players.get(client.sessionId);
      if (!view || !me) continue;
      let shown = this.shown.get(client.sessionId); // 다시 접속해도 sessionId·view 는 그대로 이어진다
      if (!shown) this.shown.set(client.sessionId, (shown = new Set()));
      const reach = this.reach.get(client.sessionId) ?? VIEW_DEFAULT;
      const mx = fromCm(me.x);
      const mz = fromCm(me.z);
      const field = mapKey(mx, mz, inField(mx, mz)); // 같은 맵: 마을 · 들판 · 같은 집 안
      const slot = duelSlot(mx, mz); // 같은 활쏘기 대결장 안이면 거리와 상관없이 본다 (대결장 120m 를 화살이 80m 날아가는데 보이는 거리는 45m 남짓이었다)
      for (const [sid, p] of all) {
        if (sid === client.sessionId) continue;
        const x = fromCm(p.x);
        const z = fromCm(p.z);
        const d = Math.hypot(x - mx, z - mz);
        const sameMap = mapKey(x, z, inField(x, z)) === field;
        const was = shown.has(sid);
        const see = this.watchers.has(client.sessionId) || (sameMap && d < reach + (was ? VIEW_OUT : VIEW_IN)) || (slot >= 0 && duelSlot(x, z) === slot);
        if (see && !was) { view.add(p); shown.add(sid); }
        else if (!see && was) { view.remove(p); shown.delete(sid); }
      }
      for (const sid of shown) if (!this.state.players.has(sid)) shown.delete(sid); // 나간 친구 (상태에서 지우면 화면에서도 저절로 빠진다)
      // 곤충: 내 둘레 BUG_VIEW 안. 고양이를 맡은 화면은 고양이가 곤충을 찾으므로 고양이 둘레도 (server/cats.js)
      let bugs = this.bugShown.get(client.sessionId);
      if (!bugs) this.bugShown.set(client.sessionId, (bugs = new Set()));
      const eyes = [[mx, mz], ...(client.sessionId === this.cats?.host ? this.cats.pos.filter(Boolean).map((c) => [c.x, c.z]) : [])];
      const seeAll = this.watchers.has(client.sessionId);
      for (const [id, b] of this.state.bugs) {
        const x = fromCm(b.x);
        const z = fromCm(b.z);
        const was = bugs.has(id);
        const r = BUG_VIEW + (was ? VIEW_OUT : 0);
        const see = seeAll || eyes.some(([ex, ez]) => (x - ex) ** 2 + (z - ez) ** 2 < r * r);
        if (see && !was) { view.add(b); bugs.add(id); }
        else if (!see && was) { view.remove(b); bugs.delete(id); }
      }
      for (const id of bugs) if (!this.state.bugs.has(id)) bugs.delete(id); // 잡히거나 날아간 곤충
    }
  }

  // 화석 자리 하나를 마을(또는 들판)의 팔 수 있는 빈 땅에 새로 만든다. plaza: 광장에서 9~16m 안쪽 (늘 하나는 여기에)
  addFossilSpot(field = false, plaza = false) {
    if (plaza && TEST_FOSSIL) { // 시험판: 늘 같은 자리 (구덩이를 덮고 다시 파면 또 나온다)
      const f = new FossilSpot();
      f.x = toCm(TEST_FOSSIL.x);
      f.z = toCm(TEST_FOSSIL.z);
      this.state.fossils.set(String(++this.fossilId), f);
      this.plazaFossil = String(this.fossilId);
      return;
    }
    for (let tries = 0; tries < 400; tries++) {
      const a = Math.random() * Math.PI * 2;
      const r = 9 + Math.random() * 7;
      const x = plaza ? SPAWN.x + Math.cos(a) * r : field ? FIELD.x + (Math.random() * 2 - 1) * FIELD.r * 0.8 : (Math.random() * 2 - 1) * HALF * 0.9;
      const z = plaza ? SPAWN.z + Math.sin(a) * r : field ? FIELD.z + (Math.random() * 2 - 1) * FIELD.r * 0.8 : (Math.random() * 2 - 1) * HALF * 0.9;
      if (inField(x, z) !== field || !groundKind(x, z)) continue;
      if (nearWater(x, z, 2)) continue; // 강·호수·바다 가장자리는 화면에서 물에 걸쳐 보이므로 2m 넘게 떨어진 곳만
      if (!field && Math.hypot(x - SPAWN.x, z - SPAWN.z) < 8) continue; // 광장 바로 옆은 피한다
      let near = false;
      for (const o of [...this.state.fossils.values(), ...this.state.holes.values(), ...this.state.plants.values()]) {
        if (Math.hypot(fromCm(o.x) - x, fromCm(o.z) - z) < 3) near = true;
      }
      if (near) continue;
      const f = new FossilSpot();
      f.x = toCm(x);
      f.z = toCm(z);
      this.state.fossils.set(String(++this.fossilId), f);
      if (plaza) this.plazaFossil = String(this.fossilId);
      return;
    }
  }

  // 사막 유물 자리 하나: 길(오솔길까지) 곁 모래땅에. 오아시스 풀밭·보스 싸움터는 피한다
  addRelicSpot() {
    for (let tries = 0; tries < 2000; tries++) {
      const x = DESERT.x0 + Math.random() * (DESERT.x1 - DESERT.x0), z = DESERT.z0 + Math.random() * (DESERT.z1 - DESERT.z0);
      const d = desertPathDist(x, z);
      if (d < DESERT_PATH_HALF + 1 || d > RELIC_SPOTS.path || groundKind(x, z) !== 'sand') continue;
      if (OASES.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 1) || DESERT_BOSSES.some((b) => Math.hypot(x - b.x, z - b.z) < b.arena)) continue;
      if ([...this.state.fossils.values()].some((o) => Math.hypot(fromCm(o.x) - x, fromCm(o.z) - z) < 14) || [...this.state.holes.values()].some((o) => Math.hypot(fromCm(o.x) - x, fromCm(o.z) - z) < 3)) continue;
      const f = new FossilSpot();
      f.x = toCm(x);
      f.z = toCm(z);
      this.state.fossils.set(String(++this.fossilId), f);
      return;
    }
  }

  // 설산 얼음 속 보물 자리 하나: 길 곁 눈밭에. 쉼터·보스 싸움터·호수는 피한다
  addIceSpot() {
    for (let tries = 0; tries < 2000; tries++) {
      const x = MOUNT.x0 + Math.random() * (MOUNT.x1 - MOUNT.x0), z = MOUNT.z0 + Math.random() * (MOUNT.z1 - MOUNT.z0);
      const d = mountPathDist(x, z);
      if (d < MOUNT_PATH_HALF + 1 || d > ICE_SPOTS.path || groundKind(x, z) !== 'snow') continue;
      if (RESTS.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 1) || MOUNT_BOSSES.some((b) => Math.hypot(x - b.x, z - b.z) < b.arena)) continue;
      if ([...this.state.fossils.values()].some((o) => Math.hypot(fromCm(o.x) - x, fromCm(o.z) - z) < 14) || [...this.state.holes.values()].some((o) => Math.hypot(fromCm(o.x) - x, fromCm(o.z) - z) < 3)) continue;
      const f = new FossilSpot();
      f.x = toCm(x);
      f.z = toCm(z);
      this.state.fossils.set(String(++this.fossilId), f);
      return;
    }
  }

  // 들어오기 전 확인: 학급 마을이면 학생 개인 코드, 체험 마을이면 테스트 서버에서만
  onAuth(client, options = {}) {
    if (!this.classCode) {
      if (!GUEST) throw new ServerError(4003, '학급 코드를 넣고 들어와요');
      return { guest: true };
    }
    const who = classes.checkStudent(this.classCode, options.sid, options.key);
    if (who.error) throw new ServerError(4003, who.error);
    return who;
  }

  // 땅에 물건 하나 놓기 (누구나 주울 수 있고 life 초 뒤 사라짐) → 번호
  putDrop(x, z, f, k = -1, life = DROP_LIFE) {
    const d = new Drop();
    d.x = toCm(x);
    d.z = toCm(z);
    d.f = f;
    d.k = k;
    const id = String(++this.dropId);
    this.state.drops.set(id, d);
    this.dropAt.set(id, Date.now() + life * 1000);
    return id;
  }

  // 파티 경험치 나누기: 몬스터를 함께 싸운 학생(fighters) 둘레의 같은 파티 친구 중 직접 싸우지 않은 친구도
  // 그 몬스터를 혼자 잡았을 때 경험치의 PARTY_SHARE 만큼 받는다 (부산물·퀘스트는 직접 싸운 학생만)
  partyShare(kind, lv, fighters, mul = 1) { // mul: 던전 몬스터 배수 (1 넘는 덤은 싸운 사람만)
    const fought = new Set(fighters);
    const near = new Set();
    for (const sid of fought) for (const m of this.party.mates(sid)) if (!fought.has(m)) near.add(m);
    for (const sid of near) {
      const q = this.state.players.get(sid);
      if (q) q.xp += huntXp(killXp(kind, lv, levelOf(q.xp).lv) * Math.min(1, mul) * PARTY_SHARE * (1 + this.healer.xpAdd(sid)), q); // 환영(힐러): 받는 몫의 절반을 더
    }
  }

  // 몬스터 부산물 떨어뜨리기: 때린 학생(hitters)마다 따로 굴려 나온 만큼 몬스터 자리(at) 둘레 땅에 한 덩이씩 놓는다.
  // 가방에 바로 들어가지 않고 X로 주워야 하며, 그 몬스터를 때린 학생들만 주울 수 있다 (Drop.o)
  // 던전 보스는 난이도(diff)마다 더 떨어지는 부산물(애기곰 발톱)이 있고, 함께 싸운 학생마다 그 던전(dk)의 보상 상자가 하나씩 놓인다 (그 학생만 열 수 있음)
  // (엄마곰의 굴에서 불려 나온 애기곰은 보스가 아니라 상자가 없다)
  dropLoot(kind, at, hitters, diff = -1, dk = -1) {
    const o = hitters.join(',');
    const D = DUNGEONS[dk];
    const box = diff >= 0 && D && D.mobs[D.boss]?.kind === kind;
    for (const sid of hitters) {
      if (!this.state.players.has(sid)) continue;
      const luck = this.party.bonus(sid).loot + this.healer.lootAdd(sid); // 환대(힐러)는 기본 확률의 절반을 더한다 · 파티 사냥이면 부산물이 더 잘 떨어진다 (보스는 늘 같은 개수)
      const got = rollLoot(kind, () => Math.random() / luck);
      for (const g of [got, ...bossExtraLoot(kind, diff)]) if (g) this.dropNear(at, g[0], g[1], o);
      const rune = runeOfKill(kind, !!LOOT_OF[kind]?.boss && diff < 0, () => Math.random() / luck); // 속성 룬: 아주 드물게, 그 학생 몫으로 (던전 보스는 상자에서)
      if (rune) this.dropNear(at, rune, 1, sid, DROP_LIFE * 5);
      if (box) this.dropNear(at, dgBoxId(diff, dk), 1, sid, DROP_LIFE * 5, 1.2); // 보상 상자: 3분이 아니라 15분 남음
    }
  }
  // 속성 룬을 얻음 (shared/magic.js): 가방에 넣고 알린다. 가방이 꽉 찼으면 발밑에 놓는다 (그 학생만 주울 수 있음)
  giveRune(client, p, rune) {
    if (!rune) return;
    if (bagRoom(p.bag, rune, p.bl) > 0) p.bag.set(rune, (p.bag.get(rune) ?? 0) + 1);
    else this.dropNear({ x: fromCm(p.x), z: fromCm(p.z) }, rune, 1, client.sessionId, DROP_LIFE * 5);
    client.send('rune', rune);
  }
  runeLife(client, p, what) { this.giveRune(client, p, runeOfLife(what)); } // 생활을 한 번 할 때마다 아주 낮은 확률로
  // 애기곰 보상 상자 열기: 경험치 · 돈 · 무작위 물건 하나. 가방이 꽉 차면 열지 않고 'full' (상자는 그대로)
  // 꽉 찼을 때 뽑은 물건을 기억해 두어, 거듭 눌러 원하는 물건이 나올 때까지 다시 뽑지 못하게 한다
  openDgBox(client, p, id, bd) {
    const d = this.state.drops.get(id);
    if (!d) return false;
    this.boxRoll ??= new Map(); // 상자 번호 → 뽑아 둔 것
    const g = this.boxRoll.get(id) ?? rollDgBox(bd, Math.random, dgBoxKind(d.f));
    if (bagRoom(p.bag, g.item, p.bl) < g.n) { this.boxRoll.set(id, g); client.send('dgBox', ['full', g.item, 0, 0, 0, dgBoxKind(d.f)]); return false; }
    this.boxRoll.delete(id);
    p.bag.set(g.item, (p.bag.get(g.item) ?? 0) + g.n);
    p.c = Math.min(MONEY_MAX, (p.c ?? 0) + g.money);
    const xp = huntXp(g.xp, p);
    p.xp += xp;
    this.state.drops.delete(id);
    this.dropAt.delete(id);
    client.send('dgBox', ['ok', g.item, g.n, g.money, xp, dgBoxKind(d.f)]);
    this.giveRune(client, p, runeOfDungeon(bd));
    return true;
  }
  // 던전 칸 k 를 나가는 학생: 아직 안 연 내 보상 상자는 바로 열어 준다 (판이 비면 땅에 떨어진 것은 모두 치우므로)
  openDgBoxesOf(client, k) {
    const p = this.state.players.get(client.sessionId);
    if (!p) return;
    for (const [id, d] of [...this.state.drops]) {
      const bd = dgBoxDiff(d.f);
      if (bd >= 0 && d.o === client.sessionId && dgSlot(fromCm(d.x), fromCm(d.z)) === k) this.openDgBox(client, p, id, bd);
    }
  }
  // 던전 칸 k 의 판이 끝남: 그 칸 땅에 남은 부산물·보상 상자를 치운다 (다음 판에 남의 것이 보이지 않게)
  clearDgDrops(k) {
    for (const [id, d] of [...this.state.drops]) {
      if (dgSlot(fromCm(d.x), fromCm(d.z)) !== k) continue;
      this.state.drops.delete(id);
      this.dropAt.delete(id);
      this.boxRoll?.delete(id);
    }
  }
  // ── 던전 땅에 놓인 것을 서버가 다시 켜져도(배포) 되살리기: 판과 함께 파일에 적는다 (server/dungeon.js) ──
  // 던전 칸 k 땅에 놓인 것 모두. 주울 수 있는 학생(Drop.o 는 접속 번호라 서버가 다시 켜지면 바뀐다)은 저장 열쇠로 적는다 (who · 누구나면 null)
  dgDropsOf(k) {
    const out = [];
    for (const [id, d] of this.state.drops) {
      if (dgSlot(fromCm(d.x), fromCm(d.z)) !== k) continue;
      const who = d.o ? [...new Set([...(this.dropWho?.get(id) ?? []), ...d.o.split(',').map((s) => this.who.get(s)?.id).filter(Boolean)])] : null;
      out.push({ x: d.x, z: d.z, f: d.f, k: d.k, n: d.n || 1, who, at: this.dropAt.get(id) ?? 0, t: this.tossed.has(id) ? 1 : 0, roll: this.boxRoll?.get(id) });
    }
    return out;
  }
  // 적어 둔 것을 다시 땅에 놓는다 (사라질 시각·버린 것 표시·뽑아 둔 상자 내용도 그대로). 주인이 있던 것은 주인이 돌아올 때까지 아무도 못 줍는다 ('-')
  putDgDrops(list) {
    this.dropWho ??= new Map(); // 되살린 물건 번호 → 주울 수 있는 학생 저장 열쇠들
    for (const s of list) {
      if (!(s.at > Date.now())) continue;
      const id = this.putDrop(0, 0, s.f, s.k ?? -1);
      const d = this.state.drops.get(id);
      d.x = s.x;
      d.z = s.z;
      this.dropAt.set(id, s.at);
      if (s.n > 1) d.n = s.n;
      if (s.who) { d.o = '-'; this.dropWho.set(id, s.who); }
      if (s.t) this.tossed.add(id);
      if (s.roll) (this.boxRoll ??= new Map()).set(id, s.roll);
    }
  }
  // 하던 학생이 돌아옴 (저장 열쇠 id → 새 접속 번호 sid): 그 학생 것이던 물건을 다시 주울 수 있게
  dgDropsBack(id, sid) {
    for (const [did, ids] of this.dropWho ?? []) {
      const d = this.state.drops.get(did);
      if (!d) { this.dropWho.delete(did); continue; }
      if (ids.includes(id) && !d.o.split(',').includes(sid)) d.o = d.o === '-' ? sid : `${d.o},${sid}`;
    }
  }
  // 같은 학생이 새 접속으로 다시 들어옴 (old → sid): 주울 수 있는 학생 표시도 새 접속 번호로
  dropsSwap(old, sid) {
    for (const d of this.state.drops.values()) if (d.o?.split(',').includes(old)) d.o = d.o.split(',').map((s) => (s === old ? sid : s)).join(',');
  }
  // 자리(at) 둘레(spread m 안)에 땅에 놓기 (갈 수 없는 곳은 피함). o: 주울 수 있는 학생들
  dropNear(at, f, n, o, life = DROP_LIFE * 2, spread = 0.7) {
    let x = at.x;
    let z = at.z;
    this.dungeon.useAt(x, z); // 던전이면 이 학급 방의 가시덤불 상태로
    for (let tries = 0; tries < 10; tries++) { // 몬스터 자리 둘레에 흩어진다 (갈 수 없는 곳은 피함)
      const a = Math.random() * Math.PI * 2;
      const d = 0.3 + Math.random() * spread;
      const tx = at.x + Math.cos(a) * d;
      const tz = at.z + Math.sin(a) * d;
      if (!isBlocked(tx, tz, 0.15)) { x = tx; z = tz; break; }
    }
    const id = this.putDrop(x, z, f, -1, life);
    const d = this.state.drops.get(id);
    if (n > 1) d.n = n;
    d.o = o;
  }

  // 학생 저장: 가방·도감·경험치·직업·외형·색 (체험 학생은 '_guest' 에 이름으로: 테스트 서버에서 새로 고쳐도 이어서)
  saveOf(sessionId) {
    const p = this.state.players.get(sessionId);
    const who = p && this.who?.get(sessionId);
    if (!who) return;
    classes.storeSave(this.classCode || '_guest', who.id, {
      bag: Object.fromEntries(p.bag), dex: Object.fromEntries(p.dex), xp: p.xp, job: p.job, look: p.look, color: p.color, c: p.c, own: p.own, cl: p.cl, co: p.co, up: p.up, tut: p.tut, tutv: TUT_VER, mq: p.mq, mqv: MQ_VER, mt: p.mt, mk: p.mk || undefined, tq: p.tq, sk: p.sk, qk: p.qk, aq: p.aq, pk: p.pk, j2: p.j2, dog: p.dog, dg: p.dg, hw: p.hw || undefined, hk: p.hk || undefined, jq: p.jq, js: p.js, jn: p.jn, jv: p.jv || undefined, s35: 1, qd: p.qd || undefined, s40: 1, dc: p.dc, bl: p.bl, ao: p.ao, aw: p.aw, ti: p.ti, tt: p.tt, st: Object.fromEntries(p.st ?? []), en: p.en, mg: p.mg || undefined, ar: p.ar === AMMO_OLD ? undefined : p.ar, bo: p.bo === AMMO_OLD ? undefined : p.bo, du: who.du ?? undefined, ks: who.ks === null ? undefined : who.ks ?? 0, qs: who.qs === null ? undefined : who.qs ?? 0, home: who.home, lot: who.lot, hq: who.hq, dq: who.dq, ru: who.ru, ab: who.ab, mc: who.mc, oa: who.oa || undefined, mr: who.mr || undefined, tl: who.tl, ms: who.ms, ml: who.ml,
    });
  }
  saveAll() {
    for (const sid of this.who?.keys() ?? []) this.saveOf(sid);
  }
  // 저장해 둔 것을 캐릭터에 되돌림 (값은 다시 검사한다)
  loadInto(p, save) {
    if (!save) return;
    const n = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
    for (const [k0, v] of Object.entries(save.bag ?? {})) { const k = OLD_FLOWER[k0] ?? k0; if (typeof k === 'string' && k.length <= 40 && n(v, BAG_MAX) > 0) p.bag.set(k, n((p.bag.get(k) ?? 0) + n(v, BAG_MAX), BAG_MAX)); }
    for (const [k0, v] of Object.entries(save.dex ?? {})) { const k = OLD_FLOWER[k0] ?? k0; if (typeof k === 'string' && k.length <= 40 && n(v, 65535) > 0) p.dex.set(k, n((p.dex.get(k) ?? 0) + n(v, 65535), 65535)); }
    p.xp = n(save.xp, 4e9);
    if (typeof save.job === 'string' && (save.job === '' || JOBS[save.job]?.main)) p.job = save.job;
    p.c = n(save.c, MONEY_MAX);
    p.own = ownText(ownList(save.own));
    p.cl = clothList(save.cl).join(',');
    p.co = JSON.stringify(origList(save.co));
    p.up = upList(save.up).join(',');
    if (hadZap(save.up)) p.bag.set('rune_electric', Math.min(BAG_MAX, (p.bag.get('rune_electric') ?? 0) + 1)); // 없앤 전기 손잡이는 전기 룬 하나로 (다음 저장부터 up 에 zap 이 없어 한 번만)
    p.tut = Math.min(TUT_MAX, tutMigrate(n(save.tut, TUT_MAX), n(save.tutv, TUT_VER))); // 튜토리얼에 단계를 끼워 넣은 판이면 새 차례로 옮긴다 (shared/world.js TUT_INSERTS)
    p.mq = Math.min(MQ_MAX, mqMigrate(n(save.mq, MQ_MAX), n(save.mqv, MQ_VER))); // 메인 퀘스트에 단계를 끼워 넣은 판이면 새 차례로 옮긴다 (shared/world.js MQ_INSERTS)
    p.mt = save.mt === undefined ? mainTalked(p.mq) : n(save.mt, MAIN_QUEST.length * 2);
    p.mk = huntText(huntGot(save.mk, mainHunt(p.mq, p.mt)));
    p.sk = skillList(save.sk).join(',');
    p.qk = n(save.qk, 255);
    p.pk = n(save.pk, 65535);
    p.aq = n(save.aq, 255);
    // Lv 20 직업 액티브가 퀘스트로 바뀌기 전(저장에 aq 가 없음)에 이미 저절로 배운 학생은 그대로 배운 것으로 둔다
    { const aid = jobActive(p.job); if (save.aq === undefined && aid && levelOf(p.xp).lv >= SKILLS[aid].lv && !skillList(p.sk).includes(aid)) p.sk = [...skillList(p.sk), aid].join(','); }
    // 2차 전직: 1차 직업에 맞는 갈래만 받는다 (아니면 처음부터)
    const j2ok = (k) => typeof k === 'string' && Object.hasOwn(JOB2, k) && JOB2[k].base === p.job;
    p.j2 = j2ok(save.j2) ? save.j2 : '';
    p.dog = p.j2 === 'hunt' && typeof save.dog === 'string' ? cleanDog(save.dog) : '';
    p.hw = p.j2 === 'hunt' && typeof save.hw === 'string' ? cleanDog(save.hw, HAWK_NAME) : '';
    p.hk = p.j2 === 'hunt' && dogCoat(n(save.hk, 15)) < HAWK_COATS ? n(save.hk, 15) : 0;
    p.dg = p.j2 === 'hunt' && dogCoat(n(save.dg, 15)) < DOG_COATS ? n(save.dg, 15) : hasAuraSwitch(p.j2) ? n(save.dg, 255) & AURA_OFF : 0;
    p.jq = !p.j2 && j2ok(save.jq) ? save.jq : '';
    const sid = job2Active(p.j2); // Lv 35 스킬 퀘스트 (js·jn 을 이어 쓴다)
    p.js = p.jq ? Math.max(1, Math.min(JOB2[p.jq].steps.length, n(save.js, 255))) : sid ? n(save.js, Math.max(JOB2_QUESTS[sid].steps.length, LV40_QUESTS[job2Final(p.j2)]?.steps.length ?? 0)) : 0;
    p.jn = p.jq || sid ? n(save.jn, 65535) : 0;
    { const st = JOB2[p.jq]?.steps[p.js - 1]; if (st?.by === 'variety') { const got = varietyGot(save.jv, st); p.jv = huntText(got); p.jn = varietySum(got, st); } }
    // Lv 35 액티브가 퀘스트로 바뀌기 전(저장에 s35 가 없음)에 이미 저절로 배운 학생은 그대로 배운 것으로 둔다
    if (save.s35 === undefined && sid && levelOf(p.xp).lv >= SKILLS[sid].lv && !skillList(p.sk).includes(sid)) p.sk = [...skillList(p.sk), sid].join(',');
    // Lv 40 스킬 둘(액티브·패시브)이 퀘스트로 바뀌기 전(저장에 s40 이 없음)에 이미 저절로 배운 학생은 그대로 배운 것으로 둔다. 퀘스트는 이야기와 경험치를 받도록 열려 있다
    { const fid = job2Final(p.j2); if (save.s40 === undefined && fid && levelOf(p.xp).lv >= SKILLS[fid].lv) p.sk = [...new Set([...skillList(p.sk), fid, LV40_QUESTS[fid].passive])].join(','); }
    p.qd = doneList(save.qd).join(',');
    // 훈련소가 생기기 전 저장(tq 없음)은 하던 직업·스킬 퀘스트를 모두 받은 것으로 이어 준다
    if (typeof save.tq === 'string') p.tq = questList(save.tq).join(',');
    else takeAllQuests(p);
    // 2차 직업: 지금 단계가 '종류마다 몇 마리씩'(Lv 40 궁사 3단계)이면 센 것을 잇고, 아니면 비운다 (받은 퀘스트까지 읽은 뒤라야 지금 단계를 안다)
    if (p.j2) { const st = job2Step(p); if (st?.by === 'variety') { const got = varietyGot(save.jv, st); p.jv = huntText(got); p.jn = varietySum(got, st); } else p.jv = ''; }
    p.dc = n(save.dc, DC_MAX);
    p.bl = FREE_LOOK && save.bl === BAG_INF ? BAG_INF : n(save.bl, 7); // 끝없는 가방은 테스트 서버에서만
    p.ao = armorList(save.ao).join(',');
    p.aw = wornList(save.aw, armorList(p.ao)).join(','); // 가진 것만, 부위마다 하나
    p.en = enhText(enhOf(save.en));
    p.mg = magicText(magicOf(save.mg));
    p.st = new MapSchema();
    for (const [k, v] of Object.entries(save.st ?? {})) if (/^\w{1,20}$/.test(k) && Number.isInteger(v) && v > 0) p.st.set(k, Math.min(4e9, v));
    p.tt = grantTitle(save.tt, ''); // 아는 기간제 칭호만 (지난 것도 목록에 흐리게 남긴다)
    p.ti = Object.hasOwn(TITLES, save.ti ?? '') && (!TITLES[save.ti].days || titleOk(save.ti, p)) ? save.ti : ''; // 단 칭호는 그대로 (얻은 조건은 달 때 봤다: 돈이 줄어도 떼지 않는다) · 기간제는 기한 안에만
    // 화살·볼트: 예전에는 브라우저에만 저장했다. 저장에 없으면 AMMO_OLD (화면이 그 브라우저에 남은 수를 한 번 옮겨 와 알려 준다)
    p.ar = save.ar === undefined ? AMMO_OLD : n(save.ar, ARROW.test);
    p.bo = save.bo === undefined ? AMMO_OLD : n(save.bo, BOLTS.test);
    // 색은 들어올 때 입장 화면에서 고른 것을 그대로 쓴다 (저장한 색은 나중에 다른 기기에서 처음 들어올 때 쓰려고 남겨 둠)
    // 미용실에서 바꾼 머리·얼굴과 옷 값만 남긴다 (공짜 꾸미기 창이 없다: 수업·테스트 서버 같음 · 예전에 꾸미기 창으로 입은 옷은 그대로 둔다)
    if (typeof save.look === 'string') {
      const sv = safeJson(save.look) ?? {};
      p.look = mergeLook(Object.fromEntries(CLOTH_KEYS.filter((k) => k in sv).map((k) => [k, sv[k]])), sv);
    }
  }

  onJoin(client, options = {}, auth = {}) {
    meter(client);
    watchClose(client);
    // 처음 위치: 광장 근처의 빈자리
    const built = standing(this.village); // 건물(Lv1~) 안에서 시작하면 갇힌다
    const blocked = (tx, tz) => isBlocked(tx, tz) || inBuilt(tx, tz, built) || decorSolid(tx, tz, this.village.decor) || this.houseAt(tx, tz);
    let x = SPAWN.x;
    let z = SPAWN.z;
    for (let i = 0; i < 30; i++) {
      const tx = SPAWN.x + (Math.random() * 2 - 1) * 4;
      const tz = SPAWN.z + (Math.random() * 2 - 1) * 3;
      if (!blocked(tx, tz)) { x = tx; z = tz; break; }
    }
    // 테스트 서버: 서버가 다시 켜져 새로 들어오는 경우 원래 있던 자리·방향으로 되돌려 준다 (화면이 보낸 spot).
    // 갈 수 있는 곳일 때만 받아 준다. 실제 수업 서버(FREE_LOOK 꺼짐)에서는 늘 광장에서 시작
    let r = 0;
    const spot = options.spot;
    if (FREE_LOOK && spot && Number.isFinite(spot.x) && Number.isFinite(spot.z)
      && !inDungeon(spot.x, spot.z) && !inRush(spot.x, spot.z) && !inAbyss(spot.x, spot.z) && !blocked(spot.x, spot.z)) { // 던전 안은 판이 끝나 문이 닫혔을 수 있어 광장에서 // 바다·나무 등 갈 수 없는 곳이면 광장에서 시작
      x = spot.x;
      z = spot.z;
      r = Math.max(0, Math.min(255, Number(spot.r) | 0));
    }
    const p = new Player();
    p.x = toCm(x);
    p.z = toCm(z);
    p.r = r;
    p.a = ANIM.IDLE;
    p.name = auth.guest ? cleanName(options.name) : auth.name; // 학급 학생은 선생님이 넣은 명단 이름
    p.color = Math.max(0, Math.min(COLORS.length - 1, Number(options.color) | 0));
    p.look = ''; // 새 캐릭터는 입장 화면에서 고른 색 무지티 + 기본 하의로 시작 (client/src/character.js lookFor). 옷은 옷가게에서 산다
    if (!p.bag) p.bag = new MapSchema();
    // 꽃씨는 이제 상점에서 산다 (예전 테스트 서버처럼 공짜로 주면 팔아서 튜토리얼 첫 단계를 건너뛴다)
    if (!p.dex) p.dex = new MapSchema();
    p.st = new MapSchema(); // 놀이·마을 기록 (저장이 있으면 loadInto 가 채운다)
    p.xp = 0; // 정하지 않으면 undefined 라서 += 하면 NaN
    p.job = '';
    p.c = 0; // 처음에는 돈도 장비도 없다
    p.own = '';
    p.cl = '';
    p.co = '';
    p.up = '';
    p.tut = 0;
    p.mq = 0;
    p.mt = 0;
    p.mk = '';
    p.tq = '';
    p.sk = '';
    p.qk = 0;
    p.aq = 0;
    p.pk = 0;
    p.j2 = '';
    p.dog = '';
    p.dg = 0;
    p.hw = '';
    p.hk = 0;
    p.jq = '';
    p.js = 0;
    p.jn = 0;
    p.jv = '';
    p.qd = '';
    p.dc = 0;
    p.bl = 0;
    p.ao = '';
    p.aw = '';
    p.ti = '';
    p.tt = '';
    p.en = '';
    p.mg = '';
    p.sb = 0;
    p.ar = 0; // 새 캐릭터는 화살·볼트 없이 (저장이 있으면 loadInto 가 되돌린다)
    p.bo = 0;
    let zapped = false;
    { // 체험 학생은 이름이 곧 저장 열쇠
      const id = auth.guest ? `n:${p.name}` : auth.id;
      let dgAt = null; // 하던 던전 판이 있으면 그 자리 [x, z, 방향] (cm)
      // 같은 학생이 다른 기기·새 탭·새로 고침으로 들어오면 예전 자리를 먼저 저장하고 내보낸다 (저장이 엇갈려 지워지지 않게)
      for (const [sid, w] of this.who) {
        if (w.id !== id) continue;
        this.saveOf(sid);
        dgAt = this.dungeon.swap(sid, client.sessionId) ?? dgAt; // 던전 판에 있었으면 그 자리를 이어받는다 (아래에서 그 자리에 세운다)
        this.who.delete(sid);
        this.replaced.add(sid);
        this.waiting.get(sid)?.wait.reject(false);
        this.clients.find((c) => c.sessionId === sid)?.leave(4001);
      }
      const save = classes.loadSave(this.classCode || '_guest', id);
      this.loadInto(p, save);
      zapped = hadZap(save?.up);
      this.who.set(client.sessionId, { id, ...this.homeJoin(id, p.name, auth.no, save), dq: cleanDaily(save?.dq), ru: rushDay(save?.ru, dailyDay()), ab: abyssDay(save?.ab, dailyDay()), mc: cleanMerc(save?.mc), oa: cleanOasis(save?.oa), mr: cleanRests(save?.mr), tl: cleanTales(save?.tl), ms: cleanStore(save?.ms), ml: cleanMail(save?.ml), du: save && !save.du ? null : cleanDura(save?.du), ks: save && save.ks === undefined ? null : Array.isArray(save?.ks) ? cleanSlots(save.ks) : undefined, qs: save && save.qs === undefined ? null : save?.qs ? cleanToolSlots(save.qs) : undefined }); // ml: 우편함 (server/mail.js) // ms: 개인 창고 (server/store.js) · 우리 집 { lot: 집 터 번호, home } (server/home.js) 은 Player 가 아니라 여기에
      // 던전에서 서버가 다시 켜졌으면(배포) 광장이 아니라 하던 판의 그 자리로 돌아간다 (판과 자리는 서버가 적어 둔 것: server/dungeon.js)
      setBagFree(p.bag, this.who.get(client.sessionId).qs?.u); // 소모품 칸에 넣은 것은 가방 칸을 차지하지 않는다
      dgAt ??= this.dungeon.back(id, client.sessionId);
      if (dgAt) { [p.x, p.z, p.r] = dgAt; x = fromCm(p.x); z = fromCm(p.z); }
    }
    p.cuff = this.cuffUntil.has(p.name); // 수갑을 찬 채 새로 고쳐도 그대로
    // 같은 이름으로 새로 들어오면, 연결이 끊겨 기다리던 예전 캐릭터는 바로 지운다 (새 탭·다른 기기로 다시 들어온 경우)
    if (auth.guest) for (const w of this.waiting.values()) if (w.name === p.name) w.wait.reject(false);
    this.state.players.set(client.sessionId, p);
    this.state.online = this.state.players.size;
    this.mailJoin(client); // 읽지 않은 우편 알림
    if (zapped) client.send('rune', 'zap'); // 전기 손잡이가 전기 룬으로 바뀌었다고 알림
    this.raid.reward(client.sessionId, client); // 이번 주 레이드 보스가 쓰러졌으면 보상 옷 (못 받았으면)
    // 보이는 친구만 받는다: 처음에는 나만, 나머지는 바로 아래 updateViews 가 거리를 보고 넣는다
    client.view = new StateView();
    client.view.add(p);
    this.shown.set(client.sessionId, new Set());
    this.bugShown.set(client.sessionId, new Set());
    if (options.watch === true) this.watchers.add(client.sessionId);
    this.last.set(client.sessionId, { x, z, t: Date.now() });
    this.updateViews();
    this.cats.join(client);
    console.log(`입장: ${p.name}${this.classCode ? ` [${this.classCode}]` : ' (체험)'} (현재 ${this.clients.length}명)`);
  }

  async onLeave(client, consented) {
    const p = this.state.players.get(client.sessionId);
    if (!p) return;
    const replaced = this.replaced.delete(client.sessionId);
    this.trade.gone(client.sessionId); // 거래 중이었으면 없던 일로 (잠깐 끊겨도 바로)
    const why = replaced ? '다른 기기·새 탭으로 다시 들어옴' : consented ? '' : leaveWhy(client, this.bye.get(client.sessionId));
    if (!consented && !replaced) {
      // 와이파이가 끊기거나 화면이 꺼진 경우: 잠시 기다린다
      p.a = ANIM.IDLE;
      const gone = Date.now();
      const wait = this.allowReconnection(client, this.bye.has(client.sessionId) && !inDungeon(fromCm(p.x), fromCm(p.z)) ? BYE_SECONDS : RECONNECT_SECONDS); // 던전 안에서는 새로 고쳐도 넉넉히: 느린 기기가 8초 안에 못 돌아오면 판에서 빠져 광장으로 갔다
      this.waiting.set(client.sessionId, { name: p.name, wait });
      try {
        const back = await wait;
        this.bye.delete(client.sessionId);
        meter(back);
        watchClose(back);
        this.last.set(client.sessionId, { x: fromCm(p.x), z: fromCm(p.z), t: Date.now() });
        this.cats.back(client.sessionId); // 다시 붙은 화면은 맡은 고양이·몬스터를 잊었다: 풀어 두면 곧 다시 맡긴다
        this.freeMonsters?.(client.sessionId);
        this.rush.back(back, p); // 몬스터 러시 야영지에 있었으면 하던 판을 다시 알려 준다
        console.log(`재접속: ${p.name} · ${why} · ${((Date.now() - gone) / 1000).toFixed(1)}초 만에`);
        return;
      } catch {
        // 시간 안에 돌아오지 않음 (또는 같은 이름으로 새로 들어옴)
      } finally {
        this.waiting.delete(client.sessionId);
      }
    }
    this.bye.delete(client.sessionId);
    if (!replaced) this.abyss.gone(client.sessionId); // 지하 던전 도중이었으면 지난 층까지 보상을 주고 저장한다
    if (!replaced) this.rush.gone(client.sessionId); // 몬스터 러시 도중이었으면 깬 데까지 보상을 주고 저장한다
    if (!replaced) this.saveOf(client.sessionId);
    if (!replaced) this.homeLeave(this.who.get(client.sessionId), client.sessionId);
    this.who.delete(client.sessionId);
    this.stopFishing?.(client.sessionId);
    this.mercTeam.gone(client.sessionId); // 함께 싸우던 용병은 돌아간다
    this.party.gone(client.sessionId);
    this.healer.gone(client.sessionId);
    this.taunt.gone(client.sessionId);
    this.oasis.gone(client.sessionId);
    this.dungeon.gone(client.sessionId); // 던전 판에서도 빠진다 (돌아오지 않은 학생이 사람 수·자리를 차지하지 않게)
    this.race.gone(client.sessionId);
    this.duel.gone(client.sessionId);
    this.burger.gone(client.sessionId);
    this.cafe.gone(client.sessionId);
    this.gacha.gone(client.sessionId);
    this.freeMonsters?.(client.sessionId);
    this.state.players.delete(client.sessionId);
    this.cats.gone(client.sessionId);
    this.state.online = this.state.players.size;
    this.last.delete(client.sessionId);
    this.dodgeAt?.delete(client.sessionId);
    this.mpAt?.delete(client.sessionId);
    this.reach.delete(client.sessionId);
    this.shown.delete(client.sessionId);
    this.bugShown.delete(client.sessionId);
    this.watchers.delete(client.sessionId);
    console.log(`퇴장: ${p.name} (현재 ${this.clients.length}명)${why ? ` · ${why}` : ''}`);
  }

  onDispose() {
    this.abyss.endAll(); // 하던 지하 던전 판은 지난 층까지 보상을 주고 끝낸다 (저장하기 전에)
    this.saveAll();
    this.dungeon.persist(); // 모두 나가 닫히는 방: 끝난 판이 파일에 남지 않게
    this.trade.stop();
    this.activity.close();
    rooms.delete(this);
  }
}

// ── 학급 관리 (선생님 화면 teacher.html · 학생 입장 화면이 부른다) ──
// 모두 POST + JSON. 실제 서버에서는 https://주소/colyseus/api/… 로 온다 (웹 서버가 /colyseus 를 떼고 넘김)
const allowedTeacher = (email) => !TEACHER_EMAILS.length || TEACHER_EMAILS.includes(email);
const API = {
  info: () => ({ guest: GUEST, password: TEACHER_PASSWORD, firebase: FIREBASE_PROJECT }),
  roster: (b) => classes.publicRoster(b.code) ?? { error: '이 학급 코드는 없어요. 선생님께 다시 물어봐요' },
  check: (b) => classes.checkStudent(b.code, b.id, b.key),
  // Google 로그인: Firebase ID 토큰 → 선생님 로그인 표 + 내 학급 목록
  google: async (b) => {
    const g = await verifyGoogle(b.idToken);
    if (g.error) return g;
    if (!allowedTeacher(g.email)) return { error: `${g.email} 계정은 이 서버에 학급을 만들 수 있는 선생님으로 등록되어 있지 않아요` };
    console.log(`[학급] 선생님 로그인: ${g.email}`);
    return { token: classes.googleToken(g.uid, g.email), email: g.email, classes: classes.classesOf(g.uid) };
  },
  mine: (b) => {
    const t = classes.teacherOf(b.token);
    if (t?.kind !== 'g') return { error: '다시 로그인해 주세요', login: true };
    return { email: t.email, classes: classes.classesOf(t.id) };
  },
  create: (b) => {
    const t = classes.teacherOf(b.token);
    if (t?.kind === 'g') {
      if (!allowedTeacher(t.email)) return { error: '학급을 만들 수 있는 선생님이 아니에요' };
      const made = classes.createClass({ code: b.code, name: b.name, owner: { uid: t.id, email: t.email } });
      return made.error ? made : { code: made.code, classes: classes.classesOf(t.id) };
    }
    if (!TEACHER_PASSWORD) return { error: 'Google 계정으로 로그인해 주세요', login: true };
    const made = classes.createClass(b);
    return made.error ? made : { code: made.code, ...classes.teacherLogin(made.code, b.pw) };
  },
  login: (b) => (TEACHER_PASSWORD ? classes.teacherLogin(b.code, b.pw) : { error: 'Google 계정으로 로그인해 주세요' }),
};
// 선생님 로그인이 있어야 하는 것: c = 다룰 학급 (Google 선생님은 b.code 로 고른 자기 학급)
const TEACHER_API = {
  class: () => ({}),
  add: (c, b) => classes.addStudents(c, b.students),
  edit: (c, b) => classes.editStudent(c, b.id, b),
  reset: (c, b) => classes.resetKey(c, b.id),
  remove: (c, b) => classes.removeStudent(c, b.id),
  // 마을 공동 건설: 상태 보기 · 공사 열고 닫기
  village: (c) => ({ village: villageOf(c.code).v }),
  // 미술관: 걸린 그림 보기 · 내리기 (server/gallery.js 와 같은 저장)
  gallery: (c) => ({ gallery: classes.loadGallery(c.code) }),
  galleryDel: (c, b) => {
    const g = classes.loadGallery(c.code);
    if (typeof b.key !== 'string' || !g[b.key]) return { error: '이미 내린 그림이에요', gallery: g };
    classes.dropArt(c.code, b.key);
    for (const r of rooms) if (r.classCode === c.code) r.broadcast('galleryDel', b.key);
    return { gallery: g };
  },
  gallerySayDel: (c, b) => { // 그림에 달린 댓글 지우기: 그림 열쇠 key · 쓴 학생 k · 쓴 때 t
    const g = classes.loadGallery(c.code), e = typeof b.key === 'string' && Object.hasOwn(g, b.key) ? g[b.key] : null;
    if (!e) return { error: '이미 내린 그림이에요', gallery: g };
    e.say = (e.say ?? []).filter((t) => t.k !== b.k || t.t !== b.t);
    classes.storeGallery(c.code, g);
    for (const r of rooms) if (r.classCode === c.code) r.broadcast('galleryTalk', [b.key, e.like ?? [], e.say]);
    return { gallery: g };
  },
  // 마을 게시판 공지: 보기 · 붙이기 · 떼기 (server/board.js 와 같은 저장). 마을에 있는 학생에게 바로 보인다
  notes: (c) => ({ notes: classes.loadBoard(c.code).notes }),
  noteAdd: (c, b) => changeBoard(c.code, (d) => addNote(d, b.text)),
  noteDel: (c, b) => changeBoard(c.code, (d) => (dropNote(d, b.i) ? '' : '이미 뗀 공지예요')),
  openBuild: (c, b) => changeVillage(c.code, (v) => {
    if (!Object.hasOwn(BUILDINGS, b.id) || (ALWAYS_OPEN.includes(b.id) && !b.on)) return; // 마을회관·상점·작업장은 닫을 수 없다
    v.open = v.open.filter((id) => id !== b.id);
    if (b.on) v.open.push(b.id);
  }),
};
// 학급 마을 건설 상태: 마을이 열려 있으면 그 방의 것, 아니면 저장해 둔 것
function villageOf(code) {
  for (const r of rooms) if (r.classCode === code) return { v: r.village, r };
  return { v: readVillage(code), r: null };
}
function changeVillage(code, fn, after) {
  const { v, r } = villageOf(code);
  fn(v);
  classes.storeVillage(code, v);
  if (r) { r.broadcast('village', v); after?.(r, v); }
  return { village: v };
}
function changeBoard(code, fn) { // fn 이 돌려준 글은 못 한 까닭 ('' = 했다)
  const d = classes.loadBoard(code), error = fn(d);
  if (!error) {
    classes.storeBoard(code);
    for (const r of rooms) if (r.classCode === code) r.broadcast('board', d);
  }
  return { notes: d.notes, ...(error ? { error } : {}) };
}
function online(code) {
  const ids = [];
  for (const r of rooms) if (r.classCode === code) for (const w of r.who.values()) ids.push(w.id);
  return ids;
}
function handleApi(req, res) {
  const send = (code, data) => {
    res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' });
    res.end(JSON.stringify(data));
  };
  if (req.method === 'OPTIONS') { send(204, {}); return; }
  if (req.method !== 'POST') { send(405, { error: 'POST 로 보내 주세요' }); return; }
  let body = '';
  req.on('data', (d) => { body += d; if (body.length > 20000) req.destroy(); });
  req.on('end', async () => {
    const b = safeJson(body) ?? {};
    const name = req.url.slice(5).split('?')[0];
    try {
      if (Object.hasOwn(API, name)) { send(200, await API[name](b)); return; }
      if (Object.hasOwn(TEACHER_API, name)) {
        const t = classes.teacherOf(b.token);
        if (!t) { send(200, { error: '다시 로그인해 주세요', login: true }); return; }
        const c = classes.teacherClass(t, b.code);
        if (!c) { send(200, { error: '내 학급이 아니에요' }); return; }
        const out = TEACHER_API[name](c, b);
        send(200, { ...out, class: { ...classes.teacherView(c), online: online(c.code), rush: rushRankOfCode(c.code), abyss: abyssRankOfCode(c.code) } });
        return;
      }
      send(404, { error: '없는 요청이에요' });
    } catch (err) {
      console.error('[학급 관리]', err);
      send(500, { error: '마을 서버에 문제가 생겼어요. 잠시 뒤에 다시 해 봐요' });
    }
  });
}

// ── 서버 시작 ──
const httpServer = http.createServer((req, res) => {
  if (req.url.startsWith('/api/')) { handleApi(req, res); return; }
  if (req.url === '/' || req.url === '/health') {
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('마을 서버 동작 중');
    return;
  }
  // 지금 접속한 수 (숫자만): tools/deploy.sh 가 테스트판을 올리기 전에 서버 안에서만 묻는다 (수업 중이면 다시 켜지 않으려고)
  if (req.url === '/online') {
    res.writeHead(200, { 'content-type': 'text/plain' });
    res.end(String(connectedCount()));
    return;
  }
  res.writeHead(404);
  res.end();
});

const gameServer = new Server({
  // maxPayload: 학생이 보내는 메시지 한 통 한도. Colyseus 기본 4KB 로는 미술관 그림(artPut, shared/gallery.js ART_MAX 9만 자)을 못 보낸다
  transport: new WebSocketTransport({ server: httpServer, pingInterval: PING_MS, pingMaxRetries: PING_RETRIES, maxPayload: 128 * 1024 }),
});
// 학급마다 마을이 따로: 학급 코드로 방을 가른다. Colyseus 는 입장 값에 그 열쇠가 없으면 아무 방에나 넣으므로
// (학급 코드 없이 오는 체험·가짜 학생·관찰 도구가 학급 마을에 섞이지 않게) 늘 다듬은 학급 코드('' = 체험 마을)로 가른다
const villageHandler = gameServer.define('village', VillageRoom).filterBy(['classCode']);
villageHandler.getFilterOptions = (o) => ({ classCode: classes.cleanCode(o?.classCode) });

await gameServer.listen(PORT, '0.0.0.0');
console.log(`마을 서버 시작: 포트 ${PORT}`);

// 서버를 끌 때 들어와 있는 학생을 모두 저장 (Ctrl+C·systemctl restart)
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    for (const r of rooms) { r.saveAll(); r.dungeon.persist(); r.activity.close(); } // 던전 판도: 다시 켜지면 하던 자리로 돌아간다
    classes.flush();
    process.exit(0);
  });
}

// 10초마다 전송량 출력
let lastLog = Date.now();
setInterval(() => {
  const now = Date.now();
  const sec = (now - lastLog) / 1000;
  lastLog = now;
  const out = traffic.out / sec;
  const inn = traffic.in / sec;
  traffic.out = 0;
  traffic.in = 0;
  if (out === 0 && inn === 0) return;
  const n = connectedCount();
  const people = Math.max(1, n);
  console.log(
    `[전송량] 접속 ${n}명 | 서버→학생 합계 ${(out / 1024).toFixed(1)}KB/초, 1명당 ${(out / people / 1024).toFixed(2)}KB/초 | 학생→서버 합계 ${(inn / 1024).toFixed(1)}KB/초`,
  );
}, 10000);

function connectedCount() {
  let n = 0;
  for (const c of gameServer.transport.wss?.clients ?? []) if (c.readyState === 1) n++;
  return n;
}
