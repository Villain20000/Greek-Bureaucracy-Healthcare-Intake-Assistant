import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, JsonPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import type { ApplicationDto, ApplicationStatus } from '@aitisiflow/shared';
import { ApiService } from '../../core/api.service';
import { StatusBadgeComponent } from '../../shared/status-badge.component';

@Component({
  selector: 'app-dypa-queue',
  standalone: true,
  imports: [DatePipe, JsonPipe, FormsModule, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div class="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span class="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-800">DYPA_OFFICER</span>
          <h1 class="mt-1.5 text-2xl font-bold text-slate-900">DYPA Public-Sector Review Queue</h1>
          <p class="text-sm text-slate-600">Verify supporting Greek certificates, batch-approve subsidies, or export queue reports.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          @if (selectedIds().length > 0) {
            <button
              type="button"
              (click)="batchApprove()"
              [disabled]="saving()"
              class="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-800"
            >
              Batch Approve ({{ selectedIds().length }})
            </button>
          }
          <button
            type="button"
            (click)="exportCsv()"
            class="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Export CSV
          </button>
        </div>
      </div>

      <!-- Feature 4: Status Filter Pills & AFM/Protocol Search -->
      <div class="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div class="flex flex-wrap gap-1.5">
          @for (f of statusFilters; track f.value) {
            <button
              type="button"
              (click)="statusFilter.set(f.value)"
              class="rounded-lg px-3 py-1.5 text-xs font-semibold transition"
              [class.bg-gov-800]="statusFilter() === f.value"
              [class.text-white]="statusFilter() === f.value"
              [class.bg-slate-100]="statusFilter() !== f.value"
              [class.text-slate-600]="statusFilter() !== f.value"
            >
              {{ f.label }}
            </button>
          }
        </div>
        <input
          type="text"
          [ngModel]="searchQuery()"
          (ngModelChange)="searchQuery.set($event)"
          placeholder="Search AFM, Name, or Protocol..."
          class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-gov-600 focus:outline-none sm:w-64"
        />
      </div>

      <div class="grid gap-6 lg:grid-cols-12">
        <!-- Queue List -->
        <div class="space-y-3 lg:col-span-5">
          @for (app of filteredApplications(); track app.id) {
            <div
              class="flex items-start gap-3 rounded-2xl border p-4 transition"
              [class.border-gov-700]="selected()?.id === app.id"
              [class.bg-gov-50]="selected()?.id === app.id"
              [class.border-slate-200]="selected()?.id !== app.id"
              [class.bg-white]="selected()?.id !== app.id"
            >
              <input
                type="checkbox"
                [checked]="isBatchSelected(app.id)"
                (change)="toggleBatchSelection(app.id)"
                class="mt-1 h-4 w-4 rounded border-slate-300 text-gov-700"
              />
              <button type="button" (click)="selectApp(app)" class="flex-1 text-left">
                <div class="flex items-center justify-between">
                  <span class="font-mono text-xs font-bold text-gov-800">{{ app.protocolNumber || 'NO PROTOCOL' }}</span>
                  <app-status-badge [status]="app.status" />
                </div>
                <div class="mt-1.5 font-semibold text-slate-900">{{ app.applicantName || 'Unnamed Applicant' }}</div>
                <div class="mt-1 flex items-center gap-3 font-mono text-xs text-slate-500">
                  <span>AFM: {{ app.afm || '—' }}</span>
                  <span>AMKA: {{ app.amka || '—' }}</span>
                </div>
                <div class="mt-1 text-[11px] text-slate-400">Submitted {{ app.submittedAt | date:'short' }}</div>
              </button>
            </div>
          } @empty {
            <div class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No DYPA applications match the current filter.
            </div>
          }
        </div>

        <!-- Case Review Panel -->
        <div class="lg:col-span-7">
          @if (selected(); as app) {
            <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div class="flex items-start justify-between border-b border-slate-100 pb-4">
                <div>
                  <div class="font-mono text-xs font-bold text-gov-800">{{ app.protocolNumber }}</div>
                  <h2 class="mt-1 text-lg font-bold text-slate-900">{{ app.applicantName }}</h2>
                  <p class="text-xs text-slate-500">{{ app.templateTitle }}</p>
                </div>
                <app-status-badge [status]="app.status" />
              </div>

              <!-- Document Verification Checklist -->
              <div class="mt-5">
                <h3 class="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Document Verification Checklist
                </h3>
                <div class="mt-2.5 space-y-2">
                  @for (doc of app.requiredDocs; track doc.id) {
                    <label class="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-4 py-2.5 hover:bg-slate-50">
                      <div>
                        <div class="text-sm font-medium text-slate-900">{{ doc.title }}</div>
                        <div class="text-xs text-gov-700">{{ doc.titleEl }}</div>
                      </div>
                      <input
                        type="checkbox"
                        [checked]="!!verifiedMap()[doc.id]"
                        (change)="toggleDoc(doc.id)"
                        class="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                    </label>
                  }
                </div>
              </div>

              <!-- Submitted Form Data -->
              <div class="mt-5">
                <h3 class="text-xs font-bold uppercase tracking-wider text-slate-700">Submitted Payload</h3>
                <pre class="mt-2 max-h-48 overflow-auto rounded-xl bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">{{ app.formData | json }}</pre>
              </div>

              <!-- Reviewer Decision -->
              <div class="mt-5 space-y-3 border-t border-slate-100 pt-5">
                <label class="block text-xs font-bold uppercase tracking-wider text-slate-700">Official Reviewer Notes</label>
                <textarea
                  rows="2"
                  [(ngModel)]="notes"
                  placeholder="Enter verification notes or correction instructions..."
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-gov-600 focus:outline-none"
                ></textarea>

                <div class="flex flex-wrap gap-2">
                  <button
                    type="button"
                    (click)="submitDecision('UNDER_REVIEW')"
                    [disabled]="saving()"
                    class="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    Mark Under Review
                  </button>
                  <button
                    type="button"
                    (click)="submitDecision('NEEDS_CORRECTION')"
                    [disabled]="saving()"
                    class="rounded-lg border border-orange-300 bg-orange-50 px-3.5 py-2 text-xs font-semibold text-orange-800 hover:bg-orange-100"
                  >
                    Return for Correction
                  </button>
                  <button
                    type="button"
                    (click)="submitDecision('APPROVED')"
                    [disabled]="saving()"
                    class="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    Approve Subsidy
                  </button>
                  <button
                    type="button"
                    (click)="submitDecision('REJECTED')"
                    [disabled]="saving()"
                    class="rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800"
                  >
                    Reject
                  </button>
                </div>
              </div>
            </div>
          } @else {
            <div class="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
              Select a DYPA application from the left to verify documents and record a decision.
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class DypaQueueComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly applications = signal<ApplicationDto[]>([]);
  readonly selected = signal<ApplicationDto | null>(null);
  readonly verifiedMap = signal<Record<string, boolean>>({});
  readonly saving = signal(false);
  readonly statusFilter = signal<string>('ALL');
  readonly searchQuery = signal<string>('');
  readonly selectedIds = signal<string[]>([]);
  notes = '';

  readonly statusFilters = [
    { label: 'All', value: 'ALL' },
    { label: 'Submitted', value: 'SUBMITTED' },
    { label: 'Under Review', value: 'UNDER_REVIEW' },
    { label: 'Needs Correction', value: 'NEEDS_CORRECTION' },
    { label: 'Approved', value: 'APPROVED' },
  ];

  readonly filteredApplications = computed(() => {
    const filter = this.statusFilter();
    const q = this.searchQuery().trim().toLowerCase();
    return this.applications().filter((app) => {
      if (filter !== 'ALL' && app.status !== filter) return false;
      if (!q) return true;
      return (
        (app.applicantName ?? '').toLowerCase().includes(q) ||
        (app.afm ?? '').includes(q) ||
        (app.protocolNumber ?? '').toLowerCase().includes(q)
      );
    });
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.getApplications().subscribe((apps) => {
      this.applications.set(apps);
      if (apps.length > 0 && !this.selected()) {
        this.selectApp(apps[0]);
      }
    });
  }

  selectApp(app: ApplicationDto): void {
    this.selected.set(app);
    this.notes = app.reviewerNotes ?? '';
    this.verifiedMap.set({ ...(app.verifiedDocs ?? {}) });
  }

  toggleDoc(docId: string): void {
    this.verifiedMap.update((curr) => ({ ...curr, [docId]: !curr[docId] }));
  }

  isBatchSelected(id: string): boolean {
    return this.selectedIds().includes(id);
  }

  toggleBatchSelection(id: string): void {
    this.selectedIds.update((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    );
  }

  batchApprove(): void {
    const ids = this.selectedIds();
    if (ids.length === 0) return;
    this.saving.set(true);
    this.api.dypaBatchApprove(ids, 'Batch approved by DYPA Officer').subscribe({
      next: () => {
        this.saving.set(false);
        this.selectedIds.set([]);
        this.load();
      },
      error: () => this.saving.set(false),
    });
  }

  exportCsv(): void {
    const rows = this.filteredApplications().map((a) => [
      a.protocolNumber ?? '',
      a.applicantName ?? '',
      a.afm ?? '',
      a.amka ?? '',
      a.status,
      a.submittedAt ?? '',
    ]);
    const csv = ['Protocol,Applicant,AFM,AMKA,Status,SubmittedAt', ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dypa-queue-export.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  submitDecision(status: ApplicationStatus): void {
    const app = this.selected();
    if (!app) return;
    this.saving.set(true);
    this.api
      .dypaReview(app.id, {
        status,
        reviewerNotes: this.notes,
        verifiedDocs: this.verifiedMap(),
      })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.selected.set(updated);
          this.applications.update((list) => list.map((a) => (a.id === updated.id ? updated : a)));
        },
        error: () => this.saving.set(false),
      });
  }
}
