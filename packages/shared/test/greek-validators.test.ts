import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateAfm, validateAmka, validateGreekPhone } from '../src/validators/greek-validators.js';

describe('validateAfm', () => {
  it('accepts valid 9-digit Greek AFMs', () => {
    assert.equal(validateAfm('090000045').valid, true);
    assert.equal(validateAfm('123456783').valid, true);
    assert.equal(validateAfm('090 000 045').normalized, '090000045');
  });

  it('rejects all-zero AFM and invalid checksums', () => {
    assert.equal(validateAfm('000000000').valid, false);
    assert.equal(validateAfm('090000046').valid, false);
    assert.equal(validateAfm('12345678').valid, false);
    assert.equal(validateAfm('12345678A').valid, false);
  });
});

describe('validateAmka', () => {
  it('accepts valid 11-digit AMKA with valid DDMMYY and Luhn', () => {
    assert.equal(validateAmka('15048500126').valid, true);
    assert.equal(validateAmka('29020000013').valid, true); // Leap year 2000
  });

  it('rejects invalid calendar dates (e.g. Feb 30 or month 13)', () => {
    assert.equal(validateAmka('30028500120').valid, false);
    assert.equal(validateAmka('15138500120').valid, false);
  });

  it('rejects invalid Luhn checksums and all-zeros', () => {
    assert.equal(validateAmka('15048500127').valid, false);
    assert.equal(validateAmka('00000000000').valid, false);
  });
});

describe('validateGreekPhone', () => {
  it('accepts Greek mobile and landline numbers with or without +30', () => {
    assert.deepEqual(validateGreekPhone('6944123456'), {
      valid: true,
      normalized: '+306944123456',
    });
    assert.deepEqual(validateGreekPhone('+30 210 123 4567'), {
      valid: true,
      normalized: '+302101234567',
    });
    assert.equal(validateGreekPhone('00306977123456').valid, true);
  });

  it('rejects invalid prefixes or lengths', () => {
    assert.equal(validateGreekPhone('5944123456').valid, false);
    assert.equal(validateGreekPhone('694412345').valid, false);
  });
});
