import localFont from 'next/font/local';

/* League Gothic — poster condensed (display), Newsreader — galley (body),
   Doto — dot-matrix figures (times and dates). All three are free for
   commercial use and picked from facetypes.xyz. */

export const display = localFont({
    src: './fonts/league-gothic.woff2',
    weight: '400',
    style: 'normal',
    variable: '--font-league',
    display: 'swap',
});

export const body = localFont({
    src: './fonts/newsreader.woff2',
    weight: '400 500',
    style: 'normal',
    variable: '--font-news',
    display: 'swap',
});

export const numeric = localFont({
    src: './fonts/doto.woff2',
    weight: '500 900',
    style: 'normal',
    variable: '--font-doto',
    display: 'swap',
});
