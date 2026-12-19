import type { Model } from '../../lib/api-client'
import { base, type Edit, type Slot } from './data'

export const positions = Array.from({ length: 32 }, (_, i) => i + 1)
export const order = [...base, ...positions.filter((i) => !base.includes(i))]
export const label = (v: Slot) => `${String(v.slot).padStart(2, '0')} ${v.label ?? ''}`
export function updateCell(draft: Edit, slot: number, change: Partial<Slot> | null) {
  const existing = draft.views.find((v) => v.slot === slot)
  const views = draft.views.filter((v) => v.slot !== slot)
  if (change) {
    const id = change.assetId ?? existing?.assetId
    if (!id) return
    const isNew = id !== existing?.assetId
    const updated: Slot = { ...existing, ...(isNew ? { crop: null } : null), ...change, slot, assetId: id }
    if (change.primary) {
      for (const v of views) v.primary = false
      updated.auxiliary = false
    }
    if (change.cover) for (const v of views) v.cover = false
    views.push(updated)
  }
  views.sort((a, b) => a.slot - b.slot)
  const fallback = order.map((i) => views.find((v) => v.slot === i)).find(Boolean)
  if (fallback && !views.some((v) => v.primary)) {
    fallback.primary = true
    fallback.auxiliary = false
  }
  const main = views.find((v) => v.primary)
  if (main && !views.some((v) => v.cover)) main.cover = true
  if (base.includes(slot) && draft.profile && (!change || change.assetId || change.crop !== undefined))
    draft.profile.baseConfirmed = false
  draft.views = views
}

export function transport(draft: Edit, from: number, to: number) {
  if (from === to) return
  const first = draft.views.find((v) => v.slot === from)
  const second = draft.views.find((v) => v.slot === to)
  if (!first) return
  first.slot = to
  first.angle = ''
  first.prompt = ''
  if (second) {
    second.slot = from
    second.angle = ''
    second.prompt = ''
  }
  if ((base.includes(from) || base.includes(to)) && draft.profile) draft.profile.baseConfirmed = false
}

export function sequence(used: Slot[], current: number, length: number) {
  if (length === 32) return positions
  const available = order.filter((n) => !used.some((v) => v.slot === n))
  return [...new Set([current, ...available])].slice(0, length)
}
export function cellCrop(n: number, columns: number, rows: number): Model['Crop'] {
  return [(n % columns) / columns, Math.floor(n / columns) / rows, 1 / columns, 1 / rows]
}
export function coordinateStyle(crop: Model['Crop']) {
  return {
    left: `${crop[0] * 100}%`,
    top: `${crop[1] * 100}%`,
    width: `${crop[2] * 100}%`,
    height: `${crop[3] * 100}%`,
  }
}
