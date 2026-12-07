import type { MetadataRoute } from 'next';

import { SITE_URL } from '@/lib/site';

/* The app is private; the public pages are the only thing a crawler may read.
   `allow` is more specific than `disallow`, so these paths win over `/`. */
export default function robots(): MetadataRoute.Robots {
    return {
        rules: {
            userAgent: '*',
            allow: [
                '/about',
                '/privacy',
                '/terms',
                '/sitemap.xml',
                '/robots.txt',
                '/_next/',
                '/icons/',
                '/favicon.ico',
                '/icon.svg',
                '/apple-icon.png',
                '/manifest.webmanifest',
            ],
            disallow: '/',
        },
        sitemap: `${SITE_URL}/sitemap.xml`,
    };
}
