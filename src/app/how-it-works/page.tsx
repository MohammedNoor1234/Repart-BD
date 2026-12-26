import type { Metadata } from 'next';
import { InfoPageTemplate } from '@/components/cms/InfoPageTemplate';

export const metadata: Metadata = {
  title: 'How It Works',
  description: 'How device buyback and graded spare-part purchasing work at RePart BD.',
};

export default function HowItWorksPage() {
  return (
    <InfoPageTemplate
      eyebrow="Workflow Guide"
      title="How RePart BD Works"
      subtitle="Clear, manually verified stages for both selling damaged devices and buying spare parts."
      sections={[
        {
          heading: '1. Selling Your Damaged or Unused Device',
          body: 'Submit your device category, brand, model, faults, power status, and photos. Receive a preliminary estimate clearly marked subject to inspection. Once your device arrives at our Dhaka hub, our technician inspects it and sends a final offer. You explicitly accept or reject it.',
        },
        {
          heading: '2. If You Reject a Final Offer',
          body: 'Rejected devices are never harvested into our spare-parts inventory. Return shipping is arranged strictly according to the return-shipping policy you confirmed before dispatch.',
        },
        {
          heading: '3. Buying Graded Spare Parts',
          body: 'Filter spare parts by category, grade (A–E), and test status. Checkout supports Cash on Delivery and manually verified bKash, Nagad, or bank transfer references.',
        },
      ]}
    />
  );
}
