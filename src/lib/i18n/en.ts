export interface LocaleDictionary {
  brand: {
    name: string;
    tagline: string;
    supporting: string;
  };
  nav: {
    marketplace: string;
    sellDevice: string;
    trackRequest: string;
    requestPart: string;
    partners: string;
    howItWorks: string;
    cart: string;
    dashboard: string;
    signIn: string;
  };
  cta: {
    sellElectronics: string;
    browseParts: string;
  };
}

export const enDictionary: LocaleDictionary = {
  brand: {
    name: 'RePart BD',
    tagline: 'Old Electronics. Useful Parts. Less Waste.',
    supporting:
      'Give old electronics a second chance. Sell your unused or damaged devices and discover reusable spare parts for repair, maintenance, and refurbishment.',
  },
  nav: {
    marketplace: 'Spare Parts',
    sellDevice: 'Sell Electronics',
    trackRequest: 'Track Request',
    requestPart: 'Request a Part',
    partners: 'Repair Partners',
    howItWorks: 'How It Works',
    cart: 'Cart',
    dashboard: 'Dashboard',
    signIn: 'Sign In',
  },
  cta: {
    sellElectronics: 'Sell Your Electronics',
    browseParts: 'Browse Spare Parts',
  },
};
