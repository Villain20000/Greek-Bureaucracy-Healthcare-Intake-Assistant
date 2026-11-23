import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateCondition,
  evaluateDocumentChecklist,
  isFieldRequired,
  isFieldVisible,
} from '../src/engine/condition-evaluator.js';
import type { DocumentRequirementRule, FormFieldSchema } from '../src/types/schema.js';

describe('condition-evaluator', () => {
  it('evaluates eq, neq, in, truthy, and compound rules', () => {
    const data = {
      maritalStatus: 'MARRIED',
      wasSelfEmployed: true,
      dependents: [{ fullName: 'Nikos' }],
    };

    assert.equal(
      evaluateCondition({ field: 'maritalStatus', operator: 'eq', value: 'MARRIED' }, data),
      true,
    );
    assert.equal(
      evaluateCondition({ field: 'maritalStatus', operator: 'in', value: ['MARRIED', 'CIVIL_PARTNERSHIP'] }, data),
      true,
    );
    assert.equal(
      evaluateCondition(
        {
          all: [
            { field: 'wasSelfEmployed', operator: 'truthy' },
            { field: 'dependents', operator: 'minLength', value: 1 },
          ],
        },
        data,
      ),
      true,
    );
  });

  it('evaluates field visibility and conditional requirement', () => {
    const field: FormFieldSchema = {
      key: 'spouseAfm',
      label: 'Spouse AFM',
      type: 'afm',
      showIf: { field: 'maritalStatus', operator: 'eq', value: 'MARRIED' },
      requiredIf: { field: 'maritalStatus', operator: 'eq', value: 'MARRIED' },
    };

    assert.equal(isFieldVisible(field, { maritalStatus: 'SINGLE' }), false);
    assert.equal(isFieldRequired(field, { maritalStatus: 'SINGLE' }), false);
    assert.equal(isFieldVisible(field, { maritalStatus: 'MARRIED' }), true);
    assert.equal(isFieldRequired(field, { maritalStatus: 'MARRIED' }), true);
  });

  it('dynamically updates document checklist based on form values', () => {
    const rules: DocumentRequirementRule[] = [
      {
        id: 'id-card',
        title: 'National ID / Passport',
        titleEl: 'Δελτίο Αστυνομικής Ταυτότητας',
      },
      {
        id: 'family-cert',
        title: 'Certificate of Marital Status',
        titleEl: 'Πιστοποιητικό Οικογενειακής Κατάστασης',
        requiredWhen: { field: 'maritalStatus', operator: 'eq', value: 'MARRIED' },
      },
      {
        id: 'dependents-cert',
        title: 'Dependents Birth Certificate',
        titleEl: 'Πιστοποιητικό Γέννησης Τέκνων',
        requiredWhen: { field: 'dependents', operator: 'minLength', value: 1 },
      },
    ];

    const singleDocs = evaluateDocumentChecklist(rules, { maritalStatus: 'SINGLE', dependents: [] });
    assert.deepEqual(
      singleDocs.map((d) => d.id),
      ['id-card'],
    );

    const marriedWithKidsDocs = evaluateDocumentChecklist(rules, {
      maritalStatus: 'MARRIED',
      dependents: [{ fullName: 'Maria' }],
    });
    assert.deepEqual(
      marriedWithKidsDocs.map((d) => d.id),
      ['id-card', 'family-cert', 'dependents-cert'],
    );
  });
});
