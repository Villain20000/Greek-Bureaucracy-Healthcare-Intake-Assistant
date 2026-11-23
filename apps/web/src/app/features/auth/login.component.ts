import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';

interface DemoRoleCard {
  role: string;
  title: string;
  titleEl: string;
  email: string;
  badgeColor: string;
  summary: string;
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/40 to-slate-100 px-4 py-10">
      <div class="mx-auto max-w-5xl">
        <div class="mb-8 text-center">
          <div class="inline-flex items-center gap-2 rounded-full bg-gov-800 px-3.5 py-1 text-xs font-semibold tracking-wide text-white shadow-sm">
            <span>HELLENIC DIGITAL INTAKE</span>
            <span class="text-blue-200">•</span>
            <span>gov.gr Inspired</span>
          </div>
          <h1 class="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            AitisiFlow
          </h1>
          <p class="mt-2 text-sm text-slate-600 sm:text-base">
            Schema-driven Greek public-sector applications &amp; healthcare clinic intake with 5-role RBAC
          </p>
        </div>

        <div class="grid gap-8 lg:grid-cols-12">
          <!-- Standard Login / Register -->
          <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
            <div class="mb-5 flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                (click)="mode.set('login')"
                class="flex-1 rounded-md py-1.5 text-sm font-medium transition"
                [class.bg-white]="mode() === 'login'"
                [class.text-slate-900]="mode() === 'login'"
                [class.shadow-sm]="mode() === 'login'"
                [class.text-slate-600]="mode() !== 'login'"
              >
                Sign In
              </button>
              <button
                type="button"
                (click)="mode.set('register')"
                class="flex-1 rounded-md py-1.5 text-sm font-medium transition"
                [class.bg-white]="mode() === 'register'"
                [class.text-slate-900]="mode() === 'register'"
                [class.shadow-sm]="mode() === 'register'"
                [class.text-slate-600]="mode() !== 'register'"
              >
                Citizen Register
              </button>
            </div>

            @if (errorMsg()) {
              <div class="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                {{ errorMsg() }}
              </div>
            }

            <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-4">
              @if (mode() === 'register') {
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wide text-slate-600">Full Name</label>
                  <input
                    type="text"
                    formControlName="fullName"
                    placeholder="e.g. Kostas Papadakis"
                    class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-gov-600 focus:outline-none focus:ring-2 focus:ring-gov-100"
                  />
                </div>
              }

              <div>
                <label class="block text-xs font-semibold uppercase tracking-wide text-slate-600">Email</label>
                <input
                  type="email"
                  formControlName="email"
                  placeholder="name@aitisiflow.gr"
                  class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-gov-600 focus:outline-none focus:ring-2 focus:ring-gov-100"
                />
              </div>

              <div>
                <label class="block text-xs font-semibold uppercase tracking-wide text-slate-600">Password</label>
                <input
                  type="password"
                  formControlName="password"
                  placeholder="••••••••"
                  class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-gov-600 focus:outline-none focus:ring-2 focus:ring-gov-100"
                />
              </div>

              <button
                type="submit"
                [disabled]="loading()"
                class="w-full rounded-lg bg-gov-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-gov-900 disabled:opacity-50"
              >
                @if (loading()) {
                  Authenticating...
                } @else {
                  {{ mode() === 'login' ? 'Sign In' : 'Create Citizen Account' }}
                }
              </button>
            </form>
          </div>

          <!-- 1-Click Demo Role Cards -->
          <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
            <div class="mb-4 flex items-center justify-between">
              <div>
                <h2 class="text-base font-semibold text-slate-900">1-Click Demo Role Switcher</h2>
                <p class="text-xs text-slate-500">Each role unlocks a distinct workspace &amp; Spring Security RBAC permissions</p>
              </div>
              <span class="rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-600">
                Pass: AitisiFlow2026!
              </span>
            </div>

            <div class="grid gap-3 sm:grid-cols-2">
              @for (card of demoCards; track card.role) {
                <button
                  type="button"
                  (click)="quickLogin(card.email)"
                  [disabled]="loading()"
                  class="group flex flex-col items-start rounded-xl border border-slate-200 p-3.5 text-left transition hover:border-gov-600 hover:bg-gov-50/40 hover:shadow-sm"
                >
                  <div class="flex w-full items-center justify-between">
                    <span [class]="'rounded-full px-2 py-0.5 text-[11px] font-bold ' + card.badgeColor">
                      {{ card.role }}
                    </span>
                    <span class="text-xs font-medium text-gov-700 opacity-0 transition group-hover:opacity-100">
                      Sign in →
                    </span>
                  </div>
                  <div class="mt-2 text-sm font-semibold text-slate-900">{{ card.title }}</div>
                  <div class="text-[11px] font-medium text-slate-500">{{ card.titleEl }}</div>
                  <p class="mt-1.5 text-xs leading-relaxed text-slate-600">{{ card.summary }}</p>
                </button>
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly mode = signal<'login' | 'register'>('login');
  readonly loading = signal(false);
  readonly errorMsg = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    fullName: [''],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  readonly demoCards: DemoRoleCard[] = [
    {
      role: 'CITIZEN',
      title: 'Citizen / Patient',
      titleEl: 'Πολίτης / Ασθενής',
      email: 'citizen@aitisiflow.gr',
      badgeColor: 'bg-blue-100 text-blue-800',
      summary: 'Guided DYPA & Healthcare wizards, auto-save drafts, live doc checklist, protocol & print sheet.',
    },
    {
      role: 'DYPA_OFFICER',
      title: 'DYPA Case Officer',
      titleEl: 'Υπάλληλος ΔΥΠΑ',
      email: 'dypa@aitisiflow.gr',
      badgeColor: 'bg-indigo-100 text-indigo-800',
      summary: 'Review PUBLIC_SECTOR queue, verify required Greek certificates, approve/reject with notes.',
    },
    {
      role: 'CLINIC_STAFF',
      title: 'Clinic Triage Staff',
      titleEl: 'Προσωπικό Κλινικής',
      email: 'clinic@aitisiflow.gr',
      badgeColor: 'bg-emerald-100 text-emerald-800',
      summary: 'HEALTHCARE triage desk, allergy/medication alerts, priority assignment & walk-in intake.',
    },
    {
      role: 'SCHEMA_ARCHITECT',
      title: 'Schema Architect',
      titleEl: 'Σχεδιαστής Εντύπων',
      email: 'architect@aitisiflow.gr',
      badgeColor: 'bg-amber-100 text-amber-800',
      summary: 'Template Studio: edit JSON schemas, test conditional rules with live wizard preview & publish.',
    },
    {
      role: 'SYSTEM_ADMIN',
      title: 'System Admin & Auditor',
      titleEl: 'Διαχειριστής Συστήματος',
      email: 'admin@aitisiflow.gr',
      badgeColor: 'bg-rose-100 text-rose-800',
      summary: 'Manage users & RBAC roles, inspect immutable audit logs, and view system-wide KPIs.',
    },
  ];

  quickLogin(email: string): void {
    this.loading.set(true);
    this.errorMsg.set(null);
    this.auth.login(email, 'AitisiFlow2026!').subscribe({
      next: () => {
        this.loading.set(false);
        void this.router.navigate([this.auth.defaultHomeRoute()]);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(err?.error?.message ?? 'Failed to sign in.');
      },
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.errorMsg.set(null);
    const { email, password, fullName } = this.form.getRawValue();

    const obs =
      this.mode() === 'login'
        ? this.auth.login(email, password)
        : this.auth.register({ email, password, fullName: fullName || 'Greek Citizen' });

    obs.subscribe({
      next: () => {
        this.loading.set(false);
        void this.router.navigate([this.auth.defaultHomeRoute()]);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(err?.error?.message ?? 'Authentication failed.');
      },
    });
  }
}
