import { signOut } from '@/app/auth-actions';
import { Button } from '@/components/ui/button';

function initials(name: string, email: string): string {
    const source = name.trim() || email;
    const parts = source.split(/[\s@.]+/).filter(Boolean);
    return (parts[0]?.[0] ?? '?').toUpperCase() + (parts[1]?.[0] ?? '').toUpperCase();
}

/** Who is signed in: the one account field the app keeps is the session. */
export function AccountCard({ name, email }: { name: string; email: string }) {
    return (
        <section className="mt-9" aria-labelledby="account-title">
            <h2 id="account-title" className="display text-2xl">
                Account
            </h2>
            <div className="sheet mt-3 flex items-center gap-3 p-4">
                <span
                    className="grid size-10 shrink-0 place-items-center rounded-full bg-ink-2 text-xs font-medium text-sheet"
                    aria-hidden="true"
                >
                    {initials(name, email)}
                </span>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{name || 'Signed in'}</p>
                    <p className="truncate text-xs text-muted-ink">{email}</p>
                </div>
                <form action={signOut} className="shrink-0">
                    <Button type="submit" variant="outline" size="sm">
                        Sign out
                    </Button>
                </form>
            </div>
            <p className="mt-2 max-w-md text-xs leading-relaxed text-muted-ink">
                Signed in with Google. The rota and its saved days belong to this account.
            </p>
        </section>
    );
}
