import { HttpContext, HttpContextToken } from '@angular/common/http';

/** Do not show the global error toast (the caller handles the error, e.g. form validation). */
export const SKIP_ERROR_TOAST = new HttpContextToken<boolean>(() => false);

/** Do not show the global top progress bar (e.g. background polling). */
export const SKIP_LOADING = new HttpContextToken<boolean>(() => false);

/** Do not attach the access token / attempt a refresh (auth endpoints). */
export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);

export const silentErrors = () => new HttpContext().set(SKIP_ERROR_TOAST, true);
