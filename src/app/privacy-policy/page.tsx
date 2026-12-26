import type { Metadata } from 'next';
import { InfoPageTemplate } from '@/components/cms/InfoPageTemplate';

export const metadata: Metadata = {
  title: 'Privacy & Data Handling Policy',
};

export default function PrivacyPolicyPage() {
  return (
    <InfoPageTemplate
      eyebrow="Policy · Privacy & Responsible Electronics"
      title="Privacy & Data Handling Policy"
      subtitle="Minimal personal data collection and responsible data-wipe practices."
      sections={[
        {
          heading: 'No Device Passwords or Financial Credentials',
          body: 'RePart BD never asks for your device unlock password, PIN, pattern, OTP, banking password, or CVV. We do not facilitate bypassing device locks or accessing previous owners’ personal data.',
        },
        {
          heading: 'Before You Transfer Any Device',
          body: 'Please remove SIM cards, memory cards, and personal accessories, back up your files, and perform a factory reset or secure wipe whenever the device powers on.',
        },
        {
          heading: 'Restricted Inspection Identifiers',
          body: 'Serial or IMEI verification numbers recorded by technicians for ownership verification are stored in restricted tables protected by PostgreSQL Row Level Security and are never exposed publicly.',
        },
      ]}
    />
  );
}
