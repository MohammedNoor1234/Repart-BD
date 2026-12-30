import type { MetadataRoute } from 'next';

/**
 * Minimal standards-conscious PWA manifest reusing the real existing app icon (`src/app/icon.svg`).
 * Does not declare nonexistent raster PNG assets or claim offline service-worker caching.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'RePart BD',
    short_name: 'RePart BD',
    description:
      'Electronics recovery, device buyback, repair booking, and graded spare-parts marketplace in Bangladesh.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F8F6F2',
    theme_color: '#171717',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
