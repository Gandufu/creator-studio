import { Plus } from 'lucide-react'
import type { Model } from '../../lib/api-client'
import { src } from '../../lib/assets'
import { selectNode } from '../../lib/selection-bridge'
import { two } from '../creation/types'
import { cropStyle, type Edit } from './data'

type Props = {
  id?: string
  draft: Edit
  slots: Model['SlotDefinition'][]
  active: number
  move: (n: number) => void
  swap: (a: number, b: number) => void
  drop: (file: File, slot: number) => void
  editable: boolean
}
export function BoardGrid({ id, draft, slots, active, move, swap, drop, editable }: Props) {
  return (
    <div id="castBoard">
      {slots.map(({ slot, label }) => {
        const current = draft.views.find((x) => x.slot === slot)
        const assetId = current?.assetId ?? draft.profile?.candidates?.[String(slot)]
        const node = id ? `image:${id}:portrait-${two(slot)}` : undefined
        const badge = current?.primary
          ? '主图'
          : current?.auxiliary
            ? '辅助'
            : current?.cover
              ? '封面'
              : current?.prompt
                ? '推演'
                : current
                  ? '已填'
                  : '预览'
        return (
          <button
            key={slot}
            type="button"
            aria-pressed={active === slot}
            data-cast-slot={slot}
            data-studio-node-id={node}
            aria-label={`${two(slot)} ${label}${current ? '' : ' 待填'}`}
            className={current ? 'filled' : ''}
            draggable={editable && !!current}
            onDragStart={(e) => e.dataTransfer.setData('application/x-studio-slot', String(slot))}
            onDragOver={(e) => {
              if (editable) e.preventDefault()
            }}
            onDrop={(e) => {
              if (!editable) return
              e.preventDefault()
              const file = e.dataTransfer.files[0]
              if (file) drop(file, slot)
              else swap(Number(e.dataTransfer.getData('application/x-studio-slot')), slot)
            }}
            onClick={() => {
              move(slot)
              selectNode(node)
            }}
          >
            <div>
              {assetId ? (
                <>
                  <img
                    alt=""
                    draggable={false}
                    className={current ? '' : 'cast-ghost'}
                    style={cropStyle(current?.crop)}
                    src={src(assetId, current?.crop ? 1280 : 640)}
                  />
                  <em data-role={badge}>{badge}</em>
                </>
              ) : (
                <Plus size={18} />
              )}
            </div>
            <small>
              <i>{two(slot)}</i> {label}
            </small>
          </button>
        )
      })}
    </div>
  )
}
