package com.aitisiflow.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class OrganizationAndGdprIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String login(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email": "%s", "password": "AitisiFlow2026!"}
                                """.formatted(email)))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    @Test
    void organizations_gdprExport_andNotifications_workEndToEnd() throws Exception {
        String adminToken = login("admin@aitisiflow.gr");
        String citizenToken = login("citizen@aitisiflow.gr");
        String dypaToken = login("dypa@aitisiflow.gr");

        // Admin creates a new tenant organization
        MvcResult orgRes = mockMvc.perform(post("/api/admin/organizations")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "code": "DYPA-THES",
                                  "name": "DYPA Thessaloniki Directorate",
                                  "nameEl": "Διεύθυνση ΔΥΠΑ Θεσσαλονίκης",
                                  "type": "PUBLIC_SECTOR"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value("DYPA-THES"))
                .andReturn();

        String newOrgId = objectMapper.readTree(orgRes.getResponse().getContentAsString()).get("id").asText();
        assertNotNullOrEmpty(newOrgId);

        // Public /api/organizations lists active organizations
        mockMvc.perform(get("/api/organizations").header("Authorization", "Bearer " + citizenToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(4))));

        // DYPA officer approves seeded DYPA application -> triggers citizen notification
        MvcResult listRes = mockMvc.perform(get("/api/applications")
                        .header("Authorization", "Bearer " + dypaToken))
                .andExpect(status().isOk())
                .andReturn();
        String dypaAppId = objectMapper.readTree(listRes.getResponse().getContentAsString()).get(0).get("id").asText();

        mockMvc.perform(patch("/api/applications/" + dypaAppId + "/dypa-review")
                        .header("Authorization", "Bearer " + dypaToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status": "APPROVED", "reviewerNotes": "All certificates verified."}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));

        // Citizen sees unread notification and marks it read
        MvcResult notifRes = mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + citizenToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(1))))
                .andReturn();
        String notifId = objectMapper.readTree(notifRes.getResponse().getContentAsString()).get(0).get("id").asText();

        mockMvc.perform(patch("/api/notifications/" + notifId + "/read")
                        .header("Authorization", "Bearer " + citizenToken))
                .andExpect(status().isNoContent());

        // Citizen exports GDPR data archive
        mockMvc.perform(get("/api/auth/me/export")
                        .header("Authorization", "Bearer " + citizenToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profile.email").value("citizen@aitisiflow.gr"))
                .andExpect(jsonPath("$.applications").isArray());
    }

    private static void assertNotNullOrEmpty(String value) {
        if (value == null || value.isBlank()) {
            throw new AssertionError("Expected non-empty value");
        }
    }
}
