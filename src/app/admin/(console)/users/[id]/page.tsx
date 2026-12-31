import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, MapPin, ShoppingBag, Smartphone, Wrench } from 'lucide-react';
import { AdminUserStatusControl } from '@/components/admin/AdminUsersClient';
import { getAdminUserDetail } from '@/lib/admin/users';
import { requireAdminUser } from '@/lib/auth/session';
import { formatBdt } from '@/lib/domain/pricing';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'User Detail | Admin',
};

interface Props {
  params: Promise<{ id: string }>;
}

export default async function AdminUserDetailPage({ params }: Props) {
  const auth = await requireAdminUser('/admin/users');
  const { id } = await params;

  const user = await getAdminUserDetail(id);
  if (!user) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <Link
        href="/admin/users"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Back to Users</span>
      </Link>

      <div className="flex flex-col justify-between gap-4 border-b border-[#E8E3DC] pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
            <span>ID: {user.id.slice(0, 8)}</span>
            {user.roles.map((r) => (
              <span key={r} className="rounded-full bg-[#E8E3DC] px-2 py-0.5 text-[#242323]">
                {r}
              </span>
            ))}
          </div>
          <h1 className="mt-1 font-serif text-3xl text-[#171717]">
            {user.fullName || 'Unnamed User'}
          </h1>
          <p className="text-xs text-[#77736F]">
            {user.email} {user.phone ? `· ${user.phone}` : ''} · Joined{' '}
            {new Date(user.createdAt).toLocaleDateString('en-BD')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-4">
          <AdminUserStatusControl
            userId={user.id}
            currentStatus={user.accountStatus}
            isSelf={auth.userId === user.id}
            isTargetAdmin={user.roles.includes('admin')}
          />

          <div className="rounded-2xl border border-[#E8E3DC] bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
              <MapPin className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
              <span>Saved Addresses ({user.addresses.length})</span>
            </h2>
            {user.addresses.length === 0 ? (
              <p className="mt-2 text-xs text-[#77736F]">No saved delivery addresses.</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {user.addresses.map((a) => (
                  <div key={a.id} className="rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/60 p-3 text-xs">
                    <p className="font-semibold text-[#171717]">
                      {a.label} {a.isDefault ? '· Default' : ''}
                    </p>
                    <p className="mt-0.5 text-[#242323]">
                      {a.recipientName} · <span className="font-mono">{a.phone}</span>
                    </p>
                    <p className="mt-0.5 text-[#77736F]">
                      {a.streetAddress}, {a.area}, {a.district}, {a.division}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-5 lg:col-span-8">
          {/* Orders */}
          <div className="rounded-2xl border border-[#E8E3DC] bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
              <ShoppingBag className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
              <span>Purchase History ({user.orders.length})</span>
            </h2>
            {user.orders.length === 0 ? (
              <p className="mt-2 text-xs text-[#77736F]">No orders placed by this user.</p>
            ) : (
              <div className="mt-3 divide-y divide-[#E8E3DC]">
                {user.orders.map((o) => (
                  <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                    <div>
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className="font-mono font-semibold text-[#171717] hover:text-[#A83D42] hover:underline"
                      >
                        {o.orderNumber}
                      </Link>
                      <p className="text-[11px] text-[#77736F]">
                        {new Date(o.createdAt).toLocaleDateString('en-BD')} ·{' '}
                        {o.status.replace(/_/g, ' ')} · payment {o.paymentStatus}
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-[#171717]">
                      {formatBdt(o.totalBdt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Buybacks */}
          <div className="rounded-2xl border border-[#E8E3DC] bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
              <Smartphone className="h-4 w-4 text-[#849B83]" aria-hidden="true" />
              <span>Selling Requests ({user.buybacks.length})</span>
            </h2>
            {user.buybacks.length === 0 ? (
              <p className="mt-2 text-xs text-[#77736F]">No buyback requests submitted.</p>
            ) : (
              <div className="mt-3 divide-y divide-[#E8E3DC]">
                {user.buybacks.map((b) => (
                  <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                    <div>
                      <Link
                        href={`/admin/buybacks/${b.id}`}
                        className="font-semibold text-[#171717] hover:text-[#A83D42] hover:underline"
                      >
                        {b.referenceCode} — {b.brandName} {b.modelName}
                      </Link>
                      <p className="text-[11px] text-[#77736F]">
                        {new Date(b.createdAt).toLocaleDateString('en-BD')} ·{' '}
                        {b.status.replace(/_/g, ' ')}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-[#242323]">
                      {b.finalOfferBdt != null
                        ? `Offer ${formatBdt(b.finalOfferBdt)}`
                        : b.expectedPriceBdt != null
                          ? `Exp ${formatBdt(b.expectedPriceBdt)}`
                          : 'Pending quote'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Repairs */}
          <div className="rounded-2xl border border-[#E8E3DC] bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
              <Wrench className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
              <span>Repair Jobs ({user.repairs.length})</span>
            </h2>
            {user.repairs.length === 0 ? (
              <p className="mt-2 text-xs text-[#77736F]">No repair bookings found.</p>
            ) : (
              <div className="mt-3 divide-y divide-[#E8E3DC]">
                {user.repairs.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                    <div>
                      <Link
                        href={`/admin/repairs/${r.id}`}
                        className="font-semibold text-[#171717] hover:text-[#A83D42] hover:underline"
                      >
                        {r.referenceCode} — {r.brandName} {r.modelName}
                      </Link>
                      <p className="text-[11px] text-[#77736F]">
                        {new Date(r.createdAt).toLocaleDateString('en-BD')}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#F8F6F2] px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#242323]">
                      {r.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
