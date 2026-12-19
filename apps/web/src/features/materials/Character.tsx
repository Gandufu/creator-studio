import { useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { useIdentity } from '../../app/Session'
import { notify } from '../../app/ui'
import { Confirm, Dialog } from '../../components/Dialog'
import { Busy, Failure } from '../../components/State'
import { Viewer } from '../../components/Viewer'
import type { Model } from '../../lib/api-client'
import { fromPicker, imageTypes, src, upload } from '../../lib/assets'
import { pickFromDrive } from '../../lib/google-picker'
import { useAction, useDrive } from '../../lib/queries'
import { two } from '../creation/types'
import { BoardGrid } from './BoardGrid'
import { label, positions, sequence, transport, updateCell } from './board'
import { ConfirmBase, History, SlotPrompt, TagsDialog } from './CardActions'
import { exportCard, exportSheet, importCard } from './card-io'
import {
  archive,
  asEdit,
  base,
  chooseView,
  createFrom,
  type Edit,
  home,
  type Item,
  type Slot,
  saveMaterial,
  useItem,
  useSlots,
} from './data'
import { BoardCut, CropDialog } from './FrameDialog'
import { Generate } from './Generate'
import { Portraits } from './Portraits'
import { Source } from './Source'
import './board.css'

type Slots = Model['SlotDefinition'][]
type Panel = 'import' | 'features' | 'history' | 'prompt' | 'discard' | 'archive' | 'base' | 'gallery'
type Job = { slots: number[]; item?: Item }
export function Character() {
  const { id } = useParams()
  const card = useItem(id)
  const slots = useSlots('person')
  if (id && card.isError) return <Failure error={card.error} retry={() => card.refetch()} />
  if (slots.isError) return <Failure error={slots.error} retry={() => slots.refetch()} />
  if ((id && card.isPending) || slots.isPending) return <Busy />
  if (card.data && card.data.kind !== 'person') return <div className="empty-box">角色不可用</div>
  return <Board key={id ?? 'new'} initial={card.data} slots={slots.data} />
}

function Board({ initial, slots }: { initial?: Item; slots: Slots }) {
  const query = useQueryClient()
  const go = useNavigate()
  const [params, setParams] = useSearchParams()
  const [record, replace] = useState(initial)
  const me = useIdentity()
  const writable = me.role !== 'viewer'
  const [draft, set] = useState(() => asEdit(initial))
  const [panel, open] = useState<Panel | undefined>(params.get('mode') === 'import' ? 'import' : undefined)
  const [crop, adjust] = useState<Slot>()
  const [board, cut] = useState<string>()
  const [view, show] = useState<Slot>()
  const [job, generate] = useState<Job>()
  const [notes, writeNotes] = useState<Record<number, string>>({})
  const [dirty, mark] = useState(false)
  const busy = useAction()
  const connection = useDrive()
  const files = useRef<HTMLInputElement>(null)
  const pickCard = useRef<HTMLInputElement>(null)
  const sheet = useRef<HTMLInputElement>(null)
  const focus = Number(params.get('slot'))
  const main = draft.views.find((x) => x.primary)
  const active = positions.includes(focus) ? focus : (main?.slot ?? 6)
  const def = slots[active - 1]
  const value = draft.views.find((x) => x.slot === active)
  const example = draft.profile?.candidates?.[String(active)]
  const image = value?.assetId ?? example
  const name = `${two(active)} ${def?.label}`
  const title = draft.name.trim()
  const complete = base.every((n) => draft.views.some((x) => x.slot === n))
  const confirmed = !!draft.profile?.baseConfirmed && complete
  const close = () => open(undefined)
  const back = () => go(home.person)
  const move = (n: number) => setParams({ slot: String(n) }, { replace: true })
  function change(fn: (d: Edit) => void) {
    if (!writable) return
    busy.clear()
    mark(true)
    set((old) => {
      const d = structuredClone(old)
      fn(d)
      for (const row of d.views) row.label = slots[row.slot - 1]?.label
      return d
    })
  }
  const profile = (changes: Partial<Model['Profile']>) =>
    change((d) => {
      d.profile = { ...d.profile, ...changes }
    })
  function put(n: number, options: Partial<Slot> | null) {
    change((d) => updateCell(d, n, options))
  }
  function place(entries: Slot[], text?: string) {
    change((d) => {
      for (const entry of entries) updateCell(d, entry.slot, entry)
      if (!d.name && text) d.name = text
    })
    if (entries[0]) move(entries[0].slot)
  }
  function local(pictures: File[], n = active) {
    if (!pictures.length) return
    close()
    const order = sequence(draft.views, n, pictures.length)
    if (order.length < pictures.length) {
      notify('可用格位不足')
      return
    }
    void busy.run(async () => {
      let failed = 0
      const selected: Slot[] = []
      for (const [i, file] of pictures.entries()) {
        const slot = order[i]
        if (!slot) continue
        try {
          const img = await upload(file, { purpose: 'material', kind: 'person' })
          selected.push({
            slot,
            assetId: img.id,
            prompt: '',
            ...(!main && pictures.length === 32 ? { primary: slot === 6 } : {}),
          })
        } catch {
          failed++
        }
      }
      if (selected.length) place(selected, pictures[0]?.name.replace(/\.[^.]+$/, '').slice(0, 96))
      if (failed) notify(`${failed} 张图片未导入`)
    })
  }
  async function save(): Promise<Item> {
    if (record && !dirty) return record
    const result = await saveMaterial(query, 'person', draft, record)
    replace(result)
    set(asEdit(result))
    mark(false)
    return result
  }
  function commit(use = false, leave = false) {
    void busy.run(async () => {
      const saved = await save()
      const photo = chooseView(saved)
      if (use && photo) go(await createFrom(saved, photo))
      else if (leave) back()
      else {
        notify('角色卡已保存')
        if (!initial) go(`${home.person}/${saved.materialId}?slot=${active}`, { replace: true })
      }
    })
  }
  function make(numbers: number[]) {
    if (!numbers.length) {
      notify('格位已填满')
      return
    }
    void busy.run(async () => {
      const item = draft.views.length ? await save() : undefined
      generate({ slots: numbers, item })
    })
  }
  function loadCard(file?: File) {
    if (!file) return
    close()
    void busy.run(async () => {
      const imported = await importCard(file)
      change((d) => Object.assign(d, imported))
      move(imported.views.find((x) => x.primary)?.slot ?? 6)
    })
  }
  const cannotSave = !writable || !title || !main || busy.busy
  const pinned = record?.views.find((v) => v.slot === active && v.assetId === value?.assetId)
  const origin =
    value?.prompt || pinned?.origin === 'generation'
      ? '推演'
      : pinned?.origin === 'import'
        ? '图库'
        : value
          ? '原图'
          : example
            ? '候选'
            : '待填'
  const baseText = def?.prompt ?? ''
  const prompt = draft.profile?.traits
    ? baseText.replace('仅生成角色卡', `${draft.profile.traits}\n仅生成角色卡`)
    : baseText
  const viewer = showCurrent()
  function showCurrent(): Slot[] {
    if (!view) return []
    const group = [...draft.views]
    if (!group.some((row) => row.slot === view.slot)) group.push(view)
    return group.sort((a, b) => a.slot - b.slot)
  }
  return (
    <div className="cast-work page-canvas">
      <header className="dt-head">
        <h2>角色卡</h2>
        <input
          className="input"
          id="mkTitle"
          maxLength={96}
          placeholder="角色名称"
          aria-label="角色名称"
          value={draft.name}
          readOnly={!writable}
          onChange={(e) => {
            const text = e.target.value
            change((d) => {
              d.name = text
            })
          }}
        />
        <small className="muted">{busy.busy ? '处理中' : dirty ? '未保存' : ''}</small>
        <span className="is-space" />
        <button
          className="btn btn-secondary"
          type="button"
          onClick={() => (dirty ? open('discard') : back())}
        >
          ‹ 人像颜值库
        </button>
        <button
          className="btn btn-secondary"
          type="button"
          disabled={!main || busy.busy}
          onClick={() => busy.run(() => exportCard(draft))}
        >
          导出角色卡
        </button>
        {writable && (
          <>
            <button
              className="btn btn-secondary"
              type="button"
              disabled={cannotSave}
              onClick={() => commit(true)}
            >
              用于生成
            </button>
            <button className="btn btn-primary" type="button" disabled={cannotSave} onClick={() => commit()}>
              保存角色卡
            </button>
          </>
        )}
      </header>
      {busy.error && (
        <span role="alert" className="error material-error">
          {busy.error}
        </span>
      )}
      <input
        type="file"
        ref={files}
        aria-label="本地角色图"
        hidden
        multiple
        accept={imageTypes}
        onChange={(e) => {
          local(Array.from(e.target.files ?? []))
          e.target.value = ''
        }}
      />
      <input
        type="file"
        ref={pickCard}
        aria-label="导入角色卡文件"
        hidden
        accept=".json,application/json"
        onChange={(e) => {
          loadCard(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <input
        type="file"
        ref={sheet}
        aria-label="导入整板"
        hidden
        accept={imageTypes}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) {
            close()
            void busy.run(async () => {
              const result = await upload(file, { purpose: 'material', kind: 'person' })
              cut(result.id)
            })
          }
        }}
      />
      <div className="cast-layout">
        <Portraits
          enabled={writable}
          main={main}
          assist={draft.views.filter((v) => v.auxiliary)}
          front={draft.views.find((x) => x.slot === 6)}
          ignore={draft.profile?.ignoreOutfit !== false}
          traits={draft.profile?.traits ?? ''}
          add={() => files.current?.click()}
          pick={move}
          adjust={adjust}
          show={show}
          remove={(v) => put(v.slot, { auxiliary: false })}
          traitsChange={(traits) => profile({ traits })}
          ignoreChange={(ignoreOutfit) => profile({ ignoreOutfit })}
          features={() => open('features')}
        />
        <section className="cast-grid-area">
          <div className="cast-count">
            <b>32 格角色卡</b>
            <small>已填 {draft.views.length} / 32</small>
            <span className="is-space" />
            {writable && (
              <>
                <button type="button" className="btn btn-secondary" onClick={() => files.current?.click()}>
                  选图
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => open('import')}>
                  导入
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={!complete || confirmed}
                  title="01 全身正面、06 正脸、07 侧脸、08 斜侧"
                  onClick={() => open('base')}
                >
                  {confirmed ? '已确认' : '确认四格'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={!confirmed || cannotSave || draft.views.length === 32}
                  onClick={() => make(positions.filter((i) => !draft.views.some((v) => v.slot === i)))}
                >
                  补齐余格
                </button>
              </>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!main || busy.busy}
              onClick={() => busy.run(() => exportSheet(draft))}
            >
              导出整板
            </button>
          </div>
          <BoardGrid
            id={record?.materialId}
            draft={draft}
            slots={slots}
            active={active}
            move={move}
            editable={writable && !busy.busy}
            drop={(picture, n) => local([picture], n)}
            swap={(from, to) => {
              if (positions.includes(from)) {
                change((d) => transport(d, from, to))
                move(to)
              }
            }}
          />
        </section>
        <aside className="cast-inspector">
          <div id="castPhoto">
            <div className="cast-count">
              <b>{name}</b>
              <span className="is-space" />
              <button type="button" className="cast-link" onClick={() => open('prompt')}>
                本格提示词
              </button>
            </div>
            {image ? (
              <button
                type="button"
                className="cast-enlarge"
                onClick={() => show({ assetId: image, slot: active, label: def?.label })}
              >
                <img src={src(image, 1280)} alt={name} />
                <span>放大</span>
              </button>
            ) : (
              <button
                type="button"
                className="portrait-blank"
                disabled={!writable}
                onClick={() => files.current?.click()}
              >
                <Plus size={24} />
                添加图片
              </button>
            )}
            <div className="cast-info">
              <small>
                {origin} {record && `· v${record.revision}`}
              </small>
              {writable && (
                <>
                  <button className="cast-link" type="button" onClick={() => files.current?.click()}>
                    {value ? '本地换图' : '本地选图'}
                  </button>
                  <button className="cast-link" type="button" onClick={() => open('gallery')}>
                    {value ? '图库换图' : '图库选图'}
                  </button>
                </>
              )}
            </div>
            {writable && value && (
              <div className="pm-chips">
                <button
                  type="button"
                  aria-pressed={!!value.primary}
                  onClick={() => put(active, { primary: true })}
                >
                  {value.primary ? '主肖像' : '设为主肖像'}
                </button>
                <button
                  type="button"
                  disabled={value.primary}
                  aria-pressed={!!value.auxiliary}
                  onClick={() => put(active, { auxiliary: !value.auxiliary })}
                >
                  {value.auxiliary ? '取消辅助' : '设为辅助'}
                </button>
                <button type="button" disabled={value.cover} onClick={() => put(active, { cover: true })}>
                  {value.cover ? '已设封面' : '设封面'}
                </button>
                <button type="button" onClick={() => put(active, null)}>
                  移出
                </button>
              </div>
            )}
            {writable && !value && example && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => put(active, { assetId: example, prompt })}
              >
                采纳本格
              </button>
            )}
          </div>
          {writable && (
            <div className="stack">
              <div className="line wrap">
                <button
                  className="btn btn-secondary btn-sm"
                  type="button"
                  disabled={busy.busy || !title}
                  onClick={() => make([active])}
                >
                  生成本格
                </button>
                {main && !complete && (
                  <button
                    className="cast-link"
                    type="button"
                    onClick={() => make(base.filter((n) => !draft.views.some((v) => v.slot === n)))}
                    disabled={cannotSave}
                  >
                    补基础格
                  </button>
                )}
                {value && !value.primary && (
                  <button type="button" className="cast-link" onClick={() => adjust(value)}>
                    调整取景
                  </button>
                )}
              </div>
              {record && (
                <div className="line spread">
                  <button className="cast-link" type="button" onClick={() => open('history')}>
                    单格版本
                  </button>
                  <button className="cast-link muted" type="button" onClick={() => open('archive')}>
                    归档
                  </button>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
      {panel === 'import' && (
        <Dialog title="导入角色卡" onClose={close}>
          <div className="pm-chips">
            <button type="button" onClick={() => files.current?.click()}>
              多张照片
            </button>
            <button type="button" onClick={() => sheet.current?.click()}>
              整板切片
            </button>
            <button type="button" onClick={() => pickCard.current?.click()}>
              角色卡文件
            </button>
            {connection.data?.connected && connection.data.pickerAppId && me.role === 'owner' && (
              <button
                type="button"
                onClick={() => {
                  close()
                  void busy.run(async () => {
                    const f = await pickFromDrive()
                    if (f) {
                      const a = await fromPicker(f.id, { purpose: 'material', kind: 'person' })
                      place([{ slot: active, assetId: a.id }], f.name)
                    }
                  })
                }}
              >
                Google Drive
              </button>
            )}
          </div>
        </Dialog>
      )}
      {panel === 'gallery' && (
        <Source
          kind="person"
          select={(assetId) => {
            put(active, { assetId, prompt: '' })
            close()
          }}
          close={close}
        />
      )}
      {panel === 'features' && (
        <TagsDialog
          draft={draft}
          kind="person"
          close={close}
          save={(result) => {
            change((d) => Object.assign(d, result))
            close()
          }}
        />
      )}
      {panel === 'base' && (
        <ConfirmBase
          draft={draft}
          accept={() => {
            profile({ baseConfirmed: true })
            close()
          }}
          close={close}
        />
      )}
      {panel === 'history' && record && (
        <History
          slot={active}
          item={record}
          close={close}
          choose={(old) => {
            put(active, { ...old, primary: value?.primary, cover: value?.cover, auxiliary: value?.auxiliary })
            close()
          }}
        />
      )}
      {panel === 'prompt' && (
        <SlotPrompt
          title={name}
          initial={value?.prompt ?? notes[active]}
          text={prompt}
          close={close}
          save={(text) => {
            if (value && writable) put(active, { prompt: text })
            else if (writable) writeNotes((old) => ({ ...old, [active]: text }))
            close()
          }}
        />
      )}
      {panel === 'discard' && (
        <Dialog
          title="保存角色卡？"
          onClose={close}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={close}>
                继续编辑
              </button>
              <button type="button" className="btn btn-ghost" onClick={back}>
                放弃修改
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => commit(false, true)}
                disabled={cannotSave}
              >
                保存并返回
              </button>
            </>
          }
        >
          当前格位和肖像选择尚未保存。{busy.error && <span className="error">{busy.error}</span>}
        </Dialog>
      )}
      {panel === 'archive' && record && (
        <Confirm
          title="归档角色"
          description="保留已有照片中的角色版本，人物编号不再用于新任务。"
          confirm="归档"
          busy={busy.busy}
          onClose={close}
          onConfirm={() => {
            close()
            void busy.run(async () => {
              await archive(query, record)
              back()
            })
          }}
        />
      )}
      {view && (
        <Viewer
          items={viewer.map((x) => ({ id: x.assetId, label: label(x) }))}
          index={viewer.findIndex((row) => row.slot === view.slot)}
          set={(n) => show(viewer[n])}
          close={() => show(undefined)}
        />
      )}
      {crop && (
        <CropDialog
          item={crop}
          close={() => adjust(undefined)}
          save={(bounds) => {
            put(crop.slot, { crop: bounds })
            adjust(undefined)
          }}
        />
      )}
      {board && (
        <BoardCut
          assetId={board}
          close={() => cut(undefined)}
          save={(rows) => {
            place(rows)
            cut(undefined)
          }}
        />
      )}
      {job && (
        <Generate
          kind="person"
          title={title}
          sources={[]}
          slots={job.slots}
          item={job.item}
          note={job.item ? '' : draft.profile?.traits}
          initialPrompt={job.slots.length === 1 ? (value?.prompt ?? notes[active]) : undefined}
          onClose={() => generate(undefined)}
          onApply={(photos) => {
            place(photos)
            generate(undefined)
          }}
        />
      )}
    </div>
  )
}
