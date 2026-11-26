import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, shareReplay, tap, throwError } from 'rxjs';
import type { AuthResponse, UserProfile, UserRole } from '@aitisiflow/shared';

const TOKEN_KEY = 'aitisiflow_token';
const REFRESH_TOKEN_KEY = 'aitisiflow_refresh_token';
const USER_KEY = 'aitisiflow_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _token = signal<string | null>(localStorage.getItem(TOKEN_KEY));
  private readonly _refreshToken = signal<string | null>(localStorage.getItem(REFRESH_TOKEN_KEY));
  private readonly _user = signal<UserProfile | null>(this.loadStoredUser());

  private refreshInFlight$: Observable<AuthResponse> | null = null;

  readonly token = this._token.asReadonly();
  readonly currentUser = this._user.asReadonly();
  readonly isAuthenticated = computed(() => !!this._token() && !!this._user());
  readonly role = computed<UserRole | null>(() => this._user()?.role ?? null);

  login(email: string, password: string) {
    return this.http
      .post<AuthResponse>('/api/auth/login', { email, password }, { withCredentials: true })
      .pipe(tap((res) => this.setSession(res)));
  }

  register(payload: { email: string; password: string; fullName: string; afm?: string; amka?: string }) {
    return this.http
      .post<AuthResponse>('/api/auth/register', payload, { withCredentials: true })
      .pipe(tap((res) => this.setSession(res)));
  }

  refreshSession(): Observable<AuthResponse> {
    if (this.refreshInFlight$) {
      return this.refreshInFlight$;
    }

    const storedRefresh = this._refreshToken();
    this.refreshInFlight$ = this.http
      .post<AuthResponse>(
        '/api/auth/refresh',
        storedRefresh ? { refreshToken: storedRefresh } : {},
        { withCredentials: true },
      )
      .pipe(
        tap((res) => this.setSession(res)),
        catchError((err) => {
          this.clearSessionAndRedirect();
          return throwError(() => err);
        }),
        finalize(() => {
          this.refreshInFlight$ = null;
        }),
        shareReplay(1),
      );

    return this.refreshInFlight$;
  }

  updateProfile(payload: { fullName: string; afm?: string | null; amka?: string | null }) {
    return this.http.patch<UserProfile>('/api/auth/me/profile', payload).pipe(
      tap((user) => {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
        this._user.set(user);
      }),
    );
  }

  logout(): void {
    const storedRefresh = this._refreshToken();
    this.http
      .post('/api/auth/logout', storedRefresh ? { refreshToken: storedRefresh } : {}, { withCredentials: true })
      .subscribe({ error: () => undefined });
    this.clearSessionAndRedirect();
  }

  hasAnyRole(roles: UserRole[]): boolean {
    const current = this.role();
    return current !== null && roles.includes(current);
  }

  defaultHomeRoute(): string {
    switch (this.role()) {
      case 'DYPA_OFFICER':
        return '/review/dypa';
      case 'CLINIC_STAFF':
        return '/review/clinic';
      case 'SCHEMA_ARCHITECT':
        return '/studio';
      case 'SYSTEM_ADMIN':
        return '/admin';
      default:
        return '/';
    }
  }

  private clearSessionAndRedirect(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this._token.set(null);
    this._refreshToken.set(null);
    this._user.set(null);
    void this.router.navigate(['/login']);
  }

  private setSession(res: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, res.token);
    if (res.refreshToken) {
      localStorage.setItem(REFRESH_TOKEN_KEY, res.refreshToken);
      this._refreshToken.set(res.refreshToken);
    }
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    this._token.set(res.token);
    this._user.set(res.user);
  }

  private loadStoredUser(): UserProfile | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as UserProfile) : null;
    } catch {
      return null;
    }
  }
}
