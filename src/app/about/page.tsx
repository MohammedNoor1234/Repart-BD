import type { Metadata } from 'next';
import { InfoPageTemplate } from '@/components/cms/InfoPageTemplate';

export const metadata: Metadata = {
  title: 'About RePart BD',
  description: 'About RePart BD electronics recovery and spare parts marketplace in Bangladesh.',
};

export default function AboutPage() {
  return (
    <InfoPageTemplate
      eyebrow="CMS Content · About"
      title="About RePart BD"
      subtitle="Extending hardware lifespans across Bangladesh through transparent component recovery."
      sections={[
        {
          heading: 'Our Mission',
          body: 'RePart BD connects electronics owners, repair technicians, and refurbishment buyers across Bangladesh. Instead of letting broken phones, laptops, and monitors sit unused or enter unsafe informal e-waste channels, we evaluate damaged devices and recover usable components.',
        },
        {
          heading: 'Honest Disclosure Standard',
          body: 'We never label untested parts as tested working. Every listed item records its Condition Grade (A through E) separately from its Test Status and technician bench notes.',
        },
        {
          heading: 'Academic Project Context',
          body: 'Developed as a Software Development 3 (SD3) full-stack system with PostgreSQL Row Level Security, server-validated BDT financial calculations, and manual admin verification workflows.',
        },
      ]}
    />
  );
}
