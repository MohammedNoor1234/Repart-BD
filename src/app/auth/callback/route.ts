import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { sanitizeNextPath } from '@/lib/auth/redirects';

const VALID_OTP_TYPES = new Set<EmailOtpType>([
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
]);

/**
 * Handles both PKCE code exchanges (?code=...) and OTP token-hash links (?token_hash=...&type=...).
 * Preserves Supabase error codes (e.g., otp_expired) so /auth/login can show recovery guidance.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const rawType = searchParams.get('type');
  const nextPath = sanitizeNextPath(searchParams.get('next'), '/dashboard');

  const supabaseError = searchParams.get('error_code') || searchParams.get('error');
  const supabaseDesc = searchParams.get('error_description');

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/auth/login?error=unconfigured`);
  }

  if (supabaseError) {
    const qs = new URLSearchParams({
      error: supabaseError === 'otp_expired' ? 'otp_expired' : 'auth_callback_failed',
    });
    if (supabaseDesc) qs.set('detail', supabaseDesc.slice(0, 180));
    return NextResponse.redirect(`${origin}/auth/login?${qs.toString()}`);
  }

  const supabase = await createServerSupabaseClient();

  // Path 1: Token-hash OTP verification (works even when opened in a different browser/tab)
  if (tokenHash && rawType && VALID_OTP_TYPES.has(rawType as EmailOtpType)) {
    const { error } = await supabase.auth.verifyOtp({
      type: rawType as EmailOtpType,
      token_hash: tokenHash,
    });
    if (!error) {
      return NextResponse.redirect(`${origin}${nextPath}`);
    }
    const qs = new URLSearchParams({
      error: error.code === 'otp_expired' ? 'otp_expired' : 'auth_callback_failed',
      detail: error.message.slice(0, 180),
    });
    return NextResponse.redirect(`${origin}/auth/login?${qs.toString()}`);
  }

  // Path 2: PKCE authorization code exchange (requires same browser code-verifier cookie)
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${nextPath}`);
    }
    const isMissingVerifier = /code verifier|pkce/i.test(error.message);
    const qs = new URLSearchParams({
      error: isMissingVerifier
        ? 'pkce_mismatch'
        : error.code === 'otp_expired'
          ? 'otp_expired'
          : 'auth_callback_failed',
      detail: error.message.slice(0, 180),
    });
    return NextResponse.redirect(`${origin}/auth/login?${qs.toString()}`);
  }

  return NextResponse.redirect(`${origin}/auth/login?error=missing_token`);
}
