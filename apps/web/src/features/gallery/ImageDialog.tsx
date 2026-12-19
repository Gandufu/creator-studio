import { ArrowLeft, ArrowRight, Copy, Download } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useIdentity } from '../../app/Session'
import { copy } from '../../app/ui'
import { Dialog } from '../../components/Dialog'
import { Busy, Failure } from '../../components/State'
import { src } from '../../lib/assets'
import { selectNode } from '../../lib/selection-bridge'
import { num } from '../creation/types'
import { cloud, labels } from '../records/data'
import { caption, nodeId, useAlbum, useGalleryAction } from './data'

type Props = { albumId: string; photo: string; move: (id: string) => void; close: () => void }
export function ImageDialog({ albumId, photo, move, close }: Props) {
  const { role } = useIdentity()
  const canUse = role !== 'viewer'
  const query = useAlbum(albumId)
  const action = useGalleryAction()
  const [large, set] = useState(false)
  const album = query.data
  const n = album?.items.findIndex((i) => i.id === photo) ?? -1
  const item = album?.items[n]
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const target = album?.items[n + (e.key === 'ArrowRight' ? 1 : -1)]
        if (target) {
          e.preventDefault()
          move(target.id)
        }
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [n, move, album])
  useEffect(() => {
    if (canUse && item) selectNode(nodeId(item))
    return () => {
      if (canUse) selectNode()
    }
  }, [canUse, item])
  const text = item?.prompt || album?.originalText
  return (
    <Dialog
      title={album ? `${album.title} · ${n + 1} / ${album.total}` : '照片'}
      className="wide"
      onClose={close}
      busy={action.busy}
      footer={
        canUse && item ? (
          <>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={action.busy}
              onClick={() => action.reuse(albumId, 'composition', [photo])}
            >
              只取构图
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={action.busy}
              onClick={() => action.reuse(albumId, 'style', [photo])}
            >
              只取风格
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={action.busy}
              onClick={() => action.reuse(albumId, 'outfit', [photo])}
            >
              沿用搭配
            </button>
          </>
        ) : null
      }
    >
      {query.isPending ? (
        <Busy />
      ) : query.isError ? (
        <Failure error={query.error} retry={() => query.refetch()} />
      ) : item && album ? (
        <div className={`rec-detail${large ? ' rec-zoom' : ''}`}>
          <div className="rec-stage">
            <button
              type="button"
              aria-label={large ? '还原图片' : '放大图片'}
              className="rec-hero"
              onClick={() => set(!large)}
            >
              <img src={src(item.assetId, large ? undefined : 1280)} alt={caption(item)} />
            </button>
            <div className="line ab-slide">
              <button
                className="icon-btn"
                type="button"
                aria-label="上一张"
                disabled={!n}
                onClick={() => {
                  const prev = album.items[n - 1]
                  if (prev) move(prev.id)
                }}
              >
                <ArrowLeft size={17} />
              </button>
              {n + 1} / {album.total}
              <button
                className="icon-btn"
                type="button"
                aria-label="下一张"
                disabled={n + 1 >= album.total}
                onClick={() => {
                  const next = album.items[n + 1]
                  if (next) move(next.id)
                }}
              >
                <ArrowRight size={17} />
              </button>
            </div>
          </div>
          <aside key={item.id}>
            <div className="rec-flex">
              <h3>{caption(item)}</h3>
              <a className="line" href={`${src(item.assetId)}?download=true`} download>
                <Download size={14} />
                下载
              </a>
            </div>
            <p>
              {album.style} · {item.width} × {item.height}
              {item.driveState && ` · ${cloud[item.driveState]}`}
            </p>
            {album.sourceUrl && (
              <a target="_blank" href={album.sourceUrl} rel="noreferrer">
                原帖 ↗
              </a>
            )}
            {item.attribution && <p>{item.attribution}</p>}
            {album.source === 'import' && (
              <p>
                <small>
                  使用范围 ·{' '}
                  {({ owned: '自有', licensed: '已获许可', restricted: '受限' } as Record<string, string>)[
                    item.rights
                  ] ?? '待核对'}
                </small>
              </p>
            )}
            {!!item.bindings.length && (
              <div className="rec-refs">
                {item.bindings.map((b) => (
                  <span key={b.actorSlot + b.kind}>
                    {b.assetId && <img src={src(b.assetId, 256)} alt="" />} {labels[b.kind]} {num(b.number)} ·{' '}
                    {b.name}
                  </span>
                ))}
              </div>
            )}
            {text && (
              <>
                <div className="rec-flex">
                  <h3>{item.prompt ? '本张提示词' : '原文'}</h3>
                  <button type="button" className="line" onClick={() => copy(text)}>
                    <Copy size={13} />
                    复制
                  </button>
                </div>
                <p className="rec-prompt">{text}</p>
              </>
            )}
            {album.sourceGroupId && (
              <Link to={`/studio/image?group=${album.sourceGroupId}&shot=${item.shotId}&v=${item.versionId}`}>
                查看创作记录
              </Link>
            )}
            {action.error && (
              <p className="error" role="alert">
                {action.error}
              </p>
            )}
          </aside>
        </div>
      ) : (
        <span>找不到照片</span>
      )}
    </Dialog>
  )
}
