import { ChevronLeft, ChevronRight, Copy, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { copy } from '../../app/ui'
import { Dialog } from '../../components/Dialog'
import { src } from '../../lib/assets'
import { selectNode } from '../../lib/selection-bridge'
import { cropStyle } from '../materials/data'
import { type Change, type Draft, type Frame, nextAt, nodeFor, type Position, target, two } from './types'

const roles = {
  person: '人像',
  wear: '穿搭',
  pose: '动作',
  composition: '构图',
  style: '风格',
  light: '光线',
  baseline: '基准',
  source: '原图',
}
type Props = {
  frame?: Frame
  current: Position
  draft: Draft
  edit: Change
  move: (p: Position) => void
  id?: string
  history?: Frame
}
export function Prompt({ frame, current, draft, edit, move, id, history }: Props) {
  const { frame: shot } = target(draft, current)
  const each = draft.plan.groups[0]?.shots.length ?? 1
  const total = each * draft.plan.groups.length
  const n = (current.group - 1) * each + current.shot
  const [compare, show] = useState(false)
  const auto = frame?.autoPrompt ?? ''
  const value = shot.promptOverride ?? auto + (shot.promptAppend ?? '')
  function restore() {
    edit((d) => {
      const x = target(d, current).frame
      delete x.promptOverride
      delete x.promptAppend
      delete x.promptBasis
    })
    show(false)
  }
  const node = history?.target ? `image:${history.target.id}:prompt-final` : nodeFor(id, current)
  return (
    <section className="ph-prompt" data-index={n - 1}>
      <div className="ph-line">
        <h2>提示词</h2>
        {total > 1 && (
          <div className="ph-pager">
            <button
              type="button"
              disabled={n === 1}
              aria-label="上一张提示词"
              onClick={() => move(nextAt(n - 2, each))}
            >
              <ChevronLeft size={14} />
            </button>
            <b>
              第 {current.group} 组 · {two(current.shot)} / {two(each)}
            </b>
            <button
              type="button"
              disabled={n === total}
              aria-label="下一张提示词"
              onClick={() => move(nextAt(n, each))}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        )}
        <button
          type="button"
          data-ph="reset"
          disabled={shot.promptOverride == null && !shot.promptAppend}
          onClick={restore}
        >
          <RotateCcw size={11} /> 重置
        </button>
        <button type="button" data-ph="copy" disabled={!value} onClick={() => copy(value)}>
          <Copy size={12} /> 复制
        </button>
      </div>
      {frame?.checkEdits && (
        <div className="ph-prompt-check">
          图片或要求已变
          <button type="button" className="btn btn-xs btn-secondary" onClick={() => show(true)}>
            核对改写
          </button>
        </div>
      )}
      {compare && frame && (
        <Dialog
          title="核对本张提示词"
          className="wide"
          onClose={() => show(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={restore}>
                用新版
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  edit((d) => {
                    target(d, current).frame.promptBasis = frame.promptBasis
                  })
                  show(false)
                }}
              >
                保留手改
              </button>
            </>
          }
        >
          <div className="stack">
            <b>手改正文</b>
            <div className="ph-compare">{value}</div>
            <b>根据当前选图</b>
            <div className="ph-compare">{auto}</div>
          </div>
        </Dialog>
      )}
      {!!frame?.inputs.length && (
        <div className="ph-figures">
          {frame.inputs.map((item) => (
            <span key={item.position} title={item.label}>
              <img alt="" style={cropStyle(item.crop)} src={src(item.assetId, 256, id)} />图 {item.position} ·{' '}
              {draft.plan.people === 2 && item.actorSlot ? (item.actorSlot === 1 ? '左' : '右') : ''}
              {roles[item.purpose]}
            </span>
          ))}
        </div>
      )}
      <textarea
        className="textarea ph-prompt-text"
        value={value}
        aria-label="完整提示词"
        spellCheck={false}
        data-studio-node-id={node}
        onFocus={() => selectNode(node, id)}
        maxLength={12000}
        onChange={(e) => {
          const text = e.target.value
          edit((d) => {
            const x = target(d, current).frame
            if (auto && text.startsWith(auto) && text.length - auto.length <= 6000) {
              const tail = text.slice(auto.length)
              delete x.promptOverride
              delete x.promptBasis
              if (tail) x.promptAppend = tail
              else delete x.promptAppend
            } else {
              delete x.promptAppend
              x.promptOverride = text
              x.promptBasis = frame?.promptBasis
            }
          })
        }}
      />
    </section>
  )
}
