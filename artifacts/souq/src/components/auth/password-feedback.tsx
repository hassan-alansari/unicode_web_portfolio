import { Check, X } from 'lucide-react';
import { getPasswordRequirements, getPasswordStrength, passwordsMatch } from '@/lib/password-policy';

interface PasswordFeedbackProps {
  password: string;
  confirmation?: string;
}

export function PasswordFeedback({ password, confirmation }: PasswordFeedbackProps) {
  const requirements = getPasswordRequirements(password);
  const strength = getPasswordStrength(password);
  const strengthTone =
    strength.score < 2 ? 'bg-destructive' : strength.score < 4 ? 'bg-amber-600' : 'bg-primary';
  const matches = confirmation !== undefined && passwordsMatch(password, confirmation);

  return (
    <div className="space-y-3" data-testid="password-feedback">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-muted-foreground">Password strength</span>
        <span className="font-medium" data-testid="password-strength-label">{strength.label}</span>
      </div>
      <div
        className="grid grid-cols-5 gap-1.5"
        role="meter"
        aria-label="Password strength"
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={strength.score}
        aria-valuetext={strength.label}
        data-testid="password-strength-meter"
      >
        {requirements.map((requirement, index) => (
          <span
            key={requirement.id}
            className={`h-1.5 rounded-full transition-colors duration-300 ${
              index < strength.score ? strengthTone : 'bg-border'
            }`}
          />
        ))}
      </div>

      <ul className="grid gap-2 text-xs" aria-live="polite">
        {requirements.map((requirement) => (
          <li
            key={requirement.id}
            className={`flex items-center gap-2 transition-colors duration-200 ${
              requirement.satisfied ? 'text-primary' : 'text-destructive'
            }`}
            data-testid={`password-rule-${requirement.id}`}
            data-valid={requirement.satisfied}
          >
            {requirement.satisfied ? (
              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            {requirement.label}
          </li>
        ))}
        {confirmation !== undefined && (
          <li
            className={`flex items-center gap-2 transition-colors duration-200 ${
              matches ? 'text-primary' : 'text-destructive'
            }`}
            data-testid="password-rule-match"
            data-valid={matches}
          >
            {matches ? (
              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            Passwords match
          </li>
        )}
      </ul>
    </div>
  );
}
