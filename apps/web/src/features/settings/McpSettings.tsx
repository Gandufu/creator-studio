import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, Download, Eye, EyeOff, Plus } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useIdentity } from '../../app/Session'
import { copy, notify } from '../../app/ui'
import { Confirm, Dialog } from '../../components/Dialog'
import { Pager } from '../../components/Pager'
import { Busy, Empty, Failure } from '../../components/State'
import { api, type Model, message, request } from '../../lib/api-client'
import { probe } from '../../lib/probe'
import { money } from '../../lib/queries'

const scopes: Record<Model['Access'], string> = {
  read: '读取素材与记录',
  ingest: '导入和保存素材',
  local_exec: '编辑与免费执行',
  propose: '提交付费提案',
  paid_exec: '限额自动执行',
}

function Mint({ close }: { close: () => void }) {
  const query = useQueryClient()
  const [issued, setIssued] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const pending = useRef('')
  const [status, result] = useState('')
  useLayoutEffect(() => {
    if (issued && field.current && pending.current) {
      field.current.value = pending.current
      pending.current = ''
    }
  }, [issued])
  async function check() {
    if (!field.current) return
    setBusy(true)
    try {
      result(`已连接 · ${await probe(field.current.value)} 个工具`)
    } catch {
      result('连接失败，请重试')
    } finally {
      setBusy(false)
    }
  }
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [access, setAccess] = useState<Model['Access'][]>(['read', 'ingest', 'local_exec', 'propose'])
  const paid = access.includes('paid_exec')
  return (
    <Dialog
      onClose={close}
      busy={busy}
      title={issued ? '令牌已签发' : '签发令牌'}
      footer={
        issued ? (
          <>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={check}>
              测试连接
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => copy(field.current?.value ?? '')}
            >
              复制令牌
            </button>
            <button type="button" className="btn btn-primary" onClick={close}>
              完成
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={close}>
              取消
            </button>
            <button
              type="submit"
              disabled={busy || access.length === 0}
              className="btn btn-primary"
              form="issue"
            >
              签发
            </button>
          </>
        )
      }
    >
      {issued ? (
        <div className="stack">
          <span>令牌只显示一次，请妥善保存。</span>
          {status && <span aria-live="polite">{status}</span>}
          <div className="line">
            <input
              className="input mono fill"
              aria-label="令牌"
              type={visible ? 'text' : 'password'}
              readOnly
              ref={field}
              autoComplete="off"
            />
            <button
              className="icon-btn"
              type="button"
              onClick={() => setVisible(!visible)}
              aria-label={visible ? '隐藏' : '显示'}
            >
              {visible ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
      ) : (
        <form
          className="stack"
          id="issue"
          onSubmit={async (e) => {
            e.preventDefault()
            const form = new FormData(e.currentTarget)
            setBusy(true)
            try {
              const { data } = await request(
                api.POST('/api/v1/mcp/tokens', {
                  body: {
                    label: String(form.get('label')).trim(),
                    scopes: access,
                    days: Number(form.get('days')),
                    currency: String(form.get('currency') || 'USD'),
                    dailyCallLimit: Number(form.get('calls')),
                    dailyLimitMinor: Number(form.get('amount')),
                  },
                }),
              )
              pending.current = data.token
              setIssued(true)
              query.invalidateQueries({ queryKey: ['tokens'] })
            } catch (err) {
              setError(message(err))
            } finally {
              setBusy(false)
            }
          }}
        >
          <div className="line">
            <label className="field fill">
              名称
              <input className="input" name="label" required maxLength={80} placeholder="Codex" />
            </label>
            <label className="field">
              有效天数
              <input
                className="input short-num"
                name="days"
                type="number"
                defaultValue={30}
                required
                min={1}
                max={90}
              />
            </label>
          </div>
          <fieldset className="scope-list">
            <legend>授权范围</legend>
            {(Object.keys(scopes) as Model['Access'][]).map((key) => (
              <label className="check" key={key}>
                <input
                  type="checkbox"
                  checked={access.includes(key)}
                  onChange={(e) =>
                    setAccess(e.target.checked ? [...access, key] : access.filter((k) => k !== key))
                  }
                />
                {scopes[key]}
              </label>
            ))}
          </fieldset>
          {paid && (
            <>
              <p>启用后，客户端可在每日限额内直接发起付费生成。</p>
              <div className="line wrap">
                <label className="field">
                  币种
                  <select className="select" name="currency">
                    <option>USD</option>
                    <option>CNY</option>
                  </select>
                </label>
                <label className="field fill">
                  每日金额上限（分）
                  <input className="input" type="number" name="amount" min={1} max={1000000000} required />
                </label>
                <label className="field fill">
                  每日次数上限
                  <input className="input" name="calls" type="number" required min={1} max={1000000} />
                </label>
              </div>
            </>
          )}
          {error && (
            <span className="error" role="alert">
              {error}
            </span>
          )}
        </form>
      )}
    </Dialog>
  )
}

function Tokens() {
  const query = useQueryClient()
  const [mint, setMint] = useState(false)
  const [revoking, setRevoking] = useState<Model['TokenView']>()
  const [page, paginate] = useState({ page: 1, pageSize: 12 })
  const tokens = useQuery({
    queryKey: ['tokens', page],
    queryFn: () => request(api.GET('/api/v1/mcp/tokens', { params: { query: page } })),
  })
  const [busy, setBusy] = useState(false)
  return (
    <section className="panel stack">
      <div className="line spread">
        <h2>访问令牌</h2>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setMint(true)}>
          <Plus size={14} />
          签发令牌
        </button>
      </div>
      {tokens.isPending ? (
        <Busy />
      ) : tokens.isError ? (
        <Failure error={tokens.error} retry={() => tokens.refetch()} />
      ) : (
        <>
          {!tokens.data.data.length && <span className="muted">暂无令牌</span>}
          {tokens.data.data.map((t) => (
            <div key={t.id} className="setting-row line spread">
              <div className="fill">
                <b>{t.label}</b> <span className="muted mono">{t.prefix}…</span>
                <div className="muted">
                  {t.scopes.map((k) => scopes[k as Model['Access']]).join(' · ')}　
                  {new Date(t.expiresAt).toLocaleDateString()} 到期
                </div>
                {t.dailyLimitMinor > 0 && (
                  <div>
                    每日 {t.currency} {(t.dailyLimitMinor / 100).toFixed(2)} · {t.dailyCallLimit} 次
                  </div>
                )}
              </div>
              {t.revokedAt ? (
                <span className="muted">已撤销</span>
              ) : new Date(t.expiresAt).getTime() < Date.now() ? (
                <span className="muted">已过期</span>
              ) : (
                <button type="button" className="btn btn-danger btn-xs" onClick={() => setRevoking(t)}>
                  撤销
                </button>
              )}
            </div>
          ))}
          {(tokens.data.meta.total ?? 0) > 12 && (
            <Pager
              page={page.page}
              size={page.pageSize}
              total={tokens.data.meta.total ?? 0}
              onChange={(p, n) => paginate({ page: p, pageSize: n })}
            />
          )}
        </>
      )}
      {mint && <Mint close={() => setMint(false)} />}
      {revoking && (
        <Confirm
          title="撤销令牌"
          description={`「${revoking.label}」将立即停止接受新调用。`}
          danger
          confirm="撤销"
          busy={busy}
          onClose={() => setRevoking(undefined)}
          onConfirm={async () => {
            setBusy(true)
            try {
              await request(
                api.POST('/api/v1/mcp/tokens/{token_id}/revoke', {
                  params: { path: { token_id: revoking.id } },
                }),
              )
              await query.invalidateQueries({ queryKey: ['tokens'] })
              setRevoking(undefined)
            } catch (e) {
              notify(message(e))
            } finally {
              setBusy(false)
            }
          }}
        />
      )}
    </section>
  )
}

export function McpSettings() {
  const me = useIdentity()
  const catalog = useQuery({ queryKey: ['catalog'], queryFn: () => request(api.GET('/api/v1/mcp/catalog')) })
  const [format, switchFormat] = useState('http')
  if (catalog.isPending) return <Busy />
  if (catalog.isError) return <Failure error={catalog.error} retry={() => catalog.refetch()} />
  const { endpoint, tools, resources } = catalog.data.data
  const snippet =
    format === 'http'
      ? `[mcp_servers.creator_studio]
url = "${endpoint}"
bearer_token_env_var = "CREATOR_STUDIO_TOKEN"`
      : format === 'stdio'
        ? `[mcp_servers.creator_studio]
command = "uv"
args = ["--directory", "/path/to/creator-studio/apps/api", "run", "--frozen", "python", "-m", "app.cli", "mcp-stdio"]
env_vars = ["CREATOR_STUDIO_TOKEN"]`
        : JSON.stringify(
            {
              mcpServers: {
                'creator-studio': {
                  url: endpoint,
                  headers: { Authorization: `Bearer \${CREATOR_STUDIO_TOKEN}` },
                },
              },
            },
            null,
            2,
          )
  return (
    <>
      <section className="panel stack">
        <div className="line spread wrap">
          <h2>客户端配置</h2>
          <select
            className="select output-model"
            aria-label="客户端配置"
            value={format}
            onChange={(e) => switchFormat(e.target.value)}
          >
            <option value="http">Codex · HTTP</option>
            {me.mode === 'local' && <option value="stdio">Codex · Stdio</option>}
            <option value="json">通用 JSON</option>
          </select>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => copy(snippet)}>
            <Copy size={14} />
            复制配置
          </button>
        </div>
        <pre className="code-box">{snippet}</pre>
        <div className="line spread wrap">
          <span className="muted">
            {tools.length} 个工具 · {resources.length} 类资源
          </span>
          <div className="line">
            <a className="btn btn-secondary btn-sm" href="/api/v1/mcp/skill" download="image-creation.zip">
              <Download size={14} />
              下载 Skill
            </a>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={async () => {
                const res = await catalog.refetch()
                if (res.isSuccess) notify('已刷新')
              }}
            >
              刷新工具
            </button>
          </div>
        </div>
      </section>
      {me.role === 'owner' && <Tokens />}
      <section className="panel stack">
        <h2>MCP 工具</h2>
        {tools.map((t) => (
          <div key={t.name} className="setting-row">
            <b className="mono">{t.name}</b>
            <div className="muted">{t.description}</div>
          </div>
        ))}
      </section>
    </>
  )
}

const auditStatus: Record<string, string> = {
  denied: '已拒绝',
  failed: '失败',
  received: '已接收',
  succeeded: '成功',
}
export function CallHistory() {
  const [page, paginate] = useState({ page: 1, pageSize: 12 })
  const logs = useQuery({
    queryKey: ['calls', page],
    queryFn: () => request(api.GET('/api/v1/mcp/calls', { params: { query: page } })),
    refetchInterval: 15000,
  })
  if (logs.isPending) return <Busy />
  if (logs.isError) return <Failure error={logs.error} retry={() => logs.refetch()} />
  return (
    <section className="panel stack">
      <h2>调用记录</h2>
      {!logs.data.data.length && <Empty text="暂无调用" />}
      {logs.data.data.map((row) => (
        <div key={row.id} className="setting-row line spread wrap">
          <div>
            <b className="mono">{row.tool}</b>
            <div className="muted">
              {row.prefix}…　{row.skillVersion}
            </div>
          </div>
          {row.taskId && (
            <Link
              className="audit-link"
              to={
                row.groupIds.length === 1
                  ? `/studio/image?group=${row.groupIds[0]}`
                  : `/studio/image?task=${row.taskId}`
              }
            >
              {row.title || '查看任务'} {row.groupIds.length > 1 ? `· ${row.groupIds.length} 组` : ''}
            </Link>
          )}
          {row.tool === 'image_generate' && row.currency && (
            <span className="muted">实扣 {money(row.chargedMinor, row.currency)}</span>
          )}
          <span className="muted">{new Date(row.createdAt).toLocaleString()}</span>
          <span>{auditStatus[row.status]}</span>
        </div>
      ))}
      <Pager
        page={page.page}
        size={page.pageSize}
        total={logs.data.meta.total ?? 0}
        onChange={(p, n) => paginate({ page: p, pageSize: n })}
      />
    </section>
  )
}
