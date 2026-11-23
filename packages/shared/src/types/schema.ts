export type UserRole =
  | 'CITIZEN'
  | 'DYPA_OFFICER'
  | 'CLINIC_STAFF'
  | 'SCHEMA_ARCHITECT'
  | 'SYSTEM_ADMIN';

export type TemplateCategory = 'PUBLIC_SECTOR' | 'HEALTHCARE';

export type ApplicationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'NEEDS_CORRECTION'
  | 'APPROVED'
  | 'REJECTED'
  | 'CHECKED_IN';

export type TriagePriority = 'ROUTINE' | 'PRIORITY' | 'URGENT';

export type FieldType =
  | 'text'
  | 'number'
  | 'date'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'textarea'
  | 'afm'
  | 'amka'
  | 'phone'
  | 'email'
  | 'repeatable';

export interface SelectOption {
  label: string;
  labelEl?: string;
  value: string;
}

export type ConditionOperator = 'eq' | 'neq' | 'in' | 'truthy' | 'notTruthy' | 'minLength';

export interface SimpleCondition {
  field: string;
  operator: ConditionOperator;
  value?: string | number | boolean | string[];
}

export interface CompoundCondition {
  all?: ConditionRule[];
  any?: ConditionRule[];
}

export type ConditionRule = SimpleCondition | CompoundCondition;

export interface FormFieldSchema {
  key: string;
  label: string;
  labelEl?: string;
  type: FieldType;
  placeholder?: string;
  helpText?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  options?: SelectOption[];
  showIf?: ConditionRule;
  requiredIf?: ConditionRule;
  /** Used when type === 'repeatable' */
  itemLabel?: string;
  minItems?: number;
  maxItems?: number;
  fields?: FormFieldSchema[];
  /** Optional layout hint: 1 = full width, 2 = half width */
  colSpan?: 1 | 2;
}

export interface FormStepSchema {
  id: string;
  title: string;
  titleEl?: string;
  description?: string;
  showIf?: ConditionRule;
  fields: FormFieldSchema[];
}

export interface DocumentRequirementRule {
  id: string;
  title: string;
  titleEl: string;
  description?: string;
  requiredWhen?: ConditionRule;
}

export interface FormTemplateSchema {
  steps: FormStepSchema[];
  documentRules: DocumentRequirementRule[];
}

export interface FormTemplateDto {
  id: string;
  slug: string;
  title: string;
  titleEl: string;
  category: TemplateCategory;
  description: string;
  version: number;
  isActive: boolean;
  schema: FormTemplateSchema;
  createdAt: string;
  updatedAt: string;
}

export interface RequiredDocumentItem {
  id: string;
  title: string;
  titleEl: string;
  description?: string;
  verified?: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  afm?: string | null;
  amka?: string | null;
  createdAt?: string;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

export interface ApplicationDto {
  id: string;
  protocolNumber: string | null;
  templateId: string;
  templateSlug: string;
  templateTitle: string;
  templateCategory: TemplateCategory;
  userId: string | null;
  status: ApplicationStatus;
  triagePriority: TriagePriority | null;
  applicantName: string | null;
  afm: string | null;
  amka: string | null;
  formData: Record<string, unknown>;
  requiredDocs: RequiredDocumentItem[];
  verifiedDocs: Record<string, boolean>;
  reviewerNotes: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  templateSchema?: FormTemplateSchema;
}

export interface DuplicateCheckResult {
  exists: boolean;
  existingApplication?: {
    id: string;
    status: ApplicationStatus;
    protocolNumber: string | null;
    updatedAt: string;
  };
}

export interface AuditLogDto {
  id: string;
  actorId: string | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface AdminStatsDto {
  totalApplications: number;
  draftCount: number;
  submittedCount: number;
  underReviewCount: number;
  approvedCount: number;
  rejectedCount: number;
  checkedInCount: number;
  publicSectorCount: number;
  healthcareCount: number;
  totalUsers: number;
}
