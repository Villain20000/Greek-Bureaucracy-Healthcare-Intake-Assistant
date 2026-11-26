package com.aitisiflow.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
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
class EnterpriseFeaturesIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private JsonNode login(String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email": "%s", "password": "%s"}
                                """.formatted(email, password)))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString());
    }

    @Test
    void refreshTokenRotation_andReuseDetection_workAsExpected() throws Exception {
        JsonNode loginJson = login("citizen@aitisiflow.gr", "AitisiFlow2026!");
        String refresh1 = loginJson.get("refreshToken").asText();

        // Rotate once -> succeeds and returns new refreshToken
        MvcResult rotRes = mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"refreshToken": "%s"}
                                """.formatted(refresh1)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty())
                .andReturn();

        String refresh2 = objectMapper.readTree(rotRes.getResponse().getContentAsString())
                .get("refreshToken").asText();

        // Replay old refresh1 -> reuse detected -> 401 and revokes refresh2 as well
        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"refreshToken": "%s"}
                                """.formatted(refresh1)))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"refreshToken": "%s"}
                                """.formatted(refresh2)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void accountLockout_andAdminUnlock_workCorrectly() throws Exception {
        String adminToken = login("admin@aitisiflow.gr", "AitisiFlow2026!").get("token").asText();

        // Create a temporary user for lockout testing
        MvcResult createRes = mockMvc.perform(post("/api/admin/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "locktest@aitisiflow.gr",
                                  "password": "ValidPassword1!",
                                  "fullName": "Lock Test User",
                                  "role": "CITIZEN"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        String userId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asText();

        // 4 failed attempts -> 401
        for (int i = 0; i < 4; i++) {
            mockMvc.perform(post("/api/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"email": "locktest@aitisiflow.gr", "password": "WrongPassword"}
                                    """))
                    .andExpect(status().isUnauthorized());
        }

        // 5th failed attempt -> 423 Locked
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email": "locktest@aitisiflow.gr", "password": "WrongPassword"}
                                """))
                .andExpect(status().isLocked());

        // Admin unlocks user -> login succeeds
        mockMvc.perform(patch("/api/admin/users/" + userId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status": "ACTIVE"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"));

        login("locktest@aitisiflow.gr", "ValidPassword1!");
    }

    @Test
    void workflow_documents_comments_piiMasking_andAuditChainVerify() throws Exception {
        String citizenToken = login("citizen@aitisiflow.gr", "AitisiFlow2026!").get("token").asText();
        String dypaToken = login("dypa@aitisiflow.gr", "AitisiFlow2026!").get("token").asText();
        String adminToken = login("admin@aitisiflow.gr", "AitisiFlow2026!").get("token").asText();

        // Citizen creates draft & uploads a PDF document
        MvcResult draftRes = mockMvc.perform(post("/api/applications")
                        .header("Authorization", "Bearer " + citizenToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"templateSlug": "dypa-employment-subsidy", "formData": {"fullName": "Eleni Papadopoulou"}}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        String appId = objectMapper.readTree(draftRes.getResponse().getContentAsString()).get("id").asText();

        MockMultipartFile pdf = new MockMultipartFile(
                "file", "tax_clearance.pdf", "application/pdf", "PDF-BYTES".getBytes());
        mockMvc.perform(multipart("/api/applications/" + appId + "/documents")
                        .file(pdf)
                        .param("docKey", "id-doc")
                        .header("Authorization", "Bearer " + citizenToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.sha256Checksum").isNotEmpty());

        // DYPA officer views paged queue -> PII is masked
        MvcResult pagedRes = mockMvc.perform(get("/api/applications/paged?page=0&size=10")
                        .header("Authorization", "Bearer " + dypaToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(greaterThanOrEqualTo(1))))
                .andExpect(jsonPath("$.items[0].afm").value(startsWith("*****")))
                .andReturn();

        String seededDypaId = objectMapper.readTree(pagedRes.getResponse().getContentAsString())
                .get("items").get(0).get("id").asText();

        // DYPA officer claims application & posts internal + public comments
        mockMvc.perform(post("/api/applications/" + seededDypaId + "/claim")
                        .header("Authorization", "Bearer " + dypaToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UNDER_REVIEW"));

        mockMvc.perform(post("/api/applications/" + seededDypaId + "/comments")
                        .header("Authorization", "Bearer " + dypaToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"body": "Internal verification note", "internalOnly": true}
                                """))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/applications/" + seededDypaId + "/comments")
                        .header("Authorization", "Bearer " + dypaToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"body": "Please verify your IBAN", "internalOnly": false}
                                """))
                .andExpect(status().isCreated());

        // Citizen only sees non-internal comment
        mockMvc.perform(get("/api/applications/" + seededDypaId + "/comments")
                        .header("Authorization", "Bearer " + citizenToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].body").value("Please verify your IBAN"));

        // DYPA officer reveals PII -> logged in audit chain
        mockMvc.perform(get("/api/applications/" + seededDypaId + "/pii")
                        .header("Authorization", "Bearer " + dypaToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.afm").value("123456783"));

        // Admin verifies tamper-evident audit hash chain + health endpoint
        mockMvc.perform(get("/api/admin/audit-logs/verify")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(true));

        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk());
    }
}
