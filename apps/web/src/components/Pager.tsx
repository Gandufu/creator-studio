import { ChevronLeft, ChevronRight } from 'lucide-react'

interface Props {
  page: number
  size: number
  total: number
  onChange: (page: number, size: number) => void
  sizes?: number[]
}
export const pagesFor = (total: number, size: number) => Math.max(1, Math.ceil(total / size))
export function Pager({ page, size, total, onChange, sizes = [12, 24, 48] }: Props) {
  const pages = pagesFor(total, size)
  const first = Math.max(1, Math.min(page - 2, pages - 4))
  const numbers = Array.from({ length: Math.min(5, pages) }, (_, index) => first + index)
  if (!total) return null
  return (
    <nav className="pager-bar" aria-label="分页">
      <span className="pager-range">
        {(page - 1) * size + 1}–{Math.min(page * size, total)} / {total}
      </span>
      <select
        className="select"
        value={size}
        aria-label="每页数量"
        onChange={(e) => onChange(1, Number(e.target.value))}
      >
        {sizes.map((n) => (
          <option key={n} value={n}>
            {n} 项 / 页
          </option>
        ))}
      </select>
      <div className="pager-right">
        <button
          type="button"
          className="pg-btn"
          aria-label="上一页"
          disabled={page <= 1}
          onClick={() => onChange(page - 1, size)}
        >
          <ChevronLeft size={14} />
        </button>
        {numbers.map((n) => (
          <button
            type="button"
            key={n}
            className={n === page ? 'pg-btn active' : 'pg-btn'}
            aria-current={page === n ? 'page' : undefined}
            onClick={() => onChange(n, size)}
          >
            {n}
          </button>
        ))}
        <button
          type="button"
          className="pg-btn"
          aria-label="下一页"
          disabled={page >= pages}
          onClick={() => onChange(page + 1, size)}
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </nav>
  )
}
