import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormGroup, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Maps API validation errors ({ errors: { field: [msg] } }) onto matching form controls as
 * `{ server: msg }`. Returns messages that did not match any control (to show as a general error).
 */
export function applyServerErrors(form: FormGroup, error: unknown): string | null {
  if (!(error instanceof HttpErrorResponse)) return null;
  const body = error.error;
  const unmatched: string[] = [];

  if (body?.errors && typeof body.errors === 'object') {
    for (const [field, messages] of Object.entries(body.errors as Record<string, string[]>)) {
      const control = form.get(field);
      if (control) {
        control.setErrors({ ...(control.errors ?? {}), server: messages[0] });
        control.markAsTouched();
      } else {
        unmatched.push(...messages);
      }
    }
    return unmatched.length ? unmatched.join(' ') : null;
  }
  return body?.message ?? null;
}

/** Strong password: 8+ chars, upper, lower, digit and symbol (mirrors the API rules). */
export const strongPassword: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const v: string = control.value ?? '';
  if (!v) return null;
  const ok = v.length >= 8 && /[A-Z]/.test(v) && /[a-z]/.test(v) && /[0-9]/.test(v) && /[^a-zA-Z0-9]/.test(v);
  return ok ? null : { passwordStrength: true };
};

/** Group validator: `confirmKey` must equal `key`. Error is set on the confirm control. */
export function matchFields(key: string, confirmKey: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const a = group.get(key);
    const b = group.get(confirmKey);
    if (!a || !b) return null;
    const mismatch = !!b.value && a.value !== b.value;
    const errors = { ...(b.errors ?? {}) };
    if (mismatch) errors['mismatch'] = true;
    else delete errors['mismatch'];
    b.setErrors(Object.keys(errors).length ? errors : null);
    return null;
  };
}

export const PHONE_PATTERN = /^\+?[0-9\s-]{7,20}$/;

/** Marks all controls touched and returns whether the form is valid. */
export function validateForm(form: FormGroup): boolean {
  form.markAllAsTouched();
  return form.valid;
}
