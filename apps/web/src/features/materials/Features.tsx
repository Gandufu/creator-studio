import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Dialog } from '../../components/Dialog'
import { Pager } from '../../components/Pager'
import { Empty, Failure } from '../../components/State'
import { api, type Model, request } from '../../lib/api-client'
import { src } from '../../lib/assets'
import { useAction } from '../../lib/queries'
import { type Kind, num } from '../creation/types'
import { channels, chooseView, cropStyle, type Edit, type Filters, useLibrary } from './data'

const titles: Record<string, string> = {
  group: '我的分组',
  category: '角色性质',
  gender: '性别设定',
  age: '年龄设定',
  face: '脸型',
  build: '体型',
  feature: '辨识特征',
  motion: '动作',
  prop: '道具',
  camera: '机位',
  framing: '景别',
  style: '风格',
  cut: '形制',
  piece: '单品',
  era: '年代',
  fabric: '面料',
  color: '颜色',
  orientation: '朝向',
}
const fields = {
  person: ['group', 'category', 'gender', 'age', 'face', 'build', 'feature'],
  wear: ['style', 'cut', 'piece', 'era', 'fabric', 'color'],
  pose: ['motion', 'prop', 'orientation', 'framing'],
}
const common: Record<string, string[]> = {
  category: ['真人', '虚拟人物', '动漫角色', '非人角色'],
  gender: ['女性', '男性', '中性', '其他'],
  age: ['儿童', '少年', '青年', '中年', '老年'],
}
export function words(text: string) {
  return Array.from(
    new Set(
      text
        .split(/[、,，·\n]+/)
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  )
}
const numeric = (s: string) => (s ? Number(s) : undefined)
export function fromForm(kind: Kind, form: FormData, value: Edit): Edit {
  const features = { ...value.profile?.features }
  for (const k of fields[kind]) features[k] = words(String(form.get(k) ?? ''))
  const profile = { ...value.profile, features, heightCm: numeric(String(form.get('height') ?? '')) }
  return {
    ...value,
    profile,
    tags: words(String(form.get('tags') ?? '')),
    name: String(form.get('name') ?? value.name).trim(),
  }
}
export function Fields({ kind, draft }: { kind: Kind; draft: Edit }) {
  return (
    <>
      <div className="feature-form">
        {fields[kind].map((k) => (
          <label key={k} className="field">
            {titles[k]}
            <input
              name={k}
              className="input"
              defaultValue={draft.profile?.features?.[k]?.join('、')}
              list={common[k] ? `choices-${k}` : undefined}
              placeholder="多个用顿号分隔"
            />
            {common[k] && (
              <datalist id={`choices-${k}`}>
                {common[k].map((label) => (
                  <option key={label} value={label}>
                    {label}
                  </option>
                ))}
              </datalist>
            )}
          </label>
        ))}
        {kind === 'person' && (
          <label className="field">
            身高 · cm
            <input
              type="number"
              max="500"
              min="1"
              className="input"
              name="height"
              defaultValue={draft.profile?.heightCm ?? ''}
            />
          </label>
        )}
      </div>
      <label className="field">
        标签
        <input className="input" name="tags" defaultValue={draft.tags?.join('、')} />
      </label>
    </>
  )
}

function Group({ close }: { close: () => void }) {
  const [members, set] = useState<Record<string, number>>({})
  const [page, go] = useState({ page: 1, pageSize: 12, q: '' })
  const data = useLibrary({ kind: 'person', ...page })
  const action = useAction()
  const cache = useQueryClient()
  return (
    <Dialog
      title="新建人物分组"
      busy={action.busy}
      onClose={close}
      footer={
        <button
          className="btn btn-primary"
          type="submit"
          form="assign-members"
          disabled={!Object.keys(members).length || action.busy}
        >
          创建分组
        </button>
      }
    >
      <form
        id="assign-members"
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          const name = String(new FormData(e.currentTarget).get('group')).trim()
          void action.run(async () => {
            await request(api.POST('/api/v1/image/materials/people/group', { body: { name, members } }))
            await cache.invalidateQueries({ queryKey: ['materials'] })
            close()
          })
        }}
      >
        <input
          name="group"
          placeholder="分组名称"
          aria-label="分组名称"
          maxLength={64}
          className="input"
          required
        />
        <input
          type="search"
          placeholder="搜索角色"
          className="input"
          onChange={(e) => go({ ...page, q: e.target.value, page: 1 })}
        />
        <div className="member-grid">
          {data.data?.items.map(({ material: m }) => {
            const v = chooseView(m)
            return (
              <label className="line" key={m.materialId}>
                <input
                  type="checkbox"
                  checked={!!members[m.materialId]}
                  onChange={() =>
                    set((prev) => {
                      const next = { ...prev }
                      if (next[m.materialId]) delete next[m.materialId]
                      else next[m.materialId] = m.revision
                      return next
                    })
                  }
                />
                {v && <img src={src(v.assetId, 256)} alt="" style={cropStyle(v.crop)} />}
                <span className="truncate">
                  {num(m.number)} {m.name}
                </span>
              </label>
            )
          })}
        </div>
        {data.isError && <Failure error={data.error} />}
        {data.data?.total === 0 && <Empty text="暂无人物" />}
        {(data.data?.total ?? 0) > 12 && (
          <Pager
            page={page.page}
            size={page.pageSize}
            total={data.data?.total ?? 0}
            onChange={(n, size) => go({ ...page, page: n, pageSize: size })}
          />
        )}
        {action.error && (
          <span className="error" role="alert">
            {action.error}
          </span>
        )}
      </form>
    </Dialog>
  )
}
type Props = {
  kind: Kind
  options?: Model['MaterialFacets']
  filter: Filters
  update: (value: Filters) => void
  reset: () => void
  canEdit: boolean
}
const toggle = (prev: string[] | undefined, item: string) =>
  prev?.includes(item) ? prev.filter((x) => x !== item) : [...(prev ?? []), item]
export function Facets({ kind, options, filter, update, reset, canEdit }: Props) {
  const [creating, setCreating] = useState(false)
  const ids = fields[kind].filter((x) => x !== 'style' && x !== 'framing')
  const people = kind === 'person'
  const facet = (k: string) => {
    const counts = options?.counts[k] ?? {}
    const labels = Array.from(new Set([...(common[k] ?? []), ...Object.keys(counts)]))
    if (!labels.length && k !== 'group') return null
    return (
      <section key={k}>
        <h4>
          {titles[k]}{' '}
          {k === 'group' && canEdit && (
            <button type="button" onClick={() => setCreating(true)} data-new-group>
              ＋ 新建
            </button>
          )}
        </h4>
        <div>
          {labels.map((label) => {
            const key = `${k}=${label}`
            return (
              <button
                key={label}
                type="button"
                data-rc-key={k === 'group' ? 'groups' : k}
                disabled={!counts[label]}
                aria-pressed={filter.features?.includes(key) ?? false}
                onClick={() => update({ features: toggle(filter.features, key) })}
              >
                {label}
                {k === 'group' && <small>{counts[label]}</small>}
              </button>
            )
          })}
        </div>
      </section>
    )
  }
  return (
    <aside className="at-facets">
      <div className="at-facet-title">
        <b>筛选</b>
        <button type="button" onClick={reset}>
          {people ? '清空筛选' : '重置'}
        </button>
      </div>
      {ids.map(facet)}
      {people && (
        <section>
          <h4>身高 · cm</h4>
          <div className="ac-range">
            <input
              className="input"
              type="number"
              aria-label="最低身高"
              placeholder="最低"
              min={1}
              max={500}
              value={filter.minHeight ?? ''}
              onChange={(e) => update({ minHeight: numeric(e.target.value) })}
            />
            –
            <input
              className="input"
              type="number"
              aria-label="最高身高"
              placeholder="最高"
              min={1}
              max={500}
              value={filter.maxHeight ?? ''}
              onChange={(e) => update({ maxHeight: numeric(e.target.value) })}
            />
          </div>
        </section>
      )}
      {!!options?.angles.length && (
        <section>
          <h4>
            {people ? '身份参考' : kind === 'pose' ? '机位' : '视图'}
            {people && <small>同时具备</small>}
          </h4>
          <div>
            {options.angles.map((label) => (
              <button
                type="button"
                key={label}
                aria-pressed={filter.angles?.includes(label) ?? false}
                onClick={() => update({ angles: toggle(filter.angles, label) })}
              >
                {label}
              </button>
            ))}
          </div>
        </section>
      )}
      {kind === 'pose' && (
        <>
          <section>
            <h4>通道</h4>
            <div>
              {Object.entries(channels)
                .filter(([k]) => options?.channels.includes(k))
                .map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={filter.channel === key}
                    onClick={() =>
                      update({ channel: filter.channel === key ? null : (key as Model['Channel']) })
                    }
                  >
                    {label}
                  </button>
                ))}
            </div>
          </section>
          {facet('framing')}
        </>
      )}
      {creating && <Group close={() => setCreating(false)} />}
    </aside>
  )
}
