import type { MetadataRoute } from 'next';

/* Add to Home Screen: the ink tile from `brand/`, the same mark as the tab. */
export default function manifest(): MetadataRoute.Manifest {
    return {
        name: 'Shifty',
        short_name: 'Shifty',
        description: 'What shift you work on any date, and one calendar link.',
        start_url: '/',
        display: 'standalone',
        background_color: '#fafaf9',
        theme_color: '#fafaf9',
        icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            {
                src: '/icons/maskable-512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'maskable',
            },
        ],
    };
}
