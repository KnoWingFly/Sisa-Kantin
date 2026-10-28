/** Same alphabet as the database generator: no 0/O/1/I. */
const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{8}$/;

/** Uppercases and removes spaces, dashes and anything else that is not a letter or digit. */
export function normalizePickupCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidPickupCode(code: string): boolean {
  return CODE_PATTERN.test(code);
}
