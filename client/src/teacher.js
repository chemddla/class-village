// 선생님 화면: Google 로그인(클래스 아레나와 같은 Firebase 프로젝트) → 내 학급 목록·새 학급 → 학생 명단·개인 코드 보기·새로 만들기·인쇄
// 테스트 서버에서는 학급 비밀번호 로그인도 된다 (내 컴퓨터에서 시험할 때 매번 Google 로그인하지 않게)
const params = new URLSearchParams(location.search);
// 게임 화면(main.js)과 같은 게임 서버 주소의 http(s) 판
const SERVER = params.get('server')
  || (location.protocol === 'https:' ? `wss://${location.host}/colyseus` : `ws://${location.hostname}:${import.meta.env.VITE_GAME_PORT || 2567}`);
const API_BASE = SERVER.replace(/^ws/, 'http');

// 클래스 아레나와 같은 Firebase 웹 앱 설정 (공개해도 되는 값: 로그인 창을 여는 데만 쓴다)
// 실제 서버 주소(class-village.duckdns.org 등)는 Firebase 콘솔 > Authentication > 설정 > 승인된 도메인에 넣어야 로그인 창이 열린다
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBcc4MB3F8Jb-npTUSWW8B1ojDRFfSGoUE',
  authDomain: 'class-arena-b4ee3.firebaseapp.com',
  projectId: 'class-arena-b4ee3',
  appId: '1:275087526036:web:8c83807b2cbdee8f444c81',
};
const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/10.12.2';

import { askBox } from './ask.js';
import { NOTE_MAX, agoText } from '../../shared/board.js';
import { ALWAYS_OPEN, BUILDINGS, stepNames, MATS, siteStep, buildLevel, MAX_LEVEL } from '../../shared/ages.js';

const $ = (id) => document.getElementById(id);
const store = {
  get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* 무시 */ } },
  del: (k) => { try { sessionStorage.removeItem(k); } catch { /* 무시 */ } },
};
let token = store.get('teacherToken');
let google = store.get('teacherKind') === 'g'; // Google 선생님(여러 학급) · 아니면 비밀번호 학급 하나
let cls = null; // 지금 보고 있는 학급

async function api(name, body = {}) {
  try {
    const r = await fetch(`${API_BASE}/api/${name}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, code: cls?.code, ...body }),
    });
    const out = await r.json();
    if (out.login) { logout(); $('google-error').textContent = out.error; }
    return out;
  } catch {
    return { error: '서버에 연결하지 못했어요. 서버가 켜져 있는지 확인해 주세요.' };
  }
}

const view = (id) => { for (const s of ['gate', 'mine', 'room']) $(s).classList.toggle('hidden', s !== id); };

async function logout() {
  token = null;
  cls = null;
  store.del('teacherToken');
  store.del('teacherKind');
  store.del('teacherClass');
  view('gate');
  if (google) { google = false; try { (await firebaseAuth())?.signOut(); } catch { /* 이미 나감 */ } }
}

// ── Google 로그인 (Firebase) ──
let fb = null;
async function firebaseAuth() {
  if (fb) return fb;
  const { initializeApp } = await import(/* @vite-ignore */ `${FIREBASE_SDK}/firebase-app.js`);
  const auth = await import(/* @vite-ignore */ `${FIREBASE_SDK}/firebase-auth.js`);
  const app = initializeApp(FIREBASE_CONFIG, 'class-village');
  fb = { ...auth, auth: auth.getAuth(app), signOut: () => auth.signOut(auth.getAuth(app)) };
  return fb;
}
$('google-btn').onclick = async () => {
  $('google-error').textContent = '';
  $('google-btn').disabled = true;
  try {
    const f = await firebaseAuth();
    const provider = new f.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await f.signInWithPopup(f.auth, provider);
    const r = await api('google', { idToken: await cred.user.getIdToken() });
    if (r.error) { $('google-error').textContent = r.error; return; }
    token = r.token;
    google = true;
    store.set('teacherToken', token);
    store.set('teacherKind', 'g');
    showMine(r);
  } catch (err) {
    console.error(err);
    const code = String(err?.code ?? '');
    $('google-error').textContent = code.includes('popup-closed') || code.includes('cancelled') ? ''
      : code.includes('unauthorized-domain') ? `이 주소(${location.hostname})는 아직 Google 로그인이 허락되지 않았어요. Firebase 콘솔의 승인된 도메인에 넣어 주세요.`
        : code.includes('popup-blocked') ? '로그인 창이 막혔어요. 이 사이트의 팝업을 허용해 주세요.'
          : 'Google 로그인을 하지 못했어요. 다시 해 보세요.';
  } finally {
    $('google-btn').disabled = false;
  }
};

// ── 내 학급 목록 ──
function showMine(r) {
  cls = null;
  store.del('teacherClass');
  view('mine');
  $('me-email').textContent = `${r.email} 으로 로그인했어요`;
  const list = r.classes ?? [];
  $('class-list').replaceChildren(...list.map((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'class-card';
    b.innerHTML = '<b></b><span class="hint"></span>';
    b.querySelector('b').textContent = c.name;
    b.querySelector('span').textContent = `학급 코드 ${c.code} · 학생 ${c.students}명`;
    b.onclick = () => openClass(c.code);
    return b;
  }));
  if (!list.length) $('class-list').innerHTML = '<p class="hint">아직 학급이 없어요. 아래에서 새 학급을 만들어 주세요.</p>';
}
async function loadMine() {
  const r = await api('mine');
  if (!r.error) showMine(r);
}
async function openClass(code) {
  const r = await api('class', { code });
  if (r.error) { $('create-error').textContent = r.error; return; }
  cls = r.class;
  store.set('teacherClass', cls.code);
  $('arts').replaceChildren(); // 다른 학급 그림이 남지 않게
  $('art-count').textContent = '';
  $('art-load').textContent = '그림 불러오기';
  $('note-text').value = '';
  $('note-error').textContent = '';
  renderNotes([]);
  render();
  loadNotes();
}
$('create-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('create-error').textContent = '';
  const code = $('new-code').value.trim().toUpperCase();
  const r = await api('create', { code, name: $('new-name').value });
  if (r.error) { $('create-error').textContent = r.error; return; }
  $('new-code').value = '';
  $('new-name').value = '';
  openClass(r.code);
});
$('to-mine').onclick = () => (google ? loadMine() : logout());
$('logout').onclick = logout;
$('logout-mine').onclick = logout;

// ── 학급 비밀번호 (테스트 서버 전용) ──
function enterPw(t) {
  token = t;
  google = false;
  store.set('teacherToken', t);
  store.set('teacherKind', 'c');
  openClass();
}
$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('login-error').textContent = '';
  const r = await api('login', { code: $('login-code').value.trim().toUpperCase(), pw: $('login-pw').value });
  if (r.error) { $('login-error').textContent = r.error; return; }
  $('login-pw').value = '';
  enterPw(r.token);
});
$('pw-create-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('pw-create-error').textContent = '';
  const r = await api('create', { token: '', code: $('pw-code').value.trim().toUpperCase(), name: $('pw-name').value, pw: $('pw-pw').value });
  if (r.error) { $('pw-create-error').textContent = r.error; return; }
  $('pw-pw').value = '';
  enterPw(r.token);
});
for (const id of ['login-code', 'new-code', 'pw-code']) $(id).addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase(); });

// ── 학급 화면 (명단) ──
function render() {
  view('room');
  $('to-mine').textContent = google ? '← 내 학급 목록' : '← 나가기';
  $('class-name').textContent = cls.name;
  $('class-code').textContent = cls.code;
  $('join-url').textContent = `마을 주소: ${location.origin}/`;
  if (!village || village.code !== cls.code) { village = null; loadVillage(); }
  $('count').textContent = `${cls.students.length}명`;
  { // 몬스터 러시 순위표 (서버가 준 cls.rush: [[이름, 최고 라운드, 용병과 함께면 1]…] 10위까지) · 학생 명단 아래
    let box = $('rush-rank');
    if (!box) { box = document.createElement('p'); box.id = 'rush-rank'; box.className = 'hint'; $('students').closest('table').after(box); }
    const rows = cls.rush ?? [];
    box.textContent = rows.length ? `몬스터 러시 순위: ${rows.map(([name, r, cat], i) => `${i + 1}위 ${name} ${r}라운드${cat ? '(고양이 용병과 함께)' : ''}`).join(' · ')}` : '몬스터 러시 순위: 아직 기록이 없어요';
  }
  { // 지하 던전 순위표 (서버가 준 cls.abyss: [[이름, 가장 깊이 간 층]…] 10위까지) · 러시 순위 아래
    let box = $('abyss-rank');
    if (!box) { box = document.createElement('p'); box.id = 'abyss-rank'; box.className = 'hint'; $('rush-rank').after(box); }
    const rows = cls.abyss ?? [];
    box.textContent = rows.length ? `지하 던전 순위: ${rows.map(([name, f], i) => `${i + 1}위 ${name} 지하 ${f}층`).join(' · ')}` : '지하 던전 순위: 아직 기록이 없어요';
  }
  const on = new Set(cls.online ?? []);
  $('students').replaceChildren(...cls.students.map((s) => {
    const tr = document.createElement('tr');
    const td = (text, cn) => { const d = document.createElement('td'); d.textContent = text; if (cn) d.className = cn; tr.append(d); return d; };
    td(s.no);
    td(s.name);
    td(s.key, 'key');
    const dot = document.createElement('span');
    dot.className = `dot${on.has(s.id) ? ' on' : ''}`;
    dot.title = on.has(s.id) ? '지금 마을에 있어요' : '없어요';
    td('').append(dot);
    const acts = td('', 'acts');
    const btn = (label, fn, bad) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `small${bad ? ' bad' : ''}`;
      b.textContent = label;
      b.onclick = fn;
      acts.append(b, ' ');
    };
    btn('고치기', async () => {
      const no = prompt('번호', s.no);
      if (no === null) return;
      const name = prompt('이름', s.name);
      if (name === null) return;
      await act('edit', { id: s.id, no, name });
    });
    btn('새 코드', async () => {
      if (await askBox(`${s.no}번 ${s.name} 학생의 개인 코드를 새로 만들까요?\n예전 코드로는 못 들어와요.`, { title: '새 코드', yes: '새로 만들기', no: '그만두기' })) await act('reset', { id: s.id });
    });
    btn('빼기', async () => {
      if (await askBox(`${s.no}번 ${s.name} 학생을 명단에서 뺄까요?\n이 학생의 가방·레벨 저장도 함께 지워지고 되돌릴 수 없어요.`, { title: '명단에서 빼기', yes: '빼기', no: '그만두기', danger: true })) await act('remove', { id: s.id });
    }, true);
    return tr;
  }));
  // 인쇄용 쪽지
  $('print-cards').replaceChildren(...cls.students.map((s) => {
    const d = document.createElement('div');
    d.className = 'ticket';
    d.innerHTML = '<div>우리 반 마을</div><b></b><div>학급 코드: <span class="c"></span></div><div>개인 코드: <span class="k"></span></div>';
    d.querySelector('b').textContent = `${s.no}번 ${s.name}`;
    d.querySelector('.c').textContent = cls.code;
    d.querySelector('.k').textContent = s.key;
    return d;
  }));
}

// ── 마을 공사: 시대·건물마다 지금 모습과 공사 진행, 공사 열고 닫기 ──
let village = null;
async function loadVillage() {
  const r = await api('village');
  if (r.village) { village = { ...r.village, code: cls.code }; renderVillage(); }
}
function renderVillage() {
  if (!village) return;
  $('note-hint').textContent = buildLevel(village, 'board') ? '새 공지가 붙으면 게시판 위에 느낌표가 떠요. 학생이 게시판 앞에서 X를 누르면 읽을 수 있어요.' : '아직 마을 게시판이 없어요. 반에서 게시판을 Lv1로 지으면 그때부터 공지가 보여요.';
  $('age-name').textContent = `마을회관 Lv${buildLevel(village, 'townhall')}`;
  $('age-goal').textContent = `건물은 Lv${MAX_LEVEL}까지 올라가요 (다리는 Lv5). Lv1~5 는 마을·들판 재료, Lv6~10 은 깊은 숲 재료로 지어요. 다른 건물은 마을회관 레벨까지만 올라가요.`;
  $('builds').replaceChildren(...Object.entries(BUILDINGS).map(([id, b]) => {
    const tr = document.createElement('tr');
    const td = (text) => { const d = document.createElement('td'); d.textContent = text; tr.append(d); return d; };
    const st = siteStep(village, id);
    const lv = buildLevel(village, id);
    const open = village.open.includes(id);
    td(b.name);
    td(lv ? `Lv${lv} · ${b.ages[lv > 5 ? 1 : 0].look}` : '빈 터');
    td(!st ? '다 지음' : !open ? '닫힘' : `${stepNames(st.age, id)[st.s]} 공사 · `
      + Object.entries(st.need).map(([m, n]) => `${MATS[m].name} ${Math.min(n, st.got[m] ?? 0)}/${n}`).join(', '));
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `small${open ? ' bad' : ''}`;
    btn.textContent = !st ? '' : open && ALWAYS_OPEN.includes(id) ? '늘 열림' : open ? '공사 닫기' : '공사 열기';
    btn.disabled = !st || (open && ALWAYS_OPEN.includes(id)); // 늘 열려 있는 건물은 못 닫는다
    btn.onclick = async () => {
      const r = await api('openBuild', { id, on: !open });
      if (r.village) { village = { ...r.village, code: cls.code }; renderVillage(); }
      $('build-error').textContent = r.error ?? '';
    };
    td('').append(btn);
    return tr;
  }));
}
// ── 게시판 공지: 붙이기 · 떼기 (shared/board.js) ──
function renderNotes(list) {
  $('note-count').textContent = `${list.length}/${NOTE_MAX}장`;
  $('notes').replaceChildren(...list.map((e) => {
    const d = document.createElement('div'), p = document.createElement('p'), t = document.createElement('small'), x = document.createElement('button');
    d.className = 'note-row';
    p.textContent = e.s;
    t.textContent = agoText(e.t);
    p.append(t);
    x.type = 'button';
    x.className = 'small bad';
    x.textContent = '떼기';
    x.onclick = async () => {
      if (await askBox('이 공지를 게시판에서 뗄까요?\n되돌릴 수 없어요.', { title: '공지 떼기', yes: '떼기', no: '그만두기', danger: true })) await sendNote('noteDel', { i: e.i });
    };
    d.append(p, x);
    return d;
  }));
}
async function loadNotes() {
  const code = cls.code, r = await api('notes');
  if (r.notes && cls?.code === code) renderNotes(r.notes);
}
async function sendNote(name, body) {
  const r = await api(name, body);
  $('note-error').textContent = r.error ?? '';
  if (r.notes) renderNotes(r.notes);
  return !r.error;
}
$('note-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('note-add').disabled = true; // 두 번 눌러 두 장 붙지 않게
  if (await sendNote('noteAdd', { text: $('note-text').value })) $('note-text').value = '';
  $('note-add').disabled = false;
});
// ── 미술관 그림: 누르면 불러온다 (그림이 커서 30초마다 새로 받지 않는다) · 내리기 · 댓글 지우기 ──
function renderArts(g) {
  const list = Object.entries(g ?? {}).sort((a, b) => a[1].f - b[1].f);
  $('art-count').textContent = `${list.length}장`;
  $('arts').replaceChildren(...list.map(([key, e]) => {
    const f = document.createElement('figure');
    const img = document.createElement('img');
    img.src = e.img;
    img.alt = `${e.n}의 그림`;
    const cap = document.createElement('figcaption');
    cap.textContent = e.n;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'small bad';
    b.textContent = '내리기';
    b.onclick = async () => {
      if (!(await askBox(`${e.n} 학생의 그림을 미술관에서 내릴까요?\n되돌릴 수 없어요 (학생이 다시 걸 수는 있어요).`, { title: '그림 내리기', yes: '내리기', no: '그만두기', danger: true }))) return;
      const r = await api('galleryDel', { key });
      $('art-error').textContent = r.error ?? '';
      if (r.gallery) renderArts(r.gallery);
    };
    f.append(img, cap, b);
    const likes = document.createElement('p');
    likes.textContent = `이번 주 좋아요 ${e.like?.length ?? 0} · 댓글 ${e.say?.length ?? 0}`;
    f.append(likes);
    for (const c of e.say ?? []) {
      const p = document.createElement('p'), x = document.createElement('button');
      p.textContent = `${c.n}: ${c.s} `;
      x.type = 'button';
      x.className = 'small bad';
      x.textContent = '지우기';
      x.onclick = async () => {
        if (!(await askBox(`${c.n} 학생의 댓글을 지울까요?\n"${c.s}"`, { title: '댓글 지우기', yes: '지우기', no: '그만두기', danger: true }))) return;
        const r = await api('gallerySayDel', { key, k: c.k, t: c.t });
        $('art-error').textContent = r.error ?? '';
        if (r.gallery) renderArts(r.gallery);
      };
      p.append(x);
      f.append(p);
    }
    return f;
  }));
}
$('art-load').onclick = async () => {
  $('art-error').textContent = '';
  const r = await api('gallery');
  if (r.error) { $('art-error').textContent = r.error; return; }
  renderArts(r.gallery);
  $('art-load').textContent = '새로 불러오기';
};
async function act(name, body) {
  $('list-error').textContent = '';
  const r = await api(name, body);
  if (r.class) { cls = r.class; render(); }
  if (r.error) $('list-error').textContent = r.error;
  return r;
}

$('add-btn').onclick = async () => {
  $('add-error').textContent = '';
  const students = $('add-list').value.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const m = line.match(/^(\d{1,2})[.\s,)]*\s*(.+)$/);
    return m ? { no: Number(m[1]), name: m[2].trim() } : { name: line };
  });
  if (!students.length) { $('add-error').textContent = '학생 이름을 한 줄에 한 명씩 적어 주세요'; return; }
  const r = await api('add', { students });
  if (r.class) { cls = r.class; render(); }
  if (r.error) { $('add-error').textContent = r.error; return; }
  $('add-list').value = '';
};
$('print').onclick = () => window.print();

// ── 처음 ──
api('info').then((r) => $('pw-box').classList.toggle('hidden', !r.password));
// Firebase 를 미리 받아 둔다: 단추를 누른 뒤에 받으면 그사이 '누른 직후'가 지나 브라우저가 로그인 창을 막을 수 있다
if (!token) firebaseAuth().catch(() => { /* 단추를 누를 때 다시 해 본다 */ });
if (token) {
  const last = store.get('teacherClass');
  if (google && !last) loadMine();
  else openClass(last ?? undefined);
}
// 누가 들어와 있는지 30초마다 새로
setInterval(() => { if (cls && !document.hidden) { api('class').then((r) => { if (r.class) { cls = r.class; render(); } }); loadVillage(); } }, 30000);
