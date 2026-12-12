const specialCharacters = new Set([
  '!',
  '@',
  '#',
  '$',
  '%',
  '^',
  '&',
  '*',
  '(',
  ')',
  '_',
  '+',
  '-',
  '=',
  '[',
  ']',
  '{',
  '}',
  ';',
  "'",
  ':',
  '"',
  '\\',
  '|',
  '<',
  '>',
  '?',
  ',',
  '.',
  '/',
  '`',
  '~',
]);

const rules = [
  {
    id: 'length',
    label: 'At least 12 characters',
    isSatisfied: (password: string) => Array.from(password).length >= 12,
  },
  {
    id: 'uppercase',
    label: 'One uppercase letter',
    isSatisfied: (password: string) => /[A-Z]/.test(password),
  },
  {
    id: 'lowercase',
    label: 'One lowercase letter',
    isSatisfied: (password: string) => /[a-z]/.test(password),
  },
  {
    id: 'number',
    label: 'One number',
    isSatisfied: (password: string) => /\d/.test(password),
  },
  {
    id: 'special',
    label: 'One special character',
    isSatisfied: (password: string) =>
      Array.from(password).some((character) => specialCharacters.has(character)),
  },
] as const;

export function getPasswordRequirements(password: string) {
  return rules.map(({ id, label, isSatisfied }) => ({
    id,
    label,
    satisfied: isSatisfied(password),
  }));
}

export function isPasswordValid(password: string) {
  return getPasswordRequirements(password).every((requirement) => requirement.satisfied);
}

export function getPasswordStrength(password: string) {
  const score = getPasswordRequirements(password).filter((requirement) => requirement.satisfied).length;
  const labels = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong', 'Very strong'] as const;

  return { score, label: labels[score] };
}

export function passwordsMatch(password: string, confirmation: string) {
  return password.length > 0 && password === confirmation;
}
