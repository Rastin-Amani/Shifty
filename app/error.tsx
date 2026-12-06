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
        <div className="mx-auto w-full max-w-xl px-4 pt-8 pb-12">
            <h1 className="display text-[3rem]">That did not work.</h1>
            <p className="mt-3 text-[1.0625rem] leading-relaxed" role="alert">
                {error.message}
            </p>
            <Button type="button" className="mt-5" onClick={reset}>
                Try again
            </Button>
        </div>
    );
}
