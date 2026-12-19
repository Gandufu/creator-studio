import { type QueryClient, useQuery } from '@tanstack/react-query'
import type { CSSProperties } from 'react'
import { api, type Model, request } from '../../lib/api-client'
import type { paths } from '../../lib/api-types.gen'
import { applyChoice, initial, type Kind } from '../creation/types'

export type Item = Model['MaterialInfo']
export type Photo = Model['ViewInfo']
export type Slot = Model['ViewDraft']
export type Edit = Model['MaterialEdit']
export type Profile = Model['Profile']
export type Filters = NonNullable<paths['/api/v1/image/materials']['get']['parameters']['query']>
export type Select = (item: Item, photo: Photo) => void
export const home = {
  person: '/studio/image/people',
  wear: '/studio/image/outfits',
  pose: '/studio/image/poses',
}
export const headings = { person: '人像颜值库', pose: '动作姿势库', wear: '服装穿搭库' }
export const symbol = { person: '角色', pose: '白模', wear: '穿搭' }
export const channels = { mannequin: '白模', skeleton: '骨架', depth: '深度', photo: '原图' }
export const base = [6, 8, 7, 1]

export function cropStyle(crop?: number[] | null): CSSProperties | undefined {
  if (crop?.length !== 4) return
  const [x = 0, y = 0, w = 1, h = 1] = crop
  const value = `inset(${100 * y}% ${100 * Math.max(0, 1 - x - w)}% ${100 * Math.max(0, 1 - y - h)}% ${100 * x}%)`
  return { '--portrait-inset': value, objectViewBox: value } as CSSProperties
}
export function editable(v: Slot): Slot {
  return {
    assetId: v.assetId,
    label: v.label,
    slot: v.slot,
    channel: v.channel,
    crop: v.crop,
    angle: v.angle,
    primary: v.primary,
    cover: v.cover,
    auxiliary: v.auxiliary,
    prompt: v.prompt,
  }
}
export function asEdit(item?: Item): Edit {
  return item
    ? { name: item.name, tags: item.tags, profile: item.profile, views: item.views.map(editable) }
    : { name: '', tags: [], profile: { features: {} }, views: [] }
}
export function chooseView(item: Item, angles?: string[], pass?: string) {
  const candidates = item.views.filter(
    (v) => (!angles?.length || angles.includes(v.angle ?? '')) && (!pass || v.channel === pass),
  )
  return (
    candidates.find((v) => v.primary) ?? candidates[0] ?? item.views.find((v) => v.primary) ?? item.views[0]
  )
}
export function joined(item: Item) {
  const all = Object.entries(item.profile.features ?? {}).flatMap(([k, values]) =>
    k === 'group' ? [] : values,
  )
  return Array.from(new Set([...all, ...item.tags])).join(' · ')
}
export function selection(item: Item, view: Photo): Model['Library'] {
  return { mode: 'library', number: item.number, revisionId: item.revisionId, viewId: view.id }
}

export async function createFrom(item: Item, view: Photo) {
  const draft = initial()
  const value = selection(item, view)
  if (item.kind === 'template') draft.plan.template = value
  else applyChoice(draft, { kind: item.kind, group: 1, shot: 1, side: 'A' }, value)
  const { data } = await request(api.POST('/api/v1/image/tasks', { body: { title: item.name, draft } }))
  return `/studio/image/tasks/${data.taskId}`
}

export function useLibrary(params: Filters, views = false) {
  return useQuery({
    queryKey: ['materials', 'list', params, views],
    queryFn: async ({ signal }) => {
      if (views) {
        const { data, meta } = await request(
          api.GET('/api/v1/image/materials/views', { params: { query: params }, signal }),
        )
        return { items: data.map(({ material, viewId }) => ({ material, viewId })), total: meta.total ?? 0 }
      }
      const { data, meta } = await request(
        api.GET('/api/v1/image/materials', { params: { query: params }, signal }),
      )
      return { items: data.map((material) => ({ material, viewId: undefined })), total: meta.total ?? 0 }
    },
    placeholderData: (prior) => prior,
  })
}
export function useFacets(kind: Kind) {
  return useQuery({
    queryKey: ['materials', 'facets', kind],
    queryFn: async () =>
      (await request(api.GET('/api/v1/image/materials/facets', { params: { query: { kind } } }))).data,
  })
}
export function useItem(id: string | undefined, revisionId?: string) {
  return useQuery({
    queryKey: ['materials', 'item', id, revisionId],
    enabled: !!id,
    queryFn: async () =>
      (
        await request(
          api.GET('/api/v1/image/materials/{material_id}', {
            params: { path: { material_id: id ?? '' }, query: { revisionId } },
          }),
        )
      ).data,
  })
}
export function useSlots(kind: Kind) {
  return useQuery({
    queryKey: ['slots', kind],
    staleTime: Infinity,
    queryFn: async () =>
      (await request(api.GET('/api/v1/image/materials/slots', { params: { query: { kind } } }))).data,
  })
}
export async function saveMaterial(cache: QueryClient, kind: Kind, body: Edit, existing?: Item) {
  const result = existing
    ? await request(
        api.POST('/api/v1/image/materials/{material_id}/revisions', {
          params: { path: { material_id: existing.materialId }, header: { 'If-Match': existing.revision } },
          body,
        }),
      )
    : await request(api.POST('/api/v1/image/materials', { body: { ...body, kind } }))
  cache.setQueryData(['materials', 'item', result.data.materialId, undefined], result.data)
  await cache.invalidateQueries({ queryKey: ['materials'] })
  return result.data
}
export async function archive(cache: QueryClient, item: Item) {
  await request(
    api.POST('/api/v1/image/materials/{material_id}/archive', {
      params: { path: { material_id: item.materialId }, header: { 'If-Match': item.revision } },
    }),
  )
  cache.removeQueries({ queryKey: ['materials', 'item', item.materialId] })
  await cache.invalidateQueries({ queryKey: ['materials'] })
}
