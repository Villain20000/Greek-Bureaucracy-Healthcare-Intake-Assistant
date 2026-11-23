export interface GreekValidationResult {
  valid: boolean;
  normalized: string;
  errorCode?: string;
  errorMessage?: string;
}

/**
 * Strips whitespace, dashes, and common separators.
 */
export function normalizeDigits(value: string | null | undefined): string {
  if (!value) return '';
  return value.replace(/[\s\-().]/g, '');
}

/**
 * Validates a Greek AFM (Αριθμός Φορολογικού Μητρώου - 9 digits, weighted modulo-11 checksum).
 * Weights for digits 0..7 are 2^8, 2^7, ..., 2^1 (256, 128, 64, 32, 16, 8, 4, 2).
 * Check digit = (sum % 11) % 10. All-zero AFM is invalid.
 */
export function validateAfm(raw: string | null | undefined): GreekValidationResult {
  const normalized = normalizeDigits(raw);
  if (!/^\d{9}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      errorCode: 'AFM_FORMAT',
      errorMessage: 'AFM must consist of exactly 9 digits.',
    };
  }

  if (normalized === '000000000') {
    return {
      valid: false,
      normalized,
      errorCode: 'AFM_ALL_ZERO',
      errorMessage: 'AFM cannot be all zeros.',
    };
  }

  let sum = 0;
  for (let i = 0; i < 8; i++) {
    const digit = Number(normalized.charAt(i));
    sum += digit * (1 << (8 - i));
  }

  const checkDigit = (sum % 11) % 10;
  const lastDigit = Number(normalized.charAt(8));

  if (checkDigit !== lastDigit) {
    return {
      valid: false,
      normalized,
      errorCode: 'AFM_CHECKSUM',
      errorMessage: 'Invalid AFM checksum.',
    };
  }

  return { valid: true, normalized };
}

/**
 * Validates a Greek AMKA (Αριθμός Μητρώου Κοινωνικής Ασφάλισης - 11 digits):
 * - First 6 digits must form a valid calendar date DDMMYY
 * - All 11 digits must pass the Luhn checksum
 */
export function validateAmka(raw: string | null | undefined): GreekValidationResult {
  const normalized = normalizeDigits(raw);
  if (!/^\d{11}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      errorCode: 'AMKA_FORMAT',
      errorMessage: 'AMKA must consist of exactly 11 digits.',
    };
  }

  if (normalized === '00000000000') {
    return {
      valid: false,
      normalized,
      errorCode: 'AMKA_ALL_ZERO',
      errorMessage: 'AMKA cannot be all zeros.',
    };
  }

  const day = Number(normalized.slice(0, 2));
  const month = Number(normalized.slice(2, 4));
  const yearTwoDigit = Number(normalized.slice(4, 6));

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return {
      valid: false,
      normalized,
      errorCode: 'AMKA_DATE',
      errorMessage: 'AMKA must begin with a valid birth date (DDMMYY).',
    };
  }

  // Check day against month length (use 2000 for 00 to allow Feb 29 on century leap years)
  const fullYear = yearTwoDigit <= 29 ? 2000 + yearTwoDigit : 1900 + yearTwoDigit;
  const maxDaysInMonth = new Date(fullYear, month, 0).getDate();
  if (day > maxDaysInMonth) {
    return {
      valid: false,
      normalized,
      errorCode: 'AMKA_DATE',
      errorMessage: 'AMKA birth date (DDMMYY) is not a valid calendar day.',
    };
  }

  // Luhn checksum over all 11 digits
  let luhnSum = 0;
  let shouldDouble = false;
  for (let i = normalized.length - 1; i >= 0; i--) {
    let digit = Number(normalized.charAt(i));
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    luhnSum += digit;
    shouldDouble = !shouldDouble;
  }

  if (luhnSum % 10 !== 0) {
    return {
      valid: false,
      normalized,
      errorCode: 'AMKA_LUHN',
      errorMessage: 'Invalid AMKA Luhn check digit.',
    };
  }

  return { valid: true, normalized };
}

/**
 * Validates Greek landline (2XXXXXXXXX) and mobile (69XXXXXXXX) phone numbers,
 * with optional +30 or 0030 country prefix.
 */
export function validateGreekPhone(raw: string | null | undefined): GreekValidationResult {
  let normalized = (raw ?? '').replace(/[\s\-().]/g, '');
  if (normalized.startsWith('+30')) {
    normalized = normalized.slice(3);
  } else if (normalized.startsWith('0030')) {
    normalized = normalized.slice(4);
  }

  if (!/^(69\d{8}|2\d{9})$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      errorCode: 'GREEK_PHONE_FORMAT',
      errorMessage: 'Enter a valid Greek mobile (69XXXXXXXX) or landline (2XXXXXXXXX) number.',
    };
  }

  return { valid: true, normalized: `+30${normalized}` };
}
