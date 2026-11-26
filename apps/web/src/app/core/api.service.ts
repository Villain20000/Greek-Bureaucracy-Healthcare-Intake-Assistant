import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import type {
  AdminStatsDto,
  ApplicationCommentDto,
  ApplicationDocumentDto,
  ApplicationDto,
  ApplicationStatus,
  AuditLogDto,
  AuditVerificationDto,
  DuplicateCheckResult,
  FormTemplateDto,
  FormTemplateSchema,
  NotificationDto,
  OrganizationDto,
  OrganizationType,
  PageResponse,
  PiiRevealDto,
  TemplateCategory,
  TriagePriority,
  UserProfile,
  UserRole,
  UserStatus,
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

  getApplicationsPaged(opts: {
    status?: ApplicationStatus;
    priority?: TriagePriority;
    q?: string;
    assignedToMe?: boolean;
    page?: number;
    size?: number;
  }) {
    let params = new HttpParams();
    if (opts.status) params = params.set('status', opts.status);
    if (opts.priority) params = params.set('priority', opts.priority);
    if (opts.q) params = params.set('q', opts.q);
    if (opts.assignedToMe) params = params.set('assignedToMe', 'true');
    if (opts.page !== undefined) params = params.set('page', String(opts.page));
    if (opts.size !== undefined) params = params.set('size', String(opts.size));
    return this.http.get<PageResponse<ApplicationDto>>('/api/applications/paged', { params });
  }

  getApplication(id: string) {
    return this.http.get<ApplicationDto>(`/api/applications/${id}`);
  }

  revealPii(id: string) {
    return this.http.get<PiiRevealDto>(`/api/applications/${id}/pii`);
  }

  claimApplication(id: string) {
    return this.http.post<ApplicationDto>(`/api/applications/${id}/claim`, {});
  }

  getComments(applicationId: string) {
    return this.http.get<ApplicationCommentDto[]>(`/api/applications/${applicationId}/comments`);
  }

  addComment(applicationId: string, body: string, internalOnly = false) {
    return this.http.post<ApplicationCommentDto>(`/api/applications/${applicationId}/comments`, {
      body,
      internalOnly,
    });
  }

  getDocuments(applicationId: string) {
    return this.http.get<ApplicationDocumentDto[]>(`/api/applications/${applicationId}/documents`);
  }

  uploadDocument(applicationId: string, docKey: string, file: File) {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<ApplicationDocumentDto>(`/api/applications/${applicationId}/documents`, form, {
      params: new HttpParams().set('docKey', docKey),
    });
  }

  downloadDocumentUrl(applicationId: string, docId: string): string {
    return `/api/applications/${applicationId}/documents/${docId}/download`;
  }

  // Organizations & Notifications
  getOrganizations() {
    return this.http.get<OrganizationDto[]>('/api/organizations');
  }

  getNotifications() {
    return this.http.get<NotificationDto[]>('/api/notifications');
  }

  getUnreadNotificationCount() {
    return this.http.get<{ count: number }>('/api/notifications/unread-count');
  }

  markNotificationRead(id: string) {
    return this.http.patch<void>(`/api/notifications/${id}/read`, {});
  }

  exportMyData() {
    return this.http.get<Record<string, unknown>>('/api/auth/me/export');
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

  updateUserStatus(id: string, status: UserStatus) {
    return this.http.patch<UserProfile>(`/api/admin/users/${id}/status`, { status });
  }

  updateUserOrganization(id: string, organizationId: string | null) {
    return this.http.patch<UserProfile>(`/api/admin/users/${id}/organization`, { organizationId });
  }

  getAdminOrganizations() {
    return this.http.get<OrganizationDto[]>('/api/admin/organizations');
  }

  createAdminOrganization(payload: { code: string; name: string; nameEl: string; type: OrganizationType }) {
    return this.http.post<OrganizationDto>('/api/admin/organizations', payload);
  }

  getAuditLogs() {
    return this.http.get<AuditLogDto[]>('/api/admin/audit-logs');
  }

  verifyAuditChain() {
    return this.http.get<AuditVerificationDto>('/api/admin/audit-logs/verify');
  }

  getAdminStats() {
    return this.http.get<AdminStatsDto>('/api/admin/stats');
  }
}
