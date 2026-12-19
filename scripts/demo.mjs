/** Opt-in seed for the isolated acceptance environment. The shipped app is independent of the prototype. */

import { execFileSync, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

if (process.env.ENABLE_MOCK_PROVIDERS !== 'true' || (process.env.APP_MODE || 'local') !== 'local')
  throw Error('示例仅可导入独立的本机测试环境')

const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  await page.route(/^https?:/, (route) => route.abort())
  await page.goto(new URL('../prototype/index.html?route=img-chars', import.meta.url).href)
  await page.waitForSelector('.rc-grid')
  const dataset = await page.evaluate(() => {
    const cs = window.CS
    const materials = []
    const faces = cs.creator.items('person')
    const format = (v) => (typeof v === 'string' && v.length ? v : undefined)
    const list = (x) => (Array.isArray(x) ? x : x ? [x] : [])
    const features = (x) =>
      Object.fromEntries(
        Object.entries(x)
          .filter(([, value]) => list(value).length)
          .map(([key, value]) => [key, list(value)]),
      )
    for (const c of faces) {
      const r = cs.continuity.identityRefs(c)
      const p = cs.actor.profile(c)
      const sources = Object.entries(c.slices)
      const views = sources.map(([key, img]) => {
        const primary = img === r[0]?.img
        const auxiliary = r.slice(1).some((x) => x.img === img)
        const n = Number(key) + 1
        const crop =
          c.id === 'snow'
            ? { 7: [0.47, 0.21, 0.4, 0.26], 9: [0.3, 0.375, 0.31, 0.21] }[n]
            : c.id === 'cast-book' && primary
              ? [0.31, 0.32, 0.45, 0.3]
              : undefined
        return { slot: n, img, crop, primary, auxiliary, cover: img === (c.cover || r[0]?.img) }
      })
      materials.push({
        id: c.id,
        kind: 'person',
        name: c.name,
        number: Number(cs.creator.code('person', c.id)),
        views,
        features: features({
          group: p.groups,
          category: p.nature,
          gender: p.gender,
          age: p.age,
          face: p.face,
          build: p.build,
          feature: p.marks,
        }),
        traits: (c.fixedTraits || []).join('、'),
        sourceUrl: format(c.sourceUrl),
      })
    }
    const bank = cs.wirePlan.catalog(cs.wirePlan.create())
    const names = {
      动作: 'motion',
      道具: 'prop',
      景别: 'framing',
      风格: 'style',
      年代: 'era',
      形制: 'cut',
      面料: 'fabric',
      颜色: 'color',
    }
    for (const kind of ['pose', 'wear']) {
      for (const r of cs.atlas.records(kind, bank)) {
        if (!r.archived || (kind === 'pose' && !cs.poses.isPose({ kind, asset: r.id }))) continue
        const main = cs.atlas.preferred(r, r.files)
        const views = r.files.map((f, i) => ({
          slot: i + 1,
          img: f.img,
          label: f.angle,
          angle: f.angle,
          channel: { 白模: 'mannequin', 骨架: 'skeleton', 深度: 'depth' }[f.channel] || 'photo',
          primary: f === main,
          cover: f === main,
        }))
        const tags = {}
        for (const [label, values] of Object.entries(r.facets)) if (names[label]) tags[names[label]] = values
        materials.push({
          kind,
          id: r.id,
          name: r.name,
          views,
          features: features(tags),
          number: Number(cs.creator.code(kind, r.id)),
        })
      }
    }
    cs.albums.seed()
    const posts = cs.shelf
      .posts()
      .filter((p) => p.media.length)
      .map((p) => ({
        id: p.id,
        title: p.title,
        author: p.author,
        style: cs.shelf.styleOf(p),
        subject: p.category,
        originalText: p.text ?? p.originalText,
        sourceUrl: format(p.sourceUrl),
        media: p.media
          .filter((m) => m.img)
          .map((m) => ({ img: m.img, label: m.label, bindings: cs.albums.bindings(p, m) })),
      }))
    for (const p of posts.filter((p) => p.id.startsWith('x-') || p.id === 'snow-post')) {
      materials.push({
        id: p.id,
        number: Number(cs.creator.code('template', p.id)),
        kind: 'template',
        name: p.title,
        views: p.media.map((x, i) => ({ slot: i + 1, img: x.img, label: x.label })),
        features: { style: [p.style] },
        sourceUrl: p.sourceUrl,
      })
    }
    return { materials, posts }
  })
  if (process.argv.includes('--serve')) {
    await browser.close()
    const child = spawn('uv', ['run', '--frozen', 'python', '-m', 'tests.ui_server'], {
      cwd: fileURLToPath(new URL('../apps/api', import.meta.url)),
      stdio: ['pipe', 'inherit', 'inherit'],
    })
    child.stdin.end(JSON.stringify(dataset))
    const stop = () => {
      if (child.exitCode === null) child.kill('SIGTERM')
    }
    process.on('SIGTERM', stop)
    const code = await new Promise((done, fail) => {
      child.once('error', fail)
      child.once('exit', (code, signal) => done(signal === 'SIGTERM' ? 0 : code))
    })
    process.removeListener('SIGTERM', stop)
    process.exitCode = code ?? 1
  } else {
    const output = execFileSync(
      'uv',
      ['run', '--frozen', 'python', '-m', 'tests.seed_workspace', ...process.argv.slice(2)],
      {
        cwd: fileURLToPath(new URL('../apps/api', import.meta.url)),
        input: JSON.stringify(dataset),
        encoding: 'utf8',
      },
    )
    console.log(output.trim())
  }
} finally {
  await browser.close()
}
