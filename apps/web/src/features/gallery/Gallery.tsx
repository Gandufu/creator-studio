import { Upload } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useIdentity } from '../../app/Session'
import { Pager } from '../../components/Pager'
import { Busy, Failure } from '../../components/State'
import { pageSizes, useListState } from '../../lib/list-state'
import { type GalleryFilter, locationOf, useAlbums, useFilters } from './data'
import { ImageDialog } from './ImageDialog'
import { Avatar, Cover, Mosaic, Tile } from './Mosaic'
import { ImportPhotos } from './Organize'
import { TemplateList } from './Templates'
import './gallery.css'

const modes = { albums: '组图', images: '全部图片', styles: '按风格' } as const
const subjects = ['人像摄影', '动漫插画', '风景', '产品设计', '建筑空间', '概念艺术']
export function Gallery() {
  const { params, page, pageSize, q, filter, change, set } = useListState()
  const from = params.get('view')
  const view = from === 'images' || from === 'styles' ? from : 'albums'
  const pick = params.get('photo')
  const selected = params.get('album')
  const origin = params.get('source')
  const person = params.get('person')
  const filters: GalleryFilter = {
    page,
    pageSize,
    q,
    view,
    style: params.get('style') === '__none' ? '' : (params.get('style') ?? undefined),
    subject: params.get('subject') || undefined,
    person: person || undefined,
    source: origin === 'generated' || origin === 'import' ? origin : undefined,
    channel: origin === 'x' || origin === 'other' || origin === 'local' ? origin : undefined,
  }
  const library = useAlbums(filters)
  const list = useFilters()
  const nav = useNavigate()
  const [upload, show] = useState<'post' | 'upload'>()
  const [templates, manage] = useState(false)
  const editable = useIdentity().role !== 'viewer'
  const meta = list.data
  const total = library.data?.meta.total ?? 0
  const styles = Object.keys(meta?.styles ?? {}).filter(Boolean)
  const subjectOptions = Array.from(new Set([...subjects, ...Object.keys(meta?.subjects ?? {})]))
  const suffix = `?${params}`
  return (
    <section className="shelf sf-page page-wide">
      <div className="sf-top">
        <h2>成品组图库</h2>
        <div className="sf-actions">
          <button type="button" className="btn btn-secondary" onClick={() => manage(true)}>
            风格模板
          </button>
          {editable && (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => show('post')}>
                导入帖子
              </button>
              <button type="button" className="btn btn-primary" onClick={() => show('upload')}>
                <Upload size={14} />
                导入
              </button>
            </>
          )}
        </div>
      </div>
      <div className="sf-bar">
        <div className="sf-modes">
          {(Object.keys(modes) as (keyof typeof modes)[]).map((k) => (
            <button
              type="button"
              key={k}
              aria-pressed={k === view}
              onClick={() => filter({ view: k, style: k === 'styles' ? undefined : filters.style })}
            >
              {modes[k]}
            </button>
          ))}
        </div>
        <small className="sf-total">
          {meta?.albums ?? 0} 组 · {meta?.images ?? 0} 张
        </small>
        <select
          aria-label="题材"
          value={filters.subject ?? ''}
          className="select"
          onChange={(e) => filter({ subject: e.target.value })}
        >
          <option value="">全部题材</option>
          {subjectOptions.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          aria-label="风格分组"
          value={params.get('style') ?? ''}
          className="select"
          onChange={(e) => filter({ style: e.target.value })}
        >
          <option value="">全部风格</option>
          <option value="__none">未分风格</option>
          {styles.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          className="select"
          aria-label="来源"
          value={origin ?? ''}
          onChange={(e) => filter({ source: e.target.value })}
        >
          <option value="">全部来源</option>
          <option value="generated">创作台</option>
          <option value="x">X 帖子</option>
          <option value="local">本地导入</option>
          <option value="other">其他来源</option>
        </select>
        <div className="sf-search">
          <input
            className="input"
            type="search"
            aria-label="搜索成品"
            maxLength={200}
            placeholder="搜索角色、风格、组号或服装"
            value={q}
            onChange={(e) => filter({ q: e.target.value })}
          />
        </div>
      </div>
      <div className="sf-filters ab-roles">
        <button type="button" aria-pressed={!person} onClick={() => filter({ person: null })}>
          全部角色 <span>{meta?.albums ?? 0}</span>
        </button>
        {meta?.people.map((actor) => (
          <button
            type="button"
            key={actor.materialId}
            aria-pressed={person === actor.materialId}
            onClick={() => filter({ person: person === actor.materialId ? null : actor.materialId })}
          >
            <Avatar actor={actor} />
            {actor.name}
          </button>
        ))}
      </div>
      {library.isPending ? (
        <Busy />
      ) : library.isError ? (
        <Failure error={library.error} retry={() => library.refetch()} />
      ) : (
        <div
          key={view + page}
          className={`sf-list ${view === 'albums' ? 'ab-grid' : view === 'styles' ? 'sf-folders' : 'sf-images'}`}
          aria-busy={library.isFetching}
        >
          {library.data.data.map((row) => {
            const first = row.items[0]
            if (view === 'albums')
              return <Cover key={row.id} row={row} open={() => nav(`${locationOf}/${row.id}${suffix}`)} />
            if (view === 'styles')
              return (
                <button
                  type="button"
                  key={row.id}
                  className="sf-folder"
                  onClick={() => filter({ view: 'images', style: row.style || '__none' })}
                >
                  <Mosaic row={row} />
                  <b>{row.style || '未分风格'}</b>
                  <small>{row.styleCount} 个相册</small>
                </button>
              )
            return (
              first && (
                <Tile
                  key={first.id}
                  photo={first}
                  open={() => set({ photo: first.id, album: row.id }, true)}
                />
              )
            )
          })}
          {!total && (
            <div className="sf-empty">
              没有匹配的照片
              <button type="button" className="btn btn-secondary" onClick={() => nav(locationOf)}>
                重置
              </button>
            </div>
          )}
        </div>
      )}
      <div className="sf-foot">
        <Pager page={page} size={pageSize} total={total} sizes={pageSizes} onChange={change} />
      </div>
      {upload && <ImportPhotos post={upload === 'post'} close={() => show(undefined)} />}
      {pick && selected && (
        <ImageDialog
          albumId={selected}
          photo={pick}
          move={(photo) => set({ photo })}
          close={() => set({ photo: null, album: null })}
        />
      )}
      {templates && <TemplateList close={() => manage(false)} />}
    </section>
  )
}
