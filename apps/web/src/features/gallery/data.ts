import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { api, type Model, request } from '../../lib/api-client'
import type { paths } from '../../lib/api-types.gen'
import { useAction } from '../../lib/queries'
import { num } from '../creation/types'

export type Photo = Model['Item']
export type Card = Model['AlbumCard']
export type Album = Model['AlbumDetail']
export type GalleryFilter = NonNullable<paths['/api/v1/image/albums']['get']['parameters']['query']>
export const locationOf = '/studio/image/gallery'
export const label = (row: Card) =>
  `${row.people.map((p) => p.name).join(' × ') || row.title} · ${row.style || '未分风格'}`
export const caption = (photo: Photo) => photo.caption || `照片 ${num(photo.position)}`
export const source = (row: Card) =>
  row.source === 'generated'
    ? '创作台'
    : row.tags.includes('示例') && row.total > 2
      ? '示例'
      : row.sourceUrl && /^https:\/\/(www\.)?(x\.com|twitter\.com)\//i.test(row.sourceUrl)
        ? 'X 帖子'
        : row.sourceUrl
          ? '其他来源'
          : '本地导入'
export const nodeId = (image: Photo) => `image:${image.albumId}:item-${image.id}`
export function useAlbums(params: GalleryFilter) {
  return useQuery({
    queryKey: ['albums', params],
    queryFn: ({ signal }) => request(api.GET('/api/v1/image/albums', { signal, params: { query: params } })),
    placeholderData: (old) => old,
  })
}
export function useAlbum(id: string) {
  return useQuery({
    queryKey: ['album', id],
    queryFn: async () =>
      (await request(api.GET('/api/v1/image/albums/{album_id}', { params: { path: { album_id: id } } })))
        .data,
    enabled: !!id,
    refetchInterval: (q) =>
      ['queued', 'pending', 'uploading', 'retrying'].includes(q.state.data?.manifestState ?? '')
        ? 6000
        : false,
  })
}
export function useFilters() {
  return useQuery({
    queryKey: ['facets', 'albums'],
    queryFn: async () => (await request(api.GET('/api/v1/image/albums/facets'))).data,
  })
}
export function useGalleryAction() {
  const action = useAction()
  const query = useQueryClient()
  const go = useNavigate()
  async function refresh() {
    await Promise.all(
      ['albums', 'album', 'facets', 'materials', 'tasks', 'drive'].map((k) =>
        query.invalidateQueries({ queryKey: [k] }),
      ),
    )
  }
  async function reuse(id: string, mode: Model['Reuse']['mode'], itemIds?: string[]) {
    return action.run(async () => {
      const { data } = await request(
        api.POST('/api/v1/image/albums/{album_id}/reuse', {
          params: { path: { album_id: id } },
          body: { mode, itemIds },
        }),
      )
      await query.invalidateQueries({ queryKey: ['tasks'] })
      go(`/studio/image/tasks/${data.taskId}`)
    })
  }
  async function download(id: string, itemIds?: string[]) {
    return action.run(async () => {
      const { data } = await request(
        api.POST('/api/v1/image/exports', { body: { action: 'album', albumId: id, itemIds } }),
      )
      const link = document.createElement('a')
      link.href = data.downloadUrl
      link.download = data.filename
      link.click()
    })
  }
  return { ...action, refresh, reuse, download }
}
