import { MilestoneRouteNotice } from '@/components/layout/MilestoneRouteNotice';

export default function ContactPage() {
  return (
    <MilestoneRouteNotice
      eyebrow="Support"
      title="Contact RePart BD"
      description="Support inquiries saved directly to PostgreSQL for admin follow-up. Hub address: House 14, Road 6, Mirpur-10, Dhaka 1216."
      targetWeek="Week 6"
      schemaTables={['contact_messages']}
    />
  );
}
