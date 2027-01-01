import { z } from 'zod';
import { bdPhoneRegex } from './validation';

export const BD_DIVISIONS = [
  'Dhaka',
  'Chattogram',
  'Rajshahi',
  'Khulna',
  'Barishal',
  'Sylhet',
  'Rangpur',
  'Mymensingh',
] as const;

export const signInSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.').max(128),
});

export const adminUsernameRegex = /^[a-zA-Z0-9._-]{3,40}$/;

export const adminSignInSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, 'Enter your username or staff email.')
    .max(120, 'Identifier is too long.')
    .refine(
      (value) =>
        value.includes('@')
          ? z.string().email().safeParse(value).success
          : adminUsernameRegex.test(value),
      'Enter a valid staff email or username (3–40 letters, digits, ., _, -).'
    ),
  password: z.string().min(1, 'Password is required.').max(128),
});

export const signUpSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(80),
    email: z.string().trim().email('Enter a valid email address.'),
    phone: z
      .string()
      .trim()
      .regex(bdPhoneRegex, 'Enter a valid Bangladeshi mobile number (11 digits starting with 013–019).')
      .optional()
      .or(z.literal('')),
    whatsappNumber: z
      .string()
      .trim()
      .regex(bdPhoneRegex, 'Enter a valid Bangladeshi WhatsApp number (11 digits starting with 013–019).')
      .optional()
      .or(z.literal('')),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(128),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(80),
  phone: z
    .string()
    .trim()
    .regex(bdPhoneRegex, 'Enter a valid Bangladeshi mobile number (11 digits starting with 013–019).')
    .optional()
    .or(z.literal('')),
  preferredLocale: z.enum(['en', 'bn']),
});

export const addressSchema = z.object({
  label: z.string().trim().min(2, 'Label is required (e.g., Home, Workshop).').max(40),
  recipientName: z.string().trim().min(2, 'Recipient name is required.').max(80),
  phone: z.string().trim().regex(bdPhoneRegex, 'Enter a valid Bangladeshi mobile number.'),
  division: z.enum(BD_DIVISIONS),
  district: z.string().trim().min(2, 'District is required.').max(60),
  area: z.string().trim().min(2, 'Area / Thana is required.').max(80),
  streetAddress: z.string().trim().min(6, 'Provide house/road/flat details.').max(240),
  postalCode: z.string().trim().max(12).optional().or(z.literal('')),
  isDefault: z.boolean().optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(128),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.').max(128),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters.')
      .max(128),
    confirmNewPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'New passwords do not match.',
    path: ['confirmNewPassword'],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'New password must be different from your current password.',
    path: ['newPassword'],
  });
