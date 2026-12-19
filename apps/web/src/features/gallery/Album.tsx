import { type CSSProperties, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { useIdentity } from '../../app/Session'
import { notify } from '../../app/ui'
import { Pager } from '../../components/Pager'
import { Busy, Failure } from '../../components/State'
import { selectNode } from '../../lib/selection-bridge'
import { num } from '../creation/types'
import { home } from '../materials/data'
import { cloud } from '../records/data'
import { label, locationOf, nodeId, type Photo, source, useAlbum, useGalleryAction } from './data'
import { ImageDialog } from './ImageDialog'
import { Avatar, Tile } from './Mosaic'
import { EditAlbum } from './Organize'
import { SaveTemplate } from './Templates'
import './gallery.css'

export function AlbumPage() {
  const { id = '' } = useParams()
  const [params, update] = useSearchParams()
  const go = useNavigate()
  const query = useAlbum(id)
  const [edit, show] = useState(false)
  const [template, save] = useState(false)
  const [picking, select] = useState(false)
  const [chosen, pick] = useState<string[]>([])
  const [page, setPage] = useState(1)
  const [size, change] = useState(12)
  const [large, scale] = useState(false)
  const [wear, filter] = useState('')
  const editable = useIdentity().role !== 'viewer'
  const action = useGalleryAction()
  const photo = params.get('photo')
  const move = (value?: string) => {
    const copy = new URLSearchParams(params)
    if (value) copy.set('photo', value)
    else copy.delete('photo')
    update(copy, { replace: true })
  }
  if (query.isPending) return <Busy />
  if (query.isError) return <Failure error={query.error} retry={() => query.refetch()} />
  const row = query.data
  const match = (id: string) =>
    row.items.filter((i) => !id || i.bindings.some((b) => b.kind === 'wear' && b.materialId === id))
  const items = match(wear)
  const shown = items.slice((page - 1) * size, page * size)
  const small = !large && shown.length <= 4
  const fit = !large && shown.length > 4 && shown.length <= 8
  function open(photo: Photo) {
    if (picking) {
      if (chosen.length >= 100 && !chosen.includes(photo.id)) return notify('单次最多选择 100 张')
      pick((old) => (old.includes(photo.id) ? old.filter((i) => i !== photo.id) : [...old, photo.id]))
      if (editable) selectNode(nodeId(photo))
    } else move(photo.id)
  }
  function reuse(ids?: string[]) {
    if ((ids?.length ?? row.total) > 12) {
      notify('请选择最多 12 张照片')
      select(true)
      return
    }
    void action.reuse(id, 'album', ids)
  }
  return (
    <section className="shelf sf-page page-wide ab-detail">
      <header className="sf-top">
        <div className="ab-title">
          <button type="button" aria-label="返回成品组图库" onClick={() => go(`${locationOf}?${params}`)}>
            ‹ 成品组图库
          </button>
          <h2>
            {label(row)} <strong>#{num(row.number)}</strong>
          </h2>
        </div>
        <div className="sf-actions">
          {editable && (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => show(true)}>
                整理组图
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => save(true)}>
                存为模板
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            disabled={action.busy}
            onClick={() => action.download(id)}
          >
            下载原图
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            aria-pressed={picking}
            onClick={() => {
              pick([])
              select(!picking)
              action.clear()
            }}
          >
            {picking ? '取消选图' : '选图'}
          </button>
          {editable && (
            <button type="button" className="btn btn-primary" disabled={action.busy} onClick={() => reuse()}>
              整组复用
            </button>
          )}
        </div>
      </header>
      <div className="ab-line">
        <div className="ab-about">
          {row.people.map((person) => (
            <button
              type="button"
              key={person.materialId}
              title="打开角色卡"
              onClick={() => go(`${home.person}/${person.materialId}`)}
            >
              <Avatar actor={person} />
              {person.name}
            </button>
          ))}
          <span>
            {row.title} · {source(row)}
          </span>
          {row.sourceUrl && (
            <a href={row.sourceUrl} target="_blank" rel="noreferrer">
              原帖 ↗
            </a>
          )}
          {row.manifestState && <small>{cloud[row.manifestState] ?? '待同步'}</small>}
        </div>
        <div className="ab-select">
          <div className="ab-looks sf-filters">
            {[{ materialId: '', name: '全部' }, ...row.outfits].map((look) => (
              <button
                key={look.materialId}
                type="button"
                aria-pressed={wear === look.materialId}
                onClick={() => {
                  filter(look.materialId)
                  setPage(1)
                }}
              >
                {look.name}　{match(look.materialId).length} 张
              </button>
            ))}
          </div>
          <button type="button" data-ab-scale onClick={() => scale(!large)}>
            {large ? '适应窗口' : '大图'}
          </button>
        </div>
      </div>
      {action.error && (
        <span className="error" role="alert">
          {action.error}
        </span>
      )}
      <div
        className={`ab-photos ${fit ? 'ab-fit' : small ? 'ab-short' : ''} ${large ? 'ab-large' : ''}`}
        style={{ '--ab-columns': shown.length } as CSSProperties}
      >
        {shown.map((item) => (
          <Tile
            key={item.id}
            photo={item}
            picked={chosen.includes(item.id)}
            picking={picking}
            showOutfit={row.outfits.length > 1}
            open={() => open(item)}
          />
        ))}
      </div>
      <div className="sf-foot">
        {items.length > 12 && (
          <Pager
            page={page}
            size={size}
            total={items.length}
            onChange={(n, s) => {
              setPage(n)
              change(s)
            }}
          />
        )}
      </div>
      {chosen.length > 0 && (
        <div className="ab-batch">
          <span>已选 {chosen.length} 张</span>
          <button className="btn btn-secondary" type="button" onClick={() => pick([])}>
            清除
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={action.busy}
            onClick={() => action.download(id, chosen)}
          >
            下载
          </button>
          {editable && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={action.busy}
              onClick={() => reuse(chosen)}
            >
              复用选中
            </button>
          )}
        </div>
      )}
      {edit && <EditAlbum album={row} close={() => show(false)} />}
      {template && <SaveTemplate album={row} close={() => save(false)} />}
      {photo && <ImageDialog albumId={id} photo={photo} move={move} close={() => move()} />}
    </section>
  )
}
