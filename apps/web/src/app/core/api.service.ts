import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import type {
  AdminStatsDto,
  ApplicationDto,
  ApplicationStatus,
  AuditLogDto,
  DuplicateCheckResult,
  FormTemplateDto,
  FormTemplateSchema,
  TemplateCategory,
  TriagePriority,
  UserProfile,
  UserRole,
} from '@aitisiflow/shared';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  // Templates
  getActiveTemplates() {
    return this.http.get<FormTemplateDto[]>('/api/templates');
  }

  getAllTemplates() {
    return this.http.get<FormTemplateDto[]>('/api/templates/all');
  }

  getTemplateBySlug(slug: string) {
    return this.http.get<FormTemplateDto>(`/api/templates/${slug}`);
  }

  createTemplate(payload: {
    slug: string;
    title: string;
    titleEl: string;
    category: TemplateCategory;
    description: string;
    schema: FormTemplateSchema;
    isActive?: boolean;
  }) {
    return this.http.post<FormTemplateDto>('/api/templates', payload);
  }

  updateTemplate(
    id: string,
    payload: {
      slug: string;
      title: string;
      titleEl: string;
      category: TemplateCategory;
      description: string;
      schema: FormTemplateSchema;
      isActive?: boolean;
    },
  ) {
    return this.http.put<FormTemplateDto>(`/api/templates/${id}`, payload);
  }

  toggleTemplate(id: string) {
    return this.http.patch<FormTemplateDto>(`/api/templates/${id}/toggle`, {});
  }

  cloneTemplate(id: string) {
    return this.http.post<FormTemplateDto>(`/api/templates/${id}/clone`, {});
  }

  // Applications
  getApplications(status?: ApplicationStatus) {
    let params = new HttpParams();
    if (status) params = params.set('status', status);
    return this.http.get<ApplicationDto[]>('/api/applications', { params });
  }

  getApplication(id: string) {
    return this.http.get<ApplicationDto>(`/api/applications/${id}`);
  }

  createDraft(templateSlug: string, formData: Record<string, unknown> = {}) {
    return this.http.post<ApplicationDto>('/api/applications', { templateSlug, formData });
  }

  updateDraft(id: string, formData: Record<string, unknown>) {
    return this.http.patch<ApplicationDto>(`/api/applications/${id}`, { formData });
  }

  submitApplication(id: string, formData: Record<string, unknown>) {
    return this.http.post<ApplicationDto>(`/api/applications/${id}/submit`, { formData });
  }

  deleteDraft(id: string) {
    return this.http.delete<void>(`/api/applications/${id}`);
  }

  checkDuplicate(paramsObj: { templateSlug: string; afm?: string; amka?: string; excludeId?: string }) {
    let params = new HttpParams().set('templateSlug', paramsObj.templateSlug);
    if (paramsObj.afm) params = params.set('afm', paramsObj.afm);
    if (paramsObj.amka) params = params.set('amka', paramsObj.amka);
    if (paramsObj.excludeId) params = params.set('excludeId', paramsObj.excludeId);
    return this.http.get<DuplicateCheckResult>('/api/applications/check-duplicate', { params });
  }

  // DYPA Officer Review
  dypaReview(
    id: string,
    payload: { status: ApplicationStatus; reviewerNotes: string; verifiedDocs: Record<string, boolean> },
  ) {
    return this.http.patch<ApplicationDto>(`/api/applications/${id}/dypa-review`, payload);
  }

  // Clinic Staff Triage
  clinicTriage(
    id: string,
    payload: { triagePriority: TriagePriority; status?: ApplicationStatus; reviewerNotes?: string },
  ) {
    return this.http.patch<ApplicationDto>(`/api/applications/${id}/clinic-triage`, payload);
  }

  dypaBatchApprove(ids: string[], reviewerNotes?: string) {
    return this.http.post<ApplicationDto[]>('/api/applications/dypa-batch-approve', { ids, reviewerNotes });
  }

  recordVitals(
    id: string,
    payload: { bloodPressure?: string; heartRate?: number; temperatureC?: number; spo2?: number },
  ) {
    return this.http.patch<ApplicationDto>(`/api/applications/${id}/vitals`, payload);
  }

  // System Admin
  getAdminUsers() {
    return this.http.get<UserProfile[]>('/api/admin/users');
  }

  createAdminUser(payload: { email: string; password: string; fullName: string; role: UserRole }) {
    return this.http.post<UserProfile>('/api/admin/users', payload);
  }

  updateUserRole(id: string, role: UserRole) {
    return this.http.patch<UserProfile>(`/api/admin/users/${id}/role`, { role });
  }

  getAuditLogs() {
    return this.http.get<AuditLogDto[]>('/api/admin/audit-logs');
  }

  getAdminStats() {
    return this.http.get<AdminStatsDto>('/api/admin/stats');
  }
}
