import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { FormTemplateDto, FormTemplateSchema } from '@aitisiflow/shared';
import { ApiService } from '../../core/api.service';

@Component({
  selector: 'app-template-studio',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div class="mb-6">
        <span class="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">SCHEMA_ARCHITECT</span>
        <h1 class="mt-1.5 text-2xl font-bold text-slate-900">Template Studio &amp; JSON Schema Engine</h1>
        <p class="text-sm text-slate-600">Edit dynamic form schemas, clone templates safely, toggle availability, and preview fields live.</p>
      </div>

      <div class="grid gap-6 lg:grid-cols-12">
        <!-- Template List -->
        <div class="space-y-3 lg:col-span-4">
          @for (tpl of templates(); track tpl.id) {
            <div
              class="rounded-2xl border p-4 transition"
              [class.border-gov-700]="selected()?.id === tpl.id"
              [class.bg-gov-50]="selected()?.id === tpl.id"
              [class.border-slate-200]="selected()?.id !== tpl.id"
              [class.bg-white]="selected()?.id !== tpl.id"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-mono text-xs text-slate-500">v{{ tpl.version }} • {{ tpl.slug }}</span>
                <div class="flex items-center gap-1.5">
                  <button
                    type="button"
                    (click)="cloneTemplate(tpl)"
                    class="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Clone
                  </button>
                  <button
                    type="button"
                    (click)="toggleActive(tpl)"
                    class="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    [class.bg-emerald-100]="tpl.isActive"
                    [class.text-emerald-800]="tpl.isActive"
                    [class.bg-slate-200]="!tpl.isActive"
                    [class.text-slate-600]="!tpl.isActive"
                  >
                    {{ tpl.isActive ? 'ACTIVE' : 'INACTIVE' }}
                  </button>
                </div>
              </div>
              <button type="button" (click)="selectTemplate(tpl)" class="mt-2 block text-left">
                <div class="font-semibold text-slate-900">{{ tpl.title }}</div>
                <div class="text-xs text-gov-700">{{ tpl.titleEl }}</div>
              </button>
            </div>
          }
        </div>

        <!-- JSON Editor + Live Preview -->
        <div class="lg:col-span-8">
          @if (selected(); as tpl) {
            <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div class="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 class="text-lg font-bold text-slate-900">{{ tpl.title }} (v{{ tpl.version }})</h2>
                  <p class="text-xs text-slate-500">Saving increments the template version in PostgreSQL immediately.</p>
                </div>
                <button
                  type="button"
                  (click)="saveSchema()"
                  [disabled]="saving()"
                  class="rounded-lg bg-gov-800 px-4 py-2 text-xs font-semibold text-white hover:bg-gov-900 disabled:opacity-50"
                >
                  {{ saving() ? 'Publishing...' : 'Publish New Version' }}
                </button>
              </div>

              @if (statusMsg()) {
                <div class="mb-3 rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-800">
                  {{ statusMsg() }}
                </div>
              }

              <div class="grid gap-4 lg:grid-cols-2">
                <div>
                  <label class="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">JSON Schema Editor</label>
                  <textarea
                    rows="18"
                    [(ngModel)]="schemaText"
                    (ngModelChange)="onSchemaTextChange($event)"
                    class="w-full rounded-xl border border-slate-300 bg-slate-950 p-3 font-mono text-xs text-emerald-300 focus:border-gov-600 focus:outline-none"
                  ></textarea>
                </div>

                <div>
                  <!-- Feature 8: Toggle between Structure Outline and Interactive Preview -->
                  <div class="mb-1.5 flex items-center justify-between">
                    <span class="text-xs font-bold uppercase tracking-wider text-slate-600">Live Preview</span>
                    <div class="flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        (click)="previewMode.set('outline')"
                        class="rounded-md px-2 py-0.5"
                        [class.bg-white]="previewMode() === 'outline'"
                        [class.shadow-sm]="previewMode() === 'outline'"
                      >
                        Outline
                      </button>
                      <button
                        type="button"
                        (click)="previewMode.set('interactive')"
                        class="rounded-md px-2 py-0.5"
                        [class.bg-white]="previewMode() === 'interactive'"
                        [class.shadow-sm]="previewMode() === 'interactive'"
                      >
                        Interactive Form
                      </button>
                    </div>
                  </div>

                  @if (parsedPreview(); as preview) {
                    <div class="max-h-[400px] space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                      @if (previewMode() === 'outline') {
                        @for (step of preview.steps; track step.id; let i = $index) {
                          <div class="rounded-lg border border-slate-200 bg-white p-3">
                            <div class="text-xs font-bold text-gov-800">Step {{ i + 1 }}: {{ step.title }}</div>
                            <div class="mt-1.5 flex flex-wrap gap-1.5">
                              @for (f of step.fields; track f.key) {
                                <span class="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                                  {{ f.key }} ({{ f.type }})
                                </span>
                              }
                            </div>
                          </div>
                        }
                      } @else {
                        @for (step of preview.steps; track step.id; let i = $index) {
                          <div class="rounded-lg border border-slate-200 bg-white p-3.5">
                            <div class="mb-2 text-xs font-bold text-gov-800">{{ step.title }}</div>
                            <div class="space-y-2.5">
                              @for (f of step.fields; track f.key) {
                                <div>
                                  <label class="block text-[11px] font-semibold text-slate-700">
                                    {{ f.label }}
                                    @if (f.required) { <span class="text-rose-600">*</span> }
                                  </label>
                                  @if (f.type === 'select' || f.type === 'radio') {
                                    <select class="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs">
                                      @for (opt of f.options ?? []; track opt.value) {
                                        <option>{{ opt.label }}</option>
                                      }
                                    </select>
                                  } @else if (f.type === 'checkbox') {
                                    <input type="checkbox" class="mt-1 h-3.5 w-3.5" />
                                  } @else {
                                    <input type="text" [placeholder]="f.placeholder || f.type" class="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-xs" />
                                  }
                                </div>
                              }
                            </div>
                          </div>
                        }
                      }
                    </div>
                  } @else {
                    <div class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
                      Invalid JSON syntax in editor.
                    </div>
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
export class TemplateStudioComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly templates = signal<FormTemplateDto[]>([]);
  readonly selected = signal<FormTemplateDto | null>(null);
  readonly parsedPreview = signal<FormTemplateSchema | null>(null);
  readonly saving = signal(false);
  readonly statusMsg = signal<string | null>(null);
  readonly previewMode = signal<'outline' | 'interactive'>('outline');

  schemaText = '';

  ngOnInit(): void {
    this.api.getAllTemplates().subscribe((list) => {
      this.templates.set(list);
      if (list.length > 0) this.selectTemplate(list[0]);
    });
  }

  selectTemplate(tpl: FormTemplateDto): void {
    this.selected.set(tpl);
    this.schemaText = JSON.stringify(tpl.schema, null, 2);
    this.parsedPreview.set(tpl.schema);
    this.statusMsg.set(null);
  }

  onSchemaTextChange(val: string): void {
    try {
      const parsed = JSON.parse(val) as FormTemplateSchema;
      if (Array.isArray(parsed.steps)) {
        this.parsedPreview.set(parsed);
      } else {
        this.parsedPreview.set(null);
      }
    } catch {
      this.parsedPreview.set(null);
    }
  }

  cloneTemplate(tpl: FormTemplateDto): void {
    this.api.cloneTemplate(tpl.id).subscribe((cloned) => {
      this.templates.update((list) => [cloned, ...list]);
      this.selectTemplate(cloned);
      this.statusMsg.set(`Cloned "${tpl.slug}" into "${cloned.slug}".`);
    });
  }

  toggleActive(tpl: FormTemplateDto): void {
    this.api.toggleTemplate(tpl.id).subscribe((updated) => {
      this.templates.update((list) => list.map((t) => (t.id === updated.id ? updated : t)));
      if (this.selected()?.id === updated.id) this.selected.set(updated);
    });
  }

  saveSchema(): void {
    const tpl = this.selected();
    const parsed = this.parsedPreview();
    if (!tpl || !parsed) {
      this.statusMsg.set('Fix JSON syntax errors before publishing.');
      return;
    }
    this.saving.set(true);
    this.api
      .updateTemplate(tpl.id, {
        slug: tpl.slug,
        title: tpl.title,
        titleEl: tpl.titleEl,
        category: tpl.category,
        description: tpl.description,
        schema: parsed,
        isActive: tpl.isActive,
      })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.selected.set(updated);
          this.templates.update((list) => list.map((t) => (t.id === updated.id ? updated : t)));
          this.statusMsg.set(`Published version v${updated.version} successfully.`);
        },
        error: () => {
          this.saving.set(false);
          this.statusMsg.set('Failed to update template.');
        },
      });
  }
}
