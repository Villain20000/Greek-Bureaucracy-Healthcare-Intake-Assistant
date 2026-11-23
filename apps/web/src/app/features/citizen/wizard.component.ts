import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe, JsonPipe, NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormArray, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime } from 'rxjs';
import {
  type ApplicationDto,
  type FormFieldSchema,
  type FormTemplateSchema,
  type RequiredDocumentItem,
  evaluateDocumentChecklist,
  isFieldRequired,
  isFieldVisible,
} from '@aitisiflow/shared';
import { ApiService } from '../../core/api.service';
import { DynamicFormService, type DuplicateWarning } from '../../core/dynamic-form.service';
import { GreekIdInputComponent } from '../../shared/greek-id-input.component';
import { StatusBadgeComponent } from '../../shared/status-badge.component';

@Component({
  selector: 'app-wizard',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DatePipe,
    JsonPipe,
    NgTemplateOutlet,
    GreekIdInputComponent,
    StatusBadgeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      @if (loading()) {
        <div class="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading application wizard...
        </div>
      } @else {
        @if (application(); as app) {
        <!-- Top Wizard Bar -->
        <div class="no-print mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
          <div>
            <div class="flex items-center gap-2.5">
              <button
                type="button"
                (click)="goBack()"
                class="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                ← Back
              </button>
              <h1 class="text-lg font-bold text-slate-900">{{ app.templateTitle }}</h1>
              <app-status-badge [status]="app.status" />
            </div>
            @if (app.protocolNumber) {
              <p class="mt-1 font-mono text-xs font-semibold text-gov-800">
                Protocol: {{ app.protocolNumber }}
              </p>
            }
          </div>

          <div class="flex items-center gap-3">
            <!-- Auto-Save Pill -->
            @if (!isReadOnly()) {
              <span
                class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
                [class.bg-amber-50]="saveState() === 'saving'"
                [class.text-amber-700]="saveState() === 'saving'"
                [class.bg-emerald-50]="saveState() === 'saved'"
                [class.text-emerald-700]="saveState() === 'saved'"
                [class.bg-slate-100]="saveState() === 'idle'"
                [class.text-slate-600]="saveState() === 'idle'"
              >
                @if (saveState() === 'saving') {
                  <span class="h-2 w-2 animate-ping rounded-full bg-amber-500"></span>
                  Saving...
                } @else if (saveState() === 'saved') {
                  <span class="h-2 w-2 rounded-full bg-emerald-500"></span>
                  Saved just now
                } @else {
                  Auto-save active
                }
              </span>
            }

            <!-- Dev/Recruiter Schema Inspector Toggle -->
            <button
              type="button"
              (click)="inspectorOpen.set(!inspectorOpen())"
              class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
            >
              <span>{{ inspectorOpen() ? 'Hide' : 'Schema' }} Inspector</span>
            </button>
          </div>
        </div>

        <!-- Duplicate AFM/AMKA Warning Banner -->
        @if (duplicateWarning(); as dup) {
          <div class="no-print mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-5 py-3 text-sm text-amber-900">
            <div>
              <span class="font-semibold">Existing active {{ dup.mode.toUpperCase() }} detected:</span>
              An application with status <span class="font-mono font-semibold">{{ dup.status }}</span>
              @if (dup.protocolNumber) {
                ({{ dup.protocolNumber }})
              }
              already exists for this template.
            </div>
            @if (dup.id) {
              <button
                type="button"
                (click)="openExisting(dup.id)"
                class="rounded-lg bg-amber-900 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-800"
              >
                Open Existing →
              </button>
            }
          </div>
        }

        @if (submitError()) {
          <div class="no-print mb-5 rounded-xl border border-rose-200 bg-rose-50 px-5 py-3 text-sm text-rose-800">
            {{ submitError() }}
          </div>
        }

        <div class="grid gap-6 lg:grid-cols-12">
          <!-- Main Wizard Column -->
          <div class="lg:col-span-8">
            @if (!isReadOnly() && schema(); as sch) {
              <!-- Stepper Progress -->
              <div class="no-print mb-6 flex items-center gap-2 overflow-x-auto pb-1">
                @for (step of sch.steps; track step.id; let idx = $index) {
                  <button
                    type="button"
                    (click)="goToStep(idx)"
                    class="flex items-center gap-2 rounded-xl border px-3.5 py-2 text-left text-xs font-medium transition"
                    [class.border-gov-700]="currentStep() === idx"
                    [class.bg-gov-800]="currentStep() === idx"
                    [class.text-white]="currentStep() === idx"
                    [class.border-slate-200]="currentStep() !== idx"
                    [class.bg-white]="currentStep() !== idx"
                    [class.text-slate-700]="currentStep() !== idx"
                  >
                    <span class="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold"
                      [class.bg-blue-700]="currentStep() === idx"
                      [class.bg-slate-100]="currentStep() !== idx"
                    >
                      {{ idx + 1 }}
                    </span>
                    <span class="whitespace-nowrap">{{ step.title }}</span>
                  </button>
                }
                <button
                  type="button"
                  (click)="goToStep(sch.steps.length)"
                  class="flex items-center gap-2 rounded-xl border px-3.5 py-2 text-left text-xs font-medium transition"
                  [class.border-gov-700]="currentStep() === sch.steps.length"
                  [class.bg-gov-800]="currentStep() === sch.steps.length"
                  [class.text-white]="currentStep() === sch.steps.length"
                  [class.border-slate-200]="currentStep() !== sch.steps.length"
                  [class.bg-white]="currentStep() !== sch.steps.length"
                  [class.text-slate-700]="currentStep() !== sch.steps.length"
                >
                  <span class="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold"
                    [class.bg-blue-700]="currentStep() === sch.steps.length"
                    [class.bg-slate-100]="currentStep() !== sch.steps.length"
                  >
                    {{ sch.steps.length + 1 }}
                  </span>
                  <span class="whitespace-nowrap">Review &amp; Submit</span>
                </button>
              </div>
            }

            <!-- Step Form or Official Review / Print Sheet -->
            @if (!isReadOnly() && schema(); as sch) {
              @if (currentStep() < sch.steps.length) {
                @let step = sch.steps[currentStep()];
                <form [formGroup]="form()!" class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div class="mb-6 border-b border-slate-100 pb-4">
                    <h2 class="text-lg font-bold text-slate-900">{{ step.title }}</h2>
                    @if (step.titleEl) {
                      <p class="text-xs font-medium text-gov-700">{{ step.titleEl }}</p>
                    }
                    @if (step.description) {
                      <p class="mt-1 text-sm text-slate-600">{{ step.description }}</p>
                    }
                  </div>

                  <div class="grid gap-5 sm:grid-cols-2">
                    @for (field of step.fields; track field.key) {
                      @if (isVisible(field)) {
                        <div [class.sm:col-span-2]="field.colSpan === 2 || field.type === 'repeatable' || field.type === 'checkbox' || field.type === 'radio'">
                          @if (field.type !== 'checkbox' && field.type !== 'repeatable') {
                            <label class="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                              {{ field.label }}
                              @if (isRequired(field)) {
                                <span class="text-rose-600">*</span>
                              }
                            </label>
                          }

                          @switch (field.type) {
                            @case ('afm') {
                              <app-greek-id-input
                                mode="afm"
                                [formControlName]="field.key"
                                [pending]="!!form()?.get(field.key)?.pending"
                              />
                            }
                            @case ('amka') {
                              <app-greek-id-input
                                mode="amka"
                                [formControlName]="field.key"
                                [pending]="!!form()?.get(field.key)?.pending"
                              />
                            }
                            @case ('select') {
                              <select
                                [formControlName]="field.key"
                                class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-gov-600 focus:outline-none focus:ring-2 focus:ring-gov-100"
                              >
                                <option [ngValue]="null">Select an option...</option>
                                @for (opt of field.options ?? []; track opt.value) {
                                  <option [value]="opt.value">{{ opt.label }}</option>
                                }
                              </select>
                            }
                            @case ('radio') {
                              <div class="grid gap-2.5 sm:grid-cols-3">
                                @for (opt of field.options ?? []; track opt.value) {
                                  <label class="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 p-3 text-sm transition hover:border-gov-600 has-[:checked]:border-gov-700 has-[:checked]:bg-gov-50">
                                    <input
                                      type="radio"
                                      [formControlName]="field.key"
                                      [value]="opt.value"
                                      class="h-4 w-4 text-gov-700 focus:ring-gov-600"
                                    />
                                    <span class="font-medium text-slate-800">{{ opt.label }}</span>
                                  </label>
                                }
                              </div>
                            }
                            @case ('checkbox') {
                              <label class="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 transition hover:border-gov-600">
                                <input
                                  type="checkbox"
                                  [formControlName]="field.key"
                                  class="mt-0.5 h-4 w-4 rounded border-slate-300 text-gov-700 focus:ring-gov-600"
                                />
                                <div>
                                  <span class="text-sm font-medium text-slate-900">
                                    {{ field.label }}
                                    @if (isRequired(field)) {
                                      <span class="text-rose-600">*</span>
                                    }
                                  </span>
                                  @if (field.labelEl) {
                                    <div class="text-xs text-slate-500">{{ field.labelEl }}</div>
                                  }
                                </div>
                              </label>
                            }
                            @case ('textarea') {
                              <textarea
                                rows="3"
                                [formControlName]="field.key"
                                [placeholder]="field.placeholder || ''"
                                class="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm shadow-sm focus:border-gov-600 focus:outline-none focus:ring-2 focus:ring-gov-100"
                              ></textarea>
                            }
                            @case ('repeatable') {
                              <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                                <div class="mb-3 flex items-center justify-between">
                                  <div>
                                    <h3 class="text-sm font-semibold text-slate-900">
                                      {{ field.label }}
                                      @if (isRequired(field)) {
                                        <span class="text-rose-600">*</span>
                                      }
                                    </h3>
                                    @if (field.labelEl) {
                                      <p class="text-xs text-slate-500">{{ field.labelEl }}</p>
                                    }
                                  </div>
                                  <button
                                    type="button"
                                    (click)="addRepeatableItem(field)"
                                    class="rounded-lg bg-gov-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-gov-900"
                                  >
                                    + Add {{ field.itemLabel || 'Item' }}
                                  </button>
                                </div>

                                @let arr = getFormArray(field.key);
                                @if (arr.controls.length === 0) {
                                  <p class="py-3 text-center text-xs text-slate-500">
                                    No {{ (field.itemLabel || 'entry').toLowerCase() }}s added yet.
                                  </p>
                                } @else {
                                  <div [formArrayName]="field.key" class="space-y-3">
                                    @for (group of arr.controls; track $index; let itemIdx = $index) {
                                      <div [formGroupName]="itemIdx" class="rounded-lg border border-slate-200 bg-white p-3.5 shadow-sm">
                                        <div class="mb-2 flex items-center justify-between">
                                          <span class="text-xs font-bold uppercase tracking-wide text-slate-500">
                                            {{ field.itemLabel || 'Item' }} #{{ itemIdx + 1 }}
                                          </span>
                                          <button
                                            type="button"
                                            (click)="removeRepeatableItem(field.key, itemIdx)"
                                            class="text-xs font-medium text-rose-600 hover:underline"
                                          >
                                            Remove
                                          </button>
                                        </div>
                                        <div class="grid gap-3 sm:grid-cols-3">
                                          @for (sub of field.fields ?? []; track sub.key) {
                                            <div>
                                              <label class="mb-1 block text-xs font-medium text-slate-700">
                                                {{ sub.label }}
                                                @if (sub.required) { <span class="text-rose-600">*</span> }
                                              </label>
                                              @if (sub.type === 'select') {
                                                <select
                                                  [formControlName]="sub.key"
                                                  class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-gov-600 focus:outline-none"
                                                >
                                                  <option value="">Select...</option>
                                                  @for (opt of sub.options ?? []; track opt.value) {
                                                    <option [value]="opt.value">{{ opt.label }}</option>
                                                  }
                                                </select>
                                              } @else {
                                                <input
                                                  [type]="sub.type === 'number' ? 'number' : 'text'"
                                                  [formControlName]="sub.key"
                                                  [placeholder]="sub.placeholder || ''"
                                                  class="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs focus:border-gov-600 focus:outline-none"
                                                />
                                              }
                                            </div>
                                          }
                                        </div>
                                      </div>
                                    }
                                  </div>
                                }
                              </div>
                            }
                            @default {
                              <input
                                [type]="inputTypeFor(field.type)"
                                [formControlName]="field.key"
                                [placeholder]="field.placeholder || ''"
                                class="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm shadow-sm focus:border-gov-600 focus:outline-none focus:ring-2 focus:ring-gov-100"
                              />
                            }
                          }

                          @if (fieldError(field.key); as err) {
                            <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                          } @else if (field.helpText) {
                            <p class="mt-1 text-xs text-slate-500">{{ field.helpText }}</p>
                          }
                        </div>
                      }
                    }
                  </div>

                  <!-- Step Footer -->
                  <div class="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
                    <button
                      type="button"
                      (click)="prevStep()"
                      [disabled]="currentStep() === 0"
                      class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      ← Previous
                    </button>
                    <button
                      type="button"
                      (click)="nextStep()"
                      class="rounded-lg bg-gov-800 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-gov-900"
                    >
                      Continue →
                    </button>
                  </div>
                </form>
              } @else {
                <!-- Official Review & Submit Sheet -->
                <ng-container *ngTemplateOutlet="officialSheet" />
              }
            } @else {
              <!-- Read-only Official Submitted Receipt -->
              <ng-container *ngTemplateOutlet="officialSheet" />
            }
          </div>

          <!-- Right Sidebar: Live Document Checklist -->
          <div class="no-print lg:col-span-4">
            <div class="sticky top-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div class="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 class="text-sm font-bold text-slate-900">Required Documents</h3>
                  <p class="text-xs text-slate-500">Updates live based on your answers</p>
                </div>
                <span class="rounded-full bg-gov-50 px-2.5 py-0.5 text-xs font-bold text-gov-800">
                  {{ activeDocs().length }}
                </span>
              </div>

              <ul class="mt-4 space-y-3">
                @for (doc of activeDocs(); track doc.id) {
                  <li class="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                    <span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gov-100 text-xs font-bold text-gov-800">
                      ✓
                    </span>
                    <div>
                      <div class="text-xs font-semibold text-slate-900">{{ doc.title }}</div>
                      <div class="text-[11px] font-medium text-gov-700">{{ doc.titleEl }}</div>
                      @if (doc.description) {
                        <div class="mt-0.5 text-[11px] text-slate-500">{{ doc.description }}</div>
                      }
                    </div>
                  </li>
                }
              </ul>
            </div>
          </div>
        </div>

        <!-- Official Printable Submission Sheet Template -->
        <ng-template #officialSheet>
          <div class="print-sheet rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <div class="flex flex-wrap items-start justify-between gap-4 border-b-2 border-gov-800 pb-5">
              <div>
                <div class="text-xs font-bold uppercase tracking-widest text-gov-800">
                  Hellenic Republic • AitisiFlow Official Submission Sheet
                </div>
                <h2 class="mt-1 text-xl font-bold text-slate-900">{{ app.templateTitle }}</h2>
                <p class="text-xs text-slate-500">
                  Applicant: <span class="font-semibold text-slate-800">{{ liveValues()['fullName'] || app.applicantName || '—' }}</span>
                  @if (app.submittedAt) {
                    • Submitted: {{ app.submittedAt | date:'medium' }}
                  }
                </p>
              </div>
              <div class="text-right">
                @if (app.protocolNumber) {
                  <div class="rounded-lg border border-gov-800 bg-gov-50 px-3.5 py-2 font-mono text-sm font-bold text-gov-900">
                    {{ app.protocolNumber }}
                  </div>
                } @else {
                  <span class="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                    DRAFT PREVIEW
                  </span>
                }
              </div>
            </div>

            <!-- Key-Value Summary -->
            <div class="mt-6 space-y-6">
              @for (step of schema()?.steps ?? []; track step.id) {
                <div>
                  <h3 class="mb-2.5 text-xs font-bold uppercase tracking-wider text-gov-800">
                    {{ step.title }}
                  </h3>
                  <div class="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:grid-cols-2">
                    @for (field of step.fields; track field.key) {
                      @if (isVisible(field)) {
                        <div [class.sm:col-span-2]="field.type === 'repeatable' || field.type === 'textarea'">
                          <div class="text-[11px] font-medium text-slate-500">{{ field.label }}</div>
                          @if (field.type === 'repeatable') {
                            <pre class="mt-1 overflow-x-auto rounded bg-white p-2 font-mono text-xs text-slate-800">{{ liveValues()[field.key] | json }}</pre>
                          } @else {
                            <div class="text-sm font-semibold text-slate-900">
                              {{ formatValue(liveValues()[field.key]) }}
                            </div>
                          }
                        </div>
                      }
                    }
                  </div>
                </div>
              }

              <!-- Required Documents Summary -->
              <div>
                <h3 class="mb-2 text-xs font-bold uppercase tracking-wider text-gov-800">
                  Required Supporting Documents ({{ activeDocs().length }})
                </h3>
                <ul class="list-disc space-y-1 pl-5 text-xs text-slate-700">
                  @for (doc of activeDocs(); track doc.id) {
                    <li><span class="font-semibold">{{ doc.title }}</span> — {{ doc.titleEl }}</li>
                  }
                </ul>
              </div>
            </div>

            <!-- Actions -->
            <div class="no-print mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
              <div class="flex gap-2">
                <button
                  type="button"
                  (click)="printSheet()"
                  class="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  (click)="downloadJson()"
                  class="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Download JSON
                </button>
              </div>

              @if (!isReadOnly()) {
                <div class="flex gap-2">
                  <button
                    type="button"
                    (click)="prevStep()"
                    class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    ← Edit Answers
                  </button>
                  <button
                    type="button"
                    (click)="submitApplication()"
                    [disabled]="submitting()"
                    class="rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {{ submitting() ? 'Submitting...' : 'Submit Official Application' }}
                  </button>
                </div>
              }
            </div>
          </div>
        </ng-template>

        <!-- Dev/Recruiter Schema Inspector Drawer -->
        @if (inspectorOpen()) {
          <div class="no-print fixed inset-y-0 right-0 z-50 flex w-full max-w-2xl flex-col border-l border-slate-200 bg-slate-950 text-slate-100 shadow-2xl">
            <div class="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div>
                <h3 class="text-sm font-bold text-white">Dev / Recruiter Schema Inspector</h3>
                <p class="text-xs text-slate-400">Live JSON Schema &amp; Real-time Form State side-by-side</p>
              </div>
              <button
                type="button"
                (click)="inspectorOpen.set(false)"
                class="rounded-lg bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                Close ✕
              </button>
            </div>
            <div class="grid flex-1 grid-cols-2 divide-x divide-slate-800 overflow-hidden">
              <div class="flex flex-col overflow-hidden">
                <div class="bg-slate-900 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-blue-400">
                  Real-Time Form State &amp; Docs
                </div>
                <pre class="flex-1 overflow-auto p-4 font-mono text-[11px] leading-relaxed text-emerald-300">{{ inspectorState() | json }}</pre>
              </div>
              <div class="flex flex-col overflow-hidden">
                <div class="bg-slate-900 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  Template JSON Schema
                </div>
                <pre class="flex-1 overflow-auto p-4 font-mono text-[11px] leading-relaxed text-slate-300">{{ schema() | json }}</pre>
              </div>
            </div>
          </div>
        }
        }
      }
    </div>
  `,
})
export class WizardComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly dynamicForm = inject(DynamicFormService);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly application = signal<ApplicationDto | null>(null);
  readonly form = signal<FormGroup | null>(null);
  readonly liveValues = signal<Record<string, unknown>>({});
  readonly currentStep = signal(0);
  readonly saveState = signal<'idle' | 'saving' | 'saved'>('idle');
  readonly submitting = signal(false);
  readonly submitError = signal<string | null>(null);
  readonly inspectorOpen = signal(false);
  readonly duplicateWarning = signal<DuplicateWarning | null>(null);

  readonly schema = computed<FormTemplateSchema | null>(() => {
    return this.application()?.templateSchema ?? null;
  });

  readonly isReadOnly = computed(() => {
    const status = this.application()?.status;
    return status !== 'DRAFT' && status !== 'NEEDS_CORRECTION';
  });

  readonly activeDocs = computed<RequiredDocumentItem[]>(() => {
    const sch = this.schema();
    if (!sch) return [];
    return evaluateDocumentChecklist(sch.documentRules ?? [], this.liveValues());
  });

  readonly inspectorState = computed(() => ({
    formValues: this.liveValues(),
    requiredDocs: this.activeDocs().map((d) => d.id),
  }));

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadApplication(id);
    }
  }

  private loadApplication(id: string): void {
    this.loading.set(true);
    this.api.getApplication(id).subscribe({
      next: (app) => {
        this.application.set(app);
        this.liveValues.set(app.formData ?? {});
        if (app.templateSchema) {
          this.initForm(app, app.templateSchema);
        }
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        void this.router.navigate(['/']);
      },
    });
  }

  private initForm(app: ApplicationDto, schema: FormTemplateSchema): void {
    const fg = this.dynamicForm.buildForm(schema, app.formData ?? {}, {
      getTemplateSlug: () => app.templateSlug,
      getExcludeId: () => app.id,
      onDuplicate: (warning) => {
        this.duplicateWarning.set(warning.exists ? warning : null);
      },
    });

    this.form.set(fg);
    this.liveValues.set(fg.getRawValue() as Record<string, unknown>);

    // Immediate conditional reconciliation + hidden field clearing
    fg.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.dynamicForm.reconcileConditions(schema, fg);
      this.liveValues.set(fg.getRawValue() as Record<string, unknown>);
      if (!this.isReadOnly()) {
        this.saveState.set('saving');
      }
    });

    // Debounced auto-save
    fg.valueChanges
      .pipe(debounceTime(1000), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.isReadOnly()) return;
        const payload = fg.getRawValue() as Record<string, unknown>;
        this.api.updateDraft(app.id, payload).subscribe({
          next: (updated) => {
            this.application.set(updated);
            this.saveState.set('saved');
          },
          error: () => this.saveState.set('idle'),
        });
      });
  }

  isVisible(field: FormFieldSchema): boolean {
    return isFieldVisible(field, this.liveValues());
  }

  isRequired(field: FormFieldSchema): boolean {
    return isFieldRequired(field, this.liveValues());
  }

  getFormArray(key: string): FormArray {
    return this.form()!.get(key) as FormArray;
  }

  addRepeatableItem(field: FormFieldSchema): void {
    const arr = this.getFormArray(field.key);
    arr.push(this.dynamicForm.buildRepeatableItemGroup(field));
  }

  removeRepeatableItem(key: string, index: number): void {
    this.getFormArray(key).removeAt(index);
  }

  goToStep(stepIdx: number): void {
    const sch = this.schema();
    const fg = this.form();
    if (!sch || !fg) return;
    if (stepIdx > this.currentStep()) {
      for (let i = this.currentStep(); i < stepIdx; i++) {
        if (!this.dynamicForm.isStepValid(sch, i, fg)) {
          this.dynamicForm.markStepTouched(sch, i, fg);
          this.currentStep.set(i);
          return;
        }
      }
    }
    this.currentStep.set(stepIdx);
  }

  nextStep(): void {
    const sch = this.schema();
    const fg = this.form();
    if (!sch || !fg) return;
    const idx = this.currentStep();
    if (!this.dynamicForm.isStepValid(sch, idx, fg)) {
      this.dynamicForm.markStepTouched(sch, idx, fg);
      return;
    }
    this.currentStep.set(idx + 1);
  }

  prevStep(): void {
    if (this.currentStep() > 0) {
      this.currentStep.set(this.currentStep() - 1);
    }
  }

  submitApplication(): void {
    const app = this.application();
    const fg = this.form();
    if (!app || !fg) return;

    this.submitting.set(true);
    this.submitError.set(null);

    this.api.submitApplication(app.id, fg.getRawValue() as Record<string, unknown>).subscribe({
      next: (submitted) => {
        this.application.set(submitted);
        this.submitting.set(false);
      },
      error: (err) => {
        this.submitting.set(false);
        const fieldErrs = err?.error?.fieldErrors;
        if (fieldErrs) {
          const msg = Object.values(fieldErrs).join(' • ');
          this.submitError.set(msg);
        } else {
          this.submitError.set(err?.error?.message ?? 'Submission failed.');
        }
      },
    });
  }

  printSheet(): void {
    window.print();
  }

  downloadJson(): void {
    const app = this.application();
    if (!app) return;
    const blob = new Blob([JSON.stringify(app, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${app.protocolNumber || app.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  openExisting(id: string): void {
    void this.router.navigate(['/applications', id]).then(() => this.loadApplication(id));
  }

  goBack(): void {
    void this.router.navigate(['/']);
  }

  fieldError(key: string): string | null {
    const ctrl = this.form()?.get(key);
    if (!ctrl || !ctrl.touched || !ctrl.errors) return null;
    if (ctrl.errors['required']) return 'This field is required.';
    if (ctrl.errors['afm']) return String(ctrl.errors['afm']);
    if (ctrl.errors['amka']) return String(ctrl.errors['amka']);
    if (ctrl.errors['greekPhone']) return String(ctrl.errors['greekPhone']);
    if (ctrl.errors['email']) return 'Enter a valid email address.';
    if (ctrl.errors['min']) return `Minimum value is ${ctrl.errors['min'].min}.`;
    if (ctrl.errors['max']) return `Maximum value is ${ctrl.errors['max'].max}.`;
    if (ctrl.errors['minItems']) return `At least ${ctrl.errors['minItems'].required} entry is required.`;
    return 'Invalid value.';
  }

  inputTypeFor(type: string): string {
    if (type === 'number' || type === 'date' || type === 'email') return type;
    return 'text';
  }

  formatValue(val: unknown): string {
    if (val === null || val === undefined || val === '') return '—';
    if (typeof val === 'boolean') return val ? 'Yes (Ναι)' : 'No (Όχι)';
    return String(val);
  }
}
