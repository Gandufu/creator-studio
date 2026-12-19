import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useIdentity } from '../../app/Session'
import { Pager } from '../../components/Pager'
import { Busy, Empty, Failure } from '../../components/State'
import { api, type Model, request } from '../../lib/api-client'
import { useAction } from '../../lib/queries'

const labels: Record<string, string> = {
  queued: '排队中',
  uploading: '上传中',
  retrying: '等待重试',
  blocked: '待处理',
  verified: '已同步',
  cancelled: '已取消',
}
const reasons: Record<string, string> = {
  DRIVE_FORBIDDEN: '目录权限不足',
  DRIVE_PARENT: '目标目录已更改',
  DRIVE_MISSING: '文件或目录不可用',
  DRIVE_QUOTA: '空间不足',
  DRIVE_REAUTHORIZE: '需重新授权',
  DRIVE_NETWORK: '连接中断',
  DRIVE_BUSY: '云盘繁忙',
  DRIVE_CHECKSUM: '内容校验失败',
  DRIVE_MISMATCH: '云端文件已变化',
  DRIVE_OFFSET: '断点异常',
  DRIVE_PAUSED: '自动保存已关闭',
}
const directories: Record<string, string> = {
  'Materials/People': '人像颜值库',
  'Materials/Poses': '动作姿势库',
  'Materials/Outfits': '服装穿搭库',
  References: '参考图',
}
function locationLabel(row: Model['TransferView']) {
  if (row.albumId) return '成品组图库'
  if (row.folder.startsWith('Generations/')) return `AI创作台 · 第 ${Number(row.folder.split('/').at(-1))} 组`
  return directories[row.folder] ?? '图片'
}
export function DriveQueue({ enabled }: { enabled: boolean }) {
  const cache = useQueryClient()
  const me = useIdentity()
  const [params, setParams] = useSearchParams()
  const assetId = params.get('asset') || undefined
  const taskId = params.get('task') || undefined
  const [paging, change] = useState({ page: 1, pageSize: 12, q: '', status: '' })
  const queue = useQuery({
    queryKey: ['drive', 'jobs', paging, assetId, taskId],
    queryFn: ({ signal }) =>
      request(
        api.GET('/api/v1/drive/jobs', {
          signal,
          params: { query: { ...paging, assetId, taskId, status: paging.status || undefined } },
        }),
      ),
    refetchInterval: 5000,
  })
  const action = useAction()
  const modify = (job_id: string, retry: boolean) =>
    action.run(async () => {
      const params = { path: { job_id } }
      if (retry) await request(api.POST('/api/v1/drive/jobs/{job_id}/retry', { params }))
      else await request(api.POST('/api/v1/drive/jobs/{job_id}/cancel', { params }))
      await cache.invalidateQueries({ queryKey: ['drive'] })
    })
  return (
    <section className="panel stack">
      <div className="line spread wrap">
        <h2>同步队列{taskId ? ' · 当前任务' : assetId ? ' · 当前图片' : ''}</h2>
        <div className="line wrap">
          {(assetId || taskId) && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                change({ page: 1, pageSize: paging.pageSize, q: '', status: '' })
                setParams({})
              }}
            >
              查看全部
            </button>
          )}
          <input
            className="input"
            type="search"
            aria-label="搜索文件或任务"
            maxLength={200}
            placeholder="搜索文件或任务"
            value={paging.q}
            onChange={(e) => change({ ...paging, q: e.target.value, page: 1 })}
          />
          <select
            className="select"
            aria-label="同步状态"
            value={paging.status}
            onChange={(e) => change({ ...paging, status: e.target.value, page: 1 })}
          >
            <option value="">全部状态</option>
            {Object.entries(labels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
      </div>
      {queue.isPending ? (
        <Busy />
      ) : queue.isError ? (
        <Failure error={queue.error} retry={() => queue.refetch()} />
      ) : !queue.data.data.length ? (
        <Empty text="暂无同步记录" />
      ) : (
        queue.data.data.map((row) => (
          <div key={row.id} className="line setting-row wrap">
            <div className="fill">
              <strong>{row.name || '成品清单'}</strong>
              <div className="muted">{locationLabel(row)}</div>
            </div>
            {row.state === 'uploading' && (
              <progress value={row.confirmed} max={row.size} aria-label="传输进度" />
            )}
            <span className={row.state === 'blocked' ? 'error' : 'muted'}>
              {labels[row.state]}
              {row.errorCode && ` · ${reasons[row.errorCode] ?? '同步失败'}`}
            </span>
            {me.role === 'owner' && row.state === 'verified' && row.remoteId && !me.demo && (
              <a
                className="btn btn-secondary btn-sm"
                target="_blank"
                rel="noreferrer"
                href={`https://drive.google.com/open?id=${encodeURIComponent(row.remoteId)}`}
              >
                云端原件
              </a>
            )}
            {me.role === 'owner' && ['blocked', 'cancelled', 'retrying'].includes(row.state) && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={action.busy || !enabled}
                onClick={() => modify(row.id, true)}
              >
                重试
              </button>
            )}
            {me.role === 'owner' && !['verified', 'cancelled'].includes(row.state) && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={action.busy}
                onClick={() => modify(row.id, false)}
              >
                取消同步
              </button>
            )}
          </div>
        ))
      )}
      {action.error && (
        <span className="error" role="alert">
          {action.error}
        </span>
      )}
      <Pager
        total={queue.data?.meta.total ?? 0}
        page={paging.page}
        size={paging.pageSize}
        onChange={(page, pageSize) => change({ ...paging, page, pageSize })}
      />
    </section>
  )
}
