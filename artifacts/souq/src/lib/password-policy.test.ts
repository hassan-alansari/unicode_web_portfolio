import { describe, expect, it } from 'vitest';
import {
  getPasswordRequirements,
  getPasswordStrength,
  isPasswordValid,
  passwordsMatch,
} from '@/lib/password-policy';

describe('SOUQ password policy', () => {
  it('requires length, uppercase, lowercase, number, and special character', () => {
    expect(isPasswordValid('Password123!')).toBe(true);
    expect(isPasswordValid('password123!')).toBe(false);
    expect(isPasswordValid('Password123')).toBe(false);
    expect(isPasswordValid('Pass1!')).toBe(false);
  });

  it('updates requirement state and strength as the password changes', () => {
    expect(getPasswordRequirements('').every((requirement) => !requirement.satisfied)).toBe(true);
    expect(getPasswordRequirements('Password123!').every((requirement) => requirement.satisfied)).toBe(true);
    expect(getPasswordStrength('Password').score).toBe(2);
    expect(getPasswordStrength('Password123!').score).toBe(5);
  });

  it('requires a non-empty exact confirmation match', () => {
    expect(passwordsMatch('Password123!', '')).toBe(false);
    expect(passwordsMatch('Password123!', 'Password123?')).toBe(false);
    expect(passwordsMatch('Password123!', 'Password123!')).toBe(true);
  });
});
