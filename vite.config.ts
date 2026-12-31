import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base './' lets the static build be served from any sub-path (e.g. under filesure.in/tools/...).
export default defineConfig({
  base: './',
  plugins: [react()],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
