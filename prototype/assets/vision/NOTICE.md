# MediaPipe Tasks Vision

Google MediaPipe, Apache License 2.0. See LICENSE.

- [JavaScript and WebAssembly runtime, 0.10.22-rc.20250304](https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-0.10.22-rc.20250304.tgz)
- [Pose Landmarker Lite](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task)
- [Selfie Multiclass](https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite)

The prototype uses the browser CPU backend with SIMD, loaded on demand.

Local change to vision_wasm_internal.js: route native INFO messages to console.info while preserving error output for all other messages.
