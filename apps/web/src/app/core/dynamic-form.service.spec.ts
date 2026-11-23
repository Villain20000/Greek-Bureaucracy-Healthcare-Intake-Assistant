import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import type { FormTemplateSchema } from '@aitisiflow/shared';
import { DynamicFormService } from './dynamic-form.service';

describe('DynamicFormService', () => {
  let service: DynamicFormService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(DynamicFormService);
  });

  it('clears hidden conditional field values automatically when showIf becomes false', () => {
    const schema: FormTemplateSchema = {
      steps: [
        {
          id: 'step1',
          title: 'Step 1',
          fields: [
            { key: 'wasSelfEmployed', label: 'Self Employed', type: 'checkbox' },
            {
              key: 'businessAfm',
              label: 'Business AFM',
              type: 'afm',
              showIf: { field: 'wasSelfEmployed', operator: 'truthy' },
              requiredIf: { field: 'wasSelfEmployed', operator: 'truthy' },
            },
          ],
        },
      ],
      documentRules: [],
    };

    const form = service.buildForm(
      schema,
      { wasSelfEmployed: true, businessAfm: '090000045' },
      {
        getTemplateSlug: () => 'dypa-employment-subsidy',
        getExcludeId: () => undefined,
        onDuplicate: () => {},
      },
    );

    expect(form.get('businessAfm')?.value).toBe('090000045');

    // Uncheck wasSelfEmployed -> businessAfm becomes hidden and should be cleared
    form.get('wasSelfEmployed')?.setValue(false);
    service.reconcileConditions(schema, form);

    expect(form.get('businessAfm')?.value).toBeNull();
    expect(form.get('businessAfm')?.valid).toBeTrue();
  });
});
