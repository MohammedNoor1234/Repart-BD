export type CreatorLinkKind = 'github' | 'portfolio' | 'facebook' | 'youtube' | 'email';

export interface CreatorSocialLink {
  kind: CreatorLinkKind;
  label: string;
  href: string;
  /** True for external web URLs (opens in new tab with noopener noreferrer). */
  external: boolean;
}

export interface CreatorProfile {
  id: string;
  name: string;
  role: string;
  initials: string;
  avatarSrc: string;
  avatarAlt: string;
  links: CreatorSocialLink[];
  portfolioComingSoon?: boolean;
}

export const BEHIND_REPART_COPY = {
  eyebrow: 'Studio Credits',
  heading: 'Behind RePart',
  subheading: 'Good ideas deserve to be built together.',
  paragraphs: [
    'RePart BD started with an idea: giving technology another life. Behind that idea are people who believe in building useful things, learning through experimentation and creating something meaningful together.',
    'Thank you for being part of the journey.',
  ],
} as const;

export const REPART_CREATORS: readonly CreatorProfile[] = [
  {
    id: 'atik-hasan',
    name: 'Atik Hasan',
    role: 'Co-creator / Developer',
    initials: 'AH',
    avatarSrc: '/creators/atik-hasan.jpg',
    avatarAlt: 'Portrait of Atik Hasan',
    links: [
      {
        kind: 'github',
        label: 'GitHub',
        href: 'https://github.com/atik0ne2042',
        external: true,
      },
      {
        kind: 'portfolio',
        label: 'Portfolio',
        href: 'https://atikhasan.vercel.app',
        external: true,
      },
      {
        kind: 'facebook',
        label: 'Facebook',
        href: 'https://www.facebook.com/share/1AAvWMycNs/?mibextid=wwXIfr',
        external: true,
      },
      {
        kind: 'email',
        label: 'Email',
        href: 'mailto:atikhasan.io2042@gmail.com',
        external: false,
      },
    ],
  },
  {
    id: 'mohammed-noor',
    name: 'MD Samiul Haque Mahin',
    role: 'Co-creator / Developer',
    initials: 'SM',
    avatarSrc: '/creators/samiul-mahin.jpg',
    avatarAlt: 'Portrait of MD Samiul Haque Mahin',
    portfolioComingSoon: true,
    links: [
      {
        kind: 'github',
        label: 'GitHub',
        href: 'https://github.com/MohammedNoor1234',
        external: true,
      },
      {
        kind: 'facebook',
        label: 'Facebook',
        href: 'https://www.facebook.com/SamiulMahin62446',
        external: true,
      },
      {
        kind: 'youtube',
        label: 'YouTube',
        href: 'https://www.youtube.com/@xorcystz',
        external: true,
      },
      {
        kind: 'email',
        label: 'Email',
        href: 'mailto:mahi00373@gmail.com',
        external: false,
      },
    ],
  },
];
