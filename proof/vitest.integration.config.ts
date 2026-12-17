import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * Integration tests against the local Supabase stack (`npx supabase start`,
 * `npx supabase functions serve`). Run with `npm run test:integration`.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    include: ['src/**/__integration__/**/*.test.ts'],
    globalSetup: ['src/data/supabase/__integration__/globalSetup.ts'],
    environment: 'node',
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // One database for all files: run them one after another.
    fileParallelism: false,
  },
});
