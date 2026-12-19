import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useIdentity } from '../../app/Session'
import { notify } from '../../app/ui'
import { Dialog } from '../../components/Dialog'
import { Pager } from '../../components/Pager'
import { Busy, Empty, Failure } from '../../components/State'
import { api, type Model, request } from '../../lib/api-client'
import type { paths } from '../../lib/api-types.gen'
import { money, useAction } from '../../lib/queries'
import { failureReason, phases, type Version, when } from './data'

const operations: Record<string, string> = {
  trial: '试拍',
  continue: '续拍',
  generate: '生成',
  update: '局部更新',
  reroll: '重做',
  retry: '失败重试',
  upload: '回传',
}
export function Stats({ close }: { close: () => void }) {
  type Filters = NonNullable<paths['/api/v1/image/review/metrics']['get']['parameters']['query']>
  const [filter, change] = useState<Filters>({})
  const query = useQuery({
    queryKey: ['metrics', filter],
    queryFn: async ({ signal }) =>
      (await request(api.GET('/api/v1/image/review/metrics', { params: { query: filter }, signal }))).data,
    placeholderData: (previous) => previous,
    staleTime: 0,
  })
  const m = query.data
  return (
    <Dialog title="出图用量" onClose={close}>
      <div className="rec-metric-filters">
        <select
          className="select"
          aria-label="统计时间"
          value={filter.days ?? ''}
          onChange={(e) => change({ ...filter, days: Number(e.target.value) || undefined })}
        >
          <option value="">全部时间</option>
          <option value="7">近 7 天</option>
          <option value="30">近 30 天</option>
          <option value="90">近 90 天</option>
        </select>
        <select
          className="select"
          aria-label="统计范围"
          value={filter.taskType ?? ''}
          onChange={(e) => {
            const value = e.target.value
            change({ ...filter, taskType: value === 'single' || value === 'series' ? value : undefined })
          }}
        >
          <option value="">全部照片</option>
          <option value="single">单张</option>
          <option value="series">组图</option>
        </select>
        <select
          className="select"
          aria-label="统计来源"
          value={filter.source ?? ''}
          onChange={(e) => {
            const value = e.target.value
            change({ ...filter, source: value === 'ai' || value === 'manual' ? value : undefined })
          }}
        >
          <option value="">全部来源</option>
          <option value="ai">AI</option>
          <option value="manual">手动</option>
        </select>
        {!!m?.models.length && (
          <select
            className="select"
            aria-label="首轮模型"
            value={filter.model ?? ''}
            onChange={(e) => change({ ...filter, model: e.target.value || undefined })}
          >
            <option value="">全部模型</option>
            {m.models.map((x) => (
              <option key={x} value={x}>
                {x === 'harness' ? 'Harness' : x}
              </option>
            ))}
          </select>
        )}
        {!!m?.promptRevisions.length && (
          <select
            className="select"
            aria-label="提示词版本"
            value={filter.promptRevision ?? ''}
            onChange={(e) => change({ ...filter, promptRevision: e.target.value || undefined })}
          >
            <option value="">全部提示词版本</option>
            {m.promptRevisions.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        )}
      </div>
      {query.isPending ? (
        <Busy />
      ) : query.isError ? (
        <Failure error={query.error} retry={() => query.refetch()} />
      ) : (
        m && (
          <div className="stack" aria-live="polite" aria-busy={query.isFetching}>
            <div className="line spread">
              <b>整组首轮通过率</b>
              <strong>
                {m.firstPassRate === null ? '暂无数据' : `${(m.firstPassRate * 100).toFixed(1)}%`}
              </strong>
            </div>
            <span className="muted">
              首轮通过 {m.firstAccepted} 组 · 已审核 {m.decidedGroups} 组 · 待审 {m.pendingGroups} 组
              {m.cancelledGroups > 0 && ` · 已取消 ${m.cancelledGroups} 组`}
              {m.unknown > 0 && ` · 待核对 ${m.unknown} 张`}
            </span>
            <div className="line spread">
              <b>每张平均重试</b>
              <strong>{m.averageRetries === null ? '暂无数据' : `${m.averageRetries.toFixed(2)} 次`}</strong>
            </div>
            <span className="muted">
              采用 {m.approved} 张 · 主动重做 {m.creativeRetries} 次 · 技术重试 {m.technicalRetries} 次
            </span>
            <div className="line spread">
              首轮技术失败<strong>{m.firstFailed} 张</strong>
            </div>
            <b>Studio 模型费用</b>
            {!m.costs.length && <small className="muted">暂无调用账单</small>}
            {m.costs.map((c) => (
              <section key={c.currency} className="panel stack">
                <div className="line spread">
                  {c.currency} 已结算<strong>{money(c.settledMinor, c.currency)}</strong>
                </div>
                <div className="line spread">
                  每张采用成本
                  <strong>
                    {c.perAcceptedMinor === null ? '暂无数据' : money(c.perAcceptedMinor, c.currency)}
                  </strong>
                </div>
                {c.pending > 0 && <small>待核对 {c.pending} 笔</small>}
              </section>
            ))}
          </div>
        )
      )}
    </Dialog>
  )
}

export function Trace({
  item: v,
  close,
  refresh,
}: {
  item: Version
  close: () => void
  refresh: () => Promise<void>
}) {
  const owner = useIdentity().role === 'owner'
  const action = useAction()
  const elapsed = v.finishedAt ? (Date.parse(v.finishedAt) - Date.parse(v.createdAt)) / 1000 : null
  return (
    <Dialog title={`调用详情 · V${v.versionNo}`} onClose={close} busy={action.busy}>
      <div className="stack">
        <div className="line spread">
          <b>
            {v.source === 'ai' ? 'AI' : '手动'} · {operations[v.operation]} · {v.aspectRatio}
          </b>
          <span className="muted">
            {when(v.createdAt)}
            {elapsed != null ? ` · ${elapsed.toFixed(1)} 秒` : ''}
          </span>
        </div>
        <div className="line spread">
          <span>{v.engine || v.model || '外部回传'}</span>
          <span>{v.promptRevision}</span>
        </div>
        {v.transfer && (
          <Link to={`/admin/drive?task=${v.taskId}`} className="line">
            查看本次云盘同步
          </Link>
        )}
        {v.call && (
          <div className="stack panel">
            <span>
              {v.call.skill || 'MCP'} · {v.call.tokenPrefix}…
            </span>
            <small className="mono">调用 {v.call.id}</small>
            {v.call.proposalId && <small className="mono">提案 {v.call.proposalId}</small>}
          </div>
        )}
        {v.provider === 'harness' && <span className="muted">客户端出图 · 未调用 Studio 模型</span>}
        {v.attempts.map((a) => (
          <section key={a.id} className="stack panel">
            <div className="line spread">
              <b>
                第 {a.attemptNo} 次 · {phases[a.status] ?? '处理中'}
              </b>
              <span>{money(a.chargedMinor, v.currency)}</span>
            </div>
            <span className="muted">
              预留 {money(a.reservedMinor, v.currency)} {a.remoteId ? ` · ${a.remoteId}` : ''}
            </span>
            {a.errorCode && <span className="error">{failureReason(a.errorCode)}</span>}
            {owner && a.chargedMinor === null && !['reserved', 'submitted'].includes(a.status) && (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault()
                  const data = new FormData(e.currentTarget)
                  void action.run(async () => {
                    await request(
                      api.POST('/api/v1/image/attempts/{attempt_id}/settle', {
                        params: { path: { attempt_id: a.id } },
                        body: {
                          chargedMinor: Math.round(Number(data.get('debit')) * 100),
                          reference: String(data.get('receipt')),
                          confirmed: true,
                        },
                      }),
                    )
                    await refresh()
                    notify('已登记实扣')
                  })
                }}
              >
                <label className="field">
                  供应商账单号
                  <input className="input" required name="receipt" maxLength={150} />
                </label>
                <label className="field">
                  实扣金额（{v.currency}）
                  <input
                    className="input"
                    required
                    name="debit"
                    type="number"
                    min={0}
                    step={0.01}
                    max={1000000}
                  />
                </label>
                <label className="check">
                  <input required type="checkbox" />
                  已核对供应商账单{a.status === 'unknown' ? '，确认本次未取得图片' : ''}
                </label>
                <button type="submit" className="btn btn-primary" disabled={action.busy}>
                  登记实扣
                </button>
              </form>
            )}
          </section>
        ))}
        {v.autoPrompt !== v.finalPrompt && (
          <>
            <b>自动提示词</b>
            <p className="ph-compare">{v.autoPrompt}</p>
          </>
        )}
        <b>最终提示词</b>
        <p className="ph-compare">{v.finalPrompt}</p>
        {action.error && (
          <div className="error" role="alert">
            {action.error}
          </div>
        )}
      </div>
    </Dialog>
  )
}

const statusName: Record<string, string> = {
  pending: '待确认',
  expired: '已过期',
  approved: '已执行',
  adopted: '已采纳',
  rejected: '已退回',
  withdrawn: '已撤回',
}
export function ProposalInbox({
  selected,
  choose,
}: {
  selected: string | null
  choose: (id?: string) => void
}) {
  const [open, show] = useState(false)
  const [page, setPage] = useState(1)
  const client = useQueryClient()
  const navigate = useNavigate()
  const action = useAction()
  const editable = useIdentity().role !== 'viewer'
  const pending = useQuery({
    queryKey: ['proposals', page],
    queryFn: () =>
      request(api.GET('/api/v1/mcp/proposals', { params: { query: { status: 'pending', page } } })),
    refetchInterval: 30000,
  })
  const detail = useQuery({
    queryKey: ['proposals', 'read', selected],
    enabled: !!selected,
    queryFn: async () =>
      (await request(api.GET('/api/v1/mcp/proposals', { params: { query: { proposalId: selected ?? '' } } })))
        .data[0],
  })
  const total = pending.data?.meta.total ?? 0
  function close() {
    show(false)
    choose()
    action.clear()
  }
  function decide(p: Model['ProposalView'], choice: 'approve' | 'adopt' | 'reject') {
    void action.run(async () => {
      await request(
        api.POST('/api/v1/mcp/proposals/{proposal_id}/decision', {
          params: { path: { proposal_id: p.proposalId } },
          body: {
            action: choice,
            planHash: p.planHash,
            ...(choice === 'approve' ? { confirmedMinor: p.limitMinor, currency: p.currency } : {}),
          },
        }),
      )
      await Promise.all(
        ['proposals', 'groups', 'task'].map((k) => client.invalidateQueries({ queryKey: [k] })),
      )
      close()
      if (choice === 'adopt') navigate(`/studio/image/tasks/${p.taskId}`)
      else notify(choice === 'approve' ? '已提交生成' : '已退回')
    })
  }
  const item = detail.data
  return (
    <>
      {total > 0 && (
        <button type="button" className="btn btn-secondary" onClick={() => show(true)}>
          待确认 {total}
        </button>
      )}
      {open && !selected && (
        <Dialog title="待确认费用" onClose={close}>
          <div className="stack">
            {pending.data?.data.map((p) => (
              <button
                className="line spread setting-row"
                type="button"
                key={p.proposalId}
                onClick={() => choose(p.proposalId)}
              >
                <span>
                  {p.title} · {p.targets.length} 张
                </span>
                <b>{money(p.limitMinor, p.currency)}</b>
              </button>
            ))}
            {total > 12 && <Pager page={page} total={total} size={12} sizes={[12]} onChange={setPage} />}
          </div>
        </Dialog>
      )}
      {selected && (
        <Dialog
          title="生成提案"
          onClose={close}
          busy={action.busy}
          footer={
            item && editable && item.status === 'pending' ? (
              <>
                <button
                  type="button"
                  disabled={action.busy}
                  className="btn btn-secondary"
                  onClick={() => decide(item, 'reject')}
                >
                  退回
                </button>
                <button
                  type="button"
                  disabled={action.busy}
                  className="btn btn-secondary"
                  onClick={() => decide(item, 'adopt')}
                >
                  采纳草稿
                </button>
                <button
                  type="button"
                  disabled={action.busy}
                  className="btn btn-primary"
                  onClick={() => decide(item, 'approve')}
                >
                  确认生成
                </button>
              </>
            ) : null
          }
        >
          {detail.isPending ? (
            <Busy />
          ) : detail.isError ? (
            <Failure error={detail.error} retry={() => detail.refetch()} />
          ) : !item ? (
            <Empty text="未找到提案" />
          ) : (
            <div className="stack">
              <h3>
                {item.title} · {operations[item.operation]} {item.targets.length} 张
              </h3>
              <b>
                {item.model} · 上限 {money(item.limitMinor, item.currency)}
              </b>
              <span className="muted">
                {statusName[item.status]} · {when(item.expiresAt)} 到期
              </span>
              {item.targets.map((t) => (
                <div className="stack" key={`${t.group}-${t.shot}`}>
                  <b>
                    第 {t.group} 组 · 第 {t.shot} 张 · {t.inputCount} 张参考
                  </b>
                  <p className="ph-compare">{t.prompt}</p>
                </div>
              ))}
              {action.error && (
                <span className="error" role="alert">
                  {action.error}
                </span>
              )}
            </div>
          )}
        </Dialog>
      )}
    </>
  )
}
