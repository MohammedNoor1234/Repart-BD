#!/usr/bin/env node
/**
 * RePart BD — Read-Only Production Readiness Check (Batch 16)
 * Never prints secret values — reports SET vs MISSING status only.
 */
import fs from 'node:fs';
import path from 'node:path';

const REQUIRED_ENV = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
];

const RECOMMENDED_ENV = [
  'NEXT_PUBLIC_SITE_URL',
  'CRON_SECRET',
  'ADMIN_BOOTSTRAP_USERNAME',
  'ADMIN_BOOTSTRAP_EMAIL',
  'UPSTASH_REDIS_REST_URL',
  'UPSTASH_REDIS_REST_TOKEN',
  'TURNSTILE_SECRET_KEY',
  'ERROR_MONITORING_WEBHOOK_URL',
];

const OPTIONAL_INTEGRATIONS = [
  'PAYMENT_WEBHOOK_SECRET',
  'NEXT_PUBLIC_BKASH_MANUAL_NUMBER',
  'NEXT_PUBLIC_BKASH_QR_URL',
  'NEXT_PUBLIC_NAGAD_MANUAL_NUMBER',
  'NEXT_PUBLIC_NAGAD_QR_URL',
  'BKASH_APP_KEY',
  'NAGAD_MERCHANT_ID',
  'NAGAD_CLIENT_IP',
  'SSLCOMMERZ_STORE_ID',
  'STEADFAST_API_KEY',
  'PATHAO_CLIENT_ID',
  'RESEND_API_KEY',
  'EMAIL_FROM_ADDRESS',
  'BD_SMS_PROVIDER_URL',
  'WHATSAPP_API_TOKEN',
];

console.log('=== RePart BD Readiness Check (Read-Only) ===');
console.log(`Node.js: ${process.version}`);

const migDir = path.join(process.cwd(), 'supabase', 'migrations');
const migrations = fs.existsSync(migDir)
  ? fs.readdirSync(migDir).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()
  : [];
console.log(`Migrations found: ${migrations.length} (${migrations[0] ?? 'none'} .. ${migrations.at(-1) ?? 'none'})`);

function reportGroup(label, keys) {
  console.log(`\n[${label}]`);
  let missingCount = 0;
  for (const key of keys) {
    const present = Boolean(process.env[key] && process.env[key].trim().length > 0);
    if (!present) missingCount += 1;
    console.log(`  ${present ? 'SET    ' : 'MISSING'}  ${key}`);
  }
  return missingCount;
}

const missingRequired = reportGroup('Required Core Env', REQUIRED_ENV);
reportGroup('Recommended Hardening Env', RECOMMENDED_ENV);
reportGroup('Optional External Integrations (Fail-Closed)', OPTIONAL_INTEGRATIONS);

console.log('\nNote: Run inside your deployment shell or CI to verify target environment.');
if (process.argv.includes('--strict') && missingRequired > 0) {
  process.exit(1);
}
