import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SupportAssistantClient } from '@/components/support/SupportAssistantClient';
import { getAiSupportConfigStatus } from '@/lib/ai-support/provider';
import { getServerAuthContext } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Support Assistant | RePart BD',
  description:
    'Get instant answers from approved RePart BD FAQs, policies, shipping rates, and your own orders, or escalate directly to our Dhaka support team.',
};

export default async function SupportPage() {
  const [auth, aiStatus] = await Promise.all([
    getServerAuthContext(),
    Promise.resolve(getAiSupportConfigStatus()),
  ]);

  return (
    <div className="min-h-[80vh] bg-[#F8F6F2] py-10 sm:py-14">
      <div className="mx-auto max-w-[1384px] space-y-6 px-5 sm:px-7 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
              Customer Support
            </span>
            <h1 className="mt-1 font-serif text-3xl tracking-[-0.02em] text-[#171717] sm:text-4xl">
              RePart BD Support Assistant
            </h1>
            <p className="mt-1.5 text-sm text-[#77736F]">
              Grounded in verified policies, live shipping rules, and published catalog data.
            </p>
          </div>
          <Link
            href="/contact"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-white px-4 py-2 text-xs font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
          >
            <span>Direct Contact Form</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <SupportAssistantClient
          configuredProvider={aiStatus.provider}
          userEmail={auth.email ?? undefined}
          userName={auth.profile?.fullName ?? undefined}
        />
      </div>
    </div>
  );
}
