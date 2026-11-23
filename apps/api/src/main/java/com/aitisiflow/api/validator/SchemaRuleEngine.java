package com.aitisiflow.api.validator;

import org.springframework.stereotype.Component;

import java.util.*;

@Component
public class SchemaRuleEngine {

    @SuppressWarnings("unchecked")
    public boolean evaluateCondition(Map<String, Object> rule, Map<String, Object> formValues) {
        if (rule == null || rule.isEmpty()) {
            return true;
        }

        if (rule.containsKey("all") || rule.containsKey("any")) {
            boolean allPass = true;
            if (rule.get("all") instanceof List<?> allList) {
                for (Object item : allList) {
                    if (item instanceof Map<?, ?> subRule) {
                        if (!evaluateCondition((Map<String, Object>) subRule, formValues)) {
                            allPass = false;
                            break;
                        }
                    }
                }
            }
            boolean anyPass = true;
            if (rule.get("any") instanceof List<?> anyList) {
                anyPass = false;
                for (Object item : anyList) {
                    if (item instanceof Map<?, ?> subRule) {
                        if (evaluateCondition((Map<String, Object>) subRule, formValues)) {
                            anyPass = true;
                            break;
                        }
                    }
                }
            }
            return allPass && anyPass;
        }

        String field = Objects.toString(rule.get("field"), "");
        String operator = Objects.toString(rule.get("operator"), "");
        Object expected = rule.get("value");
        Object actual = getValueByPath(formValues, field);

        return switch (operator) {
            case "eq" -> Objects.equals(actual, expected);
            case "neq" -> !Objects.equals(actual, expected);
            case "in" -> expected instanceof List<?> list && actual != null && list.contains(String.valueOf(actual));
            case "truthy" -> isTruthy(actual);
            case "notTruthy" -> !isTruthy(actual);
            case "minLength" -> {
                int minLen = expected instanceof Number n ? n.intValue() : 1;
                if (actual instanceof List<?> list) {
                    yield list.size() >= minLen;
                }
                if (actual instanceof String s) {
                    yield s.trim().length() >= minLen;
                }
                yield false;
            }
            default -> false;
        };
    }

    @SuppressWarnings("unchecked")
    public List<Map<String, Object>> evaluateDocumentChecklist(
            Map<String, Object> schema, Map<String, Object> formValues) {
        List<Map<String, Object>> result = new ArrayList<>();
        Object docRulesObj = schema.get("documentRules");
        if (!(docRulesObj instanceof List<?> docRules)) {
            return result;
        }
        for (Object ruleObj : docRules) {
            if (!(ruleObj instanceof Map<?, ?> ruleMapRaw)) continue;
            Map<String, Object> ruleMap = (Map<String, Object>) ruleMapRaw;
            Map<String, Object> requiredWhen = ruleMap.get("requiredWhen") instanceof Map<?, ?> m
                    ? (Map<String, Object>) m
                    : null;
            if (evaluateCondition(requiredWhen, formValues)) {
                Map<String, Object> doc = new LinkedHashMap<>();
                doc.put("id", ruleMap.get("id"));
                doc.put("title", ruleMap.get("title"));
                doc.put("titleEl", ruleMap.get("titleEl"));
                if (ruleMap.get("description") != null) {
                    doc.put("description", ruleMap.get("description"));
                }
                result.add(doc);
            }
        }
        return result;
    }

    @SuppressWarnings("unchecked")
    public Map<String, String> validateSubmission(Map<String, Object> schema, Map<String, Object> formValues) {
        Map<String, String> errors = new LinkedHashMap<>();
        Object stepsObj = schema.get("steps");
        if (!(stepsObj instanceof List<?> steps)) {
            return errors;
        }

        for (Object stepObj : steps) {
            if (!(stepObj instanceof Map<?, ?> stepRaw)) continue;
            Map<String, Object> step = (Map<String, Object>) stepRaw;
            Map<String, Object> stepShowIf = step.get("showIf") instanceof Map<?, ?> m ? (Map<String, Object>) m : null;
            if (!evaluateCondition(stepShowIf, formValues)) {
                continue;
            }

            if (!(step.get("fields") instanceof List<?> fields)) continue;
            for (Object fieldObj : fields) {
                if (!(fieldObj instanceof Map<?, ?> fieldRaw)) continue;
                validateField((Map<String, Object>) fieldRaw, formValues, formValues, "", errors);
            }
        }

        return errors;
    }

    @SuppressWarnings("unchecked")
    private void validateField(
            Map<String, Object> field,
            Map<String, Object> rootValues,
            Map<String, Object> currentScopeValues,
            String keyPrefix,
            Map<String, String> errors) {

        String key = Objects.toString(field.get("key"), "");
        String fullKey = keyPrefix.isEmpty() ? key : keyPrefix + "." + key;
        String label = Objects.toString(field.get("label"), key);
        String type = Objects.toString(field.get("type"), "text");

        Map<String, Object> showIf = field.get("showIf") instanceof Map<?, ?> m ? (Map<String, Object>) m : null;
        if (!evaluateCondition(showIf, rootValues)) {
            return;
        }

        boolean required = Boolean.TRUE.equals(field.get("required"));
        if (!required && field.get("requiredIf") instanceof Map<?, ?> reqIf) {
            required = evaluateCondition((Map<String, Object>) reqIf, rootValues);
        }

        Object value = currentScopeValues.get(key);

        if ("repeatable".equals(type)) {
            List<?> items = value instanceof List<?> l ? l : List.of();
            int minItems = field.get("minItems") instanceof Number n ? n.intValue() : (required ? 1 : 0);
            if (items.size() < minItems) {
                errors.put(fullKey, label + " requires at least " + minItems + " entry(ies).");
                return;
            }
            if (field.get("fields") instanceof List<?> subFields) {
                for (int i = 0; i < items.size(); i++) {
                    if (items.get(i) instanceof Map<?, ?> itemMap) {
                        for (Object subFieldObj : subFields) {
                            if (subFieldObj instanceof Map<?, ?> subField) {
                                validateField(
                                        (Map<String, Object>) subField,
                                        rootValues,
                                        (Map<String, Object>) itemMap,
                                        fullKey + "[" + i + "]",
                                        errors
                                );
                            }
                        }
                    }
                }
            }
            return;
        }

        boolean empty = isEmpty(value, type);
        if (required && empty) {
            errors.put(fullKey, label + " is required.");
            return;
        }

        if (empty) {
            return;
        }

        String strVal = String.valueOf(value).trim();
        switch (type) {
            case "afm" -> {
                var res = GreekValidators.validateAfm(strVal);
                if (!res.valid()) errors.put(fullKey, res.errorMessage());
            }
            case "amka" -> {
                var res = GreekValidators.validateAmka(strVal);
                if (!res.valid()) errors.put(fullKey, res.errorMessage());
            }
            case "phone" -> {
                var res = GreekValidators.validateGreekPhone(strVal);
                if (!res.valid()) errors.put(fullKey, res.errorMessage());
            }
            case "email" -> {
                if (!strVal.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
                    errors.put(fullKey, "Enter a valid email address.");
                }
            }
            default -> {}
        }
    }

    private boolean isEmpty(Object value, String type) {
        if (value == null) return true;
        if ("checkbox".equals(type)) {
            return !Boolean.TRUE.equals(value);
        }
        if (value instanceof String s) {
            return s.trim().isEmpty();
        }
        if (value instanceof List<?> l) {
            return l.isEmpty();
        }
        return false;
    }

    private boolean isTruthy(Object val) {
        if (val == null) return false;
        if (val instanceof Boolean b) return b;
        if (val instanceof List<?> l) return !l.isEmpty();
        if (val instanceof String s) return !s.trim().isEmpty();
        if (val instanceof Number n) return n.doubleValue() != 0;
        return true;
    }

    private Object getValueByPath(Map<String, Object> data, String path) {
        if (data == null || path == null || path.isEmpty()) return null;
        if (data.containsKey(path)) return data.get(path);
        String[] parts = path.split("\\.");
        Object current = data;
        for (String part : parts) {
            if (!(current instanceof Map<?, ?> map)) return null;
            current = map.get(part);
        }
        return current;
    }
}
