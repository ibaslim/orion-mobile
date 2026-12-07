import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

import { FORM_SERVER_ERROR, GENERIC_SUBMIT_ERROR } from '@/constants/form';
import { ApiError, getErrorMessage } from '@/services/api';
import { AuthError } from '@/services/auth';

/**
 * The one line to show for a failed submit, as a toast: the first server field message if there is
 * one, otherwise the error's own message.
 */
export function serverMessage(error: unknown): string {
  if (error instanceof ApiError && error.fieldErrors) {
    const first = Object.values(error.fieldErrors)[0];
    if (first) return first;
  }
  return getErrorMessage(error);
}

/** Server field name -> form field, for fields the API names differently (e.g. `{ user_name: 'username' }`). */
export type ServerFieldMap<T extends FieldValues> = Readonly<Record<string, Path<T>>>;

/**
 * Shows a failed submit on the form. Server validation errors go under their fields (the first one
 * gets focus); errors for fields the form doesn't have, and failures without field errors, become
 * the form's root error (`errors.root.server`).
 */
export function applyServerErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
  error: unknown,
  formFields: readonly string[],
  fieldMap: ServerFieldMap<T> = {},
) {
  const setRootError = (message: string) => setError(`root.${FORM_SERVER_ERROR}`, { type: 'server', message });

  // Sign-in rejections already carry a message the user can act on.
  if (error instanceof AuthError) {
    setRootError(error.message);
    return;
  }

  if (!(error instanceof ApiError)) {
    setRootError(GENERIC_SUBMIT_ERROR);
    return;
  }

  const unmatched: string[] = [];
  let matched = false;
  for (const [serverField, message] of Object.entries(error.fieldErrors ?? {})) {
    const field = fieldMap[serverField] ?? (formFields.includes(serverField) ? (serverField as Path<T>) : undefined);
    if (field) {
      setError(field, { type: 'server', message }, { shouldFocus: !matched });
      matched = true;
    } else {
      unmatched.push(`${serverField}: ${message}`);
    }
  }

  if (unmatched.length > 0) {
    setRootError(unmatched.join('\n'));
  } else if (!matched) {
    setRootError(error.message);
  }
}
