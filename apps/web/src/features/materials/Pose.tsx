import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { notify } from '../../app/ui'
import { src, upload } from '../../lib/assets'
import { useAction } from '../../lib/queries'
import { asBlob, download, picture } from './card-io'
import { channels, chooseView, createFrom, home, type Item, type Slot, saveMaterial } from './data'
import {
  angleOf,
  type Camera,
  directions,
  type Joint,
  joints,
  keys,
  type Pass,
  type Pose,
  type Preset,
  passes,
  pose,
  presets,
  toPoint,
  unproject,
  type Vector,
} from './geometry'
import { drawPose } from './render'
import { Source } from './Source'
import { detect } from './vision'
import './pose.css'

function Slider({
  label,
  value,
  min,
  max,
  change,
  unit = '',
}: {
  label: string
  value: number
  min: number
  max: number
  change: (v: number) => void
  unit?: string
}) {
  return (
    <label className="dt-range">
      <span>
        {label}
        <output>
          {Math.round(value)}
          {unit}
        </output>
      </span>
      <input
        type="range"
        aria-label={label}
        value={value}
        min={min}
        max={max}
        onChange={(e) => change(Number(e.target.value))}
      />
    </label>
  )
}
function poseImage(camera: Camera, channel: Pass) {
  const canvas = document.createElement('canvas')
  drawPose(canvas, camera, channel, 960)
  return asBlob(canvas)
}

function restore(item?: Item): Camera[] {
  return item?.profile.cameras?.map((c) => ({ ...c, points: c.points as Pose })) ?? []
}
type Props = { extract?: boolean; item?: Item; slot?: number }
export function PoseEditor({ extract, item, slot }: Props) {
  const [cameras, set] = useState<Camera[]>(() => restore(item))
  const start = cameras.find((c) => c.angle === item?.views.find((v) => v.slot === slot)?.angle) ?? cameras[0]
  const [points, apply] = useState<Pose>(() => start?.points ?? pose('站立'))
  const [title, rename] = useState(item?.name ?? '')
  const [yaw, rotate] = useState(start?.yaw ?? 0)
  const [pitch, tilt] = useState(start?.pitch ?? 0)
  const [selected, choose] = useState<Joint>('lw')
  const [current, focus] = useState<Preset | undefined>(start ? undefined : '站立')
  const [channel, pass] = useState<Pass>('mannequin')
  const [frame, align] = useState<{ left: number; top: number; width: number; height: number }>()
  const [compare, contrast] = useState(false)
  const [source, image] = useState<string>()
  const [picker, show] = useState(!!extract)
  const [uncertain, flag] = useState<Joint[]>([])
  const [problem, warn] = useState('')
  const [updated, change] = useState(false)
  const original = useRef(points)
  const canvas = useRef<HTMLCanvasElement>(null)
  const cache = useQueryClient()
  const go = useNavigate()
  const a = useAction()
  const angle = angleOf(yaw, pitch)
  function currentCamera() {
    return { points, yaw, pitch, angle }
  }
  function snapshot() {
    const snap = currentCamera()
    const key = `${yaw}/${pitch}`
    return [...cameras.filter((c) => `${c.yaw}/${c.pitch}` !== key), snap]
  }
  function reset(preset: Preset) {
    const p = pose(preset)
    focus(preset)
    apply(p)
    original.current = p
    image(undefined)
    align(undefined)
    contrast(false)
    flag([])
    warn('')
    change(true)
  }
  function choosePhoto(id: string, name: string) {
    show(false)
    image(id)
    align(undefined)
    contrast(false)
    if (!title) rename(name.replace(/\.[a-z]+$/i, '').slice(0, 96))
    void a.run(async () => {
      warn('')
      const bitmap = await createImageBitmap(await picture(id))
      try {
        const detection = await detect(bitmap)
        if (!detection) {
          warn('未识别到完整动作，请更换照片或手动校正')
          return
        }
        apply(detection.points)
        align(detection.frame)
        original.current = detection.points
        flag(detection.uncertain)
        rotate(0)
        tilt(0)
        focus(undefined)
        change(true)
      } finally {
        bitmap.close()
      }
    })
  }
  function update(key: Joint, vector: Vector) {
    const safe: Vector = [
      Math.max(-135, Math.min(135, vector[0])),
      Math.max(-50, Math.min(245, vector[1])),
      Math.max(-145, Math.min(145, vector[2])),
    ]
    apply((prev) => ({ ...prev, [key]: safe }))
    flag((prev) => prev.filter((v) => v !== key))
    change(true)
  }
  function record() {
    if (snapshot().length > 32) {
      notify('最多记录 32 个机位')
      return
    }
    set(snapshot())
    change(false)
    notify('已记录当前机位')
  }
  function save(use: boolean) {
    void a.run(async () => {
      const shots = updated || !cameras.length ? snapshot() : cameras
      if (shots.length > 32) {
        warn('最多记录 32 个机位')
        return
      }
      const entries: Slot[] = []
      const preferred = shots.some((v) => v.angle === angle) ? angle : shots[0]?.angle
      for (const c of shots) {
        for (const role of passes) {
          const blob = await poseImage(c, role)
          const photo = await upload(
            new File([blob], `${title}-${c.angle}-${channels[role]}.png`, { type: 'image/png' }),
            { purpose: 'material', kind: 'pose', parentId: source },
          )
          const primary = preferred === c.angle && channel === role
          entries.push({
            slot: entries.length + 1,
            assetId: photo.id,
            channel: role,
            angle: c.angle,
            label: `${c.angle} · ${channels[role]}`,
            primary,
            cover: primary,
          })
        }
      }
      const profile = {
        ...item?.profile,
        cameras: shots,
        features: {
          ...item?.profile.features,
          motion: current ? [current] : (item?.profile.features?.motion ?? []),
          framing: ['全身'],
        },
      }
      const saved = await saveMaterial(
        cache,
        'pose',
        { name: title, views: entries, profile, tags: item?.tags ?? [] },
        item,
      )
      const main = chooseView(saved)
      notify('白模已保存')
      go(use && main ? await createFrom(saved, main) : home.pose, { replace: true })
    })
  }
  useEffect(() => {
    const handle = requestAnimationFrame(() => {
      if (canvas.current) drawPose(canvas.current, { yaw, pitch, points, angle }, channel)
    })
    return () => cancelAnimationFrame(handle)
  }, [points, angle, channel, yaw, pitch])
  const allow = title.trim() && !a.busy
  return (
    <div className="dt-work page-canvas" data-view="pose">
      <header className="dt-head">
        <input
          id="poseName"
          aria-label="白模名称"
          className="input"
          value={title}
          placeholder="白模名称"
          maxLength={96}
          onChange={(e) => rename(e.target.value)}
        />
        <span className="is-space" />
        <button type="button" className="btn btn-secondary" onClick={record} disabled={a.busy}>
          记录机位
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => save(true)} disabled={!allow}>
          存入并用
        </button>
        <button type="button" className="btn btn-primary" onClick={() => save(false)} disabled={!allow}>
          保存白模
        </button>
      </header>
      <div className="dt-body dt-posed">
        <aside>
          <section className="dt-block">
            <h4>基础动作</h4>
            <div className="dt-row">
              {presets.map((p) => (
                <button
                  type="button"
                  key={p}
                  aria-pressed={current === p}
                  className={`btn ${p === current ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => reset(p)}
                >
                  {p}
                </button>
              ))}
            </div>
          </section>
          <section className="dt-block">
            <h4>照片提取</h4>
            {source && <img className="dt-src" src={src(source, 640)} alt="原始动作" />}
            <div className="dt-row">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => show(true)}
                disabled={a.busy}
              >
                {source ? '更换照片' : '选择照片'}
              </button>
              {source && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={a.busy}
                  onClick={() => choosePhoto(source, title)}
                >
                  重新提取
                </button>
              )}
            </div>
            {a.busy && <small>处理中</small>}
            {!!uncertain.length && <p>待校正 · {uncertain.map((key) => joints[key]).join('、')}</p>}
            {(problem || a.error) && (
              <span role="alert" className="error">
                {problem || a.error}
              </span>
            )}
          </section>
        </aside>
        <section>
          <div className="dt-stagebar">
            <div className="at-seg">
              {passes.map((key) => (
                <button key={key} type="button" aria-pressed={channel === key} onClick={() => pass(key)}>
                  {channels[key]}
                </button>
              ))}
            </div>
            {frame && (
              <button
                type="button"
                className="btn btn-secondary"
                aria-pressed={compare}
                onClick={() => {
                  rotate(0)
                  tilt(0)
                  contrast(!compare)
                }}
              >
                {compare ? '查看白模' : '原图校正'}
              </button>
            )}
            <span className="is-space" />
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() =>
                a.run(async () =>
                  download(
                    await poseImage(currentCamera(), channel),
                    `${title || '动作'}-${channels[channel]}.png`,
                  ),
                )
              }
            >
              下载通道
            </button>
          </div>
          <div className="dt-rig">
            <div>
              <canvas ref={canvas} aria-label="三维人台" />
              {source && compare && frame && yaw === 0 && pitch === 0 && (
                <img
                  className="pose-overlay"
                  alt="原图校正"
                  draggable={false}
                  src={src(source, 1280)}
                  style={{
                    left: `${(100 * frame.left) / 219}%`,
                    top: `${(100 * frame.top) / 219}%`,
                    width: `${(100 * frame.width) / 219}%`,
                    height: `${(100 * frame.height) / 219}%`,
                  }}
                />
              )}
              <div id="dsPins">
                {keys.map((k) => {
                  const [u, v, depth] = toPoint(points[k], yaw, pitch)
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={k === selected}
                      className={uncertain.includes(k) ? 'uncertain' : ''}
                      title={joints[k]}
                      aria-label={`调整${joints[k]}`}
                      style={{ left: `${50 + (100 * u) / 219}%`, top: `${50 + (100 * v) / 219}%` }}
                      onClick={() => choose(k)}
                      onPointerDown={(e) => {
                        choose(k)
                        e.currentTarget.setPointerCapture(e.pointerId)
                      }}
                      onPointerMove={(e) => {
                        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
                        const rect = e.currentTarget.parentElement?.getBoundingClientRect()
                        if (rect)
                          update(
                            k,
                            unproject(
                              ((e.clientX - rect.left) / rect.width - 0.5) * 219,
                              ((e.clientY - rect.top) / rect.height - 0.5) * 219,
                              depth,
                              yaw,
                              pitch,
                            ),
                          )
                      }}
                    />
                  )
                })}
              </div>
            </div>
          </div>
          <div className="dt-row dt-cameras">
            {Object.entries(directions).map(([key, n]) => (
              <button
                key={key}
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  rotate(n)
                  tilt(0)
                  change(true)
                }}
              >
                {key}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                rotate(0)
                tilt(0)
                change(true)
              }}
            >
              复位
            </button>
          </div>
        </section>
        <aside>
          <section className="dt-block">
            <h4>相机</h4>
            <Slider
              label="水平机位"
              value={yaw}
              min={-180}
              max={180}
              unit="°"
              change={(v) => {
                rotate(v)
                change(true)
              }}
            />
            <Slider
              label="俯仰角"
              value={pitch}
              min={-60}
              max={60}
              unit="°"
              change={(v) => {
                tilt(v)
                change(true)
              }}
            />
          </section>
          <section className="dt-block">
            <h4>骨骼校正</h4>
            <div className="pm-chips" id="dsJoint">
              {keys.map((k) => (
                <button type="button" key={k} aria-pressed={k === selected} onClick={() => choose(k)}>
                  {joints[k]}
                </button>
              ))}
            </div>
            <div>
              {['水平 X', '垂直 Y', '纵深 Z'].map((label, i) => (
                <Slider
                  key={label}
                  label={label}
                  min={i === 1 ? -50 : -145}
                  max={i === 1 ? 245 : 145}
                  value={points[selected][i] ?? 0}
                  change={(v) => {
                    const copy: Vector = [...points[selected]]
                    copy[i] = v
                    update(selected, copy)
                  }}
                />
              ))}
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                apply(original.current)
                change(true)
              }}
            >
              恢复动作
            </button>
          </section>
          <section className="dt-block">
            <h4>机位记录</h4>
            <div className="dt-row">
              {!cameras.length && '尚未记录'}
              {cameras.map((c) => (
                <span className="line" key={c.angle}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      rotate(c.yaw)
                      tilt(c.pitch)
                      apply(c.points)
                      change(false)
                    }}
                  >
                    {c.angle}
                  </button>
                  <button
                    aria-label={`移除${c.angle}机位`}
                    type="button"
                    className="cast-link"
                    onClick={() => set(cameras.filter((x) => x.angle !== c.angle))}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <p>每个机位含白模、骨架和深度图。</p>
          </section>
        </aside>
      </div>
      {picker && <Source kind="pose" close={() => show(false)} select={choosePhoto} />}
    </div>
  )
}
