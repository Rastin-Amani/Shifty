import type { MetadataRoute } from 'next';

/* One person's rota, and the Settings page holds the feed token in its HTML.
   Keep the whole app out of search indexes. */
export default function robots(): MetadataRoute.Robots {
    return { rules: { userAgent: '*', disallow: '/' } };
}
