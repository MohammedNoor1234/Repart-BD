import type { Metadata, Viewport } from 'next';
import { Inter, Instrument_Serif, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { CartProvider } from '@/components/cart/CartProvider';
import { CartDrawer } from '@/components/cart/CartDrawer';
import { WishlistProvider } from '@/components/wishlist/WishlistProvider';
import { WishlistDrawer } from '@/components/wishlist/WishlistDrawer';
import { FloatingSupportWidget } from '@/components/support/FloatingSupportWidget';
import { MotionProvider } from '@/components/motion/MotionPrimitives';
import { AnnouncementBanner } from '@/components/shared/AnnouncementBanner';
import { getAiSupportConfigStatus } from '@/lib/ai-support/provider';
import { getActivePublicAnnouncements } from '@/lib/cms/queries';
import { getSiteBrandSettings } from '@/lib/data/repository';
import { getServerAuthContext } from '@/lib/auth/session';
import {
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
  serializeJsonLd,
} from '@/lib/seo/json-ld';
import { resolvePublicSiteUrl } from '@/lib/seo/site-url';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-instrument-serif',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#171717',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(resolvePublicSiteUrl()),
  title: {
    default: 'RePart BD — Old Electronics. Useful Parts. Less Waste.',
    template: '%s | RePart BD',
  },
  description:
    'Modern electronics recovery and graded spare-parts marketplace in Bangladesh. Sell damaged or unused devices and source honestly disclosed components.',
  applicationName: 'RePart BD',
  appleWebApp: {
    capable: true,
    title: 'RePart BD',
    statusBarStyle: 'default',
  },
  openGraph: {
    title: 'RePart BD — Electronics Recovery & Spare Parts Marketplace',
    description:
      'Give old electronics a second chance. Sell unused or damaged devices and discover reusable spare parts across Bangladesh.',
    type: 'website',
    locale: 'en_BD',
    siteName: 'RePart BD',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'RePart BD — Electronics Recovery & Spare Parts Marketplace',
    description:
      'Buy graded spare parts, sell faulty electronics, and book hardware repairs across Bangladesh.',
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [{ brand, source }, auth, announcements] = await Promise.all([
    getSiteBrandSettings(),
    getServerAuthContext(),
    getActivePublicAnnouncements(),
  ]);
  const aiStatus = getAiSupportConfigStatus();

  return (
    <html
      lang="en"
      className={`${inter.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-[#F8F6F2] text-[#171717] antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(buildOrganizationJsonLd(brand)),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(buildWebSiteJsonLd(brand)),
          }}
        />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-[#171717] focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-[#F8F6F2] focus:shadow-lg"
        >
          Skip to main content
        </a>
        <MotionProvider>
          <CartProvider>
            <WishlistProvider isAuthenticated={Boolean(auth.userId)}>
              <SiteHeader
                brand={brand}
                dataSource={source}
                isAuthenticated={Boolean(auth.userId)}
                isStaff={auth.isStaff}
                isAdmin={auth.isAdmin}
              />
              <AnnouncementBanner announcements={announcements} />
              <main id="main-content" className="flex-1">
                {children}
              </main>
              <SiteFooter brand={brand} />
              <CartDrawer />
              <WishlistDrawer />
              <FloatingSupportWidget
                configuredProvider={aiStatus.provider}
                userEmail={auth.email ?? undefined}
                userName={auth.profile?.fullName ?? undefined}
              />
            </WishlistProvider>
          </CartProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
