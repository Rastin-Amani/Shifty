import type { NextConfig } from 'next';

const securityHeaders = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'same-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

/* The rota is private. The public pages (/about, /privacy, /terms) must stay
   indexable, so the noindex header goes on the app routes, not on `/:path*`. */
const noindex = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }];

const config: NextConfig = {
    // The Docker image ships only what the server traces (see Dockerfile).
    output: 'standalone',
    cacheComponents: true,
    partialPrefetching: true,
    // The floating dev badge sits on top of the bottom nav on a phone.
    devIndicators: false,
    allowedDevOrigins: ['**.localhost', '192.209.62.111'],
    async headers() {
        return [
            { source: '/:path*', headers: securityHeaders },
            { source: '/', headers: noindex },
            { source: '/month/:path*', headers: noindex },
            { source: '/settings/:path*', headers: noindex },
            { source: '/setup/:path*', headers: noindex },
            { source: '/calendar.ics', headers: noindex },
            { source: '/health', headers: noindex },
        ];
    },
};

export default config;
