package com.aitisiflow.api.controller;

import com.aitisiflow.api.dto.ApiDtos.*;
import com.aitisiflow.api.entity.ApplicationStatus;
import com.aitisiflow.api.security.AuthenticatedUser;
import com.aitisiflow.api.service.ApplicationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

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

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('CITIZEN', 'CLINIC_STAFF', 'SYSTEM_ADMIN')")
    public void deleteDraft(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        applicationService.deleteDraft(id, user);
    }
}
