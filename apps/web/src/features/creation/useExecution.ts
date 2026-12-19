import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { ApiError, api, type Model, message, request } from '../../lib/api-client'
import { useModels } from '../../lib/queries'
import type { Position } from './types'

export type Task = Model['TaskDetail']
type Operation = Model['RunRequest']['operation']
type Quote = {
  key: string
  title: string
  task: string
  count: number
  cost: number
  currency: string
  model: string
  request: Model['RunRequest']
}
const keyOf = (task: string) => ['task', task]
export function useTask(task?: string) {
  return useQuery({
    queryKey: keyOf(task ?? ''),
    enabled: !!task,
    queryFn: async () =>
      (await request(api.GET('/api/v1/image/tasks/{task_id}', { params: { path: { task_id: task ?? '' } } })))
        .data,
    refetchInterval: (q) => (q.state.data?.activeRunId ? 3500 : false),
  })
}

export function usePreview(draft: Model['Draft'], taskId?: string) {
  const [value, setValue] = useState(draft)
  useEffect(() => {
    const timer = setTimeout(() => setValue(draft), 140)
    return () => clearTimeout(timer)
  }, [draft])
  const result = useQuery({
    queryKey: ['recipe', taskId, value],
    enabled: !!value.plan || !!value.material,
    queryFn: async ({ signal }) =>
      (await request(api.POST('/api/v1/image/preview', { body: { draft: value, taskId }, signal }))).data,
    placeholderData: (old) => old,
    gcTime: 30000,
    staleTime: 0,
  })
  return {
    frames: result.data ?? [],
    error: result.error ? message(result.error) : '',
    pending: result.isFetching || value !== draft,
  }
}

export function useExecution(seed: Task | undefined, onSave?: (task: Task) => void) {
  const client = useQueryClient()
  const [saved, setSaved] = useState(seed)
  const current = useTask(saved?.taskId)
  const detail = current.data ?? saved
  const options = useModels()
  const models = options.data?.filter((m) => m.ready) ?? []
  const [chosen, selectModel] = useState(seed?.draft.model ?? '')
  const model = chosen ? models.find((m) => m.id === chosen) : models[0]
  const [conflict, setConflict] = useState(false)
  const [confirmation, ask] = useState<Quote>()
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const active = useRef(false)
  const last = useRef<Quote | null>(null)
  const runId = detail?.activeRunId
  const run = useQuery({
    queryKey: ['run', runId],
    enabled: !!runId,
    queryFn: async () =>
      (await request(api.GET('/api/v1/image/runs/{run_id}', { params: { path: { run_id: runId ?? '' } } })))
        .data,
    refetchInterval: runId ? 3500 : false,
  })

  function update(t: Task) {
    client.setQueryData(keyOf(t.taskId), t)
    setSaved(t)
    setConflict(false)
    onSave?.(t)
    void client.invalidateQueries({ queryKey: ['tasks'] })
  }
  async function save(
    title: string,
    draft: Model['Draft'],
    purpose: Model['TaskCreate']['purpose'] = 'photo',
  ) {
    const body = {
      title: title.trim() || '未命名照片',
      draft: { ...draft, model: draft.model || model?.id || '' },
    }
    const savedTask = saved
      ? await request(
          api.PATCH('/api/v1/image/tasks/{task_id}', {
            params: { path: { task_id: saved.taskId }, header: { 'If-Match': saved.revision } },
            body,
          }),
        )
      : await request(api.POST('/api/v1/image/tasks', { body: { ...body, purpose } }))
    update(savedTask.data)
    return savedTask.data
  }
  async function execute(q: Quote) {
    const body = { ...q.request, confirmedMinor: q.cost, currency: q.currency }
    const { data } = await request(
      api.POST('/api/v1/image/tasks/{task_id}/runs', {
        params: { path: { task_id: q.task }, header: { 'Idempotency-Key': q.key } },
        body,
      }),
    )
    ask(undefined)
    last.current = null
    client.setQueryData(['run', data.runId], data)
    const savedTask = (
      await request(api.GET('/api/v1/image/tasks/{task_id}', { params: { path: { task_id: q.task } } }))
    ).data
    update(savedTask)
    await client.invalidateQueries({ queryKey: ['groups'] })
  }
  async function guard(job: () => Promise<void>) {
    if (active.current) return
    active.current = true
    fail('')
    wait(true)
    try {
      await job()
    } catch (e) {
      if (e instanceof ApiError && e.info.code === 'REVISION_CONFLICT') setConflict(true)
      fail(message(e))
    } finally {
      wait(false)
      active.current = false
    }
  }
  function submit(title: string, draft: Model['Draft'], operation: Operation, targets?: Position[]) {
    return guard(async () => {
      if (!model) {
        fail('请选择出图方式')
        return
      }
      const t = await save(title, draft, draft.material?.kind ?? 'photo')
      const { data: plan } = await request(
        api.POST('/api/v1/image/tasks/{task_id}/resolve', {
          params: { path: { task_id: t.taskId } },
          body: { revision: t.revision, operation, targets },
        }),
      )
      const req = { operation, planHash: plan.planHash, revision: plan.revision, targets }
      const key =
        last.current && JSON.stringify(last.current.request) === JSON.stringify(req)
          ? last.current.key
          : crypto.randomUUID()
      const count = plan.generate
      const quote = {
        title,
        model: plan.model,
        task: t.taskId,
        request: req,
        key,
        count,
        cost: plan.ceilingMinor,
        currency: plan.currency,
      }
      last.current = quote
      if (quote.cost) ask(quote)
      else await execute(quote)
    })
  }
  function stop() {
    return guard(async () => {
      if (!runId) return
      const { data } = await request(
        api.POST('/api/v1/image/runs/{run_id}/stop', { params: { path: { run_id: runId } } }),
      )
      client.setQueryData(['run', runId], data)
      await current.refetch()
    })
  }
  return {
    detail,
    run: run.data,
    model,
    models,
    selectModel: (id: string) => {
      selectModel(id)
      fail('')
    },
    conflict,
    busy,
    error,
    stop,
    submit,
    guard,
    save,
    confirmation,
    confirm: () => confirmation && guard(() => execute(confirmation)),
    cancel: () => ask(undefined),
    clear: () => {
      fail('')
      setConflict(false)
    },
  }
}
