import type { MetadataRoute } from 'next';

import { SITE_URL } from '@/lib/site';

/* Only the public pages. The rota, the feed and Settings stay out. */
export default function sitemap(): MetadataRoute.Sitemap {
    return [
        { url: `${SITE_URL}/about`, changeFrequency: 'monthly', priority: 1 },
        { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
        { url: `${SITE_URL}/terms`, changeFrequency: 'yearly', priority: 0.3 },
    ];
}
