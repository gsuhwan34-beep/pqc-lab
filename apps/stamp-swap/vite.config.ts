import { defineConfig } from 'vitest/config';

export default defineConfig({
  // /pqc-hooking-lab/stamp-swap/ 같은 하위 경로에 그대로 올릴 수 있게 상대 경로로 묶는다.
  base: './',
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
