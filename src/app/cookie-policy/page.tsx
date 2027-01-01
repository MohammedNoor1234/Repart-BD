import type { Metadata } from 'next';
import { InfoPageTemplate } from '@/components/cms/InfoPageTemplate';

export const metadata: Metadata = {
  title: 'Cookie Policy',
  description:
    'Transparent summary of essential authentication cookies and optional local preferences used by RePart BD.',
};

export default function CookiePolicyPage() {
  return (
    <InfoPageTemplate
      eyebrow="Policy · Cookies & Local Storage"
      title="Cookie Policy"
      subtitle="We do not use third-party advertising pixels or cross-site tracking SDKs."
      sections={[
        {
          heading: '1. Strictly Necessary Cookies',
          body: 'RePart BD uses essential HTTP cookies strictly for Supabase authentication sessions, CSRF protection, and keeping your signed-in account secure. Disabling essential cookies prevents login, checkout, and account actions from functioning.',
        },
        {
          heading: '2. Functional Local Preferences',
          body: 'Your browser stores lightweight local preferences (cart items, dark/light theme choice, dismissed announcement banner IDs, and your cookie-consent choice). These values stay on your device unless you submit an order or save account settings while signed in.',
        },
        {
          heading: '3. No Advertising or Behavioral Trackers',
          body: 'RePart BD does not include Google Analytics, Meta Pixel, Hotjar, or third-party ad-network trackers in its production codebase. Optional Cloudflare Turnstile bot checks run only on protected forms when configured.',
        },
        {
          heading: '4. Managing Your Choice',
          body: 'You can update your cookie preference at any time using the "Cookie Settings" button in the website footer, or clear cookies and local storage directly from your browser settings.',
        },
      ]}
    />
  );
}
