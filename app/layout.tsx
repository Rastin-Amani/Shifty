import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import { AppShell } from '@/components/AppShell';
import { SITE_URL } from '@/lib/site';

import { body, display } from './fonts';
import './globals.css';

export const metadata: Metadata = {
    metadataBase: new URL(SITE_URL),
    title: { default: 'Shifty', template: '%s | Shifty' },
    description:
        'What shift you work, on any date, and one calendar link that keeps itself up to date.',
    applicationName: 'Shifty',
    appleWebApp: { capable: true, title: 'Shifty' },
    // The app is private: Settings renders the feed token. The public pages
    // (/about, /privacy, /terms) set `robots: { index: true }` themselves.
    robots: { index: false, follow: false },
};

export const viewport: Viewport = {
    themeColor: [
        { media: '(prefers-color-scheme: light)', color: '#fafaf9' },
        { media: '(prefers-color-scheme: dark)', color: '#0c0a09' },
    ],
    viewportFit: 'cover',
    colorScheme: 'light dark',
};

/* Apply the saved theme before first paint. "system" is the default, and the
   stored choice may be light, dark or system. A one-time reset drops the
   value the old build stored, so an existing phone starts on system. */
const themeScript = `(function(){var K="shifty-theme";function a(t){var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.dataset.theme=d?"dark":"light";r.dataset.themeChoice=t;try{localStorage.setItem(K,t)}catch(e){}}window.__shiftyTheme=a;var t="system";try{if(!localStorage.getItem(K+"-v2")){localStorage.removeItem(K);localStorage.setItem(K+"-v2","1")}t=localStorage.getItem(K)||"system"}catch(e){}a(t);window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",function(){if((document.documentElement.dataset.themeChoice||"system")==="system")a("system")});})();`;

/* Chrome on Android stamps every form control with __gcruniqueid before React
   hydrates. The attribute was never in the server HTML, so hydration reports a
   mismatch and dev tools pins an issue badge over the bottom nav. Drop the
   stamp so the tree matches. */
const autofillScript = `(function(){var a="__gcruniqueid";function s(m){for(var i=0;i<m.length;i++)m[i].target.removeAttribute(a)}function d(){document.querySelectorAll("["+a+"]").forEach(function(e){e.removeAttribute(a)})}d();var o=new MutationObserver(s);o.observe(document.documentElement,{subtree:!0,attributes:!0,attributeFilter:[a]});window.addEventListener("load",function(){setTimeout(function(){d();o.disconnect()},2000)})})();`;

/* Theme controls work from the first tap, before React has hydrated: the
   buttons only carry data-theme-set / data-theme-toggle. */
const themeControlsScript = `(function(){function sync(t){document.querySelectorAll("[data-theme-set]").forEach(function(b){var on=b.dataset.themeSet===t;b.setAttribute("aria-pressed",String(on));b.setAttribute("aria-checked",String(on));b.dataset.state=on?"on":"off"})}document.addEventListener("click",function(e){var el=e.target.closest("[data-theme-toggle],[data-theme-set]");if(!el)return;var t=el.hasAttribute("data-theme-toggle")?(document.documentElement.dataset.theme==="dark"?"light":"dark"):el.dataset.themeSet;window.__shiftyTheme(t);sync(t)});sync(document.documentElement.dataset.themeChoice||"system")})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
    return (
        <html
            lang="en-GB"
            dir="ltr"
            suppressHydrationWarning
            className={`${display.variable} ${body.variable}`}
        >
            <head>
                <script dangerouslySetInnerHTML={{ __html: themeScript }} />
                <script dangerouslySetInnerHTML={{ __html: autofillScript }} />
            </head>
            <body className="min-h-dvh bg-paper text-ink">
                <AppShell>{children}</AppShell>
                <script dangerouslySetInnerHTML={{ __html: themeControlsScript }} />
            </body>
        </html>
    );
}
