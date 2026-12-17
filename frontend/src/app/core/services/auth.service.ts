import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, finalize, map, of, shareReplay, tap, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SKIP_AUTH, SKIP_ERROR_TOAST } from '../http/http-context';
import { ApiResponse } from '../models/api.models';
import { AuthResponse, Role, User } from '../models/domain.models';

const STORAGE_KEYS = { access: 'gym.accessToken', refresh: 'gym.refreshToken', user: 'gym.user' } as const;

export interface RegisterPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
  phoneNumber?: string | null;
}

/**
 * Holds the session (tokens + user) in signals backed by localStorage,
 * and performs login / register / refresh / logout against the API.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly base = `${environment.apiUrl}/auth`;

  private readonly _user = signal<User | null>(readJson<User>(STORAGE_KEYS.user));
  private refreshInFlight$: Observable<string> | null = null;

  readonly user = this._user.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null && !!this.refreshToken);
  readonly roles = computed<Role[]>(() => this._user()?.roles ?? []);
  readonly isAdmin = computed(() => this.roles().includes('Admin'));
  readonly isTrainer = computed(() => this.roles().includes('Trainer'));
  readonly isMember = computed(() => this.roles().includes('Member'));

  get accessToken(): string | null {
    return localStorage.getItem(STORAGE_KEYS.access);
  }

  get refreshToken(): string | null {
    return localStorage.getItem(STORAGE_KEYS.refresh);
  }

  /** Default landing page for the current role. */
  readonly homeUrl = computed(() => {
    if (this.isAdmin()) return '/admin';
    if (this.isTrainer()) return '/trainer';
    if (this.isMember()) return '/member';
    return '/';
  });

  hasAnyRole(roles: Role[]): boolean {
    return roles.some((r) => this.roles().includes(r));
  }

  login(email: string, password: string): Observable<User> {
    return this.authRequest('login', { email, password });
  }

  register(payload: RegisterPayload): Observable<User> {
    return this.authRequest('register', payload);
  }

  forgotPassword(email: string): Observable<string> {
    return this.http
      .post<ApiResponse>(`${this.base}/forgot-password`, { email }, { context: this.authContext() })
      .pipe(map((r) => r.message ?? ''));
  }

  resetPassword(payload: { email: string; token: string; newPassword: string; confirmPassword: string }): Observable<string> {
    return this.http
      .post<ApiResponse>(`${this.base}/reset-password`, payload, { context: this.authContext() })
      .pipe(map((r) => r.message ?? ''));
  }

  changePassword(payload: { currentPassword: string; newPassword: string; confirmPassword: string }): Observable<string> {
    return this.http
      .post<ApiResponse>(`${this.base}/change-password`, payload, { context: new HttpContext().set(SKIP_ERROR_TOAST, true) })
      .pipe(map((r) => r.message ?? ''));
  }

  /** Reloads the user from the API (e.g. after editing the profile). */
  reloadUser(): Observable<User> {
    return this.http.get<ApiResponse<User>>(`${this.base}/me`).pipe(
      map((r) => r.data),
      tap((user) => this.setUser(user)),
    );
  }

  /**
   * Exchanges the refresh token for a new token pair. Concurrent callers share one request,
   * so a burst of 401s results in a single refresh.
   */
  refresh(): Observable<string> {
    const refreshToken = this.refreshToken;
    if (!refreshToken) return throwError(() => new Error('No refresh token'));

    if (!this.refreshInFlight$) {
      this.refreshInFlight$ = this.http
        .post<ApiResponse<AuthResponse>>(`${this.base}/refresh-token`, { refreshToken }, { context: this.authContext() })
        .pipe(
          map((r) => {
            this.storeSession(r.data);
            return r.data.accessToken;
          }),
          finalize(() => (this.refreshInFlight$ = null)),
          shareReplay(1),
        );
    }
    return this.refreshInFlight$;
  }

  logout(redirect = true): void {
    const refreshToken = this.refreshToken;
    if (refreshToken) {
      // Fire-and-forget server-side revocation.
      this.http
        .post(`${this.base}/logout`, { refreshToken }, { context: this.authContext() })
        .pipe(catchError(() => of(null)))
        .subscribe();
    }
    this.clearSession();
    if (redirect) this.router.navigateByUrl('/auth/login');
  }

  /** Clears local session without calling the API (used when refresh fails). */
  clearSession(): void {
    localStorage.removeItem(STORAGE_KEYS.access);
    localStorage.removeItem(STORAGE_KEYS.refresh);
    localStorage.removeItem(STORAGE_KEYS.user);
    this._user.set(null);
  }

  setUser(user: User): void {
    localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(user));
    this._user.set(user);
  }

  private authRequest(endpoint: 'login' | 'register', body: unknown): Observable<User> {
    return this.http
      .post<ApiResponse<AuthResponse>>(`${this.base}/${endpoint}`, body, { context: this.authContext() })
      .pipe(
        map((r) => {
          this.storeSession(r.data);
          return r.data.user;
        }),
      );
  }

  private storeSession(auth: AuthResponse): void {
    localStorage.setItem(STORAGE_KEYS.access, auth.accessToken);
    localStorage.setItem(STORAGE_KEYS.refresh, auth.refreshToken);
    this.setUser(auth.user);
  }

  /** Auth endpoints: no bearer token, no refresh loop, errors handled by the forms. */
  private authContext(): HttpContext {
    return new HttpContext().set(SKIP_AUTH, true).set(SKIP_ERROR_TOAST, true);
  }
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
