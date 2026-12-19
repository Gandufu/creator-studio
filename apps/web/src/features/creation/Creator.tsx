import { Save, Sparkles, Upload, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { useIdentity } from '../../app/Session'
import { notify } from '../../app/ui'
import { Dialog } from '../../components/Dialog'
import { Busy, Failure } from '../../components/State'
import { api, request } from '../../lib/api-client'
import { imageTypes, upload } from '../../lib/assets'
import { selectNode } from '../../lib/selection-bridge'
import { PictureGrid } from '../gallery/Pick'
import { selection } from '../materials/data'
import { Picker } from '../materials/Picker'
import { ConfirmRun } from './ConfirmRun'
import { Inputs } from './Inputs'
import { OutputModel } from './OutputModel'
import { Prompt } from './Prompt'
import { Results } from './Results'
import {
  type Active,
  applyChoice,
  type Change,
  type Draft,
  getChoice,
  initial,
  keyOf,
  labels,
  nextMotion,
  type Position,
  resize,
  same,
} from './types'
import { type Task, useExecution, usePreview, useTask } from './useExecution'
import { Works } from './Works'
import './photos.css'

const start = { group: 1, shot: 1 }
export function Creator() {
  const { id } = useParams()
  const [search] = useSearchParams()
  const from = id ?? search.get('draft') ?? undefined
  const viewer = useIdentity().role === 'viewer'
  const query = useTask(viewer ? undefined : from)
  if (viewer)
    return <Navigate replace to={from ? `/studio/image?task=${encodeURIComponent(from)}` : '/studio/image'} />
  if (from && query.isPending) return <Busy />
  if (from && query.isError) return <Failure error={query.error} retry={() => query.refetch()} />
  const g = Number(search.get('group')),
    i = Number(search.get('shot'))
  const seed = query.data
  const at =
    seed &&
    Number.isInteger(g) &&
    Number.isInteger(i) &&
    i > 0 &&
    seed.draft.plan?.groups[g - 1]?.shots[i - 1]
      ? { ...seed, draft: { ...seed.draft, current: { group: g, shot: i } } }
      : seed
  return <Editor key={from ?? search.get('blank') ?? 'new'} seed={at} />
}

function Editor({ seed }: { seed?: Task }) {
  const navigate = useNavigate()
  const [draft, store] = useState(() => initial(seed?.draft))
  const [title, rename] = useState(seed?.title ?? '')
  const [naming, setNaming] = useState(false)
  const [current, setCurrent] = useState<Position>(draft.current ?? start)
  const [multi, mode] = useState(
    draft.plan.groups.length > 1 || (draft.plan.groups[0]?.shots.length ?? 1) > 1,
  )
  const [active, setActive] = useState<Active>()
  const [works, setWorks] = useState(false)
  const [privateImage, setPrivate] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const flow = useExecution(seed, (next) => {
    if (!seed && next.shots.length) navigate(`/studio/image/tasks/${next.taskId}`, { replace: true })
  })
  const t = flow.detail
  const ready = useMemo<Draft>(
    () => ({ ...draft, current: undefined, model: flow.model?.id ?? draft.model }),
    [flow.model, draft],
  )
  const preview = usePreview(ready, t?.taskId)
  const frames = preview.frames
  const each = draft.plan.groups[0]?.shots.length ?? 1
  const total = draft.plan.groups.length * each
  const frame = frames.find((f) => same(f, current))
  const saved = t?.shots.find((f) => same(f, current))
  const hasShots = !!t?.shots.length
  const running = Boolean(t?.activeRunId)
  const waiting = running && flow.run?.status === 'unknown'
  const partial = !!t?.shots.some((f) => f.selected) && t.shots.length < total
  const check = frames.find((f) => f.checkEdits)
  const awaiting = flow.run?.status === 'awaiting_upload'
  const stale = frames.filter((f) => f.changed && f.selected)
  const todo = frames.filter((f) => !f.selected || f.changed).length
  const retry =
    t?.shots.filter((f) => f.target?.state === 'failed' || f.target?.state === 'cancelled').length ?? 0
  const name =
    title.trim() ||
    draft.plan.instruction.trim().slice(0, 24) ||
    frames[0]?.bindings.find((b) => b.kind === 'person' && b.name)?.name ||
    (draft.plan.people === 2 ? '双人照' : '单人照')
  const error = flow.error || preview.error
  const reset = () => {
    selectNode()
    navigate(`/studio/image/new?blank=${crypto.randomUUID()}`, { replace: true })
    store(initial())
    setCurrent(start)
    mode(false)
    rename('')
    setActive(undefined)
    setWorks(true)
  }
  const move = (p: Position) => setCurrent({ group: p.group, shot: p.shot })
  const open = (p?: Active) => {
    if (p?.kind === 'pose') move(p)
    if (p?.kind === 'wear') {
      p = { ...p, shot: p.group === current.group ? current.shot : 1 }
      move(p)
    }
    setActive(!p || (active && keyOf(active) === keyOf(p)) ? undefined : p)
    if (!p) selectNode()
  }
  const edit: Change = (fn) => {
    flow.clear()
    store((prev) => {
      const next = structuredClone(prev)
      fn(next)
      return next
    })
  }
  function toggle(on: boolean) {
    if (on === multi) return
    mode(on)
    move(start)
    open()
    edit((d) => resize(d, 1, on ? 6 : 1))
  }
  function add(files: File[]) {
    if (!files.length) return
    void flow.guard(async () => {
      for (const image of files.slice(0, 14 - (draft.plan.references?.length ?? 0))) {
        const asset = await upload(image)
        edit((d) => {
          d.plan.references = [...(d.plan.references ?? []), { assetId: asset.id, purpose: 'composition' }]
        })
      }
      open()
    })
  }
  function portrait(image?: File) {
    if (!image || !active) return
    const pos = active
    void flow.guard(async () => {
      const task = t ?? (await flow.save(name, ready))
      const asset = await upload(image, { purpose: 'temporary', taskId: task.taskId, taskOnly: privateImage })
      edit((d) => applyChoice(d, pos, { assetId: asset.id, mode: 'temporary' }))
      open()
    })
  }
  const body = { ...ready, current }
  const disabled = flow.busy || preview.pending || !!preview.error || !frames.length || !!check || !flow.model
  const updateTrial = partial && stale.length > 0
  function fork() {
    void flow.guard(async () => {
      const other = structuredClone(body)
      for (const side of ['A', 'B'] as const) {
        if (other.plan.portraits?.[side]?.mode === 'temporary') delete other.plan.portraits[side]
      }
      const { data } = await request(
        api.POST('/api/v1/image/tasks', {
          body: { title: `${name} · 副本`.slice(0, 120), parentId: t?.taskId, draft: other },
        }),
      )
      notify('已另存草稿')
      navigate(`/studio/image/tasks/${data.taskId}`)
    })
  }
  function run(trial = false) {
    setWorks(false)
    open()
    const op = trial
      ? 'trial'
      : retry && !stale.length
        ? 'retry'
        : partial && !stale.length
          ? 'continue'
          : !hasShots
            ? 'generate'
            : todo
              ? 'update'
              : 'reroll'
    void flow.submit(
      name,
      body,
      op,
      trial || op === 'reroll'
        ? [current]
        : updateTrial
          ? stale.map((f) => ({ group: f.group, shot: f.shot }))
          : undefined,
    )
  }
  const label = updateTrial
    ? `更新试拍 ${stale.length} 张`
    : retry && !stale.length
      ? `重试 ${retry} 张`
      : partial && !stale.length
        ? `续拍 ${todo} 张`
        : !hasShots
          ? `生成 ${total} 张`
          : todo
            ? `更新 ${todo} 张`
            : '重做本张'

  return (
    <div className="dt-work ph-studio page-canvas" data-view="create">
      <div className="ph-heading">
        <h2>照片创作</h2>
        <div className="line">
          <OutputModel flow={flow} />
          <select
            className="select"
            aria-label="画幅"
            value={draft.aspectRatio ?? '3:4'}
            disabled={running}
            onChange={(e) => {
              const value = e.target.value
              edit((d) => {
                d.aspectRatio = value as Draft['aspectRatio']
              })
            }}
          >
            {['3:4', '4:3', '1:1', '9:16', '16:9'].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <button
            type="button"
            className="icon-btn"
            title="保存草稿"
            aria-label="保存草稿"
            disabled={flow.busy}
            onClick={() => setNaming(true)}
          >
            <Save size={16} />
          </button>
          <button type="button" className="btn btn-secondary" onClick={reset}>
            ＋ 新建
          </button>
        </div>
      </div>
      <aside className="ph-inputs" data-set={multi}>
        <Inputs
          id={t?.taskId}
          draft={draft}
          disabled={flow.busy}
          edit={edit}
          frames={frames}
          active={active}
          open={open}
          current={current}
          move={move}
          multi={multi}
          toggle={toggle}
          add={add}
        />
        <Prompt
          draft={draft}
          current={current}
          frame={frame?.repeat && !todo && !retry ? { ...frame, ...frame.repeat } : frame}
          history={saved}
          edit={edit}
          move={(p) => {
            open()
            move(p)
          }}
          id={t?.taskId}
        />
        <footer>
          {check && !same(current, check) && (
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => move(check)}>
              第 {check.group} 组 · {check.shot} 待核对
            </button>
          )}
          {flow.conflict && (
            <div className="line wrap">
              <button type="button" className="btn btn-secondary btn-xs" onClick={() => location.reload()}>
                重新载入
              </button>
              <button type="button" className="btn btn-secondary btn-xs" disabled={flow.busy} onClick={fork}>
                另存草稿
              </button>
              {Object.values(draft.plan.portraits ?? {}).some((c) => c.mode === 'temporary') && (
                <small>临时人像需重新选择</small>
              )}
            </div>
          )}
          {error && (
            <div className="error" role="alert">
              {error} {!flow.model && <Link to="/settings/models">模型设置</Link>}
            </div>
          )}
          <div className="ph-line">
            <small>
              {running
                ? waiting
                  ? '实扣待核对'
                  : awaiting
                    ? `等待回传 · ${flow.run?.completed ?? 0} / ${flow.run?.total ?? total}`
                    : `生成中 · ${flow.run?.completed ?? 0} / ${flow.run?.total ?? total}`
                : multi
                  ? `${draft.plan.groups.length} 组 · 共 ${total} 张`
                  : `${draft.plan.people === 2 ? '双人照' : '单人照'} · 1 张`}
            </small>
            {running ? (
              <button
                type="button"
                disabled={flow.busy || waiting}
                onClick={flow.stop}
                className="btn btn-secondary"
              >
                停止
              </button>
            ) : (
              <>
                {total > 1 && !hasShots && (
                  <button
                    type="button"
                    data-ph="trial"
                    className="btn btn-secondary"
                    disabled={disabled}
                    onClick={() => run(true)}
                  >
                    试拍本张
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary"
                  data-ph="make"
                  disabled={disabled}
                  onClick={() => run()}
                >
                  <Sparkles />
                  {flow.model?.id === 'harness' ? `交给 AI · ${label}` : label}
                </button>
              </>
            )}
          </div>
        </footer>
      </aside>
      <section className="ph-main">
        {hasShots && t && !works ? (
          <Results task={t} frames={frames} move={move} works={() => setWorks(true)} />
        ) : (
          <Works
            open={(id) => {
              if (t?.taskId === id && hasShots) setWorks(false)
              else navigate(`/studio/image/tasks/${id}`)
            }}
          />
        )}
        {active && (
          <div className="ph-shelf">
            <header className="ph-line">
              <h2>{labels[active.kind]}</h2>
              <div className="line">
                {active.kind === 'person' && (
                  <>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={privateImage}
                        onChange={(e) => setPrivate(e.target.checked)}
                      />
                      原图不传云盘
                    </label>
                    <input
                      ref={file}
                      hidden
                      type="file"
                      accept={imageTypes}
                      aria-label="上传临时人像"
                      onChange={(e) => {
                        portrait(e.target.files?.[0])
                        e.target.value = ''
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={flow.busy}
                      onClick={() => file.current?.click()}
                    >
                      <Upload size={14} />
                      临时人像
                    </button>
                  </>
                )}
                <button type="button" className="icon-btn" onClick={() => open()} aria-label="收起选图">
                  <X size={16} />
                </button>
              </div>
            </header>
            {active.kind === 'reference' ? (
              <PictureGrid
                select={(photo) => {
                  if ((draft.plan.references?.length ?? 0) >= 14) return notify('最多 14 张参考图')
                  if (draft.plan.references?.some((x) => x.assetId === photo.assetId))
                    return notify('已选这张照片')
                  edit((d) => {
                    d.plan.references = [
                      ...(d.plan.references ?? []),
                      { assetId: photo.assetId, purpose: 'composition' },
                    ]
                  })
                  open()
                }}
              />
            ) : (
              <Picker
                key={active.kind}
                kind={active.kind}
                picked={getChoice(draft, active)}
                onPick={(item, view) => {
                  const next = nextMotion(draft, active)
                  edit((d) => applyChoice(d, active, selection(item, view)))
                  open(next)
                }}
              />
            )}
          </div>
        )}
      </section>
      {naming && (
        <Dialog
          busy={flow.busy}
          title="保存草稿"
          onClose={() => setNaming(false)}
          footer={
            <button type="submit" disabled={flow.busy} className="btn btn-primary" form="save-draft">
              保存
            </button>
          }
        >
          <form
            id="save-draft"
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              const value = String(new FormData(e.currentTarget).get('name')).trim()
              void flow.guard(async () => {
                const saved = await flow.save(value, body)
                rename(saved.title)
                setNaming(false)
                notify('已保存')
                navigate(`/studio/image/tasks/${saved.taskId}`, { replace: true })
              })
            }}
          >
            <label className="field">
              名称
              <input className="input" name="name" maxLength={120} required defaultValue={name} />
            </label>
            {flow.error && <span className="error">{flow.error}</span>}
          </form>
        </Dialog>
      )}
      <ConfirmRun flow={flow} />
    </div>
  )
}
