// 마을 캐릭터: 쇼룸과 같은 주민 모델(createVillager)을 마을 이동·애니메이션에 연결한다
import * as THREE from 'three';
import { ANIM, COLORS, TOOLS, WORLD, WALK_SPEED, RUN_SPEED, bowSpec } from '../../shared/world.js';
import { curveDrop, footShadow, personShadow, footPose } from './materials.js';
import { measureShape } from './shadow-shape.js';
import { makeLabel, makeBubble } from './label.js';
import { createVillager, PRESETS } from './villager/villager.js';
import { ACTIONS, SHAKE, BOBBER, MOVE, bowDrawn, DIVE, EAT_MOUTH, eatReach } from './villager/actions.js';
import { RIDE } from './villager/camel-actions.js';
import { makeCamel } from './camel.js';
import { SLEDDING } from './villager/sled-actions.js';
import { makeSled } from './sled.js';
import { NINJA_JUMP, NINJA_DIVE } from './villager/ninja-actions.js';
import { GREAT_SLASH3C } from './villager/great-actions.js';
import { syncToon, mergeOutlines, mergeMeshes, mergeSkinned, batchRigid, addOutline, lodGeometry, shareArrays } from './villager/toon.js';
import { inDesert } from '../../shared/desert.js';
import { relicGeometry } from './village.js';
import { FX } from './fx.js';
import { drawFossil } from './fossil-art.js';
import { createEnhAura } from './enh-aura.js';
import { weaponMagic } from '../../shared/magic.js';
import { createShieldGlow } from './shield-glow.js';
import { fillTextEmoji } from './emoji-icons.js';

const wrapAngle = (d) => Math.atan2(Math.sin(d), Math.cos(d));
const RUN_SPEED_REF = 5.6;
// 스쿼시 & 스트레치 스프링: 감쇠를 크게 잡아 한 번 살짝 넘쳤다가 바로 자리 잡음 (뽀잉뽀잉 여러 번 튀지 않게)
const SQ_K = 260;
const SQ_C = 24;
const vA = new THREE.Vector3();
const vB = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
// 수갑 (세상 크기 m): 손목 고리 · 고리 사이 사슬 (길이 1 → 두 고리 사이만큼 늘인다)
const CUFF_MAT = new THREE.MeshStandardMaterial({ color: 0xc4ccd4, metalness: 0.7, roughness: 0.3 });
const CUFF_RING = new THREE.TorusGeometry(0.075, 0.018, 6, 16);
const CUFF_CHAIN = new THREE.CylinderGeometry(0.01, 0.01, 1, 6);
// 화석을 캤을 때 두 손으로 들어 보이는 화석 돌: 남보라 조약돌에 크림색 소용돌이·반짝이 (처음 쓸 때 한 번 만든다)
let fossilStone = null, relicJar = null; // relicJar: 사막에서 판 것은 토기 조각
// 먹기·마시기 동작 중 오른손에 든 그림: 그림 글자(🍑·🧪…) → 재질 (모든 캐릭터가 함께 쓴다)
const EAT_MATS = new Map();
function eatMat(icon) {
  if (!EAT_MATS.has(icon)) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const paint = () => { // 색연필 그림이 아직이면 그림 글자로 그렸다가, 다 되면 다시 그린다
      g.clearRect(0, 0, 64, 64);
      g.font = '46px serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      fillTextEmoji(g, icon, 32, 32, paint);
      map.needsUpdate = true;
    };
    paint();
    EAT_MATS.set(icon, new THREE.SpriteMaterial({ map, depthWrite: false }));
  }
  return EAT_MATS.get(icon);
}
function makeRelicJar() {
  const mesh = new THREE.Mesh(relicGeometry(), new THREE.MeshToonMaterial({ vertexColors: true }));
  mesh.scale.setScalar(SCALE * 0.9);
  addOutline(mesh, 0.01);
  return mesh;
}
function makeFossilStone() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  drawFossil(canvas.getContext('2d'), 256, { bg: '#4d5299' }); // 돌 가장자리(그림 밖)는 돌 테두리 색
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  // 동글납작한 돌. 앞뒤 면에 그림이 그대로 비치게 x·y로 무늬 자리를 정한다
  const geo = new THREE.SphereGeometry(1, 32, 20);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, (x + 1) / 2, (y + 1) / 2);
    pos.setXYZ(i, x * 0.115, y * 0.115, pos.getZ(i) * 0.045); // 동글납작한 조약돌
  }
  geo.computeVertexNormals();
  // 마을 그림체처럼 밝게: 그림을 조금 스스로 빛나게 해 그늘에서도 칙칙하지 않게
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.85, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.45 }));
  mesh.scale.setScalar(SCALE);
  addOutline(mesh, 0.01);
  return mesh;
}

// 주민 모델은 키 약 1.0 → 예전 캐릭터(약 1.7)와 같은 크기로
const SCALE = 1.7;
const LOW_LABEL = { crouch: 0.57, crouchWalk: 0.54, kneelAim: 0.29, kneelRelease: 0.29, kneelRelease2: 0.29 }; // 대결장에서 앉으면 이름표도 머리가 낮아진 만큼(m) 내려온다 (엄폐물 위로 이름표만 떠서 숨은 자리가 들키지 않게)
const OUTLINE_SCALE = 0.65;
const LABEL_Y = 2.0;
const TITLE_GAP = 0.29; // 칭호 표를 이름표 가운데에서 이만큼(m) 위에 (이름표 높이 0.32 · 칭호 0.23 의 반씩 + 틈)
const TUCK_DROP = 0.76; // 공중제비로 몸을 말았을 때 서 있을 때보다 키가 줄어드는 만큼 (이름표를 그만큼 내린다)
export const HAIR_COLORS = ['#3a2a22', '#a65a2e', '#e4b660', '#6b4a32', '#2f2622', '#d9604a', '#5a3d2b', '#c99a5b'];
const LOOKS = [
  { base: 'boy', hair: 'side' },
  { base: 'girl', hair: 'bob' },
  { base: 'boy', hair: 'calm' },
  { base: 'girl', hair: 'pony' },
  { base: 'boy', hair: 'twoblock' },
  { base: 'girl', hair: 'twin' },
  { base: 'boy', hair: 'bowl' },
  { base: 'girl', hair: 'long' },
];
// 서버에는 색 번호만 있으므로, 색 번호로 기본 모습을 정하고 꾸민 값(look)이 있으면 덮어쓴다 (누가 봐도 같은 모습)
export function lookFor(colorIndex, look = {}) {
  const i = colorIndex % COLORS.length;
  const def = LOOKS[i % LOOKS.length];
  const { base = def.base, ...rest } = look;
  return {
    ...PRESETS[base],
    hair: def.hair,
    hairColor: HAIR_COLORS[i % HAIR_COLORS.length],
    top: `#${COLORS[i].toString(16).padStart(6, '0')}`,
    crown: false,
    backpack: false,
    ...rest,
  };
}

// 발밑 그림자: 몸 전체를 둥근 지평선만큼 내리므로, 셰이더로 한 번 더 내리지 않는 재질을 쓴다
// 땅에 바짝 붙인다: 높이 띄우면 그림자가 신발 밑창을 덮어 발이 땅에 묻힌 것처럼 보인다 (겹침 깜빡임은 polygonOffset으로)
const shadowMat = footShadow(new THREE.MeshBasicMaterial({
  color: 0x2a3b1a, transparent: true, opacity: 0.24, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
}), true);

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

const BASE = { [ANIM.CAMEL]: 'camelRide', [ANIM.SLED]: 'sledRide', [ANIM.IDLE]: 'idle', [ANIM.WALK]: 'walk', [ANIM.RUN]: 'run', [ANIM.CROUCH]: 'crouch', [ANIM.CROUCH_WALK]: 'crouchWalk', [ANIM.SIT_STRETCH]: 'sit', [ANIM.SIT_YAWN]: 'sit', [ANIM.SIT_DOZE]: 'sit' }; // 앉은 기지개·하품·졸기가 끝나면 걸터앉은 채로 (일어서지 않게)
// 잠깐 하는 동작: 번호 → 주민 액션 이름. 길이는 일회성은 액션 길이, 반복형은 정해 둔 시간
const ACTS = {
  [ANIM.WAVE]: 'wave', [ANIM.JUMP]: 'jump', [ANIM.FLIP]: 'flip', [ANIM.CHEER]: 'cheer', [ANIM.SURPRISE]: 'hit', [ANIM.HURT]: 'hurt', [ANIM.DIG]: 'dig', [ANIM.FILL]: 'fill', [ANIM.ANGRY]: 'angry', [ANIM.FAINT]: 'faint', [ANIM.CUFFED]: 'cuffed', [ANIM.FOSSIL_SHOW]: 'fossilShow', [ANIM.EAT]: 'eat', [ANIM.DRINK]: 'drink', [ANIM.SIT]: 'sit', [ANIM.SIT_DOWN]: 'sitDown', [ANIM.SIT_EAT]: 'sitEat', [ANIM.SIT_DRINK]: 'sitDrink', [ANIM.SIT_STRAW]: 'sitStraw', [ANIM.SIT_READ]: 'sitRead', [ANIM.WATER]: 'water', [ANIM.SLING]: 'slingshot', [ANIM.SLING_AIM]: 'slingAim', [ANIM.SLING_SHOT]: 'slingRelease',
  [ANIM.GATHER]: 'gather', [ANIM.CHOP]: 'chop', [ANIM.FISH]: 'fish', [ANIM.SMASH]: 'clubSmash', [ANIM.SMASH2]: 'clubSmash2', [ANIM.SMASH3]: 'clubSmash3', [ANIM.SMASH4]: 'clubSmash4',
  [ANIM.CHOP2]: 'chopAgain', [ANIM.CHOP3]: 'chopAgain2', [ANIM.MINE]: 'mine', [ANIM.MINE2]: 'mineAgain', [ANIM.MINE3]: 'mineAgain2', [ANIM.SMASH_AIR]: 'clubAir', [ANIM.SMASH_SLAM]: 'clubSlam', [ANIM.SMASH_DASH]: 'clubDash',
  [ANIM.TREE_SHAKE]: 'treeShake', [ANIM.POCKET]: 'pocket', [ANIM.NET_THROW]: 'netThrow',
  [ANIM.NET_SWING]: 'netSwing', [ANIM.NET_HIGH]: 'netHigh', [ANIM.NET_LOW]: 'netLow', [ANIM.FISH_CAST]: 'fishCast', [ANIM.FISH_WAIT]: 'fishWait', [ANIM.FISH_CATCH]: 'fishCatch', [ANIM.SLASH1]: 'swordSlash1', [ANIM.SLASH2]: 'swordSlash2', [ANIM.SLASH3]: 'swordSlash3', [ANIM.SLASH4]: 'swordSlash4',
  [ANIM.SLASH_AIR]: 'swordAir', [ANIM.SLASH_SLAM]: 'swordSlam', [ANIM.SLASH_DASH]: 'swordDash', [ANIM.ROLL]: 'roll',
  [ANIM.BOW_AIM]: 'bowAim', [ANIM.BOW_SHOT]: 'bowRelease', [ANIM.BOW_SHOT2]: 'bowRelease2', [ANIM.CROUCH_AIM]: 'kneelAim', [ANIM.CROUCH_SHOT]: 'kneelRelease', [ANIM.CROUCH_SHOT2]: 'kneelRelease2', [ANIM.BOW_AIR]: 'bowAir', [ANIM.BOW_SLAM]: 'bowSlam', [ANIM.BOW_BACK]: 'bowBack',
  [ANIM.STAFF_CAST]: 'staffBolt', [ANIM.STAFF_CHARGE]: 'staffCharge', [ANIM.STAFF_FIRE]: 'staffFire', [ANIM.STAFF_BIG]: 'staffBig',
  [ANIM.DAGGER1]: 'daggerStab1', [ANIM.DAGGER2]: 'daggerStab2', [ANIM.DAGGER3]: 'daggerStab3', [ANIM.DAGGER4]: 'daggerStab4',
  [ANIM.DAGGER_AIR]: 'daggerAir', [ANIM.DAGGER_SLAM]: 'daggerSlam', [ANIM.DAGGER_DASH]: 'daggerDash', [ANIM.DAGGER_AIR2]: 'daggerAir2', [ANIM.DAGGER5]: 'daggerStab5', [ANIM.DAGGER_DASH2]: 'daggerDash2',
  [ANIM.ROGUE_GALE]: 'daggerGaleX', // 어썰트
  [ANIM.ROGUE5]: 'daggerStab6', [ANIM.ROGUE6]: 'daggerStab7', [ANIM.ROGUE7]: 'daggerStab8', [ANIM.ROGUE8]: 'daggerStab9', // 로그 5~8타
  [ANIM.STRIKE_CLUB]: 'clubStrike', [ANIM.STRIKE_SWORD]: 'swordStrike', [ANIM.STRIKE_DAGGER]: 'daggerStrike', [ANIM.STRIKE_BOW]: 'bowStrike', [ANIM.STRIKE_BOW_SHOT]: 'bowStrikeShot', [ANIM.STRIKE_STAFF]: 'staffMeditate', // 강타 스킬
  [ANIM.WHIRL]: 'swordWhirl', // 회전베기 (전사 스킬)
  [ANIM.STRIKE_KNIGHT]: 'knightStrike', [ANIM.WHIRL_KNIGHT]: 'knightWhirl', [ANIM.BLOCK_KNIGHT]: 'knightBlock', [ANIM.GUARD_KNIGHT]: 'knightGuard', [ANIM.KNIGHT_STANCE]: 'knightStance', [ANIM.TAUNT]: 'knightTaunt', [ANIM.HEAL_CAST]: 'healCast', [ANIM.BLESS_CAST]: 'blessCast', [ANIM.PROTECT_CAST]: 'protectCast', [ANIM.HEAL_ALL_CAST]: 'healAllCast', [ANIM.BRAVE_SONG]: 'harpSong', [ANIM.SWIFT_SONG]: 'harpSwift', [ANIM.MACE_SLAM]: 'maceSlam', // 기사(2차 전직) 강베기 · 회전베기 · 방패 막기
  [ANIM.GREAT_SLASH]: 'greatSlash', [ANIM.GREAT_SLASH2]: 'greatSlash2', [ANIM.GREAT_SLASH3]: 'greatSlash3', [ANIM.GREAT_SLASH3C]: 'greatSlash3C', [ANIM.GREAT_STRIKE]: 'greatStrike', [ANIM.GREAT_WHIRL]: 'greatWhirl', [ANIM.GREAT_WHIRL_END]: 'greatWhirlEnd', [ANIM.GREAT_DASH]: 'greatDash', [ANIM.GREAT_AIR]: 'greatAir', [ANIM.GREAT_SLAM]: 'greatSlam', [ANIM.GREAT_THRUST]: 'greatThrust', [ANIM.GREAT_CRASH]: 'greatCrash', // 대검사 나무 대검 (villager/great-actions.js)
  [ANIM.TWIN1]: 'twinSlash1', [ANIM.TWIN2]: 'twinSlash2', [ANIM.TWIN3]: 'twinSlash3', [ANIM.TWIN_STRIKE]: 'twinStrike', [ANIM.TWIN_WHIRL]: 'twinWhirl', [ANIM.TWIN_AIR]: 'twinAir', [ANIM.TWIN_SLAM]: 'twinSlam', [ANIM.TWIN_DASH]: 'twinDash', [ANIM.TWIN_GALE]: 'twinGale', [ANIM.TWIN_FLURRY]: 'twinFlurry', [ANIM.TWIN_SWIFT]: 'twinSwift', // 쌍검사 (2차 전직, villager/dual-actions.js)
  [ANIM.VOLLEY]: 'bowVolley', // 연사 (궁수 스킬)
  [ANIM.CROSS_SHOT]: 'crossShot', [ANIM.CROSS_SHOT2]: 'crossShot2', [ANIM.CROSS_RELOAD]: 'crossReload', [ANIM.STREAM_SHOT]: 'streamShot', [ANIM.BUCKSHOT]: 'buckshot', // 석궁수 (cross-actions.js)
  [ANIM.NINJA_DASH]: 'ninjaDash', // 닌자 대시 공격 (ninja-actions.js)
  [ANIM.NINJA_JUMP2]: 'ninjaJump2', [ANIM.NINJA_FLIP]: 'ninjaFlip', [ANIM.NINJA_DIVE]: 'ninjaDive', [ANIM.KNIFE1]: 'knifeStab1', [ANIM.KNIFE2]: 'knifeStab2', [ANIM.KNIFE3]: 'knifeStab3', [ANIM.KNIFE_SLIP]: 'knifeSlip', [ANIM.KNIFE_SHADOW]: 'knifeShadow', [ANIM.KNIFE_EXECUTE]: 'knifeExecute', [ANIM.KNIFE_EXECUTE_UP]: 'knifeExecuteUp', [ANIM.STAR_AIR]: 'starAir', [ANIM.STAR_AIR2]: 'starAir2', [ANIM.NINJA_STEP]: 'ninjaStep', [ANIM.NINJA_STEALTH]: 'ninjaStealth', [ANIM.STAR_STORM]: 'starStorm', // 닌자 트리플 점프·공중 공격 · 회피 대시
  [ANIM.STAR1]: 'starThrow1', [ANIM.STAR2]: 'starThrow2', [ANIM.STAR3]: 'starThrow3', // 닌자 표창 던지기 (ninja-actions.js)
  [ANIM.HEAL_DASH]: 'healDash', [ANIM.HEAL_AIR]: 'healAir', [ANIM.HEAL_SLAM]: 'healSlam', // 힐러 십자가 대시 · 점프 · 더블 점프 공격
  [ANIM.HARP_STRUM1]: 'harpStrum1', [ANIM.HARP_STRUM2]: 'harpStrum2', [ANIM.HARP_STRUM3]: 'harpStrum3', // 음유시인 하프 기본 공격 (harp-actions.js)
  [ANIM.MACE1]: 'maceSwing1', [ANIM.MACE2]: 'maceSwing2', [ANIM.MACE3]: 'maceSwing3', [ANIM.MACE_RUSH]: 'maceRush', // 성전사 메이스 3타 (mace-actions.js)
  [ANIM.STAFF_SWING1]: 'staffSwing1', [ANIM.STAFF_SWING2]: 'staffSwing2', [ANIM.STAFF_SWING3]: 'staffSwing3', // 사제 십장 3타 (staff-actions.js)
  [ANIM.HEAL_POUND1]: 'healPound1', [ANIM.HEAL_POUND2]: 'healPound2', [ANIM.HEAL_POUND3]: 'healPound3', // 힐러 십자가 내려찍기 (healer-actions.js)
  [ANIM.MULTI_AIM]: 'multiAim', [ANIM.MULTI_SHOT]: 'multiShot', [ANIM.QUICK_LOAD]: 'quickLoad', [ANIM.CROSS_LUCKY]: 'crossLucky', [ANIM.CROSS_LUCKY2]: 'crossLucky2', [ANIM.BOOM_AIM]: 'boomAim', [ANIM.BOOM_SHOT]: 'boomShot', // Lv 40 궁수
  [ANIM.SET_TRAP]: 'setTrap', [ANIM.DOG_CALL]: 'dogCall', // 사냥꾼 (hunt-actions.js)
  [ANIM.CHARGE]: 'longCharge', [ANIM.CHARGE_SHOT]: 'longChargeShot', [ANIM.CHARGE_SHOT2]: 'longChargeShot2', [ANIM.SURE_SHOT]: 'longSureShot', // 차지샷 · 백발백중 (궁사 2차 액티브)
  [ANIM.GALE]: 'daggerGale', // 질풍베기 (도적 스킬)
  [ANIM.FIREBALL]: 'staffFireball', // 파이어볼 (마법사 스킬)
  [ANIM.FIRE_NOVA]: 'fireNova', // 불꽃 폭발 (화염술사, flame-actions.js)
  [ANIM.FLARE]: 'flameFlare', [ANIM.ICE_NEEDLE]: 'bookNeedle', [ANIM.TESLA_BALL]: 'bandTesla', // Lv 40 마법사: 플레어 · 아이스 니들 · 테슬라볼
  [ANIM.FLAMEBALL]: 'staffFlameball', // 플레임볼 (화염술사 2차 액티브)
  [ANIM.STORM_ZAP]: 'bandZap', // 전격 (전격술사 기본 공격, 꾹 누르는 동안 계속)
  [ANIM.ROGUE_HASTE]: 'rogueHaste', // 쾌속 (로그 2차 액티브)
  [ANIM.ROGUE_HACK]: 'daggerHack', // 난도질 (로그 Lv 40)
  [ANIM.KNIFE_INSIGHT]: 'knifeInsight', // 급소 간파 (어쌔신 Lv 40, assassin-actions.js)
  [ANIM.WISH_CAST]: 'wishCast', [ANIM.HEAL_SONG]: 'harpHeal', [ANIM.MACE_HOLY]: 'maceHoly', // Lv 40 힐러: 축원 (healer-actions.js) · 치유의 노래 (harp-actions.js) · 성령 축복 (mace-actions.js)
  [ANIM.NINJA_CLONE]: 'ninjaClone', // 분신 (닌자 Lv 40, ninja-actions.js)
  [ANIM.DISCHARGE]: 'bandDischarge', // 방전 (전격술사 Lv 35, storm-actions.js)
  [ANIM.CHAIN_LIGHTNING]: 'bandChain', // 체인 라이트닝 (전격술사 2차 액티브)
  [ANIM.ICE_STORM]: 'iceStorm', [ANIM.ICE_STORM_END]: 'iceStormEnd', // 아이스스톰 (빙결술사 Lv 35, frost-actions.js)
  [ANIM.ICE_ARROW]: 'bookIceArrow', // 아이스 애로우 (빙결술사 2차 액티브)
  [ANIM.TALK]: 'talk', [ANIM.NOD]: 'nod', // 이야기하기 · 들으며 끄덕이기 (고양이 NPC 끼리)
  [ANIM.WORK_HAMMER]: 'workHammer', [ANIM.WORK_SAW]: 'workSaw', [ANIM.WORK_PLANE]: 'workPlane', [ANIM.WORK_BELLOWS]: 'workBellows', [ANIM.WORK_GRIND]: 'workGrind', [ANIM.WORK_PESTLE]: 'workPestle', [ANIM.WORK_SHAKE]: 'workShake', [ANIM.WORK_ARRANGE]: 'workArrange', [ANIM.WORK_PIN]: 'workPin', [ANIM.WORK_READ]: 'workRead', [ANIM.WORK_INSPECT]: 'workInspect', [ANIM.WORK_DUST]: 'workDust', [ANIM.WORK_WEIGH]: 'workWeigh', [ANIM.WORK_WRITE]: 'workWrite', [ANIM.WORK_FEED]: 'workFeed', [ANIM.WORK_ROPE]: 'workRope', [ANIM.WORK_LOOKOUT]: 'workLookout', [ANIM.WORK_SNIP]: 'workSnip', [ANIM.WORK_COMB]: 'workComb', [ANIM.WORK_FOLD]: 'workFold', [ANIM.WORK_MEASURE]: 'workMeasure', [ANIM.SIT_COUNT]: 'sitCount', [ANIM.SIT_STAMP]: 'sitStamp', [ANIM.SIT_WRITE]: 'sitWrite', [ANIM.SIT_STRETCH]: 'sitStretch', [ANIM.SIT_YAWN]: 'sitYawn', [ANIM.SIT_DOZE]: 'sitDoze', // 건물에서 일하기 (고양이 NPC · villager/work-actions.js)
};
// 앞 동작을 이어받는 동작: 뛰어오른 도중의 공중 공격은 점프가 흐른 만큼 지난 자리에서 시작해 높이가 끊기지 않는다
const CONTINUES = { [ANIM.HEAL_AIR]: ANIM.JUMP, [ANIM.HEAL_SLAM]: ANIM.FLIP, [ANIM.SMASH_AIR]: ANIM.JUMP, [ANIM.SMASH_SLAM]: ANIM.FLIP, [ANIM.SLASH_AIR]: ANIM.JUMP, [ANIM.SLASH_SLAM]: ANIM.FLIP, [ANIM.TWIN_AIR]: ANIM.JUMP, [ANIM.TWIN_SLAM]: ANIM.FLIP, [ANIM.DAGGER_AIR]: ANIM.JUMP, [ANIM.DAGGER_SLAM]: ANIM.FLIP, [ANIM.DAGGER_AIR2]: ANIM.DAGGER_AIR,
  [ANIM.BOW_AIR]: ANIM.JUMP, [ANIM.BOW_SLAM]: ANIM.FLIP, [ANIM.GREAT_AIR]: ANIM.JUMP, [ANIM.GREAT_SLAM]: ANIM.FLIP,
  [ANIM.STAR_AIR]: ANIM.JUMP, [ANIM.STAR_AIR2]: ANIM.NINJA_JUMP2, [ANIM.NINJA_DIVE]: ANIM.NINJA_FLIP, // 닌자 공중 던지기·내리꽂기
  [ANIM.GREAT_SLASH3C]: ANIM.GREAT_SLASH3 }; // 기 모은 3타는 3타를 칼을 들어 올린 자리에서 이어받는다
// 앞 동작을 정해 둔 자리부터 되받는 동작: [앞 동작, 시작할 때(초)]. 기를 모으다 떼면 3타를 칼을 들어 올린 자리부터 내려벤다 (main.js)
const RESUMES = { [ANIM.GREAT_SLASH3]: [ANIM.GREAT_SLASH3C, GREAT_SLASH3C.raise] };
// 반복형은 정해 둔 시간, 쓰러지기는 누운 채 잠시 있다가 일어남
// 입질 기다리기는 낚시가 끝날 때까지 (main.js 가 다시 이어 줌), 활 조준은 공격키를 뗄 때까지 (main.js 가 끝낸다)
const LOOP_TIME = { talk: 60, nod: 60, sitEat: 600, sitDrink: 600, sitStraw: 600, sitRead: 600, workHammer: 60, workSaw: 60, workPlane: 60, workBellows: 60, workGrind: 60, workPestle: 60, workShake: 60, workArrange: 60, workPin: 60, workRead: 60, workInspect: 60, workDust: 60, workWeigh: 60, workWrite: 60, workFeed: 60, workRope: 60, workLookout: 60, workSnip: 60, workComb: 60, workFold: 60, workMeasure: 60, sitCount: 60, sitStamp: 60, sitWrite: 60, sit: 600, wave: 1.6, cheer: 1.6, faint: 3.5, fishWait: 60, bowAim: 60, kneelAim: 60, slingAim: 60, staffCharge: 60, bandZap: 60, bowStrike: 60, longCharge: 60, multiAim: 60, boomAim: 60, staffMeditate: 600, knightGuard: 600, greatWhirl: 60, iceStorm: 60, cuffed: 600 }; // 기 모으기도 떼거나 다 모을 때까지 (main.js 가 끝낸다)
// 뛰어오른 뒤 발이 땅에 닿는 시각(초): 액션의 높이 곡선이 0이 되는 때 (jump: 진행도 0.78, flip: 0.74)
export const BOW_SLAM_LAND = 0.85; // 활 더블 점프 공격은 쏠 틈을 두려고 조금 더 떠 있다가 내려앉는다
export const LAND = { jump: 0.78 * ACTIONS.jump.duration + 0.015, flip: 0.74 * ACTIONS.flip.duration };
// 과일나무 흔들기: 두 팔을 앞으로 뻗었을 때 손끝이 몸 가운데에서 나가는 거리(m, 게임 크기)와
// 줄기 가운데 높이의 반지름(나무 크기 1일 때). 손끝이 줄기 표면에서 이만큼(m) 앞에 멈추게 한다
const HAND_REACH = 0.2 * SCALE;
const TRUNK_R = 0.205;
const SHAKE_GAP = 0.02;
// 가장 가까운 나무 줄기 표면까지 손이 닿도록 내딛을 거리 (주민 몸 크기 단위). 모든 나무를 흔들 수 있으므로 모든 나무에서 찾는다
// (예전에는 과일나무만 봐서, 소나무를 흔들면 몇 m 떨어진 과일나무까지 몸이 쭉 밀려 나무 너머로 사라졌다)
const SHAKE_STEP_MAX = 0.6; // 아무리 멀어도 이만큼(m)까지만 내딛는다 (흔들 수 있는 거리는 줄기 둘레 약 0.75m)
function shakeStep(x, z) {
  let gap = Infinity;
  for (const t of WORLD.trees) {
    if (Math.abs(t.x - x) > 3 || Math.abs(t.z - z) > 3) continue;
    gap = Math.min(gap, Math.hypot(t.x - x, t.z - z) - TRUNK_R * t.s);
  }
  if (!Number.isFinite(gap)) return 0;
  return Math.max(0, Math.min(SHAKE_STEP_MAX, gap - HAND_REACH - SHAKE_GAP) / SCALE);
}

// 로그(단도)가 빠르게 하는 단검 베기: 연속 베기 1~5타 · 대시 베기, 쌍검사 기본 공격 (Character.aspd 배로 재생)
export const QUICK_SWINGS = new Set([ANIM.DAGGER1, ANIM.DAGGER2, ANIM.DAGGER3, ANIM.DAGGER4, ANIM.DAGGER5, ANIM.DAGGER_DASH, ANIM.DAGGER_DASH2, ANIM.ROGUE5, ANIM.ROGUE6, ANIM.ROGUE7,
  ANIM.TWIN1, ANIM.TWIN2, ANIM.TWIN3]); // 쌍검사 기본 공격 1~3타(흐름·신속) · 로그 8타(짧은 질풍베기)는 내달리는 거리가 줄지 않게 빼 둔다
// 공격 속도(Character.tempo: 음유시인 '신나는 가락' · '신속의 노래')가 듣는 동작 = 땅에서 하는 기본 공격. 점프·대시 공격은 떨어지고 달려드는 때와 묶여 있어 뺀다
const BASIC_SWINGS = new Set([ANIM.SMASH, ANIM.SMASH2, ANIM.SMASH3, ANIM.SMASH4, ANIM.SLASH1, ANIM.SLASH2, ANIM.SLASH3, ANIM.SLASH4, ANIM.DAGGER1, ANIM.DAGGER2, ANIM.DAGGER3, ANIM.DAGGER4, ANIM.DAGGER5, ANIM.ROGUE5, ANIM.ROGUE6, ANIM.ROGUE7, ANIM.KNIFE1, ANIM.KNIFE2, ANIM.KNIFE3, ANIM.TWIN1, ANIM.TWIN2, ANIM.TWIN3,
  ANIM.GREAT_SLASH, ANIM.GREAT_SLASH2, ANIM.GREAT_SLASH3, ANIM.GREAT_SLASH3C, ANIM.HEAL_POUND1, ANIM.HEAL_POUND2, ANIM.HEAL_POUND3, ANIM.STAFF_SWING1, ANIM.STAFF_SWING2, ANIM.STAFF_SWING3, ANIM.MACE1, ANIM.MACE2, ANIM.MACE3, ANIM.HARP_STRUM1, ANIM.HARP_STRUM2, ANIM.HARP_STRUM3, ANIM.STAR1, ANIM.STAR2, ANIM.STAR3,
  ANIM.BOW_AIM, ANIM.BOW_SHOT, ANIM.CROSS_SHOT, ANIM.CROSS_SHOT2, ANIM.CROSS_LUCKY, ANIM.CROSS_LUCKY2, ANIM.CROSS_RELOAD, ANIM.STAFF_CAST, ANIM.STAFF_FIRE, ANIM.STAFF_BIG]);
// 성전사가 메이스로 하는 기본·대시·점프 공격: 맞아도 끊기지 않는 대신 (main.js getHit) 느리다
const MACE_ACTS = new Set([ANIM.MACE1, ANIM.MACE2, ANIM.MACE3, ANIM.HEAL_DASH, ANIM.HEAL_AIR, ANIM.HEAL_SLAM]);
const MACE_RATE = 0.85;
export const isMaceSwing = (c, a) => TOOLS[c.tool] === 'woodMace' && MACE_ACTS.has(a);
const DRAW_ACTS = new Set([ANIM.BOW_AIM, ANIM.CHARGE, ANIM.MULTI_AIM]); // 빠른 준비(궁사 Lv 40, Character.drawK)로 빨라지는 당기기·기 모으기
export const swingRate = (c, a) => (QUICK_SWINGS.has(a) ? c.aspd ?? 1 : 1) * (DRAW_ACTS.has(a) ? c.drawK ?? 1 : 1) * (BASIC_SWINGS.has(a) ? c.tempo ?? 1 : 1) * (isMaceSwing(c, a) ? MACE_RATE : 1);
export const actTime = (a) => LOOP_TIME[ACTS[a]] ?? ACTIONS[ACTS[a]]?.duration ?? 0;

// 말풍선 그림 모음: 말 → 처음 만든 말풍선 (최근 BUBBLE_KEEP 개만, 오래된 것부터 버림)
const BUBBLES = new Map();
const BUBBLE_KEEP = 24;

export class Character {
  // 우산을 펴는가: rainOut = 비·눈이 오는 바깥에 있다 (main.js 가 장면마다) · 캐릭터마다 umbrellaShow = 소품샵·옷장에서 써 볼 때 늘 편다
  static rainOut = false;
  // deferToon: 툰·외곽선은 부르는 쪽이 다음 장면에 toon() 으로 (다른 학생 캐릭터를 여러 장면에 나눠 만들 때)
  // seg: 곡면 칸 수 배율 (다른 학생은 늘 몇 m 떨어져 보이므로 더 낮게: 삼각형이 배율의 제곱만큼 준다)
  constructor(name, colorIndex, look = {}, { deferToon = false, seg = 0.5, lazy = false, farLod = false } = {}) { // lazy: 몸은 villager.buildSteps() 로 나눠 만든다 (deferToon 과 함께)
    this.root = new THREE.Group();
    this.root.userData.noShadow = true; // 땅에 굽는 그림자(ground-shadow.js)에는 안 넣는다: 늘 움직이므로 발밑 그림자(footShadow)가 대신한다
    this.root.userData.whole = true; // 숨긴 부품 아래의 뼈도 쓰인다 (materials.js updateShown)
    this.colorIndex = colorIndex;
    this.farLod = farLod; // 아주 먼 거리용 모양도 만든다 (lodSteps · 고양이 주민: cat-npcs.js)
    // 여러 명이 함께 보이므로 표정 텍스처는 1/4 해상도, 머리·몸 곡면도 가볍게 (hairSegs 는 segScale 이 한 번 더 줄인다)
    this.villager = createVillager(lookFor(colorIndex, look), { texScale: 0.25, hairSegs: 320, segScale: seg, lazy });
    this.villager.root.scale.setScalar(SCALE);
    // 발밑 그림자 (몸 윤곽을 재어 넣으므로 toon 보다 먼저 만든다)
    const shadow = personShadow(shadowMat);
    shadow.position.y = 0.004;
    this.shadow = shadow;
    shadow.renderOrder = 1;
    this.root.add(shadow);
    // 마을 그림체에 맞춘 툰 명암 + 쇼룸보다 35% 얇은 외곽선 (멀리서 내려다봐도 뭉개지지 않게)
    if (!deferToon) this.toon();
    // 도구를 바꿔 쥐면 새로 생긴 도구에도 툰 명암·외곽선을 입힌다 (몸은 처음 한 번이면 되지만 도구는 쥘 때마다 새로 만들어진다)
    this.villager.onChange = () => this.toon();
    // body: 주민 모델을 한 겹 감싸 탄성(늘어남·눌림)·기울기·흔들림을 애니메이션과 따로 얹는다 (발바닥이 축)
    this.mg = {}; // 무기에 부여한 속성 (setMagic)
    this.lightAura = false; // 빛의 기운 (성전사 Lv 40)을 켜 두었는지: 메이스가 빛 속성 색을 띤다 (main.js rogueStep 이 정한다)
    this.aura = createEnhAura(this.root);
    this.shieldGlow = createShieldGlow(this.root); // 보호막이 있는 동안 몸을 감싸는 둥근 막 (main.js 가 shieldUntil 을 정한다)
    this.shieldUntil = 0; // 보호막이 끝나는 때 (performance.now() ms)
    this.body = new THREE.Group();
    this.body.add(this.villager.root);
    this.root.add(this.body);
    this.sq = new THREE.Vector3(1, 1, 1);
    this.sqV = new THREE.Vector3();
    this.speed = 0;
    this.prev = null; // [x, z, 방향]
    this.actSec = 0; // 지금 동작을 시작한 뒤 흐른 초
    this.marks = {}; // 이번 동작에서 이미 한 연출 (도약·착지)
    this.stepT = 0;
    this.stepSide = 0;
    this.shakeT = 0;
    this.trails = {};
    this.netPath = [];
    this.netSegs = [];

    this.label = makeLabel(name);
    this.labelY = LABEL_Y; // 머리 위 이름표 높이 (키 작은 캐릭터는 낮춘다: cat-npcs.js)
    this.label.position.y = LABEL_Y;
    this.root.add(this.label);
    this.inParty = false;

    this.anim = ANIM.IDLE;
    this.time = Math.random() * 10;
    this.actLeft = 0;
    this.current = 'idle';
    this.tool = 0;
    this.targetRot = 0;
  }

  // 파티에 들어 있으면 (나와 같은 파티 친구, 그리고 나) 머리 위 이름표 바탕을 푸른색으로. 글자는 원래 색 그대로 (client/src/party.js)
  // on: true 푸른색 · 'foe' 붉은색 (활쏘기 대결 상대 팀) · false 흰색
  setParty(on) {
    if (this.inParty === on) return;
    this.inParty = on;
    const bg = on === 'foe' ? 'rgba(255, 214, 208, 0.94)' : on ? 'rgba(218, 236, 255, 0.94)' : 'rgba(255,255,255,0.85)';
    this.label.userData.setColors(bg, '#4a3b2a');
  }
  // 칭호 (shared/title.js): 이름표 바로 위에 작은 금빛 표. 빈 글자면 숨긴다. 말풍선은 칭호 위로 올린다
  setTitle(text) {
    if (!text && !this.titleLabel) return;
    if (!this.titleLabel) {
      this.titleLabel = makeLabel(text, { bg: 'rgba(255, 236, 170, 0.92)', fg: '#7a4a00', size: 0.55 });
      this.root.add(this.titleLabel);
    } else this.titleLabel.userData.setText(text);
    this.titleLabel.visible = !!text;
    this.titleLift = text ? TITLE_GAP : 0;
    this.titleLabel.position.y = this.label.position.y + TITLE_GAP;
  }
  get x() { return this.root.position.x; }
  get z() { return this.root.position.z; }

  setPose(x, z, rot) {
    this.root.position.x = x;
    this.root.position.z = z;
    this.targetRot = rot;
  }

  setLook(look) { for (const _ of this.lookSteps(look)); }
  // 조각내어 바꾸기: next() 한 번에 한 조각 (다른 학생은 main.js buildPending 이 장면마다 한 조각씩). 마지막 조각에서 새 몸으로 바뀌고 툰을 입는다
  *lookSteps(look) {
    yield* this.villager.setSteps(lookFor(this.colorIndex, look));
    this.batched = false; // 몸을 새로 만들었으니 다시 묶는다
    // 다시 만든 몸에도 툰·외곽선. 첫 조각(syncToon)은 새 몸을 끼운 것과 같은 next() 에서 돈다: 툰 없는 몸이 한 장면도 그려지지 않는다.
    // 그 뒤 조각(합치기·LOD)은 그려도 다 된 모습과 거의 같다 (2026-12-14 조각마다 그려 견줌: 몸 16000 픽셀 중 30여 픽셀, 곧 0). 한 번에 하면 이 조각이 바꾸기 시간의 3/4 이었다
    yield* this.toonSteps();
  }

  // 툰 명암·외곽선을 입히고, 같은 관절에 붙은 몸 부품과 그 외곽선은 하나로 합친다 (손에 든 도구·등에 멘 화살통은 부품이 따로 움직여서 뺀다)
  toon() { for (const _ of this.toonSteps()); }
  // 조각내어 입히기: next() 한 번에 한 조각. 아직 장면에 없는 캐릭터만 나눠서 (main.js buildPending): 도중 모습은 그리면 안 된다
  *toonSteps() {
    syncToon(this.villager.root, true, OUTLINE_SCALE);
    yield;
    const { rig } = this.villager;
    const { rightSocket, leftSocket } = rig;
    // 대결장에서 몸에 꽂힌 화살(stuckArrow)도 뺀다: 합쳐지면 몸 그림의 일부가 되어 다시 일어나도 빠지지 않았다
    // 허리에 찬 사냥 키트(belt)도: 합쳐지면 다른 무기로 바꿔 쥐어도 허리에 남았다
    const held = (o) => o === rightSocket || o === leftSocket || o.userData.back || o.userData.belt || o.userData.stuckArrow;
    // 리그에 이름이 올라 있는 것만 스스로 움직이는 관절이다. 그 밖의 묶음(꽃관의 꽃송이·안경·가방)은 붙어 있는 관절째로 합친다
    const joints = new Set([...Object.values(rig), ...(rig.colliders ?? []).map((c) => c.joint)].filter((o) => o?.isObject3D));
    const isJoint = (o) => joints.has(o);
    mergeOutlines(this.villager.root, held, isJoint);
    mergeMeshes(this.villager.root, held, isJoint);
    yield;
    mergeSkinned(this.villager.root, held);
    yield;
    // 관절마다 따로 남은 굳은 부품(머리·손·발과 그 외곽선)도 재질마다 한 메시로: 한 명 그리기 횟수를 줄인다 (학생이 모이면 그리기 횟수가 렉의 가장 큰 몫)
    // paint: 재질이 하나뿐인 작은 부품(앞치마 버클 등)도 색을 칠해 한 메시로 (고양이 한 마리 그리기 횟수가 13번이었다)
    if (!this.batched) {
      batchRigid(this.villager.root, held, { paint: true });
      this.batched = true;
      yield;
      yield* measureShape(this.shadow.userData.shape, this.villager.root, rig); // 햇빛 그림자에 쓸 몸 윤곽 (새 몸을 만들었을 때 한 번)
      yield;
    }
    // 손에 든 도구·등에 멘 것도 도구마다 재질별 한 메시로: 부품은 그대로 움직이고(찌·릴·화살) 묶은 메시가 그 자리를 따라 그린다.
    // 낚싯대 하나가 부품 25개라 외곽선까지 그리기 50번이었다 (광장 고양이 넷이 낚싯대를 들면 200번). 도구는 바꿔 쥐어도 다시 쓰므로(takeOut) 한 번만 묶는다
    for (const sock of [rightSocket, leftSocket, rig.spine, rig.pelvis]) {
      for (const c of sock.children) {
        if (!c.userData.make || c.userData.toolBatched || (sock === rig.spine && !c.userData.back) || (sock === rig.pelvis && !c.userData.belt)) continue;
        batchRigid(c, null, { paint: true }); // 부품마다 재질이 따로라 색은 꼭짓점에 칠해 한 메시로
        c.userData.toolBatched = true;
      }
    }
    if (this.noLine) this.setOutline(false); // 바꿔 쥔 도구에 새로 생긴 외곽선도 끈다
    yield* this.lodSteps();
  }

  // 먼 거리용 가벼운 몸: 그리는 몸 메시(합친 몸·관절에 붙은 굳은 묶음)와 외곽선마다 삼각형을 줄인 모양을 만들어 둔다 (toon.js lodGeometry).
  // 손에 든 도구·등에 멘 것은 작고 자주 바뀌어 그대로. 몸을 새로 만들면(옷 바꾸기) 옛 몸(rig 가 다르다)의 모양은 버린다: 관절에 붙은 메시는 parent 가 남아 있어 그것으로 가리면 옷을 바꿀 때마다 0.5MB 씩 쌓였다
  // 조각내어 만들기: 메시 하나에 한 조각 (큰 몸 메시 하나가 이 PC 에서 몇 ms 라, 아직 장면에 없는 학생은 장면마다 나눠 만든다)
  *lodSteps() {
    const { rig } = this.villager;
    this.lods = (this.lods ?? []).filter(([, , lo, , of, far]) => of === rig || (lo.dispose(), far?.dispose(), false));
    const { rightSocket, leftSocket } = rig;
    const todo = [];
    const walk = (o) => {
      if (o === rightSocket || o === leftSocket || o.userData.back || o.userData.belt) return;
      for (const c of o.children) walk(c);
      if (o.isMesh && o.layers.mask & 1 && o.geometry.index && !o.userData.lodTried) todo.push(o); // layers: batchRigid 가 묶고 남긴 부품은 안 그린다
    };
    walk(this.villager.root);
    for (const o of todo) {
      o.userData.lodTried = true;
      if (o.userData.merged) shareArrays(o.geometry);
      const line = !!o.userData.isOutline;
      // 캐릭터 재질은 그림이 없어도 uv 로 명암·무늬를 그려서 늘 uv 조각을 나눈다. 외곽선은 몸을 감싼 얇은 껍데기라 칸을 더 작게 (몸과 어긋나 끊기지 않게)
      // 외곽선이 잘게는 안 줄면(고양이 머리·몸 외곽선: 먼 고양이 한 마리에 7천 삼각형이 그대로였다, 2026-12-18) 몸과 같은 칸으로 한 번 더
      const lo = lodGeometry(o.geometry, 0.4, true, line ? 1 / 30 : 1 / 15, line) ?? (line ? lodGeometry(o.geometry, 0.4, true, 1 / 15, true) : null);
      // 아주 먼 거리용 (farLod: 고양이 주민): 가벼운 모양을 한 번 더 줄인다. 가벼운 모양이 하나뿐일 때는 카메라 25m 밖 고양이도 한 마리 2만 삼각형이라, 셋이 보이면 광장 장면의 1/4 이었다 (2027-01-01)
      const far = lo && this.farLod ? lodGeometry(lo, 0.4, true, line ? 1 / 15 : 1 / 8, line) ?? lodGeometry(lo, 0.4, true, 1 / 4, line) : null;
      if (lo) { this.lods.push([o, o.geometry, lo, line, rig, far]); const lv = this.lodLv ?? 0; if (lv >= (line ? 1 : 2)) o.geometry = lv >= 3 && far ? far : lo; }
      yield;
    }
  }
  // lv: 0 원래대로 · 1 외곽선만 가볍게 · 2 몸도 가볍게 · 3 더 성긴 모양 (farLod 일 때만 있다) (main.js 가 카메라에서 떨어진 거리로 정한다)
  setLod(lv) {
    if (lv === (this.lodLv ?? 0)) return;
    this.lodLv = lv;
    for (const [m, hi, lo, line, , far] of this.lods ?? []) m.geometry = lv >= 3 && far ? far : lv >= (line ? 1 : 2) ? lo : hi;
  }

  // 외곽선 켜고 끄기 (느린 기기용): 외곽선은 캐릭터를 한 번 더 그리는 것이라, 끄면 그리기 횟수와 삼각형이 거의 절반이 된다
  setOutline(on) {
    this.noLine = !on;
    this.villager.root.traverse((o) => { if (o.userData.isOutline) o.visible = on; });
  }

  // 손에 든 도구 (평소에도 들고 다님)
  setTool(t) {
    if (t === this.tool || !TOOLS[t]) return;
    this.tool = t;
    if (!ACTS[this.anim] || this.actLeft <= 0) this.villager.equip(TOOLS[t]);
  }

  // 화살통에 든 화살 개수 (등의 화살통에 그만큼 보인다)
  setArrows(n) { this.villager.state.arrows = n; }

  // 돌로 바꾼 도구·무기 종류 (shared/world.js STONE_UP): 그 도구를 들면 돌 모양으로 보인다
  setStone(list) { this.villager.setStone(list); }

  // 속성을 부여한 무기 { 무기 id: { el, n } } (shared/magic.js magicOf): 그 무기를 들면 속성 색을 띠고, 속성 강화가 높을수록 진하다
  setMagic(mg) { this.mg = mg ?? {}; }

  // 머리 위 말풍선: secs 초 동안 보였다가 흐려지며 사라진다 (새로 말하면 바꿔 끼움)
  say(text, secs = 4) {
    this.unsay();
    // 같은 말(맞을 때 자동으로 외치는 '아야!' 등)은 말풍선 그림을 한 번만 그려 모두 같이 쓴다: 때리기 놀이 때 분당 40개 가까이
    // 새 캔버스를 그리고 GPU 로 올리느라 쓰레기 메모리가 쌓였다. 흐려지기(opacity)는 말풍선마다라 재질만 따로
    let src = BUBBLES.get(text);
    if (!src) {
      src = makeBubble(text);
      if (BUBBLES.size >= BUBBLE_KEEP) { const [k, old] = BUBBLES.entries().next().value; BUBBLES.delete(k); old.material.map.dispose(); old.material.dispose(); }
      BUBBLES.set(text, src);
    }
    this.bubble = new THREE.Sprite(src.material.clone());
    this.bubble.scale.copy(src.scale);
    this.bubble.renderOrder = src.renderOrder;
    this.bubble.position.y = this.labelY + 0.2 + (this.titleLift ?? 0) + this.bubble.scale.y / 2;
    this.bubbleT = secs;
    this.root.add(this.bubble);
  }
  unsay() {
    if (!this.bubble) return;
    this.bubble.removeFromParent();
    this.bubble.material.dispose(); // 그림(map)은 BUBBLES 가 갖고 있다
    this.bubble = null;
  }

  // 남의 화면에서 그 학생의 동작을 미리 틀어 둔다 (맞는 순간 바로 아파하게: 그 학생이 보낸 동작이 도착하기 전까지 secs 초 동안 덮지 않음)
  forceAnim(a, secs) {
    this.forced = null;
    this.setAnim(a);
    this.forced = { a, until: performance.now() + secs * 1000 };
  }

  // 동작 바꾸기 (잠깐 하는 동작으로 바뀌는 순간 한 번 재생)
  setAnim(a) {
    if (this.forced) {
      if (performance.now() < this.forced.until && a !== this.forced.a) return;
      if (performance.now() >= this.forced.until) this.forced = null;
    }
    if (a !== this.anim && ACTS[a]) {
      const from = CONTINUES[a];
      const back = RESUMES[a];
      this.startAt = from !== undefined && this.anim === from && this.actLeft > 0 ? actTime(from) - this.actLeft
        : back && this.anim === back[0] && this.actLeft > 0 ? back[1] : 0;
      this.actLeft = actTime(a) - this.startAt;
      if (a === ANIM.TREE_SHAKE) this.shakeStep = shakeStep(this.x, this.z);
      // 활: 조준을 시작한 때를 적어 두었다가, 쏘는 순간 시위를 얼마나 당겼는지(0~1) 정한다 (화살 사거리·정확도, main.js hitFx)
      if (a === ANIM.BOW_AIM) this.aimAt = this.time;
      if (a === ANIM.BOW_SHOT) this.bowPower = this.anim === ANIM.BOW_AIM && this.aimAt != null ? bowDrawn((this.time - this.aimAt) / bowSpec(TOOLS[this.tool]).draw) : 1; // 장궁은 더 오래 당겨야 끝까지
    }
    this.anim = a;
  }

  // 보이는 거리 밖·다른 맵이라 안 보이는 고양이 (main.js resting): 자세 계산(한 마리 0.2~0.3ms)은 건너뛰고 시간·방향·높이만 흐른다.
  // 다시 보이면 update 가 지금 동작으로 이어 간다
  rest(dt) {
    this.time += dt;
    this.clearTrails();
    if (this.bubble && (this.bubbleT -= dt) <= 0) this.unsay();
    this.root.rotation.y = lerpAngle(this.root.rotation.y, this.targetRot, Math.min(1, dt * 14));
    const rate = swingRate(this, this.anim);
    if (this.anim === ANIM.BOW_AIM && this.aimAt != null) this.aimAt -= dt * (rate - 1);
    if (this.actLeft > 0) this.actLeft -= dt * rate;
    this.root.position.y = -curveDrop(this.root.position.x, this.root.position.z);
  }

  update(dt) {
    this.time += dt;
    this.villager.state.umbrellaOpen = Character.rainOut || !!this.umbrellaShow;
    if (this.bubble) {
      this.bubbleT -= dt;
      this.bubble.material.opacity = Math.min(1, this.bubbleT / 0.4);
      if (this.bubbleT <= 0) this.unsay();
    }
    this.root.rotation.y = lerpAngle(this.root.rotation.y, this.targetRot, Math.min(1, dt * 14));

    const rate = swingRate(this, this.anim); // 공격 속도 (main.js 가 aspd · tempo 를 정한다)
    if (this.anim === ANIM.BOW_AIM && this.aimAt != null) this.aimAt -= dt * (rate - 1); // 시위도 그만큼 빨리 당겨진다
    if (this.actLeft > 0) this.actLeft -= dt * rate;
    this.villager.actSpeed = rate;
    // 붙잡고 있는 동작(입질 기다리기·조준·기 모으기 등, 60초 이상)은 스스로 끝내지 않는다: 보낸 쪽이 끝낼 때까지.
    // 화면마다 이 동작을 받은 때가 달라(늦게 들어옴·맞아서 끊김) 60초를 따로 세면, 내 화면과 친구 화면 모습이 어긋났다
    const held = LOOP_TIME[ACTS[this.anim]] >= 60 || this.anim === ANIM.FAINT; // 쓰러짐도 보낸 쪽이 일어날 때까지 누워 있다 (대결장: 다음 라운드·부활까지. 끝나면 대기 자세로 일어서던 것)
    const want = ACTS[this.anim] && (this.actLeft > 0 || held) ? ACTS[this.anim] : BASE[this.anim] ?? 'idle';
    if (want !== this.current) {
      this.current = want;
      const at = ACTS[this.anim] === want ? this.startAt ?? 0 : 0;
      this.actSec = at;
      this.actStart = at; // 이어받아 시작한 자리 (단검 더블 점프 공격은 여기서부터 DIVE.raise + DIVE.time 뒤에 착지)
      this.marks = at > 0 ? { up: 1 } : {}; // 이어받은 동작은 도약 연출을 다시 하지 않는다
      this.startAt = 0;
      this.villager.setAction(want, (name, n) => Character.onHit?.(this, name, n), undefined, at);
      // 동작이 끝나면 원래 들고 있던 도구로 돌아간다
      if (!ACTIONS[want]?.equip && this.villager.state.equipment !== TOOLS[this.tool]) this.villager.equip(TOOLS[this.tool]);
    }
    SHAKE.step = this.shakeStep ?? 0; // 캐릭터마다 나무까지 거리가 달라서 그릴 때마다 자기 값으로
    BOBBER.dip = this.bobberDip ?? 0;
    // 걸으며 겨누기 (활쏘기 대결): 실제로 움직이는 빠르기(위치 변화로 재니 친구 화면도 같다)로 다리 걸음을 고른다. 앉아 겨누면 쪼그려 걷기
    MOVE.legs = this.speed < 0.6 ? null : ACTS[this.anim]?.startsWith('kneel') ? 'crouchWalk' : this.speed > (WALK_SPEED + RUN_SPEED) / 2 ? 'run' : 'walk';
    MOVE.t = this.time;
    MOVE.long = this.villager.state.equipment === 'longBow'; // 장궁: 활 자세를 더 크게 (actions.js longBowPose)
    // 늘어남·눌림(squash)은 몸 전체를 세로로만 늘인다. 팔 계산(두 손 쥐기·팔 충돌)은 고르게 늘어난 몸만 바르게 풀므로,
    // 계산하는 동안은 늘이기를 풀었다가 끝나면 되돌려 칼과 몸이 함께 늘어나 보이게 한다
    // (풀지 않으면 점프 도약처럼 1.15배로 확 늘어나는 순간 팔과 칼이 한 장면에 십몇 도씩 휙 돈다)
    this.body.scale.set(1, 1, 1);
    this.body.updateMatrixWorld(true);
    this.updateCamel(dt);
    this.updateSled(dt);
    this.villager.update(this.time, dt);
    const inHand = this.villager.state.equipment, magic = weaponMagic(this.mg, inHand);
    this.aura.update(this.villager.rig, this.lightAura && inHand === 'woodMace' ? { el: 'light', n: magic?.el === 'light' ? magic.n ?? 0 : 0 } : magic, this.time); // 속성을 부여한 무기의 색 (client/src/enh-aura.js) · 빛의 기운은 부여한 속성보다 앞선다 (빛 룬으로 강화한 단계는 그대로)
    this.body.scale.copy(this.sq);
    this.body.updateMatrixWorld(true);
    // 발밑에 딱 맞는 크기로, 뛰어오르면 작아져 높이가 읽힌다. 햇빛 아래서는 팔다리를 따라 눕는 몸 모양
    footPose(this.shadow, this.root, this.villager.rig, 0.8 / (1 + this.villager.root.position.y * 0.9));

    // 둥근 지평선: 캐릭터 전체를 땅과 같은 만큼 내린다 (주민 재질에는 휘는 셰이더가 없음)
    this.standY = Character.ground?.(this.root.position.x, this.root.position.z, this) ?? 0; // 딛고 선 높이 (평평한 땅은 0, 경주장 시소·기둥·다리 위면 그 높이)
    this.root.position.y = this.standY - curveDrop(this.root.position.x, this.root.position.z);
    this.actSec += dt;
    this.juice(dt);
    // 이름표·말풍선도 뛰어오른 만큼 함께 올라간다 (몸이 늘어나고 눌리는 것까지는 따라가지 않아 흔들리지 않게)
    // 더블 점프처럼 몸이 돌 때는 발밑 기준점이 회전 때문에 크게 오르내려서(최대 2.5) 그대로 따르면 이름표가 너무 높이 뜬다.
    // 머리·발 중 가장 높은 곳을 따르면 돌 때마다 번갈아 바뀌어 출렁인다. 그래서 매끄러운 포물선을 그리는 골반 높이를 따르고,
    // 몸을 말아 키가 작아진 만큼(한 바퀴의 가운데에서 가장 많이) 부드럽게 뺀다
    const r = this.villager.root;
    let lift = r.position.y;
    const spin = Math.abs(Math.sin(r.rotation.x / 2)); // 한 바퀴 도는 동안 0 → 1(거꾸로) → 0
    const { pelvis } = this.villager.rig;
    if (pelvis) {
      const y = pelvis.getWorldPosition(vA).y - this.root.position.y; // getWorldPosition 이 부모부터 새로 계산하므로 방금 정한 높이와 맞는다
      if (spin < 0.01) {
        if (this.pelvisY0 == null) this.pelvisY0 = y - lift; // 서 있을 때 골반 높이를 한 번 재 둔다
      } else if (this.pelvisY0 != null) lift = y - this.pelvisY0 - TUCK_DROP * spin;
    }
    this.lift = Math.max(0, lift); // 감싸는 바람도 함께 올라간다 (wind-wrap.js)
    this.shieldGlow.update(this.shieldUntil > performance.now() && this.anim !== ANIM.FAINT, this.time, dt, this.lift);
    lift = Math.max(0, lift) + (this.villager.rig?.umbrella?.visible ? 0.3 : 0); // 우산을 펴면 이름표·말풍선을 덮개 위로
    this.labelLow = (this.labelLow ?? 0) + ((LOW_LABEL[this.current] ?? 0) - (this.labelLow ?? 0)) * Math.min(1, dt * 12);
    lift -= this.labelLow;
    this.label.position.y = this.labelY + lift;
    if (this.titleLabel) this.titleLabel.position.y = this.label.position.y + TITLE_GAP;
    if (this.bubble) this.bubble.position.y = this.labelY + 0.2 + (this.titleLift ?? 0) + this.bubble.scale.y / 2 + lift;
    this.updateCuffs(this.current === 'cuffed');
    this.updateFossilStone(this.current === 'fossilShow' ? this.actSec / ACTIONS.fossilShow.duration : -1);
    this.updateEatProp(this.current === 'eat' || this.current === 'drink' ? this.actSec / ACTIONS.eat.duration : -1);
  }

  // 사막 낙타를 타고 있는 동안(ANIM.CAMEL) 발밑에 낙타를 둔다. 내리면 낙타는 모래 먼지를 남기고 간다
  updateCamel(dt) { // ride 라는 이름은 못 쓴다: this.ride 는 의자·그네에 탄 몸의 높이 값이다
    const on = this.anim === ANIM.CAMEL;
    if (on !== !!this.camel?.group.parent) {
      if (on) { this.camel ??= makeCamel(true); this.camel.k = 0; this.root.add(this.camel.group); } else this.camel.group.removeFromParent();
      this.shadow.visible = !on;
      if (this.root.visible) FX.burst('dust', 14, this.x, this.groundY + 0.1, this.z, { floor: this.groundY, ring: true, power: 1.1 });
    }
    if (!on) return;
    this.camel.step(this.speed, dt);
    RIDE.k = this.camel.k;
    RIDE.ph = this.camel.ph;
    if (this.speed > 3 && this.root.visible && (this.camelDust = (this.camelDust ?? 0) - dt) <= 0) {
      this.camelDust = 0.16;
      const r = this.root.rotation.y;
      FX.burst('dust', 2, this.x - Math.sin(r) * 0.5, this.groundY + 0.05, this.z - Math.cos(r) * 0.5, { floor: this.groundY, power: 0.7, dir: [-Math.sin(r), -Math.cos(r)], spread: 0.7 });
    }
  }

  // 설산 썰매를 타고 있는 동안(ANIM.SLED) 엉덩이 밑에 썰매를 둔다. 미끄러지면 뒤로 눈이 날린다
  updateSled(dt) {
    const on = this.anim === ANIM.SLED;
    if (on !== !!this.sled?.group.parent) {
      if (on) { this.sled ??= makeSled(true); this.sled.k = 0; this.sledYaw = this.root.rotation.y; this.root.add(this.sled.group); } else this.sled.group.removeFromParent();
      this.shadow.visible = !on;
      if (this.root.visible) FX.burst('snowpuff', 12, this.x, this.groundY + 0.1, this.z, { floor: this.groundY, ring: true, power: 1 });
    }
    if (!on) return;
    const r = this.root.rotation.y, turn = Math.atan2(Math.sin(r - this.sledYaw), Math.cos(r - this.sledYaw)); // 도는 쪽으로 몸을 기울인다
    this.sledYaw = r;
    this.sled.step(this.speed, dt, dt > 0 ? Math.max(-1, Math.min(1, turn / dt / 3)) : 0);
    SLEDDING.k = this.sled.k;
    SLEDDING.lean = this.sled.lean;
    if (this.speed > 3 && this.root.visible && (this.sledDust = (this.sledDust ?? 0) - dt) <= 0) {
      this.sledDust = 0.1;
      FX.burst('snowpuff', 2, this.x - Math.sin(r) * 0.6, this.groundY + 0.05, this.z - Math.cos(r) * 0.6, { floor: this.groundY, power: 0.7, dir: [-Math.sin(r), -Math.cos(r)], spread: 0.7 });
    }
  }

  // 먹기·마시기 동작 중에는 오른손에 먹는 것 그림(eatIcon: main.js 가 정함, 모르면 동작에 맞는 그림)을 든다. 다 먹을 즈음 사라진다
  updateEatProp(u) {
    const on = u > 0.05 && u < (this.current === 'drink' ? 0.9 : 0.78);
    if (!on && !this.eatProp) return;
    if (!this.eatProp) {
      this.eatProp = new THREE.Sprite(eatMat('🍑'));
      this.eatProp.scale.setScalar(0.09 * SCALE);
      this.root.add(this.eatProp);
    }
    this.eatProp.visible = on;
    if (!on) return;
    const mat = eatMat(this.eatIcon ?? (this.current === 'drink' ? '🧪' : '🍎'));
    if (this.eatProp.material !== mat) this.eatProp.material = mat;
    const rig = this.villager.rig;
    const drink = this.current === 'drink';
    rig.handR.localToWorld(vA.set(0, -0.045, 0)); // 주먹 가운데 (손 관절은 손목이라 거기 두면 과일이 주먹 밑에 달린다)
    const [mx, my, mz] = EAT_MOUTH.at;
    rig.head.localToWorld(vB.set(mx, my - (drink ? 0.02 : 0), mz)); // 입 (물약은 병 입구가 입술에 닿게 조금 아래)
    this.root.worldToLocal(vA);
    this.root.worldToLocal(vB);
    this.eatProp.position.lerpVectors(vA, vB, eatReach(u, drink)); // 주먹에서 입으로: 냠냠 할 때마다 입에 쏙
    this.eatProp.position.z += 0.02 * SCALE; // 얼굴·주먹에 묻히지 않게 조금 앞
  }

  // 화석 캐기 동작 중에는 두 손 사이(조금 앞)에 화석 돌을 든다. 쪼그려 집는 순간부터 내려놓기 직전까지 (u: 동작 진행도, 아니면 -1)
  updateFossilStone(u) {
    const on = u > 0.09 && u < 0.97;
    if (!on && !this.stone) return;
    const relic = inDesert(this.root.position.x, this.root.position.z);
    if (on && this.stone && this.stoneRelic !== relic) { this.root.remove(this.stone); this.stone = null; }
    if (!this.stone) {
      this.stone = (relic ? relicJar ??= makeRelicJar() : fossilStone ??= makeFossilStone()).clone();
      this.stoneRelic = relic;
      this.root.add(this.stone);
    }
    this.stone.visible = on;
    if (!on) return;
    const rig = this.villager.rig;
    rig.handR.getWorldPosition(vA);
    rig.handL.getWorldPosition(vB);
    this.root.worldToLocal(vA);
    this.root.worldToLocal(vB);
    this.stone.position.addVectors(vA, vB).multiplyScalar(0.5);
    this.stone.position.y += 0.012 * SCALE; // 손이 돌 아래쪽 양옆을 받치게 (웃는 입은 보이게)
    this.stone.position.z += 0.05 * SCALE; // 손보다 조금 앞 (그림 면이 보이게)
  }

  // 수갑: 두 손목에 고리, 그 사이를 사슬로 (수갑 동작 중에만 보인다)
  updateCuffs(on) {
    if (!on && !this.cuffs) return;
    const rig = this.villager.rig;
    if (!this.cuffs) {
      const rings = ['handR', 'handL'].map((j) => {
        const m = new THREE.Mesh(CUFF_RING, CUFF_MAT);
        m.rotation.x = Math.PI / 2; // 고리가 팔(뼈 -y)을 감싸게
        m.scale.setScalar(1 / rig[j].getWorldScale(vA).x);
        m.position.y = 0.012 / rig[j].getWorldScale(vA).y;
        rig[j].add(m);
        return m;
      });
      const chain = new THREE.Mesh(CUFF_CHAIN, CUFF_MAT);
      this.root.add(chain);
      this.cuffs = { rings, chain };
    }
    const { rings, chain } = this.cuffs;
    for (const o of [...rings, chain]) o.visible = on;
    if (!on) return;
    rings[0].getWorldPosition(vA);
    rings[1].getWorldPosition(vB);
    this.root.worldToLocal(vA);
    this.root.worldToLocal(vB);
    chain.position.addVectors(vA, vB).multiplyScalar(0.5);
    chain.scale.set(1, Math.max(0.01, vA.distanceTo(vB)), 1);
    chain.quaternion.setFromUnitVectors(UP, vB.sub(vA).normalize());
  }

  // 늘어남·눌림: 정한 비율로 확 바꾼 뒤 스프링으로 통통 튀며 1로 돌아간다
  squash(x, y, z) {
    this.sq.set(x, y, z);
    this.sqV.set(0, 0, 0);
  }

  // 맞았을 때 몸이 부르르
  shake() { this.shakeT = 0.35; }

  // 발밑 땅 높이 (둥근 지평선으로 내려간 만큼)
  get groundY() { return this.root.position.y; }

  // 휘두르던 자국 지우기: 자국은 update 에서만 흐려지므로, 휘두르다 말고 쉬면(rest · 낮잠) 하얀 조각이 그 자리에 굳어 남았다
  clearTrails() { for (const k in this.trails) this.trails[k].clear(); }
  trail(key, opts) {
    if (!this.trails[key]) this.trails[key] = FX.trail(opts);
    return this.trails[key];
  }

  footPuff(n, power = 1, ring = false) {
    const r = this.root.rotation.y;
    FX.burst('dust', n, this.x - Math.sin(r) * 0.15, this.groundY + 0.06, this.z - Math.cos(r) * 0.15, {
      floor: this.groundY, ring, power, dir: [-Math.sin(r), -Math.cos(r)], spread: ring ? Math.PI : 0.9,
    });
  }

  // ── 손맛 연출 (매 장면) ──
  juice(dt) {
    const rig = this.villager.rig;
    // 실제로 움직인 빠르기·도는 빠르기 (다른 학생도 똑같이 계산되도록 위치 변화로 잰다)
    let turn = 0;
    if (this.prev && dt > 0) {
      const d = Math.hypot(this.x - this.prev[0], this.z - this.prev[1]) / dt;
      this.speed += (Math.min(d, 9) - this.speed) * Math.min(1, dt * 10);
      turn = wrapAngle(this.root.rotation.y - this.prev[2]) / dt;
    }
    this.prev = [this.x, this.z, this.root.rotation.y];
    const run = Math.min(1, this.speed / RUN_SPEED_REF);

    // 점프: 도약하는 순간 쭉 늘어나고, 착지하는 순간 납작 → 탄성 복원 + 발밑 먼지
    const cur = this.current;
    const M = this.marks;
    if (cur === 'jump' || cur === 'clubAir' || cur === 'swordAir' || cur === 'bowAir' || cur === 'daggerAir' || cur === 'daggerAir2' || cur === 'greatAir' || cur === 'twinAir' || cur === 'healAir' || cur === 'starAir') {
      // 공격(점프 공격)일 때는 발밑 먼지를 내지 않는다 (그냥 점프만)
      const puff = cur === 'jump';
      if (!M.up && this.actSec >= 0.07) { M.up = 1; this.squash(0.88, 1.15, 0.88); if (puff) this.footPuff(5, 0.7); }
      // 발이 땅에 닿는 순간(진행도 0.78 = 0.74초)에 맞춘다: 더 이르면 아직 공중에서 납작해지고 먼지가 난다
      if (!M.down && this.actSec >= LAND.jump) { M.down = 1; if (puff) this.footPuff(10, 1, true); } // 착지는 먼지만 (몸을 납작하게 튕기면 머리가 출렁인다)
    } else if (cur === 'ninjaJump2' || cur === 'starAir2') { // 닌자 2단 도약 (공중이라 몸은 아주 살짝만 늘인다: 크게 늘이면 한 장면에 툭 튄다): 공중에서 차고 오르는 바람 고리 · 착지 먼지
      if (!M.up) { M.up = 1; if (cur === 'ninjaJump2') this.squash(0.96, 1.05, 0.96); if (cur === 'ninjaJump2') FX.burst('dust', 6, this.x, this.groundY + 0.5, this.z, { ring: true, floor: this.groundY, power: 0.6 }); }
      if (!M.down && this.actSec >= NINJA_JUMP.land) { M.down = 1; if (cur === 'ninjaJump2') this.footPuff(10, 1, true); }
    } else if (cur === 'flip' || cur === 'ninjaFlip' || cur === 'ninjaDive' || cur === 'clubSlam' || cur === 'swordSlam' || cur === 'bowSlam' || cur === 'daggerSlam' || cur === 'greatSlam' || cur === 'twinSlam' || cur === 'healSlam') {
      const puff = cur === 'flip' || cur === 'ninjaFlip'; // 공격(더블 점프 공격)일 때는 먼지를 내지 않는다 (그냥 공중제비만)
      if (!M.up) { M.up = 1; if (cur === 'ninjaFlip') this.squash(0.96, 1.05, 0.96); else if (cur !== 'ninjaDive') this.squash(0.86, 1.18, 0.86); if (puff) FX.burst('dust', 8, this.x, this.groundY + 0.6, this.z, { ring: true, floor: this.groundY, power: 0.8 }); }
      if (puff && !M.down && this.actSec >= (cur === 'bowSlam' ? BOW_SLAM_LAND : cur === 'daggerSlam' ? (this.actStart || 0.2) + DIVE.raise + DIVE.time / DIVE.rate : cur === 'ninjaDive' ? (this.actStart || 0.2) + NINJA_DIVE.raise + NINJA_DIVE.time : LAND.flip)) { M.down = 1; this.footPuff(12, 1.2, true); }
      // 공중제비 잔상: 머리~골반을 잇는 띠가 몸이 돈 자리를 따라 남는다
      if ((cur === 'flip' || cur === 'ninjaFlip') && this.actSec < 0.55) {
        rig.head.getWorldPosition(vB);
        rig.pelvis.getWorldPosition(vA);
        this.trail('flip', { life: 0.16, color: 0xffffff, alpha: 0.55 }).push(this.time, vA, vB);
      }
    }

    // 활 달리기 공격: 뒤돌아 미끄러지는 동안 발밑에서 먼지가 인다
    if (cur === 'bowBack' && this.actSec < 0.55) {
      this.stepT -= dt;
      if (this.stepT <= 0) this.stepT = 0.07; // 공격이라 발밑 먼지는 내지 않는다
    }

    // 달리기: 발이 땅을 찰 때마다 뒤로 먼지 퐁퐁
    if (cur === 'run' && this.speed > 2.2) {
      this.stepT -= dt;
      if (this.stepT <= 0) {
        this.stepT = 0.17;
        this.stepSide ^= 1;
        (this.stepSide ? rig.footR : rig.footL).getWorldPosition(vA);
        const r = this.root.rotation.y;
        FX.burst('dust', 2, vA.x, this.groundY + 0.05, vA.z, { floor: this.groundY, power: 0.6, dir: [-Math.sin(r), -Math.cos(r)], spread: 0.6 });
      }
    } else this.stepT = 0;

    // 회피 구르기: 박차는 순간·일어서는 순간 먼지, 구르는 동안 몸이 돈 자리에 잔상
    if (cur === 'roll') {
      if (!M.up) { M.up = 1; this.footPuff(6, 0.8); }
      if (!M.down && this.actSec >= 0.4) { M.down = 1; this.footPuff(8, 0.9, true); }
      if (this.actSec < 0.42) {
        rig.head.getWorldPosition(vB);
        rig.pelvis.getWorldPosition(vA);
        this.trail('roll', { life: 0.16, color: 0xffffff, alpha: 0.45 }).push(this.time, vA, vB);
      }
    }

    // 휘두르기 궤적: 액션에 trail: [시작, 끝] 이 있으면 그 구간 동안 도구 끝을 따라 부채꼴
    const def = ACTIONS[cur];
    const u = this.villager.progress;
    if (((def?.trail && u >= def.trail[0] && u <= def.trail[1]) || this.villager.trailOn) && toolEnds(rig, vA, vB, def?.trailL ? 'leftSocket' : 'rightSocket')) {
      // 액션에 trailColor 가 있으면 그 색 자국 (로그 5~8타: 연두빛 바람)
      this.trail(def?.trailColor ? 'swingWind' : 'swing', { life: 0.15, color: def?.trailColor ?? 0xfffbe8, alpha: 0.95 }).push(this.time, vA, vB);
      if (cur?.startsWith('net')) {
        this.netPath.push([vB.x, vB.y - this.groundY, vB.z]); // 잠자리채: 그물 테(채 끝)가 지나간 길 (높이는 발밑에서 잰다: 곤충 높이도 땅에서 잰 값이라, 언덕에서 그대로 쓰면 어긋나 안 잡힌다)
        this.netSegs.push([vA.toArray(), vB.toArray()]); // 채 전체(손잡이 쪽 → 끝): 물체에 부딪히는지 볼 때
      }
    }
    // 왼손 궤적을 따로 (쌍검 X 자: 두 칼을 함께 벤다 · trailLeft: [시작, 끝] 또는 동작이 fx.trailL 로 켠다)
    if (((def?.trailLeft && u >= def.trailLeft[0] && u <= def.trailLeft[1]) || this.villager.trailOnL) && toolEnds(rig, vA, vB, 'leftSocket')) {
      this.trail('swingL', { life: 0.15, color: 0xfffbe8, alpha: 0.95 }).push(this.time, vA, vB);
    }
    if (cur?.startsWith('net') && def?.trail && u < def.trail[0]) { this.netPath = []; this.netSegs = []; this.netBonked = false; }
    for (const k in this.trails) this.trails[k].update(this.time);

    // 상체 기울기: 달릴수록 앞으로 숙이고, 도는 쪽으로 몸을 눕힘 (공중제비 도약 때는 앞으로 확)
    let leanX = run * 0.16 + (cur === 'flip' || cur === 'ninjaFlip' ? 0.2 * (1 - Math.min(1, this.actSec / 0.5)) : 0);
    if (ACTS[this.anim] && cur !== 'jump' && cur !== 'flip' && cur !== 'ninjaFlip' && cur !== 'ninjaJump2' && cur !== 'clubDash' && cur !== 'swordDash' && cur !== 'daggerDash' && cur !== 'daggerDash2' && cur !== 'greatDash' && cur !== 'twinDash' && cur !== 'healDash') leanX = 0; // 생활·공격 동작 중에는 똑바로
    const leanZ = THREE.MathUtils.clamp(-turn * 0.035, -0.22, 0.22) * run;
    const a = 1 - Math.exp(-dt * 10);
    this.body.rotation.x += (leanX - this.body.rotation.x) * a;
    this.body.rotation.z += (leanZ - this.body.rotation.z) * a;

    // 스프링
    this.sqV.addScaledVector(vA.set(1, 1, 1).sub(this.sq), SQ_K * dt).multiplyScalar(Math.exp(-SQ_C * dt));
    this.sq.addScaledVector(this.sqV, dt);
    this.body.scale.copy(this.sq);

    // 맞은 몸 흔들림
    if (this.shakeT > 0) {
      this.shakeT = Math.max(0, this.shakeT - dt);
      const k = this.shakeT / 0.35;
      this.body.position.set(Math.sin(this.time * 80) * 0.06 * k, 0, Math.cos(this.time * 67) * 0.03 * k);
    } else this.body.position.set(0, this.ride?.y ?? 0, this.ride?.z ?? 0); // 그네·시소에 탄 몸은 함께 오르내린다 (client/src/decor.js 가 ride 를 정함)
  }

  dispose() {
    this.setLod(0); // 원래 모양이 메시에 끼워져 있어야 villager.dispose 가 치운다
    this.unsay();
    for (const k in this.trails) this.trails[k].dispose();
    this.villager.dispose();
    this.shadow.dispose(); // 뼈 자리를 실은 칸만 (판과 재질은 모두 함께 쓴다)
    for (const [, , lo, , , far] of this.lods ?? []) { lo.dispose(); far?.dispose(); } // 가벼운 모양의 index (속성은 원래 모양 것이라 위에서 함께 치워졌다)
    this.label.material.map.dispose();
    this.label.material.dispose();
    this.titleLabel?.material.map.dispose();
    this.titleLabel?.material.dispose();
    this.root.removeFromParent();
  }
}

// 오른손 도구의 손잡이 쪽(a)과 머리 끝(b)의 세계 좌표. 도구가 없으면 false
// 끝점은 도구를 처음 볼 때 한 번 재서 기억해 둔다 (소켓 기준 가장 먼 부품까지)
const inv = new THREE.Matrix4();
// side: 자취를 그릴 손 소켓 (나무 쌍검 왼손 베기는 leftSocket: 동작의 trailL)
function toolEnds(rig, a, b, side = 'rightSocket') {
  const tool = rig[side]?.children[0];
  if (!tool) return false;
  const sock = rig[side];
  if (!tool.userData.tipLocal) {
    sock.updateWorldMatrix(true, true);
    inv.copy(sock.matrixWorld).invert();
    let best = null;
    let bestD = 0;
    tool.traverse((m) => {
      if (!m.isMesh || m.isSkinnedMesh || m.userData.isOutline) return; // 묶은 메시(isSkinnedMesh)는 부품 자리를 뼈로 옮겨 그려 도형만으로는 자리를 모른다
      m.geometry.computeBoundingSphere();
      const bs = m.geometry.boundingSphere;
      const p = bs.center.clone().applyMatrix4(m.matrixWorld).applyMatrix4(inv);
      const d = p.length();
      if (d > bestD) { bestD = d; best = p.multiplyScalar((d + bs.radius * m.getWorldScale(vA).x / sock.getWorldScale(vB).x) / d); }
    });
    if (!best) return false;
    tool.userData.tipLocal = best;
    tool.userData.baseLocal = best.clone().multiplyScalar(0.15);
  }
  sock.updateWorldMatrix(true, false);
  a.copy(tool.userData.baseLocal).applyMatrix4(sock.matrixWorld);
  b.copy(tool.userData.tipLocal).applyMatrix4(sock.matrixWorld);
  return true;
}
