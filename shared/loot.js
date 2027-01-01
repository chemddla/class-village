import { GIFT_REWARDS } from './world.js';

// 몬스터 부산물: 몬스터를 쓰러뜨리면 그 종류만의 부산물이 떨어진다 (싸움에 함께한 학생마다 따로 굴림).
// 부산물은 작업장의 작업대에서 도구·무기를 만들거나(shared/shop.js RECIPES) 마을 건물을 지을 때(shared/ages.js) 쓰고, 남으면 상점에 판다 (shared/shop.js sellPrice)
// color: 그 몬스터 몸의 대표 색 (client/src/monsters/* 의 색과 같게)
// mat: 건축·제작 재료 묶음 이름 (깃털 세 가지는 '깃털' 하나로 묶인다)
export const LOOT = [
  { id: 'loot_fluff', mon: 'nalgae', name: '날개콩 솜털', mat: 'fluff', icon: '☁️', color: 0xffe07a, use: '잠자리채 그물 · 상점 천막' },
  { id: 'loot_pigeon', mon: 'gugu', name: '구구 깃털', mat: 'feather', icon: '🪶', color: 0xa5acb9, use: '활 깃 · 마을회관 장식' },
  { id: 'loot_sparrow', mon: 'jjaek', name: '짹짹이 깃털', mat: 'feather', icon: '🪶', color: 0x9b6a42, use: '활 깃 · 마을회관 장식' },
  { id: 'loot_magpie', mon: 'kkakkak', name: '까치 깃털', mat: 'feather', icon: '🪶', color: 0x2a4a8a, use: '활 깃 · 마을회관 장식' },
  { id: 'loot_lead', mon: 'mongdang', name: '연필심 조각', mat: 'lead', icon: '✏️', color: 0x4a4a52, use: '단검 날 · 마을 게시판' },
  { id: 'loot_spring', mon: 'ttok', name: '볼펜 용수철', mat: 'spring', icon: '🌀', color: 0xc9ccd3, use: '낚싯대 릴 · 가구 공방' },
  { id: 'loot_crayon', mon: 'kkreyong', name: '크레파스 가루', mat: 'crayon', icon: '🖍️', color: 0x5b8ff0, use: '나무 지팡이 · 꽃집 칠하기' },
  { id: 'loot_eraser', mon: 'banjjok', name: '지우개 조각', mat: 'eraser', icon: '🧽', color: 0xf6f3ec, use: '한손검 손잡이 · 가구 공방' },
  { id: 'loot_whisker', mon: 'haak', name: '고양이 털뭉치', mat: 'whisker', icon: '🐈', color: 0xcfc8c0, use: '활 · 여행 가방 · 흔들의자' }, // id·mat 이름은 맨 처음(수염) 그대로 둔다 (저장된 가방·건축 기록과 맞추려고)
  { id: 'loot_ironcase', mon: 'chul', name: '철필통 조각', mat: 'ironcase', icon: '🔩', color: 0x3d8fe0, boss: true, use: '박물관 첫 전시 · 등대' },
  { id: 'loot_bearfur', mon: 'aegom', name: '애기곰의 털', mat: 'bearfur', icon: '🧸', color: 0xd99a5b, boss: true, use: '곰털 배낭(Lv12) · 곰 인형' }, // 들판 던전 보스: 모든 난이도
  { id: 'loot_bearclaw', from: 'aegom', name: '애기곰의 발톱', mat: 'bearclaw', icon: '🐾', color: 0xf3ead8, boss: true, use: '곰발톱 탐험 배낭(Lv18) · 곰 무기(Lv20) · 곰털 깔개' }, // 어려움부터 (BEAR_CLAW)
  // ── 깊은 숲 (Lv20~40) ── 마을 시설 Lv6부터 쓰는 재료는 여기서만 나온다
  { id: 'loot_squirrel', mon: 'dotori', name: '다람쥐 꼬리털', mat: 'squirrel', icon: '🐿️', color: 0xc8743a, use: '깊은 숲 재료 · 마을 시설 Lv6부터' },
  { id: 'loot_quill', mon: 'gosum', name: '고슴도치 가시', mat: 'quill', icon: '🦔', color: 0x8a6248, use: '깊은 숲 재료 · 마을 시설 Lv6부터' },
  { id: 'loot_spore', mon: 'beoseot', name: '버섯 포자 가루', mat: 'spore', icon: '🍄', color: 0xe5544b, use: '깊은 숲 재료 · 마을 시설 Lv6부터' },
  { id: 'loot_moss', mon: 'ikki', name: '이끼 조각', mat: 'moss', icon: '🌿', color: 0x6f9a3a, use: '깊은 숲 재료 · 마을 시설 Lv6부터' },
  { id: 'loot_frogegg', mon: 'gaeguri', name: '말랑 개구리알', mat: 'frogegg', icon: '🐸', color: 0x6fbf4a, use: '깊은 숲 재료 · 마을 시설 Lv6부터' },
  { id: 'loot_owl', mon: 'bueong', name: '부엉이 깃털', mat: 'owl', icon: '🦉', color: 0x8b6a4a, use: '깊은 숲 재료 · 마을 시설 Lv6부터' }, // 들판 깃털(feather)과 따로 센다
  { id: 'loot_glow', mon: 'bandi', name: '반딧불 빛가루', mat: 'glow', icon: '✨', color: 0xd8f060, use: '깊은 숲 재료 · 마을 시설 Lv6부터' },
  { id: 'loot_pincer', mon: 'saseum', name: '사슴벌레 집게', mat: 'pincer', icon: '🪲', color: 0x4a2a1a, use: '깊은 숲 재료 · 마을 시설 Lv6부터' },
  { id: 'loot_wolf', mon: 'neukdae', name: '늑대 털', mat: 'wolf', icon: '🐺', color: 0x8f98a6, use: '깊은 숲 재료 · 마을 시설 Lv6부터' },
  // ── 안개 늪 (Lv20~40) ──
  { id: 'loot_strider', mon: 'somgeum', name: '소금쟁이 다리', mat: 'strider', icon: '🦟', color: 0x5a4636, use: '안개 늪 재료' },
  { id: 'loot_snailshell', mon: 'ureong', name: '우렁이 껍데기', mat: 'snailshell', icon: '🐌', color: 0x7a7a3e, use: '안개 늪 재료' },
  { id: 'loot_glue', mon: 'mulpul', name: '끈적 물풀', mat: 'glue', icon: '🧴', color: 0xbfe3ef, use: '안개 늪 재료' },
  { id: 'loot_snakescale', mon: 'gamul', name: '가물치 비늘', mat: 'snakescale', icon: '🐟', color: 0x4a5a3a, use: '안개 늪 재료' },
  { id: 'loot_heron', mon: 'waegari', name: '왜가리 깃털', mat: 'heron', icon: '🪶', color: 0x9ea6ad, use: '안개 늪 재료' },
  { id: 'loot_ink', mon: 'meok', name: '먹물', mat: 'ink', icon: '🖋️', color: 0x14141a, use: '안개 늪 재료' },
  { id: 'loot_eelskin', mon: 'jangeo', name: '장어 가죽', mat: 'eelskin', icon: '⚡', color: 0x3e5a6e, use: '안개 늪 재료' },
  { id: 'loot_turtleshell', mon: 'geobuk', name: '거북 등딱지', mat: 'turtleshell', icon: '🐢', color: 0x8a8a82, use: '안개 늪 재료' },
  { id: 'loot_tape', mon: 'geomi', name: '테이프 실', mat: 'tape', icon: '🕸️', color: 0xe8dcae, use: '안개 늪 재료' },
  { id: 'loot_crocfang', mon: 'akeo', name: '왕악어 이빨', mat: 'crocfang', icon: '🐊', color: 0x4f7a3a, boss: true, use: '왕악어의 연꽃 늪 보스 재료 · 높은 시설' },
  { id: 'loot_wart', mon: 'dukkeobi', name: '왕두꺼비 혹', mat: 'wart', icon: '🐸', color: 0x8a6a3a, boss: true, use: '안개 늪 필드보스 재료 · 높은 시설' },
  { id: 'loot_nib', mon: 'manyeon', name: '금빛 펜촉', mat: 'nib', icon: '🖋️', color: 0xe2b84a, boss: true, use: '안개 늪 필드보스 재료 · 높은 시설' },
  { id: 'loot_paint', mon: 'mulgam', name: '물감 덩어리', mat: 'paint', icon: '🎨', color: 0x4f8de8, boss: true, use: '깊은 숲 필드보스 재료 · 높은 시설' },
  { id: 'loot_mane', mon: 'udu', name: '우두머리 갈기', mat: 'mane', icon: '🐺', color: 0x5d6676, boss: true, use: '깊은 숲 필드보스 재료 · 높은 시설' },
  { id: 'loot_goldacorn', mon: 'daram', name: '황금 도토리', mat: 'goldacorn', icon: '🌰', color: 0xe8b040, boss: true, use: '엄마곰의 굴 보스 재료 · 높은 시설' }, // 도토리 굴을 없앤 뒤로 엄마곰이 떨어뜨린다 (GOLD_ACORN)
  { id: 'loot_momfur', mon: 'eomgom', name: '엄마곰의 털', mat: 'momfur', icon: '🧸', color: 0x7a4a2b, boss: true, use: '엄마곰의 굴 보스 재료 · 높은 시설' },
  // ── 모래바람 사막 (Lv40~50) ──
  { id: 'loot_foxear', mon: 'yeou', name: '여우 귀털', mat: 'foxear', icon: '🦊', color: 0xe8bf84, use: '사막 재료' },
  { id: 'loot_sting', mon: 'jeongal', name: '전갈 꼬리침', mat: 'sting', icon: '🦂', color: 0xc9702e, use: '사막 재료' },
  { id: 'loot_cactus', mon: 'seonin', name: '선인장 가시', mat: 'spine', icon: '🌵', color: 0x5fa653, use: '사막 재료' },
  { id: 'loot_droplet', mon: 'ttat', name: '땃쥐 물방울', mat: 'droplet', icon: '💧', color: 0x59b7e8, use: '사막 재료' },
  { id: 'loot_frill', mon: 'domabaem', name: '도마뱀 목도리', mat: 'frill', icon: '🦎', color: 0xe85a3c, use: '사막 재료' },
  { id: 'loot_sandpaper', mon: 'sapo', name: '사포 비늘', mat: 'sandpaper', icon: '🟫', color: 0xb9714a, use: '사막 재료' },
  { id: 'loot_vulture', mon: 'doksuri', name: '독수리 깃털', mat: 'vulture', icon: '🪶', color: 0x5b4636, use: '사막 재료' },
  { id: 'loot_goathorn', mon: 'sanyang', name: '산양 뿔', mat: 'goathorn', icon: '📐', color: 0xf3c94e, use: '사막 재료' },
  { id: 'loot_lens', mon: 'kobeura', name: '돋보기 비늘', mat: 'lens', icon: '🔍', color: 0x7fd3ee, use: '사막 재료' },
  { id: 'loot_scarab', mon: 'soettong', name: '딱정벌레 껍질', mat: 'scarab', icon: '🪲', color: 0x34569b, use: '사막 재료' },
  { id: 'loot_statue', mon: 'jakal', name: '석상 조각', mat: 'statue', icon: '🗿', color: 0x5a5f75, use: '사막 재료' },
  // ── 눈꽃 설산 (Lv50~60) ── 방어구 재료 여섯(shared/armor.js 설산 등급) 말고는 쓰임이 아직 없다 (docs/설산_사냥터_설계.md 6장)
  { id: 'loot_tapewheel', mon: 'tokki', name: '수정테이프 바퀴', mat: 'tapewheel', icon: '🐇', color: 0x5bb8e8, use: '설산 방어구 재료' },
  { id: 'loot_chalk', mon: 'bunpil', name: '분필 토막', mat: 'chalk', icon: '🪶', color: 0xe2483d, use: '설산 재료' },
  { id: 'loot_yarn', mon: 'alpaka', name: '털실 뭉치', mat: 'yarn', icon: '🧶', color: 0xf0b48a, use: '설산 방어구 재료' },
  { id: 'loot_slipper', mon: 'penggwin', name: '펭귄 실내화', mat: 'slipper', icon: '🩴', color: 0x4f8fe0, use: '설산 방어구 재료' },
  { id: 'loot_magnet', mon: 'bada', name: '말굽자석 엄니', mat: 'magnet', icon: '🧲', color: 0xe5484a, use: '설산 방어구 재료' },
  { id: 'loot_hotstone', mon: 'wonsung', name: '온천 조약돌', mat: 'hotstone', icon: '♨️', color: 0xe98a5a, use: '설산 재료' },
  { id: 'loot_yakhair', mon: 'yakeu', name: '야크 털', mat: 'yakhair', icon: '🧹', color: 0xd8d3c8, use: '설산 방어구 재료' },
  { id: 'loot_pawfur', mon: 'pyobeom', name: '눈표범 발바닥 털', mat: 'pawfur', icon: '🐾', color: 0xf5f03a, use: '설산 방어구 재료' },
  { id: 'loot_foldwing', mon: 'agiyong', name: '접힌 날개 종이', mat: 'foldwing', icon: '📄', color: 0xe8554a, use: '설산 재료' },
  { id: 'loot_eversnow', mon: 'seorin', name: '녹지 않는 눈', mat: 'eversnow', icon: '❄️', color: 0xbfe6f5, use: '설산 재료' },
  { id: 'loot_cranefeather', mon: 'durumi', name: '두루미 깃', mat: 'cranefeather', icon: '🪶', color: 0x2c3340, use: '설산 재료' },
  { id: 'loot_thermo', mon: 'dambi', name: '온도계 눈금', mat: 'thermo', icon: '🌡️', color: 0xe8443a, use: '설산 재료' },
  { id: 'loot_mammothfur', mon: 'maemeo', name: '매머드 털뭉치', mat: 'mammothfur', icon: '🦣', color: 0x6b4a3a, boss: true, use: '설산 필드보스 재료' },
  { id: 'loot_tuskshard', mon: 'ilgak', name: '일각 뿔 조각', mat: 'tuskshard', icon: '📌', color: 0xe5484a, boss: true, use: '설산 필드보스 재료' },
  { id: 'loot_chimebar', mon: 'silo', name: '고드름 건반', mat: 'chimebar', icon: '🎵', color: 0x4f9fe8, boss: true, use: '설산 필드보스 재료' },
  { id: 'loot_wrap', mon: 'mira', name: '두루마리 천', mat: 'wrap', icon: '🧻', color: 0xfbf3df, use: '사막 재료' },
  { id: 'loot_needle', mon: 'sorage', name: '나침반 바늘', mat: 'needle', icon: '🧭', color: 0xe5484a, boss: true, use: '사막 필드보스 재료 · 높은 시설' },
  { id: 'loot_tapelink', mon: 'julja', name: '줄자 마디', mat: 'tapelink', icon: '📏', color: 0xffc928, boss: true, use: '사막 필드보스 재료 · 높은 시설' },
  { id: 'loot_sphinxnose', mon: 'sphinx', name: '스핑크스 콧조각', mat: 'sphinxnose', icon: '🗿', color: 0xdcb987, boss: true, use: '사막 필드보스 재료 · 높은 시설' },
  { id: 'loot_timesand', mon: 'gaemi', name: '시간의 모래', mat: 'timesand', icon: '⏳', color: 0xf2c25a, boss: true, use: '모래시계 굴 보스 재료 · 높은 시설' },
  { id: 'loot_kitetail', mon: 'yeonyong', name: '연 꼬리 종이', mat: 'kitetail', icon: '🪁', color: 0xe8554a, boss: true, use: '바람 끝 둥지 보스 재료 · 높은 시설' },
  { id: 'loot_warmpebble', mon: 'oncheon', name: '따뜻한 조약돌', mat: 'warmpebble', icon: '♨️', color: 0xf0a070, boss: true, use: '김 서린 온천 굴 보스 재료 · 높은 시설' },
  { id: 'loot_goldbeard', mon: 'parao', name: '황금 수염', mat: 'goldbeard', icon: '👑', color: 0xf2bd3c, boss: true, use: '모래 피라미드 보스 재료 · 높은 시설' },
];
export const LOOT_BY_ID = Object.fromEntries(LOOT.map((l) => [l.id, l]));
export const LOOT_OF = Object.fromEntries(LOOT.filter((l) => l.mon).map((l) => [l.mon, l])); // 몬스터 종류 → 부산물
export const LOOT_CHANCE = 0.5; // 보통 몬스터가 부산물을 떨어뜨릴 확률 (1개, 2026-12-28: 0.4 에서 올림)
export const BOSS_LOOT = 3; // 보스는 함께 싸운 학생마다 늘 이만큼

// 몬스터 하나를 쓰러뜨렸을 때 한 학생이 얻는 부산물: [부산물 id, 개수] 또는 null
export function rollLoot(kind, rand = Math.random) {
  const l = LOOT_OF[kind];
  if (!l) return null;
  if (l.boss) return [l.id, BOSS_LOOT];
  return rand() < LOOT_CHANCE ? [l.id, 1] : null;
}

// 애기곰의 발톱: 던전 난이도(쉬움·보통·어려움·매우 어려움)마다 함께 싸운 학생마다 이만큼 (어려움부터)
export const BEAR_CLAW = [0, 0, 2, 3];
export const BEAR_FUR = [0, 1, 3, 5]; // 애기곰의 털도 난이도가 높을수록 더 (기본 BOSS_LOOT 3개에 더해 3·4·6·8개, 2026-12-27: 7장에서 같은 던전을 여섯 판 돌아야 했다)
export const GOLD_ACORN = [1, 1, 2, 2]; // 엄마곰이 난이도마다 더 떨어뜨리는 황금 도토리 (도토리 굴 대왕 다람쥐 몫을 넘겨받음)
// 보스를 쓰러뜨렸을 때 기본 부산물 말고 더 떨어지는 것: [[부산물 id, 개수], ...] (diff: 던전 난이도, 던전 밖이면 -1)
export function bossExtraLoot(kind, diff) {
  if (kind === 'aegom') return [['loot_bearfur', BEAR_FUR[diff]], ['loot_bearclaw', BEAR_CLAW[diff]]].filter(([, n]) => n > 0);
  if (kind === 'eomgom' && GOLD_ACORN[diff] > 0) return [['loot_goldacorn', GOLD_ACORN[diff]]];
  return [];
}

// ── 던전 보상 상자 ── 던전 보스를 쓰러뜨리면 함께 싸운 학생마다 하나씩 그 자리에 놓인다 (그 학생만 X로 열 수 있음)
// 열면 경험치·돈과 무작위 물건 하나. 난이도가 높을수록 많이·좋게 (물건은 선물 상자 GIFT_REWARDS 의 등급 목록에서, tier: 난이도에 더하는 등급)
// DG_BOXES 차례 = DUNGEONS 차례 (0 애기곰의 숲길 · 1 엄마곰의 굴 · 2 왕악어의 연꽃 늪 · 3 모래시계 굴 · 4 모래 피라미드 · 5 김 서린 온천 굴 · 6 바람 끝 둥지)
export const DG_BOXES = [
  { name: '애기곰의 보상 상자', icon: '🎁', tier: 0, xp: [150, 300, 500, 800], money: [[200, 400], [400, 700], [700, 1200], [1200, 2000]] },
  { name: '엄마곰의 보상 상자', icon: '🎁', tier: 1, xp: [1000, 1500, 2200, 3200], money: [[1400, 2200], [2200, 3400], [3400, 5000], [5000, 7500]] },
  { name: '왕악어의 보상 상자', icon: '🎁', tier: 1, xp: [700, 1000, 1500, 2200], money: [[1000, 1600], [1600, 2500], [2500, 3800], [3800, 5600]] }, // 엄마곰의 굴보다 한 단계 낮은 띠 (입장 Lv20~35)
  { name: '개미귀신의 보상 상자', icon: '🎁', tier: 1, xp: [1500, 2200, 3200, 4500], money: [[2000, 3200], [3100, 4700], [4600, 6800], [6500, 9500]] },
  { name: '파라오의 보상 상자', icon: '🎁', tier: 1, xp: [2200, 3200, 4500, 6500], money: [[2800, 4400], [4300, 6500], [6300, 9300], [9000, 13000]] },
  { name: '온천지기의 보상 상자', icon: '🎁', tier: 1, xp: [3000, 4400, 6200, 8800], money: [[3700, 5800], [5700, 8600], [8300, 12300], [11900, 17200]] }, // 파라오 상자에서 입장료와 같은 비율로
  { name: '연 꼬리 용의 보상 상자', icon: '🎁', tier: 1, xp: [4200, 6000, 8500, 12000], money: [[4900, 7700], [7700, 11700], [11300, 16700], [16200, 23400]] }, // 온천지기 상자에서 입장료와 같은 비율로
];
export const DG_BOX = DG_BOXES[0];
// 땅에 놓인 상자 이름: 애기곰은 저장된 것과 맞추려고 'dgbox난이도' 그대로, 숲 던전은 'dgbox던전_난이도'
export const dgBoxId = (diff, kind = 0) => (kind ? `dgbox${kind}_${diff}` : `dgbox${diff}`);
const DG_BOX_RE = /^dgbox(?:([1-9])_)?([0-3])$/;
export function dgBoxDiff(f) { // 땅에 놓인 물건 이름 → 난이도 (보상 상자가 아니면 -1)
  const m = DG_BOX_RE.exec(f ?? '');
  return m && DG_BOXES[Number(m[1] ?? 0)] ? Number(m[2]) : -1;
}
export function dgBoxKind(f) { // 땅에 놓인 물건 이름 → 어느 던전 상자인지 (보상 상자가 아니면 -1)
  const m = DG_BOX_RE.exec(f ?? '');
  return m && DG_BOXES[Number(m[1] ?? 0)] ? Number(m[1] ?? 0) : -1;
}
export const dgBoxOf = (f) => DG_BOXES[dgBoxKind(f)] ?? DG_BOX;
export function rollDgBox(diff, rand = Math.random, kind = 0) {
  const B = DG_BOXES[kind] ?? DG_BOX;
  const list = GIFT_REWARDS[Math.min(GIFT_REWARDS.length - 1, diff + B.tier)].filter((g) => g.items);
  let r = rand() * list.reduce((a, g) => a + g.weight, 0);
  const g = list.find((x) => (r -= x.weight) < 0) ?? list[0];
  const pick = ([lo, hi]) => lo + Math.floor(rand() * (hi - lo + 1));
  return { item: g.items[Math.floor(rand() * g.items.length)], n: pick(g.n), money: Math.round(pick(B.money[diff]) / 10) * 10, xp: B.xp[diff] };
}
