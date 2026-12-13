import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Files in `public/` that only a test URL loads (`?kaede=pbr`). The dev server always serves them; a build
 * keeps them only with RIFTWARD_TEST_MODELS=1 (the private preview), so the jam build stays under 50 MB.
 * Without the file the test URL logs a warning and the hero keeps her placeholder.
 */
const TEST_ONLY = ['models/kaede-pbr.glb'];

function dropTestModels(): Plugin {
  let outDir = 'dist';
  return {
    name: 'riftward-drop-test-models',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      if (process.env.RIFTWARD_TEST_MODELS === '1') return;
      for (const file of TEST_ONLY) rmSync(resolve(outDir, file), { force: true });
    },
  };
}

export default defineConfig({
  // Relative base: OpenGame serves the build from the root of a per-game origin,
  // and a relative base also works from any preview path.
  base: './',
  plugins: [react(), tailwindcss(), dropTestModels()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
