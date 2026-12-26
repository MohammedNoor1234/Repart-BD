export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return false;
  }

  if (
    url.includes('your-project-ref') ||
    anonKey.includes('your-public-anon-key')
  ) {
    return false;
  }

  return url.startsWith('https://') || url.startsWith('http://');
}

export function isServiceRoleConfigured(): boolean {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return Boolean(key && !key.includes('your-service-role-key'));
}
