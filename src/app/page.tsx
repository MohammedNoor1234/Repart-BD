import type { Metadata } from 'next';
import { HomeLandingExperience } from '@/components/home/HomeConceptSections';
import { MemberHomeHub } from '@/components/home/MemberHomeHub';
import { BehindRepartPanel } from '@/components/shared/BehindRepartPanel';
import { getServerAuthContext } from '@/lib/auth/session';
import { getHomepageData } from '@/lib/data/repository';
import { getMemberHomeData } from '@/lib/home/member-feed';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'RePart BD — Buy Graded Spare Parts, Sell Electronics & Book Repairs',
  description:
    'Bangladesh circular hardware platform. Explore bench-graded spare parts, sell faulty electronics with explicit offer approval, book repairs, and track orders nationwide.',
  alternates: { canonical: '/' },
};

export default async function HomePage() {
  const auth = await getServerAuthContext();

  // Signed-in users bypass the marketing landing page and open their live News, Drops,
  // interactive modular diagram, featured parts & circular ecosystem hub.
  if (auth.userId) {
    const [memberData, homeData] = await Promise.all([
      getMemberHomeData({
        userId: auth.userId,
        fullName: auth.profile?.fullName ?? auth.email ?? 'Member',
      }),
      getHomepageData(),
    ]);

    return (
      <>
        <MemberHomeHub
          data={memberData}
          roles={auth.roles.length > 0 ? auth.roles : ['customer']}
          categories={homeData.categories}
          featuredProducts={homeData.featuredProducts}
          recentProducts={homeData.recentProducts}
          source={homeData.source}
        />
        <BehindRepartPanel />
      </>
    );
  }

  const { categories, featuredProducts, recentProducts, faqs, source } = await getHomepageData();

  return (
    <>
      <HomeLandingExperience
        categories={categories}
        featuredProducts={featuredProducts}
        recentProducts={recentProducts}
        faqs={faqs}
        source={source}
        isAuthenticated={false}
        isAdmin={false}
      />
      <BehindRepartPanel />
    </>
  );
}
