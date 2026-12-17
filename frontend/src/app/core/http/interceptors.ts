import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injector, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { catchError, finalize, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';
import { LanguageService } from '../services/language.service';
import { LoadingService, ToastService } from '../services/ui.services';
import { SKIP_AUTH, SKIP_ERROR_TOAST, SKIP_LOADING } from './http-context';

const isApi = (url: string) => url.startsWith(environment.apiUrl);

/** Shows the global progress bar while API requests are in flight. */
export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApi(req.url) || req.context.get(SKIP_LOADING)) return next(req);
  const loading = inject(LoadingService);
  loading.start();
  return next(req).pipe(finalize(() => loading.stop()));
};

/** Adds Accept-Language and the bearer token (read fresh on every attempt, so retries use the new token). */
export const apiHeadersInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApi(req.url)) return next(req);
  const auth = inject(AuthService);
  const lang = inject(LanguageService);

  const headers: Record<string, string> = { 'Accept-Language': lang.lang() };
  const token = auth.accessToken;
  if (token && !req.context.get(SKIP_AUTH)) headers['Authorization'] = `Bearer ${token}`;
  return next(req.clone({ setHeaders: headers }));
};

/**
 * On 401 from the API, refreshes the access token once (shared across concurrent requests)
 * and retries the original request. If refreshing fails, the session is cleared and the
 * user is sent to the login page.
 */
export const refreshTokenInterceptor: HttpInterceptorFn = (req, next) => {
  // Non-API requests (e.g. translation files) must not touch services that depend on TranslateService,
  // otherwise loading translations creates a circular dependency.
  if (!isApi(req.url) || req.context.get(SKIP_AUTH)) return next(req);
  const auth = inject(AuthService);
  const injector = inject(Injector);

  return next(req).pipe(
    catchError((error: unknown) => {
      const canRefresh =
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        isApi(req.url) &&
        !req.context.get(SKIP_AUTH) &&
        !!auth.refreshToken;

      if (!canRefresh) return throwError(() => error);

      return auth.refresh().pipe(
        switchMap(() => next(req)),
        catchError((refreshError: unknown) => {
          // Only end the session if the refresh itself was rejected (not if the retried request failed).
          if (refreshError instanceof HttpErrorResponse && refreshError.url?.includes('/auth/refresh-token')) {
            const router = injector.get(Router);
            auth.clearSession();
            injector.get(ToastService).warning(injector.get(TranslateService).instant('errors.sessionExpired'));
            router.navigate(['/auth/login'], { queryParams: { returnUrl: router.url } });
          }
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};

/** Converts API errors into toast notifications (unless the request opted out). */
export const errorToastInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApi(req.url) || req.context.get(SKIP_ERROR_TOAST)) return next(req);
  const injector = inject(Injector); // services resolved lazily (see refreshTokenInterceptor)

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status !== 401) {
        injector.get(ToastService).error(getErrorMessage(error, injector.get(TranslateService)));
      }
      return throwError(() => error);
    }),
  );
};

/** Best human-readable message for an HTTP error. */
export function getErrorMessage(error: unknown, translate: TranslateService): string {
  if (!(error instanceof HttpErrorResponse)) return translate.instant('errors.unexpected');

  switch (error.status) {
    case 0:
      return translate.instant('errors.network');
    case 403:
      return error.error?.message ?? translate.instant('errors.forbidden');
    case 429:
      return translate.instant('errors.tooManyRequests');
  }

  if (error.status >= 500) return translate.instant('errors.server');

  const body = error.error;
  if (body?.errors && typeof body.errors === 'object') {
    const first = Object.values(body.errors as Record<string, string[]>)[0]?.[0];
    if (first) return first;
  }
  return body?.message ?? translate.instant('errors.unexpected');
}
