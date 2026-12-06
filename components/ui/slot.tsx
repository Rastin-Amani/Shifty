import { cloneElement, isValidElement, type ReactNode } from 'react';

type SlotProps = { children?: ReactNode; className?: string; [key: string]: unknown };

/* The one job Slot has here: put Button's own props and look onto its single
   child (a Link, a Radix action) instead of adding a wrapper element. React 19
   passes refs as ordinary props, so no merge-ref plumbing is needed. */
export function Slot({ children, className, ...props }: SlotProps) {
    if (!isValidElement(children)) return null;
    const child = children as React.ReactElement<{ className?: string }>;
    return cloneElement(child, {
        ...props,
        ...child.props,
        className: [className, child.props.className].filter(Boolean).join(' ') || undefined,
    });
}
