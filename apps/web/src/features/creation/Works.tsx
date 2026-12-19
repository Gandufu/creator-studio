import { useQuery } from '@tanstack/react-query'
import { Image } from 'lucide-react'
import { useState } from 'react'
import { Pager } from '../../components/Pager'
import { Busy, Empty, Failure } from '../../components/State'
import { api, request } from '../../lib/api-client'
import { src } from '../../lib/assets'

export function Works({ open }: { open: (id: string) => void }) {
  const [paging, change] = useState({ q: '', page: 1, pageSize: 12 })
  const rows = useQuery({
    queryKey: ['tasks', paging],
    queryFn: () => request(api.GET('/api/v1/image/tasks', { params: { query: paging } })),
  })
  return (
    <div className="ph-body">
      <header className="ph-line">
        <h2>我的作品</h2>
        <div className="ph-line">
          <input
            className="input"
            type="search"
            value={paging.q}
            onChange={(e) => change({ ...paging, page: 1, q: e.target.value })}
            aria-label="搜索我的作品"
            placeholder="搜索作品"
          />
        </div>
      </header>
      {rows.isPending ? (
        <Busy />
      ) : rows.isError ? (
        <Failure error={rows.error} retry={() => rows.refetch()} />
      ) : !rows.data.data.length ? (
        <Empty text={paging.q ? '没有匹配的作品' : '还没有作品'} />
      ) : (
        <>
          <div className="ph-grid" data-kind="works">
            {rows.data.data.map((row) => (
              <button key={row.taskId} type="button" className="ph-card" onClick={() => open(row.taskId)}>
                <div className="ph-cover" data-n={row.previews?.length ?? 0}>
                  {row.previews?.length ? (
                    Array.from(new Set(row.previews)).map((id) => (
                      <img key={id} loading="lazy" draggable={false} src={src(id, 640)} alt="" />
                    ))
                  ) : (
                    <Image aria-hidden />
                  )}
                </div>
                <div>
                  <b>{row.title}</b>
                  <small>{row.state === 'draft' ? '草稿' : `${row.photoCount} 张`}</small>
                </div>
              </button>
            ))}
          </div>
          {(rows.data.meta.total ?? 0) > 12 && (
            <div className="ph-pages">
              <Pager
                page={paging.page}
                size={paging.pageSize}
                total={rows.data.meta.total ?? 0}
                onChange={(page, pageSize) => change({ ...paging, page, pageSize })}
              />
            </div>
          )}
        </>
      )}
    </div>
  )
}
