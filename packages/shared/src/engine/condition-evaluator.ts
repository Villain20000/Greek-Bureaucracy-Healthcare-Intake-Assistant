import type {
  CompoundCondition,
  ConditionRule,
  DocumentRequirementRule,
  FormFieldSchema,
  RequiredDocumentItem,
  SimpleCondition,
} from '../types/schema.js';

function isCompoundCondition(rule: ConditionRule): rule is CompoundCondition {
  return 'all' in rule || 'any' in rule;
}

function getValueByPath(data: Record<string, unknown>, path: string): unknown {
  if (path in data) {
    return data[path];
  }
  const parts = path.split('.');
  let current: unknown = data;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function isTruthyValue(val: unknown): boolean {
  if (Array.isArray(val)) {
    return val.length > 0;
  }
  if (typeof val === 'string') {
    return val.trim().length > 0;
  }
  return Boolean(val);
}

function evaluateSimpleCondition(
  rule: SimpleCondition,
  formValues: Record<string, unknown>,
): boolean {
  const actual = getValueByPath(formValues, rule.field);

  switch (rule.operator) {
    case 'eq':
      return actual === rule.value;
    case 'neq':
      return actual !== rule.value;
    case 'in':
      return Array.isArray(rule.value) && rule.value.includes(String(actual ?? ''));
    case 'truthy':
      return isTruthyValue(actual);
    case 'notTruthy':
      return !isTruthyValue(actual);
    case 'minLength': {
      const minLen = typeof rule.value === 'number' ? rule.value : 1;
      if (Array.isArray(actual)) return actual.length >= minLen;
      if (typeof actual === 'string') return actual.trim().length >= minLen;
      return false;
    }
    default:
      return false;
  }
}

export function evaluateCondition(
  rule: ConditionRule | undefined,
  formValues: Record<string, unknown>,
): boolean {
  if (!rule) return true;

  if (isCompoundCondition(rule)) {
    const allPass = rule.all ? rule.all.every((r) => evaluateCondition(r, formValues)) : true;
    const anyPass = rule.any ? rule.any.some((r) => evaluateCondition(r, formValues)) : true;
    return allPass && anyPass;
  }

  return evaluateSimpleCondition(rule, formValues);
}

export function isFieldVisible(
  field: FormFieldSchema,
  formValues: Record<string, unknown>,
): boolean {
  return evaluateCondition(field.showIf, formValues);
}

export function isFieldRequired(
  field: FormFieldSchema,
  formValues: Record<string, unknown>,
): boolean {
  if (!isFieldVisible(field, formValues)) {
    return false;
  }
  if (field.required) {
    return true;
  }
  if (field.requiredIf) {
    return evaluateCondition(field.requiredIf, formValues);
  }
  return false;
}

export function evaluateDocumentChecklist(
  rules: DocumentRequirementRule[],
  formValues: Record<string, unknown>,
): RequiredDocumentItem[] {
  return rules
    .filter((rule) => evaluateCondition(rule.requiredWhen, formValues))
    .map((rule) => ({
      id: rule.id,
      title: rule.title,
      titleEl: rule.titleEl,
      description: rule.description,
    }));
}
