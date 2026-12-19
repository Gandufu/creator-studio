import { useState } from 'react'
import { Dialog } from '../../components/Dialog'
import type { Model } from '../../lib/api-client'
import { src } from '../../lib/assets'
import { cellCrop, coordinateStyle } from './board'
import { cropStyle, type Slot } from './data'

export function CropDialog({
  item,
  close,
  save,
}: {
  item: Slot
  close: () => void
  save: (crop: Model['Crop'] | null) => void
}) {
  const [bounds, set] = useState<Model['Crop']>(item.crop ?? [0.15, 0.1, 0.7, 0.55])
  const [x, y, w, h] = bounds
  const change = (n: number, value: number) => {
    const next: Model['Crop'] = [x, y, w, h]
    next[n] = value
    next[0] = Math.min(1 - next[2], next[0])
    next[1] = Math.min(1 - next[3], next[1])
    set(next)
  }
  return (
    <Dialog
      title="调整取景"
      className="wide"
      onClose={close}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={() => save(null)}>
            使用原图
          </button>
          <button type="button" className="btn btn-primary" onClick={() => save(bounds)}>
            应用取景
          </button>
        </>
      }
    >
      <div className="crop-layout">
        <div className="crop-window">
          <img src={src(item.assetId, 1280)} draggable={false} alt="原图" />
          <button
            type="button"
            className="crop-box"
            aria-label="拖动取景框"
            style={coordinateStyle(bounds)}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
              const rect = e.currentTarget.parentElement?.getBoundingClientRect()
              if (rect)
                set([
                  Math.max(0, Math.min(1 - w, (e.clientX - rect.left) / rect.width - w / 2)),
                  Math.max(0, Math.min(1 - h, (e.clientY - rect.top) / rect.height - h / 2)),
                  w,
                  h,
                ])
            }}
          />
        </div>
        <aside className="stack">
          <img
            className="portrait crop-preview"
            alt="取景预览"
            style={cropStyle(bounds)}
            src={src(item.assetId, 1280)}
          />
          {['左右', '上下', '宽度', '高度'].map((label, n) => (
            <label key={label} className="line">
              {label}
              <input
                type="range"
                className="fill"
                min={n < 2 ? 0 : 0.02}
                max={n === 0 ? 1 - w : n === 1 ? 1 - h : 1}
                step={0.001}
                value={bounds[n]}
                onChange={(e) => change(n, Number(e.target.value))}
              />
            </label>
          ))}
        </aside>
      </div>
    </Dialog>
  )
}

export function BoardCut({
  assetId,
  close,
  save,
}: {
  assetId: string
  close: () => void
  save: (s: Slot[]) => void
}) {
  const [columns, set] = useState(8)
  const rows = 32 / columns
  return (
    <Dialog
      className="wide"
      title="整板切片"
      onClose={close}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={close}>
            取消
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              save(
                Array.from({ length: 32 }, (_, i) => ({
                  slot: i + 1,
                  assetId,
                  crop: cellCrop(i, columns, rows),
                  cover: i === 5,
                  primary: i === 5,
                })),
              )
            }
          >
            切片
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="pm-chips">
          {[8, 4].map((v) => (
            <button key={v} type="button" onClick={() => set(v)} aria-pressed={v === columns}>
              {v} 列 × {32 / v} 行
            </button>
          ))}
        </div>
        <div className="crop-window">
          <img alt="角色整板" src={src(assetId, 1280)} />
          {Array.from({ length: 32 }, (_, i) => i + 1).map((n) => (
            <span key={n} className="cut-box" style={coordinateStyle(cellCrop(n - 1, columns, rows))}>
              {n}
            </span>
          ))}
        </div>
      </div>
    </Dialog>
  )
}
