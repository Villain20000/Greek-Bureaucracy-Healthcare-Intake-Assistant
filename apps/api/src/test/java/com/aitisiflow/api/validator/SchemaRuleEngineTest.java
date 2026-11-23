package com.aitisiflow.api.validator;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class SchemaRuleEngineTest {

    private final SchemaRuleEngine engine = new SchemaRuleEngine();

    @Test
    void validateSubmission_skipsHiddenConditionalFieldsAndValidatesVisibleOnes() {
        Map<String, Object> schema = Map.of(
                "steps", List.of(
                        Map.of(
                                "id", "step1",
                                "fields", List.of(
                                        Map.of("key", "afm", "label", "AFM", "type", "afm", "required", true),
                                        Map.of("key", "wasSelfEmployed", "label", "Self Employed", "type", "checkbox"),
                                        Map.of(
                                                "key", "businessAfm",
                                                "label", "Business AFM",
                                                "type", "afm",
                                                "showIf", Map.of("field", "wasSelfEmployed", "operator", "truthy"),
                                                "requiredIf", Map.of("field", "wasSelfEmployed", "operator", "truthy")
                                        )
                                )
                        )
                )
        );

        // Hidden businessAfm should NOT fail validation
        Map<String, String> okErrors = engine.validateSubmission(schema, Map.of(
                "afm", "090000045",
                "wasSelfEmployed", false
        ));
        assertTrue(okErrors.isEmpty());

        // Visible & required businessAfm MUST fail when missing
        Map<String, String> missingErrors = engine.validateSubmission(schema, Map.of(
                "afm", "090000045",
                "wasSelfEmployed", true
        ));
        assertTrue(missingErrors.containsKey("businessAfm"));
    }
}
