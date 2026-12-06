'use client';

import { useEffect, useState } from 'react';

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

type Choice = 'light' | 'dark' | 'system';

const KEY = 'shifty-theme';

function read(): Choice {
    try {
        const value = localStorage.getItem(KEY);
        return value === 'light' || value === 'dark' ? value : 'system';
    } catch {
        return 'system';
    }
}

/** The explicit three-way control on the settings screen. Kept in its own
    module so its ToggleGroup code never reaches Today or Month. */
export function ThemeChoice() {
    const [choice, setChoice] = useState<Choice>('system');

    useEffect(() => {
        setChoice(read());
    }, []);

    return (
        <ToggleGroup
            type="single"
            value={choice}
            onValueChange={(value) => {
                if (value) setChoice(value as Choice);
            }}
            className="grid w-full grid-cols-3 gap-2"
            aria-label="Colour theme"
        >
            {(['light', 'dark', 'system'] as const).map((value) => (
                <ToggleGroupItem
                    key={value}
                    value={value}
                    className="justify-center"
                    data-theme-set={value}
                    suppressHydrationWarning
                >
                    {value === 'light' ? 'Light' : value === 'dark' ? 'Dark' : 'System'}
                </ToggleGroupItem>
            ))}
        </ToggleGroup>
    );
}
