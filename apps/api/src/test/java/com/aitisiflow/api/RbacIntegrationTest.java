package com.aitisiflow.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RbacIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String loginAndGetToken(String email) throws Exception {
        String body = """
                {"email": "%s", "password": "AitisiFlow2026!"}
                """.formatted(email);
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("token").asText();
    }

    @Test
    void citizen_cannotAccessAdminOrTemplateStudio_butCanSubmitApplication() throws Exception {
        String citizenToken = loginAndGetToken("citizen@aitisiflow.gr");

        mockMvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + citizenToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/templates/all").header("Authorization", "Bearer " + citizenToken))
                .andExpect(status().isForbidden());

        // Create draft
        MvcResult draftRes = mockMvc.perform(post("/api/applications")
                        .header("Authorization", "Bearer " + citizenToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "templateSlug": "dypa-employment-subsidy",
                                  "formData": {
                                    "fullName": "Test Citizen",
                                    "fatherName": "Georgios",
                                    "afm": "090000045",
                                    "amka": "15048500126",
                                    "birthDate": "1985-04-15",
                                    "phone": "+306944123456",
                                    "email": "test@example.gr",
                                    "maritalStatus": "SINGLE",
                                    "dypaCardNumber": "DYPA-999",
                                    "unemploymentMonths": 6,
                                    "lastEmployer": "Acme Hellas",
                                    "wasSelfEmployed": false
                                  }
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andReturn();

        String appId = objectMapper.readTree(draftRes.getResponse().getContentAsString()).get("id").asText();

        // Submit draft -> generates protocol number
        mockMvc.perform(post("/api/applications/" + appId + "/submit")
                        .header("Authorization", "Bearer " + citizenToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUBMITTED"))
                .andExpect(jsonPath("$.protocolNumber").isNotEmpty());
    }

    @Test
    void dypaOfficerAndClinicStaff_haveStrictDomainIsolation() throws Exception {
        String dypaToken = loginAndGetToken("dypa@aitisiflow.gr");
        String clinicToken = loginAndGetToken("clinic@aitisiflow.gr");

        // DYPA officer sees PUBLIC_SECTOR only
        mockMvc.perform(get("/api/applications").header("Authorization", "Bearer " + dypaToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].templateCategory").value("PUBLIC_SECTOR"));

        // Clinic staff sees HEALTHCARE only
        mockMvc.perform(get("/api/applications").header("Authorization", "Bearer " + clinicToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].templateCategory").value("HEALTHCARE"));
    }

    @Test
    void schemaArchitectAndAdmin_enforceRoleBoundaries() throws Exception {
        String architectToken = loginAndGetToken("architect@aitisiflow.gr");
        String adminToken = loginAndGetToken("admin@aitisiflow.gr");

        // Architect can list all templates, but cannot access citizen applications or admin
        mockMvc.perform(get("/api/templates/all").header("Authorization", "Bearer " + architectToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/applications").header("Authorization", "Bearer " + architectToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/audit-logs").header("Authorization", "Bearer " + architectToken))
                .andExpect(status().isForbidden());

        // Admin can access audit logs & stats
        mockMvc.perform(get("/api/admin/audit-logs").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/stats").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUsers").value(5));
    }
}
