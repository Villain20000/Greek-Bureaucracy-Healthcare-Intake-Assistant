import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import type { NotificationDto } from '@aitisiflow/shared';
import { ApiService } from './core/api.service';
import { AuthService } from './core/auth.service';
import { I18nService } from './core/i18n.service';
import { ToastService } from './core/toast.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, DatePipe],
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
                  Enterprise • gov.gr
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
                  {{ i18n.t('nav.citizen') }}
                </a>
              }
              @if (auth.hasAnyRole(['DYPA_OFFICER'])) {
                <a
                  routerLink="/review/dypa"
                  routerLinkActive="bg-gov-50 text-gov-800"
                  class="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  {{ i18n.t('nav.dypa') }}
                </a>
              }
              @if (auth.hasAnyRole(['CLINIC_STAFF'])) {
                <a
                  routerLink="/review/clinic"
                  routerLinkActive="bg-gov-50 text-gov-800"
                  class="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  {{ i18n.t('nav.clinic') }}
                </a>
              }
              @if (auth.hasAnyRole(['SCHEMA_ARCHITECT', 'SYSTEM_ADMIN'])) {
                <a
                  routerLink="/studio"
                  routerLinkActive="bg-gov-50 text-gov-800"
                  class="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  {{ i18n.t('nav.studio') }}
                </a>
              }
              @if (auth.hasAnyRole(['SYSTEM_ADMIN'])) {
                <a
                  routerLink="/admin"
                  routerLinkActive="bg-gov-50 text-gov-800"
                  class="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  {{ i18n.t('nav.admin') }}
                </a>
              }
            </nav>
          </div>

          <div class="flex items-center gap-2.5">
            <!-- Bilingual EL/EN Switcher -->
            <button
              type="button"
              (click)="i18n.toggle()"
              class="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-[11px] font-bold text-slate-700 hover:bg-slate-50"
              title="Switch Language (EN / EL)"
            >
              {{ i18n.isGreek() ? 'EL 🇬🇷' : 'EN 🇬🇧' }}
            </button>

            <!-- Notifications Bell -->
            <div class="relative">
              <button
                type="button"
                (click)="toggleNotifications()"
                class="relative rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                [title]="i18n.t('nav.notifications')"
              >
                🔔
                @if (unreadCount() > 0) {
                  <span class="ml-1 inline-flex rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {{ unreadCount() }}
                  </span>
                }
              </button>

              @if (showNotifications()) {
                <div class="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                  <div class="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                    <span class="text-xs font-bold text-slate-900">{{ i18n.t('nav.notifications') }}</span>
                    <button
                      type="button"
                      (click)="exportGdprData()"
                      class="text-[11px] font-semibold text-gov-700 hover:underline"
                    >
                      {{ i18n.t('common.gdprExport') }}
                    </button>
                  </div>
                  @if (notifications().length === 0) {
                    <p class="py-4 text-center text-xs text-slate-500">{{ i18n.t('nav.noNotifications') }}</p>
                  } @else {
                    <div class="max-h-64 space-y-2 overflow-y-auto">
                      @for (n of notifications(); track n.id) {
                        <button
                          type="button"
                          (click)="markRead(n)"
                          class="block w-full rounded-xl border p-2.5 text-left transition"
                          [class]="n.isRead ? 'border-slate-100 bg-slate-50/50' : 'border-gov-200 bg-gov-50/60'"
                        >
                          <div class="text-xs font-semibold text-slate-900">{{ n.title }}</div>
                          <div class="mt-0.5 text-[11px] text-slate-600">{{ n.message }}</div>
                          <div class="mt-1 text-[10px] text-slate-400">{{ n.createdAt | date: 'short' }}</div>
                        </button>
                      }
                    </div>
                  }
                </div>
              }
            </div>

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
              {{ i18n.t('nav.signout') }}
            </button>
          </div>
        </div>
      </header>
    }

    <main>
      <router-outlet />
    </main>

    <!-- Global Toast Stack -->
    <div class="no-print fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
      @for (t of toast.toasts(); track t.id) {
        <div
          class="flex items-start justify-between gap-3 rounded-xl border p-3.5 shadow-lg backdrop-blur"
          [class]="
            t.kind === 'error'
              ? 'border-rose-200 bg-rose-50/95 text-rose-900'
              : t.kind === 'warning'
                ? 'border-amber-200 bg-amber-50/95 text-amber-900'
                : t.kind === 'success'
                  ? 'border-emerald-200 bg-emerald-50/95 text-emerald-900'
                  : 'border-slate-200 bg-white/95 text-slate-900'
          "
        >
          <div class="min-w-0 flex-1">
            <div class="text-xs font-bold">{{ t.title }}</div>
            @if (t.detail) {
              <div class="mt-0.5 text-xs opacity-90">{{ t.detail }}</div>
            }
          </div>
          <button
            type="button"
            (click)="toast.dismiss(t.id)"
            class="rounded px-1.5 py-0.5 text-xs font-semibold opacity-60 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      }
    </div>
  `,
})
export class AppComponent {
  readonly auth = inject(AuthService);
  readonly toast = inject(ToastService);
  readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);

  readonly showNotifications = signal(false);
  readonly notifications = signal<NotificationDto[]>([]);
  readonly unreadCount = signal(0);

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        this.api.getUnreadNotificationCount().subscribe({
          next: (res) => this.unreadCount.set(res.count),
          error: () => undefined,
        });
      } else {
        this.unreadCount.set(0);
        this.notifications.set([]);
        this.showNotifications.set(false);
      }
    });
  }

  toggleNotifications(): void {
    const next = !this.showNotifications();
    this.showNotifications.set(next);
    if (next) {
      this.api.getNotifications().subscribe((list) => this.notifications.set(list));
    }
  }

  markRead(n: NotificationDto): void {
    if (n.isRead) return;
    this.api.markNotificationRead(n.id).subscribe(() => {
      this.notifications.update((list) => list.map((item) => (item.id === n.id ? { ...item, isRead: true } : item)));
      this.unreadCount.update((c) => Math.max(0, c - 1));
    });
  }

  exportGdprData(): void {
    this.api.exportMyData().subscribe((data) => {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'aitisiflow-gdpr-export.json';
      a.click();
      URL.revokeObjectURL(url);
      this.toast.success('GDPR Export Ready', 'Your personal data archive has been downloaded.');
    });
  }
}
