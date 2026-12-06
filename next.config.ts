import type { NextConfig } from 'next';

const securityHeaders = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'same-origin' },
    // Private rota; the Settings page shows the feed token.
    { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const config: NextConfig = {
    // The Docker image ships only what the server traces (see Dockerfile).
    output: 'standalone',
    cacheComponents: true,
    partialPrefetching: true,
    // The floating dev badge sits on top of the bottom nav on a phone.
    devIndicators: false,
    allowedDevOrigins: ['**.localhost', '192.209.62.111'],
    async headers() {
        return [{ source: '/:path*', headers: securityHeaders }];
    },
};

export default config;
