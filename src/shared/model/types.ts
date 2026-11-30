export interface ApiResponse<T> {
  code: number
  success: boolean
  result: T
  message: string
}

/** 列表排序參數，對應 API 的 ?sortBy=&sortOrder= */
export interface SortParams {
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface PaginationApiResponse<T> {
  code: number
  success: boolean
  result: {
    data: T
    pagination: {
      page: number
      limit: number
      total: number
      has_next: boolean
    }
  }
  message: string
}
