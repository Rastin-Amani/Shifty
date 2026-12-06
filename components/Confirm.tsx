'use client';

import { useFormStatus } from 'react-dom';

import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

function Submit({ label, danger }: { label: string; danger?: boolean }) {
    const { pending } = useFormStatus();
    return (
        <Button
            type="submit"
            variant={danger ? 'destructive' : 'default'}
            className="btn-block"
            disabled={pending}
            aria-busy={pending}
        >
            {pending ? 'Working…' : label}
        </Button>
    );
}

export function Confirm({
    trigger,
    title,
    body,
    confirmLabel,
    action,
    danger = false,
}: {
    trigger: string;
    title: string;
    body: string;
    confirmLabel: string;
    action: () => Promise<void>;
    danger?: boolean;
}) {
    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button type="button" size="sm" variant={danger ? 'destructive' : 'secondary'}>
                    {trigger}
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription>{body}</AlertDialogDescription>
                </AlertDialogHeader>
                <form action={action}>
                    <AlertDialogFooter>
                        <Submit label={confirmLabel} danger={danger} />
                        <AlertDialogCancel className="btn-block">
                            Keep it as it is
                        </AlertDialogCancel>
                    </AlertDialogFooter>
                </form>
            </AlertDialogContent>
        </AlertDialog>
    );
}
