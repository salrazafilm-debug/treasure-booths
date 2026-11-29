import { defineConfig } from 'vite';

// The site is served from the root of treasurebooths.com (and Vercel), so assets live at '/'.
export default defineConfig({
  base: '/',
  // CSS-only font packages must be bundled (not left as bare Node imports) in the prerender build.
  ssr: { noExternal: [/^@fontsource/] },
});
