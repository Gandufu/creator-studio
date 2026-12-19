import { useQuery, useQueryClient } from '@tanstack/react-query'
import { notify } from '../../app/ui'
import { api, type Model, request } from '../../lib/api-client'
import { useAction } from '../../lib/queries'
export type Row = Model['GroupSummary']
export type Group = Model['GroupDetail']
export type Version = Model['VersionRecord']
export type State = Model['ReviewState']
export type Photo = Model['ShotRef']
export const names: Record<State, string> = { pending: '待审核', approved: '已入库', cancelled: '已取消' }
export const labels: Record<string, string> = {
  person: '人像',
  wear: '衣服',
  pose: '动作',
  template: '模板',
  baseline: '基准',
  style: '风格',
  light: '光线',
  composition: '构图',
  source: '原图',
}
export const phases: Record<string, string> = {
  queued: '排队中',
  planned: '等待基准',
  awaiting_upload: '等待回传',
  running: '生成中',
  unknown: '待核对',
  succeeded: '已完成',
  failed: '生成失败',
  cancelled: '已停止',
  partial: '部分完成',
  draft: '待拍',
}
const reasons: Record<string, string> = {
  MODEL_CAPABILITY: '模型不支持当前画幅或参考图数量',
  MODEL_AUTH: '模型授权失效',
  MODEL_THROTTLED: '模型请求过于频繁',
  MODEL_REJECTED: '模型未受理本次请求',
  MODEL_UNCERTAIN: '模型是否受理还需核对，请先查看调用详情',
  MODEL_INVALID: '模型返回的内容无法解析',
  MODEL_SIZE: '模型返回的图片过大',
  MODEL_UNREACHABLE: '模型服务暂时无法连接',
  PROVIDER_NO_IMAGE: '模型未返回有效照片',
  TOKEN_INACTIVE: '调用授权已失效',
  LIMIT_EXCEEDED: '额度或次数已用完',
  BASELINE_FAILED: '基准图未完成',
  STOPPED: '已停止',
}
export const failureReason = (code: string) => reasons[code] ?? '本张未完成，请查看调用详情'

export const cloud: Record<string, string> = {
  queued: '待同步',
  retrying: '重试中',
  uploading: '上传中',
  verified: '已同步',
  blocked: '待处理',
  cancelled: '已暂停',
}
const fmt = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})
export const when = (time: string) => fmt.format(new Date(time))
export const proof = (row: Row) => row.shots.some((s) => s.target?.origin === 'mock')
export function useGroup(id: string) {
  return useQuery({
    queryKey: ['group', id],
    queryFn: async () =>
      (await request(api.GET('/api/v1/image/groups/{group_id}', { params: { path: { group_id: id } } })))
        .data,
    refetchInterval: (q) => (q.state.data?.state === 'awaiting_upload' ? 6000 : false),
    staleTime: 0,
  })
}

export function useReview(onDone?: (album?: string) => void) {
  const client = useQueryClient()
  const action = useAction()
  async function refresh() {
    await Promise.all(
      ['groups', 'group', 'task', 'tasks', 'albums', 'album', 'facets', 'metrics', 'versions', 'recipe'].map(
        (name) => client.invalidateQueries({ queryKey: [name] }),
      ),
    )
  }
  function decide(row: Row, op: 'approve' | 'restore' | 'cancel', style?: string) {
    return action.run(async () => {
      const { data } = await request(
        api.POST('/api/v1/image/groups/{group_id}/review', {
          params: { path: { group_id: row.groupId }, header: { 'If-Match': row.revision } },
          body: { action: op, style },
        }),
      )
      await refresh()
      notify(op === 'approve' ? '已加入成品组图库' : op === 'cancel' ? '已取消审核' : '已恢复审核')
      onDone?.(data.albumId ?? undefined)
    })
  }
  return { ...action, decide, refresh }
}
