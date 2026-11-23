import { Injectable, inject } from '@angular/core';
import {
  AbstractControl,
  AsyncValidatorFn,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import {
  type FormFieldSchema,
  type FormTemplateSchema,
  isFieldRequired,
  isFieldVisible,
} from '@aitisiflow/shared';
import { ApiService } from './api.service';
import {
  afmValidator,
  amkaValidator,
  duplicateGreekIdAsyncValidator,
  greekPhoneValidator,
} from './greek-angular-validators';

export interface DuplicateWarning {
  mode: 'afm' | 'amka';
  exists: boolean;
  id?: string;
  status?: string;
  protocolNumber?: string | null;
}

@Injectable({ providedIn: 'root' })
export class DynamicFormService {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApiService);

  buildForm(
    schema: FormTemplateSchema,
    initialData: Record<string, unknown>,
    options: {
      getTemplateSlug: () => string;
      getExcludeId: () => string | undefined;
      onDuplicate: (warning: DuplicateWarning) => void;
    },
  ): FormGroup {
    const controls: Record<string, AbstractControl> = {};

    for (const step of schema.steps) {
      for (const field of step.fields) {
        if (field.type === 'repeatable') {
          const initialItems = Array.isArray(initialData[field.key])
            ? (initialData[field.key] as Record<string, unknown>[])
            : [];
          const groups = initialItems.map((item) => this.buildRepeatableItemGroup(field, item));
          const arr = this.fb.array(groups, this.buildArrayValidators(field));
          controls[field.key] = arr;
        } else {
          controls[field.key] = this.buildFieldControl(field, initialData[field.key], options);
        }
      }
    }

    const form = this.fb.group(controls);
    this.reconcileConditions(schema, form);
    return form;
  }

  buildRepeatableItemGroup(
    field: FormFieldSchema,
    initialItem: Record<string, unknown> = {},
  ): FormGroup {
    const groupControls: Record<string, FormControl> = {};
    for (const subField of field.fields ?? []) {
      const val = initialItem[subField.key] ?? (subField.type === 'checkbox' ? false : '');
      groupControls[subField.key] = new FormControl(val, {
        nonNullable: subField.type === 'checkbox',
        validators: this.buildSyncValidators(subField, !!subField.required),
      });
    }
    return this.fb.group(groupControls);
  }

  /**
   * Evaluates showIf & requiredIf across all fields.
   * When a field becomes hidden, its value is cleared automatically.
   */
  reconcileConditions(schema: FormTemplateSchema, form: FormGroup): void {
    const rawValues = form.getRawValue() as Record<string, unknown>;

    for (const step of schema.steps) {
      for (const field of step.fields) {
        const control = form.get(field.key);
        if (!control) continue;

        const visible = isFieldVisible(field, rawValues);
        const required = isFieldRequired(field, rawValues);

        if (!visible) {
          if (control instanceof FormArray) {
            if (control.length > 0) {
              control.clear({ emitEvent: false });
            }
          } else {
            const emptyVal = field.type === 'checkbox' ? false : null;
            if (control.value !== emptyVal && control.value !== '' && control.value !== undefined) {
              control.reset(emptyVal, { emitEvent: false });
            }
          }
          control.clearValidators();
          control.updateValueAndValidity({ emitEvent: false });
        } else {
          if (control instanceof FormArray) {
            control.setValidators(this.buildArrayValidators(field, required));
          } else {
            control.setValidators(this.buildSyncValidators(field, required));
          }
          control.updateValueAndValidity({ emitEvent: false });
        }
      }
    }
  }

  isStepValid(schema: FormTemplateSchema, stepIndex: number, form: FormGroup): boolean {
    const step = schema.steps[stepIndex];
    if (!step) return true;
    const rawValues = form.getRawValue() as Record<string, unknown>;

    for (const field of step.fields) {
      if (!isFieldVisible(field, rawValues)) continue;
      const ctrl = form.get(field.key);
      if (ctrl && ctrl.invalid) {
        return false;
      }
    }
    return true;
  }

  markStepTouched(schema: FormTemplateSchema, stepIndex: number, form: FormGroup): void {
    const step = schema.steps[stepIndex];
    if (!step) return;
    for (const field of step.fields) {
      form.get(field.key)?.markAllAsTouched();
    }
  }

  private buildFieldControl(
    field: FormFieldSchema,
    initialValue: unknown,
    options: {
      getTemplateSlug: () => string;
      getExcludeId: () => string | undefined;
      onDuplicate: (warning: DuplicateWarning) => void;
    },
  ): FormControl {
    const defaultVal = field.type === 'checkbox' ? false : null;
    const val = initialValue !== undefined ? initialValue : defaultVal;

    const asyncValidators: AsyncValidatorFn[] = [];
    if (field.key === 'afm' && field.type === 'afm') {
      asyncValidators.push(
        duplicateGreekIdAsyncValidator(
          this.api,
          'afm',
          options.getTemplateSlug,
          options.getExcludeId,
          options.onDuplicate,
        ),
      );
    } else if (field.key === 'amka' && field.type === 'amka') {
      asyncValidators.push(
        duplicateGreekIdAsyncValidator(
          this.api,
          'amka',
          options.getTemplateSlug,
          options.getExcludeId,
          options.onDuplicate,
        ),
      );
    }

    return new FormControl(val, {
      validators: this.buildSyncValidators(field, !!field.required),
      asyncValidators,
    });
  }

  private buildSyncValidators(field: FormFieldSchema, required: boolean): ValidatorFn[] {
    const validators: ValidatorFn[] = [];
    if (required) {
      validators.push(field.type === 'checkbox' ? Validators.requiredTrue : Validators.required);
    }
    if (field.minLength) validators.push(Validators.minLength(field.minLength));
    if (field.maxLength) validators.push(Validators.maxLength(field.maxLength));
    if (field.min !== undefined) validators.push(Validators.min(field.min));
    if (field.max !== undefined) validators.push(Validators.max(field.max));

    switch (field.type) {
      case 'afm':
        validators.push(afmValidator());
        break;
      case 'amka':
        validators.push(amkaValidator());
        break;
      case 'phone':
        validators.push(greekPhoneValidator());
        break;
      case 'email':
        validators.push(Validators.email);
        break;
    }
    return validators;
  }

  private buildArrayValidators(field: FormFieldSchema, required = !!field.required): ValidatorFn[] {
    const min = field.minItems ?? (required ? 1 : 0);
    if (min > 0) {
      return [
        (control: AbstractControl) => {
          const arr = control as FormArray;
          return arr.length >= min ? null : { minItems: { required: min, actual: arr.length } };
        },
      ];
    }
    return [];
  }
}
