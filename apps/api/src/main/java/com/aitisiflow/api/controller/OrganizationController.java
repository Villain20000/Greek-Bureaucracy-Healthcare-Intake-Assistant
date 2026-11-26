package com.aitisiflow.api.controller;

import com.aitisiflow.api.dto.ApiDtos.OrganizationDto;
import com.aitisiflow.api.repository.OrganizationRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/organizations")
public class OrganizationController {

    private final OrganizationRepository organizationRepository;

    public OrganizationController(OrganizationRepository organizationRepository) {
        this.organizationRepository = organizationRepository;
    }

    @GetMapping
    public List<OrganizationDto> listActive() {
        return organizationRepository.findByIsActiveTrueOrderByNameAsc()
                .stream()
                .map(OrganizationDto::from)
                .toList();
    }
}
