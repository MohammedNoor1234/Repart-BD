import type { Metadata } from 'next';
import { InfoPageTemplate } from '@/components/cms/InfoPageTemplate';

export const metadata: Metadata = {
  title: 'Terms of Service',
};

export default function TermsPage() {
  return (
    <InfoPageTemplate
      eyebrow="Policy · Terms"
      title="Terms of Service"
      subtitle="Clear commercial terms for academic and operational transparency."
      sections={[
        {
          heading: 'Buyback Estimates vs. Final Offers',
          body: 'Initial quotations are non-binding estimates based on customer-submitted descriptions. Final offers are issued after physical inspection and require explicit customer acceptance.',
        },
        {
          heading: 'Ownership & Lawful Transfer',
          body: 'Sellers must confirm lawful ownership of any submitted device. Suspected stolen or unlawfully acquired devices may be declined and flagged for manual review.',
        },
        {
          heading: 'Commercial Deployment Notice',
          body: 'Before commercial launch in Bangladesh, all legal, tax, and consumer-protection terms must undergo formal local legal review.',
        },
      ]}
    />
  );
}
