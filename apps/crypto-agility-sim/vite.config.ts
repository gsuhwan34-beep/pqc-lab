import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  // ①의 도장 비유는 앱 #2의 소스를 바로 가져다 쓴다. 개발 서버는 앱 폴더 밖을 막으므로 그 폴더만 열어 둔다.
  server: { fs: { allow: ['.', '../stamp-swap/src'] } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
