// 미술관 (규칙): 학생마다 그림 한 장을 미술관 벽 액자에 건다. 새로 걸면 예전 그림과 바뀐다 (액자 자리는 처음 건 차례 그대로)
// 그림은 화면이 ART_W × ART_H 로 줄인 JPEG 데이터 주소 (직접 그리기 · 사진 올리기 둘 다). 선생님은 선생님 화면에서 내릴 수 있다
// 저장: 학급마다 DATA_DIR/saves/<학급>.gallery.json = { 학생 열쇠: { n: 이름, img, f: 처음 건 때, t: 마지막으로 건 때 } } (server/gallery.js)
// 마을 상태(village)와 따로 둔다: 마을이 바뀔 때마다 모두에게 보내는데, 그림은 커서 같이 보내면 무겁다

export const ART_W = 240, ART_H = 180; // 그림 크기 (가로 4 : 세로 3)
export const ART_MAX = 90000; // 데이터 주소 글자 수 한도 (240×180 JPEG 는 보통 15~40KB → base64 20~55K 자)
export const ART_GAP = 5000; // 너무 잦은 걸기는 막는다 (ms)
const ART_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

export const artOk = (img) => typeof img === 'string' && img.length <= ART_MAX && ART_RE.test(img);
export const cleanArt = (e) => (e && typeof e === 'object' && artOk(e.img)
  ? { n: String(e.n ?? '').slice(0, 20), img: e.img, f: Number(e.f) || 0, t: Number(e.t) || 0 } : null);
export function cleanGallery(saved) {
  const out = {};
  if (!saved || typeof saved !== 'object') return out;
  for (const [k, e] of Object.entries(saved)) { const c = typeof k === 'string' && k.length <= 40 ? cleanArt(e) : null; if (c) out[k] = c; }
  return out;
}
// 액자에 거는 차례: 처음 건 때가 이른 것부터 (그림을 바꿔도 자리가 그대로)
export const hangOrder = (g) => Object.entries(g ?? {}).sort((a, b) => a[1].f - b[1].f || (a[0] < b[0] ? -1 : 1));
