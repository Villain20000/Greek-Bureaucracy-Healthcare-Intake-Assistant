package com.aitisiflow.api.validator;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class GreekValidatorsTest {

    @Test
    void validateAfm_acceptsValidAndRejectsInvalid() {
        assertTrue(GreekValidators.validateAfm("090000045").valid());
        assertTrue(GreekValidators.validateAfm("123456783").valid());
        assertEquals("090000045", GreekValidators.validateAfm("090-000-045").normalized());

        assertFalse(GreekValidators.validateAfm("000000000").valid());
        assertFalse(GreekValidators.validateAfm("090000046").valid());
        assertFalse(GreekValidators.validateAfm("12345").valid());
    }

    @Test
    void validateAmka_acceptsValidAndRejectsInvalidDateOrLuhn() {
        assertTrue(GreekValidators.validateAmka("15048500126").valid());
        assertTrue(GreekValidators.validateAmka("29020000013").valid());

        assertFalse(GreekValidators.validateAmka("30028500120").valid());
        assertFalse(GreekValidators.validateAmka("15048500127").valid());
        assertFalse(GreekValidators.validateAmka("00000000000").valid());
    }

    @Test
    void validateGreekPhone_normalizesAndValidates() {
        var mobile = GreekValidators.validateGreekPhone("6944 123 456");
        assertTrue(mobile.valid());
        assertEquals("+306944123456", mobile.normalized());

        var landline = GreekValidators.validateGreekPhone("+30 210 1234567");
        assertTrue(landline.valid());
        assertEquals("+302101234567", landline.normalized());

        assertFalse(GreekValidators.validateGreekPhone("5944123456").valid());
    }
}
