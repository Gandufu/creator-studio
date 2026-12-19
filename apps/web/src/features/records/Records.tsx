import { useQuery } from '@tanstack/react-query'
import { Image, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useIdentity } from '../../app/Session'
import { Pager, pagesFor } from '../../components/Pager'
import { Busy, Failure } from '../../components/State'
import { api, type Model, request } from '../../lib/api-client'
import { src } from '../../lib/assets'
import { pageSizes, useListState } from '../../lib/list-state'
import { num } from '../creation/types'
import { labels, names, phases, proof, type Row, type State, useReview, when } from './data'
import { ProposalInbox, Stats } from './Queries'
import { Review } from './Review'
import './review.css'

const tabs = ['', 'pending', 'approved', 'cancelled'] as const
function reviewName(value: string | null): State | undefined {
  return value === 'pending' || value === 'approved' || value === 'cancelled' ? value : undefined
}
function tagList(row: Row) {
  const order = ['person', 'wear', 'pose', 'template']
  return [...row.materials]
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
    .filter((x) => x.number || x.mode === 'temporary')
    .map(
      (b) =>
        (row.people === 2 && b.actorSlot ? (b.actorSlot === 1 ? '左' : '右') : '') +
        (b.mode === 'temporary' ? '临时人像' : `${labels[b.kind]} ${num(b.number ?? 0)}`),
    )
}
export function Records() {
  const list = useListState()
  const { params, page, pageSize, q, set, change, filter } = list
  const group = params.get('group')
  const proposal = params.get('proposal')
  const state = reviewName(params.get('status'))
  const source = params.get('source')
  const stage = params.get('stage')
  const editable = useIdentity().role !== 'viewer'
  const [stats, show] = useState(false)
  const action = useReview()
  const input = {
    page,
    pageSize,
    q,
    reviewState: state,
    id: params.get('task') || undefined,
    source: source === 'manual' || source === 'ai' ? (source as Model['Origin']) : undefined,
    state: stage && stage in phases ? (stage as Model['Stage']) : undefined,
  }
  const records = useQuery({
    queryKey: ['groups', input],
    queryFn: ({ signal }) => request(api.GET('/api/v1/image/groups', { params: { query: input }, signal })),
    placeholderData: (old) => old,
    staleTime: 0,
  })
  const counts = useQuery({
    queryKey: ['groups', 'pending'],
    queryFn: () =>
      request(
        api.GET('/api/v1/image/groups', { params: { query: { pageSize: 1, reviewState: 'pending' } } }),
      ),
    select: (data) => data.meta.total ?? 0,
  })
  const total = records.data?.meta.total ?? 0
  useEffect(() => {
    if (records.data && !records.isPlaceholderData && page > pagesFor(total, pageSize))
      change(pagesFor(total, pageSize), pageSize)
  }, [records.isPlaceholderData, records.data, page, pageSize, total, change])
  const view = (id: string) => set({ group: id, shot: null, v: null }, true)
  return (
    <div className="dt-work rec-page page-wide" data-view="recent">
      <header className="rec-head">
        <h1>AI创作台</h1>
        <div className="line">
          <ProposalInbox selected={proposal} choose={(id) => set({ proposal: id })} />
          <button type="button" className="btn btn-ghost" onClick={() => show(true)}>
            用量
          </button>
          {editable && (
            <Link className="btn btn-primary" data-record="new" to="/studio/image/new">
              <Plus size={14} /> 新增
            </Link>
          )}
        </div>
      </header>
      <div className="rec-bar">
        <nav>
          {tabs.map((tab) => (
            <button
              type="button"
              key={tab}
              aria-current={(state ?? '') === tab}
              onClick={() => filter({ status: tab })}
            >
              {tab ? names[tab] : '全部记录'}
              {tab === 'pending' && !!counts.data && <span>{counts.data}</span>}
            </button>
          ))}
        </nav>
        {params.has('task') && (
          <button className="btn btn-secondary btn-xs" type="button" onClick={() => filter({ task: null })}>
            当前任务 ×
          </button>
        )}
        <select
          className="select"
          aria-label="执行状态"
          value={stage ?? ''}
          onChange={(e) => filter({ stage: e.target.value })}
        >
          <option value="">全部进度</option>
          {Object.entries(phases)
            .filter(([key]) => key !== 'planned')
            .map(([key, text]) => (
              <option value={key} key={key}>
                {text}
              </option>
            ))}
        </select>
        <select
          className="select"
          aria-label="生成来源"
          value={source ?? ''}
          onChange={(e) => filter({ source: e.target.value })}
        >
          <option value="">全部来源</option>
          <option value="manual">手动</option>
          <option value="ai">AI</option>
        </select>
        <input
          type="search"
          className="input"
          placeholder="搜索作品、编号或提示词"
          aria-label="搜索创作记录"
          value={q}
          maxLength={200}
          onChange={(e) => filter({ q: e.target.value })}
        />
      </div>
      <div className="rec-cols rec-titles">
        {['图片', '作品与提示词', '来源', '创建时间', '状态', '操作'].map((k) => (
          <span key={k}>{k}</span>
        ))}
      </div>
      {action.error && (
        <div className="error" role="alert">
          {action.error}
        </div>
      )}
      <div className="rec-scroll" key={page} aria-busy={records.isFetching}>
        {records.isPending ? (
          <Busy />
        ) : records.isError ? (
          <Failure error={records.error} retry={() => records.refetch()} />
        ) : !records.data.data.length ? (
          <div className="rec-empty">
            {q || source || state || stage ? '暂无符合条件的记录' : '暂无创作记录'}
          </div>
        ) : (
          records.data.data.map((row) => {
            const pics = row.shots
              .flatMap((s) => (s.selected?.assetId ? [s.selected.assetId] : []))
              .slice(0, 3)
            const tags = tagList(row)
            const status =
              row.reviewState !== 'pending' || row.state === 'succeeded'
                ? names[row.reviewState]
                : phases[row.state]
            const synced = row.shots.filter((s) => s.driveState === 'verified').length
            const blocked = row.shots.some((s) => s.driveState === 'blocked')
            const open = () => view(row.groupId)
            return (
              <article className="rec-cols rec-entry" key={row.groupId} data-row={row.groupId}>
                <button type="button" className="rec-pics" onClick={open} aria-label={`预览${row.title}`}>
                  {pics.map((id) => (
                    <img key={id} loading="lazy" alt="" src={src(id, 256)} />
                  ))}
                  {!pics.length && <Image size={28} />}
                  <em>
                    {row.selectedCount < row.total ? `${row.selectedCount}/` : ''}
                    {row.total} 张
                  </em>
                </button>
                <button type="button" className="rec-title" onClick={open}>
                  <strong>{row.title}</strong>
                  <p>{row.instruction || row.style || '自由创作'}</p>
                  <div>
                    {tags.slice(0, 4).map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                    {tags.length > 4 && <small>+{tags.length - 4}</small>}
                    {!!row.commentCount && <small>{row.commentCount} 条评论</small>}
                  </div>
                </button>
                <span>
                  {row.source === 'ai' ? 'AI' : '手动'}
                  {proof(row) && <small className="rec-proof">测试样片</small>}
                </span>
                <time dateTime={row.createdAt}>{when(row.createdAt)}</time>
                <span className="rec-status" data-state={row.reviewState}>
                  {status}
                  {row.shots.some((s) => s.driveState) && (
                    <Link to={`/admin/drive?task=${row.taskId}`} className="rec-proof">
                      {blocked
                        ? '同步待处理'
                        : synced === row.total
                          ? '已同步'
                          : `同步 ${synced} / ${row.total}`}
                    </Link>
                  )}
                </span>
                <div className="rec-actions">
                  <button type="button" className="btn btn-secondary" data-record="view" onClick={open}>
                    查看
                  </button>
                  {editable &&
                    (row.reviewState === 'pending' ? (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        data-record="accept"
                        disabled={action.busy || !row.ready || records.isPlaceholderData}
                        title={row.blockedReason ?? '通过入库'}
                        onClick={() => action.decide(row, 'approve')}
                      >
                        通过入库
                      </button>
                    ) : row.reviewState === 'cancelled' ? (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={action.busy}
                        onClick={() => action.decide(row, 'restore')}
                      >
                        恢复
                      </button>
                    ) : null)}
                  {row.albumId && (
                    <Link className="btn btn-secondary" to={`/studio/image/gallery/${row.albumId}`}>
                      成品
                    </Link>
                  )}
                </div>
              </article>
            )
          })
        )}
      </div>
      <div className="rec-pages">
        <Pager page={page} total={total} size={pageSize} sizes={pageSizes} onChange={change} />
      </div>
      {group && (
        <Review
          key={group}
          id={group}
          shot={params.get('shot')}
          version={params.get('v')}
          close={() => set({ group: null, shot: null, v: null })}
          move={(shot, v) => set({ shot, v })}
        />
      )}
      {stats && <Stats close={() => show(false)} />}
    </div>
  )
}
