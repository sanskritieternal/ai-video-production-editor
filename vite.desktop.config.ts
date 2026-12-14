import { defineConfig } from 'vite';
import { resolve } from 'path';
import baseConfig from './vite.config';

/**
 * Audit F-031: the desktop app is built from the same sources as the website, but only needs the editor page (studio.html). This config
 * is used by `npm run build` (the desktop build) and keeps every website page, the portal and the embed page out of dist, so they are not
 * packed into the app. `npm run build:web` still uses vite.config.ts and builds all of them.
 */
export const desktopInputs = {
  studio: resolve(__dirname, 'studio.html'),
};

export default defineConfig((env) => {
  const base = typeof baseConfig === 'function' ? baseConfig(env) : baseConfig;
  const resolved = base as Exclude<typeof base, Promise<unknown>>;
  return {
    ...resolved,
    build: {
      ...resolved.build,
      rollupOptions: {
        ...resolved.build?.rollupOptions,
        input: desktopInputs,
      },
    },
  };
});
