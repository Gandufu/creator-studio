import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { copy } from '../../app/ui'
import { Dialog } from '../../components/Dialog'
import { Pager } from '../../components/Pager'
import { Busy, Empty, Failure } from '../../components/State'
import { api, type Model, request } from '../../lib/api-client'
import { src } from '../../lib/assets'
import type { Kind } from '../creation/types'
import { cropStyle, type Edit, editable, type Item, type Photo, type Slot, useItem } from './data'
import { Fields, fromForm } from './Features'

export function TagsDialog({
  kind,
  draft,
  close,
  save,
}: {
  kind: Kind
  draft: Edit
  close: () => void
  save: (s: Edit) => void
}) {
  return (
    <Dialog
      title={kind === 'person' ? '分组与特征' : '素材标签'}
      onClose={close}
      footer={
        <button type="submit" form="feature-fields" className="btn btn-primary">
          应用
        </button>
      }
    >
      <form
        id="feature-fields"
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          save(fromForm(kind, new FormData(e.currentTarget), draft))
        }}
      >
        <Fields kind={kind} draft={draft} />
      </form>
    </Dialog>
  )
}
export function SlotPrompt({
  title,
  initial,
  text,
  save,
  close,
}: {
  title: string
  initial?: string
  text: string
  save: (text: string) => void
  close: () => void
}) {
  const [value, set] = useState(initial || text)
  return (
    <Dialog
      title={`${title} · 角色设定`}
      onClose={close}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={() => set(text)}>
            重置
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => copy(value)}>
            复制
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!value.trim()}
            onClick={() => save(value === text ? '' : value)}
          >
            应用
          </button>
        </>
      }
    >
      <textarea
        className="textarea slot-prompt"
        rows={12}
        maxLength={12000}
        aria-label="本格提示词内容"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </Dialog>
  )
}
export function History({
  item,
  close,
  choose,
  slot,
}: {
  item: Item
  close: () => void
  choose: (photo: Slot) => void
  slot: number
}) {
  const [f, pick] = useState<Model['Revision']>()
  const [page, go] = useState({ page: 1, pageSize: 12 })
  const history = useQuery({
    queryKey: ['materials', 'history', item.materialId, page],
    queryFn: () =>
      request(
        api.GET('/api/v1/image/materials/{material_id}/revisions', {
          params: { path: { material_id: item.materialId }, query: page },
        }),
      ),
  })
  const record = useItem(item.materialId, f?.id)
  const photo: Photo | undefined = record.data?.views.find((v) => v.slot === slot)
  return (
    <Dialog
      title={`${item.name} · 第 ${slot} 格历史`}
      onClose={close}
      footer={
        <button
          type="button"
          disabled={!photo || !f}
          className="btn btn-primary"
          onClick={() => {
            if (photo) choose(editable(photo))
          }}
        >
          恢复本格
        </button>
      }
    >
      <div className="stack">
        {history.isPending ? (
          <Busy />
        ) : history.isError ? (
          <Failure error={history.error} />
        ) : (
          <>
            <div className="pm-chips">
              {history.data.data.map((row) => (
                <button
                  type="button"
                  key={row.id}
                  title={new Date(row.createdAt).toLocaleString()}
                  aria-pressed={(f?.id ?? item.revisionId) === row.id}
                  onClick={() => pick(row)}
                >
                  v{row.revision} · {row.name}
                </button>
              ))}
            </div>
            {(history.data.meta.total ?? 0) > 12 && (
              <Pager
                {...{ page: page.page, size: page.pageSize }}
                total={history.data.meta.total ?? 0}
                onChange={(p, n) => go({ page: p, pageSize: n })}
              />
            )}
          </>
        )}
        {record.isPending ? (
          <Busy />
        ) : record.isError ? (
          <Failure error={record.error} />
        ) : photo ? (
          <img
            className="history-shot"
            alt={photo.label}
            style={cropStyle(photo.crop)}
            src={src(photo.assetId, 1280)}
          />
        ) : (
          <Empty text="该版本未填此格" />
        )}
      </div>
    </Dialog>
  )
}

export function ConfirmBase({
  draft,
  accept,
  close,
}: {
  draft: Edit
  accept: () => void
  close: () => void
}) {
  return (
    <Dialog
      title="确认四格"
      className="wide"
      onClose={close}
      footer={
        <button type="button" className="btn btn-primary" onClick={accept}>
          确认一致
        </button>
      }
    >
      <div className="basis-review">
        {[1, 6, 7, 8].map((n) => {
          const view = draft.views.find((v) => v.slot === n)
          return view ? (
            <div key={view.slot}>
              <img src={src(view.assetId, 1280)} style={cropStyle(view.crop)} alt={view.label} />
              {view.label}
            </div>
          ) : null
        })}
      </div>
    </Dialog>
  )
}
