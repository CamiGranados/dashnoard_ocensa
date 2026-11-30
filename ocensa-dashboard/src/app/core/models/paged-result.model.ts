/** `PagedResultDto<T>`: una página + el total de registros que cumplen los filtros. */
export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}
