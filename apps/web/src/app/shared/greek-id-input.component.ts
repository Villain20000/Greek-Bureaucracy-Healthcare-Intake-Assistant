import {
  ChangeDetectionStrategy,
  Component,
  forwardRef,
  input,
  signal,
} from '@angular/core';
import {
  ControlValueAccessor,
  NG_VALUE_ACCESSOR,
} from '@angular/forms';
import { validateAfm, validateAmka } from '@aitisiflow/shared';

@Component({
  selector: 'app-greek-id-input',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => GreekIdInputComponent),
      multi: true,
    },
  ],
  template: `
    <div class="relative flex items-center">
      <input
        type="text"
        inputmode="numeric"
        [attr.maxlength]="mode() === 'afm' ? 9 : 11"
        [placeholder]="placeholder() || (mode() === 'afm' ? '9-digit AFM (e.g. 090000045)' : '11-digit AMKA (DDMMYY...)')"
        [disabled]="disabled()"
        [value]="rawValue()"
        (input)="onInput($event)"
        (blur)="onBlur()"
        class="w-full rounded-lg border bg-white px-3.5 py-2.5 pr-28 font-mono text-sm tracking-wider text-slate-900 shadow-sm transition focus:outline-none focus:ring-2"
        [class.border-slate-300]="status() === 'empty'"
        [class.focus:border-gov-600]="status() === 'empty'"
        [class.focus:ring-gov-100]="status() === 'empty'"
        [class.border-emerald-500]="status() === 'valid'"
        [class.focus:border-emerald-600]="status() === 'valid'"
        [class.focus:ring-emerald-100]="status() === 'valid'"
        [class.border-rose-400]="status() === 'invalid'"
        [class.focus:border-rose-500]="status() === 'invalid'"
        [class.focus:ring-rose-100]="status() === 'invalid'"
      />

      <div class="pointer-events-none absolute right-2.5 flex items-center gap-1.5">
        @if (pending()) {
          <span class="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
            <svg class="h-3 w-3 animate-spin text-gov-600" viewBox="0 0 24 24" fill="none">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
            </svg>
            Check
          </span>
        } @else if (status() === 'valid') {
          <span class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
            <svg class="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clip-rule="evenodd" />
            </svg>
            Valid {{ mode().toUpperCase() }}
          </span>
        } @else if (status() === 'invalid' && touched()) {
          <span class="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20">
            Invalid
          </span>
        } @else {
          <span class="text-xs font-medium text-slate-400">
            {{ rawValue().length }}/{{ mode() === 'afm' ? 9 : 11 }}
          </span>
        }
      </div>
    </div>
  `,
})
export class GreekIdInputComponent implements ControlValueAccessor {
  readonly mode = input<'afm' | 'amka'>('afm');
  readonly placeholder = input<string>('');
  readonly pending = input<boolean>(false);

  readonly rawValue = signal('');
  readonly disabled = signal(false);
  readonly touched = signal(false);

  private onChange: (val: string) => void = () => {};
  private onTouched: () => void = () => {};

  status(): 'empty' | 'valid' | 'invalid' {
    const val = this.rawValue();
    if (!val) return 'empty';
    const result = this.mode() === 'afm' ? validateAfm(val) : validateAmka(val);
    return result.valid ? 'valid' : 'invalid';
  }

  writeValue(value: string | null): void {
    const digits = (value ?? '').replace(/\D/g, '');
    this.rawValue.set(digits);
  }

  registerOnChange(fn: (val: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  onInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const maxLen = this.mode() === 'afm' ? 9 : 11;
    const digits = inputEl.value.replace(/\D/g, '').slice(0, maxLen);
    inputEl.value = digits;
    this.rawValue.set(digits);
    this.onChange(digits);
  }

  onBlur(): void {
    this.touched.set(true);
    this.onTouched();
  }
}
