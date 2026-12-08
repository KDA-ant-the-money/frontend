import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 원본(app.js)처럼 화면 자료를 받은 뒤 그리려고 top-level await를 씀 → es2022
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { target: 'es2022' },
  esbuild: { target: 'es2022' },
  optimizeDeps: { esbuildOptions: { target: 'es2022' } },
});
