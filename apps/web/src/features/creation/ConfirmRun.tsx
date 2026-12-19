import { Dialog } from '../../components/Dialog'
import { money } from '../../lib/queries'
import type { useExecution } from './useExecution'
export function ConfirmRun({ flow }: { flow: ReturnType<typeof useExecution> }) {
  const q = flow.confirmation
  if (!q) return null
  return (
    <Dialog
      title="确认生成"
      busy={flow.busy}
      onClose={flow.cancel}
      footer={
        <>
          <button type="button" className="btn btn-secondary" disabled={flow.busy} onClick={flow.cancel}>
            取消
          </button>
          <button type="button" className="btn btn-primary" disabled={flow.busy} onClick={flow.confirm}>
            确认生成
          </button>
        </>
      }
    >
      <div className="stack">
        <strong>
          {q.title} · {q.count} 张
        </strong>
        <div>
          {q.model} · 本次上限 {money(q.cost, q.currency)}
        </div>
        {flow.error && (
          <span className="error" role="alert">
            {flow.error}
          </span>
        )}
      </div>
    </Dialog>
  )
}
