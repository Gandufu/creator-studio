import { expect, test } from 'vitest'
import { pagesFor } from '../src/components/Pager'

test('分页区间按实际条数计算', () => {
  expect(pagesFor(0, 12)).toBe(1)
  expect(pagesFor(12, 12)).toBe(1)
  expect(pagesFor(13, 12)).toBe(2)
})
