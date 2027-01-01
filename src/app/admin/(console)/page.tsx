import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default function AdminIndexRedirectPage() {
  redirect('/admin/dashboard');
}
