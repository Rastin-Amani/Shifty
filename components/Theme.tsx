'use client';

import { Button } from '@/components/ui/button';

/* The click itself is handled by the small script in the layout, so the
   theme works before this component hydrates. This keeps the pressed state
   in step when React takes over. */

/** The header button: flips light and dark, and keeps the choice. */
export function ThemeToggle() {
    return (
        <Button
            type="button"
            variant="outline"
            size="icon"
            data-theme-toggle
            aria-label="Switch theme"
        >
            <svg
                className="theme-sun size-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
            >
                <circle cx="12" cy="12" r="4" />
                <path
                    strokeLinecap="round"
                    d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"
                />
            </svg>
            <svg
                className="theme-moon size-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
            >
                <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5a8.5 8.5 0 1 0 12 12Z"
                />
            </svg>
        </Button>
    );
}
