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

export function AppShell({ children }: { children: ReactNode }) {
    const pathname = usePathname();
    const bare = pathname === '/setup';

    return (
        <div className={bare ? 'min-h-dvh' : 'min-h-dvh pb-24'}>
            <header className="sticky top-0 z-30 border-b border-ink/25 bg-paper">
                <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-3 px-4">
                    <Link href="/" className="text-xl" aria-label="Shifty, today">
                        <Logo />
                    </Link>
                    <ThemeToggle />
                </div>
            </header>

            <main>{children}</main>

            {bare ? null : (
                <nav
                    aria-label="Sections"
                    className="fixed inset-x-0 bottom-0 z-30 border-t border-ink/25 bg-paper pb-[env(safe-area-inset-bottom)]"
                >
                    <ul className="mx-auto grid max-w-2xl grid-cols-3 gap-1 px-3 py-1.5">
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
