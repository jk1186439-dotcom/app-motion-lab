import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'src/tests/e2e',
  timeout: 60_000,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: 'tests/reports/e2e.json' }]],
  use: { baseURL: process.env.E2E_BASE ?? 'http://127.0.0.1:4173/app-motion-lab/', viewport: { width: 1280, height: 900 } },
  webServer: process.env.E2E_BASE ? undefined : { command: 'npm run preview', url: 'http://127.0.0.1:4173/app-motion-lab/', reuseExistingServer: true, timeout: 60_000 },
});
