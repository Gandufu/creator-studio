import { src } from '../../lib/assets'
import { num } from '../creation/types'
import { cropStyle } from '../materials/data'
import { type Card, caption, label, nodeId, type Photo, source } from './data'

export function Avatar({ actor }: { actor: Card['people'][number] }) {
  return actor.assetId ? (
    <img
      alt=""
      src={src(actor.assetId, actor.crop ? 640 : 256)}
      style={cropStyle(actor.crop)}
      loading="lazy"
    />
  ) : null
}

export function Mosaic({ row }: { row: Card }) {
  const items = row.items.slice(0, 8)
  const half = items.length > 3 ? Math.ceil(items.length / 2) : items.length
  return (
    <div className={`ab-mosaic ab-count-${items.length}`}>
      {[items.slice(0, half), items.slice(half)]
        .filter((group) => group.length)
        .map((group) => (
          <div key={group[0]?.id}>
            {group.map((x) => (
              <img key={x.id} alt="" loading="lazy" src={src(x.assetId, 640)} draggable={false} />
            ))}
          </div>
        ))}
      <span>{row.total} 张</span>
    </div>
  )
}

export function Cover({ row, open }: { row: Card; open: () => void }) {
  const outfit = row.outfits.length
  const looks = outfit > 1 ? `${outfit} 套服装` : outfit === 1 ? '同款服装' : ''
  const summary = [row.people.length ? row.title : '未关联角色', looks].filter(Boolean).join(' · ')
  return (
    <button
      type="button"
      className="ab-cover"
      data-album={row.id}
      onClick={open}
      aria-label={`${label(row)} #${num(row.number)} · ${row.total} 张`}
    >
      <Mosaic row={row} />
      <span className="ab-name">
        <b>{label(row)}</b>
        <strong>#{num(row.number)}</strong>
      </span>
      <span className="ab-sub">
        <span>{summary}</span>
        <small>{source(row)}</small>
      </span>
    </button>
  )
}

export function Tile({
  photo,
  open,
  picked,
  picking,
  showOutfit = false,
}: {
  photo: Photo
  open: () => void
  picked?: boolean
  picking?: boolean
  showOutfit?: boolean
}) {
  const wear = photo.bindings
    .filter((x) => x.kind === 'wear')
    .map((x) => x.name)
    .join(' · ')
  return (
    <button
      type="button"
      className="ab-photo"
      data-ab-photo={photo.position}
      data-studio-node-id={nodeId(photo)}
      aria-pressed={picking ? !!picked : undefined}
      onClick={open}
    >
      <span className="ab-image">
        <img src={src(photo.assetId, 640)} loading="lazy" alt={caption(photo)} />
        <span>{String(photo.position).padStart(2, '0')}</span>
        {picking && <b>{picked ? '✓' : ''}</b>}
      </span>
      <span className="ab-photo-note">
        <b>{caption(photo)}</b>
        {showOutfit && <small>{wear || '未标注'}</small>}
      </span>
    </button>
  )
}
