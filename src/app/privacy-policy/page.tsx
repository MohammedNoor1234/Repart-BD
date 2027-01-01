import type { Metadata } from 'next';
import Link from 'next/link';
import { InfoPageTemplate } from '@/components/cms/InfoPageTemplate';

export const metadata: Metadata = {
  title: 'Privacy & Data Handling Policy',
  description:
    'Minimal personal data collection, data deletion requests, age protections, and responsible electronics handling at RePart BD.',
};

export default function PrivacyPolicyPage() {
  return (
    <InfoPageTemplate
      eyebrow="Policy · Privacy & Responsible Electronics"
      title="Privacy & Data Handling Policy"
      subtitle="Minimal personal data collection, honest storage practices, and clear user rights."
      sections={[
        {
          heading: 'What Data We Collect & Why',
          body: 'We collect only the information needed to operate orders, buyback requests, repairs, and support: your name, email address, Bangladeshi mobile/WhatsApp contact (when submitted), delivery addresses, and photos or fault descriptions you voluntarily upload.',
        },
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
        {
          heading: 'Age Protection',
          body: 'Creating an account or submitting a device for buyback requires being 18 years or older, or having explicit parent or legal guardian consent.',
        },
        {
          heading: 'Email & Notification Unsubscribe',
          body: 'You can opt out of optional notifications or change communication preferences at any time from your signed-in Account Preferences tab (/dashboard?tab=preferences). Operational order confirmations remain active solely for placed transactions.',
        },
        {
          heading: 'User Data Deletion Requests',
          body: 'To request deletion or export of your personal account data, submit a request through /contact with the subject "Data Deletion Request" or message our team from /dashboard?tab=messages. Our team verifies ownership manually before removing non-mandatory records (legally required invoice and audit records may be retained).',
        },
        {
          heading: 'Image Licensing & Editorial Assets',
          body: 'Editorial hardware visuals under public/concept are bespoke assets created specifically for RePart BD, and catalog photos belong to RePart BD or the respective authorized sellers who uploaded them. No unlicensed stock photos are used.',
        },
      ]}
      footerNote={
        <p className="text-xs text-[#77736F]">
          Related:{' '}
          <Link href="/cookie-policy" className="font-medium text-[#A83D42] hover:underline">
            Cookie Policy
          </Link>{' '}
          ·{' '}
          <Link href="/dashboard?tab=preferences" className="font-medium text-[#A83D42] hover:underline">
            Notification Preferences &amp; Unsubscribe
          </Link>{' '}
          ·{' '}
          <Link href="/contact" className="font-medium text-[#A83D42] hover:underline">
            Request Data Deletion
          </Link>
        </p>
      }
    />
  );
}
