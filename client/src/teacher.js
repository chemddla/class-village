// 선생님 화면: 학급 만들기·로그인, 학생 명단 넣기, 개인 코드 보기·새로 만들기·인쇄
const params = new URLSearchParams(location.search);
// 게임 화면(main.js)과 같은 게임 서버 주소의 http(s) 판
const SERVER = params.get('server')
  || (location.protocol === 'https:' ? `wss://${location.host}/colyseus` : `ws://${location.hostname}:${import.meta.env.VITE_GAME_PORT || 2567}`);
const API_BASE = SERVER.replace(/^ws/, 'http');

const $ = (id) => document.getElementById(id);
const store = {
  get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* 무시 */ } },
  del: (k) => { try { sessionStorage.removeItem(k); } catch { /* 무시 */ } },
};
let token = store.get('teacherToken');
let cls = null;

async function api(name, body = {}) {
  try {
    const r = await fetch(`${API_BASE}/api/${name}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, ...body }) });
    const out = await r.json();
    if (out.login) { logout(); $('login-error').textContent = out.error; }
    return out;
  } catch {
    return { error: '서버에 연결하지 못했어요. 서버가 켜져 있는지 확인해 주세요.' };
  }
}

function logout() {
  token = null;
  cls = null;
  store.del('teacherToken');
  $('room').classList.add('hidden');
  $('gate').classList.remove('hidden');
}

function render() {
  $('gate').classList.add('hidden');
  $('room').classList.remove('hidden');
  $('class-name').textContent = cls.name;
  $('class-code').textContent = cls.code;
  $('join-url').textContent = `마을 주소: ${location.origin}/`;
  $('count').textContent = `${cls.students.length}명`;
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
      if (confirm(`${s.no}번 ${s.name} 학생의 개인 코드를 새로 만들까요? 예전 코드로는 못 들어와요.`)) await act('reset', { id: s.id });
    });
    btn('빼기', async () => {
      if (confirm(`${s.no}번 ${s.name} 학생을 명단에서 뺄까요? 이 학생의 가방·레벨 저장도 함께 지워지고 되돌릴 수 없어요.`)) await act('remove', { id: s.id });
    }, true);
    return tr;
  }));
  // 인쇄용 쪽지
  $('print-cards').replaceChildren(...cls.students.map((s) => {
    const d = document.createElement('div');
    d.className = 'ticket';
    d.innerHTML = '<div>🌱 우리 반 마을</div><b></b><div>학급 코드: <span class="c"></span></div><div>개인 코드: <span class="k"></span></div>';
    d.querySelector('b').textContent = `${s.no}번 ${s.name}`;
    d.querySelector('.c').textContent = cls.code;
    d.querySelector('.k').textContent = s.key;
    return d;
  }));
}

async function act(name, body) {
  $('list-error').textContent = '';
  const r = await api(name, body);
  if (r.class) { cls = r.class; render(); }
  if (r.error) $('list-error').textContent = r.error;
  return r;
}

async function enter(t) {
  token = t;
  store.set('teacherToken', t);
  const r = await api('class');
  if (r.class) { cls = r.class; render(); }
}

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('login-error').textContent = '';
  const r = await api('login', { code: $('login-code').value.trim().toUpperCase(), pw: $('login-pw').value });
  if (r.error) { $('login-error').textContent = r.error; return; }
  $('login-pw').value = '';
  enter(r.token);
});
$('create-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('create-error').textContent = '';
  const r = await api('create', {
    code: $('new-code').value.trim().toUpperCase(), name: $('new-name').value, pw: $('new-pw').value, signup: $('new-signup').value.trim(),
  });
  if (r.error) { $('create-error').textContent = r.error; return; }
  $('new-pw').value = '';
  enter(r.token);
});
for (const id of ['login-code', 'new-code']) $(id).addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase(); });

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
$('logout').onclick = logout;

api('info').then((r) => $('signup-row').classList.toggle('hidden', !r.signup));
if (token) enter(token);
// 누가 들어와 있는지 30초마다 새로
setInterval(() => { if (cls && !document.hidden) api('class').then((r) => { if (r.class) { cls = r.class; render(); } }); }, 30000);
