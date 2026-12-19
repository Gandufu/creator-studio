import { ArrowLeft, ArrowRight, Download, ZoomIn, ZoomOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { src } from '../lib/assets'
import { Dialog } from './Dialog'
import './viewer.css'
export type Photo = { id: string; label: string; taskId?: string }
export function Viewer({
  items,
  index,
  set,
  close,
}: {
  items: Photo[]
  index: number
  set: (n: number) => void
  close: () => void
}) {
  const [natural, zoom] = useState(false)
  const photo = items[index]
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && index > 0) set(index - 1)
      else if (e.key === 'ArrowRight' && index < items.length - 1) set(index + 1)
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [set, items.length, index])
  if (!photo) return null
  const url = src(photo.id, undefined, photo.taskId)
  return (
    <Dialog
      title={`${photo.label}   ${index + 1} / ${items.length}`}
      onClose={close}
      className="photo-viewer"
    >
      <button
        type="button"
        title={natural ? '适应窗口' : '查看原图'}
        className={`view-stage${natural ? ' natural' : ''}`}
        onClick={() => zoom(!natural)}
      >
        <img src={url} alt={photo.label} />
      </button>
      <div className="view-tools">
        <button
          type="button"
          aria-label="上一张"
          className="icon-btn"
          disabled={index === 0}
          onClick={() => set(index - 1)}
        >
          <ArrowLeft size={18} />
        </button>
        <button
          type="button"
          aria-label={natural ? '适应窗口' : '放大'}
          className="icon-btn"
          onClick={() => zoom(!natural)}
        >
          {natural ? <ZoomOut size={18} /> : <ZoomIn size={18} />}
        </button>
        <a
          className="icon-btn"
          href={`${url}${url.includes('?') ? '&' : '?'}download=true`}
          download
          aria-label="下载原图"
        >
          <Download size={18} />
        </a>
        <button
          type="button"
          aria-label="下一张"
          className="icon-btn"
          disabled={index === items.length - 1}
          onClick={() => set(index + 1)}
        >
          <ArrowRight size={18} />
        </button>
      </div>
    </Dialog>
  )
}
