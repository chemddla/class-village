// 미술관 (서버): 미술관 안 이젤에서 그린 그림·올린 사진을 학생마다 한 장 벽에 건다 (규칙은 shared/gallery.js)
// 화면과 주고받는 것:
//   학생 → 서버  gallery: 미술관 그림 모두 달라고 하기 (미술관에 처음 들어갈 때만: 그림이 커서 들어오자마자 다 보내지 않는다)
//                artPut: 그림 데이터 주소 (미술관 안에서, 미술관 Lv1 부터) · artDel: 내 그림 내리기
//                artLike: 그림 열쇠 (누르면 좋아요, 다시 누르면 취소) · artSay: [그림 열쇠, 글] · artSayDel: [그림 열쇠, 쓴 학생 열쇠, 쓴 때] (내 댓글 · 내 그림에 달린 댓글)
//   서버 → 학생  gallery: { 학생 열쇠: { n, img, f, t, like, say } } (달라고 한 학생에게) · galleryPut: [열쇠, 그림] (그림을 받아 둔 학생에게) · galleryDel: 열쇠 (모두에게)
//                galleryTalk: [그림 열쇠, like, say] (그림을 받아 둔 학생에게) · galleryWeek: 이번 주 그림 또는 null (gallery 앞에 한 번 · 주가 바뀔 때: 받으면 좋아요를 모두 비운다)
//                artMine: 내 열쇠 (내 그림이 어느 것인지) · artOk: '걸었어요'·'내렸어요' · buildNo: 못 한 까닭
// 선생님 화면은 server/index.js TEACHER_API gallery · galleryDel 로 보고 내린다 (같은 저장을 고친다)
import { fromCm } from '../shared/world.js';
import { roomAt, GALLERY_LOT } from '../shared/house.js';
import { buildLevel } from '../shared/ages.js';
import { artOk, cleanGallery, bestArt, ART_GAP, TALK_MAX, TALK_GAP, TALK_EACH, TALK_ALL } from '../shared/gallery.js';
import { raidWeek } from '../shared/raid.js';
import * as classes from './classes.js';

export function setupGallery(room, v) {
  const code = room.classCode || '_guest';
  const g = classes.loadGallery(code);
  const clean = cleanGallery(g); // 저장이 손상됐으면 고친 것으로 (같은 물건을 고쳐 써야 선생님 화면과 이어진다)
  for (const k of Object.keys(g)) if (clean[k]) g[k] = clean[k]; else delete g[k];
  const w = classes.loadArtWeek(code);
  if (!artOk(w.best?.img)) w.best = null;
  const keyOf = (client) => { const id = room.who?.get(client.sessionId)?.id; return id == null ? undefined : String(id); }; // 학급 학생 번호는 숫자라 저장 열쇠(글자)와 맞춘다
  const tell = (t, m) => { for (const c of room.clients) if (c.userData?.gallery) c.send(t, m); }; // 미술관에 들어와 그림을 받아 둔 학생에게만
  const inGallery = (client) => { const p = room.state.players.get(client.sessionId); return !!p && roomAt(fromCm(p.x), fromCm(p.z)) === GALLERY_LOT; };
  // 주가 바뀌었으면 지난주 1등을 이번 주 그림으로 뽑고 좋아요를 비운다 (서버가 꺼져 있던 동안 바뀌었어도 켜진 뒤 뽑는다)
  let told = raidWeek(); // 이 방이 알고 있는 주
  const turn = () => {
    const week = raidWeek();
    if (w.week !== week) {
      const top = w.week && bestArt(g);
      w.best = top ? { k: top[0], n: top[1].n, img: top[1].img, like: top[1].like.length } : null;
      w.week = week;
      for (const e of Object.values(g)) e.like = [];
      classes.storeGallery(code, g);
      classes.storeArtWeek(code);
      if (w.best) room.news?.('art', { w: w.best.n });
    }
    if (told !== week) { told = week; tell('galleryWeek', w.best); } // 체험 마을은 방이 여럿이라 방마다 알린다
  };
  turn();
  room.clock?.setInterval(turn, 60000);

  room.onMessage('gallery', (client) => { turn(); client.userData = { ...client.userData, gallery: true }; client.send('galleryWeek', w.best); client.send('gallery', g); const k = keyOf(client); if (k) client.send('artMine', k); });
  room.onMessage('artPut', (client, img) => {
    const p = room.state.players.get(client.sessionId), k = keyOf(client);
    const now = Date.now();
    if (!p || !k || !artOk(img)) return client.send('buildNo', '그림을 걸지 못했어요. 다시 해 봐요');
    if (now - (client.userData?.artAt ?? 0) < ART_GAP) return client.send('buildNo', '조금 뒤에 다시 걸어 봐요');
    if (!inGallery(client)) return client.send('buildNo', '미술관 안에서 걸어요');
    if (buildLevel(v, 'gallery') < 1) return client.send('buildNo', '미술관을 먼저 지어요');
    client.userData = { ...client.userData, artAt: now };
    turn();
    g[k] = { n: String(p.name || '이름 없음').slice(0, 20), img, f: g[k]?.f || now, t: now, like: [], say: [] }; // 새 그림이니 좋아요·댓글도 새로
    classes.storeGallery(code, g);
    tell('galleryPut', [k, g[k]]); // 한 장이 수십 KB (나머지는 들어갈 때 모두 받는다)
    client.send('artOk', '걸었어요');
  });
  // 좋아요·댓글을 받을 그림 (미술관 안에서만 · 걸린 그림만)
  const artAt = (client, key) => (keyOf(client) && inGallery(client) && typeof key === 'string' && Object.hasOwn(g, key) ? g[key] : null);
  const talked = (key) => { classes.storeGallery(code, g); tell('galleryTalk', [key, g[key].like, g[key].say]); };
  room.onMessage('artLike', (client, key) => {
    turn();
    const e = artAt(client, key), k = keyOf(client), now = Date.now();
    if (!e || k === key || now - (client.userData?.likeAt ?? 0) < 300) return; // 내 그림에는 못 누른다
    client.userData = { ...client.userData, likeAt: now };
    e.like = e.like.includes(k) ? e.like.filter((o) => o !== k) : [...e.like, k];
    talked(key);
  });
  room.onMessage('artSay', (client, m) => {
    const key = m?.[0], e = artAt(client, key), k = keyOf(client), now = Date.now();
    if (!e || typeof m[1] !== 'string') return;
    const s = m[1].replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, TALK_MAX), n = room.state.players.get(client.sessionId).name;
    if (!s) return;
    if ((room.muteUntil?.get(n) ?? 0) > now) return client.send('buildNo', '채팅이 잠시 막혀 있어요. 조금 뒤에 써 봐요');
    if (now - (client.userData?.talkAt ?? 0) < TALK_GAP) return client.send('buildNo', '조금 뒤에 다시 써 봐요');
    if (e.say.filter((c) => c.k === k).length >= TALK_EACH) return client.send('buildNo', `그림 하나에 댓글은 ${TALK_EACH}개까지 쓸 수 있어요`);
    if (e.say.length >= TALK_ALL) return client.send('buildNo', '댓글이 가득 찼어요');
    client.userData = { ...client.userData, talkAt: now };
    e.say.push({ k, n: String(n || '이름 없음').slice(0, 20), s, t: now });
    console.log(`[미술관 댓글] ${n} → ${e.n}: ${s}`);
    talked(key);
  });
  room.onMessage('artSayDel', (client, m) => {
    const key = m?.[0], e = artAt(client, key), k = keyOf(client);
    if (!e || (m[1] !== k && key !== k)) return;
    e.say = e.say.filter((c) => c.k !== m[1] || c.t !== m[2]);
    talked(key);
  });
  // 시험 서버 /gallery 0 (server/index.js): 걸린 그림을 모두 내린다
  room.galleryClear = () => {
    for (const k of Object.keys(g)) { classes.dropArt(code, k); room.broadcast('galleryDel', k); }
  };
  room.onMessage('artDel', (client) => {
    const k = keyOf(client);
    if (!k || !g[k]) return;
    classes.dropArt(code, k);
    room.broadcast('galleryDel', k);
    client.send('artOk', '내렸어요');
  });
}
