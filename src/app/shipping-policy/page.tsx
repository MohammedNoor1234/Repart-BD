import type { Metadata } from 'next';
import { InfoPageTemplate } from '@/components/cms/InfoPageTemplate';

export const metadata: Metadata = {
  title: 'Shipping Policy',
};

export default function ShippingPolicyPage() {
  return (
    <InfoPageTemplate
      eyebrow="Policy · Logistics"
      title="Shipping & Collection Policy"
      subtitle="Transparent delivery charges in BDT and buyback return-shipping rules."
      sections={[
        {
          heading: 'Spare Parts Delivery Rates',
          body: 'Standard delivery is ৳70 inside Dhaka Metro and ৳130 nationwide across Bangladesh. Orders of ৳5,000 or more qualify for free standard delivery.',
        },
        {
          heading: 'Manual Courier Tracking',
          body: 'In this version, courier tracking references are recorded manually by our dispatch team and shown in your customer dashboard. No external courier API booking is claimed.',
        },
        {
          heading: 'Buyback Return Shipping Responsibility',
          body: 'If you reject a final offer, return shipping responsibility follows the policy snapshot accepted before dispatch—taking into account whether the received device matched the submitted condition.',
        },
      ]}
    />
  );
}
