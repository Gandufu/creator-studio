import { api, type Model, request } from './api-client'
import type { paths } from './api-types.gen'

export type Asset = Model['AssetView']
export type Intake = NonNullable<paths['/api/v1/image/assets']['post']['parameters']['query']>
export function src(id: string, edge?: number, taskId?: string) {
  const params = new URLSearchParams()
  if (edge) params.set('edge', String(edge))
  if (taskId) params.set('taskId', taskId)
  return `/api/v1/image/assets/${encodeURIComponent(id)}/content${params.size ? `?${params}` : ''}`
}
export const imageTypes = 'image/jpeg,image/png,image/webp'
export async function upload(file: File, intake: Intake = {}) {
  const result = await request(
    api.POST('/api/v1/image/assets', {
      params: { query: intake },
      body: { file },
      bodySerializer: ({ file }) => {
        const body = new FormData()
        body.append('file', file, file.name)
        return body
      },
    }),
  )
  return result.data
}

export async function fromPicker(
  fileId: string,
  options: Omit<Model['RemoteImage'], 'fileId' | 'forMcp'>,
): Promise<Asset> {
  const result = await request(
    api.POST('/api/v1/drive/import', { body: { ...options, fileId, forMcp: false } }),
  )
  if (!('id' in result.data)) throw new Error('Missing asset')
  return result.data
}
