import type { ImageSegmenter, PoseLandmarker } from '@mediapipe/tasks-vision'
import { type Joint, mix, type Pose, pose } from './geometry'

let detector: Promise<PoseLandmarker> | undefined
let segmenter: Promise<ImageSegmenter> | undefined
const runtime = {
  wasmLoaderPath: '/vision/vision_wasm_internal.js',
  wasmBinaryPath: '/vision/vision_wasm_internal.wasm',
}
const targets = {
  head: 0,
  ls: 12,
  le: 14,
  lw: 16,
  lh: 24,
  lk: 26,
  la: 28,
  rs: 11,
  re: 13,
  rw: 15,
  rh: 23,
  rk: 25,
  ra: 27,
} as const
async function poseModel() {
  const { PoseLandmarker } = await import('@mediapipe/tasks-vision')
  return PoseLandmarker.createFromOptions(runtime, {
    baseOptions: { modelAssetPath: '/vision/pose_landmarker_lite.task', delegate: 'CPU' },
    runningMode: 'IMAGE',
    minPoseDetectionConfidence: 0.32,
    minPosePresenceConfidence: 0.32,
  })
}
async function maskModel() {
  const { ImageSegmenter } = await import('@mediapipe/tasks-vision')
  return ImageSegmenter.createFromOptions(runtime, {
    baseOptions: { modelAssetPath: '/vision/selfie_multiclass_256x256.tflite', delegate: 'CPU' },
    runningMode: 'IMAGE',
    outputCategoryMask: true,
    outputConfidenceMasks: false,
  })
}
export async function detect(picture: ImageBitmap) {
  detector ??= poseModel().catch((e) => {
    detector = undefined
    throw e
  })
  const model = await detector
  const found = model.detect(picture)
  let local = found.landmarks[0]
  let world = found.worldLandmarks[0]
  if (!local || !world) return null
  const width = picture.width,
    height = picture.height
  const visible = local.filter((x) => x.visibility > 0.44)
  const x = visible.map((p) => p.x * width),
    y = visible.map((p) => p.y * height)
  const margin = 0.23 * Math.max(Math.max(...y) - Math.min(...y), Math.max(...x) - Math.min(...x))
  // A head-to-toe subject may occupy only a small part of a landscape image.
  // Redetect at the native source resolution; keep the more confident landmark set.
  const left = Math.floor(Math.max(0, Math.min(...x) - margin)),
    top = Math.floor(Math.max(0, Math.min(...y) - margin))
  const w = Math.ceil(Math.min(width, Math.max(...x) + margin) - left),
    h = Math.ceil(Math.min(height, Math.max(...y) + margin) - top)
  const confidence = (landmarks: { visibility: number }[]) => landmarks.reduce((n, v) => n + v.visibility, 0)
  if (visible.length > 5 && w > 60 && h > 60 && w * h < width * height * 0.8) {
    const crop = await createImageBitmap(picture, left, top, w, h)
    try {
      const result = model.detect(crop)
      const refined = result.landmarks[0]
      if (refined && result.worldLandmarks[0] && confidence(refined) > confidence(local)) {
        local = refined.map((v) => ({ ...v, x: (v.x * w + left) / width, y: (v.y * h + top) / height }))
        world = result.worldLandmarks[0]
      }
    } finally {
      crop.close()
    }
  }
  const leftHip = local[23],
    rightHip = local[24],
    leftShoulder = local[11],
    rightShoulder = local[12]
  if (!leftHip || !rightHip || !leftShoulder || !rightShoulder) return null
  const cx = (leftHip.x + rightHip.x) * 0.5 * width,
    cy = (leftHip.y + rightHip.y) * 0.5 * height
  const torso = Math.hypot(
    (leftShoulder.x + rightShoulder.x) * 0.5 * width - cx,
    (leftShoulder.y + rightShoulder.y) * 0.5 * height - cy,
  )
  if (torso < 8) return null
  const reach = Math.max(
    ...local
      .filter((p) => p.visibility > 0.4)
      .map((p) => Math.max(Math.abs(p.x * width - cx), Math.abs(p.y * height - cy))),
  )
  const scale = Math.min(48 / torso, 94 / Math.max(1, reach))
  const frame = {
    width: width * scale,
    height: height * scale,
    left: 109.5 - cx * scale,
    top: 106.5 - cy * scale,
  }
  const points: Pose = pose('站立')
  const uncertain: Joint[] = []
  for (const joint of Object.keys(targets) as (keyof typeof targets)[]) {
    const idx = targets[joint]
    const w = world[idx],
      v = local[idx]
    if (!w || !v) return null
    // Pose is orthographically registered to the original photograph. Only depth
    // (and completely hidden joints) use the world-coordinate estimate.
    const screenX = (v.x * width - cx) * scale,
      screenY = (v.y * height - cy) * scale + 94
    const valid = v.visibility > 0.36 && Math.abs(screenX) < 102 && screenY > -6 && screenY < 201
    points[joint] = valid ? [screenX, screenY, -w.z * 112] : [w.x * 112, 94 + w.y * 112, -w.z * 112]
    if (v.visibility < 0.56 || v.x < 0 || v.x > 1 || v.y < 0 || v.y > 1) uncertain.push(joint)
  }
  points.neck = mix(points.ls, points.rs, 0.5)
  points.neck[1] -= 4
  points.head[1] -= 6
  return { points, uncertain, frame }
}

export async function clothes(picture: ImageBitmap) {
  segmenter ??= maskModel().catch((e) => {
    segmenter = undefined
    throw e
  })
  const result = (await segmenter).segment(picture)
  try {
    const mask = result.categoryMask
    if (!mask) return null
    const categories = mask.getAsUint8Array()
    const alpha = new ImageData(mask.width, mask.height)
    let count = 0
    for (let i = 0; i < categories.length; i++) {
      if (categories[i] !== 4) continue
      alpha.data.fill(255, i * 4, i * 4 + 4)
      count++
    }
    if (!count) return null
    return await createImageBitmap(alpha)
  } finally {
    result.close()
  }
}
