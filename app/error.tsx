'use client';

import { Button } from '@/components/ui/button';

export default function Error({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    return (
        <div className="mx-auto w-full max-w-xl px-4 pt-12 pb-16">
            <p className="eyebrow">Error</p>
            <h1 className="display mt-2 text-[2.5rem] leading-[1.08]">That did not work.</h1>
            <p className="mt-4 text-sm leading-relaxed" role="alert">
                {error.message}
            </p>
            <Button type="button" className="mt-6" onClick={reset}>
                Try again
            </Button>
        </div>
    );
}
