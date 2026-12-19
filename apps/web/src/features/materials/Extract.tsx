import { type PointerEvent, useEffect, useRef, useState } from 'react'
import { Dialog } from '../../components/Dialog'
import { InputError } from '../../lib/api-client'
import { upload } from '../../lib/assets'
import { useAction } from '../../lib/queries'
import { asBlob, picture } from './card-io'
import { clothes } from './vision'

function plane(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new InputError('画布不可用')
  return ctx
}

type Layer = { image: ImageBitmap; alpha: CanvasRenderingContext2D; past: ImageData[] }
async function prepare(id: string): Promise<Layer> {
  const raw = await createImageBitmap(await picture(id))
  const k = Math.min(1, 2048 / Math.max(raw.width, raw.height))
  const image = await createImageBitmap(raw, {
    resizeWidth: Math.max(1, Math.round(raw.width * k)),
    resizeHeight: Math.max(1, Math.round(raw.height * k)),
  })
  raw.close()
  const alpha = plane(image.width, image.height)
  const mask = await clothes(image).catch(() => null)
  if (mask) {
    alpha.drawImage(mask, 0, 0, image.width, image.height)
    mask.close()
  }
  return { image, alpha, past: [] }
}
function redraw(layer: Layer, target: HTMLCanvasElement, compare: boolean) {
  const g = target.getContext('2d')
  if (!g) return
  const { image, alpha } = layer
  if (target.width !== image.width || target.height !== image.height) {
    target.width = image.width
    target.height = image.height
  }
  g.clearRect(0, 0, image.width, image.height)
  g.drawImage(image, 0, 0)
  g.globalCompositeOperation = 'destination-in'
  g.drawImage(alpha.canvas, 0, 0)
  if (compare) {
    g.globalCompositeOperation = 'destination-over'
    g.globalAlpha = 0.19
    g.drawImage(image, 0, 0)
    g.globalAlpha = 1
  }
  g.globalCompositeOperation = 'source-over'
}
function occupied(alpha: CanvasRenderingContext2D) {
  const { width, height } = alpha.canvas
  const { data } = alpha.getImageData(0, 0, width, height)
  let l = width,
    r = 0,
    t = height,
    b = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((data[(y * width + x) * 4 + 3] ?? 0) < 16) continue
      l = Math.min(l, x)
      r = Math.max(r, x)
      t = Math.min(t, y)
      b = Math.max(b, y)
    }
  }
  if (l >= r || t >= b) return
  return { x: l, y: t, w: r - l + 1, h: b - t + 1 }
}

type Props = { id: string; title: string; cancel: () => void; apply: (asset: string) => void }
export function Extract({ id, title, cancel, apply }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [layer, load] = useState<Layer>()
  const [brush, size] = useState(20)
  const [erase, set] = useState(false)
  const [compare, preview] = useState(true)
  const [state, status] = useState('正在识别衣物')
  const [steps, remember] = useState(0)
  const a = useAction()
  useEffect(() => {
    let keep = true
    let acquired: Layer | undefined
    void prepare(id)
      .then((result) => {
        if (!keep) {
          result.image.close()
          return
        }
        acquired = result
        load(result)
        status(occupied(result.alpha) ? '已提取' : '未识别到服装，可手动补选')
      })
      .catch(() => status('无法读取原图'))
    return () => {
      keep = false
      acquired?.image.close()
    }
  }, [id])
  useEffect(() => {
    if (layer && canvas.current) redraw(layer, canvas.current, compare)
  }, [layer, compare])
  function snapshot() {
    if (!layer) return
    const c = layer.alpha
    const keep = Math.max(2, Math.min(16, Math.floor(40e6 / (4 * c.canvas.width * c.canvas.height))))
    if (layer.past.length >= keep) layer.past.shift()
    layer.past.push(c.getImageData(0, 0, c.canvas.width, c.canvas.height))
    remember(layer.past.length)
  }
  function paint(e: PointerEvent<HTMLCanvasElement>, start = false) {
    if (!layer || !compare) return
    const node = e.currentTarget
    const rect = node.getBoundingClientRect()
    const scale = node.width / rect.width
    const x = (e.clientX - rect.left) * scale,
      y = (e.clientY - rect.top) * scale
    const g = layer.alpha
    if (start) {
      node.setPointerCapture(e.pointerId)
      snapshot()
      g.beginPath()
      g.moveTo(x, y)
    } else if (!node.hasPointerCapture(e.pointerId)) return
    g.globalCompositeOperation = erase ? 'destination-out' : 'source-over'
    g.lineWidth = brush * scale
    g.lineCap = 'round'
    g.lineTo(x + 0.001, y + 0.001)
    g.stroke()
    redraw(layer, node, compare)
    status('已调整')
  }
  function undo() {
    const prior = layer?.past.pop()
    if (!prior || !layer || !canvas.current) return
    layer.alpha.putImageData(prior, 0, 0)
    remember(layer.past.length)
    redraw(layer, canvas.current, compare)
  }
  function save() {
    if (!layer) return
    void a.run(async () => {
      const region = occupied(layer.alpha)
      if (!region) throw new InputError('尚未选中衣物')
      const out = plane(region.w, region.h)
      out.drawImage(layer.image, -region.x, -region.y)
      out.globalCompositeOperation = 'destination-in'
      out.drawImage(layer.alpha.canvas, -region.x, -region.y)
      const img = await upload(
        new File([await asBlob(out.canvas)], `${title || '穿搭'}.png`, { type: 'image/png' }),
        { purpose: 'material', kind: 'wear', parentId: id },
      )
      apply(img.id)
    })
  }
  return (
    <Dialog
      className="wide"
      title="提取穿搭"
      busy={a.busy}
      onClose={cancel}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={cancel} disabled={a.busy}>
            取消
          </button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={!layer || a.busy}>
            采用选区
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="line wrap">
          <div className="pm-chips">
            <button
              type="button"
              aria-pressed={compare && !erase}
              onClick={() => {
                set(false)
                preview(true)
              }}
            >
              补选
            </button>
            <button
              type="button"
              aria-pressed={compare && erase}
              onClick={() => {
                set(true)
                preview(true)
              }}
            >
              擦除
            </button>
            <button type="button" aria-pressed={!compare} onClick={() => preview(!compare)}>
              预览
            </button>
          </div>
          <label className="line">
            笔刷
            <input
              type="range"
              value={brush}
              onChange={(e) => size(Number(e.target.value))}
              min="2"
              max="100"
            />
            {brush}
          </label>
          <button type="button" disabled={!steps} className="btn btn-secondary btn-sm" onClick={undo}>
            撤销
          </button>
          <small className="muted" role="status">
            {state}
          </small>
        </div>
        <div className="mask-stage">
          <canvas
            aria-label="衣物选区"
            ref={canvas}
            onPointerDown={(e) => paint(e, true)}
            onPointerMove={(e) => paint(e)}
          />
        </div>
        {a.error && (
          <span role="alert" className="error">
            {a.error}
          </span>
        )}
      </div>
    </Dialog>
  )
}
