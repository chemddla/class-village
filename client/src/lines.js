// 긴 글귀를 문장마다 줄을 바꿔 읽기 쉽게 한다 (알림 · 물건 설명 · 스킬 설명 · 퀘스트 카드)
// 이미 줄이 나뉜 곳(\n · <br>)은 그대로 두고, 짧은 문장끼리는 한 줄(max 글자)에 함께 둔다
const seen = (s) => s.replace(/<[^>]+>/g, '').length; // 화면에 보이는 글자 수 (태그 빼고)
export function sentenceLines(text, max = 24) {
  const out = [];
  for (const row of String(text ?? '').split(/\n|<br\s*\/?>/)) {
    let cur = '';
    // 문장 끝(. ! ?) 다음의 띄어쓰기에서 나눈다 (0.35배 같은 숫자는 띄어쓰기가 없어 안 나뉜다)
    for (const part of row.replace(/([.!?])\s+(?=\S)/g, '$1\u0000').split('\u0000')) {
      if (cur && seen(cur) + seen(part) + 1 > max) { out.push(cur); cur = part; } else cur = cur ? `${cur} ${part}` : part;
    }
    if (cur) out.push(cur);
  }
  return out;
}
export const brText = (text, max) => sentenceLines(text, max).join('\n'); // textContent 용 (white-space: pre-line 인 곳)
export const brHtml = (html, max) => sentenceLines(html, max).join('<br>'); // innerHTML 용
