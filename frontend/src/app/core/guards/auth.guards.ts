import { inject } from '@angular/core';
import { CanMatchFn, Router, UrlSegment } from '@angular/router';
import { Role } from '../models/domain.models';
import { AuthService } from '../services/auth.service';

const toUrl = (segments: UrlSegment[]) => '/' + segments.map((s) => s.path).join('/');

/** Requires a signed-in user; otherwise redirects to login with a returnUrl. */
export const authGuard: CanMatchFn = (_route, segments) => {
  const auth = inject(AuthService);
  if (auth.isAuthenticated()) return true;
  return inject(Router).createUrlTree(['/auth/login'], { queryParams: { returnUrl: toUrl(segments) } });
};

/**
 * Requires one of the given roles. Uses CanMatch so lazy chunks of other roles are never downloaded.
 * Signed-in users with the wrong role are sent to their own dashboard.
 */
export const roleGuard = (...roles: Role[]): CanMatchFn => (_route, segments) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/auth/login'], { queryParams: { returnUrl: toUrl(segments) } });
  }
  return auth.hasAnyRole(roles) ? true : router.createUrlTree([auth.homeUrl()]);
};

/** Login/register pages: signed-in users go straight to their dashboard. */
export const guestGuard: CanMatchFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() ? inject(Router).createUrlTree([auth.homeUrl()]) : true;
};
