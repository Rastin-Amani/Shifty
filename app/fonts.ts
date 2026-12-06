import localFont from 'next/font/local';

/* Inter Tight carries display and headings — the geometric-sans stand-in for
   Roobert: weight 400 at large sizes, tight negative tracking. Inter carries
   body, UI and figures. Both are variable and self-hosted (latin subset). */

export const display = localFont({
    src: './fonts/inter-tight.woff2',
    weight: '400 600',
    style: 'normal',
    variable: '--font-display-face',
    display: 'swap',
});

export const body = localFont({
    src: './fonts/inter.woff2',
    weight: '400 600',
    style: 'normal',
    variable: '--font-body-face',
    display: 'swap',
});
