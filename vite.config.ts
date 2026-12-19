/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/**
 * base を './' にしているのは、GitHub Pages のサブパス（/iroro/）でも、Claude のアーティファクトでも、
 * ローカルの preview でも、同じ成果物がそのまま動くようにするため。
 */
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
