import type { Model } from '../../lib/api-client'
export type Side = 'A' | 'B'
export type Kind = 'person' | 'pose' | 'wear'
export type Position = Model['Coordinate']
export type Frame = Model['Preview']
export type Plan = Model['PhotoPlan']
export type Draft = Model['Draft'] & { plan: Plan }
export type Active = Position & { side: Side; kind: Kind | 'reference' }
export type Change = (apply: (draft: Draft) => void) => void
export const kinds: Kind[] = ['person', 'wear', 'pose']
export const labels = { person: '人像', wear: '服装穿搭', pose: '动作姿势', reference: '参考图' }
export const two = (n: number) => String(n).padStart(2, '0')
export const num = (n: number) => String(n).padStart(3, '0')
export const position = (x: Position) => `第 ${x.group} 组 · 第 ${two(x.shot)} 张`
export function initial(d?: Model['Draft']): Draft {
  return { ...d, plan: d?.plan ?? { version: 1, people: 1, instruction: '', groups: [{ shots: [{}] }] } }
}

export function target(d: Draft, pos: Position) {
  const group = d.plan.groups[pos.group - 1]
  const frame = group?.shots[pos.shot - 1]
  if (!group || !frame) throw new Error('Invalid photo position')
  return { group, frame }
}
export const same = (a: Position, b: Position) => a.group === b.group && a.shot === b.shot
export const keyOf = (x: Active) => `${x.side}-${x.kind}-${x.group}-${x.kind === 'pose' ? x.shot : 1}`
export const nextAt = (index: number, each: number): Position => ({
  group: Math.floor(index / each) + 1,
  shot: (index % each) + 1,
})
export function getChoice(d: Draft, sel: Active) {
  const { group, frame } = target(d, sel)
  if (sel.kind === 'person') return d.plan.portraits?.[sel.side]
  if (sel.kind === 'wear') return frame.outfitOverrides?.[sel.side] ?? group.outfits?.[sel.side]
  return frame.poses?.[sel.side]
}
export function applyChoice(d: Draft, sel: Active, value?: Model['Portrait']) {
  const { group, frame } = target(d, sel)
  const { side, kind } = sel
  if (kind === 'person') {
    if (value) d.plan.portraits = { ...d.plan.portraits, [side]: value }
    else delete d.plan.portraits?.[side]
  } else if (value?.mode !== 'temporary') {
    if (kind === 'wear') {
      if (value) group.outfits = { ...group.outfits, [side]: value }
      else delete group.outfits?.[side]
      for (const shot of group.shots) delete shot.outfitOverrides?.[side]
    } else if (kind === 'pose') {
      if (value) frame.poses = { ...frame.poses, [side]: value }
      else delete frame.poses?.[side]
    }
  }
}
export function resize(d: Draft, groups: number, each: number) {
  const old = d.plan.groups
  d.plan.groups = Array.from({ length: groups }, (_, g) => ({
    ...old[g],
    shots: Array.from({ length: each }, (_, i) => old[g]?.shots[i] ?? {}),
  }))
}
export function people(d: Draft, pair: boolean) {
  d.plan.people = pair ? 2 : 1
  if (pair) return
  delete d.plan.portraits?.B
  for (const group of d.plan.groups) {
    delete group.outfits?.B
    for (const shot of group.shots) {
      delete shot.poses?.B
      delete shot.outfitOverrides?.B
    }
  }
}
export function nodeFor(task: string | undefined, coord: Position, side: Side = 'A') {
  return task ? `image:${task}:draft-${coord.group}-${coord.shot}-${side}` : undefined
}
export function nextMotion(draft: Draft, active: Active): Active | undefined {
  if (active.kind !== 'pose' || getChoice(draft, active)?.mode === 'library') return
  const shots = draft.plan.groups[active.group - 1]?.shots
  if (!shots) return
  const next = shots.findIndex(
    (frame, i) => i >= active.shot && frame.poses?.[active.side]?.mode !== 'library',
  )
  return next < 0 ? undefined : { ...active, shot: next + 1 }
}
