import { defineConfig } from 'vite';

// The site is served from the root of treasurebooths.com (and Vercel), so assets live at '/'.
export default defineConfig({
  base: '/',
  // Lets prerendered pages know whether a time-limited promotion was running when they were built.
  define: { __BUILD_TIME__: JSON.stringify(Date.now()) },
  // CSS-only font packages must be bundled (not left as bare Node imports) in the prerender build.
  ssr: { noExternal: [/^@fontsource/] },
});
