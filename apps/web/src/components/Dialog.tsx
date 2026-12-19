import { X } from 'lucide-react'
import { type ReactNode, useId, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

type Props = {
  title: string
  children: ReactNode
  onClose: () => void
  footer?: ReactNode
  className?: string
  busy?: boolean
}
export function Dialog({ title, children, footer, onClose, busy, className = '' }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const label = useId()
  useLayoutEffect(() => {
    const box = dialog.current
    if (!box) return
    const previous = document.activeElement
    box.showModal()
    return () => {
      box.close()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true })
    }
  }, [])
  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby={label}
      className={`dialog ${className}`}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
      onPointerDown={(event) => {
        if (busy || event.target !== event.currentTarget) return
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
        const { clientX: x, clientY: y } = event
        if (x < left || x > right || y < top || y > bottom) onClose()
      }}
    >
      <div className="dialog-head">
        <h3 id={label}>{title}</h3>
        <button type="button" aria-label="关闭" className="icon-btn" onClick={onClose} disabled={busy}>
          <X size={17} />
        </button>
      </div>
      <div className="dialog-body">{children}</div>
      {footer && <div className="dialog-foot">{footer}</div>}
    </dialog>,
    document.body,
  )
}

export function Confirm({
  title,
  description,
  confirm,
  busy,
  onClose,
  onConfirm,
  danger = false,
}: {
  title: string
  description: string
  confirm: string
  busy?: boolean
  onClose: () => void
  onConfirm: () => void
  danger?: boolean
}) {
  return (
    <Dialog
      title={title}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
            取消
          </button>
          <button
            type="button"
            className={danger ? 'btn btn-danger' : 'btn btn-primary'}
            onClick={onConfirm}
            disabled={busy}
          >
            {confirm}
          </button>
        </>
      }
    >
      {description}
    </Dialog>
  )
}
