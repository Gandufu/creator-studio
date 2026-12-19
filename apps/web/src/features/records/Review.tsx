import { Copy, Download, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'

import { useIdentity } from '../../app/Session'
import { copy, notify } from '../../app/ui'
import { Dialog } from '../../components/Dialog'
import { Busy, Failure } from '../../components/State'
import { api, request } from '../../lib/api-client'
import { imageTypes, src, upload } from '../../lib/assets'
import { selectNode } from '../../lib/selection-bridge'
import { num, two } from '../creation/types'
import { cropStyle } from '../materials/data'
import {
  cloud,
  failureReason,
  type Group,
  labels,
  names,
  type Photo,
  phases,
  useGroup,
  useReview,
  type Version,
  when,
} from './data'
import { Trace } from './Queries'
import './review.css'

type Props = {
  editHere?: (group: number, shot: number) => void
  id: string
  shot?: string | null
  version?: string | null
  move: (shot: string, v?: string) => void
  close: () => void
}

export function Review({ id, shot, version, move, close, editHere }: Props) {
  const user = useIdentity()
  const viewer = user.role === 'viewer'
  const query = useGroup(id)
  const action = useReview(close)
  const row = query.data
  const [zoom, expand] = useState(false)
  const [style, rename] = useState<string>()
  const [trace, showTrace] = useState(false)
  const [expanded, expandBrief] = useState(false)
  const film = useRef<HTMLDivElement>(null)
  const key = `studio.photo.${user.workspaceId}.${user.userId}.${id}`
  const selected = shot || sessionStorage.getItem(key)
  const current = row?.shots.find((s) => s.id === selected) ?? row?.shots[0]
  const index = current ? current.shotNo - 1 : 0
  const history = row?.versions.filter((v) => current && v.shotId === current.id) ?? []
  const node =
    history.find((v) => v.id === version) ?? history.find((v) => v.id === current?.target?.id) ?? history[0]
  const [draft, write] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!current) return
    sessionStorage.setItem(key, current.id)
    const item = film.current?.querySelector('button[aria-pressed="true"]')
    item?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    if (node && !viewer) selectNode(`image:${node.id}:output-main`, node.taskId)
    return () => {
      if (!viewer) selectNode()
    }
  }, [key, current, node, viewer])
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (
        !row ||
        trace ||
        e.defaultPrevented ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      )
        return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const next = row.shots[index + (e.key === 'ArrowLeft' ? -1 : 1)]
        if (next) {
          e.preventDefault()
          move(next.id)
        }
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [row, index, move, trace])

  const footer = row && (
    <>
      <span className="rec-foot">
        {row.source === 'ai' ? 'AI' : row.author} · {when(row.createdAt)}　
        <span className="rec-status" data-state={row.reviewState}>
          {names[row.reviewState]}
        </span>
      </span>
      {!viewer && row.reviewState === 'pending' && (
        <>
          <button
            className="btn btn-secondary"
            type="button"
            disabled={action.busy}
            onClick={() => action.decide(row, 'cancel')}
          >
            取消审核
          </button>
          <button
            className="btn btn-primary"
            type="button"
            title={row.blockedReason ?? '通过入库'}
            disabled={!row.ready || action.busy}
            onClick={() => action.decide(row, 'approve', style)}
          >
            通过入库
          </button>
        </>
      )}
      {!viewer && row.reviewState === 'cancelled' && (
        <button
          type="button"
          className="btn btn-primary"
          disabled={action.busy}
          onClick={() => action.decide(row, 'restore')}
        >
          恢复审核
        </button>
      )}
      {row.albumId && (
        <Link className="btn btn-primary" to={`/studio/image/gallery/${row.albumId}`}>
          查看成品
        </Link>
      )}
    </>
  )
  return (
    <Dialog
      title={row?.title ?? '作品详情'}
      className="wide"
      busy={action.busy}
      onClose={close}
      footer={footer}
    >
      {query.isPending ? (
        <Busy />
      ) : query.isError ? (
        <Failure error={query.error} retry={() => query.refetch()} />
      ) : row && current ? (
        <div className={`rec-detail${zoom ? ' rec-zoom' : ''}`}>
          <div className="rec-stage">
            <button
              type="button"
              className="rec-hero"
              data-studio-node-id={node && !editHere ? `image:${node.id}:output-main` : undefined}
              disabled={!node?.assetId}
              aria-label={zoom ? '还原图片' : '放大图片'}
              onClick={() => expand((x) => !x)}
            >
              {node?.assetId ? (
                <img src={src(node.assetId, zoom ? undefined : 1280)} alt={row.title} />
              ) : (
                <span className="muted">{phases[node?.state ?? 'draft']}</span>
              )}
            </button>
            <div ref={film} className="rec-thumbs">
              {row.shots.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={x.id === current.id}
                  aria-label={`第 ${x.shotNo} 张`}
                  data-noted={!!x.commentCount}
                  onClick={() => move(x.id)}
                >
                  {x.selected?.assetId ? <img alt="" src={src(x.selected.assetId, 256)} /> : two(x.shotNo)}
                </button>
              ))}
            </div>
          </div>
          <aside key={current.id}>
            <div className="rec-flex">
              <h3>
                第 {two(current.shotNo)} / {row.total} 张
              </h3>
              <small>
                {node?.origin === 'mock'
                  ? '测试样片'
                  : node?.engine || node?.model || phases[node?.state ?? 'draft']}
              </small>
              {node?.assetId && (
                <a className="line" href={`${src(node.assetId)}?download=true`} download>
                  <Download size={13} />
                  下载
                </a>
              )}
            </div>
            <Versions
              row={row}
              photo={current}
              version={node}
              versions={history}
              move={move}
              editHere={editHere}
              editable={!viewer && row.reviewState === 'pending'}
              action={action}
              show={() => showTrace(true)}
            />
            {action.error && (
              <p className="error" role="alert">
                {action.error}
              </p>
            )}
            {(node?.instruction || row.instruction) && (
              <>
                <div className="rec-flex">
                  <h4>创作要求</h4>
                  {(node?.instruction || row.instruction).length > 90 && (
                    <button className="rec-less" type="button" onClick={() => expandBrief(!expanded)}>
                      {expanded ? '收起' : '展开'}
                    </button>
                  )}
                </div>
                <p className={expanded ? '' : 'rec-brief'}>{node?.instruction || row.instruction}</p>
              </>
            )}
            {node && (
              <>
                <div className="rec-refs">
                  {node.inputs.map((i) => {
                    const binding = node.bindings.find(
                      (b) =>
                        b.actorSlot === i.actorSlot &&
                        (b.kind === i.purpose || (i.purpose === 'style' && b.kind === 'template')),
                    )
                    return (
                      <span key={i.position} title={i.label}>
                        <img
                          alt={i.label}
                          style={cropStyle(i.crop)}
                          src={src(i.assetId, i.crop ? 1280 : 256, row.taskId)}
                        />
                        图 {i.position}　
                        {row.people === 2 && i.actorSlot ? (i.actorSlot === 1 ? '左' : '右') : ''}
                        {labels[binding?.kind ?? i.purpose]} {binding?.number ? num(binding.number) : ''}
                      </span>
                    )
                  })}
                </div>
                <div className="rec-flex">
                  <h3>本张提示词</h3>
                  <button type="button" className="line" onClick={() => copy(node.finalPrompt)}>
                    <Copy size={13} /> 复制
                  </button>
                </div>
                <p
                  className="rec-prompt"
                  data-studio-node-id={editHere ? undefined : `image:${node.id}:prompt-final`}
                  onPointerDown={() => {
                    if (!viewer) selectNode(`image:${node.id}:prompt-final`, row.taskId)
                  }}
                >
                  {node.finalPrompt}
                </p>
                <div className="rec-flex">
                  <h3>评论</h3>
                  <small>{node.comments.length}</small>
                </div>
                {node.comments.map((n) => (
                  <p className="rec-comment" key={n.id}>
                    {n.body}{' '}
                    <small>
                      {n.author} · {when(n.createdAt)}
                    </small>
                  </p>
                ))}
                {!viewer && (
                  <form
                    className="rec-add"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const text = draft[node.id]?.trim()
                      if (!text) return
                      void action.run(async () => {
                        await request(
                          api.POST('/api/v1/image/versions/{version_id}/comments', {
                            params: { path: { version_id: node.id } },
                            body: { body: text },
                          }),
                        )
                        write((prev) => ({ ...prev, [node.id]: '' }))
                        await action.refresh()
                        notify('评论已保存')
                      })
                    }}
                  >
                    <input
                      type="text"
                      className="input"
                      aria-label="本张评论"
                      placeholder="喜欢哪里，或下次想改什么"
                      maxLength={500}
                      value={draft[node.id] ?? ''}
                      onChange={(e) => write({ ...draft, [node.id]: e.target.value })}
                    />
                    <button
                      type="submit"
                      className="btn btn-secondary"
                      disabled={action.busy || !draft[node.id]?.trim()}
                    >
                      保存
                    </button>
                  </form>
                )}
                {trace && <Trace item={node} close={() => showTrace(false)} refresh={action.refresh} />}
              </>
            )}
            {row.reviewState === 'pending' && !viewer && row.ready && (
              <label className="field rec-style">
                入库风格
                <input
                  className="input"
                  placeholder="未分风格"
                  value={style ?? row.style}
                  maxLength={80}
                  onChange={(e) => rename(e.target.value)}
                />
              </label>
            )}
            {row.blockedReason && (
              <p>
                <small>{row.blockedReason}</small>
              </p>
            )}
          </aside>
        </div>
      ) : null}
    </Dialog>
  )
}

function Versions({
  row,
  photo,
  version: v,
  versions,
  move,
  action,
  editable,
  editHere,
  show,
}: {
  row: Group
  photo: Photo
  version?: Version
  versions: Version[]
  move: Props['move']
  action: ReturnType<typeof useReview>
  editable: boolean
  editHere?: Props['editHere']
  show: () => void
}) {
  const file = useRef<HTMLInputElement>(null)
  const inProgress = ['unknown', 'running', 'queued', 'planned'].includes(photo.target?.state ?? '')
  const pick = () =>
    action.run(async () => {
      if (!v) return
      await request(
        api.POST('/api/v1/image/shots/{shot_id}/select', {
          params: { path: { shot_id: photo.id }, header: { 'If-Match': row.revision } },
          body: { versionId: v.id },
        }),
      )
      await action.refresh()
      move(photo.id, v.id)
    })
  function submit(image: File) {
    void action.run(async () => {
      const asset = await upload(image, { purpose: 'return', returnVersionId: v?.id })
      const result = await request(
        api.POST('/api/v1/image/shots/{shot_id}/upload', {
          params: {
            path: { shot_id: photo.id },
            header: { 'If-Match': row.revision, 'Idempotency-Key': crypto.randomUUID() },
          },
          body: { assetId: asset.id, basedOn: v?.id },
        }),
      )
      await action.refresh()
      move(photo.id, result.data.id)
      notify(result.data.late ? '已存入历史版本' : '已回传')
    })
  }
  return (
    <>
      <div className="rec-tools">
        {versions.length > 1 && v && (
          <select
            className="select"
            value={v.id}
            onChange={(e) => move(photo.id, e.target.value)}
            aria-label="照片版本"
          >
            {versions.map((item) => (
              <option key={item.id} value={item.id}>
                V{item.versionNo} ·{' '}
                {item.id === photo.selected?.id ? '已采用' : item.late ? '历史' : phases[item.state]}
              </option>
            ))}
          </select>
        )}
        {v && (
          <button type="button" onClick={show}>
            调用详情
          </button>
        )}
        {editable &&
          (editHere ? (
            <button type="button" onClick={() => editHere(row.groupNo, photo.shotNo)}>
              编辑搭配
            </button>
          ) : (
            <Link to={`/studio/image/tasks/${row.taskId}?group=${row.groupNo}&shot=${photo.shotNo}`}>
              编辑搭配
            </Link>
          ))}
        {editable && !inProgress && (
          <>
            <button type="button" disabled={action.busy} onClick={() => file.current?.click()}>
              <Upload size={13} />
              回传
            </button>
            <input
              type="file"
              hidden
              ref={file}
              aria-label="回传照片"
              accept={imageTypes}
              onChange={(e) => {
                const image = e.target.files?.[0]
                e.target.value = ''
                if (image) submit(image)
              }}
            />
            {v?.state === 'succeeded' && v.id !== photo.selected?.id && v.origin !== 'mock' && (
              <button type="button" disabled={action.busy} onClick={pick}>
                采用本版
              </button>
            )}
          </>
        )}
        {v?.transfer && <Link to={`/admin/drive?asset=${v.assetId}`}>{cloud[v.transfer.state]}</Link>}
      </div>
      {v?.errorCode && <p className="error">{failureReason(v.errorCode)}</p>}
    </>
  )
}
