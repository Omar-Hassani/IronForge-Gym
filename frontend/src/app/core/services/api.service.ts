import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse, QueryParams } from '../models/api.models';

export interface RequestOptions {
  params?: QueryParams;
  context?: HttpContext;
}

/** Thin wrapper over HttpClient that targets the API base URL and unwraps the ApiResponse envelope. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  get<T>(path: string, options: RequestOptions = {}): Observable<T> {
    return this.http
      .get<ApiResponse<T>>(this.url(path), { params: toHttpParams(options.params), context: options.context })
      .pipe(map((r) => r.data));
  }

  post<T>(path: string, body: unknown = {}, options: RequestOptions = {}): Observable<T> {
    return this.http.post<ApiResponse<T>>(this.url(path), body, { context: options.context }).pipe(map((r) => r.data));
  }

  /** POST returning the full envelope (when the success message should be shown). */
  postWithMessage<T>(path: string, body: unknown = {}, options: RequestOptions = {}): Observable<ApiResponse<T>> {
    return this.http.post<ApiResponse<T>>(this.url(path), body, { context: options.context });
  }

  put<T>(path: string, body: unknown, options: RequestOptions = {}): Observable<T> {
    return this.http.put<ApiResponse<T>>(this.url(path), body, { context: options.context }).pipe(map((r) => r.data));
  }

  patch<T>(path: string, body: unknown, options: RequestOptions = {}): Observable<T> {
    return this.http.patch<ApiResponse<T>>(this.url(path), body, { context: options.context }).pipe(map((r) => r.data));
  }

  delete<T = unknown>(path: string, options: RequestOptions = {}): Observable<T> {
    return this.http.delete<ApiResponse<T>>(this.url(path), { context: options.context }).pipe(map((r) => r.data));
  }

  upload(file: File, folder: string): Observable<string> {
    const form = new FormData();
    form.append('file', file);
    form.append('folder', folder);
    return this.http.post<ApiResponse<{ url: string }>>(this.url('uploads'), form).pipe(map((r) => r.data.url));
  }

  private url(path: string): string {
    return `${this.base}/${path.replace(/^\/+/, '')}`;
  }
}

/** Drops empty values so they don't reach the API as "undefined"/"null" strings. */
export function toHttpParams(params?: QueryParams): HttpParams {
  let httpParams = new HttpParams();
  if (!params) return httpParams;
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    httpParams = httpParams.set(key, String(value));
  }
  return httpParams;
}
