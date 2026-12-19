import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useIdentity } from '../../app/Session'
import { notify } from '../../app/ui'
import { Busy, Failure } from '../../components/State'
import { api, request } from '../../lib/api-client'
import { money, useAction, useModels } from '../../lib/queries'
export function Models() {
  const query = useQueryClient()
  const models = useModels()
  const me = useIdentity()
  const action = useAction()
  const [model, setModel] = useState('')
  if (models.isPending) return <Busy />
  if (models.isError) return <Failure error={models.error} retry={() => models.refetch()} />
  const current =
    models.data.find((m) => m.id === model) ??
    models.data.find((m) => m.ready && m.provider !== 'harness') ??
    models.data[0]
  const canEdit = me.role === 'owner' && !me.demo && current?.provider !== 'harness'
  const saved = models.data.find((m) => m.provider === current?.provider && m.ready)
  const client = current?.provider === 'harness'
  if (!current) return <div className="empty-box">暂无可用模型</div>
  return (
    <section className="panel stack">
      <div className="line spread wrap">
        <h2>图像生成</h2>
        <span className="muted">{client ? '由客户端生图' : current.ready ? '已配置' : '待配置'}</span>
      </div>
      <form
        className="stack"
        key={current.id}
        onSubmit={(e) => {
          e.preventDefault()
          const form = e.currentTarget
          const info = new FormData(form)
          void action.run(async () => {
            await request(
              api.PUT('/api/v1/image/providers/{provider_id}', {
                params: { path: { provider_id: current.provider } },
                body: {
                  model: current.id,
                  apiKey: String(info.get('apiKey')) || undefined,
                  ceilingMinor: Math.round(Number(info.get('price')) * 100),
                  currency: info.get('currency') === 'CNY' ? 'CNY' : 'USD',
                },
              }),
            )
            form.reset()
            await query.invalidateQueries({ queryKey: ['models'] })
            notify('模型已保存')
          })
        }}
      >
        <label className="field">
          模型
          <select className="select" value={current.id} onChange={(e) => setModel(e.target.value)}>
            {models.data.map((row) => (
              <option key={row.id} value={row.id}>
                {row.title}
              </option>
            ))}
          </select>
        </label>
        <div className="line muted wrap">
          <span>最多 {current.maxReferences} 张参考</span>
          <span>{client ? '无需 Studio API Key' : current.mock ? '测试样片 · 0 费用' : '1K'}</span>
          {current.ceilingMinor ? (
            <span>单张上限 {money(current.ceilingMinor, current.currency)}</span>
          ) : null}
        </div>
        {canEdit && (
          <>
            <label className="field">
              {current.provider === 'openai' ? 'OpenAI' : 'Gemini'} API Key
              <input
                className="input"
                autoComplete="off"
                type="password"
                name="apiKey"
                required={!saved}
                placeholder={saved ? '保持已保存的密钥' : ''}
              />
            </label>
            <div className="line wrap">
              <label className="field">
                计费币种
                <select className="select" name="currency" defaultValue={current.currency}>
                  <option>USD</option>
                  <option>CNY</option>
                </select>
              </label>
              <label className="field">
                单张金额上限
                <input
                  type="number"
                  className="input"
                  name="price"
                  min="0.01"
                  max="10000"
                  step="0.01"
                  defaultValue={saved?.ceilingMinor ? saved.ceilingMinor / 100 : ''}
                  required
                />
              </label>
            </div>
            {action.error && (
              <div className="error" role="alert">
                {action.error}
              </div>
            )}
            <button type="submit" className="btn btn-primary" disabled={action.busy}>
              保存模型
            </button>
          </>
        )}
      </form>
    </section>
  )
}
