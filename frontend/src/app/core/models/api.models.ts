/** Envelope returned by every API endpoint. */
export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string | null;
  data: T;
  errors: Record<string, string[]> | null;
}

export interface PagedResult<T> {
  items: T[];
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface QueryParams {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
  [key: string]: string | number | boolean | null | undefined;
}

export interface Lookup {
  id: number;
  name: string;
}
