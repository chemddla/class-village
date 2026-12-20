import { ICO } from './icons.js';
// 입장 화면: 학급 코드 → 내 번호·이름 고르기 → 개인 코드 (클래스 아레나처럼). 한 번 들어오면 이 기기에 기억해 두고 다음부터는 바로 들어간다
// 테스트 서버에서는 '체험으로 들어가기'(이름만, 저장 안 됨)도 고를 수 있다
const $id = (id) => document.getElementById(id);

export function setupJoin({ apiBase, store }) {
  const el = {
    sub: $id('join-sub'),
    classStep: $id('join-class'), code: $id('class-code'), codeBtn: $id('class-next'),
    pickStep: $id('join-pick'), className: $id('pick-class'), list: $id('pick-list'), back: $id('pick-back'),
    keyStep: $id('join-key'), who: $id('key-who'), key: $id('student-key'), keyBack: $id('key-back'),
    savedStep: $id('join-saved'), savedWho: $id('saved-who'), other: $id('saved-other'),
    guestStep: $id('join-guest'), name: $id('name'), guestBtn: $id('guest-toggle'),
    colorsStep: $id('join-colors'), btn: $id('join-btn'), error: $id('join-error'),
  };
  const api = async (name, body) => {
    const r = await fetch(`${apiBase}/api/${name}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) });
    return r.json();
  };
  const read = (k) => { try { return JSON.parse(store.get(localStorage, k) ?? 'null'); } catch { return null; } };
  let saved = read('class'); // { code, className, id, no, name, key }
  let mode = store.get(localStorage, 'joinMode') === 'guest' ? 'guest' : 'class';
  let roster = null; // { code, name, students }
  let picked = null; // 고른 학생 { id, no, name }
  let guestOk = false;

  const show = (step) => {
    for (const [k, node] of Object.entries({ class: el.classStep, pick: el.pickStep, key: el.keyStep, saved: el.savedStep, guest: el.guestStep })) node.classList.toggle('hidden', k !== step);
    el.btn.classList.toggle('hidden', step === 'class' || step === 'pick');
    el.colorsStep.classList.toggle('hidden', step !== 'guest' && step !== 'saved' && step !== 'key');
    el.guestBtn.classList.toggle('hidden', !guestOk);
    el.guestBtn.innerHTML = step === 'guest' ? `${ICO.back} 학급 코드로 들어가기` : '체험으로 들어가기 (이름만 쓰면 돼요 · 기록은 남지 않아요)';
    el.sub.textContent = step === 'guest' ? '마을에서 쓸 이름과 색깔을 골라 주세요' : step === 'saved' ? '다시 왔네요, 반가워요! 바로 들어갈 수 있어요' : '선생님이 알려 준 학급 코드를 넣어 주세요';
    el.error.textContent = '';
    current = step;
  };
  let current = 'class';
  const first = () => show(mode === 'guest' ? 'guest' : saved ? 'saved' : 'class');

  if (saved) el.savedWho.textContent = `${saved.className} · ${saved.no}번 ${saved.name}`;
  el.code.value = saved?.code ?? '';

  async function loadRoster() {
    const code = el.code.value.trim().toUpperCase();
    if (!code) { el.error.textContent = '학급 코드를 먼저 넣어 주세요'; return; }
    el.codeBtn.disabled = true;
    try {
      const r = await api('roster', { code });
      if (r.error) { el.error.textContent = r.error; return; }
      roster = { code, ...r };
      el.className.textContent = r.name;
      el.list.replaceChildren(...r.students.map((s) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pick-student';
        b.textContent = `${s.no}. ${s.name}`;
        b.onclick = () => {
          picked = s;
          el.who.textContent = `${r.name} · ${s.no}번 ${s.name}`;
          el.key.value = '';
          show('key');
          el.key.focus();
        };
        return b;
      }));
      if (!r.students.length) el.list.textContent = '아직 우리 반 이름표가 없어요. 선생님께 알려 주세요';
      show('pick');
    } catch {
      el.error.textContent = '마을에 연결하지 못했어요.\n잠시 뒤 다시 눌러 보고, 안 되면 선생님께 알려 주세요.';
    } finally {
      el.codeBtn.disabled = false;
    }
  }
  el.codeBtn.onclick = loadRoster;
  el.code.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); loadRoster(); } });
  el.code.addEventListener('input', () => { el.code.value = el.code.value.toUpperCase(); });
  el.key.addEventListener('input', () => { el.key.value = el.key.value.replace(/\D/g, '').slice(0, 4); });
  el.back.onclick = () => show('class');
  el.keyBack.onclick = () => show('pick');
  el.other.onclick = () => { el.code.value = saved?.code ?? ''; show('class'); };
  el.guestBtn.onclick = () => show(current === 'guest' ? (saved ? 'saved' : 'class') : 'guest');

  api('info').then((r) => { guestOk = !!r.guest; if (!guestOk && mode === 'guest') mode = 'class'; first(); }).catch(() => first());
  first();

  return {
    // 입장 단추를 눌렀을 때: 들어갈 준비가 되었으면 true (학급이면 개인 코드를 서버에 먼저 확인)
    async ready() {
      el.error.textContent = '';
      if (current === 'guest') {
        const name = el.name.value.trim().slice(0, 10);
        if (!name) { el.error.textContent = '마을에서 쓸 이름을 적어 주세요'; return false; }
        store.set(localStorage, 'name', name);
        mode = 'guest';
      } else if (current === 'key') {
        if (el.key.value.length !== 4) { el.error.textContent = '개인 코드 숫자 4개를 모두 넣어 주세요'; return false; }
        const r = await api('check', { code: roster.code, id: picked.id, key: el.key.value }).catch(() => ({ error: '마을에 연결하지 못했어요.\n잠시 뒤 다시 눌러 보고, 안 되면 선생님께 알려 주세요.' }));
        if (r.error) { el.error.textContent = r.error; return false; }
        saved = { code: roster.code, className: r.className, id: picked.id, no: r.no, name: r.name, key: el.key.value };
        store.set(localStorage, 'class', JSON.stringify(saved));
        el.savedWho.textContent = `${saved.className} · ${saved.no}번 ${saved.name}`;
        mode = 'class';
      } else if (current === 'saved') mode = 'class';
      else return false;
      store.set(localStorage, 'joinMode', mode);
      return true;
    },
    // 서버에 보낼 입장 값 (학급: 학급 코드·학생·개인 코드, 체험: 닉네임)
    options() {
      if (mode === 'class' && saved) return { classCode: saved.code, sid: saved.id, key: saved.key };
      return { name: (store.get(localStorage, 'name') ?? el.name.value).trim().slice(0, 10) };
    },
    // 새로 고침했을 때 입장 화면 없이 바로 들어가도 되는지
    canResume: () => (mode === 'class' ? !!saved : !!store.get(localStorage, 'name')),
    // 개인 코드가 바뀌었거나 학급이 없어져 못 들어갈 때: 기억을 지우고 입장 화면으로
    forget(message) {
      if (mode === 'class') { saved = null; store.del(localStorage, 'class'); }
      show(mode === 'guest' ? 'guest' : 'class');
      el.error.textContent = message;
    },
    // 다른 기기에서 같은 학생으로 들어와 밀려났을 때
    bumped(message) {
      first();
      el.error.textContent = message;
    },
    title: () => (mode === 'class' && saved ? saved.name : el.name.value.trim()),
  };
}
