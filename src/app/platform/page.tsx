import { ConceptThemeProvider } from '@/components/concept/ConceptThemeProvider';
import { ConceptNavbar } from '@/components/concept/navigation/ConceptNavbar';
import { ConceptHero } from '@/components/concept/hero/ConceptHero';
import { ConceptSpacerBand } from '@/components/concept/motion/ConceptMotion';
import { ConceptStatement } from '@/components/concept/sections/ConceptStatement';
import { ConceptMarketplace } from '@/components/concept/sections/ConceptMarketplace';
import { ConceptHowItWorks } from '@/components/concept/sections/ConceptHowItWorks';
import { ConceptInspection } from '@/components/concept/sections/ConceptInspection';
import { ConceptSustainability } from '@/components/concept/sections/ConceptSustainability';
import { ConceptFinalCta } from '@/components/concept/sections/ConceptFinalCta';
import { ConceptFooter } from '@/components/concept/footer/ConceptFooter';
import { BehindRepartPanel } from '@/components/shared/BehindRepartPanel';

export default function PlatformPage() {
  return (
    <ConceptThemeProvider>
      <ConceptNavbar />
      <ConceptHero />
      <ConceptSpacerBand />
      <ConceptStatement />
      <ConceptSpacerBand />
      <ConceptMarketplace />
      <ConceptSpacerBand />
      <ConceptHowItWorks />
      <ConceptSpacerBand />
      <ConceptInspection />
      <ConceptSpacerBand />
      <ConceptSustainability />
      <ConceptFinalCta />
      <ConceptFooter />
      <BehindRepartPanel />
    </ConceptThemeProvider>
  );
}
