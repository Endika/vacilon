import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from '../vite.config';

// Instrumented, the model parity tests take minutes: far past the defaults.
export default defineConfig((env) =>
  mergeConfig(typeof viteConfig === 'function' ? viteConfig(env) : viteConfig, {
    test: { testTimeout: 300_000 },
  }),
);
