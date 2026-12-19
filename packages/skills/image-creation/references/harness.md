# 客户端出图

1. 确认当前客户端有生图能力。令牌需要 read、local_exec 和 ingest，HTTP 服务地址由 `CREATOR_STUDIO_URL` 提供，令牌从 `CREATOR_STUDIO_TOKEN` 读取。令牌、回执和临时地址保留在进程内。
2. `image_plan` 指定 `model="harness"`，`image_generate` 明确指定 `mode="harness"`。网页已交接任务时，读取同一成员提供的 runId。断线按原 runId 恢复。只处理状态为 queued 的目标。planned 要等基准图。
3. 在已授权的工作目录运行 `uv run <技能目录>/scripts/harness.py pull --run <runId> --group 1 --shot 1 --folder .`。按返回的 position 检查各图和画幅。脚本将冻结正文按 UTF-8 写到 `promptPath`。再次领取会校验已有文件，手改过的同名文件不会被覆盖。
4. 调用宿主的生图能力，使用该提示词与按序输入的图片，输出一张独立照片。宿主出现能力、配额或费用限制时停止，报告待处理的照片。禁止把参考拼图或占位图当作成品回传。
5. 运行 `uv run <技能目录>/scripts/harness.py deliver --version <versionId> --prompt <promptPath> --engine <实际引擎> <结果文件>`。服务端核对提示词及目标，原版本完成后进入审核。网络不确定时先查询执行。若已上传但尚未完成，用返回的 assetId 重放原 deliver，避免重传。未获确认勿续拍或入库。
