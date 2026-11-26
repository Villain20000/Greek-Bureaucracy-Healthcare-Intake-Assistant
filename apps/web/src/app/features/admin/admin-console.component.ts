import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, JsonPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import type {
  AdminStatsDto,
  AuditLogDto,
  AuditVerificationDto,
  OrganizationDto,
  OrganizationType,
  UserProfile,
  UserRole,
  UserStatus,
} from '@aitisiflow/shared';
import { ApiService } from '../../core/api.service';
import { ToastService } from '../../core/toast.service';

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
              (click)="verifyAuditChain()"
              class="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              Verify Hash Chain
            </button>
            <button
              type="button"
              (click)="exportLogsCsv()"
              class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Export CSV
            </button>
          </div>
        </div>
        @if (chainStatus(); as cs) {
          <div
            class="border-b px-6 py-2.5 text-xs font-semibold"
            [class]="cs.valid ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-900'"
          >
            {{ cs.valid ? '✓ SHA-256 Audit Chain Verified' : '✗ Audit Chain Integrity Broken at ' + cs.brokenEntryId }}
            ({{ cs.totalEntries }} entries checked)
          </div>
        }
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

      <!-- Multi-Tenant Organizations -->
      <div class="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <h2 class="text-base font-semibold text-slate-900">Tenant Organizations ({{ orgs().length }})</h2>
          <button
            type="button"
            (click)="showCreateOrg.set(!showCreateOrg())"
            class="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            {{ showCreateOrg() ? 'Cancel' : '+ Add Organization' }}
          </button>
        </div>

        @if (showCreateOrg()) {
          <div class="grid gap-3 border-b border-slate-200 bg-slate-50 px-6 py-4 sm:grid-cols-5">
            <input type="text" [(ngModel)]="orgCode" placeholder="Code (e.g. DYPA-THES)" class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono" />
            <input type="text" [(ngModel)]="orgName" placeholder="Name (EN)" class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs" />
            <input type="text" [(ngModel)]="orgNameEl" placeholder="Name (EL)" class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs" />
            <select [(ngModel)]="orgType" class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold">
              <option value="PUBLIC_SECTOR">PUBLIC_SECTOR</option>
              <option value="HEALTHCARE">HEALTHCARE</option>
              <option value="PLATFORM">PLATFORM</option>
            </select>
            <button
              type="button"
              (click)="createOrganization()"
              class="rounded-lg bg-gov-800 px-4 py-2 text-xs font-semibold text-white hover:bg-gov-900"
            >
              Create Tenant
            </button>
          </div>
        }

        <div class="grid gap-3 p-6 sm:grid-cols-3">
          @for (o of orgs(); track o.id) {
            <div class="rounded-xl border border-slate-200 p-4">
              <div class="flex items-center justify-between">
                <span class="font-mono text-xs font-bold text-gov-800">{{ o.code }}</span>
                <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">{{ o.type }}</span>
              </div>
              <div class="mt-1.5 text-sm font-semibold text-slate-900">{{ o.name }}</div>
              <div class="text-xs text-slate-500">{{ o.nameEl }}</div>
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class AdminConsoleComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  readonly stats = signal<AdminStatsDto | null>(null);
  readonly users = signal<UserProfile[]>([]);
  readonly orgs = signal<OrganizationDto[]>([]);
  readonly logs = signal<AuditLogDto[]>([]);
  readonly chainStatus = signal<AuditVerificationDto | null>(null);
  readonly showCreateUser = signal(false);
  readonly showCreateOrg = signal(false);
  readonly logFilter = signal('');
  readonly roles: UserRole[] = ['CITIZEN', 'DYPA_OFFICER', 'CLINIC_STAFF', 'SCHEMA_ARCHITECT', 'SYSTEM_ADMIN'];

  newFullName = '';
  newEmail = '';
  newPassword = '';
  newRole: UserRole = 'CITIZEN';

  orgCode = '';
  orgName = '';
  orgNameEl = '';
  orgType: OrganizationType = 'PUBLIC_SECTOR';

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
    this.api.getAdminOrganizations().subscribe((o) => this.orgs.set(o));
    this.api.getAuditLogs().subscribe((l) => this.logs.set(l));
  }

  createOrganization(): void {
    if (!this.orgCode || !this.orgName || !this.orgNameEl) return;
    this.api
      .createAdminOrganization({
        code: this.orgCode,
        name: this.orgName,
        nameEl: this.orgNameEl,
        type: this.orgType,
      })
      .subscribe((created) => {
        this.orgs.update((list) => [...list, created]);
        this.showCreateOrg.set(false);
        this.orgCode = '';
        this.orgName = '';
        this.orgNameEl = '';
        this.toast.success('Organization Created', `${created.code} is now active.`);
      });
  }

  verifyAuditChain(): void {
    this.api.verifyAuditChain().subscribe((res) => {
      this.chainStatus.set(res);
      if (res.valid) {
        this.toast.success('Audit Integrity Verified', `${res.totalEntries} log entries passed SHA-256 chain verification.`);
      } else {
        this.toast.error('Audit Integrity Alert', `Broken link detected at entry ${res.brokenEntryId}`);
      }
    });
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

  changeStatus(userId: string, status: UserStatus): void {
    this.api.updateUserStatus(userId, status).subscribe((updated) => {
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
