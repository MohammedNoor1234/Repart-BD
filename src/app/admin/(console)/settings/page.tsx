import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Bell, KeyRound, Settings2, ShieldCheck } from 'lucide-react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm';
import { requireAdminUser } from '@/lib/auth/session';
import { getSiteBrandSettings } from '@/lib/data/repository';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Settings | Admin',
};

function statusChip(configured: boolean) {
  return configured ? (
    <span className="rounded-full border border-[#849B83]/45 bg-[#849B83]/15 px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#2F4430]">
      Configured
    </span>
  ) : (
    <span className="rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#77736F]">
      Not Set
    </span>
  );
}

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ passwordChangeRequired?: string }>;
}) {
  const auth = await requireAdminUser('/admin/settings');
  const params = await searchParams;
  const { brand } = await getSiteBrandSettings();

  const usernameConfigured = Boolean(
    (process.env.ADMIN_BOOTSTRAP_USERNAME ?? '').trim() &&
      (process.env.ADMIN_BOOTSTRAP_EMAIL ?? '').trim()
  );
  const cronConfigured = Boolean((process.env.CRON_SECRET ?? '').trim());
  const aiConfigured = Boolean(
    (process.env.GEMINI_API_KEY ?? '').trim() || (process.env.OPENAI_API_KEY ?? '').trim()
  );
  const emailConfigured = Boolean((process.env.RESEND_API_KEY ?? '').trim());
  const smsConfigured = Boolean((process.env.BD_SMS_PROVIDER_URL ?? '').trim());
  const rateLimitRedis = Boolean(
    (process.env.UPSTASH_REDIS_REST_URL ?? '').trim() &&
      (process.env.UPSTASH_REDIS_REST_TOKEN ?? '').trim()
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="09 · Console Configuration"
        title="Admin Settings"
        subtitle="Manage account password security, username alias setup, business settings, and backend service readiness."
      />

      {params.passwordChangeRequired === '1' && (
        <div
          role="alert"
          className="rounded-2xl border border-[#A83D42]/40 bg-[#A83D42]/10 p-4 text-xs text-[#8E2F34]"
        >
          Please replace your initial bootstrap password below before continuing routine operations.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ChangePasswordForm />
        </div>

        <div className="space-y-5 lg:col-span-5">
          {/* Username & Security */}
          <div className="rounded-2xl border border-[#E8E3DC] bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
              <KeyRound className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
              <span>Admin Username Alias</span>
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#77736F]">
              For security, the username alias is resolved strictly server-side from protected
              environment variables — never hardcoded in source control.
            </p>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/60 px-3 py-2">
                <span className="font-mono text-[11px] text-[#242323]">
                  ADMIN_BOOTSTRAP_USERNAME / EMAIL
                </span>
                {statusChip(usernameConfigured)}
              </div>
              <p className="text-[11px] text-[#77736F]">
                Signed in as: <span className="font-mono text-[#171717]">{auth.email}</span>
              </p>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-[#77736F]">
              To change the login username, update <code>ADMIN_BOOTSTRAP_USERNAME</code> in your
              hosting provider (Vercel Project Settings → Environment Variables) and redeploy.
            </p>
          </div>

          {/* Business Info */}
          <div className="rounded-2xl border border-[#E8E3DC] bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
              <Settings2 className="h-4 w-4 text-[#849B83]" aria-hidden="true" />
              <span>Website &amp; Business Settings</span>
            </h2>
            <dl className="mt-3 space-y-1.5 text-xs text-[#242323]">
              <div className="flex justify-between gap-2">
                <dt className="text-[#77736F]">Brand</dt>
                <dd className="font-medium text-[#171717]">{brand.name}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#77736F]">Support Email</dt>
                <dd className="truncate font-mono text-[11px]">{brand.supportEmail}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#77736F]">Hub</dt>
                <dd className="text-right text-[11px]">{brand.hubAddress}</dd>
              </div>
            </dl>
            <Link
              href="/admin/cms"
              className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] px-4 py-1.5 text-xs font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
            >
              <span>Edit Brand, Shipping &amp; FAQs</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {/* Security & Channel Readiness */}
          <div className="rounded-2xl border border-[#E8E3DC] bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
              <Bell className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
              <span>Service &amp; Channel Readiness</span>
            </h2>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#242323]">5-Day Trash Auto-Purge (CRON_SECRET)</span>
                {statusChip(cronConfigured)}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#242323]">AI Support Model (Gemini / OpenAI)</span>
                {statusChip(aiConfigured)}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#242323]">Email Notifications (Resend)</span>
                {statusChip(emailConfigured)}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#242323]">SMS Provider</span>
                {statusChip(smsConfigured)}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#242323]">Distributed Rate Limiting (Upstash)</span>
                {statusChip(rateLimitRedis)}
              </div>
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[#77736F]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#849B83]" aria-hidden="true" />
              <span>Secret values are never rendered in the browser.</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
