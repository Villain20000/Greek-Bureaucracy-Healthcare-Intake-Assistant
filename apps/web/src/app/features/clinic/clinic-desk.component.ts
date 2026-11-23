import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import type { ApplicationDto, ApplicationStatus, TriagePriority } from '@aitisiflow/shared';
import { ApiService } from '../../core/api.service';
import { StatusBadgeComponent } from '../../shared/status-badge.component';

@Component({
  selector: 'app-clinic-desk',
  standalone: true,
  imports: [DatePipe, FormsModule, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div class="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">CLINIC_STAFF</span>
          <h1 class="mt-1.5 text-2xl font-bold text-slate-900">Healthcare Clinic Triage &amp; Intake Desk</h1>
          <p class="text-sm text-slate-600">Monitor allergy alerts, record patient vitals, assign triage priority, or register walk-ins.</p>
        </div>
        <button
          type="button"
          (click)="startWalkIn()"
          class="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800"
        >
          + New Walk-In Intake
        </button>
      </div>

      <!-- Feature 6: Allergy-First Sort & AMKA/Name Search -->
      <div class="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <label class="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            [checked]="allergyFirst()"
            (change)="allergyFirst.set(!allergyFirst())"
            class="h-4 w-4 rounded border-slate-300 text-rose-600"
          />
          <span>Prioritize Urgent &amp; Allergy Alerts First</span>
        </label>
        <input
          type="text"
          [ngModel]="searchQuery()"
          (ngModelChange)="searchQuery.set($event)"
          placeholder="Search AMKA or Patient Name..."
          class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-emerald-600 focus:outline-none sm:w-64"
        />
      </div>

      <div class="grid gap-6 lg:grid-cols-12">
        <!-- Patient Queue -->
        <div class="space-y-3 lg:col-span-5">
          @for (app of sortedIntakes(); track app.id) {
            <button
              type="button"
              (click)="selectIntake(app)"
              class="w-full rounded-2xl border p-4 text-left transition"
              [class.border-emerald-700]="selected()?.id === app.id"
              [class.bg-emerald-50]="selected()?.id === app.id"
              [class.border-slate-200]="selected()?.id !== app.id"
              [class.bg-white]="selected()?.id !== app.id"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-mono text-xs font-bold text-slate-700">{{ app.protocolNumber || 'WALK-IN DRAFT' }}</span>
                <div class="flex items-center gap-1.5">
                  @if (app.triagePriority) {
                    <app-status-badge [status]="app.triagePriority" />
                  }
                  <app-status-badge [status]="app.status" />
                </div>
              </div>
              <div class="mt-2 font-semibold text-slate-900">{{ app.applicantName || 'Walk-in Patient' }}</div>
              <div class="mt-1 flex items-center justify-between text-xs text-slate-500">
                <span class="font-mono">AMKA: {{ app.amka || '—' }}</span>
                @if (app.formData['hasAllergies']) {
                  <span class="rounded bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                    ⚠ ALLERGY ALERT
                  </span>
                }
              </div>
            </button>
          } @empty {
            <div class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No healthcare intakes found.
            </div>
          }
        </div>

        <!-- Triage Detail -->
        <div class="lg:col-span-7">
          @if (selected(); as app) {
            <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div class="flex items-start justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 class="text-lg font-bold text-slate-900">{{ app.applicantName || 'Walk-in Patient' }}</h2>
                  <p class="font-mono text-xs text-slate-500">
                    AMKA: {{ app.amka || '—' }} • Insurance: {{ app.formData['insuranceType'] || '—' }}
                  </p>
                  <p class="text-[11px] text-slate-400">Updated {{ app.updatedAt | date:'medium' }}</p>
                </div>
                <app-status-badge [status]="app.status" />
              </div>

              <!-- Highlighted Allergy Alert -->
              @if (app.formData['hasAllergies']) {
                <div class="mt-4 rounded-xl border border-rose-300 bg-rose-50 p-4 text-rose-900">
                  <div class="text-xs font-bold uppercase tracking-wider">⚠ Clinical Allergy Alert ({{ app.formData['allergySeverity'] || 'REPORTED' }})</div>
                  <div class="mt-1 text-sm font-medium">{{ app.formData['allergyDetails'] }}</div>
                </div>
              }

              <!-- Feature 5: Patient Vitals Recorder -->
              <div class="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div class="mb-3 flex items-center justify-between">
                  <h3 class="text-xs font-bold uppercase tracking-wider text-slate-700">Patient Vitals Recorder</h3>
                  <button
                    type="button"
                    (click)="saveVitals()"
                    [disabled]="savingVitals()"
                    class="rounded-lg bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {{ savingVitals() ? 'Saving...' : 'Save Vitals' }}
                  </button>
                </div>
                <div class="grid gap-3 sm:grid-cols-4">
                  <div>
                    <label class="block text-[11px] font-medium text-slate-600">BP (mmHg)</label>
                    <input type="text" [(ngModel)]="vitalsBp" placeholder="120/80" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-medium text-slate-600">HR (bpm)</label>
                    <input type="number" [(ngModel)]="vitalsHr" placeholder="72" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-medium text-slate-600">Temp (°C)</label>
                    <input type="number" step="0.1" [(ngModel)]="vitalsTemp" placeholder="36.6" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-medium text-slate-600">SpO2 (%)</label>
                    <input type="number" [(ngModel)]="vitalsSpo2" placeholder="98" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs" />
                  </div>
                </div>
              </div>

              <!-- Medications -->
              <div class="mt-5">
                <h3 class="text-xs font-bold uppercase tracking-wider text-slate-700">Current Medications</h3>
                @if (asList(app.formData['medications']).length === 0) {
                  <p class="mt-1 text-xs text-slate-500">No active medications reported.</p>
                } @else {
                  <div class="mt-2 grid gap-2 sm:grid-cols-2">
                    @for (med of asList(app.formData['medications']); track $index) {
                      <div class="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                        <div class="font-semibold text-slate-900">{{ med['name'] }}</div>
                        <div class="text-slate-600">{{ med['dosage'] }} • {{ med['frequency'] }}</div>
                      </div>
                    }
                  </div>
                }
              </div>

              <!-- Triage Controls -->
              <div class="mt-6 space-y-4 border-t border-slate-100 pt-5">
                <div class="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label class="block text-xs font-bold uppercase tracking-wider text-slate-700">Triage Priority</label>
                    <select
                      [(ngModel)]="priority"
                      class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                    >
                      <option value="ROUTINE">ROUTINE</option>
                      <option value="PRIORITY">PRIORITY</option>
                      <option value="URGENT">URGENT</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-xs font-bold uppercase tracking-wider text-slate-700">Clinical Notes</label>
                    <input
                      type="text"
                      [(ngModel)]="notes"
                      placeholder="Vitals / reception notes..."
                      class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div class="flex flex-wrap gap-2">
                  <button
                    type="button"
                    (click)="saveTriage('CHECKED_IN')"
                    [disabled]="saving()"
                    class="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    Save Triage &amp; Check In Patient
                  </button>
                  @if (app.status === 'DRAFT') {
                    <button
                      type="button"
                      (click)="openInWizard(app.id)"
                      class="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Open Walk-In Form →
                    </button>
                  }
                </div>
              </div>
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class ClinicDeskComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  readonly intakes = signal<ApplicationDto[]>([]);
  readonly selected = signal<ApplicationDto | null>(null);
  readonly saving = signal(false);
  readonly savingVitals = signal(false);
  readonly allergyFirst = signal(true);
  readonly searchQuery = signal('');

  priority: TriagePriority = 'ROUTINE';
  notes = '';
  vitalsBp = '';
  vitalsHr: number | null = null;
  vitalsTemp: number | null = null;
  vitalsSpo2: number | null = null;

  readonly sortedIntakes = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.intakes().filter((a) => {
      if (!q) return true;
      return (a.applicantName ?? '').toLowerCase().includes(q) || (a.amka ?? '').includes(q);
    });
    if (!this.allergyFirst()) return list;
    return [...list].sort((a, b) => {
      const scoreA = (a.triagePriority === 'URGENT' ? 4 : a.triagePriority === 'PRIORITY' ? 2 : 0) + (a.formData['hasAllergies'] ? 3 : 0);
      const scoreB = (b.triagePriority === 'URGENT' ? 4 : b.triagePriority === 'PRIORITY' ? 2 : 0) + (b.formData['hasAllergies'] ? 3 : 0);
      return scoreB - scoreA;
    });
  });

  ngOnInit(): void {
    this.api.getApplications().subscribe((apps) => {
      this.intakes.set(apps);
      if (apps.length > 0) this.selectIntake(apps[0]);
    });
  }

  selectIntake(app: ApplicationDto): void {
    this.selected.set(app);
    this.priority = app.triagePriority ?? 'ROUTINE';
    this.notes = app.reviewerNotes ?? '';
    const v = (app.formData?.['_vitals'] as Record<string, unknown> | undefined) ?? {};
    this.vitalsBp = String(v['bloodPressure'] ?? '');
    this.vitalsHr = typeof v['heartRate'] === 'number' ? v['heartRate'] : null;
    this.vitalsTemp = typeof v['temperatureC'] === 'number' ? v['temperatureC'] : null;
    this.vitalsSpo2 = typeof v['spo2'] === 'number' ? v['spo2'] : null;
  }

  saveVitals(): void {
    const app = this.selected();
    if (!app) return;
    this.savingVitals.set(true);
    this.api
      .recordVitals(app.id, {
        bloodPressure: this.vitalsBp || undefined,
        heartRate: this.vitalsHr ?? undefined,
        temperatureC: this.vitalsTemp ?? undefined,
        spo2: this.vitalsSpo2 ?? undefined,
      })
      .subscribe({
        next: (updated) => {
          this.savingVitals.set(false);
          this.selected.set(updated);
          this.intakes.update((list) => list.map((a) => (a.id === updated.id ? updated : a)));
        },
        error: () => this.savingVitals.set(false),
      });
  }

  saveTriage(status?: ApplicationStatus): void {
    const app = this.selected();
    if (!app) return;
    this.saving.set(true);
    this.api
      .clinicTriage(app.id, {
        triagePriority: this.priority,
        status,
        reviewerNotes: this.notes,
      })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.selected.set(updated);
          this.intakes.update((list) => list.map((a) => (a.id === updated.id ? updated : a)));
        },
        error: () => this.saving.set(false),
      });
  }

  startWalkIn(): void {
    this.api.createDraft('healthcare-patient-intake', {}).subscribe((app) => {
      void this.router.navigate(['/applications', app.id]);
    });
  }

  openInWizard(id: string): void {
    void this.router.navigate(['/applications', id]);
  }

  asList(val: unknown): Record<string, unknown>[] {
    return Array.isArray(val) ? (val as Record<string, unknown>[]) : [];
  }
}
