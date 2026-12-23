/**
 * Form schemas for the auth screens, for useApiForm. The rules mirror the backend's, so forms can
 * explain a problem before a round trip. The backend stays authoritative (it also rejects
 * free/personal email domains, which isn't checked here).
 */
import { z } from 'zod';

import { isDomain, normalizeDomain } from '@/utils/domain';

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 256;

const required = (label: string) => z.string().trim().min(1, `Enter your ${label}.`);

export const usernameSchema = z
  .string()
  .trim()
  .min(8, 'Username must be 8–20 characters.')
  .max(20, 'Username must be 8–20 characters.')
  .regex(/^[A-Za-z]/, 'Username must start with a letter.')
  .regex(/^[A-Za-z0-9_-]+$/, 'Use only letters, numbers, _ and -.');

export const emailSchema = z.string().trim().regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid company email address.');

/** A new password. Login takes any non-empty password, since older accounts may predate these rules. */
export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(PASSWORD_MAX_LENGTH, `Password must be at most ${PASSWORD_MAX_LENGTH} characters.`)
  .regex(/[A-Z]/, 'Include at least one uppercase letter.')
  .regex(/[a-z]/, 'Include at least one lowercase letter.')
  .regex(/[0-9]/, 'Include at least one number.')
  .regex(/[!@#$%^&*(),.?":{}|<>]/, 'Include at least one special character.');

/** Login and resend verification email. `username` is an email address or username. */
export const credentialsSchema = z.object({
  username: required('email or username'),
  password: z.string().min(1, 'Enter your password.'),
});
export type CredentialsForm = z.input<typeof credentialsSchema>;

/** A tenant's own domain. A pasted web address is cut down to its domain. */
export const companyDomainSchema = z.object({
  domain: required('company domain').transform(normalizeDomain).refine(isDomain, 'Enter a domain like app.company.com.'),
});
export type CompanyDomainForm = z.input<typeof companyDomainSchema>;

export const twoFactorSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code.'),
});
export type TwoFactorForm = z.input<typeof twoFactorSchema>;

export const signupSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: newPasswordSchema,
});
export type SignupForm = z.input<typeof signupSchema>;

export const verifyEmailSchema = z.object({
  password: z.string().min(1, 'Enter your password.'),
});
export type VerifyEmailForm = z.input<typeof verifyEmailSchema>;

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});
export type ForgotPasswordForm = z.input<typeof forgotPasswordSchema>;

export const recoverAccountSchema = z.object({
  recoveryKey: required('recovery key'),
});
export type RecoverAccountForm = z.input<typeof recoverAccountSchema>;

export const updatePasswordSchema = z
  .object({
    password: newPasswordSchema,
    confirmPassword: z.string().min(1, 'Enter the password again.'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: "Passwords don't match.",
  });
export type UpdatePasswordForm = z.input<typeof updatePasswordSchema>;

/** Changing the password while signed in: the current one must be given, then the new one twice. */
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    password: newPasswordSchema,
    confirmPassword: z.string().min(1, 'Enter the password again.'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: "Passwords don't match.",
  });
export type ChangePasswordForm = z.input<typeof changePasswordSchema>;

/** Confirms a sensitive change (2FA on/off, account deletion) with the current password. */
export const currentPasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.'),
});
export type CurrentPasswordForm = z.input<typeof currentPasswordSchema>;
