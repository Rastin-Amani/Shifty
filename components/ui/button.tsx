import * as React from 'react';

import { cn } from '@/lib/utils';

import { Slot } from './slot';

/* The shadcn Button, dressed in the Paste-up control layer: copy-paper
   secondary, fluorescent primary, hard ink offsets. `chip` is the compact
   preset pill, which is a button too. The variant maps replace cva so the
   button carries no variant library into every route. */

const VARIANTS = {
    default: 'btn btn-primary',
    outline: 'btn',
    secondary: 'btn',
    ghost: 'btn btn-quiet',
    destructive: 'btn btn-danger',
    link: 'btn btn-quiet',
    chip: 'chip',
} as const;

const SIZES = {
    default: '',
    sm: 'btn-sm',
    lg: '',
    icon: 'btn-icon',
    'icon-xs': 'btn-icon',
    'icon-sm': 'btn-icon',
    'icon-lg': 'btn-icon',
} as const;

type ButtonProps = React.ComponentProps<'button'> & {
    variant?: keyof typeof VARIANTS;
    size?: keyof typeof SIZES;
    asChild?: boolean;
};

function Button({
    className,
    variant = 'default',
    size = 'default',
    asChild = false,
    ...props
}: ButtonProps) {
    const Comp = asChild ? Slot : 'button';

    return (
        <Comp
            data-slot="button"
            data-variant={variant}
            data-size={size}
            className={cn(VARIANTS[variant], SIZES[size], className)}
            {...props}
        />
    );
}

export { Button };
