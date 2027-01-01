// 깊은 숲·안개 늪·사막 몬스터 고유 스킬 (docs/숲_사냥터_설계.md 10장 · docs/늪_사냥터_설계.md · docs/사막_몬스터_설계.md): 종류마다 하나. 화면(client/src/monsters/monskill.js)과 검사(monskill.check.js)가 같이 읽는다
// 공통: 싸우는 중(쫓기·화남)에만, 싸움이 시작되고 SKILL_START 초 뒤부터 cool(±SKILL_JITTER)초마다. warn 초 동안 바닥 빨간 예고가 차오르고 다 차면 닿는다
// mul: 아픔 (그 몬스터 atk 배수, 보스 큰 공격 1.2~1.8 보다 약하게) · 거리·크기는 m · 시간은 초
// el: 스킬 속성 (shared/world.js ELEMENTS, 스킬 생김새에 맞춰). 학생은 속성이 없어 약점·반감은 없지만 그 속성 내성(abilitiesOf resist)만큼 덜 아프고, 맞으면 피해 숫자가 그 속성 색으로 뜬다
//   몬스터 자기 속성과 다를 수 있다 (예: 풀 속성 나무자가 땅을 내려치면 땅, 부엉이의 한밤 급강하는 어둠)
// st: 스킬에 맞으면 거는 상태 이상 { 이름: 확률 } (shared/world.js STATUS · PLAYER_STATUS, 시간은 STATUS 기본값). 생김새에 맞는 것만:
//   가시·발톱·이빨 → 출혈 · 번개 → 감전 · 포자 → 중독. 보통 공격은 걸지 않는다 (docs/2차_전직_마법사_설계.md 0-2)
export const SKILL_START = 3;
export const SKILL_JITTER = 1;
export const SKILL_ELITE_COOL = 0.8; // 던전 정예는 쿨다운 ×0.8
export const SKILL_WARN = [1.0, 0.9, 0.8]; // 구역(어귀·골짜기·반딧불 — 사막은 어귀·골짜기·유적)마다 가장 짧은 예고 시간

export const MON_SKILLS = {
  // 🌰 숲 어귀
  dotori: { name: '도토리 세 발', icon: '🌰', el: 'grass', warn: 1.0, cool: 7, mul: 1.0, range: [2.5, 7], n: 3, gap: 1.3, r: 0.9 }, // 학생 자리와 그 좌우 gap 에 원 n 개
  gosum: { name: '가시 공', icon: '🦔', el: 'ground', warn: 3.0, cool: 10, mul: 1.2, r: 2.2, hpBelow: 0.7, guard: 0.35, thorn: 0.5, thornR: 1.5, st: { bleed: 1 } }, // 말린 warn 초: 받는 피해 ×guard · thornR 안에서 때리면 thorn 배 찔림 → 둘레 r 터뜨리기 (가시에 출혈)
  beoseot: { name: '포자 구름', icon: '🍄', el: 'grass', warn: 1.0, cool: 9, mul: 1.0, r: 2.0, cloud: 5, tick: 0.3, slow: 1.5, st: { poison: 1 } }, // 착지 둘레 r (맞으면 중독) → 구름이 cloud 초 남아 1초마다 tick 배 + 느려짐
  // 🍄 이끼 골짜기
  ikki: { name: '한 자 내려치기', icon: '📏', el: 'ground', warn: 0.9, cool: 7, mul: 1.5, range: 4, len: 4.0, halfW: 0.5, stuck: 1.0 }, // 앞으로 직선 len · 반폭 halfW → stuck 초 박힘
  gaeguri: { name: '쭉 혓바닥', icon: '🐸', el: 'water', warn: 0.9, cool: 8, mul: 0.8, range: 5.5, len: 5.5, halfW: 0.35, pullTo: 1.0 }, // 가는 직선 → 맞으면 개구리 앞 pullTo m 까지 끌려와 바로 덮치기
  bueong: { name: '한밤 급강하', icon: '🦉', el: 'dark', warn: 0.9, follow: 1.2, cool: 10, mul: 1.5, critMul: 2, range: 3, r: 1.4, high: 1.6, dizzy: 1.2, st: { bleed: 0.5 } }, // follow 초 동안 그림자가 따라옴(날아 있어 안 맞음) → 멈추고 warn 초 → 내리꽂기 (발톱에 출혈) → dizzy 초 어질어질
  // ✨ 반딧불 숲속
  bandi: { name: '찌릿 빛 고리', icon: '✨', el: 'light', warn: 0.8, cool: 8, mul: 1.3, inner: 1.0, r: 3.2, dim: 1.5, st: { shock: 1 } }, // 띠(inner ~ r)만 아픔, 바짝 붙으면 안전 → 맞으면 감전 · dim 초 동안 회피 0
  saseum: { name: '집어 던지기', icon: '🪲', el: 'ground', warn: 0.8, cool: 9, mul: 1.4, range: 2.4, r: 2.4, half: 0.87, toss: 3.5, back: 1.5, backArc: 1.05 }, // 앞 부채꼴(반각 half) → 옆으로 toss m 던짐 · 예고 중 등(±backArc)을 때리면 back 배
  neukdae: { name: '둘이서 몰이', icon: '🐺', el: 'neutral', warn: 0.8, cool: 11, soloCool: 8, mul: 1.3, range: 6, len: 7, halfW: 0.6, run: 0.35, mate: 0.25, pant: 1.0, mateR: 5, st: { bleed: 0.5 } }, // 짝과 함께 학생 자리를 지나 len m 달려듦 (짝은 mate 초 늦게, 물리면 출혈) → pant 초 헐떡임
  // 🌾 늪 갈대 어귀 (docs/늪_사냥터_설계.md 고유 스킬 표)
  ureong: { name: '껍데기 숨기', icon: '🐌', el: 'ground', warn: 3.0, cool: 10, mul: 0, range: 2.5, hpBelow: 0.8, guard: 0.5 }, // 공격 없이 warn 초 동안 껍데기 속: 받는 피해 ×guard (방어 2배)
  somgeum: { name: '물 미끄럼', icon: '💧', el: 'water', warn: 1.0, cool: 8, mul: 1.2, range: [2, 6], len: 6, halfW: 0.5, run: 0.3, pant: 0.6 }, // 학생 쪽 직선으로 len m 쭉 미끄러지며 부딪힘 (늑대 몰이 혼자판)
  mulpul: { name: '끈적 풀', icon: '🌿', el: 'grass', warn: 1.0, cool: 8, mul: 0.9, range: [2, 6], n: 1, gap: 0, r: 1.2, slow: 2 }, // 학생 자리에 원 하나 → 맞으면 slow 초 느려짐
  // 🌳 버들 웅덩이
  gamul: { name: '물에서 덮치기', icon: '🐟', el: 'water', warn: 1.4, cool: 10, mul: 1.4, range: [2.5, 7], r: 1.3 }, // 물속으로 사라졌다가 학생 자리 원에서 튀어 오름 (몬스터가 그 자리로 옮겨감)
  waegari: { name: '긴 부리', icon: '🪶', el: 'neutral', warn: 0.9, cool: 8, mul: 1.4, range: 6, len: 6, halfW: 0.3, stuck: 0.5 }, // 앞쪽 가늘고 긴 직선
  meok: { name: '먹물 웅덩이', icon: '🖋️', el: 'dark', warn: 0.9, cool: 10, mul: 0.8, range: [2.5, 7], n: 3, gap: 1.4, r: 1.0, pool: 6, tick: 0.3 }, // 원 셋 → 먹물이 pool 초 남아 밟으면 1초마다 tick 배
  // 🌫️ 안개 수렁
  jangeo: { name: '찌릿 고리', icon: '⚡', el: 'electric', warn: 0.8, cool: 9, mul: 1.2, r: 2.4, stun: 1, st: { shock: 1 } }, // 제 둘레 원 → 맞으면 stun 초 기절 (저려서 꼼짝 못 함, STATUS.stun) + 감전
  geobuk: { name: '바위 구르기', icon: '🐢', el: 'ground', warn: 1.0, cool: 10, mul: 1.5, range: [2, 7], len: 6, halfW: 0.7, run: 0.65, pant: 1.2 }, // 몸을 숨기고 직선으로 len m 굴러옴 → pant 초 머리·다리 꺼냄
  geomi: { name: '칭칭 테이프', icon: '🕷️', el: 'neutral', warn: 0.8, cool: 9, mul: 0.9, range: 3, r: 3.0, half: 0.7, slow: 1 }, // 앞 부채꼴(반각 half) → 맞으면 slow 초 묶임 (느려짐)
  // 🏜️ 사막 모래 언덕 어귀 (docs/사막_몬스터_설계.md 1장)
  yeou: { name: '모래 뿌리기', icon: '🦊', el: 'ground', warn: 1.0, cool: 8, mul: 0.8, range: 3.2, r: 3.2, half: 0.6, st: { blind: 0.7 } }, // 뒤돌아 뒷발로: 앞 부채꼴(반각 half) → 모래가 눈에 들어가 시야 가림
  jeongal: { name: '동그라미 긋기', icon: '🦂', el: 'ground', warn: 1.2, cool: 9, mul: 1.2, range: 3, inner: 1.6, r: 3.0, st: { poison: 0.5 } }, // 띠(inner ~ r)만 아픔, 바짝 붙으면 안전 (반딧불이와 같은 모양) · 침에 중독
  seonin: { name: '가시 연필 세 자루', icon: '🌵', el: 'grass', warn: 1.0, cool: 8, mul: 1.1, range: 8, len: 8, halfW: 0.3, n: 3, gap: 0.52, stuck: 0.5, st: { bleed: 0.5 } }, // 제자리에서 앞으로 직선 n 갈래, 갈래 사이 gap 라디안 (그 사이에 서면 안전)
  ttat: { name: '똑 똑 똑', icon: '💧', el: 'water', warn: 1.0, cool: 8, mul: 0.6, range: 7, n: 3, every: 0.55, r: 1.0, slow: 1 }, // 물방울 n 개를 every 초마다: 그때 학생이 선 자리에 원 → 저마다 warn 초 뒤 떨어짐 (계속 걸으면 안 맞음)
  // 🪨 붉은 바위 골짜기
  domabaem: { name: '목도리 불꽃', icon: '🦎', el: 'fire', warn: 0.9, cool: 9, mul: 1.3, range: 4.5, r: 5.0, half: 0.6 }, // 앞 부채꼴(반각 half) 로 불꽃
  sapo: { name: '찌릿 스치기', icon: '⚡', el: 'electric', warn: 1.2, cool: 10, mul: 1.2, range: 7, len: 8, halfW: 0.7, run: 0.4, pant: 1.0, st: { shock: 1 } }, // 모래에 숨었다가 학생 쪽 직선으로 len m 스쳐 지나감 → 감전 · pant 초 헥헥
  doksuri: { name: '내리꽂기', icon: '🦅', el: 'neutral', warn: 0.9, follow: 1.4, cool: 11, mul: 1.5, range: 5, r: 1.5, high: 1.6, dizzy: 1.4 }, // 부엉이와 같은 틀: follow 초 동안 그림자가 따라옴 → 멈추고 warn 초 → 꽂힘 → dizzy 초 어질어질
  sanyang: { name: '각도 재기', icon: '📐', el: 'ground', warn: 1.1, cool: 9, mul: 1.3, range: 4, r: 4.5, degs: [30, 60, 90] }, // 앞 부채꼴 넓이가 degs 가운데 하나 (바닥에 숫자가 뜸)
  // 🏛️ 잠든 유적
  kobeura: { name: '햇빛 모으기', icon: '🔍', el: 'fire', warn: 0.9, cool: 10, mul: 0.4, range: 7, r: 1.0, beam: 2.4, chase: 2.2, every: 0.8 }, // 빛점이 beam 초 동안 초속 chase m 로 따라오며 every 초마다 태움 (걸으면 따돌림)
  soettong: { name: '가루 공 굴리기', icon: '🪲', el: 'ground', warn: 0.9, cool: 10, mul: 1.4, range: 8, len: 9, halfW: 0.6, run: 1.5, daze: 2 }, // 공이 run 초 동안 len m 굴러옴 · 굴러오는 공을 때려 부수면 쇠똥구리가 daze 초 멍
  jakal: { name: '함께 깨어나기', icon: '🗿', el: 'dark', warn: 0.8, cool: 11, soloCool: 8, mul: 1.3, range: 6, len: 6, halfW: 0.6, run: 0.35, mate: 0.3, pant: 1.0, mateR: 6 }, // 늑대와 같은 틀: 짝은 mate 초 늦게
  // 눈꽃 설산 자작나무 눈밭 (docs/설산_사냥터_설계.md 3장)
  tokki: { name: '하얀 줄 긋기', icon: '🐇', el: 'neutral', warn: 1.0, cool: 9, mul: 1.0, range: [2, 6], len: 7, halfW: 0.5, run: 0.35, pant: 0.8, strip: 4 }, // 학생 쪽 직선으로 len m 깡충 → 지나간 자리에 하얀 줄이 strip 초 남고, 밟으면 미끄러짐 (STATUS.slip)
  bunpil: { name: '톡톡톡 가루', icon: '🪶', el: 'ground', warn: 1.0, cool: 8, mul: 0.8, range: 3.6, r: 4.0, half: 0.6, st: { blind: 0.7 } }, // 앞 부채꼴(반각 half)로 분필 가루 → 시야 가림 (사막여우와 같은 틀)
  alpaka: { name: '털실 퉤', icon: '🧶', el: 'grass', warn: 1.0, cool: 8, mul: 1.1, range: 7, len: 8, halfW: 0.45, stuck: 0.6, slow: 2 }, // 제자리에서 앞으로 직선 → 맞으면 slow 초 느려짐
  dambi: { name: '뚝 떨어진 온도', icon: '🌡️', el: 'ice', warn: 1.1, cool: 9, mul: 1.2, range: 2.6, r: 3.0, slow: 2 }, // 제 둘레 원 → 맞으면 slow 초 느려짐 (빨간 눈금이 다 내려가기 전에 물러서기)
  // 설산 거울 얼음 호수
  penggwin: { name: '배 미끄럼', icon: '🐧', el: 'water', warn: 1.0, cool: 10, mul: 1.0, range: [2.5, 8], len: 9, halfW: 0.55, run: 0.45, pant: 0.8 }, // 배를 깔고 직선 len m (얼음판에서 시작하면 MOUNT_ICE.dash 배). 셋이 저마다 쓴다
  bada: { name: '끌어당기기', icon: '🧲', el: 'electric', warn: 1.2, cool: 11, mul: 1.3, range: 6, r: 7, half: 0.6, pullTo: 1.2, slam: 1.0, slamR: 2.5 }, // 앞 부채꼴(반지름 r · 반각 half) 안의 학생을 pullTo m 앞까지 끌어옴(아프지 않음) → slam 초 뒤 제 둘레 slamR 에 쿵
  wonsung: { name: '뜨거운 물 끼얹기', icon: '♨️', el: 'fire', warn: 1.0, cool: 9, mul: 0.7, range: 6, r: 1.4, n: 3, gap: 3.2 }, // 학생 자리와 그 좌우 세 자리에 뜨거운 물 (사이로 피함)
  // ── 눈보라 봉우리 (docs/설산_사냥터_설계.md 3장) ──
  yakeu: { name: '쓱싹 밀기', icon: '🧹', el: 'ground', warn: 1.1, cool: 10, mul: 1.4, range: [2.5, 8], len: 10, halfW: 0.7, run: 0.6, pant: 1.1, freeze: 3, strip: 5 }, // 직선 len m 를 밀고 감 → 젖은 길이 freeze 초 뒤 얼어 strip 초 동안 미끄럽다 (비킨 뒤 그 길을 밟지 않기)
  pyobeom: { name: '밑줄 쫙', icon: '🖍️', el: 'neutral', warn: 1.0, cool: 11, mul: 1.5, range: [3, 9], legs: [6, 5], bend: 1.0, halfW: 0.55, run: 0.5, pant: 1.2 }, // 한 번 꺾인 줄(legs m, bend 라디안)을 긋고 그 줄을 따라 덮침 (줄 밖으로 나갔다가 헐떡일 때 때리기)
  agiyong: { name: '접었다 폈다', icon: '🐉', el: 'dragon', warn: 1.0, cool: 10, mul: 1.3, range: [2, 7], len: 9, halfW: 0.55, run: 0.4, pant: 1.0, r: 5, half: 0.6 }, // 날개를 접으면 직선 len m 로 날아들고, 펴면 부채꼴(반지름 r · 반각 half) 찬 숨. 어느 쪽인지는 겨눈 자리로 정해 모든 화면이 같다
  seorin: { name: '눈덩이 던지기', icon: '⛄', el: 'ice', warn: 1.2, cool: 11, mul: 1.4, range: 8, r: 2.5, arm: 3, armW: 0.6, armMul: 0.7, gap: 0.4 }, // 겨눈 자리(반지름 r)에 큰 눈덩이 → gap 초 뒤 작은 눈덩이 넷이 십자로 arm m 튐 (대각선 쪽으로 피하기)
  durumi: { name: '챙—', icon: '🔔', el: 'ice', warn: 1.0, cool: 10, mul: 1.2, range: 4.5, rings: [[1.5, 3], [3.5, 5.5]], gap: 0.6 }, // 안쪽 고리가 먼저 울리고 gap 초 뒤 바깥 고리 (안이 울릴 때 바깥에, 바깥이 울릴 때 안으로)
  mira: { name: '두루마리 풀기', icon: '🧻', el: 'dark', warn: 0.9, cool: 10, mul: 0.8, range: 6, len: 7, halfW: 0.5, hold: 1.4, again: 0.7, slow: 1.5 }, // 직선으로 펼쳤다가 hold 초 뒤 되감으며 한 번 더 (되감기 예고는 again 초)
};
