import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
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
        // 몬스터 시안 화면 (쪼렙 몬스터 모음, 날개콩 동작)
        monsters: fileURLToPath(new URL('./monsters.html', import.meta.url)),
        nalgaekong: fileURLToPath(new URL('./nalgaekong.html', import.meta.url)),
        mongdang: fileURLToPath(new URL('./mongdang.html', import.meta.url)),
        banjjok: fileURLToPath(new URL('./banjjok.html', import.meta.url)),
        // 고양이 NPC 시안 (앞치마 포함)
        cat: fileURLToPath(new URL('./cat.html', import.meta.url)),
      },
    },
  },
});
