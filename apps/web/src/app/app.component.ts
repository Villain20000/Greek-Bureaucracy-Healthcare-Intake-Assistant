import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (auth.isAuthenticated()) {
      <header class="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div class="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div class="flex items-center gap-6">
            <a [routerLink]="auth.defaultHomeRoute()" class="flex items-center gap-2.5">
              <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-gov-800 font-mono text-sm font-bold text-white">
                AF
              </div>
              <div>
                <span class="text-sm font-bold tracking-tight text-slate-900">AitisiFlow</span>
                <span class="ml-1.5 hidden rounded bg-gov-50 px-1.5 py-0.5 text-[10px] font-semibold text-gov-800 sm:inline">
                  gov.gr • clinic
                </span>
              </div>
            </a>

            <nav class="hidden items-center gap-1 md:flex">
              @if (auth.hasAnyRole(['CITIZEN', 'SYSTEM_ADMIN'])) {
                <a
                  routerLink="/"
                  [routerLinkActiveOptions]="{ exact: true }"
                  routerLinkActive="bg-gov-50 text-gov-800"
                  class="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Citizen Portal
                </a>
              }
              @if (auth.hasAnyRole(['DYPA_OFFICER'])) {
                <a
                  routerLink="/review/dypa"
                  routerLinkActive="bg-gov-50 text-gov-800"
                  class="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  DYPA Review Queue
                </a>
              }
              @if (auth.hasAnyRole(['CLINIC_STAFF'])) {
                <a
                  routerLink="/review/clinic"
                  routerLinkActive="bg-gov-50 text-gov-800"
                  class="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Clinic Triage Desk
                </a>
              }
              @if (auth.hasAnyRole(['SCHEMA_ARCHITECT', 'SYSTEM_ADMIN'])) {
                <a
                  routerLink="/studio"
                  routerLinkActive="bg-gov-50 text-gov-800"
                  class="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Template Studio
                </a>
              }
              @if (auth.hasAnyRole(['SYSTEM_ADMIN'])) {
                <a
                  routerLink="/admin"
                  routerLinkActive="bg-gov-50 text-gov-800"
                  class="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Admin &amp; Audit
                </a>
              }
            </nav>
          </div>

          <div class="flex items-center gap-3">
            @if (auth.currentUser(); as user) {
              <div class="hidden text-right sm:block">
                <div class="text-xs font-semibold text-slate-900">{{ user.fullName }}</div>
                <div class="font-mono text-[10px] font-bold text-gov-700">{{ user.role }}</div>
              </div>
            }
            <button
              type="button"
              (click)="auth.logout()"
              class="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Switch Role / Sign Out
            </button>
          </div>
        </div>
      </header>
    }

    <main>
      <router-outlet />
    </main>
  `,
})
export class AppComponent {
  readonly auth = inject(AuthService);
}
