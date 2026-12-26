import { requireStaffUser } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { ComingNextPanel } from '@/components/admin/ComingNextPanel';

export const dynamic = 'force-dynamic';

export default async function AdminCmsPage() {
  await requireStaffUser('/admin/cms');
  const supabase = await createServerSupabaseClient();
  const [pages, faqs, logs] = await Promise.all([
    supabase.from('content_pages').select('slug', { count: 'exact', head: true }),
    supabase.from('faqs').select('id', { count: 'exact', head: true }),
    supabase.from('audit_logs').select('id', { count: 'exact', head: true }),
  ]);

  return (
    <ComingNextPanel
      section="Website & Audit"
      title="CMS & Audit Logs"
      description="Administrative actions (such as partner reviews) are already writing to audit_logs. Editing UI for pages and FAQs arrives next."
      metrics={[
        { label: 'Content Pages', value: pages.count ?? 0 },
        { label: 'FAQs', value: faqs.count ?? 0 },
        { label: 'Audit Entries', value: logs.count ?? 0 },
      ]}
      plannedFeatures={[
        'Edit Markdown content pages and SEO metadata',
        'Manage FAQs and brand/shipping site_settings',
        'Browse searchable administrative audit logs across all modules',
      ]}
    />
  );
}
