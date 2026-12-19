import { Copy } from 'lucide-react'
import { copy } from '../../app/ui'
import type { useExecution } from './useExecution'

export function OutputModel({ flow }: { flow: ReturnType<typeof useExecution> }) {
  const run = flow.detail?.activeRunId
  if (run && flow.run?.model === 'harness') {
    return (
      <button
        type="button"
        className="btn btn-secondary btn-xs"
        onClick={() =>
          copy(
            `请通过 Creator Studio MCP 接手运行 ${run}，用当前客户端生图并回传已排定的照片，保留待审核状态。`,
          )
        }
      >
        <Copy size={13} />
        复制指令
      </button>
    )
  }
  return (
    <select
      aria-label="出图方式"
      className="select output-model"
      value={flow.model?.id ?? ''}
      disabled={flow.busy || !!run}
      onChange={(e) => flow.selectModel(e.target.value)}
    >
      {!flow.model && <option value="">选择出图方式</option>}
      {flow.models.map((row) => (
        <option key={row.id} value={row.id}>
          {row.title}
        </option>
      ))}
    </select>
  )
}
