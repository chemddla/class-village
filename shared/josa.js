// 이름 뒤에 받침에 맞는 조사를 붙인다 (활이 · 도끼가 · Lv2가 · Lv3으로). HTML 태그와 뒤쪽 기호는 건너뛰고 마지막 글자·숫자를 본다
const DIGIT = [21, 8, 0, 16, 0, 0, 1, 8, 8, 0]; // 영 일 이 삼 사 오 육 칠 팔 구 의 받침 번호 (8 = ㄹ)
const batchim = (name) => {
  const c = String(name).replace(/<[^>]*>/g, '').match(/[가-힣A-Za-z0-9](?=[^가-힣A-Za-z0-9]*$)/)?.[0] ?? '';
  return /\d/.test(c) ? DIGIT[c] : /[가-힣]/.test(c) ? (c.charCodeAt(0) - 0xac00) % 28 : 0;
};
export const iga = (name) => `${name}${batchim(name) ? '이' : '가'}`;
export const eul = (name) => `${name}${batchim(name) ? '을' : '를'}`;
export const eun = (name) => `${name}${batchim(name) ? '은' : '는'}`;
export const wa = (name) => `${name}${batchim(name) ? '과' : '와'}`;
export const ro = (name) => `${name}${![0, 8].includes(batchim(name)) ? '으로' : '로'}`; // 받침이 없거나 ㄹ 이면 '로'
