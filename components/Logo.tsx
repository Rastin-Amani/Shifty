const S_PATH = 'M 176 96 A 48 48 0 0 0 80 96 C 80 132 176 124 176 160 A 48 48 0 0 1 80 160';

/* The mark and the wordmark from `brand/`, sized in em so the call site picks
   the scale. The S is a single stroked path cut to its own bounds; the gap is
   the 24% lockup gap, also in em. */
export function Logo({ className = '' }: { className?: string }) {
    return (
        <span className={`inline-flex items-center gap-[0.22em] ${className}`}>
            <svg
                viewBox="58 26 140 204"
                aria-hidden="true"
                className="h-[0.92em] w-auto shrink-0 text-signal"
                fill="none"
            >
                <path d={S_PATH} stroke="currentColor" strokeWidth="40" strokeLinecap="round" />
            </svg>
            <span className="wordmark">Shifty</span>
        </span>
    );
}
