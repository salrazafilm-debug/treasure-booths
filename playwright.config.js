import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './e2e', fullyParallel: false, workers: 1,
  use: { baseURL: 'http://127.0.0.1:3001', launchOptions: { executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] }, trace: 'retain-on-failure' },
  // Static production build, served like GitHub Pages / Vercel (no server code involved).
  webServer: { command: 'npm run build && npx vite preview --host 127.0.0.1 --port 3001 --strictPort', url: 'http://127.0.0.1:3001/', reuseExistingServer: false, env: { VITE_WEB3FORMS_KEY: 'b0c8a8d8-454a-447a-b8b1-610ebb494a5a', VITE_SUPABASE_URL: 'https://sfiqulwxfkqzzrzpvgfs.supabase.co', VITE_SUPABASE_ANON_KEY: 'test-anon-key', VITE_ADMIN_EMAIL: 'owner@example.com' }, timeout: 90000 },
});
