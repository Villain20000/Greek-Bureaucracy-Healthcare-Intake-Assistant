package com.aitisiflow.api.validator;

import java.time.YearMonth;

public final class GreekValidators {

    private GreekValidators() {}

    public record ValidationResult(boolean valid, String normalized, String errorCode, String errorMessage) {
        public static ValidationResult ok(String normalized) {
            return new ValidationResult(true, normalized, null, null);
        }

        public static ValidationResult fail(String normalized, String code, String message) {
            return new ValidationResult(false, normalized, code, message);
        }
    }

    public static String normalizeDigits(String raw) {
        if (raw == null) return "";
        return raw.replaceAll("[\\s\\-().]", "");
    }

    public static ValidationResult validateAfm(String raw) {
        String normalized = normalizeDigits(raw);
        if (!normalized.matches("^\\d{9}$")) {
            return ValidationResult.fail(normalized, "AFM_FORMAT", "AFM must consist of exactly 9 digits.");
        }
        if ("000000000".equals(normalized)) {
            return ValidationResult.fail(normalized, "AFM_ALL_ZERO", "AFM cannot be all zeros.");
        }

        int sum = 0;
        for (int i = 0; i < 8; i++) {
            int digit = normalized.charAt(i) - '0';
            sum += digit * (1 << (8 - i));
        }
        int checkDigit = (sum % 11) % 10;
        int lastDigit = normalized.charAt(8) - '0';
        if (checkDigit != lastDigit) {
            return ValidationResult.fail(normalized, "AFM_CHECKSUM", "Invalid AFM checksum.");
        }
        return ValidationResult.ok(normalized);
    }

    public static ValidationResult validateAmka(String raw) {
        String normalized = normalizeDigits(raw);
        if (!normalized.matches("^\\d{11}$")) {
            return ValidationResult.fail(normalized, "AMKA_FORMAT", "AMKA must consist of exactly 11 digits.");
        }
        if ("00000000000".equals(normalized)) {
            return ValidationResult.fail(normalized, "AMKA_ALL_ZERO", "AMKA cannot be all zeros.");
        }

        int day = Integer.parseInt(normalized.substring(0, 2));
        int month = Integer.parseInt(normalized.substring(2, 4));
        int yearTwoDigit = Integer.parseInt(normalized.substring(4, 6));

        if (month < 1 || month > 12 || day < 1 || day > 31) {
            return ValidationResult.fail(normalized, "AMKA_DATE", "AMKA must begin with a valid birth date (DDMMYY).");
        }

        int fullYear = yearTwoDigit <= 29 ? 2000 + yearTwoDigit : 1900 + yearTwoDigit;
        int maxDays = YearMonth.of(fullYear, month).lengthOfMonth();
        if (day > maxDays) {
            return ValidationResult.fail(normalized, "AMKA_DATE", "AMKA birth date (DDMMYY) is not a valid calendar day.");
        }

        int luhnSum = 0;
        boolean shouldDouble = false;
        for (int i = normalized.length() - 1; i >= 0; i--) {
            int digit = normalized.charAt(i) - '0';
            if (shouldDouble) {
                digit *= 2;
                if (digit > 9) {
                    digit -= 9;
                }
            }
            luhnSum += digit;
            shouldDouble = !shouldDouble;
        }

        if (luhnSum % 10 != 0) {
            return ValidationResult.fail(normalized, "AMKA_LUHN", "Invalid AMKA Luhn check digit.");
        }

        return ValidationResult.ok(normalized);
    }

    public static ValidationResult validateGreekPhone(String raw) {
        String normalized = raw == null ? "" : raw.replaceAll("[\\s\\-().]", "");
        if (normalized.startsWith("+30")) {
            normalized = normalized.substring(3);
        } else if (normalized.startsWith("0030")) {
            normalized = normalized.substring(4);
        }

        if (!normalized.matches("^(69\\d{8}|2\\d{9})$")) {
            return ValidationResult.fail(
                    normalized,
                    "GREEK_PHONE_FORMAT",
                    "Enter a valid Greek mobile (69XXXXXXXX) or landline (2XXXXXXXXX) number."
            );
        }

        return ValidationResult.ok("+30" + normalized);
    }
}
