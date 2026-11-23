import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import type { AuthResponse, UserProfile, UserRole } from '@aitisiflow/shared';

const TOKEN_KEY = 'aitisiflow_token';
const USER_KEY = 'aitisiflow_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _token = signal<string | null>(localStorage.getItem(TOKEN_KEY));
  private readonly _user = signal<UserProfile | null>(this.loadStoredUser());

  readonly token = this._token.asReadonly();
  readonly currentUser = this._user.asReadonly();
  readonly isAuthenticated = computed(() => !!this._token() && !!this._user());
  readonly role = computed<UserRole | null>(() => this._user()?.role ?? null);

  login(email: string, password: string) {
    return this.http.post<AuthResponse>('/api/auth/login', { email, password }).pipe(
      tap((res) => this.setSession(res)),
    );
  }

  register(payload: { email: string; password: string; fullName: string; afm?: string; amka?: string }) {
    return this.http.post<AuthResponse>('/api/auth/register', payload).pipe(
      tap((res) => this.setSession(res)),
    );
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
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this._token.set(null);
    this._user.set(null);
    void this.router.navigate(['/login']);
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

  private setSession(res: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, res.token);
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
