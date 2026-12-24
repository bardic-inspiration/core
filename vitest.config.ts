import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['tests/**/*.test.ts', 'spike/**/*.test.ts'], testTimeout: 60000 } });
