import type { Metadata } from 'next';
import { InfoPageTemplate } from '@/components/cms/InfoPageTemplate';

export const metadata: Metadata = {
  title: 'Return & Refund Policy',
};

export default function ReturnRefundPolicyPage() {
  return (
    <InfoPageTemplate
      eyebrow="Policy · Refunds"
      title="Return & Refund Policy"
      subtitle="Condition-grade return eligibility and audited manual refund decisions."
      sections={[
        {
          heading: 'Eligibility by Grade',
          body: 'Grade A and Grade B parts are eligible for returns within their listed testing warranty window (typically 5–7 days) if defective or materially misdescribed. Grade D (Donor) and Grade E (Recycling) items are sold as-is and non-returnable.',
        },
        {
          heading: 'Shipping Cost Allocation',
          body: 'If RePart BD ships the wrong part or a part fails within its warranty window, RePart BD covers return shipping. For change-of-mind returns, the buyer covers return courier costs.',
        },
        {
          heading: 'Refund Caps & Audit Trail',
          body: 'Approved refunds never exceed the eligible paid order amount and are manually verified by an authorized administrator with a full audit log.',
        },
      ]}
    />
  );
}
