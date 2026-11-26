package com.aitisiflow.api.controller;

import com.aitisiflow.api.dto.ApiDtos.*;
import com.aitisiflow.api.entity.ApplicationStatus;
import com.aitisiflow.api.entity.TriagePriority;
import com.aitisiflow.api.security.AuthenticatedUser;
import com.aitisiflow.api.service.ApplicationService;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/applications")
public class ApplicationController {

    private final ApplicationService applicationService;

    public ApplicationController(ApplicationService applicationService) {
        this.applicationService = applicationService;
    }

    @GetMapping
    public List<ApplicationDto> list(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) ApplicationStatus status) {
        return applicationService.listForUser(user, status);
    }

    @GetMapping("/paged")
    public PageResponse<ApplicationDto> listPaged(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) ApplicationStatus status,
            @RequestParam(required = false) TriagePriority priority,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "false") boolean assignedToMe,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return applicationService.listPaged(user, status, priority, q, assignedToMe, page, size);
    }

    @GetMapping("/check-duplicate")
    public DuplicateCheckResponse checkDuplicate(
            @RequestParam String templateSlug,
            @RequestParam(required = false) String afm,
            @RequestParam(required = false) String amka,
            @RequestParam(required = false) UUID excludeId) {
        return applicationService.checkDuplicate(templateSlug, afm, amka, excludeId);
    }

    @GetMapping("/{id}")
    public ApplicationDto getById(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return applicationService.getById(id, user);
    }

    @GetMapping("/{id}/pii")
    public PiiRevealDto revealPii(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return applicationService.revealPii(id, user);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('CITIZEN', 'CLINIC_STAFF', 'SYSTEM_ADMIN')")
    public ApplicationDto createDraft(
            @Valid @RequestBody CreateApplicationRequest req,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return applicationService.createDraft(req, user);
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasAnyRole('CITIZEN', 'CLINIC_STAFF', 'SYSTEM_ADMIN')")
    public ApplicationDto updateDraft(
            @PathVariable UUID id,
            @RequestBody UpdateApplicationRequest req,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return applicationService.updateDraft(id, req, user);
    }

    @PostMapping("/{id}/submit")
    @PreAuthorize("hasAnyRole('CITIZEN', 'CLINIC_STAFF', 'SYSTEM_ADMIN')")
    public ApplicationDto submit(
            @PathVariable UUID id,
            @RequestBody(required = false) UpdateApplicationRequest req,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return applicationService.submit(id, req, user);
    }

    @PostMapping("/{id}/claim")
    @PreAuthorize("hasAnyRole('DYPA_OFFICER', 'CLINIC_STAFF', 'SYSTEM_ADMIN')")
    public ApplicationDto claim(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser officer) {
        return applicationService.claim(id, officer);
    }

    @PatchMapping("/{id}/dypa-review")
    @PreAuthorize("hasRole('DYPA_OFFICER')")
    public ApplicationDto dypaReview(
            @PathVariable UUID id,
            @Valid @RequestBody DypaReviewRequest req,
            @AuthenticationPrincipal AuthenticatedUser officer) {
        return applicationService.dypaReview(id, req, officer);
    }

    @PatchMapping("/{id}/clinic-triage")
    @PreAuthorize("hasRole('CLINIC_STAFF')")
    public ApplicationDto clinicTriage(
            @PathVariable UUID id,
            @Valid @RequestBody ClinicTriageRequest req,
            @AuthenticationPrincipal AuthenticatedUser staff) {
        return applicationService.clinicTriage(id, req, staff);
    }

    @PostMapping("/dypa-batch-approve")
    @PreAuthorize("hasRole('DYPA_OFFICER')")
    public List<ApplicationDto> dypaBatchApprove(
            @Valid @RequestBody BatchApproveRequest req,
            @AuthenticationPrincipal AuthenticatedUser officer) {
        return applicationService.dypaBatchApprove(req, officer);
    }

    @PatchMapping("/{id}/vitals")
    @PreAuthorize("hasRole('CLINIC_STAFF')")
    public ApplicationDto recordVitals(
            @PathVariable UUID id,
            @RequestBody VitalsRequest req,
            @AuthenticationPrincipal AuthenticatedUser staff) {
        return applicationService.recordVitals(id, req, staff);
    }

    @GetMapping("/{id}/comments")
    public List<ApplicationCommentDto> listComments(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return applicationService.listComments(id, user);
    }

    @PostMapping("/{id}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    public ApplicationCommentDto addComment(
            @PathVariable UUID id,
            @Valid @RequestBody CreateCommentRequest req,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return applicationService.addComment(id, req, user);
    }

    @GetMapping("/{id}/documents")
    public List<ApplicationDocumentDto> listDocuments(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return applicationService.listDocuments(id, user);
    }

    @PostMapping(value = "/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('CITIZEN', 'CLINIC_STAFF', 'SYSTEM_ADMIN')")
    public ApplicationDocumentDto uploadDocument(
            @PathVariable UUID id,
            @RequestParam(defaultValue = "general") String docKey,
            @RequestPart("file") MultipartFile file,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return applicationService.uploadDocument(id, docKey, file, user);
    }

    @GetMapping("/{id}/documents/{docId}/download")
    public ResponseEntity<Resource> downloadDocument(
            @PathVariable UUID id,
            @PathVariable UUID docId,
            @AuthenticationPrincipal AuthenticatedUser user) {
        ApplicationService.DocumentDownload dl = applicationService.downloadDocument(id, docId, user);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(dl.metadata().getContentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + dl.metadata().getFileName() + "\"")
                .body(dl.resource());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('CITIZEN', 'CLINIC_STAFF', 'SYSTEM_ADMIN')")
    public void deleteDraft(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        applicationService.deleteDraft(id, user);
    }
}
