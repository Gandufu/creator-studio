import { api, type Model, request } from './api-client'

let timer: ReturnType<typeof setTimeout> | undefined
let queue = Promise.resolve()
export function selectNode(nodeId?: string, taskId?: string) {
  clearTimeout(timer)
  timer = setTimeout(() => {
    const node: Model['Selection'] | undefined = nodeId ? { nodeId, taskId } : undefined
    queue = queue
      .then(async () => {
        if (node) await request(api.PUT('/api/v1/mcp/selection', { body: node }))
        else await request(api.DELETE('/api/v1/mcp/selection'))
      })
      .catch(() => {
        window.dispatchEvent(new Event('studio:selection-error'))
      })
  }, 200)
}
