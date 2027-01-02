import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// 로딩 막대가 '받은 만큼'을 알게 index.html 에 게임 파일의 크기를 적어 둔다 (src/boot.js 가 읽는 window.loadSizes: 주소 → 크기).
// boot.js 가 나중에 부르는 파일도 처음부터 받아 두게 modulepreload 를 단다 (안 달면 앞의 것을 다 돌린 뒤에야 받기 시작한다)
const loadSizes = {
  name: 'load-sizes',
  transformIndexHtml: {
    order: 'post',
    async handler(html, { path, bundle, chunk, server }) {
      if (path !== '/index.html') return;
      const sizes = {}, tags = [];
      if (bundle) {
        const walk = (file) => {
          if (sizes['/' + file] || !bundle[file]) return;
          sizes['/' + file] = bundle[file].code.length;
          if (!html.includes(`"/${file}"`)) tags.push({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: '/' + file }, injectTo: 'head' });
          for (const f of [...bundle[file].imports, ...bundle[file].dynamicImports]) walk(f);
        };
        walk(chunk.fileName);
      } else { // 개발 화면: 파일마다 1. 서버를 켠 뒤 처음 열 때는 무슨 파일이 있는지 아직 몰라 비운다
        const walk = (m) => {
          const at = m?.url.split('?')[0];
          if (!at || sizes[at]) return;
          sizes[at] = 1;
          for (const d of m.importedModules) walk(d);
        };
        const g = server.moduleGraph;
        if (await g.getModuleByUrl('/src/main.js')) walk(await g.getModuleByUrl('/src/boot.js'));
      }
      return [{ tag: 'script', children: `window.loadSizes = ${JSON.stringify(sizes)};`, injectTo: 'head-prepend' }, ...tags];
    },
  },
};

export default defineConfig({
  plugins: [loadSizes],
  server: {
    port: 5173,
    host: true, // 같은 와이파이의 태블릿에서도 접속 가능
    fs: { allow: ['..'] }, // shared 폴더를 함께 사용
  },
  build: {
    rollupOptions: {
      // 게임 화면과 캐릭터 쇼룸을 함께 빌드
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        teacher: fileURLToPath(new URL('./teacher.html', import.meta.url)), // 선생님 화면: 학급·학생 명단·개인 코드
        character: fileURLToPath(new URL('./character.html', import.meta.url)),
        outfits: fileURLToPath(new URL('./outfits.html', import.meta.url)),
        // 몬스터 시안 화면 (쪼렙 몬스터 모음). 다른 시안 화면은 npm run dev 로만 본다
        monsters: fileURLToPath(new URL('./monsters.html', import.meta.url)),
        // 고양이 NPC 시안 (앞치마 포함)
        cat: fileURLToPath(new URL('./cat.html', import.meta.url)),
      },
    },
  },
});
