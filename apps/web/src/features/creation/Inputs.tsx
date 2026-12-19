import { Images, PersonStanding, Plus, Shirt, Upload, UserRound } from 'lucide-react'
import { Fragment, useRef } from 'react'
import { imageTypes, src } from '../../lib/assets'
import { selectNode } from '../../lib/selection-bridge'
import { cropStyle } from '../materials/data'
import {
  type Active,
  applyChoice,
  type Change,
  type Draft,
  type Frame,
  getChoice,
  type Kind,
  keyOf,
  kinds,
  labels,
  nodeFor,
  num,
  type Position,
  people,
  resize,
  type Side,
  same,
  two,
} from './types'

type Props = {
  id?: string
  draft: Draft
  edit: Change
  frames: Frame[]
  active?: Active
  open: (p?: Active) => void
  current: Position
  move: (p: Position) => void
  multi: boolean
  toggle: (mode: boolean) => void
  add: (files: File[]) => void
  disabled: boolean
}
function Switch({
  items,
  value,
  pick,
}: {
  items: [string, string]
  value: boolean
  pick: (pair: boolean) => void
}) {
  return (
    <div className="ph-switch">
      {items.map((name, i) => (
        <button key={name} type="button" aria-pressed={value === (i === 1)} onClick={() => pick(i === 1)}>
          {name}
        </button>
      ))}
    </div>
  )
}
function Count({
  title,
  value,
  max,
  change,
}: {
  title: string
  value: number
  max: number
  change: (n: number) => void
}) {
  return (
    <div className="ph-amount">
      {title}
      <span>
        <button
          type="button"
          aria-label={`减少${title}`}
          disabled={value === 1}
          onClick={() => change(value - 1)}
        >
          −
        </button>
        <b>{value}</b>
        <button
          type="button"
          aria-label={`增加${title}`}
          disabled={value === max}
          onClick={() => change(value + 1)}
        >
          ＋
        </button>
      </span>
    </div>
  )
}
const icons = { person: UserRound, wear: Shirt, pose: PersonStanding }
const sideName = (side: Side) => (side === 'A' ? '左侧' : '右侧')
function find(props: Props, p: Active) {
  const selected = getChoice(props.draft, p)
  if (!selected || selected.mode === 'random') return
  const b = props.frames
    .find((f) => same(f, p))
    ?.bindings.find((x) => x.kind === p.kind && x.actorSlot === (p.side === 'A' ? 1 : 2))
  if (selected.mode === 'temporary') return { name: '临时人像', id: selected.assetId, number: '' }
  return {
    name: b?.name || `${labels[p.kind]} ${num(selected.number)}`,
    id: b?.assetId,
    crop: b?.crop,
    number: num(selected.number),
  }
}
function Slot({ props, at }: { props: Props; at: Active & { kind: Kind } }) {
  const { multi, current, open, draft, active, edit, id } = props
  const { side, kind } = at
  const selected = find(
    props,
    kind === 'wear' && current.group === at.group ? { ...at, shot: current.shot } : at,
  )
  const pair = draft.plan.people === 2
  const prefix = pair ? sideName(side) : ''
  const label = labels[kind]
  const caption =
    kind === 'person'
      ? `${prefix}人像`
      : `第 ${at.group} 组 ${prefix}${kind === 'wear' ? '穿搭' : `第 ${two(at.shot)} 张动作`}`
  const found = props.frames.find((f) => same(f, at))
  const node =
    kind === 'wear' && found?.groupId
      ? `image:${found.groupId}:wear-${side}`
      : kind === 'pose' && found?.shotId
        ? `image:${found.shotId}:pose-${side}`
        : id
          ? `${nodeFor(id, at, side)}-${kind}`
          : undefined
  const attrs = {
    'data-ph-slot': keyOf(at),
    'aria-pressed': active ? keyOf(active) === keyOf(at) : false,
    'aria-label': multi ? caption : `${side} 选择${label}`,
    title: `${multi ? caption : label} · ${selected ? `${selected.number} ${selected.name}` : '随机生成'}`,
    'data-studio-node-id': node,
    onClick: () => {
      selectNode(node, id)
      open(at)
    },
  }
  const clear = selected && (
    <button
      type="button"
      className="ph-x"
      title="恢复随机"
      aria-label={multi ? `清除${caption}` : `移除${prefix}${label}`}
      onClick={() => {
        edit((d) => applyChoice(d, at))
        open()
      }}
    >
      ×
    </button>
  )
  const image = selected?.id && (
    <img
      alt={selected.name}
      style={cropStyle(selected.crop)}
      loading="lazy"
      draggable={false}
      src={src(selected.id, selected.crop ? 1280 : 256, id)}
    />
  )
  const Icon = icons[kind]
  if (!multi)
    return (
      <div className="ph-slot">
        <button type="button" {...attrs}>
          {selected ? (
            <span className="ph-photo">
              {image}
              <small>
                {label} {selected.number}
              </small>
            </span>
          ) : (
            <span className="ph-placeholder">
              <Icon size={26} />
            </span>
          )}
          <span>{selected?.name ?? `${label} · 随机`}</span>
        </button>
        {clear}
      </div>
    )
  if (kind === 'person')
    return (
      <div className="ph-cast">
        <button type="button" {...attrs}>
          <span>{image || <Plus size={16} />}</span>
          <b>
            {selected?.name ?? '随机人像'}
            <small>{prefix || '人像'} · 全部组</small>
          </b>
        </button>
        {clear}
      </div>
    )
  return (
    <div className="ph-cell" data-cell={kind}>
      <button type="button" {...attrs} aria-current={kind === 'pose' && same(current, at)}>
        {image || <span>{kind === 'wear' ? '穿搭' : '随机'}</span>}
        {kind === 'pose' ? <small>{two(at.shot)}</small> : image ? null : <small>＋</small>}
      </button>
      {clear}
    </div>
  )
}

export function Inputs(props: Props) {
  const { draft, edit, open, current, move, multi, toggle, add, disabled } = props
  const plan = draft.plan
  const sides: Side[] = plan.people === 2 ? ['A', 'B'] : ['A']
  const groups = plan.groups.length
  const each = plan.groups[0]?.shots.length ?? 1
  const file = useRef<HTMLInputElement>(null)
  const size = (count: number, shots: number) => {
    open()
    move({ group: Math.min(count, current.group), shot: Math.min(shots, current.shot) })
    edit((d) => resize(d, count, shots))
  }
  return (
    <div className="ph-scroll">
      <div className="ph-line ph-output">
        {!multi && <h2>出图</h2>}
        <Switch items={['单张', '组图']} value={multi} pick={toggle} />
        {multi && (
          <div className="ph-count">
            <Count title="组数" value={groups} max={6} change={(n) => size(n, each)} />
            <span>×</span>
            <Count title="每组张数" value={each} max={12} change={(n) => size(groups, n)} />
          </div>
        )}
      </div>
      <div className="ph-line ph-people">
        {multi ? (
          <div className="ph-cast-list">
            {sides.map((side) => (
              <Slot key={side} props={props} at={{ side, kind: 'person', ...current }} />
            ))}
          </div>
        ) : (
          <h2>
            人物 <small>留空随机生成</small>
          </h2>
        )}
        <Switch
          items={['单人', '双人']}
          value={plan.people === 2}
          pick={(pair) => {
            if ((plan.people === 2) !== pair) {
              open()
              edit((d) => people(d, pair))
            }
          }}
        />
      </div>
      {multi ? (
        <section className="ph-sheet">
          {plan.groups.map((row, n) => {
            const group = n + 1
            const filled = sides.reduce(
              (sum, s) => sum + row.shots.filter((x) => x.poses?.[s]?.mode === 'library').length,
              0,
            )
            const wear = sides
              .map((side) =>
                row.shots.some((x) => x.outfitOverrides?.[side])
                  ? '多套穿搭'
                  : (find(props, { group, shot: 1, side, kind: 'wear' })?.name ?? '随机穿搭'),
              )
              .join(' / ')
            return (
              <div key={group} className="ph-group" data-row-group={n}>
                <div className="ph-line">
                  <b>第 {group} 组</b>
                  <small title={wear}>{wear}</small>
                  <small>
                    动作 {filled}/{row.shots.length * sides.length}
                  </small>
                </div>
                {sides.map((side) => (
                  <div key={side} className="ph-sequence" data-dual={sides.length === 2}>
                    {sides.length === 2 && <small>{side === 'A' ? '左' : '右'}</small>}
                    <Slot props={props} at={{ side, kind: 'wear', group, shot: 1 }} />
                    <div className="ph-motions">
                      {Array.from({ length: row.shots.length }, (_, idx) => idx + 1).map((number) => (
                        <Slot key={number} props={props} at={{ group, side, kind: 'pose', shot: number }} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )
          })}
        </section>
      ) : (
        sides.map((side) => (
          <Fragment key={side}>
            {plan.people === 2 && <small className="ph-who">{sideName(side)}人物</small>}
            <div className="ph-slots">
              {kinds.map((kind) => (
                <Slot key={kind} props={props} at={{ side, kind, group: 1, shot: 1 }} />
              ))}
            </div>
          </Fragment>
        ))
      )}
      <section className="ph-extra">
        <div className="ph-line">
          <h2>
            参考图 <small>选填</small>
          </h2>
        </div>
        {plan.template && (
          <div className="line">
            <small>
              模板 {num(plan.template.number)} ·{' '}
              {props.frames[0]?.bindings.find((b) => b.kind === 'template')?.name}
            </small>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() =>
                edit((d) => {
                  delete d.plan.template
                })
              }
            >
              移除模板
            </button>
          </div>
        )}
        <div className="ph-add">
          {plan.references?.map((x, i) => (
            <div key={`${x.assetId}-${x.purpose}`}>
              <img alt="参考图" src={src(x.assetId, 256)} />
              <button
                type="button"
                className="ph-x"
                aria-label="移除参考图"
                onClick={() =>
                  edit((d) => {
                    d.plan.references?.splice(i, 1)
                  })
                }
              >
                ×
              </button>
            </div>
          ))}
          <input
            type="file"
            hidden
            multiple
            ref={file}
            accept={imageTypes}
            aria-label="上传参考图"
            onChange={(e) => {
              add(Array.from(e.target.files ?? []))
              e.target.value = ''
            }}
          />
          <button
            type="button"
            data-ph-slot="upload"
            disabled={disabled}
            onClick={() => file.current?.click()}
          >
            <Upload size={14} />
            上传图片
          </button>
          <button
            type="button"
            data-ph-slot="ref"
            aria-pressed={props.active?.kind === 'reference'}
            onClick={() => open({ ...current, side: 'A', kind: 'reference' })}
          >
            <Images size={14} />
            成品组图库
          </button>
        </div>
        {plan.references?.map((x, i) => (
          <label className="line" key={`${x.assetId}-${x.purpose}`}>
            <small>参考 {i + 1}</small>
            <select
              className="select"
              value={x.purpose}
              onChange={(e) => {
                const choice = e.target.value
                edit((d) => {
                  const item = d.plan.references?.[i]
                  if (item) item.purpose = choice === 'style' || choice === 'light' ? choice : 'composition'
                })
              }}
            >
              <option value="composition">只取构图</option>
              <option value="light">只取光线</option>
              <option value="style">只取风格</option>
            </select>
          </label>
        ))}
      </section>
      {multi && (
        <label className="ph-shared">
          共用要求
          <textarea
            className="textarea"
            aria-label="共用要求"
            rows={1}
            value={plan.instruction}
            placeholder="应用到所有照片（选填）"
            maxLength={6000}
            onChange={(e) => {
              const value = e.target.value
              edit((d) => {
                d.plan.instruction = value
              })
            }}
          />
        </label>
      )}
    </div>
  )
}
