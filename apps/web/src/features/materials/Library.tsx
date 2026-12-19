import { SlidersHorizontal, Upload } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useIdentity } from '../../app/Session'
import { Pager } from '../../components/Pager'
import { Busy, Empty, Failure } from '../../components/State'
import { useAction } from '../../lib/queries'
import type { Kind } from '../creation/types'
import { PersonCard, ViewCard } from './Cards'
import {
  createFrom,
  type Filters,
  headings,
  home,
  type Item,
  type Select,
  symbol,
  useFacets,
  useLibrary,
} from './data'
import { Facets } from './Features'
import './library.css'

const sizes = [12, 24, 48]
const placeholders = {
  person: '搜索编号、姓名或特征',
  pose: '搜索动作、道具、机位',
  wear: '搜索风格、面料、颜色',
}
function useFilters(kind: Kind) {
  const [params, replace] = useSearchParams()
  const size = Number(params.get('size'))
  const height = (key: string) => Math.max(0, Math.min(500, Number(params.get(key)))) || undefined
  const filters: Filters = {
    q: params.get('q') ?? '',
    kind,
    page: Math.min(1000000, Math.max(1, Math.floor(Number(params.get('page')) || 1))),
    pageSize: sizes.includes(size) ? size : 12,
    features: params.getAll('features'),
    angles: params.getAll('angles'),
    tags: params.getAll('tags'),
    minHeight: height('minHeight'),
    maxHeight: height('maxHeight'),
    channel: params.get('channel') as Filters['channel'],
    completeness: params.get('completeness') as Filters['completeness'],
  }
  const update = (next: Filters) => {
    const copy = new URLSearchParams(params)
    for (const [key, value] of Object.entries({ page: 1, ...next })) {
      const name = key === 'pageSize' ? 'size' : key
      copy.delete(name)
      if (!value || (name === 'page' && value === 1)) continue
      if (Array.isArray(value)) for (const item of value) copy.append(name, item)
      else copy.set(name, String(value))
    }
    replace(copy, { replace: true })
  }
  const reset = () => replace({}, { replace: true })
  const toggleViews = (views: boolean) => {
    const p = new URLSearchParams(params)
    p.delete('page')
    if (views) p.set('layout', 'views')
    else p.delete('layout')
    replace(p, { replace: true })
  }
  return { filters, update, reset, views: kind !== 'person' && params.get('layout') === 'views', toggleViews }
}
export function Library({ kind }: { kind: Kind }) {
  const canUse = useIdentity().role !== 'viewer'
  const navigate = useNavigate()
  const { filters, update, reset, views, toggleViews } = useFilters(kind)
  const [mobileFilter, show] = useState(false)
  const rows = useLibrary(filters, views)
  const options = useFacets(kind)
  const action = useAction()
  const people = kind === 'person'
  const outlet = home[kind]
  const open: Select = (m, v) =>
    navigate(`${outlet}/${m.materialId}?slot=${v.slot}`, {
      state: { back: location.pathname + location.search },
    })
  const use: Select = (m, v) =>
    void action.run(async () => {
      navigate(await createFrom(m, v))
    })
  const near = (item: Item) => {
    const field = kind === 'pose' ? 'motion' : 'style'
    const val = item.profile.features?.[field]?.[0]
    if (val) update({ features: [`${field}=${val}`], angles: [], channel: undefined, q: '' })
    else if (item.tags.length) update({ tags: item.tags })
    else update({ angles: item.views.slice(0, 1).map((x) => x.angle ?? '') })
  }
  const count = rows.data?.total ?? 0
  const style = filters.features?.find((f) => f.startsWith('style='))?.slice(6)
  const setStyle = (value?: string) =>
    update({
      features: [
        ...(filters.features?.filter((f) => !f.startsWith('style=')) ?? []),
        ...(value ? [`style=${value}`] : []),
      ],
    })
  return (
    <section className={`page-wide at-page${people ? ' rc-library rc-list' : ''}`}>
      <div className="hub-heading">
        <h1>{headings[kind]}</h1>
        {canUse && (
          <div className="hub-actions">
            {!people && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => navigate(`${outlet}/new?mode=extract`)}
              >
                照片提取
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate(`${outlet}/new?mode=import`)}
            >
              <Upload size={14} />
              导入{people ? '角色卡' : symbol[kind]}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => navigate(`${outlet}/new`)}>
              ＋ {people ? '新建角色' : kind === 'wear' ? '生成穿搭' : '创建白模'}
            </button>
          </div>
        )}
      </div>
      {action.error && (
        <span className="error" role="alert">
          {action.error}
        </span>
      )}
      <div className={`at-browser ${people ? 'rc-browser' : 'at-host'}`} data-at-kind={kind}>
        <div className="at-toolbar">
          <input
            className="input"
            type="search"
            aria-label={`搜索${symbol[kind]}`}
            placeholder={placeholders[kind]}
            value={filters.q}
            maxLength={200}
            onChange={(e) => update({ q: e.target.value })}
          />
          {people && (
            <div className="at-seg">
              {(['', 'partial', 'full'] as const).map((f, i) => (
                <button
                  type="button"
                  key={f}
                  aria-pressed={(filters.completeness ?? '') === f}
                  onClick={() => update({ completeness: f || undefined })}
                >
                  {['全部', '待补齐', '已补齐'][i]}
                </button>
              ))}
            </div>
          )}
          {kind === 'wear' && (
            <div className="outfit-styles">
              <button type="button" aria-pressed={!style} onClick={() => setStyle()}>
                全部风格
              </button>
              {Object.keys(options.data?.counts.style ?? {}).map((label) => (
                <button
                  type="button"
                  key={label}
                  aria-pressed={label === style}
                  onClick={() => setStyle(label)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <span className="at-count">
            {people
              ? `${count} / ${options.data?.total ?? count} 位角色`
              : views
                ? `${count} 张`
                : `${count} ${kind === 'pose' ? '个动作' : '套服装'}`}
          </span>
          {!people && (
            <div className="at-seg">
              <button type="button" aria-pressed={!views} onClick={() => toggleViews(false)}>
                {kind === 'pose' ? '按动作' : '按款式'}
              </button>
              <button type="button" aria-pressed={views} onClick={() => toggleViews(true)}>
                逐张
              </button>
            </div>
          )}
          <button
            type="button"
            className="mobile-only icon-btn"
            aria-label="筛选"
            aria-pressed={mobileFilter}
            onClick={() => show(!mobileFilter)}
          >
            <SlidersHorizontal size={14} />
          </button>
        </div>
        <div className="at-body" data-filter={mobileFilter}>
          <Facets
            kind={kind}
            filter={filters}
            update={update}
            reset={reset}
            options={options.data}
            canEdit={canUse}
          />
          <div className="at-right">
            {rows.isPending ? (
              <Busy />
            ) : rows.isError ? (
              <Failure error={rows.error} retry={() => rows.refetch()} />
            ) : count === 0 ? (
              <Empty text="暂无匹配的素材">
                <button type="button" className="btn btn-secondary" onClick={reset}>
                  重置筛选
                </button>
              </Empty>
            ) : (
              <>
                <div
                  className={people ? 'rc-grid' : 'at-grid'}
                  key={JSON.stringify(filters)}
                  aria-busy={rows.isFetching}
                >
                  {rows.data.items.map(({ material: m, viewId }) =>
                    people ? (
                      <PersonCard key={m.materialId} item={m} open={open} select={use} canUse={canUse} />
                    ) : (
                      <ViewCard
                        key={viewId ?? m.revisionId}
                        filters={filters}
                        viewId={viewId}
                        item={m}
                        open={open}
                        near={() => near(m)}
                        select={use}
                        canUse={canUse}
                      />
                    ),
                  )}
                </div>
                <div className={people ? 'rc-pager' : 'at-pages'}>
                  <Pager
                    page={filters.page ?? 1}
                    total={count}
                    size={filters.pageSize ?? 12}
                    onChange={(page, pageSize) => update({ page, pageSize })}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
