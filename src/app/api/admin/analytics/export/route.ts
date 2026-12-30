import { NextResponse } from 'next/server';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import {
  buildAnalyticsCsv,
  isAnalyticsCsvDataset,
  parseAnalyticsRange,
} from '@/lib/admin/analytics';
import { getAdminAnalyticsData } from '@/lib/admin/analytics-queries';

export const dynamic = 'force-dynamic';

/**
 * Admin-only CSV export for aggregate analytics datasets (zero customer PII).
 * Neutralizes spreadsheet formula injection and enforces strict server-side RBAC.
 */
export async function GET(request: Request) {
  const staff = await getVerifiedStaffContext();
  if (!staff) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (!staff.isAdmin) {
    return NextResponse.json({ error: 'Administrator privileges required.' }, { status: 403 });
  }

  const url = new URL(request.url);
  const dataset = url.searchParams.get('dataset');
  if (!isAnalyticsCsvDataset(dataset)) {
    return NextResponse.json({ error: 'Invalid analytics dataset.' }, { status: 400 });
  }
  const range = parseAnalyticsRange(url.searchParams.get('range'));

  const result = await getAdminAnalyticsData(range);
  if (result.error || !result.summary) {
    return NextResponse.json(
      { error: result.error ?? 'Unable to generate analytics export.' },
      { status: 503 }
    );
  }

  const csv = buildAnalyticsCsv(result.summary, dataset);
  const filename = `repart-analytics-${dataset}-${range}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
