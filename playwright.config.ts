import path from 'node:path'
import { defineConfig } from '@playwright/test'

if (process.env.ENABLE_MOCK_PROVIDERS !== 'true' || !process.env.DATABASE_URL_TEST)
  throw new Error('请先配置隔离测试数据库及测试提供商')
const port = Number(process.env.STUDIO_QA_PORT || 4394)
if (!Number.isInteger(port) || port < 1024 || port > 65535 || port === 4390)
  throw new Error('需要独立的浏览器回归端口')
const baseURL = `http://127.0.0.1:${port}`
export default defineConfig({
  testDir: './apps/web/e2e',
  outputDir: path.join(process.env.STUDIO_QA_OUTPUT || 'test-results', 'runs'),
  workers: 1,
  fullyParallel: false,
  timeout: 90000,
  expect: { timeout: 10000 },
  retries: 0,
  use: {
    baseURL,
    headless: true,
    browserName: 'chromium',
    channel: 'chrome',
    viewport: { width: 1920, height: 1080 },
    acceptDownloads: true,
    launchOptions: {
      ignoreDefaultArgs: ['--hide-scrollbars'],
      args: ['--disable-background-networking', '--disable-sync', '--disable-component-update'],
    },
    trace: 'off',
    video: 'off',
    screenshot: 'off',
  },
  webServer: {
    command: 'node scripts/demo.mjs --serve',
    url: `${baseURL}/api/v1/auth/me`,
    reuseExistingServer: false,
    timeout: 90000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 12000 },
  },
  reporter: 'list',
})
