import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  // 하위 경로에 그대로 올릴 수 있게 상대 경로로 묶는다.
  base: './',
  // 결과물을 index.html 한 장으로 만든다. 서버 없이 더블클릭으로 열거나 메일·메신저로 보낼 수 있다.
  plugins: [react(), viteSingleFile()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
