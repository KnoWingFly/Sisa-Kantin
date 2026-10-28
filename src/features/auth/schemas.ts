import { z } from 'zod';

import { fieldErrorsFrom, type FieldErrors } from '@/lib/validation';

export const PASSWORD_MIN = 8;
export const DISPLAY_NAME_MAX = 80;

export const AUTH_VALIDATION_KEYS = [
  'auth.validation.emailInvalid',
  'auth.validation.passwordRequired',
  'auth.validation.passwordMin',
  'auth.validation.displayNameRequired',
  'auth.validation.displayNameTooLong',
] as const;
export type AuthValidationKey = (typeof AUTH_VALIDATION_KEYS)[number];

// Messages are i18n keys; screens translate them.
export const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .pipe(z.email({ message: 'auth.validation.emailInvalid' })),
  password: z.string().min(1, { message: 'auth.validation.passwordRequired' }),
});

export const signUpSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, { message: 'auth.validation.displayNameRequired' })
    .max(DISPLAY_NAME_MAX, { message: 'auth.validation.displayNameTooLong' }),
  email: z
    .string()
    .trim()
    .pipe(z.email({ message: 'auth.validation.emailInvalid' })),
  password: z.string().min(PASSWORD_MIN, { message: 'auth.validation.passwordMin' }),
});

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type AuthFieldErrors<T> = FieldErrors<T, AuthValidationKey>;

export function authFieldErrors<T>(error: z.ZodError<T>): AuthFieldErrors<T> {
  return fieldErrorsFrom(error, AUTH_VALIDATION_KEYS, 'auth.validation.emailInvalid');
}
