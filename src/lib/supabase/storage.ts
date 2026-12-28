/**
 * Builds a public Supabase Storage object URL while passing through existing http(s) URLs
 * and falling back to the raw storage path when no Supabase base URL is configured.
 * Pure helper with no database client, cookies, secrets, or Node.js dependencies.
 */
export function buildPublicStorageUrl(
  bucket: string,
  storagePath: string,
  baseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL
): string {
  if (!baseUrl) return storagePath;
  if (storagePath.startsWith('http://') || storagePath.startsWith('https://')) {
    return storagePath;
  }
  return `${baseUrl.replace(/\/$/, '')}/storage/v1/object/public/${bucket}/${storagePath}`;
}
