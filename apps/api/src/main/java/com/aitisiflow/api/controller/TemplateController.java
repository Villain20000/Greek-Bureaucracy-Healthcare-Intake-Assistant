package com.aitisiflow.api.controller;

import com.aitisiflow.api.dto.ApiDtos.*;
import com.aitisiflow.api.entity.FormTemplateEntity;
import com.aitisiflow.api.exception.ApiException;
import com.aitisiflow.api.repository.FormTemplateRepository;
import com.aitisiflow.api.security.AuthenticatedUser;
import com.aitisiflow.api.service.AuditService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/templates")
public class TemplateController {

    private final FormTemplateRepository templateRepository;
    private final AuditService auditService;

    public TemplateController(FormTemplateRepository templateRepository, AuditService auditService) {
        this.templateRepository = templateRepository;
        this.auditService = auditService;
    }

    @GetMapping
    public List<FormTemplateDto> listActive() {
        return templateRepository.findByIsActiveTrueOrderByTitleAsc().stream()
                .map(FormTemplateDto::from)
                .toList();
    }

    @GetMapping("/all")
    @PreAuthorize("hasAnyRole('SCHEMA_ARCHITECT', 'SYSTEM_ADMIN')")
    public List<FormTemplateDto> listAll() {
        return templateRepository.findAllByOrderByUpdatedAtDesc().stream()
                .map(FormTemplateDto::from)
                .toList();
    }

    @GetMapping("/{slug}")
    public FormTemplateDto getBySlug(@PathVariable String slug) {
        FormTemplateEntity template = templateRepository.findBySlug(slug)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Template not found: " + slug));
        return FormTemplateDto.from(template);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('SCHEMA_ARCHITECT', 'SYSTEM_ADMIN')")
    public FormTemplateDto create(
            @Valid @RequestBody UpsertTemplateRequest req,
            @AuthenticationPrincipal AuthenticatedUser actor) {
        if (templateRepository.existsBySlug(req.slug().trim())) {
            throw new ApiException(HttpStatus.CONFLICT, "Template slug already exists: " + req.slug());
        }

        FormTemplateEntity entity = new FormTemplateEntity();
        entity.setId(UUID.randomUUID());
        entity.setSlug(req.slug().trim());
        entity.setTitle(req.title().trim());
        entity.setTitleEl(req.titleEl().trim());
        entity.setCategory(req.category());
        entity.setDescription(req.description().trim());
        entity.setSchema(req.schema());
        entity.setActive(req.isActive() == null || req.isActive());
        entity.setVersion(1);

        FormTemplateEntity saved = templateRepository.save(entity);
        auditService.record(
                actor,
                "TEMPLATE_CREATED",
                "FormTemplate",
                saved.getSlug(),
                Map.of("version", saved.getVersion(), "category", saved.getCategory().name())
        );
        return FormTemplateDto.from(saved);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('SCHEMA_ARCHITECT', 'SYSTEM_ADMIN')")
    public FormTemplateDto update(
            @PathVariable UUID id,
            @Valid @RequestBody UpsertTemplateRequest req,
            @AuthenticationPrincipal AuthenticatedUser actor) {
        FormTemplateEntity entity = templateRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Template not found."));

        entity.setTitle(req.title().trim());
        entity.setTitleEl(req.titleEl().trim());
        entity.setCategory(req.category());
        entity.setDescription(req.description().trim());
        entity.setSchema(req.schema());
        if (req.isActive() != null) {
            entity.setActive(req.isActive());
        }
        entity.setVersion(entity.getVersion() + 1);

        FormTemplateEntity saved = templateRepository.save(entity);
        auditService.record(
                actor,
                "TEMPLATE_UPDATED",
                "FormTemplate",
                saved.getSlug(),
                Map.of("version", saved.getVersion())
        );
        return FormTemplateDto.from(saved);
    }

    @PatchMapping("/{id}/toggle")
    @PreAuthorize("hasAnyRole('SCHEMA_ARCHITECT', 'SYSTEM_ADMIN')")
    public FormTemplateDto toggleActive(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser actor) {
        FormTemplateEntity entity = templateRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Template not found."));
        entity.setActive(!entity.isActive());
        FormTemplateEntity saved = templateRepository.save(entity);
        auditService.record(
                actor,
                "TEMPLATE_TOGGLED",
                "FormTemplate",
                saved.getSlug(),
                Map.of("isActive", saved.isActive())
        );
        return FormTemplateDto.from(saved);
    }

    @PostMapping("/{id}/clone")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('SCHEMA_ARCHITECT', 'SYSTEM_ADMIN')")
    public FormTemplateDto cloneTemplate(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser actor) {
        FormTemplateEntity source = templateRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Template not found."));

        String baseSlug = source.getSlug() + "-copy";
        String candidateSlug = baseSlug;
        int counter = 1;
        while (templateRepository.existsBySlug(candidateSlug)) {
            candidateSlug = baseSlug + "-" + (++counter);
        }

        FormTemplateEntity copy = new FormTemplateEntity();
        copy.setId(UUID.randomUUID());
        copy.setSlug(candidateSlug);
        copy.setTitle(source.getTitle() + " (Copy)");
        copy.setTitleEl(source.getTitleEl() + " (Αντίγραφο)");
        copy.setCategory(source.getCategory());
        copy.setDescription(source.getDescription());
        copy.setSchema(source.getSchema());
        copy.setActive(false);
        copy.setVersion(1);

        FormTemplateEntity saved = templateRepository.save(copy);
        auditService.record(
                actor,
                "TEMPLATE_CLONED",
                "FormTemplate",
                saved.getSlug(),
                Map.of("sourceSlug", source.getSlug())
        );
        return FormTemplateDto.from(saved);
    }
}
