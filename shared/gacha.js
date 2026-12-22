// 가차샵 (남쪽 가게 거리 가구 공방 남쪽 · 카페 건너편): 안의 인형뽑기 기계에서 한 판 GACHA_PRICE 원으로 집게를 움직여 인형을 뽑는다
// 뽑은 인형은 집에 놓는 가구 (shared/house.js FURNITURE 의 plush*, gift) · 도감 '인형' 탭 (Player.dex) · 상점에 판다 (sell)
// 규칙은 여기 · 서버 server/gacha.js · 화면 client/src/gacha.js (집게 게임) · client/src/gacha-room.js (가게 안) · client/src/plush.js (인형 모양)

// 인형: lv 가차샵 레벨부터 기계에 들어간다 · rarity 흔함/보통/희귀/전설 (기계에 드는 비율 · 잡히는 정도) · sell 상점에 팔 때 (원)
export const DOLLS = [
  { id: 'plushBunny', name: '토끼 인형', lv: 1, rarity: 'common', color: 0xfbe9ee },
  { id: 'plushChick', name: '병아리 인형', lv: 1, rarity: 'common', color: 0xffe066 },
  { id: 'plushFrog', name: '개구리 인형', lv: 1, rarity: 'common', color: 0x8fd16a },
  { id: 'plushPanda', name: '판다 인형', lv: 1, rarity: 'uncommon', color: 0xf4f4f0 },
  { id: 'plushCat', name: '고양이 인형', lv: 2, rarity: 'common', color: 0xf7b267 },
  { id: 'plushPenguin', name: '펭귄 인형', lv: 2, rarity: 'uncommon', color: 0x3d5a80 },
  { id: 'plushPig', name: '아기 돼지 인형', lv: 3, rarity: 'common', color: 0xf8b4c4 },
  { id: 'plushDino', name: '공룡 인형', lv: 3, rarity: 'rare', color: 0x7fd8b4 },
  { id: 'plushWhale', name: '고래 인형', lv: 4, rarity: 'rare', color: 0x7ab8f0 },
  { id: 'plushUnicorn', name: '유니콘 인형', lv: 5, rarity: 'legend', color: 0xfff6fb },
];
export const DOLL_BY_ID = Object.fromEntries(DOLLS.map((d) => [d.id, d]));
// 희귀도: weight 기계에 들어가는 비율 · grip 잡히는 정도 (곱함) · sell 상점에서 받는 돈 (원)
export const DOLL_RARITY = {
  common: { name: '흔함', weight: 10, grip: 1, sell: 6 },
  uncommon: { name: '보통', weight: 5, grip: 0.8, sell: 10 },
  rare: { name: '희귀', weight: 2, grip: 0.6, sell: 20 },
  legend: { name: '전설', weight: 0.8, grip: 0.42, sell: 50 },
};
export const dollSell = (id) => DOLL_RARITY[DOLL_BY_ID[id]?.rarity]?.sell ?? 0;
export const dollsAt = (lv) => DOLLS.filter((d) => d.lv <= lv);

export const GACHA_PRICE = 10; // 한 판 (원)
export const CLAW_TIME = 20; // 집게를 옮기는 시간 (초): 다 지나면 그 자리에서 저절로 내린다
// 기계 안 (유리 상자 바닥, m): x -0.5 ~ 0.5 (왼쪽 → 오른쪽) · z -0.4 ~ 0.4 (안 → 앞, 앞이 뽑는 사람 쪽)
export const CLAW_BOX = { w: 1, d: 0.8 };
// 집게가 움직이는 범위 (가장자리 안쪽)
export const CLAW_MOVE = { x: 0.42, z: 0.32 };
// 경품 구멍 (앞 왼쪽 구석 · 낮은 투명 벽으로 둘러쌈): 인형이 여기 떨어지면 뽑힌 것
export const CHUTE = { x0: -0.5, x1: -0.24, z0: 0.14, z1: 0.4 };
export const CHUTE_AT = [(CHUTE.x0 + CHUTE.x1) / 2, (CHUTE.z0 + CHUTE.z1) / 2];
export const inChute = (x, z) => x > CHUTE.x0 && x < CHUTE.x1 && z > CHUTE.z0 && z < CHUTE.z1;
export const DOLL_R = 0.08; // 인형 하나의 반지름 (기계 안 크기)
export const CLAW_DOLLS = 8; // 기계 안 인형 수
const GRAB = 0.1; // 집게 가운데에서 인형 가운데까지 이만큼(m) 안이어야 집게에 걸린다
const SURE = 0.02; // 이만큼 안이면 가장 잘 잡힌다
const BEST = 0.5; // 가장 잘 잡힐 때 흔한 인형이 끝까지 올라오는 정도

const r3 = (v) => Math.round(v * 1000) / 1000;
const pickDoll = (lv, rand) => {
  const pool = dollsAt(Math.max(1, lv));
  let r = rand() * pool.reduce((a, d) => a + DOLL_RARITY[d.rarity].weight, 0);
  for (const d of pool) if ((r -= DOLL_RARITY[d.rarity].weight) < 0) return d.id;
  return pool[pool.length - 1].id;
};
// 빈 자리 하나 (구멍 밖 · 다른 인형과 겹치지 않게). 자리가 없으면 겹쳐도 아무 데나
function freeSpot(lay, rand) {
  for (let k = 0; k < 60; k++) {
    const x = -CLAW_BOX.w / 2 + DOLL_R + rand() * (CLAW_BOX.w - DOLL_R * 2), z = -CLAW_BOX.d / 2 + DOLL_R + rand() * (CLAW_BOX.d - DOLL_R * 2);
    if (x < CHUTE.x1 + DOLL_R && z > CHUTE.z0 - DOLL_R) continue;
    if (lay.every(([, ax, az]) => Math.hypot(ax - x, az - z) > DOLL_R * 2.05 - (k > 40 ? 0.04 : 0))) return [r3(x), r3(z)];
  }
  return [r3(0.1 + rand() * 0.3), r3(-0.3 + rand() * 0.4)];
}
// 기계 하나의 인형 배치: [[인형 id, x, z, 도는 각도], ...]
export function clawLayout(lv, rand = Math.random) {
  const lay = [];
  while (lay.length < CLAW_DOLLS) lay.push([pickDoll(lv, rand), ...freeSpot(lay, rand), r3((rand() - 0.5) * 1.6)]);
  return lay;
}
// 이 자리에 집게를 내렸을 때 걸리는 인형 번호와 거리 (없으면 -1)
export function clawTarget(lay, x, z) {
  let best = -1, bd = GRAB;
  lay.forEach(([, ax, az], i) => { const d = Math.hypot(ax - x, az - z); if (d < bd) { bd = d; best = i; } });
  return [best, bd];
}
// 끝까지 들고 올 확률 (0~1): 가운데에 가까울수록 · 흔한 인형일수록
export function clawChance(id, d) {
  if (d >= GRAB) return 0;
  const k = d <= SURE ? 1 : 1 - (d - SURE) / (GRAB - SURE);
  return BEST * k * (DOLL_RARITY[DOLL_BY_ID[id]?.rarity]?.grip ?? 1);
}
// 집게를 (x, z) 에 내린 결과 (서버가 정한다). lay 를 바꿔 놓는다 (뽑힌 인형은 빼고 새 인형을 채움 · 놓친 인형은 떨어진 자리로)
// 돌려줌: { r: 'miss' 빈 집게 | 'lift' 들자마자 놓침 | 'carry' 옮기다 놓침 | 'win' 뽑음, i: 걸린 인형 번호, id, at: [놓친 인형이 떨어진 x, z], k: 옮기다 놓친 때 (0~1) }
export function clawDrop(lay, x, z, lv, rand = Math.random) {
  x = Math.max(-CLAW_MOVE.x, Math.min(CLAW_MOVE.x, x));
  z = Math.max(-CLAW_MOVE.z, Math.min(CLAW_MOVE.z, z));
  const [i, d] = clawTarget(lay, x, z);
  if (i < 0) return { r: 'miss', i: -1 };
  const id = lay[i][0], p = clawChance(id, d), roll = rand();
  const win = () => { lay.splice(i, 1); lay.push([pickDoll(lv, rand), ...freeSpot(lay, rand), r3((rand() - 0.5) * 1.6)]); return { r: 'win', i, id }; };
  if (roll < p) return win();
  // 놓침: 반은 들자마자 그 자리 가까이 · 반은 구멍으로 옮기다가 가는 길 위에 (운 좋으면 구멍에 쏙)
  if (rand() < 0.5) {
    const a = rand() * Math.PI * 2, at = [r3(lay[i][1] + Math.cos(a) * 0.04), r3(lay[i][2] + Math.sin(a) * 0.04)];
    if (inChute(...at)) at[0] = r3(CHUTE.x1 + DOLL_R);
    lay[i] = [id, ...at, r3(lay[i][3] + (rand() - 0.5))];
    return { r: 'lift', i, id, at };
  }
  const k = r3(0.25 + rand() * 0.6);
  const at = [r3(x + (CHUTE_AT[0] - x) * k), r3(z + (CHUTE_AT[1] - z) * k)];
  if (inChute(...at)) return { ...win(), r: 'win', k, lucky: true };
  at[0] = Math.max(-CLAW_BOX.w / 2 + DOLL_R, Math.min(CLAW_BOX.w / 2 - DOLL_R, at[0]));
  at[1] = Math.max(-CLAW_BOX.d / 2 + DOLL_R, Math.min(CLAW_BOX.d / 2 - DOLL_R, at[1]));
  if (inChute(at[0], at[1] - DOLL_R) || inChute(at[0] - DOLL_R, at[1])) at[0] = r3(CHUTE.x1 + DOLL_R); // 구멍 벽에 걸치면 밖으로
  lay[i] = [id, ...at, r3(lay[i][3] + (rand() - 0.5))];
  return { r: 'carry', i, id, at, k };
}
