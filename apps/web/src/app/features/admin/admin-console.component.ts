import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, JsonPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import type { AdminStatsDto, AuditLogDto, UserProfile, UserRole } from '@aitisiflow/shared';
import { ApiService } from '../../core/api.service';

@Component({
  selector: 'app-admin-console',
  standalone: true,
  imports: [DatePipe, JsonPipe, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      <div>
        <span class="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-800">SYSTEM_ADMIN</span>
        <h1 class="mt-1.5 text-2xl font-bold text-slate-900">System Administration &amp; Audit Console</h1>
        <p class="text-sm text-slate-600">Create users, manage RBAC roles, inspect &amp; export immutable audit logs, and monitor KPIs.</p>
      </div>

      <!-- KPIs -->
      @if (stats(); as s) {
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Applications</div>
            <div class="mt-2 text-3xl font-bold text-slate-900">{{ s.totalApplications }}</div>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">DYPA Public Sector</div>
            <div class="mt-2 text-3xl font-bold text-gov-800">{{ s.publicSectorCount }}</div>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">Healthcare Intakes</div>
            <div class="mt-2 text-3xl font-bold text-emerald-700">{{ s.healthcareCount }}</div>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">Registered Users</div>
            <div class="mt-2 text-3xl font-bold text-slate-900">{{ s.totalUsers }}</div>
          </div>
        </div>
      }

      <!-- Feature 9: Create User + Role Management -->
      <div class="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <h2 class="text-base font-semibold text-slate-900">User &amp; RBAC Role Management</h2>
          <button
            type="button"
            (click)="showCreateUser.set(!showCreateUser())"
            class="rounded-lg bg-gov-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-gov-900"
          >
            {{ showCreateUser() ? 'Cancel' : '+ Create User' }}
          </button>
        </div>

        @if (showCreateUser()) {
          <div class="grid gap-3 border-b border-slate-200 bg-slate-50 px-6 py-4 sm:grid-cols-5">
            <input type="text" [(ngModel)]="newFullName" placeholder="Full Name" class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs" />
            <input type="email" [(ngModel)]="newEmail" placeholder="Email" class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs" />
            <input type="password" [(ngModel)]="newPassword" placeholder="Password" class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs" />
            <select [(ngModel)]="newRole" class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold">
              @for (r of roles; track r) {
                <option [value]="r">{{ r }}</option>
              }
            </select>
            <button
              type="button"
              (click)="createUser()"
              class="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              Create Account
            </button>
          </div>
        }

        <div class="overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th class="px-6 py-3">User</th>
                <th class="px-6 py-3">Email</th>
                <th class="px-6 py-3">Assigned Role</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @for (u of users(); track u.id) {
                <tr>
                  <td class="px-6 py-3.5 font-medium text-slate-900">{{ u.fullName }}</td>
                  <td class="px-6 py-3.5 font-mono text-xs text-slate-600">{{ u.email }}</td>
                  <td class="px-6 py-3.5">
                    <select
                      [ngModel]="u.role"
                      (ngModelChange)="changeRole(u.id, $event)"
                      class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-gov-600 focus:outline-none"
                    >
                      @for (r of roles; track r) {
                        <option [value]="r">{{ r }}</option>
                      }
                    </select>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Feature 10: Audit Log Filtering & CSV Export -->
      <div class="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <h2 class="text-base font-semibold text-slate-900">Immutable Security &amp; Workflow Audit Log</h2>
          <div class="flex flex-wrap items-center gap-2">
            <input
              type="text"
              [ngModel]="logFilter()"
              (ngModelChange)="logFilter.set($event)"
              placeholder="Filter by action or actor..."
              class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-gov-600 focus:outline-none"
            />
            <button
              type="button"
              (click)="exportLogsCsv()"
              class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Export CSV
            </button>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead class="bg-slate-50 font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th class="px-6 py-3">Timestamp</th>
                <th class="px-6 py-3">Actor</th>
                <th class="px-6 py-3">Action</th>
                <th class="px-6 py-3">Target</th>
                <th class="px-6 py-3">Details</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @for (log of filteredLogs(); track log.id) {
                <tr class="hover:bg-slate-50">
                  <td class="whitespace-nowrap px-6 py-3 text-slate-500">{{ log.createdAt | date:'short' }}</td>
                  <td class="px-6 py-3">
                    <div class="font-medium text-slate-900">{{ log.actorEmail }}</div>
                    <div class="font-mono text-[10px] text-slate-500">{{ log.actorRole }}</div>
                  </td>
                  <td class="px-6 py-3 font-mono font-semibold text-gov-800">{{ log.action }}</td>
                  <td class="px-6 py-3 font-mono text-slate-600">{{ log.targetType }} ({{ log.targetId || '—' }})</td>
                  <td class="px-6 py-3 font-mono text-[11px] text-slate-500">{{ log.details | json }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class AdminConsoleComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly stats = signal<AdminStatsDto | null>(null);
  readonly users = signal<UserProfile[]>([]);
  readonly logs = signal<AuditLogDto[]>([]);
  readonly showCreateUser = signal(false);
  readonly logFilter = signal('');
  readonly roles: UserRole[] = ['CITIZEN', 'DYPA_OFFICER', 'CLINIC_STAFF', 'SCHEMA_ARCHITECT', 'SYSTEM_ADMIN'];

  newFullName = '';
  newEmail = '';
  newPassword = '';
  newRole: UserRole = 'CITIZEN';

  readonly filteredLogs = computed(() => {
    const q = this.logFilter().trim().toLowerCase();
    if (!q) return this.logs();
    return this.logs().filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q) ||
        l.actorRole.toLowerCase().includes(q),
    );
  });

  ngOnInit(): void {
    this.api.getAdminStats().subscribe((s) => this.stats.set(s));
    this.api.getAdminUsers().subscribe((u) => this.users.set(u));
    this.api.getAuditLogs().subscribe((l) => this.logs.set(l));
  }

  createUser(): void {
    if (!this.newEmail || !this.newPassword || !this.newFullName) return;
    this.api
      .createAdminUser({
        email: this.newEmail,
        password: this.newPassword,
        fullName: this.newFullName,
        role: this.newRole,
      })
      .subscribe((created) => {
        this.users.update((list) => [...list, created]);
        this.showCreateUser.set(false);
        this.newEmail = '';
        this.newPassword = '';
        this.newFullName = '';
        this.api.getAuditLogs().subscribe((l) => this.logs.set(l));
      });
  }

  changeRole(userId: string, role: UserRole): void {
    this.api.updateUserRole(userId, role).subscribe((updated) => {
      this.users.update((list) => list.map((u) => (u.id === updated.id ? updated : u)));
      this.api.getAuditLogs().subscribe((l) => this.logs.set(l));
    });
  }

  exportLogsCsv(): void {
    const rows = this.filteredLogs().map((l) => [
      l.createdAt,
      l.actorEmail,
      l.actorRole,
      l.action,
      l.targetType,
      l.targetId ?? '',
    ]);
    const csv = ['Timestamp,ActorEmail,ActorRole,Action,TargetType,TargetId', ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aitisiflow-audit-logs.csv';
    a.click();
    URL.revokeObjectURL(url);
  }
}
