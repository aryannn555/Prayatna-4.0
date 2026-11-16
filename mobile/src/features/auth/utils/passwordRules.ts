/**
 * Password validation rules for Prayatna Companion onboarding.
 *
 * Rules:
 * 1. Minimum 8 characters
 * 2. At least one letter (a-z, A-Z)
 * 3. At least one number (0-9)
 * 4. Must differ from starting password
 */

export interface PasswordRuleStatus {
  minLength: boolean;
  hasLetter: boolean;
  hasNumber: boolean;
  differsFromStarting: boolean;
  allValid: boolean;
}

// Starting password known pattern / fallback check
export const DEFAULT_INITIAL_PASSWORDS = [
  'Prayatna2026!',
  'prayatna2026!',
  'prayatna',
  'prayatna2026',
];

export function checkPasswordRules(
  password: string,
  startingPassword?: string
): PasswordRuleStatus {
  const minLength = password.length >= 8;
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);

  let differsFromStarting = true;
  if (startingPassword && password === startingPassword) {
    differsFromStarting = false;
  }
  if (DEFAULT_INITIAL_PASSWORDS.includes(password.trim())) {
    differsFromStarting = false;
  }

  const allValid = minLength && hasLetter && hasNumber && differsFromStarting;

  return {
    minLength,
    hasLetter,
    hasNumber,
    differsFromStarting,
    allValid,
  };
}
