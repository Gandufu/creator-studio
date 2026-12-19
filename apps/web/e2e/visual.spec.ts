import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { expect, test } from '@playwright/test'

const root = path.join(process.env.STUDIO_QA_OUTPUT || 'test-results', 'screens')
const sizes = [
  [2560, 1440],
  [1920, 1080],
  [1440, 900],
  [390, 844],
] as const

for (const [width, height] of sizes)
  for (const theme of ['dark', 'light']) {
    test(`Chrome ${width} × ${height} · ${theme}`, async ({ page, browser }) => {
      const issues: string[] = []
      const errors: string[] = []
      const metrics: Record<string, unknown> = {}
      const tag = `${width}-${theme}`
      await mkdir(root, { recursive: true })
      page.on('pageerror', () => errors.push('page exception'))
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push('console error')
      })
      page.on('response', (response) => {
        if (response.status() >= 400) errors.push(`${response.status()} ${new URL(response.url()).pathname}`)
      })
      page.on('popup', () => errors.push('unexpected popup'))
      await page.setViewportSize({ width, height })
      await page.addInitScript((style) => localStorage.setItem('studio.theme', style), theme)
      const button = (name: string) => page.getByRole('button', { name, exact: true })
      const go = async (route: string, selector: string) => {
        await page.goto(route)
        await page.locator(selector).first().waitFor()
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      }
      async function snap(name: string) {
        await page.evaluate(async () => {
          await document.fonts.ready
          await Promise.all(
            [...document.images]
              .filter((img) => {
                const b = img.getBoundingClientRect()
                return b.width > 0 && b.height > 0 && b.top < innerHeight && b.bottom > 0
              })
              .map((img) => {
                img.loading = 'eager'
                return img.decode().catch(() => null)
              }),
          )
          await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
        })
        const result = await page.evaluate(() => {
          const visible = (el: Element) =>
            el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'
          const all = (selector: string) =>
            [...document.querySelectorAll<HTMLElement>(selector)].filter(visible)
          const box = (el: Element) => {
            const r = el.getBoundingClientRect()
            return {
              left: Math.round(r.left),
              top: Math.round(r.top),
              w: Math.round(r.width),
              h: Math.round(r.height),
              right: Math.round(r.right),
              bottom: Math.round(r.bottom),
            }
          }
          const failures: string[] = []
          const stage = document.querySelector('.stage')
          const body = stage?.firstElementChild
          if (!stage || !body) return { failures: ['no stage'] }
          const content = box(body)
          const view = box(stage)
          if (
            document.documentElement.scrollWidth > innerWidth + 1 ||
            stage.scrollWidth > stage.clientWidth + 1
          )
            failures.push('horizontal overflow')
          for (const el of all('.page-wide,.page-canvas')) {
            const rect = box(el)
            if (Math.abs(rect.w - view.w) > 2 || Math.abs(rect.left - view.left) > 2)
              failures.push('not fluid')
          }
          if (innerWidth >= 1440) {
            for (const sel of [
              '.rec-head',
              '.rec-bar',
              '.hub-heading',
              '.hub-actions',
              '.sf-top',
              '.sf-bar',
              '.ph-heading',
              '.at-toolbar',
            ]) {
              for (const bar of all(sel)) {
                const rects = [...bar.children]
                  .filter(visible)
                  .map(box)
                  .filter((b) => b.h && b.w)
                if (rects.some((b) => b.top >= Math.min(...rects.map((t) => t.bottom)) + 2))
                  failures.push(`wrapped ${sel}`)
              }
            }
            for (const el of all(
              '.ph-heading h2,.rec-head h1,.hub-heading h1,.sf-top h1,.at-toolbar h1,.dialog-head h2',
            )) {
              const text = document.createRange()
              text.selectNodeContents(el)
              const lines = [...text.getClientRects()].filter((r) => r.width && r.height)
              if (lines.some((r) => r.top >= Math.min(...lines.map((t) => t.bottom))))
                failures.push(`wrapped title ${el.textContent}`)
            }
            const panel = all('.ph-inputs')[0]
            if (panel && (box(panel).w > 560 || box(panel).w < 420))
              failures.push(`editor width ${box(panel).w}`)
            for (const el of all('.settings button.btn,.dialog-foot button.btn')) {
              if (box(el).w > 260) failures.push('stretched action')
            }
            if (all('.page-wide,.page-canvas').length && stage.scrollHeight > stage.clientHeight + 2)
              failures.push('outer page scroll')
          }
          for (const el of all('dialog[open]')) {
            const r = box(el)
            if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight)
              failures.push('dialog outside view')
            if (el.scrollWidth > el.clientWidth + 2) failures.push('dialog overflow')
            const foot = el.querySelector('.dialog-foot')
            if (
              foot &&
              (foot.querySelectorAll('.btn').length > 3 || foot.querySelectorAll('.btn-primary').length > 1)
            )
              failures.push('dialog actions')
          }
          const ids = all('[data-studio-node-id]').map((el) => el.dataset.studioNodeId)
          if (new Set(ids).size !== ids.length) failures.push('duplicate node id')
          if (all('details,summary').length) failures.push('forbidden markup')
          for (const el of all('img')) {
            if (el instanceof HTMLImageElement && el.complete && !el.naturalWidth)
              failures.push('broken photo')
          }
          const clip = all(
            '.sf-top,.sf-bar,.rec-head,.rec-bar,.ph-heading,.at-toolbar,.hub-heading,.dialog-head,.dialog-foot,.ph-inputs,.ab-line,.cast-grid-area,.pager-bar',
          )
          for (const el of clip)
            if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX !== 'auto')
              failures.push(`clipped ${el.className}`)
          return {
            content,
            view,
            failures,
            ids: ids.length,
            editor: all('.ph-inputs').map(box),
            modal: all('dialog[open]').map(box),
          }
        })
        metrics[name] = result
        for (const msg of result.failures) issues.push(`${name} ${msg}`)
        await page.screenshot({ path: path.join(root, `${tag}-${name}.png`), animations: 'disabled' })
      }
      try {
        await go('/studio/image', '.rec-entry')
        await snap('records')
        await page.locator('.rec-pics').first().click()
        await page.locator('.rec-hero img').waitFor()
        await snap('review')
        await page.keyboard.press('Escape')
        await go('/studio/image/new', '.ph-inputs')
        await page.waitForFunction(
          () => !!document.querySelector<HTMLTextAreaElement>('.ph-prompt-text')?.value,
        )
        await snap('create')
        await button('组图').click()
        await button('增加组数').click()
        await button('增加组数').click()
        await button('人像').click()
        await page.locator('.ph-shelf .slot-tile').first().waitFor()
        await snap('picker')
        await page.locator('.ph-shelf .slot-tile').filter({ hasText: '001 雪宁' }).first().click()
        await page.locator('.ph-figures img').first().waitFor()
        await snap('series')
        await go('/studio/image/people', '.rc-main')
        await snap('people')
        await page.locator('.rc-main').filter({ hasText: '雪宁' }).first().click()
        await expect(page.locator('#castBoard button')).toHaveCount(32)
        await snap('card')
        await go('/studio/image/poses', '.at-photo')
        await snap('poses')
        await go('/studio/image/poses/new', '#dsPins')
        await snap('pose-create')
        await go('/studio/image/outfits', '.at-photo')
        await snap('wear')
        await page.locator('.at-photo').first().click()
        await page.waitForURL(/outfits\//)
        await page.locator('main img').first().waitFor()
        await snap('wardrobe')
        await go('/studio/image/gallery', '.ab-cover')
        await snap('gallery')
        await page.locator('.ab-cover').filter({ hasText: '雪景逆光' }).first().click()
        await expect(page.locator('.ab-photos button')).toHaveCount(7)
        await snap('album')
        await go('/settings/mcp', '.code-box')
        await snap('mcp')
        await go('/admin/drive', '.settings .panel')
        await snap('drive')
      } finally {
        await writeFile(
          path.join(root, `${tag}.json`),
          JSON.stringify(
            { browser: browser.version(), width, height, theme, metrics, issues, errors },
            null,
            2,
          ),
        )
      }
      expect([...issues, ...errors]).toEqual([])
    })
  }
