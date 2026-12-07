'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { Logo } from './Logo';
import { ThemeToggle } from './Theme';
import { Toaster } from '@/components/Toaster';

const NAV = [
    {
        href: '/',
        label: 'Today',
        icon: (
            <>
                <rect x="3.5" y="5" width="17" height="15.5" rx="1" />
                <path d="M3.5 9.5h17M8 3v4m8-4v4" strokeLinecap="round" />
            </>
        ),
    },
    {
        href: '/month',
        label: 'Month',
        icon: (
            <>
                <rect x="3.5" y="3.5" width="17" height="17" rx="1" />
                <path d="M3.5 9h17M9 9v11.5m6-11.5v11.5" />
            </>
        ),
    },
    {
        href: '/settings',
        label: 'Settings',
        icon: (
            <>
                <path d="M4 7h10m4 0h2M4 17h2m4 0h10" strokeLinecap="round" />
                <circle cx="16" cy="7" r="2.2" />
                <circle cx="8" cy="17" r="2.2" />
            </>
        ),
    },
];

const MARKETING = new Set(['/about', '/privacy', '/terms']);

export function AppShell({ children }: { children: ReactNode }) {
    const pathname = usePathname();

    /* The public pages carry their own header and footer; the app chrome
       (and its bottom nav) belongs to the rota alone. */
    if (MARKETING.has(pathname)) return <div className="min-h-dvh">{children}</div>;

    const bare = pathname === '/setup' || pathname === '/login' || pathname === '/start';

    return (
        <div className={bare ? 'min-h-dvh' : 'min-h-dvh pb-28'}>
            <header className="sticky top-0 z-30 border-b border-rule-2 bg-paper">
                <div className="mx-auto flex h-16 max-w-2xl items-center justify-between gap-3 px-4">
                    <Link href="/" className="text-base" aria-label="Shifty, today">
                        <Logo />
                    </Link>
                    <ThemeToggle />
                </div>
            </header>

            <main>{children}</main>

            {bare ? null : (
                <nav aria-label="Sections" className="nav-shell">
                    <ul className="nav-bar">
                        {NAV.map((item) => {
                            const active =
                                item.href === '/'
                                    ? pathname === '/'
                                    : pathname === item.href ||
                                      pathname.startsWith(`${item.href}/`);
                            return (
                                <li key={item.href}>
                                    <Link
                                        href={item.href}
                                        className="nav-link"
                                        aria-current={active ? 'page' : undefined}
                                    >
                                        <svg
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.6"
                                            aria-hidden="true"
                                        >
                                            {item.icon}
                                        </svg>
                                        {item.label}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </nav>
            )}

            <Toaster />
        </div>
    );
}
