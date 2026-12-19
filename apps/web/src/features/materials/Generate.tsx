import { Copy, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { copy } from '../../app/ui'
import { Dialog } from '../../components/Dialog'
import { Viewer } from '../../components/Viewer'
import type { Model } from '../../lib/api-client'
import { src } from '../../lib/assets'
import { ConfirmRun } from '../creation/ConfirmRun'
import { OutputModel } from '../creation/OutputModel'
import { type Kind, two } from '../creation/types'
import { type Task, useExecution, usePreview } from '../creation/useExecution'
import { type Item, type Slot, symbol, useSlots } from './data'

type Props = {
  kind: Kind
  title: string
  sources: string[]
  slots: number[]
  item?: Item
  note?: string
  initialPrompt?: string
  onApply: (result: Slot[], name: string) => void
  onClose: () => void
  seed?: Task
}
export function Generate({
  kind,
  title,
  sources,
  slots,
  item,
  note,
  initialPrompt,
  onApply,
  onClose,
  seed,
}: Props) {
  const definitions = useSlots(kind)
  const [name, rename] = useState(seed?.title ?? title)
  const [instruction, write] = useState(seed?.draft.material?.instruction ?? note ?? '')
  const [overrides, replace] = useState<Record<string, string>>(
    seed?.draft.material?.overrides ??
      (initialPrompt && slots.length === 1 ? { [String(slots[0])]: initialPrompt } : {}),
  )
  const [index, focus] = useState(0)
  const [large, zoom] = useState<number>()
  const flow = useExecution(seed)
  const task = flow.detail
  const draft = useMemo<Model['Draft']>(
    () => ({
      model: flow.model?.id,
      aspectRatio: '3:4',
      material: {
        kind,
        slots,
        instruction,
        overrides,
        sourceAssetIds: sources,
        materialId: item?.materialId ?? seed?.draft.material?.materialId,
        revisionId: item?.revisionId ?? seed?.draft.material?.revisionId,
      },
    }),
    [flow.model, kind, instruction, item, overrides, slots, sources, seed],
  )
  const slot = slots[index] ?? 1
  const enabled = !!instruction.trim() || !!item || !!sources.length || !!seed?.draft.material?.materialId
  const preview = usePreview(enabled ? draft : empty, task?.taskId)
  const frame = preview.frames[index]
  const rows = task?.shots.filter((f) => f.selected?.assetId) ?? []
  const results = rows.flatMap((f) =>
    f.selected?.assetId
      ? [
          {
            id: f.selected.assetId,
            label: `${two(f.slot ?? 1)} ${definitions.data?.find((d) => d.slot === f.slot)?.label ?? name}`,
            frame: f,
          },
        ]
      : [],
  )
  const adoptable = results.filter(
    (x) => x.frame.selected?.origin !== 'mock' && x.frame.selected?.id === x.frame.target?.id,
  )
  const error = flow.error || preview.error
  const running = !!task?.activeRunId
  const changed = preview.frames.some((f) => f.changed)
  const failed = task?.shots.some((x) => x.target?.state === 'failed')
  const prompt = overrides[String(slot)] ?? frame?.autoPrompt ?? ''
  const blocked =
    !flow.model || !name.trim() || !prompt.trim() || !!error || !enabled || preview.pending || flow.busy
  function use() {
    onApply(
      adoptable.map(({ id, frame: f }) => ({
        slot: f.slot ?? 1,
        assetId: id,
        prompt: f.finalPrompt,
        label: definitions.data?.find((d) => d.slot === f.slot)?.label,
        channel: kind === 'pose' ? 'mannequin' : 'photo',
      })),
      name.trim(),
    )
  }
  return (
    <>
      <Dialog
        className="wide"
        title={`${kind === 'person' ? '角色设定' : `生成${symbol[kind]}`} · ${slots.length} 张`}
        busy={flow.busy}
        onClose={onClose}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={flow.busy}>
              {running ? '后台运行' : '关闭'}
            </button>
            {running ? (
              <button type="button" className="btn btn-secondary" disabled={flow.busy} onClick={flow.stop}>
                停止
              </button>
            ) : (
              <button
                type="button"
                className={`btn ${adoptable.length ? 'btn-secondary' : 'btn-primary'}`}
                disabled={blocked}
                onClick={() =>
                  flow.submit(
                    name,
                    draft,
                    !task?.shots.length ? 'generate' : failed ? 'retry' : changed ? 'update' : 'reroll',
                  )
                }
              >
                <Sparkles size={14} />
                {flow.model?.id === 'harness'
                  ? '交给 AI'
                  : failed
                    ? '重试'
                    : task?.shots.length
                      ? '再生成'
                      : '生成'}
              </button>
            )}
            {!running && adoptable.length > 0 && (
              <button type="button" className="btn btn-primary" onClick={use}>
                采纳 {adoptable.length} 张
              </button>
            )}
          </>
        }
      >
        <div className="material-run">
          <div className="stack">
            <div className="line spread">
              <b>出图方式</b>
              <OutputModel flow={flow} />
            </div>
            <label className="field">
              名称
              <input className="input" value={name} maxLength={96} onChange={(e) => rename(e.target.value)} />
            </label>
            <label className="field">
              制作要求
              <textarea
                className="textarea"
                rows={3}
                maxLength={6000}
                value={instruction}
                onChange={(e) => {
                  write(e.target.value)
                  flow.clear()
                }}
                placeholder={
                  kind === 'wear'
                    ? '款式、面料、配色和配饰'
                    : kind === 'pose'
                      ? '姿势、机位和道具'
                      : '人物特征、发型和穿着'
                }
              />
            </label>
            <div className="line spread wrap">
              <strong>本格提示词</strong>
              <select
                className="select"
                aria-label="提示词位置"
                value={index}
                onChange={(e) => focus(Number(e.target.value))}
              >
                {slots.map((n, i) => (
                  <option key={n} value={i}>
                    {two(n)} {definitions.data?.find((d) => d.slot === n)?.label}
                  </option>
                ))}
              </select>
              <button type="button" aria-label="复制提示词" className="icon-btn" onClick={() => copy(prompt)}>
                <Copy size={16} />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={!Object.hasOwn(overrides, String(slot))}
                onClick={() =>
                  replace((old) => {
                    const c = { ...old }
                    delete c[String(slot)]
                    return c
                  })
                }
              >
                重置
              </button>
            </div>
            <textarea
              className="textarea"
              rows={10}
              aria-label="本格提示词文本"
              value={prompt}
              disabled={!enabled}
              maxLength={12000}
              onChange={(e) => replace({ ...overrides, [slot]: e.target.value })}
            />
            {error && (
              <span className="error" role="alert">
                {error} {!flow.model && <Link to="/settings/models">模型设置</Link>}
              </span>
            )}
          </div>
          <div className="stack">
            <div className="line spread">
              <b>生成结果</b>
              <span className="muted">
                {task?.state === 'failed'
                  ? '生成失败'
                  : running
                    ? flow.run?.status === 'awaiting_upload'
                      ? '等待回传'
                      : '生成中'
                    : flow.model?.title}{' '}
                · {results.length}/{slots.length}
              </span>
            </div>
            <div className="material-outputs" data-one={slots.length === 1}>
              {slots.map((n) => {
                const r = results.findIndex((x) => x.frame.slot === n)
                const output = results[r]
                return (
                  <button
                    className="result-cell"
                    key={n}
                    type="button"
                    disabled={!output}
                    onClick={() => zoom(r)}
                  >
                    {output ? (
                      <img src={src(output.id, slots.length === 1 ? 1280 : 256)} alt={output.label} />
                    ) : (
                      <span>
                        {two(n)} {definitions.data?.find((x) => x.slot === n)?.label}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </Dialog>
      <ConfirmRun flow={flow} />
      {large !== undefined && (
        <Viewer items={results} index={large} set={zoom} close={() => zoom(undefined)} />
      )}
    </>
  )
}
const empty = {}
