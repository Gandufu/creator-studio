import { type Camera, mix, type Pass, toPoint, type Vector } from './geometry'

interface Limb {
  from: Vector
  to: Vector
  start: number
  end: number
  stroke: string
}
const background = -1000
const tone = (key: string) => getComputedStyle(document.documentElement).getPropertyValue(`--${key}`).trim()

// Each limb is swept as a tapered volume. All three passes share the camera and occlusion geometry.
function geometry({ points: p, yaw, pitch }: Camera) {
  const volumes: Limb[] = []
  const project = (v: Vector) => toPoint(v, yaw, pitch)
  const spine = tone('skeleton-spine')
  const limb = (a: Vector, b: Vector, r: number, s: number, stroke = spine) =>
    volumes.push({ from: project(a), to: project(b), start: r, end: s, stroke })
  const hip = mix(p.lh, p.rh, 0.5)
  const chest = mix(p.neck, hip, 0.3)
  const waist = mix(p.neck, hip, 0.73)
  limb(p.head, p.neck, 7, 6)
  limb(p.neck, chest, 12, 18)
  limb(chest, waist, 18, 13)
  limb(waist, hip, 13, 16)
  for (const k of ['l', 'r'] as const) {
    const s = p[`${k}s`],
      e = p[`${k}e`],
      w = p[`${k}w`],
      h = p[`${k}h`],
      knee = p[`${k}k`],
      a = p[`${k}a`]
    const color = tone(k === 'l' ? 'skeleton-right' : 'skeleton-left')
    limb(p.neck, s, 8, 8, color)
    limb(s, e, 8, 5, color)
    limb(e, w, 6, 3.6, color)
    limb(w, mix(e, w, 1.32), 4, 3.1, color)
    limb(hip, h, 11, 10, color)
    limb(h, knee, 11, 6.6, color)
    limb(knee, a, 7.7, 4.1, color)
    limb(a, [a[0], a[1] + 4, a[2] + 14], 5, 3.9, color)
  }
  return { volumes, project }
}

export function drawPose(canvas: HTMLCanvasElement, camera: Camera, pass: Pass, size = 640) {
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')
  if (!g) throw new Error('无法绘制白模')
  const { volumes, project } = geometry(camera)
  const unit = size / 219
  const screen = (coord: number) => size / 2 + unit * coord
  if (pass === 'skeleton') {
    g.fillStyle = tone('skeleton-stage')
    g.fillRect(0, 0, size, size)
    g.lineCap = 'round'
    for (const { from, to, stroke } of volumes) {
      g.strokeStyle = stroke
      g.lineWidth = 2.3 * unit
      g.beginPath()
      g.moveTo(screen(from[0]), screen(from[1]))
      g.lineTo(screen(to[0]), screen(to[1]))
      g.stroke()
      g.fillStyle = tone('white')
      for (const [x, y] of [from, to]) {
        g.beginPath()
        g.arc(screen(x), screen(y), 2.5 * unit, 0, 2 * Math.PI)
        g.fill()
      }
    }
    return
  }
  const buffer = new Float32Array(size * size).fill(background)
  function ball([cx, cy, cz]: Vector, radius: number) {
    const u = screen(cx),
      v = screen(cy),
      r = radius * unit
    const top = Math.max(0, Math.ceil(v - r)),
      bottom = Math.min(size - 1, Math.floor(v + r))
    for (let y = top; y <= bottom; y++) {
      const w2 = r * r - (y - v) ** 2
      const w = Math.sqrt(w2)
      const right = Math.min(size - 1, Math.floor(u + w))
      for (let x = Math.max(0, Math.ceil(u - w)); x <= right; x++) {
        const j = y * size + x
        const z = cz + Math.sqrt(Math.max(0, w2 - (x - u) ** 2)) / unit
        if (z > (buffer[j] ?? background)) buffer[j] = z
      }
    }
  }
  const [x, y, z] = camera.points.head
  ball(project([x, y, z]), 12)
  ball(project([x, y + 4, z + 2]), 10)
  ball(project([x, y + 3, z + 11]), 2.7)
  for (const { from, to, start, end } of volumes) {
    const steps = Math.max(12, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) * 1.1))
    for (let k = 0; k <= steps; k++) ball(mix(from, to, k / steps), start + ((end - start) * k) / steps)
  }
  const frame = g.createImageData(size, size)
  for (let i = 0; i < buffer.length; i++) {
    const h = buffer[i] ?? background
    let value = 0
    if (pass === 'depth') value = h === background ? 0 : 134 + h * 1.7
    else if (h === background) value = 239 - (13 * i) / buffer.length
    else {
      const dx = (((buffer[i + 1] ?? h) - (buffer[i - 1] ?? h)) * unit) / 2
      const dy = (((buffer[i + size] ?? h) - (buffer[i - size] ?? h)) * unit) / 2
      value = 140 + (98 * (0.47 * dx + 0.67 * dy + 0.55)) / Math.hypot(dx, dy, 1)
    }
    frame.data.fill(value, i * 4, i * 4 + 3)
    frame.data[4 * i + 3] = 255
  }
  g.putImageData(frame, 0, 0)
}
