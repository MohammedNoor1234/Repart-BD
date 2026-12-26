import { MilestoneRouteNotice } from '@/components/layout/MilestoneRouteNotice';

export default function RequestPartPage() {
  return (
    <MilestoneRouteNotice
      eyebrow="Part Sourcing"
      title="Request an Unavailable Spare Part"
      description="Submit component specifications, compatible device models, quantity, and maximum BDT budget for our recovery lab to source."
      targetWeek="Week 6"
      schemaTables={['part_requests']}
    />
  );
}
