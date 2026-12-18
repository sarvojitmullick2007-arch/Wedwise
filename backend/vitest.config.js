import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    globals: true,
    setupFiles: [],
    transformMode: {
      web: ['src/validators/**'],
    },
  },
  ssr: {
    external: ['@prisma/client', 'zod'],
  },
});