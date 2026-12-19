import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { Cloud, Copy, Folder, Settings2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useIdentity } from '../../app/Session'
import { copy, notify } from '../../app/ui'
import { Dialog } from '../../components/Dialog'
import { Busy, Empty, Failure } from '../../components/State'
import { api, type Model, request } from '../../lib/api-client'
import { pickFromDrive } from '../../lib/google-picker'
import { useAction, useDrive } from '../../lib/queries'
import { DriveQueue } from './DriveQueue'

type Connection = Model['ConnectionView']
const home = '/admin/drive'
export function DriveStatus() {
  const { data: d, isError } = useDrive()
  const state = isError
    ? '待检查'
    : !d
      ? '…'
      : !d.connected
        ? '未连接'
        : d.blocked
          ? `待处理 ${d.blocked}`
          : !d.autoSync
            ? '已暂停'
            : d.unsynced
              ? `待同步 ${d.unsynced}`
              : d.missing
                ? `待补传 ${d.missing}`
                : '已连接'
  return (
    <Link to={home} className="drive-status" title={state}>
      <span
        className={`dot ${!d?.connected ? 'muted' : d.blocked || d.unsynced || !d.autoSync ? 'warn' : ''}`}
      />
      <span>Drive {state}</span>
    </Link>
  )
}

function Config({ connection, close }: { connection: Connection; close: () => void }) {
  const a = useAction()
  const cache = useQueryClient()
  return (
    <Dialog
      title="Google 应用"
      onClose={close}
      busy={a.busy}
      footer={
        <button type="submit" form="drive-config" className="btn btn-primary" disabled={a.busy}>
          保存配置
        </button>
      }
    >
      <form
        id="drive-config"
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget)
          void a.run(async () => {
            const body = {
              clientId: String(form.get('id')),
              clientSecret: String(form.get('secret')) || undefined,
              pickerAppId: String(form.get('app')) || undefined,
              pickerKey: String(form.get('key')) || undefined,
            }
            await request(api.PUT('/api/v1/drive/config', { body }))
            await cache.invalidateQueries({ queryKey: ['drive'] })
            close()
            notify('配置已保存')
          })
        }}
      >
        <div className="field">
          回调地址
          <div className="line">
            <code className="code-box fill">{connection.callbackUrl}</code>
            <button
              type="button"
              className="icon-btn"
              aria-label="复制回调地址"
              onClick={() => copy(connection.callbackUrl)}
            >
              <Copy size={15} />
            </button>
          </div>
        </div>
        <label className="field">
          OAuth 客户端 ID
          <input className="input" name="id" defaultValue={connection.clientId} autoComplete="off" required />
        </label>
        <label className="field">
          客户端密钥
          <input
            className="input"
            name="secret"
            type="password"
            required={!connection.configured}
            autoComplete="off"
            placeholder={connection.configured ? '保持已保存的密钥' : ''}
          />
        </label>
        <label className="field">
          Picker 应用编号
          <input
            className="input"
            name="app"
            inputMode="numeric"
            defaultValue={connection.pickerAppId ?? ''}
          />
        </label>
        <label className="field">
          Picker API Key
          <input className="input" name="key" type="password" autoComplete="off" />
        </label>
        {a.error && (
          <span className="error" role="alert">
            {a.error}
          </span>
        )}
      </form>
    </Dialog>
  )
}

type Choice = { id: string; name: string }
function Folders({ select, close }: { select: (f: Choice) => void; close: () => void }) {
  const [tab, setTab] = useState('已授权')
  const [name, rename] = useState('Creator Studio')
  const [id, setId] = useState('')
  const [choice, choose] = useState<Choice>()
  const action = useAction()
  const list = useInfiniteQuery({
    queryKey: ['drive', 'folders'],
    queryFn: ({ pageParam }) =>
      request(api.GET('/api/v1/drive/folders', { params: { query: { cursor: pageParam } } })),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.data.nextPage ?? undefined,
  })
  const entries = list.data?.pages.flatMap((p) => p.data.items) ?? []
  function apply() {
    if (tab === '已授权' && choice) return select(choice)
    if (tab === '输入 ID') return select({ id: id.trim(), name: id.trim() })
    void action.run(async () => {
      const folder = await request(api.POST('/api/v1/drive/folders', { body: { name: name.trim() } }))
      select(folder.data)
    })
  }
  const valid = tab === '已授权' ? choice : tab === '新建' ? name.trim() : id.trim()
  return (
    <Dialog
      title="保存目录"
      busy={action.busy}
      onClose={close}
      footer={
        <button type="button" className="btn btn-primary" disabled={!valid || action.busy} onClick={apply}>
          下一步
        </button>
      }
    >
      <div className="stack">
        <div className="pill-row">
          {['已授权', '新建', '输入 ID'].map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={t === tab}
              className={`pill ${t === tab ? 'active' : ''}`}
              onClick={() => {
                action.clear()
                setTab(t)
              }}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === '已授权' &&
          (list.isError ? (
            <Failure error={list.error} retry={() => list.refetch()} />
          ) : list.isPending ? (
            <Busy />
          ) : (
            <>
              {!entries.length && <Empty text="还没有可用文件夹" />}
              {entries.map((item) => (
                <label key={item.id} className="line folder-choice">
                  <input
                    type="radio"
                    name="target"
                    checked={item.id === choice?.id}
                    onChange={() => choose(item)}
                    disabled={!item.writable}
                  />
                  <Folder size={16} />
                  <span>{item.name}</span>
                  {!item.writable && <small>只读</small>}
                </label>
              ))}
              {list.hasNextPage && (
                <button type="button" className="btn btn-secondary" onClick={() => list.fetchNextPage()}>
                  加载更多
                </button>
              )}
            </>
          ))}
        {tab === '新建' && (
          <label className="field">
            文件夹名称
            <input className="input" value={name} onChange={(e) => rename(e.target.value)} maxLength={120} />
          </label>
        )}
        {tab === '输入 ID' && (
          <label className="field">
            文件夹 ID
            <input className="input" value={id} onChange={(e) => setId(e.target.value)} maxLength={256} />
          </label>
        )}
        {action.error && (
          <div className="error" role="alert">
            {action.error}
          </div>
        )}
      </div>
    </Dialog>
  )
}

type Confirmation = 'start' | 'stop' | 'disconnect' | 'switch' | 'target' | 'backfill'
function Account({ d }: { d: Connection }) {
  const [params, setParams] = useSearchParams()
  const [modal, show] = useState<Confirmation | 'config' | 'folders' | null>(
    params.get('oauth') === 'connected' && d.pendingAccount ? 'folders' : null,
  )
  const cache = useQueryClient()
  const a = useAction()
  const [choice, choose] = useState<Choice>()
  const [backfill, setBackfill] = useState(false)
  const close = () => {
    show(null)
    a.clear()
    setBackfill(false)
    if (params.has('oauth')) setParams({}, { replace: true })
  }
  const select = (c: Choice) => {
    choose(c)
    show('target')
  }
  const connect = () =>
    a.run(async () => {
      const auth = await request(api.POST('/api/v1/drive/oauth/start'))
      window.location.assign(auth.data.url)
    })
  const owner = useIdentity().role === 'owner'
  const confirm = modal && modal !== 'config' && modal !== 'folders' ? modal : null
  const details: Record<Confirmation, [string, string, string]> = {
    target: [
      '确认目录',
      `${d.pendingAccount ?? d.account} · ${choice?.name}，更换账号或目录后需重新开启自动保存。`,
      '使用目录',
    ],
    switch: ['切换账号', '授权新账号后，须单独确认目录和补传范围。', '继续'],
    start: [
      '开启自动保存',
      '新上传的原图、生成版本和成品清单将存入所选目录，包含待审和已取消的照片。',
      '开启',
    ],
    stop: ['暂停自动保存', '暂停云盘传输，保留未同步文件和原有云端副本。', '暂停'],
    backfill: [
      '补传图片',
      `将尚未映射的 ${d.missing} 张原图补传到 ${d.account} 的「${d.folderName}」。`,
      '确认补传',
    ],
    disconnect: ['断开连接', '将停止同步并清除本机授权，已存入云盘的文件会保留。', '断开'],
  }
  const submit = (type: Confirmation) => {
    if (type === 'switch') return connect()
    void a.run(async () => {
      if (type === 'target' && choice)
        await request(
          api.PUT('/api/v1/drive/destination', { body: { folderId: choice.id, confirmed: true } }),
        )
      else if (type === 'disconnect')
        await request(api.POST('/api/v1/drive/disconnect', { params: { query: { confirmed: 'yes' } } }))
      else
        await request(
          api.PUT('/api/v1/drive/auto-sync', {
            body: { enabled: type !== 'stop', backfill: type === 'backfill' || backfill, confirmed: true },
          }),
        )
      await cache.invalidateQueries({ queryKey: ['drive'] })
      close()
    })
  }
  const outcome = params.get('oauth')
  return (
    <section className="panel stack">
      <div className="line spread wrap">
        <h2 className="line">
          <Cloud size={18} />
          Google Drive {d.sandbox && <span className="muted">· 测试环境</span>}
        </h2>
        {owner && !d.sandbox && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => show('config')}>
            <Settings2 size={14} />
            应用配置
          </button>
        )}
      </div>
      <div className="line spread wrap setting-row">
        <div className="stack">
          <b>{d.pendingAccount ?? d.account ?? (d.connected ? '已连接' : '未连接')}</b>
          {d.folderName && (
            <span className="line">
              <Folder size={16} />
              {d.folderName}
            </span>
          )}
        </div>
        {owner && (
          <div className="line wrap">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={a.busy}
              onClick={() => (d.connected ? show('switch') : d.configured ? connect() : show('config'))}
            >
              {d.connected ? '换账号' : d.configured ? '连接云盘' : '配置应用'}
            </button>
            {(d.pendingAccount || d.connected) && (
              <>
                <button type="button" className="btn btn-secondary" onClick={() => show('folders')}>
                  {d.folderName && !d.pendingAccount ? '更换目录' : '选择目录'}
                </button>
                {d.pickerAppId && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={a.busy}
                    onClick={() =>
                      a.run(async () => {
                        const c = await pickFromDrive(true)
                        if (c) select(c)
                      })
                    }
                  >
                    Picker
                  </button>
                )}
                <button type="button" className="btn btn-ghost" onClick={() => show('disconnect')}>
                  断开
                </button>
              </>
            )}
          </div>
        )}
      </div>
      {d.connected && (
        <div className="line spread wrap setting-row">
          <div>
            <b>自动保存 · {d.autoSync ? '已开启' : '已关闭'}</b>
            <div className="muted">
              待同步 {d.unsynced} · 待处理 {d.blocked} · 未补传 {d.missing}
            </div>
          </div>
          {owner && (
            <div className="line wrap">
              {d.autoSync && d.missing > 0 && (
                <button type="button" className="btn btn-secondary" onClick={() => show('backfill')}>
                  补传图片
                </button>
              )}
              <button
                type="button"
                className={`btn ${d.autoSync ? 'btn-secondary' : 'btn-primary'}`}
                onClick={() => show(d.autoSync ? 'stop' : 'start')}
              >
                {d.autoSync ? '暂停' : '开启'}
              </button>
            </div>
          )}
        </div>
      )}
      {outcome === 'cancelled' && <span className="muted">已取消授权</span>}
      {outcome === 'failed' && (
        <span className="error" role="alert">
          授权失败，请重新连接
        </span>
      )}
      {a.error && !confirm && (
        <div className="error" role="alert">
          {a.error}
        </div>
      )}
      {modal === 'config' && <Config connection={d} close={close} />}
      {modal === 'folders' && <Folders select={select} close={close} />}
      {confirm && (
        <Dialog
          title={details[confirm][0]}
          onClose={close}
          busy={a.busy}
          footer={
            <>
              <button type="button" className="btn btn-secondary" disabled={a.busy} onClick={close}>
                取消
              </button>
              <button
                type="button"
                className={`btn ${confirm === 'disconnect' ? 'btn-danger' : 'btn-primary'}`}
                disabled={a.busy}
                onClick={() => submit(confirm)}
              >
                {details[confirm][2]}
              </button>
            </>
          }
        >
          <div className="stack">
            <p>{details[confirm][1]}</p>
            {confirm === 'start' && (d.missing > 0 || d.unsynced > 0) && (
              <label className="check">
                <input type="checkbox" checked={backfill} onChange={(e) => setBackfill(e.target.checked)} />
                同时补传已有图片和暂停的任务
              </label>
            )}
            {a.error && (
              <div className="error" role="alert">
                {a.error}
              </div>
            )}
          </div>
        </Dialog>
      )}
    </section>
  )
}
export function Drive() {
  const connection = useDrive()
  if (connection.isPending) return <Busy />
  if (connection.isError) return <Failure error={connection.error} retry={() => connection.refetch()} />
  return (
    <>
      <Account d={connection.data} />
      {connection.data.connected && <DriveQueue enabled={connection.data.autoSync} />}
    </>
  )
}
