import { LoaderCircle } from 'lucide-react'
import { type CSSProperties, useState } from 'react'
import { Viewer } from '../../components/Viewer'
import { src } from '../../lib/assets'
import { selectNode } from '../../lib/selection-bridge'
import { Review } from '../records/Review'
import { type Frame, type Position, position, same, two } from './types'
import type { Task } from './useExecution'

const states: Record<string, string> = {
  unknown: '待核对',
  planned: '等待基准',
  queued: '排队中',
  running: '生成中',
  cancelled: '已停止',
  failed: '失败',
  succeeded: '已完成',
}
export function Results({
  task,
  frames,
  move,
  works,
}: {
  task: Task
  frames: Frame[]
  move: (p: Position) => void
  works: () => void
}) {
  const [index, set] = useState<number>()
  const [review, check] = useState<{ id: string; shot?: string; version?: string }>()
  function audit(group: number) {
    const item = task.shots.find((x) => x.group === group && x.groupId)
    if (!item?.groupId) return null
    const ident = item.groupId
    return (
      <button type="button" className="btn btn-secondary btn-xs" onClick={() => check({ id: ident })}>
        {item.reviewState === 'approved' ? '查看成品' : '组图审片'}
      </button>
    )
  }
  const items = task.shots.flatMap((f) =>
    f.selected?.assetId ? [{ id: f.selected.assetId, label: position(f), frame: f }] : [],
  )
  const each = task.draft.plan?.groups[0]?.shots.length ?? 1
  const all = task.draft.plan?.groups.length ?? 1
  const columns = Math.min(6, each)
  function pick(i: number) {
    const fr = items[i]?.frame
    if (!fr) return
    move({ group: fr.group, shot: fr.shot })
    set(i)
    if (fr.selected) selectNode(`image:${fr.selected.id}:output-main`, task.taskId)
  }
  return (
    <div className="ph-body">
      <header className="ph-line">
        <h2>
          {task.title}{' '}
          <small>
            {items.length} / {each * all}
          </small>
        </h2>
        <div className="ph-line">
          {all === 1 && audit(1)}
          <button type="button" className="btn btn-ghost" onClick={works}>
            我的作品
          </button>
        </div>
      </header>
      <div className="ph-results">
        {Array.from({ length: all }, (_, n) => n + 1).map((g) => (
          <section key={g}>
            {all > 1 && (
              <div className="ph-line">
                <b>第 {g} 组</b>
                {audit(g)}
                <small>
                  {items.filter((i) => i.frame.group === g).length} / {each}
                </small>
              </div>
            )}
            <div
              className="ph-prints"
              data-single={each === 1}
              data-pair={task.draft.plan?.people === 2}
              style={{ '--ph-columns': columns } as CSSProperties}
            >
              {Array.from({ length: each }, (_, i) => i + 1).map((i) => {
                const pos = { group: g, shot: i }
                const f = task.shots.find((x) => same(x, pos))
                const version = f?.selected
                const state = f?.target?.state ?? ''
                const changed = !!version && frames.find((x) => same(x, pos))?.changed
                const status =
                  task.draft.model === 'harness' && state === 'queued'
                    ? '等待回传'
                    : (states[state] ?? '待拍')
                return (
                  <button
                    key={i}
                    type="button"
                    aria-label={`${position(pos)} ${status}`}
                    data-print={i}
                    className={changed ? 'ph-changed' : ''}
                    data-studio-node-id={version ? `image:${version.id}:output-main` : undefined}
                    onClick={() =>
                      version?.assetId ? pick(items.findIndex((z) => same(z.frame, pos))) : move(pos)
                    }
                  >
                    {version?.assetId ? (
                      <img alt={position(pos)} src={src(version.assetId, each > 1 ? 640 : 1280)} />
                    ) : (
                      <span className="shot-state">
                        {task.draft.model !== 'harness' && ['queued', 'running'].includes(state) && (
                          <LoaderCircle className="spin" size={16} />
                        )}
                        {two(i)} · {status}
                      </span>
                    )}
                    {version && state !== 'succeeded' && (
                      <small className="shot-marker">{status} · 旧版</small>
                    )}
                  </button>
                )
              })}
            </div>
          </section>
        ))}
      </div>
      {review && (
        <Review
          editHere={(group, shot) => {
            check(undefined)
            move({ group, shot })
          }}
          {...review}
          close={() => check(undefined)}
          move={(shot, version) => check({ ...review, shot, version })}
        />
      )}
      {index !== undefined && <Viewer items={items} index={index} set={pick} close={() => set(undefined)} />}
    </div>
  )
}
