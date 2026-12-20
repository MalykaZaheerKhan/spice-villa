// client/src/utils/validators.js
export const PHONE_11_REGEX = /^\d{11}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidPhone11(value) {
  return PHONE_11_REGEX.test(String(value ?? '').trim());
}

export function isValidEmail(value) {
  return EMAIL_REGEX.test(String(value ?? '').trim());
}

export const PHONE_ERROR_MSG =
  'Phone number must be exactly 11 numeric digits (numbers only, no spaces or dashes).';
