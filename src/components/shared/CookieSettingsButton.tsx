'use client';

import { OPEN_COOKIE_SETTINGS_EVENT } from '@/components/shared/CookieConsentBanner';

export function CookieSettingsButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT))}
      className="hover:text-[#F6F4EF]"
    >
      Cookie Settings
    </button>
  );
}
