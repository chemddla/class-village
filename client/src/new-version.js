// 서버에 새 버전의 화면이 올라왔는지 알아본다 (끊겼다 돌아온 화면을 새로 불러야 하는지: main.js tryReconnect)
// 올릴 때마다 바뀐 코드는 파일 이름(assets/main-xxxx.js)이 달라지므로, 첫 화면 글을 다시 받아 거기 적힌 파일이 지금 화면에 다 있는지만 본다.
// 서버 코드만 바뀌었으면 파일 이름이 그대로라 새로 부르지 않는다. 개발 서버(5173)는 assets 가 없어 늘 '그대로'다 (고치면 vite 가 알아서 새로 부른다)

// 글에 적힌 코드·꾸밈 파일 이름들
export const assetsIn = (html) => new Set(String(html).match(/assets\/[\w.-]+\.(?:js|css)/g) ?? []);

// 새로 받은 첫 화면(fresh)이 지금 화면(now)에 없는 파일을 부르면 새 버전
export function isNewer(now, fresh) {
  const have = assetsIn(now);
  return [...assetsIn(fresh)].some((f) => !have.has(f));
}

// 지금 화면이 부른 파일들 (주소만 이어 붙인 글)
const loaded = () => [...document.querySelectorAll('script[src], link[href]')].map((e) => e.getAttribute('src') ?? e.getAttribute('href')).join(' ');

// 새 버전이 올라왔으면 true. 첫 화면을 못 받으면 한 번 더 해 보고, 그래도 안 되면 false:
// 인터넷이 불안할 때 새로 부르면 빈 화면이 되어 아예 못 돌아온다
export async function newVersion() {
  for (let i = 0; i < 2; i++) {
    try {
      const res = await fetch(location.pathname, { cache: 'no-store', signal: AbortSignal.timeout?.(4000) });
      if (res.ok) return isNewer(loaded(), await res.text());
    } catch { /* 아직 인터넷이 불안함 */ }
    await new Promise((ok) => setTimeout(ok, 500));
  }
  return false;
}
