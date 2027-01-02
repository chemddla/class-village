// 방어구 (서버·화면이 같이 쓴다): 머리·몸·신발 세 부위. 작업장 작업대에서 사냥터 재료로 만들고, 부위마다 하나씩 입는다
// - 직업 구분 없이 누구나 입는다. 등급은 사냥터를 따라간다: 나무(마을) → 들판 → 곰(들판 던전) → 숲 → 늪 → 사막
//   숲 등급 = 깊은 숲 어귀·이끼 골짜기(Lv20~27) 몬스터 재료 · 늪 등급 = 안개 늪 깊은 곳(안개 수렁, Lv37~40) 몬스터 재료 (2027-01-02: 숲 Lv20~30 · 늪 Lv30~40 으로 레벨대를 나눴다)
//   (열리는 레벨 minLv 은 그 재료를 주는 몬스터가 나오는 레벨에 맞춘다: 재료가 훨씬 높은 레벨에서만 나오면 열려도 못 만든다)
// - 부위마다 맡는 일: 몸 = 방어력 크게 + 최대 체력 · 머리 = 방어력 조금 + 속성 내성 · 신발 = 방어력 조금 + 걷는 빠르기(곰·늪은 회피도)
// - 같은 등급 세 부위를 모두 입으면 세트 효과 (set)
// - 내구도는 없다 (한 번 만들면 계속 쓴다). 몬스터와 싸울 때만 쓰고, 학생끼리 대결할 때는 쓰지 않는다 (abilitiesOf 를 거치지 않음)
// - 세트 방어력은 열리는 레벨의 기본 방어력(shared/world.js defenseOf)쯤: 늪 세트를 모두 입으면 +28 · 사막 세트는 +37 (그 레벨 기본 방어력의 83~85%)
// - 세트 최대 체력은 등급마다 늘어난다: 나무 20 → 들판 40 → 곰 65 → 숲 85 → 늪 100 → 사막 120
// - 내성은 그 사냥터에 실제로 나오는 몬스터 속성만 (곰 던전·들판 = 땅 · 숲 = 풀·땅 · 늪 = 물·전기 · 사막 = 불·땅)
// 서버 Player.ao = 가진 방어구 id 를 쉼표로 · Player.aw = 입은 방어구 id 를 쉼표로 (부위마다 하나)

export const ARMOR_SLOTS = {
  // kind: 그 부위 방어구 종류 · 방어구 이름은 재료 + 종류 (나무 투구 · 곰털 갑옷 · 장어 가죽 장화), 무기·도구와 같은 방식
  head: { name: '머리', icon: '⛑️', kind: '투구' },
  body: { name: '몸', icon: '🦺', kind: '갑옷' },
  feet: { name: '신발', icon: '👢', kind: '장화' },
};

// 등급: minLv 이 레벨부터 만든다 · set: 같은 등급 세 부위를 모두 입으면 더하는 것 · color: 가방·장비 칸에 보이는 등급 색
export const ARMOR_TIERS = {
  wood: { name: '나무', color: '#b5834f', minLv: 3, set: { def: 1, hp: 10 } },
  field: { name: '들판', color: '#8cc265', minLv: 8, set: { def: 1, hp: 20 } },
  bear: { name: '곰', color: '#d99a5b', minLv: 15, set: { def: 2, hp: 30 } }, // Lv15: 장화의 발톱이 애기곰 던전 '어려움'(Lv15)부터 나온다
  forest: { name: '숲', color: '#3f8a4e', minLv: 24, set: { def: 2, hp: 30, resist: { grass: 0.05, ground: 0.05 } } },
  swamp: { name: '늪', color: '#4f9a9a', minLv: 36, set: { def: 4, hp: 30, resist: { water: 0.05, electric: 0.05 } } }, // Lv36: 찌릿 장어(Lv37~)·바위 거북(38~)
  desert: { name: '사막', color: '#d9824a', minLv: 46, set: { def: 5, hp: 35, resist: { fire: 0.05, ground: 0.05 } } }, // Lv46: 색종이 도마뱀(Lv44~)·각도기 산양(47)·지우개 쇠똥구리(48~)
  mount: { name: '설산', color: '#7fb6e8', minLv: 56, set: { def: 6, hp: 40, resist: { ice: 0.05, water: 0.05 } } }, // Lv56: 말굽자석 바다코끼리(Lv55~)·걸레 야크(57)·형광펜 눈표범(58)
};

// 방어구 하나: def 방어력 · hp 최대 체력 더하기 · move 걷는 빠르기 배수 · acc 명중치 더하기 · avoid 회피치 더하기 · resist { 속성: 비율 } 내성 더하기 · ice 얼음판에서 밀리는 정도 배수 (iceGrip)
// cost 는 shared/ages.js MATS 묶음 (작업대 제작법과 같은 모양) · price 는 작업대에서 함께 내는 돈(원)
export const ARMORS = [
  // ── 나무 (Lv3, 마을·들판 입구 재료) ──
  { id: 'woodHelm', tier: 'wood', slot: 'head', name: '나무 투구', def: 1, resist: { ground: 0.02 }, price: 40, cost: { wood: 4, branch: 3, fluff: 2 } },
  { id: 'woodMail', tier: 'wood', slot: 'body', name: '나무 갑옷', def: 3, hp: 10, price: 60, cost: { wood: 8, branch: 4, fluff: 3 } },
  { id: 'woodShoes', tier: 'wood', slot: 'feet', name: '나무 장화', def: 1, move: 1.02, price: 40, cost: { wood: 4, fluff: 2, feather: 2 } },
  // ── 들판 (Lv8, 들판 몬스터 부산물) ──
  { id: 'fieldHelm', tier: 'field', slot: 'head', name: '부싯돌 투구', def: 2, resist: { ground: 0.04 }, price: 150, cost: { hardwood: 2, flint: 6, eraser: 4, lead: 3 } },
  { id: 'fieldMail', tier: 'field', slot: 'body', name: '털뭉치 갑옷', def: 5, hp: 20, price: 250, cost: { maple: 6, whisker: 6, fluff: 6, spring: 3 } },
  { id: 'fieldShoes', tier: 'field', slot: 'feet', name: '깃털 장화', def: 2, move: 1.03, price: 150, cost: { birch: 4, feather: 6, crayon: 3 } },
  // ── 곰 (Lv15, 들판 던전 애기곰: 털은 쉬움부터 · 발톱은 어려움부터) ──
  { id: 'bearHelm', tier: 'bear', slot: 'head', name: '곰털 투구', def: 3, resist: { ground: 0.05 }, price: 400, cost: { bearfur: 3, hardwood: 3, whisker: 4 } },
  { id: 'bearMail', tier: 'bear', slot: 'body', name: '곰털 갑옷', def: 7, hp: 35, price: 600, cost: { bearfur: 6, hardwood: 4, spring: 6, flint: 6 } },
  { id: 'bearShoes', tier: 'bear', slot: 'feet', name: '곰발톱 장화', def: 3, move: 1.04, avoid: 5, price: 500, cost: { bearclaw: 2, bearfur: 2, peachwood: 6 } },
  // ── 숲 (Lv24, 깊은 숲 재료: 어귀의 다람쥐·버섯 지우개 Lv20~23 · 이끼 골짜기의 이끼 나무자·개굴이·부엉이 23~27. 숲에 몇 마리 없는 고슴도치 가시는 조금만) ──
  { id: 'forestHelm', tier: 'forest', slot: 'head', name: '고슴도치 가시 투구', def: 4, resist: { grass: 0.06 }, price: 900, cost: { foak: 6, squirrel: 5, spore: 3, quill: 2 } },
  { id: 'forestMail', tier: 'forest', slot: 'body', name: '이끼 덩굴 갑옷', def: 9, hp: 55, price: 1300, cost: { foak: 10, mossstone: 6, moss: 4, frogegg: 4 } },
  { id: 'forestShoes', tier: 'forest', slot: 'feet', name: '부엉이 깃털 장화', def: 4, move: 1.05, price: 1000, cost: { fir: 6, owl: 5, frogegg: 3 } },
  // ── 늪 (Lv36, 늪 안쪽 재료: 찌릿 장어 Lv37~40 · 바위 거북 38~40 (안개 수렁) · 왜가리 34~36 (버들 웅덩이). 테이프 거미는 Lv39 부터라 안 쓴다) ──
  { id: 'swampHelm', tier: 'swamp', slot: 'head', name: '거북 등딱지 투구', def: 6, resist: { water: 0.06, electric: 0.06 }, price: 1500, cost: { willow: 6, shellstone: 6, turtleshell: 3, eelskin: 2 } },
  { id: 'swampMail', tier: 'swamp', slot: 'body', name: '거북 등딱지 갑옷', def: 12, hp: 70, price: 2200, cost: { willow: 10, shellstone: 8, turtleshell: 5, eelskin: 4 } },
  { id: 'swampShoes', tier: 'swamp', slot: 'feet', name: '장어 가죽 장화', def: 6, move: 1.05, avoid: 16, price: 1800, cost: { fir: 6, eelskin: 5, heron: 2 } },
  // ── 사막 (Lv46, 골짜기·유적 재료: 색종이 도마뱀 Lv44~46 · 사포 가오리 45~47 · 각도기 산양 47 · 지우개 쇠똥구리 48~50. 선인장 가시·여우 귀털은 어귀) ──
  { id: 'desertHelm', tier: 'desert', slot: 'head', name: '산양 뿔 투구', def: 8, resist: { fire: 0.07, ground: 0.07 }, price: 2400, cost: { thornwood: 6, duskstone: 6, goathorn: 4, spine: 3 } },
  { id: 'desertMail', tier: 'desert', slot: 'body', name: '딱정벌레 껍질 갑옷', def: 16, hp: 85, price: 3500, cost: { palmwood: 10, sandstone: 8, scarab: 5, sandpaper: 4 } },
  { id: 'desertShoes', tier: 'desert', slot: 'feet', name: '도마뱀 장화', def: 8, move: 1.05, avoid: 20, price: 2900, cost: { palmwood: 6, frill: 5, foxear: 3 } },
  // ── 설산 (Lv56, 호수·봉우리 재료: 말굽자석 바다코끼리 Lv55~ · 걸레 야크 57 · 형광펜 눈표범 58. 펭귄 실내화·털실 뭉치·수정테이프 바퀴는 눈밭·호수 어귀) ── (docs/설산_사냥터_설계.md 7장)
  { id: 'mountHelm', tier: 'mount', slot: 'head', name: '엄니 투구', def: 10, resist: { ice: 0.08, water: 0.08 }, price: 3600, cost: { snowpine: 6, blueice: 6, magnet: 4, slipper: 3 } },
  { id: 'mountMail', tier: 'mount', slot: 'body', name: '야크 털 갑옷', def: 20, hp: 100, price: 5200, cost: { sbirch: 10, whiteice: 8, yakhair: 5, yarn: 4 } },
  { id: 'mountShoes', tier: 'mount', slot: 'feet', name: '눈표범 장화', def: 10, move: 1.05, avoid: 24, ice: 0.5, price: 4300, cost: { sbirch: 6, pawfur: 5, tapewheel: 3 } }, // 얼음판에서 밀림이 절반
];
// 얼음판에서 밀리는 정도 (1 이 보통 · 눈표범 장화를 신으면 절반): client/src/main.js iceStep
export const iceGrip = (worn = []) => worn.reduce((k, id) => k * (ARMOR_BY_ID[id]?.ice ?? 1), 1);
export const ARMOR_BY_ID = Object.fromEntries(ARMORS.map((a) => [a.id, a]));

// 가진 방어구 (Player.ao): 쉼표로 이은 id → 목록 (모르는 id·겹친 id 는 뺀다)
export const armorList = (s) => [...new Set(String(s ?? '').split(','))].filter((id) => Object.hasOwn(ARMOR_BY_ID, id));
// 입은 방어구 (Player.aw): 가진 것만, 부위마다 하나 (뒤에 온 것이 이긴다)
export function wornList(s, own = null) {
  const by = {};
  for (const id of armorList(s)) if (!own || own.includes(id)) by[ARMOR_BY_ID[id].slot] = id;
  return Object.keys(ARMOR_SLOTS).map((k) => by[k]).filter(Boolean);
}
// 부위 → 입은 방어구 id
export const wornBySlot = (worn) => Object.fromEntries(worn.map((id) => [ARMOR_BY_ID[id].slot, id]));
// 한 벌을 입거나 벗은 뒤의 입은 목록: 이미 입은 것이면 벗고, 아니면 그 부위 것을 바꿔 입는다
export function toggleWear(worn, id) {
  if (worn.includes(id)) return worn.filter((x) => x !== id);
  return wornList([...worn.filter((x) => ARMOR_BY_ID[x].slot !== ARMOR_BY_ID[id].slot), id].join(','));
}
// 입은 세트 등급 (세 부위가 모두 같은 등급이면 그 등급, 아니면 '')
export function setTier(worn) {
  if (worn.length !== Object.keys(ARMOR_SLOTS).length) return '';
  const t = ARMOR_BY_ID[worn[0]].tier;
  return worn.every((id) => ARMOR_BY_ID[id].tier === t) ? t : '';
}

// 제련소 강화(shared/forge.js)로 더하는 몫: 한 단계마다 그 방어구 방어력의 10% (적어도 0.5) · 최대 체력이 있는 몸 방어구는 체력 5% (올림)
export const armorEnh = (a, n = 0) => ({ def: Math.round(Math.max(0.5, (a.def ?? 0) * 0.1) * n * 10) / 10, hp: a.hp ? Math.ceil(a.hp * 0.05) * n : 0 });
// 입은 방어구 효과를 모두 합친다 (shared/world.js abilitiesOf 의 arm 으로 넘긴다) · en: { 방어구 id: 강화 수치 } (shared/forge.js enhOf)
// magic: { 방어구 id: { 속성: 내성 } } 마법탑에서 부여한 내성 (shared/magic.js magicResist)
export function armorBonus(worn = [], en = {}, magic = {}) {
  const b = { def: 0, hp: 0, move: 1, acc: 0, avoid: 0, resist: {}, set: setTier(worn) };
  const addOne = (a) => {
    b.def += a.def ?? 0;
    b.hp += a.hp ?? 0;
    b.move *= a.move ?? 1;
    b.acc += a.acc ?? 0;
    b.avoid += a.avoid ?? 0;
    for (const [e, v] of Object.entries(a.resist ?? {})) b.resist[e] = (b.resist[e] ?? 0) + v;
  };
  for (const id of worn) if (ARMOR_BY_ID[id]) { addOne(ARMOR_BY_ID[id]); if (en[id]) addOne(armorEnh(ARMOR_BY_ID[id], en[id])); if (magic[id]) addOne({ resist: magic[id] }); }
  if (b.set) addOne(ARMOR_TIERS[b.set].set);
  b.def = Math.round(b.def * 10) / 10;
  return b;
}

// 새로 만든 방어구를 저절로 입을까: 그 부위가 비었거나 지금 입은 것보다 높은 등급이면
const TIER_ORDER = Object.keys(ARMOR_TIERS);
export const betterArmor = (worn, id) => {
  const cur = wornBySlot(worn)[ARMOR_BY_ID[id].slot];
  return !cur || TIER_ORDER.indexOf(ARMOR_BY_ID[id].tier) > TIER_ORDER.indexOf(ARMOR_BY_ID[cur].tier);
};

// 효과를 한 줄로 (작업대 설명·장비 창)
export function armorText(a) {
  const el = { fire: '불', water: '물', grass: '풀', ground: '땅', electric: '전기', ice: '얼음', dragon: '용', dark: '어둠', light: '빛' };
  return [
    a.def && `방어력 +${a.def}`,
    a.hp && `최대 체력 +${a.hp}`,
    a.move && a.move !== 1 && `빠르기 +${Math.round((a.move - 1) * 100)}%`,
    a.acc && `명중치 +${a.acc}`,
    a.avoid && `회피치 +${a.avoid}`,
    a.ice && `얼음판에서 밀림 ${Math.round(a.ice * 100)}%`,
    ...Object.entries(a.resist ?? {}).map(([e, v]) => `${el[e] ?? e} 내성 +${Math.round(v * 100)}%`),
  ].filter(Boolean).join(' · ');
}
