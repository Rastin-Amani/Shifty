'use client';

import Link, { type LinkProps } from 'next/link';
import type { AnchorHTMLAttributes, ReactNode } from 'react';

type Props = LinkProps &
    Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps> & { children?: ReactNode };

/* A link that changes only the query string. The page already holds every day
   it can show, so a native history update is enough: `useSearchParams` syncs
   and the sheet or month swaps in place, with no round trip to the server.
   Real navigations keep the normal Link behaviour (modifier clicks, targets). */
export function QueryLink({ href, onClick, prefetch = false, ...rest }: Props) {
    return (
        <Link
            href={href}
            prefetch={prefetch}
            {...rest}
            onClick={(event) => {
                onClick?.(event);
                if (
                    event.defaultPrevented ||
                    event.button !== 0 ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                ) {
                    return;
                }
                event.preventDefault();
                window.history.pushState(
                    null,
                    '',
                    typeof href === 'string' ? href : href.toString()
                );
            }}
        />
    );
}

/** Closing a sheet only drops `?date`, so replace the entry without a fetch. */
export function replaceQuery(href: string): void {
    window.history.replaceState(null, '', href);
}
