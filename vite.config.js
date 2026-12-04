import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
    base: '/static/',
    plugins: [tailwindcss()],
    build: {
        outDir: 'app/static',
        emptyOutDir: false,
        rollupOptions: {
            input: 'app/static/main.js',
            output: {
                entryFileNames: 'app.js',
                assetFileNames: (assetInfo) => {
                    if (assetInfo.name && assetInfo.name.endsWith('.css')) return 'app.css';
                    return 'assets/[name]-[hash][extname]';
                },
            },
        },
    },
});
