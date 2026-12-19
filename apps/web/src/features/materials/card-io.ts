import { api, InputError, request } from '../../lib/api-client'
import { upload } from '../../lib/assets'
import { base, type Edit, type Slot } from './data'

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.replace(/[\\/:*?"<>|]/g, '-')
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export async function picture(asset_id: string) {
  const blob = await request(
    api.GET('/api/v1/image/assets/{asset_id}/content', {
      params: { path: { asset_id }, query: { download: true } },
      parseAs: 'blob',
    }),
  )
  if (!(blob instanceof Blob) || !blob.type.startsWith('image/')) throw new InputError('无效的图片')
  return blob
}
export function asBlob(canvas: HTMLCanvasElement, type = 'image/png') {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new InputError('导出失败'))), type, 0.96),
  )
}
export async function exportSheet(data: Edit) {
  const canvas = document.createElement('canvas')
  canvas.width = 3200
  canvas.height = 2240
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('画布不可用')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  for (const slot of data.views) {
    const bitmap = await createImageBitmap(await picture(slot.assetId))
    try {
      const [x, y, w, h] = slot.crop ?? [0, 0, 1, 1]
      const width = w * bitmap.width,
        height = h * bitmap.height
      const scale = Math.min(400 / width, 560 / height)
      ctx.drawImage(
        bitmap,
        bitmap.width * x,
        bitmap.height * y,
        width,
        height,
        ((slot.slot - 1) % 8) * 400 + (400 - scale * width) / 2,
        Math.floor((slot.slot - 1) / 8) * 560 + (560 - scale * height) / 2,
        scale * width,
        scale * height,
      )
    } finally {
      bitmap.close()
    }
  }
  download(await asBlob(canvas), `${data.name || '角色卡'}-8×4.png`)
}
function encode(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new InputError('读取失败'))
    reader.readAsDataURL(blob)
  })
}
export async function exportCard(data: Edit) {
  const assets = [...new Set(data.views.map((v) => v.assetId))]
  const images: string[] = []
  let bytes = 0
  for (const id of assets) {
    const blob = await picture(id)
    bytes += blob.size
    if (bytes > 48 * 1024 * 1024) throw new InputError('角色卡过大，请导出整板')
    images.push(await encode(blob))
  }
  const views = data.views.map(({ assetId, ...v }) => ({ ...v, image: assets.indexOf(assetId) }))
  const info = {
    format: 'creator-studio.character.v2',
    name: data.name,
    profile: { ...data.profile, candidates: undefined, sourceAlbumId: undefined },
    tags: data.tags,
    views,
    images,
  }
  download(new Blob([JSON.stringify(info)], { type: 'application/json' }), `${data.name || '角色卡'}.json`)
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
function texts(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 64).slice(0, 36)
    : []
}
function isCrop(value: unknown): value is [number, number, number, number] {
  return (
    Array.isArray(value) &&
    value.length === 4 &&
    value.every((x) => Number.isFinite(x) && x >= 0) &&
    value[2] > 0 &&
    value[3] > 0 &&
    value[0] + value[2] <= 1.0000001 &&
    value[1] + value[3] <= 1.0000001
  )
}
export async function importCard(file: File): Promise<Edit> {
  const bad = () => new InputError('角色卡数据不完整')
  if (file.size > 66 * 1024 * 1024) throw new InputError('文件太大')
  const raw: unknown = JSON.parse(await file.text())
  if (!record(raw) || !Array.isArray(raw.images)) throw bad()
  const v1 = raw.format === 'creator-studio.character.v1'
  if (!v1 && raw.format !== 'creator-studio.character.v2') throw bad()
  const entries = v1 ? raw.slots : raw.views
  if (!Array.isArray(entries) || entries.length < 1 || entries.length > 32) throw bad()
  const rows: Slot[] = []
  const images = raw.images
  const uploaded = new Map<number, string>()
  for (const item of entries) {
    if (
      !record(item) ||
      typeof item.image !== 'number' ||
      typeof item.slot !== 'number' ||
      !Number.isInteger(item.slot) ||
      !Number.isInteger(item.image)
    )
      throw bad()
    const slot = item.slot + (v1 ? 1 : 0)
    if (slot < 1 || slot > 32 || rows.some((v) => v.slot === slot)) throw bad()
    let id = uploaded.get(item.image)
    if (!id) {
      const uri: unknown = images[item.image]
      if (typeof uri !== 'string') throw bad()
      const type = /^data:(image\/(?:jpeg|png|webp));base64,/.exec(uri)?.[1]
      if (!type) throw bad()
      const bytes = Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), (c) => c.charCodeAt(0))
      id = (
        await upload(new File([bytes], `portrait-${slot}`, { type }), { purpose: 'material', kind: 'person' })
      ).id
      uploaded.set(item.image, id)
    }
    rows.push({
      assetId: id,
      slot,
      angle: typeof item.angle === 'string' ? item.angle : '',
      crop: isCrop(item.crop) ? item.crop : null,
      primary: v1 ? raw.avatar === item.image : item.primary === true,
      cover: v1 ? raw.cover === item.image : item.cover === true,
      auxiliary: item.auxiliary === true,
      prompt: typeof item.prompt === 'string' ? item.prompt : '',
    })
  }
  const main = rows.find((v) => v.primary) ?? rows[0]
  if (!main) throw bad()
  const cover = rows.find((v) => v.cover) ?? main
  for (const row of rows) {
    row.primary = row === main
    row.cover = row === cover
    if (row.primary) row.auxiliary = false
  }
  const p = record(raw.profile) ? raw.profile : {}
  const features: Record<string, string[]> = {}
  if (record(p.features))
    for (const [k, v] of Object.entries(p.features))
      if (['group', 'category', 'age', 'gender', 'face', 'build', 'feature'].includes(k))
        features[k] = texts(v)
  if (v1) {
    features.group = texts(p.groups)
    features.gender = texts([p.gender])
    features.category = texts([p.nature])
  }
  return {
    name: typeof raw.name === 'string' ? raw.name.slice(0, 96) : '',
    tags: texts(raw.tags),
    views: rows,
    profile: {
      features,
      heightCm: typeof p.heightCm === 'number' ? p.heightCm : undefined,
      traits: v1 ? texts(raw.fixedTraits).join('、') : typeof p.traits === 'string' ? p.traits : '',
      ignoreOutfit: (v1 ? raw.stripNativeOutfit : p.ignoreOutfit) !== false,
      baseConfirmed:
        (v1 ? raw.baseAccepted : p.baseConfirmed) === true &&
        base.every((n) => rows.some((v) => v.slot === n)),
    },
  }
}
