import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useIdentity } from '../../app/Session'
import { notify } from '../../app/ui'
import { Dialog } from '../../components/Dialog'
import { Pager } from '../../components/Pager'
import { Busy, Empty, Failure } from '../../components/State'
import { api, request } from '../../lib/api-client'
import { src } from '../../lib/assets'
import { num } from '../creation/types'
import { chooseView, createFrom, useLibrary } from '../materials/data'
import { type Album, useGalleryAction } from './data'
export function SaveTemplate({ album, close }: { album: Album; close: () => void }) {
  const action = useGalleryAction()
  return (
    <Dialog
      title="存为风格模板"
      busy={action.busy}
      onClose={close}
      footer={
        <button type="submit" form="save-template" className="btn btn-primary" disabled={action.busy}>
          保存
        </button>
      }
    >
      <form
        id="save-template"
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          const name = String(new FormData(e.currentTarget).get('name')).trim()
          void action.run(async () => {
            const saved = await request(
              api.POST('/api/v1/image/albums/{album_id}/template', {
                params: { path: { album_id: album.id } },
                body: { name },
              }),
            )
            await action.refresh()
            close()
            notify(`已存为模板 ${num(saved.data.number)}`)
          })
        }}
      >
        <label className="field">
          模板名称
          <input
            className="input"
            name="name"
            required
            maxLength={96}
            defaultValue={album.style || album.title}
          />
        </label>
        {action.error && (
          <span className="error" role="alert">
            {action.error}
          </span>
        )}
      </form>
    </Dialog>
  )
}
export function TemplateList({ close }: { close: () => void }) {
  const [q, search] = useState('')
  const [page, go] = useState(1)
  const [pageSize, resize] = useState(12)
  const list = useLibrary({ q, page, pageSize, kind: 'template' })
  const action = useGalleryAction()
  const nav = useNavigate()
  const editable = useIdentity().role !== 'viewer'
  return (
    <Dialog title="风格模板" className="wide" onClose={close} busy={action.busy}>
      <div className="stack">
        <input
          type="search"
          aria-label="搜索模板"
          placeholder="搜索名称或编号"
          className="input"
          value={q}
          onChange={(e) => {
            go(1)
            search(e.target.value)
          }}
        />
        {list.isPending ? (
          <Busy />
        ) : list.isError ? (
          <Failure error={list.error} retry={() => list.refetch()} />
        ) : list.data.items.length ? (
          <div className="ab-templates">
            {list.data.items.map(({ material }) => {
              const chosen = chooseView(material)
              return (
                chosen && (
                  <button
                    className="ab-template"
                    type="button"
                    key={material.materialId}
                    disabled={action.busy || !editable}
                    onClick={() => action.run(async () => nav(await createFrom(material, chosen)))}
                  >
                    <img alt={material.name} src={src(chosen.assetId, 640)} />
                    <b>
                      {num(material.number)} · {material.name}
                    </b>
                    <small className="muted">{material.views.length} 张 · 引用风格</small>
                  </button>
                )
              )
            })}
          </div>
        ) : (
          <Empty text="暂无风格模板" />
        )}
        {action.error && (
          <span className="error" role="alert">
            {action.error}
          </span>
        )}
        <Pager
          page={page}
          size={pageSize}
          total={list.data?.total ?? 0}
          onChange={(n, s) => {
            go(n)
            resize(s)
          }}
        />
      </div>
    </Dialog>
  )
}
