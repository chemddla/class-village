// 게임의 시작 파일: 로딩 화면을 먼저 그려 놓고 게임 코드를 차례로 돌린다.
// 예전에는 index.html 이 main.js 를 바로 불렀는데, 코드 돌리기와 마을 만들기가 한 번도 쉬지 않아 그동안 로딩 막대를 그릴 틈이 없었다 (2027-01-02 이 PC 8초, 로딩 화면 자체가 늦게 뜨기도 했다)
import { loadPlan, loadDone, paint } from './load-bar.js';

let joined = false; // 새로 고쳐 바로 마을로 돌아가는 길 (main.js autoResume): 접속까지 막대에 넣는다
try { joined = !!sessionStorage.getItem('joined'); } catch { /* 사생활 보호 모드 */ }
loadPlan('files', 'code', 'build', 'first', 'field', 'warm', 'shader', ...(joined ? ['join'] : []));

// 받은 파일 크기 / 모든 파일 크기. window.loadSizes: 주소 → 크기 (vite.config.js loadSizes 가 index.html 에 적어 둔다)
const sizes = window.loadSizes ?? {};
const total = Object.values(sizes).reduce((a, b) => a + b, 0);
let got = 0;
const count = (list) => {
  for (const e of list.getEntries()) {
    const path = decodeURIComponent(new URL(e.name).pathname);
    got += sizes[path] ?? 0;
    delete sizes[path];
  }
  if (total) loadDone('files', got / total);
};
const files = new PerformanceObserver(count);
files.observe({ type: 'resource', buffered: true });

try {
  await paint();
  // 오래 걸리는 것 둘을 먼저 따로 돌려 그 사이에 막대를 그린다 (main.js 가 어차피 쓰는 것들이라 더 받는 것은 없다)
  await import('../../shared/world.js');
  loadDone('code', 0.5);
  await paint();
  await import('./decor.js');
  loadDone('code', 0.85);
  await paint();
  await import('./main.js');
} catch (e) {
  reportError(e); // index.html 의 오류 안내가 받아 화면에 보인다
}
files.disconnect();
