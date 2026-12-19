import { ArrowLeft, ArrowRight, Cloud, Upload, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useIdentity } from '../../app/Session'
import { notify } from '../../app/ui'
import { Dialog } from '../../components/Dialog'
import { Pager } from '../../components/Pager'
import { api, type Model, request } from '../../lib/api-client'
import { fromPicker, imageTypes, src, upload } from '../../lib/assets'
import { pickFromDrive } from '../../lib/google-picker'
import { useDrive } from '../../lib/queries'
import { chooseView, cropStyle, selection, useLibrary } from '../materials/data'
import { type Album, locationOf, useFilters, useGalleryAction } from './data'

type Portraits = NonNullable<Model['AlbumEdit']['portraits']>
function Actors({ value, onChange }: { value: Portraits; onChange: (value: Portraits) => void }) {
  const [page, setPage] = useState(1)
  const list = useLibrary({ kind: 'person', page, pageSize: 12 })
  const picked = Object.values(value)
  return (
    <div className="ab-field">
      <span>整组角色</span>
      <div className="ab-choices">
        {list.data?.items.map(({ material }) => {
          const image = chooseView(material)
          if (!image) return null
          const index = picked.findIndex((p) => p.number === material.number)
          return (
            <button
              key={material.materialId}
              type="button"
              aria-pressed={index >= 0}
              onClick={() => {
                const next =
                  index >= 0
                    ? picked.filter((p) => p.number !== material.number)
                    : [...picked, selection(material, image)]
                if (next.length > 2) {
                  notify('每张最多两人')
                  return
                }
                onChange({ ...(next[0] ? { A: next[0] } : {}), ...(next[1] ? { B: next[1] } : {}) })
              }}
            >
              <img alt="" src={src(image.assetId, image.crop ? 640 : 256)} style={cropStyle(image.crop)} />
              {material.name}
              {picked.length === 2 && index >= 0 && (index === 0 ? ' · 左' : ' · 右')}
            </button>
          )
        })}
        <button type="button" aria-pressed={picked.length === 0} onClick={() => onChange({})}>
          未关联
        </button>
      </div>
      {(list.data?.total ?? 0) > 12 && (
        <Pager page={page} total={list.data?.total ?? 0} size={12} sizes={[12]} onChange={setPage} />
      )}
    </div>
  )
}

function Information({ album, initial }: { album?: Album; initial?: string }) {
  const names = useFilters()
  return (
    <>
      <label className="field">
        名称
        <input
          className="input"
          name="title"
          required
          maxLength={120}
          defaultValue={album?.title ?? initial}
          placeholder="组图名称"
        />
      </label>
      <div className="ab-two">
        <label className="field">
          风格
          <input
            className="input"
            name="style"
            defaultValue={album?.style}
            maxLength={80}
            list="style-names"
            placeholder="选择或新建风格分组"
          />
        </label>
        <label className="field">
          题材
          <input
            className="input"
            name="subject"
            list="subject-names"
            maxLength={80}
            defaultValue={album?.subject ?? '人像摄影'}
          />
        </label>
      </div>
      <datalist id="style-names">
        {Object.keys(names.data?.styles ?? {}).map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <datalist id="subject-names">
        {Array.from(
          new Set([
            '人像摄影',
            '动漫插画',
            '风景',
            '产品设计',
            '建筑空间',
            '概念艺术',
            ...Object.keys(names.data?.subjects ?? {}),
          ]),
        ).map((s) => (
          <option value={s} key={s} />
        ))}
      </datalist>
    </>
  )
}
function fields(form: FormData) {
  return {
    title: String(form.get('title')).trim(),
    style: String(form.get('style')).trim(),
    subject: String(form.get('subject')).trim(),
  }
}

type Entry = { key: string; url: string; name: string; file?: File; id?: string }
export function ImportPhotos({ post, close }: { post: boolean; close: () => void }) {
  const action = useGalleryAction()
  const drive = useDrive()
  const identity = useIdentity()
  const [photos, setPhotos] = useState<Entry[]>([])
  const urls = useRef(new Set<string>())
  const [portraits, choose] = useState<Portraits>({})
  const picker = useRef<HTMLInputElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const go = useNavigate()
  useEffect(() => {
    const local = urls.current
    return () => {
      for (const url of local) URL.revokeObjectURL(url)
    }
  }, [])
  function add(files: File[]) {
    const selected = files.filter((f) => imageTypes.split(',').includes(f.type))
    if (selected.length !== files.length) notify('仅支持 PNG、JPEG 和 WebP')
    if (selected.length + photos.length > 256) {
      notify('单组最多 256 张')
      return
    }
    const entries = selected.map((f) => {
      const url = URL.createObjectURL(f)
      urls.current.add(url)
      return { key: crypto.randomUUID(), file: f, name: f.name, url }
    })
    append(entries)
  }
  function append(entries: Entry[]) {
    const name = form.current?.elements.namedItem('title')
    if (name instanceof HTMLInputElement && !name.value && entries[0])
      name.value = entries[0].name.replace(/\.[^./]+$/, '').slice(0, 120)
    setPhotos((prev) => [...prev, ...entries])
  }
  return (
    <Dialog
      title={post ? '导入帖子' : '导入照片'}
      className="wide"
      busy={action.busy}
      onClose={close}
      footer={
        <>
          <button type="button" className="btn btn-secondary" disabled={action.busy} onClick={close}>
            取消
          </button>
          <button
            form="gallery-import"
            type="submit"
            className="btn btn-primary"
            disabled={!photos.length || action.busy}
          >
            {action.busy ? '导入中' : photos.length > 1 ? `导入 ${photos.length} 张` : '导入'}
          </button>
        </>
      }
    >
      <form
        className="stack"
        id="gallery-import"
        ref={form}
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const sourceUrl = post ? String(data.get('url')).trim() : undefined
          void action.run(async () => {
            const ids: string[] = []
            for (const photo of photos) {
              let id = photo.id
              if (!id && photo.file) {
                const saved = await upload(photo.file, { purpose: 'external', sourceUrl })
                id = saved.id
                setPhotos((entries) => entries.map((x) => (x.key === photo.key ? { ...x, id: saved.id } : x)))
              }
              if (id) ids.push(id)
            }
            const result = await request(
              api.POST('/api/v1/image/albums/import', {
                body: {
                  ...fields(data),
                  assetIds: ids,
                  entries: photos.map((x) => ({
                    portraits,
                    caption: x.name.replace(/\.[^./]+$/, '').slice(0, 200),
                  })),
                  sourceUrl,
                  originalText: post ? String(data.get('body') ?? '') : undefined,
                },
              }),
            )
            await action.refresh()
            close()
            go(`${locationOf}/${result.data.id}`)
          })
        }}
      >
        {post && (
          <>
            <label className="field">
              原帖链接
              <input
                type="url"
                name="url"
                className="input"
                placeholder="https://x.com/…"
                required
                maxLength={2048}
              />
            </label>
            <label className="field">
              原文或提示词
              <textarea className="textarea" name="body" rows={3} maxLength={12000} />
            </label>
          </>
        )}
        <div className="line wrap">
          <input
            hidden
            type="file"
            aria-label="导入原图"
            ref={picker}
            accept={imageTypes}
            multiple
            onChange={(e) => {
              add(Array.from(e.target.files ?? []))
              e.target.value = ''
            }}
          />
          <button
            type="button"
            className="btn btn-secondary"
            disabled={action.busy}
            onClick={() => picker.current?.click()}
          >
            <Upload size={14} />
            {post ? '帖子图片' : '选择图片'}
          </button>
          {identity.role === 'owner' && drive.data?.connected && drive.data.pickerAppId && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={action.busy}
              onClick={() =>
                action.run(async () => {
                  const chosen = await pickFromDrive()
                  if (!chosen) return
                  const image = await fromPicker(chosen.id, { purpose: 'external' })
                  append([{ key: image.id, url: src(image.id, 256), name: image.name, id: image.id }])
                })
              }
            >
              <Cloud size={14} /> Google Drive
            </button>
          )}
          <small className="muted">
            {photos.length ? (photos.length === 1 ? '单张照片' : `1 组 · ${photos.length} 张`) : '可多选'}
          </small>
        </div>
        {!!photos.length && (
          <div className="ab-strip">
            {photos.map((x) => (
              <div key={x.key}>
                <img alt={x.name} src={x.url} />
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`移除 ${x.name}`}
                  disabled={action.busy}
                  onClick={() => setPhotos((p) => p.filter((i) => i !== x))}
                >
                  <X size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
        <Information />
        <Actors value={portraits} onChange={choose} />
        {action.error && (
          <div className="error" role="alert">
            {action.error}
          </div>
        )}
      </form>
    </Dialog>
  )
}

export function EditAlbum({ album, close }: { album: Album; close: () => void }) {
  const action = useGalleryAction()
  const [order, sort] = useState(album.items)
  const [cover, setCover] = useState(album.coverItemId)
  const [portraits, choose] = useState<Portraits>()
  const [revision] = useState(album.revision)
  const current: Portraits = {}
  for (const person of album.people) {
    current[person.actorSlot === 1 ? 'A' : 'B'] = {
      mode: 'library',
      number: person.number,
      revisionId: person.revisionId,
      viewId: person.viewId,
    }
  }
  const move = (i: number, step: number) => {
    const next = [...order]
    const [row] = next.splice(i, 1)
    if (row) {
      next.splice(i + step, 0, row)
      sort(next)
    }
  }
  return (
    <Dialog
      className="wide"
      title="整理组图"
      busy={action.busy}
      onClose={close}
      footer={
        <>
          <button type="button" className="btn btn-secondary" disabled={action.busy} onClick={close}>
            取消
          </button>
          <button type="submit" form="edit-album" className="btn btn-primary" disabled={action.busy}>
            保存
          </button>
        </>
      }
    >
      <form
        className="stack"
        id="edit-album"
        onSubmit={(e) => {
          e.preventDefault()
          const info = fields(new FormData(e.currentTarget))
          void action.run(async () => {
            await request(
              api.PATCH('/api/v1/image/albums/{album_id}', {
                params: { path: { album_id: album.id }, header: { 'If-Match': revision } },
                body: { ...info, order: order.map((x) => x.id), coverItemId: cover, portraits },
              }),
            )
            await action.refresh()
            notify('组图已保存')
            close()
          })
        }}
      >
        <Information album={album} />
        {album.source === 'import' && <Actors value={portraits ?? current} onChange={choose} />}
        <b>封面与顺序</b>
        <div className="ab-strip">
          {order.map((item, i) => (
            <div key={item.id}>
              <img src={src(item.assetId, 256)} alt={item.caption ?? '原图'} />
              <div className="line">
                <button
                  type="button"
                  className="icon-btn"
                  disabled={i === 0}
                  aria-label={`前移第 ${i + 1} 张`}
                  onClick={() => move(i, -1)}
                >
                  <ArrowLeft size={14} />
                </button>
                <button type="button" aria-pressed={cover === item.id} onClick={() => setCover(item.id)}>
                  {cover === item.id ? '封面' : '设封面'}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={i + 1 === order.length}
                  aria-label={`后移第 ${i + 1} 张`}
                  onClick={() => move(i, 1)}
                >
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
        {action.error && (
          <div className="error" role="alert">
            {action.error}
          </div>
        )}
      </form>
    </Dialog>
  )
}
