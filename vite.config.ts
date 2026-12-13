import { defineConfig } from 'vite';

export default defineConfig({
  base: '/dc-multiversum/',
  // es2022: data/multiverse-filter.js uses top-level await in its CLI branch
  build: { target: 'es2022' },
});
