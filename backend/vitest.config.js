import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    globals: true,
    setupFiles: [],
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
    transformMode: {
      web: [],
    },
    server: {
      deps: {
        inline: [],
      },
    },
  },
  ssr: false,
});