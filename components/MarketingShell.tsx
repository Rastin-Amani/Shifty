import Link from 'next/link';
import type { ReactNode } from 'react';

import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/Theme';
import { Button } from '@/components/ui/button';

const LINKS = [
    { href: '/about#how', label: 'How it works' },
    { href: '/privacy', label: 'Privacy' },
    { href: '/terms', label: 'Terms' },
];

/* The public pages get their own chrome: no bottom nav, no app header, and
   the same logo, type and theme control. `AppShell` steps aside for them. */
export function MarketingShell({ children }: { children: ReactNode }) {
    return (
        <div className="min-h-dvh">
            <header className="sticky top-0 z-30 border-b border-rule-2 bg-paper">
                <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
                    <Link href="/about" className="text-base" aria-label="Shifty, home">
                        <Logo />
                    </Link>
                    <div className="flex items-center gap-2">
                        <nav aria-label="Site" className="hidden items-center gap-1 sm:flex">
                            {LINKS.map((link) => (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    className="rounded-full px-3 py-2 text-sm text-muted-ink transition-colors hover:text-ink"
                                >
                                    {link.label}
                                </Link>
                            ))}
                        </nav>
                        <ThemeToggle />
                        <Button asChild size="sm">
                            <Link href="/login">Sign in</Link>
                        </Button>
                    </div>
                </div>
            </header>

            <main id="content">{children}</main>

            <footer className="border-t border-rule-2">
                <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:flex-row sm:items-start sm:justify-between sm:px-6">
                    <div className="max-w-xs">
                        <Logo className="text-base" />
                        <p className="mt-3 text-sm leading-relaxed text-muted-ink">
                            What shift you work, on any date. One calendar link that keeps itself up
                            to date.
                        </p>
                    </div>
                    <nav
                        aria-label="Footer"
                        className="flex flex-wrap gap-x-8 gap-y-2 text-sm sm:justify-end"
                    >
                        {LINKS.map((link) => (
                            <Link
                                key={link.href}
                                href={link.href}
                                className="text-muted-ink transition-colors hover:text-ink"
                            >
                                {link.label}
                            </Link>
                        ))}
                        <Link
                            href="/login"
                            className="text-muted-ink transition-colors hover:text-ink"
                        >
                            Sign in
                        </Link>
                    </nav>
                </div>
                <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
                    <p className="border-t border-rule-2 pt-5 text-xs text-muted-ink">
                        Made for one rota at a time.
                    </p>
                </div>
            </footer>
        </div>
    );
}
