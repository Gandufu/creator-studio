export const joints = {
  head: '头部',
  neck: '颈部',
  ls: '右肩',
  le: '右肘',
  lw: '右腕',
  lh: '右髋',
  lk: '右膝',
  la: '右踝',
  rs: '左肩',
  re: '左肘',
  rw: '左腕',
  rh: '左髋',
  rk: '左膝',
  ra: '左踝',
} as const
export type Joint = keyof typeof joints
export type Vector = [number, number, number]
export type Pose = Record<Joint, Vector>
export const keys = Object.keys(joints) as Joint[]
export const presets = ['站立', '平举', '疾跑', '攀登'] as const
export type Preset = (typeof presets)[number]
export type Pass = 'mannequin' | 'skeleton' | 'depth'
export const passes: Pass[] = ['mannequin', 'skeleton', 'depth']
export type Camera = { yaw: number; pitch: number; points: Pose; angle: string }
export const directions: Record<string, number> = { 正面: 0, 斜侧: -45, 侧面: 90, 背面: 180 }
export const rad = Math.PI / 180

export function toPoint([x, y, z]: Vector, yaw: number, pitch: number): Vector {
  const a = yaw * rad,
    b = pitch * rad
  const u = x * Math.cos(a) + z * Math.sin(a),
    d = z * Math.cos(a) - x * Math.sin(a),
    v = y - 97
  return [u, v * Math.cos(b) + d * Math.sin(b), d * Math.cos(b) - v * Math.sin(b)]
}
export function unproject(u: number, v: number, d: number, yaw: number, pitch: number): Vector {
  const a = yaw * rad,
    b = pitch * rad
  const z = d * Math.cos(b) + v * Math.sin(b)
  return [
    u * Math.cos(a) - z * Math.sin(a),
    v * Math.cos(b) - d * Math.sin(b) + 97,
    u * Math.sin(a) + z * Math.cos(a),
  ]
}
export function angleOf(yaw: number, pitch: number) {
  const alias = Object.entries(directions).find(([, n]) => n === yaw)?.[0]
  return pitch === 0 && alias ? alias : `${yaw}° / ${pitch}°`
}
export function mix(a: Vector, b: Vector, t: number): Vector {
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])]
}
export function pose(type: Preset): Pose {
  const run = type === '疾跑',
    climb = type === '攀登',
    lift = type === '平举'
  const lean = run ? 22 : climb ? 15 : 0
  const data: Pose = {
    head: [0, 20, lean + 2],
    neck: [0, 42, lean],
    ls: [-20, 46, lean],
    le: [-27, 77, lean - 4],
    lw: [-32, 104, lean + 4],
    lh: [-10, 94, 0],
    lk: [-12, 139, 4],
    la: [-14, 183, -3],
    rs: [20, 46, lean],
    re: [27, 77, lean - 4],
    rw: [32, 104, lean + 4],
    rh: [10, 94, 0],
    rk: [12, 139, 4],
    ra: [14, 183, -3],
  }
  if (lift) {
    data.le = [-52, 46, -4]
    data.re = [52, 46, -4]
    data.lw = [-79, 46, 4]
    data.rw = [79, 46, 4]
  } else if (run) {
    data.le = [-22, 68, 44]
    data.re = [22, 68, 0]
    data.lw = [-21, 48, 40]
    data.rw = [21, 91, 18]
    data.lk = [-11, 137, -15]
    data.rk = [11, 122, 31]
    data.la = [-12, 150, -54]
    data.ra = [12, 165, 31]
  } else if (climb) {
    data.le = [-22, 68, 39]
    data.re = [22, 28, 39]
    data.lw = [-20, 86, 53]
    data.rw = [20, 3, 53]
    data.lk = [-13, 99, 41]
    data.la = [-12, 142, 33]
  }
  return data
}
