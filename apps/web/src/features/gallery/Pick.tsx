import { useState } from 'react'
import { Pager } from '../../components/Pager'
import { Busy, Empty, Failure } from '../../components/State'
import { src } from '../../lib/assets'
import { caption, type Photo, useAlbums, useFilters } from './data'

export function PictureGrid({ select }: { select: (photo: Photo, title: string) => void }) {
  const [page, go] = useState(1)
  const [pageSize, resize] = useState(12)
  const [q, search] = useState('')
  const [style, choose] = useState('')
  const albums = useAlbums({ view: 'images', page, pageSize, q, style: style || undefined })
  const filters = useFilters()
  return (
    <div className="ph-body picture-select">
      <div className="line pick-filters wrap">
        <input
          className="input"
          type="search"
          value={q}
          aria-label="检索成品"
          placeholder="搜索角色、风格、组号或服装"
          maxLength={200}
          onChange={(e) => {
            search(e.target.value)
            go(1)
          }}
        />
        <select
          className="select"
          aria-label="筛选成品风格"
          value={style}
          onChange={(e) => {
            choose(e.target.value)
            go(1)
          }}
        >
          <option value="">全部风格</option>
          {Object.keys(filters.data?.styles ?? {})
            .filter(Boolean)
            .map((v) => (
              <option key={v}>{v}</option>
            ))}
        </select>
      </div>
      {albums.isPending ? (
        <Busy />
      ) : albums.isError ? (
        <Failure error={albums.error} retry={() => albums.refetch()} />
      ) : !albums.data.data.length ? (
        <Empty text="暂无成品" />
      ) : (
        <>
          <div className="ph-grid" data-kind="reference">
            {albums.data.data.map((row) => {
              const item = row.items[0]
              return (
                item && (
                  <button
                    key={item.id}
                    type="button"
                    className="ph-card"
                    disabled={albums.isPlaceholderData}
                    onClick={() => select(item, row.title)}
                  >
                    <div className="ph-cover">
                      <img alt={caption(item)} src={src(item.assetId, 640)} loading="lazy" />
                    </div>
                    <div>
                      <b>{row.title}</b>
                      <small>{row.style || caption(item)}</small>
                    </div>
                  </button>
                )
              )
            })}
          </div>
          <Pager
            page={page}
            size={pageSize}
            total={albums.data.meta.total ?? 0}
            onChange={(n, s) => {
              go(n)
              resize(s)
            }}
          />
        </>
      )}
    </div>
  )
}
