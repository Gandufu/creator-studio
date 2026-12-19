import { useQueryClient } from '@tanstack/react-query'
import { Download, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { useIdentity } from '../../app/Session'
import { copy, notify } from '../../app/ui'
import { Confirm, Dialog } from '../../components/Dialog'
import { Busy, Failure } from '../../components/State'
import { Viewer } from '../../components/Viewer'
import { InputError } from '../../lib/api-client'
import { fromPicker, imageTypes, src, upload } from '../../lib/assets'
import { pickFromDrive } from '../../lib/google-picker'
import { useAction, useDrive } from '../../lib/queries'
import { cellCrop } from './board'
import { TagsDialog } from './CardActions'
import {
  archive,
  asEdit,
  channels,
  chooseView,
  createFrom,
  cropStyle,
  home,
  type Item,
  type Slot,
  saveMaterial,
  symbol,
  useItem,
  useLibrary,
  useSlots,
} from './data'
import { Extract } from './Extract'
import { Generate } from './Generate'
import { Library } from './Library'
import { PoseEditor } from './Pose'
import { Source } from './Source'
import './collection.css'

type Category = 'wear' | 'pose'
const styles = ['国风', '户外机能', '通勤', '休闲', '礼服', '复古', '未来感', '其他']
const swatches = ['原色', '朱红', '藏蓝', '米白', '松绿', '墨黑']
const shots = ['正面', '斜侧', '侧面', '背面', '俯视', '仰视', '原机位']
const uses = ['正面', '侧面', '背面', '细节', '斜侧', '配饰']
type Props = { kind: Category; mode: string; selected: number; item?: Item }

export function Collection({ kind }: { kind: Category }) {
  const { id } = useParams()
  const [params] = useSearchParams()
  const q = useItem(id)
  const mode = params.get('mode') ?? (id ? 'show' : 'create')
  const slot = Number(params.get('slot')) || 1
  const user = useIdentity()
  const [adjust, set] = useState(false)
  if (id && q.isPending) return <Busy />
  if (id && q.isError) return <Failure error={q.error} retry={() => q.refetch()} />
  if (q.data && q.data.kind !== kind) return <div className="empty-box">素材不存在</div>
  if (!id && user.role === 'viewer') return <Library kind={kind} />
  if (kind === 'pose' && ((!id && mode !== 'import') || adjust))
    return <PoseEditor key={id ?? 'blank'} item={q.data} extract={mode === 'extract'} slot={slot} />
  return (
    <>
      <Library kind={kind} />
      <CollectionForm
        key={id ?? mode}
        kind={kind}
        mode={mode}
        item={q.data}
        selected={slot}
        adjust={() => set(true)}
      />
    </>
  )
}

function CollectionForm({ kind, mode, item, selected, adjust }: Props & { adjust: () => void }) {
  const pose = kind === 'pose'
  const creating = !item && mode === 'create'
  const me = useIdentity()
  const writable = me.role !== 'viewer'
  const cache = useQueryClient()
  const navigate = useNavigate()
  const { state } = useLocation()
  const connection = useDrive()
  const templates = useLibrary({ kind: 'wear', pageSize: 24 })
  const defs = useSlots(kind)
  const [draft, store] = useState(() => asEdit(item))
  const [active, select] = useState(selected)
  const [sample, choose] = useState('')
  const [color, hue] = useState(swatches[0])
  const [tagging, tags] = useState(false)
  const [archiving, remove] = useState(false)
  const [gen, generate] = useState(false)
  const [pick, open] = useState(mode === 'extract')
  const [source, image] = useState('')
  const [view, show] = useState(false)
  const [sheet, slice] = useState(false)
  const [cols, width] = useState(2)
  const [rows, height] = useState(2)
  const [picking, pickingDrive] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const api = useAction()
  const selectedStyle = draft.profile?.features?.style?.[0] ?? '国风'
  const prototypes =
    templates.data?.items
      .map((r) => r.material)
      .filter((v) => v.profile.features?.style?.includes(selectedStyle)) ?? []
  const template =
    creating && sample !== 'none'
      ? (prototypes.find((t) => t.materialId === sample) ?? prototypes[0])
      : undefined
  const values = draft.views.length ? draft.views : (template?.views ?? [])
  const current = values.find((v) => v.slot === active) ?? values[0]
  const name = draft.name.trim()
  const title =
    item?.name ?? (mode === 'import' ? `导入${symbol[kind]}` : mode === 'extract' ? '照片提取' : '生成穿搭')
  const instruction = [!pose && selectedStyle, color !== swatches[0] && color, draft.profile?.traits?.trim()]
    .filter(Boolean)
    .join('，')
  const close = () =>
    navigate(typeof state?.back === 'string' && state.back.startsWith(home[kind]) ? state.back : home[kind], {
      replace: true,
    })
  const possible = !!draft.views.length && !!name && !api.busy
  function edit(slot: number, changes: Partial<Slot>) {
    store((d) => ({
      ...d,
      views: d.views.map((v) =>
        v.slot === slot ? { ...v, ...changes } : changes.primary ? { ...v, primary: false, cover: false } : v,
      ),
    }))
  }
  function add(list: Slot[], baseName = '') {
    store((old) => {
      const existing = [...old.views]
      const start = Math.max(0, ...existing.map((v) => v.slot))
      const added = list.map((x, i) => ({ ...x, slot: start + i + 1 }))
      return {
        ...old,
        name: old.name || baseName.replace(/\.[a-z0-9]+$/i, '').slice(0, 96),
        views: [...existing, ...added],
      }
    })
    select(Math.max(0, ...draft.views.map((v) => v.slot)) + 1)
  }
  function append(input: File[]) {
    if (!input.length) return
    void api.run(async () => {
      const views: Slot[] = []
      let failed = 0
      if (draft.views.length + (sheet ? rows * cols : input.length) > 256)
        throw new InputError('单套视图过多')
      for (const file of sheet ? input.slice(0, 1) : input) {
        try {
          const photo = await upload(file, { purpose: 'material', kind })
          const n = sheet ? rows * cols : 1
          for (let k = 0; k < n; k++) {
            const print = pose ? '正面' : (uses[(draft.views.length + views.length) % uses.length] ?? '细节')
            views.push({
              slot: 1,
              assetId: photo.id,
              label: print,
              angle: print,
              channel: pose ? 'mannequin' : 'photo',
              crop: sheet ? cellCrop(k, cols, rows) : null,
            })
          }
        } catch {
          failed++
        }
      }
      if (views.length) add(views, input[0]?.name)
      if (failed) notify(`${failed} 张导入失败`)
    })
  }
  function detach(slot: number) {
    const entries = draft.views.filter((v) => v.slot !== slot)
    store({ ...draft, views: entries })
    select(entries[0]?.slot ?? 1)
  }
  async function save(use = false) {
    const features = { ...draft.profile?.features }
    if (!pose) features.style = [selectedStyle]
    const result = await saveMaterial(
      cache,
      kind,
      { ...draft, profile: { ...draft.profile, features } },
      item,
    )
    const v = result.views.find((v) => v.slot === current?.slot) ?? chooseView(result)
    if (use && v) navigate(await createFrom(result, v), { replace: true })
    else {
      notify(`${symbol[kind]}已保存`)
      close()
    }
  }
  function selectDrive() {
    pickingDrive(true)
    void api.run(async () => {
      try {
        const picked = await pickFromDrive()
        if (!picked) return
        const result = await fromPicker(picked.id, { kind, purpose: 'material' })
        add(
          [
            {
              assetId: result.id,
              slot: 1,
              angle: '正面',
              label: '正面',
              channel: pose ? 'mannequin' : 'photo',
            },
          ],
          result.name,
        )
      } finally {
        pickingDrive(false)
      }
    })
  }
  const primaryName = kind === 'wear' ? '保存服装' : '保存白模'
  const uploadAction = (
    <>
      <input
        hidden
        ref={file}
        type="file"
        multiple={!sheet}
        accept={imageTypes}
        aria-label={pose ? '导入白模图片' : '导入穿搭图片'}
        onChange={(e) => {
          append(Array.from(e.target.files ?? []))
          e.target.value = ''
        }}
      />
      <button
        type="button"
        className="btn btn-secondary"
        disabled={api.busy}
        onClick={() => file.current?.click()}
      >
        <Upload size={15} />
        添加图片
      </button>
    </>
  )
  const strip = (
    <div className="pm-files">
      {values.map((v) => (
        <button
          key={v.slot}
          type="button"
          aria-pressed={v.slot === current?.slot}
          onClick={() => select(v.slot)}
        >
          <img src={src(v.assetId, v.crop ? 640 : 256)} style={cropStyle(v.crop)} alt="" />
          <small>
            {v.angle || v.label}
            {pose ? ` · ${channels[v.channel ?? 'photo']}` : ''}
          </small>
        </button>
      ))}
    </div>
  )
  const preview = current ? (
    <button type="button" className="sample-view" onClick={() => show(true)}>
      <img alt={current.label ?? name} src={src(current.assetId, 1280)} style={cropStyle(current.crop)} />
    </button>
  ) : (
    <button
      className="sample-view"
      type="button"
      onClick={() => file.current?.click()}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        append(Array.from(e.dataTransfer.files))
      }}
    >
      {pose ? '拖入白模、骨架或深度图' : '服装'} · PNG / JPEG / WebP
    </button>
  )
  const viewActions = current && draft.views.length > 0 && writable && (
    <>
      <div className="pm-chips">
        {pose ? '机位' : '用途'}
        {(pose ? shots : uses).map((label) => (
          <button
            type="button"
            key={label}
            aria-pressed={current.angle === label}
            onClick={() => edit(current.slot, { angle: label, label })}
          >
            {label}
          </button>
        ))}
      </div>
      {pose && (
        <div className="pm-chips">
          通道
          {Object.entries(channels)
            .filter(([key]) => key !== 'photo')
            .map(([key, label]) => (
              <button
                type="button"
                key={key}
                aria-pressed={current.channel === key}
                onClick={() => edit(current.slot, { channel: key as Slot['channel'] })}
              >
                {label}
              </button>
            ))}
        </div>
      )}
      <div className="line wrap">
        <button
          type="button"
          className="cast-link"
          disabled={current.primary}
          onClick={() => edit(current.slot, { primary: true, cover: true })}
        >
          {current.primary ? '默认视图' : '设为默认'}
        </button>
        <button type="button" className="cast-link" onClick={() => detach(current.slot)}>
          移除本张
        </button>
      </div>
    </>
  )
  const form = (
    <>
      {writable && !pose && (
        <label className="field">
          穿搭风格
          <select
            className="select"
            value={selectedStyle}
            onChange={(e) => {
              const style = e.target.value
              store({
                ...draft,
                profile: { ...draft.profile, features: { ...draft.profile?.features, style: [style] } },
              })
              choose('')
              select(1)
            }}
          >
            {[...new Set([selectedStyle, ...styles])].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      )}
      <label className="field">
        {pose ? '姿势名称' : '素材名'}
        <input
          className="input"
          aria-label={pose ? '姿势名称' : '素材名'}
          value={draft.name}
          onChange={(e) => store({ ...draft, name: e.target.value })}
          readOnly={!writable}
          maxLength={96}
          placeholder={template?.name ?? (pose ? '例如，侧身撑伞' : '穿搭名称')}
        />
      </label>
      {creating && (
        <>
          <label className="field">
            样板
            <select
              className="select"
              value={template?.materialId ?? 'none'}
              onChange={(e) => {
                choose(e.target.value)
                select(1)
              }}
            >
              <option value="none">不选样板</option>
              {prototypes.map((t) => (
                <option key={t.materialId} value={t.materialId}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <div className="line wrap outfit-colors">
            配色
            {swatches.map((name, i) => (
              <button
                key={name}
                type="button"
                title={name}
                aria-label={name}
                data-color={i}
                aria-pressed={color === name}
                onClick={() => hue(name)}
              >
                {i === 0 ? '原' : ''}
              </button>
            ))}
          </div>
        </>
      )}
      {!pose && (
        <label className="field">
          素材描述
          <textarea
            className="textarea"
            rows={4}
            maxLength={2000}
            readOnly={!writable}
            value={draft.profile?.traits ?? ''}
            onChange={(e) => store({ ...draft, profile: { ...draft.profile, traits: e.target.value } })}
            placeholder="补充特征或生成要求"
          />
        </label>
      )}
      {writable && (
        <>
          <div className="line wrap">
            {uploadAction}
            {connection.data?.connected && connection.data.pickerAppId && me.role === 'owner' && (
              <button className="cast-link" type="button" onClick={selectDrive}>
                Google Drive
              </button>
            )}
          </div>
          <div className="line wrap">
            {!pose && (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => generate(true)}>
                生成样稿
              </button>
            )}
            {!pose && (
              <button type="button" className="cast-link" onClick={() => open(true)}>
                照片提取
              </button>
            )}
            {pose && !!item?.profile?.cameras?.length && (
              <button type="button" className="cast-link" onClick={adjust}>
                调整动作
              </button>
            )}
            <button type="button" className="cast-link" onClick={() => tags(true)}>
              标签
            </button>
          </div>
          <div className="line wrap">
            {!pose && (
              <button
                type="button"
                className="cast-link"
                onClick={() =>
                  copy(defs.data?.[0]?.prompt.replace('只展示', `${instruction}。只展示`) ?? instruction)
                }
              >
                复制生成词
              </button>
            )}
            {item && (
              <button type="button" className="cast-link muted" onClick={() => remove(true)}>
                归档
              </button>
            )}
          </div>
        </>
      )}
      {api.error && (
        <div role="alert" className="error">
          {api.error}
        </div>
      )}
    </>
  )
  return (
    <>
      {!pick && !picking && !source && (
        <Dialog
          title={title}
          className="wide collection"
          onClose={close}
          busy={api.busy}
          footer={
            <>
              {!pose && <small className="muted form-caption">同一款式 · 多视图</small>}
              <button type="button" className="btn btn-secondary" onClick={close} disabled={api.busy}>
                {writable ? '取消' : '关闭'}
              </button>
              {writable && (
                <>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={!possible}
                    onClick={() => api.run(() => save())}
                  >
                    {primaryName}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!possible}
                    onClick={() => api.run(() => save(true))}
                  >
                    存入并用
                  </button>
                </>
              )}
            </>
          }
        >
          {pose ? (
            <div className="pm-detail">
              <div className="pm-preview">
                {preview}
                {strip}
              </div>
              <aside>
                {form}
                {viewActions}
              </aside>
            </div>
          ) : (
            <div className="outfit-editor">
              <aside className="stack">
                {writable && !creating && (
                  <>
                    <div className="at-seg">
                      <button type="button" aria-pressed={!sheet} onClick={() => slice(false)}>
                        参考图
                      </button>
                      <button type="button" aria-pressed={sheet} onClick={() => slice(true)}>
                        整板切片
                      </button>
                    </div>
                    {sheet && (
                      <div className="line">
                        <label className="field">
                          列数
                          <input
                            type="number"
                            className="input"
                            min={1}
                            max={8}
                            value={cols}
                            onChange={(e) =>
                              width(Math.min(8, Math.max(1, Math.round(Number(e.target.value)))))
                            }
                          />
                        </label>
                        <label className="field">
                          行数
                          <input
                            type="number"
                            className="input"
                            min={1}
                            max={8}
                            value={rows}
                            onChange={(e) =>
                              height(Math.min(8, Math.max(1, Math.round(Number(e.target.value)))))
                            }
                          />
                        </label>
                      </div>
                    )}
                  </>
                )}
                {form}
              </aside>
              <section className="stack">
                <div className="line">
                  <b>{name || template?.name || '服装'}</b>
                  <small className="muted">{values.length} 张</small>
                  {current && (
                    <a
                      className="btn btn-secondary btn-xs"
                      href={`${src(current.assetId)}?download=true`}
                      download
                    >
                      <Download size={13} />
                      下载
                    </a>
                  )}
                </div>
                {preview}
                {strip}
                {viewActions}
              </section>
            </div>
          )}
        </Dialog>
      )}
      {pick && (
        <Source
          kind="wear"
          close={() => open(false)}
          select={(asset, title) => {
            open(false)
            image(asset)
            if (!name) store({ ...draft, name: title.replace(/\.[a-z]+$/i, '').slice(0, 96) })
          }}
        />
      )}
      {source && (
        <Extract
          id={source}
          title={title}
          cancel={() => image('')}
          apply={(id) => {
            add([{ assetId: id, slot: 1, angle: '正面', label: '提取图' }])
            image('')
          }}
        />
      )}
      {view && (
        <Viewer
          items={values.map((v) => ({ id: v.assetId, label: v.label ?? title }))}
          index={values.findIndex((x) => x.slot === current?.slot)}
          set={(index) => select(values[index]?.slot ?? 1)}
          close={() => show(false)}
        />
      )}
      {tagging && (
        <TagsDialog
          kind={kind}
          draft={draft}
          close={() => tags(false)}
          save={(next) => {
            store(next)
            tags(false)
          }}
        />
      )}
      {archiving && item && (
        <Confirm
          title={`归档${symbol[kind]}`}
          description="归档后保留历史记录，编号不再用于新的创作。"
          confirm="归档"
          onClose={() => remove(false)}
          onConfirm={() => {
            remove(false)
            void api.run(async () => {
              await archive(cache, item)
              close()
            })
          }}
        />
      )}
      {gen && (
        <Generate
          kind="wear"
          title={name || template?.name || '新穿搭'}
          sources={
            current
              ? [
                  current.assetId,
                  ...values
                    .filter((v) => v.slot !== current.slot)
                    .slice(0, 3)
                    .map((v) => v.assetId),
                ]
              : []
          }
          slots={[1, 2, 3, 4]}
          note={instruction}
          onClose={() => generate(false)}
          onApply={(entries, name) => {
            store({ ...draft, name, views: entries })
            select(entries[0]?.slot ?? 1)
            generate(false)
          }}
        />
      )}
    </>
  )
}
