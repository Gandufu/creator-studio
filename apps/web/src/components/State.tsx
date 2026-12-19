import { LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { message } from '../lib/api-client'

export function Empty({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="empty-box">
      <span>{text}</span>
      {children}
    </div>
  )
}
export function Failure({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <div className="empty-box" role="alert">
      {message(error)}
      {retry && (
        <button type="button" className="btn btn-secondary" onClick={retry}>
          重试
        </button>
      )}
    </div>
  )
}
export function Busy() {
  return (
    <div className="empty-box">
      <LoaderCircle className="spin" size={20} aria-label="载入中" />
    </div>
  )
}
