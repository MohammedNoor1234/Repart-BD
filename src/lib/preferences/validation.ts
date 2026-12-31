import { z } from 'zod';
import { BD_DIVISIONS } from '@/lib/domain/auth-validation';

export const customerPreferencesSchema = z.object({
  preferredLocale: z.enum(['en', 'bn']),
  defaultDivision: z.enum(BD_DIVISIONS),
  defaultDistrict: z.string().trim().min(2).max(60),
  defaultServiceMethod: z.enum(['dropoff', 'pickup', 'courier']),
  compactCatalogCards: z.boolean().default(false),
});

export type CustomerPreferences = z.infer<typeof customerPreferencesSchema>;

export const DEFAULT_CUSTOMER_PREFERENCES: CustomerPreferences = {
  preferredLocale: 'en',
  defaultDivision: 'Dhaka',
  defaultDistrict: 'Dhaka',
  defaultServiceMethod: 'dropoff',
  compactCatalogCards: false,
};

export function isMissingPhase4SchemaError(
  err: { code?: string; message?: string } | null | undefined,
  entityName?: string
): boolean {
  if (!err) return false;
  const code = err.code ?? '';
  const msg = err.message ?? '';
  if (code === '42P01' || code === '42703' || code === 'PGRST205' || code === 'PGRST204') {
    return true;
  }
  if (entityName) {
    return new RegExp(`${entityName}.*(does not exist|could not find)`, 'i').test(msg);
  }
  return /does not exist|could not find the (table|column|function)/i.test(msg);
}
