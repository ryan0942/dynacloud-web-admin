import { type SortDescriptor } from '@heroui/react'
import { useMemo, useState } from 'react'
import { type SortParams } from '../model/types'

/** 跟 API 沒帶排序參數時的預設順序一樣：建立時間新到舊 */
const DEFAULT_SORT: SortDescriptor = {
  column: 'createdAt',
  direction: 'descending'
}

/**
 * 列表欄位排序（後端分頁，排序交給 API）
 * - sortDescriptor / setSortDescriptor 給 HeroUI Table 的 sortDescriptor / onSortChange
 * - sortParams 帶進列表 API 的參數
 * column 用 TableColumn 的 key（欄位 uid），API 端要有同名的可排序欄位
 */
export const useTableSort = (initial: SortDescriptor = DEFAULT_SORT) => {
  const [sortDescriptor, setSortDescriptor] = useState(initial)

  const sortParams = useMemo<SortParams>(
    () => ({
      sortBy: String(sortDescriptor.column),
      sortOrder: sortDescriptor.direction === 'ascending' ? 'asc' : 'desc'
    }),
    [sortDescriptor]
  )

  return { sortDescriptor, setSortDescriptor, sortParams }
}
