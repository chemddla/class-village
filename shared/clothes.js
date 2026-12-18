// 옷가게 (서버·화면이 같이 쓴다): 옷 목록 · 오늘 진열된 옷 · 입기 (look 에 넣는 값)
// 옷 하나 = 한 자리(slot)에 입는 것. 입으면 그 자리의 look 값들을 옷의 값으로 바꾸고, 벗으면 그 값들을 지워 기본 모습으로
// 캐릭터가 가진 옷 모양(client/src/villager/villager.js OUTFITS·HATS·하의·신발·소품)과 색을 섞어 만든다

// 자리마다 바꾸는 look 값
export const SLOTS = {
  top: { name: '윗옷', keys: ['outfit', 'top', 'accent', 'collar', 'print', 'pattern'] },
  bottom: { name: '하의', keys: ['bottom', 'bottomColor', 'bottomSet', 'bottomStyle'] },
  legs: { name: '스타킹', keys: ['tights'] },
  shoes: { name: '신발', keys: ['shoes', 'shoeStyle', 'shoeAccent', 'shoePattern'] },
  hat: { name: '모자', keys: ['hat', 'hatColor', 'hatBand'] },
  waist: { name: '허리 셔츠', keys: ['plaid'] },
  glasses: { name: '안경', keys: ['glasses', 'glassesStyle', 'glassesColor', 'lensColor'] },
  hairAcc: { name: '머리 소품', keys: ['hairAcc', 'hairAccColor'] }, // 머리핀 · 머리띠 · 리본 · 꽃 (모양은 client/src/villager/villager.js HAIR_ACCS)
  umbrella: { name: '우산', keys: ['umbrella', 'umbrellaColor', 'umbrellaAccent'] }, // 비·눈 오는 바깥에서 펴 든다 (모양은 client/src/villager/villager.js UMBRELLAS)
  backpack: { name: '가방', keys: ['backpack'] },
  crown: { name: '왕관', keys: ['crown'] },
  tail: { name: '꼬리', keys: ['tail'] }, // 엉덩이에 다는 꼬리 (레이드 보상, 모양은 client/src/villager/villager.js TAILS)
};
export const CLOTH_KEYS = Object.values(SLOTS).flatMap((s) => s.keys);

// 색 이름 → 색 (옷 이름에 붙는다)
const PAL = [
  ['빨간', '#e2574c'], ['주황', '#f29a4a'], ['노란', '#f2d04b'], ['연두', '#9bd66f'], ['초록', '#4f9a5a'], ['하늘색', '#7ac8ff'],
  ['파란', '#3d6fc4'], ['남색', '#2f3f6b'], ['보라', '#8a6fd1'], ['분홍', '#f28aa0'], ['하얀', '#f7f4ec'], ['검은', '#2b2b33'],
  ['회색', '#9aa1a8'], ['베이지', '#d9c19b'], ['갈색', '#8a5a3c'], ['민트', '#8fdcc4'], ['라벤더', '#c7b6f2'], ['겨자색', '#c9a23a'],
];
const C = Object.fromEntries(PAL.map(([n, c]) => [n, c]));
const pick = (names) => names.map((n) => [n, C[n]]);

const list = [];
const add = (id, slot, name, price, look) => list.push({ id, slot, name, price, look });
// 윗옷: 옷 모양 × 색 (오버핏·후드·집업·레이어드는 배색도 있다)
pick(['빨간', '주황', '노란', '연두', '초록', '하늘색', '파란', '남색', '보라', '분홍', '하얀', '검은', '회색', '민트', '라벤더']).forEach(([n, c], i) => add(`tee${i}`, 'top', `${n} 무지티`, 80, { outfit: 'tee', top: c }));
pick(['하얀', '하늘색', '분홍', '노란', '민트', '라벤더']).forEach(([n, c], i) => add(`col${i}`, 'top', `${n} 카라 티`, 120, { outfit: 'tee', top: c, collar: '#fffaf2' }));
[['검은', '빨간'], ['하얀', '파란'], ['회색', '노란'], ['남색', '하얀'], ['베이지', '갈색'], ['초록', '하얀'], ['보라', '분홍'], ['주황', '검은']]
  .forEach(([n, a], i) => add(`st${i}`, 'top', `${n} 오버핏 반팔`, 150, { outfit: 'street', top: C[n], accent: C[a] }));
[['회색', '빨간'], ['검은', '하얀'], ['하늘색', '하얀'], ['분홍', '하얀'], ['노란', '검은'], ['초록', '노란'], ['남색', '주황'], ['라벤더', '하얀']]
  .forEach(([n, a], i) => add(`hd${i}`, 'top', `${n} 로고 후드티`, 200, { outfit: 'hoodie', top: C[n], accent: C[a] }));
[['남색', '하얀'], ['빨간', '하얀'], ['검은', '노란'], ['초록', '하얀'], ['보라', '하얀'], ['하늘색', '남색']]
  .forEach(([n, a], i) => add(`tr${i}`, 'top', `${n} 트랙 집업`, 180, { outfit: 'track', top: C[n], accent: C[a] }));
[['노란', '하얀'], ['분홍', '하얀'], ['하늘색', '하얀'], ['검은', '회색'], ['연두', '하얀'], ['겨자색', '갈색']]
  .forEach(([n, a], i) => add(`ly${i}`, 'top', `${n} 레이어드 긴팔`, 170, { outfit: 'layered', top: C[n], accent: C[a] }));
// 하의: 반바지 · 치마 · 긴바지 × 색
for (const [kind, label, price] of [['shorts', '반바지', 80], ['skirt', '치마', 110], ['pants', '긴바지', 120]]) {
  pick(['남색', '검은', '베이지', '하얀', '갈색', '분홍', '하늘색', '초록']).forEach(([n, c], i) => add(`${kind}${i}`, 'bottom', `${n} ${label}`, price, { bottom: kind, bottomColor: c, bottomSet: true }));
}
// 새 하의: 청바지 · 찢어진 청바지 · 슬랙스 · 트레이닝 바지 · 스키니진 (긴바지 모양 + bottomStyle 무늬) · 테니스 치마 · 롱치마 · 체크 롱치마
const JEAN = [['진청', '#2c3e66'], ['중청', '#4a6a9c'], ['연청', '#8fb0d6']];
const bot = (kind, style) => (c) => ({ bottom: kind, bottomColor: c, bottomSet: true, bottomStyle: style });
JEAN.forEach(([n, c], i) => add(`jn${i}`, 'bottom', `${n} 청바지`, 150, bot('pants', 'jeans')(c)));
[...JEAN.slice(1), ['검정', '#2b2b33']].forEach(([n, c], i) => add(`rj${i}`, 'bottom', `${n} 찢어진 청바지`, 170, bot('pants', 'ripped')(c)));
[['검정', '#2b2b33'], ['베이지', '#d9c19b'], ['그레이', '#8d939a']].forEach(([n, c], i) => add(`sl${i}`, 'bottom', `${n} 슬랙스`, 160, bot('pants', 'slacks')(c)));
const TRAIN = [['검정', '#2b2b33'], ['흰색', '#f7f4ec'], ['그레이', '#9aa1a8'], ['남색', '#2f3f6b']];
TRAIN.forEach(([n, c], i) => add(`jg${i}`, 'bottom', `${n} 트레이닝 바지`, 130, bot('pants', 'jogger')(c)));
[JEAN[0], JEAN[2], ['검정', '#2b2b33']].forEach(([n, c], i) => add(`sk${i}`, 'bottom', `${n} 스키니진`, 160, bot('pants', 'skinny')(c)));
pick(['하얀', '분홍', '하늘색', '남색', '검은', '노란', '민트', '라벤더', '빨간', '초록']).forEach(([n, c], i) => add(`tn${i}`, 'bottom', `${n} 테니스 치마`, 130, bot('skirt', 'tennis')(c)));
pick(['베이지', '검은', '남색', '하얀', '분홍', '갈색']).forEach(([n, c], i) => add(`ls${i}`, 'bottom', `${n} 롱치마`, 150, bot('skirt', 'long')(c)));
[['빨강', '#c8443c'], ['초록', '#3f7a4c'], ['남색', '#2f3f6b'], ['갈색', '#8a5a3c']].forEach(([n, c], i) => add(`lc${i}`, 'bottom', `${n} 체크 롱치마`, 170, bot('skirt', 'check')(c)));
// 새 윗옷: 트레이닝 상의(트랙 집업 + 소매 옆줄) · 줄무늬 티 · 맨투맨 · 셔츠 · 원피스(단정 · 꽃무늬 · 물방울 프릴) · 우비
TRAIN.forEach(([n, c], i) => add(`tt${i}`, 'top', `${n} 트레이닝 상의`, 170, { outfit: 'track', top: c, accent: n === '흰색' ? '#2f3f6b' : '#f7f4ec', pattern: 'line' }));
[['하양·남색', '하얀', '남색'], ['하양·빨강', '하얀', '빨간'], ['노랑·하양', '노란', '하얀'], ['민트·하양', '민트', '하얀'], ['검정·하양', '검은', '하얀'], ['분홍·하양', '분홍', '하얀']]
  .forEach(([n, t, a], i) => add(`sp${i}`, 'top', `${n} 줄무늬 티`, 110, { outfit: 'tee', top: C[t], accent: C[a], pattern: 'stripe' }));
pick(['회색', '남색', '검은', '하늘색', '베이지', '라벤더', '초록', '분홍']).forEach(([n, c], i) => add(`mt${i}`, 'top', `${n} 맨투맨`, 170, { outfit: 'sweat', top: c }));
pick(['하얀', '하늘색', '분홍', '노란', '민트', '라벤더', '회색', '남색', '검은', '베이지']).forEach(([n, c], i) => add(`bs${i}`, 'top', `${n} 셔츠`, 160, { outfit: 'shirt', top: c }));
pick(['남색', '하늘색', '분홍', '검은', '라벤더']).forEach(([n, c], i) => add(`dr${i}`, 'top', `${n} 단정 원피스`, 250, { outfit: 'dress', top: c, collar: '#fffaf2' }));
[['하얀', '분홍'], ['분홍', '하얀'], ['하늘색', '노란'], ['노란', '빨간']].forEach(([n, a], i) => add(`df${i}`, 'top', `${n} 꽃무늬 원피스`, 280, { outfit: 'dress', top: C[n], accent: C[a], pattern: 'floral' }));
[['빨간', '하얀'], ['노란', '검은'], ['보라', '노란'], ['하늘색', '분홍']].forEach(([n, a], i) => add(`dp${i}`, 'top', `${n} 물방울 프릴 원피스`, 300, { outfit: 'dress', top: C[n], accent: C[a], pattern: 'dot' }));
pick(['노란', '빨간', '초록']).forEach(([n, c], i) => add(`rc${i}`, 'top', `${n} 우비`, 220, { outfit: 'raincoat', top: c }));
[['노란', '하얀'], ['하늘색', '하얀'], ['분홍', '하얀']].forEach(([n, a], i) => add(`rd${i}`, 'top', `${n} 물방울 우비`, 240, { outfit: 'raincoat', top: C[n], accent: C[a], pattern: 'dot' }));
[['민트', '#bfeadc'], ['라벤더', '#ddd2f7'], ['분홍', '#f9c6d3'], ['하늘색', '#bfe3f7']].forEach(([n, c], i) => add(`rp${i}`, 'top', `파스텔 ${n} 우비`, 230, { outfit: 'raincoat', top: c }));
// 신발: 운동화 · 앵클 부츠 · 장화 · 메리제인 구두 · 샌들 · 롱부츠 · 구두 (모양은 client/src/villager/villager.js SHOE_STYLES)
pick(['빨간', '노란', '초록', '하늘색', '파란', '보라', '분홍', '하얀', '검은', '갈색']).forEach(([n, c], i) => add(`sh${i}`, 'shoes', `${n} 운동화`, 90, { shoes: c, shoeStyle: 'sneaker' }));
pick(['갈색', '검은', '베이지', '회색']).forEach(([n, c], i) => add(`bt${i}`, 'shoes', `${n} 앵클 부츠`, 150, { shoes: c, shoeStyle: 'boots' }));
pick(['노란', '빨간', '초록', '하늘색', '분홍']).forEach(([n, c], i) => add(`rb${i}`, 'shoes', `${n} 장화`, 130, { shoes: c, shoeStyle: 'rain' }));
pick(['검은', '빨간', '분홍', '하얀', '남색']).forEach(([n, c], i) => add(`mj${i}`, 'shoes', `${n} 메리제인 구두`, 140, { shoes: c, shoeStyle: 'maryjane' }));
pick(['갈색', '하늘색', '분홍', '하얀']).forEach(([n, c], i) => add(`sd${i}`, 'shoes', `${n} 샌들`, 100, { shoes: c, shoeStyle: 'sandals' }));
pick(['검은', '갈색', '하얀', '빨간', '베이지']).forEach(([n, c], i) => add(`lb${i}`, 'shoes', `${n} 롱부츠`, 220, { shoes: c, shoeStyle: 'longboots' }));
// 구두: 로퍼 · 옥스퍼드 (shoeAccent = 투톤 배색 앞코·뒤축) · 발레 플랫 (shoeAccent = 리본 색) · 첼시 부츠
[['갈색', '#8a5a3c'], ['검은', '#2b2b33'], ['버건디', '#7a2e3a'], ['남색', '#2f3f6b'], ['카멜', '#b9824f']].forEach(([n, c], i) => add(`lf${i}`, 'shoes', `${n} 로퍼`, 170, { shoes: c, shoeStyle: 'loafer' }));
[['검은', '#2b2b33', null], ['갈색', '#7a4a30', null], ['흑백 투톤', '#f7f4ec', '#2b2b33'], ['갈색 투톤', '#efe3cc', '#7a4a30']]
  .forEach(([n, c, a], i) => add(`ox${i}`, 'shoes', `${n} 옥스퍼드 구두`, a ? 220 : 190, a ? { shoes: c, shoeStyle: 'oxford', shoeAccent: a } : { shoes: c, shoeStyle: 'oxford' }));
[['분홍', '#f4b4c4', '#e27a94'], ['검은', '#2b2b33', '#f7f4ec'], ['하얀', '#f7f4ec', '#f28aa0'], ['빨간', '#d9443c', '#2b2b33'], ['베이지', '#e3cfae', '#8a5a3c']]
  .forEach(([n, c, a], i) => add(`fl${i}`, 'shoes', `${n} 발레 플랫`, 150, { shoes: c, shoeStyle: 'flats', shoeAccent: a }));
pick(['검은', '갈색', '베이지']).forEach(([n, c], i) => add(`cb${i}`, 'shoes', `${n} 첼시 부츠`, 200, { shoes: c, shoeStyle: 'chelsea' }));
// 슬리퍼: 삼선 슬리퍼 (shoeAccent = 세 줄 색) · 쪼리 (shoeAccent = 끈 색) · 털 슬리퍼 (shoePattern = 토끼·곰 얼굴)
[['검은', '#2b2b33', '#f7f4ec'], ['하늘색', '#7ac8ff', '#f7f4ec'], ['남색', '#2f3f6b', '#f7f4ec'], ['하얀', '#f7f4ec', '#2b2b33'], ['분홍', '#f28aa0', '#f7f4ec'], ['초록', '#4f9a5a', '#f2d04b']]
  .forEach(([n, c, a], i) => add(`ss${i}`, 'shoes', `${n} 삼선 슬리퍼`, 90, { shoes: c, shoeStyle: 'slide', shoeAccent: a }));
[['노란', '#f2d04b', '#3d6fc4'], ['하늘색', '#7ac8ff', '#f7f4ec'], ['분홍', '#f28aa0', '#f7f4ec'], ['연두', '#9bd66f', '#e2574c'], ['주황', '#f29a4a', '#2b2b33']]
  .forEach(([n, c, a], i) => add(`ff${i}`, 'shoes', `${n} 쪼리`, 80, { shoes: c, shoeStyle: 'flipflop', shoeAccent: a }));
[['분홍', '#f4b4c4'], ['하얀', '#f4efe6'], ['회색', '#b7bcc4'], ['라벤더', '#cdbff0']].forEach(([n, c], i) => add(`fz${i}`, 'shoes', `${n} 털 슬리퍼`, 150, { shoes: c, shoeStyle: 'fluffy' }));
[['하얀', '#f4efe6'], ['분홍', '#f4b4c4'], ['회색', '#b7bcc4']].forEach(([n, c], i) => add(`fb${i}`, 'shoes', `${n} 토끼 털 슬리퍼`, 190, { shoes: c, shoeStyle: 'fluffy', shoePattern: 'bunny' }));
[['갈색', '#a87a56'], ['베이지', '#dcc4a0'], ['회색', '#9aa1a8']].forEach(([n, c], i) => add(`fr${i}`, 'shoes', `${n} 곰돌이 털 슬리퍼`, 190, { shoes: c, shoeStyle: 'fluffy', shoePattern: 'bear' }));
// 장화 더: 무늬 장화 (shoePattern 물방울·체크·줄무늬, shoeAccent = 무늬 색) · 짧은 장화 · 개구리 장화
const RAIN_PAT = { dot: '물방울', check: '체크', stripe: '줄무늬' };
[['노란', '하얀', 'dot'], ['빨간', '하얀', 'dot'], ['남색', '노란', 'dot'], ['분홍', '하얀', 'dot'], ['빨간', '검은', 'check'], ['초록', '노란', 'check'], ['하늘색', '하얀', 'check'],
  ['하얀', '남색', 'stripe'], ['노란', '검은', 'stripe'], ['민트', '하얀', 'stripe']]
  .forEach(([n, a, p], i) => add(`rpt${i}`, 'shoes', `${RAIN_PAT[p]} ${n} 장화`, 170, { shoes: C[n], shoeStyle: 'rain', shoeAccent: C[a], shoePattern: p }));
pick(['노란', '빨간', '하늘색', '검은', '라벤더', '민트']).forEach(([n, c], i) => add(`rs${i}`, 'shoes', `${n} 짧은 장화`, 120, { shoes: c, shoeStyle: 'rainshort' }));
[['노란', '하얀', 'dot'], ['분홍', '하얀', 'dot'], ['남색', '빨간', 'check']]
  .forEach(([n, a, p], i) => add(`rsp${i}`, 'shoes', `${RAIN_PAT[p]} ${n} 짧은 장화`, 150, { shoes: C[n], shoeStyle: 'rainshort', shoeAccent: C[a], shoePattern: p }));
add('frog0', 'shoes', '개구리 초록 장화', 200, { shoes: '#6cc25a', shoeStyle: 'rain', shoePattern: 'frog' });
add('frog1', 'shoes', '개구리 연두 짧은 장화', 180, { shoes: '#9bd66f', shoeStyle: 'rainshort', shoePattern: 'frog' });
// 모자
pick(['빨간', '노란', '초록', '남색', '분홍', '회색']).forEach(([n, c], i) => add(`bn${i}`, 'hat', `${n} 니트 비니`, 120, { hat: 'beanie', hatColor: c }));
pick(['검은', '하얀', '파란', '빨간', '베이지', '라벤더']).forEach(([n, c], i) => add(`cp${i}`, 'hat', `${n} 볼캡`, 130, { hat: 'cap', hatColor: c }));
pick(['검은', '하얀', '회색', '주황', '분홍']).forEach(([n, c], i) => add(`ct${i}`, 'hat', `${n} 고양이 탈`, 180, { hat: 'cat', hatColor: c }));
// 여름 모자: 밀짚 챙모자 · 보터 햇 (hatColor = 밀짚 색, hatBand = 리본 띠 색) · 버킷햇 (hatBand 가 있으면 체크무늬 선) · 베레모 · 플로피 펠트 햇
const STRAW = '#e9cf8c';
pick(['하얀', '분홍', '남색', '검은', '하늘색']).forEach(([n, c], i) => add(`sw${i}`, 'hat', `${n} 리본 밀짚 챙모자`, 200, { hat: 'straw', hatColor: STRAW, hatBand: c }));
[['검은 띠', STRAW, '#2b2b33'], ['남색 띠', STRAW, '#2f3f6b'], ['빨간 띠', STRAW, '#c8443c'], ['초록 띠', STRAW, '#3f7a4c'], ['하얀 띠', '#d8b878', '#f7f4ec'], ['갈색 띠', '#f3e2b4', '#7a4a30']]
  .forEach(([n, c, b], i) => add(`bo${i}`, 'hat', `${n} 보터 햇`, 180, { hat: 'boater', hatColor: c, hatBand: b }));
pick(['베이지', '검은', '하늘색', '연두', '라벤더']).forEach(([n, c], i) => add(`bk${i}`, 'hat', `${n} 버킷햇`, 140, { hat: 'bucket', hatColor: c }));
[['갈색 체크', '#c9a27a', '#5a3a2a'], ['초록 체크', '#7da36a', '#f2d04b'], ['파랑 체크', '#7a9cd0', '#f7f4ec']]
  .forEach(([n, c, b], i) => add(`bc${i}`, 'hat', `${n} 버킷햇`, 160, { hat: 'bucket', hatColor: c, hatBand: b }));
[['빨간', '#c8443c'], ['검은', '#2b2b33'], ['남색', '#2f3f6b'], ['베이지', '#d9c19b'], ['분홍', '#f2a0b4'], ['겨자색', '#c9a23a']].forEach(([n, c], i) => add(`br${i}`, 'hat', `${n} 베레모`, 150, { hat: 'beret', hatColor: c }));
[['검은', '#2b2b33', '#8a5a3c'], ['갈색', '#5a3f2e', '#2b2b33'], ['베이지', '#d9c19b', '#5a3f2e']].forEach(([n, c, b], i) => add(`fp${i}`, 'hat', `${n} 플로피 펠트 햇`, 250, { hat: 'floppy', hatColor: c, hatBand: b }));
// 스타킹 (치마·반바지 아래 맨다리를 그 색으로)
[['검정', '#2b2b33'], ['하양', '#f7f4ec'], ['살구색', '#e8c4a6'], ['분홍', '#f4b4c4'], ['회색', '#8d939a'], ['남색', '#2f3f6b']]
  .forEach(([n, c], i) => add(`tg${i}`, 'legs', `${n} 스타킹`, 90, { tights: c }));
// 허리에 묶는 체크 셔츠 (세 가지 색 체크)
[['노랑 체크', ['#e7b74a', '#b9502f', '#3a2a22']], ['빨강 체크', ['#e2574c', '#2b2b33', '#f7f4ec']], ['파랑 체크', ['#3d6fc4', '#f7f4ec', '#2f3f6b']], ['초록 체크', ['#4f9a5a', '#2b2b33', '#f2d04b']]]
  .forEach(([n, p], i) => add(`pl${i}`, 'waist', `${n} 허리 셔츠`, 160, { plaid: p }));
// 소품
add('gl0', 'glasses', '동그란 안경', 150, { glasses: true });
// 안경 더: glassesStyle (없으면 둥근 테) · glassesColor = 테 색 · lensColor = 선글라스 렌즈 색
const glass = (style, frame, lens) => ({ glasses: true, ...(style ? { glassesStyle: style } : {}), glassesColor: frame, ...(lens ? { lensColor: lens } : {}) });
[['검은', '#2b2b33'], ['갈색', '#6b4a32'], ['빨간', '#c8443c'], ['남색', '#2f3f6b'], ['투명 분홍', '#f2a8bc']].forEach(([n, c], i) => add(`gsq${i}`, 'glasses', `${n} 네모 뿔테 안경`, 160, glass('square', c)));
[['검은', '#2b2b33'], ['갈색', '#6b4a32']].forEach(([n, c], i) => add(`ghf${i}`, 'glasses', `${n} 반무테 안경`, 170, glass('half', c)));
[['금테', '#d4a83a'], ['은테', '#c4c9d0']].forEach(([n, c], i) => add(`gth${i}`, 'glasses', `얇은 ${n} 안경`, 180, glass('thin', c)));
[['검은', '#2b2b33'], ['노란', '#f2c43b'], ['하늘색', '#6fb8f0'], ['보라', '#8a6fd1']].forEach(([n, c], i) => add(`gbg${i}`, 'glasses', `${n} 동그란 큰 안경`, 160, glass('big', c)));
[['빨간', '#e2574c'], ['분홍', '#f28aa0']].forEach(([n, c], i) => add(`ght${i}`, 'glasses', `${n} 하트 안경`, 200, glass('heart', c)));
// 선글라스
add('sg0', 'glasses', '검은 둥근 선글라스', 180, glass(null, '#2b2b33', '#26262e'));
add('sg1', 'glasses', '금테 둥근 선글라스', 200, glass('thin', '#d4a83a', '#3a3026'));
add('sg2', 'glasses', '검은 각진 선글라스', 190, glass('square', '#1f1f26', '#22222a'));
add('sg3', 'glasses', '하얀 각진 선글라스', 190, glass('square', '#f4f1ea', '#2c3442'));
add('sg4', 'glasses', '하트 핑크 선글라스', 220, glass('heart', '#f28aa0', '#e0558a'));
add('sg5', 'glasses', '하트 빨간 선글라스', 220, glass('heart', '#c8443c', '#5a1a24'));
add('sg6', 'glasses', '검은 스포츠 고글', 250, glass('sport', '#2b2b33', '#2a3240'));
add('sg7', 'glasses', '보라 렌즈 스포츠 고글', 250, glass('sport', '#3d6fc4', '#7a4fd0'));
add('sg8', 'glasses', '분홍 렌즈 선글라스', 210, glass('big', '#f7f4ec', '#e0558a'));
add('sg9', 'glasses', '파란 렌즈 선글라스', 210, glass(null, '#c4c9d0', '#3a6fd0'));
add('sg10', 'glasses', '노란 렌즈 선글라스', 210, glass('thin', '#d4a83a', '#e8b830'));
// 머리 소품: hairAcc = 모양 · hairAccColor = 색 (머리핀은 한쪽 귀 위, 쌍은 두 개 · 머리띠는 머리 위를 넘어간다)
const acc = (style, c) => ({ hairAcc: style, hairAccColor: c });
pick(['분홍', '빨간', '노란', '하늘색', '보라']).forEach(([n, c], i) => add(`hph${i}`, 'hairAcc', `${n} 하트 머리핀`, 80, acc('heart', c)));
pick(['노란', '분홍', '하늘색', '하얀']).forEach(([n, c], i) => add(`hps${i}`, 'hairAcc', `${n} 별 머리핀`, 80, acc('star', c)));
pick(['검은', '하얀', '분홍', '민트']).forEach(([n, c], i) => add(`hpb${i}`, 'hairAcc', `${n} 일자 똑딱핀`, 60, acc('bar', c)));
pick(['분홍', '노란', '하늘색']).forEach(([n, c], i) => add(`hph2${i}`, 'hairAcc', `${n} 하트 머리핀 한 쌍`, 120, acc('heart2', c)));
pick(['노란', '라벤더']).forEach(([n, c], i) => add(`hps2${i}`, 'hairAcc', `${n} 별 머리핀 한 쌍`, 120, acc('star2', c)));
pick(['검은', '분홍', '하늘색']).forEach(([n, c], i) => add(`hpb2${i}`, 'hairAcc', `${n} 일자 똑딱핀 한 쌍`, 90, acc('bar2', c)));
pick(['분홍', '하얀', '노란', '빨간']).forEach(([n, c], i) => add(`hfl${i}`, 'hairAcc', `${n} 꽃 머리핀`, 110, acc('flower', c)));
pick(['빨간', '분홍', '검은', '하늘색', '하얀']).forEach(([n, c], i) => add(`hbw${i}`, 'hairAcc', `${n} 큰 리본 핀`, 130, acc('bow', c)));
pick(['검은', '갈색', '남색', '분홍', '하얀']).forEach(([n, c], i) => add(`hbd${i}`, 'hairAcc', `${n} 머리띠`, 90, acc('band', c)));
pick(['검은', '베이지', '분홍', '라벤더', '빨간']).forEach(([n, c], i) => add(`hpd${i}`, 'hairAcc', `${n} 도톰 머리띠`, 140, acc('padband', c)));
pick(['검은', '빨간', '분홍', '하늘색', '하얀']).forEach(([n, c], i) => add(`hrb${i}`, 'hairAcc', `${n} 리본 머리띠`, 160, acc('ribbonband', c)));
pick(['검은', '하얀', '분홍', '회색']).forEach(([n, c], i) => add(`hct${i}`, 'hairAcc', `${n} 고양이 귀 머리띠`, 180, acc('catband', c)));
pick(['하얀', '분홍', '검은']).forEach(([n, c], i) => add(`hbn${i}`, 'hairAcc', `${n} 토끼 귀 머리띠`, 200, acc('bunnyband', c)));
// 우산: umbrella = 모양 · umbrellaColor = 덮개 색 · umbrellaAccent = 배색 (줄무늬·물방울·프릴·레이스·별 꼭지·곰 귀 안쪽)
const umb = (style, c, a) => ({ umbrella: style, ...(c ? { umbrellaColor: c } : {}), ...(a ? { umbrellaAccent: a } : {}) });
const WHITE = '#fffaf2';
pick(['빨간', '노란', '하늘색', '파란', '남색', '초록', '분홍', '검은']).forEach(([n, c], i) => add(`umb${i}`, 'umbrella', `${n} 장우산`, 150, umb('basic', c)));
add('umc0', 'umbrella', '투명 비닐 우산', 120, umb('clear', '#eef6ff'));
add('umc1', 'umbrella', '분홍 투명 우산', 140, umb('clear', '#ffe3ec'));
[['빨강·하양', '빨간'], ['남색·하양', '남색'], ['민트·하양', '민트'], ['노랑·하양', '노란']].forEach(([n, c], i) => add(`ums${i}`, 'umbrella', `${n} 줄무늬 우산`, 200, umb('stripe', C[c], WHITE)));
add('umr0', 'umbrella', '무지개 우산', 300, umb('rainbow'));
pick(['노란', '분홍', '남색', '빨간']).forEach(([n, c], i) => add(`umd${i}`, 'umbrella', `${n} 물방울 우산`, 220, umb('dot', c, WHITE)));
pick(['분홍', '하늘색', '라벤더']).forEach(([n, c], i) => add(`umf${i}`, 'umbrella', `${n} 프릴 우산`, 260, umb('frill', c, WHITE)));
[['하얀', '#fffaf2'], ['베이지', '#efe0c4']].forEach(([n, c], i) => add(`uml${i}`, 'umbrella', `${n} 레이스 양산`, 320, umb('lace', c, '#fffdf8')));
pick(['라벤더', '분홍', '노란']).forEach(([n, c], i) => add(`umfl${i}`, 'umbrella', `${n} 꽃잎 우산`, 280, umb('flower', c, WHITE)));
[['남색', '남색'], ['보라', '보라']].forEach(([n, c], i) => add(`umst${i}`, 'umbrella', `${n} 별 우산`, 280, umb('star', C[c], '#f6d55c')));
add('umfr0', 'umbrella', '개구리 우산', 350, umb('frog', '#8fd16f'));
add('umct0', 'umbrella', '회색 고양이 우산', 350, umb('cat', '#9aa1a8'));
add('umct1', 'umbrella', '까만 고양이 우산', 350, umb('cat', '#3a3a44'));
add('umbr0', 'umbrella', '갈색 곰돌이 우산', 350, umb('bear', '#a0704c', '#e8c9a8'));
add('umbr1', 'umbrella', '하얀 곰돌이 우산', 350, umb('bear', '#f4efe6', '#f6c8d2'));
add('bp0', 'backpack', '책가방', 200, { backpack: true });
add('cr0', 'crown', '반짝 왕관', 800, { crown: true });
// 눈사람 굿즈 옷 (shared/snow.js): 가게에서 팔지 않고 눈사람을 만들면 받는다. 가슴에 눈사람 그림 (print)
const gift = (id, slot, name, look, more = {}) => list.push({ id, slot, name, price: 0, look, gift: true, ...more });
gift('snowtee', 'top', '눈사람 티', { outfit: 'tee', top: C['하늘색'], print: 'snowman' });
gift('snowhood', 'top', '눈사람 후드티', { outfit: 'hoodie', top: C['남색'], accent: C['하얀'], print: 'snowman' });
gift('snowst', 'top', '눈사람 오버핏 반팔', { outfit: 'street', top: C['빨간'], accent: C['하얀'], print: 'snowman' });
// 레이드 보상 (server/raid.js): 이번 주 보스를 쓰러뜨리면 반 전원이 받는다
// group: 옷장에서 한 줄로 묶고 색을 고른다 (가진 색만 열린다) · color: [색 이름, 고르는 단추 색]
const TREX = '손영민의 티라노 꼬리';
gift('trextail', 'tail', TREX, { tail: 'trex' }, { group: TREX, color: ['초록', '#6cbd3a'] }); // 레이드에 들어간 학생
gift('trextailgold', 'tail', '손영민의 노란 티라노 꼬리', { tail: 'trexGold' }, { group: TREX, color: ['노랑', '#f5c93e'] }); // 기여도 5위까지
gift('trextailblack', 'tail', '손영민의 검정 티라노 꼬리', { tail: 'trexBlack' }, { group: TREX, color: ['검정', '#33313b'] }); // 기여도 1등

export const CLOTHES = list;
export const CLOTH_BY_ID = Object.fromEntries(list.map((c) => [c.id, c]));

// 소품(안경·선글라스·머리 소품)은 마네킹·벽 진열에 걸지 않고 옷가게 안 소품샵(shared/house.js ACC_SHOP)에서 늘 판다
export const ACC_SLOTS = ['glasses', 'hairAcc', 'umbrella'];
export const isAcc = (c) => ACC_SLOTS.includes(c?.slot);
export const ACC_ITEMS = list.filter((c) => !c.gift && isAcc(c));

// 진열은 하루마다 바뀐다 (한국 시각 자정). 테스트 서버는 10분마다 (시험하기 쉽게)
export const STOCK_N = 10;
export const clothesDay = (now = Date.now(), test = false) => (test ? Math.floor(now / 600000) : Math.floor((now + 9 * 3600000) / 86400000));
// 그날 진열된 옷 id 10개: 윗옷 4 · 하의 2 · 신발 1 · 모자 1 · 나머지 아무거나 2 (날마다 같은 값이 나오게 날짜로 섞는다)
export function clothesStock(day) {
  let s = (day * 2654435761) >>> 0;
  const rand = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = [];
  const take = (slots, n) => {
    const pool = CLOTHES.filter((c) => !c.gift && slots.includes(c.slot) && !out.includes(c.id));
    for (let i = 0; i < n && pool.length; i++) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0].id);
  };
  take(['top'], 4); take(['bottom'], 2); take(['shoes'], 1); take(['hat'], 1);
  take(Object.keys(SLOTS).filter((k) => !ACC_SLOTS.includes(k)), STOCK_N - out.length);
  return out;
}
// 이 옷을 지금 살 수 있나: 소품은 소품샵 앞에서(atAcc) 늘 · 나머지는 그날 진열된 것만 (선물 옷은 못 산다)
export function clothBuyable(id, day, atAcc) {
  const c = CLOTH_BY_ID[id];
  if (!c || c.gift) return false;
  return isAcc(c) ? !!atAcc : clothesStock(day).includes(id);
}

// 옷을 입은 look (객체): 그 자리의 값을 지우고 옷의 값으로. item 이 없으면 벗기 (기본 모습)
export function wearLook(look, slot, item) {
  const out = { ...look };
  for (const k of SLOTS[slot]?.keys ?? []) delete out[k];
  if (item) Object.assign(out, item.look);
  else if (slot === 'waist') out.plaid = null; // 남자 기본 모습은 허리 셔츠를 매고 있어서, 벗으면 '없음'으로 적어 둔다
  return out;
}
// 지금 그 자리에 입은 옷 id (가진 옷 가운데 look 과 같은 것, 없으면 null)
export function wornId(look, slot, own) {
  return own.find((id) => { const c = CLOTH_BY_ID[id]; return c?.slot === slot && Object.entries(c.look).every(([k, v]) => JSON.stringify(look[k]) === JSON.stringify(v)); }) ?? null;
}
// 원래 옷: 옷을 처음 사서 입을 때 그 자리에 입고 있던(산 옷이 아닌) 모습을 옷장에 남겨 둔다 → 옷장에서 다시 입을 수 있다
// 저장·상태는 JSON 글자 { 자리: { look 값 } } (그 자리의 look 값만)
export const ORIG = 'orig'; // 옷장에서 원래 옷을 입을 때 보내는 옷 id
export function origList(text) {
  let o;
  try { o = JSON.parse(text || '{}'); } catch { return {}; }
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const [slot, v] of Object.entries(o)) {
    if (!SLOTS[slot] || !v || typeof v !== 'object') continue;
    const keep = Object.fromEntries(Object.entries(v).filter(([k]) => SLOTS[slot].keys.includes(k)));
    if (Object.keys(keep).length) out[slot] = keep; // 빈 값 = 아무것도 안 입은 것 ('원래 입던 꼬리' 같은 빈 줄이 생겼었다): 벗기와 같으니 남기지 않는다
  }
  return out;
}
// 그 자리의 look 값만 (없는 값은 빼고, 허리 셔츠 '없음'(null)은 그대로)
export const slotLook = (look, slot) => Object.fromEntries((SLOTS[slot]?.keys ?? []).filter((k) => k in look).map((k) => [k, look[k]]));
// 지금 그 자리에 원래 옷을 입고 있는지
export const wearingOrig = (look, slot, orig) => !!orig[slot] && JSON.stringify(slotLook(look, slot)) === JSON.stringify(slotLook(wearLook(look, slot, { look: orig[slot] }), slot));
// 가진 옷 목록 (저장·상태의 쉼표 글자 → 아는 id 만)
export const clothList = (text) => [...new Set(String(text ?? '').split(',').filter((id) => CLOTH_BY_ID[id]))];
