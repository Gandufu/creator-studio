# 回归样本

先验证编号。用 `python3 scripts/compose.py --person 001 --outfit 002 --pose 004 --groups 3 --shots 6 --instruction '雪后窗前，发丝透出冷光'` 得到一份计划。明确指定的穿搭适用于全部三组，动作只指定第 1 组第 1 张。每组换装时传 `--outfit 001 002 003`。无编号的人像可用 `--asset` 指定本任务的临时肖像，不传穿搭则逐组搭配。

`image_plan` 依次用 `action=draft` 和 `action=resolve`。后者传入前者的 taskId、revision、可用的 model 和脚本输出的 plan。每次写入指定独立幂等键。以下请求值为说明，实际调用替换为解析回执。

```json
{
  "operation": "trial",
  "targets": [{"group": 1, "shot": 1}],
  "taskId": "<taskId>",
  "revision": 1,
  "planHash": "<planHash>",
  "mode": "propose",
  "idempotencyRef": "<unique-key>"
}
```

核对图 1 人像、图 2 穿搭、图 3 动作。确认后再次解析，续拍使用 `operation=continue`，省略 targets，预计 17 张。每次拿最新摘要。没有授权就停在提案，不触发调用。

再分别从原始完整计划验证以下情况。改第 2 组第 4 张动作只新增 1 张，换第 2 组穿搭新增 6 张，换全套人像新增 18 张。原编号不存在时停止并标出该位置。只选动作时动作应为图 1。只批第二组的操作由人执行，随后检索成品确认恰有 6 张，读取其中一个版本的评论，提出只改该张的方案。
