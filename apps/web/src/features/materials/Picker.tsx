import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Busy, Empty, Failure } from '../../components/State'
import type { Model } from '../../lib/api-client'
import { src } from '../../lib/assets'
import { type Kind, num } from '../creation/types'
import {
  channels,
  chooseView,
  cropStyle,
  type Item,
  type Photo,
  type Select,
  useFacets,
  useLibrary,
} from './data'

function Option({ item, picked, onPick }: { item: Item; picked?: Model['Portrait']; onPick: Select }) {
  const [id, focus] = useState<string>()
  const current = picked?.mode === 'library' && picked.number === item.number ? picked : null
  const view = item.views.find((v) => v.id === (id ?? current?.viewId)) ?? chooseView(item)
  if (!view) return null
  const option = (v: Photo) =>
    [v.angle || v.label, item.kind === 'pose' ? channels[v.channel ?? 'photo'] : null]
      .filter(Boolean)
      .join(' · ')
  const name = `${num(item.number)} ${item.name}`
  return (
    <div className="ph-card select-tile">
      <button
        type="button"
        aria-pressed={!!current}
        className="slot-tile"
        onClick={() => onPick(item, view)}
        title={name}
      >
        <span className="ph-cover">
          <img src={src(view.assetId, 256)} alt="" loading="lazy" style={cropStyle(view.crop)} />
        </span>
        <b>{name}</b>
      </button>
      {item.kind !== 'person' && item.views.length > 1 && (
        <select
          className="select"
          aria-label={`${name} · 视图`}
          value={view.id}
          onChange={(e) => focus(e.target.value)}
        >
          {item.views.map((v) => (
            <option key={v.id} value={v.id}>
              {option(v)}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}

export function Picker({ kind, picked, onPick }: { kind: Kind; picked?: Model['Portrait']; onPick: Select }) {
  const [page, go] = useState(1)
  const [q, set] = useState('')
  const [facet, filter] = useState('')
  const key = { pose: 'motion', person: 'group', wear: 'style' }[kind]
  const size = 24
  const options = useFacets(kind)
  const list = useLibrary({ kind, q, page, pageSize: size, features: facet ? [`${key}=${facet}`] : [] })
  const pages = Math.ceil((list.data?.total ?? 0) / size)
  return (
    <>
      <div className="line pick-filters">
        <input
          aria-label="搜索素材"
          className="input"
          type="search"
          placeholder="编号、名称或特征"
          value={q}
          onChange={(e) => {
            set(e.target.value)
            go(1)
          }}
        />
        <select
          aria-label="素材分类"
          className="select"
          value={facet}
          onChange={(e) => {
            filter(e.target.value)
            go(1)
          }}
        >
          <option value="">全部分类</option>
          {Object.keys(options.data?.counts[key] ?? {}).map((tag) => (
            <option key={tag}>{tag}</option>
          ))}
        </select>
        {pages > 1 && (
          <div className="line">
            <button
              className="icon-btn"
              type="button"
              aria-label="上一页"
              disabled={page === 1}
              onClick={() => go(page - 1)}
            >
              <ChevronLeft size={14} />
            </button>
            <small>
              {page}/{pages}
            </small>
            <button
              className="icon-btn"
              type="button"
              aria-label="下一页"
              disabled={page === pages}
              onClick={() => go(page + 1)}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>
      {list.isPending ? (
        <Busy />
      ) : list.isError ? (
        <Failure error={list.error} retry={() => list.refetch()} />
      ) : !list.data.total ? (
        <Empty text="没有匹配的素材" />
      ) : (
        <div className="ph-grid" data-kind={kind} key={`${q}-${page}-${facet}`}>
          {list.data.items.map(({ material }) => (
            <Option key={material.revisionId} item={material} picked={picked} onPick={onPick} />
          ))}
        </div>
      )}
    </>
  )
}
