package com.aitisiflow.api.seed;

import com.aitisiflow.api.entity.*;
import com.aitisiflow.api.repository.ApplicationRepository;
import com.aitisiflow.api.repository.FormTemplateRepository;
import com.aitisiflow.api.repository.OrganizationRepository;
import com.aitisiflow.api.repository.ProtocolSequenceRepository;
import com.aitisiflow.api.repository.UserRepository;
import com.aitisiflow.api.validator.SchemaRuleEngine;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Component
public class DataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final FormTemplateRepository templateRepository;
    private final ApplicationRepository applicationRepository;
    private final ProtocolSequenceRepository sequenceRepository;
    private final OrganizationRepository organizationRepository;
    private final PasswordEncoder passwordEncoder;
    private final ObjectMapper objectMapper;
    private final SchemaRuleEngine ruleEngine;

    public DataSeeder(
            UserRepository userRepository,
            FormTemplateRepository templateRepository,
            ApplicationRepository applicationRepository,
            ProtocolSequenceRepository sequenceRepository,
            OrganizationRepository organizationRepository,
            PasswordEncoder passwordEncoder,
            ObjectMapper objectMapper,
            SchemaRuleEngine ruleEngine) {
        this.userRepository = userRepository;
        this.templateRepository = templateRepository;
        this.applicationRepository = applicationRepository;
        this.sequenceRepository = sequenceRepository;
        this.organizationRepository = organizationRepository;
        this.passwordEncoder = passwordEncoder;
        this.objectMapper = objectMapper;
        this.ruleEngine = ruleEngine;
    }

    @Override
    public void run(String... args) throws Exception {
        OrganizationEntity platformOrg = seedOrg("PLATFORM-HQ", "AitisiFlow Platform Governance", "Διοίκηση Πλατφόρμας AitisiFlow", OrganizationType.PLATFORM);
        OrganizationEntity dypaOrg = seedOrg("DYPA-ATH", "DYPA Athens Regional Directorate", "Περιφερειακή Διεύθυνση ΔΥΠΑ Αθηνών", OrganizationType.PUBLIC_SECTOR);
        OrganizationEntity clinicOrg = seedOrg("CLINIC-EVG", "Evangelismos Outpatient Clinic", "Εξωτερικά Ιατρεία Ευαγγελισμός", OrganizationType.HEALTHCARE);

        UserEntity citizen = seedUser(
                "citizen@aitisiflow.gr", "Eleni Papadopoulou", UserRole.CITIZEN, "090000045", "15048500126", null);
        seedUser("dypa@aitisiflow.gr", "Georgios Nikolaou (DYPA)", UserRole.DYPA_OFFICER, null, null, dypaOrg.getId());
        seedUser("clinic@aitisiflow.gr", "Dr. Maria Konstantinou", UserRole.CLINIC_STAFF, null, null, clinicOrg.getId());
        seedUser("architect@aitisiflow.gr", "Dimitris Vasileiou (Architect)", UserRole.SCHEMA_ARCHITECT, null, null, platformOrg.getId());
        seedUser("admin@aitisiflow.gr", "Sofia Karagianni (Admin)", UserRole.SYSTEM_ADMIN, null, null, platformOrg.getId());

        FormTemplateEntity dypaTemplate = seedTemplate(
                "dypa-employment-subsidy",
                "DYPA Employment Subsidy Application",
                "Αίτηση Επιδότησης Απασχόλησης ΔΥΠΑ",
                TemplateCategory.PUBLIC_SECTOR,
                "Official application for Greek Public Employment Service (DYPA) new-hire & unemployment subsidy program with conditional self-employment and household rules.",
                dypaSchemaJson()
        );

        FormTemplateEntity clinicTemplate = seedTemplate(
                "healthcare-patient-intake",
                "Healthcare Clinic Patient Intake",
                "Δελτίο Εισαγωγής Ασθενούς Κλινικής",
                TemplateCategory.HEALTHCARE,
                "Comprehensive Greek clinic patient intake covering AMKA identity, EOPYY/Private insurance, conditional allergy alerts, medications, emergency contacts, and GDPR consent.",
                healthcareSchemaJson()
        );

        if (applicationRepository.count() == 0) {
            seedSampleApplications(citizen, dypaTemplate, clinicTemplate, dypaOrg.getId(), clinicOrg.getId());
        }
    }

    private OrganizationEntity seedOrg(String code, String name, String nameEl, OrganizationType type) {
        return organizationRepository.findByCode(code).orElseGet(() -> {
            OrganizationEntity org = new OrganizationEntity();
            org.setId(UUID.randomUUID());
            org.setCode(code);
            org.setName(name);
            org.setNameEl(nameEl);
            org.setType(type);
            org.setActive(true);
            return organizationRepository.save(org);
        });
    }

    private UserEntity seedUser(String email, String fullName, UserRole role, String afm, String amka, UUID orgId) {
        return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
            UserEntity u = new UserEntity();
            u.setId(UUID.randomUUID());
            u.setEmail(email);
            u.setPasswordHash(passwordEncoder.encode("AitisiFlow2026!"));
            u.setFullName(fullName);
            u.setRole(role);
            u.setStatus(UserStatus.ACTIVE);
            u.setAfm(afm);
            u.setAmka(amka);
            u.setOrganizationId(orgId);
            return userRepository.save(u);
        });
    }

    private FormTemplateEntity seedTemplate(
            String slug, String title, String titleEl, TemplateCategory category, String description, String schemaJson)
            throws Exception {
        Optional<FormTemplateEntity> existing = templateRepository.findBySlug(slug);
        if (existing.isPresent()) {
            return existing.get();
        }
        Map<String, Object> schema = objectMapper.readValue(schemaJson, new TypeReference<>() {});
        FormTemplateEntity t = new FormTemplateEntity();
        t.setId(UUID.randomUUID());
        t.setSlug(slug);
        t.setTitle(title);
        t.setTitleEl(titleEl);
        t.setCategory(category);
        t.setDescription(description);
        t.setVersion(1);
        t.setSchema(schema);
        t.setActive(true);
        return templateRepository.save(t);
    }

    private void seedSampleApplications(
            UserEntity citizen, FormTemplateEntity dypaTemplate, FormTemplateEntity clinicTemplate,
            UUID dypaOrgId, UUID clinicOrgId) {
        sequenceRepository.save(new ProtocolSequenceEntity(2026, 2));

        Map<String, Object> dypaData = new LinkedHashMap<>();
        dypaData.put("fullName", "Nikolaos Georgiadis");
        dypaData.put("fatherName", "Ioannis");
        dypaData.put("afm", "123456783");
        dypaData.put("amka", "29020000013");
        dypaData.put("birthDate", "2000-02-29");
        dypaData.put("phone", "+306944123456");
        dypaData.put("email", "n.georgiadis@example.gr");
        dypaData.put("maritalStatus", "MARRIED");
        dypaData.put("dypaCardNumber", "DYPA-2026-88412");
        dypaData.put("unemploymentMonths", 8);
        dypaData.put("lastEmployer", "Aegean Logistics SA");
        dypaData.put("wasSelfEmployed", false);
        dypaData.put("spouseFullName", "Anna Georgiadi");
        dypaData.put("dependents", List.of(
                Map.of("fullName", "Petros Georgiadis", "relationship", "CHILD", "birthYear", 2022)
        ));

        ApplicationEntity dypaApp = new ApplicationEntity();
        dypaApp.setId(UUID.randomUUID());
        dypaApp.setProtocolNumber("GR-2026-00001");
        dypaApp.setTemplate(dypaTemplate);
        dypaApp.setUserId(citizen.getId());
        dypaApp.setOrganizationId(dypaOrgId);
        dypaApp.setStatus(ApplicationStatus.SUBMITTED);
        dypaApp.setApplicantName("Nikolaos Georgiadis");
        dypaApp.setAfm("123456783");
        dypaApp.setAmka("29020000013");
        dypaApp.setFormData(dypaData);
        dypaApp.setRequiredDocs(ruleEngine.evaluateDocumentChecklist(dypaTemplate.getSchema(), dypaData));
        dypaApp.setSubmittedAt(Instant.now().minusSeconds(3600));
        dypaApp.setSlaDueAt(Instant.now().plus(47, ChronoUnit.HOURS));
        applicationRepository.save(dypaApp);

        Map<String, Object> clinicData = new LinkedHashMap<>();
        clinicData.put("fullName", "Eleni Papadopoulou");
        clinicData.put("amka", "15048500126");
        clinicData.put("birthDate", "1985-04-15");
        clinicData.put("gender", "FEMALE");
        clinicData.put("phone", "+306977654321");
        clinicData.put("email", "citizen@aitisiflow.gr");
        clinicData.put("address", "Leof. Kifisias 114, Athens");
        clinicData.put("insuranceType", "EOPYY");
        clinicData.put("eopyyCapacity", "INSURED_DIRECT");
        clinicData.put("hasAllergies", true);
        clinicData.put("allergyDetails", "Penicillin (severe rash), Latex");
        clinicData.put("allergySeverity", "SEVERE");
        clinicData.put("medications", List.of(
                Map.of("name", "Levothyroxine", "dosage", "50mcg", "frequency", "Once daily (morning)")
        ));
        clinicData.put("emergencyContacts", List.of(
                Map.of("name", "Kostas Papadopoulos", "relationship", "Spouse", "phone", "+306944998877")
        ));
        clinicData.put("gdprConsent", true);

        ApplicationEntity clinicApp = new ApplicationEntity();
        clinicApp.setId(UUID.randomUUID());
        clinicApp.setProtocolNumber("GR-2026-00002");
        clinicApp.setTemplate(clinicTemplate);
        clinicApp.setUserId(citizen.getId());
        clinicApp.setOrganizationId(clinicOrgId);
        clinicApp.setStatus(ApplicationStatus.SUBMITTED);
        clinicApp.setTriagePriority(TriagePriority.PRIORITY);
        clinicApp.setApplicantName("Eleni Papadopoulou");
        clinicApp.setAmka("15048500126");
        clinicApp.setFormData(clinicData);
        clinicApp.setRequiredDocs(ruleEngine.evaluateDocumentChecklist(clinicTemplate.getSchema(), clinicData));
        clinicApp.setSubmittedAt(Instant.now().minusSeconds(1800));
        clinicApp.setSlaDueAt(Instant.now().plus(3, ChronoUnit.HOURS));
        applicationRepository.save(clinicApp);
    }

    private String dypaSchemaJson() {
        return """
        {
          "steps": [
            {
              "id": "personal-info",
              "title": "Personal Identity & Tax Info",
              "titleEl": "Στοιχεία Ταυτότητας & ΑΦΜ",
              "description": "Enter your official Greek tax (AFM), social security (AMKA), and contact details.",
              "fields": [
                { "key": "fullName", "label": "Full Name", "labelEl": "Ονοματεπώνυμο", "type": "text", "required": true, "placeholder": "e.g. Eleni Papadopoulou", "colSpan": 1 },
                { "key": "fatherName", "label": "Father's Name", "labelEl": "Πατρώνυμο", "type": "text", "required": true, "colSpan": 1 },
                { "key": "afm", "label": "AFM (Tax ID)", "labelEl": "ΑΦΜ (9 ψηφία)", "type": "afm", "required": true, "helpText": "9-digit Greek Tax Identification Number", "colSpan": 1 },
                { "key": "amka", "label": "AMKA (Social Security)", "labelEl": "ΑΜΚΑ (11 ψηφία)", "type": "amka", "required": true, "helpText": "11-digit Greek Social Security Number", "colSpan": 1 },
                { "key": "birthDate", "label": "Date of Birth", "labelEl": "Ημερομηνία Γέννησης", "type": "date", "required": true, "colSpan": 1 },
                { "key": "phone", "label": "Greek Phone", "labelEl": "Τηλέφωνο Επικοινωνίας", "type": "phone", "required": true, "placeholder": "+30 69XXXXXXXX", "colSpan": 1 },
                { "key": "email", "label": "Email Address", "labelEl": "Email", "type": "email", "required": true, "colSpan": 1 },
                {
                  "key": "maritalStatus",
                  "label": "Marital Status",
                  "labelEl": "Οικογενειακή Κατάσταση",
                  "type": "select",
                  "required": true,
                  "colSpan": 1,
                  "options": [
                    { "label": "Single (Άγαμος/η)", "value": "SINGLE" },
                    { "label": "Married (Έγγαμος/η)", "value": "MARRIED" },
                    { "label": "Civil Partnership (Σύμφωνο Συμβίωσης)", "value": "CIVIL_PARTNERSHIP" },
                    { "label": "Divorced / Widowed (Διαζευγμένος/Χήρος)", "value": "OTHER" }
                  ]
                }
              ]
            },
            {
              "id": "unemployment-history",
              "title": "Unemployment & Work History",
              "titleEl": "Ιστορικό Ανεργίας & Απασχόλησης",
              "description": "Provide your DYPA unemployment card and any prior self-employment history.",
              "fields": [
                { "key": "dypaCardNumber", "label": "DYPA Unemployment Card No.", "labelEl": "Αριθμός Κάρτας Ανεργίας ΔΥΠΑ", "type": "text", "required": true, "placeholder": "e.g. DYPA-2026-10293", "colSpan": 1 },
                { "key": "unemploymentMonths", "label": "Months Registered Unemployed", "labelEl": "Μήνες Συνεχούς Ανεργίας", "type": "number", "required": true, "min": 1, "max": 120, "colSpan": 1 },
                { "key": "lastEmployer", "label": "Last Employer Name", "labelEl": "Τελευταίος Εργοδότης", "type": "text", "required": true, "colSpan": 2 },
                { "key": "wasSelfEmployed", "label": "I was previously self-employed (Ελεύθερος Επαγγελματίας)", "labelEl": "Προηγούμενη Ατομική Επιχείρηση", "type": "checkbox", "colSpan": 2 },
                {
                  "key": "businessAfm",
                  "label": "Business AFM (if different)",
                  "labelEl": "ΑΦΜ Επιχείρησης",
                  "type": "afm",
                  "colSpan": 1,
                  "showIf": { "field": "wasSelfEmployed", "operator": "truthy" },
                  "requiredIf": { "field": "wasSelfEmployed", "operator": "truthy" }
                },
                {
                  "key": "cessationDate",
                  "label": "Business Cessation Date (Διακοπή Εργασιών)",
                  "labelEl": "Ημερομηνία Διακοπής",
                  "type": "date",
                  "colSpan": 1,
                  "showIf": { "field": "wasSelfEmployed", "operator": "truthy" },
                  "requiredIf": { "field": "wasSelfEmployed", "operator": "truthy" }
                },
                {
                  "key": "kadCode",
                  "label": "Primary KAD Code (ΚΑΔ)",
                  "labelEl": "Κύριος ΚΑΔ",
                  "type": "text",
                  "placeholder": "e.g. 62.01",
                  "colSpan": 2,
                  "showIf": { "field": "wasSelfEmployed", "operator": "truthy" }
                }
              ]
            },
            {
              "id": "household-dependents",
              "title": "Household & Dependents",
              "titleEl": "Οικογενειακή Μερίδα & Προστατευόμενα Μέλη",
              "description": "Add spouse details (if applicable) and any dependent children or family members.",
              "fields": [
                {
                  "key": "spouseFullName",
                  "label": "Spouse Full Name",
                  "labelEl": "Ονοματεπώνυμο Συζύγου",
                  "type": "text",
                  "colSpan": 2,
                  "showIf": { "field": "maritalStatus", "operator": "in", "value": ["MARRIED", "CIVIL_PARTNERSHIP"] },
                  "requiredIf": { "field": "maritalStatus", "operator": "in", "value": ["MARRIED", "CIVIL_PARTNERSHIP"] }
                },
                {
                  "key": "dependents",
                  "label": "Dependent Family Members",
                  "labelEl": "Προστατευόμενα Μέλη",
                  "type": "repeatable",
                  "itemLabel": "Dependent",
                  "minItems": 0,
                  "maxItems": 8,
                  "colSpan": 2,
                  "fields": [
                    { "key": "fullName", "label": "Dependent Full Name", "type": "text", "required": true, "colSpan": 1 },
                    {
                      "key": "relationship",
                      "label": "Relationship",
                      "type": "select",
                      "required": true,
                      "colSpan": 1,
                      "options": [
                        { "label": "Child (Τέκνο)", "value": "CHILD" },
                        { "label": "Dependent Parent", "value": "PARENT" },
                        { "label": "Other Dependent", "value": "OTHER" }
                      ]
                    },
                    { "key": "birthYear", "label": "Birth Year", "type": "number", "required": true, "min": 1920, "max": 2026, "colSpan": 1 }
                  ]
                }
              ]
            }
          ],
          "documentRules": [
            {
              "id": "id-card",
              "title": "Greek National ID or Passport",
              "titleEl": "Δελτίο Αστυνομικής Ταυτότητας ή Διαβατήριο",
              "description": "Valid government-issued photo identification"
            },
            {
              "id": "dypa-card",
              "title": "Active DYPA Unemployment Card Printout",
              "titleEl": "Βεβαίωση Χρόνου Ανεργίας ΔΥΠΑ",
              "description": "Issued via gov.gr or DYPA portal"
            },
            {
              "id": "iban-proof",
              "title": "Greek Bank IBAN Certificate",
              "titleEl": "Βεβαίωση IBAN Τραπεζικού Λογαριασμού",
              "description": "Applicant must be primary account holder"
            },
            {
              "id": "tax-cessation",
              "title": "AADE Business Cessation Certificate (Διακοπή Εργασιών)",
              "titleEl": "Βεβαίωση Διακοπής Εργασιών ΑΑΔΕ",
              "description": "Required due to prior self-employment",
              "requiredWhen": { "field": "wasSelfEmployed", "operator": "truthy" }
            },
            {
              "id": "marital-cert",
              "title": "Certificate of Marital Status",
              "titleEl": "Πιστοποιητικό Οικογενειακής Κατάστασης",
              "description": "Required for married / civil partnership applicants",
              "requiredWhen": { "field": "maritalStatus", "operator": "in", "value": ["MARRIED", "CIVIL_PARTNERSHIP"] }
            },
            {
              "id": "dependents-cert",
              "title": "Dependents Birth / Custody Certificates",
              "titleEl": "Πιστοποιητικό Γέννησης / Προστατευόμενων Τέκνων",
              "description": "Required when declaring one or more dependents",
              "requiredWhen": { "field": "dependents", "operator": "minLength", "value": 1 }
            }
          ]
        }
        """;
    }

    private String healthcareSchemaJson() {
        return """
        {
          "steps": [
            {
              "id": "patient-identity",
              "title": "Patient Identity",
              "titleEl": "Στοιχεία Ασθενούς",
              "description": "Verify your AMKA social security number and contact information.",
              "fields": [
                { "key": "fullName", "label": "Patient Full Name", "labelEl": "Ονοματεπώνυμο Ασθενούς", "type": "text", "required": true, "colSpan": 1 },
                { "key": "amka", "label": "AMKA (11 digits)", "labelEl": "ΑΜΚΑ", "type": "amka", "required": true, "colSpan": 1 },
                { "key": "birthDate", "label": "Date of Birth", "labelEl": "Ημερομηνία Γέννησης", "type": "date", "required": true, "colSpan": 1 },
                {
                  "key": "gender",
                  "label": "Biological Sex",
                  "labelEl": "Φύλο",
                  "type": "select",
                  "required": true,
                  "colSpan": 1,
                  "options": [
                    { "label": "Female (Θήλυ)", "value": "FEMALE" },
                    { "label": "Male (Άρρεν)", "value": "MALE" },
                    { "label": "Other / Prefer not to say", "value": "OTHER" }
                  ]
                },
                { "key": "phone", "label": "Mobile / Phone", "labelEl": "Τηλέφωνο", "type": "phone", "required": true, "colSpan": 1 },
                { "key": "email", "label": "Email", "labelEl": "Email", "type": "email", "required": true, "colSpan": 1 },
                { "key": "address", "label": "Home Address", "labelEl": "Διεύθυνση Κατοικίας", "type": "text", "required": true, "colSpan": 2 }
              ]
            },
            {
              "id": "insurance-coverage",
              "title": "Insurance & Coverage",
              "titleEl": "Ασφαλιστική Κάλυψη",
              "description": "Select your primary Greek public (EOPYY) or private health insurance.",
              "fields": [
                {
                  "key": "insuranceType",
                  "label": "Insurance Type",
                  "labelEl": "Φορέας Ασφάλισης",
                  "type": "radio",
                  "required": true,
                  "colSpan": 2,
                  "options": [
                    { "label": "EOPYY Public Insurance (ΕΟΠΥΥ)", "value": "EOPYY" },
                    { "label": "Private Insurance (Ιδιωτική Ασφάλεια)", "value": "PRIVATE" },
                    { "label": "Uninsured / Self-Pay (Ανασφάλιστος)", "value": "UNINSURED" }
                  ]
                },
                {
                  "key": "eopyyCapacity",
                  "label": "EOPYY Capacity",
                  "labelEl": "Ιδιότητα ΕΟΠΥΥ",
                  "type": "select",
                  "colSpan": 2,
                  "showIf": { "field": "insuranceType", "operator": "eq", "value": "EOPYY" },
                  "requiredIf": { "field": "insuranceType", "operator": "eq", "value": "EOPYY" },
                  "options": [
                    { "label": "Direct Insured (Άμεσα Ασφαλισμένος)", "value": "INSURED_DIRECT" },
                    { "label": "Indirect / Family Member (Έμμεσα Ασφαλισμένος)", "value": "INSURED_INDIRECT" },
                    { "label": "Pensioner (Συνταξιούχος)", "value": "PENSIONER" }
                  ]
                },
                {
                  "key": "privateInsurerName",
                  "label": "Private Insurer Company",
                  "labelEl": "Ασφαλιστική Εταιρεία",
                  "type": "text",
                  "colSpan": 1,
                  "showIf": { "field": "insuranceType", "operator": "eq", "value": "PRIVATE" },
                  "requiredIf": { "field": "insuranceType", "operator": "eq", "value": "PRIVATE" }
                },
                {
                  "key": "policyNumber",
                  "label": "Policy Number",
                  "labelEl": "Αριθμός Συμβολαίου",
                  "type": "text",
                  "colSpan": 1,
                  "showIf": { "field": "insuranceType", "operator": "eq", "value": "PRIVATE" },
                  "requiredIf": { "field": "insuranceType", "operator": "eq", "value": "PRIVATE" }
                }
              ]
            },
            {
              "id": "medical-history",
              "title": "Allergies & Current Medications",
              "titleEl": "Αλλεργίες & Φαρμακευτική Αγωγή",
              "description": "Critical clinical safety information for triage and prescribing.",
              "fields": [
                { "key": "hasAllergies", "label": "Patient has known drug, food, or latex allergies", "labelEl": "Γνωστές Αλλεργίες", "type": "checkbox", "colSpan": 2 },
                {
                  "key": "allergyDetails",
                  "label": "Allergy Details & Reactions",
                  "labelEl": "Περιγραφή Αλλεργιών",
                  "type": "textarea",
                  "placeholder": "e.g. Penicillin (anaphylaxis), Ibuprofen...",
                  "colSpan": 1,
                  "showIf": { "field": "hasAllergies", "operator": "truthy" },
                  "requiredIf": { "field": "hasAllergies", "operator": "truthy" }
                },
                {
                  "key": "allergySeverity",
                  "label": "Allergy Severity",
                  "labelEl": "Βαρύτητα Αλλεργίας",
                  "type": "select",
                  "colSpan": 1,
                  "showIf": { "field": "hasAllergies", "operator": "truthy" },
                  "requiredIf": { "field": "hasAllergies", "operator": "truthy" },
                  "options": [
                    { "label": "Mild", "value": "MILD" },
                    { "label": "Moderate", "value": "MODERATE" },
                    { "label": "Severe / Life-Threatening", "value": "SEVERE" }
                  ]
                },
                {
                  "key": "medications",
                  "label": "Current Medications",
                  "labelEl": "Τρέχουσα Φαρμακευτική Αγωγή",
                  "type": "repeatable",
                  "itemLabel": "Medication",
                  "minItems": 0,
                  "maxItems": 12,
                  "colSpan": 2,
                  "fields": [
                    { "key": "name", "label": "Medication Name", "type": "text", "required": true, "colSpan": 1 },
                    { "key": "dosage", "label": "Dosage", "type": "text", "required": true, "placeholder": "e.g. 500mg", "colSpan": 1 },
                    { "key": "frequency", "label": "Frequency", "type": "text", "required": true, "placeholder": "e.g. Twice daily", "colSpan": 1 }
                  ]
                }
              ]
            },
            {
              "id": "emergency-gdpr",
              "title": "Emergency Contacts & GDPR Consent",
              "titleEl": "Επαφές Έκτακτης Ανάγκης & Συναίνεση GDPR",
              "description": "At least one emergency contact and explicit GDPR medical data consent are required.",
              "fields": [
                {
                  "key": "emergencyContacts",
                  "label": "Emergency Contacts",
                  "labelEl": "Επαφές Έκτακτης Ανάγκης",
                  "type": "repeatable",
                  "itemLabel": "Emergency Contact",
                  "required": true,
                  "minItems": 1,
                  "maxItems": 4,
                  "colSpan": 2,
                  "fields": [
                    { "key": "name", "label": "Contact Full Name", "type": "text", "required": true, "colSpan": 1 },
                    { "key": "relationship", "label": "Relationship", "type": "text", "required": true, "placeholder": "Spouse, Parent, Sibling", "colSpan": 1 },
                    { "key": "phone", "label": "Greek Phone", "type": "phone", "required": true, "colSpan": 1 }
                  ]
                },
                {
                  "key": "gdprConsent",
                  "label": "I consent to the processing of my medical and AMKA data under EU GDPR (2016/679) for clinical care.",
                  "labelEl": "Συναινώ στην επεξεργασία ιατρικών δεδομένων (GDPR)",
                  "type": "checkbox",
                  "required": true,
                  "colSpan": 2
                }
              ]
            }
          ],
          "documentRules": [
            {
              "id": "patient-id",
              "title": "Patient National ID / AMKA Card",
              "titleEl": "Ταυτότητα & Κάρτα ΑΜΚΑ",
              "description": "Required for patient identity verification at reception"
            },
            {
              "id": "eopyy-booklet",
              "title": "EOPYY Insurance Eligibility Printout",
              "titleEl": "Βεβαίωση Ασφαλιστικής Ικανότητας ΕΟΠΥΥ",
              "description": "Verified electronically via AMKA at check-in",
              "requiredWhen": { "field": "insuranceType", "operator": "eq", "value": "EOPYY" }
            },
            {
              "id": "private-policy",
              "title": "Private Health Insurance Policy Card",
              "titleEl": "Κάρτα Ιδιωτικής Ασφάλειας Υγείας",
              "description": "Required for direct clinic billing",
              "requiredWhen": { "field": "insuranceType", "operator": "eq", "value": "PRIVATE" }
            }
          ]
        }
        """;
    }
}
