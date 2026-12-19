import { useState } from 'react'
import { src } from '../../lib/assets'
import { num } from '../creation/types'
import { channels, chooseView, cropStyle, type Filters, type Item, joined, type Select } from './data'

type Props = { item: Item; select: Select; open: Select; canUse: boolean }
export function PersonCard({ item, select, open, canUse }: Props) {
  const main = chooseView(item)
  if (!main) return null
  const pic = item.views.find((v) => v.cover) ?? main
  const group = item.profile.features?.group?.[0]
  const assist = item.views.filter((x) => x.auxiliary)
  const extra = assist.find((v) => v.id !== pic.id) ?? (pic.id !== main.id ? main : null)
  const angles = [...new Set([main, ...assist].map((x) => x.angle).filter(Boolean))]
  return (
    <article className="rc-item">
      <button type="button" className="rc-main" onClick={() => open(item, main)}>
        <span className="rc-photo">
          <img
            alt={item.name}
            loading="lazy"
            draggable={false}
            src={src(pic.assetId, 640)}
            style={cropStyle(pic.crop)}
          />
          {group && <span>{group}</span>}
          {extra && (
            <img
              alt=""
              className="rc-extra"
              loading="lazy"
              draggable={false}
              src={src(extra.assetId, 256)}
              style={cropStyle(extra.crop)}
            />
          )}
        </span>
        <div className="rc-name">
          <strong>
            <i className="cr-code">{num(item.number)}</i> {item.name}
          </strong>
          <small className="rc-progress">{item.views.length} / 32 格</small>
        </div>
      </button>
      <div className="rc-tags">{joined(item) || item.profile.traits}</div>
      <div className="rc-meta">
        <span>{angles.join(' + ') || main.label}</span>
        <span>{assist.length + 1} 张肖像</span>
      </div>
      <div className="rc-bottom">
        <button type="button" data-open-board onClick={() => open(item, main)}>
          打开 32 格
        </button>
        {canUse && (
          <button type="button" data-rc-series onClick={() => select(item, main)}>
            用于生成 ›
          </button>
        )}
      </div>
    </article>
  )
}

export function ViewCard({
  item,
  viewId,
  filters,
  select,
  open,
  near,
  canUse,
}: Props & { filters: Filters; viewId?: string; near: () => void }) {
  const [choice, set] = useState<string>()
  const view =
    item.views.find((v) => v.id === (viewId ?? choice)) ??
    chooseView(item, filters.angles, filters.channel ?? undefined)
  if (!view) return null
  const pose = item.kind === 'pose'
  const angles = [...new Set(item.views.map((v) => v.angle ?? v.label))]
  const passes = [
    ...new Set(item.views.filter((v) => v.angle === view.angle).map((x) => x.channel ?? 'photo')),
  ]
  const badge = pose ? channels[view.channel ?? 'photo'] : view.angle || view.label
  return (
    <article data-ch={badge}>
      <button
        className="at-photo"
        type="button"
        onClick={() => open(item, view)}
        aria-label={`${item.name} · ${view.label}`}
      >
        <img src={src(view.assetId, 640)} loading="lazy" alt={item.name} style={cropStyle(view.crop)} />
        <span>{badge}</span>
      </button>
      <div className="at-caption">
        <strong>
          <i className="cr-code">{num(item.number)}</i> {item.name}
        </strong>
        {canUse && (
          <button type="button" data-tag-edit onClick={() => open(item, view)}>
            标签
          </button>
        )}
        <small>{joined(item) || view.label}</small>
      </div>
      {!viewId && (
        <div className="at-angles">
          {angles.map((angle) => (
            <button
              type="button"
              key={angle}
              aria-pressed={view.angle === angle}
              onClick={() => {
                const subset = item.views.filter((v) => v.angle === angle)
                set((subset.find((v) => v.channel === view.channel) ?? subset[0])?.id)
              }}
            >
              {angle}
            </button>
          ))}
        </div>
      )}
      <footer>
        {pose && !viewId && (
          <div className="at-passes">
            {passes.map((c) => (
              <button
                type="button"
                key={c}
                aria-pressed={c === view.channel}
                onClick={() => set(item.views.find((v) => v.channel === c && v.angle === view.angle)?.id)}
              >
                {channels[c]}
              </button>
            ))}
          </div>
        )}
        <button type="button" data-near onClick={near}>
          同类
        </button>
        {canUse && (
          <button type="button" data-at-use onClick={() => select(item, view)}>
            用于生成
          </button>
        )}
      </footer>
    </article>
  )
}
