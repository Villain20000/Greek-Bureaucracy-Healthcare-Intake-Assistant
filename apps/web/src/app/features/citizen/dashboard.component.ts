import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import type { ApplicationDto, FormTemplateDto } from '@aitisiflow/shared';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { StatusBadgeComponent } from '../../shared/status-badge.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [DatePipe, FormsModule, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      <!-- Feature 1: Citizen Smart Profile Pre-Fill -->
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span class="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-blue-800">CITIZEN PROFILE</span>
            <h2 class="mt-1 text-base font-semibold text-slate-900">Smart Pre-Fill Identity</h2>
            <p class="text-xs text-slate-500">Save your AFM &amp; AMKA once to automatically pre-fill any new DYPA or Healthcare wizard.</p>
          </div>
          <button
            type="button"
            (click)="editingProfile.set(!editingProfile())"
            class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {{ editingProfile() ? 'Close' : 'Edit Pre-Fill Profile' }}
          </button>
        </div>

        @if (!editingProfile()) {
          <div class="mt-3 flex flex-wrap gap-4 text-xs text-slate-600">
            <span>Name: <strong class="text-slate-900">{{ auth.currentUser()?.fullName }}</strong></span>
            <span>AFM: <strong class="font-mono text-slate-900">{{ auth.currentUser()?.afm || 'Not set' }}</strong></span>
            <span>AMKA: <strong class="font-mono text-slate-900">{{ auth.currentUser()?.amka || 'Not set' }}</strong></span>
          </div>
        } @else {
          <div class="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
            <input
              type="text"
              [(ngModel)]="profileName"
              placeholder="Full Name"
              class="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-gov-600 focus:outline-none"
            />
            <input
              type="text"
              [(ngModel)]="profileAfm"
              maxlength="9"
              placeholder="AFM (9 digits)"
              class="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-gov-600 focus:outline-none"
            />
            <input
              type="text"
              [(ngModel)]="profileAmka"
              maxlength="11"
              placeholder="AMKA (11 digits)"
              class="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-gov-600 focus:outline-none"
            />
            <button
              type="button"
              (click)="saveProfile()"
              [disabled]="savingProfile()"
              class="rounded-lg bg-gov-800 px-4 py-2 text-xs font-semibold text-white hover:bg-gov-900 disabled:opacity-50"
            >
              {{ savingProfile() ? 'Saving...' : 'Save Pre-Fill' }}
            </button>
          </div>
        }
      </div>

      <!-- Hero / Start New Application -->
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">Start a New Application</h1>
        <p class="mt-1 text-sm text-slate-600">
          Select an official Greek public-sector or healthcare intake wizard. Your profile details pre-fill automatically.
        </p>

        <div class="mt-5 grid gap-5 md:grid-cols-2">
          @for (tpl of templates(); track tpl.id) {
            <div class="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-gov-600/50 hover:shadow-md">
              <div>
                <div class="flex items-center justify-between gap-2">
                  <span
                    class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
                    [class.bg-blue-50]="tpl.category === 'PUBLIC_SECTOR'"
                    [class.text-blue-700]="tpl.category === 'PUBLIC_SECTOR'"
                    [class.bg-emerald-50]="tpl.category === 'HEALTHCARE'"
                    [class.text-emerald-700]="tpl.category === 'HEALTHCARE'"
                  >
                    {{ tpl.category === 'PUBLIC_SECTOR' ? 'Public Sector (ΔΥΠΑ)' : 'Healthcare Intake' }}
                  </span>
                  <span class="font-mono text-xs text-slate-400">v{{ tpl.version }} • {{ tpl.schema.steps.length }} steps</span>
                </div>
                <h2 class="mt-3 text-lg font-semibold text-slate-900">{{ tpl.title }}</h2>
                <p class="text-xs font-medium text-gov-700">{{ tpl.titleEl }}</p>
                <p class="mt-2 text-sm leading-relaxed text-slate-600">{{ tpl.description }}</p>
              </div>

              <div class="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                <span class="text-xs text-slate-500">
                  {{ tpl.schema.documentRules.length }} conditional doc rules
                </span>
                <button
                  type="button"
                  (click)="startApplication(tpl.slug)"
                  [disabled]="startingSlug() === tpl.slug"
                  class="rounded-lg bg-gov-800 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-gov-900 disabled:opacity-50"
                >
                  {{ startingSlug() === tpl.slug ? 'Opening...' : 'Start Wizard →' }}
                </button>
              </div>
            </div>
          }
        </div>
      </div>

      <!-- Citizen Applications & Feature 2: Live Application Timeline -->
      <div class="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 class="text-base font-semibold text-slate-900">My Applications &amp; Live Status Timeline</h2>
            <p class="text-xs text-slate-500">Track real-time progress from Draft to Official Approval or Clinic Check-In</p>
          </div>
        </div>

        @if (loading()) {
          <div class="p-8 text-center text-sm text-slate-500">Loading your applications...</div>
        } @else if (applications().length === 0) {
          <div class="p-10 text-center text-sm text-slate-500">
            No applications yet. Choose a template above to begin.
          </div>
        } @else {
          <div class="divide-y divide-slate-100">
            @for (app of applications(); track app.id) {
              <div class="p-6 hover:bg-slate-50/50">
                <div class="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div class="flex items-center gap-2.5">
                      <span class="font-semibold text-slate-900">{{ app.templateTitle }}</span>
                      <app-status-badge [status]="app.status" />
                      @if (app.protocolNumber) {
                        <span class="rounded bg-gov-50 px-2 py-0.5 font-mono text-xs font-semibold text-gov-800">{{ app.protocolNumber }}</span>
                      }
                    </div>
                    <div class="mt-1 text-xs text-slate-500">
                      {{ app.applicantName || 'Untitled Draft' }} • Updated {{ app.updatedAt | date:'medium' }}
                    </div>
                    @if (app.reviewerNotes) {
                      <div class="mt-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
                        <strong>Officer/Clinic Note:</strong> {{ app.reviewerNotes }}
                      </div>
                    }
                  </div>

                  <div class="flex items-center gap-2">
                    @if (app.status === 'DRAFT' || app.status === 'NEEDS_CORRECTION') {
                      <button
                        type="button"
                        (click)="openApplication(app.id)"
                        class="rounded-lg bg-gov-50 px-3 py-1.5 text-xs font-semibold text-gov-800 hover:bg-gov-100"
                      >
                        Resume
                      </button>
                      @if (app.status === 'DRAFT') {
                        <button
                          type="button"
                          (click)="deleteDraft(app.id)"
                          class="rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                        >
                          Delete
                        </button>
                      }
                    } @else {
                      <button
                        type="button"
                        (click)="openApplication(app.id)"
                        class="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        View / Print
                      </button>
                    }
                  </div>
                </div>

                <!-- 4-Stage Visual Timeline -->
                <div class="mt-4 grid grid-cols-4 gap-2 text-[11px]">
                  <div class="rounded-lg px-2.5 py-1.5 font-semibold" [class.bg-emerald-50]="true" [class.text-emerald-800]="true">
                    1. Draft Created
                  </div>
                  <div
                    class="rounded-lg px-2.5 py-1.5 font-semibold"
                    [class.bg-emerald-50]="stepReached(app.status, 2)"
                    [class.text-emerald-800]="stepReached(app.status, 2)"
                    [class.bg-slate-100]="!stepReached(app.status, 2)"
                    [class.text-slate-400]="!stepReached(app.status, 2)"
                  >
                    2. Submitted
                  </div>
                  <div
                    class="rounded-lg px-2.5 py-1.5 font-semibold"
                    [class.bg-emerald-50]="stepReached(app.status, 3)"
                    [class.text-emerald-800]="stepReached(app.status, 3)"
                    [class.bg-slate-100]="!stepReached(app.status, 3)"
                    [class.text-slate-400]="!stepReached(app.status, 3)"
                  >
                    3. Review / Triage
                  </div>
                  <div
                    class="rounded-lg px-2.5 py-1.5 font-semibold"
                    [class.bg-emerald-50]="app.status === 'APPROVED' || app.status === 'CHECKED_IN'"
                    [class.text-emerald-800]="app.status === 'APPROVED' || app.status === 'CHECKED_IN'"
                    [class.bg-rose-50]="app.status === 'REJECTED'"
                    [class.text-rose-800]="app.status === 'REJECTED'"
                    [class.bg-slate-100]="app.status !== 'APPROVED' && app.status !== 'CHECKED_IN' && app.status !== 'REJECTED'"
                    [class.text-slate-400]="app.status !== 'APPROVED' && app.status !== 'CHECKED_IN' && app.status !== 'REJECTED'"
                  >
                    4. {{ app.status === 'REJECTED' ? 'Rejected' : app.status === 'CHECKED_IN' ? 'Checked In' : 'Approved' }}
                  </div>
                </div>
              </div>
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);

  readonly templates = signal<FormTemplateDto[]>([]);
  readonly applications = signal<ApplicationDto[]>([]);
  readonly loading = signal(true);
  readonly startingSlug = signal<string | null>(null);
  readonly editingProfile = signal(false);
  readonly savingProfile = signal(false);

  profileName = '';
  profileAfm = '';
  profileAmka = '';

  ngOnInit(): void {
    const u = this.auth.currentUser();
    if (u) {
      this.profileName = u.fullName;
      this.profileAfm = u.afm ?? '';
      this.profileAmka = u.amka ?? '';
    }
    this.api.getActiveTemplates().subscribe((tpls) => this.templates.set(tpls));
    this.loadApplications();
  }

  saveProfile(): void {
    this.savingProfile.set(true);
    this.auth
      .updateProfile({
        fullName: this.profileName,
        afm: this.profileAfm || null,
        amka: this.profileAmka || null,
      })
      .subscribe({
        next: () => {
          this.savingProfile.set(false);
          this.editingProfile.set(false);
        },
        error: () => this.savingProfile.set(false),
      });
  }

  loadApplications(): void {
    this.loading.set(true);
    this.api.getApplications().subscribe({
      next: (apps) => {
        this.applications.set(apps);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  startApplication(slug: string): void {
    this.startingSlug.set(slug);
    const u = this.auth.currentUser();
    const prefill: Record<string, unknown> = {};
    if (u?.fullName) prefill['fullName'] = u.fullName;
    if (u?.email) prefill['email'] = u.email;
    if (u?.afm) prefill['afm'] = u.afm;
    if (u?.amka) prefill['amka'] = u.amka;

    this.api.createDraft(slug, prefill).subscribe({
      next: (app) => {
        this.startingSlug.set(null);
        void this.router.navigate(['/applications', app.id]);
      },
      error: () => this.startingSlug.set(null),
    });
  }

  stepReached(status: string, step: number): boolean {
    if (step === 2) return status !== 'DRAFT';
    if (step === 3) return ['UNDER_REVIEW', 'NEEDS_CORRECTION', 'APPROVED', 'REJECTED', 'CHECKED_IN'].includes(status);
    return false;
  }

  openApplication(id: string): void {
    void this.router.navigate(['/applications', id]);
  }

  deleteDraft(id: string): void {
    this.api.deleteDraft(id).subscribe(() => this.loadApplications());
  }
}
