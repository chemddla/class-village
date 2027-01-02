// 우리 반 마을 - 1단계 시제품 (이동 + 동시 접속)
import { ei, emojiHtml } from './emoji-icons.js';
import { ZONE_ART } from './zone-art.js';
import { loadPlan, loadDone, paint } from './load-bar.js';
import * as THREE from 'three';
import { Client, getStateCallbacks } from 'colyseus.js';
import {
  ANIM, COLORS, TOOLS, STONE_UP, weaponAtk, mergeLook, upList, LIFE_SPOTS, WORLD, LIFE_COLLIDERS, PLAYER_RADIUS, WALK_SPEED, RUN_SPEED, resolveMove, isBlocked, inSwing, inThrust, inDive, toCm, fromCm, angleToByte, byteToAngle,
  WEAPON_KIND, TOOL_KIND, ARROW, BOLTS, AMMO_OLD, DOG_NAME, HAWK_NAME, dogCoat, dogOn, auraOn, BOLT, PORTALS, PORTAL, FIELD_DG_GATE, dgGateOf, inField, FIELD_MOBS, FIELD_BOSS, VILLAGE_MOBS, PLAZA_BIRDS, BUGS, BUGS_ALL, FISH_ALL, BUG_BY_ID, NET_CATCH, solidAt, FIELD_SOLIDS, VILLAGE_SOLIDS, WOODS, WOOD_BY_ID, DIG_HOLE, DIG_AHEAD, groundKind, snapGrid, ROCKS_GONE, TREES_DOWN, treeWoodKind, STUMPS_GONE, STUMP_R, STONES, STONE_BY_ID, TOOL_DURABILITY, FRUITS, WILD_FRUITS, FRUIT_NAMES, FRUIT_HEAL, fruitHealText, GRAB_REACH, BALLOON, FISH, FISH_BY_ID, RARITY, waterAt, waterNear, BOB_AHEAD, NOTICE, NIBBLE_MS, levelOf, tutXp, mainGain, mainEndXp, MAIN_STEPS, statsOf, abilitiesOf, defCut, HURT_ALL, resistCut, RESIST_MAX, elemAtkMult, ELEM_ATK_MAX, dmgRoll, MON_CRIT_MULT, elemMult, ELEMENTS, WEAPON_MULT, STAT_NAMES, JOBS, JOB_LEVEL, canWield, WEAPONS, weaponStat, JOB2, JOB2_LEVEL, job2Options, job2Open, jobTitle, swingAs, JOB2_TOOL, bowSpec, farMult, STATUS, BOSS_KINDS, burnRoll, fireRes, freezeRoll, iceRes, shockRoll, elecRes, ZAP,
  SKILLS, SKILL_TYPES, SKILL_QUESTS, strikeStep, PASSIVE_LV, passiveId, passiveIds, job2Passives, skillOf, JOB_STRIKE, inStrike, inWhirl, inGale, knowsSkill as knowsSkillOf, ACTIVE_QUEST, activeStep, FOSSILS, FOSSIL_BY_ID, RELICS, RELIC_BY_ID, FLOWER_ITEMS, FLOWER_BY_ID, MUSHROOMS, MUSH_BY_ID, flowerSpotItem, PICK_FLOWER_REACH, FLOWERS_GONE, SEEDS, SEED_BY_ID, PLANT, plantItem as plantKey, plantKind, inOrchard,
  BUILT_HOOK, SIGNS_GONE, BRIDGE, RIVER_HALF_WIDTH, riverCenterZ, GIFT_TIERS, giftTier, giftHall, PLOTS, PHARM_BENCH, FORGE_BENCH, HOUSE_LOT, inLot, FIELD, MONSTERS, LOOK_BASES, LOOK_HAIRS, LOOK_OUTFITS, LOOK_HATS,
  TELEPORT, canTeleport, PLAYER_STATUS, hitChance, monAvoid, dodgeChance, monAcc,
} from '../../shared/world.js';
import { BUILDINGS, CRAFTED, CRAFT_BY_ID, onNewBridge, NEW_BRIDGES, builtAge, canBuild, waitText, BRIDGE_PLOTS, inBuilt, ageOf, opensOf, WOOD_LEVELS, BUILD_REACH, signOf, buildLevel, standing, petOf, petKey, NET_HP, inRanch, ranchSpot, ranchDropOf } from '../../shared/ages.js';
import { createBuildSites, renderBuildPanel, renderProgress, isSoon, nearSite, museumStepY } from './build.js';
import { renderShopPanel, renderFlowerPanel, renderMakePanel, renderPharmPanel, renderForgePanel, createTutorial, tutAdvance, tutGo, TUT, MAIN, MAIN_FLAT, crewFlag, mainAdvance, mainGo, mainLock, mainTalkOf, giveRows, huntRows, mainHint, needHtml, fmtC } from './shop.js';
import { FURN_TAB_LIST, getFurnTab, setFurnTab, renderFurnPanel, houseIcon, createHomes, renderHomePanel, renderHallPanel, createRoomView } from './home.js';
import { createDecoMode } from './deco-mode.js';
import { DAILY, dailyBonus, dailyNext } from '../../shared/daily.js';
import { houseItem, visitDoor, GALLERY_LOT, GALLERY_EASEL, GALLERY_STAR, galleryFrameNear, HOUSE_ITEMS, TREES, nearAt, roomFloor, passages, atPassage, FLOOR_NAMES, stairY, spotAhead, spotWhy, hallDeskDist, HOME_DESK, houseSolid, homeZone, newHome, roomAt, roomBlocked, doors, hasDoor, HOME_QUESTS, homeQuestXp, homeQuestOpen, SALON_LOT, SALON_ROOM, SALON_SHELF, SALON_CHAIRS, SALON_CHAIR_R, salonChairNear, CLOTHES_LOT, CLOTHES_ROOM, ACC_SHOP, SMITHY_LOT, SMITHY_BENCH, HALL_LOT, SHOP_LOT, SHOP_IN_COUNTER, WORKSHOP_LOT, FLOWER_LOT, FLOWER_COUNTER, PHARM_LOT, FORGE_LOT, CAFE_LOT, CAFE_COUNTER, CAFE_SEATS, CAFE_SIT, cafeSeatNear, cafeSeatOut, RANCH_LOT, ORCHARD_LOT, WORKSHOP_BENCH, HALL_SEATS, HALL_SIT, hallSeatNear, hallSeatOut, VISITS, visitOf, inFitting, FITTING, FIT_AT, FIT_DOOR, displayNear, nearFurn, accShopNear } from '../../shared/house.js';
import { CLOTH_BY_ID, clothesDay, clothesStock, clothList, wearLook, origList } from '../../shared/clothes.js';
import { createSmithyView } from './smithy.js';
import { createHallView } from './hall.js';
import { createShopView } from './shop-room.js';
import { createWorkshopView } from './workshop-room.js';
import { createFlowerView } from './flower-room.js';
import { createBarnView } from './barn-room.js';
import { createMuseumView } from './museum-room.js';
import { createPharmView } from './pharm-room.js';
import { createForgeView } from './forge-room.js';
import { createCafeView } from './cafe-room.js';
import { createGachaView } from './gacha-room.js';
import { renderGachaPanel, createClawGame } from './gacha.js';
import { DOLLS, DOLL_RARITY, GACHA_PRICE } from '../../shared/gacha.js';
import { GACHA_LOT, GACHA_COUNTER, clawMachineNear } from '../../shared/house.js';
import { createTrainView } from './train-room.js';
import { renderTrainPanel, questName } from './train.js';
import { SKILL_TALES, JOB2_TALES, taleP } from './skill-tales.js';
import { TRAIN_LOT, MERC_LOT, MERC_ROOM, visitOpen } from '../../shared/house.js';
import { createMercRoomView } from './merc-room.js';
import { CAFE_TERRACE, CAFE_DECK, drawRate, burstWide, shockJump, inHack, inertiaOf, cloneRate, bleedOf, TRAIN_BENCH, MERC_BENCH, jobActive, job2Active, job2Final, lv40Open, doneList, LV40_QUESTS, LV40_KINDS, needsMob, AIL_BIT, JOB2_QUESTS, varietyGot, trainQuests, questList, xpPace, paceFreeCh, pacedXp, skillQuestXp, xpAt, mainChDone, MAIN_QUEST } from '../../shared/world.js';
import { renderCafePanel, createCafeTables, createCafeBar, bookTitle, seatCafe, cafeAnim } from './cafe.js';
import { CAFE_BY_ID, CAFE_EAT_TIME } from '../../shared/cafe.js';
import { createGalleryView } from './gallery-room.js';
import { renderArtPanel, openDrawer, pickPhoto, openViewer, refreshViewer, openBest, closeModal } from './art.js';
import { renderOrchardPanel } from './orchard.js';
import { renderRanchPanel } from './ranch.js';
import { ORCHARD_COUNTER, RANCH_COUNTER } from '../../shared/house.js';
import { MUSEUM_LOT, MUSEUM_ROOMS, MUSEUM_DESK, museumDoorAt } from '../../shared/house.js';
import { renderMuseumPanel, MAKE_KINDS } from './shop.js';
import { WINGS, WING_KEYS, wingOf, museumStage, MUSEUM_STAGES } from '../../shared/museum.js';
let museumWas = -1; // 박물관 기증 단계 (커지면 알림, 처음 받을 때는 조용히)
import { createClothesView, renderMannequin, renderFitting, renderWardrobe, renderAccShop } from './clothes.js';
import { createSalonView, createSalonQuiz } from './salon.js';
import { TITLES, TITLE_CATS, titleOk, titleName, titleUntil, titleFxText, titleProg, withTitle } from '../../shared/title.js';
import { armorList, wornList, armorBonus, wornBySlot, betterArmor, ARMOR_BY_ID, ARMOR_TIERS, ARMOR_SLOTS, armorText, iceGrip } from '../../shared/armor.js';
import { enhOf, enhAtk } from '../../shared/forge.js';
import { magicOf, baseEl, magicResist, magicLabel, weaponMagic, weaponEl, withWeaponUp } from '../../shared/magic.js';
import { RUNES, RUNE_BY_ID, RUNE_BY_EL } from '../../shared/runes.js';
import { renderMagicPanel } from './magic-panel.js';
import { createMagicView } from './magic-room.js';
import { MAGIC_LOT } from '../../shared/house.js';
import { MAGIC_BENCH, huntAreas } from '../../shared/world.js';
import { ownList, SHOP_REACH, GOOD_BY_ID, RECIPE_BY_ID, RECIPES, itemName, bagRoom, bagSlots, bagUsed, fullText, BAG_INF, BAG_TIP, POTIONS, POTION_CD, setBagFree, sellPrice } from '../../shared/shop.js';
import { LOOT, LOOT_BY_ID, dgBoxDiff, dgBoxOf, DG_BOX, DG_BOXES } from '../../shared/loot.js';
import { buildVillage, fishModel, bugModel, treePerch, SEASON, setTownHall } from './village.js';
import { buildField } from './field.js';
import { buildForest, forestSamples } from './forest.js';
import { buildSwamp } from './swamp.js';
import { buildRaid } from './raid.js';
import { buildDesert } from './desert.js';
import { buildMount } from './mountain.js';
import { inMount, mountZone, cliffZ, MOUNT_ZONES, MOUNT_MOBS, mountDriftAt, MOUNT_DRIFT_SLOW, byFire, FIRE_WARM, MOUNT_BOSSES, sledSpeed, RESTS, MOUNT_ICE, mountIceAt, MOUNT_SPOTS } from '../../shared/mountain.js';
import { STOPS, CAMEL, stopNear, stopMenu } from './oasis.js';
import { MOUNT_STOPS, mstopNear, mstopMenu } from './sled.js';
import { inDesert, DESERT_ZONES, zoneDepth, DESERT_MOBS, DESERT_BOSSES, DESERT_SPOTS, DESERT_MAP, FIND_NEAR, OASES } from '../../shared/desert.js';
import { createRaidBoss } from './monsters/raidboss.js';
import { inRaid, RAID_EXIT, RAID_CAM, RAID_PITCH, RAID_BOSSES, RAID_BOSS_NOW, RAID_PATTERN_KEYS, raidRage } from '../../shared/raid.js';
import { inSwamp, swampMudAt, SWAMP_MUD_SLOW, SWAMP_MOBS, SWAMP_BOSSES, SWAMP_MAP } from '../../shared/swamp.js';
import { inForest, FOREST_SPRINGS, FOREST_MOBS, FOREST_BOSSES, FOREST_MAP } from '../../shared/forest.js';
import { Character, lookFor, actTime, LAND, BOW_SLAM_LAND, swingRate, isMaceSwing } from './character.js';
import { STREAM_AT, BUCK_AT } from './villager/cross-actions.js';
import { STAFF } from './villager/staff-actions.js'; // 사제 십장 3타 박자
import { STRUM } from './villager/harp-actions.js'; // 음유시인 하프 뜯기 박자
import { POUND } from './villager/healer-actions.js'; // 힐러 십자가 내려찍기 박자
import { NINJA_JUMP, NINJA_DIVE, STAR_AIR_HIT, STAR_STORM_T } from './villager/ninja-actions.js';
import { createStarStorm } from './star-storm.js';
import { createSlashMarks } from './slash-marks.js';
import { createNinjaClones } from './ninja-clone.js';
import { createExecute } from './execute.js';
import { createTaunts } from './monsters/taunt.js'; // 기사 도발: 누가 도발당했나 · 머리 위 표시
import { syncToon } from './villager/toon.js';
import { arrowTail } from './arrow-tail.js';
import { createMultiShot, makePierceRing } from './multi-shot.js';
import { createQuickGlow } from './quick-load.js';
import { quickOn, heatOn, heatUntil } from './quick-time.js';
import { tieCharge, fuseAt } from './boom-charge.js';
import { makeBoom } from './arrow-boom.js';
import { makeTauntRing, makeCrashRing, makeCrack } from './warrior-fx.js';
import { makeNovaCharge, makeFireNova, makeBlazeBurst, makeFirePop, makeEmbers } from './fire-nova.js';
import { makeFrostBloom, makeFrostBits, makeIceShell, makeIceBreak, iceSamples } from './ice-fx.js';
import { NOVA_T, FLARE_T } from './villager/flame-actions.js';
import { createFlares } from './flare.js';
import { nearestTarget } from './flare-target.js';
import { createNeedles } from './ice-needle.js';
import { NEEDLE_T } from './needle-time.js';
import { createTeslaBalls } from './tesla-ball.js';
import { DISCHARGE_T, ZAP_OUT } from './villager/storm-actions.js';
import { dischargeRays, drawRays, makeDischargeRings } from './discharge-fx.js';
import { makeIceStorm, iceStormSample } from './ice-storm.js';
import { makeIceWarp, makeFireWarp, boltWarpPts } from './warp-fx.js';
import { BOW_PITCH, BOW_STRIKE, CHARGE, DIVE, DASH_RATE, DAGGER_CHARGE, WHIRL, GALE, KNIGHT_BASH, FLAMEBALL_T, ICE_ARROW_T, CHAIN_T, ROGUE_GALE_DASH, HACK_T, bowDrawn } from './villager/actions.js';
import { TWIN_RUSH, TWIN_FLURRY } from './villager/dual-actions.js'; // 돌진베기: 베면서 내달리는 동안
import { rush, flow, rushText, dualSwing } from './dual.js'; // 쌍검사 특성 몰아치기 · 흐름 · 신속
import { LIFE, findTarget, findLife, findFruit, buildLifeSpots, fruitLeft, bugSpots, flowerPlants, balloonSpots } from './life.js';
import { createLookEditor } from './look-editor.js';
import { renderJobChangePanel } from './job-change.js';
import { JOB_CHANGE_PRICE } from '../../shared/jobchange.js';
import { openJobPick, openJob2Pick, getJobPick, JOB_INFO } from './job-pick.js';
import { createMinimap } from './minimap.js';
import { createQuestTrack } from './quest-track.js';
import { makeQuestMark, setQuestMark, floatQuestMark, MARK_LIFT } from './quest-mark.js';
import { makeLabel } from './label.js';
import { createMonTags } from './mon-tag.js';
import { QUEST_TALKS } from './talks.js';
import { TALE_TALKS, taleStepText, taleTitle, HOME_TALES, dailyTale } from './cat-tales.js';
import { TALES, TALE_BY_ID, taleNew, taleOf, taleSay, taleMeets, taleXp, taleCoins } from '../../shared/tales.js';
import { CATS } from '../../shared/cats.js';
import { createGuide } from './guide.js';
import { brText, brHtml, TIP_BTN } from './lines.js';
import { createParty } from './party.js';
import { buffCells } from './buff-cells.js';
import { createTrade } from './trade.js';
import { createRace } from './race.js';
import { inRace, PLAY_PORTAL } from '../../shared/race.js';
import { createRush, RUSH_DROP } from './rush.js';
import { createRushMerc } from './rush-merc.js';
import { createAbyss } from './abyss.js';
import { inAbyss, ABYSS, ABYSS_RELICS } from '../../shared/abyss.js';
import { inRush, RUSH_PORTAL, RUSH_EXIT, RUSH, RUSH_PHASE, rushSlot, rushRound, rushWave, rushMobId, rushSpawn, rushBossSpawn, rushDropAt } from '../../shared/rush.js';
import { createDungeon } from './dungeon.js';
import { dgBossHp, forestOpen, swampOpen, desertOpen, mountOpen, inDungeon, dgSlot, DG, DG_SLOTS, DG_CREEK, creekAt, creekHalf, dgMudAt, dgBridgeAt, DG_ELITE, dgMobId, dgMobLv, dgMobMul, dgWorld, dgExitPortal, DG_PORTAL, DUNGEONS, dgOf } from '../../shared/dungeon.js';
import { createDuel, coverRay } from './duel.js';
import { createBurger } from './burger.js';
import { createFpsBow } from './fps-bow.js';
import { createClouds } from './clouds.js';
import { createWeather } from './weather.js';
import { createGroundShadow } from './ground-shadow.js';
import { createSnow } from './snow.js';
import { SNOW, SNOW_GOOD_BY_ID } from '../../shared/snow.js';
import { phaseOf, WEATHER_BY_ID } from '../../shared/weather.js';
import { createDecorView, renderDecorPanel, makeDecor, setPaveSolid } from './decor.js';
import { createStoreChest, renderStorePanel } from './village-store.js';
import { createDonateBox, renderDonatePanel } from './donate.js';
import { FEAST, DONATE } from '../../shared/donate.js';
import { STORE } from '../../shared/store.js';
import { DECOR_BY_ID, DECOR_BENCH, decorSolid, seatNear, SPOT_BY_ID, isFloor, yardName, yardStepName, YARD_STEPS } from '../../shared/decor.js';
import { inArena, DUEL_AMMO, DUEL_HP, duelDamage, CLIMB, climbHeight } from '../../shared/duel.js';
import { bodyHit } from './duel-hit.js';
import { EQUIPMENT } from './villager/equipment.js';
import { GREAT_TOOL, GREAT_WHIRL, GREAT_AIR, GREAT_DASH, GREAT_FLINCH, GREAT_CRASH, crashLeap, greatWhirlStop, greatSpinSpeed, greatMelee, heavyMult, addGreatTables, greatChargeAt, greatReleaseAt, greatThrustAim } from './great.js'; // 대검사 나무 대검
import { createInput, keyLabel, onBindsChange, BIND_ACTIONS } from './input.js';
import { createKeyset, watchKeyText } from './keyset.js';
import { fossilIconHtml } from './fossil-art.js';
import { updateShown, setTerrain, setCurveCenter, setCurveStrength, CURVE_STRENGTH, curveDrop, terrainH, HOLE, VIEW, viewReach, setLines, setObjSnow, LAMPS, litToon, vertexColorToon, skinToon, addOutline } from './materials.js';
import { FX } from './fx.js';
import * as HealerFx from './healer-fx.js';
import { canvasTexture, setMaxAnisotropy } from './villager/textures.js';
import { createPlazaMonsters } from './monsters/plaza-monsters.js';
import { createCatNpcs, plazaBodies, CAT_RADIUS } from './cat-npcs.js';
import { createMercs, mercText, mercName } from './mercs.js';
import { renderMercPanel } from './merc-panel.js';
import { MERC_DAY, MERC_SKILLS, MERCS, GROUNDS, mercQuest, mercWhy, mercStops, mercNext } from '../../shared/mercs.js';
import { createTalk, OPEN_LABEL } from './talk.js';
import { askBox } from './ask.js';
import { renderBoardPanel } from './board.js';
import { createHuntDogs, askDog, dogUp } from './hunt-dog.js';
import { createHuntHawks, askHawk } from './hunt-hawk.js';
import { FEATHERS } from './hawk.js';
import { createPetAuras } from './pet-aura.js';
import { COATS } from './dog.js';
import { createTraps } from './traps.js';
import { createChulBoss } from './monsters/chul.js';
import { createAegomBoss } from './monsters/aegom.js';
import { createForestBoss } from './monsters/forestboss.js';
import { createArrows } from './arrows.js';
import { createZaps } from './zap.js';
import { coil, hoop, crawl, makeRise, drawRise, RISE } from './storm-paths.js';
import { createNets } from './net-throw.js';
import { setupJoin } from './join.js';
import { ICO, fillIcons } from './icons.js';
import { newVersion } from './new-version.js'; // 끊겼다 돌아올 때 새 버전이면 화면도 새로 부른다
import { createShield } from './shield.js'; // 보호막 (체력보다 먼저 깎임)
import { createShieldGlow } from './shield-glow.js'; // 몸을 감싸는 둥근 막 (여기서는 셰이더 미리 준비용)
import { startEmojiIcons } from './emoji-icons.js';
import { itemSvg, toolSvg, armorSvg, houseSvg, clothSvg } from './item-icons.js';
import { MACE, MACE_LEAP } from './villager/mace-actions.js'; // 성전사 메이스 3타 박자 · 심판의 일격
import { maceRushSpeed } from './villager/mace-rush-actions.js'; // 응징의 돌격
import { CROSS_TOOL, isCross, crossAtk, healAmount, blessAmount, barrierAmount, wardAmount, songAdd, addStats, wishAmount, withWish, regenAmount, holyAmount, ampOf } from '../../shared/healer.js';
import { eul, eun, iga, ro } from '../../shared/josa.js';
fillIcons();
startEmojiIcons();

const params = new URLSearchParams(location.search);
// 실제 서버(HTTPS)에서는 같은 주소의 /colyseus 경로로 접속한다 (학교 방화벽 대비 443 포트만 사용)
// 내 컴퓨터 시험(HTTP)에서는 기존처럼 2567 포트로 접속한다
// (원격 main을 보여 주는 상시 서버는 VITE_GAME_PORT 로 다른 게임 서버 포트를 알려 준다: tools/live-server.cjs --main)
const SERVER = params.get('server')
  || (location.protocol === 'https:'
    ? `wss://${location.host}/colyseus`
    : `ws://${location.hostname}:${import.meta.env.VITE_GAME_PORT || 2567}`);
const SEND_INTERVAL = 0.1; // 초당 10회
// 다른 학생은 200ms 늦게 그림: 내가 보내는 때(0.1초)와 서버가 묶어 보내는 때(0.1초)가 엇갈리면 소식이 0.2초 만에 오기도 해서,
// 이보다 짧으면 그때마다 잠깐 멈췄다가 튄다
const INTERP_DELAY = 200;

// ── 저장 도우미 (사생활 보호 모드에서도 오류 없이) ──
const store = {
  get(s, k) { try { return s.getItem(k); } catch { return null; } },
  set(s, k, v) { try { s.setItem(k, v); } catch { /* 무시 */ } },
  del(s, k) { try { s.removeItem(k); } catch { /* 무시 */ } },
};
// 가벼운 모드: ?q=low 이거나, 이 탭에서 고화질이 끊겨 저절로 바꾼 적이 있을 때 (아래 자동 화질, 새로 고치지 않고 바로 바꾼다). ?q=high 는 늘 고화질로 시작
// 이 탭에서는 새로 고쳐도 가벼운 채로 (새로 고칠 때마다 고화질로 버벅이다 또 바꾸지 않게), 새 탭은 고화질부터
// 가벼운 모드: 해상도 0.75배 · 외곽선 모두 끔 · 들판 풀·꽃 절반 · 비스듬히 본 그림 선명도(이방성) 2 · 안티에일리어싱 끔(이것만 새로 고친 뒤부터)
let AUTO_LOW = params.get('q') !== 'low' && params.get('q') !== 'high' && store.get(sessionStorage, 'autoLow') === '1';
store.del(localStorage, 'autoLow'); // 예전 판이 기기에 기억해 둔 것
store.del(localStorage, 'quality');
let LOW = params.get('q') === 'low' || AUTO_LOW;
const NO_LINES = LOW || params.get('lines') === '0'; // ?lines=0: 화질은 그대로 두고 외곽선만 끄기 (윤곽선 없는 그림 시험)
if (NO_LINES) setLines(false); // 마을을 만들기 전에: 외곽선을 아예 만들지 않아 들어올 때도 빨라진다
if (LOW) setPaveSolid(false); // 가벼운 모드: 마을 꾸미기 바닥 돌을 옆면 없는 납작한 판으로 (삼각형이 1/2~1/3, 새로 고친 뒤부터)
const LOW_ANISO = 2; // 가벼운 모드의 선명도: 비스듬한 땅·벽 그림을 읽는 양을 줄인다 (보통은 8)
if (LOW) setMaxAnisotropy(LOW_ANISO);

// ── 3D 기본 설정 ──
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW, powerPreference: 'high-performance', stencil: true }); // stencil: 삽으로 판 구덩이 속을 땅 아래로 그리기
renderer.debug.checkShaderErrors = import.meta.env.DEV; // 셰이더 126개마다 오류 글을 물어보고 답을 기다리느라 로딩이 0.5초 길었다. 개발 화면에서만 본다
renderer.setPixelRatio(Math.min(devicePixelRatio, LOW ? 0.75 : 1)); // 렉을 줄이려 작게 그려 늘려 보인다 (보통 최대 1배, 가벼운 모드 0.75배)
// 그래픽 끊김 기록: 2026-12-01 수업에 화면이 2.5~4초 굳어 새로 고친 19번은 오래 돈 자바스크립트가 없었다 (= 그래픽 장치·브라우저 쪽).
// 그래픽 장치가 넘쳐 브라우저가 그림판을 잃었다 되찾는 것(context lost)인지, 특정 기기에서만 그러는지 가리려고 서버에 알린다 ('gpu')
const gpu = { lost: 0, lostAt: 0 };
canvas.addEventListener('webglcontextlost', () => {
  gpu.lost++;
  gpu.lostAt = performance.now();
  try {
    room?.send('gpu', { ev: 'lost', open: Math.round(performance.now() / 1000), field: onField ? 1 : 0, hidden: document.hidden ? 1 : 0,
      calls: renderer.info.render.calls, tex: renderer.info.memory.textures, geo: renderer.info.memory.geometries, low: LOW ? 1 : 0 });
  } catch { /* 연결도 끊김 */ }
});
canvas.addEventListener('webglcontextrestored', () => {
  try { room?.send('gpu', { ev: 'restored', ms: Math.round(performance.now() - gpu.lostAt) }); } catch { /* 연결도 끊김 */ }
});
// 기기 정보 (들어올 때 한 번): 그래픽 장치 이름·화면 크기·코어 수·메모리. 이름·위치 같은 개인 정보는 없다
function sendDevice() {
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
  const ua = navigator.userAgent;
  const os = /CrOS/.test(ua) ? 'ChromeOS' : /Android/.test(ua) ? 'Android' : /iPad|iPhone|Macintosh.*Mobile/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Linux';
  room?.send('gpu', { ev: 'device', name, os, w: innerWidth, h: innerHeight, dpr: devicePixelRatio, cores: navigator.hardwareConcurrency ?? 0, mem: navigator.deviceMemory ?? 0, low: LOW ? 1 : 0,
    ready: Math.round((performance.getEntriesByName('main-ready')[0]?.startTime ?? 0) / 1000) }); // 마을을 다 만드는 데 걸린 초 (화면을 연 때부터)
}
const scene = new THREE.Scene();
// 자리(행렬) 계산은 frame 이 그리기 직전에 보이는 것만 한다: 장면 1만 4천 개 중 1만 개가 숨긴 몬스터·다른 맵 아래라, three 가 다 하면 장면마다 4ms
scene.matrixWorldAutoUpdate = false;
// 하늘: 위는 맑은 하늘색, 지평선 쪽은 안개와 같은 파스텔색으로 번지는 그라데이션
const FOG_COLOR = 0xdcecf6;
const FOG_DENSITY = 0.0145;
scene.background = (() => {
  const cv = document.createElement('canvas');
  cv.width = 2;
  cv.height = 256;
  const g = cv.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#8fcfff');
  grd.addColorStop(0.55, '#c4e4fb');
  grd.addColorStop(1, '#dcecf6');
  g.fillStyle = grd;
  g.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
})();
// 거리 안개: 가까운 곳은 또렷하고 맵 가장자리로 갈수록 하늘과 자연스럽게 섞임
scene.fog = new THREE.FogExp2(FOG_COLOR, FOG_DENSITY);
const clouds = createClouds(scene); // 하늘 구름 (client/src/clouds.js)
const hemi = new THREE.HemisphereLight(0xfff6ec, 0x9cc98a, 1.65);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3dc, 2.0); // 살짝 따뜻한 햇빛
sun.position.set(8, 15, 6);
scene.add(sun);
// 하루 시간(새벽·낮·해질녘·밤)과 날씨(비·눈·벚꽃잎·낙엽): 하늘·빛·안개·구름 색을 바꾸고 흩날리는 것을 그린다 (client/src/weather.js)
const weather = createWeather(scene, { hemi, sun, clouds });
const groundShadow = createGroundShadow(renderer, scene); // 땅에 지는 햇빛 그림자 (client/src/ground-shadow.js): 마을과 사냥터(들판·숲·늪·사막·설산)에서만 (sunShadeHere), 가벼운 모드는 끔. ?sunshade=0 끔 · 1 가벼운 모드에서도 켬
const SUN_SHADE_ON = params.get('sunshade');
const snowView = createSnow(scene); // 눈사람 · 굴리는 눈덩이 (client/src/snow.js)
const snowBalls = new Map(); // 땅에 놓인 눈덩이: 번호 → 서버 Snowball (G로 잡는다)
const snowBallNear = (x, z) => [...snowBalls.values()].some((b) => Math.hypot(b.x / 100 - x, b.z / 100 - z) - b.d / 200 < SNOW.grab); // 서버는 0.3m 더 봐준다
FX.init(scene);
HealerFx.init(scene);

const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 150);
const camTarget = new THREE.Vector3(0, 0, 3);
let camLift = 0; // 언덕 높이만큼 카메라를 올린 양 (m)
let camScale = 1;
// 시점: 마우스 왼쪽 끌기로 돌리기(yaw)·기울기(pitch), 휠로 거리(zoom). 처음 값은 예전 고정 시점과 같음
// 처음 카메라 거리 배율: 1 이 예전 고정 시점. 조금 가깝게 시작해 그릴 것·받을 친구 수를 줄인다 (아이들 태블릿 끊김 줄이기)
const ZOOM_START = 0.85;
const cam = { yaw: 0, pitch: Math.atan2(12.5, 13.5), dist: Math.hypot(12.5, 13.5), zoom: ZOOM_START };
// 휠로 당길 수 있는 거리 배율. 멀리 당길수록 둥근 지평선 너머까지 보여 그릴 것이 확 는다 (들판 포탈 앞 그리기 횟수:
// 배율 1 → 534회 · 1.5 → 752회 · 1.75 → 793회 · 2 → 1015회 · 3 → 1333회). 태블릿이 버티게 1.3 까지만 (예전 1.6)
const ZOOM_MIN = 0.2;
const ZOOM_MAX = 1.3;
const RECENTER_RATE = 5; // V 로 등 뒤로 돌아갈 때 스프링 세기 (약 0.6초)
// 새로고침해도 카메라 각도·거리는 그대로 (이 탭에만 기억)
try { Object.assign(cam, JSON.parse(store.get(sessionStorage, 'cam') ?? '{}')); } catch { /* 처음 */ }
cam.zoom = THREE.MathUtils.clamp(cam.zoom, ZOOM_MIN, ZOOM_MAX); // 예전에 더 멀리 당겨 둔 값이 남아 있을 수 있다
// 마우스 끌기·휠은 여기(목표)만 바꾸고 cam 은 장면마다 스르르 따라간다: 마우스 신호는 장면과 박자가 안 맞아 바로 넣으면 툭툭 끊긴다
const camGoal = { yaw: cam.yaw, pitch: cam.pitch, zoom: cam.zoom };
const CAM_EASE = 14; // 클수록 손을 바로 따라옴 (1/s)
// 시점 기울기: 0.3 아래로 내리면 카메라가 땅 가까이 내려가고, 바라보는 곳도 위로 들려 하늘·먼 산까지 올려다본다
const CAM_PITCH_MIN = 0.06, CAM_LOOKUP_FROM = 0.3, CAM_LOOKUP_GAIN = 0.6;
const saveCam = () => store.set(sessionStorage, 'cam', JSON.stringify(camGoal));
const camOffset = new THREE.Vector3();
const camWant = new THREE.Vector3();

function resize() {
  const w = innerWidth;
  const h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camScale = camera.aspect < 1 ? 1.35 : 1; // 세로 화면이면 조금 더 멀리
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// 로딩 막대 (load-bar.js): 여기부터 catNpcs 까지는 오래 걸리는 것 사이마다 쉬어 막대를 그린다. 몫은 2027-01-02 에 잰 시간의 비.
// 쉬는 곳은 이 안에서만 늘린다: 더 아래에는 자판·마우스 듣기가 걸려 있어, 쉬는 사이에 눌리면 아직 안 만든 것을 찾다 오류가 난다
const built = async (k) => { loadDone('build', k); await paint(); };
loadDone('files'); // 여기까지 왔으면 파일은 다 받았고 코드도 다 돌렸다 (크기를 못 센 것이 있어도 몫을 마저 채운다)
loadDone('code');
await built(0.06);
const village = buildVillage(scene, { low: LOW });
await built(0.28);
const CAT_GREET_REACH = 2.8; // 고양이에게 이만큼(m) 가까우면 H 로 말을 건다 (마을회관 창구 너머까지: 창구 앞에 서면 1.8~2.6m)
const TALK_AWAY = 4; // 이야기하던 고양이와 이만큼(m) 멀어지면 끝낸다
const catPeople = []; // 고양이가 쳐다볼 캐릭터 (나·다른 학생): 매 장면 같은 배열을 다시 쓴다
// 마을 공동 건설: 서버가 보내 주는 상태(villageBuild)대로 건물 터를 그리고, 다 지은 건물·새 다리를 막힘 판정에 넣는다
const buildSites = createBuildSites(scene);
let villageBuild = null;
let buildOpen = null; // 열어 둔 공사 창의 건물 id
// 건물은 Lv1 부터 서 있다 (다리는 건너고, 건물에는 부딪힌다). villageStanding 은 마을 소식을 받을 때마다 다시 센다
let villageStanding = {};
BUILT_HOOK.bridge = (x, z, r) => !!villageBuild && onNewBridge(x, z, villageStanding, r);
// 우리 집: 집 터 번호 → { name, home } (서버 homes·homeSync) · 막힘 검사용 [집 터, home] 목록 · 내 집 터 번호 (0 = 없음)
const homeList = new Map();
let homeArr = [];
let myLot = 0;
BUILT_HOOK.solid = (x, z, r) => (!!villageBuild && (inBuilt(x, z, villageStanding, r) || decorSolid(x, z, villageBuild.decor, r))) || houseSolid(x, z, homeArr, r); // 마을 꾸밈(의자·가로등 …)도 막는다
BUILT_HOOK.room = (x, z, r) => { const lot = roomAt(x, z); if (lot === CLOTHES_LOT && !local.fitting && x > FITTING.x0 - r && z < FITTING.z1 + r) return true; /* 피팅룸은 커튼이 막는다 (예 하면 안으로) */ const v = VISITS[visitOf(lot)]; if (v) return v.blocked(x, z, r); const e = homeList.get(lot); return !e || roomBlocked(lot, e.home, x, z, r); }; // 집 안: 그 집 바닥·벽
const field = buildField(scene, { low: LOW }); // 들판: 마을과 멀리 떨어진 곳, 포탈로 오간다
const forest = buildForest(scene, { low: LOW }); // 처음에는 포탈만, 나머지는 forestBuild 가 · 깊은 숲: 들판 옆 따로 있는 사냥터 (애기곰의 숲길 매우 어려움을 깨야 포탈이 열림)
const swamp = buildSwamp(scene, { low: LOW }); // 안개 늪: 깊은 숲 다음 사냥터 (엄마곰의 굴 매우 어려움을 깨야 들어간다)
let desert = null; // 사막 (shared/desert.js): 아주 넓어 처음 들어갈 때 만든다 (landReady)
const raidMap = buildRaid(scene, { low: LOW }); // 레이드 싸움터: 들판 동쪽 너머 (shared/raid.js)
// 마을·들판을 돌아다니는 앞치마 고양이들 (마을 그룹에 붙고, 들판에 가면 들판 그룹으로 옮겨 붙는다). 하는 일은 서버를 거쳐 실제로 일어난다
await built(0.4);
const bodies = await plazaBodies((k) => built(0.4 + 0.5 * k));
const catNpcs = createCatNpcs(village.group, {
  bodies,
  field: field.group,
  send: (type, msg) => room?.send(type, msg),
  drops: () => drops,
  bugs: () => bugSpots,
  monster: (id) => { const m = monById(id); return m && m.hp > 0 ? m.root.position : null; },
  hall: () => (villageBuild ? buildLevel(villageBuild, 'townhall') : 0), // 고양이 레벨 = 마을회관 레벨 × 4 (shared/cats.js catLevel)
  sidOf: (c) => (c === me ? room?.sessionId : [...others].find(([, o]) => o.char === c)?.[0]),
  charOf: (sid) => (sid === room?.sessionId ? me : others.get(sid)?.char),
  weather: () => room?.state.wx, // 날씨 반응 (비·눈·벚꽃잎·낙엽)
  storeAt: () => (storeChest.ready() ? STORE : null), // 광장 마을 창고 (고양이가 가끔 바구니 것을 넣으러 간다)
  snowy: () => room?.state.wx === 'snow' && (room.state.sg ?? 0) >= SNOW.need * 100, // 눈이 쌓인 날: 고양이도 눈사람·눈싸움
  level: (id) => (villageBuild ? buildLevel(villageBuild, id) : 0), // 맡은 건물이 서 있나 (Lv1 부터 그 자리에서 일한다)
  scene, inRoom: () => inRoom, // 미용실·옷가게 안 고양이: 그 방에 들어간 화면에만 보인다
  // 처음에 자는 고양이의 몸은 들어온 뒤 장면마다 조금씩 만든다 (cat-npcs.js buildLate): 다 만든 몸은 그림·셰이더를 미리 올리고,
  // 아직 들어오기 전(이름 고르는 화면)이면 넉넉히 만든다. 로딩 화면이 덮인 동안은 서두르지 않는다 (로딩이 길어진다)
  warm: (root) => { uploadTextures(root); return compiled(root); },
  spare: () => !me && !loading.isConnected,
});
// 고양이 용병단: 마을 사무소 안의 단장과 사냥터 용병들 (client/src/mercs.js)
const mercs = createMercs({
  scene, send: (type, msg) => room?.send(type, msg),
  open: () => !!villageBuild && buildLevel(villageBuild, 'mercs') >= 1, sid: () => room?.sessionId, charOf: (sid) => charOf(sid),
  foe: (sid) => { const f = foeOf.get(sid); return f && performance.now() - f.at < 6000 && monAlive(f.mon) ? f.mon : null; }, girth: (m) => monRadius(m),
  answer: (i, yes) => { room?.send('mercAnswer', [i, yes]); party.mercDone(i); },
  here: () => (onDungeon || onRaid || onRush || onAbyss || onRace || onArena ? null : inRoom ? (inRoom === MERC_LOT ? 'office' : null) : onDesert ? 'desert' : onMount ? 'mount' : onForest ? 'forest' : onSwamp ? 'swamp' : onField ? 'field' : 'village'),
  monsters: () => hereMonsters(), alive: (m) => monAlive(m), owns: (id) => ownedMons.has(id),
  me: () => me, lv: () => levelOf(myXp).lv, own: () => ownTools, ready: () => dailyOpen(), paced: (xp) => pacedNow(xp),
  puff: (x, z) => FX.burst('cloud', 8, x, 0.3, z, { floor: 0, spread: Math.PI, power: 0.5 }),
  warm: (root) => { uploadTextures(root); return compiled(root); },
  main: (id) => crewItem(id), mainOn: (id) => !!crewNow(id),
});
const foeOf = new Map(); // 학생 sid → { mon 방금 때린 몬스터, at }: 함께 싸우는 용병이 같은 몬스터를 친다
const rushMerc = createRushMerc({ // 몬스터 러시에 함께 온 고양이 용병 (client/src/rush-merc.js)
  scene, send: (type, msg) => room?.send(type, msg), puff: (x, z) => FX.burst('cloud', 8, x, 0.3, z, { floor: 0, spread: Math.PI, power: 0.5 }),
  warm: (root) => { uploadTextures(root); return compiled(root); }, monsters: () => rushMonsters, alive: (m) => monAlive(m), girth: (m) => monRadius(m),
});
const CAT_LISTS = [catNpcs.cats, mercs.cats, rushMerc.cats]; // 막힘·그리기를 함께 챙길 고양이들
// 메인 퀘스트에서 지금 이 용병에게 말을 걸 차례면 맨 위 고르기 한 칸 (단계 shared/world.js crew · 대사 talks.js crew). 이야기하면 깃발을 세워 단계를 넘긴다
function crewNow(id) { // 지금 단계가 이 용병에게 말을 거는 단계면 그 단계 (머리 위 ! 표시도 이것으로)
  const st = MAIN_FLAT[mqStep];
  return tutStep >= TUT.length && questNow?.say === 'do' && st?.crew?.includes(id) ? st : null;
}
function crewItem(id) {
  const st = crewNow(id);
  if (!st) return [];
  const M = QUEST_TALKS[st.ch].crew[st.i];
  return [{ label: M.ask, run: () => { tutFlags[crewFlag(st.crew)] = true; renderTut(); }, say: () => M.say[id], then: [{ label: '다음에 또 올게' }] }];
}
function talkMerc(i) { // 용병과 이야기 (대화창·카메라는 고양이와 같다)
  const char = mercs.char(i);
  closeShop();
  closeBuild();
  me.setPose(me.x, me.z, Math.atan2(char.x - me.x, char.z - me.z));
  holdTool(0);
  local.talk = { merc: i, char };
  mercs.talkWith(i);
  aimTalkCam(char);
  talk.open(mercName(i), mercs.greeting(i), mercs.items(i));
}
// 사막 이정표와 낙타 (client/src/oasis.js · 서버 server/oasis.js): H 로 갈 곳을 고르거나 낙타를 타고, 타고 있을 때 H 는 내리기
let oasisSeen = 0; // 가 본 오아시스 비트 (서버가 알려 준다)
const stopHere = () => (onDesert && !onDungeon && me ? stopNear(me.x, me.z) : -1);
// 설산 이정표와 썰매 (client/src/sled.js · 서버 server/oasis.js): 사막과 같은 틀. 타고 있을 때 H 는 내리기
let restSeen = 0; // 가 본 쉼터 비트
const restHere = () => (onMount && !onDungeon && me ? mstopNear(me.x, me.z) : -1);
function talkRest(k) {
  const s = MOUNT_STOPS[k];
  closeShop();
  closeBuild();
  const at = { x: s.x, z: s.z };
  me.setPose(me.x, me.z, Math.atan2(at.x - me.x, at.z - me.z));
  holdTool(0);
  local.talk = { stop: STOPS.length + 1 + k, char: { ...at, groundY: me.groundY, unsay() {} } };
  aimTalkCam(local.talk.char);
  const m = mstopMenu(k, restSeen, { go: (i) => room?.send('restGo', i), ride: () => room?.send('sled', 1) });
  talk.open(m.name, m.line, m.items);
}
function sledOff() {
  if (!local.sled) return;
  local.sled = false;
  room?.send('sled', 0);
}
function talkStop(k) {
  const s = STOPS[k];
  closeShop();
  closeBuild();
  const at = { x: s.x, z: s.z }; // 카메라가 볼 곳
  me.setPose(me.x, me.z, Math.atan2(at.x - me.x, at.z - me.z));
  holdTool(0);
  local.talk = { stop: k, char: { ...at, groundY: me.groundY, unsay() {} } };
  aimTalkCam(local.talk.char);
  const m = stopMenu(k, oasisSeen, { go: (i) => room?.send('oasisGo', i), ride: () => room?.send('camel', 1) });
  talk.open(m.name, m.line, m.items);
}
// 사냥터 포탈 (마을 광장): 들어서면 갈 사냥터를 고른다. 열린 곳만 보인다 (shared/world.js HUNT_AREAS · 서버 'hunt')
// 이정표처럼 고양이가 아닌 것과의 대화라 local.talk.stop 에 번호를 넣는다 (0 이상이면 대화가 끝날 때 할 일이 없다)
function talkHunt() {
  const g = PORTALS[0];
  closeShop();
  closeBuild();
  const at = { x: g.x - Math.sin(g.rot) * 1.2, z: g.z - Math.cos(g.rot) * 1.2 }; // 문 안쪽
  me.setPose(me.x, me.z, Math.atan2(at.x - me.x, at.z - me.z));
  holdTool(0);
  local.talk = { stop: STOPS.length, char: { ...at, groundY: me.groundY, unsay() {} } };
  aimTalkCam(local.talk.char);
  if (forestOpen(myDc) && !forest.ready) forest.build(3); // 깊은 숲을 미리 만들기 시작 (forestBuild 가 이어서)
  talk.open('사냥터 포탈', '어디로 갈까요?', [...huntAreas(myDc).map((a) => ({ label: `${a.name} · ${a.lv}`, run: () => room?.send('hunt', a.key) })), { label: '그만두기' }]);
}
function camelOff() {
  if (!local.camel) return;
  local.camel = false;
  room?.send('camel', 0);
}
// 고양이와 이야기하기 (H): 서로 마주 보고 멈춰 서면 카메라가 다가가고(talkCamera) 대화창이 뜬다 (client/src/talk.js)
// 멈추는 것은 나(updateMe · onAction)와 그 고양이(서버 catGreet → 고양이를 맡은 화면)뿐. 맞거나 멀어지면 끝난다
const canTalk = () => !local.talk && local.actLeft <= 0 && local.hurt <= 0 && !local.push && !local.slip && !local.fishing && !local.sitting && !local.fitting && !local.cuffed && !room?.state.players.get(room.sessionId)?.sb;
function talkCat(i) {
  const { char, def } = catNpcs.cats[i];
  closeShop();
  closeBuild();
  me.setPose(me.x, me.z, Math.atan2(char.x - me.x, char.z - me.z));
  holdTool(0);
  local.talk = { cat: i, char, hold: 0 };
  catNpcs.talkWith(i, me);
  const duty = catNpcs.dutyAt(i); // 일하는 담당 고양이면 건물 일도 고른다
  aimTalkCam(char, duty && (duty.home === 'museum' ? TALK_CAM.highPitch : TALK_CAM.deskPitch));
  talk.open(def.name, catNpcs.greeting(i), [
    ...questItem(i),
    ...lv40Item(i),
    ...taleItem(i),
    ...taleMeetItems(i),
    ...(duty && OPEN_LABEL[duty.open] ? [{ label: OPEN_LABEL[duty.open], run: () => openDuty(duty.open) }] : []),
    ...(duty ? [{ label: '건물 키우기', run: () => openBuild(duty.home, { x: me.x, z: me.z }) }] : []),
    { label: '이야기 나누기', say: () => catNpcs.story(i) },
    { label: '다음에 또 올게' },
  ]);
}
// Lv 40 스킬 퀘스트를 이끄는 고양이 (LV40_QUESTS[…].cat): 1단계는 찾아가 말 걸기, 5단계는 돌아가 말을 걸면 액티브를 배운다 (서버 job2Talk 가 곁인지 보고 넘긴다)
// 고양이의 말은 그 단계 이야기(skill-tales.js) 속 「…」 에서 꺼낸다. 그 사이 단계에는 지금 할 일을 다시 알려 준다
function lv40Item(i) {
  const id = lv40Now(), st = countStep(), q = LV40_QUESTS[id];
  if (!q || !st || CATS[i]?.coat !== q.cat) return [];
  const at = (myJs || 1) - 1, tale = SKILL_TALES[id].steps[at], said = tale.match(/「([^」]*)」/)?.[1];
  const bye = [{ label: '다음에 또 올게' }];
  if (st.by === 'talk') return [{ label: '무슨 일이에요?', run: () => room?.send('job2Talk'), say: () => [said ?? '기다리고 있었다냥!'], then: bye }];
  if (st.by === 'show' && !myJn) return [{ label: '다 하고 왔어요!', run: () => room?.send('job2Talk'), say: () => [...(said ? [said] : []), `이제 ${eun(SKILLS[id].name)} 네 거다냥. ${needsMob(id) ? '들판에 나가 몬스터를 겨누고' : '여기서'} 한 번 써 봐라냥!`], then: bye }];
  return [{ label: '어떻게 하더라?', say: () => [st.by === 'show' ? `${needsMob(id) ? '몬스터를 겨누고 ' : ''}${eul(SKILLS[id].name)} 한 번 써 봐라냥!` : `${st.what.split(': ').pop()}. 하고 오면 된다냥!`] }];
}
// 말을 걸어야 넘어가는 단계 (심부름 · 묻기 · 고양이 찾기): 그 고양이면 할 말, 찾는 중이면 다른 고양이에게도 물어볼 수 있다. 부탁한 고양이는 하는 법을 알려 준다
function meetItem(i) {
  const { ch, who, giver, ready, hide } = questNow;
  const T = QUEST_TALKS[ch], at = mqStep, M = T.meet[MAIN_FLAT[at].i];
  if (i === who) return [ready ? { label: M.ask, run: () => room?.send('questMeet', at), say: () => M.say, then: [{ label: '다음에 또 올게' }] } : { label: M.ask, say: () => M.lack }];
  if (i === giver) return [{ label: '어떻게 하더라?', say: () => [...T.wait, ...mainHint(at, tutCtx())] }];
  return hide ? [{ label: M.ask, say: () => M.miss }] : [];
}
// 이 고양이가 지금 내 메인 퀘스트를 맡았으면 맨 위 고르기 한 칸: 부탁 듣기 · 어떻게 하더라? · 다 했어요! (대사 talks.js, 받고 알리는 것은 서버 questTalk 가 정한다)
function questItem(i) {
  if (questNow.say === 'talk') return meetItem(i);
  if (questNow.who !== i || !questNow.say) return [];
  const { ch, say } = questNow;
  const lines = QUEST_TALKS[ch];
  const tell = () => room?.send('questTalk', mtSaved);
  if (say === 'done') return [{ label: '다 했어요!', run: tell, say: () => lines.done, then: [{ label: '다음에 또 올게' }] }];
  if (say === 'do') return [{ label: '어떻게 하더라?', say: () => [...lines.wait, ...mainHint(mqStep, tutCtx())] }];
  const first = () => { // 받자마자 할 일: 이미 해 둔 단계는 건너뛰고
    const c = { ...tutCtx(), mt: mtSaved + 1 };
    const mq = mainAdvance(mqStep, c);
    return mainTalkOf(tutStep, mq, c).say === 'done' ? ['어라, 벌써 다 해 뒀다냥?! 다시 말을 걸어서 알려 달라냥'] : ['고맙다냥!', ...mainHint(mq, c)];
  };
  return [{ label: '부탁 듣기', say: () => lines.take, then: [
    { label: '좋아, 해 볼게!', say: () => { const l = first(); tell(); return l; }, then: [{ label: '다녀올게!' }] },
    { label: '조금 있다가' },
  ] }];
}
// 이 고양이의 이야기 (shared/tales.js) 를 받거나 물어보거나 알리는 고르기 한 칸
function taleItem(i) {
  const t = taleOf(myTales, CATS[i].coat), say = taleNow(t);
  if (!say) return [];
  const L = TALE_TALKS[t.id], tell = () => room?.send('taleTalk', t.id);
  if (say === 'done') return [{ label: `「${L.title}」 다 했어!`, run: tell, say: () => L.done, then: [{ label: '다음에 또 올게' }] }];
  if (say === 'do') return [{ label: `「${L.title}」 어떻게 하더라?`, say: () => { const st = t.steps[myTales.q[t.id]?.[0]]; return [...L.wait, ...(st ? [`${taleStepText(st)}, 부탁한다냥`] : [])]; } }];
  return [{ label: `「${L.title}」 부탁 듣기`, say: () => L.take, then: [
    { label: '좋아, 해 볼게!', run: tell, say: () => ['고맙다냥!', `${taleStepText(t.steps[0])}, 부탁한다냥`], then: [{ label: '다녀올게!' }] },
    { label: '조금 있다가' },
  ] }];
}
// 다른 고양이의 부탁으로 이 고양이를 찾아왔으면 (shared/tales.js meet 단계) 거는 말 한 칸씩
function taleMeetItems(i) {
  return taleMeets(myTales, CATS[i].coat).filter((id) => taleNow(TALE_BY_ID[id]) === 'do').map((id) => {
    const M = TALE_TALKS[id].meet[myTales.q[id][0]];
    return { label: M.ask, run: () => room?.send('taleMeet', id), say: () => M.say, then: [{ label: '다음에 또 올게' }] };
  });
}
const talk = createTalk({
  line: () => (local.talk.stop >= 0 ? 0 : local.talk.merc >= 0 ? mercs.gesture(local.talk.merc) : catNpcs.gesture(local.talk.cat)),
  end: () => {
    if (local.talk.stop >= 0) { local.talk = null; return; }
    if (local.talk.merc >= 0) { mercs.talkWith(-1); local.talk = null; return; }
    room?.send('catGreet', [local.talk.cat, 'bye']);
    catNpcs.talkWith(-1, null);
    local.talk = null;
  },
});
// 담당 고양이의 건물 창: 고양이 건너편에서 말을 걸었으면 작업대가 멀 수 있다. 서버가 받아 주는 거리(SHOP_REACH + 0.8) 밖이면 다가오라고만
function openDuty(kind) {
  const b = { shop: counter, flower: flowerBench, make: bench, furn: furnBench, pharm: pharmBench, forge: forgeBench, cafe: cafeBench, train: trainBench, merc: mercDesk, magic: magicBench, art: easel, town: hallDesk, hall: hallDesk }[kind];
  const far = kind === 'flower' ? inRoom !== FLOWER_LOT : kind === 'museum' ? inRoom !== MUSEUM_LOT : kind === 'hall' || kind === 'town' ? hallDist(me?.x, me?.z) > 2.0 : b && b.dist(me.x, me.z) > SHOP_REACH + 0.7; // 꽃집은 가게 안 어디서든 // 마을회관 창구는 서버가 창구 판 2.2m 안까지만 받는다
  if (me && far) { toast(kind === 'hall' ? '창구 앞으로 조금 더 다가가서 다시 말을 걸어 줘요' : '작업대(계산대)에 조금 더 다가가서 다시 말을 걸어 줘요'); return; }
  openShop(kind);
}
// 들판 던전 · 애기곰의 숲길 (들판 가운데 공터 곁 포탈, 난이도 고르기 · 출발 · 파티원 함께 가기 · ESC 메뉴 나가기, client/src/dungeon.js)
const dungeon = createDungeon({
  scene, maps: { field, forest, swamp }, // (사막은 처음 들어갈 때 만들므로 landReady 가 attach) · 던전마다 들어가는 포탈을 붙일 맵 (shared/dungeon.js DUNGEONS 의 gate.map)
  onPick: (d, kind) => room?.send('dgEnter', [d, kind]),
  onBack: (kind) => room?.send('dgBack', kind),
  onGo: () => room?.send('dgGo'),
  onJoin: (sid, yes) => room?.send('dgJoin', [sid, yes]),
  onLeave: () => room?.send('dgLeave'),
});
// 놀이터: 광장의 놀이터 포탈 · 놀이 고르기 창 · 섬 동쪽 하늘의 장애물 달리기 경주장 (client/src/race.js)
const race = createRace({ scene, toast, getRoom: () => room, villageGroup: village.group, villageLabels: village.labels });
// 몬스터 러시: 광장의 포탈과 안내 창 (임시, client/src/rush.js)
const monRush = createRush({ scene, toast, villageGroup: village.group, villageLabels: village.labels, onAbyss: () => abyss.openMenu(), send: (type, msg) => room?.send(type, msg), mySid: () => room?.sessionId ?? null });
// 지하 던전 (client/src/abyss.js): 광장 포탈의 지하 던전 창 · 굴 · 몬스터 · 카드. 내 능력치를 지하 캐릭터로 바꿔 셈하는 것은 abyssHeroSet
const abyss = createAbyss({ scene, toast, send: (type, msg) => room?.send(type, msg),
  mob: (o) => { const m = createPlazaMonsters(scene, { ...monsterOpts, ...o }); m.root.visible = onAbyss; return m; },
  // 보스: 첫 구역은 철필통대장, 그 밖에는 숲·늪·사막의 필드보스 (싸움터는 보스 방 · 졸개는 부르지 않는다: 몬스터 러시 rushMake 와 같음)
  boss: (o) => {
    const before = new Set(scene.children);
    const b = o.kind === 'chul' ? createChulBoss(scene, { ...monsterOpts, ...o })
      : createForestBoss(scene, { ...monsterOpts, ...o, onSpill: () => true, summon: () => null, unsummon: () => {}, onSlow: honeySlow, onDrag: dragMe });
    for (const c of scene.children) if (!before.has(c)) { c.updateMatrixWorld(true); compiled(c); uploadTextures(c); } // 처음 보일 때 화면이 멈추지 않게
    b.root.visible = onAbyss;
    return b;
  },
  sid: () => room?.sessionId ?? null,
  isDown: () => isDown(),
  rise: (k) => abyssRise(k),
  friend: (sid) => others.get(sid)?.char ?? null,
  forget: (id) => ownedMons.delete(id),
  onHero: (h) => abyssHeroSet(h),
  heal: (k, mana) => { if (isDown()) return; stats.hp = Math.min(ab.hpMax, stats.hp + ab.hpMax * k); if (mana) stats.mp = ab.mpMax; },
  look: () => myLook() });
// 땅 높이: 경주장 시소·기둥 · 대결장 올라서는 곳 (짚단·망루). 대결장은 오르내릴 때 툭 튀지 않게 잠깐 부드럽게 따라간다
// 사냥꾼 사냥개 (hunt-dog.js): 내 개는 내 화면이 움직이고, 친구 개는 dogSync 로 따라간다
const huntDogs = createHuntDogs(scene, { send: (t, m) => room?.send(t, m), ground: (x, z) => bridgeY(x, z) });
let myDog = '';
let myDg = 0; // 사냥개 패시브: 털색·켬 (shared/world.js dogCoat·dogOn) · 치유의 오라·신나는 가락 끔 (auraOn)
// 사냥개 패시브 켜고 끄기 (스킬 창): 처음 켤 때는 털색·이름부터 고른다
function setDogOn(on) {
  if (!on) { room?.send('dogOn', false); return; }
  if (dogCoat(myDg) >= 0) { room?.send('dogOn', true); return; }
  askDog({ name: myDog, first: true }, (coat, name) => { room?.send('dogSet', [coat, name]); room?.send('dogOn', true); });
}
const editDog = () => askDog({ coat: dogCoat(myDg), name: myDog }, (coat, name) => room?.send('dogSet', [coat, name]));
// 사냥개가 물었다: 화살처럼 몬스터를 맞히고 (내 공격력 × dog.bite) 함께 잡는 친구에게 알린다
function dogBite(mon, tx, tz, dx, dz) {
  if (!hereMonsters().includes(mon)) return;
  const k = rollHit(true, mon.stats);
  const em = elemOn(mon);
  const up = dogUp(me); // 야성 해방
  const dmg = atkOf(true, 'huntBow') * JOB2.hunt.dog.bite * up.bite;
  const h = mon.tryHit(dx, dz, (mx, mz) => Math.hypot(mx - tx, mz - tz) < JOB2.hunt.dog.reach * up.size + 0.6, true, k * dmgRoll(ab.spread) * dmg * em, 0.4);
  if (!h) return;
  reportHit(mon, h, dx, dz, k);
  showDamage(h.dmg, k, h.x, (me?.groundY ?? 0) + h.y + 0.5, h.z, em);
}
// 사냥매 (사냥꾼 Lv 40 패시브, hunt-hawk.js): 매가 채는 순간. 화살 한 발 × SKILLS.hawk.hit, 몬스터를 거의 밀지 않는다
const huntHawks = createHuntHawks(scene, { send: (t, m) => room?.send(t, m), ground: (x, z) => bridgeY(x, z) });
let myHawk = '';
let myHk = 0; // 깃털 색·켬 (사냥개 myDg 와 같은 꼴)
function setHawkOn(on) {
  if (!on) { room?.send('hawkOn', false); return; }
  if (dogCoat(myHk) >= 0) { room?.send('hawkOn', true); return; }
  askHawk({ name: myHawk, first: true }, (coat, name) => { room?.send('hawkSet', [coat, name]); room?.send('hawkOn', true); });
}
const editHawk = () => askHawk({ coat: dogCoat(myHk), name: myHawk }, (coat, name) => room?.send('hawkSet', [coat, name]));
function hawkHit(mon, tx, tz, hx, hz) {
  if (!hereMonsters().includes(mon)) return;
  const k = rollHit(true, mon.stats), em = elemOn(mon), y0 = me?.groundY ?? 0;
  const h = mon.tryHit(hx, hz, (mx, mz) => Math.hypot(mx - tx, mz - tz) < 0.9, true, k * dmgRoll(ab.spread) * atkOf(true, 'huntBow') * SKILLS.hawk.hit * dogUp(me).bite * em, 0.3);
  if (!h) return;
  reportHit(mon, h, hx, hz, k);
  if (k) FX.hitStars(h.x, y0 + h.y, h.z, { crit: k > 1 });
  showDamage(h.dmg, k, h.x, y0 + h.y + 0.5, h.z, em);
}
// 화살에 맞거나 덫에 걸린 몬스터: 사냥개와 사냥매가 함께 노린다
function petTarget(mon, x, z) { huntDogs.setTarget(mon, x, z); huntHawks.setTarget(mon, x, z); }
// 지금 매가 나와 있을 사람들 (나는 sid null). 사냥활을 들었을 때만 · 대결장과 건물 안에는 안 데려간다
function hawkOwners() {
  const out = [], tool = TOOLS.indexOf('huntBow');
  if (onArena || inRoom) return out;
  if (me && knowsSkill('hawk') && dogOn(myHk) && local.tool === tool) out.push({ sid: null, char: me, name: myHawk || HAWK_NAME.none, coat: dogCoat(myHk), up: dogUp(me), move: ab.move * (JOB2_TOOL.huntBow?.move ?? 1) * hasteMove() });
  for (const [sid, o] of others) if (o.p?.j2 === 'hunt' && dogOn(o.p.hk) && o.char?.tool === tool && o.char.root.visible) out.push({ sid, char: o.char, name: o.p.hw || HAWK_NAME.none, coat: dogCoat(o.p.hk), up: dogUp(o.char), move: 1 });
  return out;
}
// 야성 해방: 켜져 있는 동안 사냥개와 사냥매를 감싸는 붉은 기운 (pet-aura.js)
const petAuras = createPetAuras(scene);
function auraStep(dt) {
  const list = [], now = performance.now();
  for (const [sid, char] of [[null, me], ...[...others].map(([id, o]) => [id, o.char])]) {
    const left = ((char?.dogUntil ?? 0) - now) / 1000;
    if (left <= 0 || !char.root.visible) continue;
    const d = huntDogs.of(sid)?.v, h = huntHawks.of(sid);
    if (d) list.push({ key: `d${sid}`, pos: d.g.position.clone().setY(d.g.position.y + 0.42 * d.k), size: 0.78 * d.k, left, floor: d.g.position.y });
    if (h) list.push({ key: `h${sid}`, pos: h.g.position.clone(), size: 0.62 * h.k, left });
  }
  petAuras(list, dt);
}
// 사냥꾼 덫 (traps.js): 덫 설치 동작이 땅에 닿을 때 모든 화면이 놓고, 피해·묶기는 놓은 학생 화면만 (trapSnap)
const traps = createTraps(scene, {
  ground: (x, z) => bridgeY(x, z),
  onSnap: (tr) => FX.burst('star', 9, tr.x, tr.g.position.y + 0.25, tr.z, { floor: tr.g.position.y, spread: Math.PI, power: 0.7 }),
});
function trapSnap(mon, tr) {
  const S = SKILLS.setTrap;
  const k = rollHit(true, mon.stats);
  const em = elemOn(mon);
  const h = mon.tryHit(tr.x, tr.z, (mx, mz) => Math.hypot(mx - tr.x, mz - tr.z) < S.radius, true, k * dmgRoll(ab.spread) * atkOf(true, 'huntBow') * S.power * em, 0);
  if (!h) return false;
  const bd = h.dead ? 0 : S.bind;
  if (bd) { mon.bind?.(bd); noteAil(mon, 'bind', bd); petTarget(mon, h.x, h.z); } // 걸린 몬스터는 사냥개·사냥매 표적
  reportHit(mon, h, tr.x, tr.z, k, 0, 0, 'neutral', 0, 0, bd);
  showDamage(h.dmg, k, h.x, tr.g.position.y + h.y + 0.5, h.z, em);
  return true;
}
// 집 안 1층 계단 위: 한 단씩 높아진다 (shared/house.js stairY)
const homeStairY = (x, z) => { const lot = roomAt(x, z); const e = lot >= 1 && lot <= 30 && homeList.get(lot); return e ? stairY(lot, e.home, x, z) : 0; };
Character.ground = (x, z, char) => race.ground(x, z, char) || climbY(char, inArena(x, z) ? climbHeight(x, z) : bridgeY(x, z));
// 다리 발판 윗면 높이 (m): 다리 위를 걸으면 발이 판자 위에 오게 (아니면 0). 모양은 village.js buildBridge · build.js bridge · dungeon-decor.js 돌다리
const BRIDGE_END = RIVER_HALF_WIDTH + 1.1; // 다리 길이의 반 (강 가운데에서)
function bridgeY(x, z) {
  if (inDungeon(x, z)) { // 애기곰의 숲길 개울의 돌다리 (판돌 윗면). 개울은 애기곰의 숲길에만 있다
    const k = dgSlot(x, z), B = DG_CREEK.bridge;
    if (dgOf(k).water) { const L = dgBridgeAt(x, z); return !L ? 0 : L.b === dgOf(k).bossZone ? 0.11 : 0.2; } // 연꽃 늪의 연잎 다리 · 나무 다리
    if (!dgOf(k).creek) return 0;
    const { t, off } = creekAt(x - DG_SLOTS[k], z - DG.z);
    return Math.abs(t - B.t) < B.half - 0.2 && Math.abs(off) < creekHalf(B.t) + 0.75 ? 0.14 : 0;
  }
  if (inRoom) return 0.1 + homeStairY(x, z); // 집·미용실·옷가게 안: 마루(두께 0.1) 윗면에 선다 (0 이면 발이 마루에 묻혀 안 보인다) · 집 1층 계단 위면 그 단 높이만큼 더
  if (onField || onRace) return 0;
  if (Math.abs(x - BRIDGE.x) < BRIDGE.halfWidth && Math.abs(z - riverCenterZ(BRIDGE.x)) < BRIDGE_END) return 0.17; // 가운데 다리 판자
  if (!villageBuild) return 0;
  const step = museumStepY(x, z, villageBuild); // 박물관 앞 대리석 계단
  if (step) return step;
  if (x > CAFE_TERRACE.x0 && x < CAFE_TERRACE.x1 && z > CAFE_TERRACE.z0 && z < CAFE_TERRACE.z1 && buildLevel(villageBuild, 'cafe') >= 1) return CAFE_DECK; // 카페 테라스 데크 위 (0 이면 발이 판자에 묻힌다)
  for (const { id, lv, x: bx } of NEW_BRIDGES) { // 새 다리: 나무 시대는 통나무 발판, 그 뒤는 판자
    if (!(villageStanding?.[id] >= lv)) continue;
    if (Math.abs(x - bx) < BRIDGE.halfWidth && Math.abs(z - riverCenterZ(bx)) < BRIDGE_END) return builtAge(villageBuild, id) > 1 ? 0.19 : 0.27;
  }
  return 0;
}
function climbY(char, want) {
  const now = performance.now();
  const dt = Math.min(0.1, (now - (char.climbAt ?? now)) / 1000);
  char.climbAt = now;
  char.climbY = (char.climbY ?? want) + (want - (char.climbY ?? want)) * (1 - Math.exp(-dt * 16));
  if (Math.abs(char.climbY - want) < 0.005) char.climbY = want;
  return char.climbY;
}
// 점프한 발 높이 (m): actions.js jump 의 포물선 (0.5 × 캐릭터 1.7배)
const JUMP_LIFT = 0.85;
function jumpLift() {
  if (local.act !== ANIM.JUMP || local.actLeft <= 0) return 0;
  const u = (actTime(ANIM.JUMP) - local.actLeft) / actTime(ANIM.JUMP);
  const s = THREE.MathUtils.clamp((u - 0.08) / 0.7, 0, 1);
  return JUMP_LIFT * 4 * s * (1 - s);
}
// 던전·경주장·대결장 안에서는 레이드에 들어갈 수 없으니 레이드 단추를 숨긴다 (style.css body.no-raid)
const markPlace = () => { document.body.classList.toggle('no-raid', onDungeon || onRace || onArena); document.body.classList.toggle('no-track', onRace || onArena); }; // no-track: 경주·대결 중에는 진행 중인 퀘스트 창도 숨긴다
let onRace = false;
function showRace(on) {
  onRace = on;
  markPlace();
  race.group.visible = on;
  village.group.visible = !onField && !inRoom && !on; // 경주장에서는 마을을 숨긴다 (바다 너머라 멀리 보이지 않게)
  document.getElementById('minimap').classList.toggle('hidden', on || !!inRoom);
  if (on) cam.yaw = camGoal.yaw = Math.PI; // 경주장: 결승선(+z)이 화면 위쪽이 되게 뒤에서 본다 (나올 때는 fix 가 포탈 등 뒤로)
  renderTut();
}
// 놀이터 · 활쏘기 대결장 (client/src/duel.js): 섬 남쪽 바다 너머
const duel = createDuel({
  scene, camera, toast, getRoom: () => room, setYaw: (y) => { cam.yaw = camGoal.yaw = y; local.fpsPitch = 0; },
  onHurt: (dmg, head) => {
    if (!me) return;
    showDamage(dmg, head ? 2 : 1, me.x, me.groundY + 1.9, me.z);
    me.shake();
    hitShake = { t: 0, k: head ? 1.6 : 1 }; // 1인칭 화면이 살짝 흔들린다 (머리는 더 세게)
    navigator.vibrate?.(head ? 90 : 50); // 진동이 되는 태블릿·폰은 기기도 짧게
  },
  ammo: () => (local.reloadAt ? -1 : local.arrows), // -1: 채우는 중
  onShot: (sid, [x, y, z, dx, dy, dz]) => { // 친구가 1인칭으로 쏜 화살: 그 친구 화면과 같은 길 · 같은 빠르기로
    const o = others.get(sid);
    if (!o || !onArena) return;
    arrows.shoot(o.char, false, 0, false, 1, { at: new THREE.Vector3(x, y, z), dir: new THREE.Vector3(dx, dy, dz), straight: true, speed: FPS.arrowSpeed });
  },
  onRevive: (sid) => { const c = sid === room?.sessionId ? me : others.get(sid)?.char; if (c) arrows.unstick(c.root); }, // 다시 일어나면 몸에 꽂힌 화살이 빠진다
});
// 놀이터 · 햄버거 가게: 놀이 고르기 창에서 고르면 혼자 하는 주방 화면 (client/src/burger.js). 하는 동안 캐릭터는 움직이지 않는다
const burger = createBurger({ toast, getRoom: () => room, setInput: (on) => input.enable(on && document.activeElement !== chatInput) });
// 가차샵 인형뽑기: 기계 앞에서 X → 유리 상자 안을 비추는 게임 창 (client/src/gacha.js). 하는 동안 캐릭터는 움직이지 않는다
const clawGame = createClawGame({ toast, getRoom: () => room, setInput: (on) => input.enable(on && document.activeElement !== chatInput) });
let onArena = false;
let hitShake = null; // 대결장에서 화살에 맞은 흔들림 { t: 지난 초, k: 세기 }
const HIT_SHAKE = { time: 0.35, freq: 50, rot: 0.02, roll: 0.03 }; // 초 · 떨림 빠르기 · 고개 흔들림(rad) · 기울어짐(rad)
// 대결장에 들어서면 가방과 상관없이 나무 활 + 대결 화살통 (DUEL_AMMO). 나오면 들고 있던 것·화살 수로 돌아간다
// 대결장 안에서는 화살 수를 저장하지 않으니 (setArrows), 대결장에서 창을 닫아도 원래 화살 수가 남는다
function showArena(on) {
  onArena = on;
  markPlace();
  local.reloadAt = 0;
  ui.mp.classList.toggle('hidden', on); // 대결장에서는 대결 체력만 (MP·EXP 숨김)
  ui.xp.classList.toggle('no-xp', on); // 고리는 레벨이 있어 남기고 경험치 칠·딱지만 숨긴다
  if (on) {
    local.duelSave = { equip: local.equip, arrows: local.arrows };
    local.equip = BOW;
    holdTool(BOW);
    setArrows(DUEL_AMMO.n);
  } else if (local.duelSave) {
    local.equip = local.duelSave.equip;
    holdTool(local.equip);
    setArrows(local.duelSave.arrows);
    local.duelSave = null;
    if (document.pointerLockElement) document.exitPointerLock();
    unlockKeys(); // 대결장을 나가면 전체 화면·키보드 잠금도 푼다
  }
  duel.group.visible = on;
  village.group.visible = !onField && !inRoom && !onRace && !on;
  document.getElementById('minimap').classList.toggle('hidden', !!inRoom); // 대결장에서도 미니맵 (엄폐물 자리와 같은 팀만)
  if (on) cam.yaw = camGoal.yaw = Math.PI; // 나올 때는 fix 가 놀이터 포탈 등 뒤로
  local.fpsPitch = 0;
  setCurveStrength(on ? 0 : CURVE_STRENGTH); // 대결장: 둥근 지평선 끔 (곧게 쏜 화살이 멀수록 아래로 내려 그려져 조준원 아래로 가던 것)
  ui.actions.classList.toggle('duel', on); // 오른쪽 아래 버튼: 대결장에서는 활쏘기 버튼만
  ui.quick.style.display = on ? 'none' : ''; // 퀵슬롯도 숨김 (대결장에서는 활만 쓴다)
  input.setFps(on); // 대결장: WASD 이동 · 마우스 왼쪽 클릭 쏘기 · 스페이스 점프
  if (on) openFpsMenu('first'); else closeFpsMenu();
  renderTut();
}
// 대결장 1인칭: 눈높이에서 cam.yaw 반대쪽(+π)을 본다. 마우스 커서가 조준선, 왼쪽 클릭(꾹 누르면 연속)으로 바로 쏜다
// eye: 눈 높이(m) · turn: 마우스 1px 에 도는 양 · pitchMax: 위아래로 보는 한계 · gap: 다음 화살까지 (초, 서버 DUEL_HIT_GAP 보다 길게)
// arrowSpeed: 1인칭으로 쏜 화살 속도 (m/초): 서든어택 활처럼 거의 바로 닿는다 (사거리 DUEL_RANGE 80m 를 1초)
// crouchEye: 앉으면(쪼그려 앉기) 눈높이가 이만큼(m) 내려간다 (머리가 실제로 내려가는 만큼: 앉아 있기 0.63 · 앉아 조준 0.41 사이. 1m 모래주머니보다 낮아 앉으면 벽만 보이고, 일어서야 넘겨 쏜다) · crouchSpeed: 앉아 걷는 빠르기 (걷기의 몇 배)
const FPS = { eye: 1.3, turn: 0.0032, pitchMax: 1.2, gap: 0.15, arrowSpeed: 80, crouchEye: 0.5, crouchSpeed: 0.5, keyYaw: 2.2, keyPitch: 1.3 }; // keyYaw·keyPitch: 방향키로 도는 빠르기 (라디안/초)
const fpsOn = () => onArena && !!me && !duel.down();
const fpsBow = createFpsBow(scene, camera); // 1인칭으로 든 활 (client/src/fps-bow.js)
const lookYaw = () => cam.yaw + Math.PI;
const fpsEye = new THREE.Vector3();
// 1인칭 눈 자리와 보는 쪽 (앞 fwd · 화면 오른쪽 right · 화면 위 up). 점프하면 뛰어오른 만큼 눈도 올라간다
function fpsAim() {
  const p = local.fpsPitch ?? 0;
  const yaw = lookYaw();
  const eye = new THREE.Vector3(me.x, me.villager.root.getWorldPosition(fpsEye).y + FPS.eye - (local.crouchK ?? 0) * FPS.crouchEye, me.z);
  const fwd = new THREE.Vector3(Math.sin(yaw) * Math.cos(p), Math.sin(p), Math.cos(yaw) * Math.cos(p));
  const right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
  const up = new THREE.Vector3().crossVectors(right, fwd);
  return { eye, fwd, right, up };
}
function fpsTurn(dx, dy) {
  camGoal.yaw = cam.yaw -= dx * FPS.turn;
  local.fpsPitch = THREE.MathUtils.clamp((local.fpsPitch ?? 0) - dy * FPS.turn, -FPS.pitchMax, FPS.pitchMax);
}
// 마우스가 곧 조준선: 커서는 감추고 마우스를 움직인 만큼 바로 시점이 돈다 (조준선은 늘 화면 가운데라 쏘는 쪽이 마우스를 그대로 따른다)
// 화면을 누르면 (쏘면서) 마우스를 잡아 화면 끝에 걸리지 않고 끝없이 돈다. Esc 로 풀기. 터치 화면은 끌어서 돈다
let fpsMouseAt = 0;
const lockMouse = () => {
  try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* 잡기를 못 하는 브라우저 */ }
  // 대결 중 Ctrl+W 봉인: 앉기(Ctrl)를 누른 채 W 로 걸으면 브라우저가 탭을 닫는다. 웹 페이지는 이 단축키를 막을 수 없지만,
  // 크롬·엣지는 전체 화면에서 키보드 잠금(W)을 하면 Ctrl+W 도 게임으로 온다. Esc 로 메뉴를 열면 전체 화면도 풀리고, 계속하기를 누르면 다시 잠근다
  // (잠금을 못 하는 브라우저는 아래 beforeunload 가 닫기 전에 묻는다)
  if (onArena && navigator.keyboard?.lock && !document.fullscreenElement) {
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => navigator.keyboard.lock(['KeyW'])).catch(() => {});
  }
};
const unlockKeys = () => { navigator.keyboard?.unlock?.(); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); };
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' || !onArena || !me) return; // 쓰러져 관전하는 동안도 마우스를 잡는다 (움직여 둘러보기)
  if (fpsMenuOpen()) { e.stopImmediatePropagation(); closeFpsMenu(); lockMouse(); return; } // 메뉴가 열려 있으면 화면을 눌러도 쏘지 않고 메뉴만 닫는다
  if (!document.pointerLockElement) lockMouse();
}, { capture: true });
// 대결장에서 쓰러져 관전하는 동안: 왼쪽 클릭(끌지 않고 누르기)으로 볼 팀원 바꾸기 (끌면 시점 돌리기 그대로)
let watchDown = null;
canvas.addEventListener('pointerdown', (e) => { watchDown = e.pointerType === 'mouse' && e.button === 0 && onArena && duel.down() ? { x: e.clientX, y: e.clientY } : null; });
canvas.addEventListener('pointerup', (e) => {
  if (watchDown && e.button === 0 && onArena && duel.down() && Math.hypot(e.clientX - watchDown.x, e.clientY - watchDown.y) < 6) duel.watchNext();
  watchDown = null;
});
document.addEventListener('mousemove', (e) => {
  if (!onArena || !me || fpsMenuOpen() || (document.pointerLockElement !== canvas && e.target !== canvas)) return; // 쓰러져 관전하는 동안은 보는 친구 둘레를 돈다
  fpsMouseAt = performance.now();
  fpsTurn(e.movementX, e.movementY);
});
// 대결장 메뉴 (Esc): 마우스를 풀어 보통 포인터로 돌아오고 계속하기 · 조작키 설명 · 방 나가기. 처음 들어오면 조작키 설명부터 보여 준다
// 마우스가 잡혀 있을 때 Esc 는 브라우저가 먼저 마우스를 풀어 버려(키가 안 올 때도 있다), 잡기가 풀린 것으로 메뉴를 연다
const fpsMenu = document.createElement('div');
fpsMenu.id = 'fps-menu';
fpsMenu.className = 'card hidden';
document.body.appendChild(fpsMenu);
// 조작키: 묶음마다 [키, 하는 일] (초등학생이 읽기 쉬운 말로)
const FPS_KEYS = [
  ['움직이기', [['W A S D', '걷기'], ['Shift + 걷기', '달리기'], ['스페이스바', '점프'], ['Ctrl 꾹', '앉기 (숨기 좋아요)']]],
  ['활 쏘기', [['마우스 · 방향키', '둘러보기 · 겨누기'], ['왼쪽 버튼 · Z 꾹', '시위 당기기 (동그라미가 작아져요)'], ['왼쪽 버튼 · Z 떼기', '쏘기'], ['R', '화살 채우기']]],
  ['쓰러졌을 때 (관전)', [['스페이스바 · 왼쪽 클릭', '다른 친구 보기'], ['마우스 움직이기', '둘러보기']]],
  ['그 밖에', [['Esc', '메뉴 열기 (마우스 풀기)']]],
];
// 손가락으로 하는 기기(태블릿·휴대폰): 화면 단추로 하는 법
const FPS_TOUCH = [
  ['움직이기', [['화면 왼쪽 밀기', '걷기 (끝까지 밀면 달리기)'], ['점프 단추', '점프'], ['앉기 단추 꾹', '앉기 (숨기 좋아요)']]],
  ['활 쏘기', [['화면 오른쪽 밀기', '둘러보기'], ['쏘기 단추 꾹', '시위 당기기'], ['누른 채 밀기', '겨누기'], ['쏘기 단추 떼기', '쏘기'], ['채우기 단추', '화살 채우기']]],
  ['쓰러졌을 때 (관전)', [['점프 단추', '다른 친구 보기'], ['화면 오른쪽 밀기', '둘러보기']]],
  ['그 밖에', [['메뉴 단추', '메뉴 열기']]],
];
const touchFirst = () => matchMedia('(pointer: coarse)').matches; // 손가락이 주된 기기 (마우스도 있는 노트북은 아님)
const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`); // 방 이름(학생 이름)을 그대로 넣지 않게
let duelPhWas = null; // 지난 장면의 대결 단계
const fpsMenuOpen = () => !fpsMenu.classList.contains('hidden');
// view: 'main' 메뉴 · 'keys' 조작키 · 'first' 처음 들어왔을 때 조작키 (관전 묶음은 빼고 짧게, 싸움이 시작되면 저절로 닫힌다) · 'quit' 기권 확인
function openFpsMenu(view = 'main') {
  const keys = (touchFirst() ? FPS_TOUCH : FPS_KEYS).filter(([title]) => view !== 'first' || !title.startsWith('쓰러졌을 때')).map(([title, rows]) => `<section class="fps-keys"><h4>${title}</h4>${rows.map(([k, t]) => `<div><kbd>${k}</kbd><span>${t}</span></div>`).join('')}</section>`).join('');
  const info = duel.info();
  const where = info ? `<p class="fps-where">${escHtml(info.name)} · <b>${info.kind}</b></p>` : '';
  fpsMenu.dataset.view = view;
  fpsMenu.innerHTML = view === 'first'
    ? `<h3>활쏘기 대결 조작법</h3>${keys}${touchFirst() ? '' : '<p class="party-note">화면을 한 번 누르면 마우스로 둘러볼 수 있어요</p>'}
       <button type="button" class="party-main" data-act="resume">알겠어요!</button>`
    : view === 'keys'
      ? `<h3>${touchFirst() ? '조작법' : '조작키'}</h3>${keys}<div class="party-btns"><button type="button" data-act="main">← 뒤로</button><button type="button" class="party-main" data-act="resume">계속하기</button></div>`
      : view === 'quit'
        ? `<h3>방에서 나갈까요?</h3><p class="party-note">광장으로 돌아가요.<br>대결 중이면 우리 팀 친구가 한 명 줄어요</p>
           <div class="party-btns"><button type="button" data-act="main">아니요</button><button type="button" class="party-main quit" data-act="quit">나가기</button></div>`
        : `<h3>메뉴</h3>${where}
           <button type="button" class="party-main" data-act="resume">▶ 계속하기</button>
           <button type="button" data-act="keys">${touchFirst() ? '조작법' : '조작키'} 보기</button>
           <button type="button" class="out" data-act="ask">방 나가기</button>`;
  if (!fpsMenuOpen()) {
    fpsMenu.classList.remove('hidden');
    local.fpsAimAt = 0; // 당기던 시위는 푼다
    input.enable(false);
  }
  if (document.pointerLockElement) document.exitPointerLock();
}
function closeFpsMenu() {
  if (!fpsMenuOpen()) return;
  fpsMenu.classList.add('hidden');
  if (document.activeElement !== chatInput) input.enable(true);
}
fpsMenu.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const act = b.dataset.act;
  if (act === 'resume') { closeFpsMenu(); if (fpsOn()) lockMouse(); }
  else if (act === 'keys' || act === 'main') openFpsMenu(act);
  else if (act === 'ask') openFpsMenu('quit');
  else if (act === 'quit') { closeFpsMenu(); room?.send('duelLeave'); }
});
let fpsUnlockAt = 0;
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement || !onArena) return;
  fpsUnlockAt = performance.now();
  if (fpsOn() && !fpsMenuOpen()) openFpsMenu();
});
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !onArena || document.pointerLockElement || performance.now() - fpsUnlockAt < 400) return; // 잡기가 풀리며 같이 온 Esc 는 무시
  if (fpsMenuOpen()) closeFpsMenu(); else openFpsMenu();
});

// ── 화면 요소 ──
const $id = (id) => document.getElementById(id);
const ui = {
  join: $id('join'), form: $id('join-form'), name: $id('name'), colors: $id('colors'),
  joinBtn: $id('join-btn'), error: $id('join-error'), hud: $id('hud'), people: $id('people'),
  fps: $id('fps'), actions: $id('actions'), reconnect: $id('reconnect'),
  hp: $id('hp-bar'), mp: $id('mp-bar'), xp: $id('xp-bar'),
  lifeBtn: $id('life-btn'), pickBtn: $id('pick-btn'), quick: $id('quick'), toast: $id('toast'), inv: $id('inv-panel'), invBtn: $id('inv-btn'),
};
let toastTimer = 0;
function toast(text, ms = 1800) {
  ui.toast.innerHTML = emojiHtml(escHtml(brText(text).split('\n').map((l) => (l.length > 30 ? l.replace(': ', ':\n') : l)).join('\n'))); // 글은 막고 이모지만 그림으로 // 긴 알림은 문장마다 줄을 바꾼다 · 그래도 긴 줄은 '제목: 내용'에서 한 번 더
  ui.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove('show'), ms);
}

let chosenColor = Number(store.get(localStorage, 'color') ?? Math.floor(Math.random() * COLORS.length)) % COLORS.length;
ui.name.value = store.get(localStorage, 'name') ?? '';
// 입장 화면 (학급 코드 → 이름 고르기 → 개인 코드). 학급 관리 요청은 게임 서버 주소의 http(s) 판으로 보낸다
const join = setupJoin({ apiBase: SERVER.replace(/^ws/, 'http'), store });
COLORS.forEach((c, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `swatch${i === chosenColor ? ' on' : ''}`;
  b.style.background = `#${c.toString(16).padStart(6, '0')}`;
  b.setAttribute('aria-label', `색 ${i + 1}`);
  b.onclick = () => {
    chosenColor = i;
    [...ui.colors.children].forEach((el, j) => el.classList.toggle('on', j === i));
  };
  ui.colors.appendChild(b);
});

// ── 게임 상태 ──
const client = new Client(SERVER);
let room = null;
let me = null; // 내 캐릭터
const others = new Map(); // sessionId → { char, buf }
// act: 지금 하는 잠깐 동작(ANIM 번호), actLeft: 남은 시간, tool: 지금 손에 든 도구 번호,
// equip: 퀵슬롯에서 고른 장비 번호 (생활 행동 중에는 그 일에 맞는 도구를 잠깐 들었다가, 끝나면 다시 이것으로 돌아온다)
// 방향키가 가리키는 땅 위 방향의 기준 각도. V 로 맞추는 동안은 도착할 각도를 써서, 카메라가 도는 동안 캐릭터가 따라 돌지 않게
const moveYaw = () => local.recenter ?? cam.yaw;
const local = { shielded: false, dodge: -1, dodgeRot: 0, sendTimer: 0, act: ANIM.IDLE, actLeft: 0, tool: 0, equip: 0, last: null, hurt: 0, lifeTimer: 0, picked: null, fishing: null };
// 휘두르기 시작 → 내려찍는 순간 (동작 길이 × hitAt): 1타 0.72초 × 0.5, 이어 치는 2타·4타 0.62초 × 0.5, 3타(야구 스윙) 0.78초 × 0.5
const HIT_DELAY = { [ANIM.SMASH]: 360, [ANIM.SMASH2]: 310, [ANIM.SMASH3]: 390, [ANIM.SMASH4]: 310, [ANIM.SMASH_AIR]: 190, [ANIM.SMASH_SLAM]: 400, [ANIM.SMASH_DASH]: 300,
  [ANIM.SLASH1]: 282, [ANIM.SLASH2]: 232, [ANIM.SLASH3]: 264, [ANIM.SLASH4]: 282, // 목검: 동작 길이 × hitAt
  [ANIM.SLASH_AIR]: 190, [ANIM.SLASH_SLAM]: 400, [ANIM.SLASH_DASH]: 300, // 목검 공중·내려베기·대시 (몽둥이와 같은 때)
  [ANIM.TWIN_AIR]: 190, [ANIM.TWIN_SLAM]: 400, [ANIM.TWIN_DASH]: 300, // 나무 쌍검도 목검 것 그대로
  [ANIM.HEAL_AIR]: 190, [ANIM.HEAL_SLAM]: 649, [ANIM.HEAL_DASH]: 300, // 힐러 십자가 (healer-actions.js)
  [ANIM.DAGGER1]: 184, [ANIM.DAGGER2]: 136, [ANIM.DAGGER3]: 207, [ANIM.DAGGER5]: 168, [ANIM.DAGGER4]: 184, // 단검: 짧고 빠르게
  [ANIM.DAGGER_AIR]: 150, [ANIM.DAGGER_AIR2]: 120, [ANIM.DAGGER_DASH2]: 120 / DASH_RATE, [ANIM.DAGGER_SLAM]: (DIVE.raise + DIVE.time / DIVE.rate) * 1000 + 20, [ANIM.DAGGER_DASH]: 360 / DASH_RATE, // 단검 점프 베기 · 내려가며 베기(착지 때) · 대시 베기
  [ANIM.STRIKE_CLUB]: 546, [ANIM.STRIKE_SWORD]: 500, [ANIM.STRIKE_DAGGER]: 260 + DAGGER_CHARGE.sec * 1000,
  [ANIM.STRIKE_KNIGHT]: KNIGHT_BASH.dur * 1000 + 500, // 기사 강베기는 방패로 밀친 뒤 목검 강베기 그대로
  [ANIM.TWIN1]: 226, [ANIM.TWIN2]: 226, [ANIM.TWIN3]: 270, [ANIM.NINJA_DASH]: GALE.hit * 1000, [ANIM.STAR_AIR]: STAR_AIR_HIT * 1000, [ANIM.STAR_AIR2]: STAR_AIR_HIT * 1000, [ANIM.STAR_STORM]: STAR_STORM_T.last * 1000, [ANIM.NINJA_DIVE]: (NINJA_DIVE.raise + NINJA_DIVE.time) * 1000 + 20 }; // 쌍검사: 목검 1타를 0.8배 길이로 (0.48초 × 0.47) · 3타 X자(0.6초 × 0.45) // 강타: 몽둥이(1.02초 × 0.535) · 목검(1초 × 0.5) · 단검(0.62초 × 0.42 + 아래에서 기 모으는 시간)
// 연속 공격: 휘두르는 중에 또 누르면(또는 누르고 있으면) 다음 타로 이어진다. 1타 → 2타 → 3타 → 4타 → 2타 → 3타 → …
// (3타는 야구 배트처럼 수평으로 크게 휘두르고, 4타는 3타에서 이어지도록 만든 1타. 서로의 끝 자세에서 시작해 끊기지 않는다)
const NEXT_SWING = { [ANIM.SMASH]: ANIM.SMASH2, [ANIM.SMASH2]: ANIM.SMASH3, [ANIM.SMASH3]: ANIM.SMASH4, [ANIM.SMASH4]: ANIM.SMASH2,
  // 목검: 1타 → 2타 → 3타(찌르기) → 이어 치는 1타 → 2타 → …
  [ANIM.SLASH1]: ANIM.SLASH2, [ANIM.SLASH2]: ANIM.SLASH3, [ANIM.SLASH3]: ANIM.SLASH4, [ANIM.SLASH4]: ANIM.SLASH2,
  // 단검: 가로 베기 → 되베기 → 내려찍기 → 올려 베기(4타, DAGGER5) → 이어 치는 1타(DAGGER4) → 2타 → …
  [ANIM.DAGGER1]: ANIM.DAGGER2, [ANIM.DAGGER2]: ANIM.DAGGER3, [ANIM.DAGGER3]: ANIM.DAGGER5, [ANIM.DAGGER5]: ANIM.DAGGER4, [ANIM.DAGGER4]: ANIM.DAGGER2,
  // 단도(로그): 4타 뒤 5타(대각선 베기) → 6타 → 7타 → 8타(마무리)에서 끝. 4타 → 5타는 들고 있는 무기를 보고 고른다 (nextSwing)
  [ANIM.ROGUE5]: ANIM.ROGUE6, [ANIM.ROGUE6]: ANIM.ROGUE7, [ANIM.ROGUE7]: ANIM.ROGUE8,
  // 나무 쌍검(쌍검사): 오른손 사선 → 왼손 사선 → 두 칼 X자 → 오른손 사선 …
  [ANIM.TWIN1]: ANIM.TWIN2, [ANIM.TWIN2]: ANIM.TWIN3, [ANIM.TWIN3]: ANIM.TWIN1 };
// 다음 타로 넘어가는 때(초): 휘두른 몽둥이가 관성 끝까지 간 직후, 왼손을 놓기 전
const COMBO_AT = { [ANIM.SMASH]: 0.47, [ANIM.SMASH2]: 0.405, [ANIM.SMASH3]: 0.55, [ANIM.SMASH4]: 0.405, // 3타는 크게 휘둘러 끝까지 넘긴 뒤에 이어진다
  // 목검: 칼이 관성 끝까지 간 순간 (손을 놓기 전)
  [ANIM.SLASH1]: 0.384, [ANIM.SLASH2]: 0.335, [ANIM.SLASH3]: 0.558, [ANIM.SLASH4]: 0.384, // 3타는 찌른 자세로 버틴 뒤에 이어진다
  [ANIM.DAGGER1]: 0.322, [ANIM.DAGGER2]: 0.204, [ANIM.DAGGER3]: 0.285, [ANIM.DAGGER5]: 0.24, [ANIM.DAGGER4]: 0.322,
  [ANIM.ROGUE5]: 0.244, [ANIM.ROGUE6]: 0.26, [ANIM.ROGUE7]: 0.476, // 로그 5~7타: 휘두른 끝 자세 (길이 × 끝 키)
  [ANIM.TWIN1]: 0.307, [ANIM.TWIN2]: 0.307, [ANIM.TWIN3]: 0.45 }; // 나무 쌍검: 목검 1타(0.384초)를 0.8배로 빠르게, 오른손 ↔ 왼손 · X자는 벤 끝 자세에서 // 단검: 휘두른 끝 자세에 닿자마자
// 연속 베기는 마지막 타를 맞힌 직후 (느린 기기에서 한 장면이 길어도 8타가 빠지지 않게 0.07초 둔다)
// 쌍검사 대시·더블 점프 X자 베기가 벤 끝 자세(= 3타 끝 = 1타 시작 자세)에 닿는 때(초, dual-actions.js twinDash·twinSlam): 여기부터 공격키로 곧장 1타
const TWIN_BASIC = new Set([ANIM.TWIN1, ANIM.TWIN2, ANIM.TWIN3]); // 쌍검 기본 공격 (흐름·신속으로 빨라진다)
const TWIN_X_END = { [ANIM.TWIN_DASH]: 0.62 * 0.59 * 0.48 / 0.46, [ANIM.TWIN_SLAM]: 0.74 * 0.85 + 0.02 + (0.59 - 0.46) * 0.6, [ANIM.TWIN_FLURRY]: TWIN_FLURRY.hits[7] + 0.1 };
// 2차 전직 무기(단도·기사 검·대검): 대시 공격·더블 점프 공격으로 벤 직후 공격키를 누르면(누르고 있어도) 곧장 기본 1타로 잇는다.
// 단검 대시는 1타 뒤 저절로 2타를 베므로 그 2타(DAGGER_DASH2)에서 잇는다 · 나무 쌍검은 twinChain
const JOB2_CHAIN = new Set([ANIM.NINJA_DASH, ANIM.NINJA_DIVE, ANIM.STAR_STORM, ANIM.DAGGER_DASH2, ANIM.DAGGER_SLAM, ANIM.SLASH_DASH, ANIM.SLASH_SLAM, ANIM.GREAT_DASH, ANIM.GREAT_SLAM, ANIM.HEAL_DASH, ANIM.HEAL_SLAM]);
const crossFirst = () => ({ crossStaff: ANIM.STAFF_SWING1, woodMace: ANIM.MACE1, woodHarp: ANIM.HARP_STRUM1 })[TOOLS[local.tool]] ?? ANIM.HEAL_POUND1; // 십자가 갈래 무기의 땅 위 1타
function job2Chain() {
  const tool = TOOLS[local.tool];
  if (!JOB2_TOOL[tool] || tool === 'twinSword' || !JOB2_CHAIN.has(local.act) || local.actLeft <= 0 || inAir()) return false;
  const el = actTime(local.act) - local.actLeft;
  const hit = HIT_DELAY[local.act] / 1000 + (DIVES.has(local.act) ? local.diveFrom ?? 0 : 0); // 단검 내려가며 베기는 공중제비에서 이어받은 시각만큼 늦다
  if (!(el >= hit + 0.04)) return false; // 벤 뒤에만
  if (tool === 'shuriken') { local.actLeft = 0; local.act = ANIM.IDLE; starFire(); return true; } // 닌자: 단도로 벤 뒤 곧장 표창 1타
  const first = isDagger(local.tool) ? ANIM.DAGGER1 : tool === GREAT_TOOL ? ANIM.GREAT_SLASH : isCross(tool) ? crossFirst() : ANIM.SLASH1;
  local.act = first;
  local.actLeft = actTime(first);
  return true;
}
function twinChain() {
  const at = TWIN_X_END[local.act];
  if (at == null || local.actLeft <= 0 || actTime(local.act) - local.actLeft < at || inAir()) return false;
  local.act = ANIM.TWIN1; // 남은 칼 거두기를 끊고 3타 → 1타처럼 잇는다
  local.actLeft = actTime(ANIM.TWIN1);
  return true;
}
// 이어 하는 도끼질: 도끼가 나무에 박혀 멈춘 뒤에도 G를 누르고 있으면, 뽑아서 다시 찍는 동작으로 넘어간다
const NEXT_CHOP = { [ANIM.CHOP]: ANIM.CHOP2, [ANIM.CHOP2]: ANIM.CHOP3, [ANIM.CHOP3]: ANIM.CHOP2,
  [ANIM.MINE]: ANIM.MINE2, [ANIM.MINE2]: ANIM.MINE3, [ANIM.MINE3]: ANIM.MINE2 }; // 곡괭이질도 같은 식으로 이어 찍는다
const CHOP_AT = 0.72; // 넘어가는 때 (동작 길이의 비율): 박혀서 떨림이 잦아든 뒤, 손을 놓기 전
// 떠 있는 동안의 동작: 움직여도 끊기지 않는다
// 활: 공격키를 누르고 있는 동안 조준(BOW_AIM), 떼면 쏜다(BOW_SHOT). 하는 동안 방향키로는 걷지 않고 돌아서기만 한다
const BOWS = new Set([ANIM.BOW_AIM, ANIM.BOW_SHOT]);
const MIN_DRAW = 0.4; // 화살을 메기고 시위를 당기기까지 걸리는 시간(초): 짧게 눌렀다 떼도 이만큼 당긴 뒤에 쏜다
const REDRAW_AT = 0.3; // 쏘고 나서 이만큼(초) 지나면 다음 화살을 당길 수 있다
const BOW_BUFFS = new Set([ANIM.SURE_SHOT, ANIM.DOG_CALL]); // 활을 들고 쓰는 버프 (백발백중 · 야성 해방)
const BUFF_REDRAW = 0.78; // 그 버프 동작에서 공격 키를 누르고 있으면 다시 당기기 시작하는 때 (초: 팔을 내리기 시작할 때)
const AIRBORNE = new Set([ANIM.JUMP, ANIM.FLIP, ANIM.NINJA_JUMP2, ANIM.NINJA_FLIP, ANIM.NINJA_DIVE, ANIM.STAR_AIR, ANIM.STAR_AIR2, ANIM.SMASH_AIR, ANIM.SMASH_SLAM, ANIM.SLASH_AIR, ANIM.SLASH_SLAM, ANIM.TWIN_AIR, ANIM.TWIN_SLAM, ANIM.BOW_AIR, ANIM.BOW_SLAM, ANIM.DAGGER_AIR, ANIM.DAGGER_SLAM, ANIM.DAGGER_AIR2, ANIM.GREAT_AIR, ANIM.GREAT_SLAM, ANIM.HEAL_AIR, ANIM.HEAL_SLAM]);
// 공격 동작: 하는 동안에는 방향키로 움직이지 못한다 (떠서 하는 공중 공격·내리찍기도 마찬가지)
const ATTACKS = new Set([ANIM.SMASH, ANIM.SMASH2, ANIM.SMASH3, ANIM.SMASH4, ANIM.SMASH_AIR, ANIM.SMASH_SLAM, ANIM.SMASH_DASH, ANIM.HEAL_AIR, ANIM.HEAL_SLAM, ANIM.HEAL_DASH,
  ANIM.SLASH1, ANIM.SLASH2, ANIM.SLASH3, ANIM.SLASH4, ANIM.SLASH_AIR, ANIM.SLASH_SLAM, ANIM.SLASH_DASH,
  ANIM.BOW_AIR, ANIM.BOW_SLAM, ANIM.BOW_BACK, ANIM.STAFF_CAST, ANIM.STAFF_CHARGE, ANIM.STAFF_FIRE, ANIM.STAFF_BIG, ANIM.STORM_ZAP, // 활 점프·더블 점프·달리기 공격 · 지팡이
  ANIM.DAGGER1, ANIM.DAGGER2, ANIM.DAGGER3, ANIM.DAGGER4, ANIM.DAGGER5, ANIM.DAGGER_AIR, ANIM.DAGGER_SLAM, ANIM.DAGGER_DASH, ANIM.DAGGER_AIR2, ANIM.DAGGER_DASH2, ANIM.STAR_AIR, ANIM.STAR_AIR2, ANIM.NINJA_DIVE, ANIM.ROGUE5, ANIM.ROGUE6, ANIM.ROGUE7, ANIM.ROGUE8, ANIM.ROGUE_GALE, ANIM.STAR1, ANIM.STAR2, ANIM.STAR3, ANIM.NINJA_DASH,
  ANIM.STRIKE_CLUB, ANIM.STRIKE_SWORD, ANIM.STRIKE_DAGGER, ANIM.STRIKE_BOW, ANIM.STRIKE_BOW_SHOT, ANIM.STRIKE_STAFF, ANIM.WHIRL, ANIM.VOLLEY, ANIM.STREAM_SHOT, ANIM.BUCKSHOT, ANIM.CROSS_SHOT, ANIM.CROSS_SHOT2, ANIM.FIREBALL, ANIM.FLAMEBALL, ANIM.FIRE_NOVA, ANIM.ICE_ARROW, ANIM.CHAIN_LIGHTNING, ANIM.DISCHARGE, ANIM.ROGUE_HASTE, ANIM.NINJA_STEALTH, ANIM.GALE, ANIM.STRIKE_KNIGHT, ANIM.WHIRL_KNIGHT, ANIM.GUARD_KNIGHT, ANIM.KNIGHT_STANCE, ANIM.HEAL_CAST, ANIM.BLESS_CAST, ANIM.PROTECT_CAST, ANIM.HEAL_ALL_CAST, ANIM.BRAVE_SONG, ANIM.SWIFT_SONG, ANIM.MACE_SLAM, ANIM.MACE_RUSH, ANIM.CHARGE, ANIM.CHARGE_SHOT, ANIM.CHARGE_SHOT2, ANIM.SURE_SHOT, ANIM.DOG_CALL, ANIM.MULTI_AIM, ANIM.MULTI_SHOT, ANIM.BOOM_AIM, ANIM.BOOM_SHOT, ANIM.QUICK_LOAD, ANIM.CROSS_LUCKY, ANIM.CROSS_LUCKY2, // 차지샷 · 백발백중 · 강타 스킬 · 회전베기 · 연사 · 파이어볼 · 질풍베기 · 기사 강베기·회전베기
  ANIM.TWIN1, ANIM.TWIN2, ANIM.TWIN3, ANIM.TWIN_STRIKE, ANIM.TWIN_WHIRL, ANIM.TWIN_AIR, ANIM.TWIN_SLAM, ANIM.TWIN_DASH, ANIM.TWIN_GALE, ANIM.TWIN_FLURRY, ANIM.TWIN_SWIFT, ANIM.TAUNT, ANIM.SET_TRAP,
  ANIM.FLARE, ANIM.ICE_NEEDLE, ANIM.TESLA_BALL]); // Lv 40 마법사 // 쌍검사 · 기사 도발 · 사냥꾼 덫 설치
// 강타: 휘두르는 동안 보는 쪽으로 힘차게 나아간다 ([시작, 끝](초), 가장 빠를 때 m/초. 서버 이동 검사 0.1초에 1.3m 안쪽)
// 몽둥이 0.6m쯤 · 목검 0.65m쯤(숙이며 크게 베어 내린다) · 단검 0.5m쯤(뛰어오르며)
const STRIKE_STEP = { [ANIM.STRIKE_CLUB]: [[0.42, 0.62], 4.5], [ANIM.STRIKE_SWORD]: [[0.42, 0.6], 5], [ANIM.STRIKE_KNIGHT]: [[KNIGHT_BASH.dur + 0.42, KNIGHT_BASH.dur + 0.6], 5], [ANIM.TWIN_STRIKE]: [[0.42, 0.58], 5], [ANIM.STRIKE_DAGGER]: [[0.2 + DAGGER_CHARGE.sec, 0.38 + DAGGER_CHARGE.sec], 4] }; // 단검은 웅크려 기를 모으는 동안은 제자리, 일어서며 베어 올릴 때 뛰어나간다
const DASH_SPEED = RUN_SPEED * 1.55; // 대시 공격으로 뛰어드는 빠르기 (내리친 뒤에는 멈춘다)
const DODGE = { speed: RUN_SPEED * 1.05, time: 0.4, cool: 0.3 }; // Space 회피 구르기: 방향키 쪽(없으면 정면)으로 구르며 나아가는 빠르기·시간 (speed는 서버 허용 거리 1.6배 안으로)
// 목검 3타(찌르기): 칼을 내지르는 동안(초) 앞으로 미끄러져 나간다. 가장 빠를 때 THRUST_SPEED, 모두 1m쯤 (팔을 쭉 펴고 크게 내디딘다)
const THRUST_STEP = [0.17, 0.33];
const THRUST_SPEED = 9.8; // 0.1초에 1m 안쪽이라 서버 이동 검사(0.1초에 1.3m)도 통과한다
// 더블 점프 내리찍기: 내려오며 찍는 동안(초) 보는 쪽으로 살짝 나아간다. 가장 빠를 때 SLAM_SPEED, 모두 0.55m쯤
// (제자리에 곧장 떨어지면 몸을 실어 찍는 느낌이 나지 않는다)
const SLAM_STEP = [0.42, 0.72];
// 점프·더블 점프 공격 중 방향키를 누르고 있을 때 앞으로 나아가는 빠르기 (걷기·달리기 빠르기의 배수)
const AIR_ATTACK_BOOST = 1.3;
const SWING_TURN = 8; // 이어 치는 중 방향키로 돌아서는 빠르기(라디안/초)
const GUARD_TURN = 4; // 방패를 든 채 방향키로 돌아서는 빠르기(라디안/초): 반 바퀴에 약 0.8초, 무거운 방패답게 천천히
const FLAMEBALL_AIM_TURN = 2.2; // 플레임볼: 구체를 모으는 2초 남짓 동안 방향키로 돌아서는 빠르기 (활보다 조금 빠르게)
const BOW_AIM_TURN = 1.4; // 활을 당기는 동안·지팡이로 기를 모으는 동안 방향키로 돌아서는 빠르기(라디안/초): 느려서 조금씩 맞출 수 있다
const JUMP_ATTACK_BOOST = 0.8; // 점프 공격만 따로: 너무 멀리 날아가지 않게 걷기·달리기보다 조금 느리게
const SLAM_SPEED = 2.9;
// 단검 더블 점프 공격: 누르면 DIVE.raise 초 동안 공중에서 치켜든 뒤, DIVE.time 초 동안 보는 쪽 앞 아래로 이 빠르기로 내려간다 (모두 2m쯤, 서버 이동 검사 0.1초에 1.3m 안쪽)
const DIVE_SPEED = 10.5;
const AIR_COMBO_AT = 0.24; // 단검 점프 공격 1타를 누른 뒤 벤 끝 자세에 닿는 때(초): 여기서 2타로 넘어간다
const DASH_COMBO_AT = 0.5 / DASH_RATE; // 단검 대시 공격 1타가 벤 끝 자세에 닿는 때(초): 여기서 2타로 넘어간다
// 더블 점프 뒤 공격 시작: 공중제비가 흐른 시간(el)에서 이어받는다
const DIVES = new Set([ANIM.DAGGER_SLAM, ANIM.NINJA_DIVE]); // 앞 아래로 내려가며 베기: 단검 더블 점프 공격 · 닌자 트리플 점프 공격
function startSlam(anim, el) {
  local.act = anim;
  local.actLeft = actTime(anim) - el;
  local.diveFrom = el; // 단검: 여기서부터 DIVE.raise 동안 치켜들고, 이어서 DIVE.time 동안 앞 아래로 내려간다
}
// 땅에서 휘두르는 타(몽둥이 1~4타, 목검 1·2·4타): 타격 직전부터 직후까지(0.25초) 보는 쪽으로 SWING_STEP(m)만큼 살짝 나아간다
const STEP_SWINGS = new Set([ANIM.SMASH, ANIM.SMASH2, ANIM.SMASH3, ANIM.SMASH4, ANIM.SLASH1, ANIM.SLASH2, ANIM.SLASH4, ANIM.TWIN1, ANIM.TWIN2, ANIM.TWIN3]);
const SWING_STEP = 0.3;
const STAFF_FINISH = 2; // 십장 3타 세기: 세 타 1.58초에 1 + 1 + 2 배 = 0.37초마다 1배인 나무 십자가의 0.94배
// 체력·마나 (내 화면에서만 셈)
// 마나: 대시 공격·더블 점프 내리찍기에 쓰고 천천히 찬다
const STAT = { max: 100, hit: 10 }; // 회복·치명타 같은 나머지는 레벨에 따른 능력치(ab)
const BASE_AB = abilitiesOf(statsOf(1)); // 다른 학생이 친 것은 기본값으로 보여 준다
let ab = BASE_AB; // 내 능력치 (레벨이 오르면 다시 계산: showXp)
const stats = { hp: STAT.max, mp: STAT.max };
const myShield = createShield(); // 내 보호막: 어디서든 myShield.give(준 것 이름, 양, 초)
const ghost = { hp: { v: STAT.max, hold: 0 }, mp: { v: STAT.max, hold: 0 } };
// 모자라서 못 썼을 때 그 줄을 떨어 보인다
function statShort(k) {
  const row = ui[k];
  row.classList.remove('short');
  void row.offsetWidth; // 연달아 눌러도 다시 떨리게
  row.classList.add('short');
}
// 텔레포트 (마법사 2차 전직, Space): 방향키 쪽(없으면 보는 쪽)으로 TELEPORT.dist m 를 순간이동. 마나가 들고, 벽·나무·바위 앞에서 멈춘다
// 땅에서 하는 공격은 끊고 바로 간다. 닿은 자리의 발밑에 직업마다 다른 이펙트가 퍼지고 (teleportFx), 서버에 알려 다른 화면에서도 미끄러지지 않고 사라졌다 나타난다
function teleport() {
  if (local.hurt > 0 || inAir()) return;
  const now = performance.now();
  if (now - (local.tpAt ?? -1e9) < TELEPORT.cool * 1000) return;
  if (!useMana(TELEPORT.mp)) return;
  local.tpAt = now;
  if (local.fishing) stopFishing();
  local.diveQueued = false;
  local.charged = false;
  if (ATTACKS.has(local.act)) { local.act = ANIM.IDLE; local.actLeft = 0; } // 휘두르던 공격은 끊긴다 (맞히지 않는다)
  const inp = input.read();
  const rot = inp.mag > 0
    ? Math.atan2(inp.x * Math.cos(moveYaw()) + inp.z * Math.sin(moveYaw()), -inp.x * Math.sin(moveYaw()) + inp.z * Math.cos(moveYaw()))
    : me.targetRot;
  const extra = blockers(true, true);
  let x = me.x, z = me.z;
  for (let d = 0; d < TELEPORT.dist - 1e-6; d += 0.2) { // 조금씩 나아가며 막히면 거기서 멈춘다 (벽을 뚫지 않게)
    const [nx, nz] = resolveMove(x, z, x + Math.sin(rot) * 0.2, z + Math.cos(rot) * 0.2, extra);
    if (Math.hypot(nx - x, nz - z) < 0.02) break;
    x = nx; z = nz;
  }
  me.setPose(x, z, rot);
  room?.send('tp', [toCm(x), toCm(z)]);
  local.sendTimer = SEND_INTERVAL; // 새 자리를 다음 장면에 곧바로 알린다
  teleportFx(me, myJ2);
}
// j2: 텔레포트한 학생의 2차 직업 → 빙결술사는 얼음, 화염술사는 불길, 전격술사는 땅 번개. 그 밖에는 속성 색 빛가루 (속성이 없으면 보랏빛)
// 닿은 캐릭터(char)의 발밑에서 발 둘레로 고리처럼 낮게 퍼진다. 빛가루는 캐릭터를 따라다닌다 (곧바로 걸어가도 자리에 남지 않게)
// 떠난 자리와 지나간 길에는 아무것도 그리지 않는다
function teleportFx(char, j2) {
  const el = JOB2[j2]?.el;
  const kind = el && el !== 'neutral' ? `warp_${el}` : 'warp'; // warp_속성 은 fx.js 가 모든 속성에 만들어 둔다
  const gy = char.groundY ?? 0;
  const follow = (out) => out.set(char.x, char.groundY ?? gy, char.z);
  if (el === 'ice' || el === 'fire') { // warp-fx.js
    const at = () => ({ x: char.x, y: char.groundY ?? gy, z: char.z });
    arrows.addBurst((el === 'ice' ? makeIceWarp : makeFireWarp)(at, LOW ? 1 : 0));
    if (el === 'ice') FX.burst(kind, 10, char.x, gy + 0.03, char.z, { floor: gy, ring: true, power: 0.9, follow }); // 발 둘레의 눈꽃
    else arrows.addBurst(makeEmbers(new THREE.Vector3(char.x, gy + 0.2 - curveDrop(char.x, char.z), char.z), 0, 0, 12)); // 떠오르는 불티
    return;
  }
  if (el !== 'electric') FX.burst(kind, 20, char.x, gy + 0.03, char.z, { floor: gy, ring: true, power: 1, follow }); // 둥근 빛무리 (fx.js halo): 발 둘레로 1m 안팎까지 퍼진다 · 전격술사는 빼고 땅 번개만 (빛무리가 겹치면 뿌옇다)
  if (el === 'electric') { // 전격술사: 도착한 발밑에서 전기가 사방으로 터져 나간다 (zapStep 이 그린다)
    const now = performance.now(), id = ++teleArcSeq;
    const gy = char.groundY ?? 0;
    for (let i = 0; i < 6; i++) teleArcs.push({ char, key: `tp${id}_${i}`, leg: i % 2 ? 1 : -1, a: (i / 6) * Math.PI * 2 + Math.random() * 0.4, t0: now, until: now + 370, next: 0, pts: null });
  }
}
// 전격술사 텔레포트 땅 번개: { char, key, leg 어느 다리에서, a 뻗는 쪽, t0 시작, until 끝, next 다음에 모양을 바꿀 때, pts }
//  도착한 곳(캐릭터 발밑)에서 a 쪽으로 빠르게 뻗어 나간다
const teleArcs = [];
let teleArcSeq = 0;
const teleArcPts = (e, now) => boltWarpPts({ x: e.char.x, y: e.char.groundY ?? 0, z: e.char.z, rot: e.char.root?.rotation.y ?? 0 }, e.leg, e.a, Math.min(1, Math.max(0, (now - e.t0) / (e.until - e.t0)))); // warp-fx.js
function useMana(n) {
  if (stats.mp < n) { statShort('mp'); toast('마나(MP)가 모자라요. 조금 기다리면 다시 차요'); return false; }
  stats.mp -= n;
  mpSpent += n;
  return true;
}
// 경험치 줄: 오르면 머리 위에 +XP, 레벨이 오르면 알려 준다 (prev 가 없으면 처음 들어온 것)
let myXp = 0;
let abyssCast = null; // 지하 던전: 방금 쓴 스킬 { id, until } (스킬 강화 카드의 피해 배수를 그 스킬을 쓴 뒤 잠깐 동안 준다)
let abyssBreath = false; // 지하 던전 유물 '두 번째 숨'을 이번 판에 썼나
let abyssSave = null; // 지하 던전에 있는 동안: 들어가기 전의 내 셈 값 (abyssHeroSet). 있으면 스킬 칸·빠른 칸·내구도·화살을 서버에 알리지 않는다
let myJob = ''; // 직업 (서버가 정함, 비어 있으면 모험가)
// 2차 전직 (서버 Player.j2 · jq · js · jn, server/job2.js): 2차 직업 · 진행 중인 갈래 · 단계 · 지금 단계에 쌓은 양
let myJ2 = '';
let myJq = '';
let myJs = 0;
let myJn = 0;
let myJv = '';
let myQd = []; // 끝낸 Lv 40 스킬 퀘스트 id 들 (서버 Player.qd) // 종류마다 잡은 수 (사냥꾼 1단계, shared/world.js varietyGot)
let job2QuitAsk = false; // 퀘스트 창에서 '포기하기'를 한 번 눌러 되묻는 중
let taught = []; // 테스트 서버 전직 명령으로 한꺼번에 배우는 스킬 id (곧 올 sk 소식을 퀘스트로 배운 것과 구별)
let mySkills = []; // 배운 스킬 id (서버 Player.sk: 스킬 퀘스트를 깨면 생기고, 모험가 스킬은 전직하면 사라짐)
let myQuestHits = 0; // 강타 스킬 퀘스트: 몽둥이로 몬스터를 맞힌 수, 배운 뒤에는 단계 (Player.qk)
let myActiveKills = 0; // Lv 20 직업 액티브 스킬 퀘스트: 1단계에 쓰러뜨린 수 (Player.aq, 다 차면 2단계 필드보스)
let myTq = []; // 훈련소에서 받은 직업·스킬 퀘스트 id 들 (서버 Player.tq: 받아야 쌓인다)
let myPassiveKills = 0; // 직업 패시브 스킬 퀘스트: 지금 퀘스트에 쌓은 양 (Player.pk · 받은 피해·치명타 횟수·준 피해·달린 거리·연달아 잡은 수·치명타 피해·쓴 마나·피한 횟수)
// 지금 할 차례인 패시브 스킬 id (Lv 15 → Lv 25 차례, 다 배웠거나 모험가면 null)
const myPassive = () => passiveId(myJob, mySkills);
let mpSpent = 0; // 사냥터에서 쓴 마나: 모아 두었다가 1초마다 서버에 알린다 (마법사 패시브 퀘스트 '마나의 샘'을 할 때만)
let mpSendT = 0;
// Lv 20 액티브 스킬 퀘스트 지금 단계 할 일 한 줄: "Lv 16~22 몬스터 30마리 쓰러뜨리기 12 / 30"
const activeTask = () => { const st = ACTIVE_QUEST.steps[activeStep(myActiveKills) - 1]; return `${st.what}${st.n > 1 ? ` ${Math.min(myActiveKills, st.n)} / ${st.n}` : ''}`; };
// 숲·늪에서 세는 퀘스트의 지금 단계 (서버 server/job2.js job2Step 과 같게): 2차 전직 · 전직한 뒤에는 훈련소에서 받은 Lv 35 스킬 퀘스트
// 전직한 뒤에는 훈련소에서 받은 Lv 35 스킬 퀘스트, 그것도 마치면 Lv 40 스킬 퀘스트 (5단계)
function lv40Now() { const id = myJ2 ? lv40Open(myJ2, levelOf(myXp).lv, mySkills, myQd) : null; return id && myTq.includes(id) ? id : null; } // 지금 하는 Lv 40 스킬 퀘스트 id (없으면 null)
function countStep() { const id = job2Active(myJ2); return (myJ2 ? (!mySkills.includes(id) && myTq.includes(id) ? JOB2_QUESTS[id] : LV40_QUESTS[lv40Now()]) : JOB2[myJq])?.steps?.[(myJs || 1) - 1]; }
// Lv 40 스킬 퀘스트: 처치를 알릴 때 이 화면이 본 것을 함께 보낸다 (그런 단계를 하는 중일 때만 · server/job2.js job2Kill)
//   q: [둘레 몬스터 수, 걸려 있던 상태 이상 비트(AIL_BIT), 그 단계의 버프가 켜져 있나, 백어택으로 끝냈나]
// 얼음과 덫은 쓰러지는 순간 풀려 몬스터에게 물어볼 수 없으니 걸린 때를 따로 적어 둔다 (ailUntil) · 백어택은 조금 전에 찌른 것까지 쳐 준다 (출혈이 마지막 한 대를 가져가도)
const ailUntil = new WeakMap(); // 몬스터 → { freeze: 끝나는 때(ms), bind: … }
const noteAil = (mon, key, sec) => { if (!(sec > 0)) return; const a = ailUntil.get(mon) ?? {}; a[key] = Math.max(a[key] ?? 0, performance.now() + sec * 1000); ailUntil.set(mon, a); };
const backAt = new WeakMap(); // 몬스터 → 내가 마지막으로 백어택을 맞힌 때 (ms)
const BACK_KEEP = 3000;
function killSeen(mon) {
  const st = countStep(), by = st?.by;
  if (by !== 'crowd' && by !== 'ailing' && by !== 'buffed' && by !== 'back') return {};
  const now = performance.now(), a = ailUntil.get(mon) ?? {};
  const crowd = by === 'crowd' ? 1 + hereMonsters().filter((m) => m !== mon && m.id && LV40_KINDS.includes(m.kind) && m.hp > 0 && Math.hypot(m.root.position.x - me.x, m.root.position.z - me.z) <= st.r).length : 0;
  const ail = ((a.freeze ?? 0) > now ? AIL_BIT.freeze : 0) | (isShocked(mon) ? AIL_BIT.shock : 0) | ((bleeds.get(mon)?.until ?? 0) > now ? AIL_BIT.bleed : 0) | ((a.bind ?? 0) > now ? AIL_BIT.bind : 0);
  const buff = by === 'buffed' && st.buff === 'haste' && hasteOn(me);
  return { q: [Math.min(99, crowd), ail, buff ? 1 : 0, now - (backAt.get(mon) ?? -Infinity) <= BACK_KEEP ? 1 : 0] };
}
let showCool = Infinity; // 5단계 '써 보기': 말을 건 뒤 그 스킬의 다시 쓰기 시간이 새로 돌기 시작하면 쓴 것
// 패시브 퀘스트 할 일 한 줄: "Lv 14~18 몬스터에게 준 피해 1234 / 9000"
const passiveTask = (q, n) => `${q.mon ? `Lv ${q.mon[0]}~${q.mon[1]} ` : ''}${q.what} ${Math.min(n, q.n).toLocaleString()}${q.unit ?? ''} / ${q.n.toLocaleString()}${q.unit ?? ''}`;
// 내 능력치를 다시 계산 (레벨·직업·배운 패시브가 바뀌면)
let myArmors = []; // 가진 방어구 id (서버 Player.ao, shared/armor.js)
let myWorn = []; // 입은 방어구 id (서버 Player.aw: 머리·몸·신발에 하나씩)
let myTitle = ''; // 단 칭호 id (서버 Player.ti, shared/title.js)
let myTitleTimes = ''; // 받은 기간제 칭호 'id:끝나는초,…' (서버 Player.tt)
let myMg = {}; // 마법탑에서 부여한 무기 속성·방어구 내성 { id: { el, n } | { el, pct } } (서버 Player.mg, shared/magic.js)
let myEn = {}; // 제련소에서 강화한 무기·방어구 { id: 수치 } (서버 Player.en, shared/forge.js)
// 음유시인 (server/healer.js): 듣고 있는 노래가 끝나는 때(ms), 0 이면 없음. tune 신나는 가락(특성) · song 용기의 노래(SKILLS.braveSong) · swift 신속의 노래(SKILLS.swiftSong)
const heard = { tune: 0, song: 0, swift: 0 };
const heardAtk = { tune: 0, song: 0, swift: 0 }; // 그 노래를 부른 음유시인의 하프 공격력 (오르는 양은 여기에 비례)
const SONG_OF = { tune: JOB2.bard.aura, song: SKILLS.braveSong.song, swift: SKILLS.swiftSong.song };
const songOf = (kind, k) => (heard[kind] && SONG_OF[kind][k] ? songAdd(heardAtk[kind], SONG_OF[kind], k) : 0);
const songSum = (k) => songOf('tune', k) + songOf('song', k) + songOf('swift', k);
// 노래로 오르는 양을 글로: "공격력 +11.5 · 속성 공격력 +9.6"
const songText = (atk, song) => Object.entries({ atk: '공격력', elemAtk: '속성 공격력', aspd: '공격 속도', move: '이동 속도' }).filter(([k]) => song[k])
  .map(([k, name]) => `${name} +${k === 'atk' || k === 'elemAtk' ? songAdd(atk, song, k) : `${Math.round(songAdd(atk, song, k) * 100)}%`}`).join(' · ');
// 노래로 오르는 이동 속도 배수 · 공격 속도(Character.tempo: 땅에서 하는 기본 공격): 가락과 신속의 노래는 더한다. 대결장·경주장에서는 공격 속도가 오르지 않는다 (이동은 걷는 곳에서 뺀다)
const songMove = () => 1 + songSum('move');
const songTempo = () => (onArena || onRace ? 1 : (1 + songSum('aspd')) * (onAbyss ? ab.aspd ?? 1 : 1)); // 지하 던전: 공격 속도 카드도 같은 자리에 곱한다
function withSong() { // calcAb 의 끝: 더하는 공격력(atkAdd)·속성 공격력(elemAdd, 둘 다 축복처럼 atkOf 가 더한다) · 이동 속도 (공격 속도는 rogueStep 이 장면마다)
  if (heard.tune || heard.song || heard.swift) ab = { ...ab, atkAdd: songSum('atk'), move: ab.move * songMove(), elemAdd: songSum('elemAtk') };
}
function hear(kind, sec, atk = 0) { // sec 0: 그친다 · atk 부른 음유시인의 하프 공격력
  const on = sec > 0, was = heard[kind] > 0, same = atk === heardAtk[kind];
  heard[kind] = on ? performance.now() + sec * 1000 : 0;
  heardAtk[kind] = atk;
  if (on !== was || !same) { calcAb(); renderInfo(); }
  return on && !was;
}
let myBless = null; // 받고 있는 축복 { until, hp, atk, def } (힐러 SKILLS.bless, 서버가 정한 양). atk 는 atkOf 가 더한다
let myWard = null; // 받고 있는 보호의 체력·방어력 { until, hp, def } (사제 SKILLS.protect). 보호막은 myShield 가 따로 센다: 다 깎여도 이것은 남는다
// Lv 40 힐러 (docs/Lv40_스킬_설계.md 13~15장)
let myWish = null; // 받고 있는 축원 { until, stat, crit, resist } (사제 SKILLS.wish, 서버가 정한 양)
let myRegen = null; // 듣고 있는 치유의 노래 { until, n } (음유시인 SKILLS.healSong, 서버가 1초마다 n 씩 채워 준다)
let myHoly = 0; // 성령 축복 (성전사 SKILLS.holyBless)으로 스탯 넷에 더해진 수 (me.holyUntil 까지)
let holyHeld = true; // 성령 축복을 받은 채 메이스를 들고 있는지: 다른 무기를 든 동안은 스탯이 쉰다 (시간은 흐른다)
const statAdd = () => (myWish?.stat ?? 0) + (holyHeld ? myHoly : 0); // 버프로 스탯 넷에 더해진 수 (지하 던전 캐릭터에게도 같게)
const calcAb = () => { const lv = levelOf(myXp).lv; ab = (abyssSave && abyss.ab(statAdd())) || abilitiesOf(addStats(statsOf(lv, myJob), statAdd()), lv, myJob, mySkills, myJ2, withTitle(armorBonus(myWorn, myEn, magicResist(myMg)), myTitle)); for (const b of [myBless, myWard]) if (b) ab = { ...ab, hpMax: ab.hpMax + b.hp, def: Math.round((ab.def + b.def) * 10) / 10 }; ab = withWish(ab, myWish); withSong(); }; // 단 칭호 효과도 방어구처럼 더한다 // 2차 직업 몫 (화염술사 불 속성 공격력) · 입은 방어구
// 좌측 상단: 고리 안 레벨 + 쪽지 "어쌔신 홍길동" (2차 전직을 했으면 2차 직업 이름)
function renderWho() {
  const w = $id('who');
  $id('lv').textContent = levelOf(myXp).lv; // 고리 안
  w.querySelector('.job').textContent = JOB2[myJ2]?.name ?? (JOBS[myJob] ?? JOBS['']).name;
  w.querySelector('.nm').textContent = room?.state.players.get(room.sessionId)?.name ?? '';
}
function showXp(total, prev) {
  const { lv, xp, need } = levelOf(total);
  myXp = total;
  calcAb();
  if (prev === undefined) { stats.hp = ab.hpMax; stats.mp = ab.mpMax; } // 처음 들어올 때는 내 최대치로 꽉 차서 (100에서 시작해 천천히 차오르던 것)
  renderInfo();
  renderSkills();
  ui.xp.style.setProperty('--xp', xp / need); // 고리를 이만큼 칠한다 (style.css #stats .ring)
  ui.xp.querySelector('em').textContent = `${Math.floor((xp / need) * 100)}%`;
  ui.xp.title = `경험치 ${xp} / ${need}`;
  renderWho();
  if (prev === undefined || total === prev || !me) return;
  if (total < prev) { FX.damage(`-${prev - total} XP`, me.x, me.groundY + 2.2, me.z, '#9aa3ad'); return; } // 쓰러져서 잃음
  FX.damage(`+${total - prev} XP`, me.x, me.groundY + 2.2, me.z, '#ffd45e');
  const was = levelOf(prev).lv;
  if (lv > was) {
    const opened = openedQuests(was, lv);
    toast(`레벨 업! 이제 Lv ${lv}`);
    ui.xp.classList.remove('up'); void ui.xp.offsetWidth; ui.xp.classList.add('up'); // 고리가 톡 튄다
    const learned = [...job2Actives(myJ2), ...job2Passives(myJ2)].filter((k) => !SKILL_QUESTS[k] && SKILLS[k].lv > was && SKILLS[k].lv <= lv); // 레벨로 저절로 배운 2차 스킬
    if (learned.length) { slotJob2(learned.filter((k) => SKILLS[k].type === 'active')); showCombatBtns(); renderSkills(); toast(`새 스킬 ${eul(learned.map((k) => SKILLS[k].name).join(' · '))} 배웠어요! 스킬 창(K)에서 봐요`); }
    qpLv = lv; qpAt = performance.now();
    for (const n of opened) questPopup(buildLevel(villageBuild, 'training') >= 1 ? `${n} · 훈련소에서 받아요` : n);
    FX.burst('star', 14, me.x, me.groundY + 1.6, me.z, { floor: me.groundY, spread: Math.PI, power: 1 });
  }
}
// 레벨이 was → lv 로 오르며 새로 열린 직업·스킬 퀘스트 이름들 (한 번에 여러 레벨을 올라도 지나친 것을 모두)
function openedQuests(was, lv) {
  const crossed = (at) => was < at && at <= lv;
  const out = [];
  if (!myJob && crossed(JOB_LEVEL)) out.push('전직 퀘스트');
  if (!mySkills.includes('strike') && crossed(SKILLS.strike.lv)) out.push(`${SKILLS.strike.name} 스킬 퀘스트`);
  const aid = jobActive(myJob);
  if (aid && !mySkills.includes(aid) && crossed(SKILLS[aid].lv)) out.push(`${SKILLS[aid].name} 스킬 퀘스트`);
  const pid = myJob && myPassive(); // 패시브는 차례대로 하나씩 열린다
  if (pid && crossed(SKILLS[pid].lv)) out.push(`${SKILLS[pid].name} 패시브 스킬 퀘스트`);
  if (crossed(JOB2_LEVEL) && job2Open(myJob, lv, myJ2)) out.push('2차 전직 퀘스트');
  const bid = job2Active(myJ2);
  if (bid && !mySkills.includes(bid) && crossed(SKILLS[bid].lv)) out.push(`${SKILLS[bid].name} 스킬 퀘스트`);
  const fid = lv40Open(myJ2, lv, mySkills, myQd); // Lv 40 스킬 퀘스트 (Lv 35 스킬을 배운 뒤에만 열린다)
  if (fid && crossed(SKILLS[fid].lv)) out.push(`${SKILLS[fid].name} 스킬 퀘스트`);
  return out;
}
// 스킬 퀘스트를 마친 뒤 이야기 끝맺음: 배웠다는 알림을 읽고 나면 이어서 보여 준다
const taleEnd = (id) => { const t = SKILL_TALES[id] ?? JOB2_TALES[id]; if (t) setTimeout(() => toast(t.done, 5000), 2600); };
// 레벨이 아니라 스킬을 배우거나 직업이 바뀌어 새로 열린 퀘스트: 훈련소에 가서 받아야 하니 알린다 (was: 바뀌기 전 { job, sk })
function tellTrain(was) {
  if (buildLevel(villageBuild, 'training') < 1) return; // 훈련소가 없으면 저절로 받아진다
  const c = { lv: levelOf(myXp).lv, job: myJob, j2: myJ2, sk: mySkills, qd: myQd }, old = trainQuests({ ...c, ...was });
  for (const id of trainQuests(c)) if (!old.includes(id) && !myTq.includes(id)) questPopup(`${questName(id)} · 훈련소에서 받아요`);
}
// 새 퀘스트 알림: 화면을 막지 않고 위쪽에 잠깐(QP_SHOW) 떴다 사라진다. 누르면 J 퀘스트 창을 연다
// 한 번에 열린 것(레벨 업으로 스킬 퀘스트와 메인 퀘스트 새 장이 함께 열림 등)은 모아서 하나로
const QP_SHOW = 9000; // 알림 글(toast)보다 오래: 놓치기 쉬워서
const questPop = document.createElement('button');
questPop.type = 'button';
questPop.id = 'quest-pop';
questPop.className = 'card hidden';
questPop.title = '눌러서 퀘스트 창 열기';
document.body.appendChild(questPop);
let qpNames = [], qpTimer = 0;
let qpLv = 0, qpAt = -1e9; // 방금(1초 안에) 오른 레벨: 그때 열린 것이면 'Lv N 달성!' (전직해서 메인 퀘스트 장이 열린 때는 빼고)
function closeQuestPop() {
  clearTimeout(qpTimer);
  qpNames = [];
  questPop.classList.add('hidden');
}
function questPopup(name) {
  if (!qpNames.includes(name)) qpNames.push(name); // 떠 있는 동안 또 열리면 아래에 덧붙인다
  questPop.innerHTML = `<b>${performance.now() - qpAt < 1000 ? `Lv ${qpLv} 달성! ` : ''}새 퀘스트</b>${qpNames.slice(0, qpNames.length > 3 ? 2 : 3).map((n) => `<span>${escHtml(n)}</span>`).join('')}${qpNames.length > 3 ? `<span>외 ${qpNames.length - 2}개</span>` : ''}`;
  questPop.classList.remove('hidden');
  clearTimeout(qpTimer);
  qpTimer = setTimeout(closeQuestPop, QP_SHOW);
}
questPop.onclick = () => { const kind = qpNames.some((n) => !n.startsWith('메인 퀘스트')) ? 'sub' : 'main'; closeQuestPop(); openQuests(kind); };
function updateStats(dt) {
  if (myBless && performance.now() >= myBless.until) endBless();
  if (myWard && performance.now() >= myWard.until) endWard();
  if (myWish && performance.now() >= myWish.until) endWish();
  if (myRegen && performance.now() >= myRegen.until) myRegen = null;
  if (myHoly && !holyOn(me)) endHoly();
  if (myHoly && (TOOLS[local.tool] === JOB2.exorcist.tool) !== holyHeld) { holyHeld = !holyHeld; calcAb(); stats.hp = Math.min(stats.hp, ab.hpMax); stats.mp = Math.min(stats.mp, ab.mpMax); renderInfo(); } // 메이스를 내려놓거나 다시 들 때
  if ((onArena || onRace) && (myWish || myHoly)) { endWish(); endHoly(); } // 대결장·경주장에는 들고 가지 않는다
  for (const k in heard) if (heard[k] && performance.now() >= heard[k]) hear(k, 0);
  if ((mpSendT -= dt) <= 0) { // 마나의 샘 퀘스트: 쓴 마나를 1초마다 모아 알린다 (서버가 들판·던전에 있을 때만 센다)
    mpSendT = 1;
    if (mpSpent >= 1 && (SKILL_QUESTS[myPassive()]?.by === 'mp' || countStep()?.by === 'mp')) room?.send('mpUse', Math.floor(mpSpent)); // Lv 40 사제 퀘스트 '쓴 마나'도
    { // Lv 40 스킬 퀘스트 5단계: 고양이에게 말을 건 뒤 그 스킬을 썼나 (다시 쓰기 시간이 새로 돌기 시작함)
      const id = countStep()?.by === 'show' && myJn >= 1 ? lv40Now() : null, cool = id ? skillCool[id] ?? 0 : Infinity;
      if (id && cool > showCool + 0.5) room?.send('job2Show', id);
      showCool = cool;
    }
    mpSpent %= 1;
  }
  if (!isDown()) stats.hp = Math.min(ab.hpMax, stats.hp + ab.hpRegen * dt * (onMount && me && byFire(me.x, me.z) ? FIRE_WARM.heal : 1)); // 쓰러져 있는 동안은 0 그대로 · 설산 모닥불 곁에서는 2배
  const zapping = local.act === ANIM.STORM_ZAP && local.actLeft > 0; // 전격을 내뿜는 동안도 차지 않는다 (차오르는 양이 드는 양을 메워 줄지 않던 것)
  const spinning = (local.act === ANIM.GREAT_WHIRL || local.act === ANIM.ICE_STORM) && local.actLeft > 0; // 대회전·아이스스톰 동안도
  if (!guarding() && !zapping && !spinning) stats.mp = Math.min(ab.mpMax, stats.mp + ab.mpRegen * dt); // 기사 방패 들기 동안은 마나가 차지 않는다
  for (const k of ['hp', 'mp']) {
    // 잔상: 줄어든 자리에 잠깐(0.4초) 머물렀다가 빠르게 따라 내려온다 (차오를 때는 바로 같이)
    const dh = k === 'hp' && onArena ? duel.myHp() : null; // 대결장 안에서만 대결 체력을 보인다 (나와도 대결 방에는 남아 있다)
    const v = dh ?? stats[k];
    const g = ghost[k];
    if (v >= g.v) { g.v = v; g.hold = 0.4; }
    else if ((g.hold -= dt) < 0) g.v = Math.max(v, g.v - 90 * dt);
    const row = ui[k];
    const fill = row.querySelector('i');
    const max = dh != null ? DUEL_HP : k === 'hp' ? ab.hpMax : ab.mpMax;
    const sh = k === 'hp' && dh == null ? myShield.left() : 0; // 보호막: 체력 끝에 하늘빛으로 이어 붙인다. 최대 체력을 넘으면 막대 전체가 그만큼을 담는다 (대결장에서는 안 씀)
    if (k === 'hp' && me) me.shieldUntil = sh > 0 ? performance.now() + 500 : 0; // 내 몸을 감싼 막은 보호막이 남아 있는 동안만 (다 깎이면 바로 꺼진다)
    if (k === 'hp' && local.shielded !== sh > 0) {
      local.shielded = sh > 0;
      if (!local.shielded) room?.send('shieldOff'); // 친구 화면의 막도 끈다
    }
    const full = Math.max(max, v + sh);
    const w = `${(v / full) * 100}%`;
    if (fill.style.width !== w) fill.style.width = w;
    const gw = `${(g.v / full) * 100}%`;
    const gb = row.querySelector('b');
    if (gb.style.width !== gw) gb.style.width = gw;
    if (k === 'hp') {
      const u = row.querySelector('u'), sw = `${(sh / full) * 100}%`;
      if (u.style.width !== sw) u.style.width = sw;
      if (u.style.left !== w) u.style.left = w;
      row.classList.toggle('shielded', sh > 0);
      const at = `${(v + sh) / full}`; // 보호막 끝 자리 (0~1): 방패 그림이 여기에 달린다
      if (sh > 0 && row.style.getPropertyValue('--barrier') !== at) row.style.setProperty('--barrier', at);
    }
    const n = `${Math.floor(v)}${sh > 0 ? `+${Math.ceil(sh)}` : ''}`;
    const em = row.querySelector('em');
    if (em.textContent !== n) em.innerHTML = n.replace(/\+\d+/, '<s>$&</s>'); // 보호막 몫(+20)만 하늘빛 글자로
    row.classList.toggle('low', v < max * 0.25);
  }
}
// 몬스터를 칠 때 치명타·빗나감: 맞힐 때마다 굴려 피해 배수를 정한다 (0 = 빗나감)
// mine: 내가 친 것이면 내 능력치(빗나감·치명타), 아니면 기본값 · mon: 맞는 몬스터의 능력치
// 내가 친 것: 메이플 명중 공식 (내 명중치 · 몬스터 회피치, shared/world.js hitChance)
// 능력치 창에 보이는 명중률: 같은 레벨, 회피 보통(10%) 몬스터를 칠 때
const hitRate = (a, lv) => hitChance(a.acc, monAvoid(lv, 0.1));
// 백발백중 (궁사 Lv 35 액티브, SKILLS.sureShot): 켜져 있는 동안 치명타가 잦고 세지며 화살이 휜다 (arrows.js a.sure)
// char.sureUntil: 끝나는 때(ms). 친구 화면에서도 화살이 같게 휘도록 시전 동작(hitFx)에서 붙인다
const sureOn = (char, now = performance.now()) => (char?.sureUntil ?? 0) > now;
function startSure(char) {
  char.sureUntil = performance.now() + SKILLS.sureShot.dur * 1000;
  if (!char.root.visible) return;
  const bow = char.villager.rig.leftSocket.getWorldPosition(new THREE.Vector3());
  FX.burst('spark', 14, bow.x, bow.y + 0.35, bow.z, { floor: char.groundY, power: 0.7 }); // 치켜든 활이 번뜩
}
// 멀티샷 (궁사 Lv 40): 맞은 뒤 다음 적을 찾아 꺾어 가는 화살 (multi-shot.js)
function multiShot(char) {
  const a = arrows.shoot(char, char === me, 0, false, 1, { dmg: SKILLS.multiShot.power });
  a.chain = multiChain();
  arrows.addBurst(arrowTail(a, { color: '#bfeaff', width: 0.12, life: 0.17 }));
}
const multiChain = createMultiShot({
  monsters: () => hereMonsters(), hit: (a, from, mine) => arrowHit(a, from, mine),
  pierce: (x, y, z, dir) => { arrows.addBurst(makePierceRing(x, y, z, dir)); FX.burst('sparkle', 5, x, y, z, { power: 0.6 }); },
});
// 럭샷 (석궁수 Lv 40): 보통 볼트 하나와, gap 초 뒤 금빛 꼬리를 단 공짜 볼트 하나. 치명타·빗나감은 따로
function luckyShot(char) {
  arrows.shoot(char, char === me, 0, false, 1);
  if (char.root.visible) { const at = char.villager.rig.rightSocket.getWorldPosition(new THREE.Vector3()), r = char.targetRot; FX.burst('spark', 6, at.x + Math.sin(r) * 0.4, at.y + 0.08, at.z + Math.cos(r) * 0.4, { floor: char.groundY, power: 0.5 }); }
  setTimeout(() => {
    if (!char.root.parent || TOOLS[char.tool] !== 'crossbow') return;
    const a = arrows.shoot(char, char === me, 0, false, 1);
    a.free = true; // 내구도는 앞 발만 닳는다
    arrows.addBurst(arrowTail(a, { color: '#ffd45a', width: 0.1, life: 0.11 }));
  }, SKILLS.luckyShot.gap * 1000);
}
// 퀵로딩 (석궁수 Lv 40, quick-load.js): 켜지는 순간 탄창이 가득
function startQuick(char) {
  char.quickUntil = performance.now() + SKILLS.quickLoad.dur * 1000;
  if (char === me) local.mag = JOB2.cross.mag;
  if (!char.root.visible) return;
  const at = char.villager.rig.rightSocket.getWorldPosition(new THREE.Vector3());
  FX.burst('spark', 12, at.x, at.y + 0.1, at.z, { floor: char.groundY, power: 0.7 });
}
// 애로우붐 (사냥꾼 Lv 40): 폭약을 매단 화살. 몬스터·나무·땅에 닿거나 끝까지 날아가면 그 자리에서 터진다 (모습은 arrow-boom.js)
const boomV = new THREE.Vector3();
function boomShot(char) {
  const a = arrows.shoot(char, char === me, 0, false, 1), charge = tieCharge(a.mesh);
  syncToon(charge, true, 0.65);
  a.boom = true;
  a.burst = () => boomAt(a, null);
  arrows.addBurst(arrowTail(a, { color: '#ffb45a', width: 0.1, life: 0.12, opacity: 0.6 }));
  let t = 0;
  arrows.addBurst({ obj: new THREE.Object3D(), update(dt) { // 심지에서 튀는 불똥
    if (a.gone) return false;
    if ((t -= dt) <= 0) { t = 0.025; fuseAt(charge, boomV); FX.burst('spark', 1, boomV.x, boomV.y, boomV.z, { power: 0.35 }); }
    return true;
  } });
}
// 화살촉에 닿은 몬스터 (닿았는지 묻기만)
function boomTouch(a) {
  const { x, z } = a.tip;
  return hereMonsters().find((mon) => { let on = false; mon.tryHit(x, z, (mx, mz) => { on ||= Math.hypot(mx - x, mz - z) < ARROW_HIT_R; return false; }); return on; }) ?? null;
}
function boomAt(a, direct) {
  const S = SKILLS.arrowBoom, { from, mine } = a, { x, y, z } = a.tip, gy = from.groundY - curveDrop(x, z);
  arrows.addBurst(makeBoom(new THREE.Vector3(x, y, z), gy, S.radius));
  if (mine) spookBugs((b) => Math.hypot(b.x - x, b.z - z) < S.radius);
  let any = false, wore = false;
  for (const mon of hereMonsters()) {
    if (!mine && mon.id) continue; // 남의 폭발: 피해는 쏜 학생이 보낸 값으로 (monHit)
    const k = rollHit(mine, mon.stats), el = mine ? myEl('huntBow') : 'neutral', em = elemOn(mon, el), on = mon === direct, held = mon.hobbled;
    const m = mon.tryHit(x, z, (mx, mz) => on || Math.hypot(mx - x, mz - z) < S.radius + monRadius(mon) - 0.35, mine, (on ? S.power : S.splash) * k * dmgRoll((mine ? ab : BASE_AB).spread) * atkOf(mine, 'huntBow', el) * elemAtkOn(mine, el, 'huntBow') * em, 1);
    if (!m) continue;
    if (k && !m.dead && !held) mon.shoveBy?.(x, z, S.push); // 덫에 묶인 몬스터는 밀리지 않는다
    if (mine) { reportHit(mon, m, x, z, k, 0, 0, el); if (!wore) { wore = true; wearTool('huntBow'); } }
    any ||= k > 0;
    if (k) FX.hitStars(m.x, from.groundY + m.y, m.z, { crit: k > 1, power: 1.25 });
    showDamage(m.dmg, k, m.x, from.groundY + m.y + 0.5, m.z, em, el);
    if (mine && on && !m.dead) petTarget(mon, m.x, m.z);
  }
  if (mine) FX.hitstop(any ? 0.09 : 0.03);
}
// 매 장면: 석궁 빛(퀵로딩·과열) · 폭약 심지 불똥 · 빠른 준비로 빨라진 당기기
const quickGlow = createQuickGlow(scene);
let fuseT = 0;
function archerStep(dt) {
  const chars = [me, ...[...others.values()].map((o) => o.char)].filter(Boolean);
  if (onArena && me) me.quickUntil = 0; // 대결장에는 들고 가지 않는다
  for (const c of chars) if (c.anim === ANIM.FAINT) c.quickUntil = 0;
  quickGlow(chars, dt);
  if ((fuseT -= dt) <= 0) {
    fuseT = 0.04;
    for (const c of chars) { const b = c.anim === ANIM.BOOM_AIM && c.root.visible && c.villager.rig.tipBoom; if (b?.visible) { fuseAt(b, boomV); FX.burst('spark', 1, boomV.x, boomV.y, boomV.z, { power: 0.3 }); } }
  }
}
const knowsOn = (id, char, p) => (char === me ? knowsSkill(id) : !!p && knowsSkillOf(id, p.sk ?? '', p.job, levelOf(p.xp ?? 0).lv, p.j2)); // 나든 친구든 그 스킬을 배웠는지
const quickDrawOn = (char, p) => knowsOn('quickDraw', char, p);
// 야성 해방 (사냥꾼 Lv 35 액티브, SKILLS.dogCall): 휘파람을 부는 순간 사냥개가 커지고 세진다 (hunt-dog.js dogUp)
function startDogCall(char) {
  char.dogUntil = performance.now() + SKILLS.dogCall.dur * 1000;
  if (!char.root.visible) return;
  FX.damage('휘익!', char.x, char.groundY + 2.2, char.z, '#ffffff', 0.8);
  const d = huntDogs.of(char === me ? null : sidOf(char));
  if (d) FX.burst('dust', 12, d.x, char.groundY + 0.05, d.z, { floor: char.groundY, ring: true, power: 0.9 }); // 커지는 개 둘레로 먼지
  const h = huntHawks.of(char === me ? null : sidOf(char));
  if (h) FX.burst('warp_fire', 10, h.g.position.x, h.g.position.y, h.g.position.z, { power: 0.9 });
}
// ── 힐러 (SKILLS.heal · bless): 십자가를 다 든 순간 서버에 알리면, 서버가 누구에게 얼마인지 정해 모두에게 돌려준다 (server/healer.js) ──
const HEALER_CAST = { healCast: 'heal', blessCast: 'bless', healAllCast: 'healAll', protectCast: 'protect', harpSong: 'braveSong', harpSwift: 'swiftSong', wishCast: 'wish', harpHeal: 'healSong' }; // 동작 → 스킬
function castHealer(char, id) {
  if (char === me) room?.send('healer', id);
  HealerFx.release(char, { healAll: 'heal', braveSong: 'brave', swiftSong: 'swift', healSong: 'hsong' }[id] ?? id); // 십자가에서 둥근 빛과 작은 조각
  if (id === 'protect') HealerFx.wave(char, SKILLS.protect.range); // 닿는 넓이까지 바닥을 따라 퍼지는 고리
  if (id === 'wish') HealerFx.bloom(char, SKILLS.wish.range); // 축원: 금빛 고리
  if (id === 'healSong') HealerFx.chime(char, SKILLS.healSong.range); // 치유의 노래: 초록 음파
}
const charOf = (sid) => (sid === room?.sessionId ? me : others.get(sid)?.char);
// 힐: 받은 사람은 자기 체력에 더하고, 실제로 찬 만큼을 서버에 알린다 (환영 퀘스트)
function onHealed([from, list]) {
  for (const [sid, n] of list) {
    const c = charOf(sid);
    HealerFx.received(c, 'heal');
    if (sid === room.sessionId) {
      if (isDown()) continue;
      const got = Math.max(0, Math.min(n, ab.hpMax - stats.hp));
      stats.hp += got;
      room.send('healGot', Math.round(got));
    } else if (from !== room.sessionId) continue; // 숫자는 받은 사람과 힐러에게만
    if (c?.root.visible) FX.damage(`+${n} HP`, c.x, c.groundY + 2.2, c.z, '#6fdc7a');
  }
}
// 축복: 최대 체력이 늘어난 만큼 지금 체력도 함께 오른다. 끝나면 늘어난 최대 체력까지만 남는다
function onBlessed([from, list, b]) {
  for (const sid of list) {
    HealerFx.received(charOf(sid), 'bless');
    HealerFx.floatOn(charOf(sid), 'bless', SKILLS.bless.dur); // 이어지는 동안 몸 둘레에 별
    if (sid !== room.sessionId || isDown()) continue;
    const was = ab.hpMax;
    myBless = { ...b, until: performance.now() + SKILLS.bless.dur * 1000 };
    calcAb();
    stats.hp = Math.min(ab.hpMax, stats.hp + Math.max(0, ab.hpMax - was));
    FX.damage('축복!', me.x, me.groundY + 2.35, me.z, '#ffd45e');
    if (from !== sid) toast(`${room.state.players.get(from)?.name ?? '힐러'}님의 축복! ${SKILLS.bless.dur}초 동안 체력 +${b.hp} · 공격력 +${b.atk} · 방어력 +${b.def}`);
    renderInfo();
  }
}
// 축원 (사제 Lv 40): 스탯 넷 + 치명타 확률 + 모든 속성 내성. 최대 체력·마나가 늘어도 지금 체력·마나는 그대로 둔다 (축복과 다르다)
const wishText = (w) => `모든 스탯 +${w.stat} · 치명타 +${Math.round(w.crit * 100)}% · 속성 내성 +${Math.round(w.resist * 100)}%`;
function onWished([from, list, w]) {
  const { dur } = SKILLS.wish;
  for (const sid of list) {
    const c = charOf(sid);
    HealerFx.beam(c, 'wish'); // 머리 위에서 빛줄기가 내려온다
    HealerFx.received(c, 'wish');
    const skip = sid === room.sessionId && (isDown() || onArena || onRace); // 쓰러져 있거나 대결장·경주장이면 나는 받지 않는다
    if (!skip) HealerFx.floatOn(c, 'wish', dur); // 이어지는 동안 몸 둘레에 금빛 반짝이
    else room.send('wishOff'); // 서버는 내가 받은 줄 안다
    if (sid !== room.sessionId || skip) continue;
    myWish = { ...w, until: performance.now() + dur * 1000 };
    calcAb();
    FX.damage('축원!', me.x, me.groundY + 2.35, me.z, '#ffe27a');
    if (from !== sid) toast(`${room.state.players.get(from)?.name ?? '사제'}님의 축원! ${dur}초 동안 ${wishText(w)}`);
    renderInfo();
  }
}
function endWish() {
  if (!myWish) return;
  if (myWish.until > performance.now()) room?.send('wishOff'); // 일찍 풀림 (쓰러짐 · 대결장·경주장): 서버도 잊게 한다 (server/healer.js)
  myWish = null;
  HealerFx.floatOff(me, 'wish');
  calcAb();
  stats.hp = Math.min(stats.hp, ab.hpMax); stats.mp = Math.min(stats.mp, ab.mpMax);
  renderInfo();
}
// 치유의 노래 (음유시인 Lv 40): 들은 사람에게 붙는 버프. 서버가 1초마다 'regenTick' 으로 채울 양을 알려 준다 (멀어져도 이어진다)
function onRegen([from, list, n]) {
  const S = SKILLS.healSong;
  for (const sid of list) {
    const c = charOf(sid);
    HealerFx.received(c, 'hsong');
    if (sid !== room.sessionId || !isDown()) HealerFx.floatOn(c, 'hsong', S.dur); // 듣는 동안 몸 둘레에 초록 음표
    if (sid !== room.sessionId || isDown()) continue;
    const now = performance.now();
    myRegen = { n: Math.max(n, myRegen && myRegen.until > now ? myRegen.n : 0), until: now + S.dur * 1000 }; // 센 쪽만, 시간은 새로
    FX.damage(`${S.name}!`, me.x, me.groundY + 2.35, me.z, '#5fdc78');
    if (from !== sid) toast(`${room.state.players.get(from)?.name ?? '음유시인'}님의 ${S.name}! ${S.dur}초 동안 ${S.tick}초마다 체력 +${myRegen.n}`);
  }
}
function onRegenTick(n) {
  if (!me || isDown() || onArena || onRace) return; // 대결장·경주장에서는 안 듣는다
  const got = Math.round(Math.min(n, ab.hpMax - stats.hp));
  if (got < 1) return;
  stats.hp = Math.min(ab.hpMax, stats.hp + n);
  FX.damage(`+${got}`, me.x, me.groundY + 2.2, me.z, '#6fdc7a');
}
// 보호 (사제): 받은 사람 모두에게 보호막 n + 최대 체력·방어력 b. 친구를 감싼 막은 다 깎이면 'shieldOff' 소식으로 꺼진다
// 다시 받으면 시간은 새로 가고, 양은 남은 것과 새것 중 큰 쪽 (보호막은 myShield 가 같은 규칙으로 센다)
function onBarrier([from, list, n, b]) {
  const { dur } = SKILLS.protect;
  for (const sid of list) {
    const c = charOf(sid);
    HealerFx.received(c, 'protect');
    if (sid !== room.sessionId || !isDown()) HealerFx.floatOn(c, 'protect', dur); // 막이 깎여 없어진 뒤에도 이어지는 동안 몸 둘레에 작은 방패
    if (sid !== room.sessionId) { if (c) c.shieldUntil = Math.max(c.shieldUntil, performance.now() + dur * 1000); continue; }
    if (isDown()) continue;
    myShield.give('protect', n, dur);
    const was = ab.hpMax;
    myWard = { hp: Math.max(b.hp, myWard?.hp ?? 0), def: Math.max(b.def, myWard?.def ?? 0), until: performance.now() + dur * 1000 };
    calcAb();
    stats.hp = Math.min(ab.hpMax, stats.hp + Math.max(0, ab.hpMax - was)); // 축복처럼 늘어난 만큼 지금 체력도 함께
    FX.damage(`보호막 +${n}`, me.x, me.groundY + 2.35, me.z, '#6fbdec');
    if (from !== sid) toast(`${room.state.players.get(from)?.name ?? '사제'}님의 보호! ${dur}초 동안 보호막 ${n} · 체력 +${b.hp} · 방어력 +${b.def}`);
    renderInfo();
  }
}
// 용기의 노래 · 신속의 노래 (음유시인): 듣는 동안 공격력·속성 공격력 | 공격 속도·이동 속도가 음유시인의 하프 공격력 atk 에 비례해 오른다
// 다시 들으면 시간은 새로 가고, 세기는 듣던 것과 새것 중 큰 쪽 (보호처럼)
function onSong([from, list, id, atk]) {
  const S = SKILLS[id], swift = id === 'swiftSong', look = swift ? 'swift' : 'brave';
  for (const sid of list) {
    const c = charOf(sid);
    HealerFx.received(c, look);
    if (c && swift) { const t = performance.now(); c.swiftAtk = Math.max(atk, c.swiftUntil > t ? c.swiftAtk : 0); c.swiftUntil = t + S.dur * 1000; } // 친구가 휘두르는 빠르기 · 발밑 바람 (rogueStep)
    if (sid !== room.sessionId || !isDown()) HealerFx.floatOn(c, look, S.dur); // 듣는 동안 몸 둘레에 작은 음표
    if (sid !== room.sessionId || isDown()) continue;
    const kind = swift ? 'swift' : 'song';
    hear(kind, S.dur, Math.max(atk, heardAtk[kind]));
    FX.damage(`${S.name}!`, me.x, me.groundY + 2.35, me.z, swift ? '#56d8c0' : '#ff7a6b');
    if (from !== sid) toast(`${room.state.players.get(from)?.name ?? '음유시인'}님의 ${S.name}! ${S.dur}초 동안 ${songText(heardAtk[kind], S.song)}`);
  }
}
// 신나는 가락 (음유시인 특성): 곁에 있는 동안 서버가 2초마다 알려 준다
function onTune(atk) {
  if (!me || isDown()) return;
  auraFrom('bard', HealerFx.sound);
  const { hold } = JOB2.bard.aura, left = (heard.tune - performance.now()) / 1000, long = left > hold; // 노을에게 들은 것이 더 길게 남았으면 그 시간 그대로, 세기는 큰 쪽
  if (hear('tune', long ? left : hold, long ? Math.max(atk, heardAtk.tune) : atk)) HealerFx.received(me, 'song');
}
// 용병이 도와줌 (server/mercs.js mercCare): 달래는 체력을 채워 주고, 노을은 신나는 가락을 들려준다. 동작이 무르익을 때 받는다
const AID_AT = { priest: 500, bard: 850 }; // ms (healAllCast · harpSong 의 hitAt)
const aidSeen = new Set(); // 처음 도움 받았을 때만 알림으로 풀어 알려 준다
function onMercCare([i, list]) {
  const m = MERCS[i], S = MERC_SKILLS[m.job], mercAtk = S.tune ? crossAtk(m.lv, { tool: m.tool }) : 0; // 노을의 가락도 노을의 하프 공격력에 비례
  mercs.aid(i);
  setTimeout(() => {
    if (S.tune) HealerFx.sound(mercs.char(i), S.range);
    for (const sid of list) if (sid !== room?.sessionId) HealerFx.received(charOf(sid), S.heal ? 'heal' : 'brave');
    if (!me || isDown() || !room || !list.includes(room.sessionId)) return;
    HealerFx.received(me, S.heal ? 'heal' : 'brave');
    if (S.heal) {
      const got = Math.round(Math.min(S.heal, ab.hpMax - stats.hp));
      if (got < 1) return;
      stats.hp = Math.min(ab.hpMax, stats.hp + S.heal);
      FX.damage(`+${got} HP`, me.x, me.groundY + 2.2, me.z, '#6fdc7a');
    } else {
      hear('tune', S.tune, Math.max(mercAtk, heardAtk.tune));
      FX.damage(`${JOB2.bard.trait}!`, me.x, me.groundY + 2.35, me.z, '#ff7a6b');
    }
    if (aidSeen.has(i)) return;
    aidSeen.add(i);
    toast(S.heal ? `${mercName(i)}의 치유! 곁에 있으면 가끔 체력을 채워 줘요` : `${mercName(i)}의 ${JOB2.bard.trait}! ${S.tune}초 동안 ${songText(heardAtk.tune, JOB2.bard.aura)}`);
  }, AID_AT[m.job]);
}
// 치유의 오라 (사제 특성): 다쳤을 때만 차고, 찬 만큼만 숫자로 보인다. 오라 안에 있는지는 체력이 가득해도 보인다 (사제에게서 번지는 안개)
// 나와 파티 친구 중 그 2차 무기를 들고 내 곁에 있는 job 마다 show(캐릭터, 닿는 넓이): 오라가 퍼질 때 누구에게서 번지는지
function auraFrom(job, show) {
  const { tool, aura: { range } } = JOB2[job], on = (c, j2, t, dg) => j2 === job && auraOn(dg) && TOOLS[t] === tool && c.anim !== ANIM.FAINT;
  if (on(me, myJ2, local.tool, myDg)) show(me, range);
  for (const [sid, { char: c }] of others) {
    const p = room.state.players.get(sid);
    if (c && party.has(sid) && on(c, p?.j2, c.tool, p?.dg) && Math.hypot(c.x - me.x, c.z - me.z) <= range + 1) show(c, range); // 1: 자리가 늦게 오는 만큼
  }
}
// 풍요의 오라 (사제 Lv 40): 같은 소식에 마나도 함께 온다 ([회복량, 마나]). 자연 회복이 멈추는 동안(updateStats: 방패 들기 · 전격 · 대회전 · 아이스스톰)에는 차지 않는다
const manaHeld = () => guarding() || (local.actLeft > 0 && (local.act === ANIM.STORM_ZAP || local.act === ANIM.GREAT_WHIRL || local.act === ANIM.ICE_STORM));
function onAura(m) {
  if (!me || isDown()) return;
  const [n, mana = 0] = [].concat(m);
  auraFrom('priest', HealerFx.mist);
  const more = manaHeld() ? 0 : Math.round(Math.min(mana, ab.mpMax - stats.mp));
  if (more >= 1) {
    stats.mp = Math.min(ab.mpMax, stats.mp + mana);
    HealerFx.received(me, 'mana');
    FX.damage(`+${more} MP`, me.x, me.groundY + 1.85, me.z, '#6fbdec');
  }
  const got = Math.round(Math.min(n, ab.hpMax - stats.hp));
  if (got < 1) return;
  stats.hp = Math.min(ab.hpMax, stats.hp + n);
  HealerFx.received(me, 'heal');
  FX.damage(`+${got} HP`, me.x, me.groundY + 2.2, me.z, '#6fdc7a');
}
function endWard() {
  if (!myWard) return;
  myWard = null;
  HealerFx.floatOff(me, 'protect');
  calcAb();
  stats.hp = Math.min(stats.hp, ab.hpMax);
  renderInfo();
}
function endBless() {
  if (!myBless) return;
  myBless = null;
  HealerFx.floatOff(me, 'bless');
  calcAb();
  stats.hp = Math.min(stats.hp, ab.hpMax);
  renderInfo();
}
// 백발백중 화살 뒤로 흩날리는 빛 꼬리 (화면에 그린 자리에서)
const sureTrail = (a) => { const p = a.mesh.position; FX.burst('sparkle', 1, p.x, p.y, p.z, { power: 0.3 }); };
function rollHit(mine = false, mon = null, crit = 0, critDmg = 0) { // crit: 더하는 치명타 확률 (쌍검사 2차 무기) · critDmg: 더하는 치명타 피해 배수 (어쌔신)
  const a = mine ? ab : BASE_AB;
  if (mine && sureOn(me)) { crit += SKILLS.sureShot.crit; critDmg += SKILLS.sureShot.critDmg; }
  const miss = mine && mon ? 1 - hitChance(a.acc, mon.eva ? mon.avoid ?? monAvoid(mon.lv || levelOf(myXp).lv, mon.eva) : 0) // 메이플 명중 공식 (shared/world.js hitChance) · 회피를 잃은 몬스터(eva 0)는 늘 맞음 · 레이드 보스(lv 0)는 내 레벨로
    : Math.min(0.9, a.miss + (mon?.eva ?? 0)); // 남이 친 것(보여 주기만)은 예전 그대로
  const r = Math.random();
  return r < miss ? 0 : r < miss + a.crit + (mine ? crit : 0) ? a.critMult + (mine ? critDmg : 0) : 1;
}
// 몬스터를 칠 때 한 대 공격력: 무기가 쓰는 스텟의 공격력 × 무기 배수(WEAPON_MULT). 남이 친 것은 기본값 × 무기 배수
const atkOf = (mine, weapon, el = 'neutral') => (mine ? (ab.attack[weaponStat(weapon, myJob)] + weaponAtk(weapon, myUp) + enhAtk(weapon, myUp, myEn[weapon]) + (myBless?.atk ?? 0) + (ab.atkAdd ?? 0) + (el === 'neutral' ? 0 : ab.elemAdd ?? 0)) * ab.dmg * (abyssCast && performance.now() < abyssCast.until ? ab.skillDmg?.[abyssCast.id] ?? 1 : 1) : STAT.hit) * (WEAPON_MULT[weapon] ?? 1); // 돌 무기는 공격력을 더한다 (shared/world.js weaponAtk)
// 피해 숫자: 공격 속성의 색 (ELEMENTS color, 노말은 하얀색), 치명타(k > 1)면 그 속성의 더 진한 색(deep)에 '!' · 빗나가면 '빗나감'
// dmg: 실제로 깎인 체력 (방어력까지 뺀 것) · em: 속성 배수 (elemMult) · el: 공격 속성
// 글은 붙이지 않고 크기로만 알린다: 약점을 찌르면(2배) 크게, 두 속성이 다 약하면(4배) 더 크게, 상대가 강하면(반·반의 반) 작게. 치명타도 크게
function showDamage(dmg, k, x, y, z, em = 1, el = 'neutral') {
  const n = Math.max(1, Math.round(dmg));
  if (!k) { FX.damage('빗나감', x, y, z, '#d8d0c4'); return; }
  const E = ELEMENTS[el] ?? ELEMENTS.neutral;
  const size = (k > 1 ? 1.4 : 1) * (em > 2 ? 1.75 : em > 1 ? 1.4 : em < 0.5 ? 0.55 : em < 1 ? 0.7 : 1);
  FX.damage(k > 1 ? `${n}!` : `${n}`, x, y, z, k > 1 ? E.deep : E.color, size);
}
// 몬스터를 칠 때 속성 배수: 공격 속성(el, 없으면 노말) → 몬스터 속성 (shared/world.js ELEM_BEATS)
const elemOn = (mon, el = 'neutral') => elemMult(el, mon?.stats?.el ?? 'neutral', mon?.stats?.el2);
// 내 무기 공격의 속성: 마법사 2차 직업은 직업 속성(화염술사 불 …) · 그 밖은 그 무기에 마법탑에서 부여한 속성
const myEl = (weapon = TOOLS[local.tool]) => (weapon === JOB2.exorcist.tool && lightOn() ? 'light' : weaponEl(myJ2, myMg, weapon)); // 빛의 기운 (성전사 Lv 40)을 켜 두면 메이스는 빛
// 내 속성 공격력: 능력치 + 그 무기의 속성 강화
const myElemAtk = (weapon = TOOLS[local.tool]) => withWeaponUp(ab.elemAtk, myMg, weapon);
// 내 속성 공격력 배수 (그 속성 공격력만큼 더 아프게, 노말은 속성 강화만). 남이 친 것은 그 학생이 보낸 피해(monHit)에 이미 들어 있어 1
// 피해 숫자 크기(em)에는 넣지 않는다: 약점·반감만 크기로 알린다
const elemAtkOn = (mine, el = 'neutral', weapon = TOOLS[local.tool]) => (mine ? elemAtkMult(myElemAtk(weapon), el) : 1);
// 함께 잡기: 내가 몬스터를 맞혔다 (h: tryHit 결과, k: 맞힘 배수). 함께 잡는 몬스터(id 있음)는 모두에게 피해를 그대로 알려
// 모든 화면에서 체력이 같게 깎이게 하고, 서버는 그걸로 기여도를 센다. 쓰러뜨렸으면 서버가 기여도대로 경험치를 나눈다
// st: 맞은 몬스터가 움찔해 공격이 늦어지는 시간(초, 대검 묵직한 날). 몬스터를 맡은 화면이 받아 늦춘다
// burn: 이 한 대로 화상이 걸린 시간(초) · -1 이면 이 피해가 화상 피해 한 번 (다른 화면에서 밀리지 않게)
// el: 공격 속성 (다른 화면도 피해 숫자를 그 속성 색·약점 크기로 그린다. ELEM_IDS 번호로 보낸다, 노말은 빼고)
const ELEM_IDS = Object.keys(ELEMENTS);
// frz: 이 한 대로 얼어붙은 시간(초, 빙결술사 서리 마력). 다른 화면에서도 얼어붙어 멈춘다
// shk: 이 한 대로 감전된 시간(초, 전격술사 전류). 다른 화면에서도 몸에 번개가 튀고 전기 피해를 더 받는다
// 2차 전직·Lv 35 스킬 퀘스트 '한꺼번에 맞히기' (multi): 한 공격(같은 순간에 이어 부른 reportHit)으로 맞힌 숲·늪 몬스터 번호를 모아 서버에 알린다
// 숲·늪 몬스터인지·몇 마리인지는 서버가 번호로 다시 본다 (server/job2.js job2Multi). 그 단계를 하는 중일 때만 보낸다
let multiHit = null;
function noteMultiHit(mon, h) {
  if (!mon.id || !(h?.dmg > 0) || !/^[sne]\d|^b[1-7]$/.test(mon.id) || countStep()?.by !== 'multi') return;
  if (!multiHit) { multiHit = new Set(); queueMicrotask(() => { const ids = [...multiHit]; multiHit = null; if (ids.length >= (countStep()?.min ?? 3)) room?.send('job2Multi', ids); }); }
  multiHit.add(mon.id);
}
const monTags = createMonTags(scene); // 내가 때린 몬스터 머리 위 레벨·이름 (mon-tag.js)
// bd: 덫에 묶는 시간 (초, 사냥꾼). 서버가 1/10초로 친구에게 전해 맡은 화면도 묶는다
function reportHit(mon, h, ax, az, k, st = 0, burn = 0, el = 'neutral', frz = 0, shk = 0, bd = 0) {
  noteMultiHit(mon, h);
  if (onAbyss && h.dmg > 0 && !isDown() && abyss.relics.includes('fang')) stats.hp = Math.min(ab.hpMax, stats.hp + (h.dmg - (h.over ?? 0)) * ABYSS_RELICS.find((r) => r.id === 'fang').leech); // 지하 던전 유물 '흡혈 이빨'
  if (!onRaid) monTags.hit(mon, h.lv ?? mon.stats?.lv, levelOf(myXp).lv); // 레이드 보스 이름은 화면 위 체력 막대에 늘 있다
  if (h.dmg > 0 && burn !== -1 && mon.id) foeOf.set(room?.sessionId, { mon, at: performance.now() });
  const tail = [Math.round(st * 100), burn === -1 ? -1 : Math.round(burn * 10), Math.max(0, ELEM_IDS.indexOf(el)), Math.round(frz * 10), Math.round(shk * 10), Math.round(bd * 10), Math.round((h.over ?? 0) * 10)]; // over: 남은 체력을 넘친 피해 (경험치 나누기에서 뺀다)
  while (tail.length && !tail.at(-1)) tail.pop(); // 뒤의 0 은 보내지 않는다
  if (mon.id) room?.send('monHit', [mon.id, toCm(ax), toCm(az), Math.round((h.dmg ?? 0) * 10), k > 1 ? 2 : k ? 1 : 0, ...tail]);
  if (h.dead) { room?.send('kill', { kind: h.kind, lv: h.lv, id: mon.id ?? undefined, x: toCm(mon.root.position.x), z: toCm(mon.root.position.z), ...killSeen(mon) }); if (!onAbyss) { tutFlags.hunted = true; tutFlags[`boss_${h.kind}`] = true; } renderTut(); } // 튜토리얼: 사냥했다 · 메인 퀘스트: 필드보스를 쓰러뜨렸다 (boss_종류) · x·z: 부산물이 떨어질 자리
}
// 함께 싸우는 고양이 용병의 한 대 (server/mercteam.js mercAid): sid 는 'merc:용병 번호:함께 싸우는 학생'. 몬스터는 가끔 용병 쪽으로 돌아선다 (plaza-monsters.js provoke)
// 내 용병이 쓰러뜨리면 내가 처치를 알린다 (m: 1 = 마지막 한 대는 내가 아님 · 경험치와 재료는 때린 학생들 몫 그대로)
function mercHitFrom(sid, mon, ax, az, dmg) {
  const [, i, owner] = sid.split(':'), mine = owner === room?.sessionId;
  const back = mon && 'foe' in mon && !onRush; // 맞은 몬스터가 용병에게 덤빈다 (보스와 몬스터 러시는 학생만 노린다)
  const h = mon?.applyHit(ax, az, dmg, back ? `merc:${i}` : mine ? null : owner);
  if (!h) return;
  if (h.dead && mine) room.send('kill', { kind: h.kind, lv: h.lv, id: mon.id, x: toCm(mon.root.position.x), z: toCm(mon.root.position.z), m: 1, ...killSeen(mon) });
  if (!mon.root.visible) return;
  const gy = charOf(owner)?.groundY ?? 0;
  FX.hitStars(h.x, gy + h.y, h.z, { floor: gy, crit: false });
  showDamage(h.dmg, 1, h.x, gy + h.y + 0.5, h.z, 1, 'neutral');
}
// 다른 학생이 함께 잡는 몬스터를 때렸다 (서버가 전해 줌): 그 학생 화면에서 굴린 피해 그대로 맞는다
function monHitFrom(sid, id, ax, az, dmg, k, st = 0, burn = 0, el = 'neutral', frz = 0, shk = 0, bd = 0) {
  const mon = monById(id);
  const merc = /^merc:\d+$/.test(sid) ? sid : ''; // 순찰하는 용병 (server/mercs.js mercHit): 맞은 몬스터가 그 용병에게 덤빈다
  if (merc) sid = '';
  if (sid.startsWith('merc:')) { mercHitFrom(sid, mon, ax, az, dmg); return; }
  if (mon && k && dmg > 0 && burn !== -1) foeOf.set(sid, { mon, at: performance.now() });
  if (burn === -1) { const h = mon?.burnHit?.(dmg); if (h && mon.root.visible) burnNumber(mon, h); return; } // 남이 건 화상의 피해 한 번: 밀리지 않고 체력만
  if (k && !dmg && bd > 0) { mon?.stun?.(bd); return; } // 어쌔신 처형: 칼을 뽑을 때까지 꼼짝 못 한다 (밀리지도, '기절!' 글자도 없이)
  if (k && !dmg && st > 0) { mon?.parry?.(ax, az, st); stunMon(mon, st); return; } // 기사 패링: 피해 없이 공격이 끊기고 기절
  if (k && !dmg && shk > 0) { if (mon && monAlive(mon)) shockMon(mon, shk); return; } // 정전기로 번진 감전: 피해 없이 감전만 (spreadShock)
  const h = mon?.applyHit(ax, az, k ? dmg : 0, merc || sid);
  if (h && shk > 0 && !h.dead) shockMon(mon, shk); // 전격술사가 감전시켰다: 몸에 튀는 번개·전기 피해 증가는 모든 화면에서
  if (h && st > 0 && k) mon.stagger?.(st); // 대검 묵직한 날: 맡은 화면에서 공격이 늦어진다
  if (h && burn > 0 && !h.dead) { mon.burn?.(burn); burnSeen.add(mon); } // 화염술사가 화상을 걸었다: 타는 불꽃·방어력 감소는 모든 화면에서
  if (h && frz > 0 && !h.dead) { mon.freeze?.(frz); frozenSeen.add(mon); noteAil(mon, 'freeze', frz); } // 빙결술사가 얼렸다: 얼음 껍질·멈춤은 모든 화면에서
  if (h && bd > 0 && !h.dead) { mon.bind?.(bd); noteAil(mon, 'bind', bd); } // 사냥꾼 덫: 맡은 화면에서 그 자리에 묶인다
  if (!h || !mon.root.visible) return; // 다른 맵에 있는 몬스터는 체력만 맞추고 보이지 않는다
  const gy = (others.get(sid)?.char ?? me)?.groundY ?? 0; // 때린 학생이 선 땅 높이
  const tool = sid ? TOOLS[charOf(sid)?.tool] : mercs.toolOn(id); // 보낸 학생이 없으면 고양이가 친 것
  if (k && tool === 'flameStaff') hitEmbers(h.x, gy + h.y, h.z, h.x - ax, h.z - az, k > 1);
  else if (k && tool === 'frostBook') hitFrost(h.x, gy + h.y, h.z, h.x - ax, h.z - az, k > 1);
  else if (k && tool === 'stormBand') { zaps.sparks(h.x, gy + h.y, h.z, { floor: gy, crit: k > 1 }); if (charOf(sid)?.anim === ANIM.DISCHARGE) riseAt(mon); }
  else if (k) FX.hitStars(h.x, gy + h.y, h.z, { floor: gy, crit: k > 1 });
  showDamage(h.dmg, k, h.x, gy + h.y + 0.5, h.z, sid ? elemOn(mon, el) : 1, el); // 때린 학생 화면과 같은 속성 색·약점 크기 (고양이 피해에는 상성이 없어 색만)
}
// ── 어쌔신 미끄러지기 (그림자 걸음 · 섀도 스텝) ──
// 몬스터 몸 반지름: 몸 가리개(colliders) 가운데 가장 큰 것 (없으면 0.5)
const monRadius = (m) => Math.max(0.35, ...(m.colliders?.() ?? []).map((c) => c.r ?? 0));
const monAlive = (m) => m.root.visible && !m.gone && !m.dying && m.state !== 'die' && m.state !== 'gone' && m.state !== 'spawn';
// 고르기: range m 안, 보는 쪽 좌우 cone 도 안 · strong 이면 가장 강한 것(레벨, 같으면 체력), 아니면 가장 가까운 것
// 등 뒤로 가는 길이 막힌 몬스터(닫힌 길목·울타리 너머)는 건너뛴다. { mon, to } · 가까이 있어도 모두 막혔으면 { mon, to: null } · 아무도 없으면 null
function knifeTarget(range, cone, strong) {
  const fx = Math.sin(me.targetRot), fz = Math.cos(me.targetRot), lim = Math.cos(cone * Math.PI / 180);
  const near = [];
  for (const m of hereMonsters()) {
    if (!monAlive(m)) continue;
    const dx = m.root.position.x - me.x, dz = m.root.position.z - me.z, d = Math.hypot(dx, dz);
    if (d > range + monRadius(m) || (cone < 180 && d > 1e-3 && (dx * fx + dz * fz) / d < lim)) continue;
    near.push([strong ? (m.stats?.lv ?? 0) * 1e6 + (m.stats?.hp ?? 0) - d : -d, m]);
  }
  near.sort((a, b) => b[0] - a[0]);
  for (const [, mon] of near) { const to = behindSpot(mon); if (to) return { mon, to }; }
  return near.length ? { mon: near[0][1], to: null } : null;
}
// 등 뒤에 설 자리 (몸 반지름 + 0.45m)와 거기까지 안 막힌 길. 등 뒤가 안 되면 등 뒤 왼쪽·오른쪽, 다 안 되면 null
function behindSpot(mon) {
  const p = mon.root.position, r = monRadius(mon) + 0.45;
  for (const a of [0, 0.9, -0.9]) {
    const f = mon.root.rotation.y + Math.PI + a, to = { x: p.x + Math.sin(f) * r, z: p.z + Math.cos(f) * r };
    const path = !isBlocked(to.x, to.z, 0.2) && slipReach(mon, to);
    if (path) return { ...to, path };
  }
  return null;
}
// 지금 자리에서 to 까지 몬스터 옆을 돌아 들어가는 휜 길 (way 1 나와 가까운 옆 · -1 반대 옆 · 0 곧은 길)
function slipPath(mon, to, way = 1) {
  const p = mon.root.position, f = mon.root.rotation.y, r = monRadius(mon);
  const bx = -Math.sin(f), bz = -Math.cos(f);
  const side = Math.sign((me.x - p.x) * bz - (me.z - p.z) * bx) || 1; // 나와 가까운 옆
  const sx = p.x + bz * side * way * (r + 0.6), sz = p.z - bx * side * way * (r + 0.6); // 몬스터 옆 (길이 지나갈 곳)
  const from = { x: me.x, z: me.z };
  if (!way) return { from, ctrl: { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 }, to };
  return { from, ctrl: { x: 2 * sx - (from.x + to.x) / 2, z: 2 * sz - (from.z + to.z) / 2 }, to }; // 휜 길이 몬스터 옆을 지나도록
}
const slipAt = (s, w) => { const v = 1 - w; return [v * v * s.from.x + 2 * v * w * s.ctrl.x + w * w * s.to.x, v * v * s.from.z + 2 * v * w * s.ctrl.z + w * w * s.to.z]; };
// 안 막힌 길을 찾는다 (울타리·닫힌 길목을 뚫고 가지 못하게). 다 막혔으면 null
// resolveMove 는 닿을 자리만 보고 그 사이는 안 보므로, 길 위의 자리를 잘게 짚어 하나라도 막혔으면 버린다
function slipReach(mon, to) {
  const extra = blockers(false, false);
  const shut = ([x, z]) => isBlocked(x, z) || extra.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + PLAYER_RADIUS);
  const out = !shut([me.x, me.z]); // 벽에 바짝 붙어 겹친 채로 시작하면 처음 한 걸음은 봐준다
  for (const way of [1, -1, 0]) {
    const s = slipPath(mon, to, way);
    let ok = true;
    for (let i = out ? 1 : 3; ok && i < 24; i++) ok = !shut(slipAt(s, i / 24));
    if (ok) return s;
  }
  return null;
}
// 몬스터 등 뒤로 time 초 동안 미끄러져 간다. to: 닿을 자리와 길 { x, z, path } (behindSpot · 처형은 execute.js spot)
function startSlip(mon, time, to) {
  local.slip = { t: 0, dur: time, ...to.path, mon };
  if (local.fishing) stopFishing();
  room?.send('slip', [toCm(to.x), toCm(to.z)]);
  FX.burst('cloud', 8, me.x, me.groundY + 0.25, me.z, { floor: me.groundY, spread: Math.PI, power: 0.5 }); // 떠난 자리에 그림자 연기
}
function slipStep(dt) {
  const s = local.slip;
  s.t += dt;
  const u = Math.min(1, s.t / s.dur), [x, z] = slipAt(s, u * u * (3 - 2 * u));
  const [nx, nz] = resolveMove(me.x, me.z, x, z, blockers(false, false)); // 벽·나무는 뚫지 않는다 (몬스터는 지나간다)
  const mp = s.mon.root.position;
  me.setPose(nx, nz, Math.atan2(mp.x - nx, mp.z - nz)); // 미끄러지는 내내 몬스터를 바라본다
  if (u >= 1) {
    local.slip = null;
    local.sendTimer = SEND_INTERVAL; // 닿은 자리를 곧바로 알린다
    FX.burst('cloud', 6, me.x, me.groundY + 0.25, me.z, { floor: me.groundY, spread: Math.PI, power: 0.4 });
  }
}
// ── 처형 (어쌔신 Lv 35, SKILLS.execute) ── 찾기·붉은 눈은 execute.js
const execute = createExecute(scene, {
  me: () => me, monsters: () => hereMonsters(), alive: monAlive, radius: monRadius, atk: () => atkOf(true, 'woodKnife'),
  ready: () => myJ2 === 'assassin' && TOOLS[local.tool] === 'woodKnife' && !onArena && !onRaid && !isDown() && knowsSkill('execute')
    && !((skillCool.execute ?? 0) > 0) && stats.mp >= SKILLS.execute.mp,
  blocked: isBlocked, reach: slipReach,
});
// 시작: 몬스터를 멈춘다. 내 화면은 그 자세 그대로, 친구 화면(몬스터를 맡은 화면도)은 멈추라는 소식으로 (monHitFrom)
function executeStart(mon) {
  local.execMon = mon;
  execute.hold(mon);
  mon.stun(SKILLS.execute.hold);
  mon.freeze?.(SKILLS.execute.hold);
  if (mon.id) room?.send('monHit', [mon.id, toCm(me.x), toCm(me.z), 0, 1, 0, 0, 0, 0, 0, SKILLS.execute.hold * 10]);
}
// n 1: 칼을 박는 순간 (친구가 써도 보이는 빛·핏방울) · 2: 뽑는 순간 (내가 썼으면 남은 체력을 모두 깎아 쓰러뜨린다)
function executeHit(char, n) {
  const mine = char === me, mon = mine ? local.execMon : null;
  const at = char.villager.rig.rightSocket.getWorldPosition(new THREE.Vector3()), s = Math.sin(char.targetRot), c = Math.cos(char.targetRot);
  const x = at.x + s * 0.3, y = at.y, z = at.z + c * 0.3;
  FX.burst('bleed', n === 1 ? 4 : 6, x, y, z, { floor: char.groundY, dir: [-s, -c], spread: 0.9, power: n === 1 ? 0.6 : 1 });
  FX.hitStars(x, y, z, { floor: char.groundY, crit: n === 2 });
  execute.flash(x, y, z, n === 2);
  if (n !== 2 || !mon) return;
  local.execMon = null;
  execute.hold(null);
  if (!monAlive(mon) || !(mon.hp > 0)) return; // 그 사이 친구가 쓰러뜨렸다
  const h = mon.applyHit(me.x, me.z, mon.hp + 1);
  if (!h) return;
  let left = h.dmg;
  for (; left > EXECUTE_SEND; left -= EXECUTE_SEND) room?.send('monHit', [mon.id, toCm(me.x), toCm(me.z), EXECUTE_SEND * 10, 1]); // 나눠 보낸다: 레이드 보스는 서버가 한 번에 2000 까지만 받는다 (RAID_HIT_MAX)
  reportHit(mon, { ...h, dmg: left }, me.x, me.z, 1);
  wearTool('woodKnife');
  const p = mon.root.position;
  FX.damage('처형!', p.x, p.y + execute.neck(mon) + 0.7, p.z, '#ff3b3b', 1.3);
}
const EXECUTE_SEND = 2000;
const EXECUTES = new Set([ANIM.KNIFE_EXECUTE, ANIM.KNIFE_EXECUTE_UP]);
// ── 백어택 · 출혈 (어쌔신 특성 급소, JOB2.assassin) ──
// 백어택으로 이어 찌르는 중인 몬스터 → 백어택이 이어지는 끝 (ms). 맞은 몬스터가 때린 쪽을 돌아봐도 연속 찌르기는 백어택으로 (JOB2.assassin.backKeep)
const backKept = new WeakMap();
// 몬스터가 바라보는 쪽(root.rotation.y, 앞이 +Z)에서 때린 사람이 backArc 도 넘게 돌아가 있으면 등 뒤
function behindMon(mon, char) {
  const p = mon.root.position, f = mon.root.rotation.y;
  const dx = char.x - p.x, dz = char.z - p.z, d = Math.hypot(dx, dz);
  if (d < 1e-3) return false;
  return (Math.sin(f) * dx + Math.cos(f) * dz) / d < Math.cos(JOB2.assassin.backArc * Math.PI / 180);
}
// 출혈: 건 화면이 tick 초마다 피해를 넣고 monHit(-1)로 알린다 (화상 피해 한 번과 같은 길: 밀리지 않고 체력만)
// 연단 (어쌔신 Lv 40, SKILLS.temper): 출혈이 걸릴 때마다 한 겹씩 쌓이고(stacks 겹까지) 한 겹이 더 세다 (bleedOf). 쌓일 때마다 남은 시간을 새로 센다
const bleeds = new Map(); // 몬스터 → { until, next, dmg, n } (ms · 방어력 빼기 전 한 겹의 한 번 피해 · 겹 수)
function tryBleed(mon, h, weapon) {
  if (!h || h.dead || !(h.dmg > 0) || !mon.burnHit) return;
  const B = STATUS.bleed, now = performance.now(), old = bleeds.get(mon), was = old && now <= old.until ? old : null, T = bleedOf(knowsSkill('temper'));
  const n = Math.min(T.stacks, (was?.n ?? 0) + 1);
  bleeds.set(mon, { until: now + B.time * 1000, next: was?.next ?? now + B.tick * 1000, dmg: T.dmg * atkOf(true, weapon), n });
  if (mon.root.visible) FX.damage(n > 1 ? `출혈 ×${n}` : '출혈!', h.x, mon.root.position.y + h.y + 1.05, h.z, B.color, 0.8 + 0.05 * (n - 1));
}
function bleedStep(now) {
  const B = STATUS.bleed;
  for (const [mon, b] of bleeds) {
    if (now > b.until + 50 || mon.gone || !mon.burnHit) { bleeds.delete(mon); continue; }
    if (now < b.next) continue;
    b.next += B.tick * 1000;
    const h = mon.burnHit(b.dmg * (b.n ?? 1) * dmgRoll(ab.spread) * defCut(mon.def ?? mon.stats?.def ?? 0));
    if (!h) { bleeds.delete(mon); continue; }
    if (mon.root.visible) {
      FX.damage(`${Math.max(1, Math.round(h.dmg))}`, h.x, mon.root.position.y + h.y + 0.5, h.z, B.color, 0.75);
      FX.burst('bleed', 3 + 3 * (b.n ?? 1), h.x, mon.root.position.y + h.y + 0.3, h.z, { floor: mon.root.position.y, spread: Math.PI, power: 0.7 + 0.06 * ((b.n ?? 1) - 1) }); // 겹이 많을수록 핏방울도 많이
    }
    reportHit(mon, h, h.x, h.z, 1, 0, -1);
    if (h.dead) bleeds.delete(mon);
  }
}
// ── 화상 (STATUS.burn · 화염술사 패시브 불꽃 마력) ──
// 몬스터 체력은 때린 화면이 셈하므로, 화상을 건 화면만 tick 초마다 화상 피해를 넣고 monHit(-1)으로 알린다. 다른 화면은 타는 불꽃·방어력 감소만
const burns = new Map(); // 내가 건 화상: 몬스터 → { until, next, dmg } (ms · 방어력 빼기 전 한 번 피해)
const burnSeen = new Set(); // 타는 몬스터 (내가 걸었든 남이 걸었든): 불꽃을 그린다
let burnFxAt = 0;
// 불 속성(el)으로 몬스터를 맞혔다 (h: tryHit 결과, k: 맞힘 배수): 화염술사면 burnRoll 확률로 화상. 돌려줌: 걸린 시간(초, 안 걸렸으면 0)
// 화상 피해 = 건 사람 공격력 × STATUS.burn.dmg × 불 속성 공격력 배수 (weapon: 맞힌 무기)
function tryBurn(mon, h, k, el, weapon) {
  if (!k || !h || h.dead || !(h.dmg > 0) || el !== 'fire' || !JOB2[myJ2]?.burn || !mon.burn) return 0;
  const r = burnRoll(myElemAtk(weapon).fire, fireRes(h.kind, mon.stats?.el));
  if (Math.random() >= r.chance) return 0;
  const B = STATUS.burn, now = performance.now();
  mon.burn(r.time);
  burnSeen.add(mon);
  const was = burns.get(mon);
  burns.set(mon, { until: Math.max(was?.until ?? 0, now + r.time * 1000), next: was?.next ?? now + B.tick * 1000, dmg: B.dmg * atkOf(true, weapon, 'fire') * elemAtkMult(myElemAtk(weapon), 'fire') });
  if (mon.root.visible) FX.damage('화상!', h.x, mon.root.position.y + h.y + 1.05, h.z, B.color, 0.8);
  return Math.round(r.time * 10) / 10;
}
// ── 빙결 (STATUS.freeze · 빙결술사 패시브 서리 마력) ──
// 얼음 속성(el)으로 몬스터를 맞혔다: 빙결술사면 freezeRoll 확률로 얼린다 (걷기·공격·동작이 멈춤). 돌려줌: 얼린 시간(초, 안 걸렸으면 0)
// 피해는 없어서 건 화면이 따로 셀 것이 없다: monHit 에 시간만 실어 보내면 다른 화면도 얼린다
const frozenSeen = new Set(); // 얼어 있는 몬스터 (내가 얼렸든 남이 얼렸든): 얼음덩이에 가둔다
// sure: 반드시 얼린다 (아이스 애로우. 시간은 굴린 그대로)
function tryFreeze(mon, h, k, el, sure = false) {
  if (!k || !h || h.dead || !(h.dmg > 0) || el !== 'ice' || !JOB2[myJ2]?.freeze || !mon.freeze) return 0;
  const r = freezeRoll(myElemAtk().ice, iceRes(h.kind, mon.stats?.el), knowsSkill('chill')); // 한기 (Lv 40): 더 잘·오래 언다
  if (!sure && Math.random() >= r.chance) return 0;
  mon.freeze(r.time);
  noteAil(mon, 'freeze', r.time);
  frozenSeen.add(mon);
  if (mon.root.visible) FX.damage('빙결!', h.x, mon.root.position.y + h.y + 1.05, h.z, STATUS.freeze.color, 0.8);
  return Math.round(r.time * 10) / 10;
}
const shells = new Map(); // 몬스터 → 얼음덩이 (ice-fx.js makeIceShell)
function freezeStep(dt) {
  for (const mon of frozenSeen) {
    let ice = shells.get(mon);
    if (!mon.frozen || mon.gone) {
      frozenSeen.delete(mon);
      if (ice) { shells.delete(mon); if (mon.root.visible) arrows.addBurst(makeIceBreak(ice, LOW ? 1 : 0)); ice.dispose(); } // 얼음이 산산이 깨진다
      continue;
    }
    if (!ice) { shells.set(mon, (ice = makeIceShell(mon))); scene.add(ice.obj); }
    ice.obj.visible = mon.root.visible;
    ice.update(dt);
  }
}
// ── 감전 (STATUS.shock · 전격술사 패시브 전류) ──
// 몬스터 파일은 건드리지 않고 이 화면에서 센다: 몬스터 → 풀리는 때(ms). 감전된 동안 전기 속성 피해를 STATUS.shock.dmg 만큼 더 받는다
const shocked = new Map();
const shockMon = (mon, sec) => shocked.set(mon, Math.max(shocked.get(mon) ?? 0, performance.now() + sec * 1000));
const isShocked = (mon) => (shocked.get(mon) ?? 0) > performance.now();
// 감전 피해 배수: 감전된 몬스터를 전기 속성으로 치면 더 아프다
const shockMult = (mon, el) => (el === 'electric' && isShocked(mon) ? 1 + STATUS.shock.dmg : 1);
// 정전기 (전격술사 Lv 40, SKILLS.staticCharge): 내가 from 을 감전시켰다 → 그 둘레 reach m 안의 다른 적도 저마다 shockJump 확률로 감전된다
// 번진 감전은 다시 번지지 않는다. 친구 화면에는 피해 없는 monHit(감전 시간만)으로 알린다 (monHitFrom)
const shockJumps = []; // 옮겨붙는 번개 줄기 [{ a, b, until }] (jumpStep 이 그린다)
function spreadShock(from) {
  if (!knowsSkill('staticCharge') || !from?.root) return;
  const S = SKILLS.staticCharge, p = from.root.position, now = performance.now();
  for (const t of liveMons()) {
    if (t.mon === from || Math.hypot(t.x - p.x, t.z - p.z) > S.reach) continue;
    const res = elecRes(t.mon.kind, t.mon.stats?.el);
    if (Math.random() >= shockJump(res)) continue;
    const time = shockRoll(myElemAtk().electric, res).time, was = isShocked(t.mon);
    shockMon(t.mon, time);
    if (t.mon.id) room?.send('monHit', [t.mon.id, toCm(p.x), toCm(p.z), 0, 1, 0, 0, Math.max(0, ELEM_IDS.indexOf('electric')), 0, Math.round(time * 10)]);
    if (!t.mon.root.visible) continue;
    shockJumps.push({ a: from, b: t.mon, until: now + 260 });
    if (!was) FX.damage('감전!', t.x, t.y + t.r + 0.55, t.z, STATUS.shock.color, 0.8);
  }
}
const jumpA = new THREE.Vector3(), jumpB = new THREE.Vector3();
// 매 장면: 옮겨붙는 번개 줄기를 잠깐 그린다
function jumpStep(now) {
  for (let i = shockJumps.length - 1; i >= 0; i--) {
    const j = shockJumps[i];
    if (j.until < now || j.a.gone || j.b.gone || !j.a.root.visible || !j.b.root.visible) { shockJumps.splice(i, 1); continue; }
    monCenter(j.a, jumpA); monCenter(j.b, jumpB);
    zaps.set(`sj${i}`, [jumpA.clone(), jumpA.clone().lerp(jumpB, 0.5).add(new THREE.Vector3(0, 0.25, 0)), jumpB.clone()], { w: 0.9, dots: false, alpha: Math.min(1, (j.until - now) / 140) });
  }
}
// 전기 속성(el)으로 몬스터를 맞혔다: 전격술사면 shockRoll 확률로 감전. 돌려줌: 감전 시간(초, 안 걸렸으면 0)
// sure: 반드시 감전시킨다 (방전. 시간은 굴린 그대로)
function tryShock(mon, h, k, el, sure = false) {
  if (!k || !h || h.dead || !(h.dmg > 0) || el !== 'electric' || !JOB2[myJ2]?.shock) return 0;
  const r = shockRoll(myElemAtk().electric, elecRes(h.kind, mon.stats?.el));
  if (!sure && Math.random() >= r.chance) return 0;
  const was = isShocked(mon);
  shockMon(mon, r.time);
  spreadShock(mon); // 정전기 (Lv 40): 곁의 적에게 번진다
  if (!was && mon.root.visible) FX.damage('감전!', h.x, mon.root.position.y + h.y + 1.05, h.z, STATUS.shock.color, 0.8);
  return Math.round(r.time * 10) / 10;
}
// 몬스터 몸 가운데 높이 (번개가 닿는 자리 · 감전 번개가 튀는 자리): 처음 한 번 몸 크기를 재어 둔다
const monMid = new WeakMap();
function monCenter(mon, out) {
  let m = monMid.get(mon);
  if (!m) {
    const box = new THREE.Box3().setFromObject(mon.root.children[0] ?? mon.root);
    m = box.isEmpty() ? { y: 0.4, r: 0.4 } : { y: Math.min(1.6, Math.max(0.2, (box.min.y + box.max.y) / 2 - mon.root.position.y)), r: Math.min(1.2, Math.max(0.25, (box.max.x - box.min.x) / 2)) };
    monMid.set(mon, m);
  }
  return out.copy(mon.root.position).setY(mon.root.position.y + m.y);
}
// 매 장면: 감전된 몬스터 몸을 타고 실번개가 기어 다니고 가끔 불티가 튄다 (모든 화면)
let shockFxAt = 0;
const shockV = new THREE.Vector3();
function shockStep(now) {
  if (now - shockFxAt < 110) return;
  shockFxAt = now;
  let i = 0;
  for (const [mon, until] of shocked) {
    if (until < now || mon.gone || mon.dying) { shocked.delete(mon); continue; }
    if (!mon.root.visible) continue;
    monCenter(mon, shockV);
    const r = monMid.get(mon).r;
    for (let k = 0; k < 2; k++) shockArcs.push({ key: `shock${i++}`, pts: crawl(shockV, r), until: now + 90 });
    if (Math.random() < 0.25) zaps.sparks(shockV.x, shockV.y, shockV.z, { n: 1, floor: mon.root.position.y, power: 0.6 });
  }
}
const shockArcs = []; // 감전 번개 (잠깐 보였다 사라진다)
// 화상 피해 숫자: 불 색으로 조금 작게
function burnNumber(mon, h) {
  FX.damage(`${Math.max(1, Math.round(h.dmg))}`, h.x, mon.root.position.y + h.y + 0.5, h.z, STATUS.burn.color, 0.75);
}
// 매 장면: 내가 건 화상의 피해 넣기 + 타는 몬스터마다 불꽃
function burnStep(now) {
  const B = STATUS.burn;
  for (const [mon, b] of burns) {
    if (now > b.until + 50 || mon.gone || !mon.burnHit) { burns.delete(mon); continue; }
    if (now < b.next) continue;
    b.next += B.tick * 1000;
    const h = mon.burnHit(b.dmg * dmgRoll(ab.spread) * defCut(mon.def ?? mon.stats?.def ?? 0));
    if (!h) { burns.delete(mon); continue; }
    if (mon.root.visible) burnNumber(mon, h);
    reportHit(mon, h, h.x, h.z, 1, 0, -1);
    if (h.dead) burns.delete(mon);
  }
  if (now - burnFxAt >= 260) {
    burnFxAt = now;
    for (const mon of burnSeen) {
      if (!mon.burning) { burnSeen.delete(mon); continue; }
      if (!mon.root.visible) continue;
      const p = mon.root.position;
      arrows.addBurst(makeFirePop(new THREE.Vector3(p.x + Math.random() * 0.5 - 0.25, p.y + 0.4, p.z + Math.random() * 0.5 - 0.25), 0.45)); // 화상: 몸에 붙은 작은 불
    }
  }
  if (now - stunFxAt < 280) return;
  stunFxAt = now;
  for (const c of [me, ...[...others.values()].map((o) => o.char)]) { // 상태 이상 걸린 학생 (나·친구)
    if (!c?.root.visible) continue;
    if (c.stunUntil > now) FX.burst('star', 3, c.x, c.groundY + 2.1, c.z, { floor: c.groundY, ring: true, power: 0.35 }); // 기절: 머리 위에 별
    if (c.slowUntil > now) FX.burst('goo', 4, c.x, c.groundY + 0.6, c.z, { floor: c.groundY, ring: true, power: 0.3 }); // 느려짐: 발밑에 꿀방울
    if (c.bleedUntil > now) FX.burst('bleed', 3, c.x, c.groundY + 1.1, c.z, { floor: c.groundY, spread: Math.PI, power: 0.4 }); // 출혈: 핏방울
    if (c.shockUntil > now) FX.burst('spark', 4, c.x, c.groundY + 1.1, c.z, { floor: c.groundY, spread: Math.PI, power: 0.6 }); // 감전: 몸 둘레에 노란 불꽃
    if (c.poisonUntil > now) FX.burst('poison', 3, c.x, c.groundY + 1.0, c.z, { floor: c.groundY, ring: true, power: 0.3 }); // 중독: 초록 방울이 보글보글
    if (c.dizzyUntil > now) FX.burst('sparkle', 3, c.x, c.groundY + 2.15, c.z, { floor: c.groundY, ring: true, power: 0.3 }); // 어질어질: 머리 위에 반짝이
    if (c.blindUntil > now) FX.burst(onDesert ? 'sand' : 'ink', 2, c.x, c.groundY + 1.85, c.z, { floor: c.groundY, power: 0.3 }); // 시야 가림: 머리에서 먹물 (사막은 모래)
  }
  for (const [mon, top] of stunSeen) { // 기절한 몬스터: 머리 위에 별이 빙글
    if (!mon.stunned) { stunSeen.delete(mon); continue; }
    if (!mon.root.visible) continue;
    const p = mon.root.position;
    FX.burst('star', 3, p.x, p.y + top, p.z, { floor: p.y, ring: true, power: 0.35 });
  }
}
// ── 기절 (STATUS.stun · 기사 패링) ── 행동불능은 몬스터 stun() 이 맡고, 여기서는 "기절!" 글자와 머리 위 별만
const stunSeen = new Map(); // 기절한 몬스터 → 머리 높이 (m, 별을 띄울 곳)
let stunFxAt = 0;
function stunMon(mon, sec) {
  if (!mon?.stun) return;
  mon.stun(sec);
  if (!mon.stunned) return;
  const top = new THREE.Box3().setFromObject(mon.root.children[0] ?? mon.root).max.y - mon.root.position.y + 0.2;
  stunSeen.set(mon, Math.min(mon.cullR ?? 4, Math.max(0.5, top))); // cullR: 레이드 보스는 키가 커서
  if (mon.root.visible) FX.damage('기절!', mon.root.position.x, mon.root.position.y + top + 0.4, mon.root.position.z, STATUS.stun.color, 0.8);
}
// 몬스터에게 맞음: mon 은 때린 몬스터의 능력치 (공격력·치명타), id 는 그 몬스터 이름. 내 방어력만큼 덜 아프다
// 방어태세 (기사 Lv 35 액티브, SKILLS.knightStance): 켜져 있는 동안 받는 피해가 줄어든다
const stanceOn = (now = performance.now()) => (local.stanceUntil ?? 0) > now;
const hurtNow = () => ab.hurt * (stanceOn() ? SKILLS.knightStance.take : 1) * (local.tauntUntil > performance.now() ? SKILLS.taunt.take : 1) * HURT_ALL; // 지금 받는 피해 배수 (패시브 · 방어태세 · 도발 · 어디서나 같은 배수)
function startStance(char) {
  const S = SKILLS.knightStance;
  // 몸을 감싸는 막 (character.js). 친구 것은 보호막이 다 깎이면 'shieldOff' 소식이 와서 꺼진다 (동작보다 소식이 먼저 왔으면 켜지 않는다)
  if (!(performance.now() - char.shieldOffAt < 1500)) char.shieldUntil = performance.now() + S.dur * 1000;
  if (char === me) {
    local.stanceUntil = performance.now() + S.dur * 1000;
    myShield.give('knightStance', ab.hpMax * S.shield, S.dur);
  }
  if (!char.root.visible) return;
  shieldFlash(char);
  FX.burst('dust', 14, char.x, char.groundY + 0.05, char.z, { floor: char.groundY, ring: true, power: 1 });
}
// ── 도발 (기사 Lv 40, SKILLS.taunt) ── 앞을 겨누는 순간 둘레 radius m 안의 몬스터가 모두 나를 노린다. 표적 바꾸기는 몬스터마다 (monsters/taunt.js)
const taunts = createTaunts(scene);
function startTaunt(char) {
  const S = SKILLS.taunt;
  if (char.root.visible) {
    arrows.addBurst(makeTauntRing(char.x, char.groundY, char.z, S.radius));
    FX.burst('dust', 14, char.x, char.groundY + 0.05, char.z, { floor: char.groundY, ring: true, power: 1.2 });
  }
  if (char !== me) return; // 친구가 건 것은 서버 소식('taunt')으로
  local.tauntUntil = performance.now() + S.dur * 1000;
  const got = hereMonsters().filter((m) => m.hp > 0 && !m.gone && Math.hypot(m.root.position.x - me.x, m.root.position.z - me.z) <= S.radius + (BOSS_KINDS.has(m.kind) || m.server ? monRadius(m) : 0)); // 보스는 몸 가장자리까지
  for (const m of got) taunts.add(m, room?.sessionId ?? null, S.dur);
  room?.send('taunt', got.map((m) => m.id).filter(Boolean));
}
const tauntOk = (sid) => (sid === (room?.sessionId ?? null) ? !isDown() && monCtx.people.some((p) => p.sid === sid) : others.get(sid)?.char?.anim !== ANIM.FAINT && monCtx.people.some((p) => p.sid === sid)); // 쓰러지거나 맵을 떠나면 풀린다
// 기사 방패 들기 (SKILLS.guard): 키를 누르고 방패를 세운 채 버티는 중
const guarding = () => local.act === ANIM.GUARD_KNIGHT && local.actLeft > 0;
const steady = () => local.actLeft > 0 && (local.act === ANIM.TAUNT || local.act === ANIM.GREAT_CRASH || local.act === ANIM.MACE_SLAM || local.act === ANIM.MACE_RUSH || local.act === ANIM.MACE_HOLY || local.act === ANIM.PROTECT_CAST || local.act === ANIM.FIRE_NOVA || local.act === ANIM.DISCHARGE || local.act === ANIM.ICE_STORM || EXECUTES.has(local.act) || local.act === ANIM.STAR_STORM || local.act === ANIM.ROGUE_HACK || isMaceSwing(me, local.act)); // 몬스터에게 맞아도 끊기지 않는 동작 (성전사 메이스 공격 · 심판의 일격 · 사제 보호 · 불꽃 폭발 · 아이스스톰)
// 집념 (대검사 Lv 40 패시브): 대검으로 기본 공격·스킬을 하는 중이면 맞아도 움찔하지 않고, 그때 받는 피해가 는다. 맞은 뒤 rest 초(local.toughUntil)는 또 맞지 않는다
const tough = () => local.actLeft > 0 && local.hurt <= 0 && TOOLS[local.tool] === GREAT_TOOL && ATTACKS.has(local.act) && knowsSkill('tenacity');
function getHit(fromX, fromZ, mon = null, id = null) {
  if (isDown()) return false; // 쓰러져 누워 있는 동안은 더 맞지 않는다
  const G = SKILLS.guard;
  if (mon && guarding() && performance.now() - local.guardAt <= G.parry * 1000) { // 패링: 피해 없이 튕겨 내고, 때린 몬스터는 공격이 끊겨 멈춘다
    me.setPose(me.x, me.z, Math.atan2(fromX - me.x, fromZ - me.z));
    FX.damage('패링!', me.x, me.groundY + 2.35, me.z, '#fff3c4', 1.4);
    shieldFlash(me);
    parryGlow(me);
    const m = id && monById(id);
    m?.parry?.(me.x, me.z, G.stun);
    stunMon(m, G.stun);
    if (m) room?.send('monHit', [id, toCm(me.x), toCm(me.z), 0, 1, Math.round(G.stun * 100)]); // 피해 0 + 멈춤: 몬스터를 맡은 화면도 끊는다 (monHitFrom)
    return false;
  }
  const r = Math.random();
  // 피하기: 내 회피치 · 몬스터 명중치 (shared/world.js dodgeChance) · 레이드 보스(lv 0)는 내 레벨로
  const miss = mon ? dodgeChance(myAvoid(), mon.acc ?? monAcc(mon.lv || levelOf(myXp).lv)) : BASE_AB.miss;
  const evade = !!mon && r < miss; // 몬스터 공격을 스르르 피한다 (회피치: 스텟 · 그림자 몸놀림 · 방어구 · 닌자 그림자)
  const k = r < miss ? 0 : r < miss + (mon?.crit ?? BASE_AB.crit) ? (mon ? MON_CRIT_MULT : BASE_AB.critMult) : 1;
  // 기사 2차 특성 '방패 막기': 기사 검(+ 방패)을 들고 있으면 보는 쪽 앞에서 온 몬스터 공격을 확률로 막아 덜 아프다
  // 기사 회전베기: 방패를 몸에 붙이고 도는 동안은 늘 덜 아프다
  const K = JOB2.knight;
  const shield = !!mon && k > 0 && myJ2 === 'knight' && TOOLS[local.tool] === K.tool && me;
  const front = shield && Math.abs(Math.atan2(Math.sin(Math.atan2(fromX - me.x, fromZ - me.z) - me.targetRot), Math.cos(Math.atan2(fromX - me.x, fromZ - me.z) - me.targetRot))) <= K.block.arc;
  const spinning = shield && local.act === ANIM.WHIRL_KNIGHT && local.actLeft > 0;
  const raw = (mon?.atk ?? STAT.hit) * k * dmgRoll() * defCut(ab.def) * hurtNow() * (mon ? resistCut(ab.resist, mon.hitEl) : 1) * (spinning ? K.whirlHurt : 1) * (mon && tough() ? SKILLS.tenacity.take : 1) * (mon?.hitEl === 'electric' && hasStatus('shock') ? 1 + STATUS.shock.dmg : 1); // 범위 안에서 흔들림 · 전사 패시브(강철 피부)면 덜 아프다 · 몬스터 스킬 속성(hitEl)에 내성이 있으면 덜 아프다 · 감전 중엔 전기 스킬이 더 아프다
  const guard = shield && guarding() && useMana(raw * (1 - G.take) * G.blockMp); // 방패 들기: 어느 쪽이든 막고, 막아 낸 피해에 비례해 마나가 든다 (모자라면 풀린다)
  if (shield && guarding() && !guard) local.actLeft = 0;
  const blocked = guard || (front && Math.random() < K.block.chance);
  let dmg = raw * (guard ? G.take : blocked ? K.block.take : 1);
  if (mon?.mercy) dmg = Math.min(dmg, Math.max(0, stats.hp - 1)); // 스핑크스 수수께끼를 틀린 벌: 쓰러지지는 않는다
  if (me) { if (evade) FX.damage('회피!', me.x, me.groundY + 1.9, me.z, '#b8c7ff'); else showDamage(dmg, k, me.x, me.groundY + 1.9, me.z, 1, mon?.hitEl); } // 몬스터 스킬에 맞으면 그 스킬 속성 색 (shared/monskill.js el), 보통 공격은 하얀색
  if (blocked) { FX.damage('막음!', me.x, me.groundY + 2.35, me.z, '#ffe08a', 1.1); shieldFlash(me); }
  if (!k) { if (id) room?.send('monDodge', id); return false; } // 빗나가면 안 아프고 움찔하지도 않는다 (피한 것도 도적 패시브 퀘스트에 셈)
  if (id) room?.send('monHurt', [id, Math.round(dmg * 10)]); // 몸으로 막아 준 것도 기여도
  const foe = onAbyss && id && dmg > 0 && abyss.relics.includes('thorn') ? monById(id) : null; // mon 은 공격 숫자 묶음이라 몬스터는 이름으로 찾는다
  if (foe && !foe.gone) { // 지하 던전 유물 '가시 갑옷': 받은 피해의 일부를 돌려준다
    const back = foe.applyHit(me.x, me.z, dmg * ABYSS_RELICS.find((r) => r.id === 'thorn').thorn);
    if (back) { showDamage(back.dmg, 1, back.x, (me.groundY ?? 0) + back.y + 0.5, back.z, 1, 'neutral'); reportHit(foe, back, me.x, me.z, 1); }
  }
  if (loseHp(dmg)) return true;
  if (guard) { if (!local.guardTurned) me.setPose(me.x, me.z, Math.atan2(fromX - me.x, fromZ - me.z)); return true; } // 방패 들기: 자세 그대로 버틴다. 때린 쪽을 보되, 방향키로 직접 돌렸으면 그쪽을 지킨다
  if (blocked) { // 기사 방패 막기: 움찔하는 대신 때린 쪽으로 돌아서 방패를 세워 받아 낸다
    if (local.fishing) stopFishing();
    local.act = ANIM.BLOCK_KNIGHT;
    local.actLeft = local.hurt = actTime(ANIM.BLOCK_KNIGHT);
    me.setPose(me.x, me.z, Math.atan2(fromX - me.x, fromZ - me.z));
    return true;
  }
  if (mon && tough()) { local.toughUntil = performance.now() + SKILLS.tenacity.rest * 1000; return true; } // 집념: 하던 공격이 이어진다
  if (steady()) return true; // 성전사: 아파도 휘두르던 메이스를 멈추지 않는다
  ouch(fromX, fromZ); // 몬스터에게 맞음: 움찔만 한다 (발 동동·말풍선은 잠자리채로 맞을 때만)
  return true;
}
// 쓰러짐: 그 자리에 DOWN_SEC 초 동안 누워 있다가(화면 가운데에서 5·4·3·2·1) 마을 광장이나 던전 입구에서 깨어난다
// 누워 있는 동안은 더 맞지도, 체력이 차지도, 움직이거나 물약을 마시지도 못한다 (updateMe 가 누운 자세로 붙잡아 둔다)
const DOWN_SEC = 5;
const isDown = () => (local.downUntil ?? 0) > 0;
const downHud = $id('down-hud');
function downTick() {
  if (!local.downUntil) return; // 지하 던전에서 친구 덕에 이미 일어났다 (abyssRise)
  if (onAbyss && abyss.waiting) { // 지하 던전: 서 있는 친구가 있으면 그 방을 비울 때까지 누워 있는다
    downHud.innerHTML = '쓰러졌어요!<small>친구가 이 방을 비우면 다시 일어나요</small>';
    downHud.classList.remove('hidden');
    local.downUntil = Math.max(local.downUntil, performance.now() + 1500);
    setTimeout(downTick, 500);
    return;
  }
  const left = local.downUntil - performance.now();
  if (left > 0) {
    downHud.innerHTML = `쓰러졌어요!<div class="big">${Math.ceil(left / 1000)}</div><small>${onAbyss ? '지하 던전은 여기까지! 곧 광장에서 일어나요' : onDungeon ? '곧 던전 입구에서 다시 일어나요' : onRush ? '곧 야영지 쉼터에서 다시 일어나요' : '곧 마을에서 다시 깨어나요'}</small>`;
    downHud.classList.remove('hidden');
    setTimeout(downTick, left % 1000 || 1000); // 숫자가 바뀌는 때마다
    return;
  }
  downHud.classList.add('hidden');
  local.downUntil = 0;
  stats.hp = ab.hpMax;
  clearMyStatus();
  local.hurt = local.actLeft = 0.5; // 서버가 옮겨 줄 때('fix')까지 잠깐 더 누워 있는다 (그 사이에 맞지 않게)
  local.revive = !!room;
  room?.send('revive');
}
// 지하 던전: 누워 있다가 그 자리에서 일어난다 (친구가 방을 비웠거나 한 층 내려감 · 서버 'abUp'). k: 찰 체력 비율
function abyssRise(k) {
  if (!isDown()) return;
  local.downUntil = 0;
  downHud.classList.add('hidden');
  stats.hp = Math.max(1, Math.round(ab.hpMax * k));
  clearMyStatus();
  local.hurt = local.actLeft = 0.5; // 잠깐 더 누워 있다가 일어난다 (그 사이에 맞지 않게)
}
// 체력이 dmg 만큼 닳음. 다 닳으면 쓰러진다 (돌려줌: 쓰러졌으면 true)
function loseHp(dmg) {
  if (isDown()) return true;
  stats.hp = Math.max(0, stats.hp - myShield.absorb(dmg)); // 보호막이 먼저 깎인다
  if (stats.hp <= 0 && onAbyss && !abyssBreath && abyss.relics.includes('breath')) { // 지하 던전 유물 '두 번째 숨': 한 판에 한 번, 체력 30%로 버틴다
    abyssBreath = true;
    stats.hp = Math.max(1, Math.round(ab.hpMax * ABYSS.revive));
    toast('두 번째 숨! 쓰러지지 않고 버텼어요');
  }
  if (stats.hp > 0) return false;
  if (local.fishing) stopFishing();
  if (local.sitting) standUp();
  local.slip = local.push = local.netStep = null;
  local.diveQueued = local.charged = false;
  local.dodge = Math.min(local.dodge, 0);
  myShield.clear();
  local.stanceUntil = 0;
  me.sureUntil = me.dogUntil = me.quickUntil = me.hasteUntil = me.swiftnessUntil = me.insightUntil = me.cloneUntil = 0;
  local.tauntUntil = 0;
  rush.clear(); flow.clear();
  endBless();
  endWard();
  endWish();
  myRegen = null; HealerFx.floatOff(me, 'hsong');
  if (myHoly) endHoly();
  for (const k in heard) hear(k, 0);
  HealerFx.floatOff(me, 'brave');
  HealerFx.floatOff(me, 'swift');
  clearMyStatus();
  local.act = ANIM.FAINT;
  local.actLeft = local.hurt = actTime(ANIM.FAINT);
  local.downUntil = performance.now() + DOWN_SEC * 1000;
  downTick();
  return true;
}
// 기사 강베기 첫 타격: 방패를 앞세워 앞쪽(강타 범위) 몬스터를 밀쳐 낸다. 피해는 없고 둘째 타격(베기)이 2.2배
// 밀려나는 것은 화면마다 보이기만 한다 (몬스터를 맡은 화면이 자리를 정해 다시 맞춘다)
function knightShove(char) {
  for (const m of hereMonsters()) {
    const p = m.root.position;
    if (inStrike(char.x, char.z, char.targetRot, p.x, p.z)) m.shove?.(char.x, char.z, JOB2.knight.shove);
  }
  shieldFlash(char);
}
// 방패 반짝임: 나무 방패 판을 잠깐 하얗게 빛낸다 (막았을 때 · 밀칠 때)
function shieldFlash(char) {
  const board = char.villager.rig?.leftSocket?.getObjectByName('방패판');
  if (!board) return;
  board.material.emissive?.set('#fff3c4');
  board.userData.flash = 0.3;
  board.material.emissiveIntensity = 0.9;
  const fade = () => {
    board.userData.flash -= 1 / 60;
    board.material.emissiveIntensity = Math.max(0, board.userData.flash / 0.3) * 0.9;
    if (board.userData.flash > 0) requestAnimationFrame(fade);
  };
  requestAnimationFrame(fade);
}
// 패링 성공 빛: 방패에서 빛이 한순간 번쩍 터졌다가 금세 꺼진다 (둥근 빛 + 네 갈래 빛살)
const PARRY_GLOW = { dur: 0.32, size: [0.5, 1.5] }; // 길이(초) · 빛 지름(처음 → 끝)
let parryTex = null;
function parryGlow(char) {
  const shield = char.villager.rig?.leftSocket?.getObjectByName('나무방패');
  if (!shield) return;
  if (!parryTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    const light = (r, sx, sy, stops) => { // 가운데에서 흐려지는 빛 하나 (sx·sy 로 납작하게 눌러 빛살로도 쓴다)
      x.save();
      x.translate(64, 64);
      x.scale(sx, sy);
      const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
      for (const [at, color] of stops) g.addColorStop(at, color);
      x.fillStyle = g;
      x.beginPath();
      x.arc(0, 0, r, 0, Math.PI * 2);
      x.fill();
      x.restore();
    };
    light(44, 1, 1, [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,248,214,0.85)'], [0.6, 'rgba(255,228,140,0.35)'], [1, 'rgba(255,214,100,0)']]);
    const ray = [[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,250,225,0.7)'], [1, 'rgba(255,240,180,0)']];
    light(64, 1, 0.07, ray);
    light(64, 0.07, 1, ray);
    parryTex = new THREE.CanvasTexture(c);
    parryTex.colorSpace = THREE.SRGBColorSpace;
  }
  // depthTest 끔: 등 뒤에서 봐도 몸에 가리지 않고 번쩍임이 보인다
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: parryTex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, rotation: 0.3 }));
  glow.name = '패링빛';
  glow.renderOrder = 6;
  glow.position.x = 0.03; // 방패 면 바로 앞
  shield.add(glow);
  const from = performance.now();
  const tick = () => {
    const u = (performance.now() - from) / (PARRY_GLOW.dur * 1000);
    if (u >= 1) { glow.removeFromParent(); glow.material.dispose(); return; }
    glow.scale.setScalar(THREE.MathUtils.lerp(...PARRY_GLOW.size, 1 - (1 - u) ** 4)); // 확 커졌다가
    glow.material.opacity = 1 - THREE.MathUtils.smoothstep(u, 0.2, 1); // 곧바로 꺼진다
    requestAnimationFrame(tick);
  };
  tick();
}
// 맞았다: 때린 쪽으로 돌아보며 아파하는 표정으로 움찔. 친구의 잠자리채(by)에 짧은 시간에 자꾸 맞으면 발을 동동 구르며 화낸다
// (내 동작이 다른 학생 화면에도 그대로 보여, 아파하는 얼굴·화내는 모습을 모두가 본다)
const ANGRY_HITS = 3; // ANGRY_WINDOW 초 안에 이만큼 맞으면 화낸다
const ANGRY_WINDOW = 8;
function ouch(fromX, fromZ, by = null) {
  const now = performance.now();
  const bySid = by && [...others].find(([, o]) => o.char === by)?.[0];
  if (bySid) room?.send('pvp', bySid); // 친구에게 맞음: 서버가 때린 횟수를 센다 (자꾸 때리면 느려지는 벌)
  local.hits = (local.hits ?? []).filter((t) => now - t < ANGRY_WINDOW * 1000);
  if (by) local.hits.push(now); // 몬스터에게 맞은 것은 세지 않는다
  const angry = local.hits.length >= ANGRY_HITS;
  if (angry) local.hits = [];
  if (local.fishing) stopFishing();
  local.act = angry ? ANIM.ANGRY : ANIM.HURT;
  local.actLeft = actTime(local.act);
  local.hurt = local.actLeft; // 맞는 동안은 움직여도 끊기지 않음
  me.setPose(me.x, me.z, Math.atan2(fromX - me.x, fromZ - me.z)); // 때린 쪽으로 돌아봄
  // 머리 위 말풍선으로 외친다 (모두에게 보이게 서버로도 보냄)
  if (by) {
    const line = angry ? ANGRY_LINE : OUCH_LINE;
    me.say(line, angry ? 2.5 : 1.5);
    room?.send('say', line);
  }
  return angry;
}
const OUCH_LINE = '아야!';
const ANGRY_LINE = '그만 때려! 😠';
// 다른 학생이 맞는 것을 내 화면에서 봤다: 그 학생이 보낸 동작이 도착하기 전에 바로 아파하는 얼굴·'아야!'
// (그 학생 화면에서 자꾸 맞아 화를 내면, 도착한 동작·말풍선이 이것을 바꿔 준다)
function predictOuch(v) {
  if (v.anim === ANIM.ANGRY && v.actLeft > 0) return;
  v.forceAnim(ANIM.HURT, 0.6);
  v.say(OUCH_LINE, 1.5);
}
// 성령 회복 (성전사 특성): 준 피해만큼 회복. 체력이 가득이면 글자도 띄우지 않는다
function drain(dmg) {
  const D = JOB2.exorcist.drain, got = isDown() ? 0 : Math.min(dmg * D.rate, ab.hpMax * D.cap, ab.hpMax - stats.hp);
  if (got < 0.5) return;
  stats.hp += got;
  FX.damage(`+${Math.round(got)}`, me.x, me.groundY + 2.2, me.z, '#6fdc7a', 0.8);
}
// ── 타격 연출: 휘두르기·생활 행동의 '맞는 순간'(hitAt)에 불림 (내 캐릭터·다른 학생 모두) ──
// 히트스톱(내가 때리거나 맞을 때만) + 대상 흔들기 + 대상에 맞는 조각 파티클
function hitFx(char, action, n = 1) {
  if (char.cloneOf) { cloneHit(char, action, n); return; } // 분신 (닌자 Lv 40)이 따라 한 동작
  if (action === 'ninjaClone') { startClone(char); return; } // 분신: 인을 다 맺은 순간
  if (action === 'twinSwift') { startSwiftness(char); return; } // 신속: 두 칼을 긋는 순간
  if (action === 'rogueHaste') { startHaste(char); return; } // 쾌속: 몸에 바람을 두르는 순간
  if (action === 'knifeInsight') { startInsight(char); return; } // 급소 간파: 눈앞에 세운 나이프 너머로 노려보는 순간
  if (action === 'maceHoly') { startHoly(char); return; } // 성령 축복: 메이스를 다 치켜든 순간
  if (action === 'knightTaunt') { startTaunt(char); return; } // 도발: 앞을 겨누는 순간
  if (action === 'knightStance') { startStance(char); return; } // 방어태세: 방패를 치켜올리는 순간 보호막이 생긴다
  if (HEALER_CAST[action]) { castHealer(char, HEALER_CAST[action]); return; } // 힐러: 십자가를 다 든 순간
  if (/^harpStrum/.test(action)) { // 하프: 줄을 뜯는 순간 음파가 앞으로 나아간다 (맞히기는 arrowHit)
    const W = JOB2.bard.wave;
    arrows.shoot(char, char === me, 0, false, 1, { wave: W, pierce: W.hits - 1, range: W.range, speed: W.speed, straight: true });
    return;
  }
  if (action === 'dogCall') { startDogCall(char); return; }
  if (action === 'longSureShot') { startSure(char); return; } // 백발백중: 활을 다 치켜든 순간 버프가 걸린다
  if (action === 'ninjaStealth') { startStealth(char); return; } // 은신: 인을 맺는 순간 연기 속에 몸이 흐려진다
  if (action === 'bandDischarge') { startDischarge(char); return; } // 방전: 팔다리를 활짝 편 순간 첫 물결 (나머지 물결은 dischargeStep)
  if (action === 'bandChain') { startChain(char); return; } // 체인 라이트닝: 팔을 뻗는 순간 번개가 날아간다 (전류·맞히기는 chainStep)
  if (action === 'knightStrike' && n === 1) { knightShove(char); return; } // 기사 강베기 첫 타격: 방패로 밀치기 (피해 없음, 둘째 타격이 베기)
  if (action === 'netThrow') { launchNet(char); return; } // 나무 그물: 손을 놓는 순간 날아감
  // 활: 시위를 놓는 순간 화살이 날아간다 (맞는 건 arrowHit). 점프·더블 점프 공격은 대각선 아래로
  // 조준했다 쏘는 화살(bowRelease)만 시위를 당긴 정도를 따른다: 덜 당기면 가다가 떨어지고 덜 정확하다 (점프·달리기 공격은 늘 끝까지 당겨 쏜다)
  if (action === 'bowRelease2' || action === 'kneelRelease' || action === 'kneelRelease2') action = 'bowRelease'; // 대결장 이어 쏘기·앉아 쏘기: 같은 쏘기
  if (action === 'bowRelease' && char === me && fpsOn()) return; // 대결장 1인칭: 화살은 떼는 순간 이미 쐈다 (fpsShoot). 쏘기 동작은 보이기만
  // 대결장: 친구가 쏜 화살은 그 친구가 보낸 길(duelShot)로 날린다 (동작만으로는 겨눈 위아래·출발 자리를 몰라 엉뚱하게 날아가서)
  if ((action === 'bowRelease') && char !== me && onArena) return;
  if (action === 'bowRelease' || action === 'bowAir' || action === 'bowSlam' || action === 'bowBack') { arrows.shoot(char, char === me, BOW_PITCH[action] ?? 0, false, action === 'bowRelease' ? char.bowPower ?? 1 : 1); return; }
  if (/^starThrow[123]$/.test(action)) { starThrow(char, Number(action.at(-1)) - 1); return; } // 닌자 표창 (손을 놓는 순간)
  if (action === 'starStorm') { starStorm.throw(char, char === me, n - 1); return; } // 표창 난무: 튕기는 동안 여러 장이 제각각 떠난다 (star-storm.js)
  if (action === 'starAir' || action === 'starAir2') { starThrow(char, 0, STAR_AIR_PITCH[action], Math.PI / 2); return; } // 닌자 점프·2단 도약 공격: 앞 아래로, 표창을 세워서 (땅에 세로로 꽂힌다)
  if (action === 'crossLucky' || action === 'crossLucky2') { luckyShot(char); return; } // 럭샷: 볼트가 두 발
  if (action === 'quickLoad') { startQuick(char); return; } // 퀵로딩: 크랭크를 다 감은 순간
  if (action === 'multiShot') { multiShot(char); return; }
  if (action === 'boomShot') { boomShot(char); return; }
  if (action === 'crossShot' || action === 'crossShot2') { arrows.shoot(char, char === me, 0, false, 1); return; } // 석궁 한 발 (짧고 빠르게: bowSpec crossbow)
  if (action === 'setTrap') { // 덫 설치: 발 앞 땅에 덫이 생긴다 (모든 화면)
    const r = char.targetRot, A = SKILLS.setTrap.ahead;
    traps.place(char, char.x + Math.sin(r) * A, char.z + Math.cos(r) * A, r, char === me);
    FX.burst('dust', 6, char.x + Math.sin(r) * A, char.groundY + 0.05, char.z + Math.cos(r) * A, { floor: char.groundY, ring: true, power: 0.5 });
    return;
  }
  if (action === 'streamShot') { // 스트림샷: 한 발씩 (그때 보는 쪽으로)
    arrows.shoot(char, char === me, 0, false, 1, { dmg: SKILLS.streamShot.power });
    return;
  }
  if (action === 'buckshot') { // 벅샷: 볼트를 부채꼴로 한 번에 (빠르기를 조금씩 달리해 뭉치로 흩어져 보이게)
    const S = SKILLS.buckshot, r = char.targetRot;
    for (let i = 0; i < S.hits; i++) {
      const t = r + (i / (S.hits - 1) - 0.5) * S.arc;
      arrows.shoot(char, char === me, 0, false, 1, { dmg: S.power, range: S.range, skill: 'buckshot', dir: new THREE.Vector3(Math.sin(t), ((i * 2) % 3 - 1) * 0.02, Math.cos(t)), speed: JOB2.cross.speed * (0.8 + ((i * 4) % 9) * 0.025) });
    }
    FX.burst('dust', 6, char.x, char.groundY + 0.05, char.z, { floor: char.groundY, dir: [Math.sin(r), Math.cos(r)], spread: 0.8, power: 0.6 }); // 밀리는 발밑 먼지
    const at = char.villager.rig.rightSocket.getWorldPosition(new THREE.Vector3());
    FX.burst('dust', 12, at.x + Math.sin(r) * 0.5, at.y, at.z + Math.cos(r) * 0.5, { floor: char.groundY, dir: [Math.sin(r), Math.cos(r)], spread: S.arc / 2, power: 1.2 });
    return;
  }
  if (action === 'longChargeShot' || action === 'longChargeShot2') { // 차지샷: 단계마다 세기·꿰뚫는 수가 다르다 (SKILLS.charge.stages)
    const st = SKILLS.charge.stages[action === 'longChargeShot2' ? 1 : 0];
    arrows.shoot(char, char === me, 0, false, 1, { pierce: st.pierce, dmg: st.power });
    return;
  }
  if (action === 'bowStrikeShot') { // 활 강타: 끝까지 당겨 곧게 쏘고, 더 아프며 하나를 꿰뚫는다 (장궁은 둘)
    arrows.shoot(char, char === me, 0, false, 1, { pierce: SKILLS.pierceShot.pierce, dmg: SKILLS.pierceShot.power });
    return;
  }
  if (action === 'bowVolley') { // 연사: 끝까지 당긴 화살을 곧게, 한 발에 SKILLS.volley.power 배 (화살은 쓸 때 미리 꺼냈다)
    arrows.shoot(char, char === me, 0, false, 1, { dmg: SKILLS.volley.power });
    return;
  }
  if (action === 'bookIceArrow') { arrows.shoot(char, char === me, 0, true, SKILLS.iceArrow.size, { skill: 'iceArrow' }); return; } // 아이스 애로우: 큰 얼음 화살 (맞히기는 boltBurst)
  if (action === 'staffFlameball') { const F = SKILLS.flameball; arrows.shoot(char, char === me, 0, true, F.size, { fire: F.radius, skill: 'flameball' }); return; } // 플레임볼: 큰 화염 구체 (터지는 것은 boltBurst)
  if (action === 'staffFireball') { arrows.shoot(char, char === me, 0, true, 1.5, { fire: SKILLS.fireball.radius }); return; } // 파이어볼: 화염 구체 (터지는 것은 boltBurst)
  if (action === 'staffBolt' || action === 'staffFire' || action === 'staffBig') { arrows.shoot(char, char === me, 0, true, action === 'staffBig' ? BOLT.big : 1); return; } // 지팡이 끝에서 에너지 볼 (다 모아 쏘면 크게)
  if (action === 'knifeExecute' || action === 'knifeExecuteUp') { executeHit(char, n); return; } // 처형
  if (action === 'fireNova') { fireNova(char); return; }
  if (action === 'flameFlare') { castFlare(char); return; }
  if (action === 'bookNeedle') { needles.fire(char); return; } // 아이스 니들: 모인 가시를 일제히 (불러내기·날기는 needleStep)
  if (action === 'bandTesla') { castTesla(char); return; }
  if (action === 'iceStorm') { iceStorm(char, n); return; }
  const leap = action === 'maceSlam' ? SKILLS.maceSlam : null; // 심판의 일격 (성전사): 내려찍은 둘레가 모두 맞는다
  const slam = !!leap || action === 'clubSlam' || action === 'swordSlam' || action === 'greatSlam' || action === 'twinSlam' || action === 'healSlam'; // 대검 더블 점프 공격도 땅을 찍는다
  const great = greatMelee(action); // 대검사 나무 대검: 맞는 자리·세기 (client/src/great.js)
  const lunge = great?.kind === 'thrust'; // 대검 찌르기 (2차 액티브)
  const crash = great?.kind === 'crash'; // 파쇄참 (대검사 Lv 40)
  const twin = /^twin/.test(action); // 나무 쌍검 (쌍검사 2차 무기)
  const shadowHit = action === 'knifeShadow'; // 섀도 스텝 (아래에서 action 이 clubSmash 로 바뀌기 전에 기억)
  // 휘두른 무기 (동작 이름으로: 남이 친 것도 그 무기로 셈). 목검 동작을 기사 검으로 휘둘렀으면 기사 검 (세기·내구도)
  const meleeWeapon = great ? GREAT_TOOL : twin ? 'twinSword' : /^(sword|knight)/.test(action) ? (TOOLS[char.tool] === 'knightSword' ? 'knightSword' : 'woodSword') : action === 'ninjaDash' || action === 'ninjaDive' ? 'shuriken' : /^knife/.test(action) ? 'woodKnife' : /^heal(Pound|Air|Slam|Dash)|^staffSwing|^mace/.test(action) ? (isCross(TOOLS[char.tool]) ? TOOLS[char.tool] : CROSS_TOOL) : /^dagger/.test(action) ? (TOOLS[char.tool] === 'windDagger' ? 'windDagger' : 'dagger') : 'club'; // 닌자 단도 대시는 표창 무기의 세기로
  const rc = ROGUE_COMBO[action]; // 로그 5~8타: 세기·맞는 범위 (JOB2.rogue.combo)
  const hack = action === 'daggerHack' ? SKILLS.hack : null; // 난도질 (로그 Lv 40): 앞쪽 넓게 스무 번
  if (hack && char.root.visible) slashMarks.add(char, hack.reach, n === hack.hits); // 벨 때마다 허공에 하얀 금
  const galeS = action === 'daggerGale' ? SKILLS.gale : action === 'twinGale' ? SKILLS.twinGale : action === 'daggerGaleX' ? SKILLS.galeCross : null; // 질풍베기·X자 돌진베기: 다 내달린 순간 지나온 길 전체를 한 번에 power 배로 벤다 (X자는 두 번)
  const gale = !!galeS;
  const spinK = great?.kind === 'whirl' ? greatSpinSpeed(n) : 0; // 대회전 n번째 베기의 빠르기 (멈칫하는 느낌도 빨라질수록 없앤다: 쌓이면 회전이 느려진다)
  const whirl = action === 'swordWhirl' || action === 'knightWhirl' || action === 'twinWhirl' || great?.kind === 'whirl'; // 회전베기: 둘레 어느 쪽이든 맞고, 한 번에 SKILLS.whirl.power 배 (다섯 번)
  const strike = /^(club|sword|dagger|knight|twin)Strike$/.test(action) ? SKILLS.strike : null; // 강타 스킬: 더 멀리·넓게, 더 세게
  const charge = action === 'maceRush' ? SKILLS.maceRush : null; // 응징의 돌격 (성전사 Lv 35): 달려 나가며 앞쪽을 여섯 번
  const flurry = action === 'twinFlurry'; // 연속 베기 (쌍검사 Lv 35): 앞쪽을 여덟 번
  const maceN = /^maceSwing/.test(action) ? Number(action.at(-1)) : 0; // 메이스 몇 타째 (mace-actions.js)
  const power = leap ? leap.power : charge ? charge.power : maceN ? MACE[maceN - 1].power : action === 'staffSwing3' ? STAFF_FINISH : action === 'knifeShadow' ? SKILLS.assassinStep.power : flurry ? SKILLS.twinFlurry.power : hack ? hack.power : rc ? rc.power : great ? great.power : gale ? galeS.power : whirl ? SKILLS.whirl.power : strike ? strike.power : 1;
  const tw2 = JOB2_TOOL[meleeWeapon]; // 2차 무기 데이터 (치명타 더하기·몰아치기)
  const thrust = action === 'swordSlash3'; // 찌르기는 앞으로 길고 좁게 맞는다
  const dive = action === 'daggerSlam' || action === 'ninjaDive'; // 단검 더블 점프 공격 · 닌자 트리플 점프 공격: 내려온 길 전체가 맞는다
  if (/^clubSmash\d|^clubAir$|^clubSlam$|^clubDash$|^swordSlash\d$|^swordAir$|^swordSlam$|^swordDash$|^daggerStab\d$|^knifeStab\d$|^heal(Pound\d|Air|Slam|Dash)$|^staffSwing\d$|^mace|^knifeShadow$|^daggerAir2?$|^daggerSlam$|^daggerDash2?$|Strike$|^(sword|knight)Whirl$|^daggerGaleX?$|^daggerHack$|^ninja(Dash|Dive)$|^twin/.test(action) || great) action = 'clubSmash'; // 이어 치는 타·공중·대시 공격·목검도 타격 연출은 같다
  if (action === 'chopAgain' || action === 'chopAgain2') action = 'chop';
  if (action === 'mineAgain' || action === 'mineAgain2') action = 'mine';
  const fx = Math.sin(char.targetRot);
  const fz = Math.cos(char.targetRot);
  const gy = char.groundY;
  const dir = [fx, fz];
  const at = (x, z, y = 0.6) => [x, gy + y, z];
  const burst = (kind, n, [x, y, z], opts = {}) => FX.burst(kind, n, x, y, z, { floor: gy, dir, spread: 1.4, ...opts });
  const spotIdx = (kind, x, z, reach) => LIFE_SPOTS.findIndex((s) => lifeSpots.length && s.kind === kind && Math.hypot(s.x - x, s.z - z) < reach);
  const shakeSpot = (i) => { const o = lifeSpotsMesh?.children[i]; if (o) FX.shake(o, fx, fz); };

  if (action === 'clubSmash' || action === 'chop') {
    // 몽둥이: 사람 → 바위 → 나무 → 땅 순서로 맞은 것을 찾는다 · 도끼: 나무
    const reach = thrust ? 1.9 : dive ? 0.6 : hack ? 1.4 : strike || flurry || charge ? 1.15 : 0.95;
    const hx = char.x + fx * reach;
    const hz = char.z + fz * reach;
    // 질풍베기: 내 캐릭터는 실제로 달린 거리만큼 (나무에 막혀 덜 갔으면 덜), 친구는 다 달렸다고 보고 거슬러 잰다
    const galeLen = char === me && local.galeFrom ? Math.hypot(char.x - local.galeFrom[0], char.z - local.galeFrom[1]) : galeS?.dist ?? rc?.dash;
    // 어썰트: 달리는 동안 베므로, 처음 벨 때도 내달릴 길 전체(출발 자리부터 dist m)를 벤다 (지나는 길의 몬스터는 두 번 다 맞는다)
    const assault = action === 'daggerGaleX' && char === me && local.galeFrom;
    const far = maceN || leap || charge ? holyReach(char) : 1; // 성령 축복 (성전사 Lv 40): 커진 메이스가 그만큼 멀리 닿는다 (심판의 일격은 둘레가 넓어진다)
    const hits = far > 1 ? (leap ? (ax, az, rot, bx, bz) => Math.hypot(bx - hx, bz - hz) < leap.radius * far : (ax, az, rot, bx, bz) => hitsNear(ax, az, rot, ax + (bx - ax) / far, az + (bz - az) / far)) : (...a) => hitsNear(...a);
    const hitsNear = leap ? (ax, az, rot, bx, bz) => Math.hypot(bx - hx, bz - hz) < leap.radius : assault ? (ax, az, rot, bx, bz) => inGale(local.galeFrom[0] + Math.sin(rot) * galeS.dist, local.galeFrom[1] + Math.cos(rot) * galeS.dist, rot, bx, bz, galeS.dist, galeS.width) : rc?.dash ? (ax, az, rot, bx, bz) => inGale(ax, az, rot, bx, bz, galeLen, rc.width) : hack ? inHack : rc?.wide ? inStrike : great ? great.hits : gale ? (ax, az, rot, bx, bz) => inGale(ax, az, rot, bx, bz, galeLen, galeS.width) : whirl ? (ax, az, rot, bx, bz) => inWhirl(ax, az, bx, bz) : strike || flurry || charge ? inStrike : thrust ? inThrust : dive ? inDive : inSwing;
    // 친구는 잠자리채로만 때릴 수 있다 (checkNetBonks): 몽둥이는 사람을 지나간다
    const rock = action === 'clubSmash' ? village.nearRock(hx, hz, 0.7) : -1;
    const tree = village.nearTree(hx, hz, action === 'chop' ? 1.2 : 0.7);
    const spot = spotIdx('tree', hx, hz, 1.3);
    // 몬스터: 휘두른 범위 안에 있는 것은 모두 맞는다 (한 번 휘둘러 여럿)
    // 다른 학생이 친 것은 함께 잡는 몬스터(id 있음)면 여기서 굴리지 않고, 그 학생이 보낸 피해를 받는다 (monHit)
    const inert = char === me && meleeWeapon === 'windDagger' ? 1 + inertiaNow() : 1; // 관성 (로그 Lv 40): 단도가 빨라진 만큼 더 아프다
    const rushK = 1 + rush.next(performance.now()); // 이번에 벤 것이 맞으면 될 몰아치기 배수 (한 번 베어 여럿이 맞아도 한 스택)
    const monHits = action === 'clubSmash' ? hereMonsters().map((m) => {
      if (char !== me && m.id) return null;
      const mine2 = tw2 && myJ2 && JOB2[myJ2] === tw2; // 내 2차 무기를 내 2차 직업으로 휘둘렀다
      const k = rollHit(char === me, m.stats, mine2 ? tw2.crit ?? 0 : 0, mine2 ? tw2.critDmg ?? 0 : 0);
      const behind = char === me && mine2 && !!tw2.back && !!k && (behindMon(m, char) || (backKept.get(m) ?? 0) > performance.now()); // 진짜 등 뒤 (또는 등 뒤에서 이어 찌르는 중)
      const bk = behind || (char === me && mine2 && tw2.back && k && insightOn(me)) ? tw2.back : 1; // 어쌔신 백어택: 몬스터 등 뒤에서 찌르면 더 아프다 (백어택으로 이어 찌르는 중이면 돌아봤어도) · 급소 간파 (Lv 40)가 켜져 있으면 어디서 찔러도
      if (behind) backKept.set(m, performance.now() + tw2.backKeep * 1000); // 급소 간파로 된 백어택은 잇지 않는다 (앞에서 찔러 보스를 굳히지 못하게)
      const mel = char === me ? myEl(meleeWeapon) : 'neutral'; // 무기에 부여한 속성 (없으면 노말)
      const em = elemOn(m, mel);
      const heavy = great ? heavyMult(m.stats?.def) : 1; // 대검 묵직한 날: 방어력의 30% 를 무시
      const rk = char === me && k && mine2 && tw2.rush ? rushK : 1; // 몰아치기 (쌍검사): 쉬지 않고 맞힐수록 세진다
      const direct = crash && !!m.tryHit(char.x, char.z, (bx, bz) => great.direct(char.x, char.z, char.targetRot, bx, bz), false, 0); // 파쇄참: 칼에 바로 맞았는지 (아니면 충격파). 피해 0 으로 물어만 본다: 큰 보스는 몸 가장자리도 보게
      const h = m.tryHit(char.x, char.z, (bx, bz) => hits(char.x, char.z, char.targetRot, bx, bz), char === me, k * dmgRoll((char === me ? ab : BASE_AB).spread) * atkOf(char === me, meleeWeapon, mel) * (crash && !direct ? great.wave : power) * em * elemAtkOn(char === me, mel, meleeWeapon) * heavy * rk * bk * inert);
      if (h && char === me && mine2 && myJ2 === 'assassin' && (k > 1 || (k && knowsSkill('temper') && Math.random() < SKILLS.temper.odds))) tryBleed(m, h, meleeWeapon); // 어쌔신 급소: 치명타면 출혈 · 연단 (Lv 40): 치명타가 아니어도 가끔 (둘 다 나와도 한 겹)
      if (h && char === me && bk > 1) backAt.set(m, performance.now()); // Lv 40 스킬 퀘스트 '백어택으로 마무리'
      if (h && !h.dead && char === me && bk > 1 && (behind || !(BOSS_KINDS.has(m.kind) || m.server))) m.freeze?.(JOB2.assassin.backStun); // 어쌔신 백어택: 맞은 몬스터가 순간 굳는다 (이 화면에서만)
      if (h && !h.dead && char === me && shadowHit && bk > 1 && (behind || !(BOSS_KINDS.has(m.kind) || m.server)) && local.shadowN === 0) m.freeze?.(SKILLS.assassinStep.stun); // 섀도 스텝 1타를 등 뒤에서: 2타까지 굳는다 (얼음 껍질 없이 이 화면에서만)
      const quick = spinK || 1; // 대회전이 빨라진 만큼 움찔·굳음은 짧게 (안 그러면 몬스터가 아예 공격을 못 한다)
      const st = great && h?.dmg > 0 && !h.dead ? GREAT_FLINCH / quick : 0; // 맞은 몬스터는 움찔해 공격이 늦어진다
      if (st) m.stagger?.(st);
      if (st && char === me && great.kind === 'whirl') m.freeze?.(SKILLS.greatSpin.stiff / quick); // 대회전: 맞은 몬스터가 잠깐 굳는다 (얼음 껍질 없이 이 화면에서만. 다른 화면은 위의 움찔만큼 공격이 늦어진다)
      if (h && char === me) reportHit(m, h, char.x, char.z, k, st, tryBurn(m, h, k, mel, meleeWeapon), mel, tryFreeze(m, h, k, mel)); // 화염술사: 불 속성으로 맞히면 화상 · 빙결술사: 얼음 속성이면 빙결
      const stunSec = leap ? leap.stun : direct ? SKILLS.greatCrash.stun : 0;
      if (h && !h.dead && k && char === me && stunSec && m.stun) { // 심판의 일격 · 파쇄참 직격: 기절. 친구 화면에는 패링과 같은 소식으로 (피해 0 + 멈춤, monHitFrom)
        stunMon(m, stunSec);
        if (m.id) room?.send('monHit', [m.id, toCm(char.x), toCm(char.z), 0, 1, Math.round(stunSec * 100)]);
      }
      return h && { ...h, k, em, rk, bk, el: mel };
    }).filter(Boolean) : [];
    if (char === me && shadowHit) local.shadowN = (local.shadowN ?? 0) + 1; // 섀도 스텝 몇 번째 타인지
    if (hack && char === me && n === 1) hackWore = false;
    if (char === me && monHits.length && !(hack && hackWore)) { wearTool(meleeWeapon); if (hack) hackWore = true; } // 무기 내구도: 몬스터를 맞힌 휘두르기 한 번에 1 (난도질은 스무 번을 통틀어 1)
    if (char === me && myJ2 === 'exorcist' && meleeWeapon === JOB2.exorcist.tool) drain(monHits.reduce((n, h) => n + (h.k ? h.dmg : 0), 0));
    if (char === me && dualOn() && meleeWeapon === 'twinSword' && monHits.some((h) => h.k)) { rush.hit(performance.now()); if (knowsSkill('flow')) flow.hit(performance.now()); } // 쌍검사: 몰아치기·흐름이 한 스택씩
    if (char === me && monHits.some((h) => h.k)) rogueHit(); // 로그 가속: 맞힐 때마다 베는 빠르기가 오른다
    // 곤충: 휘두른 범위 안에 있으면 놀라 날아간다 (내가 휘둘렀을 때만 서버에 알림)
    if (action === 'clubSmash' && char === me) spookBugs((b) => b.y - gy < 2.2 && hits(char.x, char.z, char.targetRot, b.x, b.z));
    if (monHits.length) {
      // 깃털이 빠지고 찌부되는 건 몬스터가 직접 하고, 여기서는 맞은 자리마다 별만 튀긴다
      for (const m of monHits) {
        if (m.k) FX.hitStars(m.x, gy + m.y, m.z, { floor: gy, crit: m.k > 1 });
        const jit = hack ? () => (Math.random() - 0.5) * 1.1 : () => 0; // 난도질: 숫자 스무 개가 한자리에 겹치지 않게 흩어 띄운다
        showDamage(m.dmg, m.k, m.x + jit(), gy + m.y + 0.5 + Math.abs(jit()) * 1.2, m.z + jit(), m.em, m.el); // 숫자 색도 그 속성 (화염술사 근접은 불)
        if (m.bk > 1) FX.damage('백어택!', m.x - 0.35, gy + m.y + 0.95, m.z, '#b98cff', 0.8);
        if (m.rk > 1) { const r = rushText(m.rk); FX.damage(r.text, m.x + 0.35, gy + m.y + 0.85, m.z, r.color, r.size); } // 몰아치기 배수
      }
    } else if (rock >= 0) {
      const r = WORLD.rocks[rock];
      village.shakeRock(rock, fx, fz);
      const p = at(r.x - fx * r.r, r.z - fz * r.r, 0.45 * r.s);
      burst('stone', 10, p, { dir: [-fx, -fz] });
      burst('dust', 6, p, { spread: Math.PI, power: 0.7 });
    } else if (tree >= 0 || spot >= 0) {
      const t = tree >= 0 ? WORLD.trees[tree] : { ...LIFE_SPOTS[spot], r: 0.25, s: 0.85 };
      if (tree >= 0) village.shakeTree(tree, fx, fz, action === 'chop' ? 1 : 0.7);
      else shakeSpot(spot);
      // 도끼로 찍은 순간: (내 캐릭터면) 서버에 알려 목재가 하나 밑동에 떨어진다 (광장 체험용 나무는 -(번호+1))
      if (action === 'chop' && char === me) {
        room?.send('chop', tree >= 0 ? tree : -spot - 1);
        tutFlags.chopped = true; renderTut(); // 튜토리얼: 도끼로 나무를 찍었다
        wearTool('axe');
      }
      // 나뭇조각은 맞은 자리에서 때린 사람 쪽으로 튀고, 잎은 위에서 팔랑팔랑
      burst('wood', 9, at(t.x - fx * t.r, t.z - fz * t.r, 0.6), { dir: [-fx, -fz] });
      burst('leaf', 7, at(t.x, t.z, 1.9 * t.s), { spread: Math.PI, power: 0.8 });
    }
  } else if (action === 'mine') {
    // 곡괭이 끝이 바위에 박히는 순간: (내 캐릭터면) 서버에 알려 돌이 하나 바위 옆에 떨어진다. 바위가 흔들리고 돌 조각·불꽃이 튄다
    const hx = char.x + fx * 0.9;
    const hz = char.z + fz * 0.9;
    const rock = village.nearRock(hx, hz, 1.0);
    if (rock >= 0) {
      const r = WORLD.rocks[rock];
      village.shakeRock(rock, fx, fz, 1.2);
      if (char === me) {
        room?.send('mine', rock);
        tutFlags.mined = true; renderTut(); // 튜토리얼: 곡괭이로 바위를 찍었다
        wearTool('pickaxe');
      }
      const p = at(r.x - fx * r.r * 0.8, r.z - fz * r.r * 0.8, 0.45 * r.s);
      burst('stone', 11, p, { dir: [-fx, -fz], spread: 1.6 });
      burst('star', 4, p, { spread: Math.PI, power: 0.6 });
      burst('dust', 5, p, { spread: Math.PI, power: 0.6 });
    } else {
      burst('stone', 5, at(hx, hz, 0.05), { spread: Math.PI, power: 0.6 });
      burst('dust', 6, at(hx, hz, 0.05), { spread: Math.PI, power: 0.6 });
    }
  } else if (action === 'netSwing' || action === 'netHigh' || action === 'netLow') {
    // 다 쓸고 난 순간: (내 캐릭터면) 그물 테가 지나간 길을 서버에 보내, 그 길에 걸린 곤충을 잡는다
    if (char === me && !local.netSent) {
      local.netSent = true;
      room?.send('swing', (char.netPath ?? []).map((p) => p.map((v) => Math.round(v * 100))));
      wearTool('net');
    }
    burst('leaf', 4, at(char.x + fx * 1.3, char.z + fz * 1.3, 0.4), { spread: Math.PI, power: 0.5 });
  } else if (action === 'slingshot') {
    // 고무줄을 놓는 순간: 돌멩이가 풍선으로 날아간다. 내가 쏜 것이 닿으면 서버에 알려 팡 (다른 학생 것은 보이기만)
    const id = char === me ? local.sling : [...balloonSpots].sort((a, b) => Math.hypot(a[1].x - char.x, a[1].z - char.z) - Math.hypot(b[1].x - char.x, b[1].z - char.z))[0]?.[0];
    if (char === me) { local.sling = null; wearTool('slingshot'); }
    const from = new THREE.Vector3(char.x + fx * 0.3, gy + 1.7, char.z + fz * 0.3);
    const last = new THREE.Vector3(char.x + fx * 3, gy + 6, char.z + fz * 3); // 풍선이 없으면 앞 하늘로
    const target = () => { const b = id != null ? village.balloons.where(id) : null; if (b) last.set(b.x, b.y - curveDrop(b.x, b.z), b.z); return last; };
    village.shots.shoot(from, target, () => { if (char === me && id != null && village.balloons.where(id)) room?.send('pop', id); });
  } else if (action === 'slingRelease') {
    slingShoot(char, new THREE.Vector3(char.x + fx * 0.25, gy + 1.85, char.z + fz * 0.25));
  } else if (action === 'water') {
    // 물뿌리개에서 물이 나오기 시작하는 순간: (내 캐릭터면) 서버에 물 준 꽃을 알린다.
    // 기울인 동안(actions.js water: 약 0.9초) 주둥이 끝('물끝')에서 물방울이 졸졸 떨어지고, 땅에 닿는 자리에서 살짝 튄다
    const id = char === me ? local.water : null;
    if (id != null) {
      local.water = null;
      room?.send('water', id);
      wearTool('can');
    }
    const tip = char.villager.rig?.rightSocket?.getObjectByName('물끝');
    const p = new THREE.Vector3();
    for (let k = 0; k < 14; k++) {
      setTimeout(() => {
        if (!tip?.parent) return;
        tip.getWorldPosition(p);
        FX.burst('pour', 3, p.x, p.y, p.z, { dir: [fx, fz], spread: 0.5, floor: gy });
        if (k % 3 === 2) FX.burst('splash', 2, p.x + fx * 0.15, gy + 0.03, p.z + fz * 0.15, { floor: gy, power: 0.2 });
      }, k * 65);
    }
  } else if (action === 'dig' || action === 'fill') {
    // 삽날이 땅에 꽂히는 순간: (내 캐릭터면) 서버에 파기·덮기를 알린다. 흙(모래)이 튄다
    const px = char.x + fx * DIG_AHEAD;
    const pz = char.z + fz * DIG_AHEAD;
    const pend = char === me ? local.shovel : null;
    if (pend) {
      local.shovel = null;
      wearTool('shovel');
      if (pend.stump !== undefined) room?.send('unstump', pend.stump);
      else if (pend.dig) room?.send('dig', [toCm(pend.x), toCm(pend.z)]);
      else if (pend.plant) room?.send('plant', [pend.plant, pend.item]);
      else if (pend.unplant) {
        room?.send('unplant', pend.unplant);
        const pl = plants.get(pend.unplant);
        if (pl) toast(`${eul(plantLabel(pl.g > 0 ? `${pl.f}@${pl.g}` : pl.f))} 파서 가방에 넣었어요. 구덩이 옆에서 가방을 열고 누르면 다시 심어요`);
      }
      else if (pend.fill) room?.send('fill', pend.fill);
    }
    if (action === 'fill') {
      // 덮기: 흙(모래)이 구덩이로 쏟아지며 먼지가 퐁
      const h = pend?.fill || pend?.plant ? holes.get(pend.fill ?? pend.plant) : null;
      burst('dust', 12, at(h?.x ?? px, h?.z ?? pz, 0.05), { ring: true, power: 0.8 });
      burst('wood', 5, at(h?.x ?? px, h?.z ?? pz, 0.15), { spread: Math.PI, power: 0.4 }); // 흙덩이
    } else {
      burst('dust', 10, at(px, pz, 0.08), { spread: Math.PI, power: 0.8 });
      burst('wood', 4, at(px, pz, 0.1), { spread: Math.PI, power: 0.5 }); // 흙덩이
    }
  } else if (action === 'angry') {
    // 화나서 발을 구르는 순간 발밑에 먼지가 퐁
    burst('dust', 8, at(char.x, char.z, 0.05), { ring: true, power: 0.7 });
  } else if (action === 'treeShake') {
    // 줄기를 잡은 순간: (내 캐릭터면) 서버에 흔들기를 알려 과일이 떨어지게 하고, 잎이 우수수
    const pend = char === me ? local.picked : null;
    if (pend?.shake !== undefined) { local.picked = null; room?.send('shake', pend.shake); }
    if (pend?.shakePlant !== undefined) { local.picked = null; room?.send('shakePlant', pend.shakePlant); }
    const shook = findFruit(char.x, char.z); // 잡은 나무가 흔들린다 (모든 나무 · 다른 학생이 흔들어도)
    if (shook) village.shakeTree(shook.pick, fx, fz, 0.7);
    burst('leaf', 9, at(char.x + fx * 1.0, char.z + fz * 1.0, 2.0), { spread: Math.PI, power: 0.8 });
  } else if (action === 'pocket') {
    // 떨어진 과일을 집는 순간: (내 캐릭터면) 서버에 알려 과일이 손에 맞춰 사라지고 가방에 들어간다
    const pend = char === me && local.picked?.grab !== undefined ? local.picked : null;
    if (pend) {
      local.picked = null;
      const f = drops.get(pend.grab)?.f;
      const many = drops.get(pend.grab)?.d?.n ?? 0; // 누가 여러 개를 한꺼번에 버린 것
      const w = WOOD_BY_ID[f] ?? STONE_BY_ID[f] ?? FOSSIL_BY_ID[f] ?? RELIC_BY_ID[f];
      const l = LOOT_BY_ID[f];
      room?.send('grab', pend.grab);
      if (l) toast(`${l.name} ${Math.max(1, many)}개 주웠어요!${seenLoot.has(f) ? '' : ` (${l.use})`}`), seenLoot.add(f); // 쓰임새는 이번 접속에서 처음 주울 때만
      else if (RUNE_BY_ID[f]) toast(`${eul(RUNE_BY_ID[f].name)} 주웠어요! 마법탑에서 무기에 속성을 부여할 수 있어요`);
      else if (many > 1) toast(`${eul(tossName(f))} ${many}개 주웠어요!`);
      else if (w) toast(`${eul(w.name)} 주웠어요! ${stars(w.rarity)} ${RARITY[w.rarity].name}`);
    }
    burst('sparkle', 8, at(char.x + fx * 0.45, char.z + fz * 0.45, 0.25), { spread: Math.PI });
  } else if (action === 'gather' && (char === me ? local.snowAct : room?.state.sg >= SNOW.need * 100 && nearFlower(char.x, char.z) < 0)) {
    // 눈 뭉치기 · 눈덩이 내려놓기 (꽃 꺾기와 같은 동작): 꽃 대신 눈가루가 날린다
    if (char === me) local.snowAct = false;
    burst('dust', 12, at(char.x + fx * 0.7, char.z + fz * 0.7, 0.2), { spread: Math.PI, power: 0.8 });
  } else if (action === 'gather') {
    const t = findTarget('none', char.x, char.z, lifeSpots) ?? { x: char.x + fx * 0.6, z: char.z + fz * 0.6 };
    if (char === me) { // 꺾은 꽃은 가방으로 (구덩이에 심을 수 있다)
      const i = nearFlower(char.x, char.z);
      if (i >= 0) {
        const id = flowerSpotItem(WORLD.flowers[i]);
        const it = MUSH_BY_ID[id] ?? FLOWER_BY_ID[id];
        if (bagRoom(bag, it.id, myBl) <= 0) toast(fullText(bag, it.id, it.name));
        else {
          room?.send('pickFlower', i); toast(MUSH_BY_ID[id] ? `${eul(it.name)} 땄어요!` : `${eul(it.name)} 꺾었어요!`);
          if (!MUSH_BY_ID[id]?.desert && !MUSH_BY_ID[id]?.mount) tutFlags[MUSH_BY_ID[id] ? (MUSH_BY_ID[id].swamp ? 'reed' : 'mush') : 'flower'] = true; // 메인 퀘스트: 꽃 꺾기 · 숲 버섯 · 늪 풀 (선인장 열매는 따로 세지 않는다)
          renderTut();
        }
      }
    }
    burst('petal', 7, at(t.x, t.z, 0.3), { spread: Math.PI, power: 0.8 });
    burst('sparkle', 8, at(t.x, t.z, 0.45), { spread: Math.PI });
  } else if (action === 'fish') {
    const t = findTarget('rod', char.x, char.z, lifeSpots) ?? { x: char.x + fx * 1.5, z: char.z + fz * 1.5 };
    burst('splash', 14, at(t.x, t.z, 0), { spread: Math.PI, floor: gy - 0.1 });
    burst('star', 6, at(t.x, t.z, 0.8), { spread: Math.PI, power: 0.6 });
  }
  if (gale || rc?.dash) { // 질풍베기·로그 8타: 지나온 길을 따라 바람 먼지가 인다
    const len = char === me && local.galeFrom ? Math.hypot(char.x - local.galeFrom[0], char.z - local.galeFrom[1]) : galeS?.dist ?? rc.dash;
    for (let d = 0.4; d < len; d += 0.7) burst('dust', 3, at(char.x - fx * d, char.z - fz * d, 0.1), { spread: Math.PI, power: 0.6 });
  }
  if (char === me && great?.kind === 'whirl') { // 대회전: 벨 때마다 마나가 들고, 다음에 벨 만큼 없으면 돌던 바퀴까지만
    const cost = Math.min(stats.mp, SKILLS.greatSpin.mpHit);
    stats.mp -= cost;
    mpSpent += cost;
  }
  if (whirl) { // 회전베기: 벨 때마다 발밑에서 바람 먼지가 둥글게 퍼진다
    burst('dust', 10, at(char.x, char.z, 0.1), { ring: true, power: 1.1 });
  }
  if (lunge) { // 대검 찌르기: 칼끝에서 앞으로 한 줄로 충격파가 뻗어 나가고, 발밑에서 먼지가 인다
    const T = SKILLS.greatThrust;
    for (let d = 0.9, i = 0; d <= T.reach; d += 0.45, i++) setTimeout(() => burst('sparkle', 3, at(char.x + fx * d, char.z + fz * d, 0.45), { spread: 0.5, power: 1.6 }), i * 25);
    burst('dust', 8, at(char.x, char.z, 0.1), { ring: true, power: 0.9 });
  }
  if (crash) { // 파쇄참: 땅이 갈라지며 돌 조각이 솟고, 흙빛 고리 하나가 충격파 넓이까지 퍼진다
    const C = SKILLS.greatCrash, p = [char.x + fx * C.ahead, char.z + fz * C.ahead];
    arrows.addBurst(makeCrack(char.x, gy, char.z, char.targetRot, C.reach, C.ahead, C.splashR));
    arrows.addBurst(makeCrashRing(...[p[0], gy, p[1]], C.splashR));
    burst('stone', 22, at(...p, 0.05), { ring: true, power: 1.5 });
    burst('dust', 26, at(...p, 0.1), { ring: true, power: 2 });
    for (let d = 0.5; d <= C.reach; d += 0.5) burst('stone', 3, at(char.x + fx * d, char.z + fz * d, 0.05), { spread: Math.PI, power: 1.1 }); // 칼이 내려온 줄을 따라
    if (char === me) hitShake = { t: 0, k: 1.1, time: 0.4 };
  }
  if (slam) { // 땅을 내리찍으면 돌 조각이 튄다 (먼지는 내지 않는다)
    burst('stone', 6, at(char.x + fx * 0.6, char.z + fz * 0.6, 0.05), { spread: Math.PI, power: 0.9 });
  }
  if (leap) { const p = [char.x + fx * 0.95, char.z + fz * 0.95]; burst('stone', 12, at(...p, 0.05), { ring: true, power: 1.2 }); burst('dust', 16, at(...p, 0.1), { ring: true, power: 1.4 }); } // 맞는 둘레로 퍼지는 흙먼지
  if (charge) { // 응징의 돌격: 맞은 몬스터를 앞으로 밀어붙인다 (기사 방패 밀치기처럼 화면마다. 내 뒤쪽 먼 점에서 밀어 옆으로 흩어지지 않게)
    const last = n === charge.hits;
    for (const m of hereMonsters()) { const p = m.root.position; if (m.shoveBy && inStrike(char.x, char.z, char.targetRot, p.x, p.z)) m.shoveBy(char.x - fx * 3, char.z - fz * 3, last ? charge.last : charge.push); }
    burst('dust', last ? 14 : 5, at(char.x + (last ? fx * 0.7 : 0), char.z + (last ? fz * 0.7 : 0), 0.1), last ? { ring: true, power: 1.2 } : { dir: [-fx, -fz], power: 0.8 }); // 박차는 발밑 먼지
    if (last) burst('stone', 8, at(char.x + fx * 0.8, char.z + fz * 0.8, 0.05), { spread: Math.PI, power: 1 });
  }
  if (maceN === 3) burst('stone', 8, at(char.x + fx * 0.8, char.z + fz * 0.8, 0.05), { spread: Math.PI, power: 1 }); // 메이스 3타: 땅을 쿵
  // 멈칫(히트스톱)은 무언가를 세게 때리는 동작(몽둥이·목검·도끼·곡괭이)에만: 잠자리채·낚시·채집·줍기에 넣으면 렉처럼 보인다
  if (char === me && (action === 'clubSmash' || action === 'chop' || action === 'mine')) FX.hitstop(hack ? (n === hack.hits ? 0.07 : 0) : crash ? 0.15 : lunge || leap ? 0.13 : charge ? (n === charge.hits ? 0.11 : 0.03) : maceN ? (maceN === 3 ? 0.11 : 0.08) : gale ? 0.07 : spinK ? 0.03 * (SKILLS.greatSpin.fast - spinK) / (SKILLS.greatSpin.fast - 1) : whirl ? 0.03 : strike ? 0.11 : slam ? 0.08 : 0.05); // 회전베기는 여러 번 베므로 짧게
}
Character.onHit = (char, action, n) => hitFx(char, action, n);

// 내 공격에 맞은 곤충을 서버에 알려 놀라 날아가게 한다. test(곤충 자리 {x, y, z}) 가 true 인 것 모두
// (화살은 날아가는 동안 매 순간 묻으므로, 한 번 알린 곤충은 다시 보내지 않는다)
const spookedBugs = new Set();
function spookBugs(test) {
  const ids = [...bugSpots].filter(([id, b]) => !spookedBugs.has(id) && test({ ...b, y: b.y + terrainH(b.x, b.z) })).map(([id]) => id); // 언덕이면 그만큼 높은 곳에 있다
  if (!ids.length || !room) return;
  for (const id of ids) spookedBugs.add(id);
  room.send('spook', ids);
}

// 날아가는 화살이 무언가에 맞았는지: 사람(쏜 사람 빼고) → 몬스터 순서. 맞았으면 true (화살은 사라진다)
const ARROW_HIT_R = 0.4; // 화살촉이 이만큼(m) 안으로 들어오면 맞음 (사람·몬스터 몸 둘레)
// 활쏘기 대결장: 화살촉이 이번에 지나간 길 a→b 에 먼저 닿은 상대 팀 친구 { sid, char, head, k } (쏜 사람 fromSid 와 다른 팀. 없으면 null)
// 그린 몸 그대로 (duel-hit.js): 엄폐물 밖으로 나온 곳만 화살이 닿는다 (엄폐물에 먼저 박히면 거기서 멈춘다)
function duelTouch(a, b, fromSid) {
  let best = null;
  for (const [sid, char] of [[room?.sessionId, me], ...[...others].map(([id, o]) => [id, o.char])]) {
    if (!char || !duel.foe(fromSid, sid) || Math.hypot(char.x - b.x, char.z - b.z) > 1.5) continue;
    const h = bodyHit(char.villager.rig, a, b);
    if (h && (!best || h.s < best.s)) best = { sid, char, ...h };
  }
  return best;
}
const sidOf = (char) => (char === me ? room?.sessionId : [...others].find(([, o]) => o.char === char)?.[0]);
function arrowHit(a, from, mine) {
  const { x, y, z } = a.tip;
  if (onArena && !a.bolt) { // 대결장: 맞으면 화살이 멈추고, 내 화살이면 서버에 알린다 (체력은 서버가 센다)
    const t = duelTouch(a.last ?? a.tip, a.tip, sidOf(from));
    if (!t) return false;
    if (t.bone) a.stickTo = { bone: t.bone, at: t.at }; // 맞은 몸 부위에 꽂혀 따라다닌다 (arrows.js stickBody)
    if (mine) {
      const k = Math.round(t.k * 100) / 100;
      room?.send('duelHit', [t.sid, a.power, t.head ? 1 : 0, k]);
      showDamage(duelDamage(a.power, t.head, k), t.head ? 2 : 1, t.char.x, t.char.groundY + 1.9, t.char.z);
      duel.hitMark(t.head);
      FX.burst('star', t.head ? 12 : 7, x, y, z, { floor: y - 1, dir: [a.dir.x, a.dir.z], spread: Math.PI, power: 0.8 });
    }
    return true;
  }
  // 화살·마법 볼이 곤충 곁을 스치면 놀라 날아간다 (곤충은 작아서 화살을 멈추지는 않는다)
  if (mine) spookBugs((b) => Math.hypot(b.x - x, b.y - y, b.z - z) < (a.bolt ? 0.6 : 0.5));
  if (a.bolt) return boltTouches(a, from); // 마법 볼은 닿기만 보고, 맞히는 것은 터질 때 둘레 모두 (boltBurst)
  if (a.boom) { const mon = boomTouch(a); if (mon) boomAt(a, mon); return !!mon; } // 애로우붐
  const bx = x - a.dir.x; // 날아온 쪽 (맞은 쪽이 그 반대로 밀리고, 그쪽을 돌아본다)
  const bz = z - a.dir.z;
  // 꿰뚫는 화살(활 강타)은 맞힌 대상을 기억해 두고 그대로 날아가, 꿰뚫는 횟수를 다 쓴 다음 대상에서 멈춘다
  const done = () => { if (a.pierce > 0) { a.pierce--; return false; } return true; };
  // 친구는 잠자리채로만 때릴 수 있어 화살은 사람을 지나간다
  const weapon = a.wave ? 'woodHarp' : a.star ? 'shuriken' : mine && (isBow(local.tool) || (a.cross && local.tool === CROSS)) ? TOOLS[local.tool] : 'bow'; // 장궁·석궁은 공격력·배수가 다르다
  const hard = a.cross ? JOB2.cross : null; // 석궁 단단한 볼트: 방어력 일부 무시 · 더 밀어냄
  const ael = mine ? myEl(weapon) : 'neutral'; // 무기에 부여한 속성
  const dmg = atkOf(mine, weapon, ael) * elemAtkOn(mine, ael, weapon) * a.dmg * (mine ? farMult(weapon, Math.hypot(x - a.sx, z - a.sz)) : 1); // 먼 과녁 (궁사)
  const R = a.wave?.r ?? ARROW_HIT_R; // 음파는 넓게 스친다
  let m = null;
  let k = 0;
  let em = 1;
  for (const mon of hereMonsters()) {
    if (a.struck.has(mon) || a.cast?.full(mon) || (a.only && mon !== a.only)) continue; // cast: 표창 난무 (한 마리가 맞을 만큼 다 맞았으면 지나친다)
    if (!mine && mon.id) { // 남의 화살이 함께 잡는 몬스터에 닿음: 화살만 멈추고, 피해는 쏜 학생이 보낸 값으로 (monHit)
      let touched = false;
      mon.tryHit(bx, bz, (mx, mz) => { touched ||= Math.hypot(mx - x, mz - z) < R; return false; });
      if (touched) { a.struck.add(mon); if (a.star && mon.root) a.stickTo = { bone: mon.root, mon: true }; return done(); } // 표창은 맞은 몬스터에 꽂힌다
      continue;
    }
    k = rollHit(mine, mon.stats);
    em = elemOn(mon, ael);
    const pierceDef = hard ? defCut((mon.stats?.def ?? 0) * (1 - hard.defIgnore)) / defCut(mon.stats?.def ?? 0) : 1; // 방어력을 defIgnore 만큼 덜 받는다
    m = mon.tryHit(bx, bz, (mx, mz) => Math.hypot(mx - x, mz - z) < R, mine, k * dmgRoll((mine ? ab : BASE_AB).spread) * dmg * em * pierceDef, hard ? hard.push : 1);
    if (m) { a.struck.add(mon); if (mine) { reportHit(mon, m, bx, bz, k, 0, 0, ael); if (a.cast ? a.cast.wear(a) : a.struck.size === 1 && !a.only && !a.free && !a.ghost) wearTool(weapon); if (weapon === 'huntBow' && !m.dead) petTarget(mon, m.x, m.z); } break; } // 꿰뚫는 화살도 한 발에 1만 닳음
  }
  if (!m) return false;
  const hitMon = [...a.struck].at(-1);
  if (a.star && hitMon?.root) a.stickTo = { bone: hitMon.root, mon: true }; // 표창은 화살과 달리 맞은 몬스터에 잠깐 꽂혀 함께 움직인다 (arrows.js stickBody)
  if (k) FX.hitStars(m.x, from.groundY + m.y, m.z, { crit: k > 1, power: a.dmg > 1 ? 1.25 : 1 }); // 센 화살은 더 멀리 튄다
  showDamage(m.dmg, k, m.x, from.groundY + m.y + 0.5, m.z, em, ael);
  if (mine && k && !a.ghost && (!a.cast || a.cast.stop(a))) FX.hitstop(a.dmg > 1 ? 0.08 : 0.04); // 표창 난무는 두 손이 한 번씩 뿌릴 때마다 한 번만 멈칫
  return done();
}
// 마법 볼이 사람·몬스터에 닿았는지만 본다 (몬스터는 맞는지 묻기만 하고 맞히지는 않는다: hits 가 늘 false)
function boltTouches(a, from) {
  const { x, y, z } = a.tip;
  let touched = false;
  for (const mon of hereMonsters()) mon.tryHit(x, z, (mx, mz) => { touched ||= Math.hypot(mx - x, mz - z) < ARROW_HIT_R * a.size; return false; });
  return touched;
}
// 조준선이 멈출 자리: 화살촉이 (x, y, z) 에 오면 무엇에 맞는지만 본다 (arrowHit 과 같은 둘레, 맞히지는 않음)
// 'monster' · 없으면 null (사람은 화살이 지나간다)
function arrowWouldHit(x, y, z) {
  if (onArena) return duelTouch(x, y, z, room?.sessionId) ? 'monster' : null; // 대결장: 상대에게 닿으면 빨간 조준선
  let touched = false;
  for (const mon of hereMonsters()) mon.tryHit(x, z, (mx, mz) => { touched ||= Math.hypot(mx - x, mz - z) < ARROW_HIT_R; return false; });
  return touched ? 'monster' : null;
}
// 마법 볼이 터진 자리 둘레(BOLT.splash) 안의 사람·몬스터가 모두 맞는다 (쏜 사람 빼고). 터진 자리에서 바깥으로 밀린다
// 기를 다 모아 쏜 큰 볼(a.size = BOLT.big)은 둘레도 피해도 그 배수만큼
// 파이어볼(a.fire = 터지는 둘레 m): 닿은 몬스터는 SKILLS.fireball.power 배, 둘레 a.fire m 안의 다른 몬스터는 splash 배, 모두 불 속성
// 화염술사가 맞힌 자리: 별 대신 작은 불티 (dx, dz 쪽으로 튄다)
const hitEmbers = (x, y, z, dx, dz, crit) => arrows.addBurst(makeEmbers(new THREE.Vector3(x, y, z), dx, dz, crit ? 24 : 16));
// 빙결술사가 맞힌 자리: 눈꽃과 얼음 부스러기
const hitFrost = (x, y, z, dx, dz, crit) => arrows.addBurst(makeFrostBits(new THREE.Vector3(x, y, z), dx, dz, crit ? 22 : 14));
function boltBurst(a, at) {
  const { from, mine } = a;
  // 파이어볼 · 플레임볼 (power·splash·el) · 아이스 애로우 (power·el·freeze: 터지지 않고 처음 닿은 몬스터 하나만, 빙결은 반드시)
  const fb = a.fire ? SKILLS[a.skill ?? 'fireball'] : a.skill === 'iceArrow' ? SKILLS.iceArrow : null;
  const R = (fb ? a.fire || 0 : BOLT.splash * a.size) * (from.wide ?? 1); // 다 모아 쏜 큰 볼은 터지는 둘레도 크다 · 열기를 배웠으면 더 넓게
  if (mine) spookBugs((b) => Math.hypot(b.x - at.x, b.y - at.y, b.z - at.z) < R + 0.3); // 터진 둘레의 곤충도 놀라 날아감
  const blaze = a.weapon === 'flameStaff', frost = a.weapon === 'frostBook', hot = !blaze && fb && a.fire; // 화염술사는 불길도 불티도 fire-nova.js 것으로
  if (a.skill === 'flameball') arrows.addBurst(makeBlazeBurst(at, R, LOW ? 1 : 0)); // 둥글게 부풀어 터지는 불덩이
  if (a.skill === 'iceArrow') arrows.addBurst(makeFrostBloom(at, LOW ? 1 : 0, a.look)); // 큰 얼음이 닿자마자 박살난다
  const star = (px, py, pz, dx, dz, crit) => (blaze ? hitEmbers(px, py, pz, dx, dz, crit) : frost ? hitFrost(px, py, pz, dx, dz, crit) : hot ? FX.burst('flame', 8, px, py, pz, { floor: py - 1, dir: [dx, dz], spread: Math.PI, power: 0.8 }) : FX.hitStars(px, py, pz, { crit }));
  if (hot) FX.burst('flame', 22, at.x, at.y, at.z, { floor: at.y - 1, spread: Math.PI, power: 1.6 }); // 화염 폭발 불꽃 (넓게 터질수록 많이·멀리)
  // 파이어볼에 곧바로 닿은 몬스터 (닿았는지만 묻는다)
  let direct = null;
  if (fb) for (const mon of hereMonsters()) {
    let touched = false;
    mon.tryHit(at.x, at.z, (mx, mz) => { touched ||= Math.hypot(mx - at.x, mz - at.z) < ARROW_HIT_R * Math.max(1.6, a.size); return false; }); // 닿은 둘레(boltTouches)보다 좁으면 터지고도 피해가 없다
    if (touched) { direct = mon; break; }
  }
  let any = false;
  let wore = false;
  const wpn = a.weapon ?? 'staff'; // 쏜 무기 (나무 스태프면 그 세기·내구도)
  for (const mon of hereMonsters()) {
    if (!mine && mon.id) continue; // 남의 마법 볼: 함께 잡는 몬스터는 쏜 학생이 보낸 피해로 (monHit)
    if (fb && !fb.splash && mon !== direct) continue; // 아이스 애로우: 곧바로 맞은 몬스터만
    const k = rollHit(mine, mon.stats);
    const bel = fb?.el ?? (mine ? myEl(wpn) : 'neutral'), em = elemOn(mon, bel); // 마법 볼은 무기에 부여한 속성, 파이어볼은 불
    const mult = fb ? (mon === direct ? fb.power : fb.splash) : a.size;
    const m = mon.tryHit(at.x, at.z, (mx, mz) => mon === direct || Math.hypot(mx - at.x, mz - at.z) < R, mine, mult * em * elemAtkOn(mine, bel, wpn) * k * dmgRoll((mine ? ab : BASE_AB).spread) * atkOf(mine, wpn, bel));
    if (m && mine) { reportHit(mon, m, at.x, at.z, k, 0, tryBurn(mon, m, k, bel, wpn), bel, tryFreeze(mon, m, k, bel, !!fb?.freeze)); if (!wore) { wore = true; wearTool(wpn); } } // 한 번 터질 때 1만 닳음 · 화염술사: 불 속성으로 맞히면 화상
    if (m) { any ||= k > 0; if (k) star(m.x, from.groundY + m.y, m.z, m.x - at.x, m.z - at.z, k > 1); showDamage(m.dmg, k, m.x, from.groundY + m.y + 0.5, m.z, em, bel); } // 숫자 색도 그 속성 (화염술사 기본 공격은 불)
  }
  if (fb && mine) FX.hitstop(any ? 0.09 : 0.03);
  else if (any && mine) FX.hitstop(0.04);
}
// 불꽃 폭발 (화염술사 Lv 35): 땅을 찍은 순간 둘레 radius m 의 몬스터가 모두 맞고 바깥으로 밀려난다
function fireNova(char) {
  const S = SKILLS.fireNova, mine = char === me, { x, z } = char;
  const y = char.groundY, R = S.radius * (char.wide ?? 1); // 열기를 배웠으면 더 넓게
  arrows.addBurst(makeFireNova(new THREE.Vector3(x, y - curveDrop(x, z), z), R, LOW ? 1 : 0));
  FX.burst('dust', 18, x, y + 0.05, z, { floor: y, ring: true, power: 1.8 });
  if (mine) spookBugs((b) => Math.hypot(b.x - x, b.z - z) < R);
  const near = (mx, mz) => Math.hypot(mx - x, mz - z) < R;
  let any = false;
  for (const mon of hereMonsters()) {
    if (!mine && mon.id) { // 남이 터뜨림: 피해는 그 학생이 보낸 것(monHit)으로, 밀려나는 것만 같이 (맡은 화면이 자리를 정한다)
      if (near(mon.root.position.x, mon.root.position.z)) mon.shoveBy?.(x, z, S.push);
      continue;
    }
    const k = rollHit(mine, mon.stats), em = elemOn(mon, S.el);
    const m = mon.tryHit(x, z, near, mine, S.power * em * elemAtkOn(mine, S.el) * k * dmgRoll((mine ? ab : BASE_AB).spread) * atkOf(mine, 'flameStaff', S.el));
    if (!m) continue;
    if (k) { mon.shoveBy?.(x, z, S.push); hitEmbers(m.x, y + m.y, m.z, m.x - x, m.z - z, k > 1); }
    if (mine) reportHit(mon, m, x, z, k, 0, tryBurn(mon, m, k, S.el, 'flameStaff'), S.el);
    if (mine && !any) wearTool('flameStaff'); // 한 번 터질 때 1만 닳음
    any = true;
    showDamage(m.dmg, k, m.x, y + m.y + 0.5, m.z, em, S.el);
  }
  if (mine) FX.hitstop(any ? 0.09 : 0.03);
}
// ── Lv 40 마법사 스킬이 함께 쓰는 것 ── 살아 있는 몬스터 [{ mon, x, y, z, r }] (y 몸 가운데 높이 · r 몸 반지름)
function liveMons() {
  const out = [];
  for (const mon of hereMonsters()) mon.tryHit(0, 0, (mx, mz, ball) => {
    if (!ball && mon.root.visible) { const c = monCenter(mon, new THREE.Vector3()); out.push({ mon, x: mx, y: c.y, z: mz, r: monMid.get(mon).r }); }
    return false;
  });
  return out;
}
// ── 플레어 (화염술사 Lv 40, SKILLS.flare) ── 흩뿌리는 순간: 스태프를 휘두른 머리 앞에서 불꽃이 흩어진다 (움직임은 flare.js)
const flares = createFlares(scene, { targets: liveMons, burst: flareBurst });
function castFlare(char) {
  const r = char.targetRot ?? char.root.rotation.y, p = char.root.position;
  flares.cast(char, char === me, new THREE.Vector3(p.x + Math.sin(r) * 0.45, p.y + 1.7, p.z + Math.cos(r) * 0.45), r);
  FX.burst('flame', 10, p.x + Math.sin(r) * 0.45, p.y + 1.7, p.z + Math.cos(r) * 0.45, { floor: p.y, spread: Math.PI, power: 1.2 });
}
// 불꽃 하나가 터졌다: 쫓아간 적(direct)은 power 배, 터진 자리 둘레의 다른 적은 splash 배. 불 속성이라 화상도 굴린다
function flareBurst(f, direct) {
  const S = SKILLS.flare, { char, mine, pos: at } = f, el = S.el, R = S.radius * (char.wide ?? 1);
  arrows.addBurst(makeFirePop(at, R));
  let any = false;
  for (const mon of hereMonsters()) {
    if (!mine && mon.id) continue; // 남의 불꽃: 함께 잡는 몬스터는 뿌린 학생이 보낸 피해로 (monHit)
    const k = rollHit(mine, mon.stats), em = elemOn(mon, el);
    const m = mon.tryHit(at.x, at.z, (mx, mz) => mon === direct || Math.hypot(mx - at.x, mz - at.z) < R, mine,
      (mon === direct ? S.power : S.splash) * em * elemAtkOn(mine, el, 'flameStaff') * k * dmgRoll((mine ? ab : BASE_AB).spread) * atkOf(mine, 'flameStaff', el), 0.3);
    if (!m) continue;
    if (mine) {
      reportHit(mon, m, at.x, at.z, k, 0, tryBurn(mon, m, k, el, 'flameStaff'), el);
      if (!f.cast.wore) { f.cast.wore = true; wearTool('flameStaff'); } // 한 번 쓸 때 1만 닳음
    }
    any ||= k > 0;
    if (k) hitEmbers(m.x, char.groundY + m.y, m.z, m.x - at.x, m.z - at.z, k > 1);
    showDamage(m.dmg, k, m.x, char.groundY + m.y + 0.5, m.z, em, el);
  }
  if (mine && any) FX.hitstop(0.012);
}
// ── 아이스 니들 (빙결술사 Lv 40, SKILLS.iceNeedle) ── 가시 그림은 ice-needle.js, 때는 needle-time.js
const NEEDLE_AIM = 0.5; // 보는 쪽에서 이만큼(cos, 60°) 안의 적만 표적으로
// 보는 쪽 range m 안의 가장 가까운 적 (바로 곁의 적은 어느 쪽이든)
function frontTarget(char, range, aim = NEEDLE_AIM) {
  const rot = char.targetRot ?? char.root.rotation.y, fx = Math.sin(rot), fz = Math.cos(rot);
  let best = null, bd = range;
  for (const t of liveMons()) {
    const dx = t.x - char.x, dz = t.z - char.z, d = Math.hypot(dx, dz);
    if (d < bd && (d < 0.8 || (dx * fx + dz * fz) / d >= aim)) { best = t; bd = d; }
  }
  return best;
}
const needles = createNeedles(scene, {
  born: (p) => arrows.addBurst(makeFrostBits(p, 0, 0, 4)),
  hit: needleHit,
  shatter: (p) => arrows.addBurst(makeFrostBits(p, 0, 0, 7)),
});
const needleMark = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.85 })); // 내 표적 머리 위 얼음 표시
needleMark.visible = false;
scene.add(needleMark);
// 매 장면: 가시를 불러내는 캐릭터마다 표적을 챙긴다 (쓰러지면 가까운 다른 적으로). 내 몸은 저절로 표적 쪽을 본다
function needleStep(dt) {
  const S = SKILLS.iceNeedle, casting = [];
  let all = null, mark = null;
  for (const char of [me, ...[...others.values()].map((o) => o.char)]) {
    if (!char) continue;
    if (char.anim !== ANIM.ICE_NEEDLE || char.current !== 'bookNeedle' || !char.root.visible) { char.needleSec = Infinity; continue; }
    all ??= liveMons();
    if (char !== me && char.actSec < (char.needleSec ?? Infinity)) char.needleMon = frontTarget(char, S.range)?.mon ?? null; // 친구가 새로 썼다: 같은 규칙으로 표적을 고른다
    char.needleSec = char.actSec;
    let t = all.find((o) => o.mon === char.needleMon) ?? null;
    if (!t && char.actSec < NEEDLE_T.fire) { t = nearestTarget(all, char.x, char.z, S.range); char.needleMon = t?.mon ?? null; }
    if (char === me && t && char.actSec < NEEDLE_T.fire) { me.setPose(me.x, me.z, Math.atan2(t.x - me.x, t.z - me.z)); mark = t; }
    casting.push({ char, mine: char === me, sec: char.actSec, rot: char.targetRot ?? char.root.rotation.y, target: t });
  }
  needleMark.visible = !!mark;
  if (mark) { needleMark.position.set(mark.x, mark.y + mark.r + 0.75 + Math.sin(performance.now() / 160) * 0.05, mark.z); needleMark.rotation.y += dt * 4; }
  if (casting.length || needles.count) needles.update(dt, casting, (mon) => (all ??= liveMons()).find((o) => o.mon === mon) ?? null);
}
// 가시 하나가 표적에 꽂혔다 (i: 몇 번째). 빙결은 여섯 개를 통틀어 한 번만 굴린다 (가시마다 굴리면 아이스 애로우의 '꼭 얼림'이 묻힌다)
function needleHit(vo, t, at, i) {
  const S = SKILLS.iceNeedle, el = S.el, { mon } = t;
  arrows.addBurst(makeFrostBits(at, t.x - vo.char.x, t.z - vo.char.z, 8));
  if (!vo.mine) return; // 남의 가시: 그림만 (피해는 그 학생이 보낸다)
  const k = rollHit(true, mon.stats), em = elemOn(mon, el);
  const m = mon.tryHit(me.x, me.z, () => true, true, S.power * em * elemAtkOn(true, el, 'frostBook') * k * dmgRoll(ab.spread) * atkOf(true, 'frostBook', el), 0.12);
  if (!m) return;
  let frz = 0;
  if (k && !vo.rolled && !m.dead) { vo.rolled = true; frz = tryFreeze(mon, m, k, el); }
  reportHit(mon, m, me.x, me.z, k, 0, 0, el, frz);
  if (!vo.wore) { vo.wore = true; wearTool('frostBook'); } // 한 번 쓸 때 1만 닳음
  showDamage(m.dmg, k, m.x, mon.root.position.y + m.y + 0.5 + i * 0.1, m.z, em, el);
  FX.hitstop(0.01);
}
// ── 테슬라볼 (전격술사 Lv 40, SKILLS.teslaBall) ── 구체의 움직임은 tesla-ball.js
const teslaBalls = createTeslaBalls(scene, { tick: teslaTick, end: (b) => zaps.sparks(b.pos.x, b.pos.y, b.pos.z, { n: 9, floor: b.floor, power: 1.2 }) });
function castTesla(char) {
  const S = SKILLS.teslaBall, r = char.targetRot ?? char.root.rotation.y, p = char.root.position;
  teslaBalls.cast(char, char === me, new THREE.Vector3(p.x + Math.sin(r) * S.ahead, p.y + 1.25, p.z + Math.cos(r) * S.ahead), p.y);
}
// 구체가 한 번 지진다: 범위 안의 적(near) 모두. 감전도 그때마다 굴리고, 감전된 적은 더 아프다
function teslaTick(b, near) {
  const S = SKILLS.teslaBall, el = S.el, now = performance.now();
  b.arcs = near.map((t) => ({ mon: t.mon, until: now + 190 })); // 뻗는 번개 줄기 (모든 화면)
  if (!b.mine) return; // 남의 구체: 그림만
  for (const { mon } of near) {
    const k = rollHit(true, mon.stats), em = elemOn(mon, el);
    const m = mon.tryHit(b.pos.x, b.pos.z, () => true, true, S.power * shockMult(mon, el) * em * elemAtkOn(true, el, 'stormBand') * k * dmgRoll(ab.spread) * atkOf(true, 'stormBand', el), 0);
    if (!m) continue;
    reportHit(mon, m, b.pos.x, b.pos.z, k, 0, 0, el, 0, tryShock(mon, m, k, el));
    if (!b.wore) { b.wore = true; wearTool('stormBand'); } // 한 번 쓸 때 1만 닳음
    if (k) zaps.sparks(m.x, mon.root.position.y + m.y, m.z, { n: 3, floor: mon.root.position.y, crit: k > 1 });
    showDamage(m.dmg, k, m.x, mon.root.position.y + m.y + 0.5, m.z, em, el);
  }
}
const teslaV = new THREE.Vector3();
// 매 장면: 구체를 움직이고, 둘레로 튀는 가는 번개와 지질 때 뻗는 줄기를 그린다
function teslaStep(dt) {
  if (!teslaBalls.count) return;
  const now = performance.now();
  teslaBalls.update(dt, liveMons(), (b) => { // 불러낸 사람이 쓰러지거나, 팔찌를 내려놓거나, 멀리 가면 사라진다
    const c = b.char, tool = c === me ? local.tool : c.tool;
    return !!c.root?.parent && c.root.visible && c.anim !== ANIM.FAINT && TOOLS[tool] === 'stormBand' && Math.hypot(c.x - b.pos.x, c.z - b.pos.z) < 60;
  });
  let i = 0;
  for (const b of teslaBalls.list()) {
    const key = `tb${i++}`;
    if (now >= (b.crackAt ?? 0)) {
      b.crackAt = now + 70;
      b.crack = Array.from({ length: LOW ? 2 : 3 }, () => { const a = Math.random() * 6.283, r = 0.45 + Math.random() * 0.3; return new THREE.Vector3(Math.cos(a) * r, (Math.random() - 0.5) * r * 1.2, Math.sin(a) * r); });
    }
    b.crack.forEach((o, k) => zaps.set(`${key}c${k}`, [b.pos.clone(), b.pos.clone().addScaledVector(o, 0.55), b.pos.clone().add(o)], { w: 0.45, dots: false }));
    b.arcs.forEach((a, k) => {
      if (a.until < now || a.mon.gone) return;
      const p = monCenter(a.mon, teslaV);
      zaps.set(`${key}a${k}`, [b.pos.clone(), b.pos.clone().lerp(p, 0.5).add(new THREE.Vector3(0, 0.18, 0)), p.clone()], { w: 0.8, dots: false, alpha: Math.min(1, (a.until - now) / 120) });
    });
  }
}
// 아이스스톰 (빙결술사 Lv 35): n 1 은 폭풍을 피우는 때, 그 뒤로 SKILLS.iceStorm.gap 초마다 둘레 radius m 의 몬스터가 모두 맞는다 (밀리지 않는다: 장판 밖으로 나가지 않게)
const storms = new WeakSet(); // 지금 폭풍이 도는 캐릭터 (도중에 보이기 시작한 친구도 다음 맞히는 때에 피운다)
const stormHits = new Map(); // 내 폭풍: 몬스터 → 얼기까지 맞은 횟수 (보스는 한 번 언 뒤 -Infinity: 이번에는 더 얼지 않는다)
function iceStorm(char, n) {
  const S = SKILLS.iceStorm, mine = char === me;
  if (mine && n === 1) stormHits.clear();
  if (!storms.has(char)) {
    storms.add(char);
    const alive = () => { const on = char.anim === ANIM.ICE_STORM && !!char.root.parent && char.root.visible; if (!on) storms.delete(char); return on; };
    arrows.addBurst(makeIceStorm(() => ({ x: char.root.position.x, y: char.groundY, z: char.root.position.z }), alive, S.radius, LOW ? 1 : 0));
  }
  if (n === 1) return;
  const { x, z } = char, y = char.groundY;
  if (mine) {
    const cost = Math.min(stats.mp, S.mpHit);
    stats.mp -= cost;
    mpSpent += cost;
    spookBugs((b) => Math.hypot(b.x - x, b.z - z) < S.radius);
  }
  const near = (mx, mz) => Math.hypot(mx - x, mz - z) < S.radius;
  let any = false;
  for (const mon of hereMonsters()) {
    if (!mine && mon.id) continue; // 남의 폭풍: 함께 잡는 몬스터는 그 학생이 보낸 피해로 (monHit)
    const was = !!mon.frozen, k = rollHit(mine, mon.stats), em = elemOn(mon, S.el);
    const m = mon.tryHit(x, z, near, mine, S.power * em * elemAtkOn(mine, S.el) * k * dmgRoll((mine ? ab : BASE_AB).spread) * atkOf(mine, 'frostBook', S.el), 0);
    if (!m) continue;
    if (k) hitFrost(m.x, y + m.y, m.z, m.x - x, m.z - z, k > 1);
    if (mine) {
      let frz = 0;
      if (k && !was && !m.dead) {
        const c = (stormHits.get(mon) ?? 0) + 1;
        if (c >= S.stack) frz = tryFreeze(mon, m, k, S.el, true);
        stormHits.set(mon, c < S.stack ? c : BOSS_KINDS.has(m.kind) ? -Infinity : 0);
      }
      reportHit(mon, m, x, z, k, 0, 0, S.el, frz);
      if (!any) wearTool('frostBook'); // 한 번 맞힐 때 1만 닳음
    }
    any = true;
    showDamage(m.dmg, k, m.x, y + m.y + 0.5, m.z, em, S.el);
  }
}
// 화살·볼트·표창·기본 마법 볼 유도 (얼마나 휘는지는 arrows.js seekOf): 날아가는 줄에서 옆으로 SEEK.side m 안에 있는, 앞 SEEK.range m 안의 가장 가까운 몬스터 (살짝 빗나간 것을 맞게)
// 각도가 아니라 줄에서 떨어진 거리로 고른다: 가까이 와서 옆에 있는 몬스터를 보고 갑자기 꺾이지 않게
const SEEK = { range: 8, side: 1.4 };
const seekAt = { x: 0, z: 0 };
function boltSeek(a) {
  if (onArena || a.skill === 'buckshot') return null; // 벅샷은 흩어진 채 곧게
  const dir = Math.atan2(a.vel.x, a.vel.z);
  const S = a.homing ?? a.sure ?? SEEK; // 백발백중 화살 · 표창 숙련을 배운 닌자의 표창은 더 멀리·넓게 찾는다
  let best = S.range;
  let found = false;
  for (const mon of hereMonsters()) if (!a.struck.has(mon)) mon.tryHit(a.pos.x, a.pos.z, (mx, mz) => {
    const ahead = (mx - a.pos.x) * Math.sin(dir) + (mz - a.pos.z) * Math.cos(dir); // 날아가는 줄을 따라 앞으로
    const side = Math.abs((mx - a.pos.x) * Math.cos(dir) - (mz - a.pos.z) * Math.sin(dir)); // 줄에서 옆으로
    if (ahead > 0.5 && ahead < best && side < S.side) { best = ahead; seekAt.x = mx; seekAt.z = mz; found = true; }
    return false; // 묻기만 (맞히지 않음)
  });
  return found ? seekAt : null;
}
const arrows = createArrows(scene, arrowHit, boltBurst, coverRay, boltSeek, sureTrail);
const starStorm = createStarStorm(scene, arrowHit); // 표창 난무 (닌자 Lv 35)
const slashMarks = createSlashMarks(scene); // 난도질 (로그 Lv 40) 베기 자국
let hackWore = false; // 이번 난도질에서 무기가 이미 닳았나 (hitFx)
// 분신 (닌자 Lv 40, ninja-clone.js): 나타나고 사라질 때 연기
const ninjaClones = createNinjaClones(scene, (x, z, gy) => {
  FX.burst('dust', 22, x, gy + 0.45, z, { floor: gy, ring: true, power: 1.1 });
  FX.burst('dust', 12, x, gy + 1.1, z, { floor: gy, power: 0.7 });
});
// ── 전격 (전격술사 기본 공격 · ZAP) ──
// 앞쪽(ZAP.aim) ZAP.range m 안의 가장 가까운 몬스터 → 거기서 ZAP.chainR m 안의 다른 몬스터로 ZAP.chain 마리까지 전류가 흐른다 (지금은 0: 대상 하나만)
// 돌려줌: [{ mon, x, z }] (처음 맞은 몬스터부터). 친구 화면도 같은 셈으로 번개 줄기만 그린다
const zaps = createZaps(scene);
function zapTargets(char) {
  const rot = char.targetRot ?? char.root.rotation.y, fx = Math.sin(rot), fz = Math.cos(rot);
  const all = [];
  for (const mon of hereMonsters()) mon.tryHit(0, 0, (mx, mz, ball) => { if (!ball) all.push({ mon, x: mx, z: mz }); return false; }); // 살아 있는 몬스터 자리만 묻는다
  let best = null, bd = ZAP.range;
  for (const t of all) {
    const dx = t.x - char.x, dz = t.z - char.z, d = Math.hypot(dx, dz);
    if (d < bd && (d < 0.8 || (dx * fx + dz * fz) / d >= ZAP.aim)) { best = t; bd = d; }
  }
  if (!best) return [];
  const out = [best];
  while (out.length <= ZAP.chain) {
    const last = out.at(-1);
    let nx = null, nd = ZAP.chainR;
    for (const t of all) {
      if (out.includes(t)) continue;
      const d = Math.hypot(t.x - last.x, t.z - last.z);
      if (d < nd) { nx = t; nd = d; }
    }
    if (!nx) break;
    out.push(nx);
  }
  return out;
}
// 한 번 지지기 (ZAP.tick 초마다): 처음 맞은 몬스터는 ZAP.power, 흘러간 몬스터는 그 ZAP.chainMult 배. 전기 속성 · 감전되면 더 아프다
function zapHit() {
  const tg = zapTargets(me);
  let any = false;
  tg.forEach(({ mon }, i) => {
    const el = myEl();
    const k = rollHit(true, mon.stats);
    const em = elemOn(mon, el);
    const mult = ZAP.power * (i ? ZAP.chainMult : 1) * shockMult(mon, el);
    const m = mon.tryHit(me.x, me.z, () => true, true, mult * em * elemAtkOn(true, el) * k * dmgRoll(ab.spread) * atkOf(true, 'stormBand', el), 0.1); // 거의 밀지 않는다 (밀려나면 번개가 끊기니)
    if (!m) return;
    reportHit(mon, m, me.x, me.z, k, 0, 0, el, 0, tryShock(mon, m, k, el));
    any ||= k > 0;
    if (k) zaps.sparks(m.x, me.groundY + m.y, m.z, { floor: me.groundY, crit: k > 1 });
    showDamage(m.dmg, k, m.x, me.groundY + m.y + 0.5, m.z, em, el);
  });
  if (tg.length && local.zapT - local.zapWorn >= 1) { local.zapWorn = local.zapT; wearTool('stormBand'); } // 1초에 한 번 닳는다
  if (any) FX.hitstop(0.015);
}
// ── 닌자 (도적 2차, JOB2.ninja): 표창 던지기 · 특성 그림자(회피율 · 피한 뒤 다음 표창 세게) ──
const ninja = { starAt: -1e9 }; // starAt: 마지막으로 던지기 시작한 때(ms)
const ninjaOn = () => myJ2 === 'ninja' && local.tool === SHURI;
// 내 회피치: 능력치(스텟·패시브 그림자 몸놀림·방어구) + 닌자 그림자 (dodgeChance)
const myAvoid = () => ab.avoid * (ninjaOn() ? JOB2.ninja.avoidMul : 1);
// 내 회피치: 능력치(스텟·패시브 그림자 몸놀림·방어구) + 닌자 그림자
// 표창이 날아간다: i 몇 번째 던지기(0~2). 모두 오른손에서 한 장 (3타는 더 빠르고 세게). 내 표창은 그림자로 세졌으면 그 배수 (한 번 쓰면 풀림)
// 점프·2단 도약 공격이 표창을 아래로 기울이는 각 (약 29°·37°: 발밑이 아니라 앞쪽에 꽂히게)
const STAR_AIR_PITCH = { starAir: 0.5, starAir2: 0.65 };
function starThrow(char, i, pitch = 0, roll = null) {
  const N = JOB2.ninja, t = N.throws[i];
  const owner = char.cloneOf ?? char, ghost = owner !== char; // 분신이 던진 표창은 주인 것 (피해는 분신 비율만큼)
  const mine = owner === me;
  const cnt = t.n; // 표창은 단도와 한 세트 무기: 따로 세지 않고 맞힐 때 무기 내구도만 닳는다
  const dmg = t.power * (ghost && mine ? ninjaClones.rate(owner) : 1);
  // 표창 숙련 (Lv 40): 더 멀리서 찾아 크게 휜다 (친구 화면에서도 같은 길로 보이게 던진 사람이 배웠는지를 본다)
  const homing = !onArena && knowsOn('starMastery', owner, mine ? null : room?.state.players.get(sidOf(owner))) ? SKILLS.starMastery.seek : null;
  for (let j = 0; j < cnt; j++) {
    const yaw = char.targetRot + (cnt > 1 ? (j - (cnt - 1) / 2) * (t.fan ?? 0) : 0);
    arrows.shoot(char, mine, 0, false, 1, { star: true, roll: roll ?? t.roll ?? 0, straight: true, dmg, homing, ghost, shade: ghost ? SKILLS.clone.shade : 0, speed: N.speed * (t.speed ?? 1), dir: new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)) });
  }
}
// ── 분신 (닌자 Lv 40, SKILLS.clone · ninja-clone.js) ──
// char.cloneUntil 까지 등 뒤에서 그림자 분신이 따라 한다. 친구 화면에서도 보이게 인을 맺는 동작(hitFx)에서 부른다
// 피해 비율은 부르는 순간의 내 표창 공격력으로 정해 끝까지 간다 (cloneRate: 축복·용기의 노래를 받고 부르면 그만큼 높다)
function startClone(char) {
  const mine = char === me;
  const p = room?.state.players.get(sidOf(char));
  const rate = mine ? cloneRate(atkOf(true, 'shuriken')) : 1;
  char.cloneUntil = performance.now() + SKILLS.clone.dur * 1000;
  ninjaClones.start(char, { color: p?.color ?? char.colorIndex, look: parseLook(p?.look), rate });
  if (mine) toast(`분신! ${SKILLS.clone.dur}초 동안 내 피해의 ${Math.round(rate * 100)}%로 따라 공격해요`);
}
// 분신이 따라 한 동작의 '맞는 순간': 표창 던지기(기본 1~3타 · 점프 공격 · 표창 난무)와 단도 베기(대시 · 트리플 점프 공격)만 따라 한다
// 내 분신이 맞힌 것은 내 것으로 센다 (피해 × 분신 비율 · 치명타는 따로 굴린다 · 마나·내구도는 쓰지 않는다). 친구의 분신은 모습만
function cloneHit(char, action, n) {
  const owner = char.cloneOf, mine = owner === me;
  if (!char.root.visible || onArena) return;
  if (/^starThrow[123]$/.test(action)) starThrow(char, Number(action.at(-1)) - 1);
  else if (action === 'starAir' || action === 'starAir2') starThrow(char, 0, STAR_AIR_PITCH[action], Math.PI / 2);
  else if (action === 'starStorm') starStorm.throw(char, mine, n - 1, mine ? ninjaClones.rate(owner) : 1, true);
  else if (mine && (action === 'ninjaDash' || action === 'ninjaDive')) cloneSlash(char, ROGUE_COMBO[action]);
}
// 분신의 단도 베기: 분신이 내달린 길을 같은 폭으로 벤다 (JOB2.ninja.dash · dive)
// 분신은 주인보다 behind m 뒤에서 달리므로 그만큼 앞까지 벤다 (주인이 벤 길 끝의 몬스터를 분신만 놓치지 않게)
function cloneSlash(char, rc) {
  const rate = ninjaClones.rate(me), rot = char.targetRot, el = myEl('shuriken'), gy = char.groundY;
  const ahead = SKILLS.clone.behind, ex = char.x + Math.sin(rot) * ahead, ez = char.z + Math.cos(rot) * ahead;
  for (const m of hereMonsters()) {
    const k = rollHit(true, m.stats), em = elemOn(m, el);
    const h = m.tryHit(char.x, char.z, (bx, bz) => inGale(ex, ez, rot, bx, bz, rc.dash + ahead, rc.width), true, k * dmgRoll(ab.spread) * atkOf(true, 'shuriken', el) * rc.power * em * elemAtkOn(true, el, 'shuriken') * rate);
    if (!h) continue;
    reportHit(m, h, char.x, char.z, k, 0, 0, el);
    if (k) FX.hitStars(h.x, gy + h.y, h.z, { floor: gy, crit: k > 1 });
    showDamage(h.dmg, k, h.x, gy + h.y + 0.5, h.z, em, el);
  }
}
// ── 로그 (도적 2차, JOB2.rogue): 단도로 빠르게 베기 · 질풍(걷기·베기 빠르기) · 가속 · 쾌속 ──
const rogue = { stack: 0, lastHit: -1e9 }; // 가속: 쌓인 수 · 마지막으로 맞힌 때(ms)
const rogueOn = () => myJ2 === 'rogue' && TOOLS[local.tool] === 'windDagger';
const hasteOn = (char) => (char.hasteUntil ?? 0) > performance.now(); // 쾌속 중 (char 마다: 친구 화면에서도 보이게 hitFx 가 붙인다)
function rogueHit() {
  if (!rogueOn()) return;
  const H = JOB2.rogue.haste;
  rogue.stack = Math.min(Math.round(H.max / H.step), rogue.stack + 1);
  rogue.lastHit = performance.now();
}
// 가속 몫 (0 ~ haste.max): gap 초 동안 못 맞히면 풀린다 (쾌속 중에는 가득 찬 채로)
function rogueHasteK(now) {
  const H = JOB2.rogue.haste;
  if (hasteOn(me)) return H.max;
  if (now - rogue.lastHit > H.gap * 1000) rogue.stack = 0;
  return rogue.stack * H.step;
}
// 베는 빠르기 배수: 단도 swing × (1 + 질풍 + 가속 + 쾌속) · 친구는 쌓인 가속을 모르니 질풍(+쾌속)만
function rogueSpeed(char, j2, tool, now) {
  if (j2 !== 'rogue' || TOOLS[tool] !== 'windDagger') return 1;
  const R = JOB2.rogue;
  return R.swing * (1 + (R.aspd - 1) + (char === me ? rogueHasteK(now) : 0) + (hasteOn(char) ? SKILLS.haste.aspd : 0));
}
// 관성 (로그 Lv 40, SKILLS.inertia): 지금 단도의 공격 속도가 오른 몫(질풍 + 가속 + 쾌속, 거기에 노래 배수. 단도 기본 빠르기 swing 은 빼고)만큼 공격력이 오른다
// 돌려줌: 공격력에 더해지는 몫 (0.14 = +14%). 단도를 든 로그만 · 대결장·경주장에서는 안 듣는다
const inertiaNow = (now = performance.now()) => (rogueOn() && !onArena && !onRace && knowsSkill('inertia')
  ? inertiaOf((1 + (JOB2.rogue.aspd - 1) + rogueHasteK(now) + (hasteOn(me) ? SKILLS.haste.aspd : 0)) * songTempo() - 1) : 0);
// ── 쌍검사 흐름 · 신속 (dual.js) ── 신속은 char.swiftnessUntil 까지 (친구 화면에서도 보이게 hitFx 가 붙인다)
const dualOn = () => myJ2 === 'dual' && TOOLS[local.tool] === 'twinSword';
const swiftnessOn = (char) => (char.swiftnessUntil ?? 0) > performance.now();
// 기본 공격 빠르기 배수: 친구가 쌓은 흐름은 모르니 신속만
const dualSpeed = (char, j2, tool, now) => (j2 === 'dual' && TOOLS[tool] === 'twinSword' && !onArena && !onRace ? dualSwing(char === me ? flow.k(now) : 0, swiftnessOn(char)) : 1);
function startSwiftness(char) {
  char.swiftnessUntil = performance.now() + SKILLS.swiftness.dur * 1000;
  if (!char.root.visible) return;
  FX.burst('warp_grass', 18, char.x, char.groundY + 0.05, char.z, { floor: char.groundY, ring: true, power: 1 });
  FX.burst('sparkle', 10, char.x, char.groundY + 1.1, char.z, { floor: char.groundY, spread: Math.PI, power: 0.8 }); // 두 칼이 긁히며 튀는 불똥
}
// 쾌속: 걷는 빠르기 (질풍 +15% 는 JOB2_TOOL.move). 신속의 노래와는 큰 쪽 하나만 듣는다: 노래 몫은 이미 ab.move 에 들었으니 모자란 만큼만 더 곱한다
const hasteMove = () => {
  const move = rogueOn() && hasteOn(me) ? SKILLS.haste.move : dualOn() && swiftnessOn(me) ? SKILLS.swiftness.move : 0; // 쾌속(로그) · 신속(쌍검사)
  if (!move) return 1;
  const all = songMove(), tune = all - songOf('swift', 'move');
  return Math.max(1, (tune * (1 + move)) / all);
};
// 로그 5~8타 (동작 이름 → JOB2.rogue.combo)
const ROGUE_COMBO = { daggerStab6: JOB2.rogue.combo[0], daggerStab7: JOB2.rogue.combo[1], daggerStab8: JOB2.rogue.combo[2], daggerStab9: JOB2.rogue.combo[3], ninjaDash: JOB2.ninja.dash, ninjaDive: JOB2.ninja.dive }; // ninjaDash: 닌자 대시 공격 (같은 짧은 질풍베기)
function startHaste(char) {
  char.hasteUntil = performance.now() + SKILLS.haste.dur * 1000;
  if (char === me) { rogue.stack = Math.round(JOB2.rogue.haste.max / JOB2.rogue.haste.step); rogue.lastHit = performance.now(); }
  if (char.root.visible) {
    FX.burst('warp_grass', 22, char.x, char.groundY + 0.05, char.z, { floor: char.groundY, ring: true, power: 1.1 });
    FX.burst('warp_grass', 10, char.x, char.groundY + 0.9, char.z, { floor: char.groundY, power: 0.8 });
  }
}
// ── 성령 축복 (성전사 Lv 40, SKILLS.holyBless) ──
// char.holyUntil 까지 메이스가 커지고 (holyLook) 메이스 공격이 멀리 닿는다 (hitFx 의 far). 친구 화면에서도 커 보이게 동작(hitFx)에서 붙인다. 스탯은 내 것만 (myHoly)
const holyOn = (char) => (char?.holyUntil ?? 0) > performance.now();
const holyReach = (char) => (holyOn(char) && !onArena && TOOLS[char === me ? local.tool : char.tool] === JOB2.exorcist.tool ? SKILLS.holyBless.reach : 1);
function startHoly(char) {
  const S = SKILLS.holyBless;
  char.holyUntil = performance.now() + S.dur * 1000;
  HealerFx.beam(char, 'holy');
  HealerFx.received(char, 'holy');
  if (char !== me) return;
  // 다른 힐러 버프처럼 메이스 공격력(crossAtk)으로 셈한다. 받고 있는 성령 축복은 들어가지 않으니 이어 걸어도 커지지 않는다
  holyHeld = true;
  myHoly = holyAmount(crossAtk(levelOf(myXp).lv, { sk: mySkills, up: myUp, en: myEn, tool: JOB2.exorcist.tool, extra: myBless?.atk ?? 0, stat: myWish?.stat ?? 0 }));
  calcAb();
  renderInfo();
  FX.damage('성령 축복!', me.x, me.groundY + 2.35, me.z, '#fff1b8');
  toast(`성령 축복! ${S.dur}초 동안 메이스가 커져 멀리 닿고 모든 스탯 +${myHoly}`);
}
function endHoly() {
  myHoly = 0; holyHeld = true;
  if (me) me.holyUntil = 0;
  calcAb();
  stats.hp = Math.min(stats.hp, ab.hpMax); stats.mp = Math.min(stats.mp, ab.mpMax);
  renderInfo();
}
// 매 장면 (rogueStep): 켜진 채 메이스를 들고 있으면 big 배까지 부드럽게 커지고, 끝나거나 다른 무기로 바꿔 들면 제 크기로 줄어든다 (등에 멘 메이스도). 다시 들면 다시 커진다
const holyAt = new THREE.Vector3();
function holyLook(char, tool, dt, puff) {
  const held = TOOLS[tool] === JOB2.exorcist.tool ? char.villager.rig.rightSocket.children[0] : null, on = holyOn(char);
  if (held && on) char.holyItem = held; // 키운 메이스를 기억해 둔다: 손을 떠난 뒤에도 줄여 놓을 수 있게
  const item = char.holyItem;
  if (!item) return;
  const base = item.userData.holyBase ??= item.scale.x, big = on && item === held, want = base * (big ? SKILLS.holyBless.big : 1), k = item.scale.x;
  if (k !== want) item.scale.setScalar(Math.abs(want - k) < 0.005 ? want : k + (want - k) * Math.min(1, dt * 9));
  else if (!big) { char.holyItem = null; return; }
  if (big && puff && char.root.visible && Math.random() < 0.35) { // 커진 메이스 둘레에 흰 금빛 기운
    item.getWorldPosition(holyAt);
    FX.burst('sparkle', 1, holyAt.x, holyAt.y + 0.35, holyAt.z, { power: 0.3 });
  }
}
// ── 빛의 기운 (성전사 Lv 40 패시브, SKILLS.lightAura) ── 켜 두면 (auraOn 스위치) 메이스가 빛 속성. 룬으로 부여한 속성보다 앞선다 (myEl)
const lightOn = () => myJ2 === 'exorcist' && auraOn(myDg) && knowsSkill('lightAura');
// ── 급소 간파 (어쌔신 Lv 40, SKILLS.insight) ──
// char.insightUntil 까지 나이프 공격이 어디서 찔러도 백어택 (hitFx 의 bk). 친구 화면에서도 붉은 눈이 보이게 동작(hitFx)에서 붙인다
const insightOn = (char) => (char?.insightUntil ?? 0) > performance.now();
function startInsight(char) {
  char.insightUntil = performance.now() + SKILLS.insight.dur * 1000;
  if (char.root.visible) FX.burst('bleed', 16, char.x, char.groundY + 1.25, char.z, { floor: char.groundY, ring: true, power: 0.9 });
  if (char === me) toast(`급소 간파! ${SKILLS.insight.dur}초 동안 어디서 찔러도 백어택이에요`);
}
// 켜져 있는 동안: 눈이 붉게 빛나고, 나이프를 들었으면 칼날에서 검붉은 기운이 흩날린다 (매 장면 rogueStep)
const INSIGHT_EYE = new THREE.Color(0xb80808), INSIGHT_TINT = new THREE.Color(0xff3a3a), INSIGHT_OFF = new THREE.Color(0x000000), insightAt = new THREE.Vector3();
function insightLook(char, tool, puff) {
  const on = insightOn(char);
  if (on || char.insightEyes) {
    const eyes = char.villager.rig.head?.getObjectByName('눈');
    for (const e of eyes?.children ?? []) for (const m of [].concat(e.material ?? [])) if (m.emissive) {
      m.userData.eyeColor ??= m.color.clone(); // 원래 눈 색 (끝나면 되돌린다)
      m.color.copy(on ? INSIGHT_TINT : m.userData.eyeColor);
      m.emissive.copy(on ? INSIGHT_EYE : INSIGHT_OFF);
    }
    char.insightEyes = on;
  }
  if (on && puff && char.root.visible && TOOLS[tool] === 'woodKnife') {
    char.villager.rig.rightSocket.getWorldPosition(insightAt);
    FX.burst('bleed', 1, insightAt.x, insightAt.y + 0.12, insightAt.z, { floor: char.groundY, power: 0.3 });
  }
}
// ── 은신 (닌자 2차 액티브, SKILLS.stealth) ──
// char.stealthUntil: 은신이 풀리는 때(ms). 친구 화면에서도 같게 보이도록 인을 맺는 동작(hitFx)에서 붙인다
// 은신한 학생은 몬스터가 상대할 학생 목록(monPeople)에서 빠진다 → 쫓지도 노리지도 않는다. 맞으면 경계만 (몬스터 파일마다 ctx.hidden 을 본다)
const stealthOn = (char) => (char?.stealthUntil ?? 0) > performance.now();
function startStealth(char) {
  char.stealthUntil = performance.now() + SKILLS.stealth.dur * 1000;
  if (char.root.visible) {
    FX.burst('dust', 26, char.x, char.groundY + 0.4, char.z, { floor: char.groundY, ring: true, power: 1.2 });
    FX.burst('dust', 14, char.x, char.groundY + 1.1, char.z, { floor: char.groundY, power: 0.7 });
  }
  if (char === me) toast(`은신! ${SKILLS.stealth.dur}초 동안 몬스터가 나를 알아보지 못해요`);
}
// 몸을 반투명하게: 재질은 캐릭터끼리 함께 쓰므로, 흐려지는 동안만 그 캐릭터 몫으로 복사해 바꾸고 다 돌아오면 원래 재질로 되돌린다
// 겉모습 기준으로 흐리게: 부위마다 따로 흐리면 몸통 속 팔·머리 안쪽 같은 속 구조가 비친다 →
// 먼저 몸 전체의 깊이만(색 없이) 그려 두고(STEALTH_DEPTH, renderOrder 앞), 그 깊이와 같은 겉면만 반투명하게 덧그린다
// (투명한 것끼리 그리는 차례에서 하므로 캐릭터 뒤 땅·건물은 이미 그려져 있어 구멍이 나지 않는다)
const STEALTH_ALPHA = 0.3;
const STEALTH_DEPTH = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
function stealthFade(char, dt) {
  const on = stealthOn(char);
  if (char === me && char.stealthWas && !on) toast('은신이 풀렸어요');
  char.stealthWas = on;
  const want = on ? STEALTH_ALPHA : 1;
  const a0 = char.stealthA ?? 1;
  if (a0 === want) return;
  const a = Math.abs(want - a0) < 0.01 ? want : a0 + (want - a0) * Math.min(1, dt * 8);
  char.stealthA = a;
  (char.body ?? char.root).traverse((o) => {
    if (!o.isMesh || !o.material) return;
    if (o.userData.stDepthOf) return; // 깊이만 그리는 복사본
    if (a >= 1) {
      if (o.userData.stOrig) {
        [].concat(o.material).forEach((m) => m.dispose());
        o.material = o.userData.stOrig; delete o.userData.stOrig;
        o.renderOrder = o.userData.stOrder ?? 0;
        if (o.userData.stDepth) { o.remove(o.userData.stDepth); delete o.userData.stDepth; }
      }
      return;
    }
    if (!o.userData.stOrig) {
      const line = !!o.userData.isOutline; // 외곽선은 흐려지는 동안 감춘다 (몸 뒤쪽 테두리가 머리에 거뭇하게 비쳤다)
      // 눈·볼처럼 투명한 그림을 붙인 판은 깊이에 넣지 않는다: 그림 밖 투명한 곳까지 판 모양 그대로 깊이가 들어가, 눈 둘레에 네모가 생겼다
      const decal = [].concat(o.material).some((m) => m.transparent || m.alphaTest > 0);
      o.userData.stOrig = o.material;
      o.userData.stOrder = o.renderOrder;
      o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
      for (const m of [].concat(o.material)) { m.userData.stOp = line ? 0 : m.opacity; m.transparent = true; m.depthWrite = false; }
      o.renderOrder = 11;
      if (!line && !decal) { // 외곽선은 깊이에 넣지 않는다 (몸보다 바깥이라 넣으면 몸이 가려진다)
        const d = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, STEALTH_DEPTH) : new THREE.Mesh(o.geometry, STEALTH_DEPTH);
        if (o.isSkinnedMesh) d.bind(o.skeleton, o.bindMatrix);
        d.userData.stDepthOf = o;
        d.renderOrder = 10;
        d.frustumCulled = false;
        o.add(d);
        o.userData.stDepth = d;
      }
    }
    for (const m of [].concat(o.material)) m.opacity = m.userData.stOp * a;
  });
}
// 매 장면: 캐릭터마다 베는 빠르기를 정하고, 쾌속·가속 가득일 때 발밑에 바람 자국
let rogueTrail = 0;
function rogueStep(now, dt) {
  rogueTrail -= dt;
  const puff = rogueTrail <= 0;
  if (puff) rogueTrail = 0.07;
  for (const [sid, char] of [['me', me], ...[...others].map(([sid, o]) => [sid, o.char])]) {
    if (!char) continue;
    const p = sid === 'me' ? null : room?.state.players.get(sid);
    const tool = char === me ? local.tool : char.tool;
    if (char.anim === ANIM.FAINT) char.hasteUntil = char.swiftUntil = char.swiftnessUntil = char.insightUntil = char.cloneUntil = char.holyUntil = 0; // 친구도 쓰러지면 쾌속·신속의 노래·신속·급소 간파·분신·성령 축복이 풀린다
    const swift = char.swiftUntil > now;
    char.tempo = char === me ? songTempo() : swift ? 1 + songAdd(char.swiftAtk, SKILLS.swiftSong.song, 'aspd') : 1; // 친구가 가락을 듣는지는 모른다
    if (char === me && !dualOn()) { rush.clear(); flow.clear(); } // 다른 무기를 들면 쌓은 것이 사라진다
    char.aspd = rogueSpeed(char, p ? p.j2 : myJ2, tool, now) * dualSpeed(char, p ? p.j2 : myJ2, tool, now);
    char.drawK = TOOLS[tool] === 'longBow' && !onArena ? drawRate(quickDrawOn(char, p)) : 1; // 빠른 준비 (궁사 Lv 40)
    char.wide = onArena ? 1 : burstWide(knowsOn('heatUp', char, p)); // 열기 (화염술사 Lv 40): 폭발 반지름 배수 (boltBurst · fireNova · flareBurst · arrows.js)
    const haste = (hasteOn(char) && TOOLS[tool] === 'windDagger') || (swiftnessOn(char) && TOOLS[tool] === 'twinSword'); // 그 무기를 들고 있을 때만 바람 자국
    stealthFade(char, dt);
    insightLook(char, tool, puff);
    holyLook(char, tool, dt, puff);
    char.lightAura = char === me ? lightOn() : p?.j2 === 'exorcist' && auraOn(p.dg) && knowsOn('lightAura', char, p); // 빛의 기운: 메이스가 빛 속성 색 (character.js)
    const full = char === me && rogueOn() && rogueHasteK(now) >= JOB2.rogue.haste.max - 1e-6;
    if (puff && char.root.visible && (haste || full || swift) && (char.speed ?? 0) > 0.5) {
      FX.burst('warp_grass', haste ? 3 : 1, char.x, char.groundY + 0.06, char.z, { floor: char.groundY, power: 0.35 });
    }
  }
}
// ── 체인 라이트닝 (전격술사 2차 액티브, SKILLS.chainLightning) ──
// 이을 몬스터: 앞쪽 range m 안 가장 가까운 하나 → 이어진 몬스터 아무에게서나 linkR m 안 가장 가까운 몬스터를 links 마리까지 (나뭇가지처럼 잇는다)
//   돌려주는 것: [{ mon, from }] (from: 이어 준 몬스터 차례, 첫 몬스터는 -1 = 손)
function chainTargets(char) {
  const S = SKILLS.chainLightning;
  const rot = char.targetRot ?? char.root.rotation.y, fx = Math.sin(rot), fz = Math.cos(rot);
  const all = [];
  for (const mon of hereMonsters()) mon.tryHit(0, 0, (mx, mz, ball) => { if (!ball) all.push({ mon, x: mx, z: mz }); return false; });
  let best = null, bd = S.range;
  for (const t of all) {
    const dx = t.x - char.x, dz = t.z - char.z, d = Math.hypot(dx, dz);
    if (d < bd && (d < 0.8 || (dx * fx + dz * fz) / d >= ZAP.aim)) { best = t; bd = d; }
  }
  if (!best) return [];
  const out = [{ ...best, from: -1 }];
  while (out.length <= S.links) {
    let nx = null, nd = S.linkR, nf = 0;
    for (const t of all) {
      if (out.some((o) => o.mon === t.mon)) continue;
      out.forEach((o, i) => { const d = Math.hypot(t.x - o.x, t.z - o.z); if (d < nd) { nx = t; nd = d; nf = i; } });
    }
    if (!nx) break;
    out.push({ ...nx, from: nf });
  }
  return out;
}
// 팔을 뻗는 순간: 이을 몬스터를 정하고 전류를 돌리기 시작한다 (내 캐릭터면 맞히기도)
function startChain(char) {
  const S = SKILLS.chainLightning;
  const tg = chainTargets(char);
  const n = tg.length;
  const hits = n ? S.hits + n : 0; // 많이 이을수록 더 여러 번
  char.chainFx = { t0: performance.now(), tg, hits, done: 0, gap: (S.flow * 1000) / Math.max(1, hits), shocked: new Set(), id: ++chainSeq };
  if (!n) return;
}
let chainSeq = 0;
// 한 번 지지기: 이어진 몬스터 모두. 처음 맞으면 감전이 반드시 걸린다
function chainHit(c) {
  const S = SKILLS.chainLightning, el = 'electric';
  let any = false;
  for (const { mon } of c.tg) {
    const k = rollHit(true, mon.stats);
    const em = elemOn(mon, el);
    const m = mon.tryHit(me.x, me.z, () => true, true, S.power * shockMult(mon, el) * em * elemAtkOn(true, el) * k * dmgRoll(ab.spread) * atkOf(true, 'stormBand', el), 0.04);
    if (!m) continue;
    let sk = 0;
    if (k && !m.dead && m.dmg > 0 && !c.shocked.has(mon)) {
      c.shocked.add(mon);
      const r = shockRoll(myElemAtk().electric, elecRes(m.kind, mon.stats?.el));
      const was = isShocked(mon);
      shockMon(mon, r.time);
      spreadShock(mon); // 정전기 (Lv 40): 곁의 적에게 번진다
      sk = Math.round(r.time * 10) / 10;
      if (!was && mon.root.visible) FX.damage('감전!', m.x, mon.root.position.y + m.y + 1.05, m.z, STATUS.shock.color, 0.8);
    }
    reportHit(mon, m, me.x, me.z, k, 0, 0, el, 0, sk);
    any ||= k > 0;
    if (k) zaps.sparks(m.x, me.groundY + m.y, m.z, { n: 4, floor: me.groundY, crit: k > 1 });
    showDamage(m.dmg, k, m.x, me.groundY + m.y + 0.5, m.z, em, el);
  }
  if (any) FX.hitstop(0.012);
}
// 매 장면: 체인 라이트닝 줄기 (손 → 첫 몬스터 → 둘레 몬스터들) + 그 위를 도는 밝은 전류 + 모으는 동안 두 손 사이 지글
const chV = new THREE.Vector3(), chA = new THREE.Vector3(), chB = new THREE.Vector3();
function chainStep(now) {
  const S = SKILLS.chainLightning;
  for (const [key, char] of [['me', me], ...[...others].map(([sid, o]) => [sid, o.char]), ...mercs.cats.map((c) => [`merc${c.i}`, c.char])]) {
    if (!char) continue;
    if (char.anim !== ANIM.CHAIN_LIGHTNING) { char.chainFx = null; continue; }
    if (!char.root.visible) continue;
    const rig = char.villager.rig;
    const c = char.chainFx;
    if (!c) { // 모으는 중: 두 손 사이에 작은 번개가 지글
      const a = rig.rightSocket.getWorldPosition(chA), b = rig.leftSocket.getWorldPosition(chB);
      if (Math.random() < 0.8) zaps.set(`ch${key}_g`, [a.clone(), a.clone().lerp(b, 0.5).add(chV.set(0, 0.03, 0)), b.clone()], { w: 0.45, dots: false });
      continue;
    }
    const el = now - c.t0;
    if (el > S.flow * 1000 + 220) continue; // 다 돌았다
    if (char === me) while (c.done < c.hits && el >= c.done * c.gap) { c.done++; chainHit(c); }
    const alive = c.tg.filter((t) => t.mon.hp > 0 || t.mon.root.visible);
    if (!alive.length) continue;
    const fade = el < S.flow * 1000 ? 1 : 1 - (el - S.flow * 1000) / 220; // 끝에 서서히 흐려진다
    const rot = char.targetRot ?? char.root.rotation.y;
    const hand = rig.rightSocket.getWorldPosition(new THREE.Vector3()).add(chV.set(Math.sin(rot), 0, Math.cos(rot)).multiplyScalar(0.08));
    const pos = c.tg.map((t) => monCenter(t.mon, new THREE.Vector3()));
    const reach = Math.min(1, el / 90); // 손에서 첫 몬스터까지 번개가 0.09초에 닿는다
    const ends = c.tg.map((t, i) => [t.from < 0 ? hand : pos[t.from], pos[i]]);
    // 기본 공격과 다르게: 굵은 줄기를 가는 두 가닥이 나선으로 감고 흐른다
    const A = Math.max(0, fade);
    ends.forEach(([a, b], i) => {
      const grow = i === 0 ? reach : Math.min(1, Math.max(0, (el - 90 - (i - 1) * 25) / 70)); // 첫 몬스터에 닿은 뒤 둘레로 차례로 뻗어 나간다
      if (grow <= 0) return;
      const tip = a.clone().lerp(b, grow);
      zaps.set(`ch${key}${c.id}_${i}`, [a, tip], { w: i ? 1.35 : 1.6, dots: false, alpha: A, core: '#ffffff', halo: '#ffd75a', haloA: 0.62 });
      for (let k = 0; k < (LOW ? 1 : 2); k++) zaps.set(`ch${key}${c.id}_${i}b${k}`, coil(a, tip, el / 75 + k * Math.PI), { w: 0.6, dots: false, alpha: A, core: '#fffbe0', halo: '#ffdf7a', haloA: 0.5 });
    });
    // 이어진 몬스터마다 기운 전기 고리가 몸을 두르고 돈다 (전기에 갇힌 것처럼)
    if (fade > 0.3) pos.forEach((p, i) => {
      const grow = i === 0 ? reach : Math.min(1, Math.max(0, (el - 90 - (i - 1) * 25) / 70));
      if (grow < 1) return;
      zaps.set(`ch${key}${c.id}_o${i}`, hoop(p, monMid.get(c.tg[i].mon).r, el / 110 + i * 2), { w: 0.85, dots: false, alpha: A, core: '#ffffff', halo: '#ffd75a', haloA: 0.55 });
    });
    // 전류: 매 지지기마다 손 → 모든 줄기를 차례로 크고 하얀 덩이가 훑고 지나간다
    if (fade > 0.5 && el > 90) {
      const ph = ((el - 90) / c.gap) % 1, E = ends.length;
      const at = ph * E, i = Math.min(E - 1, Math.floor(at)), s = at - i;
      const [a, b] = ends[i];
      zaps.set(`ch${key}${c.id}_p`, [a.clone().lerp(b, Math.max(0, s - 0.25)), a.clone().lerp(b, s)], { w: 2.6, dots: false, core: '#ffffff', halo: '#ffe066', haloA: 0.8 });
    }
    // 지질 때마다 이어진 몬스터 발밑에서 노란 고리가 퍼진다
    if (char.root.visible && el > 90) {
      const tick = Math.floor((el - 90) / c.gap);
      if (tick !== c.ringT) { c.ringT = tick; c.tg.forEach((t) => FX.burst('warp_electric', 5, t.x, char.groundY + 0.05, t.z, { floor: char.groundY, ring: true, power: 0.45 })); }
    }
  }
}
// ── 방전 (전격술사 Lv 35, SKILLS.discharge) ──
// 팔다리를 편 순간: 터뜨린 자리를 정하고 물결을 내보내기 시작한다 (그림은 discharge-fx.js)
let dischargeSeq = 0;
function startDischarge(char) {
  const S = SKILLS.discharge, { x, z, groundY: y } = char;
  char.dischargeFx = { t0: performance.now(), x, y, z, done: 0, wore: false, shocked: new Set(), id: ++dischargeSeq, rays: Array.from({ length: S.hits }, () => dischargeRays(S.radius, LOW ? 5 : 9)) };
  if (char === me) spookBugs((b) => Math.hypot(b.x - x, b.z - z) < S.radius);
  if (char.root.visible) FX.burst('dust', 14, x, y + 0.05, z, { floor: y, ring: true, power: 1.4 });
}
// 방전에 맞은 몬스터 발밑에서 번개가 솟는다 (친구가 쓴 방전도: monHitFrom)
const rises = [];
let riseSeq = 0;
function riseAt(mon) {
  if (!mon.root.visible || rises.length > (LOW ? 8 : 24)) return;
  const p = monCenter(mon, new THREE.Vector3()), y = mon.root.position.y;
  rises.push({ key: `rise${++riseSeq}`, t0: performance.now(), s: makeRise(p.x, y, p.z, (p.y - y) * 2 + 0.8, monMid.get(mon).r, LOW ? 1 : monMid.get(mon).r > 0.7 ? 3 : 2) });
}
// 물결 한 번: 둘레 radius m 의 몬스터 모두. 처음 맞은 물결에서 반드시 감전된다
function dischargeHit(c) {
  const S = SKILLS.discharge, el = S.el;
  let any = false;
  for (const mon of hereMonsters()) {
    const k = rollHit(true, mon.stats), em = elemOn(mon, el);
    const m = mon.tryHit(c.x, c.z, (mx, mz) => Math.hypot(mx - c.x, mz - c.z) < S.radius, true, S.power * shockMult(mon, el) * em * elemAtkOn(true, el) * k * dmgRoll(ab.spread) * atkOf(true, 'stormBand', el), 0.04);
    if (!m) continue;
    const sk = c.shocked.has(mon) ? 0 : tryShock(mon, m, k, el, true);
    if (sk) c.shocked.add(mon);
    reportHit(mon, m, c.x, c.z, k, 0, 0, el, 0, sk);
    if (!c.wore) { c.wore = true; wearTool('stormBand'); } // 한 번 쓸 때 1만 닳음
    any ||= k > 0;
    if (k) { zaps.sparks(m.x, c.y + m.y, m.z, { n: 6, floor: c.y, power: 1.25, crit: k > 1 }); riseAt(mon); }
    showDamage(m.dmg, k, m.x, c.y + m.y + 0.5, m.z, em, el);
  }
  if (any) FX.hitstop(c.done === 1 ? 0.05 : 0.015);
}
// 매 장면: 모으는 동안 두 팔찌에서 몸으로 감기는 번개 → 물결마다 땅을 타고 뻗는 줄기
function dischargeStep(now) {
  const S = SKILLS.discharge;
  for (const [key, char] of [['me', me], ...[...others].map(([sid, o]) => [sid, o.char])]) {
    if (!char) continue;
    if (char.anim !== ANIM.DISCHARGE) { char.dischargeFx = null; continue; }
    const c = char.dischargeFx;
    if (c && char === me) while (c.done < S.hits && now - c.t0 >= c.done * S.gap * 1000) { c.done++; dischargeHit(c); }
    if (!char.root.visible) continue;
    if (!c) {
      const rig = char.villager.rig;
      for (const [s, sock] of [['r', rig.rightSocket], ['l', rig.leftSocket]]) {
        if (Math.random() > 0.75) continue;
        const a = sock.getWorldPosition(new THREE.Vector3()), t = Math.random() * Math.PI * 2, y = char.root.position.y;
        const b = new THREE.Vector3(char.x + Math.sin(t) * 0.26, y + 0.1 + Math.random() * 0.6, char.z + Math.cos(t) * 0.26);
        zaps.set(`dc${key}_${s}`, [a, a.clone().lerp(b, 0.5).add(new THREE.Vector3(Math.sin(t) * 0.12, 0, Math.cos(t) * 0.12)), b], { w: 0.5, dots: false });
      }
      continue;
    }
    c.rays.forEach((r, i) => drawRays(zaps, `dc${key}${c.id}_${i}`, r, c, S.radius, now - c.t0 - i * S.gap * 1000));
  }
}
// 매 장면: 전격을 내뿜는 캐릭터마다 손끝 → 몬스터들로 번개 줄기 (없으면 앞으로 2.5m 허공에 지글) + 감전 번개
const zapV = new THREE.Vector3();
function zapStep(t, now) {
  for (const [key, char] of [['me', me], ...[...others].map(([sid, o]) => [sid, o.char]), ...mercs.cats.map((c) => [`merc${c.i}`, c.char]), ...rushMerc.cats.map((c) => [`rushMerc${c.i}`, c.char])]) { // 용병 번개도 전격술사 (러시에 함께 온 번개도)
    if (!char || char.anim !== ANIM.STORM_ZAP || !char.root.visible) continue;
    if (char === me && !(local.act === ANIM.STORM_ZAP && local.actLeft > 0)) continue;
    if (char.current !== 'bandZap' || char.actSec < ZAP_OUT) continue; // 손을 당겼다가 다 뻗은 순간부터 나간다
    const sock = char.villager.rig.rightSocket;
    const hand = sock.getWorldPosition(new THREE.Vector3());
    const rot = char.targetRot ?? char.root.rotation.y;
    hand.add(zapV.set(Math.sin(rot), 0, Math.cos(rot)).multiplyScalar(0.08)); // 손바닥 앞
    const tg = zapTargets(char);
    const pts = [hand, ...tg.map(({ mon }) => monCenter(mon, new THREE.Vector3()))];
    if (pts.length < 2) pts.push(hand.clone().add(zapV.set(Math.sin(rot), 0, Math.cos(rot)).multiplyScalar(2.5)));
    zaps.set(key, pts);
  }
  for (let i = teleArcs.length - 1; i >= 0; i--) {
    const e = teleArcs[i];
    if (e.until < now || !e.char.root?.visible) { teleArcs.splice(i, 1); continue; }
    if (now >= e.next || !e.pts) { e.pts = teleArcPts(e, now); e.next = now + 55; }
    const u = Math.min(1, (now - e.t0) / (e.until - e.t0));
    const fade = u < 0.35 ? 1 : 1 - ((u - 0.35) / 0.65) ** 1.4; // 끝으로 갈수록 서서히 흐려지며 가늘어진다
    zaps.set(e.key, e.pts, { w: Math.round(15 * (0.55 + 0.45 * fade)) / 20, dots: false, alpha: Math.max(0, fade) }); // 기본 공격 전격과 같은 깔 (밝은 심 + 노란 빛), 조금 가늘게 · 마디 빛 방울은 빼서 눈부시지 않게
  }
  chainStep(now);
  dischargeStep(now);
  for (let i = rises.length - 1; i >= 0; i--) {
    const { key, t0, s } = rises[i];
    if (now - t0 >= RISE) rises.splice(i, 1); else drawRise(zaps, key, s, now - t0);
  }
  for (let i = shockArcs.length - 1; i >= 0; i--) {
    const a = shockArcs[i];
    if (a.until < now) { shockArcs.splice(i, 1); continue; }
    zaps.set(a.key, a.pts, { w: 0.7, dots: false });
  }
  zaps.update(t);
}
const nets = createNets(scene); // 나무 그물 (net-throw.js)

const EMOTES = { emote1: ANIM.WAVE, emote2: ANIM.CHEER, emote3: ANIM.SURPRISE, emote4: ANIM.FAINT };
// 잠자리채 + 채집통 아이콘 (그림 문자에 없어서 직접 그림)
const NET_ICON = `<svg class="ico" viewBox="0 0 32 32" aria-hidden="true">
<path d="M4 29 L15.5 14.5" stroke="#c9a35c" stroke-width="2.6" stroke-linecap="round"/>
<path d="M4 29 L7.2 25" stroke="#4f9a5c" stroke-width="3.6" stroke-linecap="round"/>
<path d="M14 9.5 Q14.5 22 23 19.5 Q27.5 17 25 9.5" fill="#eef8f2" stroke="#9cc7ad" stroke-width="1"/>
<path d="M16.5 11 Q18 18 21 18 M19.5 10.5 Q21.5 16 24 16" stroke="#b9dbc6" stroke-width="0.8" fill="none"/>
<ellipse cx="19.5" cy="8.6" rx="6.2" ry="3.4" fill="none" stroke="#3b8f5a" stroke-width="2"/>
<rect x="20" y="22" width="9.5" height="8" rx="1.6" fill="#dff3f6" stroke="#7fb7c2" stroke-width="1"/>
<rect x="19.4" y="20.6" width="10.7" height="2.6" rx="1" fill="#4f9a5c"/>
<path d="M22.5 20.6 Q24.75 17.6 27 20.6" stroke="#8a8f96" stroke-width="1.1" fill="none"/>
<path d="M23 29 Q24 25.5 23.5 24 M25.5 29 Q26.5 26 27.2 25" stroke="#7fbf4f" stroke-width="1.2" fill="none" stroke-linecap="round"/>
</svg>`;
// 삽 아이콘 (그림 문자에 없어서 직접 그림): 비스듬한 나무 자루 + D자 손잡이 + 쇠 삽날
const SHOVEL_ICON = `<svg class="ico" viewBox="0 0 32 32" aria-hidden="true">
<path d="M8.5 8.5 L20 20" stroke="#b07a45" stroke-width="2.8" stroke-linecap="round"/>
<path d="M4.2 7.6 Q4 4 7.6 4.2 L9.6 6.2 L6.2 9.6 Z" fill="none" stroke="#6e4526" stroke-width="2.2" stroke-linejoin="round"/>
<path d="M19 17.5 L23.5 13 Q29.5 15.5 29 22 Q28.5 28.5 22 29 Q15.5 29.5 13 23.5 L17.5 19 Z" fill="#b9c2ca" stroke="#6f7c86" stroke-width="1.4" stroke-linejoin="round"/>
<path d="M21 21 L26 26" stroke="#e7edf2" stroke-width="1.6" stroke-linecap="round"/>
</svg>`;
// 물뿌리개 아이콘 (샤워기 그림 문자 대신 직접 그림): 하늘색 통 + 위 손잡이 + 오른쪽 위로 뻗은 주둥이 끝 물뿌리개 머리 + 물방울
const CAN_ICON = `<svg class="ico" viewBox="0 0 32 32" aria-hidden="true">
<path d="M9 13 Q9 7.5 14 7.5 Q19 7.5 19 13" fill="none" stroke="#5fb3d6" stroke-width="2.4" stroke-linecap="round"/>
<path d="M5.5 13 H20.5 L19.5 27 Q19.4 28.5 18 28.5 H8 Q6.6 28.5 6.5 27 Z" fill="#8fd3ee" stroke="#3f8fb3" stroke-width="1.4" stroke-linejoin="round"/>
<path d="M5.5 15.5 H20.4" stroke="#5fb3d6" stroke-width="1.6"/>
<path d="M19.8 22 L26.5 13.5" stroke="#3f8fb3" stroke-width="3.2" stroke-linecap="round"/>
<path d="M19.8 22 L26.5 13.5" stroke="#8fd3ee" stroke-width="1.6" stroke-linecap="round"/>
<path d="M25 11.2 L29.5 15.2 L27.6 16.8 L23.6 12.8 Z" fill="#ffffff" stroke="#3f8fb3" stroke-width="1.2" stroke-linejoin="round"/>
<circle cx="29.6" cy="19.5" r="1.2" fill="#5fb3d6"/><circle cx="27.5" cy="21.8" r="1" fill="#5fb3d6"/>
<circle cx="11" cy="21" r="1.6" fill="#ffffff"/>
</svg>`;
// 새총 아이콘 (그림 문자에 없어서 직접 그림): Y자 나뭇가지 손잡이 + 두 갈래 끝을 잇는 빨간 고무줄 + 가운데 가죽 주머니에 담긴 돌멩이
const SLING_ICON = `<svg class="ico" viewBox="0 0 32 32" aria-hidden="true">
<path d="M16 30 L16 18 M16 18.5 Q10 16 8 5 M16 18.5 Q22 16 24 5" fill="none" stroke="#6e4526" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M16 30 L16 18 M16 18.5 Q10 16 8 5 M16 18.5 Q22 16 24 5" fill="none" stroke="#c08a52" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M14.3 23 H17.7 M14.3 26 H17.7" stroke="#6e4526" stroke-width="1.1"/>
<path d="M8.2 6.5 Q11 11 13.4 11.5 M23.8 6.5 Q21 11 18.6 11.5" fill="none" stroke="#e5484d" stroke-width="1.6" stroke-linecap="round"/>
<path d="M12.6 10.4 Q16 14.6 19.4 10.4 Q16 9 12.6 10.4 Z" fill="#8a5a33" stroke="#5a3a20" stroke-width="0.9" stroke-linejoin="round"/>
<circle cx="16" cy="10.6" r="1.7" fill="#a8adb3" stroke="#6f7c86" stroke-width="0.7"/>
</svg>`;
// 나무 표창 아이콘 (그림 문자에 없어서 직접 그림): 네 갈래 참나무 표창 + 가운데 짙은 고리 + 나뭇결
const STAR_ICON = `<svg class="ico" viewBox="0 0 32 32" aria-hidden="true">
<path d="M16 2 Q17.6 12.2 19.3 12.7 Q19.8 14.4 30 16 Q19.8 17.6 19.3 19.3 Q17.6 19.8 16 30 Q14.4 19.8 12.7 19.3 Q12.2 17.6 2 16 Q12.2 14.4 12.7 12.7 Q14.4 12.2 16 2 Z" fill="#c08a4e" stroke="#6e4526" stroke-width="1.4" stroke-linejoin="round" transform="rotate(45 16 16)"/>
<path d="M16 5 L16.9 13 M27 16 L19 16.9" stroke="#e2b77f" stroke-width="1.2" stroke-linecap="round" transform="rotate(45 16 16)"/>
<circle cx="16" cy="16" r="3.1" fill="#7a4a2a" stroke="#4a2d18" stroke-width="1.2"/>
<circle cx="16" cy="16" r="1.2" fill="#2e1c10"/>
</svg>`;
const TOOL_ICON = { none: '✋', axe: '🪓', rod: '🎣', club: '🏏', woodSword: '🗡️', knightSword: '🛡️', bow: '🏹', net: NET_ICON, staff: '🪄', dagger: '🔪', shovel: SHOVEL_ICON, pickaxe: '⛏️', can: CAN_ICON, slingshot: SLING_ICON };
TOOL_ICON.shuriken = STAR_ICON; // 닌자 나무 표창은 직업 그림(🥷) 대신 표창 그림
for (const j of Object.values(JOB2)) if (j.tool) TOOL_ICON[j.tool] ??= j.icon; // 2차 전직 무기는 그 2차 직업 그림
for (const t of TOOLS) TOOL_ICON[t] = toolSvg(t) ?? TOOL_ICON[t]; // 도구·무기마다 다른 색연필 그림 (item-icons.js)
const LIFE_ICON = { none: ICO.gather, axe: ICO.axe, rod: ICO.fish, net: ICO.net, shovel: ICO.shovel, pickaxe: ICO.pickaxe, can: ICO.can, slingshot: ICO.shoot };
const LIFE_LABEL = { none: '채집', axe: '벌목', rod: '낚시', net: '곤충', shovel: '삽질', pickaxe: '채광', can: '물주기', slingshot: '조준' };
const QUICK_SLOTS = 1; // 장비 창 무기 칸 (2026-12-15 4칸 → 1칸)
// 과일 먹기·물약 마시기: 가방에서 하나 빼고(서버) 체력·마나를 채운다(화면). 알림 글을 돌려준다. 물약(cd)은 한 병 마시면 POTION_CD 동안 쉰다
let drinkAt = 0;
const drinkPotion = (r) => eatHeal({ ...r, icon: '🧪', verb: '마셨어요', cd: true });
function eatHeal(r) {
  if (!me) return r.note;
  if (isDown()) return '쓰러져 있는 동안은 먹거나 마실 수 없어요';
  if (onAbyss) { toast('지하 던전에서는 가방 물건을 쓸 수 없어요. 카드와 샘으로 회복해요'); return '지하 던전에서는 가방 물건을 쓸 수 없어요'; }
  const hp = Math.min(r.hp ?? 0, ab.hpMax - stats.hp), mp = Math.min(r.mp ?? 0, ab.mpMax - stats.mp);
  if (hp <= 0 && mp <= 0) return `${r.name} ×${bag.get(r.id)}: ${r.note}. 지금은 ${r.hp && r.mp ? '체력과 마나가' : r.hp ? '체력이' : '마나가'} 가득해요`;
  const wait = r.cd ? POTION_CD - (performance.now() - drinkAt) : 0;
  if (wait > 0) return `물약을 방금 마셨어요. ${Math.ceil(wait / 1000)}초 뒤에 다시 마실 수 있어요`;
  if (r.cd) drinkAt = performance.now();
  room?.send('eat', r.id);
  me.eatIcon = r.icon; // 먹는 동작: 손에 든 그림 (친구 화면은 서버 'ate' 로)
  startAct(r.cd ? ANIM.DRINK : ANIM.EAT); // 하던 동작이 있으면 건너뛴다
  stats.hp += hp;
  stats.mp += mp;
  if (hp > 0) FX.damage(`+${Math.round(hp)} HP`, me.x, me.groundY + 2.2, me.z, '#6fdc7a');
  if (mp > 0) FX.damage(`+${Math.round(mp)} MP`, me.x, me.groundY + (hp > 0 ? 2.6 : 2.2), me.z, '#6ba8ff');
  return `${eul(r.name)} ${r.verb}!${hp > 0 ? ` 체력 +${Math.round(hp)}` : ''}${mp > 0 ? ` 마나 +${Math.round(mp)}` : ''}`;
}
const FRUIT_ICON = { peach: '🍑', apple: '🍎', orange: '🍊', pear: '🍐', cherry: '🍒', acorn: '🌰', grape: '🍇', blueberry: '🫐' };
const bag = new Map(); // 내 가방에 든 과일: 이름 → 개수 (서버가 정함)
let tradeUi = null; // 친구와 아이템 교환 창 (client/src/trade.js, 아래에서 만든다). 가방·돈이 바뀌면 다시 그린다
const drops = new Map(); // 땅에 떨어진 과일: 번호 → { x, z, f } (서버가 정함)
const dex = new Map(); // 내 도감: 물고기 id → 잡은 마릿수 (서버가 정함)
const announced = new Set(); // '도감에 새로 등록!'을 이미 알린 물고기
// 내가 주울 수 있는지: 몬스터 부산물은 그 몬스터를 한 번이라도 때린 학생만 (서버 Drop.o: 세션 번호를 쉼표로)
const mayGrab = (d) => !d?.d?.o || d.d.o.split(',').includes(room?.sessionId);
// 손이 닿는 가장 가까운 떨어진 과일 { id, x, z } 또는 null (any: 남의 몬스터 부산물도)
function nearDrop(x, z, any = false) {
  let best = null;
  let bestD = GRAB_REACH;
  for (const [id, d] of drops) {
    if (!any && !mayGrab(d)) continue;
    const dist = Math.hypot(d.x - x, d.z - z);
    if (dist < bestD) { bestD = dist; best = { id, x: d.x, z: d.z }; }
  }
  return best;
}
// 화살통에 든 화살 · 석궁 볼트 (화살과 따로): 캐릭터에 저장한다 (서버 Player ar·bo). 들어오면 서버 값으로 채운다 (takeAmmo)
// 다 쓰면 화살통이 비어 활을 쏠 수 없다 · 탄창: 남은 발 수 (다 쓰면 장전, 저장하지 않음)
local.arrows = 0;
local.bolts = 0;
local.mag = JOB2.cross.mag;
let ammoReady = false; // 서버 값을 받기 전에는 알리지 않는다 (0 으로 덮어쓰지 않게)
// 서버에 알림 (쏘거나 만들거나 받을 때마다). 대결장 화살통은 저장하지 않고 들어가기 전 화살 수를 알린다
function sendAmmo() {
  if (!ammoReady || abyssSave) return; // 지하 던전의 화살통은 저장하지 않는다
  const arrows = onArena ? local.duelSave?.arrows ?? local.arrows : local.arrows;
  room?.send('ammo', [arrows, local.bolts]);
}
// cap: 넣을 수 있는 수. 보통은 화살통(ARROW.max)이지만, 시험 명령으로 그보다 많이 받았으면 쓰면서 줄어드는 것은 그대로 둔다
function setArrows(n, cap = Math.max(ARROW.max, local.arrows ?? 0)) {
  local.arrows = Math.max(0, Math.min(cap, n));
  if (!onArena) sendAmmo(); // 대결장 화살통은 저장하지 않는다
  me?.setArrows(local.arrows);
  renderQuick();
  renderInv();
}
function setBolts(n, cap = Math.max(BOLTS.max, local.bolts ?? 0)) {
  local.bolts = Math.max(0, Math.min(cap, n));
  sendAmmo();
  renderQuick();
  renderInv();
}
// 들어올 때: 캐릭터에 저장된 화살·볼트 수로. 예전 저장이라 서버가 모르면(AMMO_OLD) 이 브라우저에 남은 수를 한 번 옮겨 온다
// 브라우저에 남은 수는 옮기든 말든 지운다 (같은 컴퓨터로 들어온 다른 캐릭터가 이어받지 않게)
function takeAmmo(p) {
  const old = (k, max) => { const n = Number(store.get(localStorage, k)); return Number.isInteger(n) && n >= 0 && n <= max ? n : 0; };
  const arrows = p.ar === AMMO_OLD ? old('arrows', ARROW.test) : p.ar ?? 0;
  const bolts = p.bo === AMMO_OLD ? old('bolts', BOLTS.test) : p.bo ?? 0;
  store.del(localStorage, 'arrows');
  store.del(localStorage, 'bolts');
  ammoReady = true;
  if (onArena && local.duelSave) local.duelSave.arrows = arrows;
  else setArrows(arrows, Math.max(ARROW.max, arrows));
  setBolts(bolts, Math.max(BOLTS.max, bolts)); // 서버에도 알린다 (옮겨 온 수가 저장되게)
}
const SHURI = TOOLS.indexOf('shuriken');
const STAR_THROWS = [ANIM.STAR1, ANIM.STAR2, ANIM.STAR3];
const CROSS = TOOLS.indexOf('crossbow');
const CROSS_SHOTS = new Set([ANIM.CROSS_SHOT, ANIM.CROSS_SHOT2, ANIM.CROSS_LUCKY, ANIM.CROSS_LUCKY2]);
const BOW = TOOLS.indexOf('bow');
const isBow = (t) => swingAs(TOOLS[t]) === 'bow'; // 나무 활·장궁 (장궁은 활 동작·화살 그대로, 숫자만 bowSpec)
const isStaff = (t) => swingAs(TOOLS[t]) === 'staff'; // 나무·돌 지팡이와 나무 스태프 (나무 스태프는 지팡이 동작·마법 볼 그대로, 세기만 JOB2.flame)
const isDagger = (t) => swingAs(TOOLS[t]) === 'dagger'; // 단검 · 단도(로그)
// 생활 도구 내구도: 쓸 때마다 1씩 닳고 0이 되면 부서져 가방에서 사라진다 (작업장에서 새로 만든다)
// 캐릭터에 저장한다 (서버 학생 자리 du): 들어오면 'mineGet' 으로 묻고 받은 값으로 채운다 (takeDura) · 바뀔 때마다 saveDura 로 알린다
const WEAR_TOOLS = Object.keys(TOOL_DURABILITY); // 생활 도구 + 무기 (club · woodSword · bow · staff · dagger)
// 기록 { 도구: 남은 수 } 에서 읽기 (없거나 이상한 것은 새것)
const readDura = (saved) => Object.fromEntries(WEAR_TOOLS.map((k) => {
  const n = saved?.[k];
  return [k, Number.isInteger(n) && n >= 0 && n <= Math.max(TOOL_DURABILITY[k], STONE_UP[k]?.dura ?? 0) ? n : TOOL_DURABILITY[k]];
}));
local.dura = readDura({});
let duraReady = false; // 서버 값을 받기 전에는 알리지 않는다 (새것으로 덮어쓰지 않게)
const saveDura = () => { if (duraReady && !abyssSave) room?.send('dura', local.dura); };
// 서버가 알려 준 내구도로. 예전 저장이라 서버가 모르면(old) 이 브라우저에 남은 기록을 한 번 옮겨 온다
// 브라우저에 남은 기록은 옮기든 말든 지운다 (같은 컴퓨터로 들어온 다른 캐릭터가 이어받지 않게)
function takeDura(du, old) {
  let saved = du;
  if (old) { try { saved = JSON.parse(store.get(localStorage, 'dura') ?? '{}') ?? {}; } catch { saved = {}; } }
  store.del(localStorage, 'dura');
  local.dura = readDura(saved);
  duraReady = true;
  if (old) saveDura(); // 옮겨 온 기록을 서버에 저장
  applyOwn(); // 부서진 도구는 가방에서 빼고, 남은 수 표시도 새로
}
let myUp = []; // 돌로 바꾼 도구·무기 종류 (서버 Player.up, shared/world.js STONE_UP)
const toolIcon = (name, up = myUp) => (up.includes(name) && toolSvg(name, true)) || TOOL_ICON[name]; // 곰 무기로 바꿨으면 그 그림
// 이 도구가 새것일 때 쓸 수 있는 횟수 (돌 도구는 더 많다)
const maxDura = (name) => (myUp.includes(name) && STONE_UP[name]?.dura) || TOOL_DURABILITY[name];
// 손에 드는 것의 이름 (돌로 바꿨으면 '돌 도끼'처럼)
const toolLabel = (name) => `${myEn[name] ? `+${myEn[name]} ` : ''}${myUp.includes(name) ? STONE_UP[name].name : EQUIPMENT[name].label}`; // 강화했으면 '+3 나무 한손검'
const toolBroken = (name) => WEAR_TOOLS.includes(name) && local.dura[name] <= 0;
const wearWarn = (name) => Math.ceil(maxDura(name) * 0.2); // 이만큼 남으면 한 번 알려 준다
const seenLoot = new Set(); // 줍기 알림에 쓰임새를 붙인 재료
// 가방에 든 장비 목록 정하기 (부서진 도구는 뺀다)
function setInvItems(list) {
  invItems = list.filter((t) => !toolBroken(TOOLS[t]) && EQUIPMENT[TOOLS[t]]); // 아직 모형이 없는 도구(다른 갈래 2차 무기)는 숨긴다
  if (local.equip && invItems.includes(local.equip)) return;
  // 들 것이 없어졌거나 맨손이면 무기를. 휘두르다 부서졌으면 동작이 끝난 뒤 바꿔 든다 (updateMe · 부서진 도구를 계속 들고 있던 것)
  if (local.actLeft > 0 && !onArena) local.equip = myWeapon();
  else equipTool(myWeapon());
}
// 생활 도구를 한 번 썼다: 닳게 하고, 다 닳으면 부서진다 (낚싯대는 그 낚시를 마친 뒤에 부서진다)
function wearTool(name) {
  if (abyssSave) return; // 지하 던전에서는 닳지 않는다
  if (!WEAR_TOOLS.includes(name) || local.dura[name] <= 0) return;
  local.dura[name] -= 1;
  saveDura();
  const label = toolLabel(name);
  if (local.dura[name] === wearWarn(name)) toast(`${iga(label)} 많이 닳았어요! ${wearWarn(name)}번 더 쓰면 부서져요`);
  if (local.dura[name] > 0 || (name === 'rod' && local.fishing)) { renderQuick(); return; }
  breakTool(name);
}
// 부서짐: 도구 자리에서 조각·별이 튀고, 손과 가방에서 사라진다
function breakTool(name) {
  FX.burst('wood', 14, me.x + Math.sin(me.targetRot) * 0.5, me.groundY + 0.9, me.z + Math.cos(me.targetRot) * 0.5, { floor: me.groundY, spread: Math.PI, power: 1.1 });
  FX.burst('star', 8, me.x, me.groundY + 1.4, me.z, { floor: me.groundY, spread: Math.PI, power: 0.8 });
  toast(`${iga(toolLabel(name))} 부서졌어요. 작업장 작업대에서 새로 만들어 봐요`);
  room?.send('toolBroke', name); // 서버의 가진 도구에서 뺀다 (다시 사야 한다)
  ownTools = ownTools.filter((t) => t !== name);
  setInvItems(invItems);
  renderQuick();
  renderInv();
}
let myBl = 0; // 인벤토리 가방 Lv (서버 Player.bl): 가방 칸 수 = bagSlots(myBl)
let invItems = []; // 가방에 든 장비 번호 (맨손은 빼고). 처음에는 아무것도 없고, 상점에서 산 도구가 서버(Player.own)에서 온다
let lifeSpots = []; // 테스트 서버에서만 광장에 놓는 체험용 나무
let lifeSpotsMesh = null;
let plazaMonsters = []; // 테스트 서버에서만 광장에 소환하는 몬스터 (날개콩·몽당연필·반쪽이·하악냥)
const PLAZA_MONSTERS = false; // 일단 꺼 둠: 몬스터는 들판에서만 (다시 광장에 내보내려면 true)
// 들판 몬스터: 정해진 자리를 빙 돈다 (서로 다른 동작을 하도록 일정을 어긋나게, 날개콩·몽당연필·반쪽이·하악냥을 돌아가며)
// 몬스터 공통 설정: 공격이 닿으면 내가 맞음 (구르는 중·이미 맞는 중이면 피함) · 도망·쫓을 때 벽·분수·광장 나무에 막힘
const monsterOpts = {
  onAttack(x, z, mon, id) { // 돌려줌: 맞았는지 (스킬 상태 이상은 맞았을 때만 건다)
    if (me && local.toughUntil > performance.now()) return false; // 집념: 공격하다 맞은 뒤 잠깐은 또 맞지 않는다
    if (me && local.dodge <= 0 && (local.hurt <= 0 || stunnedMe())) return getHit(x, z, mon, id);
    if (me && local.dodge > 0 && id) room?.send('monDodge', id); // 구르기로 피함: 도적 패시브 퀘스트(그림자 몸놀림)
    return false;
  },
  // 용병이 맞음 (모든 화면에서 같이): 숫자와 함께 움찔한다. 용병은 체력이 없어 쓰러지지 않는다
  onAttackMerc(i, x, z, mon) {
    const c = mercs.char(i);
    if (!c) return;
    mercs.hurt(i, x, z);
    if (!c.root.visible) return;
    const gy = c.groundY ?? 0;
    FX.hitStars(c.x, gy + 0.9, c.z, { floor: gy, crit: false });
    showDamage(mon.atk * HURT_ALL * dmgRoll(), 1, c.x, gy + 1.9, c.z);
  },
  blocked: (x, z, r) => isBlocked(x, z, r) || (lifeSpots.length > 0 && LIFE_COLLIDERS.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + r)),
  // 숲 몬스터 스킬 (monsters/monskill.js): 느려짐 · 밀려남/끌려옴 (구르는 중엔 안 받음)
  onSlow: (sec, msg) => { if (me && local.dodge <= 0) honeySlow(sec, msg); },
  onStun: (sec, msg) => { if (me && local.dodge <= 0) stunMe(sec, msg); },
  // 상태 이상 두 갈래: 몬스터 스킬 st 묶음(출혈·감전·중독, shared/monskill.js · 맞았을 때만 불림) → statusMe
  //   보스가 이름으로 거는 것 ('poison' 등, 초, 알림, 능력치: forestboss.js) → bossStatusMe (구르는 중엔 안 받음)
  onStatus: (a, ...r) => { if (typeof a === 'string') { if (me && local.dodge <= 0) bossStatusMe(a, ...r); } else statusMe(a, ...r); },
  // 보스가 쿵 할 때 화면 흔들림: range m 안이면 가까울수록 세게 (구르는 중에도 흔들림 · 더 센 흔들림이 이미 있으면 그대로)
  onQuake: (x, z, power, range) => {
    if (!me) return;
    const k = power * (1 - Math.hypot(me.x - x, me.z - z) / range);
    if (k <= 0.05) return;
    const left = hitShake ? hitShake.k * Math.max(0, 1 - hitShake.t / (hitShake.time ?? HIT_SHAKE.time)) : 0;
    if (k > left) hitShake = { t: 0, k, time: 0.55 };
  }, // 보스 상태 이상: 중독 · 출혈 · 어질어질 · 시야 가림
  onHint: (msg) => toast(msg), // 보스 기믹: 할 일 한 줄
  onPush: (x, z, dist, msg) => { if (me && local.dodge <= 0) { wavePush(x, z, dist); if (msg) toast(msg); } },
};
// 구구(비둘기)가 날아가 앉을 만한 곳: 마을 둥근 나무 꼭대기 언저리, 한동안 가만히 서 있는 캐릭터 머리 위
// get() 은 지금 앉을 자리(월드)를, 못 앉게 되면(캐릭터가 움직이거나 떠남) null 을 돌려줌 → 앉아 있던 구구는 화들짝 날아감
const PERCH_STILL = 3; // 캐릭터가 이만큼(초) 가만히 서 있어야 머리에 앉음
const TREE_PERCHES = WORLD.trees.map((t, i) => treePerch(t, i)).filter(Boolean) // 들판 나무도 WORLD.trees 뒤에 붙어 있다
  .map((p) => ({ x: p.x, z: p.z, get: () => ({ x: p.x, y: p.y - curveDrop(p.x, p.z), z: p.z }) }));
const stillSince = new WeakMap(); // 캐릭터 → 마지막으로 움직인 자리·시각
const headTopOff = new WeakMap(); // 캐릭터 → 머리 꼭대기가 머리 관절보다 얼마나 높은지 (m)
const perchV = new THREE.Vector3();
function stillFor(c) {
  const now = performance.now() / 1000;
  let s = stillSince.get(c);
  if (!s || Math.hypot(c.x - s.x, c.z - s.z) > 0.05 || c.current !== 'idle') stillSince.set(c, (s = { x: c.x, z: c.z, t: now }));
  return now - s.t;
}
const headPerch = (c) => ({
  x: c.x,
  z: c.z,
  get() {
    if (!c.root.parent || !c.root.visible || stillFor(c) < PERCH_STILL) return null;
    const head = c.villager.rig.head;
    head.getWorldPosition(perchV);
    let off = headTopOff.get(c);
    if (off === undefined) { off = new THREE.Box3().setFromObject(head).max.y - perchV.y; headTopOff.set(c, off); }
    return { x: perchV.x, y: perchV.y + off - 0.03, z: perchV.z };
  },
});
// 건물 지붕 (client/src/build.js perches): 건물이 다시 세워지면 그 자리는 사라지므로, 앉아 있던 새는 지금 목록에 그 자리가 없으면 날아감
const roofPerch = (r) => ({ x: r.x, z: r.z, get: () => (buildSites.perches().includes(r) ? { x: r.x, y: r.y - curveDrop(r.x, r.z), z: r.z } : null) });
let roofKey = null, roofList = [];
const roofPerches = () => { const l = buildSites.perches(); if (l !== roofKey) { roofKey = l; roofList = l.map(roofPerch); } return roofList; };
// 고양이 NPC 머리 (client/src/cat-npcs.js): 걷든 일하든 앉아 타고 다니고, 뛰거나 놀라는 동작이면 날아감 · 앉으면 고양이가 성격대로 반응
// 큰 고양이 머리는 귀가 솟아 있어 머리 상자 꼭대기(귀 끝)보다 CAT_CROWN 만큼 아래 정수리에 앉는다
const CAT_CROWN = 0.07;
const catPerch = (cat, i) => ({
  get x() { return cat.char.x; },
  get z() { return cat.char.z; },
  get() {
    if (!catNpcs.perchOk(i)) return null;
    const head = cat.char.villager.rig.head;
    head.getWorldPosition(perchV);
    let off = headTopOff.get(cat.char);
    if (off === undefined) { off = new THREE.Box3().setFromObject(head).max.y - perchV.y - CAT_CROWN; headTopOff.set(cat.char, off); }
    return { x: perchV.x, y: perchV.y + off, z: perchV.z };
  },
  land: () => catNpcs.birdOn(i),
  leave: () => catNpcs.birdOff(i),
});
const CAT_PERCHES = catNpcs.cats.map(catPerch);
const guguPerches = () => [...TREE_PERCHES, ...roofPerches(), ...CAT_PERCHES,...[me, ...[...others.values()].map((o) => o.char)].filter(Boolean).map(headPerch)];
// 들판 몬스터는 시작할 때 한꺼번에 만들지 않고(30마리에 0.5초 넘게 멈춘다), 첫 화면이 뜬 뒤 장면마다 한 마리씩 만든다 (frame 에서)
// 자리와 동작은 시계로 정해지므로 늦게 만들어도 모두의 화면에서 같다
// 어느 자리에 무엇이 몇 레벨로 있는지는 shared/world.js FIELD_MONSTERS (포탈 가까이 낮은 레벨, 멀수록 높은 레벨, 같은 종류 무리)
// 나는 종류(구구·깍깍이)는 나무 꼭대기·가만히 선 캐릭터 머리에 앉으러 다닌다
const FLIES = new Set(['gugu', 'kkakkak', 'jjaek', 'bueong', 'bandi']); // 반딧불이도 부엉이처럼 숲 나무 꼭대기에 내려앉으러 다님
const fieldMonsters = [];
// 들판을 떠나(마을·숲·던전) FIELD_IDLE 초가 지나면 들판 몬스터(FIELD_MOBS)를 치우고, 다시 들어서면 내게 가까운 것부터 장면마다 하나씩 다시 만든다 (fieldTick).
// 마을에 있는 동안 한 마리 부품 0.26MB·물체 80개 × 96마리를 들고 있지 않게. 보스와 보스가 부른 졸개는 그대로 둔다
// shortcut: 치운 동안 다른 학생이 쓰러뜨린 것은 다시 들어서면 살아 있다 (숲 몬스터도 같다), 문제가 되면 서버에 쓰러진 목록을 물어야 한다
const FIELD_IDLE = 60;
// 다음에 만들 몬스터: 보이는 거리 안에서 내게 가장 가까운 것 (없으면 undefined). 한 마리에 이 PC 0.03~0.05초라, 맵의 백 마리 넘는 것을 모두 만들면 들어설 때마다 태블릿이 몇 초씩 느려졌다
function takeNear(queue, mob = (q) => q) {
  let k = -1, best = VIEW.reach + 5;
  if (me) queue.forEach((q, i) => { const m = mob(q), d = Math.hypot(m.x - me.x, m.z - me.z); if (d < best) { best = d; k = i; } });
  return k < 0 ? undefined : queue.splice(k, 1)[0];
}
const fieldMade = new Map(); // FIELD_MOBS 번호 → 만든 몬스터
let fieldQueue = [];
let fieldLeftAt = 0;
let fieldBusy = true; // 둘레 몬스터를 아직 만드는 중 (들판에서 들어올 때 로딩 화면은 이것이 끝난 뒤에 걷는다)
function makeField(i) {
  const m = FIELD_MOBS[i];
  const mon = createPlazaMonsters(scene, { ...monsterOpts, id: `f${i}`, x: m.x, z: m.z, r: m.r, kind: m.kind, lv: m.lv, phase: i * 7.3, perches: FLIES.has(m.kind) ? guguPerches : null });
  fieldMade.set(i, mon);
  return mon;
}
function fieldTick(now) {
  if (!warm.done) return; // 로딩 중에는 warmStep 이 fieldJobs 로 만든다 (셰이더 미리 준비)
  fieldBusy = false;
  if (fieldShown()) {
    fieldLeftAt = 0;
    if (!fieldQueue.length && fieldMade.size < FIELD_MOBS.length) fieldQueue = FIELD_MOBS.map((_, i) => i).filter((i) => !fieldMade.has(i));
    const until = now + (loading.isConnected ? 100 : 0); // 로딩 화면이 덮은 동안은 한 장면에 여러 마리, 게임 중이면 한 마리
    do {
      const next = takeNear(fieldQueue, (i) => FIELD_MOBS[i]);
      if (next === undefined) break;
      fieldBusy = true;
      const mon = makeField(next);
      mon.root.visible = true;
      fieldMonsters.push(mon);
    } while (performance.now() < until);
  } else if (fieldMade.size) {
    fieldQueue = [];
    fieldLeftAt ||= now;
    if (now - fieldLeftAt < FIELD_IDLE * 1000) return;
    for (const m of fieldMade.values()) {
      const k = fieldMonsters.indexOf(m);
      if (k >= 0) fieldMonsters.splice(k, 1);
      ownedMons.delete(m.id);
      m.dispose();
    }
    fieldMade.clear();
  }
}
// 로딩 때는 종류마다 한 마리만 (셰이더·모양 준비). 144마리를 다 만들면 마을에만 있는 학생도 물체 메모리의 4분의 1을 들고 있다가 1분 뒤 버렸다. 나머지는 들판에서 fieldTick 이 가까운 것부터
const fieldFirst = FIELD_MOBS.map((_, i) => i).filter((i) => FIELD_MOBS.findIndex((m) => m.kind === FIELD_MOBS[i].kind) === i);
// 종류마다 첫 구구·첫 짹짹이는 눈·날개 모양을 몸 겉면에 맞춰 빚느라 한 번만 오래 걸린다 (이 PC 0.25~0.3초, 학생 기기 기록 '그린 뒤 583~715ms').
// 게임이 뜬 뒤 장면마다 한 마리씩 만드는 차례에 걸리면 그 장면이 멈춰 보이므로, 로딩 화면이 떠 있는 지금 그 두 마리만 먼저 만든다
// (보이기는 아래 showMap 이 정한다)
const slowFirst = (i) => ['gugu', 'jjaek'].includes(FIELD_MOBS[i].kind);
for (const i of fieldFirst.filter(slowFirst)) fieldMonsters.push(makeField(i));
const fieldJobs = fieldFirst.filter((i) => !slowFirst(i)).map((i) => () => makeField(i));
// 필드보스 철필통대장 (들판 왼쪽 맨 끝 구석 FIELD_BOSS): 와르르 쏟기로 불러낸 졸개는 들판 몬스터 목록에 넣어 맞고 움직이게, 보스가 치우면 뺀다
let boss = null;
fieldJobs.push(() => (boss = createChulBoss(scene, { id: 'b0', // 모두의 화면에서 같은 보스 (피해 나누기·기여도)
  ...monsterOpts, x: FIELD_BOSS.x, z: FIELD_BOSS.z, r: FIELD_BOSS.arena, lv: FIELD_BOSS.lv, heading: FIELD_BOSS.rot, // 들판 가운데를 바라보고 잠
  onSpill(kinds) { // 졸개 소환은 서버에 알려 모두 같이 (서버가 bossSpill 로 전해 주면 쏟는다). 접속 전이면 이 화면에서만
    if (!room) return false;
    room.send('bossSpill', ['b0', ...kinds]);
    return true;
  },
  summon(kind, x, z, lv, id) { // 공격형으로 불려 나와 싸우는 캐릭터에게 덤빔 (id: 서버가 정한 졸개 이름, 모두의 화면에서 같음)
    const m = createPlazaMonsters(scene, { ...monsterOpts, id, x, z, r: 0.6, kind, lv, temper: 'aggro', phase: id ? (Number(id.slice(1)) * 7.3) % 30 : Math.random() * 30 }); // 이름이 같으면 일정도 같게
    m.root.visible = fieldShown();
    fieldMonsters.push(m);
    return m;
  },
  unsummon(m) {
    const i = fieldMonsters.indexOf(m);
    if (i >= 0) fieldMonsters.splice(i, 1);
    m.dispose(); // 장면에서 빼고 그래픽 장치에서도 내린다
  },
})));
// 깊은 숲 몬스터 (shared/forest.js FOREST_MOBS): 숲에 들어서면 필드보스 둘을 먼저, 그다음 가까운 것부터 장면마다 한 마리씩 만들고 (takeNear), 숲을 나가면 모두 치운다
// (들판·마을에 있는 동안은 그리지도 움직이지도 않게 · 자리와 동작은 시계로 정하므로 늦게 만들어도 모두의 화면에서 같다)
const forestMonsters = [];
let forestQueue = [], forestBossQueue = [];
function forestMonstersOn(on) {
  forestQueue = on ? FOREST_MOBS.map((m, i) => ({ ...m, id: `s${i}`, phase: i * 7.3 })) : []; // 's': 숲 ('w' 는 마을 몬스터)
  forestBossQueue = on ? [...FOREST_BOSSES] : []; // 필드보스는 멀어도 만든다 (졸개는 forestMonsters 에 넣었다 뺀다)
  for (const m of forestMonsters.splice(0)) { ownedMons.delete(m.id); m.dispose(); } // 목록을 먼저 비운다 (보스가 졸개를 따로 치우지 않게)
}
// 깊은 숲 필드보스 (shared/forest.js FOREST_BOSSES · client/src/monsters/forestboss.js): 철필통대장처럼 졸개 부르기는 서버를 거쳐 모두 같이
// 안개 늪 필드보스(SWAMP_BOSSES 만년필·왕두꺼비)도 같은 틀: list 는 졸개를 넣는 목록 · shown 은 그 맵에 있는지
function forestBoss(b, list = forestMonsters, shown = () => onForest) {
  return createForestBoss(scene, { ...monsterOpts, id: b.id, kind: b.kind, lv: b.lv, x: b.x, z: b.z, arena: b.arena, heading: b.rot, onSlow: honeySlow,
    onSpill(kinds) {
      if (!room) return false;
      room.send('bossSpill', [b.id, ...kinds]);
      return true;
    },
    summon(kind, x, z, lv, id) {
      const m = createPlazaMonsters(scene, { ...monsterOpts, id, x, z, r: 0.6, kind, lv, temper: 'aggro', phase: id ? (Number(id.slice(1)) * 7.3) % 30 : Math.random() * 30, stay: true }); // stay: 졸개 부엉이가 싸움터를 떠나 나들이 가지 않게
      m.root.visible = shown();
      list.push(m);
      return m;
    },
    unsummon(m) {
      const i = list.indexOf(m);
      if (i >= 0) list.splice(i, 1);
      if (m.id) ownedMons.delete(m.id);
      m.dispose();
    },
  });
}
// 안개 늪 몬스터 (shared/swamp.js SWAMP_MOBS): 숲과 같은 차례로 만들고, 나가면 모두 치운다
const swampMonsters = [];
let swampQueue = [], swampBossQueue = [];
function swampMonstersOn(on) {
  swampQueue = on ? SWAMP_MOBS.map((m, i) => ({ ...m, id: `n${i}`, phase: i * 7.3 })) : []; // 'n': 늪 ('m' 은 서버가 보스 졸개에 씀)
  swampBossQueue = on ? [...SWAMP_BOSSES] : []; // 필드보스 늪지기 만년필·왕두꺼비
  for (const m of swampMonsters.splice(0)) { ownedMons.delete(m.id); m.dispose(); }
}
function swampMake(m) {
  swampMonsters.push(createPlazaMonsters(scene, { ...monsterOpts, id: m.id, x: m.x, z: m.z, r: m.r, kind: m.kind, lv: m.lv, phase: m.phase }));
}
// 깊은 숲 나무 꼭대기 (부엉이가 날아가 앉음): 둥근·길쭉한 나무만. 숲 나무는 들판보다 1.3배 크고 키는 1.35배 더 (forest.js buildTrees)
const FOREST_PERCHES = FOREST_MAP.trees.map((t) => {
  const p = treePerch({ x: t.x, z: t.z, s: t.s * 1.3 }, 0, t.look);
  return p && { x: p.x, z: p.z, get: () => ({ x: p.x, y: p.y * 1.35 - curveDrop(p.x, p.z), z: p.z }) };
}).filter(Boolean);
const forestPerches = () => FOREST_PERCHES;
function forestMake(m) {
  const mon = createPlazaMonsters(scene, { ...monsterOpts, id: m.id, x: m.x, z: m.z, r: m.r, kind: m.kind, lv: m.lv, phase: m.phase, perches: FLIES.has(m.kind) ? forestPerches : null });
  mon.root.visible = onForest;
  forestMonsters.push(mon);
}
// 던전 몬스터 (shared/dungeon.js DG_MOBS): 던전 칸에서 출발한 판 상태(dg: 난이도·사람 수·쓰러진 몬스터)를 받으면 장면마다 한 마리씩 만든다
// 모두 공격형이고 다시 나타나지 않는다: 쓰러져 사라지면(gone) 바로 뺀다 (몬스터 자체는 8초 뒤 다시 나타나려 하므로)
// 나는 종류도 나들이를 떠나지 않는다 (stay: 구역을 떠나지 않아 잡아야 넘어간다). 체력은 정예·함께 들어간 사람 수만큼 (dgMobMul)
// 던전을 나가면 모두 뺀다. 판 상태가 바뀌면 이미 쓰러진 것·다른 칸·다른 난이도·다른 사람 수 것은 빼고, 없는 것은 만든다
const dungeonMonsters = [];
const dgQueue = []; // 만들 몬스터 차례
let dgDead = new Set();
// 빼기: 살아 있으면 먼저 조용히 쓰러뜨려 몬스터끼리 부딪힘 목록에서 몸을 치운다 (그대로 빼면 옛 몸이 남아 같은 자리의 새 몬스터를 막는다)
function dgRemove(m) {
  if (!m.gone) { m.applyHit(m.root.position.x, m.root.position.z, 1e9); m.update(0.001, null); }
  const i = dungeonMonsters.indexOf(m);
  if (i >= 0) dungeonMonsters.splice(i, 1);
  m.root.removeFromParent();
  m.dispose?.(); // 그래픽 장치에서 내린다 (보스는 땅에 그린 꿀 웅덩이·예고까지). 예전에는 떼기만 해서 던전을 돌 때마다 메모리가 쌓였다
}
// 서버가 쓰러졌다고 알려 온 몬스터: 바로 지우지 않고 쓰러짐 동작을 다 보여 준 뒤(gone) 아래 update 에서 치움
// 보스는 die() · 일반 몬스터는 이미 쓰러지는 중이면 그대로 두고, 살아 있으면(남이 잡음) 여기서 쓰러뜨림. 아직 자리를 못 잡았으면 바로 뺀다
function dgFall(m) {
  if (m.gone) return; // 먼지가 가라앉으면 update 에서 치운다
  if (m.die) { m.die(); return; }
  if (m.dying) return;
  m.applyHit(m.root.position.x, m.root.position.z, 1e9);
  if (!m.dying) dgRemove(m);
}
function dgFill() {
  const k = dungeon.slot;
  const d = dungeon.diff;
  const n = dungeon.crowd;
  for (const m of [...dungeonMonsters]) {
    if (m.dgSlot !== k || m.dgDiff !== d || m.dgN !== n) dgRemove(m);
    else if (dgDead.has(m.dgI)) dgFall(m);
  }
  const w = dgCubWait; // 아직 부르지 않은 애기곰도 판이 바뀌거나 쓰러졌으면 치움
  if (w && (w.dgSlot !== k || w.dgDiff !== d || w.dgN !== n || dgDead.has(w.dgI) || !onDungeon)) { dgCubWait = null; dgRemove(w); }
  const u = dgBossWait;
  if (u && (u.dgSlot !== k || u.dgDiff !== d || u.dgN !== n || !onDungeon)) { dgBossWait = null; dgRemove(u); }
  else if (u && dungeon.bossUp) { dgBossWait = null; dungeonMonsters.push(u); u.root.visible = true; u.surface(); }
  dgQueue.length = 0;
  if (!onDungeon || k < 0 || d < 0 || !dungeon.started) return;
  const have = new Set([...dungeonMonsters, dgBossWait].map((m) => m?.dgI));
  dgOf(k).mobs.forEach((mob, i) => { if (!mob.cub && !dgDead.has(i) && !have.has(i)) dgQueue.push(i); }); // 도우미(cub)는 보스와 함께 만든다
}
// 엄마곰이 부르는 애기곰: 엄마곰을 만들 때 숨겨 함께 만들어 두고(그때 그림 준비), 부르면 목록에 넣고 깨운다
// (부르기는 모든 화면에서 같이: 엄마곰 동작 · 늦게 온 화면은 엄마곰의 화난 단계로. 여러 번 불려도 한 번만)
let dgCubWait = null;
// 연꽃 늪의 왕악어: 출발할 때 만들어 숨겨 두었다가 연잎 다리가 떠오르면 목록에 넣는다 (물 건너에서 먼저 때리지 못하게)
let dgBossWait = null;
// 던전 방 기믹(client/src/dungeon-traps.js)이 내 캐릭터에게 하는 일 · 같은 던전의 학생들 (은신한 학생도 발판은 밟는다)
const trapOps = { onAttack: monsterOpts.onAttack, onSlow: honeySlow, onPush: monsterOpts.onPush, onDrag: (x, z) => dragMe(x, z), onHint: monsterOpts.onHint, onQuake: monsterOpts.onQuake };
const trapPeople = () => (monCtx.hidden.length ? [...monCtx.people, ...monCtx.hidden] : monCtx.people);
function dgCallCub() {
  const c = dgCubWait;
  if (!c) return;
  dgCubWait = null;
  if (dgDead.has(c.dgI)) { dgRemove(c); return; }
  c.root.visible = onDungeon;
  dungeonMonsters.push(c);
  c.applyHit(c.root.position.x, c.root.position.z + 1, 0.01); // 깨움 (아프지 않을 만큼)
  toast('엄마곰이 막내의 형을 불렀어요! 굴에서 형 애기곰이 나와요');
}
function dgMake(i) {
  const k = dungeon.slot;
  const diff = dungeon.diff;
  const n = dungeon.crowd;
  if (k < 0 || diff < 0) return;
  const D = dgOf(k);
  const d = D.mobs[i];
  if (!d) return;
  const at = dgWorld(k, d.dx, d.dz);
  if (d.boss && D.key === 'aegom') { // 곰굴 보스 애기곰: 굴 속(DG_DEN)에서 입구 쪽(+z)을 보고 잠. 곰굴 빈터와 굴 속이 싸움터 (굴 속까지 닿게 반지름 +3)
    const zn = D.zones[d.zone];
    const before = new Set(scene.children);
    const b = createAegomBoss(scene, { ...monsterOpts, id: dgMobId(k, i), x: at.x, z: at.z, heading: 0, arena: { ...dgWorld(k, zn.dx, zn.dz), r: zn.r + 3 }, lv: dgMobLv(D, i, diff), diff, hpMul: dgMobMul(D, i, n) * dgBossHp(D, i, diff),
      onSlow: honeySlow, onPush: wavePush });
    Object.assign(b, { dgI: i, dgSlot: k, dgDiff: diff, dgN: n });
    b.root.visible = onDungeon;
    dungeonMonsters.push(b);
    // 애기곰은 털빛(aegomLook) 때문에 셰이더 10개를 따로 쓴다 (2026-12-06 로컬 측정). 곰이 처음 화면에 들어올 때(싸움 시작) 한꺼번에 만들면 화면이 멈추므로,
    // 출발해서 곰을 만드는 지금 바로 준비를 시작하고 그림도 올린다. 몸 밖에 따로 장면에 넣는 꿀 웅덩이·기술 효과(처음엔 숨김)까지 함께
    for (const o of scene.children) if (!before.has(o)) { o.updateMatrixWorld(true); compiled(o); uploadTextures(o); }
    return;
  }
  if (d.boss) { // 숲 던전 보스 (대왕 다람쥐 …): 숲 필드보스 틀 (forestboss.js). 보스방 가운데 쪽(입구 +z)을 보고 자고, 보스방 빈터가 싸움터
    const zn = D.zones[d.zone];
    const before = new Set(scene.children);
    const b = createForestBoss(scene, { ...monsterOpts, id: dgMobId(k, i), kind: d.kind, lv: dgMobLv(D, i, diff), x: at.x, z: at.z, arena: zn.r + 1, heading: 0, onSlow: honeySlow,
      hpMul: dgMobMul(D, i, n) * dgBossHp(D, i, diff), onCall: dgCallCub, diff, onDrag: dragMe,
      onSpill(kinds) { // 졸개 부르기 (모래시계 개미귀신): 필드보스처럼 서버를 거쳐 모두 같이
        if (!room) return false;
        room.send('bossSpill', [dgMobId(k, i), ...kinds]);
        return true;
      },
      summon(kind, x, z, lv, id) {
        const m = createPlazaMonsters(scene, { ...monsterOpts, id, x, z, r: 0.6, kind, lv, temper: 'aggro', phase: id ? (Number(id.slice(1)) * 7.3) % 30 : Math.random() * 30, stay: true });
        Object.assign(m, { dgI: -1, dgSlot: k, dgDiff: diff, dgN: n }); // 이 판 것으로 (dgFill 이 다른 판 것만 치운다)
        m.root.visible = onDungeon;
        dungeonMonsters.push(m);
        return m;
      },
      unsummon(m) {
        if (m.id) ownedMons.delete(m.id);
        if (dungeonMonsters.includes(m)) dgRemove(m);
      } });
    Object.assign(b, { dgI: i, dgSlot: k, dgDiff: diff, dgN: n });
    b.root.visible = onDungeon;
    if (dungeon.bossUp) dungeonMonsters.push(b); else dgBossWait = b;
    const ci = D.mobs.findIndex((m) => m.cub); // 도우미 애기곰 (엄마곰의 굴): 굴 안쪽에서 자며 기다림 (숨김)
    if (ci >= 0 && !dgDead.has(ci) && !dungeonMonsters.some((m) => m.dgI === ci)) {
      if (dgCubWait) dgRemove(dgCubWait);
      const cm = D.mobs[ci], ca = dgWorld(k, cm.dx, cm.dz);
      const c = createAegomBoss(scene, { ...monsterOpts, id: dgMobId(k, ci), x: ca.x, z: ca.z, heading: 0, arena: { ...dgWorld(k, zn.dx, zn.dz), r: zn.r + 1 }, lv: dgMobLv(D, ci, diff), diff, hpMul: dgMobMul(D, ci, n),
        onSlow: honeySlow, onPush: wavePush });
      Object.assign(c, { dgI: ci, dgSlot: k, dgDiff: diff, dgN: n });
      dgCubWait = c; // 아래에서 그림을 준비한 뒤 숨김
    }
    for (const o of scene.children) if (!before.has(o)) { o.updateMatrixWorld(true); compiled(o); uploadTextures(o); }
    if (dgCubWait) dgCubWait.root.visible = false;
    if (dgBossWait) dgBossWait.root.visible = false;
    return;
  }
  const m = createPlazaMonsters(scene, { ...monsterOpts, id: dgMobId(k, i), x: at.x, z: at.z, r: d.r, kind: d.kind, lv: dgMobLv(D, i, diff), temper: 'aggro', phase: i * 7.3 + 5,
    stay: true, hpMul: dgMobMul(D, i, n), grow: d.elite ? DG_ELITE.size : 1 });
  Object.assign(m, { dgI: i, dgSlot: k, dgDiff: diff, dgN: n });
  m.root.visible = onDungeon;
  dungeonMonsters.push(m);
}
// 애기곰의 꿀 웅덩이를 밟음: sec 초 동안 걸음이 느려진다 (처음 밟을 때만 알림)
const HONEY_SLOW = 0.5;
// 흐르는 모래에 끌림 (모래시계 굴 방 · 개미귀신 뒤집기): 장면마다 (dx, dz) m 만큼. 걷는 것과 따로 더해지므로 거슬러 걸으면 버틸 수 있다
function dragMe(dx, dz) {
  if (!me || local.push || isDown()) return;
  const [nx, nz] = resolveMove(me.x, me.z, me.x + dx, me.z + dz, blockers(true, false));
  me.setPose(nx, nz, me.targetRot);
}
// 설산 얼음판 (shared/mountain.js MOUNT_ICE) · 미끄러짐 상태(STATUS.slip): 빠르기가 grip 초에 걸쳐 따라와서, 멈추거나 방향을 바꾸면 가던 쪽으로 밀린다
// 지난 장면에 걸어서 옮긴 만큼을 '가려던 빠르기'로 보고, 실제 빠르기(ice.vx·vz)와의 차이만큼 더 민다. 얼음 밖에서는 걷는 빠르기를 그대로 따라가 두어 얼음에 들어설 때 이어진다
const ice = { vx: 0, vz: 0, px: 0, pz: 0, on: false, puff: 0 };
function iceStep(dt) {
  if (!me || dt <= 0) return;
  const wx = (me.x - ice.px) / dt, wz = (me.z - ice.pz) / dt, jump = Math.hypot(wx, wz) > 16; // 순간 이동·밀려남은 빠르기로 치지 않는다
  const icy = !jump && !local.push && !local.slip && !local.sled && !isDown() && !local.cuffed && (onDungeon ? dungeon.iceAt(me.x, me.z) : (onMount && mountIceAt(me.x, me.z)) || hasStatus('slip')); // 설산 호수 · 온천 굴 얼음방 · 미끄러짐 상태
  if (!icy) { ice.vx = jump ? 0 : wx; ice.vz = jump ? 0 : wz; ice.on = false; ice.px = me.x; ice.pz = me.z; return; }
  const k = Math.min(1, dt / (MOUNT_ICE.grip * iceGrip(myWorn))); // 눈표범 장화: 절반만 밀린다
  ice.vx += (wx * MOUNT_ICE.fast - ice.vx) * k;
  ice.vz += (wz * MOUNT_ICE.fast - ice.vz) * k;
  ice.on = true;
  dragMe((ice.vx - wx) * dt, (ice.vz - wz) * dt);
  const slide = Math.hypot(ice.vx - wx, ice.vz - wz);
  if (slide > 1.5 && (ice.puff -= dt) <= 0) { ice.puff = 0.09; FX.burst('snowpuff', 2, me.x, me.groundY + 0.05, me.z, { floor: me.groundY, power: 0.5, dir: [-ice.vx, -ice.vz], spread: 0.6 }); } // 밀리는 동안 발밑에 얼음 가루
  ice.px = me.x; ice.pz = me.z;
}
// 애기곰이 깨어나며 낸 파동에 밀려남: (x, z) 에서 바깥쪽으로 dist m 만큼 미끄러짐 (아프지 않음)
const PUSH_TIME = 0.45;
function wavePush(x, z, dist) {
  if (!me) return;
  if (local.fishing) stopFishing();
  const rot = Math.hypot(me.x - x, me.z - z) > 0.01 ? Math.atan2(me.x - x, me.z - z) : Math.random() * Math.PI * 2;
  local.push = { rot, dist, t: 0 };
}
// 기절 (STATUS.stun): sec 초 동안 행동불능 — 걷기·공격·스킬·구르기가 모두 막힌다 (local.hurt 를 기절 끝까지 붙잡아 둠, 프레임에서)
// 맞아 움찔하는 동안과 달리 기절 중에는 몬스터 공격을 그대로 맞는다 (monsterOpts.onAttack)
const stunnedMe = () => local.stunUntil > performance.now();
function stunMe(sec, msg) {
  if (!me || !(sec > 0) || isDown()) return;
  if (!stunnedMe()) { toast(msg ?? '기절했어요! 잠깐 꼼짝 못 해요'); FX.damage('기절!', me.x, me.groundY + 2.35, me.z, STATUS.stun.color, 0.9); }
  if (local.fishing) stopFishing();
  local.stunUntil = me.stunUntil = Math.max(local.stunUntil ?? 0, performance.now() + sec * 1000);
  sendStatus('stun', local.stunUntil);
  local.act = ANIM.HURT;
  local.actLeft = actTime(ANIM.HURT);
  local.hurt = Math.max(local.hurt, sec);
}
function honeySlow(sec, msg = '끈적끈적 꿀을 밟았어요! 잠깐 느려져요') {
  const now = performance.now();
  if (!(local.slowUntil > now)) toast(msg);
  local.slowUntil = me.slowUntil = now + sec * 1000;
  sendStatus('slow', local.slowUntil);
}
// 보스가 거는 상태 이상 (STATUS · forestboss.js onStatus): sec 초 동안. 다시 걸리면 더 늦게 끝나는 쪽으로
// 중독·출혈: tick 초마다 건 보스 공격력 × dmg (내 방어력만큼 덜) 만큼 닳는다. 체력이 1 아래로는 닳지 않는다 (상태 이상만으로 쓰러지지 않게)
// 어질어질: 걷는 방향이 좌우로 비틀 (이동에서) · 시야 가림: 화면 가장자리에 먹물 (#ink-blind)
const DOT_STATUS = ['poison', 'bleed'];
const STATUS_LIST = ['poison', 'bleed', 'dizzy', 'blind'];
const statusOn = (kind, now = performance.now()) => local[`${kind}Until`] > now;
function bossStatusMe(kind, sec, msg, mon) {
  const S = STATUS[kind];
  if (!me || !S || !(sec > 0)) return;
  const now = performance.now(), key = `${kind}Until`;
  if (!statusOn(kind, now)) {
    toast(msg ?? `${S.name}!`);
    FX.damage(`${S.name}!`, me.x, me.groundY + 2.35, me.z, S.color, 0.9);
    local[`${kind}Tick`] = now + (S.tick ?? 1) * 1000;
  }
  local[key] = me[key] = Math.max(local[key] ?? 0, now + sec * 1000);
  if (DOT_STATUS.includes(kind)) local[`${kind}Dmg`] = Math.max(1, (mon?.atk ?? 10) * (S.bossDmg ?? S.dmg ?? 0.1) * defCut(ab.def) * hurtNow());
  sendStatus(kind, local[key]);
}
const inkBlind = document.createElement('div');
inkBlind.id = 'ink-blind';
document.body.appendChild(inkBlind);
function statusStep(now) {
  for (const k of DOT_STATUS) {
    if (!statusOn(k, now) || now < local[`${k}Tick`]) continue;
    local[`${k}Tick`] += (STATUS[k].tick ?? 1) * 1000;
    if (!me) continue;
    const dmg = local[`${k}Dmg`] ?? 1, over = myShield.absorb(dmg); // 보호막이 먼저 깎인다
    const cut = Math.max(0, Math.min(over, stats.hp - 1));
    const d = dmg - over + cut;
    if (d <= 0) continue;
    stats.hp -= cut;
    FX.damage(`${Math.max(1, Math.round(d))}`, me.x + (Math.random() - 0.5) * 0.4, me.groundY + 1.7, me.z, STATUS[k].color, 0.8);
  }
  const bl = statusOn('blind', now) ? Math.min(1, (local.blindUntil - now) / 600) : 0; // 끝나기 0.6초 전부터 걷힘
  const op = bl ? bl.toFixed(2) : '0';
  if (inkBlind.style.opacity !== op) inkBlind.style.opacity = op;
}
// 어질어질: 걷는 방향을 좌우로 비틀어 (라디안). 안 걸렸으면 0
const dizzyTwist = (now) => (statusOn('dizzy', now) ? Math.sin(now / 230) * 0.75 + Math.sin(now / 97) * 0.25 : 0);
// 내 상태 이상 칸 (HP 바 밑, index.html #status-fx): 지금 걸린 것만 그림 + 이름 + 남은 초.
// 느려짐은 꿀 웅덩이·몬스터 스킬(시간) 과 안개 늪 진흙물(서 있는 동안) 을 한 칸에 모은다
const statusFx = $id('status-fx');
let statusFxKey = '';
let mudToastAt = 0; // 진흙물 알림은 늪에 한 번 들어올 때마다 한 번만 (늪을 나가면 0)
const inMud = (c) => !!c && (onSwamp ? swampMudAt(c.x, c.z) : onAbyss ? abyss.mudAt(c.x, c.z) : onDungeon && dgMudAt(c.x, c.z)); // 진흙물 (안개 늪 · 연꽃 늪 던전)
function statusFxTick(now) {
  statusStep(now);
  const mud = inMud(me);
  if (!onSwamp && !onDungeon) mudToastAt = 0;
  else if (mud && !mudToastAt) { mudToastAt = now; toast('진흙물에 빠졌어요! 걷기·공격이 느려져요'); }
  const untilOf = (k) => Math.max(statusOn(k, now) ? local[`${k}Until`] : 0, myStatus[k]?.until > now ? myStatus[k].until : 0); // 보스가 건 것 · 몬스터 스킬이 건 것 중 늦게 끝나는 쪽
  const kinds = ['poison', 'bleed', 'shock', 'dizzy', 'blind'].filter((k) => untilOf(k) > 0);
  if (!statusFxKey && !mud && !(local.stunUntil > now) && !(local.slowUntil > now) && !kinds.length) return; // 아무것도 안 걸림: 글을 만들지 않는다
  const list = [];
  const left = (t) => `${Math.ceil((t - now) / 1000)}초`;
  if (local.stunUntil > now) list.push(['stun', ei(STATUS.stun.icon), STATUS.stun.name, left(local.stunUntil)]);
  const slow = [mud && '진흙물', local.slowUntil > now && left(local.slowUntil)].filter(Boolean);
  if (slow.length) list.push(['slow', ICO.snail, STATUS.slow.name, slow.join(' · ')]);
  for (const k of kinds) list.push([k, ei(STATUS[k].icon), STATUS[k].name, left(untilOf(k))]);
  const key = list.map((x) => x.join('|')).join('/');
  if (key === statusFxKey) return;
  statusFxKey = key;
  statusFx.classList.toggle('hidden', !list.length);
  statusFx.innerHTML = list.map(([k, ic, nm, sub]) => `<span class="fx ${k}" title="${nm}">${ic}<b>${nm}</b><small>${sub}</small></span>`).join('');
}
// 켜져 있는 버프 스킬 (아래쪽 도구·소모품 줄 바로 위, index.html #buffs): 스킬 그림이 지난 시간만큼 가려진다 (buff-cells.js). 파티창에도 같은 것이 나온다
// 새 버프 스킬은 BUFFS 에 '스킬 이름: 끝나는 때(ms)를 주는 함수'만 더하면 된다 (길이는 SKILLS 의 dur)
const BUFFS = {
  knightStance: () => local.stanceUntil,
  sureShot: () => me.sureUntil,
  dogCall: () => me.dogUntil,
  quickLoad: () => me.quickUntil,
  heat: () => heatUntil(me), // 과열: 퀵로딩이 끝난 뒤 볼트를 못 쏘는 동안
  bless: () => myBless?.until,
  braveSong: () => heard.song,
  swiftSong: () => heard.swift,
  tune: () => heard.tune, // 신나는 가락: 곁에 있는 동안 이어지는 오라라 남은 시간 없이 그림만
  protect: () => myWard?.until, // 보호막이 다 깎여도 체력·방어력은 남는다
  haste: () => me.hasteUntil,
  insight: () => me.insightUntil,
  wish: () => myWish?.until,
  healSong: () => myRegen?.until,
  holyBless: () => me.holyUntil,
  clone: () => me.cloneUntil,
  inertia: () => (inertiaNow() > 0 ? Infinity : 0), // 관성: 남은 시간 없이, 지금 오른 공격력만 칸에 적는다
  taunt: () => local.tauntUntil,
  swiftness: () => me.swiftnessUntil,
  rush: () => rush.until(performance.now()),
  flow: () => flow.until(performance.now()),
  stealth: () => me.stealthUntil,
};
const BUFF_STACKS = { rush, flow, wish: { count: () => `+${myWish?.stat ?? 0}` }, clone: { count: () => `${Math.round(ninjaClones.rate(me) * 100)}%` }, inertia: { count: (now) => `+${Math.round(inertiaNow(now) * 100)}%` } }; // 쌓이는 버프: 칸에 쌓인 수도 보인다
const drawBuffs = buffCells($id('buffs'));
let myBuffs = []; // 지금 켜진 것 [[스킬 이름, 끝나는 때(ms), 쌓인 수(쌓이는 버프만)], …]
function buffTick(now) {
  myBuffs = me && !onArena ? Object.keys(BUFFS).map((id) => [id, BUFFS[id]() ?? 0, BUFF_STACKS[id]?.count(now)]).filter((b) => b[1] > now) : []; // 대결장에서는 아래쪽 줄과 함께 숨긴다
  drawBuffs(myBuffs, now);
}
// 내 상태 이상을 친구 화면에 알린다 (PLAYER_STATUS → 친구 화면의 char[이름 + 'Until']). 꿀 웅덩이처럼 매 장면 다시 걸려도
// 끝나는 때가 보낸 것보다 0.5초 넘게 늘었을 때만 보낸다
const statusSent = {};
function sendStatus(kind, until) {
  if (until - (statusSent[kind] ?? 0) < 500) return;
  statusSent[kind] = until;
  room?.send('status', [kind, Math.round((until - performance.now()) / 100)]);
}
// ── 몬스터 스킬 상태 이상 (출혈 · 감전 · 중독, shared/monskill.js st) ──
// 학생 체력은 내 화면이 세므로 상태도 내 화면에서 돈다: 출혈·중독은 tick 초마다 건 몬스터 공격력 × 배수 (방어력·그 스킬 속성 내성만큼 덜)
// 감전은 걸음 STATUS.shock.move 배 (느려짐과 겹치면 센 쪽) · 전기 속성 스킬을 STATUS.shock.dmg 만큼 더 아프게 맞음 (getHit). 다시 걸리면 시간만 새로
const myStatus = {}; // 이름 → { until, next, n, atk, el } (ms)
const MSG_ON = { slip: '미끄러워요! 가던 쪽으로 밀려요', bleed: '피가 나요! 잠깐 아파요', shock: '감전됐어요! 찌릿찌릿 느려지고 전기에 더 아파요', poison: '중독됐어요! 갈수록 아파요' };
const hasStatus = (kind) => myStatus[kind]?.until > performance.now();
function statusMe(st, mon, from) {
  if (!me || !st) return;
  const now = performance.now();
  for (const [kind, chance] of Object.entries(st)) {
    const S = STATUS[kind];
    if (!S || Math.random() >= chance) continue;
    const was = myStatus[kind]?.until > now ? myStatus[kind] : null;
    if (!was) { toast(`${from ? `${from}: ` : ''}${MSG_ON[kind] ?? `${S.name}!`}`); FX.damage(`${S.name}!`, me.x, me.groundY + 2.35, me.z, S.color, 0.9); }
    myStatus[kind] = { until: now + S.time * 1000, next: was?.next ?? now + (S.tick ?? 1) * 1000, n: was?.n ?? 0, atk: Math.max(was?.atk ?? 0, mon?.atk ?? 0), el: mon?.hitEl ?? 'neutral' };
    me[`${kind}Until`] = myStatus[kind].until;
    sendStatus(kind, myStatus[kind].until);
  }
}
function clearMyStatus() {
  for (const k of Object.keys(myStatus)) { delete myStatus[k]; if (me) me[`${k}Until`] = 0; }
  for (const k of STATUS_LIST) { local[`${k}Until`] = 0; if (me) me[`${k}Until`] = 0; } // 보스가 건 것도 (쓰러지면 풀림)
}
// 매 장면: 출혈·중독 피해 (중독은 몇 번째인지만큼 세짐)
function myStatusStep(now) {
  if (!me) return;
  for (const [kind, b] of Object.entries(myStatus)) {
    const S = STATUS[kind];
    if (now > b.until + 50) { delete myStatus[kind]; continue; }
    if (kind === 'shock' || !S.dmg || now < b.next) continue;
    b.next += S.tick * 1000;
    b.n++;
    const dmg = b.atk * S.dmg * (kind === 'poison' ? b.n : 1) * dmgRoll() * defCut(ab.def) * hurtNow() * resistCut(ab.resist, b.el);
    FX.damage(`${Math.max(1, Math.round(dmg))}`, me.x, me.groundY + 1.9, me.z, S.color, 0.75);
    if (loseHp(dmg)) return;
  }
}
// 마을 몬스터: 마을 곳곳 풀밭에 드문드문 한 마리씩 (shared/world.js VILLAGE_MOBS). 들판 몬스터처럼 첫 화면 뒤에 한 마리씩 만든다
const villageMonsters = [];
VILLAGE_MOBS.forEach((m, i) => fieldJobs.push(() => {
  const v = createPlazaMonsters(scene, { ...monsterOpts, id: `w${i}`, x: m.x, z: m.z, r: m.r, kind: m.kind, lv: m.lv, phase: i * 7.3 + 3, perches: FLIES.has(m.kind) ? guguPerches : null });
  v.root.visible = !onField;
  villageMonsters.push(v);
}));
// 광장 새 (shared/world.js PLAZA_BIRDS): 광장 안팎을 돌아다님 · 마을 몬스터 번호 뒤를 이어 w 로 (보이기·맞기는 마을 몬스터와 같이)
PLAZA_BIRDS.forEach((m, i) => fieldJobs.push(() => {
  const v = createPlazaMonsters(scene, { ...monsterOpts, id: `w${VILLAGE_MOBS.length + i}`, x: m.x, z: m.z, roam: m.roam, kind: m.kind, lv: m.lv, phase: m.phase, perches: guguPerches });
  v.root.visible = !onField;
  villageMonsters.push(v);
}));
// 사육장 몬스터: 서버가 보내는 마을 상태(v.ranch)대로 울타리 안 칸마다 한 마리씩. 이 화면에서만 움직이고 맞지 않는다 (순한 pen 몬스터)
const ranchMons = [];
function syncRanch(v) {
  const list = v?.ranch ?? [];
  const key = (e) => `${e[0]}:${e[1]}:${e[2]}`;
  let same = 0;
  while (same < ranchMons.length && same < list.length && ranchMons[same].key === key(list[same])) same++;
  while (ranchMons.length > same) ranchMons.pop().dispose(); // 데려가거나 선생님이 되돌림: 달라진 자리부터 다시
  for (let i = ranchMons.length; i < list.length; i++) {
    const [kind, lv] = list[i];
    const at = ranchSpot(i);
    ranchMons.push(Object.assign(createPlazaMonsters(scene, { x: at.x, z: at.z, r: 0.5, kind, lv, phase: i * 7.3, pen: true, blocked: (x, z, r) => !inRanch(x, z, r) }), { key: key(list[i]) }));
  }
}
// 나무 그물 던지기: NET_REACH m 안 가장 가까운 몬스터에게. 체력이 절반 넘게 남았으면 안 던진다 (잡힐지는 서버가 굴린다)
const NET_REACH = 3;
function throwNet() {
  const n = bag.get('woodnet') ?? 0;
  if (!me || !room) return `나무 그물 ×${n}`;
  let best = null;
  let bd = NET_REACH;
  for (const m of hereMonsters()) {
    const d = Math.hypot(m.root.position.x - me.x, m.root.position.z - me.z);
    if (m.id && m.hp > 0 && d < bd) { bd = d; best = m; }
  }
  if (!best) return `나무 그물 ×${n}: 가까이에 몬스터가 없어요. 체력이 반 아래인 몬스터 곁에서 던져요`;
  const name = best.stats.name;
  if (!petOf(petKey(best.kind, best.stats.lv))) return `${eun(name)} 그물로 잡을 수 없어요. 다른 몬스터를 찾아봐요`;
  const r = best.hp / best.stats.hp;
  if (r > NET_HP) return `${eun(name)} 아직 힘이 넘쳐요. 체력을 반보다 적게 줄인 뒤 던져요`;
  if (local.actLeft > 0 || local.fishing) return `나무 그물 ×${n}: 하던 동작이 끝난 뒤에 던져요`;
  // 몬스터 쪽으로 돌아서 던지는 동작 → 손을 놓는 순간(hitFx 'netThrow') 그물이 날아가 덮을 때 서버에 잡기를 묻는다
  me.setPose(me.x, me.z, Math.atan2(best.root.position.x - me.x, best.root.position.z - me.z));
  pendingNet = best;
  startAct(ANIM.NET_THROW);
  return `${name}에게 나무 그물을 던져요!`;
}
let pendingNet = null; // 내가 던지려는 몬스터 (손을 놓는 순간까지)
let myNet = null; // 내가 던져 덮고 있는 그물 (서버 결과를 기다림)
// 그물이 덮을 자리: 몬스터 발밑 (쓰러졌으면 null) · 그물 크기는 몬스터 몸 크기에 맞춤
const monAt = (m) => () => (m.hp > 0 ? m.root.position : null);
const netSize = (m) => Math.max(0.4, (m.colliders()[0]?.r ?? 0.3) * 1.6);
// 손을 놓는 순간 (내 캐릭터·다른 학생 모두): 내 것은 고른 몬스터에게, 다른 학생 것은 앞쪽 가까운 몬스터(없으면 앞 땅)에
function launchNet(char) {
  const hand = new THREE.Vector3();
  (char.villager.rig?.handR ?? char.root).getWorldPosition(hand);
  if (char === me) {
    const mon = pendingNet;
    pendingNet = null;
    if (!mon) return;
    myNet = nets.throw(hand, monAt(mon), netSize(mon), () => {
      if (!(mon.hp > 0)) { myNet?.done(false); toast('몬스터가 먼저 사라졌어요. 그물은 그대로 있어요'); return; } // 그물은 쓰지 않은 셈 (서버에 안 물음)
      room?.send('capture', [mon.id, mon.kind, mon.stats.lv, Math.round((mon.hp / mon.stats.hp) * 1000)]);
    });
    return;
  }
  const fx = Math.sin(char.targetRot);
  const fz = Math.cos(char.targetRot);
  let best = null;
  let bd = NET_REACH + 0.5;
  for (const m of hereMonsters()) {
    const dx = m.root.position.x - char.x, dz = m.root.position.z - char.z;
    const d = Math.hypot(dx, dz);
    if (m.hp > 0 && d < bd && dx * fx + dz * fz > 0) { bd = d; best = m; }
  }
  const spot = { x: char.x + fx * 2.5, y: char.groundY, z: char.z + fz * 2.5 };
  nets.throw(hand, best ? monAt(best) : () => spot, best ? netSize(best) : 0.45);
}
// ── 몬스터 함께 보기: 서버가 몬스터마다 가장 가까운 학생 한 명에게 맡긴다 (monOwn). 맡은 화면이 할 일을 정해 상태를 보내고(monSync),
// 다른 화면은 받은 대로 따라 그린다 → 모든 학생 화면에서 같은 몬스터가 같은 학생을 쫓고 같은 때 공격한다
// 이 화면은 1초마다 둘레 몬스터와 거리를 알려 맡을 몬스터를 정하게 한다 (monNear)
const MON_CLAIM = 30; // 이만큼(m) 안의 몬스터만 알림 (서버 MON_CLAIM 과 같게)
const ownedMons = new Set(); // 서버가 이 화면에 맡긴 몬스터 id
let monNearAt = 0;
const monById = (id) => plazaMonsters.find((m) => m.id === id) ?? fieldMonsters.find((m) => m.id === id) ?? villageMonsters.find((m) => m.id === id) ?? dungeonMonsters.find((m) => m.id === id) ?? forestMonsters.find((m) => m.id === id) ?? swampMonsters.find((m) => m.id === id) ?? desertMonsters.find((m) => m.id === id) ?? mountMonsters.find((m) => m.id === id) ?? raidMonsters.find((m) => m.id === id) ?? rushMonsters.find((m) => m.id === id) ?? abyss.monsters.find((m) => m.id === id);
// 몬스터가 상대할 수 있는 학생: 나와 같은 맵에 있는 학생들 (다른 학생은 화면에 그리는 자리로)
const monCtx = { sid: null, people: [], mercs: [], hidden: [], taunt: null, mon: null, freeTaunt() { taunts.end(monCtx.mon); } }; // taunt: 지금 움직일 몬스터(mon)를 도발한 기사 sid · freeTaunt: 그 도발을 푼다 · mercs: 이 맵의 고양이 용병 (때린 용병에게만 반격 · 보스 기믹은 용병을 세지 않게 people 과 나눈다) · hidden: 은신한 학생 (몬스터가 알아보지 못함 · 맞으면 경계, 보스는 마구잡이 공격)
const monSpots = [];
function monPeople() {
  monCtx.sid = room?.sessionId ?? null;
  monCtx.people.length = 0;
  monCtx.hidden.length = 0;
  if (!room) return null;
  mercs.spots(monCtx.mercs);
  // 칸은 다시 쓴다 (몬스터는 이 목록을 그 장면 안에서만 본다): 매 장면 학생 수만큼 새 물체를 만들지 않게
  let k = 0;
  const put = (sid, x, z, hide) => { const p = monSpots[k++] ??= { sid: null, x: 0, z: 0 }; p.sid = sid; p.x = x; p.z = z; (hide ? monCtx.hidden : monCtx.people).push(p); };
  const watching = (sid) => onRush && monRush.state.down.has(sid); // 몬스터 러시에서 쓰러져 쉼터에서 구경하는 학생: 몬스터가 노리지 않는다
  if (me) put(room.sessionId, me.x, me.z, stealthOn(me) || watching(room.sessionId));
  for (const [sid, o] of others) {
    const c = o.char;
    if (c.root.parent && inField(c.x, c.z) === onField && inForest(c.x, c.z) === onForest && inSwamp(c.x, c.z) === onSwamp && inRaid(c.x, c.z) === onRaid && inDesert(c.x, c.z) === onDesert && inMount(c.x, c.z) === onMount) put(sid, c.x, c.z, stealthOn(c) || watching(sid)); // 숲·늪도 들판 쪽이라 따로 본다
  }
  return monCtx;
}
// 장면마다: 맡은 몬스터 상태 보내기 · 1초마다 둘레 몬스터 알리기
function syncMonsters(now) {
  if (!room) return;
  const out = [];
  for (const m of hereMonsters()) {
    if (!m.id || m.server) continue; // m.server: 서버가 움직이는 레이드 보스 (맡기지 않는다)
    const own = ownedMons.has(m.id);
    if (own !== m.owned) m.setOwned(own);
    if (!own) continue;
    const s = m.syncOut(now);
    if (s) out.push([m.id, ...s]);
  }
  if (out.length) room.send('monSync', out);
  if (me && now - monNearAt > 1000) {
    monNearAt = now;
    const near = [];
    for (const m of hereMonsters()) {
      if (!m.id || m.server) continue;
      const d = Math.hypot(m.root.position.x - me.x, m.root.position.z - me.z);
      if (d < MON_CLAIM) near.push([m.id, Math.round(d * 100)]);
    }
    if (near.length) room.send('monNear', near);
  }
}
let onField = false; // 지금 들판에 있는지 (내 자리로 정함)
let onDungeon = false; // 지금 들판 던전에 있는지 (던전도 들판으로 친다: onField 도 참)
const FOREST_GATE = PORTALS.find((p) => p.to === PORTALS.findIndex((q) => q.lock === 'forest')); // 숲 → 들판 포탈 (숲 입구)
let onForest = false; // 지금 깊은 숲에 있는지 (숲도 들판으로 친다: onField 도 참)
let onSwamp = false; // 지금 안개 늪에 있는지 (늪도 들판으로 친다: onField 도 참)
const SWAMP_GATE = PORTALS[PORTALS.find((p) => p.name === '안개 늪').to]; // 늪 → 들판 포탈 (늪 입구)
let onRaid = false; // 지금 레이드 싸움터에 있는지 (레이드도 들판으로 친다: onField 도 참)
let onRush = false; // 지금 몬스터 러시 야영지에 있는지 (야영지도 들판으로 친다: onField 도 참)
let onAbyss = false; // 지금 지하 던전 칸에 있는지 (지하 던전도 들판으로 친다: onField 도 참)
const rushMonsters = []; // 야영지 몬스터 (rushSync 가 만들고 치운다)
// 빼기 (dgRemove 와 같은 까닭: 살아 있으면 먼저 조용히 쓰러뜨려 몬스터끼리 부딪힘 목록에서 몸을 치운다)
function rushRemove(m) {
  if (!m.gone) { m.applyHit(m.root.position.x, m.root.position.z, 1e9); m.update(0.001, null); }
  const i = rushMonsters.indexOf(m);
  if (i >= 0) rushMonsters.splice(i, 1);
  if (m.id) ownedMons.delete(m.id);
  m.root.removeFromParent();
  m.dispose?.();
}
// 몬스터 러시 몬스터 맞추기: 서버가 알려 준 판 상태(monRush.state: 라운드 · 나온 수 · 쓰러진 차례)대로 만들고 치운다
// 떼 구성은 씨앗과 라운드로 모든 화면이 똑같이 셈한다 (shared/rush.js rushWave). 다른 판·지난 라운드 것은 빼고, 쓰러졌다고 알려 온 것은 쓰러뜨린다
function rushSync() {
  const st = monRush.state, k = me ? rushSlot(me.x, me.z) : -1;
  const on = onRush && k >= 0 && st.round > 0;
  for (const m of [...rushMonsters]) {
    if (!on || m.ruK !== k || m.ruR !== st.round || m.ruSeed !== st.seed) rushRemove(m);
    else if (st.dead.has(m.ruI) && !m.gone && !m.dying && !m.ruFell) { m.ruFell = true; m.applyHit(m.root.position.x, m.root.position.z, 1e9); if (!m.ruBoss && !m.dying) rushRemove(m); } // 친구가 잡음: 쓰러지는 모습을 보여 준 뒤 장면 갱신에서 치운다
  }
  const key = `${k}:${st.round}:${st.seed}`;
  if (!on || st.phase !== RUSH_PHASE.fight || key !== rushDropKey) rushDrops.clear(); // 지난 라운드·다른 판의 떨어지는 예고는 버린다
  rushDropKey = key;
  if (!on || st.phase !== RUSH_PHASE.fight) return;
  const have = new Set(rushMonsters.map((m) => m.ruI));
  const wave = rushWave(st.seed, st.round, st.base);
  for (let i = 0; i < Math.min(st.out, wave.length); i++) {
    if (st.dead.has(i) || have.has(i) || rushDrops.has(i)) continue;
    if (wave[i].sky) { // 하늘에서: 예고 원 → 떨어짐 → 그 자리에 세운다 (장면 갱신의 rushLand)
      const at = rushDropAt(k, st.seed, st.round, i);
      monRush.dropFx(at.x, at.z);
      rushDrops.set(i, { at, due: performance.now() + (RUSH_DROP.warn + RUSH_DROP.fall) * 1000 });
    } else rushMake(k, i, wave[i], wave[i].boss ? rushBossSpawn(k) : rushSpawn(k, wave[i].cave, i));
  }
}
const rushDrops = new Map(); // 떼 안 차례 → { at 떨어질 자리, due 닿는 때 }
let rushDropKey = '';
// 다 떨어진 것을 세운다 (장면마다)
function rushLand() {
  const st = monRush.state, k = me ? rushSlot(me.x, me.z) : -1, now = performance.now();
  for (const [i, d] of rushDrops) {
    if (now < d.due) continue;
    rushDrops.delete(i);
    if (k < 0 || st.dead.has(i)) continue;
    rushMake(k, i, rushWave(st.seed, st.round, st.base)[i], d.at);
    FX.burst('dust', 14, d.at.x, 0.3, d.at.z, { floor: 0, power: 1.4, ring: true });
  }
}
// 러시 몬스터 한 마리 (w: 떼 구성의 그 차례 · at: 세울 자리). 보스는 사냥터 보스를 그대로 쓴다: 싸움터를 넓게 줘 제자리로 돌아가지 않게 하고, 바로 깨운다
// 보스의 졸개 부르기는 끈다 (떼가 따로 나온다 · 불려 나온 졸개는 처치하면 경험치가 생긴다)
function rushMake(k, i, w, at) {
  const st = monRush.state, R = rushRound(st.round, st.base, st.n, st.merc >= 0), id = rushMobId(k, st.round, i);
  let m;
  if (w.boss) {
    const before = new Set(scene.children);
    const opts = { ...monsterOpts, id, x: at.x, z: at.z, lv: R.bossLv, hpMul: R.bossHp, heading: at.rot, onSpill: () => true, summon: () => null, unsummon: () => {} };
    m = w.kind === 'chul' ? createChulBoss(scene, { ...opts, r: 60 }) : createForestBoss(scene, { ...opts, kind: w.kind, arena: 60, onSlow: honeySlow, onDrag: dragMe });
    for (const o of scene.children) if (!before.has(o)) { o.updateMatrixWorld(true); compiled(o); uploadTextures(o); } // 처음 보일 때 화면이 멈추지 않게 (dgMake 와 같음)
    m.applyHit(at.x - 1, at.z, 0.01); // 자고 있지 않게 깨움 (아프지 않을 만큼)
  } else m = createPlazaMonsters(scene, { ...monsterOpts, id, x: at.x, z: at.z, r: 1, kind: w.kind, lv: R.lv, temper: 'aggro', phase: i * 7.3 + st.round, stay: true, horde: true, hpMul: R.hpMul });
  Object.assign(m, { ruI: i, ruK: k, ruR: st.round, ruSeed: st.seed, ruBoss: !!w.boss });
  rushMonsters.push(m);
}
let onDesert = false; // 지금 사막에 있는지 (사막도 들판으로 친다: onField 도 참)
let mount = null; // 눈꽃 설산 (shared/mountain.js): 넓어서 처음 들어갈 때 만든다 (landReady)
let onMount = false; // 지금 설산에 있는지 (설산도 들판으로 친다: onField 도 참)
const MOUNT_GATE = PORTALS.find((p) => p.mount); // 설산 → 마을 포탈 (설산 입구)
// 눈꽃 설산 몬스터 (shared/mountain.js MOUNT_MOBS): 사막처럼 가까운 무리만 만들고 멀어지면 치운다
const mountMonsters = [];
const mountMade = new Map(); // MOUNT_MOBS 번호 → 만든 몬스터
let mountQueue = [];
let mountScanAt = 0;
function mountClear() {
  mountQueue = [];
  mountMade.clear();
  for (const m of mountMonsters.splice(0)) { ownedMons.delete(m.id); m.dispose(); }
}
function mountTick(now) {
  if (!onMount || !me) return;
  if (!mountMonsters.some((m) => m.id === MOUNT_BOSSES[0].id)) for (const b of MOUNT_BOSSES) mountMonsters.push(forestBoss(b, mountMonsters, () => onMount)); // 필드보스는 멀어도 늘 있다 (다시 나타나는 시각을 셈)
  if (now >= mountScanAt) {
    mountScanAt = now + 250;
    mountQueue = [];
    MOUNT_MOBS.forEach((m, i) => {
      const d = Math.hypot(m.x - me.x, m.z - me.z), mon = mountMade.get(i);
      if (!mon) { if (d < DESERT_NEAR) mountQueue.push([d, i]); return; }
      if (d < DESERT_FAR || !mon.calm || ownedMons.has(mon.id)) return;
      mountMade.delete(i);
      mountMonsters.splice(mountMonsters.indexOf(mon), 1);
      mon.dispose();
    });
    mountQueue.sort((a, b) => a[0] - b[0]);
  }
  while (mountQueue.length) { // 장면마다 한 마리 (가림막 뒤에서는 여러 마리)
    const i = mountQueue.shift()[1], m = MOUNT_MOBS[i];
    const mon = createPlazaMonsters(scene, { ...monsterOpts, id: `i${i}`, x: m.x, z: m.z, r: m.r, kind: m.kind, lv: m.lv, phase: i * 7.3 }); // 'i': 설산
    mountMade.set(i, mon);
    mountMonsters.push(mon);
    if (performance.now() >= hurry()) break;
  }
}
const DESERT_GATE = PORTALS[PORTALS.find((p) => p.name === '사막').to]; // 사막 → 들판 포탈 (사막 입구)
// 모래바람 사막 몬스터 (shared/desert.js DESERT_MOBS): 마릿수가 숲의 두 배가 넘어 가까운 무리만 만들고 멀어지면 치운다 (태블릿)
// 0.25초마다 45m 안의 것을 가까운 차례로 줄 세워 장면마다 두 마리씩 만들고, 60m 넘게 떨어져 한가한(calm) 것은 치운다
// 자리와 동작은 시계로 정하므로 치웠다 다시 만들어도 모두의 화면에서 같다 (다친·싸우는·쓰러진 것은 calm 이 아니라 남는다)
const desertMonsters = [];
const DESERT_NEAR = 45, DESERT_FAR = 60;
const desertMade = new Map(); // DESERT_MOBS 번호 → 만든 몬스터
let desertQueue = [];
let desertScanAt = 0;
function desertClear() {
  desertQueue = [];
  desertMade.clear();
  for (const m of desertMonsters.splice(0)) { ownedMons.delete(m.id); m.dispose(); }
}
function desertTick(now) {
  if (!onDesert || !me) return;
  if (!desertMonsters.some((m) => m.id === DESERT_BOSSES[0].id)) for (const b of DESERT_BOSSES) desertMonsters.push(forestBoss(b, desertMonsters, () => onDesert)); // 필드보스는 멀어도 늘 있다 (다시 나타나는 시각을 셈)
  if (now >= desertScanAt) {
    desertScanAt = now + 250;
    desertSee();
    desertQueue = [];
    DESERT_MOBS.forEach((m, i) => {
      const d = Math.hypot(m.x - me.x, m.z - me.z), mon = desertMade.get(i);
      if (!mon) { if (d < DESERT_NEAR) desertQueue.push([d, i]); return; }
      if (d < DESERT_FAR || !mon.calm || ownedMons.has(mon.id)) return;
      desertMade.delete(i);
      desertMonsters.splice(desertMonsters.indexOf(mon), 1);
      mon.dispose();
    });
    desertQueue.sort((a, b) => a[0] - b[0]);
  }
  while (desertQueue.length) { // 장면마다 한 마리 (가림막 뒤에서는 여러 마리)
    const i = desertQueue.shift()[1], m = DESERT_MOBS[i];
    const mon = createPlazaMonsters(scene, { ...monsterOpts, id: `e${i}`, x: m.x, z: m.z, r: m.r, kind: m.kind, lv: m.lv, phase: i * 7.3 }); // 'e': 사막
    desertMade.set(i, mon);
    desertMonsters.push(mon);
    if (performance.now() >= hurry()) break;
  }
}
// 로딩 화면·지역 이동 가림막이 덮은 동안은 이때까지 한 장면에 여러 마리를 만든다 (어차피 안 보이니 빨리 끝낸다). 게임 중이면 0: 한 마리만
let hurryUntil = 0;
const hurry = () => hurryUntil;
const raidMonsters = []; // 레이드 보스 하나 (들어가면 만들고 나가면 치운다)
const fieldShown = () => onField && !onDungeon && !onForest && !onSwamp && !onRaid && !onRush && !onAbyss && !onDesert && !onMount; // 들판 풍경·몬스터가 보이는지
// 땅에 햇빛 그림자를 굽는 맵인지 (ground-shadow.js): 마을과 사냥터 모두. 숲은 다 만들어진 뒤부터: 나무가 늘 때마다 다시 굽지 않게
const sunShadeHere = () => !onDungeon && !onRaid && !onRush && !onAbyss && (!onForest || forest.ready) && !landNow;
// 지금 있는 맵의 날개콩만 (다른 맵 몬스터는 숨기고 움직이지 않는다)
// 마을에서 광장 몬스터까지 함께 줄 때는 배열 하나를 다시 쓴다 (한 장면에 여러 번 불려 매번 새 배열을 만들면 메모리 정리 멈춤이 는다)
const hereAll = [];
const hereMonsters = () => {
  if (onDungeon) return dungeonMonsters;
  if (onForest) return forestMonsters;
  if (onSwamp) return swampMonsters;
  if (onRaid) return raidMonsters;
  if (onAbyss) return abyss.monsters;
  if (onRush) return rushMonsters;
  if (onDesert) return desertMonsters;
  if (onMount) return mountMonsters;
  if (onField) return fieldMonsters;
  if (!plazaMonsters.length) return villageMonsters;
  hereAll.length = 0;
  for (const m of plazaMonsters) hereAll.push(m);
  for (const m of villageMonsters) hereAll.push(m);
  return hereAll;
};
// 내 캐릭터를 막는 것 목록 (resolveMove 의 extra): 배열과 칸을 다시 써서 움직이는 동안 매 장면 새 물체를 만들지 않는다.
// 몬스터는 내게서 가까운 것만 넣는다 (들판 97마리를 다 넣으면 한 걸음마다 다 견줬다). 돌려준 배열은 다음 부름에 바뀐다
const blockList = [];
const blockPool = [];
let blockUsed = 0;
function putBlocker(x, z, r) {
  const b = blockPool[blockUsed++] ??= { x: 0, z: 0, r: 0 };
  b.x = x; b.z = z; b.r = r;
  blockList.push(b);
}
function blockers(monsters, players) {
  blockList.length = 0;
  blockUsed = 0;
  if (lifeSpots.length) for (const c of LIFE_COLLIDERS) blockList.push(c);
  if (monsters) {
    for (const m of hereMonsters()) {
      for (const c of m.colliders()) if (Math.abs(c.x - me.x) < c.r + 4 && Math.abs(c.z - me.z) < c.r + 4) putBlocker(c.x, c.z, c.r);
    }
  }
  if (players) for (const { char } of others.values()) putBlocker(char.x, char.z, PLAYER_RADIUS);
  if (players && !inRoom) for (const list of CAT_LISTS) for (const { char } of list) if (char.root.parent?.visible) putBlocker(char.x, char.z, CAT_RADIUS); // 광장 고양이도 뚫고 지나가지 못한다 (가게·집 안은 좁아서 길을 막으니 지나간다)
  return blockList;
}
function showMap(f) {
  onField = f;
  village.group.visible = !f;
  village.fieldPart.visible = fieldShown();
  village.forestPart.visible = f && onForest && !onDungeon; // 숲 채집 나무·바위
  village.swampPart.visible = f && onSwamp && !onDungeon; // 늪 채집 나무·바위·풀
  village.desertPart.visible = f && onDesert && !onDungeon; // 사막 채집 나무·바위·선인장 열매
  village.mountPart.visible = f && onMount && !onDungeon; // 설산 채집 나무·바위·겨울딸기
  field.group.visible = fieldShown();
  forest.group.visible = f && onForest;
  swamp.group.visible = f && onSwamp;
  raidMap.group.visible = f && onRaid;
  monRush.show(f && onRush);
  abyss.show(f && onAbyss);
  if (desert) desert.group.visible = f && onDesert;
  if (mount) mount.group.visible = f && onMount;
  for (const m of plazaMonsters) m.root.visible = !f;
  for (const m of villageMonsters) m.root.visible = !f;
  for (const m of fieldMonsters) m.root.visible = fieldShown();
  boss?.setShown(fieldShown()); // 싸움터 둘레도
}
// 깊은 숲에 들어가고 나옴: 숲만 보이고 들판(나무·몬스터·보스)은 숨긴다
function showForest(on) {
  onForest = on;
  if (on) setTimeout(renderTut); // 메인 퀘스트 '깊은 숲 들어가기'
  forestMonstersOn(on);
  if (on) forest.build(0, me, true); // 미리 만들지 못했으면 땅부터
  showMap(onField);
}
// 깊은 숲 만들기: 사냥터 포탈의 고르는 창이 뜨면 미리 조금씩(3ms, talkHunt), 다 되기 전에 들어섰으면 조금 더 빨리. 들어갈 일이 없는 학생은 만들지 않는다
function forestBuild() {
  if (forest.ready || !me) return;
  if (onForest) forest.build(loading.isConnected ? 40 : 9, me);
  else if (forest.started) forest.build(3);
}
// 안개 늪에 들어가고 나옴: 늪만 보이고 들판은 숨긴다
// 안개 늪 물안개: 안개 짙기 배율(1 + 이만큼) · 화면 가장자리를 덮는 물안개 (천천히 흘러감, style.css #swamp-mist)
const MOUNT_FOG = 0.9; // 눈보라가 한창일 때 안개가 이만큼 더 짙다 (평소에도 눈 오는 날만큼은 흐리다: weather.js OVERCAST.snow)
const SWAMP_FOG = 0.65; // 기본 시점에서 내 캐릭터는 17%쯤, 20m 앞은 절반, 40m 앞은 거의 묻힌다
const swampMist = document.createElement('div');
swampMist.id = 'swamp-mist';
swampMist.innerHTML = '<i></i><i><b></b></i>';
swampMist.style.opacity = '0';
canvas.after(swampMist);
function showSwamp(on) {
  onSwamp = on;
  if (on) setTimeout(renderTut); // 메인 퀘스트 '안개 늪 들어가기'
  swampMonstersOn(on);
  showMap(onField);
}
// 사막·설산의 땅: 넓어서 처음 들어갈 때 가림막 뒤에서 장면마다 조금씩 만든다 (한꺼번에 만들면 느린 기기에서 로딩 막대가 몇 초 멈춰 있었다).
// 다 만들면 true: 그때 그 맵으로 바꾼다 (frame). 만드는 동안은 앞 맵 그대로 두고 가림막을 걷지 않는다
const LAND_MAKE = { desert: buildDesert, mount: buildMount };
const landJobs = {}; // 맵 이름 → { steps, made: 끝낸 만큼 0~1 }
let landNow = null; // 이번 장면에 만들고 있는 것
function landReady(name) {
  if (name === 'desert' ? desert : mount) return true;
  const job = landJobs[name] ??= { steps: LAND_MAKE[name](scene, { low: LOW }), made: 0 };
  const until = loading.isConnected ? performance.now() + 100 : Infinity; // 가림막이 없으면 발밑이 비지 않게 한 번에
  let r;
  do {
    r = job.steps.next();
    if (!r.done) job.made = r.value;
  } while (!r.done && performance.now() < until);
  landNow = job; // 다 만든 장면에도: 작은 지도 칠하기는 다음 장면으로 미룬다 (한 장면에 몰리면 막대가 오래 멈춘다)
  if (!r.done) return false;
  job.made = 1;
  delete landJobs[name];
  if (name === 'desert') desert = r.value; else mount = r.value;
  dungeon.attach(name, r.value); // 모래시계 굴 포탈도 함께
  return true;
}
// 사막에 들어가고 나옴: 사막만 보이고 들판은 숨긴다. 땅 높이 지도도 모래 언덕으로 갈아 끼운다
function showDesert(on) {
  onDesert = on;
  if (on) setTimeout(renderTut); // 메인 퀘스트 '모래바람 사막 들어가기'
  desertAt = 0; // 들어올 때는 어귀에서 시작 (다른 구역에서 다시 켜면 그 구역 이름이 뜬다)
  if (on) weather.trees.snow = weather.trees.ground = 0; // 사막은 늘 맑음: 밖에서 쌓인 눈이 따라오지 않게
  else desertClear();
  inkBlind.classList.toggle('sand', on || dungeon.cave); // 사막에서 걸리는 시야 가림은 먹물이 아니라 모래
  setTerrain(on);
  showMap(onField);
}
// 설산에 들어가고 나옴: 설산만 보이고 들판은 숨긴다. 땅 높이 지도도 설산의 단과 절벽으로 갈아 끼운다. 설산에는 늘 눈이 온다 (날씨를 'snow' 로 친다)
let mountAt = 0;
function showMount(on) {
  onMount = on;
  if (on) setTimeout(renderTut); // 메인 퀘스트 '눈꽃 설산 들어가기'
  mountAt = 0; // 들어올 때는 눈밭에서 시작
  if (on) weather.trees.snow = weather.trees.ground = 1; // 눈은 처음부터 다 쌓여 있다
  else if (room?.state.wx !== 'snow') weather.trees.snow = weather.trees.ground = 0; // 산에서 쌓인 눈이 마을까지 따라오지 않게
  if (!on) mountClear();
  setTerrain(on ? 'mount' : onDesert);
  showMap(onField);
}
// 메인 퀘스트에서 찾아가는 설산의 곳에 왔나: 물레방아 · 얼음낚시 천막 · 큰 뼈 · 얼음 문 (shared/mountain.js MOUNT_SPOTS · tutFlags snow_*)
function mountSee() {
  const fresh = Object.keys(MOUNT_SPOTS).filter((k) => !tutFlags[`snow_${k}`] && Math.hypot(MOUNT_SPOTS[k].x - me.x, MOUNT_SPOTS[k].z - me.z) < MOUNT_SPOTS[k].r);
  for (const k of fresh) tutFlags[`snow_${k}`] = true;
  if (fresh.length) renderTut();
}
// 설산의 단이 바뀌면 이름과 알맞은 레벨을 알린다. 절벽 줄에서 8m 넘게 벗어나야 바뀐 것으로 친다
function mountPlace(c) {
  if (!inMount(c.x, c.z)) return; // 마을로 막 나온 순간: 설산 밖 자리를 봉우리로 세지 않게
  const z = mountZone(c.x, c.z);
  if (z === mountAt || Math.abs(c.z - cliffZ(Math.min(z, mountAt), c.x)) < 8) return;
  mountAt = z;
  toast(`${MOUNT_ZONES[z].name} · Lv ${MOUNT_ZONES[z].lv[0]}~${MOUNT_ZONES[z].lv[1]}`);
}
// 사막 구역이 바뀌면 이름과 알맞은 레벨을 알린다. 경계에서 왔다 갔다 해도 자꾸 뜨지 않게 8m 넘게 들어가야 바뀐 것으로 친다
let desertAt = 0;
// 메인 퀘스트에서 찾아가는 곳에 왔나: 묻힌 배 · 유적 오아시스 · 숨은 볼거리 아무거나 (tutFlags sand_*)
function desertSee() {
  const near = (o, r) => Math.hypot(o.x - me.x, o.z - me.z) < r;
  const at = Object.keys(DESERT_SPOTS).filter((k) => near(DESERT_SPOTS[k], DESERT_SPOTS[k].r));
  if (!tutFlags.sand_find && DESERT_MAP.finds.some((o) => near(o, o.r + FIND_NEAR))) at.push('find');
  const fresh = at.filter((k) => !tutFlags[`sand_${k}`]);
  for (const k of fresh) tutFlags[`sand_${k}`] = true;
  if (fresh.length) renderTut();
}
function desertPlace(c) {
  const d = zoneDepth(c.x, c.z), to = DESERT_ZONES[desertAt].to, from = desertAt ? DESERT_ZONES[desertAt - 1].to : -Infinity;
  if (d < to + 8 && d > from - 8) return;
  desertAt = DESERT_ZONES.findIndex((z) => d < z.to);
  const z = DESERT_ZONES[desertAt];
  toast(`${z.name} · Lv ${z.lv[0]}~${z.lv[1]}`);
}
// 몬스터 러시 야영지에 들어가고 나옴: 야영지만 보이고 들판은 숨긴다
// 지하 던전 칸에 들어가고 나옴: 굴만 보이고 들판은 숨긴다. 나오면 지하 캐릭터를 벗는다
function showAbyss(on) {
  onAbyss = on;
  if (!on) { abyssHeroSet(null); abyssCast = null; }
  showMap(onField);
  $id('minimap').classList.toggle('hidden', on || !!inRoom); // 굴 지도는 아직 없다
}
// 지하 캐릭터 (shared/abyss-hero.js): 지하 던전 안에서는 내 레벨·직업·스킬·장비 대신 그 판의 지하 레벨 · 고른 직업 · 카드로 셈한다
// 서버의 내 저장 항목은 그대로다: 화면의 셈 값(myXp · myJob · mySkills · 가진 도구 …)만 바꿔 끼우고, 나오면 들어가기 전 것으로 되돌린다
// 그동안 스킬 칸·빠른 칸·내구도·화살 수는 서버에 알리지 않고 (abyssSave 를 보는 saveSlots · saveTools · saveDura · sendAmmo), 퀘스트도 넘어가지 않는다 (renderTut)
// h: { job, lv, xp, picks } (client/src/abyss.js) · null 이면 벗는다
function abyssHeroSet(h) {
  if (!me) return;
  const fit = (hold) => { // 바뀐 값대로 능력치 · 든 무기 · 화면을 다시
    calcAb();
    me.setStone(myUp);
    me.setMagic(myMg);
    me.setArrows(local.arrows);
    setInvItems(ownTools.map((t) => TOOLS.indexOf(t)).filter((i) => i > 0));
    if (hold > 0 && invItems.includes(hold) && wieldable(hold)) { local.equip = hold; lastWeapon = hold; holdTool(hold); }
    showXp(myXp, myXp);
    showCombatBtns();
    renderQuick();
    renderInv();
  };
  if (!h) {
    const s = abyssSave;
    abyssBreath = false;
    if (!s) return;
    myXp = room?.state.players.get(room.sessionId)?.xp ?? s.xp;
    myJob = s.job; myJ2 = s.j2; mySkills = s.sk; myEn = s.en; myMg = s.mg; myUp = s.up; myWorn = s.worn; ownTools = s.own;
    skillSlots.splice(0, skillSlots.length, ...s.slots);
    slotsChosen = s.chosen;
    quick.splice(0, quick.length, ...s.quick);
    local.arrows = s.arrows; local.bolts = s.bolts;
    abyssSave = null;
    fit(s.equip);
    stats.hp = Math.min(ab.hpMax, Math.max(1, s.hp));
    stats.mp = Math.min(ab.mpMax, s.mp);
    return;
  }
  const first = !abyssSave;
  if (first) abyssSave = { xp: myXp, job: myJob, j2: myJ2, sk: mySkills, en: myEn, mg: myMg, up: myUp, worn: myWorn, own: ownTools, slots: [...skillSlots], chosen: slotsChosen, quick: [...quick], equip: local.equip, arrows: local.arrows, bolts: local.bolts, hp: stats.hp, mp: stats.mp, key: '' };
  local.arrows = ARROW.max; local.bolts = BOLTS.max; // 화살·볼트는 지하에서 닳지 않는다 (소식마다 다시 채운다)
  const key = `${h.job}:${h.lv}:${h.picks.length}`; // 카드는 늘기만 한다
  if (key === abyssSave.key) { if (myXp !== h.xp) showXp(h.xp, h.xp); me.setArrows(local.arrows); return; }
  const jobWas = abyssSave.key.split(':')[0], hpWas = ab.hpMax, j2Was = first ? '' : myJ2;
  abyssSave.key = key;
  myXp = h.xp; myJob = h.job;
  const a = abyss.ab();
  myJ2 = a?.j2 ?? ''; mySkills = [...(a?.sk ?? [])];
  myEn = {}; myMg = {}; myUp = []; myWorn = [];
  const weapon = (myJ2 && JOB2[myJ2]?.tool) || JOBS[h.job].weapon; // 2차 전직 카드를 고르면 그 2차 무기로
  ownTools = [weapon];
  const fresh = first || jobWas !== h.job, swap = fresh || j2Was !== myJ2;
  if (fresh) { // 직업을 (다시) 고름: 그 직업의 기본 무기와 직업 강타만
    quick.fill(null);
    skillSlots.fill(null); skillSlots[0] = JOB_STRIKE[h.job] ?? null;
  }
  if (swap) quick[0] = TOOLS.indexOf(weapon);
  // 카드로 새로 배운 액티브 스킬은 빈 스킬 칸에 저절로 들어간다
  for (const id of mySkills) if (SKILLS[id]?.type === 'active' && !skillSlots.includes(id)) { const i = skillSlots.indexOf(null); if (i >= 0) skillSlots[i] = id; }
  fit(swap ? TOOLS.indexOf(weapon) : 0);
  if (first) { stats.hp = ab.hpMax; stats.mp = ab.mpMax; } else if (ab.hpMax > hpWas) stats.hp += ab.hpMax - hpWas; // 최대 체력이 늘면 늘어난 만큼 찬다
}
function showRush(on) {
  onRush = on;
  showMap(onField);
  $id('minimap').classList.toggle('hidden', on || !!inRoom); // 야영지 지도는 없다
  rushSync(); // 나가면 몬스터를 모두 뺀다
}
// 레이드에 들어가고 나옴: 싸움터만 보이고 들판은 숨긴다. 보스는 서버가 움직이므로 들어가면 만들고('raid' 로 자리를 받음) 나가면 치운다
let raidBossKey = RAID_BOSS_NOW; // 서버 'raidIn' 이 알려 준 이번 주 보스
let raidUntil = 0; // 이번 입장이 끝나는 시각 (performance.now)
function showRaid(on) {
  onRaid = on;
  for (const m of raidMonsters.splice(0)) m.dispose();
  if (on) raidMonsters.push(createRaidBoss(scene, { boss: raidBossKey, onAttack: monsterOpts.onAttack, onPush: monsterOpts.onPush }));
  showMap(onField);
  $id('minimap').classList.toggle('hidden', on || !!inRoom); // 레이드 지도는 없다
  raidHud.classList.toggle('hidden', !on);
}
// 레이드 체력 바 (화면 위 가운데): 이번 주 보스 남은 체력 · 내 남은 시간 · 함께 싸우는 사람 수
const raidHud = document.createElement('div');
raidHud.id = 'raid-hud';
raidHud.className = 'hidden';
raidHud.innerHTML = '<div class="raid-name"></div><div class="raid-bar"><i></i></div><div class="raid-sub"></div>';
document.body.append(raidHud);
function raidHudSet(hp, max, n) {
  const left = Math.max(0, Math.ceil((raidUntil - performance.now()) / 1000));
  const B = RAID_BOSSES[raidBossKey];
  raidHud.querySelector('.raid-name').textContent = B ? `${B.by ? `${B.by}의 ` : ''}${B.name}` : '레이드 보스';
  raidHud.querySelector('i').style.width = `${(max > 0 ? (hp / max) * 100 : 0).toFixed(2)}%`;
  raidHud.querySelector('.raid-sub').innerHTML = `${(max > 0 ? (hp / max) * 100 : 0).toFixed(1)}%${raidRage(RAID_BOSSES[RAID_BOSS_NOW], hp, max) > 1 ? ` ${ei('🔥')}광폭화` : ''} · ${ei('🟢')} ${n}명 · 남은 시간 ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}
showMap(false);
// 던전에 들어가고 나옴: 던전 땅·숲만 보이고 들판(나무·몬스터·보스)은 숨긴다. 들어가면 서버에 판 상태를 묻는다
function showDungeon(on) {
  onDungeon = on;
  markPlace();
  dungeon.enter(on && me ? dgSlot(me.x, me.z) : -1);
  inkBlind.classList.toggle('sand', onDesert || dungeon.cave);
  showMap(onField);
  $id('minimap').classList.toggle('hidden', on || !!inRoom); // 던전 지도는 아직 없다
  if (on) { room?.send('dg'); tutFlags.dungeon = true; renderTut(); } // 튜토리얼: 던전에 들어갔다
  else dgDead = new Set(); // 지난 판에서 쓰러뜨린 것도 잊는다
  dgFill(); // 나가면 모두 뺀다
}
// 무기 칸: 칸마다 장비 번호 또는 null (지금은 한 칸)
// 무기 칸·생활 도구 칸은 캐릭터에 저장한다 (서버 학생 자리 qs): 들어오면 'mineGet' 으로 받은 값으로 채운다 (takeTools) · 바뀔 때마다 saveTools 로 알린다
const readQuick = (v) => {
  if (Array.isArray(v)) { // 예전 4칸 저장이면 가장 윗단계(뒤 번호) 무기 하나만 남긴다
    const ok = v.filter((x) => Number.isInteger(x) && x > 0 && x < TOOLS.length);
    return Array.from({ length: QUICK_SLOTS }, (_, i) => (i === 0 && ok.length ? Math.max(...ok) : null));
  }
  return [3]; // 처음에는 몽둥이 (가방에 있을 때만 보인다)
};
const quick = readQuick(null);
let toolsReady = false; // 서버 값을 받기 전에는 알리지 않는다 (처음 칸으로 덮어쓰지 않게)
const saveTools = () => { if (toolsReady && !abyssSave) room?.send('tools', { q: quick, l: lifeQuick, u: useQuick }); };
const saveQuick = saveTools;
// 단검을 처음 받으면 빈 퀵슬롯에 넣어 준다 (한 번만)
if (!store.get(localStorage, 'daggerGiven')) {
  store.set(localStorage, 'daggerGiven', '1');
  const empty = quick.indexOf(null);
  if (!quick.includes(TOOLS.indexOf('dagger')) && empty >= 0) { quick[empty] = TOOLS.indexOf('dagger'); saveQuick(); }
}
// 생활 도구(도끼·낚싯대)는 따로 생활 도구 칸에 있고, 퀵슬롯(1~4)에는 무기만 넣는다
const LIFE_ITEMS = [TOOLS.indexOf('axe'), TOOLS.indexOf('pickaxe'), TOOLS.indexOf('rod'), TOOLS.indexOf('net'), TOOLS.indexOf('shovel'), TOOLS.indexOf('can'), TOOLS.indexOf('slingshot')];
const isLifeItem = (t) => LIFE_ITEMS.includes(t);
// 생활 도구 칸 (장비 창 오른쪽): 칸마다 생활 도구 번호 또는 null. 넣은 것만 T 로 차례로 들고 가방 칸을 차지하지 않는다
const LIFE_SLOTS = 8;
const readLife = (v) => (Array.isArray(v)
  ? Array.from({ length: LIFE_SLOTS }, (_, i) => (isLifeItem(v[i]) ? v[i] : null))
  : Array.from({ length: LIFE_SLOTS }, (_, i) => LIFE_ITEMS[i] ?? null)); // 처음에는 모두 넣어 둔다 (가진 것만 보인다)
const lifeQuick = readLife(null);
const saveLife = saveTools;
// 소모품 칸 (생활 도구 칸 T 옆, 숫자 키 1~4): 칸마다 가방 칸 열쇠('pot:물약'·'f:과일'·'mush:연근') 또는 null
// 가방에서 물약·과일을 끌어다 놓고, 숫자 키나 칸을 눌러 먹는다. 다 먹어도 칸은 그대로 남아 다시 생기면 또 쓴다
const USE_SLOTS = 4;
const useQuick = Array(USE_SLOTS).fill(null);
// 열쇠 → { id, name, icon, color, use() } (먹을 수 없는 것이면 null)
function useItem(key) {
  const m = /^(pot|f|mush):(.+)$/.exec(key ?? '');
  if (!m) return null;
  const [, kind, id] = m;
  if (kind === 'pot') {
    const r = POTIONS.find((x) => x.id === id);
    return r ? { id, name: r.name, icon: itemSvg(id), color: r.color, use: () => drinkPotion(r) } : null;
  }
  if (kind === 'f') {
    if (![...FRUITS, ...WILD_FRUITS].includes(id)) return null;
    const name = FRUIT_NAMES[id];
    return { id, name, icon: itemSvg(id) ?? FRUIT_ICON[id], use: () => eatHeal({ id, name, icon: FRUIT_ICON[id], ...FRUIT_HEAL[id], verb: '먹었어요', note: `먹으면 ${fruitHealText(id)}` }) };
  }
  const mu = MUSHROOMS.find((x) => x.id === id);
  if (!mu || !FRUIT_HEAL[id]) return null; // 먹을 수 있는 늪 풀(연근)만
  return { id, name: mu.name, icon: itemSvg(id), color: `#${mu.color.toString(16).padStart(6, '0')}`, use: () => eatHeal({ id, name: mu.name, icon: mu.desert || mu.mount ? '🍓' : '🪷', ...FRUIT_HEAL[id], verb: '먹었어요', note: `먹으면 ${fruitHealText(id)}` }) };
}
const readUse = (v) => Array.from({ length: USE_SLOTS }, (_, i) => (Array.isArray(v) && useItem(v[i]) ? v[i] : null));
// 서버가 알려 준 무기 칸·생활 도구 칸으로 (qs: 고른 적 없으면 null → 처음 칸). 예전 저장이라 서버가 모르면(old) 이 브라우저에 남은 칸을 한 번 옮겨 온다
// 브라우저에 남은 칸은 옮기든 말든 지운다 (같은 컴퓨터로 들어온 다른 캐릭터가 이어받지 않게 · 칸에 있어도 가진 것만 보인다)
function takeTools(qs, old) {
  let q = qs?.q;
  let l = qs?.l;
  if (old) {
    const get = (k) => { try { return JSON.parse(store.get(localStorage, k) ?? 'null'); } catch { return null; } };
    q = get('quick');
    l = get('lifeQuick');
  }
  store.del(localStorage, 'quick');
  store.del(localStorage, 'lifeQuick');
  readQuick(q).forEach((t, i) => { quick[i] = t; });
  readLife(l).forEach((t, i) => { lifeQuick[i] = t; });
  readUse(old ? null : qs?.u).forEach((k, i) => { useQuick[i] = k; });
  setBagFree(bag, useQuick); // 소모품 칸에 넣은 것은 가방 칸을 차지하지 않는다
  toolsReady = true;
  if (old && (Array.isArray(q) || Array.isArray(l))) saveTools(); // 옮겨 온 칸을 서버에 저장
  if (!isLifeItem(local.equip)) local.equip = 0; // 칸을 받기 전 처음 칸(몽둥이)으로 든 무기는 내려놓고 아래에서 무기 칸 것을 다시 든다 (새로 고치면 한손검 대신 몽둥이를 들던 것)
  applyOwn(); // 무기 칸이 바뀌었으면 그 무기를 든다 · 칸 그림도 새로
}
const lifeTools = () => lifeQuick.filter((t) => t !== null && invItems.includes(t));
let lastLife = null; // 마지막에 든 생활 도구
const shownLife = () => { const l = lifeTools(); return l.includes(lastLife) ? lastLife : l[0]; }; // 아래쪽 줄에 보이는 생활 도구 하나 (없으면 undefined)
const slotItem = (i) => (quick[i] !== null && invItems.includes(quick[i]) && !isLifeItem(quick[i]) ? quick[i] : null); // 가방에 없는 장비·생활 도구는 빈칸으로 본다

// 평소 손에 드는 무기: 마지막에 든 무기, 없으면 장비 창 무기 칸에서 쓸 수 있는 가장 좋은 것 (없으면 0 = 맨손)
// 무기를 바꿔 드는 키가 없어서, 생활 도구를 내려놓거나 마을에 들어올 때 이것을 저절로 든다
let lastWeapon = 0;
function myWeapon() {
  const ok = quick.filter((v, i) => slotItem(i) === v && wieldable(v));
  return ok.includes(lastWeapon) ? lastWeapon : Math.max(0, ...ok); // 뒤 번호일수록 윗단계 무기 (몽둥이 < 1차 < 2차)
}
// 생활 버튼: 가까이 있는 생활 대상에 맞춰 무엇을 할지 보여 준다
let lifeShown = '';
function showLife(tool) {
  const key = tool ?? '';
  if (key === lifeShown) return;
  lifeShown = key;
  ui.lifeBtn.innerHTML = tool ? `${LIFE_ICON[tool]}<span>G ${LIFE_LABEL[tool]}</span>` : `${ICO.sparkles}<span>G 생활</span>`;
  ui.lifeBtn.classList.toggle('dim', !tool);
}
showLife(null);

// 손에 든 도구만 바꾼다 (생활 행동 때 잠깐 꺼내 드는 것)
function holdTool(t) {
  if (local.tool === t) return;
  local.tool = t;
  if (isLifeItem(t)) lastLife = t;
  me?.setTool(t);
  renderQuick(); // 아래쪽 줄에는 손에 든 생활 도구가 보인다
}
// 새로 받은 2차 무기를 쥘 수 있게 되었으면 쥔다 (job2Tool 메시지 · 2차 직업이 바뀐 때)
function holdJob2Tool(tries = 15) {
  const tool = local.newTool;
  const t = TOOLS.indexOf(tool);
  if (!tool || !wieldable(t)) return;
  if (local.actLeft > 0) { if (tries > 0) setTimeout(() => holdJob2Tool(tries - 1), 400); return; } // 레벨이 올라 기뻐하는 동작 등이 끝나면
  local.newTool = null;
  if (!quick.includes(t)) { const e = quick.findIndex((_, i) => slotItem(i) === null); setQuickSlot(e >= 0 ? e : 0, t); } // 빠른 칸에도 넣어 Q로 다시 든다
  equipTool(t);
  toast(`${eul(toolLabel(tool))} 받아 손에 쥐었어요! 공격력 +${weaponAtk(tool)}`);
}
// 장비를 고른다 (퀵슬롯·Q·가방)
let freeServer = false; // 테스트 서버(freeLook)인지
const wieldable = (t) => canWield(TOOLS[t], myJob, myJ2);
function equipTool(t) {
  if (onArena) { toast('대결장에서는 나무 활만 써요'); return; }
  if (local.actLeft > 0) return;
  if (!wieldable(t)) { toast(myJob ? `${eun(JOBS[myJob].name)} 몽둥이와 ${WEAPON_KINDS[JOBS[myJob].weapon]}만 쓸 수 있어요` : '지금은 몽둥이만 쓸 수 있어요. Lv 10에 전직하면 새 무기를 써요'); return; }
  local.equip = t;
  if (!isLifeItem(t) && t) lastWeapon = t;
  holdTool(t);
  renderQuick();
  renderInv();
}
// T·생활 도구 칸 누르기: 무기를 들고 있으면 보이는 생활 도구를 들고, 생활 도구를 들고 있으면 장비 창 칸 차례로 다음 것을 든다 (무기는 Z·무기 칸으로 다시 든다)
function nextLifeTool() {
  if (local.fishing) stopFishing();
  const list = lifeTools();
  if (!list.length) { toast('장비 창에 넣은 생활 도구가 없어요'); return; }
  const i = list.indexOf(local.tool);
  equipTool(i < 0 ? shownLife() : list[(i + 1) % list.length]);
}
// 생활 도구·무기 칸 아래의 내구도 막대 (많이 닳으면 빨갛게). 닳지 않는 도구면 빈 글자
function durabilityBar(t) {
  const name = TOOLS[t];
  if (!WEAR_TOOLS.includes(name)) return '';
  const k = Math.min(1, local.dura[name] / maxDura(name));
  return `<span class="dura${local.dura[name] <= wearWarn(name) ? ' low' : ''}"><i style="width:${Math.round(k * 100)}%"></i></span>`;
}
const duraText = (t) => (WEAR_TOOLS.includes(TOOLS[t]) && !WEAPONS.includes(TOOLS[t]) ? ` · 남은 횟수 ${local.dura[TOOLS[t]]}/${maxDura(TOOLS[t])}` : '');
// 무기에 붙은 속성: 글로 적지 않고 칸 오른쪽 위에 작은 속성 그림으로만 보여 준다 (부여도 강화도 안 한 노말 무기는 없음)
const elBadge = (m) => (m && (m.el !== 'neutral' || m.n) ? `<span class="el-badge">${itemSvg(RUNE_BY_EL[m.el].id)}</span>` : '');
const myElBadge = (t) => elBadge(TOOLS[t] === JOB2.exorcist.tool && lightOn() ? { el: 'light' } : weaponMagic(myMg, TOOLS[t])); // 빛의 기운을 켜 두면 메이스는 빛
const drawWeaponEl = () => { renderQuick(); renderInv(); }; // 빛의 기운이 켜지거나 꺼질 수 있는 때 (스킬을 배움 · 켜고 끔 · 2차 직업이 바뀜) 무기 칸을 다시 그린다
// 소모품 칸 그림 (가방 개수가 바뀔 때마다 renderInv 가 다시 그린다)
// (함수로 만들어 두어 이 줄보다 먼저 그려도 된다)
function useGroupEl() { return (useGroupEl.el ??= Object.assign(document.createElement('div'), { className: 'use-group' })); }
const ga = (name) => { const c = (name.charCodeAt(name.length - 1) - 0xac00) % 28; return `${name}${c > 0 ? '이' : '가'}`; };
// i 번 칸 먹기 (숫자 키 · 칸 누르기)
function eatSlot(i) {
  const it = useItem(useQuick[i]);
  if (!it) { toast(`${i + 1}번 칸이 비어 있어요. 칸을 누르거나 가방(I)에서 물약·과일을 끌어다 놓아요`); return; }
  if (!(bag.get(it.id) > 0)) { toast(`가방에 ${ga(it.name)} 없어요`); return; }
  toast(it.use());
  renderInv();
}
// 눌러서 넣기 (태블릿: 끌어다 놓기가 안 된다): 빈 칸을 누르거나 칸을 꾹 누르면 가방이 열리고, 먹는 것을 누르면 그 칸에 들어간다
// 고르는 동안 그 칸을 다시 누르면 칸을 비우고 (빈 칸이면 그만둔다), 가방을 닫아도 그만둔다
let usePick = null; // 고르는 중인 칸 번호
function pickUseSlot(i) {
  if (usePick === i) { // 다시 누름: 비우기 · 그만두기
    usePick = null;
    if (useQuick[i] && setUseSlot(i, null)) invInfo = `${i + 1}번 칸을 비우고 가방으로 돌려놓았어요`;
    else invInfo = '';
    renderInv();
    return;
  }
  usePick = i;
  invInfo = `${i + 1}번 칸에 넣을 물약·과일을 눌러요 (${i + 1}번 칸을 다시 누르면 ${useQuick[i] ? '가방으로 돌려놓아요' : '그만둬요'})`;
  ui.inv.classList.remove('hidden');
  dexPanel.classList.add('hidden'); // 가방과 도감은 같은 자리에 열려서 하나만
  if (buildOpen) closeBuild();
  renderInv();
}
// 가방이 어떤 식으로든 닫히면 (I · Esc · 다른 창) 고르기를 그만둔다
new MutationObserver(() => {
  if (usePick === null || !ui.inv.classList.contains('hidden')) return;
  usePick = null;
  invInfo = '';
  renderUse();
}).observe(ui.inv, { attributes: true, attributeFilter: ['class'] });
// 칸을 누름: 고르는 중이면 그 칸 고르기, 빈 칸이면 고르기 시작, 아니면 먹기
function tapUseSlot(i) {
  if (usePick !== null || !useItem(useQuick[i])) pickUseSlot(i);
  else eatSlot(i);
}
// 소모품 칸에 넣은 것은 가방 칸을 차지하지 않고 가방 목록에도 안 나온다 (장비 창에 넣은 도구처럼)
// 칸을 비우면 가방으로 돌아간다: 가방 칸이 다 찼으면 비울 수 없다 (바꿔 넣기·칸끼리 옮기기는 칸 수가 그대로라 괜찮다)
function setUseSlot(i, key) {
  const it = useItem(useQuick[i]);
  if (!key && it && bag.get(it.id) > 0 && bagUsed(bag) >= bagSlots(myBl)) { toast(`가방 칸이 다 차서 ${eul(it.name)} 가방으로 돌려놓을 수 없어요. ${BAG_TIP}`); return false; }
  const was = useQuick.indexOf(key);
  if (was >= 0) useQuick[was] = useQuick[i]; // 다른 칸에 있던 것이면 두 칸을 맞바꾼다
  useQuick[i] = key;
  setBagFree(bag, useQuick);
  saveTools();
  renderInv(); // 가방 목록·칸 수도 같이 (renderUse 포함)
  return true;
}
function renderUse() {
  const useGroup = useGroupEl();
  useGroup.innerHTML = '';
  useQuick.forEach((key, i) => {
    const it = useItem(key);
    const n = it ? bag.get(it.id) ?? 0 : 0;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `${it ? (n ? '' : 'out') : 'empty'}${usePick === i ? ' picking' : ''}`;
    b.title = it ? `${i + 1}: ${it.name} ×${n} (누르거나 ${i + 1} 키로 먹기 · 꾹 누르면 바꾸기)` : `${i + 1}번 칸: 눌러서 가방의 물약·과일을 고르거나 끌어다 놓아요`;
    b.innerHTML = `<small>${i + 1}</small>${it ? `${it.icon}<em class="ammo${n ? '' : ' out'}">${n}</em>${it.color ? `<b class="use-color" style="background:${it.color}"></b>` : ''}` : ''}`;
    // 손가락으로 꾹 누르면 (0.5초) 바꿀 것을 고른다. 꾹 누른 뒤 따라오는 누르기·길게 누르기 메뉴는 먹기·비우기로 치지 않는다
    let touch = false;
    let hold = 0;
    let held = false;
    const stopHold = () => clearTimeout(hold);
    b.onpointerdown = (e) => {
      touch = e.pointerType !== 'mouse';
      held = false;
      stopHold();
      if (touch && it) hold = setTimeout(() => { held = true; pickUseSlot(i); }, 500);
    };
    b.onpointerup = b.onpointercancel = b.onpointerleave = stopHold;
    b.onclick = () => { if (held) { held = false; return; } tapUseSlot(i); };
    b.oncontextmenu = (e) => { e.preventDefault(); if (!touch && useQuick[i]) setUseSlot(i, null); };
    if (it) {
      b.draggable = true;
      b.ondragstart = (e) => { stopHold(); e.dataTransfer.setData('text/plain', `use:${i}`); };
    }
    b.ondragover = (e) => { e.preventDefault(); b.classList.add('drop'); };
    b.ondragleave = () => b.classList.remove('drop');
    b.ondrop = (e) => {
      e.preventDefault();
      b.classList.remove('drop');
      const from = e.dataTransfer.getData('text/plain');
      const slot = /^use:(\d)$/.exec(from);
      if (slot) { setUseSlot(i, useQuick[+slot[1]]); return; } // 칸끼리 옮기기 (맞바꾸기)
      if (useItem(from)) setUseSlot(i, from);
      else toast('소모품 칸에는 물약·과일처럼 먹는 것만 놓을 수 있어요');
    };
    useGroup.appendChild(b);
  });
}
function renderQuick() {
  ui.quick.innerHTML = '';
  // 생활 도구 칸 (T): 지금(마지막에) 든 것 하나만. 누르면 T 와 같다 (자판이 없는 태블릿도 바꿀 수 있게)
  const life = document.createElement('div');
  life.className = 'life-group';
  const t = shownLife();
  if (t !== undefined) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = t === local.tool ? 'on' : '';
    b.title = `${toolLabel(TOOLS[t])} (생활 도구 · 누르면 ${t === local.tool ? '다음 도구로 바꾸기' : '들기'})`;
    b.innerHTML = toolIcon(TOOLS[t]) + durabilityBar(t);
    b.title += duraText(t);
    b.onclick = nextLifeTool;
    life.appendChild(b);
  }
  const rk = document.createElement('span');
  rk.className = 'quick-key';
  rk.textContent = 'T';
  life.appendChild(rk);
  ui.quick.appendChild(life);
  // 지금 쓰는 무기 칸 (생활 도구와 소모품 칸 사이): 생활 도구를 들고 있으면 눌러서 무기를 다시 든다 (무기가 없으면 맨손). 무기 바꾸기는 장비 창에서
  const w = myWeapon();
  const wb = document.createElement('button');
  wb.type = 'button';
  wb.className = `weapon-cell${w ? (w === local.tool ? ' on' : '') : ' empty'}`;
  wb.title = w ? `${toolLabel(TOOLS[w])} (지금 쓰는 무기${w === local.equip ? '' : ' · 눌러서 들기'})${duraText(w)}` : '무기가 없어요 (장비 창에서 무기를 넣어요)';
  wb.innerHTML = w ? toolIcon(TOOLS[w]) + durabilityBar(w) + myElBadge(w) : '';
  wb.onclick = () => { if (w !== local.equip) equipTool(w); };
  ui.quick.appendChild(wb);
  ui.quick.appendChild(useGroupEl()); // 소모품 칸 1~4
  renderUse();
  // 생활 도구 옆: 남은 화살·볼트 (그 무기를 들었을 때만. 활이면 화살, 석궁이면 볼트. 보기만 하는 칸)
  for (const [show, icon, n, name] of [[isBow(local.equip), ei('➶'), local.arrows, '화살'], [local.equip === CROSS, ei('🔩'), local.bolts, '석궁 볼트']]) {
    if (show) ui.quick.insertAdjacentHTML('beforeend', `<button type="button" class="ammo-cell" title="${name} ×${n}">${icon}<em class="ammo${n ? '' : ' out'}">${n}</em></button>`);
  }
}
// 가방: 네모 칸마다 물건 하나씩 (아이콘 + 개수)
// 무기·생활 도구·방어구 칸을 누르거나 우클릭하면 장착한다 (무기·방어구는 있던 것과 바꾼다. 넣은 것은 가방에서 빠진다). 빼기는 장비 창에서
const INV_COLS = 5;
const ARMOR_ORDER = Object.keys(ARMOR_BY_ID); // 가방 정렬 차례 (shared/armor.js ARMORS 차례)
const HOUSE_ORDER = Object.keys(HOUSE_ITEMS); // 집 부품 → 가구
const INV_MIN_CELLS = 15; // 물건이 적어도 빈칸을 보여 가방처럼 보이게
let invInfo = ''; // 마지막으로 누른 칸의 설명 (손가락으로 누를 때도 이름을 볼 수 있게)
// 가방 칸 자리: 물건 열쇠('t:3'·'arrow'·'f:peach'…) → 칸 번호. 끌어다 옮긴 것만 적고, 나머지는 빈칸을 앞에서부터 채운다
const invPos = (() => {
  try { const v = JSON.parse(store.get(localStorage, 'invPos') ?? '{}'); if (v && typeof v === 'object' && !Array.isArray(v)) return v; } catch { /* 깨졌으면 처음부터 */ }
  return {};
})();
// 지금 쏘는 화살 (칸 테두리가 파랗다). 다른 화살을 이 칸으로 끌어다 놓으면 그 화살로 바뀐다
// shortcut: 화살이 한 종류('arrow')뿐이라 저장하지 않고 쏘는 화살도 그대로다, 화살 종류가 생기면 열쇠를 'arrow:종류'로 하고 저장·발사에 잇는다
let activeArrow = 'arrow';
function setQuickSlot(slot, t) {
  const was = quick.findIndex((v, i) => v === t && slotItem(i) === t);
  if (was >= 0) quick[was] = slotItem(slot); // 다른 칸에 있던 무기를 옮기면 두 칸을 맞바꾼다
  quick[slot] = t;
  saveQuick();
  renderQuick();
  renderInv();
}
// 가방 물건 하나의 칸 그림 { icon, color } (renderInv 의 칸과 같은 그림, 마을 창고 칸에 쓴다)
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
function itemIcon(id) {
  const r = itemIcon0(id), s = itemSvg(id);
  return s ? { ...r, icon: s } : r;
}
function itemIcon0(id) {
  if (id === 'woodnet') return { icon: ei('🕸') };
  const pot = POTIONS.find((x) => x.id === id); if (pot) return { icon: ei('🧪'), color: pot.color };
  if (FRUIT_ICON[id]) return { icon: FRUIT_ICON[id] };
  const by = (list) => list.find((x) => x.id === id);
  let x;
  if ((x = by(FLOWER_ITEMS))) return { icon: ei('🌸'), color: hex(x.color) };
  if ((x = by(MUSHROOMS))) return { icon: x.swamp || FRUIT_HEAL[id] ? ei('🪷') : ei('🍄'), color: hex(x.color) };
  if ((x = by(SEEDS))) return { icon: ei('🌰'), color: hex(x.color) };
  if (id.includes('@') && plantKind(id)) return { icon: SEED_BY_ID[plantKey(id).item] ? ei('🌷') : ei('🌳') };
  if ((x = by(FOSSILS))) return { icon: fossilIconHtml(), color: hex(x.color) };
  if (RELIC_BY_ID[id]) return { icon: ei('🏺'), color: hex(RELIC_BY_ID[id].color) };
  if ((x = by(FISH_ALL))) return { icon: ei('🐟'), color: hex(x.color) };
  if ((x = by(STONES))) return { icon: ei('🪨'), color: hex(x.color) };
  if ((x = by(CRAFTED))) return { icon: x.icon, color: hex(x.color) };
  if ((x = houseIcon(id))) return x;
  if ((x = by(WOODS))) return { icon: x.shape === 'branch' ? ei('🌿') : ei('🪵'), color: hex(x.inner) };
  if ((x = by(LOOT))) return { icon: x.icon, color: hex(x.color) };
  if (RUNE_BY_ID[id]) return { icon: itemSvg(id), color: hex(RUNE_BY_ID[id].color) };
  if (by(BUGS_ALL)) return { icon: ei('🦋') };
  if (petOf(id)) return { icon: ei('🐾') };
  return { icon: ei('📦') };
}
function renderInv() {
  renderUse(); // 소모품 칸 개수도 같이
  tradeUi?.render(); // 거래 중이면 옆 가방 창도
  renderEquip(); // 장비 창도 같은 것(가진 도구·방어구·든 무기)을 보여 준다
  if (ui.inv.classList.contains('hidden')) return; // 닫혀 있으면 안 만든다 (여는 곳에서 그린다): 재접속 한 번에 20번쯤 다시 만들어 태블릿이 0.5초 멈췄다
  const scroll = ui.inv.querySelector('.inv-grid')?.scrollTop ?? 0; // 다시 그려도 보던 자리 그대로
  ui.inv.innerHTML = `${TIP_BTN}<h3>가방 <small>(I)</small></h3>`;
  const cell = (icon, { count, title, cls = '', badge, color } = {}) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `inv-cell ${cls}`;
    if (title) b.title = title;
    b.innerHTML = `<i>${icon}</i>`
      + (badge ? `<small>${badge}</small>` : '')
      + (count !== undefined ? `<em${count ? '' : ' class="out"'}>${count}</em>` : '')
      + (color ? `<b style="background:${color}"></b>` : '');
    return b;
  };

  // 가방 칸
  const gTitle = document.createElement('p');
  gTitle.className = 'inv-label inv-head';
  gTitle.append(myBl >= BAG_INF ? `끝없는 가방 · ${bagUsed(bag)}칸` : `${myBl ? `Lv${myBl} · ` : ''}${bagUsed(bag)} / ${bagSlots(myBl)}칸`);
  // 정렬: 옮겨 둔 자리를 지우면 같은 종류끼리 정해진 차례(아래 add 차례)로 앞에서부터 다시 놓인다
  const sortBtn = document.createElement('button');
  sortBtn.type = 'button';
  sortBtn.className = 'inv-sort';
  sortBtn.title = '같은 종류끼리 차례대로 모아요';
  sortBtn.innerHTML = `${ICO.sort}정렬`;
  sortBtn.onclick = () => {
    for (const k of Object.keys(invPos)) delete invPos[k];
    store.set(localStorage, 'invPos', '{}');
    invInfo = '같은 종류끼리 차례대로 정렬했어요';
    renderInv();
    const g = ui.inv.querySelector('.inv-grid');
    if (g) g.scrollTop = 0;
  };
  gTitle.appendChild(sortBtn);
  ui.inv.appendChild(gTitle);
  const grid = document.createElement('div');
  grid.className = 'inv-grid';
  grid.style.gridTemplateColumns = `repeat(${INV_COLS}, 1fr)`;
  const cells = [];
  const add = (key, b) => { b.dataset.key = key; if (!useQuick.includes(key)) cells.push(b); return b; }; // 소모품 칸에 넣은 것은 가방에 안 보인다
  // 장비 창에 안 넣은 무기·생활 도구: 누르면 장비 창의 빈칸에 넣는다 (넣은 것은 가방 칸을 차지하지 않는다)
  for (const t of invItems.filter((x) => (isLifeItem(x) ? !lifeQuick.includes(x) : !quick.some((v, i) => v === x && slotItem(i) === x)))
    .sort((a, b) => isLifeItem(a) - isLifeItem(b) || a - b)) { // 정렬 차례: 무기 먼저, 그다음 생활 도구 (각각 도구 번호 차례)
    const life = isLifeItem(t);
    const name = toolLabel(TOOLS[t]);
    const b = cell(toolIcon(TOOLS[t]) + durabilityBar(t) + myElBadge(t), { cls: life ? 'life' : '', title: `${name}${duraText(t)} (눌러서 장착)` });
    b.onclick = () => {
      if (!life) { // 무기 칸은 하나: 있던 무기는 가방으로, 새 무기를 바로 든다
        if (!wieldable(t)) { equipTool(t); return; } // 못 쓰는 무기는 까닭만 알린다
        quick[0] = t;
        saveQuick();
        invInfo = `${eul(name)} 장착했어요`;
        equipTool(t);
        renderQuick();
        renderInv();
        return;
      }
      const arr = lifeQuick;
      const empty = arr.findIndex((v) => v === null || !invItems.includes(v));
      if (empty < 0) { toast('장비 창 칸이 꽉 찼어요. 메뉴 → 장비에서 하나를 눌러 빼 볼까요?'); return; }
      arr[empty] = t;
      invInfo = `${eul(name)} 장비 창 생활 도구 칸에 넣었어요`;
      saveLife();
      renderQuick();
      renderInv();
    };
    b.oncontextmenu = (e) => { e.preventDefault(); b.onclick(); };
    add(`t:${t}`, b);
  }
  // 안 입은 방어구: 누르면 그 부위에 입는다 (입고 있던 것은 가방으로)
  for (const id of myArmors.filter((x) => !myWorn.includes(x)).sort((a, b) => ARMOR_ORDER.indexOf(a) - ARMOR_ORDER.indexOf(b))) { // 방어구 표 차례 (재료 단계 → 부위)
    const a = ARMOR_BY_ID[id];
    const b = cell(armorSvg(a), { cls: 'armor', color: ARMOR_TIERS[a.tier].color, title: `${a.name} (눌러서 입기)` });
    b.onclick = () => {
      room?.send('wear', id);
      invInfo = `${eul(a.name)} 입었어요: ${armorText(a)}`;
    };
    b.oncontextmenu = (e) => { e.preventDefault(); b.onclick(); };
    add(`ar:${id}`, b);
  }
  // 소모품·모은 것: 누르면 이름과 설명만 보여 준다
  const info = (b, text) => { b.onclick = () => { invInfo = text; renderInv(); }; return b; };
  // 텐트 키트 (마을회관 창구 먼치킨에게서 받음 · 이사하면 다시 키트로): 가방 칸은 차지하지 않는다 (서버 home.kit)
  const kitHome = homeList.get(myLot)?.home;
  if (kitHome?.kit) {
    const kitName = kitHome.lv ? '집 키트' : '텐트 키트';
    add('kit', info(cell(ei('⛺'), { title: kitName }),
      `${kitName}${kitHome.lv ? ` (Lv${kitHome.lv} 집을 접어 넣었어요)` : ''}: 주택 마을 집 짓는 구역(지도의 주황 칸)에 가서, 세울 쪽을 바라보고 X를 눌러요`));
  }
  if (invItems.some(isBow) || local.arrows > 0) {
    add('arrow', info(cell(ei('➶'), { cls: activeArrow === 'arrow' ? 'active' : '', count: local.arrows, title: `화살 ×${local.arrows}` }),
      local.arrows ? `화살 ×${local.arrows}: 활을 들면 등의 화살통에 들어가요 (한 발에 하나씩 써요)` : '화살을 다 썼어요. 작업대에서 화살을 새로 만들어 봐요'));
  }
  if (invItems.includes(CROSS) || local.bolts > 0) {
    add('bolt', info(cell(ei('🔩'), { count: local.bolts, title: `석궁 볼트 ×${local.bolts}` }),
      local.bolts ? `석궁 볼트 ×${local.bolts}: 석궁으로 한 발에 하나씩 써요 (볼트통 ${BOLTS.max}개)` : '석궁 볼트를 다 썼어요. 작업대에서 볼트를 새로 만들어 봐요'));
  }
  // 나무 그물 (1회용): 누르면 가까운 몬스터에게 던진다. 재료가 많아도 스크롤 없이 보이게 도구 바로 뒤에 둔다
  if (bag.get('woodnet') > 0) {
    const b = cell(ei('🕸'), { count: bag.get('woodnet'), title: `나무 그물 ×${bag.get('woodnet')}` });
    b.onclick = () => { invInfo = throwNet(); renderInv(); };
    add('net:woodnet', b);
  }
  // 약국 물약: 누르면 마셔서 체력·마나를 채운다 (한 병 마시면 POTION_CD 동안 쉼)
  for (const r of POTIONS.filter((x) => bag.get(x.id) > 0)) {
    const b = cell(itemSvg(r.id), { count: bag.get(r.id), title: `${r.name} ×${bag.get(r.id)}`, color: r.color });
    b.onclick = () => { invInfo = drinkPotion(r); renderInv(); };
    add(`pot:${r.id}`, b);
  }
  // 심을 수 있는 것 (과일·꽃): 구덩이 옆에서 누르면 심는다
  const plantable = (b, item, name, text) => {
    b.onclick = () => {
      invInfo = plantItem(item, name) ? `${eul(name)} 구덩이에 심었어요` : `${text} (삽으로 판 구덩이 옆에서 누르면 심을 수 있어요)`;
      renderInv();
    };
    return b;
  };
  // 과일: 구덩이 옆이면 심고, 아니면 먹어서 체력을 채운다
  for (const f of [...FRUITS, ...WILD_FRUITS].filter((x) => bag.get(x) > 0)) { // 도토리·머루·블루베리도 과일 칸에 (먹을 수 있다)
    const b = cell(itemSvg(f) ?? FRUIT_ICON[f], { count: bag.get(f), title: `${FRUIT_NAMES[f]} ×${bag.get(f)}` });
    b.onclick = () => {
      const name = FRUIT_NAMES[f];
      if (plantItem(f, name)) invInfo = `${eul(name)} 구덩이에 심었어요`;
      else invInfo = eatHeal({ id: f, name, icon: FRUIT_ICON[f], ...FRUIT_HEAL[f], verb: '먹었어요', note: `누르면 먹고 ${fruitHealText(f)}. 구덩이 옆에서 누르면 심어요. 상점에 팔 수도 있어요` });
      renderInv();
    };
    add(`f:${f}`, b);
  }
  for (const fl of FLOWER_ITEMS.filter((x) => bag.get(x.id) > 0)) {
    add(`flower:${fl.id}`, info(cell(itemSvg(fl.id), { count: bag.get(fl.id), title: `${fl.name} ×${bag.get(fl.id)}`, color: `#${fl.color.toString(16).padStart(6, '0')}` }),
      `${fl.name} ×${bag.get(fl.id)}: 꽃 앞에서 G로 꺾었어요`));
  }
  for (const mu of MUSHROOMS.filter((x) => bag.get(x.id) > 0)) { // 깊은 숲 버섯 · 안개 늪 풀
    if (FRUIT_HEAL[mu.id]) { // 연근: 누르면 먹는다
      const b = cell(itemSvg(mu.id), { count: bag.get(mu.id), title: `${mu.name} ×${bag.get(mu.id)}`, color: `#${mu.color.toString(16).padStart(6, '0')}` });
      b.onclick = () => { invInfo = eatHeal({ id: mu.id, name: mu.name, icon: mu.desert || mu.mount ? '🍓' : '🪷', ...FRUIT_HEAL[mu.id], verb: '먹었어요', note: `누르면 먹고 ${fruitHealText(mu.id)}. 상점에 팔 수도 있어요` }); renderInv(); };
      add(`mush:${mu.id}`, b);
      continue;
    }
    add(`mush:${mu.id}`, info(cell(itemSvg(mu.id), { count: bag.get(mu.id), title: `${mu.name} ×${bag.get(mu.id)}`, color: `#${mu.color.toString(16).padStart(6, '0')}` }),
      `${mu.name} ×${bag.get(mu.id)}: ${mu.swamp ? '안개 늪에서 딴 늪 풀' : mu.desert ? '사막 선인장에서 딴 열매' : mu.mount ? '설산 눈밭에서 딴 열매' : '깊은 숲에서 딴 버섯'}이에요. 상점에 팔 수 있어요`));
  }
  for (const sd of SEEDS.filter((x) => bag.get(x.id) > 0)) {
    add(`seed:${sd.id}`, plantable(cell(itemSvg(sd.id), { count: bag.get(sd.id), title: `${sd.name} ×${bag.get(sd.id)}`, color: `#${sd.color.toString(16).padStart(6, '0')}` }), sd.id, sd.name,
      `${sd.name} ×${bag.get(sd.id)}: 구덩이에 심으면 ${iga(FLOWER_BY_ID[sd.flower].name)} 피어요`));
  }
  // 삽으로 파낸 것 (자란 단계 그대로 다시 심을 수 있다)
  for (const [key, n] of [...bag].sort(([a], [b]) => a.localeCompare(b))) { // 같은 식물끼리 모이게 이름 차례
    if (!key.includes('@') || !(n > 0) || !plantKind(key)) continue;
    const { item } = plantKey(key);
    const name = plantLabel(key);
    add(`dug:${key}`, plantable(cell(SEED_BY_ID[item] ? itemSvg(SEED_BY_ID[item].flower) : ei('🌳'), { count: n, title: `${name} ×${n}` }), key, name,
      `${name} ×${n}: 삽으로 파낸 식물이에요. 다시 심으면 자라던 만큼부터 이어서 자라요`));
  }
  for (const fo of FOSSILS.filter((x) => bag.get(x.id) > 0)) {
    add(`fossil:${fo.id}`, info(cell(itemSvg(fo.id), { count: bag.get(fo.id), title: `${fo.name} ×${bag.get(fo.id)}`, color: `#${fo.color.toString(16).padStart(6, '0')}` }),
      `${fo.name} ×${bag.get(fo.id)} (${RARITY[fo.rarity].name}): 화석이에요. 상점에서 ${fo.price.toLocaleString()}원에 팔아요`));
  }
  for (const fo of RELICS.filter((x) => bag.get(x.id) > 0)) {
    add(`relic:${fo.id}`, info(cell(itemSvg(fo.id), { count: bag.get(fo.id), title: `${fo.name} ×${bag.get(fo.id)}`, color: hex(fo.color) }),
      `${fo.name} ×${bag.get(fo.id)} (${RARITY[fo.rarity].name}): ${fo.mount ? '설산 얼음 속에서 파낸 보물' : '사막 모래에서 파낸 유물'}이에요. 상점에서 ${fo.price.toLocaleString()}원에 팔아요`));
  }
  for (const f of FISH_ALL.filter((x) => bag.get(x.id) > 0)) {
    const color = `#${f.color.toString(16).padStart(6, '0')}`;
    add(`fish:${f.id}`, info(cell(itemSvg(f.id), { count: bag.get(f.id), title: `${f.name} ×${bag.get(f.id)}`, color }),
      `${f.name} ×${bag.get(f.id)} (${RARITY[f.rarity].name}): 희귀할수록 비싸게 팔 수 있어요`));
  }
  for (const st of STONES.filter((x) => bag.get(x.id) > 0)) {
    add(`stone:${st.id}`, info(cell(itemSvg(st.id), { count: bag.get(st.id), title: `${st.name} ×${bag.get(st.id)}`, color: `#${st.color.toString(16).padStart(6, '0')}` }),
      `${st.name} ×${bag.get(st.id)} (${RARITY[st.rarity].name}): 작업장에서 도구를 만드는 재료예요${st.rarity === 'common' ? '' : `. 남으면 상점에 ${st.price}원에 팔 수도 있어요`}`));
  }
  for (const c of CRAFTED.filter((x) => bag.get(x.id) > 0)) {
    add(`craft:${c.id}`, info(cell(c.icon, { count: bag.get(c.id), title: `${c.name} ×${bag.get(c.id)}`, color: `#${c.color.toString(16).padStart(6, '0')}` }),
      `${c.name} ×${bag.get(c.id)}: 작업장에서 다듬은 재료예요. 건물을 지을 때 써요`));
  }
  // 집 부품·가구 (가구 공방 작업대에서 만든 것)
  for (const [id, n] of [...bag].sort(([a], [b]) => HOUSE_ORDER.indexOf(a) - HOUSE_ORDER.indexOf(b))) { // 집 부품 → 가구 (만드는 표 차례)
    const hi = n > 0 && houseIcon(id);
    if (hi) add(`home:${id}`, info(cell(hi.icon, { count: n, title: `${HOUSE_ITEMS[id].name} ×${n}`, color: hi.color }), `${HOUSE_ITEMS[id].name} ×${n}: 가구 공방에서 만든 ${HOUSE_ITEMS[id].furn ? '가구' : '집 부품'}이에요. 상점에 팔거나 땅에 버릴 수도 있어요`));
  }
  for (const w of WOODS.filter((x) => bag.get(x.id) > 0)) {
    const color = `#${w.inner.toString(16).padStart(6, '0')}`;
    add(`wood:${w.id}`, info(cell(itemSvg(w.id), { count: bag.get(w.id), title: `${w.name} ×${bag.get(w.id)}`, color }),
      `${w.name} ×${bag.get(w.id)} (${RARITY[w.rarity].name}): 작업장에서 무기·도구를 만드는 재료예요${w.rarity === 'common' ? '' : `. 남으면 상점에 ${w.price}원에 팔 수도 있어요`}`));
  }
  // 몬스터 부산물: 작업대 제작·건물 공사에 쓰고, 남으면 상점에 판다
  for (const l of LOOT.filter((x) => bag.get(x.id) > 0)) {
    add(`loot:${l.id}`, info(cell(itemSvg(l.id) ?? l.icon, { count: bag.get(l.id), title: `${l.name} ×${bag.get(l.id)}`, color: `#${l.color.toString(16).padStart(6, '0')}` }),
      `${l.name} ×${bag.get(l.id)}: 쓰는 곳: ${l.use}. 남으면 상점에 ${sellPrice(l.id)}원에 팔 수도 있어요`));
  }
  for (const r of RUNES.filter((x) => bag.get(x.id) > 0)) {
    add(`rune:${r.id}`, info(cell(itemSvg(r.id), { count: bag.get(r.id), title: `${r.name} ×${bag.get(r.id)}`, color: hex(r.color) }),
      `${r.name} ×${bag.get(r.id)}: 마법탑 부여대에서 ${r.el === 'neutral' ? '노말 속성 무기의 속성을 강화해요' : `무기에 ${ELEMENTS[r.el].name} 속성을 부여하거나 강화해요`}`));
  }
  for (const b of BUGS_ALL.filter((x) => bag.get(x.id) > 0)) {
    add(`bug:${b.id}`, info(cell(itemSvg(b.id), { count: bag.get(b.id), title: `${b.name} ×${bag.get(b.id)}` }),
      `${b.name} ×${bag.get(b.id)} (${RARITY[b.rarity].name}): 희귀할수록 비싸게 팔 수 있어요`));
  }
  // 잡은 몬스터: 사육장 울타리 둘레에서 누르면 풀어 준다
  for (const [key, n] of [...bag].filter(([k]) => petOf(k)).sort(([a], [b]) => { const p = petOf(a), q = petOf(b); return p.kind.localeCompare(q.kind) || p.lv - q.lv; })) { // 같은 몬스터끼리, 레벨 차례
    const pet = n > 0 && petOf(key);
    if (!pet) continue;
    const name = `${MONSTERS[pet.kind].name} Lv${pet.lv}`;
    const b = cell(ei('🐾'), { count: n, title: `${name} ×${n}` });
    b.onclick = () => {
      if (me && (inRanch(me.x, me.z, 0, 3) || inRoom === RANCH_LOT)) { room?.send('release', key); invInfo = `${eul(name)} 사육장에 풀어 줘요`; }
      else invInfo = `${name} ×${n}: 나무 그물로 잡은 몬스터예요. 사육장 울타리 둘레나 관리소 안에서 누르면 풀어 줘요`;
      renderInv();
    };
    add(`pet:${key}`, b);
  }
  // 소모품 칸 고르는 중 (눌러서 넣기): 먹는 것은 반짝이고, 누르면 먹지 않고 그 칸에 넣는다
  if (usePick !== null) {
    for (const c of cells) {
      if (!useItem(c.dataset.key)) continue;
      c.classList.add('pick');
      c.onclick = () => {
        const i = usePick;
        usePick = null;
        setUseSlot(i, c.dataset.key);
        invInfo = `${i + 1}번 칸에 ${eul(useItem(c.dataset.key).name)} 넣었어요. ${i + 1} 키나 칸을 눌러 먹어요`;
        renderInv();
      };
    }
  }
  // 자리 잡기: 옮겨 둔 물건은 그 칸에, 나머지는 빈칸을 앞에서부터
  const at = [];
  for (const c of cells) { const p = invPos[c.dataset.key]; if (Number.isInteger(p) && p >= 0 && p < 100 && !at[p]) at[p] = c; }
  let free = 0;
  for (const c of cells) {
    if (at.includes(c)) continue;
    while (at[free]) free++;
    at[free] = c;
  }
  const shown = Math.max(at.length, cells.length - bagUsed(bag) + (myBl >= BAG_INF ? INV_COLS : bagSlots(myBl))); // 도구·화살 칸 + 가방 칸 수 (빈칸까지 보여 남은 칸을 알게, 끝없는 가방은 빈 줄 하나만)
  const total = Math.max(INV_MIN_CELLS, Math.ceil(shown / INV_COLS) * INV_COLS);
  for (let i = 0; i < total; i++) {
    const c = at[i] ?? cell('', { cls: 'empty' });
    if (at[i]) {
      c.draggable = true;
      c.ondragstart = (e) => e.dataTransfer.setData('text/plain', c.dataset.key);
    }
    // 끌어다 놓으면 이 칸으로 옮긴다 (물건이 있던 칸이면 서로 맞바꾼다)
    c.ondragover = (e) => { e.preventDefault(); c.classList.add('drop'); };
    c.ondragleave = () => c.classList.remove('drop');
    c.ondrop = (e) => {
      e.preventDefault();
      const from = e.dataTransfer.getData('text/plain');
      const back = /^use:(\d)$/.exec(from); // 소모품 칸을 가방으로 끌어 옴: 칸을 비우고 가방으로 돌려놓는다 (놓은 칸에)
      if (back) {
        const key = useQuick[+back[1]];
        if (key && !at[i]) { invPos[key] = i; store.set(localStorage, 'invPos', JSON.stringify(invPos)); }
        if (!setUseSlot(+back[1], null)) renderInv();
        return;
      }
      const src = at.findIndex((x) => x?.dataset.key === from);
      const to = at[i]?.dataset.key;
      if (src >= 0 && src !== i) {
        at.forEach((x, j) => { invPos[x.dataset.key] = j; }); // 다른 물건이 밀려 움직이지 않게 지금 자리를 모두 적어 둔다
        if (to) invPos[to] = src;
        invPos[from] = i;
        if (to === activeArrow && from.startsWith('arrow')) activeArrow = from;
        store.set(localStorage, 'invPos', JSON.stringify(invPos));
      }
      renderInv();
    };
    grid.appendChild(c);
  }
  ui.inv.appendChild(grid);
  grid.scrollTop = scroll;

  const help = document.createElement('p');
  help.className = `inv-help inv-info${invInfo ? '' : ' tip'}`; // 방금 한 일은 늘, 사용법은 ? 를 눌렀을 때만
  help.textContent = brText(invInfo || `무기·도구·방어구: 누르거나 우클릭하면 장착해요\n버리기: ${touchFirst() ? '꾹 눌러요' : '땅으로 끌어요 (Shift+누르기: 여러 개)'}\n모으기: 과일·줍기 X · 물고기·곤충 G`, 30);
  ui.inv.appendChild(help);
}

// ── 공사 창 (공사 표지판 앞에서 X): 필요한 재료와 모인 양, 재료 내기 ──
const buildPanel = $id('build-panel');
function renderBuild() {
  if (!buildOpen || !villageBuild) return;
  renderBuildPanel(buildPanel, { v: villageBuild, id: buildOpen, bag, money, send: (t, m) => { if (t === 'give') { tutFlags[m[0] === 'townhall' ? 'hall' : m[0] === 'shop' ? 'gaveShop' : 'gave'] = true; setTimeout(renderTut, 300); } room?.send(t, m); } }); // 튜토리얼: 공사에 재료를 냈다
  bldTabs(buildPanel, buildOpen);
}
// 건물 안 가판대 창 위 탭: [기능 | 건물 업그레이드] (계산대·작업대·창구·미용실 의자·옷가게 마네킹·사육장 장부, 담당 고양이)
// 공사 게시판은 없다: 서 있는 가게의 건물 업그레이드는 늘 이 탭에서
const KIND_OF = { shop: 'shop', smithy: 'make', townhall: 'town', workshop: 'furn', seed: 'flower', museum: 'museum', pharmacy: 'pharm', forge: 'forge', cafe: 'cafe', gacha: 'gacha', training: 'train', mercs: 'merc', magetower: 'magic', orchard: 'orchard', ranch: 'ranch', board: 'board', gallery: 'art' }; // 건물 → 여는 창 (마을 게시판은 바깥 게시판 앞)
// 창 → 담당 고양이 건물: 담당 고양이가 다 자리를 비웠으면 그 계산대·작업대·창구는 X 버튼이 '무인 판매기' (쓰는 것은 같다)
const SELF_SERVE = { museum: 'museum', flower: 'seed', shop: 'shop', make: 'smithy', furn: 'workshop', pharm: 'pharmacy', forge: 'forge', cafe: 'cafe', town: 'townhall', hall: 'townhall', desk: 'townhall' };
// 상점 창(shopPanel)이 아닌 기능 창: { label: 탭 글, open: 기능 창으로 돌아가기, leave: 업그레이드 창으로 넘어가며 기능 창 닫기 }
let buildBack = null; // 업그레이드 창의 [기능] 탭이 돌아갈 창 (위 꼴, 없으면 KIND_OF 의 상점 창)
function bldTabs(el, id, back = null) {
  el.querySelector('.bld-tabs')?.remove();
  if (!id || inRoom !== (id === 'board' ? 0 : VISITS[id]?.lot)) return; // 마을 게시판은 안이 없다: 바깥에서
  const onBuild = el === buildPanel;
  if (id === 'townhall') return hallTabs(el, onBuild); // 마을회관은 창구 하나에 탭 넷
  if (SUB_TABS[id] && !back) return subTabs(el, id, onBuild); // 세부 탭이 있는 건물: 창 위 탭 한 줄
  const kind = KIND_OF[id];
  const fn = back ?? (onBuild ? buildBack : null) ?? (kind ? { label: OPEN_LABEL[kind], open: () => openShop(kind), leave: closeShop } : null);
  if (!fn) return;
  const bar = document.createElement('div');
  bar.className = 'shop-tabs bld-tabs';
  bar.innerHTML = `<button type="button" class="${onBuild ? '' : 'on'}">${fn.label}</button><button type="button" class="${onBuild ? 'on' : ''}">건물 업그레이드</button>`;
  bar.children[0].onclick = () => { if (onBuild) fn.open(); };
  bar.children[1].onclick = () => { if (onBuild) return; fn.leave?.(); openBuild(id, me && { x: me.x, z: me.z }, back); };
  const x = el.querySelector(':scope > .win-x');
  if (x) x.after(bar); else el.prepend(bar); // 닫기 단추가 늘 맨 위 오른쪽에 오게
}
// 건물마다 창구는 하나, 창 위 탭 한 줄 = [세부 탭들 … | 건물 업그레이드] (2026-12-20 · 마을회관처럼)
//   kind: 여는 창 (openShop) · tabs(): [[열쇠, 글]] · get/set: 고른 세부 탭. 창 안쪽의 예전 탭 줄(.sub-tabs)은 치운다
//   기능이 하나뿐인 건물(약국·과수원·미용실·게시판)과 옷가게(마네킹·소품 진열대 자리마다 따로)는 [기능 | 건물 업그레이드] 그대로
const SUB_TABS = {
  shop: { kind: 'shop', tabs: () => [['sell', '팔기'], ['buy', '사기']], get: () => shopTab, set: (t) => { shopTab = t; } },
  seed: { kind: 'flower', tabs: () => [['buy', '사기'], ['sell', '팔기']], get: () => flowerTab, set: (t) => { flowerTab = t; } },
  forge: { kind: 'forge', tabs: () => { const n = wornTools().length; return [['enh', '강화'], ['fix', n ? `수리 ${n}` : '수리']]; }, get: () => forgeTab, set: (t) => { forgeTab = t; } },
  magetower: { kind: 'magic', tabs: () => [['weapon', '무기 속성'], ['armor', '방어구 내성']], get: () => magicTab, set: (t) => { magicTab = t; } },
  workshop: { kind: 'furn', tabs: () => FURN_TAB_LIST, get: getFurnTab, set: setFurnTab },
  smithy: {
    kind: 'make',
    tabs: () => { const ks = makeKinds ?? renderMakePanel(document.createElement('div'), makeOpts()); return (ks.length ? ks : [0]).map((k) => [String(k), MAKE_KINDS[k]]); }, // 보일 것이 있는 종류만
    get: () => String(makeTab), set: (t) => { makeTab = Number(t); },
  },
  museum: { kind: 'museum', tabs: () => WING_KEYS.map((k) => [k, WINGS[k].name]), get: () => museumTab, set: (t) => { museumTab = t; } },
  ranch: { kind: 'ranch', tabs: () => [['mine', '내 몬스터'], ['keep', '기르는 몬스터']], get: () => ranchTab, set: (t) => { ranchTab = t; } },
};
function subTabs(el, id, onBuild) {
  const S = SUB_TABS[id];
  const list = S.tabs();
  if (!onBuild && !list.some(([k]) => k === S.get())) { S.set(list[0][0]); renderShop(); return; } // 고른 탭이 없어졌으면 (작업대 종류 등) 첫 탭으로 다시 그린다
  const now = onBuild ? 'build' : S.get();
  const bar = document.createElement('div');
  bar.className = 'shop-tabs bld-tabs sub-bar';
  const all = [...list, ['build', '건물 업그레이드']];
  bar.innerHTML = all.map(([k, name]) => `<button type="button" class="${k === now ? 'on' : ''}${k === 'build' ? ' up' : ''}">${name}</button>`).join('');
  all.forEach(([k], i) => {
    bar.children[i].onclick = () => {
      if (k === now) return;
      if (k === 'build') { closeShop(); openBuild(id, me && { x: me.x, z: me.z }); return; }
      S.set(k);
      if (shopOpen === S.kind) renderShop(); else openShop(S.kind, true);
    };
  });
  el.querySelectorAll('.sub-tabs').forEach((x) => x.remove());
  el.prepend(bar);
}
// 마을회관 창구 탭: [마을 꾸미기 | 건물 업그레이드 | 집 창구 | 직업 바꾸기]
const HALL_TABS = [['town', '마을 꾸미기'], ['build', '건물 업그레이드'], ['hall', '집 창구'], ['job', '직업 바꾸기']];
function hallTabs(el, onBuild) {
  const now = onBuild ? 'build' : shopOpen;
  hallTab = now;
  const bar = document.createElement('div');
  bar.className = 'shop-tabs bld-tabs sub-bar hall-tabs';
  bar.innerHTML = HALL_TABS.map(([t, name]) => `<button type="button" class="${t === now ? 'on' : ''}${t === 'build' ? ' up' : ''}">${name}</button>`).join('');
  HALL_TABS.forEach(([t], i) => { bar.children[i].onclick = () => { if (t !== now) openHallDesk(t); }; });
  el.prepend(bar);
}
let buildAt = null; // 담당 고양이·가판대에서 공사 창을 열었으면 그 자리 { x, z }: 표지판 대신 여기서 멀어지면 닫는다
function openBuild(id, at = null, back = null) {
  buildOpen = id;
  buildAt = at;
  buildBack = back;
  for (const p of [ui.inv, dexPanel]) p.classList.add('hidden'); // 같은 자리에 열리는 창은 하나만
  buildPanel.classList.remove('hidden');
  if (!villageBuild) buildPanel.innerHTML = '<h3>공사</h3><p class="inv-help">마을 소식을 받는 중이에요…</p>';
  renderBuild();
}
// 건물 터 이름표: 다 지으면 건물 이름 (예: '상점'), 짓는 중이면 '○○ 터 · 공사 중', 그 밖에는 '○○ 터'
function renderPlotNames(v) {
  for (const p of PLOTS) {
    const b = BUILDINGS[p.id];
    const lv = buildLevel(v, p.id); // 나무 시대 건물 레벨 (Lv1 부터 건물 이름)
    const working = !!v.work?.[p.id] && v.open?.includes(p.id);
    const label = village.plotLabels[p.id];
    if (!label) continue;
    label.userData.setText(lv ? `${b.name} Lv${lv}` : working ? `${p.name} · 공사 중` : p.name);
    // 서 있는 건물은 이름표를 지붕 위로 (터일 때는 표지판 위)
    label.userData.sign ??= label.userData.base;
    const top = lv ? buildSites.top(p.id) : null;
    label.userData.base = top ? new THREE.Vector3(p.x, top + 0.8, p.z) : label.userData.sign;
    if (village.plotSigns[p.id]) { village.plotSigns[p.id].visible = !lv; if (lv) SIGNS_GONE.add(p.id); else SIGNS_GONE.delete(p.id); } // 안이 있는 건물: 서면 표지판을 치우고 안에서 키운다
  }
}
function closeBuild() {
  buildOpen = null;
  buildPanel.classList.add('hidden');
}

// ── 상점·작업대 (상점 계산대·작업대 앞에서 X): 팔기·사기·만들기 · 돈(원) · 튜토리얼 안내 (shared/shop.js, client/src/shop.js) ──
// 상점 안 계산대 (shared/house.js SHOP_IN_COUNTER): 판 가장자리에서 1.2m 안이면 상점 창 (팔기·사기)
const inCounterDist = (x, z) => Math.hypot(Math.max(0, Math.abs(x - SHOP_IN_COUNTER.x) - SHOP_IN_COUNTER.w / 2), Math.max(0, Math.abs(z - SHOP_IN_COUNTER.z) - SHOP_IN_COUNTER.d / 2));
const counter = { dist: (x, z) => (inRoom === SHOP_LOT ? inCounterDist(x, z) : Infinity), near: (x, z) => buildLevel(villageBuild, 'shop') >= 1 && inRoom === SHOP_LOT && inCounterDist(x, z) <= 1.2 }; // 상점은 Lv1 부터 · 계산대는 상점 안에만
// 작업대 = 작업장 안 장인 작업대 (모양은 client/src/smithy.js 방 그림에 들어 있다)
const inBenchDist = (x, z) => Math.hypot(Math.max(0, Math.abs(x - SMITHY_BENCH.x) - SMITHY_BENCH.w / 2), Math.max(0, Math.abs(z - SMITHY_BENCH.z) - SMITHY_BENCH.d / 2));
const bench = { dist: (x, z) => (inRoom === SMITHY_LOT ? inBenchDist(x, z) : Infinity), near: (x, z) => inRoom === SMITHY_LOT && inBenchDist(x, z) <= 1.2 };
// 가구 공방 안 공방 작업대 (shared/house.js WORKSHOP_BENCH): 판 가장자리에서 1.2m 안이면 가구 공방 창 (client/src/home.js, 공방 Lv1 부터 · 작업대는 안에만)
const inFurnDist = (x, z) => Math.hypot(Math.max(0, Math.abs(x - WORKSHOP_BENCH.x) - WORKSHOP_BENCH.w / 2), Math.max(0, Math.abs(z - WORKSHOP_BENCH.z) - WORKSHOP_BENCH.d / 2));
const furnBench = { dist: (x, z) => (inRoom === WORKSHOP_LOT ? inFurnDist(x, z) : Infinity), near: (x, z) => inRoom === WORKSHOP_LOT && inFurnDist(x, z) <= 1.2 };
// 꽃집 안 계산대 (shared/house.js FLOWER_COUNTER): 판 가장자리에서 1.2m 안이면 꽃집 창 (꽃씨 사기, 꽃집 Lv1 부터)
const inFlowerDist = (x, z) => Math.hypot(Math.max(0, Math.abs(x - FLOWER_COUNTER.x) - FLOWER_COUNTER.w / 2), Math.max(0, Math.abs(z - FLOWER_COUNTER.z) - FLOWER_COUNTER.d / 2));
// 박물관 로비 안내 데스크 (shared/house.js MUSEUM_DESK): 앞 1.2m 안이면 기증 창 (나비가 없어도 무인 기증함)
const inDeskDist = (x, z) => Math.hypot(Math.max(0, Math.abs(x - MUSEUM_DESK.x) - MUSEUM_DESK.w / 2), Math.max(0, Math.abs(z - MUSEUM_DESK.z) - MUSEUM_DESK.d / 2));
const museumDesk = { near: (x, z) => buildLevel(villageBuild, 'museum') >= 1 && inRoom === MUSEUM_LOT && inDeskDist(x, z) <= 1.2 };
const flowerBench = { dist: (x, z) => (inRoom === FLOWER_LOT ? inFlowerDist(x, z) : Infinity), near: (x, z) => buildLevel(villageBuild, 'seed') >= 1 && inRoom === FLOWER_LOT && inFlowerDist(x, z) <= 1.2 };
let furnTree = TREES[0]; // 공방 작업대에서 고른 나무
const orchardBench = { dist: (x, z) => (inRoom === ORCHARD_LOT ? Math.hypot(x - ORCHARD_COUNTER.x, z - ORCHARD_COUNTER.z) : Infinity), near: (x, z) => buildLevel(villageBuild, 'orchard') >= 1 && inRoom === ORCHARD_LOT && Math.hypot(x - ORCHARD_COUNTER.x, z - ORCHARD_COUNTER.z) <= SHOP_REACH }; // 과수원 관리소 저울 계산대: 과일나무 현황 · 없애기 (client/src/orchard.js)
const ranchBench = { dist: (x, z) => (inRoom === RANCH_LOT ? Math.hypot(x - RANCH_COUNTER.x, z - RANCH_COUNTER.z) : Infinity), near: (x, z) => buildLevel(villageBuild, 'ranch') >= 1 && inRoom === RANCH_LOT && Math.hypot(x - RANCH_COUNTER.x, z - RANCH_COUNTER.z) <= SHOP_REACH }; // 사육장 관리소 장부 계산대: 몬스터 맡기기·데려오기
const pharmBench = { dist: (x, z) => (inRoom === PHARM_LOT ? Math.hypot(x - PHARM_BENCH.x, z - PHARM_BENCH.z) : Infinity), near: (x, z) => buildLevel(villageBuild, 'pharmacy') >= 1 && inRoom === PHARM_LOT && Math.hypot(x - PHARM_BENCH.x, z - PHARM_BENCH.z) <= SHOP_REACH }; // 약국 안 계산대 = 약제대: 회복 물약 (약국 Lv1 부터 · 그림은 pharm-room.js 계산대)
const forgeBench = { dist: (x, z) => (inRoom === FORGE_LOT ? Math.hypot(x - FORGE_BENCH.x, z - FORGE_BENCH.z) : Infinity), near: (x, z) => buildLevel(villageBuild, 'forge') >= 1 && inRoom === FORGE_LOT && Math.hypot(x - FORGE_BENCH.x, z - FORGE_BENCH.z) <= SHOP_REACH }; // 제련소 안 제련대: 고치기·강화 (제련소 Lv1 부터, shared/forge.js · 그림은 forge-room.js)
const trainBench = { dist: (x, z) => (inRoom === TRAIN_LOT ? Math.hypot(x - TRAIN_BENCH.x, z - TRAIN_BENCH.z) : Infinity), near: (x, z) => buildLevel(villageBuild, 'training') >= 1 && inRoom === TRAIN_LOT && Math.hypot(x - TRAIN_BENCH.x, z - TRAIN_BENCH.z) <= SHOP_REACH }; // 훈련소 안 접수대: 직업·스킬 퀘스트 받기
const magicBench = { dist: (x, z) => (inRoom === MAGIC_LOT ? Math.hypot(x - MAGIC_BENCH.x, z - MAGIC_BENCH.z) : Infinity), near: (x, z) => buildLevel(villageBuild, 'magetower') >= 1 && inRoom === MAGIC_LOT && Math.hypot(x - MAGIC_BENCH.x, z - MAGIC_BENCH.z) <= SHOP_REACH }; // 마법탑 안 부여대: 무기 속성 · 방어구 내성
const mercDesk = { dist: (x, z) => (inRoom === MERC_LOT ? Math.hypot(x - MERC_BENCH.x, z - MERC_BENCH.z) : Infinity), near: (x, z) => buildLevel(villageBuild, 'mercs') >= 1 && inRoom === MERC_LOT && Math.hypot(x - MERC_BENCH.x, z - MERC_BENCH.z) <= SHOP_REACH }; // 용병 사무소 안 단장 책상: 함께 싸울 용병 명부
// 카페 안 주문 계산대 (shared/house.js CAFE_COUNTER): 판 가장자리에서 1.2m 안이면 주문 창 (카페 Lv1 부터 · 그림은 cafe-room.js)
const cafeCounterDist = (x, z) => Math.hypot(Math.max(0, Math.abs(x - CAFE_COUNTER.x) - CAFE_COUNTER.w / 2), Math.max(0, Math.abs(z - CAFE_COUNTER.z) - CAFE_COUNTER.d / 2));
const cafeBench = { dist: (x, z) => (inRoom === CAFE_LOT ? cafeCounterDist(x, z) : Infinity), near: (x, z) => buildLevel(villageBuild, 'cafe') >= 1 && inRoom === CAFE_LOT && cafeCounterDist(x, z) <= 1.2 };
const easel = { dist: (x, z) => (inRoom === GALLERY_LOT ? Math.hypot(x - GALLERY_EASEL.x, z - GALLERY_EASEL.z - 0.9) : Infinity), near: (x, z) => buildLevel(villageBuild, 'gallery') >= 1 && inRoom === GALLERY_LOT && Math.hypot(x - GALLERY_EASEL.x, z - GALLERY_EASEL.z - 0.9) <= 1.2 }; // 미술관 가운데 이젤 앞: 내 그림 그리기·올리기 (client/src/art.js)
let galleryData = null, myArt = null, weekArt = null, galleryAsked = false; // 미술관 그림 (미술관에 처음 들어갈 때 서버에 달라고 한다) · 내 그림 열쇠 · 이번 주 그림
const starNear = (x, z) => inRoom === GALLERY_LOT && !!weekArt && Math.hypot(x - GALLERY_STAR.x, z - GALLERY_STAR.z - 0.9) <= 1.2; // 이번 주 그림 전시대 앞
// 그림 걸기: 받은 좋아요·댓글이 있으면 새로 시작한다고 먼저 묻는다
async function hangArt(url) {
  const e = galleryData?.[myArt];
  if (e && e.like.length + e.say.length && !(await askBox(`지금 걸린 그림이 받은 좋아요 ${e.like.length}개와 댓글 ${e.say.length}개는 사라져요. 바꿔 걸까요?`, { title: '그림 바꿔 걸기', yes: '바꿔 걸기', no: '그대로 두기' }))) return;
  room?.send('artPut', url);
}
// 그림이 걸린 액자 앞 (액자는 거는 차례대로 앞에서부터 차므로 번호가 그림 수보다 작으면 걸려 있다) · 없으면 -1
const artFrameNear = (x, z) => (inRoom === GALLERY_LOT && galleryData ? galleryFrameNear(x, z, undefined, (i) => i < Object.keys(galleryData).length) : -1);
// 마을 게시판 (바깥, Lv1 부터): 게시판 앞(서면 치우는 공사 표지판 자리) 2.2m 안에서 X → 게시판 창 [게시판 | 건물 업그레이드] (client/src/board.js)
const BOARD_AT = signOf('board');
const boardSpot = { dist: (x, z) => (inRoom || onField ? Infinity : Math.hypot(x - BOARD_AT.x, z - BOARD_AT.z)), near: (x, z) => buildLevel(villageBuild, 'board') >= 1 && boardSpot.dist(x, z) <= 2.2 };
// 게시판 소식 (server/board.js): 안 읽은 선생님 공지가 있으면 게시판 위에 느낌표. 어디까지 읽었는지는 이 기기에 학생 이름마다 적어 둔다
let boardData = null; // { seq, notes, news }
const boardSeenKey = () => `boardSeen:${room?.state.players.get(room?.sessionId)?.name ?? ''}`;
let boardNew = false;
function boardCheck() { boardNew = (boardData?.notes[0]?.t ?? 0) > Number(store.get(localStorage, boardSeenKey()) ?? 0); }
function boardRead() {
  if (!boardData?.notes.length || !boardNew) return;
  store.set(localStorage, boardSeenKey(), String(boardData.notes[0].t));
  boardNew = false;
}
const boardMark = makeQuestMark();
boardMark.visible = false;
scene.add(boardMark);
function boardMarkTick() {
  const label = village.plotLabels.board;
  boardMark.visible = boardNew && !!me && !!label && !inRoom && !onField && buildLevel(villageBuild, 'board') >= 1;
  if (!boardMark.visible) return;
  boardMark.position.set(label.position.x, 0, label.position.z);
  floatQuestMark(boardMark, label);
}
// 마을회관 창구 (하나로 합침): 긴 창구 판 가장자리에서 1.2m 안이면 어디서든 한 창. 위 탭 [마을 꾸미기 | 건물 업그레이드 | 집 창구 | 직업 바꾸기]
//   직업 바꾸기 = 'job' (client/src/job-change.js)
//   마을 꾸미기 = 'town' (의자·가로등 …, client/src/decor.js) · 건물 업그레이드 = 마을회관 공사 창 · 집 창구 = 'hall' (텐트 키트 · 넓히기 · 빚 갚기 · 이사, client/src/home.js renderHallPanel)
//   담당 고양이: 노르는 마을 꾸미기 탭, 먼치킨은 집 창구 탭으로 연다 (shared/cats.js). X 로 열면 지난번에 본 탭
const hallDist = (x, z) => (inRoom === HALL_LOT ? hallDeskDist(x, z) : Infinity);
const hallDesk = { dist: hallDist, near: (x, z) => hallDist(x, z) <= 1.2 };
let hallTab = 'town'; // 마을회관 창구에서 마지막으로 본 탭: 'town' · 'build' · 'hall' · 'job'
const hallOpen = () => shopOpen === 'town' || shopOpen === 'hall' || shopOpen === 'job' || buildOpen === 'townhall';
function openHallDesk(tab = hallTab) {
  if (tab === 'build') { closeShop(); openBuild('townhall', me && { x: me.x, z: me.z }); }
  else openShop(tab);
}
const myHome = () => homeList.get(myLot)?.home ?? null;
// 내 집 구역 안(margin m 더)에 서 있나: 그 안에서 X → 내 집 창 (마당 꾸미기)
const inMyYard = (x, z, margin = 0) => { const q = homeZone(myHome()); return !!q && Math.abs(x - q.x) < q.w / 2 + margin && Math.abs(z - q.z) < q.d / 2 + margin; };
// 텐트 칠 자리 (키트를 들고 주택 마을에서): { at: [x, z, 문], why: 못 치는 까닭 } · 아니면 null
function pitchSpot() {
  const h = myHome();
  if (!h?.kit || inRoom || onField || !me || !inLot(me.x, me.z, 4)) return null;
  const at = spotAhead(me.x, me.z, me.targetRot ?? 0);
  return { at, why: spotWhy(...at, [...homeList].filter(([l, e]) => l !== myLot && e.home.at).map(([, e]) => e.home.at)) };
}
// 텐트 칠 자리 미리보기: 집 자리 네모 테두리 (초록 = 칠 수 있음 · 빨강 = 못 침)
const pitchGhost = (() => {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0x6fcf6a, transparent: true, opacity: 0.5, depthWrite: false });
  const bar = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), mat); m.position.set(x, 0.05, z); g.add(m); };
  const { w, d } = HOUSE_LOT;
  bar(w, 0.12, 0, -d / 2); bar(w, 0.12, 0, d / 2); bar(0.12, d, -w / 2, 0); bar(0.12, d, w / 2, 0);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1, 0.08, 0.5), mat); // 문 쪽 표시
  g.add(door);
  g.visible = false;
  scene.add(g);
  return {
    show(spot) {
      g.visible = !!spot;
      if (!spot) return;
      const [x, z, dr] = spot.at;
      g.position.set(x, terrainH(x, z), z);
      door.position.set(-0.5 * (dr === 's' ? 1 : -1), 0.05, (dr === 's' ? 1 : -1) * (d / 2 - 0.25));
      mat.color.set(spot.why ? 0xe06a5a : 0x6fcf6a);
    },
  };
})();
const storeChest = createStoreChest(scene, () => (villageBuild?.store?.lv ?? 0) >= 1); // 광장 마을 창고 (client/src/village-store.js, 마을회관에서 개설)
const donateBox = createDonateBox(scene); // 광장 학급 기부함 (client/src/donate.js): 반이 함께 돈을 모아 마을 잔치
const decorView = createDecorView(village.group); // 마을 꾸밈 (마을이 숨으면 같이 숨는다)
const homes = createHomes(scene); // 마을에 서 있는 학생들 집
const roomView = createRoomView(scene); // 들어간 집 안 (하나만)
// 집 꾸미기 화면: 켜는 동안 방(마당)의 가구를 하나씩 따로 그리고 카메라를 위로 올린다. 끄면 합친 그림으로 되돌린다
const deco = createDecoMode({ scene, camera, roomView, getBag: () => bag, getRoom: (id) => bagRoom(bag, id, myBl), toast, send: (t, m) => room?.send(t, m),
  onOpen: (kind) => { const e = homeList.get(myLot); if (kind === 'yard' && e) homes.set(myLot, e.home, e.name, true); },
  onClose: (kind) => { const e = homeList.get(myLot); if (kind === 'yard') { if (e) homes.set(myLot, e.home, e.name); setCurveStrength(inRoom ? 0 : CURVE_STRENGTH); } else showRoom(inRoom, inFloor); renderTut(); renderQuests(); renderInv(); } });
const salonView = createSalonView(scene); // 미용실 안 (들어갔을 때만 보인다)
const clothesView = createClothesView(scene); // 옷가게 안: 마네킹이 오늘의 옷을 입고 선다
const smithyView = createSmithyView(scene); // 작업장 안: 나무 공방 (들어갔을 때만 보인다)
const hallView = createHallView(scene); // 마을회관 안: 동네 주민센터 (들어갔을 때만 보인다)
const shopView = createShopView(scene); // 상점 안: 정돈된 동네 슈퍼 (들어갔을 때만 보인다)
const workshopView = createWorkshopView(scene); // 가구 공방 안: 가구 용품점 (들어갔을 때만 보인다)
const flowerView = createFlowerView(scene); // 꽃집 안: 아기자기한 꽃 가게
const barnView = createBarnView(scene); // 사육장·과수원 관리소 안
const pharmView = createPharmView(scene); // 약국 안: 깔끔한 동네 약국
const forgeView = createForgeView(scene); // 제련소 안: 용광로와 강화 모루가 있는 대장간
// 가차샵 안 경품 카운터 (shared/house.js GACHA_COUNTER): 판 가장자리에서 1.2m 안이면 인형 목록 창 (가차샵 Lv1 부터 · 그림은 gacha-room.js)
const gachaCounterDist = (x, z) => Math.hypot(Math.max(0, Math.abs(x - GACHA_COUNTER.x) - GACHA_COUNTER.w / 2), Math.max(0, Math.abs(z - GACHA_COUNTER.z) - GACHA_COUNTER.d / 2));
const gachaBench = { dist: (x, z) => (inRoom === GACHA_LOT ? gachaCounterDist(x, z) : Infinity), near: (x, z) => buildLevel(villageBuild, 'gacha') >= 1 && inRoom === GACHA_LOT && gachaCounterDist(x, z) <= 1.2 };
const gachaView = createGachaView(scene); // 가차샵 안: 인형뽑기 기계 둘 · 경품 카운터 · 캡슐 뽑기 · 인형 진열장
const magicView = createMagicView(scene); // 마법탑 안: 부여대 · 책장 · 큰 솥 · 별 지구본
const trainView = createTrainView(scene); // 훈련소 안: 접수대 · 과녁 · 무기 걸이 · 짚 허수아비
const mercRoomView = createMercRoomView(scene); // 용병 사무소 안: 단장 책상 · 의뢰판 · 벽난로
const cafeView = createCafeView(scene); // 카페 안: 주문 계산대 · 책장 · 2인 테이블 넷
const cafeTables = createCafeTables(scene); // 카페 안·테라스 테이블 위 잔·접시 · 펼친 책 (앉은 사람마다)
const galleryView = createGalleryView(scene); // 미술관 안: 학생 그림 액자 (client/src/gallery-room.js)
const museumView = createMuseumView(scene); // 박물관 안: 로비 + 해양관·곤충관·화석관 (기증된 생물 전시)
// 공사 창을 여는 곳: 바깥 공사 표지판 → 건물 id. 서 있는 가게는 가판대(계산대·작업대·의자·마네킹) 창의 [기능 | 건물 업그레이드] 탭에서 키운다 (bldTabs)
const buildSpot = (x, z) => nearSite(x, z);
const todayStock = () => clothesStock(clothesDay(Date.now(), freeServer));
let inRoom = 0; // 지금 들어가 있는 집 터 번호 (0 = 집 밖)
let inFloor = 0; // 집 안 몇 층인지 (0 = 1층 · 1 = 2층, 2층집)
let myHq = 0; // 보상을 받은 꾸미기 퀘스트 (비트)
let myDaily = null; // 오늘의 일일 퀘스트 (shared/daily.js, 서버가 보냄)
function showRoom(lot, floor = 0) {
  inRoom = lot;
  inFloor = floor;
  village.group.visible = !onField && !lot; // 집 안에서는 마을을 숨긴다 (바다 너머라 멀리 보이지 않게)
  setCurveStrength(lot ? 0 : CURVE_STRENGTH); // 건물 안: 둥근 지평선 끔 (방 밖 바닥이 멀리서 아래로 꺾여 지평선과 하늘이 드러나던 것)
  if (deco.kind !== 'room' || lot !== myLot) roomView.show(lot, homeList.get(lot)?.home, floor); // 꾸미는 동안은 꾸미기 화면이 방을 그린다 (deco-mode.js)
  salonView.show(lot === SALON_LOT);
  clothesView.show(lot === CLOTHES_LOT, todayStock());
  smithyView.show(lot === SMITHY_LOT);
  hallView.show(lot === HALL_LOT);
  shopView.show(lot === SHOP_LOT);
  workshopView.show(lot === WORKSHOP_LOT);
  flowerView.show(lot === FLOWER_LOT);
  museumView.show(lot === MUSEUM_LOT, floor);
  pharmView.show(lot === PHARM_LOT);
  forgeView.show(lot === FORGE_LOT);
  cafeView.show(lot === CAFE_LOT);
  gachaView.show(lot === GACHA_LOT);
  trainView.show(lot === TRAIN_LOT);
  magicView.show(lot === MAGIC_LOT);
  mercRoomView.show(lot === MERC_LOT);
  galleryView.show(lot === GALLERY_LOT);
  if (lot === GALLERY_LOT && !galleryAsked) { galleryAsked = true; room?.send('gallery'); } // 그림은 커서 미술관에 들어갈 때 처음 한 번만 받는다
  barnView.show(lot === RANCH_LOT ? 'ranch' : lot === ORCHARD_LOT ? 'orchard' : null);
  $id('minimap').classList.toggle('hidden', !!lot); // 집 안은 마을 지도 밖
}
// 가까운 문: { in: 들어갈 집 터 } (바깥 문 앞) · { out: 집 터 } (집 안 문 앞) · null
function doorNear(x, z) {
  const close = (p, r = 1.4) => Math.hypot(x - p[0], z - p[1]) < r;
  const r = roomAt(x, z);
  const inV = visitOf(r);
  if (r === MUSEUM_LOT && museumDoorAt(x, z)) return { museum: museumDoorAt(x, z) }; // 박물관 안 전시관 문 앞
  if (inV) return close(VISITS[inV].in, 0.9) ? { visit: inV, out: true } : null; // 미용실·옷가게 안 문 앞
  for (const [id, v] of Object.entries(VISITS)) {
    if (!visitOpen(id, villageBuild)) continue;
    const at = visitDoor(id, villageBuild);
    if (!close(at, v.reach ?? 2.4)) continue;
    if (id === 'cafe') { // 테라스 의자가 문보다 가까우면 의자 먼저 (문 옆 자리에 앉으려다 안으로 들어가지 않게)
      const i = cafeSeatFree(x, z);
      if (i >= 0 && !close(at, Math.hypot(x - CAFE_SEATS[i].x, z - CAFE_SEATS[i].z))) return null;
    }
    return { visit: id }; // 가게 문 앞
  }
  if (r) {
    const e = homeList.get(r);
    const go = e && passages(r, e.home, roomFloor(x, z)).find((q) => atPassage(q, x, z));
    if (go) return { stairs: go.to, go }; // 계단 앞: 오르내리기 · 옆방 문 앞: 그 방으로
    return e && doors(r, e.home).some((d) => close(d.in, 0.9)) ? { out: r } : null; // 집 안은 좁아서 문 가까이만
  }
  for (const [lot, e] of homeList) if (nearAt(e.home.at, x, z, 2) && doors(lot, e.home).some((d) => close(d.out))) return { in: lot };
  return null;
}
// home 이 null 이면 그 집을 뺀다. 아직 안 친 집(at 없음)도 목록에는 둔다 (내 키트·빚을 창구 창이 본다)
function setHome(lot, name, home) {
  if (home) homeList.set(lot, { name, home }); else homeList.delete(lot);
  homeArr = [...homeList].map(([l, e]) => [l, e.home]);
  homes.set(lot, home ?? newHome(), name, lot === myLot && deco.kind === 'yard');
  const taken = new Set(homeArr.map(([, h]) => homeZone(h)?.id)); // 텐트 푯말은 빈 구역에만
  for (const id in village.zoneLabels) village.zoneLabels[id].visible = !taken.has(Number(id));
  if (lot === myLot && home) deco.synced(home);
  if (lot === inRoom && !(lot === myLot && deco.kind === 'room')) roomView.show(lot, home, inFloor);
  if (lot === myLot && !deco.on) { renderTut(); renderQuests(); renderInv(); } // 꾸미는 동안은 숨어 있으니 끝낼 때 한 번 (onClose) · 튜토리얼: 텐트 키트를 받았다 · 텐트를 쳤다 · 가방의 키트
  if (shopOpen === 'home' || shopOpen === 'hall') renderShop();
}
const shopPanel = $id('shop-panel'); // 상점 창과 작업대 창이 같은 자리를 쓴다
const moneyEl = $id('money');
let money = 0;
let ownTools = []; // 서버가 알려 준 가진 도구 이름 (작업대에서 만든 것)
// 창고를 쓰는 친구·고양이: 세션 번호(고양이는 'cat:번호') → 이때까지 (performance.now). 친구는 창고 곁을 떠나면 닫힌다
const chestUse = new Map();
function chestBusy() {
  const now = performance.now();
  for (const [sid, until] of chestUse) {
    const c = others.get(sid)?.char;
    if (until < now || (!sid.startsWith('cat:') && (!c || storeChest.dist(c.x, c.z) > SHOP_REACH + 1.5))) chestUse.delete(sid);
    else return true;
  }
  return false;
}
let myStore = null; // 내 개인 창고 { items, c }: 창고 창을 열 때 서버에 달라고 한다 (server/store.js)
let shopOpen = null; // 열어 둔 창: 'shop' 상점 · 'make' 작업대 · 'furn' 공방 작업대 · 'pharm' 약제대 · 'forge' 제련대 · 'town' 꾸미기 작업대 · 'store' 마을 창고 · 'home' 내 집 · null
let shopTab = 'sell';
const hasLifeTool = (tool) => tool === 'none' || invItems.includes(TOOLS.indexOf(tool));
// 가진 도구를 가방 장비로 (다 닳은 도구는 setInvItems 가 뺀다)
// 테스트 서버 전직 명령으로 받은 기본 무기: 가진 물건 목록(own)에 들어오면 빠른 칸에 넣고 바로 든다 (소식이 own 보다 먼저 올 수 있다)
let giveTool = 0;
function holdGiven() {
  if (!giveTool || !invItems.includes(giveTool) || !wieldable(giveTool)) return; // 직업 소식이 아직이면 그때 다시 (job · j2 listen)
  const t = giveTool;
  giveTool = 0;
  if (!quick.some((_, i) => slotItem(i) === t)) { // 빈 칸, 없으면 지금 쓸 수 없는 무기 칸, 그것도 없으면 첫 칸
    let e = quick.findIndex((_, i) => slotItem(i) === null);
    if (e < 0) e = quick.findIndex((_, i) => !wieldable(slotItem(i)));
    quick[Math.max(0, e)] = t;
    saveQuick();
  }
  equipTool(t);
}
function applyOwn() {
  setInvItems(ownTools.map((t) => TOOLS.indexOf(t)).filter((i) => i > 0));
  holdGiven();
  showCombatBtns();
  renderQuick();
  renderInv();
  renderShop();
  renderTut();
}
function setMoney(v, prev) {
  money = v;
  tradeUi?.render();
  moneyEl.querySelector('em').textContent = fmtC(v);
  if (!$id('salon-panel').classList.contains('hidden')) salonQuiz.refresh(); // 머리 하기 버튼 (돈이 모자라면 못 누름)
  renderCloth(); // 옷 사기 버튼
  if (prev !== undefined && v > prev) { moneyEl.classList.remove('gain'); void moneyEl.offsetWidth; moneyEl.classList.add('gain'); }
  renderShop();
  renderBuild();
  renderTut();
}
let flowerTab = 'buy'; // 꽃집 창: 사기 · 팔기
let magicTab = 'weapon'; // 마법탑 부여대 창: 무기 속성 · 방어구 내성
let magicEl = 'fire'; // 부여대에서 고른 속성
let forgeTab = 'enh'; // 제련대 창: 강화 · 수리
let makeTab = 0; // 작업대 창: 종류 번호 (shop.js MAKE_KINDS: 무기 · 화살·볼트 · 생활 도구 · 방어구 · 가방)
let makeLife = 'axe'; // 작업대 창 생활 도구 탭: 고른 도구 종류 (shop.js LIFE_KIND)
let makeKinds = null; // 작업대 창에 지금 보일 것이 있는 종류 번호들 (마지막으로 그린 때)
let museumTab = 'fish'; // 박물관 기증 창: 전시관
let ranchTab = 'mine'; // 사육장 장부 창: 내 몬스터 · 기르는 몬스터
const wornTools = () => WEAR_TOOLS.filter((k) => ownTools.includes(k) && local.dura[k] > 0 && local.dura[k] < maxDura(k)).map((k) => [k, local.dura[k], maxDura(k)]); // 닳은 도구 [도구, 남은 횟수, 처음 횟수]
const makeOpts = () => ({ bag, own: ownTools, lv: levelOf(myXp).lv, job: myJob, pick: jobPick(), j2: myJ2, jq: myJq, js: myJs, smith: buildLevel(villageBuild, 'smithy'), shop: buildLevel(villageBuild, 'shop'), money, arrows: local.arrows, bolts: local.bolts, bl: myBl, up: myUp, armors: myArmors, worn: wornTools(), send: () => {} });
function renderShop() {
  const send = (t, m) => room?.send(t, m);
  if (shopOpen === 'museum') renderMuseumPanel(shopPanel, { tab: inRoom === MUSEUM_LOT ? museumTab : null, bag, museum: villageBuild?.museum, lv: buildLevel(villageBuild, 'museum'), send });
  else if (shopOpen === 'flower') renderFlowerPanel(shopPanel, { tab: flowerTab, bag, money, lv: buildLevel(villageBuild, 'seed'), send, setTab: (t) => { flowerTab = t; renderShop(); } });
  else if (shopOpen === 'shop') renderShopPanel(shopPanel, { tab: shopTab, icon: itemIcon, bag, money, own: ownTools, up: myUp, en: myEn, shopLv: buildLevel(villageBuild, 'shop'), send, setTab: (t) => { shopTab = t; renderShop(); } });
  else if (shopOpen === 'home') renderHomePanel(shopPanel, { home: myHome() ?? newHome(), bag, send, decorate: () => openDeco('yard') });
  else if (shopOpen === 'hall') renderHallPanel(shopPanel, { home: myHome(), money, lv: levelOf(myXp).lv, send });
  else if (shopOpen === 'job') renderJobChangePanel(shopPanel, { job: myJob, j2: myJ2, jq: myJq, money, send, redraw: renderShop });
  else if (shopOpen === 'store') renderStorePanel(shopPanel, { store: villageBuild?.store, mine: myStore, bag, money, icon: itemIcon, send: (t, m) => { tutFlags.store = true; send(t, m); renderTut(); } }); // 튜토리얼: 창고에 넣거나 꺼냈다
  else if (shopOpen === 'donate') renderDonatePanel(shopPanel, { donate: villageBuild?.donate, money, me: room?.state.players.get(room?.sessionId)?.name ?? '', send });
  else if (shopOpen === 'town') renderDecorPanel(shopPanel, { v: villageBuild, hall: buildLevel(villageBuild, 'townhall'), shop: buildLevel(villageBuild, 'shop'), bag, money, send });
  else if (shopOpen === 'ranch') renderRanchPanel(shopPanel, { tab: inRoom === RANCH_LOT ? ranchTab : null, list: villageBuild?.ranch, lv: buildLevel(villageBuild, 'ranch'), bag, me: room?.state.players.get(room?.sessionId)?.name ?? '', send });
  else if (shopOpen === 'orchard') renderOrchardPanel(shopPanel, { trees: plants, me: room?.state.players.get(room?.sessionId)?.name ?? '', send });
  else if (shopOpen === 'gacha') renderGachaPanel(shopPanel, { lv: buildLevel(villageBuild, 'gacha'), money, dex });
  else if (shopOpen === 'train') renderTrainPanel(shopPanel, { me: { lv: levelOf(myXp).lv, job: myJob, j2: myJ2, jq: myJq, sk: mySkills, qk: myQuestHits, qd: myQd }, tq: myTq, pick: jobPick() ? { name: JOBS[jobPick()].name, obj: JOB_INFO[jobPick()].obj } : null, ico: (id) => skillIco(id, mySkill(id)), send, onJob: pickMyJob, onJob2: pickMyJob2 });
  else if (shopOpen === 'merc') renderMercPanel(shopPanel, { lv: buildLevel(villageBuild, 'mercs'), team: mercs.team(), now: mercs.now(), me: room?.sessionId });
  else if (shopOpen === 'cafe') renderCafePanel(shopPanel, { lv: buildLevel(villageBuild, 'cafe'), money, cf: room?.state.players.get(room?.sessionId)?.cf ?? '', send });
  else if (shopOpen === 'pharm') renderPharmPanel(shopPanel, { bag, lv: buildLevel(villageBuild, 'pharmacy'), shop: buildLevel(villageBuild, 'shop'), money, send });
  else if (shopOpen === 'furn') renderFurnPanel(shopPanel, { bag, lv: buildLevel(villageBuild, 'workshop'), shop: buildLevel(villageBuild, 'shop'), money, tree: furnTree, setTree: (t) => { furnTree = t; renderShop(); }, built: !!myHome()?.at, send });
  else if (shopOpen === 'make') makeKinds = renderMakePanel(shopPanel, { ...makeOpts(), tab: inRoom === SMITHY_LOT ? makeTab : null, sub: makeLife, setSub: (k) => { makeLife = k; renderShop(); }, send });
  else if (shopOpen === 'board') { renderBoardPanel(shopPanel, { v: villageBuild, board: boardData, redraw: renderShop }); boardRead(); }
  else if (shopOpen === 'forge') renderForgePanel(shopPanel, { tab: forgeTab, setTab: (t) => { forgeTab = t; renderShop(); }, bag, own: ownTools, up: myUp, armors: myArmors, en: myEn, forge: buildLevel(villageBuild, 'forge'), shop: buildLevel(villageBuild, 'shop'), money, worn: wornTools(), send });
  else if (shopOpen === 'magic') renderMagicPanel(shopPanel, { tab: magicTab, setTab: (t) => { magicTab = t; renderShop(); }, el: magicEl, setEl: (e) => { magicEl = e; renderShop(); }, ask: askBox, bag, bl: myBl, own: ownTools, up: myUp, armors: myArmors, mg: myMg, en: myEn, j2: myJ2, magic: buildLevel(villageBuild, 'magetower'), shop: buildLevel(villageBuild, 'shop'), money, send });
  else if (shopOpen === 'art') renderArtPanel(shopPanel, { gallery: galleryData, mine: myArt, lv: buildLevel(villageBuild, 'gallery'), onDraw: (img) => openDrawer(img, hangArt), onPhoto: () => pickPhoto((cv) => openDrawer(cv, hangArt)), onDel: () => send('artDel') });
  bldTabs(shopPanel, shopOpen === 'hall' || shopOpen === 'job' ? 'townhall' : Object.keys(KIND_OF).find((id) => KIND_OF[id] === shopOpen));
}
function openShop(which = 'shop', keepTab = false) {
  shopOpen = which;
  if (which === 'store') room?.send('myStore');
  const tutMake = which === 'make' && TUT[tutStep]?.make; // 튜토리얼 도끼·곡괭이·몽둥이 단계: 그것이 보이는 탭부터
  if (tutMake === 'club') makeTab = MAKE_KINDS.indexOf('무기');
  else if (tutMake) { makeTab = MAKE_KINDS.indexOf('생활 도구'); makeLife = tutMake; }
  // 튜토리얼: 팔기 단계면 팔기부터, 도구 사기 단계면 사기부터
  if (which === 'shop' && !keepTab) shopTab = 'sell'; // 상점은 모은 것 사 주기가 먼저 (사기는 꽃씨뿐)
  for (const p of [ui.inv, dexPanel, buildPanel]) p.classList.add('hidden'); // 같은 자리에 열리는 창은 하나만
  buildOpen = null;
  shopPanel.classList.remove('hidden');
  renderShop();
}
// 집 꾸미기 화면 (client/src/deco-mode.js): 내 집 안에서 X · 내 집 창의 마당 꾸미기
function openDeco(kind) {
  const home = myHome();
  if (!me || !home || deco.on) return;
  for (const p of [ui.inv, dexPanel, buildPanel, shopPanel]) p.classList.add('hidden');
  buildOpen = shopOpen = null;
  deco.open(kind, { lot: myLot, home, floor: inFloor });
}
function closeShop() {
  if (shopOpen === 'store') room?.send('storeShut'); // 뚜껑을 닫으라고 모두에게
  shopOpen = null;
  shopPanel.classList.add('hidden');
}
// 튜토리얼: 다 한 단계 수는 서버에 저장 (Player.tut). 지금 단계에서 할 일을 하면 다음으로
// 튜토리얼을 다 마치면 같은 카드에 메인 퀘스트가 이어진다 (Player.mq, shop.js MAIN): 장이 잠겼으면 무엇을 하며 기다릴지 보여 준다
let tutSkipped = store.get(sessionStorage, 'tutSkip') === '1'; // 숨기기는 이 탭에서만 (다시 들어오면 또 안내)
let tutStep = 0;
let tutSaved = -1; // 서버가 알려 준 값 (-1 = 아직 모름)
let mqStep = 0; // 메인 퀘스트에서 다 한 단계 수
let mqSaved = -1; // 서버가 알려 준 값 (-1 = 아직 모름)
let mtSaved = -1; // 메인 퀘스트로 고양이와 나눈 이야기 수 (서버 Player.mt, -1 = 아직 모름)
let myHunt = ''; // 메인 퀘스트 사냥 단계에서 잡은 수 글 (Player.mk · shared/world.js huntGot)
let questNow = { ch: 0, say: '', who: -1, name: '', mark: '' }; // 지금 고양이와 할 메인 퀘스트 이야기 (shop.js mainTalkOf · renderTut 이 정한다)
let myTales = taleNew(); // 고양이 이야기 진행 (서버 who.tl)
let talesIn = false; // 서버가 알려 주었나
let paceWas = 1; // 지난번에 본 경험치 몫 (xpPace, 1 = 모두 받음)
let mqLock = null; // 지난번에 본 잠김 상태 (잠김 → 열림이 되면 '새 장이 열렸어요' 알림)
let myDc = 0; // 던전 클리어 기록 (서버 Player.dc, shared/dungeon.js dgCleared)
// 상태로 알 수 없는 것 (이 탭에서만 기억): 마을회관 · 다른 공사에 재료를 냈다 · 몬스터를 쓰러뜨렸다 · 안내를 읽었다 · 퀘스트 창을 열었다 · 숲·늪에 들어갔다 · boss_종류: 그 필드보스를 쓰러뜨렸다
const tutFlags = { flower: false, fossil: false, mush: false, reed: false, hall: false, gave: false, hunted: false, chopped: false, homeIn: false, party: false, partyAck: false, ack: false, dungeon: false, store: false, questWin: false, forest: false, swamp: false };
const tut = createTutorial($id('tutorial'), {
  onSkip: () => { tutSkipped = true; store.set(sessionStorage, 'tutSkip', '1'); renderTut(); },
  onAck: (flag) => { tutFlags[flag] = true; renderTut(); },
  guide: () => guideQuest === cardQuest(),
  onGuide: () => setGuide(guideQuest === cardQuest() ? '' : cardQuest()),
});
// 카드가 지금 보여 주는 퀘스트 (길 안내 단추가 켜고 끄는 것)
const cardQuest = () => (tutStep < TUT.length ? 'tut' : 'main');
// 튜토리얼·메인 퀘스트 단계를 따질 때 쓰는 내 상태 (shop.js TUT·MAIN 의 done · go)
const siteOpen = (id) => !!villageBuild?.open.includes(id) && canBuild(villageBuild, id);
function tutCtx() {
  if (onForest) tutFlags.forest = true;
  if (onSwamp) tutFlags.swamp = true;
  if (onDesert) tutFlags.desert = true;
  if (onMount) tutFlags.mount = true;
  return { bag, money, bl: myBl, own: ownTools, up: myUp, dex, lv: levelOf(myXp).lv, job: myJob, j2: myJ2, dc: myDc, mt: mtSaved, mk: myHunt, mercOk: mercs.today() > 0, worn: myWorn, armors: myArmors, skills: mySkills, training: trainOn(), toTrain: trainOn() && (notTaken('job') || notTaken('job2') || needPick('job') || needPick('job2')), flags: tutFlags, shopLv: buildLevel(villageBuild, 'shop'), smithLv: buildLevel(villageBuild, 'smithy'), hallLv: buildLevel(villageBuild, 'townhall'), workLv: buildLevel(villageBuild, 'workshop'), forgeLv: buildLevel(villageBuild, 'forge'), en: myEn, storeLv: villageBuild?.store?.lv ?? 0, hasDoor: !!myHome()?.at, hasKit: !!myHome()?.kit, houseLv: myHome()?.lv ?? 0, debt: myHome()?.debt ?? 0, furnN: myHome()?.furn?.length ?? 0, yardN: myHome()?.yard?.length ?? 0, boxed: Object.keys(myHome()?.box ?? {}).some((id) => !houseItem(id)?.def.skin),
    seedLv: buildLevel(villageBuild, 'seed'), cafeLv: buildLevel(villageBuild, 'cafe'), pharmLv: buildLevel(villageBuild, 'pharmacy'), forgeWait: siteOpen('forge') ? '' : builtAge(villageBuild, 'forge') >= BUILDINGS.forge.ages.length ? '제련소는 벌써 끝까지 다 지었어요.' : waitText(villageBuild, 'forge'), site: ['townhall', ...Object.keys(BUILDINGS).filter((id) => !BRIDGE_PLOTS.includes(id)), ...BRIDGE_PLOTS].find(siteOpen) ?? '' }; // site: 지금 재료를 낼 수 있는 공사 하나
}
// 말을 거는 단계와 사냥 단계는 서버가 넘기므로 (questMeet · questKill) 넘어간 것을 보고 알린다
function mainMetToast(from, to) {
  const xp = mainGain(from, to, mtSaved);
  toast(`${xp ? `메인 퀘스트 경험치 +${xp} · ` : ''}${questNow.say === 'done' ? `부탁을 모두 해냈어요! ${questNow.name}에게 알려 줘요` : `다음: ${MAIN_FLAT[to]?.title ?? ''}`}`);
}
function renderTut() {
  if (abyssSave) return; // 지하 던전: 지하 캐릭터의 레벨·직업으로 퀘스트가 넘어가지 않게
  if (!me || tutSaved < 0 || mqSaved < 0 || mtSaved < 0 || !villageBuild) return; // 마을 건물 상태가 오기 전에는 따지지 않는다: 건물 레벨이 0 으로 읽혀 '건물이 없으면 넘어간다' 단계가 새로 고칠 때마다 건너뛰어졌다
  const c = tutCtx();
  const next = tutAdvance(Math.max(tutStep, tutSaved), c);
  if (next > tutStep && next > tutSaved) room?.send('tut', next);
  if (next > tutStep && tutStep >= tutSaved && next < TUT.length) toast(`잘했어요! 경험치 +${tutXp(tutStep, next)} · 다음 튜토리얼: ${TUT[next].title}`);
  if (next >= TUT.length && tutStep < TUT.length && tutStep >= tutSaved) {
    toast(`튜토리얼을 모두 마쳤어요! 경험치 +${tutXp(tutStep, next)} · 이제 메인 퀘스트를 따라가 봐요!`);
    dailyPopNext = true; room?.send('daily'); // 튜토리얼을 마치면 일일 퀘스트가 열린다: 받아서 바로 팝업 (서버는 'tut' 를 먼저 처리해 문을 연다)
  }
  tutStep = next;
  syncDailyBtn();
  if (tutStep >= TUT.length) { // 메인 퀘스트 (튜토리얼을 마친 뒤에만)
    const was = Math.max(mqStep, mqSaved);
    const mq = mainAdvance(was, c);
    if (mq > mqStep && mq > mqSaved) room?.send('mq', mq);
    questNow = mainTalkOf(tutStep, mq, c);
    if (mq > was) {
      const xp = mainGain(was, mq, mtSaved);
      toast(`${xp ? `메인 퀘스트 경험치 +${xp} · ` : ''}${questNow.say === 'done' ? `부탁을 모두 해냈어요! ${questNow.name}에게 알려 줘요` : mq < MAIN_FLAT.length ? `다음: ${MAIN_FLAT[mq].title}` : '메인 퀘스트를 모두 마쳤어요!'}`);
    }
    mqStep = mq;
    const lock = questNow.say === 'done' ? null : mainLock(mqStep, c); // 알리기 전에는 다음 장이 열려도 말하지 않는다
    if (mqLock && mqLock !== 'end' && !lock) { const ch = MAIN_STEPS[mqStep].ch; questPopup(`메인 퀘스트 ${ch + 1}장 「${MAIN[ch].title}」${questNow.say === 'take' ? ` · ${questNow.name}에게 말을 걸어요` : ''}`); }
    mqLock = lock;
    const pace = xpPace(mqStep, c.lv);
    if (pace < 1 && paceWas === 1) toast(`레벨이 이야기를 앞질렀어요! 메인 퀘스트를 ${paceFreeCh(mqStep, c.lv)}장까지 마치면 경험치를 다시 모두 받아요`);
    paceWas = pace;
  }
  tut.show(tutStep, mqStep, c, tutSkipped || onRace || onArena); // 경주장에서는 안내를 숨긴다
  renderQuests();
}


// ── 도감 (B): 강·바다 물고기를 모두 보여 주고, 잡아 본 것만 이름·희귀도·값이 보인다 ──
const dexPanel = $id('dex-panel');
const stars = (r) => '★'.repeat(RARITY[r].stars);
let dexTab = 'fish'; // 'fish' · 'bug' · 'doll' (가차샵 인형뽑기 인형)
// 곤충 사는 곳 (도감에서 묶어 보여 줄 때)
const BUG_PLACE = [['fly', '날아다니는 곤충'], ['flower', '꽃에 앉는 곤충'], ['tree', '나무에 붙는 곤충'], ['ground', '풀밭에서 뛰는 곤충']];
function renderDex() {
  if (dexPanel.classList.contains('hidden')) return;
  const list = dexTab === 'fish' ? FISH : dexTab === 'doll' ? DOLLS : BUGS;
  const got = list.filter((f) => dex.get(f.id) > 0).length;
  dexPanel.innerHTML = `<h3>도감 <small>(B)</small></h3>`;
  const tabs = document.createElement('div');
  tabs.className = 'look-row dex-tabs';
  for (const [key, label] of [['fish', '물고기'], ['bug', '곤충'], ['doll', '인형']]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = key === dexTab ? 'on' : '';
    b.textContent = label;
    b.onclick = () => { dexTab = key; renderDex(); };
    tabs.appendChild(b);
  }
  dexPanel.appendChild(tabs);
  const p = document.createElement('p');
  p.className = 'inv-help';
  p.textContent = `${got} / ${list.length} 종류를 ${dexTab === 'doll' ? '뽑았어요 (가차샵 인형뽑기)' : '잡았어요'}`;
  dexPanel.appendChild(p);
  const groups = dexTab === 'doll' ? Object.entries(DOLL_RARITY).map(([r, R]) => [R.name, DOLLS.filter((x) => x.rarity === r)]) : dexTab === 'fish'
    ? [['river', '강'], ['sea', '바다'], ['creek', '깊은 숲 샘'], ['swamp', '안개 늪'], ['oasis', '사막 오아시스'], ['ice', '설산 얼음 구멍']].map(([w, t]) => [t, FISH.filter((x) => x.where === w)])
    : [...BUG_PLACE.map(([mv, t]) => [t, BUGS.filter((x) => x.move === mv && !x.forest && !x.desert && !x.mount)]), ['깊은 숲', BUGS.filter((x) => x.forest && !x.swamp)], ['안개 늪', BUGS.filter((x) => x.swamp)], ['모래바람 사막', BUGS.filter((x) => x.desert)], ['눈꽃 설산', BUGS.filter((x) => x.mount)]].filter(([, l]) => l.length); // 사막이 닫혀 있으면 사막 칸은 안 보인다
  for (const [title, items] of groups) {
    if (!items.length) continue;
    const h = document.createElement('h4');
    const have = items.filter((f) => dex.get(f.id) > 0);
    h.innerHTML = `${title} <small>${have.length === items.length ? '모두 모았어요!' : `${items.length - have.length}종 남음`}</small>`;
    dexPanel.appendChild(h);
    for (const f of have) { // 아직 못 잡은 것은 몇 종 남았는지만
      const n = dex.get(f.id);
      const row = document.createElement('div');
      row.className = 'dex-row';
      const color = `#${f.color.toString(16).padStart(6, '0')}`;
      row.innerHTML = dexTab === 'doll'
        ? `<span class="dot doll">${houseSvg(f.id) ?? ''}</span><span class="nm">${f.name}</span><span class="stars">${stars(f.rarity)}</span><span class="meta">${RARITY[f.rarity].name} · ${sellPrice(f.id)}원 · ${n}번 뽑음</span>`
        : `<span class="dot" style="background:${color}"></span><span class="nm">${f.name}</span><span class="stars">${stars(f.rarity)}</span><span class="meta">${RARITY[f.rarity].name} · ${f.price.toLocaleString()}원 · ${n}${dexTab === 'fish' ? '마리' : '번'}</span>`;
      dexPanel.appendChild(row);
    }
  }
}

// ── 스킬: 액티브(키를 눌러 쓰고 마나·대기 시간이 듦)와 패시브(배우면 늘 저절로) ──
const skillCool = {}; // 스킬 id → 다시 쓸 수 있기까지 남은 시간(초)
// 배운 스킬: 스킬 퀘스트를 깨서 서버가 넣어 준 것 · 퀘스트가 없는 직업 스킬(회전베기)은 그 직업으로 그 레벨이 되면 저절로
const knowsSkill = (id) => (abyssSave ? mySkills.includes(id) : knowsSkillOf(id, mySkills, myJob, levelOf(myXp).lv, myJ2)); // 지하 던전: 카드로 배운 것만 (레벨로 저절로 배우지 않는다) // 2차 직업 액티브는 그 2차 직업일 때만
// 내 직업에게 보이는 스킬 (2차 무기를 들면 그 모습: shared/world.js skillOf)
const mySkill = (id) => skillOf(id, myJob, myJ2); // 기사 검을 들면 기사 강베기·회전베기
// 스킬 칸: Q·W·E·R·A·S·D·F 여덟 키(화면 버튼도 여덟)에 액티브 스킬을 하나씩 넣는다. 스킬 창(K)에서 고르고, 캐릭터에 저장한다 (서버 학생 자리 ks, takeSlots)
// 처음(고른 적 없음)에는 Q 강타 · W 회전베기. 강타는 퀘스트에서 직접 넣어 보므로 그 퀘스트를 마치기 전에는 비워 둔다. 패시브는 칸에 넣지 않아도 배우면 늘 켜진다
// (네 칸이던 때 기억해 둔 것은 앞 네 칸으로 그대로 읽힌다)
const SLOT_KEYS = ['Q', 'W', 'E', 'R', 'A', 'S', 'D', 'F'];
const slotBtns = SLOT_KEYS.map((k, i) => $id(`slot-btn-${i}`));
// 강타 퀘스트 단계 (shared/world.js strikeStep: 1 때리기 · 2 단축키에 넣기 · 3 써 보기 · 0 마침). 3단계에서 칸을 다시 비웠으면 2단계로 보여 준다
const strikeNow = () => { const s = strikeStep(myQuestHits, mySkills); return s === 3 && !skillSlots.includes('strike') ? 2 : s; };
const SLOTS_FIRST = () => SLOT_KEYS.map((k, i) => (!i && strikeStep(myQuestHits, mySkills) === 0 ? 'strike' : null));
const skillSlots = SLOTS_FIRST();
// 고른 적이 없으면 W 칸은 지금 직업의 액티브 스킬 (전사 회전베기 · 궁수 연사 …)
let slotsChosen = false;
let slotsReady = false; // 서버 값을 받기 전에는 알리지 않는다 (처음 칸으로 덮어쓰지 않게)
// 그 2차 직업이 전직하며 저절로 배우는 액티브 스킬 id 들 (궁사: 차지샷)
function job2Actives(j2) { return j2 ? Object.keys(SKILLS).filter((k) => SKILLS[k].type === 'active' && SKILLS[k].j2 === j2 && !SKILLS[k].later) : []; } // later: 막아 둔 스킬
// 새로 배운 2차 액티브 스킬은 빈 스킬 칸(E 부터 차례로)에 넣는다. 이미 어느 칸에 있으면 그대로
function slotJob2(ids) {
  for (const id of ids) if (!skillSlots.includes(id)) { const e = [2, 3, 4, 5, 6, 7, 1, 0].find((i) => !skillSlots[i]); if (e !== undefined) { skillSlots[e] = id; saveSlots(); } }
}
// 조건에 맞는 스킬을 칸에서 뺀다 (직업을 바꿔 못 쓰게 된 것)
function dropSlots(bad) {
  let hit = false;
  skillSlots.forEach((id, i) => { if (id && SKILLS[id] && bad(SKILLS[id])) { skillSlots[i] = null; hit = true; } });
  if (hit && slotsChosen) saveSlots();
}
const saveSlots = () => { if (abyssSave) return; slotsChosen = true; if (slotsReady) room?.send('slots', skillSlots); };
// 서버가 알려 준 스킬 칸으로 (ks: 고른 적 없으면 null → 처음 칸). 예전 저장이라 서버가 모르면(old) 이 브라우저에 남은 칸을 한 번 옮겨 온다
// 브라우저에 남은 칸은 옮기든 말든 지운다 (같은 컴퓨터로 들어온 다른 캐릭터가 이어받지 않게)
function takeSlots(ks, old) {
  let v = ks;
  if (old) { try { v = JSON.parse(store.get(localStorage, 'skillSlots') ?? 'null'); } catch { v = null; } }
  store.del(localStorage, 'skillSlots');
  // 옮겨 온 칸에서는 이 캐릭터가 배운 스킬만 남긴다 (같은 컴퓨터를 쓰던 다른 캐릭터의 칸일 수 있다)
  const ok = (id) => (typeof id === 'string' && SKILLS[id]?.type === 'active' && (id === 'strike' || old ? knowsSkill(id) : true) ? id : null); // 강타는 배우기 전부터 처음 칸에 들어 있던 때가 있어, 아직 안 배웠으면 뺀다 (퀘스트에서 직접 넣는다)
  const next = Array.isArray(v) ? SLOT_KEYS.map((k, i) => ok(v[i])) : SLOTS_FIRST();
  next.forEach((id, i) => { skillSlots[i] = id; });
  slotsChosen = Array.isArray(v);
  slotsReady = true;
  if (!slotsChosen) skillSlots[1] = jobActive(myJob); // 고른 적 없으면 W 는 직업 스킬
  const js = JOB_STRIKE[myJob]; // 직업 강타는 어느 칸에도 없으면 빈 칸에 (job 소식이 먼저 와서 넣어 둔 것을 덮었을 수 있다)
  let put = false;
  if (js && !skillSlots.includes(js)) { const e = skillSlots.findIndex((id) => !id); if (e >= 0) { skillSlots[e] = js; put = true; } }
  if (slotsChosen && (old || put || strikeStep(myQuestHits, mySkills) === 2 || v.some((id, i) => (id ?? null) !== next[i]))) saveSlots(); // 옮겨 온 칸 · 새로 넣은 직업 강타를 서버에 저장
  showCombatBtns();
  renderSkills();
}
const slotLabel = (i) => keyLabel(`skill${i + 1}`) ?? '·'; // 그 칸을 쓰는 지금 키 글자 (조작키 목록용. 창·알림 글은 기본 글자로 쓰면 watchKeyText 가 바꾼다)
const slotKey = (id) => SLOT_KEYS[skillSlots.indexOf(id)] ?? null; // 그 스킬을 넣은 키 (없으면 null)
// 스킬 창에서 칸 고르기: 같은 칸을 또 누르면 빼고, 다른 칸에 있던 같은 스킬은 옮긴다
function setSlot(i, id) {
  if (skillSlots[i] === id) skillSlots[i] = null;
  else {
    const was = skillSlots.indexOf(id);
    if (was >= 0) skillSlots[was] = null;
    skillSlots[i] = id;
  }
  saveSlots();
  showCombatBtns();
  renderSkills();
  renderQuests(); // 강타 퀘스트: 단축키에 넣기
}
// 키를 누름: 그 칸의 스킬을 쓴다. 누른 키를 기억해 둔다 (활·지팡이 강타는 그 키를 떼는 것을 본다)
function useSlot(i) {
  const id = skillSlots[i];
  if (!id) { toast(`${SLOT_KEYS[i]} 칸이 비어 있어요. 스킬 창(K)에서 넣을 스킬을 골라요`); return; }
  local.skillKey = `skill${i + 1}`;
  useSkill(id);
}
// 오른쪽 Z 공격 버튼은 무기를 하나라도 가져야, 스킬 칸 버튼은 무기가 있고 그 칸 스킬을 배웠어야 보인다 (처음에는 모두 없다)
const dodgeLabel = document.querySelector('#dodge-btn > span'); // 마법사 2차 전직은 구르기 대신 텔레포트
const attackBtn = document.querySelector('#actions [data-key="KeyZ"]');
const skillBtnState = []; // 칸마다 마지막으로 그린 대기 시간 표시
const skillIco = (id, s) => ICO[id] ?? ei(s.icon); // 스킬 그림: 따로 그린 것(icons.js)이 있으면 그것
function showCombatBtns() {
  const armed = ownTools.some((t) => WEAPONS.includes(t));
  attackBtn.classList.toggle('hidden', !armed);
  slotBtns.forEach((btn, i) => {
    const s = skillSlots[i] && mySkill(skillSlots[i]);
    const on = armed && !!s && knowsSkill(skillSlots[i]);
    btn.classList.toggle('hidden', !on);
    if (!on) return;
    btn.innerHTML = `${skillIco(skillSlots[i], s)}<span>${SLOT_KEYS[i]} ${s.name}</span><b></b>`;
    btn.title = `${s.name}: ${s.desc}`;
    skillBtnState[i] = ''; // 대기 시간 표시를 새로 그린다
  });
}
showCombatBtns();
const WEAPON_NAMES = Object.fromEntries(Object.keys(WEAPON_KIND).map((w) => [w, EQUIPMENT[w].label])); // 무기 이름 (나무 한손검 …)
for (const J of Object.values(JOB2)) if (J.tool) WEAPON_NAMES[J.tool] ??= J.toolName ?? J.weapon; // 2차 무기
// 지팡이 강타는 치지 않고 가만히 기를 모아 마나를 채운다: 마나가 들지 않는다 (가득해도 쓸 수 있다)
const skillCost = (s, anim) => (anim === ANIM.STRIKE_STAFF ? 0 : s.mp);
// 스킬·패시브 조건은 장비 이름이 아니라 종류로 (목검·돌검 → 한손검, 나무 대검 → 대검)
const WEAPON_KINDS = { ...WEAPON_KIND }; // 무기 종류 (shared/world.js)
for (const J of Object.values(JOB2)) if (J.tool) WEAPON_KINDS[J.tool] = J.kind; // 2차 무기 종류 (shared/world.js JOB2.kind)
const weaponList = (s) => Object.keys(s.weapons).map((w) => WEAPON_KINDS[w] ?? WEAPON_NAMES[w]).join('·');
// 지팡이·마법책으로 볼을 쏘는 동작들 (이 동작 중에 누른 스킬은 끝나자마자 쓴다)
const STAFF_SHOTS = new Set([ANIM.STAFF_CAST, ANIM.STAFF_FIRE, ANIM.STAFF_BIG, ANIM.STORM_ZAP]);
function useSkill(id) {
  const s = SKILLS[id] && mySkill(id);
  if (!me || !s || s.type !== 'active' || local.hurt > 0) return;
  if (onArena) { toast('대결장에서는 스킬을 쓸 수 없어요'); return; }
  if (!knowsSkill(id)) { toast(SKILL_QUESTS[id] ? `${eun(s.name)} 아직 배우지 않았어요. 퀘스트(J)를 살펴봐요` : `${eun(s.name)} ${JOBS[s.job].name} ${iga(`Lv ${s.lv}`)} 되면 저절로 배워요`); return; }
  let anim = s.weapons[TOOLS[local.tool]];
  if (!anim) { // 그 스킬의 무기가 장비 창 무기 칸에 있으면 저절로 바꿔 든다 (무기 바꾸기 키가 없다)
    const ok = (v, i) => slotItem(i) === v && wieldable(v) && s.weapons[TOOLS[v]];
    const t = quick.find((v, i) => ok(v, i) && TOOLS[v] !== 'club') ?? quick.find(ok); // 직업 무기를 먼저, 없으면 몽둥이
    if (t) { equipTool(t); anim = s.weapons[TOOLS[local.tool]]; }
  }
  if (!anim) { toast(`${eun(s.name)} ${eul(weaponList(s))} 들어야 쓸 수 있어요`); return; }
  if ((skillCool[id] ?? 0) > 0) { toast(`${s.name}: ${Math.ceil(skillCool[id])}초 뒤에 다시 쓸 수 있어요`); return; }
  const bow = anim === ANIM.STRIKE_BOW || anim === ANIM.VOLLEY || anim === ANIM.CHARGE || anim === ANIM.MULTI_AIM || anim === ANIM.BOOM_AIM;
  const multi = anim === ANIM.STREAM_SHOT || anim === ANIM.BUCKSHOT; // 석궁 스킬: 볼트를 s.hits 개 쓴다
  if (multi && heatOn(me)) { toast('석궁이 너무 뜨거워요. 식을 때까지 잠깐 기다려요'); return; }
  const quickCut = anim === ANIM.QUICK_LOAD && (CROSS_SHOTS.has(local.act) || local.act === ANIM.CROSS_RELOAD); // 퀵로딩: 쏘거나 장전하는 중이라도 끊고 쓴다
  if (multi && (local.actLeft > 0 && !CROSS_SHOTS.has(local.act))) return; // 장전 중에는 못 쓴다 (쏘는 중이면 끊고 쓴다)
  if (multi && local.bolts < s.hits) { toast(`${eun(s.name)} 볼트가 ${s.hits}개 있어야 쓸 수 있어요 (지금 ${local.bolts}개)`); return; }
  const starCut = (anim === ANIM.STAR_STORM || anim === ANIM.NINJA_CLONE) && STAR_THROWS.includes(local.act); // 표창 난무: 기본 공격을 던지는 중이라도 끊고 바로 쓴다
  if (local.actLeft > 0 && !starCut && !quickCut && !(multi && CROSS_SHOTS.has(local.act))) {
    // 땅에서 이어 치는 중이면 휘두른 끝(이어지는 때)부터 바로 넘어간다. 그 밖의 동작(점프·구르기·생활 등) 중에는 못 쓴다
    // 활은 조준하는 중(아직 화살을 쓰지 않음)이나 쏜 시위가 다 떨린 뒤에 바로 넘어간다
    const el = actTime(local.act) - local.actLeft;
    const bowReady = (bow || BOW_BUFFS.has(anim)) && (local.act === ANIM.BOW_AIM || (local.act === ANIM.BOW_SHOT && el >= REDRAW_AT));
    const cut = (anim === ANIM.TWIN_FLURRY || anim === ANIM.HEAL_CAST || anim === ANIM.BLESS_CAST || anim === ANIM.PROTECT_CAST || anim === ANIM.HEAL_ALL_CAST || anim === ANIM.BRAVE_SONG || anim === ANIM.SWIFT_SONG || anim === ANIM.MACE_SLAM || anim === ANIM.MACE_RUSH || anim === ANIM.KNIFE_EXECUTE || anim === ANIM.ROGUE_HASTE || anim === ANIM.ROGUE_HACK || anim === ANIM.KNIFE_INSIGHT || anim === ANIM.WISH_CAST || anim === ANIM.HEAL_SONG || anim === ANIM.MACE_HOLY || anim === ANIM.TWIN_SWIFT || anim === ANIM.TAUNT) && NEXT_SWING[local.act]; // 연속 베기: 기본 공격을 휘두르는 중이라도 끊고 바로 쓴다
    if (!bowReady && !cut && (!NEXT_SWING[local.act] || el < COMBO_AT[local.act])) {
      // 지팡이·마법책 볼을 쏘는 동작 중에 누른 스킬(명상·아이스 애로우 …)은 버리지 않고 기억해 두었다가 그 동작이 끝나자마자 쓴다
      // (지팡이 볼은 이어 치기 표에 없어 쏘는 1초 가까이 스킬 키를 그냥 무시했다: 명상을 눌러도 바로 시작하지 않았다)
      // 활을 쏜 직후(REDRAW_AT 전)에 누른 버프도 기억해 두었다가 쓴다
      if (STAFF_SHOTS.has(local.act) || (BOW_BUFFS.has(anim) && local.act === ANIM.BOW_SHOT) || (anim === ANIM.ROGUE_HASTE && local.act === ANIM.ROGUE8)) local.queued = { id, key: local.skillKey, at: performance.now() };
      return;
    }
  }
  if (bow && local.arrows <= 0) { toast(emptyQuiver()); return; }
  if (anim === ANIM.VOLLEY && local.arrows < s.hits) { toast(`${eun(s.name)} 화살이 ${s.hits}개 있어야 쓸 수 있어요 (지금 ${local.arrows}개)`); return; }
  if (anim === ANIM.DOG_CALL && !huntDogs.mine && !huntHawks.of(null)) { toast(`사냥개${knowsSkill('hawk') ? '나 사냥매' : ''}가 곁에 있어야 쓸 수 있어요. 스킬 창(K)에서 켜요`); return; }
  const shadowT = anim === ANIM.KNIFE_SHADOW ? knifeTarget(s.range, 180, true) : null; // 섀도 스텝: 둘레에서 가장 강한 몬스터
  if (anim === ANIM.KNIFE_SHADOW && !shadowT?.to) { toast(shadowT ? '그 몬스터 등 뒤로 갈 수 없어요' : `둘레 ${s.range}m 안에 몬스터가 없어요`); return; }
  const kill = anim === ANIM.KNIFE_EXECUTE ? execute.pick() : null; // 처형: 붉은 눈이 뜬 몬스터 (보스 먼저, 그다음 가까운 것)
  if (anim === ANIM.KNIFE_EXECUTE && !kill) { if (stats.mp < s.mp) useMana(s.mp); else toast('처형할 수 있는 몬스터가 없어요. 붉은 눈이 뜬 몬스터에게 써요'); return; }
  const needleT = anim === ANIM.ICE_NEEDLE ? frontTarget(me, s.range) : null; // 아이스 니들: 보는 쪽의 가장 가까운 몬스터를 표적으로
  if (anim === ANIM.ICE_NEEDLE && !needleT) { toast('겨냥할 몬스터가 없어요. 몬스터 쪽을 보고 써요'); return; }
  if (local.fishing) stopFishing();
  if (!useMana(skillCost(s, anim))) return;
  if (needleT) me.needleMon = needleT.mon;
  local.shadowN = 0;
  if (shadowT) startSlip(shadowT.mon, s.time, shadowT.to);
  // 활 강타는 화살을 놓을 때 꺼낸다 (updateMe)
  if (kill) { startSlip(kill.mon, s.time, kill.to); executeStart(kill.mon); if (kill.up) anim = ANIM.KNIFE_EXECUTE_UP; }
  if (anim === ANIM.VOLLEY) setArrows(local.arrows - s.hits); // 연사: 세 발을 한꺼번에 꺼낸다
  if (multi) setBolts(local.bolts - s.hits); // 스트림샷 · 벅샷: 쏠 볼트를 한꺼번에 (탄창과 따로: 쓴 뒤 탄창은 그대로)
  if (anim === ANIM.GALE || anim === ANIM.TWIN_GALE || anim === ANIM.ROGUE_GALE) local.galeFrom = [me.x, me.z]; // 질풍베기: 달리기 시작한 자리 (벨 때 지나온 길을 잰다)
  skillCool[id] = s.cool * (ab.skillCool?.[id] ?? 1); // 지하 던전의 스킬 강화 카드: 다시 쓰기까지 짧게
  if (abyssSave) abyssCast = { id, until: performance.now() + 2500 };
  local.act = anim;
  local.actLeft = actTime(anim);
  local.charged = false;
  local.charged2 = false;
  local.meditateGain = 0;
  local.meditateT = 0;
  local.medHold = 0;
  local.medWalk = true; // 명상: 쓸 때 누르고 있던 걷기 키로는 끊지 않는다 (걷지 않았으면 다음 장면에 곧바로 풀린다)
  local.guardAt = performance.now(); // 방패 들기: 패링이 되는 때를 잰다
  local.guardTurned = false; // 방패를 든 뒤 방향키로 직접 돌아섰는지
  local.spinStop = 0; // 대회전: 멈출 때(초), 0 이면 아직 도는 중
  input.stopRun();
}
// 강타 기 모으기 연출: at 시작하는 때(초) · tip 빛줄기가 모이는 장비 부분 · dur 줄기가 새로 나오는 동안(초)
// 몽둥이: 꼭대기에서 짧게 버티는 동안(actions.js CLUB_STYLES.strike.hold: 0.31~0.4초) 빛줄기가 모여들어, 마지막 줄기가 휘두르기 직전에 몽둥이 끝에 닿는다
// 단검: 다 웅크려 부르르 떠는 동안(actions.js DAGGER_CHARGE: 0.14~0.42초쯤) 날로 모여들고, 마지막 줄기가 뛰어오르기 직전에 닿는다
const STRIKE_CHARGE = {
  [ANIM.STRIKE_CLUB]: { at: 0.27, tip: '몽둥이끝', dur: 0.09, rate: 140 }, // equipment.js club() 의 둥근 끝
  // 목검: 높이 들어 올린 꼭대기에서 버티는 동안(actions.js SWORD_STYLES.strike.hold: 0.28~0.42초) 칼끝으로 모여든다
  [ANIM.STRIKE_SWORD]: { at: 0.25, tip: '목검', off: [-0.02, 0.42, 0], dur: 0.14, rate: 140 }, // off: 목검 안에서 칼끝 자리
  [ANIM.STRIKE_KNIGHT]: { at: KNIGHT_BASH.dur + 0.25, tip: '목검', off: [-0.02, 0.42, 0], dur: 0.14, rate: 140 }, // 기사: 밀친 뒤 같은 기 모으기
  [ANIM.TWIN_STRIKE]: { at: 0.2, tip: '목검', off: [-0.02, 0.42, 0], dur: 0.16, rate: 140 }, // 쌍검사 X자 강베기: 머리 위로 엇갈려 든 동안 (dual-actions.js 0.24~0.42초)
  [ANIM.STRIKE_DAGGER]: { at: DAGGER_CHARGE.at[0] * 0.62, tip: '단검날', dur: DAGGER_CHARGE.sec * 0.7, rate: 110 },
  // 활: 시위를 다 당긴 뒤 기를 다 모을 때까지(actions.js BOW_STRIKE: 0.3~0.95초)만 메긴 화살촉으로 모여든다. 그 뒤로는 뗄 때까지 살짝 떨기만 한다
  [ANIM.STRIKE_BOW]: { at: BOW_STRIKE.draw, socket: 'leftSocket', tip: '화살촉', dur: BOW_STRIKE.rel - BOW_STRIKE.draw - 0.13, rate: 120 },
  // 차지샷: 1단계(끝까지 당김)부터 2단계가 될 때까지 화살촉으로 모여들고, 2단계가 되면(stage2) 더 멀리서 더 굵고 많이 뗄 때까지 모여든다
  [ANIM.CHARGE]: { at: CHARGE.s1, socket: 'leftSocket', tip: '화살촉', dur: CHARGE.s2 - CHARGE.s1 - 0.13, rate: 90, life: 0.11, radius: [0.45, 0.75],
    stage2: { at: CHARGE.s2, socket: 'leftSocket', tip: '화살촉', dur: 600, rate: 150, life: 0.15, radius: [0.75, 1.1] } },
  // 멀티샷: 당기기 시작하면서부터 쏘기 직전까지 하늘빛 줄기가 화살촉으로 · 애로우붐: 당기는 동안 주황 불티가 폭약으로
  [ANIM.MULTI_AIM]: { at: 0.3, socket: 'leftSocket', tip: '화살촉', dur: SKILLS.multiShot.gather - 0.42, rate: 120, life: 0.12, radius: [0.55, 0.95], colors: [0xffffff, 0xbfeaff, 0x7dd6ff] },
  [ANIM.BOOM_AIM]: { at: 0.85, socket: 'leftSocket', tip: '화살촉', dur: SKILLS.arrowBoom.gather - 0.97, rate: 90, life: 0.1, radius: [0.35, 0.6], colors: [0xfff1b0, 0xffb347, 0xff7a2a] },
  // 지팡이: 자세를 다 잡은 뒤로 모으는 내내 둘레에서 파란 빛줄기가 천천히 지팡이 끝으로 모여든다 (마나 기운)
  // 스트림샷: 어깨에 다 올린 뒤 쏘기 전까지 석궁에 얹힌 볼트 촉으로 하늘빛 빛줄기가 빠르게 모여든다
  [ANIM.STREAM_SHOT]: { at: STREAM_AT.raise - 0.05, tip: '화살촉', dur: STREAM_AT.fire - STREAM_AT.raise - 0.08, rate: 130, life: 0.12, radius: [0.5, 0.85], colors: [0xfff3a0, 0xbfeaff, 0x7dd6ff] },
  [ANIM.BUCKSHOT]: { at: 0.1, tip: '화살촉', dur: BUCK_AT.fire - 0.24, rate: 130, life: 0.12, radius: [0.5, 0.85], colors: [0xfff3a0, 0xffc861, 0xff9a3d] }, // 벅샷: 볼트를 얹고 어깨에 대는 동안
  // 플레임볼: 구체가 부푸는 동안 둘레에서 불빛 줄기가 나무 스태프 끝으로 모여든다
  [ANIM.FIRE_NOVA]: { at: 0.12, tip: '끝마개', dur: NOVA_T.charge - 0.15, rate: 120, life: 0.2, radius: [0.9, 1.7], colors: [0xfff1b0, 0xffa040, 0xff5a1f] }, // 불꽃 폭발
  [ANIM.FLARE]: { at: FLARE_T.set - 0.04, tip: '끝마개', dur: FLARE_T.gather - FLARE_T.set - 0.08, rate: 110, life: 0.15, radius: [0.5, 0.95], colors: [0xfff1b0, 0xffa040, 0xff5a1f] }, // 플레어: 머리 위 스태프 끝으로
  [ANIM.FLAMEBALL]: { at: FLAMEBALL_T.raise + 0.05, tip: '끝마개', dur: FLAMEBALL_T.charge - FLAMEBALL_T.raise, rate: 110, life: 0.16, radius: [0.7, 1.2], colors: [0xfff1b0, 0xffa040, 0xff5a1f] },
  // 아이스 애로우: 손에 눈꽃이 모이는 동안 둘레에서 하늘빛 줄기가 오른손으로 모여든다 (책에는 끝마개가 없어 손 자리로)
  [ANIM.DISCHARGE]: { at: 0.06, fwd: 0.06, dur: DISCHARGE_T.charge - 0.12, rate: 150, life: 0.16, radius: [0.8, 1.5], colors: [0xfffbd0, 0xffe14a, 0xffb800] }, // 방전: 둘레의 노란 빛가루가 움츠린 가슴 앞으로 모인다
  [ANIM.CHAIN_LIGHTNING]: { at: 0.12, fwd: 0.1, dur: CHAIN_T.charge - 0.12, rate: 120, life: 0.14, radius: [0.55, 0.95], colors: [0xfffbd0, 0xffe14a, 0xffb800] }, // 체인 라이트닝: 손 앞으로 노란 빛가루가 모인다
  [ANIM.ICE_ARROW]: { at: ICE_ARROW_T.raise + 0.05, fwd: 0.07, // 손 소켓에서 몸 앞쪽으로 (손바닥 앞 · 나무 마법책 눈꽃 모으기와 같은 자리)
    dur: ICE_ARROW_T.charge - ICE_ARROW_T.raise, rate: 60, life: 0.16, radius: [0.7, 1.2], colors: [0xffffff, 0xbfeaff, 0x5fb8ff] },
  [ANIM.HEAL_CAST]: HealerFx.GATHER.heal, [ANIM.BLESS_CAST]: HealerFx.GATHER.bless, [ANIM.PROTECT_CAST]: HealerFx.GATHER.protect, [ANIM.HEAL_ALL_CAST]: HealerFx.GATHER.heal, [ANIM.WISH_CAST]: HealerFx.GATHER.wish, [ANIM.MACE_HOLY]: HealerFx.GATHER.holy, // 힐·축복: 초록·금빛 줄기가 십자가 구슬로 모인다
  [ANIM.STRIKE_STAFF]: { at: 0.4, tip: '끝마개', dur: 600, rate: 26, life: 0.45, radius: [0.8, 1.4], colors: [0x7dd6ff, 0xbfeaff, 0x4fb4ff] },
};
ATTACKS.add(ANIM.STAR_STORM); // 표창 난무: 던지는 동안 제자리에서 방향만 튼다
ATTACKS.add(ANIM.ROGUE_HACK); // 난도질: 베는 동안 제자리에서 방향만 튼다
ATTACKS.add(ANIM.NINJA_CLONE).add(ANIM.KNIFE_INSIGHT); // 분신 · 급소 간파: 쓰는 동안 제자리에
ATTACKS.add(ANIM.WISH_CAST).add(ANIM.HEAL_SONG).add(ANIM.MACE_HOLY); // Lv 40 힐러: 축원 · 치유의 노래 · 성령 축복
ATTACKS.add(ANIM.ICE_STORM).add(ANIM.ICE_STORM_END); // 아이스스톰: 도는 동안은 아래 움직임 처리로만 천천히 걷는다
addGreatTables({ ATTACKS, STRIKE_STEP, STRIKE_CHARGE, NEXT_SWING, COMBO_AT, STEP_SWINGS, HIT_DELAY }); // 대검 동작: 못 움직임 · 강베기 내딛기 · 기 모으기 빛줄기 · 기본 공격 3타 이어 치기
// 어쌔신 나무 나이프 (assassin-actions.js): 찌르기 1타 → 2타 → 3타에서 끝 (누르고 있으면 다시 1타). 3타는 앞발을 내딛으며 조금 나아간다
// 타격 때 = 동작 길이 × hitAt · 넘어가는 때 = 찔러 뻗은 끝 자세 (길이 × 끝 키)
for (const a of [ANIM.KNIFE1, ANIM.KNIFE2, ANIM.KNIFE3, ANIM.KNIFE_SLIP, ANIM.KNIFE_SHADOW, ANIM.KNIFE_EXECUTE, ANIM.KNIFE_EXECUTE_UP]) ATTACKS.add(a); // 미끄러지는 동안도 방향키로 걷지 않는다
STEP_SWINGS.add(ANIM.KNIFE3);
Object.assign(NEXT_SWING, { [ANIM.KNIFE1]: ANIM.KNIFE2, [ANIM.KNIFE2]: ANIM.KNIFE3 });
Object.assign(COMBO_AT, { [ANIM.KNIFE1]: 0.4 * 0.52, [ANIM.KNIFE2]: 0.38 * 0.54 });
Object.assign(HIT_DELAY, { [ANIM.KNIFE1]: 400 * 0.38, [ANIM.KNIFE2]: 380 * 0.4, [ANIM.KNIFE3]: 620 * 0.45 });
// 사제 십장 (staff-actions.js): 1타 → 2타 → 3타에서 끝 (누르고 있으면 다시 1타). 3타는 조금 나아가며 STAFF_FINISH 배
STEP_SWINGS.add(ANIM.STAFF_SWING3);
[ANIM.STAFF_SWING1, ANIM.STAFF_SWING2, ANIM.STAFF_SWING3].forEach((a, i, all) => {
  ATTACKS.add(a);
  HIT_DELAY[a] = STAFF[i].hit * 1000;
  if (all[i + 1]) { NEXT_SWING[a] = all[i + 1]; COMBO_AT[a] = STAFF[i].next; }
});
// 성전사 메이스 (mace-actions.js): 1타 → 2타 → 3타 → 1타로 쉬지 않고 돈다. 칠 때마다 한 걸음씩 밀고 나간다
[ANIM.MACE1, ANIM.MACE2, ANIM.MACE3].forEach((a, i, all) => {
  ATTACKS.add(a);
  STEP_SWINGS.add(a);
  HIT_DELAY[a] = MACE[i].hit * 1000;
  NEXT_SWING[a] = all[(i + 1) % 3];
  COMBO_AT[a] = MACE[i].next;
});
// 음유시인 하프 (harp-actions.js): 첫 타 뒤로 누르고 있는 동안 2 ↔ 3. 피해는 음파가 닿을 때 (arrowHit)
for (const [a, next] of [[ANIM.HARP_STRUM1, ANIM.HARP_STRUM2], [ANIM.HARP_STRUM2, ANIM.HARP_STRUM3], [ANIM.HARP_STRUM3, ANIM.HARP_STRUM2]]) {
  ATTACKS.add(a);
  NEXT_SWING[a] = next;
  COMBO_AT[a] = STRUM.next;
}
// 힐러 나무 십자가 (healer-actions.js): 첫 타 뒤로 누르고 있는 동안 2 ↔ 3 을 번갈아 쉬지 않고 내려찍는다 (떼면 찍던 타에서 끝)
for (const [a, T, next] of [[ANIM.HEAL_POUND1, POUND.FIRST, ANIM.HEAL_POUND2], [ANIM.HEAL_POUND2, POUND.LOOP, ANIM.HEAL_POUND3], [ANIM.HEAL_POUND3, POUND.LOOP, ANIM.HEAL_POUND2]]) {
  ATTACKS.add(a);
  NEXT_SWING[a] = next;
  COMBO_AT[a] = T.next;
  HIT_DELAY[a] = T.hit * 1000;
}
// 기 모으기 연출: 둘레 여기저기에서 노란 빛줄기들이 무기 끝으로 쭉 빨려 들어간다 (무기가 떨려도 따라간다)
// C: 기 모으기 표 한 칸 (차지샷 2단계는 STRIKE_CHARGE[anim].stage2)
function chargeFx(char, anim, C = STRIKE_CHARGE[anim]) {
  if (anim === ANIM.FIRE_NOVA) arrows.addBurst(makeNovaCharge(new THREE.Vector3(char.x, char.groundY - curveDrop(char.x, char.z), char.z), SKILLS.fireNova.radius * (char.wide ?? 1), NOVA_T.fire - C.at, () => char.anim === anim)); // 발밑으로 빨려 드는 불빛 고리
  if (anim === ANIM.DISCHARGE) { const S = SKILLS.discharge, on = () => char.anim === anim; arrows.addBurst(makeDischargeRings({ x: char.x, y: char.groundY, z: char.z }, S.radius, S.hits, S.gap, () => on() && !!char.dischargeFx, on)); } // 물결 고리: 터지는 순간부터 퍼진다
  const socket = char.villager.rig[C.socket ?? 'rightSocket'];
  const tip = socket.getObjectByName(C.tip) ?? socket;
  const fwd = C.fwd && new THREE.Vector3();
  const at = (out) => {
    if (C.off) return tip.localToWorld(out.set(...C.off));
    tip.getWorldPosition(out);
    if (fwd) out.addScaledVector(fwd.set(0, 0, 1).applyQuaternion(char.root.quaternion), C.fwd * char.root.scale.x); // 손 방향과 상관없이 몸 앞쪽으로 (소켓 축은 손목 쪽을 가리켜 off 로는 손목에 모였다)
    return out;
  };
  FX.gather(at, { dur: C.dur / swingRate(char, anim), rate: C.rate, life: C.life ?? 0.13, radius: C.radius ?? [0.9, 1.5], colors: C.colors, alive: () => char.anim === anim });
}
// 매 장면: 대기 시간을 줄이고, 스킬 칸 버튼마다 남은 시간과 지금 쓸 수 있는지를 보여 준다
function updateSkills(dt) {
  for (const k in skillCool) skillCool[k] = Math.max(0, skillCool[k] - dt);
  for (const [i, btn] of slotBtns.entries()) {
    const id = skillSlots[i];
    const s = id && mySkill(id);
    if (!s || btn.classList.contains('hidden')) continue;
    const left = skillCool[id] ?? 0;
    const anim = s.weapons[TOOLS[local.tool]];
    const ready = !!anim && left <= 0 && stats.mp >= skillCost(s, anim) && (!isBow(local.tool) || local.arrows >= (anim === ANIM.VOLLEY ? s.hits : 1)) && (local.tool !== CROSS || local.bolts >= (s.hits ?? 1)) && (id !== 'execute' || !!execute.target) && !(heatOn(me) && (anim === ANIM.STREAM_SHOT || anim === ANIM.BUCKSHOT)); // 처형: 대상이 있을 때만
    const state = `${Math.ceil(left * 20)}|${ready}`;
    if (state === skillBtnState[i]) continue;
    skillBtnState[i] = state;
    btn.style.setProperty('--cd', `${s.cool ? (left / s.cool) * 360 : 0}deg`); // 대기 시간이 없는 스킬도 (0 으로 나누지 않게)
    btn.classList.toggle('dim', !ready);
    btn.classList.toggle('kill', ready && id === 'execute');
    btn.querySelector('b').textContent = left > 0 ? Math.ceil(left) : '';
  }
}
// 스킬 창 (K): 액티브·패시브로 나눠 보여 준다
const skillPanel = $id('skill-panel');
let skillTab = 'adv';
let slotPick = ''; // 단축키를 고르는 중인 스킬 (여덟 키는 그 스킬에만 펼친다)
let skillDetail = false; // 세부정보 탭: 켜면 설명 전체와 수치(마나·대기·피해)까지, 끄면 설명 첫 문장만
function toggleSkillPanel() {
  skillPanel.classList.toggle('hidden');
  slotPick = '';
  skillTab = strikeNow() === 2 ? 'adv' : myJ2 ? 'j2' : myJob ? 'j1' : 'adv'; // 열 때는 지금 단계 탭부터 (강타를 단축키에 넣을 차례면 강타가 있는 모험가 탭)
  infoPanel.classList.add('hidden');
  questPanel.classList.add('hidden');
  equipPanel.classList.add('hidden');
  renderSkills();
}
// 힐러 액티브 설명 칸: 지금 내 십자가(2차는 그 무기) 공격력으로 얼마나 낫고 오르는지
const skillEl = (s) => s.el ?? (lightOn() && s.weapons?.[JOB2.exorcist.tool] ? 'light' : 'neutral'); // 스킬 카드에 적는 속성: 빛의 기운을 켠 성전사의 메이스 스킬은 빛
function healerMeta(s) {
  const power = { sk: mySkills, up: myUp, en: myEn, tool: JOB2[s.j2]?.tool ?? CROSS_TOOL };
  const lv = Math.max(s.lv, levelOf(myXp).lv);
  const amp = ampOf(knowsSkill('songMastery')); // 연주 숙련 (음유시인 Lv 40): 내가 거는 버프가 커진다
  const head = `<span>마나 ${s.mp}</span><span>다시 쓰기까지 ${s.cool}초</span>`, now = crossAtk(lv, { ...power, extra: myBless?.atk ?? 0, stat: s === SKILLS.wish ? 0 : myWish?.stat ?? 0 }); // 서버(server/healer.js atkNow)와 같게: 받고 있는 축복·축원만큼 는다. 축원은 받고 있는 축원을 빼고
  if (s.song) return `${head}<span>${s.dur}초 동안 ${songText(now * amp, s.song)}</span><span>${weaponList(s)}</span>`;
  if (s === SKILLS.wish) return `${head}<span>${s.dur}초 동안 ${wishText(wishAmount(now))}</span><span>${weaponList(s)}</span>`;
  if (s === SKILLS.healSong) return `${head}<span>${s.dur}초 동안 ${s.tick}초마다 체력 +${regenAmount(now * amp)} (모두 ${regenAmount(now * amp) * Math.round(s.dur / s.tick)})</span><span>${weaponList(s)}</span>`;
  if (s === SKILLS.holyBless) return `${head}<span>${s.dur}초 동안 메이스 ${s.big}배 · 닿는 범위 ${s.reach}배 · 모든 스탯 +${holyAmount(now)}</span><span>${weaponList(s)}</span>`;
  const b = s.buff && blessAmount(crossAtk(lv, { ...power, stat: myWish?.stat ?? 0 }) * amp); // 받고 있는 축복만 빼고 (축원은 넣고)
  if (s.barrier) {
    const atk = now, w = wardAmount(atk);
    return `<span>마나 ${s.mp}</span><span>다시 쓰기까지 ${s.cool}초</span><span>${s.dur}초 동안 보호막 ${barrierAmount(atk)} · 체력 +${w.hp} · 방어력 +${w.def}</span><span>${weaponList(s)}</span>`;
  }
  return `<span>마나 ${s.mp}</span><span>다시 쓰기까지 ${s.cool}초</span><span>${b ? `${s.dur}초 동안 체력 +${b.hp} · 공격력 +${b.atk} · 방어력 +${b.def}` : `회복량 ${healAmount(now, s.j2 ? 'healAll' : 'heal')} (${weaponList(s)} 공격력 × ${s.heal})`}</span><span>${weaponList(s)}</span>`;
}
function renderSkills() {
  if (skillPanel.classList.contains('hidden')) return;
  const card = (id) => {
    const s = mySkill(id);
    const on = knowsSkill(id);
    const q = SKILL_QUESTS[id];
    const l40 = q?.lv40 ?? (LV40_QUESTS[id] ? id : null); // Lv 40 스킬: 그 퀘스트 id (패시브는 같은 퀘스트의 2단계에서 배운다)
    const lv = levelOf(myXp).lv;
    const kills = s.type === 'passive' ? (id === myPassive() ? myPassiveKills : 0) : myQuestHits;
    const before = s.type === 'passive' && myJob === s.job && id !== myPassive() && SKILLS[myPassive()]; // 앞 패시브를 아직 못 배움
    // 아직 못 배운 스킬: 퀘스트 진행을 보여 준다 (모험가 스킬은 전직하면 사라진다, 직업 패시브는 전직한 뒤에 열린다)
    const step = id === 'strike' && on ? strikeNow() : 0; // 강타 퀘스트: 단축키에 넣기 · 써 보기
    const quest = on ? (step ? `<div class="skill-meta"><span>퀘스트: ${step === 2 ? (slotPick === id ? '넣을 키를 골라요' : "'단축키 정하기'를 눌러요") : `${slotKey(id)} 키로 한 번 써 봐요`}</span></div>` : '') : s.j2 && (!q || s.j2 !== myJ2) ? `<div class="skill-meta"><span>${q ? `${ro(JOB2[s.j2].name)} 2차 전직한 뒤 Lv ${s.lv}에 스킬 퀘스트가 열려요` : `Lv ${s.lv}에 ${ro(JOB2[s.j2].name)} 2차 전직하면 저절로 배워요`}</span></div>`
      : !q ? `<div class="skill-meta"><span>${myJob === s.job ? JOBS[s.job].name : `${ro(JOBS[s.job].name)} 전직한 뒤`} ${iga(`Lv ${s.lv}`)} 되면 저절로 배워요</span></div>`
      : s.job && myJob !== s.job ? `<div class="skill-meta"><span>${JOBS[s.job].name} 전직 뒤 Lv ${s.lv}에 스킬 퀘스트가 열려요</span></div>`
          : lv < s.lv ? `<div class="skill-meta"><span>Lv ${s.lv}에 스킬 퀘스트가 열려요</span></div>`
          : l40 ? `<div class="skill-meta"><span>${!mySkills.includes(job2Active(myJ2)) ? `먼저 ${eul(SKILLS[job2Active(myJ2)].name)} 배우면 스킬 퀘스트가 열려요` : !myTq.includes(l40) ? `훈련소에서 ${SKILLS[l40].name} 스킬 퀘스트를 받아요` : `퀘스트 ${myJs || 1} / ${LV40_QUESTS[l40].steps.length}단계: ${countStep()?.what} · ${s.type === 'passive' ? '2단계를 마치면' : '5단계에서'} 배워요`}</span></div>`
            : before ? `<div class="skill-meta"><span>먼저 ${eul(before.name)} 배우면 스킬 퀘스트가 열려요</span></div>`
            : !myTq.includes(id) ? '<div class="skill-meta"><span>훈련소에서 스킬 퀘스트를 받아요</span></div>'
            : s.type === 'passive' ? `<div class="skill-meta"><span>퀘스트: ${passiveTask(q, kills)}</span></div>`
              : q.active ? `<div class="skill-meta"><span>퀘스트 ${activeStep(myActiveKills)} / ${ACTIVE_QUEST.steps.length}단계: ${activeTask()}</span></div>`
              : q.steps ? `<div class="skill-meta"><span>퀘스트 ${myJs || 1} / ${q.steps.length}단계: ${countStep()?.what} (${Math.min(myJn, countStep()?.n).toLocaleString()} / ${countStep()?.n.toLocaleString()})</span></div>`
              : `<div class="skill-meta"><span>퀘스트: ${ro(q.needName)} 몬스터 때리기 ${Math.min(kills, q.n)} / ${q.n}</span>${q.need ? `<span>${ownTools.includes(q.need) ? '✔' : ei('✖')} ${q.needName} 가지기</span>` : ''}</div>`;
    const meta = s.type === 'active'
      // 피해가 없는 스킬(은신처럼 몸에 거는 것)은 지속 시간을 보이고 피해·속성은 뺀다
      ? s.heal || s.buff || s.barrier || s.song || s.stat || s.regen ? healerMeta(s) : s.power == null && (s.dur || !s.meditate) ? `<span>마나 ${s.mp}</span><span>다시 쓰기까지 ${s.cool}초</span>${s.dur ? `<span>${s.dur}초 동안</span>` : ''}<span>${weaponList(s)}</span>`
      : `<span>마나 ${s.mp}${s.mpHit ? ` + ${s.stack ? '맞힐' : '벨'} 때마다 ${s.mpHit}` : ''}</span><span>다시 쓰기까지 ${s.cool}초</span><span>${s.meditate ? `마나 차는 빠르기 ${s.meditate}배 → 오래 모으면 ${s.meditateMax}배` : `피해 ${s.power}배${s.hits ? ` × ${s.hits}번` : ''}${s.splash ? ` · 둘레 ${s.splash}배` : ''}${s.fast ? ` · 도는 빠르기 ${s.fast}배까지` : ''}`}</span><span>${weaponList(s)}</span>${s.meditate ? '' : `<span>${ELEMENTS[skillEl(s)].icon} ${ELEMENTS[skillEl(s)].name}</span>`}`
      : `<span>${s.effect}</span>`;
    // 배운 액티브 스킬: 넣을 키(Q·W·E·R·A·S·D·F)를 고르는 단추 (누른 칸에 넣고, 또 누르면 뺀다)
    const k = s.type === 'active' ? slotKey(id) : null;
    const slots = on && s.type === 'active'
      ? slotPick !== id ? `<div class="skill-slots"><button type="button" data-slot-open="${id}" class="${k ? 'on' : ''}" title="눌러서 단축키 바꾸기">${k ? `단축키 ${k}` : '단축키 정하기'}</button></div>`
      : `<div class="skill-slots keys"><span>단축키</span>${SLOT_KEYS.map((key, i) => `<button type="button" data-slot="${i}" data-skill="${id}" class="${skillSlots[i] === id ? 'on' : ''}" title="${skillSlots[i] && skillSlots[i] !== id ? `지금은 ${mySkill(skillSlots[i]).name}` : ''}">${key}</button>`).join('')}</div>` : '';
    return `<div class="skill-card${on ? '' : ' locked'}">
      <div class="skill-ico">${skillIco(id, s)}${k ? `<kbd>${k}</kbd>` : ''}</div>
      <div class="skill-body"><div class="skill-name">${s.name}${skillDetail ? ` <small>${s.j2 ? JOB2[s.j2].name : JOBS[s.job].name} · Lv ${s.lv}${on ? ' · 배움' : ''}</small>` : ''}</div>
        <div class="skill-desc">${skillDetail ? brHtml(s.desc, 30) : s.desc.split('. ')[0]}</div>${skillDetail && meta ? `<div class="skill-meta">${meta}</div>` : ''}${slots}${quest}${id === 'hawk' && on ? hawkCard() : ''}${id === 'lightAura' && on ? `<div class="skill-slots"><button type="button" data-aura class="${auraOn(myDg) ? 'on' : ''}">${auraOn(myDg) ? '켜짐 · 끄기' : '꺼짐 · 켜기'}</button></div>` : ''}</div></div>`;
  };
  // 탭: 모험가(직업 없는 스킬) · 1차 직업 · 2차 직업
  // 1차·2차 직업 탭은 그 차수 전직을 마쳐야 보인다 (전직 전에 그 탭을 보고 있었으면 모험가 탭으로)
  const tabs = { adv: '모험가', ...(myJob && { j1: JOBS[myJob].name }), ...(myJ2 && { j2: JOB2[myJ2].name }) };
  if (!tabs[skillTab]) skillTab = 'adv';
  const tabOf = (k) => SKILLS[k].j2 ? 'j2' : SKILLS[k].job ? 'j1' : 'adv';
  skillPanel.innerHTML = `${TIP_BTN}<h3>스킬 <small>(K)</small></h3><div class="shop-tabs">${Object.entries(tabs).map(([t, name]) => `<button type="button" data-skill-tab="${t}" class="${skillTab === t ? 'on' : ''}">${name}</button>`).join('')}<button type="button" data-skill-detail class="${skillDetail ? 'on' : ''}">세부정보</button></div><p class="inv-help tip">액티브 스킬은 Q·W·E·R·A·S·D·F 키에 넣어 써요.<br>패시브는 배우면 늘 켜져요 (사냥개·사냥매·치유의 오라·신나는 가락·빛의 기운은 켜고 꺼요).</p>${Object.entries(SKILL_TYPES).map(([type, label]) => {
    // 직업 스킬(패시브·회전베기)은 전직해야 내 직업 것만 보여 준다 (강타는 늘)
    const list = Object.keys(SKILLS).filter((k) => tabOf(k) === skillTab && SKILLS[k].type === type && !SKILLS[k].later && (SKILLS[k].job === '' || SKILLS[k].job === myJob)
      && (!SKILLS[k].j2 || (myJ2 ? SKILLS[k].j2 === myJ2 : job2Options(myJob).includes(SKILLS[k].j2)))); // 2차 액티브: 내 2차 직업 것만 (아직이면 고를 수 있는 갈래 것)
    const cards = [...list.map(card), ...(type === 'passive' && skillTab === 'j2' ? job2TraitCards() : [])];
    return `<h4>${label} 스킬</h4>${cards.length ? cards.join('') : '<p class="inv-help">아직 없어요</p>'}`;
  }).join('')}`;
}

// 2차 전직 특성 = 패시브 스킬: 2차 전직을 마치면 배운다 (효과는 그 2차 무기를 들고 있을 때만). 아직이면 고를 수 있는 갈래 것을 잠긴 채 보여 준다
function job2TraitCards() {
  return (myJ2 ? [myJ2] : job2Options(myJob)).map((k) => {
    const J = JOB2[k];
    return `<div class="skill-card${myJ2 ? '' : ' locked'}">
      <div class="skill-ico">${J.icon}</div>
      <div class="skill-body"><div class="skill-name">${J.trait}${skillDetail ? ` <small>${J.name} · Lv ${JOB2_LEVEL}${myJ2 ? ' · 배움' : ''}</small>` : ''}</div>
        <div class="skill-desc">${skillDetail ? J.traitDesc.split(' · ').join('<br>') : J.traitDesc.split(' · ')[0]}</div>${skillDetail ? `<div class="skill-meta"><span>${J.anyWeapon ? '무기 상관없이 늘' : `${eul(WEAPON_KINDS[J.tool])} 들고 있을 때`}</span>${k === 'bard' ? `<span>${songText(crossAtk(Math.max(JOB2_LEVEL, levelOf(myXp).lv), { sk: mySkills, up: myUp, en: myEn, tool: J.tool, extra: myBless?.atk ?? 0, stat: myWish?.stat ?? 0 }) * ampOf(knowsSkill('songMastery')), J.aura)}</span>` : ''}</div>` : ''}${myJ2 ? '' : `<div class="skill-meta"><span>Lv ${JOB2_LEVEL}에 ${ro(J.name)} 2차 전직하면 저절로 배워요</span></div>`}${k === 'hunt' && myJ2 === 'hunt' ? dogCard() : ''}${J.aura && myJ2 === k ? `<div class="skill-slots"><button type="button" data-aura class="${auraOn(myDg) ? 'on' : ''}">${auraOn(myDg) ? '켜짐 · 끄기' : '꺼짐 · 켜기'}</button></div>` : ''}</div></div>`;
  });
}
// 사냥개 패시브: 켜고 끄기 · 털색·이름 바꾸기 · 사냥개 능력치 (사냥활을 든 내 능력치를 그대로 따름)
function dogCard() {
  const on = dogOn(myDg), coat = dogCoat(myDg);
  const pct = (v) => `${Math.round(v * 1000) / 10}%`;
  const D = JOB2.hunt.dog;
  const who = coat >= 0 ? `${COATS[coat].name} · ${myDog || DOG_NAME.none}` : '아직 안 골랐어요';
  return `<div class="skill-meta"><span>${who}</span></div>
    <div class="skill-meta"><span>물기 ${Math.round(atkOf(true, 'huntBow') * D.bite)} (내 공격력 × ${D.bite}) · ${D.every}초마다 · 치명타 ${pct(ab.crit)} · 치명타 피해 ${ab.critMult.toFixed(2)}배 · 명중치 ${Math.round(ab.acc)} · 이동 속도 ${pct(ab.move * (JOB2_TOOL.huntBow?.move ?? 1))}</span></div>
    <div class="skill-slots"><button type="button" data-dog="toggle" class="${on ? 'on' : ''}">${on ? '켜짐 · 끄기' : '꺼짐 · 켜기'}</button>${coat >= 0 ? '<button type="button" data-dog="edit">털색·이름 바꾸기</button>' : ''}</div>`;
}

// 사냥매 패시브: 사냥개와 같은 꼴 (켜고 끄기 · 깃털 색·이름 · 능력치)
function hawkCard() {
  const on = dogOn(myHk), coat = dogCoat(myHk), S = SKILLS.hawk;
  return `<div class="skill-meta"><span>${coat >= 0 ? `${FEATHERS[coat].name} · ${myHawk || HAWK_NAME.none}` : '아직 안 골랐어요'}</span></div>
    ${skillDetail ? `<div class="skill-meta"><span>채기 ${Math.round(atkOf(true, 'huntBow') * S.hit)} (내 공격력 × ${S.hit}) · ${S.every}초마다 · 나와 ${S.chase}m 안까지</span></div>` : ''}
    <div class="skill-slots"><button type="button" data-hawk="toggle" class="${on ? 'on' : ''}">${on ? '켜짐 · 끄기' : '꺼짐 · 켜기'}</button>${coat >= 0 ? '<button type="button" data-hawk="edit">깃털 색·이름 바꾸기</button>' : ''}</div>`;
}

// 스킬 창의 단축키 단추: 그 칸에 그 스킬을 넣는다 (또 누르면 뺀다)
skillPanel.addEventListener('click', (e) => {
  const t = e.target.closest('[data-skill-tab]');
  if (t) { skillTab = t.dataset.skillTab; renderSkills(); return; }
  if (e.target.closest('[data-skill-detail]')) { skillDetail = !skillDetail; renderSkills(); return; }
  const b = e.target.closest('[data-slot]');
  const so = e.target.closest('[data-slot-open]');
  if (so) { slotPick = so.dataset.slotOpen; renderSkills(); return; }
  if (b && SKILLS[b.dataset.skill]) slotPick = '', setSlot(Number(b.dataset.slot), b.dataset.skill);
  if (e.target.closest('[data-aura]')) room?.send('auraOn', !auraOn(myDg));
  const hk = e.target.closest('[data-hawk]');
  if (hk) { if (hk.dataset.hawk === 'edit') editHawk(); else setHawkOn(!dogOn(myHk)); }
  const dg = e.target.closest('[data-dog]');
  if (dg) { if (dg.dataset.dog === 'edit') editDog(); else setDogOn(!dogOn(myDg)); }
});

// ── 퀘스트 창 (J): 튜토리얼 · 강타 스킬 퀘스트 · 전직 퀘스트를 따로 보여 준다 ──
// 장비 창 (메뉴 → 장비): 왼쪽 무기 1칸 · 가운데 방어구 세 부위 · 오른쪽 생활 도구 칸. 칸을 누르면 빼서 가방으로, 넣기는 가방에서 누르거나 끌어다 놓기
const equipPanel = $id('equip-panel');
const EQUIP_SLOTS = { w: [quick, saveQuick], l: [lifeQuick, saveLife] };
function toggleEquipPanel() {
  equipPanel.classList.toggle('hidden');
  for (const p of [infoPanel, skillPanel, questPanel]) p.classList.add('hidden'); // 같은 자리에 열려서 하나만
  renderEquip();
}
function renderEquip() {
  if (equipPanel.classList.contains('hidden')) return;
  const cell = (act, icon, { cls = '', badge = '', color = '', title = '' } = {}) => `<button type="button" class="inv-cell ${cls}" data-eq="${act}" title="${title}"><i>${icon}</i>${badge ? `<small>${badge}</small>` : ''}${color ? `<b style="background:${color}"></b>` : ''}</button>`;
  const tools = (kind, arr, what) => arr.map((t, i) => (t !== null && invItems.includes(t)
    ? cell(`${kind}:${i}`, toolIcon(TOOLS[t]) + durabilityBar(t) + myElBadge(t), { cls: t === local.equip ? 'on' : '', title: `${toolLabel(TOOLS[t])}${duraText(t)} (${kind === 'w' && t !== local.equip ? '눌러서 들기' : '눌러서 가방으로'})` })
    : cell(`${kind}:${i}`, '', { cls: 'empty', title: `빈칸: 가방(I)에서 ${what} 눌러 넣어요` }))).join('');
  const by = wornBySlot(myWorn);
  const set = armorBonus(myWorn).set;
  equipPanel.innerHTML = `${TIP_BTN}<h3>장비 <small>(O)</small></h3><div class="equip-grid">
    <div><p class="inv-label">무기</p><div class="equip-col">${tools('w', quick, '무기를')}</div></div>
    <div><p class="inv-label">방어구</p><div class="equip-col inv-armor">${Object.entries(ARMOR_SLOTS).map(([slot, s]) => {
    const a = ARMOR_BY_ID[by[slot]];
    return a ? cell(`a:${a.id}`, armorSvg(a), { cls: 'on', badge: s.name, color: ARMOR_TIERS[a.tier].color, title: `${a.name}: ${armorText(a)} (눌러서 벗기)` }) : cell('', s.icon, { cls: 'empty', badge: s.name, title: `${s.name}: 가방(I)에서 방어구를 눌러 입어요` });
  }).join('')}</div></div>
    <div class="equip-life"><p class="inv-label">생활 도구 · T</p><div class="equip-col">${tools('l', lifeQuick, '생활 도구를')}</div></div>
  </div>${set ? `<p class="inv-help">${ARMOR_TIERS[set].name} 세트 효과: ${armorText(ARMOR_TIERS[set].set)}</p>` : ''}<p class="inv-help tip">무기: 누르면 들고, 또 누르면 가방으로 가요.<br>생활 도구·방어구: 누르면 가방으로 가요.<br>넣을 때는 가방(I)에서 누르거나 우클릭해요.</p>`;
}
equipPanel.addEventListener('click', (e) => {
  const [kind, id] = (e.target.closest('[data-eq]')?.dataset.eq ?? '').split(':');
  if (kind === 'a') { room?.send('wear', id); return; } // 서버가 벗기고 'aw' 로 돌아와 다시 그린다
  if (!EQUIP_SLOTS[kind]) return;
  const [arr, save] = EQUIP_SLOTS[kind];
  const t = arr[id];
  if (t === null || !invItems.includes(t)) { ui.inv.classList.remove('hidden'); renderInv(); return; } // 빈칸: 넣을 것을 고르게 가방을 연다
  if (kind === 'w' && t !== local.equip) { equipTool(t); return; } // 무기: 누르면 든다 (든 무기를 또 누르면 뺀다)
  arr[id] = null;
  if (local.equip === t) equipTool(myWeapon());
  save();
  renderQuick();
  renderInv();
});
// 가방 칸(무기·생활 도구·방어구)을 끌어다 놓으면 그 칸에 넣는다
equipPanel.addEventListener('dragover', (e) => e.preventDefault());
equipPanel.addEventListener('drop', (e) => {
  e.preventDefault();
  const k = e.dataTransfer.getData('text/plain');
  if (k.startsWith('ar:') && myArmors.includes(k.slice(3))) { room?.send('wear', k.slice(3)); return; }
  const t = k.startsWith('t:') ? Number(k.slice(2)) : NaN;
  const [kind, i] = (e.target.closest('[data-eq]')?.dataset.eq ?? '').split(':');
  if (!invItems.includes(t) || kind !== (isLifeItem(t) ? 'l' : 'w')) return;
  if (kind === 'w') { setQuickSlot(Number(i), t); return; }
  lifeQuick[i] = t; // 있던 도구는 가방으로 돌아간다
  saveLife();
  renderQuick();
  renderInv();
});
$id('equip-btn').addEventListener('click', toggleEquipPanel);

const questPanel = $id('quest-panel');
// 고양이 이야기: 지금 할 말 ('' · take · do · done) · 부탁한 고양이 번호와 이름
const taleNow = (t) => (t && talesIn && dailyOpen() && mqSaved >= 0 ? taleSay(myTales, t, { lv: levelOf(myXp).lv, ch: mainChDone(mqStep), bag }) : '');
const taleCat = (t) => CATS.findIndex((c) => c.coat === t.cat);
const catName = (t) => CATS[taleCat(t)].name;
// 지금 할 수 있는 서브 퀘스트: [이름, 할 일, 받을 경험치] (퀘스트 창 서브 퀘스트 탭 맨 위. 뒤쪽 장일수록 다음 장 레벨까지 서브로 채운다)
function subQuests() {
  const lv = levelOf(myXp).lv, out = [];
  const daily = (myDaily?.q ?? []).filter((d) => !d.ok);
  if (dailyOpen() && daily.length) out.push(['일일 퀘스트', `${daily.length}개 남음`, daily.reduce((a, d) => a + pacedNow(d.xp), 0)]);
  if (dailyOpen()) {
    const q = mercs.quest(), left = MERC_DAY - mercs.today(), i = MERCS.reduce((b, m, k) => (m.at && !mercWhy({ ok: [], q: null }, k, lv, ownTools, mercs.now()) && (b < 0 || m.q.mul >= MERCS[b].q.mul) ? k : b), -1);
    if (q) out.push(['용병단 의뢰', q.h >= q.n ? '다 했어요, 용병에게 알려요' : mercText(q), pacedNow(q.xp)]);
    else if (left > 0 && i >= 0) out.push(['용병단 의뢰', `오늘 ${left}건 더 할 수 있어요`, pacedNow(mercQuest(i, lv, ownTools, mercs.now()).xp)]);
  }
  for (const id of trainQuests({ lv, job: myJob, j2: myJ2, sk: mySkills, qk: myQuestHits, qd: myQd })) {
    if (id === 'job') continue; // 전직은 메인 퀘스트가 따로 알려 준다
    const st = id === 'job2' ? JOB2[myJq]?.steps[(myJs || 1) - 1] : null;
    const xp = id === 'job2' ? (JOB2[myJq] ? st?.xp ?? 0 : 1500) : skillQuestXp(id);
    out.push([id === 'job2' ? '2차 전직 퀘스트' : `${SKILLS[id].name} 스킬 퀘스트`, myTq.includes(id) ? (st ? st.what : '아래 카드를 봐요') : '훈련소에서 받아요', xp]);
  }
  const tales = TALES.filter(taleNow);
  if (tales.length) out.push(['고양이의 부탁', `${tales.length > 2 ? `${tales.slice(0, 2).map(catName).join('·')} 등 ${tales.length}마리` : tales.map(catName).join('·')} · 아래 카드를 봐요`, tales.reduce((a, t) => a + taleXp(t), 0)]);
  const home = homeList.get(myLot)?.home;
  if (home && homeQuestOpen(home)) {
    const i = HOME_QUESTS.findIndex((q, k) => !(myHq & (1 << k)) && !q.done(home) && buildLevel(villageBuild, 'workshop') >= q.lv);
    if (i >= 0) out.push(['집 꾸미기 퀘스트', HOME_QUESTS[i].title, homeQuestXp(i, lv)]);
  }
  return out;
}
const subListHtml = () => { const L = subQuests(); return L.length ? `<p class="inv-help"><b>지금 할 수 있는 서브 퀘스트</b></p><ul class="quest-steps">${L.map(([t, what, xp]) => `<li><div class="q-head"><span>${t}</span>${xp ? `<span class="q-num q-xp">경험치 +${xp.toLocaleString()}</span>` : ''}</div><small>${what}</small></li>`).join('')}</ul>` : ''; };
// 일일 퀘스트 안내 한 줄: 메인 퀘스트를 끝낸 만큼 붙는 보상 덤 · 다음에 열릴 퀘스트 (shared/daily.js)
function dailyTipHtml() {
  const ch = Math.max(0, ...(myDaily?.q ?? []).map((d) => d.p ?? 0));
  const next = dailyNext(ch);
  return (ch ? `메인 퀘스트 ${ch}장 완료: 경험치·돈 +${Math.round(dailyBonus(ch) * 100)}%` : '메인 퀘스트 장을 끝낼 때마다 보상이 커져요.')
    + (next ? `<br>메인 퀘스트 ${next.ch}장을 끝내면 ${DAILY[next.k].title} 퀘스트가 열려요.` : '');
}
const pacedNow = (xp) => pacedXp(xp, { mq: Math.max(0, mqSaved), xp: myXp }); // 레벨이 메인 퀘스트보다 앞서면 줄어든 만큼 (서버와 같은 셈)
const dailyRewardHtml = (d) => `<small class="q-reward"><span>경험치 +${pacedNow(d.xp).toLocaleString()}</span><span>${fmtC(d.c)}</span><span>${itemName(d.it)} ${d.m}개</span></small>`;
// 오늘의 일일 퀘스트 팝업: 그날 처음 들어왔을 때 한 번 (서버가 dq.s 로 기억한다)
const dailyPop = $id('daily-pop');
function showDailyPop() {
  dailyPop.innerHTML = '<h3>오늘의 일일 퀘스트</h3><div class="quest-card"><ul class="quest-steps">'
    + myDaily.q.map((d) => `<li><div class="q-head"><span><b>${DAILY[d.k].title}</b></span><b class="q-num">${Math.min(d.h, d.n)} / ${d.n}</b></div><small>${DAILY[d.k].text(d)}</small>${dailyRewardHtml(d)}</li>`).join('')
    + `</ul></div><p class="inv-help">${dailyTipHtml()}<br>다 하면 오른쪽 일일 단추에서 보상을 받아요.</p>`
    + '<div class="pop-btns"><button type="button" class="sub" data-pop-quest>진행 상황 보기</button><button type="button" data-pop-ok>확인</button></div>';
  dailyPop.classList.remove('hidden');
  dailyPop.querySelector('[data-pop-ok]').onclick = () => dailyPop.classList.add('hidden');
  dailyPop.querySelector('[data-pop-quest]').onclick = () => { dailyPop.classList.add('hidden'); if (dailyPanel.classList.contains('hidden')) toggleDailyPanel(); };
}
// 일일 퀘스트 창: 퀘스트 창(J)과 따로, 오른쪽 일일 단추로 연다 (2026-12-14). 단추의 숫자 = 아직 보상을 안 받은 퀘스트 수 (다 받으면 숫자가 없다)
const dailyPanel = $id('daily-panel');
// 일일 퀘스트는 튜토리얼을 마친 캐릭터에게만: 그 전에는 메뉴 단추·창·팝업을 모두 숨긴다 (서버도 보내지 않는다, server/daily.js dailyOpen)
let dailyPopNext = false; // 튜토리얼을 막 마쳤다: 다음에 오는 일일 퀘스트는 팝업으로 보여 준다
const dailyOpen = () => tutSaved >= 0 && tutStep >= TUT.length;
function syncDailyBtn() {
  const open = dailyOpen();
  $id('daily-btn').classList.toggle('hidden', !open);
  if (!open) { dailyPanel.classList.add('hidden'); dailyPop.classList.add('hidden'); }
}
function toggleDailyPanel() {
  dailyPanel.classList.toggle('hidden');
  if (!dailyPanel.classList.contains('hidden')) room?.send('daily'); // 날이 바뀌었으면 새 퀘스트
  renderDaily();
}
$id('daily-btn').addEventListener('click', toggleDailyPanel);
// 이벤트 레이드 (2026-12-17): 들어가는 포탈 없이 오른쪽 레이드 단추 → 창(보스 체력 · 오늘 입장 · 참여 인원) → 참가 (서버 'raidGo')
// 레이드 안에서는 ESC 로 같은 자리에 나가기 메뉴 (서버 'raidOut', 마을 광장으로)
const raidPop = $id('raid-pop');
function showRaidPop([boss, hp, max, mine, joined, now]) {
  const B = RAID_BOSSES[boss] ?? RAID_BOSSES[RAID_BOSS_NOW];
  const pct = max > 0 ? Math.max(0, Math.min(100, (hp / max) * 100)) : 0;
  const why = hp <= 0 ? '방금 쓰러졌어요 · 곧 다시 나타나요' : onRaid ? '레이드 안에 있어요' : '';
  raidPop.classList.remove('center');
  dailyPop.classList.add('hidden'); dailyPanel.classList.add('hidden'); // 같은 자리 창이 참가 단추를 가리지 않게
  raidPop.innerHTML = `<h3>${B.by ? `${B.by}의 ` : ''}${B.name}</h3><p class="raid-sub">이번 주 이벤트 레이드 · 반 친구 모두가 함께 체력을 깎아요</p>`
    + `<div class="raid-hp"><i style="width:${pct}%"></i><b>${pct.toFixed(1)}%</b></div>`
    + `<dl><dt>오늘 입장</dt><dd>${mine}번 <small>(무제한)</small></dd><dt>참여 인원</dt><dd>${joined}명${now ? ` (지금 싸우는 중 ${now}명)` : ''}</dd></dl>`
    + `<div class="pop-btns"><button type="button" class="sub" data-raid-close>닫기</button><button type="button" data-raid-go${why ? ' disabled' : ''}>${why || '참가'}</button></div>`;
  raidPop.classList.remove('hidden');
  raidPop.querySelector('[data-raid-close]').onclick = () => raidPop.classList.add('hidden');
  raidPop.querySelector('[data-raid-go]').onclick = () => { raidPop.classList.add('hidden'); room?.send('raidGo'); };
}
$id('raid-btn').addEventListener('click', () => {
  if (onRaid) { toggleRaidMenu(); return; }
  if (!raidPop.classList.contains('hidden')) { raidPop.classList.add('hidden'); return; }
  room?.send('raidInfo');
});
function toggleRaidMenu() {
  if (!raidPop.classList.contains('hidden')) { raidPop.classList.add('hidden'); return; }
  const B = RAID_BOSSES[raidBossKey] ?? RAID_BOSSES[RAID_BOSS_NOW];
  raidPop.classList.add('center');
  raidPop.innerHTML = `<h3>${B.by ? `${B.by}의 ` : ''}${B.name} 레이드</h3><p class="raid-sub">나가도 언제든 다시 들어올 수 있어요. 그동안 준 피해는 그대로 남아요</p>`
    + '<div class="pop-btns"><button type="button" class="sub" data-raid-close>계속 싸우기</button><button type="button" data-raid-out>레이드 나가기</button></div>';
  raidPop.classList.remove('hidden');
  raidPop.querySelector('[data-raid-close]').onclick = () => raidPop.classList.add('hidden');
  raidPop.querySelector('[data-raid-out]').onclick = () => { raidPop.classList.add('hidden'); room?.send('raidOut'); };
}
// 우편함 (2026-12-17, server/mail.js): 메뉴 → 우편 · 읽지 않았거나 받을 것이 남은 우편 수를 메뉴·우편 단추에 빨간 숫자로 (일일 퀘스트처럼)
const mailPanel = $id('mail-panel');
let myMail = [], mailOpen = 0;
const escH = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const mailItemHtml = ([k, id, n]) => (k === 'cl' ? `${clothSvg(CLOTH_BY_ID[id]) ?? ei('🎁')} ${escH(CLOTH_BY_ID[id]?.name ?? id)}` : k === 'c' ? `${ei('💰')} ${n.toLocaleString()}원` : `${itemIcon(id).icon} ${escH(itemName(id) ?? id)}${n > 1 ? ` ×${n}` : ''}`);
function setMailBadge(n) {
  for (const id of ['menu-badge', 'mail-badge']) { const b = $id(id); b.textContent = n; b.classList.toggle('hidden', !n); }
}
function renderMail() {
  if (mailPanel.classList.contains('hidden')) return;
  const left = myMail.filter((m) => !m.got).length;
  const when = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  mailPanel.innerHTML = `<h3>우편함 <small>${myMail.length}통</small>${left > 1 ? '<button type="button" data-mail-all>모두 받기</button>' : ''}</h3>`
    + (myMail.length ? [...myMail].reverse().map((m) => `<div class="mail${!m.read || !m.got ? ' new' : ''}${m.got ? ' got' : ''}" data-mail="${m.i}">`
      + `<div class="mail-head"><b>${!m.read ? (ei('🔴') + ' ') : ''}${escH(m.title)}</b><small>${escH(m.from)} · ${when(m.t)}</small></div>`
      + (mailOpen === m.i ? `<div class="mail-body"><p>${escH(m.text)}</p>${m.items.length ? `<div class="mail-items">${m.items.map((x) => `<span>${mailItemHtml(x)}</span>`).join('')}</div>` : ''}`
        + `<div class="pop-btns">${m.got ? `<button type="button" class="sub" data-mail-del="${m.i}">지우기</button>` : ''}${m.items.length ? `<button type="button" data-mail-take="${m.i}"${m.got ? ' disabled' : ''}>${m.got ? '받았어요' : '받기'}</button>` : ''}</div></div>` : '')
      + '</div>').join('') : '<p class="inv-help">우편이 없어요.<br>레이드 보상 같은 선물이 오면 여기로 와요</p>');
  for (const el of mailPanel.querySelectorAll('[data-mail]')) el.onclick = (e) => {
    if (e.target.closest('button')) return;
    const i = Number(el.dataset.mail);
    mailOpen = mailOpen === i ? 0 : i;
    if (mailOpen && !myMail.find((m) => m.i === i)?.read) room?.send('mailRead', i);
    renderMail();
  };
  for (const b of mailPanel.querySelectorAll('[data-mail-take]')) b.onclick = () => room?.send('mailTake', Number(b.dataset.mailTake));
  for (const b of mailPanel.querySelectorAll('[data-mail-del]')) b.onclick = () => room?.send('mailDel', Number(b.dataset.mailDel));
  mailPanel.querySelector('[data-mail-all]')?.addEventListener('click', () => room?.send('mailTake', 'all'));
}
// 칭호 (shared/title.js): 메뉴 → 칭호 · 얻은 칭호 하나를 달면 이름 위에 뜨고 효과가 붙는다 (다시 누르면 뗀다)
const titlePanel = $id('title-panel');
let titleTab = ''; // 칭호 창 탭 ('' = 아직 안 고름: 얻은 것이 있으면 얻은 것부터, 없으면 전체): 'all' · 얻은 것 'got' · 분류 (TITLE_CATS)
function renderTitles() {
  if (titlePanel.classList.contains('hidden')) return;
  // 서버가 보낸 내 Player 칸을 그대로 (레벨·직업·도감·돈·옷·도구·방어구·강화·가방·던전·메인 퀘스트) · 집 Lv 은 집 목록에서
  const me0 = room?.state.players.get(room.sessionId) ?? { xp: myXp, job: myJob, j2: myJ2, dex, dc: myDc, tt: myTitleTimes };
  const all = Object.keys(TITLES);
  const got = all.filter((id) => titleOk(id, me0, Date.now(), { hl: myHome()?.lv ?? 0 }));
  if (!titleTab) titleTab = got.length ? 'got' : 'all';
  const ids = all.filter((id) => (titleTab === 'all' ? true : titleTab === 'got' ? got.includes(id) : TITLES[id].cat === titleTab));
  const tabs = [['all', '전체'], ['got', '얻은 것'], ...Object.entries(TITLE_CATS)].map(([k, name]) => {
    const n = k === 'all' ? all : k === 'got' ? got : all.filter((id) => TITLES[id].cat === k);
    const g = k === 'all' || k === 'got' ? '' : ` ${n.filter((id) => got.includes(id)).length}/${n.length}`;
    return `<button type="button" data-ttab="${k}"${k === titleTab ? ' class="on"' : ''}>${name}${g}</button>`;
  }).join('');
  // 기간제: 남은 기간 · 지났으면 '기한 지남' (흐리게, 달 수 없음)
  const left = (ms) => { const h = Math.ceil(ms / 3600000); return h > 24 ? `${Math.floor(h / 24)}일 ${h % 24}시간` : h > 1 ? `${h}시간` : `${Math.max(1, Math.ceil(ms / 60000))}분`; };
  const state = (id, ok) => {
    const t = TITLES[id];
    const pr = titleProg(id, me0);
    if (!t.days) return ok ? '얻었어요' : `얻는 법: ${t.how}${pr ? ` (${pr[0].toLocaleString()} / ${pr[1].toLocaleString()})` : ''}`;
    const until = titleUntil(id, me0);
    if (ok) return `${ei('⏳')} 기간제 · ${left(until - Date.now())} 남음`;
    return until ? (ei('⌛') + ' 기한이 지나 쓸 수 없어요') : `${ei('⏳')} 기간제 ${t.days}일 · 얻는 법: ${t.how}`;
  };
  titlePanel.innerHTML = `<h3>칭호 <small>${got.length} / ${all.length}</small></h3><div class="look-row ttl-tabs">${tabs}</div>`
    + (ids.length ? '' : '<p class="inv-help">아직 없어요</p>')
    + ids.map((id) => {
      const t = TITLES[id], ok = got.includes(id), on = myTitle === id;
      return `<div class="ttl${on ? ' on' : ''}${ok ? '' : ' lock'}"><div><b>${t.name}</b>${titleFxText(t.fx)}<small>${state(id, ok)}</small></div>`
        + (ok ? `<button type="button"${on ? ' class="sub"' : ''} data-title="${id}">${on ? '떼기' : '달기'}</button>` : '') + '</div>';
    }).join('');
  for (const b of titlePanel.querySelectorAll('[data-title]')) b.onclick = () => room?.send('title', b.dataset.title);
  for (const b of titlePanel.querySelectorAll('[data-ttab]')) b.onclick = () => { titleTab = b.dataset.ttab; renderTitles(); };
}
$id('title-btn').addEventListener('click', () => { titlePanel.classList.toggle('hidden'); renderTitles(); });
$id('mail-btn').addEventListener('click', () => {
  mailPanel.classList.toggle('hidden');
  if (!mailPanel.classList.contains('hidden')) { room?.send('mail'); renderMail(); }
});
function renderDaily() {
  const left = myDaily ? myDaily.q.filter((d) => !d.ok).length : 0;
  const badge = $id('daily-badge');
  badge.textContent = left;
  badge.classList.toggle('hidden', !left);
  if (dailyPanel.classList.contains('hidden')) return;
  if (!myDaily) { dailyPanel.innerHTML = '<h3>일일 퀘스트</h3><p class="inv-help">오늘의 퀘스트를 가져오고 있어요…</p>'; return; }
  const all = !left;
  dailyPanel.innerHTML = `<h3>일일 퀘스트 <small>${myDaily.q.length - left} / ${myDaily.q.length}</small></h3><div class="quest-card"><ul class="quest-steps">${myDaily.q.map((d, i) => {
    const D = DAILY[d.k];
    const done = d.h >= d.n;
    return `<li class="${d.ok ? 'ok' : ''}"><div class="q-head"><span>${d.ok ? '✔ ' : ''}${D.text(d)}</span><b class="q-num">${Math.min(d.h, d.n)} / ${d.n}</b></div><div class="bar"><i style="width:${Math.min(100, (d.h / d.n) * 100)}%"></i></div>`
      + (d.ok ? '' : taleP(dailyTale(d.k, myDaily.d)))
      + dailyRewardHtml(d)
      + (d.ok ? '<small>보상을 받았어요</small>' : done ? `<button type="button" data-daily-claim="${i}">보상 받기</button>` : '') + '</li>';
  }).join('')}</ul></div><p class="inv-help">${all ? ('오늘 퀘스트를 모두 끝냈어요! ' + ei('🎉') + '<br>') : ''}${dailyTipHtml()}<br>자정이 지나면 새 퀘스트가 나와요.</p>`;
  for (const b of dailyPanel.querySelectorAll('[data-daily-claim]')) b.onclick = () => room?.send('dailyClaim', Number(b.dataset.dailyClaim));
}
let questLockOpen = false; // '잠긴 퀘스트'를 펼쳐 두었나
const questChOpen = new Set(); // 완료 탭에서 '거쳐 온 단계'를 펼쳐 둔 메인 퀘스트 장
let questTab = 'doing'; // 퀘스트 창 탭: 'doing' 진행중 · 'done' 완료
let questKind = 'main'; // 그 안의 세부 탭: 'main' 메인 퀘스트(튜토리얼도) · 'sub' 서브 퀘스트(고양이·용병단·집·스킬·전직)
// 알림·진행 상황 줄을 눌러 열 때: 그 퀘스트가 있는 세부 탭으로
function openQuests(kind) {
  questTab = 'doing';
  questKind = kind;
  if (questPanel.classList.contains('hidden')) toggleQuestPanel(); else renderQuests();
}
function toggleQuestPanel() {
  questPanel.classList.toggle('hidden');
  infoPanel.classList.add('hidden'); // 내 정보·스킬·퀘스트 창은 같은 자리에 열려서 하나만
  skillPanel.classList.add('hidden');
  equipPanel.classList.add('hidden');
  if (!questPanel.classList.contains('hidden')) { tutFlags.questWin = true; renderTut(); } // 튜토리얼 '퀘스트 창 열어 보기'
  renderQuests();
}
// 화면 오른쪽에 늘 떠 있는 진행 중인 퀘스트 창 (client/src/quest-track.js): 받아서 하는 중인 것만
// 튜토리얼·메인 퀘스트는 위쪽 안내 카드에, 일일 퀘스트는 일일 단추에 따로 있다
const questTrack = createQuestTrack({ store, onOpen: () => openQuests('sub') }); // 여기 뜨는 것은 모두 서브 퀘스트
function trackList() {
  const out = [];
  const add = (id, title, what, n = 0, of = 0, more = {}) => out.push({ id, title, what, n, of, ...more });
  const mobs = (mon) => `Lv ${mon[0]}~${mon[1]} 몬스터`;
  for (const id of trainQuests({ lv: levelOf(myXp).lv, job: myJob, j2: myJ2, sk: mySkills, qk: myQuestHits, qd: myQd })) {
    if (!myTq.includes(id) && !(id === 'strike' && strikeNow() > 1)) continue; // 아직 훈련소에서 안 받음
    if (id === 'job') { add(id, '전직', jobPick() ? `작업대에서 ${JOB_INFO[jobPick()].obj} 만들기` : `${pickWhere()} 직업 고르기`); continue; }
    if (id === 'job2') {
      const j = JOB2[myJq], st = j?.steps[(myJs || 1) - 1];
      if (!st) add(id, '2차 전직', `${pickWhere()} 2차 직업 고르기`);
      else add(id, `2차 전직 · ${j.name}`, st.what.split(': ').pop(), myJn, st.by === 'make' ? 0 : st.n);
      continue;
    }
    const q = SKILL_QUESTS[id], title = `${SKILLS[id].name} 스킬`;
    if (id === 'strike') {
      const step = strikeNow();
      if (step === 2) add(id, title, '스킬 창(K)에서 단축키에 넣기');
      else if (step === 3) add(id, title, `${slotKey('strike')} 키로 강타 써 보기`);
      else if (!ownTools.includes(q.need)) add(id, title, `작업대에서 ${q.needName} 만들기`);
      else add(id, title, '몽둥이로 몬스터 때리기', myQuestHits, q.n, { unit: '번' });
    } else if (q.active) {
      const at = activeStep(myActiveKills), st = ACTIVE_QUEST.steps[at - 1];
      if (st.mon) add(id, title, mobs(st.mon), myActiveKills, st.n);
      else add(id, title, st.what, 0, st.n);
    } else if (q.steps) add(id, title, countStep()?.what.split(': ').pop(), myJn, countStep()?.n);
    else add(id, title, q.what, myPassiveKills, q.n, { unit: q.unit });
  }
  for (const t of TALES) { // 고양이 이야기
    const s = taleNow(t);
    if (s === 'done') add(`tale-${t.id}`, taleTitle(t.id), `${catName(t)}에게 알려 주기`, 0, 0, { ok: true });
    if (s !== 'do') continue;
    const [at, h] = myTales.q[t.id], st = t.steps[at];
    const give = st.give && Object.entries(st.give);
    if (give) add(`tale-${t.id}`, taleTitle(t.id), give.map(([id]) => itemName(id)).join(' · '), give.reduce((a, [id, n]) => a + Math.min(bag.get(id) ?? 0, n), 0), give.reduce((a, [, n]) => a + n, 0));
    else add(`tale-${t.id}`, taleTitle(t.id), taleStepText(st), h, st.n ?? 0);
  }
  const m = mercs.quest();
  if (m) { if (m.h >= m.n) add('merc', '용병단 의뢰', '용병단 고양이에게 알려 주기', 0, 0, { ok: true }); else add('merc', '용병단 의뢰', mercText(m), m.h, m.n); }
  return out;
}
function renderQuests() {
  questTrack.show(trackList());
  if (questPanel.classList.contains('hidden')) return;
  const lv = levelOf(myXp).lv;
  const bar = (n, of) => `<div class="bar"><i style="width:${Math.min(100, (n / of) * 100)}%"></i></div>`;
  const need = (ids, any) => needHtml(ids, { bag, money, shopLv: buildLevel(villageBuild, 'shop') }, any); // 만들기 퀘스트: 필요한 재료와 가진 재료
  // key: 길 안내를 켤 수 있는 퀘스트면 그 이름 (지금 할 수 있을 때만 단추가 보인다)
  const card = (done, title, sub, body, key) => `<div class="quest-card${done ? ' done' : ''}">`
    + (key && questActive(key) ? `<button type="button" class="guide-btn${guideQuest === key ? ' on' : ''}" data-guide="${key}" ${['title', 'aria-label'].map((a) => `${a}="길 안내 ${guideQuest === key ? '끄기' : '켜기'}"`).join(' ')}>${ICO.guide}</button>` : '')
    + `<h4>${title}<small>${sub}</small></h4>${body}</div>`;
  const goTake = (id, title, key) => card(false, title, '아직 안 받음', `<p>훈련소에서 ${eul(questName(id))} 받을 수 있어요.</p>`, key); // 훈련소에서 받기 전
  // 튜토리얼
  const tutDone = tutStep >= TUT.length;
  const tutHtml = card(tutDone, '튜토리얼', tutDone ? '완료' : `${tutStep + 1} / ${TUT.length}`,
    tutDone ? '<p>마을 생활 안내를 모두 마쳤어요!</p>'
      : `<p>지금: ${TUT[tutStep].title}</p>${bar(tutStep, TUT.length)}${TUT[tutStep].make ? need([TUT[tutStep].make]) : ''}`
        + (tutSkipped ? '<button type="button" data-tut-again>안내 다시 보기</button>' : ''), 'tut');
  // 메인 퀘스트: 장마다 열리는 레벨이 있다 (Lv10 장은 전직, Lv30 장은 2차 전직을 마쳐야)
  const mqTalk = questNow.say === 'take' || questNow.say === 'done'; // 고양이에게 받거나 알릴 차례
  const mqDone = mqStep >= MAIN_FLAT.length && !mqTalk;
  const mqCh = mqTalk ? questNow.ch : mqDone ? MAIN.length : MAIN_STEPS[mqStep].ch;
  const mqLockNow = mqTalk ? '' : tutDone ? mainLock(mqStep, tutCtx()) : 'tut';
  // 메인 퀘스트는 늪 다음 지역과 함께 장이 더 늘어난다: 지금 있는 장을 다 마쳐도 '완료'가 아니라 '다음 장 준비 중'
  const mainHtml = card(false, '메인 퀘스트', mqDone ? '다음 장 준비 중' : `${mqCh + 1}장`,
    `${bar(mqStep, MAIN_FLAT.length)}<ul class="quest-steps">${MAIN.map((ch, k) => {
      const first = MAIN_STEPS.findIndex((x) => x.ch === k);
      const S = MAIN_STEPS[first];
      const cond = `Lv ${S.lv}${S.need === 'job' ? ' · 전직 후' : S.need === 'j2' ? ' · 2차 전직 후' : ''}`;
      if (k !== mqCh) return ''; // 지금 할 장만 보인다 (지난 장·다음 장은 숨김)
      if (mqLockNow) return `<li>▶ <b>${k + 1}장 ${ch.title}</b><small>${ei('🔒')} ${mqLockNow === 'job' ? `Lv ${JOB_LEVEL} 전직 퀘스트를 먼저 마쳐요` : mqLockNow === 'j2' ? `Lv ${JOB2_LEVEL} 2차 전직 퀘스트를 먼저 마쳐요` : `${cond}에 열려요 (지금 Lv ${lv})${lv < S.lv ? ` · 경험치 ${(xpAt(S.lv) - myXp).toLocaleString()} 남음` : ''}`}</small></li>`;
      if (mqTalk) return `<li><span class="q-chap">${k + 1}장 · ${ch.title}</span><p class="q-tale">${ch.intro}</p><div class="q-head"><span>▶ <b>${questNow.say === 'take' ? `${questNow.name}의 부탁 듣기` : `${questNow.name}에게 알려 주기`}</b></span>${questNow.say === 'done' ? `<span class="q-num q-xp">경험치 +${mainEndXp(k)}</span>` : ''}</div></li>`;
      const st = ch.steps[mqStep - first]; // 지금 할 단계 하나만 보인다
      return `<li><span class="q-chap">${k + 1}장 · ${ch.title}</span><p class="q-tale">${ch.intro}</p><div class="q-head"><span>▶ <b>${st.title}</b></span><span class="q-num q-xp">경험치 +${MAIN_STEPS[mqStep].xp}</span></div>${st.make ? need(st.make(tutCtx()), st.any) : ''}${[...giveRows(MAIN_QUEST[k].talk?.[mqStep - first]?.give, bag), ...huntRows(MAIN_QUEST[k].hunt?.[mqStep - first], myHunt)].map(([nm, h, n]) => `<div class="q-head"><span>${nm}</span><b class="q-num">${h} / ${n}</b></div>`).join('')}</li>`;
    }).join('')}${mqDone ? `<li>▶ <b>${MAIN.length + 1}장</b><small>${ei('🔒')} 새 지역과 함께 열려요 · 조금만 기다려 줘요!</small></li>` : ''}</ul>`
      + `<p class="inv-help">${mqDone ? `${MAIN.length}장까지 모두 마쳤어요! 다음 장을 기다리는 동안 사냥·던전·일일 퀘스트로 더 강해져요.` : xpPace(mqStep, lv) < 1 ? `레벨이 이야기보다 앞서 있어 사냥·생활·일일·용병단 경험치를 <b>${Math.round(xpPace(mqStep, lv) * 100)}%</b>만 받아요. <b>${paceFreeCh(mqStep, lv)}장</b>까지 마치면 다시 모두 받아요.` : mqCh < 6 ? '한 장을 마치면 다음 장 레벨까지 서브 퀘스트도 하며 레벨을 올려요.' : '이제 메인 퀘스트만으로는 다음 장 레벨이 모자라요.<br>서브 퀘스트를 함께 하며 레벨을 올려요.'}</p>`
      + (tutSkipped && tutDone && !mqDone ? '<button type="button" data-tut-again>안내 다시 보기</button>' : ''), 'main');
  // 강타 스킬 퀘스트
  const q = SKILL_QUESTS.strike;
  const ss = SKILLS.strike;
  const strikeOn = mySkills.includes('strike');
  const strikeAt = strikeNow();
  const skillHtml = !strikeOn && lv < SKILLS.strike.lv ? '' : !strikeOn && !myTq.includes('strike') ? goTake('strike', `${ss.name} 스킬 퀘스트`, 'strike') : card(!strikeAt, `${ss.name} 스킬 퀘스트`, strikeAt ? `${strikeAt} / 3단계` : '완료',
    !strikeAt ? `<p>${eul(ss.name)} 배웠어요!${slotKey('strike') ? ` (${slotKey('strike')} 키)` : ''}${myJob ? '' : ' 몽둥이를 들었을 때 써요.'}</p>${taleP(SKILL_TALES.strike.done)}`
        : taleP(SKILL_TALES.strike.steps[strikeAt - 1]) + (strikeAt === 1 ? `<div class="q-head"><span>${ro(q.needName)} 몬스터 때리기</span><b class="q-num">${Math.min(myQuestHits, q.n)} / ${q.n}번</b></div>${bar(myQuestHits, q.n)}<p>${ownTools.includes(q.need) ? '✔' : ei('✖')} ${q.needName} 가지기</p>${ownTools.includes(q.need) ? '' : need([q.need])}`
          : `<ul class="quest-steps"><li class="ok">✔ ${ro(q.needName)} 몬스터 ${q.n}번 때리기</li>${strikeAt === 2
            ? `<li>▶ <b>단축키에 ${ss.name} 넣기</b><small>스킬 창에서 '단축키 정하기'를 누르고<br>쓰고 싶은 키를 골라요.</small></li></ul><button type="button" data-strike-slot>스킬 창 열기</button>`
            : `<li class="ok">✔ 단축키에 ${ss.name} 넣기</li><li>▶ <b>${slotKey('strike')} 키로 ${ss.name} 써 보기</b><small>${eul(q.needName)} 가지고 있으면 어디서든 쓸 수 있어요.</small></li></ul>`}`), 'strike');
  // 단계가 있는 액티브 스킬 퀘스트 (key: 길 안내 이름 · at: 지금 단계 · n: 쌓은 양)
  const stepQuest = (id, key, steps, now, n, on = mySkills.includes(id)) => { // on: 다 마쳤나 (Lv 40 퀘스트는 스킬을 이미 알아도 열려 있어서 따로 준다)
    if (!id || (!on && lv < SKILLS[id].lv)) return '';
    const { name } = SKILLS[id], title = `${name} 스킬 퀘스트`;
    if (!on && !myTq.includes(id)) return goTake(id, title, key);
    return card(on, title, on ? '완료' : `${now} / ${steps.length}단계`,
      on ? `<p>${LV40_QUESTS[id] ? `${SKILLS[LV40_QUESTS[id].passive].name} · ` : ''}${eul(name)} 배웠어요!${slotKey(id) ? ` (${slotKey(id)} 키)` : ''}</p>${taleP(SKILL_TALES[id].done)}`
        : `<ul class="quest-steps">${steps.map((st, i) => {
            const at = i + 1;
            if (at < now) return `<li class="ok">✔ ${st.what}</li>`;
            if (at > now) return ''; // 다음 단계는 숨김
            return `<li>${taleP(SKILL_TALES[id].steps[i])}<div class="q-head"><span>▶ <b>${st.what}</b></span>${st.n > 1 ? `<b class="q-num">${Math.min(n, st.n).toLocaleString()} / ${st.n.toLocaleString()}</b>` : ''}</div>${st.n > 1 ? bar(n, st.n) : ''}<small>${brHtml(st.tip, 30)}</small></li>`;
          }).join('')}</ul>`, key);
  };
  const activeHtml = stepQuest(jobActive(myJob), 'active', ACTIVE_QUEST.steps, activeStep(myActiveKills), myActiveKills); // Lv 20 직업 액티브: 1단계 몬스터 → 2단계 필드보스
  const bid = job2Active(myJ2);
  const skill2Html = stepQuest(bid, 'skill2', JOB2_QUESTS[bid]?.steps, mySkills.includes(bid) ? 1 : myJs || 1, myJn); // Lv 35 2차 직업 액티브
  // Lv 40 스킬 퀘스트 (5단계 · 패시브와 액티브를 함께): Lv 35 스킬을 배운 뒤에 열리고, 스킬을 이미 아는 학생에게도 열려 있다
  const fid = job2Final(myJ2), fDone = !!fid && myQd.includes(fid);
  const skill3Html = fid && (fDone || lv40Open(myJ2, lv, mySkills, myQd)) ? stepQuest(fid, 'skill3', LV40_QUESTS[fid].steps, myJs || 1, myJn, fDone) : '';
  // 직업 패시브 스킬 퀘스트 (전직한 뒤 Lv 15·25에 하나씩, 차례대로 열림)
  const nowPid = myPassive();
  const passiveHtml = !myJob ? ''
    : passiveIds(myJob).map((pid) => {
      const ps = SKILLS[pid];
      const pq = SKILL_QUESTS[pid];
      const on = mySkills.includes(pid);
      if (!on && (lv < ps.lv || pid !== nowPid)) return ''; // 레벨·앞 패시브 조건을 채워야 보인다
      if (!on && !myTq.includes(pid)) return goTake(pid, `${ps.name} 스킬 퀘스트`, 'passive');
      return card(on, `${ps.name} 스킬 퀘스트`, on ? '완료' : `Lv ${ps.lv}`,
        on ? `<p>${ps.name} 스킬을 배웠어요! (${ps.effect})</p>${taleP(SKILL_TALES[pid].done)}`
          : `${taleP(SKILL_TALES[pid].steps[0])}<div class="q-head"><span>${pq.mon ? `Lv ${pq.mon[0]}~${pq.mon[1]} ` : ''}${pq.what}</span><b class="q-num">${Math.min(myPassiveKills, pq.n).toLocaleString()} / ${pq.n.toLocaleString()}${pq.unit ?? ''}</b></div>${bar(myPassiveKills, pq.n)}<p class="inv-help">${brHtml(pq.tip, 30)}</p><p>배우면 ${ps.effect}</p>`, pid === nowPid ? 'passive' : null);
    }).join('');
  // 전직 퀘스트 (직업은 훈련소 접수대에서 고른다. 훈련소가 아직 없는 마을만 여기서 고른다)
  const pickHere = !trainOn();
  const jobHtml = !myJob && lv < JOB_LEVEL ? '' : !myJob && !myTq.includes('job') ? goTake('job', '전직 퀘스트', 'job') : card(!!myJob, '전직 퀘스트', myJob ? '완료' : `Lv ${JOB_LEVEL}`,
    myJob ? `<p>${JOBS[myJob].name} 전직을 마쳤어요!${myJ2 ? '' : `<br>마을회관에서 ${fmtC(JOB_CHANGE_PRICE[1])}을 내면 직업을 바꿀 수 있어요.`}</p>`
      : !jobPick() ? '<p>전사·궁수·마법사·도적·힐러 가운데 내 직업을 골라 퀘스트를 시작해요.</p>' + (pickHere ? '<button type="button" data-job-pick>직업 고르기</button>' : '<p><b>훈련소</b> 접수대에서 골라요.</p>')
        : `<p>${JOBS[jobPick()].name}의 길: 작업대에서 <b>${JOB_INFO[jobPick()].obj}</b> 만들면 전직해요.</p>${need([RECIPES.find((r) => r.job === jobPick())?.id])}<p>${pickHere ? '' : '다른 직업은 훈련소에서 다시 골라요.<br>'}전직한 뒤에는 마을회관에서 돈을 내고 바꿔요.</p>${pickHere ? '<button type="button" data-job-pick>다시 고르기</button>' : ''}`, 'job');
  // 2차 전직 퀘스트 (1차 직업 Lv 30: 셋 중 하나를 골라 3단계 · 몇 번이든 포기하고 바꿀 수 있음 · 3단계 무기를 만들면 정해짐)
  const opts2 = job2Options(myJob);
  const j2now = JOB2[myJq];
  const job2Html = !opts2.length || (!myJ2 && lv < JOB2_LEVEL) ? '' : !myJ2 && !myTq.includes('job2') ? goTake('job2', '2차 전직 퀘스트', 'job2') : card(!!myJ2, '2차 전직 퀘스트', myJ2 ? '완료' : j2now ? `${j2now.name} ${myJs} / ${j2now.steps.length}단계` : `Lv ${JOB2_LEVEL}`,
    myJ2 ? `<p>${JOB2[myJ2].name} 2차 전직을 마쳤어요! (${JOB2[myJ2].hold})<br>마을회관에서 ${fmtC(JOB_CHANGE_PRICE[2])}을 내면 다른 2차 직업으로 바꿀 수 있어요.</p>${taleP(JOB2_TALES[myJ2].done)}<p>특성 · ${JOB2[myJ2].trait}<br>${JOB2[myJ2].traitDesc.split(' · ').join('<br>')}</p>`
      : !j2now ? `<p>${opts2.length}갈래 중 하나를 골라 3단계를 마치면 2차 전직해요.<br>도중에 다른 길로 바꿀 수 있어요.</p>${pickHere ? '<button type="button" data-job2-open>2차 직업 고르기</button>' : '<p><b>훈련소</b> 접수대에서 골라요.</p>'}`
          : `<ul class="quest-steps">${j2now.steps.map((st, i) => {
            const at = i + 1;
            if (at < myJs) return `<li class="ok">✔ ${st.what}</li>`;
            if (at > myJs) return ''; // 다음 단계는 숨김
            const rc = st.by === 'make' ? RECIPES.find((x) => x.j2 === myJq) : null; // 3단계: 작업대 제작법 (shared/shop.js)
            return `<li>${taleP(JOB2_TALES[myJq].steps[i])}<div class="q-head"><span>▶ <b>${st.what}</b></span>${st.by !== 'make' && st.n > 1 ? `<b class="q-num">${Math.min(myJn, st.n)} / ${st.n}</b>` : ''}</div>${st.by === 'make' ? `${rc ? need([rc.id]) : ''}<small>작업대에서 만들어요.<br>만들면 2차 전직이 정해져요</small>`
              : `${st.n > 1 ? bar(myJn, st.n) : ''}${st.by === 'variety' && myJv ? `<small>${Object.entries(varietyGot(myJv, st)).filter(([, n]) => n).map(([k, n]) => `${n >= st.per ? '✔ ' : ''}${MONSTERS[k].name} ${n} / ${st.per}`).join('<br>')}</small>` : ''}<small>${brHtml(st.tip, 30)}</small>`}</li>`;
          }).join('')}</ul>`
            + (job2QuitAsk ? `<p>지금까지 한 것이 사라져요.<br>${pickHere ? '' : '다른 길은 훈련소에서 골라요.<br>'}정말 포기할까요?</p><button type="button" class="job2-quit" data-job2-quit="yes">포기하기</button> <button type="button" data-job2-quit="no">계속하기</button>`
              : '<button type="button" class="job2-quit" data-job2-quit="ask">포기하고 다른 길 고르기</button>'), 'job2');
  // 우리 집 꾸미기 퀘스트 (첫 오두막을 지으면 열림)
  const myH = myHome();
  const homeOpen = !!myH && homeQuestOpen(myH);
  const homeDone = HOME_QUESTS.filter((q, i) => myHq & (1 << i) || (homeOpen && q.done(myH))).length;
  const workLv = buildLevel(villageBuild, 'workshop');
  let homeTaleAt = 0;
  const homeHtml = !myLot ? '' : card(homeDone === HOME_QUESTS.length, '집 꾸미기 퀘스트', homeOpen ? `${homeDone} / ${HOME_QUESTS.length}` : '잠김',
    !homeOpen ? ('<p data-lock>' + ei('🔒') + ' <b>마을회관 창구</b>에서 텐트 키트를 받아 <b>텐트를 치면</b> 열려요.</p>')
      : `${bar(homeDone, HOME_QUESTS.length)}<ul class="quest-steps">${HOME_QUESTS.map((q, i) => {
        const ok = myHq & (1 << i) || q.done(myH);
        if (!ok && workLv < q.lv) return ''; // 아직 안 열린 퀘스트는 숨김
        const now = !ok && !homeTaleAt++; // 이야기는 지금 할 단계 하나에만
        return `<li class="${ok ? 'ok' : ''}">${ok ? '✔' : '·'} ${q.title}${ok ? '' : `${now ? taleP(HOME_TALES[i].tale) : ''}<small>${q.text}</small>`}</li>`;
      }).join('')}</ul><p>단계마다 내 레벨에 맞는 경험치를 받아요.</p>`, 'home');
  // 고양이 용병단 의뢰: 맡은 것이 있을 때만
  const mq0 = mercs.quest();
  const mercHtml = !mq0 ? '' : card(false, '용병단 의뢰', `${mq0.h} / ${mq0.n}`, `<p>${mercText(mq0)}</p>${bar(mq0.h, mq0.n)}${mercNext(mq0) ? `<p>다음은 <b>${mercNext(mq0).name}</b>, 지도에서 찾아봐요.</p>` : ''}<p>${mq0.h >= mq0.n ? '<b>다 했어요!</b> 용병단 고양이 누구에게나 알려 주세요.<br>' : ''}보상: 경험치 +${pacedNow(mq0.xp).toLocaleString()} · ${fmtC(mq0.c)}<br>오늘 마친 의뢰 ${mercs.today()} / ${MERC_DAY}</p>`);
  // 고양이 이야기: 하는 중인 것은 하나씩, 아직 안 들은 부탁은 한 칸에 모아서, 마친 것은 완료 탭에
  const says = TALES.map((t) => [t, taleNow(t)]);
  const xpTag = (t) => `<span class="q-num q-xp">경험치 +${taleXp(t).toLocaleString()}</span>`;
  const taleCards = says.filter(([, s]) => s === 'do' || s === 'done').map(([t, s]) => {
    const [at, h] = myTales.q[t.id], st = t.steps[at], L = TALE_TALKS[t.id];
    const give = st?.give ? Object.entries(st.give).map(([id, n]) => `<div class="q-head"><span>${itemName(id)}</span><b class="q-num">${Math.min(bag.get(id) ?? 0, n)} / ${n}</b></div>`).join('') : '';
    return card(false, L.title, catName(t), s === 'done' ? `<p><b>다 했어요!</b> ${catName(t)}에게 알려 줘요.</p><p>보상: 경험치 +${taleXp(t).toLocaleString()} · ${fmtC(taleCoins(t))}</p>`
      : `<p class="q-tale">${L.steps[at]}</p><div class="q-head"><span>▶ <b>${taleStepText(st)}</b></span>${st.n ? `<b class="q-num">${h} / ${st.n}</b>` : ''}</div>${st.n ? bar(h, st.n) : give}<p>보상: 경험치 +${taleXp(t).toLocaleString()} · ${fmtC(taleCoins(t))}</p>`, me && talePlace(t) ? `tale:${t.id}` : null); // 가리킬 곳이 없으면 (어디서나 낚시) 길 안내 단추도 없다
  }).join('');
  const asks = says.filter(([, s]) => s === 'take').map(([t]) => t);
  const askHtml = !asks.length ? '' : card(false, '고양이의 부탁', `${asks.length}개`, `<ul class="quest-steps">${asks.map((t) => `<li><div class="q-head"><span>${catName(t)} · ${taleTitle(t.id)}</span>${xpTag(t)}</div></li>`).join('')}</ul><p class="inv-help">머리 위에 ! 가 뜬 고양이에게 말을 걸어요.</p>`, `tale:${asks[0].id}`);
  const okHtml = !myTales.ok.length ? '' : card(true, '고양이 이야기', `${myTales.ok.length} / ${TALES.length}`, `<ul class="quest-steps">${myTales.ok.map((id) => `<li class="ok">✔ ${catName(TALE_BY_ID[id])} · ${taleTitle(id)}</li>`).join('')}</ul>`);
  const talesHtml = taleCards + askHtml + okHtml;
  // 일일 퀘스트는 이 창에 없다: 오른쪽 일일 단추의 창 (renderDaily)
  // 진행중 / 완료 탭: 카드를 한 번 그린 뒤 done 표시로 나눈다
  const box = document.createElement('div');
  // 메인 퀘스트 내역: 고양이에게 알려 주기까지 마친 장마다 한 칸, 최근 장이 위로 (완료 탭)
  // 단계는 '나중에 할래요'로 넘긴 것도 있어 '했다'(✔)고 하지 않고 거쳐 온 단계로만 보인다
  const chHtml = MAIN.slice(0, Math.max(0, mtSaved) >> 1).map((ch, k) => card(true, `${k + 1}장 · ${ch.title}`, `${CATS.find((c) => c.coat === MAIN_QUEST[k].cat)?.name ?? ''}의 부탁`,
    `<p class="q-tale">${ch.intro}</p><details class="done-fold" data-ch="${k}"${questChOpen.has(k) ? ' open' : ''}><summary>거쳐 온 단계 ${ch.steps.length}</summary><ul class="quest-steps">${ch.steps.map((st) => `<li>· ${st.title}</li>`).join('')}</ul></details>`)).reverse().join('');
  const mainCards = tutDone ? mainHtml + chHtml + tutHtml : tutHtml; // 튜토리얼 중에는 메인 퀘스트를 숨김
  box.innerHTML = `<div>${mainCards}</div><div>${talesHtml}${mercHtml}${homeHtml}${skillHtml}${jobHtml}${activeHtml}${job2Html}${skill2Html}${skill3Html}${passiveHtml}</div>`;
  const [mainBox, subBox] = box.children;
  const cards = [...mainBox.children, ...subBox.children];
  const doneCards = cards.filter((c) => c.classList.contains('done'));
  const lockCards = cards.filter((c) => c.querySelector('[data-lock]')); // 아직 안 열린 퀘스트: 맨 아래에 접어 둔다
  const doingCards = cards.filter((c) => !c.classList.contains('done') && !lockCards.includes(c));
  const tabCards = questTab === 'done' ? doneCards : doingCards;
  const inKind = (c) => c.parentNode === (questKind === 'sub' ? subBox : mainBox);
  const shown = tabCards.filter(inKind);
  const locked = questTab === 'done' ? [] : lockCards.filter(inKind);
  const subList = questTab !== 'done' && questKind === 'sub' && tutDone && xpPace(mqStep, lv) === 1 ? subListHtml() : '';
  const none = questTab === 'done' ? '아직 완료한 퀘스트가 없어요.' : '지금 진행 중인 퀘스트가 없어요.';
  questPanel.innerHTML = `<h3>퀘스트 <small>(J)</small></h3><div class="shop-tabs">`
    + `<button type="button" data-quest-tab="doing" class="${questTab === 'done' ? '' : 'on'}">진행중 ${doingCards.length}</button>`
    + `<button type="button" data-quest-tab="done" class="${questTab === 'done' ? 'on' : ''}">완료 ${doneCards.length}</button></div>`
    + `<div class="shop-tabs tool-tabs">${[['main', '메인 퀘스트', mainBox], ['sub', '서브 퀘스트', subBox]].map(([k, name, b]) => `<button type="button" data-quest-kind="${k}" class="${questKind === k ? 'on' : ''}">${name} ${tabCards.filter((c) => c.parentNode === b).length}</button>`).join('')}</div>`
    + (subList && `<div class="quest-card">${subList}</div>`)
    + (shown.length ? shown.map((c) => c.outerHTML).join('') : subList ? '' : `<p class="inv-help">${none}</p>`)
    + (locked.length ? `<details class="quest-lock"${questLockOpen ? ' open' : ''}><summary>잠긴 퀘스트 ${locked.length}</summary>${locked.map((c) => c.outerHTML).join('')}</details>` : '');
  const lk = questPanel.querySelector('.quest-lock');
  if (lk) lk.ontoggle = () => { questLockOpen = lk.open; };
  for (const d of questPanel.querySelectorAll('[data-ch]')) d.ontoggle = () => { if (d.open) questChOpen.add(Number(d.dataset.ch)); else questChOpen.delete(Number(d.dataset.ch)); };
  for (const b of questPanel.querySelectorAll('[data-quest-tab]')) b.onclick = () => { questTab = b.dataset.questTab; renderQuests(); };
  for (const b of questPanel.querySelectorAll('[data-quest-kind]')) b.onclick = () => { questKind = b.dataset.questKind; renderQuests(); };
  const again = questPanel.querySelector('[data-tut-again]');
  if (again) again.onclick = () => { tutSkipped = false; store.set(sessionStorage, 'tutSkip', '0'); renderTut(); renderQuests(); };
  const sso = questPanel.querySelector('[data-strike-slot]'); // 강타 퀘스트: 스킬 창을 열고 키 고르기까지 펼친다
  if (sso) sso.onclick = () => { if (skillPanel.classList.contains('hidden')) toggleSkillPanel(); slotPick = 'strike'; renderSkills(); };
  const j2o = questPanel.querySelector('[data-job2-open]');
  if (j2o) j2o.onclick = pickMyJob2;
  for (const b of questPanel.querySelectorAll('[data-job2-quit]')) {
    b.onclick = () => {
      const a = b.dataset.job2Quit;
      if (a === 'yes') room?.send('job2Quit');
      job2QuitAsk = a === 'ask';
      renderQuests();
    };
  }
  const jp = questPanel.querySelector('[data-job-pick]');
  if (jp) jp.onclick = pickMyJob;
  for (const b of questPanel.querySelectorAll('[data-guide]')) b.onclick = () => setGuide(guideQuest === b.dataset.guide ? '' : b.dataset.guide);
}
// 직업 고르기 · 2차 직업 고르기 (훈련소 접수대 · 훈련소가 아직 없는 마을은 퀘스트 창)
const pickMyJob = () => openJobPick({ name: myPName(), look: myLook(), onPick: (j) => { toast(`${JOBS[j].name}의 길! 작업대에서 ${JOB_INFO[j].obj} 만들어 전직해요`); guideWait = 0; renderQuests(); renderShop(); renderTut(); } });
const pickMyJob2 = () => openJob2Pick({ look: myLook(), ids: job2Options(myJob), onPick: (k) => room?.send('job2Pick', k) });

// ── 길 안내 (튜토리얼 카드·퀘스트 창에서 켬): 켜 둔 퀘스트에서 지금 할 일이 있는 곳을 캐릭터 둘레 노란 화살표로 가리킨다 (client/src/guide.js) ──
// guideQuest: 'tut' · 'main' · 'home' · 'strike' · 'job' · 'active' · 'passive' · 'job2'(훈련소에서 받고 길을 고를 때까지) · 'skill2'(Lv 35 2차 직업 스킬) 또는 '' (꺼짐). 이 기기에 기억한다
// 켜 둔 퀘스트를 다 깨면 다음으로 할 수 있는 퀘스트로 저절로 넘어간다 (QUEST_ORDER 차례)
const QUEST_ORDER = ['tut', 'main', 'home', 'strike', 'job', 'active', 'passive', 'job2', 'skill2', 'skill3']; // skill3: Lv 40 스킬 퀘스트
// 길 안내 이름의 퀘스트를 아직 훈련소에서 안 받았나 (열렸는데 받지 않음): 훈련소로 안내한다
function notTaken(key) { const id = { strike: 'strike', job: 'job', active: jobActive(myJob), passive: myPassive(), job2: 'job2', skill2: job2Active(myJ2), skill3: job2Final(myJ2) }[key]; return !!id && !myTq.includes(id) && trainQuests({ lv: levelOf(myXp).lv, job: myJob, j2: myJ2, sk: mySkills, qd: myQd }).includes(id); }
function trainOn() { return buildLevel(villageBuild, 'training') >= 1; } // 훈련소가 섰나
// 전직 퀘스트('job' · 'job2')를 받았지만 아직 직업을 안 골랐나: 훈련소에 가서 골라야 한다 (훈련소가 없는 마을은 퀘스트 창에서 고르니 false)
function needPick(key) {
  if (!trainOn() || !myTq.includes(key)) return false;
  const lv = levelOf(myXp).lv;
  return key === 'job' ? !myJob && lv >= JOB_LEVEL && !jobPick() : key === 'job2' && !myJq && job2Open(myJob, lv, myJ2);
}
function pickWhere() { return trainOn() ? '훈련소에서' : '퀘스트 창에서'; } // 직업을 고르는 곳 (안내 글)
let guideQuest = store.get(localStorage, 'guideQuest') ?? '';
if (!QUEST_ORDER.includes(guideQuest) && !TALE_BY_ID[guideQuest.slice(5)]) guideQuest = ''; // 고양이 이야기는 'tale:이야기 id'
const guide = createGuide(scene);
let guideAt = null; // 지금 가리키는 곳 { x, z } (자주 다시 셈하지 않게 guideTick 이 0.3초마다 정한다)
let guideWait = 0;
function setGuide(key) {
  guideQuest = key;
  store.set(localStorage, 'guideQuest', key);
  guideWait = 0;
  tut.guide();
  renderQuests();
  if (key) toast('길 안내를 켰어요. 캐릭터 둘레의 노란 화살표를 따라가 봐요!');
}
// 그 퀘스트를 지금 하고 있나 (열렸고 아직 다 못 깸)
function questActive(key) {
  const lv = levelOf(myXp).lv;
  if (key.startsWith('tale:')) return !!taleNow(TALE_BY_ID[key.slice(5)]);
  if (notTaken(key) || needPick(key)) return true;
  if (key === 'tut') return tutSaved >= 0 && tutStep < TUT.length;
  if (key === 'main') return tutSaved >= 0 && mqSaved >= 0 && tutStep >= TUT.length && (questNow.say === 'take' || questNow.say === 'done' || (mqStep < MAIN_FLAT.length && (mainLock(mqStep, tutCtx()) !== 'j2' || tutCtx().toTrain))); // 2차 전직을 기다릴 때는 훈련소에 갈 일이 없으면 가리킬 곳이 없다
  if (key === 'strike') return lv >= SKILLS.strike.lv && !mySkills.includes('strike');
  if (key === 'job') return lv >= JOB_LEVEL && !myJob && !!jobPick(); // 직업을 골라야 작업대로 안내
  if (key === 'passive') { const pid = myPassive(); return !!pid && lv >= SKILLS[pid].lv; }
  if (key === 'active' || key === 'skill2') { const aid = key === 'active' ? jobActive(myJob) : job2Active(myJ2); return !!aid && lv >= SKILLS[aid].lv && !mySkills.includes(aid); }
  if (key === 'skill3') return !!lv40Open(myJ2, lv, mySkills, myQd);
  if (key === 'home') { const h = homeList.get(myLot)?.home; return !!h && homeQuestOpen(h) && HOME_QUESTS.some((q, i) => !(myHq & (1 << i)) && !q.done(h)); }
  return false;
}
// 가장 가까운 것: 같은 곳(마을·들판)은 곧장, 다른 곳은 포탈까지 + 건너편 포탈에서 거기까지로 잰다
const sideOf = (x, z) => inField(x, z);
function trip(x, z) {
  if (sideOf(x, z) === sideOf(me.x, me.z)) return Math.hypot(x - me.x, z - me.z);
  const [a, b] = onField ? [PORTALS[1], PORTALS[0]] : [PORTALS[0], PORTALS[1]];
  return Math.hypot(a.x - me.x, a.z - me.z) + Math.hypot(x - b.x, z - b.z);
}
function nearest(list, ok = () => true) {
  let best = null;
  let bd = Infinity;
  list.forEach((p, i) => {
    if (!ok(p, i)) return;
    const d = trip(p.x, p.z);
    if (d < bd) { bd = d; best = p; }
  });
  return best && { x: best.x, z: best.z };
}
const ALL_MOBS = [...VILLAGE_MOBS, ...FIELD_MOBS];
const FAR_MOBS = [...FOREST_MOBS, ...SWAMP_MOBS]; // 깊은 숲·안개 늪
const farMobs = () => [...(forestOpen(myDc) ? FOREST_MOBS : []), ...(swampOpen(myDc) ? SWAMP_MOBS : [])]; // 그중 지금 들어갈 수 있는 곳 것만
const nearMob = (lo = 1, hi = 99) => nearest([...ALL_MOBS, ...farMobs(), ...(desertOpen(myDc) ? DESERT_MOBS : []), ...(mountOpen(myDc) ? MOUNT_MOBS : [])], (m) => m.lv >= lo && m.lv <= hi);
function lotDoor() {
  const d = myHome() && doors(myLot, myHome())[0];
  return d && { x: d.out[0], z: d.out[1] };
}
// 안이 있는 건물: 밖이면 앞문, 안이면 쓰는 자리 (계산대·작업대·창구 앞, 없으면 안 문 앞)
function insidePlace(id) {
  const v = VISITS[id];
  if (inRoom !== v.lot) return { x: v.out[0], z: v.out[1] };
  const at = { shop: [SHOP_IN_COUNTER.x - 0.9, SHOP_IN_COUNTER.z], smithy: [SMITHY_BENCH.x, SMITHY_BENCH.z + 1], townhall: [DECOR_BENCH.x, DECOR_BENCH.z + 0.9], workshop: [WORKSHOP_BENCH.x, WORKSHOP_BENCH.z + 1], seed: [FLOWER_COUNTER.x, FLOWER_COUNTER.z + 1], pharmacy: [PHARM_BENCH.x, PHARM_BENCH.z + 1], forge: [FORGE_BENCH.x, FORGE_BENCH.z + 1], cafe: [CAFE_COUNTER.x, CAFE_COUNTER.z + 1.2], gacha: [GACHA_COUNTER.x, GACHA_COUNTER.z + 1.1], training: [TRAIN_BENCH.x, TRAIN_BENCH.z + 1], mercs: [MERC_BENCH.x, MERC_BENCH.z + 1], magetower: [MAGIC_BENCH.x, MAGIC_BENCH.z + 1], museum: [MUSEUM_DESK.x, MUSEUM_DESK.z + 1], ranch: [RANCH_COUNTER.x, RANCH_COUNTER.z + 1], orchard: [ORCHARD_COUNTER.x, ORCHARD_COUNTER.z + 1], salon: [SALON_CHAIRS[0][0] - 0.7, SALON_CHAIRS[0][1]] }[id] ?? v.in;
  return { x: at[0], z: at[1] };
}
// 이름 → 자리 (shop.js TUT 의 go 와 퀘스트별 할 일)
function guidePlace(key) {
  if (!key) return null;
  if (key.startsWith('sign:') && SIGNS_GONE.has(key.slice(5)) && VISITS[key.slice(5)]) return insidePlace(key.slice(5)); // 표지판을 치운 건물: 안으로 (마을 게시판은 표지판 자리 = 게시판 앞)
  if (key.startsWith('sign:')) { const g = signOf(key.slice(5)); return g && { x: g.x + g.nx * 0.8, z: g.z + g.nz * 0.8 }; }
  if (key === 'workbench') return buildLevel(villageBuild, 'smithy') >= 1 ? insidePlace('smithy') : guidePlace('sign:smithy');
  if (key === 'forge') return buildLevel(villageBuild, 'forge') >= 1 ? insidePlace('forge') : guidePlace('sign:forge');
  if (key === 'cafe') return buildLevel(villageBuild, 'cafe') >= 1 ? insidePlace('cafe') : guidePlace('sign:cafe');
  if (key === 'flowerShop') return buildLevel(villageBuild, 'seed') >= 1 ? insidePlace('seed') : guidePlace('sign:seed');
  if (key === 'pharm') return buildLevel(villageBuild, 'pharmacy') >= 1 ? insidePlace('pharmacy') : guidePlace('sign:pharmacy');
  if (key === 'merc') { const q = mercs.quest(); if (q && q.h < q.n) return null; const at = mercs.quester(me.x, me.z); return at.g === 'office' ? insidePlace('mercs') : { x: at.x, z: at.z }; } // 들판을 도는 용병이 지금 있는 곳 (의뢰를 하는 중이면 가리키지 않는다)
  if (key.startsWith('crew:')) { const at = mercs.where(key.slice(5).split(','), me.x, me.z); return at && (at.g === 'office' ? insidePlace('mercs') : { x: at.x, z: at.z }); } // 메인 퀘스트에서 만날 용병이 지금 있는 곳
  if (key === 'spring') return { x: FOREST_SPRINGS[0].x, z: FOREST_SPRINGS[0].z }; // 깊은 숲 이끼 샘
  if (key === 'magetower') return buildLevel(villageBuild, 'magetower') >= 1 ? insidePlace('magetower') : guidePlace('sign:magetower');
  if (key === 'training') return buildLevel(villageBuild, 'training') >= 1 ? insidePlace('training') : guidePlace('sign:training');
  if (key === 'counter') return insidePlace('shop'); // 상점 앞문 → 안 계산대
  if (key === 'store') return { x: STORE.x, z: STORE.z + 1 };
  if (key === 'townBench') return insidePlace('townhall');
  if (key === 'furnBench') return buildLevel(villageBuild, 'workshop') >= 1 ? insidePlace('workshop') : guidePlace('sign:workshop'); // 가구 공방 큰 문 → 안 공방 작업대
  if (key === 'tree') return nearest(WORLD.trees, (t, i) => !TREES_DOWN.has(i));
  if (key === 'oak') return nearest(WORLD.trees, (t, i) => treeWoodKind(i) === 'oak' && !TREES_DOWN.has(i)); // 참나무
  if (key.startsWith('mob:')) return nearest([...FIELD_MOBS, ...FAR_MOBS, ...DESERT_MOBS, ...MOUNT_MOBS], (m) => m.kind === key.slice(4)); // 그 몬스터가 사는 곳 (사냥 단계 · 심부름 재료). 마을 둘레의 약한 것은 가리키지 않는다
  if (key === 'rock') return nearest(WORLD.rocks, (r, i) => !ROCKS_GONE.has(i));
  // 채집 자리 (WORLD.flowers: 꽃 · m 이 붙은 숲 버섯 · 늪 풀). 꺾여서 다시 피기를 기다리는 자리는 뺀다
  if (key === 'flower') return nearest(WORLD.flowers, (f, i) => !f.m && !FLOWERS_GONE.has(i));
  if (key === 'mushroom') return nearest(WORLD.flowers, (f, i) => !!f.m && !MUSH_BY_ID[f.m]?.swamp && !MUSH_BY_ID[f.m]?.desert && !MUSH_BY_ID[f.m]?.mount && !FLOWERS_GONE.has(i));
  if (key.startsWith('mush:')) return nearest(WORLD.flowers, (f, i) => f.m === key.slice(5) && !FLOWERS_GONE.has(i)); // 그 버섯만 (심부름)
  if (key === 'reed') return nearest(WORLD.flowers, (f, i) => !!MUSH_BY_ID[f.m]?.swamp && !FLOWERS_GONE.has(i));
  if (key === 'fossil') return room ? nearest([...room.state.fossils.values()].map((f) => ({ x: fromCm(f.x), z: fromCm(f.z) })).filter((f) => !inDesert(f.x, f.z) && !inMount(f.x, f.z))) : null; // 땅의 콩 모양 자국
  if (key === 'monster') { const lv = levelOf(myXp).lv; return nearMob(1, Math.max(3, lv + 2)); }
  if (key === 'hunt') { const lv = levelOf(myXp).lv; return nearMob(Math.max(1, lv - 2), Math.max(3, lv + 2)); } // 'Lv N 되기': 내 레벨 둘레 몬스터
  if (key === 'boss') return { x: FIELD_BOSS.x, z: FIELD_BOSS.z };
  if (key.startsWith('boss:')) { const b = [...FOREST_BOSSES, ...SWAMP_BOSSES, ...DESERT_BOSSES, ...MOUNT_BOSSES].find((x) => x.id === key.slice(5)); return b && { x: b.x, z: b.z }; } // 숲·늪 필드보스
  if (key.startsWith('dgGate:')) { const k = Number(key.slice(7)); return (k > 0 && !forestOpen(myDc)) || (DUNGEONS[k].gate.map === 'swamp' && !swampOpen(myDc)) || (DUNGEONS[k].gate.map === 'desert' && !desertOpen(myDc)) || (DUNGEONS[k].gate.map === 'mount' && !mountOpen(myDc)) ? null : { x: dgGateOf(k).x, z: dgGateOf(k).z }; } // 던전 포탈 (그 사냥터가 열려야)
  if (key === 'forestGate' || key === 'swampGate' || key === 'desertGate' || key === 'mountGate') return { x: PORTALS[0].x, z: PORTALS[0].z }; // 마을 사냥터 포탈에서 고른다
  if (key.startsWith('snow:')) { const s = MOUNT_SPOTS[key.slice(5)]; return { x: s.x, z: s.z }; } // 설산에서 찾아가는 곳
  if (key.startsWith('sand:')) { const s = DESERT_SPOTS[key.slice(5)]; return { x: s.x, z: s.z }; } // 사막에서 찾아가는 곳
  if (key === 'friend') return nearest([...others.values()].map((o) => o.char).filter((c) => !inDungeon(c.x, c.z)));
  if (key === 'myDoor') return myLot ? lotDoor() : null;
  if (key === 'dgGate') return { x: FIELD_DG_GATE.x, z: FIELD_DG_GATE.z }; // 들판 던전 포탈
  if (key === 'homeDesk') return inRoom === HALL_LOT ? { x: HOME_DESK[0], z: HOME_DESK[1] } : insidePlace('townhall'); // 마을회관 창구
  if (key === 'cabin') return myHome()?.at ? lotDoor() : myHome()?.kit ? { x: -44, z: 7 } : guidePlace('homeDesk'); // 키트가 있으면 주택 마을로, 없으면 창구로
  if (key === 'strike') { const q = SKILL_QUESTS.strike; return ownTools.includes(q.need) ? nearMob(1, levelOf(myXp).lv) : guidePlace('workbench'); }
  return null;
}
// 고양이 이야기에서 지금 가야 할 곳: 부탁을 듣거나 알릴 차례면 그 고양이, 아니면 할 일이 있는 곳
function talePlace(t) {
  if (taleNow(t) !== 'do') return questCatAt(taleCat(t));
  const st = t.steps[myTales.q[t.id][0]];
  if (st.meet) return questCatAt(CATS.findIndex((c) => c.coat === st.meet));
  const mob = (kinds) => nearest([...ALL_MOBS, ...FAR_MOBS, ...DESERT_MOBS, ...MOUNT_MOBS], (m) => kinds.includes(m.kind) && (!st.g || GROUNDS[st.g].in(m.x, m.z)));
  if (st.go) return { x: st.go[0], z: st.go[1] };
  if (st.kinds) return mob(st.kinds);
  if (st.give) { // 아직 모자란 것: 부산물은 그 몬스터, 과일은 과일나무
    const id = Object.keys(st.give).find((k) => (bag.get(k) ?? 0) < st.give[k]);
    return LOOT_BY_ID[id] ? mob([LOOT_BY_ID[id].mon]) : nearest(WORLD.fruitTrees.filter((i, k) => WORLD.fruitKinds[k] === id && !TREES_DOWN.has(i)).map((i) => WORLD.trees[i]));
  }
  if (st.act === 'mine') return nearest(WORLD.rocks, (o, i) => !ROCKS_GONE.has(i) && (!st.g || GROUNDS[st.g].in(o.x, o.z)));
  if (st.act === 'flower') return st.g === 'field' ? null : guidePlace('mushroom'); // 들판 꽃은 어디에나 핀다
  if (st.act === 'fish') return st.g === 'swamp' ? nearest(SWAMP_MAP.pools) : st.g ? guidePlace('spring') : null;
  return null;
}
const swampWay = () => (swampOpen(myDc) ? null : guidePlace('dgGate:1')); // 안개 늪에서 할 일인데 아직 닫혀 있으면 여는 곳(엄마곰의 굴)으로
// Lv 40 스킬 퀘스트에서 지금 가야 할 곳: 말을 걸 차례면 그 고양이, 보스 단계면 그 필드보스, 아니면 가까운 깊은 곳 몬스터 (사막은 열렸을 때만)
function lv40Place() {
  const id = lv40Now(), st = countStep(), q = LV40_QUESTS[id];
  if (!q || !st) return null;
  if (st.by === 'talk' || st.by === 'show') return myJn && st.by === 'show' ? (needsMob(id) ? nearMob() : null) : questCatAt(CATS.findIndex((c) => c.coat === q.cat));
  if (st.by === 'boss') { const b = [...FOREST_BOSSES, ...SWAMP_BOSSES].find((x) => x.kind === st.mon); return swampWay() ?? (b ? { x: b.x, z: b.z } : null); }
  const kinds = st.kinds ?? LV40_KINDS;
  return swampWay() ?? nearest([...FAR_MOBS, ...(desertOpen(myDc) ? DESERT_MOBS : [])], (m) => kinds.includes(m.kind));
}
// 켜 둔 퀘스트에서 지금 가야 할 곳 (월드 자리, 포탈을 건너야 하면 포탈)
function guideTarget() {
  if (tutSaved < 0) return null; // 아직 서버에서 내 정보를 다 못 받았다
  if (!questActive(guideQuest)) { // 다 깼으면 다음 퀘스트로
    const next = QUEST_ORDER.find(questActive);
    if (!next) return null;
    guideQuest = next;
    store.set(localStorage, 'guideQuest', next);
    tut.guide();
    renderQuests();
  }
  if (inRoom || onRace || onArena || inDungeon(me.x, me.z)) return null; // 집 안·경주장·대결장·던전에서는 가리키지 않는다
  let at = null;
  if (guideQuest === 'tut') at = guidePlace(tutGo(tutStep, tutCtx()));
  else if (guideQuest === 'main') at = questNow.hide ? null : questNow.say === 'take' || questNow.say === 'done' || (questNow.say === 'talk' && questNow.ready) ? questCatAt() : guidePlace(mainGo(mqStep, tutCtx()));
  else if (guideQuest.startsWith('tale:')) at = talePlace(TALE_BY_ID[guideQuest.slice(5)]);
  else if (notTaken(guideQuest) || needPick(guideQuest)) at = guidePlace('training');
  else if (guideQuest === 'strike') at = guidePlace('strike');
  else if (guideQuest === 'job') at = guidePlace('workbench');
  else if (guideQuest === 'active') { const st = ACTIVE_QUEST.steps[activeStep(myActiveKills) - 1]; at = st.mon ? nearMob(st.mon[0], st.mon[1]) : guidePlace('boss'); }
  else if (guideQuest === 'skill3') at = lv40Place();
  else if (guideQuest === 'skill2') { const st = countStep(), lv = levelOf(myXp).lv; at = nearest(farMobs(), (m) => (st?.kinds ? st.kinds.includes(m.kind) : m.lv <= lv + 2)) ?? (st?.kinds ? swampWay() : null); } // 숲·늪 몬스터만 센다
  else if (guideQuest === 'passive') {
    const q = SKILL_QUESTS[myPassive()];
    at = !q ? null : q.mon ? nearMob(q.mon[0], q.mon[1]) : onField ? null : { x: FIELD.x, z: FIELD.z }; // 달리기·마나 퀘스트는 들판으로만
  } else if (guideQuest === 'home') at = guidePlace('myDoor');
  if (!at) return null;
  // 사냥터끼리는 포탈이 없다: 다른 곳으로 가려면 지금 있는 사냥터 입구의 '마을' 포탈로 나가고, 마을에서는 사냥터 포탈에서 고른다
  const areaOf = (x, z) => (inForest(x, z) ? 'forest' : inSwamp(x, z) ? 'swamp' : inDesert(x, z) ? 'desert' : inMount(x, z) ? 'mount' : inField(x, z) ? 'field' : 'village');
  const here = onForest ? 'forest' : onSwamp ? 'swamp' : onDesert ? 'desert' : onMount ? 'mount' : onField ? 'field' : 'village';
  if (areaOf(at.x, at.z) === 'swamp') at = swampWay() ?? at; // 늪이 닫혀 있으면 여는 곳으로
  if (areaOf(at.x, at.z) !== here) { const p = { village: PORTALS[0], field: PORTALS[1], forest: FOREST_GATE, swamp: SWAMP_GATE, desert: DESERT_GATE, mount: MOUNT_GATE }[here]; return { x: p.x, z: p.z }; }
  return at;
}
// 메인 퀘스트를 맡은 고양이가 있는 곳: 건물 안이면 그 건물 앞문, 낮잠 중이면 깨서 나올 문 앞
function questCatAt(who = questNow.who) {
  const cat = catNpcs.cats[who];
  if (!cat) return null;
  const { x, z } = cat.char;
  if (catNpcs.asleep(who)) return catNpcs.wakeAt(who);
  const v = VISITS[visitOf(roomAt(x, z))];
  return v ? { x: v.out[0], z: v.out[1] } : { x, z };
}
// 그 고양이 머리 위 표시 (내 화면에만): ! 받을 부탁이 있다 · … 하는 중 · ? 다 했으니 알려 주기 (말을 거는 단계면 ! 말 걸기 · … 심부름 재료를 모으는 중 · ? 건네주기). 자고 있으면 깨어날 때까지 5초마다 깨운다 (마을에 있을 때만)
const questMark = makeQuestMark();
let questMarkOn = null; // 표시를 단 고양이 캐릭터
let wakeT = 0;
const FOUND_NEAR = 5; // 찾는 고양이의 표시가 뜨는 거리 (m)
function questMarkTick(dt) {
  const cat = questNow.say && me && !local.talk ? catNpcs.cats[questNow.who]?.char : null;
  const char = cat && (!questNow.hide || Math.hypot(cat.x - me.x, cat.z - me.z) < FOUND_NEAR) ? cat : null; // 찾는 고양이는 가까이 가야 표시가 뜬다
  if (questMarkOn !== char) {
    if (questMarkOn) { questMarkOn.titleLift = 0; questMark.removeFromParent(); }
    questMarkOn = char;
    if (char) { char.titleLift = MARK_LIFT; char.root.add(questMark); } // 말풍선은 표시 위로
  }
  if (char) {
    setQuestMark(questMark, questNow.mark);
    floatQuestMark(questMark, char.label);
  }
  if (cat && (wakeT -= dt) <= 0 && questNow.mark !== 'do' && !onField && catNpcs.asleep(questNow.who)) { wakeT = 5; room?.send('catGreet', [questNow.who, 'wake']); }
}
// 고양이 이야기로 말할 차례인 고양이들의 머리 위 표시 (메인 퀘스트 고양이는 위의 것이 맡는다) · 가 볼 곳에 왔는지도 여기서 본다
const taleMarks = new Map(); // 고양이 번호 → { label, char, say }
const taleSeen = new Map(); // 이야기 id → 지난번 할 말 (새 부탁·다 함 알림)
// 지금 할 이야기가 있는 고양이면 몇 m 더 가까운 것으로 칠지 (머리 위에 표시가 떠 있을 때만 · 하는 중인 부탁은 뺀다): 몰려 있을 때 먼저 말을 걸게 된다. 메인 퀘스트가 고양이 이야기보다 앞선다
const catWaiting = (i) => (questNow.who === i && questMarkOn && questNow.mark !== 'do' ? 2.5 : (taleMarks.get(i)?.say ?? 'do') !== 'do' ? 1 : 0);
let taleT = 0;
function taleTick(dt) {
  if ((taleT -= dt) <= 0 && me && talesIn && mqSaved >= 0) {
    taleT = 0.5;
    const want = new Map(), fresh = [], meets = []; // meets: [이야기, 찾아갈 고양이 번호]
    let changed = false;
    for (const t of TALES) {
      const say = taleNow(t), was = taleSeen.get(t.id), i = taleCat(t);
      if (say) want.set(i, say);
      if (say !== was) {
        changed = true;
        if (say === 'take' && was !== undefined) fresh.push(t); // 들어오자마자는 알리지 않는다
        if (say === 'done' && was === 'do') toast(`「${taleTitle(t.id)}」 부탁을 다 했어요! ${catName(t)}에게 알려 줘요`);
        taleSeen.set(t.id, say);
      }
      const st = say === 'do' ? t.steps[myTales.q[t.id][0]] : null, go = st?.go;
      if (st?.meet) meets.push([t, CATS.findIndex((c) => c.coat === st.meet)]);
      if (go && Math.hypot(me.x - go[0], me.z - go[1]) < go[2] - 1) room?.send('taleGo', t.id);
      // 자고 있으면 깨운다: 길 안내를 켰거나 가까이 왔을 때만 (모두의 고양이라 함부로 깨우지 않는다)
      if ((say === 'take' || say === 'done') && !onField && catNpcs.asleep(i) && performance.now() > taleWakeAt && (guideQuest === `tale:${t.id}` || Math.hypot(catNpcs.cats[i].char.x - me.x, catNpcs.cats[i].char.z - me.z) < 12)) { taleWakeAt = performance.now() + 5000; room?.send('catGreet', [i, 'wake']); }
    }
    for (const [t, k] of meets) { // 찾아갈 고양이: 제 부탁보다 이 표시가 앞선다 · 자고 있으면 같은 때에 깨운다
      want.set(k, 'take');
      if (!onField && catNpcs.asleep(k) && performance.now() > taleWakeAt && (guideQuest === `tale:${t.id}` || Math.hypot(catNpcs.cats[k].char.x - me.x, catNpcs.cats[k].char.z - me.z) < 12)) { taleWakeAt = performance.now() + 5000; room?.send('catGreet', [k, 'wake']); }
    }
    { // Lv 40 스킬 퀘스트에서 말을 걸 차례인 고양이: 머리 위에 표시를 띄우고, 자고 있으면 깨운다 (그 단계는 말 걸기가 전부라 메인 퀘스트처럼 길 안내를 안 켜도 깨운다)
      const q = LV40_QUESTS[lv40Now()], st = countStep(), k = q && (st?.by === 'talk' || (st?.by === 'show' && !myJn)) ? CATS.findIndex((c) => c.coat === q.cat) : -1;
      if (k >= 0) {
        if (!want.has(k)) want.set(k, st.by === 'talk' ? 'take' : 'done');
        if (!onField && catNpcs.asleep(k) && performance.now() > taleWakeAt) { taleWakeAt = performance.now() + 5000; room?.send('catGreet', [k, 'wake']); }
      }
    }
    if (fresh.length) questPopup(fresh.length > 1 ? `고양이의 부탁 ${fresh.length}개` : `${catName(fresh[0])}의 부탁 「${taleTitle(fresh[0].id)}」`);
    if (changed) renderQuests();
    for (const i of new Set([...taleMarks.keys(), ...want.keys()])) {
      const char = catNpcs.cats[i]?.char, say = want.get(i);
      const on = !!say && !!char && i !== questNow.who && local.talk?.cat !== i;
      let m = taleMarks.get(i);
      if (!on) { if (m) { if (questMarkOn !== m.char) m.char.titleLift = 0; m.label.removeFromParent(); taleMarks.delete(i); } continue; }
      if (!m) { m = { label: makeQuestMark(), char, say: '' }; taleMarks.set(i, m); char.titleLift = MARK_LIFT; char.root.add(m.label); }
      if (m.say !== say) { m.say = say; setQuestMark(m.label, say); }
    }
  }
  for (const m of taleMarks.values()) floatQuestMark(m.label, m.char.label);
}
let taleWakeAt = 0;
function guideTick(dt) {
  if (!me || !guideQuest || local.talk || !villageBuild) { guide.hide(); return; } // 마을 소식(village)이 오기 전에는 건물을 못 따진다
  if ((guideWait -= dt) <= 0) { guideWait = 0.3; guideAt = guideTarget(); }
  guide.update(me, guideAt, dt);
}

// ── 내 정보 (P): 레벨·직업·스텟·능력치·생활 기록. 스텟과 능력치는 레벨(과 직업)로 계산한 값 ──
const infoPanel = $id('info-panel');
const JOB_ICON = { warrior: ei('🗡'), archer: ei('🏹'), mage: ei('🪄'), thief: ei('🥷'), healer: toolSvg('woodCross') };
// 처음 열면 간단히 (스텟 · 최대 HP·MP · 공격력 · 방어력), '세부정보 보기'를 누르면 지금까지처럼 모두 (P 로 다시 열면 간단히로 돌아간다)
let infoDetail = false;
infoPanel.addEventListener('click', (e) => {
  if (!e.target.closest('.info-more')) return;
  infoDetail = !infoDetail;
  renderInfo();
});
function renderInfo() {
  if (infoPanel.classList.contains('hidden')) return;
  const { lv, xp, need } = levelOf(myXp);
  const job = JOBS[myJob];
  const st = addStats(statsOf(lv, myJob), statAdd()); // 축원·성령 축복으로 오른 만큼도 함께
  const row = (k, v) => `<div class="info-row"><span>${k}</span><b>${v}</b></div>`;
  const pct = (v) => `${Math.round(v * 1000) / 10}%`;
  const tag = (k) => (k === job.main ? '<span class="tag">주</span>' : k === job.sub ? '<span class="tag sub">부</span>' : '');
  // 입은 방어구: 이름(효과) 한 줄씩 + 세트 효과 (세부정보에서만, 안 입었으면 줄이 없다)
  const arm = armorBonus(myWorn, myEn, magicResist(myMg));
  const armDef = arm.def ? ` <small>(방어구 +${arm.def})</small>` : '';
  const armRow = () => (!myWorn.length ? '' : row('방어구', [...myWorn.map((id) => `${myEn[id] ? `+${myEn[id]} ` : ''}${ARMOR_BY_ID[id].name} <small>(${armorText(ARMOR_BY_ID[id])}${myMg[id] ? ` · 부여한 ${magicLabel(myMg[id])}` : ''})</small>`), ...(arm.set ? [`${ARMOR_TIERS[arm.set].name} 세트 <small>(${armorText(ARMOR_TIERS[arm.set].set)})</small>`] : [])].join('<br>')));
  const caught = (list) => { const got = list.filter((f) => dex.get(f.id) > 0); return `${got.reduce((n, f) => n + dex.get(f.id), 0)}마리 (${got.length}/${list.length}종)`; };
  infoPanel.innerHTML = `<h3>내 정보 <small>(U)</small></h3>
    <div class="who">${room?.state.players.get(room.sessionId)?.name ?? ''} <small>Lv ${lv} · ${jobTitle(myJob, myJ2)}</small></div>
    ${row('경험치', `${xp} / ${need}`)}
    ${myJob ? '' : lv >= JOB_LEVEL ? `<p class="note">전직 퀘스트: ${notTaken('job') ? '훈련소에서 퀘스트를 받아 직업을 고르고 ' : needPick('job') ? '훈련소에서 직업을 고르고 ' : ''}작업대에서 직업 무기를 만들면 그 직업이 돼요.<br>전직한 뒤에는 마을회관에서 돈을 내고 바꿀 수 있어요.<br>전직하면 그 직업 스킬(강베기·관통 화살·명상·올려베기·힐)을 배워요. 몽둥이와 강타는 그대로 써요.</p>
      <div class="job-pick">${Object.entries(JOBS).filter(([, j]) => j.main).map(([k, j]) => `<button type="button" disabled>${JOB_ICON[k]} ${j.name} · ${WEAPON_NAMES[j.weapon]}<small>${STAT_NAMES[j.main]}·${STAT_NAMES[j.sub]}</small></button>`).join('')}</div>`
    : `<p class="inv-help">Lv ${JOB_LEVEL}에 전직 퀘스트가 열려요</p>`}
    <h4>스텟 <small>(${myJob ? '레벨이 오르면 저절로 올라요' : '모험가는 힘만 올라요'})</small></h4>
    ${Object.entries(STAT_NAMES).map(([k, n]) => row(`${n}${tag(k)}`, st[k])).join('')}
    <h4>능력치</h4>
    ${infoDetail ? '' : `${[job.weapon, JOB2[myJ2]?.tool].filter(Boolean).map((w) => row(`공격력 (${WEAPON_KINDS[w] ?? WEAPON_NAMES[w]})`, atkOf(true, w).toFixed(1))).join('')}
    ${row('방어력', `${ab.def.toFixed(1)}${armDef}`)}${row('명중치', Math.round(ab.acc))}${row('회피치', Math.round(ab.avoid))}
    <button type="button" class="info-more">세부정보 보기</button>`}
    ${infoDetail ? `${row('최대 HP', Math.round(ab.hpMax))}${row('최대 MP', Math.round(ab.mpMax))}${row('HP 회복', `${ab.hpRegen.toFixed(1)} / 초`)}${row('MP 회복', `${ab.mpRegen.toFixed(1)} / 초`)}
    ${[job.weapon, JOB2[myJ2]?.tool].filter(Boolean).map((w) => row(`공격력 (${WEAPON_KINDS[w] ?? WEAPON_NAMES[w]})`, `${atkOf(true, w).toFixed(1)}${weaponAtk(w, myUp) + enhAtk(w, myUp, myEn[w]) ? ` <small>(${toolLabel(w)} +${Math.round((weaponAtk(w, myUp) + enhAtk(w, myUp, myEn[w])) * 10) / 10})</small>` : ''}${WEAPON_MULT[w] !== 1 ? ` <small>(무기 ×${WEAPON_MULT[w]})</small>` : ''}`)).join('')}
    ${row('피해 범위', `${Math.round(atkOf(true, job.weapon) * (1 - ab.spread))} ~ ${Math.round(atkOf(true, job.weapon) * (1 + ab.spread))} <small>(±${Math.round(ab.spread * 100)}%)</small>`)}
    ${row('방어력', `${ab.def.toFixed(1)} <small>(받는 피해 −${Math.round((1 - defCut(ab.def) * ab.hurt) * 100)}%)</small>${armDef}`)}${armRow()}
    ${row('치명타 확률', pct(ab.crit))}${row('치명타 피해', `${ab.critMult.toFixed(2)}배`)}
    ${row('명중치', `${Math.round(ab.acc)} <small>(같은 레벨 보통 몬스터 ${pct(hitRate(ab, lv))} · 잘 피하는 몬스터·높은 레벨이면 낮아져요)</small>`)}${row('회피치', `${Math.round(myAvoid())} <small>(같은 레벨 몬스터 공격 ${pct(dodgeChance(myAvoid(), monAcc(lv)))} 피함 · 높은 레벨이면 낮아져요)</small>`)}${row('다시 구르기까지', `${ab.dodgeCool.toFixed(2)}초`)}
    ${row('패시브', [...ab.passives.map((ps) => `${ps.name} <small>(${ps.effect})</small>`), ...(JOB2[myJ2] ? [`${JOB2[myJ2].trait} <small>(${JOB2[myJ2].traitDesc} · ${JOB2[myJ2].anyWeapon ? '무기 상관없이 늘' : `${eul(WEAPON_KINDS[JOB2[myJ2].tool])} 들고 있을 때`})</small>`] : [])].join('<br>') || `<small>${myJob ? `Lv ${PASSIVE_LV}·25 스킬 퀘스트로 배워요` : `전직한 뒤 Lv ${PASSIVE_LV}·25 스킬 퀘스트로 배워요`}</small>`)}${JOB2[myJ2]?.tool && JOB2[myJ2].traitReady ? row(`공격력 (${WEAPON_KINDS[JOB2[myJ2].tool] ?? WEAPON_NAMES[JOB2[myJ2].tool]})`, `${atkOf(true, JOB2[myJ2].tool).toFixed(1)} <small>(+${weaponAtk(JOB2[myJ2].tool)} · 한 대 ×${WEAPON_MULT[JOB2[myJ2].tool]})</small>`) : ''}
    <h4>속성 공격력 <small>(그 속성 피해 + · 최대 ${Math.round(ELEM_ATK_MAX * 100)}%)</small></h4>
    <div class="info-resist">${Object.entries(myElemAtk()).map(([e, v]) => row(ELEMENTS[e].name, `+${pct(v)}${ab.elemAdd && e !== 'neutral' ? ` <small>+${ab.elemAdd}</small>` : ''}`)).join('')}</div>
    <h4>속성 내성 <small>(그 속성 피해 − · 최대 ${Math.round(RESIST_MAX * 100)}%)</small></h4>
    <div class="info-resist">${Object.entries(ab.resist).map(([e, v]) => row(ELEMENTS[e].name, pct(v))).join('')}</div>
    <h4>생활</h4>
    ${row('낚은 물고기', caught(FISH))}${row('잡은 곤충', caught(BUGS))}
    <button type="button" class="info-more">▲ 간단히 보기</button>` : ''}`;
}

// ── 친구 우클릭: 작은 메뉴(세부 정보 · 파티 초대/가입 신청 · 거래 신청) → 친구 정보 창 (그 친구의 스텟·능력치·장비) ──
// 보이는 친구는 경험치·직업·방어구가 모두 와 있어서 (서버 Player) 내 정보 창과 같은 계산으로 그린다. 파티 일은 client/src/party.js
const peekMenu = document.createElement('div');
peekMenu.id = 'peek-menu';
peekMenu.className = 'card hidden';
document.body.appendChild(peekMenu);
const peekPanel = document.createElement('div');
peekPanel.id = 'peek-panel';
peekPanel.className = 'card hidden';
document.body.appendChild(peekPanel);
let peekSid = null;
const peekFar = new Map(); // 접속 목록에서 고른, 내 화면에 없는 친구 sid → 서버 'peek' 가 보낸 정보
const peekP = (sid) => room?.state.players.get(sid) ?? peekFar.get(sid);
const peekV = new THREE.Vector3();
// 화면 (cx, cy) 를 누른 곳에 서 있는 친구 sid (겹치면 가장 앞 친구). 발과 머리를 화면에 옮겨 그 사이 기둥을 누른 것으로 본다
function pickOther(cx, cy) {
  const r = canvas.getBoundingClientRect();
  const toScreen = (x, y, z) => { peekV.set(x, y, z).project(camera); return [r.left + ((peekV.x + 1) / 2) * r.width, r.top + ((1 - peekV.y) / 2) * r.height, peekV.z]; };
  let best = null;
  let bestZ = Infinity;
  for (const [sid, o] of others) {
    const c = o.char;
    if (!c.root.visible) continue;
    const y = c.root.position.y;
    const [fx, fy, fz] = toScreen(c.x, y, c.z);
    const hy = toScreen(c.x, y + 1.8, c.z)[1];
    const h = fy - hy;
    if (fz > 1 || h <= 0 || fz >= bestZ) continue;
    if (Math.abs(cx - fx) <= Math.max(14, h * 0.3) && cy <= fy + 6 && cy >= hy - 6) { best = sid; bestZ = fz; }
  }
  return best;
}
function renderPeekMenu() {
  const p = peekP(peekSid);
  if (!p) { peekMenu.classList.add('hidden'); return; }
  const a = party.actFor(peekSid);
  const tr = tradeUi.actFor(peekSid);
  peekMenu.innerHTML = `<div class="peek-who">${escHtml(p.name)} <small>${abyss.heroOf(peekSid) ? `지하 Lv ${abyss.heroOf(peekSid).lv} · ${JOBS[abyss.heroOf(peekSid).job]?.name ?? '직업 고르는 중'}` : `Lv ${levelOf(p.xp ?? 0).lv} · ${jobTitle(p.job, p.j2)}`}</small></div>
    <button type="button" data-peek="info">${ei('🔍')} 세부 정보</button>
    <button type="button" data-peek="party"${a.off ? ' disabled' : ''}>${ei('🤝')} ${a.label}</button>
    <button type="button" data-peek="trade"${tr.off ? ' disabled' : ''}>${ICO.trade} ${tr.label}</button>`;
}
let peekAt = 0; // 메뉴를 연 때: 손가락으로 콕 눌러 열면 뒤따라오는 '누름'이 막 뜬 메뉴 단추를 누르지 않게
function openPeekMenu(cx, cy) {
  if (onArena || !room || !me) return;
  peekSid = pickOther(cx, cy);
  if (!peekSid) return;
  peekAt = performance.now();
  party.refresh(); // 그 친구가 어느 파티인지 새로 묻는다 (오면 메뉴를 다시 그린다)
  renderPeekMenu();
  peekMenu.classList.remove('hidden');
  peekMenu.style.left = `${Math.max(8, Math.min(cx, innerWidth - peekMenu.offsetWidth - 8))}px`;
  peekMenu.style.top = `${Math.max(8, Math.min(cy, innerHeight - peekMenu.offsetHeight - 8))}px`;
}
canvas.addEventListener('contextmenu', (e) => openPeekMenu(e.clientX, e.clientY)); // 마우스 오른쪽 단추 (손가락은 콕 누르기: input.js onTap)
addEventListener('pointerdown', (e) => { if (!peekMenu.contains(e.target)) peekMenu.classList.add('hidden'); }, true); // 메뉴 밖을 누르면 닫는다
peekMenu.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-peek]');
  if (!b || b.disabled || performance.now() - peekAt < 400) return;
  peekMenu.classList.add('hidden');
  if (b.dataset.peek === 'info') { peekPanel.classList.remove('hidden'); renderPeek(); }
  else if (b.dataset.peek === 'trade') tradeUi.ask(peekSid);
  else party.act(peekSid, peekP(peekSid)?.name ?? '친구');
});
function renderPeek() {
  if (peekPanel.classList.contains('hidden')) return;
  const p = peekP(peekSid);
  if (!p) { peekPanel.innerHTML = '<h3>친구 정보</h3><p class="inv-help">친구가 멀리 가서 볼 수 없어요</p>'; return; }
  const { lv } = levelOf(p.xp ?? 0);
  const job = JOBS[p.job] ?? JOBS[''];
  const worn = wornList(p.aw ?? '');
  const en = enhOf(p.en);
  const mg = magicOf(p.mg);
  const arm = armorBonus(worn, en, magicResist(mg));
  const up = upList(p.up);
  const st = statsOf(lv, p.job);
  const a = abilitiesOf(st, lv, p.job, String(p.sk ?? '').split(',').filter((k) => SKILLS[k]), p.j2, arm);
  const atk = (w) => ((a.attack[weaponStat(w, p.job)] + weaponAtk(w, up) + enhAtk(w, up, en[w])) * a.dmg * (WEAPON_MULT[w] ?? 1)).toFixed(1);
  const row = (k, v) => `<div class="info-row"><span>${k}</span><b>${v}</b></div>`;
  const pct = (v) => `${Math.round(v * 1000) / 10}%`;
  const tool = TOOLS[p.t] ?? 'none';
  const toolName = up.includes(tool) ? STONE_UP[tool].name : EQUIPMENT[tool]?.label ?? '맨손';
  const toolEl = elBadge(tool === JOB2.exorcist.tool && p.j2 === 'exorcist' && auraOn(p.dg) && knowsSkillOf('lightAura', p.sk ?? '', p.job, lv, p.j2) ? { el: 'light' } : weaponMagic(mg, tool));
  const by = wornBySlot(worn);
  const cell = (icon, badge, title, color) => `<div class="inv-cell ${color ? 'on' : 'empty'}" title="${title}"><i>${icon}</i>${badge ? `<small>${badge}</small>` : ''}${color ? `<b style="background:${color}"></b>` : ''}</div>`;
  peekPanel.innerHTML = `<h3>친구 정보</h3>
    <div class="who">${escHtml(p.name)} <small>Lv ${lv} · ${jobTitle(p.job, p.j2)}</small></div>
    <h4>장비</h4>
    <div class="equip-grid peek-equip">
      <div><p class="inv-label">손에 든 것</p><div class="equip-col">${cell((toolIcon(tool, up) ?? ei('✋')) + toolEl, '', toolName, tool !== 'none' ? '#e9dcc3' : '')}</div></div>
      <div><p class="inv-label">방어구</p><div class="equip-col inv-armor">${Object.entries(ARMOR_SLOTS).map(([slot, s]) => {
    const ar = ARMOR_BY_ID[by[slot]];
    return ar ? cell(armorSvg(ar), s.name, `${ar.name}: ${armorText(ar)}`, ARMOR_TIERS[ar.tier].color) : cell(s.icon, s.name, `${s.name}: 안 입었어요`, '');
  }).join('')}</div></div>
    </div>
    ${row('손에 든 것', toolName)}
    ${row('방어구', worn.length ? [...worn.map((id) => ARMOR_BY_ID[id].name), ...(arm.set ? [`${ARMOR_TIERS[arm.set].name} 세트`] : [])].join('<br>') : '<small>없음</small>')}
    <h4>스텟</h4>
    ${Object.entries(STAT_NAMES).map(([k, n]) => row(n, st[k])).join('')}
    <h4>능력치</h4>
    ${row('최대 HP', Math.round(a.hpMax))}${row('최대 MP', Math.round(a.mpMax))}
    ${[job.weapon, JOB2[p.j2]?.tool].filter(Boolean).map((w) => row(`공격력 (${WEAPON_KINDS[w] ?? WEAPON_NAMES[w]})`, atk(w))).join('')}
    ${row('방어력', a.def.toFixed(1))}${row('명중치', Math.round(a.acc))}${row('회피치', Math.round(a.avoid))}${row('치명타 확률', pct(a.crit))}${row('치명타 피해', `${a.critMult.toFixed(2)}배`)}`;
}

// ── 낚시: 물가에서 G → 던지기 → 물고기가 찌로 다가와 4~5번 톡톡(찌가 까딱) → 덥석(찌가 쏙, 머리 위 ❗) → 바로 G ──
// 톡톡 건드릴 때 누르면 놀라 도망가고, 쏙 들어간 뒤 너무 늦게 누르면 놓친다 (희귀할수록 누를 시간이 짧다)
// 머리 위 느낌표 (덥석 물었을 때)
const alertMark = (() => {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#fffaf0';
  g.strokeStyle = '#4a3525';
  g.lineWidth = 8;
  g.beginPath();
  g.arc(64, 60, 46, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#e2574c';
  g.font = 'bold 76px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('!', 64, 64);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.setScalar(0.7);
  s.renderOrder = 10;
  s.visible = false;
  scene.add(s);
  return s;
})();
// 캐릭터가 바라보는 쪽으로 던진다 (찌가 떨어질 자리가 물이어야 함)
function startFishing() {
  if (!room || !me) return;
  const water = waterAt(me.x + Math.sin(me.targetRot) * BOB_AHEAD, me.z + Math.cos(me.targetRot) * BOB_AHEAD);
  if (!water) { toast('물가에 서서 물 쪽을 바라보고 G를 눌러요'); return; }
  holdTool(TOOLS.indexOf('rod'));
  startAct(ANIM.FISH_CAST);
  // 찌가 떨어지고 1.5~3초는 물고기가 알아채지 않는다 (던지자마자 달려들지 않게)
  const [n0, n1] = NOTICE.after;
  local.fishing = { phase: 'cast', water, castAt: performance.now(), noticeAt: performance.now() + (n0 + Math.random() * (n1 - n0)) * 1000 };
  room.send('cast', angleToByte(me.targetRot));
  wearTool('rod');
}
// 낚시가 끝나면 찌·물고기·느낌표를 정리 (flee: 물고기가 도망가는 모습)
function endFishing(flee) {
  const f = local.fishing;
  if (f?.ambient) village.fishShadows.release(f.ambient.fish); // 그 물고기는 다른 곳에서 다시 나타남
  local.fishing = null;
  alertMark.visible = false;
  if (me) me.bobberDip = 0;
  village.lure.end(flee ? 'flee' : 'caught');
  if (toolBroken('rod') && invItems.includes(TOOLS.indexOf('rod'))) breakTool('rod'); // 마지막으로 던진 낚시를 마치면 부서진다
}
// 낚시 그만두기 (움직이거나, 물고기가 오기 전에 G를 다시 누름)
function stopFishing() {
  const f = local.fishing;
  if (!f) return;
  if (f.phase !== 'reeling') room?.send('cancelFish');
  endFishing(true);
  if (local.act === ANIM.FISH_CAST || local.act === ANIM.FISH_WAIT) local.actLeft = 0;
}
// 낚아채기(G): 서버가 덥석 문 뒤 시간 안이었는지 판정한다
function reel() {
  const f = local.fishing;
  if (!f || !f.id || f.phase === 'reeling') return;
  room?.send('reel', [f.id]);
  f.phase = 'reeling';
}
// 매 장면: 흐름에 맞춰 찌를 까딱·쏙, 톡톡마다 작은 물결, 덥석이면 물보라와 ❗
function updateFishing() {
  const f = local.fishing;
  if (!f || !me) return;
  // 찌가 물에 떨어진 뒤(0.7초): 지나가던 물고기가 찌를 입 앞에 두면 알아채고 다가온다
  if (!f.ambient && performance.now() > f.noticeAt) {
    const bx = me.x + Math.sin(me.targetRot) * BOB_AHEAD;
    const bz = me.z + Math.cos(me.targetRot) * BOB_AHEAD;
    const c = village.fishShadows.notice(f.water, bx, bz);
    if (c) {
      f.ambient = c;
      village.fishShadows.take(c.fish); // 돌아다니던 그림자를 빼고, 찌로 오는 물고기가 그 자리에서 이어 간다
      village.lure.start({ bx, bz, y: f.water === 'sea' ? -0.027 : -0.045, len: c.len, from: c, t0: performance.now() });
      room?.send('interest', c.len); // 서버가 그 크기에 맞는 물고기와 톡톡·덥석 때를 정해 준다
    }
  }
  if (!f.id) return;
  const tau = performance.now() - f.t0;
  let dip = 0;
  for (const t of f.nibbles) dip = Math.max(dip, 0.45 * Math.exp(-(((tau - t) / (NIBBLE_MS * 0.8)) ** 2))); // 입이 닿는 만큼 천천히 까딱
  if (tau >= f.bite && f.phase !== 'reeling') dip = 1;
  me.bobberDip = dip;
  const bx = me.x + Math.sin(me.targetRot) * BOB_AHEAD;
  const bz = me.z + Math.cos(me.targetRot) * BOB_AHEAD;
  const splash = (n, power) => FX.burst('splash', n, bx, me.groundY, bz, { floor: me.groundY - 0.1, spread: Math.PI, power });
  while (f.next < f.nibbles.length && tau >= f.nibbles[f.next]) { splash(3, 0.35); f.next++; }
  if (tau >= f.bite && f.phase === 'wait') {
    f.phase = 'bite';
    splash(14, 0.9);
    alertMark.visible = true;
  }
  if (alertMark.visible) alertMark.position.set(me.x, me.root.position.y + 2.75 + Math.sin(tau / 60) * 0.03, me.z);
}
// 잡은 물고기를 머리 위로 들어 보인다 (내 캐릭터·다른 학생 모두)
const shows = [];
// ── 곤충 채집: 잠자리채를 휘두르면 손이 닿는 순간 서버가 앞쪽 곤충을 잡았는지 정한다 ──
// target: 곤충 쪽으로 돌아설 자리 (없으면 바라보는 쪽 그대로)
function swingNet(target) {
  holdTool(TOOLS.indexOf('net'));
  // 앞쪽(좌우 50도) 2.6m 안에서 가장 가까운 곤충 쪽으로 돌아서고, 그 높이에 맞춰 높이·가슴·낮게 중 하나로 휘두른다
  const r0 = me.targetRot;
  let aim = null;
  let best = 2.6;
  for (const b of bugSpots.values()) {
    const d = Math.hypot(b.x - me.x, b.z - me.z);
    const off = Math.abs(Math.atan2(Math.sin(Math.atan2(b.x - me.x, b.z - me.z) - r0), Math.cos(Math.atan2(b.x - me.x, b.z - me.z) - r0)));
    const near = target ? Math.hypot(b.x - target.x, b.z - target.z) < 0.3 : off < 0.87;
    if (near && d < best) { best = d; aim = b; }
  }
  const y = aim?.y ?? 1;
  const anim = y < NET_LOW_Y ? ANIM.NET_LOW : y > NET_HIGH_Y ? ANIM.NET_HIGH : ANIM.NET_SWING;
  if (aim) {
    // 위에서 아래로 비스듬히 덮으므로, 곤충 높이에서 그물 테가 지나가는 쪽(각도)과 거리에 곤충이 오도록 돌아서고
    // 채를 젖히는 동안 한 발 다가서거나 물러선다
    const { ang, ring } = netCross(anim, y);
    me.setPose(me.x, me.z, Math.atan2(aim.x - me.x, aim.z - me.z) - ang);
    const want = THREE.MathUtils.clamp(best - ring, -0.7, 1.0);
    const dir = Math.atan2(aim.x - me.x, aim.z - me.z);
    local.netStep = { left: Math.abs(want), speed: Math.abs(want) / NET_STEP_TIME, rot: dir + (want < 0 ? Math.PI : 0) };
  }
  startAct(anim);
  local.netCaught = null; // 이번 휘두르기에 그물에 걸린 곤충 (잡는 순간 연출용)
  local.netBlocked = false; // 그물이 나무·분수 같은 단단한 것에 턱 막혔는지
  local.netSent = false; // 그물이 지나간 길을 서버에 이미 보냈는지 (막히면 그 자리에서 바로 보낸다)
  local.netSeen = 0; // 이미 검사한 채 마디 수 (새 마디가 생긴 장면에만 검사한다)
  // 채가 닿을 수 있는 근처(4m)의 단단한 것만 한 번 골라 둔다: 매 장면 마을 전체(2천여 개)를 20번씩 훑으면 버벅인다
  const near = (s) => Math.hypot(s.x - me.x, s.z - me.z) < 4 + (s.r ?? 0) + (s.seg ? 1 : 0);
  local.netSolids = [...(inField(me.x, me.z) ? FIELD_SOLIDS : VILLAGE_SOLIDS), ...spotSolids()].filter(near);
}
const NET_LOW_Y = 0.5; // 이보다 낮은 곤충은 발 앞을 위에서 덮고
const NET_HIGH_Y = 1.6; // 이보다 높으면 머리 위로 쓴다
// 휘두를 때 그물 테가 지나가는 길: [바라보는 쪽에서 각도(도, 오른쪽이 -), 땅에서 높이(m), 몸에서 거리(m)].
// 오른쪽 위에서 앞 아래로 비스듬히 지나가므로 높을수록 오른쪽, 낮을수록 왼쪽에서 지나간다 (actions.js netSweep 를 재어 둔 값)
const NET_PATHS = {
  [ANIM.NET_SWING]: [[-28, 1.72, 1.14], [-6, 1.16, 1.4], [6, 0.74, 1.54], [22, 0.34, 1.48]],
  [ANIM.NET_LOW]: [[-26, 1.38, 1.38], [-6, 0.72, 1.56], [4, 0.4, 1.58], [12, 0.2, 1.54], [16, 0.14, 1.52]],
  [ANIM.NET_HIGH]: [[0, 2.06, 0.75]], // 머리 위로 옆으로 쓴다 (몸 가까이로 지나감)
};
// 높이 y 에서 그물 테가 지나가는 각도(라디안)와 몸에서 거리
function netCross(anim, y) {
  const rows = NET_PATHS[anim];
  let r = rows[0];
  if (y <= rows[rows.length - 1][1]) r = rows[rows.length - 1];
  else {
    for (let i = 0; i < rows.length - 1; i++) {
      const [a0, h0, d0] = rows[i];
      const [a1, h1, d1] = rows[i + 1];
      if (y <= h0 && y >= h1) {
        const t = (h0 - y) / (h0 - h1);
        r = [a0 + (a1 - a0) * t, y, d0 + (d1 - d0) * t];
        break;
      }
    }
  }
  return { ang: (r[0] * Math.PI) / 180, ring: r[2] };
}
const NET_STEP_TIME = 0.28; // 채를 젖히는 동안 (초): 이 사이에 다가서거나 물러선다

// 잠자리채로 잡는 순간 (내 화면에서 그물 테가 곤충을 지나가는 그 장면): 서버 답을 기다리지 않고 바로
// 그물 자리에서 반짝·별이 톡 + 몸이 통 튀고 + 카메라가 살짝 다가갔다 돌아온다 (멈칫하는 히트스톱은 렉처럼 보여서 넣지 않는다). 곤충은 그물 속으로 쏙 (숨김).
// 서버가 판정은 같은 길로 하므로 거의 늘 잡히고, 혹시 놓쳤다고 오면 곤충을 다시 보인다
const NET_ANIMS = new Set([ANIM.NET_SWING, ANIM.NET_HIGH, ANIM.NET_LOW]);
function netCatchMoment(id, [x, y, z]) {
  local.netCaught = id;
  village.bugs.hide(id);
  y += me.groundY;
  FX.burst('sparkle', 16, x, y, z, { floor: me.groundY, spread: Math.PI, power: 1.0 });
  FX.burst('star', 7, x, y, z, { floor: me.groundY, spread: Math.PI, power: 0.8 });
  me.squash(1.07, 0.93, 1.07);
  local.camKick = 1;
}
// 그물이 단단한 것(나무 줄기·바위·분수·벤치·가로등·표지판)에 턱 막혔다: 그 자리에서 잠깐 멈췄다가(내 캐릭터만, 세상은 그대로)
// 휘두르기를 그만두고 들고 다니는 자세로 돌아온다. 막힌 곳까지 지나간 길로 곤충 판정을 받는다
const NET_STUCK = 0.16; // 막혀서 멈춰 있는 시간 (초)
const NET_HOOP = 0.09; // 그물 테 둘레 두께 (끝 쪽은 테가 넓어서 이만큼 더 일찍 닿는다)
const spotSolids = () => (lifeSpots.length ? LIFE_SPOTS.filter((t) => t.kind === 'tree').map((t) => ({ x: t.x, z: t.z, r: 0.2, h: 1.6, kind: 'spot' })) : []);
function netBlocked([x, y, z], solid) {
  local.netBlocked = true;
  local.netStep = null;
  local.netStuck = NET_STUCK;
  if (!local.netSent) {
    local.netSent = true;
    room?.send('swing', me.netPath.map((p) => p.map((v) => Math.round(v * 100))));
    wearTool('net');
  }
  const opts = { floor: me.groundY, spread: Math.PI, power: 0.7 };
  if (solid.kind === 'head') {
    // 다른 학생 머리: 별만 톡 (흔들기·움찔은 netBonk 에서)
  } else if (solid.kind === 'tree' || solid.kind === 'spot') {
    if (solid.kind === 'tree') village.shakeTree(solid.i, Math.sin(me.targetRot), Math.cos(me.targetRot), 0.45);
    FX.burst('leaf', 5, x, y, z, opts);
    FX.burst('wood', 4, x, y, z, opts);
  } else {
    FX.burst('dust', 7, x, y, z, opts);
    FX.burst(solid.kind === 'rock' || solid.kind === 'fountain' ? 'stone' : 'wood', 3, x, y, z, opts);
  }
  me.squash(0.97, 1.03, 0.97);
  local.camKick = 0.45;
}
// ── 잠자리채로 다른 학생 머리 콩: 휘두르는 학생(내 캐릭터·다른 학생 모두)의 채가 다른 학생 머리에 닿으면
// 맞은 학생은 흔들리며 머리 위로 별이 튀고, 휘두른 채는 턱 막힌다. 내가 맞았으면 아파하고, 자꾸 맞으면 화낸다 (그물이라 체력은 그대로)
// 판정은 학생마다 자기 화면에서 한다 (몽둥이와 같은 방식)
const BONK_R = 0.45; // 머리 가운데에서 이만큼 안에 채가 들어오면 맞음 (머리 반지름 약 0.4m + 그물 테 두께)
const headPos = new THREE.Vector3();
const BONK_R_CAT = 0.6; // 고양이 NPC 는 머리가 커서 더 넓게 (머리 반지름 약 0.44m)
const CAT_HEAD_UP = 0.18; // 고양이 머리 뼈에서 큰 머리 가운데까지 높이
const bonkChars = []; // checkNetBonks 가 매 장면 다시 쓴다 (휘두를 수 있는 학생들)
const bonkTargets = []; // 맞을 수 있는 것: 학생들 + 마을의 고양이 NPC
function checkNetBonks() {
  const chars = bonkChars;
  chars.length = 0;
  if (me) chars.push(me);
  for (const o of others.values()) chars.push(o.char);
  bonkTargets.length = 0;
  bonkTargets.push(...chars);
  for (const { char } of catNpcs.cats) if (char.root.parent?.visible) bonkTargets.push(char);
  for (const c of chars) {
    if (!c.current?.startsWith('net') || c.netBonked || !c.netSegs?.length) continue;
    if (c === me && local.netBlocked) continue;
    const [base, tip] = c.netSegs[c.netSegs.length - 1];
    for (const v of bonkTargets) {
      if (v === c || !v.root.visible) continue;
      v.villager.rig.head.getWorldPosition(headPos);
      if (v.npc) headPos.y += CAT_HEAD_UP;
      const r = v.npc ? BONK_R_CAT : BONK_R;
      const hit = [0.6, 0.8, 1].map((f) => base.map((b, n) => b + (tip[n] - b) * f)).find((p) => headPos.distanceTo(new THREE.Vector3(...p)) < r);
      if (hit) { netBonk(c, v, hit); break; }
    }
  }
}
function netBonk(c, v, p) {
  c.netBonked = true;
  v.shake();
  FX.burst('star', 9, headPos.x, headPos.y + 0.25, headPos.z, { floor: v.groundY, spread: Math.PI, power: 0.8 });
  if (c === me) netBlocked(p, { kind: 'head' }); // 내가 휘둘렀으면 내 채가 턱 막힌다
  if (v.npc) catNpcs.bonk(v, c.x, c.z); // 고양이 NPC: 아파하고, 자꾸 맞으면 화내고 달아난다
  else if (v !== me) predictOuch(v);
  if (v === me && local.dodge <= 0 && local.hurt <= 0) {
    // 내가 맞았다: 휘두른 쪽으로 돌아보며 아파한다 (그물이라 체력은 그대로). 자꾸 맞으면 화낸다
    ouch(c.x, c.z, c);
  }
}

// 매 장면: 방금 그물 테가 지나간 마디가 곤충에 닿았는지 (서버와 같은 거리 NET_CATCH), 단단한 것에 부딪혔는지
function checkNetCatch() {
  if (!me || local.netBlocked || !NET_ANIMS.has(local.act) || local.actLeft <= 0) return;
  const path = me.netPath;
  if (!path?.length) return;
  const b = path[path.length - 1];
  const a = path[path.length - 2] ?? b;
  // 채 전체(자루 가운데 → 그물 테 끝)를, 지난 장면에서 이번 장면까지 몇 걸음으로 나눠 본다
  // (빠르게 휘두르면 한 장면에 많이 움직여 끝 한 점만 보면 얇은 기둥을 뚫고 지나간다)
  const segs = me.netSegs;
  if (segs?.length === local.netSeen) return; // 이번 장면에 채가 새로 지나간 마디가 없다
  local.netSeen = segs?.length ?? 0;
  if (segs?.length) {
    const s1 = segs[segs.length - 1];
    const s0 = segs[segs.length - 2] ?? s1;
    const lerp = (p, q, t) => p.map((v, n) => v + (q[n] - v) * t);
    for (let k = 1; k <= 4; k++) {
      const base = lerp(s0[0], s1[0], k / 4);
      const tip = lerp(s0[1], s1[1], k / 4);
      for (const f of [0.45, 0.6, 0.75, 0.9, 1]) { // 자루 가운데부터 그물 테 끝까지 (손 가까이는 몸이라 빼고)
        const p = lerp(base, tip, f);
        const s = solidAt(p[0], p[1] - me.groundY, p[2], [], f > 0.8 ? NET_HOOP : 0.02, local.netSolids ?? undefined);
        if (s) { netBlocked(p, s); return; }
      }
    }
  }
  if (local.netCaught) return;
  for (const [id, bug] of bugSpots) {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ap = [bug.x - a[0], bug.y - a[1], bug.z - a[2]];
    const L = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2];
    const t = L > 0 ? Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / L)) : 0;
    if (Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t) < NET_CATCH) { netCatchMoment(id, b); return; }
  }
}

// mesh: 들어 보일 모양 (물고기·곤충), big: 원래 크기의 몇 배로 보일지
function showCatch(char, mesh, big = 1) {
  scene.add(mesh);
  shows.push({ char, mesh, t: 0, base: mesh.scale.x * big });
}
function updateShows(dt) {
  for (let i = shows.length - 1; i >= 0; i--) {
    const s = shows[i];
    s.t += dt;
    const up = Math.min(1, s.t / 0.25);
    s.mesh.position.set(s.char.x, s.char.groundY + 2.2 + up * 0.5 + Math.sin(s.t * 6) * 0.04, s.char.z);
    s.mesh.rotation.set(0, s.char.root.rotation.y + Math.PI / 2, Math.sin(s.t * 9) * 0.25); // 파닥파닥
    const pop = up < 1 ? up * (1 + Math.sin(up * Math.PI) * 0.45) : 1; // 커지며 한 번 통 튀었다가 제 크기로
    s.mesh.scale.setScalar(s.base * (s.t > 2 ? Math.max(0, 1 - (s.t - 2) / 0.25) : pop));
    if (s.t > 2.25) { scene.remove(s.mesh); shows.splice(i, 1); }
  }
}
renderQuick();
renderInv();

// 활: 시위를 당기기 시작한다 (공격키를 떼면 updateMe 가 쏜다). 화살이 없으면 당기지 못한다
// 화살 하나를 꺼낸다 (없으면 알려 주고 false)
const emptyQuiver = () => (onArena ? '화살을 다시 채우는 중이에요' : '화살통이 비었어요. 작업대에서 화살을 만들어 봐요');
function takeArrow() {
  if (local.arrows <= 0) { toast(emptyQuiver()); return false; }
  setArrows(local.arrows - 1);
  return true;
}
// 대결장 화살 채우기 시작 (가득이거나 이미 채우는 중이면 그대로)
function duelReload() {
  if (local.reloadAt || local.arrows >= DUEL_AMMO.n) return;
  local.reloadAt = performance.now() + DUEL_AMMO.reload * 1000;
  local.fpsAimAt = 0;
}
// 대결장 1인칭 조준: 화살은 메긴 채 시위는 놓고 있다가, 왼쪽을 꾹 누르면 시위를 뒤로 당기며 조준원(AIM_SPREAD)이 점점 작아지고,
// 떼면 그 원 안 아무 곳으로 화살이 날아간다 (바로 떼면 큰 원 안 아무 곳)
// max: 바로 쏠 때 퍼짐 (rad) · minPx: 끝까지 당겼을 때 조준원 반지름 (화면 px, 조준선 흰 원과 같은 크기) · time: 끝까지 당기는 초
// walk·run·jump: 움직이면 조준원에 더하는 퍼짐 (rad. 앉아 걸으면 walk 의 반, 뛰어오른 동안은 jump). 끝까지 당겨도 더해진다
const AIM_SPREAD = { max: 0.1, minPx: 10, time: 0.8, walk: 0.035, run: 0.09, jump: 0.12, drawn: 0.4 }; // drawn: 끝까지 당기면 움직임으로 커지는 몫이 이 배
const tanHalf = () => Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
const pxToSpread = (px) => Math.atan(px / (innerHeight / 2) * tanHalf()); // 화면 가운데에서 px 만큼 → 각도
const fpsDraw = () => (local.fpsAimAt ? THREE.MathUtils.smoothstep((performance.now() - local.fpsAimAt) / 1000, 0, AIM_SPREAD.time) : 0); // 당긴 정도 0~1
const fpsSpread = () => THREE.MathUtils.lerp(AIM_SPREAD.max, pxToSpread(AIM_SPREAD.minPx), fpsDraw()) + (local.aimMove ?? 0) * THREE.MathUtils.lerp(1, AIM_SPREAD.drawn, fpsDraw());
// 지금 움직이는 만큼의 퍼짐 (매 장면 부드럽게 따라간다: 멈추면 금방 다시 작아진다)
function aimMoveStep(dt) {
  const inp = input.read();
  const want = jumpLift() > 0 ? AIM_SPREAD.jump : inp.mag <= 0 ? 0 : local.crouch ? AIM_SPREAD.walk / 2 : inp.run ? AIM_SPREAD.run : AIM_SPREAD.walk;
  local.aimMove = (local.aimMove ?? 0) + (want - (local.aimMove ?? 0)) * Math.min(1, dt * 8);
}
// 매 장면: 떼었으면 쏜다 (앞 화살과 FPS.gap 은 띄운다. 채우는 중·쓰러짐이면 당기던 것을 푼다)
const FPS_SHOTS = [ANIM.BOW_SHOT, ANIM.BOW_SHOT2, ANIM.CROUCH_SHOT, ANIM.CROUCH_SHOT2];
function fpsAimStep() {
  if (!local.fpsAimAt) return;
  if (!fpsOn() || local.reloadAt || local.arrows <= 0) { local.fpsAimAt = 0; return; }
  if (input.holding('attack')) return;
  const shot = FPS_SHOTS.includes(local.act);
  if ((local.actLeft > 0 && !shot) || local.hurt > 0 || performance.now() - (local.fpsShotAt ?? 0) < FPS.gap * 1000) return;
  local.fpsShotSpread = fpsSpread();
  local.fpsShotPower = fpsDraw(); // 덜 당기고 쏘면 피해도 적다 (duelDamage)
  local.fpsAimAt = 0;
  if (!takeArrow()) return;
  local.fpsShotAt = performance.now();
  fpsShoot();
  // 쏘기 동작 (친구 화면에 보이게. 이어 쏘면 번갈아: 같은 동작이면 새로 쏜 줄 모른다). 앉아 있으면 무릎 꿇은 채 쏜다 (화살은 이미 낮은 눈높이에서 나갔다)
  const [a, b] = local.crouch ? [ANIM.CROUCH_SHOT, ANIM.CROUCH_SHOT2] : [ANIM.BOW_SHOT, ANIM.BOW_SHOT2];
  local.act = local.act === a && local.actLeft > 0 ? b : a;
  local.actLeft = actTime(ANIM.BOW_SHOT);
}
// 대결장 1인칭 쏘기 (서든어택 활처럼): 눈에서 조준원 안 한 곳으로 아주 빠르게 곧게 날아가 닿은 자리에 꽂힌다
// 떼는 순간 바로 쏜다: 쏘기 동작의 타격 시점에 쏘면, 걸으면서 쏠 때 걷기가 동작을 바로 끊어 화살만 줄고 안 나갔다
function fpsShoot() {
  // 눈 자리·보는 쪽은 카메라가 아니라 조준 값(lookYaw·fpsPitch)으로 구한다: 쏘는 순간은 장면 중간이라 카메라가 3인칭 쪽을 보고 있을 수 있다
  // (그 카메라로 구하면 화살이 늘 발 앞 땅으로 꽂혔다)
  const { eye, fwd, right, up } = fpsAim();
  // 조준원 안 아무 곳 (원 안에 고르게): 가운데에서 spread 각도만큼 벗어난 쪽
  const off = (local.fpsShotSpread ?? 0) * Math.sqrt(Math.random());
  const th = Math.random() * Math.PI * 2;
  const dir = fwd.multiplyScalar(Math.cos(off)).addScaledVector(right, Math.sin(off) * Math.cos(th)).addScaledVector(up, Math.sin(off) * Math.sin(th)).normalize();
  const at = eye.addScaledVector(dir, 0.3); // 화살 꼬리 (눈 바로 앞, 조준선 위)
  arrows.shoot(me, true, 0, false, local.fpsShotPower ?? 1, { at, dir, straight: true, view: true, speed: FPS.arrowSpeed });
  room?.send('duelShot', [at.x, at.y, at.z, dir.x, dir.y, dir.z].map((n) => Math.round(n * 1000) / 1000)); // 친구 화면에도 같은 길로
  fpsBow.shot();
}
// 정해진 시간만큼 모으면 저절로 쏘는 활 스킬: 동작 → 스킬 · 쏘는 동작 · 그 활 (키를 떼도 끝까지 모은다. 모으는 동안 방향키로 쏠 쪽을 돌린다)
const GATHER_SHOTS = {
  [ANIM.MULTI_AIM]: { id: 'multiShot', shot: ANIM.MULTI_SHOT, tool: JOB2.long.tool, draw: 0.6 },
  [ANIM.BOOM_AIM]: { id: 'arrowBoom', shot: ANIM.BOOM_SHOT, tool: JOB2.hunt.tool, draw: 0.9 }, // draw: 이만큼(gather 의 비율) 지나면 조준선이 보인다
};
// 석궁: 한 발 쏜다 (어깨에 대자마자 볼트가 나간다: hitFx crossShot). 공격 키를 누르고 있으면 updateMe 가 rate 초마다 이어서 부른다
// 탄창(JOB2.cross.mag)을 다 쓰면 장전(CROSS_RELOAD) 동안 못 쏜다 · 볼트가 없으면 못 쏜다
function crossFire() {
  if (local.hurt > 0) return;
  if (local.actLeft > 0 && !CROSS_SHOTS.has(local.act)) return; // 장전·스킬·점프 중
  if (local.actLeft > 0) return; // 앞 발 동작이 끝나야 (rate 초마다)
  if (heatOn(me)) { if (local.hotNote !== me.quickUntil) { local.hotNote = me.quickUntil; toast('석궁이 뜨거워졌어요! 식을 때까지 쏠 수 없어요'); } return; } // 퀵로딩이 끝난 뒤 과열
  if (local.mag <= 0) { crossReload(); return; }
  if (local.bolts <= 0) { toast('볼트통이 비었어요. 작업대에서 석궁 볼트를 만들어 봐요'); return; }
  if (local.fishing) stopFishing();
  setBolts(local.bolts - 1);
  if (!quickOn(me)) local.mag--; // 퀵로딩 중에는 탄창이 줄지 않는다
  const odd = local.act === ANIM.CROSS_SHOT || local.act === ANIM.CROSS_LUCKY, lucky = knowsSkill('luckyShot') && Math.random() < SKILLS.luckyShot.chance;
  local.act = lucky ? (odd ? ANIM.CROSS_LUCKY2 : ANIM.CROSS_LUCKY) : odd ? ANIM.CROSS_SHOT2 : ANIM.CROSS_SHOT; // 번갈아: 이어 쏴도 친구 화면에서 새로 쏜 줄 안다
  local.actLeft = actTime(local.act);
}
function crossReload() {
  if (local.actLeft > 0 || local.mag >= JOB2.cross.mag || local.bolts <= 0) return;
  local.act = ANIM.CROSS_RELOAD;
  local.actLeft = actTime(ANIM.CROSS_RELOAD);
  local.reloading = true;
}
// 닌자: 표창 한 번 던지기 (1타 → 2타 → 3타, 쉬었다 던지면 다시 1타). 누르고 있으면 updateMe 가 이어서 부른다
// press: 키를 막 누름 (달리는 중이면 대시 공격: 허리 단도로 짧게 내달리며 벤다)
// 닌자 공중 공격: 점프 → 앞 아래로 표창 · 2단 도약 → 앞 아래로 표창 · 공중제비(3단) → 방향키 쪽 아래로 내리꽂으며 왼손 단도로 벤다
function ninjaAir() {
  if (local.actLeft <= 0 || local.hurt > 0) return false;
  const el = actTime(local.act) - local.actLeft;
  const throwAir = (anim) => {
    local.act = anim; // 길이가 이어받는 점프와 같아 남은 시간도 그대로
    return true;
  };
  if (local.act === ANIM.JUMP && el > 0.08 && el < 0.5) return throwAir(ANIM.STAR_AIR);
  if (local.act === ANIM.NINJA_JUMP2 && el > 0.04 && el < NINJA_JUMP.land - 0.2) return throwAir(ANIM.STAR_AIR2);
  if (local.act === ANIM.NINJA_FLIP && el < 0.5) {
    // 방향키를 누르고 있으면 그쪽으로 돌아서서 내리꽂는다 (아니면 보던 쪽)
    const inp = input.read();
    if (inp.mag > 0) {
      const c = Math.cos(moveYaw()), sn = Math.sin(moveYaw());
      me.setPose(me.x, me.z, Math.atan2(inp.x * c + inp.z * sn, -inp.x * sn + inp.z * c));
    }
    startSlam(ANIM.NINJA_DIVE, el);
    local.galeFrom = [me.x, me.z]; // 내려가기 시작한 자리 (벨 때 지나온 길 전체가 맞는다: ROGUE_COMBO.ninjaDive)
    return true;
  }
  return AIRBORNE.has(local.act) && inAir(); // 그 밖에 떠 있는 동안은 아무것도 안 한다
}
function starFire(press = false) {
  if (local.hurt > 0) return;
  if (job2Chain()) return; // 대시 공격으로 벤 뒤: 곧장 1타
  if (press && ninjaAir()) return; // 점프·2단 도약 중이면 아래로 던지기, 공중제비 중이면 내리꽂기
  if (local.actLeft > 0) return; // 앞 던지기·점프·스킬이 끝나야
  const inp = press ? input.read() : null;
  if (inp?.run && inp.mag > 0) {
    if (local.fishing) stopFishing();
    startAct(ANIM.NINJA_DASH);
    input.stopRun();
    local.galeFrom = [me.x, me.z]; // 내달리기 시작한 자리 (벨 때 지나온 길을 잰다)
    return;
  }
  if (local.fishing) stopFishing();
  const now = performance.now();
  const i = STAR_THROWS.indexOf(local.act);
  const next = i >= 0 && now - ninja.starAt < (actTime(local.act) + 0.35) * 1000 ? (i + 1) % STAR_THROWS.length : 0;
  ninja.starAt = now;
  local.act = STAR_THROWS[next];
  local.actLeft = actTime(local.act);
}
function drawBow() {
  // 대결장 1인칭: 누르면 당기기 시작 (쏘는 것은 뗄 때, fpsAimStep)
  if (fpsOn()) {
    if (!local.reloadAt && local.arrows > 0 && !local.fpsAimAt) local.fpsAimAt = performance.now();
    return;
  }
  // 점프 중이면 공중에서 대각선 아래로, 더블 점프 중이면 공중제비를 마치고 가파르게 아래로, 달리는 중이면 뒤돌아 쏜다 (모두 누르자마자 바로 쏜다)
  // 공격은 마우스 쪽이 아니라 캐릭터가 바라보는 방향 그대로 한다
  const el = actTime(local.act) - local.actLeft;
  if (local.act === ANIM.JUMP && local.actLeft > 0 && el > 0.08 && el < 0.5) {
    if (!takeArrow()) return;
    local.act = ANIM.BOW_AIR; // 길이가 점프와 같아 남은 시간도 그대로
    return;
  }
  if (local.act === ANIM.FLIP && local.actLeft > 0 && el < 0.4) {
    if (!takeArrow()) return;
    local.act = ANIM.BOW_SLAM;
    local.actLeft = actTime(ANIM.BOW_SLAM) - el;
    return;
  }
  const run = input.read();
  if (local.actLeft <= 0 && run.run && run.mag > 0) {
    if (!takeArrow()) return;
    local.backRot = me.targetRot; // 달리던 쪽: 이쪽으로 미끄러지면서 뒤를 보고 쏜다
    me.setPose(me.x, me.z, me.targetRot + Math.PI);
    startAct(ANIM.BOW_BACK);
    return;
  }
  const shotAgo = local.act === ANIM.BOW_SHOT ? actTime(ANIM.BOW_SHOT) - local.actLeft : Infinity;
  if (local.actLeft > 0 && shotAgo < REDRAW_AT) return; // 방금 쏜 시위가 아직 떨리는 중 (쏜 뒤 남은 동작은 끊고 바로 다시 당긴다)
  if (local.actLeft > 0 && local.act !== ANIM.BOW_SHOT) return;
  if (local.arrows <= 0) { toast(emptyQuiver()); return; }
  if (local.fishing) stopFishing();
  local.act = ANIM.BOW_AIM;
  local.actLeft = actTime(ANIM.BOW_AIM);
}

// ── 새총: G를 누르고 있는 동안 겨누고(SLING_AIM), 떼면 쏜다(SLING_SHOT). 활처럼 화면 가운데 조준점에 풍선을 맞춰 쏴야 터진다 ──
// 누르는 순간 카메라가 어깨 뒤로 와서 화면이 보던 쪽 하늘을 조금 올려다본다. 풍선 쪽으로 저절로 돌려 주지 않으니 방향키·화면 끌기로 직접 겨눈다
// minDraw: 이만큼(초)은 당겨야 쏜다 · turn: 방향키로 돌리는 빠르기(라디안/초) · drag: 마우스 1px 에 돌아가는 양
// back·side·lift: 카메라가 눈에서 뒤·오른쪽·위로 떨어진 거리(m) · speed: 돌멩이 빠르기(m/초) · reach: 돌멩이가 날아가는 거리(m)
// hitR: 풍선 다발 가운데에서 이만큼(m) 안을 지나면 맞음 · camIn/camOut: 카메라가 들어오고 돌아가는 시간(초) · holdCam: 쏜 뒤 조준 시점을 더 두는 시간(초)
const SLING = { minDraw: 0.3, turn: 1.1, drag: 0.004, pitchMin: -0.2, pitchMax: 1.35, back: 3.2, side: 0.6, lift: 0.3, speed: 34, reach: 32, hitR: 0.95, camIn: 0.3, camOut: 0.45, holdCam: 0.5 };
const SLINGS = new Set([ANIM.SLING_AIM, ANIM.SLING_SHOT]);
const SLING_TOOL = TOOLS.indexOf('slingshot');
// 화면 가운데 조준점
const slingCross = document.createElement('div');
slingCross.innerHTML = `<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
<g fill="none" stroke="#2b2b2b" stroke-width="4" stroke-linecap="round"><circle cx="20" cy="20" r="9"/><path d="M20 3v8M20 29v8M3 20h8M29 20h8"/></g>
<g fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><circle cx="20" cy="20" r="9"/><path d="M20 3v8M20 29v8M3 20h8M29 20h8"/></g>
<circle cx="20" cy="20" r="1.8" fill="#ff5a5f"/></svg>`;
slingCross.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:none;z-index:5;display:none';
document.body.appendChild(slingCross);
const aimRing = document.createElement('div'); // 대결장 1인칭 조준원 (style.css #aim-ring)
aimRing.id = 'aim-ring';
document.body.appendChild(aimRing);
// 하늘 풍선이 화면에 그려진 자리 (둥근 지평선만큼 내려 그린다)
const balloonVis = (p) => new THREE.Vector3(p.x, p.y - curveDrop(p.x, p.z), p.z);
const wrapAng = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// 겨누는 방향(yaw: 바라보는 쪽, pitch: 올려다보는 각)의 앞·오른쪽 방향
const slingFwd = (a, v = new THREE.Vector3()) => v.set(Math.sin(a.yaw) * Math.cos(a.pitch), Math.sin(a.pitch), Math.cos(a.yaw) * Math.cos(a.pitch));
// 조준선이 지나는 어깨 위 점 (카메라는 이 점에서 겨누는 방향 뒤쪽에 있어, 화면 가운데가 늘 이 점을 지나는 곧은 선이다)
function slingPivot(a, v = new THREE.Vector3()) {
  return v.set(me.x - Math.cos(a.yaw) * SLING.side, me.groundY + 1.55 + SLING.lift, me.z + Math.sin(a.yaw) * SLING.side);
}
function startSlingAim() {
  if (toolBroken('slingshot')) { toast('새총이 부서졌어요. 작업장 작업대에서 새로 만들어 봐요'); return; }
  if (local.actLeft > 0 || local.hurt > 0) return;
  if (local.fishing) stopFishing();
  holdTool(SLING_TOOL);
  // 캐릭터가 아니라 화면이 보던 쪽에서 시작한다: 둘러보다 찾은 풍선이 겨누는 순간 화면 밖으로 사라지지 않게
  local.slingAim = { yaw: wrapAng(cam.yaw + Math.PI), pitch: 0.35 };
  local.slingRay = null;
  local.act = ANIM.SLING_AIM;
  local.actLeft = actTime(ANIM.SLING_AIM);
}
// 겨누는 동안: 방향키를 누르면 좌우·위아래로 천천히 옮긴다. 캐릭터도 그쪽으로 돌아선다
function slingAimTurn(inp, dt) {
  const a = local.slingAim;
  if (!a) return;
  if (inp.mag > 0 && local.hurt <= 0) {
    a.yaw -= inp.x * SLING.turn * dt;
    a.pitch -= inp.z * SLING.turn * 0.8 * dt;
  }
  a.pitch = THREE.MathUtils.clamp(a.pitch, SLING.pitchMin, SLING.pitchMax);
  me.setPose(me.x, me.z, a.yaw);
}
// 점 p 와 선분 a-b 사이 거리
function segDist(a, b, p) {
  const ab = b.clone().sub(a);
  const t = THREE.MathUtils.clamp(p.clone().sub(a).dot(ab) / Math.max(1e-9, ab.lengthSq()), 0, 1);
  return a.clone().addScaledVector(ab, t).distanceTo(p);
}
// 고무줄을 놓는 순간 돌멩이가 날아간다. 내가 쏜 것은 조준점(화면 가운데 선)을 따라 곧게 날아가 풍선을 지나면 팡 (서버에 알림)
function slingShoot(char, from) {
  if (char === me && local.slingRay) {
    const { o, d } = local.slingRay;
    local.slingRay = null;
    wearTool('slingshot');
    // 조준선(화면 가운데를 지나는 곧은 선) 위, 쳐든 새총 옆 어깨 위 점에서 출발해 그 선을 그대로 따라간다.
    // 손에서 비스듬히 쏘면 화면에서 옆으로 꺾여 들어오는 것처럼 보여 조준한 곳으로 안 가는 듯 보인다
    const t0 = local.slingAim ? Math.max(0, slingPivot(local.slingAim).sub(o).dot(d)) : SLING.back;
    const start = o.clone().addScaledVector(d, t0);
    const end = start.clone().addScaledVector(d, SLING.reach);
    village.shots.shoot(start, () => end, null, SLING.speed, {
      straight: true,
      step: (p0, p1) => {
        if (Math.hypot(p1.x - me.x, p1.z - me.z) > BALLOON.range + 1) return true; // 새총이 닿는 거리 밖
        for (const [id, p] of balloonSpots) if (segDist(p0, p1, balloonVis(p)) < SLING.hitR) { room?.send('pop', id); return true; }
        return false;
      },
    });
    return;
  }
  // 다른 학생이 쏜 것: 앞쪽(좌우 35도 안)에 풍선이 있으면 그쪽으로, 없으면 바라보는 쪽 하늘로 (보이기만, 맞았는지는 서버가 알려 줌)
  let to = null;
  let best = BALLOON.range + 2;
  for (const p of balloonSpots.values()) {
    const d = Math.hypot(p.x - char.x, p.z - char.z);
    if (d < best && Math.abs(wrapAng(Math.atan2(p.x - char.x, p.z - char.z) - char.targetRot)) < 0.6) { best = d; to = balloonVis(p); }
  }
  if (!to) to = from.clone().add(new THREE.Vector3(Math.sin(char.targetRot) * 12, 8, Math.cos(char.targetRot) * 12));
  const dir = to.sub(from).normalize();
  const end = from.clone().addScaledVector(dir, SLING.reach);
  village.shots.shoot(from, () => end, null, SLING.speed, { straight: true, step: (p0, p1) => Math.hypot(p1.x - char.x, p1.z - char.z) > BALLOON.range + 1 });
}
// 겨누는 동안의 카메라: 어깨 뒤에서 겨누는 쪽을 본다. k(0~1)로 보통 카메라와 섞어 스르르 들어오고 나간다
const slingCamPos = new THREE.Vector3();
const slingCamLook = new THREE.Vector3();
function slingCamera(normalLook, realDt) {
  const on = me && local.slingAim && SLINGS.has(local.act) && local.actLeft > 0;
  if (on) local.slingHold = SLING.holdCam;
  else local.slingHold = Math.max(0, (local.slingHold ?? 0) - realDt);
  const want = on || local.slingHold > 0 ? 1 : 0;
  local.slingK = THREE.MathUtils.clamp((local.slingK ?? 0) + (want ? realDt / SLING.camIn : -realDt / SLING.camOut), 0, 1);
  slingCross.style.display = on && local.act === ANIM.SLING_AIM && local.slingK > 0.6 ? 'block' : 'none';
  if (me) me.label.visible = local.slingK < 0.3; // 어깨 뒤 카메라에 바짝 붙은 내 이름표가 하늘을 가리지 않게
  if (!on && !local.slingK) local.slingAim = null; // 카메라까지 다 돌아왔으면 겨누기를 잊는다
  if (!local.slingK || !local.slingAim || !me) return false;
  const a = local.slingAim;
  // 겨누는 동안은 보통 카메라도 등 뒤로 데려가, 끝나고 돌아올 때 덜컥 돌지 않게 한다
  if (on) camGoal.yaw = cam.yaw + wrapAng(a.yaw + Math.PI - cam.yaw);
  const f = slingFwd(a);
  const o = slingPivot(a);
  // 많이 올려다보면 카메라가 땅 밑으로 가지 않게 뒤로 덜 뺀다 (조준선은 그대로 어깨 위 점을 지난다)
  const back = f.y > 0.05 ? Math.min(SLING.back, (o.y - me.groundY - 0.35) / f.y) : SLING.back;
  slingCamPos.copy(o).addScaledVector(f, -back);
  slingCamLook.copy(o).addScaledVector(f, 12);
  const k = THREE.MathUtils.smoothstep(local.slingK, 0, 1);
  camera.position.lerp(slingCamPos, k);
  camera.lookAt(normalLook.lerp(slingCamLook, k));
  return true;
}

// ── 삽: 앞 땅(DIG_AHEAD)을 보고 할 일을 고른다. 가까이 구덩이가 있으면 덮고, 앞에 바위가 있으면 치고(여러 번 치면 깨짐),
// 아니면 풀밭·모래를 판다. 실제 파기·덮기·치기는 삽날이 땅에 꽂히는 순간(hitFx 'dig')에 서버로 보낸다
const holes = new Map(); // 번호 → { x, z, k } (서버가 정함)
const plants = new Map(); // 심은 것: 번호 → { x, z, f, g, n: 달린 열매, t: 다음 일 시각, o: 과수원 나무 심은 학생 } (서버가 정함)
// 흔들 수 있는 다 자란 과일나무 (심은 것): 바로 앞 { id, x, z } 또는 null. 누구나 흔든다 (server/index.js shakePlant)
function plantTreeNear(x, z) {
  let best = null, bestD = Infinity;
  for (const [id, q] of plants) {
    if (q.g < 2 || plantKind(q.f) !== 'fruit') continue;
    const d = Math.hypot(q.x - x, q.z - z);
    if (d < (inOrchard(q.x, q.z) ? 1.4 : 1) && d < bestD) { bestD = d; best = { id, x: q.x, z: q.z }; }
  }
  return best;
}
// 심을 수 있는 가방 물건 이름: 과일·꽃씨, 파낸 것은 '사과나무 (어린 나무)'처럼 자란 단계를 붙인다
function plantLabel(key) {
  const { item, g } = plantKey(key);
  const kind = plantKind(key);
  const sd = SEED_BY_ID[item];
  if (!g) return sd ? sd.name : FRUIT_NAMES[item];
  const base = sd ? FLOWER_BY_ID[sd.flower].name : `${FRUIT_NAMES[item]}나무`;
  return `${base} (${PLANT.stageName[kind][g]})`;
}
const HOLE_BLOCK = DIG_HOLE.r * 0.8; // 구덩이가 막는 둘레 (테두리 흙은 밟을 수 있게 구멍보다 조금 작게)
const HOLE_JUMP_AFTER = 0.3; // 구덩이 앞에서 방향키를 이만큼(초) 누르고 있으면 뛰어 넘는다
// 가장 가까운 밑동(쓰러져 밑동만 남은 나무) 번호, 없으면 -1. pad: 밑동 둘레에서 이만큼 떨어진 곳까지
function nearStump(x, z, pad) {
  let best = -1;
  let bestD = pad;
  for (const i of TREES_DOWN) {
    if (STUMPS_GONE.has(i)) continue;
    const t = WORLD.trees[i];
    const d = Math.hypot(t.x - x, t.z - z) - STUMP_R * t.s;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
// 밑동에 앉기: 캐릭터를 밑동 가운데보다 조금 앞(무릎이 가장자리에 오게)에 두고, 바라보던 쪽으로 걸터앉는다. 방향키를 누르면 일어난다
const SIT_KNEE = 0.12; // 앉았을 때 무릎이 몸 기준점보다 앞에 나오는 거리에서 조금 뺀 값 (actions.js sit 을 재어 둔 값)
const SIT_AFTER = 0.4; // 밑동 쪽으로 방향키를 이만큼(초) 누르고 있으면 돌아서서 앉는다
const SIT_DOWN_TIME = 0.74; // 털썩 앉는 동작(actions.js sitDown, 0.8초)이 끝나기 조금 전에 걸터앉은 자세로 넘긴다 (사이에 서는 자세가 끼지 않게)
const SEATED = new Set([ANIM.SIT, ANIM.SIT_DOWN, ANIM.SIT_EAT, ANIM.SIT_DRINK, ANIM.SIT_STRAW, ANIM.SIT_READ]); // 앉아 있는 동작들 (카페에서 먹고 마시고 책 읽는 것도 앉은 채)
const SIT_TIME = 0.45; // 밑동 위로 몸을 옮기는 시간 (초): 엉거주춤 물러서는 동안 옮기고, 그다음 털썩 (actions.js sitDown)
function sitOn(i) {
  const t = WORLD.trees[i];
  const rot = Math.atan2(me.x - t.x, me.z - t.z); // 밑동에서 나를 향하는 쪽을 보고 앉는다 (돌아서서 앉음)
  const f = STUMP_R * t.s - SIT_KNEE;
  me.setPose(me.x, me.z, rot);
  // armed: 앉으려고 누르던 방향키를 한 번 뗀 뒤부터 방향키로 일어난다
  local.sitting = { i, t: 0, from: [me.x, me.z], to: [t.x + Math.sin(rot) * f, t.z + Math.cos(rot) * f], rot, armed: false };
}
const CHAIR_SEAT = 0.1; // 앉았을 때 몸 기준점이 자리 가운데보다 앞에 나오는 거리 (m)
// 마을 꾸밈 의자(벤치·그루터기·모닥불 둘레)에 앉기 (shared/decor.js decorSeats): 자리 방향을 보고 앉는다. 방향키를 누르면 일어난다
function sitDecor(seat) {
  me.setPose(me.x, me.z, seat.rot);
  local.sitting = { seat: seat.key, t: 0, from: [me.x, me.z], to: [seat.x + Math.sin(seat.rot) * CHAIR_SEAT, seat.z + Math.cos(seat.rot) * CHAIR_SEAT], rot: seat.rot, out: seat.out, armed: false };
}
// 꾸밈 의자에 앉은 사람 (나 · 친구): 앉는 자리 key → 캐릭터. 그네·시소가 이것을 보고 흔들리고 탄 몸을 옮긴다
function decorRiders() {
  const out = new Map();
  if (!villageBuild?.decor || onField || inRoom) return out;
  if (me && local.sitting?.seat !== undefined) out.set(local.sitting.seat, me);
  for (const { char } of others.values()) {
    if (!SEATED.has(char.anim)) continue;
    const s = seatNear(char.x, char.z, villageBuild.decor, new Set(out.keys()), 0.35);
    if (s) out.set(s.key, char);
  }
  return out;
}
// 친구가 앉아 있는 꾸밈 의자 자리 (같은 자리에 겹쳐 앉지 않게)
function takenSeats() {
  const out = new Set();
  if (!villageBuild?.decor) return out;
  for (const { char } of others.values()) {
    if (!SEATED.has(char.anim)) continue;
    const s = seatNear(char.x, char.z, villageBuild.decor, out, 0.35);
    if (s) out.add(s.key);
  }
  return out;
}
// 미용실 의자에 앉기: 오른쪽 벽 거울을 보고 앉고 머리·얼굴 창을 연다. 방향키를 누르면 일어나 창을 닫는다
function sitChair(i) {
  const [cx, cz] = SALON_CHAIRS[i];
  me.setPose(me.x, me.z, Math.PI / 2);
  // 거울(+x)을 보고 앉는다. 엉덩이가 자리 가운데 오도록 몸 기준점은 자리보다 조금 앞(거울 쪽)에 (밑동 앉기의 SIT_KNEE 와 같은 셈)
  local.sitting = { chair: i, t: 0, from: [me.x, me.z], to: [cx + CHAIR_SEAT, cz], rot: Math.PI / 2, armed: false };
  local.salonYaw = 0.35; local.salonPitch = 0.1; // 얼굴을 살짝 비스듬히 앞에서 (옆머리도 보이게)
  salonQuiz.reset();
  $id('salon-panel').classList.remove('hidden');
  bldTabs($id('salon-panel'), 'salon', SALON_FN);
}
// 미용실 의자 창의 [머리·얼굴 바꾸기 | 건물 업그레이드]: 업그레이드 창을 봐도 의자에 앉은 채로 (돌아오면 의자 창)
const SALON_FN = { label: '머리·얼굴 바꾸기', leave: () => $id('salon-panel').classList.add('hidden'), open: () => { closeBuild(); if (local.sitting?.chair !== undefined) $id('salon-panel').classList.remove('hidden'); } };
// 마을회관 의자·소파에 앉기 (shared/house.js HALL_SEATS): 자리 방향을 보고 앉는다. 방향키를 누르면 일어나 자리 앞에 선다
function sitHall(i) {
  const [sx, sz, rot] = HALL_SEATS[i];
  me.setPose(me.x, me.z, rot);
  local.sitting = { hall: i, t: 0, from: [me.x, me.z], to: [sx + Math.sin(rot) * CHAIR_SEAT, sz + Math.cos(rot) * CHAIR_SEAT], rot, armed: false };
}
// 친구가 앉아 있는 마을회관 자리 번호 (같은 자리에 겹쳐 앉지 않게)
function hallTaken() {
  const out = new Set();
  if (inRoom !== HALL_LOT) return out;
  for (const { char } of others.values()) {
    if (!SEATED.has(char.anim)) continue;
    const i = hallSeatNear(char.x, char.z, 0.35, out, false);
    if (i >= 0) out.add(i);
  }
  return out;
}
// 카페 의자에 앉기 (shared/house.js CAFE_SEATS · 안은 테이블을 사이에 두고 마주 봄 · 테라스는 테이블을 비스듬히 보고 나란히): 테이블 쪽을 보고 앉는다
function sitCafe(i) {
  const s = CAFE_SEATS[i];
  me.setPose(me.x, me.z, s.rot);
  local.sitting = { cafe: i, t: 0, from: [me.x, me.z], to: [s.x + Math.sin(s.rot) * CHAIR_SEAT, s.z + Math.cos(s.rot) * CHAIR_SEAT], rot: s.rot, armed: false };
}
// 앉아 있는 사람 → 카페 자리 번호 (나 · 친구). 같은 자리에 겹쳐 앉지 않게 · 테이블 위 잔·수다 친구 찾기
function cafeSitters() {
  const out = new Map(); // 자리 번호 → sid
  if (!villageBuild || buildLevel(villageBuild, 'cafe') < 1 || (inRoom && inRoom !== CAFE_LOT) || onField) return out;
  if (me && local.sitting?.cafe !== undefined) out.set(local.sitting.cafe, room?.sessionId ?? '');
  for (const [sid, { char }] of others) {
    if (!SEATED.has(char.anim)) continue;
    const i = cafeSeatNear(char.x, char.z, 0.35, new Set(out.keys()));
    if (i >= 0) out.set(i, sid);
  }
  return out;
}
// X 로 앉을 수 있는 카페 자리 (카페 Lv1 부터 · 안은 카페 안에서, 테라스는 마을에서 · 친구가 앉은 자리는 빼고)
function cafeSeatFree(x, z) {
  if (!villageBuild || buildLevel(villageBuild, 'cafe') < 1 || (inRoom && inRoom !== CAFE_LOT)) return -1;
  return cafeSeatNear(x, z, CAFE_SIT, new Set(cafeSitters().keys()), !inRoom);
}
// 카페: 앉아 있는 동안 아래 작은 창 (먹는 시간 · 책 읽기 · 같은 테이블 친구와 직접 쓰는 수다)
const cafeBar = createCafeBar({
  onBook: () => {
    if (local.sitting?.cafe === undefined) return;
    local.cafeBook = !local.cafeBook;
    room?.send('cafeBook', local.cafeBook);
    if (local.cafeBook) me.say(`《${bookTitle(local.sitting.cafe)}》 읽어 볼까~`, 2.5);
  },
  onTalk: (line) => room?.send('say', line), // 보통 채팅과 같이 서버로 (말풍선·채팅창·이 창 기록은 서버가 돌려준 'say' 로)
  onFocus: (on) => input.enable(!on),
});
// 매 장면: 카페에 앉은 사람마다 테이블 위 잔·접시와 펼친 책 · 내가 앉아 있으면 먹는 시간을 줄이고 다 먹으면 서버에 알린다
function cafeStep(dt) {
  const sitters = cafeSitters(), players = room?.state.players;
  const diners = [];
  if (players) for (const [seat, sid] of sitters) {
    const p = players.get(sid), char = sid === room.sessionId ? me : others.get(sid)?.char;
    if (p && char && (p.cf || p.cb)) diners.push({ key: sid, seat, cf: p.cf, cb: p.cb, char });
  }
  seatCafe([...sitters.values()].map((sid) => (sid === (room?.sessionId ?? '') ? me : others.get(sid)?.char)).filter(Boolean)); // 엉덩이가 방석 위에 오게
  cafeTables.update(diners, dt);
  const mine = local.sitting?.cafe;
  if (mine === undefined || !players) { cafeBar.set(null); local.cafeMates = null; return; }
  const cf = players.get(room.sessionId)?.cf ?? '';
  if (cf) {
    local.cafeLeft = Math.max(0, (local.cafeLeft ?? CAFE_EAT_TIME) - dt);
    if (local.cafeLeft <= 0 && !local.cafeSent) { local.cafeSent = true; room.send('cafeDone'); setTimeout(() => { local.cafeSent = false; }, 3000); } // 서버가 아직이라면 3초 뒤 다시
  }
  const t = CAFE_SEATS[mine].t;
  const mateSids = [...sitters].filter(([i, sid]) => i !== mine && CAFE_SEATS[i].t === t && sid !== room.sessionId).map(([, sid]) => sid);
  local.cafeMates = new Set(mateSids); // 수다 기록에 넣을 사람 ('say' 받을 때)
  cafeBar.set({ cf, left: local.cafeLeft ?? CAFE_EAT_TIME, cb: !!local.cafeBook, book: bookTitle(mine), mates: mateSids.map((sid) => players.get(sid)?.name ?? '친구') });
}
// 카페에 앉아 있는 동작: 음료는 홀짝 · 디저트는 냠냠 · 책을 펴면 읽기 (다 먹었으면 그냥 앉아 있기)
const cafeSitAnim = (t) => cafeAnim(local.cafeLeft > 0 ? room?.state.players.get(room.sessionId)?.cf : '', local.cafeBook, t);
// 자리에서 벗어난다 (몸은 그대로 두고 앉은 상태만 푼다). 카페에서 읽던 책은 덮는다
function leaveSeat() {
  local.sitting = null;
  if (local.cafeBook) { local.cafeBook = false; room?.send('cafeBook', false); }
}
function standUp() {
  if (local.sitting.cafe !== undefined) {
    const i = local.sitting.cafe;
    leaveSeat();
    me.setPose(...cafeSeatOut(i), CAFE_SEATS[i].rot);
    return;
  }
  if (local.sitting.hall !== undefined) {
    const i = local.sitting.hall;
    local.sitting = null;
    if (inRoom === HALL_LOT) me.setPose(...hallSeatOut(i), HALL_SEATS[i][2]);
    return;
  }
  if (local.sitting.seat !== undefined) {
    const { to, rot, out = rot } = local.sitting; // out: 걸어 나가는 쪽 (벤치·그네는 앞, 시소 끝·모닥불 둘레는 바깥)
    local.sitting = null;
    let [x, z] = to;
    for (let k = 0; k < 25 && villageBuild && decorSolid(x, z, villageBuild.decor, PLAYER_RADIUS); k++) { x += Math.sin(out) * 0.1; z += Math.cos(out) * 0.1; }
    me.setPose(x, z, out);
    return;
  }
  if (local.sitting.chair !== undefined) {
    const [cx, cz] = SALON_CHAIRS[local.sitting.chair];
    local.sitting = null;
    $id('salon-panel').classList.add('hidden');
    salonQuiz.reset();
    if (!local.salonFx) setMyLook(parseLook(mergeLook(myLookStr(), myLookStr(), true))); // 미리 입혀 보던 것을 원래대로
    if (inRoom === SALON_LOT) me.setPose(cx - 0.7, cz, -Math.PI / 2); // 의자 뒤(방 가운데 쪽)로 한 걸음
    return;
  }
  const i = local.sitting.i;
  local.sitting = null;
  const t = WORLD.trees[i];
  if (!t) return;
  const f = STUMP_R * t.s + PLAYER_RADIUS + 0.05; // 밑동 밖으로 한 걸음
  me.setPose(t.x + Math.sin(me.targetRot) * f, t.z + Math.cos(me.targetRot) * f, me.targetRot);
}

function shovelTarget() {
  const fx = Math.sin(me.targetRot);
  const fz = Math.cos(me.targetRot);
  const ax = me.x + fx * DIG_AHEAD;
  const az = me.z + fz * DIG_AHEAD;
  let fill = null;
  let best = DIG_HOLE.r + 0.35;
  for (const [id, h] of holes) {
    const d = Math.min(Math.hypot(h.x - ax, h.z - az), Math.hypot(h.x - me.x, h.z - me.z) - 0.2);
    if (d < best) { best = d; fill = { fill: id, x: h.x, z: h.z }; }
  }
  if (fill) return fill;
  const st = nearStump(ax, az, 0.45);
  if (st >= 0) return { stump: st, x: WORLD.trees[st].x, z: WORLD.trees[st].z }; // 밑동 뿌리째 파내기
  if (village.nearRock(ax, az, 0.5) >= 0) return { rock: true }; // 바위는 삽으로 못 판다 (곡괭이로 캔다)
  for (const [id, pl] of plants) if (Math.hypot(pl.x - ax, pl.z - az) < DIG_HOLE.r * 1.6) return { unplant: id, x: pl.x, z: pl.z };
  const gx = snapGrid(ax), gz = snapGrid(az); // 서버처럼 1m 칸으로 맞춰 본다 (내 마당 가장자리·텐트 옆)
  return groundKind(gx, gz, homeZone(myHome())) && !(inMyYard(gx, gz) && houseSolid(gx, gz, homeArr)) ? { dig: true, x: ax, z: az } : null;
}
function useShovel() {
  if (local.actLeft > 0 || !me) return;
  if (toolBroken('shovel')) { toast('삽이 부서졌어요. 작업장 작업대에서 새로 만들어 봐요'); return; }
  const t = shovelTarget();
  if (!t) { toast('여기는 팔 수 없어요. 풀밭이나 모래사장에서 G를 눌러 보세요'); return; }
  if (t.rock) { toast('바위는 삽으로 팔 수 없어요. 곡괭이로 찍으면 돌이 나와요'); return; }
  if (t.fill || t.unplant || t.stump !== undefined) me.setPose(me.x, me.z, Math.atan2(t.x - me.x, t.z - me.z)); // 덮을 구덩이·파낼 밑동 쪽으로 돌아섬
  local.shovel = t;
  startAct(t.fill ? ANIM.FILL : ANIM.DIG); // 덮을 때는 흙을 긁어 넣고 톡톡 다지는 동작
}

// 심기: 가방에서 과일·꽃을 누르면, 가까운 구덩이에 넣고 흙을 덮는다 (덮기 동작). 구덩이가 없으면 안내만
function nearHole() {
  let best = null;
  let bestD = 1.6;
  for (const [id, h] of holes) {
    const d = Math.hypot(h.x - me.x, h.z - me.z);
    if (d < bestD) { bestD = d; best = { id, ...h }; }
  }
  return best;
}
function plantItem(item, name) {
  if (!me) return false;
  const h = nearHole();
  if (!h) return false;
  if (local.actLeft > 0) return true;
  me.setPose(me.x, me.z, Math.atan2(h.x - me.x, h.z - me.z));
  local.shovel = { plant: h.id, item, x: h.x, z: h.z };
  startAct(ANIM.FILL);
  toast(`구덩이에 ${eul(name)} 심었어요! 조금 지나면 자라요`);
  return true;
}
// 꽃 꺾기: 가까운 꽃 번호 (WORLD.flowers) 또는 -1
function nearFlower(x, z) {
  let best = -1;
  let bestD = PICK_FLOWER_REACH;
  WORLD.flowers.forEach((f, i) => {
    if (FLOWERS_GONE.has(i)) return; // 꺾여서 다시 피기를 기다리는 꽃
    const d = Math.hypot(f.x - x, f.z - z);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

// 지금 떠 있는지: 점프·공중 공격·내리찍기 동작 중 발이 땅에 닿기 전 (닿은 뒤 일어서는 동안은 땅 위로 본다)
function inAir() {
  if (!AIRBORNE.has(local.act) || local.actLeft <= 0) return false;
  return actTime(local.act) - local.actLeft < landAt(local.act);
}
// 그 동작에서 발이 땅에 닿는 때 (초)
function landAt(a) {
  return a === ANIM.NINJA_JUMP2 || a === ANIM.STAR_AIR2 ? NINJA_JUMP.land
    : a === ANIM.NINJA_DIVE ? (local.diveFrom ?? 0.2) + NINJA_DIVE.raise + NINJA_DIVE.time
    : a === ANIM.FLIP || a === ANIM.NINJA_FLIP || a === ANIM.SMASH_SLAM || a === ANIM.SLASH_SLAM || a === ANIM.GREAT_SLAM || a === ANIM.TWIN_SLAM || a === ANIM.HEAL_SLAM ? LAND.flip
    : a === ANIM.BOW_SLAM ? BOW_SLAM_LAND
    : DIVES.has(a) ? (local.diveFrom ?? 0.2) + DIVE.raise + DIVE.time / DIVE.rate
    : LAND.jump; // 점프·점프 공격
}

function startAct(a) {
  if (local.actLeft > 0) return; // 하던 동작이 끝나야 다음 동작
  local.act = a;
  local.actLeft = actTime(a);
}

// Z 는 공격만 한다. 무기를 들지 않았으면(맨손·도끼·낚싯대·잠자리채·삽) 아무것도 하지 않는다 (생활은 G로만)
const NOT_WEAPON = new Set(['none', 'axe', 'rod', 'net', 'shovel', 'pickaxe', 'can', 'slingshot']);
function clickAction() {
  if (local.fishing) return null;
  if (NOT_WEAPON.has(TOOLS[local.tool]) && myWeapon() > 0) equipTool(myWeapon()); // 생활 도구를 든 채 Z: 무기로 바꿔 든다 (낚싯대를 든 채 던전에 가면 Z가 듣지 않았다)
  return NOT_WEAPON.has(TOOLS[local.tool]) ? null : 'attack';
}

// ── 채팅: 왼쪽 아래 칸. Enter(또는 칸 누르기)로 쓰고 Enter 로 보내면 머리 위 말풍선 + 채팅창에 모두에게 보인다. Esc 로 그만 쓰기 ──
const chatForm = $id('chat-form');
const chatInput = $id('chat-input');
const chatLog = $id('chat-log');
function openChat() {
  if (!me || !room) return;
  chatInput.focus();
}
function closeChat() {
  chatInput.value = '';
  chatInput.blur();
}
chatInput.addEventListener('focus', () => input.enable(false)); // 쓰는 동안 캐릭터가 움직이지 않게
chatInput.addEventListener('blur', () => input.enable(true));
chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (text) room?.send('say', text);
  closeChat();
});
chatInput.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeChat(); });
$id('chat-send').addEventListener('mousedown', (e) => e.preventDefault()); // 보내기를 눌러도 단추에 초점이 남지 않게 (남으면 점프·Enter 가 단추를 다시 누른다)
const NAME_INKS = ['#2f6db3', '#b0446a', '#3c7d35', '#8a5a14', '#7a4fb0', '#1f7a78']; // 채팅 이름 색: 같은 이름은 늘 같은 색
function logChat(name, text, sys) {
  const line = document.createElement('p');
  if (sys) line.className = 'sys';
  if (name) {
    const who = document.createElement('b');
    who.textContent = name;
    who.style.color = NAME_INKS[[...name].reduce((h, c) => (h * 31 + c.codePointAt(0)) >>> 0, 7) % NAME_INKS.length];
    line.append(who, ' ');
  }
  line.append(text);
  chatLog.append(line);
  while (chatLog.childElementCount > 50) chatLog.firstElementChild.remove();
  chatLog.scrollTop = chatLog.scrollHeight; // 새 말이 오면 늘 맨 아래로
}
// 접혀 있거나 대화 장면이라 안 보이던 동안 온 말은 위의 줄이 듣지 않는다: 다시 보일 때(크기가 바뀔 때) 맨 아래로
new ResizeObserver(() => { chatLog.scrollTop = chatLog.scrollHeight; }).observe(chatLog);
// 채팅창 접기·펴기 (접으면 쓰는 칸만). 다음에 들어와도 그대로
const chatBox = $id('chat');
chatBox.classList.toggle('min', (store.get(localStorage, 'chatMin') ?? (matchMedia('(max-width: 600px), (max-height: 500px)').matches ? '1' : '0')) === '1'); // 휴대폰은 펴 두면 행동 단추를 덮어서 접은 채 시작
$id('chat-min').addEventListener('click', () => {
  const min = chatBox.classList.toggle('min');
  $id('chat-min').innerHTML = min ? ICO.plus : ICO.minus;
  store.set(localStorage, 'chatMin', min ? '1' : '0');
});
if (chatBox.classList.contains('min')) $id('chat-min').innerHTML = ICO.plus;
// 왼쪽 창(장비·스킬 등)이 채팅창을 덮지 않게 채팅창이 차지한 자리를 알려 준다 (style.css --chat-room · --chat-side)
function measureChat() {
  const r = chatBox.getBoundingClientRect();
  if (!r.width) return; // 안 보일 때는 앞의 값 그대로
  document.body.style.setProperty('--chat-room', `${Math.ceil(innerHeight - r.top + 20)}px`); // 20: 위로 걸친 이름표 + 틈
  document.body.style.setProperty('--chat-side', `${Math.ceil(r.right + 10)}px`);
}
new ResizeObserver(measureChat).observe(chatBox);
addEventListener('resize', measureChat);
$id('unstuck-btn').addEventListener('click', () => room?.send('unstuck')); // 끼임 탈출 (서버가 빈 자리를 찾아 'fix'로 옮겨 줌)
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const panels = [ui.inv, dexPanel, infoPanel, skillPanel, questPanel, dailyPanel, mailPanel, titlePanel, equipPanel, $id('look-panel'), $id('party-panel'), $id('keyset-panel'), peekPanel, peekMenu];
    const anyOpen = panels.some((p) => !p.classList.contains('hidden')) || (tossBox && !tossBox.classList.contains('hidden')) || buildOpen || local.fitting || clothOpen;
    for (const p of panels) p.classList.add('hidden'); if (local.sitting?.chair !== undefined) standUp(); if (local.fitting) endFitting(); else if (clothOpen) openCloth(null); closeBuild(); tossBox?.classList.add('hidden');
    if (onDungeon && !anyOpen && !(e.target instanceof HTMLInputElement)) dungeon.toggleMenu(); // 던전: 열린 창이 없으면 던전 메뉴 (던전 나가기)
    else if (onRace && !anyOpen && !(e.target instanceof HTMLInputElement)) race.toggleMenu(); // 경주장: 방 나가기 메뉴
    else if (onRaid && !anyOpen && !(e.target instanceof HTMLInputElement)) toggleRaidMenu(); // 레이드: 언제든 나가기 메뉴
    else if (onAbyss && !anyOpen && !(e.target instanceof HTMLInputElement)) abyss.toggleLeave(); // 지하 던전: 그만하기 메뉴
    else if (onRush && !anyOpen && !(e.target instanceof HTMLInputElement)) monRush.toggleMenu(); // 야영지: 나가기 메뉴
  }
});
// 가방 칸을 게임 화면(땅)으로 끌어다 놓으면 하나를 발 옆에 버린다. 다른 친구도 주울 수 있고 3분 뒤 사라진다
// 직업 무기·도구·방어구·텐트 키트·화살·볼트는 땅에 안 떨어지고 아예 없어진다 (tossWhat gone): 묻고 나서 버린다
canvas.addEventListener('dragover', (e) => e.preventDefault());
canvas.addEventListener('drop', (e) => {
  e.preventDefault();
  const key = e.dataTransfer.getData('text/plain');
  const slot = /^use:(\d)$/.exec(key); // 소모품 칸을 땅으로 끌어내면 그 칸을 비우고 가방으로 돌려놓는다 (버리지 않는다)
  if (slot) { setUseSlot(+slot[1], null); return; }
  const w = tossWhat(key);
  if (!w) return;
  if (w.gone) { openToss(key, { left: e.clientX, bottom: e.clientY }); return; }
  w.toss(1);
  toast(`${eul(w.name)} 땅에 버렸어요`);
});
const TOSSABLE = /^(?:f|flower|seed|dug|fossil|fish|stone|craft|wood|loot|bug|home|pot|mush|net|pet):(.+)$/; // 땅에 떨어뜨리는 가방 칸 (가방 물건)
const tossName = (id) => (id.includes('@') ? plantLabel(id) : CRAFT_BY_ID[id]?.name ?? itemName(id));
// 가방 칸 하나를 버리면 어떻게 되나: { name, have, gone: 땅에 안 떨어지고 없어짐, count: 개수를 묻는다, toss(n) } | null
function tossWhat(key) {
  const m = TOSSABLE.exec(key);
  if (m) return bag.get(m[1]) > 0 && { name: tossName(m[1]), have: bag.get(m[1]), count: false, toss: (n) => room?.send('toss', n > 1 ? [m[1], n] : m[1]) };
  const [k, id] = key.split(/:(.+)/);
  if (k === 't' && invItems.includes(+id)) return { name: toolLabel(TOOLS[+id]), have: 1, gone: true, toss: () => room?.send('tossGear', ['t', TOOLS[+id]]) };
  if (k === 'ar' && myArmors.includes(id)) return { name: ARMOR_BY_ID[id].name, have: 1, gone: true, toss: () => room?.send('tossGear', ['ar', id]) };
  if (k === 'kit' && homeList.get(myLot)?.home?.kit) return { name: homeList.get(myLot).home.lv ? '집 키트' : '텐트 키트', have: 1, gone: true, toss: () => room?.send('tossKit') };
  if (k === 'arrow' && local.arrows > 0) return { name: '화살', have: local.arrows, gone: true, count: true, toss: (n) => setArrows(local.arrows - n) };
  if (k === 'bolt' && local.bolts > 0) return { name: '석궁 볼트', have: local.bolts, gone: true, count: true, toss: (n) => setBolts(local.bolts - n) };
  return null;
}
// Shift 를 누른 채 가방 물건을 누르면 몇 개 버릴지 적는 칸이 뜬다. 버린 만큼이 한 덩이로 발 옆에 떨어지고 (모양은 한 개일 때와 같다),
// 주우면 그 개수만큼 가방에 들어온다 (서버 'toss' [물건, 개수] · 'grab'). 버린 것을 주우면 경험치는 없다
// 아예 없어지는 것은 한 번 더 묻는다 (개수 칸은 화살·볼트만)
const tossBox = document.createElement('form');
tossBox.id = 'toss-box';
tossBox.className = 'card hidden';
tossBox.innerHTML = '<p></p><div><input type="number" min="1" step="1" inputmode="numeric" aria-label="버릴 개수"><button type="submit">버리기</button><button type="button">그만</button></div>';
document.body.appendChild(tossBox);
const tossInput = tossBox.querySelector('input');
let tossKey = null;
const closeToss = () => { tossKey = null; tossBox.classList.add('hidden'); };
function openToss(key, r) {
  const w = tossWhat(key);
  if (!w) return;
  tossKey = key;
  const ask = w.gone ? `${eul(w.name)} 버리면 땅에 떨어지지 않고 아예 없어져요.` : '';
  const many = !w.gone || w.count;
  tossBox.querySelector('p').textContent = many ? `${ask} ${w.name} 몇 개 버릴까요? (가진 것 ${w.have}개)`.trim() : `${ask} 버릴까요?`;
  tossInput.hidden = !many;
  tossInput.max = String(w.have);
  tossInput.value = String(w.have);
  tossBox.classList.remove('hidden');
  tossBox.style.left = `${Math.max(8, Math.min(innerWidth - tossBox.offsetWidth - 8, r.left))}px`;
  tossBox.style.top = `${Math.max(8, Math.min(innerHeight - tossBox.offsetHeight - 8, r.bottom + 6))}px`;
  if (many) { tossInput.focus(); tossInput.select(); } else tossBox.querySelector('button[type="submit"]').focus();
}
tossBox.addEventListener('submit', (e) => {
  e.preventDefault();
  const w = tossKey && tossWhat(tossKey);
  const n = w && (tossInput.hidden ? 1 : Math.min(w.have, Math.floor(Number(tossInput.value))));
  closeToss();
  if (!w || !(n > 0)) return;
  w.toss(n);
  toast(w.gone ? `${eul(w.name)}${w.count ? ` ${n}개` : ''} 버렸어요` : `${eul(w.name)} ${n}개 땅에 버렸어요`);
});
tossBox.querySelector('button[type="button"]').addEventListener('click', closeToss);
tossBox.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeToss(); });
ui.inv.addEventListener('click', (e) => {
  if (!e.shiftKey) return;
  const c = e.target.closest('.inv-grid [data-key]');
  if (!c || !tossWhat(c.dataset.key)) return;
  e.preventDefault();
  e.stopPropagation(); // 그 칸을 그냥 누른 것(먹기·들기 등)은 하지 않는다
  openToss(c.dataset.key, c.getBoundingClientRect());
}, { capture: true });
// 손가락으로는 끌어다 버리기·Shift 가 안 되니, 가방 물건을 꾹(0.55초) 누르면 버리기 칸을 연다
let bagTouch = false;
let bagHeld = false;
let bagHold = 0;
let bagAt = [0, 0];
const stopBagHold = () => clearTimeout(bagHold);
ui.inv.addEventListener('pointerdown', (e) => {
  bagTouch = e.pointerType !== 'mouse';
  bagHeld = false;
  stopBagHold();
  const c = bagTouch && e.target.closest('.inv-grid [data-key]');
  if (!c || !tossWhat(c.dataset.key)) return;
  const { key } = c.dataset;
  const r = c.getBoundingClientRect();
  bagAt = [e.clientX, e.clientY];
  bagHold = setTimeout(() => { bagHeld = true; openToss(key, r); }, 550);
}, { capture: true });
ui.inv.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - bagAt[0], e.clientY - bagAt[1]) > 10) stopBagHold(); }, { capture: true });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, stopBagHold, { capture: true });
ui.inv.addEventListener('dragstart', (e) => { if (bagTouch) { e.preventDefault(); e.stopPropagation(); } }, { capture: true }); // 꾹 누르기와 겹치지 않게
ui.inv.addEventListener('click', (e) => { if (bagHeld) { bagHeld = false; e.preventDefault(); e.stopPropagation(); } }, { capture: true }); // 꾹 누른 뒤 떼는 것은 먹기·들기가 아니다
// 창 제목 옆 ? : 그 창의 사용법 글을 여닫는다 (lines.js TIP_BTN)
document.addEventListener('click', (e) => e.target.closest?.('[data-tip]')?.closest('.card')?.classList.toggle('tips'));
// 펼치는 칸(우리반 진행상황·조작키)의 ✕: 접는다
for (const b of document.querySelectorAll('details > .win-x')) b.addEventListener('click', () => { b.parentNode.open = false; });
// 창마다 오른쪽 위 ✕ 닫기 버튼. 창 내용을 innerHTML 로 다시 그리면 버튼이 지워지므로 그때마다 다시 붙인다
for (const [panel, close] of [[ui.inv], [dexPanel], [infoPanel], [skillPanel], [questPanel], [dailyPanel], [equipPanel], [$id('look-panel')], [$id('party-panel')], [peekPanel], [buildPanel, closeBuild], [shopPanel, closeShop],
  [$id('cloth-panel'), () => { if (local.fitting) endFitting(); else { if (clothOpen?.ask) local.fitAsked = true; openCloth(null); } }], [mailPanel], [titlePanel], [dailyPop], [raidPop], [fpsMenu, closeFpsMenu], [$id('salon-panel'), () => (local.sitting?.chair !== undefined ? standUp() : $id('salon-panel').classList.add('hidden'))]]) {
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'win-x';
  x.innerHTML = ICO.x;
  x.setAttribute('aria-label', '창 닫기');
  x.addEventListener('pointerdown', (e) => e.stopPropagation()); // 제목줄 끌기·게임 조작과 안 겹치게
  x.addEventListener('click', () => (close ? close() : panel.classList.add('hidden')));
  const attach = () => { if (x.parentNode !== panel) panel.prepend(x); };
  attach();
  new MutationObserver((ms) => {
    attach();
    if (ms.some((m) => m.type === 'attributes') && !panel.classList.contains('hidden')) tut.fold(panel.getBoundingClientRect()); // 창이 열리면 겹치는 안내 카드를 접는다
  }).observe(panel, { childList: true, attributes: true, attributeFilter: ['class'] });
}
// 창 끌어 옮기기: 메뉴에서 여는 창(가방·도감·내 정보·스킬·퀘스트·꾸미기·진행상황·조작키)과 공사 창.
// 제목줄은 잡자마자 끌린다. 창의 빈 곳(버튼·입력칸·칸 안 물건이 아닌 곳)도 잡고 6px 넘게 움직이면 끌린다:
// 조금도 안 움직이고 떼면 그냥 누른 것이라 창 안 단추·칸 누르기와 안 겹친다. 손가락으로 창 안을 쓸면 창 안 스크롤이 먼저다
// fixed: 메뉴 옆에 붙어 펼쳐지는 칸(진행상황·조작키)은 한 번 옮기면 화면 기준 자리로 바꾼다
const NO_DRAG = 'button, input, select, textarea, a, summary, label, [draggable="true"], .win-x';
function makeDraggable(panel, { fixed = false } = {}) {
  let drag = null;
  const key = `panelPos:${panel.id}`;
  const place = (x, y) => {
    const s = panel.style;
    if (fixed) s.position = 'fixed';
    s.left = `${Math.max(0, Math.min(innerWidth - Math.min(panel.offsetWidth || 80, innerWidth), x))}px`;
    s.top = `${Math.max(0, Math.min(innerHeight - 40, y))}px`; // 화면이 작아졌어도 제목줄은 보이게
    s.right = 'auto';
    s.transform = 'none'; // 가운데 맞춤(translate)으로 놓인 창도 끈 자리 그대로 (파티원 체력바)
  };
  const saved = store.get(localStorage, key)?.split(',').map(Number);
  if (saved?.length === 2 && saved.every(Number.isFinite)) place(saved[0], saved[1]);
  panel.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const title = panel.querySelector('h3');
    const onTitle = title && e.target.closest('h3') === title && !e.target.closest('.win-x, button'); // 제목줄 단추(옷장 ✕ 등)는 끌지 않고 누른다
    if (!onTitle) {
      if (e.target.closest(NO_DRAG)) return;
      if (e.target === panel && e.offsetX > panel.clientWidth) return; // 스크롤 막대
    }
    const r = panel.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY, on: onTitle, id: e.pointerId };
    if (onTitle) {
      e.preventDefault();
      e.stopPropagation();
      panel.setPointerCapture(e.pointerId);
    }
  });
  // 움직임·떼기는 창 밖에서도 받는다: 빈 곳을 잡고 빠르게 끌면 손이 첫 움직임 전에 창 밖으로 나간다
  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.on = true;
      panel.setPointerCapture(e.pointerId);
    }
    e.preventDefault();
    place(e.clientX - drag.dx, e.clientY - drag.dy);
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = drag.on;
    drag = null;
    if (!moved) return;
    if (panel.style.left) store.set(localStorage, key, `${parseFloat(panel.style.left)},${parseFloat(panel.style.top)}`);
    // 끌고 나서 손을 뗄 때 따라오는 누르기(click)는 버린다: 그 자리 단추가 눌리지 않게 (click 은 손을 뗀 바로 뒤에 온다)
    const eat = (c) => { c.stopPropagation(); c.preventDefault(); };
    addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', eat, { capture: true }), 0);
  };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
}
for (const panel of [ui.inv, dexPanel, infoPanel, skillPanel, questPanel, dailyPanel, mailPanel, titlePanel, equipPanel, $id('look-panel'), $id('salon-panel'), $id('cloth-panel'), $id('build-panel'), $id('party-panel'), $id('party-hud'), $id('quest-track'), $id('keyset-panel'), peekPanel]) makeDraggable(panel);
for (const panel of [$id('progress-list')]) makeDraggable(panel, { fixed: true });
addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing || document.activeElement === chatInput) return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  e.preventDefault();
  openChat();
});

const input = createInput({
  onAction(name) {
    if (!me || local.talk) return;
    if (isDown() && /^(attack|jump|dodge|pick|life|lifeTool|unstuck|talk|(skill|use|emote)[0-9])$/.test(name)) return; // 쓰러져 있는 동안: 창 열기·지도·채팅만 된다
    if (onRace && race.stunned() && /^(attack|jump|dodge|skill[1-8])$/.test(name)) return; // 경주장: 장애물에 맞아 밀려나는 동안
    if (name === 'attack') name = clickAction();
    if (!name) return;
    if (name === 'menu') { if (onArena) openFpsMenu('main'); return; } // 대결장 메뉴 버튼 (Esc 와 같음)
    if (name === 'crouch') return; // 대결장 앉기: 누르고 있는 동안 (updateMe 가 본다)
    if (onArena && (name === 'skill4' || name === 'skill8')) { duelReload(); return; } // 대결장: R(F 도) 은 화살 채우기
    if (/^skill[1-8]$/.test(name)) { useSlot(Number(name[5]) - 1); return; } // Q·W·E·R·A·S·D·F: 스킬 칸
    if (name === 'skills') { toggleSkillPanel(); return; } // K: 스킬 창
    if (name === 'quests') { toggleQuestPanel(); return; } // J: 퀘스트 창
    if (name === 'talk') { // H: 가까운 고양이와 이야기
      if (local.camel) { camelOff(); return; }
      if (local.sled) { sledOff(); return; }
      if (onArena || onRace || !canTalk()) return;
      const stop = stopHere();
      if (stop >= 0) { talkStop(stop); return; }
      const rest = restHere();
      if (rest >= 0) { talkRest(rest); return; }
      const merc = mercs.near(me.x, me.z, CAT_GREET_REACH);
      if (merc >= 0) { talkMerc(merc); return; }
      const cat = catNpcs.nearCat(me.x, me.z, CAT_GREET_REACH, catWaiting);
      if (cat >= 0) talkCat(cat); else toast('고양이 가까이에서 H를 누르면 이야기할 수 있어요');
      return;
    }
    if (name === 'party' && party.invite()) return; // 파티장이 친구 곁에 있으면 파티 키는 초대
    if (name === 'equip' || name === 'party' || name === 'look' || name === 'unstuck') { if (name !== 'look' || !$id('look-btn').classList.contains('hidden')) $id(`${name}-btn`).click(); return; } // 메뉴 단추와 같은 일
    if (name === 'progress') { const d = $id('progress'); d.open = !d.open; $id('menu').classList.toggle('open', d.open); return; } // 진행상황: 메뉴를 펼쳐 보여 준다
    if (name === 'map') { minimap.toggleBig(); return; } // M: 큰 지도 (작은 지도를 눌러도 열림)
    if (name === 'behind') { local.recenter = me.targetRot + Math.PI; return; } // V: 누른 순간 보던 쪽의 등 뒤로 스르르 (그 뒤에 돌아도 따라가지 않음)
    if (onArena && duel.down() && (name === 'jump' || name === 'dodge')) { duel.watchNext(); return; } // 대결장에서 쓰러져 관전하는 동안: 스페이스로 볼 팀원 바꾸기
    if (name === 'jump') {
      if (onRace && !race.canJump()) return; // 경주장: 내려앉고 잠깐 쉬어야 다시 뛴다
      if (onArena || onRace) { if (!inAir() && local.hurt <= 0 && !local.crouch) startAct(ANIM.JUMP); return; } // 대결장·경주장: 점프만 (공중제비 없음, 앉아서는 못 뜀)
      // 더블 점프: 떠 있는 동안 한 번 더 누르면 앞으로 공중제비
      const up = actTime(local.act) - local.actLeft;
      // 닌자(표창을 든 동안): 트리플 점프. 점프 → 공중에서 한 번 더 도약 → 공중제비
      const triple = local.tool === SHURI && myJ2 === 'ninja';
      if (triple && local.act === ANIM.JUMP && local.actLeft > 0 && up > 0.12 && up < 0.7) {
        local.act = ANIM.NINJA_JUMP2;
        local.actLeft = actTime(ANIM.NINJA_JUMP2);
      } else if (triple && local.act === ANIM.NINJA_JUMP2 && local.actLeft > 0 && up > 0.1 && up < NINJA_JUMP.land - 0.12) {
        local.act = ANIM.NINJA_FLIP;
        local.actLeft = actTime(ANIM.NINJA_FLIP);
      } else if (local.act === ANIM.JUMP && local.actLeft > 0 && up > 0.12 && up < 0.7) {
        local.act = ANIM.FLIP;
        local.actLeft = actTime(ANIM.FLIP);
      } else startAct(ANIM.JUMP);
    }
    else if (name === 'dodge') {
      if (onArena) return; // 대결장: 구르기 없음 (스페이스바는 점프)
      if (canTeleport(myJob, myJ2) && !onRace) { teleport(); return; } // 마법사 2차 전직: 구르기 대신 텔레포트 (경주장은 모두 같게 구르기)
      // 맞는 중·쿨타임·떠 있는 동안(점프·공중 공격·내리찍기 착지 전)에는 못 한다.
      // 땅에서 하는 공격은 휘두르는 도중이라도 끊고 바로 구른다 (끊긴 공격은 맞히지 않는다)
      // 방향키(조이스틱)를 누르고 있으면 그쪽으로, 아니면 보던 쪽(정면)으로
      if (local.hurt > 0 || local.dodge > -ab.dodgeCool * (rogueOn() && hasteOn(me) ? SKILLS.haste.dodge : 1) || inAir()) return; // 쾌속: 구르기를 두 배로 자주
      local.diveQueued = false;
      local.charged = false;
      if (local.fishing) stopFishing();
      // 닌자(표창을 든 동안): 달리는 중이면 구르기 대신 순식간에 앞으로 내달린다 (JOB2.ninja.step). 걸을 때·서 있을 때는 구르기
      // 마나(JOB2.ninja.step.mp)를 쓴다. 모자라면 마나 칸만 깜빡이고 그냥 구른다
      const dashing = !onRace && local.tool === SHURI && myJ2 === 'ninja' && input.read().run && input.read().mag > 0;
      if (dashing && stats.mp < JOB2.ninja.step.mp) statShort('mp');
      const step = dashing && stats.mp >= JOB2.ninja.step.mp && useMana(JOB2.ninja.step.mp) ? JOB2.ninja.step : null;
      if (step) room?.send('ninjaStep'); // 서버가 대시 거리만큼 이동 허용을 더해 준다 (달리며 잇달아 쓰면 뒤로 되돌려졌다)
      local.act = step ? ANIM.NINJA_STEP : ANIM.ROLL;
      local.actLeft = actTime(local.act);
      local.dodge = step ? step.time : DODGE.time;
      local.dodgeSpeed = step ? step.dist / step.time : DODGE.speed;
      if (step) FX.burst('dust', 6, me.x, me.groundY + 0.1, me.z, { floor: me.groundY, power: 0.7 });
      const inp = input.read();
      local.dodgeRot = inp.mag > 0
        ? Math.atan2(inp.x * Math.cos(moveYaw()) + inp.z * Math.sin(moveYaw()), -inp.x * Math.sin(moveYaw()) + inp.z * Math.cos(moveYaw()))
        : me.targetRot;
      me.setPose(me.x, me.z, local.dodgeRot);
    }
    else if (EMOTES[name] !== undefined) startAct(EMOTES[name]);
    else if (name === 'lifeTool') {
      if (onArena) { duelReload(); return; } // 대결장: R 은 화살 채우기
      nextLifeTool();
    } else if (/^use[1-4]$/.test(name)) {
      if (!onArena) eatSlot(Number(name[3]) - 1); // 숫자 키 1~4: 소모품 칸 먹기
    } else if (name === 'inv') {
      ui.inv.classList.toggle('hidden');
      dexPanel.classList.add('hidden'); // 가방과 도감은 같은 자리에 열려서 하나만
      renderInv();
    } else if (name === 'info') {
      infoPanel.classList.toggle('hidden');
      infoDetail = false; // 열 때마다 간단히부터
      skillPanel.classList.add('hidden'); // 내 정보와 스킬 창은 같은 자리에 열려서 하나만
      questPanel.classList.add('hidden');
      equipPanel.classList.add('hidden');
      renderInfo();
    } else if (name === 'dex') {
      dexPanel.classList.toggle('hidden');
      renderDex();
      ui.inv.classList.add('hidden');
    } else if (name === 'attack') {
      // 한 번 누르면 한 번만 휘두른다: 휘두르는 중에 또 눌러도 다음 타를 예약하지 않는다 (이어 치기는 꾹 누르고 있을 때만)
      if (local.hurt > 0) return;
      if (local.tool === CROSS) { crossFire(); return; }
      if (local.tool === SHURI) { starFire(true); return; }
      if (isBow(local.tool)) { drawBow(); return; }
      if (TOOLS[local.tool] === 'stormBand') { // 나무 팔찌 (전격술사): 앞쪽 몬스터에게 번개를 잇는다 (꾹 누르면 계속, updateMe 가 지진다)
        if (local.actLeft > 0 || !useMana(ZAP.cost)) return;
        startAct(ANIM.STORM_ZAP);
        local.zapT = 0;
        local.zapNext = ZAP_OUT; // 팔을 다 뻗은 뒤 첫 번
        local.zapWorn = -9;
        return;
      }
      if (isStaff(local.tool)) { // 마나를 써서 바라보는 쪽으로 에너지 볼
        if (local.actLeft > 0 || !useMana(BOLT.cost)) return;
        startAct(ANIM.STAFF_CAST);
        return;
      }
      // 몽둥이와 목검은 같은 흐름: 점프 중이면 공중 공격, 더블 점프 중이면 착지하며 내리치기, 달리는 중이면 대시 공격, 아니면 1타
      // (계속 누르면 아래에서 다음 타로 이어진다)
      // 단검도 같은 흐름: 점프 중이면 공중에서 베기, 더블 점프 중이면 앞 아래로 내려가며 베기, 달리는 중이면 숙여 달려들며 베기
      const sword = swingAs(TOOLS[local.tool]) === 'woodSword'; // 기사 검도 목검 동작
      const great = TOOLS[local.tool] === GREAT_TOOL; // 대검: 점프하면 내려베기, 더블 점프하면 착지하며 내려찍기, 달리면 올려베기 (1타는 누르고 있으면 2타·3타로)
      const twin = TOOLS[local.tool] === 'twinSword'; // 나무 쌍검 (쌍검사): 목검과 같은 흐름, 땅에서는 양손 번갈아 베기
      const knife = TOOLS[local.tool] === 'woodKnife'; // 어쌔신 나무 나이프: 땅에서 찌르기 1~3타만 (점프·대시 공격은 아직 없음)
      const cross = isCross(TOOLS[local.tool]); // 힐러 나무 십자가 · 2차 무기 셋(아직은 십자가 동작). 목검과 같은 흐름, 땅에서는 내려찍기. 하프는 안고 뜯는 무기라 점프·대시 공격이 없다
      if (!sword && !great && !twin && !knife && !cross && TOOLS[local.tool] !== 'club' && !isDagger(local.tool)) return;
      // 점프·더블 점프·대시 공격은 어느 무기든 마나를 쓰지 않는다
      if (knife && local.hurt <= 0) {
        // 어쌔신 그림자 걸음: 점프·더블 점프 중이거나 달리다 누르면 공격하지 않고 앞쪽 몬스터 등 뒤로 미끄러져 간다 (앞에 몬스터가 없으면 아래 평소대로)
        const inp0 = input.read();
        const air = (local.act === ANIM.JUMP || local.act === ANIM.FLIP) && local.actLeft > 0;
        const dash = local.actLeft <= 0 && inp0.run && inp0.mag > 0;
        const S0 = JOB2.assassin.slip;
        const t = (air || dash) && myJ2 === 'assassin' ? knifeTarget(S0.range, S0.cone, false) : null;
        if (t?.to && stats.mp < S0.mp) statShort('mp'); // 마나가 모자라면 미끄러지지 않고 평소대로 (알림 글은 띄우지 않는다: 달리며 누를 때마다 뜨면 시끄럽다)
        else if (t?.to) { startSlip(t.mon, S0.time, t.to); useMana(S0.mp); local.act = ANIM.KNIFE_SLIP; local.actLeft = actTime(ANIM.KNIFE_SLIP); input.stopRun(); return; }
      }
      const A = knife ? { first: ANIM.KNIFE1 }
        : cross ? { first: crossFirst(), ...(TOOLS[local.tool] === 'woodHarp' ? null : { air: ANIM.HEAL_AIR, slam: ANIM.HEAL_SLAM, dash: ANIM.HEAL_DASH }) }
        : great ? { air: ANIM.GREAT_AIR, slam: ANIM.GREAT_SLAM, dash: ANIM.GREAT_DASH, first: ANIM.GREAT_SLASH }
        : isDagger(local.tool) ? { air: ANIM.DAGGER_AIR, slam: ANIM.DAGGER_SLAM, dash: ANIM.DAGGER_DASH, first: ANIM.DAGGER1 }
        : sword ? { air: ANIM.SLASH_AIR, slam: ANIM.SLASH_SLAM, dash: ANIM.SLASH_DASH, first: ANIM.SLASH1 }
          : twin ? { air: ANIM.TWIN_AIR, slam: ANIM.TWIN_SLAM, dash: ANIM.TWIN_DASH, first: ANIM.TWIN1 }
          : { air: ANIM.SMASH_AIR, slam: ANIM.SMASH_SLAM, dash: ANIM.SMASH_DASH, first: ANIM.SMASH };
      const el = actTime(local.act) - local.actLeft; // 지금 동작이 흐른 시간
      // 마우스 쪽으로 돌아서지 않고 바라보던 방향 그대로 휘두른다
      if (A.air && local.act === ANIM.JUMP && local.actLeft > 0 && el > 0.08 && el < 0.5) {
        // 공중 공격: 뛰어오른 높이를 그대로 이어받아 공중에서 휘두른다 (길이가 점프와 같아 남은 시간도 그대로)
        local.act = A.air;
        if (great) local.actLeft += GREAT_AIR.extra; // 대검 점프 공격은 점프보다 길다 (내려벤 뒤 칼을 거둔다)
        local.airFrom = el; // 단검: 점프 공격 2타로 넘어가는 때를 여기서부터 잰다
      } else if (A.slam && local.act === ANIM.FLIP && local.actLeft > 0 && el < 0.5) {
        // 더블 점프 뒤 공격: 착지하며 땅을 내리찍는다 (목검은 내려벤다)
        // 단검은 공중제비를 막 시작했을 때 누르면 기억해 두었다가 DIVE.from 초에 시작한다 (아래 매 장면 처리)
        if (isDagger(local.tool) && el < DIVE.from) { local.diveQueued = true; return; }
        startSlam(A.slam, el);
      } else if ((twin && twinChain()) || job2Chain()) {
        // 쌍검사 대시·더블 점프 X자 뒤 · 2차 전직 무기 대시·더블 점프 공격 뒤: 곧장 1타
      } else if (local.actLeft <= 0) {
        const inp = input.read();
        if (A.dash && inp.run && inp.mag > 0) { startAct(A.dash); input.stopRun(); } // 달리던 방향 그대로 뛰어들며 내리친다 (목검은 가로로 벤다)
        else startAct(A.first);
      }
    } else if (name === 'pick') {
      // F: 떨어진 과일이 가까이 있으면 줍고, 없으면 과일나무를 흔들어 과일을 떨어뜨린다
      if (local.actLeft > 0) return;
      if (local.sitting && local.sitting.chair === undefined) { if (local.sitting.t > SIT_DOWN_TIME) standUp(); return; } // 앉아 있으면 일어난다 (옆자리로 옮겨 앉지 않게)
      const caught = race.grab(me, others); // 경주장: 곁의 친구를 두 손으로 붙잡는다
      if (caught) { me.setPose(me.x, me.z, Math.atan2(caught.x - me.x, caught.z - me.z)); startAct(ANIM.TREE_SHAKE); return; }
      const d = local.clickDrop ?? nearDrop(me.x, me.z); // 마우스로 콕 누른 것이 있으면 그것부터
      local.clickDrop = null;
      const door = !d && !onField && doorNear(me.x, me.z); // 집 문 앞: 들어가기 · 나가기
      if (door) { if (door.museum) room?.send('museumGo'); else if (door.stairs != null) room?.send('homeStairs'); else if (door.visit) room?.send(door.out ? 'visitOut' : 'visitIn', door.visit); else room?.send(door.in ? 'homeIn' : 'homeOut', door.in); return; }
      if (!d && inRoom === CLOTHES_LOT && accShopNear(me.x, me.z)) { // 소품샵 진열대 앞: 소품 창 (열면 진열대를 보고 서고, 카메라가 얼굴 앞으로)
        if (!clothOpen?.acc) { me.setPose(me.x, me.z, Math.atan2(ACC_SHOP.x - me.x, ACC_SHOP.z - me.z)); local.salonYaw = 0.35; local.salonPitch = 0.1; }
        openCloth(clothOpen?.acc ? null : { acc: true }); return;
      }
      const doll = !d && inRoom === CLOTHES_LOT ? displayNear(me.x, me.z) : -1; // 옷가게 마네킹·벽 진열 앞: 그 옷 창
      if (doll >= 0) { openCloth({ doll }); return; }
      if (!d && atWardrobe()) { openCloth(clothOpen?.wardrobe ? null : { wardrobe: true }); return; } // 내 집 옷장 앞: 갈아입기
      const chair = !d && inRoom === SALON_LOT ? salonChairNear(me.x, me.z) : -1; // 미용실 의자 앞: 앉으면 머리·얼굴 창
      if (chair >= 0) { sitChair(chair); return; }
      const cseat = !d && !onField ? cafeSeatFree(me.x, me.z) : -1; // 카페 안·테라스 의자
      if (cseat >= 0) { sitCafe(cseat); return; }
      const cm = !d && inRoom === GACHA_LOT && buildLevel(villageBuild, 'gacha') >= 1 ? clawMachineNear(me.x, me.z) : -1; // 가차샵 인형뽑기 기계 앞: 한 판 (돈은 서버가 받는다)
      if (cm >= 0) { room?.send('clawStart', cm); return; }
      const hseat = !d && inRoom === HALL_LOT ? hallSeatNear(me.x, me.z, HALL_SIT, hallTaken()) : -1; // 마을회관 의자·소파
      if (hseat >= 0) { sitHall(hseat); return; }
      const seat = !d && !onField && !inRoom && villageBuild ? seatNear(me.x, me.z, villageBuild.decor, takenSeats()) : null; // 마을 꾸밈 의자·모닥불 둘레
      if (seat) { sitDecor(seat); return; }
      const npcAt = !d && !onField ? (counter.near(me.x, me.z) ? 'shop' : flowerBench.near(me.x, me.z) ? 'flower' : museumDesk.near(me.x, me.z) ? 'museum' : bench.near(me.x, me.z) ? 'make' : furnBench.near(me.x, me.z) ? 'furn' : pharmBench.near(me.x, me.z) ? 'pharm' : orchardBench.near(me.x, me.z) ? 'orchard' : ranchBench.near(me.x, me.z) ? 'ranch' : forgeBench.near(me.x, me.z) ? 'forge' : cafeBench.near(me.x, me.z) ? 'cafe' : gachaBench.near(me.x, me.z) ? 'gacha' : trainBench.near(me.x, me.z) ? 'train' : mercDesk.near(me.x, me.z) ? 'merc' : magicBench.near(me.x, me.z) ? 'magic' : easel.near(me.x, me.z) ? 'art' : hallDesk.near(me.x, me.z) ? 'desk' : boardSpot.near(me.x, me.z) ? 'board' : storeChest.near(me.x, me.z) ? 'store' : !inRoom && donateBox.near(me.x, me.z) ? 'donate' : myLot && !inRoom && (nearAt(myHome()?.at, me.x, me.z, 0.8) || inMyYard(me.x, me.z)) ? 'home' : myLot && inRoom === myLot ? 'deco' : null) : null; // 계산대 앞: 상점 창 · 작업대 앞: 만들기 창 · 공방 작업대 앞: 가구 · 마을회관 창구: 꾸미기·업그레이드·집 창구 탭 · 내 집 앞: 문 표지
      if (npcAt === 'desk') { if (hallOpen()) { closeShop(); closeBuild(); } else openHallDesk(); return; } // 마을회관 창구: 지난번 탭으로
      if (npcAt === 'deco') { openDeco('room'); return; } // 내 집 안: 집 꾸미기 화면
      if (npcAt) { if (shopOpen === npcAt) closeShop(); else openShop(npcAt); return; }
      const frame = !d ? artFrameNear(me.x, me.z) : -1; // 미술관 그림 앞: 크게 보기 (◀ ▶ 로 다른 그림도)
      if (frame >= 0) { openViewer({ gallery: () => galleryData, mine: () => myArt, send: (t, m) => room?.send(t, m) }, frame); return; }
      if (!d && starNear(me.x, me.z)) { openBest(weekArt); return; }
      const pitch = !d && pitchSpot(); // 텐트 키트를 들고 집 짓는 구역: 바라보는 쪽에 텐트 치기
      if (pitch) { if (pitch.why) toast(pitch.why); else room?.send('homePlace', pitch.at); return; }
      const site = !d && !onField && buildSpot(me.x, me.z); // 공사 표지판 앞: 공사 창을 열고 닫는다
      if (site) { if (buildOpen === site) closeBuild(); else openBuild(site, { x: me.x, z: me.z }); return; }
      const pt = d ? null : plantTreeNear(me.x, me.z); // 심어 키운 과일나무 (과수원 · 마당 …)
      if (pt) { local.picked = { shakePlant: pt.id }; holdTool(0); me.setPose(me.x, me.z, Math.atan2(pt.x - me.x, pt.z - me.z)); startAct(ANIM.TREE_SHAKE); return; }
      const t = d ? null : findFruit(me.x, me.z);
      if (!d && !t && nearDrop(me.x, me.z, true)) { toast(dgBoxDiff(drops.get(nearDrop(me.x, me.z, true).id)?.f) >= 0 ? '다른 친구의 보상 상자예요. 내 상자를 찾아 열어요' : '이 부산물은 그 몬스터를 때린 친구만 주울 수 있어요'); return; }
      if (!d && !t) return;
      const item = d && drops.get(d.id)?.f;
      if (d && bagRoom(bag, item, myBl) <= 0) { toast(fullText(bag, item, WOOD_BY_ID[item]?.name ?? STONE_BY_ID[item]?.name ?? FOSSIL_BY_ID[item]?.name ?? RELIC_BY_ID[item]?.name ?? LOOT_BY_ID[item]?.name ?? FRUIT_NAMES[item])); return; }
      const aim = d ?? t;
      local.picked = d ? { grab: d.id, x: d.x, z: d.z } : { shake: t.pick, x: t.x, z: t.z };
      holdTool(0);
      me.setPose(me.x, me.z, Math.atan2(aim.x - me.x, aim.z - me.z)); // 줍거나 흔들 쪽으로 돌아섬
      startAct(d ? ANIM.POCKET : ANIM.TREE_SHAKE);
    } else if (name === 'life') {
      // 손에 무엇을 들었든, 가장 가까운 생활 대상에 맞는 도구를 꺼내 들고 한다 (끝나면 고른 장비로 돌아온다)
      if (local.fishing) {
        if (local.fishing.id) reel(); // 물고기가 온 뒤에는 G = 낚아채기 (톡톡 중이면 너무 이름)
        else { stopFishing(); toast('낚싯줄을 감았어요'); }
        return;
      }
      if (local.actLeft > 0) return;
      if (onRace) { toast('경주장에서는 도구를 쓸 수 없어요'); return; } // 물이 가까워 달리다 말고 낚시를 하던 것
      // 눈덩이를 굴리는 중이면 G = 내려놓아 몸통 · 몸통 곁이면 머리 얹기 (server/snow.js)
      if (room?.state.players.get(room.sessionId)?.sb) { holdTool(0); room.send('snow'); local.snowAct = true; startAct(ANIM.GATHER); return; }
      // 땅에 놓인 눈덩이 곁이면 G = 잡아서 굴리기 (고양이·꽃 곁에 있어도 눈덩이 먼저)
      if (!inRoom && !onField && snowBallNear(me.x, me.z)) { holdTool(0); room.send('snow'); local.snowAct = true; startAct(ANIM.GATHER); return; }
      // 잠자리채를 들고 있으면 G = 바라보는 쪽으로 휘두르기 (곤충이 없어도)
      if (TOOLS[local.equip] === 'net') { swingNet(null); return; }
      if (TOOLS[local.equip] === 'shovel') { useShovel(); return; } // 삽을 들고 있으면 G = 앞 땅 파기·구덩이 덮기
      if (TOOLS[local.equip] === 'slingshot') { startSlingAim(); return; } // 새총을 들고 있으면 G = 겨누기 (풍선이 없어도)
      const t = findLife(me.x, me.z, lifeSpots, hasLifeTool);
      const want = !t && findLife(me.x, me.z, lifeSpots); // 가까이 있지만 도구가 없어 못 하는 것
      // 눈이 쌓였는데 곁에 할 것이 없으면: 눈덩이가 어디쯤 있는지 서버가 알려 준다 (snowNo)
      if (!t && !want && room?.state.sg >= SNOW.need * 100 && !inRoom && !onField) { room.send('snow'); return; }
      if (want) { toast(`${iga(TOOL_KIND[want.tool] ?? EQUIPMENT[want.tool].label)} 없어요. 작업장 작업대에서 만들어 봐요 (꽃은 맨손으로 G)`); return; }
      if (!t) { toast(waterNear(me.x, me.z) ? '물에 조금 더 다가가서 G를 눌러요' : '곤충·나무·바위·물가·꽃 가까이에서 G를 눌러 보세요'); return; }
      if (toolBroken(t.tool)) { toast(`${iga(TOOL_KIND[t.tool] ?? EQUIPMENT[t.tool].label)} 부서졌어요. 작업장 작업대에서 새로 만들어 봐요`); return; }
      if (t.tool === 'net') { swingNet(t); return; }
      me.setPose(me.x, me.z, Math.atan2(t.x - me.x, t.z - me.z)); // 대상 쪽으로 돌아섬 (낚시도 물 쪽을 보고 던짐)
      if (t.tool === 'rod') { startFishing(); return; }
      if (t.tool === 'can') {
        if (flowerPlants.get(t.id)?.w) { toast('이 꽃은 오늘 벌써 물을 줬어요. 내일 또 주세요'); return; }
        local.water = t.id;
      }
      holdTool(TOOLS.indexOf(t.tool));
      startAct(LIFE[t.tool].anim);
    }
  },
  onOrbit(dx, dy) {
    if (local.fitting) { local.fitYaw -= dx * 0.006; local.fitPitch = THREE.MathUtils.clamp(local.fitPitch + dy * 0.004, -0.3, 1.0); return; } // 피팅룸: 나를 둘러 돌려 본다
    if (local.sitting?.chair !== undefined || clothOpen?.acc) { local.salonYaw = THREE.MathUtils.clamp((local.salonYaw ?? 0) - dx * 0.006, -1.4, 1.4); local.salonPitch = THREE.MathUtils.clamp((local.salonPitch ?? 0.12) + dy * 0.004, -0.2, 0.8); return; } // 미용실 의자: 머리 둘레를 돌려 본다 (뒤로는 거울·벽이라 옆까지만)
    if (fpsOn()) { if (performance.now() - fpsMouseAt > 500) fpsTurn(dx, dy); return; } // 1인칭: 마우스는 움직임으로 (위 mousemove), 터치는 끌어서
    const sa = local.act === ANIM.SLING_AIM && local.actLeft > 0 && local.slingAim;
    if (sa) { sa.yaw -= dx * SLING.drag; sa.pitch = THREE.MathUtils.clamp(sa.pitch - dy * SLING.drag, SLING.pitchMin, SLING.pitchMax); return; }
    local.recenter = null; // 손으로 돌리면 V 로 돌아가던 것은 그만
    local.yawVel = 0; // V 의 남은 회전이 매 장면 목표를 덮어써 끌기가 안 먹던 것
    camGoal.yaw -= dx * 0.006;
    camGoal.pitch = THREE.MathUtils.clamp(camGoal.pitch + dy * 0.004, CAM_PITCH_MIN, 1.3);
    saveCam();
  },
  onTap: (x, y) => { if (!local.talk) openPeekMenu(x, y); }, // 손가락으로 친구를 콕: 친구 메뉴
  onZoom(dy) {
    camGoal.zoom = THREE.MathUtils.clamp(camGoal.zoom * Math.exp(dy * 0.0012), ZOOM_MIN, ZOOM_MAX);
    saveCam();
  },
});

let lookSendTimer = 0;
const lookEditor = createLookEditor({
  panel: $id('look-panel'),
  button: $id('look-btn'),
  getColor: () => me?.colorIndex ?? chosenColor,
  onChange(look) {
    store.set(localStorage, 'look', JSON.stringify(look));
    setMyLook(parseLook(mergeLook(look, room?.state.players.get(room?.sessionId)?.look ?? look))); // 머리·얼굴은 서버가 아는 것 (미용실에서만 바뀐다)
    // 여러 번 연달아 고르면 마지막 것만 보냄 (서버는 너무 잦은 변경을 무시)
    clearTimeout(lookSendTimer);
    lookSendTimer = setTimeout(() => room?.send('look', look), 300);
  },
});
// ── 옷가게 창 (마네킹 앞 · 피팅룸 · 집 옷장) ──
// 메뉴의 꾸미기 단추(L) = 내 옷장: 어디서나 가진 옷을 갈아입는다 (사는 것만 옷가게에서, 2026-12-17). 다시 누르면 닫는다
$id('look-btn').onclick = () => openCloth(clothOpen?.wardrobe ? null : { wardrobe: true, menu: true });
let myClothes = []; // 산 옷 id (서버 cl)
let clothOpen = null; // { doll: 마네킹 번호 } · { fitting: true } · { acc: true } (소품샵) · { wardrobe: true } · null
let clothTrying = {}; // 피팅룸에서 입어 보는 옷: 자리 → 옷 id (내 화면에서만)
const clothPanel = $id('cloth-panel');
const myLook = () => parseLook(room?.state.players.get(room?.sessionId)?.look);
const myPName = () => room?.state.players.get(room?.sessionId)?.name ?? '';
const jobPick = () => getJobPick(myPName()); // 1차 전직 퀘스트에서 고른 직업 (이 기기에 기억, client/src/job-pick.js)
function atWardrobe() {
  const e = myLot && inRoom === myLot && homeList.get(myLot);
  return !!e && nearFurn(myLot, e.home, 'wardrobe', me.x, me.z, 1.3);
}
// 입어 보는 옷을 내 모습에 (없으면 원래 모습으로)
function showTrying() {
  let look = myLook();
  for (const [slot, id] of Object.entries(clothTrying)) look = wearLook(look, slot, CLOTH_BY_ID[id]);
  setMyLook(look);
}
function openCloth(what) {
  clothOpen = what;
  if (!what && Object.keys(clothTrying).length) { clothTrying = {}; showTrying(); }
  clothPanel.classList.toggle('hidden', !what);
  renderCloth();
}
// 입어 보기 · 써 보기: 누르면 입고, 다시 누르면 벗는다 (내 화면에서만)
function toggleTry(id) {
  const c = CLOTH_BY_ID[id];
  if (clothTrying[c.slot] === id) delete clothTrying[c.slot]; else clothTrying[c.slot] = id;
  showTrying();
  renderCloth();
}
function renderCloth() {
  if (!clothOpen) return;
  const send = (t, m) => room?.send(t, m);
  if (clothOpen.doll !== undefined) renderMannequin(clothPanel, { id: clothesView.idAt(clothOpen.doll), own: myClothes, money, send });
  else if (clothOpen.fitting) renderFitting(clothPanel, { stock: todayStock(), own: myClothes, money, trying: clothTrying, send, setTrying: toggleTry });
  else if (clothOpen.acc) renderAccShop(clothPanel, { own: myClothes, money, trying: clothTrying, send, setTrying: toggleTry });
  else if (clothOpen.wardrobe) renderWardrobe(clothPanel, { own: myClothes, look: myLook(), send, orig: origList(room?.state.players.get(room?.sessionId)?.co), tab: clothOpen.tab, setTab: (t) => { clothOpen.tab = t; renderCloth(); } });
  else if (clothOpen.ask) { // 피팅룸 앞: 쓸지 묻는다
    clothPanel.innerHTML = '<h3>피팅룸</h3><p class="salon-q">피팅룸을 이용할까요?</p><div class="look-row"><button type="button" data-yes="1">예</button><button type="button" data-no="1">아니오</button></div>';
    clothPanel.querySelector('button[data-yes]').onclick = startFitting;
    clothPanel.querySelector('button[data-no]').onclick = () => { local.fitAsked = true; openCloth(null); };
  }
  if (clothOpen?.fitting) clothPanel.querySelector('button[data-leave]')?.addEventListener('click', endFitting);
  if (clothOpen && (clothOpen.doll !== undefined || clothOpen.acc)) { // 마네킹·소품샵 창: [옷 보기 | 건물 업그레이드]
    const what = clothOpen;
    bldTabs(clothPanel, 'clothes', { label: what.acc ? '소품 보기' : '옷 보기', leave: () => openCloth(null), open: () => { closeBuild(); openCloth(what); } });
  }
}
// ── 피팅룸 쓰기: 커튼 앞에서 예 하면 안으로 들어가 거울 앞에 선다 (움직이지 않음). 카메라는 거울 쪽에서 비추고 마우스로 돌린다 ──
const FIT_EYE = new THREE.Vector3(FIT_AT[0], 0.72, FIT_AT[1]); // 카메라가 바라보는 점 (가슴께)
const FIT_DIST = 2.6; // 카메라 거리 (칸 벽에 닿으면 그 안쪽으로)
const fitDir = new THREE.Vector3();
let fitBlend = 0; // 1 이면 피팅룸 카메라
function startFitting() {
  local.fitAsked = true;
  for (const o of others.values()) if (inFitting(o.char.x, o.char.z)) { toast('다른 친구가 피팅룸을 쓰고 있어요. 조금 뒤에 다시 와요'); openCloth(null); return; }
  local.fitting = true;
  local.fitYaw = Math.PI; // 거울 쪽(-z)에서 정면으로
  local.fitPitch = 0.12;
  fadeScreen();
  me.setPose(FIT_AT[0], FIT_AT[1], Math.PI);
  openCloth({ fitting: true });
}
function endFitting() {
  if (!local.fitting) return;
  local.fitting = false;
  local.fitAsked = true; // 커튼 앞으로 나오자마자 또 묻지 않게
  fadeScreen();
  openCloth(null); // 사지 않고 입어 보던 옷은 원래대로
  me.setPose(FIT_DOOR[0], FIT_DOOR[1], 0); // 커튼 밖으로
}
// 매 장면: 피팅룸에 있는 동안 카메라는 나를 둘러 돈다 (마우스로 끌어 돌리기). 늘 같은 거리에서 보고,
// 카메라와 나 사이에 있는 칸 벽·커튼은 그리지 않는다 (카메라 앞쪽 잘림면을 칸 가장자리까지 민다)
function fitCamera() {
  fitBlend = local.fitting ? 1 : 0;
  if (!fitBlend) return;
  const p = local.fitPitch;
  fitDir.set(Math.sin(local.fitYaw) * Math.cos(p), Math.sin(p), Math.cos(local.fitYaw) * Math.cos(p));
  const lo = [FITTING.x0 + 0.15, 0.12, FITTING.z0 + 0.08], hi = [FITTING.x1 - 0.08, 2.1, FITTING.z1 - 0.08];
  let t = FIT_DIST;
  ['x', 'y', 'z'].forEach((a, i) => {
    const d = fitDir[a];
    if (d > 1e-4) t = Math.min(t, (hi[i] - FIT_EYE[a]) / d);
    else if (d < -1e-4) t = Math.min(t, (lo[i] - FIT_EYE[a]) / d);
  });
  camera.position.copy(FIT_EYE).addScaledVector(fitDir, FIT_DIST);
  camera.lookAt(FIT_EYE);
  const near = Math.max(0.1, FIT_DIST - Math.max(0.35, t) + 0.02);
  if (Math.abs(camera.near - near) > 1e-3) { camera.near = near; camera.updateProjectionMatrix(); }
}
// 보통 시점에서 가까이 보는 시점(eye 에서 look 을 봄)으로 k(0~1)만큼 넘어간다 (미용실 의자 · 고양이와 이야기). dist: eye 와 look 사이
function closeUp(eye, look, k, dist) {
  if (k > 0.999) { camera.position.copy(eye); camera.lookAt(look); return; }
  const from = camera.position.clone();
  const fromLook = from.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(eye.distanceTo(from) + dist));
  camera.position.lerpVectors(from, eye, k);
  camera.lookAt(fromLook.lerp(look, k));
}
// 고양이와 이야기하는 동안: 둘의 옆모습이 함께 보이는 곳에서 가까이 (고양이 얼굴이 조금 더 보이게 비스듬히). 끝나면 보던 시점으로 스르르
const TALK_CAM = { dist: 4.8, tallDist: 6.2, pitch: 0.35, side: 1.2, deskPitch: 0.5, highPitch: 0.75, deskSide: 0.65, secs: 0.5, look: 0.95, down: 0.35, tallDown: 0.9 }; // 거리 (m) · 세로 화면 · 기울기 · 고양이 정면에서 옆으로 돈 각 · desk: 계산대 뒤 고양이는 물건에 가리지 않게 내 어깨너머로 높이서 · high: 데스크가 높은 박물관은 더 높이서 · 넘어가는 시간 (초) · 보는 높이 · 대화창에 가리지 않게 둘을 위로 올리는 양 (m)
let talkK = 0;
const talkEye = new THREE.Vector3(), talkLook = new THREE.Vector3(), talkMid = new THREE.Vector3();
function aimTalkCam(char, desk) { // desk: 계산대 뒤 고양이면 그 기울기
  const tall = innerHeight > innerWidth, dist = tall ? TALK_CAM.tallDist : TALK_CAM.dist;
  talkMid.set((me.x + char.x) / 2, (me.groundY + char.groundY) / 2 + TALK_CAM.look, (me.z + char.z) / 2);
  const front = Math.atan2(me.x - char.x, me.z - char.z); // 고양이가 보는 쪽
  const pitch = desk || TALK_CAM.pitch, side = desk ? TALK_CAM.deskSide : TALK_CAM.side;
  const flat = dist * Math.cos(pitch);
  // 양옆 가운데 덜 막힌 쪽, 같으면 지금 시점에서 덜 도는 쪽
  const best = [front + side, front - side].map((yaw) => {
    let cost = Math.abs(Math.atan2(Math.sin(yaw - cam.yaw), Math.cos(yaw - cam.yaw)));
    for (let d = 1; d < flat; d += 0.4) if (isBlocked(talkMid.x + Math.sin(yaw) * d, talkMid.z + Math.cos(yaw) * d, 0.2)) cost += 1;
    return { yaw, cost };
  }).sort((a, b) => a.cost - b.cost)[0].yaw;
  talkEye.set(talkMid.x + Math.sin(best) * flat, talkMid.y + dist * Math.sin(pitch), talkMid.z + Math.cos(best) * flat);
  if (inRoom === MERC_LOT) { // 용병 사무소: 옆·뒤 벽 안쪽에 머문다 (용병은 방 한가운데에도 있어 카메라가 벽 밖으로 나간다 · 앞벽은 낮아 넘어가도 된다)
    const { x, z, w, d } = MERC_ROOM;
    talkEye.x = THREE.MathUtils.clamp(talkEye.x, x - w / 2 + 0.6, x + w / 2 - 0.6);
    talkEye.z = Math.max(talkEye.z, z - d / 2 + 0.6);
  }
  talkLook.copy(talkMid);
  talkLook.y -= tall ? TALK_CAM.tallDown : TALK_CAM.down;
}
function talkCamera(dt) {
  if (!talkK && !local.talk) return;
  talkK = THREE.MathUtils.clamp(talkK + (local.talk ? dt : -dt) / TALK_CAM.secs, 0, 1);
  if (local.talk) {
    local.talkChar = local.talk.char;
    const dy = ((me.groundY + local.talkChar.groundY) / 2 + TALK_CAM.look - talkMid.y) * Math.min(1, dt * 8); // 다리·계단처럼 서 있는 높이가 바뀌면 따라간다
    for (const v of [talkMid, talkEye, talkLook]) v.y += dy;
  }
  for (const c of [me, local.talkChar]) { // 가까이서는 이름표·말풍선이 얼굴보다 크다 (이름과 말은 대화창에)
    if (c?.label) c.label.visible = talkK < 0.5;
    if (local.talk) c?.unsay();
  }
  closeUp(talkEye, talkLook, THREE.MathUtils.smoothstep(talkK, 0, 1), TALK_CAM.dist);
}
// 이야기하는 동안 둘 둘레(카메라 자리 조금 뒤까지)의 친구·고양이는 이 화면에서만 숨긴다: 한 고양이에게 여럿이 몰리면 큰 이름표와 몸이 화면을 메운다
function hidesTalk(char) {
  if (!local.talk || char === local.talk.char) return false;
  return Math.hypot(char.x - talkMid.x, char.z - talkMid.z) < Math.hypot(talkEye.x - talkMid.x, talkEye.z - talkMid.z) + 1;
}
// 미용실 의자에 앉아 있는 동안: 카메라가 거울 쪽(얼굴 앞)으로 스르르 돌아가 얼굴·머리를 가까이 비춘다.
// 마우스(손가락)로 끌면 머리 둘레를 돌려 본다. 머리는 화면 왼쪽에 두어 오른쪽 머리 하기 창에 가리지 않게
const SALON_CAM = { dist: 3.4, side: -0.5, ease: 4, tallDist: 4.4, tallDown: 0.5 }; // 머리에서 떨어진 거리 · 머리를 화면 왼쪽으로 비키는 양 (m) · 따라가는 빠르기 · 휴대폰 세로에서 떨어진 거리와 머리를 위로 올리는 양 (m)
let salonBlend = 0; // 1 이면 미용실 카메라
const salonHead = new THREE.Vector3(), salonEye = new THREE.Vector3(), salonLook = new THREE.Vector3(), salonSide = new THREE.Vector3();
function salonCamera(dt) {
  const acc = !!clothOpen?.acc && inRoom === CLOTHES_LOT && !!me; // 소품샵: 써 보는 소품이 잘 보이게 같은 얼굴 시점
  const on = (local.sitting?.chair !== undefined && inRoom === SALON_LOT && !!me) || acc;
  salonBlend += ((on ? 1 : 0) - salonBlend) * Math.min(1, dt * SALON_CAM.ease);
  if (salonBlend < 0.001 || !me) { // 다시 접속하는 동안(me 없음)에는 바로 보통 시점으로
    if (salonBlend > 0 && !fitBlend && !fpsOn() && camera.near !== 0.5) { camera.near = 0.5; camera.updateProjectionMatrix(); } // 일어나면 보통 시점 그대로
    salonBlend = 0;
    return;
  }
  const head = me?.villager?.rig?.head;
  if (head) { head.updateWorldMatrix(true, false); head.getWorldPosition(salonHead); salonHead.y += 0.12; } // 머리 가운데쯤
  else salonHead.set(me.x, 1.1, me.z);
  const yaw = local.salonYaw ?? 0, p = local.salonPitch ?? 0.12;
  // 앉으면 거울(+x)을 보므로 카메라는 +x 쪽(얼굴 앞)에서 머리를 본다. 소품샵은 진열대 쪽이 얼굴 앞. yaw 0 = 정면
  if (on) { local.camAcc = acc; local.camFront = acc ? Math.atan2(ACC_SHOP.z - me.z, ACC_SHOP.x - me.x) : 0; } // (보통 시점으로 돌아오는 동안은 그대로)
  const a = (local.camFront ?? 0) - yaw;
  const dx = Math.cos(a) * Math.cos(p), dz = Math.sin(a) * Math.cos(p), dy = Math.sin(p);
  const tall = innerWidth <= 600 && innerHeight > innerWidth, dist = tall ? SALON_CAM.tallDist : SALON_CAM.dist; // 휴대폰 세로: 창이 아래쪽 반에 뜬다 (style.css)
  salonEye.set(salonHead.x + dx * dist, salonHead.y + dy * dist, salonHead.z + dz * dist);
  salonSide.set(-dz, 0, dx).normalize(); // 카메라에서 본 오른쪽
  salonLook.copy(salonHead).addScaledVector(salonSide, tall ? 0 : SALON_CAM.side);
  if (tall) salonLook.y -= SALON_CAM.tallDown;
  if (me?.label) me.label.visible = salonBlend < 0.5; // 앉아 있는 동안 내 이름표는 숨긴다 (얼굴 뒤에 크게 보여서)
  closeUp(salonEye, salonLook, salonBlend, SALON_CAM.dist);
  // 카메라가 방 벽(거울 벽) 바깥에 있으면, 머리 쪽으로 방 안에 들어서는 곳까지는 그리지 않는다 (벽이 가리지 않게, 피팅룸과 같은 방법)
  const R = local.camAcc ? CLOTHES_ROOM : SALON_ROOM, lo = [R.x - R.w / 2 + 0.05, R.z - R.d / 2 + 0.05];
  const hi = local.camAcc ? [R.x + R.w / 2 - 0.05, ACC_SHOP.z - ACC_SHOP.d / 2 - 0.05] : [R.x + R.w / 2 - SALON_SHELF - 0.05, R.z + R.d / 2 - 0.05]; // 거울 벽 앞 선반 · 소품 진열대까지 넘어서 비춘다
  const c = camera.position, dir = salonHead.clone().sub(c), len = dir.length();
  dir.divideScalar(len);
  let enter = 0;
  [['x', 0], ['z', 1]].forEach(([a, i]) => {
    if (c[a] < lo[i] && dir[a] > 1e-4) enter = Math.max(enter, (lo[i] - c[a]) / dir[a]);
    if (c[a] > hi[i] && dir[a] < -1e-4) enter = Math.max(enter, (hi[i] - c[a]) / dir[a]);
  });
  const near = Math.min(Math.max(0.1, enter + 0.05), len - 0.6);
  if (Math.abs(camera.near - near) > 1e-3) { camera.near = near; camera.updateProjectionMatrix(); }
}
function fadeScreen() {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;background:#3a2a22;opacity:0.9;pointer-events:none;z-index:50;transition:opacity 0.45s ease-out';
  document.body.appendChild(d);
  requestAnimationFrame(() => requestAnimationFrame(() => { d.style.opacity = '0'; }));
  setTimeout(() => d.remove(), 600);
}
// 0.2초마다: 피팅룸에 들어서면 창을 열고 나가면 닫는다 · 마네킹·옷장에서 멀어지면 닫는다 · 진열이 바뀌면 마네킹을 새로
function clothTick() {
  const door = inRoom === CLOTHES_LOT && !local.fitting ? Math.hypot(me.x - FIT_DOOR[0], me.z - FIT_DOOR[1]) : 99;
  if (door > 1.4) local.fitAsked = false; // 커튼 앞을 떠나면 다음에 다시 묻는다
  if (local.fitting && !(inRoom === CLOTHES_LOT && inFitting(me.x, me.z))) endFitting(); // (끼임 탈출 등으로 밖에 나왔으면)
  if (!local.fitting && inRoom === CLOTHES_LOT && inFitting(me.x, me.z)) { me.setPose(FIT_DOOR[0], FIT_DOOR[1], 0); local.fitAsked = true; } // 피팅룸 안에서 다시 들어왔으면 (새로 고침 등) 커튼 밖으로
  if (door < 0.9 && !local.fitAsked && !clothOpen?.ask) openCloth({ ask: true });
  else if (door >= 0.9 && clothOpen?.ask) openCloth(null);
  else if (!local.fitting && clothOpen?.fitting) openCloth(null);
  else if (clothOpen?.doll !== undefined && (inRoom !== CLOTHES_LOT || displayNear(me.x, me.z, 1.8) !== clothOpen.doll)) openCloth(null);
  else if (clothOpen?.wardrobe && !clothOpen.menu && !atWardrobe()) openCloth(null); // 메뉴로 연 옷장은 걸어 다녀도 그대로
  else if (clothOpen?.acc && (inRoom !== CLOTHES_LOT || !accShopNear(me.x, me.z, 1.5))) openCloth(null); // 소품샵에서 멀어지면 (써 보던 것은 원래대로)
  if (inRoom === CLOTHES_LOT) clothesView.show(true, todayStock());
}
// 미용실 의자 창: 머리 하기 질문뿐 (머리 모양·머리색·눈·코·입이 한꺼번에 바뀐다)
$id('salon-panel').innerHTML = '<h3>미용실</h3>';
const salonQuizEl = document.createElement('div');
$id('salon-panel').append(salonQuizEl);
const myLookStr = () => room?.state.players.get(room?.sessionId)?.look;
const salonQuiz = createSalonQuiz(salonQuizEl, {
  send: (t, m) => room?.send(t, m), money: () => money,
  current: () => { const p = room?.state.players.get(room?.sessionId); return p ? lookFor(p.color, parseLook(p.look)) : {}; },
  // 고르는 동안 내 캐릭터에 미리 입혀 본다 (서버에는 머리 하기를 눌러야 바뀐다)
  preview: (patch) => { if (me && !local.salonFx) setMyLook(parseLook(patch ? mergeLook(myLookStr(), patch, true) : mergeLook(myLookStr(), myLookStr(), true))); },
});
// 머리 바뀌는 효과: 분홍 빛줄기가 머리로 모여들고 (0.8초) → 하얀 구름이 펑 · 별·꽃잎 색종이가 터지며 새 머리 (reveal)
const SALON_FX_GATHER = 0.8;
function salonFx(char, reveal) {
  if (!char) { reveal(); return; }
  const head = (out) => out.set(char.x, 0.95, char.z);
  let on = true;
  FX.gather(head, { dur: SALON_FX_GATHER, rate: 90, life: 0.18, radius: [0.7, 1.4], colors: [0xff9fb8, 0xffffff, 0xc7a8ff, 0xfff27a], alive: () => on });
  for (const k of [0.25, 0.5]) setTimeout(() => FX.burst('sparkle', 6, char.x, 1.0, char.z, { spread: Math.PI, power: 0.8 }), k * 1000); // 모이는 동안 반짝
  setTimeout(() => {
    on = false;
    for (let k = 0; k < 3; k++) FX.burst('cloud', 16, char.x, 0.5 + k * 0.32, char.z, { ring: true, power: 1, floor: 0 }); // 하얀 구름이 몸을 감싼다
    FX.burst('star', 16, char.x, 1.1, char.z, { ring: true, power: 1.3, floor: 0 });
    FX.burst('petal', 26, char.x, 1.3, char.z, { power: 1.5, floor: 0 }); // 색종이
    reveal();
  }, SALON_FX_GATHER * 1000);
}
// 화면이 하얗게 번쩍
function flashScreen() {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0.7;pointer-events:none;z-index:50;transition:opacity 0.6s ease-out';
  document.body.appendChild(d);
  requestAnimationFrame(() => requestAnimationFrame(() => { d.style.opacity = '0'; }));
  setTimeout(() => d.remove(), 700);
}
function parseLook(v) { try { return JSON.parse(v || '{}'); } catch { return {}; } }
lookEditor.set(parseLook(store.get(localStorage, 'look')));

let sentReach = 0; // 서버에 마지막으로 알린 보이는 거리(m)
let sentReachAt = 0;
function setPeople() {
  // players 에는 화면에 보이는 친구만 오므로 (서버 updateViews) 모두의 수는 online 으로 센다
  ui.people.textContent = `접속 ${room?.state?.online || room?.state?.players?.size || 0}명`; // 막 들어올 때는 명단이 아직 안 왔을 수 있다
  if (!peopleList.classList.contains('hidden')) room?.send('who'); // 펼쳐 둔 명단도 들어오고 나갈 때마다 새로
}
// 접속 버튼: 누르면 서버에 모두의 이름을 물어 아래에 펼친다 (다시 누르면 접는다)
const peopleList = $id('people-list');
ui.people.addEventListener('click', () => {
  ui.people.blur(); // 버튼에 남은 초점 때문에 Space(구르기)가 버튼을 또 누르지 않게
  if (!peopleList.classList.toggle('hidden')) room?.send('who');
});
// 접속 목록의 친구를 누르면 우클릭과 같은 작은 메뉴 (세부 정보 · 파티 초대/가입 신청). 멀리 있는 친구 정보는 서버에 묻는다
peopleList.addEventListener('click', (e) => {
  const li = e.target.closest('li[data-sid]');
  if (!li || !room || !me) return;
  peekSid = li.dataset.sid;
  if (!room.state.players.has(peekSid)) room.send('peek', peekSid);
  party.refresh();
  renderPeekMenu();
  peekMenu.classList.remove('hidden');
  const b = li.getBoundingClientRect();
  peekMenu.style.left = `${Math.max(8, Math.min(b.left, innerWidth - peekMenu.offsetWidth - 8))}px`;
  peekMenu.style.top = `${Math.max(8, Math.min(b.bottom + 4, innerHeight - peekMenu.offsetHeight - 8))}px`;
});

// 다른 학생 캐릭터 만들기는 무거워서 (느린 기기에서 0.3초 넘게, 처음 보는 꾸미기면 셰이더 준비까지 1초 가까이) 모두의 화면이 멈칫했다.
// 그래서 한 장면에 한 단계씩만 한다: 몸 만들기 → 툰·외곽선 → 셰이더는 그리기를 막지 않고 미리 준비(compileAsync) → 다 되면 장면에 넣기.
// 잠깐 나갔다 들어온 학생(새로고침·와이파이 끊김)은 1분 동안 만들어 둔 캐릭터를 그대로 다시 쓴다
const OTHER_SEG = 0.35; // 다른 학생 몸의 곡면 칸 수 배율 (내 캐릭터는 0.5): 한 명 삼각형 5.1만 → 3.2만, 바로 옆에 세워도 차이가 안 보인다
const pendingChars = new Map(); // 학생 id → { p, done, char, toned, ready }
const spareChars = new Map(); // 이름|색|외형 → { char, at }
const SPARE_MS = 60000;
const charKey = (p) => `${p.name}|${p.color}|${p.look}`;
// 텍스처를 화면에 처음 나올 때가 아니라 만들 때 미리 올린다 (compileAsync 는 셰이더만 준비한다).
// 안 하면 모여 있는 친구들이 한꺼번에 화면에 들어오는 순간(카메라를 돌림) 텍스처 200여 장을 한 장면에 올리느라 0.3초 멈췄다
// (2026-12-01 기록 '새 텍스처 216 · 그리기 193ms'). 이미 올린 것은 건너뛴다
function uploadTextures(root) {
  const mats = new Set(); // 같은 재질을 쓰는 부품이 많아 한 번씩만 훑는다
  root.traverse((o) => { for (const m of [].concat(o.material ?? [])) mats.add(m); });
  for (const m of mats) for (const k in m) if (m[k]?.isTexture) renderer.initTexture(m[k]);
}
// 친구 캐릭터 만들기의 어느 단계가 화면을 멈추는지 (서버 기록 [느린 단계]): 학생 기기에서 '그린 뒤 0.3~0.6초' 멈춤이 잦은데
// 이 PC 에서는 단계마다 0.02초라 어느 단계인지 가릴 수 없었다 (2026-12-10). 0.1초 넘은 단계만 알린다
function slowStep(what, t0) {
  const ms = performance.now() - t0;
  if (ms > 100) try { room?.send('slow', [what, Math.round(ms)]); } catch { /* 연결 끊김 */ }
}
// 내 외형 바꾸기 (옷 입어 보기·미용실·꾸미기 창): 몸을 한꺼번에 다시 만들면 버튼을 누를 때마다 학생 기기에서 0.3~0.5초 멈췄다 (2026-12-14 서버 기록 [멈춤] BUTTON.onclick).
// 친구 외형처럼 조각내어 buildPending 이 장면마다 이어 간다. 새 몸은 다 만든 뒤에 바꿔 끼우므로 그동안 옛 모습이 그대로 보인다. 또 바꾸면 하던 것은 버린다
function setMyLook(look) {
  if (!me) return;
  const key = JSON.stringify(look);
  if (me.lookKey === key) return; // 꾸미기 창에서 고른 외형을 서버가 0.3초 뒤 되돌려 보낸 것: 같은 몸을 또 만들었다
  me.lookKey = key;
  local.myLook = { char: me, job: me.lookSteps(look) };
}
// 한 단계를 했으면 true (할 것이 없거나 셰이더 준비를 기다리는 중이면 undefined)
let pendingAt = null; // 지금 만들고 있는 친구 (오류가 나면 그 친구만 버린다)
function buildPending() {
  const now = performance.now();
  if (local.myLook) { // 내 것은 한 장면에 8ms 까지 몰아서: 미리 보기가 늦게 바뀌면 답답하다 (조각 하나는 PC 에서 10ms 아래)
    const { char, job } = local.myLook;
    let done = char !== me;
    while (!done && !(done = job.next().done) && performance.now() - now < 8);
    if (done) local.myLook = null;
    slowStep('내 외형 조각', now);
    return true;
  }
  for (const [k, s] of spareChars) if (now - s.at > SPARE_MS) { s.char.dispose(); spareChars.delete(k); slowStep('버리기', now); }
  // 외형을 바꾼 친구: 새 몸을 장면마다 한 조각씩 (한꺼번에 다시 만들면 학생 기기에서 0.5초 멈췄다)
  for (const o of others.values()) if (o.lookJob) {
    if (o.lookJob.next().done) o.lookJob = null;
    slowStep('외형 조각', now);
    return true;
  }
  for (const [id, b] of pendingChars) {
    pendingAt = id;
    // 시야에 막 들어온 친구: 칸 값(색 번호·이름)이 아직 안 왔으면 올 때까지 기다린다
    // (2026-12-18 레이드 보스를 잡고 모두 한꺼번에 광장으로 옮겨질 때 색 번호 없이 만들다 오류 → 장면마다 되풀이되어 다른 친구들이 모두 멈춰 보였다)
    if (b.p.color == null || b.p.name == null) continue;
    if (!b.char) {
      const spare = spareChars.get(charKey(b.p));
      // 남겨 둔 캐릭터는 이미 툰·외곽선을 입혔고 셰이더도 준비돼 있다 (toned 를 빼면 다음 장면에 toon() 을 또 불러 몸을 다시 합쳤다)
      if (spare) { spareChars.delete(charKey(b.p)); b.char = spare.char; b.char.prev = null; b.toned = b.ready = true; continue; }
      b.char = new Character(b.p.name, b.p.color, parseLook(b.p.look), { deferToon: true, seg: OTHER_SEG, lazy: true });
      b.steps = b.char.villager.buildSteps(); // 몸은 장면마다 한 조각씩: 한꺼번에 만들면 학생 기기에서 0.3~0.5초 멈췄다
      slowStep('만들기', now);
      return true;
    }
    if (b.steps) {
      if (b.steps.next().done) b.steps = null;
      slowStep('몸 조각', now);
      return true;
    }
    if (!b.toned) {
      b.toonJob ??= b.char.toonSteps(); // 툰도 조각내어 (한 번에 하면 학생 기기에서 0.38초까지 멈췄다)
      if (!b.toonJob.next().done) { slowStep('툰 조각', now); return true; }
      b.toned = true;
      slowStep('툰', now);
      const t1 = performance.now();
      const ok = () => { b.ready = true; };
      compiled(b.char.root).then(ok, ok);
      uploadTextures(b.char.root);
      slowStep('셰이더·그림 올리기', t1);
      return true;
    }
    if (!b.ready) continue; // 셰이더 준비를 기다리는 동안 다음 학생 것을 만든다
    pendingChars.delete(id);
    b.done(b.char);
    slowStep('장면에 붙이기', now);
    return true;
  }
}

// keep: 같은 방에 다시 붙은 경우(와이파이가 잠깐 끊김) 만들어 둔 캐릭터를 버리지 않고 남겨 두었다가 그대로 다시 쓴다.
// 버리고 다시 만들면 학생 수만큼 몸·셰이더를 새로 만드느라, 다시 붙자마자 화면이 또 몇 초씩 멈췄다
let spareMe = null; // 남겨 둔 내 캐릭터 { char, key }
// 장면에서 빼서 남겨 둘 준비: 말풍선·휘두르던 자국이 그 자리에 굳어 남지 않게 치우고, 걷던 속도도 잊는다
function stashChar(char) {
  char.unsay();
  for (const k in char.trails) char.trails[k].dispose();
  char.trails = {};
  char.prev = null;
  char.root.removeFromParent();
}
function spareOther(key, char) {
  stashChar(char);
  spareChars.get(key)?.char.dispose(); // 같은 이름·색·외형이 이미 남아 있으면 그건 버린다
  spareChars.set(key, { char, at: performance.now() });
}
function clearPlayers(keep = false) {
  for (const o of others.values()) {
    if (keep) spareOther(o.key, o.char); else o.char.dispose();
  }
  others.clear();
  for (const b of pendingChars.values()) b.char?.dispose();
  pendingChars.clear();
  if (!keep) {
    for (const s of spareChars.values()) s.char.dispose();
    spareChars.clear();
  }
  spareMe?.char.dispose();
  spareMe = null;
  if (me) {
    if (keep && me.key) { stashChar(me); spareMe = { char: me, key: me.key }; } else me.dispose();
    me = null;
  }
}
// ── 셰이더 미리 준비: 로딩 화면이 떠 있는 동안 게임 중에 처음 나올 수 있는 것의 셰이더를 모두 만들어 둔다 ──
// 2026-12-01 수업: 학생 화면이 30~40초마다 몇 초씩 굳어 새로 고쳤다. 새로 고치기 직전 기록은 '마지막 장면 뒤 2~4초, 오래 걸린 계산 없음'
// = 자바스크립트가 아니라 그래픽(GPU)이 셰이더를 만드느라 장면을 못 내보낸 것. compileAsync 는 자바스크립트만 안 막을 뿐,
// 느린 기기 GPU 는 그동안 그리지 못한다. 그래서 예전처럼 게임 중에 장면마다 하나씩 준비하지 않고(들판 몬스터·도구),
// 로딩 화면 동안 다 준비한 뒤 로딩 화면을 걷는다: 들판 몬스터·풍경 → 친구 꾸미기 견본·도구 → 장면 전체 한 번
const warm = { jobs: 0, done: false, finalQueued: false, late: 0, progs: 0, used: new WeakSet() };
// 셰이더가 준비되면 끝나는 약속. three 는 기다리는 사이 재질이 버려지면(순간이동·친구가 나감) 오류를 던지고 끝났다는 말을 영영 안 해,
// 기다리던 친구 캐릭터가 안 나타나거나 로딩이 멈출 수 있었다: 8초가 지나면 그냥 넘어간다 (startLoop 와 같게)
const compiled = (root) => Promise.race([renderer.compileAsync(root, camera, scene), new Promise((r) => { setTimeout(r, 8000); })]);
function warmCompile(root) {
  warm.jobs++;
  const end = () => { warm.jobs--; };
  root.updateMatrixWorld(true);
  compiled(root).then(end, end);
  uploadTextures(root);
}
// 꾸미기 견본: 몸(남·여) × 옷마다 하나씩, 머리·모자·왕관·가방을 돌려 가며 (셰이더가 갈리는 것은 몸×옷·안경뿐이었다)
// 몸도 옷과 엮어야 한다: 여자 몸에 바지 없는 옷을 입으면 치마(무늬 있는 양면 조각)가 생겨 셰이더가 하나 더 든다.
// 예전에는 옷마다 몸을 하나만 골라 이 조합이 빠졌고, 그런 학생이 들어오면 로딩 뒤에 셰이더를 새로 만들었다 (2026-12-01 로컬 점검)
// 준비가 끝날 때까지 들고 있다가 버린다 (warmStep): 셰이더는 pinPrograms 가 붙잡는다
const warmChars = [];
// 견본 몸의 곡면 칸 수 배율: 셰이더는 모양이 얼마나 촘촘한지와 상관없어서 성글게 만든다 (견본 18명 만들기 이 PC 1.9초 → 줄어듦, 2027-01-01).
// 준비되는 셰이더 목록이 0.5 일 때와 똑같은지 확인했다
const WARM_SEG = 0.2;
const WARM_LOOKS = LOOK_OUTFITS.flatMap((outfit, i) => LOOK_BASES.map((base, b) => {
  const j = i * LOOK_BASES.length + b;
  // print: 눈사람 티처럼 가슴 그림이 있는 옷은 그 그림 재질의 셰이더가 따로다 (2026-12-14 옷 782가지를 하나씩 만들어 본 결과 빠진 것은 이것뿐)
  return { base, hair: LOOK_HAIRS[j % LOOK_HAIRS.length], outfit, hat: LOOK_HATS[j % LOOK_HATS.length], glasses: b === 0, crown: i % 2 === 0, backpack: i % 2 === 1, ...(j === 0 && { print: 'snowman' }) };
}));
const warmJobs = [
  ...WARM_LOOKS.map((look) => () => {
    const c = new Character('', 0, look, { seg: WARM_SEG });
    warmChars.push(c);
    warmCompile(c.root);
  }),
  // 도구마다 한 번씩 쥐어 본다 (도구 재질은 누가 쥐든 같아 한 번이면 된다): 안 하면 누가 그 도구를 처음 쥐는 순간마다 화면이 멈춘다
  ...TOOLS.map((tool) => () => {
    const c = warmChars[0];
    c.villager.equip(tool);
    warmCompile(c.root);
  }),
  // 휘두르기 자국 (fx.js Trail): 꼭짓점 색·투명·양면이라 셰이더가 따로다. 안 하면 누군가 처음 휘두르는 순간 화면이 멈칫한다
  () => {
    const t = FX.trail();
    warmChars.push({ root: t.mesh }); // 붙잡아 둔다 (준비가 끝나면 장면에서 뺀다)
    warmCompile(t.mesh);
  },
  // 몬스터 기술 낙서(똑딱이 볼펜 낙서 monsters/ttok.js · 크레용 낙서 kkreyong.js · 연필 점 낙서 plaza-monsters.js createMarks)는
  // 기술을 쓸 때 재질을 새로 만들고 흐려지면 버린다. 같은 꼴 재질로 셰이더를 미리 만들어 둔다 (셰이더가 갈리는 것만 맞추면 된다: 그림 유무·양면·여럿 그리기)
  () => {
    const g = new THREE.Group();
    const geo = new THREE.PlaneGeometry(0.01, 0.01);
    for (const map of [null, canvasTexture('crayonStroke', 256, 64, () => {})]) {
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.9, map, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.receiveShadow = true;
      g.add(m);
      // 구구 배 색칠(plaza-monsters.js paintMaterial): 끄레용이 칠하기 시작할 때 만드는 그림 있는 투명 기본 재질
      if (map) g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true })));
    }
    g.add(new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true }), 1));
    warmChars.push({ root: g }); // 붙잡아 둔다
    warmCompile(g);
  },
  // 빙결술사 얼음 (ice-fx.js): 처음 쏘거나 얼릴 때 셰이더를 만들면 그 순간 멈칫한다
  () => {
    const g = iceSamples();
    g.add(iceStormSample());
    warmChars.push({ root: g }); // 붙잡아 둔다
    warmCompile(g);
  },
  // 깊은 숲 반딧불·빛나는 버섯 (forest.js): 숲은 처음 다가갈 때 만들어서 장면 전체 준비에서 빠진다
  () => {
    const g = forestSamples();
    warmChars.push({ root: g }); // 붙잡아 둔다
    warmCompile(g);
  },
  // 힐러 이펙트(healer-fx.js)와 몸을 감싸는 보호막(shield-glow.js): 사제 '보호'는 파티 모두에게 한꺼번에 나온다
  () => {
    const g = HealerFx.samples();
    createShieldGlow(g).update(true, 0, 0.1);
    warmChars.push({ root: g }); // 붙잡아 둔다
    warmCompile(g);
  },
  // 마을 꾸밈 (decor.js): 입장한 뒤 서버 상태로 세워서 장면 전체 준비에서도 빠졌다. 등불 바닥 빛(HALO_MAT, 투명·꼭짓점색 기본 재질)이
  // 2026-12-11·14 테스트 서버 기록 [늦은 셰이더 무엇] 1위(64번). 꾸밈마다 하나씩 세워 셰이더를 만들어 둔다 (19가지, 모양은 어차피 캐시된다)
  () => {
    const g = new THREE.Group();
    const spots = Object.values(SPOT_BY_ID); // 꾸밈마다 제 종류 자리에: 바닥은 넓이(area)가 있어야 한다 (첫 자리가 의자 자리로 바뀐 뒤 바닥에서 오류가 나 뒤 준비가 빠졌다, 2026-12-21)
    for (const [id, d] of Object.entries(DECOR_BY_ID)) g.add(makeDecor(id, spots.find((p) => p.cat === d.cat) ?? spots[0]).g);
    // 학생 집(home.js: 밤에 창이 켜지는 litToon)·집 안 방(vertexColorToon)도 입장 뒤 서버 상태로 세운다 (기록 [늦은 셰이더 무엇] 'Mesh<Group MeshToonMaterial 꼭짓점색' 23번)
    const box = new THREE.BoxGeometry(0.01, 0.01, 0.01);
    for (const mat of [litToon(), vertexColorToon, skinToon]) g.add(addOutline(new THREE.Mesh(box, mat), 0.02));
    warmChars.push({ root: g }); // 붙잡아 둔다
    warmCompile(g);
  },
  // 던전·레이드 보스: 셰이더를 따로 쓰는데 던전·레이드를 출발할 때 만들어서 그때 태블릿 화면이 멈췄다
  // (애기곰 10개: 2026-12-10 테스트 서버 기록, 늦은 셰이더 50개가 모두 이것 · 레이드 티라노 1개: 기록 '들판 · Mesh<Group<… MeshToonMaterial 면2' 35번 · 엄마곰 2개).
  // 여기서 한 마리씩 만들어 준비하고, 준비가 끝나면 버린다 (셰이더는 pinPrograms 가 붙잡는다)
  ...[() => createAegomBoss(scene, { x: 0, z: 0 }), () => createRaidBoss(scene),
    () => createForestBoss(scene, { ...monsterOpts, kind: 'eomgom', lv: 1, x: 0, z: 0 })].map((make) => () => {
    const before = new Set(scene.children);
    warmMons.push(make());
    for (const o of scene.children) if (!before.has(o)) { warmCompile(o); o.visible = false; } // compile 은 숨긴 것도 본다
  }),
  // 안개 늪 찌릿 장어(3개)·테이프 거미(1개, 물감통 대장도 씀): 늪에서 처음 볼 때 멈칫했다
  ...['jangeo', 'geomi'].map((kind) => () => {
    const m = createPlazaMonsters(scene, { ...monsterOpts, id: `warm_${kind}`, x: 0, z: 0, kind });
    m.root.visible = false;
    warmMons.push(m);
    warmCompile(m.root);
  }),
];
const warmMons = []; // 셰이더 준비용으로 만든 보스·몬스터
// 한 번 만든 셰이더는 지우지 않게 붙잡는다: three 는 그 셰이더를 쓰는 재질이 모두 버려지면 셰이더도 지운다.
// 몬스터 기술 효과·말풍선·나간 친구 캐릭터처럼 만들었다 버리는 것은 다음에 또 나올 때마다 셰이더를 새로 만들어 화면이 멈췄다
// (2026-12-01 로컬 기록: 똑딱이·연필 낙서가 나올 때마다 셰이더 번호가 새로 붙음). 셰이더는 70개 남짓이라 붙잡아 둬도 메모리는 얼마 안 된다
const pinned = new WeakSet();
function pinPrograms() {
  for (const p of renderer.info.programs ?? []) if (!pinned.has(p)) { pinned.add(p); p.usedTimes++; }
}
// 다음 준비 하나를 한다. 할 것이 남았으면 true
function warmStep() {
  if (fieldJobs.length) {
    const m = fieldJobs.shift()();
    if (m) { // 마을 몬스터 만들기는 아무것도 돌려주지 않는다
      m.root.visible = fieldShown();
      fieldMonsters.push(m);
      warmCompile(m.root); // compile 은 숨긴 것도 본다
    }
    if (!fieldJobs.length) warmCompile(field.group); // 들판 풍경(나무·풀·땅)
    return true;
  }
  if (warmJobs.length) { warmJobs.shift()(); return true; }
  if (warm.done) return false;
  if (warm.jobs) return false; // 앞의 것이 GPU 에서 다 만들어지기를 기다린다
  if (!warm.finalQueued) {
    // 마지막으로 장면 전체를 한 번: 위에서 빠진 것(숨겨 둔 마을 소품 등)까지. 물체 수천 개를 훑어 느린 기기에서 0.6초쯤 걸리지만 로딩 화면 뒤라 괜찮다
    warm.finalQueued = true;
    warmCompile(scene);
    return true;
  }
  // 미리 만들어 둔 셰이더도 처음 쓰는 장면에서 GPU 가 마무리하느라 멈춘다 (2026-12-02 로컬 측정: 하나에 0.15초, 들판에서 몬스터를 처음 볼 때마다 = 들판 멈춤).
  // 로딩 화면 뒤에서 한 장면에 하나씩 미리 써 둔다 (getUniforms 가 three 의 '처음 쓰기'를 지금 하게 한다)
  const cold = renderer.info.programs?.find((p) => !warm.used.has(p));
  if (cold) { warm.used.add(cold); cold.getUniforms(); return true; }
  if (!warm.freed) {
    warm.freed = true;
    pinPrograms();
    for (const c of warmChars) c.root.removeFromParent();
    for (const m of warmMons.splice(0)) m.dispose();
    freeWarmTextures();
  }
  // 견본 캐릭터는 한 장면에 하나씩 버린다 (모양 자료 약 45MB). 이펙트 견본({ root })은 작고, 재질을 버리면 셰이더 번호가 바뀌어 다시 만들게 되므로 둔다
  const c = warmChars.findIndex((x) => x instanceof Character);
  if (c >= 0) { warmChars.splice(c, 1)[0].dispose(); return true; }
  warm.done = true;
  warm.progs = renderer.info.programs?.length ?? 0;
  performance.mark('warm-done'); // 점검용: 셰이더 미리 준비가 끝난 때
  return false;
}
// 꾸미기 견본만 쓰던 큰 그림(옷감·머리 등)은 그래픽 장치에서 내린다: 셰이더는 pinPrograms 가 붙잡아 두니 그림은 필요 없다.
// 안 내리면 화면에 한 번도 안 나오는 그림이 그래픽 메모리 약 70MB 를 늘 차지했다 (2026-12-06 로컬 측정: 텍스처 메모리의 64%).
// 같은 그림을 쓰는 친구가 나중에 오면 buildPending 의 uploadTextures 가 그때 다시 올린다. 작은 그림은 메모리가 얼마 안 돼 그대로 둔다
const texturesOf = (root, out) => root.traverse((o) => { for (const m of [].concat(o.material ?? [])) for (const k in m) if (m[k]?.isTexture) out.add(m[k]); });
function freeWarmTextures() {
  const keep = new Set();
  texturesOf(scene, keep);
  for (const b of pendingChars.values()) if (b.char) texturesOf(b.char.root, keep);
  for (const s of spareChars.values()) texturesOf(s.char.root, keep);
  if (spareMe) texturesOf(spareMe.char.root, keep);
  const drop = new Set();
  for (const c of warmChars) texturesOf(c.root, drop);
  for (const t of drop) if (!keep.has(t) && (t.image?.width ?? 0) * (t.image?.height ?? 0) >= 128 * 128) t.dispose();
}
// 미리 준비한 뒤 새로 생긴 셰이더를 센다 (perf 로 서버에 보내 [늦은 셰이더] 기록): 0 이 아니면 아직 미리 준비하지 못한 것이 있다는 뜻
function countLate() {
  const n = renderer.info.programs?.length ?? 0;
  if (n <= warm.progs) { warm.progs = n; return; } // 친구가 나가며 재질을 버려 줄어든 것
  warm.late += n - warm.progs;
  // 무엇이 늦었는지: 개발 화면은 콘솔에, 수업 화면은 서버에 ('lateWhat' → 서버 기록 [늦은 셰이더 무엇]).
  // 예전에는 개발 화면에서만 알 수 있어, 수업 기록의 늦은 셰이더 15번이 어디서 났는지 몰랐다 (2026-12-02).
  // 물체 이름은 부품 이름(도끼·찌·묶음 …)뿐이라 학생 이름은 들어가지 않는다. 장면을 한 번 훑지만 늦은 셰이더가 생길 때만이라 드물다
  const fresh = new Set(renderer.info.programs.slice(warm.progs));
  const what = [];
  scene.traverse((o) => {
    for (const m of [].concat(o.material ?? [])) {
      const prog = renderer.properties.get(m).currentProgram;
      if (!fresh.has(prog)) continue;
      fresh.delete(prog);
      const path = [];
      for (let x = o; x && x !== scene && path.length < 5; x = x.parent) path.push(x.name || x.type);
      what.push(`${path.join('<')} ${m.type}${m.map ? ' 그림' : ''}${m.transparent ? ' 투명' : ''}${m.vertexColors ? ' 꼭짓점색' : ''}${m.side ? ` 면${m.side}` : ''}`);
    }
  });
  for (const p of fresh) what.push(`장면 밖 ${p.name ?? ''}`); // 아이콘 그리기 등
  if (import.meta.env.DEV) for (const w of what) console.warn('[늦은 셰이더]', w);
  try { if (what.length) room?.send('lateWhat', [onField ? 1 : 0, ...what.slice(0, 5).map((w) => w.slice(0, 100))]); } catch { /* 연결 끊김 */ }
  pinPrograms(); // 늦게 만든 것도 붙잡아 두 번째부터는 멈추지 않게
  warm.progs = n;
}

// 통신 처리 중 가장 오래 걸린 것을 10초마다 perf 로 함께 보낸다 (서버 기록 [멈춤] '통신 종류:ms'): 학생 화면이 1초씩 멈출 때
// '통신 처리'라고만 나와서 어떤 소식인지 몰랐다. state = 상태 바뀜(친구 들어옴·움직임과 그에 딸린 화면 고치기), 그 밖은 메시지 이름
function timeMessages(r) {
  const timed = (name, fn) => function (...a) {
    const t = performance.now();
    try { return fn.apply(this, a); } finally {
      const ms = performance.now() - t;
      if (ms > (perf.msg?.ms ?? 0)) perf.msg = { name: typeof name === 'function' ? name(a) : name, ms };
    }
  };
  const s = r.serializer;
  // state 는 그 안에서 가장 오래 걸린 콜백 이름을 붙인다 ('state.look' 등, timedCallbacks): 2026-12-10 테스트판 '통신 state 300~500ms' 가 179번인데 어느 처리인지 몰랐다
  const patch = s?.patch;
  if (patch) s.patch = timed(() => `state.${cbWorst?.name ?? '-'}`, function (...a) { cbWorst = null; return patch.apply(this, a); });
  if (s?.setState) s.setState = timed('fullState', s.setState);
  r.dispatchMessage = timed((a) => String(a[0]), r.dispatchMessage);
}
// 상태 콜백마다 걸린 시간을 재어, 이번 소식에서 가장 오래 걸린 것의 이름(listen 한 값 · players.onAdd 등)을 cbWorst 에 둔다
let cbWorst = null;
function timedCallbacks($) {
  const wrap = (fn, name) => function (...a) {
    const t = performance.now();
    try { return fn.apply(this, a); } finally {
      const ms = performance.now() - t;
      if (ms > (cbWorst?.ms ?? 0)) cbWorst = { name, ms };
    }
  };
  const proxy = (o, path) => new Proxy(o, {
    get(t, k) {
      const v = t[k];
      if (typeof k !== 'string' || typeof v !== 'function' && (typeof v !== 'object' || v === null)) return v;
      if (k === 'listen') return (prop, fn, ...rest) => v.call(t, prop, wrap(fn, path + prop), ...rest);
      if (/^on(Add|Change|Remove)$/.test(k)) return (fn, ...rest) => v.call(t, wrap(fn, path + k), ...rest);
      return typeof v === 'object' ? proxy(v, `${path}${k}.`) : v;
    },
  });
  return (inst) => proxy($(inst), '');
}

function attach(r) {
  room = r;
  timeMessages(r);
  try { sendDevice(); } catch { /* 기기 정보를 못 읽어도 게임은 그대로 */ }
  store.set(sessionStorage, 'reconnect', r.reconnectionToken);
  if (onDungeon) r.send('dg'); // 던전에서 다시 접속: 끊긴 동안 열린 문·쓰러진 몬스터를 다시 받는다
  const $ = timedCallbacks(getStateCallbacks(r));
  party.attach(r);
  tradeUi.attach(r);
  race.attach(r);
  duel.attach(r);
  burger.attach(r);

  $(r.state).players.onAdd((p, id) => {
    if (id === r.sessionId) {
      if (spareMe?.key === charKey(p)) me = spareMe.char; // 잠깐 끊겼다 다시 붙음: 내 캐릭터도 그대로
      else { spareMe?.char.dispose(); me = new Character(p.name, p.color, parseLook(p.look)); uploadTextures(me.root); } // 그림은 지금 올린다 (견본이 내려놓은 그림을 첫 장면에 한꺼번에 올리지 않게)
      if (NO_LINES || LOW) me.setOutline(false);
      spareMe = null;
      me.key = charKey(p);
      me.setTool(local.tool);
      me.setArrows(local.arrows);
      r.send('mineGet'); // 내구도·스킬 키 칸·무기 칸·생활 도구 칸: 캐릭터에 저장된 값을 받는다 (takeDura · takeSlots · takeTools)
      me.setStone(myUp);
      me.setMagic(myMg);
      me.setPose(fromCm(p.x), fromCm(p.z), byteToAngle(p.r));
      me.root.rotation.y = me.targetRot;
      scene.add(me.root);
      me.villager.equip(TOOLS[local.tool]);
      camTarget.set(me.x, 0, me.z);
      local.last = null;
      // 내 가방: 과일이 늘면 알려 주고 가방 창을 새로 그린다
      bag.clear();
      const setBag = (n, f) => {
        const before = bag.get(f) ?? 0;
        if (n > 0) bag.set(f, n); else bag.delete(f);
        if (n > before && FRUIT_NAMES[f]) toast(`${FRUIT_ICON[f] ?? ''} ${eul(FRUIT_NAMES[f])} 얻었어요! (가방에 ${n}개)`);
        renderInv();
        renderBuild();
        renderShop();
        renderTut();
        renderQuests(); // 가져다주기 부탁: 창을 켜 둔 채 모은 수가 바뀐다
      };
      dex.clear();
      const setDex = (n, f) => { dex.set(f, n); renderDex(); renderInfo(); renderTut(); };
      $(p).dex.onAdd(setDex, false);
      $(p).dex.onChange(setDex);
      p.dex.forEach((n, f) => { dex.set(f, n); announced.add(f); });
      renderDex();
      $(p).bag.onAdd(setBag, false);
      $(p).bag.onChange(setBag);
      $(p).bag.onRemove((_, f) => setBag(0, f));
      p.bag.forEach((n, f) => bag.set(f, n));
      renderInv();
      $(p).listen('xp', (v, prev) => { showXp(v, prev); showCombatBtns(); renderQuests(); renderTut(); if (shopOpen === 'train') renderShop(); if (prev !== undefined && levelOf(v ?? 0).lv > levelOf(prev ?? 0).lv) room?.send('daily'); }); // 메인 퀘스트 장 열림 · 레벨이 오르면 일일 퀘스트를 다시 받는다 (덜 한 것은 서버가 새 레벨에 맞춤)
      $(p).listen('c', (v, prev) => setMoney(v ?? 0, prev));
      $(p).listen('own', (v) => { ownTools = ownList(v); applyOwn(); });
      $(p).listen('cl', (v) => { myClothes = clothList(v); renderCloth(); });
      $(p).listen('sb', (v, prev) => { // 굴리는 눈덩이가 머리·몸통 크기가 되면 알려 준다
        if (prev && prev < SNOW.head && v >= SNOW.head) toast('머리로 쓸 만해요! 몸통 곁에서 G로 얹어요 (더 굴리면 몸통도 돼요)');
        else if (prev && prev < SNOW.body && v >= SNOW.body) toast('몸통으로 쓸 만해요! G로 내려놓아요');
      });
      $(p).listen('look', (v, prev) => { // 옷을 갈아입으면 (옷장·피팅룸): 내 모습 · 꾸미기 창(테스트 서버)도 같은 옷으로
        if (prev === undefined || v === prev) return;
        const look = parseLook(v);
        if (clothOpen?.fitting) showTrying(); // 피팅룸: 입어 보는 옷은 그대로 두고 나머지만
        else if (!local.salonFx) setMyLook(look); // 미용실 효과 중이면 구름이 펑 할 때 바꾼다
        lookEditor.set(look);
        store.set(localStorage, 'look', JSON.stringify(look));
        renderCloth();
      });
      $(p).listen('up', (v) => { myUp = upList(v); me?.setStone(myUp); renderQuick(); renderInv(); renderShop(); renderInfo(); renderTut(); });
      $(p).listen('sk', (v, prev) => {
        const was = String(prev ?? '').split(',');
        mySkills = String(v ?? '').split(',').filter((k) => SKILLS[k]);
        const got = prev === undefined ? null : mySkills.find((k) => !was.includes(k));
        const all = got && taught.includes(got) ? taught : null; // 전직 명령으로 한꺼번에 배움
        taught = [];
        if (got && !all) tellTrain({ sk: was });
        myQuestHits = p.qk ?? 0; // 강타를 배우는 순간 단계(qk)도 함께 바뀐다
        const strikeQ = got === 'strike' && strikeNow() === 2;
        if (prev !== undefined) slotJob2(mySkills.filter((k) => !was.includes(k) && SKILLS[k].type === 'active' && SKILLS[k].j2 === p.j2)); // 퀘스트로 배운 2차 액티브는 빈 칸에 (2차가 아닌 스킬은 j2 가 없어 안 걸린다)
        if (got === 'strike' && !strikeQ && !skillSlots.includes('strike')) { const e = skillSlots.findIndex((id) => !id); if (e >= 0) { skillSlots[e] = 'strike'; if (slotsChosen) saveSlots(); } } // 시험 명령으로 퀘스트를 한꺼번에 마침
        if (all) { // 액티브는 빈 스킬 칸에 넣고, 퀘스트 완료 알림과 이야기는 건너뛴다
          slotJob2(all.filter((k) => SKILLS[k].type === 'active' && SKILLS[k].job));
          toast(`스킬을 모두 배웠어요: ${all.map((k) => SKILLS[k].name).join(' · ')}`, 5000);
        } else if (strikeQ) toast(`${eul(SKILLS.strike.name)} 배웠어요! 이제 스킬 창(K)에서 단축키에 넣어 봐요`);
        else if (got && (LV40_QUESTS[got] || SKILL_QUESTS[got]?.lv40)) toast(SKILLS[got].type === 'passive' ? `${SKILLS[got].name} 패시브를 배웠어요! (${SKILLS[got].effect})` : `${eul(mySkill(got).name)} 배웠어요!${slotKey(got) ? ` ${slotKey(got)} 키로 한 번 써 봐요` : ' 스킬 창(K)에서 단축키에 넣고 써 봐요'}`, 5000); // Lv 40 퀘스트: 하는 도중에 배운다 (끝맺음은 skillStep)
        else if (got) toast(SKILLS[got].type === 'passive' ? `스킬 퀘스트 완료!${SKILL_QUESTS[got] ? ` 경험치 +${skillQuestXp(got).toLocaleString()} ·` : ''} ${SKILLS[got].name} 스킬을 배웠어요 (${SKILLS[got].effect})` : `스킬 퀘스트 완료!${SKILL_QUESTS[got] ? ` 경험치 +${skillQuestXp(got).toLocaleString()} ·` : ''} ${eul(mySkill(got).name)} 배웠어요${slotKey(got) ? ` (${slotKey(got)} 키)` : ''}`);
        if (got && !all && got !== 'strike' && !LV40_QUESTS[got] && !SKILL_QUESTS[got]?.lv40) taleEnd(got);
        calcAb();
        renderInfo();
        renderQuests();
        showCombatBtns();
        drawWeaponEl(); // 빛의 기운은 배우면 켜져 있다
        renderSkills();
        renderTut();
      });
      $(p).listen('qk', (v, prev) => {
        myQuestHits = v ?? 0;
        const q = SKILL_QUESTS.strike;
        const nm = SKILLS.strike.name;
        if (prev !== undefined && v < q.n && Math.floor(v / 10) > Math.floor(prev / 10)) toast(`${nm} 퀘스트 ${v}/${q.n}`); // 때릴 때마다 오르므로 열 번마다만 알린다
        if (prev !== undefined && strikeStep(prev, mySkills) === 2 && strikeStep(v, mySkills) === 3) toast(`단축키에 넣었어요! ${slotKey('strike')} 키로 ${eul(nm)} 써 봐요`);
        if (prev !== undefined && strikeStep(prev, mySkills) === 3 && strikeStep(v, mySkills) === 0) { toast(`${nm} 스킬 퀘스트 완료! 경험치 +${skillQuestXp('strike').toLocaleString()}`); taleEnd('strike'); }
        renderSkills();
        renderQuests();
      });
      $(p).listen('aq', (v, prev) => {
        myActiveKills = v ?? 0;
        const aid = jobActive(myJob);
        const [s1] = ACTIVE_QUEST.steps;
        if (aid && prev !== undefined && v > prev) toast(v >= s1.n ? `${SKILLS[aid].name} 퀘스트 1단계 완료! 이제 2단계: ${ACTIVE_QUEST.steps[1].what}` : `${SKILLS[aid].name} 퀘스트 1단계 ${v}/${s1.n}`);
        renderSkills();
        renderQuests();
      });
      $(p).listen('tq', (v, prev) => { // 훈련소에서 퀘스트를 받음 (훈련소가 없는 마을은 저절로 받아져서 알리지 않는다)
        const was = questList(prev);
        myTq = questList(v);
        if (prev !== undefined && buildLevel(villageBuild, 'training') >= 1) for (const id of myTq) if (!was.includes(id)) toast(`${eul(questName(id))} 받았어요!`);
        guideWait = 0;
        renderShop();
        renderSkills();
        renderQuests();
        renderInfo();
        renderTut(); // 전직이 먼저인 메인 퀘스트 카드
      });
      $(p).listen('pk', (v, prev) => {
        myPassiveKills = v ?? 0;
        // 자주 조금씩 오르므로 (피해·거리) 10%를 넘을 때마다만 알린다
        const pid = myPassive();
        const q = pid && SKILL_QUESTS[pid];
        if (q && q.by === 'streak' && prev > 0 && v === 0 && !mySkills.includes(pid)) toast(`쓰러져서 ${SKILLS[pid].name} 퀘스트를 처음부터 다시 세요`);
        if (q && prev !== undefined && v < q.n && Math.floor((v * 10) / q.n) > Math.floor((prev * 10) / q.n)) toast(`${SKILLS[pid].name} 퀘스트 ${Math.floor((v * 100) / q.n)}%: ${passiveTask(q, v)}`);
        renderSkills();
        renderQuests();
      });
      $(p).listen('bl', (v) => { myBl = v ?? 0; renderInv(); renderShop(); renderTut(); });
      $(p).listen('ao', (v) => { myArmors = armorList(v); renderShop(); renderInv(); renderQuests(); });
      $(p).listen('mg', (v) => { myMg = magicOf(v); me?.setMagic(myMg); calcAb(); renderShop(); renderInv(); renderQuick(); renderEquip(); renderInfo(); });
      $(p).listen('en', (v) => { myEn = enhOf(v); calcAb(); stats.hp = Math.min(stats.hp, ab.hpMax); renderShop(); renderInv(); renderQuick(); renderInfo(); renderTut(); });
      $(p).listen('aw', (v, prev) => { // 방어구를 입거나 벗음: 능력치 다시 (최대 체력이 줄면 지금 체력도 맞춘다)
        myWorn = wornList(v, myArmors.length ? myArmors : null);
        calcAb();
        stats.hp = Math.min(stats.hp, ab.hpMax);
        const was = wornList(prev ?? '');
        const set = armorBonus(myWorn).set;
        if (prev !== undefined && set && armorBonus(was).set !== set) toast(`${ARMOR_TIERS[set].name} 방어구 세트를 모두 입었어요! 세트 효과: ${armorText(ARMOR_TIERS[set].set)}`);
        renderInfo();
        renderInv();
      });
      $(p).listen('tt', (v) => { myTitleTimes = v ?? ''; renderTitles(); }); // 기간제 칭호를 받음
      $(p).listen('ti', (v) => { // 칭호를 달거나 뗌: 이름 위 표 · 능력치 다시
        myTitle = v ?? '';
        me?.setTitle(titleName(myTitle));
        calcAb();
        stats.hp = Math.min(stats.hp, ab.hpMax);
        renderInfo();
        renderTitles();
      });
      $(p).listen('tut', (v) => { tutSaved = Math.max(tutSaved, v ?? 0); renderTut(); });
      $(p).listen('mq', (v, prev) => { mqSaved = Math.max(mqSaved, v ?? 0); renderTut(); if (prev !== undefined && (v ?? 0) > (prev ?? 0)) { room?.send('daily'); if ((MAIN_STEPS[prev]?.talk || MAIN_STEPS[prev]?.hunt) && mqStep === v) mainMetToast(prev, v); } }); // 메인 퀘스트 장을 끝내면 일일 퀘스트 보상이 커진다 (덜 한 것은 서버가 맞춤)
      $(p).listen('mk', (v) => { myHunt = v ?? ''; renderTut(); }); // 사냥 단계에서 잡은 수
      $(p).listen('mt', (v, prev) => { // 메인 퀘스트를 고양이에게 받았다(홀수) · 다 했다고 알렸다(짝수)
        mtSaved = v ?? 0;
        renderTut();
        if (prev === undefined || mtSaved <= prev) return;
        const ch = (mtSaved - 1) >> 1;
        const next = MAIN_STEPS.find((x) => x.ch === ch + 1);
        toast(mtSaved % 2 ? `메인 퀘스트 ${ch + 1}장 「${MAIN[ch].title}」 부탁을 받았어요!`
          : `메인 퀘스트 ${ch + 1}장 「${MAIN[ch].title}」 완료! 경험치 +${mainEndXp(ch)} · ${!next ? '다음 장은 새 지역과 함께 열려요!' : questNow.say === 'take' ? `다음은 ${questNow.name}의 부탁이에요` : `다음 장은 Lv ${next.lv}에 열려요`}`);
      });
      $(p).listen('dc', (v) => { myDc = v ?? 0; renderTut(); }); // 던전 클리어 기록 (메인 퀘스트 던전 단계)
      takeAmmo(p); // 화살·볼트: 캐릭터에 저장된 수로 (새 캐릭터는 0)
      $(p).listen('cuff', (v) => { // 친구를 너무 많이 때림: 수갑을 차고 잠깐 꼼짝 못 함 (서버가 풀어 준다)
        local.cuffed = v;
        if (v) { me?.say('친구를 너무 많이 때려서 1분 동안 수갑!', 4); toast('친구를 너무 많이 때려서 1분 동안 움직일 수 없어요'); }
      });
      // 2차 전직 퀘스트: 고름 · 포기 · 단계 · 쌓은 양 · 정해짐
      $(p).listen('jq', (v, prev) => {
        myJq = v ?? '';
        job2QuitAsk = false;
        if (prev !== undefined && v && JOB2[v]) toast(`${JOB2[v].name}의 길을 골랐어요! J 퀘스트 창에서 할 일을 봐요`);
        else if (prev && !v && !p.j2) toast(`2차 전직 퀘스트를 포기했어요. ${pickWhere()} 다른 길을 골라 봐요`);
        guideWait = 0;
        renderShop(); // 훈련소 창의 '2차 직업 고르기'
        renderQuests();
        renderTut(); // 2차 전직이 먼저인 메인 퀘스트 카드
      });
      $(p).listen('dog', (v) => { myDog = v ?? ''; renderSkills(); });
      $(p).listen('hw', (v) => { myHawk = v ?? ''; renderSkills(); });
      $(p).listen('hk', (v, prev) => {
        myHk = v ?? 0;
        if (prev !== undefined && p.j2 === 'hunt' && dogOn(myHk) !== dogOn(prev)) toast(dogOn(myHk) ? `${iga(myHawk || HAWK_NAME.none)} ${TOOLS[local.tool] === 'huntBow' ? '하늘에서 함께 사냥해요!' : '함께해요! 사냥활을 들면 날아와요'}` : '사냥매 패시브를 껐어요');
        renderSkills();
      });
      $(p).listen('dg', (v, prev) => {
        myDg = v ?? 0;
        if (prev !== undefined && dogOn(myDg) !== dogOn(prev)) toast(dogOn(myDg) ? `${myDog || DOG_NAME.none}${TOOLS[local.tool] === 'huntBow' ? '가 함께 사냥해요!' : '가 함께해요! 사냥활을 들면 따라 나와요'}` : '사냥개 패시브를 껐어요');
        if (prev !== undefined && p.j2 === myJ2 && JOB2[myJ2]?.aura && auraOn(myDg) !== auraOn(prev)) toast(`${eul(JOB2[myJ2].trait)} ${auraOn(myDg) ? '켰어요' : '껐어요'}`); // 전직하며 처음으로 돌아간 것은 알리지 않는다
        if (prev !== undefined && p.j2 === myJ2 && myJ2 === 'exorcist' && knowsSkill('lightAura') && auraOn(myDg) !== auraOn(prev)) { toast(auraOn(myDg) ? '빛의 기운을 켰어요. 메이스가 빛 속성이에요' : '빛의 기운을 껐어요. 메이스가 원래 속성으로 돌아갔어요'); renderQuick(); }
        renderSkills();
        drawWeaponEl();
      });
      $(p).listen('js', (v) => { myJs = v ?? 0; renderSkills(); renderQuests(); });
      $(p).listen('jv', (v) => { myJv = v ?? ''; renderQuests(); });
      $(p).listen('qd', (v) => { myQd = doneList(v); renderSkills(); renderQuests(); renderShop(); }); // Lv 40 스킬 퀘스트를 끝냄 (알림은 skillStep 이 한다)
      $(p).listen('jn', (v) => { myJn = v ?? 0; renderSkills(); renderQuests(); });
      $(p).listen('j2', (v, prev) => {
        myJ2 = v ?? '';
        drawWeaponEl();
        renderWho();
        renderTut(); // 메인 퀘스트 Lv30 장 (2차 전직을 마쳐야 열림)
        calcAb(); // 2차 직업 몫 능력치 (화염술사 불 속성 공격력)
        if (prev !== undefined && v && JOB2[v]) toast(`${iga(JOB2[v].name)} 됐어요! 새 스킬은 스킬 창(K)에서 봐요`);
        if (prev === '' && v) taleEnd(v); // 2차 전직을 마친 이야기 (마을회관에서 바꾼 것은 빼고)
        if (prev !== undefined && v === 'hunt') setTimeout(() => toast('스킬 창(K) → 사냥꾼 탭에서 사냥개를 켜면 함께 사냥해요', 6000), prev ? 2600 : 7800); // 전직 소식과 이야기 다음에
        if (prev && prev !== v) dropSlots((s) => s.j2 && s.j2 !== v); // 2차 직업을 바꿈
        if (prev && prev !== v && me) me.quickUntil = me.hasteUntil = me.swiftnessUntil = me.insightUntil = me.cloneUntil = me.holyUntil = local.tauntUntil = 0; // 2차 직업을 그만두면 쾌속·신속·도발·급소 간파·분신·성령 축복도 끝
        if (prev !== undefined) slotJob2(job2Actives(v).filter((k) => mySkills.includes(k) || (!SKILL_QUESTS[k] && SKILLS[k].lv <= Math.max(JOB2_LEVEL, levelOf(myXp).lv))));
        if (prev !== undefined && v) tellTrain({ j2: prev }); // Lv 35 넘어 2차 직업이 정해지면 스킬 퀘스트가 바로 열린다
        renderInfo();
        renderQuests();
        if (!wieldable(local.equip) || !local.equip) equipTool(myWeapon()); // 2차 전직을 지워 못 쓰게 된 2차 무기는 내려놓는다
        holdGiven();
        // 막 2차 직업이 됐다: 2차 무기를 빈 빠른 칸(없으면 1차 무기 칸)에 넣고 바로 든다. 같은 소식의 own 이 들어온 뒤에 (setTimeout)
        const tool = prev !== undefined && JOB2[v]?.tool ? TOOLS.indexOf(JOB2[v].tool) : -1;
        if (tool > 0) setTimeout(() => {
          if (!quick.some((_, i) => slotItem(i) === tool)) { const e = quick.findIndex((_, i) => slotItem(i) === null); quick[e >= 0 ? e : Math.max(0, quick.indexOf(TOOLS.indexOf(JOBS[myJob]?.weapon)))] = tool; saveQuick(); }
          equipTool(tool);
        });
        renderInv(); // 2차 무기를 쥘 수 있게 됨 (가방 칸)
        renderShop(); // 직업 바꾸기 창
        showCombatBtns();
        renderSkills(); // 강베기·회전베기 설명에 2차 모습
      });
      $(p).listen('job', (v, prev) => {
        myJob = v ?? '';
        if (prev !== undefined && v) tellTrain({ job: prev });
        renderWho();
        renderTut(); // 메인 퀘스트 Lv10 장 (전직을 마쳐야 열림)
        if (prev && prev !== v) dropSlots((s) => s.job && s.job !== myJob); // 직업을 바꿈: 전 직업 스킬은 칸에서 뺀다
        if (!slotsChosen) skillSlots[1] = jobActive(myJob); // 칸을 고른 적 없으면 W 는 직업 스킬
        // 직업 강타(전직하면 저절로 배움)는 어느 칸에도 없으면 빈 칸에 넣는다 (예전에 강타 자리에 있던 학생도)
        const js = JOB_STRIKE[myJob];
        if (js && !skillSlots.includes(js)) { const e = [0, 1, 2, 3, 4, 5, 6, 7].find((i) => !skillSlots[i]); if (e !== undefined) { skillSlots[e] = js; if (slotsChosen) saveSlots(); } }
        if (prev && slotsChosen && mySkills.includes(jobActive(myJob))) slotJob2([jobActive(myJob)]); // 전에 배운 직업으로 돌아옴
        calcAb();
        renderInfo();
        if (!wieldable(local.equip) || !local.equip) equipTool(myWeapon()); // 직업을 바꿔 못 쓰게 된 무기는 내려놓는다
        holdGiven();
        renderShop(); // 작업대: 전직하면 직업 무기를 만들 수 있다
        showCombatBtns();
        renderTut();
        renderSkills();
        renderQuests();
        if (prev !== undefined && v) toast(`${ro(JOBS[v].name)} 전직했어요!${JOB_STRIKE[v] ? ` ${SKILLS[JOB_STRIKE[v]].icon} ${SKILLS[JOB_STRIKE[v]].name} 스킬을 배웠어요` : ''}`);
      });
    } else pendingChars.set(id, { p, done: (char) => addOther(id, p, char) }); // 만들기는 buildPending 이 장면마다 한 단계씩
    setPeople();
  });

  // 다 만든 다른 학생 캐릭터를 장면에 넣고 그 학생 소식을 받기 시작한다
  function addOther(id, p, char) {
    {
      if (noLines) char.setOutline(false);
      char.setTool(p.t);
      char.setArrows(p.q);
      char.setStone(upList(p.up));
      char.setMagic(magicOf(p.mg));
      char.setPose(fromCm(p.x), fromCm(p.z), byteToAngle(p.r));
      char.root.rotation.y = char.targetRot;
      scene.add(char.root);
      const o = { char, buf: [], key: charKey(p), p };
      others.set(id, o);
      const push = () => {
        const t = performance.now();
        const last = o.buf[o.buf.length - 1];
        // 보낸 쪽 시계(p.s)가 있으면 자리 사이 간격을 그 시계로 잡는다: 도착한 때는 서버가 0.1초마다 묶어 보내는 데 맞춰 들쭉날쭉해서,
        // 그대로 쓰면 고르게 걷는 학생도 속도가 0.5~2배로 출렁인다. (도착한 때에서 0.12초 넘게 벗어나지는 않게 붙잡아 둔다)
        // 시계가 그대로면 자리 소식이 아니라 체력·가방 같은 다른 것이 바뀐 것이므로 자리를 새로 찍지 않는다
        const fresh = !p.s || p.s !== o.stamp;
        let st = t;
        if (p.s && o.stamp && last) {
          const ds = ((p.s - o.stamp + 65535) % 65535) * 10;
          if (ds < 1000) st = Math.min(t, Math.max(last.t + ds, t - 120));
        }
        o.stamp = p.s;
        if (fresh) {
          // 오래 멈춰 있다가 다시 움직이면, 직전 위치를 "방금 전"으로 다시 찍어 순간이동을 막음
          if (last && Math.hypot(fromCm(p.x) - last.x, fromCm(p.z) - last.z) > 8) o.buf.length = 0; // 포탈을 탔으면 미끄러지지 않고 바로 그 자리에
          else if (last && st - last.t > 300) o.buf.push({ ...last, t: st - 100 });
          o.buf.push({ t: st, x: fromCm(p.x), z: fromCm(p.z), r: byteToAngle(p.r), a: p.a });
          if (o.buf.length > 30) o.buf.shift();
        }
        char.setTool(p.t);
        char.setArrows(p.q);
        char.setStone(upList(p.up));
        if (p.mg !== o.mg) { o.mg = p.mg; char.setMagic(magicOf(p.mg)); } // 무기에 부여한 속성의 색
        if (p.ti !== o.ti) { o.ti = p.ti; char.setTitle(titleName(p.ti)); } // 친구가 단 칭호
      };
      push();
      $(p).onChange(push);
      $(p).listen('look', (v, prev) => { o.key = charKey(p); if (o.holdLook) o.heldLook = v; else if (prev !== undefined) o.lookJob = char.lookSteps(parseLook(v)); }); // 미용실 효과 중이면 구름이 펑 할 때 바꾼다
    }
  }

  $(r.state).players.onRemove((p, id) => {
    const b = pendingChars.get(id);
    if (b) { b.char?.dispose(); pendingChars.delete(id); }
    const o = others.get(id);
    if (o) { // 곧 다시 들어올 수 있으니 버리지 않고 잠깐 둔다
      if (o.lookJob) for (const _ of o.lookJob); // 바꾸던 외형은 마저 바꿔서 남겨 둔다 (남긴 것의 열쇠가 새 외형이라)
      o.char.shieldUntil = 0; // 다시 들어오면 보호막은 없다 (남겨 둔 캐릭터에 막이 남지 않게)
      spareOther(charKey(p), o.char);
      others.delete(id);
    }
    setPeople();
  });

  // 테스트 서버: 외형 꾸미기 + 광장 가운데 생활 체험 요소
  // (입장 직후에는 상태가 아직 안 왔을 수 있어 값이 들어올 때 반영)
  $(r.state).listen('online', setPeople);
  sentReach = 0; // 새 방: 보이는 거리를 다시 알린다
  $(r.state).listen('freeLook', (v) => {
    const free = !!v;
    freeServer = free;
    lookEditor.show(false); // 공짜 꾸미기 창은 없앴다 (2026-12-17): 옷은 옷가게·소품샵에서 돈 주고 산다
    $id('look-btn').classList.remove('hidden'); // 꾸미기 단추(L)는 이제 '내 옷장': 가진 옷을 어디서나 갈아입는다
    lifeSpots = free ? LIFE_SPOTS : [];
    applyOwn(); // 가진 장비는 서버가 정한다 (상점에서 산 것)
    // 활을 처음 받으면 빈 퀵슬롯에 넣어 준다 (한 번만). 화살은 처음에 없고, 테스트 서버에서도 채워 주지 않는다
    if (free && !store.get(localStorage, 'bowGiven')) {
      store.set(localStorage, 'bowGiven', '1');
      const empty = quick.indexOf(null);
      if (!quick.includes(BOW) && empty >= 0) { quick[empty] = BOW; saveQuick(); }
    }
    renderQuick();
    renderInv();
    if (free && !lifeSpotsMesh) lifeSpotsMesh = buildLifeSpots(scene);
    if (free && PLAZA_MONSTERS && !plazaMonsters.length) {
      // 하악냥은 광장 둘레 곤충을 쫓아가 툭툭 침: 두 번째 툭에 서버에 알려 곤충이 놀라 날아가게 (들판엔 곤충이 없어 광장 하악냥만)
      const preyOpts = { prey: () => bugSpots, onSwat: (id, x, z) => room?.send('catSwat', [id, toCm(x), toCm(z)]) };
      // 몽당연필·반쪽이·하악냥·구구는 날개콩과 같은 분수 둘레 길을 일정을 어긋나게 돈다
      let pn = 0; // 광장 몬스터 이름: p0, p1, … (모두의 화면에서 같은 순서로 만든다)
      const pm = (o) => createPlazaMonsters(scene, { ...o, id: `p${pn++}` });
      plazaMonsters = [pm(monsterOpts), pm({ ...monsterOpts, kind: 'mongdang', phase: 11 }),
        pm({ ...monsterOpts, kind: 'banjjok', phase: 5.5 }), pm({ ...monsterOpts, kind: 'haak', phase: 16.5, ...preyOpts }),
        pm({ ...monsterOpts, kind: 'gugu', phase: 8.2, perches: guguPerches }),
        pm({ ...monsterOpts, kind: 'kkakkak', phase: 13.4, perches: guguPerches }),
        pm({ ...monsterOpts, kind: 'kkreyong', phase: 19.6 }),
        pm({ ...monsterOpts, kind: 'ttok', phase: 23.3 })]; // 깍깍이: 중립형이라 사람은 본 척도 안 함 · 끄레용: 중립형 크레파스
      for (const m of plazaMonsters) m.root.visible = !onField;
    }
  });

  // 과일나무마다 남은 과일: 누가 따거나 다시 열리면 모두의 화면에서 바뀐다
  const setLeft = (n, k) => { fruitLeft[k] = n; village.setFruitLeft(k, n); };
  $(r.state).fruitLeft.onAdd(setLeft);
  $(r.state).fruitLeft.onChange(setLeft);

  // 땅에 떨어진 과일: 들어올 때 이미 있던 것은 그냥 놓고, 그 뒤에 생긴 것은 나무에서 떨어지며 나무가 흔들린다
  for (const id of drops.keys()) village.removeDrop(id);
  drops.clear();
  let dropsReady = false;
  $(r.state).drops.onAdd((d, id) => {
    const x = fromCm(d.x);
    const z = fromCm(d.z);
    drops.set(id, { x, z, f: d.f, d }); // d: 서버 상태 그대로 (개수 n 은 일부만 주우면 줄어든다)
    const fossil = FOSSIL_BY_ID[d.f] ?? RELIC_BY_ID[d.f];
    let from = null;
    if (fossil && dropsReady) { // 화석: 방금 판 구덩이에서 툭 튀어나온다
      let best = 1.2;
      for (const h of holes.values()) {
        const dd = Math.hypot(h.x - x, h.z - z);
        if (dd < best) { best = dd; from = [h.x, 0.05, h.z]; }
      }
      if (me && Math.hypot(me.x - x, me.z - z) < 3) toast(`${RELIC_BY_ID[d.f]?.mount ? '얼음' : RELIC_BY_ID[d.f] ? '모래' : '흙'} 속에서 무언가 나왔어요! 주워 보세요`);
    }
    const gift = giftTier(d.f) >= 0;
    if (gift && dropsReady) from = [x, BALLOON.height - 1.4, z]; // 터진 풍선에서 선물 상자가 툭 떨어진다
    const pen = gift ? null : ranchMons[ranchDropOf(d.k)];
    if (pen && dropsReady) { // 사육장 몬스터가 떨어뜨린 부산물: 몬스터가 가까이 있으면 몸에서 툭, 아니면 그 자리에서 톡
      const mp = pen.root.position;
      from = Math.hypot(mp.x - x, mp.z - z) < 2.5 ? [mp.x, 0.5, mp.z] : [x, 0.5, z];
      const l = LOOT_BY_ID[d.f];
      if (l && me && Math.hypot(me.x - x, me.z - z) < 8) toast(`${iga(pen.stats.name)} ${eul(l.name)} 떨어뜨렸어요! 주워 보세요`);
    }
    if (dgBoxDiff(d.f) >= 0 && dropsReady) { // 던전 보상 상자: 쓰러진 자리 위에서 쿵 떨어진다 (내 상자일 때만 알림)
      from = [x, 2.2, z];
      const B = dgBoxOf(d.f);
      if (mayGrab({ d })) toast(`${B.name}가 나타났어요! 다가가서 X로 열어 봐요`);
    } else if (d.o && dropsReady && !d.o.startsWith('cat:')) { // 쓰러뜨린 몬스터의 부산물 (고양이가 떨어뜨린 것은 나무·바위에서 그대로): 몸 높이에서 툭 떨어진다 (때린 학생에게만 알림)
      from = [x, 0.6, z];
      const l = LOOT_BY_ID[d.f];
      if (l && mayGrab({ d })) toast(`${iga(l.name)} 떨어졌어요! X로 주워요`);
    }
    village.addDrop(id, d.f, x, z, d.k, dropsReady, d.t, from);
    if (dropsReady && d.k >= 0) {
      const t = WORLD.trees[WORLD.fruitTrees[d.k]];
      if (t) village.shakeTree(WORLD.fruitTrees[d.k], (x - t.x) * 0.3, (z - t.z) * 0.3, 0.6);
    }
  });
  $(r.state).drops.onRemove((_, id) => { drops.delete(id); village.removeDrop(id); });
  // 삽으로 판 구덩이 · 깨뜨린 바위
  // 화석 자리 표시는 구덩이가 열려 있는 동안 숨긴다
  const hideMarks = () => village.fossilMarks.hideUnder((x, z) => [...holes.values()].some((h) => Math.hypot(h.x - x, h.z - z) < DIG_HOLE.r * 1.5));
  for (const id of holes.keys()) village.holes.remove(id);
  holes.clear();
  $(r.state).holes.onAdd((h, id) => {
    const x = fromCm(h.x);
    const z = fromCm(h.z);
    holes.set(id, { x, z, k: h.k });
    village.holes.add(id, x, z, h.k, dropsReady);
    hideMarks();
  });
  $(r.state).holes.onRemove((_, id) => { holes.delete(id); village.holes.remove(id); hideMarks(); });
  // 눈사람 (server/snow.js): 머리가 얹히거나 녹으면 다시 그린다. 땅에 눈이 쌓이면 한 번 알려 준다
  snowView.clear();
  $(r.state).snowmen.onAdd((s, id) => { snowView.set(id, s); for (const k of ['h', 'm']) $(s).listen(k, () => snowView.set(id, s)); });
  $(r.state).snowmen.onRemove((_, id) => snowView.remove(id));
  snowBalls.clear();
  $(r.state).snowballs.onAdd((b, id) => { snowBalls.set(id, b); snowView.setLying(id, b); $(b).listen('m', () => snowView.setLying(id, b)); });
  $(r.state).snowballs.onRemove((_, id) => { snowBalls.delete(id); snowView.removeLying(id); });
  $(r.state).listen('sg', (v, prev) => { if (prev != null && prev < SNOW.need * 100 && v >= SNOW.need * 100 && !inRoom && !onField) toast('눈이 쌓였어요! 광장·건물 근처 눈덩이를 G로 굴려 눈사람을 만들어요'); });
  // 화석 자리 (땅의 콩 모양 자국). 구덩이가 열려 있는 자리는 숨긴다
  village.fossilMarks.clear();
  $(r.state).fossils.onAdd((f, id) => { village.fossilMarks.add(id, fromCm(f.x), fromCm(f.z)); hideMarks(); });
  $(r.state).fossils.onRemove((_, id) => village.fossilMarks.remove(id));
  // 심은 과일·꽃
  village.plants.clear();
  plants.clear();
  flowerPlants.clear();
  $(r.state).plants.onAdd((pl, id) => {
    plants.set(id, { x: fromCm(pl.x), z: fromCm(pl.z), f: pl.f, g: pl.g, n: pl.n, t: pl.t, o: pl.o });
    if (plantKind(pl.f) === 'flower') flowerPlants.set(id, { x: fromCm(pl.x), z: fromCm(pl.z), w: pl.w });
    village.plants.add(id, fromCm(pl.x), fromCm(pl.z), pl.f, pl.g, dropsReady, pl.w, pl.n);
    $(pl).listen('g', (g) => { const cur = plants.get(id); if (cur) cur.g = g; village.plants.grow(id, g); if (shopOpen === 'orchard') renderShop(); });
    $(pl).listen('n', (n) => { const cur = plants.get(id); if (cur) cur.n = n; village.plants.fruit(id, n); if (shopOpen === 'orchard') renderShop(); }); // 흔들어 떨어지거나 다시 열린 열매
    $(pl).listen('t', (t) => { const cur = plants.get(id); if (cur) cur.t = t; });
    // 물을 준 날은 흙이 촉촉하게 짙어진다
    $(pl).listen('w', (w) => { const f = flowerPlants.get(id); if (f) f.w = w; village.plants.wet(id, w); });
  });
  $(r.state).plants.onRemove((_, id) => { plants.delete(id); flowerPlants.delete(id); village.plants.remove(id); if (shopOpen === 'orchard') renderShop(); });
  r.onMessage('plantBare', (m) => toast(`열매가 다 떨어졌어요.${m ? ` ${m}분쯤 뒤에 다시 열려요` : ' 조금 뒤에 다시 열려요'}`));
  r.onMessage('watered', ([id, ok]) => {
    const pl = plants.get(String(id));
    if (!ok) { toast('이 꽃은 오늘 벌써 물을 줬어요. 내일 또 주세요'); return; }
    toast(pl && pl.g >= 2 ? '물을 줬어요! 대각선 옆 꽃에도 물을 주면 새싹이 날지도 몰라요' : '물을 줬어요! 하루가 지나면 한 단계 자라요');
  });
  // 교배: 대각선으로 심은 두 꽃 사이 빈 모서리에 새싹이 났다
  r.onMessage('bred', ([cx, cz, seed]) => {
    const x = fromCm(cx);
    const z = fromCm(cz);
    FX.burst('star', 14, x, 0.4, z, { floor: 0, spread: Math.PI, power: 0.8 });
    FX.burst('leaf', 8, x, 0.3, z, { floor: 0, spread: Math.PI, power: 0.6 });
    const sd = SEED_BY_ID[seed];
    const fl = FLOWER_BY_ID[sd?.flower];
    if (me && Math.hypot(me.x - x, me.z - z) < 8 && fl) toast(`두 꽃 사이에 새싹이 났어요! ${RARITY[fl.rarity].stars > 1 ? `${stars(fl.rarity)} ` : ''}${iga(fl.name)} 필 거예요`);
  });
  for (const i of FLOWERS_GONE) village.setFlowerStage(i, 0);
  FLOWERS_GONE.clear();
  const flowerStage = (g, key) => { FLOWERS_GONE.add(Number(key)); village.setFlowerStage(Number(key), g); };
  $(r.state).flowersGone.onAdd(flowerStage);
  $(r.state).flowersGone.onChange(flowerStage); // 1 빈 자리 · 2 씨앗 · 3 풀 (안 핀 동안은 못 꺾는다)
  $(r.state).flowersGone.onRemove((_, key) => { FLOWERS_GONE.delete(Number(key)); village.setFlowerStage(Number(key), 0); });
  for (const i of ROCKS_GONE) village.setRockGone(i, false);
  ROCKS_GONE.clear();
  $(r.state).rocksGone.onAdd((_, key) => {
    const i = Number(key);
    ROCKS_GONE.add(i);
    village.setRockGone(i, true);
    if (dropsReady) { // 지금 막 깨졌으면 와르르
      const rk = WORLD.rocks[i];
      FX.burst('stone', 18, rk.x, 0.5 * rk.s, rk.z, { floor: 0, spread: Math.PI, power: 1.2 });
      FX.burst('dust', 12, rk.x, 0.3, rk.z, { floor: 0, ring: true, power: 1.1 });
    }
  });
  $(r.state).rocksGone.onRemove((_, key) => { ROCKS_GONE.delete(Number(key)); village.setRockGone(Number(key), false); });
  // 도끼로 다 베어 쓰러진 나무: 지금 막 쓰러졌으면 흔들리다 옆으로 쿵 (닿는 곳에 먼지와 잎), 밑동만 남는다. 다시 자라면 쑥
  for (const i of TREES_DOWN) village.setTreeDown(i, false);
  TREES_DOWN.clear();
  $(r.state).treesDown.onAdd((b, key) => {
    const i = Number(key);
    TREES_DOWN.add(i);
    const t = WORLD.trees[i];
    if (dropsReady && me && t && Math.hypot(me.x - t.x, me.z - t.z) < 4) toast('나무가 쓰러졌어요! 밑동만 남았네요. 시간이 지나면 다시 자라요');
    village.setTreeDown(i, true, byteToAngle(b), dropsReady, (x, z) => {
      FX.burst('dust', 16, x, 0.3, z, { floor: 0, ring: true, power: 1.3 });
      FX.burst('leaf', 14, x, 1, z, { floor: 0, spread: Math.PI, power: 1 });
    });
  });
  // 선물 풍선: 떠오르면 알리고, 서버가 알려 주는 지나온 정도로 하늘을 가로지른다. 새총으로 맞히면 팡!
  const popped = new Set();
  $(r.state).balloons.onAdd((b, id) => {
    const path = { x0: fromCm(b.x0), z0: fromCm(b.z0), x1: fromCm(b.x1), z1: fromCm(b.z1) };
    village.balloons.add(id, path, b.u / 10000, b.g ?? 0);
    $(b).listen('u', (u) => village.balloons.sync(id, u / 10000));
    if (dropsReady) toast(b.g === 3 ? '황금 상자 풍선이 떴어요! 아주 드문 기회예요. 하늘에서 찾아 새총으로 맞혀 봐요'
      : `하늘에 ${GIFT_TIERS[b.g ?? 0].name}를 매단 선물 풍선이 떴어요! 하늘에서 찾아 새총으로 맞혀 봐요`);
  });
  $(r.state).balloons.onRemove((_, id) => { village.balloons.remove(id, popped.has(id)); balloonSpots.delete(id); });
  r.onMessage('ate', ([sid, item]) => { const o = others.get(sid); if (o) o.char.eatIcon = itemIcon(item).icon; }); // 친구가 먹는 것 (손에 든 그림)
  r.onMessage('pop', ([id, x, y, z, sid]) => {
    popped.add(id);
    village.balloons.remove(id, true);
    balloonSpots.delete(id);
    const px = fromCm(x);
    const pz = fromCm(z);
    const py = fromCm(y) - curveDrop(px, pz);
    FX.burst('star', 22, px, py, pz, { spread: Math.PI, power: 1.6 });
    FX.burst('leaf', 16, px, py, pz, { spread: Math.PI, power: 1.2 }); // 색종이처럼 팔랑
    if (sid === r.sessionId) toast('팡! 선물 상자가 떨어졌어요. 주워 보세요');
  });
  r.onMessage('dgBox', ([kind, item, n, money, xp, bk = 0]) => {
    const B = DG_BOXES[bk] ?? DG_BOX;
    if (kind === 'full') { toast(`가방이 꽉 차서 보상 상자를 열 수 없어요. ${BAG_TIP}`); return; }
    toast(`${B.name}를 열었어요! ${itemName(item)} ${n}개 · ${money}원 · 경험치 +${xp}`);
    FX.burst('star', 24, me.x, 0.6, me.z, { spread: Math.PI, power: 1.5 });
  });
  r.onMessage('gift', ([kind, item, n, tier = 0, hall = 0]) => {
    if (kind === 'full') { toast(`가방이 꽉 차서 선물 상자를 열 수 없어요. ${BAG_TIP}`); return; }
    const box = GIFT_TIERS[tier]?.name ?? '선물 상자';
    const bonus = hall > 0 ? ` (마을회관 Lv${hall} 덕분에 ×${giftHall(hall)})` : '';
    if (kind === 'money') toast(`${box}를 열었더니 ${n}원이 들어 있었어요!${bonus}`);
    else toast(`${box}를 열었더니 ${itemName(item)} ${n}개가 들어 있었어요!${bonus}`);
  });
  for (const i of STUMPS_GONE) village.setStumpGone(i, false);
  STUMPS_GONE.clear();
  $(r.state).stumpsGone.onAdd((_, key) => {
    const i = Number(key);
    STUMPS_GONE.add(i);
    village.setStumpGone(i, true);
    const t = WORLD.trees[i];
    if (dropsReady && t) { // 뿌리째 쑥 뽑히며 흙과 나뭇조각이 튄다
      FX.burst('wood', 10, t.x, 0.3, t.z, { floor: 0, spread: Math.PI, power: 1 });
      FX.burst('dust', 12, t.x, 0.2, t.z, { floor: 0, ring: true, power: 1 });
    }
  });
  $(r.state).stumpsGone.onRemove((_, key) => { STUMPS_GONE.delete(Number(key)); village.setStumpGone(Number(key), false); });
  r.onMessage('stumpDug', (wood) => {
    const w = WOOD_BY_ID[wood];
    toast(`밑동을 뿌리째 파냈어요!${w ? ` ${eul(w.name)} 하나 얻었어요` : ''}`);
  });
  $(r.state).treesDown.onRemove((_, key) => {
    const i = Number(key);
    TREES_DOWN.delete(i);
    village.setTreeDown(i, false, 0, dropsReady);
    const t = WORLD.trees[i];
    if (dropsReady && t) FX.burst('leaf', 10, t.x, 1.5 * t.s, t.z, { floor: 0, spread: Math.PI, power: 0.7 });
  });
  // 함께 잡는 몬스터: 다른 학생이 때린 피해 (그 학생 화면에서 굴린 값)
  // 다른 학생이 텔레포트했다: 미끄러져 오지 않고 그 자리에 바로 나타난다 (빛가루는 그 학생이 보이는 맵일 때만)
  r.onMessage('status', ([sid, kind, t10]) => { // 친구에게 상태 이상이 걸렸다 (기절: 머리 위 별 · 느려짐: 발밑 꿀방울 · 출혈 · 감전 · 중독, burnStep 에서 그림)
    const c = others.get(sid)?.char;
    if (!c || !PLAYER_STATUS.includes(kind)) return;
    const key = `${kind}Until`, S = STATUS[kind];
    if (!(c[key] > performance.now()) && c.root.visible) FX.damage(`${S.name}!`, c.x, c.groundY + 2.35, c.z, S.color, 0.8);
    c[key] = performance.now() + t10 * 100;
  });
  r.onMessage('shieldOff', (sid) => { const c = others.get(sid)?.char; if (c) { c.shieldUntil = 0; c.shieldOffAt = performance.now(); } }); // 친구의 보호막이 다 깎였다
  r.onMessage('tp', ([sid, , , x1, z1]) => {
    const o = others.get(sid);
    if (!o?.char) return;
    const tx = fromCm(x1), tz = fromCm(z1);
    o.buf.length = 0;
    o.char.setPose(tx, tz, o.char.targetRot);
    if (o.char.root?.visible !== false) teleportFx(o.char, r.state.players.get(sid)?.j2);
  });
  r.onMessage('monHit', ([sid, id, x, z, d10, k, st, bn, el, fz, sk, bd]) => monHitFrom(sid, id, fromCm(x), fromCm(z), d10 / 10, k === 2 ? 2 : k, (st ?? 0) / 100, bn === -1 ? -1 : (bn ?? 0) / 10, ELEM_IDS[el] ?? 'neutral', (fz ?? 0) / 10, (sk ?? 0) / 10, (bd ?? 0) / 10));
  r.onMessage('taunt', ([sid, ids]) => { // 기사가 도발함: 모두의 화면에서 같은 몬스터에 표시가 뜨고, 맡은 화면이 표적을 바꾼다
    const here = hereMonsters();
    for (const id of ids) { const m = here.find((o) => o.id === id); if (m) taunts.add(m, sid, SKILLS.taunt.dur); }
  });
  // 몬스터 함께 보기: 서버가 이 화면에 맡기거나 거둠 · 맡은 화면이 보낸 몬스터 상태
  ownedMons.clear(); // 새로 들어온 방에서는 처음부터
  r.onMessage('monOwn', ([id, on]) => { if (on) ownedMons.add(id); else ownedMons.delete(id); });
  // 고양이 NPC: 서버가 정한 한 화면이 움직이고(catHost), 다른 화면은 받은 대로 따라 그린다 (cat-npcs.js · server/cats.js)
  catNpcs.setHost(false);
  r.onMessage('catHost', (on) => catNpcs.setHost(!!on));
  r.onMessage('catNear', (list) => catNpcs.nearIn(list)); // 고양이 곁에 있지만 이 화면에는 안 보이는 학생 자리 (이 화면이 고양이를 맡았을 때만 옴)
  r.onMessage('catSync', (list) => catNpcs.syncIn(list));
  r.onMessage('dogSync', (d) => huntDogs.syncIn(d, others.get(d[0])?.p?.dog || DOG_NAME.none, Math.max(0, dogCoat(others.get(d[0])?.p?.dg))));
  r.onMessage('hawkDive', (d) => huntHawks.diveIn(d));
  r.onMessage('catSay', (m) => catNpcs.sayIn(m));
  r.onMessage('catThrow', (m) => catNpcs.throwIn(m));
  r.onMessage('catGreet', (m) => catNpcs.greetIn(m)); // 누가 고양이에게 말을 걸었다·끝냈다 (이 화면이 고양이를 맡았을 때만 옴)
  r.onMessage('catNo', (i) => { if (local.talk?.cat === i) talk.end(); }); // 고양이가 삐쳤거나 달아나는 중이라 이야기를 못 한다
  r.onMessage('catGive', (m) => { // 고양이가 바구니에서 몇 개 줬다 (가방에는 서버가 이미 넣었다)
    catNpcs.gaveIn(m);
    const [i, sid, list] = m;
    if (sid !== r.sessionId || !Array.isArray(list)) return;
    const name = catNpcs.cats[i]?.def.name ?? '고양이';
    toast(`${iga(name)} ${list.map(([f, n]) => `${tossName(f)} ${n}개`).join(', ')}를 줬어요! 가방을 열어 봐요`);
  });
  r.onMessage('monSync', (list) => {
    for (const [id, ...s] of list) monById(id)?.syncIn(s);
  });
  // 보스가 졸개를 쏟음 (누구 화면의 보스가 쏟으려 했든 서버가 정한 같은 종류·이름으로 모두 같이)
  r.onMessage('bossSpill', ([id, kinds, ids]) => { if (id === 'b0') boss?.spill(kinds, ids); else if (onForest) forestMonsters.find((m) => m.id === id)?.spill(kinds, ids); else if (onSwamp) swampMonsters.find((m) => m.id === id)?.spill(kinds, ids); else if (onDesert) desertMonsters.find((m) => m.id === id)?.spill(kinds, ids); else if (onMount) mountMonsters.find((m) => m.id === id)?.spill(kinds, ids); else if (onDungeon) dungeonMonsters.find((m) => m.id === id)?.spill?.(kinds, ids); }); // 숲 보스(b1·b2)는 숲에 있을 때만 (나가면 치워져 없다)
  // 던전 판 상태: [칸, 열린 길목, 쓰러뜨린 몬스터 차례…] · 문이 막 열림
  for (const t of ['ab', 'abMe', 'abCards', 'abHeal', 'abEnd', 'abQuiz', 'abQuizEnd', 'abBoon', 'abUp', 'abRank']) r.onMessage(t, (m) => abyss.take(t, m)); // 지하 던전 (client/src/abyss.js)
  r.onMessage('dg', (st) => { if (Array.isArray(st)) { dgDead = dungeon.setState(st); inkBlind.classList.toggle('sand', onDesert || dungeon.cave); dgFill(); } });
  r.onMessage('dgNo', (text) => toast(text));
  r.onMessage('dgCan', (m) => dungeon.picker.again(m));
  r.onMessage('dgOpen', ([k, open]) => { const text = k === dungeon.slot && onDungeon && dungeon.openText(k, open); if (text) toast(text); });
  r.onMessage('dgAsk', ([sid, name, d, kind]) => dungeon.ask(sid, name, d, kind)); // 파티장이 던전에 들어가려 함: 입장 / 거절
  r.onMessage('dgAskEnd', () => dungeon.closeAsk());
  r.onMessage('dgMsg', (text) => toast(text));
  // 레이드 (server/raid.js): 보스 자리·체력은 서버 것 그대로, 패턴은 받는 순간 튼다
  r.onMessage('raidInfo', (msg) => showRaidPop(msg));
  r.onMessage('raidIn', ([boss, ms]) => { raidBossKey = RAID_BOSSES[boss] ? boss : RAID_BOSS_NOW; raidUntil = performance.now() + ms; });
  r.onMessage('raid', ([x, z, rt, hp, max, n]) => { raidMonsters[0]?.setState(fromCm(x), fromCm(z), rt / 1000, hp, max); if (onRaid) raidHudSet(hp, max, n); });
  r.onMessage('raidAct', ([k, x, z, rt, ms]) => raidMonsters[0]?.act(RAID_PATTERN_KEYS[k], fromCm(x), fromCm(z), rt / 1000, ms));
  r.onMessage('mailN', (n) => setMailBadge(n));
  r.onMessage('mail', (list) => { myMail = Array.isArray(list) ? list : []; renderMail(); });
  r.onMessage('mailNo', (why) => toast(why));
  r.onMessage('raidReward', (ids) => toast(`레이드 보상! ${iga([].concat(ids).map((id) => CLOTH_BY_ID[id]?.name ?? '선물').join(' · '))} 우편으로 왔어요. 메뉴 → 우편에서 받아요`, 6000));
  r.onMessage('raidKill', (name) => { raidMonsters[0]?.kill(); flashScreen(); toast(`${name}의 마지막 일격! ${RAID_BOSSES[raidBossKey]?.name ?? '레이드 보스'}를 쓰러뜨렸어요!`, 5000); });
  // 몬스터 러시 (server/rush.js): 판 상태가 바뀔 때마다 · 라운드를 깨면 살아 있는 학생은 체력이 조금 차고 마나가 가득 찬다
  r.onMessage('rush', (m) => {
    const ev = monRush.setState(m);
    if (ev.back && !isDown()) stats.hp = Math.min(stats.hp, ab.hpMax * RUSH.back); // 구경하다 돌아옴: 체력 30%로
    else if (ev.cleared && !ev.watching && !isDown()) { stats.hp = Math.min(ab.hpMax, stats.hp + ab.hpMax * RUSH.heal); stats.mp = ab.mpMax; }
    rushSync();
  });
  r.onMessage('rushEnd', ([cleared, why, pay, top]) => monRush.ended(cleared, why, pay, top));
  r.onMessage('rushRank', (m) => monRush.setRank(m));
  r.onMessage('rushAsk', ([sid, name]) => monRush.ask(sid, name));
  r.onMessage('raidEnd', ([dmg, why]) => {
    const n = dmg.toLocaleString();
    toast(why === 'kill' ? `레이드 승리! 보스에게 ${n} 피해를 줬어요` : why === 'time' ? `레이드 시간이 끝났어요! 보스에게 ${n} 피해를 줬어요` : `레이드에서 나왔어요. 보스에게 ${n} 피해를 줬어요`, 4000);
  });
  // 화석 자리를 팠다: 삽질이 끝나면 화석 돌을 두 손으로 번쩍 들고 좋아한다 (화석은 이미 가방에 들어 있다)
  r.onMessage('snowNo', (text) => toast(text));
  // 눈사람 완성: [선물 id ('' = 가방이 꽉 차 못 받음), 몇 번째, 함께 만든 친구]
  r.onMessage('snowDone', ([id, n, friend]) => {
    const g = SNOW_GOOD_BY_ID[id];
    const gift = g ? `${eul(g.name)} 받았어요! ${g.kind === 'cloth' ? '꾸미기(L) 옷장에서 입어 봐요' : '가방에 넣었어요. 집에 놓아 봐요'}` : `가방이 꽉 차서 선물을 못 받았어요. ${BAG_TIP}`;
    toast(`${friend ? `${friend}와(과) 함께 ` : ''}눈사람 완성! (${n}번째) ${gift}`);
    if (local.actLeft <= 0) startAct(ANIM.CHEER);
  });
  r.onMessage('fossilDug', (id) => {
    const fo = FOSSIL_BY_ID[id] ?? RELIC_BY_ID[id];
    if (!fo) return;
    if (FOSSIL_BY_ID[id]) tutFlags.fossil = true; // 메인 퀘스트: 삽으로 화석 캐기 (사막 유물은 따로 세지 않는다)
    renderTut();
    const until = performance.now() + 3000;
    const show = () => {
      if (local.actLeft > 0 && performance.now() < until) { setTimeout(show, 50); return; }
      local.actLeft = 0;
      startAct(ANIM.FOSSIL_SHOW);
      toast(`${eul(fo.name)} 캤어요! ${stars(fo.rarity)} ${RARITY[fo.rarity].name}`);
    };
    show();
  });
  r.onMessage('rockHit', ([sid, i, hp]) => {
    if (sid !== r.sessionId) village.shakeRock(i, 0, 0, 1);
    else if (hp > 0) toast(hp > 0 ? `돌이 떨어졌어요! ${hp}번 더 찍으면 바위가 깨져요` : '바위가 깨졌어요! 떨어진 돌을 X로 주워요');
  });

  // 곤충: 서버가 정한 자리로 그리고, 놀라 날아가거나(bugGone) 잡히면(bugCaught) 없앤다
  for (const id of bugSpots.keys()) village.bugs.remove(id, 'caught');
  bugSpots.clear();
  const bugGone = new Map(); // 곧 없어질 곤충 번호 → 까닭 (상태에서 빠지기 전에 메시지가 먼저 옴)
  $(r.state).bugs.onAdd((b, id) => {
    const sp = BUG_BY_ID[b.s];
    if (!sp) return;
    const put = () => {
      const x = fromCm(b.x);
      const z = fromCm(b.z);
      const y = b.y / 100;
      bugSpots.set(id, { x, y, z });
      return [x, y, z, byteToAngle(b.r), b.f];
    };
    village.bugs.add(id, sp, ...put());
    $(b).onChange(() => village.bugs.set(id, ...put()));
  });
  $(r.state).bugs.onRemove((_, id) => {
    bugSpots.delete(id);
    village.bugs.remove(id, bugGone.get(id) ?? 'caught');
    bugGone.delete(id);
  });
  r.onMessage('bugGone', ([id, why]) => bugGone.set(id, why));
  r.onMessage('bugCaught', ([sid, , id]) => {
    const sp = BUG_BY_ID[id];
    const char = sid === r.sessionId ? me : sid.startsWith('cat:') ? catNpcs.cats[Number(sid.slice(4))]?.char : others.get(sid)?.char;
    if (!sp || !char) return;
    showCatch(char, bugModel(sp), 2.6);
    if (char !== me) return;
    const first = !announced.has(id) && (dex.get(id) ?? 0) <= 1;
    announced.add(id);
    toast(`${eul(sp.name)} 잡았어요! ${stars(sp.rarity)} ${RARITY[sp.rarity].name}${first ? ' · 도감에 새로 등록!' : ''}`);
  });
  r.onMessage('say', ([sid, text, name]) => {
    const char = sid === r.sessionId ? me : others.get(sid)?.char;
    if (char && typeof text === 'string') char.say(text, Math.min(7, 2.5 + text.length * 0.12));
    // 맞을 때 저절로 외치는 말은 채팅창에 쌓지 않는다
    if (typeof text === 'string' && local.cafeMates?.size && (sid === r.sessionId || local.cafeMates.has(sid))) cafeBar.heard(name ?? r.state.players.get(sid)?.name ?? '?', text, sid === r.sessionId); // 카페 같은 테이블 수다
    if (typeof text === 'string' && text !== OUCH_LINE && text !== ANGRY_LINE) logChat(name ?? r.state.players.get(sid)?.name ?? '?', text);
  });
  // 혼자 잇달아 너무 많이 말하면 서버가 잠깐 채팅을 막는다: [남은 초]
  r.onMessage('who', (list) => {
    peopleList.replaceChildren(...list.map(([sid, n, xp]) => {
      const li = Object.assign(document.createElement('li'), { textContent: `Lv ${levelOf(xp ?? 0).lv} ${n}` });
      if (sid !== r.sessionId) li.dataset.sid = sid; // 나는 누를 수 없다
      return li;
    }));
  });
  r.onMessage('peek', ([sid, p]) => {
    peekFar.set(sid, p);
    if (sid === peekSid) { if (!peekMenu.classList.contains('hidden')) renderPeekMenu(); renderPeek(); }
  });
  r.onMessage('muted', (sec) => {
    const msg = `혼자 너무 많이 말했어요. ${sec}초 뒤에 다시 말할 수 있어요`;
    toast(msg);
    logChat('', msg, true);
  });
  // 마을 공동 건설 (server/build.js)
  r.onMessage('village', (v) => { const st = museumStage(v.museum); if (museumWas >= 0 && st > museumWas) toast(`🏛️ 기증이 쌓여 박물관이 ${ro(`'${MUSEUM_STAGES[st].name}'`)} 커졌어요!`); museumWas = st; villageBuild = v; setTownHall(buildLevel(v, 'townhall')); donateBox.set(v.donate); museumView.update(v.museum, buildLevel(v, 'museum')); villageStanding = standing(v); minimap.setBuilt(villageStanding); syncRanch(v); renderShop(); buildSites.update(v); decorView.update(v.decor); renderPlotNames(v); renderBuild(); renderTut(); renderProgress($id('progress-list'), v); });
  r.send('village'); // 받기를 걸어 둔 뒤에 달라고 한다 (들어올 때·다시 붙을 때)
  r.send('homes');
  r.onMessage('board', (b) => { // 마을 게시판 (server/board.js): 달라고 했을 때 · 공지나 소식이 바뀔 때
    const fresh = boardData && (b.notes[0]?.i ?? 0) > boardData.seq;
    boardData = b;
    boardCheck();
    if (shopOpen === 'board') renderShop();
    else if (fresh && buildLevel(villageBuild, 'board') >= 1) toast('선생님 공지가 새로 붙었어요. 마을 게시판에 가서 읽어 봐요!');
  });
  r.send('board');
  r.onMessage('built', ([id, lv, who]) => {
    const b = BUILDINGS[id];
    if (!b || typeof lv !== 'number') return;
    const opened = opensOf(id)[lv - 1]; // 이번 레벨에 열린 것
    const look = lv === WOOD_LEVELS + 1 ? ` 이제 ${ageOf(2).name} 모습이에요!` : ''; // Lv6: 판자·돌블록 건물
    toast(`${b.name} Lv${lv}!${look}${opened && !isSoon(opened) ? ` 새로 열림: ${opened}` : ''} (${who} 친구가 마지막 재료를 냈어요)`);
  });
  r.onMessage('buildNo', (why) => toast(`${why}`));
  // 마을 창고 (server/store.js): 넣고 꺼낼 때마다 창고만 · 개설·레벨 올리기는 마을 전체(village)와 함께
  r.onMessage('store', (st) => { if (villageBuild) { villageBuild.store = st; renderShop(); } });
  r.onMessage('myStore', (st) => { myStore = st; renderShop(); }); // 내 개인 창고 (나에게만 온다)
  r.onMessage('storeUse', ([sid, on]) => { if (on) chestUse.set(sid, performance.now() + (sid.startsWith('cat:') ? 5000 : 60000)); else chestUse.delete(sid); }); // 친구·고양이가 창고를 쓴다: 뚜껑을 연다
  r.onMessage('catStash', ([i, list, coin]) => { // 고양이가 창고에 넣었다: 가까이 있으면 알린다
    if (!me || storeChest.dist(me.x, me.z) > 12) return;
    const what = [...list.map(([f, n]) => `${tossName(f)} ${n}개`), ...(coin ? [fmtC(coin)] : [])].join(', ');
    toast(`${iga(catNpcs.cats[i]?.def.name ?? '고양이')} 마을 창고에 ${eul(what)} 넣었어요`);
  });
  // 학급 기부함 (server/donate.js): 모인 돈이 바뀜 · 잔치가 열림 · 내가 냄
  r.onMessage('donate', (d) => { if (villageBuild) villageBuild.donate = d; donateBox.set(d); if (shopOpen === 'donate') renderShop(); });
  r.onMessage('feast', ([, n]) => toast(`🎉 반 친구들이 기부함을 다 채웠어요! ${n}번째 마을 잔치: 몬스터 경험치 ${FEAST.xp}배`));
  r.onMessage('donateOk', (n) => toast(`기부함에 ${n.toLocaleString()}원을 넣었어요. 고마워요!`));
  // 미술관 (server/gallery.js): 들어갈 때 받은 그림 모두 + 걸고 내릴 때마다 바뀐 것 하나
  galleryData = null; galleryAsked = false; // 새 방(다시 붙음)이면 다시 받는다
  if (inRoom === GALLERY_LOT) { galleryAsked = true; r.send('gallery'); }
  const galleryChanged = () => { galleryView.update(galleryData); refreshViewer(); if (shopOpen === 'art') renderShop(); };
  // 이번 주 그림 (처음 들어갈 때 · 주가 바뀔 때): 좋아요는 새 주라서 비운다
  r.onMessage('galleryWeek', (b) => { weekArt = b; galleryView.setBest(b); for (const e of Object.values(galleryData ?? {})) e.like = []; galleryChanged(); });
  r.onMessage('galleryTalk', ([k, like, say]) => { if (!galleryData?.[k]) return; Object.assign(galleryData[k], { like, say }); galleryChanged(); });
  r.onMessage('gallery', (g) => { galleryData = g ?? {}; galleryChanged(); });
  r.onMessage('artMine', (k) => { myArt = k; if (shopOpen === 'art') renderShop(); });
  r.onMessage('galleryPut', ([k, e]) => { if (!galleryData) return; galleryData[k] = e; galleryChanged(); });
  r.onMessage('galleryDel', (k) => { if (!galleryData) return; delete galleryData[k]; if (weekArt?.k === k) galleryView.setBest(weekArt = null); galleryChanged(); });
  r.onMessage('artOk', (m) => { closeModal(); toast(`🖼️ 내 그림을 ${m}`); });
  r.onMessage('museumOk', (id) => { const w = WINGS[wingOf(id)]; toast(`🏛️ ${eul(w?.by[id]?.name ?? id)} ${w?.name ?? '박물관'}에 기증했어요! 고마워요`); });
  r.onMessage('storeUp', ([lv, who]) => { if (who === room?.state.players.get(room?.sessionId)?.name) tutFlags.store = true; renderTut(); toast(lv === 1 ? `${who} 친구가 광장에 마을 창고를 열었어요! 누구나 물건을 넣고 꺼낼 수 있어요` : `마을 창고 Lv${lv}! 칸이 늘었어요 (${who} 친구)`); });
  // 마을 꾸미기 (server/decor.js): 내가 만들었으면 쓴 돈까지, 친구가 만들었으면 누가 무엇을
  // 꾸밈 알림 글: 터 바닥 2단계부터는 '상점 앞마당을 자갈 마당으로 올렸어요' · 바닥은 깔았어요 · 그 밖은 세웠어요
  const decorSay = (kind, spot) => {
    const nm = yardStepName(kind, SPOT_BY_ID[spot]), y = yardName(SPOT_BY_ID[spot]);
    if (y && YARD_STEPS.indexOf(kind) > 0) return `${y} 앞마당을 ${nm}으로 올렸어요`; // (단계 이름은 모두 '마당'·'완성'으로 끝난다)
    return `${y ? `${y} 앞에` : '마을에'} ${eul(nm)} ${isFloor(DECOR_BY_ID[kind]?.cat) ? '깔았어요' : '세웠어요'}`;
  };
  r.onMessage('decorMade', ([kind, spot, cost]) => toast(`${decorSay(kind, spot)}!${cost ? ` (${fmtC(cost)})` : ''}`));
  r.onMessage('decorNew', ([kind, spot, who]) => { if (who !== room?.state.players.get(room?.sessionId)?.name) toast(`${iga(who)} ${decorSay(kind, spot)}`); });
  // 나무 그물: 잡혔으면 그 몬스터는 모두의 화면에서 쓰러진다 (경험치·부산물은 없다)
  r.onMessage('netCaught', ([ok, id, kind, lv, pct]) => {
    const name = MONSTERS[kind]?.name ?? kind;
    myNet?.done(!!ok); // 덮고 있던 그물: 잡혔으면 몬스터와 함께 오그라들고, 놓쳤으면 튀어 사라짐
    myNet = null;
    if (!ok) { toast(`아까워요! ${iga(name)} 그물을 빠져나갔어요. 다시 던져 봐요 (확률 ${pct}%)`); return; }
    const mon = monById(id);
    const hp = mon?.hp ?? 0;
    if (me && hp > 0) {
      mon.applyHit(me.x, me.z, hp + 1);
      room.send('monHit', [id, toCm(me.x), toCm(me.z), Math.round((hp + 1) * 10), 1]);
    }
    toast(`${eul(`${name} Lv${lv}`)} 잡았어요! 사육장 울타리 둘레에서 가방(I)의 발자국 칸을 눌러 풀어 줘요`);
  });
  r.onMessage('dura', ([du, old]) => takeDura(du, old === 1));
  r.onMessage('slots', ([ks, old]) => takeSlots(ks, old === 1));
  r.onMessage('tools', ([qs, old]) => takeTools(qs, old === 1));
  r.onMessage('released', ([kind, lv]) => toast(`${eul(`${MONSTERS[kind]?.name ?? kind} Lv${lv}`)} 사육장에 풀어 줬어요`));
  r.onMessage('ranchTaken', ([kind, lv]) => toast(`${eul(`${MONSTERS[kind]?.name ?? kind} Lv${lv}`)} 가방으로 데려왔어요`));
  r.onMessage('shopNo', (why) => toast(`${why}`));
  r.onMessage('clawGo', ([m, lay]) => { closeShop(); clawGame.start(m, lay); }); // 가차샵 인형뽑기: 판이 열림 → 게임 창
  r.onMessage('clawRes', (res) => clawGame.result(res)); // 집게를 내린 결과 (뽑힘 · 놓침)
  r.onMessage('cafeServed', ([id]) => { local.cafeLeft = CAFE_EAT_TIME; toast(`${CAFE_BY_ID[id]?.name ?? id} 나왔어요! 빈 자리에 X로 앉아 천천히 먹어요 (테라스 자리도 좋아요)`); closeShop(); });
  r.onMessage('planted', (kind) => { if (kind === 'flower') { tutFlags.seeded = true; renderTut(); } }); // 메인 퀘스트: 꽃씨를 심었다
  r.onMessage('gave', (id) => { tutFlags.gaveAny = true; tutFlags[`gave_${id}`] = true; renderTut(); }); // 메인 퀘스트: 공사에 재료를 냈다
  r.onMessage('cafeAte', (id) => { tutFlags.cafe = true; renderTut(); toast(`${CAFE_BY_ID[id]?.name ?? id} 맛있게 다 먹었어요! 여유로운 시간이었어요`); local.cafeLeft = null; renderShop(); });
  r.onMessage('sold', ([id, n, gain]) => toast(`${itemName(id)} ${n}개를 팔아 ${fmtC(gain)}을 받았어요`));
  r.onMessage('soldTool', ([name, gain]) => toast(`${eul(name)} 팔아 ${fmtC(gain)}을 받았어요`));
  // 테스트 서버 /equipment: 도구를 모두 받았다 → 닳은 도구는 새것으로, 화살통은 가득
  r.onMessage('equipment', () => {
    for (const k of WEAR_TOOLS) local.dura[k] = maxDura(k);
    saveDura();
    setArrows(ARROW.max);
    toast('무기를 포함한 도구를 하나씩 모두 받았어요');
  });
  r.onMessage('duraFull', () => { // 테스트 서버 /dura: 모든 도구 내구도 가득
    for (const k of WEAR_TOOLS) local.dura[k] = maxDura(k);
    saveDura();
    toast('모든 도구의 내구도를 가득 채웠어요');
  });
  r.onMessage('jobGive', (name) => { // 테스트 서버 전직 명령: 그 직업 기본 무기를 손에 (활이면 화살통 가득)
    const t = TOOLS.indexOf(name);
    if (t <= 0) return;
    if (swingAs(name) === 'bow' || name === 'crossbow') setArrows(ARROW.test, ARROW.test); // 궁수 전직 명령: 화살 100개
    if (name === 'crossbow') { setBolts(BOLTS.test, BOLTS.test); local.mag = JOB2.cross.mag; } // 석궁수: 볼트 BOLTS.test 개
    giveTool = t;
    holdGiven();
  });
  r.onMessage('jobChanged', ([, tool, fresh = []]) => { // 마을회관 직업 바꾸기: 새로 받은 무기는 새것으로, 새 직업 무기를 손에 (직업 소식이 뒤에 오면 그때 쥔다: holdGiven)
    for (const k of fresh) if (WEAR_TOOLS.includes(k)) local.dura[k] = maxDura(k);
    saveDura();
    giveTool = Math.max(0, TOOLS.indexOf(tool));
    setInvItems(ownTools.map((t) => TOOLS.indexOf(t)).filter((i) => i > 0));
    holdGiven();
    FX.burst('star', 24, me.x, me.groundY + 1.2, me.z, { floor: me.groundY, spread: Math.PI, power: 1.2 });
  });
  r.onMessage('healed', onHealed);
  r.onMessage('blessed', onBlessed);
  r.onMessage('barrier', onBarrier);
  r.onMessage('aura', onAura);
  r.onMessage('wished', onWished);
  r.onMessage('regen', onRegen);
  r.onMessage('regenTick', onRegenTick);
  r.onMessage('song', onSong);
  r.onMessage('mercCare', onMercCare);
  local.camel = false;
  r.onMessage('camel', (on) => {
    if (!on) { local.camel = false; return; }
    if (!me || !onDesert || local.actLeft > 0 || local.hurt > 0) { r.send('camel', 0); return; }
    local.camel = true;
    local.act = ANIM.IDLE;
    toast('낙타를 탔어요! H를 누르면 내려요');
  });
  local.sled = false;
  r.onMessage('sled', (on) => {
    if (!on) { local.sled = false; return; }
    if (!me || !onMount || local.actLeft > 0 || local.hurt > 0) { r.send('sled', 0); return; }
    local.sled = true;
    local.act = ANIM.IDLE;
    toast('썰매를 탔어요! 내리막에서 빨라요. H를 누르면 내려요');
  });
  r.onMessage('rest', ([seen, k]) => {
    restSeen = seen;
    if (k >= 0) toast(`${RESTS[k].name}에 닿았어요! 이제 설산 이정표에서 여기로 바로 올 수 있어요`);
  });
  r.onMessage('oasis', ([seen, k]) => {
    oasisSeen = seen;
    if (k >= 0) toast(`${OASES[k].name}를 찾았어요! 이제 사막 이정표에서 여기로 바로 올 수 있어요`);
  });
  r.send('oasisGet');
  r.onMessage('tune', onTune);
  r.onMessage('job2No', (why) => toast(why));
  // 2차 무기를 받았다 (지금은 시험 명령 /dual 등. 나중에는 작업대 제작): 새것으로, 손에 쥔다
  // (메시지는 상태(2차 직업 j2)보다 먼저 도착하므로, 쥘 수 있게 되면 쥔다: holdJob2Tool)
  r.onMessage('job2Tool', (tool) => {
    if (!WEAR_TOOLS.includes(tool)) return;
    local.dura[tool] = maxDura(tool);
    saveDura();
    local.newTool = tool;
    holdJob2Tool();
  });
  r.onMessage('job2Step', ([id, at, xp] = []) => { // 2차 전직 퀘스트 한 단계를 마침
    const J = JOB2[id];
    if (J) toast(`${J.name} ${at}단계 완료! 경험치 +${xp}${J.steps[at] ? ` · 다음: ${J.steps[at].what}` : ''}`);
  });
  r.onMessage('skillStep', ([id, at, xp = 0] = []) => { // Lv 35 스킬 퀘스트 한 단계를 마침 (마지막 단계는 스킬을 배웠다는 알림이 대신한다) · Lv 40 은 단계마다 경험치, 마지막 단계도 온다
    const q40 = LV40_QUESTS[id];
    if (q40) {
      const next = q40.steps[at], got = xp ? ` 경험치 +${xp.toLocaleString()}` : '';
      if (next) setTimeout(() => toast(`${SKILLS[id].name} 퀘스트 ${at}단계 완료!${got} · 다음: ${next.what}`, 5000), at === 2 ? 2600 : 0); // 2단계는 패시브를 배웠다는 알림 다음에
      else { toast(`${SKILLS[id].name} 스킬 퀘스트 완료!${got}`, 5000); taleEnd(id); }
      return;
    }
    const st = JOB2_QUESTS[id]?.steps[at];
    if (st) toast(`${SKILLS[id].name} 퀘스트 ${at}단계 완료! 다음: ${st.what}`);
  });
  r.onMessage('skillsAll', (ids) => { // 테스트 서버 전직 명령: 그 직업 스킬을 모두 배움. 직업(job·j2) 소식이 sk 보다 먼저 와도 '새 스킬 퀘스트' 알림이 뜨지 않게 미리 넣어 둔다
    taught = ids.filter((k) => SKILLS[k]);
    mySkills = [...new Set([...mySkills, ...taught])];
  });
  r.onMessage('questAll', ({ done = [], bad } = {}) => { // 테스트 서버 /quest
    toast(bad ? `'${bad}'는 없는 직업이에요. /quest warrior · archer · wizard · thief`
      : done.length ? `퀘스트를 깼어요: ${done.join(' · ')}` : '이미 모든 퀘스트를 깼어요');
  });
  r.onMessage('made', (id) => {
    const rc = RECIPE_BY_ID[id];
    if (rc?.armor) { toast(`${eul(rc.name)} 만들었어요! ${myWorn.includes(rc.armor) || betterArmor(myWorn, rc.armor) ? `바로 입었어요 (${armorText(ARMOR_BY_ID[rc.armor])})` : '더 좋은 것을 입고 있어요'}`); return; }
    if (rc?.bag) { toast(`${eul(rc.name)} 만들었어요! 가방 칸이 ${bagSlots(rc.bag)}칸이 됐어요`); return; }
    if (rc?.item === 'bolts') { setBolts(local.bolts + rc.n); renderShop(); toast(`석궁 볼트 ${rc.n}개를 만들었어요! (볼트통 ${local.bolts}/${BOLTS.max})`); return; }
    if (rc?.item === 'arrows') { setArrows(local.arrows + rc.n); renderShop(); toast(`화살 ${rc.n}개를 만들었어요! (화살통 ${local.arrows}/${ARROW.max})`); return; }
    if (rc && WEAR_TOOLS.includes(rc.tool)) { local.dura[rc.tool] = TOOL_DURABILITY[rc.tool]; saveDura(); } // 새 도구는 새것
    if (rc?.up && STONE_UP[rc.up].dura) { local.dura[rc.up] = STONE_UP[rc.up].dura; saveDura(); } // 새 돌 도구도 새것
    if (rc?.up) { toast(`${eul(rc.name)} 만들었어요! ${STONE_UP[rc.up].atk ? `손에 든 무기가 곰 무기로 바뀌었어요. 공격력 +${STONE_UP[rc.up].atk}` : 'T로 들고 G로 써요'}`); return; }
    if (rc?.pharm) { tutFlags.potion = true; renderTut(); toast(`${eul(rc.name)} ${rc.n > 1 ? `${rc.n}병 ` : ''}달였어요! 가방(I)에서 눌러 마셔요`); return; }
    if (rc?.stock) { toast(`${eul(rc.name)} 만들었어요! 가방(I)에서 눌러 써요`); return; }
    const made = TOOLS.indexOf(rc?.tool);
    if (made > 0 && !isLifeItem(made) && wieldable(made)) { giveTool = made; holdGiven(); toast(`${eul(rc.name)} 만들어 손에 들었어요! Z로 공격해요`); return; } // 새 무기는 바로 손에 (곡괭이를 든 채 Z를 눌러도 아무 일이 없었다)
    if (rc) toast(`${eul(rc.name)} 만들었어요! ${isLifeItem(TOOLS.indexOf(rc.tool)) ? 'T로 들고 G로 써요' : '가방(I)에서 눌러 장비 창에 넣어요'}`);
  });
  r.onMessage('repaired', (tool) => {
    if (!WEAR_TOOLS.includes(tool)) return;
    local.dura[tool] = maxDura(tool);
    saveDura();
    renderQuick();
    renderShop();
    toast(`${eul(toolLabel(tool))} 고쳤어요! 다시 ${maxDura(tool)}번 쓸 수 있어요`);
  });
  // 마법탑 (shared/magic.js): 룬을 얻음 · 부여 · 속성 강화 · 해제
  const gearName = (id) => ARMOR_BY_ID[id]?.name ?? (myUp.includes(id) ? STONE_UP[id]?.name : EQUIPMENT[id]?.label) ?? id;
  const magicBurst = (n = 14) => FX.burst('sparkle', n, me.x, me.groundY + 1.3, me.z, { floor: me.groundY, spread: Math.PI, power: 1 });
  r.onMessage('rune', (id) => {
    if (id === 'zap') { toast('전기 손잡이가 없어지고, 대신 전기 룬 1개를 받았어요. 마법탑에서 무기에 전기 속성을 부여할 수 있어요'); return; }
    if (!RUNE_BY_ID[id]) return;
    if (me) magicBurst();
    toast(`와! 아주 귀한 ${iga(RUNE_BY_ID[id].name)} 나왔어요!`);
  });
  r.onMessage('magicked', ([id, el, pct] = []) => { if (!ELEMENTS[el]) return; magicBurst(); toast(`${gearName(id)}에 ${ELEMENTS[el].name} ${pct ? `내성 ${pct}%를` : '속성을'} 부여했어요!`); });
  r.onMessage('magicUpped', ([id, el, n] = []) => { if (!ELEMENTS[el]) return; magicBurst(20); toast(`${gearName(id)}의 ${iga(`${ELEMENTS[el].name} 속성`)} +${n}이 됐어요!`); });
  r.onMessage('magicCleared', ([id, el, back] = []) => { if (RUNE_BY_EL[el]) toast(`${gearName(id)}의 ${el === baseEl(id) ? '속성 강화를 풀고' : '속성을 해제하고'} ${RUNE_BY_EL[el].name} ${back}개를 돌려받았어요`); });
  r.onMessage('enhanced', ([id, res, n] = []) => { // 제련대 강화 결과 (수치는 Player.en 으로도 온다)
    const name = ARMOR_BY_ID[id]?.name ?? (myUp.includes(id) ? STONE_UP[id]?.name : EQUIPMENT[id]?.label) ?? id;
    if (res === 'up') { FX.burst('star', 10, me.x, me.groundY + 1.4, me.z, { floor: me.groundY, spread: Math.PI, power: 0.9 }); toast(`강화 성공! ${eul(`+${n} ${name}`)} 만들었어요`); }
    else if (res === 'keep') toast(`강화 실패… ${eun(name)} +${n} 그대로예요`);
    else if (res === 'down') toast(`강화 실패! ${iga(name)} ${ro(`+${n}`)} 내려갔어요`);
    else if (res === 'break') { FX.burst('wood', 14, me.x, me.groundY + 1.0, me.z, { floor: me.groundY, spread: Math.PI, power: 1.1 }); toast(`앗, ${iga(name)} 부서졌어요… 작업장 작업대에서 다시 만들어요`); }
  });
  r.onMessage('bought', ([id, n]) => {
    const g = GOOD_BY_ID[id];
    if (g?.tool && WEAR_TOOLS.includes(g.tool)) { local.dura[g.tool] = TOOL_DURABILITY[g.tool]; saveDura(); } // 새 도구는 새것
    toast(g?.tool ? `${eul(g.name)} 샀어요! ${isLifeItem(TOOLS.indexOf(g.tool)) ? 'T로 들고 G로 써 보세요' : '가방(I)에서 눌러 장비 창에 넣어 봐요'}` : `${g?.name ?? id} ${n}개를 샀어요`);
  });
  r.onMessage('homes', ({ mine, hq, list }) => {
    myLot = mine;
    myHq = hq ?? 0;
    const now = new Set(list.map(([lot]) => lot));
    for (const lot of [...homeList.keys()]) if (!now.has(lot)) setHome(lot, '', null);
    for (const [lot, name, home] of list) setHome(lot, name, home);
  });
  r.onMessage('homeSync', ([lot, name, home]) => setHome(lot, name, home));
  r.onMessage('homeQuest', ([i, xp]) => { myHq |= 1 << i; toast(`집 꾸미기 퀘스트: ${HOME_QUESTS[i].title} (+${xp} 경험치)\n${HOME_TALES[i].done}`, 4500); renderQuests(); });
  r.onMessage('homeNo', (why) => { toast(`${why}`); deco.failed(); });
  r.onMessage('homeDone', (msg) => toast(`${msg}`)); // 집 창구·텐트 치기가 됐다
  r.onMessage('daily', (dq) => {
    for (const [i, d] of dq.q.entries()) {
      const was = myDaily?.d === dq.d ? myDaily.q[i] : null;
      if (was && was.h < was.n && d.h >= d.n) toast(`일일 퀘스트 완료: ${DAILY[d.k].title}! 오른쪽 일일 단추에서 보상을 받아요`);
    }
    myDaily = dq;
    renderDaily();
    if (!dailyOpen()) return; // 튜토리얼 전 (서버가 막지만 혹시 와도 보여 주지 않는다)
    if (!dq.s || dailyPopNext) { dailyPopNext = false; dq.s = 1; showDailyPop(); r.send('dailySeen'); } // 그날 처음 들어옴 · 튜토리얼을 막 마침: 오늘의 퀘스트 팝업
  });
  r.send('daily');
  // 고양이 용병단 의뢰 (client/src/mercs.js · server/mercs.js)
  r.onMessage('merc', (m) => { const q = mercs.onState(m); if (q) toast(q.h < q.n ? `${mercStops(q)[q.h - 1].name}에 별일 없어요! 다음은 ${mercNext(q).name}` : `의뢰를 다 했어요! 용병단 고양이에게 알리면 보상을 받아요 (${mercText(q)})`); renderQuests(); });
  r.onMessage('mercGot', ([xp, c]) => { tutFlags.merc = true; renderTut(); toast(`용병단 의뢰 보상: 경험치 +${xp} · ${fmtC(c)}`); FX.burst('star', 24, me.x, 0.6, me.z, { spread: Math.PI, power: 1.5 }); });
  // 동료가 되는 용병 (server/mercteam.js)
  r.onMessage('mercTeam', (list) => {
    mercs.onTeam(list);
    for (let i = 0; i < MERCS.length; i++) { const t = mercs.team().get(i); if (!(t?.ask && t.sid === r.sessionId)) party.mercDone(i); }
    if (shopOpen === 'merc') renderShop();
  });
  r.onMessage('mercEnd', ([i, why]) => { const s = { time: '함께 싸우는 시간이 끝나 돌아갔어요', away: '사냥터를 오래 비워서 돌아갔어요', bye: '제자리로 돌아갔어요', seat: '친구에게 자리를 비켜 주고 돌아갔어요', rush: '몬스터 러시에는 다른 용병이 함께해서 돌아갔어요' }[why]; if (s && MERCS[i]) toast(`${mercName(i)}: ${s}`); });
  r.send('merc');
  // 고양이 이야기 (shared/tales.js · server/tales.js)
  r.onMessage('tale', (tl) => {
    const was = myTales;
    myTales = tl;
    talesIn = true;
    for (const [id, q] of Object.entries(tl.q)) { const st = TALE_BY_ID[id]?.steps[q[0]]; if (st && was.q[id] && q[0] > was.q[id][0]) toast(`「${taleTitle(id)}」 다음 할 일: ${taleStepText(st)}`); }
    taleT = 0;
    renderQuests();
  });
  r.onMessage('taleGot', ([id, xp, c]) => { toast(`「${taleTitle(id)}」 완료! 경험치 +${xp.toLocaleString()} · ${fmtC(c)}`); FX.burst('star', 24, me.x, 0.6, me.z, { spread: Math.PI, power: 1.5 }); });
  r.send('tale');
  r.onMessage('dailyGot', ([i, xp, c, it, m]) => { toast(`일일 퀘스트 보상: 경험치 +${xp} · ${fmtC(c)} · ${itemName(it)} ${m}개`); FX.burst('star', 24, me.x, 0.6, me.z, { spread: Math.PI, power: 1.5 }); });
  r.onMessage('dailyNo', (why) => toast(`${why}`));
  r.onMessage('homeMade', ([id, n, cost]) => toast(`${HOUSE_ITEMS[id]?.name ?? id} ${n}개를 만들었어요${cost ? ` (${fmtC(cost)})` : ''}`));
  r.onMessage('crafted', ([what, n]) => toast(`${CRAFT_BY_ID[what]?.name ?? what} ${n}개를 만들었어요`));
  r.onMessage('shakeRest', (min) => toast(min > 0 ? `이 나무는 3번 다 흔들었어요. 다른 나무를 흔들어 봐요 (${min}분 뒤 다시)` : '이 나무는 3번 다 흔들었어요. 다른 나무를 흔들어 봐요 (10분 뒤 다시)'));
  r.onMessage('woodRest', () => toast('이 나무의 목재는 다 얻었어요. 다른 나무를 찍어 봐요'));
  r.onMessage('netResult', (m) => {
    if (local.netCaught) { village.bugs.hide(local.netCaught, false); local.netCaught = null; } // 그물에 걸린 줄 알았는데 서버는 놓쳤다고
    if (m.full) toast(`가방이 꽉 찼어요. ${BAG_TIP}`);
    else if (m.scared) toast('앗, 놓쳤어요! 곤충이 놀라 날아갔어요');
    else if (m.near) toast('아까워요! 곤충을 바라보고 더 가까이에서 G를 눌러요');
  });
  setTimeout(() => { dropsReady = true; }, 300);

  // 낚시: 서버가 정한 물고기의 흐름(나타남·톡톡·덥석)을 받아 그림자를 찌로 데려온다 (어떤 물고기인지는 잡을 때까지 비밀)
  r.onMessage('fishOn', (o) => {
    const f = local.fishing;
    if (!f || f.id || !f.ambient || !me) return;
    const now = performance.now();
    Object.assign(f, { phase: 'wait', id: o.id, t0: now, nibbles: o.nibbles, bite: o.bite, next: 0 });
    // 이미 찌 쪽으로 오고 있는 물고기에 톡톡·덥석 때를 넣는다 (받은 때 기준)
    village.lure.setTimeline(o.nibbles.map((t) => now + t), now + o.bite);
  });
  r.onMessage('caught', ([sid, id]) => {
    const fish = FISH_BY_ID[id];
    const char = sid === r.sessionId ? me : others.get(sid)?.char;
    if (!fish || !char) return;
    showCatch(char, fishModel(fish));
    if (char !== me) return;
    if (fish.where === 'creek') { tutFlags.creekFish = true; renderTut(); } // 메인 퀘스트: 숲 샘 낚시
    const first = !announced.has(id) && (dex.get(id) ?? 0) <= 1; // 도감 갱신과 이 알림 중 무엇이 먼저 와도 처음 잡은 것만
    announced.add(id);
    endFishing(false);
    local.actLeft = 0; // 기다리던 자세를 끝내고 바로 낚아 올린다
    startAct(ANIM.FISH_CATCH);
    toast(`${eul(fish.name)} 낚았어요! ${stars(fish.rarity)} ${RARITY[fish.rarity].name}${first ? ' · 도감에 새로 등록!' : ''}`);
  });
  r.onMessage('escaped', (why) => {
    if (!local.fishing) return;
    endFishing(true);
    local.actLeft = 0;
    toast(why === 'full' ? `가방이 꽉 찼어요. ${BAG_TIP}`
      : why === 'early' ? '앗, 너무 빨랐어요! 물고기가 놀라 도망갔어요 (찌가 쏙 들어갈 때 G)'
        : '놓쳤어요… 찌가 쏙 들어가고 ❗가 뜨면 바로 G!');
  });

  // 서버가 이상한 이동이라고 판단하면 되돌림
  r.onMessage('unstuck', (left) => toast(left === 0 ? '🆘 가까운 빈 자리로 옮겼어요' : left < 0 ? '근처에 옮길 빈 자리가 없어요. 조금 걸어간 뒤 다시 해 봐요'
    : `끼임 탈출은 1분에 한 번만 돼요. ${left}초 뒤에 다시 해 봐요`));
  r.onMessage('salonFx', (sid) => { // 친구가 미용실에서 머리를 했다: 그 친구에게도 같은 효과
    const o = others.get(sid);
    if (!o) return;
    o.holdLook = true;
    salonFx(o.char, () => { o.holdLook = false; if (o.heldLook !== undefined) o.lookJob = o.char.lookSteps(parseLook(o.heldLook)); o.heldLook = undefined; });
  });
  r.onMessage('clothDone', ([id, wore, kept]) => {
    const c = CLOTH_BY_ID[id];
    if (!c) return;
    if (wore) delete clothTrying[c.slot]; // 입어 보던 것을 샀으니 이제 진짜로 입었다
    toast(`${eul(c.name)} 사서 바로 입었어요! ${kept ? '원래 입던 옷은 꾸미기(L) 옷장에 넣어 뒀어요' : '꾸미기(L) 옷장에서 언제든 갈아입을 수 있어요'}`);
    renderCloth();
  });
  r.onMessage('salonDone', (got) => {
    const look = parseLook(mergeLook(room?.state.players.get(room?.sessionId)?.look, got, true));
    local.salonFx = true;
    salonFx(me, () => { local.salonFx = false; setMyLook(look); salonQuiz.done(got); flashScreen(); toast(got.faceOnly ? '짜잔! 새 얼굴이 됐어요' : got.pick ? '짜잔! 고른 머리로 바뀌었어요' : '짜잔! 새 머리가 됐어요'); });
    const free = parseLook(mergeLook(lookEditor.look, look)); // 꾸미기 창(테스트 서버)도 같은 머리·얼굴로
    lookEditor.set(free);
    store.set(localStorage, 'look', JSON.stringify(free));
  });
  // 포탈로 나온 자리: 그 포탈을 등지고 서고, 카메라도 등 뒤에서 앞을 본다 (들판 포탈과 같게)
  const landAt = (x, z, rot, yaw = rot + Math.PI) => { me.setPose(x, z, rot); camTarget.set(x, 0, z); cam.yaw = camGoal.yaw = yaw; local.fpsPitch = 0; };
  const gateRot = (x, z, fb) => [...PORTALS, PLAY_PORTAL, ...DUNGEONS.map((_, k) => dgGateOf(k))].find((p) => Math.hypot(x - p.x, z - p.z) < PORTAL.arrive + 1.5)?.rot ?? fb; // 나온 자리 바로 뒤의 포탈
  r.onMessage('fix', ([x, z]) => {
    if (!me) return;
    if (local.revive) local.hurt = local.actLeft = 0; // 깨어나는 자리로 옮겨지며 바로 일어선다
    const nx = fromCm(x);
    const nz = fromCm(z);
    if (local.sitting && local.sitting.chair === undefined && Math.hypot(nx - me.x, nz - me.z) > 1.5) leaveSeat(); // 앉은 채 다른 곳으로 옮겨졌다 (그대로 두면 내 화면만 의자로 되돌아간다)
    const warp = inField(nx, nz) !== inField(me.x, me.z); // 포탈을 탔다
    const forestWarp = inForest(nx, nz) !== inForest(me.x, me.z); // 들판 ↔ 깊은 숲 포탈 (둘 다 들판 쪽이라 warp 로는 모른다)
    const swampWarp = inSwamp(nx, nz) !== inSwamp(me.x, me.z); // 들판 ↔ 안개 늪 포탈
    const desertWarp = inDesert(nx, nz) !== inDesert(me.x, me.z); // 들판 ↔ 사막 포탈
    const raidWarp = inRaid(nx, nz) !== inRaid(me.x, me.z); // 들판 ↔ 레이드 포탈 · 시간이 다 됨
    const dgWarp = inDungeon(nx, nz) !== inDungeon(me.x, me.z) || (inDungeon(nx, nz) && Math.hypot(nx - me.x, nz - me.z) > 6); // 던전 포탈 · 던전에서 쓰러져 입구로
    const raceWarp = inRace(nx, nz) !== inRace(me.x, me.z) || (inRace(nx, nz) && Math.hypot(nx - me.x, nz - me.z) > 6); // 놀이터 포탈 · 꽝 발판에서 퐁당 · 경주 끝
    const arenaWarp = inArena(nx, nz) !== inArena(me.x, me.z) || (inArena(nx, nz) && Math.hypot(nx - me.x, nz - me.z) > 3); // 놀이터 포탈 · 라운드 시작 자리로
    if (dgWarp) {
      if (local.fishing) stopFishing();
      const into = inDungeon(nx, nz);
      const DN = dgOf(dgSlot(into ? nx : me.x, into ? nz : me.z)); // 들어간·나온 던전
      landAt(nx, nz, into ? dgExitPortal(dgSlot(nx, nz)).rot : gateRot(nx, nz, me.targetRot), !into && DN.gate.front ? 0 : undefined);
      if (local.revive) toast('던전 입구에서 다시 깨어났어요! (경험치가 조금 줄었어요)');
      else toast(into ? `${DN.name}에 들어왔어요! 구역의 몬스터를 모두 쓰러뜨리면 다음 길이 열려요` : `${ro(DN.out)} 나왔어요!`);
      local.revive = false;
    } else if (arenaWarp) {
      if (local.fishing) stopFishing();
      if (inArena(me.x, me.z) && !inArena(nx, nz)) landAt(nx, nz, PLAY_PORTAL.rot); // 놀이터 포탈 앞으로 나옴
      else { me.setPose(nx, nz, me.targetRot); camTarget.set(nx, 0, nz); }
      if (inArena(nx, nz) !== inArena(me.x, me.z)) toast(inArena(nx, nz) ? '활쏘기 대결장에 왔어요!' : '마을 광장으로 돌아왔어요!');
    } else if (raceWarp) {
      if (local.fishing) stopFishing();
      if (inRace(me.x, me.z) && !inRace(nx, nz)) landAt(nx, nz, PLAY_PORTAL.rot); // 놀이터 포탈 앞으로 나옴
      else { me.setPose(nx, nz, inRace(nx, nz) ? 0 : me.targetRot); camTarget.set(nx, 0, nz); }
      if (inRace(nx, nz) !== inRace(me.x, me.z)) toast(inRace(nx, nz) ? '장애물 달리기 대기실에 왔어요!' : '마을 광장으로 돌아왔어요!');
    } else if (inAbyss(nx, nz) !== inAbyss(me.x, me.z) || (inAbyss(nx, nz) && Math.hypot(nx - me.x, nz - me.z) > 6)) { // 지하 던전에 들어감 · 한 층 내려감 · 나옴 (광장으로)
      if (local.fishing) stopFishing();
      landAt(nx, nz, inAbyss(nx, nz) ? abyss.arriveRot() : RUSH_PORTAL.rot);
      showMap(inField(nx, nz));
    } else if (inRush(nx, nz) !== inRush(me.x, me.z)) { // 몬스터 러시 야영지에 들어감 (광장 포탈) · 나옴 (광장으로)
      if (local.fishing) stopFishing();
      const into = inRush(nx, nz);
      landAt(nx, nz, into ? RUSH_EXIT.rot : RUSH_PORTAL.rot);
      showMap(inField(nx, nz));
      if (!into && !local.revive) toast('마을 광장으로 돌아왔어요!');
    } else if (raidWarp) { // 레이드 참가 (마을·들판·숲·늪 어디서든) · 나가기 (마을 광장으로)
      if (local.fishing) stopFishing();
      const into = inRaid(nx, nz);
      landAt(nx, nz, into ? RAID_EXIT.rot : PORTALS[0].rot);
      showMap(inField(nx, nz));
      raidPop.classList.add('hidden');
      if (into) toast('레이드에 왔어요! 바닥에 빨간 예고가 차오르면 피해요. 반 친구들과 함께 보스 체력을 깎아요 (ESC: 나가기)', 4000);
      else if (!local.revive) toast('마을 광장으로 돌아왔어요!');
    } else if (forestWarp && !warp) {
      if (local.fishing) stopFishing();
      const into = inForest(nx, nz);
      landAt(nx, nz, (into ? FOREST_GATE : PORTALS[FOREST_GATE.to]).rot);
      if (!local.revive) toast(into ? '깊은 숲에 왔어요! 흙길을 벗어나면 지도가 안 보여요. 안쪽일수록 어둡고 몬스터가 세요' : '들판에 왔어요!');
    } else if (swampWarp && !warp) {
      if (local.fishing) stopFishing();
      const into = inSwamp(nx, nz);
      landAt(nx, nz, (into ? SWAMP_GATE : PORTALS[SWAMP_GATE.to]).rot);
      if (!local.revive) toast(into ? '안개 늪에 왔어요! 진흙물에서는 걷기·공격·스킬이 느려져요. 깊은 물길은 나무 다리로 건너요' : '들판에 왔어요!');
    } else if (desertWarp && !warp) {
      if (local.fishing) stopFishing();
      const into = inDesert(nx, nz);
      landAt(nx, nz, (into ? DESERT_GATE : PORTALS[DESERT_GATE.to]).rot);
      if (!local.revive) toast(into ? '사막에 왔어요! 아주 넓으니 다져진 길과 바위 아치를 따라가요' : '들판에 왔어요!');
    } else if (onDesert && inDesert(nx, nz) && !onDungeon && Math.hypot(nx - me.x, nz - me.z) > 20) { // 이정표로 다른 오아시스에 (또는 입구에서 깨어남): 카메라도 바로
      if (local.fishing) stopFishing();
      landAt(nx, nz, 0, 0);
      const k = local.revive ? -1 : stopNear(nx, nz);
      if (k >= 0) toast(`${STOPS[k].name}에 왔어요!`);
    } else if (warp) {
      const to = PORTALS.find((p) => !p.gone && Math.hypot(nx - p.x, nz - p.z) < PORTAL.arrive + 1.5) ?? PORTALS[inField(nx, nz) ? 1 : 0]; // 나온 자리 바로 뒤의 포탈 (마을 ↔ 들판·깊은 숲·안개 늪·사막)
      if (local.fishing) stopFishing();
      landAt(nx, nz, to.rot); // 카메라도 바로 옮긴다 (멀리서 미끄러져 오지 않게)
      showMap(inField(nx, nz));
      if (!local.revive) toast(inForest(nx, nz) ? '깊은 숲에 왔어요! 흙길을 벗어나면 지도가 안 보여요. 안쪽일수록 어둡고 몬스터가 세요'
        : inSwamp(nx, nz) ? '안개 늪에 왔어요! 진흙물에서는 걷기·공격·스킬이 느려져요. 깊은 물길은 나무 다리로 건너요'
        : inDesert(nx, nz) ? '사막에 왔어요! 아주 넓으니 다져진 길과 바위 아치를 따라가요'
        : inMount(nx, nz) ? '눈꽃 설산에 왔어요! 눈길과 주황 깃대를 따라 꼭대기까지 올라가요'
        : inField(nx, nz) ? '들판에 왔어요!' : '마을에 왔어요!');
    } else if (roomAt(nx, nz) !== roomAt(me.x, me.z)) { // 집 문으로 들어가고 나옴
      if (local.fishing) stopFishing();
      const lot = roomAt(nx, nz);
      const fromV = visitOf(roomAt(me.x, me.z));
      me.setPose(nx, nz, lot ? Math.PI : me.targetRot); // 들어갈 때: 문(+z 벽)에서 안쪽(-z)을 본다
      if (lot) { cam.yaw = camGoal.yaw = 0; local.fpsPitch = 0; } // 카메라도 등 뒤에서 안쪽을 보게
      camTarget.set(nx, 0, nz);
      if (lot && !visitOf(lot)) { tutFlags.homeIn = true; renderTut(); }
      toast(lot === SALON_LOT ? '미용실에 들어왔어요! 의자 앞에서 X로 앉으면 머리·얼굴을 바꿀 수 있어요' : lot === CLOTHES_LOT ? '옷가게에 들어왔어요! 마네킹 앞에서 X로 옷을 보고, 오른쪽 뒤 피팅룸에서 입어 봐요' : lot === SMITHY_LOT ? '작업장에 들어왔어요! 안쪽 장인 작업대 앞에서 X로 도구·무기를 만들어요' : lot === SHOP_LOT ? '상점에 들어왔어요! 오른쪽 무인 계산대 앞에서 X로 사고팔아요' : lot === WORKSHOP_LOT ? '가구 공방에 들어왔어요! 안쪽 공방 작업대 앞에서 X로 가구·벽지·바닥을 만들어요' : lot === HALL_LOT ? '마을회관에 들어왔어요! 마을 일을 돌보는 곳이에요' : lot === RANCH_LOT ? '사육장 관리소에 들어왔어요! 안쪽 장부 계산대에서 X로 몬스터를 맡겨요' : lot === ORCHARD_LOT ? '과수원 관리소에 들어왔어요! 안쪽 저울 계산대에서 X로 과수원 장부를 봐요' : lot === FLOWER_LOT ? '꽃집에 들어왔어요! 계산대 앞에서 X로 꽃씨를 사고팔아요' : lot === PHARM_LOT ? '약국에 들어왔어요! 안쪽 계산대 앞에서 X로 물약을 달여요' : lot === TRAIN_LOT ? '훈련소에 들어왔어요! 안쪽 접수대 앞에서 X로 직업·스킬 퀘스트를 받아요' : lot === MAGIC_LOT ? '마법탑에 들어왔어요! 안쪽 부여대 앞에서 X로 무기에 속성을, 방어구에 내성을 부여해요' : lot === MERC_LOT ? '용병 사무소에 들어왔어요! 책상 앞에서 X로 함께 싸울 용병을 보고, 용병에게 H로 말을 걸어 의뢰를 받아요' : lot === GACHA_LOT ? '가차샵에 들어왔어요! 양쪽 인형뽑기 기계 앞에서 X로 한 판 해요' : lot === CAFE_LOT ? '카페에 들어왔어요! 계산대에서 X로 주문하고, 빈 의자에 X로 앉아 쉬어요' : lot === FORGE_LOT ? '제련소에 들어왔어요! 안쪽 제련대 앞에서 X로 무기·도구를 고치고 강화해요' : lot === GALLERY_LOT ? '미술관에 들어왔어요! 가운데 이젤 앞에서 X로 그림을 그리거나 사진을 올려 벽에 걸고, 액자 앞에서 X로 크게 봐요' : lot === MUSEUM_LOT ? '박물관에 들어왔어요! 안내 데스크의 나비에게 X로 잡은 생물을 기증하고, 벽 문으로 전시관을 구경해요' : fromV ? `${VISITS[fromV].name}에서 나왔어요` : lot ? `${lot === myLot ? '우리' : `${homeList.get(lot)?.name ?? ''} 친구`} 집에 들어왔어요! 문 앞에서 X로 나가요` : '밖으로 나왔어요');
    } else if (roomAt(nx, nz) && roomFloor(nx, nz) !== roomFloor(me.x, me.z)) { // 같은 집 안 계단·방 문: 그 방으로 화면을 바로 바꾼다 (카메라가 빈 곳을 미끄러져 가지 않게)
      const fl = roomFloor(nx, nz);
      me.setPose(nx, nz, me.targetRot);
      me.climbY = null; // 계단 꼭대기 높이에서 2층 마루로 바로 (스르르 가라앉지 않게) · 내려오면 그 계단 단 높이로 바로
      camTarget.set(nx, 0, nz);
      showRoom(roomAt(nx, nz), fl);
      toast(roomAt(nx, nz) === MUSEUM_LOT ? `🏛️ ${MUSEUM_ROOMS[fl].name}에 왔어요` : fl === 1 ? '🪜 2층에 올라왔어요' : roomFloor(me.x, me.z) === 1 ? '🪜 1층으로 내려왔어요' : `🚪 ${FLOOR_NAMES[fl] === '1층' ? '거실' : FLOOR_NAMES[fl]}에 왔어요`);
    } else me.setPose(nx, nz, me.targetRot);
    if (local.revive) toast(inRush(nx, nz) ? '야영지 쉼터에서 다시 일어났어요!' : '마을에서 다시 깨어났어요! (경험치가 조금 줄었어요)');
    local.revive = false;
    local.last = null;
  });

  r.onLeave((code) => {
    room = null;
    if (code === 1000 || code === 4000) return; // 스스로 나간 경우
    // 같은 학생이 다른 기기·새 탭으로 들어옴: 여기서 다시 들어가면 저쪽이 밀려나므로 저절로 다시 붙지 않는다
    if (code === 4001) { backToJoin('다른 기기나 새 창에서 같은 이름으로 들어왔어요. 그래서 여기서는 나왔어요', false); return; }
    tryReconnect();
  });
}

// 한 번 들어온 탭은 새로고침하거나 서버가 다시 켜져도 입장 화면 없이 그대로 돌아온다 (클래스 아레나처럼).
// 1) 원래 자리가 아직 남아 있으면(와이파이가 잠깐 끊김·새로고침) 그 자리로 다시 접속
// 2) 서버가 다시 켜져 자리가 없어졌으면, 기억해 둔 이름·색·외형·위치로 새로 들어간다
// 3) 둘 다 안 되면(서버가 켜지는 중·인터넷 끊김) 2초마다 다시 해 본다
function joinVillage(spot = null) {
  return client.joinOrCreate('village', { ...join.options(), color: chosenColor, look: lookEditor.look, ...(spot ? { spot } : {}) });
}
// 다시 해 봐도 소용없는 입장 실패: 개인 코드가 바뀜·학급이 없어짐 (서버 ServerError 4003·4004)
const NO_RETRY = new Set([4003, 4004]);
function savedSpot() {
  try { return JSON.parse(store.get(sessionStorage, 'spot') ?? 'null'); } catch { return null; }
}
// 돌아오기: 다시 접속했으면 'back', 새로 들어갔으면 'rejoined'
async function resume() {
  input.enable(false);
  // 바로 돌아오면(새로고침) "연결이 끊겼어요" 안내는 띄우지 않는다
  const notice = setTimeout(() => ui.reconnect.classList.remove('hidden'), 800);
  try {
    return await retryResume();
  } finally {
    clearTimeout(notice);
  }
}
async function retryResume() {
  for (;;) {
    const token = store.get(sessionStorage, 'reconnect');
    if (token) {
      try {
        const r = await client.reconnect(token);
        clearPlayers(true);
        attach(r);
        return 'back';
      } catch { /* 자리가 없어졌거나 아직 연결이 안 됨 */ }
    }
    try {
      const r = await joinVillage(savedSpot());
      clearPlayers(true); // 새로 고치지 않고 이어 할 수 있으니 캐릭터는 남겨 두고 다시 쓴다
      attach(r);
      return 'rejoined';
    } catch (err) {
      if (NO_RETRY.has(err?.code)) return 'denied';
      await new Promise((ok) => setTimeout(ok, 2000));
    }
  }
}
function resumed() {
  ui.reconnect.classList.add('hidden');
  enterGame();
}

// 들어갈 수 없게 됨: 입장 화면을 다시 보여 준다
function backToJoin(message, forget) {
  store.del(sessionStorage, 'joined');
  store.del(sessionStorage, 'reconnect');
  ui.reconnect.classList.add('hidden');
  input.enable(false);
  ui.join.classList.remove('hidden');
  if (forget) join.forget(message); else join.bumped(message);
}
// 새로 들어가면 서버가 잊는 일을 하던 중인지: 이때는 화면만 이어지면 서버와 어긋나므로 새로 고친다
const midway = () => onDungeon || onRaid || onRush || onAbyss || onRace || onArena || isDown() || !!(local.sitting || local.fishing || local.talk || local.fitting);
async function tryReconnect() {
  const busy = midway(); // 끊긴 순간에
  const how = await resume();
  if (how === 'denied') { backToJoin('개인 코드가 바뀌었거나 학급이 없어졌어요. 선생님께 확인하고 다시 넣어 주세요', true); return; }
  // 새로 들어갔다 = 오래 끊겼거나(기기 잠듦) 서버가 다시 켜졌다: 새 버전이 올라왔을 때만 화면도 새로 불러 새 코드를 받는다
  // (방금 잡은 자리로 곧바로 다시 접속하고, 위치·카메라는 기억해 둔 그대로라 화면이 그대로 이어진다).
  // 버전이 같으면 로딩을 또 기다리지 않게 그대로 이어 한다 (2026-12-24 테스트판2 기록: 버전이 그대로인데 돌아올 때마다 새로 고침)
  if (how === 'rejoined') {
    const r = room;
    const why = busy ? 'midway' : (await newVersion()) ? 'reload' : '';
    if (room !== r) return; // 알아보는 사이 또 끊김: 새로 시작한 돌아오기가 맡는다
    if (why) { byeWhy = why; location.reload(); return; }
  }
  resumed();
}

// 메뉴 그림: 키 설정 창의 그림과 같은 것 (단축키가 없는 셋은 따로)
for (const b of document.querySelectorAll('#menu-list > button, #menu-list summary')) b.insertAdjacentHTML('afterbegin', { 'title-btn': ICO.trophy, 'mail-btn': ei('📮'), 'keyset-btn': ICO.keyboard, 'quality-btn': ICO.sparkles }[b.id] ?? BIND_ACTIONS[b.querySelector('kbd').dataset.bind][0]);
$id('raid-btn').insertAdjacentHTML('afterbegin', ei('🔥'));
// 오른쪽 메뉴: ☰ 누르면 펼치고, 안의 버튼을 누르면 접는다 (열린 창이 목록에 가리지 않게)
$id('menu-btn').addEventListener('click', () => {
  const open = $id('menu').classList.toggle('open');
  $id('menu-btn').setAttribute('aria-expanded', open);
});
for (const d of document.querySelectorAll('#menu-list details')) d.addEventListener('toggle', () => {
  if (d.open) for (const o of document.querySelectorAll('#menu-list details')) if (o !== d) o.open = false;
});
$id('menu-list').addEventListener('click', (e) => {
  if (!e.target.closest('button')) return;
  $id('menu').classList.remove('open');
  $id('menu-btn').setAttribute('aria-expanded', false);
});

// 키 설정 창 (메뉴): 바꾼 키는 메뉴 · 조작키 목록 · 스킬 칸 글자에 바로 보인다
const keyset = createKeyset($id('keyset-panel'));
$id('keyset-btn').addEventListener('click', () => keyset.toggle());
function showKeyLabels() {
  for (const el of document.querySelectorAll('[data-bind]')) { const k = keyLabel(el.dataset.bind); el.textContent = k ?? (el.tagName === 'KBD' ? '' : '—'); el.hidden = !k && el.tagName === 'KBD'; }
  $id('keys-skill').innerHTML = `${[0, 1, 2, 3].map(slotLabel).join(' ')}<br>${[4, 5, 6, 7].map(slotLabel).join(' ')}`;
  showCombatBtns();
  renderSkills();
  lifeShown = null; ui.pickBtn.dataset.label = ''; // 생활·줍기 단추 글도 다음 그림에서 새 키로
  for (const b of document.querySelectorAll('#talk-btn > span, [data-key="KeyV"] > span')) b.textContent = b.dataset.text ??= b.textContent; // 이야기·시점 단추: 처음 글을 다시 넣으면 watchKeyText 가 새 키로 바꾼다
}
showKeyLabels();
onBindsChange(showKeyLabels);
// 알림·튜토리얼 카드·창·행동 단추 글 속 단축키 (채팅·키 설정 창·조작키 목록은 빼고)
watchKeyText(['toast', 'actions', 'tutorial', 'inv-panel', 'dex-panel', 'build-panel', 'shop-panel', 'info-panel', 'skill-panel', 'quest-panel', 'daily-pop', 'daily-panel', 'raid-pop', 'equip-panel', 'party-panel', 'look-panel', 'salon-panel', 'cloth-panel'].map($id));

function enterGame() {
  ui.join.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  ui.actions.classList.remove('hidden');
  ui.invBtn.classList.remove('hidden');
  $id('menu').classList.remove('hidden');
  $id('dex-btn').classList.remove('hidden');
  $id('info-btn').classList.remove('hidden');
  $id('skills-btn').classList.remove('hidden');
  $id('quest-btn').classList.remove('hidden');
  $id('equip-btn').classList.remove('hidden');
  $id('party-btn').classList.remove('hidden');
  $id('chat').classList.remove('hidden');
  $id('unstuck-btn').classList.remove('hidden');
  $id('keyset-btn').classList.remove('hidden');
  $id('mail-btn').classList.remove('hidden');
  $id('title-btn').classList.remove('hidden');
  ui.quick.classList.remove('hidden');
  $id('minimap').classList.remove('hidden');
  $id('map-size').classList.remove('hidden');
  input.enable(true);
}

ui.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  ui.joinBtn.disabled = true;
  try {
    if (!(await join.ready())) return;
    store.set(localStorage, 'color', String(chosenColor));
    store.del(sessionStorage, 'spot'); // 입장 화면에서 새로 들어가면 광장에서 시작
    coverUntilMe();
    const r = await joinVillage();
    attach(r);
    store.set(sessionStorage, 'joined', '1');
    enterGame();
  } catch (err) {
    console.error(err);
    uncover();
    ui.error.textContent = NO_RETRY.has(err?.code) ? err.message : '마을에 연결하지 못했어요. 잠시 뒤에 다시 해 보거나 선생님께 알려 주세요.';
  } finally {
    ui.joinBtn.disabled = false;
  }
});

// 화면을 닫거나 다른 곳으로 갈 때: 서버에 알려 내 캐릭터가 오래 남아 있지 않게 (새로고침이면 곧바로 돌아온다)
// 까닭(byeWhy)도 함께 보내 서버 기록에서 학생이 직접 새로 고친 것과 화면이 스스로 새로 고친 것을 가른다 (없으면 학생이 직접)
let byeWhy = '';
// 대결장에서 탭을 닫으려 하면 묻는다: 앉기(Ctrl)를 누른 채 W 를 누르면 브라우저가 Ctrl+W 로 탭을 닫는데, 웹 페이지는 이 단축키를 막을 수 없다
addEventListener('beforeunload', (e) => { if (onArena && !byeWhy) { e.preventDefault(); e.returnValue = ''; } });
addEventListener('pagehide', () => { try { room?.send('bye', byeWhy); } catch { /* 이미 끊김 */ } });

// 새로고침·화면 꺼짐·서버 재시작 뒤에는 입장 화면 없이 자동으로 원래 자리로 돌아감 (이 탭에서 한 번 들어왔으면)
// (새로고침 때는 위에서 자리를 비우므로, 기억해 둔 이름·외형·위치로 새로 들어간다)
let autoResume = false; // 자동으로 돌아오는 중: 로딩 화면을 내 캐릭터가 나올 때까지 둔다
if (store.get(sessionStorage, 'joined') && join.canResume()) {
  ui.join.classList.add('hidden');
  autoResume = true;
  resume().then((how) => (how === 'denied' ? (autoResume = false, backToJoin('개인 코드가 바뀌었거나 학급이 없어졌어요. 선생님께 확인하고 다시 넣어 주세요', true)) : resumed()));
} else loadDone('join'); // 돌아갈 곳이 없어 입장 화면이 뜬다: 로딩 막대가 접속을 기다리지 않게 (boot.js 가 넣어 둔 몫)

// ── 내 캐릭터 움직이기 ──
// 활 조준·지팡이 기 모으기: 방향키를 누르면 그쪽으로 BOW_AIM_TURN 빠르기로 천천히 돌아선다 (걷지는 않는다)
function aimTurn(inp, dt, rate = BOW_AIM_TURN) {
  if (local.hurt > 0 || inp.mag <= 0) return;
  const want = Math.atan2(inp.x * Math.cos(moveYaw()) + inp.z * Math.sin(moveYaw()), -inp.x * Math.sin(moveYaw()) + inp.z * Math.cos(moveYaw()));
  const diff = Math.atan2(Math.sin(want - me.targetRot), Math.cos(want - me.targetRot)); // -π~π 사이로 줄인 남은 각도
  const step = rate * dt;
  me.setPose(me.x, me.z, me.targetRot + THREE.MathUtils.clamp(diff, -step, step));
}
function updateMe(dt) {
  input.setNoRun(!onArena && !onRace && canTeleport(myJob, myJ2)); // 마법사 2차 전직: 달리지 못한다 (텔레포트로 다닌다). 대결장·경주장은 모두 같게
  const inp = input.read();
  if (onRace && race.stunned()) { // 경주장: 장애물에 맞아 밀려나는 동안은 못 움직인다 (구르기·달려드는 공격도 끊긴다)
    inp.mag = 0;
    local.dodge = Math.min(local.dodge, 0);
    if (ATTACKS.has(local.act) && !AIRBORNE.has(local.act)) local.actLeft = 0;
  }
  if (inp.mag === 0) local.goArmed = true; // 집 안 계단·방 문: 방향키를 떼면 다시 밀어 건너갈 수 있다
  // 대결장: 발 높이보다 낮은 짚단·망루는 넘어간다 (shared/duel.js). 점프 중 발 높이는 뛴 자리 높이 + 포물선 (공중에서 짚단에 닿아도 더 오르지 않는다)
  const lift = jumpLift();
  if (!lift) local.jumpFrom = null;
  else local.jumpFrom ??= climbHeight(me?.x ?? 0, me?.z ?? 0);
  CLIMB.feet = onArena && me ? (lift ? Math.max(climbHeight(me.x, me.z), local.jumpFrom + lift) : climbHeight(me.x, me.z)) : null;
  let anim = ANIM.IDLE;
  // 대결장 앉기: Ctrl 을 꾹 누르는 동안 (떠 있을 때·맞는 중에는 안 됨). 느리게 걷고 달리지 못하며, 눈높이·몸이 낮아진다
  local.crouch = fpsOn() && input.holding('crouch') && !inAir() && local.hurt <= 0;
  if (local.hurt > 0) local.hurt -= dt;
  if (stunnedMe()) local.hurt = Math.max(local.hurt, (local.stunUntil - performance.now()) / 1000); // 기절 중에 맞아 움찔해도(ouch) 기절은 끝까지
  if (isDown()) { local.act = ANIM.FAINT; local.actLeft = local.hurt = Math.max(local.hurt, 0.5); } // 쓰러짐: 5초를 다 셀 때까지 누워 있는다
  updateStats(dt);
  updateSkills(dt);
  local.attackHeld = input.holding('attack') ? (local.attackHeld ?? 0) + dt : 0; // 공격 키를 떼지 않고 계속 누른 시간 (대검 기 모은 3타)
  if (STRIKE_CHARGE[local.act] && local.actLeft > 0 && !local.charged && actTime(local.act) - local.actLeft >= STRIKE_CHARGE[local.act].at) { local.charged = true; chargeFx(me, local.act); }
  const C2 = STRIKE_CHARGE[local.act]?.stage2; // 차지샷 2단계: 더 큰 기 모으기
  if (C2 && local.actLeft > 0 && !local.charged2 && actTime(local.act) - local.actLeft >= C2.at) { local.charged2 = true; chargeFx(me, local.act, C2); }
  local.dodge -= dt; // 0 아래로 내려간 만큼이 쿨타임이 지난 시간
  if (local.camel && (local.actLeft > 0 || local.hurt > 0 || local.push || local.slip || local.fishing || local.cuffed || !onDesert || onDungeon)) camelOff();
  if (local.sled && (local.actLeft > 0 || local.hurt > 0 || local.push || local.slip || local.fishing || local.cuffed || !onMount || onDungeon)) sledOff(); // 썰매도 같다 // 공격·점프 같은 동작을 하거나 맞으면 낙타에서 내린다
  if (local.talk) { // 고양이와 이야기하는 동안: 마주 보고 서서 듣는다 (말하는 중이면 끄덕임)
    if (local.hurt > 0 || local.push || local.cuffed || (local.talk.merc >= 0 || local.talk.stop >= 0 ? Math.hypot(local.talk.char.x - me.x, local.talk.char.z - me.z) : catNpcs.apart(local.talk.cat, me.x, me.z)) > TALK_AWAY) talk.end();
    else {
      if (local.talk.cat >= 0 && (local.talk.hold -= dt) <= 0) { local.talk.hold = 4; room?.send('catGreet', [local.talk.cat, 'hold']); }
      const a = talk.typing && !(local.talk.stop >= 0) ? ANIM.NOD : ANIM.IDLE;
      local.act = a;
      local.actLeft = 0;
      me.setAnim(a);
      sendMove(a, dt);
      return;
    }
  }
  if (local.cuffed) { // 수갑: 움직이지도, 공격·생활 행동도 못 하고 손을 모은 채 서 있는다
    if (local.fishing) stopFishing();
    local.dodge = Math.min(local.dodge, 0);
    local.netStep = null;
    local.diveQueued = false;
    local.act = ANIM.CUFFED;
    local.actLeft = 0;
    me.setAnim(ANIM.CUFFED);
    sendMove(ANIM.CUFFED, dt);
    return;
  }
  // 피팅룸을 쓰는 동안: 거울을 보고 가만히 서 있는다 (나가기는 창의 버튼 · Esc)
  if (local.fitting) {
    me.setPose(FIT_AT[0], FIT_AT[1], Math.PI);
    local.act = ANIM.IDLE;
    local.actLeft = 0;
    me.setAnim(ANIM.IDLE);
    sendMove(ANIM.IDLE, dt);
    return;
  }
  // 밑동에 앉아 있는 동안: 가만히 앉아 있고, 방향키·점프를 누르거나 밑동이 없어지면 일어난다
  if (local.sitting) {
    const st = local.sitting;
    if (inp.mag === 0) st.armed = true;
    if ((st.armed && inp.mag > 0) || (st.chair === undefined && st.seat === undefined && st.hall === undefined && st.cafe === undefined && (!TREES_DOWN.has(st.i) || STUMPS_GONE.has(st.i))) || (st.hall !== undefined && inRoom !== HALL_LOT) || (st.cafe !== undefined && inRoom !== (CAFE_SEATS[st.cafe].out ? 0 : CAFE_LOT)) || (st.seat !== undefined && !villageBuild?.decor?.[st.seat.split(':')[0]]) || (st.chair !== undefined && inRoom !== SALON_LOT)) standUp();
    else {
      st.t += dt;
      const k = THREE.MathUtils.smoothstep(Math.min(1, st.t / SIT_TIME), 0, 1); // 밑동 위로 천천히 옮겨 앉음
      me.setPose(st.from[0] + (st.to[0] - st.from[0]) * k, st.from[1] + (st.to[1] - st.from[1]) * k, st.rot);
      const sa = st.t < SIT_DOWN_TIME ? ANIM.SIT_DOWN : st.cafe !== undefined ? cafeSitAnim(st.t - SIT_DOWN_TIME) : ANIM.SIT; // 털썩 앉은 뒤 걸터앉은 자세로 (카페에서 시킨 것이 남았으면 먹고 마시며)
      if (st.chair === undefined) { // X 단추: 일어나기
        const label = `${st.cafe !== undefined ? ICO.cafe : ICO.chair}<span>X 일어나기</span>`;
        ui.pickBtn.classList.remove('hidden');
        if (ui.pickBtn.dataset.label !== label) { ui.pickBtn.dataset.label = label; ui.pickBtn.innerHTML = label; }
      }
      local.act = sa;
      local.actLeft = 0;
      me.setAnim(sa);
      sendMove(sa, dt);
      return;
    }
  }
  // 앉지 않았는데 미용실 의자 안에 있으면 (앉은 채 다시 들어옴 등) 의자 뒤로 한 걸음 빼 준다 (의자는 막힌 곳)
  if (inRoom === SALON_LOT && !local.sitting) {
    const c = salonChairNear(me.x, me.z, SALON_CHAIR_R + PLAYER_RADIUS - 0.1);
    if (c >= 0) me.setPose(SALON_CHAIRS[c][0] - 0.7, SALON_CHAIRS[c][1], me.targetRot);
  }
  // 마을회관도: 앉지 않았는데 의자·소파 자리 위에 있으면 (앉은 채 다시 들어옴 등) 자리 앞으로 (의자는 막힌 곳)
  if (inRoom === HALL_LOT && !local.sitting) {
    const c = hallSeatNear(me.x, me.z, 0.3, new Set(), false);
    if (c >= 0) me.setPose(...hallSeatOut(c), me.targetRot);
  }
  // 잠자리채: 휘두르기 전에 곤충과의 거리를 맞추는 한 발
  if (local.netStep?.left > 0) {
    const step = Math.min(local.netStep.left, local.netStep.speed * dt);
    local.netStep.left -= step;
    const r = local.netStep.rot;
    const [nx, nz] = resolveMove(me.x, me.z, me.x + Math.sin(r) * step, me.z + Math.cos(r) * step, blockers(false, false));
    me.setPose(nx, nz, me.targetRot);
  }
  iceStep(dt); // 설산 얼음판: 지난 장면에 걸은 만큼을 보고 밀림을 더한다
  if (local.slip) slipStep(dt); // 어쌔신: 몬스터 등 뒤로 미끄러져 가는 중
  if (local.push) { // 파동에 밀려나는 동안: 방향키가 듣지 않고 바깥쪽으로 쭉 미끄러짐 (처음 빠르고 점점 느려짐)
    const p = local.push;
    const k0 = 1 - (1 - Math.min(1, p.t / PUSH_TIME)) ** 2;
    p.t += dt;
    const k1 = 1 - (1 - Math.min(1, p.t / PUSH_TIME)) ** 2;
    const step = (k1 - k0) * p.dist;
    const extra = blockers(true, false);
    const [nx, nz] = resolveMove(me.x, me.z, me.x + Math.sin(p.rot) * step, me.z + Math.cos(p.rot) * step, extra);
    me.setPose(nx, nz, me.targetRot);
    if (p.t >= PUSH_TIME) local.push = null;
  } else
  if (local.dodge > 0) {
    const extra = blockers(true, true);
    const step = (local.dodgeSpeed ?? DODGE.speed) * dt;
    const [nx, nz] = resolveMove(me.x, me.z, me.x + Math.sin(local.dodgeRot) * step, me.z + Math.cos(local.dodgeRot) * step, extra);
    me.setPose(nx, nz, local.dodgeRot);
  } else
  // 공격하는 동안은 방향키로 움직이지 못한다. 동작이 스스로 나아가는 만큼만 보는 쪽으로 움직인다:
  // 대시 공격은 뛰어들었다가 내리친 뒤 멈추고, 목검 찌르기와 더블 점프 내리찍기는 정해진 구간에만 살짝 나아간다
  if (ATTACKS.has(local.act) && local.actLeft > 0) {
    const sec = actTime(local.act) - local.actLeft;
    const glide = ([s0, s1], top) => (sec > s0 && sec < s1 ? top * Math.sin(Math.PI * (sec - s0) / (s1 - s0)) : 0);
    let speed = 0;
    // 땅에서 이어 치는 타: 휘두르는 중에도 방향키를 누른 쪽으로 부드럽게 돌아선다 (반 바퀴에 약 0.4초)
    if (NEXT_SWING[local.act]) aimTurn(inp, dt, SWING_TURN);
    let moveRot = me.targetRot; // 나아가는 쪽 (보통은 보는 쪽)
    if (local.act === ANIM.SMASH_DASH || local.act === ANIM.SLASH_DASH || local.act === ANIM.GREAT_DASH || local.act === ANIM.TWIN_DASH || local.act === ANIM.HEAL_DASH) speed = DASH_SPEED * (1 - THREE.MathUtils.smoothstep(sec / (local.act === ANIM.GREAT_DASH ? GREAT_DASH.keyed : actTime(local.act)), 0.35, 0.6)); // 대검은 돌아가는 길만 늘였으니 키 길이로 잰다 (뛰어드는 거리는 그대로)
    else if (local.act === ANIM.DAGGER_DASH) speed = DASH_SPEED * 1.1 * DASH_RATE * (1 - THREE.MathUtils.smoothstep(sec * DASH_RATE, 0.33, 0.43)); // 벨 때까지 빠르게 달려든다 (빨라진 만큼 더 빨리 달려 거리는 그대로)
    else if (local.act === ANIM.NINJA_DIVE) {
      // 닌자 트리플 점프 공격: 잠깐 떠 있다가 순식간에 대각선으로 내려가며 벤다 → 착지하면 조금 미끄러지다 멈춘다
      const D = JOB2.ninja.dive, t = sec - (local.diveFrom ?? 0.2) - D.raise;
      speed = t < 0 ? 0 : t < D.time ? D.dash / D.time : D.dash / D.time * 0.25 * (1 - THREE.MathUtils.smoothstep(t, D.time, D.time + 0.12));
    }
    else if (DIVES.has(local.act)) {
      // 앞 아래로 빠르게 내려가며 벤다 → 착지하면 조금 미끄러지다 멈춘다
      const t = (sec - (local.diveFrom ?? 0.2) - DIVE.raise) * DIVE.rate; // 내려가기 시작한 뒤 동작 안의 시각. 치켜드는 동안(t < 0)은 제자리에 떠 있다
      // 빨라진 만큼 더 빨리 내려가 거리는 그대로 (가장 빠를 때 0.1초에 1.26m: 서버 이동 검사 1.3m 안쪽)
      speed = DIVE.rate * (t < 0 ? 0 : t < DIVE.time ? DIVE_SPEED : DIVE_SPEED * 0.4 * (1 - THREE.MathUtils.smoothstep(t, DIVE.time, DIVE.time + 0.15)));
    }
    else if (local.act === ANIM.MACE_SLAM) speed = glide(MACE_LEAP, SKILLS.maceSlam.dist * Math.PI / (2 * (MACE_LEAP[1] - MACE_LEAP[0]))); // 심판의 일격: 뛰어올라 dist m
    else if (local.act === ANIM.GREAT_CRASH) { // 파쇄참: 뛰어올라 3m, 앞에 몬스터가 있으면 그 앞까지만 (기를 모으는 동안 겨눈 쪽으로 계속 다시 잰다)
      if (sec <= GREAT_CRASH.leap[0]) local.crashDist = crashLeap(me.x, me.z, me.targetRot, hereMonsters().filter((m) => m.hp > 0 && !m.gone).map((m) => ({ x: m.root.position.x, z: m.root.position.z, r: monRadius(m) })));
      speed = glide(GREAT_CRASH.leap, (local.crashDist ?? SKILLS.greatCrash.dist) * Math.PI / (2 * (GREAT_CRASH.leap[1] - GREAT_CRASH.leap[0])));
    }
    else if (local.act === ANIM.MACE_RUSH) { speed = maceRushSpeed(sec); aimTurn(inp, dt, SWING_TURN * 0.4); } // 응징의 돌격: 휘두르며 dist m 를 달린다 · 방향키로 조금씩 휜다 (몬스터는 뚫지 않고 밀어붙인다)
    else if (local.act === ANIM.SLASH3) speed = glide(THRUST_STEP, THRUST_SPEED);
    else if (STRIKE_STEP[local.act]) speed = Math.max(glide(...STRIKE_STEP[local.act]), local.act === ANIM.STRIKE_KNIGHT ? glide(KNIGHT_BASH.push, 4) : 0); // 기사: 방패로 밀칠 때도 한 걸음
    else if (local.act === ANIM.TWIN_FLURRY) { speed = glide(TWIN_FLURRY.move, 2.1); aimTurn(inp, dt, SWING_TURN); } // 연속 베기: 1m 가까이 밀고 나아간다 · 이어 치는 타처럼 벨 쪽을 틀 수 있다
    else if (local.act === ANIM.ROGUE_GALE) speed = glide(ROGUE_GALE_DASH, SKILLS.galeCross.dist * Math.PI / (2 * (ROGUE_GALE_DASH[1] - ROGUE_GALE_DASH[0]))); // 어썰트: 단숨에 내달린다
    else if (local.act === ANIM.NINJA_DASH) speed = glide(GALE.dash, JOB2.ninja.dash.dash * Math.PI / (2 * (GALE.dash[1] - GALE.dash[0]))); // 닌자 대시 공격: 질풍베기처럼 짧게 내달린다
    else if (local.act === ANIM.ROGUE8) speed = glide(GALE.dash, JOB2.rogue.combo[3].dash * Math.PI / (2 * (GALE.dash[1] - GALE.dash[0]))); // 로그 8타: 질풍베기처럼 짧게 내달린다
    else if (local.act === ANIM.GALE || local.act === ANIM.TWIN_GALE) {
      // 질풍베기: GALE.dash 동안 · 돌진베기: 베는 동안(TWIN_RUSH.move) dist m 를 내달린다 (sin 한 봉우리: 넓이 = 최고 빠르기 × 길이 × 2/π)
      const w = local.act === ANIM.GALE ? GALE.dash : TWIN_RUSH.move;
      speed = glide(w, (local.act === ANIM.GALE ? SKILLS.gale : SKILLS.twinGale).dist * Math.PI / (2 * (w[1] - w[0])));
    }
    else if (local.act === ANIM.ICE_STORM) { // 아이스스톰: 폭풍을 두른 채 방향키 쪽으로 천천히 (보는 쪽도 함께 돌아선다)
      aimTurn(inp, dt, SWING_TURN);
      if (inp.mag > 0) {
        speed = WALK_SPEED * 0.6;
        moveRot = Math.atan2(inp.x * Math.cos(moveYaw()) + inp.z * Math.sin(moveYaw()), -inp.x * Math.sin(moveYaw()) + inp.z * Math.cos(moveYaw()));
      }
    }
    else if (local.act === ANIM.WHIRL || local.act === ANIM.WHIRL_KNIGHT || local.act === ANIM.GREAT_WHIRL || local.act === ANIM.TWIN_WHIRL) {
      // 회전베기: 도는 동안 방향키를 누르면 그쪽으로 천천히 미끄러져 간다 (보는 쪽은 그대로, 몸만 팽이처럼 돈다)
      const u = sec / actTime(local.act);
      const spin = local.act === ANIM.WHIRL ? WHIRL.spin : GREAT_WHIRL.spin;
      if (inp.mag > 0 && (local.act === ANIM.GREAT_WHIRL ? sec > GREAT_WHIRL.from : u > spin[0] && u < spin[1])) {
        speed = WALK_SPEED * 0.6;
        moveRot = Math.atan2(inp.x * Math.cos(moveYaw()) + inp.z * Math.sin(moveYaw()), -inp.x * Math.sin(moveYaw()) + inp.z * Math.cos(moveYaw()));
      }
    }
    else if (STEP_SWINGS.has(local.act)) {
      const h = HIT_DELAY[local.act] / 1000;
      speed = glide([h - 0.2, h + 0.05], SWING_STEP * Math.PI / (2 * 0.25)); // sin 한 봉우리의 넓이 = 최고 속도 × 길이 × 2/π
    }
    else if (local.act === ANIM.SMASH_SLAM || local.act === ANIM.SLASH_SLAM || local.act === ANIM.GREAT_SLAM || local.act === ANIM.TWIN_SLAM || local.act === ANIM.HEAL_SLAM) {
      // 더블 점프 공격: 착지하며 내리찍을 때 살짝 나아가고, 방향키를 누르고 있으면 착지할 때까지 보는 쪽으로 힘차게 나아간다
      speed = glide(SLAM_STEP, SLAM_SPEED);
      if (inp.mag > 0 && sec < LAND.flip) speed = Math.max(speed, (inp.run ? RUN_SPEED : WALK_SPEED) * AIR_ATTACK_BOOST);
    }
    // 점프 공격: 방향키를 누르고 있으면 착지할 때까지 보는 쪽으로 나아가며 휘두른다 (걷기·달리기보다 조금 느리게)
    else if ((local.act === ANIM.SMASH_AIR || local.act === ANIM.SLASH_AIR || local.act === ANIM.BOW_AIR || local.act === ANIM.DAGGER_AIR || local.act === ANIM.DAGGER_AIR2 || local.act === ANIM.GREAT_AIR || local.act === ANIM.TWIN_AIR || local.act === ANIM.HEAL_AIR || local.act === ANIM.STAR_AIR || local.act === ANIM.STAR_AIR2) && inp.mag > 0 && sec < landAt(local.act)) {
      speed = (inp.run ? RUN_SPEED : WALK_SPEED) * JUMP_ATTACK_BOOST;
    }
    // 활 더블 점프 공격: 방향키를 누르고 있으면 내려앉을 때까지 보는 쪽으로 나아간다
    else if (local.act === ANIM.BOW_SLAM && inp.mag > 0 && sec < BOW_SLAM_LAND) speed = (inp.run ? RUN_SPEED : WALK_SPEED) * JUMP_ATTACK_BOOST;
    // 활 달리기 공격: 뒤를 보고 쏘면서 달리던 쪽으로 미끄러지다 멈춘다
    else if (local.act === ANIM.BOW_BACK) { speed = RUN_SPEED * (1 - THREE.MathUtils.smoothstep(sec / actTime(local.act), 0.05, 0.7)); moveRot = local.backRot; }
    // 벅샷 반동: 쏜 뒤 BUCK_AT.slide 초 동안 뒤로 밀리다 멈춘다 (빨랐다가 느려짐: 합이 SKILLS.buckshot.back m)
    else if (local.act === ANIM.BUCKSHOT && sec >= BUCK_AT.fire && sec < BUCK_AT.fire + BUCK_AT.slide) {
      speed = (3 * SKILLS.buckshot.back / BUCK_AT.slide) * (1 - (sec - BUCK_AT.fire) / BUCK_AT.slide) ** 2;
      moveRot = me.targetRot + Math.PI;
    }
    if (local.act === ANIM.FLAMEBALL && sec < FLAMEBALL_T.fire) aimTurn(inp, dt, FLAMEBALL_AIM_TURN);
    if (local.act === ANIM.CHAIN_LIGHTNING && sec < CHAIN_T.fire) aimTurn(inp, dt, FLAMEBALL_AIM_TURN); // 체인 라이트닝: 모으는 동안 날릴 쪽을 맞춘다
    if (local.act === ANIM.ICE_ARROW && sec < ICE_ARROW_T.fire) aimTurn(inp, dt, FLAMEBALL_AIM_TURN); // 아이스 애로우도 모으는 동안 쏠 쪽을 맞춘다 // 플레임볼: 구체를 모으는 동안(쏘기 전까지) 쏠 쪽을 맞춘다
    if (local.act === ANIM.STAFF_CHARGE || local.act === ANIM.STORM_ZAP || greatThrustAim(local.act, sec)) aimTurn(inp, dt); // 지팡이 기 모으기: 활 조준처럼 방향키로 천천히 돌아선다 · 대검 찌르기: 기를 모으는 동안 찌를 쪽을 맞춘다
    if (local.act === ANIM.STRIKE_BOW || local.act === ANIM.CHARGE || GATHER_SHOTS[local.act] || local.act === ANIM.VOLLEY || local.act === ANIM.STREAM_SHOT || local.act === ANIM.BUCKSHOT || CROSS_SHOTS.has(local.act)) aimTurn(inp, dt); // 활 강타: 기를 모으는 동안 · 연사: 쏘는 동안 쏠 쪽을 맞춘다
    if (local.act === ANIM.STAR_STORM && sec < STAR_STORM_T.last) aimTurn(inp, dt); // 표창 난무: 마지막 표창이 떠날 때까지 뿌릴 쪽을 튼다
    if (local.act === ANIM.ROGUE_HACK && sec < HACK_T.set + HACK_T.cut) aimTurn(inp, dt); // 난도질: 다 벨 때까지 벨 쪽을 튼다
    if (local.act === ANIM.GUARD_KNIGHT) { aimTurn(inp, dt, GUARD_TURN); if (inp.mag > 0) local.guardTurned = true; } // 방패 들기: 버티는 동안 방향키로 막을 쪽을 돌린다 (걷지는 않는다)
    const gale = local.act === ANIM.GALE || local.act === ANIM.TWIN_GALE || local.act === ANIM.ROGUE8 || local.act === ANIM.ROGUE_GALE || local.act === ANIM.NINJA_DASH || local.act === ANIM.MACE_SLAM || local.act === ANIM.GREAT_CRASH; // 몬스터를 뚫고 지나간다
    if (isMaceSwing(me, local.act) || TWIN_BASIC.has(local.act)) speed *= swingRate(me, local.act); // 느려지거나 빨라진 만큼 맞춰: 나아가는 거리는 그대로
    if (speed > 0 && (local.hurt <= 0 || gale)) {
      const extra = blockers(!gale, true); // 날개콩은 지나갈 수 없음 (질풍베기는 몬스터를 뚫고 지나간다)
      // 아주 빠르게 움직일 때는 잘게 나눠 움직여 얇은 나무·울타리를 건너뛰지 않게 한다
      const n = Math.max(1, Math.ceil(speed * dt / 0.25));
      for (let i = 0; i < n; i++) {
        const [nx, nz] = resolveMove(me.x, me.z, me.x + Math.sin(moveRot) * speed * dt / n, me.z + Math.cos(moveRot) * speed * dt / n, extra);
        me.setPose(nx, nz, me.targetRot);
      }
    }
  } else if (BOWS.has(local.act) && local.actLeft > 0 && !fpsOn()) {
    // 활: 조준하는 동안 방향키를 누르면 그쪽으로 천천히 돌아선다 (걷지는 않는다)
    // 한 번에 휙 돌지 않으니 짧게 톡톡 눌러 쏘는 방향을 조금씩 맞출 수 있다. 안 누르면 바라보던 방향 그대로
    if (local.act === ANIM.BOW_AIM) aimTurn(inp, dt);
  } else if (SLINGS.has(local.act) && local.actLeft > 0) {
    // 새총: 겨누는 동안 방향키는 걷지 않고 겨누는 곳(좌우·위아래)만 옮긴다. 쏘고 내리는 동안은 제자리
    if (local.act === ANIM.SLING_AIM) slingAimTurn(inp, dt);
  } else if (inp.mag > 0 && local.hurt <= 0) {
    // 화면 기준 방향을 카메라가 돈 만큼 돌려 땅 위 방향으로
    const c = Math.cos(moveYaw());
    const sn = Math.sin(moveYaw());
    const tw = dizzyTwist(performance.now()); // 어질어질: 걷는 방향이 좌우로 비틀
    const ix = inp.x * Math.cos(tw) + inp.z * Math.sin(tw), iz = -inp.x * Math.sin(tw) + inp.z * Math.cos(tw);
    const wx = ix * c + iz * sn;
    const wz = -ix * sn + iz * c;
    const speed = local.crouch ? WALK_SPEED * FPS.crouchSpeed : (local.camel ? RUN_SPEED * CAMEL.speed * Math.max(0.45, inp.mag) : local.sled ? RUN_SPEED * sledSpeed(me.x, me.z, wx / (Math.hypot(wx, wz) || 1), wz / (Math.hypot(wx, wz) || 1)) * Math.max(0.45, inp.mag) : inp.run ? RUN_SPEED : WALK_SPEED * Math.max(0.45, inp.mag)) * race.slow() * (onRace || onArena || local.camel || local.sled ? 1 : ab.move * (JOB2_TOOL[TOOLS[local.tool]]?.move ?? 1) * hasteMove()) * (local.slowUntil > performance.now() ? HONEY_SLOW : hasStatus('shock') ? STATUS.shock.move : 1) ; // 안개 늪 진흙물 느림은 frame 의 mudK 가 시간째 늦춘다 (걷기·동작 모두) · 경주장에서 친구에게 잡히면 느려진다 · 도적 패시브(바람 걸음)는 경주장·대결장 밖에서만
    const extra = blockers(true, true); // 날개콩은 지나갈 수 없음
    // 삽으로 판 구덩이는 걸어서 못 지나간다 (뛰어오른 동안에는 넘어간다)
    const airborne = AIRBORNE.has(local.act) && local.actLeft > 0;
    if (!airborne) for (const h of holes.values()) putBlocker(h.x, h.z, HOLE_BLOCK);
    const [nx, nz] = resolveMove(me.x, me.z, me.x + wx * speed * dt, me.z + wz * speed * dt, extra);
    // 구덩이 앞에서 방향키를 계속 누르고 있으면 폴짝 뛰어 넘는다
    // (구덩이에 바짝 붙어 있고, 누르는 방향이 구덩이 쪽(좌우 60도 안)이면 미는 중으로 본다. 비스듬히 밀어도 넘는다)
    const wl = Math.hypot(wx, wz) || 1;
    const intoHole = !airborne && [...holes.values()].some((h) => {
      const dx = h.x - me.x;
      const dz = h.z - me.z;
      const d = Math.hypot(dx, dz);
      return d < HOLE_BLOCK + PLAYER_RADIUS + 0.15 && (dx * wx + dz * wz) / (d * wl) > 0.5;
    });
    local.holePush = intoHole ? (local.holePush ?? 0) + dt : 0;
    // 밑동 쪽으로 방향키를 계속 누르고 있으면 돌아서서 걸터앉는다 (구덩이 넘기와 같은 방식)
    let pushStump = -1;
    if (!airborne) {
      for (const i of TREES_DOWN) {
        if (STUMPS_GONE.has(i)) continue;
        const t = WORLD.trees[i];
        const dx = t.x - me.x;
        const dz = t.z - me.z;
        const d = Math.hypot(dx, dz);
        if (d < STUMP_R * t.s + PLAYER_RADIUS + 0.15 && (dx * wx + dz * wz) / (d * wl) > 0.5) pushStump = i;
      }
    }
    local.stumpPush = pushStump >= 0 ? (local.stumpPush ?? 0) + dt : 0;
    // 미용실 의자도 그쪽으로 방향키를 꾹 누르고 있으면 앉는다 (X 와 같음)
    let pushChair = -1;
    if (!airborne && inRoom === SALON_LOT) SALON_CHAIRS.forEach(([cx, cz], i) => {
      const dx = cx - me.x, dz = cz - me.z, d = Math.hypot(dx, dz);
      const front = dx < 0 && Math.abs(dz) <= -dx; // 의자 앞(+x 거울 쪽)에서 밀 때만 앉는다 (팔걸이·등받이 쪽은 안 됨)
      if (front && d < SALON_CHAIR_R + PLAYER_RADIUS + 0.15 && (dx * wx + dz * wz) / (d * wl) > 0.5) pushChair = i;
    });
    local.chairPush = pushChair >= 0 ? (local.chairPush ?? 0) + dt : 0;
    // 마을회관 의자·소파도: 자리 앞에서 그쪽으로 방향키를 꾹 누르고 있으면 앉는다
    let pushHall = -1;
    if (!airborne && inRoom === HALL_LOT) {
      const i = hallSeatNear(me.x, me.z, 0.8, hallTaken());
      if (i >= 0) { const dx = HALL_SEATS[i][0] - me.x, dz = HALL_SEATS[i][1] - me.z, d = Math.hypot(dx, dz) || 1; if ((dx * wx + dz * wz) / (d * wl) > 0.5) pushHall = i; }
    }
    local.hallPush = pushHall >= 0 ? (local.hallPush ?? 0) + dt : 0;
    // 집 안 계단·방 문: 그 앞에서 그쪽(계단 · 문이 난 벽)으로 방향키를 밀면 건너간다 (X 와 같음, server/home.js homeStairs)
    // 건너간 뒤에는 방향키를 한 번 떼야 다시 건너간다 (계단은 오를 때·내릴 때 미는 쪽이 같아서 왔다 갔다 하지 않게)
    const goHome = !airborne && inRoom && homeList.get(inRoom)?.home;
    const pushGo = goHome && passages(inRoom, goHome, inFloor).find((q) => atPassage(q, me.x, me.z) && (q.dir[0] * wx + q.dir[1] * wz) / wl > (q.anyDir ? -0.5 : 0.6)); // 2층 층계참은 되돌아 나가는 쪽 말고 어느 쪽으로 걸어도 내려간다
    local.goPush = pushGo ? (local.goPush ?? 0) + dt : 0;
    if (!pushGo) local.goArmed = true;
    if (pushGo && local.goArmed !== false && local.goPush > 0.2) { local.goArmed = false; local.goPush = 0; room?.send('homeStairs'); }
    me.setPose(nx, nz, Math.atan2(wx, wz));
    anim = local.crouch ? ANIM.CROUCH_WALK : inp.run ? ANIM.RUN : ANIM.WALK;
    if (local.holePush > HOLE_JUMP_AFTER && local.actLeft <= 0) { local.holePush = 0; startAct(ANIM.JUMP); }
    if (local.stumpPush > SIT_AFTER && pushStump >= 0 && local.actLeft <= 0) { local.stumpPush = 0; sitOn(pushStump); }
    if (local.chairPush > SIT_AFTER && pushChair >= 0 && local.actLeft <= 0) { local.chairPush = 0; sitChair(pushChair); }
    if (local.hallPush > SIT_AFTER && pushHall >= 0 && local.actLeft <= 0) { local.hallPush = 0; sitHall(pushHall); }
    if (local.fishing && local.fishing.phase !== 'reeling') stopFishing(); // 움직이면 낚시를 그만둠
    if (!AIRBORNE.has(local.act)) local.actLeft = 0; // 움직이면 감정 표현·생활 행동은 멈춤 (점프는 뛰면서도 가능)
    else if (local.actLeft > 0) {
      // 달리며 뛰었으면 발이 닿자마자 바로 다시 달린다: 착지 뒤 일어서는 자세를 끝까지 틀면 쪼그린 채로 미끄러져 끊겨 보인다
      const land = local.act === ANIM.JUMP || local.act === ANIM.NINJA_JUMP2 ? landAt(local.act) : LAND.flip;
      // 공중제비는 무릎을 굽혀 받아 내는 모습이 보이도록 조금 더 둔다
      if (actTime(local.act) - local.actLeft >= land + (local.act === ANIM.FLIP || local.act === ANIM.NINJA_FLIP ? 0.1 : 0.04)) local.actLeft = 0;
    }
  }
  // 몽둥이를 들고 Z 를 꾹 누르고 있으면 계속 휘두른다. 한 번 눌렀다 떼면 한 번만 휘두른다:
  // 다음 타로 넘어갈지는 미리 예약하지 않고, 넘어가는 그 순간에도 키를 누르고 있는지로 정한다
  // (누른 순간부터 예약하면 짧게 한 번 눌러도 키가 눌려 있던 몇 장면 때문에 2타가 따라 나온다)
  const weapon = swingAs(TOOLS[local.tool]); // 기사 검은 목검처럼 휘두른다
  // 닌자 트리플 점프 공격: 착지해 일어서면(NINJA_DIVE.back) 바로 끝 (동작 길이를 다 채우지 않고 곧장 움직이거나 던질 수 있게)
  if (local.act === ANIM.NINJA_DIVE && local.actLeft > 0 && actTime(local.act) - local.actLeft >= landAt(local.act) + NINJA_DIVE.back) local.actLeft = 0;
  // 단검 더블 점프 공격을 일찍 눌러 두었으면: 공중제비가 DIVE.from 초 돈 때 시작한다 (공중제비가 끝났거나 무기를 바꿨으면 잊는다)
  if (local.diveQueued) {
    const el = actTime(local.act) - local.actLeft;
    if (local.act !== ANIM.FLIP || local.actLeft <= 0 || weapon !== 'dagger' || local.hurt > 0) local.diveQueued = false;
    else if (el >= DIVE.from) { local.diveQueued = false; startSlam(ANIM.DAGGER_SLAM, el); }
  }
  // 단검 점프·대시 공격은 한 번만 눌러도 2타까지: 1타를 벤 끝에 저절로 이어서 되벤다
  if (weapon === 'dagger' && local.actLeft > 0 && local.hurt <= 0) {
    const el = actTime(local.act) - local.actLeft;
    // 점프: 1타를 누른 뒤 0.24초. 착지하기 전에 다 벨 수 있을 때만 (길이가 같아 남은 시간·뛰어오른 높이는 그대로)
    if (local.act === ANIM.DAGGER_AIR && el - (local.airFrom ?? 0) >= AIR_COMBO_AT && el < 0.56) local.act = ANIM.DAGGER_AIR2;
    // 대시: 1타가 왼쪽 어깨 뒤까지 감아 벤 때 (0.5초)
    else if (local.act === ANIM.DAGGER_DASH && el >= DASH_COMBO_AT) { local.act = ANIM.DAGGER_DASH2; local.actLeft = actTime(ANIM.DAGGER_DASH2); }
  }
  // 석궁: 장전을 마치면 탄창이 가득 (맞거나 끊기면 다시 장전) · 탄창이 비면 저절로 장전 · 공격 키를 누르고 있으면 rate 초마다 이어 쏜다
  // 이번 장면에 끝날 쏘기·장전은 지금 끝난 것으로 본다: 다음 장면까지 기다리면 그 한 장면 동안 대기 자세가 끼어 몸이 풀렸다 도로 틀어진다
  if (local.tool === CROSS && (CROSS_SHOTS.has(local.act) || local.act === ANIM.CROSS_RELOAD) && local.actLeft > 0 && local.actLeft <= dt * swingRate(me, local.act) && local.hurt <= 0
    && (input.holding('attack') || local.act === ANIM.CROSS_RELOAD || local.mag <= 0)) local.actLeft = 0;
  if (local.reloading && !(local.act === ANIM.CROSS_RELOAD && local.actLeft > 0)) {
    local.reloading = false;
    if (local.act === ANIM.CROSS_RELOAD) local.mag = JOB2.cross.mag;
  }
  // 닌자: 공격 키를 누르고 있으면 다음 타로 이어 던진다 (이번 장면에 끝날 던지기는 지금 끝난 것으로: 대기 자세가 한 장면 끼지 않게)
  if (local.tool === SHURI && STAR_THROWS.includes(local.act) && local.actLeft > 0 && local.actLeft <= dt * swingRate(me, local.act) && local.hurt <= 0 && input.holding('attack')) local.actLeft = 0;
  if (local.tool === SHURI && local.actLeft <= 0 && local.hurt <= 0 && input.holding('attack')) starFire();
  if (local.tool === SHURI && (local.act === ANIM.NINJA_DASH || local.act === ANIM.STAR_STORM) && local.actLeft > 0 && input.holding('attack')) job2Chain(); // 누르고 있어도 벤 뒤 1타로
  if (local.tool === CROSS && local.actLeft <= 0 && local.hurt <= 0) {
    if (local.mag <= 0) crossReload();
    else if (input.holding('attack')) crossFire();
  }
  const holdSwing = (weapon === 'club' || weapon === 'woodSword' || weapon === 'dagger' || weapon === GREAT_TOOL || weapon === 'twinSword' || weapon === 'woodKnife' || weapon === 'woodCross') && input.holding('attack') && local.hurt <= 0;
  if (holdSwing && local.actLeft <= 0 && local.queued?.id !== 'haste') { // 로그 8타 중에 눌러 둔 쾌속은 다음 베기보다 먼저 (아래 local.queued)
    startAct(weapon === 'club' ? ANIM.SMASH : weapon === 'woodKnife' ? ANIM.KNIFE1 : weapon === 'woodCross' ? crossFirst() : weapon === 'dagger' ? ANIM.DAGGER1 : weapon === GREAT_TOOL ? ANIM.GREAT_SLASH : weapon === 'twinSword' ? ANIM.TWIN1 : ANIM.SLASH1);
  } else if (local.act === ANIM.GREAT_SLASH3C && local.actLeft > 0 && !input.holding('attack') && greatReleaseAt(local.act, actTime(local.act) - local.actLeft) != null) {
    // 기를 모으다 키를 떼면 취소하고 기본 3타로 내려벤다 (칼을 다 들어 올린 자리부터)
    const el = greatReleaseAt(local.act, actTime(local.act) - local.actLeft);
    local.act = ANIM.GREAT_SLASH3;
    local.actLeft = actTime(local.act) - el;
  } else if (holdSwing && greatChargeAt(local.act, actTime(local.act) - local.actLeft, local.attackHeld)) {
    // 대검 3타: 칼을 다 들어 올린 때까지 누르고 있으면 기 모은 3타로 이어받는다 (흐른 시간은 그대로: 들어 올리기까지 두 동작이 같다)
    const el = actTime(local.act) - local.actLeft;
    local.act = greatChargeAt(local.act, el, local.attackHeld);
    local.actLeft = actTime(local.act) - el;
    local.charged = false;
  } else if (holdSwing && weapon === 'twinSword' && TWIN_X_END[local.act] != null) {
    twinChain(); // 누르고 있어도 X자 끝에서 1타로
  } else if (holdSwing && JOB2_CHAIN.has(local.act)) {
    job2Chain(); // 2차 전직 무기: 누르고 있어도 대시·더블 점프 공격 뒤 1타로
  } else if (holdSwing && NEXT_SWING[local.act]) {
    // 넘어가는 때: 휘두른 몽둥이가 관성 끝까지 간 직후의 짧은 구간 (왼손을 놓은 뒤에 넘어가면 동작이 튄다)
    const at = actTime(local.act) - local.actLeft - COMBO_AT[local.act];
    if (at >= 0 && at < 0.06) {
      local.act = local.act === ANIM.DAGGER5 && TOOLS[local.tool] === 'windDagger' ? ANIM.ROGUE5 : NEXT_SWING[local.act]; // 로그는 4타 뒤 5타로
      if (local.act === ANIM.ROGUE8) local.galeFrom = [me.x, me.z]; // 로그 8타(짧은 질풍베기): 내달리기 시작한 자리
      local.actLeft = actTime(local.act);
    }
  }
  // 활 버프: 공격 키를 누르고 있으면 팔을 내리는 끝자락부터 바로 다시 당긴다
  if (BOW_BUFFS.has(local.act) && isBow(local.tool) && local.hurt <= 0 && local.arrows > 0 && input.holding('attack') && actTime(local.act) - local.actLeft >= BUFF_REDRAW) {
    local.actLeft = 0;
    drawBow();
  }
  // 활: 공격키를 떼면 (시위를 충분히 당긴 뒤에) 쏜다. 활을 내려놓았으면 조준을 그만둔다
  if (local.act === ANIM.BOW_AIM && local.actLeft > 0) {
    const drawn = actTime(ANIM.BOW_AIM) - local.actLeft;
    if (!isBow(local.tool)) local.actLeft = 0;
    else if (!input.holding('attack') && drawn >= MIN_DRAW * bowSpec(TOOLS[local.tool]).draw) { // 장궁은 더 오래 당긴다
      setArrows(local.arrows - 1);
      local.act = ANIM.BOW_SHOT;
      local.actLeft = actTime(ANIM.BOW_SHOT);
    }
  }
  // 새총: G를 떼면 (고무줄을 충분히 당긴 뒤에) 쏜다. 화면 가운데 조준선을 그 순간 기억해 두었다가 놓는 순간 그 선으로 쏜다
  if (local.act === ANIM.SLING_AIM && local.actLeft > 0) {
    const drawn = actTime(ANIM.SLING_AIM) - local.actLeft;
    if (local.tool !== SLING_TOOL || !local.slingAim) local.actLeft = 0;
    else if (!input.holding('life') && drawn >= SLING.minDraw) {
      local.slingRay = { o: camera.position.clone(), d: camera.getWorldDirection(new THREE.Vector3()) };
      local.act = ANIM.SLING_SHOT;
      local.actLeft = actTime(ANIM.SLING_SHOT);
    }
  }
  // 활 강타: A를 떼면 (기를 다 모은 뒤에) 쏜다. 짧게 눌렀다 떼도 다 모은 뒤에 쏜다. 활을 내려놓았으면 그만둔다
  if (local.act === ANIM.STRIKE_BOW && local.actLeft > 0) {
    const el = actTime(ANIM.STRIKE_BOW) - local.actLeft;
    if (!isBow(local.tool)) local.actLeft = 0;
    else if (!input.holding(local.skillKey ?? 'skill1') && el >= BOW_STRIKE.rel) {
      if (local.arrows > 0) {
        setArrows(local.arrows - 1);
        local.act = ANIM.STRIKE_BOW_SHOT;
        local.actLeft = actTime(ANIM.STRIKE_BOW_SHOT);
      } else local.actLeft = 0; // 모으는 사이에 화살이 없어졌다
    }
  }
  // 차지샷: 키를 떼면 (1단계가 된 뒤에) 그때 단계로 쏜다. 1단계 전에 떼면 1단계가 될 때 쏜다. 장궁을 내려놓으면 그만둔다
  if (local.act === ANIM.CHARGE && local.actLeft > 0) {
    const el = actTime(ANIM.CHARGE) - local.actLeft;
    if (TOOLS[local.tool] !== JOB2.long.tool) local.actLeft = 0;
    else if (!input.holding(local.skillKey ?? 'skill1') && el >= CHARGE.s1) {
      if (local.arrows > 0) {
        setArrows(local.arrows - 1);
        local.act = el >= CHARGE.s2 ? ANIM.CHARGE_SHOT2 : ANIM.CHARGE_SHOT;
        local.actLeft = actTime(local.act);
      } else local.actLeft = 0; // 모으는 사이에 화살이 없어졌다
    }
  }
  // 멀티샷 · 애로우붐: 다 모으면 저절로 쏜다. 활을 내려놓으면 그만둔다
  const G = GATHER_SHOTS[local.act];
  if (G && local.actLeft > 0) {
    if (TOOLS[local.tool] !== G.tool) local.actLeft = 0;
    else if (actTime(local.act) - local.actLeft >= SKILLS[G.id].gather) {
      if (local.arrows > 0) {
        setArrows(local.arrows - 1);
        local.act = G.shot;
        local.actLeft = actTime(G.shot);
      } else local.actLeft = 0; // 모으는 사이에 화살이 없어졌다
    }
  }
  // 방패 들기: 키를 떼거나 기사 검을 내려놓으면 내린다
  if (guarding() && (TOOLS[local.tool] !== JOB2.knight.tool || !input.holding(local.skillKey ?? 'skill1'))) local.actLeft = 0;
  // 대회전: 키를 떼거나 마나가 모자라면 돌던 바퀴를 마저 돌고 멈춘다 · 대검을 내려놓으면 바로 그만둔다. 다시 쓰기까지는 멈춘 때부터 센다
  if (local.act === ANIM.GREAT_WHIRL && local.actLeft > 0) {
    const S = SKILLS.greatSpin;
    skillCool.greatSpin = S.cool;
    const el = actTime(ANIM.GREAT_WHIRL) - local.actLeft;
    if (local.tool !== TOOLS.indexOf(GREAT_TOOL)) local.actLeft = 0;
    else if (local.spinStop) {
      if (el >= local.spinStop) { local.act = ANIM.GREAT_WHIRL_END; local.actLeft = actTime(ANIM.GREAT_WHIRL_END); }
    } else if (stats.mp < S.mpHit || !input.holding(local.skillKey ?? 'skill1')) local.spinStop = greatWhirlStop(el);
  }
  // 아이스스톰: 키를 떼거나(적어도 한 번은 맞힌 뒤) S.dur 초가 되거나 다음에 맞힐 마나가 없으면 손을 털며 끝낸다 · 책을 내려놓으면 바로. 다시 쓰기까지는 멈춘 때부터 센다
  if (local.act === ANIM.ICE_STORM && local.actLeft > 0) {
    const S = SKILLS.iceStorm, el = actTime(ANIM.ICE_STORM) - local.actLeft;
    skillCool.iceStorm = S.cool;
    if (TOOLS[local.tool] !== 'frostBook') local.actLeft = 0;
    else if (el >= S.dur || (el > S.gap + 0.05 && (stats.mp < S.mpHit || !input.holding(local.skillKey ?? 'skill1')))) { local.act = ANIM.ICE_STORM_END; local.actLeft = actTime(ANIM.ICE_STORM_END); }
  }
  // 볼을 쏘던 중에 눌러 둔 스킬: 동작이 끝나면 바로 쓴다. 명상은 아직 그 키를 누르고 있을 때만 (뗐으면 그만둔 것), 다른 스킬은 누른 지 1.2초 안이면
  if (local.queued && (local.actLeft <= 0 || (local.act === ANIM.BOW_SHOT && actTime(ANIM.BOW_SHOT) - local.actLeft >= REDRAW_AT))) {
    const q = local.queued;
    local.queued = null;
    const held = input.holding(q.key ?? 'skill1');
    if ([ANIM.STRIKE_STAFF, ANIM.ICE_STORM].includes(mySkill(q.id)?.weapons[TOOLS[local.tool]]) ? held : performance.now() - q.at < 1200) { local.skillKey = q.key; useSkill(q.id); }
  }
  // 지팡이 강타: A를 누르고 있는 동안 마나가 차는 빠르기가 2배(SKILLS.meditate.meditate)가 된다. 떼거나, 움직이거나, 맞거나, 지팡이를 내려놓으면 그만둔다 (마나가 가득해도 계속 모을 수 있다)
  // 찬 만큼은 1초마다 머리 위에 파란 숫자로 보여 준다
  if (local.act === ANIM.STRIKE_STAFF && local.actLeft > 0) {
    const el = actTime(ANIM.STRIKE_STAFF) - local.actLeft;
    if (inp.mag === 0) local.medWalk = false; // 쓸 때 누르고 있던 걷기 키는 한 번 뗀 뒤부터 '움직이기'로 본다 (걸으며 쓰면 곧바로 끊겨 쿨타임만 돌던 것)
    const stop = !isStaff(local.tool) || local.hurt > 0 || !input.holding(local.skillKey ?? 'skill1') || (inp.mag > 0 && !local.medWalk);
    if (!stop && el >= STRIKE_CHARGE[ANIM.STRIKE_STAFF].at) {
      const S = SKILLS.meditate;
      local.medHold = (local.medHold ?? 0) + dt;
      const mult = S.meditate + (S.meditateMax - S.meditate) * Math.min(1, local.medHold / S.meditateRamp); // 오래 모을수록 빨리 찬다
      // 평소 회복(updateStats)은 이미 했으니 나머지 배수만큼 더한다. 머리 위 숫자는 모으는 동안 찬 전부(평소 회복 포함)
      const add = Math.min(ab.mpMax - stats.mp, ab.mpRegen * (mult - 1) * dt);
      stats.mp += add;
      local.meditateGain += ab.mpRegen * mult * dt;
      local.meditateT = (local.meditateT ?? 0) + dt;
    }
    const full = stats.mp >= ab.mpMax - 0.01;
    if (full) local.meditateGain = 0; // 가득 찬 뒤로는 더 차지 않으니 숫자도 띄우지 않는다
    if (local.meditateGain >= 1 && (stop || local.meditateT >= 1)) {
      FX.damage(`+${Math.round(local.meditateGain)} MP`, me.x, me.groundY + 2.2, me.z, '#7dd6ff');
      local.meditateGain = 0;
      local.meditateT = 0;
    }
    if (stop) local.actLeft = 0;
  }
  // 지팡이: 공격키를 꾹 누르고 있으면 지팡이를 다 들어 올린 때 기 모으기로 넘어간다 (짧게 누르면 보통 공격 그대로)
  // 모으는 동안 마나가 든다. 다 모은 뒤에는 마나 없이 그대로 들고 있다가 떼면 큰 볼을 쏘고, 다 모으기 전에 떼거나 마나가 떨어지면 보통 볼을 쏜다
  if (local.act === ANIM.STAFF_CAST && local.actLeft > 0 && local.hurt <= 0 && input.holding('attack')) {
    const el = actTime(ANIM.STAFF_CAST) - local.actLeft;
    if (el >= actTime(ANIM.STAFF_CAST) * 0.47 && el < actTime(ANIM.STAFF_CAST) * 0.578) { // 다 들어 올린 뒤 찌르기 전
      local.act = ANIM.STAFF_CHARGE;
      local.actLeft = actTime(ANIM.STAFF_CHARGE);
      local.chargeT = 0;
    }
  } else if (local.act === ANIM.STAFF_CHARGE && local.actLeft > 0) {
    local.chargeT += dt;
    const need = BOLT.chargeCost * dt;
    const full = local.chargeT >= BOLT.charge;
    const fire = (a) => { local.act = a; local.actLeft = actTime(a); };
    if (!isStaff(local.tool) || local.hurt > 0) local.actLeft = 0;
    else if (!input.holding('attack')) fire(full ? ANIM.STAFF_BIG : ANIM.STAFF_FIRE); // 떼면 쏜다: 다 모았으면 큰 볼
    else if (full) {} // 다 모은 채로 들고 기다린다 (마나는 더 들지 않는다)
    else if (stats.mp >= need) { stats.mp -= need; mpSpent += need; }
    else { statShort('mp'); toast('마나(MP)가 모자라요. 조금 기다리면 다시 차요'); fire(ANIM.STAFF_FIRE); }
  }
  // 전격 (나무 팔찌): 공격키를 누르고 있는 동안 계속 내뿜는다 (짧게 눌러도 ZAP.tap 초는). 마나가 초마다 들고, 맞거나 팔찌를 내려놓으면 끊긴다
  if (local.act === ANIM.STORM_ZAP && local.actLeft > 0) {
    local.zapT += dt;
    if (TOOLS[local.tool] !== 'stormBand' || local.hurt > 0 || (!input.holding('attack') && local.zapT >= ZAP.tap)) local.actLeft = 0;
    else {
      const need = ZAP.drain * dt;
      if (stats.mp >= need) { stats.mp -= need; mpSpent += need; }
      else { statShort('mp'); toast('마나(MP)가 모자라요. 조금 기다리면 다시 차요'); local.actLeft = 0; }
      local.zapNext -= dt * (me.tempo ?? 1); // 공격 속도만큼 자주 지진다
      if (local.actLeft > 0 && local.zapNext <= 0) { local.zapNext += ZAP.tick; zapHit(); }
    }
  }
  // 도끼를 들고 G(또는 Z)를 누르고 있으면 계속 찍는다: 나무에 박혀 멈춘 도끼를 뽑아 다시 뒤로 보냈다가 또 찍는다
  // 곡괭이도 같다: 바위에 박힌 곡괭이를 뽑아 다시 들어 올렸다가 또 찍는다
  const swingTool = TOOLS[local.tool];
  if ((swingTool === 'axe' || swingTool === 'pickaxe') && (input.holding('life') || input.holding('attack')) && local.hurt <= 0) {
    if (local.actLeft <= 0) {
      const t = !toolBroken(swingTool) && findTarget(swingTool, me.x, me.z, lifeSpots);
      if (t) {
        me.setPose(me.x, me.z, Math.atan2(t.x - me.x, t.z - me.z));
        startAct(swingTool === 'axe' ? ANIM.CHOP : ANIM.MINE);
      }
    } else if (NEXT_CHOP[local.act]) {
      const at = actTime(local.act) * (1 - CHOP_AT) - local.actLeft; // 넘어가는 때를 지난 시간
      if (at >= 0 && at < 0.06) {
        local.act = NEXT_CHOP[local.act];
        local.actLeft = actTime(local.act);
      }
    }
  }
  // 낚시: 던지기가 끝나면 입질을 기다리는 자세로, 기다리는 동안은 그 자세를 이어 간다
  if (local.fishing && local.actLeft <= 0 && local.fishing.phase !== 'reeling') startAct(ANIM.FISH_WAIT);
  updateFishing();
  // 생활 행동이 끝나면 잠깐 꺼내 든 도구를 넣고 고른 장비를 다시 든다
  if (local.actLeft <= 0 && local.tool !== local.equip) holdTool(local.equip);
  // 생활 버튼 글자: 가까이 있는 대상에 맞춰 가끔 바꾼다
  local.lifeTimer -= dt;
  if (local.lifeTimer <= 0) {
    local.lifeTimer = 0.2;
    showLife(onRace ? null : ['net', 'shovel', 'slingshot'].includes(TOOLS[local.equip]) ? TOOLS[local.equip] : findLife(me.x, me.z, lifeSpots, hasLifeTool)?.tool ?? null); // 잠자리채를 들면 G = 휘두르기, 새총을 들면 G = 조준
    const dodgeName = canTeleport(myJob, myJ2) ? '텔레포트' : '구르기';
    if (dodgeLabel.textContent !== dodgeName) dodgeLabel.textContent = dodgeName;
    const grab = nearDrop(me.x, me.z);
    const door = !grab && !onField && doorNear(me.x, me.z);
    const shopNear = !grab && !door && !onField && (counter.near(me.x, me.z) ? 'shop' : flowerBench.near(me.x, me.z) ? 'flower' : museumDesk.near(me.x, me.z) ? 'museum' : bench.near(me.x, me.z) ? 'make' : furnBench.near(me.x, me.z) ? 'furn' : pharmBench.near(me.x, me.z) ? 'pharm' : orchardBench.near(me.x, me.z) ? 'orchard' : ranchBench.near(me.x, me.z) ? 'ranch' : forgeBench.near(me.x, me.z) ? 'forge' : cafeBench.near(me.x, me.z) ? 'cafe' : gachaBench.near(me.x, me.z) ? 'gacha' : trainBench.near(me.x, me.z) ? 'train' : mercDesk.near(me.x, me.z) ? 'merc' : magicBench.near(me.x, me.z) ? 'magic' : easel.near(me.x, me.z) ? 'art' : hallDesk.near(me.x, me.z) ? 'desk' : boardSpot.near(me.x, me.z) ? 'board' : storeChest.near(me.x, me.z) ? 'store' : !inRoom && donateBox.near(me.x, me.z) ? 'donate' : myLot && !inRoom && (nearAt(myHome()?.at, me.x, me.z, 0.8) || inMyYard(me.x, me.z)) ? 'home' : myLot && inRoom === myLot ? 'deco' : null);
    const pitch = !grab && !door && !shopNear ? pitchSpot() : null;
    pitchGhost.show(pitch);
    const site = !grab && !shopNear && !pitch && !onField && buildSpot(me.x, me.z);
    const shake = !grab && !site && !shopNear && (findFruit(me.x, me.z) || plantTreeNear(me.x, me.z));
    const catchable = onRace && race.catchable(me, others); // 경주장: 곁의 친구 잡기
    ui.pickBtn.classList.toggle('hidden', !grab && !shake && !site && !shopNear && !door && !catchable && !pitch);
    const restK = restHere(), stopK = restK >= 0 ? restK : stopHere(), talkText = local.camel || local.sled ? 'H 내리기' : restK >= 0 ? 'H 이정표' : stopK >= 0 ? (STOPS[stopK].sign ? 'H 이정표' : 'H 낙타') : 'H 이야기';
    const talkSpan = $id('talk-btn').querySelector('span');
    if ((talkSpan.dataset.text ?? 'H 이야기') !== talkText) talkSpan.textContent = talkSpan.dataset.text = talkText;
    $id('talk-btn').classList.toggle('hidden', onArena || onRace || !!local.fishing || !!local.sitting || (!local.camel && !local.sled && stopK < 0 && mercs.near(me.x, me.z, CAT_GREET_REACH) < 0 && catNpcs.nearCat(me.x, me.z, CAT_GREET_REACH) < 0)); // 고양이 가까이: 이야기 단추
    if (shopOpen && (onField || (shopOpen === 'home' ? !nearAt(myHome()?.at, me.x, me.z, 3) && !inMyYard(me.x, me.z, 2) : ({ museum: { dist: (x, z) => (inRoom === MUSEUM_LOT && !roomFloor(x, z) ? 0 : Infinity) }, flower: { dist: () => (inRoom === FLOWER_LOT ? 0 : Infinity) }, hall: hallDesk, job: hallDesk, shop: counter, make: bench, furn: furnBench, pharm: pharmBench, orchard: orchardBench, ranch: ranchBench, forge: forgeBench, cafe: cafeBench, gacha: gachaBench, train: trainBench, merc: mercDesk, magic: magicBench, art: easel, town: hallDesk, board: boardSpot, store: storeChest, donate: { dist: (x, z) => Math.hypot(x - DONATE.x, z - DONATE.z) } }[shopOpen]).dist(me.x, me.z) > SHOP_REACH + 1.5))) closeShop(); // 계산대·작업대에서 멀어지면 닫는다
    const shut = door?.in && door.in !== myLot && homeList.get(door.in).home.door; // 남의 집 문 표지
    const chairNear = !grab && !door && inRoom === SALON_LOT && !local.sitting && salonChairNear(me.x, me.z) >= 0;
    const accNear = !grab && !door && inRoom === CLOTHES_LOT && accShopNear(me.x, me.z); // 소품샵 진열대 앞
    const dollNear = !accNear && !grab && !door && inRoom === CLOTHES_LOT && displayNear(me.x, me.z) >= 0;
    const wardrobeNear = !grab && !door && atWardrobe();
    if (dollNear || accNear || wardrobeNear) ui.pickBtn.classList.remove('hidden');
    clothTick();
    const cafeHere = !grab && !door && !onField && !local.sitting && cafeSeatFree(me.x, me.z) >= 0; // 카페 안·테라스 의자
    if (cafeHere) ui.pickBtn.classList.remove('hidden');
    const clawHere = !grab && !door && !onField && inRoom === GACHA_LOT && buildLevel(villageBuild, 'gacha') >= 1 && clawMachineNear(me.x, me.z) >= 0; // 가차샵 인형뽑기 기계 앞
    if (clawHere) ui.pickBtn.classList.remove('hidden');
    const seatHere = !grab && !door && !onField && !local.sitting && (inRoom === HALL_LOT ? hallSeatNear(me.x, me.z, HALL_SIT, hallTaken()) >= 0 : !inRoom && !!villageBuild && !!seatNear(me.x, me.z, villageBuild.decor, takenSeats())); // 마을 꾸밈 의자 · 마을회관 의자 앞
    if (seatHere) ui.pickBtn.classList.remove('hidden');
    if (chairNear) ui.pickBtn.classList.remove('hidden');
    if (artFrameNear(me.x, me.z) >= 0 || starNear(me.x, me.z)) ui.pickBtn.classList.remove('hidden'); // 미술관 액자 앞: 그림 보기
    const label = catchable ? `${ICO.grab}<span>X 잡기</span>` : door?.museum ? `${ICO.door}<span>X ${MUSEUM_ROOMS[door.museum.to].name}${door.museum.to ? '' : '로'} 가기</span>` : door?.stairs != null ? `${door.go.kind === 'stairs' ? ICO.stairs : ICO.ladder}<span>X ${door.go.name}</span>` : door?.visit ? (door.out ? `${ICO.door}<span>X 나가기</span>` : `${{ salon: ICO.salon, clothes: ICO.clothes, smithy: ICO.hammer, townhall: ICO.hall, shop: ICO.shop, workshop: ICO.chair, seed: ICO.flower, museum: ICO.hall, pharmacy: ICO.pill, forge: ICO.anvil, cafe: ICO.cafe, gacha: ICO.gacha, training: ICO.train, mercs: ICO.merc, magetower: ICO.magic, gallery: ICO.palette, ranch: ICO.ranch, orchard: ICO.orchard }[door.visit]}<span>X ${VISITS[door.visit].name} 들어가기</span>`) : accNear ? `${ICO.ribbon}<span>X 소품샵</span>` : dollNear ? `${ICO.clothes}<span>X 옷 보기</span>` : wardrobeNear ? `${ICO.door}<span>X 옷장</span>` : chairNear ? `${ICO.salon}<span>X 의자에 앉기</span>` : clawHere ? `${ICO.claw}<span>X 인형뽑기 (${GACHA_PRICE}원)</span>` : cafeHere ? `${ICO.cafe}<span>X 앉기</span>` : seatHere ? `${ICO.chair}<span>X 앉기</span>` : door ? (shut === 2 ? `${ICO.lock}<span>닫힘</span>` : `${ICO.door}<span>X ${door.in ? '들어가기' : '나가기'}</span>`) : SELF_SERVE[shopNear] && !catNpcs.onDuty(SELF_SERVE[shopNear]) ? `${ICO.bot}<span>X ${shopNear === 'museum' ? '무인 기증함' : '무인 판매기'}</span>` : shopNear === 'museum' ? `${ICO.hall}<span>X 안내 데스크 (기증)</span>` : shopNear === 'shop' ? `${ICO.cart}<span>X 계산대</span>` : shopNear === 'flower' ? `${ICO.flower}<span>X 꽃 계산대</span>` : shopNear === 'make' ? `${ICO.hammer}<span>X 작업대</span>` : shopNear === 'furn' ? `${ICO.chair}<span>X 공방 작업대</span>` : shopNear === 'pharm' ? `${ICO.flask}<span>X 약제대</span>` : shopNear === 'orchard' ? `${ICO.orchard}<span>X 과수원 장부</span>` : shopNear === 'ranch' ? `${ICO.ranch}<span>X 사육장 장부</span>` : shopNear === 'forge' ? `${ICO.anvil}<span>X 제련대</span>` : shopNear === 'cafe' ? `${ICO.cafe}<span>X 주문 계산대</span>` : shopNear === 'gacha' ? `${ICO.gacha}<span>X 경품 카운터</span>` : shopNear === 'train' ? `${ICO.train}<span>X 훈련 접수대</span>` : shopNear === 'merc' ? `${ICO.merc}<span>X 용병 명부</span>` : shopNear === 'magic' ? `${ICO.magic}<span>X 부여대</span>` : shopNear === 'art' ? `${ICO.palette}<span>X 그림 걸기</span>` : shopNear === 'board' ? `${ICO.board}<span>X 마을 게시판</span>` : shopNear === 'desk' ? `${ICO.hall}<span>X 마을회관 창구</span>` : shopNear === 'store' ? `${ICO.box}<span>X 마을 창고</span>` : shopNear === 'donate' ? `${ICO.donate}<span>X 학급 기부함</span>` : shopNear === 'home' ? `${ICO.home}<span>X 우리 ${myHome()?.lv ? '집' : '텐트'}</span>` : shopNear === 'deco' ? `${ICO.chair}<span>X 꾸미기</span>` : pitch ? (pitch.why ? `${ICO.tent}<span>여기는 안 돼요</span>` : `${ICO.tent}<span>X ${myHome()?.lv ? '집 세우기' : '텐트 치기'}</span>`) : grab ? (dgBoxDiff(drops.get(grab.id)?.f) >= 0 ? `${DG_BOX.icon}<span>X 열기</span>` : `${FRUIT_ICON[drops.get(grab.id)?.f] ?? LOOT_BY_ID[drops.get(grab.id)?.f]?.icon ?? (WOOD_BY_ID[drops.get(grab.id)?.f] ? ei('🪵') : ei('🪨'))}<span>X 줍기</span>`) : artFrameNear(me.x, me.z) >= 0 ? `${ICO.image}<span>X 그림 보기</span>` : starNear(me.x, me.z) ? `${ICO.trophy}<span>X 이번 주 그림</span>` : site ? `${ICO.hammer}<span>X 공사</span>` : `${ICO.shake}<span>X 흔들기</span>`;
    // 공사 창을 연 채 표지판에서 멀어지면 닫는다
    if (buildOpen) { const g = buildAt ?? signOf(buildOpen); if (onField || Math.hypot(me.x - g.x, me.z - g.z) > BUILD_REACH + 1.5) closeBuild(); }
    if (ui.pickBtn.dataset.label !== label) { ui.pickBtn.dataset.label = label; ui.pickBtn.innerHTML = label; }
  }
  if (local.crouch && anim === ANIM.IDLE) anim = ANIM.CROUCH;
  if (local.camel) anim = ANIM.CAMEL;
  if (local.sled) anim = ANIM.SLED;
  if (local.actLeft > 0) {
    local.actLeft -= dt * swingRate(me, local.act); // 공격 속도 (Character 와 같은 배)
    anim = local.act;
  } else if (local.fpsAimAt && fpsOn()) anim = local.crouch ? ANIM.CROUCH_AIM : ANIM.BOW_AIM; // 대결장: 시위를 당기는 동안 친구 화면에 겨누는 모습 (내 몸은 1인칭이라 안 보임)
  me.setAnim(anim);

  // 포탈: 문 가운데로 들어서는 순간 한 번 서버에 알린다 (서버가 옮겨 주면 'fix'로 받는다)
  // 마을 사냥터 포탈(0번)은 열린 사냥터가 둘 넘으면 고르는 창을 띄운다 (들판뿐이면 바로 들판으로). 지금 말을 걸 수 없으면 다음 프레임에 다시 본다
  let gate = PORTALS.findIndex((p) => !p.gone && Math.hypot(me.x - p.x, me.z - p.z) < PORTAL.reach);
  if (gate >= 0 && local.gate !== gate && room) {
    if (gate || huntAreas(myDc).length < 2) room.send('portal', gate);
    else if (canTalk()) talkHunt();
    else gate = -1;
  }
  local.gate = gate;
  // 던전 포탈: 들판의 '애기곰의 숲길'에 들어서면 난이도 고르기 창(멀어지면 닫힘) · 던전 입구 구역의 '들판'은 나가기
  // 지금 맵에 들어가는 포탈이 있는 던전 가운데 가장 가까운 것 (사막·설산은 맵 하나에 포탈이 둘)
  const dgMap = onForest ? 'forest' : onSwamp ? 'swamp' : onDesert ? 'desert' : onMount ? 'mount' : onField ? 'field' : '';
  const dgKind = onDungeon ? -1 : DUNGEONS.reduce((best, D, k) => { if (D.gate.map !== dgMap) return best; const g = dgGateOf(k), d = Math.hypot(me.x - g.x, me.z - g.z); return best < 0 || d < Math.hypot(me.x - dgGateOf(best).x, me.z - dgGateOf(best).z) ? k : best; }, -1);
  const dgP = onDungeon ? dgExitPortal(dungeon.slot) : dgKind >= 0 ? dgGateOf(dgKind) : null;
  const dgD = dgP ? Math.hypot(me.x - dgP.x, me.z - dgP.z) : 99;
  const dgC = onDungeon ? dungeon.clearPortal : null; // 애기곰을 쓰러뜨리면 곰굴에 열리는 탈출 포탈
  const dgGate = dgD < DG_PORTAL.reach ? (onDungeon ? 1 : 0) : dgC && Math.hypot(me.x - dgC.x, me.z - dgC.z) < DG_PORTAL.reach ? 2 : -1;
  if (dgGate >= 0 && local.dgGate !== dgGate && room) {
    if (dgGate >= 1) room.send('dgPortal', dgGate);
    else {
      room.send('dgCan', dgKind); // 친구가 하고 있는 판이 있으면 'dgCan' 으로 답이 온다
      dungeon.picker.open(levelOf(myXp).lv, dgKind, villageBuild ? buildLevel(villageBuild, 'shop') : 0, room?.state.players.get(room.sessionId)?.c ?? 0); // 입장료는 상점 Lv1 부터
    }
  }
  local.dgGate = dgGate;
  if (dungeon.picker.shown && (onDungeon || dgD > 2.5)) dungeon.picker.close();
  race.checkPlay(me);
  monRush.check(me);
  if (Math.hypot(me.x - RUSH_PORTAL.x, me.z - RUSH_PORTAL.z) > 3) abyss.closeMenu(); // 포탈에서 멀어지면 지하 던전 창도 닫힘
  monRush.step(me);
  duel.step(me);
  const duelPh = onArena ? duel.phase() : null;
  if (duelPh !== duelPhWas) {
    if (duelPhWas === 'lobby' && duelPh === 'ready' && fpsMenuOpen() && fpsMenu.dataset.view === 'first') { closeFpsMenu(); toast(touchFirst() ? '조작법은 메뉴 단추에서 다시 볼 수 있어요' : '조작키는 메뉴(Esc)에서 다시 볼 수 있어요'); } // 조작법을 읽는 사이 시작했다: 화면을 비켜 준다
    duelPhWas = duelPh;
  }
  if (onArena) {
    // 쓰러짐: 라운드가 끝날 때까지 벌러덩 (움직이지도 쏘지도 못한다). 다시 서면 그만
    const down = duel.down();
    if (down) { if (local.act !== ANIM.FAINT) local.act = ANIM.FAINT; local.actLeft = local.hurt = Math.max(local.hurt, 0.5); }
    else if (local.duelDown) { local.actLeft = local.hurt = 0; local.reloadAt = 0; setArrows(DUEL_AMMO.n); } // 다시 서면 (새 라운드 · 데스매치 다시 살아남) 화살통도 가득
    local.duelDown = down;
    if (fpsOn() && duel.phase() !== 'ready') me.setPose(me.x, me.z, lookYaw()); // 1인칭: 몸은 늘 보는 쪽 (3·2·1 동안은 duel.step 이 제자리에 세운다)
    // 화살통: 다 쓰거나 R 을 누르면 DUEL_AMMO.reload 초 뒤 다시 참 (채우는 동안은 못 쏜다). 새 라운드 3·2·1 에도 가득
    if (duel.phase() === 'ready' && local.arrows < DUEL_AMMO.n) { local.reloadAt = 0; setArrows(DUEL_AMMO.n); }
    if (local.reloadAt && performance.now() >= local.reloadAt) { local.reloadAt = 0; setArrows(DUEL_AMMO.n); }
    else if (!local.reloadAt && local.arrows <= 0) duelReload();
    // 방향키 둘러보기 (마우스 없이): 시위를 당기는 동안은 반 빠르기로 잘게 겨눈다
    const lk = input.look();
    if ((lk.x || lk.y) && fpsOn() && !fpsMenuOpen()) {
      const k = (local.fpsAimAt ? 0.5 : 1) * dt / FPS.turn;
      fpsTurn(lk.x * FPS.keyYaw * k, lk.y * FPS.keyPitch * k);
    }
    fpsAimStep();
  }
  race.step(me, dt, { airborne: AIRBORNE.has(local.act) && local.actLeft > 0, hurt: local.hurt > 0, stun: () => { local.act = ANIM.HURT; local.actLeft = local.hurt = actTime(ANIM.HURT); } });

  me.setArrows(local.tool === CROSS ? local.bolts : local.tool === SHURI ? 0 : local.arrows); // 등의 화살통·볼트통에 보일 수
  sendMove(anim, dt);
}
// 움직임이 있을 때만 초당 10회 전송
function sendMove(anim, dt) {
  local.sendTimer += dt;
  if (local.sendTimer >= SEND_INTERVAL && room) {
    local.sendTimer %= SEND_INTERVAL; // 남은 시간을 넘겨 정확히 0.1초마다 (0으로 되돌리면 60fps에서 0.117초마다가 돼 서버 묶음과 계속 어긋난다)
    const msg = [toCm(me.x), toCm(me.z), angleToByte(me.targetRot), anim, local.tool, local.tool === CROSS ? local.bolts : local.tool === SHURI ? 0 : local.arrows]; // 등 통에 보일 수 (석궁이면 볼트)
    const l = local.last;
    if (!l || msg.some((v, i) => v !== l[i])) {
      room.send('m', [...msg, Math.round(performance.now() / 10) % 65535 + 1]); // 끝은 보낸 때 (10ms 단위, 1~65535): 받는 쪽이 자리 사이 간격을 고르게 잡는다
      local.last = msg;
      // 서버가 다시 켜져 새로 들어갈 때 이 자리·방향으로 돌아오도록 기억 (이 탭에만)
      store.set(sessionStorage, 'spot', JSON.stringify({ x: me.x, z: me.z, r: msg[2] }));
    }
  }
}

// ── 다른 학생: 200ms 늦게 그리면서 사이를 채움 ──
function updateOthers(now) {
  const renderT = now - INTERP_DELAY;
  for (const o of others.values()) {
    const { char, buf } = o;
    const prevAnim = char.anim;
    while (buf.length >= 2 && buf[1].t <= renderT) buf.shift();
    const a = buf[0];
    const b = buf[1];
    if (!a) continue;
    if (b && a.t <= renderT) {
      const k = Math.min(1, (renderT - a.t) / Math.max(1, b.t - a.t));
      char.setPose(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k, b.r);
      char.setAnim(a.a === ANIM.IDLE && (b.x !== a.x || b.z !== a.z) ? ANIM.WALK : a.a);
    } else {
      char.setPose(a.x, a.z, a.r);
      char.setAnim(a.a);
    }
    // 강타 기 모으기 연출 (활 강타는 화살이 맞히므로 휘두르기 맞음 검사는 없다)
    // 앞 동작을 이어받았으면(대검 기 모은 3타) 그만큼 이미 흘렀다
    if (STRIKE_CHARGE[char.anim] && char.anim !== prevAnim) {
      o.chargeAt = now + (STRIKE_CHARGE[char.anim].at - (char.startAt ?? 0)) * 1000 / swingRate(char, char.anim); o.chargeAnim = char.anim;
      const C2 = STRIKE_CHARGE[char.anim].stage2;
      o.charge2At = C2 ? now + (C2.at - (char.startAt ?? 0)) * 1000 / swingRate(char, char.anim) : 0;
    }
    if (o.chargeAt && now >= o.chargeAt) { o.chargeAt = 0; if (char.anim === o.chargeAnim) chargeFx(char, o.chargeAnim); }
    if (o.charge2At && now >= o.charge2At) { o.charge2At = 0; if (char.anim === o.chargeAnim) chargeFx(char, o.chargeAnim, STRIKE_CHARGE[o.chargeAnim].stage2); }
  }
}

// 개발 중 점검용 (그리기 횟수 등 확인)
// step: 화면이 가려져 그리기가 멈춘 동안에도 내 캐릭터만 정해진 시간만큼 움직여 보는 점검용
if (import.meta.env.DEV) window.__game = { deco, openDeco, openShop, openBuild, toast, weather, groundShadow, sun, LAMPS, fpsBow, field, forest, VIEW, viewReach, setCurveCenter, village, renderer, scene, camera, others, cam, local, input, FX, goLow, arrows, huntDogs, huntHawks, traps, flares, needles, teslaBalls, zaps, isShocked, spreadShock, setArrows, hereMonsters, fieldMonsters, showMap, stats, catNpcs, mercs, getHit, stunMe, honeySlow, statusMe, bossStatusMe, myStatus, monsterOpts, abyss, get me() { return me; }, get room() { return room; }, step(dt) { updateMe(dt); me?.update(dt); } };

// ── 매 장면 ──
const clock = new THREE.Clock();
const minimap = createMinimap($id('minimap'));
// 파티: 메뉴의 파티 창 · P 로 초대 · 오른쪽 초대 창 · 작은 지도의 파티원 (client/src/party.js)
const party = createParty({ toast, getRoom: () => room, getMe: () => me, others, onChange: (pt) => { if (pt?.members.length > 1) { tutFlags.party = true; renderTut(); } }, onList: () => { if (!peekMenu.classList.contains('hidden')) renderPeekMenu(); } }); // 튜토리얼: 친구와 파티를 맺었다
tradeUi = createTrade({ toast, getRoom: () => room, getBag: () => bag, getMoney: () => money, icon: itemIcon, getMe: () => me, others }); // 친구와 아이템 교환 (우클릭 → 거래 신청)
$id('party-btn').addEventListener('click', () => party.toggle());
// 미니맵 크기: 왼쪽 위 손잡이를 끌어 키우고 줄인다 (이 브라우저에 기억). 고르기 전에는 화면 크기에 맞춘 기본 크기 (style.css)
const MAP_MIN = 90;
const mapMax = () => Math.max(MAP_MIN, Math.min(innerWidth, innerHeight) * 0.45); // 화면 짧은 변의 45%까지
const mapNow = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--map'));
function setMapSize(px) {
  const v = Math.round(Math.max(MAP_MIN, Math.min(mapMax(), px)));
  document.documentElement.style.setProperty('--map', `${v}px`);
  return v;
}
{
  const saved = Number(store.get(localStorage, 'mapPx'));
  if (saved > 0) setMapSize(saved);
  const grip = $id('map-size');
  let drag = null;
  grip.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    grip.setPointerCapture(e.pointerId);
    grip.classList.add('drag');
    drag = { x: e.clientX, y: e.clientY, size: mapNow() };
  });
  grip.addEventListener('pointermove', (e) => {
    if (!drag) return;
    // 지도는 오른쪽 아래에 붙어 있으니 왼쪽·위로 끌면 커지고, 오른쪽·아래로 끌면 작아진다
    setMapSize(drag.size + Math.max(drag.x - e.clientX, drag.y - e.clientY));
  });
  const end = () => {
    if (!drag) return;
    drag = null;
    grip.classList.remove('drag');
    store.set(localStorage, 'mapPx', String(mapNow()));
  };
  grip.addEventListener('pointerup', end);
  grip.addEventListener('pointercancel', end);
  addEventListener('resize', () => { if (store.get(localStorage, 'mapPx') !== null) setMapSize(mapNow()); });
}
const viewFrustum = new THREE.Frustum();
const loading = document.getElementById('loading');
// 입장 버튼을 누르면 로딩 화면을 다시 덮고, 내 캐릭터와 둘레 친구들을 다 그린 뒤에 걷는다 (새로 고쳐 돌아올 때 autoResume 과 같은 방식).
// 마을 전체 상태를 받는 장면에서 내 캐릭터 만들기(빠른 PC에서 40ms, 처리의 약 70%)와 첫 그리기(텍스처 12~17장 올리기)가 한꺼번에 일어나,
// 느린 기기는 게임 화면이 뜨자마자 0.4~1.2초 멈췄다 (2026-12-02 테스트 서버 기록 '통신 fullState:650~1180'). 그 멈춤을 로딩 화면 뒤로 숨긴다
let coverReady = false; // 걷을 준비가 끝남: 그 상태로 한 장면을 그린 뒤에 걷는다 (가려진 동안에는 그리지 않는다)
let waitMeUntil = 0; // 0 이 아니면 이때(performance.now)까지 로딩 화면을 덮어 둔다 (너무 오래 걸리면 그냥 걷는다)
function coverUntilMe() {
  coverReady = false;
  loadPlan('join');
  loadMost.clear();
  zoneCover = false;
  loading.classList.remove('zone');
  loading.style.removeProperty('--zone');
  loadingArt.innerHTML = VILLAGE_ART;
  loadingText.textContent = LOADING_TEXT;
  if (!loading.isConnected) document.body.append(loading);
  waitMeUntil = performance.now() + 10000;
}
function uncover() {
  loading.remove();
  waitMeUntil = 0;
  if (zoneCover) { // 지역 이동 가림막: 스르르 밝아진다. 들어올 때와 달리 자동 화질 30초 쉬기(uncoveredAt)는 걸지 않는다
    zoneCover = false;
    const d = loading.cloneNode(true); // 같은 모습 그대로 흐려진다 (이름이 이미 떠 있었으면 이름도 함께)
    d.removeAttribute('id');
    d.classList.add('ld-out');
    d.classList.toggle('shown', performance.now() - zoneCoverAt > 500);
    document.body.append(d);
    requestAnimationFrame(() => requestAnimationFrame(() => { d.style.opacity = '0'; }));
    setTimeout(() => d.remove(), 500);
    return;
  }
  uncoveredAt = performance.now();
}
// ── 지역 이동 가림막: 포탈로 다른 지역(마을·들판·숲·늪·사막·던전…)에 넘어가면 화면을 어둡게 덮고, 그 지역 땅·둘레 몬스터·친구를 다 만든 뒤에 걷는다 ──
// 예전에는 가림막 없이 넘어가 숲 땅이 뒤늦게 깔리거나 몬스터가 장면마다 한 마리씩 나타나는 것이 그대로 보였다.
// 입장 때 로딩 화면을 그대로 쓴다 (loading.isConnected 인 동안 그리지 않고 한 장면에 여러 개씩 만드는 것이 따라온다). 모양만 어둡게 (style.css #loading.zone)
// 준비가 다 돼 있으면 두세 장면 만에 걷혀 살짝 어두워졌다 밝아지고, 덜 됐으면 0.4초 뒤 지역 이름이 뜬다. ZONE_WAIT 가 지나면 그냥 걷는다
const ZONE_WAIT = 5000; // ms
const loadingText = loading.querySelector('p');
const LOADING_TEXT = loadingText.textContent;
let zoneCover = false; // 지금 덮은 것이 지역 이동 가림막인가
let zoneNow = null; // 지금 있는 지역 이름 (frame)
let zoneHeld = false; // 이번 장면에 가림막만 올리고 지역 바꾸기는 미뤘나 (frame)
// 차례는 지도·일일 퀘스트가 지역을 가리는 차례와 같게 (설산이 숲·늪보다 먼저). 달리기장·대결장은 마을 쪽 자리(들판 아님)에 있다
const zoneAt = (x, z) => inRace(x, z) ? '장애물 달리기' : inArena(x, z) ? '활쏘기 대결장' : !inField(x, z) ? '우리 반 마을' : inDungeon(x, z) ? '던전' : inRaid(x, z) ? '레이드 싸움터' : inRush(x, z) ? '몬스터 러시 야영지' : inAbyss(x, z) ? '지하 던전'
  : inDesert(x, z) ? '모래바람 사막' : inMount(x, z) ? '눈꽃 설산' : inForest(x, z) ? '깊은 숲' : inSwamp(x, z) ? '안개 늪' : '들판';
const loadingArt = loading.querySelector('.ld-art'); // 아래 풍경: 지역마다 바꿔 그린다 (zone-art.js)
const VILLAGE_ART = loadingArt.innerHTML;
let zoneCoverAt = 0; // 가림막을 올린 때
function coverZone(name) {
  zoneCover = true;
  coverReady = false;
  loadPlan('zone');
  loadMost.clear();
  landShare = 0;
  loading.classList.add('zone');
  loading.style.setProperty('--zone', ZONE_ART[name]?.sky ?? '');
  loadingArt.innerHTML = ZONE_ART[name]?.art ?? VILLAGE_ART;
  zoneCoverAt = performance.now();
  loadingText.textContent = name;
  document.body.append(loading);
  waitMeUntil = performance.now() + ZONE_WAIT;
}
// 가림막 뒤에서 기다릴 것: 내 둘레(보이는 거리)의 그 지역 몬스터
const nearLeft = (queue) => queue.some((m) => Math.hypot(m.x - me.x, m.z - me.z) < VIEW.reach + 5);
const zoneBusy = () => !!me && ((onForest && (forestBossQueue.length || nearLeft(forestQueue))) || (onSwamp && (swampBossQueue.length || nearLeft(swampQueue)))
  || (onDesert && desertQueue.length > 0) || (onMount && mountQueue.length > 0) || (onDungeon && dgQueue.length > 0)); // 설산이 빠져 있어 가림막이 걷힌 뒤에 몬스터를 만드느라 멈췄다 (2027-01-01)
// 로딩 막대: 장면마다 남은 일을 세어 끝난 만큼 채운다 (load-bar.js). 로딩 화면이 걷히는 조건(frame)과 같은 것을 센다
const LOAD_JOBS = { field: fieldJobs.length, warm: warmJobs.length };
const loadMost = new Map(); // 이번에 덮은 동안 가장 많이 남았던 수 (일 이름 → 수)
const loadShare = (name, left) => { // 남은 수 → 끝난 몫 0~1
  const most = Math.max(left, loadMost.get(name) ?? 0);
  loadMost.set(name, most);
  return most ? 1 - left / most : 1;
};
const nearCount = (queue) => queue.filter((m) => Math.hypot(m.x - me.x, m.z - me.z) < VIEW.reach + 5).length;
const LAND_PART = 0.8; // 사막·설산에 처음 들어갈 때 막대에서 땅 만들기의 몫 (나머지는 몬스터)
let landShare = 0; // 이번 가림막에서 땅을 만들었으면 LAND_PART
function showLoad() {
  loadDone('first');
  loadDone('field', 1 - fieldJobs.length / LOAD_JOBS.field);
  loadDone('warm', 1 - warmJobs.length / LOAD_JOBS.warm);
  if (warm.done) loadDone('shader');
  else if (warm.finalQueued) { const ps = renderer.info.programs ?? []; loadDone('shader', 0.3 + 0.6 * ps.filter((p) => warm.used.has(p)).length / (ps.length || 1)); }
  if (zoneCover) {
    if (!me || zoneHeld) return; // 아직 지역을 바꾸기 전
    if (landNow) { landShare = LAND_PART; loadDone('zone', landNow.made * LAND_PART); return; }
    const left = (onForest ? forestBossQueue.length + nearCount(forestQueue) : 0) + (onSwamp ? swampBossQueue.length + nearCount(swampQueue) : 0) + (onDesert ? desertQueue.length : 0)
      + (onMount ? mountQueue.length : 0) + (onDungeon ? dgQueue.length : 0) + (fieldShown() ? nearCount(fieldQueue.map((i) => FIELD_MOBS[i])) : 0) + decorView.left();
    const mobs = loadShare('mobs', left);
    loadDone('zone', onForest && !forest.ready ? forest.made * 0.7 : onForest ? 0.7 + 0.3 * mobs : landShare + (1 - landShare) * mobs);
  } else if (me && landNow) loadDone('join', 0.15 + 0.15 * landNow.made); // 사막·설산에서 새로 고쳐 돌아옴
  else if (me) {
    loadDone('join', 0.3 + (villageBuild ? 0.1 + 0.3 * loadShare('decor', decorView.left()) : 0) + 0.3 * loadShare('chars', pendingChars.size));
  } else if (room) loadDone('join', 0.15);
}
let firstDrawn = false;
let firstDrawnAt = 0; // 첫 장면을 그린 때: 로딩 화면 제한 시간은 여기서부터 잰다 (frame)
const viewMatrix = new THREE.Matrix4();
const lookV = new THREE.Vector3(); // 카메라가 바라보는 점 (매 장면 다시 씀)
const mapChars = []; // 미니맵에 보일 친구 (매 장면 다시 씀)
const NO_DOTS = [];
const viewSphere = new THREE.Sphere(new THREE.Vector3(), 3); // 캐릭터 + 머리 위 이름·든 물건·휘두른 궤적
const FAR_ANIM = 9;
const MON_FAR_ANIM = 15; // 화면 안 몬스터도 이보다 멀면 두 장면에 한 번만 움직인다 (가까이서 덤비는 몬스터는 늘 매 장면)
// m: 카메라에서 이보다 먼 몬스터는 곁에 있어도 가벼운 몸·성긴 외곽선으로. 보통 카메라는 내 뒤 18m 쯤이라 곁의 몬스터도 화면에서 35픽셀 남짓인데, 고운 모양(하악냥 3.9만 삼각형)으로 그리고 있었다
// 나란히 놓고 보니 12m 에서는 가벼운 것(1.5만)과 구별이 안 되고 8m 부터 꼬리 끝 외곽선이 뭉쳐 보였다 (2027-01-01). 카메라를 당기거나 활 조준(1인칭)이면 아래 거리(내게서)로 고운 모양이 돌아온다
const MON_CAM_LO = 13;
const LINE_LO = 6; // 내게서 이보다 먼 몬스터는 외곽선을 성긴 모양으로 (LINE_FAR 밖은 아예 끈다). 외곽선이 몸만큼 촘촘해 곁에 온 한 마리 삼각형의 절반이었다
const BOSS_CAM_LO = 24; // m: 카메라에서 이보다 먼 보스는 가벼운 몸·성긴 외곽선으로 (보스는 몸이 두세 배 커서 보통 몬스터보다 멀리까지 고운 모양)
const BODY_FAR = 16; // 내게서 이보다 먼 몬스터는 가벼운 몸으로 그린다. 외곽선이 꺼진 뒤라 줄인 자국이 덜 보인다
// 학생·고양이를 얼마나 가볍게 그릴지 (character.js setLod): 카메라에서 10m 넘으면 몸도, 7m 넘으면 외곽선만 가볍게.
// 예전에는 내 캐릭터에서 잰 거리라, 보통 시점(카메라 15m)에서 화면에 작게 보이는 고양이도 곁에 있으면 고운 몸(3.6만 삼각형)이었다 (2026-12-29)
// 경계에서 오락가락하지 않게 가벼워진 쪽은 조금 더 다가와야 돌아온다
// fine: 몸은 곱게 두고 외곽선만 (나와 8m 안 친구: 가벼운 몸은 앞머리 가르마가 뭉툭해진다)
const FRIEND_FINE = 8;
const FINE_MAX = 5; // 이보다 많이 모이면 고운 몸으로 그리는 거리를 좁힌다: 레이드에 스무 명이 붙어 서면 학생들만 삼각형 29만이었다
let fineNear = 0; // 지난 장면에 FRIEND_FINE 안에 보이던 친구 수
const CHAR_FAR = 24; // m: 카메라에서 이보다 먼 고양이 주민은 더 성긴 모양으로 (character.js farLod). 나란히 놓고 보니 22~25m 에서는 지금 가벼운 모양과 구별이 안 되고 18m 에서는 얼굴 무늬가 가늘어졌다
const lodLv = (char, fine = false) => {
  const d = Math.hypot(char.x - camera.position.x, camera.position.y - 0.7, char.z - camera.position.z);
  if (!fine && char.farLod && d > CHAR_FAR - (char.lodLv === 3 ? 2 : 0)) return 3;
  return !fine && d > 10 - (char.lodLv >= 2 ? 1 : 0) ? 2 : d > 7 - (char.lodLv ? 1 : 0) ? 1 : 0;
};
const shownMon = { far: 0 }; // showMon 이 잰 거리 (매 장면 새로 만들지 않게)
const LINE_FAR = 12; // 내게서 이보다 먼 학생·고양이·몬스터는 외곽선을 끈다 (예전 18m: 외곽선이 고양이 한 마리 삼각형의 60%라 줄임): 손톱만 해 티가 덜 나는데, 외곽선은 캐릭터를 한 번 더 그리는 것이라 여럿이면 크다
let frameNo = 0;
let slowFrames = 0;
let slowTime = 0;
let slowFor = 0;
let fastFor = 0; // 넉넉히 빠른 0.5초 구간이 이어진 수 (낮춘 해상도를 되돌릴 때)
let raised = false; // 해상도를 되돌린 적이 있나
let raiseLock = false; // 되돌렸다가 다시 느려진 적이 있으면 이 탭에서는 더 올리지 않는다 (오르내리며 깜빡이지 않게)
let wasLoading = true; // 바로 앞 장면에 로딩 화면이 떠 있었나 (frame)
let uncoveredAt = Infinity; // 로딩 화면이 걷힌 때: 그 뒤 30초는 친구 캐릭터를 나눠 만드느라 느려 자동 화질에서 뺀다
let qStep = 0; // 가벼운 모드에서 화질을 더 낮춘 횟수 (기억하지 않는다: 새로 고치면 처음 화질로)
let noLines = NO_LINES; // 다른 학생의 외곽선을 끈 상태인지 (자동 화질 2단계 · 가벼운 모드는 처음부터)
// 메뉴의 '화질 되돌리기' (화질이 낮아졌을 때만 보임): 처음 화질로 되돌린다 (어쩌다 한 번 느렸던 기기가 계속 낮은 화질에 머물지 않게)
// FPS 숫자는 주소에 ?fps 를 붙였을 때만 보인다 (점검용)
ui.fps.classList.toggle('hidden', !new URLSearchParams(location.search).has('fps'));
document.body.classList.toggle('keys', !navigator.maxTouchPoints && matchMedia('(pointer: fine)').matches); // 손가락으로 누를 수 없는 컴퓨터: 자판으로만 하는 단추는 감춘다 (style.css body.keys)
$id('quality-btn').onclick = async () => {
  if (!(qStep || AUTO_LOW) || !(await askBox('화질을 처음대로 되돌릴까요?\n화면이 한 번 새로 열려요.', { title: '화질 되돌리기', yes: '되돌리기', no: '그대로 두기' }))) return;
  store.del(sessionStorage, 'autoLow');
  byeWhy = 'reset';
  location.reload();
};
let fpsFrames = 0;
let fpsTime = 0;
// 게임 중에 가벼운 모드로 바꾼다 (새로 고치지 않고). 안티에일리어싱만 그림판을 새로 만들어야 해서 다음에 새로 고칠 때부터 꺼진다
function goLow() {
  LOW = AUTO_LOW = true;
  store.set(sessionStorage, 'autoLow', '1');
  renderer.setPixelRatio(Math.min(devicePixelRatio, 0.75));
  setLines(false);
  if (SUN_SHADE_ON !== '1') groundShadow.free();
  setMaxAnisotropy(LOW_ANISO, false); // 앞으로 만들 그림만 (이미 올린 것을 다시 올리면 멈춘다)
  noLines = true;
  me?.setOutline(false);
  for (const o of others.values()) o.char.setOutline(false);
  field.setLow();
  forest.setLow();
  swamp.setLow();
  desert?.setLow();
  mount?.setLow();
  toast('화면이 느려서 가벼운 모드로 바꿨어요');
}
// 선생님 관찰용 (tools/observe.js): 10초마다 [평균 FPS, 가장 느린 0.5초의 FPS, 가장 긴 장면 ×10ms, 화질(0 보통 · 1 가벼운 + 화질 낮춘 단계 ×2)] 을 서버로
// 가장 긴 장면의 진단값도 함께 보낸다: 그 앞 장면에서 [계산 ms, 그리기 ms, 그리기 뒤 ms(캐릭터 만들기 등), 장면 밖 ms(통신 처리·메모리 정리·GPU 기다림),
// 새로 만든 셰이더 수, 새 텍스처 수, 새 도형 수, 그리기 횟수, 들판(1)]
const perf = { frames: 0, time: 0, low: 255, worst: 0, wFrames: 0, wTime: 0, wd: null, sum: [0, 0, 0, 0] }; // sum: 10초 동안 장면마다 계산·그리기·그리기 뒤·장면 밖 ms 합
const pf = { logic: 0, render: 0, after: 0, total: 0, prog: 0, tex: 0, geo: 0, calls: 0, field: 0 }; // 바로 앞 장면 (frame 끝에서 채움)
// 10초 중 가장 긴 '긴 장면'(브라우저가 알려 줌): 그동안 돈 코드(통신 처리·타이머·장면)를 함께 보내 장면 밖 멈춤의 범인을 가린다. 코드가 없으면 메모리 정리·GPU 쪽
try {
  new PerformanceObserver((l) => {
    if (loading.isConnected) return; // 로딩 화면 뒤 긴 장면은 빼고 (trackPerf 와 같은 까닭)
    for (const e of l.getEntries()) if (!perf.loaf || e.duration > perf.loaf.duration) perf.loaf = e;
  }).observe({ type: 'long-animation-frame' });
} catch { /* 크롬이 아니면 없음 */ }
const loafText = (lf) => (lf ? `${Math.round(lf.duration)}|${Math.round(lf.blockingDuration)}|${lf.scripts.map((sc) => `${sc.invoker}:${sc.sourceFunctionName || '?'}@${(sc.sourceURL || '').split('/').pop()}:${sc.sourceCharPosition}:${Math.round(sc.duration)}`).sort((x, y) => +y.split(':').pop() - +x.split(':').pop()).slice(0, 2).join(';')}` : '');
// 멈춘 화면을 학생이 새로 고치면 10초마다 가는 perf 보다 먼저 화면이 닫혀 그 멈춤이 기록에 남지 않는다 (2026-12-01 수업: 몇 명이 한꺼번에 새로 고쳤는데 멈춤 기록이 없음).
// 닫힐 때 [마지막 장면 뒤 지난 ms, 가장 긴 장면 ms, 긴 장면 코드, 그 장면 진단값…] 을 이 탭에 적어 두고, 다시 들어와 처음 perf 를 보낼 때 'freeze' 로 함께 보낸다
let lastFrameAt = performance.now();
addEventListener('pagehide', () => {
  const stall = performance.now() - lastFrameAt;
  if (byeWhy || (stall < 500 && perf.worst < 0.5)) return; // 화면이 스스로 새로 고친 것 · 멀쩡할 때 닫은 것
  // 끝의 셋: 탭이 가려진 지 ms (0 = 보이는 채로 멈춤 → 진짜 멈춤, 크면 다른 탭에 갔다 온 것), 화면을 연 지 초, 그래픽 끊김 수 (gpu)
  store.set(sessionStorage, 'freeze', JSON.stringify([Math.round(stall), Math.round(perf.worst * 1000), loafText(perf.loaf), ...(perf.wd ?? Array(9).fill(0)),
    hiddenAt ? Math.round(performance.now() - hiddenAt) : 0, Math.round(performance.now() / 1000), gpu.lost]));
});
let hiddenAt = 0; // 탭이 가려진 때 (보이면 0)
document.addEventListener('visibilitychange', () => {
  hiddenAt = document.hidden ? performance.now() : 0;
  room?.send('away', document.hidden ? 1 : 0); // 고양이를 맡은 화면이면 서버가 바로 다른 학생에게 넘긴다 (server/cats.js)
  // 걷다가 탭을 바꾸면 장면이 멈춰 '섰다'는 소식이 안 가서 남의 화면에서 제자리걸음을 한다: 지금 자리에 선 것으로 한 번 보낸다
  const l = local.last;
  if (document.hidden && room && me && l && (l[3] === ANIM.WALK || l[3] === ANIM.RUN || l[3] === ANIM.CROUCH_WALK)) {
    const msg = [toCm(me.x), toCm(me.z), l[2], l[3] === ANIM.CROUCH_WALK ? ANIM.CROUCH : ANIM.IDLE, ...l.slice(4)];
    room.send('m', [...msg, Math.round(performance.now() / 10) % 65535 + 1]);
    local.last = msg;
  }
});
function trackPerf(rawDt, behindLoading) {
  lastFrameAt = performance.now();
  if (rawDt > 3) return; // 탭을 내렸다 돌아온 것: 버벅임이 아니다
  if (behindLoading) return; // 로딩 화면 뒤 장면은 학생 눈에 안 보인다 (frame 의 behindLoading 참고)
  perf.frames++; perf.time += rawDt; perf.wFrames++; perf.wTime += rawDt;
  perf.sum[0] += pf.logic; perf.sum[1] += pf.render; perf.sum[2] += pf.after; perf.sum[3] += rawDt * 1000 - pf.total;
  if (rawDt > perf.worst) {
    perf.worst = rawDt;
    perf.wd = [pf.logic, pf.render, pf.after, rawDt * 1000 - pf.total, pf.prog, pf.tex, pf.geo, pf.calls, pf.field].map((v) => Math.max(0, Math.round(v)));
  }
  if (perf.wTime >= 0.5) { perf.low = Math.min(perf.low, perf.wFrames / perf.wTime); perf.wFrames = perf.wTime = 0; }
  if (perf.time < 10) return;
  const heap = Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6); // MB (크롬만)
  const loaf = loafText(perf.loaf);
  const fz = room && store.get(sessionStorage, 'freeze');
  if (fz) { store.del(sessionStorage, 'freeze'); try { room.send('freeze', JSON.parse(fz)); } catch { /* 깨진 기록 */ } }
  room?.send('perf', [Math.round(perf.frames / perf.time), Math.round(Math.min(perf.low, 255)), Math.min(255, Math.round(perf.worst * 100)), (LOW ? 1 : 0) + qStep * 2, ...(perf.wd ?? [0, 0, 0, 0, 0, 0, 0, 0, 0]), heap, loaf,
    // 평소 장면 평균 (0.1ms 단위): 장면 밖이 크면 자바스크립트가 아니라 GPU·브라우저를 기다린 것
    ...perf.sum.map((v) => Math.max(0, Math.round((v / perf.frames) * 10))),
    perf.msg ? `${perf.msg.name}:${Math.round(perf.msg.ms)}` : '',
    warm.late]); // 미리 준비한 뒤 새로 생긴 셰이더 수 (모두)
  Object.assign(perf, { frames: 0, time: 0, low: 255, worst: 0, wd: null, loaf: null, msg: null, sum: [0, 0, 0, 0] });
}

// 나무·건물이 내 캐릭터를 가리면 그 부분을 비쳐 보이게 (materials.js HOLE)
const holeV = new THREE.Vector3();
const holeSize = new THREE.Vector2();
function updateHole() {
  if (!me) { HOLE.center.z = 0; return; }
  holeV.set(me.x, 0.9, me.z).applyMatrix4(camera.matrixWorldInverse);
  const depth = -holeV.z;
  holeV.applyMatrix4(camera.projectionMatrix); // 화면 좌표(-1~1)
  renderer.getDrawingBufferSize(holeSize);
  HOLE.depth.value = depth;
  HOLE.center.set((holeV.x * 0.5 + 0.5) * holeSize.x, (holeV.y * 0.5 + 0.5) * holeSize.y,
    1.3 * holeSize.y * 0.5 / (Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * Math.max(depth, 0.5))); // 반지름 약 1.3m
}
// 오른쪽 위 작은 알림판: 지금 하루 시간과 날씨 (바뀔 때만 다시 쓴다)
const skyPill = $id('sky');
let skyText = '';
function showSky() {
  if (!room?.state) return;
  const ph = phaseOf((room.state.tod ?? 0) / 10000);
  const w = WEATHER_BY_ID[onMount ? 'snow' : onRace || onDesert || onAbyss || dungeon.cave ? 'clear' : room.state.wx] ?? WEATHER_BY_ID.clear;
  const text = `${w.id === 'clear' && ph.id === 'night' ? ph.icon : w.icon} ${ph.name}`; // 맑은 밤에는 해 대신 달 · 날씨는 그림으로만, 이름은 올려 두면
  if (text !== skyText) { skyText = text; skyPill.innerHTML = emojiHtml(text); skyPill.title = `지금은 ${ph.name}, 날씨는 ${w.name} (새벽 → 낮 → 해질녘 → 밤 순서로 흘러요)`; }
}
function frame() {
  const rawDt = clock.getDelta();
  const realDt = Math.min(rawDt, 0.05);
  // 로딩 화면 뒤 장면 (걷힌 직후 첫 장면도: 그 간격에 로딩 중 일이 들어 있다): 학생 눈에 안 보이니 FPS·멈춤 기록과 자동 화질에서 뺀다.
  // 예전에는 셰이더 미리 준비(한 장면 40ms)와 첫 장면 그리기까지 세어, 서버 기록의 멈춤에 로딩 중 것이 섞였고(2026-12-01 기록 '새 셰이더 24 · 0.7초'),
  // 자동 화질이 로딩만으로 2초 넘게 느리다고 보고 가벼운 모드로 떨어뜨릴 수 있었다
  const behindLoading = loading.isConnected || wasLoading;
  wasLoading = loading.isConnected;
  if (rawDt < 0.12 && !behindLoading && performance.now() - uncoveredAt > 30000) { slowFrames++; slowTime += rawDt; } // 창이 가려져 장면이 드문드문 오는 때는 세지 않는다
  const now = performance.now();
  // 히트스톱: 맞는 순간 아주 잠깐 캐릭터·파티클을 멈춰 '퍽' 하는 손맛을 준다 (카메라·풍경은 계속)
  const dt = FX.simDt(realDt);
  village.update(realDt, now / 1000, viewFrustum);
  balloonSpots.clear();
  for (const [id, p] of village.balloons.all()) if (p) balloonSpots.set(id, p); // viewFrustum 은 앞 장면 것 (구덩이 가림용, 여유를 두고 견준다)
  field.update(now / 1000);
  // 지역이 바뀌었으면 이번 장면에는 가림막만 올리고, 지역 바꾸기(땅·몬스터 만들기로 멈출 수 있다)는 가림막이 화면에 나온 다음 장면에 한다
  hurryUntil = loading.isConnected ? now + 60 : 0;
  const zone = me ? zoneAt(me.x, me.z) : zoneNow;
  zoneHeld = zone !== zoneNow && zoneNow !== null && !loading.isConnected;
  if (zoneHeld) coverZone(zone); else zoneNow = zone;
  landNow = null;
  const land = zoneHeld || !me ? null : inDesert(me.x, me.z) ? 'desert' : inMount(me.x, me.z) ? 'mount' : null;
  if (!zoneHeld && (!land || landReady(land))) {
  if (me && inField(me.x, me.z) !== onField) showMap(!onField);
  if (me && inDungeon(me.x, me.z) !== onDungeon) showDungeon(!onDungeon);
  if (me && inForest(me.x, me.z) !== onForest) showForest(!onForest);
  if (me && inSwamp(me.x, me.z) !== onSwamp) showSwamp(!onSwamp);
  if (me && inRaid(me.x, me.z) !== onRaid) showRaid(!onRaid);
  if (me && inRush(me.x, me.z) !== onRush) showRush(!onRush);
  if (me && inAbyss(me.x, me.z) !== onAbyss) showAbyss(!onAbyss);
  if (me && inDesert(me.x, me.z) !== onDesert) showDesert(!onDesert);
  if (me && inMount(me.x, me.z) !== onMount) showMount(!onMount);
  }
  if (landNow && waitMeUntil) waitMeUntil = Math.max(waitMeUntil, now + ZONE_WAIT); // 기다리는 제한 시간은 땅을 다 만든 때부터 잰다
  forestBuild();
  forest.update(now / 1000);
  swamp.update(now / 1000);
  desert?.update(now / 1000, me, weather.dark, others);
  weather.sand = onDesert ? 1 : 0;
  mount?.update(now / 1000, me, weather.dark, others);
  weather.frost = onMount ? 0.25 + 0.75 * mount.storm : 0; // 눈안개 빛깔: 평소에도 하늘가는 희고, 눈보라 때는 온통 희다
  if (onMount && me) { mountPlace(me); mountSee(); }
  if (onDesert && me) desertPlace(me);
  raidMap.update(now / 1000);
  if (forestBossQueue.length) forestMonsters.push(forestBoss(forestBossQueue.shift()));
  else if (onForest) do { const m = takeNear(forestQueue); if (!m) break; forestMake(m); } while (performance.now() < hurry());
  if (swampBossQueue.length) swampMonsters.push(forestBoss(swampBossQueue.shift(), swampMonsters, () => onSwamp));
  else if (onSwamp) do { const m = takeNear(swampQueue); if (!m) break; swampMake(m); } while (performance.now() < hurry());
  desertTick(now);
  mountTick(now);
  fieldTick(now);
  dungeon.update(now / 1000, realDt, me, onDungeon ? { ...trapOps, sid: monCtx.sid, people: trapPeople(), monsters: dungeonMonsters } : null);
  if (onDungeon) {
    while (dgQueue.length) { dgMake(dgQueue.shift()); if (performance.now() >= hurry()) break; }
    for (let i = dungeonMonsters.length; i--;) if (dungeonMonsters[i].swept ?? dungeonMonsters[i].gone) dgRemove(dungeonMonsters[i]); // 쓰러져 사라짐: 먼지가 가라앉으면 치우고(swept, 보스는 gone 이 그때다) 다시 나타나지 않는다 (뒤에서부터: 빼도 차례가 안 꼬인다)
  }
  if (me && (roomAt(me.x, me.z) !== inRoom || roomFloor(me.x, me.z) !== inFloor)) showRoom(roomAt(me.x, me.z), roomFloor(me.x, me.z));
  race.update(now / 1000);
  monRush.update(now / 1000);
  abyss.update(now / 1000, realDt, me, cam.yaw, onAbyss ? { ...trapOps, sid: monCtx.sid, people: trapPeople(), monsters: abyss.monsters } : null);
  if (onRush && rushDrops.size) rushLand();
  if (onRush) for (let i = rushMonsters.length; i--;) if (rushMonsters[i].swept ?? rushMonsters[i].gone) rushRemove(rushMonsters[i]); // 쓰러져 사라진 것은 치운다 (다시 나타나지 않는다)
  if (me && inRace(me.x, me.z) !== onRace) showRace(!onRace);
  // 체력이 가득한데 꽂힌 지 1.5초 넘은 화살은 뺀다: 다시 일어날 때 알림을 놓쳐도 (맞으면 체력은 금방 준다)
  if (onArena && me) {
    if (duel.fullHp(room?.sessionId)) arrows.unstick(me.root, 1500);
    for (const [sid, o] of others) if (duel.fullHp(sid)) arrows.unstick(o.char.root, 1500);
  }
  if (me && inArena(me.x, me.z) !== onArena) showArena(!onArena);

  // 안개 늪 진흙물: 학생의 모든 빠르기(걷기·달리기·점프·공격·스킬 동작·기 모으기)가 느려진다. 몬스터는 그대로
  const mudK = (c) => (inMud(c) ? SWAMP_MUD_SLOW : onMount && c && mountDriftAt(c.x, c.z) ? MOUNT_DRIFT_SLOW : 1); // 설산 깊은 눈더미도 같은 셈
  const myDt = dt * mudK(me);
  if (me) updateMe(myDt);
  statusFxTick(now);
  buffTick(now);
  updateOthers(now);
  if (room?.state.players) { // 굴리는 눈덩이 (client/src/snow.js)
    const rolling = [];
    room.state.players.forEach((p, sid) => { if (p.sb) rolling.push([sid, sid === room.sessionId ? me : others.get(sid)?.char, p.sb]); });
    snowView.balls(rolling);
  }
  cafeStep(dt);

  // 카메라는 부드럽게 따라감. exp 로 줄여야 장면 빠르기가 출렁여도 캐릭터가 화면에서 앞뒤로 떨리지 않는다
  const eye = (onArena && others.get(duel.watch())?.char) || me; // 대결장에서 쓰러지면 살아 있는 팀원을 따라 본다
  if (me && fpsOn()) camTarget.set(me.x, 0, me.z); // 1인칭은 미끄러지지 않고 바로
  else if (me) camTarget.lerp(camWant.set(eye.x, 0, eye.z), 1 - Math.exp(-dt * 5));
  else camTarget.set(Math.sin(now / 6000) * 6, 0, 3 + Math.cos(now / 6000) * 4); // 입장 전: 천천히 둘러보기
  // 언덕: 카메라도 발밑 땅 높이를 스르르 따라 오르내린다 (한 걸음마다 덜컹이지 않게 부드럽게)
  camLift += (terrainH(camTarget.x, camTarget.z) - camLift) * (1 - Math.exp(-dt * 4));
  // V: 카메라가 등 뒤로 돌아간다. 스프링(임계 감쇠)이라 스르르 빨라졌다 스르르 멈춘다.
  // 목표는 V 를 누른 순간 정해진다: 맞추는 동안 캐릭터가 돌아도 카메라가 쫓아 돌지 않는다
  if (me && local.recenter != null) {
    const diff = local.recenter - cam.yaw;
    const w = RECENTER_RATE;
    if (Math.abs(Math.atan2(Math.sin(diff), Math.cos(diff))) < 0.01) { local.recenter = null; saveCam(); }
    local.yawVel = (local.yawVel ?? 0) + (Math.atan2(Math.sin(diff), Math.cos(diff)) * w * w - 2 * w * (local.yawVel ?? 0)) * realDt;
    camGoal.yaw = cam.yaw += local.yawVel * realDt; // 스프링이 이미 부드러우니 목표도 함께 옮긴다
  } else if (local.yawVel) { local.yawVel = Math.abs(local.yawVel) < 1e-3 ? 0 : local.yawVel * Math.exp(-realDt * 6); camGoal.yaw = cam.yaw += local.yawVel * realDt; } // 멈출 때도 스르르
  const ease = 1 - Math.exp(-realDt * CAM_EASE);
  cam.yaw += (camGoal.yaw - cam.yaw) * ease;
  cam.pitch += (camGoal.pitch - cam.pitch) * ease;
  cam.zoom *= (camGoal.zoom / cam.zoom) ** (ease * 0.7); // 거리는 배율로 (가까울 때·멀 때 똑같은 느낌), 조금 더 느긋하게
  const raidCam = onRaid ? RAID_CAM : 1; // 레이드: 거대 보스가 화면에 들어오게 멀리
  const d = cam.dist * camScale * cam.zoom * raidCam;
  VIEW.reach = viewReach(cam.zoom * camScale * raidCam, camera.aspect); // 둥근 지평선 너머 먼 나무·풀·몬스터를 안 그릴 거리
  VIEW.eye = camera.position; // 장미처럼 작은 것은 카메라 눈 거리로 모양을 고른다 (materials.js instancedCells eye)
  // 서버는 이 거리 안의 친구만 보내 준다: 5m 넘게 바뀌면 알리되 0.5초에 한 번까지만 (휠을 굴리는 동안 쏟아지지 않게)
  if (room && Math.abs(VIEW.reach - sentReach) > 5 && now - sentReachAt > 500) {
    sentReach = VIEW.reach;
    sentReachAt = now;
    room.send('reach', Math.round(VIEW.reach));
  }
  const pitch = onRaid ? Math.min(cam.pitch, RAID_PITCH) : cam.pitch; // 레이드: 낮게 눕혀 거대 보스의 몸이 위로 잘리지 않게 (저장된 각도는 그대로)
  camOffset.set(Math.sin(cam.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(cam.yaw) * Math.cos(pitch));
  camera.position.copy(camTarget).addScaledVector(camOffset, d);
  camera.position.y += camLift;
  // 잠자리채로 잡는 순간: 카메라가 살짝 다가가며 떨렸다가 돌아온다
  if (local.camKick > 0) {
    local.camKick = Math.max(0, local.camKick - realDt / 0.28);
    const k = local.camKick * local.camKick;
    camera.position.addScaledVector(camOffset, -d * 0.06 * k);
    camera.position.y += Math.sin(now * 0.08) * 0.05 * k;
  }
  // 낮게 내릴수록 바라보는 점을 위로 올려 고개를 든다 (0.3 이상에선 예전 그대로)
  const lookUp = Math.max(0, CAM_LOOKUP_FROM - pitch) * CAM_LOOKUP_GAIN;
  const normalLook = lookV.set(camTarget.x, 0.8 + camLift + Math.tan(lookUp) * d, camTarget.z);
  camera.lookAt(normalLook);
  slingCamera(normalLook, realDt); // 새총을 겨누는 동안은 어깨 뒤 조준 시점으로
  fitCamera(); // 피팅룸: 거울 쪽에서 정면으로
  salonCamera(realDt); // 미용실 의자: 얼굴 앞에서 얼굴·머리를 가까이
  if (!me) talk.end(); // 접속이 끊겨 다시 들어오는 동안
  talk.update(realDt);
  talkCamera(realDt); // 고양이와 이야기: 둘 곁으로 다가간다
  const fps = fpsOn();
  if (me) me.root.visible = !fps && !deco.on; // 1인칭: 내 몸은 안 그린다 · 집을 꾸밀 때도 가구를 가리지 않게
  const wantFov = fps ? 70 : fitBlend ? 48 : 38; // 피팅룸: 좁은 칸에서 온몸이 보이게 넓게
  if (Math.abs(camera.fov - wantFov) > 0.01) { // 1인칭은 넓게 보고, 바위에 바짝 붙어도 잘리지 않게 가까이까지 그린다
    camera.fov = wantFov;
    if (!fitBlend && !salonBlend) camera.near = fps ? 0.1 : 0.5; // 피팅룸·미용실 의자는 저마다 정한다
    camera.updateProjectionMatrix();
  }
  if (fps) {
    const { eye, fwd } = fpsAim();
    camera.position.copy(eye);
    camera.lookAt(eye.add(fwd));
    me.label.visible = false;
    slingCross.style.display = 'block';
  }
  if (hitShake) { // 맞았을 때 흔들림 (1인칭·3인칭): 0.35초 동안 잦아든다 (그림만, 조준은 fpsAim 이라 그대로)
    hitShake.t += realDt;
    const fade = Math.max(0, 1 - hitShake.t / (hitShake.time ?? HIT_SHAKE.time)) ** 2 * hitShake.k; // 보스가 쿵 할 땐 조금 더 길게 (time)
    const w = hitShake.t * HIT_SHAKE.freq;
    camera.rotateX(Math.sin(w * 1.3) * HIT_SHAKE.rot * fade);
    camera.rotateY(Math.sin(w) * HIT_SHAKE.rot * fade);
    camera.rotateZ(Math.sin(w * 0.7) * HIT_SHAKE.roll * fade);
    if (fade <= 0) hitShake = null;
  }
  if (deco.on && (!me || !myHome() || (deco.kind === 'room' ? inRoom !== myLot : inRoom || onField || !myHome().at))) deco.close(); // 집에서 나가졌다 (접속이 끊김 · 선생님이 부름 …)
  deco.update(realDt); // 집 꾸미기: 위에서 내려다보는 시점으로
  // 조준원: 지금 쏘면 화살이 날아갈 수 있는 범위 (당길수록 작아진다)
  aimRing.style.display = fps ? 'block' : 'none';
  if (fps) {
    aimMoveStep(realDt);
    const d = Math.round(2 * Math.tan(fpsSpread()) / tanHalf() * innerHeight / 2);
    if (aimRing.style.width !== `${d}px`) aimRing.style.width = aimRing.style.height = `${d}px`;
    aimRing.classList.toggle('drawn', fpsDraw() >= 1);
  }
  const hideCursor = fps && !fpsMenuOpen();
  if (canvas.style.cursor !== (hideCursor ? 'none' : '')) canvas.style.cursor = hideCursor ? 'none' : ''; // 1인칭: 커서 대신 가운데 조준선
  local.crouchK = (local.crouchK ?? 0) + ((local.crouch ? 1 : 0) - (local.crouchK ?? 0)) * Math.min(1, realDt * 12); // 앉고 일어설 때 눈높이가 부드럽게
  fpsBow.update(realDt, { on: fps, moving: fps && input.read().mag > 0, ready: local.arrows > 0 && !local.reloadAt, draw: fpsDraw() });
  // 멀리 볼수록 안개를 옅게 (멀리 빼도 내 주변이 뿌옇게 되지 않게)
  // 안개 늪: 들어가면 2초쯤에 걸쳐 물안개가 짙어진다 (가까운 곳만 보이고 멀리는 회녹색에 묻힘 · 화면 가장자리도 뿌옇게)
  weather.mist += ((onSwamp && !inRoom ? 1 : dungeon.mist) - weather.mist) * Math.min(1, realDt * 1.2);
  if (weather.mist < 0.002) weather.mist = 0;
  const mistO = (weather.mist * (1 - weather.night * 0.6)).toFixed(2); // 밤에는 흰 안개가 화면에 뜨지 않게 옅게
  if (swampMist.style.opacity !== mistO) swampMist.style.opacity = mistO; // 바뀔 때만 (늪에 머무는 동안은 손대지 않는다)
  swampMist.classList.toggle('off', !weather.mist);
  swampMist.classList.toggle('lite', LOW); // 가벼운 모드: 흘러가는 안개 덩어리는 빼고 가장자리 뿌연 것만
  scene.fog.density = FOG_DENSITY / Math.max(1, cam.zoom * camScale) * (onArena || onRaid ? 0.35 : 1) * weather.fogMul * (1 + weather.mist * SWAMP_FOG) * (1 + (onMount ? mount.storm : 0) * MOUNT_FOG);
  if (inRoom) scene.fog.density = Math.max(scene.fog.density, 0.0135); // 건물 안: 카메라를 멀리 빼도 먼 바닥 끝(그리는 거리 150m)은 안개에 다 묻히게 (배경과 경계가 안 보이게) // 대결장·레이드: 맵이 넓어 멀리까지 보이게 · 비·눈 오는 날은 짙게
  setCurveCenter(camTarget.x, camTarget.z, cam.yaw);
  // 둥근 지평선의 중심을 정한 뒤에 캐릭터를 내린다 (한 프레임 늦으면 걸을 때 발이 땅과 어긋남)
  // 그물이 턱 막히면 내 캐릭터만 잠깐 그 자세로 멈췄다가 휘두르기를 그만둔다 (세상과 카메라는 그대로 흘러 렉처럼 보이지 않는다)
  if (local.netStuck > 0) {
    local.netStuck -= realDt;
    if (local.netStuck <= 0 && NET_ANIMS.has(local.act)) local.actLeft = 0;
  }
  if (me) { me.setLod(lodLv(me, true)); me.update(local.netStuck > 0 ? 0 : myDt); }
  checkNetCatch();
  // 화면 밖 학생은 숨기고 움직이지도 않는다 (숨기지 않으면 보이지 않아도 매 장면 뼈대를 계산한다).
  // 동작 중이면 화면 밖이어도 움직인다: 화면 밖에서 쏜 화살·휘두른 타격이 그 동작의 '맞는 순간'에 나온다
  camera.updateMatrixWorld();
  updateHole();
  viewFrustum.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  // 내게서 FAR_ANIM(m)보다 먼 학생은 두 장면에 한 번만 움직인다 (그동안 흐른 시간을 모아서): 팔·도구 자세 계산이 한 명당 0.2ms 라 여럿이면 크다
  frameNo++;
  let nth = 0;
  const fineR = FRIEND_FINE * Math.min(1, Math.sqrt(FINE_MAX / Math.max(1, fineNear)));
  fineNear = 0;
  for (const [sid, { char }] of others) {
    viewSphere.center.set(char.x, char.root.position.y + 1, char.z); // 높이도 넣는다: 설산처럼 땅이 높은 곳에서는 y 1 에 둔 공이 화면 밖이라 친구가 안 보였다 (2027-01-02)
    char.root.visible = viewFrustum.intersectsSphere(viewSphere) && !hidesTalk(char);
    char.lag = (char.lag ?? 0) + (dt + rawDt - realDt) * mudK(char); // 진흙물에 선 친구도 동작이 느리게 (내 화면과 맞게) · 느린 기기(초당 20장 아래)에서도 실제 시간대로: 0.05초로 막힌 만큼 느려지면 다음 동작이 먼저 와서 구르기가 거꾸로 선 채 끊긴다
    if (!char.root.visible && char.actLeft <= 0) continue;
    const far = Math.hypot(char.x - camTarget.x, char.z - camTarget.z);
    const lines = !noLines && far < LINE_FAR + (char.noLine ? 0 : 2); // +2m: 경계에서 켜졌다 꺼졌다 깜빡이지 않게
    if (lines === !!char.noLine) char.setOutline(lines);
    if (char.root.visible && far < FRIEND_FINE) fineNear++;
    char.setLod(lodLv(char, far < fineR - (char.lodLv === 2 ? Math.min(2, fineR / 4) : 0)));
    if ((frameNo + nth++) % 2 && far > FAR_ANIM) continue;
    char.update(Math.min(char.lag, 0.2)); // 화면 밖에 오래 있다 돌아왔으면 한꺼번에 넘기지 않는다
    char.lag = 0;
  }
  { // 고양이는 내가 어디 있든 늘 움직인다 (이 화면이 맡았으면 모두의 고양이를 움직이는 것이라서)
    catPeople.length = 0;
    if (me) catPeople.push(me);
    for (const { char } of others.values()) catPeople.push(char);
    // 고양이도 학생처럼: 화면 밖이면 안 그리고, 멀면 외곽선을 뺀다 (고양이 5마리가 그리기 횟수의 1/3이었다).
    // 움직임은 화면 밖이어도 계속 계산한다: 일하는 동작의 시간(actLeft)이 char.update 에서 흐른다
    for (const list of CAT_LISTS) for (const { char } of list) {
      viewSphere.center.set(char.x, char.root.position.y + 1, char.z);
      char.root.visible = !!char.root.parent?.visible && viewFrustum.intersectsSphere(viewSphere) && !hidesTalk(char);
      const far = Math.hypot(char.x - camTarget.x, char.z - camTarget.z);
      char.resting = !char.root.visible && (far > VIEW.reach + 5 || !char.root.parent?.visible); // 돌아봐도 안 보일 만큼 멀거나 다른 맵: 자세 계산을 쉰다 (character.js rest)
      char.animEvery = !char.root.visible ? 4 : far > FAR_ANIM ? 2 : 1; // 자세 계산 간격 (cat-npcs.js)
      const lines = !noLines && far < LINE_FAR + (char.noLine ? 0 : 2);
      if (lines === !!char.noLine) char.setOutline(lines);
      char.setLod(lodLv(char));
    }
    catNpcs.update(dt, catPeople);
    mercs.update(dt);
    { const st = monRush.state, k = onRush && me ? rushSlot(me.x, me.z) : -1; rushMerc.update(dt, { i: st.merc, k, me, fight: st.phase === RUSH_PHASE.fight, boss: st.round > 0 && st.round % RUSH.bossEvery === 0 }); }
  }
  museumView.tick(performance.now() / 1000); // 박물관: 물고기 헤엄 · 곤충 날기
  if (me) clothesView.update(me.x, me.z, !!clothOpen?.acc); // 옷가게 마네킹: 가까운 것만 이름표 (소품샵 창을 열면 숨긴다)
  const wxNow = onMount ? 'snow' : onRace || onDesert || onAbyss || dungeon.cave ? 'clear' : room?.state.wx;
  Character.rainOut = inRoom === 0 && (wxNow === 'rain' || wxNow === 'snow'); // 우산: 비·눈 오는 바깥에서 편다
  if (me) me.umbrellaShow = !!(clothOpen?.acc || clothOpen?.wardrobe); // 소품샵·옷장에서는 써 볼 때 실내에서도 편다
  checkNetBonks(); // 다른 학생들도 움직인 뒤에
  // 화면 밖 몬스터는 두 장면에 한 번만 움직인다 (그동안 흐른 시간을 모아서 넘긴다): 들판 27마리의 움직임 계산이 장면당 3.5ms 라 크다
  // 공은 넉넉히 6m: 높이 나는 종류(구구·깍깍이)와 둥근 지평선으로 내려 그려지는 만큼
  // 화면 안이어도 보이는 거리(VIEW.reach)보다 멀면 몬스터를 통째로 숨긴다: 둥근 지평선 너머라 땅에 가려 안 보이는데 화면 안으로 잡혀 그려지던 것
  // (+3m: 높이 나는 종류)
  const monFar = VIEW.reach + 3;
  let mi = 0;
  const ctx = monPeople();
  // 보이기·외곽선·가벼운 몸을 정하고 [내게서 거리, 보이는지]
  const showMon = (m) => {
    viewSphere.center.copy(m.root.position);
    viewSphere.radius = m.cullR ?? 6; // 레이드 보스는 몸이 커서 더 큰 공
    const far = Math.hypot(m.root.position.x - camTarget.x, m.root.position.z - camTarget.z);
    const seen = far < monFar && viewFrustum.intersectsSphere(viewSphere);
    m.root.visible = seen;
    const camFar = seen ? camera.position.distanceTo(m.root.position) : 0;
    for (const b of m.root.userData.batches) {
      if (b.userData.batched || b.userData.isOutline) b.visible = seen && !(b.userData.isOutline && far > LINE_FAR); // 휘는 몸은 동작이 숨기기도 해서 건드리지 않는다. 먼 몬스터는 학생처럼 외곽선을 뺀다 (한 마리 삼각형의 절반)
      const lod = b.userData.lod; // 먼 몬스터는 가벼운 몸 (plaza-monsters.js shareBatches)
      if (lod && seen) { const back = b.geometry === lod[1] ? 2 : 0; b.geometry = lod[camFar > MON_CAM_LO - back || far > (b.userData.isOutline ? LINE_LO : BODY_FAR) - back ? 1 : 0]; } // back: 경계에서 왔다 갔다 하지 않게
    }
    const lods = m.root.userData.lods; // 보스의 가벼운 모양 (forestboss.js): 카메라가 멀 때만, 바뀔 때만 갈아 끼운다
    if (lods && seen) {
      const lite = camera.position.distanceTo(m.root.position) > BOSS_CAM_LO - (m.root.userData.lite ? 3 : 0); // 3m: 경계에서 왔다 갔다 하지 않게
      if (lite !== !!m.root.userData.lite) { m.root.userData.lite = lite; for (const [o, hi, lo] of lods) o.geometry = lite ? lo : hi; }
    }
    shownMon.far = far;
    return seen;
  };
  for (const m of hereMonsters()) {
    m.lag = (m.lag ?? 0) + dt;
    const seen = showMon(m), { far } = shownMon;
    // 화면 밖이거나 MON_FAR_ANIM(m)보다 멀면 두 장면에 한 번만 (들판 97마리 중 화면 안 25마리도 대부분 30m 넘게 떨어져 손톱만 하다)
    // 보이는 거리 밖(둥근 지평선 너머, 들판 97마리 중 70마리)은 네 장면에 한 번만: 움직임 계산이 들판 한 장면 시간의 3분의 1이었다
    if (far >= monFar && m.calm) { m.lag = 0; continue; } // 보이는 거리 밖에서 한가하면 재운다: 움직임 계산을 건너뜀 (plaza-monsters.js calm)
    if ((frameNo + mi++) % (far >= monFar ? 4 : !seen || far > MON_FAR_ANIM ? 2 : 1)) continue;
    if (ctx) { ctx.mon = m; ctx.taunt = taunts.by(m); }
    m.update(Math.min(m.lag, 0.1), me, ctx);
    m.lag = 0;
  }
  for (const m of ranchMons) { // 사육장 몬스터 (마을에서 가까울 때만)
    // 예전에는 가깝기만 하면 화면 밖이어도, 멀어도 고운 몸에 외곽선까지 그려 광장 장면 삼각형의 3분의 1이었다: 들판 몬스터와 똑같이 가린다
    m.lag = (m.lag ?? 0) + dt;
    const seen = showMon(m), { far } = shownMon;
    if (far >= monFar) { m.lag = 0; continue; }
    if ((frameNo + mi++) % (!seen || far > MON_FAR_ANIM ? 2 : 1)) continue;
    m.update(Math.min(m.lag, 0.1), me, null);
    m.lag = 0;
  }
  taunts.update(dt, hereMonsters(), tauntOk);
  syncMonsters(now);
  burnStep(performance.now());
  bleedStep(performance.now()); // 어쌔신 출혈
  myStatusStep(performance.now()); // 내 캐릭터에 걸린 몬스터 스킬 상태 이상 (출혈·중독 피해)
  freezeStep(dt);
  shockStep(performance.now());
  needleStep(dt);
  teslaStep(dt);
  jumpStep(performance.now());
  zapStep(performance.now() / 1000, performance.now());
  rogueStep(performance.now(), dt);
  archerStep(dt);
  viewSphere.radius = 3;
  storeChest.root.visible = !onField && storeChest.ready();
  storeChest.root.userData.shade = donateBox.root.userData.shade = true; // 땅에 그림자를 드리운다 (ground-shadow.js)
  donateBox.root.visible = !onField;
  if (villageBuild?.donate?.until) donateBox.set(villageBuild.donate); // 잔치가 끝나면 간판을 바꾼다 (바뀔 때만 다시 그린다)
  storeChest.open(shopOpen === 'store' || chestBusy(), dt);
  homes.group.visible = !onField && !inRoom;
  arrows.update(dt);
  flares.update(dt);
  if (local.execMon && !(EXECUTES.has(local.act) && local.actLeft > 0)) { local.execMon = null; execute.hold(null); } // 처형이 끊겼다 (쓰러짐 등)
  execute.update(dt);
  monTags.update(dt);
  starStorm.update(dt, camera, (char) => char.anim === ANIM.STAR_STORM);
  slashMarks.update(dt, camera);
  ninjaClones.step(performance.now(), dt);
  nets.update(dt);
  traps.update(dt, { monsters: hereMonsters(), snap: trapSnap });
  huntDogs.update(dt, {
    me, sid: room?.sessionId, name: myDog || DOG_NAME.none, monsters: hereMonsters(), bite: dogBite,
    active: !!me && myJ2 === 'hunt' && dogOn(myDg) && TOOLS[local.tool] === 'huntBow' && !onArena,
    coat: Math.max(0, dogCoat(myDg)), move: ab.move * (JOB2_TOOL.huntBow?.move ?? 1) * hasteMove(), // 개도 주인 이동 속도(신발·패시브)를 따라 빨라짐
    charOf: (sid) => others.get(sid)?.char, nameOf: (sid) => others.get(sid)?.p?.dog || DOG_NAME.none, coatOf: (sid) => Math.max(0, dogCoat(others.get(sid)?.p?.dg)),
  });
  huntHawks.update(dt, { owners: hawkOwners(), monsters: hereMonsters(), center: monCenter, strike: hawkHit });
  auraStep(dt);
  // 활을 당기는 동안: 지금 놓으면 화살이 날아갈 길을 희미하게 보여 준다 (당긴 만큼 길어진다)
  const aiming = me && local.act === ANIM.BOW_AIM && local.actLeft > 0 && me.anim === ANIM.BOW_AIM && me.aimAt != null;
  // 활 강타: 끝까지 당긴 뒤 기를 모으는 동안에도 (끝까지 당긴 길로) 보여 준다
  const striking = me && local.act === ANIM.STRIKE_BOW && me.anim === ANIM.STRIKE_BOW && local.actLeft > 0
    && actTime(local.act) - local.actLeft >= BOW_STRIKE.draw;
  // 차지샷: 1단계(끝까지 당김)부터 뗄 때까지
  const charging = me && local.act === ANIM.CHARGE && me.anim === ANIM.CHARGE && local.actLeft > 0 && actTime(local.act) - local.actLeft >= CHARGE.s1;
  const G = me && me.anim === local.act && local.actLeft > 0 && GATHER_SHOTS[local.act]; // 멀티샷 · 애로우붐: 다 당긴 뒤부터
  const gathering = !!G && actTime(local.act) - local.actLeft >= SKILLS[G.id].gather * G.draw;
  arrows.aimGuide(aiming || striking || charging || gathering ? me : null, aiming ? bowDrawn((me.time - me.aimAt) / bowSpec(TOOLS[me.tool]).draw) : 1, arrowWouldHit);
  FX.cam = camera; // 빛무리가 카메라를 보게
  FX.update(dt);
  HealerFx.update(dt);
  updateShows(dt);

  for (const list of onDungeon ? [dungeon.labels] : onForest ? [forest.labels] : onSwamp ? [swamp.labels] : onRaid ? [raidMap.labels] : onAbyss ? [abyss.labels] : onRush ? [monRush.labels] : onDesert ? [desert.labels] : onMount ? [mount.labels] : onField ? [field.labels] : [village.labels, homes.labels, race.labels, duel.labels]) {
    for (const label of list) {
      const b = label.userData.base;
      label.position.set(b.x, b.y - curveDrop(b.x, b.z), b.z);
    }
  }

  const rT0 = performance.now();
  const progs0 = renderer.info.programs?.length ?? 0;
  const tex0 = renderer.info.memory.textures;
  const geo0 = renderer.info.memory.geometries;
  clouds.update(now / 1000, camera, !inRoom); // 건물 안에는 하늘이 없다
  buildSites.setLights(weather.tod, weather.dark, realDt); // 밤에 건물 창 불 (영업시간이 끝나면 꺼짐)
  homes.setLights(weather.tod, weather.dark, realDt); // 집 창 불 (늦은 밤엔 꺼짐)
  weather.update(realDt, now / 1000, dungeon.cave || onAbyss ? 0.35 : (room?.state.tod ?? 3500) / 10000, (onMount ? 'snow' : onRace || onDesert || onAbyss || dungeon.cave ? 'clear' : room?.state.wx) || 'clear', me, camera, inRoom !== 0, room?.state.day ?? 0); // 굴 속은 늘 낮 밝기 (밤이면 보스와 바닥 표시가 안 보였다) · 경주장·사막은 날씨 없이 늘 맑음
  showSky();
  SEASON.mode.value = weather.trees.mode; SEASON.k.value = weather.trees.k; SEASON.snow.value = weather.trees.snow; SEASON.ground.value = weather.trees.ground;
  setObjSnow(inRoom !== 0 ? 0 : weather.trees.ground); // 집 안 가구에는 눈이 안 쌓인다
  decorView.tick(realDt, decorRiders(), weather.night, loading.isConnected ? 100 : 4); // 마을 꾸밈: 새로 생긴 것은 뿅 · 불빛은 둥실 · 그네·시소는 탄 사람과 함께 움직인다
  // 자리 계산은 위에서 보이기·자리를 다 정한 뒤에 한 번 (꾸밈 뿅·그네도 같은 장면에 맞는 자리로 그려진다)
  for (const o of scene.children) if (o.visible) { if (o.userData.map) updateShown(o); else o.updateMatrixWorld(true); } // 숨긴 것 아래는 건너뜀 (scene.matrixWorldAutoUpdate 끔)
  // 로딩 화면이 덮은 동안에도 굽는다: 첫 굽기의 셰이더 준비가 들어온 뒤에 걸리지 않게
  groundShadow.update(realDt, sun, camTarget.x, camTarget.z, SUN_SHADE_ON === '0' || (LOW && SUN_SHADE_ON !== '1') || !sunShadeHere() || onRace || onArena || inRoom !== 0 ? 0 : weather.shine);
  // 로딩 화면이 덮은 동안에는 첫 장면과 걷기 직전 장면만 그린다: 안 보이는 장면을 매번 그리느라 셰이더 준비가 늦어졌다
  if (!loading.isConnected || !firstDrawn || coverReady) { groundShadow.feet(camera); renderer.render(scene, camera); }
  const rT1 = performance.now();
  if (!firstDrawn) {
    firstDrawn = true;
    firstDrawnAt = performance.now();
    performance.measure('first-frame', { start: now }); // 점검용: 첫 장면(셰이더 컴파일·도형 올리기)에 걸린 시간
  } else {
    // 로딩 화면이 떠 있는 동안은 한 장면에 여러 개(100ms 까지) 만든다: 어차피 가려져 있으니 빨리 끝내는 게 낫다. 게임 중이면 한 장면에 하나만
    const until = performance.now() + (loading.isConnected ? 100 : 0);
    while (warmStep() && performance.now() < until);
  }
  // 로딩 화면이 떠 있는 동안은 한 장면에 여러 단계(40ms 까지): 몸을 조각내어 만들어도 로딩이 길어지지 않게. 게임 중이면 한 장면에 한 단계만
  // 한 친구를 만들다 오류가 나면 그 친구만 버린다: 그대로 두면 장면마다 같은 오류로 이 뒤(다른 친구 움직이기·그리기)가 멈춘다
  try { for (const until = performance.now() + (loading.isConnected ? 40 : 0); buildPending() && performance.now() < until;); } catch (e) {
    const b = pendingChars.get(pendingAt);
    try { b?.char?.dispose(); } catch { /* 반쯤 만든 몸 */ }
    pendingChars.delete(pendingAt);
    if (frameErrs++ < 3) { console.error(e); room?.send('err', `[친구 만들기] ${String(e?.stack ?? e).slice(0, 580)}`); }
  }
  // 로딩 화면은 셰이더 미리 준비(warmStep)가 다 끝난 뒤에 걷는다. 새로 고쳐 자동으로 돌아오는 중이면 내 캐릭터와 둘레 친구들까지 그린 뒤에:
  // 안 그러면 로딩 화면이 걷히자마자 입장 처리(0.2~0.4초)와 내 캐릭터 첫 그리기(0.4~0.6초)로 화면이 두 번 멈췄다 (2026-12-01 기록)
  // shortcut: 첫 장면 뒤 40초가 지나면 그냥 걷는다 (아주 느린 기기). 새로 고쳐 돌아오는데 8초가 지나도 서버에 못 붙었으면 바로 걷는다 ("연결이 끊겼어요" 안내가 보여야 한다)
  // 화면을 연 때가 아니라 첫 장면부터 잰다: 태블릿은 게임 코드를 처음 돌리는 데만 25~40초가 걸려, 준비가 하나도 안 됐는데 첫 장면에서 바로 걷혔다.
  // 그래서 남은 준비(셰이더·그림 200장)를 게임 중에 하느라 들어온 뒤 30초 동안 1초씩 여러 번 멈췄다 (2026-12-23 테스트판2 기록: 멈춤 73번 중 55번이 들어온 지 1분 안)
  // 입장 버튼으로 들어갈 때(waitMeUntil)도 내 캐릭터와 둘레 친구들까지 그린 뒤에 걷는다 (coverUntilMe). 10초가 지나면 그냥 걷는다
  // 지역 이동 가림막(zoneCover)은 둘레 친구들을 기다리지 않는다: 친구가 많은 마을로 돌아올 때마다 몇 초씩 덮였다. 친구는 걷힌 뒤 장면마다 조금씩 만들어져 나타난다
  const waitMe = autoResume || waitMeUntil > 0;
  // villageBuild: 마을 건물·꾸밈을 처음 세우는 것(태블릿 0.4~0.6초)도 로딩 화면 뒤에서 (2026-12-16 테스트 서버 기록 [멈춤] '통신 village' 1위)
  if (loading.isConnected && !landNow && ((warm.done && !(onForest && !forest.ready) && !fieldBusy && !(zoneCover && (zoneHeld || zoneBusy())) && (!waitMe ||(me && (zoneCover || !pendingChars.size) && villageBuild && !decorView.busy()))) || (waitMeUntil ? now > waitMeUntil : now > firstDrawnAt + 40000)
    || (autoResume && !room && now > firstDrawnAt + 8000))) {
    if (coverReady) uncover(); else coverReady = true;
  }
  if (loading.isConnected) showLoad();
  if (warm.done) countLate(); // 미리 준비한 뒤 새로 생긴 셰이더 (서버 기록 [늦은 셰이더])
  if (me && onArena) { // 대결장 이름표: 우리 팀 푸른색 · 상대 팀 붉은색 (마을로 나가면 party.dots 가 파티 색으로 되돌린다)
    for (const [sid, o] of others) o.char.setParty(duel.tag(sid));
    me.setParty(duel.tag(room?.sessionId));
  }
  guideTick(realDt); // 길 안내 노란 화살표
  taleTick(realDt); // 고양이 이야기 머리 위 표시
  questMarkTick(realDt); // 메인 퀘스트 고양이 머리 위 표시
  boardMarkTick(); // 안 읽은 선생님 공지: 게시판 위 느낌표
  if (me) {
    const dots = onArena ? NO_DOTS : party.dots(); // 미니맵이 숨어 있어도 부른다: 파티원 이름표 색도 여기서 맞춘다
    party.tick(stats.hp / ab.hpMax, myShield.left() / ab.hpMax, onArena, mercs.healerNear(me.x, me.z), myBuffs.filter((b) => b[2] == null)); // 파티원 미니 체력바: 내 체력·보호막·버프 알리기 (맞힐 때마다 바뀌는 쌓이는 버프는 빼고) · 대결장에서는 숨기기
    if (!zoneHeld && !landNow && !$id('minimap').classList.contains('hidden')) { // 숨긴 미니맵(던전·집 안)은 그리지 않는다. 사막·설산 지도는 높이 지도로 칠하므로 땅을 다 만든 뒤에
      mapChars.length = 0;
      for (const [sid, o] of others) if (!onArena || duel.ally(sid)) mapChars.push(o.char); // 대결장: 상대 팀은 미니맵에 안 보인다
      minimap.draw(me, mapChars, cam.yaw, dots, myHome()?.at ?? null, questMarkOn && { ...questCatAt(), mark: questNow.mark }, mercs.marks(onDesert ? 'desert' : onMount ? 'mount' : onForest ? 'forest' : onSwamp ? 'swamp' : onField ? 'field' : ''));
    }
  }

  trackPerf(rawDt, behindLoading);
  const fEnd = performance.now();
  Object.assign(pf, { logic: rT0 - now, render: rT1 - rT0, after: fEnd - rT1, total: fEnd - now,
    prog: (renderer.info.programs?.length ?? 0) - progs0, tex: renderer.info.memory.textures - tex0,
    geo: renderer.info.memory.geometries - geo0, calls: renderer.info.render.calls, field: onField ? 1 : 0 });
  fpsFrames++;
  fpsTime += realDt;
  if (fpsTime >= 0.5) {
    ui.fps.textContent = `${Math.round(fpsFrames / fpsTime)} FPS${AUTO_LOW ? ' · 가벼운' : ''}${qStep ? ` · 화질 -${qStep}` : ''}`;
    $id('quality-btn').classList.toggle('hidden', !(qStep || AUTO_LOW));
    // 자동 화질: 2초 넘게 27fps 에 못 미치면 한 단계씩 낮춘다. 고화질이면 먼저 가벼운 모드로 (풀·나무 수와 안티에일리어싱은
    // 처음 만들 때 정해져 화면을 새로 고쳐 바꾼다, 이 탭에 기억) → 다른 학생 외곽선 끄기 → 해상도 0.5배까지(20%씩)
    // 해상도는 화면 전체가 흐려져 가장 티가 나므로 맨 나중에 (외곽선은 그리기 횟수가, 해상도는 화면 칠하기가 벅찬 기기에 듣는다)
    // 해상도만은 10초 넘게 넉넉히 빠르면(한 장면 20ms 안) 한 단계씩 되돌린다: 들어올 때·창을 오갈 때 잠깐 느린 탓에 0.5배로 굳어 흐렸다. 되돌린 뒤 다시 느려지면 그 탭에서는 그만
    // shortcut: 가벼운 모드·외곽선은 되돌리지 않는다 (새로 고쳐야 바뀐다), 메뉴의 '화질 되돌리기'로 처음 화질로
    // 기준은 27fps: 화면이 30Hz 인 기기는 멀쩡해도 딱 30fps 라, 30을 기준으로 하면 끝 단계까지 내려가 (기억까지 돼) 머문다
    slowFor = slowFrames > 5 && slowTime / slowFrames > 1 / 27 ? slowFor + 1 : 0;
    fastFor = slowFrames > 5 && slowTime / slowFrames < 1 / 50 ? fastFor + 1 : 0;
    const prTop = Math.min(devicePixelRatio, LOW ? 0.75 : 1);
    slowFrames = slowTime = 0;
    // 가벼운 모드는 10초 넘게 느릴 때만: 2초로 하니 잘 돌던 태블릿(직전 1분 평균 53fps)도 잠깐 느린 탓에 내려가 수업 기기 88%가 가벼운 모드였다 (2026-12-21 기록)
    if (slowFor >= 20 && !LOW && params.get('q') !== 'high') { // ?q=high 는 새로 고쳐도 고화질이라 되풀이되므로 아래 단계로
      // 예전에는 새로 고쳐 바꿨다: 그때마다 마을을 다시 만드느라 3~4초 멈췄다 (2026-12-01 수업: 3시간에 27번)
      goLow();
      slowFor = -4; // 낮춘 효과가 보일 때까지 잠깐 기다린다
    } else if (slowFor >= 4 && (LOW || params.get('q') === 'high') && (renderer.getPixelRatio() > 0.5 || !noLines)) {
      if (!noLines) {
        noLines = true;
        for (const o of others.values()) o.char.setOutline(false);
      } else {
        if (raised) raiseLock = true; // 되돌린 해상도가 벅찼다
        renderer.setPixelRatio(Math.max(0.5, renderer.getPixelRatio() * 0.8));
      }
      qStep++;
      slowFor = -4; // 낮춘 효과가 보일 때까지 잠깐 기다린다
    } else if (fastFor >= 20 && !raiseLock && renderer.getPixelRatio() < prTop) {
      renderer.setPixelRatio(Math.min(prTop, renderer.getPixelRatio() / 0.8));
      raised = true;
      qStep = Math.max(0, qStep - 1);
      fastFor = 0;
    }
    fpsFrames = 0;
    fpsTime = 0;
  }
}
performance.mark('main-ready'); // 점검용: 마을·들판을 다 만든 때
// three 는 장면 함수가 오류를 던지면 다음 장면을 예약하지 않아 화면이 그대로 굳는다 (새로 고칠 때까지). 오류가 나도 다음 장면은 그리고, 무슨 오류인지 서버 기록에 남긴다
let frameErrs = 0;
let looping = false;
function startLoop() {
  if (looping) return;
  looping = true;
  renderer.setAnimationLoop((t, f) => {
    try { frame(t, f); } catch (e) {
      if (frameErrs++ < 3) { console.error(e); room?.send('err', String(e?.stack ?? e).slice(0, 600)); }
    }
  });
}
// 첫 장면은 셰이더를 다 같이 만들어 놓고 그린다: 바로 그리면 물체마다 셰이더를 하나씩 만들고 끝날 때까지 기다려, 첫 장면 하나에 3초가 걸렸다 (2026-12-26 측정).
// 로딩 화면이 덮고 있는 동안이다. 준비가 늦거나 실패해도 8초 뒤에는 그냥 시작한다
loadDone('build');
await paint();
renderer.compileAsync(scene, camera).then(startLoop, startLoop);
const firstTick = setInterval(() => { // 로딩 막대: 첫 장면 셰이더 가운데 다 만들어진 수 (나머지 반은 첫 장면 그리기)
  if (looping) { clearInterval(firstTick); return; }
  const ps = renderer.info.programs ?? [];
  if (ps.length) loadDone('first', 0.5 * ps.filter((p) => p.isReady()).length / ps.length);
}, 100);
setTimeout(startLoop, 8000);
if (import.meta.env.DEV) window.__game.frame = frame; // 점검용: 창이 가려져 있어도 한 장면에 드는 시간을 잴 수 있게
