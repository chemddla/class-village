// 학급 계정과 학생 저장 (클래스 아레나처럼: 선생님이 학급을 만들고, 학생은 학급 코드 + 개인 코드로 들어온다)
// - 학급 정보: DATA_DIR/classes.json  { 학급 코드: { code, name, salt, hash, created, nextId, students: { 학생 id: { no, name, key } } } }
// - 학생 저장: DATA_DIR/saves/<학급 코드>.json  { 학생 id: { bag, dex, xp, job, look, color, at } }
// 저장 폴더는 server/ 바깥(저장소 맨 위 data/)에 둔다: server/ 안에 쓰면 고칠 때마다 서버를 다시 켜는 감시가 저장할 때마다 서버를 다시 켜고,
// 배포(tools/deploy.sh)가 server/ 폴더를 통째로 바꿔서 지워진다
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { cleanBoard, forgetName } from '../shared/board.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
const CLASSES_FILE = path.join(DATA_DIR, 'classes.json');
const SAVES_DIR = path.join(DATA_DIR, 'saves');

export const CODE_RE = /^[A-Z0-9_-]{3,16}$/; // 학급 코드: 영문 대문자·숫자·-·_ 3~16자 (클래스 아레나와 같음)
export const cleanCode = (v) => String(v ?? '').trim().toUpperCase();
const cleanText = (v, max) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);
export const MAX_STUDENTS = 40;
const KEY_LEN = 4; // 학생 개인 코드: 숫자 4자리 (어린 학생도 치기 쉽게, 대신 틀린 횟수를 막는다)

// ── 파일 읽고 쓰기 (쓰다가 꺼져도 깨지지 않게 임시 파일에 쓴 뒤 바꿔 끼운다) ──
function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (err) {
    if (err.code === 'ENOENT') return fallback;
    throw err; // 깨진 파일을 빈 것으로 읽으면 다음 저장이 학급 전체를 지운다: 차라리 멈춘다
  }
}
function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, file);
}

let classes = readJson(CLASSES_FILE, {});
const saves = new Map(); // 학급 코드 → { 학생 id: 저장 }
const dirty = new Set(); // 저장해야 할 학급 코드 ('' 는 classes.json)
let flushTimer = null;
function markDirty(key) {
  dirty.add(key);
  if (!flushTimer) flushTimer = setTimeout(flush, 3000); // 자주 쓰지 않게 3초 모았다가 한꺼번에
}
export function flush() {
  clearTimeout(flushTimer);
  flushTimer = null;
  for (const key of dirty) {
    try {
      if (key === '') writeJson(CLASSES_FILE, classes);
      else if (key.startsWith('v:')) writeJson(path.join(SAVES_DIR, `${key.slice(2)}.village.json`), villages.get(key.slice(2)) ?? {});
      else if (key.startsWith('d:')) writeJson(path.join(SAVES_DIR, `${key.slice(2)}.dungeon.json`), dungeons.get(key.slice(2)) ?? []);
      else if (key.startsWith('a:')) writeJson(path.join(SAVES_DIR, `${key.slice(2)}.raid.json`), raids.get(key.slice(2)) ?? null);
      else if (key.startsWith('g:')) writeJson(path.join(SAVES_DIR, `${key.slice(2)}.garden.json`), gardens.get(key.slice(2)) ?? []);
      else if (key.startsWith('p:')) writeJson(path.join(SAVES_DIR, `${key.slice(2)}.gallery.json`), galleries.get(key.slice(2)) ?? {});
      else if (key.startsWith('w:')) writeJson(path.join(SAVES_DIR, `${key.slice(2)}.artweek.json`), artWeeks.get(key.slice(2)) ?? {});
      else if (key.startsWith('b:')) writeJson(path.join(SAVES_DIR, `${key.slice(2)}.board.json`), boards.get(key.slice(2)) ?? {});
      else writeJson(path.join(SAVES_DIR, `${key}.json`), saves.get(key) ?? {});
    } catch (err) {
      console.error(`[저장 실패] ${key || '학급 목록'}:`, err.message);
      continue;
    }
    dirty.delete(key);
  }
}

// ── 비밀번호 (선생님) ──
const hashPw = (pw, salt) => crypto.scryptSync(String(pw), salt, 32).toString('hex');
function samePw(pw, c) {
  const a = Buffer.from(hashPw(pw, c.salt), 'hex');
  const b = Buffer.from(c.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const newKey = () => String(crypto.randomInt(0, 10 ** KEY_LEN)).padStart(KEY_LEN, '0');

// ── 학급 ──
// 학급 주인: Google 로그인 선생님이면 owner { uid, email } (선생님 한 명이 여러 학급), 비밀번호 학급(테스트 서버 전용)이면 salt·hash
export const classExists = (code) => Object.hasOwn(classes, cleanCode(code));
export function createClass({ code, name, pw, owner }) {
  code = cleanCode(code);
  name = cleanText(name, 30);
  if (!CODE_RE.test(code)) return { error: '학급 코드는 영문 대문자·숫자·-·_ 로 3~16자예요' };
  if (!name) return { error: '학급 이름을 적어 주세요' };
  if (!owner && String(pw ?? '').length < 4) return { error: '선생님 비밀번호는 4자 넘게 정해 주세요' };
  if (classExists(code)) return { error: '이미 있는 학급 코드예요. 다른 코드를 정해 주세요' };
  const c = { code, name, created: Date.now(), nextId: 1, students: {} };
  if (owner) c.owner = { uid: owner.uid, email: owner.email };
  else {
    c.salt = crypto.randomBytes(16).toString('hex');
    c.hash = hashPw(pw, c.salt);
  }
  classes[code] = c;
  markDirty('');
  console.log(`[학급] 새 학급: ${code} (${name})${owner ? ` · ${owner.email}` : ''}`);
  return { code };
}
// 그 선생님(Google uid)의 학급 목록
export function classesOf(uid) {
  return Object.values(classes).filter((c) => c.owner?.uid === uid)
    .map((c) => ({ code: c.code, name: c.name, students: Object.keys(c.students).length })).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}

// 틀린 횟수 막기: '학급:학생' (학생 개인 코드) · 'T:학급' (선생님 비밀번호) → [틀린 때]
const FAIL_MAX = 8;
const FAIL_WINDOW = 5 * 60e3;
const fails = new Map();

// 선생님 로그인 표: '종류:누구.끝나는 때.서명' (서버만 아는 비밀 열쇠로 서명해서, 서버가 다시 켜져도 로그인이 이어진다)
//   g:Google uid → 그 선생님의 모든 학급 · c:학급 코드 → 비밀번호로 들어온 그 학급 하나
const TEACHER_HOURS = 12;
const SECRET_FILE = path.join(DATA_DIR, 'secret.key');
let secret = '';
try { secret = fs.readFileSync(SECRET_FILE, 'utf8').trim(); } catch { /* 처음 */ }
if (secret.length < 32) {
  secret = crypto.randomBytes(32).toString('hex');
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(SECRET_FILE, secret);
}
const sign = (text) => crypto.createHmac('sha256', secret).update(text).digest('hex').slice(0, 32);
function makeToken(who) {
  const body = `${who}.${Date.now() + TEACHER_HOURS * 3600e3}`;
  return `${body}.${sign(body)}`;
}
export const googleToken = (uid, email) => makeToken(`g:${uid}:${Buffer.from(email).toString('base64url')}`);
export function teacherLogin(code, pw) {
  code = cleanCode(code);
  const c = classes[code];
  const k = `T:${code}`;
  const now = Date.now();
  const list = (fails.get(k) ?? []).filter((t) => now - t < FAIL_WINDOW);
  if (list.length >= FAIL_MAX) return { error: '비밀번호를 너무 많이 틀렸어요. 5분 뒤에 다시 해 보세요' };
  if (!c?.hash) return { error: '학급 코드나 비밀번호가 맞지 않아요' }; // 없는 학급은 세지 않는다: 아무 코드나 보내 fails 가 끝없이 커지지 않게
  if (!samePw(pw, c)) {
    list.push(now);
    fails.set(k, list);
    return { error: '학급 코드나 비밀번호가 맞지 않아요' };
  }
  fails.delete(k);
  return { token: makeToken(`c:${code}`) };
}
// 로그인 표를 풀어 { kind: 'g' | 'c', id } (틀리거나 지났으면 null)
export function teacherOf(token) {
  const parts = String(token ?? '').split('.');
  if (parts.length !== 3) return null;
  const [who, until, mac] = parts;
  if (Number(until) < Date.now()) return null;
  const want = Buffer.from(sign(`${who}.${until}`));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
  let m = who.match(/^g:([^:]+):([A-Za-z0-9_-]*)$/);
  if (m) return { kind: 'g', id: m[1], email: Buffer.from(m[2], 'base64url').toString('utf8') };
  m = who.match(/^c:(.+)$/);
  return m ? { kind: 'c', id: m[1] } : null;
}
// 그 로그인으로 다룰 수 있는 학급 (Google 선생님은 자기 학급 중 code, 비밀번호는 그 학급)
export function teacherClass(t, code) {
  if (!t) return null;
  if (t.kind === 'c') return classes[t.id] ?? null;
  const c = classes[cleanCode(code)];
  return c?.owner?.uid === t.id ? c : null;
}

// 학생 목록: 선생님은 개인 코드까지, 학생 입장 화면에는 번호·이름만
const byNo = (a, b) => a.no - b.no || a.id - b.id;
export function roster(c, withKey = false) {
  return Object.entries(c.students).map(([id, s]) => ({ id: Number(id), no: s.no, name: s.name, ...(withKey ? { key: s.key } : {}) })).sort(byNo);
}
export function publicRoster(code) {
  const c = classes[cleanCode(code)];
  return c ? { name: c.name, students: roster(c) } : null;
}
export function teacherView(c) {
  return { code: c.code, name: c.name, students: roster(c, true) };
}

// 학생 더하기: [{ no, name }] (번호가 없으면 마지막 번호 다음부터)
export function addStudents(c, list) {
  if (!Array.isArray(list)) return { error: '학생 목록이 이상해요' };
  let last = Math.max(0, ...Object.values(c.students).map((s) => s.no));
  let added = 0;
  for (const item of list) {
    if (Object.keys(c.students).length >= MAX_STUDENTS) return { error: `한 학급은 ${MAX_STUDENTS}명까지예요`, added };
    const name = cleanText(item?.name, 10);
    if (!name) continue;
    let no = Math.floor(Number(item?.no));
    if (!(no >= 1 && no <= 99)) no = last + 1;
    last = Math.max(last, no);
    c.students[c.nextId++] = { no, name, key: newKey() };
    added++;
  }
  markDirty('');
  return { added };
}
export function editStudent(c, id, { no, name }) {
  const s = c.students[id];
  if (!s) return { error: '없는 학생이에요' };
  const n = Math.floor(Number(no));
  if (n >= 1 && n <= 99) s.no = n;
  const nm = cleanText(name, 10);
  if (nm) s.name = nm;
  markDirty('');
  return {};
}
export function resetKey(c, id) {
  const s = c.students[id];
  if (!s) return { error: '없는 학생이에요' };
  s.key = newKey();
  markDirty('');
  return { key: s.key };
}
export function removeStudent(c, id) {
  if (!c.students[id]) return { error: '없는 학생이에요' };
  forgetName(loadBoard(c.code), c.students[id].name); // 마을 게시판 소식에서도
  storeBoard(c.code);
  delete c.students[id];
  const all = savesOf(c.code);
  delete all[id];
  const g = loadGallery(c.code); // 미술관에 건 그림도 내린다
  dropArt(c.code, String(id));
  for (const e of Object.values(g)) { // 남의 그림에 누른 좋아요·쓴 댓글도
    if (e.like) e.like = e.like.filter((k) => k !== String(id));
    if (e.say) e.say = e.say.filter((t) => t.k !== String(id));
  }
  markDirty(`p:${c.code}`);
  markDirty('');
  markDirty(c.code);
  return {};
}

// 학생 입장 확인: 맞으면 { id, no, name }. 틀린 횟수가 많으면 잠시 막는다 (숫자 4자리를 하나씩 다 쳐 보지 못하게)
export function checkStudent(code, id, key) {
  code = cleanCode(code);
  id = Math.floor(Number(id));
  const c = classes[code];
  const s = c?.students[id];
  if (!s) return { error: '학급 코드나 이름이 맞지 않아요. 다시 골라 봐요' };
  const k = `${code}:${id}`;
  const now = Date.now();
  const list = (fails.get(k) ?? []).filter((t) => now - t < FAIL_WINDOW);
  if (list.length >= FAIL_MAX) return { error: '개인 코드를 여러 번 틀렸어요. 5분 쉬었다가 다시 해 봐요' };
  if (String(key ?? '').trim() !== s.key) {
    list.push(now);
    fails.set(k, list);
    return { error: '개인 코드가 맞지 않아요. 선생님께 다시 물어봐요' };
  }
  fails.delete(k);
  return { code, id, no: s.no, name: s.name, className: c.name };
}

// ── 학생 저장 ──
function savesOf(code) {
  if (!saves.has(code)) saves.set(code, readJson(path.join(SAVES_DIR, `${code}.json`), {}));
  return saves.get(code);
}
export const loadSave = (code, id) => savesOf(code)[id] ?? null;
export const allSaves = (code) => Object.entries(savesOf(code)); // [[학생 id, 저장], ...] (우리 집: 접속하지 않은 친구 집도 보이게)
// 마을 공동 건설 저장: 학급마다 하나 (체험 마을은 '_guest'). 없으면 null
const villages = new Map(); // 학급 코드 → 마을 저장
export function loadVillage(code) {
  if (!villages.has(code)) villages.set(code, readJson(path.join(SAVES_DIR, `${code}.village.json`), null));
  return villages.get(code);
}
export function storeVillage(code, data) {
  villages.set(code, data);
  markDirty(`v:${code}`);
}
// 심은 꽃·과일나무 저장: 학급마다 하나 (체험 마을은 '_guest'). 없으면 []
const gardens = new Map();
export function loadGarden(code) {
  if (!gardens.has(code)) gardens.set(code, readJson(path.join(SAVES_DIR, `${code}.garden.json`), []));
  return gardens.get(code);
}
export function storeGarden(code, list) {
  gardens.set(code, list);
  markDirty(`g:${code}`);
}
// 미술관 그림 저장: 학급마다 하나 (체험 마을은 '_guest'). { 학생 열쇠: { n, img, f, t } } (shared/gallery.js · server/gallery.js). 없으면 {}
// 마을 방(server/gallery.js)과 선생님 화면(index.js TEACHER_API)이 같은 것을 고친다
const galleries = new Map();
export function loadGallery(code) {
  if (!galleries.has(code)) galleries.set(code, readJson(path.join(SAVES_DIR, `${code}.gallery.json`), {}));
  return galleries.get(code);
}
export function storeGallery(code, data) {
  galleries.set(code, data);
  markDirty(`p:${code}`);
}
// 이번 주 그림 저장: { week: 좋아요를 모으는 주, best: 지난주 1등 그림 } (server/gallery.js). 없으면 {}
const artWeeks = new Map();
export function loadArtWeek(code) {
  if (!artWeeks.has(code)) artWeeks.set(code, readJson(path.join(SAVES_DIR, `${code}.artweek.json`), {}));
  return artWeeks.get(code);
}
export const storeArtWeek = (code) => markDirty(`w:${code}`);
// 그림 내리기 (학생·선생님·학생 빼기 모두): 이번 주 그림으로 걸린 것도 함께 내린다
export function dropArt(code, key) {
  delete loadGallery(code)[key];
  markDirty(`p:${code}`);
  const w = loadArtWeek(code);
  if (w.best?.k === key) { w.best = null; storeArtWeek(code); }
}
// 마을 게시판 저장: 학급마다 하나 (체험 마을은 '_guest'). { seq, notes: 선생님 공지, news: 마을 소식 } (shared/board.js · server/board.js)
// 마을 방과 선생님 화면(index.js TEACHER_API)이 같은 것을 고친다
const boards = new Map();
export function loadBoard(code) {
  if (!boards.has(code)) boards.set(code, cleanBoard(readJson(path.join(SAVES_DIR, `${code}.board.json`), null)));
  return boards.get(code);
}
export const storeBoard = (code) => markDirty(`b:${code}`);
// 레이드 저장: 학급마다 하나 (체험 마을은 '_guest'). 이번 주 보스 체력·기여도·오늘 들어간 학생 (server/raid.js). 없으면 null
const raids = new Map();
export function loadRaid(code) {
  if (!raids.has(code)) raids.set(code, readJson(path.join(SAVES_DIR, `${code}.raid.json`), null));
  return raids.get(code);
}
export function storeRaid(code, data) {
  raids.set(code, data);
  markDirty(`a:${code}`);
}
// 던전 판 저장: 학급마다 하나 (체험 마을은 '_guest'). 서버가 다시 켜져도(배포) 하던 판으로 돌아가게 (server/dungeon.js). 없으면 []
const dungeons = new Map();
export function loadDungeon(code) {
  if (!dungeons.has(code)) dungeons.set(code, readJson(path.join(SAVES_DIR, `${code}.dungeon.json`), []));
  return dungeons.get(code);
}
export function storeDungeon(code, list) {
  dungeons.set(code, list);
  markDirty(`d:${code}`);
}
export function storeSave(code, id, data) {
  if (code !== '_guest' && !classes[code]?.students[id]) return; // 그사이 선생님이 뺀 학생 (체험 학생은 '_guest' 에 이름으로)
  savesOf(code)[id] = { ...data, at: Date.now() };
  markDirty(code);
}
