import { AbstractControl, AsyncValidatorFn, ValidationErrors, ValidatorFn } from '@angular/forms';
import { validateAfm, validateAmka, validateGreekPhone } from '@aitisiflow/shared';
import { catchError, map, of, switchMap, timer } from 'rxjs';
import type { ApiService } from './api.service';

export function afmValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const val = control.value;
    if (val === null || val === undefined || String(val).trim() === '') {
      return null;
    }
    const res = validateAfm(String(val));
    return res.valid ? null : { afm: res.errorMessage ?? 'Invalid AFM' };
  };
}

export function amkaValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const val = control.value;
    if (val === null || val === undefined || String(val).trim() === '') {
      return null;
    }
    const res = validateAmka(String(val));
    return res.valid ? null : { amka: res.errorMessage ?? 'Invalid AMKA' };
  };
}

export function greekPhoneValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const val = control.value;
    if (val === null || val === undefined || String(val).trim() === '') {
      return null;
    }
    const res = validateGreekPhone(String(val));
    return res.valid ? null : { greekPhone: res.errorMessage ?? 'Invalid Greek phone' };
  };
}

/**
 * Debounced (400ms) async validator that checks if an active application already exists
 * for the given AFM or AMKA. Returns a non-blocking warning metadata or sets a soft error.
 * We attach it as a non-blocking warning callback so testers can still submit or resume.
 */
export function duplicateGreekIdAsyncValidator(
  api: ApiService,
  mode: 'afm' | 'amka',
  getTemplateSlug: () => string,
  getExcludeId: () => string | undefined,
  onDuplicateDetected: (info: {
    mode: 'afm' | 'amka';
    exists: boolean;
    id?: string;
    status?: string;
    protocolNumber?: string | null;
  }) => void,
): AsyncValidatorFn {
  return (control: AbstractControl) => {
    const raw = String(control.value ?? '').trim();
    if (!raw) {
      onDuplicateDetected({ mode, exists: false });
      return of(null);
    }

    const isValidFormat = mode === 'afm' ? validateAfm(raw).valid : validateAmka(raw).valid;
    if (!isValidFormat) {
      onDuplicateDetected({ mode, exists: false });
      return of(null);
    }

    return timer(400).pipe(
      switchMap(() =>
        api.checkDuplicate({
          templateSlug: getTemplateSlug(),
          afm: mode === 'afm' ? raw : undefined,
          amka: mode === 'amka' ? raw : undefined,
          excludeId: getExcludeId(),
        }),
      ),
      map((res) => {
        if (res.exists && res.existingApplication) {
          onDuplicateDetected({
            mode,
            exists: true,
            id: res.existingApplication.id,
            status: res.existingApplication.status,
            protocolNumber: res.existingApplication.protocolNumber,
          });
        } else {
          onDuplicateDetected({ mode, exists: false });
        }
        return null; // Non-blocking warning banner
      }),
      catchError(() => {
        onDuplicateDetected({ mode, exists: false });
        return of(null);
      }),
    );
  };
}
