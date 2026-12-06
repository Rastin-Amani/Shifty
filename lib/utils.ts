/* Class names are plain strings here; the app composes them, never fights
   Tailwind's cascade with a second utility for the same property. So join
   them and skip the tailwind-merge table (~45 KB of source). */
export function cn(...values: Array<string | false | null | undefined>): string {
    return values.filter(Boolean).join(' ');
}
