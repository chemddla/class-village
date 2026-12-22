// 미술관 (서버): 미술관 안 이젤에서 그린 그림·올린 사진을 학생마다 한 장 벽에 건다 (규칙은 shared/gallery.js)
// 화면과 주고받는 것:
//   학생 → 서버  gallery: 미술관 그림 모두 달라고 하기 (미술관에 처음 들어갈 때만: 그림이 커서 들어오자마자 다 보내지 않는다)
//                artPut: 그림 데이터 주소 (미술관 안에서, 미술관 Lv1 부터) · artDel: 내 그림 내리기
//   서버 → 학생  gallery: { 학생 열쇠: { n, img, f, t } } (달라고 한 학생에게) · galleryPut: [열쇠, 그림] (그림을 받아 둔 학생에게) · galleryDel: 열쇠 (모두에게)
//                artMine: 내 열쇠 (내 그림이 어느 것인지) · artOk: '걸었어요'·'내렸어요' · buildNo: 못 한 까닭
// 선생님 화면은 server/index.js TEACHER_API gallery · galleryDel 로 보고 내린다 (같은 저장을 고친다)
import { fromCm } from '../shared/world.js';
import { roomAt, GALLERY_LOT } from '../shared/house.js';
import { buildLevel } from '../shared/ages.js';
import { artOk, cleanGallery, ART_GAP } from '../shared/gallery.js';
import * as classes from './classes.js';

export function setupGallery(room, v) {
  const code = room.classCode || '_guest';
  const g = classes.loadGallery(code);
  const clean = cleanGallery(g); // 저장이 손상됐으면 고친 것으로 (같은 물건을 고쳐 써야 선생님 화면과 이어진다)
  for (const k of Object.keys(g)) if (!clean[k]) delete g[k];
  const keyOf = (client) => room.who?.get(client.sessionId)?.id;

  room.onMessage('gallery', (client) => { client.userData = { ...client.userData, gallery: true }; client.send('gallery', g); const k = keyOf(client); if (k) client.send('artMine', k); });
  room.onMessage('artPut', (client, img) => {
    const p = room.state.players.get(client.sessionId), k = keyOf(client);
    const now = Date.now();
    if (!p || !k || !artOk(img)) return client.send('buildNo', '그림을 걸지 못했어요. 다시 해 봐요');
    if (now - (client.userData?.artAt ?? 0) < ART_GAP) return client.send('buildNo', '조금 뒤에 다시 걸어 봐요');
    if (roomAt(fromCm(p.x), fromCm(p.z)) !== GALLERY_LOT) return client.send('buildNo', '미술관 안에서 걸어요');
    if (buildLevel(v, 'gallery') < 1) return client.send('buildNo', '미술관을 먼저 지어요');
    client.userData = { ...client.userData, artAt: now };
    g[k] = { n: String(p.name || '이름 없음').slice(0, 20), img, f: g[k]?.f || now, t: now };
    classes.storeGallery(code, g);
    for (const c of room.clients) if (c.userData?.gallery) c.send('galleryPut', [k, g[k]]); // 한 장이 수십 KB: 미술관에 들어와 그림을 받아 둔 학생에게만 (나머지는 들어갈 때 모두 받는다)
    client.send('artOk', '걸었어요');
  });
  // 시험 서버 /gallery 0 (server/index.js): 걸린 그림을 모두 내린다
  room.galleryClear = () => {
    for (const k of Object.keys(g)) { delete g[k]; room.broadcast('galleryDel', k); }
    classes.storeGallery(code, g);
  };
  room.onMessage('artDel', (client) => {
    const k = keyOf(client);
    if (!k || !g[k]) return;
    delete g[k];
    classes.storeGallery(code, g);
    room.broadcast('galleryDel', k);
    client.send('artOk', '내렸어요');
  });
}
